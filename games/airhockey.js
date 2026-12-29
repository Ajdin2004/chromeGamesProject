(function () {
    'use strict';

    // ----- DOM REFERENCES -----
    const canvas = document.getElementById('gameCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const wrapper = document.getElementById('gameWrapper');

    const p1NameLabel = document.getElementById('p1NameLabel');
    const p1ScoreDisplay = document.getElementById('p1ScoreDisplay');
    const p2NameLabel = document.getElementById('p2NameLabel');
    const p2ScoreDisplay = document.getElementById('p2ScoreDisplay');
    const winsDisplay = document.getElementById('winsDisplay');

    const modeBtns = document.querySelectorAll('.mode-btn');
    const aiDiffBox = document.getElementById('aiDiffBox');
    const diffBtns = document.querySelectorAll('.diff-btn');
    const scoreLimitSelect = document.getElementById('scoreLimitSelect');

    const startOverlay = document.getElementById('startOverlay');
    const startModeBtns = document.querySelectorAll('.start-mode-btn');
    const startDiffGroup = document.getElementById('startDiffGroup');
    const startDiffBtns = document.querySelectorAll('.start-diff-btn');
    const startWinsDisplay = document.getElementById('startWinsDisplay');
    const startMatchBtn = document.getElementById('startMatchBtn');
    const startOnlineBtn = document.getElementById('startOnlineBtn');
    const startSubEl = startOverlay ? startOverlay.querySelector('.cg-card-sub') : null;

    const pauseOverlay = document.getElementById('pauseOverlay');
    const pauseTitle = document.getElementById('pauseTitle');
    const pauseModeLabel = document.getElementById('pauseModeLabel');
    const pauseScoreEl = document.getElementById('pauseScore');
    const pauseTargetEl = document.getElementById('pauseTarget');
    const pauseWinsEl = document.getElementById('pauseWins');
    const pauseTopSpeedEl = document.getElementById('pauseTopSpeed');
    const resumeBtn = document.getElementById('resumeBtn');
    const restartBtn = document.getElementById('restartBtn');

    const gameOverOverlay = document.getElementById('gameOverOverlay');
    const winnerTitle = document.getElementById('winnerTitle');
    const winnerSub = document.getElementById('winnerSub');
    const finalScoreEl = document.getElementById('finalScore');
    const finalWinsEl = document.getElementById('finalWins');
    const finalTopSpeedEl = document.getElementById('finalTopSpeed');
    const finalHitsEl = document.getElementById('finalHits');
    const playAgainBtn = document.getElementById('playAgainBtn');
    const changeModeBtn = document.getElementById('changeModeBtn');

    const helpOverlay = document.getElementById('helpOverlay');
    const closeHelpBtn = document.getElementById('closeHelpBtn');
    const orientWarning = document.getElementById('orientation-warning');
    const dismissOrientBtn = document.getElementById('dismissOrientBtn');

    // Polyfill CanvasRenderingContext2D.roundRect if missing
    if (!CanvasRenderingContext2D.prototype.roundRect) {
        CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
            const rad = Math.min(r, w / 2, h / 2);
            this.moveTo(x + rad, y);
            this.lineTo(x + w - rad, y);
            this.quadraticCurveTo(x + w, y, x + w, y + rad);
            this.lineTo(x + w, y + h - rad);
            this.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
            this.lineTo(x + rad, y + h);
            this.quadraticCurveTo(x, y + h, x, y + h - rad);
            this.lineTo(x, y + rad);
            this.quadraticCurveTo(x, y, x + rad, y);
            return this;
        };
    }

    // ----- CONSTANTS & RINK GEOMETRY -----
    const VIRTUAL_W = 1000;
    const VIRTUAL_H = 580;

    const LEFT = 28;
    const RIGHT = 972;
    const TOP = 28;
    const BOTTOM = 552;
    const CORNER_R = 54;
    const CENTER_X = VIRTUAL_W / 2; // 500
    const CENTER_Y = VIRTUAL_H / 2; // 290

    const GOAL_HALF_H = 92;
    const GOAL_TOP = CENTER_Y - GOAL_HALF_H;       // 198
    const GOAL_BOTTOM = CENTER_Y + GOAL_HALF_H;    // 382
    const POST_R = 8;

    const GOAL_POSTS = [
        { x: LEFT,  y: GOAL_TOP,    side: 1, flash: 0 },
        { x: LEFT,  y: GOAL_BOTTOM, side: 1, flash: 0 },
        { x: RIGHT, y: GOAL_TOP,    side: 2, flash: 0 },
        { x: RIGHT, y: GOAL_BOTTOM, side: 2, flash: 0 }
    ];

    const CORNER_ARCS = [
        { cx: LEFT + CORNER_R,  cy: TOP + CORNER_R,    inX: 1,  inY: 1  },
        { cx: RIGHT - CORNER_R, cy: TOP + CORNER_R,    inX: -1, inY: 1  },
        { cx: LEFT + CORNER_R,  cy: BOTTOM - CORNER_R, inX: 1,  inY: -1 },
        { cx: RIGHT - CORNER_R, cy: BOTTOM - CORNER_R, inX: -1, inY: -1 }
    ];

    const PUCK_R = 20;
    const PUCK_MAX_SPEED = 25;
    const FRICTION_60HZ = 0.994;
    const SUBSTEPS = 8;
    const SUB_FRICTION = Math.pow(FRICTION_60HZ, 1 / SUBSTEPS);
    const WALL_RESTITUTION = 0.90;
    const POST_RESTITUTION = 0.92;
    const MALLET_RESTITUTION = 0.94;

    const MALLET_R = 34;
    const MALLET_MAX_FLICK_SPEED = 26;
    const MALLET_MAX_FLICK_SPEED_HARD = 34;
    const KB_MAX_SPEED = 11.4;
    const KB_MAX_SPEED_HARD = 16.5;
    const KB_ACCEL = 2.4;
    const KB_ACCEL_HARD = 3.2;
    const KB_FRICTION = 0.78;

    const P1_HOME = { x: LEFT + 122,  y: CENTER_Y };
    const P2_HOME = { x: RIGHT - 122, y: CENTER_Y };

    const COUNTDOWN_BEAT_FRAMES = 27; // 3 beats * 27 frames = 81 frames (~1.35s at 60Hz)
    const COUNTDOWN_TOTAL_FRAMES = COUNTDOWN_BEAT_FRAMES * 3;
    const GOAL_CELEBRATION_FRAMES = 52;

    const AI_PROFILES = {
        easy: {
            label: 'Easy',
            maxSpeed: 5.8,
            reactionFrames: 10,
            aimJitter: 46,
            predictWalls: false,
            aggressiveX: CENTER_X + 105,
            homeX: RIGHT - 108,
            clearBoost: 0.85
        },
        medium: {
            label: 'Medium',
            maxSpeed: 9.2,
            reactionFrames: 4,
            aimJitter: 18,
            predictWalls: false,
            aggressiveX: CENTER_X + MALLET_R + 12,
            homeX: RIGHT - 124,
            clearBoost: 1.0
        },
        hard: {
            label: 'Hard',
            maxSpeed: 13.2,
            reactionFrames: 1,
            aimJitter: 4,
            predictWalls: true,
            aggressiveX: CENTER_X + MALLET_R + 3,
            homeX: RIGHT - 138,
            clearBoost: 1.15
        }
    };

    // ----- STORAGE HELPERS -----
    function safeGetStorage(key, fallback) {
        try {
            const val = localStorage.getItem(key);
            return val !== null ? val : fallback;
        } catch (e) {
            return fallback;
        }
    }

    function safeSetStorage(key, value) {
        try {
            localStorage.setItem(key, value);
        } catch (e) {
            /* ignore storage quota / private mode */
        }
    }

    // ----- THEME SYNC & PALETTE -----
    let theme = (window.CG && typeof window.CG.getTheme === 'function')
        ? window.CG.getTheme()
        : {
            bg: 'stars',
            isLight: false,
            accent: '#e4572e',
            motion: 'on',
            bg0: '#080d18',
            bg1: '#101827',
            bg2: '#172235',
            surface: '#172235',
            surface2: '#1c2a41',
            ink: '#eef3f8',
            inkMuted: '#a2afc0',
            line: '#2d405b'
        };

    function hexToRgb(hex) {
        if (typeof hex !== 'string') return { r: 228, g: 87, b: 46 };
        let h = hex.trim().replace('#', '');
        if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
        if (!/^[0-9a-f]{6}$/i.test(h)) return { r: 228, g: 87, b: 46 };
        return {
            r: parseInt(h.slice(0, 2), 16),
            g: parseInt(h.slice(2, 4), 16),
            b: parseInt(h.slice(4, 6), 16)
        };
    }

    function rgba(hex, alpha) {
        const c = hexToRgb(hex);
        return `rgba(${c.r}, ${c.g}, ${c.b}, ${alpha})`;
    }

    function shiftHex(hex, amount) {
        const c = hexToRgb(hex);
        const clampByte = (v) => Math.max(0, Math.min(255, Math.round(v)));
        const r = clampByte(c.r + amount);
        const g = clampByte(c.g + amount);
        const b = clampByte(c.b + amount);
        return `rgb(${r}, ${g}, ${b})`;
    }

    function getPalette() {
        const accent = theme.accent || '#e4572e';
        if (theme.isLight) {
            const isSepia = theme.bg === 'sepia';
            const isGrain = theme.bg === 'grain';
            return {
                isLight: true,
                frameOuter: isSepia ? '#3f3526' : (isGrain ? '#2e2920' : '#1b1d21'),
                frameInner: isSepia ? '#5b4e38' : (isGrain ? '#474032' : '#2d3138'),
                railStroke: isSepia ? '#8c7a5b' : '#3a3f49',
                railHighlight: 'rgba(255, 255, 255, 0.28)',
                iceCenter: isSepia ? '#f2ead4' : (isGrain ? '#faf6ea' : '#fcfbf8'),
                iceEdge: isSepia ? '#e1d4b4' : (isGrain ? '#eae3d0' : '#ebe8df'),
                airDot: isSepia ? 'rgba(65, 50, 28, 0.085)' : 'rgba(22, 24, 30, 0.068)',
                centerLine: rgba(accent, 0.55),
                zoneLine: 'rgba(30, 64, 130, 0.24)',
                creaseLine: rgba(accent, 0.36),
                creaseFill: rgba(accent, 0.045),
                goalPocketBg: '#16181c',
                goalNet: 'rgba(255, 255, 255, 0.16)',
                postBase: '#d4dae2',
                postStroke: '#1a1d22',
                scoreGhost: 'rgba(23, 24, 26, 0.09)',
                p1: accent,
                p1Dark: shiftHex(accent, -48),
                p1Light: shiftHex(accent, 52),
                p2: '#dc2626',
                p2Dark: '#8b1414',
                p2Light: '#f87171',
                puckFill: '#181a1f',
                puckRim: '#3a3f4a',
                puckCore: '#2a2e38',
                puckHighlight: 'rgba(255, 255, 255, 0.42)',
                puckGlow: accent,
                trailColor: 'rgba(24, 26, 31, 0.26)',
                hotTrailColor: accent,
                countdownRing: accent,
                countdownText: '#17181a',
                bannerBg: 'rgba(250, 248, 243, 0.92)',
                bannerBorder: theme.line || '#1c1d1f',
                textMain: theme.ink || '#17181a',
                textMuted: theme.inkMuted || '#67696c'
            };
        }

        const isOled = theme.bg === 'oled';
        const isSlate = theme.bg === 'slate';
        return {
            isLight: false,
            frameOuter: isOled ? '#050507' : (theme.bg0 || '#080d18'),
            frameInner: isOled ? '#121318' : (theme.bg2 || '#172235'),
            railStroke: theme.line || '#2d405b',
            railHighlight: 'rgba(255, 255, 255, 0.14)',
            iceCenter: isOled ? '#0e1118' : (isSlate ? '#272d38' : '#131d30'),
            iceEdge: isOled ? '#07090d' : (isSlate ? '#1d222b' : '#0b1220'),
            airDot: 'rgba(190, 218, 250, 0.075)',
            centerLine: rgba(accent, 0.62),
            zoneLine: 'rgba(56, 189, 248, 0.22)',
            creaseLine: 'rgba(190, 218, 250, 0.22)',
            creaseFill: 'rgba(190, 218, 250, 0.035)',
            goalPocketBg: '#04060b',
            goalNet: 'rgba(255, 255, 255, 0.14)',
            postBase: '#e2e8f0',
            postStroke: '#090d16',
            scoreGhost: 'rgba(255, 255, 255, 0.085)',
            p1: accent,
            p1Dark: shiftHex(accent, -55),
            p1Light: shiftHex(accent, 65),
            p2: '#fb7185',
            p2Dark: '#9f1239',
            p2Light: '#fda4af',
            puckFill: '#f4f7fb',
            puckRim: '#cbd5e1',
            puckCore: '#dce4ef',
            puckHighlight: 'rgba(255, 255, 255, 0.9)',
            puckGlow: '#38bdf8',
            trailColor: 'rgba(226, 238, 255, 0.28)',
            hotTrailColor: accent,
            countdownRing: accent,
            countdownText: '#f8fafc',
            bannerBg: 'rgba(9, 14, 26, 0.88)',
            bannerBorder: theme.line || '#2d405b',
            textMain: theme.ink || '#eef3f8',
            textMuted: theme.inkMuted || '#a2afc0'
        };
    }

    // ----- CANVAS & STATIC RINK CACHE -----
    let dprScaleX = 1;
    let dprScaleY = 1;
    let currentDpr = 1;

    const rinkCache = document.createElement('canvas');
    const rinkCtx = rinkCache.getContext('2d');
    let rinkCacheDirty = true;

    function buildRinkCache() {
        const w = Math.max(1, Math.round(VIRTUAL_W * currentDpr));
        const h = Math.max(1, Math.round(VIRTUAL_H * currentDpr));
        rinkCache.width = w;
        rinkCache.height = h;
        rinkCtx.save();
        rinkCtx.setTransform(currentDpr, 0, 0, currentDpr, 0, 0);

        const pal = getPalette();

        // Outer table surround
        rinkCtx.fillStyle = pal.frameOuter;
        rinkCtx.fillRect(0, 0, VIRTUAL_W, VIRTUAL_H);

        // Beveled table rim
        const frameGrad = rinkCtx.createLinearGradient(0, 0, 0, VIRTUAL_H);
        frameGrad.addColorStop(0, pal.frameInner);
        frameGrad.addColorStop(0.5, pal.frameOuter);
        frameGrad.addColorStop(1, pal.frameInner);
        rinkCtx.fillStyle = frameGrad;
        rinkCtx.beginPath();
        rinkCtx.roundRect(8, 8, VIRTUAL_W - 16, VIRTUAL_H - 16, CORNER_R + 12);
        rinkCtx.fill();

        rinkCtx.strokeStyle = pal.railHighlight;
        rinkCtx.lineWidth = 1.5;
        rinkCtx.stroke();

        // Clip to inner rounded rink for ice surface + markings
        rinkCtx.save();
        rinkCtx.beginPath();
        rinkCtx.roundRect(LEFT, TOP, RIGHT - LEFT, BOTTOM - TOP, CORNER_R);
        rinkCtx.clip();

        // Radial ice gradient
        const iceGrad = rinkCtx.createRadialGradient(
            CENTER_X, CENTER_Y, 40,
            CENTER_X, CENTER_Y, VIRTUAL_W * 0.62
        );
        iceGrad.addColorStop(0, pal.iceCenter);
        iceGrad.addColorStop(1, pal.iceEdge);
        rinkCtx.fillStyle = iceGrad;
        rinkCtx.fillRect(LEFT, TOP, RIGHT - LEFT, BOTTOM - TOP);

        // Subtle horizontal brushed sheen bands
        const sheen = rinkCtx.createLinearGradient(0, TOP, 0, BOTTOM);
        sheen.addColorStop(0, pal.isLight ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.03)');
        sheen.addColorStop(0.32, 'rgba(255,255,255,0)');
        sheen.addColorStop(0.68, 'rgba(255,255,255,0)');
        sheen.addColorStop(1, pal.isLight ? 'rgba(0,0,0,0.04)' : 'rgba(0,0,0,0.12)');
        rinkCtx.fillStyle = sheen;
        rinkCtx.fillRect(LEFT, TOP, RIGHT - LEFT, BOTTOM - TOP);

        // Air-table micro-perforation grid
        rinkCtx.fillStyle = pal.airDot;
        const step = 28;
        for (let gx = LEFT + 24; gx < RIGHT - 16; gx += step) {
            for (let gy = TOP + 22; gy < BOTTOM - 16; gy += step) {
                rinkCtx.beginPath();
                rinkCtx.arc(gx, gy, 1.3, 0, Math.PI * 2);
                rinkCtx.fill();
            }
        }

        // Blue / muted zone lines
        rinkCtx.strokeStyle = pal.zoneLine;
        rinkCtx.lineWidth = 3;
        const leftZoneX = LEFT + (RIGHT - LEFT) * 0.28;
        const rightZoneX = RIGHT - (RIGHT - LEFT) * 0.28;
        rinkCtx.beginPath();
        rinkCtx.moveTo(leftZoneX, TOP);
        rinkCtx.lineTo(leftZoneX, BOTTOM);
        rinkCtx.moveTo(rightZoneX, TOP);
        rinkCtx.lineTo(rightZoneX, BOTTOM);
        rinkCtx.stroke();

        // Corner face-off rings (decorative rink authenticity)
        const foSpots = [
            { x: LEFT + 185,  y: TOP + 125 },
            { x: LEFT + 185,  y: BOTTOM - 125 },
            { x: RIGHT - 185, y: TOP + 125 },
            { x: RIGHT - 185, y: BOTTOM - 125 }
        ];
        rinkCtx.strokeStyle = pal.zoneLine;
        rinkCtx.lineWidth = 1.6;
        for (let i = 0; i < foSpots.length; i++) {
            const sp = foSpots[i];
            rinkCtx.beginPath();
            rinkCtx.arc(sp.x, sp.y, 42, 0, Math.PI * 2);
            rinkCtx.stroke();
            rinkCtx.fillStyle = pal.zoneLine;
            rinkCtx.beginPath();
            rinkCtx.arc(sp.x, sp.y, 3.5, 0, Math.PI * 2);
            rinkCtx.fill();
        }

        // Semicircular goal creases
        const drawCrease = (gx, startAng, endAng, teamColor) => {
            rinkCtx.fillStyle = rgba(teamColor, pal.isLight ? 0.08 : 0.09);
            rinkCtx.beginPath();
            rinkCtx.arc(gx, CENTER_Y, GOAL_HALF_H + 8, startAng, endAng);
            rinkCtx.closePath();
            rinkCtx.fill();

            rinkCtx.strokeStyle = rgba(teamColor, pal.isLight ? 0.42 : 0.45);
            rinkCtx.lineWidth = 2.5;
            rinkCtx.beginPath();
            rinkCtx.arc(gx, CENTER_Y, GOAL_HALF_H + 8, startAng, endAng);
            rinkCtx.stroke();

            // Inner crease arc
            rinkCtx.strokeStyle = rgba(teamColor, 0.22);
            rinkCtx.lineWidth = 1.5;
            rinkCtx.beginPath();
            rinkCtx.arc(gx, CENTER_Y, GOAL_HALF_H - 28, startAng, endAng);
            rinkCtx.stroke();
        };
        drawCrease(LEFT, -Math.PI / 2, Math.PI / 2, pal.p1);
        drawCrease(RIGHT, Math.PI / 2, (Math.PI * 3) / 2, pal.p2);

        // Center divider line
        rinkCtx.strokeStyle = pal.centerLine;
        rinkCtx.lineWidth = 4;
        rinkCtx.beginPath();
        rinkCtx.moveTo(CENTER_X, TOP);
        rinkCtx.lineTo(CENTER_X, BOTTOM);
        rinkCtx.stroke();

        // Center face-off circle + inner ring + center dot
        rinkCtx.fillStyle = pal.iceCenter;
        rinkCtx.beginPath();
        rinkCtx.arc(CENTER_X, CENTER_Y, 68, 0, Math.PI * 2);
        rinkCtx.fill();

        rinkCtx.strokeStyle = pal.centerLine;
        rinkCtx.lineWidth = 3;
        rinkCtx.beginPath();
        rinkCtx.arc(CENTER_X, CENTER_Y, 68, 0, Math.PI * 2);
        rinkCtx.stroke();

        rinkCtx.strokeStyle = rgba(theme.accent || '#e4572e', 0.24);
        rinkCtx.lineWidth = 1.5;
        rinkCtx.beginPath();
        rinkCtx.arc(CENTER_X, CENTER_Y, 52, 0, Math.PI * 2);
        rinkCtx.stroke();

        rinkCtx.fillStyle = pal.centerLine;
        rinkCtx.beginPath();
        rinkCtx.arc(CENTER_X, CENTER_Y, 7, 0, Math.PI * 2);
        rinkCtx.fill();

        // Inner rim drop shadow for depth
        rinkCtx.strokeStyle = pal.isLight ? 'rgba(0, 0, 0, 0.14)' : 'rgba(0, 0, 0, 0.48)';
        rinkCtx.lineWidth = 10;
        rinkCtx.beginPath();
        rinkCtx.roundRect(LEFT, TOP, RIGHT - LEFT, BOTTOM - TOP, CORNER_R);
        rinkCtx.stroke();

        rinkCtx.restore(); // end inner rink clip

        // Crisp inner rail border (drawn around the full rink, then goal cutouts painted over dynamically)
        rinkCtx.strokeStyle = pal.railStroke;
        rinkCtx.lineWidth = 4.5;
        rinkCtx.beginPath();
        rinkCtx.roundRect(LEFT, TOP, RIGHT - LEFT, BOTTOM - TOP, CORNER_R);
        rinkCtx.stroke();

        rinkCtx.strokeStyle = pal.railHighlight;
        rinkCtx.lineWidth = 1.2;
        rinkCtx.beginPath();
        rinkCtx.roundRect(LEFT - 2.5, TOP - 2.5, (RIGHT - LEFT) + 5, (BOTTOM - TOP) + 5, CORNER_R + 2);
        rinkCtx.stroke();

        rinkCtx.restore();
        rinkCacheDirty = false;
    }

    function resize() {
        const rect = wrapper ? wrapper.getBoundingClientRect() : canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.max(1, Math.round(rect.width * dpr));
        const h = Math.max(1, Math.round(rect.height * dpr));
        if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
        }
        dprScaleX = w / VIRTUAL_W;
        dprScaleY = h / VIRTUAL_H;
        const nextDpr = Math.min(2, Math.max(1, dprScaleX));
        if (Math.abs(nextDpr - currentDpr) > 0.05 || rinkCacheDirty) {
            currentDpr = nextDpr;
            rinkCacheDirty = true;
        }
    }

    if (window.CG && typeof window.CG.onThemeChange === 'function') {
        window.CG.onThemeChange((nextTheme) => {
            theme = nextTheme;
            rinkCacheDirty = true;
        });
    }

    // ----- PROCEDURAL WEB AUDIO SFX -----
    let fallbackAudioCtx = null;
    let localNoiseBuf = null;
    const sfxCooldowns = {};

    function isAudioMuted() {
        if (window.CG && typeof window.CG.isMuted === 'function') {
            return Boolean(window.CG.isMuted());
        }
        return safeGetStorage('sfx_muted', '0') === '1';
    }

    function getAudioVolume() {
        if (window.CG && typeof window.CG.getVolume === 'function') {
            const v = Number(window.CG.getVolume());
            return isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.7;
        }
        const raw = parseFloat(safeGetStorage('cg_volume', '0.7'));
        return isFinite(raw) ? Math.max(0, Math.min(1, raw)) : 0.7;
    }

    function canPlayCue(name, cooldownMs) {
        const now = performance.now();
        if (sfxCooldowns[name] && (now - sfxCooldowns[name]) < cooldownMs) return false;
        sfxCooldowns[name] = now;
        return true;
    }

    function getAudioTarget() {
        if (isAudioMuted() || getAudioVolume() <= 0) return null;
        if (window.CG && window.CG.audio && typeof window.CG.audio.getContext === 'function') {
            const ac = window.CG.audio.getContext();
            const bus = typeof window.CG.audio.getBus === 'function' ? window.CG.audio.getBus() : null;
            if (ac && bus) {
                return { ac, dest: bus, scale: 1 };
            }
        }
        try {
            if (!fallbackAudioCtx) {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (AC) fallbackAudioCtx = new AC();
            }
            if (!fallbackAudioCtx) return null;
            if (fallbackAudioCtx.state === 'suspended') {
                fallbackAudioCtx.resume().catch(() => {});
            }
            return { ac: fallbackAudioCtx, dest: fallbackAudioCtx.destination, scale: getAudioVolume() * 0.36 };
        } catch (e) {
            return null;
        }
    }

    function getSharedNoiseBuffer(ac) {
        if (localNoiseBuf && localNoiseBuf.sampleRate === ac.sampleRate) return localNoiseBuf;
        try {
            const len = Math.floor(ac.sampleRate * 0.5);
            const buf = ac.createBuffer(1, len, ac.sampleRate);
            const data = buf.getChannelData(0);
            for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
            localNoiseBuf = buf;
            return buf;
        } catch (e) {
            return null;
        }
    }

    function playClack(intensity) {
        if (!canPlayCue('clack', 32)) return;
        const target = getAudioTarget();
        if (!target) return;
        const { ac, dest, scale } = target;
        const amt = Math.max(0.18, Math.min(1, intensity || 0.5));
        const t0 = ac.currentTime;

        try {
            // Acrylic mallet-puck body tone (snappy downward pitch sweep)
            const osc = ac.createOscillator();
            const gain = ac.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(480 + amt * 290, t0);
            osc.frequency.exponentialRampToValueAtTime(160 + amt * 45, t0 + 0.052);

            const bodyPeak = (0.09 + amt * 0.14) * scale;
            gain.gain.setValueAtTime(0.0001, t0);
            gain.gain.linearRampToValueAtTime(bodyPeak, t0 + 0.003);
            gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.058);

            osc.connect(gain);
            gain.connect(dest);
            osc.start(t0);
            osc.stop(t0 + 0.068);

            // Crisp bandpass impact click
            const buf = getSharedNoiseBuffer(ac);
            if (buf) {
                const src = ac.createBufferSource();
                src.buffer = buf;
                const bp = ac.createBiquadFilter();
                bp.type = 'bandpass';
                bp.frequency.setValueAtTime(2100 + amt * 1500, t0);
                bp.Q.setValueAtTime(2.6, t0);

                const ng = ac.createGain();
                const clickPeak = (0.07 + amt * 0.14) * scale;
                ng.gain.setValueAtTime(0.0001, t0);
                ng.gain.linearRampToValueAtTime(clickPeak, t0 + 0.002);
                ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.028);

                src.connect(bp);
                bp.connect(ng);
                ng.connect(dest);
                src.start(t0);
                src.stop(t0 + 0.036);
            }
        } catch (e) { /* ignore */ }
    }

    function playRim(intensity) {
        if (!canPlayCue('rim', 36)) return;
        const target = getAudioTarget();
        if (!target) return;
        const { ac, dest, scale } = target;
        const amt = Math.max(0.15, Math.min(1, intensity || 0.45));
        const t0 = ac.currentTime;

        try {
            const osc = ac.createOscillator();
            const gain = ac.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(840 + amt * 320, t0);
            osc.frequency.exponentialRampToValueAtTime(340, t0 + 0.038);

            gain.gain.setValueAtTime(0.0001, t0);
            gain.gain.linearRampToValueAtTime((0.06 + amt * 0.09) * scale, t0 + 0.002);
            gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.044);

            osc.connect(gain);
            gain.connect(dest);
            osc.start(t0);
            osc.stop(t0 + 0.052);

            const buf = getSharedNoiseBuffer(ac);
            if (buf) {
                const src = ac.createBufferSource();
                src.buffer = buf;
                const bp = ac.createBiquadFilter();
                bp.type = 'bandpass';
                bp.frequency.setValueAtTime(3100, t0);
                bp.Q.setValueAtTime(3.2, t0);

                const ng = ac.createGain();
                ng.gain.setValueAtTime(0.0001, t0);
                ng.gain.linearRampToValueAtTime((0.04 + amt * 0.07) * scale, t0 + 0.002);
                ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.02);

                src.connect(bp);
                bp.connect(ng);
                ng.connect(dest);
                src.start(t0);
                src.stop(t0 + 0.028);
            }
        } catch (e) { /* ignore */ }
    }

    function playPost() {
        if (!canPlayCue('post', 48)) return;
        const target = getAudioTarget();
        if (!target) return;
        const { ac, dest, scale } = target;
        const t0 = ac.currentTime;

        try {
            const freqs = [1480, 2235];
            for (let i = 0; i < freqs.length; i++) {
                const osc = ac.createOscillator();
                const g = ac.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freqs[i], t0);

                const peak = (i === 0 ? 0.13 : 0.075) * scale;
                const dur = i === 0 ? 0.21 : 0.14;
                g.gain.setValueAtTime(0.0001, t0);
                g.gain.linearRampToValueAtTime(peak, t0 + 0.003);
                g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

                osc.connect(g);
                g.connect(dest);
                osc.start(t0);
                osc.stop(t0 + dur + 0.02);
            }
        } catch (e) { /* ignore */ }
    }

    function playGoalHorn() {
        if (!canPlayCue('goalHorn', 150)) return;
        const target = getAudioTarget();
        if (!target) return;
        const { ac, dest, scale } = target;
        const t0 = ac.currentTime;

        try {
            const lp = ac.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.setValueAtTime(980, t0);
            lp.frequency.exponentialRampToValueAtTime(490, t0 + 0.68);
            lp.Q.setValueAtTime(2.2, t0);

            const masterG = ac.createGain();
            masterG.gain.setValueAtTime(0.0001, t0);
            masterG.gain.linearRampToValueAtTime(0.16 * scale, t0 + 0.03);
            masterG.gain.setValueAtTime(0.15 * scale, t0 + 0.42);
            masterG.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.72);

            lp.connect(masterG);
            masterG.connect(dest);

            const voices = [
                { freq: 146.83, type: 'sawtooth', vol: 0.45 },
                { freq: 148.40, type: 'sawtooth', vol: 0.45 },
                { freq: 220.00, type: 'triangle', vol: 0.35 }
            ];
            for (let i = 0; i < voices.length; i++) {
                const v = voices[i];
                const osc = ac.createOscillator();
                const vg = ac.createGain();
                osc.type = v.type;
                osc.frequency.setValueAtTime(v.freq, t0);
                vg.gain.setValueAtTime(v.vol, t0);
                osc.connect(vg);
                vg.connect(lp);
                osc.start(t0);
                osc.stop(t0 + 0.76);
            }

            // Subtle arena air-burst behind the horn
            const buf = getSharedNoiseBuffer(ac);
            if (buf) {
                const src = ac.createBufferSource();
                src.buffer = buf;
                const bp = ac.createBiquadFilter();
                bp.type = 'bandpass';
                bp.frequency.setValueAtTime(1100, t0);
                bp.Q.setValueAtTime(1.1, t0);
                const ng = ac.createGain();
                ng.gain.setValueAtTime(0.0001, t0);
                ng.gain.linearRampToValueAtTime(0.055 * scale, t0 + 0.025);
                ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.46);

                src.connect(bp);
                bp.connect(ng);
                ng.connect(dest);
                src.start(t0);
                src.stop(t0 + 0.5);
            }
        } catch (e) { /* ignore */ }
    }

    function playCountdown(final) {
        if (!canPlayCue('cd', 60)) return;
        const target = getAudioTarget();
        if (!target) return;
        const { ac, dest, scale } = target;
        const t0 = ac.currentTime;

        try {
            const osc = ac.createOscillator();
            const g = ac.createGain();
            osc.type = final ? 'triangle' : 'sine';
            const baseFreq = final ? 880 : 493.88;
            osc.frequency.setValueAtTime(baseFreq, t0);
            if (final) {
                osc.frequency.exponentialRampToValueAtTime(1046.5, t0 + 0.08);
            }
            const dur = final ? 0.16 : 0.095;
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.linearRampToValueAtTime((final ? 0.14 : 0.10) * scale, t0 + 0.005);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

            osc.connect(g);
            g.connect(dest);
            osc.start(t0);
            osc.stop(t0 + dur + 0.02);
        } catch (e) { /* ignore */ }
    }

    function playUiSfx(cue) {
        if (window.CG && typeof window.CG.sfx === 'function') {
            window.CG.sfx(cue);
        }
    }

    // ----- GAME CONFIG & STATE -----
    let gameMode = 'ai';           // 'ai' | 'pvp'
    let aiDifficulty = 'medium';   // 'easy' | 'medium' | 'hard'
    let WINNING_SCORE = parseInt(scoreLimitSelect ? scoreLimitSelect.value : '7', 10) || 7;
    let totalWins = Math.max(0, parseInt(safeGetStorage('airhockey_wins', '0'), 10) || 0);

    // Match states: 'menu' | 'countdown' | 'playing' | 'goal' | 'gameover'
    let matchState = 'menu';
    let paused = false;
    let helpOpen = false;

    let countdownFrames = 0;
    let lastCountdownStep = 0;
    let goBannerFrames = 0;
    let goalPauseFrames = 0;
    let nextFaceOffSide = 0; // 0 = center, 1 = left (P1 conceded), 2 = right (P2 conceded)

    let totalHits = 0;
    let maxPuckSpeed = 0;
    let stuckTimer = 0;
    let shakePower = 0;
    let goalFlash = { active: false, scorer: 1, timer: 0, maxTimer: 55, text: '' };
    let goalGlow = { left: 0, right: 0 };

    const p1 = {
        x: P1_HOME.x,
        y: P1_HOME.y,
        vx: 0,
        vy: 0,
        kbVx: 0,
        kbVy: 0,
        score: 0,
        hitCooldown: 0
    };

    const p2 = {
        x: P2_HOME.x,
        y: P2_HOME.y,
        vx: 0,
        vy: 0,
        kbVx: 0,
        kbVy: 0,
        score: 0,
        hitCooldown: 0
    };

    const puck = {
        x: CENTER_X,
        y: CENTER_Y,
        vx: 0,
        vy: 0,
        trail: []
    };

    // AI internal memory
    const aiState = {
        tick: 0,
        targetX: P2_HOME.x,
        targetY: P2_HOME.y,
        jitterY: 0
    };

    // Particles & expanding shockwave rings
    let particles = [];
    let rings = [];

    // Input state
    const keys = {};
    let mouseActive = false;
    const mousePos = { x: P1_HOME.x, y: P1_HOME.y };
    let lastMouseClient = { x: -1, y: -1 };
    const touchBindings = new Map(); // identifier -> { side: 1|2, x, y }

    // Multiplayer state
    const mp = {
        frameTick: 0,
        remoteP2X: P2_HOME.x,
        remoteP2Y: P2_HOME.y,
        remoteP1TargetX: P1_HOME.x,
        remoteP1TargetY: P1_HOME.y,
        remotePuckTargetX: CENTER_X,
        remotePuckTargetY: CENTER_Y,
        hasSnap: false
    };

    function isOnlineActive() {
        return Boolean(window.CGMP && typeof CGMP.isActive === 'function' && CGMP.isActive());
    }

    function isOnlineHost() {
        return isOnlineActive() && CGMP.isHost();
    }

    function isOnlineGuest() {
        return isOnlineActive() && !CGMP.isHost();
    }

    function speedToKmh(spd) {
        return Math.round(spd * 6.5);
    }

    function getModeLabel() {
        if (isOnlineActive()) return 'Online 1v1 Rink';
        if (gameMode === 'pvp') return '2P Local';
        return `1P vs AI · ${AI_PROFILES[aiDifficulty].label}`;
    }

    function getP1Name() {
        if (isOnlineActive()) {
            const pl = CGMP.getPlayers();
            return CGMP.isHost()
                ? (pl.local ? pl.local.name : 'Host')
                : (pl.peer ? pl.peer.name : 'Host');
        }
        return 'P1';
    }

    function getP2Name() {
        if (isOnlineActive()) {
            const pl = CGMP.getPlayers();
            return CGMP.isHost()
                ? (pl.peer ? pl.peer.name : 'Guest')
                : (pl.local ? pl.local.name : 'Guest');
        }
        return gameMode === 'pvp' ? 'P2' : 'AI';
    }

    // ----- GEOMETRY & CLAMPING HELPERS -----
    function clampMalletToHalf(x, y, side) {
        const minX = side === 1 ? LEFT + MALLET_R : CENTER_X + MALLET_R;
        const maxX = side === 1 ? CENTER_X - MALLET_R : RIGHT - MALLET_R;
        const minY = TOP + MALLET_R;
        const maxY = BOTTOM - MALLET_R;

        let cx = Math.max(minX, Math.min(maxX, x));
        let cy = Math.max(minY, Math.min(maxY, y));

        // Respect rounded corners on outer edge of each half
        const maxCornerDist = CORNER_R - MALLET_R;
        if (side === 1) {
            if (cx < LEFT + CORNER_R && cy < TOP + CORNER_R) {
                const ax = LEFT + CORNER_R;
                const ay = TOP + CORNER_R;
                const d = Math.hypot(cx - ax, cy - ay);
                if (d > maxCornerDist && d > 0.0001) {
                    cx = ax + ((cx - ax) / d) * maxCornerDist;
                    cy = ay + ((cy - ay) / d) * maxCornerDist;
                }
            } else if (cx < LEFT + CORNER_R && cy > BOTTOM - CORNER_R) {
                const ax = LEFT + CORNER_R;
                const ay = BOTTOM - CORNER_R;
                const d = Math.hypot(cx - ax, cy - ay);
                if (d > maxCornerDist && d > 0.0001) {
                    cx = ax + ((cx - ax) / d) * maxCornerDist;
                    cy = ay + ((cy - ay) / d) * maxCornerDist;
                }
            }
        } else {
            if (cx > RIGHT - CORNER_R && cy < TOP + CORNER_R) {
                const ax = RIGHT - CORNER_R;
                const ay = TOP + CORNER_R;
                const d = Math.hypot(cx - ax, cy - ay);
                if (d > maxCornerDist && d > 0.0001) {
                    cx = ax + ((cx - ax) / d) * maxCornerDist;
                    cy = ay + ((cy - ay) / d) * maxCornerDist;
                }
            } else if (cx > RIGHT - CORNER_R && cy > BOTTOM - CORNER_R) {
                const ax = RIGHT - CORNER_R;
                const ay = BOTTOM - CORNER_R;
                const d = Math.hypot(cx - ax, cy - ay);
                if (d > maxCornerDist && d > 0.0001) {
                    cx = ax + ((cx - ax) / d) * maxCornerDist;
                    cy = ay + ((cy - ay) / d) * maxCornerDist;
                }
            }
        }

        // During countdown, keep mallets from sitting directly on top of the face-off puck
        if (matchState === 'countdown') {
            const dx = cx - puck.x;
            const dy = cy - puck.y;
            const d = Math.hypot(dx, dy);
            const clearance = MALLET_R + PUCK_R + 8;
            if (d < clearance) {
                const nx = d > 0.001 ? dx / d : (side === 1 ? -1 : 1);
                const ny = d > 0.001 ? dy / d : 0;
                cx = Math.max(minX, Math.min(maxX, puck.x + nx * clearance));
                cy = Math.max(minY, Math.min(maxY, puck.y + ny * clearance));
            }
        }

        return { x: cx, y: cy };
    }

    function capMalletStep(m, targetX, targetY, maxSpd, side) {
        const clamped = clampMalletToHalf(targetX, targetY, side);
        const dx = clamped.x - m.x;
        const dy = clamped.y - m.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= maxSpd) {
            return clamped;
        }
        const scale = maxSpd / dist;
        return clampMalletToHalf(m.x + dx * scale, m.y + dy * scale, side);
    }

    // ----- VISUAL FX HELPERS -----
    function emitSparks(x, y, color, count, speedScale) {
        if (theme.motion !== 'on') return;
        const mult = speedScale || 1;
        for (let i = 0; i < count; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = (1.5 + Math.random() * 5.2) * mult;
            const life = 16 + Math.random() * 18;
            particles.push({
                x,
                y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                life,
                maxLife: life,
                size: 2.2 + Math.random() * 3.0,
                color
            });
        }
    }

    function emitAirJet(x, y, dirX, dirY) {
        if (theme.motion !== 'on') return;
        const baseAng = Math.atan2(dirY, dirX);
        for (let i = 0; i < 14; i++) {
            const ang = baseAng + (Math.random() - 0.5) * 0.9;
            const spd = 2.0 + Math.random() * 4.2;
            const life = 16 + Math.random() * 12;
            particles.push({
                x,
                y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                life,
                maxLife: life,
                size: 2.6 + Math.random() * 2.8,
                color: theme.isLight ? '#0ea5e9' : '#7dd3fc'
            });
        }
    }

    function addRing(x, y, maxR, color, lineWidth) {
        if (theme.motion !== 'on') return;
        rings.push({
            x,
            y,
            r: 8,
            maxR: maxR || 90,
            color,
            lineWidth: lineWidth || 3,
            alpha: 0.95
        });
    }

    function triggerGoalEffects(scorer, gx, gy) {
        const pal = getPalette();
        const teamColor = scorer === 1 ? pal.p1 : pal.p2;
        const scorerLabel = scorer === 1 ? getP1Name() : getP2Name();

        goalFlash.active = true;
        goalFlash.scorer = scorer;
        goalFlash.timer = 56;
        goalFlash.maxTimer = 56;
        goalFlash.text = `${scorerLabel.toUpperCase()} SCORES!`;

        if (scorer === 1) goalGlow.right = 1.0;
        else goalGlow.left = 1.0;

        if (theme.motion === 'on') {
            shakePower = 14;
            emitSparks(gx, gy, teamColor, 36, 1.45);
            emitSparks(gx, gy, '#ffffff', 16, 1.1);
            addRing(gx, gy, 150, teamColor, 4.5);
            addRing(gx, gy, 100, '#ffffff', 2.5);
        }
        playGoalHorn();
    }

    function sendOnlineFx(payload) {
        if (isOnlineHost()) {
            CGMP.send('fx', payload);
        }
    }

    // ----- HUD & OVERLAY SYNC -----
    let pauseBtnEl = null;
    let helpBtnEl = null;

    function syncCursorClass() {
        if (!wrapper) return;
        const live = (matchState === 'playing' || matchState === 'countdown' || matchState === 'goal')
            && !paused
            && !helpOpen
            && !(startOverlay && startOverlay.classList.contains('active'))
            && !(gameOverOverlay && gameOverOverlay.classList.contains('active'));
        wrapper.classList.toggle('is-playing', live);
    }

    function syncModeButtons() {
        modeBtns.forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.mode === gameMode);
        });
        startModeBtns.forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.mode === gameMode);
        });
        diffBtns.forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.diff === aiDifficulty);
        });
        startDiffBtns.forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.diff === aiDifficulty);
        });
        if (aiDiffBox) {
            aiDiffBox.style.display = (gameMode === 'ai' && !isOnlineActive()) ? 'inline-flex' : 'none';
        }
        if (startDiffGroup) {
            startDiffGroup.hidden = gameMode !== 'ai';
        }
        if (scoreLimitSelect) {
            scoreLimitSelect.value = String(WINNING_SCORE);
        }
        if (startSubEl) {
            startSubEl.textContent = `High-speed rink duel · First to ${WINNING_SCORE} wins`;
        }
    }

    function syncHud() {
        const kmh = speedToKmh(maxPuckSpeed);
        if (p1NameLabel) p1NameLabel.textContent = getP1Name().slice(0, 10);
        if (p2NameLabel) p2NameLabel.textContent = getP2Name().slice(0, 10);
        if (p1ScoreDisplay) p1ScoreDisplay.textContent = String(p1.score);
        if (p2ScoreDisplay) p2ScoreDisplay.textContent = String(p2.score);
        if (winsDisplay) winsDisplay.textContent = String(totalWins);
        if (startWinsDisplay) startWinsDisplay.textContent = String(totalWins);

        if (pauseModeLabel) pauseModeLabel.textContent = getModeLabel();
        if (pauseScoreEl) pauseScoreEl.textContent = `${p1.score} - ${p2.score}`;
        if (pauseTargetEl) pauseTargetEl.textContent = `First to ${WINNING_SCORE}`;
        if (pauseWinsEl) pauseWinsEl.textContent = String(totalWins);
        if (pauseTopSpeedEl) pauseTopSpeedEl.textContent = `${kmh} km/h`;

        if (finalScoreEl) finalScoreEl.textContent = `${p1.score} - ${p2.score}`;
        if (finalWinsEl) finalWinsEl.textContent = String(totalWins);
        if (finalTopSpeedEl) finalTopSpeedEl.textContent = `${kmh} km/h`;
        if (finalHitsEl) finalHitsEl.textContent = String(totalHits);

        syncCursorClass();
    }

    function incrementCareerWins() {
        totalWins++;
        safeSetStorage('airhockey_wins', String(totalWins));
        syncHud();
    }

    function syncPauseUI() {
        if (pauseOverlay) pauseOverlay.classList.toggle('active', paused);
        if (pauseBtnEl) pauseBtnEl.classList.toggle('active', paused);
        syncHud();
    }

    function setPaused(next) {
        if (matchState === 'menu' || matchState === 'gameover') return;
        if (isOnlineActive()) return;
        paused = Boolean(next);
        syncPauseUI();
        playUiSfx(paused ? 'open' : 'close');
    }

    function togglePause() {
        if (helpOpen) {
            setHelpOpen(false);
            return;
        }
        if (matchState === 'menu' || matchState === 'gameover') return;
        if (isOnlineActive()) {
            if (window.CG && typeof window.CG.toast === 'function') {
                window.CG.toast('Cannot pause live online match');
            }
            return;
        }
        setPaused(!paused);
    }

    function setHelpOpen(next) {
        helpOpen = Boolean(next);
        if (helpOverlay) helpOverlay.classList.toggle('active', helpOpen);
        if (helpBtnEl) helpBtnEl.classList.toggle('active', helpOpen);
        if (helpOpen && !isOnlineActive() && !paused && matchState !== 'menu' && matchState !== 'gameover') {
            paused = true;
            syncPauseUI();
        } else {
            syncCursorClass();
        }
        playUiSfx(helpOpen ? 'open' : 'close');
    }

    // Mount top-right shell actions (Pause + Help)
    if (window.CG && typeof window.CG.mountActions === 'function') {
        window.CG.mountActions({
            extraButtons: [
                {
                    id: 'pauseBtn',
                    title: 'Pause (P)',
                    ariaLabel: 'Pause game',
                    iconHtml: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>',
                    onClick: togglePause
                },
                {
                    id: 'helpBtn',
                    title: 'How to Play',
                    ariaLabel: 'How to Play',
                    iconHtml: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>',
                    onClick: () => setHelpOpen(!helpOpen)
                }
            ]
        });
        pauseBtnEl = document.getElementById('pauseBtn');
        helpBtnEl = document.getElementById('helpBtn');
    }

    // ----- MATCH LIFECYCLE -----
    function placeFaceOff(side) {
        p1.x = P1_HOME.x;
        p1.y = P1_HOME.y;
        p1.vx = 0;
        p1.vy = 0;
        p1.kbVx = 0;
        p1.kbVy = 0;
        p1.hitCooldown = 0;

        p2.x = P2_HOME.x;
        p2.y = P2_HOME.y;
        p2.vx = 0;
        p2.vy = 0;
        p2.kbVx = 0;
        p2.kbVy = 0;
        p2.hitCooldown = 0;

        aiState.targetX = P2_HOME.x;
        aiState.targetY = P2_HOME.y;
        aiState.tick = 0;

        puck.vx = 0;
        puck.vy = 0;
        puck.trail = [];
        stuckTimer = 0;

        if (side === 1) {
            puck.x = CENTER_X - 125;
            puck.y = CENTER_Y;
        } else if (side === 2) {
            puck.x = CENTER_X + 125;
            puck.y = CENTER_Y;
        } else {
            puck.x = CENTER_X;
            puck.y = CENTER_Y;
        }

        // Sync mouse anchor softly so mallet doesn't jerk if mouse is off-table
        if (!mouseActive) {
            mousePos.x = isOnlineGuest() ? P2_HOME.x : P1_HOME.x;
            mousePos.y = CENTER_Y;
        }
    }

    function beginFaceOffCountdown(side) {
        placeFaceOff(side);
        matchState = 'countdown';
        countdownFrames = COUNTDOWN_TOTAL_FRAMES;
        lastCountdownStep = 4;
        goBannerFrames = 0;
        syncCursorClass();
    }

    function startMatch() {
        paused = false;
        p1.score = 0;
        p2.score = 0;
        totalHits = 0;
        maxPuckSpeed = 0;
        particles = [];
        rings = [];
        shakePower = 0;
        goalFlash.active = false;
        goalGlow.left = 0;
        goalGlow.right = 0;
        nextFaceOffSide = 0;
        touchBindings.clear();

        if (startOverlay) startOverlay.classList.remove('active');
        if (pauseOverlay) pauseOverlay.classList.remove('active');
        if (gameOverOverlay) gameOverOverlay.classList.remove('active');
        if (pauseBtnEl) pauseBtnEl.classList.remove('active');

        beginFaceOffCountdown(0);
        syncModeButtons();
        syncHud();
    }

    function returnToMenu() {
        paused = false;
        matchState = 'menu';
        p1.score = 0;
        p2.score = 0;
        totalHits = 0;
        maxPuckSpeed = 0;
        particles = [];
        rings = [];
        goalFlash.active = false;
        placeFaceOff(0);
        if (pauseOverlay) pauseOverlay.classList.remove('active');
        if (gameOverOverlay) gameOverOverlay.classList.remove('active');
        if (startOverlay) startOverlay.classList.add('active');
        if (pauseBtnEl) pauseBtnEl.classList.remove('active');
        syncModeButtons();
        syncHud();
    }

    function finishLocalMatch(winnerSide) {
        if (matchState === 'gameover') return;
        matchState = 'gameover';
        paused = false;

        if (gameMode === 'ai') {
            if (winnerSide === 1) {
                incrementCareerWins();
                if (winnerTitle) winnerTitle.textContent = 'You Win!';
                if (winnerSub) winnerSub.textContent = `Defeated ${AI_PROFILES[aiDifficulty].label} AI on the ice`;
                playUiSfx('win');
            } else {
                if (winnerTitle) winnerTitle.textContent = 'AI Wins!';
                if (winnerSub) winnerSub.textContent = `${AI_PROFILES[aiDifficulty].label} AI took the match — rematch?`;
                playUiSfx('fail');
            }
        } else {
            if (winnerTitle) winnerTitle.textContent = winnerSide === 1 ? 'Player 1 Wins!' : 'Player 2 Wins!';
            if (winnerSub) winnerSub.textContent = '2P Local rink victory!';
            playUiSfx('win');
        }

        syncHud();
        if (gameOverOverlay) gameOverOverlay.classList.add('active');
    }

    function finishOnlineMatch(hostWon, s1, s2, topSpdKmh, hits) {
        if (matchState === 'gameover') return;
        matchState = 'gameover';
        paused = false;
        p1.score = s1;
        p2.score = s2;
        totalHits = hits;

        const players = CGMP.getPlayers();
        const localWon = CGMP.isHost() ? hostWon : !hostWon;
        if (localWon) {
            incrementCareerWins();
        }
        syncHud();

        const localName = players.local ? players.local.name : 'You';
        const peerName = players.peer ? players.peer.name : 'Opponent';
        const localScore = CGMP.isHost() ? s1 : s2;
        const peerScore = CGMP.isHost() ? s2 : s1;

        CGMP.showResult({
            outcome: localWon ? 'win' : 'loss',
            title: localWon ? 'Rink Victory!' : `${peerName} Wins!`,
            subtitle: `Top puck speed: ${topSpdKmh} km/h · ${hits} hits`,
            stats: [
                { label: localName, value: localScore },
                { label: peerName, value: peerScore },
                { label: 'Top Speed', value: `${topSpdKmh} km/h` },
                { label: 'Hits', value: hits }
            ]
        });
    }

    // ----- AI OPPONENT (EASY / MEDIUM / HARD + ANTI-OWN-GOAL) -----
    function predictPuckYAtX(targetX, withWallBank) {
        if (puck.vx <= 0.15) return puck.y;
        const dist = targetX - puck.x;
        if (dist <= 0) return puck.y;
        const frames = Math.min(85, dist / puck.vx);
        let simY = puck.y + puck.vy * frames;

        const minY = TOP + PUCK_R;
        const maxY = BOTTOM - PUCK_R;

        if (!withWallBank) {
            return Math.max(minY, Math.min(maxY, simY));
        }

        // Reflect cleanly across top/bottom walls (up to 2 banks)
        for (let b = 0; b < 2; b++) {
            if (simY < minY) {
                simY = minY + (minY - simY) * WALL_RESTITUTION;
            } else if (simY > maxY) {
                simY = maxY - (simY - maxY) * WALL_RESTITUTION;
            } else {
                break;
            }
        }
        return Math.max(minY, Math.min(maxY, simY));
    }

    function computeAiTarget() {
        const prof = AI_PROFILES[aiDifficulty] || AI_PROFILES.medium;
        aiState.tick++;

        // Refresh aim jitter periodically so easy/medium feel human
        if (aiState.tick % 24 === 0) {
            aiState.jitterY = (Math.random() - 0.5) * 2 * prof.aimJitter;
        }

        if (matchState === 'countdown') {
            return { x: P2_HOME.x, y: CENTER_Y };
        }

        // Anti-Own-Goal Rule:
        // Whenever the puck is behind or beside the AI mallet (puck.x > p2.x - 10),
        // route around the puck vertically BEFORE getting behind it so AI never slams it into its own net!
        if (puck.x > p2.x - 10 && puck.x > CENTER_X - 10) {
            const clearance = MALLET_R + PUCK_R + 22;
            const spaceAbove = puck.y - (TOP + MALLET_R + 10);
            const spaceBelow = (BOTTOM - MALLET_R - 10) - puck.y;
            let detourY;
            if (Math.abs(p2.y - puck.y) < clearance * 0.85) {
                // Pick the side with more room (or stay on current side if room permits)
                if (spaceAbove > spaceBelow) {
                    detourY = Math.max(TOP + MALLET_R + 6, puck.y - clearance);
                } else {
                    detourY = Math.min(BOTTOM - MALLET_R - 6, puck.y + clearance);
                }
                // Slide around Y first while backing carefully toward own goal line
                const detourX = Math.min(RIGHT - MALLET_R - 8, Math.max(puck.x + 28, p2.x + 10));
                return { x: detourX, y: detourY };
            }
            // Once vertically clear, move behind the puck toward goal line so we can push it forward
            const behindX = Math.min(RIGHT - MALLET_R - 6, puck.x + MALLET_R + PUCK_R * 0.6);
            return { x: behindX, y: p2.y };
        }

        // Only update strategic decision every `reactionFrames`
        if (aiState.tick % prof.reactionFrames === 0) {
            const puckInAiHalf = puck.x >= CENTER_X - 18;
            const incoming = puck.vx > 0.6;
            const puckSpeed = Math.hypot(puck.vx, puck.vy);

            if (puckInAiHalf) {
                if (aiDifficulty === 'hard') {
                    // Hard AI: aim for P1's open corner!
                    const aimCornerY = p1.y > CENTER_Y ? (GOAL_TOP + 26) : (GOAL_BOTTOM - 26);
                    // Predict slightly ahead
                    const leadFrames = Math.min(10, Math.hypot(puck.x - p2.x, puck.y - p2.y) / Math.max(8, prof.maxSpeed));
                    let futureX = Math.max(CENTER_X + 10, Math.min(RIGHT - PUCK_R - 8, puck.x + puck.vx * leadFrames * 0.55));
                    let futureY = Math.max(TOP + PUCK_R + 6, Math.min(BOTTOM - PUCK_R - 6, puck.y + puck.vy * leadFrames * 0.55));

                    // Compute shot vector from puck toward P1's open corner
                    const sx = (LEFT - 10) - futureX;
                    const sy = aimCornerY - futureY;
                    const slen = Math.hypot(sx, sy) || 1;
                    const snx = sx / slen;
                    const sny = sy / slen;

                    // Offset behind the puck along the opposite of shot vector to angle the strike
                    const strikeOffset = (puckSpeed < 6.5 && p2.x > futureX + 16) ? 18 : 8;
                    let tx = futureX - snx * strikeOffset;
                    let ty = futureY - sny * strikeOffset + aiState.jitterY;

                    // If lined up behind puck, drive cleanly through it!
                    if (Math.hypot(p2.x - futureX, p2.y - futureY) < 95 && p2.x > futureX + 6) {
                        tx = futureX + snx * 24;
                        ty = futureY + sny * 24;
                    }

                    // Corner clear safety: don't wedge puck into right corners
                    if (futureX > RIGHT - 90 && (futureY < TOP + 95 || futureY > BOTTOM - 95)) {
                        tx = Math.min(RIGHT - MALLET_R - 4, futureX + 14);
                        ty = futureY + (futureY < CENTER_Y ? -14 : 14);
                    }

                    aiState.targetX = Math.max(prof.aggressiveX, tx);
                    aiState.targetY = ty;
                } else if (aiDifficulty === 'medium') {
                    // Medium AI: actively intercept and drive through puck in AI half
                    const lead = incoming ? 5 : 2;
                    const ix = Math.max(prof.aggressiveX, puck.x + puck.vx * lead * 0.35);
                    const iy = Math.max(TOP + PUCK_R, Math.min(BOTTOM - PUCK_R, puck.y + puck.vy * lead * 0.35));
                    // Drive through when close and behind puck
                    if (p2.x > ix + 8 && Math.hypot(p2.x - ix, p2.y - iy) < 110) {
                        aiState.targetX = Math.max(prof.aggressiveX, ix - 22);
                        aiState.targetY = iy + aiState.jitterY * 0.5;
                    } else {
                        aiState.targetX = Math.min(RIGHT - MALLET_R - 14, ix + 14);
                        aiState.targetY = iy + aiState.jitterY;
                    }
                } else {
                    // Easy AI: slower defensive clear when puck gets deeper into AI half
                    if (puck.x > CENTER_X + 70 || puckSpeed < 3.5) {
                        aiState.targetX = Math.max(prof.aggressiveX, Math.min(RIGHT - MALLET_R - 16, puck.x + 8));
                        aiState.targetY = puck.y + aiState.jitterY;
                    } else {
                        aiState.targetX = prof.homeX;
                        aiState.targetY = CENTER_Y + (puck.y - CENTER_Y) * 0.55 + aiState.jitterY;
                    }
                }
            } else {
                // Puck is on P1's side: defend crease cleanly & predict incoming shots
                const guardX = prof.homeX;
                if (incoming) {
                    const predY = predictPuckYAtX(guardX, prof.predictWalls);
                    const clampedGoalY = Math.max(GOAL_TOP - 16, Math.min(GOAL_BOTTOM + 16, predY));
                    aiState.targetX = aiDifficulty === 'hard' ? guardX - 18 : guardX;
                    aiState.targetY = clampedGoalY + aiState.jitterY * 0.6;
                } else {
                    // Track subtly near center crease
                    const shadeY = CENTER_Y + (puck.y - CENTER_Y) * (aiDifficulty === 'hard' ? 0.42 : 0.28);
                    aiState.targetX = guardX;
                    aiState.targetY = Math.max(GOAL_TOP + 12, Math.min(GOAL_BOTTOM - 12, shadeY));
                }
            }
        }

        return { x: aiState.targetX, y: aiState.targetY };
    }

    // ----- INPUT RESOLUTION FOR MALLETS -----
    function getTouchForSide(side) {
        let found = null;
        touchBindings.forEach((entry) => {
            if (entry.side === side) found = entry;
        });
        return found;
    }

    function readKeyboardVector(side) {
        let kx = 0;
        let ky = 0;
        const allowWasd = side === 1 || isOnlineGuest();
        const allowArrows = (side === 2 && (gameMode === 'pvp' || isOnlineGuest()))
            || (side === 1 && (gameMode === 'ai' || isOnlineHost()));

        if (allowWasd) {
            if (keys['KeyW'] || keys['w'] || keys['W']) ky -= 1;
            if (keys['KeyS'] || keys['s'] || keys['S']) ky += 1;
            if (keys['KeyA'] || keys['a'] || keys['A']) kx -= 1;
            if (keys['KeyD'] || keys['d'] || keys['D']) kx += 1;
        }
        if (allowArrows) {
            if (keys['ArrowUp']) ky -= 1;
            if (keys['ArrowDown']) ky += 1;
            if (keys['ArrowLeft']) kx -= 1;
            if (keys['ArrowRight']) kx += 1;
        }
        const mag = Math.hypot(kx, ky);
        if (mag > 1) {
            kx /= mag;
            ky /= mag;
        }
        return { kx, ky };
    }

    function computeLocalMalletEndPos(m, side) {
        const isHardAi = gameMode === 'ai' && !isOnlineActive() && aiDifficulty === 'hard';
        const maxFlickSpeed = isHardAi ? MALLET_MAX_FLICK_SPEED_HARD : MALLET_MAX_FLICK_SPEED;
        const maxKbSpeed = isHardAi ? KB_MAX_SPEED_HARD : KB_MAX_SPEED;
        const kbAccel = isHardAi ? KB_ACCEL_HARD : KB_ACCEL;

        // 1. Touch has highest priority for its bound side
        const touch = getTouchForSide(side);
        if (touch) {
            m.kbVx = 0;
            m.kbVy = 0;
            return capMalletStep(m, touch.x, touch.y, maxFlickSpeed, side);
        }

        // 2. Mouse for local side (P1 in local/Host, P2 in Guest)
        const mouseOwnsSide = isOnlineGuest() ? (side === 2) : (side === 1);
        if (mouseOwnsSide && mouseActive) {
            m.kbVx = 0;
            m.kbVy = 0;
            return capMalletStep(m, mousePos.x, mousePos.y, maxFlickSpeed, side);
        }

        // 3. Keyboard smooth velocity-based movement
        const { kx, ky } = readKeyboardVector(side);
        if (kx !== 0 || ky !== 0) {
            m.kbVx += kx * kbAccel;
            m.kbVy += ky * kbAccel;
            const sp = Math.hypot(m.kbVx, m.kbVy);
            if (sp > maxKbSpeed) {
                m.kbVx = (m.kbVx / sp) * maxKbSpeed;
                m.kbVy = (m.kbVy / sp) * maxKbSpeed;
            }
        } else {
            m.kbVx *= KB_FRICTION;
            m.kbVy *= KB_FRICTION;
            if (Math.abs(m.kbVx) < 0.05) m.kbVx = 0;
            if (Math.abs(m.kbVy) < 0.05) m.kbVy = 0;
        }

        return clampMalletToHalf(m.x + m.kbVx, m.y + m.kbVy, side);
    }

    // ----- PHYSICS ENGINE (60Hz FIXED + 8x SUB-STEPPING) -----
    function resolveGoalPosts() {
        const minDist = PUCK_R + POST_R;

        for (let i = 0; i < GOAL_POSTS.length; i++) {
            const post = GOAL_POSTS[i];
            const dx = puck.x - post.x;
            const dy = puck.y - post.y;
            const dist = Math.hypot(dx, dy);
            if (dist < minDist) {
                const nx = dist > 0.0001 ? dx / dist : (post.side === 1 ? 1 : -1);
                const ny = dist > 0.0001 ? dy / dist : (post.y < CENTER_Y ? 1 : -1);
                puck.x = post.x + nx * (minDist + 0.15);
                puck.y = post.y + ny * (minDist + 0.15);

                const vn = puck.vx * nx + puck.vy * ny;
                if (vn < 0) {
                    puck.vx -= (1 + POST_RESTITUTION) * vn * nx;
                    puck.vy -= (1 + POST_RESTITUTION) * vn * ny;
                    post.flash = 1.0;
                    playPost();
                    emitSparks(post.x + nx * POST_R, post.y + ny * POST_R, '#fbbf24', 10, 0.9);
                    sendOnlineFx({ kind: 'post', idx: i, x: Math.round(post.x + nx * POST_R), y: Math.round(post.y + ny * POST_R) });
                }
            }
        }
    }

    function resolveRinkWalls(allowSound) {
        let hitWall = false;
        let impactSpeed = 0;
        let hitX = puck.x;
        let hitY = puck.y;

        // 1. Goal posts FIRST so puck never snags on goal mouth corners
        resolveGoalPosts();

        // 2. Four circular corner arcs (radius CORNER_R)
        const maxCornerDist = CORNER_R - PUCK_R;
        for (let i = 0; i < CORNER_ARCS.length; i++) {
            const c = CORNER_ARCS[i];
            const inCornerX = c.inX > 0 ? puck.x < c.cx : puck.x > c.cx;
            const inCornerY = c.inY > 0 ? puck.y < c.cy : puck.y > c.cy;
            if (inCornerX && inCornerY) {
                const dx = puck.x - c.cx;
                const dy = puck.y - c.cy;
                const dist = Math.hypot(dx, dy);
                if (dist > maxCornerDist && dist > 0.0001) {
                    const outNx = dx / dist;
                    const outNy = dy / dist;
                    puck.x = c.cx + outNx * maxCornerDist;
                    puck.y = c.cy + outNy * maxCornerDist;

                    const vnOut = puck.vx * outNx + puck.vy * outNy;
                    if (vnOut > 0) {
                        puck.vx -= (1 + WALL_RESTITUTION) * vnOut * outNx;
                        puck.vy -= (1 + WALL_RESTITUTION) * vnOut * outNy;
                        hitWall = true;
                        impactSpeed = Math.max(impactSpeed, vnOut);
                        hitX = c.cx + outNx * CORNER_R;
                        hitY = c.cy + outNy * CORNER_R;
                    }
                }
            }
        }

        // 3. Top & Bottom straight rails (inside table X span)
        if (puck.x >= LEFT && puck.x <= RIGHT) {
            if (puck.y - PUCK_R < TOP) {
                puck.y = TOP + PUCK_R;
                if (puck.vy < 0) {
                    impactSpeed = Math.max(impactSpeed, Math.abs(puck.vy));
                    puck.vy = Math.abs(puck.vy) * WALL_RESTITUTION;
                    hitWall = true;
                    hitX = puck.x;
                    hitY = TOP;
                }
            } else if (puck.y + PUCK_R > BOTTOM) {
                puck.y = BOTTOM - PUCK_R;
                if (puck.vy > 0) {
                    impactSpeed = Math.max(impactSpeed, Math.abs(puck.vy));
                    puck.vy = -Math.abs(puck.vy) * WALL_RESTITUTION;
                    hitWall = true;
                    hitX = puck.x;
                    hitY = BOTTOM;
                }
            }
        } else {
            // Inside goal chute: constrain cleanly within net top/bottom walls
            const chuteTop = GOAL_TOP + POST_R + PUCK_R * 0.65;
            const chuteBot = GOAL_BOTTOM - POST_R - PUCK_R * 0.65;
            if (puck.y < chuteTop) {
                puck.y = chuteTop;
                puck.vy = Math.abs(puck.vy) * 0.5;
            } else if (puck.y > chuteBot) {
                puck.y = chuteBot;
                puck.vy = -Math.abs(puck.vy) * 0.5;
            }
        }

        // 4. Left & Right rails (outside the goal mouths)
        const outsideGoalMouth = puck.y <= GOAL_TOP || puck.y >= GOAL_BOTTOM;
        if (outsideGoalMouth) {
            if (puck.x - PUCK_R < LEFT) {
                puck.x = LEFT + PUCK_R;
                if (puck.vx < 0) {
                    impactSpeed = Math.max(impactSpeed, Math.abs(puck.vx));
                    puck.vx = Math.abs(puck.vx) * WALL_RESTITUTION;
                    hitWall = true;
                    hitX = LEFT;
                    hitY = puck.y;
                }
            } else if (puck.x + PUCK_R > RIGHT) {
                puck.x = RIGHT - PUCK_R;
                if (puck.vx > 0) {
                    impactSpeed = Math.max(impactSpeed, Math.abs(puck.vx));
                    puck.vx = -Math.abs(puck.vx) * WALL_RESTITUTION;
                    hitWall = true;
                    hitX = RIGHT;
                    hitY = puck.y;
                }
            }
        }

        if (hitWall && allowSound && impactSpeed > 1.0) {
            const intensity = Math.min(1, impactSpeed / 18);
            const pal = getPalette();
            playRim(intensity);
            emitSparks(hitX, hitY, pal.isLight ? '#475569' : '#bae6fd', Math.round(4 + intensity * 6), 0.75);
            sendOnlineFx({ kind: 'rim', x: Math.round(hitX), y: Math.round(hitY), i: Number(intensity.toFixed(2)) });
        }

        return hitWall;
    }

    function resolveMalletPuckCollision(m, side) {
        const dx = puck.x - m.x;
        const dy = puck.y - m.y;
        const dist = Math.hypot(dx, dy);
        const minDist = MALLET_R + PUCK_R;

        if (dist >= minDist) return false;

        let nx;
        let ny;
        if (dist > 0.0001) {
            nx = dx / dist;
            ny = dy / dist;
        } else {
            nx = side === 1 ? 1 : -1;
            ny = 0;
        }

        // Separate overlap immediately along collision normal
        puck.x = m.x + nx * (minDist + 0.3);
        puck.y = m.y + ny * (minDist + 0.3);

        // Relative velocity along normal
        const rvx = puck.vx - m.vx;
        const rvy = puck.vy - m.vy;
        const relNormal = rvx * nx + rvy * ny;

        if (relNormal < 0) {
            const impulse = -(1 + MALLET_RESTITUTION) * relNormal;
            puck.vx += impulse * nx;
            puck.vy += impulse * ny;

            // Subtle tangential English from slicing mallet motion
            const tx = -ny;
            const ty = nx;
            const relTan = rvx * tx + rvy * ty;
            puck.vx -= relTan * 0.08 * tx;
            puck.vy -= relTan * 0.08 * ty;
        } else {
            // Ensure clean separation if overlapping at matching velocity
            const malletAlong = m.vx * nx + m.vy * ny;
            puck.vx += nx * Math.max(1.2, malletAlong * 0.5);
            puck.vy += ny * Math.max(1.2, malletAlong * 0.5);
        }

        // Clamp puck speed to PUCK_MAX_SPEED
        let spd = Math.hypot(puck.vx, puck.vy);
        if (spd > PUCK_MAX_SPEED) {
            puck.vx = (puck.vx / spd) * PUCK_MAX_SPEED;
            puck.vy = (puck.vy / spd) * PUCK_MAX_SPEED;
            spd = PUCK_MAX_SPEED;
        }

        // Record stats & trigger crisp audio/visual feedback (debounced per mallet strike)
        if (m.hitCooldown <= 0) {
            m.hitCooldown = 6;
            totalHits++;
            if (spd > maxPuckSpeed) {
                maxPuckSpeed = spd;
            }
            const intensity = Math.min(1, (Math.abs(relNormal) + spd * 0.45) / 24);
            const pal = getPalette();
            const color = side === 1 ? pal.p1 : pal.p2;
            const cx = m.x + nx * MALLET_R;
            const cy = m.y + ny * MALLET_R;

            playClack(intensity);
            emitSparks(cx, cy, color, Math.round(6 + intensity * 12), 0.7 + intensity * 0.65);
            if (spd > 15.5) {
                addRing(cx, cy, 48 + intensity * 26, color, 2.5);
                if (theme.motion === 'on') shakePower = Math.max(shakePower, 4.5);
            }
            sendOnlineFx({
                kind: 'clack',
                side,
                x: Math.round(cx),
                y: Math.round(cy),
                i: Number(intensity.toFixed(2)),
                hard: spd > 15.5 ? 1 : 0
            });
        }

        return true;
    }

    function applyWallMalletPinchGuard(m, side) {
        const dx = puck.x - m.x;
        const dy = puck.y - m.y;
        const dist = Math.hypot(dx, dy);
        const minDist = MALLET_R + PUCK_R;
        if (dist >= minDist - 0.8) return;

        // Mallet is pinning the puck against a rail or corner: push puck cleanly inward!
        let inX = CENTER_X - puck.x;
        let inY = CENTER_Y - puck.y;
        const inLen = Math.hypot(inX, inY) || 1;
        inX /= inLen;
        inY /= inLen;

        // Blend with tangent perpendicular to mallet->puck that faces rink center
        const nx = dist > 0.001 ? dx / dist : (side === 1 ? 1 : -1);
        const ny = dist > 0.001 ? dy / dist : 0;
        let tx = -ny;
        let ty = nx;
        if (tx * inX + ty * inY < 0) {
            tx = -tx;
            ty = -ty;
        }

        let escX = inX * 0.65 + tx * 0.35;
        let escY = inY * 0.65 + ty * 0.35;
        const escLen = Math.hypot(escX, escY) || 1;
        escX /= escLen;
        escY /= escLen;

        const pushAmt = Math.max(6, (minDist - dist) + 4);
        puck.x += escX * pushAmt;
        puck.y += escY * pushAmt;

        const curSpd = Math.hypot(puck.vx, puck.vy);
        const escapeSpd = Math.min(PUCK_MAX_SPEED, Math.max(curSpd, 8.2));
        puck.vx = escX * escapeSpd;
        puck.vy = escY * escapeSpd;

        // Final safety clamp inside rink bounds
        resolveRinkWalls(false);
    }

    function checkGoalScored() {
        const inGoalY = puck.y > GOAL_TOP - 8 && puck.y < GOAL_BOTTOM + 8;
        if (!inGoalY) return false;

        if (puck.x < LEFT - PUCK_R * 0.6) {
            // P2 / AI scores into left goal
            p2.score++;
            onGoalScored(2, LEFT + 6, Math.max(GOAL_TOP + 20, Math.min(GOAL_BOTTOM - 20, puck.y)));
            return true;
        }
        if (puck.x > RIGHT + PUCK_R * 0.6) {
            // P1 scores into right goal
            p1.score++;
            onGoalScored(1, RIGHT - 6, Math.max(GOAL_TOP + 20, Math.min(GOAL_BOTTOM - 20, puck.y)));
            return true;
        }
        return false;
    }

    function onGoalScored(scorer, gx, gy) {
        triggerGoalEffects(scorer, gx, gy);
        sendOnlineFx({ kind: 'goal', scorer, x: Math.round(gx), y: Math.round(gy) });
        syncHud();
        mpRefreshHud();

        // Hide puck inside goal net while celebrating
        puck.vx = 0;
        puck.vy = 0;
        puck.trail = [];

        if (p1.score >= WINNING_SCORE || p2.score >= WINNING_SCORE) {
            const p1Won = p1.score >= WINNING_SCORE;
            if (isOnlineHost()) {
                const topKmh = speedToKmh(maxPuckSpeed);
                CGMP.send('end', {
                    hostWon: p1Won,
                    s1: p1.score,
                    s2: p2.score,
                    topSpd: topKmh,
                    hits: totalHits
                });
                finishOnlineMatch(p1Won, p1.score, p2.score, topKmh, totalHits);
            } else {
                finishLocalMatch(p1Won ? 1 : 2);
            }
            return;
        }

        matchState = 'goal';
        goalPauseFrames = GOAL_CELEBRATION_FRAMES;
        // Conceding side gets the next face-off
        nextFaceOffSide = scorer === 1 ? 2 : 1;
    }

    function checkCornerAntiStuck() {
        const spd = Math.hypot(puck.vx, puck.vy);
        const nearRail = (
            puck.x < LEFT + PUCK_R + 24 ||
            puck.x > RIGHT - PUCK_R - 24 ||
            puck.y < TOP + PUCK_R + 24 ||
            puck.y > BOTTOM - PUCK_R - 24
        );

        if (spd < 0.55 && nearRail) {
            stuckTimer += 1 / 60;
            if (stuckTimer > 0.5) {
                stuckTimer = 0;
                let ix = CENTER_X - puck.x;
                let iy = CENTER_Y - puck.y;
                const len = Math.hypot(ix, iy) || 1;
                ix /= len;
                iy /= len;

                puck.vx = ix * 5.6;
                puck.vy = iy * 5.6;
                const jetX = puck.x - ix * PUCK_R;
                const jetY = puck.y - iy * PUCK_R;
                emitAirJet(jetX, jetY, ix, iy);
                playRim(0.32);
                sendOnlineFx({ kind: 'airjet', x: Math.round(jetX), y: Math.round(jetY), dx: Number(ix.toFixed(2)), dy: Number(iy.toFixed(2)) });
            }
        } else {
            stuckTimer = Math.max(0, stuckTimer - 1 / 30);
        }
    }

    function updateVisualTimers() {
        for (let i = particles.length - 1; i >= 0; i--) {
            const pt = particles[i];
            pt.x += pt.vx;
            pt.y += pt.vy;
            pt.vx *= 0.94;
            pt.vy *= 0.94;
            pt.life--;
            if (pt.life <= 0) particles.splice(i, 1);
        }

        for (let i = rings.length - 1; i >= 0; i--) {
            const r = rings[i];
            r.r += (r.maxR - r.r) * 0.16 + 1.8;
            r.alpha -= 0.045;
            if (r.alpha <= 0.02 || r.r >= r.maxR) rings.splice(i, 1);
        }

        if (shakePower > 0) {
            shakePower *= 0.84;
            if (shakePower < 0.25) shakePower = 0;
        }

        for (let i = 0; i < GOAL_POSTS.length; i++) {
            if (GOAL_POSTS[i].flash > 0) {
                GOAL_POSTS[i].flash = Math.max(0, GOAL_POSTS[i].flash - 0.07);
            }
        }

        if (goalGlow.left > 0) goalGlow.left = Math.max(0, goalGlow.left - 0.022);
        if (goalGlow.right > 0) goalGlow.right = Math.max(0, goalGlow.right - 0.022);

        if (goalFlash.active) {
            goalFlash.timer--;
            if (goalFlash.timer <= 0) goalFlash.active = false;
        }

        if (goBannerFrames > 0) goBannerFrames--;
    }

    function updateStep() {
        updateVisualTimers();

        if (paused || matchState === 'menu' || matchState === 'gameover') return;

        // Online Guest: locally control P2, stream input at 30Hz, interpolate remote P1 & puck
        if (isOnlineGuest()) {
            const endP2 = computeLocalMalletEndPos(p2, 2);
            p2.vx = endP2.x - p2.x;
            p2.vy = endP2.y - p2.y;
            p2.x = endP2.x;
            p2.y = endP2.y;

            if (mp.hasSnap) {
                p1.x += (mp.remoteP1TargetX - p1.x) * 0.45;
                p1.y += (mp.remoteP1TargetY - p1.y) * 0.45;
                puck.x += (mp.remotePuckTargetX - puck.x) * 0.55;
                puck.y += (mp.remotePuckTargetY - puck.y) * 0.55;
                if (matchState === 'playing') {
                    puck.trail.push({ x: puck.x, y: puck.y });
                    if (puck.trail.length > 12) puck.trail.shift();
                } else {
                    puck.trail = [];
                }
            }

            mp.frameTick++;
            if (mp.frameTick % 2 === 0) {
                CGMP.send('p2', { x: Math.round(p2.x), y: Math.round(p2.y) });
            }
            return;
        }

        if (p1.hitCooldown > 0) p1.hitCooldown--;
        if (p2.hitCooldown > 0) p2.hitCooldown--;

        // Handle post-goal celebration pause (smoothly glide mallets back home)
        if (matchState === 'goal') {
            p1.x += (P1_HOME.x - p1.x) * 0.14;
            p1.y += (P1_HOME.y - p1.y) * 0.14;
            p2.x += (P2_HOME.x - p2.x) * 0.14;
            p2.y += (P2_HOME.y - p2.y) * 0.14;
            goalPauseFrames--;
            if (goalPauseFrames <= 0) {
                beginFaceOffCountdown(nextFaceOffSide);
            }
            sendHostSnapshotIfNeeded();
            return;
        }

        // Compute mallet target endpoints for this 60Hz tick
        const startP1X = p1.x;
        const startP1Y = p1.y;
        const startP2X = p2.x;
        const startP2Y = p2.y;

        const endP1 = computeLocalMalletEndPos(p1, 1);

        let endP2;
        if (isOnlineHost()) {
            endP2 = capMalletStep(p2, mp.remoteP2X, mp.remoteP2Y, MALLET_MAX_FLICK_SPEED, 2);
        } else if (gameMode === 'pvp') {
            endP2 = computeLocalMalletEndPos(p2, 2);
        } else {
            const prof = AI_PROFILES[aiDifficulty] || AI_PROFILES.medium;
            const aiTarget = computeAiTarget();
            endP2 = capMalletStep(p2, aiTarget.x, aiTarget.y, prof.maxSpeed, 2);
        }

        // Countdown state: allow positioning within own half, tick 3-2-1 beats
        if (matchState === 'countdown') {
            p1.x = endP1.x;
            p1.y = endP1.y;
            p1.vx = endP1.x - startP1X;
            p1.vy = endP1.y - startP1Y;

            p2.x = endP2.x;
            p2.y = endP2.y;
            p2.vx = endP2.x - startP2X;
            p2.vy = endP2.y - startP2Y;

            const step = Math.ceil(countdownFrames / COUNTDOWN_BEAT_FRAMES);
            if (step < lastCountdownStep && step >= 1) {
                lastCountdownStep = step;
                playCountdown(false);
                sendOnlineFx({ kind: 'cd', f: 0 });
            }

            countdownFrames--;
            if (countdownFrames <= 0) {
                matchState = 'playing';
                goBannerFrames = 26;
                playCountdown(true);
                sendOnlineFx({ kind: 'cd', f: 1 });
                addRing(puck.x, puck.y, 72, getPalette().countdownRing, 3);
            }

            sendHostSnapshotIfNeeded();
            return;
        }

        // Active play: record puck trail once per 60Hz frame
        puck.trail.push({ x: puck.x, y: puck.y });
        if (puck.trail.length > 12) puck.trail.shift();

        // Accurate mallet velocity in px per 60Hz frame
        p1.vx = endP1.x - startP1X;
        p1.vy = endP1.y - startP1Y;
        p2.vx = endP2.x - startP2X;
        p2.vy = endP2.y - startP2Y;

        // 8x sub-stepped physics loop
        for (let s = 1; s <= SUBSTEPS; s++) {
            const t = s / SUBSTEPS;
            p1.x = startP1X + p1.vx * t;
            p1.y = startP1Y + p1.vy * t;
            p2.x = startP2X + p2.vx * t;
            p2.y = startP2Y + p2.vy * t;

            puck.x += puck.vx / SUBSTEPS;
            puck.y += puck.vy / SUBSTEPS;
            puck.vx *= SUB_FRICTION;
            puck.vy *= SUB_FRICTION;

            const hit1 = resolveMalletPuckCollision(p1, 1);
            const hit2 = resolveMalletPuckCollision(p2, 2);

            resolveRinkWalls(true);

            // Wall-Mallet Pinch Guard after wall clamp
            if (hit1) applyWallMalletPinchGuard(p1, 1);
            if (hit2) applyWallMalletPinchGuard(p2, 2);

            // Check goal immediately inside substep
            if (checkGoalScored()) {
                break;
            }
        }

        if (matchState === 'playing') {
            checkCornerAntiStuck();
        }

        sendHostSnapshotIfNeeded();
    }

    function sendHostSnapshotIfNeeded() {
        if (!isOnlineHost()) return;
        mp.frameTick++;
        if (mp.frameTick % 2 !== 0) return;
        CGMP.send('snap', {
            px: Math.round(puck.x * 10) / 10,
            py: Math.round(puck.y * 10) / 10,
            pvx: Math.round(puck.vx * 10) / 10,
            pvy: Math.round(puck.vy * 10) / 10,
            p1x: Math.round(p1.x * 10) / 10,
            p1y: Math.round(p1.y * 10) / 10,
            p2x: Math.round(p2.x * 10) / 10,
            p2y: Math.round(p2.y * 10) / 10,
            s1: p1.score,
            s2: p2.score,
            st: matchState,
            cd: countdownFrames,
            topSpd: Math.round(maxPuckSpeed * 10) / 10,
            hits: totalHits
        });
        mpRefreshHud();
    }

    // ----- RENDERING -----
    function drawGoalRecess(pal, isLeft, glowAmt) {
        const gx = isLeft ? 0 : RIGHT;
        const gw = isLeft ? LEFT : (VIRTUAL_W - RIGHT);
        const color = isLeft ? pal.p1 : pal.p2;

        ctx.save();
        // Dark recessed net pocket
        ctx.fillStyle = pal.goalPocketBg;
        ctx.fillRect(gx, GOAL_TOP, gw, GOAL_BOTTOM - GOAL_TOP);

        // Goal net cross-hatch lines
        ctx.strokeStyle = pal.goalNet;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let ny = GOAL_TOP + 10; ny < GOAL_BOTTOM; ny += 12) {
            ctx.moveTo(gx, ny);
            ctx.lineTo(gx + gw, ny);
        }
        for (let nx = gx + 6; nx < gx + gw; nx += 8) {
            ctx.moveTo(nx, GOAL_TOP);
            ctx.lineTo(nx, GOAL_BOTTOM);
        }
        ctx.stroke();

        // Ambient & goal-scored glow inside mouth
        const proximity = isLeft
            ? Math.max(0, 1 - Math.hypot(puck.x - LEFT, puck.y - CENTER_Y) / 180) * 0.35
            : Math.max(0, 1 - Math.hypot(puck.x - RIGHT, puck.y - CENTER_Y) / 180) * 0.35;
        const glow = Math.min(1, 0.22 + proximity + glowAmt * 0.78);

        const grad = isLeft
            ? ctx.createLinearGradient(LEFT, 0, 0, 0)
            : ctx.createLinearGradient(RIGHT, 0, VIRTUAL_W, 0);
        grad.addColorStop(0, rgba(color, glow * 0.55));
        grad.addColorStop(1, rgba(color, glow * 0.12));
        ctx.fillStyle = grad;
        ctx.fillRect(gx, GOAL_TOP, gw, GOAL_BOTTOM - GOAL_TOP);

        // Crisp glowing goal line right at x = LEFT / RIGHT
        const lineX = isLeft ? LEFT : RIGHT;
        if (!pal.isLight) {
            ctx.shadowColor = color;
            ctx.shadowBlur = 10 + glowAmt * 18;
        }
        ctx.strokeStyle = rgba(color, 0.75 + glowAmt * 0.25);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(lineX, GOAL_TOP + POST_R);
        ctx.lineTo(lineX, GOAL_BOTTOM - POST_R);
        ctx.stroke();
        ctx.restore();
    }

    function drawGoalPosts(pal) {
        for (let i = 0; i < GOAL_POSTS.length; i++) {
            const post = GOAL_POSTS[i];
            ctx.save();
            const isFlashing = post.flash > 0.05;
            if (!pal.isLight && isFlashing) {
                ctx.shadowColor = '#fbbf24';
                ctx.shadowBlur = 16 * post.flash;
            }
            const grad = ctx.createRadialGradient(
                post.x - 2, post.y - 2, 1,
                post.x, post.y, POST_R
            );
            grad.addColorStop(0, isFlashing ? '#fef08a' : '#ffffff');
            grad.addColorStop(0.55, isFlashing ? '#f59e0b' : pal.postBase);
            grad.addColorStop(1, '#475569');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(post.x, post.y, POST_R, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = pal.postStroke;
            ctx.lineWidth = 1.6;
            ctx.stroke();
            ctx.restore();
        }
    }

    function drawMallet(x, y, mainColor, darkColor, lightColor, pal) {
        ctx.save();
        // Ice contact drop shadow
        ctx.fillStyle = pal.isLight ? 'rgba(0, 0, 0, 0.18)' : 'rgba(0, 0, 0, 0.45)';
        ctx.beginPath();
        ctx.arc(x + 2.5, y + 4.5, MALLET_R, 0, Math.PI * 2);
        ctx.fill();

        // Outer neon/atelier bumper glow
        if (!pal.isLight) {
            ctx.shadowColor = mainColor;
            ctx.shadowBlur = 16;
        }

        // Outer bumper body
        const outerGrad = ctx.createRadialGradient(
            x - MALLET_R * 0.28, y - MALLET_R * 0.28, 4,
            x, y, MALLET_R
        );
        outerGrad.addColorStop(0, lightColor);
        outerGrad.addColorStop(0.6, mainColor);
        outerGrad.addColorStop(1, darkColor);

        ctx.fillStyle = outerGrad;
        ctx.beginPath();
        ctx.arc(x, y, MALLET_R, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Outer edge stroke
        ctx.strokeStyle = pal.isLight ? 'rgba(15, 18, 24, 0.48)' : 'rgba(255, 255, 255, 0.26)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Recessed mid-channel
        ctx.fillStyle = pal.isLight ? 'rgba(0, 0, 0, 0.22)' : 'rgba(0, 0, 0, 0.34)';
        ctx.beginPath();
        ctx.arc(x, y, MALLET_R * 0.68, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(x, y, MALLET_R * 0.68, 0, Math.PI * 2);
        ctx.stroke();

        // Raised center ergonomic grip cap
        const capR = MALLET_R * 0.42;
        const capGrad = ctx.createRadialGradient(
            x - capR * 0.35, y - capR * 0.35, 1.5,
            x, y, capR
        );
        capGrad.addColorStop(0, '#ffffff');
        capGrad.addColorStop(0.28, lightColor);
        capGrad.addColorStop(0.82, mainColor);
        capGrad.addColorStop(1, darkColor);

        ctx.fillStyle = capGrad;
        ctx.beginPath();
        ctx.arc(x, y, capR, 0, Math.PI * 2);
        ctx.fill();

        // Crisp specular highlight arc on top-left
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(x, y, MALLET_R * 0.86, Math.PI * 1.08, Math.PI * 1.48);
        ctx.stroke();

        ctx.restore();
    }

    function drawPuck(pal) {
        if (matchState === 'goal') return;

        const spd = Math.hypot(puck.vx, puck.vy);
        const hot = Math.max(0, Math.min(1, (spd - 11) / 12));

        // Motion trail
        if (puck.trail.length > 1 && theme.motion === 'on') {
            for (let i = 0; i < puck.trail.length; i++) {
                const pt = puck.trail[i];
                const frac = (i + 1) / puck.trail.length;
                ctx.globalAlpha = frac * (0.24 + hot * 0.28);
                ctx.fillStyle = hot > 0.25 ? pal.hotTrailColor : pal.trailColor;
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, PUCK_R * (0.45 + frac * 0.5), 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.globalAlpha = 1;
        }

        ctx.save();
        // Contact shadow
        ctx.fillStyle = pal.isLight ? 'rgba(0, 0, 0, 0.22)' : 'rgba(0, 0, 0, 0.48)';
        ctx.beginPath();
        ctx.arc(puck.x + 2, puck.y + 3.5, PUCK_R, 0, Math.PI * 2);
        ctx.fill();

        // Speed-reactive slapshot glow
        if (!pal.isLight || hot > 0.25) {
            ctx.shadowColor = hot > 0.2 ? pal.hotTrailColor : pal.puckGlow;
            ctx.shadowBlur = (pal.isLight ? 4 : 10) + hot * 18;
        }

        // Main puck disc
        const puckGrad = ctx.createRadialGradient(
            puck.x - 5, puck.y - 5, 2,
            puck.x, puck.y, PUCK_R
        );
        puckGrad.addColorStop(0, pal.isLight ? '#383d49' : '#ffffff');
        puckGrad.addColorStop(0.68, pal.puckFill);
        puckGrad.addColorStop(1, pal.puckRim);

        ctx.fillStyle = puckGrad;
        ctx.beginPath();
        ctx.arc(puck.x, puck.y, PUCK_R, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Crisp outer rim
        ctx.strokeStyle = hot > 0.35
            ? pal.hotTrailColor
            : (pal.isLight ? '#0f1116' : 'rgba(15, 23, 42, 0.45)');
        ctx.lineWidth = hot > 0.35 ? 2.4 : 1.6;
        ctx.stroke();

        // Inner concave ring
        ctx.strokeStyle = pal.isLight ? 'rgba(255, 255, 255, 0.22)' : 'rgba(15, 23, 42, 0.22)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(puck.x, puck.y, PUCK_R * 0.62, 0, Math.PI * 2);
        ctx.stroke();

        // Specular dot
        ctx.fillStyle = pal.puckHighlight;
        ctx.beginPath();
        ctx.arc(puck.x - 6, puck.y - 6, 3.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    function drawCountdownOverlay(pal) {
        if (matchState === 'countdown' && countdownFrames > 0) {
            const num = Math.max(1, Math.ceil(countdownFrames / COUNTDOWN_BEAT_FRAMES));
            const beatProg = (countdownFrames % COUNTDOWN_BEAT_FRAMES) / COUNTDOWN_BEAT_FRAMES;
            const frac = beatProg === 0 ? 1 : beatProg;
            const scale = 1 + (1 - frac) * 0.16;

            ctx.save();
            ctx.translate(puck.x, puck.y);

            // Subtle dark/light halo behind ring
            ctx.fillStyle = pal.isLight ? 'rgba(255, 255, 255, 0.72)' : 'rgba(8, 13, 24, 0.64)';
            ctx.beginPath();
            ctx.arc(0, 0, 44, 0, Math.PI * 2);
            ctx.fill();

            // Progress ring track
            ctx.strokeStyle = pal.isLight ? 'rgba(20, 20, 24, 0.16)' : 'rgba(255, 255, 255, 0.16)';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(0, 0, 40, 0, Math.PI * 2);
            ctx.stroke();

            // Active sweeping countdown arc
            ctx.strokeStyle = pal.countdownRing;
            ctx.lineWidth = 4.5;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(0, 0, 40, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
            ctx.stroke();

            // Number
            ctx.scale(scale, scale);
            ctx.font = '800 34px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = pal.countdownText;
            ctx.fillText(String(num), 0, 2);
            ctx.restore();
        } else if (goBannerFrames > 0) {
            const alpha = Math.min(1, goBannerFrames / 16);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.font = '800 28px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = pal.countdownRing;
            ctx.fillText('PLAY!', CENTER_X, CENTER_Y - 58 - (26 - goBannerFrames) * 0.6);
            ctx.restore();
        }
    }

    function drawGoalFlashBanner(pal) {
        if (!goalFlash.active) return;
        const frac = goalFlash.timer / goalFlash.maxTimer;
        const alpha = frac > 0.82 ? (1 - frac) / 0.18 : Math.min(1, frac / 0.35);
        const teamColor = goalFlash.scorer === 1 ? pal.p1 : pal.p2;

        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        const bw = 380;
        const bh = 96;
        const bx = CENTER_X - bw / 2;
        const by = CENTER_Y - bh / 2;

        ctx.fillStyle = pal.bannerBg;
        ctx.strokeStyle = teamColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 12);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = teamColor;
        ctx.font = '800 36px "Inknut Antiqua", Georgia, serif';
        ctx.fillText('GOAL!', CENTER_X, CENTER_Y - 12);

        ctx.fillStyle = pal.textMain;
        ctx.font = '700 14px "JetBrains Mono", monospace';
        ctx.fillText(`${goalFlash.text}  ·  ${p1.score} - ${p2.score}`, CENTER_X, CENTER_Y + 26);
        ctx.restore();
    }

    function draw() {
        if (rinkCacheDirty) buildRinkCache();

        ctx.save();
        ctx.setTransform(dprScaleX, 0, 0, dprScaleY, 0, 0);

        if (shakePower > 0 && theme.motion === 'on') {
            ctx.translate((Math.random() - 0.5) * shakePower, (Math.random() - 0.5) * shakePower);
        }

        const pal = getPalette();

        // 1. Cached static rink surface
        ctx.drawImage(rinkCache, 0, 0, VIRTUAL_W, VIRTUAL_H);

        // 2. Watermark scores on ice
        ctx.save();
        ctx.font = '800 84px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = pal.scoreGhost;
        ctx.fillText(String(p1.score), LEFT + (CENTER_X - LEFT) * 0.5, CENTER_Y + 4);
        ctx.fillText(String(p2.score), CENTER_X + (RIGHT - CENTER_X) * 0.5, CENTER_Y + 4);
        ctx.restore();

        // 3. Goal recesses + goal posts
        drawGoalRecess(pal, true, goalGlow.left);
        drawGoalRecess(pal, false, goalGlow.right);
        drawGoalPosts(pal);

        // 4. Shockwave rings
        for (let i = 0; i < rings.length; i++) {
            const r = rings[i];
            ctx.save();
            ctx.globalAlpha = Math.max(0, r.alpha);
            ctx.strokeStyle = r.color;
            ctx.lineWidth = r.lineWidth;
            ctx.beginPath();
            ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        // 5. Puck & trail
        drawPuck(pal);

        // 6. Mallets
        drawMallet(p1.x, p1.y, pal.p1, pal.p1Dark, pal.p1Light, pal);
        drawMallet(p2.x, p2.y, pal.p2, pal.p2Dark, pal.p2Light, pal);

        // 7. Sparks & air-jet particles
        for (let i = 0; i < particles.length; i++) {
            const pt = particles[i];
            ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
            ctx.fillStyle = pt.color;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, pt.size * 0.55, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;

        // 8. Face-off countdown & goal banner
        drawCountdownOverlay(pal);
        drawGoalFlashBanner(pal);

        ctx.restore();
    }

    // ----- INPUT EVENT LISTENERS -----
    function clientToVirtual(clientX, clientY) {
        const rect = canvas.getBoundingClientRect();
        const w = Math.max(1, rect.width);
        const h = Math.max(1, rect.height);
        return {
            x: ((clientX - rect.left) / w) * VIRTUAL_W,
            y: ((clientY - rect.top) / h) * VIRTUAL_H
        };
    }

    function handleMouseMove(e) {
        if (e.pointerType && e.pointerType !== 'mouse') return;
        const dx = Math.abs(e.clientX - lastMouseClient.x);
        const dy = Math.abs(e.clientY - lastMouseClient.y);
        if (lastMouseClient.x >= 0 && dx < 1.2 && dy < 1.2) return;
        lastMouseClient.x = e.clientX;
        lastMouseClient.y = e.clientY;

        const pt = clientToVirtual(e.clientX, e.clientY);
        mousePos.x = pt.x;
        mousePos.y = pt.y;
        mouseActive = true;
    }

    if (window.PointerEvent) {
        canvas.addEventListener('pointermove', handleMouseMove);
    } else {
        canvas.addEventListener('mousemove', handleMouseMove);
    }

    function handleTouchStart(e) {
        e.preventDefault();
        mouseActive = false;
        for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            const pt = clientToVirtual(t.clientX, t.clientY);
            let side = 1;
            if (isOnlineActive()) {
                side = CGMP.isHost() ? 1 : 2;
            } else if (gameMode === 'pvp') {
                side = pt.x < CENTER_X ? 1 : 2;
            } else {
                side = 1;
            }
            touchBindings.set(t.identifier, { side, x: pt.x, y: pt.y });
        }
    }

    function handleTouchMove(e) {
        e.preventDefault();
        for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            const existing = touchBindings.get(t.identifier);
            if (!existing) continue;
            const pt = clientToVirtual(t.clientX, t.clientY);
            existing.x = pt.x;
            existing.y = pt.y;
        }
    }

    function handleTouchEnd(e) {
        e.preventDefault();
        for (let i = 0; i < e.changedTouches.length; i++) {
            touchBindings.delete(e.changedTouches[i].identifier);
        }
    }

    canvas.addEventListener('touchstart', handleTouchStart, { passive: false });
    canvas.addEventListener('touchmove', handleTouchMove, { passive: false });
    canvas.addEventListener('touchend', handleTouchEnd, { passive: false });
    canvas.addEventListener('touchcancel', handleTouchEnd, { passive: false });

    function isMovementKey(code, key) {
        return code === 'KeyW' || code === 'KeyA' || code === 'KeyS' || code === 'KeyD'
            || key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight';
    }

    function isTypingInInput(target) {
        if (!target) return false;
        const tag = target.tagName;
        return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    }

    window.addEventListener('keydown', (e) => {
        if (isTypingInInput(e.target)) return;

        if (e.key === 'Escape') {
            if (helpOpen) {
                setHelpOpen(false);
                e.preventDefault();
                return;
            }
            const pop = document.getElementById('cg-theme-popover');
            if (pop && pop.classList.contains('open')) return;
            if (matchState !== 'menu' && matchState !== 'gameover' && !isOnlineActive()) {
                togglePause();
                e.preventDefault();
            }
            return;
        }

        if (e.key === 'p' || e.key === 'P') {
            if (!helpOpen && matchState !== 'menu' && matchState !== 'gameover') {
                togglePause();
                e.preventDefault();
            }
            return;
        }

        if ((e.code === 'Space' || e.key === ' ' || e.key === 'Enter') && !isOnlineActive() && !helpOpen) {
            if (e.target && e.target.closest && e.target.closest('button, a')) return;
            const mpModalOpen = Boolean(document.querySelector('.cgmp-overlay.open, .cgmp-result-overlay.open'));
            if (!mpModalOpen) {
                if (startOverlay && startOverlay.classList.contains('active')) {
                    e.preventDefault();
                    playUiSfx('click');
                    startMatch();
                    return;
                }
                if (gameOverOverlay && gameOverOverlay.classList.contains('active')) {
                    e.preventDefault();
                    playUiSfx('click');
                    startMatch();
                    return;
                }
            }
        }

        keys[e.code] = true;
        keys[e.key] = true;

        if (isMovementKey(e.code, e.key)) {
            if (e.key.startsWith('Arrow')) e.preventDefault();
            // Switch local player to keyboard control until mouse actually moves again
            const p1Key = e.code === 'KeyW' || e.code === 'KeyA' || e.code === 'KeyS' || e.code === 'KeyD'
                || ((gameMode === 'ai' || isOnlineHost()) && e.key.startsWith('Arrow'));
            const p2GuestKey = isOnlineGuest() && isMovementKey(e.code, e.key);
            if (p1Key || p2GuestKey) {
                mouseActive = false;
            }
        }
    });

    window.addEventListener('keyup', (e) => {
        keys[e.code] = false;
        keys[e.key] = false;
    });

    window.addEventListener('blur', () => {
        Object.keys(keys).forEach((k) => { keys[k] = false; });
        touchBindings.clear();
    });

    // ----- UI BUTTON BINDINGS -----
    function applyGameMode(nextMode, restartIfLive) {
        if (isOnlineActive()) return;
        gameMode = nextMode === 'pvp' ? 'pvp' : 'ai';
        playUiSfx('click');
        syncModeButtons();
        syncHud();
        if (restartIfLive && matchState !== 'menu') {
            startMatch();
        }
    }

    function applyDifficulty(nextDiff, restartIfLive) {
        if (isOnlineActive()) return;
        if (!AI_PROFILES[nextDiff]) return;
        aiDifficulty = nextDiff;
        playUiSfx('click');
        syncModeButtons();
        syncHud();
        if (restartIfLive && gameMode === 'ai' && matchState !== 'menu') {
            startMatch();
        }
    }

    modeBtns.forEach((btn) => {
        btn.addEventListener('click', () => applyGameMode(btn.dataset.mode, true));
    });
    startModeBtns.forEach((btn) => {
        btn.addEventListener('click', () => applyGameMode(btn.dataset.mode, false));
    });

    diffBtns.forEach((btn) => {
        btn.addEventListener('click', () => applyDifficulty(btn.dataset.diff, true));
    });
    startDiffBtns.forEach((btn) => {
        btn.addEventListener('click', () => applyDifficulty(btn.dataset.diff, false));
    });

    if (scoreLimitSelect) {
        scoreLimitSelect.addEventListener('change', (e) => {
            if (isOnlineActive()) {
                scoreLimitSelect.value = String(WINNING_SCORE);
                return;
            }
            WINNING_SCORE = parseInt(e.target.value, 10) || 7;
            playUiSfx('click');
            syncModeButtons();
            syncHud();
            if (matchState !== 'menu') {
                startMatch();
            }
        });
    }

    if (startMatchBtn) {
        startMatchBtn.addEventListener('click', () => {
            playUiSfx('click');
            startMatch();
        });
    }

    if (startOnlineBtn) {
        startOnlineBtn.addEventListener('click', () => {
            playUiSfx('click');
            if (window.CGMP && typeof CGMP.openModal === 'function') {
                CGMP.openModal();
            }
        });
    }

    if (resumeBtn) {
        resumeBtn.addEventListener('click', () => setPaused(false));
    }

    if (restartBtn) {
        restartBtn.addEventListener('click', () => {
            playUiSfx('click');
            startMatch();
        });
    }

    if (playAgainBtn) {
        playAgainBtn.addEventListener('click', () => {
            playUiSfx('click');
            startMatch();
        });
    }

    if (changeModeBtn) {
        changeModeBtn.addEventListener('click', () => {
            playUiSfx('click');
            returnToMenu();
        });
    }

    if (closeHelpBtn) {
        closeHelpBtn.addEventListener('click', () => setHelpOpen(false));
    }

    if (helpOverlay) {
        helpOverlay.addEventListener('click', (e) => {
            if (e.target === helpOverlay) setHelpOpen(false);
        });
    }

    if (dismissOrientBtn && orientWarning) {
        dismissOrientBtn.addEventListener('click', () => {
            orientWarning.classList.add('dismissed');
            playUiSfx('click');
        });
    }

    document.addEventListener('visibilitychange', () => {
        if (document.hidden && !paused && !isOnlineActive() && matchState !== 'menu' && matchState !== 'gameover') {
            setPaused(true);
        }
    });

    // ----- ONLINE 2P MULTIPLAYER (CGMP) -----
    function mpRefreshHud() {
        if (!isOnlineActive()) return;
        const players = CGMP.getPlayers();
        const hostSide = CGMP.isHost();
        const localName = players.local ? players.local.name : (hostSide ? 'Host' : 'Guest');
        const peerName = players.peer ? players.peer.name : 'Rival';

        CGMP.setHud({
            localLabel: `${localName} (${hostSide ? 'Left' : 'Right'})`,
            localValue: hostSide ? p1.score : p2.score,
            peerLabel: `${peerName} (${hostSide ? 'Right' : 'Left'})`,
            peerValue: hostSide ? p2.score : p1.score,
            status: `First to ${WINNING_SCORE} · ${speedToKmh(maxPuckSpeed)} km/h max`
        });
    }

    if (window.CGMP && typeof CGMP.register === 'function') {
        CGMP.register({
            id: 'airhockey',
            name: 'Air Hockey',
            href: 'games/airhockey.html',
            maxPlayers: 2,
            modes: [
                {
                    id: '1v1',
                    label: '1v1 Online Rink',
                    desc: 'Real-time air hockey duel · Host authoritative physics'
                }
            ],
            options: [
                {
                    id: 'limit',
                    label: 'Winning Score',
                    choices: [
                        { value: '5', label: 'First to 5' },
                        { value: '7', label: 'First to 7' },
                        { value: '11', label: 'First to 11' }
                    ],
                    default: '7'
                }
            ],
            onStart(ctx) {
                WINNING_SCORE = parseInt((ctx.options && ctx.options.limit) || '7', 10) || 7;
                mp.frameTick = 0;
                mp.remoteP2X = P2_HOME.x;
                mp.remoteP2Y = P2_HOME.y;
                mp.remoteP1TargetX = P1_HOME.x;
                mp.remoteP1TargetY = P1_HOME.y;
                mp.remotePuckTargetX = CENTER_X;
                mp.remotePuckTargetY = CENTER_Y;
                mp.hasSnap = false;
                mouseActive = false;

                startMatch();
                mpRefreshHud();
            },
            onMessage(type, payload) {
                if (!payload || typeof payload !== 'object') return;

                if (type === 'p2' && isOnlineHost()) {
                    if (typeof payload.x === 'number' && typeof payload.y === 'number') {
                        const clamped = clampMalletToHalf(payload.x, payload.y, 2);
                        mp.remoteP2X = clamped.x;
                        mp.remoteP2Y = clamped.y;
                    }
                    return;
                }

                if (type === 'snap' && isOnlineGuest()) {
                    mp.hasSnap = true;
                    if (typeof payload.p1x === 'number') mp.remoteP1TargetX = payload.p1x;
                    if (typeof payload.p1y === 'number') mp.remoteP1TargetY = payload.p1y;
                    if (typeof payload.px === 'number') mp.remotePuckTargetX = payload.px;
                    if (typeof payload.py === 'number') mp.remotePuckTargetY = payload.py;
                    if (typeof payload.pvx === 'number') puck.vx = payload.pvx;
                    if (typeof payload.pvy === 'number') puck.vy = payload.pvy;

                    if (
                        typeof payload.px === 'number' &&
                        typeof payload.py === 'number' &&
                        ((payload.st === 'countdown' && matchState !== 'countdown') ||
                            Math.hypot(payload.px - puck.x, payload.py - puck.y) > 140)
                    ) {
                        puck.x = payload.px;
                        puck.y = payload.py;
                        puck.trail = [];
                    }

                    // Reconcile local P2 gently only if authoritatively diverged (e.g. face-off reset)
                    if (typeof payload.p2x === 'number' && typeof payload.p2y === 'number') {
                        if (payload.st === 'goal' || Math.hypot(payload.p2x - p2.x, payload.p2y - p2.y) > 95) {
                            p2.x += (payload.p2x - p2.x) * 0.35;
                            p2.y += (payload.p2y - p2.y) * 0.35;
                        }
                    }

                    p1.score = payload.s1 || 0;
                    p2.score = payload.s2 || 0;
                    if (typeof payload.st === 'string') matchState = payload.st;
                    if (typeof payload.cd === 'number') countdownFrames = payload.cd;
                    if (typeof payload.topSpd === 'number') maxPuckSpeed = payload.topSpd;
                    if (typeof payload.hits === 'number') totalHits = payload.hits;

                    syncHud();
                    mpRefreshHud();
                    return;
                }

                if (type === 'fx' && isOnlineGuest()) {
                    const pal = getPalette();
                    if (payload.kind === 'clack') {
                        const intensity = Number(payload.i) || 0.5;
                        const col = payload.side === 1 ? pal.p1 : pal.p2;
                        playClack(intensity);
                        emitSparks(payload.x || puck.x, payload.y || puck.y, col, Math.round(6 + intensity * 12), 0.7 + intensity * 0.65);
                        if (payload.hard) {
                            addRing(payload.x || puck.x, payload.y || puck.y, 48 + intensity * 26, col, 2.5);
                            if (theme.motion === 'on') shakePower = Math.max(shakePower, 4.5);
                        }
                    } else if (payload.kind === 'rim') {
                        const intensity = Number(payload.i) || 0.4;
                        playRim(intensity);
                        emitSparks(payload.x || puck.x, payload.y || puck.y, pal.isLight ? '#475569' : '#bae6fd', Math.round(4 + intensity * 6), 0.75);
                    } else if (payload.kind === 'post') {
                        playPost();
                        if (typeof payload.idx === 'number' && GOAL_POSTS[payload.idx]) {
                            GOAL_POSTS[payload.idx].flash = 1.0;
                        }
                        emitSparks(payload.x || puck.x, payload.y || puck.y, '#fbbf24', 10, 0.9);
                    } else if (payload.kind === 'goal') {
                        triggerGoalEffects(payload.scorer === 2 ? 2 : 1, payload.x || CENTER_X, payload.y || CENTER_Y);
                    } else if (payload.kind === 'airjet') {
                        emitAirJet(payload.x || puck.x, payload.y || puck.y, payload.dx || 0, payload.dy || 0);
                        playRim(0.32);
                    } else if (payload.kind === 'cd') {
                        playCountdown(Boolean(payload.f));
                        if (payload.f) {
                            goBannerFrames = 26;
                            addRing(puck.x, puck.y, 72, pal.countdownRing, 3);
                        }
                    }
                    return;
                }

                if (type === 'end' && isOnlineGuest()) {
                    finishOnlineMatch(
                        Boolean(payload.hostWon),
                        payload.s1 || 0,
                        payload.s2 || 0,
                        payload.topSpd || speedToKmh(maxPuckSpeed),
                        payload.hits || totalHits
                    );
                }
            },
            onPeerLeave() {
                mp.hasSnap = false;
                touchBindings.clear();
                if (matchState !== 'menu') {
                    returnToMenu();
                }
            },
            onExit() {
                mp.hasSnap = false;
                gameMode = 'ai';
                returnToMenu();
            }
        });
    }

    // ----- FIXED-TIMESTEP 60Hz MAIN LOOP -----
    const FIXED_STEP = 1000 / 60;
    let lastTime = 0;
    let accumulator = 0;

    function loop(timestamp) {
        if (!lastTime) lastTime = timestamp;
        const dt = Math.min(80, Math.max(0, timestamp - lastTime));
        lastTime = timestamp;
        accumulator += dt;

        while (accumulator >= FIXED_STEP) {
            updateStep();
            accumulator -= FIXED_STEP;
        }

        draw();
        requestAnimationFrame(loop);
    }

    // ----- INITIALIZATION -----
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', () => setTimeout(resize, 120));

    resize();
    placeFaceOff(0);
    syncModeButtons();
    syncHud();
    requestAnimationFrame(loop);
})();
