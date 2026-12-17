/* ============================================================
   CHROMIUM GAMES · ARCADE MOBILE MENU RUNTIME (games/arcade-mobile.js)
   Reparents real DOM nodes from .cg-topbar-actions and any
   [data-mobile-drawer] controls into a sleek mobile burger drawer
   when viewport <= 780px wide or <= 500px tall, and restores them
   in-place when returning to desktop — preserving 100% of listeners.
   ============================================================ */
(function (window, document) {
    'use strict';

    var MOBILE_QUERY = '(max-width: 780px), (max-height: 500px)';
    var SVG_MENU = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>';
    var SVG_CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';

    var mq = window.matchMedia ? window.matchMedia(MOBILE_QUERY) : null;
    var burgerBtn = null;
    var backdropEl = null;
    var drawerEl = null;
    var optionsSec = null;
    var optionsLabel = null;
    var optionsHost = null;
    var actionsSec = null;
    var actionsHost = null;

    var drawerOpen = false;
    var adoptedActionRecords = []; // { el, placeholder }
    var adoptedOptionRecords = []; // { el, placeholder }
    var topbarEl = null;
    var bodyObserver = null;
    var topbarObserver = null;
    var resizeSyncTimer = null;

    function isMobile() {
        if (mq) return mq.matches;
        return window.innerWidth <= 780 || window.innerHeight <= 500;
    }

    function deriveButtonLabel(btn) {
        if (btn.classList.contains('cg-mute-btn')) {
            var muted = window.CG && typeof window.CG.isMuted === 'function' ? window.CG.isMuted() : false;
            return muted ? 'Sound: Off' : 'Sound: On';
        }
        if (btn.classList.contains('cg-theme-btn')) return 'Theme';
        if (btn.classList.contains('cg-hub-btn')) return 'Hub';

        var raw = btn.getAttribute('data-am-label') ||
                  btn.getAttribute('title') ||
                  btn.getAttribute('aria-label') ||
                  (btn.textContent || '').trim();
        if (!raw) return 'Action';
        // Strip keyboard shortcut suffixes like " (P)" or " (H)" for cleaner drawer labels
        raw = raw.replace(/\s*\([A-Za-z0-9/?]+\)\s*$/, '').trim();
        if (raw.length > 22) {
            // Friendly short labels for common verbose titles
            if (/flight manual/i.test(raw)) return 'Controls';
            if (/briefing/i.test(raw)) return 'Briefing';
            if (/rules/i.test(raw)) return 'Rules';
            if (/how to play/i.test(raw)) return 'How to Play';
            if (/statistics|stats/i.test(raw)) return 'Stats';
            if (/history/i.test(raw)) return 'History';
            if (/studio|custom/i.test(raw)) return 'Dino Studio';
            if (/theme/i.test(raw)) return 'Theme';
        }
        return raw;
    }

    function syncMuteLabel() {
        var muted = window.CG && typeof window.CG.isMuted === 'function' ? window.CG.isMuted() : false;
        var label = muted ? 'Sound: Off' : 'Sound: On';
        var muteBtns = document.querySelectorAll('.cg-mute-btn');
        for (var i = 0; i < muteBtns.length; i++) {
            muteBtns[i].dataset.amLabel = label;
        }
    }

    function stopTouchBleed(el) {
        if (!el) return;
        ['pointerdown', 'touchstart', 'mousedown'].forEach(function (ev) {
            el.addEventListener(ev, function (e) {
                e.stopPropagation();
            });
        });
    }

    function setDrawerOpen(open) {
        drawerOpen = Boolean(open);
        if (!burgerBtn || !drawerEl || !backdropEl) return;
        drawerEl.classList.toggle('open', drawerOpen);
        backdropEl.classList.toggle('open', drawerOpen);
        burgerBtn.setAttribute('aria-expanded', String(drawerOpen));
        burgerBtn.setAttribute('aria-label', drawerOpen ? 'Close menu' : 'Open menu');
        burgerBtn.innerHTML = drawerOpen ? SVG_CLOSE : SVG_MENU;
        if (drawerOpen) {
            // Close Theme Studio popover if open when opening menu
            var themePop = document.getElementById('cg-theme-popover');
            if (themePop && themePop.classList.contains('open')) {
                themePop.classList.remove('open');
            }
            syncMuteLabel();
        }
    }

    function ensureShell() {
        if (burgerBtn) return;

        burgerBtn = document.createElement('button');
        burgerBtn.type = 'button';
        burgerBtn.id = 'cg-mobile-burger';
        burgerBtn.className = 'am-burger-btn';
        burgerBtn.setAttribute('aria-label', 'Open menu');
        burgerBtn.setAttribute('aria-expanded', 'false');
        burgerBtn.setAttribute('aria-controls', 'cg-mobile-drawer');
        burgerBtn.innerHTML = SVG_MENU;

        backdropEl = document.createElement('div');
        backdropEl.id = 'cg-mobile-backdrop';
        backdropEl.className = 'am-drawer-backdrop';
        backdropEl.setAttribute('aria-hidden', 'true');

        drawerEl = document.createElement('div');
        drawerEl.id = 'cg-mobile-drawer';
        drawerEl.className = 'am-drawer';
        drawerEl.setAttribute('role', 'dialog');
        drawerEl.setAttribute('aria-label', 'Game Menu');

        var head = document.createElement('div');
        head.className = 'am-drawer-head';
        var title = document.createElement('div');
        title.className = 'am-drawer-title';
        title.textContent = (document.title || 'Game Menu').split(/[·|–-]/)[0].trim() || 'Game Menu';
        var closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'am-drawer-close';
        closeBtn.setAttribute('aria-label', 'Close menu');
        closeBtn.innerHTML = '&times;';
        closeBtn.addEventListener('click', function () {
            setDrawerOpen(false);
            if (window.CG && window.CG.sfx) window.CG.sfx('close');
        });
        head.appendChild(title);
        head.appendChild(closeBtn);
        drawerEl.appendChild(head);

        optionsSec = document.createElement('div');
        optionsSec.className = 'am-drawer-section';
        optionsSec.hidden = true;
        optionsLabel = document.createElement('div');
        optionsLabel.className = 'am-drawer-label';
        optionsLabel.textContent = 'Game Settings';
        optionsHost = document.createElement('div');
        optionsHost.className = 'am-drawer-options';
        optionsSec.appendChild(optionsLabel);
        optionsSec.appendChild(optionsHost);
        drawerEl.appendChild(optionsSec);

        actionsSec = document.createElement('div');
        actionsSec.className = 'am-drawer-section';
        var actionsLbl = document.createElement('div');
        actionsLbl.className = 'am-drawer-label';
        actionsLbl.textContent = 'Menu & Actions';
        actionsHost = document.createElement('div');
        actionsHost.className = 'am-drawer-actions';
        actionsSec.appendChild(actionsLbl);
        actionsSec.appendChild(actionsHost);
        drawerEl.appendChild(actionsSec);

        stopTouchBleed(burgerBtn);
        stopTouchBleed(drawerEl);
        stopTouchBleed(backdropEl);

        burgerBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            var next = !drawerOpen;
            setDrawerOpen(next);
            if (window.CG && window.CG.sfx) window.CG.sfx(next ? 'open' : 'close');
        });

        backdropEl.addEventListener('click', function (e) {
            e.stopPropagation();
            setDrawerOpen(false);
        });

        // Auto-close drawer when an action button (Pause, Help, Stats, Theme, etc.) is clicked
        // Capture phase ensures it triggers even if button handler calls stopPropagation (like Theme button)
        actionsHost.addEventListener('click', function (e) {
            var btn = e.target && e.target.closest ? e.target.closest('button, a') : null;
            if (!btn) return;
            if (btn.classList.contains('cg-mute-btn')) {
                setTimeout(syncMuteLabel, 0);
                return;
            }
            if (btn.classList.contains('cg-hub-btn')) return;
            setTimeout(function () {
                setDrawerOpen(false);
            }, 0);
        }, true);

        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && drawerOpen) {
                setDrawerOpen(false);
            }
        });

        document.body.appendChild(backdropEl);
        document.body.appendChild(drawerEl);
        document.body.appendChild(burgerBtn);

        if (window.CG && typeof window.CG.onMuteChange === 'function') {
            window.CG.onMuteChange(syncMuteLabel);
        }
    }

    function updateHudEmptyState() {
        var huds = document.querySelectorAll('.cg-hud-tl');
        for (var i = 0; i < huds.length; i++) {
            var hud = huds[i];
            var hasVisibleChild = false;
            for (var j = 0; j < hud.children.length; j++) {
                var child = hud.children[j];
                if (!child.hidden && child.style.display !== 'none') {
                    hasVisibleChild = true;
                    break;
                }
            }
            hud.classList.toggle('am-hud-empty', !hasVisibleChild);
        }
    }

    function scheduleLayoutRefresh() {
        clearTimeout(resizeSyncTimer);
        resizeSyncTimer = setTimeout(function () {
            try {
                window.dispatchEvent(new Event('resize'));
            } catch (e) { /* ignore */ }
        }, 60);
    }

    function adoptTopbarChildren() {
        topbarEl = document.querySelector('.cg-topbar-actions');
        if (!topbarEl) return;

        var children = Array.prototype.slice.call(topbarEl.children);
        for (var i = 0; i < children.length; i++) {
            var el = children[i];
            if (el.dataset.amActionAdopted === '1') continue;
            el.dataset.amActionAdopted = '1';
            if (el.classList.contains('cg-icon-btn') && !el.dataset.amLabel) {
                el.dataset.amLabel = deriveButtonLabel(el);
            }
            var placeholder = document.createComment('am-action-slot');
            topbarEl.insertBefore(placeholder, el);
            adoptedActionRecords.push({ el: el, placeholder: placeholder });
            actionsHost.appendChild(el);
        }

        // Keep Hub link last so it spans the full bottom row cleanly
        var hubBtn = actionsHost.querySelector('.cg-hub-btn');
        if (hubBtn && actionsHost.lastElementChild !== hubBtn) {
            actionsHost.appendChild(hubBtn);
        }

        topbarEl.classList.add('am-adopted');
        syncMuteLabel();
        actionsSec.hidden = actionsHost.children.length === 0;
    }

    function adoptMarkedOptions() {
        var marked = document.querySelectorAll('[data-mobile-drawer]');
        var firstLabel = '';
        for (var i = 0; i < marked.length; i++) {
            var el = marked[i];
            if (el.dataset.amOptionAdopted === '1') continue;
            var secName = (el.getAttribute('data-mobile-drawer') || '').trim();
            if (!firstLabel && secName && secName !== '1' && secName !== 'true') {
                firstLabel = secName;
            }
            el.dataset.amOptionAdopted = '1';
            var placeholder = document.createComment('am-option-slot');
            if (el.parentNode) {
                el.parentNode.insertBefore(placeholder, el);
            }
            adoptedOptionRecords.push({ el: el, placeholder: placeholder });
            optionsHost.appendChild(el);
        }
        if (firstLabel) {
            optionsLabel.textContent = firstLabel;
        }
        optionsSec.hidden = optionsHost.children.length === 0;
    }

    function restoreAll() {
        setDrawerOpen(false);
        for (var i = 0; i < adoptedActionRecords.length; i++) {
            var rec = adoptedActionRecords[i];
            if (rec.placeholder && rec.placeholder.parentNode) {
                rec.placeholder.parentNode.insertBefore(rec.el, rec.placeholder);
                rec.placeholder.parentNode.removeChild(rec.placeholder);
            }
            delete rec.el.dataset.amActionAdopted;
        }
        adoptedActionRecords = [];

        for (var j = 0; j < adoptedOptionRecords.length; j++) {
            var orec = adoptedOptionRecords[j];
            if (orec.placeholder && orec.placeholder.parentNode) {
                orec.placeholder.parentNode.insertBefore(orec.el, orec.placeholder);
                orec.placeholder.parentNode.removeChild(orec.placeholder);
            }
            delete orec.el.dataset.amOptionAdopted;
        }
        adoptedOptionRecords = [];

        if (topbarEl) {
            topbarEl.classList.remove('am-adopted');
        }
        if (optionsSec) optionsSec.hidden = true;
        updateHudEmptyState();
    }

    function syncMode() {
        if (!document.body) return;
        ensureShell();
        if (isMobile()) {
            adoptMarkedOptions();
            adoptTopbarChildren();
            updateHudEmptyState();
            scheduleLayoutRefresh();
        } else {
            if (adoptedActionRecords.length || adoptedOptionRecords.length || (topbarEl && topbarEl.classList.contains('am-adopted'))) {
                restoreAll();
                scheduleLayoutRefresh();
            }
        }
    }

    function watchTopbar() {
        if (typeof MutationObserver === 'undefined' || !document.body) return;

        var attachTopbarObserver = function (tb) {
            if (!tb || topbarObserver) return;
            topbarObserver = new MutationObserver(function () {
                if (isMobile()) {
                    adoptTopbarChildren();
                }
            });
            topbarObserver.observe(tb, { childList: true });
        };

        var existing = document.querySelector('.cg-topbar-actions');
        if (existing) {
            attachTopbarObserver(existing);
        } else if (!bodyObserver) {
            bodyObserver = new MutationObserver(function () {
                var found = document.querySelector('.cg-topbar-actions');
                if (found) {
                    attachTopbarObserver(found);
                    if (isMobile()) {
                        adoptTopbarChildren();
                        updateHudEmptyState();
                        scheduleLayoutRefresh();
                    }
                    bodyObserver.disconnect();
                    bodyObserver = null;
                }
            });
            bodyObserver.observe(document.body, { childList: true });
        }
    }

    function boot() {
        syncMode();
        watchTopbar();
        if (mq) {
            if (typeof mq.addEventListener === 'function') {
                mq.addEventListener('change', syncMode);
            } else if (typeof mq.addListener === 'function') {
                mq.addListener(syncMode);
            }
        }
        window.addEventListener('orientationchange', function () {
            setTimeout(syncMode, 120);
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }

    window.ArcadeMobile = {
        sync: syncMode,
        close: function () { setDrawerOpen(false); },
        open: function () { setDrawerOpen(true); },
        isOpen: function () { return drawerOpen; }
    };
})(window, document);
