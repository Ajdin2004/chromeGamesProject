// ============================================================
//  Flag Guessr — Daily flag guessing game
//  Modes: Daily, Endless, Quiz (Multiple Choice + Blitz 10s)
// ============================================================

// --- Localization Helpers ---
function t(key, fallback, params) {
    if (window.CGI18n && typeof window.CGI18n.t === 'function') {
        return window.CGI18n.t(key, fallback, params);
    }
    if (!params) return fallback;
    return String(fallback).replace(/\{([a-zA-Z0-9_.-]+)\}/g, (m, k) => (
        params[k] !== undefined && params[k] !== null ? String(params[k]) : m
    ));
}

function isBs() {
    return Boolean(window.CGI18n && typeof window.CGI18n.getLang === 'function' && window.CGI18n.getLang() === 'bs');
}

function fmtNum(n, opts) {
    if (window.CGI18n && typeof window.CGI18n.formatNumber === 'function') {
        return window.CGI18n.formatNumber(n, opts);
    }
    return opts ? Number(n).toLocaleString(undefined, opts) : Number(n).toLocaleString();
}

function plural(n, forms, params) {
    if (window.CGI18n && typeof window.CGI18n.plural === 'function') {
        return window.CGI18n.plural(n, forms, params);
    }
    const tpl = Number(n) === 1
        ? (forms.enOne !== undefined ? forms.enOne : (forms.one !== undefined ? forms.one : forms.other))
        : (forms.enOther !== undefined ? forms.enOther : (forms.other !== undefined ? forms.other : forms.one));
    const merged = Object.assign({ n }, params || {});
    return String(tpl || '').replace(/\{([a-zA-Z0-9_.-]+)\}/g, (m, k) => (
        merged[k] !== undefined && merged[k] !== null ? String(merged[k]) : m
    ));
}

function foldText(str) {
    if (window.CGI18n && typeof window.CGI18n.fold === 'function') {
        return window.CGI18n.fold(str);
    }
    let s = String(str == null ? '' : str).replace(/[\u0111\u0110]/g, 'd');
    if (typeof s.normalize === 'function') {
        s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    }
    return s.toLowerCase();
}

function compareLocale(a, b) {
    if (window.CGI18n && typeof window.CGI18n.compare === 'function') {
        return window.CGI18n.compare(a, b);
    }
    return String(a || '').localeCompare(String(b || ''));
}

function getBsCountryEntry(code) {
    if (!code) return null;
    const dict = window.__CG_COUNTRIES_BS__ && window.__CG_COUNTRIES_BS__.countries;
    return dict ? dict[String(code).toUpperCase()] || null : null;
}

function getCountryDisplayName(countryOrCode, fallbackName) {
    const code = typeof countryOrCode === 'string'
        ? countryOrCode
        : (countryOrCode && countryOrCode.code);
    const enName = typeof countryOrCode === 'string'
        ? (fallbackName || '')
        : ((countryOrCode && countryOrCode.name) || fallbackName || '');
    if (isBs() && code) {
        const bs = getBsCountryEntry(code);
        if (bs && bs.name) return bs.name;
    }
    return enName;
}

function getCountryCapital(country) {
    if (!country) return '';
    if (isBs() && country.code) {
        const bs = getBsCountryEntry(country.code);
        if (bs && bs.capital) return bs.capital;
    }
    return country.capital || '';
}

function getContinentDisplayName(continent) {
    if (!continent) return '';
    if (isBs()) {
        const map = window.__CG_COUNTRIES_BS__ && window.__CG_COUNTRIES_BS__.continents;
        if (map && map[continent]) return map[continent];
    }
    return continent;
}

function getCountryAliases(country) {
    if (!country || !country.code) return [];
    const bs = getBsCountryEntry(country.code);
    return (bs && Array.isArray(bs.aliases)) ? bs.aliases : [];
}

function getCountrySearchTerms(country) {
    const display = getCountryDisplayName(country);
    if (!isBs()) return { primary: display, aliases: [], enName: country.name };
    return {
        primary: display,
        aliases: getCountryAliases(country),
        enName: country.name
    };
}

function formatPopulation(pop) {
    if (!pop) return '';
    if (!isBs()) return pop;
    const m = /^(\d+(?:\.\d+)?)\s*([MBK])$/i.exec(String(pop).trim());
    if (!m) return pop;
    const num = parseFloat(m[1]);
    const unit = m[2].toUpperCase();
    const formatted = fmtNum(num, {
        minimumFractionDigits: m[1].includes('.') ? 1 : 0,
        maximumFractionDigits: 1
    });
    if (unit === 'B') return t('flag.pop.billion', '{num}B', { num: formatted });
    if (unit === 'M') return t('flag.pop.million', '{num}M', { num: formatted });
    if (unit === 'K') return t('flag.pop.thousand', '{num}K', { num: formatted });
    return pop;
}

function formatPts(pts) {
    return plural(pts, {
        enOne: '{pts} pt',
        enOther: '{pts} pts',
        one: t('flag.plural.pts.one', '{pts} pt'),
        few: t('flag.plural.pts.few', '{pts} pts'),
        other: t('flag.plural.pts.other', '{pts} pts')
    }, { pts: fmtNum(pts) });
}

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
        if (c.code === target.code) continue;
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
let toastState = { type: 'loading' };
let mcFeedbackState = { type: 'pick' };

// Quiz mode state
let quizRound = 1;
let quizScore = 0;
let quizPoints = 0;
let quizStreak = 0;
let quizTotal = 10;
let quizAnswered = false;
let quizBlitzEnabled = false;
let quizTimerId = null;
let quizTimeLeft = 10;
const QUIZ_BLITZ_SECONDS = 10;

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
        return Object.assign(defaultStats, saved || {});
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
    try { localStorage.setItem('flagguessr_streak', stats.currentStreak); } catch (e) { /* ignore */ }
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
    const modeLabel = gameMode === 'daily'
        ? t('flag.mode.daily', 'Daily')
        : (gameMode === 'endless' ? t('flag.mode.endless', 'Endless') : t('flag.mode.quiz', 'Quiz'));
    const roundNum = gameMode === 'daily'
        ? Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 86400000)
        : endlessRound;

    if (gameMode === 'quiz') {
        lines.push(t('flag.share.quiz', '🚩 Flag Guessr Quiz{blitz} {score}/{total} ({pts})', {
            blitz: quizBlitzEnabled ? ' ⚡Blitz' : '',
            score: quizScore,
            total: quizTotal,
            pts: formatPts(quizPoints)
        }));
        return lines.join('\n');
    }

    lines.push(t('flag.share.header', '🚩 Flag Guessr {mode} #{round} {result}/{max}', {
        mode: modeLabel,
        round: roundNum,
        result: won ? guessesHistory.length : 'X',
        max: MAX_GUESSES
    }));
    if (hintsUsed > 0) lines[0] += ` 💡${hintsUsed}`;
    lines.push('');

    guessesHistory.forEach(guess => {
        if (guess.isCorrect) {
            lines.push('🟩 🎯');
        } else {
            const tile = (guess.sameContinent || (typeof guess.distanceKm === 'number' && guess.distanceKm <= 1500)) ? '🟨' : '⬛';
            const dir = guess.arrow || '';
            const dist = typeof guess.distanceKm === 'number'
                ? (isBs() ? ` ${fmtNum(guess.distanceKm)} km` : ` ${fmtNum(guess.distanceKm)}km`)
                : '';
            lines.push(`${tile}${dir}${dist}`);
        }
    });

    return lines.join('\n');
}

async function shareResults(btn, won) {
    const text = buildShareText(won);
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
    btn.innerHTML = `<i class="fa-solid fa-check"></i> ${t('flag.btn.copied', 'Copied!')}`;
    if (window.CG && typeof window.CG.toast === 'function') {
        window.CG.toast(t('flag.toast.copied', 'Results copied to clipboard!'));
    }
    setTimeout(() => {
        btn.classList.remove('copied');
        btn.innerHTML = `<i class="fa-solid fa-share-nodes"></i> ${t('flag.btn.share', 'Share')}`;
    }, 2000);
}

function setToastState(state) {
    toastState = state;
    renderToastState();
}

function renderToastState() {
    const s = toastState;
    if (!s) return;
    switch (s.type) {
        case 'loading':
            toastEl.textContent = t('flag.toast.loading', 'Loading flag data...');
            break;
        case 'guessDaily':
            toastEl.textContent = t('flag.toast.guessDaily', "Guess today's mystery country!");
            break;
        case 'guessEndless':
            toastEl.textContent = t('flag.toast.guessEndless', 'Endless mode! Guess the mystery country!');
            break;
        case 'endlessRound':
            toastEl.textContent = t('flag.toast.endlessRound', 'Endless Round {round} — guess the mystery flag!', { round: s.round });
            break;
        case 'noHints':
            toastEl.textContent = t('flag.toast.noHints', 'No hints remaining!');
            break;
        case 'enterName':
            toastEl.textContent = t('flag.toast.enterName', 'Please enter a country name.');
            break;
        case 'notFound':
            toastEl.textContent = t('flag.toast.notFound', 'Country not found!');
            break;
        case 'alreadyGuessed':
            toastEl.textContent = t('flag.toast.alreadyGuessed', 'Already Guessed!');
            break;
        case 'solved':
            toastEl.textContent = t('flag.toast.solved', 'Splendid! Flag Guessr Solved!');
            break;
        case 'dailySolved':
            toastEl.textContent = t('flag.toast.dailySolved', 'Daily Flag Guessr Solved!');
            break;
        case 'gameOver':
            toastEl.textContent = t('flag.toast.gameOver', 'Game Over! Country was: {country}', {
                country: getCountryDisplayName(s.country)
            });
            break;
        case 'mysteryWas':
            toastEl.textContent = t('flag.toast.mysteryWas', 'Mystery Country was: {country}', {
                country: getCountryDisplayName(s.country)
            });
            break;
        case 'attemptsLeft': {
            const info = typeof s.distanceKm === 'number'
                ? `${fmtNum(s.distanceKm)} km ${s.arrow || ''}`.trim()
                : getContinentDisplayName(s.continent);
            toastEl.textContent = plural(s.remaining, {
                enOne: '{info} · {n} attempt left.',
                enOther: '{info} · {n} attempts left.',
                one: t('flag.plural.attempts.one', '{info} · {n} attempt left.'),
                few: t('flag.plural.attempts.few', '{info} · {n} attempts left.'),
                other: t('flag.plural.attempts.other', '{info} · {n} attempts left.')
            }, { info });
            break;
        }
        case 'loadError':
            toastEl.textContent = t('flag.toast.loadError', 'Error loading flag data. Check console for details.');
            break;
        default:
            break;
    }
}

function setMcFeedbackState(state) {
    mcFeedbackState = state;
    renderMcFeedbackState();
}

function renderMcFeedbackState() {
    const s = mcFeedbackState;
    if (!s) return;
    switch (s.type) {
        case 'blitzActive':
            mcFeedback.textContent = t('flag.quiz.blitzActive', 'Blitz active! Answer within 10s for speed bonus!');
            break;
        case 'pick':
            mcFeedback.textContent = t('flag.quiz.pickCountry', 'Pick the correct country!');
            break;
        case 'timesUp':
            mcFeedback.textContent = t('flag.quiz.timesUp', "⏰ Time's up! It was {country}", {
                country: getCountryDisplayName(s.country)
            });
            break;
        case 'correctSpeed':
            mcFeedback.textContent = t('flag.quiz.correctSpeed', '✅ Correct! +{gained} (+{bonus} speed)', {
                gained: formatPts(s.gained),
                bonus: fmtNum(s.bonus)
            });
            break;
        case 'correct':
            mcFeedback.textContent = t('flag.quiz.correctCountry', '✅ Correct! {country}', {
                country: getCountryDisplayName(s.country)
            });
            break;
        case 'wrong':
            mcFeedback.textContent = t('flag.quiz.wrongCountry', '❌ Wrong! It was {country}', {
                country: getCountryDisplayName(s.country)
            });
            break;
        case 'complete':
            mcFeedback.textContent = t('flag.quiz.complete', 'Quiz Complete! {score}/{total} ({pts})', {
                score: s.score,
                total: s.total,
                pts: formatPts(s.points)
            });
            break;
        default:
            break;
    }
}

function updateBlitzButtonUI() {
    btnBlitzToggle.classList.toggle('active', quizBlitzEnabled);
    btnBlitzToggle.setAttribute('aria-pressed', String(quizBlitzEnabled));
    const label = quizBlitzEnabled
        ? t('flag.quiz.blitzOn', 'Blitz 10s: ON')
        : t('flag.quiz.blitzOff', 'Blitz 10s: OFF');
    btnBlitzToggle.innerHTML = `<i class="fa-solid fa-stopwatch"></i> ${label}`;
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
        inputEl.placeholder = t('flag.input.placeholder', 'Enter country name...');
        setToastState({ type: 'guessDaily' });
        resetToDaily();
    } else if (mode === 'endless') {
        endlessCounterEl.classList.add('visible');
        endlessScoreEl.style.display = 'block';
        countdownBar.style.display = 'none';
        selectionMode.style.display = 'flex';
        mcContainer.style.display = 'none';
        inputEl.placeholder = t('flag.input.placeholder', 'Enter country name...');
        setToastState({ type: 'guessEndless' });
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
    resetBoard();
    const available = COUNTRIES.filter(c => !endlessUsedCountries.has(c.code));
    if (available.length === 0) {
        endlessUsedCountries.clear();
        TARGET_COUNTRY = COUNTRIES[Math.floor(Math.random() * COUNTRIES.length)];
    } else {
        TARGET_COUNTRY = available[Math.floor(Math.random() * available.length)];
    }
    endlessUsedCountries.add(TARGET_COUNTRY.code);
    endlessRoundEl.textContent = endlessRound;
    endlessWinsEl.textContent = endlessWins;
    endlessStreakEl.textContent = endlessStreak;
    setFlag(TARGET_COUNTRY);
    setToastState({ type: 'endlessRound', round: endlessRound });
}

function resetToDaily() {
    resetBoard();
    const now = new Date();
    const seed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
    TARGET_COUNTRY = COUNTRIES[seed % COUNTRIES.length];
    setFlag(TARGET_COUNTRY);
    restoreProgress();
    if (!gameOver) {
        setToastState({ type: 'guessDaily' });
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
    updateBlitzButtonUI();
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
    setMcFeedbackState({ type: quizBlitzEnabled ? 'blitzActive' : 'pick' });
    loadQuizRound();
}

function loadQuizRound() {
    quizAnswered = false;
    mcRoundEl.textContent = quizRound;
    mcGrid.innerHTML = '';

    TARGET_COUNTRY = COUNTRIES[Math.floor(Math.random() * COUNTRIES.length)];
    setFlag(TARGET_COUNTRY);

    const distractors = COUNTRIES.filter(c => c.code !== TARGET_COUNTRY.code);
    const shuffled = [...distractors].sort(() => Math.random() - 0.5).slice(0, 3);
    const options = [TARGET_COUNTRY, ...shuffled].sort(() => Math.random() - 0.5);

    options.forEach((country, idx) => {
        const btn = document.createElement('button');
        btn.className = 'mc-btn';
        btn.dataset.code = country.code;

        const span = document.createElement('span');
        span.className = 'mc-option-label';
        span.textContent = getCountryDisplayName(country);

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
        if (b.dataset.code === TARGET_COUNTRY.code) {
            b.classList.add('correct');
        }
    });
    quizStreak = 0;
    mcStreakEl.textContent = quizStreak;
    setMcFeedbackState({ type: 'timesUp', country: TARGET_COUNTRY });
    Sound.wrong();

    setTimeout(() => {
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

    const isCorrect = country.code === TARGET_COUNTRY.code;
    const allBtns = mcGrid.querySelectorAll('.mc-btn');

    allBtns.forEach(b => {
        b.disabled = true;
        if (b.dataset.code === TARGET_COUNTRY.code) {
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
        if (speedBonus > 0) {
            setMcFeedbackState({ type: 'correctSpeed', gained, bonus: speedBonus });
        } else {
            setMcFeedbackState({ type: 'correct', country: TARGET_COUNTRY });
        }
        Sound.correct();
    } else {
        btn.classList.add('wrong');
        quizStreak = 0;
        mcStreakEl.textContent = quizStreak;
        setMcFeedbackState({ type: 'wrong', country: TARGET_COUNTRY });
        Sound.wrong();
    }

    setTimeout(() => {
        if (gameMode !== 'quiz') return;
        quizRound++;
        if (quizRound > quizTotal) {
            endQuizGame();
        } else {
            loadQuizRound();
        }
    }, 1350);
}

function renderVictoryModalFields() {
    if (!TARGET_COUNTRY) return;
    winFlagImg.src = `${FLAG_CDN}${TARGET_COUNTRY.code.toLowerCase()}.png`;
    winName.textContent = getCountryDisplayName(TARGET_COUNTRY);
    winCapital.textContent = getCountryCapital(TARGET_COUNTRY);
    winContinent.textContent = getContinentDisplayName(TARGET_COUNTRY.continent);
    winPopulation.textContent = formatPopulation(TARGET_COUNTRY.population);
    if (gameMode === 'quiz') {
        winGuesses.textContent = t('flag.quiz.scoreFormat', '{score}/{total} ({pts})', {
            score: quizScore,
            total: quizTotal,
            pts: formatPts(quizPoints)
        });
        btnNextRound.innerHTML = `<i class="fa-solid fa-rotate-right"></i> ${t('flag.btn.playAgain', 'Play Again')}`;
    } else {
        winGuesses.textContent = `${guessesHistory.length}/${MAX_GUESSES}`;
        if (gameMode === 'endless') {
            btnNextRound.innerHTML = `<i class="fa-solid fa-forward"></i> ${t('flag.btn.nextRound', 'Next Round')}`;
        }
    }
}

function renderGameOverModalFields() {
    if (!TARGET_COUNTRY) return;
    loseFlagImg.src = `${FLAG_CDN}${TARGET_COUNTRY.code.toLowerCase()}.png`;
    loseName.textContent = getCountryDisplayName(TARGET_COUNTRY);
    loseCapital.textContent = getCountryCapital(TARGET_COUNTRY);
    loseContinent.textContent = getContinentDisplayName(TARGET_COUNTRY.continent);
    losePopulation.textContent = formatPopulation(TARGET_COUNTRY.population);
    loseCode.textContent = TARGET_COUNTRY.code;
    if (gameMode === 'endless') {
        btnNextRoundLose.innerHTML = `<i class="fa-solid fa-forward"></i> ${t('flag.btn.nextRound', 'Next Round')}`;
    }
}

function endQuizGame() {
    stopQuizTimer();
    setMcFeedbackState({ type: 'complete', score: quizScore, total: quizTotal, points: quizPoints });
    revealFlagVisual();

    if (quizScore >= 7) {
        Sound.win();
        runConfetti();
    }

    renderVictoryModalFields();
    guessDistributionEl.innerHTML = '';
    btnNextRound.style.display = 'block';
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
    let hemi = getContinentDisplayName(TARGET_COUNTRY.continent);
    if (coords) {
        const ns = coords[0] >= 0 ? 'N' : 'S';
        const ew = coords[1] >= 0 ? 'E' : 'W';
        const hemiKey = `flag.hint.hemi.${ns}${ew}`;
        const hemiEn = `${ns === 'N' ? 'Northern' : 'Southern'} & ${ew === 'E' ? 'Eastern' : 'Western'} Hemisphere`;
        hemi = t(hemiKey, hemiEn);
    }
    const nearest = findNearestCountry(TARGET_COUNTRY);
    const displayName = getCountryDisplayName(TARGET_COUNTRY);
    const parts = [];
    if (level >= 1) {
        parts.push(t('flag.hint.level1', '<strong>1.</strong> Continent: <strong>{continent}</strong> ({hemi})', {
            continent: getContinentDisplayName(TARGET_COUNTRY.continent),
            hemi
        }));
    }
    if (level >= 2) {
        parts.push(t('flag.hint.level2', '<strong>2.</strong> Capital: <strong>{capital}</strong> · Pop: <strong>{pop}</strong>', {
            capital: getCountryCapital(TARGET_COUNTRY),
            pop: formatPopulation(TARGET_COUNTRY.population)
        }));
    }
    if (level >= 3) {
        const nearText = nearest
            ? ' · ' + t('flag.hint.nearest', 'Nearest: <strong>{name}</strong>', { name: getCountryDisplayName(nearest) })
            : '';
        const charsText = plural(displayName.length, {
            enOne: '{n} char',
            enOther: '{n} chars',
            one: t('flag.plural.chars.one', '{n} char'),
            few: t('flag.plural.chars.few', '{n} chars'),
            other: t('flag.plural.chars.other', '{n} chars')
        });
        parts.push(t('flag.hint.level3', "<strong>3.</strong> Starts with '<strong>{letter}</strong>' ({chars}){near}", {
            letter: displayName.charAt(0),
            chars: charsText,
            near: nearText
        }));
    }
    return parts.join('<br>');
}

function useHint() {
    if (gameOver || !TARGET_COUNTRY) return;
    if (gameMode === 'quiz') return;
    if (hintsUsed >= MAX_HINTS) {
        setToastState({ type: 'noHints' });
        return;
    }
    hintsUsed++;
    hintCountEl.textContent = String(MAX_HINTS - hintsUsed);
    if (hintsUsed >= MAX_HINTS) btnHint.disabled = true;
    Sound.hint();

    hintBox.style.display = 'block';
    hintBox.innerHTML = `<i class="fa-solid fa-lightbulb"></i> ${renderHintContent(hintsUsed)}`;
    if (gameMode === 'daily') saveProgress(false);
}

btnHint.addEventListener('click', useHint);

// --- Autocomplete ---
function getMatchScore(country, rawFolded, rawNorm) {
    const terms = getCountrySearchTerms(country);
    const candidates = [
        { text: terms.primary, tier: 0 },
        ...terms.aliases.map(alias => ({ text: alias, tier: 1 })),
        ...(terms.enName && terms.enName !== terms.primary ? [{ text: terms.enName, tier: 2 }] : [])
    ];
    let bestRank = Infinity;
    for (const cand of candidates) {
        const folded = foldText(cand.text);
        const norm = normalizeName(cand.text);
        if (norm && rawNorm && norm === rawNorm) {
            bestRank = Math.min(bestRank, cand.tier);
        } else if (folded.startsWith(rawFolded) || (rawNorm && norm.startsWith(rawNorm))) {
            bestRank = Math.min(bestRank, 10 + cand.tier);
        } else if (folded.includes(rawFolded) || (rawNorm && norm.includes(rawNorm))) {
            bestRank = Math.min(bestRank, 20 + cand.tier);
        }
    }
    return bestRank;
}

function handleAutocomplete() {
    const raw = inputEl.value.trim();
    suggestionsEl.innerHTML = '';

    if (!raw || COUNTRIES.length === 0) {
        currentMatches = [];
        suggestionsEl.style.display = 'none';
        return;
    }

    const valFolded = foldText(raw);
    const valNorm = normalizeName(raw);

    currentMatches = COUNTRIES
        .map(c => ({ country: c, rank: getMatchScore(c, valFolded, valNorm) }))
        .filter(item => item.rank < Infinity)
        .sort((a, b) => {
            if (a.rank !== b.rank) return a.rank - b.rank;
            return compareLocale(getCountryDisplayName(a.country), getCountryDisplayName(b.country));
        })
        .slice(0, 8)
        .map(item => item.country);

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
            nameSpan.textContent = getCountryDisplayName(c);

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
                selectCountry(getCountryDisplayName(c));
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

function isExactCountryMatch(country, rawInput) {
    const norm = normalizeName(rawInput);
    if (!norm || !country) return false;
    const terms = getCountrySearchTerms(country);
    if (normalizeName(terms.primary) === norm) return true;
    if (normalizeName(terms.enName) === norm) return true;
    return terms.aliases.some(alias => normalizeName(alias) === norm);
}

inputEl.addEventListener('keydown', e => {
    const isSuggestionsVisible = suggestionsEl.style.display === 'block' && currentMatches.length > 0;
    if (e.key === 'Tab' && isSuggestionsVisible) {
        e.preventDefault();
        const idx = suggestionActiveIndex >= 0 ? suggestionActiveIndex : 0;
        selectCountry(getCountryDisplayName(currentMatches[idx]));
    } else if (e.key === 'ArrowDown' && isSuggestionsVisible) {
        e.preventDefault();
        suggestionActiveIndex = (suggestionActiveIndex + 1) % currentMatches.length;
        updateActiveSuggestion();
    } else if (e.key === 'ArrowUp' && isSuggestionsVisible) {
        e.preventDefault();
        suggestionActiveIndex = (suggestionActiveIndex - 1 + currentMatches.length) % currentMatches.length;
        updateActiveSuggestion();
    } else if (e.key === 'Enter') {
        if (isSuggestionsVisible && suggestionActiveIndex >= 0 && !isExactCountryMatch(currentMatches[suggestionActiveIndex], inputEl.value)) {
            e.preventDefault();
            selectCountry(getCountryDisplayName(currentMatches[suggestionActiveIndex]));
        } else {
            submitGuess();
        }
    }
});

inputEl.addEventListener('input', handleAutocomplete);

// --- Guess Submission ---
function normalizeName(name) {
    if (!name) return '';
    return foldText(name).replace(/[^a-z0-9]/g, '');
}

function findCountryByInput(val) {
    const valFolded = foldText(val);
    const valNorm = normalizeName(val);
    if (!valFolded && !valNorm) return null;

    let bestCountry = null;
    let bestRank = Infinity;
    for (const c of COUNTRIES) {
        const rank = getMatchScore(c, valFolded, valNorm);
        if (rank < bestRank) {
            bestRank = rank;
            bestCountry = c;
            if (rank === 0) break;
        }
    }
    return bestCountry;
}

function submitGuess() {
    if (gameOver || !TARGET_COUNTRY) return;

    const val = inputEl.value.trim();
    if (!val) {
        setToastState({ type: 'enterName' });
        triggerShake();
        return;
    }

    let guessedCountry = findCountryByInput(val);

    if (!guessedCountry && currentMatches.length > 0) {
        const idx = suggestionActiveIndex >= 0 ? suggestionActiveIndex : 0;
        guessedCountry = currentMatches[idx];
    }

    if (!guessedCountry) {
        setToastState({ type: 'notFound' });
        triggerShake();
        return;
    }

    if (guessesHistory.some(g => g.code ? g.code === guessedCountry.code : g.name === guessedCountry.name)) {
        setToastState({ type: 'alreadyGuessed' });
        triggerShake();
        return;
    }

    const isCorrect = guessedCountry.code === TARGET_COUNTRY.code;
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
        setToastState({ type: 'solved' });
        inputEl.disabled = true;
        btnGuess.disabled = true;
        revealFlagVisual();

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
        setToastState({ type: 'gameOver', country: TARGET_COUNTRY });
        inputEl.disabled = true;
        btnGuess.disabled = true;
        revealFlagVisual();

        if (gameMode === 'daily') {
            saveProgress(false);
            recordGameResult(false, 0);
        } else if (gameMode === 'endless') {
            endlessStreak = 0;
            endlessStreakEl.textContent = 0;
        }

        triggerGameOverModal(TARGET_COUNTRY);
    } else {
        setToastState({
            type: 'attemptsLeft',
            distanceKm,
            arrow,
            continent: guessedCountry.continent,
            remaining: MAX_GUESSES - guessesHistory.length
        });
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
    nameSpan.textContent = getCountryDisplayName(guess.code || guess, guess.name);
    row.appendChild(nameSpan);

    const meta = document.createElement('div');
    meta.className = 'guess-meta-group';

    if (guess.continent) {
        const contSpan = document.createElement('span');
        contSpan.className = 'guess-continent' + (guess.sameContinent ? ' match' : '');
        contSpan.textContent = getContinentDisplayName(guess.continent);
        meta.appendChild(contSpan);
    }

    if (!guess.isCorrect && typeof guess.distanceKm === 'number') {
        const distSpan = document.createElement('span');
        distSpan.className = 'guess-distance' + (guess.distanceKm <= 1500 ? ' near' : '');
        distSpan.textContent = `${fmtNum(guess.distanceKm)} km ${guess.arrow || ''}`.trim();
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

    renderVictoryModalFields();

    const stats = getStats();
    renderGuessDistribution(guessDistributionEl, stats, guessesHistory.length);

    if (gameMode === 'endless') {
        btnNextRound.style.display = 'block';
        btnNextRound.innerHTML = `<i class="fa-solid fa-forward"></i> ${t('flag.btn.nextRound', 'Next Round')}`;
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

    renderGameOverModalFields();

    if (gameMode === 'endless') {
        btnNextRoundLose.style.display = 'block';
        btnNextRoundLose.innerHTML = `<i class="fa-solid fa-forward"></i> ${t('flag.btn.nextRound', 'Next Round')}`;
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
    if (!saved) return;
    guessesHistory = saved.history || [];
    gameOver = saved.gameOver;
    lastGameWon = !!saved.passed;
    hintsUsed = Math.min(MAX_HINTS, saved.hintsUsed || 0);
    hintCountEl.textContent = String(MAX_HINTS - hintsUsed);
    btnHint.disabled = hintsUsed >= MAX_HINTS;
    if (hintsUsed > 0 && TARGET_COUNTRY) {
        hintBox.style.display = 'block';
        hintBox.innerHTML = `<i class="fa-solid fa-lightbulb"></i> ${renderHintContent(hintsUsed)}`;
    } else if (saved.hintText) {
        hintBox.style.display = 'block';
        hintBox.innerHTML = saved.hintText;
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
        if (saved.passed) {
            setToastState({ type: 'dailySolved' });
        } else {
            setToastState({ type: 'mysteryWas', country: TARGET_COUNTRY });
        }
    }
}

function saveProgress(passed) {
    if (gameMode !== 'daily') return;
    try {
        localStorage.setItem(`flagguessr_save_${TODAY_DATE_STR}`, JSON.stringify({
            date: TODAY_DATE_STR,
            history: guessesHistory,
            gameOver: gameOver,
            passed: passed,
            hintsUsed: hintsUsed,
            hintText: hintBox.innerHTML
        }));
    } catch (e) { /* ignore */ }
}

// --- Keyboard Shortcuts ---
document.addEventListener('keydown', (e) => {
    if (e.target === inputEl) return;

    if (gameMode === 'quiz' && !quizAnswered && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = parseInt(e.key, 10) - 1;
        const btns = mcGrid.querySelectorAll('.mc-btn');
        if (btns[idx] && !btns[idx].disabled) {
            e.preventDefault();
            btns[idx].click();
        }
        return;
    }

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

// --- Live Language Re-render ---
function refreshLocalizedUI() {
    updateBlitzButtonUI();
    inputEl.placeholder = t('flag.input.placeholder', 'Enter country name...');
    renderToastState();
    renderMcFeedbackState();

    // Re-render guess history in current language
    if (guessesHistory.length > 0) {
        guessesContainer.innerHTML = '';
        guessesHistory.forEach(guess => renderGuessRow(guess));
    }

    // Re-render progressive hints in current language
    if (hintsUsed > 0 && TARGET_COUNTRY) {
        hintBox.style.display = 'block';
        hintBox.innerHTML = `<i class="fa-solid fa-lightbulb"></i> ${renderHintContent(hintsUsed)}`;
    }

    // Refresh autocomplete list if currently visible
    if (suggestionsEl.style.display === 'block' && inputEl.value.trim()) {
        handleAutocomplete();
    }

    // Update multiple-choice option labels
    if (gameMode === 'quiz') {
        mcGrid.querySelectorAll('.mc-btn').forEach(btn => {
            const code = btn.dataset.code;
            const country = COUNTRIES.find(c => c.code === code);
            const labelEl = btn.querySelector('.mc-option-label');
            if (country && labelEl) {
                labelEl.textContent = getCountryDisplayName(country);
            }
        });
    }

    // Refresh open modals
    if (victoryModal.classList.contains('active')) {
        renderVictoryModalFields();
    }
    if (gameoverModal.classList.contains('active')) {
        renderGameOverModalFields();
    }
    if (!btnShare.classList.contains('copied')) {
        btnShare.innerHTML = `<i class="fa-solid fa-share-nodes"></i> ${t('flag.btn.share', 'Share')}`;
    }
    if (!btnShareLose.classList.contains('copied')) {
        btnShareLose.innerHTML = `<i class="fa-solid fa-share-nodes"></i> ${t('flag.btn.share', 'Share')}`;
    }
}

if (window.CGI18n && typeof window.CGI18n.onLangChange === 'function') {
    window.CGI18n.onLangChange(refreshLocalizedUI);
}

// --- Data Loading ---
async function fetchFlagsData() {
    try {
        const res = await fetch(FLAGS_URL);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();

        // Keep canonical English sort order so daily seed selection stays identical across languages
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
        }).sort((a, b) => a.name.localeCompare(b.name, 'en'));

        if (!COUNTRIES || COUNTRIES.length === 0) {
            throw new Error('No countries loaded from ' + FLAGS_URL);
        }

        inputEl.placeholder = t('flag.input.placeholder', 'Enter country name...');
        updateBlitzButtonUI();
        setToastState({ type: 'guessDaily' });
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
        setToastState({ type: 'loadError' });
        inputEl.disabled = true;
        btnGuess.disabled = true;
    }
}

// --- Init ---
updateBlitzButtonUI();
fetchFlagsData();
