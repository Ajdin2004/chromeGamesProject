/* ============================================================
   BATTLESHIP ENGINE · CHROMIUM GAMES (games/battleship.js)
   Classic 10x10 Naval Strategy · Smart Hunt-and-Target AI
   Procedural Web Audio Nautical SFX · Hidden-Fleet P2P CGMP
   ============================================================ */
(function () {
    'use strict';

    // --- Constants ---
    const GRID_SIZE = 10;
    const COL_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
    const FLEET_DEFS = [
        { id: 'carrier',    name: 'Carrier',    length: 5 },
        { id: 'battleship', name: 'Battleship', length: 4 },
        { id: 'cruiser',    name: 'Cruiser',    length: 3 },
        { id: 'submarine',  name: 'Submarine',  length: 3 },
        { id: 'destroyer',  name: 'Destroyer',  length: 2 }
    ];

    const STATS_KEY = 'battleship_stats';
    const WINS_KEY = 'battleship_wins';
    const DIFF_KEY = 'battleship_difficulty';

    // --- DOM References ---
    const hudTurnPill       = document.getElementById('hud-turn-pill');
    const hudTurnDot        = document.getElementById('hud-turn-dot');
    const hudPhaseLabel     = document.getElementById('hud-phase-label');
    const difficultyGroup   = document.getElementById('difficulty-group');
    const btnDiffEasy       = document.getElementById('btn-diff-easy');
    const btnDiffNormal     = document.getElementById('btn-diff-normal');
    const btnDiffHard       = document.getElementById('btn-diff-hard');
    const hudWins           = document.getElementById('hud-wins');
    const hudAccuracy       = document.getElementById('hud-accuracy');
    const tacticalBanner    = document.getElementById('tactical-banner');

    const tabPlayerBoard    = document.getElementById('tab-player-board');
    const tabEnemyBoard     = document.getElementById('tab-enemy-board');
    const tabPlayerBadge    = document.getElementById('tab-player-badge');
    const tabEnemyBadge     = document.getElementById('tab-enemy-badge');
    const battlefieldGrid   = document.getElementById('battlefield-grid');

    const playerBoardPanel  = document.getElementById('player-board-panel');
    const playerBoardTitle  = document.getElementById('player-board-title');
    const orientationBadge  = document.getElementById('orientation-badge');
    const playerShipsLeft   = document.getElementById('player-ships-left');
    const playerBoardEl     = document.getElementById('player-board');
    const playerShipLayer   = document.getElementById('player-ship-layer');
    const playerPreviewLayer = document.getElementById('player-preview-layer');
    const playerFleetTray   = document.getElementById('player-fleet-tray');
    const placementControls = document.getElementById('placement-controls');
    const btnRotate         = document.getElementById('btn-rotate');
    const btnAutoPlace      = document.getElementById('btn-auto-place');
    const btnClearBoard     = document.getElementById('btn-clear-board');
    const btnReadyBattle    = document.getElementById('btn-ready-battle');

    const enemyBoardPanel   = document.getElementById('enemy-board-panel');
    const enemyBoardTitle   = document.getElementById('enemy-board-title');
    const enemyShipsLeft    = document.getElementById('enemy-ships-left');
    const enemyBoardEl      = document.getElementById('enemy-board');
    const enemyShipLayer    = document.getElementById('enemy-ship-layer');
    const enemyFleetTray    = document.getElementById('enemy-fleet-tray');
    const battleControls    = document.getElementById('battle-controls');
    const statShotsEl       = document.getElementById('stat-shots');
    const statHitsEl        = document.getElementById('stat-hits');
    const statStreakEl      = document.getElementById('stat-streak');
    const btnNewBattle      = document.getElementById('btn-new-battle');

    const gameoverOverlay   = document.getElementById('gameover-overlay');
    const gameoverBadge     = document.getElementById('gameover-badge');
    const gameoverTitle     = document.getElementById('gameover-title');
    const gameoverSub       = document.getElementById('gameover-sub');
    const goShots           = document.getElementById('go-shots');
    const goHits            = document.getElementById('go-hits');
    const goAccuracy        = document.getElementById('go-accuracy');
    const goSunk            = document.getElementById('go-sunk');
    const btnInspectBoard   = document.getElementById('btn-inspect-board');
    const btnPlayAgain      = document.getElementById('btn-play-again');

    const statsOverlay      = document.getElementById('stats-overlay');
    const statsWinsEl       = document.getElementById('stats-wins');
    const statsLossesEl     = document.getElementById('stats-losses');
    const statsWinrateEl    = document.getElementById('stats-winrate');
    const statsBestAccEl    = document.getElementById('stats-best-acc');
    const statsShipsSunkEl  = document.getElementById('stats-ships-sunk');
    const statsBestStreakEl = document.getElementById('stats-best-streak');
    const btnResetStats     = document.getElementById('btn-reset-stats');
    const btnCloseStats     = document.getElementById('btn-close-stats');

    const helpOverlay       = document.getElementById('help-overlay');
    const btnCloseHelp      = document.getElementById('btn-close-help');
    const fxLayer           = document.getElementById('fx-layer');

    const diffButtons = [btnDiffEasy, btnDiffNormal, btnDiffHard].filter(Boolean);

    // Cached 10x10 DOM cell grids for fast updates
    let playerCells = [];
    let enemyCells = [];

    // --- Engine State ---
    let phase = 'placement';      // 'placement' | 'battle' | 'gameover'
    let turn = 'player';          // 'player' | 'enemy'
    let difficulty = loadDifficulty(); // 'easy' | 'normal' | 'hard'
    let orientation = 'h';        // 'h' | 'v'
    let selectedShipId = FLEET_DEFS[0].id;
    let hoverCell = null;         // { r, c } | null
    let mobileView = 'player';    // 'player' | 'enemy'
    let lastBannerText = '';
    let lastBannerTone = 'info';

    let playerGrid = createEmptyGrid(null);
    let enemyGrid = createEmptyGrid(null);
    let playerShots = createEmptyGrid(0); // 0=unshot, 1=miss, 2=hit (shots fired at player)
    let enemyShots = createEmptyGrid(0);  // 0=unshot, 1=miss, 2=hit (shots fired at enemy)
    let playerFleet = createEmptyFleet();
    let enemyFleet = createEmptyFleet();

    let aiSunkCells = new Set();  // "r,c" keys of player ships known sunk (public info only)
    let lastPlayerShot = null;    // { r, c } on enemy board
    let lastEnemyShot = null;     // { r, c } on player board

    let matchShots = 0;
    let matchHits = 0;
    let matchStreak = 0;
    let matchBestStreak = 0;
    let matchShipsSunk = 0;
    let didPlayerWin = false;

    let aiThinking = false;
    let aiTimeoutId = null;
    let invalidFlashTimer = null;
    let shakeTimers = { player: null, enemy: null };

    // Multiplayer State (CGMP)
    const mpState = {
        active: false,
        isHost: false,
        fireRule: 'classic', // 'classic' | 'bonus'
        localReady: false,
        peerReady: false,
        awaitingResult: false,
        peerName: 'Opponent'
    };

    // --- Helpers ---
    function createEmptyGrid(fillVal) {
        const g = [];
        for (let r = 0; r < GRID_SIZE; r++) {
            g.push(new Array(GRID_SIZE).fill(fillVal));
        }
        return g;
    }

    function createEmptyFleet() {
        const map = {};
        for (const def of FLEET_DEFS) {
            map[def.id] = {
                id: def.id,
                name: def.name,
                length: def.length,
                placed: false,
                r: -1,
                c: -1,
                orientation: 'h',
                cells: [],
                hits: 0,
                sunk: false
            };
        }
        return map;
    }

    function coordLabel(r, c) {
        return `${COL_LABELS[c]}${r + 1}`;
    }

    function cellKey(r, c) {
        return `${r},${c}`;
    }

    function inBounds(r, c) {
        return Number.isInteger(r) && Number.isInteger(c) && r >= 0 && r < GRID_SIZE && c >= 0 && c < GRID_SIZE;
    }

    function isMotionOn() {
        if (window.CG && typeof window.CG.getTheme === 'function') {
            return window.CG.getTheme().motion === 'on';
        }
        return true;
    }

    function showToast(msg, icon) {
        if (window.CG && typeof window.CG.toast === 'function') {
            window.CG.toast(msg, icon);
        }
    }

    function loadDifficulty() {
        try {
            const saved = localStorage.getItem(DIFF_KEY);
            if (saved === 'easy' || saved === 'normal' || saved === 'hard') return saved;
        } catch (e) { /* ignore */ }
        return 'normal';
    }

    function saveDifficulty(diff) {
        try {
            localStorage.setItem(DIFF_KEY, diff);
        } catch (e) { /* ignore */ }
    }

    // --- Web Audio Nautical SFX ---
    let cachedNoiseBuffer = null;
    let cachedNoiseRate = 0;

    function canPlayAudio() {
        if (window.CG) {
            if (typeof window.CG.isMuted === 'function' && window.CG.isMuted()) return false;
            if (typeof window.CG.getVolume === 'function' && window.CG.getVolume() <= 0) return false;
            return true;
        }
        try {
            if (localStorage.getItem('sfx_muted') === '1') return false;
            const rawVol = localStorage.getItem('cg_volume');
            if (rawVol !== null && rawVol !== '') {
                const v = parseFloat(rawVol);
                if (isFinite(v) && v <= 0) return false;
            }
        } catch (e) { /* ignore */ }
        return true;
    }

    function getAudioGraph() {
        if (!window.CG || !window.CG.audio) return null;
        const ctx = typeof window.CG.audio.getContext === 'function' ? window.CG.audio.getContext() : null;
        const bus = typeof window.CG.audio.getBus === 'function' ? window.CG.audio.getBus() : null;
        if (!ctx || !bus) return null;
        return { ctx, bus };
    }

    function getNoiseBuf(ctx) {
        if (cachedNoiseBuffer && cachedNoiseRate === ctx.sampleRate) return cachedNoiseBuffer;
        try {
            const len = Math.floor(ctx.sampleRate * 0.9);
            const buf = ctx.createBuffer(1, len, ctx.sampleRate);
            const data = buf.getChannelData(0);
            for (let i = 0; i < len; i++) {
                data[i] = Math.random() * 2 - 1;
            }
            cachedNoiseBuffer = buf;
            cachedNoiseRate = ctx.sampleRate;
            return buf;
        } catch (e) {
            return null;
        }
    }

    function scheduleOsc(ctx, bus, opts) {
        try {
            const t0 = ctx.currentTime + (opts.delay || 0);
            const dur = Math.max(0.025, opts.dur || 0.12);
            const atk = opts.attack || 0.006;
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = opts.type || 'sine';
            osc.frequency.setValueAtTime(Math.max(24, opts.freq), t0);
            if (opts.slideMid && opts.midRatio) {
                osc.frequency.exponentialRampToValueAtTime(Math.max(24, opts.slideMid), t0 + dur * opts.midRatio);
            }
            if (opts.slideTo) {
                osc.frequency.exponentialRampToValueAtTime(Math.max(24, opts.slideTo), t0 + dur);
            }
            const peak = Math.min(0.24, Math.max(0.002, opts.gain || 0.08));
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.linearRampToValueAtTime(peak, t0 + atk);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

            if (opts.filterType) {
                const flt = ctx.createBiquadFilter();
                flt.type = opts.filterType;
                flt.frequency.setValueAtTime(opts.filterFreq || 800, t0);
                if (opts.filterEnd) {
                    flt.frequency.exponentialRampToValueAtTime(Math.max(40, opts.filterEnd), t0 + dur);
                }
                osc.connect(flt);
                flt.connect(g);
            } else {
                osc.connect(g);
            }
            g.connect(bus);
            osc.start(t0);
            osc.stop(t0 + dur + 0.02);
        } catch (e) { /* ignore audio scheduling edge cases */ }
    }

    function scheduleNoise(ctx, bus, opts) {
        const buf = getNoiseBuf(ctx);
        if (!buf) return;
        try {
            const t0 = ctx.currentTime + (opts.delay || 0);
            const dur = Math.max(0.025, opts.dur || 0.14);
            const atk = opts.attack || 0.005;
            const src = ctx.createBufferSource();
            src.buffer = buf;

            const flt = ctx.createBiquadFilter();
            flt.type = opts.filterType || 'lowpass';
            flt.frequency.setValueAtTime(Math.max(50, opts.freqStart || 1000), t0);
            if (opts.freqEnd) {
                flt.frequency.exponentialRampToValueAtTime(Math.max(50, opts.freqEnd), t0 + dur);
            }
            if (opts.q) flt.Q.setValueAtTime(opts.q, t0);

            const g = ctx.createGain();
            const peak = Math.min(0.22, Math.max(0.002, opts.gain || 0.08));
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.linearRampToValueAtTime(peak, t0 + atk);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

            src.connect(flt);
            flt.connect(g);
            g.connect(bus);
            src.start(t0);
            src.stop(t0 + dur + 0.02);
        } catch (e) { /* ignore */ }
    }

    function playSfx(name, opts) {
        if (!canPlayAudio()) return;

        // Delegate standard UI / victory cues to CG.sfx
        if (name === 'win' || name === 'fail' || name === 'click' || name === 'open' || name === 'close') {
            if (window.CG && typeof window.CG.sfx === 'function') {
                window.CG.sfx(name, opts);
            }
            return;
        }

        const graph = getAudioGraph();
        if (!graph) {
            // Graceful fallback to CG.sfx if audio bus is unavailable
            if (window.CG && typeof window.CG.sfx === 'function') {
                const map = { sonar: 'open', place: 'move', rotate: 'click', splash: 'pop', hit: 'hit', sunk: 'explosion' };
                window.CG.sfx(map[name] || 'click');
            }
            return;
        }

        const { ctx, bus } = graph;
        switch (name) {
            case 'sonar':
                // Crisp submarine ping + soft delayed oceanic echo
                scheduleOsc(ctx, bus, { type: 'sine', freq: 1320, slideTo: 1292, dur: 0.48, gain: 0.11, attack: 0.005 });
                scheduleOsc(ctx, bus, { type: 'sine', freq: 2640, slideTo: 2580, dur: 0.16, gain: 0.028, attack: 0.004 });
                scheduleOsc(ctx, bus, { type: 'sine', freq: 1308, slideTo: 1280, dur: 0.42, gain: 0.042, delay: 0.24, attack: 0.008 });
                break;

            case 'place':
                // Heavy steel hull lock-in thud
                scheduleOsc(ctx, bus, { type: 'sine', freq: 148, slideTo: 52, dur: 0.14, gain: 0.16, attack: 0.004 });
                scheduleOsc(ctx, bus, { type: 'triangle', freq: 240, slideTo: 110, dur: 0.07, gain: 0.06, attack: 0.004 });
                scheduleNoise(ctx, bus, { filterType: 'lowpass', freqStart: 520, freqEnd: 140, dur: 0.09, gain: 0.075 });
                break;

            case 'rotate':
                // Mechanical compass ratchet click
                scheduleOsc(ctx, bus, { type: 'triangle', freq: 520, slideTo: 780, dur: 0.048, gain: 0.085, attack: 0.003 });
                scheduleNoise(ctx, bus, { filterType: 'bandpass', freqStart: 2200, freqEnd: 1400, q: 2.2, dur: 0.032, gain: 0.045 });
                break;

            case 'splash':
                // Filtered water spray + submerged droplet bloop
                scheduleNoise(ctx, bus, { filterType: 'bandpass', freqStart: 1350, freqEnd: 340, q: 1.3, dur: 0.28, gain: 0.11, attack: 0.008 });
                scheduleOsc(ctx, bus, { type: 'sine', freq: 390, slideMid: 185, midRatio: 0.45, slideTo: 310, dur: 0.16, gain: 0.075, delay: 0.03, attack: 0.006 });
                break;

            case 'hit':
                // Metallic armor impact + cannon detonation
                scheduleOsc(ctx, bus, { type: 'sine', freq: 140, slideTo: 42, dur: 0.22, gain: 0.19, attack: 0.004 });
                scheduleOsc(ctx, bus, { type: 'sawtooth', freq: 310, slideTo: 92, dur: 0.14, gain: 0.075, filterType: 'lowpass', filterFreq: 1400, filterEnd: 320, attack: 0.003 });
                scheduleNoise(ctx, bus, { filterType: 'lowpass', freqStart: 1200, freqEnd: 190, dur: 0.24, gain: 0.14, attack: 0.004 });
                break;

            case 'sunk':
                // Deep naval magazine detonation + descending steel hull groan
                scheduleOsc(ctx, bus, { type: 'sine', freq: 102, slideTo: 28, dur: 0.62, gain: 0.22, attack: 0.006 });
                scheduleNoise(ctx, bus, { filterType: 'lowpass', freqStart: 780, freqEnd: 75, dur: 0.65, gain: 0.18, attack: 0.008 });
                scheduleOsc(ctx, bus, { type: 'sawtooth', freq: 235, slideTo: 68, dur: 0.52, delay: 0.10, gain: 0.09, filterType: 'lowpass', filterFreq: 680, filterEnd: 150, attack: 0.015 });
                scheduleNoise(ctx, bus, { filterType: 'bandpass', freqStart: 540, freqEnd: 190, q: 1.5, dur: 0.38, delay: 0.18, gain: 0.075 });
                break;

            default:
                if (window.CG && typeof window.CG.sfx === 'function') {
                    window.CG.sfx('click');
                }
        }
    }

    // --- Detailed Top-Down Warship SVG Sprites (Horizontal Bow-Left -> Stern-Right) ---
    function getShipSvgMarkup(id) {
        switch (id) {
            case 'carrier': // 5 cells (viewBox 500x100)
                return `<svg viewBox="0 0 500 100" xmlns="http://www.w3.org/2000/svg">
                    <g class="ship-wake" fill="none" stroke="rgba(224,242,254,0.65)" stroke-linecap="round">
                        <path d="M22,42 Q12,30 3,18 M22,58 Q12,70 3,82" stroke-width="2.5"/>
                        <path d="M474,34 L498,26 M474,50 L498,50 M474,66 L498,74" stroke-width="2.2" stroke-dasharray="6 5"/>
                    </g>
                    <!-- Hull shadow & base -->
                    <path d="M26,28 L66,14 L388,10 L468,18 L480,30 L480,70 L468,82 L388,90 L66,86 L26,72 Q12,50 26,28 Z" fill="#334155" stroke="#94a3b8" stroke-width="2.5"/>
                    <!-- Flight deck -->
                    <path d="M36,30 L74,18 L448,18 L470,26 L470,74 L448,82 L74,82 L36,70 Z" fill="#475569" stroke="#64748b" stroke-width="1.5"/>
                    <!-- Angled runway -->
                    <path d="M46,62 L442,28 L452,48 L56,80 Z" fill="#374151" opacity="0.88"/>
                    <line x1="60" y1="69" x2="438" y2="37" stroke="#f8fafc" stroke-width="2.6" stroke-dasharray="14 10"/>
                    <line x1="78" y1="30" x2="444" y2="30" stroke="#facc15" stroke-width="1.8" stroke-dasharray="8 8" opacity="0.85"/>
                    <!-- Arrestor cables & elevator marks -->
                    <line x1="365" y1="22" x2="365" y2="78" stroke="#cbd5e1" stroke-width="1.5" opacity="0.7"/>
                    <line x1="382" y1="22" x2="382" y2="78" stroke="#cbd5e1" stroke-width="1.5" opacity="0.7"/>
                    <rect x="285" y="19" width="38" height="12" rx="1" fill="#334155" stroke="#94a3b8" stroke-width="1"/>
                    <!-- Parked jet silhouettes -->
                    <path d="M128,36 L146,32 L139,36 L146,40 Z M168,34 L186,30 L179,34 L186,38 Z M212,33 L230,29 L223,33 L230,37 Z" fill="#cbd5e1" opacity="0.9"/>
                    <path d="M115,67 L134,63 L127,67 L134,71 Z" fill="#f1f5f9" opacity="0.92"/>
                    <!-- Starboard Island superstructure -->
                    <rect x="292" y="64" width="76" height="17" rx="3" fill="#64748b" stroke="#e2e8f0" stroke-width="1.5"/>
                    <rect x="308" y="67" width="32" height="11" rx="2" fill="#94a3b8"/>
                    <circle cx="320" cy="72.5" r="3" fill="#1e293b"/>
                    <rect x="348" y="69" width="12" height="7" rx="1" fill="#1e293b"/>
                    <line x1="324" y1="64" x2="324" y2="56" stroke="#f8fafc" stroke-width="2"/>
                    <circle cx="324" cy="56" r="2.2" fill="#ef4444"/>
                </svg>`;
            case 'battleship': // 4 cells (viewBox 400x100)
                return `<svg viewBox="0 0 400 100" xmlns="http://www.w3.org/2000/svg">
                    <g class="ship-wake" fill="none" stroke="rgba(224,242,254,0.68)" stroke-linecap="round">
                        <path d="M22,42 Q12,30 3,20 M22,58 Q12,70 3,80" stroke-width="2.6"/>
                        <path d="M376,38 L398,32 M376,50 L398,50 M376,62 L398,68" stroke-width="2" stroke-dasharray="6 5"/>
                    </g>
                    <!-- Armored Dreadnought Hull -->
                    <path d="M16,50 Q42,22 108,16 L332,16 L378,28 L382,50 L378,72 L332,84 L108,84 Q42,78 16,50 Z" fill="#475569" stroke="#cbd5e1" stroke-width="2.6"/>
                    <!-- Teak / steel inner deck -->
                    <path d="M40,50 Q62,28 112,23 L326,23 L366,33 L368,50 L366,67 L326,77 L112,77 Q62,72 40,50 Z" fill="#64748b" stroke="#334155" stroke-width="1.5"/>
                    <line x1="88" y1="30" x2="345" y2="30" stroke="#94a3b8" stroke-width="1" opacity="0.5"/>
                    <line x1="88" y1="70" x2="345" y2="70" stroke="#94a3b8" stroke-width="1" opacity="0.5"/>
                    <!-- Main Bridge Superstructure -->
                    <rect x="174" y="29" width="76" height="42" rx="6" fill="#334155" stroke="#e2e8f0" stroke-width="1.6"/>
                    <rect x="190" y="34" width="38" height="32" rx="4" fill="#64748b"/>
                    <rect x="200" y="40" width="18" height="20" rx="2" fill="#94a3b8"/>
                    <circle cx="236" cy="50" r="8" fill="#1e293b" stroke="#cbd5e1" stroke-width="1.4"/>
                    <line x1="209" y1="34" x2="209" y2="66" stroke="#1e293b" stroke-width="1.5"/>
                    <!-- Turret A (Forward) -->
                    <g transform="translate(100,50)">
                        <line x1="-26" y1="-5" x2="0" y2="-5" stroke="#e2e8f0" stroke-width="2.8" stroke-linecap="round"/>
                        <line x1="-28" y1="0" x2="0" y2="0" stroke="#e2e8f0" stroke-width="2.8" stroke-linecap="round"/>
                        <line x1="-26" y1="5" x2="0" y2="5" stroke="#e2e8f0" stroke-width="2.8" stroke-linecap="round"/>
                        <rect x="-8" y="-11" width="22" height="22" rx="6" fill="#94a3b8" stroke="#1e293b" stroke-width="1.8"/>
                    </g>
                    <!-- Turret B (Superfiring) -->
                    <g transform="translate(142,50)">
                        <line x1="-24" y1="-5" x2="0" y2="-5" stroke="#e2e8f0" stroke-width="2.6" stroke-linecap="round"/>
                        <line x1="-26" y1="0" x2="0" y2="0" stroke="#e2e8f0" stroke-width="2.6" stroke-linecap="round"/>
                        <line x1="-24" y1="5" x2="0" y2="5" stroke="#e2e8f0" stroke-width="2.6" stroke-linecap="round"/>
                        <rect x="-8" y="-10" width="20" height="20" rx="5" fill="#cbd5e1" stroke="#1e293b" stroke-width="1.8"/>
                    </g>
                    <!-- Turret C (Aft) -->
                    <g transform="translate(296,50)">
                        <line x1="0" y1="-5" x2="26" y2="-5" stroke="#e2e8f0" stroke-width="2.8" stroke-linecap="round"/>
                        <line x1="0" y1="0" x2="28" y2="0" stroke="#e2e8f0" stroke-width="2.8" stroke-linecap="round"/>
                        <line x1="0" y1="5" x2="26" y2="5" stroke="#e2e8f0" stroke-width="2.8" stroke-linecap="round"/>
                        <rect x="-14" y="-11" width="22" height="22" rx="6" fill="#94a3b8" stroke="#1e293b" stroke-width="1.8"/>
                    </g>
                </svg>`;
            case 'cruiser': // 3 cells (viewBox 300x100)
                return `<svg viewBox="0 0 300 100" xmlns="http://www.w3.org/2000/svg">
                    <g class="ship-wake" fill="none" stroke="rgba(224,242,254,0.65)" stroke-linecap="round">
                        <path d="M22,43 Q12,33 4,24 M22,57 Q12,67 4,76" stroke-width="2.2"/>
                        <path d="M276,40 L296,35 M276,60 L296,65" stroke-width="1.8" stroke-dasharray="5 4"/>
                    </g>
                    <path d="M14,50 Q40,23 92,20 L254,20 L282,32 L282,68 L254,80 L92,80 Q40,77 14,50 Z" fill="#475569" stroke="#cbd5e1" stroke-width="2.4"/>
                    <path d="M36,50 Q58,28 96,26 L248,26 L270,36 L270,64 L248,74 L96,74 Q58,72 36,50 Z" fill="#64748b" stroke="#334155" stroke-width="1.4"/>
                    <!-- VLS Missile Grid -->
                    <rect x="66" y="38" width="24" height="24" rx="2" fill="#334155" stroke="#94a3b8" stroke-width="1.2"/>
                    <line x1="74" y1="38" x2="74" y2="62" stroke="#94a3b8" stroke-width="0.9"/>
                    <line x1="82" y1="38" x2="82" y2="62" stroke="#94a3b8" stroke-width="0.9"/>
                    <line x1="66" y1="46" x2="90" y2="46" stroke="#94a3b8" stroke-width="0.9"/>
                    <line x1="66" y1="54" x2="90" y2="54" stroke="#94a3b8" stroke-width="0.9"/>
                    <!-- Forward Turret -->
                    <line x1="32" y1="50" x2="52" y2="50" stroke="#e2e8f0" stroke-width="2.6" stroke-linecap="round"/>
                    <rect x="46" y="42" width="14" height="16" rx="4" fill="#cbd5e1" stroke="#1e293b" stroke-width="1.4"/>
                    <!-- Bridge & Radar -->
                    <rect x="112" y="32" width="76" height="36" rx="5" fill="#334155" stroke="#e2e8f0" stroke-width="1.5"/>
                    <rect x="128" y="38" width="38" height="24" rx="3" fill="#94a3b8"/>
                    <line x1="147" y1="34" x2="147" y2="66" stroke="#1e293b" stroke-width="1.6"/>
                    <rect x="170" y="42" width="12" height="16" rx="2" fill="#1e293b"/>
                    <!-- Helipad Aft -->
                    <rect x="210" y="30" width="52" height="40" rx="4" fill="#374151" stroke="#facc15" stroke-width="1.5" stroke-dasharray="4 3"/>
                    <circle cx="236" cy="50" r="13" fill="none" stroke="#f8fafc" stroke-width="1.6"/>
                    <text x="236" y="55" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-weight="800" font-size="14" fill="#f8fafc">H</text>
                </svg>`;
            case 'submarine': // 3 cells (viewBox 300x100)
                return `<svg viewBox="0 0 300 100" xmlns="http://www.w3.org/2000/svg">
                    <g class="ship-wake" fill="none" stroke="rgba(186,230,253,0.55)" stroke-linecap="round">
                        <ellipse cx="150" cy="50" rx="138" ry="30" stroke-width="1.5" stroke-dasharray="10 8"/>
                        <path d="M278,44 L296,42 M278,56 L296,58" stroke-width="2"/>
                    </g>
                    <!-- Stern Cruciform Fins -->
                    <rect x="248" y="18" width="16" height="64" rx="4" fill="#1e293b" stroke="#64748b" stroke-width="1.5"/>
                    <!-- Teardrop Stealth Hull -->
                    <path d="M18,50 Q28,24 98,24 L218,27 Q266,30 282,50 Q266,70 218,73 L98,76 Q28,76 18,50 Z" fill="#1e293b" stroke="#94a3b8" stroke-width="2.4"/>
                    <!-- Hull Highlight -->
                    <path d="M40,42 Q90,32 225,35" fill="none" stroke="#64748b" stroke-width="3" stroke-linecap="round" opacity="0.7"/>
                    <!-- Conning Tower / Sail + Diving Planes -->
                    <rect x="118" y="18" width="18" height="64" rx="3" fill="#334155" stroke="#94a3b8" stroke-width="1.4"/>
                    <rect x="108" y="38" width="54" height="24" rx="11" fill="#334155" stroke="#cbd5e1" stroke-width="1.8"/>
                    <circle cx="128" cy="50" r="4.5" fill="#0f172a" stroke="#94a3b8" stroke-width="1.2"/>
                    <circle cx="144" cy="50" r="3" fill="#38bdf8"/>
                    <!-- Missile Hatches -->
                    <circle cx="186" cy="43" r="3.2" fill="#0f172a" stroke="#64748b" stroke-width="1"/>
                    <circle cx="186" cy="57" r="3.2" fill="#0f172a" stroke="#64748b" stroke-width="1"/>
                    <circle cx="200" cy="43" r="3.2" fill="#0f172a" stroke="#64748b" stroke-width="1"/>
                    <circle cx="200" cy="57" r="3.2" fill="#0f172a" stroke="#64748b" stroke-width="1"/>
                    <!-- Propeller -->
                    <path d="M276,42 L286,50 L276,58" fill="none" stroke="#cbd5e1" stroke-width="2.2"/>
                </svg>`;
            case 'destroyer': // 2 cells (viewBox 200x100)
            default:
                return `<svg viewBox="0 0 200 100" xmlns="http://www.w3.org/2000/svg">
                    <g class="ship-wake" fill="none" stroke="rgba(224,242,254,0.68)" stroke-linecap="round">
                        <path d="M20,44 Q10,36 4,28 M20,56 Q10,64 4,72" stroke-width="2"/>
                        <path d="M180,40 L196,35 M180,60 L196,65" stroke-width="1.8" stroke-dasharray="4 4"/>
                    </g>
                    <path d="M14,50 Q42,22 86,20 L166,22 L186,34 L186,66 L166,78 L86,80 Q42,78 14,50 Z" fill="#475569" stroke="#cbd5e1" stroke-width="2.4"/>
                    <path d="M36,50 Q56,29 88,27 L160,29 L174,38 L174,62 L160,71 L88,73 Q56,71 36,50 Z" fill="#64748b" stroke="#334155" stroke-width="1.4"/>
                    <!-- Bow Turret -->
                    <line x1="34" y1="50" x2="56" y2="50" stroke="#e2e8f0" stroke-width="2.6" stroke-linecap="round"/>
                    <rect x="52" y="42" width="16" height="16" rx="4" fill="#cbd5e1" stroke="#1e293b" stroke-width="1.4"/>
                    <!-- Bridge & Funnel -->
                    <rect x="82" y="34" width="52" height="32" rx="4" fill="#334155" stroke="#e2e8f0" stroke-width="1.5"/>
                    <rect x="94" y="40" width="24" height="20" rx="2" fill="#94a3b8"/>
                    <circle cx="124" cy="50" r="5" fill="#1e293b"/>
                    <!-- Depth charge / rear deck -->
                    <rect x="148" y="38" width="20" height="24" rx="2" fill="#374151" stroke="#94a3b8" stroke-width="1"/>
                </svg>`;
        }
    }

    function createShipSpriteEl(ship, stateClass) {
        const el = document.createElement('div');
        el.className = `ship-sprite ${stateClass || ''}`.trim();
        el.innerHTML = getShipSvgMarkup(ship.id);

        const isVert = ship.orientation === 'v';
        const len = ship.length;
        const leftPct = ship.c * 10;
        const topPct = ship.r * 10;

        if (!isVert) {
            el.style.left = `${leftPct}%`;
            el.style.top = `${topPct}%`;
            el.style.width = `${len * 10}%`;
            el.style.height = '10%';
            el.style.setProperty('--ship-tf', 'translate(0, 0)');
            el.style.transform = 'translate(0, 0)';
        } else {
            // Place horizontally centered over the vertical span, then rotate 90deg clockwise
            const cx = (ship.c + 0.5) * 10;
            const cy = (ship.r + len / 2) * 10;
            el.style.left = `${cx}%`;
            el.style.top = `${cy}%`;
            el.style.width = `${len * 10}%`;
            el.style.height = '10%';
            el.style.setProperty('--ship-tf', 'translate(-50%, -50%) rotate(90deg)');
            el.style.transform = 'translate(-50%, -50%) rotate(90deg)';
        }
        return el;
    }

    function renderShipLayer(layerEl, fleet, mode) {
        if (!layerEl) return;
        layerEl.innerHTML = '';
        for (const def of FLEET_DEFS) {
            const ship = fleet[def.id];
            if (!ship || !ship.placed || ship.r < 0 || ship.c < 0) continue;

            if (mode === 'enemy') {
                if (ship.sunk) {
                    layerEl.appendChild(createShipSpriteEl(ship, 'is-sunk'));
                } else if (phase === 'gameover') {
                    layerEl.appendChild(createShipSpriteEl(ship, 'is-revealed'));
                }
            } else {
                layerEl.appendChild(createShipSpriteEl(ship, ship.sunk ? 'is-sunk' : 'is-alive'));
            }
        }
    }

    // --- Particle Burst, Shockwave & Artillery Shell Arc FX ---
    function spawnShockwave(anchorEl, isSplash) {
        if (!isMotionOn() || !anchorEl || !fxLayer) return;
        const rect = anchorEl.getBoundingClientRect();
        if (!rect.width && !rect.height) return;
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const ring = document.createElement('div');
        ring.className = 'cg-shockwave' + (isSplash ? ' is-splash' : '');
        ring.style.left = `${cx}px`;
        ring.style.top = `${cy}px`;
        fxLayer.appendChild(ring);
        const anim = ring.animate(
            [
                { transform: 'translate(-50%, -50%) scale(0.4)', opacity: 0.95 },
                { transform: 'translate(-50%, -50%) scale(3.4)', opacity: 0 }
            ],
            { duration: isSplash ? 520 : 440, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
        );
        anim.onfinish = () => ring.remove();
    }

    function spawnShellArc(fromBoard, targetCellEl, kind) {
        if (!isMotionOn() || !targetCellEl || !fxLayer) return;
        const srcPanel = fromBoard === 'player' ? playerBoardPanel : enemyBoardPanel;
        const dstRect = targetCellEl.getBoundingClientRect();
        if (!dstRect.width && !dstRect.height) return;
        const x2 = dstRect.left + dstRect.width / 2;
        const y2 = dstRect.top + dstRect.height / 2;

        let x1 = x2;
        let y1 = y2 - 120;
        if (srcPanel) {
            const sr = srcPanel.getBoundingClientRect();
            if (sr.width && sr.height) {
                x1 = sr.left + sr.width * (0.3 + Math.random() * 0.4);
                y1 = sr.top + sr.height * (0.35 + Math.random() * 0.3);
            }
        }

        const dx = x2 - x1;
        const dy = y2 - y1;
        const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
        const tracer = document.createElement('div');
        tracer.className = 'cg-shell-tracer';
        tracer.style.left = `${x1}px`;
        tracer.style.top = `${y1}px`;
        if (kind === 'splash') {
            tracer.style.boxShadow = '0 0 10px #38bdf8, 0 0 18px #bae6fd';
        }
        fxLayer.appendChild(tracer);
        const anim = tracer.animate(
            [
                { transform: `translate(-50%, -50%) rotate(${angle}deg) scaleX(0.6)`, opacity: 0.95 },
                { transform: `translate(calc(-50% + ${dx * 0.5}px), calc(-50% + ${dy * 0.5 - 38}px)) rotate(${angle}deg) scaleX(1.6)`, opacity: 1 },
                { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${angle}deg) scaleX(0.7)`, opacity: 0.1 }
            ],
            { duration: 240, easing: 'cubic-bezier(0.3, 0.7, 0.4, 1)' }
        );
        anim.onfinish = () => tracer.remove();
        spawnShockwave(targetCellEl, kind === 'splash');
    }

    function spawnBurst(anchorEl, colors, count, spread) {
        if (!isMotionOn() || !anchorEl || !fxLayer) return;
        const rect = anchorEl.getBoundingClientRect();
        if (!rect.width && !rect.height) return;
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const palette = Array.isArray(colors) && colors.length
            ? colors
            : ['#e4572e', '#f59e0b', '#fde68a'];
        const total = count || 14;
        const maxDist = spread || 48;

        for (let i = 0; i < total; i++) {
            const p = document.createElement('div');
            p.className = 'cg-particle';
            p.style.left = `${cx}px`;
            p.style.top = `${cy}px`;
            p.style.background = palette[i % palette.length];
            const size = 4 + Math.random() * 5;
            p.style.width = `${size}px`;
            p.style.height = `${size}px`;
            const angle = (Math.PI * 2 * i) / total + (Math.random() - 0.5) * 0.45;
            const dist = 16 + Math.random() * maxDist;
            fxLayer.appendChild(p);
            const anim = p.animate(
                [
                    { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
                    {
                        transform: `translate(calc(-50% + ${Math.cos(angle) * dist}px), calc(-50% + ${Math.sin(angle) * dist}px)) scale(0.15)`,
                        opacity: 0
                    }
                ],
                { duration: 480 + Math.random() * 220, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' }
            );
            anim.onfinish = () => p.remove();
        }
    }

    function spawnVictorySalvo() {
        if (!isMotionOn() || !fxLayer) return;
        const target = enemyBoardPanel || battlefieldGrid;
        if (!target) return;
        const rect = target.getBoundingClientRect();
        const colors = ['#e4572e', '#f4b942', '#38bdf8', '#22c55e', '#ffffff'];
        for (let b = 0; b < 3; b++) {
            setTimeout(() => {
                if (!fxLayer) return;
                const cx = rect.left + rect.width * (0.25 + b * 0.25);
                const cy = rect.top + rect.height * (0.3 + (b % 2) * 0.25);
                for (let i = 0; i < 18; i++) {
                    const p = document.createElement('div');
                    p.className = 'cg-particle';
                    p.style.left = `${cx}px`;
                    p.style.top = `${cy}px`;
                    p.style.background = colors[i % colors.length];
                    const sz = 5 + Math.random() * 5;
                    p.style.width = `${sz}px`;
                    p.style.height = `${sz}px`;
                    const angle = (Math.PI * 2 * i) / 18 + (Math.random() - 0.5) * 0.3;
                    const dist = 35 + Math.random() * 85;
                    fxLayer.appendChild(p);
                    p.animate(
                        [
                            { transform: 'translate(-50%, -50%) scale(1.1)', opacity: 1 },
                            {
                                transform: `translate(calc(-50% + ${Math.cos(angle) * dist}px), calc(-50% + ${Math.sin(angle) * dist + 24}px)) scale(0.15)`,
                                opacity: 0
                            }
                        ],
                        { duration: 750 + Math.random() * 250, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' }
                    ).onfinish = () => p.remove();
                }
            }, b * 170);
        }
    }

    function triggerPanelShake(which) {
        const panel = which === 'player' ? playerBoardPanel : enemyBoardPanel;
        if (!panel || !isMotionOn()) return;
        if (shakeTimers[which]) clearTimeout(shakeTimers[which]);
        panel.classList.remove('is-under-fire');
        void panel.offsetWidth;
        panel.classList.add('is-under-fire');
        shakeTimers[which] = setTimeout(() => {
            panel.classList.remove('is-under-fire');
            shakeTimers[which] = null;
        }, 460);
    }

    function triggerCellImpact(board, r, c) {
        const cell = board === 'player'
            ? (playerCells[r] && playerCells[r][c])
            : (enemyCells[r] && enemyCells[r][c]);
        if (!cell) return;
        cell.classList.remove('impact-anim');
        void cell.offsetWidth;
        cell.classList.add('impact-anim');
        setTimeout(() => {
            cell.classList.remove('impact-anim');
        }, 620);
    }

    // --- Persistence & Statistics ---
    function defaultStats() {
        return {
            wins: 0,
            losses: 0,
            shotsFired: 0,
            shotsHit: 0,
            shipsSunk: 0,
            bestAccuracy: 0,
            currentStreak: 0,
            bestStreak: 0
        };
    }

    function loadStats() {
        try {
            const raw = localStorage.getItem(STATS_KEY);
            const parsed = raw ? JSON.parse(raw) : null;
            if (!parsed || typeof parsed !== 'object') return defaultStats();
            return {
                wins: Math.max(0, Math.floor(Number(parsed.wins) || 0)),
                losses: Math.max(0, Math.floor(Number(parsed.losses) || 0)),
                shotsFired: Math.max(0, Math.floor(Number(parsed.shotsFired) || 0)),
                shotsHit: Math.max(0, Math.floor(Number(parsed.shotsHit) || 0)),
                shipsSunk: Math.max(0, Math.floor(Number(parsed.shipsSunk) || 0)),
                bestAccuracy: Math.max(0, Math.min(100, Math.floor(Number(parsed.bestAccuracy) || 0))),
                currentStreak: Math.max(0, Math.floor(Number(parsed.currentStreak) || 0)),
                bestStreak: Math.max(0, Math.floor(Number(parsed.bestStreak) || 0))
            };
        } catch (e) {
            return defaultStats();
        }
    }

    function saveStats(stats) {
        const clean = {
            wins: Math.max(0, Math.floor(Number(stats.wins) || 0)),
            losses: Math.max(0, Math.floor(Number(stats.losses) || 0)),
            shotsFired: Math.max(0, Math.floor(Number(stats.shotsFired) || 0)),
            shotsHit: Math.max(0, Math.floor(Number(stats.shotsHit) || 0)),
            shipsSunk: Math.max(0, Math.floor(Number(stats.shipsSunk) || 0)),
            bestAccuracy: Math.max(0, Math.min(100, Math.floor(Number(stats.bestAccuracy) || 0))),
            currentStreak: Math.max(0, Math.floor(Number(stats.currentStreak) || 0)),
            bestStreak: Math.max(0, Math.floor(Number(stats.bestStreak) || 0))
        };
        try {
            localStorage.setItem(STATS_KEY, JSON.stringify(clean));
            localStorage.setItem(WINS_KEY, String(clean.wins));
        } catch (e) { /* ignore storage quota/private mode */ }
        return clean;
    }

    function updateStatsUI() {
        const stats = loadStats();
        try {
            localStorage.setItem(WINS_KEY, String(stats.wins));
        } catch (e) { /* ignore */ }

        const totalGames = stats.wins + stats.losses;
        const winRate = totalGames > 0 ? Math.round((stats.wins / totalGames) * 100) : 0;

        if (hudWins) hudWins.textContent = String(stats.wins);
        if (statsWinsEl) statsWinsEl.textContent = String(stats.wins);
        if (statsLossesEl) statsLossesEl.textContent = String(stats.losses);
        if (statsWinrateEl) statsWinrateEl.textContent = `${winRate}%`;
        if (statsBestAccEl) statsBestAccEl.textContent = stats.bestAccuracy > 0 ? `${stats.bestAccuracy}%` : '--%';
        if (statsShipsSunkEl) statsShipsSunkEl.textContent = String(stats.shipsSunk);
        if (statsBestStreakEl) statsBestStreakEl.textContent = String(stats.bestStreak);
    }

    function recordMatchStats(playerWon) {
        const stats = loadStats();
        if (playerWon) {
            stats.wins += 1;
            stats.currentStreak += 1;
            if (stats.currentStreak > stats.bestStreak) {
                stats.bestStreak = stats.currentStreak;
            }
        } else {
            stats.losses += 1;
            stats.currentStreak = 0;
        }
        stats.shotsFired += matchShots;
        stats.shotsHit += matchHits;
        stats.shipsSunk += matchShipsSunk;
        if (matchShots > 0) {
            const acc = Math.round((matchHits / matchShots) * 100);
            if (acc > stats.bestAccuracy) {
                stats.bestAccuracy = acc;
            }
        }
        saveStats(stats);
        updateStatsUI();
    }

    // --- Ship Placement Geometry ---
    function getShipCells(r, c, length, orient) {
        const cells = [];
        for (let i = 0; i < length; i++) {
            cells.push({
                r: orient === 'v' ? r + i : r,
                c: orient === 'h' ? c + i : c
            });
        }
        return cells;
    }

    function canPlaceShip(grid, r, c, length, orient, ignoreShipId) {
        const cells = getShipCells(r, c, length, orient);
        for (const pt of cells) {
            if (!inBounds(pt.r, pt.c)) return false;
            const occ = grid[pt.r][pt.c];
            if (occ !== null && occ !== ignoreShipId) return false;
        }
        return true;
    }

    function placeShipOnBoard(grid, fleet, shipId, r, c, orient) {
        const ship = fleet[shipId];
        if (!ship) return false;
        if (!canPlaceShip(grid, r, c, ship.length, orient, shipId)) return false;

        // Clear any prior cells for this ship
        removeShipFromBoard(grid, fleet, shipId);

        const cells = getShipCells(r, c, ship.length, orient);
        for (const pt of cells) {
            grid[pt.r][pt.c] = shipId;
        }
        ship.placed = true;
        ship.r = r;
        ship.c = c;
        ship.orientation = orient;
        ship.cells = cells;
        ship.hits = 0;
        ship.sunk = false;
        return true;
    }

    function removeShipFromBoard(grid, fleet, shipId) {
        const ship = fleet[shipId];
        if (!ship) return;
        for (const pt of ship.cells) {
            if (inBounds(pt.r, pt.c) && grid[pt.r][pt.c] === shipId) {
                grid[pt.r][pt.c] = null;
            }
        }
        ship.placed = false;
        ship.r = -1;
        ship.c = -1;
        ship.cells = [];
        ship.hits = 0;
        ship.sunk = false;
    }

    function randomizeFleet(grid, fleet) {
        // Clear board and fleet
        for (let r = 0; r < GRID_SIZE; r++) {
            for (let c = 0; c < GRID_SIZE; c++) {
                grid[r][c] = null;
            }
        }
        for (const def of FLEET_DEFS) {
            const ship = fleet[def.id];
            ship.placed = false;
            ship.r = -1;
            ship.c = -1;
            ship.cells = [];
            ship.hits = 0;
            ship.sunk = false;
        }

        // Place largest ships first for guaranteed success
        for (const def of FLEET_DEFS) {
            const candidates = [];
            for (const orient of ['h', 'v']) {
                const maxR = orient === 'v' ? GRID_SIZE - def.length : GRID_SIZE - 1;
                const maxC = orient === 'h' ? GRID_SIZE - def.length : GRID_SIZE - 1;
                for (let r = 0; r <= maxR; r++) {
                    for (let c = 0; c <= maxC; c++) {
                        if (canPlaceShip(grid, r, c, def.length, orient, def.id)) {
                            candidates.push({ r, c, orient });
                        }
                    }
                }
            }
            if (!candidates.length) {
                // Retry cleanly in the astronomically rare case of no fit
                return randomizeFleet(grid, fleet);
            }
            const pick = candidates[Math.floor(Math.random() * candidates.length)];
            placeShipOnBoard(grid, fleet, def.id, pick.r, pick.c, pick.orient);
        }
        return true;
    }

    function countPlacedShips(fleet) {
        let n = 0;
        for (const def of FLEET_DEFS) {
            if (fleet[def.id].placed) n++;
        }
        return n;
    }

    function countAliveShips(fleet) {
        let n = 0;
        for (const def of FLEET_DEFS) {
            if (!fleet[def.id].sunk) n++;
        }
        return n;
    }

    function getFirstUnplacedShipId(fleet) {
        for (const def of FLEET_DEFS) {
            if (!fleet[def.id].placed) return def.id;
        }
        return null;
    }

    function serializeFleet(fleet, onlySurviving) {
        const list = [];
        for (const def of FLEET_DEFS) {
            const ship = fleet[def.id];
            if (!ship.placed) continue;
            if (onlySurviving && ship.sunk) continue;
            list.push({
                id: ship.id,
                name: ship.name,
                length: ship.length,
                orientation: ship.orientation,
                cells: ship.cells.map(pt => ({ r: pt.r, c: pt.c })),
                sunk: ship.sunk
            });
        }
        return list;
    }

    // --- DOM Grid Creation ---
    function buildGridDOM(container, boardType) {
        if (!container) return [];
        container.innerHTML = '';
        const matrix = [];
        for (let r = 0; r < GRID_SIZE; r++) {
            const rowArr = [];
            for (let c = 0; c < GRID_SIZE; c++) {
                const cell = document.createElement('div');
                cell.className = 'grid-cell';
                cell.dataset.row = String(r);
                cell.dataset.col = String(c);
                cell.dataset.board = boardType;
                cell.setAttribute('role', 'button');
                cell.setAttribute('tabindex', '0');
                cell.setAttribute('aria-label', `${boardType === 'player' ? 'Your Fleet' : 'Enemy Waters'} ${coordLabel(r, c)}`);
                container.appendChild(cell);
                rowArr.push(cell);
            }
            matrix.push(rowArr);
        }
        return matrix;
    }

    // --- UI Rendering ---
    function setBanner(text, tone) {
        lastBannerText = text;
        lastBannerTone = tone || 'info';
        if (!tacticalBanner) return;
        tacticalBanner.textContent = text;
        tacticalBanner.setAttribute('data-tone', lastBannerTone);
    }

    function updateOrientationUI() {
        if (orientationBadge) {
            orientationBadge.textContent = orientation === 'h' ? 'Horiz (R)' : 'Vert (R)';
        }
    }

    function setMobileBoardView(view) {
        mobileView = view === 'enemy' ? 'enemy' : 'player';
        if (battlefieldGrid) {
            battlefieldGrid.classList.toggle('mobile-show-player', mobileView === 'player');
            battlefieldGrid.classList.toggle('mobile-show-enemy', mobileView === 'enemy');
        }
        if (tabPlayerBoard) {
            tabPlayerBoard.classList.toggle('active', mobileView === 'player');
            tabPlayerBoard.setAttribute('aria-selected', String(mobileView === 'player'));
        }
        if (tabEnemyBoard) {
            tabEnemyBoard.classList.toggle('active', mobileView === 'enemy');
            tabEnemyBoard.setAttribute('aria-selected', String(mobileView === 'enemy'));
        }
    }

    function clearPlacementPreview() {
        for (let r = 0; r < GRID_SIZE; r++) {
            for (let c = 0; c < GRID_SIZE; c++) {
                const el = playerCells[r] && playerCells[r][c];
                if (el) el.classList.remove('preview-valid', 'preview-invalid');
            }
        }
        if (playerPreviewLayer) playerPreviewLayer.innerHTML = '';
    }

    function renderPlacementPreview() {
        clearPlacementPreview();
        if (phase !== 'placement' || !selectedShipId || !hoverCell) return;
        if (mpState.active && mpState.localReady) return;

        const ship = playerFleet[selectedShipId];
        if (!ship) return;
        const cells = getShipCells(hoverCell.r, hoverCell.c, ship.length, orientation);
        const valid = canPlaceShip(playerGrid, hoverCell.r, hoverCell.c, ship.length, orientation, selectedShipId);
        const cls = valid ? 'preview-valid' : 'preview-invalid';

        for (const pt of cells) {
            if (inBounds(pt.r, pt.c) && playerCells[pt.r] && playerCells[pt.r][pt.c]) {
                playerCells[pt.r][pt.c].classList.add(cls);
            }
        }
        if (playerPreviewLayer) {
            playerPreviewLayer.appendChild(
                createShipSpriteEl(
                    { id: ship.id, length: ship.length, r: hoverCell.r, c: hoverCell.c, orientation },
                    valid ? 'is-preview-valid' : 'is-preview-invalid'
                )
            );
        }
    }

    function flashInvalidPlacement(r, c, ship) {
        if (invalidFlashTimer) clearTimeout(invalidFlashTimer);
        clearPlacementPreview();
        const cells = getShipCells(r, c, ship.length, orientation);
        for (const pt of cells) {
            if (inBounds(pt.r, pt.c) && playerCells[pt.r] && playerCells[pt.r][pt.c]) {
                playerCells[pt.r][pt.c].classList.add('preview-invalid');
            }
        }
        invalidFlashTimer = setTimeout(() => {
            clearPlacementPreview();
            invalidFlashTimer = null;
        }, 420);
    }

    function getShipSegmentClasses(ship, r, c) {
        const classes = [ship.orientation === 'v' ? 'ship-v' : 'ship-h'];
        const idx = ship.cells.findIndex(pt => pt.r === r && pt.c === c);
        if (idx === 0) classes.push('ship-start');
        else if (idx === ship.cells.length - 1) classes.push('ship-end');
        else classes.push('ship-mid');
        return classes;
    }

    function renderPlayerBoard() {
        const locked = phase !== 'placement' || (mpState.active && mpState.localReady);
        for (let r = 0; r < GRID_SIZE; r++) {
            for (let c = 0; c < GRID_SIZE; c++) {
                const cell = playerCells[r] && playerCells[r][c];
                if (!cell) continue;

                const shipId = playerGrid[r][c];
                const ship = shipId ? playerFleet[shipId] : null;
                const shot = playerShots[r][c];

                const keepImpact = cell.classList.contains('impact-anim');
                cell.className = 'grid-cell';
                if (keepImpact) cell.classList.add('impact-anim');

                let stateDesc = 'Empty';
                if (ship) {
                    cell.classList.add('ship', ...getShipSegmentClasses(ship, r, c));
                    stateDesc = ship.name;
                    if (ship.sunk) {
                        cell.classList.add('sunk');
                        stateDesc = `${ship.name}, Sunk`;
                    }
                }
                if (shot === 1) {
                    cell.classList.add('miss');
                    stateDesc = 'Miss';
                } else if (shot === 2) {
                    cell.classList.add('hit');
                    if (!ship || !ship.sunk) stateDesc = `${ship ? ship.name + ', ' : ''}Hit`;
                }
                if (lastEnemyShot && lastEnemyShot.r === r && lastEnemyShot.c === c) {
                    cell.classList.add('last-shot');
                }
                if (locked) {
                    cell.classList.add('locked');
                }

                cell.setAttribute('aria-label', `Your Fleet ${coordLabel(r, c)}, ${stateDesc}`);
            }
        }
        renderShipLayer(playerShipLayer, playerFleet, 'player');
        renderPlacementPreview();
    }

    function renderEnemyBoard() {
        const canFireNow = phase === 'battle' && turn === 'player' && !aiThinking && !mpState.awaitingResult;
        for (let r = 0; r < GRID_SIZE; r++) {
            for (let c = 0; c < GRID_SIZE; c++) {
                const cell = enemyCells[r] && enemyCells[r][c];
                if (!cell) continue;

                const shipId = enemyGrid[r][c];
                const ship = shipId ? enemyFleet[shipId] : null;
                const shot = enemyShots[r][c];

                const keepImpact = cell.classList.contains('impact-anim');
                cell.className = 'grid-cell';
                if (keepImpact) cell.classList.add('impact-anim');

                let stateDesc = 'Uncharted';
                if (ship && ship.sunk) {
                    cell.classList.add('ship', 'sunk', ...getShipSegmentClasses(ship, r, c));
                    stateDesc = `${ship.name}, Sunk`;
                } else if (phase === 'gameover' && ship && ship.placed && !ship.sunk) {
                    cell.classList.add('revealed-ship', ...getShipSegmentClasses(ship, r, c));
                    stateDesc = `${ship.name}, Surviving`;
                }

                if (shot === 1) {
                    cell.classList.add('miss');
                    stateDesc = 'Miss';
                } else if (shot === 2) {
                    cell.classList.add('hit');
                    if (!ship || !ship.sunk) stateDesc = 'Hit';
                }

                if (lastPlayerShot && lastPlayerShot.r === r && lastPlayerShot.c === c) {
                    cell.classList.add('last-shot');
                }

                if (!canFireNow || shot !== 0) {
                    cell.classList.add('locked');
                }

                cell.setAttribute('aria-label', `Enemy Waters ${coordLabel(r, c)}, ${stateDesc}`);
            }
        }
        renderShipLayer(enemyShipLayer, enemyFleet, 'enemy');
    }

    function renderFleetTray(trayEl, fleet, isPlayer) {
        if (!trayEl) return;
        const items = trayEl.querySelectorAll('.ship-item');
        items.forEach(item => {
            const id = item.dataset.ship;
            const ship = fleet[id];
            if (!ship) return;

            item.classList.remove('selected', 'placed', 'damaged', 'sunk');
            const pips = item.querySelectorAll('.ship-pip');
            const stateEl = item.querySelector('.ship-state');

            if (isPlayer) {
                if (phase === 'placement') {
                    if (selectedShipId === id && !(mpState.active && mpState.localReady)) {
                        item.classList.add('selected');
                    }
                    if (ship.placed) {
                        item.classList.add('placed');
                    }
                    pips.forEach(pip => pip.classList.remove('is-hit'));
                    if (stateEl) {
                        if (mpState.active && mpState.localReady) stateEl.textContent = 'Locked';
                        else if (ship.placed) stateEl.textContent = 'Placed';
                        else if (selectedShipId === id) stateEl.textContent = 'Placing';
                        else stateEl.textContent = 'Unplaced';
                    }
                } else {
                    if (ship.sunk) {
                        item.classList.add('sunk');
                    } else if (ship.hits > 0) {
                        item.classList.add('damaged');
                    }
                    pips.forEach((pip, idx) => {
                        pip.classList.toggle('is-hit', ship.sunk || idx < ship.hits);
                    });
                    if (stateEl) {
                        if (ship.sunk) stateEl.textContent = 'Sunk';
                        else if (ship.hits > 0) stateEl.textContent = `${ship.hits}/${ship.length} Hit`;
                        else stateEl.textContent = 'Intact';
                    }
                }
            } else {
                // Enemy tray: keep hidden until sunk (or revealed on gameover)
                if (ship.sunk) {
                    item.classList.add('sunk');
                }
                pips.forEach((pip, idx) => {
                    if (ship.sunk) {
                        pip.classList.add('is-hit');
                    } else if (phase === 'gameover') {
                        pip.classList.toggle('is-hit', idx < ship.hits);
                    } else {
                        pip.classList.remove('is-hit');
                    }
                });
                if (stateEl) {
                    if (phase === 'placement') {
                        stateEl.textContent = 'Hidden';
                    } else if (ship.sunk) {
                        stateEl.textContent = 'Sunk';
                    } else if (phase === 'gameover' && ship.hits > 0) {
                        stateEl.textContent = `${ship.hits}/${ship.length} Hit`;
                    } else {
                        stateEl.textContent = 'Active';
                    }
                }
            }
        });
    }

    function renderHUDAndControls() {
        const placedCount = countPlacedShips(playerFleet);
        const playerAlive = countAliveShips(playerFleet);
        const enemyAlive = countAliveShips(enemyFleet);

        // Battlefield phase classes
        if (battlefieldGrid) {
            battlefieldGrid.classList.toggle('phase-placement', phase === 'placement');
            battlefieldGrid.classList.toggle('phase-battle', phase === 'battle');
            battlefieldGrid.classList.toggle('phase-gameover', phase === 'gameover');
        }

        // Active board highlighting
        if (playerBoardPanel) {
            const playerActive = phase === 'placement' || (phase === 'battle' && turn === 'enemy');
            playerBoardPanel.classList.toggle('is-active-turn', playerActive);
        }
        if (enemyBoardPanel) {
            const enemyActive = phase === 'battle' && turn === 'player';
            enemyBoardPanel.classList.toggle('is-active-turn', enemyActive);
        }

        // Turn pill & phase label
        if (hudTurnDot) {
            hudTurnDot.classList.remove('turn-deploy', 'turn-player', 'turn-enemy');
            if (phase === 'placement') {
                hudTurnDot.classList.add('turn-deploy');
            } else if (phase === 'battle') {
                hudTurnDot.classList.add(turn === 'player' ? 'turn-player' : 'turn-enemy');
            } else {
                hudTurnDot.classList.add(didPlayerWin ? 'turn-player' : 'turn-enemy');
            }
        }
        if (hudPhaseLabel) {
            if (phase === 'placement') {
                hudPhaseLabel.textContent = (mpState.active && mpState.localReady)
                    ? 'Waiting for Opponent'
                    : 'Deploy Fleet';
            } else if (phase === 'battle') {
                if (turn === 'player') {
                    hudPhaseLabel.textContent = mpState.awaitingResult ? 'Salvo In Flight…' : 'Your Turn';
                } else {
                    hudPhaseLabel.textContent = mpState.active ? `${mpState.peerName}'s Turn` : 'Enemy Turn';
                }
            } else {
                hudPhaseLabel.textContent = didPlayerWin ? 'Victory' : 'Defeat';
            }
        }

        // Ships left & mobile tab badges
        const playerStatusText = phase === 'placement' ? `${placedCount}/5` : `${playerAlive}/5`;
        const enemyStatusText = `${enemyAlive}/5`;
        if (playerShipsLeft) playerShipsLeft.textContent = playerStatusText;
        if (enemyShipsLeft) enemyShipsLeft.textContent = enemyStatusText;
        if (tabPlayerBadge) tabPlayerBadge.textContent = playerStatusText;
        if (tabEnemyBadge) tabEnemyBadge.textContent = enemyStatusText;

        // Telemetry
        const acc = matchShots > 0 ? `${Math.round((matchHits / matchShots) * 100)}%` : '--%';
        if (hudAccuracy) hudAccuracy.textContent = acc;
        if (statShotsEl) statShotsEl.textContent = String(matchShots);
        if (statHitsEl) statHitsEl.textContent = String(matchHits);
        if (statStreakEl) statStreakEl.textContent = String(matchStreak);

        // Placement controls
        const placementLocked = phase !== 'placement' || (mpState.active && mpState.localReady);
        if (btnRotate) btnRotate.disabled = placementLocked;
        if (btnAutoPlace) btnAutoPlace.disabled = placementLocked;
        if (btnClearBoard) btnClearBoard.disabled = placementLocked || placedCount === 0;
        if (btnReadyBattle) {
            btnReadyBattle.disabled = placementLocked || placedCount < FLEET_DEFS.length;
            if (mpState.active) {
                btnReadyBattle.innerHTML = mpState.localReady
                    ? '<i class="fa-solid fa-hourglass-half"></i> Waiting…'
                    : '<i class="fa-solid fa-anchor"></i> Ready';
            } else {
                btnReadyBattle.innerHTML = '<i class="fa-solid fa-anchor"></i> Deploy';
            }
        }

        // Difficulty buttons & titles
        diffButtons.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.diff === difficulty);
            btn.disabled = mpState.active;
        });
        if (difficultyGroup) {
            difficultyGroup.classList.toggle('is-disabled', mpState.active);
        }
        if (enemyBoardTitle) {
            enemyBoardTitle.textContent = mpState.active
                ? `${mpState.peerName}'s Waters`
                : `Enemy Waters (AI)`;
        }
        if (btnNewBattle) {
            btnNewBattle.innerHTML = mpState.active
                ? '<i class="fa-solid fa-users"></i> Room Menu'
                : '<i class="fa-solid fa-rotate-right"></i> New Battle';
        }
    }

    function renderAll() {
        updateOrientationUI();
        renderPlayerBoard();
        renderEnemyBoard();
        renderFleetTray(playerFleetTray, playerFleet, true);
        renderFleetTray(enemyFleetTray, enemyFleet, false);
        renderHUDAndControls();
        if (mpState.active) refreshMpHud();
    }

    // --- Placement Phase Handlers ---
    function selectShipForPlacement(shipId) {
        if (phase !== 'placement') return;
        if (mpState.active && mpState.localReady) return;
        const ship = playerFleet[shipId];
        if (!ship) return;

        if (ship.placed) {
            // Pick up placed ship for repositioning
            orientation = ship.orientation;
            removeShipFromBoard(playerGrid, playerFleet, shipId);
            selectedShipId = shipId;
            playSfx('rotate');
            setBanner(`Repositioning ${ship.name} (${ship.length}). Click grid to place or press R to rotate.`, 'info');
        } else {
            selectedShipId = shipId;
            playSfx('click');
            setBanner(`Selected ${ship.name} (${ship.length}). Click your grid to deploy or press R to rotate.`, 'info');
        }
        renderAll();
    }

    function handlePlayerBoardClick(r, c) {
        if (phase !== 'placement') return;
        if (mpState.active && mpState.localReady) return;

        const existingShipId = playerGrid[r][c];

        // Clicking an existing placed ship picks it up for repositioning
        if (existingShipId) {
            const existingShip = playerFleet[existingShipId];
            if (existingShip) {
                orientation = existingShip.orientation;
                removeShipFromBoard(playerGrid, playerFleet, existingShipId);
                selectedShipId = existingShipId;
                hoverCell = { r, c };
                playSfx('rotate');
                setBanner(`Picked up ${existingShip.name} (${existingShip.length}). Click a new sector or press R to rotate.`, 'info');
                renderAll();
                return;
            }
        }

        // Otherwise attempt to place the currently selected ship
        if (!selectedShipId) {
            const nextId = getFirstUnplacedShipId(playerFleet);
            if (!nextId) {
                setBanner('All ships are placed! Click a ship to reposition it, or press Deploy.', 'info');
                return;
            }
            selectedShipId = nextId;
        }

        const ship = playerFleet[selectedShipId];
        if (!ship) return;

        if (canPlaceShip(playerGrid, r, c, ship.length, orientation, ship.id)) {
            placeShipOnBoard(playerGrid, playerFleet, ship.id, r, c, orientation);
            playSfx('place');
            const nextId = getFirstUnplacedShipId(playerFleet);
            selectedShipId = nextId;
            if (nextId) {
                const nextShip = playerFleet[nextId];
                setBanner(`${ship.name} deployed at ${coordLabel(r, c)}. Next: ${nextShip.name} (${nextShip.length}).`, 'info');
            } else {
                setBanner(
                    mpState.active
                        ? 'All 5 ships deployed! Press Ready to lock in your fleet.'
                        : 'All 5 ships deployed! Press Deploy to launch the battle.',
                    'win'
                );
            }
            renderAll();
        } else {
            playSfx('click');
            flashInvalidPlacement(r, c, ship);
            setBanner(`Cannot deploy ${ship.name} at ${coordLabel(r, c)} — out of bounds or overlapping.`, 'warn');
        }
    }

    function toggleOrientation() {
        if (phase !== 'placement') return;
        if (mpState.active && mpState.localReady) return;
        orientation = orientation === 'h' ? 'v' : 'h';
        playSfx('rotate');
        updateOrientationUI();
        renderPlacementPreview();
    }

    function handleAutoPlace() {
        if (phase !== 'placement') return;
        if (mpState.active && mpState.localReady) return;
        randomizeFleet(playerGrid, playerFleet);
        selectedShipId = null;
        hoverCell = null;
        playSfx('place');
        setBanner(
            mpState.active
                ? 'Fleet auto-deployed! Click any ship to adjust or press Ready.'
                : 'Fleet auto-deployed! Click any ship to adjust or press Deploy.',
            'info'
        );
        renderAll();
    }

    function handleClearBoard() {
        if (phase !== 'placement') return;
        if (mpState.active && mpState.localReady) return;
        playerGrid = createEmptyGrid(null);
        playerFleet = createEmptyFleet();
        selectedShipId = FLEET_DEFS[0].id;
        hoverCell = null;
        playSfx('click');
        setBanner('Board cleared. Select a sector to deploy your Carrier (5).', 'info');
        renderAll();
    }

    function handleReadyBattle() {
        if (phase !== 'placement') return;
        if (countPlacedShips(playerFleet) < FLEET_DEFS.length) return;

        if (mpState.active) {
            if (mpState.localReady) return;
            mpState.localReady = true;
            selectedShipId = null;
            hoverCell = null;
            playSfx('sonar');
            if (window.CGMP && CGMP.isActive()) {
                CGMP.send('fleet_ready', { ready: true });
            }
            if (mpState.peerReady) {
                startBattle(mpState.isHost ? 'player' : 'enemy');
            } else {
                setBanner(`Fleet locked in! Waiting for ${mpState.peerName} to deploy…`, 'info');
                renderAll();
            }
            return;
        }

        // 1P vs AI
        randomizeFleet(enemyGrid, enemyFleet);
        selectedShipId = null;
        hoverCell = null;
        playSfx('sonar');
        startBattle('player');
    }

    function startBattle(startingTurn) {
        phase = 'battle';
        turn = startingTurn;
        aiThinking = false;
        mpState.awaitingResult = false;
        hoverCell = null;
        clearPlacementPreview();

        // Switch mobile view to Target Radar so player can fire immediately
        setMobileBoardView('enemy');

        if (turn === 'player') {
            setBanner(
                mpState.active
                    ? `Battle stations! You fire first — select a target on ${mpState.peerName}'s radar.`
                    : 'Battle stations! Select coordinates on Enemy Waters to fire.',
                'info'
            );
        } else {
            setBanner(`Battle stations! ${mpState.peerName} fires first — brace for impact.`, 'warn');
        }
        renderAll();
    }

    // --- Battle Phase: Player Firing ---
    function handleEnemyBoardClick(r, c) {
        if (phase !== 'battle') return;
        if (turn !== 'player' || aiThinking || mpState.awaitingResult) return;
        if (enemyShots[r][c] !== 0) return;

        if (mpState.active) {
            // Hidden-fleet P2P shot
            mpState.awaitingResult = true;
            renderAll();
            if (window.CGMP && CGMP.isActive()) {
                CGMP.send('fire', { r, c });
            }
            return;
        }

        // 1P shot against AI board
        resolvePlayerShotOnEnemy(r, c);
    }

    function resolvePlayerShotOnEnemy(r, c) {
        const shipId = enemyGrid[r][c];
        const hit = shipId !== null;
        enemyShots[r][c] = hit ? 2 : 1;
        lastPlayerShot = { r, c };
        matchShots += 1;

        let sunkShip = null;
        if (hit) {
            matchHits += 1;
            matchStreak += 1;
            if (matchStreak > matchBestStreak) matchBestStreak = matchStreak;

            const ship = enemyFleet[shipId];
            ship.hits += 1;
            if (ship.hits >= ship.length) {
                ship.sunk = true;
                sunkShip = ship;
                matchShipsSunk += 1;
            }
        } else {
            matchStreak = 0;
        }

        renderAll();
        triggerCellImpact('enemy', r, c);

        const targetCellEl = enemyCells[r] && enemyCells[r][c];
        if (sunkShip) {
            playSfx('sunk');
            triggerPanelShake('enemy');
            spawnShellArc('player', targetCellEl, 'sunk');
            spawnBurst(targetCellEl, ['#e4572e', '#f59e0b', '#fef08a', '#ffffff'], 24, 68);
            setBanner(`Direct hit at ${coordLabel(r, c)} — Enemy ${sunkShip.name} sunk!`, 'sunk');
        } else if (hit) {
            playSfx('hit');
            spawnShellArc('player', targetCellEl, 'hit');
            spawnBurst(targetCellEl, ['#e4572e', '#f59e0b', '#fde68a'], 16, 48);
            setBanner(`Direct hit at ${coordLabel(r, c)}!`, 'hit');
        } else {
            playSfx('splash');
            spawnShellArc('player', targetCellEl, 'splash');
            spawnBurst(targetCellEl, ['#38bdf8', '#bae6fd', '#e0f2fe'], 10, 32);
            setBanner(`Splash at ${coordLabel(r, c)} — open water.`, 'info');
        }

        // Check victory
        if (countAliveShips(enemyFleet) === 0) {
            endGame(true);
            return;
        }

        // Transition to AI turn
        turn = 'enemy';
        aiThinking = true;
        renderHUDAndControls();
        renderEnemyBoard();

        const delay = difficulty === 'hard' ? 560 : (difficulty === 'normal' ? 500 : 440);
        aiTimeoutId = setTimeout(() => {
            aiTimeoutId = null;
            if (phase !== 'battle' || mpState.active) return;
            executeAITurn();
        }, delay);
    }

    // --- Smart Hunt-and-Target AI (Never peeks at playerGrid!) ---
    function getUnshotPlayerCells() {
        const list = [];
        for (let r = 0; r < GRID_SIZE; r++) {
            for (let c = 0; c < GRID_SIZE; c++) {
                if (playerShots[r][c] === 0) list.push({ r, c });
            }
        }
        return list;
    }

    function getUnsunkHitCells() {
        const list = [];
        for (let r = 0; r < GRID_SIZE; r++) {
            for (let c = 0; c < GRID_SIZE; c++) {
                if (playerShots[r][c] === 2 && !aiSunkCells.has(cellKey(r, c))) {
                    list.push({ r, c });
                }
            }
        }
        return list;
    }

    function pickRandom(arr) {
        return arr[Math.floor(Math.random() * arr.length)];
    }

    function chooseEasyShot() {
        const unshot = getUnshotPlayerCells();
        return unshot.length ? pickRandom(unshot) : null;
    }

    function chooseNormalShot() {
        const unsunkHits = getUnsunkHitCells();

        if (unsunkHits.length > 0) {
            const hitSet = new Set(unsunkHits.map(pt => cellKey(pt.r, pt.c)));
            const collinearMap = new Map();

            // Check collinear extensions for 2+ aligned unsunk hits
            for (const h of unsunkHits) {
                // Horizontal alignment check
                if (hitSet.has(cellKey(h.r, h.c + 1))) {
                    // Extend left
                    let cL = h.c - 1;
                    while (cL >= 0 && hitSet.has(cellKey(h.r, cL))) cL--;
                    if (cL >= 0 && playerShots[h.r][cL] === 0) {
                        collinearMap.set(cellKey(h.r, cL), { r: h.r, c: cL });
                    }
                    // Extend right
                    let cR = h.c + 2;
                    while (cR < GRID_SIZE && hitSet.has(cellKey(h.r, cR))) cR++;
                    if (cR < GRID_SIZE && playerShots[h.r][cR] === 0) {
                        collinearMap.set(cellKey(h.r, cR), { r: h.r, c: cR });
                    }
                }
                // Vertical alignment check
                if (hitSet.has(cellKey(h.r + 1, h.c))) {
                    // Extend up
                    let rU = h.r - 1;
                    while (rU >= 0 && hitSet.has(cellKey(rU, h.c))) rU--;
                    if (rU >= 0 && playerShots[rU][h.c] === 0) {
                        collinearMap.set(cellKey(rU, h.c), { r: rU, c: h.c });
                    }
                    // Extend down
                    let rD = h.r + 2;
                    while (rD < GRID_SIZE && hitSet.has(cellKey(rD, h.c))) rD++;
                    if (rD < GRID_SIZE && playerShots[rD][h.c] === 0) {
                        collinearMap.set(cellKey(rD, h.c), { r: rD, c: h.c });
                    }
                }
            }

            if (collinearMap.size > 0) {
                return pickRandom(Array.from(collinearMap.values()));
            }

            // Orthogonal neighbors of any unsunk hit
            const orthMap = new Map();
            const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
            for (const h of unsunkHits) {
                for (const [dr, dc] of dirs) {
                    const nr = h.r + dr;
                    const nc = h.c + dc;
                    if (inBounds(nr, nc) && playerShots[nr][nc] === 0) {
                        orthMap.set(cellKey(nr, nc), { r: nr, c: nc });
                    }
                }
            }
            if (orthMap.size > 0) {
                return pickRandom(Array.from(orthMap.values()));
            }
        }

        // Hunt mode: checkerboard parity first, then any unshot cell
        const unshot = getUnshotPlayerCells();
        if (!unshot.length) return null;
        const parity = unshot.filter(pt => (pt.r + pt.c) % 2 === 0);
        return parity.length ? pickRandom(parity) : pickRandom(unshot);
    }

    function chooseHardShot() {
        const unshot = getUnshotPlayerCells();
        if (!unshot.length) return null;

        const unsunkHits = getUnsunkHitCells();
        const unsunkSet = new Set(unsunkHits.map(pt => cellKey(pt.r, pt.c)));

        // Public info only: remaining unsunk player ship lengths
        const remainingLengths = FLEET_DEFS
            .filter(def => !playerFleet[def.id].sunk)
            .map(def => def.length);

        const heat = createEmptyGrid(0);

        const accumulateDensity = (requireHitOverlap) => {
            for (const len of remainingLengths) {
                for (const orient of ['h', 'v']) {
                    const maxR = orient === 'v' ? GRID_SIZE - len : GRID_SIZE - 1;
                    const maxC = orient === 'h' ? GRID_SIZE - len : GRID_SIZE - 1;

                    for (let r = 0; r <= maxR; r++) {
                        for (let c = 0; c <= maxC; c++) {
                            let blocked = false;
                            let hitsCovered = 0;

                            for (let i = 0; i < len; i++) {
                                const cr = orient === 'v' ? r + i : r;
                                const cc = orient === 'h' ? c + i : c;
                                // Blocked by a known miss or an already-sunk ship cell
                                if (playerShots[cr][cc] === 1 || aiSunkCells.has(cellKey(cr, cc))) {
                                    blocked = true;
                                    break;
                                }
                                if (unsunkSet.has(cellKey(cr, cc))) {
                                    hitsCovered++;
                                }
                            }
                            if (blocked) continue;
                            if (requireHitOverlap && hitsCovered === 0) continue;

                            // Strongly prioritize placements covering multiple collinear unsunk hits
                            const weight = hitsCovered > 0 ? Math.pow(14, hitsCovered) : 1;

                            for (let i = 0; i < len; i++) {
                                const cr = orient === 'v' ? r + i : r;
                                const cc = orient === 'h' ? c + i : c;
                                if (playerShots[cr][cc] === 0) {
                                    heat[cr][cc] += weight;
                                }
                            }
                        }
                    }
                }
            }
        };

        if (unsunkHits.length > 0) {
            accumulateDensity(true);
        } else {
            accumulateDensity(false);
        }

        // Check max heat across unshot cells
        let maxHeat = 0;
        for (const pt of unshot) {
            if (heat[pt.r][pt.c] > maxHeat) {
                maxHeat = heat[pt.r][pt.c];
            }
        }

        // Edge-case fallback if unsunk hits had no covering placement
        if (maxHeat <= 0) {
            accumulateDensity(false);
            for (const pt of unshot) {
                if (heat[pt.r][pt.c] > maxHeat) {
                    maxHeat = heat[pt.r][pt.c];
                }
            }
        }

        if (maxHeat <= 0) {
            return chooseNormalShot();
        }

        // Subtle checkerboard tie-breaker in pure Hunt mode (does not override higher density)
        if (unsunkHits.length === 0) {
            let bestScore = -1;
            const bestCells = [];
            for (const pt of unshot) {
                const score = heat[pt.r][pt.c] + ((pt.r + pt.c) % 2 === 0 ? 0.15 : 0);
                if (score > bestScore + 1e-6) {
                    bestScore = score;
                    bestCells.length = 0;
                    bestCells.push(pt);
                } else if (Math.abs(score - bestScore) <= 1e-6) {
                    bestCells.push(pt);
                }
            }
            return pickRandom(bestCells);
        }

        const topCells = unshot.filter(pt => heat[pt.r][pt.c] >= maxHeat * 0.999);
        return pickRandom(topCells);
    }

    function executeAITurn() {
        let target = null;
        if (difficulty === 'easy') target = chooseEasyShot();
        else if (difficulty === 'hard') target = chooseHardShot();
        else target = chooseNormalShot();

        if (!target) {
            aiThinking = false;
            turn = 'player';
            renderAll();
            return;
        }

        const { r, c } = target;
        const shipId = playerGrid[r][c];
        const hit = shipId !== null;
        playerShots[r][c] = hit ? 2 : 1;
        lastEnemyShot = { r, c };

        let sunkShip = null;
        if (hit) {
            const ship = playerFleet[shipId];
            ship.hits += 1;
            if (ship.hits >= ship.length) {
                ship.sunk = true;
                sunkShip = ship;
                // Record sunk ship's cells into public sunk set so AI prunes them cleanly
                for (const pt of ship.cells) {
                    aiSunkCells.add(cellKey(pt.r, pt.c));
                }
            }
        }

        aiThinking = false;
        const allPlayerSunk = countAliveShips(playerFleet) === 0;
        if (!allPlayerSunk) {
            turn = 'player';
        }

        renderAll();
        triggerCellImpact('player', r, c);

        const cellEl = playerCells[r] && playerCells[r][c];
        if (sunkShip) {
            playSfx('sunk');
            triggerPanelShake('player');
            spawnShellArc('enemy', cellEl, 'sunk');
            spawnBurst(cellEl, ['#ef4444', '#f97316', '#fde047'], 22, 62);
            setBanner(`Enemy sank your ${sunkShip.name} at ${coordLabel(r, c)}! Return fire!`, 'loss');
        } else if (hit) {
            playSfx('hit');
            triggerPanelShake('player');
            spawnShellArc('enemy', cellEl, 'hit');
            spawnBurst(cellEl, ['#ef4444', '#f97316', '#fde68a'], 14, 42);
            setBanner(`Enemy hit your hull at ${coordLabel(r, c)}! Your turn to fire.`, 'warn');
        } else {
            playSfx('splash');
            spawnShellArc('enemy', cellEl, 'splash');
            spawnBurst(cellEl, ['#38bdf8', '#bae6fd'], 9, 28);
            setBanner(`Enemy missed at ${coordLabel(r, c)}. Your turn to fire!`, 'info');
        }

        if (allPlayerSunk) {
            endGame(false);
        }
    }

    // --- Game Over ---
    function endGame(playerWon) {
        if (aiTimeoutId) {
            clearTimeout(aiTimeoutId);
            aiTimeoutId = null;
        }
        phase = 'gameover';
        didPlayerWin = Boolean(playerWon);
        aiThinking = false;
        mpState.awaitingResult = false;

        recordMatchStats(didPlayerWin);
        renderAll();

        const acc = matchShots > 0 ? Math.round((matchHits / matchShots) * 100) : 0;

        if (didPlayerWin) {
            setBanner(
                mpState.active
                    ? `Victory! You sank ${mpState.peerName}'s entire fleet in ${matchShots} shots!`
                    : `Victory! Enemy fleet eliminated in ${matchShots} shots (${acc}% accuracy)!`,
                'win'
            );
            spawnVictorySalvo();
        } else {
            setBanner(
                mpState.active
                    ? `Defeat — ${mpState.peerName} sank your fleet. Surviving enemy ships revealed.`
                    : 'Defeat — your fleet was destroyed. Surviving enemy ships revealed on radar.',
                'loss'
            );
        }

        if (mpState.active && window.CGMP && CGMP.isActive()) {
            const peerName = mpState.peerName;
            CGMP.showResult({
                outcome: didPlayerWin ? 'win' : 'loss',
                title: didPlayerWin ? 'Naval Victory!' : 'Fleet Destroyed',
                subtitle: didPlayerWin
                    ? `You outmaneuvered ${peerName} and sank all 5 ships.`
                    : `${peerName} sank your fleet first.`,
                stats: [
                    { label: 'Shots Fired', value: String(matchShots) },
                    { label: 'Direct Hits', value: String(matchHits) },
                    { label: 'Accuracy', value: `${acc}%` },
                    { label: 'Ships Sunk', value: `${matchShipsSunk}/5` }
                ]
            });
            return;
        }

        // 1P Game Over modal
        playSfx(didPlayerWin ? 'win' : 'fail');
        if (gameoverBadge) {
            gameoverBadge.textContent = didPlayerWin ? 'VICTORY' : 'DEFEAT';
            gameoverBadge.classList.toggle('is-win', didPlayerWin);
            gameoverBadge.classList.toggle('is-loss', !didPlayerWin);
        }
        if (gameoverTitle) {
            gameoverTitle.textContent = didPlayerWin ? 'Enemy Fleet Sunk!' : 'Your Fleet Was Sunk';
        }
        if (gameoverSub) {
            const diffLabel = difficulty.charAt(0).toUpperCase() + difficulty.slice(1);
            gameoverSub.textContent = didPlayerWin
                ? `Commanding victory against ${diffLabel} AI with ${acc}% firing accuracy.`
                : `${diffLabel} AI overwhelmed your fleet. Inspect the radar to see surviving enemy ships.`;
        }
        if (goShots) goShots.textContent = String(matchShots);
        if (goHits) goHits.textContent = String(matchHits);
        if (goAccuracy) goAccuracy.textContent = `${acc}%`;
        if (goSunk) goSunk.textContent = `${matchShipsSunk}/5`;

        if (gameoverOverlay) {
            gameoverOverlay.classList.add('open');
        }
    }

    // --- Reset / New Battle ---
    function resetGame() {
        if (aiTimeoutId) {
            clearTimeout(aiTimeoutId);
            aiTimeoutId = null;
        }
        if (invalidFlashTimer) {
            clearTimeout(invalidFlashTimer);
            invalidFlashTimer = null;
        }

        phase = 'placement';
        turn = 'player';
        orientation = 'h';
        selectedShipId = FLEET_DEFS[0].id;
        hoverCell = null;
        aiThinking = false;
        didPlayerWin = false;

        playerGrid = createEmptyGrid(null);
        enemyGrid = createEmptyGrid(null);
        playerShots = createEmptyGrid(0);
        enemyShots = createEmptyGrid(0);
        playerFleet = createEmptyFleet();
        enemyFleet = createEmptyFleet();
        aiSunkCells = new Set();
        lastPlayerShot = null;
        lastEnemyShot = null;

        matchShots = 0;
        matchHits = 0;
        matchStreak = 0;
        matchBestStreak = 0;
        matchShipsSunk = 0;

        mpState.localReady = false;
        mpState.peerReady = false;
        mpState.awaitingResult = false;

        if (gameoverOverlay) gameoverOverlay.classList.remove('open');
        setMobileBoardView('player');

        setBanner(
            mpState.active
                ? `Deploy your 5 ships secretly against ${mpState.peerName}. Press R to rotate or use Auto-Place.`
                : 'Deploy your 5 ships on Your Fleet. Press R to rotate or click Auto-Place.',
            'info'
        );
        renderAll();
    }

    // --- Multiplayer (CGMP) Integration ---
    function refreshMpHud() {
        if (!mpState.active || !window.CGMP || !CGMP.isActive()) return;
        const players = CGMP.getPlayers();
        const localName = (players.local && players.local.name) || 'You';
        const peerName = (players.peer && players.peer.name) || mpState.peerName;
        mpState.peerName = peerName;

        const myAlive = countAliveShips(playerFleet);
        const enemyAlive = countAliveShips(enemyFleet);

        let status = '';
        let activeTurn = null;
        if (phase === 'placement') {
            if (mpState.localReady && !mpState.peerReady) {
                status = `Waiting for ${peerName} to deploy…`;
            } else if (!mpState.localReady && mpState.peerReady) {
                status = `${peerName} is ready — finish deploying!`;
            } else {
                status = 'Deploy fleets secretly';
            }
        } else if (phase === 'battle') {
            activeTurn = turn === 'player' ? 'local' : 'peer';
            status = turn === 'player'
                ? (mpState.awaitingResult ? 'Firing salvo…' : 'Your turn to fire')
                : `${peerName} is aiming…`;
        } else {
            status = didPlayerWin ? 'Victory!' : 'Defeat';
        }

        CGMP.setHud({
            localLabel: localName,
            localValue: `${myAlive}/5`,
            peerLabel: peerName,
            peerValue: `${enemyAlive}/5`,
            status,
            turn: activeTurn
        });
    }

    function applyRevealedEnemyFleet(fleetList) {
        if (!Array.isArray(fleetList)) return;
        for (const item of fleetList) {
            if (!item || !enemyFleet[item.id] || !Array.isArray(item.cells)) continue;
            const ship = enemyFleet[item.id];
            if (ship.sunk) continue;
            ship.placed = true;
            ship.orientation = item.orientation || (
                item.cells.length > 1 && item.cells[1].r !== item.cells[0].r ? 'v' : 'h'
            );
            ship.cells = item.cells.filter(pt => inBounds(pt.r, pt.c));
            if (ship.cells.length) {
                ship.r = ship.cells[0].r;
                ship.c = ship.cells[0].c;
            }
            for (const pt of ship.cells) {
                enemyGrid[pt.r][pt.c] = ship.id;
            }
        }
        renderEnemyBoard();
        renderFleetTray(enemyFleetTray, enemyFleet, false);
    }

    function handleMpMessage(type, payload) {
        if (!mpState.active || !payload) return;

        if (type === 'fleet_ready') {
            if (phase !== 'placement') return;
            mpState.peerReady = true;
            if (mpState.localReady) {
                startBattle(mpState.isHost ? 'player' : 'enemy');
            } else {
                setBanner(`${mpState.peerName} has deployed their fleet! Finish placing yours and press Ready.`, 'warn');
                renderAll();
            }
            return;
        }

        if (type === 'fire') {
            // Defender evaluates opponent's shot against secret local board
            if (phase !== 'battle' || turn !== 'enemy') return;
            const r = Number(payload.r);
            const c = Number(payload.c);
            if (!inBounds(r, c) || playerShots[r][c] !== 0) return;

            const shipId = playerGrid[r][c];
            const hit = shipId !== null;
            playerShots[r][c] = hit ? 2 : 1;
            lastEnemyShot = { r, c };

            let sunkShipPayload = null;
            let sunkShipObj = null;
            if (hit) {
                const ship = playerFleet[shipId];
                ship.hits += 1;
                if (ship.hits >= ship.length) {
                    ship.sunk = true;
                    sunkShipObj = ship;
                    sunkShipPayload = {
                        id: ship.id,
                        name: ship.name,
                        length: ship.length,
                        orientation: ship.orientation,
                        cells: ship.cells.map(pt => ({ r: pt.r, c: pt.c }))
                    };
                }
            }

            const allSunk = countAliveShips(playerFleet) === 0;
            const fleetReveal = allSunk ? serializeFleet(playerFleet, true) : null;

            if (window.CGMP && CGMP.isActive()) {
                CGMP.send('fire_result', {
                    r,
                    c,
                    hit,
                    sunkShip: sunkShipPayload,
                    allSunk,
                    fleetReveal
                });
            }

            if (!allSunk) {
                if (hit && mpState.fireRule === 'bonus') {
                    turn = 'enemy';
                } else {
                    turn = 'player';
                }
            }

            renderAll();
            triggerCellImpact('player', r, c);

            const cellEl = playerCells[r] && playerCells[r][c];
            if (sunkShipObj) {
                playSfx('sunk');
                triggerPanelShake('player');
                spawnShellArc('enemy', cellEl, 'sunk');
                spawnBurst(cellEl, ['#ef4444', '#f97316', '#fde047'], 22, 62);
                setBanner(
                    hit && mpState.fireRule === 'bonus' && !allSunk
                        ? `${mpState.peerName} sank your ${sunkShipObj.name} at ${coordLabel(r, c)} and gets a bonus shot!`
                        : `${mpState.peerName} sank your ${sunkShipObj.name} at ${coordLabel(r, c)}!`,
                    'loss'
                );
            } else if (hit) {
                playSfx('hit');
                triggerPanelShake('player');
                spawnBurst(cellEl, ['#ef4444', '#f97316', '#fde68a'], 12, 38);
                setBanner(
                    mpState.fireRule === 'bonus' && !allSunk
                        ? `${mpState.peerName} hit your ship at ${coordLabel(r, c)} — bonus shot incoming!`
                        : `${mpState.peerName} hit your ship at ${coordLabel(r, c)}! Your turn to fire.`,
                    'warn'
                );
            } else {
                playSfx('splash');
                spawnBurst(cellEl, ['#38bdf8', '#bae6fd'], 7, 24);
                setBanner(`${mpState.peerName} missed at ${coordLabel(r, c)}. Your turn to fire!`, 'info');
            }

            if (allSunk) {
                endGame(false);
            }
            return;
        }

        if (type === 'fire_result') {
            if (phase !== 'battle' || turn !== 'player' || !mpState.awaitingResult) return;
            mpState.awaitingResult = false;
            const r = Number(payload.r);
            const c = Number(payload.c);
            if (!inBounds(r, c)) {
                renderAll();
                return;
            }

            const hit = Boolean(payload.hit);
            const sunkShip = payload.sunkShip || null;
            const allSunk = Boolean(payload.allSunk);

            enemyShots[r][c] = hit ? 2 : 1;
            lastPlayerShot = { r, c };
            matchShots += 1;

            if (hit) {
                matchHits += 1;
                matchStreak += 1;
                if (matchStreak > matchBestStreak) matchBestStreak = matchStreak;

                if (sunkShip && enemyFleet[sunkShip.id]) {
                    const ship = enemyFleet[sunkShip.id];
                    ship.placed = true;
                    ship.sunk = true;
                    ship.hits = ship.length;
                    ship.cells = Array.isArray(sunkShip.cells) ? sunkShip.cells.filter(pt => inBounds(pt.r, pt.c)) : [];
                    ship.orientation = sunkShip.orientation || (
                        ship.cells.length > 1 && ship.cells[1].r !== ship.cells[0].r ? 'v' : 'h'
                    );
                    if (ship.cells.length) {
                        ship.r = ship.cells[0].r;
                        ship.c = ship.cells[0].c;
                    }
                    for (const pt of ship.cells) {
                        enemyGrid[pt.r][pt.c] = ship.id;
                    }
                    matchShipsSunk += 1;
                }
            } else {
                matchStreak = 0;
            }

            if (!allSunk) {
                if (hit && mpState.fireRule === 'bonus') {
                    turn = 'player';
                } else {
                    turn = 'enemy';
                }
            }

            renderAll();
            triggerCellImpact('enemy', r, c);

            const targetCellEl = enemyCells[r] && enemyCells[r][c];
            if (sunkShip) {
                playSfx('sunk');
                triggerPanelShake('enemy');
                spawnShellArc('player', targetCellEl, 'sunk');
                spawnBurst(targetCellEl, ['#e4572e', '#f59e0b', '#fef08a', '#ffffff'], 24, 68);
                setBanner(
                    hit && mpState.fireRule === 'bonus' && !allSunk
                        ? `You sank ${mpState.peerName}'s ${sunkShip.name}! Bonus shot earned — fire again!`
                        : `Direct hit at ${coordLabel(r, c)} — ${mpState.peerName}'s ${sunkShip.name} sunk!`,
                    'sunk'
                );
            } else if (hit) {
                playSfx('hit');
                spawnBurst(targetCellEl, ['#e4572e', '#f59e0b', '#fde68a'], 14, 44);
                setBanner(
                    mpState.fireRule === 'bonus' && !allSunk
                        ? `Direct hit at ${coordLabel(r, c)}! Bonus shot earned — fire again!`
                        : `Direct hit at ${coordLabel(r, c)}!`,
                    'hit'
                );
            } else {
                playSfx('splash');
                spawnBurst(targetCellEl, ['#38bdf8', '#bae6fd', '#e0f2fe'], 8, 28);
                setBanner(`Splash at ${coordLabel(r, c)} — ${mpState.peerName}'s turn.`, 'info');
            }

            if (allSunk) {
                if (Array.isArray(payload.fleetReveal)) {
                    applyRevealedEnemyFleet(payload.fleetReveal);
                }
                // Send our fleet to opponent so they can inspect surviving ships
                if (window.CGMP && CGMP.isActive()) {
                    CGMP.send('fleet_reveal', { fleet: serializeFleet(playerFleet, false) });
                }
                endGame(true);
            }
            return;
        }

        if (type === 'fleet_reveal') {
            if (Array.isArray(payload.fleet)) {
                applyRevealedEnemyFleet(payload.fleet);
            }
        }
    }

    function exitMpMode(notifyMsg) {
        mpState.active = false;
        mpState.isHost = false;
        mpState.fireRule = 'classic';
        mpState.localReady = false;
        mpState.peerReady = false;
        mpState.awaitingResult = false;
        mpState.peerName = 'Opponent';

        resetGame();
        if (notifyMsg) {
            setBanner(notifyMsg, 'warn');
        }
    }

    function registerMultiplayer() {
        if (!window.CGMP || typeof window.CGMP.register !== 'function') return;
        window.CGMP.register({
            id: 'battleship',
            name: 'Battleship',
            href: 'games/battleship.html',
            maxPlayers: 2,
            modes: [
                { id: '1v1', label: '1v1 Naval Battle', desc: 'Hidden-fleet tactical duel over P2P' }
            ],
            options: [
                {
                    id: 'fireRule',
                    label: 'Fire Rule',
                    choices: [
                        { value: 'classic', label: 'Classic (1 shot)' },
                        { value: 'bonus', label: 'Hit = Bonus Shot' }
                    ],
                    default: 'classic'
                }
            ],
            onStart(ctx) {
                mpState.active = true;
                mpState.isHost = Boolean(ctx && ctx.isHost);
                mpState.fireRule = (ctx && ctx.options && ctx.options.fireRule === 'bonus') ? 'bonus' : 'classic';
                mpState.peerName = (ctx && ctx.peerPlayer && ctx.peerPlayer.name) || 'Opponent';
                mpState.localReady = false;
                mpState.peerReady = false;
                mpState.awaitingResult = false;
                resetGame();
                refreshMpHud();
            },
            onMessage(type, payload) {
                handleMpMessage(type, payload);
            },
            onExit() {
                exitMpMode('Returned to solo battle vs AI. Deploy your fleet to begin.');
            },
            onPeerLeave() {
                exitMpMode('Opponent left the match — returned to solo mode.');
            }
        });
    }

    // --- Event Binding ---
    function bindEvents() {
        // Player board hover & click delegation
        if (playerBoardEl) {
            playerBoardEl.addEventListener('pointermove', (e) => {
                if (e.pointerType === 'touch') return;
                if (phase !== 'placement') return;
                if (mpState.active && mpState.localReady) return;
                const cell = e.target.closest('.grid-cell');
                if (!cell || cell.dataset.board !== 'player') return;
                const r = Number(cell.dataset.row);
                const c = Number(cell.dataset.col);
                if (!hoverCell || hoverCell.r !== r || hoverCell.c !== c) {
                    hoverCell = { r, c };
                    renderPlacementPreview();
                }
            });

            playerBoardEl.addEventListener('pointerleave', () => {
                hoverCell = null;
                clearPlacementPreview();
            });

            playerBoardEl.addEventListener('click', (e) => {
                const cell = e.target.closest('.grid-cell');
                if (!cell || cell.dataset.board !== 'player') return;
                handlePlayerBoardClick(Number(cell.dataset.row), Number(cell.dataset.col));
            });

            playerBoardEl.addEventListener('keydown', (e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return;
                const cell = e.target.closest('.grid-cell');
                if (!cell || cell.dataset.board !== 'player') return;
                e.preventDefault();
                handlePlayerBoardClick(Number(cell.dataset.row), Number(cell.dataset.col));
            });
        }

        // Enemy board click & keyboard delegation
        if (enemyBoardEl) {
            enemyBoardEl.addEventListener('click', (e) => {
                const cell = e.target.closest('.grid-cell');
                if (!cell || cell.dataset.board !== 'enemy') return;
                handleEnemyBoardClick(Number(cell.dataset.row), Number(cell.dataset.col));
            });

            enemyBoardEl.addEventListener('keydown', (e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return;
                const cell = e.target.closest('.grid-cell');
                if (!cell || cell.dataset.board !== 'enemy') return;
                e.preventDefault();
                handleEnemyBoardClick(Number(cell.dataset.row), Number(cell.dataset.col));
            });
        }

        // Player fleet tray click delegation
        if (playerFleetTray) {
            playerFleetTray.addEventListener('click', (e) => {
                const item = e.target.closest('.ship-item');
                if (!item || !item.dataset.ship) return;
                selectShipForPlacement(item.dataset.ship);
            });
        }

        // Placement control buttons
        if (btnRotate) btnRotate.addEventListener('click', toggleOrientation);
        if (btnAutoPlace) btnAutoPlace.addEventListener('click', handleAutoPlace);
        if (btnClearBoard) btnClearBoard.addEventListener('click', handleClearBoard);
        if (btnReadyBattle) btnReadyBattle.addEventListener('click', handleReadyBattle);

        // New Battle / Room Menu button
        if (btnNewBattle) {
            btnNewBattle.addEventListener('click', () => {
                playSfx('click');
                if (mpState.active && window.CGMP && typeof CGMP.openModal === 'function') {
                    CGMP.openModal();
                    return;
                }
                resetGame();
            });
        }

        // Difficulty selector
        diffButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                if (mpState.active) return;
                const nextDiff = btn.dataset.diff;
                if (!nextDiff || nextDiff === difficulty) return;
                difficulty = nextDiff;
                saveDifficulty(difficulty);
                playSfx('click');
                const label = difficulty.charAt(0).toUpperCase() + difficulty.slice(1);
                showToast(`AI Difficulty: ${label}`, 'fa-crosshairs');
                renderHUDAndControls();
            });
        });

        // Mobile board tabs
        if (tabPlayerBoard) {
            tabPlayerBoard.addEventListener('click', () => {
                playSfx('click');
                setMobileBoardView('player');
            });
        }
        if (tabEnemyBoard) {
            tabEnemyBoard.addEventListener('click', () => {
                playSfx('click');
                setMobileBoardView('enemy');
            });
        }

        // Game Over overlay buttons
        if (btnInspectBoard) {
            btnInspectBoard.addEventListener('click', () => {
                playSfx('click');
                if (gameoverOverlay) gameoverOverlay.classList.remove('open');
            });
        }
        if (btnPlayAgain) {
            btnPlayAgain.addEventListener('click', () => {
                playSfx('click');
                resetGame();
            });
        }

        // Stats & Help overlay buttons
        if (btnCloseStats) {
            btnCloseStats.addEventListener('click', () => {
                playSfx('click');
                if (statsOverlay) statsOverlay.classList.remove('open');
            });
        }
        if (btnResetStats) {
            btnResetStats.addEventListener('click', () => {
                playSfx('click');
                saveStats(defaultStats());
                updateStatsUI();
                showToast('Battleship stats reset', 'fa-rotate-right');
            });
        }
        if (btnCloseHelp) {
            btnCloseHelp.addEventListener('click', () => {
                playSfx('click');
                if (helpOverlay) helpOverlay.classList.remove('open');
            });
        }

        // Overlay backdrop clicks
        [statsOverlay, helpOverlay, gameoverOverlay].filter(Boolean).forEach(ov => {
            ov.addEventListener('click', (e) => {
                if (e.target === ov) {
                    playSfx('close');
                    ov.classList.remove('open');
                }
            });
        });

        // Global keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
            const isTyping = tag === 'input' || tag === 'textarea' || (e.target && e.target.isContentEditable);

            if (e.key === 'Escape') {
                if (statsOverlay) statsOverlay.classList.remove('open');
                if (helpOverlay) helpOverlay.classList.remove('open');
                if (gameoverOverlay) gameoverOverlay.classList.remove('open');
                return;
            }

            if (isTyping) return;
            const anyOverlayOpen = [statsOverlay, helpOverlay, gameoverOverlay].some(
                ov => ov && ov.classList.contains('open')
            );
            if (anyOverlayOpen) return;

            if ((e.key === 'r' || e.key === 'R') && !e.ctrlKey && !e.metaKey && !e.altKey) {
                if (phase === 'placement') {
                    e.preventDefault();
                    toggleOrientation();
                }
            }
        });
    }

    // --- Mount Chromium Games Top-Right Actions ---
    function mountShellActions() {
        if (window.CG && typeof window.CG.mountActions === 'function') {
            window.CG.mountActions({
                extraButtons: [
                    {
                        id: 'btn-stats',
                        title: 'Statistics',
                        iconHtml: '<i class="fa-solid fa-chart-simple"></i>',
                        onClick: () => {
                            playSfx('click');
                            updateStatsUI();
                            if (statsOverlay) statsOverlay.classList.add('open');
                        }
                    },
                    {
                        id: 'btn-help',
                        title: 'How to Play',
                        iconHtml: '<i class="fa-solid fa-circle-question"></i>',
                        onClick: () => {
                            playSfx('click');
                            if (helpOverlay) helpOverlay.classList.add('open');
                        }
                    }
                ]
            });
        }
    }

    // --- Full-Viewport Top-Down Aerial Naval Battlefield Canvas ---
    function initSeaCanvas() {
        const canvas = document.getElementById('sea-canvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        let width = 0;
        let height = 0;
        let rafId = 0;
        const pointer = { x: -999, y: -999, active: false };
        const pointerRipples = [];
        const waveCaps = [];
        const ripples = [];
        const mists = [];
        const contours = [];

        window.addEventListener('pointermove', (e) => {
            const dx = e.clientX - pointer.x;
            const dy = e.clientY - pointer.y;
            pointer.x = e.clientX;
            pointer.y = e.clientY;
            pointer.active = true;
            if (isMotionOn() && Math.hypot(dx, dy) > 22) {
                pointerRipples.push({ x: e.clientX, y: e.clientY, r: 4, alpha: 0.35 });
                if (pointerRipples.length > 14) pointerRipples.shift();
            }
        }, { passive: true });
        window.addEventListener('pointerleave', () => { pointer.active = false; }, { passive: true });

        function resize() {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            width = window.innerWidth;
            height = window.innerHeight;
            canvas.width = Math.max(1, Math.floor(width * dpr));
            canvas.height = Math.max(1, Math.floor(height * dpr));
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            // Deterministic-looking sea floor depth contours (top-down bathymetry)
            contours.length = 0;
            const contourSpots = [
                { x: 0.14, y: 0.22, rx: 0.16, ry: 0.13, rot: 0.3 },
                { x: 0.84, y: 0.78, rx: 0.19, ry: 0.14, rot: -0.25 },
                { x: 0.50, y: 0.16, rx: 0.14, ry: 0.09, rot: 0.15 },
                { x: 0.26, y: 0.84, rx: 0.15, ry: 0.11, rot: -0.4 },
                { x: 0.78, y: 0.20, rx: 0.12, ry: 0.10, rot: 0.5 }
            ];
            for (const c of contourSpots) contours.push(c);

            // Short curved top-down drifting wave crests / whitecaps
            waveCaps.length = 0;
            const capCount = Math.min(75, Math.max(30, Math.floor((width * height) / 18000)));
            for (let i = 0; i < capCount; i++) {
                waveCaps.push({
                    x: Math.random() * width,
                    y: Math.random() * height,
                    len: 18 + Math.random() * 34,
                    curve: 4 + Math.random() * 7,
                    speedX: 8 + Math.random() * 14,
                    speedY: 4 + Math.random() * 8,
                    phase: Math.random() * Math.PI * 2,
                    alpha: 0.07 + Math.random() * 0.12
                });
            }

            // Ambient top-down sea ripples scattered across the theater
            ripples.length = 0;
            for (let i = 0; i < 8; i++) {
                ripples.push({
                    x: Math.random() * width,
                    y: Math.random() * height,
                    phase: Math.random() * Math.PI * 2,
                    maxR: 26 + Math.random() * 44
                });
            }

            // Drifting aerial battle haze / cloud wisps
            mists.length = 0;
            for (let i = 0; i < 5; i++) {
                mists.push({
                    x: Math.random() * width,
                    y: Math.random() * height,
                    r: 140 + Math.random() * 180,
                    speedX: 4 + Math.random() * 6,
                    alpha: 0.04 + Math.random() * 0.04
                });
            }
        }

        function isLightTheme() {
            const mode = document.documentElement.getAttribute('data-theme-mode')
                || document.body.getAttribute('data-theme-mode');
            return mode === 'light';
        }

        function drawCompassRose(cx, cy, r, light) {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.strokeStyle = light ? 'rgba(15, 23, 42, 0.10)' : 'rgba(186, 230, 253, 0.09)';
            ctx.lineWidth = 1.2;

            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
            ctx.stroke();

            for (let i = 0; i < 16; i++) {
                const a = (i * Math.PI) / 8;
                const inner = i % 4 === 0 ? r * 0.25 : (i % 2 === 0 ? r * 0.58 : r * 0.84);
                ctx.beginPath();
                ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
                ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
                ctx.stroke();
            }
            // Cardinal diamond tips
            ctx.fillStyle = light ? 'rgba(15, 23, 42, 0.08)' : 'rgba(186, 230, 253, 0.07)';
            for (let i = 0; i < 4; i++) {
                ctx.save();
                ctx.rotate((i * Math.PI) / 2);
                ctx.beginPath();
                ctx.moveTo(0, -r * 0.96);
                ctx.lineTo(6, -r * 0.52);
                ctx.lineTo(0, -r * 0.62);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
            }
            ctx.restore();
        }

        function drawFrame(now) {
            rafId = 0;
            const t = (now || 0) * 0.001;
            const light = isLightTheme();

            // Base top-down ocean depth field (friendly deep blue left -> hostile slate-teal right)
            const bg = ctx.createLinearGradient(0, 0, width, height);
            if (light) {
                bg.addColorStop(0, '#5a97c2');
                bg.addColorStop(0.5, '#3b7aa8');
                bg.addColorStop(1, '#2d6288');
            } else {
                bg.addColorStop(0, '#0a2540');
                bg.addColorStop(0.48, '#082036');
                bg.addColorStop(1, '#061826');
            }
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, width, height);

            // Top-down bathymetry depth contour rings
            for (const c of contours) {
                ctx.save();
                ctx.translate(c.x * width, c.y * height);
                ctx.rotate(c.rot);
                for (let k = 0; k < 3; k++) {
                    const scale = 1 - k * 0.28;
                    ctx.beginPath();
                    ctx.ellipse(0, 0, c.rx * width * scale, c.ry * height * scale, 0, 0, Math.PI * 2);
                    ctx.fillStyle = light
                        ? `rgba(255, 255, 255, ${(0.03 + k * 0.025).toFixed(3)})`
                        : `rgba(14, 116, 144, ${(0.055 + k * 0.04).toFixed(3)})`;
                    ctx.fill();
                    ctx.strokeStyle = light
                        ? 'rgba(15, 23, 42, 0.05)'
                        : 'rgba(125, 211, 252, 0.055)';
                    ctx.lineWidth = 1;
                    ctx.stroke();
                }
                ctx.restore();
            }

            // Read exact live play-area board rects for board meshes & center front line
            const pRect = playerBoardEl ? playerBoardEl.getBoundingClientRect() : null;
            const eRect = enemyBoardEl ? enemyBoardEl.getBoundingClientRect() : null;
            const pVis = pRect && pRect.width > 40 && pRect.height > 40;
            const eVis = eRect && eRect.width > 40 && eRect.height > 40;
            const refRect = pVis ? pRect : (eVis ? eRect : null);

            // Crisp tactical gridlines only inside the two active 10x10 boards
            const drawBoardMesh = (r, rgba) => {
                const cw = r.width / GRID_SIZE;
                const ch = r.height / GRID_SIZE;
                ctx.strokeStyle = rgba;
                ctx.lineWidth = 1;
                ctx.beginPath();
                for (let i = 0; i <= GRID_SIZE; i++) {
                    const lx = Math.round(r.left + i * cw) + 0.5;
                    ctx.moveTo(lx, r.top);
                    ctx.lineTo(lx, r.bottom);
                    const ly = Math.round(r.top + i * ch) + 0.5;
                    ctx.moveTo(r.left, ly);
                    ctx.lineTo(r.right, ly);
                }
                ctx.stroke();
            };
            if (pVis) drawBoardMesh(pRect, light ? 'rgba(15, 23, 42, 0.22)' : 'rgba(125, 211, 252, 0.24)');
            if (eVis) drawBoardMesh(eRect, light ? 'rgba(185, 28, 28, 0.20)' : 'rgba(249, 115, 22, 0.24)');

            // Contested maritime front line exactly between player & enemy boards (or center)
            const midX = (pVis && eVis)
                ? Math.round((pRect.right + eRect.left) / 2)
                : Math.round(width / 2);
            ctx.save();
            ctx.setLineDash([10, 10]);
            ctx.strokeStyle = phase === 'battle'
                ? (light ? 'rgba(185, 28, 28, 0.30)' : 'rgba(249, 115, 22, 0.32)')
                : (light ? 'rgba(15, 23, 42, 0.18)' : 'rgba(125, 211, 252, 0.22)');
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(midX, 0);
            ctx.lineTo(midX, height);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();

            // Faint nautical compass rose watermark centered in the battlefield
            drawCompassRose(midX, (refRect ? (refRect.top + refRect.height / 2) : height * 0.54), Math.min(width, height) * 0.19, light);

            // Interactive pointer water wake ripples
            for (let i = pointerRipples.length - 1; i >= 0; i--) {
                const pr = pointerRipples[i];
                pr.r += 0.9;
                pr.alpha -= 0.009;
                if (pr.alpha <= 0) {
                    pointerRipples.splice(i, 1);
                    continue;
                }
                ctx.beginPath();
                ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2);
                ctx.strokeStyle = light
                    ? `rgba(255, 255, 255, ${pr.alpha.toFixed(3)})`
                    : `rgba(125, 211, 252, ${pr.alpha.toFixed(3)})`;
                ctx.lineWidth = 1.3;
                ctx.stroke();
            }

            // Top-down drifting wave crests / whitecap arcs
            ctx.lineCap = 'round';
            for (const w of waveCaps) {
                const wx = ((w.x + t * w.speedX) % (width + 80)) - 40;
                const wy = ((w.y + t * w.speedY) % (height + 80)) - 40;
                const pulse = 0.55 + 0.45 * Math.sin(t * 1.4 + w.phase);
                ctx.beginPath();
                ctx.moveTo(wx - w.len / 2, wy);
                ctx.quadraticCurveTo(wx, wy - w.curve, wx + w.len / 2, wy);
                ctx.strokeStyle = light
                    ? `rgba(255, 255, 255, ${(w.alpha * pulse * 1.7).toFixed(3)})`
                    : `rgba(186, 230, 253, ${(w.alpha * pulse).toFixed(3)})`;
                ctx.lineWidth = 1.5;
                ctx.stroke();
            }

            // Ambient concentric ocean ripples
            for (const rp of ripples) {
                const cycle = ((t * 0.28 + rp.phase) % 1 + 1) % 1;
                const rad = 4 + cycle * rp.maxR;
                const alpha = (1 - cycle) * (light ? 0.22 : 0.14);
                ctx.beginPath();
                ctx.arc(rp.x, rp.y, rad, 0, Math.PI * 2);
                ctx.strokeStyle = light
                    ? `rgba(255, 255, 255, ${alpha.toFixed(3)})`
                    : `rgba(125, 211, 252, ${alpha.toFixed(3)})`;
                ctx.lineWidth = 1.2;
                ctx.stroke();
            }

            // Subtle drifting aerial mist / battle smoke wisps
            for (const m of mists) {
                const mx = ((m.x + t * m.speedX) % (width + m.r * 2)) - m.r;
                const mg = ctx.createRadialGradient(mx, m.y, 10, mx, m.y, m.r);
                const rgb = (phase === 'battle' && !light) ? '148, 163, 184' : '226, 232, 240';
                mg.addColorStop(0, `rgba(${rgb}, ${m.alpha.toFixed(3)})`);
                mg.addColorStop(1, `rgba(${rgb}, 0)`);
                ctx.fillStyle = mg;
                ctx.beginPath();
                ctx.arc(mx, m.y, m.r, 0, Math.PI * 2);
                ctx.fill();
            }

            if (isMotionOn() && !document.hidden) {
                rafId = requestAnimationFrame(drawFrame);
            } else {
                rafId = 0;
            }
        }

        function sync() {
            if (isMotionOn() && !document.hidden) {
                if (!rafId) rafId = requestAnimationFrame(drawFrame);
            } else {
                if (rafId) {
                    cancelAnimationFrame(rafId);
                    rafId = 0;
                }
                drawFrame(0);
            }
        }

        resize();
        window.addEventListener('resize', () => { resize(); if (!rafId) drawFrame(0); }, { passive: true });
        document.addEventListener('visibilitychange', sync);
        if (window.CG && typeof window.CG.onThemeChange === 'function') {
            window.CG.onThemeChange(() => { if (!rafId) drawFrame(performance.now()); });
        }
        sync();
    }

    // --- Initialization ---
    function init() {
        playerCells = buildGridDOM(playerBoardEl, 'player');
        enemyCells = buildGridDOM(enemyBoardEl, 'enemy');
        bindEvents();
        mountShellActions();
        updateStatsUI();
        resetGame();
        registerMultiplayer();
        initSeaCanvas();
    }

    init();
})();
