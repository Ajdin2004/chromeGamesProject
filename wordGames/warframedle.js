// --- CG Shell SFX & Motion Helpers (CG.sfx only, no raw AudioContext) ---
function playSfx(type) {
    if (window.CG && typeof window.CG.sfx === 'function') {
        window.CG.sfx(type);
    }
}

function isMotionOn() {
    return !window.CG || window.CG.getTheme().motion === 'on';
}

function debounce(fn, wait = 120) {
    let t;
    return function (...args) {
        clearTimeout(t);
        t = setTimeout(() => fn.apply(this, args), wait);
    };
}

// --- Metadata & Official Warframe Wiki Icons ---
const WF_WIKI_IMG = 'https://wiki.warframe.com/images/';

const ROLE_META = {
    DPS:     { color: '#ef4444', icon: 'fa-crosshairs',     short: 'DPS', img: `${WF_WIKI_IMG}DamageBuff(xWhite).png`, mono: true },
    Tank:    { color: '#38bdf8', icon: 'fa-shield-halved',  short: 'TNK', img: `${WF_WIKI_IMG}ArmorBuff(xWhite).png`, mono: true },
    Support: { color: '#22c55e', icon: 'fa-heart-pulse',    short: 'SUP', img: `${WF_WIKI_IMG}HealthRegenBuff(xWhite).png`, mono: true },
    CC:      { color: '#a855f7', icon: 'fa-wave-square',    short: 'CC',  img: `${WF_WIKI_IMG}StunIcon(xWhite).png`, mono: true },
    Stealth: { color: '#94a3b8', icon: 'fa-eye-slash',      short: 'STL', img: `${WF_WIKI_IMG}IconStealthCombo(xWhite).png`, mono: true }
};

const GENDER_ICONS = {
    'Male': 'fa-mars',
    'Female': 'fa-venus',
    'Non-binary': 'fa-genderless'
};

const DAMAGE_META = {
    'Heat':        { icon: 'fa-fire',                img: `${WF_WIKI_IMG}DmgHeatSmall64.png` },
    'Cold':        { icon: 'fa-snowflake',           img: `${WF_WIKI_IMG}DmgColdSmall64.png` },
    'Electricity': { icon: 'fa-bolt',                img: `${WF_WIKI_IMG}DmgElectricitySmall64.png` },
    'Toxin':       { icon: 'fa-biohazard',           img: `${WF_WIKI_IMG}DmgToxinSmall64.png` },
    'Radiation':   { icon: 'fa-radiation',           img: `${WF_WIKI_IMG}DmgRadiationSmall64.png` },
    'Viral':       { icon: 'fa-virus',               img: `${WF_WIKI_IMG}DmgViralSmall64.png` },
    'Corrosive':   { icon: 'fa-flask',               img: `${WF_WIKI_IMG}DmgCorrosiveSmall64.png` },
    'Magnetic':    { icon: 'fa-magnet',              img: `${WF_WIKI_IMG}DmgMagneticSmall64.png` },
    'Blast':       { icon: 'fa-bomb',                img: `${WF_WIKI_IMG}DmgBlastSmall64.png` },
    'Slash':       { icon: 'fa-scissors',            img: `${WF_WIKI_IMG}DmgSlashSmall64.png` },
    'Impact':      { icon: 'fa-burst',               img: `${WF_WIKI_IMG}DmgImpactSmall64.png` },
    'Puncture':    { icon: 'fa-location-crosshairs', img: `${WF_WIKI_IMG}DmgPunctureSmall64.png` },
    'Void':        { icon: 'fa-circle-nodes',        img: `${WF_WIKI_IMG}DmgVoidSmall64.png` },
    'Tau':         { icon: 'fa-sun',                 img: `${WF_WIKI_IMG}DmgTauSmall64.png` },
    'True':        { icon: 'fa-skull',               img: `${WF_WIKI_IMG}DmgTrueSmall64.png` },
    'Multi':       { icon: 'fa-layer-group',         img: `${WF_WIKI_IMG}ElementalWardIcon(xWhite).png`, mono: true }
};

const SOURCE_META = {
    'Boss':    { icon: 'fa-skull-crossbones', img: `${WF_WIKI_IMG}CompleteMissionTypesAssassination(xWhite).png`, mono: true },
    'Quest':   { icon: 'fa-scroll',           img: `${WF_WIKI_IMG}IconQuest(xWhite).png`, mono: true },
    'Dojo':    { icon: 'fa-flask-vial',       img: `${WF_WIKI_IMG}ClanIcon(xWhite).png`, mono: true },
    'Bounty':  { icon: 'fa-map-location-dot', img: `${WF_WIKI_IMG}BountiesPoE(xWhite).png`, mono: true },
    'Mission': { icon: 'fa-compass',          img: `${WF_WIKI_IMG}CompleteAnyMission(xWhite).png`, mono: true },
    'Vendor':  { icon: 'fa-store',            img: `${WF_WIKI_IMG}ReputationLarge(xWhite).png`, mono: true }
};

const PRIME_ICON_URL = `${WF_WIKI_IMG}PrimeAccessIcon(xWhite).png`;

function createIconWithFallback(imgUrl, faClass, imgClass, altText, extraClass = '') {
    if (imgUrl) {
        const img = document.createElement('img');
        img.src = imgUrl;
        img.alt = altText || '';
        img.title = altText || '';
        img.className = extraClass ? `${imgClass} ${extraClass}` : imgClass;
        img.loading = 'lazy';
        img.addEventListener('error', () => {
            const fallback = document.createElement('i');
            fallback.className = `fa-solid ${faClass} ${imgClass.includes('role') ? '' : 'attr-icon'}`.trim();
            fallback.title = altText || '';
            fallback.setAttribute('aria-hidden', 'true');
            img.replaceWith(fallback);
        }, { once: true });
        return img;
    }
    const i = document.createElement('i');
    i.className = `fa-solid ${faClass} ${imgClass.includes('role') ? '' : 'attr-icon'}`.trim();
    i.title = altText || '';
    i.setAttribute('aria-hidden', 'true');
    return i;
}

function getPrimaryRole(roleStr) {
    const first = String(roleStr || '').split(',')[0].trim();
    return ROLE_META[first] ? first : 'DPS';
}

function getRoleMeta(roleStr) {
    const key = getPrimaryRole(roleStr);
    return ROLE_META[key] || { color: '#e0b84c', icon: 'fa-user-astronaut', short: 'WF' };
}

function getLocalDateStr(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function normalizeName(str) {
    if (!str) return '';
    return String(str)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');
}

function escapeXml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// --- Crisp Procedural SVG Avatar Generator (Cached, Zero External Dependencies) ---
const avatarCache = new Map();

function getFrameAvatarDataUri(frame) {
    if (!frame) return '';
    const cacheKey = frame.id || frame.name;
    if (avatarCache.has(cacheKey)) return avatarCache.get(cacheKey);

    const roleMeta = getRoleMeta(frame.role);
    const frameColor = frame.color || '#e0b84c';
    const roleColor = roleMeta.color || '#e0b84c';
    const initials = escapeXml((frame.initials || frame.name.slice(0, 2)).toUpperCase());
    const roleShort = escapeXml(roleMeta.short || 'WF');
    const primeAccent = frame.hasPrime === 'Yes' ? '#e0b84c' : '#475569';
    const fontSize = initials.length >= 3 ? 26 : 33;

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96">` +
        `<rect width="96" height="96" rx="10" fill="#11151e"/>` +
        `<polygon points="0,0 96,0 96,30 0,60" fill="#1a2130"/>` +
        `<polygon points="0,0 22,0 0,34" fill="${escapeXml(frameColor)}"/>` +
        `<polygon points="74,96 96,60 96,96" fill="${escapeXml(frameColor)}" fill-opacity="0.28"/>` +
        `<rect x="0" y="0" width="96" height="4" fill="${escapeXml(primeAccent)}"/>` +
        `<rect x="2" y="2" width="92" height="92" rx="8" fill="none" stroke="${escapeXml(frameColor)}" stroke-opacity="0.72" stroke-width="2.5"/>` +
        `<text x="48" y="56" text-anchor="middle" font-family="Inter,Segoe UI,Arial,sans-serif" font-weight="800" font-size="${fontSize}" letter-spacing="1" fill="#f5f4f0">${initials}</text>` +
        `<rect x="6" y="75" width="33" height="14" rx="3" fill="#0b0e14" stroke="${escapeXml(roleColor)}" stroke-width="1.5"/>` +
        `<circle cx="13" cy="82" r="2.8" fill="${escapeXml(roleColor)}"/>` +
        `<text x="27.5" y="85.5" text-anchor="middle" font-family="JetBrains Mono,Consolas,monospace" font-weight="700" font-size="8.2" fill="#f5f4f0">${roleShort}</text>` +
        `${frame.hasPrime === 'Yes' ? `<polygon points="82,12 84.4,17 90,17.7 85.8,21.5 87,27 82,24.2 77,27 78.2,21.5 74,17.7 79.6,17" fill="#e0b84c"/>` : ''}` +
        `</svg>`;

    const uri = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
    avatarCache.set(cacheKey, uri);
    return uri;
}

function setFrameAvatar(imgEl, frame) {
    if (!imgEl || !frame) return;
    const fallback = getFrameAvatarDataUri(frame);
    imgEl.onerror = () => {
        imgEl.onerror = null;
        imgEl.src = fallback;
    };
    imgEl.src = frame.image || fallback;
}

// --- Game State ---
let FRAMES = [];
let TARGET_FRAME = null;
let TARGET_ABILITY = null; // { slot, name }
let TODAY_DATE_STR = getLocalDateStr();

const MAX_GUESSES = 8;
let guessesHistory = [];
let gameOver = false;
let currentMatches = [];
let suggestionActiveIndex = -1;
let lastGameWon = false;
let gameMode = 'daily';       // 'daily' | 'endless'
let gameType = 'classic';     // 'classic' | 'ability'
let endlessRound = 1;
let lastEndlessTarget = null;
let activeRoleFilter = null;  // 'DPS' | 'Tank' | 'Support' | 'CC' | 'Stealth' | null
let confettiAnimId = null;

// --- DOM Elements ---
const searchContainer = document.getElementById('search-container');
const filterChipsEl = document.getElementById('filter-chips');
const inputEl = document.getElementById('frame-input');
const inputWrapper = document.getElementById('input-wrapper');
const btnGuess = document.getElementById('btn-guess');
const suggestionsEl = document.getElementById('suggestions');
const traitHelperEl = document.getElementById('trait-helper');
const hintBox = document.getElementById('hint-box');
const tableScrollWrapper = document.getElementById('table-scroll-wrapper');
const guessesContainer = document.getElementById('guesses-container');
const toastEl = document.getElementById('toast');
const countdownBar = document.getElementById('countdown-bar');
const countdownEl = document.getElementById('countdown');

const btnDailyMode = document.getElementById('btn-daily-mode');
const btnEndlessMode = document.getElementById('btn-endless-mode');
const btnTypeClassic = document.getElementById('btn-type-classic');
const btnTypeAbility = document.getElementById('btn-type-ability');
const btnStats = document.getElementById('btn-stats');
const btnHelp = document.getElementById('btn-help');
const btnMusic = document.getElementById('btn-music');
const bgMusic = document.getElementById('bg-music');

const statStreakEl = document.getElementById('stat-streak');
const statMaxStreakEl = document.getElementById('stat-max-streak');
const statWinrateEl = document.getElementById('stat-winrate');
const endlessCounterEl = document.getElementById('endless-counter');
const endlessRoundEl = document.getElementById('endless-round');
const endlessStreakEl = document.getElementById('endless-streak');
const endlessBestEl = document.getElementById('endless-best');
const btnFooterNextRound = document.getElementById('btn-footer-next-round');

// Ability stage elements
const abilityStageEl = document.getElementById('ability-stage');
const abilityIconEl = document.getElementById('ability-icon');
const abilityIconFallbackEl = document.getElementById('ability-icon-fallback');
const abilityTitleEl = document.getElementById('ability-title');
const abilityContextEl = document.getElementById('ability-context');
const abilityMetaEl = document.getElementById('ability-meta');
const abilityHintsEl = document.getElementById('ability-hints');
const abilityGuessListEl = document.getElementById('ability-guess-list');

// Modals
const victoryModal = document.getElementById('victory-modal');
const gameoverModal = document.getElementById('gameover-modal');
const statsModal = document.getElementById('stats-modal');
const helpModal = document.getElementById('help-modal');

// Victory modal elements
const winAvatar = document.getElementById('win-avatar');
const winName = document.getElementById('win-name');
const winGender = document.getElementById('win-gender');
const winRole = document.getElementById('win-role');
const winDamage = document.getElementById('win-damage');
const winSource = document.getElementById('win-source');
const winPrime = document.getElementById('win-prime');
const winYear = document.getElementById('win-year');
const winUltimate = document.getElementById('win-ultimate');
const winAbilitiesEl = document.getElementById('win-abilities');
const winEmojiGrid = document.getElementById('win-emoji-grid');
const winOtherModesEl = document.getElementById('win-other-modes');
const guessDistributionEl = document.getElementById('guess-distribution');
const btnCloseWin = document.getElementById('btn-close-win');
const btnShare = document.getElementById('btn-share');
const btnNextRound = document.getElementById('btn-next-round');

// Game Over modal elements
const loseAvatar = document.getElementById('lose-avatar');
const loseName = document.getElementById('lose-name');
const loseGender = document.getElementById('lose-gender');
const loseRole = document.getElementById('lose-role');
const loseDamage = document.getElementById('lose-damage');
const loseSource = document.getElementById('lose-source');
const losePrime = document.getElementById('lose-prime');
const loseYear = document.getElementById('lose-year');
const loseUltimate = document.getElementById('lose-ultimate');
const loseAbilitiesEl = document.getElementById('lose-abilities');
const loseEmojiGrid = document.getElementById('lose-emoji-grid');
const loseOtherModesEl = document.getElementById('lose-other-modes');
const btnCloseLose = document.getElementById('btn-close-lose');
const btnShareLose = document.getElementById('btn-share-lose');
const btnNextRoundLose = document.getElementById('btn-next-round-lose');

// Stats & Help modal elements
const statsPlayedEl = document.getElementById('stats-played');
const statsWonEl = document.getElementById('stats-won');
const statsStreakEl = document.getElementById('stats-streak');
const statsMaxStreakEl2 = document.getElementById('stats-max-streak');
const statsEndlessStreakEl = document.getElementById('stats-endless-streak');
const statsEndlessBestEl = document.getElementById('stats-endless-best');
const statsDistributionEl = document.getElementById('stats-distribution');
const btnCloseStats = document.getElementById('btn-close-stats');
const btnCloseHelp = document.getElementById('btn-close-help');

// --- Persistence Keys ---
const STATS_KEY = 'warframedle_stats';
const STREAK_KEY = 'warframedle_streak';
const ENDLESS_KEY = 'warframedle_endless_stats';

function isMpActive() {
    return Boolean(window.CGMP && typeof CGMP.isActive === 'function' && CGMP.isActive());
}

function getSaveKey() {
    if (gameType === 'ability') return `warframedle_ability_save_${TODAY_DATE_STR}`;
    return `warframedle_save_${TODAY_DATE_STR}`;
}

function isEditableTarget(el) {
    if (!el || el.nodeType !== 1) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

function sanitizeNonNegInt(val) {
    const n = Number(val);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

function getYesterdayDateStr() {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return getLocalDateStr(d);
}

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
        if (saved && typeof saved === 'object') {
            defaultStats.played = sanitizeNonNegInt(saved.played);
            defaultStats.won = sanitizeNonNegInt(saved.won);
            defaultStats.currentStreak = sanitizeNonNegInt(saved.currentStreak);
            defaultStats.maxStreak = sanitizeNonNegInt(saved.maxStreak);
            if (Array.isArray(saved.distribution) && saved.distribution.length === MAX_GUESSES) {
                defaultStats.distribution = saved.distribution.map(sanitizeNonNegInt);
            }
            if (typeof saved.lastPlayedDate === 'string') {
                defaultStats.lastPlayedDate = saved.lastPlayedDate;
            }
        }
        return defaultStats;
    } catch (e) {
        return defaultStats;
    }
}

function saveStats(stats) {
    try {
        localStorage.setItem(STATS_KEY, JSON.stringify(stats));
        localStorage.setItem(STREAK_KEY, String(stats.currentStreak));
    } catch (e) { /* ignore */ }
}

function getEndlessStats() {
    const def = { streak: 0, best: 0 };
    try {
        const saved = JSON.parse(localStorage.getItem(ENDLESS_KEY));
        if (saved && typeof saved === 'object') {
            def.streak = sanitizeNonNegInt(saved.streak);
            def.best = sanitizeNonNegInt(saved.best);
        }
        return def;
    } catch (e) {
        return def;
    }
}

function saveEndlessStats(es) {
    if (isMpActive()) return;
    try { localStorage.setItem(ENDLESS_KEY, JSON.stringify(es)); } catch (e) { /* ignore */ }
}

function updateEndlessHUD() {
    const es = getEndlessStats();
    if (endlessRoundEl) endlessRoundEl.textContent = endlessRound;
    if (endlessStreakEl) endlessStreakEl.textContent = es.streak;
    if (endlessBestEl) endlessBestEl.textContent = es.best;
}

function recordEndlessResult(won) {
    if (isMpActive()) return;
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
    if (statStreakEl) statStreakEl.textContent = stats.currentStreak;
    if (statMaxStreakEl) statMaxStreakEl.textContent = stats.maxStreak;
    const winRate = stats.played > 0 ? Math.round((stats.won / stats.played) * 100) : 0;
    if (statWinrateEl) statWinrateEl.textContent = `${winRate}%`;
    updateEndlessHUD();
}

function recordGameResult(won, guessesUsed) {
    if (isMpActive()) return;
    const stats = getStats();
    const today = TODAY_DATE_STR;
    if (stats.lastPlayedDate === today) return;

    stats.played++;
    if (won) {
        stats.won++;
        stats.currentStreak = (stats.lastPlayedDate === getYesterdayDateStr()) ? stats.currentStreak + 1 : 1;
        stats.maxStreak = Math.max(stats.maxStreak, stats.currentStreak);
        if (guessesUsed >= 1 && guessesUsed <= MAX_GUESSES) {
            stats.distribution[guessesUsed - 1]++;
        }
    } else {
        stats.currentStreak = 0;
    }
    stats.lastPlayedDate = today;
    saveStats(stats);
    updateStatsDisplay();
}

// --- Countdown & Midnight Rollover ---
function updateCountdown() {
    const todayStr = getLocalDateStr();
    if (todayStr !== TODAY_DATE_STR) {
        TODAY_DATE_STR = todayStr;
        if (gameMode === 'daily' && !isMpActive()) {
            resetToDaily();
        }
    }
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setHours(24, 0, 0, 0);
    const diff = tomorrow - now;
    const hours = Math.floor(diff / 3600000);
    const minutes = Math.floor((diff % 3600000) / 60000);
    const seconds = Math.floor((diff % 60000) / 1000);
    if (countdownEl) {
        countdownEl.textContent = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    }
}

// --- Attribute Comparison ---
function compareAttribute(val1, val2) {
    if (val1 === val2) return 'correct';
    const s1 = String(val1 ?? '').trim().toLowerCase();
    const s2 = String(val2 ?? '').trim().toLowerCase();
    if (s1 === s2) return 'correct';
    const list1 = s1.split(/\s*,\s*/).filter(Boolean);
    const list2 = s2.split(/\s*,\s*/).filter(Boolean);
    if (list1.some(v => list2.includes(v))) return 'partial';
    return 'wrong';
}

function getYearDirection(guessYear, targetYear) {
    const g = Number(guessYear);
    const t = Number(targetYear);
    if (isNaN(g) || isNaN(t)) return null;
    if (g < t) return 'higher';
    if (g > t) return 'lower';
    return null;
}

// --- Share Results ---
function getEmojiGridRows() {
    if (!TARGET_FRAME) return [];
    if (gameType === 'ability') {
        const row = guessesHistory.map(n => (n === TARGET_FRAME.name ? '🟩' : '🟥')).join('');
        return row ? [row] : [];
    }
    const attrKeys = ['gender', 'role', 'damage', 'source', 'hasPrime', 'releaseYear'];
    return guessesHistory.map(name => {
        const f = FRAMES.find(x => x.name === name);
        if (!f) return '';
        return attrKeys.map(key => {
            if (key === 'releaseYear') {
                const dir = getYearDirection(f.releaseYear, TARGET_FRAME.releaseYear);
                if (!dir) return '🟩';
                return dir === 'higher' ? '⬆️' : '⬇️';
            }
            const status = compareAttribute(f[key], TARGET_FRAME[key]);
            if (status === 'correct') return '🟩';
            if (status === 'partial') return '🟨';
            return '⬛';
        }).join('');
    }).filter(Boolean);
}

function buildShareText(won) {
    const modeLabel = gameType === 'ability' ? 'Ability' : 'Traits';
    const score = `${won ? guessesHistory.length : 'X'}/${MAX_GUESSES}`;
    const header = gameMode === 'endless'
        ? `Warframedle Endless Rd ${endlessRound} (${modeLabel}) ${score}`
        : `Warframedle ${TODAY_DATE_STR} (${modeLabel}) ${score}`;
    const rows = getEmojiGridRows();
    const url = window.location.href.split(/[?#]/)[0];
    return [header, ...rows, url].join('\n');
}

function renderEmojiGridPreview(container) {
    if (!container) return;
    const rows = getEmojiGridRows();
    container.innerHTML = rows.join('<br>');
    container.style.display = rows.length ? 'block' : 'none';
}

async function shareResults(btn, won) {
    playSfx('click');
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
    if (btn) {
        btn.classList.add('copied');
        btn.innerHTML = '<i class="fa-solid fa-check"></i> Copied!';
        setTimeout(() => {
            btn.classList.remove('copied');
            btn.innerHTML = '<i class="fa-solid fa-share-nodes"></i> Share';
        }, 2000);
    }
    if (window.CG && typeof window.CG.toast === 'function') {
        window.CG.toast('Results copied to clipboard!');
    }
}

// --- Modals & Confetti ---
function showModal(modal) { if (modal) modal.classList.add('active'); }
function hideModal(modal) { if (modal) modal.classList.remove('active'); }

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
    const palette = ['#e0b84c', '#38bdf8', '#f5f4f0', '#a855f7', '#22c55e', '#f59e0b'];

    const pieces = Array.from({ length: 130 }, () => ({
        x: Math.random() * width,
        y: Math.random() * height - height,
        size: Math.random() * 11 + 5,
        color: palette[Math.floor(Math.random() * palette.length)],
        speedY: Math.random() * 120 + 80,
        speedX: (Math.random() - 0.5) * 110,
        rotation: Math.random() * 360,
        rotationSpeed: (Math.random() - 0.5) * 340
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

if (window.CG && typeof window.CG.onThemeChange === 'function') {
    window.CG.onThemeChange((theme) => {
        if (theme.motion !== 'on') stopConfetti();
    });
}

function renderGuessDistribution(container, stats, highlightGuess = null) {
    if (!container) return;
    container.innerHTML = '';
    const maxCount = Math.max(...stats.distribution, 1);
    for (let i = 0; i < MAX_GUESSES; i++) {
        const row = document.createElement('div');
        row.className = 'dist-row';
        const label = document.createElement('span');
        label.className = 'dist-label';
        label.textContent = String(i + 1);
        const bar = document.createElement('div');
        bar.className = 'dist-bar' + (highlightGuess === i + 1 ? ' highlight' : '');
        const count = stats.distribution[i] || 0;
        bar.textContent = String(count);
        bar.style.width = `${Math.max(20, (count / maxCount) * 100)}%`;
        row.appendChild(label);
        row.appendChild(bar);
        container.appendChild(row);
    }
}

// --- Role Badge Helper ---
function createRoleBadge(roleStr) {
    const meta = getRoleMeta(roleStr);
    const pill = document.createElement('span');
    pill.className = 'role-pill';
    pill.style.color = meta.color;
    pill.style.borderColor = meta.color;
    pill.style.backgroundColor = `${meta.color}20`;
    pill.appendChild(createIconWithFallback(meta.img, meta.icon, 'role-icon-img', roleStr, meta.mono ? 'wf-mono' : ''));
    const txt = document.createElement('span');
    txt.textContent = roleStr;
    pill.appendChild(txt);
    return pill;
}

// --- Role Quick-Filter Chips ---
function syncFilterChipsUI() {
    if (!filterChipsEl) return;
    filterChipsEl.querySelectorAll('.filter-chip').forEach(chip => {
        const role = chip.dataset.role || '';
        const isActive = (!role && !activeRoleFilter) || (role && activeRoleFilter === role);
        chip.classList.toggle('active', Boolean(isActive));
        chip.setAttribute('aria-pressed', String(Boolean(isActive)));
    });
}

function buildFilterChips() {
    if (!filterChipsEl) return;
    filterChipsEl.innerHTML = '';
    const roles = ['All', 'DPS', 'Tank', 'Support', 'CC', 'Stealth'];

    roles.forEach(role => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'filter-chip' + (role === 'All' ? ' active' : '');
        btn.dataset.role = role === 'All' ? '' : role;
        btn.setAttribute('aria-pressed', role === 'All' ? 'true' : 'false');

        if (role !== 'All') {
            const meta = ROLE_META[role];
            btn.appendChild(createIconWithFallback(meta.img, meta.icon, 'role-icon-img', role, meta.mono ? 'wf-mono' : ''));
        }

        const label = document.createElement('span');
        label.textContent = role;
        btn.appendChild(label);

        btn.addEventListener('click', () => {
            if (role === 'All' || activeRoleFilter === role) activeRoleFilter = null;
            else activeRoleFilter = role;
            playSfx('click');
            syncFilterChipsUI();
            handleAutocomplete();
            inputEl.focus();
        });

        filterChipsEl.appendChild(btn);
    });
}

// --- Mode & Game Type Helpers ---
function getPoolForType(type = gameType) {
    if (type === 'ability') return FRAMES.filter(f => Array.isArray(f.abilities) && f.abilities.length > 0);
    return FRAMES;
}

function pickAbilityForFrame(frame, seed = null) {
    if (!frame || !Array.isArray(frame.abilities) || !frame.abilities.length) return null;
    if (seed !== null) {
        return frame.abilities[Math.abs(Math.floor(seed)) % frame.abilities.length];
    }
    return frame.abilities[Math.floor(Math.random() * frame.abilities.length)];
}

// --- Background Music Control (via AtelierMedia, drop music/warframedle.mp3 to enable) ---
if (window.AtelierMedia && btnMusic && bgMusic) {
    window.AtelierMedia.initMusic({
        key: 'warframedle',
        button: btnMusic,
        audio: bgMusic,
        baseScale: 0.14,
        fallbackScale: 0.08,
        onPlaying: () => { if (toastEl && !gameOver) toastEl.textContent = "Guess today's mystery Warframe!"; },
        onBlocked: () => { if (toastEl) toastEl.textContent = 'Click anywhere on the page to enable audio.'; },
        onError: () => { if (toastEl) toastEl.textContent = 'Add music/warframedle.mp3 to enable background music.'; }
    });
}

function getWrongCount() {
    if (!TARGET_FRAME) return 0;
    return guessesHistory.filter(name => name !== TARGET_FRAME.name).length;
}

function syncGameTypeUI() {
    if (btnTypeClassic) btnTypeClassic.classList.toggle('active', gameType === 'classic');
    if (btnTypeAbility) btnTypeAbility.classList.toggle('active', gameType === 'ability');
    if (tableScrollWrapper) tableScrollWrapper.style.display = gameType === 'classic' ? '' : 'none';
    if (abilityStageEl) abilityStageEl.classList.toggle('visible', gameType === 'ability');
    if (gameType !== 'classic') {
        if (traitHelperEl) { traitHelperEl.classList.remove('visible'); traitHelperEl.innerHTML = ''; }
        if (hintBox) { hintBox.classList.remove('visible'); hintBox.innerHTML = ''; }
    }
}

function syncFooterNextButton() {
    if (!btnFooterNextRound) return;
    const show = gameOver && !isMpActive();
    btnFooterNextRound.classList.toggle('visible', show);
    if (show) {
        btnFooterNextRound.innerHTML = gameMode === 'endless'
            ? '<i class="fa-solid fa-forward"></i> Next Round'
            : '<i class="fa-solid fa-infinity"></i> Play Endless';
    }
}

function resetBoard() {
    guessesHistory = [];
    gameOver = false;
    lastGameWon = false;
    activeRoleFilter = null;
    syncFilterChipsUI();
    if (guessesContainer) guessesContainer.innerHTML = '';
    if (abilityGuessListEl) abilityGuessListEl.innerHTML = '';
    if (abilityHintsEl) abilityHintsEl.innerHTML = '';
    if (hintBox) { hintBox.classList.remove('visible'); hintBox.innerHTML = ''; }
    if (traitHelperEl) { traitHelperEl.classList.remove('visible'); traitHelperEl.innerHTML = ''; }
    inputEl.disabled = false;
    btnGuess.disabled = false;
    inputEl.value = '';
    suggestionsEl.style.display = 'none';
    currentMatches = [];
    suggestionActiveIndex = -1;
    if (btnShare) btnShare.style.display = 'flex';
    if (btnShareLose) btnShareLose.style.display = 'flex';
    if (btnNextRound) btnNextRound.style.display = gameMode === 'endless' ? 'flex' : 'none';
    if (btnNextRoundLose) btnNextRoundLose.style.display = gameMode === 'endless' ? 'flex' : 'none';
    syncFooterNextButton();
    syncGameTypeUI();
}

function getDailySeed() {
    const now = new Date();
    return now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
}

function pickDailyTarget(type = gameType) {
    const pool = getPoolForType(type);
    if (!pool.length) return null;
    const seed = getDailySeed();
    if (type === 'ability') {
        const classicPool = getPoolForType('classic');
        const classicFrame = classicPool.length ? classicPool[seed % classicPool.length] : null;
        let idx = (seed * 23 + 7) % pool.length;
        if (pool.length > 1 && classicFrame && pool[idx].name === classicFrame.name) {
            idx = (idx + 1) % pool.length;
        }
        return pool[idx];
    }
    return pool[seed % pool.length];
}

function startEndlessRound() {
    resetBoard();
    const basePool = getPoolForType(gameType);
    if (!basePool.length) return;
    const pool = basePool.length > 1 && lastEndlessTarget
        ? basePool.filter(f => f.name !== lastEndlessTarget)
        : basePool;
    TARGET_FRAME = pool[Math.floor(Math.random() * pool.length)];
    TARGET_ABILITY = pickAbilityForFrame(TARGET_FRAME);
    lastEndlessTarget = TARGET_FRAME ? TARGET_FRAME.name : null;
    updateEndlessHUD();
    if (gameType === 'ability') {
        updateAbilityStage();
        toastEl.textContent = `Ability Endless Round ${endlessRound}! Which Warframe owns this ability?`;
    } else {
        toastEl.textContent = `Endless Round ${endlessRound}! Identify the mystery Warframe!`;
    }
}

function resetToDaily() {
    resetBoard();
    TARGET_FRAME = pickDailyTarget(gameType);
    TARGET_ABILITY = pickAbilityForFrame(TARGET_FRAME, getDailySeed() * 13 + 5);
    restoreProgress();
    if (gameType === 'ability') {
        updateAbilityStage();
        if (!gameOver) toastEl.textContent = 'Which Warframe owns this ability?';
    } else if (!gameOver) {
        toastEl.textContent = "Guess today's mystery Warframe!";
    }
}

function setGameMode(mode) {
    gameMode = mode;
    playSfx('click');
    if (mode === 'daily') {
        btnDailyMode.classList.add('active');
        btnEndlessMode.classList.remove('active');
        endlessCounterEl.classList.remove('visible');
        if (countdownBar) countdownBar.style.display = 'flex';
        resetToDaily();
    } else {
        btnEndlessMode.classList.add('active');
        btnDailyMode.classList.remove('active');
        endlessCounterEl.classList.add('visible');
        if (countdownBar) countdownBar.style.display = 'none';
        startEndlessRound();
    }
}

function setGameType(next) {
    if (next === gameType) return;
    gameType = next;
    syncGameTypeUI();
    playSfx('click');
    if (gameMode === 'endless') startEndlessRound();
    else resetToDaily();
}

// --- Ability Mode Stage ---
function renderStageGuessChip(container, frame, isCorrect) {
    if (!container || !frame) return;
    const chip = document.createElement('div');
    chip.className = 'stage-guess-chip' + (isCorrect ? ' correct' : '');

    const img = document.createElement('img');
    setFrameAvatar(img, frame);
    img.alt = frame.name;
    chip.appendChild(img);

    const name = document.createElement('span');
    name.textContent = frame.name;
    chip.appendChild(name);

    const status = document.createElement('i');
    status.className = `fa-solid ${isCorrect ? 'fa-check' : 'fa-xmark'} chip-status`;
    chip.appendChild(status);

    container.insertBefore(chip, container.firstChild);
}

function updateAbilityStage() {
    if (!abilityStageEl || !TARGET_FRAME || gameType !== 'ability') return;
    const wrongCount = getWrongCount();
    const revealed = gameOver;
    const ab = TARGET_ABILITY || pickAbilityForFrame(TARGET_FRAME, getDailySeed());

    if (abilityIconEl && abilityIconFallbackEl) {
        const iconUrl = ab && ab.image ? ab.image : '';
        if (iconUrl) {
            abilityIconEl.onerror = () => {
                abilityIconEl.style.display = 'none';
                abilityIconFallbackEl.style.display = '';
            };
            abilityIconEl.onload = () => {
                abilityIconEl.style.display = '';
                abilityIconFallbackEl.style.display = 'none';
            };
            abilityIconEl.alt = ab.name ? `${ab.name} ability icon` : 'Ability icon';
            abilityIconEl.src = iconUrl;
        } else {
            abilityIconEl.style.display = 'none';
            abilityIconFallbackEl.style.display = '';
        }
    }
    if (abilityTitleEl) {
        abilityTitleEl.textContent = ab ? `"${ab.name}"` : 'No ability available.';
    }
    if (abilityContextEl) {
        if (revealed) {
            const slotLabel = ab && ab.slot ? ` · Ability #${ab.slot}` : '';
            abilityContextEl.textContent = `— ${TARGET_FRAME.name}${slotLabel}`;
            abilityContextEl.style.display = '';
        } else {
            abilityContextEl.textContent = '';
            abilityContextEl.style.display = 'none';
        }
    }
    if (abilityMetaEl) {
        const left = Math.max(0, MAX_GUESSES - guessesHistory.length);
        abilityMetaEl.textContent = revealed
            ? (lastGameWon ? `Solved in ${guessesHistory.length}/${MAX_GUESSES}` : `Answer: ${TARGET_FRAME.name}`)
            : `${left} guess${left === 1 ? '' : 'es'} left`;
    }
    if (abilityHintsEl) {
        abilityHintsEl.innerHTML = '';

        // Hint 1 (2 wrong): Gender & Role
        const h1 = document.createElement('div');
        h1.className = 'clue-pill' + (wrongCount >= 2 || revealed ? ' unlocked' : '');
        if (wrongCount >= 2 || revealed) {
            const rm = getRoleMeta(TARGET_FRAME.role);
            h1.appendChild(createIconWithFallback(rm.img, rm.icon, 'mini-attr-icon', TARGET_FRAME.role, rm.mono ? 'wf-mono' : ''));
            const s1 = document.createElement('span');
            s1.innerHTML = `<strong>${escapeXml(TARGET_FRAME.gender)}</strong> &middot; ${escapeXml(TARGET_FRAME.role)}`;
            h1.appendChild(s1);
        } else {
            h1.innerHTML = `<i class="fa-solid fa-lock"></i> Gender &amp; Role (${2 - wrongCount} wrong left)`;
        }
        abilityHintsEl.appendChild(h1);

        // Hint 2 (4 wrong): Damage & Source
        const h2 = document.createElement('div');
        h2.className = 'clue-pill' + (wrongCount >= 4 || revealed ? ' unlocked' : '');
        if (wrongCount >= 4 || revealed) {
            const firstDmg = String(TARGET_FRAME.damage || '').split(',')[0].trim();
            const dm = DAMAGE_META[firstDmg] || { icon: 'fa-bolt' };
            h2.appendChild(createIconWithFallback(dm.img, dm.icon, 'mini-attr-icon', firstDmg, dm.mono ? 'wf-mono' : ''));
            const s2a = document.createElement('strong');
            s2a.textContent = TARGET_FRAME.damage;
            h2.appendChild(s2a);
            const sep = document.createElement('span');
            sep.textContent = ' · ';
            h2.appendChild(sep);
            const sm = SOURCE_META[TARGET_FRAME.source] || { icon: 'fa-box-open' };
            h2.appendChild(createIconWithFallback(sm.img, sm.icon, 'mini-attr-icon', TARGET_FRAME.source, sm.mono ? 'wf-mono' : ''));
            h2.appendChild(document.createTextNode(TARGET_FRAME.source));
        } else {
            h2.innerHTML = `<i class="fa-solid fa-lock"></i> Damage &amp; Source (${4 - wrongCount} wrong left)`;
        }
        abilityHintsEl.appendChild(h2);

        // Hint 3 (6 wrong): Prime & Release Year
        const h3 = document.createElement('div');
        h3.className = 'clue-pill' + (wrongCount >= 6 || revealed ? ' unlocked' : '');
        if (wrongCount >= 6 || revealed) {
            if (TARGET_FRAME.hasPrime === 'Yes') {
                h3.appendChild(createIconWithFallback(PRIME_ICON_URL, 'fa-crown', 'mini-attr-icon', 'Prime', 'wf-prime-gold'));
            } else {
                const ic = document.createElement('i');
                ic.className = 'fa-solid fa-circle-xmark';
                h3.appendChild(ic);
            }
            const s3 = document.createElement('span');
            s3.innerHTML = `Prime: <strong>${escapeXml(TARGET_FRAME.hasPrime)}</strong> &middot; ${escapeXml(TARGET_FRAME.releaseYear)}`;
            h3.appendChild(s3);
        } else {
            h3.innerHTML = `<i class="fa-solid fa-lock"></i> Prime &amp; Year (${6 - wrongCount} wrong left)`;
        }
        abilityHintsEl.appendChild(h3);
    }
}

// --- Autocomplete ---
function frameMatchesQuery(frame, normQuery) {
    if (!normQuery) return { matched: true, rank: 5 };
    const normName = normalizeName(frame.name);
    if (normName === normQuery) return { matched: true, rank: 0 };
    if (normName.startsWith(normQuery)) return { matched: true, rank: 1 };

    const aliases = Array.isArray(frame.aliases) ? frame.aliases : [];
    for (let i = 0; i < aliases.length; i++) {
        const na = normalizeName(aliases[i]);
        if (na === normQuery) return { matched: true, rank: 0 };
        if (na.startsWith(normQuery)) return { matched: true, rank: 2 };
    }

    if (normName.includes(normQuery)) return { matched: true, rank: 3 };
    for (let i = 0; i < aliases.length; i++) {
        if (normalizeName(aliases[i]).includes(normQuery)) return { matched: true, rank: 4 };
    }
    if (frame.initials && normalizeName(frame.initials) === normQuery) {
        return { matched: true, rank: 4 };
    }
    return { matched: false, rank: 99 };
}

function frameMatchesRoleFilter(frame) {
    if (!activeRoleFilter) return true;
    const roles = String(frame.role || '').split(',').map(s => s.trim());
    return roles.includes(activeRoleFilter);
}

function handleAutocomplete() {
    if (gameOver) {
        suggestionsEl.style.display = 'none';
        currentMatches = [];
        return;
    }
    const rawVal = inputEl.value.trim();
    const normVal = normalizeName(rawVal);
    suggestionsEl.innerHTML = '';

    if ((!normVal && !activeRoleFilter) || FRAMES.length === 0) {
        currentMatches = [];
        suggestionsEl.style.display = 'none';
        return;
    }

    const scored = [];
    for (let i = 0; i < FRAMES.length; i++) {
        const frame = FRAMES[i];
        if (guessesHistory.includes(frame.name)) continue;
        if (!frameMatchesRoleFilter(frame)) continue;
        const m = frameMatchesQuery(frame, normVal);
        if (m.matched) scored.push({ frame, rank: m.rank });
    }

    scored.sort((a, b) => {
        if (a.rank !== b.rank) return a.rank - b.rank;
        return a.frame.name.localeCompare(b.frame.name);
    });

    currentMatches = scored.slice(0, activeRoleFilter && !normVal ? 32 : 12).map(s => s.frame);

    if (currentMatches.length > 0) {
        suggestionsEl.style.display = 'block';
        currentMatches.forEach((frame, idx) => {
            const div = document.createElement('div');
            div.className = `suggestion-item${idx === 0 ? ' active' : ''}`;
            div.setAttribute('role', 'option');
            div.dataset.index = String(idx);

            const info = document.createElement('div');
            info.className = 'suggestion-info';

            const img = document.createElement('img');
            setFrameAvatar(img, frame);
            img.alt = frame.name;
            info.appendChild(img);

            const nameSpan = document.createElement('span');
            nameSpan.textContent = frame.name;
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
                playSfx('pop');
                selectFrame(frame.name);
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

function selectFrame(name) {
    inputEl.value = name;
    suggestionsEl.style.display = 'none';
    inputEl.focus();
}

function triggerShake() {
    playSfx('wrong');
    if (!isMotionOn()) return;
    inputWrapper.classList.remove('shake');
    void inputWrapper.offsetWidth;
    inputWrapper.classList.add('shake');
}

// --- Confirmed, Year Range & Eliminated Trait Helper ---
function updateTraitHelper() {
    if (!traitHelperEl) return;
    if (gameType !== 'classic' || !guessesHistory.length || !TARGET_FRAME) {
        traitHelperEl.classList.remove('visible');
        traitHelperEl.innerHTML = '';
        return;
    }

    const keys = [
        { key: 'gender', label: 'Gender' },
        { key: 'role', label: 'Role' },
        { key: 'damage', label: 'Damage' },
        { key: 'source', label: 'Source' },
        { key: 'hasPrime', label: 'Prime' },
        { key: 'releaseYear', label: 'Year' }
    ];

    const confirmed = new Map();
    const eliminated = new Set();
    let minYear = null;
    let maxYear = null;

    guessesHistory.forEach(name => {
        const frame = FRAMES.find(f => f.name === name);
        if (!frame) return;

        keys.forEach(({ key, label }) => {
            const st = compareAttribute(frame[key], TARGET_FRAME[key]);
            if (st === 'correct') {
                confirmed.set(key, `${label}: ${frame[key]}`);
            } else if (st === 'wrong' && key !== 'releaseYear') {
                if (key === 'hasPrime') eliminated.add(`Prime: ${frame[key]}`);
                else eliminated.add(String(frame[key]));
            }
        });

        const dir = getYearDirection(frame.releaseYear, TARGET_FRAME.releaseYear);
        const yr = Number(frame.releaseYear);
        if (!isNaN(yr)) {
            if (dir === 'higher' && (minYear === null || yr > minYear)) minYear = yr;
            if (dir === 'lower' && (maxYear === null || yr < maxYear)) maxYear = yr;
        }
    });

    traitHelperEl.innerHTML = '';

    confirmed.forEach(text => {
        const chip = document.createElement('span');
        chip.className = 'trait-chip confirmed';
        chip.innerHTML = '<i class="fa-solid fa-check"></i> ';
        chip.appendChild(document.createTextNode(text));
        traitHelperEl.appendChild(chip);
    });

    if (!confirmed.has('releaseYear') && (minYear !== null || maxYear !== null)) {
        const chip = document.createElement('span');
        chip.className = 'trait-chip range';
        const lo = minYear !== null ? `>${minYear}` : '';
        const hi = maxYear !== null ? `<${maxYear}` : '';
        chip.textContent = `Year ${[lo, hi].filter(Boolean).join(' & ')}`;
        traitHelperEl.appendChild(chip);
    }

    Array.from(eliminated).slice(0, 8).forEach(val => {
        const chip = document.createElement('span');
        chip.className = 'trait-chip eliminated';
        chip.textContent = val;
        traitHelperEl.appendChild(chip);
    });

    traitHelperEl.classList.toggle('visible', traitHelperEl.children.length > 0);
}

// --- 3-Tier Progressive Clues (Guesses 3 / 5 / 7) ---
function checkHintState() {
    if (!hintBox || !TARGET_FRAME) return;
    if (gameType !== 'classic' || guessesHistory.length === 0 || gameOver) {
        hintBox.classList.remove('visible');
        hintBox.innerHTML = '';
        return;
    }

    const n = guessesHistory.length;
    hintBox.innerHTML = '';

    // Guess 3+: 4th Ability (Ultimate)
    const ultAbility = Array.isArray(TARGET_FRAME.abilities) && TARGET_FRAME.abilities[3]
        ? TARGET_FRAME.abilities[3]
        : null;
    const c1 = document.createElement('div');
    c1.className = 'clue-pill' + (n >= 3 ? ' unlocked' : '');
    if (n >= 3) {
        if (ultAbility && ultAbility.image) {
            const ic = document.createElement('img');
            ic.src = ultAbility.image;
            ic.alt = ultAbility.name;
            ic.className = 'clue-ability-icon';
            ic.addEventListener('error', () => ic.remove(), { once: true });
            c1.appendChild(ic);
        } else {
            const i = document.createElement('i');
            i.className = 'fa-solid fa-bolt';
            c1.appendChild(i);
        }
        const lbl = document.createElement('span');
        lbl.innerHTML = `Ultimate: <strong>${escapeXml(TARGET_FRAME.ultimate)}</strong>`;
        c1.appendChild(lbl);
    } else {
        c1.innerHTML = `<i class="fa-solid fa-lock"></i> Ultimate (${3 - n} left)`;
    }
    hintBox.appendChild(c1);

    // Guess 5+: Theme / Kit Clue
    const c2 = document.createElement('div');
    c2.className = 'clue-pill' + (n >= 5 ? ' unlocked' : '');
    if (n >= 5) {
        c2.innerHTML = `<i class="fa-solid fa-scroll"></i> <span>${escapeXml(TARGET_FRAME.clue)}</span>`;
    } else {
        c2.innerHTML = `<i class="fa-solid fa-lock"></i> Kit Clue (${5 - n} left)`;
    }
    hintBox.appendChild(c2);

    // Guess 7+: 1st Ability + Initials Badge
    const firstAbilityObj = Array.isArray(TARGET_FRAME.abilities) && TARGET_FRAME.abilities[0]
        ? TARGET_FRAME.abilities[0]
        : null;
    const firstAbility = firstAbilityObj ? firstAbilityObj.name : TARGET_FRAME.passive;
    const c3 = document.createElement('div');
    c3.className = 'clue-pill' + (n >= 7 ? ' unlocked' : '');
    if (n >= 7) {
        const badge = document.createElement('span');
        badge.className = 'clue-silhouette-badge';
        badge.title = 'Warframe Initials Badge';
        badge.textContent = (TARGET_FRAME.initials || TARGET_FRAME.name.slice(0, 2)).toUpperCase();
        c3.appendChild(badge);

        if (firstAbilityObj && firstAbilityObj.image) {
            const ic = document.createElement('img');
            ic.src = firstAbilityObj.image;
            ic.alt = firstAbility;
            ic.className = 'clue-ability-icon';
            ic.addEventListener('error', () => ic.remove(), { once: true });
            c3.appendChild(ic);
        }

        const textSpan = document.createElement('span');
        textSpan.innerHTML = `1st Ability: <strong>${escapeXml(firstAbility)}</strong>`;
        c3.appendChild(textSpan);
    } else {
        c3.innerHTML = `<i class="fa-solid fa-lock"></i> 1st Ability &amp; Badge (${7 - n} left)`;
    }
    hintBox.appendChild(c3);

    hintBox.classList.add('visible');
}

// --- Comparison Row Renderer ---
const ATTR_STATUS_ICONS = {
    correct: 'fa-check',
    partial: 'fa-circle-half-stroke',
    wrong: 'fa-xmark'
};

function renderRowUI(frame, shouldAnimate = false) {
    const animate = shouldAnimate && isMotionOn();
    const row = document.createElement('div');
    row.className = 'guess-row';

    // 1. Warframe Card
    const card = document.createElement('div');
    card.className = 'attribute-box character-card';
    if (animate) card.classList.add('animate-flip');

    const avatar = document.createElement('img');
    setFrameAvatar(avatar, frame);
    avatar.className = 'character-avatar';
    avatar.alt = frame.name;
    card.appendChild(avatar);

    const nameSpan = document.createElement('span');
    nameSpan.textContent = frame.name;
    card.appendChild(nameSpan);
    row.appendChild(card);

    // 2-7. 6 Attribute Columns
    const fields = [
        { key: 'gender', val: frame.gender, label: 'Gender' },
        { key: 'role', val: frame.role, label: 'Role' },
        { key: 'damage', val: frame.damage, label: 'Damage' },
        { key: 'source', val: frame.source, label: 'Source' },
        { key: 'hasPrime', val: frame.hasPrime, label: 'Prime' },
        { key: 'releaseYear', val: frame.releaseYear, label: 'Year' }
    ];

    fields.forEach((f, idx) => {
        const status = f.key === 'releaseYear'
            ? (Number(f.val) === Number(TARGET_FRAME.releaseYear) ? 'correct' : 'wrong')
            : compareAttribute(f.val, TARGET_FRAME[f.key]);

        const box = document.createElement('div');
        box.className = `attribute-box ${status}`;
        box.setAttribute('data-label', f.label);
        if (animate) {
            box.classList.add('animate-flip');
            box.style.animationDelay = `${(idx + 1) * 0.09}s`;
        }

        if (f.key === 'role') {
            const roles = String(f.val || '').split(',').map(s => s.trim()).filter(Boolean);
            const iconRow = document.createElement('div');
            iconRow.className = 'attr-icon-row';
            roles.forEach(r => {
                const rm = ROLE_META[r] || { icon: 'fa-shield-halved' };
                iconRow.appendChild(createIconWithFallback(rm.img, rm.icon, 'attr-icon-img', r, rm.mono ? 'wf-mono' : ''));
            });
            box.appendChild(iconRow);
        } else if (f.key === 'damage') {
            const types = String(f.val || '').split(',').map(s => s.trim()).filter(Boolean);
            const iconRow = document.createElement('div');
            iconRow.className = 'attr-icon-row';
            types.slice(0, 3).forEach(t => {
                const dm = DAMAGE_META[t] || { icon: 'fa-bolt' };
                iconRow.appendChild(createIconWithFallback(dm.img, dm.icon, 'attr-icon-img', t, dm.mono ? 'wf-mono' : ''));
            });
            box.appendChild(iconRow);
        } else if (f.key === 'source') {
            const sm = SOURCE_META[f.val] || { icon: 'fa-box-open' };
            box.appendChild(createIconWithFallback(sm.img, sm.icon, 'attr-icon-img', f.val, sm.mono ? 'wf-mono' : ''));
        } else if (f.key === 'hasPrime' && f.val === 'Yes') {
            box.appendChild(createIconWithFallback(PRIME_ICON_URL, 'fa-crown', 'attr-icon-img', 'Primed', 'wf-prime-gold'));
        } else {
            const icon = document.createElement('i');
            let iconClass = 'fa-star';
            if (f.key === 'gender') iconClass = GENDER_ICONS[f.val] || 'fa-genderless';
            else if (f.key === 'hasPrime') iconClass = 'fa-circle-xmark';
            else if (f.key === 'releaseYear') iconClass = 'fa-calendar';
            icon.className = `fa-solid ${iconClass} attr-icon`;
            box.appendChild(icon);
        }

        const valueRow = document.createElement('span');
        valueRow.className = f.key === 'releaseYear' ? 'attr-year-row' : 'attribute-value-row';

        const valueSpan = document.createElement('span');
        valueSpan.textContent = String(f.val);
        valueRow.appendChild(valueSpan);
        box.appendChild(valueRow);

        if (f.key === 'releaseYear') {
            const dir = getYearDirection(f.val, TARGET_FRAME.releaseYear);
            if (dir === 'higher') {
                const dirIcon = document.createElement('i');
                dirIcon.className = 'fa-solid fa-arrow-up attr-dir';
                dirIcon.title = 'Target released later';
                box.appendChild(dirIcon);
            } else if (dir === 'lower') {
                const dirIcon = document.createElement('i');
                dirIcon.className = 'fa-solid fa-arrow-down attr-dir';
                dirIcon.title = 'Target released earlier';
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

// --- Submit Guess ---
function findFrameFromInput(raw) {
    const normVal = normalizeName(raw);
    if (!normVal) return null;

    let found = FRAMES.find(f =>
        normalizeName(f.name) === normVal ||
        (Array.isArray(f.aliases) && f.aliases.some(a => normalizeName(a) === normVal))
    );
    if (found) return found;

    found = FRAMES.find(f =>
        normalizeName(f.name).startsWith(normVal) ||
        (Array.isArray(f.aliases) && f.aliases.some(a => normalizeName(a).startsWith(normVal)))
    );
    if (found) return found;

    found = FRAMES.find(f =>
        normalizeName(f.name).includes(normVal) ||
        (Array.isArray(f.aliases) && f.aliases.some(a => normalizeName(a).includes(normVal)))
    );
    if (found) return found;

    if (currentMatches.length > 0) {
        const idx = suggestionActiveIndex >= 0 ? suggestionActiveIndex : 0;
        return currentMatches[idx] || null;
    }
    return null;
}

function submitGuess() {
    if (gameOver || !TARGET_FRAME) return;

    const val = inputEl.value.trim();
    if (!val) {
        toastEl.textContent = 'Please enter a Warframe name.';
        triggerShake();
        return;
    }

    const guessedFrame = findFrameFromInput(val);
    if (!guessedFrame) {
        toastEl.textContent = 'Warframe not found!';
        triggerShake();
        return;
    }

    if (guessesHistory.includes(guessedFrame.name)) {
        toastEl.textContent = 'Already guessed!';
        triggerShake();
        return;
    }

    guessesHistory.push(guessedFrame.name);
    const isCorrect = guessedFrame.name === TARGET_FRAME.name;

    if (gameType === 'ability') {
        renderStageGuessChip(abilityGuessListEl, guessedFrame, isCorrect);
    } else {
        renderRowUI(guessedFrame, true);
    }

    inputEl.value = '';
    suggestionsEl.style.display = 'none';
    currentMatches = [];
    suggestionActiveIndex = -1;

    if (isCorrect) {
        gameOver = true;
        lastGameWon = true;
        playSfx('win');
        toastEl.textContent = `Mission Complete! You identified ${TARGET_FRAME.name}!`;
        inputEl.disabled = true;
        btnGuess.disabled = true;

        if (gameMode === 'daily') {
            if (gameType === 'classic') recordGameResult(true, guessesHistory.length);
            saveProgress(true);
        } else {
            recordEndlessResult(true);
        }

        if (gameType === 'ability') updateAbilityStage();
        else { checkHintState(); updateTraitHelper(); }

        if (!isMpActive()) triggerVictoryModal(TARGET_FRAME);
    } else if (guessesHistory.length >= MAX_GUESSES) {
        gameOver = true;
        lastGameWon = false;
        playSfx('fail');
        toastEl.textContent = `Mission Failed! The mystery Warframe was ${TARGET_FRAME.name}.`;
        inputEl.disabled = true;
        btnGuess.disabled = true;

        if (gameMode === 'daily') {
            if (gameType === 'classic') recordGameResult(false, 0);
            saveProgress(false);
        } else {
            recordEndlessResult(false);
        }

        if (gameType === 'ability') updateAbilityStage();
        else { checkHintState(); updateTraitHelper(); }

        if (!isMpActive()) triggerGameOverModal(TARGET_FRAME);
    } else {
        playSfx('pop');
        const left = MAX_GUESSES - guessesHistory.length;
        toastEl.textContent = `${left} guess${left === 1 ? '' : 'es'} left`;

        if (gameType === 'ability') updateAbilityStage();
        else { checkHintState(); updateTraitHelper(); }

        if (gameMode === 'daily') saveProgress(false);
    }
}

// --- Modals Population ---
function renderOtherModeSuggestions(container, modal) {
    if (!container) return;
    const modes = [
        { type: 'classic', label: 'Try Traits', icon: 'fa-table-cells' },
        { type: 'ability', label: 'Try Ability', icon: 'fa-wand-sparkles' }
    ].filter(m => m.type !== gameType);

    container.innerHTML = '';
    modes.forEach(m => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-mode-suggest';
        btn.innerHTML = `<i class="fa-solid ${m.icon}"></i> ${m.label}`;
        btn.addEventListener('click', () => {
            if (modal) hideModal(modal);
            stopConfetti();
            setGameType(m.type);
        });
        container.appendChild(btn);
    });
}

function renderModalAbilities(container, frame) {
    if (!container) return;
    container.innerHTML = '';
    const list = frame && Array.isArray(frame.abilities) ? frame.abilities : [];
    if (!list.length) {
        container.style.display = 'none';
        return;
    }
    container.style.display = 'grid';
    list.slice(0, 4).forEach((ab, idx) => {
        const chip = document.createElement('div');
        chip.className = 'modal-ability-chip';
        if (ab && ab.image) {
            const img = document.createElement('img');
            img.src = ab.image;
            img.alt = ab.name || `Ability ${idx + 1}`;
            img.loading = 'lazy';
            img.addEventListener('error', () => img.remove(), { once: true });
            chip.appendChild(img);
        }
        const slot = document.createElement('span');
        slot.className = 'ab-slot';
        slot.textContent = `#${ab.slot || idx + 1}`;
        chip.appendChild(slot);

        const name = document.createElement('span');
        name.className = 'ab-name';
        name.textContent = ab.name || 'Unknown';
        chip.appendChild(name);
        container.appendChild(chip);
    });
}

function populateFrameStats(frame, els) {
    if (els.avatar) setFrameAvatar(els.avatar, frame);
    if (els.name) els.name.textContent = frame.name || 'Warframe';
    if (els.gender) els.gender.textContent = frame.gender || 'Unknown';
    if (els.role) {
        els.role.innerHTML = '';
        els.role.appendChild(createRoleBadge(frame.role));
    }
    if (els.damage) {
        els.damage.innerHTML = '';
        const wrap = document.createElement('span');
        wrap.className = 'stat-icon-val';
        String(frame.damage || 'Unknown').split(',').map(s => s.trim()).filter(Boolean).forEach(t => {
            const dm = DAMAGE_META[t];
            if (dm && dm.img) {
                wrap.appendChild(createIconWithFallback(dm.img, dm.icon, 'mini-attr-icon', t, dm.mono ? 'wf-mono' : ''));
            }
        });
        wrap.appendChild(document.createTextNode(frame.damage || 'Unknown'));
        els.damage.appendChild(wrap);
    }
    if (els.source) {
        els.source.innerHTML = '';
        const wrap = document.createElement('span');
        wrap.className = 'stat-icon-val';
        const sm = SOURCE_META[frame.source];
        if (sm && sm.img) {
            wrap.appendChild(createIconWithFallback(sm.img, sm.icon, 'mini-attr-icon', frame.source, sm.mono ? 'wf-mono' : ''));
        }
        wrap.appendChild(document.createTextNode(frame.source || 'Unknown'));
        els.source.appendChild(wrap);
    }
    if (els.prime) {
        els.prime.innerHTML = '';
        const wrap = document.createElement('span');
        wrap.className = 'stat-icon-val';
        if (frame.hasPrime === 'Yes') {
            wrap.appendChild(createIconWithFallback(PRIME_ICON_URL, 'fa-crown', 'mini-attr-icon', 'Prime', 'wf-prime-gold'));
        }
        wrap.appendChild(document.createTextNode(frame.hasPrime || 'No'));
        els.prime.appendChild(wrap);
    }
    if (els.year) els.year.textContent = String(frame.releaseYear || 'Unknown');
    if (els.ultimate) els.ultimate.textContent = frame.ultimate || 'Unknown';
    if (els.abilities) renderModalAbilities(els.abilities, frame);
}

function triggerVictoryModal(frame) {
    if (!frame) return;
    populateFrameStats(frame, {
        avatar: winAvatar,
        name: winName,
        gender: winGender,
        role: winRole,
        damage: winDamage,
        source: winSource,
        prime: winPrime,
        year: winYear,
        ultimate: winUltimate,
        abilities: winAbilitiesEl
    });

    renderEmojiGridPreview(winEmojiGrid);
    renderOtherModeSuggestions(winOtherModesEl, victoryModal);

    const stats = getStats();
    renderGuessDistribution(guessDistributionEl, stats, gameMode === 'daily' && gameType === 'classic' ? guessesHistory.length : null);

    showModal(victoryModal);
    syncFooterNextButton();
    runConfetti();
}

function triggerGameOverModal(frame) {
    if (!frame) return;
    populateFrameStats(frame, {
        avatar: loseAvatar,
        name: loseName,
        gender: loseGender,
        role: loseRole,
        damage: loseDamage,
        source: loseSource,
        prime: losePrime,
        year: loseYear,
        ultimate: loseUltimate,
        abilities: loseAbilitiesEl
    });

    renderEmojiGridPreview(loseEmojiGrid);
    renderOtherModeSuggestions(loseOtherModesEl, gameoverModal);

    showModal(gameoverModal);
    syncFooterNextButton();
}

// --- Save / Restore Daily Progress ---
function saveProgress(passed = false) {
    if (isMpActive()) return;
    try {
        localStorage.setItem(getSaveKey(), JSON.stringify({
            date: TODAY_DATE_STR,
            history: guessesHistory,
            gameOver: gameOver,
            passed: passed
        }));
    } catch (e) { /* ignore */ }
}

function restoreProgress() {
    if (isMpActive()) return;
    let saved = null;
    try {
        saved = JSON.parse(localStorage.getItem(getSaveKey()));
    } catch (e) { saved = null; }
    if (!saved || saved.date !== TODAY_DATE_STR) return;

    guessesHistory = Array.isArray(saved.history) ? saved.history : [];
    gameOver = Boolean(saved.gameOver);
    lastGameWon = Boolean(saved.passed);

    guessesHistory.forEach(name => {
        const frame = FRAMES.find(f => f.name === name);
        if (!frame) return;
        if (gameType === 'ability') {
            renderStageGuessChip(abilityGuessListEl, frame, frame.name === TARGET_FRAME.name);
        } else {
            renderRowUI(frame, false);
        }
    });

    if (gameType === 'ability') {
        updateAbilityStage();
    } else {
        checkHintState();
        updateTraitHelper();
    }
    syncFooterNextButton();

    if (gameOver) {
        inputEl.disabled = true;
        btnGuess.disabled = true;
        if (saved.passed) {
            toastEl.textContent = gameType === 'ability'
                ? 'Daily Ability Warframedle Solved!'
                : 'Daily Warframedle Solved!';
        } else {
            toastEl.textContent = `Mystery Warframe was: ${TARGET_FRAME.name}`;
        }
    }
}

// --- Event Wiring ---
btnDailyMode.addEventListener('click', () => {
    if (gameMode === 'daily') return;
    setGameMode('daily');
});
btnEndlessMode.addEventListener('click', () => {
    if (gameMode === 'endless') return;
    setGameMode('endless');
});
if (btnTypeClassic) btnTypeClassic.addEventListener('click', () => setGameType('classic'));
if (btnTypeAbility) btnTypeAbility.addEventListener('click', () => setGameType('ability'));

if (btnFooterNextRound) {
    btnFooterNextRound.addEventListener('click', () => {
        playSfx('click');
        if (gameMode === 'endless') {
            endlessRound++;
            startEndlessRound();
        } else {
            setGameMode('endless');
        }
    });
}

btnNextRound.addEventListener('click', () => {
    playSfx('click');
    hideModal(victoryModal);
    stopConfetti();
    endlessRound++;
    startEndlessRound();
});
btnNextRoundLose.addEventListener('click', () => {
    playSfx('click');
    hideModal(gameoverModal);
    endlessRound++;
    startEndlessRound();
});

btnStats.addEventListener('click', () => {
    playSfx('click');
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
btnCloseStats.addEventListener('click', () => { playSfx('click'); hideModal(statsModal); });

btnHelp.addEventListener('click', () => { playSfx('click'); showModal(helpModal); });
btnCloseHelp.addEventListener('click', () => { playSfx('click'); hideModal(helpModal); });

btnCloseWin.addEventListener('click', () => { playSfx('click'); hideModal(victoryModal); stopConfetti(); });
btnShare.addEventListener('click', () => shareResults(btnShare, true));

btnCloseLose.addEventListener('click', () => { playSfx('click'); hideModal(gameoverModal); });
btnShareLose.addEventListener('click', () => shareResults(btnShareLose, false));

[victoryModal, gameoverModal, statsModal, helpModal].forEach(modal => {
    if (!modal) return;
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            hideModal(modal);
            if (modal === victoryModal) stopConfetti();
        }
    });
});

document.addEventListener('click', (e) => {
    if (searchContainer && !searchContainer.contains(e.target)) {
        suggestionsEl.style.display = 'none';
    }
});

inputEl.addEventListener('input', debounce(handleAutocomplete, 100));
inputEl.addEventListener('focus', () => {
    if ((inputEl.value.trim() || activeRoleFilter) && !gameOver) {
        handleAutocomplete();
    }
});

inputEl.addEventListener('keydown', (e) => {
    const isSuggestionsVisible = suggestionsEl.style.display === 'block' && currentMatches.length > 0;
    if (e.key === 'Escape' && isSuggestionsVisible) {
        suggestionsEl.style.display = 'none';
        return;
    }
    if (e.key === 'Tab' && isSuggestionsVisible) {
        e.preventDefault();
        const idx = suggestionActiveIndex >= 0 ? suggestionActiveIndex : 0;
        playSfx('pop');
        selectFrame(currentMatches[idx].name);
    } else if (e.key === 'ArrowDown' && isSuggestionsVisible) {
        e.preventDefault();
        suggestionActiveIndex = (suggestionActiveIndex + 1) % currentMatches.length;
        updateActiveSuggestion();
    } else if (e.key === 'ArrowUp' && isSuggestionsVisible) {
        e.preventDefault();
        suggestionActiveIndex = (suggestionActiveIndex - 1 + currentMatches.length) % currentMatches.length;
        updateActiveSuggestion();
    } else if (e.key === 'Enter') {
        if (
            isSuggestionsVisible &&
            suggestionActiveIndex >= 0 &&
            normalizeName(inputEl.value) !== normalizeName(currentMatches[suggestionActiveIndex].name)
        ) {
            e.preventDefault();
            playSfx('pop');
            selectFrame(currentMatches[suggestionActiveIndex].name);
        } else {
            submitGuess();
        }
    }
});

btnGuess.addEventListener('click', submitGuess);

document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (isEditableTarget(e.target) || isEditableTarget(document.activeElement)) return;
    if (e.key === '?') {
        e.preventDefault();
        playSfx('click');
        showModal(helpModal);
    } else if (e.key.toLowerCase() === 's' && gameOver) {
        e.preventDefault();
        if (lastGameWon) shareResults(btnShare, true);
        else shareResults(btnShareLose, false);
    }
});

// --- Initialize Game from JSON (data/warframe_frames.json) ---
const FRAMES_URL = '../data/warframe_frames.json';

function extractFramesList(payload) {
    if (!payload) return [];
    if (Array.isArray(payload)) return payload;
    if (typeof payload === 'object') {
        if (Array.isArray(payload.frames)) return payload.frames;
        return Object.values(payload).filter(f => f && typeof f === 'object' && f.name);
    }
    return [];
}

async function loadFramesDataset() {
    try {
        const res = await fetch(FRAMES_URL);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const payload = await res.json();
        const list = extractFramesList(payload);
        if (list.length) return list;
    } catch (_) {
        // Fallback if preloaded
    }
    return extractFramesList(window.WARFRAME_FRAMES);
}

async function initGame() {
    const raw = await loadFramesDataset();
    if (!raw.length) {
        toastEl.textContent = 'Error loading Warframe arsenal.';
        inputEl.disabled = true;
        btnGuess.disabled = true;
        return;
    }

    FRAMES = raw
        .map(f => ({
            id: f.id || normalizeName(f.name),
            name: f.name || 'Unknown',
            aliases: Array.isArray(f.aliases) ? f.aliases : [],
            initials: f.initials || (f.name || 'WF').slice(0, 2).toUpperCase(),
            color: f.color || '#e0b84c',
            gender: f.gender || 'Unknown',
            role: f.role || 'DPS',
            damage: f.damage || 'Multi',
            source: f.source || 'Mission',
            hasPrime: f.hasPrime || 'No',
            releaseYear: Number(f.releaseYear) || 2013,
            passive: f.passive || 'Unknown',
            ultimate: f.ultimate || 'Unknown',
            abilities: Array.isArray(f.abilities) ? f.abilities : [],
            clue: f.clue || '',
            image: f.image || ''
        }))
        .sort((a, b) => a.name.localeCompare(b.name));

    buildFilterChips();
    syncGameTypeUI();
    TARGET_FRAME = pickDailyTarget('classic');
    TARGET_ABILITY = pickAbilityForFrame(TARGET_FRAME, getDailySeed() * 13 + 5);
    inputEl.placeholder = 'Enter Warframe name...';
    toastEl.textContent = "Guess today's mystery Warframe!";

    updateStatsDisplay();
    updateCountdown();
    setInterval(updateCountdown, 1000);
    restoreProgress();
}

initGame();

// --- Multiplayer (AtelierDleMP) ---
if (window.AtelierDleMP) {
    let mpFreeCoop = false;
    const enterEndlessNoSideEffect = (type) => {
        gameMode = 'endless';
        btnEndlessMode.classList.add('active');
        btnDailyMode.classList.remove('active');
        endlessCounterEl.classList.add('visible');
        if (countdownBar) countdownBar.style.display = 'none';
        gameType = type;
        syncGameTypeUI();
        resetBoard();
    };

    AtelierDleMP.attach({
        id: 'warframedle',
        name: 'Warframedle',
        href: 'wordGames/warframedle.html',
        inputEl,
        btnGuess,
        guessesContainer,
        toastEl,
        victoryModal,
        gameoverModal,
        getPool: () => FRAMES,
        getTarget: () => TARGET_FRAME,
        getHistory: () => guessesHistory,
        getMaxGuesses: () => MAX_GUESSES,
        freeCoopActive: () => mpFreeCoop,
        extraModes: [
            { id: 'ability_coop', label: '2–4P Ability Co-op', desc: 'Guess together which Warframe owns an active ability' }
        ],
        onCustomStart(ctx) {
            mpFreeCoop = true;
            const pool = getPoolForType('ability');
            if (!pool.length) return;
            enterEndlessNoSideEffect('ability');
            TARGET_FRAME = ctx.rng.pick(pool);
            TARGET_ABILITY = ctx.rng.pick(TARGET_FRAME.abilities);
            updateAbilityStage();
            if (window.CGMP && typeof CGMP.setHud === 'function') {
                CGMP.setHud({
                    localLabel: 'Team Guesses',
                    localValue: `0/${MAX_GUESSES}`,
                    peerLabel: 'Mode',
                    peerValue: 'Ability Co-op',
                    status: 'Free-for-all — anyone can guess!',
                    turn: 'local'
                });
            }
            if (toastEl) toastEl.textContent = 'Ability Co-op! Anyone can guess!';
        },
        onCustomExit() {
            mpFreeCoop = false;
        },
        onModeSwitch(type, seed) {
            const nextType = type === 'ability' ? 'ability' : 'classic';
            const s = Math.abs(Number(seed) || 0);
            mpFreeCoop = nextType !== 'classic';
            enterEndlessNoSideEffect(nextType);
            const pool = getPoolForType(nextType);
            TARGET_FRAME = pool[s % pool.length] || FRAMES[0];
            TARGET_ABILITY = pickAbilityForFrame(TARGET_FRAME, s * 17 + 3);
            if (nextType === 'ability') {
                updateAbilityStage();
                if (toastEl) toastEl.textContent = 'Host switched to Ability mode!';
            } else {
                if (toastEl) toastEl.textContent = 'Host switched to Traits mode!';
            }
        },
        startOnlineRound(picked) {
            mpFreeCoop = false;
            enterEndlessNoSideEffect('classic');
            TARGET_FRAME = picked;
        },
        submitName(name) {
            inputEl.value = name;
            submitGuess();
        },
        exitOnline() {
            mpFreeCoop = false;
            setGameMode('daily');
        }
    });
}
