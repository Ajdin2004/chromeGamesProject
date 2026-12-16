/* ============================================================
   ATELIER NO.5 · GAME SHELL — shared behaviour
   Wallpaper toggle: flat charcoal by default, opt-in per-game
   wallpaper, preference persisted in localStorage.
   Loaded before each game's own script.
   ============================================================ */
(function () {
    var KEY = 'atelier_wallpaper';

    function apply(on) {
        document.body.classList.toggle('wallpaper-on', on);
        var btn = document.getElementById('btn-wallpaper');
        if (!btn) return;
        btn.classList.toggle('active', on);
        btn.title = on ? 'Hide wallpaper' : 'Show wallpaper';
        var icon = btn.querySelector('i');
        if (icon) icon.className = on ? 'fa-solid fa-image' : 'fa-regular fa-image';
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
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
