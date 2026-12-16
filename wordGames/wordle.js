/* ============================================================
   WORDLE — Daily & Endless 5-letter word puzzle
   Preserves: wordle_stats, wordle_streak, wordle_save_${TODAY},
              wordle_wordlist_v1, wordle_wallpaper
   ============================================================ */
'use strict';

// ---- Audio (synced with CG.sfx & CG.isMuted) ----
function playSfx(type, opts) {
    if (window.CG && typeof window.CG.sfx === 'function') {
        window.CG.sfx(type, opts);
    }
}

function isMotionEnabled() {
    return !window.CG || typeof window.CG.getTheme !== 'function' || window.CG.getTheme().motion === 'on';
}

// ---- Expanded Word Bank for Daily & Endless Targets ----
const TARGET_WORDS = [
    "APPLE", "BEACH", "BRAIN", "BREAD", "CHAIR", "CHEST", "CLOCK", "CLOUD",
    "CROWN", "DANCE", "DREAM", "DRIVE", "EARTH", "FAITH", "FIELD", "FLAME",
    "FRUIT", "GLASS", "GREEN", "HEART", "HOUSE", "LIGHT", "MONEY", "MUSIC",
    "OCEAN", "PARTY", "PHONE", "PLANT", "POWER", "RADIO", "RIVER", "SMILE",
    "SPACE", "STONE", "TABLE", "TIGER", "WATER", "WORLD", "YOUTH", "NIGHT",
    "AMBER", "ANGEL", "BRAVE", "BRICK", "CARGO", "CHARM", "CORAL", "CRAFT",
    "EAGLE", "EMBER", "FROST", "GIANT", "GLOBE", "GRACE", "GRAPE", "HONEY",
    "IVORY", "JOKER", "KARMA", "LEMON", "LUNAR", "MAGIC", "MAPLE", "NOBLE",
    "OLIVE", "PEARL", "PIANO", "PRISM", "QUEST", "ROBIN", "SCALE", "SPARK",
    "STORM", "SUGAR", "SWIFT", "TORCH", "TRAIL", "UNITY", "VIVID", "WHALE"
];

// Local dictionary fallback cache
const VALID_GUESSES_CACHE = new Set([
    ...TARGET_WORDS,
    "ABACK", "ABUSE", "ACTOR", "ACUTE", "ADAPT", "ADMIT", "ADOPT", "ADULT", "AFTER", "AGAIN",
    "AGENT", "AGREE", "AHEAD", "ALARM", "ALBUM", "ALERT", "ALIEN", "ALIGN", "ALIKE", "ALIVE",
    "ALLOW", "ALONE", "ALONG", "ALTER", "AMONG", "ANGER", "ANGLE", "ANGRY", "APART", "APPLY",
    "ARENA", "ARGUE", "ARISE", "ARRAY", "ASIDE", "ASSET", "AUDIO", "AUDIT", "AVOID", "AWAKE",
    "AWARE", "BADLY", "BAKER", "BASES", "BASIC", "BASIS", "BEGAN", "BEGIN", "BEGUN", "BEING",
    "BELOW", "BENCH", "BIRTH", "BLACK", "BLAME", "BLIND", "BLOCK", "BLOOD", "BOARD", "BOOST",
    "BOOTH", "BOUND", "BRAND", "BREAK", "BREED", "BRIEF", "BRING", "BROAD", "BROKE", "BROWN",
    "BUILD", "BUILT", "BUYER", "CABLE", "CARRY", "CATCH", "CAUSE", "CHAIN", "CHART", "CHASE",
    "CHEAP", "CHECK", "CHIEF", "CHILD", "CLAIM", "CLASS", "CLEAN", "CLEAR", "CLIMB", "CLOSE",
    "COACH", "COAST", "COULD", "COUNT", "COURT", "COVER", "CRASH", "CREAM", "CRIME", "CROSS",
    "CROWD", "CURVE", "CYCLE", "DAILY", "DATED", "DEALT", "DEATH", "DEBUT", "DELAY", "DEPTH",
    "DOING", "DOUBT", "DOZEN", "DRAFT", "DRAMA", "DRAWN", "DRESS", "DRINK", "DROVE", "DYING",
    "EAGER", "EARLY", "EIGHT", "ELITE", "EMPTY", "ENEMY", "ENJOY", "ENTER", "ENTRY", "EQUAL",
    "ERROR", "EVENT", "EVERY", "EXACT", "EXIST", "EXTRA", "FALSE", "FAULT", "FIBER", "FIFTH",
    "FIFTY", "FIGHT", "FINAL", "FIRST", "FIXED", "FLASH", "FLEET", "FLOOR", "FLUID", "FOCUS",
    "FORCE", "FORTH", "FORTY", "FORUM", "FOUND", "FRAME", "FRANK", "FRAUD", "FRESH", "FRONT",
    "FULLY", "FUNNY", "GIVEN", "GOING", "GRAND", "GRANT", "GRASS", "GREAT", "GROSS", "GROUP",
    "GROWN", "GUARD", "GUESS", "GUEST", "GUIDE", "HAPPY", "HARRY", "HEAVY", "HENCE", "HORSE",
    "HOTEL", "HUMAN", "IDEAL", "IMAGE", "INDEX", "INNER", "INPUT", "ISSUE", "JOINT", "JONES",
    "JUDGE", "KNOWN", "LABEL", "LARGE", "LASER", "LATER", "LAUGH", "LAYER", "LEARN", "LEASE",
    "LEAST", "LEAVE", "LEGAL", "LEVEL", "LIMIT", "LINKS", "LIVES", "LOCAL", "LOGIC", "LOOSE",
    "LOWER", "LUCKY", "LUNCH", "LYING", "MAJOR", "MAKER", "MARCH", "MATCH", "MAYBE", "MAYOR",
    "MEANT", "MEDIA", "METAL", "MIGHT", "MINOR", "MINUS", "MIXED", "MODEL", "MONTH", "MORAL",
    "MOTOR", "MOUNT", "MOUSE", "MOUTH", "MOVIE", "NEEDS", "NEVER", "NEWLY", "NOISE", "NORTH",
    "NOTED", "NOVEL", "NURSE", "OCCUR", "OFFER", "OFTEN", "ORDER", "OTHER", "OUGHT", "PAINT",
    "PANEL", "PAPER", "PEACE", "PETER", "PHASE", "PHOTO", "PIECE", "PILOT", "PITCH", "PLACE",
    "PLAIN", "PLANE", "PLATE", "POINT", "POUND", "PRESS", "PRICE", "PRIDE", "PRIME", "PRINT",
    "PRIOR", "PRIZE", "PROOF", "PROUD", "PROVE", "QUEEN", "QUICK", "QUIET", "QUITE", "RAISE",
    "RANGE", "RAPID", "RATIO", "REACH", "REACT", "READY", "REFER", "RIGHT", "RIVAL", "ROMAN",
    "ROUGH", "ROUND", "ROUTE", "ROYAL", "RURAL", "SCENE", "SCOPE", "SCORE", "SENSE", "SERVE",
    "SEVEN", "SHALL", "SHAPE", "SHARE", "SHARP", "SHEET", "SHELF", "SHELL", "SHIFT", "SHIRT",
    "SHOCK", "SHOOT", "SHORT", "SHOWN", "SIGHT", "SINCE", "SIXTH", "SIXTY", "SIZED", "SKILL",
    "SLEEP", "SLIDE", "SMALL", "SMART", "SMITH", "SOLID", "SOLVE", "SORRY", "SOUND", "SOUTH",
    "SPARE", "SPEAK", "SPEED", "SPEND", "SPENT", "SPLIT", "SPOKE", "SPORT", "STAFF", "STAGE",
    "STAKE", "STAND", "START", "STATE", "STEAM", "STEEL", "STICK", "STILL", "STOCK", "STOOD",
    "STORE", "STORY", "STRIP", "STUCK", "STUDY", "STUFF", "STYLE", "SUITE", "SUPER", "SWEET",
    "TAKEN", "TASTE", "TAXES", "TEACH", "TEETH", "TEXAS", "THANK", "THEFT", "THEIR", "THEME",
    "THERE", "THESE", "THICK", "THING", "THINK", "THIRD", "THOSE", "THREE", "THREW", "THROW",
    "TIGHT", "TIMES", "TIRED", "TITLE", "TODAY", "TOPIC", "TOTAL", "TOUCH", "TOUGH", "TOWER",
    "TRACK", "TRADE", "TRAIN", "TREAT", "TREND", "TRIAL", "TRIED", "TRIES", "TRUCK", "TRULY",
    "TRUST", "TRUTH", "TWICE", "UNDER", "UNDUE", "UNION", "UNTIL", "UPPER", "UPSET", "URBAN",
    "USAGE", "USUAL", "VALID", "VALUE", "VIDEO", "VIRUS", "VISIT", "VITAL", "VOICE", "WASTE",
    "WATCH", "WHEEL", "WHERE", "WHICH", "WHILE", "WHITE", "WHOLE", "WHOSE", "WOMAN", "WOMEN",
    "WORRY", "WORSE", "WORST", "WORTH", "WOULD", "WOUND", "WRITE", "WRONG", "WROTE", "YIELD",
    "YOUNG"
]);

const TODAY_DATE_STR = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
})();

function pruneOldSaves() {
    try {
        for (let i = localStorage.length - 1; i >= 0; i--) {
            const k = localStorage.key(i);
            if (k && k.startsWith('wordle_save_') && k !== `wordle_save_${TODAY_DATE_STR}`) {
                localStorage.removeItem(k);
            }
        }
    } catch (e) { /* ignore */ }
}

function getDailyWord() {
    const now = new Date();
    const seed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
    return TARGET_WORDS[seed % TARGET_WORDS.length];
}

const DAILY_TARGET = getDailyWord();
const MAX_ATTEMPTS = 6;
const WORD_LENGTH = 5;

let gameMode = 'daily'; // 'daily' | 'endless'
let hardMode = false;
let targetWord = DAILY_TARGET;
let currentAttempt = 0;
let currentGuess = '';
let gameOver = false;
let boardStateHistory = [];
let lastWinAttempt = null;
let endlessStreak = 0;
let isSubmitting = false;
let isRevealing = false;
let toastTimer = null;

const boardEl = document.getElementById('board');
const toastEl = document.getElementById('toast');
const hudStreakEl = document.getElementById('hud-streak');
const modeDailyBtn = document.getElementById('mode-daily');
const modeEndlessBtn = document.getElementById('mode-endless');
const hardToggleBtn = document.getElementById('hard-toggle');
const hardLabelEl = document.getElementById('hard-label');
const endlessBanner = document.getElementById('endless-banner');
const endlessStatusEl = document.getElementById('endless-status');
const nextWordBtn = document.getElementById('next-word-btn');
const confettiCanvas = document.getElementById('confetti-canvas');

function readStats() {
    let stats = null;
    try { stats = JSON.parse(localStorage.getItem('wordle_stats')); } catch (e) { /* ignore */ }
    if (!stats || typeof stats !== 'object') {
        stats = { played: 0, wins: 0, currentStreak: 0, maxStreak: 0, dist: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 } };
    }
    if (!stats.dist) {
        stats.dist = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    }
    return stats;
}

function syncStreakHud() {
    if (gameMode === 'daily') {
        const stats = readStats();
        hudStreakEl.textContent = String(stats.currentStreak || 0);
    } else {
        hudStreakEl.textContent = String(endlessStreak);
    }
}

function resetKeyboardUI() {
    document.querySelectorAll('.key').forEach(k => k.removeAttribute('data-state'));
}

function buildBoardGrid() {
    boardEl.innerHTML = '';
    for (let r = 0; r < MAX_ATTEMPTS; r++) {
        const row = document.createElement('div');
        row.className = 'row';
        row.id = `row-${r}`;
        for (let c = 0; c < WORD_LENGTH; c++) {
            const tile = document.createElement('div');
            tile.className = 'tile';
            tile.id = `tile-${r}-${c}`;
            row.appendChild(tile);
        }
        boardEl.appendChild(row);
    }
}

function initBoard() {
    buildBoardGrid();
    resetKeyboardUI();
    currentAttempt = 0;
    currentGuess = '';
    gameOver = false;
    lastWinAttempt = null;

    if (gameMode === 'daily') {
        targetWord = DAILY_TARGET;
        endlessBanner.classList.remove('visible');
        restoreDailyProgress();
        pruneOldSaves();
    } else {
        pickEndlessWord();
        endlessBanner.classList.add('visible');
        endlessStatusEl.textContent = `Endless Practice · Streak ${endlessStreak}`;
        nextWordBtn.style.display = 'inline-flex';
    }
    syncStreakHud();
}

function pickEndlessWord() {
    let next = TARGET_WORDS[Math.floor(Math.random() * TARGET_WORDS.length)];
    if (TARGET_WORDS.length > 1 && next === targetWord) {
        next = TARGET_WORDS[(TARGET_WORDS.indexOf(next) + 1) % TARGET_WORDS.length];
    }
    targetWord = next;
    boardStateHistory = [];
    currentAttempt = 0;
    currentGuess = '';
    gameOver = false;
    lastWinAttempt = null;
}

function startNextEndless() {
    if (isRevealing) return;
    buildBoardGrid();
    resetKeyboardUI();
    pickEndlessWord();
    endlessStatusEl.textContent = `Endless Practice · Streak ${endlessStreak}`;
    playSfx('click');
}

function applyKeyState(char, state) {
    const keyBtn = document.querySelector(`.key[data-key="${char}"]`);
    if (!keyBtn) return;
    const prev = keyBtn.getAttribute('data-state');
    if (prev === 'correct') return;
    if (prev === 'present' && state === 'absent') return;
    keyBtn.setAttribute('data-state', state);
}

function restoreDailyProgress() {
    let savedData = null;
    try { savedData = JSON.parse(localStorage.getItem(`wordle_save_${TODAY_DATE_STR}`)); } catch (e) { /* ignore */ }
    if (!savedData) return;

    boardStateHistory = savedData.history || [];
    currentAttempt = boardStateHistory.length;
    gameOver = Boolean(savedData.gameOver);
    if (savedData.hardMode) {
        hardMode = true;
        syncHardButton();
    }

    boardStateHistory.forEach((item, r) => {
        const guessArr = item.guess.split('');
        guessArr.forEach((char, c) => {
            const tile = document.getElementById(`tile-${r}-${c}`);
            if (!tile) return;
            tile.textContent = char;
            tile.setAttribute('data-state', item.states[c]);
            applyKeyState(char, item.states[c]);
        });
    });

    if (gameOver) {
        const passed = Boolean(savedData.passed);
        if (passed) lastWinAttempt = boardStateHistory.length;
        showToast(passed ? 'Daily Wordle Complete!' : `Word was: ${targetWord}`);
    }
}

function saveDailyProgress(passed) {
    if (gameMode !== 'daily') return;
    const data = {
        date: TODAY_DATE_STR,
        history: boardStateHistory,
        gameOver: gameOver,
        passed: passed,
        hardMode: hardMode
    };
    try { localStorage.setItem(`wordle_save_${TODAY_DATE_STR}`, JSON.stringify(data)); } catch (e) { /* ignore */ }
}

function updateStats(passed, attemptsUsed) {
    if (gameMode !== 'daily') return;
    const stats = readStats();
    stats.played++;
    if (passed) {
        stats.wins++;
        stats.currentStreak++;
        stats.maxStreak = Math.max(stats.maxStreak, stats.currentStreak);
        if (attemptsUsed >= 1 && attemptsUsed <= 6) {
            stats.dist[attemptsUsed] = (stats.dist[attemptsUsed] || 0) + 1;
        }
    } else {
        stats.currentStreak = 0;
    }

    try {
        localStorage.setItem('wordle_stats', JSON.stringify(stats));
        localStorage.setItem('wordle_streak', stats.currentStreak);
    } catch (e) { /* ignore */ }
    syncStreakHud();
}

function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2500);
}

function shakeCurrentRow() {
    if (!isMotionEnabled()) return;
    const row = document.getElementById(`row-${currentAttempt}`);
    if (!row) return;
    row.classList.remove('shake');
    void row.offsetWidth;
    row.classList.add('shake');
}

// ---- Confetti (gated on CG.getTheme().motion === 'on') ----
function launchConfetti() {
    if (!isMotionEnabled() || !confettiCanvas) return;
    const ctx = confettiCanvas.getContext('2d');
    if (!ctx) return;
    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;
    const theme = window.CG ? window.CG.getTheme() : { accent: '#2e9e4f' };
    const colors = [theme.accent, '#2e9e4f', '#eab308', '#38bdf8', '#f472b6'];
    const pieces = Array.from({ length: 70 }, () => ({
        x: Math.random() * confettiCanvas.width,
        y: -20 - Math.random() * 120,
        vx: (Math.random() - 0.5) * 4,
        vy: 3 + Math.random() * 4,
        size: 6 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.2,
        color: colors[(Math.random() * colors.length) | 0]
    }));

    let frames = 0;
    function tick() {
        frames++;
        ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
        for (let i = 0; i < pieces.length; i++) {
            const p = pieces[i];
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.08;
            p.rot += p.vr;
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
            ctx.restore();
        }
        if (frames < 110) {
            requestAnimationFrame(tick);
        } else {
            ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
        }
    }
    requestAnimationFrame(tick);
}

// ---- Word List Loading ----
const WORD_LIST_URL = 'https://cdn.jsdelivr.net/gh/tabatkins/wordle-list@main/words';
const WORD_LIST_STORAGE_KEY = 'wordle_wordlist_v1';

function addWordsToCache(text) {
    text.split(/\r?\n/).forEach(w => {
        const word = w.trim().toUpperCase();
        if (word.length === WORD_LENGTH) VALID_GUESSES_CACHE.add(word);
    });
}

function loadCachedWordList() {
    try {
        const cached = localStorage.getItem(WORD_LIST_STORAGE_KEY);
        if (cached) addWordsToCache(cached);
    } catch (e) { /* ignore */ }
}

async function fetchWordList() {
    try {
        const res = await fetch(WORD_LIST_URL);
        if (res.ok) {
            const text = await res.text();
            addWordsToCache(text);
            try { localStorage.setItem(WORD_LIST_STORAGE_KEY, text); } catch (e) { /* ignore */ }
        }
    } catch (e) { /* offline fallback */ }
}

async function isValidEnglishWord(word) {
    return VALID_GUESSES_CACHE.has(word);
}

// ---- Hard Mode Validation ----
function validateHardMode(guess) {
    if (!hardMode || boardStateHistory.length === 0) return null;
    const prev = boardStateHistory[boardStateHistory.length - 1];
    const mustInclude = [];
    for (let i = 0; i < WORD_LENGTH; i++) {
        if (prev.states[i] === 'correct') {
            if (guess[i] !== prev.guess[i]) {
                return `Hard Mode: Position ${i + 1} must be ${prev.guess[i]}`;
            }
        } else if (prev.states[i] === 'present') {
            mustInclude.push(prev.guess[i]);
        }
    }
    for (const ch of mustInclude) {
        if (!guess.includes(ch)) {
            return `Hard Mode: Guess must contain ${ch}`;
        }
    }
    return null;
}

// ---- Key Input Handling ----
async function handleKey(key) {
    if (gameOver || isSubmitting || isRevealing) return;
    if (statsModal.classList.contains('active') || helpModal.classList.contains('active')) return;

    if (key === 'ENTER') {
        if (currentGuess.length === WORD_LENGTH) {
            const hardErr = validateHardMode(currentGuess);
            if (hardErr) {
                showToast(hardErr);
                shakeCurrentRow();
                playSfx('wrong');
                return;
            }
            isSubmitting = true;
            let isValid = false;
            try {
                isValid = await isValidEnglishWord(currentGuess);
            } finally {
                isSubmitting = false;
            }
            if (isValid) {
                submitGuess();
            } else {
                showToast('Not in word list');
                shakeCurrentRow();
                playSfx('wrong');
            }
        } else {
            showToast('Not enough letters');
            shakeCurrentRow();
            playSfx('wrong');
        }
    } else if (key === 'BACKSPACE' || key === 'BACK') {
        if (currentGuess.length > 0) {
            currentGuess = currentGuess.slice(0, -1);
            updateRowUI();
            playSfx('move');
        }
    } else if (/^[A-Z]$/.test(key)) {
        if (currentGuess.length < WORD_LENGTH) {
            currentGuess += key;
            updateRowUI();
            playSfx('move');
        }
    }
}

function updateRowUI() {
    for (let c = 0; c < WORD_LENGTH; c++) {
        const tile = document.getElementById(`tile-${currentAttempt}-${c}`);
        if (!tile) continue;
        if (c < currentGuess.length) {
            tile.textContent = currentGuess[c];
            tile.setAttribute('data-state', 'active');
        } else {
            tile.textContent = '';
            tile.removeAttribute('data-state');
        }
    }
}

// ---- Submit & Process Guess ----
function submitGuess() {
    const guess = currentGuess;
    const guessArr = guess.split('');
    const targetArr = targetWord.split('');
    const letterStates = Array(WORD_LENGTH).fill('absent');

    guessArr.forEach((char, i) => {
        if (char === targetArr[i]) {
            letterStates[i] = 'correct';
            targetArr[i] = null;
        }
    });

    guessArr.forEach((char, i) => {
        if (letterStates[i] !== 'correct' && targetArr.includes(char)) {
            letterStates[i] = 'present';
            targetArr[targetArr.indexOf(char)] = null;
        }
    });

    const rowIndex = currentAttempt;
    boardStateHistory.push({ guess: guess, states: letterStates });
    currentAttempt++;
    currentGuess = '';
    isRevealing = true;

    const motion = isMotionEnabled();
    const stepDelay = motion ? 180 : 0;

    guessArr.forEach((char, i) => {
        setTimeout(() => {
            const tile = document.getElementById(`tile-${rowIndex}-${i}`);
            if (tile) {
                tile.setAttribute('data-state', letterStates[i]);
                if (motion) {
                    tile.classList.add('flip-reveal');
                    setTimeout(() => tile.classList.remove('flip-reveal'), 480);
                }
            }
            applyKeyState(char, letterStates[i]);
            if (motion || i === 0) playSfx('pop');
        }, i * stepDelay);
    });

    setTimeout(() => {
        isRevealing = false;
        if (guess === targetWord) {
            gameOver = true;
            lastWinAttempt = rowIndex + 1;
            if (motion) {
                for (let c = 0; c < WORD_LENGTH; c++) {
                    const tile = document.getElementById(`tile-${rowIndex}-${c}`);
                    if (tile) {
                        setTimeout(() => tile.classList.add('win-bounce'), c * 65);
                    }
                }
                launchConfetti();
            }
            playSfx('win');
            if (gameMode === 'daily') {
                showToast('Genius! Daily Wordle Solved!');
                updateStats(true, rowIndex + 1);
                saveDailyProgress(true);
            } else {
                endlessStreak++;
                endlessStatusEl.textContent = `Solved "${targetWord}"! · Streak ${endlessStreak}`;
                syncStreakHud();
                showToast(`Nice! Solved in ${rowIndex + 1}/6!`);
            }
        } else if (rowIndex === MAX_ATTEMPTS - 1) {
            gameOver = true;
            playSfx('fail');
            showToast(`Game Over! Word was: ${targetWord}`);
            if (gameMode === 'daily') {
                updateStats(false, 0);
                saveDailyProgress(false);
            } else {
                endlessStreak = 0;
                endlessStatusEl.textContent = `Word was ${targetWord} · Streak reset`;
                syncStreakHud();
            }
        } else {
            saveDailyProgress(false);
        }
    }, WORD_LENGTH * stepDelay + 40);
}

// ---- Mode & Hard Mode Controls ----
function setMode(mode) {
    if (gameMode === mode || isRevealing) return;
    gameMode = mode;
    modeDailyBtn.classList.toggle('active', mode === 'daily');
    modeEndlessBtn.classList.toggle('active', mode === 'endless');
    playSfx('click');
    initBoard();
}

function syncHardButton() {
    hardToggleBtn.classList.toggle('active', hardMode);
    hardToggleBtn.setAttribute('aria-pressed', String(hardMode));
    hardLabelEl.textContent = hardMode ? 'Hard: On' : 'Hard: Off';
}

modeDailyBtn.addEventListener('click', () => setMode('daily'));
modeEndlessBtn.addEventListener('click', () => setMode('endless'));
nextWordBtn.addEventListener('click', startNextEndless);

hardToggleBtn.addEventListener('click', () => {
    if (gameMode === 'daily' && !gameOver && boardStateHistory.length > 0 && !hardMode) {
        showToast('Hard Mode can only be enabled at the start of a round');
        playSfx('hit');
        return;
    }
    hardMode = !hardMode;
    syncHardButton();
    playSfx('click');
    showToast(hardMode ? 'Hard Mode enabled' : 'Hard Mode off');
});

// ---- Input Listeners ----
window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toUpperCase();
    if (k === 'ENTER' && gameMode === 'endless' && gameOver && !statsModal.classList.contains('active') && !helpModal.classList.contains('active')) {
        startNextEndless();
        return;
    }
    handleKey(k);
});

document.querySelectorAll('.key').forEach(btn => {
    btn.addEventListener('click', () => handleKey(btn.dataset.key));
});

// ---- Stats Modal & Share ----
loadCachedWordList();
fetchWordList();

const statsModal = document.getElementById('stats-modal');
const guessDistEl = document.getElementById('guess-dist');

function renderStatsModal() {
    const stats = readStats();
    const winPct = stats.played > 0 ? Math.round((stats.wins / stats.played) * 100) : 0;
    document.getElementById('stat-played').textContent = stats.played;
    document.getElementById('stat-win-pct').textContent = winPct;
    document.getElementById('stat-streak').textContent = stats.currentStreak;
    document.getElementById('stat-max-streak').textContent = stats.maxStreak;

    const maxCount = Math.max(1, ...[1, 2, 3, 4, 5, 6].map(n => stats.dist[n] || 0));
    guessDistEl.innerHTML = '';
    for (let n = 1; n <= 6; n++) {
        const count = stats.dist[n] || 0;
        const pct = Math.max(8, Math.round((count / maxCount) * 100));
        const row = document.createElement('div');
        row.className = 'dist-row';
        const lbl = document.createElement('span');
        lbl.className = 'dist-label';
        lbl.textContent = String(n);
        const track = document.createElement('div');
        track.className = 'dist-track';
        const bar = document.createElement('div');
        bar.className = 'dist-bar' + (lastWinAttempt === n ? ' highlight' : '');
        bar.style.width = `${pct}%`;
        bar.textContent = String(count);
        track.appendChild(bar);
        row.appendChild(lbl);
        row.appendChild(track);
        guessDistEl.appendChild(row);
    }
}

document.getElementById('stats-btn').addEventListener('click', () => {
    renderStatsModal();
    statsModal.classList.add('active');
    playSfx('open');
});
document.getElementById('stats-close').addEventListener('click', () => {
    statsModal.classList.remove('active');
    playSfx('close');
});
statsModal.addEventListener('click', e => {
    if (e.target === statsModal) statsModal.classList.remove('active');
});

// ---- Help Modal ----
const helpModal = document.getElementById('help-modal');
document.getElementById('help-btn').addEventListener('click', () => {
    helpModal.classList.add('active');
    playSfx('open');
});
document.getElementById('help-close').addEventListener('click', () => {
    helpModal.classList.remove('active');
    playSfx('close');
});
document.getElementById('help-ok').addEventListener('click', () => {
    helpModal.classList.remove('active');
    playSfx('close');
});
helpModal.addEventListener('click', e => {
    if (e.target === helpModal) helpModal.classList.remove('active');
});

function buildShareGrid() {
    return boardStateHistory
        .map(item => item.states
            .map(s => s === 'correct' ? '\u{1F7E9}' : s === 'present' ? '\u{1F7E8}' : '\u2B1B')
            .join(''))
        .join('\n');
}

async function copyShareResult() {
    if (boardStateHistory.length === 0) {
        showToast('Make a guess first!');
        return;
    }
    const label = gameMode === 'daily' ? `Daily Wordle ${TODAY_DATE_STR}` : 'Wordle Endless';
    const scoreStr = gameOver && !boardStateHistory.some(g => g.guess === targetWord)
        ? `X/${MAX_ATTEMPTS}`
        : `${boardStateHistory.length}/${MAX_ATTEMPTS}`;
    const hardMark = hardMode ? '*' : '';
    const text = `${label} (Chromium Games) ${scoreStr}${hardMark}\n\n${buildShareGrid()}`;
    try {
        await navigator.clipboard.writeText(text);
        showToast('Result copied to clipboard!');
        playSfx('score');
    } catch (e) {
        showToast("Couldn't copy result");
    }
}

document.getElementById('share-btn').addEventListener('click', copyShareResult);
document.getElementById('modal-share-btn').addEventListener('click', copyShareResult);

// ---- Wallpaper & Particle Interactions ----
let particlesActive = true;
try { particlesActive = localStorage.getItem('wordle_wallpaper') !== 'false'; } catch (e) { /* ignore */ }
const btnWallpaper = document.getElementById('btn-wallpaper');
const particles = document.querySelectorAll('.particle');

function syncWallpaperButton() {
    if (!btnWallpaper) return;
    btnWallpaper.classList.toggle('active', particlesActive);
    btnWallpaper.title = particlesActive ? 'Hide floating tiles' : 'Show floating tiles';
    const icon = btnWallpaper.querySelector('i');
    if (icon) icon.className = particlesActive ? 'fa-solid fa-image' : 'fa-regular fa-image';
}
syncWallpaperButton();

if (!particlesActive) {
    particles.forEach(p => p.style.display = 'none');
}

if (btnWallpaper) {
    btnWallpaper.addEventListener('click', () => {
        particlesActive = !particlesActive;
        try { localStorage.setItem('wordle_wallpaper', particlesActive); } catch (e) { /* ignore */ }
        syncWallpaperButton();
        playSfx('click');

        if (!particlesActive) {
            if (!isMotionEnabled()) {
                particles.forEach(p => p.style.display = 'none');
                return;
            }
            particles.forEach(p => {
                const rect = p.getBoundingClientRect();
                p.dataset.origStyle = p.style.cssText;
                p.style.left = rect.left + 'px';
                p.style.top = rect.top + 'px';
                p.style.bottom = 'auto';
                p.classList.add('popping');
                setTimeout(() => {
                    if (!particlesActive) p.style.display = 'none';
                }, 400);
            });
        } else {
            particles.forEach(p => {
                if (p.dataset.origStyle) p.style.cssText = p.dataset.origStyle;
                p.style.display = 'block';
                p.classList.remove('popping');
                p.style.animationName = 'none';
                void p.offsetHeight;
                p.style.animationName = '';
            });
        }
    });
}

document.addEventListener('click', function (e) {
    if (e.target.classList.contains('particle') && particlesActive && isMotionEnabled()) {
        const p = e.target;
        const rect = p.getBoundingClientRect();
        const originalCssText = p.style.cssText;
        p.style.left = rect.left + 'px';
        p.style.top = rect.top + 'px';
        p.style.bottom = 'auto';
        p.classList.add('popping');
        playSfx('pop');
        setTimeout(() => {
            if (particlesActive) {
                p.classList.remove('popping');
                p.style.cssText = originalCssText;
                p.style.animationName = 'none';
                void p.offsetHeight;
                p.style.animationName = '';
            }
        }, 400);
    }
});

initBoard();
