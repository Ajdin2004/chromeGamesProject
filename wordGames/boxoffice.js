// ============================================================
//  IMDb Showdown
//  Guess which movie has the higher IMDb rating (or guess the rating!)
// ============================================================

const DATA_URL = '../data/moviedle_data.json';
const ROUNDS_PER_GAME = 10;
const STORAGE_KEY = 'imdb_rumble_stats';
const HUB_BEST_STREAK_KEY = 'boxoffice_best_streak';

// ---------------- Sound & Motion Integration ----------------
function isMotionOn() {
    return !window.CG || window.CG.getTheme().motion === 'on';
}

function isAudioMuted() {
    return !!(window.CG && typeof window.CG.isMuted === 'function' && window.CG.isMuted());
}

const Sound = {
    play(type) {
        if (isAudioMuted()) return;
        if (window.CG && typeof window.CG.sfx === 'function') {
            window.CG.sfx(type);
        }
    },
    correct() { this.play('correct'); },
    wrong() { this.play('wrong'); },
    click() { this.play('click'); },
    win() { this.play('win'); }
};

function syncHubBestStreak(bestVal) {
    if (typeof isMpActive === 'function' && isMpActive()) return;
    try {
        localStorage.setItem(HUB_BEST_STREAK_KEY, String(Math.max(0, Number(bestVal) || 0)));
    } catch (e) { /* ignore */ }
}

// ---------------- State ----------------
let MOVIES = [];
let currentPair = null;
let round = 1;
let score = 0;
let points = 0;
let streak = 0;
let bestStreak = 0;
let totalCorrect = 0;
let totalWrong = 0;
let answeredThisRound = false;
let gameActive = true;
let lifelineUsed = false;
let currentBatch = [];
let currentMode = 'duel'; // 'duel' | 'guess' | 'daily'
let currentDifficulty = 'normal';
let currentCategory = 'rating'; // 'rating' | 'older' | 'newer' | 'lowest'
let lastSpotlightKey = '';
let spotlightToken = 0;
let spotlightCleanup = null;
let isBossRound = false;
let roundHistory = []; // 'win' | 'loss'
let runXpGained = 0;
let dailyDate = '';
let revealToken = 0;
let isRevealing = false;

const BO_RANKS = [
    { name: 'Extra', minXp: 0, icon: 'fa-clapperboard' },
    { name: 'Film Buff', minXp: 250, icon: 'fa-ticket' },
    { name: 'Critic', minXp: 700, icon: 'fa-star' },
    { name: 'Director', minXp: 1400, icon: 'fa-video' },
    { name: 'Legend', minXp: 2500, icon: 'fa-crown' }
];

const BO_CATEGORIES = {
    rating: { id: 'rating', label: 'Which Movie Has a Higher IMDb Rating?', icon: 'fa-star', css: 'cat-rating' },
    older: { id: 'older', label: 'Which Movie Was Released Earlier (Older)?', icon: 'fa-hourglass-start', css: 'cat-older' },
    newer: { id: 'newer', label: 'Which Movie Was Released More Recently?', icon: 'fa-rocket', css: 'cat-newer' },
    lowest: { id: 'lowest', label: 'Which Movie Has a Lower IMDb Rating?', icon: 'fa-triangle-exclamation', css: 'cat-lowest' }
};

function getRankInfo(xp) {
    let idx = 0;
    for (let i = 0; i < BO_RANKS.length; i++) {
        if (xp >= BO_RANKS[i].minXp) idx = i;
    }
    const current = BO_RANKS[idx];
    const next = BO_RANKS[idx + 1] || null;
    const progress = next
        ? Math.min(100, Math.round(((xp - current.minXp) / (next.minXp - current.minXp)) * 100))
        : 100;
    return { index: idx, name: current.name, icon: current.icon, current, next, progress, xp };
}

function parseYear(movie) {
    const y = parseInt(movie && movie.releaseVersion, 10);
    return Number.isFinite(y) && y >= 1900 ? y : 2000;
}

function pickCategoryForRound(roundNumber) {
    if (mpState.active || currentMode === 'daily') return 'rating';
    const pattern = ['rating', 'older', 'rating', 'newer', 'lowest', 'rating', 'older', 'newer', 'rating', 'rating'];
    return pattern[(roundNumber - 1) % pattern.length];
}

function getMetricValue(movie, category) {
    if (category === 'older' || category === 'newer') return parseYear(movie);
    return movie.rating;
}

function isMetricWinner(aVal, bVal, category) {
    if (category === 'older' || category === 'lowest') return aVal <= bVal;
    return aVal >= bVal;
}

function formatMetricValue(val, category) {
    if (category === 'older' || category === 'newer') return String(Math.round(val));
    return formatRating(val);
}

function formatMetricDelta(aVal, bVal, category) {
    const diff = Math.abs(aVal - bVal);
    if (category === 'older' || category === 'newer') return `${diff} yr${diff === 1 ? '' : 's'}`;
    return `${diff.toFixed(1)}★`;
}

function isRazorThin(aVal, bVal, category) {
    if (aVal === bVal) return true;
    if (category === 'older' || category === 'newer') return Math.abs(aVal - bVal) <= 2;
    return Math.abs(aVal - bVal) <= 0.35;
}

// ---------------- Multiplayer State (CGMP 2-4P) ----------------
const mpState = {
    active: false,
    ctx: null,
    mode: 'versus',
    localId: 'host',
    players: [],
    coopTarget: 14,
    matchEnded: false,
    endTimer: null
};

function isMpActive() {
    return mpState.active || Boolean(window.CGMP && typeof CGMP.isActive === 'function' && CGMP.isActive());
}

function mpGetLocalId(ctx) {
    if (ctx && ctx.localId) return ctx.localId;
    return (ctx && ctx.isHost) ? 'host' : 'guest';
}

function mpGetPlayers(ctx) {
    if (ctx && Array.isArray(ctx.players) && ctx.players.length) {
        return ctx.players.map((p, idx) => ({
            id: p.id || (idx === 0 ? 'host' : `peer-${idx}`),
            name: p.name || `Player ${idx + 1}`,
            icon: p.icon || 'fa-gamepad'
        }));
    }
    const localId = mpGetLocalId(ctx);
    const peerId = localId === 'host' ? 'guest' : 'host';
    const list = [{
        id: localId,
        name: (ctx && ctx.localPlayer && ctx.localPlayer.name) || 'You',
        icon: (ctx && ctx.localPlayer && ctx.localPlayer.icon) || 'fa-gamepad'
    }];
    if (ctx && ctx.peerPlayer) {
        list.push({
            id: peerId,
            name: ctx.peerPlayer.name || 'Friend',
            icon: ctx.peerPlayer.icon || 'fa-gamepad'
        });
    }
    if (ctx && !ctx.isHost && list.length === 2) list.reverse();
    return list;
}

function mpGetActivePlayers() {
    return mpState.players.filter(p => p.active);
}

function mpFindPlayer(id) {
    return mpState.players.find(p => p.id === id) || null;
}

function mpUpdateStandings(statusOverride) {
    if (!mpState.active || !window.CGMP || !CGMP.isActive()) return;
    const sorted = mpState.players.slice().sort((a, b) => {
        if (a.active !== b.active) return a.active ? -1 : 1;
        if (b.score !== a.score) return b.score - a.score;
        return b.points - a.points;
    });
    const rows = sorted.map(p => ({
        id: p.id,
        name: p.name,
        value: mpState.mode === 'coop'
            ? `${p.score}/${ROUNDS_PER_GAME}${p.done ? ' ✓' : ''}`
            : `${p.score}/${ROUNDS_PER_GAME} · ${p.points}pt${p.done ? ' ✓' : ''}`,
        active: p.active && !p.done,
        dead: !p.active
    }));
    const me = mpFindPlayer(mpState.localId);
    const teamScore = mpState.players.reduce((s, p) => s + p.score, 0);
    const status = statusOverride || (
        mpState.mode === 'coop'
            ? `Team ${teamScore}/${mpState.coopTarget} goal (${mpState.players.length * ROUNDS_PER_GAME} max)`
            : (me && me.done ? 'Waiting for others to finish…' : `Round ${Math.min(round, ROUNDS_PER_GAME)}/${ROUNDS_PER_GAME}`)
    );
    if (typeof CGMP.setStandings === 'function') {
        CGMP.setStandings(rows, status);
    } else if (typeof CGMP.setHud === 'function') {
        const meRow = rows.find(r => r.id === mpState.localId) || rows[0];
        const peerRow = rows.find(r => r.id !== mpState.localId) || rows[1];
        CGMP.setHud({
            localLabel: meRow ? meRow.name : 'You',
            localValue: meRow ? meRow.value : '0',
            peerLabel: peerRow ? peerRow.name : 'Peer',
            peerValue: peerRow ? peerRow.value : '0',
            status
        });
    }
}

function playRevealTick(progress) {
    if (isAudioMuted()) return;
    if (window.CG && typeof window.CG.sfx === 'function') {
        window.CG.sfx('tick', { progress });
    }
}

// Guess-the-rating state
let guessMovie = null;
let queuedGuessMovie = null;
let guessAttempts = 0;
const MAX_GUESS_ATTEMPTS = 5;

// Poster fallback cache & preloading
const posterCache = new Map();
const posterInflight = new Map();
const preloadedPosterUrls = new Set();

function getMoviePosterKey(movie) {
    return `${movie.title}::${movie.releaseVersion || ''}`;
}

function extractFirstWikiThumbnail(data) {
    const pages = data && data.query && data.query.pages ? Object.values(data.query.pages) : [];
    pages.sort((a, b) => (a.index ?? 999) - (b.index ?? 999));
    for (const page of pages) {
        if (page && page.thumbnail && page.thumbnail.source) {
            return page.thumbnail.source;
        }
    }
    return null;
}

function preloadPosterUrl(url) {
    if (!url || preloadedPosterUrls.has(url)) return;
    preloadedPosterUrls.add(url);
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.src = url;
}

async function resolveMoviePoster(movie) {
    if (!movie || !movie.title) return null;
    const key = getMoviePosterKey(movie);
    if (posterCache.has(key)) return posterCache.get(key);
    if (posterInflight.has(key)) return posterInflight.get(key);

    const task = (async () => {
        let posterUrl = null;

        // Tier A: /api/movie-poster proxy (iTunes Movie Search API)
        try {
            const yearParam = movie.releaseVersion ? `&year=${encodeURIComponent(movie.releaseVersion)}` : '';
            const res = await fetch(`/api/movie-poster?title=${encodeURIComponent(movie.title)}${yearParam}`);
            if (res.ok) {
                const data = await res.json();
                if (data && data.posterUrl) {
                    posterUrl = data.posterUrl;
                }
            }
        } catch (err) { /* fall through to Tier B */ }

        // Tier B: Wikipedia film poster search
        if (!posterUrl) {
            try {
                const query = `${movie.title} ${movie.releaseVersion || ''} film`.trim();
                const wikiRes = await fetch(
                    `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrlimit=3&prop=pageimages&pilicense=any&format=json&pithumbsize=600&origin=*`
                );
                if (wikiRes.ok) {
                    posterUrl = extractFirstWikiThumbnail(await wikiRes.json());
                }
            } catch (err) { /* ignore */ }
        }

        posterCache.set(key, posterUrl);
        if (posterUrl) preloadPosterUrl(posterUrl);
        return posterUrl;
    })();

    posterInflight.set(key, task);
    try {
        return await task;
    } finally {
        posterInflight.delete(key);
    }
}

function preloadMoviePoster(movie) {
    if (!movie) return;
    const key = getMoviePosterKey(movie);
    if (posterCache.has(key)) {
        const cached = posterCache.get(key);
        if (cached) preloadPosterUrl(cached);
        return;
    }
    if (movie.poster) {
        const probe = new Image();
        probe.referrerPolicy = 'no-referrer';
        probe.onerror = () => { resolveMoviePoster(movie); };
        probe.src = movie.poster;
        return;
    }
    resolveMoviePoster(movie);
}

function makePosterImage(src, title, extraClass = '') {
    const poster = document.createElement('img');
    poster.className = extraClass ? `poster ${extraClass}` : 'poster';
    poster.referrerPolicy = 'no-referrer';
    poster.alt = title;
    poster.src = src;
    return poster;
}

function attachMoviePoster(container, movie, extraClass = '') {
    const key = getMoviePosterKey(movie);
    const cached = posterCache.has(key) ? posterCache.get(key) : undefined;
    const initialSrc = (typeof cached === 'string' && cached) ? cached : movie.poster;

    if (initialSrc) {
        const poster = makePosterImage(initialSrc, movie.title, extraClass);
        poster.onerror = async () => {
            if (initialSrc === movie.poster) {
                const fallbackUrl = await resolveMoviePoster(movie);
                if (fallbackUrl && fallbackUrl !== movie.poster && container.contains(poster)) {
                    const retryPoster = makePosterImage(fallbackUrl, movie.title, extraClass);
                    retryPoster.onerror = () => {
                        if (container.contains(retryPoster)) {
                            retryPoster.replaceWith(createStyledFallbackCard(movie.title, movie.releaseVersion));
                        }
                    };
                    poster.replaceWith(retryPoster);
                    return;
                }
            }
            if (container.contains(poster)) {
                poster.replaceWith(createStyledFallbackCard(movie.title, movie.releaseVersion));
            }
        };
        container.appendChild(poster);
        return;
    }

    const fallback = createStyledFallbackCard(movie.title, movie.releaseVersion);
    container.appendChild(fallback);

    if (cached === null) return;

    resolveMoviePoster(movie).then(fallbackUrl => {
        if (fallbackUrl && container.contains(fallback)) {
            const poster = makePosterImage(fallbackUrl, movie.title, extraClass);
            poster.onerror = () => {
                if (container.contains(poster)) {
                    poster.replaceWith(createStyledFallbackCard(movie.title, movie.releaseVersion));
                }
            };
            fallback.replaceWith(poster);
        }
    });
}

// ---------------- DOM Elements ----------------
const vsContainer = document.getElementById('vs-container');
const resultBox = document.getElementById('result-box');
const resultTitle = document.getElementById('result-title');
const resultDetail = document.getElementById('result-detail');
const btnNext = document.getElementById('btn-next');
const toastEl = document.getElementById('toast');
const scoreVal = document.getElementById('score-val');
const pointsVal = document.getElementById('points-val');
const streakVal = document.getElementById('streak-val');
const multVal = document.getElementById('mult-val');
const roundVal = document.getElementById('round-val');
const challengeChip = document.getElementById('challenge-chip');
const rankChip = document.getElementById('rank-chip');
const progressTrack = document.getElementById('progress-track');
const modeBtns = document.querySelectorAll('.mode-btn');
const difficultyBtns = document.querySelectorAll('.difficulty-btn');
const difficultySelector = document.getElementById('difficulty-selector');
const btnLifeline = document.getElementById('btn-lifeline');
const statsBtn = document.getElementById('stats-btn');
const statsModal = document.getElementById('stats-modal');
const closeStatsBtn = document.getElementById('close-stats-btn');
const resetStatsBtn = document.getElementById('reset-stats-btn');
const helpBtn = document.getElementById('help-btn');
const helpModal = document.getElementById('help-modal');
const helpClose = document.getElementById('help-close');
const guessInput = document.getElementById('guess-input');
const guessSubmit = document.getElementById('guess-submit');
const guessFeedback = document.getElementById('guess-feedback');
const guessHistory = document.getElementById('guess-history');
const guessClueBanner = document.getElementById('guess-clue-banner');

// ---------------- Utilities ----------------
function shuffleArray(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

function parseRating(movie) {
    const r = parseFloat(movie.imdbRating);
    return isNaN(r) ? null : r;
}

function formatRating(r) {
    if (r === null || r === undefined || isNaN(r)) return 'N/A';
    return r.toFixed(1);
}

function starsHTML(rating) {
    if (rating === null || rating === undefined || isNaN(rating)) {
        return '<span class="stars stars-empty">No rating</span>';
    }
    const full = Math.round(rating / 2);
    let html = '<span class="stars">';
    for (let i = 1; i <= 5; i++) {
        html += `<i class="fa-star ${i <= full ? 'fas' : 'far'}"></i>`;
    }
    html += `</span>`;
    return html;
}

function escapeHtml(str) {
    return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function getTodayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getYesterdayStr() {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function hashString(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = ((hash << 5) - hash) + str.charCodeAt(i);
        hash |= 0;
    }
    return Math.abs(hash);
}

function getMultiplier(currStreak) {
    if (currStreak >= 6) return 3;
    if (currStreak >= 4) return 2;
    if (currStreak >= 2) return 1.5;
    return 1;
}

function renderProgressTrack() {
    if (!progressTrack) return;
    let html = '';
    for (let r = 1; r <= ROUNDS_PER_GAME; r++) {
        const state = roundHistory[r - 1] || '';
        const cls = ['progress-pip'];
        if (r === ROUNDS_PER_GAME) cls.push('boss');
        if (state === 'win') cls.push('win');
        else if (state === 'loss') cls.push('loss');
        else if (r === round && gameActive) cls.push('current');
        html += `<span class="${cls.join(' ')}" title="Round ${r}${r === ROUNDS_PER_GAME ? ' (Boss 2×)' : ''}"></span>`;
    }
    progressTrack.innerHTML = html;
}

function updateChallengeChip() {
    if (!challengeChip) return;
    const cat = BO_CATEGORIES[currentCategory] || BO_CATEGORIES.rating;
    challengeChip.className = `challenge-chip ${cat.css}${isBossRound ? ' cat-boss' : ''}`;
    if (isBossRound) {
        challengeChip.innerHTML = `<i class="fa-solid fa-crown"></i> Boss Round · ${cat.label} (2× XP)`;
    } else {
        challengeChip.innerHTML = `<i class="fa-solid ${cat.icon}"></i> ${cat.label}`;
    }
    if (isMotionOn()) {
        challengeChip.classList.remove('swap-in');
        void challengeChip.offsetWidth;
        challengeChip.classList.add('swap-in');
    }
}

function clearCategorySpotlight() {
    spotlightToken++;
    if (typeof spotlightCleanup === 'function') {
        spotlightCleanup();
        spotlightCleanup = null;
    }
    if (challengeChip) challengeChip.classList.remove('spotlight-hidden');
}

function playCategorySpotlight() {
    if (!challengeChip || !isMotionOn()) return;
    clearCategorySpotlight();

    const myToken = spotlightToken;
    const targetRect = challengeChip.getBoundingClientRect();
    if (targetRect.width === 0 || targetRect.height === 0) return;

    const backdrop = document.createElement('div');
    backdrop.className = 'category-spotlight-backdrop';

    const ghost = document.createElement('div');
    ghost.className = `${challengeChip.className.replace('swap-in', '').replace('spotlight-hidden', '').trim()} category-spotlight-ghost`;
    ghost.innerHTML = challengeChip.innerHTML;

    document.body.appendChild(backdrop);
    document.body.appendChild(ghost);
    challengeChip.classList.add('spotlight-hidden');

    const timers = [];
    const cleanup = () => {
        timers.forEach(id => clearTimeout(id));
        backdrop.remove();
        ghost.remove();
        if (challengeChip) challengeChip.classList.remove('spotlight-hidden');
    };
    spotlightCleanup = cleanup;

    requestAnimationFrame(() => {
        if (myToken !== spotlightToken) return;
        backdrop.classList.add('active');
        ghost.classList.add('in');
    });

    const flyTimer = setTimeout(() => {
        if (myToken !== spotlightToken) return;
        const rect = challengeChip.getBoundingClientRect();
        const targetCenterX = rect.left + rect.width / 2;
        const targetCenterY = rect.top + rect.height / 2;
        const dx = targetCenterX - window.innerWidth / 2;
        const dy = targetCenterY - window.innerHeight / 2;

        ghost.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1)`;
        ghost.classList.add('settled');
        backdrop.classList.remove('active');
    }, 680);
    timers.push(flyTimer);

    const endTimer = setTimeout(() => {
        if (myToken !== spotlightToken) return;
        cleanup();
        spotlightCleanup = null;
        if (challengeChip && isMotionOn()) {
            challengeChip.classList.remove('swap-in');
            void challengeChip.offsetWidth;
            challengeChip.classList.add('swap-in');
        }
    }, 1360);
    timers.push(endTimer);
}

function updateRankChip() {
    if (!rankChip) return;
    const info = getRankInfo(getStats().xp || 0);
    rankChip.innerHTML = `<i class="fa-solid ${info.icon}"></i> <span>${info.name}</span> · ${info.xp} XP`;
}

function spawnCardSparks(cardEl) {
    if (!isMotionOn() || !cardEl) return;
    const rect = cardEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const colors = ['#22c55e', '#f5c518', '#38bdf8', '#fde047'];
    for (let i = 0; i < 16; i++) {
        const spark = document.createElement('div');
        spark.className = 'burst-spark';
        const angle = (Math.PI * 2 * i) / 16 + (Math.random() - 0.5) * 0.25;
        const dist = 55 + Math.random() * 90;
        const dx = Math.round(Math.cos(angle) * dist);
        const dy = Math.round(Math.sin(angle) * dist);
        spark.style.left = `${cx}px`;
        spark.style.top = `${cy}px`;
        spark.style.background = colors[i % colors.length];
        spark.style.setProperty('--dx', `${dx}px`);
        spark.style.setProperty('--dy', `${dy}px`);
        spark.style.setProperty('--rot', `${Math.round((Math.random() - 0.5) * 320)}deg`);
        document.body.appendChild(spark);
        setTimeout(() => spark.remove(), 680);
    }
}

function updateHud() {
    scoreVal.textContent = String(score);
    pointsVal.textContent = String(points);
    streakVal.textContent = String(streak);
    multVal.textContent = `${getMultiplier(streak)}×`;
    roundVal.textContent = String(Math.min(round, ROUNDS_PER_GAME));
    updateChallengeChip();
    updateRankChip();
    renderProgressTrack();
}

// ---------------- Stats ----------------
function defaultStats() {
    return {
        gamesPlayed: 0,
        wins: 0,
        totalCorrect: 0,
        totalWrong: 0,
        bestStreak: 0,
        dailyStreak: 0,
        lastDaily: '',
        guessGamesPlayed: 0,
        guessTotalGuesses: 0,
        guessBestScore: null,
        xp: 0
    };
}

function getStats() {
    try {
        return Object.assign(defaultStats(), JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'));
    } catch (e) {
        return defaultStats();
    }
}

function saveStats(stats) {
    if (isMpActive()) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(stats)); } catch (e) { /* ignore */ }
    syncHubBestStreak(stats.bestStreak);
}

// ---------------- Data Loading ----------------
async function loadMovies() {
    try {
        const res = await fetch(DATA_URL);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        MOVIES = Object.values(data)
            .map(m => ({ ...m, rating: parseRating(m) }))
            .filter(m => m.rating !== null && m.rating > 0);
        if (MOVIES.length < 2) throw new Error('Not enough movies');
        init();
    } catch (err) {
        console.error('Failed to load movie data:', err);
        toastEl.textContent = 'Failed to load movie data. Please refresh.';
    }
}

// ---------------- Lifeline (Reveal Year/Genre/Director) ----------------
function useLifeline() {
    if (lifelineUsed) return;
    if (currentMode === 'guess') {
        if (!guessMovie) return;
        lifelineUsed = true;
        btnLifeline.disabled = true;
        Sound.click();
        const low = Math.max(0, Math.floor((guessMovie.rating - 1.0) * 10) / 10).toFixed(1);
        const high = Math.min(10, Math.ceil((guessMovie.rating + 1.0) * 10) / 10).toFixed(1);
        guessClueBanner.style.display = 'block';
        guessClueBanner.textContent = `Clue: Rating is between ${low} and ${high}`;
        return;
    }

    if (!gameActive || answeredThisRound || !currentPair) return;
    lifelineUsed = true;
    btnLifeline.disabled = true;
    Sound.click();
    revealPairClues();
    toastEl.textContent = 'Clue revealed: Year, Genre & Director unlocked!';
}

function revealPairClues() {
    if (!currentPair) return;
    ['a', 'b'].forEach(side => {
        const movie = side === 'a' ? currentPair.a : currentPair.b;
        const meta = document.getElementById(`meta-${side}`);
        const dir = document.getElementById(`dir-${side}`);
        if (meta) {
            meta.classList.remove('clue-locked');
            meta.textContent = `${movie.releaseVersion || '—'} · ${(movie.genre || 'N/A').split(',')[0]}`;
        }
        if (dir) {
            dir.classList.remove('clue-locked');
            dir.textContent = movie.director ? `Dir. ${movie.director}` : '';
        }
    });
}

// ---------------- Init ----------------
function init() {
    const stats = getStats();
    bestStreak = stats.bestStreak || 0;
    syncHubBestStreak(bestStreak);

    modeBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            if (mpState.active) {
                toastEl.textContent = 'Leave multiplayer match to switch solo modes.';
                return;
            }
            if (btn.dataset.mode === currentMode) return;
            Sound.click();
            modeBtns.forEach(b => b.classList.toggle('active', b === btn));
            currentMode = btn.dataset.mode;
            document.body.dataset.mode = currentMode;
            difficultySelector.style.display = currentMode === 'daily' ? 'none' : 'flex';
            startGame();
        });
    });

    difficultyBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            if (mpState.active) {
                toastEl.textContent = 'Difficulty is controlled by the room host in multiplayer.';
                return;
            }
            Sound.click();
            difficultyBtns.forEach(b => b.classList.toggle('active', b === btn));
            currentDifficulty = btn.dataset.difficulty;
            startGame();
        });
    });

    btnLifeline.addEventListener('click', useLifeline);

    statsBtn.addEventListener('click', () => {
        Sound.click();
        renderStats();
        statsModal.classList.add('active');
    });
    closeStatsBtn.addEventListener('click', () => statsModal.classList.remove('active'));
    statsModal.addEventListener('click', (e) => { if (e.target === statsModal) statsModal.classList.remove('active'); });

    helpBtn.addEventListener('click', () => { Sound.click(); helpModal.classList.add('active'); });
    helpClose.addEventListener('click', () => helpModal.classList.remove('active'));
    helpModal.addEventListener('click', (e) => { if (e.target === helpModal) helpModal.classList.remove('active'); });

    resetStatsBtn.addEventListener('click', () => {
        if (confirm('Reset all stats?')) {
            try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* ignore */ }
            bestStreak = 0;
            syncHubBestStreak(0);
            renderStats();
            toastEl.textContent = 'Stats reset!';
        }
    });

    guessSubmit.addEventListener('click', handleGuessSubmit);
    guessInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') handleGuessSubmit(); });

    document.addEventListener('keydown', (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const target = e.target;
        if (target === guessInput || (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable))) {
            return;
        }
        if (statsModal.classList.contains('active') || helpModal.classList.contains('active')) {
            return;
        }
        if (e.key === '?') {
            e.preventDefault();
            helpModal.classList.add('active');
            return;
        }
        if (e.key.toLowerCase() === 'h' || e.key.toLowerCase() === 'l') {
            e.preventDefault();
            useLifeline();
            return;
        }
        if (currentMode !== 'guess') {
            if (!answeredThisRound && gameActive) {
                if (e.key === '1' || e.key === 'ArrowLeft') {
                    e.preventDefault();
                    handleGuess('a');
                } else if (e.key === '2' || e.key === 'ArrowRight') {
                    e.preventDefault();
                    handleGuess('b');
                }
            } else if ((e.key === 'Enter' || e.key === ' ') && !btnNext.disabled && !isRevealing) {
                e.preventDefault();
                btnNext.click();
            }
        }
    });

    startGame();
}

// ---------------- Game Start ----------------
function startGame() {
    if (MOVIES.length < 2) return;

    round = 1;
    score = 0;
    points = 0;
    streak = 0;
    totalCorrect = 0;
    totalWrong = 0;
    roundHistory = [];
    runXpGained = 0;
    lastSpotlightKey = '';
    clearCategorySpotlight();
    gameActive = true;
    answeredThisRound = false;
    revealToken++;
    isRevealing = false;
    lifelineUsed = false;
    btnLifeline.disabled = false;
    btnNext.innerHTML = '<i class="fa-solid fa-forward"></i> NEXT MATCHUP';
    resultTitle.style.color = '';

    if (currentMode === 'daily') {
        dailyDate = getTodayStr();
        setupDaily();
        return;
    }

    if (currentMode === 'guess') {
        setupGuessMode();
        return;
    }

    setupDuelMode();
}

function setupDuelMode() {
    let pool = MOVIES;
    if (currentDifficulty === 'easy') {
        pool = MOVIES.filter(m => m.rating >= 7.5);
    } else if (currentDifficulty === 'hard') {
        pool = MOVIES.filter(m => m.rating >= 5.5);
    }
    if (pool.length < 2) pool = MOVIES;

    currentBatch = shuffleArray(pool);
    if (currentBatch.length < ROUNDS_PER_GAME * 2) {
        currentBatch = shuffleArray(pool.concat(pool));
    }

    updateHud();
    loadNextRound();
    toastEl.textContent = 'Questions rotate each round — watch for Plot Twists & Round 10 Boss!';
}

function setupDaily() {
    const dailyMovies = [...MOVIES].sort((a, b) => hashString(a.title + dailyDate) - hashString(b.title + dailyDate));
    currentBatch = dailyMovies.slice(0, ROUNDS_PER_GAME * 2);

    updateHud();
    loadNextRound();
    toastEl.textContent = `Daily Challenge: ${dailyDate}`;
}

function setupGuessMode() {
    pickNewGuessMovie();
    guessAttempts = 0;
    guessHistory.innerHTML = '';
    guessFeedback.textContent = '';
    guessInput.value = '';
    guessInput.disabled = false;
    guessSubmit.disabled = false;
    guessInput.focus();

    resultBox.classList.remove('visible');
    btnNext.style.display = 'none';
    vsContainer.style.display = 'none';
    document.getElementById('guess-game').style.display = 'flex';
    document.getElementById('round-info').style.display = 'none';

    toastEl.textContent = 'Guess the IMDb rating (0.0 - 10.0)';
}

function pickRandomMovie(exclude) {
    if (MOVIES.length <= 1) return MOVIES[0];
    let pick = MOVIES[Math.floor(Math.random() * MOVIES.length)];
    if (exclude && pick.title === exclude.title) {
        pick = MOVIES[(MOVIES.indexOf(pick) + 1) % MOVIES.length];
    }
    return pick;
}

function pickNewGuessMovie() {
    revealToken++;
    isRevealing = false;
    guessMovie = queuedGuessMovie || pickRandomMovie(null);
    queuedGuessMovie = pickRandomMovie(guessMovie);
    preloadMoviePoster(queuedGuessMovie);

    guessAttempts = 0;
    guessHistory.innerHTML = '';
    guessFeedback.textContent = '';
    guessClueBanner.style.display = 'none';
    guessClueBanner.textContent = '';
    guessInput.value = '';
    guessInput.disabled = false;
    guessSubmit.disabled = false;
    btnNext.style.display = 'none';
    btnNext.disabled = true;
    guessInput.focus();

    const card = document.getElementById('guess-movie-card');
    card.innerHTML = '';

    attachMoviePoster(card, guessMovie, 'guess-poster');

    const info = document.createElement('div');
    info.className = 'guess-movie-info';
    info.innerHTML = `
        <div class="guess-movie-title">${escapeHtml(guessMovie.title)}</div>
        <div class="guess-movie-meta">${escapeHtml(guessMovie.releaseVersion)} · ${escapeHtml(guessMovie.genre)}</div>
        <div class="guess-movie-meta">Directed by ${escapeHtml(guessMovie.director)}</div>
        <div class="rating-reveal-wrap" id="guess-reveal-wrap">
            <div class="rating-badge" id="guess-rating-badge"><i class="fa-solid fa-star"></i> 0.0</div>
            <div class="reveal-bar"><div class="reveal-bar-fill" id="guess-reveal-bar"></div></div>
        </div>
    `;
    card.appendChild(info);
}

function animateGuessReveal(actualRating, isWin, onComplete) {
    const myToken = ++revealToken;
    const wrap = document.getElementById('guess-reveal-wrap');
    const badge = document.getElementById('guess-rating-badge');
    const bar = document.getElementById('guess-reveal-bar');
    if (!wrap || !badge || !bar) {
        onComplete();
        return;
    }

    wrap.classList.add('visible');
    isRevealing = true;
    guessInput.disabled = true;
    guessSubmit.disabled = true;

    const finish = () => {
        if (myToken !== revealToken) return;
        badge.classList.remove('counting');
        badge.classList.add('reveal-pop');
        badge.innerHTML = `<i class="fa-solid fa-star"></i> ${formatRating(actualRating)}`;
        bar.style.width = `${Math.min(100, Math.max(0, (actualRating / 10) * 100))}%`;
        bar.style.background = isWin ? 'var(--correct-green)' : 'var(--wrong-red)';
        isRevealing = false;
        onComplete();
    };

    if (!isMotionOn()) {
        finish();
        return;
    }

    badge.classList.add('counting');
    const duration = 800;
    const start = performance.now();
    let lastTick = 0;

    function step(now) {
        if (myToken !== revealToken) return;
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        const curr = actualRating * eased;
        badge.innerHTML = `<i class="fa-solid fa-star"></i> ${curr.toFixed(1)}`;
        bar.style.width = `${Math.min(100, Math.max(0, (curr / 10) * 100))}%`;
        if (now - lastTick >= 95 && t < 0.96) {
            lastTick = now;
            playRevealTick(t);
        }
        if (t < 1) {
            requestAnimationFrame(step);
        } else {
            finish();
        }
    }
    requestAnimationFrame(step);
}

function triggerShake(el) {
    if (!isMotionOn() || !el) return;
    el.classList.remove('shake');
    void el.offsetWidth;
    el.classList.add('shake');
}

function handleGuessSubmit() {
    if (!guessMovie || isRevealing || guessSubmit.disabled) return;
    const val = parseFloat(guessInput.value);
    if (isNaN(val) || val < 0 || val > 10) {
        guessFeedback.textContent = 'Enter a number between 0.0 and 10.0';
        guessFeedback.style.color = 'var(--wrong-red)';
        triggerShake(guessInput);
        return;
    }

    guessAttempts++;
    const actual = guessMovie.rating;
    const diff = Math.abs(val - actual);
    const isCorrect = diff <= 0.5;

    const row = document.createElement('div');
    row.className = 'guess-history-row';
    row.innerHTML = `<span>Guess ${guessAttempts}: <strong>${val.toFixed(1)}</strong></span><span>${isCorrect ? '🎯' : (val < actual ? '⬆️' : '⬇️')}</span>`;
    guessHistory.prepend(row);

    if (isCorrect) {
        guessFeedback.textContent = 'Locking in rating...';
        guessFeedback.style.color = 'var(--accent)';
        const stats = getStats();
        stats.guessGamesPlayed++;
        stats.guessTotalGuesses += guessAttempts;
        if (stats.guessBestScore === null || guessAttempts < stats.guessBestScore) {
            stats.guessBestScore = guessAttempts;
        }
        saveStats(stats);
        animateGuessReveal(actual, true, () => {
            guessFeedback.textContent = `Correct! ${guessMovie.title} is rated ${actual.toFixed(1)}.`;
            guessFeedback.style.color = 'var(--correct-green)';
            Sound.correct();
            btnNext.style.display = 'inline-flex';
            btnNext.disabled = false;
            btnNext.innerHTML = '<i class="fa-solid fa-forward"></i> NEXT MOVIE';
        });
    } else if (guessAttempts >= MAX_GUESS_ATTEMPTS) {
        guessFeedback.textContent = 'Revealing final rating...';
        guessFeedback.style.color = 'var(--accent)';
        const stats = getStats();
        stats.guessGamesPlayed++;
        stats.guessTotalGuesses += guessAttempts;
        saveStats(stats);
        animateGuessReveal(actual, false, () => {
            guessFeedback.textContent = `Out of guesses! It was ${actual.toFixed(1)}.`;
            guessFeedback.style.color = 'var(--wrong-red)';
            Sound.wrong();
            triggerShake(document.getElementById('guess-movie-card'));
            btnNext.style.display = 'inline-flex';
            btnNext.disabled = false;
            btnNext.innerHTML = '<i class="fa-solid fa-forward"></i> NEXT MOVIE';
        });
    } else {
        guessFeedback.textContent = val < actual ? 'Too low! Try higher.' : 'Too high! Try lower.';
        guessFeedback.style.color = 'var(--partial-yellow)';
        Sound.click();
    }

    guessInput.value = '';
    guessInput.focus();
}

function getRoundPair(roundNumber, category = currentCategory) {
    let idxA = ((roundNumber - 1) * 2) % currentBatch.length;
    let idxB = (idxA + 1) % currentBatch.length;

    if (currentBatch[idxA].title === currentBatch[idxB].title) {
        idxB = (idxB + 1) % currentBatch.length;
    }

    if (!mpState.active && currentMode === 'duel' && currentBatch.length > 4) {
        const valA = getMetricValue(currentBatch[idxA], category);
        for (let step = 1; step < Math.min(20, currentBatch.length); step++) {
            const candIdx = (idxA + step) % currentBatch.length;
            const cand = currentBatch[candIdx];
            if (cand.title !== currentBatch[idxA].title && getMetricValue(cand, category) !== valA) {
                idxB = candIdx;
                break;
            }
        }
    }

    return { a: currentBatch[idxA], b: currentBatch[idxB] };
}

function preloadNextRound() {
    if (round >= ROUNDS_PER_GAME || currentBatch.length < 2) return;
    const nextPair = getRoundPair(round + 1, pickCategoryForRound(round + 1));
    preloadMoviePoster(nextPair.a);
    preloadMoviePoster(nextPair.b);
}

// ---------------- Duel Mode ----------------
function loadNextRound() {
    revealToken++;
    isRevealing = false;
    answeredThisRound = false;
    resultBox.classList.remove('visible');
    btnNext.disabled = true;
    btnNext.style.display = 'inline-flex';
    vsContainer.style.display = 'grid';
    document.getElementById('guess-game').style.display = 'none';
    document.getElementById('round-info').style.display = 'flex';

    currentCategory = pickCategoryForRound(round);
    isBossRound = !mpState.active && currentMode === 'duel' && round === ROUNDS_PER_GAME;

    currentPair = getRoundPair(round, currentCategory);
    updateHud();
    renderMatchup();
    preloadNextRound();

    const spotKey = `${currentCategory}:${isBossRound ? 'boss' : 'std'}`;
    if (spotKey !== lastSpotlightKey) {
        lastSpotlightKey = spotKey;
        playCategorySpotlight();
    }
}

function createStyledFallbackCard(title, year) {
    const cardContainer = document.createElement('div');
    cardContainer.className = 'poster fallback-poster';
    cardContainer.innerHTML = `
        <i class="fa-solid fa-film fallback-icon"></i>
        <div class="fallback-title">${escapeHtml(title)}</div>
        <div class="fallback-year">(${escapeHtml(year || '—')})</div>
    `;
    return cardContainer;
}

function renderMatchup() {
    if (!currentPair) return;

    vsContainer.innerHTML = '';

    const cards = [
        { movie: currentPair.a, side: 'a', key: '1' },
        { movie: currentPair.b, side: 'b', key: '2' }
    ];

    cards.forEach(({ movie, side, key }) => {
        const card = document.createElement('div');
        card.className = `movie-card${isBossRound ? ' boss-card' : ''}`;
        card.id = `movie-${side}`;
        card.dataset.side = side;

        const keycap = document.createElement('span');
        keycap.className = 'card-keycap';
        keycap.textContent = key;
        card.appendChild(keycap);

        const pickTag = document.createElement('span');
        pickTag.className = 'pick-tag';
        pickTag.textContent = 'Your Pick';
        card.appendChild(pickTag);

        const winnerStamp = document.createElement('span');
        winnerStamp.className = 'winner-stamp';
        winnerStamp.innerHTML = '<i class="fa-solid fa-crown"></i> WINNER';
        card.appendChild(winnerStamp);

        attachMoviePoster(card, movie);

        const title = document.createElement('div');
        title.className = 'movie-title';
        title.textContent = movie.title;
        card.appendChild(title);

        const isYearRound = currentCategory === 'older' || currentCategory === 'newer';
        const meta = document.createElement('div');
        meta.className = 'movie-meta clue-locked';
        meta.id = `meta-${side}`;
        meta.textContent = isYearRound
            ? `???? · ${(movie.genre || 'N/A').split(',')[0]}`
            : 'Year & Genre hidden (H for Clue)';
        card.appendChild(meta);

        const director = document.createElement('div');
        director.className = 'movie-director clue-locked';
        director.id = `dir-${side}`;
        director.textContent = isYearRound && movie.director ? `Dir. ${movie.director}` : 'Director hidden';
        card.appendChild(director);

        const stars = document.createElement('div');
        stars.className = 'movie-stars';
        stars.id = `stars-${side}`;
        stars.style.visibility = 'hidden';
        stars.innerHTML = isYearRound ? '' : starsHTML(movie.rating);
        card.appendChild(stars);

        const revealWrap = document.createElement('div');
        revealWrap.className = 'rating-reveal-wrap';
        revealWrap.id = `rating-wrap-${side}`;

        const ratingBadge = document.createElement('div');
        ratingBadge.className = 'rating-badge';
        ratingBadge.id = `rating-${side}`;
        ratingBadge.innerHTML = isYearRound
            ? `<i class="fa-regular fa-calendar"></i> 1980`
            : `<i class="fa-solid fa-star"></i> 0.0`;

        const revealBar = document.createElement('div');
        revealBar.className = 'reveal-bar';
        revealBar.innerHTML = `<div class="reveal-bar-fill" id="bar-${side}"></div>`;

        revealWrap.appendChild(ratingBadge);
        revealWrap.appendChild(revealBar);
        card.appendChild(revealWrap);

        card.addEventListener('click', () => handleGuess(side));
        vsContainer.appendChild(card);
    });

    const vsBadge = document.createElement('div');
    vsBadge.className = 'vs-badge';
    vsBadge.id = 'vs-badge';
    vsBadge.textContent = isBossRound ? 'BOSS' : 'VS';
    vsContainer.insertBefore(vsBadge, vsContainer.children[1]);
}

function handleGuess(side) {
    if (!gameActive || answeredThisRound || isRevealing || !currentPair) return;

    const myToken = ++revealToken;
    answeredThisRound = true;
    isRevealing = true;

    const cat = currentCategory;
    const isYearRound = cat === 'older' || cat === 'newer';
    const picked = side === 'a' ? currentPair.a : currentPair.b;
    const other = side === 'a' ? currentPair.b : currentPair.a;
    const valA = getMetricValue(currentPair.a, cat);
    const valB = getMetricValue(currentPair.b, cat);
    const pickedVal = getMetricValue(picked, cat);
    const otherVal = getMetricValue(other, cat);
    const isTie = pickedVal === otherVal;
    const pickedCorrect = isTie || isMetricWinner(pickedVal, otherVal, cat);
    const razor = isRazorThin(valA, valB, cat);

    document.querySelectorAll('.movie-card').forEach(c => c.classList.add('disabled'));

    const pickedCard = document.getElementById(`movie-${side}`);
    const otherCard = document.getElementById(`movie-${side === 'a' ? 'b' : 'a'}`);
    if (pickedCard) pickedCard.classList.add('picked');

    const wrapA = document.getElementById('rating-wrap-a');
    const wrapB = document.getElementById('rating-wrap-b');
    const badgeA = document.getElementById('rating-a');
    const badgeB = document.getElementById('rating-b');
    const barA = document.getElementById('bar-a');
    const barB = document.getElementById('bar-b');
    const starsA = document.getElementById('stars-a');
    const starsB = document.getElementById('stars-b');
    const vsBadge = document.getElementById('vs-badge');

    if (wrapA) wrapA.classList.add('visible');
    if (wrapB) wrapB.classList.add('visible');
    if (!isYearRound) {
        if (starsA) starsA.style.visibility = 'visible';
        if (starsB) starsB.style.visibility = 'visible';
    }
    if (vsBadge) {
        vsBadge.classList.add('suspense');
        vsBadge.textContent = '?';
    }

    const barPctFor = (val) => {
        if (isYearRound) {
            return Math.min(100, Math.max(8, ((val - 1960) / Math.max(1, new Date().getFullYear() - 1960)) * 100));
        }
        return Math.min(100, Math.max(0, (val / 10) * 100));
    };

    const finalizeVerdict = () => {
        if (myToken !== revealToken) return;
        revealPairClues();

        [
            { val: valA, movie: currentPair.a, badge: badgeA, bar: barA, stars: starsA },
            { val: valB, movie: currentPair.b, badge: badgeB, bar: barB, stars: starsB }
        ].forEach(({ val, movie, badge, bar, stars }) => {
            if (badge) {
                badge.classList.remove('counting');
                badge.classList.add('reveal-pop');
                badge.innerHTML = isYearRound
                    ? `<i class="fa-regular fa-calendar"></i> ${Math.round(val)}`
                    : `<i class="fa-solid fa-star"></i> ${formatRating(movie.rating)}`;
            }
            if (bar) bar.style.width = `${barPctFor(val)}%`;
            if (stars && !isYearRound) stars.innerHTML = starsHTML(movie.rating);
        });

        if (vsBadge) {
            vsBadge.classList.remove('suspense');
            vsBadge.classList.add('impact');
            vsBadge.innerHTML = `<span>${pickedCorrect ? '✓' : '✗'}</span><span class="vs-delta">${formatMetricDelta(valA, valB, cat)}</span>`;
        }

        const prevStats = getStats();
        const prevRank = getRankInfo(prevStats.xp || 0);

        if (pickedCorrect) {
            pickedCard.classList.add('correct');
            if (isMotionOn()) pickedCard.classList.add('flash-win');
            if (!isTie && otherCard) otherCard.classList.add('dim-loser');
            spawnCardSparks(pickedCard);

            score++;
            streak++;
            totalCorrect++;
            roundHistory[round - 1] = 'win';
            const mult = getMultiplier(streak);
            const gained = Math.round(100 * mult) * (isBossRound ? 2 : 1);
            const xpGain = (25 + Math.min(streak, 6) * 5 + (razor ? 20 : 0)) * (isBossRound ? 2 : 1);
            points += gained;
            runXpGained += xpGain;
            bestStreak = Math.max(bestStreak, streak);

            let newRank = prevRank;
            let leveledUp = false;
            if (!isMpActive()) {
                prevStats.bestStreak = Math.max(prevStats.bestStreak || 0, bestStreak);
                prevStats.xp = (prevStats.xp || 0) + xpGain;
                saveStats(prevStats);
                newRank = getRankInfo(prevStats.xp);
                leveledUp = newRank.index > prevRank.index;
                if (leveledUp) runConfetti();
            }

            const razorTag = razor && !isTie ? '<span class="razor-pill">RAZOR THIN</span>' : '';
            const bossTag = isBossRound ? ' · 2× BOSS' : '';
            resultTitle.innerHTML = `${isTie ? 'TIE!' : 'CORRECT!'} +${gained} pts (${mult}×)${bossTag}${razorTag}`;
            resultTitle.style.color = '';
            resultTitle.className = 'result-title correct-text';
            resultDetail.innerHTML = `
                <div><strong>${escapeHtml(picked.title)}</strong> (${formatMetricValue(pickedVal, cat)}) vs <strong>${escapeHtml(other.title)}</strong> (${formatMetricValue(otherVal, cat)}).</div>
                ${!isMpActive() ? `<div class="xp-row"><span>${escapeHtml(newRank.name)}</span><div class="xp-bar"><div class="xp-bar-fill" style="width:${newRank.progress}%"></div></div><span>+${xpGain} XP</span>${leveledUp ? `<span class="levelup-pill"><i class="fa-solid fa-arrow-up"></i> Level Up!</span>` : ''}</div>` : ''}
            `;
            Sound.correct();
        } else {
            pickedCard.classList.add('wrong');
            if (otherCard) otherCard.classList.add('correct');
            triggerShake(pickedCard);
            streak = 0;
            totalWrong++;
            roundHistory[round - 1] = 'loss';
            resultTitle.innerHTML = `WRONG! Streak reset${razor ? '<span class="razor-pill">SO CLOSE!</span>' : ''}`;
            resultTitle.className = 'result-title';
            resultTitle.style.color = 'var(--secondary-red)';
            resultDetail.innerHTML = `<strong>${escapeHtml(other.title)}</strong> (${formatMetricValue(otherVal, cat)}) wins over <strong>${escapeHtml(picked.title)}</strong> (${formatMetricValue(pickedVal, cat)}).`;
            Sound.wrong();
        }

        isRevealing = false;
        updateHud();
        resultBox.classList.add('visible');
        btnNext.disabled = false;

        if (mpState.active) {
            const isDone = round >= ROUNDS_PER_GAME;
            const me = mpFindPlayer(mpState.localId);
            if (me) {
                me.round = round;
                me.score = score;
                me.points = points;
                me.done = isDone;
            }
            CGMP.send('progress', {
                fromId: mpState.localId,
                round,
                score,
                points,
                done: isDone
            });
            mpUpdateStandings();
            if (isDone) {
                gameActive = false;
                btnNext.innerHTML = '<i class="fa-solid fa-flag-checkered"></i> MATCH COMPLETE';
                btnNext.disabled = true;
                toastEl.textContent = 'All 10 rounds complete! Waiting for other players…';
                mpCheckMatchEnd(true);
            }
        }
    };

    if (!isMotionOn()) {
        finalizeVerdict();
        return;
    }

    if (badgeA) badgeA.classList.add('counting');
    if (badgeB) badgeB.classList.add('counting');

    const duration = 1260;
    const start = performance.now();
    let lastTick = 0;

    function step(now) {
        if (myToken !== revealToken) return;
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3.6);

        if (isYearRound) {
            const baseY = 1970;
            const currA = Math.round(baseY + (valA - baseY) * eased + (1 - t) * 5 * Math.sin(now * 0.04));
            const currB = Math.round(baseY + (valB - baseY) * eased - (1 - t) * 5 * Math.sin(now * 0.04));
            if (badgeA) badgeA.innerHTML = `<i class="fa-regular fa-calendar"></i> ${currA}`;
            if (badgeB) badgeB.innerHTML = `<i class="fa-regular fa-calendar"></i> ${currB}`;
            if (barA) barA.style.width = `${barPctFor(currA)}%`;
            if (barB) barB.style.width = `${barPctFor(currB)}%`;
        } else {
            const maxBoth = Math.max(valA, valB);
            const targetA = t < 0.72 ? maxBoth * 0.8 * eased : valA * (0.88 + 0.12 * ((t - 0.72) / 0.28));
            const targetB = t < 0.72 ? maxBoth * 0.8 * eased : valB * (0.88 + 0.12 * ((t - 0.72) / 0.28));
            const jitter = (1 - t) * 0.45 * Math.sin(now * 0.045);
            const currA = Math.max(0, Math.min(10, targetA + jitter));
            const currB = Math.max(0, Math.min(10, targetB - jitter));
            if (badgeA) badgeA.innerHTML = `<i class="fa-solid fa-star"></i> ${currA.toFixed(1)}`;
            if (badgeB) badgeB.innerHTML = `<i class="fa-solid fa-star"></i> ${currB.toFixed(1)}`;
            if (barA) barA.style.width = `${barPctFor(currA)}%`;
            if (barB) barB.style.width = `${barPctFor(currB)}%`;
            if (starsA) starsA.innerHTML = starsHTML(currA);
            if (starsB) starsB.innerHTML = starsHTML(currB);
        }

        if (now - lastTick >= (t > 0.7 ? 120 : 75) && t < 0.96) {
            lastTick = now;
            playRevealTick(t);
        }

        if (t < 1) {
            requestAnimationFrame(step);
        } else {
            finalizeVerdict();
        }
    }

    requestAnimationFrame(step);
}

btnNext.addEventListener('click', () => {
    if (mpState.active) {
        if (!gameActive || round >= ROUNDS_PER_GAME) {
            mpCheckMatchEnd(false);
            return;
        }
        round++;
        roundVal.textContent = String(round);
        loadNextRound();
        mpUpdateStandings();
        return;
    }
    if (currentMode === 'guess') {
        pickNewGuessMovie();
        return;
    }
    if (!gameActive) {
        startGame();
        return;
    }
    round++;
    if (round > ROUNDS_PER_GAME) {
        gameActive = false;
        endGame();
        return;
    }
    roundVal.textContent = String(round);
    loadNextRound();
});

function endGame() {
    if (mpState.active) {
        mpCheckMatchEnd(false);
        return;
    }
    const stats = getStats();
    stats.gamesPlayed++;
    if (score >= 8) {
        stats.wins++;
        stats.xp = (stats.xp || 0) + 100;
        runXpGained += 100;
    }
    stats.totalCorrect += totalCorrect;
    stats.totalWrong += totalWrong;
    stats.bestStreak = Math.max(stats.bestStreak, bestStreak);
    if (currentMode === 'daily') {
        if (stats.lastDaily !== dailyDate) {
            const wasYesterday = stats.lastDaily === getYesterdayStr();
            stats.lastDaily = dailyDate;
            if (score >= 8) stats.dailyStreak = wasYesterday ? (stats.dailyStreak + 1) : 1;
            else stats.dailyStreak = 0;
        }
    }
    saveStats(stats);
    const rankInfo = getRankInfo(stats.xp || 0);

    resultTitle.textContent = score >= 8 ? 'SHOWDOWN VICTORY!' : 'GAME COMPLETE!';
    resultTitle.style.color = '';
    resultTitle.className = 'result-title overall-text';
    resultDetail.innerHTML = `
        <div><strong>Score:</strong> ${score} / ${ROUNDS_PER_GAME} &nbsp;|&nbsp; <strong>Points:</strong> ${points} &nbsp;|&nbsp; <strong>Run XP:</strong> +${runXpGained}</div>
        <div><strong>Best Streak:</strong> ${bestStreak} &nbsp;|&nbsp; <strong>Rank:</strong> ${rankInfo.name} (${rankInfo.xp} XP)</div>
        <div class="xp-row"><span>${rankInfo.name}</span><div class="xp-bar"><div class="xp-bar-fill" style="width:${rankInfo.progress}%"></div></div><span>${rankInfo.next ? `Next: ${rankInfo.next.name}` : 'MAX'}</span></div>
    `;

    btnNext.innerHTML = '<i class="fa-solid fa-rotate-right"></i> PLAY AGAIN';
    btnNext.disabled = false;
    toastEl.textContent = 'Great job! Tap PLAY AGAIN (or press Enter) for a new run.';

    if (score >= 8) {
        Sound.win();
        runConfetti();
    }
}

// ---------------- Stats Modal ----------------
function renderStats() {
    const stats = getStats();
    const total = stats.totalCorrect + stats.totalWrong;
    const accuracy = total > 0 ? Math.round((stats.totalCorrect / total) * 100) : 0;
    const winRate = stats.gamesPlayed > 0 ? Math.round((stats.wins / stats.gamesPlayed) * 100) : 0;

    document.getElementById('stat-games').textContent = stats.gamesPlayed;
    document.getElementById('stat-wins').textContent = stats.wins;
    document.getElementById('stat-winrate').textContent = winRate + '%';
    document.getElementById('stat-accuracy').textContent = accuracy + '%';
    document.getElementById('stat-beststreak').textContent = stats.bestStreak;
    document.getElementById('stat-dailystreak').textContent = stats.dailyStreak;
    document.getElementById('stat-guessgames').textContent = stats.guessGamesPlayed;
    document.getElementById('stat-guessbest').textContent = stats.guessBestScore !== null ? stats.guessBestScore : '—';
}

// ---------------- Confetti (motion-gated) ----------------
function runConfetti() {
    if (!isMotionOn()) return;
    const accent = (window.CG && window.CG.getTheme().accent) || '#f5c518';
    const confettiColors = [accent, '#00f2fe', '#ef4444', '#22c55e', '#a855f7', '#06b6d4'];
    const count = 60;
    const durations = [2500, 2000, 3000, 2800, 3500];

    if (!document.getElementById('box-confetti-keyframes')) {
        const style = document.createElement('style');
        style.id = 'box-confetti-keyframes';
        style.textContent = `
            @keyframes boxConfetti {
                0% { transform: translateY(0) rotate(0deg); opacity: 0.9; }
                100% { transform: translateY(105vh) rotate(720deg); opacity: 0; }
            }
        `;
        document.head.appendChild(style);
    }

    for (let i = 0; i < count; i++) {
        const el = document.createElement('div');
        const size = Math.random() * 12 + 6;
        const color = confettiColors[Math.floor(Math.random() * confettiColors.length)];
        const duration = durations[Math.floor(Math.random() * durations.length)];

        el.style.cssText = `
            position: fixed;
            top: -20px;
            left: ${Math.random() * 100}vw;
            width: ${size}px;
            height: ${size * 0.6}px;
            background: ${color};
            border-radius: 2px;
            z-index: 9999;
            pointer-events: none;
            opacity: 0.9;
            transform: rotate(${Math.random() * 360}deg);
            animation: boxConfetti ${duration}ms ease-out forwards;
        `;

        document.body.appendChild(el);
        setTimeout(() => el.remove(), duration);
    }
}

// ---------------- Multiplayer Match Logic (CGMP 2-4P) ----------------
function mpCheckMatchEnd(delayForReveal) {
    if (!mpState.active || mpState.matchEnded) return;
    const activePlayers = mpGetActivePlayers();
    if (!activePlayers.length || !activePlayers.every(p => p.done)) return;

    const finalize = () => {
        if (!mpState.active || mpState.matchEnded) return;
        mpState.matchEnded = true;
        gameActive = false;
        const sorted = mpState.players.slice().sort((a, b) => {
            if (b.score !== a.score) return b.score - a.score;
            return b.points - a.points;
        });

        if (mpState.mode === 'coop') {
            const teamScore = mpState.players.reduce((s, p) => s + p.score, 0);
            const maxPossible = mpState.players.length * ROUNDS_PER_GAME;
            const won = teamScore >= mpState.coopTarget;
            const stats = [
                { label: 'Team Score', value: `${teamScore} / ${maxPossible}` },
                { label: 'Team Goal', value: `${mpState.coopTarget}+` }
            ];
            sorted.forEach(p => {
                stats.push({ label: p.name, value: `${p.score}/${ROUNDS_PER_GAME} (${p.points} pts)` });
            });
            if (won) {
                Sound.win();
                runConfetti();
            }
            CGMP.showResult({
                outcome: won ? 'coop-win' : 'coop-loss',
                title: won ? 'Box Office Smash!' : 'Missed the Goal',
                subtitle: won
                    ? `Team cleared ${teamScore} / ${mpState.coopTarget} correct picks across ${mpState.players.length} players!`
                    : `Team finished with ${teamScore} / ${mpState.coopTarget} needed.`,
                stats
            });
        } else {
            const activeSorted = mpGetActivePlayers().sort((a, b) => {
                if (b.score !== a.score) return b.score - a.score;
                return b.points - a.points;
            });
            const best = activeSorted[0];
            const winners = activeSorted.filter(p => p.score === best.score && p.points === best.points);
            const me = mpFindPlayer(mpState.localId);
            const isWin = me && winners.some(w => w.id === me.id);
            const outcome = isWin ? (winners.length > 1 ? 'draw' : 'win') : 'loss';
            if (outcome === 'win') {
                Sound.win();
                runConfetti();
            }
            const title = outcome === 'win'
                ? 'IMDb Showdown Champion!'
                : outcome === 'draw'
                    ? 'Dead Heat Draw!'
                    : `${winners[0] ? winners[0].name : 'Opponent'} Wins!`;
            const stats = sorted.map(p => ({
                label: p.name + (p.active ? '' : ' (left)'),
                value: `${p.score}/${ROUNDS_PER_GAME} · ${p.points} pts`
            }));
            CGMP.showResult({
                outcome,
                title,
                subtitle: `10 seeded movie matchups (${currentDifficulty})`,
                stats
            });
        }
    };

    if (mpState.endTimer) {
        clearTimeout(mpState.endTimer);
        mpState.endTimer = null;
    }
    if (delayForReveal) {
        mpState.endTimer = setTimeout(finalize, 1000);
    } else {
        finalize();
    }
}

function mpStartMatch(ctx) {
    if (mpState.endTimer) {
        clearTimeout(mpState.endTimer);
        mpState.endTimer = null;
    }
    const rawPlayers = mpGetPlayers(ctx);
    const localId = mpGetLocalId(ctx);
    mpState.active = true;
    mpState.ctx = ctx;
    mpState.mode = (ctx && ctx.mode) || 'versus';
    mpState.localId = localId;
    mpState.players = rawPlayers.map(p => ({
        id: p.id,
        name: p.name,
        active: true,
        round: 0,
        score: 0,
        points: 0,
        done: false
    }));
    mpState.coopTarget = Math.ceil(mpState.players.length * 7);
    mpState.matchEnded = false;

    currentMode = 'duel';
    document.body.dataset.mode = 'duel';
    modeBtns.forEach(b => b.classList.toggle('active', b.dataset.mode === 'duel'));

    const optDiff = (ctx && ctx.options && ctx.options.difficulty) || 'normal';
    currentDifficulty = optDiff;
    difficultySelector.style.display = 'flex';
    difficultyBtns.forEach(b => b.classList.toggle('active', b.dataset.difficulty === currentDifficulty));

    let pool = MOVIES;
    if (currentDifficulty === 'easy') pool = MOVIES.filter(m => m.rating >= 7.5);
    else if (currentDifficulty === 'hard') pool = MOVIES.filter(m => m.rating >= 5.5);
    if (pool.length < ROUNDS_PER_GAME * 2) pool = MOVIES;

    const sortedPool = pool.slice().sort((a, b) => String(a.title).localeCompare(String(b.title)));
    const rng = (ctx && ctx.rng) || (window.CGMP ? CGMP.createRng((ctx && ctx.seed) || 'boxoffice') : Math.random);
    const shuffled = typeof rng.shuffle === 'function' ? rng.shuffle(sortedPool) : sortedPool.slice();
    currentBatch = shuffled.slice(0, ROUNDS_PER_GAME * 2);

    round = 1;
    score = 0;
    points = 0;
    streak = 0;
    totalCorrect = 0;
    totalWrong = 0;
    roundHistory = [];
    runXpGained = 0;
    lastSpotlightKey = '';
    clearCategorySpotlight();
    gameActive = true;
    answeredThisRound = false;
    revealToken++;
    isRevealing = false;
    lifelineUsed = false;
    btnLifeline.disabled = false;
    btnNext.innerHTML = '<i class="fa-solid fa-forward"></i> NEXT MATCHUP';
    resultTitle.style.color = '';

    updateHud();
    loadNextRound();
    mpUpdateStandings();
    toastEl.textContent = mpState.mode === 'coop'
        ? `Co-op: Reach ${mpState.coopTarget}/${mpState.players.length * ROUNDS_PER_GAME} combined picks!`
        : '10-Round Showdown: Pick the higher IMDb rating!';
}

if (window.CGMP && typeof CGMP.register === 'function') {
    CGMP.register({
        id: 'boxoffice',
        name: 'IMDb Showdown',
        href: 'wordGames/boxoffice.html',
        mountTarget: '.cg-topbar-actions',
        maxPlayers: 4,
        modes: [
            { id: 'versus', label: '2-4P 10-Round Showdown', desc: '10 identical seeded movie pairs. Highest score & points wins!' },
            { id: 'coop', label: '2-4P Co-op Shared Score', desc: 'Combine correct picks across the squad to beat the team target!' }
        ],
        options: [
            {
                id: 'difficulty',
                label: 'Difficulty',
                default: 'normal',
                choices: [
                    { value: 'easy', label: 'Easy' },
                    { value: 'normal', label: 'Normal' },
                    { value: 'hard', label: 'Hard' }
                ]
            }
        ],
        isAssetsReady: () => Array.isArray(MOVIES) && MOVIES.length >= ROUNDS_PER_GAME * 2,
        onStart: (ctx) => mpStartMatch(ctx),
        onMessage: (type, payload, ctx, fromPeerId) => {
            if (!mpState.active || !payload) return;
            const senderId = fromPeerId || payload.fromId || (mpState.localId === 'host' ? 'guest' : 'host');
            if (type === 'progress') {
                const p = mpFindPlayer(senderId);
                if (p) {
                    p.round = Number(payload.round) || p.round;
                    p.score = Number(payload.score) || 0;
                    p.points = Number(payload.points) || 0;
                    p.done = Boolean(payload.done);
                }
                mpUpdateStandings();
                mpCheckMatchEnd(false);
            }
        },
        onPeerLeave: (ctx) => {
            if (!mpState.active) return;
            const remaining = new Set(mpGetPlayers(ctx).map(p => p.id));
            mpState.players.forEach(p => {
                if (p.id !== mpState.localId && !remaining.has(p.id)) p.active = false;
            });
            mpUpdateStandings('A player disconnected');
            const activePlayers = mpGetActivePlayers();
            if (activePlayers.length <= 1 && !mpState.matchEnded) {
                mpState.matchEnded = true;
                if (mpState.endTimer) { clearTimeout(mpState.endTimer); mpState.endTimer = null; }
                CGMP.showResult({
                    outcome: mpState.mode === 'coop' ? 'coop-loss' : 'win',
                    title: mpState.mode === 'coop' ? 'Teammate Disconnected' : 'Victory by Forfeit',
                    subtitle: 'Other players left the room.',
                    stats: mpState.players.map(p => ({ label: p.name, value: `${p.score}/${ROUNDS_PER_GAME} (${p.points} pts)` }))
                });
                return;
            }
            mpCheckMatchEnd(false);
        },
        onExit: () => {
            if (mpState.endTimer) {
                clearTimeout(mpState.endTimer);
                mpState.endTimer = null;
            }
            mpState.active = false;
            mpState.ctx = null;
            mpState.matchEnded = false;
            startGame();
        }
    });
}

// ---------------- Start ----------------
loadMovies();
