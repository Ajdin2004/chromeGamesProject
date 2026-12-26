(function () {
    function getCssValue(name) {
        return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    }

    function initWallpaper() {
        var button = document.getElementById('btn-wallpaper');
        var animatedWallpaper = getCssValue('--wallpaper-animated');
        if (!button || !animatedWallpaper || animatedWallpaper === 'none') return;

        var defaultWallpaper = getCssValue('--wallpaper-static') || getCssValue('--wallpaper');
        var finalWallpaper = getCssValue('--wallpaper-final');
        var durationMs = Number.parseFloat(getCssValue('--wallpaper-duration-ms'));
        if (!defaultWallpaper || (finalWallpaper && finalWallpaper !== 'none' && (!Number.isFinite(durationMs) || durationMs <= 0))) {
            console.error('Animated wallpaper is missing a static source or has an invalid final-frame duration.');
            return;
        }
        if (finalWallpaper === 'none') finalWallpaper = '';

        var root = document.documentElement;
        var playbackTimer = null;
        root.style.setProperty('--wallpaper', defaultWallpaper);
        root.style.setProperty('--bg-blur', getCssValue('--wallpaper-blur'));
        document.body.classList.add('atelier-static-wallpaper');

        // Preload GIF + final frame off-thread; only swap once decoded so there is
        // never a black flash, and start the final-frame timer when playback truly starts.
        function urlOf(v) {
            var m = /url\(\s*["']?([^"')]+)["']?\s*\)/.exec(v || '');
            return m ? m[1] : '';
        }
        var preloads = {};
        function preload(cssValue) {
            var src = urlOf(cssValue);
            if (!src) return Promise.resolve();
            if (!preloads[src]) {
                var img = new Image();
                img.decoding = 'async';
                img.src = src;
                preloads[src] = (img.decode ? img.decode() : new Promise(function (r, j) { img.onload = r; img.onerror = j; }))
                    .catch(function () {});
            }
            return preloads[src];
        }
        // Start fetching after the page is interactive, without competing with first paint.
        function startPreload() {
            preload(defaultWallpaper);
            preload(animatedWallpaper);
            if (finalWallpaper) preload(finalWallpaper);
        }
        var idle = window.requestIdleCallback || function (cb) { return setTimeout(cb, 200); };
        if (document.readyState === 'complete') idle(startPreload);
        else window.addEventListener('load', function () { idle(startPreload); }, { once: true });

        function playWallpaper() {
            window.clearTimeout(playbackTimer);
            var token = playbackTimer = window.setTimeout(function () {}, 0);
            Promise.all([preload(animatedWallpaper), finalWallpaper ? preload(finalWallpaper) : null]).then(function () {
                if (playbackTimer !== token || !document.body.classList.contains('wallpaper-on')) return;
                beginPlayback();
            });
        }

        function beginPlayback() {
            root.style.setProperty('--wallpaper', animatedWallpaper);
            if (!finalWallpaper) { playbackTimer = null; return; }
            playbackTimer = window.setTimeout(function () {
                if (document.body.classList.contains('wallpaper-on')) {
                    root.style.setProperty('--wallpaper', finalWallpaper);
                }
                playbackTimer = null;
            }, durationMs);
        }

        document.addEventListener('atelier-wallpaper-change', function (event) {
            window.clearTimeout(playbackTimer);
            playbackTimer = null;
            if (event.detail.enabled) {
                playWallpaper();
            } else {
                root.style.setProperty('--wallpaper', defaultWallpaper);
            }
        });

        function playIfEnabled() {
            if (document.body.classList.contains('wallpaper-on')) playWallpaper();
        }
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', playIfEnabled, { once: true });
        } else {
            playIfEnabled();
        }
    }

    var DEFAULT_MUSIC_VOLUME = 0.05;

    function readMusicVolume(key) {
        var stored;
        try {
            stored = localStorage.getItem(key);
        } catch (e) {
            return DEFAULT_MUSIC_VOLUME;
        }
        if (stored === null) return DEFAULT_MUSIC_VOLUME;

        var value = Number(stored);
        if (Number.isFinite(value) && value >= 0 && value <= 1) return value;
        console.warn('Invalid saved music volume; using the default.');
        return DEFAULT_MUSIC_VOLUME;
    }

    function initMusic(options) {
        if (!options || !options.button || !options.audio || !options.key) return;

        // Delegate to the unified site-wide CGMusic engine when available,
        // or queue attachment while cg-music.js finishes loading.
        if (window.CGMusic && typeof window.CGMusic.attachGameAudio === 'function') {
            window.CGMusic.attachGameAudio(options);
            return;
        }
        if (typeof document !== 'undefined' && document.head) {
            window.__cgMusicPendingAttach = options;
            if (!document.querySelector('script[src*="cg-music.js"]')) {
                var s = document.createElement('script');
                s.src = '../shared/cg-music.js';
                s.async = true;
                document.head.appendChild(s);
            }
            return;
        }

        var button = options.button;
        var audio = options.audio;
        var musicKey = options.key + '_music_enabled';
        var volumeKey = options.key + '_music_volume';
        var baseScale = typeof options.baseScale === 'number' ? options.baseScale : 0.14;
        var fallbackScale = typeof options.fallbackScale === 'number' ? options.fallbackScale : 0.08;
        var volume = readMusicVolume(volumeKey);
        var enabled = true;
        var unlockHandler = null;

        try {
            var storedEnabled = localStorage.getItem(musicKey);
            enabled = storedEnabled === null ? true : storedEnabled === 'true';
        } catch (e) { /* ignore */ }

        var control = button.closest('.cg-music-control');
        if (!control) {
            control = document.createElement('div');
            control.className = 'cg-music-control';
            button.parentNode.insertBefore(control, button);
            control.appendChild(button);
        }
        control.setAttribute('data-menu-label', 'Music');

        var popout = control.querySelector('.music-volume-popout');
        if (!popout) {
            popout = document.createElement('div');
            popout.className = 'music-volume-popout';
            popout.setAttribute('role', 'group');
            popout.setAttribute('aria-label', 'Background music volume');

            var label = document.createElement('label');
            label.textContent = 'Music volume';
            var output = document.createElement('output');
            output.className = 'music-volume-value';
            var slider = document.createElement('input');
            slider.type = 'range';
            slider.min = '0';
            slider.max = '100';
            slider.step = '1';
            slider.setAttribute('aria-label', 'Music volume');
            output.htmlFor = slider.id = options.key + '-music-volume-slider';
            label.htmlFor = slider.id;
            output.id = options.key + '-music-volume-value';
            popout.appendChild(label);
            popout.appendChild(output);
            popout.appendChild(slider);
            control.appendChild(popout);
        }

        var sliderElement = popout.querySelector('input[type="range"]');
        var outputElement = popout.querySelector('output');
        if (!sliderElement) {
            console.error('Music volume popout is missing its slider.');
            return;
        }
        sliderElement.min = '0';
        sliderElement.max = '100';
        sliderElement.step = '1';
        sliderElement.setAttribute('aria-label', 'Music volume');

        function updateVolume() {
            if (window.CG && window.CG.audio && typeof window.CG.audio.registerMedia === 'function') {
                window.CG.audio.registerMedia(audio, baseScale * volume);
            } else {
                audio.volume = fallbackScale * volume;
            }
        }

        function updateButton() {
            button.classList.toggle('playing', enabled);
            button.setAttribute('aria-pressed', String(enabled));
            button.setAttribute('aria-label', enabled ? 'Pause music' : 'Play music');
            button.title = enabled ? 'Pause music' : 'Play music';
            button.innerHTML = enabled
                ? '<i class="fa-solid fa-volume-high"></i>'
                : '<i class="fa-solid fa-volume-xmark"></i>';
        }

        function clearUnlockHandler() {
            if (!unlockHandler) return;
            document.removeEventListener('click', unlockHandler);
            document.removeEventListener('keydown', unlockHandler);
            unlockHandler = null;
        }

        function playMusic() {
            if (!enabled) return;
            if (window.CG && window.CG.audio && typeof window.CG.audio.getContext === 'function') {
                window.CG.audio.getContext();
            }
            audio.play().then(function () {
                clearUnlockHandler();
                updateButton();
                if (typeof options.onPlaying === 'function') options.onPlaying();
            }).catch(function () {
                if (!enabled) return;
                if (typeof options.onBlocked === 'function') options.onBlocked();
                if (unlockHandler) return;
                unlockHandler = function () {
                    clearUnlockHandler();
                    if (enabled) playMusic();
                };
                document.addEventListener('click', unlockHandler, { once: true });
                document.addEventListener('keydown', unlockHandler, { once: true });
            });
        }

        function setEnabled(next) {
            enabled = Boolean(next);
            try {
                localStorage.setItem(musicKey, String(enabled));
            } catch (e) { /* ignore */ }
            updateButton();
            if (enabled) {
                playMusic();
            } else {
                clearUnlockHandler();
                audio.pause();
            }
        }

        try { audio.crossOrigin = 'anonymous'; } catch (e) { /* ignore */ }
        audio.addEventListener('error', function (event) {
            console.error('Background music failed to load or play', event, audio.error);
            if (typeof options.onError === 'function') options.onError(event);
        });

        sliderElement.value = String(Math.round(volume * 100));
        if (outputElement) outputElement.value = sliderElement.value + '%';
        sliderElement.addEventListener('input', function () {
            volume = Number(sliderElement.value) / 100;
            if (outputElement) outputElement.value = sliderElement.value + '%';
            updateVolume();
            try {
                localStorage.setItem(volumeKey, String(volume));
            } catch (e) { /* ignore */ }
        });

        control.addEventListener('pointerenter', function () {
            control.classList.remove('pointer-away');
        });
        control.addEventListener('pointerleave', function () {
            control.classList.add('pointer-away');
        });
        control.addEventListener('focusin', function () {
            control.classList.remove('pointer-away');
        });
        document.addEventListener('pointerdown', function (event) {
            if (!control.contains(event.target)) control.classList.add('pointer-away');
        });

        updateVolume();
        updateButton();
        button.addEventListener('click', function () {
            setEnabled(!enabled);
        });
        if (enabled) playMusic();
    }

    var VO_VOL_KEY = 'cg_voiceline_volume';
    var voListeners = [];

    function getVoVolume() {
        try {
            var raw = localStorage.getItem(VO_VOL_KEY);
            if (raw !== null) {
                var parsed = Number(raw);
                if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) return parsed;
            }
        } catch (e) { /* ignore */ }
        return 0.2;
    }

    function initVoVolumeControl() {
        var slider = document.getElementById('vo-volume-slider');
        var label = document.getElementById('vo-volume-label');
        if (!slider) return;
        var initial = getVoVolume();
        var pct = Math.round(initial * 100);
        slider.value = String(pct);
        if (label) label.textContent = pct + '%';
        slider.addEventListener('input', function () {
            var v = Math.max(0, Math.min(1, Number(slider.value) / 100));
            if (label) label.textContent = Math.round(v * 100) + '%';
            try { localStorage.setItem(VO_VOL_KEY, String(v)); } catch (e) { /* ignore */ }
            for (var i = 0; i < voListeners.length; i++) {
                try { voListeners[i](v); } catch (e) { /* ignore */ }
            }
        });
    }

    window.getVoVolume = getVoVolume;
    window.onVoVolumeChange = function (fn) {
        if (typeof fn === 'function') voListeners.push(fn);
    };

    window.AtelierMedia = { initMusic: initMusic, getVoVolume: getVoVolume };
    initWallpaper();
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initVoVolumeControl);
    } else {
        initVoVolumeControl();
    }
})();
