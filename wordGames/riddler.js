/* ============================================================
   RIDDLER — Daily & Endless word riddle puzzle
   Preserves: riddler_save_${TODAY_DATE_STR}_v7, riddler_wallpaper,
              ../data/riddle_entries_356.json
   Features: Difficulty/Category filter, Streak multiplier,
             Progressive clue reveal, CG.sfx & motion gating
   ============================================================ */
'use strict';

function i18nT(key, fallback, params) {
    if (window.CGI18n && typeof window.CGI18n.t === 'function') {
        return window.CGI18n.t(key, fallback, params);
    }
    if (!params) return fallback;
    return String(fallback).replace(/\{([a-zA-Z0-9_.-]+)\}/g, (m, k) => (params[k] !== undefined ? String(params[k]) : m));
}

function formatLettersCount(n) {
    if (window.CGI18n && typeof window.CGI18n.plural === 'function') {
        return window.CGI18n.plural(n, {
            one: '{n} slovo',
            few: '{n} slova',
            other: '{n} slova',
            enOne: '{n} letter',
            enOther: '{n} letters'
        });
    }
    return n === 1 ? '1 letter' : `${n} letters`;
}

function formatVowelsCount(n) {
    if (window.CGI18n && typeof window.CGI18n.plural === 'function') {
        return window.CGI18n.plural(n, {
            one: '{n} samoglasnik',
            few: '{n} samoglasnika',
            other: '{n} samoglasnika',
            enOne: '{n} vowel',
            enOther: '{n} vowels'
        });
    }
    return n === 1 ? '1 vowel' : `${n} vowels`;
}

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
let currentEntryCategoryKey = 'general';
let currentEntryCategory = 'General';
let lastRelatedState = 'prompt'; // 'prompt' | 'yes' | 'no'
let lastMessageSpec = null;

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

function getCategoryLabel(catKey) {
    if (catKey === 'nature') return i18nT('rd.catNature', 'Nature & Science');
    if (catKey === 'mind') return i18nT('rd.catMind', 'Mind & Ideas');
    if (catKey === 'action') return i18nT('rd.catAction', 'Action & Motion');
    if (catKey === 'craft') return i18nT('rd.catCraft', 'Craft & Everyday');
    return i18nT('rd.catGeneral', 'General');
}

function getRelatedStatusText(state) {
    if (state === 'yes') return i18nT('rd.relatedYes', 'RELATED to the secret answer!');
    if (state === 'no') return i18nT('rd.relatedNo', 'Not in related clue list.');
    return i18nT('rd.relatedPrompt', 'Submit a guess to check connection.');
}

function classifyEntry(entry) {
    const text = `${entry.word} ${entry.clue} ${(entry.related || []).join(' ')}`.toLowerCase();
    if (/nature|earth|water|plant|animal|weather|sun|star|ocean|tree|flower|wind|light|sound|body|life|cell/.test(text)) {
        return { key: 'nature', label: getCategoryLabel('nature') };
    }
    if (/mind|thought|idea|feel|emotion|know|reason|truth|sense|belief|memory|spirit|mental|dream/.test(text)) {
        return { key: 'mind', label: getCategoryLabel('mind') };
    }
    if (/move|act|action|force|make|change|speed|flow|break|travel|carry|reach|begin|create|work/.test(text)) {
        return { key: 'action', label: getCategoryLabel('action') };
    }
    return { key: 'craft', label: getCategoryLabel('craft') };
}

function setMessage(text, type = 'info') {
    lastMessageSpec = null;
    messageEl.textContent = text;
    messageEl.className = `message ${type}`;
}

function setMessageI18n(key, fallback, params, type = 'info') {
    lastMessageSpec = { key, fallback, params, type };
    messageEl.textContent = i18nT(key, fallback, params);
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
    const midPos = Math.ceil(targetLength / 2);
    const clueTiers = [
        {
            label: i18nT('rd.clueLabel', 'Clue {n}', { n: 1 }),
            text: rel[0]
                ? i18nT('rd.clueRelated', 'Related word: {word}', { word: rel[0] })
                : i18nT('rd.clueStartsWith', 'Starts with "{letter}"', { letter: targetWord[0] })
        },
        {
            label: i18nT('rd.clueLabel', 'Clue {n}', { n: 2 }),
            text: i18nT('rd.clueVowelsEnd', '{vowels} · Ends with "{letter}"', {
                vowels: formatVowelsCount(vowels),
                letter: targetWord[targetLength - 1]
            })
        },
        {
            label: i18nT('rd.clueLabel', 'Clue {n}', { n: 3 }),
            text: rel[1]
                ? i18nT('rd.clueRelated', 'Related word: {word}', { word: rel[1] })
                : i18nT('rd.clueContains', 'Contains "{letter}"', { letter: targetWord[Math.floor(targetLength / 2)] })
        },
        {
            label: i18nT('rd.clueLabel', 'Clue {n}', { n: 4 }),
            text: i18nT('rd.cluePositions', 'Letter #1 is "{first}" · Letter #{midPos} is "{mid}"', {
                first: targetWord[0],
                midPos,
                mid: targetWord[midPos - 1]
            })
        }
    ];

    progressiveCluesEl.innerHTML = '';
    clueTiers.forEach((tier, idx) => {
        const div = document.createElement('div');
        const unlocked = idx < revealedHintLevel || gameOver;
        div.className = 'clue-chip' + (unlocked ? '' : ' locked');
        div.textContent = unlocked
            ? `${tier.label}: ${tier.text}`
            : i18nT('rd.clueLocked', '{label}: Locked (guess or tap Reveal Clue)', { label: tier.label });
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
        if (solved) {
            setMessageI18n('rd.alreadySolved', "You already solved today's riddle.", null, 'success');
        } else {
            setMessageI18n('rd.answerWas', 'The answer was {word}.', { word: targetWord }, 'error');
        }
    }

    updateDashboard('prompt');
    renderProgressiveClues();
}

function saveProgress() {
    if (gameMode !== 'daily') return;
    try {
        localStorage.setItem(SAVE_KEY, JSON.stringify({
            currentAttempt,
            gameOver,
            previousGuesses,
            revealedHintLevel
        }));
    } catch (e) { /* ignore */ }
}

function updateDashboard(relatedState = 'prompt') {
    lastRelatedState = relatedState;
    attemptsInfoEl.textContent = `${currentAttempt} / ${maxAttempts}`;
    relatedHintEl.textContent = getRelatedStatusText(relatedState);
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

async function handleGuessSubmit() {
    if (currentGuess.length < MIN_GUESS_LENGTH || currentGuess.length > MAX_GUESS_LENGTH) {
        setMessageI18n('rd.guessLenWarn', 'Guess must be {min} to {max} letters.', {
            min: MIN_GUESS_LENGTH,
            max: MAX_GUESS_LENGTH
        }, 'warning');
        shakeBoard();
        playSfx('wrong');
        return;
    }

    if (previousGuesses.some(entry => entry.guess === currentGuess)) {
        setMessageI18n('rd.alreadyTried', 'You already tried that word.', null, 'warning');
        shakeBoard();
        playSfx('wrong');
        return;
    }

    checkingGuess = true;
    const inDictionary = await isValidDictionaryWord(currentGuess);
    checkingGuess = false;

    if (!inDictionary) {
        setMessageI18n('rd.invalidWord', '"{word}" is not valid.', { word: currentGuess }, 'warning');
        shakeBoard();
        playSfx('wrong');
        return;
    }

    const isRelated = relatedWords.has(currentGuess);
    const relState = isRelated ? 'yes' : 'no';
    const relatedText = getRelatedStatusText(relState);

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
            const pts = recordRoundResult(true);
            setMessageI18n('rd.solvedMsg', 'Solved! "{word}" (+{pts} pts)', { word: targetWord, pts }, 'success');
            playSfx('win');
            launchConfetti();
            updateDashboard(relState);
            renderProgressiveClues();
            saveProgress();
            return;
        }

        currentAttempt += 1;
        revealedHintLevel = Math.max(revealedHintLevel, currentAttempt);
        renderProgressiveClues();

        if (currentAttempt >= maxAttempts) {
            gameOver = true;
            recordRoundResult(false);
            setMessageI18n('rd.outOfTries', 'Out of tries! Answer was {word}.', { word: targetWord }, 'error');
            playSfx('fail');
        } else {
            playSfx(isRelated ? 'combo' : 'pop');
            setMessageI18n('rd.rowChecked', 'Row checked! {related}', { related: relatedText }, 'info');
        }
    } else {
        playSfx(isRelated ? 'score' : 'pop');
        setMessageI18n('rd.probeMsg', '{len}-letter probe: {related}', {
            len: currentGuess.length,
            related: relatedText
        }, isRelated ? 'success' : 'info');
    }

    currentGuess = '';
    if (!gameOver) updateRowUI();

    saveProgress();
    updateDashboard(relState);
}

// ---- Progressive Hint Button ----
hintBtn.addEventListener('click', () => {
    if (gameOver) return;
    revealedHintLevel++;
    manualHintsUsed++;
    renderProgressiveClues();
    playSfx('pop');
    setMessageI18n('rd.clueUnlocked', 'Progressive clue unlocked!', null, 'info');
    saveProgress();
});

// ---- Mode / Difficulty / Category Controls ----
function applyEntry(entry) {
    dailyEntry = entry;
    targetWord = entry.word.toUpperCase();
    targetLength = targetWord.length;
    relatedWords = new Set((entry.related || []).map(w => w.toUpperCase()));
    const cat = classifyEntry(entry);
    currentEntryCategoryKey = cat.key;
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
    lengthBadgeEl.textContent = formatLettersCount(targetLength);
    topicLabelEl.textContent = getCategoryLabel(currentEntryCategoryKey);
    clueModeLabel.textContent = gameMode === 'daily'
        ? i18nT('rd.todaysClue', "Today's Clue")
        : i18nT('rd.endlessRiddle', 'Endless Riddle');

    initBoard();
    resetKeyboardUI();
    updateDashboard('prompt');
    renderProgressiveClues();
}

async function initializeGame() {
    setMessageI18n('rd.loading', 'Loading riddle...', null, 'info');
    await loadEntries();

    if (gameMode === 'daily') {
        filterControls.classList.remove('visible');
        nextRiddleBtn.style.display = 'none';
        const entry = await fetchDailyEntry();
        applyEntry(entry);
        restoreProgress();
        if (!gameOver && previousGuesses.length === 0) {
            setMessageI18n('rd.dailyIntro', 'Type a 7-letter guess, or probe 5–6 letter related words.', null, 'info');
        } else if (!gameOver) {
            setMessageI18n('rd.dailyContinue', "Continue solving today's riddle.", null, 'info');
        }
    } else {
        filterControls.classList.add('visible');
        nextRiddleBtn.style.display = 'inline-flex';
        const entry = pickEndlessEntry();
        applyEntry(entry);
        setMessageI18n('rd.endlessIntro', 'Endless mode: solve to build your Streak Multiplier!', null, 'info');
    }
    syncStreakHud();
}

function switchMode(mode) {
    if (gameMode === mode) return;
    gameMode = mode;
    modeDailyBtn.classList.toggle('active', mode === 'daily');
    modeEndlessBtn.classList.toggle('active', mode === 'endless');
    playSfx('click');
    if (window.CGI18n) {
    if (typeof window.CGI18n.renderEnContentBadge === 'function') {
        window.CGI18n.renderEnContentBadge({
            target: '#en-badge-slot',
            key: 'rd.enBadge',
            text: 'Zagonetke na engleskom · UI na bosanskom'
        });
    }
    if (typeof window.CGI18n.onLangChange === 'function') {
        window.CGI18n.onLangChange(() => {
            syncWallpaperButton();
            lengthBadgeEl.textContent = formatLettersCount(targetLength);
            currentEntryCategory = getCategoryLabel(currentEntryCategoryKey);
            topicLabelEl.textContent = currentEntryCategory;
            clueModeLabel.textContent = gameMode === 'daily'
                ? i18nT('rd.todaysClue', "Today's Clue")
                : i18nT('rd.endlessRiddle', 'Endless Riddle');
            updateDashboard(lastRelatedState);
            renderProgressiveClues();
            if (lastMessageSpec) {
                if (lastMessageSpec.key === 'rd.rowChecked' || lastMessageSpec.key === 'rd.probeMsg') {
                    lastMessageSpec.params = Object.assign({}, lastMessageSpec.params, {
                        related: getRelatedStatusText(lastRelatedState)
                    });
                }
                messageEl.textContent = i18nT(lastMessageSpec.key, lastMessageSpec.fallback, lastMessageSpec.params);
            }
        });
    }
}

initializeGame();
}

modeDailyBtn.addEventListener('click', () => switchMode('daily'));
modeEndlessBtn.addEventListener('click', () => switchMode('endless'));

nextRiddleBtn.addEventListener('click', () => {
    playSfx('click');
    if (window.CGI18n) {
    if (typeof window.CGI18n.renderEnContentBadge === 'function') {
        window.CGI18n.renderEnContentBadge({
            target: '#en-badge-slot',
            key: 'rd.enBadge',
            text: 'Zagonetke na engleskom · UI na bosanskom'
        });
    }
    if (typeof window.CGI18n.onLangChange === 'function') {
        window.CGI18n.onLangChange(() => {
            syncWallpaperButton();
            lengthBadgeEl.textContent = formatLettersCount(targetLength);
            currentEntryCategory = getCategoryLabel(currentEntryCategoryKey);
            topicLabelEl.textContent = currentEntryCategory;
            clueModeLabel.textContent = gameMode === 'daily'
                ? i18nT('rd.todaysClue', "Today's Clue")
                : i18nT('rd.endlessRiddle', 'Endless Riddle');
            updateDashboard(lastRelatedState);
            renderProgressiveClues();
            if (lastMessageSpec) {
                if (lastMessageSpec.key === 'rd.rowChecked' || lastMessageSpec.key === 'rd.probeMsg') {
                    lastMessageSpec.params = Object.assign({}, lastMessageSpec.params, {
                        related: getRelatedStatusText(lastRelatedState)
                    });
                }
                messageEl.textContent = i18nT(lastMessageSpec.key, lastMessageSpec.fallback, lastMessageSpec.params);
            }
        });
    }
}

initializeGame();
});

difficultySelect.addEventListener('change', () => {
    difficulty = difficultySelect.value;
    playSfx('click');
    if (gameMode === 'endless') if (window.CGI18n) {
    if (typeof window.CGI18n.renderEnContentBadge === 'function') {
        window.CGI18n.renderEnContentBadge({
            target: '#en-badge-slot',
            key: 'rd.enBadge',
            text: 'Zagonetke na engleskom · UI na bosanskom'
        });
    }
    if (typeof window.CGI18n.onLangChange === 'function') {
        window.CGI18n.onLangChange(() => {
            syncWallpaperButton();
            lengthBadgeEl.textContent = formatLettersCount(targetLength);
            currentEntryCategory = getCategoryLabel(currentEntryCategoryKey);
            topicLabelEl.textContent = currentEntryCategory;
            clueModeLabel.textContent = gameMode === 'daily'
                ? i18nT('rd.todaysClue', "Today's Clue")
                : i18nT('rd.endlessRiddle', 'Endless Riddle');
            updateDashboard(lastRelatedState);
            renderProgressiveClues();
            if (lastMessageSpec) {
                if (lastMessageSpec.key === 'rd.rowChecked' || lastMessageSpec.key === 'rd.probeMsg') {
                    lastMessageSpec.params = Object.assign({}, lastMessageSpec.params, {
                        related: getRelatedStatusText(lastRelatedState)
                    });
                }
                messageEl.textContent = i18nT(lastMessageSpec.key, lastMessageSpec.fallback, lastMessageSpec.params);
            }
        });
    }
}

initializeGame();
});

categorySelect.addEventListener('change', () => {
    categoryFilter = categorySelect.value;
    playSfx('click');
    if (gameMode === 'endless') if (window.CGI18n) {
    if (typeof window.CGI18n.renderEnContentBadge === 'function') {
        window.CGI18n.renderEnContentBadge({
            target: '#en-badge-slot',
            key: 'rd.enBadge',
            text: 'Zagonetke na engleskom · UI na bosanskom'
        });
    }
    if (typeof window.CGI18n.onLangChange === 'function') {
        window.CGI18n.onLangChange(() => {
            syncWallpaperButton();
            lengthBadgeEl.textContent = formatLettersCount(targetLength);
            currentEntryCategory = getCategoryLabel(currentEntryCategoryKey);
            topicLabelEl.textContent = currentEntryCategory;
            clueModeLabel.textContent = gameMode === 'daily'
                ? i18nT('rd.todaysClue', "Today's Clue")
                : i18nT('rd.endlessRiddle', 'Endless Riddle');
            updateDashboard(lastRelatedState);
            renderProgressiveClues();
            if (lastMessageSpec) {
                if (lastMessageSpec.key === 'rd.rowChecked' || lastMessageSpec.key === 'rd.probeMsg') {
                    lastMessageSpec.params = Object.assign({}, lastMessageSpec.params, {
                        related: getRelatedStatusText(lastRelatedState)
                    });
                }
                messageEl.textContent = i18nT(lastMessageSpec.key, lastMessageSpec.fallback, lastMessageSpec.params);
            }
        });
    }
}

initializeGame();
});

// ---- Input Listeners ----
window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toUpperCase();
    if (k === 'ENTER' && gameMode === 'endless' && gameOver && !helpModal.classList.contains('active') && !statsModal.classList.contains('active')) {
        if (window.CGI18n) {
    if (typeof window.CGI18n.renderEnContentBadge === 'function') {
        window.CGI18n.renderEnContentBadge({
            target: '#en-badge-slot',
            key: 'rd.enBadge',
            text: 'Zagonetke na engleskom · UI na bosanskom'
        });
    }
    if (typeof window.CGI18n.onLangChange === 'function') {
        window.CGI18n.onLangChange(() => {
            syncWallpaperButton();
            lengthBadgeEl.textContent = formatLettersCount(targetLength);
            currentEntryCategory = getCategoryLabel(currentEntryCategoryKey);
            topicLabelEl.textContent = currentEntryCategory;
            clueModeLabel.textContent = gameMode === 'daily'
                ? i18nT('rd.todaysClue', "Today's Clue")
                : i18nT('rd.endlessRiddle', 'Endless Riddle');
            updateDashboard(lastRelatedState);
            renderProgressiveClues();
            if (lastMessageSpec) {
                if (lastMessageSpec.key === 'rd.rowChecked' || lastMessageSpec.key === 'rd.probeMsg') {
                    lastMessageSpec.params = Object.assign({}, lastMessageSpec.params, {
                        related: getRelatedStatusText(lastRelatedState)
                    });
                }
                messageEl.textContent = i18nT(lastMessageSpec.key, lastMessageSpec.fallback, lastMessageSpec.params);
            }
        });
    }
}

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
        setMessageI18n('rd.shareNeedGuess', 'Make a full guess before sharing!', null, 'warning');
        return;
    }
    const grid = previousGuesses
        .map(g => g.states.map(st => st === 'correct' ? '\u{1F7E9}' : st === 'present' ? '\u{1F7E8}' : '\u2B1B').join(''))
        .join('\n');
    const solved = previousGuesses.some(g => g.guess === targetWord);
    const label = gameMode === 'daily'
        ? i18nT('rd.shareDaily', 'Riddler {date}', { date: TODAY_DATE_STR })
        : i18nT('rd.shareEndless', 'Riddler Endless');
    const catLabel = getCategoryLabel(currentEntryCategoryKey);
    const text = `${label} (${catLabel}) ${solved ? previousGuesses.length : 'X'}/${maxAttempts}\n\n${grid}`;
    try {
        await navigator.clipboard.writeText(text);
        setMessageI18n('rd.shareCopied', 'Result copied to clipboard!', null, 'success');
        playSfx('score');
    } catch (e) {
        setMessageI18n('rd.shareFail', "Couldn't copy result", null, 'warning');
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
    btnWallpaper.title = particlesActive
        ? i18nT('rd.hideTiles', 'Hide floating tiles')
        : i18nT('rd.showTiles', 'Show floating tiles');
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

if (window.CGI18n) {
    if (typeof window.CGI18n.renderEnContentBadge === 'function') {
        window.CGI18n.renderEnContentBadge({
            target: '#en-badge-slot',
            key: 'rd.enBadge',
            text: 'Zagonetke na engleskom · UI na bosanskom'
        });
    }
    if (typeof window.CGI18n.onLangChange === 'function') {
        window.CGI18n.onLangChange(() => {
            syncWallpaperButton();
            lengthBadgeEl.textContent = formatLettersCount(targetLength);
            currentEntryCategory = getCategoryLabel(currentEntryCategoryKey);
            topicLabelEl.textContent = currentEntryCategory;
            clueModeLabel.textContent = gameMode === 'daily'
                ? i18nT('rd.todaysClue', "Today's Clue")
                : i18nT('rd.endlessRiddle', 'Endless Riddle');
            updateDashboard(lastRelatedState);
            renderProgressiveClues();
            if (lastMessageSpec) {
                if (lastMessageSpec.key === 'rd.rowChecked' || lastMessageSpec.key === 'rd.probeMsg') {
                    lastMessageSpec.params = Object.assign({}, lastMessageSpec.params, {
                        related: getRelatedStatusText(lastRelatedState)
                    });
                }
                messageEl.textContent = i18nT(lastMessageSpec.key, lastMessageSpec.fallback, lastMessageSpec.params);
            }
        });
    }
}

initializeGame();
