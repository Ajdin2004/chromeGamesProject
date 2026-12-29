// --- CG Shell SFX & Motion Helpers (CG.sfx only, no raw AudioContext) ---
function playSfx(type) {
    if (window.CG && typeof window.CG.sfx === 'function') {
        window.CG.sfx(type);
    }
}

function isMotionOn() {
    return !window.CG || window.CG.getTheme().motion === 'on';
}

function debounce(fn, wait = 140) {
    let t;
    return function (...args) {
        clearTimeout(t);
        t = setTimeout(() => fn.apply(this, args), wait);
    };
}

// Local bundled Talos-II Operators dataset
const CHARACTERS_URL = '../data/endfield_characters.json';

const ELEMENT_COLORS = {
    Physical: '#cbd5e1',
    Heat: '#f97316',
    Cryo: '#38bdf8',
    Electric: '#facc15',
    Nature: '#4ade80'
};

let CHARACTERS = [];
let TARGET_CHARACTER = null;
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
let lastEndlessTarget = null;
let activeFilter = null; // { type: 'class'|'element', value: string } | null

// DOM Elements
const searchContainer = document.getElementById('search-container');
const inputEl = document.getElementById('character-input');
const inputWrapper = document.getElementById('input-wrapper');
const btnGuess = document.getElementById('btn-guess');
const filterChipsEl = document.getElementById('filter-chips');
const suggestionsEl = document.getElementById('suggestions');
const guessesContainer = document.getElementById('guesses-container');
const toastEl = document.getElementById('toast');
const hintBox = document.getElementById('hint-box');
const traitHelperEl = document.getElementById('trait-helper');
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
const tableScrollWrapper = document.querySelector('.table-scroll-wrapper');
const quoteStageEl = document.getElementById('quote-stage');
const quoteSpeakerEl = document.getElementById('quote-speaker');
const quoteTextEl = document.getElementById('quote-text');
const quoteContextEl = document.getElementById('quote-context');
const btnPlayQuoteAudio = document.getElementById('btn-play-quote-audio');
const quoteMetaEl = document.getElementById('quote-meta');
const quoteHintsEl = document.getElementById('quote-hints');
const quoteGuessListEl = document.getElementById('quote-guess-list');
const skillStageEl = document.getElementById('skill-stage');
const skillIconCanvas = document.getElementById('skill-icon-canvas');
const skillClarityEl = document.getElementById('skill-clarity');
const skillGuessesLeftEl = document.getElementById('skill-guesses-left');
const skillHintsEl = document.getElementById('skill-hints');
const skillGuessListEl = document.getElementById('skill-guess-list');
let skillImageObj = null;
let skillImageSrc = '';
const SKILL_PIXEL_LEVELS = [5, 7, 10, 13, 18, 24, 32, 44];
let quoteAudioPlayer = null;
let quoteAudioPlaying = false;
let duckedBgMusicVolume = null;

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
const winTitle = document.getElementById('win-title');
const winClass = document.getElementById('win-class');
const winElement = document.getElementById('win-element');
const winWeapon = document.getElementById('win-weapon');
const winRarity = document.getElementById('win-rarity');
const winFaction = document.getElementById('win-faction');
const winGender = document.getElementById('win-gender');
const winVersion = document.getElementById('win-version');
const winEmojiGrid = document.getElementById('win-emoji-grid');
const winOtherModesEl = document.getElementById('win-other-modes');
const guessDistributionEl = document.getElementById('guess-distribution');
const btnShare = document.getElementById('btn-share');
const btnCloseWin = document.getElementById('btn-close-win');

// Game over modal elements
const loseAvatar = document.getElementById('lose-avatar');
const loseName = document.getElementById('lose-name');
const loseTitle = document.getElementById('lose-title');
const loseClass = document.getElementById('lose-class');
const loseElement = document.getElementById('lose-element');
const loseWeapon = document.getElementById('lose-weapon');
const loseRarity = document.getElementById('lose-rarity');
const loseFaction = document.getElementById('lose-faction');
const loseGender = document.getElementById('lose-gender');
const loseVersion = document.getElementById('lose-version');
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

// --- Element Color Helpers ---
function getElementColor(element) {
    return ELEMENT_COLORS[element] || '#f5c400';
}

function createElementDot(element) {
    const dot = document.createElement('span');
    dot.className = 'elem-dot';
    dot.style.backgroundColor = getElementColor(element);
    dot.setAttribute('aria-hidden', 'true');
    return dot;
}

// --- Stats System ---
const STATS_KEY = 'endfieldle_stats';
const ENDLESS_KEY = 'endfieldle_endless_stats';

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

// --- Share Function ---
function getEmojiGridRows() {
    if (gameType === 'quote' || gameType === 'skill') {
        const row = guessesHistory.map(n => n === TARGET_CHARACTER.name ? '🟩' : '🟥').join('');
        return row ? [row] : [];
    }
    const attrKeys = ['gender', 'class', 'element', 'weapon', 'rarity', 'faction', 'releaseVersion'];
    return guessesHistory.map(opName => {
        const op = CHARACTERS.find(c => c.name === opName);
        if (!op) return '';
        return attrKeys.map(key => {
            const status = compareAttribute(op[key], TARGET_CHARACTER[key]);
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
        color: ['#f5c400', '#38bdf8', '#22c55e', '#f97316', '#4ade80', '#facc15'][Math.floor(Math.random() * 6)],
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
[victoryModal, gameoverModal, statsModal, helpModal].forEach(modal => {
    if (!modal) return;
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            hideModal(modal);
            if (modal === victoryModal) stopConfetti();
        }
    });
});

// --- Background Music Control ---
window.AtelierMedia.initMusic({
    key: 'endfieldle',
    button: document.getElementById('btn-music'),
    audio: bgMusic,
    baseScale: 0.14,
    fallbackScale: 0.08,
    onPlaying: () => { if (toastEl) toastEl.textContent = "Guess today's mystery operator!"; },
    onBlocked: () => { if (toastEl) toastEl.textContent = 'Click anywhere on the page to enable audio.'; },
    onError: () => { if (toastEl) toastEl.textContent = 'Background music failed to load.'; }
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
        inputEl.placeholder = 'Enter operator name...';
        toastEl.textContent = "Guess today's mystery Talos-II operator!";
        resetToDaily();
    } else {
        btnEndlessMode.classList.add('active');
        btnDailyMode.classList.remove('active');
        endlessCounterEl.classList.add('visible');
        if (countdownBar) countdownBar.style.display = 'none';
        inputEl.placeholder = 'Enter operator name...';
        toastEl.textContent = 'Endless mode! Identify the mystery operator!';
        startEndlessRound();
    }
}

function getSaveKey() {
    if (gameType === 'quote') return `endfieldle_quote_save_${TODAY_DATE_STR}`;
    if (gameType === 'skill') return `endfieldle_ult_save_${TODAY_DATE_STR}`;
    return `endfieldle_save_${TODAY_DATE_STR}`;
}

function getPoolForType(type = gameType) {
    if (type === 'quote') return CHARACTERS.filter(c => Array.isArray(c.voicelines) && c.voicelines.length > 0);
    if (type === 'skill') return CHARACTERS.filter(c => Boolean(c.skillIcon));
    return CHARACTERS;
}

function pickQuoteForTarget(op, seedVal) {
    if (!op || !Array.isArray(op.voicelines) || op.voicelines.length === 0) return null;
    return op.voicelines[Math.abs(seedVal) % op.voicelines.length];
}

function getPlayableQuoteAudio(op) {
    if (currentQuote && currentQuote.audio) return currentQuote.audio;
    if (!op || !Array.isArray(op.voicelines)) return '';
    const found = op.voicelines.find(v => Boolean(v.audio));
    return found ? found.audio : '';
}

function getWrongCount() {
    if (!TARGET_CHARACTER) return 0;
    return guessesHistory.filter(name => name !== TARGET_CHARACTER.name).length;
}

function duckBgMusic() {
    if (!bgMusic || bgMusic.paused || duckedBgMusicVolume !== null) return;
    duckedBgMusicVolume = bgMusic.volume;
    bgMusic.volume = Math.max(0.01, bgMusic.volume * 0.18);
}

function restoreBgMusic() {
    if (duckedBgMusicVolume === null) return;
    if (bgMusic) { try { bgMusic.volume = duckedBgMusicVolume; } catch (e) {} }
    duckedBgMusicVolume = null;
}

function stopQuoteAudio() {
    if (quoteAudioPlayer) {
        try { quoteAudioPlayer.pause(); quoteAudioPlayer.currentTime = 0; } catch (e) {}
    }
    quoteAudioPlaying = false;
    restoreBgMusic();
    if (btnPlayQuoteAudio) btnPlayQuoteAudio.classList.remove('playing');
}

if (window.onVoVolumeChange) {
    window.onVoVolumeChange(v => { if (quoteAudioPlayer) quoteAudioPlayer.volume = v; });
}

function toggleQuoteAudio() {
    if (!TARGET_CHARACTER) return;
    const wrongCount = getWrongCount();
    if (wrongCount < 3 && !gameOver) return;
    const audioUrl = getPlayableQuoteAudio(TARGET_CHARACTER);
    if (!audioUrl) return;
    if (quoteAudioPlaying) {
        stopQuoteAudio();
        updateQuoteStage();
        return;
    }
    if (!quoteAudioPlayer || quoteAudioPlayer.src !== audioUrl) {
        stopQuoteAudio();
        quoteAudioPlayer = new Audio(audioUrl);
        quoteAudioPlayer.volume = getVoVolume();
        quoteAudioPlayer.addEventListener('ended', () => { quoteAudioPlaying = false; restoreBgMusic(); updateQuoteStage(); });
        quoteAudioPlayer.addEventListener('error', () => { quoteAudioPlaying = false; restoreBgMusic(); if (toastEl) toastEl.textContent = 'Voiceline audio failed to load.'; updateQuoteStage(); });
    }
    duckBgMusic();
    quoteAudioPlayer.play().then(() => { quoteAudioPlaying = true; updateQuoteStage(); }).catch(() => {
        quoteAudioPlaying = false;
        restoreBgMusic();
        if (toastEl) toastEl.textContent = 'Unable to play voiceline audio.';
        updateQuoteStage();
    });
}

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
    if (!skillStageEl || !TARGET_CHARACTER || gameType !== 'skill') return;
    const wrongCount = getWrongCount();
    const revealed = gameOver;
    const pixelSize = getSkillPixelSize(wrongCount, revealed);
    const clarityPct = revealed ? 100 : Math.max(0, Math.min(99, Math.round((wrongCount / MAX_GUESSES) * 100)));
    const targetSrc = TARGET_CHARACTER.skillIcon || '';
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
            ? (lastGameWon ? `Solved in ${guessesHistory.length}/${MAX_GUESSES}` : `Answer: ${TARGET_CHARACTER.name}`)
            : `${left} guess${left === 1 ? '' : 'es'} left`;
    }
    if (skillHintsEl) {
        skillHintsEl.innerHTML = '';
        const h1 = document.createElement('div');
        h1.className = 'clue-pill' + (wrongCount >= 2 || revealed ? ' unlocked' : '');
        h1.innerHTML = (wrongCount >= 2 || revealed)
            ? `<i class="fa-solid fa-chess-knight"></i> <strong>${escapeHtml(TARGET_CHARACTER.class)}</strong> &middot; ${escapeHtml(TARGET_CHARACTER.element)}`
            : `<i class="fa-solid fa-lock"></i> Hint 1 (${2 - wrongCount} wrong left)`;
        skillHintsEl.appendChild(h1);
        const h2 = document.createElement('div');
        h2.className = 'clue-pill' + (wrongCount >= 4 || revealed ? ' unlocked' : '');
        h2.innerHTML = (wrongCount >= 4 || revealed)
            ? `<i class="fa-solid fa-khanda"></i> <strong>${escapeHtml(TARGET_CHARACTER.weapon)}</strong> &middot; ${escapeHtml(TARGET_CHARACTER.faction)}`
            : `<i class="fa-solid fa-lock"></i> Hint 2 (${4 - wrongCount} wrong left)`;
        skillHintsEl.appendChild(h2);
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
    const q = currentQuote || pickQuoteForTarget(TARGET_CHARACTER, 0);
    if (quoteSpeakerEl) quoteSpeakerEl.textContent = revealed ? TARGET_CHARACTER.name : 'UNIDENTIFIED';
    if (quoteTextEl) quoteTextEl.textContent = q ? `"${q.text}"` : 'No voiceline available.';
    if (quoteContextEl) {
        quoteContextEl.textContent = revealed ? `// OPERATOR VERIFIED: ${TARGET_CHARACTER.name}` : '';
        quoteContextEl.style.display = revealed ? '' : 'none';
    }
    if (btnPlayQuoteAudio) {
        const audioUrl = getPlayableQuoteAudio(TARGET_CHARACTER);
        const unlocked = wrongCount >= 3 || revealed;
        if (!unlocked) {
            btnPlayQuoteAudio.disabled = true;
            btnPlayQuoteAudio.classList.remove('playing');
            btnPlayQuoteAudio.innerHTML = `<i class="fa-solid fa-lock"></i> Audio (${3 - wrongCount} wrong left)`;
        } else if (!audioUrl) {
            btnPlayQuoteAudio.disabled = true;
            btnPlayQuoteAudio.classList.remove('playing');
            btnPlayQuoteAudio.innerHTML = `<i class="fa-solid fa-volume-xmark"></i> No audio clip`;
        } else {
            btnPlayQuoteAudio.disabled = false;
            btnPlayQuoteAudio.classList.toggle('playing', quoteAudioPlaying);
            btnPlayQuoteAudio.innerHTML = quoteAudioPlaying
                ? `<i class="fa-solid fa-stop"></i> Stop Voiceline`
                : `<i class="fa-solid fa-volume-high"></i> Play Voiceline`;
        }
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
            ? `<i class="fa-solid fa-chess-knight"></i> <strong>${escapeHtml(TARGET_CHARACTER.class)}</strong> &middot; ${escapeHtml(TARGET_CHARACTER.element)}`
            : `<i class="fa-solid fa-lock"></i> Hint 1 (${2 - wrongCount} wrong left)`;
        quoteHintsEl.appendChild(h1);
        const h2 = document.createElement('div');
        h2.className = 'clue-pill' + (wrongCount >= 4 || revealed ? ' unlocked' : '');
        h2.innerHTML = (wrongCount >= 4 || revealed)
            ? `<i class="fa-solid fa-flag"></i> <strong>${escapeHtml(TARGET_CHARACTER.faction)}</strong> &middot; v${escapeHtml(TARGET_CHARACTER.releaseVersion)}`
            : `<i class="fa-solid fa-lock"></i> Hint 2 (${4 - wrongCount} wrong left)`;
        quoteHintsEl.appendChild(h2);
    }
}

function renderOtherModeSuggestions(container, modal) {
    if (!container) return;
    const modes = [
        { type: 'classic', label: 'Try Traits', icon: 'fa-table-cells' },
        { type: 'quote', label: 'Try Quote', icon: 'fa-quote-left' },
        { type: 'skill', label: 'Try Ability', icon: 'fa-wand-magic-sparkles' }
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
    gameOver = false;
    lastGameWon = false;
    activeFilter = null;
    syncFilterChipsUI();
    guessesContainer.innerHTML = '';
    if (quoteGuessListEl) quoteGuessListEl.innerHTML = '';
    if (quoteHintsEl) quoteHintsEl.innerHTML = '';
    if (skillGuessListEl) skillGuessListEl.innerHTML = '';
    if (skillHintsEl) skillHintsEl.innerHTML = '';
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

function pickDailyTarget() {
    const pool = getPoolForType(gameType);
    const now = new Date();
    const seed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
    if (gameType === 'quote') return pool[(seed * 17 + 11) % pool.length];
    if (gameType === 'skill') return pool[(seed * 31 + 23) % pool.length];
    return pool[seed % pool.length];
}

function startEndlessRound() {
    resetBoard();
    const basePool = getPoolForType(gameType);
    const pool = basePool.length > 1 && lastEndlessTarget
        ? basePool.filter(c => c.name !== lastEndlessTarget)
        : basePool;
    TARGET_CHARACTER = pool[Math.floor(Math.random() * pool.length)];
    lastEndlessTarget = TARGET_CHARACTER ? TARGET_CHARACTER.name : null;
    currentQuote = gameType === 'quote' ? pickQuoteForTarget(TARGET_CHARACTER, Math.floor(Math.random() * 1000)) : null;
    updateEndlessHUD();
    if (gameType === 'quote') {
        updateQuoteStage();
        toastEl.textContent = `Quote Endless Round ${endlessRound}! Who said this?`;
    } else if (gameType === 'skill') {
        updateSkillStage();
        toastEl.textContent = `Ult Endless Round ${endlessRound}! Guess from the icon!`;
    } else {
        toastEl.textContent = `Endless Round ${endlessRound}! Identify the mystery operator!`;
    }
}

function resetToDaily() {
    resetBoard();
    const now = new Date();
    const seed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
    TARGET_CHARACTER = pickDailyTarget();
    currentQuote = gameType === 'quote' ? pickQuoteForTarget(TARGET_CHARACTER, seed) : null;
    restoreProgress();
    if (gameType === 'quote') {
        updateQuoteStage();
        if (!gameOver) toastEl.textContent = "Who said today's voiceline?";
    } else if (gameType === 'skill') {
        updateSkillStage();
        if (!gameOver) toastEl.textContent = "Guess today's operator from their pixelated ultimate icon!";
    } else if (!gameOver) {
        toastEl.textContent = "Guess today's mystery Talos-II operator!";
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
if (btnPlayQuoteAudio) btnPlayQuoteAudio.addEventListener('click', toggleQuoteAudio);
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

function normalizeName(name) {
    if (!name) return '';
    return String(name).toLowerCase().replace(/[^a-z0-9]/g, '');
}

// --- Class & Element Quick-Filter Chips ---
function syncFilterChipsUI() {
    if (!filterChipsEl) return;
    const chips = filterChipsEl.querySelectorAll('.filter-chip');
    chips.forEach(chip => {
        const type = chip.dataset.type;
        const val = chip.dataset.val;
        const isAll = type === 'all' && !activeFilter;
        const isMatch = activeFilter && activeFilter.type === type && activeFilter.val === val;
        const active = Boolean(isAll || isMatch);
        chip.classList.toggle('active', active);
        chip.setAttribute('aria-pressed', String(active));
    });
}

function buildFilterChips() {
    if (!filterChipsEl || !CHARACTERS.length) return;
    filterChipsEl.innerHTML = '';
    const classes = Array.from(new Set(CHARACTERS.map(c => c.class).filter(Boolean))).sort();
    const elements = Array.from(new Set(CHARACTERS.map(c => c.element).filter(Boolean))).sort();

    const makeChip = (label, type, val) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'filter-chip' + (type === 'all' ? ' active' : '');
        btn.dataset.type = type;
        btn.dataset.val = val;
        btn.setAttribute('aria-pressed', type === 'all' ? 'true' : 'false');
        if (type === 'element') {
            btn.appendChild(createElementDot(val));
        }
        const txt = document.createElement('span');
        txt.textContent = label;
        btn.appendChild(txt);
        btn.addEventListener('click', () => {
            if (type === 'all') {
                activeFilter = null;
            } else if (activeFilter && activeFilter.type === type && activeFilter.val === val) {
                activeFilter = null;
            } else {
                activeFilter = { type, val };
            }
            playSfx('click');
            syncFilterChipsUI();
            handleAutocomplete();
            inputEl.focus();
        });
        return btn;
    };

    filterChipsEl.appendChild(makeChip('All', 'all', ''));
    classes.forEach(cls => filterChipsEl.appendChild(makeChip(cls, 'class', cls)));
    elements.forEach(el => filterChipsEl.appendChild(makeChip(el, 'element', el)));
}

// --- Load Operators Dataset ---
async function fetchCharactersData() {
    try {
        const res = await fetch(CHARACTERS_URL);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();

        CHARACTERS = Object.keys(data).map(key => {
            const c = data[key];
            return {
                id: key,
                name: c.name || key,
                gender: c.gender || 'Unknown',
                class: c.class || 'Unknown',
                element: c.element || 'Unknown',
                weapon: c.weapon || 'Unknown',
                rarity: c.rarity || 'Unknown',
                faction: c.faction || 'Unknown',
                accentColor: c.accentColor || '#f5c400',
                codeName: c.codeName || (c.name || key).slice(0, 2).toUpperCase(),
                title: c.title || '',
                releaseVersion: c.releaseVersion || '1.0',
                image: c.image || '',
                voicelines: Array.isArray(c.voicelines) ? c.voicelines : [],
                skillIcon: c.skillIcon || ''
            };
        }).sort((a, b) => a.name.localeCompare(b.name));

        if (!CHARACTERS || CHARACTERS.length === 0) {
            throw new Error('No operators loaded from ' + CHARACTERS_URL);
        }

        buildFilterChips();
        TARGET_CHARACTER = pickDailyTarget();

        inputEl.placeholder = 'Enter operator name...';
        toastEl.textContent = "Guess today's mystery Talos-II operator!";
        updateStatsDisplay();
        updateCountdown();
        setInterval(updateCountdown, 1000);
        restoreProgress();
    } catch (err) {
        console.error('Failed to load operators from:', CHARACTERS_URL, err);
        toastEl.textContent = 'Error loading operator data. Serve over HTTP/S to play.';
        inputEl.disabled = true;
        btnGuess.disabled = true;
    }
}

// --- Attribute Comparison ---
function compareAttribute(val1, val2) {
    if (val1 === val2) return 'correct';
    const list1 = String(val1).split(/\s*,\s*/).map(s => s.trim().toLowerCase());
    const list2 = String(val2).split(/\s*,\s*/).map(s => s.trim().toLowerCase());
    if (list1.some(v => list2.includes(v))) return 'partial';
    return 'wrong';
}

function parseRarityNum(rarity) {
    const m = String(rarity || '').match(/(\d+)/);
    return m ? parseInt(m[1], 10) : NaN;
}

function getRarityDirection(guessRarity, targetRarity) {
    const g = parseRarityNum(guessRarity);
    const t = parseRarityNum(targetRarity);
    if (isNaN(g) || isNaN(t)) return null;
    if (g < t) return 'higher';
    if (g > t) return 'lower';
    return null;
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

// --- Autocomplete ---
function handleAutocomplete() {
    if (gameOver) {
        suggestionsEl.style.display = 'none';
        currentMatches = [];
        return;
    }
    const val = inputEl.value.toLowerCase().trim();
    suggestionsEl.innerHTML = '';

    if ((!val && !activeFilter) || CHARACTERS.length === 0) {
        currentMatches = [];
        suggestionsEl.style.display = 'none';
        return;
    }

    currentMatches = CHARACTERS.filter(op => {
        if (guessesHistory.includes(op.name)) return false;
        if (activeFilter && op[activeFilter.type] !== activeFilter.val) return false;
        if (val) {
            const lower = op.name.toLowerCase();
            const code = op.codeName.toLowerCase();
            if (!lower.includes(val) && code !== val) return false;
        }
        return true;
    })
    .sort((a, b) => {
        if (val) {
            const aStarts = a.name.toLowerCase().startsWith(val) ? 0 : 1;
            const bStarts = b.name.toLowerCase().startsWith(val) ? 0 : 1;
            if (aStarts !== bStarts) return aStarts - bStarts;
        }
        return a.name.localeCompare(b.name);
    })
    .slice(0, 12);

    if (currentMatches.length > 0) {
        suggestionsEl.style.display = 'block';
        currentMatches.forEach((op, idx) => {
            const div = document.createElement('div');
            div.className = `suggestion-item ${idx === 0 ? 'active' : ''}`;
            div.setAttribute('role', 'option');
            div.dataset.index = idx;

            const info = document.createElement('div');
            info.className = 'suggestion-info';

            if (op.image) {
                const img = document.createElement('img');
                img.src = op.image;
                img.alt = op.name;
                img.onerror = () => { img.style.display = 'none'; };
                info.appendChild(img);
            }

            const nameSpan = document.createElement('span');
            nameSpan.textContent = op.name;

            info.appendChild(nameSpan);
            div.appendChild(info);

            const meta = document.createElement('span');
            meta.className = 'suggestion-meta';
            meta.appendChild(createElementDot(op.element));
            const metaText = document.createElement('span');
            metaText.textContent = `${op.class} · ${op.element} · ${op.rarity}`;
            meta.appendChild(metaText);
            div.appendChild(meta);

            if (idx === 0) {
                const tabHint = document.createElement('span');
                tabHint.className = 'tab-hint';
                tabHint.textContent = 'Tab ↹';
                div.appendChild(tabHint);
                suggestionActiveIndex = 0;
            }

            div.addEventListener('click', () => {
                suggestionActiveIndex = idx;
                playSfx('pop');
                selectCharacter(op.name);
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

document.addEventListener('click', (e) => {
    if (searchContainer && !searchContainer.contains(e.target)) {
        suggestionsEl.style.display = 'none';
    }
});

inputEl.addEventListener('keydown', e => {
    const isSuggestionsVisible = suggestionsEl.style.display === 'block' && currentMatches.length > 0;
    if (e.key === 'Escape' && isSuggestionsVisible) {
        suggestionsEl.style.display = 'none';
        return;
    }
    if (e.key === 'Tab' && isSuggestionsVisible) {
        e.preventDefault();
        const idx = suggestionActiveIndex >= 0 ? suggestionActiveIndex : 0;
        playSfx('pop');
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
            playSfx('pop');
            selectCharacter(currentMatches[suggestionActiveIndex].name);
        } else {
            submitGuess();
        }
    }
});

const ATTR_ICONS = {
    gender: 'fa-venus-mars',
    class: 'fa-chess-knight',
    element: 'fa-bolt',
    weapon: 'fa-khanda',
    rarity: 'fa-star',
    faction: 'fa-flag',
    releaseVersion: 'fa-code-branch'
};

const ATTR_STATUS_ICONS = {
    correct: 'fa-check',
    partial: 'fa-circle-half-stroke',
    wrong: 'fa-xmark'
};

// --- Confirmed & Eliminated Trait Helper ---
function updateTraitHelper() {
    if (!traitHelperEl) return;
    if (!guessesHistory.length || !TARGET_CHARACTER) {
        traitHelperEl.classList.remove('visible');
        traitHelperEl.innerHTML = '';
        return;
    }
    const keys = [
        { key: 'gender', label: 'Gender' },
        { key: 'class', label: 'Class' },
        { key: 'element', label: 'Elem' },
        { key: 'weapon', label: 'Weapon' },
        { key: 'rarity', label: 'Rarity' },
        { key: 'faction', label: 'Faction' },
        { key: 'releaseVersion', label: 'Ver' }
    ];
    const confirmed = new Map();
    const eliminated = new Set();
    let minRarity = null;
    let maxRarity = null;
    let minVer = null;
    let maxVer = null;

    guessesHistory.forEach(name => {
        const op = CHARACTERS.find(x => x.name === name);
        if (!op) return;
        keys.forEach(({ key, label }) => {
            const st = compareAttribute(op[key], TARGET_CHARACTER[key]);
            if (st === 'correct') {
                confirmed.set(key, key === 'releaseVersion' ? `${label}: v${op[key]}` : `${label}: ${op[key]}`);
            } else if (st === 'wrong') {
                if (key !== 'rarity' && key !== 'releaseVersion') {
                    eliminated.add(op[key]);
                }
            }
        });

        const dir = getRarityDirection(op.rarity, TARGET_CHARACTER.rarity);
        const rNum = parseRarityNum(op.rarity);
        if (!isNaN(rNum)) {
            if (dir === 'higher' && (minRarity === null || rNum > minRarity)) minRarity = rNum;
            if (dir === 'lower' && (maxRarity === null || rNum < maxRarity)) maxRarity = rNum;
        }

        const vDir = getVersionDirection(op.releaseVersion, TARGET_CHARACTER.releaseVersion);
        const vNum = parseVersion(op.releaseVersion);
        if (!isNaN(vNum)) {
            if (vDir === 'higher' && (minVer === null || vNum > minVer.num)) minVer = { num: vNum, str: op.releaseVersion };
            if (vDir === 'lower' && (maxVer === null || vNum < maxVer.num)) maxVer = { num: vNum, str: op.releaseVersion };
        }
    });

    traitHelperEl.innerHTML = '';
    confirmed.forEach((text) => {
        const chip = document.createElement('span');
        chip.className = 'trait-chip confirmed';
        chip.innerHTML = `<i class="fa-solid fa-check"></i> `;
        chip.appendChild(document.createTextNode(text));
        traitHelperEl.appendChild(chip);
    });

    if (!confirmed.has('rarity') && (minRarity !== null || maxRarity !== null)) {
        const chip = document.createElement('span');
        chip.className = 'trait-chip range';
        const lo = minRarity !== null ? `>${minRarity}★` : '';
        const hi = maxRarity !== null ? `<${maxRarity}★` : '';
        chip.textContent = `Rarity ${[lo, hi].filter(Boolean).join(' & ')}`;
        traitHelperEl.appendChild(chip);
    }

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

// --- 3-Tier Progressive Clues (3 / 5 / 7) ---
function checkHintState() {
    if (!hintBox || !TARGET_CHARACTER) return;
    if (guessesHistory.length === 0 || gameOver) {
        hintBox.classList.remove('visible');
        hintBox.innerHTML = '';
        return;
    }
    const n = guessesHistory.length;
    hintBox.innerHTML = '';

    // Tier 1 (3 guesses): Class & Rarity
    const c1 = document.createElement('div');
    c1.className = 'clue-pill' + (n >= 3 ? ' unlocked' : '');
    if (n >= 3) {
        c1.innerHTML = `<i class="fa-solid fa-chess-knight"></i> <strong>${escapeHtml(TARGET_CHARACTER.class)}</strong> · ${escapeHtml(TARGET_CHARACTER.rarity)}`;
    } else {
        c1.innerHTML = `<i class="fa-solid fa-lock"></i> Class &amp; Rarity (${3 - n} left)`;
    }
    hintBox.appendChild(c1);

    // Tier 2 (5 guesses): Weapon & Initial + Length
    const c2 = document.createElement('div');
    c2.className = 'clue-pill' + (n >= 5 ? ' unlocked' : '');
    if (n >= 5) {
        const firstLetter = TARGET_CHARACTER.name.charAt(0);
        c2.innerHTML = `<i class="fa-solid fa-khanda"></i> <strong>${escapeHtml(TARGET_CHARACTER.weapon)}</strong> · Starts '<strong>${escapeHtml(firstLetter)}</strong>' (${TARGET_CHARACTER.name.length} chars)`;
    } else {
        c2.innerHTML = `<i class="fa-solid fa-lock"></i> Weapon &amp; Initial (${5 - n} left)`;
    }
    hintBox.appendChild(c2);

    // Tier 3 (7 guesses): Faction & Lore Title + Silhouette
    const c3 = document.createElement('div');
    c3.className = 'clue-pill' + (n >= 7 ? ' unlocked' : '');
    if (n >= 7) {
        if (TARGET_CHARACTER.image) {
            const img = document.createElement('img');
            img.src = TARGET_CHARACTER.image;
            img.alt = 'Operator silhouette';
            img.className = 'clue-silhouette';
            img.onerror = () => { img.style.display = 'none'; };
            c3.appendChild(img);
        }
        const span = document.createElement('span');
        span.innerHTML = `<strong>${escapeHtml(TARGET_CHARACTER.faction)}</strong> · "${escapeHtml(TARGET_CHARACTER.title)}"`;
        c3.appendChild(span);
    } else {
        c3.innerHTML = `<i class="fa-solid fa-lock"></i> Faction &amp; Title (${7 - n} left)`;
    }
    hintBox.appendChild(c3);

    hintBox.classList.add('visible');
}

function submitGuess() {
    if (gameOver || !TARGET_CHARACTER) return;

    const val = inputEl.value.trim();
    if (!val) {
        toastEl.textContent = 'Please enter an operator name.';
        triggerShake();
        return;
    }

    let guessedOp = CHARACTERS.find(c => normalizeName(c.name) === normalizeName(val));
    if (!guessedOp) guessedOp = CHARACTERS.find(c => c.name.toLowerCase() === val.toLowerCase());
    if (!guessedOp) guessedOp = CHARACTERS.find(c => c.name.toLowerCase().startsWith(val.toLowerCase()) || c.name.toLowerCase().includes(val.toLowerCase()));
    if (!guessedOp && currentMatches.length > 0) {
        const idx = suggestionActiveIndex >= 0 ? suggestionActiveIndex : 0;
        guessedOp = currentMatches[idx];
    }

    if (!guessedOp) {
        toastEl.textContent = 'Operator not found!';
        triggerShake();
        return;
    }

    if (guessesHistory.includes(guessedOp.name)) {
        toastEl.textContent = 'Already Guessed!';
        triggerShake();
        return;
    }

    guessesHistory.push(guessedOp.name);
    const isCorrect = guessedOp.name === TARGET_CHARACTER.name;
    if (gameType === 'quote') renderStageGuessChip(quoteGuessListEl, guessedOp, isCorrect);
    else if (gameType === 'skill') renderStageGuessChip(skillGuessListEl, guessedOp, isCorrect);
    else renderRowUI(guessedOp, true);

    inputEl.value = '';
    suggestionsEl.style.display = 'none';

    if (isCorrect) {
        gameOver = true;
        lastGameWon = true;
        playSfx('win');
        toastEl.textContent = 'Protocol Verified! Endfieldle Solved!';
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
        triggerVictoryModal(TARGET_CHARACTER);
    } else if (guessesHistory.length >= MAX_GUESSES) {
        gameOver = true;
        lastGameWon = false;
        playSfx('fail');
        toastEl.textContent = `Signal Lost! Operator was: ${TARGET_CHARACTER.name}`;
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
        triggerGameOverModal(TARGET_CHARACTER);
    } else {
        const exactHits = ['gender', 'class', 'element', 'weapon', 'rarity', 'faction']
            .filter(k => compareAttribute(guessedOp[k], TARGET_CHARACTER[k]) === 'correct').length;
        playSfx(exactHits >= 2 ? 'correct' : 'pop');
        toastEl.textContent = `${MAX_GUESSES - guessesHistory.length} guesses left`;
        if (gameType === 'quote') updateQuoteStage();
        else if (gameType === 'skill') updateSkillStage();
        else { checkHintState(); updateTraitHelper(); }
        if (gameMode === 'daily') saveProgress(false);
    }
}

function renderRowUI(op, shouldAnimate = false) {
    const animate = shouldAnimate && isMotionOn();
    const row = document.createElement('div');
    row.className = 'guess-row';

    const fields = [
        { key: 'gender', val: op.gender, label: 'Gender' },
        { key: 'class', val: op.class, label: 'Class' },
        { key: 'element', val: op.element, label: 'Element' },
        { key: 'weapon', val: op.weapon, label: 'Weapon' },
        { key: 'rarity', val: op.rarity, label: 'Rarity' },
        { key: 'releaseVersion', val: op.releaseVersion, label: 'Version' },
        { key: 'faction', val: op.faction, label: 'Faction' }
    ];

    const opCard = document.createElement('div');
    opCard.className = 'attribute-box character-card';
    if (animate) opCard.classList.add('animate-flip');

    if (op.image) {
        const avatar = document.createElement('img');
        avatar.src = op.image;
        avatar.className = 'character-avatar';
        avatar.alt = op.name;
        avatar.onerror = () => { avatar.style.display = 'none'; };
        opCard.appendChild(avatar);
    }

    const nameSpan = document.createElement('span');
    nameSpan.textContent = op.name;

    opCard.appendChild(nameSpan);
    row.appendChild(opCard);

    fields.forEach((f, idx) => {
        const status = compareAttribute(f.val, TARGET_CHARACTER[f.key]);
        const box = document.createElement('div');
        box.className = 'attribute-box ' + status;
        box.setAttribute('data-label', f.label);
        if (animate) {
            box.classList.add('animate-flip');
            box.style.animationDelay = `${(idx + 1) * 0.1}s`;
        }

        const icon = document.createElement('i');
        icon.className = `fa-solid ${ATTR_ICONS[f.key] || 'fa-star'} attr-icon`;
        box.appendChild(icon);

        const valueRow = document.createElement('span');
        valueRow.className = 'attribute-value-row';
        if (f.key === 'element') {
            valueRow.appendChild(createElementDot(f.val));
        }
        const valueSpan = document.createElement('span');
        valueSpan.textContent = f.key === 'releaseVersion' && f.val !== 'Unknown' ? `v${f.val}` : f.val;
        valueRow.appendChild(valueSpan);
        box.appendChild(valueRow);

        if (f.key === 'rarity') {
            const direction = getRarityDirection(f.val, TARGET_CHARACTER.rarity);
            if (direction === 'higher') {
                const dirIcon = document.createElement('i');
                dirIcon.className = 'fa-solid fa-arrow-up attr-dir';
                dirIcon.title = 'Target has higher rarity';
                box.appendChild(dirIcon);
            } else if (direction === 'lower') {
                const dirIcon = document.createElement('i');
                dirIcon.className = 'fa-solid fa-arrow-down attr-dir';
                dirIcon.title = 'Target has lower rarity';
                box.appendChild(dirIcon);
            }
        } else if (f.key === 'releaseVersion') {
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

function populateResultElement(el, elementName) {
    if (!el) return;
    el.innerHTML = '';
    const wrap = document.createElement('span');
    wrap.className = 'attribute-value-row';
    wrap.appendChild(createElementDot(elementName));
    const txt = document.createElement('span');
    txt.textContent = elementName || 'Unknown';
    wrap.appendChild(txt);
    el.appendChild(wrap);
}

function triggerVictoryModal(op) {
    if (!op) return;

    if (op.image) {
        winAvatar.src = op.image;
        winAvatar.style.display = '';
    } else {
        winAvatar.removeAttribute('src');
        winAvatar.style.display = 'none';
    }
    winName.textContent = op.name || 'Operator';
    if (winTitle) winTitle.textContent = op.title || '';
    winClass.textContent = op.class || 'Unknown';
    populateResultElement(winElement, op.element || 'Unknown');
    winWeapon.textContent = op.weapon || 'Unknown';
    winRarity.textContent = op.rarity || 'Unknown';
    winFaction.textContent = op.faction || 'Unknown';
    winGender.textContent = op.gender || 'Unknown';
    if (winVersion) winVersion.textContent = op.releaseVersion && op.releaseVersion !== 'Unknown' ? `v${op.releaseVersion}` : 'Unknown';

    renderEmojiGridPreview(winEmojiGrid);
    renderOtherModeSuggestions(winOtherModesEl, victoryModal);

    const stats = getStats();
    renderGuessDistribution(guessDistributionEl, stats, gameMode === 'daily' ? guessesHistory.length : null);

    showModal(victoryModal);
    syncFooterNextButton();
    runConfetti();
}

function triggerGameOverModal(op) {
    if (!op) return;

    if (op.image) {
        loseAvatar.src = op.image;
        loseAvatar.style.display = '';
    } else {
        loseAvatar.removeAttribute('src');
        loseAvatar.style.display = 'none';
    }
    loseName.textContent = op.name || 'Operator';
    if (loseTitle) loseTitle.textContent = op.title || '';
    loseClass.textContent = op.class || 'Unknown';
    populateResultElement(loseElement, op.element || 'Unknown');
    loseWeapon.textContent = op.weapon || 'Unknown';
    loseRarity.textContent = op.rarity || 'Unknown';
    loseFaction.textContent = op.faction || 'Unknown';
    loseGender.textContent = op.gender || 'Unknown';
    if (loseVersion) loseVersion.textContent = op.releaseVersion && op.releaseVersion !== 'Unknown' ? `v${op.releaseVersion}` : 'Unknown';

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

    guessesHistory.forEach(opName => {
        const op = CHARACTERS.find(c => c.name === opName);
        if (!op) return;
        if (gameType === 'quote') renderStageGuessChip(quoteGuessListEl, op, op.name === TARGET_CHARACTER.name);
        else if (gameType === 'skill') renderStageGuessChip(skillGuessListEl, op, op.name === TARGET_CHARACTER.name);
        else renderRowUI(op, false);
    });

    if (gameType === 'quote') updateQuoteStage();
    else if (gameType === 'skill') updateSkillStage();
    else { checkHintState(); updateTraitHelper(); }
    syncFooterNextButton();

    if (gameOver) {
        inputEl.disabled = true;
        btnGuess.disabled = true;
        if (saved.passed) {
            toastEl.textContent = gameType === 'quote'
                ? 'Daily Quote Endfieldle Solved!'
                : (gameType === 'skill' ? 'Daily Ult Endfieldle Solved!' : 'Daily Endfieldle Solved!');
        } else {
            toastEl.textContent = `Mystery Operator was: ${TARGET_CHARACTER.name}`;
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
fetchCharactersData();

inputEl.addEventListener('input', debounce(handleAutocomplete, 120));
inputEl.addEventListener('focus', () => {
    if ((inputEl.value.trim() || activeFilter) && !gameOver) {
        handleAutocomplete();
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
        id: 'endfieldle', name: 'Endfieldle', href: 'wordGames/endfieldle.html',
        inputEl, btnGuess, guessesContainer, toastEl, victoryModal, gameoverModal,
        getPool: () => CHARACTERS,
        getTarget: () => TARGET_CHARACTER,
        getHistory: () => guessesHistory,
        getMaxGuesses: () => MAX_GUESSES,
        freeCoopActive: () => mpFreeCoop,
        extraModes: [
            { id: 'quote_coop', label: '2–4P Quote Co-op', desc: 'Guess together who spoke a voiceline' },
            { id: 'ult_coop', label: '2–4P Ult Co-op', desc: 'Guess together from a pixelated ultimate icon' }
        ],
        onCustomStart(ctx) {
            mpFreeCoop = true;
            const t = ctx.mode === 'quote_coop' ? 'quote' : 'skill';
            const pool = getPoolForType(t);
            if (!pool.length) return;
            enterEndlessNoSideEffect(t);
            TARGET_CHARACTER = ctx.rng.pick(pool);
            if (t === 'quote') {
                currentQuote = pickQuoteForTarget(TARGET_CHARACTER, 0);
                updateQuoteStage();
            } else {
                updateSkillStage();
            }
            if (window.CGMP && CGMP.setHud) {
                CGMP.setHud({ localLabel: 'Team Guesses', localValue: `0/${MAX_GUESSES}`, peerLabel: 'Mode', peerValue: t === 'quote' ? 'Quote Co-op' : 'Ult Co-op', status: 'Free-for-all — anyone can guess!', turn: 'local' });
            }
            if (toastEl) toastEl.textContent = `${t === 'quote' ? 'Quote' : 'Ult'} Co-op! Anyone can guess!`;
        },
        onCustomExit() { mpFreeCoop = false; },
        onModeSwitch(type, seed) {
            const s = Math.abs(Number(seed) || 0);
            mpFreeCoop = type !== 'classic';
            enterEndlessNoSideEffect(type);
            const pool = getPoolForType(type);
            TARGET_CHARACTER = pool[s % pool.length] || CHARACTERS[0];
            if (type === 'quote') {
                currentQuote = pickQuoteForTarget(TARGET_CHARACTER, s);
                updateQuoteStage();
                if (toastEl) toastEl.textContent = 'Host switched to Quote mode!';
            } else if (type === 'skill') {
                updateSkillStage();
                if (toastEl) toastEl.textContent = 'Host switched to Ult mode!';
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
