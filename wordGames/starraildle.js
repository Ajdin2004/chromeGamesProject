// --- Audio & CG Shell Sync ---
let audioCtx = null;
function initAudio() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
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
    guess() {
        if (window.CG) { window.CG.sfx('click'); return; }
        if (!sfxEnabled || !audioCtx) return;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(320, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(160, audioCtx.currentTime + 0.08);
        gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.08);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(); osc.stop(audioCtx.currentTime + 0.08);
    },
    win() {
        if (window.CG) { window.CG.sfx('win'); return; }
        if (!sfxEnabled || !audioCtx) return;
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523, now);
        osc.frequency.setValueAtTime(659, now + 0.1);
        osc.frequency.setValueAtTime(783, now + 0.2);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(now); osc.stop(now + 0.35);
    },
    lose() {
        if (window.CG) { window.CG.sfx('fail'); return; }
        if (!sfxEnabled || !audioCtx) return;
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(200, now);
        osc.frequency.exponentialRampToValueAtTime(80, now + 0.4);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(now); osc.stop(now + 0.4);
    },
    invalid() {
        if (window.CG) window.CG.sfx('hit');
    }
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

function buildShareText(won) {
    const lines = [];
    const header = gameMode === 'endless'
        ? `Starraildle Endless Rd #${endlessRound} ${won ? guessesHistory.length : 'X'}/${MAX_GUESSES}`
        : `Starraildle ${TODAY_DATE_STR} ${won ? guessesHistory.length : 'X'}/${MAX_GUESSES}`;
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
if (bgMusic) {
    try { bgMusic.crossOrigin = 'anonymous'; } catch (e) { /* ignore */ }
    bgMusic.volume = 0.10;
    bgMusic.addEventListener('error', (ev) => {
        console.error('Background music failed to load or play', ev, bgMusic.error);
        if (toastEl) toastEl.textContent = 'Background music failed to load.';
    });
}

function playBackgroundMusic() {
    initAudio();
    bgMusic.play().then(() => {
        btnMusic.classList.add('playing');
        btnMusic.innerHTML = '<i class="fa-solid fa-volume-high"></i>';
        toastEl.textContent = "Guess today's mystery character!";
    }).catch(() => {
        toastEl.textContent = "Click anywhere on the page to enable audio.";
        const unlockAudio = () => {
            bgMusic.play().then(() => {
                btnMusic.classList.add('playing');
                btnMusic.innerHTML = '<i class="fa-solid fa-volume-high"></i>';
                toastEl.textContent = "Guess today's mystery character!";
            });
            document.removeEventListener('click', unlockAudio);
            document.removeEventListener('keydown', unlockAudio);
        };
        document.addEventListener('click', unlockAudio, { once: true });
        document.addEventListener('keydown', unlockAudio, { once: true });
    });
}

btnMusic.addEventListener('click', () => {
    if (bgMusic.paused) {
        playBackgroundMusic();
    } else {
        bgMusic.pause();
        btnMusic.classList.remove('playing');
        btnMusic.innerHTML = '<i class="fa-solid fa-music"></i>';
    }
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
        inputEl.placeholder = "Enter character name...";
        toastEl.textContent = "Guess today's mystery character!";
        resetToDaily();
    } else {
        btnEndlessMode.classList.add('active');
        btnDailyMode.classList.remove('active');
        endlessCounterEl.classList.add('visible');
        if (countdownBar) countdownBar.style.display = 'none';
        inputEl.placeholder = "Enter character name...";
        toastEl.textContent = "Endless mode! Guess the mystery character!";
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
    toastEl.textContent = `Endless Round ${endlessRound}! Guess the mystery character!`;
}

function resetToDaily() {
    resetBoard();
    const now = new Date();
    const seed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
    TARGET_CHARACTER = CHARACTERS[seed % CHARACTERS.length];
    restoreProgress();
    if (!gameOver) {
        toastEl.textContent = "Guess today's mystery character!";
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
    if (!name) return '';
    return String(name).toLowerCase().replace(/[^a-z0-9]/g, '');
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

    filterChipsEl.appendChild(makeChip('All', 'all', ''));
    paths.forEach(p => filterChipsEl.appendChild(makeChip(p, 'path', p)));
    elements.forEach(el => filterChipsEl.appendChild(makeChip(el, 'element', el)));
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

        inputEl.placeholder = "Enter character name...";
        toastEl.textContent = "Guess today's mystery character!";
        updateStatsDisplay();
        updateCountdown();
        setInterval(updateCountdown, 1000);
        restoreProgress();
    } catch (err) {
        console.error('Failed to load characters from:', CHARACTERS_URL, err);
        toastEl.textContent = "Error loading character data. Serve over HTTP/S to play.";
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
    const val = inputEl.value.toLowerCase().trim();
    suggestionsEl.innerHTML = '';

    if ((!val && !activeFilter) || CHARACTERS.length === 0) {
        currentMatches = [];
        suggestionsEl.style.display = 'none';
        return;
    }

    currentMatches = CHARACTERS.filter(r => {
        if (guessesHistory.includes(r.name)) return false;
        if (activeFilter && r[activeFilter.type] !== activeFilter.val) return false;
        if (val && !r.name.toLowerCase().startsWith(val)) return false;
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
            meta.textContent = `${r.path} · ${r.element}`;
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
    const eliminated = new Set();
    let minVer = null;
    let maxVer = null;

    guessesHistory.forEach(name => {
        const c = CHARACTERS.find(x => x.name === name);
        if (!c) return;
        keys.forEach(({ key, label }) => {
            const st = compareAttribute(c[key], TARGET_CHARACTER[key]);
            if (st === 'correct') confirmed.set(key, `${label}: ${c[key]}`);
            else if (st === 'wrong') eliminated.add(c[key]);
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
        c1.innerHTML = `<i class="fa-solid fa-route"></i> <strong>${TARGET_CHARACTER.path}</strong> · ${TARGET_CHARACTER.rarity}`;
    } else {
        c1.innerHTML = `<i class="fa-solid fa-lock"></i> Path (${3 - n} left)`;
    }
    hintBox.appendChild(c1);

    const c2 = document.createElement('div');
    c2.className = 'clue-pill' + (n >= 5 ? ' unlocked' : '');
    if (n >= 5) {
        const firstLetter = TARGET_CHARACTER.name.charAt(0);
        c2.innerHTML = `<i class="fa-solid fa-lightbulb"></i> <strong>v${TARGET_CHARACTER.releaseVersion}</strong> · Starts '<strong>${firstLetter}</strong>' (${TARGET_CHARACTER.name.length} chars)`;
    } else {
        c2.innerHTML = `<i class="fa-solid fa-lock"></i> Version &amp; Initial (${5 - n} left)`;
    }
    hintBox.appendChild(c2);

    const c3 = document.createElement('div');
    c3.className = 'clue-pill' + (n >= 7 ? ' unlocked' : '');
    if (n >= 7) {
        if (TARGET_CHARACTER.image) {
            const img = document.createElement('img');
            img.src = TARGET_CHARACTER.image;
            img.alt = 'Character silhouette';
            img.className = 'clue-silhouette';
            img.onerror = () => { img.style.display = 'none'; };
            c3.appendChild(img);
        }
        const span = document.createElement('span');
        span.innerHTML = `<strong>Faction:</strong> ${TARGET_CHARACTER.faction}`;
        c3.appendChild(span);
    } else {
        c3.innerHTML = `<i class="fa-solid fa-lock"></i> Faction &amp; Silhouette (${7 - n} left)`;
    }
    hintBox.appendChild(c3);

    hintBox.classList.add('visible');
}

function submitGuess() {
    if (gameOver || !TARGET_CHARACTER) return;
    initAudio();

    const val = inputEl.value.trim();
    if (!val) {
        toastEl.textContent = 'Please enter a character name.';
        triggerShake();
        return;
    }

    let guessedCharacter = CHARACTERS.find(c => normalizeName(c.name) === normalizeName(val));
    if (!guessedCharacter) guessedCharacter = CHARACTERS.find(c => c.name.toLowerCase() === val.toLowerCase());
    if (!guessedCharacter) guessedCharacter = CHARACTERS.find(c => c.name.toLowerCase().startsWith(val.toLowerCase()) || c.name.toLowerCase().includes(val.toLowerCase()));
    if (!guessedCharacter && currentMatches.length > 0) {
        const idx = suggestionActiveIndex >= 0 ? suggestionActiveIndex : 0;
        guessedCharacter = currentMatches[idx];
    }

    if (!guessedCharacter) {
        toastEl.textContent = "Character not found!";
        triggerShake();
        return;
    }

    if (guessesHistory.includes(guessedCharacter.name)) {
        toastEl.textContent = "Already Guessed!";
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
        toastEl.textContent = `Splendid! Starraildle Solved!`;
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
        toastEl.textContent = `Game Over! Character was: ${TARGET_CHARACTER.name}`;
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
        toastEl.textContent = `${MAX_GUESSES - guessesHistory.length} guesses left`;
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
        box.setAttribute('data-label', f.label || f.key);
        if (animate) {
            box.classList.add('animate-flip');
            box.style.animationDelay = `${(idx + 1) * 0.1}s`;
        }

        const iconKey = f.key === 'releaseVersion' ? 'version' : f.key;
        const icon = document.createElement('i');
        icon.className = `fa-solid ${ATTR_ICONS[iconKey] || 'fa-star'} attr-icon`;
        box.appendChild(icon);

        const valueSpan = document.createElement('span');
        valueSpan.textContent = f.val;
        box.appendChild(valueSpan);

        if (f.key === 'releaseVersion') {
            const direction = getVersionDirection(f.val, TARGET_CHARACTER.releaseVersion);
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

function triggerVictoryModal(character) {
    if (!character) return;

    winAvatar.src = character.image || '';
    winName.textContent = character.name || 'Character';
    winElement.textContent = character.element || 'Unknown';
    winPath.textContent = character.path || 'Unknown';
    winRarity.textContent = character.rarity || 'Unknown';
    winVersion.textContent = character.version || 'Unknown';
    winFaction.textContent = character.faction || 'Unknown';
    winGender.textContent = character.gender || 'Unknown';

    renderEmojiGridPreview(winEmojiGrid);

    const stats = getStats();
    renderGuessDistribution(guessDistributionEl, stats, gameMode === 'daily' ? guessesHistory.length : null);

    showModal(victoryModal);
    runConfetti();
}

function triggerGameOverModal(character) {
    if (!character) return;

    loseAvatar.src = character.image || '';
    loseName.textContent = character.name || 'Character';
    loseElement.textContent = character.element || 'Unknown';
    losePath.textContent = character.path || 'Unknown';
    loseRarity.textContent = character.rarity || 'Unknown';
    loseVersion.textContent = character.version || 'Unknown';
    loseFaction.textContent = character.faction || 'Unknown';
    loseGender.textContent = character.gender || 'Unknown';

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
            toastEl.textContent = `Daily Starraildle Solved!`;
        } else {
            toastEl.textContent = `Mystery Character was: ${TARGET_CHARACTER.name}`;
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

// Start Game
fetchCharactersData();

inputEl.addEventListener('input', debounce(handleAutocomplete, 150));
btnGuess.addEventListener('click', submitGuess);
