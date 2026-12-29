// --- Silver Palacedle · Audio & Motion Helpers (CG Shell Only) ---
function playSfx(type) {
    if (window.CG && typeof window.CG.sfx === 'function') {
        window.CG.sfx(type);
    }
}

function isMotionOn() {
    return !window.CG || window.CG.getTheme().motion === 'on';
}

function debounce(fn, wait = 150) {
    let t;
    return function (...args) {
        clearTimeout(t);
        t = setTimeout(() => fn.apply(this, args), wait);
    };
}

// --- Constants & Dataset ---
const CHARACTERS_URL = '../data/silverpalace_characters.json';

const REACTOR_ICONS = {
    'Ignis': 'https://static.wikia.nocookie.net/silverpalace/images/e/e2/Element_ignis.png',
    'Gravitas': 'https://static.wikia.nocookie.net/silverpalace/images/3/3b/Element_gravitas.png',
    'Fulmen': 'https://static.wikia.nocookie.net/silverpalace/images/7/7d/Element_fulmen.png',
    'Glacies': 'https://static.wikia.nocookie.net/silverpalace/images/8/8c/Element_glacies.png',
    'Radiatio': 'https://static.wikia.nocookie.net/silverpalace/images/b/bf/Element_radiatio.png',
    'Alba': 'https://static.wikia.nocookie.net/silverpalace/images/b/bf/Element_alba.png',
    'Ferrugo': 'https://static.wikia.nocookie.net/silverpalace/images/d/d9/Element_ferrugo.png'
};
const STATS_KEY = 'silverpalacedle_stats';
const ENDLESS_KEY = 'silverpalacedle_endless_stats';
const MAX_GUESSES = 8;

const REACTORS = ['Ignis', 'Gravitas', 'Fulmen', 'Glacies', 'Radiatio', 'Alba', 'Ferrugo'];
const ARCHETYPES = ['Striker', 'Support', 'Breaker', 'Sustain'];

const REACTOR_COLORS = {
    Ignis: '#ef4444',
    Gravitas: '#8b5cf6',
    Fulmen: '#eab308',
    Glacies: '#0ea5e9',
    Radiatio: '#f59e0b',
    Alba: '#e2e8f0',
    Ferrugo: '#78716c'
};

const ATTR_ICONS = {
    gender: 'fa-venus-mars',
    attribute: 'fa-atom',
    role: 'fa-crosshairs',
    archetype: 'fa-shield-halved',
    rarity: 'fa-star',
    banner: 'fa-ticket',
    releaseVersion: 'fa-code-branch'
};

const ATTR_STATUS_ICONS = {
    correct: 'fa-check',
    partial: 'fa-circle-half-stroke',
    wrong: 'fa-xmark'
};

// --- State ---
let CHARACTERS = [];
let TARGET_CHARACTER = null;
let TODAY_DATE_STR = getLocalDateStr();
let guessesHistory = [];
let gameOver = false;
let currentMatches = [];
let suggestionActiveIndex = -1;
let lastGameWon = false;
let gameMode = 'daily';
let gameType = 'classic'; // 'classic', 'quote', or 'splash'
let endlessRound = 1;
let currentQuote = null;
let activeReactor = null;
let activeArchetype = null;
let confettiAnimId = null;

function getLocalDateStr(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// --- DOM Elements ---
const filterBarEl = document.getElementById('filter-bar');
const inputEl = document.getElementById('character-input');
const inputWrapper = document.getElementById('input-wrapper');
const btnGuess = document.getElementById('btn-guess');
const suggestionsEl = document.getElementById('suggestions');
const guessesContainer = document.getElementById('guesses-container');
const toastEl = document.getElementById('toast');
const hintBox = document.getElementById('hint-box');
const traitHelperEl = document.getElementById('trait-helper');
const btnMusic = document.getElementById('btn-music');
const bgMusic = document.getElementById('bg-music');
const btnStats = document.getElementById('btn-stats');
const btnHelp = document.getElementById('btn-help');
const btnDailyMode = document.getElementById('btn-daily-mode');
const btnEndlessMode = document.getElementById('btn-endless-mode');
const endlessCounterEl = document.getElementById('endless-counter');
const endlessRoundEl = document.getElementById('endless-round');
const endlessStreakEl = document.getElementById('endless-streak');
const endlessBestEl = document.getElementById('endless-best');
const countdownBar = document.getElementById('countdown-bar');
const countdownEl = document.getElementById('countdown');

const victoryModal = document.getElementById('victory-modal');
const gameoverModal = document.getElementById('gameover-modal');
const statsModal = document.getElementById('stats-modal');
const helpModal = document.getElementById('help-modal');

const statStreakEl = document.getElementById('stat-streak');
const statMaxStreakEl = document.getElementById('stat-max-streak');
const statWinrateEl = document.getElementById('stat-winrate');

// Victory modal elements
const winAvatar = document.getElementById('win-avatar');
const winName = document.getElementById('win-name');
const winTitle = document.getElementById('win-title');
const winGender = document.getElementById('win-gender');
const winReactor = document.getElementById('win-reactor');
const winRole = document.getElementById('win-role');
const winArchetype = document.getElementById('win-archetype');
const winRarity = document.getElementById('win-rarity');
const winBanner = document.getElementById('win-banner');
const winVersion = document.getElementById('win-version');
const winEmojiGrid = document.getElementById('win-emoji-grid');
const winOtherModesEl = document.getElementById('win-other-modes');
const guessDistributionEl = document.getElementById('guess-distribution');
const btnNextRound = document.getElementById('btn-next-round');
const btnShare = document.getElementById('btn-share');
const btnCloseWin = document.getElementById('btn-close-win');

// Game over modal elements
const loseAvatar = document.getElementById('lose-avatar');
const loseName = document.getElementById('lose-name');
const loseTitle = document.getElementById('lose-title');
const loseGender = document.getElementById('lose-gender');
const loseReactor = document.getElementById('lose-reactor');
const loseRole = document.getElementById('lose-role');
const loseArchetype = document.getElementById('lose-archetype');
const loseRarity = document.getElementById('lose-rarity');
const loseBanner = document.getElementById('lose-banner');
const loseVersion = document.getElementById('lose-version');
const loseEmojiGrid = document.getElementById('lose-emoji-grid');
const loseOtherModesEl = document.getElementById('lose-other-modes');
const btnNextRoundLose = document.getElementById('btn-next-round-lose');
const btnFooterNextRound = document.getElementById('btn-footer-next-round');
const btnTypeClassic = document.getElementById('btn-type-classic');
const btnTypeQuote = document.getElementById('btn-type-quote');
const btnTypeSplash = document.getElementById('btn-type-splash');
const tableScrollWrapper = document.querySelector('.table-scroll-wrapper');
const quoteStageEl = document.getElementById('quote-stage');
const quoteSpeakerEl = document.getElementById('quote-speaker');
const quoteTextEl = document.getElementById('quote-text');
const quoteContextEl = document.getElementById('quote-context');
const quoteMetaEl = document.getElementById('quote-meta');
const quoteHintsEl = document.getElementById('quote-hints');
const quoteGuessListEl = document.getElementById('quote-guess-list');
const splashStageEl = document.getElementById('splash-stage');
const splashCanvas = document.getElementById('splash-canvas');
const splashClarityEl = document.getElementById('splash-clarity');
const splashGuessesLeftEl = document.getElementById('splash-guesses-left');
const splashHintsEl = document.getElementById('splash-hints');
const splashGuessListEl = document.getElementById('splash-guess-list');
let splashImgObj = null;
let splashImgSrc = '';
const SPLASH_PIXEL_LEVELS = [5, 7, 10, 13, 18, 24, 32, 44];
const btnShareLose = document.getElementById('btn-share-lose');
const btnCloseLose = document.getElementById('btn-close-lose');

// Stats modal elements
const statsPlayedEl = document.getElementById('stats-played');
const statsWonEl = document.getElementById('stats-won');
const statsStreakEl = document.getElementById('stats-streak');
const statsMaxStreakEl2 = document.getElementById('stats-max-streak');
const statsEndlessStreakEl = document.getElementById('stats-endless-streak');
const statsEndlessBestEl = document.getElementById('stats-endless-best');
const statsDistributionEl = document.getElementById('stats-distribution');
const btnCloseStats = document.getElementById('btn-close-stats');

// Help modal
const btnCloseHelp = document.getElementById('btn-close-help');

// --- Stats System ---
function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function isEditableTarget(el) {
    if (!el || el.nodeType !== 1) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

function sanitizeNonNegInt(v) {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

function getYesterdayDateStr(todayStr) {
    const parts = String(todayStr || '').split('-').map(Number);
    if (parts.length === 3 && parts.every(Number.isFinite)) {
        return getLocalDateStr(new Date(parts[0], parts[1] - 1, parts[2] - 1));
    }
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return getLocalDateStr(d);
}

function getStats() {
    const defaultStats = {
        played: 0,
        won: 0,
        currentStreak: 0,
        maxStreak: 0,
        distribution: [0, 0, 0, 0, 0, 0, 0, 0],
        lastPlayedDate: null
    };
    try {
        const saved = JSON.parse(localStorage.getItem(STATS_KEY));
        if (saved && typeof saved === 'object') {
            defaultStats.played = sanitizeNonNegInt(saved.played);
            defaultStats.won = sanitizeNonNegInt(saved.won);
            defaultStats.currentStreak = sanitizeNonNegInt(saved.currentStreak);
            defaultStats.maxStreak = Math.max(defaultStats.currentStreak, sanitizeNonNegInt(saved.maxStreak));
            if (Array.isArray(saved.distribution) && saved.distribution.length === MAX_GUESSES) {
                defaultStats.distribution = saved.distribution.map(sanitizeNonNegInt);
            }
            if (typeof saved.lastPlayedDate === 'string') {
                defaultStats.lastPlayedDate = saved.lastPlayedDate;
            }
        }
        return defaultStats;
    } catch (e) {
        return defaultStats;
    }
}

function saveStats(stats) {
    try {
        localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    } catch (e) { /* ignore */ }
}

function getEndlessStats() {
    const def = { streak: 0, best: 0 };
    try {
        const saved = JSON.parse(localStorage.getItem(ENDLESS_KEY));
        if (saved && typeof saved === 'object') {
            def.streak = sanitizeNonNegInt(saved.streak);
            def.best = Math.max(def.streak, sanitizeNonNegInt(saved.best));
        }
        return def;
    } catch (e) {
        return def;
    }
}

function saveEndlessStats(es) {
    if (window.CGMP && CGMP.isActive()) return;
    try {
        localStorage.setItem(ENDLESS_KEY, JSON.stringify(es));
    } catch (e) { /* ignore */ }
}

function updateEndlessHUD() {
    const es = getEndlessStats();
    endlessRoundEl.textContent = endlessRound;
    endlessStreakEl.textContent = es.streak;
    endlessBestEl.textContent = es.best;
}

function recordEndlessResult(won) {
    const es = getEndlessStats();
    if (won) {
        es.streak++;
        es.best = Math.max(es.best, es.streak);
    } else {
        es.streak = 0;
    }
    saveEndlessStats(es);
    updateEndlessHUD();
}

function updateStatsDisplay() {
    const stats = getStats();
    statStreakEl.textContent = stats.currentStreak;
    statMaxStreakEl.textContent = stats.maxStreak;
    const winRate = stats.played > 0 ? Math.round((stats.won / stats.played) * 100) : 0;
    statWinrateEl.textContent = winRate + '%';
    updateEndlessHUD();
}

function recordGameResult(won, guessesUsed) {
    if (window.CGMP && CGMP.isActive()) return;
    const stats = getStats();
    const today = TODAY_DATE_STR;
    if (stats.lastPlayedDate === today) return;

    stats.played++;
    if (won) {
        stats.won++;
        const yesterday = getYesterdayDateStr(today);
        stats.currentStreak = (stats.lastPlayedDate === yesterday) ? stats.currentStreak + 1 : 1;
        stats.maxStreak = Math.max(stats.maxStreak, stats.currentStreak);
        if (guessesUsed >= 1 && guessesUsed <= MAX_GUESSES) {
            stats.distribution[guessesUsed - 1]++;
        }
    } else {
        stats.currentStreak = 0;
    }
    stats.lastPlayedDate = today;
    saveStats(stats);
    updateStatsDisplay();
}

// --- Countdown Timer ---
function updateCountdown() {
    const todayStr = getLocalDateStr();
    if (todayStr !== TODAY_DATE_STR) {
        TODAY_DATE_STR = todayStr;
        if (gameMode === 'daily') resetToDaily();
    }
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setHours(24, 0, 0, 0);
    const diff = tomorrow - now;
    const hours = Math.floor(diff / 3600000);
    const minutes = Math.floor((diff % 3600000) / 60000);
    const seconds = Math.floor((diff % 60000) / 1000);
    countdownEl.textContent = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

// --- Comparison & Share Helpers ---
function compareAttribute(key, val1, val2) {
    if (val1 === val2) return 'correct';
    if (key === 'role') {
        const words1 = String(val1).trim().toLowerCase().split(/\s+/);
        const words2 = String(val2).trim().toLowerCase().split(/\s+/);
        if (words1.some(w => words2.includes(w))) return 'partial';
    }
    return 'wrong';
}

function parseVersion(version) {
    if (!version || version === 'Unknown') return NaN;
    const match = String(version).trim().match(/^v?(\d+)(?:\.(\d+))?/i);
    if (!match) return NaN;
    return parseInt(match[1], 10) * 100 + parseInt(match[2] || '0', 10);
}

function getVersionDirection(guessVersion, targetVersion) {
    const g = parseVersion(guessVersion);
    const t = parseVersion(targetVersion);
    if (isNaN(g) || isNaN(t)) return null;
    if (g < t) return 'higher';
    if (g > t) return 'lower';
    return null;
}

function getEmojiGridRows() {
    if (gameType === 'quote' || gameType === 'splash') {
        const row = guessesHistory.map(n => n === TARGET_CHARACTER.name ? '🟩' : '🟥').join('');
        return row ? [row] : [];
    }
    const attrKeys = ['gender', 'attribute', 'archetype', 'rarity', 'releaseVersion', 'banner'];
    return guessesHistory.map(charName => {
        const char = CHARACTERS.find(c => c.name === charName);
        if (!char) return '';
        return attrKeys.map(key => {
            const status = compareAttribute(key, char[key], TARGET_CHARACTER[key]);
            if (status === 'correct') return '🟩';
            if (status === 'partial') return '🟨';
            return '⬛';
        }).join('');
    }).filter(Boolean);
}

function buildShareText() {
    return window.location.href.split(/[?#]/)[0];
}

function renderEmojiGridPreview(container) {
    if (!container) return;
    const rows = getEmojiGridRows();
    container.innerHTML = rows.join('<br>');
    container.style.display = rows.length ? 'block' : 'none';
}

async function shareResults(btn, won) {
    playSfx('click');
    const text = buildShareText(won);
    try {
        await navigator.clipboard.writeText(text);
    } catch (e) {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
    }
    btn.classList.add('copied');
    btn.innerHTML = '<i class="fa-solid fa-check"></i> Copied!';
    if (window.CG) window.CG.toast('Share grid copied to clipboard!');
    setTimeout(() => {
        btn.classList.remove('copied');
        btn.innerHTML = '<i class="fa-solid fa-share-nodes"></i> Share';
    }, 2000);
}

// --- Background Music Control ---
window.AtelierMedia.initMusic({
    key: 'silverpalacedle',
    button: btnMusic,
    audio: bgMusic,
    baseScale: 0.14,
    fallbackScale: 0.08,
    onPlaying: () => { if (toastEl) toastEl.textContent = "Guess today's mystery character!"; },
    onBlocked: () => { if (toastEl) toastEl.textContent = 'Click anywhere on the page to enable audio.'; },
    onError: () => { if (toastEl) toastEl.textContent = 'Background music failed to load.'; }
});

// --- Modal Helpers ---
function showModal(modal) {
    if (!modal) return;
    modal.classList.add('active');
}

function hideModal(modal) {
    if (!modal) return;
    modal.classList.remove('active');
}

// --- Confetti (Motion-gated) ---
function stopConfetti() {
    if (confettiAnimId) {
        cancelAnimationFrame(confettiAnimId);
        confettiAnimId = null;
    }
    const canvas = document.getElementById('confetti-canvas');
    if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
}

function runConfetti() {
    if (!isMotionOn()) return;
    const canvas = document.getElementById('confetti-canvas');
    if (!canvas || !victoryModal) return;

    const rect = victoryModal.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.style.width = rect.width + 'px';
    canvas.style.height = rect.height + 'px';
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const width = rect.width;
    const height = rect.height;

    const pieces = Array.from({ length: 140 }, () => ({
        x: Math.random() * width,
        y: Math.random() * height - height,
        size: Math.random() * 12 + 6,
        color: ['#d4a359', '#ef4444', '#8b5cf6', '#0ea5e9', '#eab308', '#cbd5e1'][Math.floor(Math.random() * 6)],
        speedY: Math.random() * 120 + 80,
        speedX: (Math.random() - 0.5) * 120,
        rotation: Math.random() * 360,
        rotationSpeed: (Math.random() - 0.5) * 360
    }));

    let lastTime = performance.now();

    function draw(now) {
        if (!isMotionOn() || !victoryModal.classList.contains('active')) {
            confettiAnimId = null;
            ctx.clearRect(0, 0, width, height);
            return;
        }
        const dt = Math.min(100, now - lastTime) / 1000;
        lastTime = now;
        ctx.clearRect(0, 0, width, height);

        for (let i = 0; i < pieces.length; i++) {
            const p = pieces[i];
            p.y += p.speedY * dt;
            p.x += p.speedX * dt;
            p.rotation += p.rotationSpeed * dt;

            if (p.y > height + 20) {
                p.y = -20;
                p.x = Math.random() * width;
            }

            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate((p.rotation * Math.PI) / 180);
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
            ctx.restore();
        }

        confettiAnimId = requestAnimationFrame(draw);
    }

    if (confettiAnimId) cancelAnimationFrame(confettiAnimId);
    confettiAnimId = requestAnimationFrame(draw);
}

if (window.CG) {
    window.CG.onThemeChange((theme) => {
        if (theme.motion !== 'on') stopConfetti();
    });
}

// --- Guess Distribution Display ---
function renderGuessDistribution(container, stats, highlightGuess = null) {
    container.innerHTML = '';
    const maxCount = Math.max(...stats.distribution, 1);
    for (let i = 0; i < MAX_GUESSES; i++) {
        const row = document.createElement('div');
        row.className = 'dist-row';
        const label = document.createElement('span');
        label.className = 'dist-label';
        label.textContent = i + 1;
        const bar = document.createElement('div');
        bar.className = 'dist-bar' + (highlightGuess === i + 1 ? ' highlight' : '');
        const count = stats.distribution[i] || 0;
        bar.textContent = count;
        bar.style.width = Math.max(20, (count / maxCount) * 100) + '%';
        row.appendChild(label);
        row.appendChild(bar);
        container.appendChild(row);
    }
}

// --- Filter Chips (Reactor & Archetype) ---
function buildFilterBar() {
    if (!filterBarEl) return;
    filterBarEl.innerHTML = '';

    REACTORS.forEach((reactor) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'filter-chip';
        btn.dataset.filterType = 'reactor';
        btn.dataset.filterValue = reactor;
        btn.setAttribute('aria-pressed', 'false');

        const dot = document.createElement('span');
        dot.className = 'reactor-dot';
        dot.style.background = REACTOR_COLORS[reactor] || '#94a3b8';

        const lbl = document.createElement('span');
        lbl.textContent = reactor;

        btn.appendChild(dot);
        btn.appendChild(lbl);
        btn.addEventListener('click', () => {
            if (gameOver) return;
            playSfx('click');
            activeReactor = activeReactor === reactor ? null : reactor;
            syncFilterChips();
            handleAutocomplete(true);
        });
        filterBarEl.appendChild(btn);
    });

    const div = document.createElement('span');
    div.className = 'filter-divider';
    div.setAttribute('aria-hidden', 'true');
    filterBarEl.appendChild(div);

    ARCHETYPES.forEach((arch) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'filter-chip';
        btn.dataset.filterType = 'archetype';
        btn.dataset.filterValue = arch;
        btn.setAttribute('aria-pressed', 'false');
        btn.textContent = arch;
        btn.addEventListener('click', () => {
            if (gameOver) return;
            playSfx('click');
            activeArchetype = activeArchetype === arch ? null : arch;
            syncFilterChips();
            handleAutocomplete(true);
        });
        filterBarEl.appendChild(btn);
    });

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'filter-chip clear-btn';
    clearBtn.id = 'btn-clear-filters';
    clearBtn.setAttribute('aria-label', 'Clear character filters');
    clearBtn.innerHTML = '<i class="fa-solid fa-xmark"></i> Clear';
    clearBtn.addEventListener('click', () => {
        playSfx('click');
        activeReactor = null;
        activeArchetype = null;
        syncFilterChips();
        handleAutocomplete(false);
    });
    filterBarEl.appendChild(clearBtn);
}

function syncFilterChips() {
    if (!filterBarEl) return;
    filterBarEl.querySelectorAll('.filter-chip[data-filter-type="reactor"]').forEach((btn) => {
        const on = btn.dataset.filterValue === activeReactor;
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-pressed', String(on));
    });
    filterBarEl.querySelectorAll('.filter-chip[data-filter-type="archetype"]').forEach((btn) => {
        const on = btn.dataset.filterValue === activeArchetype;
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-pressed', String(on));
    });
    const clearBtn = document.getElementById('btn-clear-filters');
    if (clearBtn) {
        clearBtn.classList.toggle('visible', Boolean(activeReactor || activeArchetype));
    }
}

// --- Modal Events ---
btnStats.addEventListener('click', () => {
    playSfx('click');
    const stats = getStats();
    const es = getEndlessStats();
    statsPlayedEl.textContent = stats.played;
    statsWonEl.textContent = stats.won;
    statsStreakEl.textContent = stats.currentStreak;
    statsMaxStreakEl2.textContent = stats.maxStreak;
    statsEndlessStreakEl.textContent = es.streak;
    statsEndlessBestEl.textContent = es.best;
    renderGuessDistribution(statsDistributionEl, stats);
    showModal(statsModal);
});

btnCloseStats.addEventListener('click', () => {
    playSfx('click');
    hideModal(statsModal);
});

btnHelp.addEventListener('click', () => {
    playSfx('click');
    showModal(helpModal);
});

btnCloseHelp.addEventListener('click', () => {
    playSfx('click');
    hideModal(helpModal);
});

btnCloseWin.addEventListener('click', () => {
    playSfx('click');
    hideModal(victoryModal);
    stopConfetti();
});

btnShare.addEventListener('click', () => shareResults(btnShare, true));
btnCloseLose.addEventListener('click', () => {
    playSfx('click');
    hideModal(gameoverModal);
});
btnShareLose.addEventListener('click', () => shareResults(btnShareLose, false));

// Close modals on backdrop click
[victoryModal, gameoverModal, statsModal, helpModal].forEach((modal) => {
    if (!modal) return;
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            playSfx('click');
            hideModal(modal);
            if (modal === victoryModal) stopConfetti();
        }
    });
});

// --- Mode Switching ---
function setGameMode(mode) {
    gameMode = mode;
    playSfx('click');
    if (mode === 'daily') {
        btnDailyMode.classList.add('active');
        btnEndlessMode.classList.remove('active');
        endlessCounterEl.classList.remove('visible');
        if (countdownBar) countdownBar.style.display = 'flex';
        inputEl.placeholder = 'Enter Silver Palace operative...';
        toastEl.textContent = "Identify today's mystery operative!";
        resetToDaily();
    } else {
        btnEndlessMode.classList.add('active');
        btnDailyMode.classList.remove('active');
        endlessCounterEl.classList.add('visible');
        if (countdownBar) countdownBar.style.display = 'none';
        inputEl.placeholder = 'Enter Silver Palace operative...';
        toastEl.textContent = 'Endless mode! Identify the mystery operative!';
        startEndlessRound();
    }
}

function getSaveKey() {
    if (gameType === 'quote') return `silverpalacedle_quote_save_${TODAY_DATE_STR}`;
    if (gameType === 'splash') return `silverpalacedle_splash_save_${TODAY_DATE_STR}`;
    return `silverpalacedle_save_${TODAY_DATE_STR}`;
}

function getPoolForType(type = gameType) {
    if (type === 'quote') return CHARACTERS.filter(c => Array.isArray(c.voicelines) && c.voicelines.length > 0);
    if (type === 'splash') return CHARACTERS.filter(c => Boolean(c.artIcon || c.image));
    return CHARACTERS;
}

function getWrongCount() {
    if (!TARGET_CHARACTER) return 0;
    return guessesHistory.filter(name => name !== TARGET_CHARACTER.name).length;
}

function syncGameTypeUI() {
    if (btnTypeClassic) btnTypeClassic.classList.toggle('active', gameType === 'classic');
    if (btnTypeQuote) btnTypeQuote.classList.toggle('active', gameType === 'quote');
    if (btnTypeSplash) btnTypeSplash.classList.toggle('active', gameType === 'splash');
    if (tableScrollWrapper) tableScrollWrapper.style.display = gameType === 'classic' ? '' : 'none';
    if (quoteStageEl) quoteStageEl.classList.toggle('visible', gameType === 'quote');
    if (splashStageEl) splashStageEl.classList.toggle('visible', gameType === 'splash');
    if (gameType !== 'classic') {
        if (traitHelperEl) { traitHelperEl.classList.remove('visible'); traitHelperEl.innerHTML = ''; }
        if (hintBox) { hintBox.classList.remove('visible'); hintBox.innerHTML = ''; }
    }
}

function syncFooterNextButton() {
    if (!btnFooterNextRound) return;
    btnFooterNextRound.classList.toggle('visible', gameOver);
    if (gameOver) {
        btnFooterNextRound.innerHTML = gameMode === 'endless'
            ? '<i class="fa-solid fa-forward"></i> Next Round'
            : '<i class="fa-solid fa-infinity"></i> Play Endless';
    }
}

function setGameType(next) {
    if (next === gameType) return;
    gameType = next;
    syncGameTypeUI();
    playSfx('click');
    if (gameMode === 'endless') startEndlessRound();
    else resetToDaily();
}

function renderStageGuessChip(container, item, isCorrect) {
    if (!container || !item) return;
    const chip = document.createElement('div');
    chip.className = 'stage-guess-chip' + (isCorrect ? ' correct' : '');
    if (item.image) {
        const img = document.createElement('img');
        img.src = item.image;
        img.alt = item.name;
        chip.appendChild(img);
    }
    const name = document.createElement('span');
    name.textContent = item.name;
    const status = document.createElement('i');
    status.className = `fa-solid ${isCorrect ? 'fa-check' : 'fa-xmark'} chip-status`;
    chip.appendChild(name);
    chip.appendChild(status);
    container.insertBefore(chip, container.firstChild);
}

function updateQuoteStage() {
    if (!quoteStageEl || !TARGET_CHARACTER || gameType !== 'quote') return;
    const wrongCount = getWrongCount();
    const revealed = gameOver;
    const q = currentQuote || (Array.isArray(TARGET_CHARACTER.voicelines) ? TARGET_CHARACTER.voicelines[0] : null);
    if (quoteSpeakerEl) quoteSpeakerEl.textContent = revealed ? TARGET_CHARACTER.name : 'Unidentified';
    if (quoteTextEl) quoteTextEl.textContent = q ? `"${q.text}"` : 'No quote available.';
    if (quoteContextEl) {
        quoteContextEl.textContent = revealed ? 'Case Verified' : '';
        quoteContextEl.style.display = revealed ? '' : 'none';
    }
    if (quoteMetaEl) {
        const left = Math.max(0, MAX_GUESSES - guessesHistory.length);
        quoteMetaEl.textContent = revealed
            ? (lastGameWon ? `Solved in ${guessesHistory.length}/${MAX_GUESSES}` : `Answer: ${TARGET_CHARACTER.name}`)
            : `${left} guess${left === 1 ? '' : 'es'} left`;
    }
    if (quoteHintsEl) {
        quoteHintsEl.innerHTML = '';
        const h1 = document.createElement('div');
        h1.className = 'clue-pill' + (wrongCount >= 2 || revealed ? ' unlocked' : '');
        h1.innerHTML = (wrongCount >= 2 || revealed)
            ? `<i class="fa-solid fa-atom"></i> <strong>${escapeHtml(TARGET_CHARACTER.attribute)}</strong> &middot; ${escapeHtml(TARGET_CHARACTER.role)}`
            : `<i class="fa-solid fa-lock"></i> Hint 1 (${2 - wrongCount} wrong left)`;
        quoteHintsEl.appendChild(h1);
        const h2 = document.createElement('div');
        h2.className = 'clue-pill' + (wrongCount >= 4 || revealed ? ' unlocked' : '');
        h2.innerHTML = (wrongCount >= 4 || revealed)
            ? `<i class="fa-solid fa-shield-halved"></i> <strong>${escapeHtml(TARGET_CHARACTER.archetype)}</strong> &middot; ${escapeHtml(TARGET_CHARACTER.rarity)}`
            : `<i class="fa-solid fa-lock"></i> Hint 2 (${4 - wrongCount} wrong left)`;
        quoteHintsEl.appendChild(h2);
    }
}

function getSplashPixelSize(wrongCount, revealed) {
    if (revealed) return 0;
    return SPLASH_PIXEL_LEVELS[Math.min(wrongCount, SPLASH_PIXEL_LEVELS.length - 1)];
}

function drawPixelatedSplash(canvas, img, pixelSize) {
    if (!canvas || !img || !img.complete || !img.naturalWidth) return;
    const iw = img.naturalWidth, ih = img.naturalHeight;
    // Dynamically size canvas backing buffer to match the image's exact aspect ratio (max side 640px)
    const maxSide = 640;
    const ratio = iw / ih;
    const w = ratio >= 1 ? maxSide : Math.max(1, Math.round(maxSide * ratio));
    const h = ratio >= 1 ? Math.max(1, Math.round(maxSide / ratio)) : maxSide;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    if (!pixelSize || pixelSize <= 0) {
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(img, 0, 0, w, h);
        canvas.classList.add('revealed');
        return;
    }
    canvas.classList.remove('revealed');
    const pw = Math.max(1, ratio >= 1 ? Math.round(pixelSize * ratio) : pixelSize);
    const ph = Math.max(1, ratio >= 1 ? pixelSize : Math.round(pixelSize / ratio));
    const off = document.createElement('canvas');
    off.width = pw; off.height = ph;
    const offCtx = off.getContext('2d');
    if (!offCtx) return;
    offCtx.imageSmoothingEnabled = true;
    offCtx.drawImage(img, 0, 0, pw, ph);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, 0, 0, pw, ph, 0, 0, w, h);
}

function updateSplashStage() {
    if (!splashStageEl || !TARGET_CHARACTER || gameType !== 'splash') return;
    const wrongCount = getWrongCount();
    const revealed = gameOver;
    const pixelSize = getSplashPixelSize(wrongCount, revealed);
    const clarityPct = revealed ? 100 : Math.max(0, Math.min(99, Math.round((wrongCount / MAX_GUESSES) * 100)));
    const targetSrc = TARGET_CHARACTER.artIcon || TARGET_CHARACTER.image || '';
    if (splashCanvas && targetSrc) {
        if (splashImgSrc !== targetSrc || !splashImgObj) {
            splashImgSrc = targetSrc;
            const img = new Image();
            img.onload = () => {
                if (splashImgSrc !== targetSrc) return;
                splashImgObj = img;
                drawPixelatedSplash(splashCanvas, img, getSplashPixelSize(getWrongCount(), gameOver));
            };
            img.onerror = () => {
                if (splashImgSrc !== targetSrc || !splashCanvas) return;
                const ctx = splashCanvas.getContext('2d');
                if (!ctx) return;
                ctx.clearRect(0, 0, splashCanvas.width, splashCanvas.height);
                ctx.fillStyle = 'rgba(255,255,255,0.65)';
                ctx.font = 'bold 28px sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('?', splashCanvas.width / 2, splashCanvas.height / 2);
            };
            img.src = targetSrc;
            splashImgObj = img;
            const ctx = splashCanvas.getContext('2d');
            if (ctx) ctx.clearRect(0, 0, splashCanvas.width, splashCanvas.height);
        } else if (splashImgObj.complete && splashImgObj.naturalWidth) {
            drawPixelatedSplash(splashCanvas, splashImgObj, pixelSize);
        }
    }
    if (splashClarityEl) {
        splashClarityEl.innerHTML = revealed
            ? `Clarity: <strong>100%</strong>`
            : `Clarity: <strong>${clarityPct}%</strong> (${pixelSize}&times;${pixelSize})`;
    }
    if (splashGuessesLeftEl) {
        const left = Math.max(0, MAX_GUESSES - guessesHistory.length);
        splashGuessesLeftEl.textContent = revealed
            ? (lastGameWon ? `Solved in ${guessesHistory.length}/${MAX_GUESSES}` : `Answer: ${TARGET_CHARACTER.name}`)
            : `${left} guess${left === 1 ? '' : 'es'} left`;
    }
    if (splashHintsEl) {
        splashHintsEl.innerHTML = '';
        const h1 = document.createElement('div');
        h1.className = 'clue-pill' + (wrongCount >= 2 || revealed ? ' unlocked' : '');
        h1.innerHTML = (wrongCount >= 2 || revealed)
            ? `<i class="fa-solid fa-atom"></i> <strong>${escapeHtml(TARGET_CHARACTER.attribute)}</strong> &middot; ${escapeHtml(TARGET_CHARACTER.role)}`
            : `<i class="fa-solid fa-lock"></i> Hint 1 (${2 - wrongCount} wrong left)`;
        splashHintsEl.appendChild(h1);
        const h2 = document.createElement('div');
        h2.className = 'clue-pill' + (wrongCount >= 4 || revealed ? ' unlocked' : '');
        h2.innerHTML = (wrongCount >= 4 || revealed)
            ? `<i class="fa-solid fa-shield-halved"></i> <strong>${escapeHtml(TARGET_CHARACTER.archetype)}</strong> &middot; ${escapeHtml(TARGET_CHARACTER.rarity)}`
            : `<i class="fa-solid fa-lock"></i> Hint 2 (${4 - wrongCount} wrong left)`;
        splashHintsEl.appendChild(h2);
    }
}

function renderOtherModeSuggestions(container, modal) {
    if (!container) return;
    const modes = [
        { type: 'classic', label: 'Try Traits', icon: 'fa-table-cells' },
        { type: 'quote', label: 'Try Quote', icon: 'fa-quote-left' },
        { type: 'splash', label: 'Try Splash', icon: 'fa-image' }
    ].filter(m => m.type !== gameType);
    container.innerHTML = '';
    modes.forEach(m => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-mode-suggest';
        btn.innerHTML = `<i class="fa-solid ${m.icon}"></i> ${m.label}`;
        btn.addEventListener('click', () => {
            if (modal) hideModal(modal);
            stopConfetti();
            setGameType(m.type);
        });
        container.appendChild(btn);
    });
}

function resetBoard() {
    guessesHistory = [];
    gameOver = false;
    lastGameWon = false;
    activeReactor = null;
    activeArchetype = null;
    syncFilterChips();
    guessesContainer.innerHTML = '';
    if (quoteGuessListEl) quoteGuessListEl.innerHTML = '';
    if (quoteHintsEl) quoteHintsEl.innerHTML = '';
    if (splashGuessListEl) splashGuessListEl.innerHTML = '';
    if (splashHintsEl) splashHintsEl.innerHTML = '';
    hintBox.classList.remove('visible');
    hintBox.innerHTML = '';
    traitHelperEl.classList.remove('visible');
    traitHelperEl.innerHTML = '';
    inputEl.disabled = false;
    btnGuess.disabled = false;
    inputEl.value = '';
    suggestionsEl.style.display = 'none';
    currentMatches = [];
    suggestionActiveIndex = -1;
    btnShare.style.display = 'flex';
    btnShareLose.style.display = 'flex';
    btnNextRound.style.display = gameMode === 'endless' ? 'flex' : 'none';
    btnNextRoundLose.style.display = gameMode === 'endless' ? 'flex' : 'none';
    syncFooterNextButton();
    syncGameTypeUI();
}

function startEndlessRound() {
    resetBoard();
    const pool = getPoolForType(gameType);
    if (pool.length > 0) {
        TARGET_CHARACTER = pool[Math.floor(Math.random() * pool.length)];
    }
    currentQuote = gameType === 'quote' && TARGET_CHARACTER?.voicelines?.length ? TARGET_CHARACTER.voicelines[0] : null;
    updateEndlessHUD();
    if (gameType === 'quote') {
        updateQuoteStage();
        toastEl.textContent = `Quote Endless Round ${endlessRound}! Who said this?`;
    } else if (gameType === 'splash') {
        updateSplashStage();
        toastEl.textContent = `Splash Endless Round ${endlessRound}! Guess from the art!`;
    } else {
        toastEl.textContent = `Endless Round ${endlessRound}! Identify the mystery operative!`;
    }
}

function getDailySeedIndex() {
    const now = new Date();
    const seed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
    return (seed * 2654435761) >>> 0;
}

function resetToDaily() {
    resetBoard();
    const pool = getPoolForType(gameType);
    if (pool.length > 0) {
        const offset = gameType === 'quote' ? 11 : (gameType === 'splash' ? 23 : 0);
        TARGET_CHARACTER = pool[(getDailySeedIndex() + offset) % pool.length];
    }
    currentQuote = gameType === 'quote' && TARGET_CHARACTER?.voicelines?.length ? TARGET_CHARACTER.voicelines[0] : null;
    restoreProgress();
    if (gameType === 'quote') {
        updateQuoteStage();
        if (!gameOver) toastEl.textContent = "Who said today's quote?";
    } else if (gameType === 'splash') {
        updateSplashStage();
        if (!gameOver) toastEl.textContent = "Guess today's operative from their pixelated splash art!";
    } else if (!gameOver) {
        toastEl.textContent = "Identify today's mystery operative!";
    }
}

btnDailyMode.addEventListener('click', () => {
    if (gameMode === 'daily') return;
    setGameMode('daily');
});

btnEndlessMode.addEventListener('click', () => {
    if (gameMode === 'endless') return;
    setGameMode('endless');
});
if (btnTypeClassic) btnTypeClassic.addEventListener('click', () => setGameType('classic'));
if (btnTypeQuote) btnTypeQuote.addEventListener('click', () => setGameType('quote'));
if (btnTypeSplash) btnTypeSplash.addEventListener('click', () => setGameType('splash'));
if (btnFooterNextRound) {
    btnFooterNextRound.addEventListener('click', () => {
        if (gameMode === 'endless') { endlessRound++; startEndlessRound(); }
        else setGameMode('endless');
    });
}
syncGameTypeUI();

btnNextRound.addEventListener('click', () => {
    playSfx('click');
    hideModal(victoryModal);
    stopConfetti();
    endlessRound++;
    startEndlessRound();
});

btnNextRoundLose.addEventListener('click', () => {
    playSfx('click');
    hideModal(gameoverModal);
    endlessRound++;
    startEndlessRound();
});

// --- Keyboard Shortcuts ---
document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (isEditableTarget(e.target) || isEditableTarget(document.activeElement)) return;

    if (e.key === '?') {
        e.preventDefault();
        playSfx('click');
        showModal(helpModal);
    } else if (e.key.toLowerCase() === 's' && gameOver) {
        e.preventDefault();
        if (lastGameWon) {
            shareResults(btnShare, true);
        } else {
            shareResults(btnShareLose, false);
        }
    }
});

// --- Data Loading ---
function normalizeName(name) {
    if (!name) return '';
    return String(name).toLowerCase().replace(/[^a-z0-9]/g, '');
}

async function fetchCharactersData() {
    try {
        const res = await fetch(CHARACTERS_URL);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const rawList = Array.isArray(data) ? data : Object.values(data);

        CHARACTERS = rawList.map((c) => ({
            name: c.name || 'Unknown',
            gender: c.gender || 'Unknown',
            attribute: c.attribute || 'Unknown',
            role: c.role || 'Unknown',
            archetype: c.archetype || 'Unknown',
            rarity: c.rarity || 'Unknown',
            banner: c.banner || 'Standard',
            accentColor: c.accentColor || REACTOR_COLORS[c.attribute] || '#d4a359',
            title: c.title || 'Silvernia Operative',
            releaseVersion: c.releaseVersion || '1.0',
            image: c.image || '',
            voicelines: Array.isArray(c.voicelines) ? c.voicelines : [],
            artIcon: c.artIcon || c.image || ''
        })).sort((a, b) => a.name.localeCompare(b.name));

        if (!CHARACTERS.length) {
            throw new Error('No characters loaded from ' + CHARACTERS_URL);
        }

        TARGET_CHARACTER = CHARACTERS[getDailySeedIndex() % CHARACTERS.length];

        inputEl.placeholder = 'Enter Silver Palace operative...';
        toastEl.textContent = "Identify today's mystery operative!";
        buildFilterBar();
        updateStatsDisplay();
        updateCountdown();
        setInterval(updateCountdown, 1000);
        restoreProgress();
    } catch (err) {
        console.error('Failed to load Silver Palace characters from:', CHARACTERS_URL, err);
        toastEl.textContent = 'Error loading Silver Palace data. Serve over HTTP/S to play.';
        inputEl.disabled = true;
        btnGuess.disabled = true;
    }
}

// --- Autocomplete & Filtering ---
function getFilteredCharacters(query) {
    const q = query.toLowerCase().trim();
    return CHARACTERS.filter((c) => {
        if (guessesHistory.includes(c.name)) return false;
        if (activeReactor && c.attribute !== activeReactor) return false;
        if (activeArchetype && c.archetype !== activeArchetype) return false;
        if (!q) return true;
        const lower = c.name.toLowerCase();
        return lower.startsWith(q) || lower.includes(q);
    }).sort((a, b) => {
        if (q) {
            const aStarts = a.name.toLowerCase().startsWith(q) ? 0 : 1;
            const bStarts = b.name.toLowerCase().startsWith(q) ? 0 : 1;
            if (aStarts !== bStarts) return aStarts - bStarts;
        }
        return a.name.localeCompare(b.name);
    });
}

function handleAutocomplete(forceOpen = false) {
    const val = inputEl.value.trim();
    suggestionsEl.innerHTML = '';

    const hasFilters = Boolean(activeReactor || activeArchetype);
    if ((!val && !forceOpen && !hasFilters) || (!val && !hasFilters) || CHARACTERS.length === 0 || gameOver) {
        currentMatches = [];
        suggestionActiveIndex = -1;
        suggestionsEl.style.display = 'none';
        return;
    }

    currentMatches = getFilteredCharacters(val).slice(0, 10);

    if (currentMatches.length > 0) {
        suggestionsEl.style.display = 'block';
        currentMatches.forEach((c, idx) => {
            const div = document.createElement('div');
            div.className = `suggestion-item ${idx === 0 ? 'active' : ''}`;
            div.setAttribute('role', 'option');
            div.dataset.index = idx;

            const info = document.createElement('div');
            info.className = 'suggestion-info';

            if (c.image) {
                const img = document.createElement('img');
                img.src = c.image;
                img.alt = c.name;
                img.onerror = () => { img.style.display = 'none'; };
                info.appendChild(img);
            }

            const nameSpan = document.createElement('span');
            nameSpan.textContent = c.name;

            info.appendChild(nameSpan);
            div.appendChild(info);

            if (idx === 0) {
                const tabHint = document.createElement('span');
                tabHint.className = 'tab-hint';
                tabHint.textContent = 'Tab ↹';
                div.appendChild(tabHint);
                suggestionActiveIndex = 0;
            }

            div.addEventListener('click', () => {
                suggestionActiveIndex = idx;
                selectCharacter(c.name);
            });

            suggestionsEl.appendChild(div);
        });
    } else {
        suggestionsEl.style.display = 'none';
        suggestionActiveIndex = -1;
    }
}

function updateActiveSuggestion() {
    const items = suggestionsEl.querySelectorAll('.suggestion-item');
    items.forEach(item => item.classList.remove('active'));
    if (suggestionActiveIndex >= 0 && items[suggestionActiveIndex]) {
        items[suggestionActiveIndex].classList.add('active');
        items[suggestionActiveIndex].scrollIntoView({ block: 'nearest' });
    }
}

function selectCharacter(name) {
    playSfx('pop');
    inputEl.value = name;
    suggestionsEl.style.display = 'none';
    inputEl.focus();
}

function triggerShake() {
    playSfx('wrong');
    if (!isMotionOn()) return;
    inputWrapper.classList.remove('shake');
    void inputWrapper.offsetWidth;
    inputWrapper.classList.add('shake');
}

inputEl.addEventListener('keydown', (e) => {
    const isSuggestionsVisible = suggestionsEl.style.display === 'block' && currentMatches.length > 0;
    if (e.key === 'Escape' && isSuggestionsVisible) {
        suggestionsEl.style.display = 'none';
        return;
    }
    if (e.key === 'Tab' && isSuggestionsVisible) {
        e.preventDefault();
        const idx = suggestionActiveIndex >= 0 ? suggestionActiveIndex : 0;
        selectCharacter(currentMatches[idx].name);
    } else if (e.key === 'ArrowDown' && isSuggestionsVisible) {
        e.preventDefault();
        suggestionActiveIndex = (suggestionActiveIndex + 1) % currentMatches.length;
        updateActiveSuggestion();
    } else if (e.key === 'ArrowUp' && isSuggestionsVisible) {
        e.preventDefault();
        suggestionActiveIndex = (suggestionActiveIndex - 1 + currentMatches.length) % currentMatches.length;
        updateActiveSuggestion();
    } else if (e.key === 'Enter') {
        if (isSuggestionsVisible && suggestionActiveIndex >= 0 && normalizeName(inputEl.value) !== normalizeName(currentMatches[suggestionActiveIndex].name)) {
            e.preventDefault();
            selectCharacter(currentMatches[suggestionActiveIndex].name);
        } else {
            submitGuess();
        }
    }
});

document.addEventListener('click', (e) => {
    const container = document.querySelector('.search-container');
    if (container && !container.contains(e.target) && (!filterBarEl || !filterBarEl.contains(e.target))) {
        suggestionsEl.style.display = 'none';
    }
});

// --- Confirmed & Eliminated Trait Summary Bar ---
function updateTraitHelper() {
    if (!traitHelperEl) return;
    if (!guessesHistory.length || !TARGET_CHARACTER) {
        traitHelperEl.classList.remove('visible');
        traitHelperEl.innerHTML = '';
        return;
    }
    const keys = [
        { key: 'gender', label: 'Gender' },
        { key: 'attribute', label: 'Reactor' },
        { key: 'archetype', label: 'Archetype' },
        { key: 'rarity', label: 'Rarity' },
        { key: 'banner', label: 'Source' },
        { key: 'releaseVersion', label: 'Ver' }
    ];
    const confirmed = new Map();
    const eliminated = new Set();
    let minVer = null;
    let maxVer = null;

    guessesHistory.forEach((name) => {
        const c = CHARACTERS.find(x => x.name === name);
        if (!c) return;
        keys.forEach(({ key, label }) => {
            const st = compareAttribute(key, c[key], TARGET_CHARACTER[key]);
            if (st === 'correct') {
                confirmed.set(key, { label, val: key === 'releaseVersion' ? `v${c[key]}` : c[key], key });
            } else if (st === 'wrong') {
                if (key !== 'releaseVersion') eliminated.add(c[key]);
            }
        });

        const vDir = getVersionDirection(c.releaseVersion, TARGET_CHARACTER.releaseVersion);
        const vNum = parseVersion(c.releaseVersion);
        if (!isNaN(vNum)) {
            if (vDir === 'higher' && (minVer === null || vNum > minVer.num)) minVer = { num: vNum, str: c.releaseVersion };
            if (vDir === 'lower' && (maxVer === null || vNum < maxVer.num)) maxVer = { num: vNum, str: c.releaseVersion };
        }
    });

    traitHelperEl.innerHTML = '';
    confirmed.forEach(({ label, val, key }) => {
        const chip = document.createElement('span');
        chip.className = 'trait-chip confirmed';
        if (key === 'attribute') {
            chip.innerHTML = `<i class="fa-solid fa-check"></i> ${escapeHtml(label)}: `;
            const dot = document.createElement('span');
            dot.className = 'reactor-dot';
            dot.style.background = REACTOR_COLORS[val] || '#94a3b8';
            chip.appendChild(dot);
            chip.appendChild(document.createTextNode(` ${val}`));
        } else {
            chip.innerHTML = `<i class="fa-solid fa-check"></i> ${escapeHtml(label)}: ${escapeHtml(val)}`;
        }
        traitHelperEl.appendChild(chip);
    });

    if (!confirmed.has('releaseVersion') && (minVer !== null || maxVer !== null)) {
        const chip = document.createElement('span');
        chip.className = 'trait-chip range';
        const lo = minVer !== null ? `>v${minVer.str}` : '';
        const hi = maxVer !== null ? `<v${maxVer.str}` : '';
        chip.textContent = `Ver ${[lo, hi].filter(Boolean).join(' & ')}`;
        traitHelperEl.appendChild(chip);
    }

    Array.from(eliminated).slice(0, 8).forEach((val) => {
        const chip = document.createElement('span');
        chip.className = 'trait-chip eliminated';
        chip.textContent = val;
        traitHelperEl.appendChild(chip);
    });

    traitHelperEl.classList.toggle('visible', traitHelperEl.children.length > 0);
}

// --- Progressive Clues (3 / 5 / 7) ---
function checkHintState() {
    if (!hintBox || !TARGET_CHARACTER) return;
    if (guessesHistory.length === 0 || gameOver) {
        hintBox.classList.remove('visible');
        hintBox.innerHTML = '';
        return;
    }
    const n = guessesHistory.length;
    hintBox.innerHTML = '';

    const c1 = document.createElement('div');
    c1.className = 'clue-pill' + (n >= 3 ? ' unlocked' : '');
    if (n >= 3) {
        c1.innerHTML = `<i class="fa-solid fa-wand-magic-sparkles"></i> <strong>${escapeHtml(TARGET_CHARACTER.role)}</strong> · ${escapeHtml(TARGET_CHARACTER.archetype)}`;
    } else {
        c1.innerHTML = `<i class="fa-solid fa-lock"></i> Role &amp; Archetype (${3 - n} left)`;
    }
    hintBox.appendChild(c1);

    const c2 = document.createElement('div');
    c2.className = 'clue-pill' + (n >= 5 ? ' unlocked' : '');
    if (n >= 5) {
        const firstLetter = TARGET_CHARACTER.name.charAt(0);
        const dot = `<span class="reactor-dot" style="background:${REACTOR_COLORS[TARGET_CHARACTER.attribute] || '#94a3b8'}"></span>`;
        c2.innerHTML = `<i class="fa-solid fa-lightbulb"></i> ${dot} <strong>${escapeHtml(TARGET_CHARACTER.attribute)}</strong> · Starts '<strong>${escapeHtml(firstLetter)}</strong>' (${TARGET_CHARACTER.name.length} chars)`;
    } else {
        c2.innerHTML = `<i class="fa-solid fa-lock"></i> Reactor &amp; Initial (${5 - n} left)`;
    }
    hintBox.appendChild(c2);

    const c3 = document.createElement('div');
    c3.className = 'clue-pill' + (n >= 7 ? ' unlocked' : '');
    if (n >= 7) {
        if (TARGET_CHARACTER.image) {
            const img = document.createElement('img');
            img.src = TARGET_CHARACTER.image;
            img.alt = 'Operative silhouette';
            img.className = 'clue-silhouette';
            img.onerror = () => { img.style.display = 'none'; };
            c3.appendChild(img);
        }

        const span = document.createElement('span');
        span.innerHTML = `<strong>${escapeHtml(TARGET_CHARACTER.title)}</strong> · ${escapeHtml(TARGET_CHARACTER.banner)}`;
        c3.appendChild(span);
    } else {
        c3.innerHTML = `<i class="fa-solid fa-lock"></i> Dossier Title &amp; Source (${7 - n} left)`;
    }
    hintBox.appendChild(c3);

    hintBox.classList.add('visible');
}

// --- Guess Submission ---
function submitGuess() {
    if (gameOver || !TARGET_CHARACTER) return;

    const val = inputEl.value.trim();
    if (!val) {
        toastEl.textContent = 'Please enter a Silver Palace character.';
        triggerShake();
        return;
    }

    let guessedChar = CHARACTERS.find(c => normalizeName(c.name) === normalizeName(val));
    if (!guessedChar) guessedChar = CHARACTERS.find(c => c.name.toLowerCase() === val.toLowerCase());
    if (!guessedChar) {
        guessedChar = CHARACTERS.find(c =>
            c.name.toLowerCase().startsWith(val.toLowerCase()) ||
            c.name.toLowerCase().includes(val.toLowerCase())
        );
    }
    if (!guessedChar && currentMatches.length > 0) {
        const idx = suggestionActiveIndex >= 0 ? suggestionActiveIndex : 0;
        guessedChar = currentMatches[idx];
    }

    if (!guessedChar) {
        toastEl.textContent = 'Character not found in dossier!';
        triggerShake();
        return;
    }

    if (guessesHistory.includes(guessedChar.name)) {
        toastEl.textContent = 'Already guessed!';
        triggerShake();
        return;
    }

    guessesHistory.push(guessedChar.name);
    const isCorrect = guessedChar.name === TARGET_CHARACTER.name;
    if (gameType === 'quote') renderStageGuessChip(quoteGuessListEl, guessedChar, isCorrect);
    else if (gameType === 'splash') renderStageGuessChip(splashGuessListEl, guessedChar, isCorrect);
    else renderRowUI(guessedChar, true);

    inputEl.value = '';
    suggestionsEl.style.display = 'none';
    currentMatches = [];
    suggestionActiveIndex = -1;

    if (isCorrect) {
        gameOver = true;
        lastGameWon = true;
        playSfx('win');
        toastEl.textContent = `Case Solved! Mystery operative was ${TARGET_CHARACTER.name}!`;
        inputEl.disabled = true;
        btnGuess.disabled = true;

        if (gameMode === 'daily') {
            if (gameType === 'classic') recordGameResult(true, guessesHistory.length);
            saveProgress(true);
        } else {
            recordEndlessResult(true);
        }
        if (gameType === 'quote') updateQuoteStage();
        else if (gameType === 'splash') updateSplashStage();
        else { checkHintState(); updateTraitHelper(); }
        triggerVictoryModal(TARGET_CHARACTER);
    } else if (guessesHistory.length >= MAX_GUESSES) {
        gameOver = true;
        lastGameWon = false;
        playSfx('fail');
        toastEl.textContent = `Case Cold! Operative was: ${TARGET_CHARACTER.name}`;
        inputEl.disabled = true;
        btnGuess.disabled = true;

        if (gameMode === 'daily') {
            if (gameType === 'classic') recordGameResult(false, 0);
            saveProgress(false);
        } else {
            recordEndlessResult(false);
        }
        if (gameType === 'quote') updateQuoteStage();
        else if (gameType === 'splash') updateSplashStage();
        else { checkHintState(); updateTraitHelper(); }
        triggerGameOverModal(TARGET_CHARACTER);
    } else {
        const hasExactMatch = ['gender', 'attribute', 'archetype', 'rarity', 'banner']
            .some(key => compareAttribute(key, guessedChar[key], TARGET_CHARACTER[key]) === 'correct');
        playSfx(hasExactMatch ? 'correct' : 'pop');
        toastEl.textContent = `${MAX_GUESSES - guessesHistory.length} guesses left`;
        if (gameType === 'quote') updateQuoteStage();
        else if (gameType === 'splash') updateSplashStage();
        else { checkHintState(); updateTraitHelper(); }
        if (gameMode === 'daily') saveProgress(false);
    }
}

// --- Row Rendering ---
function renderRowUI(char, shouldAnimate = false) {
    const animate = shouldAnimate && isMotionOn();
    const row = document.createElement('div');
    row.className = 'guess-row';

    const fields = [
        { key: 'gender', val: char.gender, label: 'Gender' },
        { key: 'attribute', val: char.attribute, label: 'Reactor' },
        { key: 'archetype', val: char.archetype, label: 'Archetype' },
        { key: 'rarity', val: char.rarity, label: 'Rarity' },
        { key: 'releaseVersion', val: char.releaseVersion, label: 'Version' },
        { key: 'banner', val: char.banner, label: 'Source' }
    ];

    const charCard = document.createElement('div');
    charCard.className = 'attribute-box character-card';
    if (animate) charCard.classList.add('animate-flip');

    if (char.image) {
        const avatar = document.createElement('img');
        avatar.src = char.image;
        avatar.className = 'character-avatar';
        avatar.alt = char.name;
        avatar.onerror = () => { avatar.style.display = 'none'; };
        charCard.appendChild(avatar);
    }

    const nameSpan = document.createElement('span');
    nameSpan.textContent = char.name;

    charCard.appendChild(nameSpan);
    row.appendChild(charCard);

    fields.forEach((f, idx) => {
        const status = compareAttribute(f.key, f.val, TARGET_CHARACTER[f.key]);
        const box = document.createElement('div');
        box.className = 'attribute-box ' + status;
        box.setAttribute('data-label', f.label);
        if (animate) {
            box.classList.add('animate-flip');
            box.style.animationDelay = `${(idx + 1) * 0.1}s`;
        }

        if (f.key === 'attribute' && REACTOR_ICONS[f.val]) {
            box.classList.add('has-attr-img');
            box.title = f.val;
            box.setAttribute('aria-label', `Reactor: ${f.val}`);
            const img = document.createElement('img');
            img.src = REACTOR_ICONS[f.val];
            img.alt = f.val;
            img.className = 'attr-img';
            img.onerror = () => {
                img.remove();
                box.classList.remove('has-attr-img');
                const fbIcon = document.createElement('i');
                fbIcon.className = `fa-solid ${ATTR_ICONS[f.key]} attr-icon`;
                const fbText = document.createElement('span');
                fbText.textContent = f.val;
                box.insertBefore(fbText, box.firstChild);
                box.insertBefore(fbIcon, box.firstChild);
            };
            box.appendChild(img);
        } else if (f.key === 'attribute') {
            const icon = document.createElement('i');
            icon.className = `fa-solid ${ATTR_ICONS[f.key]} attr-icon`;
            box.appendChild(icon);
            const wrap = document.createElement('span');
            wrap.className = 'reactor-value';
            const dot = document.createElement('span');
            dot.className = 'reactor-dot';
            dot.style.background = REACTOR_COLORS[f.val] || '#94a3b8';
            const valueSpan = document.createElement('span');
            valueSpan.textContent = f.val;
            wrap.appendChild(dot);
            wrap.appendChild(valueSpan);
            box.appendChild(wrap);
        } else {
            const icon = document.createElement('i');
            icon.className = `fa-solid ${ATTR_ICONS[f.key]} attr-icon`;
            box.appendChild(icon);
            const valueSpan = document.createElement('span');
            valueSpan.textContent = f.key === 'releaseVersion' && f.val !== 'Unknown' ? `v${f.val}` : f.val;
            box.appendChild(valueSpan);
        }

        if (f.key === 'releaseVersion') {
            const direction = getVersionDirection(f.val, TARGET_CHARACTER.releaseVersion);
            if (direction === 'higher') {
                const dirIcon = document.createElement('i');
                dirIcon.className = 'fa-solid fa-arrow-up attr-dir';
                dirIcon.title = 'Target released in a newer version';
                box.appendChild(dirIcon);
            } else if (direction === 'lower') {
                const dirIcon = document.createElement('i');
                dirIcon.className = 'fa-solid fa-arrow-down attr-dir';
                dirIcon.title = 'Target released in an older version';
                box.appendChild(dirIcon);
            }
        }

        const statusIcon = document.createElement('i');
        statusIcon.className = `fa-solid ${ATTR_STATUS_ICONS[status]} attr-status`;
        box.appendChild(statusIcon);

        row.appendChild(box);
    });

    guessesContainer.insertBefore(row, guessesContainer.firstChild);
}

// --- Modal Triggers ---
function populateReactorSpan(el, attribute) {
    if (!el) return;
    el.innerHTML = '';
    const wrap = document.createElement('span');
    wrap.className = 'reactor-value';
    const dot = document.createElement('span');
    dot.className = 'reactor-dot';
    dot.style.background = REACTOR_COLORS[attribute] || '#94a3b8';
    wrap.appendChild(dot);
    wrap.appendChild(document.createTextNode(attribute || 'Unknown'));
    el.appendChild(wrap);
}

function triggerVictoryModal(char) {
    if (!char) return;

    if (char.image) {
        winAvatar.src = char.image;
        winAvatar.style.display = '';
    } else {
        winAvatar.removeAttribute('src');
        winAvatar.style.display = 'none';
    }
    winName.textContent = char.name || 'Operative';
    winTitle.textContent = char.title || '';
    winGender.textContent = char.gender || 'Unknown';
    populateReactorSpan(winReactor, char.attribute);
    winRole.textContent = char.role || 'Unknown';
    winArchetype.textContent = char.archetype || 'Unknown';
    winRarity.textContent = char.rarity || 'Unknown';
    winBanner.textContent = char.banner || 'Standard';
    if (winVersion) winVersion.textContent = char.releaseVersion && char.releaseVersion !== 'Unknown' ? `v${char.releaseVersion}` : 'Unknown';

    renderEmojiGridPreview(winEmojiGrid);
    renderOtherModeSuggestions(winOtherModesEl, victoryModal);

    const stats = getStats();
    renderGuessDistribution(guessDistributionEl, stats, gameMode === 'daily' ? guessesHistory.length : null);

    showModal(victoryModal);
    syncFooterNextButton();
    runConfetti();
}

function triggerGameOverModal(char) {
    if (!char) return;

    if (char.image) {
        loseAvatar.src = char.image;
        loseAvatar.style.display = '';
    } else {
        loseAvatar.removeAttribute('src');
        loseAvatar.style.display = 'none';
    }
    loseName.textContent = char.name || 'Operative';
    loseTitle.textContent = char.title || '';
    loseGender.textContent = char.gender || 'Unknown';
    populateReactorSpan(loseReactor, char.attribute);
    loseRole.textContent = char.role || 'Unknown';
    loseArchetype.textContent = char.archetype || 'Unknown';
    loseRarity.textContent = char.rarity || 'Unknown';
    loseBanner.textContent = char.banner || 'Standard';
    if (loseVersion) loseVersion.textContent = char.releaseVersion && char.releaseVersion !== 'Unknown' ? `v${char.releaseVersion}` : 'Unknown';

    renderEmojiGridPreview(loseEmojiGrid);
    renderOtherModeSuggestions(loseOtherModesEl, gameoverModal);
    showModal(gameoverModal);
    syncFooterNextButton();
}

// --- Persistence ---
function restoreProgress() {
    let saved = null;
    try {
        saved = JSON.parse(localStorage.getItem(getSaveKey()));
    } catch (e) {
        saved = null;
    }
    if (!saved) return;

    guessesHistory = saved.history || [];
    gameOver = Boolean(saved.gameOver);
    lastGameWon = Boolean(saved.passed);

    guessesHistory.forEach((charName) => {
        const char = CHARACTERS.find(c => c.name === charName);
        if (!char) return;
        if (gameType === 'quote') renderStageGuessChip(quoteGuessListEl, char, char.name === TARGET_CHARACTER.name);
        else if (gameType === 'splash') renderStageGuessChip(splashGuessListEl, char, char.name === TARGET_CHARACTER.name);
        else renderRowUI(char, false);
    });

    if (gameType === 'quote') updateQuoteStage();
    else if (gameType === 'splash') updateSplashStage();
    else { checkHintState(); updateTraitHelper(); }
    syncFooterNextButton();

    if (gameOver) {
        inputEl.disabled = true;
        btnGuess.disabled = true;
        if (saved.passed) {
            toastEl.textContent = gameType === 'quote'
                ? 'Daily Quote Silver Palacedle Solved!'
                : (gameType === 'splash' ? 'Daily Splash Silver Palacedle Solved!' : 'Daily Silver Palacedle Solved!');
        } else {
            toastEl.textContent = `Mystery Operative was: ${TARGET_CHARACTER.name}`;
        }
    }
}

function saveProgress(passed = false) {
    if (window.CGMP && CGMP.isActive()) return;
    try {
        localStorage.setItem(getSaveKey(), JSON.stringify({
            date: TODAY_DATE_STR,
            history: guessesHistory,
            gameOver: gameOver,
            passed: passed
        }));
    } catch (e) { /* ignore */ }
}

// --- Boot ---
fetchCharactersData();

inputEl.addEventListener('input', debounce(() => handleAutocomplete(false), 120));
inputEl.addEventListener('focus', () => {
    if (activeReactor || activeArchetype || inputEl.value.trim()) {
        handleAutocomplete(true);
    }
});
btnGuess.addEventListener('click', submitGuess);

if (window.AtelierDleMP) {
    let mpFreeCoop = false;
    const enterEndlessNoSideEffect = (type) => {
        gameMode = 'endless';
        btnEndlessMode.classList.add('active');
        btnDailyMode.classList.remove('active');
        endlessCounterEl.classList.add('visible');
        if (countdownBar) countdownBar.style.display = 'none';
        gameType = type;
        syncGameTypeUI();
        resetBoard();
    };
    AtelierDleMP.attach({
        id: 'silverpalacedle', name: 'Silver Palacedle', href: 'wordGames/silverpalacedle.html',
        inputEl, btnGuess, guessesContainer, toastEl, victoryModal, gameoverModal,
        getPool: () => CHARACTERS,
        getTarget: () => TARGET_CHARACTER,
        getHistory: () => guessesHistory,
        getMaxGuesses: () => MAX_GUESSES,
        freeCoopActive: () => mpFreeCoop,
        extraModes: [
            { id: 'quote_coop', label: '2–4P Quote Co-op', desc: 'Guess together who spoke a quote' },
            { id: 'splash_coop', label: '2–4P Splash Co-op', desc: 'Guess together from pixelated splash art' }
        ],
        onCustomStart(ctx) {
            mpFreeCoop = true;
            const t = ctx.mode === 'quote_coop' ? 'quote' : 'splash';
            const pool = getPoolForType(t);
            if (!pool.length) return;
            enterEndlessNoSideEffect(t);
            TARGET_CHARACTER = ctx.rng.pick(pool);
            if (t === 'quote') {
                currentQuote = TARGET_CHARACTER.voicelines?.[0] || null;
                updateQuoteStage();
            } else {
                updateSplashStage();
            }
            if (window.CGMP && CGMP.setHud) {
                CGMP.setHud({ localLabel: 'Team Guesses', localValue: `0/${MAX_GUESSES}`, peerLabel: 'Mode', peerValue: t === 'quote' ? 'Quote Co-op' : 'Splash Co-op', status: 'Free-for-all — anyone can guess!', turn: 'local' });
            }
            if (toastEl) toastEl.textContent = `${t === 'quote' ? 'Quote' : 'Splash'} Co-op! Anyone can guess!`;
        },
        onCustomExit() { mpFreeCoop = false; },
        onModeSwitch(type, seed) {
            const s = Math.abs(Number(seed) || 0);
            mpFreeCoop = type !== 'classic';
            enterEndlessNoSideEffect(type);
            const pool = getPoolForType(type);
            TARGET_CHARACTER = pool[s % pool.length] || CHARACTERS[0];
            if (type === 'quote') {
                currentQuote = TARGET_CHARACTER.voicelines?.[0] || null;
                updateQuoteStage();
                if (toastEl) toastEl.textContent = 'Host switched to Quote mode!';
            } else if (type === 'splash') {
                updateSplashStage();
                if (toastEl) toastEl.textContent = 'Host switched to Splash mode!';
            } else {
                if (toastEl) toastEl.textContent = 'Host switched to Traits mode!';
            }
        },
        startOnlineRound(picked) {
            mpFreeCoop = false;
            enterEndlessNoSideEffect('classic');
            TARGET_CHARACTER = picked;
        },
        submitName(name) { inputEl.value = name; submitGuess(); },
        exitOnline() { mpFreeCoop = false; setGameMode('daily'); }
    });
}
