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

// ---- i18n helpers ----
function i18n() {
    return window.CGI18n || null;
}

function getLang() {
    const api = i18n();
    return api && typeof api.getLang === 'function' ? api.getLang() : 'en';
}

function isBs() {
    return getLang() === 'bs';
}

function t(key, fallback, params) {
    const api = i18n();
    if (api && typeof api.t === 'function') return api.t(key, fallback, params);
    let out = fallback || key;
    if (params && typeof params === 'object') {
        out = out.replace(/\{(\w+)\}/g, (_, k) => (params[k] != null ? String(params[k]) : '{' + k + '}'));
    }
    return out;
}

function fmtNum(n) {
    const api = i18n();
    if (api && typeof api.formatNumber === 'function') return api.formatNumber(n);
    return Number(n).toLocaleString();
}

function foldChar(ch) {
    const api = i18n();
    if (api && typeof api.fold === 'function') return api.fold(ch);
    return String(ch).toLowerCase()
        .replace(/đ/g, 'd')
        .replace(/[čć]/g, 'c')
        .replace(/š/g, 's')
        .replace(/ž/g, 'z');
}

function isValidChar(ch) {
    return isBs() ? /^[a-zčćđšž]$/.test(ch) : /^[a-z]$/.test(ch);
}

// ---- Config ----
const DATA_URL_EN = '../data/typingrush_words.json';
const DATA_URL_BS = '../data/typingrush_words_bs.json';
const HIGHSCORE_KEY = 'typingrush_highscore';
const STATS_KEY = 'typingrush_stats';
const FORGIVING_KEY = 'typingrush_forgiving_diacritics';
const TIER_COUNT = 12;
const WORDS_PER_TIER = 3;
const START_LIVES = 3;
const MAX_LIVES = 5;
const EXTRA_LIFE_EVERY = 8;
const ZEN_DURATION_MS = 60000;

const KEYBOARD_LAYOUTS = {
    en: [
        ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
        ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
        ['z', 'x', 'c', 'v', 'b', 'n', 'm']
    ],
    bs: [
        ['q', 'w', 'e', 'r', 't', 'z', 'u', 'i', 'o', 'p', 'š', 'đ'],
        ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'č', 'ć'],
        ['y', 'x', 'c', 'v', 'b', 'n', 'm', 'ž']
    ]
};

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
    diacriticToggleBtn: document.getElementById('diacritic-toggle-btn'),
    diacriticToggleLabel: document.getElementById('diacritic-toggle-label'),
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
    shareBtn: document.getElementById('share-btn'),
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
const WORD_TIERS_CACHE = { en: null, bs: null };
let forgivingDiacritics = true;
try {
    const savedForgiving = localStorage.getItem(FORGIVING_KEY);
    if (savedForgiving === '0' || savedForgiving === 'false') forgivingDiacritics = false;
} catch (e) { /* ignore */ }
let lastRunWpm = 0;
let lastRunAcc = 100;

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

const FALLBACK_TIERS_BS = [
    ['dan', 'san', 'mir', 'rad', 'dom', 'put', 'sat', 'med', 'led', 'sir', 'luk', 'vuk', 'lav', 'noć', 'čaj'],
    ['kuća', 'voda', 'nebo', 'grad', 'most', 'brod', 'šuma', 'kiša', 'zima', 'ljeto', 'kruh', 'ruka', 'noga', 'srce', 'ključ'],
    ['sunce', 'oblak', 'rijeka', 'jezero', 'vjetar', 'snijeg', 'cvijet', 'jabuka', 'knjiga', 'pjesma', 'škola', 'ljubav', 'sreća', 'hljeb', 'tijelo'],
    ['planina', 'dolina', 'priroda', 'proljeće', 'mjesec', 'zvijezda', 'svjetlo', 'vrijeme', 'jutro', 'večera', 'društvo', 'pomoći', 'čitati', 'pisati', 'učiti'],
    ['prijatelj', 'porodica', 'komšija', 'putnik', 'sloboda', 'pravda', 'znanje', 'kultura', 'muzika', 'film', 'pozorište', 'zdravlje', 'odmor', 'izlet', 'kafa'],
    ['prozor', 'stolica', 'tanjir', 'kašika', 'viljuška', 'džezva', 'fildžan', 'čaršija', 'ćuprija', 'sevdah', 'baklava', 'somun', 'burek', 'sirnica', 'ćevapi'],
    ['učitelj', 'profesor', 'doktor', 'inženjer', 'arhitekta', 'slikar', 'glumac', 'pjevač', 'novinar', 'pisac', 'pjesnik', 'pilot', 'mornar', 'vozač', 'pekar'],
    ['biblioteka', 'univerzitet', 'gimnazija', 'učionica', 'udžbenik', 'bilježnica', 'rječnik', 'rečenica', 'gramatika', 'pravopis', 'historija', 'geografija', 'biologija', 'fizika', 'hemija'],
    ['matematika', 'geometrija', 'astronomija', 'tehnologija', 'računar', 'tastatura', 'internet', 'algoritam', 'program', 'satelit', 'teleskop', 'galaksija', 'planeta', 'svemir', 'orbita'],
    ['razumijevanje', 'odgovornost', 'samostalnost', 'kreativnost', 'inspiracija', 'solidarnost', 'tolerancija', 'ravnopravnost', 'dostojanstvo', 'prijateljstvo', 'gostoprimstvo', 'zadovoljstvo', 'raspoloženje', 'samopouzdanje', 'znatiželja'],
    ['književnost', 'arhitektura', 'građevinarstvo', 'elektrotehnika', 'informatika', 'programiranje', 'komunikacija', 'organizacija', 'civilizacija', 'demokratija', 'diplomatija', 'ekonomija', 'poduzetništvo', 'računovodstvo', 'infrastruktura'],
    ['meteorologija', 'enciklopedija', 'trigonometrija', 'termodinamika', 'mikrobiologija', 'okeanografija', 'fizioterapija', 'rehabilitacija', 'kardiologija', 'stomatologija', 'digitalizacija', 'automatizacija', 'modernizacija', 'gradonačelnik', 'prijestolnica']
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
async function ensureWords(targetLang) {
    const lang = targetLang || getLang();
    if (WORD_TIERS_CACHE[lang]) {
        WORD_TIERS = WORD_TIERS_CACHE[lang];
        return;
    }
    const url = lang === 'bs' ? DATA_URL_BS : DATA_URL_EN;
    try {
        const res = await fetch(url);
        if (res.ok) {
            const data = await res.json();
            if (data && Array.isArray(data.tiers) && data.tiers.length === TIER_COUNT) {
                WORD_TIERS_CACHE[lang] = data.tiers.map(tierArr => tierArr.map(w => w.toLocaleLowerCase(lang)));
            }
        }
    } catch (e) { /* fallback */ }
    if (!WORD_TIERS_CACHE[lang]) {
        WORD_TIERS_CACHE[lang] = (lang === 'bs' ? FALLBACK_TIERS_BS : FALLBACK_TIERS).slice();
    }
    if (getLang() === lang) {
        WORD_TIERS = WORD_TIERS_CACHE[lang];
    }
}

// ---- Virtual Keyboard & Diacritic Toggle ----
function renderKeyboard() {
    if (!els.keyboard) return;
    const lang = isBs() ? 'bs' : 'en';
    const rows = KEYBOARD_LAYOUTS[lang];
    els.keyboard.classList.toggle('bs-layout', lang === 'bs');
    els.keyboard.innerHTML = '';
    for (const row of rows) {
        const rowEl = document.createElement('div');
        rowEl.className = 'key-row';
        for (const k of row) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'key';
            btn.dataset.key = k;
            btn.textContent = k.toLocaleUpperCase(lang);
            rowEl.appendChild(btn);
        }
        els.keyboard.appendChild(rowEl);
    }
}

function updateDiacriticToggleUI() {
    if (!els.diacriticToggleBtn) return;
    const show = isBs();
    els.diacriticToggleBtn.style.display = show ? 'inline-flex' : 'none';
    if (!show) return;
    els.diacriticToggleBtn.classList.toggle('active-toggle', forgivingDiacritics);
    els.diacriticToggleBtn.setAttribute('aria-pressed', forgivingDiacritics ? 'true' : 'false');
    if (els.diacriticToggleLabel) {
        els.diacriticToggleLabel.textContent = forgivingDiacritics
            ? t('typingrush.diacritic_on', 'Č/Ć→C: On')
            : t('typingrush.diacritic_off', 'Č/Ć→C: Off');
    }
    els.diacriticToggleBtn.title = forgivingDiacritics
        ? t('typingrush.diacritic_on_tip', 'Forgiving input ON: c matches č/ć, d→đ, s→š, z→ž (exact letters always work)')
        : t('typingrush.diacritic_off_tip', 'Strict input ON: exact Bosnian letters č, ć, đ, š, ž required');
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
    els.scoreVal.textContent = fmtNum(score);
    els.bestVal.textContent = fmtNum(bestScore);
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
        rush: {
            tag: t('typingrush.mode_rush', 'Rush 3-Lives'),
            hud: t('typingrush.hud_mode_rush', 'Rush')
        },
        zen: {
            tag: t('typingrush.mode_zen_tag', 'Zen 60s Sprint'),
            hud: t('typingrush.mode_zen', 'Zen 60s')
        },
        sudden: {
            tag: t('typingrush.mode_sudden', 'Sudden Death'),
            hud: t('typingrush.hud_mode_sudden', 'Sudden')
        }
    };
    const info = labels[mode] || labels.rush;
    els.modeTag.textContent = info.tag;
    els.modeTag.className = 'mode-tag ' + mode;
    els.hudMode.textContent = info.hud;
}

function renderWord() {
    const len = currentWord.length;
    const lang = getLang();
    els.wordTiles.className = 'word-tiles' + (len > 11 ? ' len12' : len > 8 ? ' len9' : '');
    els.wordTiles.innerHTML = '';
    for (let i = 0; i < len; i++) {
        const tile = document.createElement('div');
        tile.className = 'word-tile' + (i === 0 ? ' active' : '');
        tile.textContent = currentWord[i].toLocaleUpperCase(lang);
        els.wordTiles.appendChild(tile);
    }
    progress = 0;
    mistakeThisWord = false;
}

function pickWord() {
    const fallbackPool = isBs() ? FALLBACK_TIERS_BS : FALLBACK_TIERS;
    const bucket = (WORD_TIERS && WORD_TIERS[tier - 1]) || fallbackPool[tier - 1];
    if (!bucket || bucket.length === 0) return isBs() ? 'rijec' : 'type';
    let w = '';
    let guard = 0;
    do {
        w = bucket[Math.floor(Math.random() * bucket.length)];
        guard++;
    } while (w === currentWord && bucket.length > 1 && guard < 20);
    return w.toLocaleLowerCase(getLang());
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

// ---- Input Handling ----
function handleChar(ch) {
    if (state !== 'playing' || lock) return;
    if (!isValidChar(ch)) return;

    totalKeys++;
    const expected = currentWord[progress] || '';
    const tiles = els.wordTiles.children;
    const isExact = ch === expected;
    const isForgiven = !isExact && isBs() && forgivingDiacritics &&
        expected !== foldChar(expected) && ch === foldChar(expected);

    if (isExact || isForgiven) {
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
            showFeedback(t('typingrush.fb_typo', 'Typo — combo reset!'), true);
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

    if (score > bestScore) {
        bestScore = score;
        try { localStorage.setItem(HIGHSCORE_KEY, String(bestScore)); } catch (e) { /* ignore */ }
    }

    maxTierReached = Math.max(maxTierReached, tier);
    renderHUD();
    floatScore('+' + fmtNum(gain) + (combo >= 5 ? ' 🔥' : ''));
    playSfx(combo > 0 && combo % 5 === 0 ? 'combo' : 'correct', combo > 0 && combo % 5 === 0 ? { step: Math.floor(combo / 5) - 1 } : undefined);

    let extraMsg = '';
    if (mode === 'rush' && wordsCompleted % EXTRA_LIFE_EVERY === 0 && lives < MAX_LIVES) {
        lives++;
        renderHearts();
        playSfx('xp');
        extraMsg = ' ' + t('typingrush.fb_extra_life', '♥ Extra life!');
    }

    if (wordsInTier >= WORDS_PER_TIER && tier < TIER_COUNT) {
        tier++;
        wordsInTier = 0;
        playSfx('xp');
        showFeedback(t('typingrush.fb_tier_up', '⚡ Tier {tier} — faster words!', { tier }) + extraMsg);
    } else if (combo > 0 && combo % 5 === 0) {
        showFeedback(t('typingrush.fb_combo', '🔥 {combo}× Combo Streak!', { combo }) + extraMsg);
    } else {
        showFeedback(t('typingrush.fb_nice', 'Nice! ✨') + extraMsg);
    }

    clearTimeout(transitionTimer);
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
    const msg = {
        timeout: t('typingrush.fb_timeout', "Time's up! -1 ♥"),
        wrong: t('typingrush.fb_wrong', 'Wrong letter! -1 ♥'),
        skip: t('typingrush.fb_skip_life', 'Skipped! -1 ♥')
    };
    showFeedback(msg[reason] || t('typingrush.fb_oops', 'Oops! -1 ♥'), true);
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
    mistakeThisWord = true;
    combo = 0;
    renderHUD();
    if (mode === 'rush' || mode === 'sudden') {
        loseLife('skip');
        if (state === 'over') return;
    } else {
        playSfx('move');
        showFeedback(t('typingrush.fb_skipped', 'Skipped.'), true);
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

function endGame() {
    state = 'over';
    stopTimer();
    clearTimeout(transitionTimer);
    els.wordArea.classList.remove('blurred');
    els.pauseOverlay.classList.remove('active');

    const { wpm, acc } = computeLiveMetrics();
    lastRunWpm = wpm;
    lastRunAcc = acc;
    const isNewBest = score > startBest;
    try { localStorage.setItem(HIGHSCORE_KEY, String(bestScore)); } catch (e) { /* ignore */ }
    saveStats(wpm, acc);

    renderGameOverValues(isNewBest);

    els.wordTiles.classList.remove('len9', 'len12');
    els.feedback.textContent = '';
    els.gameoverOverlay.classList.add('active');
    playSfx(mode === 'zen' ? 'win' : 'fail');
}

function renderGameOverValues(isNewBest) {
    els.goTitle.textContent = mode === 'zen'
        ? t('typingrush.go_zen_complete', '60s Sprint Complete!')
        : t('typingrush.go_game_over', 'Game Over');
    els.goScore.textContent = fmtNum(score);
    els.goWords.textContent = String(wordsCompleted);
    els.goTier.textContent = maxTierReached + '/' + TIER_COUNT;
    els.goWpm.textContent = String(lastRunWpm);
    els.goAcc.textContent = lastRunAcc + '%';
    els.goCombo.textContent = '×' + Math.max(largestCombo, 1);
    els.goBest.textContent = fmtNum(bestScore);
    if (typeof isNewBest === 'boolean') {
        els.goNewBest.classList.toggle('hidden', !isNewBest);
    }
}

function shareRun() {
    const modeName = mode === 'zen'
        ? t('typingrush.mode_zen', 'Zen 60s')
        : mode === 'sudden'
            ? t('typingrush.mode_sudden', 'Sudden Death')
            : t('typingrush.mode_rush', 'Rush 3-Lives');
    const langTag = isBs() ? 'BS' : 'EN';
    const text = t(
        'typingrush.share_text',
        '⌨️ Typing Rush ({lang} · {mode})\nScore: {score} | {words} words | Tier {tier}/12\n⚡ {wpm} WPM · 🎯 {acc}% · 🔥 ×{combo}',
        {
            lang: langTag,
            mode: modeName,
            score: fmtNum(score),
            words: wordsCompleted,
            tier: maxTierReached,
            wpm: lastRunWpm,
            acc: lastRunAcc,
            combo: Math.max(largestCombo, 1)
        }
    );
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => {
            showToast(t('typingrush.toast_copied', 'Result copied to clipboard!'));
        }).catch(() => {
            showToast(t('typingrush.toast_copy_fail', 'Could not copy result.'));
        });
    } else {
        showToast(t('typingrush.toast_copy_fail', 'Could not copy result.'));
    }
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
    els.statBestScore.textContent = fmtNum(Math.max(s.bestScore || 0, bestScore));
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
    els.feedback.textContent = t('typingrush.ready', 'Ready when you are…');
    updateTimerBar(1);
    renderHUD();
    renderHearts();
}

// ---- Visibility Auto-Pause ----
document.addEventListener('visibilitychange', () => {
    if (state === 'playing' && document.hidden) {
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
if (els.shareBtn) els.shareBtn.addEventListener('click', shareRun);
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

if (els.diacriticToggleBtn) {
    els.diacriticToggleBtn.addEventListener('click', () => {
        forgivingDiacritics = !forgivingDiacritics;
        try { localStorage.setItem(FORGIVING_KEY, forgivingDiacritics ? '1' : '0'); } catch (e) { /* ignore */ }
        updateDiacriticToggleUI();
        showToast(forgivingDiacritics
            ? t('typingrush.toast_diacritic_on', 'Forgiving diacritics ON (c→č/ć, d→đ, s→š, z→ž)')
            : t('typingrush.toast_diacritic_off', 'Strict Bosnian diacritics ON'));
        playSfx('click');
        focusInput();
    });
}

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

// ---- On-screen Keyboard (delegated for dynamic EN/BS layouts) ----
els.keyboard.addEventListener('pointerdown', e => {
    if (e.target.closest('.key')) e.preventDefault();
});
els.keyboard.addEventListener('click', e => {
    const btn = e.target.closest('.key');
    if (!btn || state !== 'playing') return;
    btn.classList.add('pressed');
    setTimeout(() => btn.classList.remove('pressed'), 120);
    handleChar(btn.dataset.key);
    focusInput();
});

els.skipBtn.addEventListener('click', () => {
    if (state === 'playing') { skipWord(); focusInput(); }
});

// ---- Physical / Mobile Keyboard ----
window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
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

    if (k === 'Enter' && (state === 'idle' || state === 'over')) {
        startGame(mode);
        return;
    }
    if (k === ' ') {
        if (state === 'playing') { e.preventDefault(); skipWord(); }
        return;
    }
    if (state === 'playing' && k.length === 1) {
        const lc = k.toLocaleLowerCase(getLang());
        if (isValidChar(lc)) {
            lastKeyProcess = Date.now();
            handleChar(lc);
        }
    }
});

els.keyCapture.addEventListener('input', () => {
    const v = els.keyCapture.value;
    els.keyCapture.value = '';
    if (!v) return;
    if (Date.now() - lastKeyProcess < 120) return;
    const lang = getLang();
    for (const ch of v) {
        const lc = ch.toLocaleLowerCase(lang);
        if (isValidChar(lc)) handleChar(lc);
    }
});

document.body.addEventListener('click', e => {
    if (state === 'playing' && !e.target.closest('.cg-overlay')) focusInput();
});

// ---- Language Change Integration ----
async function handleLangChange(nextLang) {
    renderKeyboard();
    updateDiacriticToggleUI();
    renderModeTag();
    renderHUD();
    if (state === 'idle') {
        els.feedback.textContent = t('typingrush.ready', 'Ready when you are…');
    } else if (state === 'over') {
        renderGameOverValues();
    }
    if (els.statsModal.classList.contains('active')) {
        els.statBestScore.textContent = fmtNum(Math.max(
            (function () {
                try { return (JSON.parse(localStorage.getItem(STATS_KEY) || 'null') || {}).bestScore || 0; } catch (e) { return 0; }
            })(),
            bestScore
        ));
    }
    await ensureWords(nextLang);
    if (state === 'playing' || state === 'paused') {
        currentWord = pickWord();
        renderWord();
        if (state === 'playing' && mode !== 'zen') {
            startTimer();
        }
    }
}

if (i18n() && typeof i18n().onLangChange === 'function') {
    i18n().onLangChange((nextLang) => {
        handleLangChange(nextLang);
    });
}

// ---- Init ----
renderKeyboard();
updateDiacriticToggleUI();
els.bestVal.textContent = fmtNum(bestScore);
renderModeTag();
renderHearts();
renderHUD();
ensureWords();
