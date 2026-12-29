// ============================================================
//  Fact or Bluff — The Book of Myths
//  Tabletop 3D Book + Page Turns + Relaxed Reading Pace + 2-4P CGMP
// ============================================================

const DATA_URL = '../data/factorbluff_data.json';
const STORAGE_STATS = 'factorbluff_stats';
const STORAGE_DAILY = 'factorbluff_daily_state';
const STORAGE_HUB_HIGH = 'factorbluff_highscore';
const DAILY_TOTAL = 10;          // 10 seeded entries in Daily Chapter (no timer rush!)
const BLITZ_DURATION = 90;       // Relaxed 90s clock (pauses while reading explanations!)
const SURVIVAL_CARD_TIME = 20;   // Generous 20s per page in Survival
const SURVIVAL_MAX_LIVES = 3;
const READ_AUTO_ADVANCE_MS = 3200; // Unhurried reading pause (or press Space / Next Page anytime)

// ---------------- Fallback Bank (used only if JSON fetch is unavailable) ----------------
const FALLBACK_CLAIMS = [
    { cat: 'Nature', text: 'Bananas are botanically classified as berries, while strawberries are not.', isFact: true, why: 'Bananas develop from a single ovary; strawberries are accessory fruits.' },
    { cat: 'Nature', text: 'Goldfish can only remember things for about three seconds.', isFact: false, why: 'Bluff! Studies show goldfish can retain memories and training for months.' },
    { cat: 'Space', text: 'A day on Venus is longer than a year on Venus.', isFact: true, why: 'Venus takes ~243 Earth days to rotate once, but only ~225 Earth days to orbit the Sun.' },
    { cat: 'Space', text: 'Mercury is the hottest planet in our Solar System because it is closest to the Sun.', isFact: false, why: 'Bluff! Venus is much hotter (~465°C) due to its runaway greenhouse atmosphere.' },
    { cat: 'History', text: 'Cleopatra lived closer in time to the invention of the iPhone than to the building of the Great Pyramid.', isFact: true, why: 'The Great Pyramid was built ~2560 BC, Cleopatra lived ~30 BC, and the iPhone launched in 2007.' },
    { cat: 'History', text: 'Vikings routinely wore horned helmets into battle.', isFact: false, why: 'Bluff! Horned helmets were popularized by 19th-century opera costumes.' },
    { cat: 'Geography', text: 'Africa is the only continent located in all four hemispheres.', isFact: true, why: 'Both the Equator and the Prime Meridian pass through Africa.' },
    { cat: 'Geography', text: 'The Amazon River has more than 40 bridges crossing its main channel.', isFact: false, why: 'Bluff! Zero bridges cross the main channel of the Amazon River.' },
    { cat: 'Gaming', text: 'Pac-Man’s original Japanese name was "Puck-Man."', isFact: true, why: 'Midway renamed it Pac-Man in North America so vandals wouldn’t scratch the P into an F.' },
    { cat: 'Gaming', text: 'Tetris was invented in Japan by a Nintendo engineer.', isFact: false, why: 'Bluff! Alexey Pajitnov created Tetris in the Soviet Union in 1984.' }
];

const FALLBACK_SPOT_THE_LIE = [
    {
        items: [
            { text: 'Honey can remain edible for thousands of years.', isLie: false },
            { text: 'A group of crows is called a murder.', isLie: false },
            { text: 'Bulls are enraged specifically by the color red.', isLie: true }
        ],
        why: 'Bulls are red-green colorblind—they react to the motion of the cape.'
    },
    {
        items: [
            { text: 'Venus spins in the opposite direction of Earth.', isLie: false },
            { text: 'Jupiter’s Great Red Spot is a giant storm.', isLie: false },
            { text: 'Mars has three natural moons.', isLie: true }
        ],
        why: 'Mars has only two moons: Phobos and Deimos.'
    },
    {
        items: [
            { text: 'Japan’s bullet trains are called Shinkansen.', isLie: false },
            { text: 'Switzerland has four official national languages.', isLie: false },
            { text: 'Sydney is the official capital city of Australia.', isLie: true }
        ],
        why: 'Canberra—not Sydney—is the capital of Australia.'
    }
];

let CLAIMS = FALLBACK_CLAIMS.slice();
let SPOT_THE_LIE = FALLBACK_SPOT_THE_LIE.slice();

const dataReadyPromise = fetch(DATA_URL)
    .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
    })
    .then(data => {
        if (data && Array.isArray(data.claims) && data.claims.length > 0) {
            CLAIMS = data.claims;
        }
        if (data && Array.isArray(data.spotTheLie) && data.spotTheLie.length > 0) {
            SPOT_THE_LIE = data.spotTheLie;
        }
    })
    .catch(err => {
        console.warn('[Fact or Bluff] Could not load external JSON, using fallback bank:', err);
    });

// ---------------- Sound & Motion ----------------
function isMotionOn() {
    return !window.CG || window.CG.getTheme().motion === 'on';
}
function isAudioMuted() {
    if (window.CG && typeof window.CG.isMuted === 'function') return window.CG.isMuted();
    return false;
}
const Sound = {
    play(type) {
        if (isAudioMuted()) return;
        if (window.CG && typeof window.CG.sfx === 'function') window.CG.sfx(type);
    },
    click() { this.play('click'); },
    correct() { this.play('correct'); },
    wrong() { this.play('wrong'); },
    bonus() { this.play('combo'); },
    win() { this.play('win'); },
    fail() { this.play('fail'); }
};

function syncHubHigh(val) {
    if (isMpActive()) return;
    try { localStorage.setItem(STORAGE_HUB_HIGH, String(Math.max(0, Number(val) || 0))); } catch (e) { /* ignore */ }
}

// ---------------- Multiplayer State ----------------
const mpState = {
    active: false,
    mode: 'blitz',
    ctx: null,
    rng: null,
    localId: 'host',
    players: {},
    playerOrder: [],
    finished: false
};
function isMpActive() {
    return Boolean(mpState.active || (window.CGMP && typeof window.CGMP.isActive === 'function' && window.CGMP.isActive()));
}

// ---------------- Game State ----------------
let gameMode = 'daily'; // 'daily' | 'blitz' | 'survival'
let dailyResults = [];  // array of booleans for today's 10-entry Daily Chapter
let runActive = false;
let locked = false;       // true while reading explanation or turning page
let isTurningPage = false;
let canAdvanceNow = false;
let inBonusRound = false;
let pageNumber = 1;

let score = 0;
let displayedScore = 0;
let scoreAnimId = null;
let streak = 0;
let bestRunStreak = 0;
let lastComboMult = 1;
let lives = SURVIVAL_MAX_LIVES;
let lastRenderedLives = SURVIVAL_MAX_LIVES;
let bonusProgress = 0;
let claimsAnswered = 0;
let claimsCorrect = 0;
let liesSpottedRun = 0;

let deck = [];
let deckCursor = 0;
let lieDeck = [];
let lieCursor = 0;
let currentClaim = null;
let currentLieTrio = null;

let timeLeft = BLITZ_DURATION;
let timeTotal = BLITZ_DURATION;
let timerInterval = null;
let autoTurnTimer = null;

let stats = loadStats();
syncHubHigh(stats.bestScore);

// ---------------- DOM ----------------
const tableTopBar = document.getElementById('table-top-bar');
const dailyProgressBar = document.getElementById('daily-progress-bar');
const dailyBarLabel = document.getElementById('daily-bar-label');
const dailyPipsEl = document.getElementById('daily-pips');
const dailyBarCount = document.getElementById('daily-bar-count');
const runTimerBar = document.getElementById('run-timer-bar');
const timerPausedTag = document.getElementById('timer-paused-tag');
const runHudPill = document.getElementById('run-hud-pill');
const scoreVal = document.getElementById('score-val');
const comboBadge = document.getElementById('combo-badge');
const statBestScore = document.getElementById('stat-best-score');
const hudStreak = document.getElementById('hud-streak');
const livesRow = document.getElementById('lives-row');

const pickDaily = document.getElementById('pick-daily');
const pickBlitz = document.getElementById('pick-blitz');
const pickSurvival = document.getElementById('pick-survival');
const coverKickerEl = document.getElementById('cover-kicker');
const coverSubEl = document.getElementById('cover-sub');
const coverOpenCtaEl = document.getElementById('cover-open-cta');
const dailySharePreviewEl = document.getElementById('daily-share-preview');
const dailyCountdownNoteEl = document.getElementById('daily-countdown-note');
const btnShareGame = document.getElementById('btn-share-game');
const btnPlayAgain = document.getElementById('btn-play-again');

const bookSceneEl = document.getElementById('book-scene');
const bookRigEl = document.getElementById('book-rig');
const closedBookBtn = document.getElementById('closed-book');
const closedHintLine = document.getElementById('closed-hint-line');
const leftPageHold = document.getElementById('left-page-hold');
const pageFlipper = document.getElementById('page-flipper');
const pageFlipperFront = document.getElementById('page-flipper-front');
const pageFlipperBack = document.getElementById('page-flipper-back');
const bookPageLeft = document.querySelector('.book-page-left');
const bookPageRight = document.querySelector('.book-page-right');

const timerFill = document.getElementById('timer-fill');
const timerNum = document.getElementById('timer-num');
const bonusPipsEl = document.getElementById('bonus-pips');

const claimCat = document.getElementById('claim-cat');
const pageNumLeft = document.getElementById('page-num-left');
const pageNumRight = document.getElementById('page-num-right');
const rightPageTitle = document.getElementById('right-page-title');
const claimText = document.getElementById('claim-text');
const verdictStamp = document.getElementById('verdict-stamp');

const fbActions = document.getElementById('fb-actions');
const btnFact = document.getElementById('btn-fact');
const btnBluff = document.getElementById('btn-bluff');
const lieBonusWrap = document.getElementById('lie-bonus-wrap');
const lieChoicesEl = document.getElementById('lie-choices');

const explainBox = document.getElementById('explain-box');
const btnNextPage = document.getElementById('btn-next-page');
const pageHintFooter = document.getElementById('page-hint-footer');

const gameoverModal = document.getElementById('gameover-modal');
const statsModal = document.getElementById('stats-modal');
const helpModal = document.getElementById('help-modal');

// ---------------- Utilities ----------------
function shuffleWithRng(arr, rng = Math.random) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function yesterdayKey() {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getDailyNumber() {
    const epoch = Date.UTC(2026, 0, 1);
    const now = new Date();
    const utcToday = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.max(1, Math.floor((utcToday - epoch) / 86400000) + 1);
}

function createSeededRng(seedStr) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < seedStr.length; i++) {
        h ^= seedStr.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    let a = h >>> 0;
    return function () {
        a |= 0;
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function loadDailyState() {
    try {
        const raw = JSON.parse(localStorage.getItem(STORAGE_DAILY) || 'null');
        if (raw && raw.date === todayKey()) return raw;
    } catch (e) { /* ignore */ }
    return null;
}

function saveDailyState(completed = false) {
    if (gameMode !== 'daily' || isMpActive()) return;
    try {
        localStorage.setItem(STORAGE_DAILY, JSON.stringify({
            date: todayKey(),
            results: dailyResults,
            score,
            bestRunStreak,
            completed
        }));
    } catch (e) { /* ignore */ }
}

function formatMidnightCountdown() {
    const now = new Date();
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const diff = Math.max(0, tomorrow - now);
    const h = String(Math.floor(diff / 3600000)).padStart(2, '0');
    const m = String(Math.floor((diff % 3600000) / 60000)).padStart(2, '0');
    const s = String(Math.floor((diff % 60000) / 1000)).padStart(2, '0');
    return `${h}:${m}:${s}`;
}

function renderDailyPips() {
    if (!dailyPipsEl) return;
    dailyPipsEl.innerHTML = '';
    for (let i = 0; i < DAILY_TOTAL; i++) {
        const pip = document.createElement('span');
        let cls = 'daily-pip';
        if (i < dailyResults.length) cls += dailyResults[i] ? ' ok' : ' miss';
        else if (i === dailyResults.length) cls += ' current';
        pip.className = cls;
        dailyPipsEl.appendChild(pip);
    }
    if (dailyBarLabel) dailyBarLabel.textContent = `Daily #${getDailyNumber()}`;
    if (dailyBarCount) dailyBarCount.textContent = `${Math.min(DAILY_TOTAL, dailyResults.length + 1)} / ${DAILY_TOTAL}`;
}

function updateClosedCoverText() {
    if (!coverKickerEl || !coverSubEl || !coverOpenCtaEl) return;
    const saved = loadDailyState();
    if (gameMode === 'daily') {
        coverKickerEl.textContent = `Daily Chapter #${getDailyNumber()}`;
        if (saved && saved.completed) {
            const right = (saved.results || []).filter(Boolean).length;
            coverSubEl.textContent = `Today’s chapter complete (${right}/${DAILY_TOTAL})! Next chapter unlocks in ${formatMidnightCountdown()}.`;
            coverOpenCtaEl.innerHTML = '<i class="fa-solid fa-square-poll-vertical"></i> View Daily Score';
        } else {
            coverSubEl.textContent = '10 daily mythbuster entries—no timer rush. Press the cover to open the tome.';
            coverOpenCtaEl.innerHTML = '<i class="fa-solid fa-book-open"></i> Open Daily';
        }
    } else if (gameMode === 'blitz') {
        coverKickerEl.textContent = '90-Second Blitz';
        coverSubEl.textContent = 'Race the clock across 400+ entries! Timer pauses while you read every truth.';
        coverOpenCtaEl.innerHTML = '<i class="fa-solid fa-bolt"></i> Open Book';
    } else {
        coverKickerEl.textContent = '3-Life Survival';
        coverSubEl.textContent = 'Three hearts, 20 seconds per page, and Spot-the-Lie bonus rounds. How far can you read?';
        coverOpenCtaEl.innerHTML = '<i class="fa-solid fa-heart"></i> Open Book';
    }
}

function defaultStats() {
    return { played: 0, bestScore: 0, bestStreak: 0, dailyStreak: 0, lastDailyDate: '', totalCorrect: 0, totalAnswered: 0, liesSpotted: 0 };
}
function loadStats() {
    try { return { ...defaultStats(), ...JSON.parse(localStorage.getItem(STORAGE_STATS) || '{}') }; }
    catch (e) { return defaultStats(); }
}
function saveStats() {
    if (isMpActive()) return;
    try { localStorage.setItem(STORAGE_STATS, JSON.stringify(stats)); } catch (e) { /* ignore */ }
    syncHubHigh(stats.bestScore);
}

function getComboMult(s) {
    if (s >= 10) return 4;
    if (s >= 6) return 3;
    if (s >= 3) return 2;
    return 1;
}

function replayAnim(el, cls) {
    if (!el || !isMotionOn()) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
}

function spawnFloatingScore(anchorEl, text) {
    if (!isMotionOn() || !anchorEl) return;
    const rect = anchorEl.getBoundingClientRect();
    const el = document.createElement('div');
    el.className = 'float-score';
    el.textContent = text;
    el.style.left = `${rect.left + rect.width / 2}px`;
    el.style.top = `${rect.top + rect.height * 0.25}px`;
    document.body.appendChild(el);
    el.addEventListener('animationend', () => el.remove(), { once: true });
    setTimeout(() => { if (el.parentNode) el.remove(); }, 1100);
}

function animateScore(target) {
    if (scoreAnimId) { cancelAnimationFrame(scoreAnimId); scoreAnimId = null; }
    if (!isMotionOn() || target <= displayedScore || target === 0) {
        displayedScore = target;
        scoreVal.textContent = String(target);
        return;
    }
    const startVal = displayedScore;
    const diff = target - startVal;
    const duration = Math.min(380, Math.max(180, diff * 0.7));
    const t0 = performance.now();
    replayAnim(scoreVal, 'score-pop');

    function tick(now) {
        const p = Math.min(1, (now - t0) / duration);
        const eased = 1 - Math.pow(1 - p, 3);
        displayedScore = Math.round(startVal + diff * eased);
        scoreVal.textContent = String(displayedScore);
        if (p < 1) scoreAnimId = requestAnimationFrame(tick);
        else { displayedScore = target; scoreVal.textContent = String(target); scoreAnimId = null; }
    }
    scoreAnimId = requestAnimationFrame(tick);
}

function showModal(m) { m.classList.add('active'); }
function hideModal(m) { m.classList.remove('active'); }

// ---------------- Rendering ----------------
function renderBonusPips() {
    bonusPipsEl.innerHTML = '';
    for (let i = 0; i < 5; i++) {
        const pip = document.createElement('span');
        pip.className = 'bonus-pip' + (i < bonusProgress ? ' filled' : '');
        bonusPipsEl.appendChild(pip);
    }
}

function renderLives() {
    const existing = livesRow.querySelectorAll('.heart');
    if (existing.length !== SURVIVAL_MAX_LIVES) {
        livesRow.innerHTML = '';
        for (let i = 0; i < SURVIVAL_MAX_LIVES; i++) {
            const h = document.createElement('i');
            h.className = 'fa-solid fa-heart heart' + (i < lives ? '' : ' lost');
            livesRow.appendChild(h);
        }
        lastRenderedLives = lives;
        return;
    }
    existing.forEach((h, i) => {
        const alive = i < lives;
        const wasLost = h.classList.contains('lost');
        h.classList.remove('heart-break', 'heart-gain');
        if (alive && wasLost) {
            h.classList.remove('lost');
            if (lives > lastRenderedLives) replayAnim(h, 'heart-gain');
        } else if (!alive && !wasLost) {
            h.classList.add('lost');
            if (lives < lastRenderedLives) replayAnim(h, 'heart-break');
        }
    });
    lastRenderedLives = lives;
}

function updateHud() {
    animateScore(score);
    const mult = getComboMult(streak);
    comboBadge.textContent = `${mult}×`;
    comboBadge.className = 'combo-badge' + (mult >= 4 ? ' c4' : mult === 3 ? ' c3' : mult === 2 ? ' c2' : '');
    if (mult > lastComboMult) replayAnim(comboBadge, 'combo-pop');
    lastComboMult = mult;

    hudStreak.textContent = String(streak);
    statBestScore.textContent = String(stats.bestScore);
    renderBonusPips();
}

function updateTimerUI() {
    const pct = Math.max(0, Math.min(100, (timeLeft / timeTotal) * 100));
    timerFill.style.width = pct + '%';
    timerFill.classList.toggle('warning', pct < 45 && pct >= 22);
    timerFill.classList.toggle('danger', pct < 22);
    timerNum.textContent = `${Math.max(0, timeLeft).toFixed(1)}s`;
    timerNum.classList.toggle('danger', pct < 22);
    timerPausedTag.classList.toggle('show', runActive && locked);
}

// ---------------- Timer (automatically pauses while reading explanation!) ----------------
function stopTimer() {
    if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
}

function startTimer(seconds, resetTotal = true) {
    stopTimer();
    if (resetTotal) timeTotal = seconds;
    timeLeft = seconds;
    updateTimerUI();

    timerInterval = setInterval(() => {
        if (!runActive) { stopTimer(); return; }
        // Pause timer while player is reading the verdict/explanation or turning pages
        if (locked || isTurningPage) {
            updateTimerUI();
            return;
        }
        timeLeft -= 0.1;
        updateTimerUI();
        if (timeLeft <= 0) {
            timeLeft = 0;
            updateTimerUI();
            if (gameMode === 'blitz') {
                endRun('Time’s Up!');
            } else {
                handleSurvivalTimeout();
            }
        }
    }, 100);
}

// ---------------- Book Opening & Page Turning ----------------
async function openBookAndStart(rng = Math.random, skipCoverAnim = false) {
    if (bookRigEl.classList.contains('is-open')) return;
    Sound.click();
    await dataReadyPromise;
    if (bookRigEl.classList.contains('is-open')) return;

    // If Daily Chapter is already finished today, show today's completed summary modal
    if (gameMode === 'daily' && !mpState.active) {
        const saved = loadDailyState();
        if (saved && saved.completed) {
            showCompletedDailyModal(saved);
            return;
        }
    }

    tableTopBar.style.display = 'none';
    if (closedHintLine) closedHintLine.classList.add('hidden');
    if (gameMode === 'daily') {
        dailyProgressBar.classList.add('visible');
        runTimerBar.classList.remove('visible');
    } else {
        dailyProgressBar.classList.remove('visible');
        runTimerBar.classList.add('visible');
    }

    const effectiveRng = (gameMode === 'daily' && !mpState.active)
        ? createSeededRng(`factorbluff-daily-${todayKey()}`)
        : rng;

    // Populate the real first spread immediately so the back of the swinging cover
    // already holds Question #1 as it physically folds open onto the left side of the desk!
    startRun(effectiveRng, true);

    // Trigger the single continuous 3D cover-open + book-centering transition
    bookRigEl.classList.add('is-open');

    const openDelay = (!skipCoverAnim && isMotionOn()) ? 760 : 0;
    isTurningPage = openDelay > 0;
    setTimeout(() => {
        isTurningPage = false;
        if (runActive && gameMode !== 'daily') {
            if (gameMode === 'blitz') startTimer(BLITZ_DURATION, true);
            else startTimer(SURVIVAL_CARD_TIME, true);
        }
        resizeInkCanvas(bookInkCanvas, false);
        scheduleMagSync();
    }, openDelay);
}

function clonePageStatic(pageEl) {
    const clone = pageEl.cloneNode(true);
    clone.removeAttribute('id');
    clone.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
    clone.querySelectorAll('*').forEach(n => { n.style.animation = 'none'; n.style.transition = 'none'; });
    clone.style.animation = 'none';
    clone.style.transition = 'none';
    clone.style.pointerEvents = 'none';
    return clone;
}

function flipToNextPage() {
    if (!runActive || isTurningPage) return;
    clearTimeout(autoTurnTimer);
    canAdvanceNow = false;
    btnNextPage.classList.remove('ready');

    const isMobileStacked = window.innerWidth <= 720;
    if (!isMotionOn() || isMobileStacked || !bookPageLeft || !bookPageRight) {
        pageNumber += 2;
        clearBookInk();
        showNextSpread();
        return;
    }

    isTurningPage = true;
    Sound.click();

    // 1. Freeze the OLD Left Page on the left & put the OLD Right Page on the front of the turning leaf
    leftPageHold.innerHTML = '';
    leftPageHold.appendChild(clonePageStatic(bookPageLeft));
    leftPageHold.classList.add('active');

    pageFlipperFront.innerHTML = '';
    pageFlipperFront.appendChild(clonePageStatic(bookPageRight));

    // 2. Render the NEW spread underneath (Right Page is hidden under flipper-front; Left Page is hidden under leftPageHold)
    pageNumber += 2;
    clearBookInk();
    showNextSpread(true);

    // 3. Put the NEW Left Page onto the back of the turning leaf so it sweeps down onto the left side
    pageFlipperBack.innerHTML = '';
    pageFlipperBack.appendChild(clonePageStatic(bookPageLeft));

    // 4. Sweep the physical page leaf from right (0deg) to left (-180deg)
    replayAnim(pageFlipper, 'flipping');

    setTimeout(() => {
        pageFlipper.classList.remove('flipping');
        pageFlipperFront.innerHTML = '';
        pageFlipperBack.innerHTML = '';
        leftPageHold.classList.remove('active');
        leftPageHold.innerHTML = '';
        isTurningPage = false;
        if (runActive && gameMode === 'survival') {
            startTimer(inBonusRound ? 25 : SURVIVAL_CARD_TIME, true);
        }
        updateTimerUI();
        scheduleMagSync();
    }, 590);
}

function scheduleNextPage() {
    canAdvanceNow = true;
    btnNextPage.classList.add('ready');
    pageHintFooter.textContent = 'Space / Click for next page';
    clearTimeout(autoTurnTimer);
    autoTurnTimer = setTimeout(() => {
        if (runActive && canAdvanceNow) flipToNextPage();
    }, READ_AUTO_ADVANCE_MS);
}

// ---------------- Run Flow ----------------
function startRun(rng = Math.random, deferTimer = false) {
    clearTimeout(autoTurnTimer);
    stopTimer();

    runActive = true;
    locked = false;
    isTurningPage = false;
    canAdvanceNow = false;
    inBonusRound = false;
    pageNumber = 1;

    score = 0;
    displayedScore = 0;
    streak = 0;
    bestRunStreak = 0;
    lastComboMult = 1;
    lives = SURVIVAL_MAX_LIVES;
    lastRenderedLives = lives;
    bonusProgress = 0;
    claimsAnswered = 0;
    claimsCorrect = 0;
    liesSpottedRun = 0;
    dailyResults = [];

    deck = shuffleWithRng(CLAIMS, rng);
    deckCursor = 0;
    lieDeck = shuffleWithRng(SPOT_THE_LIE, rng);
    lieCursor = 0;

    if (!mpState.active) {
        stats.played++;
        saveStats();
    }

    runHudPill.style.display = 'inline-flex';
    livesRow.style.display = gameMode === 'survival' ? 'inline-flex' : 'none';

    renderLives();
    updateHud();
    if (gameMode === 'daily') renderDailyPips();
    clearBookInk();
    resizeInkCanvas(bookInkCanvas, false);

    if (!deferTimer && gameMode === 'blitz') {
        startTimer(BLITZ_DURATION, true);
    } else if (gameMode === 'blitz') {
        timeTotal = BLITZ_DURATION;
        timeLeft = BLITZ_DURATION;
        updateTimerUI();
    }

    showNextSpread(deferTimer);
}

function showNextSpread(deferTimer = false) {
    if (!runActive) return;

    pageNumLeft.textContent = `p. ${pageNumber}`;
    pageNumRight.textContent = `p. ${pageNumber + 1}`;
    btnNextPage.classList.remove('ready');
    canAdvanceNow = false;

    if (gameMode !== 'daily' && bonusProgress >= 5) {
        bonusProgress = 0;
        renderBonusPips();
        startSpotTheLieSpread();
        return;
    }

    inBonusRound = false;
    locked = false;

    lieBonusWrap.classList.remove('active');
    fbActions.style.display = 'flex';
    btnFact.disabled = false;
    btnBluff.disabled = false;
    btnFact.classList.remove('picked-correct', 'picked-wrong');
    btnBluff.classList.remove('picked-correct', 'picked-wrong');

    if (deckCursor >= deck.length) {
        deck = shuffleWithRng(CLAIMS, mpState.rng || Math.random);
        deckCursor = 0;
    }
    currentClaim = deck[deckCursor++];

    verdictStamp.className = 'verdict-stamp';
    claimCat.textContent = `Chapter · ${currentClaim.cat}`;
    rightPageTitle.textContent = 'Your Verdict';
    claimText.textContent = currentClaim.text;

    explainBox.className = 'explain-box';
    explainBox.textContent = 'Read the entry carefully, then stamp Fact or Bluff on this page.';
    pageHintFooter.textContent = 'F = Fact · B = Bluff';

    if (gameMode === 'survival') {
        if (deferTimer) {
            timeTotal = SURVIVAL_CARD_TIME;
            timeLeft = SURVIVAL_CARD_TIME;
        } else {
            startTimer(SURVIVAL_CARD_TIME, true);
        }
    }
    updateTimerUI();
    scheduleMagSync();
}

function handleChoice(pickedFact) {
    if (!runActive || locked || isTurningPage || inBonusRound || !currentClaim) return;
    locked = true;
    btnFact.disabled = true;
    btnBluff.disabled = true;
    claimsAnswered++;

    const isCorrect = pickedFact === currentClaim.isFact;
    const anchorBtn = pickedFact ? btnFact : btnBluff;

    verdictStamp.textContent = currentClaim.isFact ? 'VERIFIED FACT' : 'BUSTED BLUFF';
    verdictStamp.className = 'verdict-stamp ' + (currentClaim.isFact ? 'stamp-fact' : 'stamp-bluff') + ' show';

    if (isCorrect) {
        claimsCorrect++;
        streak++;
        bestRunStreak = Math.max(bestRunStreak, streak);
        bonusProgress++;

        const mult = getComboMult(streak);
        const pts = 100 * mult;
        score += pts;

        let extraNote = '';
        if (gameMode === 'blitz' && streak >= 3) {
            timeLeft = Math.min(BLITZ_DURATION + 20, timeLeft + 3);
            extraNote = ' · +3s';
        }

        anchorBtn.classList.add('picked-correct');
        Sound.correct();
        spawnFloatingScore(anchorBtn, `+${pts}${mult > 1 ? ` · ${mult}×` : ''}${extraNote}`);
        explainBox.className = 'explain-box good';
        explainBox.textContent = `✅ ${currentClaim.why}`;
    } else {
        streak = 0;
        bonusProgress = Math.max(0, bonusProgress - 1);
        anchorBtn.classList.add('picked-wrong');
        replayAnim(bookRigEl, 'shake');
        Sound.wrong();
        explainBox.className = 'explain-box bad';
        explainBox.textContent = `❌ ${currentClaim.why}`;

        if (gameMode === 'survival') {
            lives = Math.max(0, lives - 1);
            renderLives();
        }
    }

    if (gameMode === 'daily') {
        dailyResults.push(isCorrect);
        renderDailyPips();
        saveDailyState(false);
    }

    updateHud();
    updateTimerUI();
    scheduleMagSync();
    if (mpState.active) mpReportLocalState();

    if (gameMode === 'daily' && dailyResults.length >= DAILY_TOTAL) {
        autoTurnTimer = setTimeout(() => endRun(`Daily #${getDailyNumber()} Complete!`), 1900);
        return;
    }

    if (gameMode === 'survival' && lives <= 0) {
        autoTurnTimer = setTimeout(() => endRun('Out of Lives!'), 1800);
        return;
    }

    scheduleNextPage();
}

function handleSurvivalTimeout() {
    if (!runActive || locked) return;
    locked = true;
    btnFact.disabled = true;
    btnBluff.disabled = true;
    claimsAnswered++;
    streak = 0;
    lives = Math.max(0, lives - 1);
    renderLives();
    Sound.wrong();
    replayAnim(bookRigEl, 'shake');

    if (!inBonusRound && currentClaim) {
        verdictStamp.textContent = currentClaim.isFact ? 'VERIFIED FACT' : 'BUSTED BLUFF';
        verdictStamp.className = 'verdict-stamp ' + (currentClaim.isFact ? 'stamp-fact' : 'stamp-bluff') + ' show';
        explainBox.className = 'explain-box bad';
        explainBox.textContent = `⏰ Time's up! ${currentClaim.why}`;
    } else {
        explainBox.className = 'explain-box bad';
        explainBox.textContent = `⏰ Time's up on the bonus page!`;
    }

    updateHud();
    updateTimerUI();
    scheduleMagSync();
    if (mpState.active) mpReportLocalState();

    if (lives <= 0) {
        autoTurnTimer = setTimeout(() => endRun('Out of Lives!'), 1800);
    } else {
        scheduleNextPage();
    }
}

// ---------------- Spot the Lie Bonus Spread ----------------
function startSpotTheLieSpread() {
    inBonusRound = true;
    locked = false;
    Sound.bonus();

    verdictStamp.className = 'verdict-stamp';
    claimCat.textContent = 'Bonus Chapter · Spot the Lie';
    claimText.textContent = 'Two entries on the right page are verified facts. One is a fabricated bluff. Find the lie for +300 bonus points!';
    rightPageTitle.textContent = 'Pick the 1 Bluff (+300)';

    fbActions.style.display = 'none';
    lieBonusWrap.classList.add('active');

    if (lieCursor >= lieDeck.length) {
        lieDeck = shuffleWithRng(SPOT_THE_LIE, mpState.rng || Math.random);
        lieCursor = 0;
    }
    currentLieTrio = lieDeck[lieCursor++];
    const shuffledItems = shuffleWithRng(currentLieTrio.items, mpState.rng || Math.random);

    lieChoicesEl.innerHTML = '';
    shuffledItems.forEach((item, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'lie-btn';
        btn.dataset.lie = item.isLie ? '1' : '0';
        btn.innerHTML = `<span class="keycap">${idx + 1}</span><span>${item.text}</span>`;
        btn.addEventListener('click', () => handleLiePick(btn, item.isLie));
        lieChoicesEl.appendChild(btn);
    });

    explainBox.className = 'explain-box';
    explainBox.textContent = 'Press 1, 2, or 3 to bust the single bluff!';
    pageHintFooter.textContent = 'Pick 1, 2, or 3';

    if (gameMode === 'survival') {
        startTimer(25, true);
    }
    updateTimerUI();
    scheduleMagSync();
}

function handleLiePick(btn, isLie) {
    if (!runActive || locked || isTurningPage || !inBonusRound) return;
    locked = true;
    lieChoicesEl.querySelectorAll('.lie-btn').forEach(b => {
        b.disabled = true;
        if (b.dataset.lie === '1') b.classList.add('correct');
    });

    if (isLie) {
        liesSpottedRun++;
        score += 300;
        Sound.win();
        let rewardText = '+300 BONUS!';
        if (gameMode === 'blitz') {
            timeLeft = Math.min(BLITZ_DURATION + 20, timeLeft + 6);
            rewardText = '+300 · +6s!';
        } else if (lives < SURVIVAL_MAX_LIVES) {
            lives++;
            renderLives();
            rewardText = '+300 · +1❤!';
        }
        verdictStamp.textContent = 'LIE SPOTTED!';
        verdictStamp.className = 'verdict-stamp stamp-fact show';
        spawnFloatingScore(btn, rewardText);
        explainBox.className = 'explain-box good';
        explainBox.textContent = `🎭 Bluff spotted! ${currentLieTrio.why}`;
    } else {
        btn.classList.add('wrong');
        Sound.wrong();
        verdictStamp.textContent = 'FOOLED!';
        verdictStamp.className = 'verdict-stamp stamp-bluff show';
        explainBox.className = 'explain-box bad';
        explainBox.textContent = `❌ That one was true! ${currentLieTrio.why}`;
    }

    updateHud();
    updateTimerUI();
    scheduleMagSync();
    if (mpState.active) mpReportLocalState();

    scheduleNextPage();
}

function buildDailyShareText(resultsArr, scoreValNum) {
    const emojis = resultsArr.map(ok => ok ? '🟩' : '🟥').join('');
    const right = resultsArr.filter(Boolean).length;
    return `Fact or Bluff · Daily #${getDailyNumber()}\n${emojis}\n${right}/${DAILY_TOTAL} · ${scoreValNum} pts`;
}

function showCompletedDailyModal(saved) {
    const res = Array.isArray(saved.results) ? saved.results : [];
    const right = res.filter(Boolean).length;
    const acc = res.length ? Math.round((right / res.length) * 100) : 0;

    document.getElementById('go-title').innerHTML = `<i class="fa-solid fa-calendar-check"></i> Daily #${getDailyNumber()} Complete!`;
    document.getElementById('go-sub').textContent = `${right} of ${DAILY_TOTAL} daily myths busted · Daily Streak: ${stats.dailyStreak}`;
    document.getElementById('go-score').textContent = String(saved.score || 0);
    document.getElementById('go-acc').textContent = acc + '%';
    document.getElementById('go-streak').textContent = String(saved.bestRunStreak || 0);
    document.getElementById('go-best').textContent = String(stats.bestScore);
    document.getElementById('go-newbest').style.display = 'none';

    if (dailySharePreviewEl) {
        dailySharePreviewEl.textContent = res.map(ok => ok ? '🟩' : '🟥').join('');
        dailySharePreviewEl.classList.add('visible');
    }
    if (dailyCountdownNoteEl) {
        dailyCountdownNoteEl.textContent = `Next Daily Chapter in ${formatMidnightCountdown()}`;
        dailyCountdownNoteEl.classList.add('visible');
    }
    if (btnPlayAgain) btnPlayAgain.style.display = 'none';
    showModal(gameoverModal);
}

// ---------------- End of Run ----------------
function endRun(titleText) {
    stopTimer();
    clearTimeout(autoTurnTimer);
    runActive = false;
    locked = true;
    canAdvanceNow = false;
    btnNextPage.classList.remove('ready');
    timerPausedTag.classList.remove('show');
    if (penActive) setPenActive(false);
    if (magActive) setMagActive(false);

    if (mpState.active) {
        mpHandleLocalEnd();
        return;
    }

    const prevBest = stats.bestScore;
    stats.bestScore = Math.max(stats.bestScore, score);
    stats.bestStreak = Math.max(stats.bestStreak, bestRunStreak);
    stats.totalCorrect += claimsCorrect;
    stats.totalAnswered += claimsAnswered;
    stats.liesSpotted += liesSpottedRun;

    const isDaily = gameMode === 'daily';
    if (isDaily) {
        const today = todayKey();
        if (stats.lastDailyDate !== today) {
            stats.dailyStreak = stats.lastDailyDate === yesterdayKey() ? ((stats.dailyStreak || 0) + 1) : 1;
            stats.lastDailyDate = today;
        }
        saveDailyState(true);
    }

    saveStats();
    updateHud();
    updateClosedCoverText();

    const acc = claimsAnswered > 0 ? Math.round((claimsCorrect / claimsAnswered) * 100) : 0;
    const isNewBest = score > prevBest && score > 0;

    document.getElementById('go-title').innerHTML = isDaily
        ? `<i class="fa-solid fa-calendar-check"></i> ${titleText}`
        : gameMode === 'blitz'
            ? `<i class="fa-solid fa-book"></i> ${titleText}`
            : `<i class="fa-solid fa-heart-crack"></i> ${titleText}`;
    document.getElementById('go-sub').textContent = isDaily
        ? `${claimsCorrect} of ${DAILY_TOTAL} daily entries right · Daily Streak: ${stats.dailyStreak}`
        : `${claimsCorrect} of ${claimsAnswered} entries called right · ${liesSpottedRun} lies spotted`;
    document.getElementById('go-score').textContent = String(score);
    document.getElementById('go-acc').textContent = acc + '%';
    document.getElementById('go-streak').textContent = String(bestRunStreak);
    document.getElementById('go-best').textContent = String(stats.bestScore);
    document.getElementById('go-newbest').style.display = isNewBest ? 'inline-flex' : 'none';

    if (dailySharePreviewEl) {
        dailySharePreviewEl.textContent = isDaily ? dailyResults.map(ok => ok ? '🟩' : '🟥').join('') : '';
        dailySharePreviewEl.classList.toggle('visible', isDaily);
    }
    if (dailyCountdownNoteEl) {
        dailyCountdownNoteEl.textContent = isDaily ? `Next Daily Chapter in ${formatMidnightCountdown()}` : '';
        dailyCountdownNoteEl.classList.toggle('visible', isDaily);
    }
    if (btnPlayAgain) btnPlayAgain.style.display = isDaily ? 'none' : 'inline-flex';

    if ((isDaily && claimsCorrect >= 6) || score >= 1000 || isNewBest) { Sound.win(); runConfetti(); } else Sound.fail();
    showModal(gameoverModal);
}

function closeBookToTable() {
    stopTimer();
    clearTimeout(autoTurnTimer);
    runActive = false;
    locked = false;
    isTurningPage = false;
    canAdvanceNow = false;
    hideModal(gameoverModal);
    clearBookInk();

    bookRigEl.classList.remove('is-open', 'is-turning', 'shake');
    if (leftPageHold) { leftPageHold.classList.remove('active'); leftPageHold.innerHTML = ''; }
    if (pageFlipper) pageFlipper.classList.remove('flipping');
    dailyProgressBar.classList.remove('visible');
    runTimerBar.classList.remove('visible');
    runHudPill.style.display = 'none';
    tableTopBar.style.display = 'flex';
    if (closedHintLine) closedHintLine.classList.remove('hidden');
    updateClosedCoverText();
    setTimeout(() => scheduleMagSync(), 800);
}

// ---------------- Confetti ----------------
let confettiAnimId = null;
function runConfetti() {
    if (!isMotionOn()) return;
    const canvas = document.getElementById('confetti-canvas');
    if (!canvas || !gameoverModal) return;
    const rect = gameoverModal.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.style.width = rect.width + 'px';
    canvas.style.height = rect.height + 'px';
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const width = rect.width, height = rect.height;
    const colors = ['#d4a359', '#2e9e4f', '#0e7490', '#ef4444', '#a855f7'];
    const pieces = Array.from({ length: 95 }, () => ({
        x: Math.random() * width, y: Math.random() * height - height,
        size: Math.random() * 9 + 5, color: colors[Math.floor(Math.random() * colors.length)],
        vy: Math.random() * 120 + 80, vx: (Math.random() - 0.5) * 110,
        rot: Math.random() * 360, vrot: (Math.random() - 0.5) * 320
    }));
    let last = performance.now();
    function draw(now) {
        if (!isMotionOn() || !gameoverModal.classList.contains('active')) {
            confettiAnimId = null; ctx.clearRect(0, 0, width, height); return;
        }
        const dt = Math.min(100, now - last) / 1000;
        last = now;
        ctx.clearRect(0, 0, width, height);
        for (const p of pieces) {
            p.y += p.vy * dt; p.x += p.vx * dt; p.rot += p.vrot * dt;
            if (p.y > height + 20) { p.y = -20; p.x = Math.random() * width; }
            ctx.save(); ctx.translate(p.x, p.y); ctx.rotate((p.rot * Math.PI) / 180);
            ctx.fillStyle = p.color; ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6); ctx.restore();
        }
        confettiAnimId = requestAnimationFrame(draw);
    }
    if (confettiAnimId) cancelAnimationFrame(confettiAnimId);
    confettiAnimId = requestAnimationFrame(draw);
}

// ---------------- Event Wiring ----------------
function selectMode(m) {
    gameMode = m;
    if (pickDaily) pickDaily.classList.toggle('active', m === 'daily');
    pickBlitz.classList.toggle('active', m === 'blitz');
    pickSurvival.classList.toggle('active', m === 'survival');
    updateClosedCoverText();
    Sound.click();
}
if (pickDaily) pickDaily.addEventListener('click', () => selectMode('daily'));
pickBlitz.addEventListener('click', () => selectMode('blitz'));
pickSurvival.addEventListener('click', () => selectMode('survival'));

async function shareGameResult() {
    const saved = loadDailyState();
    const isDaily = gameMode === 'daily';
    let text = '';
    if (isDaily) {
        const res = (saved && saved.results) || dailyResults;
        const sc = (saved && saved.score) || score;
        text = buildDailyShareText(res, sc);
    } else {
        const modeLabel = gameMode === 'blitz' ? '90s Blitz' : 'Survival';
        const acc = claimsAnswered > 0 ? Math.round((claimsCorrect / claimsAnswered) * 100) : 0;
        text = `Fact or Bluff (${modeLabel})\nScore: ${score} pts · ${acc}% accuracy · Best streak: ${bestRunStreak}`;
    }
    const shareUrl = window.location.href;
    const fullText = `${text}\n${shareUrl}`;

    const flashBtn = (label) => {
        if (!btnShareGame) return;
        const orig = '<i class="fa-solid fa-share-nodes"></i> Share';
        btnShareGame.innerHTML = `<i class="fa-solid fa-check"></i> ${label}`;
        setTimeout(() => { btnShareGame.innerHTML = orig; }, 1800);
    };

    if (navigator.share) {
        try {
            await navigator.share({ title: 'Fact or Bluff · Chromium Games', text, url: shareUrl });
            Sound.click();
            flashBtn('Shared!');
            showDeskToast('Shared!');
            return;
        } catch (err) {
            if (err && err.name === 'AbortError') return;
        }
    }

    try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(fullText);
        } else {
            const ta = document.createElement('textarea');
            ta.value = fullText;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            ta.remove();
        }
        Sound.click();
        flashBtn('Shared!');
        showDeskToast('🔗 Share link & score copied!');
    } catch (e) { /* ignore */ }
}

if (btnShareGame) {
    btnShareGame.addEventListener('click', shareGameResult);
}

setInterval(() => {
    if (dailyCountdownNoteEl && dailyCountdownNoteEl.classList.contains('visible')) {
        dailyCountdownNoteEl.textContent = `Next Daily Chapter in ${formatMidnightCountdown()}`;
    }
    if (!runActive && gameMode === 'daily') {
        const saved = loadDailyState();
        if (saved && saved.completed) updateClosedCoverText();
    }
}, 1000);

closedBookBtn.addEventListener('click', () => openBookAndStart());
btnFact.addEventListener('click', () => handleChoice(true));
btnBluff.addEventListener('click', () => handleChoice(false));
btnNextPage.addEventListener('click', () => {
    if (canAdvanceNow) flipToNextPage();
});

document.getElementById('btn-play-again').addEventListener('click', () => {
    hideModal(gameoverModal);
    startRun();
});
document.getElementById('btn-back-start').addEventListener('click', closeBookToTable);

document.getElementById('btn-stats').addEventListener('click', () => {
    Sound.click();
    document.getElementById('stats-played').textContent = stats.played;
    document.getElementById('stats-best').textContent = stats.bestScore;
    const acc = stats.totalAnswered > 0 ? Math.round((stats.totalCorrect / stats.totalAnswered) * 100) : 0;
    document.getElementById('stats-acc').textContent = acc + '%';
    document.getElementById('stats-streak').textContent = stats.bestStreak;
    document.getElementById('stats-correct').textContent = stats.totalCorrect;
    document.getElementById('stats-lies').textContent = stats.liesSpotted;
    showModal(statsModal);
});
document.getElementById('btn-close-stats').addEventListener('click', () => hideModal(statsModal));
statsModal.addEventListener('click', (e) => { if (e.target === statsModal) hideModal(statsModal); });
document.getElementById('btn-reset-stats').addEventListener('click', () => {
    if (confirm('Reset all Fact or Bluff stats?')) {
        stats = defaultStats();
        saveStats();
        updateHud();
        hideModal(statsModal);
    }
});

document.getElementById('btn-help').addEventListener('click', () => { Sound.click(); showModal(helpModal); });
document.getElementById('btn-close-help').addEventListener('click', () => hideModal(helpModal));
helpModal.addEventListener('click', (e) => { if (e.target === helpModal) hideModal(helpModal); });

document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return;
    if (statsModal.classList.contains('active') || helpModal.classList.contains('active') || gameoverModal.classList.contains('active')) {
        if (e.key === 'Escape') {
            hideModal(statsModal); hideModal(helpModal); hideModal(gameoverModal);
        }
        return;
    }

    if (e.key === 'Escape' && penActive) {
        e.preventDefault();
        setPenActive(false);
        return;
    }
    if (e.key === 'Escape' && magActive) {
        e.preventDefault();
        setMagActive(false);
        return;
    }

    if (!runActive) {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openBookAndStart();
        }
        return;
    }

    if (canAdvanceNow && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        flipToNextPage();
        return;
    }

    if (locked || isTurningPage) return;

    if (inBonusRound && ['1', '2', '3'].includes(e.key)) {
        const idx = parseInt(e.key, 10) - 1;
        const btns = lieChoicesEl.querySelectorAll('.lie-btn');
        if (btns[idx]) { e.preventDefault(); btns[idx].click(); }
        return;
    }
    if (!inBonusRound) {
        const k = e.key.toLowerCase();
        if (k === 'f' || e.key === 'ArrowRight') { e.preventDefault(); handleChoice(true); }
        else if (k === 'b' || e.key === 'ArrowLeft') { e.preventDefault(); handleChoice(false); }
    }
});

// ---------------- 2-4P Multiplayer (CGMP) ----------------
function mpSend(type, payload) {
    if (!mpState.active) return false;
    if (mpState.ctx && typeof mpState.ctx.send === 'function') return mpState.ctx.send(type, payload);
    if (window.CGMP && typeof window.CGMP.send === 'function') return window.CGMP.send(type, payload);
    return false;
}
function mpGetPlayers(ctx) {
    if (ctx && Array.isArray(ctx.players) && ctx.players.length) {
        return ctx.players.map((p, idx) => ({
            id: p.id || (p.isLocal ? (ctx.localId || 'local') : `peer-${idx}`),
            name: p.name || `Player ${idx + 1}`,
            isLocal: Boolean(p.isLocal || p.id === ctx.localId)
        }));
    }
    const localId = (ctx && ctx.localId) || (ctx && ctx.isHost ? 'host' : 'guest');
    const peerId = ctx && ctx.isHost ? 'guest' : 'host';
    const out = [{ id: localId, name: (ctx && ctx.localPlayer && ctx.localPlayer.name) || 'You', isLocal: true }];
    if (ctx && ctx.peerPlayer) out.push({ id: peerId, name: ctx.peerPlayer.name || 'Friend', isLocal: false });
    return out;
}

function mpRefreshStandings() {
    if (!mpState.active || !window.CGMP || !window.CGMP.isActive()) return;
    const list = mpState.playerOrder.map(id => mpState.players[id]).filter(Boolean);
    list.sort((a, b) => b.score - a.score);
    const rows = list.map(p => ({
        id: p.id,
        name: p.name,
        value: `${p.score} pts${p.finished ? ' ✓' : ''}`,
        active: p.id === mpState.localId && !p.finished,
        dead: Boolean(p.left)
    }));
    const status = mpState.mode === 'blitz' ? '90s Book of Myths Blitz!' : '3-Life Survival Showdown!';
    if (typeof window.CGMP.setStandings === 'function') window.CGMP.setStandings(rows, status);
}

function mpReportLocalState(finished = false) {
    if (!mpState.active) return;
    const me = mpState.players[mpState.localId];
    if (me) {
        me.score = score;
        me.streak = bestRunStreak;
        me.finished = Boolean(finished || me.finished);
    }
    mpSend('player_state', { score, streak: bestRunStreak, finished: Boolean(finished) });
    mpRefreshStandings();
}

function mpCheckFinish() {
    if (!mpState.active || mpState.finished) return;
    const list = mpState.playerOrder.map(id => mpState.players[id]).filter(Boolean);
    const active = list.filter(p => !p.left);
    if (!active.every(p => p.finished)) return;

    mpState.finished = true;
    const ranked = list.slice().sort((a, b) => b.score - a.score);
    const top = ranked[0];
    const tied = ranked.filter(p => p.score === top.score);
    const isMe = tied.some(p => p.id === mpState.localId);
    const outcome = isMe ? (tied.length === 1 ? 'win' : 'draw') : 'loss';
    if (outcome === 'win') Sound.win(); else Sound.fail();

    window.CGMP.showResult({
        outcome,
        title: outcome === 'win' ? 'Master Mythbuster!' : outcome === 'draw' ? 'Tie Game!' : `${top.name} Wins!`,
        subtitle: `Your score: ${score} pts · Best streak: ${bestRunStreak}`,
        stats: ranked.map((p, i) => ({ label: `#${i + 1} ${p.name}`, value: `${p.score} pts` }))
    });
}

function mpHandleLocalEnd() {
    mpReportLocalState(true);
    explainBox.className = 'explain-box';
    explainBox.textContent = 'Run finished! Waiting for other players…';
    mpCheckFinish();
}

async function mpStartMatch(ctx) {
    hideModal(gameoverModal); hideModal(statsModal); hideModal(helpModal);
    await dataReadyPromise;
    const players = mpGetPlayers(ctx);
    const rng = (ctx && typeof ctx.rng === 'function')
        ? ctx.rng
        : (window.CGMP && typeof window.CGMP.createRng === 'function' ? window.CGMP.createRng((ctx && ctx.seed) || 'fb') : Math.random);

    mpState.active = true;
    mpState.mode = (ctx && ctx.mode) || 'blitz';
    mpState.ctx = ctx;
    mpState.rng = rng;
    mpState.localId = (ctx && ctx.localId) || (players.find(p => p.isLocal)?.id) || 'host';
    mpState.players = {};
    mpState.playerOrder = [];
    mpState.finished = false;

    players.forEach(p => {
        mpState.players[p.id] = { id: p.id, name: p.name, score: 0, streak: 0, finished: false, left: false };
        mpState.playerOrder.push(p.id);
    });

    gameMode = mpState.mode === 'survival' ? 'survival' : 'blitz';
    if (bookRigEl.classList.contains('is-open')) {
        startRun(rng, false);
    } else {
        openBookAndStart(rng, true);
    }
    mpRefreshStandings();
}

function mpHandleMessage(type, payload, ctx, fromPeerId) {
    if (!mpState.active || !payload || type !== 'player_state') return;
    const senderId = fromPeerId || (ctx && ctx.isHost ? 'guest' : 'host');
    const p = mpState.players[senderId];
    if (p) {
        p.score = Number(payload.score) || 0;
        p.streak = Number(payload.streak) || 0;
        p.finished = Boolean(payload.finished);
    }
    mpRefreshStandings();
    mpCheckFinish();
}

function mpHandlePeerLeave(ctx) {
    if (!mpState.active) return;
    const remainingIds = new Set(mpGetPlayers(ctx).map(p => p.id));
    mpState.playerOrder.forEach(id => {
        if (id !== mpState.localId && !remainingIds.has(id) && mpState.players[id]) {
            mpState.players[id].left = true;
            mpState.players[id].finished = true;
        }
    });
    mpRefreshStandings();
    mpCheckFinish();
}

function mpExitMatch() {
    mpState.active = false;
    mpState.finished = false;
    closeBookToTable();
}

if (window.CGMP && typeof window.CGMP.register === 'function') {
    window.CGMP.register({
        id: 'factorbluff',
        name: 'Fact or Bluff',
        href: 'wordGames/factorbluff.html',
        maxPlayers: 4,
        modes: [
            { id: 'blitz', label: '2-4P 90s Blitz', desc: 'Same seeded Book of Myths — highest score after 90s wins!' },
            { id: 'survival', label: '2-4P Survival', desc: '3 lives each on the same book — outlast your rivals!' }
        ],
        onStart: mpStartMatch,
        onMessage: mpHandleMessage,
        onPeerLeave: mpHandlePeerLeave,
        onExit: mpExitMatch
    });
}

// ============================================================
//  Interactive Cozy Desk Props & Fountain Pen Drawing
// ============================================================
let penActive = false;
let inkColor = '#2b1e14';
let deskToastTimer = null;
let coffeeSips = 0;

const propLamp = document.getElementById('prop-lamp');
const propMug = document.getElementById('prop-mug');
const propGlass = document.getElementById('prop-glass');
const propPen = document.getElementById('prop-pen');
const propPlant = document.getElementById('prop-plant');
const deskToast = document.getElementById('desk-toast');
const penCursor = document.getElementById('pen-cursor');
const penCursorInk = document.getElementById('pen-cursor-ink');
const bookInkCanvas = document.getElementById('book-ink-canvas');
const noteInkCanvas = document.getElementById('note-ink-canvas');
const btnClearBookInk = document.getElementById('btn-clear-book-ink');
const btnClearNote = document.getElementById('btn-clear-note');
const btnPutPenDown = document.getElementById('btn-put-pen-down');

function showDeskToast(msg) {
    if (!deskToast) return;
    deskToast.textContent = msg;
    deskToast.classList.add('show');
    clearTimeout(deskToastTimer);
    deskToastTimer = setTimeout(() => deskToast.classList.remove('show'), 1800);
}

function resizeInkCanvas(canvas, preserveDrawing = true) {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = window.devicePixelRatio || 1;
    const targetW = Math.max(1, Math.round(rect.width * dpr));
    const targetH = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width === targetW && canvas.height === targetH) return;

    let snapshot = null;
    if (preserveDrawing && canvas.width > 0 && canvas.height > 0) {
        snapshot = document.createElement('canvas');
        snapshot.width = canvas.width;
        snapshot.height = canvas.height;
        snapshot.getContext('2d').drawImage(canvas, 0, 0);
    }
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (snapshot) {
        ctx.drawImage(snapshot, 0, 0, rect.width, rect.height);
    }
}

function clearCanvas(canvas) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
}

function clearBookInk() {
    clearCanvas(bookInkCanvas);
}

function detectCircledAnswer(points, canvas) {
    if (!runActive || locked || isTurningPage || points.length < 12) return;

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    let totalLen = 0;
    let sumX = 0, sumY = 0;
    for (let i = 0; i < points.length; i++) {
        const p = points[i];
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
        sumX += p.x;
        sumY += p.y;
        if (i > 0) {
            totalLen += Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y);
        }
    }

    const bw = maxX - minX;
    const bh = maxY - minY;
    if (totalLen < 90 || bw < 32 || bh < 22) return;

    const cx = sumX / points.length;
    const cy = sumY / points.length;

    // Measure angular sweep around centroid so hand-drawn ovals/loops are reliably detected
    let totalAngle = 0;
    for (let i = 1; i < points.length; i++) {
        const a1 = Math.atan2(points[i - 1].y - cy, points[i - 1].x - cx);
        const a2 = Math.atan2(points[i].y - cy, points[i].x - cx);
        let da = a2 - a1;
        while (da > Math.PI) da -= Math.PI * 2;
        while (da < -Math.PI) da += Math.PI * 2;
        totalAngle += da;
    }

    const startEndDist = Math.hypot(points[0].x - points[points.length - 1].x, points[0].y - points[points.length - 1].y);
    const isLoop = Math.abs(totalAngle) >= 4.0 || (Math.abs(totalAngle) >= 2.8 && startEndDist <= Math.max(bw, bh) * 0.72);
    if (!isLoop) return;

    const canvasRect = canvas.getBoundingClientRect();
    const candidates = inBonusRound
        ? Array.from(lieChoicesEl.querySelectorAll('.lie-btn:not(:disabled)'))
        : [btnFact, btnBluff].filter(b => b && !b.disabled);

    let bestBtn = null;
    let bestScore = 0;

    candidates.forEach(btn => {
        const r = btn.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const bx1 = r.left - canvasRect.left;
        const by1 = r.top - canvasRect.top;
        const bx2 = bx1 + r.width;
        const by2 = by1 + r.height;

        // Check if circle centroid sits over/near the button
        const pad = 16;
        const centerInside = cx >= bx1 - pad && cx <= bx2 + pad && cy >= by1 - pad && cy <= by2 + pad;
        if (!centerInside) return;

        // Compute intersection area with the button
        const ix = Math.max(0, Math.min(maxX, bx2) - Math.max(minX, bx1));
        const iy = Math.max(0, Math.min(maxY, by2) - Math.max(minY, by1));
        const interArea = ix * iy;
        const btnArea = r.width * r.height;
        const overlapRatio = interArea / btnArea;
        if (overlapRatio > 0.22 && overlapRatio > bestScore) {
            bestScore = overlapRatio;
            bestBtn = btn;
        }
    });

    if (!bestBtn) return;

    if (inBonusRound) {
        const idx = candidates.indexOf(bestBtn) + 1;
        showDeskToast(`✒️ Circled Option #${idx}!`);
        bestBtn.click();
    } else if (bestBtn === btnFact) {
        showDeskToast('✒️ Circled FACT!');
        handleChoice(true);
    } else if (bestBtn === btnBluff) {
        showDeskToast('✒️ Circled BLUFF!');
        handleChoice(false);
    }
}

function wireDrawableCanvas(canvas, enableCircleSelect = false) {
    if (!canvas) return;
    let drawing = false;
    let lastX = 0;
    let lastY = 0;
    let strokePoints = [];

    function getPos(e) {
        const rect = canvas.getBoundingClientRect();
        return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    canvas.addEventListener('pointerdown', (e) => {
        if (!penActive) return;
        e.preventDefault();
        resizeInkCanvas(canvas, true);
        canvas.setPointerCapture(e.pointerId);
        drawing = true;
        const p = getPos(e);
        lastX = p.x;
        lastY = p.y;
        strokePoints = [p];
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = inkColor;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.4, 0, Math.PI * 2);
        ctx.fill();
    });

    canvas.addEventListener('pointermove', (e) => {
        if (!drawing || !penActive) return;
        e.preventDefault();
        const p = getPos(e);
        const dist = Math.hypot(p.x - lastX, p.y - lastY);
        if (dist >= 2) strokePoints.push(p);
        const ctx = canvas.getContext('2d');
        ctx.strokeStyle = inkColor;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        // Subtle fountain-pen nib variation based on stroke speed
        ctx.lineWidth = Math.max(1.5, Math.min(3.4, 3.2 - dist * 0.06));
        ctx.beginPath();
        ctx.moveTo(lastX, lastY);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        lastX = p.x;
        lastY = p.y;
    });

    const stopDraw = () => {
        if (!drawing) return;
        drawing = false;
        if (enableCircleSelect && strokePoints.length >= 12) {
            detectCircledAnswer(strokePoints, canvas);
        }
        strokePoints = [];
    };
    canvas.addEventListener('pointerup', stopDraw);
    canvas.addEventListener('pointercancel', stopDraw);
}

function setPenActive(on) {
    penActive = Boolean(on);
    if (penActive && magActive) setMagActive(false);
    document.body.classList.toggle('pen-active', penActive);
    if (propPen) {
        propPen.classList.toggle('picked-up', penActive);
        propPen.dataset.tip = penActive ? 'Put Pen Down' : 'Pick Up Pen';
    }
    if (!penActive && penCursor) penCursor.classList.remove('visible');
    if (penActive) {
        resizeInkCanvas(noteInkCanvas, true);
        resizeInkCanvas(bookInkCanvas, true);
        showDeskToast('✒️ Pen ready — circle FACT/BLUFF to answer, or doodle on the pad!');
    }
}

// Track custom pen cursor while holding the fountain pen
document.addEventListener('pointermove', (e) => {
    if (!penActive || !penCursor) return;
    const overDrawable = e.target === bookInkCanvas || e.target === noteInkCanvas;
    penCursor.classList.toggle('visible', overDrawable);
    if (overDrawable) {
        penCursor.style.left = `${e.clientX}px`;
        penCursor.style.top = `${e.clientY}px`;
    }
}, { passive: true });

if (propPen) {
    propPen.addEventListener('click', () => {
        Sound.click();
        setPenActive(!penActive);
    });
}
if (btnPutPenDown) {
    btnPutPenDown.addEventListener('click', () => {
        Sound.click();
        setPenActive(false);
    });
}
if (btnClearBookInk) {
    btnClearBookInk.addEventListener('click', () => {
        Sound.click();
        clearBookInk();
        showDeskToast('Page ink wiped clean');
    });
}
if (btnClearNote) {
    btnClearNote.addEventListener('click', () => {
        Sound.click();
        clearCanvas(noteInkCanvas);
        showDeskToast('Fresh scratchpad sheet!');
    });
}

document.querySelectorAll('.ink-swatch').forEach(sw => {
    sw.addEventListener('click', () => {
        inkColor = sw.dataset.color || '#2b1e14';
        document.querySelectorAll('.ink-swatch').forEach(b => b.classList.toggle('active', b === sw));
        if (penCursorInk) penCursorInk.setAttribute('fill', inkColor);
        Sound.click();
    });
});

// Lamp toggle
if (propLamp) {
    propLamp.addEventListener('click', () => {
        const isOff = document.body.classList.toggle('lamp-off');
        Sound.click();
        showDeskToast(isOff ? '🌙 Desk lamp dimmed' : '💡 Warm desk lamp on');
    });
}

// Coffee mug sip & refill
if (propMug) {
    propMug.addEventListener('click', () => {
        Sound.click();
        coffeeSips = (coffeeSips + 1) % 4;
        const fill = document.getElementById('coffee-fill');
        if (fill) {
            const radii = [28, 25, 22, 19];
            fill.setAttribute('r', String(radii[coffeeSips]));
        }
        replayAnim(propMug, 'swirling');
        showDeskToast(coffeeSips === 0 ? '☕ Fresh hot coffee poured!' : '☕ Cozy sip…');
    });
}

// ============================================================
//  Real Optical Magnifying Glass Lens (live mirrored DOM zoom)
// ============================================================
let magActive = false;
let magZoom = 1.65;
let magLastX = window.innerWidth / 2;
let magLastY = window.innerHeight / 2;
const magLensEl = document.getElementById('mag-lens');
const magLensWorld = document.getElementById('mag-lens-world');
const magZoomLabel = document.getElementById('mag-zoom-label');
const btnPutMagDown = document.getElementById('btn-put-mag-down');
const btnMagZoomIn = document.getElementById('btn-mag-zoom-in');
const btnMagZoomOut = document.getElementById('btn-mag-zoom-out');

function syncMagnifierMirror() {
    if (!magActive || !magLensWorld || !bookSceneEl || !bookRigEl) return;
    magLensWorld.innerHTML = '';

    const sceneRect = bookSceneEl.getBoundingClientRect();
    if (!sceneRect.width || !sceneRect.height) return;

    // Mirror the book scene wrapper so 3D perspective & closed/open transforms align 1:1
    const wrap = document.createElement('div');
    wrap.className = 'book-scene';
    wrap.style.position = 'fixed';
    wrap.style.left = `${sceneRect.left}px`;
    wrap.style.top = `${sceneRect.top}px`;
    wrap.style.width = `${sceneRect.width}px`;
    wrap.style.height = `${sceneRect.height}px`;
    wrap.style.pointerEvents = 'none';

    const clone = bookRigEl.cloneNode(true);
    clone.removeAttribute('id');
    clone.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
    clone.style.transition = 'none';
    clone.querySelectorAll('*').forEach(node => { node.style.transition = 'none'; node.style.animation = 'none'; });

    // Mirror any hand-drawn ink from the live book canvas
    if (bookRigEl.classList.contains('is-open') && bookInkCanvas && bookInkCanvas.width > 0) {
        const cloneCanvas = clone.querySelector('.book-ink-canvas');
        if (cloneCanvas) {
            cloneCanvas.width = bookInkCanvas.width;
            cloneCanvas.height = bookInkCanvas.height;
            cloneCanvas.getContext('2d').drawImage(bookInkCanvas, 0, 0);
        }
    }

    wrap.appendChild(clone);
    magLensWorld.appendChild(wrap);
    updateMagnifierPosition(magLastX, magLastY);
}

function scheduleMagSync() {
    if (!magActive) return;
    requestAnimationFrame(() => syncMagnifierMirror());
}

function updateMagnifierPosition(x, y) {
    if (!magActive || !magLensEl || !magLensWorld) return;
    magLastX = x;
    magLastY = y;
    const radius = 50; // inner optical radius of the 112px lens (minus 6px brass border)
    magLensEl.style.left = `${x}px`;
    magLensEl.style.top = `${y}px`;
    magLensEl.classList.add('visible');
    magLensWorld.style.transform = `translate3d(${radius - x * magZoom}px, ${radius - y * magZoom}px, 0) scale(${magZoom})`;
}

function setMagActive(on) {
    magActive = Boolean(on);
    if (magActive && penActive) setPenActive(false);
    document.body.classList.toggle('mag-active', magActive);
    if (propGlass) {
        propGlass.classList.toggle('active-lens', magActive);
        propGlass.dataset.tip = magActive ? 'Put Lens Down' : 'Pick Up Lens';
    }
    if (!magActive && magLensEl) {
        magLensEl.classList.remove('visible');
    } else if (magActive) {
        syncMagnifierMirror();
        showDeskToast('🔍 Move the magnifying glass over the book to inspect! (Esc to put down)');
    }
}

document.addEventListener('pointermove', (e) => {
    if (!magActive) return;
    updateMagnifierPosition(e.clientX, e.clientY);
}, { passive: true });

if (propGlass) {
    propGlass.addEventListener('click', () => {
        Sound.click();
        setMagActive(!magActive);
    });
}
if (btnPutMagDown) {
    btnPutMagDown.addEventListener('click', () => {
        Sound.click();
        setMagActive(false);
    });
}
if (btnMagZoomIn) {
    btnMagZoomIn.addEventListener('click', () => {
        magZoom = Math.min(2.5, +(magZoom + 0.25).toFixed(2));
        if (magZoomLabel) magZoomLabel.textContent = `${magZoom}×`;
        updateMagnifierPosition(magLastX, magLastY);
        Sound.click();
    });
}
if (btnMagZoomOut) {
    btnMagZoomOut.addEventListener('click', () => {
        magZoom = Math.max(1.25, +(magZoom - 0.25).toFixed(2));
        if (magZoomLabel) magZoomLabel.textContent = `${magZoom}×`;
        updateMagnifierPosition(magLastX, magLastY);
        Sound.click();
    });
}

// Succulent rustle
if (propPlant) {
    propPlant.addEventListener('click', () => {
        Sound.click();
        replayAnim(propPlant, 'wiggling');
        showDeskToast('🪴 Happy desk succulent!');
    });
}

wireDrawableCanvas(bookInkCanvas, true);
wireDrawableCanvas(noteInkCanvas, false);
window.addEventListener('resize', () => {
    resizeInkCanvas(noteInkCanvas, true);
    resizeInkCanvas(bookInkCanvas, true);
    scheduleMagSync();
});
setTimeout(() => resizeInkCanvas(noteInkCanvas, false), 100);

// ---------------- Boot ----------------
updateHud();
renderBonusPips();
updateClosedCoverText();
