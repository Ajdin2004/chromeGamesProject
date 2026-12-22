// --- Video Game Showdown ---
// Guess which video game sold more copies worldwide.

const ROUNDS_PER_GAME = 10;
const TOTAL_MATCHUP_POOL = 2 * ROUNDS_PER_GAME;
const WIKIDATA_TIMEOUT_MS = 14000;
const VG_STATS_KEY = 'vg_stats';
const VG_BEST_STREAK_KEY = 'vg_best_streak';

const PLATFORM_HINTS = {
    'minecraft': 'Multi-platform',
    'grand theft auto v': 'Multi-platform',
    'tetris': 'Multi-platform',
    'wii sports': 'Nintendo Wii',
    'pubg battlegrounds': 'PC / Console / Mobile',
    'red dead redemption 2': 'Multi-platform',
    'mario kart 8 deluxe': 'Nintendo Switch',
    'the elder scrolls v skyrim': 'Multi-platform',
    'terraria': 'Multi-platform',
    'super mario bros': 'NES',
    'the witcher 3 wild hunt': 'Multi-platform',
    'overwatch': 'Multi-platform',
    'human fall flat': 'Multi-platform',
    'pokemon red': 'Game Boy',
    'animal crossing new horizons': 'Nintendo Switch',
    'wii fit': 'Nintendo Wii',
    'pac man': 'Arcade / Multi',
    'stardew valley': 'Multi-platform',
    'call of duty modern warfare': 'Multi-platform',
    'mario kart wii': 'Nintendo Wii',
    'super smash bros ultimate': 'Nintendo Switch',
    'the legend of zelda breath of the wild': 'Switch / Wii U',
    'new super mario bros': 'Nintendo DS',
    'call of duty black ops': 'Multi-platform',
    'cyberpunk 2077': 'Multi-platform',
    'hogwarts legacy': 'Multi-platform',
    'borderlands 2': 'Multi-platform',
    'elden ring': 'Multi-platform',
    'super mario odyssey': 'Nintendo Switch',
    'duck hunt': 'NES',
    'wii play': 'Nintendo Wii',
    'grand theft auto san andreas': 'Multi-platform',
    'monster hunter world': 'Multi-platform',
    'fifa 18': 'Multi-platform',
    'god of war': 'PlayStation / PC',
    'counter strike global offensive': 'PC',
    'the last of us': 'PlayStation / PC',
    'portal 2': 'Multi-platform',
    'hollow knight': 'Multi-platform',
    'half life 2': 'PC'
};

const CURATED_FALLBACK_GAMES = [
    { title: 'Minecraft', year: 2011, unitsSold: 300000000, image: '', platform: 'Multi-platform' },
    { title: 'Grand Theft Auto V', year: 2013, unitsSold: 205000000, image: '', platform: 'Multi-platform' },
    { title: 'Tetris', year: 1984, unitsSold: 100000000, image: '', platform: 'Multi-platform' },
    { title: 'Wii Sports', year: 2006, unitsSold: 82900000, image: '', platform: 'Nintendo Wii' },
    { title: 'PUBG: Battlegrounds', year: 2017, unitsSold: 75000000, image: '', platform: 'PC / Console / Mobile' },
    { title: 'Red Dead Redemption 2', year: 2018, unitsSold: 67000000, image: '', platform: 'Multi-platform' },
    { title: 'Mario Kart 8 Deluxe', year: 2017, unitsSold: 64270000, image: '', platform: 'Nintendo Switch' },
    { title: 'The Elder Scrolls V: Skyrim', year: 2011, unitsSold: 60000000, image: '', platform: 'Multi-platform' },
    { title: 'Terraria', year: 2011, unitsSold: 58700000, image: '', platform: 'Multi-platform' },
    { title: 'Super Mario Bros.', year: 1985, unitsSold: 58000000, image: '', platform: 'NES' },
    { title: 'The Witcher 3: Wild Hunt', year: 2015, unitsSold: 50000000, image: '', platform: 'Multi-platform' },
    { title: 'Overwatch', year: 2016, unitsSold: 50000000, image: '', platform: 'Multi-platform' },
    { title: 'Human: Fall Flat', year: 2016, unitsSold: 50000000, image: '', platform: 'Multi-platform' },
    { title: 'Pokemon Red', year: 1996, unitsSold: 47520000, image: '', platform: 'Game Boy' },
    { title: 'Animal Crossing: New Horizons', year: 2020, unitsSold: 46450000, image: '', platform: 'Nintendo Switch' },
    { title: 'Wii Fit', year: 2007, unitsSold: 43800000, image: '', platform: 'Nintendo Wii' },
    { title: 'Pac-Man', year: 1980, unitsSold: 42100000, image: '', platform: 'Arcade / Multi' },
    { title: 'Stardew Valley', year: 2016, unitsSold: 41000000, image: '', platform: 'Multi-platform' },
    { title: 'Call of Duty: Modern Warfare', year: 2019, unitsSold: 41000000, image: '', platform: 'Multi-platform' },
    { title: 'Mario Kart Wii', year: 2008, unitsSold: 37380000, image: '', platform: 'Nintendo Wii' },
    { title: 'Super Smash Bros. Ultimate', year: 2018, unitsSold: 35140000, image: '', platform: 'Nintendo Switch' },
    { title: 'The Legend of Zelda: Breath of the Wild', year: 2017, unitsSold: 32290000, image: '', platform: 'Switch / Wii U' },
    { title: 'New Super Mario Bros.', year: 2006, unitsSold: 30800000, image: '', platform: 'Nintendo DS' },
    { title: 'Call of Duty: Black Ops', year: 2010, unitsSold: 30720000, image: '', platform: 'Multi-platform' },
    { title: 'Cyberpunk 2077', year: 2020, unitsSold: 30000000, image: '', platform: 'Multi-platform' },
    { title: 'Hogwarts Legacy', year: 2023, unitsSold: 30000000, image: '', platform: 'Multi-platform' },
    { title: 'Borderlands 2', year: 2012, unitsSold: 29000000, image: '', platform: 'Multi-platform' },
    { title: 'Elden Ring', year: 2022, unitsSold: 28600000, image: '', platform: 'Multi-platform' },
    { title: 'Super Mario Odyssey', year: 2017, unitsSold: 28500000, image: '', platform: 'Nintendo Switch' },
    { title: 'Duck Hunt', year: 1984, unitsSold: 28300000, image: '', platform: 'NES' },
    { title: 'Wii Play', year: 2006, unitsSold: 28020000, image: '', platform: 'Nintendo Wii' },
    { title: 'Grand Theft Auto: San Andreas', year: 2004, unitsSold: 27500000, image: '', platform: 'Multi-platform' },
    { title: 'Monster Hunter: World', year: 2018, unitsSold: 27000000, image: '', platform: 'Multi-platform' },
    { title: 'FIFA 18', year: 2017, unitsSold: 26400000, image: '', platform: 'Multi-platform' },
    { title: 'God of War', year: 2018, unitsSold: 23000000, image: '', platform: 'PlayStation / PC' },
    { title: 'Counter-Strike: Global Offensive', year: 2012, unitsSold: 25000000, image: '', platform: 'PC' },
    { title: 'The Last of Us', year: 2013, unitsSold: 20000000, image: '', platform: 'PlayStation / PC' },
    { title: 'Portal 2', year: 2011, unitsSold: 15000000, image: '', platform: 'Multi-platform' },
    { title: 'Hollow Knight', year: 2017, unitsSold: 15000000, image: '', platform: 'Multi-platform' },
    { title: 'Half-Life 2', year: 2004, unitsSold: 12000000, image: '', platform: 'PC' }
];

// --- Sound & Motion Integration ---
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

// --- Stats Persistence ---
function defaultStats() {
    return { played: 0, wins: 0, totalCorrect: 0, totalWrong: 0, bestStreak: 0 };
}

function loadStats() {
    const base = defaultStats();
    try {
        Object.assign(base, JSON.parse(localStorage.getItem(VG_STATS_KEY) || '{}'));
    } catch (e) { /* ignore */ }
    try {
        const legacyBest = parseInt(localStorage.getItem(VG_BEST_STREAK_KEY) || '0', 10);
        if (Number.isFinite(legacyBest) && legacyBest > base.bestStreak) {
            base.bestStreak = legacyBest;
        }
    } catch (e) { /* ignore */ }
    return base;
}

function saveStats(st) {
    if (isMpActive()) return;
    try { localStorage.setItem(VG_STATS_KEY, JSON.stringify(st)); } catch (e) { /* ignore */ }
    try { localStorage.setItem(VG_BEST_STREAK_KEY, String(st.bestStreak || 0)); } catch (e) { /* ignore */ }
}

// Game State
let GAMES = [];
let currentPair = null;
let round = 1;
let score = 0;
let streak = 0;
let stats = loadStats();
let bestStreak = stats.bestStreak || 0;
let totalCorrect = 0;
let totalWrong = 0;
let answeredThisRound = false;
let gameActive = true;
let gameMode = 'showdown'; // 'showdown' | 'endless'
let currentBatch = [];
let revealToken = 0;
let isRevealing = false;
let datasetReady = false;
let datasetPromise = null;

// Multiplayer State (declared before boot/init to avoid TDZ)
const mpState = {
    active: false,
    mode: 'versus',
    ctx: null,
    localId: 'host',
    players: {},
    playerOrder: [],
    pairs: null,
    targetCorrect: 14,
    finished: false,
    batchRetryTimer: null
};

function isMpActive() {
    return Boolean(mpState.active || (window.CGMP && typeof window.CGMP.isActive === 'function' && window.CGMP.isActive()));
}

function playRevealTick(progress) {
    if (isAudioMuted()) return;
    if (window.CG && typeof window.CG.sfx === 'function') {
        window.CG.sfx('tick', { progress });
    }
}

// Poster cache & in-flight deduplication
const posterCache = new Map();
const posterInflight = new Map();
const preloadedImages = new Set();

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

function preloadImageUrl(url) {
    if (!url || preloadedImages.has(url)) return;
    preloadedImages.add(url);
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.src = url;
}

// 3-tier cached poster lookup:
// a) Wikipedia exact/redirect pageimages
// b) Wikipedia search
// c) /api/poster?title=...
async function fetchGamePoster(title) {
    if (posterCache.has(title)) return posterCache.get(title);
    if (posterInflight.has(title)) return posterInflight.get(title);

    const task = (async () => {
        let posterUrl = null;

        try {
            const exactRes = await fetch(
                `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(title)}&prop=pageimages&pilicense=any&redirects=1&format=json&pithumbsize=600&origin=*`
            );
            if (exactRes.ok) {
                posterUrl = extractFirstWikiThumbnail(await exactRes.json());
            }
        } catch (err) { /* fall through to Tier B */ }

        if (!posterUrl) {
            try {
                const searchRes = await fetch(
                    `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(title + ' video game')}&gsrlimit=3&prop=pageimages&pilicense=any&format=json&pithumbsize=600&origin=*`
                );
                if (searchRes.ok) {
                    posterUrl = extractFirstWikiThumbnail(await searchRes.json());
                }
            } catch (err) { /* fall through to Tier C */ }
        }

        if (!posterUrl) {
            try {
                const proxyRes = await fetch(`/api/poster?title=${encodeURIComponent(title)}`);
                if (proxyRes.ok) {
                    const proxyData = await proxyRes.json();
                    if (proxyData && proxyData.posterUrl) {
                        posterUrl = proxyData.posterUrl;
                    }
                }
            } catch (err) { /* ignore */ }
        }

        posterCache.set(title, posterUrl);
        if (posterUrl) preloadImageUrl(posterUrl);
        return posterUrl;
    })();

    posterInflight.set(title, task);
    try {
        return await task;
    } finally {
        posterInflight.delete(title);
    }
}

// Elements
const vsContainer = document.getElementById('vs-container');
const resultBox = document.getElementById('result-box');
const resultTitle = document.getElementById('result-title');
const resultDetail = document.getElementById('result-detail');
const btnNext = document.getElementById('btn-next');
const toastEl = document.getElementById('toast');
const scoreVal = document.getElementById('score-val');
const streakVal = document.getElementById('streak-val');
const bestVal = document.getElementById('best-val');
const roundChip = document.getElementById('round-chip');
const roundVal = document.getElementById('round-val');
const btnModeShowdown = document.getElementById('btn-mode-showdown');
const btnModeEndless = document.getElementById('btn-mode-endless');
const statsModal = document.getElementById('stats-modal');
const statsBtn = document.getElementById('stats-btn');
const statsClose = document.getElementById('stats-close');
const resetStatsBtn = document.getElementById('reset-stats-btn');
const helpModal = document.getElementById('help-modal');
const helpBtn = document.getElementById('help-btn');
const helpClose = document.getElementById('help-close');

function formatCopies(amount) {
    if (amount >= 1_000_000) {
        return (amount / 1_000_000).toFixed(1) + 'M copies';
    }
    return amount.toLocaleString() + ' copies';
}

function shuffleArray(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

function normalizeGameTitle(title) {
    return String(title || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function getPlatformHint(game) {
    if (game.platform) return game.platform;
    const key = normalizeGameTitle(game.title);
    if (PLATFORM_HINTS[key]) return PLATFORM_HINTS[key];
    if (key.includes('wii')) return 'Nintendo Wii';
    if (key.includes('mario') || key.includes('zelda') || key.includes('pokemon')) return 'Nintendo';
    return 'Multi-platform';
}

function deduplicateGames(rawGames) {
    const byKey = new Map();
    const maxValidYear = new Date().getFullYear();

    for (const item of rawGames) {
        const key = normalizeGameTitle(item.title);
        if (!key) continue;

        const year = Number.isFinite(item.year) && item.year >= 1970 && item.year <= maxValidYear ? item.year : 2020;
        const existing = byKey.get(key);
        if (!existing) {
            byKey.set(key, { ...item, year });
            continue;
        }

        existing.unitsSold = Math.max(existing.unitsSold, item.unitsSold);
        if (year < existing.year) existing.year = year;
        if (!existing.image && item.image) existing.image = item.image;
    }

    return Array.from(byKey.values());
}

function createStyledFallbackCard(title, year) {
    const cardContainer = document.createElement('div');
    cardContainer.className = 'poster fallback-poster';
    cardContainer.innerHTML = `
        <i class="fa-solid fa-gamepad fallback-icon"></i>
        <div class="fallback-title">${title}</div>
        <div class="fallback-year">(${year})</div>
    `;
    return cardContainer;
}

function buildPosterImage(src, game) {
    const img = document.createElement('img');
    img.className = 'poster';
    img.referrerPolicy = 'no-referrer';
    img.alt = game.title;
    img.src = src;
    return img;
}

async function fetchWikidataGames() {
    toastEl.textContent = "Loading top video games from Wikidata...";

    const sparqlQuery = `
        SELECT DISTINCT ?gameLabel ?year ?unitsSold ?image WHERE {
          ?game wdt:P31 wd:Q7889;
                wdt:P2664 ?unitsSold;
                rdfs:label ?gameLabel.
          FILTER(LANG(?gameLabel) = "en")
          OPTIONAL { ?game wdt:P18 ?image. }
          OPTIONAL {
            ?game wdt:P577 ?pubdate.
            BIND(YEAR(?pubdate) AS ?rawYear)
          }
          BIND(COALESCE(?rawYear, 2020) AS ?year)
        }
        ORDER BY DESC(?unitsSold)
        LIMIT 220
    `;

    const endpointUrl = 'https://query.wikidata.org/sparql?query=' + encodeURIComponent(sparqlQuery);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), WIKIDATA_TIMEOUT_MS);

    try {
        const response = await fetch(endpointUrl, {
            headers: { 'Accept': 'application/sparql-results+json' },
            signal: controller.signal
        });

        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const data = await response.json();

        const filtered = data.results.bindings
            .map(item => ({
                title: item.gameLabel.value,
                year: parseInt(item.year.value, 10),
                unitsSold: parseFloat(item.unitsSold.value),
                image: item.image ? item.image.value.replace('http://', 'https://') : ''
            }))
            .filter(game => {
                const isRawId = /^[QG]\d+$/.test(game.title);
                const isLatinEnglish = /^[\x00-\x7F\sA-Za-z0-9\:\-\.\'\!\?\&]+$/.test(game.title);
                return !isRawId && isLatinEnglish && game.unitsSold > 0;
            });

        GAMES = deduplicateGames(filtered);

        if (GAMES.length >= 10) {
            datasetReady = true;
            if (!mpState.active) startGame();
        } else {
            throw new Error('Too few Wikidata game records');
        }
    } catch (err) {
        console.warn("Wikidata query failed or timed out, using curated fallback:", err);
        GAMES = CURATED_FALLBACK_GAMES.map(g => ({ ...g }));
        datasetReady = true;
        if (!mpState.active) startGame();
    } finally {
        clearTimeout(timeoutId);
    }
}

function getRoundPair(roundNumber) {
    if (mpState.active && Array.isArray(mpState.pairs) && mpState.pairs[roundNumber - 1]) {
        return mpState.pairs[roundNumber - 1];
    }
    let idxA = ((roundNumber - 1) * 2) % currentBatch.length;
    let idxB = (idxA + 1) % currentBatch.length;

    if (currentBatch[idxA].title === currentBatch[idxB].title) {
        idxB = (idxB + 1) % currentBatch.length;
    }

    return { a: currentBatch[idxA], b: currentBatch[idxB] };
}

function preloadGamePoster(game) {
    if (!game) return;
    if (game.image) {
        const probe = new Image();
        probe.referrerPolicy = 'no-referrer';
        probe.onerror = () => { fetchGamePoster(game.title); };
        probe.src = game.image;
        return;
    }
    fetchGamePoster(game.title);
}

function preloadNextRound() {
    if (mpState.active) {
        if (round >= ROUNDS_PER_GAME || !Array.isArray(mpState.pairs) || !mpState.pairs[round]) return;
        const nextPair = mpState.pairs[round];
        preloadGamePoster(nextPair.a);
        preloadGamePoster(nextPair.b);
        return;
    }
    if ((gameMode === 'showdown' && round >= ROUNDS_PER_GAME) || currentBatch.length < 2) return;
    const nextPair = getRoundPair(round + 1);
    preloadGamePoster(nextPair.a);
    preloadGamePoster(nextPair.b);
}

function updateHud() {
    scoreVal.textContent = String(score);
    streakVal.textContent = String(streak);
    bestVal.textContent = String(bestStreak);
    if (gameMode === 'showdown') {
        roundChip.innerHTML = `Round <span id="round-val">${Math.min(round, ROUNDS_PER_GAME)}</span> / ${ROUNDS_PER_GAME}`;
    } else {
        roundChip.innerHTML = `Survival Round <span id="round-val">${round}</span>`;
    }
}

function setMode(mode) {
    if (mpState.active) return;
    if (mode === gameMode) return;
    Sound.click();
    gameMode = mode;
    btnModeShowdown.classList.toggle('active', mode === 'showdown');
    btnModeEndless.classList.toggle('active', mode === 'endless');
    startGame();
}

function startGame() {
    if (GAMES.length < 2) return;

    currentBatch = shuffleArray(GAMES);
    if (currentBatch.length < TOTAL_MATCHUP_POOL) {
        currentBatch = shuffleArray(GAMES.concat(GAMES));
    }

    round = 1;
    score = 0;
    streak = 0;
    totalCorrect = 0;
    totalWrong = 0;
    gameActive = true;
    answeredThisRound = false;
    revealToken++;
    isRevealing = false;
    btnNext.innerHTML = '<i class="fa-solid fa-forward"></i> NEXT MATCHUP';
    resultTitle.style.color = '';

    updateHud();
    loadNextRound();
    toastEl.textContent = gameMode === 'endless'
        ? 'Endless Survival: one wrong pick ends the run!'
        : 'Which game sold more copies worldwide?';
}

function loadNextRound() {
    revealToken++;
    isRevealing = false;
    answeredThisRound = false;
    resultBox.classList.remove('visible');
    btnNext.disabled = true;

    if (gameMode === 'endless' && (round * 2) >= currentBatch.length) {
        currentBatch = currentBatch.concat(shuffleArray(GAMES));
    }

    currentPair = getRoundPair(round);
    updateHud();
    renderMatchup();
    preloadNextRound();
}

function attachPosterToCard(card, game) {
    const cached = posterCache.has(game.title) ? posterCache.get(game.title) : undefined;

    if (game.image) {
        const img = buildPosterImage(game.image, game);
        img.onerror = async () => {
            const fallbackUrl = await fetchGamePoster(game.title);
            if (fallbackUrl && fallbackUrl !== game.image && card.contains(img)) {
                const retryImg = buildPosterImage(fallbackUrl, game);
                retryImg.onerror = () => {
                    if (card.contains(retryImg)) retryImg.replaceWith(createStyledFallbackCard(game.title, game.year));
                };
                img.replaceWith(retryImg);
            } else if (card.contains(img)) {
                img.replaceWith(createStyledFallbackCard(game.title, game.year));
            }
        };
        card.appendChild(img);
        return;
    }

    if (typeof cached === 'string' && cached) {
        const img = buildPosterImage(cached, game);
        img.onerror = () => {
            if (card.contains(img)) img.replaceWith(createStyledFallbackCard(game.title, game.year));
        };
        card.appendChild(img);
        return;
    }

    const fallback = createStyledFallbackCard(game.title, game.year);
    fallback.classList.add('poster-skeleton');
    card.appendChild(fallback);

    if (cached === null) {
        fallback.classList.remove('poster-skeleton');
        return;
    }

    fetchGamePoster(game.title).then(posterUrl => {
        fallback.classList.remove('poster-skeleton');
        if (posterUrl && card.contains(fallback)) {
            const img = buildPosterImage(posterUrl, game);
            img.onerror = () => {
                if (card.contains(img)) img.replaceWith(createStyledFallbackCard(game.title, game.year));
            };
            fallback.replaceWith(img);
        }
    });
}

function renderMatchup() {
    if (!currentPair) return;

    vsContainer.innerHTML = '';

    const cards = [
        { game: currentPair.a, side: 'a', key: '1' },
        { game: currentPair.b, side: 'b', key: '2' }
    ];

    cards.forEach(({ game, side, key }) => {
        const card = document.createElement('div');
        card.className = 'movie-card';
        card.id = `game-${side}`;
        card.dataset.side = side;

        const keycap = document.createElement('span');
        keycap.className = 'card-keycap';
        keycap.textContent = key;
        card.appendChild(keycap);

        const pickTag = document.createElement('span');
        pickTag.className = 'pick-tag';
        pickTag.textContent = 'Your Pick';
        card.appendChild(pickTag);

        attachPosterToCard(card, game);

        const title = document.createElement('div');
        title.className = 'movie-title';
        title.textContent = game.title;

        const hints = document.createElement('div');
        hints.className = 'game-hint-row';
        hints.innerHTML = `
            <span class="game-hint-chip"><i class="fa-regular fa-calendar"></i> ${game.year}</span>
            <span class="game-hint-chip"><i class="fa-solid fa-gamepad"></i> ${getPlatformHint(game)}</span>
        `;

        const revealWrap = document.createElement('div');
        revealWrap.className = 'sales-reveal-wrap';
        revealWrap.id = `sales-wrap-${side}`;

        const sales = document.createElement('div');
        sales.className = 'sales-badge';
        sales.id = `sales-${side}`;
        sales.textContent = formatCopies(0);

        const revealBar = document.createElement('div');
        revealBar.className = 'reveal-bar';
        revealBar.innerHTML = `<div class="reveal-bar-fill" id="bar-${side}"></div>`;

        revealWrap.appendChild(sales);
        revealWrap.appendChild(revealBar);

        card.appendChild(title);
        card.appendChild(hints);
        card.appendChild(revealWrap);

        card.addEventListener('click', () => handleGuess(side));
        vsContainer.appendChild(card);
    });

    const vsBadge = document.createElement('div');
    vsBadge.className = 'vs-badge';
    vsBadge.textContent = 'VS';
    vsContainer.insertBefore(vsBadge, vsContainer.children[1]);
}

function triggerShake(el) {
    if (!isMotionOn() || !el) return;
    el.classList.remove('shake');
    void el.offsetWidth;
    el.classList.add('shake');
}

function handleGuess(side) {
    if (!gameActive || answeredThisRound || isRevealing || !currentPair) return;

    const myToken = ++revealToken;
    answeredThisRound = true;
    isRevealing = true;

    const picked = side === 'a' ? currentPair.a : currentPair.b;
    const other = side === 'a' ? currentPair.b : currentPair.a;
    const pickedCorrect = picked.unitsSold >= other.unitsSold;
    const isTie = picked.unitsSold === other.unitsSold;

    document.querySelectorAll('.movie-card').forEach(c => c.classList.add('disabled'));

    const pickedCard = document.getElementById(`game-${side}`);
    const otherCard = document.getElementById(`game-${isTie ? side : (side === 'a' ? 'b' : 'a')}`);
    if (pickedCard) pickedCard.classList.add('picked');

    const wrapA = document.getElementById('sales-wrap-a');
    const wrapB = document.getElementById('sales-wrap-b');
    const badgeA = document.getElementById('sales-a');
    const badgeB = document.getElementById('sales-b');
    const barA = document.getElementById('bar-a');
    const barB = document.getElementById('bar-b');

    if (wrapA) wrapA.classList.add('visible');
    if (wrapB) wrapB.classList.add('visible');

    const maxUnits = Math.max(1, currentPair.a.unitsSold, currentPair.b.unitsSold);

    const finalizeVerdict = () => {
        if (myToken !== revealToken) return;

        [
            { game: currentPair.a, badge: badgeA, bar: barA },
            { game: currentPair.b, badge: badgeB, bar: barB }
        ].forEach(({ game, badge, bar }) => {
            if (badge) {
                badge.classList.remove('counting');
                badge.classList.add('reveal-pop');
                badge.textContent = formatCopies(game.unitsSold);
            }
            if (bar) {
                bar.style.width = `${Math.min(100, Math.max(0, (game.unitsSold / maxUnits) * 100))}%`;
            }
        });

        if (isTie || pickedCorrect) {
            pickedCard.classList.add('correct');
            if (isMotionOn()) pickedCard.classList.add('flash-win');
            if (!isTie) otherCard.classList.add('wrong');
            score++;
            streak++;
            totalCorrect++;
            if (!mpState.active) {
                bestStreak = Math.max(bestStreak, streak);
                stats.bestStreak = Math.max(stats.bestStreak, bestStreak);
                saveStats(stats);
            }

            resultTitle.textContent = 'CORRECT! ✓';
            resultTitle.style.color = '';
            resultTitle.className = 'result-title correct-text';
            resultDetail.innerHTML = `<strong>${picked.title}</strong> (${formatCopies(picked.unitsSold)}) vs <strong>${other.title}</strong> (${formatCopies(other.unitsSold)}).`;
            Sound.correct();
        } else {
            pickedCard.classList.add('wrong');
            otherCard.classList.add('correct');
            triggerShake(pickedCard);
            streak = 0;
            totalWrong++;

            resultTitle.textContent = 'WRONG! ✗';
            resultTitle.className = 'result-title';
            resultTitle.style.color = 'var(--secondary-red)';
            resultDetail.innerHTML = `<strong>${other.title}</strong> sold more: <strong>${formatCopies(other.unitsSold)}</strong> vs <strong>${formatCopies(picked.unitsSold)}</strong> for ${picked.title}.`;
            Sound.wrong();

            if (!mpState.active && gameMode === 'endless') {
                gameActive = false;
                recordRunStats(false);
                btnNext.innerHTML = '<i class="fa-solid fa-rotate-right"></i> PLAY AGAIN';
                toastEl.textContent = `Survival run ended! Final streak: ${score}`;
            }
        }

        isRevealing = false;
        updateHud();
        resultBox.classList.add('visible');
        btnNext.disabled = false;

        if (mpState.active) {
            if (round >= ROUNDS_PER_GAME) {
                btnNext.innerHTML = '<i class="fa-solid fa-flag-checkered"></i> FINISH MATCH';
            }
            mpReportPick(Boolean(isTie || pickedCorrect));
        }
    };

    if (!isMotionOn()) {
        finalizeVerdict();
        return;
    }

    if (badgeA) badgeA.classList.add('counting');
    if (badgeB) badgeB.classList.add('counting');

    const duration = 1200;
    const start = performance.now();
    let lastTick = 0;

    function step(now) {
        if (myToken !== revealToken) return;
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);

        const currA = Math.round(currentPair.a.unitsSold * eased);
        const currB = Math.round(currentPair.b.unitsSold * eased);

        if (badgeA) badgeA.textContent = formatCopies(currA);
        if (badgeB) badgeB.textContent = formatCopies(currB);
        if (barA) barA.style.width = `${Math.min(100, Math.max(0, (currA / maxUnits) * 100))}%`;
        if (barB) barB.style.width = `${Math.min(100, Math.max(0, (currB / maxUnits) * 100))}%`;

        if (now - lastTick >= 95 && t < 0.96) {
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

function recordRunStats(won) {
    if (isMpActive()) return;
    stats.played++;
    if (won) stats.wins++;
    stats.totalCorrect += totalCorrect;
    stats.totalWrong += totalWrong;
    stats.bestStreak = Math.max(stats.bestStreak, bestStreak);
    saveStats(stats);
}

btnNext.addEventListener('click', () => {
    if (mpState.active) {
        if (!gameActive) return;
        if (round >= ROUNDS_PER_GAME) {
            gameActive = false;
            btnNext.disabled = true;
            btnNext.innerHTML = '<i class="fa-solid fa-hourglass-half"></i> WAITING…';
            toastEl.textContent = 'All 10 rounds complete! Waiting for other players to finish…';
            mpCheckFinish();
            return;
        }
        round++;
        loadNextRound();
        return;
    }
    if (!gameActive) {
        startGame();
        return;
    }
    round++;
    if (gameMode === 'showdown' && round > ROUNDS_PER_GAME) {
        gameActive = false;
        endGame();
        return;
    }
    loadNextRound();
});

function endGame() {
    const won = score >= 7;
    recordRunStats(won);
    resultTitle.textContent = won ? 'SHOWDOWN VICTORY!' : 'GAME COMPLETE!';
    resultTitle.style.color = '';
    resultTitle.className = 'result-title overall-text';
    resultDetail.innerHTML = `
        <div><strong>Final Score:</strong> ${score} / ${ROUNDS_PER_GAME}</div>
        <div><strong>Correct:</strong> ${totalCorrect} &nbsp;|&nbsp; <strong>Wrong:</strong> ${totalWrong}</div>
        <div><strong>Best Streak:</strong> ${bestStreak}</div>
    `;

    btnNext.innerHTML = '<i class="fa-solid fa-rotate-right"></i> PLAY AGAIN';
    btnNext.disabled = false;
    toastEl.textContent = 'Great job! Tap PLAY AGAIN (or press Enter) to start a new game.';

    if (won) {
        Sound.win();
        runConfetti();
    }
}

function runConfetti() {
    if (!isMotionOn()) return;
    const accent = (window.CG && window.CG.getTheme().accent) || '#f5c518';
    const colors = [accent, '#00f2fe', '#22c55e', '#ef4444', '#a855f7'];

    if (!document.getElementById('vg-confetti-keyframes')) {
        const style = document.createElement('style');
        style.id = 'vg-confetti-keyframes';
        style.textContent = `
            @keyframes vgConfetti {
                0% { transform: translateY(0) rotate(0deg); opacity: 0.9; }
                100% { transform: translateY(105vh) rotate(720deg); opacity: 0; }
            }
        `;
        document.head.appendChild(style);
    }

    for (let i = 0; i < 55; i++) {
        const el = document.createElement('div');
        const size = Math.random() * 10 + 5;
        const duration = 2000 + Math.random() * 1200;
        el.style.cssText = `
            position: fixed;
            top: -20px;
            left: ${Math.random() * 100}vw;
            width: ${size}px;
            height: ${size * 0.6}px;
            background: ${colors[Math.floor(Math.random() * colors.length)]};
            border-radius: 2px;
            z-index: 9999;
            pointer-events: none;
            animation: vgConfetti ${duration}ms ease-out forwards;
        `;
        document.body.appendChild(el);
        setTimeout(() => el.remove(), duration);
    }
}

function renderStatsModal() {
    const total = stats.totalCorrect + stats.totalWrong;
    const acc = total > 0 ? Math.round((stats.totalCorrect / total) * 100) : 0;
    document.getElementById('stat-played').textContent = String(stats.played);
    document.getElementById('stat-wins').textContent = String(stats.wins);
    document.getElementById('stat-best-streak').textContent = String(stats.bestStreak);
    document.getElementById('stat-accuracy').textContent = acc + '%';
}

// --- Event Wiring ---
btnModeShowdown.addEventListener('click', () => setMode('showdown'));
btnModeEndless.addEventListener('click', () => setMode('endless'));

statsBtn.addEventListener('click', () => {
    Sound.click();
    renderStatsModal();
    statsModal.classList.add('active');
});
statsClose.addEventListener('click', () => statsModal.classList.remove('active'));
statsModal.addEventListener('click', e => { if (e.target === statsModal) statsModal.classList.remove('active'); });
resetStatsBtn.addEventListener('click', () => {
    if (confirm('Reset all Video Game Showdown stats?')) {
        stats = defaultStats();
        bestStreak = 0;
        saveStats(stats);
        updateHud();
        renderStatsModal();
        toastEl.textContent = 'Stats reset!';
    }
});

helpBtn.addEventListener('click', () => { Sound.click(); helpModal.classList.add('active'); });
helpClose.addEventListener('click', () => helpModal.classList.remove('active'));
helpModal.addEventListener('click', e => { if (e.target === helpModal) helpModal.classList.remove('active'); });

document.addEventListener('keydown', (e) => {
    if (helpModal.classList.contains('active') || statsModal.classList.contains('active')) return;
    if (e.key === '?') {
        e.preventDefault();
        helpModal.classList.add('active');
        return;
    }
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
});

// --- Multiplayer (2-4P Host-Authoritative Batch via CGMP) ---
function mpSend(type, payload) {
    if (!mpState.active) return false;
    if (mpState.ctx && typeof mpState.ctx.send === 'function') {
        return mpState.ctx.send(type, payload);
    }
    if (window.CGMP && typeof window.CGMP.send === 'function') {
        return window.CGMP.send(type, payload);
    }
    return false;
}

function mpGetNormalizedPlayers(ctx) {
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
    if (ctx && ctx.peerPlayer) {
        out.push({ id: peerId, name: ctx.peerPlayer.name || 'Friend', isLocal: false });
    }
    return out;
}

function mpResolveLocalId(ctx) {
    if (ctx && ctx.localId) return ctx.localId;
    if (ctx && Array.isArray(ctx.players)) {
        const me = ctx.players.find(p => p.isLocal);
        if (me && me.id) return me.id;
    }
    return ctx && ctx.isHost ? 'host' : 'guest';
}

function mpResolveSenderId(fromPeerId, ctx) {
    if (fromPeerId) return fromPeerId;
    return ctx && ctx.isHost ? 'guest' : 'host';
}

function shuffleWithRng(arr, rng) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = out[i];
        out[i] = out[j];
        out[j] = tmp;
    }
    return out;
}

function serializeGameForMp(g) {
    return {
        title: g.title,
        year: g.year,
        unitsSold: g.unitsSold,
        image: g.image || '',
        platform: getPlatformHint(g)
    };
}

function buildAuthoritativePairs(pool, rng) {
    const src = (pool && pool.length >= 2 ? pool : CURATED_FALLBACK_GAMES).map(serializeGameForMp);
    let shuffled = shuffleWithRng(src, rng);
    if (shuffled.length < TOTAL_MATCHUP_POOL) {
        shuffled = shuffled.concat(shuffleWithRng(src, rng));
    }
    const pairs = [];
    for (let r = 0; r < ROUNDS_PER_GAME; r++) {
        const a = shuffled[(r * 2) % shuffled.length];
        let b = shuffled[(r * 2 + 1) % shuffled.length];
        if (b.title === a.title) {
            b = shuffled[(r * 2 + 2) % shuffled.length];
        }
        pairs.push({ a, b });
    }
    return pairs;
}

function mpTeamCorrectTotal() {
    return mpState.playerOrder.reduce((sum, id) => {
        const p = mpState.players[id];
        return sum + (p ? p.score : 0);
    }, 0);
}

function mpRefreshStandings() {
    if (!mpState.active || !window.CGMP || !window.CGMP.isActive()) return;
    const list = mpState.playerOrder.map(id => mpState.players[id]).filter(Boolean);
    list.sort((a, b) => b.score - a.score);

    const rows = list.map(p => ({
        id: p.id,
        name: p.name,
        value: `${p.score}/${ROUNDS_PER_GAME}${p.done ? ' ✓' : ` (R${Math.max(1, p.round)})`}`,
        active: p.id === mpState.localId && !p.done,
        dead: Boolean(p.left)
    }));

    let statusText = '';
    if (mpState.mode === 'coop') {
        const teamTotal = mpTeamCorrectTotal();
        statusText = `Team: ${teamTotal}/${mpState.targetCorrect} target`;
    } else {
        const me = mpState.players[mpState.localId];
        statusText = me && me.done ? 'Waiting for rivals…' : `Round ${Math.min(round, ROUNDS_PER_GAME)}/${ROUNDS_PER_GAME}`;
    }

    if (typeof window.CGMP.setStandings === 'function') {
        window.CGMP.setStandings(rows, statusText);
    } else if (typeof window.CGMP.setHud === 'function') {
        const me = rows.find(r => r.id === mpState.localId) || rows[0];
        const opp = rows.find(r => r.id !== mpState.localId) || rows[1];
        window.CGMP.setHud({
            localLabel: me ? me.name : 'You',
            localValue: me ? me.value : '0/10',
            peerLabel: opp ? opp.name : 'Peer',
            peerValue: opp ? opp.value : '0/10',
            status: statusText
        });
    }
}

function mpBeginMatchWithPairs(pairs) {
    if (!mpState.active || !Array.isArray(pairs) || !pairs.length) return;
    if (mpState.batchRetryTimer) {
        clearTimeout(mpState.batchRetryTimer);
        mpState.batchRetryTimer = null;
    }
    mpState.pairs = pairs;
    gameMode = 'showdown';
    round = 1;
    score = 0;
    streak = 0;
    totalCorrect = 0;
    totalWrong = 0;
    gameActive = true;
    answeredThisRound = false;
    revealToken++;
    isRevealing = false;
    btnNext.innerHTML = '<i class="fa-solid fa-forward"></i> NEXT MATCHUP';
    resultTitle.style.color = '';
    updateHud();
    loadNextRound();
    mpRefreshStandings();
    toastEl.textContent = mpState.mode === 'coop'
        ? `Co-op Showdown: hit ${mpState.targetCorrect} combined correct picks!`
        : '2-4P Showdown: 10 identical matchups — highest score wins!';
}

function mpReportPick(correct) {
    if (!mpState.active) return;
    const done = round >= ROUNDS_PER_GAME;
    const me = mpState.players[mpState.localId];
    if (me) {
        me.round = round;
        me.score = score;
        me.done = done;
    }
    mpSend('pick_update', { round, score, correct, done });
    mpRefreshStandings();
    if (done) mpCheckFinish();
}

function mpCheckFinish() {
    if (!mpState.active || mpState.finished) return;
    const remaining = mpState.playerOrder
        .map(id => mpState.players[id])
        .filter(p => p && !p.left);

    if (!remaining.length || !remaining.every(p => p.done)) return;

    mpState.finished = true;
    gameActive = false;

    const ranked = mpState.playerOrder
        .map(id => mpState.players[id])
        .filter(Boolean)
        .sort((a, b) => b.score - a.score);

    if (mpState.mode === 'coop') {
        const teamScore = mpTeamCorrectTotal();
        const maxPossible = mpState.playerOrder.length * ROUNDS_PER_GAME;
        const won = teamScore >= mpState.targetCorrect;
        if (won) runConfetti();
        window.CGMP.showResult({
            outcome: won ? 'coop-win' : 'coop-loss',
            title: won ? 'Co-op Target Cleared!' : 'Short of Team Target',
            subtitle: `Team scored ${teamScore} / ${maxPossible} correct (target: ${mpState.targetCorrect}).`,
            stats: [
                { label: 'Team Correct', value: `${teamScore} / ${maxPossible}` },
                { label: 'Target', value: String(mpState.targetCorrect) }
            ].concat(ranked.map(p => ({ label: p.name, value: `${p.score}/${ROUNDS_PER_GAME}` })))
        });
        return;
    }

    const me = mpState.players[mpState.localId] || { score, name: 'You' };
    const topScore = ranked[0] ? ranked[0].score : 0;
    const leaders = ranked.filter(p => p.score === topScore);
    let outcome = 'loss';
    let title = `${ranked[0] ? ranked[0].name : 'Rival'} Wins!`;
    if (me.score === topScore && leaders.length === 1) {
        outcome = 'win';
        title = 'Sales Showdown Champion!';
        runConfetti();
    } else if (me.score === topScore && leaders.length > 1) {
        outcome = 'draw';
        title = 'Showdown Tie!';
    }

    window.CGMP.showResult({
        outcome,
        title,
        subtitle: `You scored ${me.score} / ${ROUNDS_PER_GAME}.`,
        stats: ranked.map((p, i) => ({
            label: `#${i + 1} ${p.name}`,
            value: `${p.score} / ${ROUNDS_PER_GAME}`
        }))
    });
}

async function mpStartMatch(ctx) {
    if (mpState.batchRetryTimer) {
        clearTimeout(mpState.batchRetryTimer);
        mpState.batchRetryTimer = null;
    }
    statsModal.classList.remove('active');
    helpModal.classList.remove('active');

    const normPlayers = mpGetNormalizedPlayers(ctx);
    const localId = mpResolveLocalId(ctx);
    const playerCount = (ctx && ctx.playerCount) || normPlayers.length || 2;

    mpState.active = true;
    mpState.mode = (ctx && ctx.mode) || 'versus';
    mpState.ctx = ctx;
    mpState.localId = localId;
    mpState.players = {};
    mpState.playerOrder = [];
    mpState.pairs = null;
    mpState.targetCorrect = Math.ceil(playerCount * 7);
    mpState.finished = false;

    normPlayers.forEach(p => {
        mpState.players[p.id] = {
            id: p.id,
            name: p.name,
            round: 0,
            score: 0,
            done: false,
            left: false
        };
        mpState.playerOrder.push(p.id);
    });

    gameMode = 'showdown';
    btnModeShowdown.classList.add('active');
    btnModeEndless.classList.remove('active');
    gameActive = false;
    answeredThisRound = false;
    revealToken++;
    isRevealing = false;
    resultBox.classList.remove('visible');
    vsContainer.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:2.5rem 1rem;color:var(--ink-muted);font-weight:700;"><i class="fa-solid fa-spinner fa-spin" style="color:var(--accent);margin-right:0.5rem;"></i>Preparing synchronized 10-round matchups…</div>';
    toastEl.textContent = ctx && ctx.isHost ? 'Preparing 10-round matchups for the room…' : 'Waiting for host to broadcast matchups…';
    mpRefreshStandings();

    if (ctx && ctx.isHost) {
        if (!datasetReady && datasetPromise) {
            try {
                await Promise.race([
                    datasetPromise,
                    new Promise(resolve => setTimeout(resolve, 4000))
                ]);
            } catch (e) { /* use fallback */ }
        }
        if (!mpState.active || mpState.ctx !== ctx) return;
        const rng = (typeof ctx.rng === 'function')
            ? ctx.rng
            : (window.CGMP && typeof window.CGMP.createRng === 'function' ? window.CGMP.createRng(ctx.seed || 'vg') : Math.random);
        const pool = GAMES.length >= 10 ? GAMES : CURATED_FALLBACK_GAMES;
        const pairs = buildAuthoritativePairs(pool, rng);
        mpSend('batch', { pairs });
        mpBeginMatchWithPairs(pairs);
    } else {
        mpState.batchRetryTimer = setTimeout(() => {
            if (mpState.active && !mpState.pairs) {
                mpSend('request_batch', {});
            }
        }, 1500);
    }
}

function mpHandleMessage(type, payload, ctx, fromPeerId) {
    if (!mpState.active) return;

    if (type === 'batch' && payload && Array.isArray(payload.pairs) && payload.pairs.length) {
        if (!mpState.pairs) {
            mpBeginMatchWithPairs(payload.pairs);
        }
        return;
    }

    if (type === 'request_batch') {
        if (mpState.ctx && mpState.ctx.isHost && Array.isArray(mpState.pairs)) {
            mpSend('batch', { pairs: mpState.pairs });
        }
        return;
    }

    if (type === 'pick_update' && payload) {
        const senderId = mpResolveSenderId(fromPeerId, ctx);
        if (!mpState.players[senderId]) {
            mpState.players[senderId] = {
                id: senderId,
                name: (ctx && ctx.peerPlayer && ctx.peerPlayer.name) || 'Player',
                round: 0,
                score: 0,
                done: false,
                left: false
            };
            mpState.playerOrder.push(senderId);
        }
        const p = mpState.players[senderId];
        p.round = Number(payload.round) || 0;
        p.score = Number(payload.score) || 0;
        p.done = Boolean(payload.done);
        mpRefreshStandings();
        mpCheckFinish();
    }
}

function mpHandlePeerLeave(ctx) {
    if (!mpState.active) return;
    const remainingIds = new Set(mpGetNormalizedPlayers(ctx).map(p => p.id));
    mpState.playerOrder.forEach(id => {
        if (id !== mpState.localId && !remainingIds.has(id) && mpState.players[id]) {
            mpState.players[id].left = true;
            mpState.players[id].done = true;
        }
    });
    mpRefreshStandings();

    const aliveCount = mpState.playerOrder.filter(id => mpState.players[id] && !mpState.players[id].left).length;
    if (aliveCount < 2 && !mpState.finished) {
        mpState.finished = true;
        gameActive = false;
        if (mpState.mode === 'versus') {
            window.CGMP.showResult({
                outcome: 'win',
                title: 'Victory by Disconnect',
                subtitle: `Other players left the room. Your score: ${score}/${ROUNDS_PER_GAME}.`,
                stats: [{ label: 'Your Score', value: `${score}/${ROUNDS_PER_GAME}` }]
            });
        } else {
            const teamScore = mpTeamCorrectTotal();
            const won = teamScore >= mpState.targetCorrect;
            window.CGMP.showResult({
                outcome: won ? 'coop-win' : 'coop-loss',
                title: won ? 'Co-op Target Cleared!' : 'Teammate Disconnected',
                subtitle: `Team reached ${teamScore} / ${mpState.targetCorrect} correct before disconnecting.`,
                stats: [
                    { label: 'Team Correct', value: String(teamScore) },
                    { label: 'Target', value: String(mpState.targetCorrect) }
                ]
            });
        }
        return;
    }
    mpCheckFinish();
}

function mpExitMatch() {
    if (mpState.batchRetryTimer) {
        clearTimeout(mpState.batchRetryTimer);
        mpState.batchRetryTimer = null;
    }
    mpState.active = false;
    mpState.ctx = null;
    mpState.players = {};
    mpState.playerOrder = [];
    mpState.pairs = null;
    mpState.finished = false;
    if (GAMES.length >= 2) {
        startGame();
    }
}

if (window.CGMP && typeof window.CGMP.register === 'function') {
    window.CGMP.register({
        id: 'videogames',
        name: 'Video Game Showdown',
        href: 'wordGames/videogames.html',
        maxPlayers: 4,
        modes: [
            {
                id: 'versus',
                label: '2-4P Sales Showdown',
                desc: '10 identical video game pairs. Highest score wins!'
            },
            {
                id: 'coop',
                label: '2-4P Co-op Team Streak',
                desc: 'Combine correct picks across 10 matchups to beat the team goal!'
            }
        ],
        onStart: mpStartMatch,
        onMessage: mpHandleMessage,
        onPeerLeave: mpHandlePeerLeave,
        onExit: mpExitMatch
    });
}

// Start game
updateHud();
datasetPromise = fetchWikidataGames();
