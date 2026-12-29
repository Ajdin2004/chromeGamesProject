(function () {
    'use strict';

    const DATA_URL = '../data/solartrivia_data.json';
    const STATS_KEY = 'solartrivia_stats';
    const STREAK_KEY = 'solartrivia_best_streak';
    const MAX_GUESSES = 4;
    const DAILY_COUNT = 5;

    const DOCK_BODY_IDS = [
        'sun', 'mercury', 'venus', 'earth', 'mars',
        'ceres', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'
    ];

    const RINGED_IDS = new Set(['saturn', 'uranus']);

    const EXTRA_ALIASES = {
        'sol': 'Sun',
        'our star': 'Sun',
        'helios': 'Sun',
        'terra': 'Earth',
        'pale blue dot': 'Earth',
        'blue marble': 'Earth',
        'luna': 'Moon',
        'selene': 'Moon',
        'red planet': 'Mars',
        'morning star': 'Venus',
        'evening star': 'Venus',
        'ringed planet': 'Saturn',
        'gas king': 'Jupiter',
        'swift planet': 'Mercury',
        'sideways planet': 'Uranus'
    };

    const HEAT_META = {
        win: { tier: 'win', label: 'PINNED', emoji: '🟩', color: '#10b981' },
        same_system: { tier: 'same_system', label: 'SYSTEM', emoji: '🟦', color: '#38bdf8' },
        close: { tier: 'close', label: 'CLOSE', emoji: '🟨', color: '#facc15' },
        warm: { tier: 'warm', label: 'WARM', emoji: '🟧', color: '#f97316' },
        far: { tier: 'far', label: 'FAR', emoji: '🟥', color: '#ef4444' }
    };

    // ---- State ----
    let BODIES = [];
    let CLUES = [];
    let BODY_BY_NAME = new Map();
    let BODY_BY_ID = new Map();
    let BODY_BY_NORM = new Map();

    let sim = null;
    let showOrbits = true;
    let showLabels = true;
    let showHabitable = false;
    let autoRotateCamera = !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    let isPanelHidden = false;
    let currentTimeScale = 'realtime';
    let focusedBody = null;
    let hoveredBody = null;

    let currentMode = 'daily';
    let currentDailyDate = getLocalDateStr();
    let currentCategory = 'all';
    let dailyClues = [];
    let dailyIndex = 0;
    let endlessQueue = [];
    let usedEndlessIds = new Set();

    let currentClue = null;
    let targetBody = null;
    let guesses = [];
    let hintUsed = false;
    let roundOver = false;
    let soundOn = true;
    let audioCtx = null;

    let stats = {
        played: 0,
        solved: 0,
        currentStreak: 0,
        bestStreak: 0,
        distribution: [0, 0, 0, 0],
        daily: null
    };

    let currentMatches = [];
    let suggestionActiveIndex = -1;
    let assetsReady = false;

    // ---- Multiplayer State (CGMP 2-4P) ----
    const MP_CLUE_COUNT = 5;
    const MP_COOP_WIN_SOLVED = 3;
    const mpState = {
        active: false,
        ctx: null,
        mode: 'versus',
        localId: 'host',
        playerIndex: 0,
        players: [],
        clues: [],
        clueIndex: 0,
        results: [],
        coopTurn: 0,
        matchEnded: false,
        endTimer: null
    };

    // ---- DOM ----
    const hudStreakEl = document.getElementById('hud_streak');
    const hudBestEl = document.getElementById('hud_best');
    const btnModeDaily = document.getElementById('btn_mode_daily');
    const btnModeEndless = document.getElementById('btn_mode_endless');
    const btnSound = document.getElementById('btn_sound');
    const btnStats = document.getElementById('btn_stats');
    const btnHelp = document.getElementById('btn_help');

    const simContainer = document.getElementById('solar-sim-container');
    const simOfflineFallback = document.getElementById('sim_offline_fallback');
    const triviaPanel = document.getElementById('trivia_panel');
    const simHoverLabel = document.getElementById('sim_hover_label');
    const btnSimReset = document.getElementById('btn_sim_reset');
    const btnSimTopdown = document.getElementById('btn_sim_topdown');
    const btnSimRotate = document.getElementById('btn_sim_rotate');
    const btnSimOrbits = document.getElementById('btn_sim_orbits');
    const btnSimLabels = document.getElementById('btn_sim_labels');
    const btnSimHabitable = document.getElementById('btn_sim_habitable');
    const btnSimExpand = document.getElementById('btn_sim_expand');

    const bodyInspector = document.getElementById('body_inspector');
    const inspOrb = document.getElementById('insp_orb');
    const inspName = document.getElementById('insp_name');
    const inspType = document.getElementById('insp_type');
    const inspZone = document.getElementById('insp_zone');
    const inspTagline = document.getElementById('insp_tagline');
    const inspJumps = document.getElementById('insp_jumps');
    const inspGuessLabel = document.getElementById('insp_guess_label');
    const btnInspClose = document.getElementById('btn_insp_close');
    const btnInspGuess = document.getElementById('btn_insp_guess');
    const btnInspOverview = document.getElementById('btn_insp_overview');

    const timeWarpBar = document.getElementById('time_warp_bar');
    const planetDock = document.getElementById('planet_dock');

    const dailyProgressBar = document.getElementById('daily_progress_bar');
    const dailyCountdownEl = document.getElementById('daily_countdown');
    const dailyPipsEl = document.getElementById('daily_pips');
    const categoryBar = document.getElementById('category_bar');

    const clueCategoryBadge = document.getElementById('clue_category_badge');
    const clueStatBadge = document.getElementById('clue_stat_badge');
    const attemptPipsEl = document.getElementById('attempt_pips');
    const clueTextEl = document.getElementById('clue_text');
    const btnHint = document.getElementById('btn_hint');
    const hintInlineText = document.getElementById('hint_inline_text');

    const bodiesLoadedLabel = document.getElementById('bodies_loaded_label');
    const bodyInput = document.getElementById('body_input');
    const btnGuess = document.getElementById('btn_guess');
    const suggestionsEl = document.getElementById('suggestions');
    const toastEl = document.getElementById('toast');
    const guessHistoryEl = document.getElementById('guess_history');

    const revealCard = document.getElementById('reveal_card');
    const revealOrb = document.getElementById('reveal_orb');
    const revealStatus = document.getElementById('reveal_status');
    const revealBodyName = document.getElementById('reveal_body_name');
    const revealMeta = document.getElementById('reveal_meta');
    const revealTelemetry = document.getElementById('reveal_telemetry');
    const revealFact = document.getElementById('reveal_fact');
    const btnNextClue = document.getElementById('btn_next_clue');
    const btnNextLabel = document.getElementById('btn_next_label');
    const btnDailySummary = document.getElementById('btn_daily_summary');

    const summaryModal = document.getElementById('summary_modal');
    const summaryTitle = document.getElementById('summary_title');
    const sumScore = document.getElementById('sum_score');
    const sumStreak = document.getElementById('sum_streak');
    const sumBest = document.getElementById('sum_best');
    const summaryGrid = document.getElementById('summary_grid');
    const btnShareDaily = document.getElementById('btn_share_daily');
    const btnPlayEndlessFromSummary = document.getElementById('btn_play_endless_from_summary');
    const btnCloseSummary = document.getElementById('btn_close_summary');

    const statsModal = document.getElementById('stats_modal');
    const statPlayed = document.getElementById('stat_played');
    const statWinrate = document.getElementById('stat_winrate');
    const statStreak = document.getElementById('stat_streak');
    const statBest = document.getElementById('stat_best');
    const guessDistribution = document.getElementById('guess_distribution');
    const btnCloseStats = document.getElementById('btn_close_stats');

    const helpModal = document.getElementById('help_modal');
    const btnCloseHelp = document.getElementById('btn_close_help');

    // ---- Utilities ----
    function normStr(str) {
        return String(str || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/[’']/g, "'")
            .trim()
            .replace(/\s+/g, ' ');
    }

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function getLocalDateStr(d = new Date()) {
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    function hashSeed(str) {
        let h = 0x811c9dc5;
        for (let i = 0; i < str.length; i++) {
            h ^= str.charCodeAt(i);
            h = (h + (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24)) >>> 0;
        }
        return h >>> 0;
    }

    function mulberry32(seed) {
        let a = seed >>> 0;
        return function () {
            a |= 0;
            a = (a + 0x6D2B79F5) | 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    function shuffleSeeded(arr, rng) {
        const out = arr.slice();
        for (let i = out.length - 1; i > 0; i--) {
            const j = Math.floor(rng() * (i + 1));
            const tmp = out[i];
            out[i] = out[j];
            out[j] = tmp;
        }
        return out;
    }

    // ---- Web Audio SFX (Sci-Fi Crisp Synth) ----
    let audioBus = null;
    let masterGainNode = null;

    function isGlobalSfxMuted() {
        try { return localStorage.getItem('sfx_muted') === '1'; } catch (e) { return false; }
    }

    function readCgVolume() {
        try {
            const raw = localStorage.getItem('cg_volume');
            if (raw === null || raw === '') return 0.7;
            const n = parseFloat(raw);
            return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0.7;
        } catch (e) {
            return 0.7;
        }
    }

    function computeMasterGain() {
        if (!soundOn || isGlobalSfxMuted()) return 0;
        return Math.min(0.4, readCgVolume() * 0.4);
    }

    function syncMasterGain() {
        if (!masterGainNode || !audioCtx) return;
        const target = computeMasterGain();
        try {
            masterGainNode.gain.setTargetAtTime(target, audioCtx.currentTime, 0.015);
        } catch (e) {
            try { masterGainNode.gain.value = target; } catch (_) {}
        }
    }

    function ensureAudioBus() {
        if (!audioCtx) return null;
        if (!audioBus) {
            try {
                audioBus = audioCtx.createGain();
                audioBus.gain.setValueAtTime(1, audioCtx.currentTime);

                const lowpass = audioCtx.createBiquadFilter();
                lowpass.type = 'lowpass';
                lowpass.frequency.setValueAtTime(10500, audioCtx.currentTime);
                lowpass.Q.setValueAtTime(0.6, audioCtx.currentTime);

                const compressor = audioCtx.createDynamicsCompressor();
                compressor.threshold.setValueAtTime(-16, audioCtx.currentTime);
                compressor.knee.setValueAtTime(12, audioCtx.currentTime);
                compressor.ratio.setValueAtTime(10, audioCtx.currentTime);
                compressor.attack.setValueAtTime(0.002, audioCtx.currentTime);
                compressor.release.setValueAtTime(0.14, audioCtx.currentTime);

                masterGainNode = audioCtx.createGain();
                masterGainNode.gain.setValueAtTime(computeMasterGain(), audioCtx.currentTime);

                audioBus.connect(lowpass);
                lowpass.connect(compressor);
                compressor.connect(masterGainNode);
                masterGainNode.connect(audioCtx.destination);
            } catch (e) {
                try {
                    if (!masterGainNode) masterGainNode = audioCtx.createGain();
                    masterGainNode.gain.value = computeMasterGain();
                    if (!audioBus) audioBus = masterGainNode;
                    masterGainNode.connect(audioCtx.destination);
                } catch (_) {
                    audioBus = audioCtx.destination;
                }
            }
        }
        syncMasterGain();
        return audioBus;
    }

    function initAudio() {
        try {
            if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
            ensureAudioBus();
        } catch (e) {}
    }

    window.addEventListener('storage', (e) => {
        if (e.key === 'cg_volume' || e.key === 'sfx_muted') syncMasterGain();
    });

    function playTone(freqStart, freqEnd, dur, type, vol, delay = 0) {
        if (!soundOn || isGlobalSfxMuted()) return;
        initAudio();
        const bus = ensureAudioBus();
        if (!audioCtx || !bus) return;
        try {
            const now = audioCtx.currentTime + delay;
            const safeDur = Math.max(0.025, dur || 0.08);
            const safeVol = Math.min(0.085, Math.max(0.0002, vol || 0.07));
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = type || 'sine';
            osc.frequency.setValueAtTime(freqStart, now);
            if (freqEnd && freqEnd !== freqStart) {
                osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + safeDur);
            }
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.linearRampToValueAtTime(safeVol, now + 0.006);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + safeDur);
            osc.connect(gain);
            gain.connect(bus);
            osc.start(now);
            osc.stop(now + safeDur + 0.02);
        } catch (e) {}
    }

    const Sound = {
        focus: () => {
            playTone(540, 720, 0.075, 'sine', 0.045);
        },
        guess: (tier) => {
            if (tier === 'same_system') {
                playTone(460, 680, 0.11, 'triangle', 0.07);
                playTone(680, 820, 0.12, 'sine', 0.06, 0.06);
            } else if (tier === 'close') {
                playTone(420, 510, 0.1, 'triangle', 0.07);
            } else {
                playTone(290, 175, 0.11, 'triangle', 0.07);
            }
        },
        hint: () => {
            playTone(660, 990, 0.14, 'sine', 0.065);
            playTone(990, 1320, 0.12, 'sine', 0.045, 0.07);
        },
        win: () => {
            if (!soundOn || isGlobalSfxMuted()) return;
            [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
                playTone(f, f * 1.008, 0.24, 'sine', 0.075, idx * 0.068);
            });
        },
        lose: () => {
            playTone(220, 140, 0.22, 'sawtooth', 0.055);
            playTone(145, 86, 0.34, 'sawtooth', 0.05, 0.16);
        }
    };

    // ---- Body Indexing & Orbital Math ----
    function buildBodyIndex(bodies) {
        BODIES = bodies.slice();
        BODY_BY_NAME = new Map();
        BODY_BY_ID = new Map();
        BODY_BY_NORM = new Map();

        BODIES.forEach(b => {
            BODY_BY_NAME.set(b.name, b);
            BODY_BY_ID.set(b.id, b);
            BODY_BY_NORM.set(normStr(b.name), b);
            BODY_BY_NORM.set(normStr(b.id), b);
            if (!Array.isArray(b.aliases)) b.aliases = [];
            b.aliases.forEach(al => {
                const n = normStr(al);
                if (n && !BODY_BY_NORM.has(n)) BODY_BY_NORM.set(n, b);
            });
        });

        Object.entries(EXTRA_ALIASES).forEach(([alias, canonical]) => {
            const target = BODY_BY_NAME.get(canonical);
            const n = normStr(alias);
            if (target && n) {
                if (!BODY_BY_NORM.has(n)) BODY_BY_NORM.set(n, target);
                if (!target.aliases.some(a => normStr(a) === n)) target.aliases.push(alias);
            }
        });

        bodiesLoadedLabel.textContent = `${BODIES.length} worlds`;
    }

    function matchBody(input) {
        const n = normStr(input);
        if (!n) return null;
        return BODY_BY_NORM.get(n) || null;
    }

    function getHostName(body) {
        if (!body) return '';
        if (body.parent && body.parent !== 'Sun') return body.parent;
        return body.name;
    }

    function evaluateGuess(guessBody, target) {
        const isCorrect = guessBody.name === target.name;
        const guessHost = getHostName(guessBody);
        const targetHost = getHostName(target);
        const sameSystem = !isCorrect && guessHost && targetHost && guessHost === targetHost;
        const deltaAU = Math.abs(Number(target.au || 0) - Number(guessBody.au || 0));
        const sameClass = guessBody.type === target.type;

        let tier = 'far';
        if (isCorrect) tier = 'win';
        else if (sameSystem) tier = 'same_system';
        else if (deltaAU <= 2.5) tier = 'close';
        else if (deltaAU <= 12.0) tier = 'warm';

        let dirArrow = '↔';
        let dirLabel = 'SAME ORBIT';
        if (isCorrect) {
            dirArrow = '🎯';
            dirLabel = 'PINNED';
        } else if (sameSystem) {
            dirArrow = '◎';
            dirLabel = 'SAME SYSTEM';
        } else if (Number(target.au) < Number(guessBody.au)) {
            dirArrow = '←';
            dirLabel = 'INWARD';
        } else if (Number(target.au) > Number(guessBody.au)) {
            dirArrow = '→';
            dirLabel = 'OUTWARD';
        }

        return {
            body: guessBody.name,
            isCorrect,
            sameSystem,
            host: guessHost,
            deltaAU: Number(deltaAU.toFixed(2)),
            dirArrow,
            dirLabel,
            guessType: guessBody.type,
            sameClass,
            tier
        };
    }

    function getOrbStyle(body) {
        if (!body) return 'background: #64748b;';
        const c = body.color || '#94a3b8';
        const ac = body.accentColor || c;
        if (body.id === 'sun') {
            return `background: radial-gradient(circle at 38% 35%, #fff7d6 0%, ${c} 52%, #ea580c 100%); box-shadow: 0 0 10px rgba(245, 158, 11, 0.72);`;
        }
        return `background: radial-gradient(circle at 32% 30%, ${ac} 0%, ${c} 58%, #090d16 100%);`;
    }

    function applyOrbElement(el, body, sizeClass) {
        if (!el) return;
        el.className = `planet-orb ${sizeClass}` + (body && RINGED_IDS.has(body.id) ? ' orb-ringed' : '');
        el.setAttribute('style', getOrbStyle(body));
    }

    function createOrbMarkup(body, sizeClass) {
        const ringClass = body && RINGED_IDS.has(body.id) ? ' orb-ringed' : '';
        return `<span class="planet-orb ${sizeClass}${ringClass}" style="${getOrbStyle(body)}"></span>`;
    }

    // ---- Simulation Integration & Controls ----
    function buildGuessMap() {
        const map = {};
        guesses.forEach(g => {
            map[g.body] = g.tier || (g.isCorrect ? 'win' : 'far');
        });
        return map;
    }

    function syncSimGuessStates() {
        if (!sim) return;
        const map = buildGuessMap();
        const revealed = roundOver && targetBody ? targetBody.name : null;
        sim.setGuessStates(map, revealed);
        updatePlanetDockStates(map);
    }

    function updateHoverPill() {
        if (hoveredBody) {
            simHoverLabel.textContent = `${hoveredBody.name} · ${hoveredBody.type}`;
        } else if (focusedBody) {
            simHoverLabel.textContent = `Tracking ${focusedBody.name} (${focusedBody.zone})`;
        } else {
            simHoverLabel.textContent = roundOver ? 'Clue complete — explore the system' : 'Click any planet or moon to inspect';
        }
    }

    function renderInspector() {
        if (!focusedBody) {
            bodyInspector.classList.remove('visible');
            return;
        }
        const b = focusedBody;
        bodyInspector.classList.add('visible');
        applyOrbElement(inspOrb, b, 'orb-md');
        inspName.textContent = b.name;
        inspType.textContent = b.type;
        inspZone.textContent = b.zone;

        // NO SPOILERS: only show tagline after round ends; otherwise keep control hint
        inspTagline.textContent = roundOver && b.tagline
            ? b.tagline
            : 'Drag to orbit · Scroll to zoom · Double-click to guess';

        // Jump chips: Parent / Sibling moons / Host moons
        inspJumps.innerHTML = '';
        const chips = [];
        if (b.parent && b.parent !== 'Sun') {
            const parentObj = BODY_BY_NAME.get(b.parent);
            if (parentObj) {
                chips.push({ label: `← ${parentObj.name}`, body: parentObj, cls: 'parent-chip' });
                (parentObj.moons || []).forEach(mn => {
                    const mObj = BODY_BY_NAME.get(mn);
                    if (mObj) chips.push({ label: mObj.name, body: mObj, cls: mObj.name === b.name ? 'active' : '' });
                });
            }
        } else if (Array.isArray(b.moons) && b.moons.length) {
            const lbl = document.createElement('span');
            lbl.className = 'insp-jumps-label';
            lbl.textContent = 'Moons:';
            inspJumps.appendChild(lbl);
            b.moons.forEach(mn => {
                const mObj = BODY_BY_NAME.get(mn);
                if (mObj) chips.push({ label: mObj.name, body: mObj, cls: '' });
            });
        }

        if (chips.length) {
            inspJumps.classList.add('visible');
            chips.forEach(ch => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = `jump-chip ${ch.cls}`.trim();
                btn.textContent = ch.label;
                btn.addEventListener('click', () => {
                    Sound.focus();
                    if (sim) sim.focusBody(ch.body.name);
                    else handleFocusChange(ch.body);
                });
                inspJumps.appendChild(btn);
            });
        } else {
            inspJumps.classList.remove('visible');
        }

        const alreadyGuessed = guesses.some(g => g.body === b.name);
        const notMyCoopTurn = mpState.active && mpState.mode === 'coop' && !mpIsMyCoopTurn();
        btnInspGuess.disabled = roundOver || alreadyGuessed || notMyCoopTurn || !targetBody;
        if (alreadyGuessed) {
            inspGuessLabel.textContent = `${b.name} (Guessed)`;
        } else if (roundOver) {
            inspGuessLabel.textContent = 'Round Over';
        } else {
            inspGuessLabel.textContent = `Guess ${b.name}`;
        }
    }

    function handleFocusChange(bodyOrNull) {
        focusedBody = bodyOrNull || null;
        renderInspector();
        updateHoverPill();
        updatePlanetDockFocus();
    }

    function handleQuickGuess(body) {
        if (!body || roundOver || !targetBody) return;
        submitGuessBody(body);
    }

    function renderPlanetDock() {
        planetDock.innerHTML = '';
        DOCK_BODY_IDS.forEach(id => {
            const b = BODY_BY_ID.get(id);
            if (!b) return;
            const chip = document.createElement('button');
            chip.type = 'button';
            chip.className = 'dock-chip';
            chip.dataset.bodyId = b.id;
            chip.dataset.bodyName = b.name;
            chip.innerHTML = `${createOrbMarkup(b, 'orb-xs')}<span>${escapeHtml(b.name)}</span>`;
            chip.addEventListener('click', () => {
                Sound.focus();
                if (sim) {
                    sim.focusBody(b.name);
                } else {
                    handleFocusChange(b);
                }
            });
            planetDock.appendChild(chip);
        });
        updatePlanetDockFocus();
        updatePlanetDockStates(buildGuessMap());
    }

    function updatePlanetDockFocus() {
        const activeHost = focusedBody ? getHostName(focusedBody) : null;
        planetDock.querySelectorAll('.dock-chip').forEach(chip => {
            const name = chip.dataset.bodyName;
            chip.classList.toggle('focused', Boolean(focusedBody && (name === focusedBody.name || name === activeHost)));
        });
    }

    function updatePlanetDockStates(guessMap) {
        const revealedName = roundOver && targetBody ? targetBody.name : null;
        const hostBest = {};
        const rank = { win: 5, same_system: 4, close: 3, warm: 2, far: 1 };
        Object.entries(guessMap || {}).forEach(([name, tier]) => {
            const b = BODY_BY_NAME.get(name);
            if (!b) return;
            const h = getHostName(b);
            if (!hostBest[h] || (rank[tier] || 0) > (rank[hostBest[h]] || 0)) {
                hostBest[h] = tier;
            }
        });
        if (revealedName) {
            const rb = BODY_BY_NAME.get(revealedName);
            if (rb) hostBest[getHostName(rb)] = 'win';
        }

        planetDock.querySelectorAll('.dock-chip').forEach(chip => {
            chip.classList.remove('state-win', 'state-same_system', 'state-close', 'state-warm', 'state-far');
            const name = chip.dataset.bodyName;
            const tier = (guessMap && guessMap[name]) || (revealedName === name ? 'win' : null) || hostBest[name];
            if (tier) chip.classList.add(`state-${tier}`);
        });
    }

    function initSimulation() {
        if (!window.SolarTriviaSim || typeof window.SolarTriviaSim.create !== 'function' || !simContainer) {
            simOfflineFallback.classList.add('visible');
            return;
        }
        try {
            sim = window.SolarTriviaSim.create(simContainer, {
                bodies: BODIES,
                onHover: (bodyOrNull) => {
                    hoveredBody = bodyOrNull || null;
                    updateHoverPill();
                },
                onFocusChange: (bodyOrNull) => {
                    handleFocusChange(bodyOrNull);
                },
                onQuickGuess: (body) => {
                    handleQuickGuess(body);
                }
            });
            sim.setShowOrbits(showOrbits);
            sim.setShowLabels(showLabels);
            sim.setShowHabitableZone(showHabitable);
            sim.setAutoOrbit(autoRotateCamera);
            if (btnSimRotate) btnSimRotate.classList.toggle('active', autoRotateCamera);
            if (currentTimeScale === 'realtime' && typeof sim.setRealtime === 'function') {
                sim.setRealtime(true, { instant: true });
            } else {
                sim.setTimeScale(currentTimeScale);
            }
            updateViewportOffset();
            simOfflineFallback.classList.remove('visible');
        } catch (err) {
            sim = null;
            simOfflineFallback.classList.add('visible');
        }
    }

    function updateViewportOffset() {
        if (!sim || typeof sim.setViewportOffset !== 'function') return;
        if (!isPanelHidden && window.innerWidth > 960 && triviaPanel) {
            const rect = triviaPanel.getBoundingClientRect();
            const offsetPx = rect.width > 0 ? Math.round((rect.width + 14) / 2) : 200;
            sim.setViewportOffset(offsetPx);
        } else {
            sim.setViewportOffset(0);
        }
    }

    function toggleCluePanel() {
        isPanelHidden = !isPanelHidden;
        triviaPanel.classList.toggle('panel-hidden', isPanelHidden);
        document.body.classList.toggle('panel-hidden', isPanelHidden);
        btnSimExpand.classList.toggle('active', isPanelHidden);
        const icon = btnSimExpand.querySelector('i');
        const label = btnSimExpand.querySelector('.btn-text-opt');
        if (icon) icon.className = isPanelHidden ? 'fa-solid fa-eye' : 'fa-solid fa-eye-slash';
        if (label) label.textContent = isPanelHidden ? 'Show Clue' : 'Hide Clue';
        btnSimExpand.title = isPanelHidden ? 'Show Clue Drawer (Esc)' : 'Hide Clue Drawer';
        updateViewportOffset();
    }

    // ---- Stats & Persistence ----
    function nonNegInt(val) {
        const n = Number(val);
        return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
    }

    function loadStats() {
        try {
            const raw = JSON.parse(localStorage.getItem(STATS_KEY));
            if (raw && typeof raw === 'object') {
                const rawDaily = (raw.daily && typeof raw.daily === 'object') ? {
                    date: typeof raw.daily.date === 'string' ? raw.daily.date : '',
                    index: nonNegInt(raw.daily.index),
                    results: Array.isArray(raw.daily.results) ? raw.daily.results : [],
                    currentGuesses: Array.isArray(raw.daily.currentGuesses) ? raw.daily.currentGuesses : [],
                    hintUsed: Boolean(raw.daily.hintUsed),
                    completed: Boolean(raw.daily.completed)
                } : null;
                stats = {
                    played: nonNegInt(raw.played),
                    solved: nonNegInt(raw.solved),
                    currentStreak: nonNegInt(raw.currentStreak),
                    bestStreak: nonNegInt(raw.bestStreak),
                    distribution: Array.isArray(raw.distribution) && raw.distribution.length === 4
                        ? raw.distribution.map(nonNegInt)
                        : [0, 0, 0, 0],
                    daily: rawDaily
                };
            }
            const storedBest = parseInt(localStorage.getItem(STREAK_KEY) || '0', 10);
            if (Number.isFinite(storedBest) && storedBest >= 0) {
                stats.bestStreak = Math.max(stats.bestStreak, storedBest);
            }
        } catch (e) {}
    }

    function saveStats() {
        if (isMpActive()) return;
        try {
            localStorage.setItem(STATS_KEY, JSON.stringify(stats));
            localStorage.setItem(STREAK_KEY, String(stats.bestStreak));
        } catch (e) {}
        updateHud();
    }

    function updateHud() {
        hudStreakEl.textContent = String(stats.currentStreak);
        hudBestEl.textContent = String(stats.bestStreak);
    }

    function recordClueOutcome(won, guessesUsed) {
        if (isMpActive()) return;
        stats.played++;
        if (won) {
            stats.solved++;
            stats.currentStreak++;
            stats.bestStreak = Math.max(stats.bestStreak, stats.currentStreak);
            const idx = Math.min(Math.max(guessesUsed - 1, 0), 3);
            stats.distribution[idx]++;
        } else {
            stats.currentStreak = 0;
        }
        saveStats();
    }

    // ---- Daily 5 & Endless Selection ----
    function buildDailyClues(dateStr) {
        const rng = mulberry32(hashSeed('solartrivia-' + dateStr));
        const shuffled = shuffleSeeded(CLUES, rng);
        const picks = [];
        const usedBodies = new Set();
        const desiredCats = ['planets', 'moons_dwarfs', 'extremes', 'missions'];
        for (const cat of desiredCats) {
            const match = shuffled.find(item => item.category === cat && !usedBodies.has(item.body) && BODY_BY_NAME.has(item.body));
            if (match) {
                picks.push(match);
                usedBodies.add(match.body);
            }
        }
        for (const item of shuffled) {
            if (picks.length >= DAILY_COUNT) break;
            if (!usedBodies.has(item.body) && BODY_BY_NAME.has(item.body)) {
                picks.push(item);
                usedBodies.add(item.body);
            }
        }
        return picks;
    }

    function ensureDailyState() {
        const today = getLocalDateStr();
        currentDailyDate = today;
        dailyClues = buildDailyClues(today);
        if (!stats.daily || stats.daily.date !== today || !Array.isArray(stats.daily.results) || !Array.isArray(stats.daily.currentGuesses)) {
            stats.daily = {
                date: today,
                index: 0,
                results: [],
                currentGuesses: [],
                hintUsed: false,
                completed: false
            };
            saveStats();
        }
        dailyIndex = Math.min(nonNegInt(stats.daily.index), Math.max(0, dailyClues.length - 1));
    }

    function syncDailyProgressState() {
        if (isMpActive() || currentMode !== 'daily' || !stats.daily) return;
        stats.daily.index = dailyIndex;
        stats.daily.currentGuesses = guesses.slice();
        stats.daily.hintUsed = hintUsed;
        saveStats();
    }

    function buildEndlessPool(filterCat) {
        const pool = CLUES.filter(item => {
            if (!BODY_BY_NAME.has(item.body)) return false;
            if (filterCat === 'all') return true;
            return item.category === filterCat;
        });
        const unused = pool.filter(item => !usedEndlessIds.has(item.id));
        if (!unused.length) {
            usedEndlessIds.clear();
            return shuffleSeeded(pool, Math.random);
        }
        return shuffleSeeded(unused, Math.random);
    }

    function getNextEndlessClue() {
        if (!endlessQueue.length) {
            endlessQueue = buildEndlessPool(currentCategory);
        }
        const clue = endlessQueue.shift();
        if (clue) usedEndlessIds.add(clue.id);
        return clue;
    }

    function categoryLabel(cat) {
        if (cat === 'planets') return '8 Planets';
        if (cat === 'moons_dwarfs') return 'Moons & Dwarfs';
        if (cat === 'extremes') return 'Extremes';
        if (cat === 'missions') return 'Missions';
        return 'Solar Trivia';
    }

    // ---- Rendering Clue, History, Pips & Reveal ----
    function renderDailyPips() {
        dailyPipsEl.innerHTML = '';
        if (mpState.active) {
            const total = mpState.clues.length || MP_CLUE_COUNT;
            for (let i = 0; i < total; i++) {
                const pip = document.createElement('div');
                pip.className = 'daily-pip';
                const res = mpState.results[i];
                if (res) {
                    pip.classList.add(res.won ? 'won' : 'lost');
                    pip.textContent = res.won ? String(res.guessesCount) : '✕';
                } else if (i === mpState.clueIndex) {
                    pip.classList.add('current');
                    pip.textContent = String(i + 1);
                } else {
                    pip.textContent = String(i + 1);
                }
                dailyPipsEl.appendChild(pip);
            }
            return;
        }
        for (let i = 0; i < DAILY_COUNT; i++) {
            const pip = document.createElement('div');
            pip.className = 'daily-pip';
            const res = stats.daily && stats.daily.results[i];
            if (res) {
                pip.classList.add(res.won ? 'won' : 'lost');
                pip.textContent = res.won ? String(res.guessesCount) : '✕';
            } else if (i === dailyIndex && !(stats.daily && stats.daily.completed)) {
                pip.classList.add('current');
                pip.textContent = String(i + 1);
            } else {
                pip.textContent = String(i + 1);
            }
            dailyPipsEl.appendChild(pip);
        }
    }

    function updateDailyCountdown() {
        const now = new Date();
        const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
        const diff = Math.max(0, tomorrow - now);
        const hrs = String(Math.floor(diff / 3600000)).padStart(2, '0');
        const mins = String(Math.floor((diff % 3600000) / 60000)).padStart(2, '0');
        const secs = String(Math.floor((diff % 60000) / 1000)).padStart(2, '0');
        dailyCountdownEl.textContent = `${hrs}:${mins}:${secs}`;
    }

    function renderAttemptPips() {
        attemptPipsEl.innerHTML = '';
        for (let i = 0; i < MAX_GUESSES; i++) {
            const dot = document.createElement('span');
            dot.className = 'attempt-dot';
            const g = guesses[i];
            if (g) dot.classList.add(g.isCorrect ? 'used-win' : 'used-wrong');
            attemptPipsEl.appendChild(dot);
        }
    }

    function renderGuessHistory() {
        guessHistoryEl.innerHTML = '';
        guesses.forEach(g => {
            const bObj = BODY_BY_NAME.get(g.body);
            const meta = HEAT_META[g.tier] || HEAT_META.far;

            let radarText = '';
            if (g.isCorrect) {
                radarText = '🎯 PINNED · 0.00 AU';
            } else if (g.sameSystem) {
                radarText = `◎ SAME SYSTEM · Host: ${g.host}`;
            } else {
                radarText = `${g.dirArrow} ${g.dirLabel} · Δ ${Number(g.deltaAU || 0).toFixed(2)} AU`;
            }

            const classText = g.guessType || (bObj ? bObj.type : 'World');
            const row = document.createElement('div');
            row.className = `guess-item heat-${meta.tier}`;
            row.title = `Click to fly to ${g.body}`;
            row.innerHTML = `
                <div class="guess-row-top">
                    <div class="guess-body-wrap">
                        ${createOrbMarkup(bObj, 'orb-sm')}
                        <span class="guess-name">${escapeHtml(g.body)}</span>
                    </div>
                    <span class="heat-pill ${meta.tier}">${meta.label}</span>
                </div>
                <div class="guess-row-bottom">
                    <span class="radar-badge">${escapeHtml(radarText)}</span>
                    <span class="class-badge${g.sameClass ? ' match' : ''}">
                        <i class="fa-solid ${g.sameClass ? 'fa-circle-check' : 'fa-circle-minus'}"></i>
                        ${escapeHtml(classText)}
                    </span>
                </div>
            `;
            row.addEventListener('click', () => {
                if (bObj && sim) {
                    Sound.focus();
                    sim.focusBody(bObj.name);
                }
            });
            guessHistoryEl.appendChild(row);
        });
    }

    function showRevealCard(won) {
        if (!targetBody || !currentClue) return;
        revealCard.classList.add('visible');
        revealCard.classList.toggle('missed', !won);

        applyOrbElement(revealOrb, targetBody, 'orb-lg');
        revealStatus.textContent = won
            ? `DISCOVERED IN ${guesses.length}/${MAX_GUESSES}`
            : 'SIGNAL LOST · TARGET REVEALED';
        revealBodyName.textContent = targetBody.name;
        const parentNote = targetBody.parent && targetBody.parent !== 'Sun' ? ` · Orbits ${targetBody.parent}` : '';
        revealMeta.textContent = `${targetBody.type} · ${targetBody.zone}${parentNote}`;

        const t = targetBody.telemetry || {};
        const statsEntries = [
            ['Diameter', t.diameter || '—'],
            ['Distance', t.distance || `${targetBody.au} AU`],
            ['Day', t.dayLength || '—'],
            ['Year', t.yearLength || '—'],
            ['Temp', t.temp || '—'],
            ['Moons', t.moonsCount != null ? String(t.moonsCount) : '—']
        ];
        revealTelemetry.innerHTML = statsEntries.map(([label, val]) => `
            <div class="telemetry-cell">
                <span class="telemetry-label">${escapeHtml(label)}</span>
                <span class="telemetry-value">${escapeHtml(val)}</span>
            </div>
        `).join('');

        revealFact.textContent = currentClue.fact || targetBody.tagline || '';

        if (mpState.active) {
            btnDailySummary.style.display = 'none';
            const isLast = mpState.clueIndex >= mpState.clues.length - 1;
            if (isLast) {
                if (mpState.mode === 'coop') {
                    btnNextClue.style.display = 'inline-flex';
                    btnNextClue.disabled = false;
                    btnNextLabel.textContent = 'View Team Result';
                } else {
                    btnNextClue.style.display = 'inline-flex';
                    btnNextClue.disabled = true;
                    btnNextLabel.textContent = 'Waiting for others…';
                }
            } else {
                btnNextClue.style.display = 'inline-flex';
                btnNextClue.disabled = false;
                btnNextLabel.textContent = `Next Clue (${mpState.clueIndex + 2}/${mpState.clues.length})`;
            }
        } else if (currentMode === 'daily') {
            btnNextClue.disabled = false;
            const isLast = dailyIndex >= dailyClues.length - 1 || (stats.daily && stats.daily.completed);
            if (isLast) {
                btnNextClue.style.display = 'none';
                btnDailySummary.style.display = 'inline-flex';
            } else {
                btnNextClue.style.display = 'inline-flex';
                btnNextLabel.textContent = `Next Clue (${dailyIndex + 2}/${DAILY_COUNT})`;
                btnDailySummary.style.display = 'none';
            }
        } else {
            btnNextClue.disabled = false;
            btnNextClue.style.display = 'inline-flex';
            btnNextLabel.textContent = 'Next Clue';
            btnDailySummary.style.display = 'none';
        }
    }

    function loadClue(clue, restoredGuesses = [], restoredHint = false) {
        currentClue = clue;
        targetBody = clue ? BODY_BY_NAME.get(clue.body) || matchBody(clue.body) : null;
        guesses = Array.isArray(restoredGuesses) ? restoredGuesses.slice() : [];
        hintUsed = Boolean(restoredHint);
        roundOver = false;

        if (!clue || !targetBody) {
            clueTextEl.textContent = 'No matching celestial body found for this clue.';
            return;
        }

        clueCategoryBadge.textContent = categoryLabel(clue.category);
        clueStatBadge.textContent = clue.statBadge || 'SPACE FACT';
        clueTextEl.textContent = clue.clue;

        if (hintUsed) {
            btnHint.disabled = true;
            hintInlineText.textContent = `${targetBody.zone} · ${targetBody.type} · Starts with "${targetBody.name[0]}"`;
        } else {
            btnHint.disabled = false;
            hintInlineText.textContent = '';
        }

        bodyInput.value = '';
        suggestionsEl.style.display = 'none';
        revealCard.classList.remove('visible', 'missed');

        const alreadyWon = guesses.some(g => g.isCorrect);
        const alreadyLost = !alreadyWon && guesses.length >= MAX_GUESSES;
        if (alreadyWon || alreadyLost) {
            roundOver = true;
            bodyInput.disabled = true;
            btnGuess.disabled = true;
            btnHint.disabled = true;
            showRevealCard(alreadyWon);
            if (sim) sim.focusBody(targetBody.name);
        } else {
            bodyInput.disabled = false;
            btnGuess.disabled = false;
            if (sim) sim.resetView();
            if (mpState.active) {
                if (mpState.mode === 'coop') {
                    mpSyncCoopTurnUI();
                } else {
                    toastEl.textContent = `Clue ${mpState.clueIndex + 1} of ${mpState.clues.length} — Explore the system or search!`;
                }
            } else {
                toastEl.textContent = currentMode === 'daily'
                    ? `Daily Clue ${dailyIndex + 1} of ${DAILY_COUNT} — Inspect the 3D system or search!`
                    : 'Explore the 3D solar system and identify this world!';
            }
        }

        renderAttemptPips();
        renderGuessHistory();
        renderDailyPips();
        renderInspector();
        syncSimGuessStates();
        updateHoverPill();
    }

    // ---- Guess Submission ----
    function submitGuessBody(bodyObj, fromRemote = false) {
        if (roundOver || !targetBody || !bodyObj) return;

        if (mpState.active && mpState.mode === 'coop' && !fromRemote && !mpIsMyCoopTurn()) {
            const cur = mpGetCoopTurnPlayer();
            toastEl.textContent = `Wait for ${cur ? cur.name : 'teammate'}'s turn!`;
            return;
        }

        if (guesses.some(g => g.body === bodyObj.name)) {
            if (!fromRemote) {
                toastEl.textContent = `${bodyObj.name} was already guessed!`;
                bodyInput.classList.remove('shake');
                void bodyInput.offsetWidth;
                bodyInput.classList.add('shake');
            }
            return;
        }

        if (mpState.active && mpState.mode === 'coop' && !fromRemote) {
            CGMP.send('coop_guess', {
                fromId: mpState.localId,
                clueIndex: mpState.clueIndex,
                bodyName: bodyObj.name
            });
        }

        const evalResult = evaluateGuess(bodyObj, targetBody);
        const heat = HEAT_META[evalResult.tier] || HEAT_META.far;
        guesses.push(evalResult);

        bodyInput.value = '';
        suggestionsEl.style.display = 'none';

        if (mpState.active && mpState.mode === 'coop') {
            mpState.coopTurn++;
        }

        if (evalResult.isCorrect) {
            roundOver = true;
            bodyInput.disabled = true;
            btnGuess.disabled = true;
            btnHint.disabled = true;
            Sound.win();
            toastEl.textContent = `Signal locked! ${targetBody.name} discovered!`;
            if (sim) {
                sim.focusBody(targetBody.name);
                sim.pulseBody(targetBody.name, '#10b981');
            }
            finishClue(true);
        } else if (guesses.length >= MAX_GUESSES) {
            roundOver = true;
            bodyInput.disabled = true;
            btnGuess.disabled = true;
            btnHint.disabled = true;
            Sound.lose();
            toastEl.textContent = `Signal lost — it was ${targetBody.name}.`;
            if (sim) {
                sim.focusBody(targetBody.name);
                sim.pulseBody(targetBody.name, '#ef4444');
            }
            finishClue(false);
        } else {
            Sound.guess(evalResult.tier);
            const remaining = MAX_GUESSES - guesses.length;
            if (evalResult.sameSystem) {
                toastEl.textContent = `${bodyObj.name}: Same system as target! Check ${evalResult.host}'s worlds (${remaining} left)`;
            } else {
                toastEl.textContent = `${bodyObj.name}: ${evalResult.dirArrow} ${evalResult.dirLabel} · Δ ${evalResult.deltaAU.toFixed(2)} AU (${remaining} ${remaining === 1 ? 'try' : 'tries'} left)`;
            }
            if (sim) {
                sim.focusBody(bodyObj.name);
                sim.pulseBody(bodyObj.name, heat.color);
            }
            if (mpState.active) {
                if (mpState.mode === 'coop') {
                    mpSyncCoopTurnUI();
                } else {
                    const me = mpFindPlayer(mpState.localId);
                    if (me) {
                        CGMP.send('progress', {
                            fromId: mpState.localId,
                            clueIndex: mpState.clueIndex,
                            solvedCount: me.solvedCount,
                            score: me.score,
                            done: false
                        });
                    }
                }
                mpUpdateStandings();
            } else if (currentMode === 'daily') {
                syncDailyProgressState();
            }
        }

        renderAttemptPips();
        renderGuessHistory();
        renderInspector();
        syncSimGuessStates();
        updateHoverPill();
    }

    function finishClue(won) {
        if (mpState.active) {
            const pts = won ? Math.max(20, 120 - guesses.length * 20 - (hintUsed ? 10 : 0)) : 0;
            mpState.results[mpState.clueIndex] = {
                id: currentClue.id,
                body: targetBody.name,
                won,
                guessesCount: guesses.length,
                pts
            };
            renderDailyPips();
            showRevealCard(won);

            if (mpState.mode === 'versus') {
                const me = mpFindPlayer(mpState.localId);
                const solvedCount = mpState.results.filter(r => r && r.won).length;
                const totalPts = mpState.results.reduce((s, r) => s + (r ? r.pts : 0), 0);
                const isDone = mpState.clueIndex >= mpState.clues.length - 1;
                if (me) {
                    me.clueIndex = mpState.clueIndex;
                    me.solvedCount = solvedCount;
                    me.score = totalPts;
                    me.done = isDone;
                }
                CGMP.send('progress', {
                    fromId: mpState.localId,
                    clueIndex: mpState.clueIndex,
                    solvedCount,
                    score: totalPts,
                    done: isDone
                });
                mpUpdateStandings();
                if (isDone) mpCheckVersusEnd(true);
            } else {
                mpUpdateStandings();
                if (mpState.clueIndex >= mpState.clues.length - 1) {
                    if (mpState.endTimer) clearTimeout(mpState.endTimer);
                    mpState.endTimer = setTimeout(() => mpFinishCoop(), 1600);
                }
            }
            return;
        }

        recordClueOutcome(won, guesses.length);

        if (currentMode === 'daily' && stats.daily) {
            stats.daily.results[dailyIndex] = {
                id: currentClue.id,
                body: targetBody.name,
                won,
                guessesCount: guesses.length,
                hintUsed,
                guesses: guesses.slice()
            };
            stats.daily.currentGuesses = guesses.slice();
            stats.daily.hintUsed = hintUsed;
            if (stats.daily.results.filter(Boolean).length >= DAILY_COUNT) {
                stats.daily.completed = true;
            }
            saveStats();
            renderDailyPips();
        }

        showRevealCard(won);
    }

    // ---- Autocomplete ----
    function findAutocompleteMatches(rawQuery) {
        const q = normStr(rawQuery);
        if (!q) return [];
        const starts = [];
        const contains = [];

        BODIES.forEach(b => {
            const nName = normStr(b.name);
            const matchedAlias = (b.aliases || []).find(al => normStr(al).startsWith(q)) ||
                (b.aliases || []).find(al => normStr(al).includes(q)) || '';
            if (nName.startsWith(q)) {
                starts.push({ body: b, viaAlias: '' });
            } else if (matchedAlias && normStr(matchedAlias).startsWith(q)) {
                starts.push({ body: b, viaAlias: matchedAlias });
            } else if (nName.includes(q) || matchedAlias) {
                contains.push({ body: b, viaAlias: matchedAlias });
            }
        });

        return starts.concat(contains).slice(0, 8);
    }

    function renderSuggestions() {
        const val = bodyInput.value;
        currentMatches = findAutocompleteMatches(val);
        suggestionsEl.innerHTML = '';
        suggestionActiveIndex = currentMatches.length ? 0 : -1;

        if (!currentMatches.length || roundOver) {
            suggestionsEl.style.display = 'none';
            return;
        }

        currentMatches.forEach((item, idx) => {
            const b = item.body;
            const row = document.createElement('div');
            row.className = 'suggestion-item' + (idx === suggestionActiveIndex ? ' active' : '');

            const info = document.createElement('div');
            info.className = 'suggestion-info';
            const orb = document.createElement('span');
            applyOrbElement(orb, b, 'orb-sm');
            info.appendChild(orb);

            const nameSpan = document.createElement('span');
            nameSpan.textContent = b.name;
            info.appendChild(nameSpan);

            if (item.viaAlias) {
                const aliasSpan = document.createElement('span');
                aliasSpan.className = 'alias-tag';
                aliasSpan.textContent = `(${item.viaAlias})`;
                info.appendChild(aliasSpan);
            }
            row.appendChild(info);

            const hint = document.createElement('span');
            hint.className = 'tab-hint';
            hint.textContent = idx === 0 ? 'Enter' : b.type;
            row.appendChild(hint);

            row.addEventListener('mousedown', (e) => {
                e.preventDefault();
                submitGuessBody(b);
            });
            suggestionsEl.appendChild(row);
        });
        suggestionsEl.style.display = 'block';
    }

    function updateSuggestionHighlight() {
        const items = suggestionsEl.querySelectorAll('.suggestion-item');
        items.forEach((el, idx) => el.classList.toggle('active', idx === suggestionActiveIndex));
    }

    function handleSubmitFromInput() {
        if (roundOver) return;
        const exact = matchBody(bodyInput.value);
        if (exact) {
            submitGuessBody(exact);
            return;
        }
        if (currentMatches.length && suggestionActiveIndex >= 0 && currentMatches[suggestionActiveIndex]) {
            submitGuessBody(currentMatches[suggestionActiveIndex].body);
            return;
        }
        toastEl.textContent = 'World not recognized — pick a suggestion or click one in 3D.';
        bodyInput.classList.remove('shake');
        void bodyInput.offsetWidth;
        bodyInput.classList.add('shake');
    }

    // ---- Modals & Share ----
    function buildDailyShareText() {
        if (!stats.daily) return '';
        const solvedCount = stats.daily.results.filter(r => r && r.won).length;
        const lines = [`🪐 Solar Trivia · ${stats.daily.date} · ${solvedCount}/${DAILY_COUNT} (🔥${stats.currentStreak})`];
        stats.daily.results.forEach((r, idx) => {
            if (!r) return;
            const squares = (r.guesses || []).map(g => {
                const meta = HEAT_META[g.tier] || (g.isCorrect ? HEAT_META.win : HEAT_META.far);
                return meta.emoji;
            }).join('');
            const hintTag = r.hintUsed ? ' 💡' : '';
            lines.push(`${idx + 1}. ${squares} (${r.won ? r.guessesCount : 'X'}/${MAX_GUESSES})${hintTag}`);
        });
        return lines.join('\n');
    }

    function openDailySummary() {
        if (!stats.daily) return;
        const results = stats.daily.results;
        const solvedCount = results.filter(r => r && r.won).length;
        summaryTitle.textContent = `Daily 5 · ${stats.daily.date}`;
        sumScore.textContent = `${solvedCount}/${DAILY_COUNT}`;
        sumStreak.textContent = String(stats.currentStreak);
        sumBest.textContent = String(stats.bestStreak);

        summaryGrid.innerHTML = '';
        results.forEach((r, idx) => {
            if (!r) return;
            const squares = (r.guesses || []).map(g => {
                const meta = HEAT_META[g.tier] || (g.isCorrect ? HEAT_META.win : HEAT_META.far);
                return meta.emoji;
            }).join('');
            const row = document.createElement('div');
            row.className = 'summary-row';
            row.innerHTML = `<span class="summary-body">${idx + 1}. ${escapeHtml(r.body)}</span><span class="summary-pips">${squares} ${r.won ? r.guessesCount : 'X'}/${MAX_GUESSES}${r.hintUsed ? ' 💡' : ''}</span>`;
            summaryGrid.appendChild(row);
        });
        summaryModal.classList.add('active');
    }

    function openStatsModal() {
        statPlayed.textContent = String(stats.played);
        const rate = stats.played ? Math.round((stats.solved / stats.played) * 100) : 0;
        statWinrate.textContent = `${rate}%`;
        statStreak.textContent = String(stats.currentStreak);
        statBest.textContent = String(stats.bestStreak);

        const maxVal = Math.max(1, ...stats.distribution);
        guessDistribution.innerHTML = '';
        stats.distribution.forEach((count, i) => {
            const pct = Math.max(10, Math.round((count / maxVal) * 100));
            const row = document.createElement('div');
            row.className = 'dist-row';
            row.innerHTML = `<span class="dist-label">${i + 1}</span><div class="dist-bar${count > 0 ? ' highlight' : ''}" style="width:${pct}%">${count}</div>`;
            guessDistribution.appendChild(row);
        });
        statsModal.classList.add('active');
    }

    // ---- Mode Switching ----
    function switchMode(mode) {
        if (mpState.active) {
            toastEl.textContent = 'Leave multiplayer match to switch solo modes.';
            return;
        }
        if (mode === currentMode) return;
        currentMode = mode;
        btnModeDaily.classList.toggle('active', mode === 'daily');
        btnModeEndless.classList.toggle('active', mode === 'endless');

        if (mode === 'daily') {
            dailyProgressBar.style.display = 'flex';
            categoryBar.classList.remove('visible');
            ensureDailyState();
            const d = stats.daily;
            if (d.completed) {
                dailyIndex = DAILY_COUNT - 1;
                const lastRes = d.results[dailyIndex];
                const restored = d.currentGuesses && d.currentGuesses.length ? d.currentGuesses : (lastRes && lastRes.guesses) || [];
                loadClue(dailyClues[dailyIndex], restored, d.hintUsed);
                openDailySummary();
            } else {
                if (d.results.length > (d.index || 0)) {
                    d.index = d.results.length;
                    d.currentGuesses = [];
                    d.hintUsed = false;
                    saveStats();
                }
                dailyIndex = Math.min(d.index || 0, DAILY_COUNT - 1);
                loadClue(dailyClues[dailyIndex], d.currentGuesses || [], d.hintUsed);
            }
        } else {
            dailyProgressBar.style.display = 'none';
            categoryBar.classList.add('visible');
            const next = getNextEndlessClue();
            loadClue(next);
        }
    }

    function switchEndlessCategory(cat) {
        if (mpState.active) {
            toastEl.textContent = 'Leave multiplayer match to change category.';
            return;
        }
        if (cat === currentCategory && currentMode === 'endless') return;
        currentCategory = cat;
        categoryBar.querySelectorAll('.cat-chip').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.cat === cat);
        });
        endlessQueue = [];
        if (currentMode !== 'endless') {
            switchMode('endless');
        } else {
            const next = getNextEndlessClue();
            loadClue(next);
        }
    }

    // ---- Events ----
    function bindEvents() {
        btnModeDaily.addEventListener('click', () => switchMode('daily'));
        btnModeEndless.addEventListener('click', () => switchMode('endless'));

        categoryBar.querySelectorAll('.cat-chip').forEach(btn => {
            btn.addEventListener('click', () => switchEndlessCategory(btn.dataset.cat));
        });

        btnHint.addEventListener('click', () => {
            if (roundOver || hintUsed || !targetBody) return;
            hintUsed = true;
            btnHint.disabled = true;
            hintInlineText.textContent = `${targetBody.zone} · ${targetBody.type} · Starts with "${targetBody.name[0]}"`;
            Sound.hint();
            if (mpState.active && mpState.mode === 'coop') {
                CGMP.send('coop_hint', { fromId: mpState.localId, clueIndex: mpState.clueIndex });
            } else if (!isMpActive() && currentMode === 'daily') {
                syncDailyProgressState();
            }
        });

        btnSound.addEventListener('click', () => {
            soundOn = !soundOn;
            btnSound.classList.toggle('active', soundOn);
            const icon = btnSound.querySelector('i');
            if (icon) icon.className = soundOn ? 'fa-solid fa-volume-high' : 'fa-solid fa-volume-xmark';
            syncMasterGain();
        });

        // Simulation toolbar controls
        btnSimReset.addEventListener('click', () => {
            Sound.focus();
            if (sim) sim.resetView();
            else handleFocusChange(null);
        });

        btnSimTopdown.addEventListener('click', () => {
            Sound.focus();
            if (sim) sim.setTopDownView();
            else handleFocusChange(null);
        });

        if (btnSimRotate) {
            btnSimRotate.classList.toggle('active', autoRotateCamera);
            btnSimRotate.addEventListener('click', () => {
                autoRotateCamera = !autoRotateCamera;
                btnSimRotate.classList.toggle('active', autoRotateCamera);
                if (sim) sim.setAutoOrbit(autoRotateCamera);
            });
        }

        btnSimOrbits.addEventListener('click', () => {
            showOrbits = !showOrbits;
            btnSimOrbits.classList.toggle('active', showOrbits);
            if (sim) sim.setShowOrbits(showOrbits);
        });

        btnSimLabels.addEventListener('click', () => {
            showLabels = !showLabels;
            btnSimLabels.classList.toggle('active', showLabels);
            if (sim) sim.setShowLabels(showLabels);
        });

        btnSimHabitable.addEventListener('click', () => {
            showHabitable = !showHabitable;
            btnSimHabitable.classList.toggle('active', showHabitable);
            if (sim) sim.setShowHabitableZone(showHabitable);
        });

        btnSimExpand.addEventListener('click', toggleCluePanel);
        window.addEventListener('resize', updateViewportOffset);

        // Inspector controls
        btnInspClose.addEventListener('click', () => {
            if (sim) sim.resetView();
            else handleFocusChange(null);
        });
        btnInspOverview.addEventListener('click', () => {
            Sound.focus();
            if (sim) sim.resetView();
            else handleFocusChange(null);
        });
        btnInspGuess.addEventListener('click', () => {
            if (focusedBody) submitGuessBody(focusedBody);
        });

        // Time Warp buttons
        timeWarpBar.querySelectorAll('.warp-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const raw = btn.dataset.speed;
                if (raw === 'realtime') {
                    currentTimeScale = 'realtime';
                    timeWarpBar.querySelectorAll('.warp-btn').forEach(b => b.classList.toggle('active', b === btn));
                    if (sim && typeof sim.setRealtime === 'function') sim.setRealtime(true);
                    return;
                }
                const spd = parseFloat(raw);
                if (!Number.isFinite(spd)) return;
                currentTimeScale = spd;
                timeWarpBar.querySelectorAll('.warp-btn').forEach(b => b.classList.toggle('active', b === btn));
                if (sim) sim.setTimeScale(spd);
            });
        });

        // Global Escape to close open modals or restore hidden clue drawer
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            if (e.key === 'Escape') {
                const anyModal = summaryModal.classList.contains('active')
                    || statsModal.classList.contains('active')
                    || helpModal.classList.contains('active');
                if (anyModal) {
                    summaryModal.classList.remove('active');
                    statsModal.classList.remove('active');
                    helpModal.classList.remove('active');
                } else if (isPanelHidden) {
                    toggleCluePanel();
                }
            }
        });

        // Search input autocomplete & keyboard nav
        bodyInput.addEventListener('input', renderSuggestions);
        bodyInput.addEventListener('focus', () => {
            if (bodyInput.value.trim()) renderSuggestions();
        });
        bodyInput.addEventListener('blur', () => {
            setTimeout(() => { suggestionsEl.style.display = 'none'; }, 140);
        });
        bodyInput.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowDown') {
                if (!currentMatches.length) return;
                e.preventDefault();
                suggestionActiveIndex = (suggestionActiveIndex + 1) % currentMatches.length;
                updateSuggestionHighlight();
            } else if (e.key === 'ArrowUp') {
                if (!currentMatches.length) return;
                e.preventDefault();
                suggestionActiveIndex = (suggestionActiveIndex - 1 + currentMatches.length) % currentMatches.length;
                updateSuggestionHighlight();
            } else if (e.key === 'Tab' && currentMatches.length) {
                e.preventDefault();
                const pick = currentMatches[Math.max(0, suggestionActiveIndex)];
                if (pick) {
                    bodyInput.value = pick.body.name;
                    suggestionsEl.style.display = 'none';
                }
            } else if (e.key === 'Enter') {
                e.preventDefault();
                handleSubmitFromInput();
            } else if (e.key === 'Escape') {
                suggestionsEl.style.display = 'none';
            }
        });

        btnGuess.addEventListener('click', handleSubmitFromInput);

        btnNextClue.addEventListener('click', () => {
            if (mpState.active) {
                if (mpState.mode === 'coop') {
                    if (mpState.clueIndex + 1 < mpState.clues.length) {
                        const nextIdx = mpState.clueIndex + 1;
                        CGMP.send('coop_next', { fromId: mpState.localId, nextIndex: nextIdx });
                        mpState.clueIndex = nextIdx;
                        loadClue(mpState.clues[mpState.clueIndex]);
                        mpUpdateStandings();
                    } else {
                        CGMP.send('coop_finish', { fromId: mpState.localId });
                        mpFinishCoop();
                    }
                } else {
                    if (mpState.clueIndex + 1 < mpState.clues.length) {
                        mpState.clueIndex++;
                        loadClue(mpState.clues[mpState.clueIndex]);
                        mpUpdateStandings();
                    }
                }
                return;
            }
            if (currentMode === 'daily') {
                if (dailyIndex + 1 < dailyClues.length) {
                    dailyIndex++;
                    stats.daily.index = dailyIndex;
                    stats.daily.currentGuesses = [];
                    stats.daily.hintUsed = false;
                    saveStats();
                    loadClue(dailyClues[dailyIndex]);
                } else {
                    openDailySummary();
                }
            } else {
                const next = getNextEndlessClue();
                loadClue(next);
            }
        });

        btnDailySummary.addEventListener('click', openDailySummary);
        btnCloseSummary.addEventListener('click', () => summaryModal.classList.remove('active'));
        btnPlayEndlessFromSummary.addEventListener('click', () => {
            summaryModal.classList.remove('active');
            switchMode('endless');
        });
        btnShareDaily.addEventListener('click', async () => {
            const text = window.location.href.split(/[?#]/)[0];
            try {
                await navigator.clipboard.writeText(text);
            } catch (e) {
                const ta = document.createElement('textarea');
                ta.value = text;
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                document.body.removeChild(ta);
            }
            btnShareDaily.classList.add('copied');
            btnShareDaily.innerHTML = '<i class="fa-solid fa-check"></i> Copied Link!';
            setTimeout(() => {
                btnShareDaily.classList.remove('copied');
                btnShareDaily.innerHTML = '<i class="fa-solid fa-copy"></i> Copy Shareable Grid';
            }, 1800);
        });

        btnStats.addEventListener('click', openStatsModal);
        btnCloseStats.addEventListener('click', () => statsModal.classList.remove('active'));
        btnHelp.addEventListener('click', () => helpModal.classList.add('active'));
        btnCloseHelp.addEventListener('click', () => helpModal.classList.remove('active'));

        [summaryModal, statsModal, helpModal].forEach(modal => {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) modal.classList.remove('active');
            });
        });
    }

    // ---- Multiplayer (CGMP 2-4P) ----
    function isMpActive() {
        return mpState.active || Boolean(window.CGMP && typeof CGMP.isActive === 'function' && CGMP.isActive());
    }

    function mpGetLocalId(ctx) {
        if (ctx && ctx.localId) return ctx.localId;
        return (ctx && ctx.isHost) ? 'host' : 'guest';
    }

    function mpGetPlayers(ctx) {
        if (ctx && Array.isArray(ctx.players) && ctx.players.length) {
            return ctx.players.map((p, idx) => ({
                id: p.id || (idx === 0 ? 'host' : `peer-${idx}`),
                name: p.name || `Player ${idx + 1}`,
                icon: p.icon || 'fa-gamepad'
            }));
        }
        const localId = mpGetLocalId(ctx);
        const peerId = localId === 'host' ? 'guest' : 'host';
        const list = [{
            id: localId,
            name: (ctx && ctx.localPlayer && ctx.localPlayer.name) || 'You',
            icon: (ctx && ctx.localPlayer && ctx.localPlayer.icon) || 'fa-gamepad'
        }];
        if (ctx && ctx.peerPlayer) {
            list.push({
                id: peerId,
                name: ctx.peerPlayer.name || 'Friend',
                icon: ctx.peerPlayer.icon || 'fa-gamepad'
            });
        }
        if (ctx && !ctx.isHost && list.length === 2) list.reverse();
        return list;
    }

    function mpGetActivePlayers() {
        return mpState.players.filter(p => p.active);
    }

    function mpFindPlayer(id) {
        return mpState.players.find(p => p.id === id) || null;
    }

    function mpGetCoopTurnPlayer() {
        const active = mpGetActivePlayers();
        if (!active.length) return null;
        return active[mpState.coopTurn % active.length];
    }

    function mpIsMyCoopTurn() {
        const cur = mpGetCoopTurnPlayer();
        return Boolean(cur && cur.id === mpState.localId);
    }

    function mpSyncCoopTurnUI() {
        if (!mpState.active || mpState.mode !== 'coop' || roundOver) return;
        const cur = mpGetCoopTurnPlayer();
        const myTurn = mpIsMyCoopTurn();
        bodyInput.disabled = !myTurn;
        btnGuess.disabled = !myTurn;
        renderInspector();
        if (myTurn) {
            toastEl.textContent = `Your turn! Clue ${mpState.clueIndex + 1}/${mpState.clues.length} · Try ${guesses.length + 1}/${MAX_GUESSES}`;
        } else {
            toastEl.textContent = `Waiting for ${cur ? cur.name : 'teammate'}'s pick (${guesses.length}/${MAX_GUESSES} used)…`;
        }
    }

    function mpUpdateStandings(statusOverride) {
        if (!mpState.active || !window.CGMP || !CGMP.isActive()) return;
        let rows;
        let status;
        if (mpState.mode === 'coop') {
            const cur = mpGetCoopTurnPlayer();
            const solvedCnt = mpState.results.filter(r => r && r.won).length;
            rows = mpState.players.map(p => ({
                id: p.id,
                name: p.name,
                value: !p.active ? 'left' : (cur && cur.id === p.id && !roundOver ? 'Active Turn' : 'Waiting'),
                active: Boolean(cur && cur.id === p.id && !roundOver),
                dead: !p.active
            }));
            status = statusOverride || `Clue ${mpState.clueIndex + 1}/${mpState.clues.length} · Solved ${solvedCnt}/${mpState.clues.length} (Budget ${guesses.length}/${MAX_GUESSES})`;
        } else {
            const sorted = mpState.players.slice().sort((a, b) => {
                if (a.active !== b.active) return a.active ? -1 : 1;
                if (b.score !== a.score) return b.score - a.score;
                return b.solvedCount - a.solvedCount;
            });
            rows = sorted.map(p => ({
                id: p.id,
                name: p.name,
                value: `${p.score}pt (${p.solvedCount}/${mpState.clues.length})${p.done ? ' ✓' : ''}`,
                active: p.active && !p.done,
                dead: !p.active
            }));
            const me = mpFindPlayer(mpState.localId);
            status = statusOverride || (me && me.done ? 'Waiting for others to finish…' : `Clue ${mpState.clueIndex + 1}/${mpState.clues.length}`);
        }

        if (typeof CGMP.setStandings === 'function') {
            CGMP.setStandings(rows, status);
        } else if (typeof CGMP.setHud === 'function') {
            const meRow = rows.find(r => r.id === mpState.localId) || rows[0];
            const peerRow = rows.find(r => r.id !== mpState.localId) || rows[1];
            CGMP.setHud({
                localLabel: meRow ? meRow.name : 'You',
                localValue: meRow ? meRow.value : '',
                peerLabel: peerRow ? peerRow.name : 'Peer',
                peerValue: peerRow ? peerRow.value : '',
                status,
                turn: mpState.mode === 'coop' ? (mpIsMyCoopTurn() ? 'local' : 'peer') : undefined
            });
        }
    }

    function buildMpClues(ctx) {
        const sorted = CLUES.slice().sort((a, b) => String(a.id).localeCompare(String(b.id)));
        const rng = (ctx && ctx.rng) || mulberry32(hashSeed(String((ctx && ctx.seed) || 'solartrivia')));
        const shuffled = shuffleSeeded(sorted, rng);
        const picks = [];
        const usedBodies = new Set();
        const desiredCats = ['planets', 'moons_dwarfs', 'extremes', 'missions'];
        for (const cat of desiredCats) {
            const match = shuffled.find(item => item.category === cat && !usedBodies.has(item.body) && BODY_BY_NAME.has(item.body));
            if (match) {
                picks.push(match);
                usedBodies.add(match.body);
            }
        }
        for (const item of shuffled) {
            if (picks.length >= MP_CLUE_COUNT) break;
            if (!usedBodies.has(item.body) && BODY_BY_NAME.has(item.body)) {
                picks.push(item);
                usedBodies.add(item.body);
            }
        }
        return picks;
    }

    function mpFinishCoop() {
        if (!mpState.active || mpState.mode !== 'coop' || mpState.matchEnded) return;
        mpState.matchEnded = true;
        if (mpState.endTimer) {
            clearTimeout(mpState.endTimer);
            mpState.endTimer = null;
        }
        const solvedCount = mpState.results.filter(r => r && r.won).length;
        const total = mpState.clues.length || MP_CLUE_COUNT;
        const won = solvedCount >= MP_COOP_WIN_SOLVED;
        CGMP.showResult({
            outcome: won ? 'coop-win' : 'coop-loss',
            title: won ? 'Mission Accomplished!' : 'Short of Target',
            subtitle: won
                ? `Your crew discovered ${solvedCount}/${total} worlds together!`
                : `Crew solved ${solvedCount}/${total} clues (${MP_COOP_WIN_SOLVED} needed).`,
            stats: [
                { label: 'Clues Solved', value: `${solvedCount} / ${total}` },
                { label: 'Win Target', value: `${MP_COOP_WIN_SOLVED}+ solved` },
                { label: 'Crew', value: mpState.players.map(p => p.name).join(', ') }
            ]
        });
    }

    function mpCheckVersusEnd(delayForReveal) {
        if (!mpState.active || mpState.mode !== 'versus' || mpState.matchEnded) return;
        const active = mpGetActivePlayers();
        if (!active.length || !active.every(p => p.done)) return;

        const finalize = () => {
            if (!mpState.active || mpState.matchEnded) return;
            mpState.matchEnded = true;
            const ranked = active.slice().sort((a, b) => {
                if (b.score !== a.score) return b.score - a.score;
                return b.solvedCount - a.solvedCount;
            });
            const top = ranked[0];
            const winners = ranked.filter(p => p.score === top.score && p.solvedCount === top.solvedCount);
            const me = mpFindPlayer(mpState.localId);
            const isWin = me && winners.some(w => w.id === me.id);
            const outcome = isWin ? (winners.length > 1 ? 'draw' : 'win') : 'loss';
            const title = outcome === 'win'
                ? 'Solar Navigator Champion!'
                : outcome === 'draw'
                    ? 'Tied Orbit!'
                    : `${winners[0] ? winners[0].name : 'Opponent'} Wins!`;
            CGMP.showResult({
                outcome,
                title,
                subtitle: `${mpState.clues.length} seeded solar system clues`,
                stats: mpState.players.slice().sort((a, b) => b.score - a.score || b.solvedCount - a.solvedCount).map(p => ({
                    label: p.name + (p.active ? '' : ' (left)'),
                    value: `${p.score} pts (${p.solvedCount}/${mpState.clues.length})`
                }))
            });
        };

        if (mpState.endTimer) {
            clearTimeout(mpState.endTimer);
            mpState.endTimer = null;
        }
        if (delayForReveal) {
            mpState.endTimer = setTimeout(finalize, 1100);
        } else {
            finalize();
        }
    }

    function mpStartMatch(ctx) {
        if (mpState.endTimer) {
            clearTimeout(mpState.endTimer);
            mpState.endTimer = null;
        }
        const rawPlayers = mpGetPlayers(ctx);
        const localId = mpGetLocalId(ctx);
        const pIdx = (ctx && typeof ctx.playerIndex === 'number' && ctx.playerIndex >= 0)
            ? ctx.playerIndex
            : Math.max(0, rawPlayers.findIndex(p => p.id === localId));

        mpState.active = true;
        mpState.ctx = ctx;
        mpState.mode = (ctx && ctx.mode) || 'versus';
        mpState.localId = localId;
        mpState.playerIndex = pIdx;
        mpState.clues = buildMpClues(ctx);
        mpState.clueIndex = 0;
        mpState.results = [];
        mpState.coopTurn = 0;
        mpState.matchEnded = false;
        mpState.players = rawPlayers.map(p => ({
            id: p.id,
            name: p.name,
            active: true,
            clueIndex: 0,
            solvedCount: 0,
            score: 0,
            done: false
        }));

        summaryModal.classList.remove('active');
        dailyProgressBar.style.display = 'flex';
        categoryBar.classList.remove('visible');

        if (mpState.clues.length) {
            loadClue(mpState.clues[0]);
            mpUpdateStandings();
        }
    }

    if (window.CGMP && typeof CGMP.register === 'function') {
        CGMP.register({
            id: 'solartrivia',
            name: 'Solar Trivia',
            href: 'wordGames/solartrivia.html',
            mountTarget: '.header-controls',
            maxPlayers: 4,
            modes: [
                { id: 'versus', label: '2-4P 5-Clue Space Race', desc: 'Race across 5 seeded solar system clues. Fewer guesses earn more points!' },
                { id: 'coop', label: '2-4P Co-op Shared Budget', desc: 'Take turns with a shared 4-guess budget per clue. Solve 3/5+ to win!' }
            ],
            isAssetsReady: () => assetsReady && CLUES.length >= MP_CLUE_COUNT && BODIES.length > 0,
            onStart: (ctx) => mpStartMatch(ctx),
            onMessage: (type, payload, ctx, fromPeerId) => {
                if (!mpState.active || !payload) return;
                const senderId = fromPeerId || payload.fromId || (mpState.localId === 'host' ? 'guest' : 'host');
                if (type === 'progress' && mpState.mode === 'versus') {
                    const p = mpFindPlayer(senderId);
                    if (p) {
                        p.clueIndex = Number(payload.clueIndex) || 0;
                        p.solvedCount = Number(payload.solvedCount) || 0;
                        p.score = Number(payload.score) || 0;
                        p.done = Boolean(payload.done);
                    }
                    mpUpdateStandings();
                    mpCheckVersusEnd(false);
                } else if (type === 'coop_guess' && mpState.mode === 'coop') {
                    if (Number(payload.clueIndex) !== mpState.clueIndex) return;
                    const body = matchBody(payload.bodyName);
                    if (body) submitGuessBody(body, true);
                } else if (type === 'coop_hint' && mpState.mode === 'coop') {
                    if (Number(payload.clueIndex) === mpState.clueIndex && !hintUsed && targetBody) {
                        hintUsed = true;
                        btnHint.disabled = true;
                        hintInlineText.textContent = `${targetBody.zone} · ${targetBody.type} · Starts with "${targetBody.name[0]}"`;
                        Sound.hint();
                    }
                } else if (type === 'coop_next' && mpState.mode === 'coop') {
                    const nextIdx = Number(payload.nextIndex);
                    if (nextIdx > mpState.clueIndex && nextIdx < mpState.clues.length) {
                        mpState.clueIndex = nextIdx;
                        loadClue(mpState.clues[mpState.clueIndex]);
                        mpUpdateStandings();
                    }
                } else if (type === 'coop_finish' && mpState.mode === 'coop') {
                    mpFinishCoop();
                }
            },
            onPeerLeave: (ctx) => {
                if (!mpState.active) return;
                const remaining = new Set(mpGetPlayers(ctx).map(p => p.id));
                mpState.players.forEach(p => {
                    if (p.id !== mpState.localId && !remaining.has(p.id)) p.active = false;
                });
                mpUpdateStandings('A player disconnected');
                const active = mpGetActivePlayers();
                if (active.length <= 1 && !mpState.matchEnded) {
                    mpState.matchEnded = true;
                    if (mpState.endTimer) { clearTimeout(mpState.endTimer); mpState.endTimer = null; }
                    CGMP.showResult({
                        outcome: mpState.mode === 'coop' ? 'coop-loss' : 'win',
                        title: mpState.mode === 'coop' ? 'Crewmate Disconnected' : 'Victory by Forfeit',
                        subtitle: 'Other players left the room.',
                        stats: mpState.players.map(p => ({
                            label: p.name,
                            value: mpState.mode === 'coop'
                                ? `${mpState.results.filter(r => r && r.won).length}/${mpState.clues.length} solved`
                                : `${p.score} pts (${p.solvedCount}/${mpState.clues.length})`
                        }))
                    });
                    return;
                }
                if (mpState.mode === 'versus') mpCheckVersusEnd(false);
                else mpSyncCoopTurnUI();
            },
            onExit: () => {
                if (mpState.endTimer) {
                    clearTimeout(mpState.endTimer);
                    mpState.endTimer = null;
                }
                mpState.active = false;
                mpState.ctx = null;
                mpState.matchEnded = false;
                if (currentMode === 'daily') {
                    dailyProgressBar.style.display = 'flex';
                    categoryBar.classList.remove('visible');
                    ensureDailyState();
                    const d = stats.daily;
                    dailyIndex = Math.min(d.index || 0, Math.max(0, dailyClues.length - 1));
                    loadClue(dailyClues[dailyIndex], d.currentGuesses || [], d.hintUsed);
                } else {
                    dailyProgressBar.style.display = 'none';
                    categoryBar.classList.add('visible');
                    loadClue(getNextEndlessClue());
                }
            }
        });
    }

    // ---- Bootstrap ----
    async function init() {
        loadStats();
        updateHud();
        bindEvents();
        updateDailyCountdown();
        setInterval(() => {
            updateDailyCountdown();
            const today = getLocalDateStr();
            if (today !== currentDailyDate) {
                currentDailyDate = today;
                if (!isMpActive() && currentMode === 'daily' && assetsReady && CLUES.length > 0) {
                    ensureDailyState();
                    if (dailyClues.length > 0) {
                        dailyIndex = 0;
                        loadClue(dailyClues[0], [], false);
                    }
                }
            }
        }, 1000);

        try {
            const res = await fetch(DATA_URL);
            if (!res.ok) throw new Error('Failed to load Solar Trivia dataset');
            const data = await res.json();
            if (!data || !Array.isArray(data.bodies) || !Array.isArray(data.clues)) {
                throw new Error('Invalid Solar Trivia dataset format');
            }
            buildBodyIndex(data.bodies);
            CLUES = data.clues.slice();
            renderPlanetDock();
            initSimulation();
            assetsReady = true;

            if (CLUES.length > 0) {
                ensureDailyState();
                const d = stats.daily;
                if (d.completed) {
                    dailyIndex = DAILY_COUNT - 1;
                    const lastRes = d.results[dailyIndex];
                    const restored = d.currentGuesses && d.currentGuesses.length ? d.currentGuesses : (lastRes && lastRes.guesses) || [];
                    loadClue(dailyClues[dailyIndex], restored, d.hintUsed);
                } else {
                    if (d.results.length > (d.index || 0)) {
                        d.index = d.results.length;
                        d.currentGuesses = [];
                        d.hintUsed = false;
                        saveStats();
                    }
                    dailyIndex = Math.min(d.index || 0, DAILY_COUNT - 1);
                    loadClue(dailyClues[dailyIndex], d.currentGuesses || [], d.hintUsed);
                }
            } else {
                bodyInput.disabled = true;
                btnGuess.disabled = true;
                btnHint.disabled = true;
                clueTextEl.textContent = 'Solar Trivia clue bank is empty.';
            }
        } catch (err) {
            bodyInput.disabled = true;
            btnGuess.disabled = true;
            btnHint.disabled = true;
            simOfflineFallback.classList.add('visible');
            clueTextEl.textContent = 'Could not load Solar Trivia dataset. Please reload the page.';
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
