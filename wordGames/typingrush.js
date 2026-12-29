/* ============================================================
   TYPING RUSH — Rush 3-Lives, Zen 60s Sprint, & Sudden Death.
   Preserves: typingrush_highscore, typingrush_stats,
              ../data/typingrush_words.json
   Features: Live WPM & Accuracy HUD, Pause (Esc) overlay,
             CG.sfx synced with CG.isMuted(), motion-gated FX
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

function showToast(msg) {
    if (window.CG && typeof window.CG.toast === 'function') {
        window.CG.toast(msg);
    }
}

// ---- Config ----
const DATA_URL = '../data/typingrush_words.json';
const HIGHSCORE_KEY = 'typingrush_highscore';
const STATS_KEY = 'typingrush_stats';
const TIER_COUNT = 12;
const WORDS_PER_TIER = 3;
const START_LIVES = 3;
const MAX_LIVES = 5;
const EXTRA_LIFE_EVERY = 8;
const ZEN_DURATION_MS = 60000;

// ---- DOM ----
const els = {
    hudMode: document.getElementById('hud-mode'),
    wpmVal: document.getElementById('wpm-val'),
    accVal: document.getElementById('acc-val'),
    bestVal: document.getElementById('best-val'),
    scoreVal: document.getElementById('score-val'),
    comboVal: document.getElementById('combo-val'),
    tierVal: document.getElementById('tier-val'),
    wordsVal: document.getElementById('words-val'),
    livesRow: document.getElementById('lives-row'),
    livesVal: document.getElementById('lives-val'),
    zenClock: document.getElementById('zen-clock'),
    zenTime: document.getElementById('zen-time'),
    modeTag: document.getElementById('mode-tag'),
    wordArea: document.getElementById('word-area'),
    wordTiles: document.getElementById('word-tiles'),
    timerWrap: document.getElementById('timer-wrap'),
    timerFill: document.getElementById('timer-fill'),
    feedback: document.getElementById('feedback'),
    keyboard: document.getElementById('keyboard'),
    kbToggleBtn: document.getElementById('kb-toggle-btn'),
    skipBtn: document.getElementById('skip-btn'),
    keyCapture: document.getElementById('key-capture'),
    startOverlay: document.getElementById('start-overlay'),
    modeRush: document.getElementById('mode-rush'),
    modeZen: document.getElementById('mode-zen'),
    modeSudden: document.getElementById('mode-sudden'),
    startBtn: document.getElementById('start-btn'),
    pauseBtn: document.getElementById('pause-btn'),
    pauseOverlay: document.getElementById('pause-overlay'),
    resumeBtn: document.getElementById('resume-btn'),
    pauseRestartBtn: document.getElementById('pause-restart-btn'),
    pauseMenuBtn: document.getElementById('pause-menu-btn'),
    gameoverOverlay: document.getElementById('gameover-overlay'),
    goTitle: document.getElementById('go-title'),
    goNewBest: document.getElementById('go-newbest'),
    goScore: document.getElementById('go-score'),
    goWords: document.getElementById('go-words'),
    goTier: document.getElementById('go-tier'),
    goWpm: document.getElementById('go-wpm'),
    goAcc: document.getElementById('go-acc'),
    goCombo: document.getElementById('go-combo'),
    goBest: document.getElementById('go-best'),
    playAgainBtn: document.getElementById('playagain-btn'),
    menuBtn: document.getElementById('menu-btn'),
    statsModal: document.getElementById('stats-modal'),
    statsClose: document.getElementById('stats-close'),
    statsBtn: document.getElementById('stats-btn'),
    helpModal: document.getElementById('help-modal'),
    helpBtn: document.getElementById('help-btn'),
    helpClose: document.getElementById('help-close'),
    helpOk: document.getElementById('help-ok'),
    statGames: document.getElementById('stat-games'),
    statBestScore: document.getElementById('stat-best-score'),
    statBestWpm: document.getElementById('stat-best-wpm'),
    statBestTier: document.getElementById('stat-best-tier'),
    statCombo: document.getElementById('stat-combo'),
    statAcc: document.getElementById('stat-acc')
};

// ---- State ----
let mode = 'rush'; // 'rush' | 'zen' | 'sudden'
let state = 'idle'; // 'idle' | 'playing' | 'paused' | 'over'
let tier = 1;
let maxTierReached = 1;
let score = 0;
let startBest = 0;
let bestScore = 0;
try { bestScore = parseInt(localStorage.getItem(HIGHSCORE_KEY) || '0', 10) || 0; } catch (e) { /* ignore */ }
let combo = 0;
let largestCombo = 0;
let lives = START_LIVES;
let wordsCompleted = 0;
let wordsInTier = 0;
let currentWord = '';
let progress = 0;
let mistakeThisWord = false;
let totalKeys = 0;
let totalCorrectKeys = 0;
let gameStartTime = 0;
let pausedAt = 0;
let totalPausedMs = 0;
let wordStart = 0;
let budgetMs = 0;
let remainingMs = 0;
let zenEndTime = 0;
let zenRemainingMs = ZEN_DURATION_MS;
let timerInterval = null;
let lock = false;
let transitionTimer = null;
let lastKeyProcess = 0;
let WORD_TIERS = null;

// ---- Multiplayer State (declared before boot init to avoid TDZ) ----
const mpTyping = {
    mode: '1v1',
    rng: null,
    localId: 'local',
    playerIndex: 0,
    playerCount: 2,
    roster: [],
    byId: {},
    relayTurn: 0,
    hasBaton: true,
    coopTarget: 1800,
    resultShown: false,
    finishTimer: null
};

// ---- Offline fallback word bank ----
const FALLBACK_TIERS = [
    ['the', 'and', 'you', 'for', 'not', 'all', 'can', 'get', 'new', 'now', 'one', 'out', 'say', 'see', 'two', 'way', 'who', 'why', 'cat', 'dog', 'sun', 'red', 'box', 'key', 'top', 'map', 'sky', 'hat', 'cup', 'bug'],
    ['able', 'back', 'ball', 'bank', 'bear', 'beat', 'bill', 'bird', 'blue', 'boat', 'body', 'bone', 'book', 'boot', 'both', 'burn', 'cake', 'call', 'calm', 'camp', 'card', 'care', 'case', 'cash', 'chat', 'city', 'club', 'coal', 'coat', 'code'],
    ['about', 'above', 'actor', 'admit', 'adult', 'after', 'again', 'agent', 'agree', 'ahead', 'alarm', 'album', 'alert', 'alien', 'alive', 'allow', 'alone', 'along', 'anger', 'angle', 'angry', 'apart', 'apple', 'apply', 'arena', 'argue', 'arise', 'array', 'aside', 'asset'],
    ['bleed', 'blend', 'blind', 'block', 'blood', 'bloom', 'board', 'boast', 'bonus', 'boost', 'bound', 'brain', 'brand', 'brave', 'bread', 'break', 'breed', 'brick', 'bride', 'brief', 'bring', 'broad', 'brook', 'brown', 'brush', 'build', 'built', 'bunch', 'burst', 'cabin'],
    ['vision', 'camera', 'candle', 'canvas', 'carbon', 'career', 'carpet', 'castle', 'center', 'chance', 'change', 'charge', 'choice', 'choose', 'circle', 'client', 'clinic', 'coffee', 'colony', 'combat', 'comedy', 'common', 'corner', 'cosmic', 'cotton', 'council', 'course', 'crystal', 'custom', 'damage'],
    ['divide', 'dollar', 'domain', 'double', 'dragon', 'during', 'easily', 'effort', 'empire', 'employ', 'enable', 'energy', 'engage', 'engine', 'enough', 'ensure', 'entire', 'entity', 'escape', 'estate', 'evolve', 'exceed', 'except', 'excite', 'expand', 'expect', 'expert', 'export', 'expose', 'extend'],
    ['history', 'hollow', 'honest', 'horizon', 'hostile', 'hunger', 'hunter', 'imagine', 'impact', 'import', 'income', 'indeed', 'indoor', 'infant', 'inform', 'injury', 'insect', 'insert', 'insist', 'intact', 'intend', 'invest', 'invite', 'island', 'jacket', 'jungle', 'junior', 'kernel', 'kettle', 'kingdom'],
    ['machine', 'magnet', 'manner', 'manual', 'marble', 'margin', 'marine', 'market', 'master', 'matter', 'mature', 'maximum', 'measure', 'medical', 'medium', 'member', 'memory', 'mental', 'mention', 'mentor', 'metal', 'method', 'middle', 'mighty', 'minute', 'miracle', 'mirror', 'mission', 'mobile', 'modern'],
    ['nuclear', 'nursery', 'obstacle', 'obvious', 'occupy', 'offend', 'operate', 'opinion', 'oppose', 'optical', 'orange', 'orbit', 'organic', 'origin', 'outcome', 'outline', 'pacific', 'package', 'palace', 'parade', 'parcel', 'passage', 'passion', 'pattern', 'payment', 'pencil', 'pepper', 'perfect', 'perform', 'period'],
    ['preserve', 'pressure', 'prevent', 'primary', 'prison', 'privacy', 'private', 'problem', 'process', 'produce', 'product', 'profile', 'program', 'progress', 'project', 'promise', 'promote', 'prospect', 'protect', 'provide', 'publish', 'quantum', 'quarter', 'question', 'radical', 'reality', 'realize', 'receive', 'recent', 'recover'],
    ['scholarship', 'scientific', 'sculpture', 'secondary', 'sensation', 'sentence', 'separately', 'settlement', 'significant', 'silhouette', 'simplicity', 'situation', 'skyscraper', 'spaceship', 'spectacular', 'spontaneous', 'strawberry', 'subsequent', 'substance', 'substitute', 'suggestion', 'supermarket', 'surprising', 'surrounding', 'suspicious', 'technology', 'telephone', 'television', 'temperature', 'temporary'],
    ['unpredictable', 'conglomerate', 'pharmaceutical', 'implementation', 'miscommunication', 'disqualification', 'counterclockwise', 'intellectualize', 'acknowledgement', 'disproportionate', 'extraterrestrial', 'infrastructure', 'intercontinental', 'jurisdictional', 'knowledgeable', 'merchandising', 'neuropsychology', 'overcomplicate', 'perpendicular', 'polypropylene', 'quadrilateral', 'reconciliation', 'representative', 'simultaneously', 'transcendental', 'ultraviolet', 'unmistakable', 'verisimilitude', 'vocabulary']
];

function showFeedback(msg, isBad = false) {
    els.feedback.textContent = msg;
    els.feedback.classList.toggle('bad', isBad);
}

function focusInput() {
    try { els.keyCapture.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
}

function shake() {
    if (!isMotionEnabled()) return;
    els.wordArea.classList.remove('shake');
    void els.wordArea.offsetWidth;
    els.wordArea.classList.add('shake');
}

function floatScore(text) {
    if (!isMotionEnabled()) return;
    const div = document.createElement('div');
    div.className = 'score-float';
    div.textContent = text;
    els.wordArea.appendChild(div);
    setTimeout(() => div.remove(), 860);
}

// ---- Word Data Loading ----
async function ensureWords() {
    if (WORD_TIERS) return;
    try {
        const res = await fetch(DATA_URL);
        if (res.ok) {
            const data = await res.json();
            if (data && Array.isArray(data.tiers) && data.tiers.length === TIER_COUNT) {
                WORD_TIERS = data.tiers.map(t => t.map(w => w.toLowerCase()));
            }
        }
    } catch (e) { /* fallback */ }
    if (!WORD_TIERS) {
        WORD_TIERS = FALLBACK_TIERS.slice();
    }
}

// ---- Live WPM & Accuracy ----
function computeLiveMetrics() {
    const now = state === 'paused' ? pausedAt : performance.now();
    const activeMs = state === 'idle' ? 0 : Math.max(0, now - gameStartTime - totalPausedMs);
    const minutes = activeMs / 60000;
    const wpm = minutes > 0.02 ? Math.max(0, Math.round((totalCorrectKeys / 5) / minutes)) : 0;
    const acc = totalKeys > 0 ? Math.round((totalCorrectKeys / totalKeys) * 100) : 100;
    return { wpm, acc };
}

function renderHUD() {
    const { wpm, acc } = computeLiveMetrics();
    els.wpmVal.textContent = String(wpm);
    els.accVal.textContent = acc + '%';
    els.scoreVal.textContent = score.toLocaleString();
    els.bestVal.textContent = bestScore.toLocaleString();
    els.comboVal.textContent = '×' + Math.max(combo, 1);
    els.tierVal.textContent = tier + '/' + TIER_COUNT;
    els.wordsVal.textContent = String(wordsCompleted);
}

function renderHearts() {
    els.livesVal.innerHTML = '';
    const maxSlots = mode === 'sudden' ? 1 : MAX_LIVES;
    for (let i = 0; i < maxSlots; i++) {
        const icon = document.createElement('i');
        icon.className = 'fa-solid fa-heart ' + (i < lives ? 'filled' : 'empty');
        els.livesVal.appendChild(icon);
    }
    els.livesVal.style.display = mode === 'zen' ? 'none' : 'flex';
    els.zenClock.classList.toggle('visible', mode === 'zen');
}

function renderModeTag() {
    const labels = {
        rush: { tag: 'Rush 3-Lives', hud: 'Rush' },
        zen: { tag: 'Zen 60s Sprint', hud: 'Zen 60s' },
        sudden: { tag: 'Sudden Death', hud: 'Sudden' }
    };
    const info = labels[mode] || labels.rush;
    els.modeTag.textContent = info.tag;
    els.modeTag.className = 'mode-tag ' + mode;
    els.hudMode.textContent = info.hud;
}

function renderWord() {
    const len = currentWord.length;
    els.wordTiles.className = 'word-tiles' + (len > 11 ? ' len12' : len > 8 ? ' len9' : '');
    els.wordTiles.innerHTML = '';
    for (let i = 0; i < len; i++) {
        const tile = document.createElement('div');
        tile.className = 'word-tile' + (i === 0 ? ' active' : '');
        tile.textContent = currentWord[i].toUpperCase();
        els.wordTiles.appendChild(tile);
    }
    progress = 0;
    mistakeThisWord = false;
}

function pickWord() {
    const bucket = (WORD_TIERS && WORD_TIERS[tier - 1]) || FALLBACK_TIERS[tier - 1];
    if (!bucket || bucket.length === 0) return 'type';
    const randFn = (window.CGMP && CGMP.isActive() && mpTyping.rng) ? mpTyping.rng : Math.random;
    let w = '';
    let guard = 0;
    do {
        w = bucket[Math.floor(randFn() * bucket.length)];
        guard++;
    } while (w === currentWord && bucket.length > 1 && guard < 20);
    return w.toLowerCase();
}

// ---- Timer ----
function startTimer(budgetOverride) {
    stopTimer();
    if (mode === 'zen') {
        if (budgetOverride != null) {
            zenRemainingMs = budgetOverride;
        }
        zenEndTime = performance.now() + zenRemainingMs;
        updateTimerBar(zenRemainingMs / ZEN_DURATION_MS);
        els.zenTime.textContent = (zenRemainingMs / 1000).toFixed(1) + 's';
        timerInterval = setInterval(() => {
            if (state !== 'playing') return;
            zenRemainingMs = Math.max(0, zenEndTime - performance.now());
            els.zenTime.textContent = (zenRemainingMs / 1000).toFixed(1) + 's';
            updateTimerBar(zenRemainingMs / ZEN_DURATION_MS);
            renderHUD();
            if (zenRemainingMs <= 0) {
                stopTimer();
                endGame();
            }
        }, 60);
        return;
    }

    const base = budgetOverride != null
        ? budgetOverride
        : Math.round((Math.max(2600, 8000 - tier * 420) + currentWord.length * 140) * (mode === 'sudden' ? 0.82 : 1));
    budgetMs = base;
    wordStart = performance.now();
    remainingMs = base;
    updateTimerBar(1);
    timerInterval = setInterval(() => {
        if (state !== 'playing') return;
        const elapsed = performance.now() - wordStart;
        remainingMs = Math.max(0, budgetMs - elapsed);
        updateTimerBar(remainingMs / budgetMs);
        renderHUD();
        if (remainingMs <= 0) {
            stopTimer();
            onTimeout();
        }
    }, 60);
}

function updateTimerBar(frac) {
    els.timerFill.style.width = Math.max(0, Math.min(100, Math.round(frac * 100))) + '%';
    els.timerFill.classList.toggle('danger', frac < 0.3);
}

function stopTimer() {
    if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
}

// ---- Pause / Resume ----
function pauseGame() {
    if (state !== 'playing') return;
    state = 'paused';
    pausedAt = performance.now();
    stopTimer();
    if (mode === 'zen') {
        zenRemainingMs = Math.max(0, zenEndTime - pausedAt);
    } else {
        remainingMs = Math.max(0, budgetMs - (pausedAt - wordStart));
    }
    els.wordArea.classList.add('blurred');
    els.pauseOverlay.classList.add('active');
    playSfx('open');
}

function resumeGame() {
    if (state !== 'paused') return;
    const pauseDur = performance.now() - pausedAt;
    totalPausedMs += pauseDur;
    state = 'playing';
    els.wordArea.classList.remove('blurred');
    els.pauseOverlay.classList.remove('active');
    if (mode === 'zen') {
        if (zenRemainingMs > 0) startTimer(zenRemainingMs);
        else endGame();
    } else {
        if (remainingMs > 0) startTimer(remainingMs);
        else onTimeout();
    }
    playSfx('close');
    focusInput();
}

// ---- Live Typed-Letter Background Wall ----
const typedBgCanvas = document.getElementById('typed-bg-canvas');
const bgFillCountEl = document.getElementById('bg-fill-count');
let bgCols = 0;
let bgRows = 0;
let bgTotalCells = 0;
let bgCellW = 56;
let bgCellH = 60;
let bgTypedChars = []; // Array of { ch, ok, t }
let bgFillAnimId = null;

function resizeTypedBg() {
    if (!typedBgCanvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    typedBgCanvas.width = Math.max(1, Math.floor(w * dpr));
    typedBgCanvas.height = Math.max(1, Math.floor(h * dpr));
    typedBgCanvas.style.width = w + 'px';
    typedBgCanvas.style.height = h + 'px';

    // Chunky, readable mosaic cells (~350-650 cells on typical desktop)
    bgCellW = w < 600 ? 40 : 60;
    bgCellH = w < 600 ? 44 : 64;
    bgCols = Math.max(4, Math.floor(w / bgCellW));
    bgRows = Math.max(4, Math.floor(h / bgCellH));
    bgCellW = w / bgCols;
    bgCellH = h / bgRows;
    bgTotalCells = bgCols * bgRows;
    updateBgFillBadge();
    drawTypedBg();
}

function updateBgFillBadge() {
    if (!bgFillCountEl) return;
    const pct = bgTotalCells > 0 ? Math.min(100, Math.round((bgTypedChars.length / bgTotalCells) * 100)) : 0;
    bgFillCountEl.textContent = `${bgTypedChars.length}/${bgTotalCells} (${pct}%)`;
}

function resetTypedBg() {
    bgTypedChars = [];
    updateBgFillBadge();
    drawTypedBg();
}

function stampTypedBgChar(ch, isCorrect) {
    if (!typedBgCanvas || !bgTotalCells) return;
    if (bgTypedChars.length >= bgTotalCells) return;
    bgTypedChars.push({ ch: ch.toUpperCase(), ok: isCorrect, t: performance.now() });
    updateBgFillBadge();
    if (!bgFillAnimId) {
        bgFillAnimId = requestAnimationFrame(drawTypedBgLoop);
    }
    if (bgTypedChars.length >= bgTotalCells && state === 'playing') {
        endGame(true);
    }
}

function drawTypedBg() {
    if (!typedBgCanvas) return false;
    const ctx = typedBgCanvas.getContext('2d');
    if (!ctx) return false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = typedBgCanvas.width / dpr;
    const h = typedBgCanvas.height / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const isLight = document.body.getAttribute('data-theme-mode') === 'light';
    ctx.fillStyle = isLight ? '#eceff4' : '#0b0e14';
    ctx.fillRect(0, 0, w, h);

    // Subtle empty cell guide dots
    ctx.fillStyle = isLight ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.05)';
    for (let r = 0; r < bgRows; r++) {
        for (let c = 0; c < bgCols; c++) {
            const idx = r * bgCols + c;
            if (idx >= bgTypedChars.length) {
                ctx.fillRect(c * bgCellW + bgCellW / 2 - 1, r * bgCellH + bgCellH / 2 - 1, 2, 2);
            }
        }
    }

    const now = performance.now();
    const fontSize = Math.round(Math.min(bgCellW, bgCellH) * 0.56);
    ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let stillAnimating = false;
    for (let i = 0; i < bgTypedChars.length && i < bgTotalCells; i++) {
        const entry = bgTypedChars[i];
        const col = i % bgCols;
        const row = Math.floor(i / bgCols);
        const cx = col * bgCellW + bgCellW / 2;
        const cy = row * bgCellH + bgCellH / 2;
        const age = Math.max(0, now - entry.t);
        const flash = age < 320 ? 1 - age / 320 : 0;
        if (flash > 0) stillAnimating = true;

        // Subtle tinted tile behind each typed letter
        if (entry.ok) {
            ctx.fillStyle = isLight
                ? `rgba(14, 165, 233, ${0.09 + flash * 0.28})`
                : `rgba(56, 189, 248, ${0.08 + flash * 0.3})`;
        } else {
            ctx.fillStyle = isLight
                ? `rgba(239, 68, 68, ${0.1 + flash * 0.3})`
                : `rgba(239, 68, 68, ${0.11 + flash * 0.32})`;
        }
        ctx.fillRect(col * bgCellW + 2, row * bgCellH + 2, bgCellW - 4, bgCellH - 4);

        // Letter glyph with pop scale on stamp
        ctx.save();
        ctx.translate(cx, cy);
        if (flash > 0) {
            const s = 1 + flash * 0.35;
            ctx.scale(s, s);
        }
        if (entry.ok) {
            ctx.fillStyle = isLight
                ? `rgba(15, 23, 42, ${0.52 + flash * 0.45})`
                : `rgba(125, 211, 252, ${0.42 + flash * 0.55})`;
        } else {
            ctx.fillStyle = isLight
                ? `rgba(185, 28, 28, ${0.6 + flash * 0.38})`
                : `rgba(248, 113, 113, ${0.58 + flash * 0.4})`;
        }
        ctx.fillText(entry.ch, 0, 1);
        ctx.restore();
    }
    return stillAnimating;
}

function drawTypedBgLoop() {
    const animating = drawTypedBg();
    if (animating) {
        bgFillAnimId = requestAnimationFrame(drawTypedBgLoop);
    } else {
        bgFillAnimId = null;
    }
}

resizeTypedBg();
window.addEventListener('resize', resizeTypedBg);

// ---- Input Handling ----
function handleChar(ch) {
    if (state !== 'playing' || lock) return;
    if (window.CGMP && CGMP.isActive() && mpTyping.mode === 'coop' && !mpTyping.hasBaton) return;
    if (!/^[a-z]$/.test(ch)) return;

    totalKeys++;
    const expected = currentWord[progress] || '';
    const tiles = els.wordTiles.children;
    const isHit = ch === expected;
    stampTypedBgChar(ch, isHit);
    if (state !== 'playing') return;

    if (isHit) {
        totalCorrectKeys++;
        playSfx('move');
        const tile = tiles[progress];
        tile.classList.remove('active');
        tile.classList.add('correct');
        progress++;
        if (progress < currentWord.length) {
            tiles[progress].classList.add('active');
            renderHUD();
        } else {
            wordComplete();
        }
    } else {
        mistakeThisWord = true;
        combo = 0;
        renderHUD();
        const tile = tiles[progress];
        tile.classList.remove('active');
        tile.classList.add('wrong');
        playSfx('wrong');
        setTimeout(() => {
            if (tile) {
                tile.classList.remove('wrong');
                tile.classList.add('active');
            }
        }, 160);
        if (mode === 'rush' || mode === 'sudden') {
            loseLife('wrong');
        } else {
            showFeedback('Typo — combo reset!', true);
            shake();
        }
    }
}

function wordComplete() {
    if (mode !== 'zen') stopTimer();
    lock = true;

    const elapsed = performance.now() - wordStart;
    const frac = mode === 'zen' ? 0.5 : Math.max(0, 1 - elapsed / budgetMs);

    wordsCompleted++;
    wordsInTier++;

    if (!mistakeThisWord) {
        combo++;
        largestCombo = Math.max(largestCombo, combo);
    }

    const base = currentWord.length * 10;
    const tierMult = 1 + (tier - 1) * 0.15;
    const comboMult = 1 + Math.min(combo, 15) * 0.08;
    const modeMult = mode === 'sudden' ? 1.5 : 1.0;
    const timeBonus = Math.round(base * frac * 0.6);
    const gain = Math.round((base * tierMult * comboMult + timeBonus) * modeMult);
    score += gain;

    if (!(window.CGMP && CGMP.isActive()) && score > bestScore) {
        bestScore = score;
        try { localStorage.setItem(HIGHSCORE_KEY, String(bestScore)); } catch (e) { /* ignore */ }
    }

    maxTierReached = Math.max(maxTierReached, tier);
    renderHUD();
    floatScore('+' + gain.toLocaleString() + (combo >= 5 ? ' 🔥' : ''));
    playSfx(combo > 0 && combo % 5 === 0 ? 'combo' : 'correct', combo > 0 && combo % 5 === 0 ? { step: Math.floor(combo / 5) - 1 } : undefined);

    let extraMsg = '';
    if (mode === 'rush' && wordsCompleted % EXTRA_LIFE_EVERY === 0 && lives < MAX_LIVES) {
        lives++;
        renderHearts();
        playSfx('xp');
        extraMsg = ' ♥ Extra life!';
    }

    if (wordsInTier >= WORDS_PER_TIER && tier < TIER_COUNT) {
        tier++;
        wordsInTier = 0;
        playSfx('xp');
        showFeedback(`⚡ Tier ${tier} — faster words!${extraMsg}`);
    } else if (combo > 0 && combo % 5 === 0) {
        showFeedback(`🔥 ${combo}× Combo Streak!${extraMsg}`);
    } else {
        showFeedback(`Nice! ✨${extraMsg}`);
    }

    clearTimeout(transitionTimer);
    if (window.CGMP && CGMP.isActive()) {
        const { wpm } = computeLiveMetrics();
        const me = mpTypingEnsurePlayer(mpTyping.localId);
        if (mpTyping.mode === '1v1') {
            me.score = score;
            me.words = wordsCompleted;
            me.wpm = wpm;
            CGMP.send('progress', { score, words: wordsCompleted, wpm, tier });
            mpTypingRefreshHud();
        } else {
            // Pass the baton round-robin in 2–4P Co-op Relay
            me.words += 1;
            me.score += gain;
            mpTyping.relayTurn++;
            const nextP = mpTypingGetBatonPlayer();
            mpTyping.hasBaton = Boolean(nextP && nextP.id === mpTyping.localId);
            const nextW = pickWord();
            CGMP.send('relay_pass', {
                score,
                words: wordsCompleted,
                tier,
                wordsInTier,
                nextWord: nextW,
                relayTurn: mpTyping.relayTurn,
                gain
            });
            currentWord = nextW;
            renderWord();
            showFeedback(mpTyping.hasBaton ? 'Keep typing!' : `Baton passed to ${nextP ? nextP.name : 'teammate'}!`);
            mpTypingRefreshHud();
            lock = false;
            return;
        }
    }
    transitionTimer = setTimeout(() => {
        lock = false;
        if (state === 'playing') startWord();
    }, mode === 'zen' ? 280 : 620);
}

function loseLife(reason) {
    lives--;
    renderHearts();
    shake();
    playSfx('wrong');
    if (lives <= 0) {
        endGame();
        return;
    }
    const msg = { timeout: "Time's up! -1 ♥", wrong: 'Wrong letter! -1 ♥', skip: 'Skipped! -1 ♥' };
    showFeedback(msg[reason] || 'Oops! -1 ♥', true);
}

function onTimeout() {
    if (state !== 'playing' || lock) return;
    mistakeThisWord = true;
    combo = 0;
    renderHUD();
    loseLife('timeout');
    if (state !== 'over') advanceToNext();
}

function skipWord() {
    if (state !== 'playing' || lock) return;
    if (window.CGMP && CGMP.isActive() && mpTyping.mode === 'coop' && !mpTyping.hasBaton) return;
    mistakeThisWord = true;
    combo = 0;
    renderHUD();
    if (mode === 'rush' || mode === 'sudden') {
        loseLife('skip');
        if (state === 'over') return;
    } else {
        playSfx('move');
        showFeedback('Skipped.', true);
    }
    advanceToNext();
}

function advanceToNext() {
    lock = true;
    if (mode !== 'zen') stopTimer();
    clearTimeout(transitionTimer);
    transitionTimer = setTimeout(() => {
        lock = false;
        if (state === 'playing') startWord();
    }, 350);
}

function startWord() {
    currentWord = pickWord();
    renderWord();
    wordStart = performance.now();
    if (mode !== 'zen') {
        startTimer();
    }
}

// ---- Game Lifecycle ----
async function startGame(selectedMode) {
    await ensureWords();
    mode = selectedMode;
    tier = 1;
    maxTierReached = 1;
    score = 0;
    combo = 0;
    largestCombo = 0;
    lives = mode === 'sudden' ? 1 : START_LIVES;
    wordsCompleted = 0;
    wordsInTier = 0;
    totalKeys = 0;
    totalCorrectKeys = 0;
    totalPausedMs = 0;
    zenRemainingMs = ZEN_DURATION_MS;
    lock = false;
    clearTimeout(transitionTimer);
    stopTimer();
    startBest = bestScore;
    gameStartTime = performance.now();

    els.startOverlay.classList.remove('active');
    els.pauseOverlay.classList.remove('active');
    els.gameoverOverlay.classList.remove('active');
    els.statsModal.classList.remove('active');
    els.wordArea.classList.remove('blurred');

    renderModeTag();
    renderHearts();
    resetTypedBg();
    state = 'playing';
    renderHUD();
    showFeedback('');
    startWord();
    if (mode === 'zen') {
        startTimer(ZEN_DURATION_MS);
    }
    focusInput();
    playSfx('click');
}

function endGame(filledWall = false) {
    state = 'over';
    stopTimer();
    clearTimeout(transitionTimer);
    els.wordArea.classList.remove('blurred');
    els.pauseOverlay.classList.remove('active');

    const { wpm, acc } = computeLiveMetrics();
    if (window.CGMP && CGMP.isActive()) {
        mpTypingFinish(wpm, acc);
        return;
    }
    const isNewBest = score > startBest;
    try { localStorage.setItem(HIGHSCORE_KEY, String(bestScore)); } catch (e) { /* ignore */ }
    saveStats(wpm, acc);

    els.goTitle.textContent = filledWall
        ? 'Background Filled!'
        : (mode === 'zen' ? '60s Sprint Complete!' : 'Game Over');
    els.goScore.textContent = score.toLocaleString();
    els.goWords.textContent = String(wordsCompleted);
    els.goTier.textContent = maxTierReached + '/' + TIER_COUNT;
    els.goWpm.textContent = String(wpm);
    els.goAcc.textContent = acc + '%';
    els.goCombo.textContent = '×' + Math.max(largestCombo, 1);
    els.goBest.textContent = bestScore.toLocaleString();
    els.goNewBest.classList.toggle('hidden', !isNewBest);

    els.wordTiles.classList.remove('len9', 'len12');
    els.feedback.textContent = '';
    els.gameoverOverlay.classList.add('active');
    playSfx((filledWall || mode === 'zen') ? 'win' : 'fail');
}

function saveStats(finalWpm) {
    let s = {};
    try { s = JSON.parse(localStorage.getItem(STATS_KEY) || 'null') || {}; } catch (e) { /* fresh */ }
    s.plays = (s.plays || 0) + 1;
    s.bestScore = Math.max(s.bestScore || 0, score, bestScore);
    s.bestWpm = Math.max(s.bestWpm || 0, finalWpm);
    s.bestTier = Math.max(s.bestTier || 1, maxTierReached);
    s.longestCombo = Math.max(s.longestCombo || 1, largestCombo);
    s.totalWords = (s.totalWords || 0) + wordsCompleted;
    s.totalKeys = (s.totalKeys || 0) + totalKeys;
    s.totalWrong = (s.totalWrong || 0) + (totalKeys - totalCorrectKeys);
    try { localStorage.setItem(STATS_KEY, JSON.stringify(s)); } catch (e) { /* ignore */ }
}

function openStats() {
    if (state === 'playing') pauseGame();
    let s = {};
    try { s = JSON.parse(localStorage.getItem(STATS_KEY) || 'null') || {}; } catch (e) { /* fresh */ }
    const acc = (s.totalKeys || 0) > 0
        ? Math.round(((s.totalKeys - (s.totalWrong || 0)) / s.totalKeys) * 100)
        : 100;
    els.statGames.textContent = String(s.plays || 0);
    els.statBestScore.textContent = Math.max(s.bestScore || 0, bestScore).toLocaleString();
    els.statBestWpm.textContent = String(s.bestWpm || 0);
    els.statBestTier.textContent = String(s.bestTier || 1);
    els.statCombo.textContent = '×' + (s.longestCombo || 1);
    els.statAcc.textContent = acc + '%';
    els.statsModal.classList.add('active');
    playSfx('open');
}

function resetToMenu() {
    state = 'idle';
    stopTimer();
    lock = false;
    clearTimeout(transitionTimer);
    els.wordArea.classList.remove('blurred');
    els.startOverlay.classList.add('active');
    els.pauseOverlay.classList.remove('active');
    els.gameoverOverlay.classList.remove('active');
    els.statsModal.classList.remove('active');
    els.wordTiles.innerHTML = '';
    els.wordTiles.className = 'word-tiles';
    els.feedback.textContent = 'Ready when you are…';
    updateTimerBar(1);
    renderHUD();
    renderHearts();
}

// ---- Visibility Auto-Pause ----
document.addEventListener('visibilitychange', () => {
    if (state === 'playing' && document.hidden && !(window.CGMP && CGMP.isActive())) {
        pauseGame();
    }
});

// ---- Mode Selection ----
function selectMode(m) {
    mode = m;
    els.modeRush.classList.toggle('active', m === 'rush');
    els.modeZen.classList.toggle('active', m === 'zen');
    els.modeSudden.classList.toggle('active', m === 'sudden');
    renderModeTag();
    renderHearts();
    playSfx('click');
}

els.modeRush.addEventListener('click', () => selectMode('rush'));
els.modeZen.addEventListener('click', () => selectMode('zen'));
els.modeSudden.addEventListener('click', () => selectMode('sudden'));

els.startBtn.addEventListener('click', () => startGame(mode));
els.playAgainBtn.addEventListener('click', () => startGame(mode));
els.menuBtn.addEventListener('click', resetToMenu);

els.pauseBtn.addEventListener('click', () => {
    if (state === 'playing') pauseGame();
    else if (state === 'paused') resumeGame();
});
els.resumeBtn.addEventListener('click', resumeGame);
els.pauseRestartBtn.addEventListener('click', () => startGame(mode));
els.pauseMenuBtn.addEventListener('click', resetToMenu);

els.kbToggleBtn.addEventListener('click', () => {
    els.keyboard.classList.toggle('force-show');
    playSfx('click');
    focusInput();
});

// ---- Stats & Help Modals ----
els.statsBtn.addEventListener('click', openStats);
els.statsClose.addEventListener('click', () => {
    els.statsModal.classList.remove('active');
    playSfx('close');
});
els.statsModal.addEventListener('click', e => {
    if (e.target === els.statsModal) els.statsModal.classList.remove('active');
});

els.helpBtn.addEventListener('click', () => {
    if (state === 'playing') pauseGame();
    els.helpModal.classList.add('active');
    playSfx('open');
});
els.helpClose.addEventListener('click', () => {
    els.helpModal.classList.remove('active');
    playSfx('close');
});
els.helpOk.addEventListener('click', () => {
    els.helpModal.classList.remove('active');
    playSfx('close');
});
els.helpModal.addEventListener('click', e => {
    if (e.target === els.helpModal) els.helpModal.classList.remove('active');
});

// ---- On-screen Keyboard ----
document.querySelectorAll('#keyboard .key').forEach(btn => {
    btn.addEventListener('pointerdown', e => e.preventDefault());
    btn.addEventListener('click', () => {
        if (state !== 'playing') return;
        btn.classList.add('pressed');
        setTimeout(() => btn.classList.remove('pressed'), 120);
        handleChar(btn.dataset.key);
        focusInput();
    });
});

els.skipBtn.addEventListener('click', () => {
    if (state === 'playing') { skipWord(); focusInput(); }
});

// ---- Physical / Mobile Keyboard ----
window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target;
    if (target && target !== els.keyCapture && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return;
    const k = e.key;

    if (k === 'Escape') {
        if (els.statsModal.classList.contains('active')) {
            els.statsModal.classList.remove('active');
            return;
        }
        if (els.helpModal.classList.contains('active')) {
            els.helpModal.classList.remove('active');
            return;
        }
        if (state === 'playing') {
            pauseGame();
            return;
        }
        if (state === 'paused') {
            resumeGame();
            return;
        }
        return;
    }

    if (els.statsModal.classList.contains('active') || els.helpModal.classList.contains('active')) return;

    if (k === 'Enter' && (state === 'idle' || state === 'over') && !(window.CGMP && CGMP.isActive())) {
        startGame(mode);
        return;
    }
    if (k === ' ') {
        if (state === 'playing') { e.preventDefault(); skipWord(); }
        return;
    }
    if (state === 'playing' && k.length === 1 && /^[a-zA-Z]$/.test(k)) {
        lastKeyProcess = Date.now();
        handleChar(k.toLowerCase());
    }
});

els.keyCapture.addEventListener('input', () => {
    const v = els.keyCapture.value;
    els.keyCapture.value = '';
    if (!v) return;
    if (Date.now() - lastKeyProcess < 120) return;
    for (const ch of v) {
        const lc = ch.toLowerCase();
        if (/^[a-z]$/.test(lc)) handleChar(lc);
    }
});

document.body.addEventListener('click', e => {
    if (state === 'playing' && !e.target.closest('.cg-overlay, .atelier-mobile-drawer, .cg-theme-popover, [role="dialog"], input, textarea, select')) focusInput();
});

// ---- Background Letter Wall Toggle (wired to #btn-wallpaper) ----
const btnWallpaper = document.getElementById('btn-wallpaper');
const typedBgWallEl = document.getElementById('typed-bg-wall');
const bgFillBadgeEl = document.getElementById('bg-fill-badge');
let wallVisible = true;
try { wallVisible = localStorage.getItem('typingrush_wall') !== '0'; } catch (e) { /* ignore */ }

function syncWallVisibility() {
    if (typedBgWallEl) typedBgWallEl.style.opacity = wallVisible ? '1' : '0';
    if (bgFillBadgeEl) bgFillBadgeEl.style.display = wallVisible ? '' : 'none';
    if (!btnWallpaper) return;
    btnWallpaper.classList.toggle('active', wallVisible);
    btnWallpaper.title = wallVisible ? 'Hide letter wall' : 'Show letter wall';
    const icon = btnWallpaper.querySelector('i');
    if (icon) icon.className = wallVisible ? 'fa-solid fa-image' : 'fa-regular fa-image';
}
syncWallVisibility();
if (btnWallpaper) {
    btnWallpaper.addEventListener('click', () => {
        wallVisible = !wallVisible;
        try { localStorage.setItem('typingrush_wall', wallVisible ? '1' : '0'); } catch (e) { /* ignore */ }
        syncWallVisibility();
        playSfx('click');
    });
}

// ---- Init ----
els.bestVal.textContent = bestScore.toLocaleString();
renderModeTag();
renderHearts();
renderHUD();
ensureWords();

// ---- Multiplayer Adapter (2–4P Speed Race + 2–4P Round-Robin Co-op Word Relay) ----
function mpTypingGetRoster(ctx) {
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

function mpTypingEnsurePlayer(id, name) {
    if (!mpTyping.byId[id]) {
        mpTyping.byId[id] = { id, name: name || 'Player', score: 0, words: 0, wpm: 0, done: false, left: false };
    } else if (name) {
        mpTyping.byId[id].name = name;
    }
    return mpTyping.byId[id];
}

function mpTypingGetBatonPlayer() {
    if (!mpTyping.roster.length) return null;
    const idx = mpTyping.relayTurn % Math.max(1, mpTyping.playerCount);
    return mpTyping.roster.find(p => p.index === idx) || mpTyping.roster[idx % mpTyping.roster.length];
}

function mpTypingSortedStandings() {
    return mpTyping.roster
        .map(p => mpTypingEnsurePlayer(p.id, p.name))
        .sort((a, b) => {
            if (a.left !== b.left) return a.left ? 1 : -1;
            if (b.score !== a.score) return b.score - a.score;
            return b.wpm - a.wpm;
        });
}

function mpTypingRefreshHud() {
    if (!window.CGMP || !CGMP.isActive()) return;
    const { wpm } = computeLiveMetrics();
    const me = mpTypingEnsurePlayer(mpTyping.localId);
    if (mpTyping.mode === '1v1') {
        me.score = score;
        me.words = wordsCompleted;
        me.wpm = wpm;
        const ranked = mpTypingSortedStandings();
        if (typeof CGMP.setStandings === 'function' && mpTyping.playerCount > 2) {
            CGMP.setStandings(
                ranked.map(p => ({
                    id: p.id,
                    name: p.name,
                    value: p.left ? 'Left' : `${p.score.toLocaleString()} (${p.wpm}wpm)`,
                    active: p.id === mpTyping.localId && !p.done,
                    dead: p.left || (p.done && mode === 'sudden')
                })),
                `${wordsCompleted} words · Tier ${tier}`
            );
        } else {
            const rival = ranked.find(p => p.id !== mpTyping.localId);
            CGMP.setHud({
                localLabel: me.name,
                localValue: `${score.toLocaleString()} (${wpm} wpm)`,
                peerLabel: rival ? rival.name : 'Rival',
                peerValue: rival ? `${rival.score.toLocaleString()} (${rival.wpm} wpm)` : '0 (0 wpm)',
                status: `${wordsCompleted} words · Tier ${tier}`
            });
        }
    } else {
        const batonP = mpTypingGetBatonPlayer();
        const batonName = batonP ? batonP.name : 'Partner';
        if (typeof CGMP.setStandings === 'function' && mpTyping.playerCount > 2) {
            CGMP.setStandings(
                mpTyping.roster.map(p => {
                    const entry = mpTypingEnsurePlayer(p.id, p.name);
                    const hasIt = batonP && p.id === batonP.id;
                    return {
                        id: p.id,
                        name: p.name,
                        value: hasIt ? 'TYPING' : `${entry.words}w`,
                        active: Boolean(hasIt)
                    };
                }),
                `Team ${score.toLocaleString()}/${mpTyping.coopTarget.toLocaleString()} · ${mpTyping.hasBaton ? 'YOUR TURN!' : batonName + ' typing…'}`
            );
        } else {
            CGMP.setHud({
                localLabel: 'Team Score',
                localValue: `${score.toLocaleString()}/${mpTyping.coopTarget.toLocaleString()}`,
                peerLabel: 'Baton',
                peerValue: mpTyping.hasBaton ? 'YOUR TURN' : batonName,
                status: mpTyping.hasBaton ? 'Type the word!' : `${batonName} typing…`,
                turn: mpTyping.hasBaton ? 'local' : 'peer'
            });
        }
    }
}

function mpTypingShowVersusResult() {
    if (mpTyping.resultShown) return;
    mpTyping.resultShown = true;
    clearTimeout(mpTyping.finishTimer);
    const ranked = mpTypingSortedStandings();
    const active = ranked.filter(p => !p.left);
    const topScore = active.length ? active[0].score : score;
    const winners = active.filter(p => p.score === topScore);
    const iWon = winners.some(p => p.id === mpTyping.localId);
    let outcome = 'loss';
    let title = winners.length === 1 ? `${winners[0].name} Won Typing Rush!` : `${winners.map(w => w.name).join(' & ')} Tied!`;
    if (iWon && winners.length === 1) { outcome = 'win'; title = 'You Won Typing Rush!'; }
    else if (iWon) { outcome = 'draw'; title = `Tied for 1st (${topScore.toLocaleString()})!`; }
    CGMP.showResult({
        outcome,
        title,
        subtitle: `Same seeded word stream · ${mpTyping.playerCount}P`,
        stats: ranked.map(p => ({
            label: p.name + (p.id === mpTyping.localId ? ' (You)' : ''),
            value: p.left ? 'Left' : `${p.score.toLocaleString()} (${p.wpm} wpm)`
        }))
    });
}

function mpTypingCheckAllDone() {
    if (state !== 'over' || mpTyping.mode !== '1v1' || mpTyping.resultShown) return;
    const active = mpTyping.roster.map(p => mpTypingEnsurePlayer(p.id, p.name)).filter(p => !p.left);
    if (active.length && active.every(p => p.done)) {
        mpTypingShowVersusResult();
    }
}

function mpTypingFinish(wpm) {
    if (mpTyping.mode === '1v1') {
        const me = mpTypingEnsurePlayer(mpTyping.localId);
        me.score = score;
        me.words = wordsCompleted;
        me.wpm = wpm;
        me.done = true;
        CGMP.send('done', { score, words: wordsCompleted, wpm });
        mpTypingRefreshHud();
        mpTypingCheckAllDone();
        if (!mpTyping.resultShown) {
            showFeedback('Finished! Waiting for other players…');
            if (mode === 'zen') {
                clearTimeout(mpTyping.finishTimer);
                mpTyping.finishTimer = setTimeout(() => {
                    if (CGMP.isActive() && state === 'over') mpTypingShowVersusResult();
                }, 2500);
            }
        }
    } else if (!mpTyping.resultShown) {
        mpTyping.resultShown = true;
        const won = score >= mpTyping.coopTarget;
        CGMP.showResult({
            outcome: won ? 'coop-win' : 'coop-loss',
            title: won ? 'Relay Target Cleared!' : 'Time Up!',
            subtitle: `Team cleared ${wordsCompleted} words in 60s (${mpTyping.playerCount}P)`,
            stats: [
                { label: 'Team Score', value: score.toLocaleString() },
                { label: 'Target', value: mpTyping.coopTarget.toLocaleString() }
            ]
        });
    }
}

if (window.CGMP) {
    CGMP.register({
        id: 'typingrush',
        name: 'Typing Rush',
        href: 'wordGames/typingrush.html',
        maxPlayers: 4,
        modes: [
            { id: '1v1', label: '2–4P Speed Race', desc: 'Identical word stream — race for the highest score & WPM' },
            { id: 'coop', label: '2–4P Co-op Relay', desc: 'Pass the baton round-robin word-by-word on a shared 60s clock' }
        ],
        options: [
            { id: 'format', label: 'Format (Race)', choices: [
                { value: 'zen', label: '60s Sprint' },
                { value: 'sudden', label: 'Sudden Death' }
            ], default: 'zen' }
        ],
        onStart(ctx) {
            clearTimeout(mpTyping.finishTimer);
            mpTyping.mode = ctx.mode;
            mpTyping.rng = CGMP.createRng(ctx.seed);
            mpTyping.roster = mpTypingGetRoster(ctx);
            mpTyping.localId = ctx.localId || (ctx.isHost ? 'host' : 'local');
            mpTyping.playerIndex = typeof ctx.playerIndex === 'number' ? ctx.playerIndex : (ctx.isHost ? 0 : 1);
            mpTyping.playerCount = ctx.playerCount || mpTyping.roster.length || 2;
            mpTyping.byId = {};
            mpTyping.roster.forEach(p => mpTypingEnsurePlayer(p.id, p.name));
            mpTypingEnsurePlayer(mpTyping.localId, ctx.localPlayer ? ctx.localPlayer.name : 'You');
            mpTyping.relayTurn = 0;
            mpTyping.hasBaton = ctx.mode === '1v1' ? true : (mpTyping.playerIndex === 0);
            mpTyping.coopTarget = 1600 + mpTyping.playerCount * 150;
            mpTyping.resultShown = false;

            const chosenMode = ctx.mode === 'coop' ? 'zen' : (ctx.options.format === 'sudden' ? 'sudden' : 'zen');
            startGame(chosenMode).then(() => {
                if (ctx.mode === 'coop') {
                    const firstP = mpTypingGetBatonPlayer();
                    showFeedback(mpTyping.hasBaton ? 'Relay started — YOUR turn to type!' : `Relay started — ${firstP ? firstP.name : 'Host'} types first!`);
                }
                mpTypingRefreshHud();
            });
        },
        onMessage(type, payload, ctx, fromPeerId) {
            const sid = fromPeerId || 'peer';
            if (type === 'progress' && payload) {
                const p = mpTypingEnsurePlayer(sid);
                p.score = payload.score || 0;
                p.words = payload.words || 0;
                p.wpm = payload.wpm || 0;
                mpTypingRefreshHud();
            } else if (type === 'done' && payload) {
                const p = mpTypingEnsurePlayer(sid);
                p.score = payload.score || p.score;
                p.words = payload.words || p.words;
                p.wpm = payload.wpm || p.wpm;
                p.done = true;
                mpTypingRefreshHud();
                mpTypingCheckAllDone();
            } else if (type === 'relay_pass' && payload && state === 'playing') {
                const sender = mpTypingEnsurePlayer(sid);
                sender.words += 1;
                sender.score += (payload.gain || 0);
                score = payload.score || score;
                wordsCompleted = payload.words || wordsCompleted;
                tier = payload.tier || tier;
                wordsInTier = payload.wordsInTier || 0;
                if (typeof payload.relayTurn === 'number') {
                    mpTyping.relayTurn = payload.relayTurn;
                } else {
                    mpTyping.relayTurn++;
                }
                currentWord = payload.nextWord || pickWord();
                const batonP = mpTypingGetBatonPlayer();
                mpTyping.hasBaton = Boolean(batonP && batonP.id === mpTyping.localId);
                lock = false;
                renderWord();
                renderHUD();
                playSfx('pop');
                if (mpTyping.hasBaton) {
                    showFeedback('Your turn! Type fast!');
                    focusInput();
                } else {
                    showFeedback(`${batonP ? batonP.name : 'Teammate'} is typing…`);
                }
                mpTypingRefreshHud();
            }
        },
        onPeerLeave(ctx) {
            const nextRoster = mpTypingGetRoster(ctx);
            const stillHere = new Set(nextRoster.map(p => p.id));
            Object.keys(mpTyping.byId).forEach(id => {
                if (!stillHere.has(id)) {
                    mpTyping.byId[id].left = true;
                    mpTyping.byId[id].done = true;
                }
            });
            mpTyping.roster = nextRoster;
            mpTyping.playerCount = (ctx && ctx.playerCount) || nextRoster.length || 1;
            if (ctx && typeof ctx.playerIndex === 'number') mpTyping.playerIndex = ctx.playerIndex;
            if (mpTyping.mode === 'coop' && state === 'playing') {
                const batonP = mpTypingGetBatonPlayer();
                mpTyping.hasBaton = Boolean(batonP && batonP.id === mpTyping.localId);
                if (mpTyping.hasBaton) {
                    showFeedback('Teammate left — your turn to type!');
                    focusInput();
                }
            }
            mpTypingRefreshHud();
            mpTypingCheckAllDone();
        },
        onExit() {
            clearTimeout(mpTyping.finishTimer);
            resetToMenu();
        }
    });
}
