/* ============================================================
   RIDDLER — Daily & Endless word riddle puzzle
   Preserves: riddler_save_${TODAY_DATE_STR}_v7, riddler_wallpaper,
              ../data/riddle_entries_356.json
   Features: Difficulty/Category filter, Streak multiplier,
             Progressive clue reveal, CG.sfx & motion gating
   ============================================================ */
'use strict';

function playSfx(type, opts) {
    if (window.CG && typeof window.CG.sfx === 'function') {
        window.CG.sfx(type, opts);
    }
}

function isMotionEnabled() {
    return !window.CG || typeof window.CG.getTheme !== 'function' || window.CG.getTheme().motion === 'on';
}

const JSON_DATA_PATH = '../data/riddle_entries_356.json';
function getLocalDateStr(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const TODAY_DATE_STR = getLocalDateStr();
const SEED = new Date().getFullYear() * 10000 + (new Date().getMonth() + 1) * 100 + new Date().getDate();
const SAVE_KEY = `riddler_save_${TODAY_DATE_STR}_v7`;
const STATS_KEY = 'riddler_stats';
const MAX_GUESS_LENGTH = 7;
const MIN_GUESS_LENGTH = 5;

const DIFFICULTY_SPEC = {
    casual: { attempts: 6, mult: 1.0, startHints: 1 },
    normal: { attempts: 5, mult: 1.25, startHints: 0 },
    hard: { attempts: 4, mult: 1.6, startHints: 0 }
};

let gameMode = 'daily'; // 'daily' | 'endless'
let difficulty = 'normal';
let categoryFilter = 'all';
let maxAttempts = 5;

let dailyEntry = null;
let targetWord = '';
let targetLength = 7;
let relatedWords = new Set();
let RIDDLE_ENTRIES = [];
let currentAttempt = 0;
let currentGuess = '';
let gameOver = false;
let checkingGuess = false;
let previousGuesses = [];
let revealedHintLevel = 0;
let manualHintsUsed = 0;
let currentEntryCategory = 'General';

// ---- Multiplayer State (declared before boot initializeGame to avoid TDZ) ----
const mpRiddler = {
    mode: '1v1',
    localId: 'local',
    playerIndex: 0,
    playerCount: 2,
    roster: [],
    byId: {},
    coopTurn: 0,
    receivingRemote: false,
    resultShown: false
};

const dictCache = {};

const boardEl = document.getElementById('board');
const riddleTextEl = document.getElementById('riddle-text');
const lengthBadgeEl = document.getElementById('length-badge');
const attemptsInfoEl = document.getElementById('attempts-info');
const relatedHintEl = document.getElementById('related-hint');
const messageEl = document.getElementById('message');
const hudStreakEl = document.getElementById('hud-streak');
const modeDailyBtn = document.getElementById('mode-daily');
const modeEndlessBtn = document.getElementById('mode-endless');
const filterControls = document.getElementById('filter-controls');
const difficultySelect = document.getElementById('difficulty-select');
const categorySelect = document.getElementById('category-select');
const progressiveCluesEl = document.getElementById('progressive-clues');
const hintBtn = document.getElementById('hint-btn');
const nextRiddleBtn = document.getElementById('next-riddle-btn');
const clueModeLabel = document.getElementById('clue-mode-label');
const topicLabelEl = document.getElementById('topic-label');
const scoreLabelEl = document.getElementById('score-label');
const confettiCanvas = document.getElementById('confetti-canvas');

function readStats() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(STATS_KEY) || 'null'); } catch (e) { /* ignore */ }
    if (!s || typeof s !== 'object') {
        s = { played: 0, wins: 0, currentStreak: 0, maxStreak: 0, score: 0, bestScore: 0 };
    }
    return s;
}

function writeStats(s) {
    try { localStorage.setItem(STATS_KEY, JSON.stringify(s)); } catch (e) { /* ignore */ }
}

function getStreakMultiplier(streak) {
    return Math.min(3.0, 1 + streak * 0.25);
}

function syncStreakHud() {
    const s = readStats();
    const mult = getStreakMultiplier(s.currentStreak || 0);
    hudStreakEl.textContent = `${s.currentStreak || 0} · ×${mult.toFixed(1)}`;
    scoreLabelEl.textContent = String(s.score || 0);
}

function classifyEntry(entry) {
    const text = `${entry.word} ${entry.clue} ${(entry.related || []).join(' ')}`.toLowerCase();
    if (/nature|earth|water|plant|animal|weather|sun|star|ocean|tree|flower|wind|light|sound|body|life|cell/.test(text)) {
        return { key: 'nature', label: 'Nature & Science' };
    }
    if (/mind|thought|idea|feel|emotion|know|reason|truth|sense|belief|memory|spirit|mental|dream/.test(text)) {
        return { key: 'mind', label: 'Mind & Ideas' };
    }
    if (/move|act|action|force|make|change|speed|flow|break|travel|carry|reach|begin|create|work/.test(text)) {
        return { key: 'action', label: 'Action & Motion' };
    }
    return { key: 'craft', label: 'Craft & Everyday' };
}

function setMessage(text, type = 'info') {
    messageEl.textContent = text;
    messageEl.className = `message ${type}`;
}

async function isValidDictionaryWord(word) {
    const key = word.toUpperCase();
    if (dictCache[key] !== undefined) return dictCache[key];
    const valid = /^[A-Z]+$/.test(key) && key.length >= MIN_GUESS_LENGTH && key.length <= MAX_GUESS_LENGTH;
    dictCache[key] = valid;
    return valid;
}

async function loadEntries() {
    if (RIDDLE_ENTRIES.length > 0) return;
    try {
        const res = await fetch(JSON_DATA_PATH);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        RIDDLE_ENTRIES = await res.json();
    } catch (err) {
        RIDDLE_ENTRIES = [
            { word: 'WEATHER', clue: 'The state of the atmosphere at a place and time.', related: ['CLIMATE', 'STORMS', 'CLOUDS', 'FREEZE'] },
            { word: 'ESSENCE', clue: 'The inherent nature of a thing or idea.', related: ['CENTER', 'KERNEL', 'EFFECT'] },
            { word: 'HORIZON', clue: 'The line where the earth seems to meet the sky.', related: ['BORDER', 'SKYLINE', 'EXTENT'] },
            { word: 'LANTERN', clue: 'A portable lamp with a protective case.', related: ['BEACON', 'CANDLE', 'TORCH'] }
        ];
    }
}

async function fetchDailyEntry() {
    await loadEntries();
    const startIdx = SEED % RIDDLE_ENTRIES.length;
    for (let i = 0; i < RIDDLE_ENTRIES.length; i++) {
        const idx = (startIdx + i) % RIDDLE_ENTRIES.length;
        const candidate = RIDDLE_ENTRIES[idx];
        if (await isValidDictionaryWord(candidate.word)) return candidate;
    }
    return RIDDLE_ENTRIES[startIdx];
}

function pickEndlessEntry() {
    let pool = RIDDLE_ENTRIES;
    if (categoryFilter !== 'all') {
        const filtered = RIDDLE_ENTRIES.filter(e => classifyEntry(e).key === categoryFilter);
        if (filtered.length > 0) pool = filtered;
    }
    let next = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1 && next.word.toUpperCase() === targetWord) {
        next = pool[(pool.indexOf(next) + 1) % pool.length];
    }
    return next;
}

function initBoard() {
    boardEl.innerHTML = '';
    for (let i = 0; i < maxAttempts; i++) {
        const row = document.createElement('div');
        row.className = 'board-row';
        row.style.gridTemplateColumns = `repeat(${targetLength}, var(--r-tile))`;
        for (let j = 0; j < targetLength; j++) {
            const tile = document.createElement('div');
            tile.className = 'tile empty';
            tile.id = `tile-${i}-${j}`;
            row.appendChild(tile);
        }
        boardEl.appendChild(row);
    }
}

function resetKeyboardUI() {
    document.querySelectorAll('.key').forEach(btn => {
        btn.className = btn.dataset.key === 'ENTER' || btn.dataset.key === 'BACKSPACE'
            ? 'key wide'
            : 'key';
    });
}

function renderProgressiveClues() {
    if (!dailyEntry) return;
    const rel = Array.isArray(dailyEntry.related) ? dailyEntry.related : [];
    const vowels = (targetWord.match(/[AEIOU]/g) || []).length;
    const clueTiers = [
        {
            label: 'Clue 1',
            text: rel[0] ? `Related word: ${rel[0]}` : `Starts with "${targetWord[0]}"`
        },
        {
            label: 'Clue 2',
            text: `${vowels} vowels · Ends with "${targetWord[targetLength - 1]}"`
        },
        {
            label: 'Clue 3',
            text: rel[1] ? `Related word: ${rel[1]}` : `Contains "${targetWord[Math.floor(targetLength / 2)]}"`
        },
        {
            label: 'Clue 4',
            text: `Letter #1 is "${targetWord[0]}" · Letter #${Math.ceil(targetLength / 2)} is "${targetWord[Math.ceil(targetLength / 2) - 1]}"`
        }
    ];

    progressiveCluesEl.innerHTML = '';
    clueTiers.forEach((tier, idx) => {
        const div = document.createElement('div');
        const unlocked = idx < revealedHintLevel || gameOver;
        div.className = 'clue-chip' + (unlocked ? '' : ' locked');
        div.textContent = unlocked ? `${tier.label}: ${tier.text}` : `${tier.label}: Locked (guess or tap Reveal Clue)`;
        progressiveCluesEl.appendChild(div);
    });

    hintBtn.disabled = gameOver || revealedHintLevel >= clueTiers.length;
}

function restoreProgress() {
    let savedData = null;
    try { savedData = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { /* ignore */ }
    if (!savedData) return;

    currentAttempt = savedData.currentAttempt || 0;
    gameOver = Boolean(savedData.gameOver);
    previousGuesses = savedData.previousGuesses || [];
    revealedHintLevel = Math.max(revealedHintLevel, savedData.revealedHintLevel || currentAttempt);

    previousGuesses.forEach((entry, attempt) => {
        const [guess, states] = [entry.guess, entry.states];
        if (!guess || guess.length !== targetLength) return;

        for (let pos = 0; pos < targetLength; pos++) {
            const tile = document.getElementById(`tile-${attempt}-${pos}`);
            if (!tile) continue;
            tile.textContent = guess[pos] || '';
            tile.className = `tile ${states[pos]}`;
            updateKeyboardUI(guess[pos], states[pos]);
        }
    });

    if (gameOver) {
        const solved = previousGuesses.some(entry => entry.guess === targetWord);
        setMessage(solved ? "You already solved today's riddle." : `The answer was ${targetWord}.`, solved ? 'success' : 'error');
    }

    updateDashboard();
    renderProgressiveClues();
}

function saveProgress() {
    if (gameMode !== 'daily' || (window.CGMP && CGMP.isActive())) return;
    try {
        localStorage.setItem(SAVE_KEY, JSON.stringify({
            currentAttempt,
            gameOver,
            previousGuesses,
            revealedHintLevel
        }));
    } catch (e) { /* ignore */ }
}

function updateDashboard(relatedStatus = 'Submit a guess to check connection.') {
    attemptsInfoEl.textContent = `${currentAttempt} / ${maxAttempts}`;
    relatedHintEl.textContent = relatedStatus;
}

function getWordStates(guess) {
    const results = Array(targetLength).fill('absent');
    const targetArray = targetWord.split('');

    guess.split('').forEach((letter, index) => {
        if (letter === targetArray[index]) {
            results[index] = 'correct';
            targetArray[index] = null;
        }
    });

    guess.split('').forEach((letter, index) => {
        if (results[index] === 'correct') return;
        const foundIndex = targetArray.indexOf(letter);
        if (foundIndex !== -1) {
            results[index] = 'present';
            targetArray[foundIndex] = null;
        }
    });

    return results;
}

function updateKeyboardUI(letter, state) {
    const keyBtn = document.querySelector(`.key[data-key="${letter}"]`);
    if (!keyBtn) return;
    const currentState = keyBtn.className;

    if (state === 'correct' || (state === 'present' && !currentState.includes('correct'))) {
        keyBtn.className = `key ${state}`;
    } else if (state === 'absent' && !currentState.includes('correct') && !currentState.includes('present')) {
        keyBtn.className = 'key absent';
    }
}

function shakeBoard() {
    if (!isMotionEnabled()) return;
    boardEl.classList.remove('shake');
    void boardEl.offsetWidth;
    boardEl.classList.add('shake');
}

function launchConfetti() {
    if (!isMotionEnabled() || !confettiCanvas) return;
    const ctx = confettiCanvas.getContext('2d');
    if (!ctx) return;
    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;
    const theme = window.CG ? window.CG.getTheme() : { accent: '#2bb8a3' };
    const colors = [theme.accent, '#2e9e4f', '#eab308', '#38bdf8', '#f472b6'];
    const pieces = Array.from({ length: 65 }, () => ({
        x: Math.random() * confettiCanvas.width,
        y: -20 - Math.random() * 100,
        vx: (Math.random() - 0.5) * 4,
        vy: 3 + Math.random() * 3.5,
        size: 6 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.2,
        color: colors[(Math.random() * colors.length) | 0]
    }));

    let frames = 0;
    function tick() {
        frames++;
        ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
        for (const p of pieces) {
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
        if (frames < 105) requestAnimationFrame(tick);
        else ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    }
    requestAnimationFrame(tick);
}

// ---- Keyboard Input Logic ----
function updateRowUI() {
    for (let c = 0; c < targetLength; c++) {
        const tile = document.getElementById(`tile-${currentAttempt}-${c}`);
        if (!tile) continue;

        if (c < currentGuess.length) {
            tile.textContent = currentGuess[c];
            tile.classList.remove('empty');
            tile.classList.add('active');
        } else {
            tile.textContent = '';
            tile.classList.remove('active');
            tile.classList.add('empty');
        }
    }
}

function handleKey(key) {
    if (gameOver || checkingGuess) return;
    if (helpModal.classList.contains('active') || statsModal.classList.contains('active')) return;
    if (window.CGMP && CGMP.isActive() && !mpRiddlerCanType()) {
        if (key === 'ENTER') {
            const activeP = mpRiddlerGetTurnPlayer();
            setMessage(mpRiddler.mode === 'coop'
                ? `Wait for ${activeP ? activeP.name : 'teammate'}'s guess!`
                : 'Waiting for other players to finish…', 'info');
        }
        return;
    }

    if (key === 'ENTER') {
        handleGuessSubmit();
    } else if (key === 'BACKSPACE' || key === 'BACK') {
        if (currentGuess.length > 0) {
            currentGuess = currentGuess.slice(0, -1);
            updateRowUI();
            playSfx('move');
        }
    } else if (/^[A-Z]$/.test(key)) {
        if (currentGuess.length < targetLength) {
            currentGuess += key;
            updateRowUI();
            playSfx('move');
        }
    }
}

function recordRoundResult(solved) {
    if (window.CGMP && CGMP.isActive()) return 0;
    const s = readStats();
    s.played = (s.played || 0) + 1;
    if (solved) {
        s.wins = (s.wins || 0) + 1;
        s.currentStreak = (s.currentStreak || 0) + 1;
        s.maxStreak = Math.max(s.maxStreak || 0, s.currentStreak);
        const diffSpec = DIFFICULTY_SPEC[difficulty] || DIFFICULTY_SPEC.normal;
        const streakMult = getStreakMultiplier(s.currentStreak - 1);
        const attemptsLeft = Math.max(1, maxAttempts - currentAttempt);
        const hintPenalty = Math.max(0.5, 1 - manualHintsUsed * 0.15);
        const roundPts = Math.round((100 + attemptsLeft * 35) * diffSpec.mult * streakMult * hintPenalty);
        s.score = (s.score || 0) + roundPts;
        s.bestScore = Math.max(s.bestScore || 0, s.score);
        writeStats(s);
        syncStreakHud();
        return roundPts;
    } else {
        s.currentStreak = 0;
        s.score = 0;
        writeStats(s);
        syncStreakHud();
        return 0;
    }
}

async function handleGuessSubmit(isRemoteGuess = false) {
    if (currentGuess.length < MIN_GUESS_LENGTH || currentGuess.length > MAX_GUESS_LENGTH) {
        setMessage(`Guess must be ${MIN_GUESS_LENGTH} to ${MAX_GUESS_LENGTH} letters.`, 'warning');
        shakeBoard();
        playSfx('wrong');
        return;
    }

    if (previousGuesses.some(entry => entry.guess === currentGuess)) {
        setMessage('You already tried that word.', 'warning');
        shakeBoard();
        playSfx('wrong');
        return;
    }

    checkingGuess = true;
    const inDictionary = await isValidDictionaryWord(currentGuess);
    checkingGuess = false;

    if (!inDictionary) {
        setMessage(`"${currentGuess}" is not valid.`, 'warning');
        shakeBoard();
        playSfx('wrong');
        return;
    }

    const isRelated = relatedWords.has(currentGuess);
    const relatedText = isRelated
        ? 'RELATED to the secret answer!'
        : 'Not in related clue list.';

    if (currentGuess.length === targetLength) {
        const states = getWordStates(currentGuess);
        previousGuesses.push({ guess: currentGuess, states });
        const motion = isMotionEnabled();

        for (let pos = 0; pos < targetLength; pos++) {
            const tile = document.getElementById(`tile-${currentAttempt}-${pos}`);
            if (tile) {
                tile.className = `tile ${states[pos]}`;
                if (motion) {
                    tile.classList.add('flip-reveal');
                    setTimeout(() => tile.classList.remove('flip-reveal'), 450);
                }
            }
            updateKeyboardUI(currentGuess[pos], states[pos]);
        }

        if (currentGuess === targetWord) {
            gameOver = true;
            if (window.CGMP && CGMP.isActive()) {
                mpRiddlerAfterFullGuess(currentGuess, states, true, false, isRemoteGuess);
                return;
            }
            const pts = recordRoundResult(true);
            setMessage(`Solved! "${targetWord}" (+${pts} pts)`, 'success');
            playSfx('win');
            launchConfetti();
            updateDashboard(relatedText);
            renderProgressiveClues();
            saveProgress();
            return;
        }

        currentAttempt += 1;
        revealedHintLevel = Math.max(revealedHintLevel, currentAttempt);
        renderProgressiveClues();

        if (currentAttempt >= maxAttempts) {
            gameOver = true;
            if (window.CGMP && CGMP.isActive()) {
                mpRiddlerAfterFullGuess(currentGuess, states, false, true, isRemoteGuess);
                return;
            }
            recordRoundResult(false);
            setMessage(`Out of tries! Answer was ${targetWord}.`, 'error');
            playSfx('fail');
        } else {
            playSfx(isRelated ? 'combo' : 'pop');
            setMessage(`Row checked! ${relatedText}`, 'info');
            if (window.CGMP && CGMP.isActive()) {
                mpRiddlerAfterFullGuess(currentGuess, states, false, false, isRemoteGuess);
            }
        }
    } else {
        playSfx(isRelated ? 'score' : 'pop');
        setMessage(`${currentGuess.length}-letter probe: ${relatedText}`, isRelated ? 'success' : 'info');
    }

    currentGuess = '';
    if (!gameOver) updateRowUI();

    saveProgress();
    updateDashboard(relatedText);
}

// ---- Progressive Hint Button ----
hintBtn.addEventListener('click', () => {
    if (gameOver) return;
    revealedHintLevel++;
    manualHintsUsed++;
    renderProgressiveClues();
    playSfx('pop');
    setMessage('Progressive clue unlocked!', 'info');
    if (window.CGMP && CGMP.isActive() && mpRiddler.mode === 'coop') {
        CGMP.send('coop_hint', { level: revealedHintLevel });
    }
    saveProgress();
});

// ---- Mode / Difficulty / Category Controls ----
function applyEntry(entry) {
    dailyEntry = entry;
    targetWord = entry.word.toUpperCase();
    targetLength = targetWord.length;
    relatedWords = new Set((entry.related || []).map(w => w.toUpperCase()));
    const cat = classifyEntry(entry);
    currentEntryCategory = cat.label;

    currentAttempt = 0;
    currentGuess = '';
    gameOver = false;
    previousGuesses = [];
    manualHintsUsed = 0;

    const spec = gameMode === 'daily' ? DIFFICULTY_SPEC.normal : (DIFFICULTY_SPEC[difficulty] || DIFFICULTY_SPEC.normal);
    maxAttempts = spec.attempts;
    revealedHintLevel = spec.startHints;

    riddleTextEl.textContent = entry.clue;
    lengthBadgeEl.textContent = `${targetLength} letters`;
    topicLabelEl.textContent = currentEntryCategory;
    clueModeLabel.textContent = gameMode === 'daily' ? "Today's Clue" : 'Endless Riddle';

    initBoard();
    resetKeyboardUI();
    updateDashboard();
    renderProgressiveClues();
}

async function initializeGame() {
    setMessage('Loading riddle...');
    await loadEntries();

    if (gameMode === 'daily') {
        filterControls.classList.remove('visible');
        nextRiddleBtn.style.display = 'none';
        const entry = await fetchDailyEntry();
        applyEntry(entry);
        restoreProgress();
        if (!gameOver && previousGuesses.length === 0) {
            setMessage('Type a 7-letter guess, or probe 5–6 letter related words.', 'info');
        } else if (!gameOver) {
            setMessage('Continue solving today\'s riddle.', 'info');
        }
    } else {
        filterControls.classList.add('visible');
        nextRiddleBtn.style.display = 'inline-flex';
        const entry = pickEndlessEntry();
        applyEntry(entry);
        setMessage('Endless mode: solve to build your Streak Multiplier!', 'info');
    }
    syncStreakHud();
}

function switchMode(mode) {
    if (gameMode === mode) return;
    gameMode = mode;
    modeDailyBtn.classList.toggle('active', mode === 'daily');
    modeEndlessBtn.classList.toggle('active', mode === 'endless');
    playSfx('click');
    initializeGame();
}

modeDailyBtn.addEventListener('click', () => switchMode('daily'));
modeEndlessBtn.addEventListener('click', () => switchMode('endless'));

nextRiddleBtn.addEventListener('click', () => {
    playSfx('click');
    initializeGame();
});

difficultySelect.addEventListener('change', () => {
    difficulty = difficultySelect.value;
    playSfx('click');
    if (gameMode === 'endless') initializeGame();
});

categorySelect.addEventListener('change', () => {
    categoryFilter = categorySelect.value;
    playSfx('click');
    if (gameMode === 'endless') initializeGame();
});

// ---- Input Listeners ----
window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return;
    const k = e.key.toUpperCase();
    if (k === 'ENTER' && gameMode === 'endless' && gameOver && !(window.CGMP && CGMP.isActive()) && !helpModal.classList.contains('active') && !statsModal.classList.contains('active')) {
        initializeGame();
        return;
    }
    handleKey(k);
});

document.querySelectorAll('.key').forEach(btn => {
    btn.addEventListener('click', () => handleKey(btn.dataset.key));
});

// ---- Stats & Share Modals ----
const statsModal = document.getElementById('stats-modal');
const helpModal = document.getElementById('help-modal');

function renderStatsModal() {
    const s = readStats();
    const pct = s.played > 0 ? Math.round((s.wins / s.played) * 100) : 0;
    document.getElementById('stat-played').textContent = String(s.played || 0);
    document.getElementById('stat-win-pct').textContent = `${pct}%`;
    document.getElementById('stat-streak').textContent = String(s.currentStreak || 0);
    document.getElementById('stat-best-score').textContent = String(s.bestScore || 0);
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

async function copyShareResult() {
    if (previousGuesses.length === 0) {
        setMessage('Make a full guess before sharing!', 'warning');
        return;
    }
    const grid = previousGuesses
        .map(g => g.states.map(st => st === 'correct' ? '\u{1F7E9}' : st === 'present' ? '\u{1F7E8}' : '\u2B1B').join(''))
        .join('\n');
    const solved = previousGuesses.some(g => g.guess === targetWord);
    const label = gameMode === 'daily' ? `Riddler ${TODAY_DATE_STR}` : 'Riddler Endless';
    const text = window.location.href.split(/[?#]/)[0];
    try {
        await navigator.clipboard.writeText(text);
        setMessage('Link copied to clipboard!', 'success');
        playSfx('score');
    } catch (e) {
        setMessage("Couldn't copy link", 'warning');
    }
}

document.getElementById('share-btn').addEventListener('click', copyShareResult);
document.getElementById('modal-share-btn').addEventListener('click', copyShareResult);

// ---- Wallpaper & Particle Interactions ----
let particlesActive = true;
try { particlesActive = localStorage.getItem('riddler_wallpaper') !== 'false'; } catch (e) { /* ignore */ }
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
        try { localStorage.setItem('riddler_wallpaper', particlesActive); } catch (e) { /* ignore */ }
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

initializeGame();

// ---- Multiplayer Adapter (2–4P Riddle Race + 2–4P Co-op Shared Board) ----
function mpRiddlerGetRoster(ctx) {
    if (ctx && Array.isArray(ctx.players) && ctx.players.length) {
        return ctx.players.map((p, i) => ({
            id: p.id || (p.isHost ? 'host' : `p-${i}`),
            name: p.name || `Player ${i + 1}`,
            index: typeof p.index === 'number' ? p.index : i
        }));
    }
    const pl = window.CGMP && typeof CGMP.getPlayers === 'function' ? CGMP.getPlayers() : null;
    if (pl && Array.isArray(pl.all) && pl.all.length) {
        return pl.all.map((p, i) => ({
            id: p.id || (p.isHost ? 'host' : `p-${i}`),
            name: p.name || `Player ${i + 1}`,
            index: typeof p.index === 'number' ? p.index : i
        }));
    }
    const out = [];
    if (pl && pl.local) out.push({ id: (ctx && ctx.localId) || 'local', name: pl.local.name || 'You', index: (ctx && typeof ctx.playerIndex === 'number') ? ctx.playerIndex : 0 });
    if (pl && pl.peer) out.push({ id: 'peer', name: pl.peer.name || 'Rival', index: (ctx && ctx.isHost) ? 1 : 0 });
    return out.sort((a, b) => a.index - b.index);
}

function mpRiddlerEnsurePlayer(id, name) {
    if (!mpRiddler.byId[id]) {
        mpRiddler.byId[id] = { id, name: name || 'Player', done: false, solved: false, attempts: 0, rows: [], left: false };
    } else if (name) {
        mpRiddler.byId[id].name = name;
    }
    return mpRiddler.byId[id];
}

function mpRiddlerGetTurnPlayer() {
    if (!mpRiddler.roster.length) return null;
    const idx = mpRiddler.coopTurn % Math.max(1, mpRiddler.playerCount);
    return mpRiddler.roster.find(p => p.index === idx) || mpRiddler.roster[idx % mpRiddler.roster.length];
}

function mpRiddlerCanType() {
    if (!window.CGMP || !CGMP.isActive()) return true;
    if (mpRiddler.resultShown) return false;
    const me = mpRiddler.byId[mpRiddler.localId];
    if (mpRiddler.mode === '1v1') return !me || !me.done;
    return mpRiddler.playerIndex === (mpRiddler.coopTurn % Math.max(1, mpRiddler.playerCount));
}

function mpRiddlerSortedRace() {
    return mpRiddler.roster
        .map(p => mpRiddlerEnsurePlayer(p.id, p.name))
        .sort((a, b) => {
            if (a.left !== b.left) return a.left ? 1 : -1;
            if (a.solved !== b.solved) return a.solved ? -1 : 1;
            if (a.solved && b.solved && a.attempts !== b.attempts) return a.attempts - b.attempts;
            if (a.done !== b.done) return a.done ? 1 : -1;
            return b.rows.length - a.rows.length;
        });
}

function mpRiddlerRefreshHud() {
    if (!window.CGMP || !CGMP.isActive()) return;
    const me = mpRiddlerEnsurePlayer(mpRiddler.localId);
    if (mpRiddler.mode === '1v1') {
        if (mpRiddler.playerCount <= 2) {
            const rivalMeta = mpRiddler.roster.find(p => p.id !== mpRiddler.localId);
            const rival = rivalMeta ? mpRiddlerEnsurePlayer(rivalMeta.id, rivalMeta.name) : null;
            const mini = rival && rival.rows.length
                ? '<div class="cgmp-mini-rows">' + rival.rows.map(r => '<div class="cgmp-mini-row">' + (Array.isArray(r) ? r : []).map(c => {
                    const safe = c === 'g' || c === 'y' || c === 'x' ? c : 'x';
                    return `<span class="cgmp-mini-cell ${safe}"></span>`;
                }).join('') + '</div>').join('') + '</div>'
                : '';
            CGMP.setHud({
                localLabel: me.name,
                localValue: me.done ? (me.solved ? `${me.attempts}/${maxAttempts} ✓` : `X/${maxAttempts}`) : `${previousGuesses.length}/${maxAttempts}`,
                peerLabel: rival ? rival.name : 'Rival',
                peerValue: rival ? (rival.done ? (rival.solved ? `${rival.attempts}/${maxAttempts} ✓` : `X/${maxAttempts}`) : `${rival.rows.length}/${maxAttempts}`) : `0/${maxAttempts}`,
                status: me.done && rival && !rival.done && !rival.left ? `Waiting for ${rival.name}…` : 'Riddle Race',
                extraHtml: mini
            });
        } else if (typeof CGMP.setStandings === 'function') {
            const entries = mpRiddlerSortedRace();
            const rows = entries.map(p => {
                const count = p.id === mpRiddler.localId ? previousGuesses.length : p.rows.length;
                return {
                    id: p.id,
                    name: p.name,
                    value: p.left ? 'Left' : (p.done ? (p.solved ? `${p.attempts}/${maxAttempts} ✓` : `X/${maxAttempts}`) : `${count}/${maxAttempts}`),
                    active: p.id === mpRiddler.localId && !p.done,
                    dead: p.left || (p.done && !p.solved)
                };
            });
            const pending = entries.filter(p => !p.left && !p.done).length;
            CGMP.setStandings(rows, me.done && pending > 0 ? `Waiting for ${pending} player(s)…` : `Riddle Race · ${mpRiddler.playerCount}P`);
        }
    } else {
        const myTurn = mpRiddlerCanType();
        const activeP = mpRiddlerGetTurnPlayer();
        const activeName = activeP ? activeP.name : 'Partner';
        if (mpRiddler.playerCount > 2 && typeof CGMP.setStandings === 'function') {
            const rows = mpRiddler.roster.map(p => ({
                id: p.id,
                name: p.name,
                value: activeP && p.id === activeP.id ? 'GUESSING' : 'Wait',
                active: Boolean(activeP && p.id === activeP.id)
            }));
            CGMP.setStandings(rows, `${myTurn ? 'Your turn!' : activeName + "'s turn"} · ${previousGuesses.length}/${maxAttempts}`);
        } else {
            CGMP.setHud({
                localLabel: 'Guesses',
                localValue: `${previousGuesses.length}/${maxAttempts}`,
                peerLabel: 'Turn',
                peerValue: myTurn ? 'Yours' : activeName,
                status: myTurn ? 'Your turn to guess!' : `Waiting for ${activeName}…`,
                turn: myTurn ? 'local' : 'peer'
            });
        }
    }
}

function mpRiddlerCheckEnd() {
    if (mpRiddler.mode !== '1v1' || mpRiddler.resultShown) return;
    const active = mpRiddler.roster.map(p => mpRiddlerEnsurePlayer(p.id, p.name)).filter(p => !p.left);
    if (!active.length || active.some(p => !p.done)) return;
    mpRiddler.resultShown = true;

    const ranked = mpRiddlerSortedRace();
    const solvers = active.filter(p => p.solved);
    let outcome = 'draw';
    let title = active.length === 2 ? 'Both Stumped!' : 'Everyone Stumped!';
    if (solvers.length > 0) {
        const best = Math.min(...solvers.map(p => p.attempts));
        const winners = solvers.filter(p => p.attempts === best);
        const iWon = winners.some(p => p.id === mpRiddler.localId);
        if (iWon && winners.length === 1) { outcome = 'win'; title = 'You Solved It Best!'; }
        else if (iWon) { outcome = 'draw'; title = `Tied for 1st (${best}/${maxAttempts})!`; }
        else { outcome = 'loss'; title = winners.length === 1 ? `${winners[0].name} Won!` : `${winners.map(w => w.name).join(' & ')} Tied!`; }
    }
    CGMP.showResult({
        outcome,
        title,
        subtitle: `Answer was ${targetWord}`,
        stats: ranked.map(p => ({
            label: p.name + (p.id === mpRiddler.localId ? ' (You)' : ''),
            value: p.left ? 'Left' : (p.solved ? `${p.attempts}/${maxAttempts} ✓` : `X/${maxAttempts}`)
        }))
    });
}

function mpRiddlerAfterFullGuess(guess, states, solved, failed, isRemoteGuess = false) {
    const codes = states.map(s => s === 'correct' ? 'g' : s === 'present' ? 'y' : 'x');
    const attemptsUsed = previousGuesses.length;
    if (mpRiddler.mode === '1v1') {
        const me = mpRiddlerEnsurePlayer(mpRiddler.localId);
        me.rows.push(codes);
        CGMP.send('row', { codes, solved, failed, attempts: attemptsUsed });
        if (solved || failed) {
            me.done = true;
            me.solved = solved;
            me.attempts = attemptsUsed;
            if (solved) { playSfx('win'); launchConfetti(); setMessage(`Solved "${targetWord}"!`, 'success'); }
            else { playSfx('fail'); setMessage(`Answer was ${targetWord}.`, 'error'); }
            mpRiddlerRefreshHud();
            mpRiddlerCheckEnd();
        } else {
            mpRiddlerRefreshHud();
        }
    } else {
        if (!isRemoteGuess && !mpRiddler.receivingRemote) CGMP.send('coop_guess', { guess });
        mpRiddler.coopTurn++;
        if (solved) {
            mpRiddler.resultShown = true;
            playSfx('win'); launchConfetti();
            CGMP.showResult({ outcome: 'coop-win', title: 'Riddle Cracked!', subtitle: `Answer was ${targetWord}`, stats: [{ label: 'Team Tries', value: `${attemptsUsed}/${maxAttempts}` }] });
        } else if (failed) {
            mpRiddler.resultShown = true;
            playSfx('fail');
            CGMP.showResult({ outcome: 'coop-loss', title: 'Out of Tries!', subtitle: `Answer was ${targetWord}`, stats: [{ label: 'Tries', value: `${maxAttempts}/${maxAttempts}` }] });
        } else {
            mpRiddlerRefreshHud();
        }
    }
}

if (window.CGMP) {
    CGMP.register({
        id: 'riddler',
        name: 'Riddler',
        href: 'wordGames/riddler.html',
        maxPlayers: 4,
        modes: [
            { id: '1v1', label: '2–4P Riddle Race', desc: 'Same riddle — solve in fewer attempts with live standings' },
            { id: 'coop', label: '2–4P Co-op Board', desc: 'Rotate guesses & share progressive clues together' }
        ],
        options: [
            { id: 'diff', label: 'Attempts', choices: [
                { value: 'casual', label: '6 Tries' },
                { value: 'normal', label: '5 Tries' },
                { value: 'hard', label: '4 Tries' }
            ], default: 'normal' }
        ],
        isAssetsReady: () => Array.isArray(RIDDLE_ENTRIES) && RIDDLE_ENTRIES.length > 0,
        onStart(ctx) {
            gameMode = 'endless';
            difficulty = ctx.options.diff || 'normal';
            modeDailyBtn.classList.remove('active');
            modeEndlessBtn.classList.add('active');
            filterControls.classList.remove('visible');
            nextRiddleBtn.style.display = 'none';

            mpRiddler.mode = ctx.mode;
            mpRiddler.roster = mpRiddlerGetRoster(ctx);
            mpRiddler.localId = ctx.localId || (ctx.isHost ? 'host' : 'local');
            mpRiddler.playerIndex = typeof ctx.playerIndex === 'number' ? ctx.playerIndex : (ctx.isHost ? 0 : 1);
            mpRiddler.playerCount = ctx.playerCount || mpRiddler.roster.length || 2;
            mpRiddler.byId = {};
            mpRiddler.roster.forEach(p => mpRiddlerEnsurePlayer(p.id, p.name));
            mpRiddlerEnsurePlayer(mpRiddler.localId, ctx.localPlayer ? ctx.localPlayer.name : 'You');
            mpRiddler.coopTurn = 0;
            mpRiddler.receivingRemote = false;
            mpRiddler.resultShown = false;

            const entry = ctx.rng.pick(RIDDLE_ENTRIES);
            applyEntry(entry);
            clueModeLabel.textContent = ctx.mode === 'coop' ? `${mpRiddler.playerCount}P Co-op Riddle` : `${mpRiddler.playerCount}P Riddle Race`;
            const firstP = mpRiddlerGetTurnPlayer();
            setMessage(ctx.mode === 'coop'
                ? (mpRiddlerCanType() ? 'Co-op started — you guess first!' : `Co-op started — ${firstP ? firstP.name : 'Host'} guesses first!`)
                : 'Solve the riddle in fewer tries than everyone else!', 'info');
            mpRiddlerRefreshHud();
        },
        onMessage(type, payload, ctx, fromPeerId) {
            if (type === 'row' && payload) {
                const sid = fromPeerId || 'peer';
                const p = mpRiddlerEnsurePlayer(sid);
                if (Array.isArray(payload.codes)) p.rows.push(payload.codes);
                if (payload.solved || payload.failed) {
                    p.done = true;
                    p.solved = Boolean(payload.solved);
                    p.attempts = payload.attempts || p.rows.length;
                }
                mpRiddlerRefreshHud();
                mpRiddlerCheckEnd();
            } else if (type === 'coop_guess' && payload && payload.guess && !gameOver) {
                currentGuess = String(payload.guess).toUpperCase();
                updateRowUI();
                handleGuessSubmit(true);
            } else if (type === 'coop_hint' && payload && !gameOver) {
                revealedHintLevel = Math.max(revealedHintLevel, payload.level || revealedHintLevel + 1);
                renderProgressiveClues();
            }
        },
        onPeerLeave(ctx) {
            const nextRoster = mpRiddlerGetRoster(ctx);
            const stillHere = new Set(nextRoster.map(p => p.id));
            Object.keys(mpRiddler.byId).forEach(id => {
                if (!stillHere.has(id)) {
                    mpRiddler.byId[id].left = true;
                    mpRiddler.byId[id].done = true;
                }
            });
            mpRiddler.roster = nextRoster;
            mpRiddler.playerCount = (ctx && ctx.playerCount) || nextRoster.length || 1;
            if (ctx && typeof ctx.playerIndex === 'number') mpRiddler.playerIndex = ctx.playerIndex;
            mpRiddlerRefreshHud();
            mpRiddlerCheckEnd();
        },
        onExit() {
            gameMode = 'daily';
            modeDailyBtn.classList.add('active');
            modeEndlessBtn.classList.remove('active');
            initializeGame();
        }
    });
}
