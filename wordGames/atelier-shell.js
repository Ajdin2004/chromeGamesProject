/* ============================================================
   ATELIER NO.5 · GAME SHELL — shared behaviour
   1. Wallpaper toggle: flat charcoal by default, opt-in per-game
      wallpaper, preference persisted in localStorage.
   2. Unified Mobile Burger Menu (<= 780px or max-height <= 500px):
      Collapses secondary header/HUD controls into a single compact
      burger button + slide-down popover drawer so gameplay stays
      unobstructed on phones and compact landscape screens.
   Loaded before each game's own script.
   ============================================================ */
(function () {
    var KEY = 'atelier_wallpaper';
    var wallpaperEnabled = false;

    function t(key, fallback) {
        if (window.CGI18n && typeof window.CGI18n.t === 'function') {
            return window.CGI18n.t(key, fallback);
        }
        return fallback !== undefined ? fallback : key;
    }

    function syncWallpaperTitle() {
        var btn = document.getElementById('btn-wallpaper');
        if (!btn) return;
        btn.title = wallpaperEnabled
            ? t('atelier.wallpaperHide', 'Hide wallpaper')
            : t('atelier.wallpaperShow', 'Show wallpaper');
        btn.setAttribute('aria-label', btn.title);
    }

    function apply(on) {
        wallpaperEnabled = Boolean(on);
        document.body.classList.toggle('wallpaper-on', wallpaperEnabled);
        var btn = document.getElementById('btn-wallpaper');
        if (!btn) return;
        btn.classList.toggle('active', wallpaperEnabled);
        syncWallpaperTitle();
        var icon = btn.querySelector('i');
        if (icon) icon.className = wallpaperEnabled ? 'fa-solid fa-image' : 'fa-regular fa-image';
    }

    function getWallpaperUrl() {
        var raw = '';
        try {
            raw = getComputedStyle(document.documentElement).getPropertyValue('--wallpaper') || '';
        } catch (e) { return ''; }
        var match = raw.match(/url\(\s*['"]?([^'"]+?)['"]?\s*\)/i);
        return (match && match[1]) ? match[1].trim() : '';
    }

    /* Preload the page's wallpaper image so the first toggle
       shows it instantly instead of a blank fade while the
       browser fetches it on demand. */
    function preloadWallpaper(url, onError) {
        if (!url) return;
        var img = new Image();
        img.referrerPolicy = 'no-referrer';
        if (onError) img.onerror = onError;
        img.src = url;
    }

    function hasVisibleTextLabel(el) {
        if (!el) return false;
        if (el.classList.contains('cg-hub-btn') ||
            el.classList.contains('back-btn') ||
            el.classList.contains('back-link') ||
            el.classList.contains('cg-lang-switcher')) {
            return true;
        }
        var clone = el.cloneNode(true);
        var icons = clone.querySelectorAll('i, svg');
        for (var i = 0; i < icons.length; i++) {
            icons[i].remove();
        }
        return clone.textContent.trim().length > 0;
    }

    function getLabelForAction(el) {
        if (!el) return t('atelier.option', 'Option');
        var explicitKey = el.getAttribute('data-menu-label-i18n');
        if (explicitKey) {
            return t(explicitKey, el.getAttribute('data-menu-label') || t('atelier.option', 'Option'));
        }
        var id = el.id || '';
        if (id === 'btn-wallpaper') return t('atelier.wallpaper', 'Wallpaper');
        if (id === 'btn-music') return t('atelier.music', 'Music');
        if (id === 'btn_sound') return t('atelier.sound', 'Sound');
        if (id === 'btn-stats' || id === 'stats-btn' || id === 'btn_stats') return t('atelier.stats', 'Stats');
        if (id === 'btn-help' || id === 'help-btn' || id === 'btn_help') return t('atelier.help', 'Help');
        if (id === 'share-btn') return t('atelier.share', 'Share');
        if (id === 'btn-settings') return t('atelier.settings', 'Settings');
        if (id === 'btn-rotate') return t('atelier.rotate', 'Rotate');
        if (el.classList.contains('cg-mute-btn')) {
            return (window.CG && typeof window.CG.isMuted === 'function' && window.CG.isMuted())
                ? t('atelier.muted', 'Muted')
                : t('atelier.sound', 'Sound');
        }
        if (el.classList.contains('cg-theme-btn')) return t('atelier.theme', 'Theme');
        var raw = el.getAttribute('aria-label') || el.getAttribute('title') || t('atelier.option', 'Option');
        raw = raw.replace(/\s*\([A-Za-z0-9/?]+\)\s*$/, '').trim();
        return raw || t('atelier.option', 'Option');
    }

    function isAutoCloseAction(el) {
        if (!el) return false;
        if (el.classList.contains('cg-lang-btn') || (el.closest && el.closest('.cg-lang-switcher'))) return false;
        if (el.tagName === 'A') return true;
        if (el.classList.contains('cg-theme-btn') || el.classList.contains('cg-hub-btn')) return true;
        var id = el.id || '';
        return id === 'btn-stats' || id === 'stats-btn' || id === 'btn_stats' ||
               id === 'btn-help' || id === 'help-btn' || id === 'btn_help' ||
               id === 'share-btn' || id === 'btn-settings' || id === 'open-lobby-btn';
    }

    function isQuickTopbarButton(el) {
        if (!el) return false;
        var id = el.id || '';
        return id === 'btn-pause' || id === 'pause-btn' || id === 'btn-hint' || id === 'btn-lifeline';
    }

    function initMobileMenu() {
        if (!document.body) return;
        if (document.body.getAttribute('data-atelier-no-mobile-menu') === '1') return;
        if (document.getElementById('atelier-mobile-drawer')) return;

        var isFullscreen = document.body.getAttribute('data-cg-fullscreen') === '1';
        var topbarActions = isFullscreen ? document.querySelector('.cg-topbar-actions') : null;
        var hudTl = isFullscreen ? document.querySelector('.cg-hud-tl') : null;
        var headerBar = !isFullscreen ? document.querySelector('header.header-bar') : null;
        var panoHudBar = !isFullscreen ? document.querySelector('header.hud-bar') : null;

        var mountTarget = null;
        var modeItems = [];
        var actionItems = [];
        var infoItems = [];

        if (topbarActions) {
            mountTarget = topbarActions;
            if (hudTl) {
                var hudModeNodes = hudTl.querySelectorAll(':scope > .cg-mode-pill, :scope > .mode-toggle, :scope > .mode-selector, :scope > .difficulty-selector, :scope > .cg-seg, :scope > #hard-toggle');
                for (var i = 0; i < hudModeNodes.length; i++) {
                    modeItems.push(hudModeNodes[i]);
                }
            }
            var topChildren = Array.prototype.slice.call(topbarActions.children);
            for (var j = 0; j < topChildren.length; j++) {
                var child = topChildren[j];
                if (child.classList.contains('atelier-burger-btn')) continue;
                if (isQuickTopbarButton(child)) continue;
                actionItems.push(child);
            }
        } else if (headerBar) {
            mountTarget = headerBar.querySelector('.header-actions, .header-controls') || headerBar;
            var hdrModes = headerBar.querySelectorAll('.mode-toggle, .mode-selector, .difficulty-selector');
            for (var hm = 0; hm < hdrModes.length; hm++) {
                modeItems.push(hdrModes[hm]);
            }
            var panelModes = document.querySelectorAll('.selectors-row > .mode-selector, .selectors-row > .difficulty-selector');
            for (var pm = 0; pm < panelModes.length; pm++) {
                modeItems.push(panelModes[pm]);
            }
            var hdrChildren = Array.prototype.slice.call(mountTarget.children);
            for (var hc = 0; hc < hdrChildren.length; hc++) {
                var el = hdrChildren[hc];
                if (el.classList.contains('atelier-burger-btn') || el.classList.contains('stats-bar')) continue;
                if (modeItems.indexOf(el) !== -1) continue;
                if (isQuickTopbarButton(el)) continue;
                if (el.tagName === 'BUTTON' || el.tagName === 'A') {
                    actionItems.push(el);
                }
            }
            var backBtn = headerBar.querySelector('.back-btn');
            if (backBtn && actionItems.indexOf(backBtn) === -1) {
                actionItems.push(backBtn);
            }
        } else if (panoHudBar) {
            mountTarget = panoHudBar.querySelector('.hud-right') || panoHudBar;
            var hudModeEl = document.getElementById('hud-mode');
            if (hudModeEl && hudModeEl.closest('.hud-stat')) {
                infoItems.push(hudModeEl.closest('.hud-stat'));
            }
            var lobbyBtn = document.getElementById('open-lobby-btn');
            if (lobbyBtn) actionItems.push(lobbyBtn);
            var backLink = panoHudBar.querySelector('.back-link');
            if (backLink) actionItems.push(backLink);
        } else {
            return;
        }

        if (!mountTarget || (modeItems.length === 0 && actionItems.length === 0 && infoItems.length === 0)) {
            return;
        }

        // Create anchor comment nodes so elements return to their exact original DOM slots on desktop
        var tracked = [];
        function trackList(list, slot) {
            for (var k = 0; k < list.length; k++) {
                var node = list[k];
                if (!node || !node.parentNode) continue;
                var anchor = document.createComment('atelier-slot');
                node.parentNode.insertBefore(anchor, node);
                if (slot === 'action' && !hasVisibleTextLabel(node)) {
                    node.setAttribute('data-menu-label', getLabelForAction(node));
                    node.dataset.atelierAutoLabel = '1';
                }
                if (node.classList && node.classList.contains('cg-music-control')) {
                    var musicBtn = node.querySelector('.cg-icon-btn');
                    if (musicBtn) {
                        musicBtn.setAttribute('data-menu-label', t('atelier.music', 'Music'));
                    }
                }
                tracked.push({ el: node, anchor: anchor, slot: slot });
            }
        }

        trackList(infoItems, 'info');
        trackList(modeItems, 'mode');
        trackList(actionItems, 'action');

        // Keep mute button drawer label synced with CG mute state
        if (window.CG && typeof window.CG.onMuteChange === 'function') {
            window.CG.onMuteChange(function (muted) {
                var muteBtns = document.querySelectorAll('.cg-mute-btn');
                var label = muted ? t('atelier.muted', 'Muted') : t('atelier.sound', 'Sound');
                for (var m = 0; m < muteBtns.length; m++) {
                    muteBtns[m].setAttribute('data-menu-label', label);
                }
            });
        }

        // Build burger button
        var burgerBtn = document.createElement('button');
        burgerBtn.type = 'button';
        burgerBtn.id = 'atelier-burger-btn';
        burgerBtn.className = 'atelier-burger-btn';
        burgerBtn.setAttribute('aria-label', t('atelier.openMenu', 'Open game menu'));
        burgerBtn.setAttribute('aria-expanded', 'false');
        burgerBtn.setAttribute('aria-controls', 'atelier-mobile-drawer');
        burgerBtn.innerHTML = '<span class="atelier-burger-lines" aria-hidden="true"><span></span><span></span><span></span></span>';
        mountTarget.appendChild(burgerBtn);

        // Build dimmed backdrop
        var backdrop = document.createElement('div');
        backdrop.id = 'atelier-mobile-backdrop';
        backdrop.className = 'atelier-mobile-backdrop';
        backdrop.setAttribute('aria-hidden', 'true');
        document.body.appendChild(backdrop);

        // Build slide-down popover drawer
        var drawer = document.createElement('div');
        drawer.id = 'atelier-mobile-drawer';
        drawer.className = 'atelier-mobile-drawer';
        drawer.setAttribute('role', 'dialog');
        drawer.setAttribute('aria-label', t('atelier.gameMenu', 'Game Menu'));

        var head = document.createElement('div');
        head.className = 'atelier-drawer-head';
        var title = document.createElement('div');
        title.className = 'atelier-drawer-title';
        title.textContent = t('atelier.menu', 'Menu');
        var closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'atelier-drawer-close';
        closeBtn.setAttribute('aria-label', t('atelier.closeMenuShort', 'Close menu'));
        closeBtn.textContent = '\u00D7';
        head.appendChild(title);
        head.appendChild(closeBtn);
        drawer.appendChild(head);

        var infoWrap = document.createElement('div');
        infoWrap.className = 'atelier-drawer-section atelier-drawer-info';
        infoWrap.hidden = infoItems.length === 0;
        drawer.appendChild(infoWrap);

        var modeSec = document.createElement('div');
        modeSec.className = 'atelier-drawer-section';
        modeSec.hidden = modeItems.length === 0;
        var modeLbl = document.createElement('div');
        modeLbl.className = 'atelier-drawer-label';
        modeLbl.textContent = t('atelier.modeAndOptions', 'Mode & Options');
        var modeBox = document.createElement('div');
        modeBox.className = 'atelier-drawer-modes';
        modeSec.appendChild(modeLbl);
        modeSec.appendChild(modeBox);
        drawer.appendChild(modeSec);

        var actSec = document.createElement('div');
        actSec.className = 'atelier-drawer-section';
        actSec.hidden = actionItems.length === 0;
        var actLbl = document.createElement('div');
        actLbl.className = 'atelier-drawer-label';
        actLbl.textContent = t('atelier.controls', 'Controls');
        var actBox = document.createElement('div');
        actBox.className = 'atelier-drawer-actions';
        actSec.appendChild(actLbl);
        actSec.appendChild(actBox);
        drawer.appendChild(actSec);

        document.body.appendChild(drawer);

        var isOpen = false;
        var isMobile = false;

        function syncMenuI18n() {
            burgerBtn.setAttribute('aria-label', isOpen ? t('atelier.closeMenu', 'Close game menu') : t('atelier.openMenu', 'Open game menu'));
            drawer.setAttribute('aria-label', t('atelier.gameMenu', 'Game Menu'));
            title.textContent = t('atelier.menu', 'Menu');
            closeBtn.setAttribute('aria-label', t('atelier.closeMenuShort', 'Close menu'));
            modeLbl.textContent = t('atelier.modeAndOptions', 'Mode & Options');
            actLbl.textContent = t('atelier.controls', 'Controls');

            for (var tIdx = 0; tIdx < tracked.length; tIdx++) {
                var rec = tracked[tIdx];
                if (!rec || !rec.el) continue;
                if (rec.slot === 'action' && (rec.el.dataset.atelierAutoLabel === '1' || rec.el.hasAttribute('data-menu-label-i18n'))) {
                    rec.el.setAttribute('data-menu-label', getLabelForAction(rec.el));
                }
                if (rec.el.classList && rec.el.classList.contains('cg-music-control')) {
                    var mb = rec.el.querySelector('.cg-icon-btn');
                    if (mb) mb.setAttribute('data-menu-label', t('atelier.music', 'Music'));
                }
            }
        }

        if (window.CGI18n && typeof window.CGI18n.onLangChange === 'function') {
            window.CGI18n.onLangChange(function () {
                syncWallpaperTitle();
                syncMenuI18n();
            });
        }

        function setOpen(next) {
            isOpen = Boolean(next);
            if (isOpen) {
                var btnRect = burgerBtn.getBoundingClientRect();
                var topPx = Math.max(52, Math.min(Math.round(btnRect.bottom + 8), Math.max(60, window.innerHeight - 180)));
                drawer.style.top = topPx + 'px';
                drawer.style.maxHeight = 'calc(100dvh - ' + (topPx + 14) + 'px)';
            }
            drawer.classList.toggle('open', isOpen);
            backdrop.classList.toggle('open', isOpen);
            document.body.classList.toggle('atelier-menu-open', isOpen);
            burgerBtn.setAttribute('aria-expanded', String(isOpen));
            burgerBtn.setAttribute('aria-label', isOpen ? t('atelier.closeMenu', 'Close game menu') : t('atelier.openMenu', 'Open game menu'));
            if (isOpen) {
                var themePop = document.getElementById('cg-theme-popover');
                if (themePop && themePop.classList.contains('open')) {
                    themePop.classList.remove('open');
                    var tb = document.querySelector('.cg-theme-btn');
                    if (tb) tb.setAttribute('aria-expanded', 'false');
                }
                if (window.CG && typeof window.CG.sfx === 'function') window.CG.sfx('open');
            } else {
                if (window.CG && typeof window.CG.sfx === 'function') window.CG.sfx('close');
            }
        }

        function syncHudClearance() {
            if (!isMobile || !topbarActions) return;
            var rect = topbarActions.getBoundingClientRect();
            var w = Math.max(44, Math.ceil(rect.width));
            document.body.style.setProperty('--atelier-topbar-right-w', (w + 8) + 'px');
        }

        function applyLayout(mobile) {
            if (mobile === isMobile) {
                if (mobile) syncHudClearance();
                return;
            }
            isMobile = mobile;
            if (!mobile && isOpen) {
                isOpen = false;
                drawer.classList.remove('open');
                backdrop.classList.remove('open');
                document.body.classList.remove('atelier-menu-open');
                burgerBtn.setAttribute('aria-expanded', 'false');
            }

            if (mobile) {
                for (var idx = 0; idx < tracked.length; idx++) {
                    var item = tracked[idx];
                    if (item.slot === 'info') {
                        infoWrap.appendChild(item.el);
                    } else if (item.slot === 'mode') {
                        modeBox.appendChild(item.el);
                    } else {
                        actBox.appendChild(item.el);
                    }
                }
                document.body.classList.add('atelier-mobile-nav');
                requestAnimationFrame(syncHudClearance);
            } else {
                for (var r = tracked.length - 1; r >= 0; r--) {
                    var rec = tracked[r];
                    if (rec.anchor.parentNode) {
                        rec.anchor.parentNode.insertBefore(rec.el, rec.anchor.nextSibling);
                    }
                }
                document.body.classList.remove('atelier-mobile-nav');
                document.body.style.removeProperty('--atelier-topbar-right-w');
            }
        }

        burgerBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            setOpen(!isOpen);
        });

        closeBtn.addEventListener('click', function () {
            setOpen(false);
        });

        backdrop.addEventListener('click', function () {
            setOpen(false);
        });

        // Capture phase so buttons that stopPropagation (like .cg-theme-btn) still close our drawer
        drawer.addEventListener('click', function (e) {
            var targetBtn = e.target && e.target.closest ? e.target.closest('button, a') : null;
            if (targetBtn && isAutoCloseAction(targetBtn)) {
                setOpen(false);
            }
        }, true);

        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && isOpen) {
                setOpen(false);
            }
        });

        var mq = window.matchMedia('(max-width: 780px), (max-height: 500px)');
        applyLayout(mq.matches);
        if (typeof mq.addEventListener === 'function') {
            mq.addEventListener('change', function (ev) { applyLayout(ev.matches); });
        } else if (typeof mq.addListener === 'function') {
            mq.addListener(function (ev) { applyLayout(ev.matches); });
        }

        window.addEventListener('resize', syncHudClearance, { passive: true });
        if (topbarActions && typeof MutationObserver === 'function') {
            var mo = new MutationObserver(syncHudClearance);
            mo.observe(topbarActions, { attributes: true, subtree: true, attributeFilter: ['style', 'class'] });
        }
        if (topbarActions && typeof ResizeObserver === 'function') {
            var ro = new ResizeObserver(syncHudClearance);
            ro.observe(topbarActions);
        }
    }

    function init() {
        var wallpaperUrl = getWallpaperUrl();
        var isFullscreen = !!(document.body && document.body.getAttribute('data-cg-fullscreen') === '1');
        if (wallpaperUrl) {
            var stored = null;
            try { stored = localStorage.getItem(KEY); } catch (e) { /* private mode */ }
            var on = isFullscreen ? (stored !== '0') : (stored === '1');
            if (location.search.indexOf('wallpaper=1') !== -1) on = true;
            if (location.search.indexOf('wallpaper=0') !== -1) on = false;
            apply(on);

            preloadWallpaper(wallpaperUrl, function () {
                if (isFullscreen) {
                    apply(false);
                }
            });

            var btn = document.getElementById('btn-wallpaper');
            if (btn) {
                btn.addEventListener('click', function () {
                    on = !document.body.classList.contains('wallpaper-on');
                    try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) { /* ignore */ }
                    apply(on);
                    document.dispatchEvent(new CustomEvent('atelier-wallpaper-change', { detail: { enabled: on } }));
                });
            }
        }

        document.addEventListener('keydown', function (e) {
            if (e.key !== 'Escape') return;
            var openModals = document.querySelectorAll('.modal-overlay.active');
            openModals.forEach(function (m) { m.classList.remove('active'); });
            if (document.body && document.body.getAttribute('data-cg-fullscreen') === '1') {
                var openOverlays = document.querySelectorAll('.cg-overlay.active, .cg-overlay.open, .cg-overlay[data-open="true"]');
                openOverlays.forEach(function (o) {
                    o.classList.remove('active', 'open');
                    o.removeAttribute('data-open');
                });
            }
        });

        if (document.body && document.body.getAttribute('data-cg-fullscreen') === '1' && window.CG) {
            if (document.querySelector('.cg-topbar-actions') && typeof window.CG.mountActions === 'function') {
                window.CG.mountActions();
            }
            var legacySfxBtn = document.getElementById('btn-sfx');
            if (legacySfxBtn && typeof window.CG.onMuteChange === 'function') {
                var syncLegacySfx = function (muted) {
                    var icon = legacySfxBtn.querySelector('i');
                    if (icon) {
                        icon.className = muted ? 'fa-solid fa-volume-xmark' : 'fa-solid fa-volume-high';
                    }
                    legacySfxBtn.setAttribute('aria-pressed', String(!muted));
                };
                syncLegacySfx(window.CG.isMuted());
                window.CG.onMuteChange(syncLegacySfx);
            }
        }

        initMobileMenu();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
