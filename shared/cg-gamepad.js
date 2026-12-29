/* ============================================================
   CHROMIUM GAMES · GAMEPAD / CONTROLLER SUPPORT (shared/cg-gamepad.js)
   Zero-overhead RAF polling (runs ONLY while a controller is connected).
   Mode A: Hub Navigation (D-pad/stick tile focus, A/B/LB/RB/Y/Start).
   Mode B: In-Game Arcade Controls (synthetic rising/falling KeyboardEvents).
   Exposes window.CGGamepad.
   ============================================================ */
(function (window, document) {
    'use strict';

    if (window.CGGamepad) return;

    var DEADZONE = 0.45;
    var NAV_INITIAL_DELAY_MS = 320;
    var NAV_REPEAT_MS = 115;

    var KEY_DEFS = {
        up: { key: 'ArrowUp', code: 'ArrowUp', keyCode: 38 },
        down: { key: 'ArrowDown', code: 'ArrowDown', keyCode: 40 },
        left: { key: 'ArrowLeft', code: 'ArrowLeft', keyCode: 37 },
        right: { key: 'ArrowRight', code: 'ArrowRight', keyCode: 39 },
        space: { key: ' ', code: 'Space', keyCode: 32 },
        shift: { key: 'Shift', code: 'ShiftLeft', keyCode: 16 },
        esc: { key: 'Escape', code: 'Escape', keyCode: 27 },
        pause: { key: 'p', code: 'KeyP', keyCode: 80 }
    };

    var connectedIndices = {};
    var rafId = null;
    var loopRunning = false;
    var focusedEl = null;
    var modeOverride = null;

    // Hub repeat state
    var navDirHeld = null;
    var navNextRepeatAt = 0;
    var prevHubBtns = { a: false, b: false, y: false, lb: false, rb: false, start: false };

    // In-game virtual key state
    var prevGameKeys = {
        up: false, down: false, left: false, right: false,
        space: false, shift: false, esc: false, pause: false
    };

    var badgeTimer = null;

    /* ---------- Fallback Styles (when shared/cg-shell.css is not loaded) ---------- */
    function ensureFallbackStyles() {
        try {
            if (!document || !document.head) return;
            if (document.querySelector('link[href*="cg-shell.css"]')) return;
            if (document.getElementById('cg-gamepad-fallback-css')) return;
            var style = document.createElement('style');
            style.id = 'cg-gamepad-fallback-css';
            style.textContent = [
                '.cg-gp-focus{outline:3px solid var(--accent,#e4572e) !important;outline-offset:3px !important;box-shadow:0 0 0 5px var(--accent-soft,rgba(228,87,46,.22)),6px 6px 0 var(--accent-contrast,#0f0f11) !important;z-index:5;}',
                '.cg-gp-badge{position:fixed;left:max(14px,env(safe-area-inset-left));bottom:max(14px,env(safe-area-inset-bottom));z-index:1700;display:inline-flex;align-items:center;gap:.45rem;padding:.52rem .85rem;background:var(--bg-2,#172235);border:var(--b-w,2px) solid var(--line,#2d405b);border-left:4px solid var(--accent,#e4572e);border-radius:var(--r-sm,4px);color:var(--ink,#eef3f8);font-family:var(--font-mono,monospace);font-size:.74rem;font-weight:700;box-shadow:4px 4px 0 var(--accent-contrast,#0f0f11);pointer-events:none;opacity:0;transform:translateY(8px);transition:opacity .2s ease,transform .2s ease;}',
                '.cg-gp-badge.show{opacity:1;transform:translateY(0);}',
                '@media (prefers-reduced-motion:reduce){.cg-gp-badge{transition:none !important;}}'
            ].join('\n');
            document.head.appendChild(style);
        } catch (e) { /* ignore */ }
    }

    /* ---------- Toast / Badge ---------- */
    function showToast(msg) {
        if (window.CG && typeof window.CG.toast === 'function') {
            window.CG.toast(msg, '\uD83C\uDFAE');
            return;
        }
        if (window.CG_HUB && typeof window.CG_HUB.showToast === 'function') {
            window.CG_HUB.showToast(msg, 'fa-gamepad');
            return;
        }
        if (!document.body) return;
        ensureFallbackStyles();
        var badge = document.getElementById('cg-gp-badge');
        if (!badge) {
            badge = document.createElement('div');
            badge.id = 'cg-gp-badge';
            badge.className = 'cg-gp-badge';
            badge.setAttribute('role', 'status');
            badge.setAttribute('aria-live', 'polite');
            document.body.appendChild(badge);
        }
        badge.textContent = '\uD83C\uDFAE ' + msg;
        badge.classList.add('show');
        if (badgeTimer) clearTimeout(badgeTimer);
        badgeTimer = setTimeout(function () {
            if (badge) badge.classList.remove('show');
        }, 2600);
    }

    function shortPadName(pad) {
        var raw = (pad && pad.id) ? String(pad.id).replace(/\(.*?\)/g, '').trim() : 'Controller';
        if (!raw) raw = 'Controller';
        return raw.length > 28 ? raw.slice(0, 27) + '\u2026' : raw;
    }

    /* ---------- Mode Detection ---------- */
    function detectMode() {
        if (modeOverride === 'hub' || modeOverride === 'game') return modeOverride;
        if (document.getElementById('shelves') || document.querySelector('.game-card.tile')) {
            return 'hub';
        }
        return 'game';
    }

    /* ---------- Synthetic Keyboard Events ---------- */
    function dispatchKey(type, def) {
        if (!def) return;
        var target = (document.activeElement && document.activeElement !== document.body && document.activeElement !== document.documentElement)
            ? document.activeElement
            : (document.body || document);
        try {
            var ev = new KeyboardEvent(type, {
                key: def.key,
                code: def.code,
                bubbles: true,
                cancelable: true
            });
            try {
                Object.defineProperty(ev, 'keyCode', { get: function () { return def.keyCode; } });
                Object.defineProperty(ev, 'which', { get: function () { return def.keyCode; } });
            } catch (err) { /* ignore */ }
            target.dispatchEvent(ev);
        } catch (e) {
            try {
                var fallbackEv = document.createEvent('Event');
                fallbackEv.initEvent(type, true, true);
                fallbackEv.key = def.key;
                fallbackEv.code = def.code;
                fallbackEv.keyCode = def.keyCode;
                fallbackEv.which = def.keyCode;
                target.dispatchEvent(fallbackEv);
            } catch (err2) { /* ignore */ }
        }
    }

    function releaseAllGameKeys() {
        var names = Object.keys(prevGameKeys);
        for (var i = 0; i < names.length; i++) {
            var k = names[i];
            if (prevGameKeys[k]) {
                prevGameKeys[k] = false;
                dispatchKey('keyup', KEY_DEFS[k]);
            }
        }
    }

    function releaseGameplayKeysExceptEsc() {
        var names = ['up', 'down', 'left', 'right', 'space', 'shift', 'pause'];
        for (var i = 0; i < names.length; i++) {
            var k = names[i];
            if (prevGameKeys[k]) {
                prevGameKeys[k] = false;
                dispatchKey('keyup', KEY_DEFS[k]);
            }
        }
    }

    function resetHubButtons() {
        prevHubBtns = { a: false, b: false, y: false, lb: false, rb: false, start: false };
    }

    function isEditableFocused() {
        var el = document.activeElement;
        if (!el || el === document.body || el === document.documentElement) return false;
        var tag = el.tagName ? el.tagName.toUpperCase() : '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
        if (el.isContentEditable) return true;
        return false;
    }

    function hasSystemOverlayOpen() {
        return Boolean(document.querySelector(
            '.cg-jb-modal:not(.hidden), .cgmp-overlay.open, .cgmp-result-overlay.open, .cg-theme-popover.open'
        ));
    }

    /* ---------- Button / Axis Helpers ---------- */
    function btnPressed(pad, idx) {
        var b = pad && pad.buttons && pad.buttons[idx];
        return Boolean(b && (b.pressed || b.value > 0.5));
    }

    function safeAxis(pad, idx) {
        var v = (pad && pad.axes && pad.axes.length > idx) ? pad.axes[idx] : 0;
        return (typeof v === 'number' && isFinite(v)) ? v : 0;
    }

    function getDirection(pad) {
        // D-pad takes direct priority
        if (btnPressed(pad, 12)) return 'up';
        if (btnPressed(pad, 13)) return 'down';
        if (btnPressed(pad, 14)) return 'left';
        if (btnPressed(pad, 15)) return 'right';
        // Analog stick: resolve dominant axis to prevent diagonal vertical bias
        var axX = safeAxis(pad, 0);
        var axY = safeAxis(pad, 1);
        var absX = Math.abs(axX);
        var absY = Math.abs(axY);
        if (absX < DEADZONE && absY < DEADZONE) return null;
        if (absX >= absY) return axX < 0 ? 'left' : 'right';
        return axY < 0 ? 'up' : 'down';
    }

    /* ---------- Mode A: Hub Navigation ---------- */
    function getVisibleCards() {
        var nodes = document.querySelectorAll('.bento-tile, .game-card.tile');
        var list = [];
        for (var i = 0; i < nodes.length; i++) {
            var el = nodes[i];
            if (el.classList.contains('hidden')) continue;
            if (el.closest && el.closest('.hidden')) continue;
            var rects = el.getClientRects ? el.getClientRects() : [];
            if (!rects || rects.length === 0) continue;
            list.push(el);
        }
        return list;
    }

    function setFocusedCard(el) {
        ensureFallbackStyles();
        if (focusedEl && focusedEl !== el) {
            focusedEl.classList.remove('cg-gp-focus');
        }
        focusedEl = el || null;
        if (!focusedEl) return;
        focusedEl.classList.add('cg-gp-focus');
        var reduce = false;
        try {
            reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        } catch (e) { /* ignore */ }
        try {
            focusedEl.scrollIntoView({
                block: 'nearest',
                inline: 'nearest',
                behavior: reduce ? 'auto' : 'smooth'
            });
        } catch (e) {
            try { focusedEl.scrollIntoView(false); } catch (err) { /* ignore */ }
        }
    }

    function moveHubFocus(dir) {
        var cards = getVisibleCards();
        if (!cards.length) {
            setFocusedCard(null);
            return;
        }
        var idx = focusedEl ? cards.indexOf(focusedEl) : -1;
        if (idx === -1) {
            setFocusedCard(cards[0]);
            return;
        }

        var curRect = focusedEl.getBoundingClientRect();
        var cx = curRect.left + curRect.width / 2;
        var cy = curRect.top + curRect.height / 2;

        var bestEl = null;
        var bestScore = Infinity;

        for (var i = 0; i < cards.length; i++) {
            var cand = cards[i];
            if (cand === focusedEl) continue;
            var r = cand.getBoundingClientRect();
            var dx = (r.left + r.width / 2) - cx;
            var dy = (r.top + r.height / 2) - cy;

            var valid = false;
            var primary = 0;
            var secondary = 0;
            if (dir === 'right' && dx > 12 && Math.abs(dy) < Math.max(curRect.height, r.height) * 0.9) {
                valid = true; primary = dx; secondary = Math.abs(dy);
            } else if (dir === 'left' && dx < -12 && Math.abs(dy) < Math.max(curRect.height, r.height) * 0.9) {
                valid = true; primary = -dx; secondary = Math.abs(dy);
            } else if (dir === 'down' && dy > 24) {
                valid = true; primary = dy; secondary = Math.abs(dx);
            } else if (dir === 'up' && dy < -24) {
                valid = true; primary = -dy; secondary = Math.abs(dx);
            }
            if (!valid) continue;

            var score = primary + secondary * (dir === 'left' || dir === 'right' ? 2.2 : 0.7);
            if (score < bestScore) {
                bestScore = score;
                bestEl = cand;
            }
        }

        if (!bestEl) {
            if (dir === 'right') bestEl = cards[(idx + 1) % cards.length];
            else if (dir === 'left') bestEl = cards[(idx - 1 + cards.length) % cards.length];
            else bestEl = focusedEl;
        }
        setFocusedCard(bestEl);
    }

    function hasOpenModal() {
        return Boolean(document.querySelector(
            '.modal-overlay:not(.hidden), .cg-jb-modal:not(.hidden), .cgmp-overlay.open, .cgmp-result-overlay.open, .cg-theme-popover.open, .cg-overlay.open, .cg-overlay.active, .cg-overlay[data-open="true"]'
        ));
    }

    function closeOpenModal() {
        try {
            var ev = new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true });
            document.dispatchEvent(ev);
        } catch (e) { /* ignore */ }
    }

    function switchCategory(delta) {
        var bar = document.querySelector('.category-tags');
        if (!bar) return;
        var btns = bar.querySelectorAll('.category-btn');
        var visible = [];
        var activeIdx = 0;
        for (var i = 0; i < btns.length; i++) {
            if (btns[i].classList.contains('hidden')) continue;
            if (btns[i].classList.contains('active')) activeIdx = visible.length;
            visible.push(btns[i]);
        }
        if (!visible.length) return;
        var target = visible[(activeIdx + delta + visible.length) % visible.length];
        if (target && typeof target.click === 'function') {
            target.click();
            try { target.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) { /* ignore */ }
            setFocusedCard(null);
        }
    }

    function pollHub(pad, now) {
        var dir = getDirection(pad);
        var modalOpen = hasOpenModal();
        var typing = isEditableFocused();

        if (!modalOpen && !typing) {
            if (dir) {
                if (dir !== navDirHeld) {
                    navDirHeld = dir;
                    navNextRepeatAt = now + NAV_INITIAL_DELAY_MS;
                    moveHubFocus(dir);
                } else if (now >= navNextRepeatAt) {
                    navNextRepeatAt = now + NAV_REPEAT_MS;
                    moveHubFocus(dir);
                }
            } else {
                navDirHeld = null;
            }
        } else {
            navDirHeld = null;
        }

        var btns = {
            a: btnPressed(pad, 0),
            b: btnPressed(pad, 1),
            y: btnPressed(pad, 3),
            lb: btnPressed(pad, 4),
            rb: btnPressed(pad, 5),
            start: btnPressed(pad, 9)
        };

        if (btns.a && !prevHubBtns.a) {
            if (typing) {
                // Do not steal A button while typing in an input
            } else if (modalOpen) {
                if (document.activeElement && document.activeElement !== document.body && typeof document.activeElement.click === 'function') {
                    document.activeElement.click();
                }
            } else if (focusedEl && typeof focusedEl.click === 'function') {
                focusedEl.click();
            } else {
                var cards = getVisibleCards();
                if (cards.length) setFocusedCard(cards[0]);
            }
        }
        if (btns.b && !prevHubBtns.b) {
            if (typing && document.activeElement && typeof document.activeElement.blur === 'function') {
                document.activeElement.blur();
            } else if (modalOpen) {
                closeOpenModal();
            } else if (focusedEl) {
                setFocusedCard(null);
            }
        }
        if (btns.lb && !prevHubBtns.lb && !modalOpen && !typing) {
            switchCategory(-1);
        }
        if (btns.rb && !prevHubBtns.rb && !modalOpen && !typing) {
            switchCategory(1);
        }
        if (btns.y && !prevHubBtns.y && !modalOpen && !typing) {
            var rnd = document.getElementById('random-btn');
            if (rnd && typeof rnd.click === 'function') rnd.click();
        }
        if (btns.start && !prevHubBtns.start && !typing) {
            if (modalOpen) {
                closeOpenModal();
            } else {
                var pc = document.getElementById('player-card');
                if (pc && typeof pc.click === 'function') pc.click();
            }
        }

        prevHubBtns = btns;
    }

    /* ---------- Mode B: In-Game Controls ---------- */
    function pollGame(pad) {
        var typing = isEditableFocused();
        var sysOverlay = hasSystemOverlayOpen();

        if (typing || sysOverlay) {
            releaseGameplayKeysExceptEsc();
            var escNow = btnPressed(pad, 1);
            if (sysOverlay && !typing) {
                if (escNow && !prevGameKeys.esc) {
                    closeOpenModal();
                }
            } else if (typing && escNow && !prevGameKeys.esc) {
                if (document.activeElement && typeof document.activeElement.blur === 'function') {
                    document.activeElement.blur();
                }
            }
            prevGameKeys.esc = escNow;
            return;
        }

        var axX = safeAxis(pad, 0);
        var axY = safeAxis(pad, 1);

        var curr = {
            up: btnPressed(pad, 12) || axY < -DEADZONE,
            down: btnPressed(pad, 13) || axY > DEADZONE,
            left: btnPressed(pad, 14) || axX < -DEADZONE,
            right: btnPressed(pad, 15) || axX > DEADZONE,
            space: btnPressed(pad, 0) || btnPressed(pad, 7),
            shift: btnPressed(pad, 2),
            esc: btnPressed(pad, 1),
            pause: btnPressed(pad, 9)
        };

        var keys = Object.keys(curr);
        for (var i = 0; i < keys.length; i++) {
            var k = keys[i];
            if (curr[k] && !prevGameKeys[k]) {
                dispatchKey('keydown', KEY_DEFS[k]);
            } else if (!curr[k] && prevGameKeys[k]) {
                dispatchKey('keyup', KEY_DEFS[k]);
            }
            prevGameKeys[k] = curr[k];
        }
    }

    /* ---------- Poll Loop (ONLY active while >= 1 gamepad connected) ---------- */
    function getActivePad() {
        if (!navigator || typeof navigator.getGamepads !== 'function') return null;
        var pads;
        try {
            pads = navigator.getGamepads();
        } catch (e) {
            return null;
        }
        if (!pads) return null;
        var fallback = null;
        for (var i = 0; i < pads.length; i++) {
            if (pads[i] && pads[i].connected) {
                if (pads[i].mapping === 'standard') return pads[i];
                if (!fallback) fallback = pads[i];
            }
        }
        return fallback;
    }

    function stopLoop() {
        loopRunning = false;
        if (rafId !== null) {
            cancelAnimationFrame(rafId);
            rafId = null;
        }
        releaseAllGameKeys();
        resetHubButtons();
        navDirHeld = null;
    }

    function tick(now) {
        rafId = null;
        if (!loopRunning || document.hidden) {
            loopRunning = false;
            return;
        }
        var pad = getActivePad();
        if (!pad) {
            stopLoop();
            return;
        }
        if (detectMode() === 'hub') {
            pollHub(pad, now);
        } else {
            pollGame(pad);
        }
        if (loopRunning) {
            rafId = requestAnimationFrame(tick);
        }
    }

    function startLoop() {
        if (loopRunning || rafId !== null || document.hidden) return;
        if (!Object.keys(connectedIndices).length && !getActivePad()) return;
        loopRunning = true;
        rafId = requestAnimationFrame(tick);
    }

    /* ---------- Event Listeners ---------- */
    if (typeof window.addEventListener === 'function') {
        window.addEventListener('gamepadconnected', function (e) {
            var pad = e && e.gamepad;
            if (pad) connectedIndices[pad.index] = true;
            showToast('Controller connected: ' + shortPadName(pad));
            startLoop();
        });

        window.addEventListener('gamepaddisconnected', function (e) {
            var pad = e && e.gamepad;
            if (pad) delete connectedIndices[pad.index];
            showToast('Controller disconnected');
            if (!getActivePad()) {
                stopLoop();
                setFocusedCard(null);
            }
        });

        window.addEventListener('blur', function () {
            releaseAllGameKeys();
            resetHubButtons();
            navDirHeld = null;
        });

        document.addEventListener('visibilitychange', function () {
            if (document.hidden) {
                stopLoop();
            } else if (Object.keys(connectedIndices).length || getActivePad()) {
                startLoop();
            }
        });

        // Clear gamepad focus ring on mouse movement
        document.addEventListener('mousemove', function () {
            if (focusedEl) setFocusedCard(null);
        }, { passive: true });
    }

    // One-time initial check for already-connected controllers
    function initCheck() {
        var pad = getActivePad();
        if (pad) {
            connectedIndices[pad.index] = true;
            startLoop();
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initCheck);
    } else {
        initCheck();
    }

    window.CGGamepad = {
        getMode: detectMode,
        setMode: function (mode) {
            if (mode === 'hub' || mode === 'game' || mode === null) {
                modeOverride = mode;
                releaseAllGameKeys();
                if (mode !== 'hub') setFocusedCard(null);
            }
            return detectMode();
        },
        isConnected: function () { return Boolean(getActivePad()); },
        getActiveGamepad: getActivePad
    };
})(window, document);
