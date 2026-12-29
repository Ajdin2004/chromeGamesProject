(function () {
    'use strict';

    /* ============================================================
       TANK BATTLE · TACTICAL RICOCHET ARENA (games/tankbattle.js)
       20x14 tile arena (960x672), 6 handcrafted maps, swept ricochet
       ballistics, 5 escalating AI classes, power-ups, procedural
       Web Audio SFX, dual-stick touch controls & 2-4P CGMP online.
       ============================================================ */

    const COLS = 20;
    const ROWS = 14;
    const TILE = 48;
    const ARENA_W = COLS * TILE; // 960
    const ARENA_H = ROWS * TILE; // 672

    const TILE_FLOOR = 0;
    const TILE_WALL = 1;
    const TILE_CRATE = 2;
    const TILE_BRICK = 3;
    const TILE_TRENCH = 4;

    const TANK_R = 15.5;
    const HEAVY_R = 17.5;
    const SHELL_R = 4.2;

    const STATE_START = 0;
    const STATE_PLAYING = 1;
    const STATE_GAMEOVER = 2;

    const HIGH_SCORE_KEY = 'tankbattle_highscore';
    const PLAYER_COLORS = ['#22c55e', '#38bdf8', '#f59e0b', '#e879f9'];
    const PLAYER_DARKS = ['#15803d', '#0369a1', '#b45309', '#a21caf'];

    const isTouchCapable = (function () {
        try {
            return window.matchMedia('(pointer: coarse)').matches || ('ontouchstart' in window);
        } catch (e) {
            return false;
        }
    })();

    /* ---------- DOM REFERENCES ---------- */
    const $ = (id) => document.getElementById(id);

    const wrapper = $('gameWrapper');
    const canvas = $('gameCanvas');
    const ctx = canvas ? canvas.getContext('2d') : null;
    if (!canvas || !ctx || !wrapper) return;

    const scoreDisplay = $('scoreDisplay');
    const highDisplay = $('highDisplay');
    const waveDisplay = $('waveDisplay');
    const mapDisplay = $('mapDisplay');
    const livesDisplay = $('livesDisplay');
    const ammoDisplay = $('ammoDisplay');
    const powerupPill = $('powerupPill');
    const powerupLabel = $('powerupLabel');
    const powerupFill = $('powerupFill');

    const touchControls = $('touchControls');
    const moveStickZone = $('moveStickZone');
    const moveStickBase = $('moveStickBase');
    const moveStickKnob = $('moveStickKnob');
    const aimStickZone = $('aimStickZone');
    const aimStickBase = $('aimStickBase');
    const aimStickKnob = $('aimStickKnob');
    const touchFireBtn = $('touchFireBtn');

    const startOverlay = $('startOverlay');
    const startBestScore = $('startBestScore');
    const modeCampaignBtn = $('modeCampaignBtn');
    const modeEndlessBtn = $('modeEndlessBtn');
    const modeMpBtn = $('modeMpBtn');
    const mapSelect = $('mapSelect');
    const startBtn = $('startBtn');
    const startHelpBtn = $('startHelpBtn');

    const pauseOverlay = $('pauseOverlay');
    const pauseScoreEl = $('pauseScore');
    const pauseBestEl = $('pauseBest');
    const pauseWaveEl = $('pauseWave');
    const pauseKillsEl = $('pauseKills');
    const resumeBtn = $('resumeBtn');
    const restartBtn = $('restartBtn');
    const quitToMenuBtn = $('quitToMenuBtn');

    const gameOverOverlay = $('gameOverOverlay');
    const gameOverTitle = $('gameOverTitle');
    const gameOverSub = $('gameOverSub');
    const newBestBadge = $('newBestBadge');
    const finalScoreEl = $('finalScore');
    const finalBestEl = $('finalBest');
    const finalWaveEl = $('finalWave');
    const finalKillsEl = $('finalKills');
    const finalBankShotsEl = $('finalBankShots');
    const finalAccuracyEl = $('finalAccuracy');
    const playAgainBtn = $('playAgainBtn');
    const gameOverMenuBtn = $('gameOverMenuBtn');

    const helpOverlay = $('helpOverlay');
    const closeHelpBtn = $('closeHelpBtn');
    const helpDoneBtn = $('helpDoneBtn');

    /* ---------- STORAGE HELPERS ---------- */
    function safeGetStorage(key, fallback) {
        try {
            const v = localStorage.getItem(key);
            return v === null ? fallback : v;
        } catch (e) {
            return fallback;
        }
    }

    function safeSetStorage(key, value) {
        try {
            localStorage.setItem(key, String(value));
        } catch (e) { /* ignore */ }
    }

    /* ---------- THEME SYNC (ALL 7 CHROMIUM GAMES THEMES) ---------- */
    let theme = (window.CG && typeof window.CG.getTheme === 'function')
        ? window.CG.getTheme()
        : {
            bg: 'stars', isLight: false, accent: '#e4572e', motion: 'on',
            bg0: '#080d18', bg1: '#101827', bg2: '#172235',
            surface: '#172235', ink: '#eef3f8', inkMuted: '#a2afc0', line: '#2d405b'
        };

    if (window.CG && typeof window.CG.onThemeChange === 'function') {
        window.CG.onThemeChange((next) => {
            if (next) theme = next;
        });
    }

    function getPalette() {
        const bgName = theme.bg || 'stars';
        if (theme.isLight) {
            if (bgName === 'sepia') {
                return {
                    outer: theme.bg0 || '#d8c9a8',
                    floorA: '#e4d8bc',
                    floorB: '#dfd1b3',
                    gridLine: 'rgba(65, 52, 30, 0.10)',
                    arenaBorder: '#7c6a4a',
                    wallTop: '#7a6c56',
                    wallFace: '#5d513e',
                    wallHi: '#9b8b72',
                    wallStroke: '#3a3122',
                    wallRivet: '#453b2c',
                    crateFill: '#b57b3c',
                    cratePlank: '#935f29',
                    crateHi: '#d49c5d',
                    crateStroke: '#4c3012',
                    brickFill: '#b45338',
                    brickMortar: '#d8c8ae',
                    brickCrack: '#291711',
                    brickStroke: '#572416',
                    trenchBg: '#3b3325',
                    trenchRim: '#5c503a',
                    trenchHatch: 'rgba(20, 16, 10, 0.35)',
                    shadow: 'rgba(42, 33, 18, 0.24)',
                    tread: 'rgba(55, 44, 24, 0.16)',
                    scorch: 'rgba(35, 28, 18, 0.28)',
                    sight: 'rgba(28, 24, 18, 0.42)',
                    sightBounce: 'rgba(180, 62, 26, 0.50)',
                    crosshair: theme.accent || '#c73e1d',
                    bannerBg: 'rgba(242, 232, 208, 0.92)',
                    bannerInk: '#262015',
                    bannerSub: '#665a45',
                    nameTagBg: 'rgba(246, 238, 218, 0.85)',
                    nameTagInk: '#231d13'
                };
            }
            if (bgName === 'grain') {
                return {
                    outer: theme.bg0 || '#ece7da',
                    floorA: '#f2ede0',
                    floorB: '#eae4d4',
                    gridLine: 'rgba(55, 48, 34, 0.09)',
                    arenaBorder: '#575040',
                    wallTop: '#6c6658',
                    wallFace: '#4f4a3f',
                    wallHi: '#8a8372',
                    wallStroke: '#2b2720',
                    wallRivet: '#3b372e',
                    crateFill: '#b87d3e',
                    cratePlank: '#96612a',
                    crateHi: '#d8a164',
                    crateStroke: '#4a2f14',
                    brickFill: '#b85038',
                    brickMortar: '#dfd7c6',
                    brickCrack: '#261410',
                    brickStroke: '#572216',
                    trenchBg: '#2f2b22',
                    trenchRim: '#554e3f',
                    trenchHatch: 'rgba(15, 13, 9, 0.38)',
                    shadow: 'rgba(36, 31, 22, 0.22)',
                    tread: 'rgba(48, 42, 30, 0.14)',
                    scorch: 'rgba(32, 28, 20, 0.26)',
                    sight: 'rgba(28, 25, 19, 0.40)',
                    sightBounce: 'rgba(190, 66, 30, 0.48)',
                    crosshair: theme.accent || '#e4572e',
                    bannerBg: 'rgba(250, 246, 236, 0.92)',
                    bannerInk: '#262219',
                    bannerSub: '#6e6654',
                    nameTagBg: 'rgba(252, 249, 240, 0.86)',
                    nameTagInk: '#262219'
                };
            }
            // editorial light default
            return {
                outer: theme.bg0 || '#f2f0ea',
                floorA: '#f7f5f0',
                floorB: '#efece5',
                gridLine: 'rgba(20, 22, 26, 0.08)',
                arenaBorder: '#2c2f36',
                wallTop: '#565e6b',
                wallFace: '#3d444f',
                wallHi: '#747e8f',
                wallStroke: '#1c1f24',
                wallRivet: '#2a2f37',
                crateFill: '#c0823d',
                cratePlank: '#996429',
                crateHi: '#dea462',
                crateStroke: '#4d3011',
                brickFill: '#bd4f38',
                brickMortar: '#e6e1d7',
                brickCrack: '#24120e',
                brickStroke: '#5b2216',
                trenchBg: '#23262d',
                trenchRim: '#4a505c',
                trenchHatch: 'rgba(10, 12, 16, 0.42)',
                shadow: 'rgba(20, 22, 26, 0.20)',
                tread: 'rgba(28, 30, 36, 0.13)',
                scorch: 'rgba(22, 24, 28, 0.24)',
                sight: 'rgba(23, 24, 26, 0.38)',
                sightBounce: 'rgba(199, 62, 29, 0.50)',
                crosshair: theme.accent || '#e4572e',
                bannerBg: 'rgba(255, 254, 250, 0.92)',
                bannerInk: '#17181a',
                bannerSub: '#5c5f65',
                nameTagBg: 'rgba(255, 255, 255, 0.86)',
                nameTagInk: '#17181a'
            };
        }

        // Dark themes: stars, charcoal, oled, slate
        const isOled = bgName === 'oled';
        const isSlate = bgName === 'slate';
        const isCharcoal = bgName === 'charcoal';

        return {
            outer: theme.bg0 || (isOled ? '#000000' : '#080d18'),
            floorA: isOled ? '#0b0c10' : isSlate ? '#262c36' : isCharcoal ? '#17181d' : '#111a2c',
            floorB: isOled ? '#0f1117' : isSlate ? '#2c333f' : isCharcoal ? '#1c1d23' : '#152035',
            gridLine: isOled ? 'rgba(255,255,255,0.055)' : 'rgba(190, 215, 245, 0.065)',
            arenaBorder: theme.line || '#334866',
            wallTop: isOled ? '#2a2e38' : isSlate ? '#4d5666' : isCharcoal ? '#393b44' : '#334663',
            wallFace: isOled ? '#191c24' : isSlate ? '#38404d' : isCharcoal ? '#26282f' : '#223149',
            wallHi: isOled ? '#434a5a' : isSlate ? '#687387' : isCharcoal ? '#525562' : '#4f6a91',
            wallStroke: '#090d14',
            wallRivet: isOled ? '#12151c' : '#182436',
            crateFill: '#b57432',
            cratePlank: '#8c551f',
            crateHi: '#d99852',
            crateStroke: '#382008',
            brickFill: '#b64632',
            brickMortar: '#2c1e1a',
            brickCrack: '#110907',
            brickStroke: '#3a160f',
            trenchBg: isOled ? '#020305' : '#060a12',
            trenchRim: isOled ? '#20242f' : '#24344d',
            trenchHatch: 'rgba(130, 170, 220, 0.09)',
            shadow: 'rgba(0, 0, 0, 0.42)',
            tread: 'rgba(0, 0, 0, 0.25)',
            scorch: 'rgba(0, 0, 0, 0.42)',
            sight: 'rgba(238, 243, 248, 0.36)',
            sightBounce: 'rgba(250, 204, 21, 0.50)',
            crosshair: theme.accent || '#e4572e',
            bannerBg: isOled ? 'rgba(8, 9, 12, 0.90)' : 'rgba(12, 18, 30, 0.90)',
            bannerInk: theme.ink || '#eef3f8',
            bannerSub: theme.inkMuted || '#a2afc0',
            nameTagBg: 'rgba(9, 13, 22, 0.80)',
            nameTagInk: '#eef3f8'
        };
    }

    /* ---------- PROCEDURAL WEB AUDIO ENGINE ---------- */
    let fallbackAudioCtx = null;
    let fallbackNoiseBuf = null;
    const sfxCooldowns = {};

    function isAudioMuted() {
        if (window.CG && typeof window.CG.isMuted === 'function') {
            return Boolean(window.CG.isMuted());
        }
        return safeGetStorage('sfx_muted', '0') === '1';
    }

    function getAudioVolume() {
        if (window.CG && typeof window.CG.getVolume === 'function') {
            const v = window.CG.getVolume();
            return isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.7;
        }
        const raw = parseFloat(safeGetStorage('cg_volume', '0.7'));
        return isFinite(raw) ? Math.max(0, Math.min(1, raw)) : 0.7;
    }

    function getAudioOut() {
        if (isAudioMuted()) return null;
        const vol = getAudioVolume();
        if (vol <= 0) return null;

        if (window.CG && window.CG.audio && typeof window.CG.audio.getContext === 'function') {
            const ac = window.CG.audio.getContext();
            const bus = typeof window.CG.audio.getBus === 'function' ? window.CG.audio.getBus() : null;
            if (ac && bus) {
                return { ac, dest: bus, scale: 1.0 };
            }
        }
        if (!fallbackAudioCtx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (AC) {
                try { fallbackAudioCtx = new AC(); } catch (e) { return null; }
            }
        }
        if (!fallbackAudioCtx) return null;
        if (fallbackAudioCtx.state === 'suspended') {
            try { fallbackAudioCtx.resume().catch(() => {}); } catch (e) { /* ignore */ }
        }
        return { ac: fallbackAudioCtx, dest: fallbackAudioCtx.destination, scale: vol * 0.35 };
    }

    function getNoiseBuf(ac) {
        if (fallbackNoiseBuf && fallbackNoiseBuf.sampleRate === ac.sampleRate) return fallbackNoiseBuf;
        try {
            const len = Math.floor(ac.sampleRate * 0.5);
            const buf = ac.createBuffer(1, len, ac.sampleRate);
            const data = buf.getChannelData(0);
            for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
            fallbackNoiseBuf = buf;
            return buf;
        } catch (e) {
            return null;
        }
    }

    function synthTone(out, freq, endFreq, dur, type, gainVal, delay) {
        try {
            const t0 = out.ac.currentTime + (delay || 0);
            const osc = out.ac.createOscillator();
            const g = out.ac.createGain();
            osc.type = type || 'triangle';
            osc.frequency.setValueAtTime(Math.max(25, freq), t0);
            if (endFreq && endFreq !== freq) {
                osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), t0 + dur);
            }
            const peak = Math.max(0.001, (gainVal || 0.1) * out.scale);
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.linearRampToValueAtTime(peak, t0 + 0.006);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
            osc.connect(g);
            g.connect(out.dest);
            osc.start(t0);
            osc.stop(t0 + dur + 0.02);
        } catch (e) { /* ignore */ }
    }

    function synthNoise(out, dur, filterType, freqStart, freqEnd, gainVal, delay, q) {
        const buf = getNoiseBuf(out.ac);
        if (!buf) return;
        try {
            const t0 = out.ac.currentTime + (delay || 0);
            const src = out.ac.createBufferSource();
            src.buffer = buf;
            const flt = out.ac.createBiquadFilter();
            flt.type = filterType || 'lowpass';
            flt.frequency.setValueAtTime(Math.max(60, freqStart || 1000), t0);
            if (freqEnd && freqEnd !== freqStart) {
                flt.frequency.exponentialRampToValueAtTime(Math.max(60, freqEnd), t0 + dur);
            }
            if (q) flt.Q.setValueAtTime(q, t0);
            const g = out.ac.createGain();
            const peak = Math.max(0.001, (gainVal || 0.08) * out.scale);
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.linearRampToValueAtTime(peak, t0 + 0.005);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
            src.connect(flt);
            flt.connect(g);
            g.connect(out.dest);
            src.start(t0);
            src.stop(t0 + dur + 0.02);
        } catch (e) { /* ignore */ }
    }

    function canPlaySfx(key, minMs) {
        const now = performance.now();
        if (sfxCooldowns[key] && now - sfxCooldowns[key] < minMs) return false;
        sfxCooldowns[key] = now;
        return true;
    }

    function playSound(kind, param) {
        const out = getAudioOut();
        if (!out) return;

        switch (kind) {
            case 'fire':
                if (!canPlaySfx('fire', 35)) return;
                synthTone(out, param ? 150 : 195, 52, 0.12, 'triangle', 0.16, 0);
                synthNoise(out, 0.08, 'bandpass', 1200, 320, 0.11, 0, 1.2);
                break;
            case 'ricochet': {
                if (!canPlaySfx('ricochet', 28)) return;
                const b = Math.min(3, Math.max(1, Number(param) || 1));
                const base = 760 + b * 240;
                synthTone(out, base, base * 1.42, 0.095, 'triangle', 0.11, 0);
                synthTone(out, base * 1.5, base * 1.9, 0.075, 'sine', 0.06, 0.01);
                break;
            }
            case 'crate':
                if (!canPlaySfx('crate', 40)) return;
                synthTone(out, 210, 75, 0.11, 'square', 0.08, 0);
                synthNoise(out, 0.14, 'bandpass', 950, 260, 0.13, 0, 1.4);
                break;
            case 'brickCrack':
                if (!canPlaySfx('brickCrack', 40)) return;
                synthTone(out, 320, 140, 0.08, 'triangle', 0.09, 0);
                synthNoise(out, 0.07, 'highpass', 1600, 900, 0.08, 0, 1.0);
                break;
            case 'brickBreak':
                if (!canPlaySfx('brickBreak', 45)) return;
                synthTone(out, 140, 46, 0.17, 'sawtooth', 0.10, 0);
                synthNoise(out, 0.20, 'lowpass', 1100, 220, 0.14, 0, 0.8);
                break;
            case 'armorHit':
                if (!canPlaySfx('armorHit', 45)) return;
                synthTone(out, 540, 290, 0.09, 'square', 0.08, 0);
                synthTone(out, 810, 620, 0.06, 'triangle', 0.06, 0.015);
                break;
            case 'shieldDeflect':
                if (!canPlaySfx('shieldDeflect', 60)) return;
                synthTone(out, 520, 1240, 0.16, 'sine', 0.12, 0);
                synthTone(out, 880, 1520, 0.12, 'triangle', 0.08, 0.03);
                break;
            case 'shellClash':
                if (!canPlaySfx('shellClash', 35)) return;
                synthTone(out, 1320, 920, 0.07, 'sine', 0.09, 0);
                synthNoise(out, 0.05, 'highpass', 2400, 1800, 0.07, 0, 1.5);
                break;
            case 'explosion':
                if (!canPlaySfx('explosion', 55)) return;
                synthTone(out, 118, 28, 0.34, 'sawtooth', 0.18, 0);
                synthTone(out, 78, 24, 0.38, 'triangle', 0.15, 0.02);
                synthNoise(out, 0.34, 'lowpass', 900, 110, 0.19, 0, 0.7);
                break;
            case 'powerup':
                if (!canPlaySfx('powerup', 50)) return;
                synthTone(out, 523.25, 523.25, 0.08, 'triangle', 0.10, 0);
                synthTone(out, 659.25, 659.25, 0.08, 'triangle', 0.10, 0.055);
                synthTone(out, 1046.5, 1046.5, 0.15, 'sine', 0.12, 0.11);
                break;
            case 'bankShot':
                if (!canPlaySfx('bankShot', 60)) return;
                synthTone(out, 880, 880, 0.08, 'sine', 0.10, 0);
                synthTone(out, 1318.5, 1318.5, 0.14, 'sine', 0.11, 0.06);
                break;
            case 'waveClear':
                synthTone(out, 523.25, 523.25, 0.11, 'triangle', 0.11, 0);
                synthTone(out, 659.25, 659.25, 0.11, 'triangle', 0.11, 0.08);
                synthTone(out, 783.99, 783.99, 0.12, 'triangle', 0.11, 0.16);
                synthTone(out, 1046.5, 1046.5, 0.28, 'sine', 0.13, 0.24);
                break;
            case 'gameOver':
                synthTone(out, 311.13, 277.18, 0.18, 'triangle', 0.12, 0);
                synthTone(out, 261.63, 220.0, 0.22, 'triangle', 0.12, 0.18);
                synthTone(out, 196.0, 146.83, 0.36, 'sawtooth', 0.09, 0.38);
                break;
            case 'wallDull':
                if (!canPlaySfx('wallDull', 35)) return;
                synthTone(out, 160, 72, 0.06, 'triangle', 0.07, 0);
                break;
        }
    }

    /* ---------- 6 HANDCRAFTED SYMMETRICAL MAPS (20x14) ---------- */
    // 0: Floor | 1: Steel Wall | 2: Wooden Crate (1 HP) | 3: Brick Wall (2 HP) | 4: Trench (shells fly over)
    const MAPS = [
        {
            name: 'Courtyard',
            rows: [
                '11111111111111111111',
                '10000000200200000001',
                '10003300000000330001',
                '10003000100100030001',
                '10200000000000000201',
                '10000110022001100001',
                '12000100000000100021',
                '12000100000000100021',
                '10000110022001100001',
                '10200000000000000201',
                '10003000100100030001',
                '10003300000000330001',
                '10000000200200000001',
                '11111111111111111111'
            ],
            playerSpawns: [[2, 2], [17, 11], [17, 2], [2, 11]],
            enemySpawns: [[17, 2], [17, 11], [2, 11], [9, 6], [10, 7], [9, 1], [10, 12], [15, 6], [4, 7]]
        },
        {
            name: 'Crossfire',
            rows: [
                '11111111111111111111',
                '10000000044000000001',
                '10000200044000200001',
                '10033000000000033001',
                '10030001000010003001',
                '10000000000000000001',
                '14400000044000000441',
                '14400000044000000441',
                '10000000000000000001',
                '10030001000010003001',
                '10033000000000033001',
                '10000200044000200001',
                '10000000044000000001',
                '11111111111111111111'
            ],
            playerSpawns: [[2, 2], [17, 11], [17, 2], [2, 11]],
            enemySpawns: [[17, 2], [17, 11], [2, 11], [13, 5], [13, 8], [6, 8], [15, 5], [9, 3], [10, 10]]
        },
        {
            name: 'Labyrinth',
            rows: [
                '11111111111111111111',
                '10000100000000100001',
                '10000100200200100001',
                '10010300111100301001',
                '10010000000000001001',
                '10011100033000111001',
                '10000000000000000001',
                '10000000000000000001',
                '10011100033000111001',
                '10010000000000001001',
                '10010300111100301001',
                '10000100200200100001',
                '10000100000000100001',
                '11111111111111111111'
            ],
            playerSpawns: [[2, 2], [17, 11], [17, 2], [2, 11]],
            enemySpawns: [[17, 2], [17, 11], [2, 11], [9, 6], [10, 7], [9, 1], [10, 12], [14, 6], [5, 7]]
        },
        {
            name: 'Citadel',
            rows: [
                '11111111111111111111',
                '10000000000000000001',
                '10000444000044400001',
                '10020000000000002001',
                '10000111300311100001',
                '10000100000000100001',
                '10030300022000303001',
                '10030300022000303001',
                '10000100000000100001',
                '10000111300311100001',
                '10020000000000002001',
                '10000444000044400001',
                '10000000000000000001',
                '11111111111111111111'
            ],
            playerSpawns: [[2, 2], [17, 11], [17, 2], [2, 11]],
            enemySpawns: [[17, 2], [17, 11], [2, 11], [9, 5], [10, 8], [9, 1], [10, 12], [17, 6], [12, 6]]
        },
        {
            name: 'Twin Bridges',
            rows: [
                '11111111111111111111',
                '10000040000004000001',
                '10000040011004000001',
                '10010000000000001001',
                '10000020000002000001',
                '10000040033004000001',
                '10020040000004002001',
                '10020040000004002001',
                '10000040033004000001',
                '10000020000002000001',
                '10010000000000001001',
                '10000040011004000001',
                '10000040000004000001',
                '11111111111111111111'
            ],
            playerSpawns: [[2, 2], [17, 11], [17, 2], [2, 11]],
            enemySpawns: [[17, 2], [17, 11], [2, 11], [9, 6], [10, 7], [9, 3], [10, 10], [17, 6], [11, 1]]
        },
        {
            name: 'Ricochet Ring',
            rows: [
                '11111111111111111111',
                '10000000000000000001',
                '10001000111100010001',
                '10000000000000000001',
                '10100020000002000101',
                '10100000300300000101',
                '10000100000000100001',
                '10000100000000100001',
                '10100000300300000101',
                '10100020000002000101',
                '10000000000000000001',
                '10001000111100010001',
                '10000000000000000001',
                '11111111111111111111'
            ],
            playerSpawns: [[2, 2], [17, 11], [17, 2], [2, 11]],
            enemySpawns: [[17, 2], [17, 11], [2, 11], [9, 6], [10, 7], [9, 1], [10, 12], [15, 6], [4, 7]]
        }
    ];

    /* ---------- ENEMY ARCHETYPES & CAMPAIGN WAVES ---------- */
    const ENEMY_SPECS = {
        sentry: {
            name: 'Sentry', hp: 1, score: 100, speed: 0, r: TANK_R,
            color: '#84a942', dark: '#546e26', turret: '#a3c95b',
            shellSpeed: 280, maxBounces: 1, fireCd: 1.9, maxAmmo: 2
        },
        patrol: {
            name: 'Patrol', hp: 1, score: 150, speed: 84, r: TANK_R,
            color: '#2dd4bf', dark: '#0f766e', turret: '#5eead4',
            shellSpeed: 300, maxBounces: 1, fireCd: 1.75, maxAmmo: 2
        },
        rusher: {
            name: 'Rusher', hp: 1, score: 200, speed: 132, r: TANK_R,
            color: '#f59e0b', dark: '#b45309', turret: '#fbbf24',
            shellSpeed: 325, maxBounces: 1, fireCd: 1.35, maxAmmo: 3
        },
        sniper: {
            name: 'Sniper', hp: 2, score: 350, speed: 62, r: TANK_R,
            color: '#e11d48', dark: '#881337', turret: '#fb7185',
            shellSpeed: 445, maxBounces: 2, fireCd: 2.35, maxAmmo: 2
        },
        heavy: {
            name: 'Juggernaut', hp: 3, score: 500, speed: 58, r: HEAVY_R,
            color: '#eab308', dark: '#713f12', turret: '#fde047',
            shellSpeed: 315, maxBounces: 1, fireCd: 2.05, maxAmmo: 4
        }
    };

    const CAMPAIGN_WAVES = [
        ['sentry', 'sentry', 'patrol'],
        ['sentry', 'patrol', 'patrol', 'patrol'],
        ['sentry', 'patrol', 'patrol', 'rusher'],
        ['patrol', 'rusher', 'rusher', 'heavy'],
        ['sentry', 'patrol', 'sniper', 'rusher', 'rusher'],
        ['patrol', 'sniper', 'sniper', 'rusher', 'heavy'],
        ['sentry', 'patrol', 'rusher', 'rusher', 'sniper', 'heavy'],
        ['patrol', 'patrol', 'rusher', 'sniper', 'sniper', 'heavy'],
        ['rusher', 'rusher', 'rusher', 'sniper', 'heavy', 'heavy'],
        ['sentry', 'patrol', 'rusher', 'sniper', 'sniper', 'heavy', 'heavy'],
        ['patrol', 'rusher', 'rusher', 'sniper', 'sniper', 'sniper', 'heavy'],
        ['rusher', 'rusher', 'sniper', 'sniper', 'heavy', 'heavy', 'heavy']
    ];

    const POWERUP_DEFS = {
        rapid:  { type: 'rapid',  label: '⚡ RAPID FIRE', color: '#f59e0b', icon: '⚡', duration: 9 },
        shield: { type: 'shield', label: '🛡️ SHIELD',     color: '#38bdf8', icon: '🛡️', duration: 12 },
        speed:  { type: 'speed',  label: '💨 TURBO',      color: '#22c55e', icon: '💨', duration: 9 },
        life:   { type: 'life',   label: '❤️ REPAIR',     color: '#ef4444', icon: '❤️', duration: 0 }
    };

    /* ---------- CANVAS LAYOUT & COORDINATE MAPPING ---------- */
    let renderScale = 1;
    let renderOffsetX = 0;
    let renderOffsetY = 0;
    let dpr = 1;

    function resize() {
        const rect = wrapper.getBoundingClientRect();
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.max(1, Math.round(rect.width * dpr));
        const h = Math.max(1, Math.round(rect.height * dpr));
        if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
        }
        // Leave subtle breathing room around the 960x672 arena for HUD pills
        const padX = Math.max(8, rect.width * 0.015) * dpr;
        const padTop = Math.max(46, rect.height * 0.06) * dpr;
        const padBottom = (isTouchCapable ? 14 : 10) * dpr;
        const availW = Math.max(100, w - padX * 2);
        const availH = Math.max(100, h - padTop - padBottom);
        renderScale = Math.min(availW / ARENA_W, availH / ARENA_H);
        renderOffsetX = (w - ARENA_W * renderScale) / 2;
        renderOffsetY = padTop + (availH - ARENA_H * renderScale) / 2;
    }

    function clientToArena(clientX, clientY) {
        const rect = canvas.getBoundingClientRect();
        const cx = (clientX - rect.left) * (canvas.width / Math.max(1, rect.width));
        const cy = (clientY - rect.top) * (canvas.height / Math.max(1, rect.height));
        return {
            x: (cx - renderOffsetX) / Math.max(0.0001, renderScale),
            y: (cy - renderOffsetY) / Math.max(0.0001, renderScale)
        };
    }

    /* ---------- CORE SIMULATION STATE ---------- */
    let gameState = STATE_START;
    let selectedMode = 'campaign'; // 'campaign' | 'endless'
    let selectedStartMap = 0;
    let paused = false;
    let helpOpen = false;
    let nextEntityId = 1;

    let highScore = Math.max(0, parseInt(safeGetStorage(HIGH_SCORE_KEY, '0'), 10) || 0);
    let score = 0;
    let lives = 3;
    let wave = 1;
    let currentMapIdx = 0;
    let kills = 0;
    let bankShots = 0;
    let shotsFired = 0;
    let shotsHit = 0;
    let isNewBest = false;

    let grid = [];
    let tileHp = [];
    let players = [];
    let enemies = [];
    let shells = [];
    let powerups = [];
    let particles = [];
    let treads = [];
    let scorches = [];
    let popups = [];

    let waveGraceTimer = 0;
    let waveClearTimer = 0;
    let powerupCenterTimer = 14;
    let banner = { text: '', sub: '', timer: 0, maxTimer: 2.0 };
    let shake = { power: 0 };

    /* ---------- MULTIPLAYER STATE ---------- */
    const mp = {
        active: false,
        mode: 'versus', // 'versus' | 'coop'
        isHost: false,
        localId: 'local',
        roster: [],
        arenaOpt: 'cycle',
        roundsTarget: 3,
        roundNum: 1,
        roundEndTimer: 0,
        ended: false,
        rng: null,
        remoteInputs: {},     // peerId -> { mx, my, aim, fire, firePulse, lastFirePulse }
        pendingEvents: [],    // host accumulates one-shot FX/SFX events per snapshot
        lastSnapSent: 0,
        lastInputSent: 0,
        localFirePulse: 0,
        prevLocalFire: false,
        snapPlayers: new Map(), // guest interpolation map
        snapEnemies: new Map(),
        snapShells: [],
        snapPowerups: []
    };

    function simRand() {
        return (mp.active && mp.rng) ? mp.rng() : Math.random();
    }

    /* ---------- INPUT STATE ---------- */
    const keys = {};
    const mouse = { x: ARENA_W / 2, y: ARENA_H / 2, active: false, down: false, justPressed: false };
    const touchInput = {
        move: { id: null, dx: 0, dy: 0 },
        aim: { id: null, dx: 0, dy: 0, mag: 0, angle: 0, hasAim: false },
        fireHeld: false,
        fireJustPressed: false
    };

    /* ---------- GRID & MAP HELPERS ---------- */
    function loadMap(idx) {
        const safeIdx = ((idx % MAPS.length) + MAPS.length) % MAPS.length;
        currentMapIdx = safeIdx;
        const map = MAPS[safeIdx];
        grid = [];
        tileHp = [];
        for (let r = 0; r < ROWS; r++) {
            const rowStr = map.rows[r] || '';
            const gRow = [];
            const hpRow = [];
            for (let c = 0; c < COLS; c++) {
                const ch = rowStr.charCodeAt(c) - 48;
                const code = (ch >= 0 && ch <= 4) ? ch : (r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1 ? TILE_WALL : TILE_FLOOR);
                gRow.push(code);
                hpRow.push(code === TILE_BRICK ? 2 : (code === TILE_CRATE ? 1 : 0));
            }
            grid.push(gRow);
            tileHp.push(hpRow);
        }
        treads = [];
        scorches = [];
        shells = [];
        powerups = [];
        particles = [];
        popups = [];
        if (mapDisplay) mapDisplay.textContent = map.name;
    }

    function encodeGrid() {
        let out = '';
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                const t = grid[r][c];
                if (t === TILE_BRICK && tileHp[r][c] === 1) out += '5';
                else out += String(t);
            }
        }
        return out;
    }

    function decodeGrid(str) {
        if (typeof str !== 'string' || str.length !== ROWS * COLS) return;
        let i = 0;
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                const ch = str.charCodeAt(i++) - 48;
                if (ch === 5) {
                    grid[r][c] = TILE_BRICK;
                    tileHp[r][c] = 1;
                } else {
                    grid[r][c] = ch;
                    tileHp[r][c] = ch === TILE_BRICK ? 2 : (ch === TILE_CRATE ? 1 : 0);
                }
            }
        }
    }

    function tileAt(c, r) {
        if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return TILE_WALL;
        return grid[r][c];
    }

    function isSolidForTank(t) {
        return t === TILE_WALL || t === TILE_CRATE || t === TILE_BRICK || t === TILE_TRENCH;
    }

    function isSolidForShell(t) {
        return t === TILE_WALL || t === TILE_CRATE || t === TILE_BRICK;
    }

    function tileCenter(c, r) {
        return { x: c * TILE + TILE / 2, y: r * TILE + TILE / 2 };
    }

    function findSafeFloorNear(cx, cy) {
        const sc = Math.max(1, Math.min(COLS - 2, Math.floor(cx / TILE)));
        const sr = Math.max(1, Math.min(ROWS - 2, Math.floor(cy / TILE)));
        if (!isSolidForTank(tileAt(sc, sr))) return tileCenter(sc, sr);
        for (let rad = 1; rad <= 5; rad++) {
            for (let dr = -rad; dr <= rad; dr++) {
                for (let dc = -rad; dc <= rad; dc++) {
                    const c = sc + dc;
                    const r = sr + dr;
                    if (c > 0 && c < COLS - 1 && r > 0 && r < ROWS - 1 && !isSolidForTank(tileAt(c, r))) {
                        return tileCenter(c, r);
                    }
                }
            }
        }
        return tileCenter(2, 2);
    }

    /* ---------- MATH HELPERS ---------- */
    function normAngle(a) {
        while (a > Math.PI) a -= Math.PI * 2;
        while (a < -Math.PI) a += Math.PI * 2;
        return a;
    }

    function lerpAngle(a, b, t) {
        const diff = normAngle(b - a);
        return a + diff * t;
    }

    function clamp(v, lo, hi) {
        return v < lo ? lo : (v > hi ? hi : v);
    }

    /* ---------- CIRCLE-AABB COLLISION (SMOOTH AXIS SLIDING) ---------- */
    function resolveTankWallCollision(tank) {
        const r = tank.r;
        for (let pass = 0; pass < 2; pass++) {
            const minC = Math.max(0, Math.floor((tank.x - r) / TILE) - 1);
            const maxC = Math.min(COLS - 1, Math.floor((tank.x + r) / TILE) + 1);
            const minR = Math.max(0, Math.floor((tank.y - r) / TILE) - 1);
            const maxR = Math.min(ROWS - 1, Math.floor((tank.y + r) / TILE) + 1);

            for (let tr = minR; tr <= maxR; tr++) {
                for (let tc = minC; tc <= maxC; tc++) {
                    if (!isSolidForTank(grid[tr][tc])) continue;
                    const rx = tc * TILE;
                    const ry = tr * TILE;
                    const closestX = clamp(tank.x, rx, rx + TILE);
                    const closestY = clamp(tank.y, ry, ry + TILE);
                    const dx = tank.x - closestX;
                    const dy = tank.y - closestY;
                    const d2 = dx * dx + dy * dy;
                    if (d2 < r * r) {
                        if (d2 > 0.0001) {
                            const dist = Math.sqrt(d2);
                            const push = r - dist;
                            tank.x += (dx / dist) * push;
                            tank.y += (dy / dist) * push;
                        } else {
                            // Center inside tile: push out along smallest overlap axis
                            const leftPen = tank.x - rx;
                            const rightPen = (rx + TILE) - tank.x;
                            const topPen = tank.y - ry;
                            const botPen = (ry + TILE) - tank.y;
                            const m = Math.min(leftPen, rightPen, topPen, botPen);
                            if (m === leftPen) tank.x = rx - r;
                            else if (m === rightPen) tank.x = rx + TILE + r;
                            else if (m === topPen) tank.y = ry - r;
                            else tank.y = ry + TILE + r;
                        }
                    }
                }
            }
        }
        tank.x = clamp(tank.x, TILE + r, ARENA_W - TILE - r);
        tank.y = clamp(tank.y, TILE + r, ARENA_H - TILE - r);
    }

    function resolveTankToTankCollisions() {
        const all = [];
        for (let i = 0; i < players.length; i++) if (players[i].alive) all.push(players[i]);
        for (let i = 0; i < enemies.length; i++) if (enemies[i].alive) all.push(enemies[i]);

        for (let i = 0; i < all.length; i++) {
            for (let j = i + 1; j < all.length; j++) {
                const a = all[i];
                const b = all[j];
                const dx = b.x - a.x;
                const dy = b.y - a.y;
                const minD = a.r + b.r;
                const d2 = dx * dx + dy * dy;
                if (d2 < minD * minD) {
                    const dist = Math.sqrt(Math.max(0.0001, d2));
                    const overlap = (minD - dist) * 0.5;
                    const nx = dx / dist;
                    const ny = dy / dist;
                    const aFixed = a.isEnemy && a.type === 'sentry';
                    const bFixed = b.isEnemy && b.type === 'sentry';
                    if (aFixed && !bFixed) {
                        b.x += nx * overlap * 2;
                        b.y += ny * overlap * 2;
                        resolveTankWallCollision(b);
                    } else if (bFixed && !aFixed) {
                        a.x -= nx * overlap * 2;
                        a.y -= ny * overlap * 2;
                        resolveTankWallCollision(a);
                    } else if (!aFixed && !bFixed) {
                        a.x -= nx * overlap;
                        a.y -= ny * overlap;
                        b.x += nx * overlap;
                        b.y += ny * overlap;
                        resolveTankWallCollision(a);
                        resolveTankWallCollision(b);
                    }
                }
            }
        }
    }

    /* ---------- VISUAL EFFECTS & EVENTS ---------- */
    function pushMpEvent(ev) {
        if (mp.active && mp.isHost) {
            mp.pendingEvents.push(ev);
        }
    }

    function addShake(power) {
        if (theme.motion !== 'on') return;
        shake.power = Math.max(shake.power, power);
    }

    function spawnPopup(x, y, text, color) {
        popups.push({
            x, y,
            text,
            color: color || '#facc15',
            life: 1.05,
            maxLife: 1.05
        });
    }

    function spawnBurst(x, y, color, count, speedMin, speedMax, sizeMin, sizeMax, lifeSec) {
        if (theme.motion !== 'on') return;
        for (let i = 0; i < count; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = speedMin + Math.random() * (speedMax - speedMin);
            const sz = sizeMin + Math.random() * (sizeMax - sizeMin);
            const lf = (lifeSec || 0.45) * (0.65 + Math.random() * 0.55);
            particles.push({
                x, y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                size: sz,
                color,
                life: lf,
                maxLife: lf,
                drag: 0.92,
                shape: 'circle'
            });
        }
    }

    function spawnDebris(x, y, colors, count) {
        if (theme.motion !== 'on') return;
        for (let i = 0; i < count; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 45 + Math.random() * 145;
            const lf = 0.4 + Math.random() * 0.35;
            particles.push({
                x, y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                size: 3 + Math.random() * 4.5,
                color: colors[i % colors.length],
                life: lf,
                maxLife: lf,
                drag: 0.89,
                rot: Math.random() * Math.PI * 2,
                vrot: (Math.random() - 0.5) * 14,
                shape: 'rect'
            });
        }
    }

    function spawnExplosionFx(x, y, color, big) {
        scorches.push({ x, y, r: big ? 26 : 19, alpha: 0.85 });
        if (scorches.length > 48) scorches.shift();

        addShake(big ? 10 : 6);
        if (theme.motion !== 'on') return;

        // Shockwave rings
        particles.push({
            x, y, vx: 0, vy: 0,
            size: big ? 8 : 6,
            endSize: big ? 58 : 42,
            color: color || '#f97316',
            life: 0.32,
            maxLife: 0.32,
            shape: 'ring'
        });
        particles.push({
            x, y, vx: 0, vy: 0,
            size: 4,
            endSize: big ? 36 : 26,
            color: '#fef08a',
            life: 0.22,
            maxLife: 0.22,
            shape: 'ring'
        });

        spawnBurst(x, y, '#fef08a', big ? 12 : 8, 60, 210, 2.5, 5.5, 0.35);
        spawnBurst(x, y, '#f97316', big ? 16 : 11, 45, 190, 3, 6.5, 0.48);
        spawnBurst(x, y, color || '#ef4444', big ? 14 : 9, 30, 150, 2.5, 5, 0.55);
        spawnDebris(x, y, ['#334155', '#1e293b', color || '#64748b'], big ? 10 : 6);
    }

    function spawnMuzzleFx(x, y, angle) {
        if (theme.motion !== 'on') return;
        particles.push({
            x, y, vx: 0, vy: 0,
            angle,
            size: 15,
            color: '#fef08a',
            life: 0.08,
            maxLife: 0.08,
            shape: 'muzzle'
        });
        for (let i = 0; i < 4; i++) {
            const a = angle + (Math.random() - 0.5) * 0.65;
            const s = 45 + Math.random() * 85;
            particles.push({
                x, y,
                vx: Math.cos(a) * s,
                vy: Math.sin(a) * s,
                size: 2.2 + Math.random() * 2.2,
                color: i === 0 ? '#fde047' : 'rgba(200,210,225,0.65)',
                life: 0.22,
                maxLife: 0.22,
                drag: 0.88,
                shape: 'circle'
            });
        }
    }

    function spawnRicochetFx(x, y, bounces) {
        const col = bounces >= 2 ? '#f97316' : '#facc15';
        spawnBurst(x, y, col, 7, 55, 165, 1.8, 3.2, 0.22);
        spawnBurst(x, y, '#ffffff', 3, 70, 140, 1.2, 2.2, 0.16);
    }

    function spawnTreadMark(tank) {
        const cos = Math.cos(tank.hullAngle);
        const sin = Math.sin(tank.hullAngle);
        const backX = tank.x - cos * (tank.r * 0.55);
        const backY = tank.y - sin * (tank.r * 0.55);
        const perpX = -sin * (tank.r * 0.62);
        const perpY = cos * (tank.r * 0.62);
        treads.push({
            x1: backX + perpX, y1: backY + perpY,
            x2: backX - perpX, y2: backY - perpY,
            angle: tank.hullAngle,
            life: 4.5,
            maxLife: 4.5
        });
        if (treads.length > 180) treads.shift();
    }

    function applyEventFx(ev) {
        if (!ev) return;
        switch (ev.k) {
            case 'fire':
                playSound('fire', ev.v);
                spawnMuzzleFx(ev.x, ev.y, ev.a || 0);
                break;
            case 'ric':
                playSound('ricochet', ev.v);
                spawnRicochetFx(ev.x, ev.y, ev.v || 1);
                break;
            case 'crate':
                playSound('crate');
                spawnDebris(ev.x, ev.y, ['#b57432', '#8c551f', '#d99852'], 12);
                break;
            case 'brickCrack':
                playSound('brickCrack');
                spawnDebris(ev.x, ev.y, ['#b64632', '#d6c7b2'], 5);
                break;
            case 'brickBreak':
                playSound('brickBreak');
                spawnDebris(ev.x, ev.y, ['#b64632', '#8a3222', '#c7b8a3'], 13);
                break;
            case 'exp':
                playSound('explosion');
                spawnExplosionFx(ev.x, ev.y, ev.c, Boolean(ev.v));
                break;
            case 'armor':
                playSound('armorHit');
                spawnBurst(ev.x, ev.y, '#e2e8f0', 8, 50, 150, 2, 3.5, 0.24);
                break;
            case 'shield':
                playSound('shieldDeflect');
                spawnBurst(ev.x, ev.y, '#38bdf8', 14, 70, 195, 2.2, 4.2, 0.34);
                break;
            case 'clash':
                playSound('shellClash');
                spawnBurst(ev.x, ev.y, '#fde047', 10, 65, 175, 1.8, 3.5, 0.25);
                break;
            case 'pu':
                playSound('powerup');
                spawnBurst(ev.x, ev.y, ev.c || '#38bdf8', 12, 50, 140, 2, 4, 0.35);
                if (ev.t) spawnPopup(ev.x, ev.y - 12, ev.t, ev.c || '#38bdf8');
                break;
            case 'bank':
                playSound('bankShot');
                spawnPopup(ev.x, ev.y - 26, ev.t || 'BANK SHOT +75!', '#facc15');
                break;
            case 'pts':
                if (ev.t) spawnPopup(ev.x, ev.y - 12, ev.t, ev.c || '#eef3f8');
                break;
            case 'clear':
                playSound('waveClear');
                break;
            case 'wall':
                playSound('wallDull');
                spawnBurst(ev.x, ev.y, '#94a3b8', 5, 30, 80, 1.5, 2.8, 0.2);
                break;
        }
    }

    function emitFx(ev) {
        applyEventFx(ev);
        pushMpEvent(ev);
    }

    /* ---------- ENTITY CREATION ---------- */
    function createPlayerTank(opts) {
        const idx = opts.index || 0;
        const map = MAPS[currentMapIdx];
        const sp = map.playerSpawns[idx % map.playerSpawns.length] || [2, 2];
        const pos = findSafeFloorNear(sp[0] * TILE + TILE / 2, sp[1] * TILE + TILE / 2);
        const facingCenter = Math.atan2(ARENA_H / 2 - pos.y, ARENA_W / 2 - pos.x);
        return {
            id: opts.id || 'p1',
            index: idx,
            name: opts.name || 'Commander',
            isPlayer: true,
            isEnemy: false,
            team: opts.team || 'players',
            color: PLAYER_COLORS[idx % PLAYER_COLORS.length],
            dark: PLAYER_DARKS[idx % PLAYER_DARKS.length],
            x: pos.x,
            y: pos.y,
            r: TANK_R,
            hullAngle: facingCenter,
            turretAngle: facingCenter,
            speed: 148,
            alive: true,
            left: false,
            hp: 1,
            maxHp: 1,
            invuln: 2.0,
            shieldTimer: 0,
            rapidTimer: 0,
            speedTimer: 0,
            fireCd: 0,
            recoil: 0,
            treadDist: 0,
            score: opts.score || 0,
            wins: opts.wins || 0,
            kills: opts.kills || 0,
            lives: opts.lives !== undefined ? opts.lives : 3,
            bankShots: opts.bankShots || 0
        };
    }

    function createEnemyTank(type, spawnCol, spawnRow) {
        const spec = ENEMY_SPECS[type] || ENEMY_SPECS.sentry;
        const pos = findSafeFloorNear(spawnCol * TILE + TILE / 2, spawnRow * TILE + TILE / 2);
        const ang = Math.atan2(ARENA_H / 2 - pos.y, ARENA_W / 2 - pos.x);
        return {
            id: 'e' + (nextEntityId++),
            type,
            isPlayer: false,
            isEnemy: true,
            team: 'enemies',
            color: spec.color,
            dark: spec.dark,
            turretColor: spec.turret,
            x: pos.x,
            y: pos.y,
            r: spec.r,
            hullAngle: ang,
            turretAngle: ang,
            speed: spec.speed,
            alive: true,
            hp: spec.hp,
            maxHp: spec.hp,
            scoreVal: spec.score,
            shellSpeed: spec.shellSpeed,
            maxBounces: spec.maxBounces,
            maxAmmo: spec.maxAmmo,
            fireCd: 0.7 + simRand() * spec.fireCd,
            baseFireCd: spec.fireCd,
            burstLeft: 0,
            recoil: 0,
            treadDist: 0,
            aiDir: ang,
            aiThinkTimer: 0.25 + simRand() * 0.5,
            telegraphTimer: 0,
            telegraphPts: null,
            telegraphAngle: ang
        };
    }

    function countOwnedShells(ownerId) {
        let n = 0;
        for (let i = 0; i < shells.length; i++) {
            if (shells[i].ownerId === ownerId) n++;
        }
        return n;
    }

    function fireShell(tank, angleOffset, lateralOffset) {
        const ang = tank.turretAngle + (angleOffset || 0);
        const barrelLen = tank.r + 12;
        const perpX = -Math.sin(ang) * (lateralOffset || 0);
        const perpY = Math.cos(ang) * (lateralOffset || 0);
        const sx = tank.x + Math.cos(ang) * barrelLen + perpX;
        const sy = tank.y + Math.sin(ang) * barrelLen + perpY;

        // If barrel tip is already inside a solid wall/crate/brick, start just outside tank center
        const tipTile = tileAt(Math.floor(sx / TILE), Math.floor(sy / TILE));
        const spawnX = isSolidForShell(tipTile) ? tank.x + Math.cos(ang) * (tank.r * 0.65) : sx;
        const spawnY = isSolidForShell(tipTile) ? tank.y + Math.sin(ang) * (tank.r * 0.65) : sy;

        const isRapid = tank.isPlayer && tank.rapidTimer > 0;
        const speed = tank.isPlayer
            ? (isRapid ? 450 : 365)
            : (tank.shellSpeed || 300);
        const maxBounces = tank.isPlayer ? 2 : (tank.maxBounces !== undefined ? tank.maxBounces : 1);
        const heavy = tank.isEnemy && tank.type === 'heavy';

        shells.push({
            id: nextEntityId++,
            ownerId: tank.id,
            ownerIsPlayer: tank.isPlayer,
            team: tank.team,
            x: spawnX,
            y: spawnY,
            vx: Math.cos(ang) * speed,
            vy: Math.sin(ang) * speed,
            r: heavy ? 5.0 : SHELL_R,
            bounces: 0,
            maxBounces,
            age: 0,
            maxAge: 5.5,
            color: tank.isPlayer ? tank.color : (tank.type === 'sniper' ? '#fb7185' : (heavy ? '#facc15' : '#f97316')),
            heavy
        });

        tank.recoil = 1.0;
        emitFx({ k: 'fire', x: spawnX, y: spawnY, a: ang, v: heavy ? 1 : 0 });
    }

    function tryPlayerFire(tank) {
        if (!tank || !tank.alive || tank.fireCd > 0) return false;
        const maxAmmo = tank.rapidTimer > 0 ? 7 : 5;
        if (countOwnedShells(tank.id) >= maxAmmo) return false;

        tank.fireCd = tank.rapidTimer > 0 ? 0.11 : 0.22;
        fireShell(tank, 0, 0);
        if (!mp.active && tank.index === 0) {
            shotsFired++;
        }
        return true;
    }

    /* ---------- RAYCASTING (SIGHTLINE & SNIPER BANK-SHOT AI) ---------- */
    function raycastArena(x0, y0, angle, maxBounces, maxDist) {
        const pts = [{ x: x0, y: y0 }];
        let x = x0;
        let y = y0;
        let dx = Math.cos(angle);
        let dy = Math.sin(angle);
        let bounces = 0;
        let traveled = 0;
        const step = 4;

        while (traveled < maxDist) {
            const nx = x + dx * step;
            const ny = y + dy * step;
            traveled += step;

            const tc = Math.floor(nx / TILE);
            const tr = Math.floor(ny / TILE);
            const tile = tileAt(tc, tr);

            if (isSolidForShell(tile)) {
                pts.push({ x, y });
                if (tile === TILE_WALL && bounces < maxBounces) {
                    const hitX = isSolidForShell(tileAt(Math.floor(nx / TILE), Math.floor(y / TILE)));
                    const hitY = isSolidForShell(tileAt(Math.floor(x / TILE), Math.floor(ny / TILE)));
                    if (hitX) dx = -dx;
                    if (hitY) dy = -dy;
                    if (!hitX && !hitY) { dx = -dx; dy = -dy; }
                    bounces++;
                    continue;
                }
                return { pts, hitTile: tile, hitX: x, hitY: y, bounces };
            }
            x = nx;
            y = ny;
        }
        pts.push({ x, y });
        return { pts, hitTile: TILE_FLOOR, hitX: x, hitY: y, bounces };
    }

    function hasDirectLOS(x0, y0, x1, y1) {
        const dx = x1 - x0;
        const dy = y1 - y0;
        const dist = Math.hypot(dx, dy);
        if (dist < 4) return true;
        const steps = Math.ceil(dist / 8);
        const sx = dx / steps;
        const sy = dy / steps;
        let x = x0;
        let y = y0;
        for (let i = 1; i < steps; i++) {
            x += sx;
            y += sy;
            if (isSolidForShell(tileAt(Math.floor(x / TILE), Math.floor(y / TILE)))) return false;
        }
        return true;
    }

    function findSniperBankAngle(enemy, target) {
        // First check direct line of sight
        const directAng = Math.atan2(target.y - enemy.y, target.x - enemy.x);
        if (hasDirectLOS(enemy.x, enemy.y, target.x, target.y)) {
            const ray = raycastArena(enemy.x, enemy.y, directAng, 0, Math.hypot(target.x - enemy.x, target.y - enemy.y));
            return { angle: directAng, pts: ray.pts, isBank: false };
        }
        // Sample candidate reflection angles for a 1-bounce bank shot hitting target
        const samples = 36;
        for (let i = 0; i < samples; i++) {
            const ang = (i / samples) * Math.PI * 2;
            const ray = raycastArena(enemy.x, enemy.y, ang, 1, 780);
            if (ray.pts.length < 3) continue;
            // Check distance from reflected segment (pts[1] -> pts[2]) to target
            const ax = ray.pts[1].x, ay = ray.pts[1].y;
            const bx = ray.pts[2].x, by = ray.pts[2].y;
            const abx = bx - ax, aby = by - ay;
            const len2 = abx * abx + aby * aby;
            if (len2 < 10) continue;
            const t = clamp(((target.x - ax) * abx + (target.y - ay) * aby) / len2, 0, 1);
            const px = ax + abx * t;
            const py = ay + aby * t;
            const d = Math.hypot(target.x - px, target.y - py);
            if (d < target.r + 10) {
                return {
                    angle: ang,
                    pts: [ray.pts[0], ray.pts[1], { x: px, y: py }],
                    isBank: true
                };
            }
        }
        return null;
    }

    /* ---------- POWER-UPS ---------- */
    function spawnPowerup(x, y, allowLife) {
        const pool = ['rapid', 'shield', 'speed'];
        if (allowLife && !(mp.active && mp.mode === 'versus')) {
            pool.push('life');
        }
        const type = pool[Math.floor(simRand() * pool.length)];
        const def = POWERUP_DEFS[type];
        powerups.push({
            id: nextEntityId++,
            x, y,
            r: 14,
            type: def.type,
            color: def.color,
            icon: def.icon,
            life: 16.0,
            bob: simRand() * Math.PI * 2
        });
    }

    function applyPowerup(tank, pu) {
        const def = POWERUP_DEFS[pu.type];
        if (!def) return;
        let text = def.label;
        if (pu.type === 'rapid') {
            tank.rapidTimer = def.duration;
        } else if (pu.type === 'shield') {
            tank.shieldTimer = def.duration;
        } else if (pu.type === 'speed') {
            tank.speedTimer = def.duration;
        } else if (pu.type === 'life') {
            if (mp.active) {
                tank.lives = Math.min(5, (tank.lives || 1) + 1);
            } else {
                lives = Math.min(5, lives + 1);
                tank.lives = lives;
            }
            text = '+1 LIFE ❤️';
        }
        emitFx({ k: 'pu', x: tank.x, y: tank.y, c: def.color, t: text });
        updateHud();
    }

    /* ---------- WAVE & MATCH FLOW ---------- */
    function getWaveEnemyList(waveNum) {
        if (!mp.active && selectedMode === 'campaign') {
            return CAMPAIGN_WAVES[Math.min(CAMPAIGN_WAVES.length - 1, waveNum - 1)].slice();
        }
        // Endless or MP Co-op wave scaling
        const count = Math.min(10, 3 + Math.floor(waveNum * 1.15) + (mp.active ? Math.max(0, players.length - 1) : 0));
        const list = [];
        for (let i = 0; i < count; i++) {
            const r = simRand();
            if (waveNum === 1) {
                list.push(i === 0 ? 'patrol' : 'sentry');
            } else if (waveNum === 2) {
                list.push(r < 0.45 ? 'sentry' : (r < 0.85 ? 'patrol' : 'rusher'));
            } else if (waveNum === 3) {
                list.push(r < 0.25 ? 'sentry' : (r < 0.6 ? 'patrol' : (r < 0.85 ? 'rusher' : 'sniper')));
            } else {
                const heavyChance = Math.min(0.26, 0.10 + (waveNum - 4) * 0.03);
                const sniperChance = Math.min(0.28, 0.16 + (waveNum - 3) * 0.02);
                const rusherChance = 0.26;
                if (r < heavyChance) list.push('heavy');
                else if (r < heavyChance + sniperChance) list.push('sniper');
                else if (r < heavyChance + sniperChance + rusherChance) list.push('rusher');
                else if (r < 0.88) list.push('patrol');
                else list.push('sentry');
            }
        }
        return list;
    }

    function spawnWaveEnemies(waveNum) {
        enemies = [];
        const map = MAPS[currentMapIdx];
        const comp = getWaveEnemyList(waveNum);
        const pads = map.enemySpawns.slice();

        // Filter pads that are far enough from alive players
        const scoredPads = pads.map((pad) => {
            const cx = pad[0] * TILE + TILE / 2;
            const cy = pad[1] * TILE + TILE / 2;
            let minD = 9999;
            for (let i = 0; i < players.length; i++) {
                if (!players[i].alive) continue;
                const d = Math.hypot(cx - players[i].x, cy - players[i].y);
                if (d < minD) minD = d;
            }
            return { pad, minD };
        }).sort((a, b) => b.minD - a.minD);

        for (let i = 0; i < comp.length; i++) {
            const entry = scoredPads[i % scoredPads.length];
            const pad = entry ? entry.pad : [17, 11];
            const enemy = createEnemyTank(comp[i], pad[0], pad[1]);
            // Small jitter if reusing pad on huge waves
            if (i >= scoredPads.length) {
                enemy.x += (simRand() - 0.5) * 28;
                enemy.y += (simRand() - 0.5) * 28;
                resolveTankWallCollision(enemy);
            }
            enemies.push(enemy);
        }
    }

    function showBanner(text, sub, duration) {
        banner.text = text;
        banner.sub = sub || '';
        banner.timer = duration || 2.1;
        banner.maxTimer = duration || 2.1;
    }

    function setupSinglePlayerWave(waveNum, mapIdx) {
        wave = waveNum;
        loadMap(mapIdx);
        const existing = players[0];
        const p1 = createPlayerTank({
            id: 'p1',
            index: 0,
            name: 'Commander',
            team: 'players',
            score,
            kills,
            lives,
            bankShots
        });
        if (existing) {
            p1.rapidTimer = Math.min(existing.rapidTimer, 4);
            p1.shieldTimer = Math.min(existing.shieldTimer, 5);
            p1.speedTimer = Math.min(existing.speedTimer, 4);
        }
        p1.invuln = 2.0;
        players = [p1];
        spawnWaveEnemies(waveNum);
        waveGraceTimer = 1.5;
        waveClearTimer = 0;
        powerupCenterTimer = 14;
        const mapName = MAPS[currentMapIdx].name;
        const subText = selectedMode === 'campaign'
            ? `Wave ${waveNum} of ${CAMPAIGN_WAVES.length} · ${enemies.length} Hostiles`
            : `Endless Survival · ${enemies.length} Hostiles`;
        showBanner(`WAVE ${waveNum} · ${mapName.toUpperCase()}`, subText, 2.2);
        updateHud();
    }

    function startSinglePlayer() {
        if (mp.active) return;
        paused = false;
        helpOpen = false;
        score = 0;
        lives = 3;
        wave = 1;
        kills = 0;
        bankShots = 0;
        shotsFired = 0;
        shotsHit = 0;
        isNewBest = false;
        players = [];
        enemies = [];
        shells = [];
        powerups = [];
        particles = [];
        popups = [];
        shake.power = 0;
        mouse.down = false;
        mouse.justPressed = false;
        touchInput.fireHeld = false;
        touchInput.fireJustPressed = false;
        selectedStartMap = parseInt(mapSelect ? mapSelect.value : '0', 10) || 0;

        setupSinglePlayerWave(1, selectedStartMap);
        gameState = STATE_PLAYING;
        syncOverlays();
        updateHud();
        if (window.CG && typeof window.CG.sfx === 'function') window.CG.sfx('open');
    }

    function finishSinglePlayer(victory) {
        gameState = STATE_GAMEOVER;
        paused = false;
        if (score > highScore) {
            highScore = score;
            isNewBest = true;
            safeSetStorage(HIGH_SCORE_KEY, String(highScore));
        }

        if (gameOverTitle) gameOverTitle.textContent = victory ? 'CAMPAIGN VICTORY!' : 'Tank Destroyed';
        if (gameOverSub) {
            gameOverSub.textContent = victory
                ? 'All 12 armored waves neutralized across every arena!'
                : `Fell on Wave ${wave} (${MAPS[currentMapIdx].name}).`;
        }
        if (newBestBadge) newBestBadge.hidden = !isNewBest;
        if (finalScoreEl) finalScoreEl.textContent = score.toLocaleString();
        if (finalBestEl) finalBestEl.textContent = highScore.toLocaleString();
        if (finalWaveEl) finalWaveEl.textContent = String(wave);
        if (finalKillsEl) finalKillsEl.textContent = String(kills);
        if (finalBankShotsEl) finalBankShotsEl.textContent = String(bankShots);
        const acc = shotsFired > 0 ? Math.round((shotsHit / shotsFired) * 100) : 0;
        if (finalAccuracyEl) finalAccuracyEl.textContent = acc + '%';

        playSound(victory ? 'waveClear' : 'gameOver');
        syncOverlays();
        updateHud();
    }

    function returnToMenu() {
        if (mp.active && window.CGMP && typeof window.CGMP.leave === 'function') {
            window.CGMP.leave(true);
            return;
        }
        paused = false;
        helpOpen = false;
        gameState = STATE_START;
        loadMap(parseInt(mapSelect ? mapSelect.value : '0', 10) || 0);
        players = [];
        enemies = [];
        shells = [];
        powerups = [];
        syncOverlays();
        updateHud();
    }

    /* ---------- DAMAGE & SCORING ---------- */
    function awardScore1P(pts) {
        score += pts;
        if (!mp.active && score > highScore) {
            highScore = score;
            isNewBest = true;
            safeSetStorage(HIGH_SCORE_KEY, String(highScore));
        }
    }

    function damagePlayer(tank, shell) {
        if (!tank.alive || tank.invuln > 0) return;

        // Energy shield absorbs 1 lethal hit
        if (tank.shieldTimer > 0) {
            tank.shieldTimer = 0;
            tank.invuln = 0.65;
            emitFx({ k: 'shield', x: tank.x, y: tank.y });
            updateHud();
            return;
        }

        emitFx({ k: 'exp', x: tank.x, y: tank.y, c: tank.color, v: 1 });

        // Versus MP: attacker scores kill & bank shot
        if (mp.active && mp.mode === 'versus') {
            tank.alive = false;
            if (shell && shell.ownerId && shell.ownerId !== tank.id) {
                const killer = players.find((p) => p.id === shell.ownerId);
                if (killer) {
                    killer.kills++;
                    killer.score += 150;
                    if (shell.bounces > 0) {
                        killer.score += 75;
                        killer.bankShots++;
                        emitFx({ k: 'bank', x: tank.x, y: tank.y, t: 'BANK SHOT +75!' });
                    }
                }
            }
            mpRefreshHud();
            return;
        }

        // Co-op MP: player drops life or goes down until next wave
        if (mp.active && mp.mode === 'coop') {
            tank.lives = Math.max(0, (tank.lives || 1) - 1);
            if (tank.lives > 0) {
                const map = MAPS[currentMapIdx];
                const sp = map.playerSpawns[tank.index % map.playerSpawns.length] || [2, 2];
                const pos = findSafeFloorNear(sp[0] * TILE + TILE / 2, sp[1] * TILE + TILE / 2);
                tank.x = pos.x;
                tank.y = pos.y;
                tank.invuln = 2.4;
            } else {
                tank.alive = false;
            }
            mpRefreshHud();
            return;
        }

        // 1P Campaign / Survival
        lives--;
        tank.lives = lives;
        if (lives <= 0) {
            tank.alive = false;
            finishSinglePlayer(false);
        } else {
            const map = MAPS[currentMapIdx];
            const sp = map.playerSpawns[0] || [2, 2];
            const pos = findSafeFloorNear(sp[0] * TILE + TILE / 2, sp[1] * TILE + TILE / 2);
            tank.x = pos.x;
            tank.y = pos.y;
            tank.invuln = 2.4;
            updateHud();
        }
    }

    function damageEnemy(enemy, shell) {
        if (!enemy.alive) return;
        enemy.hp--;

        if (enemy.hp > 0) {
            emitFx({ k: 'armor', x: enemy.x, y: enemy.y });
            return;
        }

        enemy.alive = false;
        emitFx({ k: 'exp', x: enemy.x, y: enemy.y, c: enemy.color, v: enemy.type === 'heavy' ? 1 : 0 });

        const pts = enemy.scoreVal || 100;
        const isBank = shell && shell.bounces > 0;
        const bonus = isBank ? 75 : 0;

        if (!mp.active) {
            kills++;
            awardScore1P(pts + bonus);
            emitFx({ k: 'pts', x: enemy.x, y: enemy.y, c: '#eef3f8', t: '+' + pts });
            if (isBank) {
                bankShots++;
                emitFx({ k: 'bank', x: enemy.x, y: enemy.y, t: 'BANK SHOT +75!' });
            }
            updateHud();
        } else {
            const shooter = shell ? players.find((p) => p.id === shell.ownerId) : null;
            if (shooter) {
                shooter.kills++;
                shooter.score += pts + bonus;
                if (isBank) shooter.bankShots++;
            }
            emitFx({ k: 'pts', x: enemy.x, y: enemy.y, c: shooter ? shooter.color : '#eef3f8', t: '+' + pts });
            if (isBank) {
                emitFx({ k: 'bank', x: enemy.x, y: enemy.y, t: 'BANK SHOT +75!' });
            }
            mpRefreshHud();
        }
    }

    /* ---------- SWEPT RICOCHET SHELL PHYSICS ---------- */
    function handleTileShellImpact(tc, tr, bx, by) {
        const tile = tileAt(tc, tr);
        if (tile === TILE_CRATE) {
            grid[tr][tc] = TILE_FLOOR;
            tileHp[tr][tc] = 0;
            const center = tileCenter(tc, tr);
            emitFx({ k: 'crate', x: center.x, y: center.y });
            if (simRand() < 0.28) {
                spawnPowerup(center.x, center.y, true);
            }
            return 'destroy';
        }
        if (tile === TILE_BRICK) {
            tileHp[tr][tc] = Math.max(0, (tileHp[tr][tc] || 2) - 1);
            const center = tileCenter(tc, tr);
            if (tileHp[tr][tc] <= 0) {
                grid[tr][tc] = TILE_FLOOR;
                emitFx({ k: 'brickBreak', x: center.x, y: center.y });
            } else {
                emitFx({ k: 'brickCrack', x: bx, y: by });
            }
            return 'destroy';
        }
        return 'wall';
    }

    function updateShells(dt) {
        const toRemove = new Set();

        for (let i = 0; i < shells.length; i++) {
            if (gameState !== STATE_PLAYING) break;
            const b = shells[i];
            if (toRemove.has(b.id)) continue;

            b.age += dt;
            if (b.age >= b.maxAge) {
                toRemove.add(b.id);
                continue;
            }

            const speed = Math.hypot(b.vx, b.vy);
            const distStep = speed * dt;
            const subSteps = Math.max(2, Math.ceil(distStep / 3.0));
            const subDt = dt / subSteps;

            let dead = false;
            for (let s = 0; s < subSteps && !dead; s++) {
                // Separate X and Y axis swept tests for clean corner & edge reflection
                const prevX = b.x;
                const prevY = b.y;
                let nx = prevX + b.vx * subDt;
                let ny = prevY + b.vy * subDt;

                // Test X step
                const probeX = nx + (b.vx >= 0 ? b.r : -b.r);
                const cX = Math.floor(probeX / TILE);
                const rTopX = Math.floor((prevY - b.r * 0.65) / TILE);
                const rBotX = Math.floor((prevY + b.r * 0.65) / TILE);
                let hitXTile = null;
                if (isSolidForShell(tileAt(cX, rTopX))) hitXTile = { c: cX, r: rTopX };
                else if (isSolidForShell(tileAt(cX, rBotX))) hitXTile = { c: cX, r: rBotX };

                // Test Y step
                const probeY = ny + (b.vy >= 0 ? b.r : -b.r);
                const rY = Math.floor(probeY / TILE);
                const cLeftY = Math.floor((prevX - b.r * 0.65) / TILE);
                const cRightY = Math.floor((prevX + b.r * 0.65) / TILE);
                let hitYTile = null;
                if (isSolidForShell(tileAt(cLeftY, rY))) hitYTile = { c: cLeftY, r: rY };
                else if (isSolidForShell(tileAt(cRightY, rY))) hitYTile = { c: cRightY, r: rY };

                // Corner diagonal fallback if neither pure axis hit but target cell is solid
                if (!hitXTile && !hitYTile) {
                    const cD = Math.floor((nx + Math.sign(b.vx) * b.r) / TILE);
                    const rD = Math.floor((ny + Math.sign(b.vy) * b.r) / TILE);
                    if (isSolidForShell(tileAt(cD, rD))) {
                        hitXTile = { c: cD, r: rD };
                        hitYTile = { c: cD, r: rD };
                    }
                }

                if (hitXTile || hitYTile) {
                    let bounced = false;
                    if (hitXTile) {
                        const res = handleTileShellImpact(hitXTile.c, hitXTile.r, nx, prevY);
                        if (res === 'destroy') {
                            dead = true;
                        } else if (b.bounces < b.maxBounces) {
                            b.vx = -b.vx;
                            nx = prevX + Math.sign(b.vx) * 0.8;
                            bounced = true;
                        } else {
                            emitFx({ k: 'wall', x: prevX, y: prevY });
                            dead = true;
                        }
                    }
                    if (!dead && hitYTile) {
                        const sameCorner = hitXTile && hitXTile.c === hitYTile.c && hitXTile.r === hitYTile.r;
                        const res = sameCorner ? 'wall' : handleTileShellImpact(hitYTile.c, hitYTile.r, prevX, ny);
                        if (res === 'destroy') {
                            dead = true;
                        } else if (b.bounces < b.maxBounces || bounced) {
                            b.vy = -b.vy;
                            ny = prevY + Math.sign(b.vy) * 0.8;
                            bounced = true;
                        } else {
                            emitFx({ k: 'wall', x: prevX, y: prevY });
                            dead = true;
                        }
                    }
                    if (!dead && bounced) {
                        b.bounces++;
                        emitFx({ k: 'ric', x: prevX, y: prevY, v: b.bounces });
                    }
                }

                if (dead) break;
                b.x = clamp(nx, TILE + 2, ARENA_W - TILE - 2);
                b.y = clamp(ny, TILE + 2, ARENA_H - TILE - 2);

                // Shell-to-shell mid-air interception
                for (let j = i + 1; j < shells.length; j++) {
                    const o = shells[j];
                    if (toRemove.has(o.id)) continue;
                    if (b.ownerId === o.ownerId && b.age < 0.12 && o.age < 0.12) continue;
                    const dist = Math.hypot(b.x - o.x, b.y - o.y);
                    if (dist < b.r + o.r + 1.8) {
                        toRemove.add(b.id);
                        toRemove.add(o.id);
                        emitFx({ k: 'clash', x: (b.x + o.x) * 0.5, y: (b.y + o.y) * 0.5 });
                        dead = true;
                        break;
                    }
                }
                if (dead) break;

                // Shell-to-player collision
                for (let pIdx = 0; pIdx < players.length; pIdx++) {
                    const p = players[pIdx];
                    if (!p.alive) continue;
                    // Spawn grace on own freshly fired shell
                    if (b.ownerId === p.id && (b.age < 0.18 || (b.bounces === 0))) continue;
                    // No friendly fire / self-kill in 1P and Co-op
                    if (b.team === p.team && !(mp.active && mp.mode === 'versus')) continue;
                    // In Versus, own bounced shell can self-hit after 0.24s
                    if (b.ownerId === p.id && b.age < 0.24) continue;

                    const d = Math.hypot(b.x - p.x, b.y - p.y);
                    if (d < p.r + b.r) {
                        toRemove.add(b.id);
                        dead = true;
                        if (b.ownerIsPlayer && !mp.active) shotsHit++;
                        damagePlayer(p, b);
                        break;
                    }
                }
                if (gameState !== STATE_PLAYING) break;
                if (dead) break;

                // Shell-to-enemy collision
                for (let eIdx = 0; eIdx < enemies.length; eIdx++) {
                    const e = enemies[eIdx];
                    if (!e.alive) continue;
                    if (b.ownerId === e.id && b.age < 0.18) continue;
                    // Enemy shells don't kill fellow enemies
                    if (b.team === 'enemies') continue;

                    const d = Math.hypot(b.x - e.x, b.y - e.y);
                    if (d < e.r + b.r) {
                        toRemove.add(b.id);
                        dead = true;
                        if (b.ownerIsPlayer && !mp.active) shotsHit++;
                        damageEnemy(e, b);
                        break;
                    }
                }
            }

            if (dead) toRemove.add(b.id);
            if (gameState !== STATE_PLAYING) break;
        }

        if (toRemove.size > 0) {
            shells = shells.filter((s) => !toRemove.has(s.id));
        }
    }

    /* ---------- AI BEHAVIOR ---------- */
    function getNearestAlivePlayer(x, y) {
        let best = null;
        let bestD = Infinity;
        for (let i = 0; i < players.length; i++) {
            const p = players[i];
            if (!p.alive) continue;
            const d = Math.hypot(p.x - x, p.y - y);
            if (d < bestD) {
                bestD = d;
                best = p;
            }
        }
        return best;
    }

    function isPathAheadClear(x, y, ang, dist) {
        const steps = 3;
        for (let i = 1; i <= steps; i++) {
            const px = x + Math.cos(ang) * (dist * i / steps);
            const py = y + Math.sin(ang) * (dist * i / steps);
            if (isSolidForTank(tileAt(Math.floor(px / TILE), Math.floor(py / TILE)))) return false;
        }
        return true;
    }

    function updateEnemies(dt) {
        for (let i = 0; i < enemies.length; i++) {
            const e = enemies[i];
            if (!e.alive) continue;

            if (e.recoil > 0) e.recoil = Math.max(0, e.recoil - dt * 5.5);
            if (e.fireCd > 0) e.fireCd -= dt;

            const target = getNearestAlivePlayer(e.x, e.y);
            if (!target) continue;

            const toPlayerAngle = Math.atan2(target.y - e.y, target.x - e.x);
            const distToPlayer = Math.hypot(target.x - e.x, target.y - e.y);

            // Sniper active telegraph lock-on
            if (e.type === 'sniper' && e.telegraphTimer > 0) {
                e.telegraphTimer -= dt;
                e.turretAngle = lerpAngle(e.turretAngle, e.telegraphAngle, Math.min(1, dt * 16));
                if (e.telegraphTimer <= 0) {
                    e.telegraphPts = null;
                    if (waveGraceTimer <= 0 && countOwnedShells(e.id) < e.maxAmmo) {
                        e.turretAngle = e.telegraphAngle;
                        fireShell(e, 0, 0);
                        e.fireCd = e.baseFireCd * (0.85 + simRand() * 0.3);
                    }
                }
                continue;
            }

            // Movement AI (non-sentry)
            if (e.speed > 0) {
                e.aiThinkTimer -= dt;

                // Rusher dodges incoming player shells
                let dodgeVec = null;
                if (e.type === 'rusher') {
                    for (let s = 0; s < shells.length; s++) {
                        const sh = shells[s];
                        if (sh.team === 'enemies') continue;
                        const rx = e.x - sh.x;
                        const ry = e.y - sh.y;
                        const d = Math.hypot(rx, ry);
                        if (d < 150) {
                            const dot = rx * sh.vx + ry * sh.vy;
                            if (dot > 0) {
                                // Perpendicular sidestep
                                const spd = Math.hypot(sh.vx, sh.vy) || 1;
                                const px = -sh.vy / spd;
                                const py = sh.vx / spd;
                                const side = (rx * px + ry * py) >= 0 ? 1 : -1;
                                dodgeVec = { x: px * side, y: py * side };
                                break;
                            }
                        }
                    }
                }

                if (dodgeVec) {
                    e.aiDir = Math.atan2(dodgeVec.y, dodgeVec.x);
                } else if (e.aiThinkTimer <= 0 || !isPathAheadClear(e.x, e.y, e.aiDir, e.r + 22)) {
                    e.aiThinkTimer = e.type === 'rusher' ? 0.35 + simRand() * 0.35 : 0.7 + simRand() * 0.7;

                    // Candidate directions
                    let desired = toPlayerAngle;
                    if (e.type === 'rusher') {
                        // Flank slightly to side of player
                        desired = toPlayerAngle + (simRand() < 0.5 ? 0.55 : -0.55);
                    } else if (e.type === 'sniper' && distToPlayer < 260) {
                        // Keep comfortable range
                        desired = toPlayerAngle + Math.PI + (simRand() - 0.5) * 0.7;
                    } else if (e.type === 'patrol') {
                        // Prefer cardinal corridor headings + slight player bias
                        const cardinals = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
                        desired = cardinals[Math.floor(simRand() * 4)];
                        if (simRand() < 0.45) desired = toPlayerAngle + (simRand() - 0.5) * 0.8;
                    }

                    const offsets = [0, 0.5, -0.5, 1.05, -1.05, 1.6, -1.6, Math.PI];
                    let picked = e.aiDir + Math.PI;
                    for (let k = 0; k < offsets.length; k++) {
                        const cand = desired + offsets[k];
                        if (isPathAheadClear(e.x, e.y, cand, e.r + 24)) {
                            picked = cand;
                            break;
                        }
                    }
                    e.aiDir = picked;
                }

                const prevX = e.x;
                const prevY = e.y;
                e.x += Math.cos(e.aiDir) * e.speed * dt;
                e.y += Math.sin(e.aiDir) * e.speed * dt;
                e.hullAngle = lerpAngle(e.hullAngle, e.aiDir, Math.min(1, dt * 7.5));
                resolveTankWallCollision(e);

                const moved = Math.hypot(e.x - prevX, e.y - prevY);
                if (moved < e.speed * dt * 0.25) {
                    e.aiThinkTimer = 0; // stuck against obstacle -> pick new direction next tick
                } else {
                    e.treadDist += moved;
                    if (e.treadDist >= 13) {
                        e.treadDist = 0;
                        spawnTreadMark(e);
                    }
                }
            }

            // Turret tracking
            const trackRate = e.type === 'sniper' ? 5.5 : (e.type === 'rusher' ? 6.5 : 4.2);
            e.turretAngle = lerpAngle(e.turretAngle, toPlayerAngle, Math.min(1, dt * trackRate));

            // Firing logic (disabled during wave grace period)
            if (waveGraceTimer > 0) continue;

            // Rusher burst follow-up shot
            if (e.burstLeft > 0 && e.fireCd <= 0) {
                if (countOwnedShells(e.id) < e.maxAmmo) {
                    fireShell(e, (simRand() - 0.5) * 0.09, 0);
                }
                e.burstLeft--;
                e.fireCd = e.burstLeft > 0 ? 0.22 : e.baseFireCd * (0.85 + simRand() * 0.35);
                continue;
            }

            if (e.fireCd <= 0 && countOwnedShells(e.id) < e.maxAmmo) {
                if (e.type === 'sniper') {
                    const shot = findSniperBankAngle(e, target);
                    if (shot) {
                        e.telegraphAngle = shot.angle;
                        e.telegraphPts = shot.pts;
                        e.telegraphTimer = 0.55;
                    } else {
                        e.fireCd = 0.4;
                    }
                    continue;
                }

                const angDiff = Math.abs(normAngle(toPlayerAngle - e.turretAngle));
                const los = hasDirectLOS(e.x, e.y, target.x, target.y);

                if (e.type === 'heavy') {
                    if (angDiff < 0.32 && (los || distToPlayer < 340)) {
                        // Twin-barrel dual volley
                        fireShell(e, 0, -5.5);
                        fireShell(e, 0, 5.5);
                        e.fireCd = e.baseFireCd * (0.85 + simRand() * 0.3);
                    } else {
                        e.fireCd = 0.3;
                    }
                } else if (e.type === 'rusher') {
                    if (los && angDiff < 0.34) {
                        fireShell(e, (simRand() - 0.5) * 0.08, 0);
                        e.burstLeft = 1;
                        e.fireCd = 0.20;
                    } else {
                        e.fireCd = 0.25;
                    }
                } else {
                    // Sentry & Patrol: fire on LOS or opportunistic bank bounce
                    if (los && angDiff < 0.26) {
                        fireShell(e, (simRand() - 0.5) * 0.11, 0);
                        e.fireCd = e.baseFireCd * (0.85 + simRand() * 0.35);
                    } else if (angDiff < 0.45 && distToPlayer < 460 && simRand() < 0.18) {
                        fireShell(e, (simRand() - 0.5) * 0.22, 0);
                        e.fireCd = e.baseFireCd;
                    } else {
                        e.fireCd = 0.3;
                    }
                }
            }
        }
    }

    /* ---------- LOCAL INPUT CAPTURE ---------- */
    function readLocalInput(localTank) {
        let mx = 0;
        let my = 0;
        if (keys['KeyW'] || keys['ArrowUp']) my -= 1;
        if (keys['KeyS'] || keys['ArrowDown']) my += 1;
        if (keys['KeyA'] || keys['ArrowLeft']) mx -= 1;
        if (keys['KeyD'] || keys['ArrowRight']) mx += 1;

        if (touchInput.move.id !== null) {
            mx = touchInput.move.dx;
            my = touchInput.move.dy;
        }
        const mag = Math.hypot(mx, my);
        if (mag > 1) {
            mx /= mag;
            my /= mag;
        }

        let aim = localTank ? localTank.turretAngle : 0;
        if (touchInput.aim.hasAim) {
            aim = touchInput.aim.angle;
        } else if (mouse.active && localTank) {
            aim = Math.atan2(mouse.y - localTank.y, mouse.x - localTank.x);
        } else if (mag > 0.2) {
            aim = Math.atan2(my, mx);
        }

        const fire = Boolean(
            mouse.down || mouse.justPressed ||
            keys['Space'] ||
            touchInput.fireHeld || touchInput.fireJustPressed
        );

        mouse.justPressed = false;
        touchInput.fireJustPressed = false;
        return { mx, my, aim, fire };
    }

    function stepPlayerTank(tank, inp, dt) {
        if (!tank.alive) return;

        if (tank.invuln > 0) tank.invuln = Math.max(0, tank.invuln - dt);
        if (tank.shieldTimer > 0) tank.shieldTimer = Math.max(0, tank.shieldTimer - dt);
        if (tank.rapidTimer > 0) tank.rapidTimer = Math.max(0, tank.rapidTimer - dt);
        if (tank.speedTimer > 0) tank.speedTimer = Math.max(0, tank.speedTimer - dt);
        if (tank.fireCd > 0) tank.fireCd = Math.max(0, tank.fireCd - dt);
        if (tank.recoil > 0) tank.recoil = Math.max(0, tank.recoil - dt * 6.0);

        const moveSpeed = tank.speed * (tank.speedTimer > 0 ? 1.38 : 1.0);
        const mx = clamp(inp.mx || 0, -1, 1);
        const my = clamp(inp.my || 0, -1, 1);
        const mag = Math.hypot(mx, my);

        if (mag > 0.08) {
            const prevX = tank.x;
            const prevY = tank.y;
            tank.x += mx * moveSpeed * dt;
            tank.y += my * moveSpeed * dt;
            const targetHull = Math.atan2(my, mx);
            tank.hullAngle = lerpAngle(tank.hullAngle, targetHull, Math.min(1, dt * 11));
            resolveTankWallCollision(tank);

            const moved = Math.hypot(tank.x - prevX, tank.y - prevY);
            tank.treadDist += moved;
            if (tank.treadDist >= 11) {
                tank.treadDist = 0;
                spawnTreadMark(tank);
            }
            if (tank.speedTimer > 0 && theme.motion === 'on' && Math.random() < 0.45) {
                particles.push({
                    x: tank.x - Math.cos(tank.hullAngle) * tank.r,
                    y: tank.y - Math.sin(tank.hullAngle) * tank.r,
                    vx: (Math.random() - 0.5) * 20,
                    vy: (Math.random() - 0.5) * 20,
                    size: 3.2,
                    color: '#22c55e',
                    life: 0.22,
                    maxLife: 0.22,
                    drag: 0.9,
                    shape: 'circle'
                });
            }
        }

        if (typeof inp.aim === 'number' && isFinite(inp.aim)) {
            tank.turretAngle = inp.aim;
        }

        if (inp.fire) {
            tryPlayerFire(tank);
        }

        // Power-up pickups
        for (let i = powerups.length - 1; i >= 0; i--) {
            const pu = powerups[i];
            if (Math.hypot(tank.x - pu.x, tank.y - pu.y) < tank.r + pu.r) {
                applyPowerup(tank, pu);
                powerups.splice(i, 1);
            }
        }
    }

    /* ---------- PARTICLES & AMBIENT UPDATES ---------- */
    function updateVisualEffects(dt) {
        if (shake.power > 0) {
            shake.power *= Math.pow(0.06, dt);
            if (shake.power < 0.2) shake.power = 0;
        }
        if (banner.timer > 0) {
            banner.timer = Math.max(0, banner.timer - dt);
        }
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.life -= dt;
            if (p.life <= 0) {
                particles.splice(i, 1);
                continue;
            }
            if (p.vx || p.vy) {
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                if (p.drag) {
                    const f = Math.pow(p.drag, dt * 60);
                    p.vx *= f;
                    p.vy *= f;
                }
            }
            if (p.vrot) p.rot += p.vrot * dt;
        }
        for (let i = treads.length - 1; i >= 0; i--) {
            treads[i].life -= dt;
            if (treads[i].life <= 0) treads.splice(i, 1);
        }
        for (let i = popups.length - 1; i >= 0; i--) {
            const pop = popups[i];
            pop.life -= dt;
            pop.y -= 32 * dt;
            if (pop.life <= 0) popups.splice(i, 1);
        }
    }

    /* ---------- MAIN FIXED-STEP UPDATE (60Hz) ---------- */
    function updateStep(dt) {
        updateVisualEffects(dt);

        if (gameState !== STATE_PLAYING || paused) return;

        // Guest MP client: send inputs, interpolate snapshot, do not run authoritative sim
        if (mp.active && !mp.isHost) {
            updateMpGuest(dt);
            return;
        }

        if (waveGraceTimer > 0) waveGraceTimer = Math.max(0, waveGraceTimer - dt);

        // Update powerups bobbing & periodic center spawn
        for (let i = powerups.length - 1; i >= 0; i--) {
            powerups[i].bob += dt * 4.5;
            powerups[i].life -= dt;
            if (powerups[i].life <= 0) powerups.splice(i, 1);
        }
        if (powerups.length === 0) {
            powerupCenterTimer -= dt;
            if (powerupCenterTimer <= 0) {
                powerupCenterTimer = 17 + simRand() * 6;
                const pos = findSafeFloorNear(ARENA_W / 2, ARENA_H / 2);
                spawnPowerup(pos.x, pos.y, true);
            }
        }

        // Step players
        const localTank = players.find((p) => p.id === (mp.active ? mp.localId : 'p1')) || players[0];
        const localInp = readLocalInput(localTank);

        for (let i = 0; i < players.length; i++) {
            const p = players[i];
            if (!p.alive) continue;
            if (!mp.active || p.id === mp.localId) {
                stepPlayerTank(p, localInp, dt);
            } else {
                const ri = mp.remoteInputs[p.id];
                if (ri) {
                    const pulseFire = ri.firePulse !== ri.lastFirePulse;
                    ri.lastFirePulse = ri.firePulse;
                    stepPlayerTank(p, {
                        mx: ri.mx || 0,
                        my: ri.my || 0,
                        aim: ri.aim,
                        fire: Boolean(ri.fire || pulseFire)
                    }, dt);
                } else {
                    stepPlayerTank(p, { mx: 0, my: 0, aim: p.turretAngle, fire: false }, dt);
                }
            }
        }

        // Step enemies (1P & MP Co-op)
        if (!mp.active || mp.mode === 'coop') {
            updateEnemies(dt);
        }

        resolveTankToTankCollisions();
        updateShells(dt);

        // Mode progression checks
        if (!mp.active) {
            // 1P wave clear check
            const aliveEnemies = enemies.filter((e) => e.alive).length;
            if (aliveEnemies === 0 && players[0] && players[0].alive) {
                if (waveClearTimer === 0) {
                    emitFx({ k: 'clear' });
                    awardScore1P(250 + wave * 50);
                    spawnPopup(ARENA_W / 2, ARENA_H / 2 - 40, `WAVE CLEAR +${250 + wave * 50}`, '#22c55e');
                    waveClearTimer = 1.65;
                } else {
                    waveClearTimer -= dt;
                    if (waveClearTimer <= 0) {
                        waveClearTimer = 0;
                        if (selectedMode === 'campaign' && wave >= CAMPAIGN_WAVES.length) {
                            finishSinglePlayer(true);
                            return;
                        }
                        const nextMap = (currentMapIdx + 1) % MAPS.length;
                        setupSinglePlayerWave(wave + 1, nextMap);
                    }
                }
            }
            updateHud();
        } else {
            updateMpHostProgression(dt);
            maybeSendHostSnapshot();
            updateHud();
        }
    }

    /* ---------- MULTIPLAYER (2-4P HOST-AUTHORITATIVE) ---------- */
    function getMpMapForRound(roundNum) {
        if (mp.arenaOpt === 'cycle') {
            return (roundNum - 1) % MAPS.length;
        }
        const fixed = parseInt(mp.arenaOpt, 10);
        return isFinite(fixed) ? ((fixed % MAPS.length) + MAPS.length) % MAPS.length : 0;
    }

    function setupMpRound(roundNum) {
        mp.roundNum = roundNum;
        wave = roundNum;
        mp.roundEndTimer = 0;
        waveClearTimer = 0;
        const mapIdx = getMpMapForRound(roundNum);
        loadMap(mapIdx);

        const prevById = {};
        players.forEach((p) => { prevById[p.id] = p; });

        players = mp.roster.map((rp, idx) => {
            const old = prevById[rp.id];
            const tank = createPlayerTank({
                id: rp.id,
                index: typeof rp.index === 'number' ? rp.index : idx,
                name: rp.name || ('P' + (idx + 1)),
                team: mp.mode === 'coop' ? 'players' : rp.id,
                score: old ? old.score : 0,
                wins: old ? old.wins : 0,
                kills: old ? old.kills : 0,
                lives: mp.mode === 'coop' ? Math.max(1, old ? Math.max(old.lives, 2) : 3) : 1,
                bankShots: old ? old.bankShots : 0
            });
            if (old && old.left) {
                tank.left = true;
                tank.alive = false;
            }
            tank.invuln = 1.6;
            return tank;
        });

        enemies = [];
        if (mp.mode === 'coop') {
            spawnWaveEnemies(roundNum);
            waveGraceTimer = 1.6;
            showBanner(`CO-OP WAVE ${roundNum}/6 · ${MAPS[currentMapIdx].name.toUpperCase()}`, `${enemies.length} Hostiles · Team Armor`, 2.2);
        } else {
            waveGraceTimer = 1.1;
            showBanner(`ROUND ${roundNum} · ${MAPS[currentMapIdx].name.toUpperCase()}`, `First to ${mp.roundsTarget} Round Wins`, 2.0);
        }
        powerupCenterTimer = 12;
        mpRefreshHud();
        sendHostSnapshotNow();
    }

    function mpRefreshHud() {
        if (!mp.active || !window.CGMP || !CGMP.isActive()) return;
        const sorted = players.slice().sort((a, b) => {
            if (mp.mode === 'versus') return (b.wins - a.wins) || (b.score - a.score);
            return b.score - a.score;
        });
        const rows = sorted.map((p) => ({
            id: p.id,
            name: p.id === mp.localId ? `${p.name} (You)` : p.name,
            value: mp.mode === 'versus'
                ? `${p.wins}/${mp.roundsTarget}★ · ${p.kills}K ${p.alive ? '' : (p.left ? 'Left' : '💀')}`
                : `${p.score.toLocaleString()} · ${p.alive ? '❤️'.repeat(Math.min(3, p.lives || 1)) : (p.left ? 'Left' : '💀')}`,
            active: p.id === mp.localId && p.alive,
            dead: !p.alive
        }));
        const status = mp.mode === 'versus'
            ? `Round ${mp.roundNum} · ${MAPS[currentMapIdx].name}`
            : `Co-op Wave ${mp.roundNum}/6 · ${enemies.filter((e) => e.alive).length} left`;
        if (typeof CGMP.setStandings === 'function') {
            CGMP.setStandings(rows, status);
        }
    }

    function broadcastAndShowMpResult(resultData) {
        if (mp.ended) return;
        mp.ended = true;
        if (mp.isHost && window.CGMP && CGMP.isActive()) {
            CGMP.send('match_end', resultData);
        }
        presentMpResultLocal(resultData);
    }

    function presentMpResultLocal(data) {
        mp.ended = true;
        if (!window.CGMP || typeof CGMP.showResult !== 'function') return;
        let outcome = data.outcome || 'draw';
        if (data.mode === 'versus') {
            if (data.winnerId === mp.localId) outcome = 'win';
            else if (!data.winnerId) outcome = 'draw';
            else outcome = 'loss';
        }
        CGMP.showResult({
            outcome,
            title: data.title || 'Match Complete',
            subtitle: data.subtitle || '',
            stats: data.stats || []
        });
    }

    function updateMpHostProgression(dt) {
        if (mp.ended) return;

        const connected = players.filter((p) => !p.left);
        if (mp.mode === 'versus') {
            // If only 1 connected player remains due to disconnects
            if (connected.length <= 1) {
                const winner = connected[0];
                broadcastAndShowMpResult({
                    mode: 'versus',
                    winnerId: winner ? winner.id : null,
                    title: winner ? `${winner.name} Wins!` : 'Match Ended',
                    subtitle: 'Rivals disconnected from the arena.',
                    stats: players.map((p) => ({
                        label: p.name,
                        value: `${p.wins} wins · ${p.kills} kills`
                    }))
                });
                return;
            }

            const alive = connected.filter((p) => p.alive);
            if (alive.length <= 1) {
                if (mp.roundEndTimer === 0) {
                    const roundWinner = alive[0] || null;
                    if (roundWinner) {
                        roundWinner.wins++;
                        roundWinner.score += 300;
                        showBanner(`${roundWinner.name.toUpperCase()} WINS ROUND ${mp.roundNum}!`, `${roundWinner.wins} / ${mp.roundsTarget} Round Wins`, 2.0);
                    } else {
                        showBanner(`ROUND ${mp.roundNum} DRAW!`, 'Mutual destruction!', 2.0);
                    }
                    emitFx({ k: 'clear' });
                    mpRefreshHud();
                    mp.roundEndTimer = 2.1;
                } else {
                    mp.roundEndTimer -= dt;
                    if (mp.roundEndTimer <= 0) {
                        const champ = connected.find((p) => p.wins >= mp.roundsTarget);
                        if (champ) {
                            const ranked = players.slice().sort((a, b) => (b.wins - a.wins) || (b.score - a.score));
                            broadcastAndShowMpResult({
                                mode: 'versus',
                                winnerId: champ.id,
                                title: `${champ.name} Claims Victory!`,
                                subtitle: `Won ${champ.wins} rounds across the arena!`,
                                stats: ranked.map((p, i) => ({
                                    label: `#${i + 1} ${p.name}`,
                                    value: `${p.wins}W · ${p.kills}K · ${p.bankShots} Bank`
                                }))
                            });
                        } else {
                            setupMpRound(mp.roundNum + 1);
                        }
                    }
                }
            }
        } else {
            // Co-op Campaign (6 escalating waves)
            const alivePlayers = connected.filter((p) => p.alive);
            if (alivePlayers.length === 0) {
                if (mp.roundEndTimer === 0) {
                    mp.roundEndTimer = 1.4;
                } else {
                    mp.roundEndTimer -= dt;
                    if (mp.roundEndTimer <= 0) {
                        const teamScore = players.reduce((s, p) => s + p.score, 0);
                        broadcastAndShowMpResult({
                            mode: 'coop',
                            outcome: 'coop-loss',
                            title: 'Squadron Defeated',
                            subtitle: `Fell on Co-op Wave ${mp.roundNum}/6 · Team Score ${teamScore.toLocaleString()}`,
                            stats: players.slice().sort((a, b) => b.score - a.score).map((p) => ({
                                label: p.name,
                                value: `${p.score.toLocaleString()} pts · ${p.kills}K`
                            }))
                        });
                    }
                }
                return;
            }

            const aliveEnemies = enemies.filter((e) => e.alive).length;
            if (aliveEnemies === 0) {
                if (waveClearTimer === 0) {
                    emitFx({ k: 'clear' });
                    players.forEach((p) => { if (!p.left) p.score += 300; });
                    mpRefreshHud();
                    waveClearTimer = 1.85;
                    showBanner(`WAVE ${mp.roundNum} CLEARED!`, mp.roundNum >= 6 ? 'All Hostiles Eliminated!' : 'Fallen Teammates Reviving...', 1.8);
                } else {
                    waveClearTimer -= dt;
                    if (waveClearTimer <= 0) {
                        if (mp.roundNum >= 6) {
                            const teamScore = players.reduce((s, p) => s + p.score, 0);
                            broadcastAndShowMpResult({
                                mode: 'coop',
                                outcome: 'coop-win',
                                title: 'Co-op Campaign Victory!',
                                subtitle: `Cleared all 6 waves! Combined Team Score: ${teamScore.toLocaleString()}`,
                                stats: players.slice().sort((a, b) => b.score - a.score).map((p) => ({
                                    label: p.name,
                                    value: `${p.score.toLocaleString()} pts · ${p.kills}K · ${p.bankShots} Bank`
                                }))
                            });
                        } else {
                            setupMpRound(mp.roundNum + 1);
                        }
                    }
                }
            }
        }
    }

    function buildHostSnapshot() {
        const snap = {
            m: currentMapIdx,
            w: mp.roundNum,
            g: encodeGrid(),
            t: players.map((p) => ({
                id: p.id,
                idx: p.index,
                n: p.name,
                x: Math.round(p.x * 10) / 10,
                y: Math.round(p.y * 10) / 10,
                ha: Math.round(p.hullAngle * 100) / 100,
                ta: Math.round(p.turretAngle * 100) / 100,
                al: p.alive ? 1 : 0,
                lf: p.left ? 1 : 0,
                inv: Math.round(p.invuln * 10) / 10,
                sh: Math.round(p.shieldTimer * 10) / 10,
                rap: Math.round(p.rapidTimer * 10) / 10,
                spd: Math.round(p.speedTimer * 10) / 10,
                rec: Math.round(p.recoil * 100) / 100,
                am: (p.rapidTimer > 0 ? 7 : 5) - countOwnedShells(p.id),
                ma: p.rapidTimer > 0 ? 7 : 5,
                sc: p.score,
                wn: p.wins,
                kl: p.kills,
                lv: p.lives
            })),
            e: enemies.filter((e) => e.alive).map((e) => ({
                id: e.id,
                ty: e.type,
                x: Math.round(e.x * 10) / 10,
                y: Math.round(e.y * 10) / 10,
                ha: Math.round(e.hullAngle * 100) / 100,
                ta: Math.round(e.turretAngle * 100) / 100,
                hp: e.hp,
                mh: e.maxHp,
                rec: Math.round(e.recoil * 100) / 100,
                tel: e.telegraphPts ? e.telegraphPts.map((pt) => [Math.round(pt.x), Math.round(pt.y)]) : null
            })),
            b: shells.map((s) => ({
                x: Math.round(s.x * 10) / 10,
                y: Math.round(s.y * 10) / 10,
                vx: Math.round(s.vx),
                vy: Math.round(s.vy),
                bc: s.bounces,
                mb: s.maxBounces,
                c: s.color,
                hv: s.heavy ? 1 : 0
            })),
            p: powerups.map((pu) => ({
                x: Math.round(pu.x),
                y: Math.round(pu.y),
                ty: pu.type
            })),
            bn: banner.timer > 0 ? { tx: banner.text, sb: banner.sub, tm: Math.round(banner.timer * 10) / 10 } : null,
            ev: mp.pendingEvents.length ? mp.pendingEvents.slice() : null
        };
        mp.pendingEvents.length = 0;
        return snap;
    }

    function sendHostSnapshotNow() {
        if (!mp.active || !mp.isHost || !window.CGMP || !CGMP.isActive()) return;
        mp.lastSnapSent = performance.now();
        CGMP.send('snap', buildHostSnapshot());
    }

    function maybeSendHostSnapshot() {
        const now = performance.now();
        if (now - mp.lastSnapSent >= 50 || mp.pendingEvents.length > 0) {
            sendHostSnapshotNow();
        }
    }

    function applyGuestSnapshot(snap) {
        if (!snap) return;
        if (typeof snap.m === 'number' && snap.m !== currentMapIdx) {
            loadMap(snap.m);
        }
        if (typeof snap.w === 'number') {
            if (snap.w !== mp.roundNum) {
                treads = [];
                scorches = [];
            }
            mp.roundNum = snap.w;
            wave = snap.w;
        }
        if (snap.g) decodeGrid(snap.g);

        // Players
        const nextPlayers = [];
        if (Array.isArray(snap.t)) {
            for (let i = 0; i < snap.t.length; i++) {
                const st = snap.t[i];
                let existing = mp.snapPlayers.get(st.id);
                if (!existing) {
                    existing = {
                        id: st.id,
                        index: st.idx || i,
                        name: st.n || ('P' + (i + 1)),
                        isPlayer: true,
                        color: PLAYER_COLORS[(st.idx || i) % PLAYER_COLORS.length],
                        dark: PLAYER_DARKS[(st.idx || i) % PLAYER_DARKS.length],
                        x: st.x, y: st.y,
                        tx: st.x, ty: st.y,
                        r: TANK_R,
                        hullAngle: st.ha, tHull: st.ha,
                        turretAngle: st.ta, tTurret: st.ta,
                        alive: Boolean(st.al),
                        left: Boolean(st.lf),
                        invuln: st.inv || 0,
                        shieldTimer: st.sh || 0,
                        rapidTimer: st.rap || 0,
                        speedTimer: st.spd || 0,
                        recoil: st.rec || 0,
                        ammoAvail: st.am,
                        maxAmmo: st.ma || 5,
                        score: st.sc || 0,
                        wins: st.wn || 0,
                        kills: st.kl || 0,
                        lives: st.lv !== undefined ? st.lv : 1
                    };
                    mp.snapPlayers.set(st.id, existing);
                } else {
                    // Teleport cleanly if respawned far away
                    if (Math.hypot(st.x - existing.x, st.y - existing.y) > 160) {
                        existing.x = st.x;
                        existing.y = st.y;
                    }
                    existing.tx = st.x;
                    existing.ty = st.y;
                    existing.tHull = st.ha;
                    existing.tTurret = st.ta;
                    existing.alive = Boolean(st.al);
                    existing.left = Boolean(st.lf);
                    existing.invuln = st.inv || 0;
                    existing.shieldTimer = st.sh || 0;
                    existing.rapidTimer = st.rap || 0;
                    existing.speedTimer = st.spd || 0;
                    existing.recoil = st.rec || 0;
                    existing.ammoAvail = st.am;
                    existing.maxAmmo = st.ma || 5;
                    existing.score = st.sc || 0;
                    existing.wins = st.wn || 0;
                    existing.kills = st.kl || 0;
                    existing.lives = st.lv !== undefined ? st.lv : 1;
                }
                nextPlayers.push(existing);
            }
        }
        players = nextPlayers;

        // Enemies
        const seenE = new Set();
        const nextEnemies = [];
        if (Array.isArray(snap.e)) {
            for (let i = 0; i < snap.e.length; i++) {
                const se = snap.e[i];
                seenE.add(se.id);
                const spec = ENEMY_SPECS[se.ty] || ENEMY_SPECS.sentry;
                let existing = mp.snapEnemies.get(se.id);
                if (!existing) {
                    existing = {
                        id: se.id,
                        type: se.ty,
                        isEnemy: true,
                        color: spec.color,
                        dark: spec.dark,
                        turretColor: spec.turret,
                        r: spec.r,
                        x: se.x, y: se.y,
                        tx: se.x, ty: se.y,
                        hullAngle: se.ha, tHull: se.ha,
                        turretAngle: se.ta, tTurret: se.ta,
                        alive: true,
                        hp: se.hp,
                        maxHp: se.mh || spec.hp,
                        recoil: se.rec || 0,
                        telegraphPts: se.tel ? se.tel.map((pt) => ({ x: pt[0], y: pt[1] })) : null
                    };
                    mp.snapEnemies.set(se.id, existing);
                } else {
                    existing.tx = se.x;
                    existing.ty = se.y;
                    existing.tHull = se.ha;
                    existing.tTurret = se.ta;
                    existing.hp = se.hp;
                    existing.recoil = se.rec || 0;
                    existing.telegraphPts = se.tel ? se.tel.map((pt) => ({ x: pt[0], y: pt[1] })) : null;
                }
                nextEnemies.push(existing);
            }
        }
        mp.snapEnemies.forEach((_, key) => {
            if (!seenE.has(key)) mp.snapEnemies.delete(key);
        });
        enemies = nextEnemies;

        // Shells
        shells = Array.isArray(snap.b) ? snap.b.map((sb) => ({
            x: sb.x, y: sb.y, vx: sb.vx, vy: sb.vy,
            r: sb.hv ? 5.0 : SHELL_R,
            bounces: sb.bc || 0,
            maxBounces: sb.mb || 1,
            color: sb.c || '#f97316',
            heavy: Boolean(sb.hv)
        })) : [];

        // Powerups
        powerups = Array.isArray(snap.p) ? snap.p.map((sp) => {
            const def = POWERUP_DEFS[sp.ty] || POWERUP_DEFS.rapid;
            return { x: sp.x, y: sp.y, r: 14, type: def.type, color: def.color, icon: def.icon, bob: performance.now() * 0.004 };
        }) : [];

        if (snap.bn && snap.bn.tm > 0) {
            banner.text = snap.bn.tx;
            banner.sub = snap.bn.sb;
            banner.timer = snap.bn.tm;
            banner.maxTimer = Math.max(banner.maxTimer, snap.bn.tm);
        } else if (banner.timer > 0) {
            banner.timer = Math.min(banner.timer, 0.15);
        }

        if (Array.isArray(snap.ev)) {
            for (let i = 0; i < snap.ev.length; i++) {
                applyEventFx(snap.ev[i]);
            }
        }

        mpRefreshHud();
        updateHud();
    }

    function updateMpGuest(dt) {
        const localTank = players.find((p) => p.id === mp.localId);
        const inp = readLocalInput(localTank);
        const now = performance.now();

        let immediate = false;
        if (inp.fire && !mp.prevLocalFire) {
            mp.localFirePulse++;
            immediate = true;
        }
        mp.prevLocalFire = inp.fire;
        if (immediate || now - mp.lastInputSent >= 40) {
            mp.lastInputSent = now;
            if (window.CGMP && CGMP.isActive()) {
                CGMP.send('input', {
                    mx: Math.round(inp.mx * 100) / 100,
                    my: Math.round(inp.my * 100) / 100,
                    aim: Math.round(inp.aim * 100) / 100,
                    fire: inp.fire ? 1 : 0,
                    fp: mp.localFirePulse
                }, { toHostOnly: true });
            }
        }

        // Smooth interpolation of snapshot actors
        const lerpRate = Math.min(1, dt * 16);
        for (let i = 0; i < players.length; i++) {
            const p = players[i];
            if (typeof p.tx === 'number') {
                p.x += (p.tx - p.x) * lerpRate;
                p.y += (p.ty - p.y) * lerpRate;
                p.hullAngle = lerpAngle(p.hullAngle, p.tHull, lerpRate);
                if (p.id === mp.localId && (mouse.active || touchInput.aim.hasAim)) {
                    p.turretAngle = inp.aim; // instant local turret response
                } else {
                    p.turretAngle = lerpAngle(p.turretAngle, p.tTurret, lerpRate);
                }
            }
        }
        for (let i = 0; i < enemies.length; i++) {
            const e = enemies[i];
            if (typeof e.tx === 'number') {
                e.x += (e.tx - e.x) * lerpRate;
                e.y += (e.ty - e.y) * lerpRate;
                e.hullAngle = lerpAngle(e.hullAngle, e.tHull, lerpRate);
                e.turretAngle = lerpAngle(e.turretAngle, e.tTurret, lerpRate);
            }
        }
        for (let i = 0; i < shells.length; i++) {
            shells[i].x += shells[i].vx * dt;
            shells[i].y += shells[i].vy * dt;
        }
        for (let i = 0; i < powerups.length; i++) {
            powerups[i].bob += dt * 4.5;
        }
    }

    /* ---------- CANVAS RENDERING ---------- */
    function drawArena(pal) {
        // Outer letterbox background
        ctx.fillStyle = pal.outer;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.save();
        let sx = 0, sy = 0;
        if (shake.power > 0) {
            sx = (Math.random() - 0.5) * shake.power * renderScale;
            sy = (Math.random() - 0.5) * shake.power * renderScale;
        }
        ctx.translate(renderOffsetX + sx, renderOffsetY + sy);
        ctx.scale(renderScale, renderScale);

        // Arena outer frame shadow
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = 22;
        ctx.fillStyle = pal.floorA;
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        ctx.restore();

        // Floor checkerboard tiles
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                ctx.fillStyle = ((r + c) & 1) === 0 ? pal.floorA : pal.floorB;
                ctx.fillRect(c * TILE, r * TILE, TILE, TILE);
            }
        }

        // Subtle tactical grid lines
        ctx.strokeStyle = pal.gridLine;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let c = 1; c < COLS; c++) {
            ctx.moveTo(c * TILE + 0.5, TILE);
            ctx.lineTo(c * TILE + 0.5, ARENA_H - TILE);
        }
        for (let r = 1; r < ROWS; r++) {
            ctx.moveTo(TILE, r * TILE + 0.5);
            ctx.lineTo(ARENA_W - TILE, r * TILE + 0.5);
        }
        ctx.stroke();

        // Scorch marks on floor
        for (let i = 0; i < scorches.length; i++) {
            const sc = scorches[i];
            const grad = ctx.createRadialGradient(sc.x, sc.y, 2, sc.x, sc.y, sc.r);
            grad.addColorStop(0, pal.scorch);
            grad.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(sc.x, sc.y, sc.r, 0, Math.PI * 2);
            ctx.fill();
        }

        // Fading tread tracks
        for (let i = 0; i < treads.length; i++) {
            const tr = treads[i];
            const alpha = clamp(tr.life / tr.maxLife, 0, 1);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.fillStyle = pal.tread;
            ctx.translate(tr.x1, tr.y1);
            ctx.rotate(tr.angle);
            ctx.fillRect(-3.5, -2, 7, 4);
            ctx.restore();

            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.fillStyle = pal.tread;
            ctx.translate(tr.x2, tr.y2);
            ctx.rotate(tr.angle);
            ctx.fillRect(-3.5, -2, 7, 4);
            ctx.restore();
        }

        // Pass 1: Trenches (recessed into floor)
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                if (grid[r][c] !== TILE_TRENCH) continue;
                const x = c * TILE;
                const y = r * TILE;
                ctx.fillStyle = pal.trenchBg;
                ctx.fillRect(x, y, TILE, TILE);

                // Inner depth bevel
                ctx.strokeStyle = pal.trenchRim;
                ctx.lineWidth = 3;
                ctx.strokeRect(x + 1.5, y + 1.5, TILE - 3, TILE - 3);

                // Subtle diagonal depth hatch
                ctx.strokeStyle = pal.trenchHatch;
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(x + 6, y + TILE - 6);
                ctx.lineTo(x + TILE - 6, y + 6);
                ctx.moveTo(x + 6, y + TILE * 0.5);
                ctx.lineTo(x + TILE * 0.5, y + 6);
                ctx.moveTo(x + TILE * 0.5, y + TILE - 6);
                ctx.lineTo(x + TILE - 6, y + TILE * 0.5);
                ctx.stroke();
            }
        }

        // Pass 2: Wall / Crate / Brick drop shadows
        ctx.fillStyle = pal.shadow;
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                const t = grid[r][c];
                if (t === TILE_WALL || t === TILE_CRATE || t === TILE_BRICK) {
                    ctx.fillRect(c * TILE + 5, r * TILE + 6, TILE, TILE);
                }
            }
        }

        // Pass 3: Solid Walls, Wooden Crates, Cracked Brick Walls
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                const t = grid[r][c];
                const x = c * TILE;
                const y = r * TILE;

                if (t === TILE_WALL) {
                    ctx.fillStyle = pal.wallFace;
                    ctx.fillRect(x, y, TILE, TILE);
                    ctx.fillStyle = pal.wallTop;
                    ctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 6);
                    // Top highlight bevel
                    ctx.fillStyle = pal.wallHi;
                    ctx.fillRect(x + 2, y + 2, TILE - 4, 3);
                    ctx.fillRect(x + 2, y + 2, 3, TILE - 6);
                    // Corner steel rivets
                    ctx.fillStyle = pal.wallRivet;
                    ctx.fillRect(x + 7, y + 7, 3, 3);
                    ctx.fillRect(x + TILE - 10, y + 7, 3, 3);
                    ctx.fillRect(x + 7, y + TILE - 12, 3, 3);
                    ctx.fillRect(x + TILE - 10, y + TILE - 12, 3, 3);
                    ctx.strokeStyle = pal.wallStroke;
                    ctx.lineWidth = 1.2;
                    ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
                } else if (t === TILE_CRATE) {
                    const pad = 3;
                    const s = TILE - pad * 2;
                    ctx.fillStyle = pal.crateFill;
                    ctx.fillRect(x + pad, y + pad, s, s);
                    // Wood planks & cross brace
                    ctx.strokeStyle = pal.cratePlank;
                    ctx.lineWidth = 3;
                    ctx.strokeRect(x + pad + 4, y + pad + 4, s - 8, s - 8);
                    ctx.beginPath();
                    ctx.moveTo(x + pad + 4, y + pad + 4);
                    ctx.lineTo(x + pad + s - 4, y + pad + s - 4);
                    ctx.moveTo(x + pad + s - 4, y + pad + 4);
                    ctx.lineTo(x + pad + 4, y + pad + s - 4);
                    ctx.stroke();
                    // Highlight rim
                    ctx.fillStyle = pal.crateHi;
                    ctx.fillRect(x + pad + 1, y + pad + 1, s - 2, 2.5);
                    ctx.strokeStyle = pal.crateStroke;
                    ctx.lineWidth = 1.6;
                    ctx.strokeRect(x + pad, y + pad, s, s);
                } else if (t === TILE_BRICK) {
                    ctx.fillStyle = pal.brickFill;
                    ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
                    // Mortar courses
                    ctx.strokeStyle = pal.brickMortar;
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.moveTo(x + 1, y + 16);
                    ctx.lineTo(x + TILE - 1, y + 16);
                    ctx.moveTo(x + 1, y + 32);
                    ctx.lineTo(x + TILE - 1, y + 32);
                    ctx.moveTo(x + 24, y + 1);
                    ctx.lineTo(x + 24, y + 16);
                    ctx.moveTo(x + 12, y + 16);
                    ctx.lineTo(x + 12, y + 32);
                    ctx.moveTo(x + 36, y + 16);
                    ctx.lineTo(x + 36, y + 32);
                    ctx.moveTo(x + 24, y + 32);
                    ctx.lineTo(x + 24, y + TILE - 1);
                    ctx.stroke();
                    // Damage cracks at 1 HP
                    if (tileHp[r][c] === 1) {
                        ctx.strokeStyle = pal.brickCrack;
                        ctx.lineWidth = 2.4;
                        ctx.beginPath();
                        ctx.moveTo(x + 8, y + 6);
                        ctx.lineTo(x + 22, y + 20);
                        ctx.lineTo(x + 17, y + 31);
                        ctx.lineTo(x + 33, y + 42);
                        ctx.moveTo(x + 22, y + 20);
                        ctx.lineTo(x + 38, y + 14);
                        ctx.stroke();
                    }
                    ctx.strokeStyle = pal.brickStroke;
                    ctx.lineWidth = 1.4;
                    ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
                }
            }
        }

        // Power-ups on floor
        for (let i = 0; i < powerups.length; i++) {
            const pu = powerups[i];
            const pulse = 1 + Math.sin(pu.bob) * 0.08;
            ctx.save();
            ctx.translate(pu.x, pu.y);
            ctx.scale(pulse, pulse);

            // Glow halo
            ctx.fillStyle = pu.color;
            ctx.globalAlpha = 0.22;
            ctx.beginPath();
            ctx.arc(0, 0, pu.r + 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;

            // Octagonal/round badge
            ctx.fillStyle = theme.isLight ? '#ffffff' : '#0f172a';
            ctx.strokeStyle = pu.color;
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.arc(0, 0, pu.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.font = '700 14px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = pu.color;
            ctx.fillText(pu.icon, 0, 1);
            ctx.restore();
        }

        // Local player tactical aiming sightline + first ricochet hint
        const localTank = players.find((p) => p.id === (mp.active ? mp.localId : 'p1'));
        if (gameState === STATE_PLAYING && localTank && localTank.alive) {
            const barrelStart = localTank.r + 10;
            const rx0 = localTank.x + Math.cos(localTank.turretAngle) * barrelStart;
            const ry0 = localTank.y + Math.sin(localTank.turretAngle) * barrelStart;
            const ray = raycastArena(rx0, ry0, localTank.turretAngle, 1, 560);
            if (ray.pts.length >= 2) {
                ctx.save();
                ctx.lineCap = 'round';
                ctx.setLineDash([5, 7]);
                ctx.lineWidth = 2;
                ctx.strokeStyle = pal.sight;
                ctx.beginPath();
                ctx.moveTo(ray.pts[0].x, ray.pts[0].y);
                ctx.lineTo(ray.pts[1].x, ray.pts[1].y);
                ctx.stroke();

                // First ricochet reflection hint
                if (ray.pts.length >= 3) {
                    const p1 = ray.pts[1];
                    const p2 = ray.pts[2];
                    const segDist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
                    const capLen = Math.min(segDist, 145);
                    const ux = (p2.x - p1.x) / Math.max(1, segDist);
                    const uy = (p2.y - p1.y) / Math.max(1, segDist);
                    ctx.strokeStyle = pal.sightBounce;
                    ctx.setLineDash([4, 6]);
                    ctx.beginPath();
                    ctx.moveTo(p1.x, p1.y);
                    ctx.lineTo(p1.x + ux * capLen, p1.y + uy * capLen);
                    ctx.stroke();

                    // Bounce point dot
                    ctx.setLineDash([]);
                    ctx.fillStyle = pal.sightBounce;
                    ctx.beginPath();
                    ctx.arc(p1.x, p1.y, 3.5, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.restore();
            }
        }

        // Sniper enemy laser telegraphs
        for (let i = 0; i < enemies.length; i++) {
            const e = enemies[i];
            if (!e.alive || !e.telegraphPts || e.telegraphPts.length < 2) continue;
            ctx.save();
            ctx.strokeStyle = 'rgba(244, 63, 94, 0.72)';
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 4]);
            ctx.beginPath();
            ctx.moveTo(e.telegraphPts[0].x, e.telegraphPts[0].y);
            for (let k = 1; k < e.telegraphPts.length; k++) {
                ctx.lineTo(e.telegraphPts[k].x, e.telegraphPts[k].y);
            }
            ctx.stroke();
            ctx.restore();
        }

        // Render Enemies
        for (let i = 0; i < enemies.length; i++) {
            if (enemies[i].alive) drawTank(enemies[i], pal);
        }

        // Render Players
        for (let i = 0; i < players.length; i++) {
            if (players[i].alive) drawTank(players[i], pal);
        }

        // Render Shells (above trenches and walls shadow)
        for (let i = 0; i < shells.length; i++) {
            drawShell(shells[i]);
        }

        // Render Particles
        for (let i = 0; i < particles.length; i++) {
            const p = particles[i];
            const t = clamp(p.life / p.maxLife, 0, 1);
            ctx.save();
            ctx.globalAlpha = t;
            if (p.shape === 'ring') {
                const rad = p.size + (p.endSize - p.size) * (1 - t);
                ctx.strokeStyle = p.color;
                ctx.lineWidth = 3.5 * t;
                ctx.beginPath();
                ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
                ctx.stroke();
            } else if (p.shape === 'muzzle') {
                ctx.translate(p.x, p.y);
                ctx.rotate(p.angle || 0);
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(p.size, -5.5);
                ctx.lineTo(p.size * 1.25, 0);
                ctx.lineTo(p.size, 5.5);
                ctx.closePath();
                ctx.fill();
            } else if (p.shape === 'rect') {
                ctx.translate(p.x, p.y);
                ctx.rotate(p.rot || 0);
                ctx.fillStyle = p.color;
                ctx.fillRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size * 0.72);
            } else {
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * t), 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }

        // Floating Score / Bank-Shot Popups
        for (let i = 0; i < popups.length; i++) {
            const pop = popups[i];
            const alpha = clamp(pop.life / (pop.maxLife * 0.45), 0, 1);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.font = '800 14px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.lineWidth = 3.5;
            ctx.strokeStyle = 'rgba(0,0,0,0.75)';
            ctx.strokeText(pop.text, pop.x, pop.y);
            ctx.fillStyle = pop.color;
            ctx.fillText(pop.text, pop.x, pop.y);
            ctx.restore();
        }

        // Wave / Round Banner
        if (banner.timer > 0 && gameState === STATE_PLAYING) {
            const alpha = Math.min(1, banner.timer * 2.2, (banner.maxTimer - banner.timer + 0.15) * 4);
            ctx.save();
            ctx.globalAlpha = clamp(alpha, 0, 1);
            const bw = 420;
            const bh = 68;
            const bx = (ARENA_W - bw) / 2;
            const by = ARENA_H * 0.18;
            ctx.fillStyle = pal.bannerBg;
            ctx.strokeStyle = theme.accent || '#e4572e';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.roundRect(bx, by, bw, bh, 8);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = pal.bannerInk;
            ctx.font = '800 20px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(banner.text, ARENA_W / 2, by + 25);

            if (banner.sub) {
                ctx.fillStyle = pal.bannerSub;
                ctx.font = '600 12.5px Inter, sans-serif';
                ctx.fillText(banner.sub, ARENA_W / 2, by + 48);
            }
            ctx.restore();
        }

        // Crisp Desktop Crosshair Reticle
        if (gameState === STATE_PLAYING && !paused && !helpOpen && mouse.active && !isTouchCapable) {
            const mx = clamp(mouse.x, 0, ARENA_W);
            const my = clamp(mouse.y, 0, ARENA_H);
            ctx.save();
            ctx.translate(mx, my);
            ctx.strokeStyle = pal.crosshair;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 0, 10, 0, Math.PI * 2);
            ctx.moveTo(-15, 0); ctx.lineTo(-6, 0);
            ctx.moveTo(6, 0); ctx.lineTo(15, 0);
            ctx.moveTo(0, -15); ctx.lineTo(0, -6);
            ctx.moveTo(0, 6); ctx.lineTo(0, 15);
            ctx.stroke();
            ctx.fillStyle = pal.crosshair;
            ctx.beginPath();
            ctx.arc(0, 0, 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        // Arena outer border stroke
        ctx.strokeStyle = pal.arenaBorder;
        ctx.lineWidth = 2;
        ctx.strokeRect(0, 0, ARENA_W, ARENA_H);

        ctx.restore();
    }

    function drawTank(tank, pal) {
        const blink = tank.invuln > 0 && Math.floor(performance.now() / 80) % 2 === 0;
        const r = tank.r;
        const isHeavy = tank.isEnemy && tank.type === 'heavy';

        ctx.save();
        ctx.translate(tank.x, tank.y);

        // Ground shadow
        ctx.fillStyle = pal.shadow;
        ctx.beginPath();
        ctx.ellipse(3, 5, r * 1.05, r * 0.92, 0, 0, Math.PI * 2);
        ctx.fill();

        if (blink) ctx.globalAlpha = 0.45;

        // Hull & Treads
        ctx.save();
        ctx.rotate(tank.hullAngle);

        const hullLen = r * 1.92;
        const hullWid = r * 1.62;
        const treadH = r * 0.44;

        // Left & right treads
        ctx.fillStyle = '#181c24';
        ctx.strokeStyle = '#090b0f';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(-hullLen * 0.52, -hullWid * 0.54, hullLen * 1.04, treadH, 3);
        ctx.roundRect(-hullLen * 0.52, hullWid * 0.54 - treadH, hullLen * 1.04, treadH, 3);
        ctx.fill();
        ctx.stroke();

        // Armored Hull Body
        ctx.fillStyle = tank.dark || '#1e293b';
        ctx.beginPath();
        ctx.roundRect(-hullLen * 0.46, -hullWid * 0.40, hullLen * 0.92, hullWid * 0.80, 4);
        ctx.fill();

        ctx.fillStyle = tank.color;
        ctx.beginPath();
        ctx.roundRect(-hullLen * 0.40, -hullWid * 0.34, hullLen * 0.80, hullWid * 0.68, 3);
        ctx.fill();

        // Front chevron indicator
        ctx.fillStyle = 'rgba(255,255,255,0.38)';
        ctx.beginPath();
        ctx.moveTo(hullLen * 0.34, 0);
        ctx.lineTo(hullLen * 0.18, -5);
        ctx.lineTo(hullLen * 0.18, 5);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#0b0e14';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(-hullLen * 0.46, -hullWid * 0.40, hullLen * 0.92, hullWid * 0.80, 4);
        ctx.stroke();
        ctx.restore();

        // Turret & Recoiling Barrel
        ctx.save();
        ctx.rotate(tank.turretAngle);
        const kick = (tank.recoil || 0) * 4.5;
        const barrelLen = (isHeavy ? r + 13 : r + 10) - kick;

        ctx.fillStyle = '#1f2937';
        ctx.strokeStyle = '#090b0f';
        ctx.lineWidth = 1.4;

        if (isHeavy) {
            // Twin heavy barrels
            ctx.beginPath();
            ctx.roundRect(4 - kick, -7.2, barrelLen - 4, 4.8, 1.5);
            ctx.roundRect(4 - kick, 2.4, barrelLen - 4, 4.8, 1.5);
            ctx.fill();
            ctx.stroke();
        } else {
            const bw = tank.isEnemy && tank.type === 'sniper' ? 5.2 : 6.4;
            ctx.beginPath();
            ctx.roundRect(3 - kick, -bw / 2, barrelLen - 3, bw, 2);
            ctx.fill();
            ctx.stroke();
            // Muzzle tip ring
            ctx.fillStyle = tank.color;
            ctx.fillRect(barrelLen - 4.5, -bw / 2 - 0.6, 4.5, bw + 1.2);
        }

        // Turret cupola
        const turR = r * (isHeavy ? 0.66 : 0.56);
        ctx.fillStyle = tank.turretColor || tank.color;
        ctx.strokeStyle = '#090b0f';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(-1, 0, turR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Hatch highlight
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.beginPath();
        ctx.arc(-2.5, -2, turR * 0.38, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.globalAlpha = 1;

        // Hexagonal Energy Shield Barrier
        if (tank.shieldTimer > 0) {
            const pulse = 0.72 + 0.25 * Math.sin(performance.now() * 0.01);
            ctx.save();
            ctx.rotate(performance.now() * 0.0012);
            ctx.strokeStyle = '#38bdf8';
            ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
            ctx.globalAlpha = pulse;
            ctx.lineWidth = 2.4;
            const sr = r + 7;
            ctx.beginPath();
            for (let k = 0; k < 6; k++) {
                const a = (k / 6) * Math.PI * 2;
                const px = Math.cos(a) * sr;
                const py = Math.sin(a) * sr;
                if (k === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        }

        // Armored Enemy HP Pips (Sniper 2HP, Juggernaut 3HP)
        if (tank.isEnemy && tank.maxHp > 1) {
            const pipW = 9;
            const gap = 3;
            const totalW = tank.maxHp * pipW + (tank.maxHp - 1) * gap;
            const sx = -totalW / 2;
            const sy = -r - 12;
            for (let k = 0; k < tank.maxHp; k++) {
                ctx.fillStyle = k < tank.hp ? '#facc15' : 'rgba(15, 23, 42, 0.7)';
                ctx.strokeStyle = '#090b0f';
                ctx.lineWidth = 1;
                ctx.fillRect(sx + k * (pipW + gap), sy, pipW, 4);
                ctx.strokeRect(sx + k * (pipW + gap), sy, pipW, 4);
            }
        }

        // MP Player Name Tag
        if (mp.active && tank.isPlayer) {
            const label = tank.name.slice(0, 12);
            ctx.font = '700 10px "JetBrains Mono", monospace';
            const tw = ctx.measureText(label).width + 10;
            const ty = -r - 17;
            ctx.fillStyle = pal.nameTagBg;
            ctx.strokeStyle = tank.color;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.roundRect(-tw / 2, ty - 7, tw, 14, 4);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = pal.nameTagInk;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, 0, ty);
        }

        ctx.restore();
    }

    function drawShell(s) {
        ctx.save();
        const ang = Math.atan2(s.vy, s.vx);
        ctx.translate(s.x, s.y);
        ctx.rotate(ang);

        // Motion trail
        const trailLen = s.bounces > 0 ? 18 : 13;
        const grad = ctx.createLinearGradient(-trailLen, 0, 0, 0);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(1, s.bounces > 0 ? '#facc15' : (s.color || '#f97316'));
        ctx.strokeStyle = grad;
        ctx.lineWidth = s.r * 1.3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-trailLen, 0);
        ctx.lineTo(0, 0);
        ctx.stroke();

        // Glowing shell core
        ctx.fillStyle = s.bounces > 0 ? '#fef08a' : '#ffffff';
        ctx.strokeStyle = s.bounces > 0 ? '#f59e0b' : (s.color || '#f97316');
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, s.r * 1.35, s.r * 0.92, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }

    /* ---------- HUD & OVERLAY SYNC ---------- */
    let pauseBtnEl = null;
    let helpBtnEl = null;

    function updateHud() {
        const localTank = players.find((p) => p.id === (mp.active ? mp.localId : 'p1')) || players[0];

        if (scoreDisplay) scoreDisplay.textContent = (mp.active && localTank ? localTank.score : score).toLocaleString();
        if (highDisplay) highDisplay.textContent = highScore.toLocaleString();
        if (startBestScore) startBestScore.textContent = highScore.toLocaleString();
        if (waveDisplay) waveDisplay.textContent = mp.active ? String(mp.roundNum) : String(wave);
        if (mapDisplay) mapDisplay.textContent = MAPS[currentMapIdx].name;

        const shownLives = mp.active
            ? (localTank ? (mp.mode === 'versus' ? (localTank.alive ? 1 : 0) : (localTank.lives || 0)) : 0)
            : lives;
        if (livesDisplay) {
            livesDisplay.textContent = shownLives > 0 ? '❤️'.repeat(Math.min(5, shownLives)) : '💀';
        }

        // Ammo pips
        if (ammoDisplay) {
            let maxAmmo = 5;
            let avail = 5;
            if (localTank) {
                if (mp.active && !mp.isHost) {
                    maxAmmo = localTank.maxAmmo || 5;
                    avail = clamp(localTank.ammoAvail !== undefined ? localTank.ammoAvail : maxAmmo, 0, maxAmmo);
                } else {
                    maxAmmo = localTank.rapidTimer > 0 ? 7 : 5;
                    avail = clamp(maxAmmo - countOwnedShells(localTank.id), 0, maxAmmo);
                }
            }
            ammoDisplay.textContent = '●'.repeat(avail) + '○'.repeat(maxAmmo - avail);
        }

        // Active power-up pill
        if (powerupPill && powerupLabel && powerupFill) {
            let activePu = null;
            if (localTank && gameState === STATE_PLAYING) {
                if (localTank.shieldTimer > 0) activePu = { label: POWERUP_DEFS.shield.label, pct: localTank.shieldTimer / POWERUP_DEFS.shield.duration };
                else if (localTank.rapidTimer > 0) activePu = { label: POWERUP_DEFS.rapid.label, pct: localTank.rapidTimer / POWERUP_DEFS.rapid.duration };
                else if (localTank.speedTimer > 0) activePu = { label: POWERUP_DEFS.speed.label, pct: localTank.speedTimer / POWERUP_DEFS.speed.duration };
            }
            if (activePu) {
                powerupPill.classList.add('show');
                powerupLabel.textContent = activePu.label;
                powerupFill.style.width = `${Math.round(clamp(activePu.pct, 0, 1) * 100)}%`;
            } else {
                powerupPill.classList.remove('show');
            }
        }

        if (pauseScoreEl) pauseScoreEl.textContent = score.toLocaleString();
        if (pauseBestEl) pauseBestEl.textContent = highScore.toLocaleString();
        if (pauseWaveEl) pauseWaveEl.textContent = String(wave);
        if (pauseKillsEl) pauseKillsEl.textContent = String(kills);
    }

    function resetTouchSticks() {
        touchInput.move.id = null;
        touchInput.move.dx = 0;
        touchInput.move.dy = 0;
        touchInput.aim.id = null;
        touchInput.aim.dx = 0;
        touchInput.aim.dy = 0;
        touchInput.aim.mag = 0;
        touchInput.aim.hasAim = false;
        touchInput.fireHeld = false;
        if (moveStickKnob) moveStickKnob.style.transform = 'translate(0px, 0px)';
        if (aimStickKnob) aimStickKnob.style.transform = 'translate(0px, 0px)';
        if (touchFireBtn) touchFireBtn.classList.remove('pressed');
    }

    function syncOverlays() {
        if (startOverlay) startOverlay.classList.toggle('active', gameState === STATE_START && !mp.active);
        if (pauseOverlay) pauseOverlay.classList.toggle('active', paused && gameState === STATE_PLAYING && !mp.active);
        if (gameOverOverlay) gameOverOverlay.classList.toggle('active', gameState === STATE_GAMEOVER && !mp.active);
        if (helpOverlay) helpOverlay.classList.toggle('active', helpOpen);

        const playingLive = gameState === STATE_PLAYING && !paused && !helpOpen;
        if (touchControls) touchControls.classList.toggle('active', playingLive);
        if (!playingLive) resetTouchSticks();

        canvas.style.cursor = (playingLive && !isTouchCapable) ? 'none' : 'default';

        if (pauseBtnEl) pauseBtnEl.classList.toggle('active', paused);
        if (helpBtnEl) helpBtnEl.classList.toggle('active', helpOpen);
    }

    function setPaused(next) {
        if (mp.active) return;
        if (gameState !== STATE_PLAYING) return;
        paused = Boolean(next);
        syncOverlays();
        updateHud();
        if (window.CG && typeof window.CG.sfx === 'function') window.CG.sfx(paused ? 'open' : 'close');
    }

    function togglePause() {
        if (helpOpen) { setHelpOpen(false); return; }
        if (mp.active) return;
        if (gameState === STATE_PLAYING) setPaused(!paused);
    }

    function setHelpOpen(next) {
        helpOpen = Boolean(next);
        if (!mp.active && helpOpen && gameState === STATE_PLAYING && !paused) {
            paused = true;
        }
        syncOverlays();
        if (window.CG && typeof window.CG.sfx === 'function') window.CG.sfx(helpOpen ? 'open' : 'close');
    }

    /* ---------- TOP-RIGHT ACTIONS & UI BINDINGS ---------- */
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
                    title: 'Manual (H)',
                    ariaLabel: 'Field Manual',
                    iconHtml: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>',
                    onClick: () => setHelpOpen(!helpOpen)
                }
            ]
        });
        pauseBtnEl = $('pauseBtn');
        helpBtnEl = $('helpBtn');
    }

    function selectStartMode(mode) {
        if (mode === 'mp') {
            if (window.CGMP && typeof window.CGMP.openModal === 'function') {
                window.CGMP.openModal();
            } else if (window.CG && typeof window.CG.toast === 'function') {
                window.CG.toast('Multiplayer module unavailable', 'fa-users');
            }
            return;
        }
        selectedMode = mode === 'endless' ? 'endless' : 'campaign';
        if (modeCampaignBtn) modeCampaignBtn.classList.toggle('active', selectedMode === 'campaign');
        if (modeEndlessBtn) modeEndlessBtn.classList.toggle('active', selectedMode === 'endless');
        if (modeMpBtn) modeMpBtn.classList.remove('active');
        if (window.CG && typeof window.CG.sfx === 'function') window.CG.sfx('click');
    }

    if (modeCampaignBtn) modeCampaignBtn.addEventListener('click', () => selectStartMode('campaign'));
    if (modeEndlessBtn) modeEndlessBtn.addEventListener('click', () => selectStartMode('endless'));
    if (modeMpBtn) modeMpBtn.addEventListener('click', () => selectStartMode('mp'));

    if (mapSelect) {
        mapSelect.addEventListener('change', () => {
            selectedStartMap = parseInt(mapSelect.value, 10) || 0;
            if (gameState === STATE_START) {
                loadMap(selectedStartMap);
            }
        });
    }

    if (startBtn) startBtn.addEventListener('click', startSinglePlayer);
    if (startHelpBtn) startHelpBtn.addEventListener('click', () => setHelpOpen(true));
    if (resumeBtn) resumeBtn.addEventListener('click', () => setPaused(false));
    if (restartBtn) restartBtn.addEventListener('click', () => { if (!mp.active) startSinglePlayer(); });
    if (quitToMenuBtn) quitToMenuBtn.addEventListener('click', returnToMenu);
    if (playAgainBtn) playAgainBtn.addEventListener('click', () => { if (!mp.active) startSinglePlayer(); });
    if (gameOverMenuBtn) gameOverMenuBtn.addEventListener('click', returnToMenu);
    if (closeHelpBtn) closeHelpBtn.addEventListener('click', () => setHelpOpen(false));
    if (helpDoneBtn) helpDoneBtn.addEventListener('click', () => setHelpOpen(false));
    if (helpOverlay) {
        helpOverlay.addEventListener('click', (e) => {
            if (e.target === helpOverlay) setHelpOpen(false);
        });
    }

    /* ---------- KEYBOARD & MOUSE INPUT LISTENERS ---------- */
    function isMpModalOpen() {
        return Boolean(document.querySelector('.cgmp-overlay.open'));
    }

    window.addEventListener('keydown', (e) => {
        if (isMpModalOpen()) return;
        const tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
            if (e.code === 'Escape' && helpOpen) setHelpOpen(false);
            return;
        }

        if (e.code === 'KeyP' || e.code === 'Escape') {
            if (e.code === 'Escape') {
                const pop = document.getElementById('cg-theme-popover');
                if (pop && pop.classList.contains('open')) return;
            }
            if (helpOpen) { e.preventDefault(); setHelpOpen(false); }
            else if (gameState === STATE_PLAYING && !mp.active) { e.preventDefault(); togglePause(); }
            return;
        }
        if (e.code === 'KeyH') {
            e.preventDefault();
            setHelpOpen(!helpOpen);
            return;
        }
        if (e.code === 'Space' && gameState === STATE_PLAYING && !paused && !helpOpen) {
            e.preventDefault();
        }
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && gameState === STATE_PLAYING) {
            e.preventDefault();
        }
        keys[e.code] = true;
    });

    window.addEventListener('keyup', (e) => {
        keys[e.code] = false;
    });

    window.addEventListener('blur', () => {
        for (const k in keys) keys[k] = false;
        mouse.down = false;
        resetTouchSticks();
    });

    canvas.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch') return;
        const pos = clientToArena(e.clientX, e.clientY);
        mouse.x = pos.x;
        mouse.y = pos.y;
        mouse.active = true;
        touchInput.aim.hasAim = false;
    });

    canvas.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'touch') return;
        if (e.button !== 0) return;
        if (gameState !== STATE_PLAYING || paused || helpOpen || isMpModalOpen()) return;
        const pos = clientToArena(e.clientX, e.clientY);
        mouse.x = pos.x;
        mouse.y = pos.y;
        mouse.active = true;
        mouse.down = true;
        mouse.justPressed = true;
        touchInput.aim.hasAim = false;
    });

    window.addEventListener('pointerup', (e) => {
        if (e.pointerType !== 'touch') {
            mouse.down = false;
        }
    });

    /* ---------- DUAL VIRTUAL STICK TOUCH CONTROLS ---------- */
    const STICK_MAX_R = 32;

    function updateStickFromEvent(baseEl, knobEl, clientX, clientY) {
        const rect = baseEl.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        let dx = clientX - cx;
        let dy = clientY - cy;
        const dist = Math.hypot(dx, dy);
        const clamped = Math.min(dist, STICK_MAX_R);
        if (dist > 0.001) {
            dx = (dx / dist) * clamped;
            dy = (dy / dist) * clamped;
        } else {
            dx = 0;
            dy = 0;
        }
        if (knobEl) {
            knobEl.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
        }
        return {
            nx: dx / STICK_MAX_R,
            ny: dy / STICK_MAX_R,
            mag: clamped / STICK_MAX_R
        };
    }

    if (moveStickZone && moveStickBase && moveStickKnob) {
        moveStickZone.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            if (touchInput.move.id !== null) return;
            touchInput.move.id = e.pointerId;
            try { moveStickZone.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
            const res = updateStickFromEvent(moveStickBase, moveStickKnob, e.clientX, e.clientY);
            touchInput.move.dx = res.mag > 0.14 ? res.nx : 0;
            touchInput.move.dy = res.mag > 0.14 ? res.ny : 0;
        });

        moveStickZone.addEventListener('pointermove', (e) => {
            if (e.pointerId !== touchInput.move.id) return;
            e.preventDefault();
            const res = updateStickFromEvent(moveStickBase, moveStickKnob, e.clientX, e.clientY);
            touchInput.move.dx = res.mag > 0.14 ? res.nx : 0;
            touchInput.move.dy = res.mag > 0.14 ? res.ny : 0;
        });

        const endMove = (e) => {
            if (e.pointerId !== touchInput.move.id) return;
            touchInput.move.id = null;
            touchInput.move.dx = 0;
            touchInput.move.dy = 0;
            moveStickKnob.style.transform = 'translate(0px, 0px)';
        };
        moveStickZone.addEventListener('pointerup', endMove);
        moveStickZone.addEventListener('pointercancel', endMove);
    }

    if (aimStickZone && aimStickBase && aimStickKnob) {
        aimStickZone.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            if (touchInput.aim.id !== null) return;
            touchInput.aim.id = e.pointerId;
            try { aimStickZone.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
            const res = updateStickFromEvent(aimStickBase, aimStickKnob, e.clientX, e.clientY);
            touchInput.aim.mag = res.mag;
            if (res.mag > 0.2) {
                touchInput.aim.angle = Math.atan2(res.ny, res.nx);
                touchInput.aim.hasAim = true;
            }
        });

        aimStickZone.addEventListener('pointermove', (e) => {
            if (e.pointerId !== touchInput.aim.id) return;
            e.preventDefault();
            const res = updateStickFromEvent(aimStickBase, aimStickKnob, e.clientX, e.clientY);
            touchInput.aim.mag = res.mag;
            if (res.mag > 0.2) {
                touchInput.aim.angle = Math.atan2(res.ny, res.nx);
                touchInput.aim.hasAim = true;
            }
        });

        const endAim = (e) => {
            if (e.pointerId !== touchInput.aim.id) return;
            // Releasing pulled aim stick fires a shell
            if (touchInput.aim.mag > 0.45 && gameState === STATE_PLAYING && !paused && !helpOpen) {
                touchInput.fireJustPressed = true;
            }
            touchInput.aim.id = null;
            touchInput.aim.mag = 0;
            aimStickKnob.style.transform = 'translate(0px, 0px)';
        };
        aimStickZone.addEventListener('pointerup', endAim);
        aimStickZone.addEventListener('pointercancel', endAim);
    }

    if (touchFireBtn) {
        touchFireBtn.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (gameState !== STATE_PLAYING || paused || helpOpen) return;
            touchInput.fireHeld = true;
            touchInput.fireJustPressed = true;
            touchFireBtn.classList.add('pressed');
        });
        const endFire = () => {
            touchInput.fireHeld = false;
            touchFireBtn.classList.remove('pressed');
        };
        touchFireBtn.addEventListener('pointerup', endFire);
        touchFireBtn.addEventListener('pointercancel', endFire);
        touchFireBtn.addEventListener('pointerleave', endFire);
    }

    document.addEventListener('visibilitychange', () => {
        if (mp.active || (window.CGMP && typeof window.CGMP.isActive === 'function' && window.CGMP.isActive())) return;
        if (document.hidden && gameState === STATE_PLAYING && !paused) {
            setPaused(true);
        }
    });

    /* ---------- ROUNDRECT POLYFILL ---------- */
    if (!CanvasRenderingContext2D.prototype.roundRect) {
        CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
            const rad = Math.min(r || 0, w / 2, h / 2);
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

    /* ---------- CGMP 2-4P ONLINE MULTIPLAYER REGISTRATION ---------- */
    function getMpRoster(mpCtx) {
        if (mpCtx && Array.isArray(mpCtx.players) && mpCtx.players.length) {
            return mpCtx.players.map((p, i) => ({
                id: p.id,
                name: p.name || ('P' + (i + 1)),
                index: typeof p.index === 'number' ? p.index : i,
                isHost: Boolean(p.isHost)
            }));
        }
        const list = [];
        const localId = (mpCtx && mpCtx.localId) || (mpCtx && mpCtx.isHost ? 'host' : 'guest-1');
        if (mpCtx && mpCtx.localPlayer) {
            list.push({ id: localId, name: mpCtx.localPlayer.name || 'You', index: mpCtx.isHost ? 0 : 1, isHost: Boolean(mpCtx.isHost) });
        }
        if (mpCtx && mpCtx.peerPlayer) {
            list.push({ id: mpCtx.isHost ? 'guest-1' : 'host', name: mpCtx.peerPlayer.name || 'Rival', index: mpCtx.isHost ? 1 : 0, isHost: !mpCtx.isHost });
        }
        return list;
    }

    function resetMpState() {
        mp.active = false;
        mp.ended = false;
        mp.rng = null;
        mp.roster = [];
        mp.remoteInputs = {};
        mp.pendingEvents = [];
        mp.prevLocalFire = false;
        mp.snapPlayers.clear();
        mp.snapEnemies.clear();
        paused = false;
        helpOpen = false;
        mouse.down = false;
        mouse.justPressed = false;
        touchInput.fireHeld = false;
        touchInput.fireJustPressed = false;
        players = [];
        enemies = [];
        shells = [];
        powerups = [];
        particles = [];
        popups = [];
        shake.power = 0;
        banner.timer = 0;
        gameState = STATE_START;
        loadMap(parseInt(mapSelect ? mapSelect.value : '0', 10) || 0);
        resize();
        syncOverlays();
        updateHud();
    }

    if (window.CGMP && typeof window.CGMP.register === 'function') {
        window.CGMP.register({
            id: 'tankbattle',
            name: 'Tank Battle',
            href: 'games/tankbattle.html',
            maxPlayers: 4,
            modes: [
                {
                    id: 'versus',
                    label: 'Arena Versus (2–4P)',
                    desc: 'Free-for-all ricochet tank combat. Last tank standing wins each round!'
                },
                {
                    id: 'coop',
                    label: 'Co-op Campaign (2–4P)',
                    desc: '2–4 players team up against 6 escalating AI waves. Fallen allies revive each wave!'
                }
            ],
            options: [
                {
                    id: 'arena',
                    label: 'Starting Map',
                    default: 'cycle',
                    choices: [
                        { value: 'cycle', label: 'Rotate Maps' },
                        { value: '0', label: 'Courtyard' },
                        { value: '1', label: 'Crossfire' },
                        { value: '2', label: 'Labyrinth' },
                        { value: '3', label: 'Citadel' },
                        { value: '4', label: 'Twin Bridges' },
                        { value: '5', label: 'Ricochet Ring' }
                    ]
                },
                {
                    id: 'rounds',
                    label: 'Versus Wins Needed',
                    default: '3',
                    choices: [
                        { value: '3', label: 'First to 3' },
                        { value: '5', label: 'First to 5' },
                        { value: '7', label: 'First to 7' }
                    ]
                }
            ],
            onStart(mpCtx) {
                mp.active = true;
                mp.mode = (mpCtx && mpCtx.mode === 'coop') ? 'coop' : 'versus';
                mp.isHost = Boolean(mpCtx && mpCtx.isHost);
                mp.localId = (mpCtx && mpCtx.localId) || (mp.isHost ? 'host' : 'guest-1');
                mp.roster = getMpRoster(mpCtx);
                mp.arenaOpt = (mpCtx && mpCtx.options && mpCtx.options.arena) || 'cycle';
                mp.roundsTarget = parseInt(mpCtx && mpCtx.options && mpCtx.options.rounds, 10) || 3;
                mp.roundNum = 1;
                mp.roundEndTimer = 0;
                mp.ended = false;
                mp.rng = (mpCtx && typeof mpCtx.rng === 'function')
                    ? mpCtx.rng
                    : window.CGMP.createRng((mpCtx && mpCtx.seed) || 'tankbattle');
                mp.remoteInputs = {};
                mp.pendingEvents = [];
                mp.lastSnapSent = 0;
                mp.lastInputSent = 0;
                mp.localFirePulse = 0;
                mp.prevLocalFire = false;
                mp.snapPlayers.clear();
                mp.snapEnemies.clear();

                paused = false;
                helpOpen = false;
                players = [];
                enemies = [];
                shells = [];
                powerups = [];
                particles = [];
                popups = [];
                shake.power = 0;
                gameState = STATE_PLAYING;

                if (mp.isHost) {
                    setupMpRound(1);
                } else {
                    loadMap(getMpMapForRound(1));
                }

                resize();
                syncOverlays();
                updateHud();
            },
            onMessage(type, payload, mpCtx, fromPeerId) {
                if (!mp.active || !payload) return;
                if (mp.isHost && type === 'input') {
                    const senderId = fromPeerId || 'guest-1';
                    const prev = mp.remoteInputs[senderId];
                    mp.remoteInputs[senderId] = {
                        mx: Number(payload.mx) || 0,
                        my: Number(payload.my) || 0,
                        aim: Number(payload.aim) || 0,
                        fire: Boolean(payload.fire),
                        firePulse: Number(payload.fp) || 0,
                        lastFirePulse: prev ? prev.lastFirePulse : 0
                    };
                } else if (!mp.isHost && type === 'snap') {
                    applyGuestSnapshot(payload);
                } else if (!mp.isHost && type === 'match_end') {
                    presentMpResultLocal(payload);
                }
            },
            onPeerLeave(mpCtx, leftPeerId) {
                if (!mp.active) return;
                if (!window.CGMP || typeof window.CGMP.isActive !== 'function' || !window.CGMP.isActive()) {
                    resetMpState();
                    return;
                }
                const remainingIds = new Set(getMpRoster(mpCtx).map((p) => p.id));
                remainingIds.add(mp.localId);
                players.forEach((p) => {
                    if (p.id === leftPeerId || !remainingIds.has(p.id)) {
                        p.left = true;
                        p.alive = false;
                    }
                });
                mp.roster = mp.roster.filter((r) => r.id !== leftPeerId && remainingIds.has(r.id));
                mpRefreshHud();
                if (mp.isHost) {
                    sendHostSnapshotNow();
                }
            },
            onExit() {
                resetMpState();
            }
        });
    }

    /* ---------- FIXED-TIMESTEP ANIMATION LOOP ---------- */
    const FIXED_DT = 1 / 60;
    const FIXED_MS = 1000 / 60;
    let lastTimestamp = 0;
    let accumulator = 0;

    function loop(ts) {
        if (!lastTimestamp) lastTimestamp = ts;
        const dtMs = Math.min(80, Math.max(0, ts - lastTimestamp));
        lastTimestamp = ts;
        accumulator += dtMs;

        while (accumulator >= FIXED_MS) {
            updateStep(FIXED_DT);
            accumulator -= FIXED_MS;
        }

        drawArena(getPalette());
        requestAnimationFrame(loop);
    }

    /* ---------- BOOT ---------- */
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', () => setTimeout(resize, 100));

    loadMap(0);
    resize();
    syncOverlays();
    updateHud();
    requestAnimationFrame(loop);
})();
