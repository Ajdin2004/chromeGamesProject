// --- Audio & CG Shell Sync ---
let audioCtx = null;
function initAudio() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
}

const SFX_PREF_KEY = 'loldle_sfx_enabled';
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

// Use local bundled Meraki champions snapshot
const MERAKI_CHAMPIONS_URL = '../data/champions.json';

// Detailed multi-species metadata map to distinguish stat twins
const CHAMPION_DETAILS = {
    "Aatrox": { gender: "Male", position: "Top", species: "Darkin, Humanoid", region: "Runeterra", releaseYear: "2013" },
};

let CHAMPIONS = [];
let TARGET_CHAMP = null;
let TODAY_DATE_STR = getLocalDateStr();
function getLocalDateStr(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
let MAX_GUESSES = 8;
let difficultyMode = localStorage.getItem('loldle_difficulty') === 'hardcore' ? 'hardcore' : 'classic';
if (difficultyMode === 'hardcore') MAX_GUESSES = 6;

let guessesHistory = [];
let gameOver = false;
let currentMatches = [];
let suggestionActiveIndex = -1;
let lastGameWon = false;
let gameMode = 'daily'; // 'daily' or 'endless'
let endlessRound = 1;

// DOM Elements
const inputEl = document.getElementById('champ-input');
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
const btnDiffClassic = document.getElementById('btn-diff-classic');
const btnDiffHardcore = document.getElementById('btn-diff-hardcore');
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
const winGender = document.getElementById('win-gender');
const winPosition = document.getElementById('win-position');
const winSpecies = document.getElementById('win-species');
const winResource = document.getElementById('win-resource');
const winRange = document.getElementById('win-range');
const winRegion = document.getElementById('win-region');
const winEmojiGrid = document.getElementById('win-emoji-grid');
const guessDistributionEl = document.getElementById('guess-distribution');
const btnShare = document.getElementById('btn-share');
const btnCloseWin = document.getElementById('btn-close-win');

// Game over modal elements
const loseAvatar = document.getElementById('lose-avatar');
const loseName = document.getElementById('lose-name');
const loseGender = document.getElementById('lose-gender');
const losePosition = document.getElementById('lose-position');
const loseSpecies = document.getElementById('lose-species');
const loseResource = document.getElementById('lose-resource');
const loseRange = document.getElementById('lose-range');
const loseRegion = document.getElementById('lose-region');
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
const STATS_KEY = 'loldle_stats';
const ENDLESS_KEY = 'loldle_endless_stats';

function getStats() {
    const defaultStats = {
        played: 0,
        won: 0,
        currentStreak: 0,
        maxStreak: 0,
        distribution: [0, 0, 0, 0, 0, 0, 0, 0], // guesses 1-8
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

// --- Difficulty Toggle ---
function syncDifficultyUI() {
    btnDiffClassic.classList.toggle('active', difficultyMode === 'classic');
    btnDiffHardcore.classList.toggle('active', difficultyMode === 'hardcore');
}

function setDifficulty(next) {
    if (next === difficultyMode) return;
    if (gameMode === 'daily' && guessesHistory.length > 0 && !gameOver) {
        toastEl.textContent = 'Finish current daily or switch to Endless to change difficulty.';
        if (window.CG) window.CG.toast('Finish current daily or switch to Endless to change difficulty.');
        return;
    }
    difficultyMode = next;
    MAX_GUESSES = next === 'hardcore' ? 6 : 8;
    try { localStorage.setItem('loldle_difficulty', difficultyMode); } catch (e) { /* ignore */ }
    syncDifficultyUI();
    if (window.CG) window.CG.sfx('click');
    if (gameMode === 'endless') {
        startEndlessRound();
    } else {
        checkHintState();
        toastEl.textContent = next === 'hardcore' ? 'Hardcore mode: 6 guesses!' : 'Classic mode: 8 guesses!';
    }
}

btnDiffClassic.addEventListener('click', () => setDifficulty('classic'));
btnDiffHardcore.addEventListener('click', () => setDifficulty('hardcore'));
syncDifficultyUI();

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
    const attrKeys = ['gender', 'position', 'species', 'resource', 'range', 'region'];
    return guessesHistory.map(champName => {
        const champ = CHAMPIONS.find(c => c.name === champName);
        if (!champ) return '';
        return attrKeys.map(key => {
            const status = compareAttribute(champ[key], TARGET_CHAMP[key]);
            if (status === 'correct') return '🟩';
            if (status === 'partial') return '🟨';
            return '⬛';
        }).join('');
    }).filter(Boolean);
}

function buildShareText(won) {
    const lines = [];
    const header = gameMode === 'endless'
        ? `Loldle Endless Rd #${endlessRound} ${won ? guessesHistory.length : 'X'}/${MAX_GUESSES}`
        : `Loldle ${TODAY_DATE_STR} ${won ? guessesHistory.length : 'X'}/${MAX_GUESSES}`;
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
function showModal(modal) {
    modal.classList.add('active');
}

function hideModal(modal) {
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
        color: ['#f0c040', '#1e90ff', '#22c55e', '#eab308', '#ef4444', '#c8aa3c'][Math.floor(Math.random() * 6)],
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
    bgMusic.volume = 0.05;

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
        toastEl.textContent = "Guess today's mystery champion!";
    }).catch(err => {
        console.warn("Autoplay prevented:", err);
        toastEl.textContent = "Click anywhere on the page to enable audio.";

        const unlockAudio = () => {
            bgMusic.play().then(() => {
                btnMusic.classList.add('playing');
                btnMusic.innerHTML = '<i class="fa-solid fa-volume-high"></i>';
                toastEl.textContent = "Guess today's mystery champion!";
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

// --- Mode Switching ---
function setGameMode(mode) {
    gameMode = mode;
    if (window.CG) window.CG.sfx('click');
    if (mode === 'daily') {
        btnDailyMode.classList.add('active');
        btnEndlessMode.classList.remove('active');
        endlessCounterEl.classList.remove('visible');
        if (countdownBar) countdownBar.style.display = 'flex';
        inputEl.placeholder = "Enter champion name...";
        toastEl.textContent = "Guess today's mystery champion!";
        resetToDaily();
    } else {
        btnEndlessMode.classList.add('active');
        btnDailyMode.classList.remove('active');
        endlessCounterEl.classList.add('visible');
        if (countdownBar) countdownBar.style.display = 'none';
        inputEl.placeholder = "Enter champion name...";
        toastEl.textContent = "Endless mode! Guess the mystery champion!";
        startEndlessRound();
    }
}

function resetBoard() {
    guessesHistory = [];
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
}

function startEndlessRound() {
    resetBoard();
    TARGET_CHAMP = CHAMPIONS[Math.floor(Math.random() * CHAMPIONS.length)];
    updateEndlessHUD();
    toastEl.textContent = `Endless Round ${endlessRound}! Guess the mystery champion!`;
}

function resetToDaily() {
    resetBoard();
    const now = new Date();
    const seed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
    TARGET_CHAMP = CHAMPIONS[seed % CHAMPIONS.length];
    restoreProgress();
    if (!gameOver) {
        toastEl.textContent = "Guess today's mystery champion!";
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

// --- Victory Modal ---
btnCloseWin.addEventListener('click', () => {
    hideModal(victoryModal);
    stopConfetti();
});

btnShare.addEventListener('click', () => shareResults(btnShare, true));

// Next round in endless mode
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

// --- Game Over Modal ---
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

// --- Inference Helpers ---
function inferGenderFromLore(lore) {
    if (!lore) return 'Unknown';
    const low = lore.toLowerCase();
    if (/\b(she|her|hers)\b/.test(low)) return 'Female';
    if (/\b(he|his|him)\b/.test(low)) return 'Male';
    if (/\b(they|their|theirs)\b/.test(low)) return 'Other';
    return 'Unknown';
}

function inferRegionFromLore(text) {
    if (!text) return null;
    const low = text.toLowerCase();
    const regions = {
        'demacia': 'Demacia',
        'noxus': 'Noxus',
        'ionia': 'Ionia',
        'freljord': 'Freljord',
        'piltover': 'Piltover',
        'zaun': 'Zaun',
        'bilgewater': 'Bilgewater',
        'shurima': 'Shurima',
        'bandle': 'Bandle City',
        'ixtal': 'Ixtal',
        'targon': 'Targon',
        'shadow isles': 'Shadow Isles',
        'runeterra': 'Runeterra',
        'the void': 'The Void',
        'void': 'The Void',
        'mount targon': 'Targon'
    };

    for (const key in regions) {
        if (low.includes(key)) return regions[key];
    }

    if (/\b(isles|isle|island|shadows|shadow)\b/.test(low)) return 'Shadow Isles';
    if (/\b(piltover|zaun|city|city-state)\b/.test(low)) return 'Piltover/Zaun';

    return null;
}

function inferSpeciesFromLore(text) {
    if (!text) return null;
    const low = text.toLowerCase();
    const speciesMap = {
        'vastaya': 'Vastaya',
        'vastayan': 'Vastaya',
        'yordle': 'Yordle',
        'human': 'Human',
        'voidborn': 'Void',
        'void': 'Void',
        'spirit': 'Spirit',
        'undead': 'Undead',
        'undying': 'Undead',
        'demon': 'Demon',
        'dragon': 'Dragon',
        'ascended': 'Ascended',
        'darkin': 'Darkin',
        'celestial': 'Celestial',
        'golem': 'Construct',
        'hextech': 'Hextech',
        'machine': 'Construct',
        'robot': 'Construct',
        'fox': 'Vastaya',
        'spider': 'Monster',
        'monkey': 'Primate',
        'lion': 'Beast',
        'wolf': 'Beast',
        'rabbit': 'Beast'
    };

    for (const key in speciesMap) {
        if (low.includes(key)) return speciesMap[key];
    }

    const titleSpecies = (text.match(/the\s([a-z\-\s]{3,30})/i) || [])[1];
    if (titleSpecies) {
        for (const key in speciesMap) {
            if (titleSpecies.toLowerCase().includes(key)) return speciesMap[key];
        }
    }

    return null;
}

function normalizeName(name) {
    if (!name) return '';
    return String(name).toLowerCase().replace(/[^a-z0-9]/g, '');
}

function mapMerakiPositions(positions) {
    if (!positions || positions.length === 0) return 'Unknown';
    const pos = positions.map(p => p.toLowerCase());
    if (pos.includes('top')) return 'Top';
    if (pos.includes('middle') || pos.includes('mid')) return 'Middle';
    if (pos.includes('bottom') || pos.includes('adc')) return 'Bottom';
    if (pos.includes('jungle')) return 'Jungle';
    if (pos.includes('support')) return 'Support';
    return positions.join(', ');
}

function humanizeResource(res) {
    if (!res) return 'Manaless';
    const r = String(res).toLowerCase();
    if (r.includes('mana')) return 'Mana';
    if (r.includes('energy')) return 'Energy';
    if (r.includes('rage') || r.includes('blood')) return 'Energy';
    if (r.includes('true')) return 'Other';
    if (r.includes('none')) return 'Manaless';
    return res.replace(/_/g, ' ').replace(/\b([a-z])/g, s => s.toUpperCase());
}

async function fetchChampionsData() {
    try {
        try {
            const overridesRes = await fetch('../data/champion_details.json');
            if (overridesRes.ok) {
                const overrides = await overridesRes.json();
                Object.keys(overrides).forEach(k => {
                    CHAMPION_DETAILS[k] = Object.assign({}, CHAMPION_DETAILS[k] || {}, overrides[k]);
                });
            }
        } catch (e) {
            console.info('No local champion_details.json found or failed to load; continuing without overrides.');
        }

        const res = await fetch(MERAKI_CHAMPIONS_URL);
        const champsObj = await res.json();

        CHAMPIONS = Object.keys(champsObj).map(key => {
            const c = champsObj[key];
            const manual = CHAMPION_DETAILS[key] || {};
            const inferredGender = manual.gender && manual.gender !== 'Unknown' ? manual.gender : inferGenderFromLore(c.lore || c.blurb || c.title);
            const inferredSpecies = inferSpeciesFromLore(c.lore || c.blurb || c.title || (c.positions || []).join(' '));
            const inferredRegion = inferRegionFromLore(c.lore || c.blurb || c.title);

            const meta = {
                gender: inferredGender || 'Unknown',
                position: manual.position || mapMerakiPositions(c.positions || []),
                species: manual.species || inferredSpecies || 'Human',
                region: manual.region || inferredRegion || 'Runeterra',
                releaseYear: manual.releaseYear || 'Unknown'
            };

            let attackRange = null;
            if (c.stats && c.stats.attackRange && typeof c.stats.attackRange.flat === 'number') attackRange = c.stats.attackRange.flat;

            let abilityIcon = '';
            let abilityName = '';
            if (c.abilities) {
                const slot = ['Q', 'W', 'E', 'R', 'P'].find(s => Array.isArray(c.abilities[s]) && c.abilities[s][0]);
                if (slot) {
                    abilityIcon = c.abilities[slot][0].icon || '';
                    abilityName = c.abilities[slot][0].name || '';
                }
            }

            return {
                id: c.id || c.key || key,
                name: c.name || key,
                title: c.title || '',
                image: c.icon || '',
                abilityIcon,
                abilityName,
                gender: meta.gender,
                position: meta.position,
                species: meta.species,
                resource: humanizeResource(c.resource || c.partype || ''),
                range: (attackRange !== null) ? (attackRange > 300 ? 'Ranged' : 'Melee') : 'Unknown',
                region: meta.region,
                releaseYear: meta.releaseYear
            };
        }).sort((a, b) => a.name.localeCompare(b.name));

        if (!CHAMPIONS || CHAMPIONS.length === 0) {
            throw new Error('No champions loaded from ' + MERAKI_CHAMPIONS_URL);
        }

        const now = new Date();
        const seed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
        TARGET_CHAMP = CHAMPIONS[seed % CHAMPIONS.length];

        inputEl.placeholder = "Enter champion name...";
        toastEl.textContent = "Guess today's mystery champion!";
        updateStatsDisplay();
        updateCountdown();
        setInterval(updateCountdown, 1000);
        restoreProgress();
    } catch (err) {
        console.error('Failed to load champions from:', MERAKI_CHAMPIONS_URL, err);
        toastEl.textContent = "Error loading champion data. Serve over HTTP/S to play.";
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

function handleAutocomplete() {
    const val = inputEl.value.toLowerCase().trim();
    suggestionsEl.innerHTML = '';

    if (!val || CHAMPIONS.length === 0) {
        currentMatches = [];
        suggestionsEl.style.display = 'none';
        return;
    }

    currentMatches = CHAMPIONS.filter(c =>
        c.name.toLowerCase().startsWith(val) && !guessesHistory.includes(c.name)
    )
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, 8);

    if (currentMatches.length > 0) {
        suggestionsEl.style.display = 'block';
        currentMatches.forEach((c, idx) => {
            const div = document.createElement('div');
            div.className = `suggestion-item ${idx === 0 ? 'active' : ''}`;
            div.setAttribute('role', 'option');
            div.dataset.index = idx;

            const info = document.createElement('div');
            info.className = 'suggestion-info';

            const img = document.createElement('img');
            img.src = c.image;
            img.alt = c.name;

            const nameSpan = document.createElement('span');
            nameSpan.textContent = c.name;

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
                selectChampion(c.name);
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

function selectChampion(name) {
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
        selectChampion(currentMatches[idx].name);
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
            selectChampion(currentMatches[suggestionActiveIndex].name);
        } else {
            submitGuess();
        }
    }
});

const ATTR_ICONS = {
    gender: 'fa-venus-mars',
    position: 'fa-crosshairs',
    species: 'fa-dna',
    resource: 'fa-bolt',
    range: 'fa-ruler-horizontal',
    region: 'fa-map-location-dot'
};

const ATTR_STATUS_ICONS = {
    correct: 'fa-check',
    partial: 'fa-circle-half-stroke',
    wrong: 'fa-xmark'
};

// --- Eliminated & Confirmed Trait Helper ---
function updateTraitHelper() {
    if (!traitHelperEl) return;
    if (!guessesHistory.length || !TARGET_CHAMP) {
        traitHelperEl.classList.remove('visible');
        traitHelperEl.innerHTML = '';
        return;
    }
    const keys = [
        { key: 'gender', label: 'Gender' },
        { key: 'position', label: 'Pos' },
        { key: 'resource', label: 'Res' },
        { key: 'range', label: 'Range' },
        { key: 'region', label: 'Region' }
    ];
    const confirmed = new Map();
    const eliminated = new Set();

    guessesHistory.forEach(name => {
        const c = CHAMPIONS.find(x => x.name === name);
        if (!c) return;
        keys.forEach(({ key, label }) => {
            const st = compareAttribute(c[key], TARGET_CHAMP[key]);
            if (st === 'correct') confirmed.set(key, `${label}: ${c[key]}`);
            else if (st === 'wrong') eliminated.add(`${c[key]}`);
        });
    });

    traitHelperEl.innerHTML = '';
    confirmed.forEach((text) => {
        const chip = document.createElement('span');
        chip.className = 'trait-chip confirmed';
        chip.innerHTML = `<i class="fa-solid fa-check"></i> ${text}`;
        traitHelperEl.appendChild(chip);
    });
    Array.from(eliminated).slice(0, 8).forEach((val) => {
        const chip = document.createElement('span');
        chip.className = 'trait-chip eliminated';
        chip.textContent = val;
        traitHelperEl.appendChild(chip);
    });
    traitHelperEl.classList.toggle('visible', traitHelperEl.children.length > 0);
}

// --- Progressive Clues (3 / 5 / 7 in Classic, 2 / 4 / 5 in Hardcore) ---
function checkHintState() {
    if (!hintBox || !TARGET_CHAMP) return;
    if (guessesHistory.length === 0 || gameOver) {
        hintBox.classList.remove('visible');
        hintBox.innerHTML = '';
        return;
    }
    const t1 = difficultyMode === 'hardcore' ? 2 : 3;
    const t2 = difficultyMode === 'hardcore' ? 4 : 5;
    const t3 = difficultyMode === 'hardcore' ? 5 : 7;
    const n = guessesHistory.length;

    hintBox.innerHTML = '';

    const c1 = document.createElement('div');
    c1.className = 'clue-pill' + (n >= t1 ? ' unlocked' : '');
    if (n >= t1) {
        c1.innerHTML = `<i class="fa-solid fa-scroll"></i> <strong>Title:</strong> ${TARGET_CHAMP.title || 'Mystery Champion'}`;
    } else {
        c1.innerHTML = `<i class="fa-solid fa-lock"></i> Title (${t1 - n} left)`;
    }
    hintBox.appendChild(c1);

    const c2 = document.createElement('div');
    c2.className = 'clue-pill' + (n >= t2 ? ' unlocked' : '');
    if (n >= t2) {
        const firstLetter = TARGET_CHAMP.name.charAt(0);
        c2.innerHTML = `<i class="fa-solid fa-lightbulb"></i> <strong>${TARGET_CHAMP.releaseYear}</strong> · Starts '<strong>${firstLetter}</strong>'`;
    } else {
        c2.innerHTML = `<i class="fa-solid fa-lock"></i> Year &amp; Initial (${t2 - n} left)`;
    }
    hintBox.appendChild(c2);

    const c3 = document.createElement('div');
    c3.className = 'clue-pill' + (n >= t3 ? ' unlocked' : '');
    if (n >= t3) {
        if (TARGET_CHAMP.abilityIcon) {
            const img = document.createElement('img');
            img.src = TARGET_CHAMP.abilityIcon;
            img.alt = 'Ability clue';
            img.className = 'clue-ability-icon';
            img.onerror = () => { img.style.display = 'none'; };
            c3.appendChild(img);
        }
        const span = document.createElement('span');
        span.innerHTML = `<strong>Ability:</strong> ${TARGET_CHAMP.abilityName || 'Signature Skill'}`;
        c3.appendChild(span);
    } else {
        c3.innerHTML = `<i class="fa-solid fa-lock"></i> Ability (${t3 - n} left)`;
    }
    hintBox.appendChild(c3);

    hintBox.classList.add('visible');
}

function submitGuess() {
    if (gameOver || !TARGET_CHAMP) return;
    initAudio();

    const val = inputEl.value.trim();
    if (!val) {
        toastEl.textContent = 'Please enter a champion name.';
        triggerShake();
        return;
    }

    let guessedChamp = CHAMPIONS.find(c => normalizeName(c.name) === normalizeName(val));
    if (!guessedChamp) guessedChamp = CHAMPIONS.find(c => c.name.toLowerCase() === val.toLowerCase());
    if (!guessedChamp) guessedChamp = CHAMPIONS.find(c => c.name.toLowerCase().startsWith(val.toLowerCase()) || c.name.toLowerCase().includes(val.toLowerCase()));
    if (!guessedChamp && currentMatches.length > 0) {
        const idx = suggestionActiveIndex >= 0 ? suggestionActiveIndex : 0;
        guessedChamp = currentMatches[idx];
    }

    if (!guessedChamp) {
        toastEl.textContent = "Champion not found!";
        triggerShake();
        return;
    }

    if (guessesHistory.includes(guessedChamp.name)) {
        toastEl.textContent = "Already Guessed!";
        triggerShake();
        return;
    }

    guessesHistory.push(guessedChamp.name);
    renderRowUI(guessedChamp, true);
    Sound.guess();

    inputEl.value = '';
    suggestionsEl.style.display = 'none';

    const isCorrect = guessedChamp.name === TARGET_CHAMP.name;

    if (isCorrect) {
        gameOver = true;
        lastGameWon = true;
        Sound.win();
        toastEl.textContent = `Splendid! Loldle Solved!`;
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
        triggerVictoryModal(TARGET_CHAMP);
    } else if (guessesHistory.length >= MAX_GUESSES) {
        gameOver = true;
        lastGameWon = false;
        Sound.lose();
        toastEl.textContent = `Game Over! Champion was: ${TARGET_CHAMP.name}`;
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
        triggerGameOverModal(TARGET_CHAMP);
    } else {
        toastEl.textContent = `${MAX_GUESSES - guessesHistory.length} guesses left`;
        checkHintState();
        updateTraitHelper();
        if (gameMode === 'daily') saveProgress(false);
    }
}

function renderRowUI(champ, shouldAnimate = false) {
    const animate = shouldAnimate && isMotionOn();
    const row = document.createElement('div');
    row.className = 'guess-row';

    const fields = [
        { key: 'gender', val: champ.gender, label: 'Gender' },
        { key: 'position', val: champ.position, label: 'Position' },
        { key: 'species', val: champ.species, label: 'Species' },
        { key: 'resource', val: champ.resource, label: 'Resource' },
        { key: 'range', val: champ.range, label: 'Range' },
        { key: 'region', val: champ.region, label: 'Region' }
    ];

    const champCard = document.createElement('div');
    champCard.className = 'attribute-box champ-card';
    if (animate) champCard.classList.add('animate-flip');

    const avatar = document.createElement('img');
    avatar.src = champ.image;
    avatar.className = 'champ-avatar';
    avatar.alt = champ.name;

    const nameSpan = document.createElement('span');
    nameSpan.textContent = champ.name;

    champCard.appendChild(avatar);
    champCard.appendChild(nameSpan);
    row.appendChild(champCard);

    fields.forEach((f, idx) => {
        const status = compareAttribute(f.val, TARGET_CHAMP[f.key]);
        const box = document.createElement('div');
        box.className = 'attribute-box ' + status;
        box.setAttribute('data-label', f.label || f.key);
        if (animate) {
            box.classList.add('animate-flip');
            box.style.animationDelay = `${(idx + 1) * 0.1}s`;
        }

        const icon = document.createElement('i');
        icon.className = `fa-solid ${ATTR_ICONS[f.key]} attr-icon`;
        box.appendChild(icon);

        const valueSpan = document.createElement('span');
        valueSpan.textContent = f.val;
        box.appendChild(valueSpan);

        const statusIcon = document.createElement('i');
        statusIcon.className = `fa-solid ${ATTR_STATUS_ICONS[status]} attr-status`;
        box.appendChild(statusIcon);

        row.appendChild(box);
    });

    guessesContainer.insertBefore(row, guessesContainer.firstChild);
}

function triggerVictoryModal(champ) {
    if (!champ) return;

    winAvatar.src = champ.image || '';
    winName.textContent = champ.name || 'Champion';
    winGender.textContent = champ.gender || 'Unknown';
    winPosition.textContent = champ.position || 'Unknown';
    winSpecies.textContent = champ.species || 'Unknown';
    winResource.textContent = champ.resource || 'Unknown';
    winRange.textContent = champ.range || 'Unknown';
    winRegion.textContent = champ.region || 'Unknown';

    renderEmojiGridPreview(winEmojiGrid);

    const stats = getStats();
    renderGuessDistribution(guessDistributionEl, stats, gameMode === 'daily' ? guessesHistory.length : null);

    showModal(victoryModal);
    runConfetti();
}

function triggerGameOverModal(champ) {
    if (!champ) return;

    loseAvatar.src = champ.image || '';
    loseName.textContent = champ.name || 'Champion';
    loseGender.textContent = champ.gender || 'Unknown';
    losePosition.textContent = champ.position || 'Unknown';
    loseSpecies.textContent = champ.species || 'Unknown';
    loseResource.textContent = champ.resource || 'Unknown';
    loseRange.textContent = champ.range || 'Unknown';
    loseRegion.textContent = champ.region || 'Unknown';

    renderEmojiGridPreview(loseEmojiGrid);

    showModal(gameoverModal);
}

function restoreProgress() {
    let saved = null;
    try {
        saved = JSON.parse(localStorage.getItem(`loldle_ddragon_save_${TODAY_DATE_STR}`));
    } catch (e) { saved = null; }
    if (!saved) return;

    guessesHistory = saved.history || [];
    gameOver = Boolean(saved.gameOver);
    lastGameWon = saved.passed || false;

    guessesHistory.forEach(champName => {
        const champ = CHAMPIONS.find(c => c.name === champName);
        if (champ) renderRowUI(champ, false);
    });

    checkHintState();
    updateTraitHelper();

    if (gameOver) {
        inputEl.disabled = true;
        btnGuess.disabled = true;
        if (saved.passed) {
            toastEl.textContent = `Daily Loldle Solved!`;
        } else {
            toastEl.textContent = `Mystery Champion was: ${TARGET_CHAMP.name}`;
        }
    }
}

function saveProgress(passed = false) {
    localStorage.setItem(`loldle_ddragon_save_${TODAY_DATE_STR}`, JSON.stringify({
        date: TODAY_DATE_STR,
        history: guessesHistory,
        gameOver: gameOver,
        passed: passed
    }));
}

// Start Game
fetchChampionsData();

inputEl.addEventListener('input', debounce(handleAutocomplete, 150));
btnGuess.addEventListener('click', submitGuess);
