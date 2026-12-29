// --- Audio & CG Shell Sync ---
function initAudio() {
    if (window.CG && window.CG.audio && typeof window.CG.audio.getContext === 'function') {
        window.CG.audio.getContext();
    }
}

const SFX_PREF_KEY = 'zenlessdle_sfx_enabled';
let sfxEnabled = true;
try { sfxEnabled = localStorage.getItem(SFX_PREF_KEY) !== 'false'; } catch (e) { /* ignore */ }

if (window.CG) {
    try {
        if (localStorage.getItem('sfx_muted') === null && localStorage.getItem(SFX_PREF_KEY) === 'false') {
            window.CG.setMuted(true);
        }
    } catch (e) { /* ignore */ }
    sfxEnabled = !window.CG.isMuted();
    try { localStorage.setItem(SFX_PREF_KEY, String(sfxEnabled)); } catch (e) { /* ignore */ }
    window.CG.onMuteChange((muted) => {
        sfxEnabled = !muted;
        try { localStorage.setItem(SFX_PREF_KEY, String(sfxEnabled)); } catch (e) { /* ignore */ }
    });
}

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

function isMotionOn() {
    return !window.CG || window.CG.getTheme().motion === 'on';
}

const Sound = {
    play(cue) {
        if (!sfxEnabled) return;
        if (window.CG && typeof window.CG.sfx === 'function') {
            window.CG.sfx(cue);
        }
    },
    guess() { this.play('pop'); },
    win() { this.play('win'); },
    lose() { this.play('fail'); },
    invalid() { this.play('wrong'); }
};

function debounce(fn, wait = 150) {
    let t;
    return function(...args) {
        clearTimeout(t);
        t = setTimeout(() => fn.apply(this, args), wait);
    };
}

// Local bundled agents dataset
const AGENTS_URL = '../data/zenlessdle_characters.json';

const ELEMENT_ICONS = {
    "Auric Ink": "https://static.wikia.nocookie.net/zenless-zone-zero/images/3/31/Icon_Auric_Ink.png",
    "Electric": "https://static.wikia.nocookie.net/zenless-zone-zero/images/1/1c/Icon_Electric.png",
    "Ether": "https://static.wikia.nocookie.net/zenless-zone-zero/images/d/d2/Icon_Ether.png",
    "Fire": "https://static.wikia.nocookie.net/zenless-zone-zero/images/0/0a/Icon_Fire.png",
    "Frost": "https://static.wikia.nocookie.net/zenless-zone-zero/images/8/88/Icon_Frost.png",
    "Honed Edge": "https://static.wikia.nocookie.net/zenless-zone-zero/images/3/3e/Icon_Honed_Edge.png",
    "Ice": "https://static.wikia.nocookie.net/zenless-zone-zero/images/5/52/Icon_Ice.png",
    "Physical": "https://static.wikia.nocookie.net/zenless-zone-zero/images/c/ce/Icon_Physical.png",
    "Wind": "https://static.wikia.nocookie.net/zenless-zone-zero/images/a/a7/Icon_Wind.png",
    "Genesis Flare": "https://static.wikia.nocookie.net/zenless-zone-zero/images/0/07/Icon_Genesis_Flare.png",
    "Lumiflux": "https://static.wikia.nocookie.net/zenless-zone-zero/images/9/9d/Icon_Lumiflux.png"
};
const SPECIALTY_ICONS = {
    "Anomaly": "https://static.wikia.nocookie.net/zenless-zone-zero/images/d/d2/Icon_Anomaly.png",
    "Armorer": "https://static.wikia.nocookie.net/zenless-zone-zero/images/b/ba/Icon_Armorer.png",
    "Attack": "https://static.wikia.nocookie.net/zenless-zone-zero/images/3/30/Icon_Attack.png",
    "Defense": "https://static.wikia.nocookie.net/zenless-zone-zero/images/f/fb/Icon_Defense.png",
    "Rupture": "https://static.wikia.nocookie.net/zenless-zone-zero/images/e/ef/Icon_Rupture.png",
    "Stun": "https://static.wikia.nocookie.net/zenless-zone-zero/images/5/53/Icon_Stun.png",
    "Support": "https://static.wikia.nocookie.net/zenless-zone-zero/images/2/2f/Icon_Support.png"
};
const FACTION_ICONS = {
    "Airspace Patrol Department": "https://static.wikia.nocookie.net/zenless-zone-zero/images/e/ef/Faction_Airspace_Patrol_Department_Icon.png",
    "Angels of Delusion": "https://static.wikia.nocookie.net/zenless-zone-zero/images/8/81/Faction_Angels_of_Delusion_Icon.png",
    "Belobog Heavy Industries": "https://static.wikia.nocookie.net/zenless-zone-zero/images/6/66/Faction_Belobog_Heavy_Industries_Icon.png",
    "Covenant of Dayat": "https://static.wikia.nocookie.net/zenless-zone-zero/images/5/55/Faction_Covenant_of_Dayat_Icon.png",
    "Criminal Investigation Special Response Team": "https://static.wikia.nocookie.net/zenless-zone-zero/images/2/23/Faction_Criminal_Investigation_Special_Response_Team_Icon.png",
    "Cunning Hares": "https://static.wikia.nocookie.net/zenless-zone-zero/images/d/d6/Faction_Gentle_House_Icon.png",
    "Defense Force - Silver Squad": "https://static.wikia.nocookie.net/zenless-zone-zero/images/b/b5/Faction_Defense_Force_-_Silver_Squad_Icon.png",
    "External Strategy Department": "https://static.wikia.nocookie.net/zenless-zone-zero/images/8/88/Faction_External_Strategy_Department_Icon.png",
    "Flint Workshop": "https://static.wikia.nocookie.net/zenless-zone-zero/images/e/e6/Faction_Flint_Workshop_Icon.png",
    "Hollow Special Operations Section 6": "https://static.wikia.nocookie.net/zenless-zone-zero/images/d/dd/Faction_Hollow_Special_Operations_Section_6_Icon.png",
    "Krampus Compliance Authority": "https://static.wikia.nocookie.net/zenless-zone-zero/images/b/b5/Faction_Krampus_Compliance_Authority_Icon.png",
    "Metropolitan Order Division": "https://static.wikia.nocookie.net/zenless-zone-zero/images/8/82/Faction_Metropolitan_Order_Division_Icon.png",
    "Mockingbird": "https://static.wikia.nocookie.net/zenless-zone-zero/images/5/5f/Faction_Mockingbird_Icon.png",
    "Obol Squad": "https://static.wikia.nocookie.net/zenless-zone-zero/images/6/68/Faction_Obol_Squad_Icon.png",
    "Phaethon": "https://static.wikia.nocookie.net/zenless-zone-zero/images/f/fd/Faction_Phaethon_Icon.png",
    "Roscaelifer": "https://static.wikia.nocookie.net/zenless-zone-zero/images/4/4f/Faction_Roscaelifer_Icon.png",
    "Sons of Calydon": "https://static.wikia.nocookie.net/zenless-zone-zero/images/3/36/Faction_Sons_of_Calydon_Icon.png",
    "Spook Shack": "https://static.wikia.nocookie.net/zenless-zone-zero/images/1/18/Faction_Spook_Shack_Icon.png",
    "Stars of Lyra": "https://static.wikia.nocookie.net/zenless-zone-zero/images/d/d8/Faction_Stars_of_Lyra_Icon.png",
    "Unknown Realm": "https://static.wikia.nocookie.net/zenless-zone-zero/images/0/05/Faction_Unknown_Realm_Icon.png",
    "Victoria Housekeeping Co.": "https://static.wikia.nocookie.net/zenless-zone-zero/images/a/a4/Faction_Victoria_Housekeeping_Co._Icon.png",
    "Yunkui Summit": "https://static.wikia.nocookie.net/zenless-zone-zero/images/5/59/Faction_Yunkui_Summit_Icon.png"
};
function getAttrIconUrl(key, val) {
    if (key === 'element') return ELEMENT_ICONS[val] || '';
    if (key === 'specialty') return SPECIALTY_ICONS[val] || '';
    if (key === 'faction') return FACTION_ICONS[val] || '';
    return '';
}

let AGENTS = [];
let TARGET_AGENT = null;
let TODAY_DATE_STR = getLocalDateStr();
function getLocalDateStr(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const MAX_GUESSES = 8;
let guessesHistory = [];
let gameOver = false;
let currentMatches = [];
let suggestionActiveIndex = -1;
let lastGameWon = false;
let gameMode = 'daily';
let gameType = 'classic'; // 'classic', 'quote', or 'skill'
let endlessRound = 1;
let currentQuote = null;

// DOM Elements
const inputEl = document.getElementById('agent-input');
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
const btnNextRound = document.getElementById('btn-next-round');
const btnNextRoundLose = document.getElementById('btn-next-round-lose');
const btnFooterNextRound = document.getElementById('btn-footer-next-round');
const btnTypeClassic = document.getElementById('btn-type-classic');
const btnTypeQuote = document.getElementById('btn-type-quote');
const btnTypeSkill = document.getElementById('btn-type-skill');
const tableScrollWrapper = document.getElementById('table-scroll-wrapper');
const quoteStageEl = document.getElementById('quote-stage');
const quoteArtCanvas = document.getElementById('quote-art-canvas');
const quoteClarityEl = document.getElementById('quote-clarity');
const quoteMetaEl = document.getElementById('quote-meta');
const quoteHintsEl = document.getElementById('quote-hints');
const quoteGuessListEl = document.getElementById('quote-guess-list');
let quoteArtImgObj = null;
let quoteArtImgSrc = '';
const skillStageEl = document.getElementById('skill-stage');
const skillIconCanvas = document.getElementById('skill-icon-canvas');
const skillClarityEl = document.getElementById('skill-clarity');
const skillGuessesLeftEl = document.getElementById('skill-guesses-left');
const skillHintsEl = document.getElementById('skill-hints');
const skillGuessListEl = document.getElementById('skill-guess-list');
let quoteAudioPlayer = null;
let quoteAudioPlaying = false;
let duckedBgMusicVolume = null;
let skillImageObj = null;
let skillImageSrc = '';
const SKILL_PIXEL_LEVELS = [5, 7, 10, 13, 18, 24, 32, 44];

// Modal elements
const victoryModal = document.getElementById('victory-modal');
const gameoverModal = document.getElementById('gameover-modal');
const statsModal = document.getElementById('stats-modal');
const helpModal = document.getElementById('help-modal');

// Stats elements
const statStreakEl = document.getElementById('stat-streak');
const statMaxStreakEl = document.getElementById('stat-max-streak');
const statWinrateEl = document.getElementById('stat-winrate');
const countdownEl = document.getElementById('countdown');

// Victory modal elements
const winAvatar = document.getElementById('win-avatar');
const winName = document.getElementById('win-name');
const winElement = document.getElementById('win-element');
const winSpecialty = document.getElementById('win-specialty');
const winRarity = document.getElementById('win-rarity');
const winVersion = document.getElementById('win-version');
const winFaction = document.getElementById('win-faction');
const winGender = document.getElementById('win-gender');
const winEmojiGrid = document.getElementById('win-emoji-grid');
const winOtherModesEl = document.getElementById('win-other-modes');
const guessDistributionEl = document.getElementById('guess-distribution');
const btnShare = document.getElementById('btn-share');
const btnCloseWin = document.getElementById('btn-close-win');

// Game over modal elements
const loseAvatar = document.getElementById('lose-avatar');
const loseName = document.getElementById('lose-name');
const loseElement = document.getElementById('lose-element');
const loseSpecialty = document.getElementById('lose-specialty');
const loseRarity = document.getElementById('lose-rarity');
const loseVersion = document.getElementById('lose-version');
const loseFaction = document.getElementById('lose-faction');
const loseGender = document.getElementById('lose-gender');
const loseEmojiGrid = document.getElementById('lose-emoji-grid');
const loseOtherModesEl = document.getElementById('lose-other-modes');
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

let confettiAnimId = null;

// --- Stats System ---
const STATS_KEY = 'zenlessdle_stats';
const ENDLESS_KEY = 'zenlessdle_endless_stats';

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
    try { localStorage.setItem(STATS_KEY, JSON.stringify(stats)); } catch (e) { /* ignore */ }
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
    try { localStorage.setItem(ENDLESS_KEY, JSON.stringify(es)); } catch (e) { /* ignore */ }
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
        if (guessesUsed >= 1 && guessesUsed <= 8) {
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

// --- Share Function ---
function getEmojiGridRows() {
    if (gameType === 'quote' || gameType === 'skill') {
        const row = guessesHistory.map(n => n === TARGET_AGENT.name ? '🟩' : '🟥').join('');
        return row ? [row] : [];
    }
    const attrKeys = ['gender', 'element', 'specialty', 'rarity', 'releaseVersion', 'faction'];
    return guessesHistory.map(agentName => {
        const agent = AGENTS.find(a => a.name === agentName);
        if (!agent) return '';
        return attrKeys.map(key => {
            const status = compareAttribute(agent[key], TARGET_AGENT[key]);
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

// --- Modal Helpers ---
function showModal(modal) { modal.classList.add('active'); }
function hideModal(modal) { modal.classList.remove('active'); }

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
        color: ['#facc15', '#f59e0b', '#22c55e', '#eab308', '#ef4444', '#f0f4f8'][Math.floor(Math.random() * 6)],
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
    for (let i = 0; i < 8; i++) {
        const row = document.createElement('div');
        row.className = 'dist-row';
        const label = document.createElement('span');
        label.className = 'dist-label';
        label.textContent = i + 1;
        const bar = document.createElement('div');
        bar.className = 'dist-bar' + (highlightGuess === i + 1 ? ' highlight' : '');
        const count = stats.distribution[i];
        bar.textContent = count;
        bar.style.width = Math.max(20, (count / maxCount) * 100) + '%';
        row.appendChild(label);
        row.appendChild(bar);
        container.appendChild(row);
    }
}

// --- Background Music Control ---
window.AtelierMedia.initMusic({
    key: 'zenlessdle',
    button: btnMusic,
    audio: bgMusic,
    baseScale: 0.14,
    fallbackScale: 0.08,
    onPlaying: () => { if (toastEl) toastEl.textContent = "Guess today's mystery agent!"; },
    onBlocked: () => { if (toastEl) toastEl.textContent = 'Click anywhere on the page to enable audio.'; },
    onError: () => { if (toastEl) toastEl.textContent = 'Background music failed to load.'; }
});

// --- Stats Modal ---
btnStats.addEventListener('click', () => {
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

btnCloseStats.addEventListener('click', () => hideModal(statsModal));

// --- Help Modal ---
btnHelp.addEventListener('click', () => showModal(helpModal));
btnCloseHelp.addEventListener('click', () => hideModal(helpModal));

// --- Victory Modal ---
btnCloseWin.addEventListener('click', () => {
    hideModal(victoryModal);
    stopConfetti();
});

btnShare.addEventListener('click', () => shareResults(btnShare, true));

// --- Mode Switching ---
function setGameMode(mode) {
    gameMode = mode;
    if (window.CG) window.CG.sfx('click');
    if (mode === 'daily') {
        btnDailyMode.classList.add('active');
        btnEndlessMode.classList.remove('active');
        endlessCounterEl.classList.remove('visible');
        if (countdownBar) countdownBar.style.display = 'flex';
        inputEl.placeholder = "Enter agent name...";
        toastEl.textContent = "Guess today's mystery agent!";
        resetToDaily();
    } else {
        btnEndlessMode.classList.add('active');
        btnDailyMode.classList.remove('active');
        endlessCounterEl.classList.add('visible');
        if (countdownBar) countdownBar.style.display = 'none';
        inputEl.placeholder = "Enter agent name...";
        toastEl.textContent = "Endless mode! Guess the mystery agent!";
        startEndlessRound();
    }
}


function getSaveKey() {
    if (gameType === 'quote') return `zenlessdle_mindscape_save_${TODAY_DATE_STR}`;
    if (gameType === 'skill') return `zenlessdle_skill_save_${TODAY_DATE_STR}`;
    return `zenlessdle_save_${TODAY_DATE_STR}`;
}

function getPoolForType(type = gameType) {
    if (type === 'quote') return AGENTS.filter(x => Boolean(x.artIcon));
    if (type === 'skill') return AGENTS.filter(x => Boolean(x.skillIcon));
    return AGENTS;
}

function getDailyTarget(type = gameType) {
    const pool = getPoolForType(type);
    if (!pool.length) return null;
    const now = new Date();
    const seed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
    if (type === 'quote') return pool[(seed * 17 + 11) % pool.length];
    if (type === 'skill') return pool[(seed * 31 + 23) % pool.length];
    return pool[seed % pool.length];
}

function pickQuoteForTarget(item, seedVal) {
    if (!item || !Array.isArray(item.voicelines) || item.voicelines.length === 0) return null;
    const withAudio = item.voicelines.filter(v => Boolean(v.audio));
    const pool = withAudio.length > 0 ? withAudio : item.voicelines;
    return pool[Math.abs(seedVal) % pool.length];
}

function getPlayableQuoteAudio(item) {
    if (currentQuote && currentQuote.audio) return currentQuote.audio;
    if (!item || !Array.isArray(item.voicelines)) return '';
    const found = item.voicelines.find(v => Boolean(v.audio));
    return found ? found.audio : '';
}

function getWrongCount() {
    if (!TARGET_AGENT) return 0;
    return guessesHistory.filter(name => name !== TARGET_AGENT.name).length;
}

function stopQuoteAudio() { /* Mindscape mode has no audio */ }

function syncGameTypeUI() {
    if (btnTypeClassic) btnTypeClassic.classList.toggle('active', gameType === 'classic');
    if (btnTypeQuote) btnTypeQuote.classList.toggle('active', gameType === 'quote');
    if (btnTypeSkill) btnTypeSkill.classList.toggle('active', gameType === 'skill');
    if (tableScrollWrapper) tableScrollWrapper.style.display = gameType === 'classic' ? '' : 'none';
    if (quoteStageEl) quoteStageEl.classList.toggle('visible', gameType === 'quote');
    if (skillStageEl) skillStageEl.classList.toggle('visible', gameType === 'skill');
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
    if (window.CG) window.CG.sfx('click');
    if (gameMode === 'endless') startEndlessRound();
    else resetToDaily();
}

function renderStageGuessChip(container, item, isCorrect) {
    if (!container || !item) return;
    const chip = document.createElement('div');
    chip.className = 'stage-guess-chip' + (isCorrect ? ' correct' : '');
    const img = document.createElement('img');
    img.src = item.image;
    img.alt = item.name;
    const name = document.createElement('span');
    name.textContent = item.name;
    const status = document.createElement('i');
    status.className = `fa-solid ${isCorrect ? 'fa-check' : 'fa-xmark'} chip-status`;
    chip.appendChild(img);
    chip.appendChild(name);
    chip.appendChild(status);
    container.insertBefore(chip, container.firstChild);
}

function drawPixelatedOnCanvas(canvas, img, pixelSize) {
    if (!canvas || !img || !img.complete || !img.naturalWidth) return;
    const w = canvas.width, h = canvas.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);

    // Preserve image aspect ratio with cover-crop so wide Mindscape art never stretches
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const scale = Math.max(w / iw, h / ih);
    const sw = w / scale, sh = h / scale;
    const sx = (iw - sw) / 2, sy = (ih - sh) / 2;

    if (!pixelSize || pixelSize <= 0) {
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
        canvas.classList.add('revealed');
        return;
    }
    canvas.classList.remove('revealed');
    const pw = Math.max(1, Math.round(pixelSize * (w / h)));
    const ph = Math.max(1, pixelSize);
    const off = document.createElement('canvas');
    off.width = pw; off.height = ph;
    const offCtx = off.getContext('2d');
    if (!offCtx) return;
    offCtx.imageSmoothingEnabled = true;
    offCtx.drawImage(img, sx, sy, sw, sh, 0, 0, pw, ph);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, 0, 0, pw, ph, 0, 0, w, h);
}

function updateQuoteStage() {
    if (!quoteStageEl || !TARGET_AGENT || gameType !== 'quote') return;
    const wrongCount = getWrongCount();
    const revealed = gameOver;
    const pixelSize = getSkillPixelSize(wrongCount, revealed);
    const clarityPct = revealed ? 100 : Math.max(0, Math.min(99, Math.round((wrongCount / MAX_GUESSES) * 100)));
    const targetSrc = TARGET_AGENT.artIcon || TARGET_AGENT.image || '';
    if (quoteArtCanvas && targetSrc) {
        if (quoteArtImgSrc !== targetSrc || !quoteArtImgObj) {
            quoteArtImgSrc = targetSrc;
            const img = new Image();
            img.onload = () => {
                if (quoteArtImgSrc !== targetSrc) return;
                quoteArtImgObj = img;
                drawPixelatedOnCanvas(quoteArtCanvas, img, getSkillPixelSize(getWrongCount(), gameOver));
            };
            img.onerror = () => {
                if (quoteArtImgSrc !== targetSrc || !quoteArtCanvas) return;
                const ctx = quoteArtCanvas.getContext('2d');
                if (!ctx) return;
                ctx.clearRect(0, 0, quoteArtCanvas.width, quoteArtCanvas.height);
                ctx.fillStyle = 'rgba(255,255,255,0.65)';
                ctx.font = 'bold 28px sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('?', quoteArtCanvas.width / 2, quoteArtCanvas.height / 2);
            };
            img.src = targetSrc;
            quoteArtImgObj = img;
            const ctx = quoteArtCanvas.getContext('2d');
            if (ctx) ctx.clearRect(0, 0, quoteArtCanvas.width, quoteArtCanvas.height);
        } else if (quoteArtImgObj.complete && quoteArtImgObj.naturalWidth) {
            drawPixelatedOnCanvas(quoteArtCanvas, quoteArtImgObj, pixelSize);
        }
    }
    if (quoteClarityEl) {
        quoteClarityEl.innerHTML = revealed
            ? `Clarity: <strong>100%</strong>`
            : `Clarity: <strong>${clarityPct}%</strong> (${pixelSize}&times;${pixelSize})`;
    }
    if (quoteMetaEl) {
        const left = Math.max(0, MAX_GUESSES - guessesHistory.length);
        quoteMetaEl.textContent = revealed
            ? (lastGameWon ? `Solved in ${guessesHistory.length}/${MAX_GUESSES}` : `Answer: ${TARGET_AGENT.name}`)
            : `${left} guess${left === 1 ? '' : 'es'} left`;
    }
    if (quoteHintsEl) {
        quoteHintsEl.innerHTML = '';
        const h1 = document.createElement('div');
        h1.className = 'clue-pill' + (wrongCount >= 2 || revealed ? ' unlocked' : '');
        h1.innerHTML = (wrongCount >= 2 || revealed)
            ? `<i class="fa-solid fa-fire"></i> <strong>${escapeHtml(TARGET_AGENT.element)}</strong> &middot; ${escapeHtml(TARGET_AGENT.specialty)}`
            : `<i class="fa-solid fa-lock"></i> Hint 1 (${2 - wrongCount} wrong left)`;
        quoteHintsEl.appendChild(h1);
        const h2 = document.createElement('div');
        h2.className = 'clue-pill' + (wrongCount >= 4 || revealed ? ' unlocked' : '');
        h2.innerHTML = (wrongCount >= 4 || revealed)
            ? `<i class="fa-solid fa-flag"></i> <strong>${escapeHtml(TARGET_AGENT.faction)}</strong> &middot; v${escapeHtml(TARGET_AGENT.releaseVersion)}`
            : `<i class="fa-solid fa-lock"></i> Hint 2 (${4 - wrongCount} wrong left)`;
        quoteHintsEl.appendChild(h2);
    }
}

function getSkillPixelSize(wrongCount, revealed) {
    if (revealed) return 0;
    return SKILL_PIXEL_LEVELS[Math.min(wrongCount, SKILL_PIXEL_LEVELS.length - 1)];
}

function drawPixelatedSkillIcon(img, pixelSize) {
    if (!skillIconCanvas || !img || !img.complete || !img.naturalWidth) return;
    const w = skillIconCanvas.width, h = skillIconCanvas.height;
    const ctx = skillIconCanvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    if (!pixelSize || pixelSize <= 0) {
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(img, 0, 0, w, h);
        skillIconCanvas.classList.add('revealed');
        return;
    }
    skillIconCanvas.classList.remove('revealed');
    const off = document.createElement('canvas');
    off.width = pixelSize; off.height = pixelSize;
    const offCtx = off.getContext('2d');
    if (!offCtx) return;
    offCtx.imageSmoothingEnabled = true;
    offCtx.drawImage(img, 0, 0, pixelSize, pixelSize);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, 0, 0, pixelSize, pixelSize, 0, 0, w, h);
}

function updateSkillStage() {
    if (!skillStageEl || !TARGET_AGENT || gameType !== 'skill') return;
    const wrongCount = getWrongCount();
    const revealed = gameOver;
    const pixelSize = getSkillPixelSize(wrongCount, revealed);
    const clarityPct = revealed ? 100 : Math.max(0, Math.min(99, Math.round((wrongCount / MAX_GUESSES) * 100)));
    const targetSrc = TARGET_AGENT.skillIcon || '';
    if (skillIconCanvas && targetSrc) {
        if (skillImageSrc !== targetSrc || !skillImageObj) {
            skillImageSrc = targetSrc;
            const img = new Image();
            img.onload = () => {
                if (skillImageSrc !== targetSrc) return;
                skillImageObj = img;
                drawPixelatedSkillIcon(img, getSkillPixelSize(getWrongCount(), gameOver));
            };
            img.onerror = () => {
                if (skillImageSrc !== targetSrc || !skillIconCanvas) return;
                const ctx = skillIconCanvas.getContext('2d');
                if (!ctx) return;
                ctx.clearRect(0, 0, skillIconCanvas.width, skillIconCanvas.height);
                ctx.fillStyle = 'rgba(255,255,255,0.65)';
                ctx.font = 'bold 28px sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('?', skillIconCanvas.width / 2, skillIconCanvas.height / 2);
            };
            img.src = targetSrc;
            skillImageObj = img;
            const ctx = skillIconCanvas.getContext('2d');
            if (ctx) ctx.clearRect(0, 0, skillIconCanvas.width, skillIconCanvas.height);
        } else if (skillImageObj.complete && skillImageObj.naturalWidth) {
            drawPixelatedSkillIcon(skillImageObj, pixelSize);
        }
    }
    if (skillClarityEl) {
        skillClarityEl.innerHTML = revealed
            ? `Clarity: <strong>100%</strong>`
            : `Clarity: <strong>${clarityPct}%</strong> (${pixelSize}&times;${pixelSize})`;
    }
    if (skillGuessesLeftEl) {
        const left = Math.max(0, MAX_GUESSES - guessesHistory.length);
        skillGuessesLeftEl.textContent = revealed
            ? (lastGameWon ? `Solved in ${guessesHistory.length}/${MAX_GUESSES}` : `Answer: ${TARGET_AGENT.name}`)
            : `${left} guess${left === 1 ? '' : 'es'} left`;
    }
    if (skillHintsEl) {
        skillHintsEl.innerHTML = '';
        const h1 = document.createElement('div');
        h1.className = 'clue-pill' + (wrongCount >= 2 || revealed ? ' unlocked' : '');
        h1.innerHTML = (wrongCount >= 2 || revealed)
            ? `<i class="fa-solid fa-fire"></i> <strong>${escapeHtml(TARGET_AGENT.element)}</strong> &middot; ${escapeHtml(TARGET_AGENT.specialty)}`
            : `<i class="fa-solid fa-lock"></i> Hint 1 (${2 - wrongCount} wrong left)`;
        skillHintsEl.appendChild(h1);
        const h2 = document.createElement('div');
        h2.className = 'clue-pill' + (wrongCount >= 4 || revealed ? ' unlocked' : '');
        h2.innerHTML = (wrongCount >= 4 || revealed)
            ? `<i class="fa-solid fa-wand-magic-sparkles"></i> <strong>"${escapeHtml(TARGET_AGENT.skillName || 'W-Engine')}"</strong> &middot; ${escapeHtml(TARGET_AGENT.faction)}`
            : `<i class="fa-solid fa-lock"></i> Hint 2 (${4 - wrongCount} wrong left)`;
        skillHintsEl.appendChild(h2);
    }
}

function renderOtherModeSuggestions(container, modal) {
    if (!container) return;
    const modes = [
        { type: 'classic', label: 'Try Traits', icon: 'fa-table-cells' },
        { type: 'quote', label: 'Try Mindscape', icon: 'fa-image' },
        { type: 'skill', label: 'Try W-Engine', icon: 'fa-wand-magic-sparkles' }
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
    stopQuoteAudio();
    guessesHistory = [];
    if (quoteGuessListEl) quoteGuessListEl.innerHTML = '';
    if (quoteHintsEl) quoteHintsEl.innerHTML = '';
    if (skillGuessListEl) skillGuessListEl.innerHTML = '';
    if (skillHintsEl) skillHintsEl.innerHTML = '';
    gameOver = false;
    lastGameWon = false;
    guessesContainer.innerHTML = '';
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
    TARGET_AGENT = pool[Math.floor(Math.random() * pool.length)];
    currentQuote = gameType === 'quote' ? pickQuoteForTarget(TARGET_AGENT, Math.floor(Math.random() * 1000)) : null;
    updateEndlessHUD();
    if (gameType === 'quote') {
        updateQuoteStage();
        toastEl.textContent = `Mindscape Endless Round ${endlessRound}! Guess from the art!`;
    } else if (gameType === 'skill') {
        updateSkillStage();
        toastEl.textContent = `W-Engine Endless Round ${endlessRound}! Guess from the icon!`;
    } else {
        toastEl.textContent = `Endless Round ${endlessRound}! Guess the mystery agent!`;
    }
}

function resetToDaily() {
    resetBoard();
    const now = new Date();
    const seed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
    TARGET_AGENT = getDailyTarget(gameType);
    currentQuote = gameType === 'quote' ? pickQuoteForTarget(TARGET_AGENT, seed) : null;
    restoreProgress();
    if (gameType === 'quote') {
        updateQuoteStage();
        if (!gameOver) toastEl.textContent = "Guess today's agent from their pixelated Mindscape art!";
    } else if (gameType === 'skill') {
        updateSkillStage();
        if (!gameOver) toastEl.textContent = "Guess today's agent from the pixelated icon!";
    } else if (!gameOver) {
        toastEl.textContent = "Guess today's mystery agent!";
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
if (btnTypeSkill) btnTypeSkill.addEventListener('click', () => setGameType('skill'));
if (btnFooterNextRound) {
    btnFooterNextRound.addEventListener('click', () => {
        if (gameMode === 'endless') { endlessRound++; startEndlessRound(); }
        else setGameMode('endless');
    });
}
syncGameTypeUI();

btnNextRound.addEventListener('click', () => {
    hideModal(victoryModal);
    stopConfetti();
    endlessRound++;
    startEndlessRound();
});

btnNextRoundLose.addEventListener('click', () => {
    hideModal(gameoverModal);
    endlessRound++;
    startEndlessRound();
});

btnCloseLose.addEventListener('click', () => hideModal(gameoverModal));
btnShareLose.addEventListener('click', () => shareResults(btnShareLose, false));

// --- Keyboard Shortcuts ---
document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (isEditableTarget(e.target) || isEditableTarget(document.activeElement)) return;

    if (e.key === '?') {
        e.preventDefault();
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

function normalizeName(name) {
    if (!name) return '';
    return String(name).toLowerCase().replace(/[^a-z0-9]/g, '');
}

async function fetchAgentsData() {
    try {
        const res = await fetch(AGENTS_URL);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();

        AGENTS = Object.keys(data).map(key => {
            const a = data[key];
            return {
                id: key,
                name: a.name || key,
                image: a.image || '',
                element: a.element || 'Unknown',
                specialty: a.specialty || 'Unknown',
                rarity: a.rarity || 'Unknown',
                version: a.releaseVersion || a.version || 'Unknown',
                faction: a.faction || 'Unknown',
                gender: a.gender || 'Unknown',
                releaseVersion: a.releaseVersion || a.version || 'Unknown',
                voicelines: Array.isArray(a.voicelines) ? a.voicelines : [],
                skillIcon: a.skillIcon || '',
                skillName: a.skillName || '',
                artIcon: a.artIcon || a.image || '',
                artLabel: a.artLabel || 'Mindscape'
            };
        }).sort((a, b) => a.name.localeCompare(b.name));

        if (!AGENTS || AGENTS.length === 0) {
            throw new Error('No agents loaded from ' + AGENTS_URL);
        }

        const now = new Date();
        const seed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
        TARGET_AGENT = AGENTS[seed % AGENTS.length];

        inputEl.placeholder = "Enter agent name...";
        toastEl.textContent = "Guess today's mystery agent!";
        updateStatsDisplay();
        updateCountdown();
        setInterval(updateCountdown, 1000);
        restoreProgress();
    } catch (err) {
        console.error('Failed to load agents from:', AGENTS_URL, err);
        toastEl.textContent = "Error loading agent data. Serve over HTTP/S to play.";
        inputEl.disabled = true;
        btnGuess.disabled = true;
    }
}

function compareAttribute(val1, val2) {
    if (val1 === val2) return 'correct';
    const list1 = String(val1).split(/\s*,\s*/).map(s => s.trim().toLowerCase());
    const list2 = String(val2).split(/\s*,\s*/).map(s => s.trim().toLowerCase());
    if (list1.some(v => list2.includes(v))) return 'partial';
    return 'wrong';
}

function parseVersion(version) {
    if (!version || version === 'Unknown') return NaN;
    const match = String(version).trim().match(/^(\d+)(?:\.(\d+))?/);
    if (!match) return NaN;
    const major = parseInt(match[1], 10);
    const minor = parseInt(match[2] || '0', 10);
    return major * 1000 + minor;
}

function getVersionDirection(guessVersion, targetVersion) {
    const g = parseVersion(guessVersion);
    const t = parseVersion(targetVersion);
    if (isNaN(g) || isNaN(t)) return null;
    if (g < t) return 'higher';
    if (g > t) return 'lower';
    return null;
}

function handleAutocomplete() {
    const val = inputEl.value.toLowerCase().trim();
    suggestionsEl.innerHTML = '';

    if (!val || AGENTS.length === 0) {
        currentMatches = [];
        suggestionsEl.style.display = 'none';
        return;
    }

    currentMatches = AGENTS.filter(c =>
        c.name.toLowerCase().startsWith(val) && !guessesHistory.includes(c.name)
    )
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, 8);

    if (currentMatches.length > 0) {
        suggestionsEl.style.display = 'block';
        currentMatches.forEach((a, idx) => {
            const div = document.createElement('div');
            div.className = `suggestion-item ${idx === 0 ? 'active' : ''}`;
            div.setAttribute('role', 'option');
            div.dataset.index = idx;

            const info = document.createElement('div');
            info.className = 'suggestion-info';

            const img = document.createElement('img');
            img.src = a.image;
            img.alt = a.name;

            const nameSpan = document.createElement('span');
            nameSpan.textContent = a.name;

            info.appendChild(img);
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
                selectAgent(a.name);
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

function selectAgent(name) {
    inputEl.value = name;
    suggestionsEl.style.display = 'none';
    inputEl.focus();
}

function triggerShake() {
    Sound.invalid();
    if (!isMotionOn()) return;
    inputWrapper.classList.remove('shake');
    void inputWrapper.offsetWidth;
    inputWrapper.classList.add('shake');
}

inputEl.addEventListener('keydown', e => {
    const isSuggestionsVisible = suggestionsEl.style.display === 'block' && currentMatches.length > 0;
    if (e.key === 'Escape' && isSuggestionsVisible) {
        suggestionsEl.style.display = 'none';
        return;
    }
    if (e.key === 'Tab' && isSuggestionsVisible) {
        e.preventDefault();
        const idx = suggestionActiveIndex >= 0 ? suggestionActiveIndex : 0;
        selectAgent(currentMatches[idx].name);
    } else if (e.key === 'ArrowDown' && isSuggestionsVisible) {
        e.preventDefault();
        suggestionActiveIndex = (suggestionActiveIndex + 1) % currentMatches.length;
        updateActiveSuggestion();
    } else if (e.key === 'ArrowUp' && isSuggestionsVisible) {
        e.preventDefault();
        suggestionActiveIndex = (suggestionActiveIndex - 1 + currentMatches.length) % currentMatches.length;
        updateActiveSuggestion();
    } else if (e.key === 'Enter') {
        if (isSuggestionsVisible && suggestionActiveIndex >= 0) {
            e.preventDefault();
            selectAgent(currentMatches[suggestionActiveIndex].name);
        } else {
            submitGuess();
        }
    }
});

const ATTR_ICONS = {
    element: 'fa-fire',
    specialty: 'fa-crosshairs',
    rarity: 'fa-star',
    version: 'fa-flag',
    faction: 'fa-flag',
    gender: 'fa-venus-mars'
};

const ATTR_STATUS_ICONS = {
    correct: 'fa-check',
    partial: 'fa-circle-half-stroke',
    wrong: 'fa-xmark'
};

// --- Eliminated-Trait Helper Chips Above Search Box ---
function updateTraitHelper() {
    if (!traitHelperEl) return;
    if (!guessesHistory.length || !TARGET_AGENT) {
        traitHelperEl.classList.remove('visible');
        traitHelperEl.innerHTML = '';
        return;
    }
    const keys = [
        { key: 'gender', label: 'Gender' },
        { key: 'element', label: 'Elem' },
        { key: 'specialty', label: 'Spec' },
        { key: 'rarity', label: 'Rank' },
        { key: 'faction', label: 'Faction' }
    ];
    const confirmed = new Map();
    const eliminated = new Set();
    let minVer = null;
    let maxVer = null;

    guessesHistory.forEach(name => {
        const a = AGENTS.find(x => x.name === name);
        if (!a) return;
        keys.forEach(({ key, label }) => {
            const st = compareAttribute(a[key], TARGET_AGENT[key]);
            if (st === 'correct') confirmed.set(key, `${label}: ${a[key]}`);
            else if (st === 'wrong') eliminated.add(a[key]);
        });
        const dir = getVersionDirection(a.releaseVersion, TARGET_AGENT.releaseVersion);
        const vNum = parseVersion(a.releaseVersion);
        if (!isNaN(vNum)) {
            if (dir === 'higher' && (minVer === null || vNum > minVer.num)) minVer = { num: vNum, str: a.releaseVersion };
            if (dir === 'lower' && (maxVer === null || vNum < maxVer.num)) maxVer = { num: vNum, str: a.releaseVersion };
            if (compareAttribute(a.releaseVersion, TARGET_AGENT.releaseVersion) === 'correct') {
                confirmed.set('releaseVersion', `v${a.releaseVersion}`);
            }
        }
    });

    traitHelperEl.innerHTML = '';
    confirmed.forEach((text) => {
        const chip = document.createElement('span');
        chip.className = 'trait-chip confirmed';
        chip.innerHTML = `<i class="fa-solid fa-check"></i> ${escapeHtml(text)}`;
        traitHelperEl.appendChild(chip);
    });
    if (!confirmed.has('releaseVersion') && (minVer || maxVer)) {
        const chip = document.createElement('span');
        chip.className = 'trait-chip range';
        const lo = minVer ? `>${minVer.str}` : '';
        const hi = maxVer ? `<${maxVer.str}` : '';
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
    if (!hintBox || !TARGET_AGENT) return;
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
        c1.innerHTML = `<i class="fa-solid fa-crosshairs"></i> <strong>${escapeHtml(TARGET_AGENT.specialty)}</strong> · ${escapeHtml(TARGET_AGENT.element)}`;
    } else {
        c1.innerHTML = `<i class="fa-solid fa-lock"></i> Specialty &amp; Element (${3 - n} left)`;
    }
    hintBox.appendChild(c1);

    const c2 = document.createElement('div');
    c2.className = 'clue-pill' + (n >= 5 ? ' unlocked' : '');
    if (n >= 5) {
        const firstLetter = TARGET_AGENT.name.charAt(0);
        c2.innerHTML = `<i class="fa-solid fa-lightbulb"></i> <strong>v${escapeHtml(TARGET_AGENT.releaseVersion)}</strong> · Starts '<strong>${escapeHtml(firstLetter)}</strong>' (${TARGET_AGENT.name.length} chars)`;
    } else {
        c2.innerHTML = `<i class="fa-solid fa-lock"></i> Version &amp; Initial (${5 - n} left)`;
    }
    hintBox.appendChild(c2);

    const c3 = document.createElement('div');
    c3.className = 'clue-pill' + (n >= 7 ? ' unlocked' : '');
    if (n >= 7) {
        if (TARGET_AGENT.image) {
            const img = document.createElement('img');
            img.src = TARGET_AGENT.image;
            img.alt = 'Agent silhouette';
            img.className = 'clue-silhouette';
            img.onerror = () => { img.style.display = 'none'; };
            c3.appendChild(img);
        }
        const span = document.createElement('span');
        span.innerHTML = `<strong>Faction:</strong> ${escapeHtml(TARGET_AGENT.faction)}`;
        c3.appendChild(span);
    } else {
        c3.innerHTML = `<i class="fa-solid fa-lock"></i> Faction &amp; Silhouette (${7 - n} left)`;
    }
    hintBox.appendChild(c3);

    hintBox.classList.add('visible');
}

function submitGuess() {
    if (gameOver || !TARGET_AGENT) return;
    initAudio();

    const val = inputEl.value.trim();
    if (!val) {
        toastEl.textContent = 'Please enter an agent name.';
        triggerShake();
        return;
    }

    let guessedAgent = AGENTS.find(a => normalizeName(a.name) === normalizeName(val));
    if (!guessedAgent) guessedAgent = AGENTS.find(a => a.name.toLowerCase() === val.toLowerCase());
    if (!guessedAgent) guessedAgent = AGENTS.find(a => a.name.toLowerCase().startsWith(val.toLowerCase()) || a.name.toLowerCase().includes(val.toLowerCase()));
    if (!guessedAgent && currentMatches.length > 0) {
        const idx = suggestionActiveIndex >= 0 ? suggestionActiveIndex : 0;
        guessedAgent = currentMatches[idx];
    }

    if (!guessedAgent) {
        toastEl.textContent = "Agent not found!";
        triggerShake();
        return;
    }

    if (guessesHistory.includes(guessedAgent.name)) {
        toastEl.textContent = "Already Guessed!";
        triggerShake();
        return;
    }

    guessesHistory.push(guessedAgent.name);
    const isCorrect = guessedAgent.name === TARGET_AGENT.name;
    if (gameType === 'quote') renderStageGuessChip(quoteGuessListEl, guessedAgent, isCorrect);
    else if (gameType === 'skill') renderStageGuessChip(skillGuessListEl, guessedAgent, isCorrect);
    else renderRowUI(guessedAgent, true);
    Sound.guess();

    inputEl.value = '';
    suggestionsEl.style.display = 'none';

    if (isCorrect) {
        gameOver = true;
        lastGameWon = true;
        Sound.win();
        toastEl.textContent = `Splendid! Zenlessdle Solved!`;
        inputEl.disabled = true;
        btnGuess.disabled = true;

        if (gameMode === 'daily') {
            if (gameType === 'classic') recordGameResult(true, guessesHistory.length);
            saveProgress(true);
        } else {
            recordEndlessResult(true);
        }
        if (gameType === 'quote') updateQuoteStage();
        else if (gameType === 'skill') updateSkillStage();
        else { checkHintState(); updateTraitHelper(); }
        triggerVictoryModal(TARGET_AGENT);
    } else if (guessesHistory.length >= MAX_GUESSES) {
        gameOver = true;
        lastGameWon = false;
        Sound.lose();
        toastEl.textContent = `Game Over! Agent was: ${TARGET_AGENT.name}`;
        inputEl.disabled = true;
        btnGuess.disabled = true;

        if (gameMode === 'daily') {
            if (gameType === 'classic') recordGameResult(false, 0);
            saveProgress(false);
        } else {
            recordEndlessResult(false);
        }
        if (gameType === 'quote') updateQuoteStage();
        else if (gameType === 'skill') updateSkillStage();
        else { checkHintState(); updateTraitHelper(); }
        triggerGameOverModal(TARGET_AGENT);
    } else {
        toastEl.textContent = `${MAX_GUESSES - guessesHistory.length} guesses left`;
        if (gameType === 'quote') updateQuoteStage();
        else if (gameType === 'skill') updateSkillStage();
        else { checkHintState(); updateTraitHelper(); }
        if (gameMode === 'daily') saveProgress(false);
    }
}

function renderRowUI(agent, shouldAnimate = false) {
    const animate = shouldAnimate && isMotionOn();
    const row = document.createElement('div');
    row.className = 'guess-row';

    const fields = [
        { key: 'gender', val: agent.gender, label: 'Gender' },
        { key: 'element', val: agent.element, label: 'Element' },
        { key: 'specialty', val: agent.specialty, label: 'Specialty' },
        { key: 'rarity', val: agent.rarity, label: 'Rarity' },
        { key: 'releaseVersion', val: agent.releaseVersion, label: 'Release Version' },
        { key: 'faction', val: agent.faction, label: 'Faction' }
    ];

    const agentCard = document.createElement('div');
    agentCard.className = 'attribute-box agent-card';
    if (animate) agentCard.classList.add('animate-flip');

    const avatar = document.createElement('img');
    avatar.src = agent.image;
    avatar.className = 'agent-avatar';
    avatar.alt = agent.name;

    const nameSpan = document.createElement('span');
    nameSpan.textContent = agent.name;

    agentCard.appendChild(avatar);
    agentCard.appendChild(nameSpan);
    row.appendChild(agentCard);

    fields.forEach((f, idx) => {
        const status = compareAttribute(f.val, TARGET_AGENT[f.key]);
        const box = document.createElement('div');
        box.className = 'attribute-box ' + status;
        box.setAttribute('data-label', f.label || f.key);
        if (animate) {
            box.classList.add('animate-flip');
            box.style.animationDelay = `${(idx + 1) * 0.1}s`;
        }

        const iconKey = f.key === 'releaseVersion' ? 'version' : f.key;
        const attrImgUrl = getAttrIconUrl(f.key, f.val);
        if (attrImgUrl) {
            box.classList.add('has-attr-img');
            box.title = f.val;
            box.setAttribute('aria-label', `${f.label}: ${f.val}`);
            const img = document.createElement('img');
            img.src = attrImgUrl;
            img.alt = f.val;
            img.className = 'attr-img';
            img.onerror = () => {
                img.remove();
                box.classList.remove('has-attr-img');
                const fbIcon = document.createElement('i');
                fbIcon.className = `fa-solid ${ATTR_ICONS[iconKey] || 'fa-star'} attr-icon`;
                const fbText = document.createElement('span');
                fbText.textContent = f.val;
                box.insertBefore(fbText, box.firstChild);
                box.insertBefore(fbIcon, box.firstChild);
            };
            box.appendChild(img);
        } else {
            const icon = document.createElement('i');
            icon.className = `fa-solid ${ATTR_ICONS[iconKey] || 'fa-star'} attr-icon`;
            box.appendChild(icon);
            const valueSpan = document.createElement('span');
            valueSpan.textContent = f.val;
            box.appendChild(valueSpan);
        }

        if (f.key === 'releaseVersion') {
            const direction = getVersionDirection(f.val, TARGET_AGENT.releaseVersion);
            if (direction === 'higher') {
                const dirIcon = document.createElement('i');
                dirIcon.className = 'fa-solid fa-arrow-up attr-dir';
                dirIcon.title = `Target released in a newer version`;
                box.appendChild(dirIcon);
            } else if (direction === 'lower') {
                const dirIcon = document.createElement('i');
                dirIcon.className = 'fa-solid fa-arrow-down attr-dir';
                dirIcon.title = `Target released in an older version`;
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

function triggerVictoryModal(agent) {
    if (!agent) return;

    winAvatar.src = agent.image || '';
    winName.textContent = agent.name || 'Agent';
    winElement.textContent = agent.element || 'Unknown';
    winSpecialty.textContent = agent.specialty || 'Unknown';
    winRarity.textContent = agent.rarity || 'Unknown';
    winVersion.textContent = agent.releaseVersion || 'Unknown';
    winFaction.textContent = agent.faction || 'Unknown';
    winGender.textContent = agent.gender || 'Unknown';

    renderEmojiGridPreview(winEmojiGrid);
    renderOtherModeSuggestions(winOtherModesEl, victoryModal);

    const stats = getStats();
    renderGuessDistribution(guessDistributionEl, stats, gameMode === 'daily' ? guessesHistory.length : null);

    showModal(victoryModal);
    syncFooterNextButton();
    runConfetti();
}

function triggerGameOverModal(agent) {
    if (!agent) return;

    loseAvatar.src = agent.image || '';
    loseName.textContent = agent.name || 'Agent';
    loseElement.textContent = agent.element || 'Unknown';
    loseSpecialty.textContent = agent.specialty || 'Unknown';
    loseRarity.textContent = agent.rarity || 'Unknown';
    loseVersion.textContent = agent.releaseVersion || agent.version || 'Unknown';
    loseFaction.textContent = agent.faction || 'Unknown';
    loseGender.textContent = agent.gender || 'Unknown';

    renderEmojiGridPreview(loseEmojiGrid);
    renderOtherModeSuggestions(loseOtherModesEl, gameoverModal);

    showModal(gameoverModal);
    syncFooterNextButton();
}

function restoreProgress() {
    let saved = null;
    try {
        saved = JSON.parse(localStorage.getItem(getSaveKey()));
    } catch (e) { saved = null; }
    if (!saved) return;

    guessesHistory = saved.history || [];
    gameOver = Boolean(saved.gameOver);
    lastGameWon = saved.passed || false;

    guessesHistory.forEach(agentName => {
        const agent = AGENTS.find(a => a.name === agentName);
        if (!agent) return;
        if (gameType === 'quote') renderStageGuessChip(quoteGuessListEl, agent, agent.name === TARGET_AGENT.name);
        else if (gameType === 'skill') renderStageGuessChip(skillGuessListEl, agent, agent.name === TARGET_AGENT.name);
        else renderRowUI(agent, false);
    });

    if (gameType === 'quote') updateQuoteStage();
    else if (gameType === 'skill') updateSkillStage();
    else { checkHintState(); updateTraitHelper(); }

    syncFooterNextButton();
    if (gameOver) {
        inputEl.disabled = true;
        btnGuess.disabled = true;
        if (saved.passed) {
            toastEl.textContent = `Daily Zenlessdle Solved!`;
        } else {
            toastEl.textContent = `Mystery Agent was: ${TARGET_AGENT.name}`;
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

// Start Game
fetchAgentsData();

inputEl.addEventListener('input', debounce(handleAutocomplete, 150));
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
        id: 'zenlessdle', name: 'Zenlessdle', href: 'wordGames/zenlessdle.html',
        inputEl, btnGuess, guessesContainer, toastEl, victoryModal, gameoverModal,
        getPool: () => AGENTS,
        getTarget: () => TARGET_AGENT,
        getHistory: () => guessesHistory,
        getMaxGuesses: () => MAX_GUESSES,
        freeCoopActive: () => mpFreeCoop,
        extraModes: [
            { id: 'mindscape_coop', label: '2–4P Mindscape Co-op', desc: 'Guess together from pixelated Mindscape art' },
            { id: 'skill_coop', label: '2–4P W-Engine Co-op', desc: 'Guess together from a pixelated W-Engine icon' }
        ],
        onCustomStart(ctx) {
            mpFreeCoop = true;
            const t = ctx.mode === 'mindscape_coop' ? 'quote' : 'skill';
            const pool = getPoolForType(t);
            if (!pool.length) return;
            enterEndlessNoSideEffect(t);
            TARGET_AGENT = ctx.rng.pick(pool);
            if (t === 'quote') updateQuoteStage();
            else updateSkillStage();
            if (window.CGMP && CGMP.setHud) {
                CGMP.setHud({ localLabel: 'Team Guesses', localValue: `0/${MAX_GUESSES}`, peerLabel: 'Mode', peerValue: t === 'quote' ? 'Mindscape Co-op' : 'W-Engine Co-op', status: 'Free-for-all — anyone can guess!', turn: 'local' });
            }
            if (toastEl) toastEl.textContent = `${t === 'quote' ? 'Mindscape' : 'W-Engine'} Co-op! Anyone can guess!`;
        },
        onCustomExit() { mpFreeCoop = false; },
        onModeSwitch(type, seed) {
            const s = Math.abs(Number(seed) || 0);
            mpFreeCoop = type !== 'classic';
            enterEndlessNoSideEffect(type);
            const pool = getPoolForType(type);
            TARGET_AGENT = pool[s % pool.length] || AGENTS[0];
            if (type === 'quote') {
                updateQuoteStage();
                if (toastEl) toastEl.textContent = 'Host switched to Mindscape mode!';
            } else if (type === 'skill') {
                updateSkillStage();
                if (toastEl) toastEl.textContent = 'Host switched to W-Engine mode!';
            } else {
                if (toastEl) toastEl.textContent = 'Host switched to Traits mode!';
            }
        },
        startOnlineRound(picked) {
            mpFreeCoop = false;
            enterEndlessNoSideEffect('classic');
            TARGET_AGENT = picked;
        },
        submitName(name) { inputEl.value = name; submitGuess(); },
        exitOnline() { mpFreeCoop = false; setGameMode('daily'); }
    });
}
