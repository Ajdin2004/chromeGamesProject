// ============================================================
//  Flag Guessr — Daily flag guessing game
//  Modes: Daily, Endless, Quiz (Multiple Choice + Blitz 10s)
// ============================================================

// --- Sound & Motion Integration with CG Shell ---
function isMotionOn() {
    return !window.CG || window.CG.getTheme().motion === 'on';
}

function isAudioMuted() {
    if (window.CG && typeof window.CG.isMuted === 'function') {
        return window.CG.isMuted();
    }
    try { return localStorage.getItem('flagguessr_sfx_enabled') === 'false'; } catch (e) { return false; }
}

if (window.CG && typeof window.CG.onMuteChange === 'function') {
    window.CG.onMuteChange((muted) => {
        try { localStorage.setItem('flagguessr_sfx_enabled', String(!muted)); } catch (e) { /* ignore */ }
    });
}

const Sound = {
    play(type) {
        if (isAudioMuted()) return;
        if (window.CG && typeof window.CG.sfx === 'function') {
            window.CG.sfx(type);
        }
    },
    guess() { this.play('pop'); },
    correct() { this.play('correct'); },
    wrong() { this.play('wrong'); },
    win() { this.play('win'); },
    lose() { this.play('fail'); },
    hint() { this.play('score'); },
    click() { this.play('click'); }
};

// --- Country Coordinates (lat, lon) for Distance & Compass Direction ---
const COUNTRY_COORDS = {
    AF:[33.9,67.7],AL:[41.1,20.1],DZ:[28.0,1.7],AD:[42.5,1.5],AO:[-11.2,17.9],
    AG:[17.1,-61.8],AR:[-38.4,-63.6],AM:[40.1,45.0],AU:[-25.3,133.8],AT:[47.5,14.6],
    AZ:[40.1,47.6],BS:[25.0,-77.4],BH:[26.0,50.6],BD:[23.7,90.4],BB:[13.2,-59.5],
    BY:[53.7,27.9],BE:[50.5,4.5],BZ:[17.2,-88.5],BJ:[9.3,2.3],BT:[27.5,90.4],
    BO:[-16.3,-63.6],BA:[43.9,17.7],BW:[-22.3,24.7],BR:[-14.2,-51.9],BN:[4.5,114.7],
    BG:[42.7,25.5],BF:[12.2,-1.6],BI:[-3.4,29.9],KH:[12.6,105.0],CM:[7.4,12.4],
    CA:[56.1,-106.3],CV:[16.5,-23.0],CF:[6.6,20.9],TD:[15.5,18.7],CL:[-35.7,-71.5],
    CN:[35.9,104.2],CO:[4.6,-74.3],KM:[-11.6,43.3],CG:[-0.2,15.8],CD:[-4.0,21.8],
    CR:[9.7,-83.8],HR:[45.1,15.2],CU:[21.5,-77.8],CY:[35.1,33.4],CZ:[49.8,15.5],
    DK:[56.3,9.5],DJ:[11.8,42.6],DM:[15.4,-61.4],DO:[18.7,-70.2],EC:[-1.8,-78.2],
    EG:[26.8,30.8],SV:[13.8,-88.9],GQ:[1.7,10.3],ER:[15.2,39.8],EE:[58.6,25.0],
    SZ:[-26.5,31.5],ET:[9.1,40.5],FJ:[-17.7,178.1],FI:[61.9,25.7],FR:[46.2,2.2],
    GA:[-0.8,11.6],GM:[13.4,-15.3],GE:[42.3,43.4],DE:[51.2,10.5],GH:[7.9,-1.0],
    GR:[39.1,21.8],GD:[12.1,-61.7],GT:[15.8,-90.2],GN:[9.9,-9.7],GW:[11.8,-15.2],
    GY:[4.9,-58.9],HT:[19.0,-72.3],HN:[15.2,-86.2],HU:[47.2,19.5],IS:[64.9,-19.0],
    IN:[20.6,79.0],ID:[-0.8,113.9],IR:[32.4,53.7],IQ:[33.2,43.7],IE:[53.4,-8.2],
    IL:[31.0,34.9],PS:[31.9,35.2],IT:[41.9,12.6],JM:[18.1,-77.3],JP:[36.2,138.3],
    JO:[30.6,36.2],KZ:[48.0,66.9],KE:[-0.0,37.9],KI:[1.9,-157.4],KW:[29.3,47.5],
    KG:[41.2,74.8],LA:[19.9,102.5],LV:[56.9,24.6],LB:[33.9,35.9],LS:[-29.6,28.2],
    LR:[6.4,-9.4],LY:[26.3,17.2],LI:[47.2,9.6],LT:[55.2,23.9],LU:[49.8,6.1],
    MG:[-18.8,46.9],MW:[-13.3,34.3],MY:[4.2,101.9],MV:[3.2,73.2],ML:[17.6,-4.0],
    MT:[35.9,14.4],MH:[7.1,171.2],MR:[21.0,-10.9],MU:[-20.3,57.6],MX:[23.6,-102.6],
    FM:[7.4,150.6],MD:[47.4,28.4],MC:[43.7,7.4],MN:[46.9,103.8],ME:[42.7,19.4],
    MA:[31.8,-7.1],MZ:[-18.7,35.5],MM:[21.9,96.0],NA:[-22.9,18.5],NR:[-0.5,166.9],
    NP:[28.4,84.1],NL:[52.1,5.3],NZ:[-40.9,174.9],NI:[12.9,-85.2],NE:[17.6,8.1],
    NG:[9.1,8.7],KP:[40.3,127.5],MK:[41.6,21.7],NO:[60.5,8.5],OM:[21.5,55.9],
    PK:[30.4,69.3],PW:[7.5,134.6],PA:[8.5,-80.8],PG:[-6.3,143.9],PY:[-23.4,-58.4],
    PE:[-9.2,-75.0],PH:[12.9,121.8],PL:[51.9,19.1],PT:[39.4,-8.2],QA:[25.4,51.2],
    RO:[45.9,25.0],RU:[61.5,105.3],RW:[-1.9,29.9],KN:[17.4,-62.8],LC:[13.9,-61.0],
    VC:[13.3,-61.2],WS:[-13.8,-172.1],SM:[43.9,12.5],ST:[0.2,6.6],SA:[23.9,45.1],
    SN:[14.5,-14.5],RS:[44.0,21.0],SC:[-4.7,55.5],SL:[8.5,-11.8],SG:[1.4,103.8],
    SK:[48.7,19.7],SI:[46.2,15.0],SB:[-9.6,160.2],SO:[5.2,46.2],ZA:[-30.6,22.9],
    KR:[35.9,127.8],SS:[6.9,31.3],ES:[40.5,-3.7],LK:[7.9,80.8],SD:[12.9,30.2],
    SR:[3.9,-56.0],SE:[60.1,18.6],CH:[46.8,8.2],SY:[34.8,39.0],TW:[23.7,121.0],
    TJ:[38.9,71.3],TZ:[-6.4,34.9],TH:[15.9,100.9],TL:[-8.9,125.7],TG:[8.6,0.8],
    TO:[-21.2,-175.2],TT:[10.7,-61.2],TN:[33.9,9.5],TR:[39.0,35.2],TM:[39.0,59.6],
    TV:[-7.1,177.6],UG:[1.4,32.3],UA:[48.4,31.2],AE:[23.4,53.8],GB:[55.4,-3.4],
    US:[37.1,-95.7],UY:[-32.5,-55.8],UZ:[41.4,64.6],VU:[-15.4,166.9],VA:[41.9,12.5],
    VE:[6.4,-66.6],VN:[14.1,108.3],YE:[15.6,48.5],ZM:[-13.1,27.8],ZW:[-19.0,29.2]
};

function getCoords(country) {
    if (!country || !country.code) return null;
    return COUNTRY_COORDS[country.code.toUpperCase()] || null;
}

function haversineKm(c1, c2) {
    const p1 = getCoords(c1);
    const p2 = getCoords(c2);
    if (!p1 || !p2) return null;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(p2[0] - p1[0]);
    const dLon = toRad(p2[1] - p1[1]);
    const a = Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(p1[0])) * Math.cos(toRad(p2[0])) * Math.sin(dLon / 2) ** 2;
    return Math.round(2 * R * Math.asin(Math.min(1, Math.sqrt(a))));
}

function bearingArrow(fromCountry, toCountry) {
    const p1 = getCoords(fromCountry);
    const p2 = getCoords(toCountry);
    if (!p1 || !p2) return '';
    const toRad = (deg) => (deg * Math.PI) / 180;
    const lat1 = toRad(p1[0]);
    const lat2 = toRad(p2[0]);
    const dLon = toRad(p2[1] - p1[1]);
    const y = Math.sin(dLon) * Math.cos(lat2);
    const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
    const deg = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
    const arrows = ['⬆️', '↗️', '➡️', '↘️', '⬇️', '↙️', '⬅️', '↖️'];
    return arrows[Math.round(deg / 45) % 8];
}

function findNearestCountry(target) {
    if (!target || COUNTRIES.length < 2) return null;
    let best = null;
    let bestDist = Infinity;
    for (const c of COUNTRIES) {
        if (c.name === target.name) continue;
        const d = haversineKm(target, c);
        if (d !== null && d < bestDist) {
            bestDist = d;
            best = c;
        }
    }
    return best;
}

// --- Data & State ---
const FLAGS_URL = '../data/flags.json';
const FLAG_CDN = 'https://flagcdn.com/w320/';
const FLAG_MINI_CDN = 'https://flagcdn.com/w40/';

let COUNTRIES = [];
let TARGET_COUNTRY = null;
function getLocalDateStr(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
let TODAY_DATE_STR = getLocalDateStr();
const MAX_GUESSES = 6;
const MAX_HINTS = 3;
let guessesHistory = [];
let gameOver = false;
let hintsUsed = 0;
let currentMatches = [];
let suggestionActiveIndex = -1;
let lastGameWon = false;
let gameMode = 'daily'; // 'daily' | 'endless' | 'quiz'
let endlessRound = 1;
let endlessWins = 0;
let endlessStreak = 0;
let endlessUsedCountries = new Set();

// Quiz mode state
let quizRound = 1;
let quizScore = 0;
let quizPoints = 0;
let quizStreak = 0;
let quizTotal = 10;
let quizAnswered = false;
let quizBlitzEnabled = false;
let quizTimerId = null;
let quizNextTimeoutId = null;
let quizTimeLeft = 10;
const QUIZ_BLITZ_SECONDS = 10;

function escapeHtml(str) {
    return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// --- Multiplayer State (declared before boot fetchFlagsData to avoid TDZ) ---
const mpFlag = {
    mode: '1v1',
    quizRounds: [],
    localId: 'local',
    playerIndex: 0,
    playerCount: 2,
    roster: [],
    byId: {},
    coopTurn: 0,
    receivingRemote: false,
    resultShown: false
};

// DOM Elements
const inputEl = document.getElementById('country-input');
const inputWrapper = document.getElementById('input-wrapper');
const btnGuess = document.getElementById('btn-guess');
const suggestionsEl = document.getElementById('suggestions');
const guessesContainer = document.getElementById('guesses-container');
const toastEl = document.getElementById('toast');
const hintBox = document.getElementById('hint-box');
const hintCountEl = document.getElementById('hint-count');
const btnHint = document.getElementById('btn-hint');
const btnStats = document.getElementById('btn-stats');
const btnHelp = document.getElementById('btn-help');
const btnDailyMode = document.getElementById('btn-daily-mode');
const btnEndlessMode = document.getElementById('btn-endless-mode');
const btnMcMode = document.getElementById('btn-mc-mode');
const hudStatsPill = document.getElementById('hud-stats-pill');
const endlessCounterEl = document.getElementById('endless-counter');
const endlessRoundEl = document.getElementById('endless-round');
const endlessScoreEl = document.getElementById('endless-score');
const endlessWinsEl = document.getElementById('endless-wins');
const endlessStreakEl = document.getElementById('endless-streak');
const countdownBar = document.getElementById('countdown-bar');
const countdownEl = document.getElementById('countdown');
const flagImage = document.getElementById('flag-image');
const selectionMode = document.getElementById('selection-mode');
const mcContainer = document.getElementById('mc-container');
const mcGrid = document.getElementById('mc-grid');
const mcRoundEl = document.getElementById('mc-round');
const mcTotalEl = document.getElementById('mc-total');
const mcScoreEl = document.getElementById('mc-score');
const mcPointsEl = document.getElementById('mc-points');
const mcStreakEl = document.getElementById('mc-streak');
const mcFeedback = document.getElementById('mc-feedback');
const btnBlitzToggle = document.getElementById('btn-blitz-toggle');
const quizTimerWrap = document.getElementById('quiz-timer-wrap');
const quizTimerFill = document.getElementById('quiz-timer-fill');
const quizTimerLabel = document.getElementById('quiz-timer-label');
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

// Victory modal elements
const winFlagImg = document.getElementById('win-flag-img');
const winName = document.getElementById('win-name');
const winCapital = document.getElementById('win-capital');
const winContinent = document.getElementById('win-continent');
const winPopulation = document.getElementById('win-population');
const winGuesses = document.getElementById('win-guesses');
const guessDistributionEl = document.getElementById('guess-distribution');
const btnShare = document.getElementById('btn-share');
const btnCloseWin = document.getElementById('btn-close-win');

// Game over modal elements
const loseFlagImg = document.getElementById('lose-flag-img');
const loseName = document.getElementById('lose-name');
const loseCapital = document.getElementById('lose-capital');
const loseContinent = document.getElementById('lose-continent');
const losePopulation = document.getElementById('lose-population');
const loseCode = document.getElementById('lose-code');
const btnShareLose = document.getElementById('btn-share-lose');
const btnCloseLose = document.getElementById('btn-close-lose');

// Stats modal elements
const statsPlayedEl = document.getElementById('stats-played');
const statsWonEl = document.getElementById('stats-won');
const statsStreakEl = document.getElementById('stats-streak');
const statsMaxStreakEl2 = document.getElementById('stats-max-streak');
const statsDistributionEl = document.getElementById('stats-distribution');
const btnCloseStats = document.getElementById('btn-close-stats');

// Help modal
const btnCloseHelp = document.getElementById('btn-close-help');

let confettiAnimId = null;

// --- Stats System ---
const STATS_KEY = 'flagguessr_stats';

function getStats() {
    const defaultStats = {
        played: 0,
        won: 0,
        currentStreak: 0,
        maxStreak: 0,
        distribution: [0, 0, 0, 0, 0, 0],
        lastPlayedDate: null
    };
    try {
        const saved = JSON.parse(localStorage.getItem(STATS_KEY));
        if (!saved || typeof saved !== 'object') return defaultStats;
        const toNonNegInt = (v) => {
            const n = Number(v);
            return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
        };
        const dist = Array.isArray(saved.distribution) && saved.distribution.length === 6
            ? saved.distribution.map(toNonNegInt)
            : [0, 0, 0, 0, 0, 0];
        return {
            played: toNonNegInt(saved.played),
            won: toNonNegInt(saved.won),
            currentStreak: toNonNegInt(saved.currentStreak),
            maxStreak: toNonNegInt(saved.maxStreak),
            distribution: dist,
            lastPlayedDate: typeof saved.lastPlayedDate === 'string' ? saved.lastPlayedDate : null
        };
    } catch (e) {
        return defaultStats;
    }
}

function saveStats(stats) {
    try { localStorage.setItem(STATS_KEY, JSON.stringify(stats)); } catch (e) { /* ignore */ }
}

function updateStatsDisplay() {
    const stats = getStats();
    statStreakEl.textContent = stats.currentStreak;
    statMaxStreakEl.textContent = stats.maxStreak;
    const winRate = stats.played > 0 ? Math.round((stats.won / stats.played) * 100) : 0;
    statWinrateEl.textContent = winRate + '%';
    try { localStorage.setItem('flagguessr_streak', String(stats.currentStreak)); } catch (e) { /* ignore */ }
}

function recordGameResult(won, guessesUsed) {
    if (window.CGMP && CGMP.isActive()) return;
    const stats = getStats();
    const today = TODAY_DATE_STR;

    if (stats.lastPlayedDate === today) return;

    const yesterdayDate = new Date();
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const yesterdayStr = getLocalDateStr(yesterdayDate);

    stats.played++;
    if (won) {
        stats.won++;
        stats.currentStreak = stats.lastPlayedDate === yesterdayStr ? stats.currentStreak + 1 : 1;
        stats.maxStreak = Math.max(stats.maxStreak, stats.currentStreak);
        if (guessesUsed >= 1 && guessesUsed <= 6) {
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
function buildShareText(won) {
    const lines = [];
    const modeLabel = gameMode === 'daily' ? 'Daily' : (gameMode === 'endless' ? 'Endless' : 'Quiz');
    const roundNum = gameMode === 'daily'
        ? Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 86400000)
        : endlessRound;

    if (gameMode === 'quiz') {
        lines.push(`🚩 Flag Guessr Quiz${quizBlitzEnabled ? ' ⚡Blitz' : ''} ${quizScore}/${quizTotal} (${quizPoints} pts)`);
        return lines.join('\n');
    }

    lines.push(`🚩 Flag Guessr ${modeLabel} #${roundNum} ${won ? guessesHistory.length : 'X'}/${MAX_GUESSES}`);
    if (hintsUsed > 0) lines[0] += ` 💡${hintsUsed}`;
    lines.push('');

    guessesHistory.forEach(guess => {
        if (guess.isCorrect) {
            lines.push('🟩 🎯');
        } else {
            const tile = (guess.sameContinent || (typeof guess.distanceKm === 'number' && guess.distanceKm <= 1500)) ? '🟨' : '⬛';
            const dir = guess.arrow || '';
            const dist = typeof guess.distanceKm === 'number' ? ` ${guess.distanceKm.toLocaleString()}km` : '';
            lines.push(`${tile}${dir}${dist}`);
        }
    });

    return lines.join('\n');
}

async function shareResults(btn) {
    const text = window.location.href.split(/[?#]/)[0];
    Sound.click();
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
    if (window.CG && typeof window.CG.toast === 'function') {
        window.CG.toast('Results copied to clipboard!');
    }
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

// --- Confetti (motion-gated) ---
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

    const accent = (window.CG && window.CG.getTheme().accent) || '#00d9ee';
    const pieces = Array.from({ length: 120 }, () => ({
        x: Math.random() * width,
        y: Math.random() * height - height,
        size: Math.random() * 10 + 5,
        color: [accent, '#facc15', '#22c55e', '#eab308', '#ef4444', '#a855f7'][Math.floor(Math.random() * 6)],
        speedY: Math.random() * 120 + 80,
        speedX: (Math.random() - 0.5) * 120,
        rotation: Math.random() * 360,
        rotationSpeed: (Math.random() - 0.5) * 360
    }));

    let lastTime = performance.now();

    function draw(now) {
        if (!isMotionOn()) {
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

        if (victoryModal.classList.contains('active')) {
            confettiAnimId = requestAnimationFrame(draw);
        } else {
            confettiAnimId = null;
            ctx.clearRect(0, 0, width, height);
        }
    }

    if (confettiAnimId) cancelAnimationFrame(confettiAnimId);
    confettiAnimId = requestAnimationFrame(draw);
}

// --- Guess Distribution Display ---
function renderGuessDistribution(container, stats, highlightGuess = null) {
    container.innerHTML = '';
    const maxCount = Math.max(...stats.distribution, 1);
    for (let i = 0; i < 6; i++) {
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

// --- Modals ---
btnStats.addEventListener('click', () => {
    Sound.click();
    const stats = getStats();
    statsPlayedEl.textContent = stats.played;
    statsWonEl.textContent = stats.won;
    statsStreakEl.textContent = stats.currentStreak;
    statsMaxStreakEl2.textContent = stats.maxStreak;
    renderGuessDistribution(statsDistributionEl, stats);
    showModal(statsModal);
});

btnCloseStats.addEventListener('click', () => hideModal(statsModal));
statsModal.addEventListener('click', (e) => { if (e.target === statsModal) hideModal(statsModal); });

btnHelp.addEventListener('click', () => { Sound.click(); showModal(helpModal); });
btnCloseHelp.addEventListener('click', () => hideModal(helpModal));
helpModal.addEventListener('click', (e) => { if (e.target === helpModal) hideModal(helpModal); });

btnCloseWin.addEventListener('click', () => {
    hideModal(victoryModal);
    if (confettiAnimId) {
        cancelAnimationFrame(confettiAnimId);
        confettiAnimId = null;
    }
});
victoryModal.addEventListener('click', (e) => {
    if (e.target === victoryModal) btnCloseWin.click();
});

btnShare.addEventListener('click', () => shareResults(btnShare, true));

// --- Mode Switching ---
function setGameMode(mode) {
    stopQuizTimer();
    if (!COUNTRIES.length) return;
    gameMode = mode;
    btnDailyMode.classList.toggle('active', mode === 'daily');
    btnEndlessMode.classList.toggle('active', mode === 'endless');
    btnMcMode.classList.toggle('active', mode === 'quiz');

    btnHint.style.display = mode === 'quiz' ? 'none' : 'inline-flex';
    hudStatsPill.style.display = mode === 'daily' ? 'inline-flex' : 'none';

    if (mode === 'daily') {
        endlessCounterEl.classList.remove('visible');
        endlessScoreEl.style.display = 'none';
        countdownBar.style.display = 'flex';
        selectionMode.style.display = 'flex';
        mcContainer.style.display = 'none';
        inputEl.placeholder = "Enter country name...";
        toastEl.textContent = "Guess today's mystery country!";
        resetToDaily();
    } else if (mode === 'endless') {
        endlessCounterEl.classList.add('visible');
        endlessScoreEl.style.display = 'block';
        countdownBar.style.display = 'none';
        selectionMode.style.display = 'flex';
        mcContainer.style.display = 'none';
        inputEl.placeholder = "Enter country name...";
        toastEl.textContent = "Endless mode! Guess the mystery country!";
        startEndlessRound();
    } else {
        endlessCounterEl.classList.remove('visible');
        endlessScoreEl.style.display = 'none';
        countdownBar.style.display = 'none';
        selectionMode.style.display = 'none';
        mcContainer.style.display = 'flex';
        startQuizGame();
    }
}

function resetBoard() {
    guessesHistory = [];
    gameOver = false;
    lastGameWon = false;
    hintsUsed = 0;
    hintCountEl.textContent = String(MAX_HINTS);
    btnHint.disabled = false;
    hintBox.style.display = 'none';
    hintBox.innerHTML = '';
    guessesContainer.innerHTML = '';
    inputEl.disabled = false;
    btnGuess.disabled = false;
    inputEl.value = '';
    suggestionsEl.style.display = 'none';
    currentMatches = [];
    suggestionActiveIndex = -1;
    flagImage.classList.remove('revealed', 'reveal-pop');
    flagImage.classList.add('loading');
    btnNextRound.onclick = null;
    btnNextRoundLose.onclick = null;
    btnNextRound.style.display = 'none';
    btnNextRoundLose.style.display = 'none';
}

function setFlag(country) {
    if (!country) return;
    flagImage.classList.add('loading');
    flagImage.src = `${FLAG_CDN}${country.code.toLowerCase()}.png`;
    flagImage.onload = () => {
        flagImage.classList.remove('loading');
    };
    flagImage.onerror = () => {
        flagImage.classList.remove('loading');
        flagImage.src = '';
    };
}

function revealFlagVisual() {
    flagImage.classList.add('revealed');
    if (isMotionOn()) {
        flagImage.classList.remove('reveal-pop');
        void flagImage.offsetWidth;
        flagImage.classList.add('reveal-pop');
    }
}

function startEndlessRound() {
    if (!COUNTRIES.length) return;
    resetBoard();
    const available = COUNTRIES.filter(c => !endlessUsedCountries.has(c.name));
    if (available.length === 0) {
        endlessUsedCountries.clear();
        TARGET_COUNTRY = COUNTRIES[Math.floor(Math.random() * COUNTRIES.length)];
    } else {
        TARGET_COUNTRY = available[Math.floor(Math.random() * available.length)];
    }
    endlessUsedCountries.add(TARGET_COUNTRY.name);
    endlessRoundEl.textContent = endlessRound;
    endlessWinsEl.textContent = endlessWins;
    endlessStreakEl.textContent = endlessStreak;
    setFlag(TARGET_COUNTRY);
    toastEl.textContent = `Endless Round ${endlessRound} — guess the mystery flag!`;
}

function resetToDaily() {
    if (!COUNTRIES.length) return;
    resetBoard();
    const now = new Date();
    const seed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
    TARGET_COUNTRY = COUNTRIES[seed % COUNTRIES.length];
    setFlag(TARGET_COUNTRY);
    restoreProgress();
    if (!gameOver) {
        toastEl.textContent = "Guess today's mystery country!";
    }
}

btnDailyMode.addEventListener('click', () => {
    if (gameMode === 'daily') return;
    Sound.click();
    setGameMode('daily');
});

btnEndlessMode.addEventListener('click', () => {
    if (gameMode === 'endless') return;
    Sound.click();
    setGameMode('endless');
});

btnMcMode.addEventListener('click', () => {
    if (gameMode === 'quiz') return;
    Sound.click();
    setGameMode('quiz');
});

// --- Quiz Mode & Timed Blitz ---
function stopQuizTimer() {
    if (quizTimerId) {
        clearInterval(quizTimerId);
        quizTimerId = null;
    }
    if (quizNextTimeoutId) {
        clearTimeout(quizNextTimeoutId);
        quizNextTimeoutId = null;
    }
}

function updateQuizTimerUI() {
    const pct = Math.max(0, (quizTimeLeft / QUIZ_BLITZ_SECONDS) * 100);
    quizTimerFill.style.width = pct + '%';
    quizTimerFill.classList.toggle('danger', pct < 35);
    quizTimerLabel.textContent = `${Math.max(0, quizTimeLeft).toFixed(1)}s`;
}

function startQuizTimer() {
    stopQuizTimer();
    if (!quizBlitzEnabled) {
        quizTimerWrap.classList.remove('visible');
        return;
    }
    quizTimerWrap.classList.add('visible');
    quizTimeLeft = QUIZ_BLITZ_SECONDS;
    updateQuizTimerUI();

    quizTimerId = setInterval(() => {
        if (quizAnswered || gameMode !== 'quiz') {
            stopQuizTimer();
            return;
        }
        quizTimeLeft -= 0.1;
        updateQuizTimerUI();
        if (quizTimeLeft <= 0) {
            stopQuizTimer();
            handleQuizTimeout();
        }
    }, 100);
}

btnBlitzToggle.addEventListener('click', () => {
    Sound.click();
    quizBlitzEnabled = !quizBlitzEnabled;
    btnBlitzToggle.classList.toggle('active', quizBlitzEnabled);
    btnBlitzToggle.setAttribute('aria-pressed', String(quizBlitzEnabled));
    btnBlitzToggle.innerHTML = `<i class="fa-solid fa-stopwatch"></i> Blitz 10s: ${quizBlitzEnabled ? 'ON' : 'OFF'}`;
    if (gameMode === 'quiz') {
        startQuizGame();
    }
});

function startQuizGame() {
    stopQuizTimer();
    quizRound = 1;
    quizScore = 0;
    quizPoints = 0;
    quizStreak = 0;
    quizAnswered = false;
    mcRoundEl.textContent = quizRound;
    mcTotalEl.textContent = quizTotal;
    mcScoreEl.textContent = quizScore;
    mcPointsEl.textContent = quizPoints;
    mcStreakEl.textContent = quizStreak;
    mcFeedback.textContent = quizBlitzEnabled ? 'Blitz active! Answer within 10s for speed bonus!' : 'Pick the correct country!';
    loadQuizRound();
}

function loadQuizRound() {
    if (!COUNTRIES.length) return;
    quizAnswered = false;
    mcRoundEl.textContent = quizRound;
    mcGrid.innerHTML = '';

    const mpOn = window.CGMP && CGMP.isActive() && mpFlag.mode === '1v1' && mpFlag.quizRounds.length >= quizRound;
    let options;
    if (mpOn) {
        const rd = mpFlag.quizRounds[quizRound - 1];
        TARGET_COUNTRY = rd.target;
        options = rd.options;
    } else {
        TARGET_COUNTRY = COUNTRIES[Math.floor(Math.random() * COUNTRIES.length)];
        const distractors = COUNTRIES.filter(c => c.name !== TARGET_COUNTRY.name);
        const shuffled = [...distractors].sort(() => Math.random() - 0.5).slice(0, 3);
        options = [TARGET_COUNTRY, ...shuffled].sort(() => Math.random() - 0.5);
    }
    setFlag(TARGET_COUNTRY);

    options.forEach((country, idx) => {
        const btn = document.createElement('button');
        btn.className = 'mc-btn';
        btn.dataset.name = country.name;

        const span = document.createElement('span');
        span.textContent = country.name;

        const keycap = document.createElement('span');
        keycap.className = 'mc-keycap';
        keycap.textContent = String(idx + 1);

        btn.appendChild(span);
        btn.appendChild(keycap);
        btn.addEventListener('click', () => handleQuizAnswer(country, btn));
        mcGrid.appendChild(btn);
    });

    startQuizTimer();
}

function handleQuizTimeout() {
    if (quizAnswered || gameMode !== 'quiz') return;
    quizAnswered = true;
    const allBtns = mcGrid.querySelectorAll('.mc-btn');
    allBtns.forEach(b => {
        b.disabled = true;
        if (b.dataset.name === TARGET_COUNTRY.name) {
            b.classList.add('correct');
        }
    });
    quizStreak = 0;
    mcStreakEl.textContent = quizStreak;
    mcFeedback.textContent = `⏰ Time's up! It was ${TARGET_COUNTRY.name}`;
    Sound.wrong();

    if (window.CGMP && CGMP.isActive() && mpFlag.mode === '1v1') {
        const me = mpFlagEnsurePlayer(mpFlag.localId);
        me.round = quizRound;
        me.score = quizScore;
        me.points = quizPoints;
        CGMP.send('quiz_progress', { round: quizRound, score: quizScore, points: quizPoints });
        mpFlagRefreshHud();
    }

    quizNextTimeoutId = setTimeout(() => {
        quizNextTimeoutId = null;
        if (gameMode !== 'quiz') return;
        quizRound++;
        if (quizRound > quizTotal) endQuizGame();
        else loadQuizRound();
    }, 1350);
}

function handleQuizAnswer(country, btn) {
    if (quizAnswered) return;
    stopQuizTimer();
    quizAnswered = true;

    const isCorrect = country.name === TARGET_COUNTRY.name;
    const allBtns = mcGrid.querySelectorAll('.mc-btn');

    allBtns.forEach(b => {
        b.disabled = true;
        if (b.dataset.name === TARGET_COUNTRY.name) {
            b.classList.add('correct');
        }
    });

    if (isCorrect) {
        btn.classList.add('correct');
        quizScore++;
        quizStreak++;
        const speedBonus = quizBlitzEnabled ? Math.max(0, Math.round(quizTimeLeft * 10)) : 0;
        const gained = 100 + speedBonus;
        quizPoints += gained;
        mcScoreEl.textContent = quizScore;
        mcPointsEl.textContent = quizPoints;
        mcStreakEl.textContent = quizStreak;
        mcFeedback.textContent = speedBonus > 0
            ? `✅ Correct! +${gained} pts (+${speedBonus} speed)`
            : `✅ Correct! ${TARGET_COUNTRY.name}`;
        Sound.correct();
    } else {
        btn.classList.add('wrong');
        quizStreak = 0;
        mcStreakEl.textContent = quizStreak;
        mcFeedback.textContent = `❌ Wrong! It was ${TARGET_COUNTRY.name}`;
        Sound.wrong();
    }

    if (window.CGMP && CGMP.isActive() && mpFlag.mode === '1v1') {
        const me = mpFlagEnsurePlayer(mpFlag.localId);
        me.round = quizRound;
        me.score = quizScore;
        me.points = quizPoints;
        CGMP.send('quiz_progress', { round: quizRound, score: quizScore, points: quizPoints });
        mpFlagRefreshHud();
    }

    quizNextTimeoutId = setTimeout(() => {
        quizNextTimeoutId = null;
        if (gameMode !== 'quiz') return;
        quizRound++;
        if (quizRound > quizTotal) {
            endQuizGame();
        } else {
            loadQuizRound();
        }
    }, 1350);
}

function endQuizGame() {
    stopQuizTimer();
    if (window.CGMP && CGMP.isActive() && mpFlag.mode === '1v1') {
        const me = mpFlagEnsurePlayer(mpFlag.localId);
        me.score = quizScore;
        me.points = quizPoints;
        me.round = quizTotal;
        me.done = true;
        CGMP.send('quiz_done', { score: quizScore, points: quizPoints });
        mpFlagRefreshHud();
        mpFlagCheckQuizEnd();
        if (!mpFlag.resultShown) {
            mcFeedback.textContent = `Finished (${quizPoints} pts)! Waiting for other players…`;
        }
        return;
    }
    mcFeedback.textContent = `Quiz Complete! ${quizScore}/${quizTotal} (${quizPoints} pts)`;
    revealFlagVisual();

    if (quizScore >= 7) {
        Sound.win();
        runConfetti();
    }

    winFlagImg.src = `${FLAG_CDN}${TARGET_COUNTRY.code.toLowerCase()}.png`;
    winName.textContent = TARGET_COUNTRY.name;
    winCapital.textContent = TARGET_COUNTRY.capital;
    winContinent.textContent = TARGET_COUNTRY.continent;
    winPopulation.textContent = TARGET_COUNTRY.population;
    winGuesses.textContent = `${quizScore}/${quizTotal} (${quizPoints} pts)`;
    guessDistributionEl.innerHTML = '';
    btnNextRound.style.display = 'block';
    btnNextRound.innerHTML = '<i class="fa-solid fa-rotate-right"></i> Play Again';
    btnNextRound.onclick = () => {
        btnNextRound.onclick = null;
        btnNextRound.style.display = 'none';
        hideModal(victoryModal);
        startQuizGame();
    };
    showModal(victoryModal);
}

// --- Progressive Hints ---
function renderHintContent(level) {
    if (!TARGET_COUNTRY) return '';
    const coords = getCoords(TARGET_COUNTRY);
    const hemi = coords
        ? `${coords[0] >= 0 ? 'Northern' : 'Southern'} & ${coords[1] >= 0 ? 'Eastern' : 'Western'} Hemisphere`
        : escapeHtml(TARGET_COUNTRY.continent);
    const nearest = findNearestCountry(TARGET_COUNTRY);
    const parts = [];
    if (level >= 1) {
        parts.push(`<strong>1.</strong> Continent: <strong>${escapeHtml(TARGET_COUNTRY.continent)}</strong> (${hemi})`);
    }
    if (level >= 2) {
        parts.push(`<strong>2.</strong> Capital: <strong>${escapeHtml(TARGET_COUNTRY.capital)}</strong> · Pop: <strong>${escapeHtml(TARGET_COUNTRY.population)}</strong>`);
    }
    if (level >= 3) {
        const nearText = nearest ? `Nearest: <strong>${escapeHtml(nearest.name)}</strong>` : '';
        parts.push(`<strong>3.</strong> Starts with '<strong>${escapeHtml(TARGET_COUNTRY.name.charAt(0))}</strong>' (${TARGET_COUNTRY.name.length} chars)${nearText ? ' · ' + nearText : ''}`);
    }
    return parts.join('<br>');
}

function useHint() {
    if (gameOver || !TARGET_COUNTRY) return;
    if (gameMode === 'quiz') return;
    if (hintsUsed >= MAX_HINTS) {
        toastEl.textContent = "No hints remaining!";
        return;
    }
    hintsUsed++;
    hintCountEl.textContent = String(MAX_HINTS - hintsUsed);
    if (hintsUsed >= MAX_HINTS) btnHint.disabled = true;
    Sound.hint();

    hintBox.style.display = 'block';
    hintBox.innerHTML = `<i class="fa-solid fa-lightbulb"></i> ${renderHintContent(hintsUsed)}`;
    if (window.CGMP && CGMP.isActive() && mpFlag.mode === 'coop') {
        CGMP.send('coop_hint', { level: hintsUsed });
    }
    if (gameMode === 'daily') saveProgress(false);
}

btnHint.addEventListener('click', useHint);

// --- Autocomplete ---
function handleAutocomplete() {
    const val = inputEl.value.toLowerCase().trim();
    suggestionsEl.innerHTML = '';

    if (!val || COUNTRIES.length === 0) {
        currentMatches = [];
        suggestionsEl.style.display = 'none';
        return;
    }

    currentMatches = COUNTRIES.filter(c =>
        c.name.toLowerCase().includes(val)
    ).sort((a, b) => {
        const aName = a.name.toLowerCase();
        const bName = b.name.toLowerCase();
        const aStarts = aName.startsWith(val);
        const bStarts = bName.startsWith(val);

        if (aStarts && !bStarts) return -1;
        if (!aStarts && bStarts) return 1;

        return aName.localeCompare(bName);
    }).slice(0, 8);

    if (currentMatches.length > 0) {
        suggestionsEl.style.display = 'block';
        currentMatches.forEach((c, idx) => {
            const div = document.createElement('div');
            div.className = `suggestion-item ${idx === 0 ? 'active' : ''}`;
            div.setAttribute('role', 'option');
            div.dataset.index = idx;

            const info = document.createElement('div');
            info.className = 'suggestion-info';

            const nameSpan = document.createElement('span');
            nameSpan.textContent = c.name;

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
                selectCountry(c.name);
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

function selectCountry(name) {
    inputEl.value = name;
    suggestionsEl.style.display = 'none';
    inputEl.focus();
}

function triggerShake() {
    if (!isMotionOn()) return;
    inputWrapper.classList.remove('shake');
    void inputWrapper.offsetWidth;
    inputWrapper.classList.add('shake');
}

inputEl.addEventListener('keydown', e => {
    const isSuggestionsVisible = suggestionsEl.style.display === 'block' && currentMatches.length > 0;
    if (e.key === 'Tab' && isSuggestionsVisible) {
        e.preventDefault();
        const idx = suggestionActiveIndex >= 0 ? suggestionActiveIndex : 0;
        selectCountry(currentMatches[idx].name);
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
            selectCountry(currentMatches[suggestionActiveIndex].name);
        } else {
            submitGuess();
        }
    }
});

inputEl.addEventListener('input', handleAutocomplete);

// --- Guess Submission ---
function normalizeName(name) {
    if (!name) return '';
    return String(name).toLowerCase().replace(/[^a-z0-9]/g, '');
}

function submitGuess() {
    if (gameOver || !TARGET_COUNTRY) return;
    if (window.CGMP && CGMP.isActive() && mpFlag.mode === 'coop' && !mpFlag.receivingRemote && !mpFlagCanCoopGuess()) {
        const activeP = mpFlagGetTurnPlayer();
        toastEl.textContent = `Wait for ${activeP ? activeP.name : 'teammate'}'s guess!`;
        triggerShake();
        return;
    }

    const val = inputEl.value.trim();
    if (!val) {
        toastEl.textContent = 'Please enter a country name.';
        triggerShake();
        return;
    }

    let guessedCountry = COUNTRIES.find(c => normalizeName(c.name) === normalizeName(val));
    if (!guessedCountry) guessedCountry = COUNTRIES.find(c => c.name.toLowerCase() === val.toLowerCase());
    if (!guessedCountry) guessedCountry = COUNTRIES.find(c => c.name.toLowerCase().startsWith(val.toLowerCase()) || c.name.toLowerCase().includes(val.toLowerCase()));

    if (!guessedCountry && currentMatches.length > 0) {
        const idx = suggestionActiveIndex >= 0 ? suggestionActiveIndex : 0;
        guessedCountry = currentMatches[idx];
    }

    if (!guessedCountry) {
        toastEl.textContent = "Country not found!";
        triggerShake();
        return;
    }

    if (guessesHistory.some(g => g.name === guessedCountry.name)) {
        toastEl.textContent = "Already Guessed!";
        triggerShake();
        return;
    }

    const isCorrect = guessedCountry.name === TARGET_COUNTRY.name;
    const distanceKm = isCorrect ? 0 : haversineKm(guessedCountry, TARGET_COUNTRY);
    const arrow = isCorrect ? '🎯' : bearingArrow(guessedCountry, TARGET_COUNTRY);
    const sameContinent = guessedCountry.continent === TARGET_COUNTRY.continent;

    const guessData = {
        name: guessedCountry.name,
        code: guessedCountry.code,
        continent: guessedCountry.continent,
        sameContinent,
        distanceKm,
        arrow,
        isCorrect
    };
    guessesHistory.push(guessData);
    renderGuessRow(guessData);
    Sound.guess();

    inputEl.value = '';
    suggestionsEl.style.display = 'none';

    if (isCorrect) {
        gameOver = true;
        lastGameWon = true;
        Sound.win();
        toastEl.textContent = `Splendid! Flag Guessr Solved!`;
        inputEl.disabled = true;
        btnGuess.disabled = true;
        revealFlagVisual();

        if (window.CGMP && CGMP.isActive() && mpFlag.mode === 'coop') {
            if (!mpFlag.receivingRemote) CGMP.send('coop_guess', { name: guessedCountry.name });
            runConfetti();
            CGMP.showResult({
                outcome: 'coop-win',
                title: 'Team Identified the Flag!',
                subtitle: `${TARGET_COUNTRY.name} (${TARGET_COUNTRY.capital})`,
                stats: [{ label: 'Team Guesses', value: `${guessesHistory.length}/${MAX_GUESSES}` }]
            });
            return;
        }

        if (gameMode === 'daily') {
            saveProgress(true);
            recordGameResult(true, guessesHistory.length);
        } else if (gameMode === 'endless') {
            endlessWins++;
            endlessStreak++;
            endlessWinsEl.textContent = endlessWins;
            endlessStreakEl.textContent = endlessStreak;
        }

        triggerVictoryModal(TARGET_COUNTRY);
    } else if (guessesHistory.length >= MAX_GUESSES) {
        gameOver = true;
        lastGameWon = false;
        Sound.lose();
        toastEl.textContent = `Game Over! Country was: ${TARGET_COUNTRY.name}`;
        inputEl.disabled = true;
        btnGuess.disabled = true;
        revealFlagVisual();

        if (window.CGMP && CGMP.isActive() && mpFlag.mode === 'coop') {
            if (!mpFlag.receivingRemote) CGMP.send('coop_guess', { name: guessedCountry.name });
            CGMP.showResult({
                outcome: 'coop-loss',
                title: 'Out of Guesses!',
                subtitle: `Flag was ${TARGET_COUNTRY.name}`,
                stats: [{ label: 'Guesses', value: `${MAX_GUESSES}/${MAX_GUESSES}` }]
            });
            return;
        }

        if (gameMode === 'daily') {
            saveProgress(false);
            recordGameResult(false, 0);
        } else if (gameMode === 'endless') {
            endlessStreak = 0;
            endlessStreakEl.textContent = 0;
        }

        triggerGameOverModal(TARGET_COUNTRY);
    } else {
        const distInfo = typeof distanceKm === 'number' ? `${distanceKm.toLocaleString()} km ${arrow}` : guessedCountry.continent;
        toastEl.textContent = `${distInfo} · ${MAX_GUESSES - guessesHistory.length} attempts left.`;
        if (window.CGMP && CGMP.isActive() && mpFlag.mode === 'coop') {
            if (!mpFlag.receivingRemote) CGMP.send('coop_guess', { name: guessedCountry.name });
            mpFlag.coopTurn++;
            mpFlagRefreshHud();
            return;
        }
        if (gameMode === 'daily') saveProgress(false);
    }
}

btnGuess.addEventListener('click', submitGuess);

function renderGuessRow(guess) {
    const row = document.createElement('div');
    row.className = 'guess-row';

    if (guess.code) {
        const miniFlag = document.createElement('img');
        miniFlag.className = 'guess-flag';
        miniFlag.src = `${FLAG_MINI_CDN}${guess.code.toLowerCase()}.png`;
        miniFlag.alt = '';
        row.appendChild(miniFlag);
    }

    const nameSpan = document.createElement('span');
    nameSpan.className = 'guess-country';
    nameSpan.textContent = guess.name;
    row.appendChild(nameSpan);

    const meta = document.createElement('div');
    meta.className = 'guess-meta-group';

    if (guess.continent) {
        const contSpan = document.createElement('span');
        contSpan.className = 'guess-continent' + (guess.sameContinent ? ' match' : '');
        contSpan.textContent = guess.continent;
        meta.appendChild(contSpan);
    }

    if (!guess.isCorrect && typeof guess.distanceKm === 'number') {
        const distSpan = document.createElement('span');
        distSpan.className = 'guess-distance' + (guess.distanceKm <= 1500 ? ' near' : '');
        distSpan.textContent = `${guess.distanceKm.toLocaleString()} km ${guess.arrow || ''}`.trim();
        meta.appendChild(distSpan);
    }

    const status = document.createElement('span');
    status.className = `guess-status ${guess.isCorrect ? 'correct' : 'wrong'}`;
    status.textContent = guess.isCorrect ? '✅' : '❌';
    meta.appendChild(status);

    row.appendChild(meta);
    guessesContainer.prepend(row);
}

// --- Victory Modal ---
function triggerVictoryModal(country) {
    if (!country) return;

    winFlagImg.src = `${FLAG_CDN}${country.code.toLowerCase()}.png`;
    winName.textContent = country.name;
    winCapital.textContent = country.capital;
    winContinent.textContent = country.continent;
    winPopulation.textContent = country.population;
    winGuesses.textContent = `${guessesHistory.length}/${MAX_GUESSES}`;

    const stats = getStats();
    renderGuessDistribution(guessDistributionEl, stats, guessesHistory.length);

    if (gameMode === 'endless') {
        btnNextRound.style.display = 'block';
        btnNextRound.innerHTML = '<i class="fa-solid fa-forward"></i> Next Round';
        btnNextRound.onclick = () => {
            btnNextRound.onclick = null;
            btnNextRound.style.display = 'none';
            hideModal(victoryModal);
            if (confettiAnimId) {
                cancelAnimationFrame(confettiAnimId);
                confettiAnimId = null;
            }
            endlessRound++;
            startEndlessRound();
        };
    } else {
        btnNextRound.style.display = 'none';
    }

    showModal(victoryModal);
    runConfetti();
}

// --- Game Over Modal ---
function triggerGameOverModal(country) {
    if (!country) return;

    loseFlagImg.src = `${FLAG_CDN}${country.code.toLowerCase()}.png`;
    loseName.textContent = country.name;
    loseCapital.textContent = country.capital;
    loseContinent.textContent = country.continent;
    losePopulation.textContent = country.population;
    loseCode.textContent = country.code;

    if (gameMode === 'endless') {
        btnNextRoundLose.style.display = 'block';
        btnNextRoundLose.innerHTML = '<i class="fa-solid fa-forward"></i> Next Round';
        btnNextRoundLose.onclick = () => {
            btnNextRoundLose.onclick = null;
            btnNextRoundLose.style.display = 'none';
            hideModal(gameoverModal);
            endlessRound++;
            startEndlessRound();
        };
    } else {
        btnNextRoundLose.style.display = 'none';
    }

    showModal(gameoverModal);
}

btnCloseLose.addEventListener('click', () => hideModal(gameoverModal));
gameoverModal.addEventListener('click', (e) => { if (e.target === gameoverModal) hideModal(gameoverModal); });
btnShareLose.addEventListener('click', () => shareResults(btnShareLose, false));

// --- Save / Restore ---
function restoreProgress() {
    if (gameMode !== 'daily') return;
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(`flagguessr_save_${TODAY_DATE_STR}`)); } catch (e) { /* ignore */ }
    if (!saved || typeof saved !== 'object') return;
    guessesHistory = Array.isArray(saved.history) ? saved.history : [];
    gameOver = Boolean(saved.gameOver);
    lastGameWon = Boolean(saved.passed);
    hintsUsed = Math.max(0, Math.min(MAX_HINTS, Number(saved.hintsUsed) || 0));
    hintCountEl.textContent = String(MAX_HINTS - hintsUsed);
    btnHint.disabled = hintsUsed >= MAX_HINTS;
    if (hintsUsed > 0) {
        hintBox.style.display = 'block';
        hintBox.innerHTML = `<i class="fa-solid fa-lightbulb"></i> ${renderHintContent(hintsUsed)}`;
    }

    guessesHistory.forEach(guess => {
        if (!guess.code) {
            const found = COUNTRIES.find(c => c.name === guess.name);
            if (found) {
                guess.code = found.code;
                guess.continent = found.continent;
                guess.sameContinent = found.continent === TARGET_COUNTRY.continent;
                guess.distanceKm = guess.isCorrect ? 0 : haversineKm(found, TARGET_COUNTRY);
                guess.arrow = guess.isCorrect ? '🎯' : bearingArrow(found, TARGET_COUNTRY);
            }
        }
        renderGuessRow(guess);
    });

    if (gameOver) {
        inputEl.disabled = true;
        btnGuess.disabled = true;
        revealFlagVisual();
        toastEl.textContent = saved.passed ? "Daily Flag Guessr Solved!" : `Mystery Country was: ${TARGET_COUNTRY.name}`;
    }
}

function saveProgress(passed) {
    if (gameMode !== 'daily' || (window.CGMP && CGMP.isActive())) return;
    try {
        localStorage.setItem(`flagguessr_save_${TODAY_DATE_STR}`, JSON.stringify({
            date: TODAY_DATE_STR,
            history: guessesHistory,
            gameOver: gameOver,
            passed: passed,
            hintsUsed: hintsUsed
        }));
    } catch (e) { /* ignore */ }
}

// --- Keyboard Shortcuts ---
document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target;
    if (target instanceof HTMLElement) {
        const tag = target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) return;
    }
    const anyModalOpen = Boolean(document.querySelector('.modal-overlay.active, #atelier-mobile-drawer.open, .cgmp-modal:not(.hidden)'));

    if (gameMode === 'quiz' && !quizAnswered && !anyModalOpen && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = parseInt(e.key, 10) - 1;
        const btns = mcGrid.querySelectorAll('.mc-btn');
        if (btns[idx] && !btns[idx].disabled) {
            e.preventDefault();
            btns[idx].click();
        }
        return;
    }

    if (e.key === '?' && !anyModalOpen) {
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

// --- Data Loading ---
async function fetchFlagsData() {
    try {
        const res = await fetch(FLAGS_URL);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();

        COUNTRIES = Object.keys(data).map(key => {
            const c = data[key];
            return {
                id: key,
                name: c.name,
                code: c.code,
                continent: c.continent,
                capital: c.capital,
                population: c.population
            };
        }).sort((a, b) => a.name.localeCompare(b.name));

        if (!COUNTRIES || COUNTRIES.length === 0) {
            throw new Error('No countries loaded from ' + FLAGS_URL);
        }

        inputEl.placeholder = "Enter country name...";
        toastEl.textContent = "Guess today's mystery country!";
        updateStatsDisplay();
        updateCountdown();
        setInterval(() => {
            const todayStr = getLocalDateStr();
            if (todayStr !== TODAY_DATE_STR) {
                TODAY_DATE_STR = todayStr;
                if (gameMode === 'daily') resetToDaily();
            }
            updateCountdown();
        }, 1000);
        resetToDaily();
    } catch (err) {
        console.error('Failed to load flags data:', err);
        flagImage.classList.remove('loading');
        toastEl.textContent = "Error loading flag data. Check console for details.";
        inputEl.disabled = true;
        btnGuess.disabled = true;
    }
}

// --- Init ---
fetchFlagsData();

// --- Multiplayer Adapter (2–4P 10-Round Quiz Blitz + 2–4P Co-op Shared Flag-dle) ---
function mpFlagGetRoster(ctx) {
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

function mpFlagEnsurePlayer(id, name) {
    if (!mpFlag.byId[id]) {
        mpFlag.byId[id] = { id, name: name || 'Player', score: 0, points: 0, round: 0, done: false, left: false };
    } else if (name) {
        mpFlag.byId[id].name = name;
    }
    return mpFlag.byId[id];
}

function mpFlagGetTurnPlayer() {
    if (!mpFlag.roster.length) return null;
    const idx = mpFlag.coopTurn % Math.max(1, mpFlag.playerCount);
    return mpFlag.roster.find(p => p.index === idx) || mpFlag.roster[idx % mpFlag.roster.length];
}

function mpFlagCanCoopGuess() {
    if (!window.CGMP || !CGMP.isActive()) return true;
    return mpFlag.playerIndex === (mpFlag.coopTurn % Math.max(1, mpFlag.playerCount));
}

function mpFlagSortedStandings() {
    return mpFlag.roster
        .map(p => mpFlagEnsurePlayer(p.id, p.name))
        .sort((a, b) => {
            if (a.left !== b.left) return a.left ? 1 : -1;
            if (b.points !== a.points) return b.points - a.points;
            return b.score - a.score;
        });
}

function mpFlagRefreshHud() {
    if (!window.CGMP || !CGMP.isActive()) return;
    const me = mpFlagEnsurePlayer(mpFlag.localId);
    if (mpFlag.mode === '1v1') {
        me.score = quizScore;
        me.points = quizPoints;
        const ranked = mpFlagSortedStandings();
        const pending = ranked.filter(p => !p.left && !p.done).length;
        const statusText = me.done && pending > 0
            ? `Waiting for ${pending} player(s)…`
            : `Round ${Math.min(quizRound, quizTotal)}/${quizTotal}`;
        if (typeof CGMP.setStandings === 'function' && mpFlag.playerCount > 2) {
            CGMP.setStandings(
                ranked.map(p => ({
                    id: p.id,
                    name: p.name,
                    value: p.left ? 'Left' : `${p.points} pts (${p.score}/${quizTotal})${p.done ? ' ✓' : ''}`,
                    active: p.id === mpFlag.localId && !p.done,
                    dead: p.left
                })),
                statusText
            );
        } else {
            const rival = ranked.find(p => p.id !== mpFlag.localId);
            CGMP.setHud({
                localLabel: me.name,
                localValue: `${quizPoints} pts (${quizScore}/${quizTotal})`,
                peerLabel: rival ? rival.name : 'Rival',
                peerValue: rival ? `${rival.points} pts (${rival.score}/${quizTotal})` : `0 pts (0/${quizTotal})`,
                status: statusText
            });
        }
    } else {
        const myTurn = mpFlagCanCoopGuess();
        const activeP = mpFlagGetTurnPlayer();
        const activeName = activeP ? activeP.name : 'Partner';
        if (typeof CGMP.setStandings === 'function' && mpFlag.playerCount > 2) {
            CGMP.setStandings(
                mpFlag.roster.map(p => ({
                    id: p.id,
                    name: p.name,
                    value: activeP && p.id === activeP.id ? 'GUESSING' : 'Wait',
                    active: Boolean(activeP && p.id === activeP.id)
                })),
                `${myTurn ? 'Your turn!' : activeName + "'s turn"} · ${guessesHistory.length}/${MAX_GUESSES}`
            );
        } else {
            CGMP.setHud({
                localLabel: 'Guesses',
                localValue: `${guessesHistory.length}/${MAX_GUESSES}`,
                peerLabel: 'Turn',
                peerValue: myTurn ? 'Yours' : activeName,
                status: myTurn ? 'Your turn to guess the flag!' : `Waiting for ${activeName}…`,
                turn: myTurn ? 'local' : 'peer'
            });
        }
    }
}

function mpFlagCheckQuizEnd() {
    if (mpFlag.mode !== '1v1' || mpFlag.resultShown) return;
    const active = mpFlag.roster.map(p => mpFlagEnsurePlayer(p.id, p.name)).filter(p => !p.left);
    if (!active.length || active.some(p => !p.done)) return;
    mpFlag.resultShown = true;

    const ranked = mpFlagSortedStandings();
    const topPts = active.reduce((m, p) => Math.max(m, p.points), -1);
    const winners = active.filter(p => p.points === topPts);
    const iWon = winners.some(p => p.id === mpFlag.localId);
    let outcome = 'loss';
    let title = winners.length === 1 ? `${winners[0].name} Won Flag Blitz!` : `${winners.map(w => w.name).join(' & ')} Tied!`;
    if (iWon && winners.length === 1) { outcome = 'win'; title = 'You Won Flag Blitz!'; }
    else if (iWon) { outcome = 'draw'; title = `Tied for 1st (${topPts} pts)!`; }
    CGMP.showResult({
        outcome,
        title,
        subtitle: `${quizTotal} identical flags · ${mpFlag.playerCount}P`,
        stats: ranked.map(p => ({
            label: p.name + (p.id === mpFlag.localId ? ' (You)' : ''),
            value: p.left ? 'Left' : `${p.points} pts (${p.score}/${quizTotal})`
        }))
    });
}

if (window.CGMP) {
    CGMP.register({
        id: 'flagguessr',
        name: 'Flagguessr',
        href: 'wordGames/flagguessr.html',
        maxPlayers: 4,
        modes: [
            { id: '1v1', label: '2–4P Flag Blitz', desc: '10 identical flags — speed + accuracy score showdown' },
            { id: 'coop', label: '2–4P Co-op Flag-dle', desc: 'Share 6 guesses & distance clues around the table' }
        ],
        options: [
            { id: 'blitz', label: '10s Timer (Blitz)', choices: [
                { value: '1', label: 'Blitz On' },
                { value: '0', label: 'Relaxed' }
            ], default: '1' }
        ],
        isAssetsReady: () => Array.isArray(COUNTRIES) && COUNTRIES.length > 0,
        onStart(ctx) {
            mpFlag.mode = ctx.mode;
            mpFlag.roster = mpFlagGetRoster(ctx);
            mpFlag.localId = ctx.localId || (ctx.isHost ? 'host' : 'local');
            mpFlag.playerIndex = typeof ctx.playerIndex === 'number' ? ctx.playerIndex : (ctx.isHost ? 0 : 1);
            mpFlag.playerCount = ctx.playerCount || mpFlag.roster.length || 2;
            mpFlag.byId = {};
            mpFlag.roster.forEach(p => mpFlagEnsurePlayer(p.id, p.name));
            mpFlagEnsurePlayer(mpFlag.localId, ctx.localPlayer ? ctx.localPlayer.name : 'You');
            mpFlag.coopTurn = 0;
            mpFlag.receivingRemote = false;
            mpFlag.resultShown = false;
            hideModal(victoryModal);
            hideModal(gameoverModal);

            if (ctx.mode === '1v1') {
                quizBlitzEnabled = ctx.options.blitz !== '0';
                btnBlitzToggle.classList.toggle('active', quizBlitzEnabled);
                btnBlitzToggle.setAttribute('aria-pressed', String(quizBlitzEnabled));
                btnBlitzToggle.innerHTML = `<i class="fa-solid fa-stopwatch"></i> Blitz 10s: ${quizBlitzEnabled ? 'ON' : 'OFF'}`;
                const pool = ctx.rng.shuffle(COUNTRIES);
                mpFlag.quizRounds = [];
                for (let i = 0; i < quizTotal; i++) {
                    const target = pool[i % pool.length];
                    const others = COUNTRIES.filter(c => c.name !== target.name);
                    const picks = [];
                    while (picks.length < 3 && others.length > picks.length) {
                        const cand = ctx.rng.pick(others);
                        if (!picks.includes(cand)) picks.push(cand);
                    }
                    mpFlag.quizRounds.push({ target, options: ctx.rng.shuffle([target, ...picks]) });
                }
                setGameMode('quiz');
            } else {
                setGameMode('endless');
                TARGET_COUNTRY = ctx.rng.pick(COUNTRIES);
                guessesHistory = [];
                gameOver = false;
                hintsUsed = 0;
                guessesContainer.innerHTML = '';
                hintBox.style.display = 'none';
                hintCountEl.textContent = String(MAX_HINTS);
                btnHint.disabled = false;
                inputEl.disabled = false;
                btnGuess.disabled = false;
                setFlag(TARGET_COUNTRY);
                const firstP = mpFlagGetTurnPlayer();
                toastEl.textContent = mpFlagCanCoopGuess()
                    ? 'Co-op started — you guess first!'
                    : `Co-op started — ${firstP ? firstP.name : 'Host'} guesses first!`;
            }
            mpFlagRefreshHud();
        },
        onMessage(type, payload, ctx, fromPeerId) {
            const sid = fromPeerId || 'peer';
            if (type === 'quiz_progress' && payload) {
                const p = mpFlagEnsurePlayer(sid);
                p.round = payload.round || 0;
                p.score = payload.score || 0;
                p.points = payload.points || 0;
                mpFlagRefreshHud();
            } else if (type === 'quiz_done' && payload) {
                const p = mpFlagEnsurePlayer(sid);
                p.score = payload.score || p.score;
                p.points = payload.points || p.points;
                p.done = true;
                mpFlagRefreshHud();
                mpFlagCheckQuizEnd();
            } else if (type === 'coop_guess' && payload && payload.name && !gameOver) {
                mpFlag.receivingRemote = true;
                try {
                    inputEl.value = payload.name;
                    submitGuess();
                } finally {
                    mpFlag.receivingRemote = false;
                }
            } else if (type === 'coop_hint' && payload && !gameOver && gameMode !== 'quiz') {
                const lvl = Math.min(MAX_HINTS, Math.max(hintsUsed, payload.level || hintsUsed + 1));
                if (lvl > hintsUsed) {
                    hintsUsed = lvl;
                    hintCountEl.textContent = String(MAX_HINTS - hintsUsed);
                    if (hintsUsed >= MAX_HINTS) btnHint.disabled = true;
                    hintBox.style.display = 'block';
                    hintBox.innerHTML = `<i class="fa-solid fa-lightbulb"></i> ${renderHintContent(hintsUsed)}`;
                }
            }
        },
        onPeerLeave(ctx) {
            const nextRoster = mpFlagGetRoster(ctx);
            const stillHere = new Set(nextRoster.map(p => p.id));
            Object.keys(mpFlag.byId).forEach(id => {
                if (!stillHere.has(id)) {
                    mpFlag.byId[id].left = true;
                    mpFlag.byId[id].done = true;
                }
            });
            mpFlag.roster = nextRoster;
            mpFlag.playerCount = (ctx && ctx.playerCount) || nextRoster.length || 1;
            if (ctx && typeof ctx.playerIndex === 'number') mpFlag.playerIndex = ctx.playerIndex;
            mpFlagRefreshHud();
            mpFlagCheckQuizEnd();
        },
        onExit() {
            stopQuizTimer();
            setGameMode('daily');
        }
    });
}
