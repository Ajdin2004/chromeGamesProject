/* ============================================================
   CHROMIUM GAMES · FULLSCREEN SHELL RUNTIME (shared/cg-shell.js)
   Include in <head> (or early <body>) for zero-FOUC theme boot,
   WebAudio SFX, starfield, toasts, and top-right action cluster.
   ============================================================ */
(function (window, document) {
    'use strict';

    var PERSONAL_KEY = 'cg_personal';
    var LEGACY_THEME_KEY = 'selected_theme';
    var SFX_KEY = 'sfx_muted';
    var VOLUME_KEY = 'cg_volume';
    var DEFAULT_VOLUME = 0.7;
    var MAX_MASTER_GAIN = 0.40;
    var MAX_MEDIA_SCALE = 0.42;
    var MAX_ACTIVE_VOICES = 10;
    var DEFAULT_CUE_COOLDOWN_MS = 45;

    var DEFAULT_PERSONAL = {
        bg: 'stars',
        accent: '#e4572e',
        radius: 'sharp',
        density: 'cozy',
        scale: 'regular',
        motion: 'on'
    };

    var BG_THEMES = {
        stars: {
            label: 'Starfield Night',
            mode: 'dark',
            swatch: 'radial-gradient(circle at 70% 30%,#fff 0 1px,transparent 1.5px),radial-gradient(circle at 25% 65%,#9ec5ed 0 1px,transparent 1.5px),#080d18',
            bg0: '#080d18',
            bg1: '#101827',
            bg2: '#172235',
            surface: '#172235',
            surface2: '#1c2a41',
            ink: '#eef3f8',
            inkMuted: '#a2afc0',
            line: '#2d405b',
            lineSoft: 'rgba(190, 215, 242, 0.18)',
            canvasDarkBg: '#080d18',
            canvasGrid: 'rgba(190, 215, 242, 0.10)'
        },
        editorial: {
            label: 'Editorial Light',
            mode: 'light',
            swatch: 'linear-gradient(135deg,#f2f0ea 50%,#17181a 50%)',
            bg0: '#f2f0ea',
            bg1: '#faf8f3',
            bg2: '#ffffff',
            surface: '#ffffff',
            surface2: '#ffffff',
            ink: '#17181a',
            inkMuted: '#67696c',
            line: '#1c1d1f',
            lineSoft: 'rgba(20, 20, 24, 0.22)',
            canvasDarkBg: '#141518',
            canvasGrid: 'rgba(20, 20, 24, 0.09)'
        },
        charcoal: {
            label: 'Charcoal Slate',
            mode: 'dark',
            swatch: 'linear-gradient(135deg,#101012 50%,#34343a 50%)',
            bg0: '#101012',
            bg1: '#161619',
            bg2: '#1d1d21',
            surface: '#1d1d21',
            surface2: '#24242a',
            ink: '#f2f0eb',
            inkMuted: '#9f9c95',
            line: '#34343a',
            lineSoft: 'rgba(255, 255, 255, 0.14)',
            canvasDarkBg: '#101012',
            canvasGrid: 'rgba(255, 255, 255, 0.08)'
        },
        sepia: {
            label: 'Sepia Paper',
            mode: 'light',
            swatch: 'linear-gradient(135deg,#d8c9a8 50%,#b3a27d 50%)',
            bg0: '#d8c9a8',
            bg1: '#e2d5b8',
            bg2: '#ece2c8',
            surface: '#e6d9bb',
            surface2: '#f0e6cd',
            ink: '#2b2418',
            inkMuted: '#6f6350',
            line: '#b3a27d',
            lineSoft: 'rgba(70, 55, 30, 0.24)',
            canvasDarkBg: '#1d1812',
            canvasGrid: 'rgba(70, 55, 30, 0.12)'
        },
        oled: {
            label: 'Pure OLED',
            mode: 'dark',
            swatch: 'linear-gradient(135deg,#000 50%,#242428 50%)',
            bg0: '#000000',
            bg1: '#060607',
            bg2: '#0c0c0f',
            surface: '#0c0c0f',
            surface2: '#131316',
            ink: '#f5f4f0',
            inkMuted: '#85837d',
            line: '#242428',
            lineSoft: 'rgba(255, 255, 255, 0.12)',
            canvasDarkBg: '#000000',
            canvasGrid: 'rgba(255, 255, 255, 0.08)'
        },
        grain: {
            label: 'Grain Paper',
            mode: 'light',
            swatch: 'radial-gradient(#8e887a 1px, transparent 1.4px) 0 0/8px 8px,#e9e3d3',
            bg0: '#ece7da',
            bg1: '#f5f1e6',
            bg2: '#fdfaf2',
            surface: '#f5f1e6',
            surface2: '#fdfaf2',
            ink: '#262219',
            inkMuted: '#746c59',
            line: '#3a3426',
            lineSoft: 'rgba(60, 50, 30, 0.26)',
            canvasDarkBg: '#181612',
            canvasGrid: 'rgba(60, 50, 30, 0.11)'
        },
        slate: {
            label: 'Deep Slate',
            mode: 'dark',
            swatch: 'linear-gradient(135deg,#2b3039 50%,#4a525f 50%)',
            bg0: '#2b3039',
            bg1: '#333842',
            bg2: '#3b414d',
            surface: '#2f343e',
            surface2: '#383e49',
            ink: '#ecece8',
            inkMuted: '#a8a6a0',
            line: '#4a525f',
            lineSoft: 'rgba(255, 255, 255, 0.16)',
            canvasDarkBg: '#1c2026',
            canvasGrid: 'rgba(255, 255, 255, 0.09)'
        }
    };

    var BG_ORDER = ['stars', 'editorial', 'charcoal', 'sepia', 'oled', 'grain', 'slate'];

    var ACCENT_PALETTE = [
        { hex: '#e4572e', name: 'Ember', key: 'shell.accent.ember' },
        { hex: '#c73e1d', name: 'Burnt Orange', key: 'shell.accent.burnt_orange' },
        { hex: '#0f766e', name: 'Jade', key: 'shell.accent.jade' },
        { hex: '#1d4ed8', name: 'Ultramarine', key: 'shell.accent.ultramarine' },
        { hex: '#6d28d9', name: 'Amethyst', key: 'shell.accent.amethyst' },
        { hex: '#b91c1c', name: 'Crimson', key: 'shell.accent.crimson' },
        { hex: '#0e7490', name: 'Teal Ink', key: 'shell.accent.teal_ink' },
        { hex: '#a16207', name: 'Brass', key: 'shell.accent.brass' },
        { hex: '#334155', name: 'Graphite', key: 'shell.accent.graphite' },
        { hex: '#be185d', name: 'Magenta', key: 'shell.accent.magenta' },
        { hex: '#4d7c0f', name: 'Chartreuse', key: 'shell.accent.chartreuse' },
        { hex: '#7c2d12', name: 'Espresso', key: 'shell.accent.espresso' }
    ];

    function t(key, fallback, params) {
        if (window.CGI18n && typeof window.CGI18n.t === 'function') {
            return window.CGI18n.t(key, fallback, params);
        }
        var out = fallback !== undefined ? String(fallback) : String(key);
        if (params && typeof params === 'object') {
            out = out.replace(/\{([a-zA-Z0-9_.-]+)\}/g, function (m, k) {
                return params[k] !== undefined ? String(params[k]) : m;
            });
        }
        return out;
    }

    var VALID_RADIUS = ['sharp', 'soft', 'round'];
    var VALID_DENSITY = ['compact', 'cozy', 'spacious'];
    var VALID_SCALE = ['small', 'regular', 'large'];
    var VALID_MOTION = ['on', 'off'];

    function normalizeHex(hex) {
        if (typeof hex !== 'string') return '';
        var h = hex.trim();
        if (/^#[0-9a-f]{3}$/i.test(h)) {
            return ('#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]).toLowerCase();
        }
        if (/^#[0-9a-f]{6}$/i.test(h)) {
            return h.toLowerCase();
        }
        return '';
    }

    function relativeLuminance(hex) {
        var h = (normalizeHex(hex) || DEFAULT_PERSONAL.accent).slice(1);
        var ct = function (c) {
            var v = c / 255;
            return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
        };
        var r = parseInt(h.slice(0, 2), 16) || 0;
        var g = parseInt(h.slice(2, 4), 16) || 0;
        var b = parseInt(h.slice(4, 6), 16) || 0;
        return 0.2126 * ct(r) + 0.7152 * ct(g) + 0.0722 * ct(b);
    }

    function hexToRgba(hex, alpha) {
        var h = (normalizeHex(hex) || DEFAULT_PERSONAL.accent).slice(1);
        var r = parseInt(h.slice(0, 2), 16) || 0;
        var g = parseInt(h.slice(2, 4), 16) || 0;
        var b = parseInt(h.slice(4, 6), 16) || 0;
        return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + alpha + ')';
    }

    function sanitizePersonal(raw, legacyTheme) {
        var src = raw && typeof raw === 'object' ? raw : {};
        var hasSavedBg = !!(src.bg && BG_THEMES[src.bg]);
        var bg = hasSavedBg ? src.bg : DEFAULT_PERSONAL.bg;
        if (!hasSavedBg) {
            if (legacyTheme === 'cyberpunk') bg = 'charcoal';
            else if (legacyTheme === 'matrix') bg = 'oled';
        }
        var accent = normalizeHex(src.accent) || DEFAULT_PERSONAL.accent;
        var radius = VALID_RADIUS.indexOf(src.radius) !== -1 ? src.radius : DEFAULT_PERSONAL.radius;
        var density = VALID_DENSITY.indexOf(src.density) !== -1 ? src.density : DEFAULT_PERSONAL.density;
        var scale = VALID_SCALE.indexOf(src.scale) !== -1 ? src.scale : DEFAULT_PERSONAL.scale;
        var motion = VALID_MOTION.indexOf(src.motion) !== -1 ? src.motion : DEFAULT_PERSONAL.motion;
        return { bg: bg, accent: accent, radius: radius, density: density, scale: scale, motion: motion };
    }

    function readPersonalFromStorage() {
        var savedRaw = null;
        var legacyTheme = null;
        try {
            savedRaw = window.localStorage.getItem(PERSONAL_KEY);
            legacyTheme = window.localStorage.getItem(LEGACY_THEME_KEY);
        } catch (e) { /* private mode */ }
        if (!savedRaw) {
            return sanitizePersonal(null, legacyTheme);
        }
        try {
            var parsed = JSON.parse(savedRaw);
            return sanitizePersonal(parsed, legacyTheme);
        } catch (e) {
            return sanitizePersonal(null, legacyTheme);
        }
    }

    function clamp(val, min, max) {
        return Math.min(max, Math.max(min, val));
    }

    function readMutedFromStorage() {
        try {
            return window.localStorage.getItem(SFX_KEY) === '1';
        } catch (e) {
            return false;
        }
    }

    function readVolumeFromStorage() {
        try {
            var raw = window.localStorage.getItem(VOLUME_KEY);
            if (raw === null || raw === '') return DEFAULT_VOLUME;
            var n = parseFloat(raw);
            if (!isFinite(n)) return DEFAULT_VOLUME;
            return clamp(n, 0, 1);
        } catch (e) {
            return DEFAULT_VOLUME;
        }
    }

    var personal = readPersonalFromStorage();
    var sfxMuted = readMutedFromStorage();
    var masterVolume = readVolumeFromStorage();
    var themeListeners = [];
    var muteListeners = [];
    var volumeListeners = [];

    function buildThemeObject() {
        var pal = BG_THEMES[personal.bg] || BG_THEMES.stars;
        var accent = personal.accent;
        var accentFg = relativeLuminance(accent) > 0.55 ? '#0f0f11' : '#ffffff';
        var accentSoft = hexToRgba(accent, 0.16);
        return {
            bg: personal.bg,
            mode: pal.mode,
            isLight: pal.mode === 'light',
            accent: accent,
            accentFg: accentFg,
            accentSoft: accentSoft,
            radius: personal.radius,
            density: personal.density,
            scale: personal.scale,
            motion: personal.motion,
            bg0: pal.bg0,
            bg1: pal.bg1,
            bg2: pal.bg2,
            surface: pal.surface,
            surface2: pal.surface2,
            ink: pal.ink,
            inkMuted: pal.inkMuted,
            line: pal.line,
            lineSoft: pal.lineSoft,
            canvasBg: pal.bg0,
            canvasDarkBg: pal.canvasDarkBg,
            canvasSurface: pal.surface,
            canvasInk: pal.ink,
            canvasGrid: pal.canvasGrid
        };
    }

    function applyToTarget(el, theme) {
        if (!el) return;
        el.setAttribute('data-bg', theme.bg);
        el.setAttribute('data-theme-mode', theme.mode);
        el.setAttribute('data-radius', theme.radius);
        el.setAttribute('data-density', theme.density);
        el.setAttribute('data-scale', theme.scale);
        el.setAttribute('data-anim', theme.motion);

        el.style.setProperty('--accent', theme.accent);
        el.style.setProperty('--accent-fg', theme.accentFg);
        el.style.setProperty('--accent-soft', theme.accentSoft);
        el.style.setProperty('--ring', hexToRgba(theme.accent, 0.42));
        el.style.setProperty('--accent-contrast', '#0f0f11');
    }

    function applyPersonalToDOM() {
        var theme = buildThemeObject();
        applyToTarget(document.documentElement, theme);
        if (document.body) {
            applyToTarget(document.body, theme);
        }
        return theme;
    }

    // Immediate No-FOUC application on <html> and mirror onto <body> as soon as it exists
    applyPersonalToDOM();
    if (!document.body && document.documentElement && typeof MutationObserver !== 'undefined') {
        var bodyObserver = new MutationObserver(function () {
            if (document.body) {
                applyPersonalToDOM();
                bodyObserver.disconnect();
            }
        });
        bodyObserver.observe(document.documentElement, { childList: true });
    }

    function notifyThemeListeners() {
        var t = buildThemeObject();
        for (var i = 0; i < themeListeners.length; i++) {
            try { themeListeners[i](t); } catch (e) { /* isolate */ }
        }
    }

    function notifyMuteListeners() {
        for (var i = 0; i < muteListeners.length; i++) {
            try { muteListeners[i](sfxMuted); } catch (e) { /* isolate */ }
        }
    }

    function notifyVolumeListeners() {
        for (var i = 0; i < volumeListeners.length; i++) {
            try { volumeListeners[i](masterVolume); } catch (e) { /* isolate */ }
        }
    }

    /* ---------- Studio-Grade WebAudio Engine & Loudness Safety ---------- */
    var audioCtx = null;
    var sfxBus = null;
    var busLowpass = null;
    var busCompressor = null;
    var masterGain = null;
    var noiseBuffer = null;
    var activeVoiceEnds = [];
    var cueLastAt = {};
    var registeredMedia = [];

    var CUE_COOLDOWNS = {
        click: 35,
        hover: 55,
        move: 40,
        pop: 40,
        score: 45,
        combo: 45,
        win: 60,
        fail: 60,
        hit: 55,
        open: 50,
        close: 50,
        xp: 45,
        tick: 38,
        shoot: 42,
        explosion: 65,
        card: 40,
        capture: 45,
        flag: 40,
        powerup: 55,
        countdown: 45,
        levelup: 60,
        correct: 45,
        wrong: 50
    };

    var PENTATONIC_SCALE = [
        523.25, 587.33, 659.25, 783.99, 880.00,
        1046.50, 1174.66, 1318.51, 1567.98, 1760.00
    ];

    function nowMs() {
        return (typeof performance !== 'undefined' && typeof performance.now === 'function')
            ? performance.now()
            : Date.now();
    }

    function computeMasterGainValue() {
        if (sfxMuted) return 0;
        return clamp(masterVolume, 0, 1) * MAX_MASTER_GAIN;
    }

    function syncAudioBusGain() {
        if (!masterGain || !audioCtx) return;
        var target = computeMasterGainValue();
        try {
            masterGain.gain.setTargetAtTime(target, audioCtx.currentTime, 0.015);
        } catch (e) {
            try { masterGain.gain.value = target; } catch (_) { /* ignore */ }
        }
    }

    function syncRegisteredMedia() {
        var next = [];
        for (var i = 0; i < registeredMedia.length; i++) {
            var item = registeredMedia[i];
            if (!item || !item.el) continue;
            next.push(item);
            try {
                item.el.muted = sfxMuted;
                item.el.volume = sfxMuted ? 0 : clamp(masterVolume * item.scale, 0, MAX_MEDIA_SCALE);
            } catch (e) { /* ignore */ }
        }
        registeredMedia = next;
    }

    function ensureAudioGraph() {
        if (audioCtx && audioCtx.state === 'closed') {
            audioCtx = null;
            sfxBus = null;
            busLowpass = null;
            busCompressor = null;
            masterGain = null;
            noiseBuffer = null;
            activeVoiceEnds = [];
        }
        if (!audioCtx) {
            var AC = window.AudioContext || window.webkitAudioContext;
            if (AC) {
                try { audioCtx = new AC(); } catch (e) { audioCtx = null; }
            }
        }
        if (!audioCtx) return null;

        if (!sfxBus) {
            try {
                sfxBus = audioCtx.createGain();
                sfxBus.gain.setValueAtTime(1, audioCtx.currentTime);

                busLowpass = audioCtx.createBiquadFilter();
                busLowpass.type = 'lowpass';
                busLowpass.frequency.setValueAtTime(11000, audioCtx.currentTime);
                busLowpass.Q.setValueAtTime(0.5, audioCtx.currentTime);

                busCompressor = audioCtx.createDynamicsCompressor();
                busCompressor.threshold.setValueAtTime(-14, audioCtx.currentTime);
                busCompressor.knee.setValueAtTime(12, audioCtx.currentTime);
                busCompressor.ratio.setValueAtTime(14, audioCtx.currentTime);
                busCompressor.attack.setValueAtTime(0.002, audioCtx.currentTime);
                busCompressor.release.setValueAtTime(0.14, audioCtx.currentTime);

                masterGain = audioCtx.createGain();
                masterGain.gain.setValueAtTime(computeMasterGainValue(), audioCtx.currentTime);

                sfxBus.connect(busLowpass);
                busLowpass.connect(busCompressor);
                busCompressor.connect(masterGain);
                masterGain.connect(audioCtx.destination);
            } catch (e) {
                try {
                    if (!masterGain) masterGain = audioCtx.createGain();
                    masterGain.gain.value = computeMasterGainValue();
                    if (!sfxBus) sfxBus = masterGain;
                    masterGain.connect(audioCtx.destination);
                } catch (_) { /* ignore */ }
            }
        }

        if (audioCtx.state === 'suspended') {
            try {
                var res = audioCtx.resume();
                if (res && typeof res.catch === 'function') {
                    res.catch(function () {});
                }
            } catch (e) { /* ignore */ }
        }
        syncAudioBusGain();
        return audioCtx;
    }

    function pruneActiveVoices(ct) {
        var next = [];
        for (var i = 0; i < activeVoiceEnds.length; i++) {
            if (activeVoiceEnds[i] > ct) next.push(activeVoiceEnds[i]);
        }
        activeVoiceEnds = next;
    }

    function reserveVoice(endTime) {
        if (!audioCtx) return false;
        pruneActiveVoices(audioCtx.currentTime);
        if (activeVoiceEnds.length >= MAX_ACTIVE_VOICES) return false;
        activeVoiceEnds.push(endTime);
        return true;
    }

    function getNoiseBuffer() {
        if (!audioCtx) return null;
        if (noiseBuffer && noiseBuffer.sampleRate === audioCtx.sampleRate) return noiseBuffer;
        try {
            var len = Math.floor(audioCtx.sampleRate * 0.8);
            var buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
            var data = buf.getChannelData(0);
            for (var i = 0; i < len; i++) {
                data[i] = Math.random() * 2 - 1;
            }
            noiseBuffer = buf;
            return buf;
        } catch (e) {
            return null;
        }
    }

    function tone(freq, dur, type, gain, delay, slideTo, attackSec) {
        if (!audioCtx || !sfxBus) return;
        try {
            var t0 = audioCtx.currentTime + (delay || 0);
            var safeDur = Math.max(0.02, dur || 0.06);
            var atk = clamp(attackSec !== undefined ? attackSec : 0.006, 0.004, 0.008);
            var endTime = t0 + safeDur + 0.015;
            if (!reserveVoice(endTime)) return;

            var osc = audioCtx.createOscillator();
            var g = audioCtx.createGain();
            osc.type = type || 'sine';
            osc.frequency.setValueAtTime(Math.max(20, freq), t0);
            if (slideTo && slideTo !== freq) {
                osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + safeDur);
            }
            var peak = clamp(gain !== undefined ? gain : 0.06, 0.001, 0.25);
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.linearRampToValueAtTime(peak, t0 + atk);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + safeDur);

            osc.connect(g);
            g.connect(sfxBus);
            osc.onended = function () {
                try { osc.disconnect(); } catch (_) { /* ignore */ }
                try { g.disconnect(); } catch (_) { /* ignore */ }
            };
            osc.start(t0);
            osc.stop(endTime);
        } catch (e) { /* ignore */ }
    }

    function noiseBurst(dur, filterType, freqStart, freqEnd, gain, delay, q, attackSec) {
        if (!audioCtx || !sfxBus) return;
        var buf = getNoiseBuffer();
        if (!buf) return;
        try {
            var t0 = audioCtx.currentTime + (delay || 0);
            var safeDur = Math.max(0.02, dur || 0.06);
            var atk = clamp(attackSec !== undefined ? attackSec : 0.005, 0.004, 0.008);
            var endTime = t0 + safeDur + 0.015;
            if (!reserveVoice(endTime)) return;

            var src = audioCtx.createBufferSource();
            src.buffer = buf;
            var filter = audioCtx.createBiquadFilter();
            filter.type = filterType || 'lowpass';
            filter.frequency.setValueAtTime(Math.max(40, freqStart || 1200), t0);
            if (freqEnd && freqEnd !== freqStart) {
                filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + safeDur);
            }
            if (q) filter.Q.setValueAtTime(q, t0);

            var g = audioCtx.createGain();
            var peak = clamp(gain !== undefined ? gain : 0.05, 0.001, 0.22);
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.linearRampToValueAtTime(peak, t0 + atk);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + safeDur);

            src.connect(filter);
            filter.connect(g);
            g.connect(sfxBus);
            src.onended = function () {
                try { src.disconnect(); } catch (_) { /* ignore */ }
                try { filter.disconnect(); } catch (_) { /* ignore */ }
                try { g.disconnect(); } catch (_) { /* ignore */ }
            };
            src.start(t0);
            src.stop(endTime);
        } catch (e) { /* ignore */ }
    }

    function sfx(type, opts) {
        if (sfxMuted || masterVolume <= 0) return;
        var cfg = opts && typeof opts === 'object' ? opts : {};
        var cue = String(type || 'default');
        // Never spin up a suspended AudioContext or queue silent voices on hover before user gesture
        if (cue === 'hover' && (!audioCtx || audioCtx.state !== 'running')) {
            return;
        }
        var cooldownMs = typeof cfg.cooldown === 'number'
            ? Math.max(0, cfg.cooldown)
            : (CUE_COOLDOWNS[cue] !== undefined ? CUE_COOLDOWNS[cue] : DEFAULT_CUE_COOLDOWN_MS);
        var cdKey = cfg.cooldownKey || cue;
        var tNow = nowMs();
        if (cooldownMs > 0 && cueLastAt[cdKey] !== undefined && (tNow - cueLastAt[cdKey]) < cooldownMs) {
            return;
        }
        cueLastAt[cdKey] = tNow;

        var ac = ensureAudioGraph();
        if (!ac || !sfxBus) return;

        switch (cue) {
            case 'click':
                tone(420, 0.038, 'triangle', 0.065, 0, 260, 0.004);
                noiseBurst(0.022, 'bandpass', 1800, 1200, 0.035, 0, 1.8, 0.004);
                break;
            case 'hover':
                tone(700 + Math.random() * 50, 0.045, 'sine', 0.03, 0, 0, 0.005);
                break;
            case 'move':
                tone(300, 0.042, 'sine', 0.048, 0, 370, 0.005);
                break;
            case 'pop':
                tone(380, 0.075, 'sine', 0.07, 0, 760, 0.005);
                break;
            case 'score':
                tone(587.33, 0.085, 'triangle', 0.08, 0, 0, 0.005);
                tone(880, 0.13, 'sine', 0.075, 0.055, 0, 0.005);
                break;
            case 'combo': {
                if (typeof cfg.step === 'number' && isFinite(cfg.step)) {
                    var idx = clamp(Math.floor(cfg.step), 0, PENTATONIC_SCALE.length - 1);
                    var f = PENTATONIC_SCALE[idx];
                    tone(f, 0.11, 'triangle', 0.085, 0, f * 1.01, 0.005);
                    tone(f * 1.5, 0.13, 'sine', 0.04, 0.025, 0, 0.006);
                } else {
                    tone(523.25, 0.08, 'triangle', 0.075, 0, 0, 0.005);
                    tone(659.25, 0.08, 'triangle', 0.075, 0.05, 0, 0.005);
                    tone(987.77, 0.13, 'sine', 0.07, 0.10, 0, 0.006);
                }
                break;
            }
            case 'win':
                tone(523.25, 0.16, 'triangle', 0.075, 0, 0, 0.006);
                tone(659.25, 0.16, 'triangle', 0.075, 0.075, 0, 0.006);
                tone(783.99, 0.18, 'triangle', 0.075, 0.15, 0, 0.006);
                tone(1046.50, 0.28, 'sine', 0.085, 0.225, 0, 0.008);
                break;
            case 'fail':
                tone(311.13, 0.13, 'triangle', 0.075, 0, 233.08, 0.006);
                tone(220.00, 0.22, 'sine', 0.08, 0.11, 146.83, 0.008);
                break;
            case 'hit':
                tone(155, 0.10, 'sine', 0.11, 0, 52, 0.004);
                noiseBurst(0.065, 'lowpass', 750, 220, 0.06, 0, 0.8, 0.004);
                break;
            case 'open':
                tone(523.25, 0.11, 'sine', 0.065, 0, 0, 0.006);
                tone(783.99, 0.15, 'sine', 0.06, 0.065, 0, 0.006);
                break;
            case 'close':
                tone(660, 0.085, 'sine', 0.058, 0, 392, 0.005);
                break;
            case 'xp':
                tone(523.25, 0.075, 'triangle', 0.07, 0, 0, 0.005);
                tone(659.25, 0.075, 'triangle', 0.07, 0.055, 0, 0.005);
                tone(880, 0.12, 'sine', 0.07, 0.11, 0, 0.005);
                break;
            case 'tick': {
                var p = typeof cfg.progress === 'number' && isFinite(cfg.progress)
                    ? clamp(cfg.progress, 0, 1)
                    : 0.5;
                var freq = 320 + p * 440;
                tone(freq, 0.045, 'triangle', 0.055, 0, freq * 1.04, 0.004);
                break;
            }
            case 'shoot':
                tone(620, 0.06, 'triangle', 0.065, 0, 180, 0.004);
                noiseBurst(0.05, 'bandpass', 2400, 900, 0.055, 0, 1.2, 0.004);
                break;
            case 'explosion':
                tone(95, 0.28, 'sine', 0.11, 0, 32, 0.005);
                noiseBurst(0.30, 'lowpass', 480, 85, 0.10, 0, 0.7, 0.005);
                break;
            case 'card':
                noiseBurst(0.055, 'bandpass', 1900, 1100, 0.06, 0, 1.4, 0.004);
                tone(240, 0.04, 'sine', 0.05, 0.008, 150, 0.004);
                break;
            case 'capture':
                tone(420, 0.065, 'triangle', 0.08, 0, 210, 0.004);
                tone(660, 0.08, 'sine', 0.06, 0.025, 0, 0.005);
                break;
            case 'flag':
                tone(520, 0.06, 'triangle', 0.07, 0, 780, 0.004);
                break;
            case 'powerup':
                tone(440, 0.075, 'triangle', 0.07, 0, 0, 0.005);
                tone(587.33, 0.075, 'triangle', 0.07, 0.05, 0, 0.005);
                tone(880, 0.09, 'sine', 0.07, 0.10, 0, 0.005);
                tone(1174.66, 0.16, 'sine', 0.075, 0.15, 0, 0.006);
                break;
            case 'countdown': {
                var fCd = (cfg.final || cfg.step === 0) ? 880 : 440;
                tone(fCd, 0.09, 'sine', 0.075, 0, 0, 0.005);
                break;
            }
            case 'levelup':
                tone(523.25, 0.10, 'triangle', 0.075, 0, 0, 0.005);
                tone(659.25, 0.10, 'triangle', 0.075, 0.07, 0, 0.005);
                tone(783.99, 0.11, 'triangle', 0.075, 0.14, 0, 0.005);
                tone(1046.50, 0.24, 'sine', 0.085, 0.21, 0, 0.007);
                break;
            case 'correct':
                tone(587.33, 0.085, 'triangle', 0.075, 0, 0, 0.005);
                tone(880, 0.15, 'sine', 0.08, 0.065, 0, 0.006);
                break;
            case 'wrong':
                tone(220, 0.10, 'triangle', 0.07, 0, 165, 0.005);
                tone(165, 0.14, 'sine', 0.065, 0.085, 130, 0.006);
                break;
            default:
                tone(520, 0.06, 'sine', 0.055, 0, 0, 0.005);
        }
    }

    var audioApi = {
        getContext: function () {
            return ensureAudioGraph();
        },
        getBus: function () {
            ensureAudioGraph();
            return sfxBus;
        },
        createGain: function (maxGain) {
            var ac = ensureAudioGraph();
            if (!ac || !sfxBus) return null;
            var g = ac.createGain();
            var safeInitial = typeof maxGain === 'number' && isFinite(maxGain)
                ? clamp(maxGain, 0, MAX_MASTER_GAIN)
                : 0.25;
            try {
                g.gain.setValueAtTime(safeInitial, ac.currentTime);
            } catch (e) {
                g.gain.value = safeInitial;
            }
            g.connect(sfxBus);
            return g;
        },
        registerMedia: function (audioEl, baseScale) {
            if (!audioEl || typeof audioEl !== 'object') return function () {};
            var safeScale = clamp(
                typeof baseScale === 'number' && isFinite(baseScale) ? baseScale : 0.25,
                0,
                MAX_MEDIA_SCALE
            );
            var found = null;
            for (var i = 0; i < registeredMedia.length; i++) {
                if (registeredMedia[i].el === audioEl) {
                    found = registeredMedia[i];
                    found.scale = safeScale;
                    break;
                }
            }
            if (!found) {
                found = { el: audioEl, scale: safeScale };
                registeredMedia.push(found);
            }
            syncRegisteredMedia();
            return function () {
                for (var j = 0; j < registeredMedia.length; j++) {
                    if (registeredMedia[j].el === audioEl) {
                        registeredMedia.splice(j, 1);
                        break;
                    }
                }
            };
        }
    };

    /* ---------- Subtle Starfield ---------- */
    var starState = {
        canvas: null,
        ctx: null,
        stars: [],
        rafId: null,
        lastFrame: 0,
        prevNow: 0,
        bound: false,
        mouse: { x: -9999, y: -9999 }
    };

    var prefersReducedMotion = false;
    var isCoarsePointer = false;
    var saveData = false;
    try {
        prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
        saveData = Boolean(navigator.connection && navigator.connection.saveData);
    } catch (e) { /* ignore */ }

    var STAR_COLORS = ['#ffffff', '#d7e3f4', '#f7e9d0', '#dfeef7'];

    function isLowEndDevice() {
        return (navigator.hardwareConcurrency || 8) <= 4 ||
            (navigator.deviceMemory && navigator.deviceMemory <= 4) ||
            window.innerWidth < 768 || isCoarsePointer || saveData;
    }

    function createStars(w, h) {
        var lowEnd = isLowEndDevice();
        var divisor = lowEnd ? 30000 : 12000;
        var maxCount = lowEnd ? 50 : 150;
        var count = Math.min(Math.floor((w * h) / divisor), maxCount);
        var arr = [];
        for (var i = 0; i < count; i++) {
            var r = Math.random();
            var layer = r < 0.6 ? 0 : (r < 0.9 ? 1 : 2);
            arr.push({
                layer: layer,
                x: Math.random() * w,
                y: Math.random() * h,
                size: [0.6, 1.1, 1.9][layer] + Math.random() * 0.6,
                baseAlpha: 0.3 + Math.random() * 0.5,
                twinkleSpeed: 0.4 + Math.random() * 1.4,
                twinkleOffset: Math.random() * Math.PI * 2,
                color: STAR_COLORS[(Math.random() * STAR_COLORS.length) | 0],
                vx: (Math.random() - 0.5) * 0.05,
                vy: (Math.random() - 0.5) * 0.05
            });
        }
        return arr;
    }

    function drawStarFrame(t, animateStep, dt) {
        var canvas = starState.canvas;
        var ctx = starState.ctx;
        if (!canvas || !ctx) return;
        var w = canvas.width;
        var h = canvas.height;
        ctx.clearRect(0, 0, w, h);
        for (var i = 0; i < starState.stars.length; i++) {
            var s = starState.stars[i];
            if (animateStep) {
                s.x += s.vx * dt;
                s.y += s.vy * dt;
                if (starState.mouse.x > -500 && starState.mouse.y > -500) {
                    var dx = starState.mouse.x - s.x;
                    var dy = starState.mouse.y - s.y;
                    var dist2 = dx * dx + dy * dy;
                    var radius = 110 + s.layer * 60;
                    if (dist2 < radius * radius && dist2 > 0.01) {
                        var dist = Math.sqrt(dist2);
                        var force = (1 - dist / radius) * 0.004 * (s.layer + 0.6);
                        s.x -= (dx / dist) * force;
                        s.y -= (dy / dist) * force;
                    }
                }
                if (s.x < -10) s.x += w + 20;
                if (s.x > w + 10) s.x -= w + 20;
                if (s.y < -10) s.y += h + 20;
                if (s.y > h + 10) s.y -= h + 20;
            }
            var twinkle = animateStep
                ? 0.7 + 0.3 * Math.sin(t * s.twinkleSpeed + s.twinkleOffset)
                : 0.85;
            ctx.globalAlpha = s.baseAlpha * twinkle * (0.65 + (s.layer + 1) * 0.2);
            ctx.fillStyle = s.color;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
    }

    function stopStarsLoop() {
        if (starState.rafId) {
            cancelAnimationFrame(starState.rafId);
            starState.rafId = null;
        }
    }

    function starsTick(now) {
        if (document.hidden || personal.bg !== 'stars' || personal.motion !== 'on' || prefersReducedMotion || saveData) {
            stopStarsLoop();
            return;
        }
        var frameCap = isLowEndDevice() ? 50 : 20;
        if (now - starState.lastFrame < frameCap) {
            starState.rafId = requestAnimationFrame(starsTick);
            return;
        }
        starState.lastFrame = now;
        var dt = Math.min(1.6, (now - (starState.prevNow || now)) / 16.67) || 1;
        starState.prevNow = now;
        drawStarFrame(now * 0.001, true, dt);
        starState.rafId = requestAnimationFrame(starsTick);
    }

    function syncStarsState() {
        var canvas = starState.canvas;
        if (!canvas || !starState.ctx) return;
        stopStarsLoop();
        if (personal.bg !== 'stars') {
            starState.ctx.clearRect(0, 0, canvas.width, canvas.height);
            return;
        }
        if (personal.motion === 'on' && !prefersReducedMotion && !saveData && !document.hidden) {
            starState.lastFrame = 0;
            starState.prevNow = 0;
            starState.rafId = requestAnimationFrame(starsTick);
        } else {
            drawStarFrame(0, false, 0);
        }
    }

    function initStars(canvasOrAuto) {
        if (!document.body) {
            document.addEventListener('DOMContentLoaded', function () { initStars(canvasOrAuto); }, { once: true });
            return null;
        }
        var canvas = null;
        if (!canvasOrAuto || canvasOrAuto === 'auto') {
            canvas = document.getElementById('cg-bg-canvas');
            if (!canvas) {
                canvas = document.createElement('canvas');
                canvas.id = 'cg-bg-canvas';
                canvas.setAttribute('aria-hidden', 'true');
                document.body.insertBefore(canvas, document.body.firstChild);
            }
        } else if (typeof canvasOrAuto === 'string') {
            canvas = document.querySelector(canvasOrAuto);
        } else {
            canvas = canvasOrAuto;
        }
        if (!canvas || !canvas.getContext) return null;

        starState.canvas = canvas;
        starState.ctx = canvas.getContext('2d');
        if (!starState.ctx) return null;

        var resizeCanvas = function () {
            if (!starState.canvas) return;
            starState.canvas.width = window.innerWidth;
            starState.canvas.height = window.innerHeight;
            starState.stars = createStars(starState.canvas.width, starState.canvas.height);
            syncStarsState();
        };
        resizeCanvas();

        if (!starState.bound) {
            starState.bound = true;
            window.addEventListener('resize', resizeCanvas);
            window.addEventListener('mousemove', function (e) {
                if (isCoarsePointer) return;
                starState.mouse.x = e.clientX;
                starState.mouse.y = e.clientY;
            });
            document.addEventListener('visibilitychange', syncStarsState);
        }
        return canvas;
    }

    function ensureBackdrop() {
        if (!document.body) return;
        if (!document.querySelector('.cg-backdrop')) {
            var el = document.createElement('div');
            el.className = 'cg-backdrop';
            el.setAttribute('aria-hidden', 'true');
            document.body.insertBefore(el, document.body.firstChild);
        }
    }

    /* ---------- Toast ---------- */
    function toast(msg, icon) {
        if (!document.body) return;
        var container = document.getElementById('cg-toast-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'cg-toast-container';
            container.className = 'cg-toast-container';
            container.setAttribute('aria-live', 'polite');
            document.body.appendChild(container);
        }
        while (container.children.length >= 3) {
            container.removeChild(container.firstChild);
        }
        var el = document.createElement('div');
        el.className = 'cg-toast';

        var iconEl = document.createElement('span');
        iconEl.style.display = 'inline-flex';
        iconEl.style.alignItems = 'center';
        if (icon && typeof icon === 'string' && icon.indexOf('fa-') !== -1) {
            var iTag = document.createElement('i');
            iTag.className = icon.indexOf(' ') !== -1 ? icon : 'fa-solid ' + icon;
            iconEl.appendChild(iTag);
        } else if (icon && typeof icon === 'string') {
            iconEl.textContent = icon;
        } else {
            iconEl.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>';
        }
        var textSpan = document.createElement('span');
        textSpan.textContent = String(msg == null ? '' : msg);
        el.appendChild(iconEl);
        el.appendChild(textSpan);
        container.appendChild(el);

        setTimeout(function () {
            el.classList.add('fade-out');
            setTimeout(function () {
                if (el.parentNode) el.parentNode.removeChild(el);
            }, 260);
        }, 2500);
    }

    /* ---------- Built-in Action Cluster & Theme Quick-Picker ---------- */
    var SVG_PALETTE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"></circle><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"></circle><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"></circle><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"></circle><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"></path></svg>';
    var SVG_VOL_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>';
    var SVG_VOL_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>';
    var SVG_HUB = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5"></path><polyline points="12 19 5 12 12 5"></polyline></svg>';

    var popoverEl = null;
    var activeThemeBtn = null;
    var popoverListenersBound = false;
    var i18nBound = false;

    function syncMuteButtons() {
        var btns = document.querySelectorAll('.cg-mute-btn');
        var label = sfxMuted
            ? t('shell.unmuteSfx', 'Unmute sound effects')
            : t('shell.muteSfx', 'Mute sound effects');
        for (var i = 0; i < btns.length; i++) {
            var btn = btns[i];
            btn.innerHTML = sfxMuted ? SVG_VOL_OFF : SVG_VOL_ON;
            btn.setAttribute('aria-pressed', String(!sfxMuted));
            btn.title = label;
            btn.setAttribute('aria-label', label);
            btn.classList.toggle('active', false);
        }
    }

    function syncVolumeUI() {
        if (!popoverEl) return;
        var slider = popoverEl.querySelector('.cg-volume-slider');
        var valEl = popoverEl.querySelector('.cg-volume-val');
        var pct = Math.round(masterVolume * 100);
        if (slider) {
            slider.value = String(pct);
            slider.style.setProperty('--cg-vol-pct', pct + '%');
        }
        if (valEl) {
            valEl.textContent = sfxMuted ? t('shell.muted', 'Muted') : (pct + '%');
            valEl.classList.toggle('is-muted', sfxMuted);
        }
    }

    function syncPopoverI18n() {
        if (!popoverEl) return;
        popoverEl.setAttribute('aria-label', t('shell.themePicker', 'Theme Quick-Picker'));
        var titleEl = popoverEl.querySelector('.cg-popover-title');
        if (titleEl) titleEl.textContent = t('shell.themeStudio', 'Theme Studio');
        var closeBtn = popoverEl.querySelector('.cg-popover-close');
        if (closeBtn) closeBtn.setAttribute('aria-label', t('shell.closeThemePicker', 'Close theme picker'));

        var lblMap = [
            ['[data-cg-pop-lbl="bg"]', 'shell.background', 'Background'],
            ['[data-cg-pop-lbl="accent"]', 'shell.accent', 'Accent'],
            ['[data-cg-pop-lbl="corners"]', 'shell.corners', 'Corners'],
            ['[data-cg-pop-lbl="motion"]', 'shell.motion', 'Motion'],
            ['[data-cg-pop-lbl="lang"]', 'shell.language', 'Language'],
            ['[data-cg-pop-lbl="volume"]', 'shell.volume', 'Volume']
        ];
        for (var li = 0; li < lblMap.length; li++) {
            var el = popoverEl.querySelector(lblMap[li][0]);
            if (el) el.textContent = t(lblMap[li][1], lblMap[li][2]);
        }

        var bgChips = popoverEl.querySelectorAll('.cg-bg-chip');
        for (var bi = 0; bi < bgChips.length; bi++) {
            var bgKey = bgChips[bi].dataset.bg;
            var info = BG_THEMES[bgKey];
            var lblSpan = bgChips[bi].querySelector('.cg-bg-chip-label');
            if (info && lblSpan) {
                lblSpan.textContent = t('shell.bg.' + bgKey, info.label);
            }
        }

        var accDots = popoverEl.querySelectorAll('.cg-accent-dot');
        for (var ai = 0; ai < accDots.length; ai++) {
            var acc = ACCENT_PALETTE[ai];
            if (acc) {
                var accName = t(acc.key, acc.name);
                accDots[ai].title = accName;
                accDots[ai].setAttribute('aria-label', t('shell.accentAria', 'Accent {name}', { name: accName }));
            }
        }

        var radBtns = popoverEl.querySelectorAll('[data-cg-radius]');
        for (var ri = 0; ri < radBtns.length; ri++) {
            var rad = radBtns[ri].dataset.cgRadius;
            var fallbackRad = rad.charAt(0).toUpperCase() + rad.slice(1);
            radBtns[ri].textContent = t('shell.radius.' + rad, fallbackRad);
        }

        var motBtns = popoverEl.querySelectorAll('[data-cg-motion]');
        for (var mi = 0; mi < motBtns.length; mi++) {
            var m = motBtns[mi].dataset.cgMotion;
            motBtns[mi].textContent = m === 'on' ? t('shell.on', 'On') : t('shell.off', 'Off');
        }

        var langBtns = popoverEl.querySelectorAll('[data-cg-pop-lang]');
        for (var gi = 0; gi < langBtns.length; gi++) {
            var code = langBtns[gi].getAttribute('data-cg-pop-lang');
            langBtns[gi].title = code === 'bs' ? t('shell.langBs', 'Bosnian') : t('shell.langEn', 'English');
        }

        var volSlider = popoverEl.querySelector('.cg-volume-slider');
        if (volSlider) {
            volSlider.setAttribute('aria-label', t('shell.masterVolume', 'Master volume'));
        }
        syncVolumeUI();
    }

    function syncShellI18n() {
        syncMuteButtons();

        var themeBtns = document.querySelectorAll('.cg-theme-btn');
        var pickerLabel = t('shell.themePicker', 'Theme Quick-Picker');
        for (var i = 0; i < themeBtns.length; i++) {
            themeBtns[i].title = pickerLabel;
            themeBtns[i].setAttribute('aria-label', pickerLabel);
        }

        var hubBtns = document.querySelectorAll('.cg-hub-btn');
        var hubTitle = t('shell.backToHubTitle', 'Back to Chromium Games Hub');
        var hubAria = t('shell.backToHub', 'Back to Hub');
        var hubText = t('shell.hub', 'Hub');
        for (var j = 0; j < hubBtns.length; j++) {
            hubBtns[j].title = hubTitle;
            hubBtns[j].setAttribute('aria-label', hubAria);
            var lbl = hubBtns[j].querySelector('.cg-hub-label');
            if (lbl) lbl.textContent = hubText;
        }

        syncPopoverI18n();
        syncPopoverUI();
    }

    function bindI18nListener() {
        if (i18nBound) return;
        if (window.CGI18n && typeof window.CGI18n.onLangChange === 'function') {
            i18nBound = true;
            if (window.CG && !window.CG.i18n) {
                window.CG.i18n = window.CGI18n;
            }
            window.CGI18n.onLangChange(syncShellI18n);
        }
    }

    function syncPopoverUI() {
        if (!popoverEl) return;
        var bgChips = popoverEl.querySelectorAll('.cg-bg-chip');
        for (var i = 0; i < bgChips.length; i++) {
            bgChips[i].classList.toggle('active', bgChips[i].dataset.bg === personal.bg);
        }
        var accDots = popoverEl.querySelectorAll('.cg-accent-dot');
        for (var j = 0; j < accDots.length; j++) {
            accDots[j].classList.toggle('active', accDots[j].dataset.hex.toLowerCase() === personal.accent.toLowerCase());
        }
        var motionBtns = popoverEl.querySelectorAll('[data-cg-motion]');
        for (var k = 0; k < motionBtns.length; k++) {
            motionBtns[k].classList.toggle('active', motionBtns[k].dataset.cgMotion === personal.motion);
        }
        var radiusBtns = popoverEl.querySelectorAll('[data-cg-radius]');
        for (var m = 0; m < radiusBtns.length; m++) {
            radiusBtns[m].classList.toggle('active', radiusBtns[m].dataset.cgRadius === personal.radius);
        }
        var curLang = (window.CGI18n && typeof window.CGI18n.getLang === 'function') ? window.CGI18n.getLang() : 'en';
        var langBtns = popoverEl.querySelectorAll('[data-cg-pop-lang]');
        for (var l = 0; l < langBtns.length; l++) {
            var activeLang = langBtns[l].getAttribute('data-cg-pop-lang') === curLang;
            langBtns[l].classList.toggle('active', activeLang);
            langBtns[l].setAttribute('aria-pressed', String(activeLang));
        }
        syncVolumeUI();
    }

    function closeThemePopover() {
        if (!popoverEl) return;
        popoverEl.classList.remove('open');
        if (activeThemeBtn) {
            activeThemeBtn.setAttribute('aria-expanded', 'false');
        }
    }

    function buildThemePopover() {
        if (popoverEl) return popoverEl;
        bindI18nListener();
        var pop = document.createElement('div');
        pop.className = 'cg-theme-popover';
        pop.id = 'cg-theme-popover';
        pop.setAttribute('role', 'dialog');
        pop.setAttribute('aria-label', t('shell.themePicker', 'Theme Quick-Picker'));

        var head = document.createElement('div');
        head.className = 'cg-popover-head';
        var title = document.createElement('div');
        title.className = 'cg-popover-title';
        title.textContent = t('shell.themeStudio', 'Theme Studio');
        var closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'cg-popover-close';
        closeBtn.setAttribute('aria-label', t('shell.closeThemePicker', 'Close theme picker'));
        closeBtn.textContent = '\u00D7';
        closeBtn.addEventListener('click', function () {
            closeThemePopover();
            sfx('close');
        });
        head.appendChild(title);
        head.appendChild(closeBtn);
        pop.appendChild(head);

        // 7 Backgrounds
        var bgSec = document.createElement('div');
        var bgLbl = document.createElement('div');
        bgLbl.className = 'cg-popover-label';
        bgLbl.setAttribute('data-cg-pop-lbl', 'bg');
        bgLbl.textContent = t('shell.background', 'Background');
        var bgGrid = document.createElement('div');
        bgGrid.className = 'cg-bg-grid';

        for (var i = 0; i < BG_ORDER.length; i++) {
            (function (bgKey) {
                var info = BG_THEMES[bgKey];
                var chip = document.createElement('button');
                chip.type = 'button';
                chip.className = 'cg-bg-chip';
                chip.dataset.bg = bgKey;
                var sw = document.createElement('span');
                sw.className = 'cg-bg-swatch';
                sw.style.background = info.swatch;
                var lbl = document.createElement('span');
                lbl.className = 'cg-bg-chip-label';
                lbl.textContent = t('shell.bg.' + bgKey, info.label);
                chip.appendChild(sw);
                chip.appendChild(lbl);
                chip.addEventListener('click', function () {
                    setTheme({ bg: bgKey });
                    sfx('click');
                });
                bgGrid.appendChild(chip);
            })(BG_ORDER[i]);
        }
        bgSec.appendChild(bgLbl);
        bgSec.appendChild(bgGrid);
        pop.appendChild(bgSec);

        // 12 Accent Presets
        var accSec = document.createElement('div');
        var accLbl = document.createElement('div');
        accLbl.className = 'cg-popover-label';
        accLbl.setAttribute('data-cg-pop-lbl', 'accent');
        accLbl.textContent = t('shell.accent', 'Accent');
        var accGrid = document.createElement('div');
        accGrid.className = 'cg-accent-grid';

        for (var j = 0; j < ACCENT_PALETTE.length; j++) {
            (function (acc) {
                var accName = t(acc.key, acc.name);
                var dot = document.createElement('button');
                dot.type = 'button';
                dot.className = 'cg-accent-dot';
                dot.dataset.hex = acc.hex;
                dot.title = accName;
                dot.setAttribute('aria-label', t('shell.accentAria', 'Accent {name}', { name: accName }));
                dot.style.background = acc.hex;
                dot.addEventListener('click', function () {
                    setTheme({ accent: acc.hex });
                    sfx('click');
                });
                accGrid.appendChild(dot);
            })(ACCENT_PALETTE[j]);
        }
        accSec.appendChild(accLbl);
        accSec.appendChild(accGrid);
        pop.appendChild(accSec);

        // Radius & Motion quick rows
        var radRow = document.createElement('div');
        radRow.className = 'cg-popover-row';
        var radLbl = document.createElement('div');
        radLbl.className = 'cg-popover-label';
        radLbl.setAttribute('data-cg-pop-lbl', 'corners');
        radLbl.style.marginBottom = '0';
        radLbl.textContent = t('shell.corners', 'Corners');
        var radSeg = document.createElement('div');
        radSeg.className = 'cg-mini-seg';
        ['sharp', 'soft', 'round'].forEach(function (rad) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'cg-mini-seg-btn';
            b.dataset.cgRadius = rad;
            b.textContent = t('shell.radius.' + rad, rad.charAt(0).toUpperCase() + rad.slice(1));
            b.addEventListener('click', function () {
                setTheme({ radius: rad });
                sfx('click');
            });
            radSeg.appendChild(b);
        });
        radRow.appendChild(radLbl);
        radRow.appendChild(radSeg);
        pop.appendChild(radRow);

        var motRow = document.createElement('div');
        motRow.className = 'cg-popover-row';
        var motLbl = document.createElement('div');
        motLbl.className = 'cg-popover-label';
        motLbl.setAttribute('data-cg-pop-lbl', 'motion');
        motLbl.style.marginBottom = '0';
        motLbl.textContent = t('shell.motion', 'Motion');
        var motSeg = document.createElement('div');
        motSeg.className = 'cg-mini-seg';
        ['on', 'off'].forEach(function (m) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'cg-mini-seg-btn';
            b.dataset.cgMotion = m;
            b.textContent = m === 'on' ? t('shell.on', 'On') : t('shell.off', 'Off');
            b.addEventListener('click', function () {
                setTheme({ motion: m });
                sfx('click');
            });
            motSeg.appendChild(b);
        });
        motRow.appendChild(motLbl);
        motRow.appendChild(motSeg);
        pop.appendChild(motRow);

        // Language row (shown whenever CGI18n runtime is loaded)
        if (window.CGI18n && typeof window.CGI18n.setLang === 'function') {
            var langRow = document.createElement('div');
            langRow.className = 'cg-popover-row';
            var langLbl = document.createElement('div');
            langLbl.className = 'cg-popover-label';
            langLbl.setAttribute('data-cg-pop-lbl', 'lang');
            langLbl.style.marginBottom = '0';
            langLbl.textContent = t('shell.language', 'Language');
            var langSeg = document.createElement('div');
            langSeg.className = 'cg-mini-seg';
            [
                { code: 'en', label: 'EN', titleKey: 'shell.langEn', fallback: 'English' },
                { code: 'bs', label: 'BS', titleKey: 'shell.langBs', fallback: 'Bosnian' }
            ].forEach(function (item) {
                var b = document.createElement('button');
                b.type = 'button';
                b.className = 'cg-mini-seg-btn';
                b.setAttribute('data-cg-pop-lang', item.code);
                b.title = t(item.titleKey, item.fallback);
                b.textContent = item.label;
                b.addEventListener('click', function () {
                    if (window.CGI18n && typeof window.CGI18n.setLang === 'function') {
                        window.CGI18n.setLang(item.code);
                    }
                    sfx('click');
                });
                langSeg.appendChild(b);
            });
            langRow.appendChild(langLbl);
            langRow.appendChild(langSeg);
            pop.appendChild(langRow);
        }

        // Master Volume slider
        var volSec = document.createElement('div');
        volSec.className = 'cg-volume-sec';
        var volHead = document.createElement('div');
        volHead.className = 'cg-popover-row';
        var volLbl = document.createElement('div');
        volLbl.className = 'cg-popover-label';
        volLbl.setAttribute('data-cg-pop-lbl', 'volume');
        volLbl.style.marginBottom = '0';
        volLbl.textContent = t('shell.volume', 'Volume');
        var volVal = document.createElement('span');
        volVal.className = 'cg-volume-val';
        volHead.appendChild(volLbl);
        volHead.appendChild(volVal);

        var volSlider = document.createElement('input');
        volSlider.type = 'range';
        volSlider.className = 'cg-volume-slider';
        volSlider.min = '0';
        volSlider.max = '100';
        volSlider.step = '1';
        volSlider.value = String(Math.round(masterVolume * 100));
        volSlider.setAttribute('aria-label', t('shell.masterVolume', 'Master volume'));
        volSlider.addEventListener('input', function () {
            var nextVol = clamp(parseFloat(volSlider.value) / 100, 0, 1);
            if (sfxMuted && nextVol > 0) {
                setMuted(false);
            }
            setVolume(nextVol);
        });
        volSlider.addEventListener('change', function () {
            if (!sfxMuted && masterVolume > 0) sfx('click');
        });

        volSec.appendChild(volHead);
        volSec.appendChild(volSlider);
        pop.appendChild(volSec);

        document.body.appendChild(pop);
        popoverEl = pop;
        syncPopoverUI();

        if (!popoverListenersBound) {
            popoverListenersBound = true;
            document.addEventListener('click', function (e) {
                if (!popoverEl || !popoverEl.classList.contains('open')) return;
                if (popoverEl.contains(e.target)) return;
                if (activeThemeBtn && activeThemeBtn.contains(e.target)) return;
                closeThemePopover();
            });
            document.addEventListener('keydown', function (e) {
                if (e.key === 'Escape' && popoverEl && popoverEl.classList.contains('open')) {
                    closeThemePopover();
                    e.stopPropagation();
                }
            }, true);
        }
        return pop;
    }

    function mountActions(opts) {
        var cfg = opts && typeof opts === 'object' ? opts : {};
        if (!document.body) {
            document.addEventListener('DOMContentLoaded', function () { mountActions(cfg); }, { once: true });
            return null;
        }

        var container = null;
        if (cfg.container) {
            container = typeof cfg.container === 'string' ? document.querySelector(cfg.container) : cfg.container;
        } else {
            container = document.querySelector('.cg-topbar-actions');
        }

        if (!container) {
            if (cfg.create === false) return null;
            container = document.createElement('div');
            container.className = 'cg-topbar-actions';
            document.body.appendChild(container);
        }

        if (container.dataset.cgMounted === '1') {
            bindI18nListener();
            syncShellI18n();
            return container;
        }
        container.dataset.cgMounted = '1';
        bindI18nListener();

        if (Array.isArray(cfg.extraButtons)) {
            for (var i = 0; i < cfg.extraButtons.length; i++) {
                var item = cfg.extraButtons[i];
                if (!item) continue;
                var extraBtn = document.createElement('button');
                extraBtn.type = 'button';
                extraBtn.className = item.className || (item.label ? 'cg-pill-btn' : 'cg-icon-btn');
                if (item.id) extraBtn.id = item.id;
                if (item.title) extraBtn.title = item.title;
                extraBtn.setAttribute('aria-label', item.ariaLabel || item.title || item.label || t('shell.action', 'Action'));
                if (item.iconHtml) {
                    extraBtn.innerHTML = item.iconHtml;
                    if (item.label) {
                        extraBtn.appendChild(document.createTextNode(' '));
                        var lblSpan = document.createElement('span');
                        lblSpan.textContent = String(item.label);
                        extraBtn.appendChild(lblSpan);
                    }
                } else if (item.label) {
                    extraBtn.textContent = String(item.label);
                }
                if (typeof item.onClick === 'function') {
                    extraBtn.addEventListener('click', item.onClick);
                }
                container.appendChild(extraBtn);
            }
        }

        if (cfg.langSwitcher !== false && window.CGI18n && typeof window.CGI18n.createSwitcher === 'function' && !container.querySelector('.cg-lang-switcher')) {
            container.appendChild(window.CGI18n.createSwitcher({ compact: true, variant: 'topbar' }));
        }

        if (cfg.muteToggle !== false && !container.querySelector('.cg-mute-btn')) {
            var muteBtn = document.createElement('button');
            muteBtn.type = 'button';
            muteBtn.className = 'cg-icon-btn cg-mute-btn';
            muteBtn.addEventListener('click', function () {
                setMuted(!sfxMuted);
                if (!sfxMuted) sfx('click');
            });
            container.appendChild(muteBtn);
        }

        if (cfg.themePicker !== false && !container.querySelector('.cg-theme-btn')) {
            var themeBtn = document.createElement('button');
            themeBtn.type = 'button';
            themeBtn.className = 'cg-icon-btn cg-theme-btn';
            var pickerLbl = t('shell.themePicker', 'Theme Quick-Picker');
            themeBtn.title = pickerLbl;
            themeBtn.setAttribute('aria-label', pickerLbl);
            themeBtn.setAttribute('aria-expanded', 'false');
            themeBtn.innerHTML = SVG_PALETTE;
            themeBtn.addEventListener('click', function (e) {
                e.stopPropagation();
                var pop = buildThemePopover();
                var opening = !pop.classList.contains('open');
                activeThemeBtn = themeBtn;
                pop.classList.toggle('open', opening);
                themeBtn.setAttribute('aria-expanded', String(opening));
                if (opening) {
                    syncPopoverI18n();
                    syncPopoverUI();
                    sfx('open');
                } else {
                    sfx('close');
                }
            });
            container.appendChild(themeBtn);
        }

        if (cfg.hubLink !== false && !container.querySelector('.cg-hub-btn')) {
            var hub = document.createElement('a');
            hub.className = 'cg-pill-btn cg-hub-btn';
            hub.href = cfg.hubHref || '../index.html';
            hub.title = t('shell.backToHubTitle', 'Back to Chromium Games Hub');
            hub.setAttribute('aria-label', t('shell.backToHub', 'Back to Hub'));
            hub.innerHTML = SVG_HUB;
            var hubLbl = document.createElement('span');
            hubLbl.className = 'cg-hub-label';
            hubLbl.textContent = t('shell.hub', 'Hub');
            hub.appendChild(hubLbl);
            container.appendChild(hub);
        }

        syncShellI18n();
        return container;
    }

    /* ---------- Public State Mutators ---------- */
    function setTheme(patch) {
        if (!patch || typeof patch !== 'object') return buildThemeObject();
        var next = {
            bg: patch.bg !== undefined ? patch.bg : personal.bg,
            accent: patch.accent !== undefined ? patch.accent : personal.accent,
            radius: patch.radius !== undefined ? patch.radius : personal.radius,
            density: patch.density !== undefined ? patch.density : personal.density,
            scale: patch.scale !== undefined ? patch.scale : personal.scale,
            motion: patch.motion !== undefined ? patch.motion : personal.motion
        };
        personal = sanitizePersonal(next, null);
        try {
            window.localStorage.setItem(PERSONAL_KEY, JSON.stringify(personal));
            if (patch.bg !== undefined) {
                window.localStorage.removeItem(LEGACY_THEME_KEY);
            }
        } catch (e) { /* ignore */ }

        var theme = applyPersonalToDOM();
        syncPopoverUI();
        syncStarsState();
        notifyThemeListeners();
        return theme;
    }

    function onThemeChange(fn) {
        if (typeof fn !== 'function') return function () {};
        themeListeners.push(fn);
        return function () {
            var idx = themeListeners.indexOf(fn);
            if (idx !== -1) themeListeners.splice(idx, 1);
        };
    }

    function isMuted() {
        return sfxMuted;
    }

    var isSelfAudioDispatch = false;

    function emitAudioChangeEvent() {
        isSelfAudioDispatch = true;
        try {
            if (typeof CustomEvent === 'function' && typeof window.dispatchEvent === 'function') {
                window.dispatchEvent(new CustomEvent('cg-audio-change', {
                    detail: { sfxMuted: sfxMuted, sfxVolume: masterVolume }
                }));
            }
        } catch (e) { /* ignore */ } finally {
            isSelfAudioDispatch = false;
        }
    }

    function setMuted(val) {
        sfxMuted = Boolean(val);
        try {
            window.localStorage.setItem(SFX_KEY, sfxMuted ? '1' : '0');
        } catch (e) { /* ignore */ }
        syncMuteButtons();
        syncAudioBusGain();
        syncRegisteredMedia();
        syncVolumeUI();
        notifyMuteListeners();
        emitAudioChangeEvent();
        return sfxMuted;
    }

    function onMuteChange(fn) {
        if (typeof fn !== 'function') return function () {};
        muteListeners.push(fn);
        return function () {
            var idx = muteListeners.indexOf(fn);
            if (idx !== -1) muteListeners.splice(idx, 1);
        };
    }

    function getVolume() {
        return masterVolume;
    }

    function setVolume(val) {
        var n = typeof val === 'number' ? val : parseFloat(val);
        if (!isFinite(n)) return masterVolume;
        masterVolume = clamp(n, 0, 1);
        try {
            window.localStorage.setItem(VOLUME_KEY, String(masterVolume));
        } catch (e) { /* ignore */ }
        syncAudioBusGain();
        syncRegisteredMedia();
        syncVolumeUI();
        notifyVolumeListeners();
        emitAudioChangeEvent();
        return masterVolume;
    }

    function onVolumeChange(fn) {
        if (typeof fn !== 'function') return function () {};
        volumeListeners.push(fn);
        return function () {
            var idx = volumeListeners.indexOf(fn);
            if (idx !== -1) volumeListeners.splice(idx, 1);
        };
    }

    /* ---------- Companion Runtime Loader (cg-gamepad.js) ---------- */
    function getSharedBaseUrl() {
        try {
            var scripts = document.getElementsByTagName ? document.getElementsByTagName('script') : [];
            for (var i = scripts.length - 1; i >= 0; i--) {
                var src = scripts[i].getAttribute('src') || '';
                if (/cg-shell\.js(\?.*)?$/i.test(src)) {
                    return src.replace(/cg-shell\.js(\?.*)?$/i, '');
                }
            }
        } catch (e) { /* ignore */ }
        try {
            var path = (window.location && window.location.pathname) ? window.location.pathname : '';
            if (/\/(games|wordGames)\//i.test(path)) {
                return '../shared/';
            }
        } catch (e) { /* ignore */ }
        return 'shared/';
    }

    function loadCompanionScript(filename, globalName) {
        try {
            if (!document || !document.createElement || !document.head) return;
            if (window[globalName]) return;
            if (document.querySelector && document.querySelector('script[src*="' + filename + '"]')) return;
            var s = document.createElement('script');
            s.src = getSharedBaseUrl() + filename;
            s.async = true;
            document.head.appendChild(s);
        } catch (e) { /* ignore */ }
    }

    function ensureCompanionScripts() {
        if (typeof window === 'undefined' || !document || !document.head) return;
        loadCompanionScript('cg-gamepad.js', 'CGGamepad');
        loadCompanionScript('cg-music.js', 'CGMusic');
    }

    /* ---------- Weekly Gauntlet In-Game Banner (?gauntlet=1) ---------- */
    var GAUNTLET_STORAGE_KEY = 'cg_weekly_gauntlet_v1';

    function readRawNumericScore(key) {
        if (!key) return 0;
        var raw = null;
        try {
            raw = window.localStorage.getItem(key);
        } catch (e) {
            return 0;
        }
        if (raw === null || raw === '') return 0;
        var n = parseFloat(raw);
        if (isFinite(n)) return Math.max(0, Math.floor(n));
        try {
            var parsed = JSON.parse(raw);
            if (typeof parsed === 'number' && isFinite(parsed)) return Math.max(0, Math.floor(parsed));
            if (parsed && typeof parsed === 'object') {
                var cand = parsed.best !== undefined ? parsed.best : (parsed.highScore !== undefined ? parsed.highScore : parsed.score);
                var cn = parseFloat(cand);
                if (isFinite(cn)) return Math.max(0, Math.floor(cn));
            }
        } catch (e) { /* ignore */ }
        return 0;
    }

    function initGauntletBanner() {
        if (!document.body || typeof URLSearchParams !== 'function') return;
        if (document.getElementById('cg-gauntlet-pill')) return;
        var search = '';
        try { search = window.location.search || ''; } catch (e) { return; }
        var params = new URLSearchParams(search);
        if (params.get('gauntlet') !== '1') return;

        var stageParam = parseInt(params.get('stage'), 10);
        var stageIdx = isFinite(stageParam) ? clamp(stageParam, 0, 2) : 0;
        var weekParam = params.get('week') || '';

        var state = null;
        try {
            var rawG = window.localStorage.getItem(GAUNTLET_STORAGE_KEY);
            if (rawG) state = JSON.parse(rawG);
        } catch (e) { state = null; }

        var stageObj = (state && Array.isArray(state.stages) && state.stages[stageIdx]) ? state.stages[stageIdx] : null;
        var baseline = stageObj ? (Number(stageObj.baseline) || 0) : 0;
        var scoreKey = stageObj ? stageObj.key : '';
        var initialRaw = readRawNumericScore(scoreKey);
        var initialDelta = Math.max(0, initialRaw - baseline);

        var pill = document.createElement('div');
        pill.id = 'cg-gauntlet-pill';
        pill.className = 'cg-gauntlet-pill';
        pill.setAttribute('role', 'region');
        pill.setAttribute('aria-label', 'Weekly Gauntlet Stage Banner');

        var label = document.createElement('span');
        label.className = 'cg-gauntlet-label';
        label.textContent = 'Weekly Gauntlet \u00B7 Stage ' + (stageIdx + 1) + '/3';

        var scoreInput = document.createElement('input');
        scoreInput.type = 'number';
        scoreInput.min = '0';
        scoreInput.step = '1';
        scoreInput.className = 'cg-gauntlet-input';
        scoreInput.placeholder = 'Run score';
        scoreInput.setAttribute('aria-label', 'Optional stage run score');
        scoreInput.addEventListener('keydown', function (e) {
            e.stopPropagation();
        });
        if (initialDelta > 0) {
            scoreInput.value = String(initialDelta);
        }

        var finishBtn = document.createElement('button');
        finishBtn.type = 'button';
        finishBtn.className = 'cg-gauntlet-finish';
        finishBtn.textContent = 'Finish Stage & Return to Hub';

        var toggleBtn = document.createElement('button');
        toggleBtn.type = 'button';
        toggleBtn.className = 'cg-gauntlet-toggle';
        toggleBtn.title = 'Minimize banner';
        toggleBtn.setAttribute('aria-label', 'Minimize Weekly Gauntlet banner');
        toggleBtn.textContent = '\u2014';

        toggleBtn.addEventListener('click', function () {
            var collapsed = pill.classList.toggle('is-collapsed');
            toggleBtn.textContent = collapsed ? '+' : '\u2014';
            toggleBtn.title = collapsed ? 'Expand banner' : 'Minimize banner';
            toggleBtn.setAttribute('aria-label', collapsed ? 'Expand Weekly Gauntlet banner' : 'Minimize Weekly Gauntlet banner');
        });

        finishBtn.addEventListener('click', function () {
            var fresh = null;
            try {
                var rawFresh = window.localStorage.getItem(GAUNTLET_STORAGE_KEY);
                if (rawFresh) fresh = JSON.parse(rawFresh);
            } catch (e) { fresh = null; }

            if (!fresh || !Array.isArray(fresh.stages)) {
                fresh = {
                    weekId: weekParam || '',
                    stages: [{}, {}, {}],
                    totalScore: 0,
                    completedAt: null,
                    history: []
                };
            }
            while (fresh.stages.length < 3) fresh.stages.push({});
            var st = fresh.stages[stageIdx] || {};
            var stBase = Number(st.baseline) || 0;
            var latestRaw = readRawNumericScore(st.key || scoreKey);
            var autoDelta = Math.max(0, latestRaw - stBase);

            var manualRaw = scoreInput.value.trim();
            var finalScore = autoDelta;
            if (manualRaw !== '') {
                var parsedManual = parseFloat(manualRaw);
                if (isFinite(parsedManual) && parsedManual >= 0) {
                    finalScore = Math.floor(parsedManual);
                }
            }

            st.score = Math.max(Number(st.score) || 0, Math.max(0, finalScore));
            st.bestDelta = Math.max(Number(st.bestDelta) || 0, autoDelta);
            st.completed = true;
            fresh.stages[stageIdx] = st;

            var total = 0;
            var allDone = true;
            for (var i = 0; i < fresh.stages.length; i++) {
                var sItem = fresh.stages[i];
                total += Number(sItem && sItem.score) || 0;
                if (!sItem || !sItem.completed) allDone = false;
            }
            fresh.totalScore = total;
            if (allDone && !fresh.completedAt) {
                fresh.completedAt = Date.now();
            }

            try {
                window.localStorage.setItem(GAUNTLET_STORAGE_KEY, JSON.stringify(fresh));
            } catch (e) { /* ignore */ }

            window.location.href = '../index.html#gauntlet';
        });

        pill.appendChild(label);
        pill.appendChild(scoreInput);
        pill.appendChild(finishBtn);
        pill.appendChild(toggleBtn);
        document.body.appendChild(pill);
    }

    /* ---------- DOMContentLoaded Auto-Wiring ---------- */
    function onReady() {
        if (!document.body) {
            document.addEventListener('DOMContentLoaded', onReady, { once: true });
            return;
        }
        applyPersonalToDOM();
        ensureBackdrop();
        bindI18nListener();
        ensureCompanionScripts();

        if (!document.body.hasAttribute('data-cg-no-stars')) {
            initStars('auto');
        }

        if (document.querySelector('.cg-topbar-actions')) {
            mountActions();
        }

        initGauntletBanner();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', onReady);
    } else {
        onReady();
    }

    window.addEventListener('cg-audio-change', function () {
        if (isSelfAudioDispatch) return;
        var prevMuted = sfxMuted;
        var prevVol = masterVolume;
        sfxMuted = readMutedFromStorage();
        masterVolume = readVolumeFromStorage();
        syncMuteButtons();
        syncAudioBusGain();
        syncRegisteredMedia();
        syncVolumeUI();
        if (sfxMuted !== prevMuted) notifyMuteListeners();
        if (masterVolume !== prevVol) notifyVolumeListeners();
    });

    window.addEventListener('storage', function (e) {
        if (!e || e.key === null) {
            var prevMutedAll = sfxMuted;
            var prevVolAll = masterVolume;
            personal = readPersonalFromStorage();
            sfxMuted = readMutedFromStorage();
            masterVolume = readVolumeFromStorage();
            applyPersonalToDOM();
            syncPopoverUI();
            syncStarsState();
            syncMuteButtons();
            syncAudioBusGain();
            syncRegisteredMedia();
            syncVolumeUI();
            notifyThemeListeners();
            if (sfxMuted !== prevMutedAll) notifyMuteListeners();
            if (masterVolume !== prevVolAll) notifyVolumeListeners();
            return;
        }
        if (e.key === PERSONAL_KEY || e.key === LEGACY_THEME_KEY) {
            personal = readPersonalFromStorage();
            applyPersonalToDOM();
            syncPopoverUI();
            syncStarsState();
            notifyThemeListeners();
        } else if (e.key === SFX_KEY) {
            var prevM = sfxMuted;
            sfxMuted = readMutedFromStorage();
            syncMuteButtons();
            syncAudioBusGain();
            syncRegisteredMedia();
            syncVolumeUI();
            if (sfxMuted !== prevM) notifyMuteListeners();
        } else if (e.key === VOLUME_KEY) {
            var prevV = masterVolume;
            masterVolume = readVolumeFromStorage();
            syncAudioBusGain();
            syncRegisteredMedia();
            syncVolumeUI();
            if (masterVolume !== prevV) notifyVolumeListeners();
        }
    });

    window.CG = {
        getTheme: buildThemeObject,
        setTheme: setTheme,
        onThemeChange: onThemeChange,
        isMuted: isMuted,
        setMuted: setMuted,
        onMuteChange: onMuteChange,
        getVolume: getVolume,
        setVolume: setVolume,
        onVolumeChange: onVolumeChange,
        audio: audioApi,
        sfx: sfx,
        toast: toast,
        initStars: initStars,
        mountActions: mountActions,
        MP: window.CGMP || null,
        i18n: window.CGI18n || null,
        PALETTE: ACCENT_PALETTE,
        THEMES: BG_THEMES
    };
})(window, document);
