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

// --- Role Metadata & Data Contract ---
const DEFAULT_ROLE_META = {
    Tank:    { color: '#3b82f6', icon: 'fa-shield-halved', short: 'TNK', img: 'https://static.wikia.nocookie.net/overwatch_gamepedia/images/d/d4/New_Tank_Icon.png/revision/latest?cb=20180626222742' },
    Damage:  { color: '#ef4444', icon: 'fa-crosshairs',    short: 'DPS', img: 'https://static.wikia.nocookie.net/overwatch_gamepedia/images/1/1c/New_Damage_Icon.png/revision/latest?cb=20180626222717' },
    Support: { color: '#22c55e', icon: 'fa-heart-pulse',   short: 'SUP', img: 'https://static.wikia.nocookie.net/overwatch_gamepedia/images/f/f7/New_Support_Icon.png/revision/latest?cb=20180626222808' }
};

const AFFILIATION_ICONS = {
    'Overwatch': { img: 'https://static.wikia.nocookie.net/overwatch_gamepedia/images/0/0d/Overwatch_logo_transparent.png/revision/latest?cb=20141107213620', icon: 'fa-shield-halved' },
    'Talon': { img: 'https://static.wikia.nocookie.net/overwatch_gamepedia/images/2/22/Talon_logo.png/revision/latest?cb=20161106124323', icon: 'fa-crow' },
    'Blackwatch': { img: 'https://static.wikia.nocookie.net/overwatch_gamepedia/images/0/0f/Blackwatch_Logo.png/revision/latest?cb=20171111020444', icon: 'fa-user-secret' },
    'Null Sector': { img: 'https://static.wikia.nocookie.net/overwatch_gamepedia/images/3/39/PI_Null_Sector.png/revision/latest?cb=20240229074713', icon: 'fa-robot' },
    'Deadlock Gang': { img: 'https://static.wikia.nocookie.net/overwatch_gamepedia/images/9/9d/PI_Deadlock_Rebels.png/revision/latest?cb=20240228131834', icon: 'fa-hat-cowboy' },
    'Vishkar': { img: 'https://static.wikia.nocookie.net/overwatch_gamepedia/images/2/20/PI_Vishkar.png/revision/latest?cb=20240228132320', icon: 'fa-cubes' },
    'MEKA': { img: 'https://static.wikia.nocookie.net/overwatch_gamepedia/images/d/d8/MEKA.png/revision/latest?cb=20261006235832', icon: 'fa-jet-fighter' },
    'Shimada Clan': { img: 'https://static.wikia.nocookie.net/overwatch_gamepedia/images/5/5c/PI_Shimada.png/revision/latest?cb=20240228132251', icon: 'fa-dragon' },
    'Phreaks': { img: 'https://static.wikia.nocookie.net/overwatch_gamepedia/images/c/cb/PI_Phreaks.png/revision/latest?cb=20250222052355', icon: 'fa-skull' },
    'Inti Warriors': { img: 'https://static.wikia.nocookie.net/overwatch_gamepedia/images/0/0e/PI_Inti_Warrior.png/revision/latest?cb=20240228132048', icon: 'fa-sun' },
    'Shambali': { img: 'https://static.wikia.nocookie.net/overwatch_gamepedia/images/a/a6/Shambali_Monastery_link.png/revision/latest?cb=20230403231319', icon: 'fa-om' },
    'Junkers': { icon: 'fa-bomb' },
    'Helix Security': { icon: 'fa-shield-virus' },
    'Ironclad Guild': { icon: 'fa-hammer' },
    'Project Red Promise': { icon: 'fa-rocket' },
    'Wayfinder Society': { icon: 'fa-compass' },
    'Independent': { icon: 'fa-person-walking' }
};

const SPECIES_ICONS = {
    'Human': 'fa-user',
    'Omnic': 'fa-robot',
    'Cyborg': 'fa-microchip',
    'Genetically Modified': 'fa-dna'
};

const REGION_ICONS = {
    'Africa': 'fa-earth-africa',
    'Asia': 'fa-earth-asia',
    'Europe': 'fa-earth-europe',
    'North America': 'fa-earth-americas',
    'South America': 'fa-earth-americas',
    'Oceania': 'fa-earth-oceania',
    'Space / Moon': 'fa-moon'
};

const WEAPON_ICONS = {
    'Hitscan': 'fa-crosshairs',
    'Projectile': 'fa-bullseye',
    'Beam': 'fa-bolt',
    'Melee': 'fa-hand-fist'
};

function createIconWithFallback(imgUrl, faClass, imgClass, altText) {
    if (imgUrl) {
        const img = document.createElement('img');
        img.src = imgUrl;
        img.alt = altText || '';
        img.className = imgClass;
        img.loading = 'lazy';
        img.addEventListener('error', () => {
            const fallback = document.createElement('i');
            fallback.className = `fa-solid ${faClass} attr-icon`;
            fallback.setAttribute('aria-hidden', 'true');
            img.replaceWith(fallback);
        }, { once: true });
        return img;
    }
    const i = document.createElement('i');
    i.className = `fa-solid ${faClass} attr-icon`;
    i.setAttribute('aria-hidden', 'true');
    return i;
}

function getRoleMeta(role) {
    const map = window.OVERWATCH_ROLE_META || DEFAULT_ROLE_META;
    const base = DEFAULT_ROLE_META[role] || { color: '#f99e1a', icon: 'fa-user-shield', short: 'OW', img: '' };
    return Object.assign({}, base, map[role] || {});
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

function getHeroAvatarDataUri(hero) {
    if (!hero) return '';
    const cacheKey = hero.id || hero.name;
    if (avatarCache.has(cacheKey)) return avatarCache.get(cacheKey);

    const roleMeta = getRoleMeta(hero.role);
    const heroColor = hero.color || '#f99e1a';
    const roleColor = roleMeta.color || '#f99e1a';
    const initials = escapeXml((hero.initials || hero.name.slice(0, 2)).toUpperCase());
    const roleShort = escapeXml(roleMeta.short || '');
    const fontSize = initials.length >= 3 ? 27 : 34;

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96">` +
        `<rect width="96" height="96" rx="10" fill="#141821"/>` +
        `<polygon points="0,0 96,0 96,28 0,58" fill="#1d2433"/>` +
        `<polygon points="0,0 18,0 0,34" fill="${escapeXml(heroColor)}"/>` +
        `<polygon points="78,96 96,62 96,96" fill="${escapeXml(heroColor)}" fill-opacity="0.28"/>` +
        `<rect x="0" y="0" width="96" height="5" fill="${escapeXml(heroColor)}"/>` +
        `<rect x="2" y="2" width="92" height="92" rx="8" fill="none" stroke="${escapeXml(heroColor)}" stroke-opacity="0.7" stroke-width="2.5"/>` +
        `<text x="48" y="57" text-anchor="middle" font-family="Inter,Segoe UI,Arial,sans-serif" font-weight="800" font-size="${fontSize}" letter-spacing="1" fill="#f5f4f0">${initials}</text>` +
        `<rect x="6" y="75" width="32" height="14" rx="3" fill="#0d1017" stroke="${escapeXml(roleColor)}" stroke-width="1.5"/>` +
        `<circle cx="13" cy="82" r="3" fill="${escapeXml(roleColor)}"/>` +
        `<text x="27" y="85.5" text-anchor="middle" font-family="JetBrains Mono,Consolas,monospace" font-weight="700" font-size="8.5" fill="#f5f4f0">${roleShort}</text>` +
        `</svg>`;

    const uri = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
    avatarCache.set(cacheKey, uri);
    return uri;
}

function setHeroAvatar(imgEl, hero) {
    if (!imgEl || !hero) return;
    const fallback = getHeroAvatarDataUri(hero);
    imgEl.onerror = () => {
        imgEl.onerror = null;
        imgEl.src = fallback;
    };
    imgEl.src = hero.image || fallback;
}

// --- Game State ---
let HEROES = [];
let TARGET_HERO = null;
let TODAY_DATE_STR = getLocalDateStr();

const MAX_GUESSES = 8;
let guessesHistory = [];
let gameOver = false;
let currentMatches = [];
let suggestionActiveIndex = -1;
let lastGameWon = false;
let gameMode = 'daily';       // 'daily' | 'endless'
let gameType = 'classic';     // 'classic' | 'quote'
let endlessRound = 1;
let lastEndlessTarget = null;
let activeRoleFilter = null;  // 'Tank' | 'Damage' | 'Support' | null
let confettiAnimId = null;

// --- DOM Elements ---
const searchContainer = document.getElementById('search-container');
const filterChipsEl = document.getElementById('filter-chips');
const inputEl = document.getElementById('hero-input');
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
const btnTypeQuote = document.getElementById('btn-type-quote');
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

// Quote stage elements
const quoteStageEl = document.getElementById('quote-stage');
const quoteSpeakerEl = document.getElementById('quote-speaker');
const quoteTextEl = document.getElementById('quote-text');
const quoteContextEl = document.getElementById('quote-context');
const quoteMetaEl = document.getElementById('quote-meta');
const quoteHintsEl = document.getElementById('quote-hints');
const quoteGuessListEl = document.getElementById('quote-guess-list');
const btnPlayQuoteAudio = document.getElementById('btn-play-quote-audio');
let quoteAudioPlayer = null;
let quoteAudioPlaying = false;
let duckedBgMusicVolume = null;

// Modals
const victoryModal = document.getElementById('victory-modal');
const gameoverModal = document.getElementById('gameover-modal');
const statsModal = document.getElementById('stats-modal');
const helpModal = document.getElementById('help-modal');

// Victory modal elements
const winAvatar = document.getElementById('win-avatar');
const winName = document.getElementById('win-name');
const winRole = document.getElementById('win-role');
const winWeapon = document.getElementById('win-weapon');
const winSpecies = document.getElementById('win-species');
const winAffiliation = document.getElementById('win-affiliation');
const winRegion = document.getElementById('win-region');
const winYear = document.getElementById('win-year');
const winUltimate = document.getElementById('win-ultimate');
const winEmojiGrid = document.getElementById('win-emoji-grid');
const winOtherModesEl = document.getElementById('win-other-modes');
const guessDistributionEl = document.getElementById('guess-distribution');
const btnCloseWin = document.getElementById('btn-close-win');
const btnShare = document.getElementById('btn-share');
const btnNextRound = document.getElementById('btn-next-round');

// Game Over modal elements
const loseAvatar = document.getElementById('lose-avatar');
const loseName = document.getElementById('lose-name');
const loseRole = document.getElementById('lose-role');
const loseWeapon = document.getElementById('lose-weapon');
const loseSpecies = document.getElementById('lose-species');
const loseAffiliation = document.getElementById('lose-affiliation');
const loseRegion = document.getElementById('lose-region');
const loseYear = document.getElementById('lose-year');
const loseUltimate = document.getElementById('lose-ultimate');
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

// --- Persistence Keys (EXACT) ---
const STATS_KEY = 'overwatchdle_stats';
const STREAK_KEY = 'overwatchdle_streak';
const ENDLESS_KEY = 'overwatchdle_endless_stats';

function isMpActive() {
    return Boolean(window.CGMP && typeof CGMP.isActive === 'function' && CGMP.isActive());
}

function getSaveKey() {
    if (gameType === 'quote') return `overwatchdle_quote_save_${TODAY_DATE_STR}`;
    return `overwatchdle_save_${TODAY_DATE_STR}`;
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
    if (g < t) return 'higher'; // Target released later (↑)
    if (g > t) return 'lower';  // Target released earlier (↓)
    return null;
}

// --- Share Results ---
function getEmojiGridRows() {
    if (!TARGET_HERO) return [];
    if (gameType === 'quote') {
        const row = guessesHistory.map(n => (n === TARGET_HERO.name ? '🟩' : '🟥')).join('');
        return row ? [row] : [];
    }
    const attrKeys = ['role', 'weaponType', 'species', 'affiliation', 'region', 'releaseYear'];
    return guessesHistory.map(heroName => {
        const h = HEROES.find(x => x.name === heroName);
        if (!h) return '';
        return attrKeys.map(key => {
            if (key === 'releaseYear') {
                const dir = getYearDirection(h.releaseYear, TARGET_HERO.releaseYear);
                if (!dir) return '🟩';
                return dir === 'higher' ? '⬆️' : '⬇️';
            }
            const status = compareAttribute(h[key], TARGET_HERO[key]);
            if (status === 'correct') return '🟩';
            if (status === 'partial') return '🟨';
            return '⬛';
        }).join('');
    }).filter(Boolean);
}

function buildShareText(won) {
    const modeLabel = gameType === 'quote' ? 'Quote' : 'Traits';
    const score = `${won ? guessesHistory.length : 'X'}/${MAX_GUESSES}`;
    const header = gameMode === 'endless'
        ? `Overwatch-dle Endless Rd ${endlessRound} (${modeLabel}) ${score}`
        : `Overwatch-dle ${TODAY_DATE_STR} (${modeLabel}) ${score}`;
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
    const palette = ['#f99e1a', '#3b82f6', '#ef4444', '#22c55e', '#facc15', '#f2f0eb'];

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
function createRoleBadge(role, compact = false) {
    const meta = getRoleMeta(role);
    const pill = document.createElement('span');
    pill.className = 'role-pill';
    pill.style.color = meta.color;
    pill.style.borderColor = meta.color;
    pill.style.backgroundColor = `${meta.color}20`;
    if (meta.img) {
        pill.appendChild(createIconWithFallback(meta.img, meta.icon, 'role-icon-img', role));
    } else {
        const icon = document.createElement('i');
        icon.className = `fa-solid ${meta.icon}`;
        icon.setAttribute('aria-hidden', 'true');
        pill.appendChild(icon);
    }
    const txt = document.createElement('span');
    txt.textContent = compact ? meta.short : role;
    pill.appendChild(txt);
    return pill;
}

// --- Role Quick-Filter Chips ---
function syncFilterChipsUI() {
    if (!filterChipsEl) return;
    const chips = filterChipsEl.querySelectorAll('.filter-chip');
    chips.forEach(chip => {
        const role = chip.dataset.role || '';
        const isActive = (!role && !activeRoleFilter) || (role && activeRoleFilter === role);
        chip.classList.toggle('active', Boolean(isActive));
        chip.setAttribute('aria-pressed', String(Boolean(isActive)));
    });
}

function buildFilterChips() {
    if (!filterChipsEl) return;
    filterChipsEl.innerHTML = '';
    const roles = ['All', 'Tank', 'Damage', 'Support'];

    roles.forEach(role => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'filter-chip' + (role === 'All' ? ' active' : '');
        btn.dataset.role = role === 'All' ? '' : role;
        btn.setAttribute('aria-pressed', role === 'All' ? 'true' : 'false');

        if (role !== 'All') {
            const meta = getRoleMeta(role);
            if (meta.img) {
                btn.appendChild(createIconWithFallback(meta.img, meta.icon, 'role-icon-img', role));
            } else {
                const icon = document.createElement('i');
                icon.className = `fa-solid ${meta.icon}`;
                icon.style.color = meta.color;
                icon.setAttribute('aria-hidden', 'true');
                btn.appendChild(icon);
            }
        }

        const label = document.createElement('span');
        label.textContent = role;
        btn.appendChild(label);

        btn.addEventListener('click', () => {
            if (role === 'All' || activeRoleFilter === role) {
                activeRoleFilter = null;
            } else {
                activeRoleFilter = role;
            }
            playSfx('click');
            syncFilterChipsUI();
            handleAutocomplete();
            inputEl.focus();
        });

        filterChipsEl.appendChild(btn);
    });
}

// --- Mode & Game Type Switching ---
function getPoolForType(type = gameType) {
    if (type === 'quote') return HEROES.filter(h => (Array.isArray(h.voicelines) && h.voicelines.length > 0) || Boolean(h.voiceLine));
    return HEROES;
}

function getPlayableQuoteAudio(hero) {
    if (!hero || !Array.isArray(hero.voicelines)) return '';
    const found = hero.voicelines.find(v => v && v.audio);
    return found ? found.audio : '';
}

// --- Background Music Control (via AtelierMedia, drop music/overwatchdle.mp3 to enable) ---
if (window.AtelierMedia && btnMusic && bgMusic) {
    window.AtelierMedia.initMusic({
        key: 'overwatchdle',
        button: btnMusic,
        audio: bgMusic,
        baseScale: 0.14,
        fallbackScale: 0.08,
        onPlaying: () => { if (toastEl && !gameOver) toastEl.textContent = "Guess today's mystery Overwatch hero!"; },
        onBlocked: () => { if (toastEl) toastEl.textContent = 'Click anywhere on the page to enable audio.'; },
        onError: () => { if (toastEl) toastEl.textContent = 'Add music/overwatchdle.mp3 to enable background music.'; }
    });
}

function duckBgMusic() {
    if (!bgMusic || bgMusic.paused || duckedBgMusicVolume !== null) return;
    duckedBgMusicVolume = bgMusic.volume;
    bgMusic.volume = Math.max(0.01, bgMusic.volume * 0.18);
}

function restoreBgMusic() {
    if (duckedBgMusicVolume === null) return;
    if (bgMusic) {
        try { bgMusic.volume = duckedBgMusicVolume; } catch (e) { /* ignore */ }
    }
    duckedBgMusicVolume = null;
}

function stopQuoteAudio() {
    if (quoteAudioPlayer) {
        try {
            quoteAudioPlayer.pause();
            quoteAudioPlayer.currentTime = 0;
        } catch (e) { /* ignore */ }
    }
    quoteAudioPlaying = false;
    restoreBgMusic();
    if (btnPlayQuoteAudio) btnPlayQuoteAudio.classList.remove('playing');
}

if (window.onVoVolumeChange) {
    window.onVoVolumeChange(v => { if (quoteAudioPlayer) quoteAudioPlayer.volume = v; });
}

function toggleQuoteAudio() {
    if (!TARGET_HERO) return;
    const wrongCount = getWrongCount();
    if (wrongCount < 3 && !gameOver) return;
    const audioUrl = getPlayableQuoteAudio(TARGET_HERO);
    if (!audioUrl) return;
    if (quoteAudioPlaying) {
        stopQuoteAudio();
        updateQuoteStage();
        return;
    }
    if (!quoteAudioPlayer || quoteAudioPlayer.src !== audioUrl) {
        stopQuoteAudio();
        quoteAudioPlayer = new Audio(audioUrl);
        quoteAudioPlayer.volume = window.getVoVolume ? window.getVoVolume() : 0.2;
        quoteAudioPlayer.addEventListener('ended', () => {
            quoteAudioPlaying = false;
            restoreBgMusic();
            updateQuoteStage();
        });
        quoteAudioPlayer.addEventListener('error', () => {
            quoteAudioPlaying = false;
            restoreBgMusic();
            if (toastEl) toastEl.textContent = 'Voiceline audio failed to load.';
            updateQuoteStage();
        });
    }
    duckBgMusic();
    quoteAudioPlayer.play().then(() => {
        quoteAudioPlaying = true;
        updateQuoteStage();
    }).catch(() => {
        quoteAudioPlaying = false;
        restoreBgMusic();
        if (toastEl) toastEl.textContent = 'Unable to play voiceline audio.';
        updateQuoteStage();
    });
}

function getWrongCount() {
    if (!TARGET_HERO) return 0;
    return guessesHistory.filter(name => name !== TARGET_HERO.name).length;
}

function syncGameTypeUI() {
    if (btnTypeClassic) btnTypeClassic.classList.toggle('active', gameType === 'classic');
    if (btnTypeQuote) btnTypeQuote.classList.toggle('active', gameType === 'quote');
    if (tableScrollWrapper) tableScrollWrapper.style.display = gameType === 'classic' ? '' : 'none';
    if (quoteStageEl) quoteStageEl.classList.toggle('visible', gameType === 'quote');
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
    stopQuoteAudio();
    guessesHistory = [];
    gameOver = false;
    lastGameWon = false;
    activeRoleFilter = null;
    syncFilterChipsUI();
    if (guessesContainer) guessesContainer.innerHTML = '';
    if (quoteGuessListEl) quoteGuessListEl.innerHTML = '';
    if (quoteHintsEl) quoteHintsEl.innerHTML = '';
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

function pickDailyTarget(type = gameType) {
    const pool = getPoolForType(type);
    if (!pool.length) return null;
    const now = new Date();
    const seed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
    if (type === 'quote') {
        const classicPool = getPoolForType('classic');
        const classicHero = classicPool.length ? classicPool[seed % classicPool.length] : null;
        let idx = (seed * 17 + 11) % pool.length;
        if (pool.length > 1 && classicHero && pool[idx].name === classicHero.name) {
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
        ? basePool.filter(h => h.name !== lastEndlessTarget)
        : basePool;
    TARGET_HERO = pool[Math.floor(Math.random() * pool.length)];
    lastEndlessTarget = TARGET_HERO ? TARGET_HERO.name : null;
    updateEndlessHUD();
    if (gameType === 'quote') {
        updateQuoteStage();
        toastEl.textContent = `Quote Endless Round ${endlessRound}! Who says this line?`;
    } else {
        toastEl.textContent = `Endless Round ${endlessRound}! Identify the mystery Overwatch hero!`;
    }
}

function resetToDaily() {
    resetBoard();
    TARGET_HERO = pickDailyTarget(gameType);
    restoreProgress();
    if (gameType === 'quote') {
        updateQuoteStage();
        if (!gameOver) toastEl.textContent = "Who speaks today's iconic voice line?";
    } else if (!gameOver) {
        toastEl.textContent = "Guess today's mystery Overwatch hero!";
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

// --- Quote Mode Stage ---
function renderStageGuessChip(container, hero, isCorrect) {
    if (!container || !hero) return;
    const chip = document.createElement('div');
    chip.className = 'stage-guess-chip' + (isCorrect ? ' correct' : '');

    const img = document.createElement('img');
    setHeroAvatar(img, hero);
    img.alt = hero.name;
    chip.appendChild(img);

    const name = document.createElement('span');
    name.textContent = hero.name;
    chip.appendChild(name);

    const status = document.createElement('i');
    status.className = `fa-solid ${isCorrect ? 'fa-check' : 'fa-xmark'} chip-status`;
    chip.appendChild(status);

    container.insertBefore(chip, container.firstChild);
}

function updateQuoteStage() {
    if (!quoteStageEl || !TARGET_HERO || gameType !== 'quote') return;
    const wrongCount = getWrongCount();
    const revealed = gameOver;

    if (quoteSpeakerEl) quoteSpeakerEl.textContent = revealed ? TARGET_HERO.name : 'Unknown Hero';
    if (quoteTextEl) {
        quoteTextEl.textContent = TARGET_HERO.voiceLine
            ? `"${TARGET_HERO.voiceLine}"`
            : 'No voice line available.';
    }
    if (quoteContextEl) {
        quoteContextEl.textContent = revealed ? `${TARGET_HERO.role} · ${TARGET_HERO.region}` : '';
        quoteContextEl.style.display = revealed ? '' : 'none';
    }
    if (btnPlayQuoteAudio) {
        const audioUrl = getPlayableQuoteAudio(TARGET_HERO);
        if (wrongCount < 3 && !revealed) {
            btnPlayQuoteAudio.disabled = true;
            btnPlayQuoteAudio.classList.remove('playing');
            btnPlayQuoteAudio.innerHTML = `<i class="fa-solid fa-lock"></i> Audio (${3 - wrongCount} wrong left)`;
        } else if (!audioUrl) {
            btnPlayQuoteAudio.disabled = true;
            btnPlayQuoteAudio.classList.remove('playing');
            btnPlayQuoteAudio.innerHTML = `<i class="fa-solid fa-volume-xmark"></i> No audio`;
        } else {
            btnPlayQuoteAudio.disabled = false;
            btnPlayQuoteAudio.classList.toggle('playing', quoteAudioPlaying);
            btnPlayQuoteAudio.innerHTML = quoteAudioPlaying
                ? `<i class="fa-solid fa-stop"></i> Stop Audio`
                : `<i class="fa-solid fa-volume-high"></i> Play Audio`;
        }
    }
    if (quoteMetaEl) {
        const left = Math.max(0, MAX_GUESSES - guessesHistory.length);
        quoteMetaEl.textContent = revealed
            ? (lastGameWon ? `Solved in ${guessesHistory.length}/${MAX_GUESSES}` : `Answer: ${TARGET_HERO.name}`)
            : `${left} guess${left === 1 ? '' : 'es'} left`;
    }
    if (quoteHintsEl) {
        quoteHintsEl.innerHTML = '';

        // Hint 1 (2 wrong): Role & Region
        const h1 = document.createElement('div');
        h1.className = 'clue-pill' + (wrongCount >= 2 || revealed ? ' unlocked' : '');
        h1.innerHTML = (wrongCount >= 2 || revealed)
            ? `<i class="fa-solid ${getRoleMeta(TARGET_HERO.role).icon}"></i> <strong>${escapeXml(TARGET_HERO.role)}</strong> &middot; ${escapeXml(TARGET_HERO.region)}`
            : `<i class="fa-solid fa-lock"></i> Role &amp; Region (${2 - wrongCount} wrong left)`;
        quoteHintsEl.appendChild(h1);

        // Hint 2 (4 wrong): Ultimate & Species
        const h2 = document.createElement('div');
        h2.className = 'clue-pill' + (wrongCount >= 4 || revealed ? ' unlocked' : '');
        h2.innerHTML = (wrongCount >= 4 || revealed)
            ? `<i class="fa-solid fa-bolt"></i> Ult: <strong>${escapeXml(TARGET_HERO.ultimate)}</strong> &middot; ${escapeXml(TARGET_HERO.species)}`
            : `<i class="fa-solid fa-lock"></i> Ultimate &amp; Species (${4 - wrongCount} wrong left)`;
        quoteHintsEl.appendChild(h2);

        // Hint 3 (6 wrong): Affiliation & Release Year
        const h3 = document.createElement('div');
        h3.className = 'clue-pill' + (wrongCount >= 6 || revealed ? ' unlocked' : '');
        h3.innerHTML = (wrongCount >= 6 || revealed)
            ? `<i class="fa-solid fa-flag"></i> <strong>${escapeXml(TARGET_HERO.affiliation)}</strong> &middot; ${escapeXml(TARGET_HERO.releaseYear)}`
            : `<i class="fa-solid fa-lock"></i> Affiliation &amp; Year (${6 - wrongCount} wrong left)`;
        quoteHintsEl.appendChild(h3);
    }
}

// --- Autocomplete (Accent-insensitive + Alias-aware + Role-filtered) ---
function heroMatchesQuery(hero, normQuery) {
    if (!normQuery) return { matched: true, rank: 5 };
    const normName = normalizeName(hero.name);
    if (normName === normQuery) return { matched: true, rank: 0 };
    if (normName.startsWith(normQuery)) return { matched: true, rank: 1 };

    const aliases = Array.isArray(hero.aliases) ? hero.aliases : [];
    for (let i = 0; i < aliases.length; i++) {
        const na = normalizeName(aliases[i]);
        if (na === normQuery) return { matched: true, rank: 0 };
        if (na.startsWith(normQuery)) return { matched: true, rank: 2 };
    }

    if (normName.includes(normQuery)) return { matched: true, rank: 3 };
    for (let i = 0; i < aliases.length; i++) {
        if (normalizeName(aliases[i]).includes(normQuery)) return { matched: true, rank: 4 };
    }
    if (hero.initials && normalizeName(hero.initials) === normQuery) {
        return { matched: true, rank: 4 };
    }
    return { matched: false, rank: 99 };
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

    if ((!normVal && !activeRoleFilter) || HEROES.length === 0) {
        currentMatches = [];
        suggestionsEl.style.display = 'none';
        return;
    }

    const scored = [];
    for (let i = 0; i < HEROES.length; i++) {
        const hero = HEROES[i];
        if (guessesHistory.includes(hero.name)) continue;
        if (activeRoleFilter && hero.role !== activeRoleFilter) continue;
        const m = heroMatchesQuery(hero, normVal);
        if (m.matched) scored.push({ hero, rank: m.rank });
    }

    scored.sort((a, b) => {
        if (a.rank !== b.rank) return a.rank - b.rank;
        return a.hero.name.localeCompare(b.hero.name);
    });

    currentMatches = scored.slice(0, activeRoleFilter && !normVal ? 24 : 12).map(s => s.hero);

    if (currentMatches.length > 0) {
        suggestionsEl.style.display = 'block';
        currentMatches.forEach((hero, idx) => {
            const div = document.createElement('div');
            div.className = `suggestion-item${idx === 0 ? ' active' : ''}`;
            div.setAttribute('role', 'option');
            div.dataset.index = String(idx);

            const info = document.createElement('div');
            info.className = 'suggestion-info';

            const img = document.createElement('img');
            setHeroAvatar(img, hero);
            img.alt = hero.name;
            info.appendChild(img);

            const nameSpan = document.createElement('span');
            nameSpan.textContent = hero.name;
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
                selectHero(hero.name);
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

function selectHero(name) {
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
    if (gameType !== 'classic' || !guessesHistory.length || !TARGET_HERO) {
        traitHelperEl.classList.remove('visible');
        traitHelperEl.innerHTML = '';
        return;
    }

    const keys = [
        { key: 'role', label: 'Role' },
        { key: 'weaponType', label: 'Weapon' },
        { key: 'species', label: 'Species' },
        { key: 'affiliation', label: 'Affiliation' },
        { key: 'region', label: 'Region' },
        { key: 'releaseYear', label: 'Year' }
    ];

    const confirmed = new Map();
    const eliminated = new Set();
    let minYear = null;
    let maxYear = null;

    guessesHistory.forEach(name => {
        const hero = HEROES.find(h => h.name === name);
        if (!hero) return;

        keys.forEach(({ key, label }) => {
            const st = compareAttribute(hero[key], TARGET_HERO[key]);
            if (st === 'correct') {
                confirmed.set(key, `${label}: ${hero[key]}`);
            } else if (st === 'wrong' && key !== 'releaseYear') {
                eliminated.add(String(hero[key]));
            }
        });

        const dir = getYearDirection(hero.releaseYear, TARGET_HERO.releaseYear);
        const yr = Number(hero.releaseYear);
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
    if (!hintBox || !TARGET_HERO) return;
    if (gameType !== 'classic' || guessesHistory.length === 0 || gameOver) {
        hintBox.classList.remove('visible');
        hintBox.innerHTML = '';
        return;
    }

    const n = guessesHistory.length;
    hintBox.innerHTML = '';

    // Guess 3+: Ultimate Ability
    const c1 = document.createElement('div');
    c1.className = 'clue-pill' + (n >= 3 ? ' unlocked' : '');
    if (n >= 3) {
        c1.innerHTML = `<i class="fa-solid fa-bolt"></i> Ultimate: <strong>${escapeXml(TARGET_HERO.ultimate)}</strong>`;
    } else {
        c1.innerHTML = `<i class="fa-solid fa-lock"></i> Ultimate (${3 - n} left)`;
    }
    hintBox.appendChild(c1);

    // Guess 5+: Iconic Voice Line
    const c2 = document.createElement('div');
    c2.className = 'clue-pill' + (n >= 5 ? ' unlocked' : '');
    if (n >= 5) {
        c2.innerHTML = `<i class="fa-solid fa-quote-left"></i> <strong>&ldquo;${escapeXml(TARGET_HERO.voiceLine)}&rdquo;</strong>`;
    } else {
        c2.innerHTML = `<i class="fa-solid fa-lock"></i> Voice Line (${5 - n} left)`;
    }
    hintBox.appendChild(c2);

    // Guess 7+: Lore/Kit Clue + Silhouette Badge
    const c3 = document.createElement('div');
    c3.className = 'clue-pill' + (n >= 7 ? ' unlocked' : '');
    if (n >= 7) {
        const badge = document.createElement('span');
        badge.className = 'clue-silhouette-badge';
        badge.title = 'Hero Initials Silhouette';
        badge.textContent = (TARGET_HERO.initials || TARGET_HERO.name.slice(0, 2)).toUpperCase();
        c3.appendChild(badge);

        const textSpan = document.createElement('span');
        textSpan.textContent = TARGET_HERO.clue || '';
        c3.appendChild(textSpan);
    } else {
        c3.innerHTML = `<i class="fa-solid fa-lock"></i> Lore Clue &amp; Badge (${7 - n} left)`;
    }
    hintBox.appendChild(c3);

    hintBox.classList.add('visible');
}

// --- Comparison Row Renderer ---
const ATTR_ICONS = {
    role: 'fa-shield-halved',
    weaponType: 'fa-crosshairs',
    species: 'fa-dna',
    affiliation: 'fa-flag',
    region: 'fa-earth-americas',
    releaseYear: 'fa-calendar'
};

const ATTR_STATUS_ICONS = {
    correct: 'fa-check',
    partial: 'fa-circle-half-stroke',
    wrong: 'fa-xmark'
};

function renderRowUI(hero, shouldAnimate = false) {
    const animate = shouldAnimate && isMotionOn();
    const row = document.createElement('div');
    row.className = 'guess-row';

    // 1. Hero Card (uses character-card class for atelier-shared.css & atelier-dle-mp.js)
    const heroCard = document.createElement('div');
    heroCard.className = 'attribute-box character-card';
    if (animate) heroCard.classList.add('animate-flip');

    const avatar = document.createElement('img');
    setHeroAvatar(avatar, hero);
    avatar.className = 'character-avatar';
    avatar.alt = hero.name;
    heroCard.appendChild(avatar);

    const nameSpan = document.createElement('span');
    nameSpan.textContent = hero.name;
    heroCard.appendChild(nameSpan);
    row.appendChild(heroCard);

    // 2-7. 6 Attribute Columns
    const fields = [
        { key: 'role', val: hero.role, label: 'Role' },
        { key: 'weaponType', val: hero.weaponType, label: 'Weapon' },
        { key: 'species', val: hero.species, label: 'Species' },
        { key: 'affiliation', val: hero.affiliation, label: 'Affiliation' },
        { key: 'region', val: hero.region, label: 'Region' },
        { key: 'releaseYear', val: hero.releaseYear, label: 'Year' }
    ];

    fields.forEach((f, idx) => {
        const status = f.key === 'releaseYear'
            ? (Number(f.val) === Number(TARGET_HERO.releaseYear) ? 'correct' : 'wrong')
            : compareAttribute(f.val, TARGET_HERO[f.key]);

        const box = document.createElement('div');
        box.className = `attribute-box ${status}`;
        box.setAttribute('data-label', f.label);
        if (animate) {
            box.classList.add('animate-flip');
            box.style.animationDelay = `${(idx + 1) * 0.09}s`;
        }

        if (f.key === 'role') {
            const meta = getRoleMeta(f.val);
            box.appendChild(createIconWithFallback(meta.img, meta.icon, 'attr-icon-img', f.val));
        } else if (f.key === 'affiliation') {
            const affs = String(f.val || '').split(',').map(s => s.trim()).filter(Boolean);
            const iconRow = document.createElement('div');
            iconRow.className = 'attr-icon-row';
            affs.forEach(a => {
                const entry = AFFILIATION_ICONS[a] || { icon: 'fa-flag' };
                iconRow.appendChild(createIconWithFallback(entry.img, entry.icon, 'attr-icon-img', a));
            });
            box.appendChild(iconRow);
        } else if (f.key === 'weaponType') {
            const weapons = String(f.val || '').split(',').map(s => s.trim()).filter(Boolean);
            const iconRow = document.createElement('div');
            iconRow.className = 'attr-icon-row';
            weapons.forEach(w => {
                const icon = document.createElement('i');
                icon.className = `fa-solid ${WEAPON_ICONS[w] || 'fa-crosshairs'} attr-icon`;
                icon.title = w;
                icon.setAttribute('aria-hidden', 'true');
                iconRow.appendChild(icon);
            });
            box.appendChild(iconRow);
        } else {
            const icon = document.createElement('i');
            let iconClass = ATTR_ICONS[f.key] || 'fa-star';
            if (f.key === 'species') iconClass = SPECIES_ICONS[f.val] || 'fa-dna';
            else if (f.key === 'region') iconClass = REGION_ICONS[f.val] || 'fa-earth-americas';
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
            const dir = getYearDirection(f.val, TARGET_HERO.releaseYear);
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
function findHeroFromInput(raw) {
    const normVal = normalizeName(raw);
    if (!normVal) return null;

    // 1. Exact normalized match on name or alias
    let found = HEROES.find(h =>
        normalizeName(h.name) === normVal ||
        (Array.isArray(h.aliases) && h.aliases.some(a => normalizeName(a) === normVal))
    );
    if (found) return found;

    // 2. Prefix match on name or alias
    found = HEROES.find(h =>
        normalizeName(h.name).startsWith(normVal) ||
        (Array.isArray(h.aliases) && h.aliases.some(a => normalizeName(a).startsWith(normVal)))
    );
    if (found) return found;

    // 3. Substring match on name or alias
    found = HEROES.find(h =>
        normalizeName(h.name).includes(normVal) ||
        (Array.isArray(h.aliases) && h.aliases.some(a => normalizeName(a).includes(normVal)))
    );
    if (found) return found;

    // 4. Fallback to highlighted autocomplete match
    if (currentMatches.length > 0) {
        const idx = suggestionActiveIndex >= 0 ? suggestionActiveIndex : 0;
        return currentMatches[idx] || null;
    }
    return null;
}

function submitGuess() {
    if (gameOver || !TARGET_HERO) return;

    const val = inputEl.value.trim();
    if (!val) {
        toastEl.textContent = 'Please enter a hero name.';
        triggerShake();
        return;
    }

    const guessedHero = findHeroFromInput(val);
    if (!guessedHero) {
        toastEl.textContent = 'Hero not found!';
        triggerShake();
        return;
    }

    if (guessesHistory.includes(guessedHero.name)) {
        toastEl.textContent = 'Already guessed!';
        triggerShake();
        return;
    }

    guessesHistory.push(guessedHero.name);
    const isCorrect = guessedHero.name === TARGET_HERO.name;

    if (gameType === 'quote') {
        renderStageGuessChip(quoteGuessListEl, guessedHero, isCorrect);
    } else {
        renderRowUI(guessedHero, true);
    }

    inputEl.value = '';
    suggestionsEl.style.display = 'none';
    currentMatches = [];
    suggestionActiveIndex = -1;

    if (isCorrect) {
        gameOver = true;
        lastGameWon = true;
        playSfx('win');
        toastEl.textContent = `Play of the Game! You identified ${TARGET_HERO.name}!`;
        inputEl.disabled = true;
        btnGuess.disabled = true;

        if (gameMode === 'daily') {
            if (gameType === 'classic') recordGameResult(true, guessesHistory.length);
            saveProgress(true);
        } else {
            recordEndlessResult(true);
        }

        if (gameType === 'quote') updateQuoteStage();
        else { checkHintState(); updateTraitHelper(); }

        if (!isMpActive()) triggerVictoryModal(TARGET_HERO);
    } else if (guessesHistory.length >= MAX_GUESSES) {
        gameOver = true;
        lastGameWon = false;
        playSfx('fail');
        toastEl.textContent = `Defeat! The mystery hero was ${TARGET_HERO.name}.`;
        inputEl.disabled = true;
        btnGuess.disabled = true;

        if (gameMode === 'daily') {
            if (gameType === 'classic') recordGameResult(false, 0);
            saveProgress(false);
        } else {
            recordEndlessResult(false);
        }

        if (gameType === 'quote') updateQuoteStage();
        else { checkHintState(); updateTraitHelper(); }

        if (!isMpActive()) triggerGameOverModal(TARGET_HERO);
    } else {
        playSfx('pop');
        const left = MAX_GUESSES - guessesHistory.length;
        toastEl.textContent = `${left} guess${left === 1 ? '' : 'es'} left`;

        if (gameType === 'quote') updateQuoteStage();
        else { checkHintState(); updateTraitHelper(); }

        if (gameMode === 'daily') saveProgress(false);
    }
}

// --- Modals Population ---
function renderOtherModeSuggestions(container, modal) {
    if (!container) return;
    const modes = [
        { type: 'classic', label: 'Try Traits', icon: 'fa-table-cells' },
        { type: 'quote', label: 'Try Quote', icon: 'fa-quote-left' }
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

function populateHeroStats(hero, els) {
    if (els.avatar) setHeroAvatar(els.avatar, hero);
    if (els.name) els.name.textContent = hero.name || 'Hero';
    if (els.role) {
        els.role.innerHTML = '';
        els.role.appendChild(createRoleBadge(hero.role));
    }
    if (els.weapon) els.weapon.textContent = hero.weaponType || 'Unknown';
    if (els.species) els.species.textContent = hero.species || 'Unknown';
    if (els.affiliation) els.affiliation.textContent = hero.affiliation || 'Unknown';
    if (els.region) els.region.textContent = hero.region || 'Unknown';
    if (els.year) els.year.textContent = String(hero.releaseYear || 'Unknown');
    if (els.ultimate) els.ultimate.textContent = hero.ultimate || 'Unknown';
}

function triggerVictoryModal(hero) {
    if (!hero) return;
    populateHeroStats(hero, {
        avatar: winAvatar,
        name: winName,
        role: winRole,
        weapon: winWeapon,
        species: winSpecies,
        affiliation: winAffiliation,
        region: winRegion,
        year: winYear,
        ultimate: winUltimate
    });

    renderEmojiGridPreview(winEmojiGrid);
    renderOtherModeSuggestions(winOtherModesEl, victoryModal);

    const stats = getStats();
    renderGuessDistribution(guessDistributionEl, stats, gameMode === 'daily' && gameType === 'classic' ? guessesHistory.length : null);

    showModal(victoryModal);
    syncFooterNextButton();
    runConfetti();
}

function triggerGameOverModal(hero) {
    if (!hero) return;
    populateHeroStats(hero, {
        avatar: loseAvatar,
        name: loseName,
        role: loseRole,
        weapon: loseWeapon,
        species: loseSpecies,
        affiliation: loseAffiliation,
        region: loseRegion,
        year: loseYear,
        ultimate: loseUltimate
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

    guessesHistory.forEach(heroName => {
        const hero = HEROES.find(h => h.name === heroName);
        if (!hero) return;
        if (gameType === 'quote') {
            renderStageGuessChip(quoteGuessListEl, hero, hero.name === TARGET_HERO.name);
        } else {
            renderRowUI(hero, false);
        }
    });

    if (gameType === 'quote') {
        updateQuoteStage();
    } else {
        checkHintState();
        updateTraitHelper();
    }
    syncFooterNextButton();

    if (gameOver) {
        inputEl.disabled = true;
        btnGuess.disabled = true;
        if (saved.passed) {
            toastEl.textContent = gameType === 'quote'
                ? 'Daily Quote Overwatch-dle Solved!'
                : 'Daily Overwatch-dle Solved!';
        } else {
            toastEl.textContent = `Mystery Hero was: ${TARGET_HERO.name}`;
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
if (btnTypeQuote) btnTypeQuote.addEventListener('click', () => setGameType('quote'));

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
        selectHero(currentMatches[idx].name);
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
            selectHero(currentMatches[suggestionActiveIndex].name);
        } else {
            submitGuess();
        }
    }
});

btnGuess.addEventListener('click', submitGuess);
if (btnPlayQuoteAudio) btnPlayQuoteAudio.addEventListener('click', toggleQuoteAudio);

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

// --- Initialize Game from JSON (data/overwatch_heroes.json) with JS fallback ---
const HEROES_URL = '../data/overwatch_heroes.json';

function extractHeroesList(payload) {
    if (!payload) return [];
    if (Array.isArray(payload)) return payload;
    if (typeof payload === 'object') {
        if (payload.roleMeta && typeof payload.roleMeta === 'object') {
            window.OVERWATCH_ROLE_META = payload.roleMeta;
        }
        if (Array.isArray(payload.heroes)) return payload.heroes;
        return Object.values(payload).filter(h => h && typeof h === 'object' && h.name);
    }
    return [];
}

async function loadHeroesDataset() {
    try {
        const res = await fetch(HEROES_URL);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const payload = await res.json();
        const list = extractHeroesList(payload);
        if (list.length) return list;
    } catch (_) {
        // Fallback to preloaded script (e.g. file:// protocol)
    }
    return extractHeroesList(window.OVERWATCH_HEROES);
}

async function initGame() {
    const raw = await loadHeroesDataset();
    if (!raw.length) {
        toastEl.textContent = 'Error loading Overwatch hero roster.';
        inputEl.disabled = true;
        btnGuess.disabled = true;
        return;
    }

    HEROES = raw
        .map(h => {
            const voicelines = Array.isArray(h.voicelines) ? h.voicelines : [];
            const firstQuote = voicelines.find(v => v && v.text) || voicelines[0] || null;
            return {
                id: h.id || normalizeName(h.name),
                name: h.name || 'Unknown',
                aliases: Array.isArray(h.aliases) ? h.aliases : [],
                initials: h.initials || (h.name || 'OW').slice(0, 2).toUpperCase(),
                color: h.color || '#f99e1a',
                role: h.role || 'Damage',
                weaponType: h.weaponType || 'Unknown',
                species: h.species || 'Unknown',
                affiliation: h.affiliation || 'Independent',
                region: h.region || 'Unknown',
                releaseYear: Number(h.releaseYear) || 2016,
                ultimate: h.ultimate || 'Unknown',
                image: h.image || '',
                voicelines,
                voiceLine: h.voiceLine || (firstQuote ? firstQuote.text : ''),
                clue: h.clue || ''
            };
        })
        .sort((a, b) => a.name.localeCompare(b.name));

    buildFilterChips();
    syncGameTypeUI();
    TARGET_HERO = pickDailyTarget('classic');
    inputEl.placeholder = 'Enter Overwatch hero name...';
    toastEl.textContent = "Guess today's mystery Overwatch hero!";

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
        id: 'overwatchdle',
        name: 'Overwatch-dle',
        href: 'wordGames/overwatchdle.html',
        inputEl,
        btnGuess,
        guessesContainer,
        toastEl,
        victoryModal,
        gameoverModal,
        getPool: () => HEROES,
        getTarget: () => TARGET_HERO,
        getHistory: () => guessesHistory,
        getMaxGuesses: () => MAX_GUESSES,
        freeCoopActive: () => mpFreeCoop,
        extraModes: [
            { id: 'quote_coop', label: '2–4P Quote Co-op', desc: 'Guess together who spoke an iconic Overwatch voice line' }
        ],
        onCustomStart(ctx) {
            mpFreeCoop = true;
            const pool = getPoolForType('quote');
            if (!pool.length) return;
            enterEndlessNoSideEffect('quote');
            TARGET_HERO = ctx.rng.pick(pool);
            updateQuoteStage();
            if (window.CGMP && typeof CGMP.setHud === 'function') {
                CGMP.setHud({
                    localLabel: 'Team Guesses',
                    localValue: `0/${MAX_GUESSES}`,
                    peerLabel: 'Mode',
                    peerValue: 'Quote Co-op',
                    status: 'Free-for-all — anyone can guess!',
                    turn: 'local'
                });
            }
            if (toastEl) toastEl.textContent = 'Quote Co-op! Anyone can guess!';
        },
        onCustomExit() {
            mpFreeCoop = false;
        },
        onModeSwitch(type, seed) {
            const nextType = type === 'quote' ? 'quote' : 'classic';
            const s = Math.abs(Number(seed) || 0);
            mpFreeCoop = nextType !== 'classic';
            enterEndlessNoSideEffect(nextType);
            const pool = getPoolForType(nextType);
            TARGET_HERO = pool[s % pool.length] || HEROES[0];
            if (nextType === 'quote') {
                updateQuoteStage();
                if (toastEl) toastEl.textContent = 'Host switched to Quote mode!';
            } else {
                if (toastEl) toastEl.textContent = 'Host switched to Traits mode!';
            }
        },
        startOnlineRound(picked) {
            mpFreeCoop = false;
            enterEndlessNoSideEffect('classic');
            TARGET_HERO = picked;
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
