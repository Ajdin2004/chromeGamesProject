(function () {
    'use strict';

    const DATA_URL = '../data/earthtrivia_data.json';
    const GEOJSON_URL = 'https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@master/geojson/ne_110m_admin_0_countries.geojson';
    const FLAG_CDN = 'https://flagcdn.com/w320/';
    const STATS_KEY = 'earthtrivia_stats';
    const STREAK_KEY = 'earthtrivia_best_streak';
    const MAX_GUESSES = 4;
    const DAILY_COUNT = 5;

    // Compact offline fallback coordinates for curated countries if GeoJSON CDN is unreachable
    const FALLBACK_COORDS = {
        'Algeria': [28.03, 1.66, 'DZ', 'Africa'],
        'Argentina': [-38.42, -63.62, 'AR', 'South America'],
        'Australia': [-25.27, 133.78, 'AU', 'Oceania'],
        'Austria': [47.52, 14.55, 'AT', 'Europe'],
        'Belgium': [50.50, 4.47, 'BE', 'Europe'],
        'Bhutan': [27.51, 90.43, 'BT', 'Asia'],
        'Bolivia': [-16.29, -63.59, 'BO', 'South America'],
        'Botswana': [-22.33, 24.68, 'BW', 'Africa'],
        'Brazil': [-14.24, -51.93, 'BR', 'South America'],
        'Cambodia': [12.57, 104.99, 'KH', 'Asia'],
        'Canada': [56.13, -106.35, 'CA', 'North America'],
        'Chile': [-35.68, -71.54, 'CL', 'South America'],
        'China': [35.86, 104.20, 'CN', 'Asia'],
        'Colombia': [4.57, -74.30, 'CO', 'South America'],
        'Costa Rica': [9.75, -83.75, 'CR', 'North America'],
        'Croatia': [45.10, 15.20, 'HR', 'Europe'],
        'Cuba': [21.52, -77.78, 'CU', 'North America'],
        'Czechia': [49.82, 15.47, 'CZ', 'Europe'],
        'Denmark': [56.26, 9.50, 'DK', 'Europe'],
        'Ecuador': [-1.83, -78.18, 'EC', 'South America'],
        'Egypt': [26.82, 30.80, 'EG', 'Africa'],
        'Estonia': [58.60, 25.01, 'EE', 'Europe'],
        'Ethiopia': [9.15, 40.49, 'ET', 'Africa'],
        'Finland': [61.92, 25.75, 'FI', 'Europe'],
        'France': [46.23, 2.21, 'FR', 'Europe'],
        'Germany': [51.17, 10.45, 'DE', 'Europe'],
        'Ghana': [7.95, -1.02, 'GH', 'Africa'],
        'Greece': [39.07, 21.82, 'GR', 'Europe'],
        'Guatemala': [15.78, -90.23, 'GT', 'North America'],
        'Hungary': [47.16, 19.50, 'HU', 'Europe'],
        'Iceland': [64.96, -19.02, 'IS', 'Europe'],
        'India': [20.59, 78.96, 'IN', 'Asia'],
        'Indonesia': [-0.79, 113.92, 'ID', 'Asia'],
        'Iran': [32.43, 53.69, 'IR', 'Asia'],
        'Iraq': [33.22, 43.68, 'IQ', 'Asia'],
        'Ireland': [53.41, -8.24, 'IE', 'Europe'],
        'Italy': [41.87, 12.57, 'IT', 'Europe'],
        'Jamaica': [18.11, -77.30, 'JM', 'North America'],
        'Japan': [36.20, 138.25, 'JP', 'Asia'],
        'Jordan': [30.59, 36.24, 'JO', 'Asia'],
        'Kazakhstan': [48.02, 66.92, 'KZ', 'Asia'],
        'Madagascar': [-18.77, 46.87, 'MG', 'Africa'],
        'Mali': [17.57, -4.00, 'ML', 'Africa'],
        'Mexico': [23.63, -102.55, 'MX', 'North America'],
        'Mongolia': [46.86, 103.85, 'MN', 'Asia'],
        'Morocco': [31.79, -7.09, 'MA', 'Africa'],
        'Myanmar': [21.92, 95.96, 'MM', 'Asia'],
        'Namibia': [-22.96, 18.49, 'NA', 'Africa'],
        'Nepal': [28.39, 84.12, 'NP', 'Asia'],
        'Netherlands': [52.13, 5.29, 'NL', 'Europe'],
        'New Zealand': [-40.90, 174.89, 'NZ', 'Oceania'],
        'Nigeria': [9.08, 8.68, 'NG', 'Africa'],
        'Norway': [60.47, 8.47, 'NO', 'Europe'],
        'Papua New Guinea': [-6.31, 143.96, 'PG', 'Oceania'],
        'Peru': [-9.19, -75.02, 'PE', 'South America'],
        'Philippines': [12.88, 121.77, 'PH', 'Asia'],
        'Poland': [51.92, 19.15, 'PL', 'Europe'],
        'Portugal': [39.40, -8.22, 'PT', 'Europe'],
        'Qatar': [25.35, 51.18, 'QA', 'Asia'],
        'Romania': [45.94, 24.97, 'RO', 'Europe'],
        'Russia': [61.52, 105.32, 'RU', 'Europe'],
        'Saudi Arabia': [23.89, 45.08, 'SA', 'Asia'],
        'South Africa': [-30.56, 22.94, 'ZA', 'Africa'],
        'South Korea': [35.91, 127.77, 'KR', 'Asia'],
        'Spain': [40.46, -3.75, 'ES', 'Europe'],
        'Sweden': [60.13, 18.64, 'SE', 'Europe'],
        'Switzerland': [46.82, 8.23, 'CH', 'Europe'],
        'Tanzania': [-6.37, 34.89, 'TZ', 'Africa'],
        'Thailand': [15.87, 100.99, 'TH', 'Asia'],
        'Turkey': [38.96, 35.24, 'TR', 'Asia'],
        'Turkmenistan': [38.97, 59.56, 'TM', 'Asia'],
        'United Kingdom': [55.38, -3.44, 'GB', 'Europe'],
        'United States of America': [39.54, -97.48, 'US', 'North America'],
        'Uruguay': [-32.52, -55.77, 'UY', 'South America'],
        'Uzbekistan': [41.38, 64.59, 'UZ', 'Asia'],
        'Venezuela': [6.42, -66.59, 'VE', 'South America'],
        'Vietnam': [14.06, 108.28, 'VN', 'Asia'],
        'Yemen': [15.55, 48.52, 'YE', 'Asia'],
        'Zimbabwe': [-19.02, 29.15, 'ZW', 'Africa']
    };

    const GLOBAL_ALIASES = {
        'united states': 'United States of America',
        'usa': 'United States of America',
        'us': 'United States of America',
        'u.s.': 'United States of America',
        'u.s.a.': 'United States of America',
        'america': 'United States of America',
        'uk': 'United Kingdom',
        'u.k.': 'United Kingdom',
        'britain': 'United Kingdom',
        'great britain': 'United Kingdom',
        'england': 'United Kingdom',
        'scotland': 'United Kingdom',
        'wales': 'United Kingdom',
        'northern ireland': 'United Kingdom',
        'russian federation': 'Russia',
        'republic of korea': 'South Korea',
        'korea': 'South Korea',
        'rok': 'South Korea',
        'dprk': 'North Korea',
        'czech republic': 'Czechia',
        'holland': 'Netherlands',
        'the netherlands': 'Netherlands',
        'dr congo': 'Dem. Rep. Congo',
        'democratic republic of the congo': 'Dem. Rep. Congo',
        'drc': 'Dem. Rep. Congo',
        'republic of the congo': 'Congo',
        'ivory coast': "Côte d'Ivoire",
        'cote divoire': "Côte d'Ivoire",
        'swaziland': 'eSwatini',
        'burma': 'Myanmar',
        'east timor': 'Timor-Leste',
        'the bahamas': 'Bahamas',
        'the gambia': 'Gambia',
        'uae': 'United Arab Emirates',
        'bosnia': 'Bosnia and Herz.',
        'bosnia and herzegovina': 'Bosnia and Herz.',
        'dominican republic': 'Dominican Rep.',
        'central african republic': 'Central African Rep.',
        'equatorial guinea': 'Eq. Guinea',
        'solomon islands': 'Solomon Is.',
        'south sudan': 'S. Sudan',
        'prc': 'China',
        "people's republic of china": 'China',
        'republic of ireland': 'Ireland',
        'eire': 'Ireland',
        'macedonia': 'North Macedonia',
        'turkiye': 'Turkey',
        'viet nam': 'Vietnam',
        'brasil': 'Brazil',
        'espana': 'Spain',
        'deutschland': 'Germany',
        'suomi': 'Finland',
        'sverige': 'Sweden',
        'norge': 'Norway',
        'danmark': 'Denmark',
        'polska': 'Poland',
        'italia': 'Italy',
        'hellas': 'Greece',
        'png': 'Papua New Guinea',
        'nz': 'New Zealand',
        'aotearoa': 'New Zealand',
        'rsa': 'South Africa',
        'ksa': 'Saudi Arabia',
        'persia': 'Iran',
        'mesopotamia': 'Iraq',
        'kampuchea': 'Cambodia',
        'siam': 'Thailand',
        'nippon': 'Japan',
        'nihon': 'Japan',
        'bharat': 'India',
        'united republic of tanzania': 'Tanzania'
    };

    // ---- State ----
    let TRIVIA_DATA = [];
    let geoJsonFeatures = [];
    let COUNTRIES = [];
    let COUNTRY_BY_NORM = new Map();
    let worldGlobe = null;
    let globeDrag = null;
    let hoveredFeature = null;

    let currentMode = 'daily';
    let currentDailyDate = getLocalDateStr();
    let endlessReqSeq = 0;
    let currentCategory = 'all';
    let dailyClues = [];
    let dailyIndex = 0;
    let endlessQueue = [];
    let liveApiQueue = [];
    let usedEndlessIds = new Set();
    let usedLiveQuestions = new Set();

    let currentClue = null;
    let targetCountry = null;
    let guesses = [];
    let hintUsed = false;
    let roundOver = false;
    let soundOn = true;
    let autoRotate = true;
    let isPanelHidden = false;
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
        countryInput.disabled = !myTurn;
        btnGuess.disabled = !myTurn;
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

    // ---- DOM ----
    const hudStreakEl = document.getElementById('hud_streak');
    const hudBestEl = document.getElementById('hud_best');
    const btnModeDaily = document.getElementById('btn_mode_daily');
    const btnModeEndless = document.getElementById('btn_mode_endless');
    const btnSound = document.getElementById('btn_sound');
    const btnStats = document.getElementById('btn_stats');
    const btnHelp = document.getElementById('btn_help');

    const globeContainer = document.getElementById('globe-container');
    const globeOfflineFallback = document.getElementById('globe_offline_fallback');
    const globeHoverLabel = document.getElementById('globe_hover_label');
    const btnGlobeRotate = document.getElementById('btn_globe_rotate');
    const btnGlobeReset = document.getElementById('btn_globe_reset');
    const btnPanelToggle = document.getElementById('btn_panel_toggle');
    const triviaPanel = document.getElementById('trivia_panel');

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

    const countriesLoadedLabel = document.getElementById('countries_loaded_label');
    const countryInput = document.getElementById('country_input');
    const btnGuess = document.getElementById('btn_guess');
    const suggestionsEl = document.getElementById('suggestions');
    const toastEl = document.getElementById('toast');
    const guessHistoryEl = document.getElementById('guess_history');

    const revealCard = document.getElementById('reveal_card');
    const revealFlag = document.getElementById('reveal_flag');
    const revealStatus = document.getElementById('reveal_status');
    const revealCountry = document.getElementById('reveal_country');
    const revealContinent = document.getElementById('reveal_continent');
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

    function decodeBase64Utf8(b64) {
        try {
            const bin = atob(String(b64 || ''));
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            return new TextDecoder('utf-8').decode(bytes);
        } catch (e) {
            return String(b64 || '');
        }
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

    // ---- Web Audio SFX ----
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
        return Math.min(0.42, readCgVolume() * 0.42);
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
                lowpass.frequency.setValueAtTime(11000, audioCtx.currentTime);
                lowpass.Q.setValueAtTime(0.5, audioCtx.currentTime);

                const compressor = audioCtx.createDynamicsCompressor();
                compressor.threshold.setValueAtTime(-16, audioCtx.currentTime);
                compressor.knee.setValueAtTime(12, audioCtx.currentTime);
                compressor.ratio.setValueAtTime(12, audioCtx.currentTime);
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

    function playTone(freqStart, freqEnd, dur, type, vol) {
        if (!soundOn || isGlobalSfxMuted()) return;
        initAudio();
        const bus = ensureAudioBus();
        if (!audioCtx || !bus) return;
        try {
            const now = audioCtx.currentTime;
            const safeDur = Math.max(0.02, dur || 0.09);
            const safeVol = Math.min(0.09, Math.max(0.0002, vol || 0.08));
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = type || 'sine';
            osc.frequency.setValueAtTime(freqStart, now);
            if (freqEnd && freqEnd !== freqStart) {
                osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + safeDur);
            }
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.linearRampToValueAtTime(safeVol, now + 0.005);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + safeDur);
            osc.connect(gain);
            gain.connect(bus);
            osc.start(now);
            osc.stop(now + safeDur + 0.02);
        } catch (e) {}
    }

    const Sound = {
        guess: () => playTone(320, 190, 0.09, 'triangle', 0.08),
        hint: () => playTone(740, 880, 0.14, 'sine', 0.07),
        win: () => {
            if (!soundOn || isGlobalSfxMuted()) return;
            [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
                setTimeout(() => playTone(f, f, 0.22, 'sine', 0.085), idx * 75);
            });
        },
        lose: () => playTone(210, 95, 0.38, 'sawtooth', 0.07)
    };

    // ---- Geodesic Math ----
    function calculateDistanceKM(lat1, lon1, lat2, lon2) {
        const R = 6371;
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
    }

    function calculateBearing(lat1, lon1, lat2, lon2) {
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const rLat1 = lat1 * Math.PI / 180;
        const rLat2 = lat2 * Math.PI / 180;
        const y = Math.sin(dLon) * Math.cos(rLat2);
        const x = Math.cos(rLat1) * Math.sin(rLat2) - Math.sin(rLat1) * Math.cos(rLat2) * Math.cos(dLon);
        const brng = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
        const idx = Math.round(brng / 45) % 8;
        const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
        const arrows = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
        return { dir: dirs[idx], arrow: arrows[idx] };
    }

    function getHeatTier(distKm, isCorrect) {
        if (isCorrect) return { tier: 'win', label: 'PINNED', globeColor: 'rgba(16, 185, 129, 0.9)' };
        if (distKm < 1500) return { tier: 'close', label: 'CLOSE', globeColor: 'rgba(250, 204, 21, 0.85)' };
        if (distKm < 4500) return { tier: 'warm', label: 'WARM', globeColor: 'rgba(249, 115, 22, 0.85)' };
        return { tier: 'far', label: 'COLD', globeColor: 'rgba(239, 68, 68, 0.82)' };
    }

    // ---- Country Dataset & Lookup ----
    function buildCountryIndex(countries) {
        COUNTRIES = countries.slice().sort((a, b) => a.name.localeCompare(b.name));
        COUNTRY_BY_NORM = new Map();

        COUNTRIES.forEach(c => {
            COUNTRY_BY_NORM.set(normStr(c.name), c);
            if (c.admin) COUNTRY_BY_NORM.set(normStr(c.admin), c);
            (c.aliases || []).forEach(al => {
                COUNTRY_BY_NORM.set(normStr(al), c);
            });
        });

        Object.entries(GLOBAL_ALIASES).forEach(([alias, canonical]) => {
            const target = COUNTRY_BY_NORM.get(normStr(canonical));
            if (target) {
                COUNTRY_BY_NORM.set(normStr(alias), target);
                if (!target.aliases.some(a => normStr(a) === normStr(alias))) {
                    target.aliases.push(alias);
                }
            }
        });

        countriesLoadedLabel.textContent = `${COUNTRIES.length} nations`;
    }

    function buildFallbackCountries() {
        const list = Object.entries(FALLBACK_COORDS).map(([name, [lat, lon, iso2, continent]]) => ({
            name,
            admin: name,
            lat,
            lon,
            iso2,
            continent,
            aliases: [],
            feature: null
        }));
        buildCountryIndex(list);
    }

    function attachCuratedAliases() {
        TRIVIA_DATA.forEach(entry => {
            const c = matchCountry(entry.country);
            if (!c) return;
            (entry.aliases || []).forEach(al => {
                const n = normStr(al);
                if (n && !COUNTRY_BY_NORM.has(n)) {
                    COUNTRY_BY_NORM.set(n, c);
                }
                if (al && !c.aliases.some(x => normStr(x) === n)) {
                    c.aliases.push(al);
                }
            });
        });
    }

    function matchCountry(input) {
        const n = normStr(input);
        if (!n) return null;
        return COUNTRY_BY_NORM.get(n) || null;
    }

    function getFlagUrl(country, width = 320) {
        if (!country || !country.iso2 || country.iso2 === '-99') return '';
        return `https://flagcdn.com/w${width}/${country.iso2.toLowerCase()}.png`;
    }

    // ---- Globe.gl Rendering ----
    function getFeatureCountryName(d) {
        return (d && d.properties && (d.properties.NAME || d.properties.ADMIN)) || '';
    }

    function getGuessForFeature(d) {
        const name = getFeatureCountryName(d);
        return guesses.find(g => g.country === name) || null;
    }

    function getPolygonCapColor(d) {
        const name = getFeatureCountryName(d);
        if (roundOver && targetCountry && name === targetCountry.name) {
            return 'rgba(16, 185, 129, 0.92)';
        }
        const g = getGuessForFeature(d);
        if (g) {
            return getHeatTier(g.dist, g.isCorrect).globeColor;
        }
        if (hoveredFeature && getFeatureCountryName(hoveredFeature) === name) {
            return 'rgba(16, 185, 129, 0.36)';
        }
        return 'rgba(20, 32, 30, 0.72)';
    }

    function getPolygonStrokeColor(d) {
        const name = getFeatureCountryName(d);
        if (roundOver && targetCountry && name === targetCountry.name) return '#a7f3d0';
        if (hoveredFeature && getFeatureCountryName(hoveredFeature) === name) return '#34d399';
        return 'rgba(16, 185, 129, 0.42)';
    }

    function getPolygonAltitude(d) {
        const name = getFeatureCountryName(d);
        if (roundOver && targetCountry && name === targetCountry.name) return 0.065;
        const g = getGuessForFeature(d);
        if (g) return g.isCorrect ? 0.06 : 0.036;
        if (hoveredFeature && getFeatureCountryName(hoveredFeature) === name) return 0.025;
        return 0.008;
    }

    function formatPolygonLabel(d) {
        const props = (d && d.properties) || {};
        const name = props.NAME || props.ADMIN || 'Unknown';
        const cont = props.CONTINENT || '';
        const g = getGuessForFeature(d);
        let extra = cont ? `<div style="color:#9f9c95;font-size:11px;">${escapeHtml(cont)}</div>` : '';
        if (g) {
            extra += g.isCorrect
                ? `<div style="color:#34d399;font-size:11px;font-weight:700;">Pinned Target</div>`
                : `<div style="color:#fbbf24;font-size:11px;font-weight:700;">${escapeHtml(g.arrow)} ${escapeHtml(g.dir)} · ${g.dist.toLocaleString()} km</div>`;
        }
        return `<div style="background:rgba(16,16,18,0.94);border:1px solid #10b981;border-radius:4px;padding:6px 9px;font-family:Inter,sans-serif;font-size:12px;color:#f2f0eb;"><strong>${escapeHtml(name)}</strong>${extra}</div>`;
    }

    function refreshGlobeAppearance() {
        if (!worldGlobe) return;
        worldGlobe
            .polygonCapColor(getPolygonCapColor)
            .polygonStrokeColor(getPolygonStrokeColor)
            .polygonAltitude(getPolygonAltitude);
    }

    function handlePolygonHover(d) {
        hoveredFeature = d || null;
        if (d) {
            const name = getFeatureCountryName(d);
            const cont = d.properties && d.properties.CONTINENT ? ` (${d.properties.CONTINENT})` : '';
            globeHoverLabel.textContent = `${name}${cont}`;
        } else {
            globeHoverLabel.textContent = roundOver ? 'Clue complete — inspect the globe' : 'Click any country on Earth';
        }
        refreshGlobeAppearance();
    }

    function handlePolygonClick(d, event) {
        if (globeDrag && globeDrag.wasDrag(event)) return;
        if (!d || roundOver || !targetCountry) return;
        if (mpState.active && mpState.mode === 'coop' && !mpIsMyCoopTurn()) {
            const cur = mpGetCoopTurnPlayer();
            toastEl.textContent = `Wait for ${cur ? cur.name : 'teammate'}'s turn!`;
            return;
        }
        const name = getFeatureCountryName(d);
        const country = matchCountry(name);
        if (country) {
            submitGuessCountry(country);
        }
    }

    function focusGlobeOn(country, altitude = 1.85, duration = 950) {
        if (!worldGlobe || !country) return;
        autoRotate = false;
        btnGlobeRotate.classList.remove('active');
        worldGlobe.controls().autoRotate = false;
        worldGlobe.pointOfView({ lat: country.lat, lng: country.lon, altitude }, duration);
    }

    function initSpaceBackdrop() {
        const canvas = document.getElementById('space-bg-canvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const stars = Array.from({ length: 420 }, () => ({
            x: Math.random(),
            y: Math.random(),
            r: 0.35 + Math.random() * 0.85,
            speed: 0.0012 + Math.random() * 0.0038,
            phase: Math.random() * Math.PI * 2,
            twinkleSpeed: 0.8 + Math.random() * 1.9,
            tint: Math.random() > 0.85
                ? 'rgba(167, 243, 208,'
                : (Math.random() > 0.72
                    ? 'rgba(191, 219, 254,'
                    : (Math.random() > 0.82 ? 'rgba(253, 230, 138,' : 'rgba(248, 250, 252,'))
        }));

        const shooters = [];
        let nextShooterAt = performance.now() + 2600;
        let lastTs = performance.now();

        function drawFrame(now) {
            const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
            lastTs = now;

            const dpr = window.devicePixelRatio || 1;
            const W = window.innerWidth;
            const H = window.innerHeight;
            if (canvas.width !== Math.floor(W * dpr) || canvas.height !== Math.floor(H * dpr)) {
                canvas.width = Math.floor(W * dpr);
                canvas.height = Math.floor(H * dpr);
            }
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            // Deep space base gradient
            const bg = ctx.createLinearGradient(0, 0, W * 0.4, H);
            bg.addColorStop(0, '#03060d');
            bg.addColorStop(0.55, '#07111c');
            bg.addColorStop(1, '#040710');
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, W, H);

            // Soft emerald & indigo nebula washes
            const n1 = ctx.createRadialGradient(W * 0.28, H * 0.45, 20, W * 0.28, H * 0.45, W * 0.48);
            n1.addColorStop(0, 'rgba(16, 185, 129, 0.13)');
            n1.addColorStop(0.5, 'rgba(14, 116, 144, 0.06)');
            n1.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = n1;
            ctx.fillRect(0, 0, W, H);

            const n2 = ctx.createRadialGradient(W * 0.78, H * 0.22, 10, W * 0.78, H * 0.22, W * 0.36);
            n2.addColorStop(0, 'rgba(79, 70, 229, 0.12)');
            n2.addColorStop(0.55, 'rgba(168, 85, 247, 0.05)');
            n2.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = n2;
            ctx.fillRect(0, 0, W, H);

            // Twinkling multi-depth stars
            const tSec = now / 1000;
            for (const s of stars) {
                if (!reducedMotion) {
                    s.x = (s.x + s.speed * dt) % 1;
                }
                const tw = reducedMotion ? 0.7 : (0.4 + 0.6 * Math.sin(tSec * s.twinkleSpeed + s.phase));
                ctx.fillStyle = `${s.tint}${(tw * 0.92).toFixed(3)})`;
                ctx.beginPath();
                ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
                ctx.fill();
            }

            // Occasional subtle shooting stars
            if (!reducedMotion && now >= nextShooterAt) {
                nextShooterAt = now + 3800 + Math.random() * 5200;
                shooters.push({
                    x: Math.random() * W * 0.75 + W * 0.1,
                    y: Math.random() * H * 0.35 + 20,
                    vx: 460 + Math.random() * 220,
                    vy: 180 + Math.random() * 140,
                    life: 1
                });
            }

            for (let i = shooters.length - 1; i >= 0; i--) {
                const st = shooters[i];
                st.x += st.vx * dt;
                st.y += st.vy * dt;
                st.life -= dt * 1.45;
                if (st.life <= 0) {
                    shooters.splice(i, 1);
                    continue;
                }
                ctx.save();
                ctx.globalAlpha = st.life * 0.75;
                const sg = ctx.createLinearGradient(st.x, st.y, st.x - st.vx * 0.12, st.y - st.vy * 0.12);
                sg.addColorStop(0, '#ecfeff');
                sg.addColorStop(1, 'rgba(16, 185, 129, 0)');
                ctx.strokeStyle = sg;
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.moveTo(st.x, st.y);
                ctx.lineTo(st.x - st.vx * 0.12, st.y - st.vy * 0.12);
                ctx.stroke();
                ctx.restore();
            }

            if (!reducedMotion) requestAnimationFrame(drawFrame);
        }

        requestAnimationFrame(drawFrame);
        if (reducedMotion) {
            window.addEventListener('resize', () => drawFrame(performance.now()));
        }
    }

    function updateGlobeViewportOffset() {
        if (!worldGlobe || typeof worldGlobe.camera !== 'function' || !globeContainer) return;
        const cam = worldGlobe.camera();
        if (!cam || typeof cam.setViewOffset !== 'function') return;
        const rect = globeContainer.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        if (!isPanelHidden && window.innerWidth > 960 && triviaPanel) {
            const pRect = triviaPanel.getBoundingClientRect();
            const offsetPx = pRect.width > 0 ? Math.round((pRect.width + 14) / 2) : 200;
            cam.setViewOffset(rect.width, rect.height, offsetPx, 0, rect.width, rect.height);
        } else if (typeof cam.clearViewOffset === 'function') {
            cam.clearViewOffset();
        }
        cam.updateProjectionMatrix();
    }

    function toggleCluePanel() {
        isPanelHidden = !isPanelHidden;
        if (triviaPanel) triviaPanel.classList.toggle('panel-hidden', isPanelHidden);
        document.body.classList.toggle('panel-hidden', isPanelHidden);
        if (btnPanelToggle) {
            btnPanelToggle.classList.toggle('active', isPanelHidden);
            const icon = btnPanelToggle.querySelector('i');
            const label = btnPanelToggle.querySelector('.btn-text-opt');
            if (icon) icon.className = isPanelHidden ? 'fa-solid fa-eye' : 'fa-solid fa-eye-slash';
            if (label) label.textContent = isPanelHidden ? 'Show Clue' : 'Hide Clue';
            btnPanelToggle.title = isPanelHidden ? 'Show Clue Drawer (Esc)' : 'Hide Clue Drawer';
        }
        updateGlobeViewportOffset();
    }

    function initGlobe() {
        if (typeof Globe !== 'function' || !window.CGGlobe || !globeContainer) {
            globeOfflineFallback.classList.add('visible');
            return;
        }
        try {
            worldGlobe = window.CGGlobe.create(globeContainer, {
                accent: '#10b981',
                autoRotate: autoRotate,
                autoRotateSpeed: 0.45,
                pov: { lat: 20, lng: 14, altitude: 2.15 },
                polygons: {
                    strokeColor: getPolygonStrokeColor,
                    capColor: getPolygonCapColor,
                    altitude: getPolygonAltitude,
                    label: formatPolygonLabel,
                    onHover: handlePolygonHover,
                    onClick: handlePolygonClick
                }
            });
            if (!worldGlobe) throw new Error('globe unavailable');
            if (typeof window.CGGlobe.dragGuard === 'function') {
                globeDrag = window.CGGlobe.dragGuard(globeContainer, 6);
            }

            const resizeGlobe = () => {
                if (!worldGlobe || !globeContainer) return;
                const rect = globeContainer.getBoundingClientRect();
                if (rect.width > 0 && rect.height > 0) {
                    worldGlobe.width(rect.width).height(rect.height);
                    updateGlobeViewportOffset();
                }
            };
            resizeGlobe();
            window.addEventListener('resize', resizeGlobe);
            if (typeof ResizeObserver === 'function') {
                new ResizeObserver(resizeGlobe).observe(globeContainer);
            }
            setTimeout(updateGlobeViewportOffset, 120);
        } catch (err) {
            worldGlobe = null;
            globeOfflineFallback.classList.add('visible');
        }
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

    // ---- Daily 5 Selection & State ----
    function buildDailyClues(dateStr) {
        const rng = mulberry32(hashSeed('earthtrivia-' + dateStr));
        const shuffled = shuffleSeeded(TRIVIA_DATA, rng);
        const picks = [];
        const usedCountries = new Set();
        // Prefer balanced categories across the 5 daily prompts
        const desiredCats = ['stats', 'landmarks', 'culture'];
        for (const cat of desiredCats) {
            const match = shuffled.find(item => item.category === cat && !usedCountries.has(item.country));
            if (match) {
                picks.push(match);
                usedCountries.add(match.country);
            }
        }
        for (const item of shuffled) {
            if (picks.length >= DAILY_COUNT) break;
            if (!usedCountries.has(item.country)) {
                picks.push(item);
                usedCountries.add(item.country);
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
        stats.daily.currentGuesses = guesses.map(g => ({
            country: g.country,
            dist: g.dist,
            dir: g.dir,
            arrow: g.arrow,
            isCorrect: g.isCorrect
        }));
        stats.daily.hintUsed = hintUsed;
        saveStats();
    }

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

    // ---- Live Trivia API + Smooth Curated Top-up ----
    function buildCuratedPool(filterCat) {
        let pool = TRIVIA_DATA.filter(item => {
            if (filterCat === 'stats') return item.category === 'stats';
            if (filterCat === 'landmarks_culture') return item.category === 'landmarks' || item.category === 'culture';
            return true;
        });
        const unused = pool.filter(item => !usedEndlessIds.has(item.id));
        if (unused.length === 0) {
            usedEndlessIds.clear();
            return shuffleSeeded(pool, Math.random);
        }
        return shuffleSeeded(unused, Math.random);
    }

    function parseOpenTdbItems(rawResults) {
        const matched = [];
        for (const q of rawResults || []) {
            const questionText = q.question || '';
            const ansText = q.correct_answer || '';
            if (!questionText || !ansText || usedLiveQuestions.has(questionText)) continue;
            const countryObj = matchCountry(ansText);
            if (!countryObj) continue;
            // Avoid clues that literally spell out the answer name
            if (normStr(questionText).includes(normStr(countryObj.name))) continue;
            usedLiveQuestions.add(questionText);
            const diff = (q.difficulty || 'medium').toUpperCase();
            matched.push({
                id: 'live-' + hashSeed(questionText),
                category: 'live',
                statBadge: `LIVE API · ${diff}`,
                clue: questionText,
                country: countryObj.name,
                aliases: countryObj.aliases || [],
                fact: `Verified Live Trivia answer: ${countryObj.name}${countryObj.continent ? ' (' + countryObj.continent + ')' : ''}.`
            });
        }
        return matched;
    }

    async function fetchLiveTriviaBatch() {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5500);
        try {
            const res = await fetch('/api/trivia?mode=endless&category=22&amount=25', { signal: controller.signal });
            clearTimeout(timer);
            if (res.ok) {
                const payload = await res.json();
                if (payload && Array.isArray(payload.results) && payload.results.length) {
                    const parsed = parseOpenTdbItems(payload.results);
                    if (parsed.length) return parsed;
                }
            }
        } catch (e) {
            clearTimeout(timer);
        }

        // Direct OpenTDB fallback (base64 encoded to avoid entity decoding issues)
        const fbController = new AbortController();
        const fbTimer = setTimeout(() => fbController.abort(), 6000);
        try {
            const res2 = await fetch('https://opentdb.com/api.php?amount=25&category=22&type=multiple&encode=base64', { signal: fbController.signal });
            clearTimeout(fbTimer);
            if (res2.ok) {
                const data2 = await res2.json();
                if (data2 && Array.isArray(data2.results)) {
                    const decoded = data2.results.map(item => ({
                        category: decodeBase64Utf8(item.category),
                        difficulty: decodeBase64Utf8(item.difficulty),
                        question: decodeBase64Utf8(item.question),
                        correct_answer: decodeBase64Utf8(item.correct_answer)
                    }));
                    return parseOpenTdbItems(decoded);
                }
            }
        } catch (e) {
            clearTimeout(fbTimer);
        }
        return [];
    }

    async function getNextEndlessClue() {
        if (currentCategory === 'live') {
            if (liveApiQueue.length < 3) {
                toastEl.textContent = 'Fetching live geography trivia...';
                const fetched = await fetchLiveTriviaBatch();
                liveApiQueue.push(...fetched);
                // Smoothly top up with curated prompts if API returned few country matches or is offline
                if (liveApiQueue.length < 4) {
                    const topUp = buildCuratedPool('all').slice(0, 6).map(item => ({
                        ...item,
                        statBadge: `${item.statBadge} · TOP-UP`
                    }));
                    liveApiQueue.push(...topUp);
                }
            }
            const next = liveApiQueue.shift();
            if (next) {
                usedEndlessIds.add(next.id);
                return next;
            }
        }

        if (endlessQueue.length === 0) {
            endlessQueue = buildCuratedPool(currentCategory);
        }
        const clue = endlessQueue.shift();
        if (clue) usedEndlessIds.add(clue.id);
        return clue;
    }

    // ---- Rendering Clue & Round State ----
    function categoryLabel(cat) {
        if (cat === 'stats') return 'World Stats';
        if (cat === 'landmarks') return 'Landmarks & Geo';
        if (cat === 'culture') return 'Culture & History';
        if (cat === 'live') return 'Live Trivia API';
        return 'World Trivia';
    }

    function renderAttemptPips() {
        attemptPipsEl.innerHTML = '';
        for (let i = 0; i < MAX_GUESSES; i++) {
            const dot = document.createElement('span');
            dot.className = 'attempt-dot';
            const g = guesses[i];
            if (g) {
                dot.classList.add(g.isCorrect ? 'used-win' : 'used-wrong');
            }
            attemptPipsEl.appendChild(dot);
        }
    }

    function renderGuessHistory() {
        guessHistoryEl.innerHTML = '';
        guesses.forEach(g => {
            const heat = getHeatTier(g.dist, g.isCorrect);
            const cObj = matchCountry(g.country);
            const flagUrl = getFlagUrl(cObj, 80);

            const row = document.createElement('div');
            row.className = `guess-item heat-${heat.tier}`;
            row.innerHTML = `
                <div class="guess-country-wrap">
                    ${flagUrl ? `<img class="guess-flag-thumb" src="${flagUrl}" alt="" onerror="this.style.display='none'">` : ''}
                    <span class="guess-name">${escapeHtml(g.country)}</span>
                </div>
                <div class="guess-metrics">
                    <span class="bearing-badge">${g.isCorrect ? '🎯 0 km' : `${escapeHtml(g.arrow)} ${escapeHtml(g.dir)} · ${g.dist.toLocaleString()} km`}</span>
                    <span class="heat-pill ${heat.tier}">${heat.label}</span>
                </div>
            `;
            guessHistoryEl.appendChild(row);
        });
    }

    function showRevealCard(won) {
        if (!targetCountry || !currentClue) return;
        revealCard.classList.add('visible');
        revealCard.classList.toggle('missed', !won);

        const flagUrl = getFlagUrl(targetCountry, 320);
        if (flagUrl) {
            revealFlag.src = flagUrl;
            revealFlag.alt = `Flag of ${targetCountry.name}`;
            revealFlag.style.display = 'block';
        } else {
            revealFlag.style.display = 'none';
        }

        revealStatus.textContent = won
            ? `SOLVED IN ${guesses.length}/${MAX_GUESSES}`
            : 'OUT OF ATTEMPTS · ANSWER REVEALED';
        revealCountry.textContent = targetCountry.name;
        revealContinent.textContent = targetCountry.continent || 'World';
        revealFact.textContent = currentClue.fact;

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
        targetCountry = clue ? matchCountry(clue.country) : null;
        guesses = restoredGuesses.slice();
        hintUsed = Boolean(restoredHint);
        roundOver = false;

        if (!clue || !targetCountry) {
            clueTextEl.textContent = 'No matching country found for this clue.';
            return;
        }

        clueCategoryBadge.textContent = categoryLabel(clue.category);
        clueStatBadge.textContent = clue.statBadge || 'WORLD FACT';
        clueTextEl.textContent = clue.clue;

        if (hintUsed) {
            btnHint.disabled = true;
            hintInlineText.textContent = `${targetCountry.continent} · Starts with "${targetCountry.name[0]}"`;
        } else {
            btnHint.disabled = false;
            hintInlineText.textContent = '';
        }

        countryInput.value = '';
        suggestionsEl.style.display = 'none';
        revealCard.classList.remove('visible', 'missed');

        // Check if restored state was already finished
        const alreadyWon = guesses.some(g => g.isCorrect);
        const alreadyLost = !alreadyWon && guesses.length >= MAX_GUESSES;
        if (alreadyWon || alreadyLost) {
            roundOver = true;
            countryInput.disabled = true;
            btnGuess.disabled = true;
            btnHint.disabled = true;
            showRevealCard(alreadyWon);
            focusGlobeOn(targetCountry, 1.75, 800);
        } else {
            countryInput.disabled = false;
            btnGuess.disabled = false;
            if (mpState.active) {
                if (mpState.mode === 'coop') {
                    mpSyncCoopTurnUI();
                } else {
                    toastEl.textContent = `Clue ${mpState.clueIndex + 1} of ${mpState.clues.length} — Click the globe or search!`;
                }
            } else {
                toastEl.textContent = currentMode === 'daily'
                    ? `Daily Clue ${dailyIndex + 1} of ${DAILY_COUNT} — Click the globe or search!`
                    : 'Pin the matching country on the 3D globe or search!';
            }
        }

        renderAttemptPips();
        renderGuessHistory();
        renderDailyPips();
        refreshGlobeAppearance();
    }

    // ---- Guess Submission ----
    function submitGuessCountry(countryObj, fromRemote = false) {
        if (roundOver || !targetCountry || !countryObj) return;

        if (mpState.active && mpState.mode === 'coop' && !fromRemote && !mpIsMyCoopTurn()) {
            const cur = mpGetCoopTurnPlayer();
            toastEl.textContent = `Wait for ${cur ? cur.name : 'teammate'}'s turn!`;
            return;
        }

        if (guesses.some(g => g.country === countryObj.name)) {
            if (!fromRemote) {
                toastEl.textContent = `${countryObj.name} was already guessed!`;
                countryInput.classList.remove('shake');
                void countryInput.offsetWidth;
                countryInput.classList.add('shake');
            }
            return;
        }

        if (mpState.active && mpState.mode === 'coop' && !fromRemote) {
            CGMP.send('coop_guess', {
                fromId: mpState.localId,
                clueIndex: mpState.clueIndex,
                countryName: countryObj.name
            });
        }

        const isCorrect = countryObj.name === targetCountry.name;
        const dist = isCorrect ? 0 : calculateDistanceKM(countryObj.lat, countryObj.lon, targetCountry.lat, targetCountry.lon);
        const brng = isCorrect ? { dir: '', arrow: '🎯' } : calculateBearing(countryObj.lat, countryObj.lon, targetCountry.lat, targetCountry.lon);

        guesses.push({
            country: countryObj.name,
            dist,
            dir: brng.dir,
            arrow: brng.arrow,
            isCorrect
        });

        countryInput.value = '';
        suggestionsEl.style.display = 'none';

        if (mpState.active && mpState.mode === 'coop') {
            mpState.coopTurn++;
        }

        if (isCorrect) {
            roundOver = true;
            countryInput.disabled = true;
            btnGuess.disabled = true;
            btnHint.disabled = true;
            Sound.win();
            toastEl.textContent = `Spot on! ${targetCountry.name} pinned!`;
            focusGlobeOn(targetCountry, 1.7, 1050);
            finishClue(true);
        } else if (guesses.length >= MAX_GUESSES) {
            roundOver = true;
            countryInput.disabled = true;
            btnGuess.disabled = true;
            btnHint.disabled = true;
            Sound.lose();
            toastEl.textContent = `Out of tries — it was ${targetCountry.name}.`;
            focusGlobeOn(targetCountry, 1.75, 1100);
            finishClue(false);
        } else {
            Sound.guess();
            const remaining = MAX_GUESSES - guesses.length;
            toastEl.textContent = `${countryObj.name}: ${brng.arrow} ${brng.dir} · ${dist.toLocaleString()} km (${remaining} ${remaining === 1 ? 'try' : 'tries'} left)`;
            focusGlobeOn(countryObj, 2.1, 700);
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
        refreshGlobeAppearance();
    }

    function finishClue(won) {
        if (mpState.active) {
            const pts = won ? Math.max(20, 120 - guesses.length * 20 - (hintUsed ? 10 : 0)) : 0;
            mpState.results[mpState.clueIndex] = {
                id: currentClue.id,
                country: targetCountry.name,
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
                country: targetCountry.name,
                won,
                guessesCount: guesses.length,
                hintUsed,
                guesses: guesses.map(g => ({
                    country: g.country,
                    dist: g.dist,
                    dir: g.dir,
                    arrow: g.arrow,
                    isCorrect: g.isCorrect
                }))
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

        COUNTRIES.forEach(c => {
            const nName = normStr(c.name);
            const matchedAlias = (c.aliases || []).find(al => normStr(al).startsWith(q)) ||
                (c.aliases || []).find(al => normStr(al).includes(q)) || '';
            if (nName.startsWith(q)) {
                starts.push({ country: c, viaAlias: '' });
            } else if (matchedAlias && normStr(matchedAlias).startsWith(q)) {
                starts.push({ country: c, viaAlias: matchedAlias });
            } else if (nName.includes(q) || matchedAlias) {
                contains.push({ country: c, viaAlias: matchedAlias });
            }
        });

        return starts.concat(contains).slice(0, 8);
    }

    function renderSuggestions() {
        const val = countryInput.value;
        currentMatches = findAutocompleteMatches(val);
        suggestionsEl.innerHTML = '';
        suggestionActiveIndex = currentMatches.length ? 0 : -1;

        if (!currentMatches.length || roundOver) {
            suggestionsEl.style.display = 'none';
            return;
        }

        currentMatches.forEach((item, idx) => {
            const row = document.createElement('div');
            row.className = 'suggestion-item' + (idx === suggestionActiveIndex ? ' active' : '');
            const flagUrl = getFlagUrl(item.country, 40);
            const info = document.createElement('div');
            info.className = 'suggestion-info';
            if (flagUrl) {
                const img = document.createElement('img');
                img.src = flagUrl;
                img.alt = '';
                img.onerror = function () { this.style.display = 'none'; };
                info.appendChild(img);
            }
            const nameSpan = document.createElement('span');
            nameSpan.textContent = item.country.name;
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
            hint.textContent = idx === 0 ? 'Enter' : item.country.continent || 'Select';
            row.appendChild(hint);

            row.addEventListener('mousedown', (e) => {
                e.preventDefault();
                submitGuessCountry(item.country);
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
        const exact = matchCountry(countryInput.value);
        if (exact) {
            submitGuessCountry(exact);
            return;
        }
        if (currentMatches.length && suggestionActiveIndex >= 0 && currentMatches[suggestionActiveIndex]) {
            submitGuessCountry(currentMatches[suggestionActiveIndex].country);
            return;
        }
        toastEl.textContent = 'Country not recognized — pick a suggestion or click the globe.';
        countryInput.classList.remove('shake');
        void countryInput.offsetWidth;
        countryInput.classList.add('shake');
    }

    // ---- Modals & Share ----
    function buildDailyShareText() {
        if (!stats.daily) return '';
        const solvedCount = stats.daily.results.filter(r => r && r.won).length;
        const lines = [`🌍 Earth Trivia · ${stats.daily.date} · ${solvedCount}/${DAILY_COUNT} (🔥${stats.currentStreak})`];
        stats.daily.results.forEach((r, idx) => {
            if (!r) return;
            const squares = (r.guesses || []).map(g => {
                if (g.isCorrect) return '🟩';
                const tier = getHeatTier(g.dist, false).tier;
                if (tier === 'close') return '🟨';
                if (tier === 'warm') return '🟧';
                return '🟥';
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
                if (g.isCorrect) return '🟩';
                const tier = getHeatTier(g.dist, false).tier;
                return tier === 'close' ? '🟨' : tier === 'warm' ? '🟧' : '🟥';
            }).join('');
            const row = document.createElement('div');
            row.className = 'summary-row';
            row.innerHTML = `<span class="summary-country">${idx + 1}. ${escapeHtml(r.country)}</span><span class="summary-pips">${squares} ${r.won ? r.guessesCount : 'X'}/${MAX_GUESSES}${r.hintUsed ? ' 💡' : ''}</span>`;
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
    async function switchMode(mode) {
        if (mpState.active) {
            toastEl.textContent = 'Leave multiplayer match to switch solo modes.';
            return;
        }
        if (mode === currentMode) return;
        const reqId = ++endlessReqSeq;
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
                const restoredGuesses = (lastRes && lastRes.guesses ? lastRes.guesses : d.currentGuesses) || [];
                loadClue(dailyClues[dailyIndex], d.currentGuesses.length ? d.currentGuesses : restoredGuesses, d.hintUsed);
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
            const next = await getNextEndlessClue();
            if (reqId !== endlessReqSeq || currentMode !== 'endless' || mpState.active) return;
            loadClue(next);
        }
    }

    async function switchEndlessCategory(cat) {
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
            await switchMode('endless');
        } else {
            const reqId = ++endlessReqSeq;
            const next = await getNextEndlessClue();
            if (reqId !== endlessReqSeq || currentMode !== 'endless' || mpState.active) return;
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
            if (roundOver || hintUsed || !targetCountry) return;
            hintUsed = true;
            btnHint.disabled = true;
            hintInlineText.textContent = `${targetCountry.continent} · Starts with "${targetCountry.name[0]}"`;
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

        btnGlobeRotate.addEventListener('click', () => {
            autoRotate = !autoRotate;
            btnGlobeRotate.classList.toggle('active', autoRotate);
            if (worldGlobe) worldGlobe.controls().autoRotate = autoRotate;
        });

        btnGlobeReset.addEventListener('click', () => {
            if (!worldGlobe) return;
            worldGlobe.pointOfView({ lat: 20, lng: 14, altitude: 2.15 }, 800);
        });

        if (btnPanelToggle) {
            btnPanelToggle.addEventListener('click', toggleCluePanel);
        }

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

        countryInput.addEventListener('input', renderSuggestions);
        countryInput.addEventListener('focus', () => {
            if (countryInput.value.trim()) renderSuggestions();
        });
        countryInput.addEventListener('blur', () => {
            setTimeout(() => { suggestionsEl.style.display = 'none'; }, 140);
        });
        countryInput.addEventListener('keydown', (e) => {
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
                    countryInput.value = pick.country.name;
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

        btnNextClue.addEventListener('click', async () => {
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
                const reqId = ++endlessReqSeq;
                btnNextClue.disabled = true;
                try {
                    const next = await getNextEndlessClue();
                    if (reqId !== endlessReqSeq || currentMode !== 'endless' || mpState.active) return;
                    loadClue(next);
                } finally {
                    if (reqId === endlessReqSeq && !mpState.active) {
                        btnNextClue.disabled = false;
                    }
                }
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

    // ---- Bootstrap ----
    async function init() {
        loadStats();
        updateHud();
        buildFallbackCountries();
        bindEvents();
        initSpaceBackdrop();
        initGlobe();
        updateDailyCountdown();
        setInterval(() => {
            updateDailyCountdown();
            const today = getLocalDateStr();
            if (today !== currentDailyDate) {
                currentDailyDate = today;
                if (!isMpActive() && currentMode === 'daily' && assetsReady && TRIVIA_DATA.length > 0) {
                    ensureDailyState();
                    if (dailyClues.length > 0) {
                        dailyIndex = 0;
                        loadClue(dailyClues[0], [], false);
                    }
                }
            }
        }, 1000);

        const [triviaRes, geoRes] = await Promise.allSettled([
            fetch(DATA_URL).then(r => {
                if (!r.ok) throw new Error('Failed to load trivia dataset');
                return r.json();
            }),
            fetch(GEOJSON_URL).then(r => {
                if (!r.ok) throw new Error('Failed to load Natural Earth GeoJSON');
                return r.json();
            })
        ]);

        if (triviaRes.status === 'fulfilled' && Array.isArray(triviaRes.value)) {
            TRIVIA_DATA = triviaRes.value;
        }

        if (geoRes.status === 'fulfilled' && geoRes.value && Array.isArray(geoRes.value.features)) {
            geoJsonFeatures = geoRes.value.features;
            const parsedCountries = geoJsonFeatures.map(f => {
                const p = f.properties || {};
                const bbox = f.bbox || [0, 0, 0, 0];
                const lon = typeof p.LABEL_X === 'number' ? p.LABEL_X : ((bbox[0] + bbox[2]) / 2 || 0);
                const lat = typeof p.LABEL_Y === 'number' ? p.LABEL_Y : ((bbox[1] + bbox[3]) / 2 || 0);
                const iso2 = (p.ISO_A2_EH && p.ISO_A2_EH !== '-99') ? p.ISO_A2_EH : (p.ISO_A2 && p.ISO_A2 !== '-99' ? p.ISO_A2 : '');
                return {
                    name: p.NAME || p.ADMIN,
                    admin: p.ADMIN || p.NAME,
                    lat,
                    lon,
                    iso2,
                    continent: p.CONTINENT || 'World',
                    aliases: [],
                    feature: f
                };
            }).filter(c => c.name);
            buildCountryIndex(parsedCountries);
            if (worldGlobe) {
                worldGlobe.polygonsData(geoJsonFeatures);
                refreshGlobeAppearance();
            }
        }

        attachCuratedAliases();
        assetsReady = true;

        if (TRIVIA_DATA.length > 0) {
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
            countryInput.disabled = true;
            btnGuess.disabled = true;
            btnHint.disabled = true;
            clueTextEl.textContent = 'Could not load Earth Trivia dataset. Please reload the page.';
        }
    }

    // ---- Multiplayer Match Logic (CGMP 2-4P) ----
    function buildMpClues(ctx) {
        const sorted = TRIVIA_DATA.slice().sort((a, b) => String(a.id).localeCompare(String(b.id)));
        const rng = (ctx && ctx.rng) || mulberry32(hashSeed(String((ctx && ctx.seed) || 'earthtrivia')));
        const shuffled = shuffleSeeded(sorted, rng);
        const picks = [];
        const usedCountries = new Set();
        const desiredCats = ['stats', 'landmarks', 'culture'];
        for (const cat of desiredCats) {
            const match = shuffled.find(item => item.category === cat && !usedCountries.has(item.country) && matchCountry(item.country));
            if (match) {
                picks.push(match);
                usedCountries.add(match.country);
            }
        }
        for (const item of shuffled) {
            if (picks.length >= MP_CLUE_COUNT) break;
            if (!usedCountries.has(item.country) && matchCountry(item.country)) {
                picks.push(item);
                usedCountries.add(item.country);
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
        const statsRows = [
            { label: 'Clues Solved', value: `${solvedCount} / ${total}` },
            { label: 'Win Target', value: `${MP_COOP_WIN_SOLVED}+ solved` },
            { label: 'Squad', value: mpState.players.map(p => p.name).join(', ') }
        ];
        CGMP.showResult({
            outcome: won ? 'coop-win' : 'coop-loss',
            title: won ? 'Global Trivia Victory!' : 'Short of Target',
            subtitle: won
                ? `Your team pinned ${solvedCount}/${total} countries together!`
                : `Team solved ${solvedCount}/${total} clues (${MP_COOP_WIN_SOLVED} needed).`,
            stats: statsRows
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
                ? 'Earth Trivia Champion!'
                : outcome === 'draw'
                    ? 'Tied Finish!'
                    : `${winners[0] ? winners[0].name : 'Opponent'} Wins!`;
            const statsRows = mpState.players.slice().sort((a, b) => b.score - a.score || b.solvedCount - a.solvedCount).map(p => ({
                label: p.name + (p.active ? '' : ' (left)'),
                value: `${p.score} pts (${p.solvedCount}/${mpState.clues.length})`
            }));
            CGMP.showResult({
                outcome,
                title,
                subtitle: `${mpState.clues.length} seeded world trivia clues`,
                stats: statsRows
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
            id: 'earthtrivia',
            name: 'Earth Trivia',
            href: 'wordGames/earthtrivia.html',
            mountTarget: '.header-controls',
            maxPlayers: 4,
            modes: [
                { id: 'versus', label: '2-4P 5-Clue Globe Trivia', desc: 'Race across 5 seeded world clues. Fewer guesses earn more points!' },
                { id: 'coop', label: '2-4P Co-op Shared Budget', desc: 'Take turns with a shared 4-guess budget per clue. Solve 3/5+ to win!' }
            ],
            isAssetsReady: () => assetsReady && TRIVIA_DATA.length >= MP_CLUE_COUNT && COUNTRIES.length > 0,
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
                    const country = matchCountry(payload.countryName);
                    if (country) submitGuessCountry(country, true);
                } else if (type === 'coop_hint' && mpState.mode === 'coop') {
                    if (Number(payload.clueIndex) === mpState.clueIndex && !hintUsed && targetCountry) {
                        hintUsed = true;
                        btnHint.disabled = true;
                        hintInlineText.textContent = `${targetCountry.continent} · Starts with "${targetCountry.name[0]}"`;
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
                        title: mpState.mode === 'coop' ? 'Teammate Disconnected' : 'Victory by Forfeit',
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
                    const reqId = ++endlessReqSeq;
                    getNextEndlessClue().then(next => {
                        if (reqId !== endlessReqSeq || currentMode !== 'endless' || mpState.active) return;
                        loadClue(next);
                    });
                }
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
