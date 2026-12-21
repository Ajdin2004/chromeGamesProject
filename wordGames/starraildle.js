// --- Audio & CG Shell Sync ---
function initAudio() {
    if (window.CG && window.CG.audio && typeof window.CG.audio.getContext === 'function') {
        window.CG.audio.getContext();
    }
}

const SFX_PREF_KEY = 'starraildle_sfx_enabled';
let sfxEnabled = localStorage.getItem(SFX_PREF_KEY) !== 'false';

if (window.CG) {
    try {
        if (localStorage.getItem('sfx_muted') === null && localStorage.getItem(SFX_PREF_KEY) === 'false') {
            window.CG.setMuted(true);
        }
    } catch (e) { /* ignore */ }
    sfxEnabled = !window.CG.isMuted();
    localStorage.setItem(SFX_PREF_KEY, String(sfxEnabled));
    window.CG.onMuteChange((muted) => {
        sfxEnabled = !muted;
        try { localStorage.setItem(SFX_PREF_KEY, String(sfxEnabled)); } catch (e) { /* ignore */ }
    });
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

// Local bundled characters dataset
const CHARACTERS_URL = '../data/hsr_characters_clean.json';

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
let endlessRound = 1;
let activeFilter = null; // { type: 'path'|'element', value: string } | null

// DOM Elements
const inputEl = document.getElementById('character-input');
const inputWrapper = document.getElementById('input-wrapper');
const btnGuess = document.getElementById('btn-guess');
const filterChipsEl = document.getElementById('filter-chips');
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
const winPath = document.getElementById('win-path');
const winRarity = document.getElementById('win-rarity');
const winVersion = document.getElementById('win-version');
const winFaction = document.getElementById('win-faction');
const winGender = document.getElementById('win-gender');
const winEmojiGrid = document.getElementById('win-emoji-grid');
const guessDistributionEl = document.getElementById('guess-distribution');
const btnShare = document.getElementById('btn-share');
const btnCloseWin = document.getElementById('btn-close-win');

// Game over modal elements
const loseAvatar = document.getElementById('lose-avatar');
const loseName = document.getElementById('lose-name');
const loseElement = document.getElementById('lose-element');
const losePath = document.getElementById('lose-path');
const loseRarity = document.getElementById('lose-rarity');
const loseVersion = document.getElementById('lose-version');
const loseFaction = document.getElementById('lose-faction');
const loseGender = document.getElementById('lose-gender');
const loseEmojiGrid = document.getElementById('lose-emoji-grid');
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
const STATS_KEY = 'starraildle_stats';
const ENDLESS_KEY = 'starraildle_endless_stats';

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
        return Object.assign(defaultStats, saved || {});
    } catch (e) {
        return defaultStats;
    }
}

function saveStats(stats) {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
}

function getEndlessStats() {
    const def = { streak: 0, best: 0 };
    try {
        const saved = JSON.parse(localStorage.getItem(ENDLESS_KEY));
        return Object.assign(def, saved || {});
    } catch (e) {
        return def;
    }
}

function saveEndlessStats(es) {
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
    const stats = getStats();
    const today = TODAY_DATE_STR;
    if (stats.lastPlayedDate === today) return;

    stats.played++;
    if (won) {
        stats.won++;
        stats.currentStreak++;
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
    const attrKeys = ['gender', 'element', 'path', 'rarity', 'releaseVersion', 'faction'];
    return guessesHistory.map(characterName => {
        const character = CHARACTERS.find(c => c.name === characterName);
        if (!character) return '';
        return attrKeys.map(key => {
            const status = compareAttribute(character[key], TARGET_CHARACTER[key]);
            if (status === 'correct') return '🟩';
            if (status === 'partial') return '🟨';
            return '⬛';
        }).join('');
    }).filter(Boolean);
}

const GAME_ID = 'starraildle';
const I18N = window.DleI18n;
let dataLoaded = false;
let lastToastState = { type: 'key', key: 'fandom.starraildle.loadingToast', fallback: 'Loading character data...', params: null };

function setToast(key, fallback, params) {
    lastToastState = { type: 'key', key, fallback, params: params || null };
    if (toastEl) toastEl.textContent = I18N.t(key, fallback, params);
}

function setToastGuessesLeft(n) {
    lastToastState = { type: 'guessesLeft', n };
    if (toastEl) toastEl.textContent = I18N.guessesLeft(n);
}

function refreshToast() {
    if (!toastEl || !lastToastState) return;
    if (lastToastState.type === 'guessesLeft') {
        toastEl.textContent = I18N.guessesLeft(lastToastState.n);
    } else if (lastToastState.type === 'key') {
        toastEl.textContent = I18N.t(lastToastState.key, lastToastState.fallback, lastToastState.params);
    }
}

function buildShareText(won) {
    const lines = [];
    const header = I18N.formatShareHeader({
        gameName: 'Starraildle',
        mode: gameMode,
        dateStr: TODAY_DATE_STR,
        round: endlessRound,
        guesses: guessesHistory.length,
        maxGuesses: MAX_GUESSES,
        won
    });
    lines.push(header);
    lines.push('');
    lines.push(...getEmojiGridRows());
    return lines.join('\n');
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
    btn.innerHTML = I18N.shareBtnHtml(true);
    if (window.CG) window.CG.toast(I18N.t('fandom.toast.copied', 'Share grid copied to clipboard!'));
    setTimeout(() => {
        btn.classList.remove('copied');
        btn.innerHTML = I18N.shareBtnHtml(false);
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
        color: ['#c084fc', '#fbbf24', '#22c55e', '#eab308', '#ef4444', '#a855f7'][Math.floor(Math.random() * 6)],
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
    key: 'starraildle',
    button: btnMusic,
    audio: bgMusic,
    baseScale: 0.14,
    fallbackScale: 0.08,
    onPlaying: () => { setToast('fandom.starraildle.dailyPrompt', "Guess today's mystery character!"); },
    onBlocked: () => { setToast('fandom.toast.audioBlocked', 'Click anywhere on the page to enable audio.'); },
    onError: () => { setToast('fandom.toast.musicError', 'Background music failed to load.'); }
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
        inputEl.placeholder = I18N.t('fandom.starraildle.placeholder', 'Enter character name...');
        setToast('fandom.starraildle.dailyPrompt', "Guess today's mystery character!");
        resetToDaily();
    } else {
        btnEndlessMode.classList.add('active');
        btnDailyMode.classList.remove('active');
        endlessCounterEl.classList.add('visible');
        if (countdownBar) countdownBar.style.display = 'none';
        inputEl.placeholder = I18N.t('fandom.starraildle.placeholder', 'Enter character name...');
        setToast('fandom.starraildle.endlessPrompt', 'Endless mode! Guess the mystery character!');
        startEndlessRound();
    }
}

function resetBoard() {
    guessesHistory = [];
    gameOver = false;
    lastGameWon = false;
    activeFilter = null;
    syncFilterChipsUI();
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
}

function startEndlessRound() {
    resetBoard();
    TARGET_CHARACTER = CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)];
    updateEndlessHUD();
    setToast('fandom.starraildle.endlessRound', 'Endless Round {round}! Guess the mystery character!', { round: endlessRound });
}

function resetToDaily() {
    resetBoard();
    const now = new Date();
    const seed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
    TARGET_CHARACTER = CHARACTERS[seed % CHARACTERS.length];
    restoreProgress();
    if (!gameOver) {
        setToast('fandom.starraildle.dailyPrompt', "Guess today's mystery character!");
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
    if (e.target === inputEl) return;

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
    return I18N.normalizeName(name);
}

// --- Attribute Filter Chips for Autocomplete ---
function syncFilterChipsUI() {
    if (!filterChipsEl) return;
    const chips = filterChipsEl.querySelectorAll('.filter-chip');
    chips.forEach(chip => {
        const type = chip.dataset.type;
        const val = chip.dataset.val;
        const isAll = type === 'all' && !activeFilter;
        const isMatch = activeFilter && activeFilter.type === type && activeFilter.val === val;
        chip.classList.toggle('active', Boolean(isAll || isMatch));
    });
}

function buildFilterChips() {
    if (!filterChipsEl || !CHARACTERS.length) return;
    filterChipsEl.innerHTML = '';
    const paths = Array.from(new Set(CHARACTERS.map(c => c.path).filter(p => p && p !== 'Unknown'))).sort();
    const elements = Array.from(new Set(CHARACTERS.map(c => c.element).filter(el => el && el !== 'Unknown'))).sort();

    const makeChip = (label, type, val) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'filter-chip' + (type === 'all' ? ' active' : '');
        btn.dataset.type = type;
        btn.dataset.val = val;
        btn.textContent = label;
        btn.addEventListener('click', () => {
            if (type === 'all') {
                activeFilter = null;
            } else if (activeFilter && activeFilter.type === type && activeFilter.val === val) {
                activeFilter = null;
            } else {
                activeFilter = { type, val };
            }
            if (window.CG) window.CG.sfx('click');
            syncFilterChipsUI();
            handleAutocomplete();
            inputEl.focus();
        });
        return btn;
    };

    filterChipsEl.appendChild(makeChip(I18N.t('fandom.btn.all', 'All'), 'all', ''));
    paths.forEach(p => filterChipsEl.appendChild(makeChip(I18N.tAttr(GAME_ID, 'path', p), 'path', p)));
    elements.forEach(el => filterChipsEl.appendChild(makeChip(I18N.tAttr(GAME_ID, 'element', el), 'element', el)));
    syncFilterChipsUI();
}

async function fetchCharactersData() {
    try {
        const res = await fetch(CHARACTERS_URL);
        const data = await res.json();

        CHARACTERS = Object.keys(data).map(key => {
            const c = data[key];
            return {
                id: key,
                name: c.name || key,
                image: c.image || '',
                element: c.element || 'Unknown',
                path: c.path || 'Unknown',
                rarity: c.rarity || 'Unknown',
                version: c.releaseVersion || 'Unknown',
                faction: c.faction || 'Unknown',
                gender: c.gender || 'Unknown',
                releaseVersion: c.releaseVersion || 'Unknown'
            };
        }).sort((a, b) => a.name.localeCompare(b.name));

        if (!CHARACTERS || CHARACTERS.length === 0) {
            throw new Error('No characters loaded from ' + CHARACTERS_URL);
        }

        buildFilterChips();

        const now = new Date();
        const seed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
        TARGET_CHARACTER = CHARACTERS[seed % CHARACTERS.length];

        dataLoaded = true;
        inputEl.placeholder = I18N.t('fandom.starraildle.placeholder', 'Enter character name...');
        setToast('fandom.starraildle.dailyPrompt', "Guess today's mystery character!");
        updateStatsDisplay();
        updateCountdown();
        setInterval(updateCountdown, 1000);
        restoreProgress();
    } catch (err) {
        console.error('Failed to load characters from:', CHARACTERS_URL, err);
        setToast('fandom.toast.loadError', 'Error loading character data. Serve over HTTP/S to play.');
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
    return major * 10 + minor;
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
    const val = I18N.fold(inputEl.value.trim());
    suggestionsEl.innerHTML = '';

    if ((!val && !activeFilter) || CHARACTERS.length === 0) {
        currentMatches = [];
        suggestionsEl.style.display = 'none';
        return;
    }

    currentMatches = CHARACTERS.filter(r => {
        if (guessesHistory.includes(r.name)) return false;
        if (activeFilter && r[activeFilter.type] !== activeFilter.val) return false;
        if (val && !I18N.fold(r.name).startsWith(val)) return false;
        return true;
    })
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, 10);

    if (currentMatches.length > 0) {
        suggestionsEl.style.display = 'block';
        currentMatches.forEach((r, idx) => {
            const div = document.createElement('div');
            div.className = `suggestion-item ${idx === 0 ? 'active' : ''}`;
            div.setAttribute('role', 'option');
            div.dataset.index = idx;

            const info = document.createElement('div');
            info.className = 'suggestion-info';

            const img = document.createElement('img');
            img.src = r.image;
            img.alt = r.name;

            const nameSpan = document.createElement('span');
            nameSpan.textContent = r.name;

            info.appendChild(img);
            info.appendChild(nameSpan);
            div.appendChild(info);

            const meta = document.createElement('span');
            meta.className = 'suggestion-meta';
            meta.textContent = `${I18N.tAttr(GAME_ID, 'path', r.path)} · ${I18N.tAttr(GAME_ID, 'element', r.element)}`;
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
                selectCharacter(r.name);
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
        if (isSuggestionsVisible && suggestionActiveIndex >= 0) {
            e.preventDefault();
            selectCharacter(currentMatches[suggestionActiveIndex].name);
        } else {
            submitGuess();
        }
    }
});

const ATTR_ICONS = {
    element: 'fa-fire',
    path: 'fa-route',
    rarity: 'fa-star',
    version: 'fa-star',
    faction: 'fa-flag',
    gender: 'fa-venus-mars'
};

const ATTR_STATUS_ICONS = {
    correct: 'fa-check',
    partial: 'fa-circle-half-stroke',
    wrong: 'fa-xmark'
};

// --- Eliminated & Confirmed Trait Helper ---
function updateTraitHelper() {
    if (!traitHelperEl) return;
    if (!guessesHistory.length || !TARGET_CHARACTER) {
        traitHelperEl.classList.remove('visible');
        traitHelperEl.innerHTML = '';
        return;
    }
    const keys = [
        { key: 'gender', label: 'Gender' },
        { key: 'element', label: 'Elem' },
        { key: 'path', label: 'Path' },
        { key: 'rarity', label: 'Rarity' },
        { key: 'faction', label: 'Faction' }
    ];
    const confirmed = new Map();
    const eliminated = new Map();
    let minVer = null;
    let maxVer = null;

    guessesHistory.forEach(name => {
        const c = CHARACTERS.find(x => x.name === name);
        if (!c) return;
        keys.forEach(({ key, label }) => {
            const st = compareAttribute(c[key], TARGET_CHARACTER[key]);
            if (st === 'correct') confirmed.set(key, `${I18N.tLabel(key, label)}: ${I18N.tAttr(GAME_ID, key, c[key])}`);
            else if (st === 'wrong') eliminated.set(`${key}:${c[key]}`, { key, val: c[key] });
        });
        const dir = getVersionDirection(c.releaseVersion, TARGET_CHARACTER.releaseVersion);
        const vNum = parseVersion(c.releaseVersion);
        if (!isNaN(vNum)) {
            if (dir === 'higher' && (minVer === null || vNum > minVer.num)) minVer = { num: vNum, str: c.releaseVersion };
            if (dir === 'lower' && (maxVer === null || vNum < maxVer.num)) maxVer = { num: vNum, str: c.releaseVersion };
            if (compareAttribute(c.releaseVersion, TARGET_CHARACTER.releaseVersion) === 'correct') {
                confirmed.set('releaseVersion', `v${c.releaseVersion}`);
            }
        }
    });

    traitHelperEl.innerHTML = '';
    confirmed.forEach((text) => {
        const chip = document.createElement('span');
        chip.className = 'trait-chip confirmed';
        chip.innerHTML = `<i class="fa-solid fa-check"></i> ${text}`;
        traitHelperEl.appendChild(chip);
    });
    if (!confirmed.has('releaseVersion') && (minVer || maxVer)) {
        const chip = document.createElement('span');
        chip.className = 'trait-chip range';
        const lo = minVer ? `>${minVer.str}` : '';
        const hi = maxVer ? `<${maxVer.str}` : '';
        chip.textContent = `${I18N.tLabel('releaseVersion', 'Ver')} ${[lo, hi].filter(Boolean).join(' & ')}`;
        traitHelperEl.appendChild(chip);
    }
    Array.from(eliminated.values()).slice(0, 8).forEach(({ key, val }) => {
        const chip = document.createElement('span');
        chip.className = 'trait-chip eliminated';
        chip.textContent = I18N.tAttr(GAME_ID, key, val);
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
        c1.innerHTML = `<i class="fa-solid fa-route"></i> <strong>${I18N.tAttr(GAME_ID, 'path', TARGET_CHARACTER.path)}</strong> · ${I18N.tAttr(GAME_ID, 'rarity', TARGET_CHARACTER.rarity)}`;
    } else {
        c1.innerHTML = `<i class="fa-solid fa-lock"></i> ${I18N.t('fandom.col.path', 'Path')} (${I18N.clueLeft(3 - n)})`;
    }
    hintBox.appendChild(c1);

    const c2 = document.createElement('div');
    c2.className = 'clue-pill' + (n >= 5 ? ' unlocked' : '');
    if (n >= 5) {
        const firstLetter = TARGET_CHARACTER.name.charAt(0);
        const verDisp = TARGET_CHARACTER.releaseVersion === 'Unknown' ? I18N.tAttr(GAME_ID, 'releaseVersion', 'Unknown') : `v${TARGET_CHARACTER.releaseVersion}`;
        c2.innerHTML = `<i class="fa-solid fa-lightbulb"></i> <strong>${verDisp}</strong> · ${I18N.t('fandom.clue.startsWith', "Starts '<strong>{letter}</strong>'", { letter: firstLetter })} (${I18N.charsCount(TARGET_CHARACTER.name.length)})`;
    } else {
        c2.innerHTML = `<i class="fa-solid fa-lock"></i> ${I18N.t('fandom.clue.versionInitial', 'Version & Initial')} (${I18N.clueLeft(5 - n)})`;
    }
    hintBox.appendChild(c2);

    const c3 = document.createElement('div');
    c3.className = 'clue-pill' + (n >= 7 ? ' unlocked' : '');
    if (n >= 7) {
        if (TARGET_CHARACTER.image) {
            const img = document.createElement('img');
            img.src = TARGET_CHARACTER.image;
            img.alt = I18N.t('fandom.clue.silhouette', 'Silhouette');
            img.className = 'clue-silhouette';
            img.onerror = () => { img.style.display = 'none'; };
            c3.appendChild(img);
        }
        const span = document.createElement('span');
        span.innerHTML = `<strong>${I18N.t('fandom.col.faction', 'Faction')}:</strong> ${I18N.tAttr(GAME_ID, 'faction', TARGET_CHARACTER.faction)}`;
        c3.appendChild(span);
    } else {
        c3.innerHTML = `<i class="fa-solid fa-lock"></i> ${I18N.t('fandom.clue.factionSilhouette', 'Faction & Silhouette')} (${I18N.clueLeft(7 - n)})`;
    }
    hintBox.appendChild(c3);

    hintBox.classList.add('visible');
}

function submitGuess() {
    if (gameOver || !TARGET_CHARACTER) return;
    initAudio();

    const val = inputEl.value.trim();
    if (!val) {
        setToast('fandom.starraildle.enterPrompt', 'Please enter a character name.');
        triggerShake();
        return;
    }

    const foldedVal = I18N.fold(val);
    let guessedCharacter = CHARACTERS.find(c => normalizeName(c.name) === normalizeName(val));
    if (!guessedCharacter) guessedCharacter = CHARACTERS.find(c => I18N.fold(c.name) === foldedVal);
    if (!guessedCharacter) guessedCharacter = CHARACTERS.find(c => I18N.fold(c.name).startsWith(foldedVal) || I18N.fold(c.name).includes(foldedVal));
    if (!guessedCharacter && currentMatches.length > 0) {
        const idx = suggestionActiveIndex >= 0 ? suggestionActiveIndex : 0;
        guessedCharacter = currentMatches[idx];
    }

    if (!guessedCharacter) {
        setToast('fandom.starraildle.notFound', 'Character not found!');
        triggerShake();
        return;
    }

    if (guessesHistory.includes(guessedCharacter.name)) {
        setToast('fandom.toast.alreadyGuessed', 'Already Guessed!');
        triggerShake();
        return;
    }

    guessesHistory.push(guessedCharacter.name);
    renderRowUI(guessedCharacter, true);
    Sound.guess();

    inputEl.value = '';
    suggestionsEl.style.display = 'none';

    const isCorrect = guessedCharacter.name === TARGET_CHARACTER.name;

    if (isCorrect) {
        gameOver = true;
        lastGameWon = true;
        Sound.win();
        setToast('fandom.starraildle.solved', 'Splendid! Starraildle Solved!');
        inputEl.disabled = true;
        btnGuess.disabled = true;

        if (gameMode === 'daily') {
            recordGameResult(true, guessesHistory.length);
            saveProgress(true);
        } else {
            recordEndlessResult(true);
        }
        checkHintState();
        updateTraitHelper();
        triggerVictoryModal(TARGET_CHARACTER);
    } else if (guessesHistory.length >= MAX_GUESSES) {
        gameOver = true;
        lastGameWon = false;
        Sound.lose();
        setToast('fandom.starraildle.gameOver', 'Game Over! Character was: {name}', { name: TARGET_CHARACTER.name });
        inputEl.disabled = true;
        btnGuess.disabled = true;

        if (gameMode === 'daily') {
            recordGameResult(false, 0);
            saveProgress(false);
        } else {
            recordEndlessResult(false);
        }
        checkHintState();
        updateTraitHelper();
        triggerGameOverModal(TARGET_CHARACTER);
    } else {
        setToastGuessesLeft(MAX_GUESSES - guessesHistory.length);
        checkHintState();
        updateTraitHelper();
        if (gameMode === 'daily') saveProgress(false);
    }
}

function renderRowUI(character, shouldAnimate = false) {
    const animate = shouldAnimate && isMotionOn();
    const row = document.createElement('div');
    row.className = 'guess-row';

    const fields = [
        { key: 'gender', val: character.gender, label: 'Gender' },
        { key: 'element', val: character.element, label: 'Element' },
        { key: 'path', val: character.path, label: 'Path' },
        { key: 'rarity', val: character.rarity, label: 'Rarity' },
        { key: 'releaseVersion', val: character.version, label: 'Version' },
        { key: 'faction', val: character.faction, label: 'Faction' }
    ];

    const characterCard = document.createElement('div');
    characterCard.className = 'attribute-box character-card';
    if (animate) characterCard.classList.add('animate-flip');

    const avatar = document.createElement('img');
    avatar.src = character.image;
    avatar.className = 'character-avatar';
    avatar.alt = character.name;

    const nameSpan = document.createElement('span');
    nameSpan.textContent = character.name;

    characterCard.appendChild(avatar);
    characterCard.appendChild(nameSpan);
    row.appendChild(characterCard);

    fields.forEach((f, idx) => {
        const status = compareAttribute(f.val, TARGET_CHARACTER[f.key]);
        const box = document.createElement('div');
        box.className = 'attribute-box ' + status;
        box.setAttribute('data-label', I18N.tLabel(f.key, f.label));
        if (animate) {
            box.classList.add('animate-flip');
            box.style.animationDelay = `${(idx + 1) * 0.1}s`;
        }

        const iconKey = f.key === 'releaseVersion' ? 'version' : f.key;
        const icon = document.createElement('i');
        icon.className = `fa-solid ${ATTR_ICONS[iconKey] || 'fa-star'} attr-icon`;
        box.appendChild(icon);

        const valueSpan = document.createElement('span');
        valueSpan.textContent = I18N.tAttr(GAME_ID, f.key, f.val);
        box.appendChild(valueSpan);

        if (f.key === 'releaseVersion') {
            const direction = getVersionDirection(f.val, TARGET_CHARACTER.releaseVersion);
            if (direction === 'higher') {
                const dirIcon = document.createElement('i');
                dirIcon.className = 'fa-solid fa-arrow-up attr-dir';
                dirIcon.title = I18N.t('fandom.dir.newerVersion', 'Target released in a newer version');
                box.appendChild(dirIcon);
            } else if (direction === 'lower') {
                const dirIcon = document.createElement('i');
                dirIcon.className = 'fa-solid fa-arrow-down attr-dir';
                dirIcon.title = I18N.t('fandom.dir.olderVersion', 'Target released in an older version');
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

function populateVictoryFields(character) {
    if (!character) return;
    winAvatar.src = character.image || '';
    winName.textContent = character.name || I18N.t('fandom.col.character', 'Character');
    winElement.textContent = I18N.tAttr(GAME_ID, 'element', character.element || 'Unknown');
    winPath.textContent = I18N.tAttr(GAME_ID, 'path', character.path || 'Unknown');
    winRarity.textContent = I18N.tAttr(GAME_ID, 'rarity', character.rarity || 'Unknown');
    winVersion.textContent = I18N.tAttr(GAME_ID, 'releaseVersion', character.version || 'Unknown');
    winFaction.textContent = I18N.tAttr(GAME_ID, 'faction', character.faction || 'Unknown');
    winGender.textContent = I18N.tAttr(GAME_ID, 'gender', character.gender || 'Unknown');
}

function triggerVictoryModal(character) {
    if (!character) return;

    populateVictoryFields(character);
    renderEmojiGridPreview(winEmojiGrid);

    const stats = getStats();
    renderGuessDistribution(guessDistributionEl, stats, gameMode === 'daily' ? guessesHistory.length : null);

    showModal(victoryModal);
    runConfetti();
}

function populateGameOverFields(character) {
    if (!character) return;
    loseAvatar.src = character.image || '';
    loseName.textContent = character.name || I18N.t('fandom.col.character', 'Character');
    loseElement.textContent = I18N.tAttr(GAME_ID, 'element', character.element || 'Unknown');
    losePath.textContent = I18N.tAttr(GAME_ID, 'path', character.path || 'Unknown');
    loseRarity.textContent = I18N.tAttr(GAME_ID, 'rarity', character.rarity || 'Unknown');
    loseVersion.textContent = I18N.tAttr(GAME_ID, 'releaseVersion', character.version || 'Unknown');
    loseFaction.textContent = I18N.tAttr(GAME_ID, 'faction', character.faction || 'Unknown');
    loseGender.textContent = I18N.tAttr(GAME_ID, 'gender', character.gender || 'Unknown');
}

function triggerGameOverModal(character) {
    if (!character) return;

    populateGameOverFields(character);
    renderEmojiGridPreview(loseEmojiGrid);

    showModal(gameoverModal);
}

function restoreProgress() {
    let saved = null;
    try {
        saved = JSON.parse(localStorage.getItem(`starraildle_save_${TODAY_DATE_STR}`));
    } catch (e) { saved = null; }
    if (!saved) return;

    guessesHistory = saved.history || [];
    gameOver = Boolean(saved.gameOver);
    lastGameWon = saved.passed || false;

    guessesHistory.forEach(characterName => {
        const character = CHARACTERS.find(c => c.name === characterName);
        if (character) renderRowUI(character, false);
    });

    checkHintState();
    updateTraitHelper();

    if (gameOver) {
        inputEl.disabled = true;
        btnGuess.disabled = true;
        if (saved.passed) {
            setToast('fandom.starraildle.dailySolved', 'Daily Starraildle Solved!');
        } else {
            setToast('fandom.starraildle.mysteryWas', 'Mystery Character was: {name}', { name: TARGET_CHARACTER.name });
        }
    }
}

function saveProgress(passed = false) {
    localStorage.setItem(`starraildle_save_${TODAY_DATE_STR}`, JSON.stringify({
        date: TODAY_DATE_STR,
        history: guessesHistory,
        gameOver: gameOver,
        passed: passed
    }));
}

I18N.onLangChange(() => {
    if (dataLoaded) {
        inputEl.placeholder = I18N.t('fandom.starraildle.placeholder', 'Enter character name...');
        buildFilterChips();
    }
    if (TARGET_CHARACTER) {
        guessesContainer.innerHTML = '';
        guessesHistory.forEach(characterName => {
            const character = CHARACTERS.find(c => c.name === characterName);
            if (character) renderRowUI(character, false);
        });
        updateTraitHelper();
        checkHintState();
        populateVictoryFields(TARGET_CHARACTER);
        populateGameOverFields(TARGET_CHARACTER);
    }
    if (suggestionsEl.style.display === 'block') handleAutocomplete();
    if (!btnShare.classList.contains('copied')) btnShare.innerHTML = I18N.shareBtnHtml(false);
    if (!btnShareLose.classList.contains('copied')) btnShareLose.innerHTML = I18N.shareBtnHtml(false);
    refreshToast();
});

// Start Game
fetchCharactersData();

inputEl.addEventListener('input', debounce(handleAutocomplete, 150));
btnGuess.addEventListener('click', submitGuess);
