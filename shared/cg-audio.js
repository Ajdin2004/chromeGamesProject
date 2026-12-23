/* ============================================================
   CHROMIUM GAMES · UNIFIED SOUND & MUSIC MIXER (shared/cg-audio.js)
   Persistent ambient playlist across hub <-> game navigation,
   plus bidirectional SFX volume/mute sync with window.CG & index.html.
   Exposes window.CGAudio.
   ============================================================ */
(function (window, document) {
    'use strict';

    if (window.CGAudio) return;

    var KEYS = {
        MUSIC_VOL: 'cg_music_volume',
        MUSIC_MUTED: 'cg_music_muted',
        MUSIC_TRACK: 'cg_music_track',
        MUSIC_PLAYING: 'cg_music_playing',
        MUSIC_SHUFFLE: 'cg_music_shuffle',
        MUSIC_LOOP: 'cg_music_loop',
        MUSIC_POS: 'cg_music_pos',
        MUSIC_POS_TRACK: 'cg_music_pos_track',
        SFX_VOL: 'cg_volume',
        SFX_MUTED: 'sfx_muted'
    };

    var DEFAULT_MUSIC_VOL = 0.35;
    var DEFAULT_SFX_VOL = 0.7;

    var PLAYLIST = [
        { file: 'loltrack.mp3', title: 'Rift Horizon' },
        { file: 'genshintrack.mp3', title: 'Teyvat Breeze' },
        { file: 'starrailtrack.mp3', title: 'Astral Express' },
        { file: 'wuwatrack.mp3', title: 'Solaris Drift' },
        { file: 'zzztrack.mp3', title: 'New Eridu Beat' },
        { file: 'deadlockdle.mp3', title: 'Cursed Alley' },
        { file: 'endfieldle.mp3', title: 'Talos-II Signal' },
        { file: 'silverpalacedle.mp3', title: 'Silver Reverie' }
    ];

    /* ---------- SVG Icons ---------- */
    var SVG_HEADPHONES = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18v-6a9 9 0 0 1 18 0v6"></path><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3z"></path><path d="M3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"></path></svg>';
    var SVG_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>';
    var SVG_PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"></rect><rect x="14" y="4" width="4" height="16" rx="1"></rect></svg>';
    var SVG_PREV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="19 20 9 12 19 4 19 20" fill="currentColor"></polygon><line x1="5" y1="19" x2="5" y2="5"></line></svg>';
    var SVG_NEXT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="5 4 15 12 5 20 5 4" fill="currentColor"></polygon><line x1="19" y1="5" x2="19" y2="19"></line></svg>';
    var SVG_SHUFFLE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="16 3 21 3 21 8"></polyline><line x1="4" y1="20" x2="21" y2="3"></line><polyline points="21 16 21 21 16 21"></polyline><line x1="15" y1="15" x2="21" y2="21"></line><line x1="4" y1="4" x2="9" y2="9"></line></svg>';
    var SVG_LOOP_ALL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><polyline points="7 23 3 19 7 15"></polyline><path d="M21 13v2a4 4 0 0 1-4 4H3"></path></svg>';
    var SVG_LOOP_ONE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><polyline points="7 23 3 19 7 15"></polyline><path d="M21 13v2a4 4 0 0 1-4 4H3"></path><text x="12" y="15.2" text-anchor="middle" font-size="8.5" font-weight="800" fill="currentColor" stroke="none" font-family="monospace">1</text></svg>';
    var SVG_VOL_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>';
    var SVG_VOL_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>';

    /* ---------- Helpers ---------- */
    function clamp(v, min, max) {
        return Math.min(max, Math.max(min, v));
    }

    function readLS(key) {
        try {
            return window.localStorage.getItem(key);
        } catch (e) {
            return null;
        }
    }

    function writeLS(key, val) {
        try {
            window.localStorage.setItem(key, String(val));
        } catch (e) { /* private mode / quota */ }
    }

    function readSS(key) {
        try {
            return window.sessionStorage.getItem(key);
        } catch (e) {
            return null;
        }
    }

    function writeSS(key, val) {
        try {
            window.sessionStorage.setItem(key, String(val));
        } catch (e) { /* private mode */ }
    }

    function parseNum(raw, fallback, min, max) {
        if (raw === null || raw === '') return fallback;
        var n = parseFloat(raw);
        if (!isFinite(n)) return fallback;
        return clamp(n, min, max);
    }

    function detectAssetPrefix() {
        try {
            var scripts = document.getElementsByTagName ? document.getElementsByTagName('script') : [];
            for (var i = scripts.length - 1; i >= 0; i--) {
                var src = scripts[i].getAttribute('src') || '';
                if (/cg-audio\.js(\?.*)?$/i.test(src)) {
                    var idx = src.toLowerCase().lastIndexOf('shared/cg-audio.js');
                    if (idx !== -1) {
                        return src.slice(0, idx);
                    }
                    if (/^https?:\/\//i.test(src)) {
                        var url = new URL(src, window.location.href);
                        var path = url.pathname;
                        var pIdx = path.toLowerCase().lastIndexOf('shared/cg-audio.js');
                        if (pIdx !== -1) return path.slice(0, pIdx);
                    }
                }
            }
        } catch (e) { /* ignore */ }
        try {
            var locPath = (window.location && window.location.pathname) ? window.location.pathname : '';
            if (/\/(games|wordGames)\//i.test(locPath)) {
                return '../';
            }
        } catch (e) { /* ignore */ }
        return '';
    }

    var ASSET_PREFIX = detectAssetPrefix();

    function trackUrl(idx) {
        var safeIdx = clamp(Math.floor(idx) || 0, 0, PLAYLIST.length - 1);
        return ASSET_PREFIX + 'music/' + PLAYLIST[safeIdx].file;
    }

    /* ---------- Fallback Styles (when shared/cg-shell.css is not loaded, e.g. index.html) ---------- */
    function ensureFallbackStyles() {
        try {
            if (!document || !document.head) return;
            if (document.querySelector('link[href*="cg-shell.css"]')) return;
            if (document.getElementById('cg-audio-fallback-css')) return;
            var style = document.createElement('style');
            style.id = 'cg-audio-fallback-css';
            style.textContent = [
                '.cg-mixer-btn{position:relative;display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;min-width:36px;padding:0;background:var(--bg-1,#101827);border:var(--b-w,2px) solid var(--line,#2d405b);border-radius:var(--r-sm,4px);color:var(--ink,#eef3f8);cursor:pointer;transition:border-color .15s ease,color .15s ease,background .15s ease,transform .12s ease;}',
                '.cg-mixer-btn svg{width:16px;height:16px;display:block;flex-shrink:0;}',
                '.cg-mixer-btn:hover{border-color:var(--accent,#e4572e);color:var(--accent,#e4572e);transform:translateY(-1px);}',
                '.cg-mixer-btn:active{transform:translateY(0);}',
                '.cg-mixer-btn[aria-expanded="true"]{background:var(--accent,#e4572e);border-color:var(--accent,#e4572e);color:var(--accent-fg,#fff);}',
                '.cg-mixer-btn .cg-mixer-dot{position:absolute;top:5px;right:5px;width:6px;height:6px;border-radius:50%;background:var(--accent,#e4572e);opacity:0;pointer-events:none;transition:opacity .15s ease;}',
                '.cg-mixer-btn.is-playing .cg-mixer-dot{opacity:1;box-shadow:0 0 0 2px var(--bg-1,#101827);}',
                '.cg-mixer-btn[aria-expanded="true"].is-playing .cg-mixer-dot{background:var(--accent-fg,#fff);box-shadow:none;}',
                '.cg-mixer-popover{position:fixed;z-index:1600;width:min(308px,calc(100vw - 16px));background:var(--bg-1,#101827);border:var(--b-w,2px) solid var(--line,#2d405b);border-radius:var(--r-md,6px);box-shadow:6px 6px 0 var(--accent-contrast,#0f0f11),0 18px 44px rgba(0,0,0,.45);padding:.85rem;display:none;flex-direction:column;gap:.72rem;color:var(--ink,#eef3f8);font-family:var(--font-body,system-ui,sans-serif);}',
                '.cg-mixer-popover.open{display:flex;}',
                '.cg-mixer-head{display:flex;align-items:center;justify-content:space-between;gap:.5rem;padding-bottom:.42rem;border-bottom:1px solid var(--line-soft,rgba(255,255,255,.16));}',
                '.cg-mixer-title{display:inline-flex;align-items:center;gap:.42rem;font-family:var(--font-mono,monospace);font-size:.72rem;font-weight:800;letter-spacing:.9px;text-transform:uppercase;color:var(--ink,#eef3f8);}',
                '.cg-mixer-title svg{width:14px;height:14px;color:var(--accent,#e4572e);}',
                '.cg-mixer-close{background:var(--bg-2,#172235);border:1px solid var(--line-soft,rgba(255,255,255,.18));border-radius:var(--r-sm,4px);color:var(--ink-muted,#a2afc0);width:26px;height:26px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;font-size:.95rem;line-height:1;}',
                '.cg-mixer-close:hover{border-color:var(--accent,#e4572e);color:var(--accent,#e4572e);}',
                '.cg-mixer-now{display:flex;align-items:center;gap:.65rem;padding:.55rem .65rem;background:var(--surface,var(--bg-2,#172235));border:1px solid var(--line-soft,rgba(255,255,255,.16));border-radius:var(--r-sm,4px);}',
                '.cg-mixer-eq{display:inline-flex;align-items:flex-end;gap:2.5px;height:18px;width:18px;flex-shrink:0;justify-content:center;}',
                '.cg-mixer-eq span{display:block;width:3px;height:4px;border-radius:1px;background:var(--ink-muted,#a2afc0);transition:height .18s ease,background .18s ease;}',
                '.cg-mixer-eq.is-playing span{background:var(--accent,#e4572e);animation:cgEqBar .75s ease-in-out infinite alternate;}',
                '.cg-mixer-eq.is-playing span:nth-child(1){animation-delay:0s;animation-duration:.62s;}',
                '.cg-mixer-eq.is-playing span:nth-child(2){animation-delay:.18s;animation-duration:.48s;}',
                '.cg-mixer-eq.is-playing span:nth-child(3){animation-delay:.32s;animation-duration:.72s;}',
                '.cg-mixer-eq.is-playing span:nth-child(4){animation-delay:.11s;animation-duration:.56s;}',
                '@keyframes cgEqBar{0%{height:4px;}100%{height:17px;}}',
                '.cg-mixer-track-info{min-width:0;flex:1;display:flex;flex-direction:column;gap:.1rem;}',
                '.cg-mixer-track-title{font-size:.86rem;font-weight:800;color:var(--ink,#eef3f8);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
                '.cg-mixer-track-meta{font-family:var(--font-mono,monospace);font-size:.64rem;font-weight:600;color:var(--ink-muted,#a2afc0);text-transform:uppercase;letter-spacing:.6px;}',
                '.cg-mixer-transport{display:grid;grid-template-columns:1fr 1fr 1.25fr 1fr 1fr;gap:.32rem;align-items:center;}',
                '.cg-mixer-ctrl{display:inline-flex;align-items:center;justify-content:center;height:34px;padding:0;background:var(--bg-2,#172235);border:var(--b-w,2px) solid var(--line-soft,rgba(255,255,255,.18));border-radius:var(--r-sm,4px);color:var(--ink,#eef3f8);cursor:pointer;transition:border-color .14s ease,color .14s ease,background .14s ease,transform .1s ease;}',
                '.cg-mixer-ctrl svg{width:15px;height:15px;display:block;}',
                '.cg-mixer-ctrl:hover{border-color:var(--accent,#e4572e);color:var(--accent,#e4572e);}',
                '.cg-mixer-ctrl:active{transform:scale(.95);}',
                '.cg-mixer-ctrl.active{border-color:var(--accent,#e4572e);color:var(--accent,#e4572e);background:var(--accent-soft,rgba(228,87,46,.16));}',
                '.cg-mixer-ctrl.cg-mixer-play{background:var(--accent,#e4572e);border-color:var(--accent,#e4572e);color:var(--accent-fg,#fff);height:36px;}',
                '.cg-mixer-ctrl.cg-mixer-play:hover{filter:brightness(1.08);color:var(--accent-fg,#fff);}',
                '.cg-mixer-select{width:100%;height:34px;padding:0 .55rem;background:var(--bg-2,#172235);border:1px solid var(--line-soft,rgba(255,255,255,.2));border-radius:var(--r-sm,4px);color:var(--ink,#eef3f8);font-family:var(--font-body,system-ui,sans-serif);font-size:.78rem;font-weight:600;cursor:pointer;}',
                '.cg-mixer-select:focus-visible{outline:2px solid var(--accent,#e4572e);outline-offset:1px;}',
                '.cg-mixer-sliders{display:flex;flex-direction:column;gap:.6rem;padding-top:.48rem;border-top:1px solid var(--line-soft,rgba(255,255,255,.16));}',
                '.cg-mixer-slider-group{display:flex;flex-direction:column;gap:.3rem;}',
                '.cg-mixer-slider-head{display:flex;align-items:center;justify-content:space-between;gap:.45rem;}',
                '.cg-mixer-mute-toggle{display:inline-flex;align-items:center;gap:.35rem;background:transparent;border:none;padding:0;color:var(--ink,#eef3f8);font-family:var(--font-mono,monospace);font-size:.66rem;font-weight:700;text-transform:uppercase;letter-spacing:.7px;cursor:pointer;}',
                '.cg-mixer-mute-toggle svg{width:14px;height:14px;color:var(--accent,#e4572e);}',
                '.cg-mixer-mute-toggle.is-muted{color:var(--ink-muted,#a2afc0);}',
                '.cg-mixer-mute-toggle.is-muted svg{color:var(--ink-muted,#a2afc0);}',
                '.cg-mixer-pct{font-family:var(--font-mono,monospace);font-size:.68rem;font-weight:700;color:var(--accent,#e4572e);font-variant-numeric:tabular-nums;}',
                '.cg-mixer-pct.is-muted{color:var(--ink-muted,#a2afc0);}',
                '.cg-mixer-range{-webkit-appearance:none;appearance:none;width:100%;height:7px;border-radius:999px;background:linear-gradient(90deg,var(--accent,#e4572e) 0%,var(--accent,#e4572e) var(--cg-pct,35%),var(--bg-2,#172235) var(--cg-pct,35%),var(--bg-2,#172235) 100%);border:1px solid var(--line-soft,rgba(255,255,255,.2));cursor:pointer;touch-action:manipulation;}',
                '.cg-mixer-range::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:16px;height:16px;border-radius:50%;background:var(--accent,#e4572e);border:2px solid var(--bg-1,#101827);box-shadow:0 0 0 1px var(--line,#2d405b);cursor:pointer;}',
                '.cg-mixer-range::-moz-range-thumb{width:16px;height:16px;border-radius:50%;background:var(--accent,#e4572e);border:2px solid var(--bg-1,#101827);box-shadow:0 0 0 1px var(--line,#2d405b);cursor:pointer;}',
                '.cg-mixer-range:focus-visible{outline:2px solid var(--accent,#e4572e);outline-offset:3px;}',
                '@media (pointer:coarse),(max-width:640px){.cg-mixer-btn{width:40px;min-width:40px;height:40px;}.cg-mixer-ctrl{height:40px;}.cg-mixer-ctrl.cg-mixer-play{height:42px;}.cg-mixer-close{width:34px;height:34px;}.cg-mixer-range{height:9px;}.cg-mixer-range::-webkit-slider-thumb{width:20px;height:20px;}.cg-mixer-range::-moz-range-thumb{width:20px;height:20px;}}',
                '@media (prefers-reduced-motion:reduce){.cg-mixer-eq.is-playing span{animation:none !important;height:10px;}.cg-mixer-btn,.cg-mixer-ctrl{transition:none !important;}}'
            ].join('\n');
            document.head.appendChild(style);
        } catch (e) { /* ignore */ }
    }

    /* ---------- State ---------- */
    var state = {
        musicVolume: parseNum(readLS(KEYS.MUSIC_VOL), DEFAULT_MUSIC_VOL, 0, 1),
        musicMuted: readLS(KEYS.MUSIC_MUTED) === '1',
        trackIndex: clamp(parseInt(readLS(KEYS.MUSIC_TRACK), 10) || 0, 0, PLAYLIST.length - 1),
        playing: readLS(KEYS.MUSIC_PLAYING) === '1',
        shuffle: readLS(KEYS.MUSIC_SHUFFLE) === '1',
        loop: readLS(KEYS.MUSIC_LOOP) === 'one' ? 'one' : 'all',
        sfxVolume: parseNum(readLS(KEYS.SFX_VOL), DEFAULT_SFX_VOL, 0, 1),
        sfxMuted: readLS(KEYS.SFX_MUTED) === '1'
    };

    var isSelfDispatch = false;
    var syncingCG = false;
    var cgBound = false;
    var autoplayArmed = false;
    var lastPosSave = 0;
    var pendingResumePos = null;

    var initialPosRaw = readSS(KEYS.MUSIC_POS);
    var initialPosTrackRaw = readSS(KEYS.MUSIC_POS_TRACK);
    if (initialPosRaw !== null && initialPosRaw !== '') {
        var parsedPos = parseFloat(initialPosRaw);
        if (isFinite(parsedPos) && parsedPos > 0) {
            if (initialPosTrackRaw === null || parseInt(initialPosTrackRaw, 10) === state.trackIndex) {
                pendingResumePos = parsedPos;
            }
        }
    }

    /* ---------- Persistent HTMLAudioElement ---------- */
    var audio = null;
    try {
        if (typeof Audio === 'function') {
            audio = new Audio();
            audio.preload = 'metadata';
            audio.src = trackUrl(state.trackIndex);
            audio.loop = (state.loop === 'one');
            audio.muted = state.musicMuted;
            audio.volume = state.musicMuted ? 0 : state.musicVolume;
        }
    } catch (e) {
        audio = null;
    }

    function savePosition(force) {
        if (!audio) return;
        var now = Date.now();
        if (!force && (now - lastPosSave) < 450) return;
        lastPosSave = now;
        try {
            if (isFinite(audio.currentTime) && audio.currentTime >= 0) {
                writeSS(KEYS.MUSIC_POS, audio.currentTime.toFixed(2));
                writeSS(KEYS.MUSIC_POS_TRACK, String(state.trackIndex));
            }
        } catch (e) { /* ignore */ }
    }

    function clearAutoplayListeners() {
        if (!autoplayArmed) return;
        autoplayArmed = false;
        window.removeEventListener('pointerdown', onFirstGesture, true);
        window.removeEventListener('keydown', onFirstGesture, true);
    }

    function onFirstGesture() {
        clearAutoplayListeners();
        if (state.playing && audio && audio.paused) {
            attemptPlay(true);
        }
    }

    function armAutoplayListeners() {
        if (autoplayArmed) return;
        autoplayArmed = true;
        window.addEventListener('pointerdown', onFirstGesture, { once: true, capture: true });
        window.addEventListener('keydown', onFirstGesture, { once: true, capture: true });
    }

    function attemptPlay(fromGesture) {
        if (!audio) return;
        applyAudioProps();
        try {
            var p = audio.play();
            if (p && typeof p.then === 'function') {
                p.then(function () {
                    clearAutoplayListeners();
                    syncUI();
                }).catch(function () {
                    if (!fromGesture && state.playing) {
                        armAutoplayListeners();
                    }
                    syncUI();
                });
            }
        } catch (e) {
            if (!fromGesture && state.playing) {
                armAutoplayListeners();
            }
        }
    }

    function applyAudioProps() {
        if (!audio) return;
        try {
            audio.loop = (state.loop === 'one');
            audio.muted = state.musicMuted;
            audio.volume = state.musicMuted ? 0 : clamp(state.musicVolume, 0, 1);
        } catch (e) { /* ignore */ }
    }

    if (audio) {
        audio.addEventListener('loadedmetadata', function () {
            if (pendingResumePos !== null && isFinite(pendingResumePos)) {
                var target = pendingResumePos;
                pendingResumePos = null;
                try {
                    if (audio.duration && target >= audio.duration - 0.5) {
                        target = 0;
                    }
                    audio.currentTime = Math.max(0, target);
                } catch (e) { /* ignore */ }
            }
        });
        audio.addEventListener('timeupdate', function () {
            savePosition(false);
        });
        audio.addEventListener('play', syncUI);
        audio.addEventListener('pause', syncUI);
        audio.addEventListener('ended', function () {
            if (state.loop === 'one') {
                try {
                    audio.currentTime = 0;
                    writeSS(KEYS.MUSIC_POS, '0');
                } catch (e) { /* ignore */ }
                if (state.playing) attemptPlay(false);
            } else {
                next(true);
            }
        });
        audio.addEventListener('error', function () {
            syncUI();
        });
    }

    window.addEventListener('pagehide', function () { savePosition(true); });
    window.addEventListener('beforeunload', function () { savePosition(true); });

    /* ---------- Sync Events ---------- */
    function emitChange() {
        isSelfDispatch = true;
        try {
            if (typeof CustomEvent === 'function') {
                window.dispatchEvent(new CustomEvent('cg-audio-change', {
                    detail: getState()
                }));
            }
        } catch (e) { /* ignore */ } finally {
            isSelfDispatch = false;
        }
    }

    function bindCGListeners() {
        if (cgBound || !window.CG) return;
        cgBound = true;
        if (typeof window.CG.onVolumeChange === 'function') {
            window.CG.onVolumeChange(function (v) {
                if (syncingCG) return;
                state.sfxVolume = clamp(parseNum(String(v), state.sfxVolume, 0, 1), 0, 1);
                syncUI();
                emitChange();
            });
        }
        if (typeof window.CG.onMuteChange === 'function') {
            window.CG.onMuteChange(function (m) {
                if (syncingCG) return;
                state.sfxMuted = Boolean(m);
                syncUI();
                emitChange();
            });
        }
    }

    function syncToCG(kind) {
        if (!window.CG) return;
        syncingCG = true;
        try {
            if (kind === 'sfxVol' && typeof window.CG.setVolume === 'function') {
                window.CG.setVolume(state.sfxVolume);
            } else if (kind === 'sfxMute' && typeof window.CG.setMuted === 'function') {
                window.CG.setMuted(state.sfxMuted);
            }
        } catch (e) { /* ignore */ } finally {
            syncingCG = false;
        }
    }

    /* ---------- State Actions ---------- */
    function getState() {
        return {
            musicVolume: state.musicVolume,
            musicMuted: state.musicMuted,
            trackIndex: state.trackIndex,
            track: PLAYLIST[state.trackIndex],
            playing: state.playing,
            shuffle: state.shuffle,
            loop: state.loop,
            sfxVolume: state.sfxVolume,
            sfxMuted: state.sfxMuted
        };
    }

    function setTrack(index, autoPlay) {
        var nextIdx = ((Math.floor(index) || 0) % PLAYLIST.length + PLAYLIST.length) % PLAYLIST.length;
        state.trackIndex = nextIdx;
        writeLS(KEYS.MUSIC_TRACK, String(nextIdx));
        pendingResumePos = null;
        writeSS(KEYS.MUSIC_POS, '0');
        writeSS(KEYS.MUSIC_POS_TRACK, String(nextIdx));
        if (audio) {
            try {
                audio.src = trackUrl(nextIdx);
                audio.currentTime = 0;
                audio.load();
            } catch (e) { /* ignore */ }
        }
        if (autoPlay === true) {
            state.playing = true;
            writeLS(KEYS.MUSIC_PLAYING, '1');
            attemptPlay(true);
        } else if (state.playing && autoPlay !== false) {
            attemptPlay(false);
        }
        syncUI();
        emitChange();
        return getState();
    }

    function play() {
        state.playing = true;
        writeLS(KEYS.MUSIC_PLAYING, '1');
        attemptPlay(true);
        syncUI();
        emitChange();
        return getState();
    }

    function pause() {
        state.playing = false;
        writeLS(KEYS.MUSIC_PLAYING, '0');
        clearAutoplayListeners();
        if (audio) {
            try { audio.pause(); } catch (e) { /* ignore */ }
        }
        savePosition(true);
        syncUI();
        emitChange();
        return getState();
    }

    function togglePlay() {
        return state.playing ? pause() : play();
    }

    function pickNextShuffleIndex() {
        if (PLAYLIST.length <= 1) return 0;
        var nextIdx = state.trackIndex;
        var guard = 0;
        while (nextIdx === state.trackIndex && guard < 12) {
            nextIdx = Math.floor(Math.random() * PLAYLIST.length);
            guard++;
        }
        return nextIdx;
    }

    function next(forceAutoPlay) {
        var nextIdx = state.shuffle
            ? pickNextShuffleIndex()
            : (state.trackIndex + 1) % PLAYLIST.length;
        return setTrack(nextIdx, forceAutoPlay !== undefined ? forceAutoPlay : state.playing);
    }

    function prev() {
        if (audio && audio.currentTime > 3) {
            try {
                audio.currentTime = 0;
                savePosition(true);
            } catch (e) { /* ignore */ }
            return getState();
        }
        var prevIdx = state.shuffle
            ? pickNextShuffleIndex()
            : (state.trackIndex - 1 + PLAYLIST.length) % PLAYLIST.length;
        return setTrack(prevIdx, state.playing);
    }

    function setMusicVolume(v) {
        var n = clamp(parseFloat(v), 0, 1);
        if (!isFinite(n)) return state.musicVolume;
        state.musicVolume = n;
        writeLS(KEYS.MUSIC_VOL, String(n));
        if (state.musicMuted && n > 0) {
            state.musicMuted = false;
            writeLS(KEYS.MUSIC_MUTED, '0');
        }
        applyAudioProps();
        syncUI();
        emitChange();
        return state.musicVolume;
    }

    function setMusicMuted(muted) {
        state.musicMuted = Boolean(muted);
        writeLS(KEYS.MUSIC_MUTED, state.musicMuted ? '1' : '0');
        applyAudioProps();
        syncUI();
        emitChange();
        return state.musicMuted;
    }

    function setSfxVolume(v) {
        var n = clamp(parseFloat(v), 0, 1);
        if (!isFinite(n)) return state.sfxVolume;
        state.sfxVolume = n;
        writeLS(KEYS.SFX_VOL, String(n));
        if (state.sfxMuted && n > 0) {
            state.sfxMuted = false;
            writeLS(KEYS.SFX_MUTED, '0');
            syncToCG('sfxMute');
        }
        syncToCG('sfxVol');
        syncUI();
        emitChange();
        return state.sfxVolume;
    }

    function setSfxMuted(muted) {
        state.sfxMuted = Boolean(muted);
        writeLS(KEYS.SFX_MUTED, state.sfxMuted ? '1' : '0');
        syncToCG('sfxMute');
        syncUI();
        emitChange();
        return state.sfxMuted;
    }

    function setShuffle(enabled) {
        state.shuffle = Boolean(enabled);
        writeLS(KEYS.MUSIC_SHUFFLE, state.shuffle ? '1' : '0');
        syncUI();
        emitChange();
        return state.shuffle;
    }

    function setLoopMode(mode) {
        state.loop = (mode === 'one') ? 'one' : 'all';
        writeLS(KEYS.MUSIC_LOOP, state.loop);
        applyAudioProps();
        syncUI();
        emitChange();
        return state.loop;
    }

    /* ---------- Popover & Trigger UI ---------- */
    var popoverEl = null;
    var activeAnchorBtn = null;
    var triggerBtns = [];
    var globalListenersBound = false;

    function isActuallyPlaying() {
        if (!state.playing || state.musicMuted) return false;
        if (!audio) return state.playing;
        return !audio.paused;
    }

    function positionPopover(anchor) {
        if (!popoverEl) return;
        var vw = window.innerWidth || 1024;
        var vh = window.innerHeight || 768;
        var margin = 8;
        var popW = Math.min(308, vw - margin * 2);
        popoverEl.style.width = popW + 'px';

        if (!anchor || !anchor.getBoundingClientRect) {
            popoverEl.style.top = '58px';
            popoverEl.style.right = '12px';
            popoverEl.style.left = 'auto';
            return;
        }
        var rect = anchor.getBoundingClientRect();
        var top = Math.min(vh - 120, rect.bottom + 8);
        var left = rect.right - popW;
        if (left < margin) left = margin;
        if (left + popW > vw - margin) left = vw - popW - margin;
        popoverEl.style.top = Math.max(margin, top) + 'px';
        popoverEl.style.left = left + 'px';
        popoverEl.style.right = 'auto';
    }

    function syncUI() {
        var playingVisual = state.playing && !state.musicMuted;
        for (var i = 0; i < triggerBtns.length; i++) {
            var btn = triggerBtns[i];
            btn.classList.toggle('is-playing', playingVisual);
            var isOpen = Boolean(popoverEl && popoverEl.classList.contains('open') && activeAnchorBtn === btn);
            btn.setAttribute('aria-expanded', String(isOpen));
        }

        if (!popoverEl) return;
        var tr = PLAYLIST[state.trackIndex] || PLAYLIST[0];
        var eq = popoverEl.querySelector('.cg-mixer-eq');
        if (eq) eq.classList.toggle('is-playing', isActuallyPlaying());

        var titleEl = popoverEl.querySelector('.cg-mixer-track-title');
        if (titleEl) titleEl.textContent = tr.title;

        var metaEl = popoverEl.querySelector('.cg-mixer-track-meta');
        if (metaEl) {
            var status = state.playing ? (state.musicMuted ? 'Muted' : 'Playing') : 'Paused';
            metaEl.textContent = status + ' · Track ' + (state.trackIndex + 1) + ' / ' + PLAYLIST.length;
        }

        var playBtn = popoverEl.querySelector('.cg-mixer-play');
        if (playBtn) {
            playBtn.innerHTML = state.playing ? SVG_PAUSE : SVG_PLAY;
            playBtn.title = state.playing ? 'Pause music' : 'Play music';
            playBtn.setAttribute('aria-label', state.playing ? 'Pause music' : 'Play music');
        }

        var shuffleBtn = popoverEl.querySelector('[data-cg-mixer="shuffle"]');
        if (shuffleBtn) {
            shuffleBtn.classList.toggle('active', state.shuffle);
            shuffleBtn.setAttribute('aria-pressed', String(state.shuffle));
        }

        var loopBtn = popoverEl.querySelector('[data-cg-mixer="loop"]');
        if (loopBtn) {
            var isOne = state.loop === 'one';
            loopBtn.innerHTML = isOne ? SVG_LOOP_ONE : SVG_LOOP_ALL;
            loopBtn.classList.toggle('active', isOne);
            loopBtn.setAttribute('aria-pressed', String(isOne));
            loopBtn.title = isOne ? 'Loop: Single track' : 'Loop: Playlist';
            loopBtn.setAttribute('aria-label', isOne ? 'Loop single track' : 'Loop all tracks');
        }

        var select = popoverEl.querySelector('.cg-mixer-select');
        if (select && select.value !== String(state.trackIndex)) {
            select.value = String(state.trackIndex);
        }

        // Music slider
        var mPct = Math.round(state.musicVolume * 100);
        var mSlider = popoverEl.querySelector('[data-cg-slider="music"]');
        if (mSlider) {
            mSlider.value = String(mPct);
            mSlider.style.setProperty('--cg-pct', (state.musicMuted ? 0 : mPct) + '%');
        }
        var mVal = popoverEl.querySelector('[data-cg-pct="music"]');
        if (mVal) {
            mVal.textContent = state.musicMuted ? 'Muted' : (mPct + '%');
            mVal.classList.toggle('is-muted', state.musicMuted);
        }
        var mMuteBtn = popoverEl.querySelector('[data-cg-mute="music"]');
        if (mMuteBtn) {
            mMuteBtn.classList.toggle('is-muted', state.musicMuted);
            mMuteBtn.setAttribute('aria-pressed', String(state.musicMuted));
            var mIcon = mMuteBtn.querySelector('.cg-mixer-mute-icon');
            if (mIcon) mIcon.innerHTML = state.musicMuted ? SVG_VOL_OFF : SVG_VOL_ON;
        }

        // SFX slider
        var sPct = Math.round(state.sfxVolume * 100);
        var sSlider = popoverEl.querySelector('[data-cg-slider="sfx"]');
        if (sSlider) {
            sSlider.value = String(sPct);
            sSlider.style.setProperty('--cg-pct', (state.sfxMuted ? 0 : sPct) + '%');
        }
        var sVal = popoverEl.querySelector('[data-cg-pct="sfx"]');
        if (sVal) {
            sVal.textContent = state.sfxMuted ? 'Muted' : (sPct + '%');
            sVal.classList.toggle('is-muted', state.sfxMuted);
        }
        var sMuteBtn = popoverEl.querySelector('[data-cg-mute="sfx"]');
        if (sMuteBtn) {
            sMuteBtn.classList.toggle('is-muted', state.sfxMuted);
            sMuteBtn.setAttribute('aria-pressed', String(state.sfxMuted));
            var sIcon = sMuteBtn.querySelector('.cg-mixer-mute-icon');
            if (sIcon) sIcon.innerHTML = state.sfxMuted ? SVG_VOL_OFF : SVG_VOL_ON;
        }
    }

    function buildPopover() {
        if (popoverEl) return popoverEl;
        ensureFallbackStyles();

        var pop = document.createElement('div');
        pop.className = 'cg-mixer-popover';
        pop.id = 'cg-mixer-popover';
        pop.setAttribute('role', 'dialog');
        pop.setAttribute('aria-label', 'Audio Mixer');

        // Header
        var head = document.createElement('div');
        head.className = 'cg-mixer-head';
        var title = document.createElement('div');
        title.className = 'cg-mixer-title';
        title.innerHTML = SVG_HEADPHONES + '<span>Audio Mixer</span>';
        var closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'cg-mixer-close';
        closeBtn.setAttribute('aria-label', 'Close audio mixer');
        closeBtn.textContent = '\u00D7';
        closeBtn.addEventListener('click', close);
        head.appendChild(title);
        head.appendChild(closeBtn);
        pop.appendChild(head);

        // Now Playing
        var now = document.createElement('div');
        now.className = 'cg-mixer-now';
        var eq = document.createElement('div');
        eq.className = 'cg-mixer-eq';
        eq.setAttribute('aria-hidden', 'true');
        eq.innerHTML = '<span></span><span></span><span></span><span></span>';
        var info = document.createElement('div');
        info.className = 'cg-mixer-track-info';
        var trackTitle = document.createElement('div');
        trackTitle.className = 'cg-mixer-track-title';
        var trackMeta = document.createElement('div');
        trackMeta.className = 'cg-mixer-track-meta';
        info.appendChild(trackTitle);
        info.appendChild(trackMeta);
        now.appendChild(eq);
        now.appendChild(info);
        pop.appendChild(now);

        // Transport
        var transport = document.createElement('div');
        transport.className = 'cg-mixer-transport';

        function makeCtrl(action, html, label, extraClass) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'cg-mixer-ctrl' + (extraClass ? ' ' + extraClass : '');
            b.setAttribute('data-cg-mixer', action);
            b.setAttribute('aria-label', label);
            b.title = label;
            b.innerHTML = html;
            return b;
        }

        var shuffleBtn = makeCtrl('shuffle', SVG_SHUFFLE, 'Shuffle playlist');
        shuffleBtn.addEventListener('click', function () { setShuffle(!state.shuffle); });
        var prevBtn = makeCtrl('prev', SVG_PREV, 'Previous track');
        prevBtn.addEventListener('click', function () { prev(); });
        var playBtn = makeCtrl('play', SVG_PLAY, 'Play music', 'cg-mixer-play');
        playBtn.addEventListener('click', function () { togglePlay(); });
        var nextBtn = makeCtrl('next', SVG_NEXT, 'Next track');
        nextBtn.addEventListener('click', function () { next(); });
        var loopBtn = makeCtrl('loop', SVG_LOOP_ALL, 'Loop mode');
        loopBtn.addEventListener('click', function () { setLoopMode(state.loop === 'one' ? 'all' : 'one'); });

        transport.appendChild(shuffleBtn);
        transport.appendChild(prevBtn);
        transport.appendChild(playBtn);
        transport.appendChild(nextBtn);
        transport.appendChild(loopBtn);
        pop.appendChild(transport);

        // Track dropdown
        var select = document.createElement('select');
        select.className = 'cg-mixer-select';
        select.setAttribute('aria-label', 'Select music track');
        for (var i = 0; i < PLAYLIST.length; i++) {
            var opt = document.createElement('option');
            opt.value = String(i);
            opt.textContent = (i + 1) + '. ' + PLAYLIST[i].title;
            select.appendChild(opt);
        }
        select.addEventListener('change', function () {
            setTrack(parseInt(select.value, 10) || 0, true);
        });
        pop.appendChild(select);

        // Sliders
        var sliders = document.createElement('div');
        sliders.className = 'cg-mixer-sliders';

        function makeSliderRow(kind, label) {
            var grp = document.createElement('div');
            grp.className = 'cg-mixer-slider-group';
            var rowHead = document.createElement('div');
            rowHead.className = 'cg-mixer-slider-head';

            var muteBtn = document.createElement('button');
            muteBtn.type = 'button';
            muteBtn.className = 'cg-mixer-mute-toggle';
            muteBtn.setAttribute('data-cg-mute', kind);
            muteBtn.setAttribute('aria-label', 'Toggle ' + label + ' mute');
            muteBtn.innerHTML = '<span class="cg-mixer-mute-icon">' + SVG_VOL_ON + '</span><span>' + label + '</span>';
            muteBtn.addEventListener('click', function () {
                if (kind === 'music') setMusicMuted(!state.musicMuted);
                else setSfxMuted(!state.sfxMuted);
            });

            var pct = document.createElement('span');
            pct.className = 'cg-mixer-pct';
            pct.setAttribute('data-cg-pct', kind);

            rowHead.appendChild(muteBtn);
            rowHead.appendChild(pct);

            var range = document.createElement('input');
            range.type = 'range';
            range.className = 'cg-mixer-range';
            range.min = '0';
            range.max = '100';
            range.step = '1';
            range.setAttribute('data-cg-slider', kind);
            range.setAttribute('aria-label', label + ' volume');
            range.addEventListener('input', function () {
                var val = clamp(parseFloat(range.value) / 100, 0, 1);
                if (kind === 'music') setMusicVolume(val);
                else setSfxVolume(val);
            });
            range.addEventListener('change', function () {
                if (kind === 'sfx' && !state.sfxMuted && state.sfxVolume > 0) {
                    if (window.CG && typeof window.CG.sfx === 'function') window.CG.sfx('click');
                    else if (window.CG_HUB && typeof window.CG_HUB.sfx === 'function') window.CG_HUB.sfx('click');
                }
            });

            grp.appendChild(rowHead);
            grp.appendChild(range);
            return grp;
        }

        sliders.appendChild(makeSliderRow('music', 'Music'));
        sliders.appendChild(makeSliderRow('sfx', 'SFX'));
        pop.appendChild(sliders);

        document.body.appendChild(pop);
        popoverEl = pop;
        syncUI();

        if (!globalListenersBound) {
            globalListenersBound = true;
            document.addEventListener('click', function (e) {
                if (!popoverEl || !popoverEl.classList.contains('open')) return;
                if (popoverEl.contains(e.target)) return;
                for (var k = 0; k < triggerBtns.length; k++) {
                    if (triggerBtns[k].contains(e.target)) return;
                }
                close();
            });
            document.addEventListener('keydown', function (e) {
                if (e.key === 'Escape' && popoverEl && popoverEl.classList.contains('open')) {
                    close();
                }
            });
            window.addEventListener('resize', function () {
                if (popoverEl && popoverEl.classList.contains('open')) {
                    positionPopover(activeAnchorBtn);
                }
            });
        }
        return pop;
    }

    function open(anchor) {
        if (!document.body) return;
        var pop = buildPopover();
        activeAnchorBtn = anchor || activeAnchorBtn || triggerBtns[0] || null;
        pop.classList.add('open');
        positionPopover(activeAnchorBtn);
        syncUI();
    }

    function close() {
        if (!popoverEl) return;
        popoverEl.classList.remove('open');
        syncUI();
    }

    function toggle(anchor) {
        if (popoverEl && popoverEl.classList.contains('open') && (!anchor || activeAnchorBtn === anchor)) {
            close();
        } else {
            open(anchor);
        }
    }

    function mountTrigger(container) {
        if (!container) return null;
        var el = (typeof container === 'string') ? document.querySelector(container) : container;
        if (!el) return null;
        ensureFallbackStyles();

        var existing = el.querySelector('.cg-mixer-btn');
        if (existing) {
            if (triggerBtns.indexOf(existing) === -1) triggerBtns.push(existing);
            syncUI();
            return existing;
        }

        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cg-mixer-btn cg-icon-btn';
        btn.title = 'Audio Mixer';
        btn.setAttribute('aria-label', 'Audio Mixer');
        btn.setAttribute('aria-haspopup', 'dialog');
        btn.setAttribute('aria-expanded', 'false');
        btn.innerHTML = SVG_HEADPHONES + '<span class="cg-mixer-dot" aria-hidden="true"></span>';
        btn.addEventListener('click', function (e) {
            e.stopPropagation();
            toggle(btn);
        });
        el.appendChild(btn);
        triggerBtns.push(btn);
        syncUI();
        return btn;
    }

    /* ---------- Cross-Tab & External Audio Sync ---------- */
    window.addEventListener('storage', function (e) {
        if (!e || !e.key) return;
        var changed = false;
        switch (e.key) {
            case KEYS.MUSIC_VOL:
                state.musicVolume = parseNum(readLS(KEYS.MUSIC_VOL), DEFAULT_MUSIC_VOL, 0, 1);
                applyAudioProps();
                changed = true;
                break;
            case KEYS.MUSIC_MUTED:
                state.musicMuted = readLS(KEYS.MUSIC_MUTED) === '1';
                applyAudioProps();
                changed = true;
                break;
            case KEYS.MUSIC_TRACK: {
                var idx = clamp(parseInt(readLS(KEYS.MUSIC_TRACK), 10) || 0, 0, PLAYLIST.length - 1);
                if (idx !== state.trackIndex) {
                    state.trackIndex = idx;
                    if (audio) {
                        try {
                            audio.src = trackUrl(idx);
                            audio.load();
                            if (state.playing) attemptPlay(false);
                        } catch (err) { /* ignore */ }
                    }
                    changed = true;
                }
                break;
            }
            case KEYS.MUSIC_PLAYING: {
                var wantPlay = readLS(KEYS.MUSIC_PLAYING) === '1';
                state.playing = wantPlay;
                if (audio) {
                    if (wantPlay) attemptPlay(false);
                    else { try { audio.pause(); } catch (err) { /* ignore */ } }
                }
                changed = true;
                break;
            }
            case KEYS.MUSIC_SHUFFLE:
                state.shuffle = readLS(KEYS.MUSIC_SHUFFLE) === '1';
                changed = true;
                break;
            case KEYS.MUSIC_LOOP:
                state.loop = readLS(KEYS.MUSIC_LOOP) === 'one' ? 'one' : 'all';
                applyAudioProps();
                changed = true;
                break;
            case KEYS.SFX_VOL:
                state.sfxVolume = parseNum(readLS(KEYS.SFX_VOL), DEFAULT_SFX_VOL, 0, 1);
                changed = true;
                break;
            case KEYS.SFX_MUTED:
                state.sfxMuted = readLS(KEYS.SFX_MUTED) === '1';
                changed = true;
                break;
        }
        if (changed) syncUI();
    });

    window.addEventListener('cg-audio-change', function () {
        if (isSelfDispatch) return;
        state.sfxVolume = parseNum(readLS(KEYS.SFX_VOL), DEFAULT_SFX_VOL, 0, 1);
        state.sfxMuted = readLS(KEYS.SFX_MUTED) === '1';
        syncUI();
    });

    /* ---------- Boot ---------- */
    function onReady() {
        ensureFallbackStyles();
        bindCGListeners();

        var hubSlot = document.getElementById('audio-mixer-slot');
        if (hubSlot) {
            mountTrigger(hubSlot);
        }

        if (state.playing && audio) {
            attemptPlay(false);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', onReady);
    } else {
        onReady();
    }

    var api = {
        PLAYLIST: PLAYLIST,
        KEYS: KEYS,
        mountTrigger: mountTrigger,
        open: open,
        close: close,
        toggle: toggle,
        play: play,
        pause: pause,
        togglePlay: togglePlay,
        next: next,
        prev: prev,
        setTrack: setTrack,
        setMusicVolume: setMusicVolume,
        getMusicVolume: function () { return state.musicVolume; },
        setMusicMuted: setMusicMuted,
        isMusicMuted: function () { return state.musicMuted; },
        setSfxVolume: setSfxVolume,
        getSfxVolume: function () { return state.sfxVolume; },
        setSfxMuted: setSfxMuted,
        isSfxMuted: function () { return state.sfxMuted; },
        setShuffle: setShuffle,
        setLoopMode: setLoopMode,
        getState: getState
    };

    window.CGAudio = api;

    try {
        if (typeof CustomEvent === 'function') {
            window.dispatchEvent(new CustomEvent('cg-audio-ready', { detail: api }));
        }
    } catch (e) { /* ignore */ }
})(window, document);
