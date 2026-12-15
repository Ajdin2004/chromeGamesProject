// --- Video Game Showdown ---
// Guess which video game sold more copies worldwide.

const ROUNDS_PER_GAME = 10;
const TOTAL_MATCHUP_POOL = 2 * ROUNDS_PER_GAME;
const WIKIDATA_TIMEOUT_MS = 14000;

const CURATED_FALLBACK_GAMES = [
    { title: 'Minecraft', year: 2011, unitsSold: 300000000, image: '' },
    { title: 'Grand Theft Auto V', year: 2013, unitsSold: 205000000, image: '' },
    { title: 'Tetris', year: 1984, unitsSold: 100000000, image: '' },
    { title: 'Wii Sports', year: 2006, unitsSold: 82900000, image: '' },
    { title: 'PUBG: Battlegrounds', year: 2017, unitsSold: 75000000, image: '' },
    { title: 'Red Dead Redemption 2', year: 2018, unitsSold: 67000000, image: '' },
    { title: 'Mario Kart 8 Deluxe', year: 2017, unitsSold: 64270000, image: '' },
    { title: 'The Elder Scrolls V: Skyrim', year: 2011, unitsSold: 60000000, image: '' },
    { title: 'Terraria', year: 2011, unitsSold: 58700000, image: '' },
    { title: 'Super Mario Bros.', year: 1985, unitsSold: 58000000, image: '' },
    { title: 'The Witcher 3: Wild Hunt', year: 2015, unitsSold: 50000000, image: '' },
    { title: 'Overwatch', year: 2016, unitsSold: 50000000, image: '' },
    { title: 'Human: Fall Flat', year: 2016, unitsSold: 50000000, image: '' },
    { title: 'Pokemon Red', year: 1996, unitsSold: 47520000, image: '' },
    { title: 'Animal Crossing: New Horizons', year: 2020, unitsSold: 46450000, image: '' },
    { title: 'Wii Fit', year: 2007, unitsSold: 43800000, image: '' },
    { title: 'Pac-Man', year: 1980, unitsSold: 42100000, image: '' },
    { title: 'Stardew Valley', year: 2016, unitsSold: 41000000, image: '' },
    { title: 'Call of Duty: Modern Warfare', year: 2019, unitsSold: 41000000, image: '' },
    { title: 'Mario Kart Wii', year: 2008, unitsSold: 37380000, image: '' },
    { title: 'Super Smash Bros. Ultimate', year: 2018, unitsSold: 35140000, image: '' },
    { title: 'The Legend of Zelda: Breath of the Wild', year: 2017, unitsSold: 32290000, image: '' },
    { title: 'New Super Mario Bros.', year: 2006, unitsSold: 30800000, image: '' },
    { title: 'Call of Duty: Black Ops', year: 2010, unitsSold: 30720000, image: '' },
    { title: 'Cyberpunk 2077', year: 2020, unitsSold: 30000000, image: '' },
    { title: 'Hogwarts Legacy', year: 2023, unitsSold: 30000000, image: '' },
    { title: 'Borderlands 2', year: 2012, unitsSold: 29000000, image: '' },
    { title: 'Elden Ring', year: 2022, unitsSold: 28600000, image: '' },
    { title: 'Super Mario Odyssey', year: 2017, unitsSold: 28500000, image: '' },
    { title: 'Duck Hunt', year: 1984, unitsSold: 28300000, image: '' },
    { title: 'Wii Play', year: 2006, unitsSold: 28020000, image: '' },
    { title: 'Grand Theft Auto: San Andreas', year: 2004, unitsSold: 27500000, image: '' },
    { title: 'Monster Hunter: World', year: 2018, unitsSold: 27000000, image: '' },
    { title: 'FIFA 18', year: 2017, unitsSold: 26400000, image: '' },
    { title: 'God of War', year: 2018, unitsSold: 23000000, image: '' },
    { title: 'Counter-Strike: Global Offensive', year: 2012, unitsSold: 25000000, image: '' },
    { title: 'The Last of Us', year: 2013, unitsSold: 20000000, image: '' },
    { title: 'Portal 2', year: 2011, unitsSold: 15000000, image: '' },
    { title: 'Hollow Knight', year: 2017, unitsSold: 15000000, image: '' },
    { title: 'Half-Life 2', year: 2004, unitsSold: 12000000, image: '' }
];

// Sound Synthesizer
let audioCtx = null;
function initAudio() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
}

const Sound = {
    correct() {
        if (!audioCtx) return;
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523, now);
        osc.frequency.setValueAtTime(659, now + 0.1);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(now); osc.stop(now + 0.25);
    },
    wrong() {
        if (!audioCtx) return;
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.exponentialRampToValueAtTime(80, now + 0.2);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(now); osc.stop(now + 0.25);
    }
};

// Game State
let GAMES = [];
let currentPair = null;
let round = 1;
let score = 0;
let streak = 0;
let bestStreak = 0;
try { bestStreak = parseInt(localStorage.getItem('vg_best_streak') || '0', 10); } catch (e) { /* ignore */ }
let totalCorrect = 0;
let totalWrong = 0;
let answeredThisRound = false;
let gameActive = true;
let currentBatch = [];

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
// a) Wikipedia exact/redirect pageimages (pilicense=any&redirects=1)
// b) Wikipedia search ("<title> video game")
// c) /api/poster?title=... (RAWG -> Wikipedia -> Steam Store Search)
async function fetchGamePoster(title) {
    if (posterCache.has(title)) return posterCache.get(title);
    if (posterInflight.has(title)) return posterInflight.get(title);

    const task = (async () => {
        let posterUrl = null;

        // Tier A: Wikipedia exact/redirect pageimages (pilicense=any includes fair-use box art)
        try {
            const exactRes = await fetch(
                `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(title)}&prop=pageimages&pilicense=any&redirects=1&format=json&pithumbsize=600&origin=*`
            );
            if (exactRes.ok) {
                posterUrl = extractFirstWikiThumbnail(await exactRes.json());
            }
        } catch (err) { /* fall through to Tier B */ }

        // Tier B: Wikipedia search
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

        // Tier C: Backend /api/poster proxy (RAWG -> Wikipedia -> Steam Store Search)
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
const roundVal = document.getElementById('round-val');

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

    // SPARQL Query: Forces an explicit English language label (lang(?gameLabel) = "en")
    const sparqlQuery = `
        SELECT DISTINCT ?gameLabel ?year ?unitsSold ?image WHERE {
          ?game wdt:P31 wd:Q7889;                          # Instance of video game
                wdt:P2664 ?unitsSold;                      # Units sold
                rdfs:label ?gameLabel.                     # Fetch direct label

          # Force the label language strictly to English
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

        // Secondary JavaScript Filter & deduplication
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
            startGame();
        } else {
            throw new Error('Too few Wikidata game records');
        }
    } catch (err) {
        console.warn("Wikidata query failed or timed out, using curated fallback:", err);
        GAMES = CURATED_FALLBACK_GAMES.map(g => ({ ...g }));
        startGame();
    } finally {
        clearTimeout(timeoutId);
    }
}

function getRoundPair(roundNumber) {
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
    if (round >= ROUNDS_PER_GAME || currentBatch.length < 2) return;
    const nextPair = getRoundPair(round + 1);
    preloadGamePoster(nextPair.a);
    preloadGamePoster(nextPair.b);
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
    btnNext.innerHTML = '<i class="fa-solid fa-forward"></i> NEXT MATCHUP';
    resultTitle.style.color = '';

    scoreVal.textContent = score;
    streakVal.textContent = streak;
    roundVal.textContent = round;

    loadNextRound();
    toastEl.textContent = 'Which game sold more copies worldwide?';
}

function loadNextRound() {
    answeredThisRound = false;
    resultBox.classList.remove('visible');
    btnNext.disabled = true;

    currentPair = getRoundPair(round);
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
    card.appendChild(fallback);

    if (cached === null) return;

    fetchGamePoster(game.title).then(posterUrl => {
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
        { game: currentPair.a, side: 'a' },
        { game: currentPair.b, side: 'b' }
    ];

    cards.forEach(({ game, side }) => {
        const card = document.createElement('div');
        card.className = 'movie-card';
        card.id = `game-${side}`;
        card.dataset.side = side;

        attachPosterToCard(card, game);

        const title = document.createElement('div');
        title.className = 'movie-title';
        title.textContent = game.title;

        const year = document.createElement('div');
        year.className = 'movie-year';
        year.textContent = `(${game.year})`;

        card.appendChild(title);
        card.appendChild(year);

        card.addEventListener('click', () => handleGuess(side));
        vsContainer.appendChild(card);
    });

    const vsBadge = document.createElement('div');
    vsBadge.className = 'vs-badge';
    vsBadge.textContent = 'VS';
    vsContainer.insertBefore(vsBadge, vsContainer.children[1]);
}

function handleGuess(side) {
    if (!gameActive || answeredThisRound || !currentPair) return;
    initAudio();

    answeredThisRound = true;

    const picked = side === 'a' ? currentPair.a : currentPair.b;
    const other = side === 'a' ? currentPair.b : currentPair.a;
    const pickedCorrect = picked.unitsSold >= other.unitsSold;
    const isTie = picked.unitsSold === other.unitsSold;

    document.querySelectorAll('.movie-card').forEach(c => c.classList.add('disabled'));

    const pickedCard = document.getElementById(`game-${side}`);
    const otherCard = document.getElementById(`game-${isTie ? side : (side === 'a' ? 'b' : 'a')}`);

    if (isTie || pickedCorrect) {
        pickedCard.classList.add('correct');
        if (!isTie) otherCard.classList.add('wrong');
        score++;
        streak++;
        totalCorrect++;
        bestStreak = Math.max(bestStreak, streak);
        try { localStorage.setItem('vg_best_streak', bestStreak); } catch (e) { /* ignore */ }
        
        resultTitle.textContent = 'CORRECT! ✓';
        resultTitle.style.color = '';
        resultTitle.className = 'result-title correct-text';
        resultDetail.innerHTML = `<strong>${picked.title}</strong> has sold <strong>${formatCopies(picked.unitsSold)}</strong> vs <strong>${formatCopies(other.unitsSold)}</strong> for ${other.title}.`;
        Sound.correct();
    } else {
        pickedCard.classList.add('wrong');
        otherCard.classList.add('correct');
        streak = 0;
        totalWrong++;
        
        resultTitle.textContent = 'WRONG! ✗';
        resultTitle.className = 'result-title';
        resultTitle.style.color = 'var(--secondary-red)';
        resultDetail.innerHTML = `<strong>${other.title}</strong> sold more: <strong>${formatCopies(other.unitsSold)}</strong> vs <strong>${formatCopies(picked.unitsSold)}</strong> for ${picked.title}.`;
        Sound.wrong();
    }

    scoreVal.textContent = score;
    streakVal.textContent = streak;

    resultBox.classList.add('visible');
    btnNext.disabled = false;
}

btnNext.addEventListener('click', () => {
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
    roundVal.textContent = round;
    loadNextRound();
});

function endGame() {
    resultTitle.textContent = 'GAME COMPLETE!';
    resultTitle.style.color = '';
    resultTitle.className = 'result-title overall-text';
    resultDetail.innerHTML = `
        <div><strong>Final Score:</strong> ${score} / ${ROUNDS_PER_GAME}</div>
        <div><strong>Correct:</strong> ${totalCorrect} &nbsp;|&nbsp; <strong>Wrong:</strong> ${totalWrong}</div>
        <div><strong>Best Streak:</strong> ${bestStreak}</div>
    `;

    btnNext.innerHTML = '<i class="fa-solid fa-rotate-right"></i> PLAY AGAIN';
    btnNext.disabled = false;

    toastEl.textContent = 'Great job! Tap PLAY AGAIN to start a new game.';
}

// Start game
fetchWikidataGames();

// --- Help Modal ---
const helpModal = document.getElementById('help-modal');
document.getElementById('help-btn').addEventListener('click', () => helpModal.classList.add('active'));
document.getElementById('help-close').addEventListener('click', () => helpModal.classList.remove('active'));
helpModal.addEventListener('click', e => { if (e.target === helpModal) helpModal.classList.remove('active'); });
