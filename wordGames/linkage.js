// ============================================================
//  Linkage — 4x4 Trivia Connections
//  Daily + Endless + 2-4P Multiplayer (CGMP)
// ============================================================

const STORAGE_STATS = 'linkage_stats';
const STORAGE_DAILY = 'linkage_daily_state';
const STORAGE_HUB_STREAK = 'linkage_streak';
const MAX_MISTAKES = 4;
const TIER_EMOJIS = ['🟨', '🟩', '🟦', '🟪'];

// ---------------- Curated 4x4 Trivia Boards ----------------
const PUZZLES = [
    {
        id: 1,
        groups: [
            { title: 'Nintendo Handheld Consoles', items: ['Game Boy', 'DS', '3DS', 'Switch Lite'] },
            { title: 'Moons of Jupiter', items: ['Io', 'Europa', 'Ganymede', 'Callisto'] },
            { title: 'Rivers in Greek Mythology', items: ['Styx', 'Lethe', 'Acheron', 'Phlegethon'] },
            { title: 'Christopher Nolan Films', items: ['Memento', 'Inception', 'Tenet', 'Dunkirk'] }
        ]
    },
    {
        id: 2,
        groups: [
            { title: 'World Capital Cities', items: ['Canberra', 'Ottawa', 'Ankara', 'Brasília'] },
            { title: 'Noble Gases', items: ['Helium', 'Neon', 'Argon', 'Xenon'] },
            { title: 'Studio Ghibli Classics', items: ['Totoro', 'Ponyo', 'Chihiro', 'Howl'] },
            { title: 'Chess Pieces', items: ['Rook', 'Bishop', 'Knight', 'Queen'] }
        ]
    },
    {
        id: 3,
        groups: [
            { title: 'Classic Arcade Ghosts (Pac-Man)', items: ['Blinky', 'Pinky', 'Inky', 'Clyde'] },
            { title: 'Seven Wonders of the Ancient World', items: ['Colossus', 'Lighthouse', 'Mausoleum', 'Pyramids'] },
            { title: 'Programming Languages Named After People', items: ['Ada', 'Pascal', 'Haskell', 'Julia'] },
            { title: 'Card Games', items: ['Bridge', 'Rummy', 'Euchre', 'Baccarat'] }
        ]
    },
    {
        id: 4,
        groups: [
            { title: 'Layers of Earth’s Atmosphere', items: ['Troposphere', 'Stratosphere', 'Mesosphere', 'Exosphere'] },
            { title: 'Norse Mythology Realms', items: ['Asgard', 'Midgard', 'Jotunheim', 'Helheim'] },
            { title: 'Iconic Guitar Brands', items: ['Fender', 'Gibson', 'Ibanez', 'Rickenbacker'] },
            { title: 'Planets With Rings', items: ['Saturn', 'Jupiter', 'Uranus', 'Neptune'] }
        ]
    },
    {
        id: 5,
        groups: [
            { title: 'Minecraft Biomes', items: ['Taiga', 'Savanna', 'Badlands', 'Mangrove'] },
            { title: 'Shakespeare Tragedies', items: ['Hamlet', 'Othello', 'Macbeth', 'King Lear'] },
            { title: 'Units of Electrical Measurement', items: ['Volt', 'Ampere', 'Ohm', 'Watt'] },
            { title: 'Famous Detectives in Fiction', items: ['Holmes', 'Poirot', 'Marple', 'Dupin'] }
        ]
    },
    {
        id: 6,
        groups: [
            { title: 'Olympic Combat Sports', items: ['Judo', 'Boxing', 'Fencing', 'Taekwondo'] },
            { title: 'Elements Named After Planets', items: ['Uranium', 'Neptunium', 'Plutonium', 'Mercury'] },
            { title: 'Star Wars Planets', items: ['Tatooine', 'Hoth', 'Endor', 'Naboo'] },
            { title: 'Types of Pasta', items: ['Penne', 'Fusilli', 'Rigatoni', 'Farfalle'] }
        ]
    },
    {
        id: 7,
        groups: [
            { title: 'Dinosaur Genera', items: ['Velociraptor', 'Stegosaurus', 'Triceratops', 'Ankylosaurus'] },
            { title: 'Renaissance Masters', items: ['Leonardo', 'Michelangelo', 'Donatello', 'Raphael'] },
            { title: 'Major World Deserts', items: ['Sahara', 'Gobi', 'Atacama', 'Kalahari'] },
            { title: 'Classic Board Games', items: ['Risk', 'Clue', 'Catan', 'Scrabble'] }
        ]
    },
    {
        id: 8,
        groups: [
            { title: 'Egyptian Deities', items: ['Anubis', 'Osiris', 'Isis', 'Horus'] },
            { title: 'Web Browser Engines / Browsers', items: ['Chrome', 'Firefox', 'Safari', 'Opera'] },
            { title: 'Precious Gemstones', items: ['Ruby', 'Sapphire', 'Emerald', 'Diamond'] },
            { title: 'Poker Hand Rankings', items: ['Flush', 'Straight', 'Full House', 'Royal Flush'] }
        ]
    },
    {
        id: 9,
        groups: [
            { title: 'FromSoftware Games', items: ['Elden Ring', 'Sekiro', 'Bloodborne', 'Dark Souls'] },
            { title: 'Mountain Ranges', items: ['Andes', 'Rockies', 'Alps', 'Himalayas'] },
            { title: 'Orchestra String Instruments', items: ['Violin', 'Viola', 'Cello', 'Double Bass'] },
            { title: 'Blood Types (ABO)', items: ['Type A', 'Type B', 'Type AB', 'Type O'] }
        ]
    },
    {
        id: 10,
        groups: [
            { title: 'Zodiac Constellations', items: ['Aries', 'Taurus', 'Gemini', 'Leo'] },
            { title: 'Coffee Drinks', items: ['Espresso', 'Cortado', 'Macchiato', 'Americano'] },
            { title: 'Famous Shipwrecks', items: ['Titanic', 'Lusitania', 'Bismarck', 'Endurance'] },
            { title: 'Valve Video Games', items: ['Portal', 'Half-Life', 'Dota 2', 'Left 4 Dead'] }
        ]
    },
    {
        id: 11,
        groups: [
            { title: 'Bones in the Human Arm & Leg', items: ['Femur', 'Tibia', 'Humerus', 'Radius'] },
            { title: 'Pixar Feature Films', items: ['Up', 'Coco', 'Brave', 'Soul'] },
            { title: 'World Currencies', items: ['Yen', 'Rupee', 'Krone', 'Dirham'] },
            { title: 'Famous Volcanoes', items: ['Vesuvius', 'Etna', 'Krakatoa', 'Fuji'] }
        ]
    },
    {
        id: 12,
        groups: [
            { title: 'Super Mario Power-Ups', items: ['Fire Flower', 'Super Star', 'Cape Feather', 'Tanooki'] },
            { title: 'Cloud Types', items: ['Cumulus', 'Cirrus', 'Stratus', 'Nimbus'] },
            { title: 'Ancient Civilizations', items: ['Maya', 'Inca', 'Sumer', 'Carthage'] },
            { title: 'Musical Tempo Markings', items: ['Allegro', 'Adagio', 'Presto', 'Andante'] }
        ]
    },
    {
        id: 13,
        groups: [
            { title: 'Pokémon Starter Types + Electric', items: ['Fire', 'Water', 'Grass', 'Electric'] },
            { title: 'Famous Straits', items: ['Gibraltar', 'Hormuz', 'Bering', 'Malacca'] },
            { title: 'Subatomic Particles', items: ['Proton', 'Neutron', 'Electron', 'Quark'] },
            { title: 'Classic Sci-Fi Authors', items: ['Asimov', 'Clarke', 'Herbert', 'Le Guin'] }
        ]
    },
    {
        id: 14,
        groups: [
            { title: 'Landlocked Countries', items: ['Bolivia', 'Nepal', 'Austria', 'Paraguay'] },
            { title: 'Sorting Algorithms', items: ['Quicksort', 'Mergesort', 'Heapsort', 'Timsort'] },
            { title: 'Roman Emperors', items: ['Augustus', 'Nero', 'Trajan', 'Hadrian'] },
            { title: 'Cheeses of Europe', items: ['Brie', 'Gouda', 'Feta', 'Roquefort'] }
        ]
    },
    {
        id: 15,
        groups: [
            { title: 'Mars Rovers', items: ['Sojourner', 'Spirit', 'Curiosity', 'Perseverance'] },
            { title: 'Legend of Zelda Items', items: ['Hookshot', 'Ocarina', 'Master Sword', 'Boomerang'] },
            { title: 'Tectonic Plates', items: ['Pacific', 'Eurasian', 'Nazca', 'African'] },
            { title: 'Jazz Legends', items: ['Miles Davis', 'Coltrane', 'Ellington', 'Monk'] }
        ]
    },
    {
        id: 16,
        groups: [
            { title: 'Grand Slam Tennis Tournaments', items: ['Wimbledon', 'Roland Garros', 'US Open', 'Australian Open'] },
            { title: 'Metals Liquid or Soft Near Room Temp', items: ['Gallium', 'Cesium', 'Sodium', 'Potassium'] },
            { title: 'Fictional Schools', items: ['Hogwarts', 'Xavier’s', 'Starfleet', 'U.A. High'] },
            { title: 'Types of Bridges', items: ['Suspension', 'Arch', 'Truss', 'Cantilever'] }
        ]
    },
    {
        id: 17,
        groups: [
            { title: 'Island Nations', items: ['Iceland', 'Madagascar', 'Fiji', 'Malta'] },
            { title: 'Classic Fighting Game Series', items: ['Tekken', 'Street Fighter', 'Mortal Kombat', 'Soulcalibur'] },
            { title: 'Nobel Prize Categories', items: ['Physics', 'Chemistry', 'Literature', 'Peace'] },
            { title: 'Parts of a Flower', items: ['Petal', 'Sepal', 'Stamen', 'Pistil'] }
        ]
    },
    {
        id: 18,
        groups: [
            { title: 'Ocean Zones', items: ['Sunlight', 'Twilight', 'Midnight', 'Abyssal'] },
            { title: 'Famous Film Composers', items: ['Williams', 'Zimmer', 'Morricone', 'Shore'] },
            { title: 'HTTP Status Codes', items: ['200 OK', '301 Moved', '404 Not Found', '500 Error'] },
            { title: 'Greek Philosophers', items: ['Socrates', 'Plato', 'Aristotle', 'Epicurus'] }
        ]
    },
    {
        id: 19,
        groups: [
            { title: 'Esports / MOBA Maps & Modes', items: ['Summoner’s Rift', 'Dust II', 'Nuketown', 'Final Destination'] },
            { title: 'Spices from Seeds or Bark', items: ['Cinnamon', 'Cardamom', 'Cumin', 'Nutmeg'] },
            { title: 'Famous Telescopes', items: ['Hubble', 'James Webb', 'Kepler', 'Chandra'] },
            { title: 'World’s Longest Rivers', items: ['Nile', 'Amazon', 'Yangtze', 'Mississippi'] }
        ]
    },
    {
        id: 20,
        groups: [
            { title: 'Origami & Paper Crafts', items: ['Crane', 'Shuriken', 'Lotus', 'Frog'] },
            { title: 'Linux Distributions', items: ['Ubuntu', 'Fedora', 'Arch', 'Debian'] },
            { title: 'Mythical Creatures', items: ['Phoenix', 'Griffin', 'Kraken', 'Chimera'] },
            { title: 'Formula 1 Historic Circuits', items: ['Monza', 'Spa', 'Suzuka', 'Silverstone'] }
        ]
    }
];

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
    win() { this.play('win'); },
    fail() { this.play('fail'); }
};

function syncHubStreak(val) {
    if (isMpActive()) return;
    try { localStorage.setItem(STORAGE_HUB_STREAK, String(Math.max(0, Number(val) || 0))); } catch (e) { /* ignore */ }
}

// ---------------- Multiplayer State ----------------
const mpState = {
    active: false,
    mode: 'versus',
    ctx: null,
    rng: null,
    localId: 'host',
    players: {},
    playerOrder: [],
    puzzleIndex: 0,
    coopMaxMistakes: 6,
    finished: false
};

function isMpActive() {
    return Boolean(mpState.active || (window.CGMP && typeof window.CGMP.isActive === 'function' && window.CGMP.isActive()));
}

function getMaxMistakes() {
    return (mpState.active && mpState.mode === 'coop') ? mpState.coopMaxMistakes : MAX_MISTAKES;
}

// ---------------- Game State ----------------
let mode = 'daily'; // 'daily' | 'endless'
let currentPuzzle = null;
let currentPuzzleIndex = 0;
let remainingTiles = []; // { text, groupIdx }
let selectedTexts = new Set();
let solvedGroupIndices = [];
let guessHistory = []; // array of arrays of groupIdx (for emoji share grid)
let guessedSignatures = new Set();
let mistakesUsed = 0;
let hintUsed = false;
let gameOver = false;
let won = false;
let isAnimatingSubmit = false;
let endlessDeck = [];
let endlessCursor = 0;

let stats = loadStats();
syncHubStreak(stats.dailyStreak);

// ---------------- DOM ----------------
const hudStreak = document.getElementById('hud-streak');
const hudSolved = document.getElementById('hud-solved');
const hudCountdownWrap = document.getElementById('hud-countdown-wrap');
const hudCountdown = document.getElementById('hud-countdown');
const puzzleBadge = document.getElementById('puzzle-badge');
const modeDailyBtn = document.getElementById('mode-daily');
const modeEndlessBtn = document.getElementById('mode-endless');
const solvedStack = document.getElementById('solved-stack');
const lkGrid = document.getElementById('lk-grid');
const hintBanner = document.getElementById('lk-hint-banner');
const feedbackEl = document.getElementById('feedback');
const mistakeDotsEl = document.getElementById('mistake-dots');
const lkControls = document.getElementById('lk-controls');
const btnShuffle = document.getElementById('btn-shuffle');
const btnDeselect = document.getElementById('btn-deselect');
const btnHint = document.getElementById('btn-hint');
const btnSubmit = document.getElementById('btn-submit');
const endlessNextRow = document.getElementById('endless-next-row');
const btnViewResults = document.getElementById('btn-view-results');
const btnNextBoard = document.getElementById('btn-next-board');

const resultModal = document.getElementById('result-modal');
const statsModal = document.getElementById('stats-modal');
const helpModal = document.getElementById('help-modal');

// ---------------- Utilities ----------------
function todayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

function yesterdayKey() {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

function getDailyPuzzleIndex() {
    const epoch = new Date('2026-01-01T00:00:00Z').getTime();
    const now = new Date();
    const utcToday = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const days = Math.max(0, Math.floor((utcToday - epoch) / 86400000));
    return days % PUZZLES.length;
}

function getDailyNumber() {
    const epoch = new Date('2026-01-01T00:00:00Z').getTime();
    const now = new Date();
    const utcToday = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.max(1, Math.floor((utcToday - epoch) / 86400000) + 1);
}

function shuffleWithRng(arr, rng = Math.random) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

function defaultStats() {
    return { played: 0, wins: 0, dailyStreak: 0, bestStreak: 0, perfect: 0, endlessSolved: 0, lastDailyWinDate: '' };
}

function loadStats() {
    try { return { ...defaultStats(), ...JSON.parse(localStorage.getItem(STORAGE_STATS) || '{}') }; }
    catch (e) { return defaultStats(); }
}

function saveStats() {
    if (isMpActive()) return;
    try { localStorage.setItem(STORAGE_STATS, JSON.stringify(stats)); } catch (e) { /* ignore */ }
    syncHubStreak(stats.dailyStreak);
}

function saveDailyState() {
    if (mode !== 'daily' || isMpActive()) return;
    try {
        localStorage.setItem(STORAGE_DAILY, JSON.stringify({
            date: todayKey(),
            solvedGroupIndices,
            guessHistory,
            mistakesUsed,
            hintUsed,
            gameOver,
            won
        }));
    } catch (e) { /* ignore */ }
}

function loadDailyState() {
    try {
        const raw = JSON.parse(localStorage.getItem(STORAGE_DAILY) || 'null');
        if (raw && raw.date === todayKey()) return raw;
    } catch (e) { /* ignore */ }
    return null;
}

function replayAnim(el, cls) {
    if (!el || !isMotionOn()) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
}

function setFeedback(msg, tone = '') {
    feedbackEl.textContent = msg;
    feedbackEl.className = 'toast' + (tone ? ' ' + tone : '');
    if (msg) replayAnim(feedbackEl, 'toast-pop');
}

function showModal(m) { m.classList.add('active'); }
function hideModal(m) { m.classList.remove('active'); }

// ---------------- Board Loading ----------------
function loadBoard(puzzleIndex, options = {}) {
    currentPuzzleIndex = ((puzzleIndex % PUZZLES.length) + PUZZLES.length) % PUZZLES.length;
    currentPuzzle = PUZZLES[currentPuzzleIndex];
    selectedTexts.clear();
    solvedGroupIndices = Array.isArray(options.solvedGroupIndices) ? options.solvedGroupIndices.slice() : [];
    guessHistory = Array.isArray(options.guessHistory) ? options.guessHistory.slice() : [];
    guessedSignatures = new Set();
    mistakesUsed = Number(options.mistakesUsed) || 0;
    hintUsed = Boolean(options.hintUsed);
    gameOver = Boolean(options.gameOver);
    won = Boolean(options.won);
    isAnimatingSubmit = false;

    const solvedSet = new Set(solvedGroupIndices);
    const rng = options.rng || Math.random;
    const rawTiles = [];
    currentPuzzle.groups.forEach((g, gIdx) => {
        if (!solvedSet.has(gIdx)) {
            g.items.forEach(item => rawTiles.push({ text: item, groupIdx: gIdx }));
        }
    });
    remainingTiles = shuffleWithRng(rawTiles, rng);

    hintBanner.classList.remove('visible');
    hintBanner.textContent = '';
    setFeedback('');

    if (mpState.active) {
        puzzleBadge.textContent = mpState.mode === 'coop' ? 'Co-op Board' : 'MP Race';
    } else if (mode === 'daily') {
        puzzleBadge.textContent = `Daily #${getDailyNumber()}`;
    } else {
        puzzleBadge.textContent = `Board #${currentPuzzle.id}`;
    }

    renderSolvedGroups(false);
    renderGrid(true);
    renderMistakes(false);
    updateControls();
    updateHud();
}

function startDailyMode() {
    mode = 'daily';
    modeDailyBtn.classList.add('active');
    modeDailyBtn.setAttribute('aria-selected', 'true');
    modeEndlessBtn.classList.remove('active');
    modeEndlessBtn.setAttribute('aria-selected', 'false');
    hudCountdownWrap.style.display = 'inline-flex';

    const saved = loadDailyState();
    const idx = getDailyPuzzleIndex();
    if (saved) {
        loadBoard(idx, saved);
        if (saved.gameOver) {
            setFeedback(saved.won ? '✅ Daily Linkage complete! Come back tomorrow or play Endless.' : 'Daily Linkage finished. Try Endless mode!', saved.won ? 'good' : '');
        }
    } else {
        loadBoard(idx);
    }
}

function startEndlessMode() {
    mode = 'endless';
    modeEndlessBtn.classList.add('active');
    modeEndlessBtn.setAttribute('aria-selected', 'true');
    modeDailyBtn.classList.remove('active');
    modeDailyBtn.setAttribute('aria-selected', 'false');
    hudCountdownWrap.style.display = 'none';

    if (!endlessDeck.length || endlessCursor >= endlessDeck.length) {
        endlessDeck = shuffleWithRng(PUZZLES.map((_, i) => i));
        endlessCursor = 0;
    }
    loadBoard(endlessDeck[endlessCursor++]);
}

// ---------------- Rendering ----------------
function renderSolvedGroups(animateLast = false) {
    solvedStack.innerHTML = '';
    solvedGroupIndices.forEach((gIdx, idx) => {
        const g = currentPuzzle.groups[gIdx];
        const card = document.createElement('div');
        card.className = `solved-group tier-${gIdx}` + (animateLast && idx === solvedGroupIndices.length - 1 ? ' just-solved' : '');
        card.innerHTML = `
            <div class="sg-title">${g.title}</div>
            <div class="sg-items">${g.items.join(' · ')}</div>
        `;
        solvedStack.appendChild(card);
    });
}

function renderGrid(animateEnter = false, animClass = 'tile-enter') {
    lkGrid.innerHTML = '';
    remainingTiles.forEach((tile, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'lk-tile' +
            (selectedTexts.has(tile.text) ? ' selected' : '') +
            (animateEnter && isMotionOn() ? ` ${animClass}` : '');
        btn.style.setProperty('--i', String(i));
        btn.dataset.text = tile.text;
        btn.dataset.group = String(tile.groupIdx);
        btn.textContent = tile.text;
        btn.disabled = gameOver;
        btn.addEventListener('click', () => toggleTile(tile.text, btn));
        lkGrid.appendChild(btn);
    });
}

function renderMistakes(animateLost = false) {
    const maxM = getMaxMistakes();
    const left = Math.max(0, maxM - mistakesUsed);
    const existing = mistakeDotsEl.querySelectorAll('.mistake-dot');
    if (existing.length !== maxM) {
        mistakeDotsEl.innerHTML = '';
        for (let i = 0; i < maxM; i++) {
            const dot = document.createElement('span');
            dot.className = 'mistake-dot' + (i >= left ? ' used' : '');
            mistakeDotsEl.appendChild(dot);
        }
        return;
    }
    existing.forEach((dot, i) => {
        const isUsed = i >= left;
        const wasUsed = dot.classList.contains('used');
        dot.classList.remove('just-lost');
        dot.classList.toggle('used', isUsed);
        if (animateLost && isUsed && !wasUsed) {
            replayAnim(dot, 'just-lost');
        }
    });
}

function updateControls() {
    const count = selectedTexts.size;
    btnDeselect.disabled = gameOver || count === 0 || isAnimatingSubmit;
    btnSubmit.disabled = gameOver || count !== 4 || isAnimatingSubmit;
    btnShuffle.disabled = gameOver || remainingTiles.length === 0 || isAnimatingSubmit;
    btnHint.disabled = gameOver || hintUsed || remainingTiles.length === 0 || isAnimatingSubmit;

    lkControls.style.display = gameOver ? 'none' : 'flex';
    endlessNextRow.classList.toggle('visible', gameOver && !mpState.active);
    btnNextBoard.style.display = (mode === 'endless' && !mpState.active) ? 'inline-flex' : 'none';
}

function updateHud() {
    hudStreak.textContent = String(stats.dailyStreak);
    hudSolved.textContent = String(stats.wins + stats.endlessSolved);
}

// ---------------- Interaction ----------------
function toggleTile(text, btn) {
    if (gameOver || isAnimatingSubmit) return;
    if (selectedTexts.has(text)) {
        selectedTexts.delete(text);
        btn.classList.remove('selected');
        Sound.click();
    } else {
        if (selectedTexts.size >= 4) return;
        selectedTexts.add(text);
        btn.classList.add('selected');
        Sound.click();
    }
    updateControls();
}

function deselectAll() {
    if (selectedTexts.size === 0 || isAnimatingSubmit) return;
    selectedTexts.clear();
    lkGrid.querySelectorAll('.lk-tile.selected').forEach(b => b.classList.remove('selected'));
    Sound.click();
    updateControls();
}

function shuffleTiles() {
    if (gameOver || isAnimatingSubmit) return;
    remainingTiles = shuffleWithRng(remainingTiles);
    Sound.click();
    renderGrid(true, 'shuffle-pop');
}

function useHint() {
    if (gameOver || hintUsed || isAnimatingSubmit) return;
    const unsolved = currentPuzzle.groups
        .map((g, idx) => ({ g, idx }))
        .filter(x => !solvedGroupIndices.includes(x.idx));
    if (!unsolved.length) return;

    hintUsed = true;
    const pick = unsolved[0]; // easiest remaining group
    hintBanner.innerHTML = `<i class="fa-solid fa-lightbulb"></i> Hint — One remaining group is: <strong>${pick.g.title}</strong>`;
    hintBanner.classList.add('visible');
    Sound.click();

    // Gently highlight 1 tile from that group
    const tileBtn = lkGrid.querySelector(`.lk-tile[data-group="${pick.idx}"]`);
    if (tileBtn) tileBtn.classList.add('hinted');

    updateControls();
    saveDailyState();
}

function submitGuess() {
    if (gameOver || isAnimatingSubmit || selectedTexts.size !== 4) return;

    const picked = Array.from(selectedTexts);
    const sig = picked.slice().sort().join('|');
    if (guessedSignatures.has(sig)) {
        setFeedback('Already guessed that exact combination!', 'warn');
        Sound.click();
        return;
    }

    isAnimatingSubmit = true;
    updateControls();

    const selectedBtns = Array.from(lkGrid.querySelectorAll('.lk-tile.selected'));
    if (isMotionOn()) {
        selectedBtns.forEach((b, idx) => {
            b.style.setProperty('--hop', String(idx));
            replayAnim(b, 'wave-hop');
        });
    }

    const delay = isMotionOn() ? 420 : 40;
    setTimeout(() => evaluateGuess(picked, sig, selectedBtns), delay);
}

function evaluateGuess(picked, sig, selectedBtns) {
    guessedSignatures.add(sig);

    const tileMap = new Map(remainingTiles.map(t => [t.text, t.groupIdx]));
    const groupCounts = {};
    const rowGroups = picked.map(txt => {
        const g = tileMap.get(txt);
        groupCounts[g] = (groupCounts[g] || 0) + 1;
        return g;
    });
    guessHistory.push(rowGroups);

    const matchedEntry = Object.entries(groupCounts).find(([, count]) => count === 4);

    if (matchedEntry) {
        const solvedIdx = Number(matchedEntry[0]);
        selectedTexts.clear();
        solvedGroupIndices.push(solvedIdx);
        remainingTiles = remainingTiles.filter(t => t.groupIdx !== solvedIdx);
        Sound.correct();
        setFeedback(`✅ Linked: ${currentPuzzle.groups[solvedIdx].title}!`, 'good');

        if (hintBanner.classList.contains('visible')) {
            hintBanner.classList.remove('visible');
        }

        renderSolvedGroups(true);
        renderGrid(false);
        isAnimatingSubmit = false;

        if (mpState.active) {
            if (mpState.mode === 'coop') {
                mpSend('group_solved', { groupIdx: solvedIdx });
            }
            mpReportLocalState();
        }

        if (solvedGroupIndices.length === 4) {
            finishBoard(true);
        } else {
            updateControls();
            saveDailyState();
        }
        return;
    }

    // Wrong guess
    const oneAway = Object.values(groupCounts).some(c => c === 3);
    mistakesUsed++;
    Sound.wrong();
    renderMistakes(true);

    if (isMotionOn()) {
        selectedBtns.forEach(b => replayAnim(b, 'wrong-shake'));
    }

    if (mpState.active && mpState.mode === 'coop') {
        mpSend('mistake_made', { mistakesUsed });
    }

    const maxM = getMaxMistakes();
    if (mistakesUsed >= maxM) {
        setFeedback('❌ Out of mistakes! Revealing remaining groups…', 'bad');
        isAnimatingSubmit = false;
        setTimeout(() => {
            revealAllRemaining();
            finishBoard(false);
        }, 650);
    } else {
        setFeedback(oneAway ? '🔥 One away! 3 of those 4 belong together.' : '❌ Not a group — try again.', oneAway ? 'warn' : 'bad');
        setTimeout(() => {
            isAnimatingSubmit = false;
            updateControls();
            saveDailyState();
            if (mpState.active) mpReportLocalState();
        }, 420);
    }
}

function revealAllRemaining() {
    selectedTexts.clear();
    for (let i = 0; i < 4; i++) {
        if (!solvedGroupIndices.includes(i)) solvedGroupIndices.push(i);
    }
    remainingTiles = [];
    renderSolvedGroups(true);
    renderGrid(false);
}

function buildEmojiGrid() {
    return guessHistory.map(row => row.map(g => TIER_EMOJIS[g] || '⬜').join('')).join('\n');
}

function finishBoard(didWin) {
    gameOver = true;
    won = didWin;
    updateControls();
    saveDailyState();

    if (mpState.active) {
        mpHandleLocalEnd(didWin);
        return;
    }

    stats.played++;
    if (didWin) {
        if (mode === 'daily') {
            stats.wins++;
            const today = todayKey();
            if (stats.lastDailyWinDate !== today) {
                stats.dailyStreak = stats.lastDailyWinDate === yesterdayKey() ? (stats.dailyStreak + 1) : 1;
                stats.bestStreak = Math.max(stats.bestStreak, stats.dailyStreak);
                stats.lastDailyWinDate = today;
            }
        } else {
            stats.endlessSolved++;
        }
        if (mistakesUsed === 0) stats.perfect++;
        Sound.win();
        runConfetti();
    } else {
        if (mode === 'daily') stats.dailyStreak = 0;
        Sound.fail();
    }
    saveStats();
    updateHud();

    setTimeout(() => openResultModal(), 450);
}

function openResultModal() {
    const titleEl = document.getElementById('res-title');
    const subEl = document.getElementById('res-sub');
    titleEl.className = 'modal-title ' + (won ? 'win' : 'lose');
    titleEl.innerHTML = won
        ? '<i class="fa-solid fa-link"></i> Board Linked!'
        : '<i class="fa-solid fa-link-slash"></i> Out of Mistakes';
    subEl.textContent = won
        ? (mistakesUsed === 0 ? 'Flawless! Zero mistakes.' : 'All 4 trivia groups connected!')
        : 'All 4 categories have been revealed.';

    document.getElementById('share-grid-preview').textContent = buildEmojiGrid() || '🟨🟩🟦🟪';
    document.getElementById('res-mistakes').textContent = `${mistakesUsed} / ${getMaxMistakes()}`;
    document.getElementById('res-streak').textContent = String(stats.dailyStreak);
    document.getElementById('btn-modal-next').style.display = mode === 'endless' ? 'block' : 'none';
    showModal(resultModal);
}

// ---------------- Countdown ----------------
function updateCountdown() {
    const now = new Date();
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const diff = Math.max(0, tomorrow - now);
    const h = String(Math.floor(diff / 3600000)).padStart(2, '0');
    const m = String(Math.floor((diff % 3600000) / 60000)).padStart(2, '0');
    const s = String(Math.floor((diff % 60000) / 1000)).padStart(2, '0');
    hudCountdown.textContent = `${h}:${m}:${s}`;
}
setInterval(updateCountdown, 1000);
updateCountdown();

// ---------------- Stats Modal ----------------
function renderStatsModal() {
    document.getElementById('stats-played').textContent = stats.played;
    const totalWins = stats.wins + stats.endlessSolved;
    const rate = stats.played > 0 ? Math.round((totalWins / stats.played) * 100) : 0;
    document.getElementById('stats-winrate').textContent = rate + '%';
    document.getElementById('stats-streak').textContent = stats.dailyStreak;
    document.getElementById('stats-best-streak').textContent = stats.bestStreak;
    document.getElementById('stats-perfect').textContent = stats.perfect;
    document.getElementById('stats-endless').textContent = stats.endlessSolved;
}

// ---------------- Confetti ----------------
let confettiAnimId = null;
function runConfetti() {
    if (!isMotionOn()) return;
    const canvas = document.getElementById('confetti-canvas');
    if (!canvas || !resultModal) return;

    const rect = resultModal.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.style.width = rect.width + 'px';
    canvas.style.height = rect.height + 'px';
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const width = rect.width;
    const height = rect.height;

    const colors = ['#eab308', '#2e9e4f', '#2563eb', '#7c3aed', '#f97316'];
    const pieces = Array.from({ length: 100 }, () => ({
        x: Math.random() * width,
        y: Math.random() * height - height,
        size: Math.random() * 9 + 5,
        color: colors[Math.floor(Math.random() * colors.length)],
        vy: Math.random() * 120 + 80,
        vx: (Math.random() - 0.5) * 110,
        rot: Math.random() * 360,
        vrot: (Math.random() - 0.5) * 320
    }));

    let last = performance.now();
    function draw(now) {
        if (!isMotionOn() || !resultModal.classList.contains('active')) {
            confettiAnimId = null;
            ctx.clearRect(0, 0, width, height);
            return;
        }
        const dt = Math.min(100, now - last) / 1000;
        last = now;
        ctx.clearRect(0, 0, width, height);
        for (const p of pieces) {
            p.y += p.vy * dt;
            p.x += p.vx * dt;
            p.rot += p.vrot * dt;
            if (p.y > height + 20) { p.y = -20; p.x = Math.random() * width; }
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate((p.rot * Math.PI) / 180);
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
            ctx.restore();
        }
        confettiAnimId = requestAnimationFrame(draw);
    }
    if (confettiAnimId) cancelAnimationFrame(confettiAnimId);
    confettiAnimId = requestAnimationFrame(draw);
}

// ---------------- Event Wiring ----------------
modeDailyBtn.addEventListener('click', () => { if (!mpState.active) { Sound.click(); startDailyMode(); } });
modeEndlessBtn.addEventListener('click', () => { if (!mpState.active) { Sound.click(); startEndlessMode(); } });

btnShuffle.addEventListener('click', shuffleTiles);
btnDeselect.addEventListener('click', deselectAll);
btnHint.addEventListener('click', useHint);
btnSubmit.addEventListener('click', submitGuess);

btnViewResults.addEventListener('click', () => { Sound.click(); openResultModal(); });
btnNextBoard.addEventListener('click', () => { Sound.click(); startEndlessMode(); });
document.getElementById('btn-modal-next').addEventListener('click', () => {
    Sound.click();
    hideModal(resultModal);
    startEndlessMode();
});
document.getElementById('btn-close-result').addEventListener('click', () => hideModal(resultModal));
resultModal.addEventListener('click', (e) => { if (e.target === resultModal) hideModal(resultModal); });

const btnShareResult = document.getElementById('btn-share-result');
if (btnShareResult) {
    btnShareResult.addEventListener('click', async () => {
        const label = mode === 'daily' ? `Linkage Daily #${getDailyNumber()}` : `Linkage Board #${currentPuzzle.id}`;
        const text = `${label} (${won ? 'Solved' : 'Failed'} · ${mistakesUsed}/${getMaxMistakes()} mistakes)\n${buildEmojiGrid()}`;
        const shareUrl = window.location.href;
        const fullText = `${text}\n${shareUrl}`;

        const flashBtn = (msg) => {
            const orig = '<i class="fa-solid fa-share-nodes"></i> Share';
            btnShareResult.innerHTML = `<i class="fa-solid fa-check"></i> ${msg}`;
            setTimeout(() => { btnShareResult.innerHTML = orig; }, 1800);
        };

        if (navigator.share) {
            try {
                await navigator.share({ title: 'Linkage · Chromium Games', text, url: shareUrl });
                Sound.click();
                flashBtn('Shared!');
                setFeedback('🔗 Shared!', 'good');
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
            setFeedback('🔗 Share link & result copied!', 'good');
        } catch (e) { /* ignore */ }
    });
}

document.getElementById('btn-stats').addEventListener('click', () => { Sound.click(); renderStatsModal(); showModal(statsModal); });
document.getElementById('btn-close-stats').addEventListener('click', () => hideModal(statsModal));
statsModal.addEventListener('click', (e) => { if (e.target === statsModal) hideModal(statsModal); });

document.getElementById('btn-reset-stats').addEventListener('click', () => {
    if (confirm('Reset all Linkage stats?')) {
        stats = defaultStats();
        saveStats();
        updateHud();
        renderStatsModal();
    }
});

document.getElementById('btn-help').addEventListener('click', () => { Sound.click(); showModal(helpModal); });
document.getElementById('btn-close-help').addEventListener('click', () => hideModal(helpModal));
helpModal.addEventListener('click', (e) => { if (e.target === helpModal) hideModal(helpModal); });

document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return;
    if (statsModal.classList.contains('active') || helpModal.classList.contains('active') || resultModal.classList.contains('active')) {
        if (e.key === 'Escape') {
            hideModal(statsModal);
            hideModal(helpModal);
            hideModal(resultModal);
        }
        return;
    }
    if (e.key === 'Enter' && !btnSubmit.disabled) {
        e.preventDefault();
        submitGuess();
    } else if (e.key.toLowerCase() === 's' && !btnShuffle.disabled) {
        e.preventDefault();
        shuffleTiles();
    } else if (e.key === 'Escape') {
        deselectAll();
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
    list.sort((a, b) => (b.solved - a.solved) || (a.mistakes - b.mistakes));

    const rows = list.map(p => ({
        id: p.id,
        name: p.name,
        value: `${p.solved}/4 · ${p.mistakes}✗`,
        active: p.id === mpState.localId && !p.finished,
        dead: Boolean(p.left || (p.finished && !p.won))
    }));
    const status = mpState.mode === 'coop'
        ? `Co-op: ${solvedGroupIndices.length}/4 Groups · ${getMaxMistakes() - mistakesUsed} Mistakes left`
        : `Race to link all 4 groups!`;

    if (typeof window.CGMP.setStandings === 'function') {
        window.CGMP.setStandings(rows, status);
    }
}

function mpReportLocalState() {
    if (!mpState.active) return;
    const me = mpState.players[mpState.localId];
    if (me) {
        me.solved = solvedGroupIndices.length;
        me.mistakes = mistakesUsed;
        me.finished = gameOver;
        me.won = won;
    }
    mpSend('player_state', {
        solved: solvedGroupIndices.length,
        mistakes: mistakesUsed,
        finished: gameOver,
        won
    });
    mpRefreshStandings();
}

function mpCheckFinish() {
    if (!mpState.active || mpState.finished) return;
    const list = mpState.playerOrder.map(id => mpState.players[id]).filter(Boolean);
    const active = list.filter(p => !p.left);

    if (mpState.mode === 'coop') {
        if (solvedGroupIndices.length === 4 || mistakesUsed >= getMaxMistakes()) {
            mpState.finished = true;
            const ok = solvedGroupIndices.length === 4;
            if (ok) { Sound.win(); runConfetti(); } else Sound.fail();
            window.CGMP.showResult({
                outcome: ok ? 'coop-win' : 'coop-loss',
                title: ok ? 'Squad Linked the Board!' : 'Squad Out of Mistakes',
                subtitle: `${solvedGroupIndices.length}/4 groups linked · ${mistakesUsed}/${getMaxMistakes()} mistakes`,
                stats: list.map(p => ({ label: p.name, value: ok ? 'Linked ★' : 'Done' }))
            });
        }
        return;
    }

    const winner = active.find(p => p.won);
    const allDone = active.every(p => p.finished);
    if (!winner && !allDone) return;

    mpState.finished = true;
    const ranked = list.slice().sort((a, b) => {
        if (a.won !== b.won) return a.won ? -1 : 1;
        if (b.solved !== a.solved) return b.solved - a.solved;
        return a.mistakes - b.mistakes;
    });
    const top = ranked[0];
    const isMe = top && top.id === mpState.localId;
    if (isMe && top.won) { Sound.win(); runConfetti(); } else Sound.fail();

    window.CGMP.showResult({
        outcome: isMe ? 'win' : 'loss',
        title: isMe ? 'You Linked First!' : `${top ? top.name : 'Rival'} Wins!`,
        subtitle: `Your board: ${solvedGroupIndices.length}/4 groups · ${mistakesUsed} mistakes`,
        stats: ranked.map((p, i) => ({
            label: `#${i + 1} ${p.name}`,
            value: `${p.solved}/4 · ${p.mistakes} mistakes`
        }))
    });
}

function mpHandleLocalEnd(didWin) {
    mpReportLocalState();
    if (mpState.mode === 'versus' && !didWin) {
        setFeedback('Waiting for other players to finish…', 'bad');
    }
    mpCheckFinish();
}

function mpStartMatch(ctx) {
    hideModal(resultModal);
    hideModal(statsModal);
    hideModal(helpModal);

    const players = mpGetPlayers(ctx);
    const rng = (ctx && typeof ctx.rng === 'function')
        ? ctx.rng
        : (window.CGMP && typeof window.CGMP.createRng === 'function' ? window.CGMP.createRng((ctx && ctx.seed) || 'lk') : Math.random);

    mpState.active = true;
    mpState.mode = (ctx && ctx.mode) || 'versus';
    mpState.ctx = ctx;
    mpState.rng = rng;
    mpState.localId = (ctx && ctx.localId) || (players.find(p => p.isLocal)?.id) || 'host';
    mpState.players = {};
    mpState.playerOrder = [];
    mpState.coopMaxMistakes = 6;
    mpState.finished = false;
    mpState.puzzleIndex = Math.floor(rng() * PUZZLES.length);

    players.forEach(p => {
        mpState.players[p.id] = { id: p.id, name: p.name, solved: 0, mistakes: 0, finished: false, won: false, left: false };
        mpState.playerOrder.push(p.id);
    });

    hudCountdownWrap.style.display = 'none';
    loadBoard(mpState.puzzleIndex, { rng });
    mpRefreshStandings();
}

function mpHandleMessage(type, payload, ctx, fromPeerId) {
    if (!mpState.active || !payload) return;
    const senderId = fromPeerId || (ctx && ctx.isHost ? 'guest' : 'host');

    if (type === 'group_solved' && mpState.mode === 'coop' && !mpState.finished) {
        const gIdx = Number(payload.groupIdx);
        if (Number.isInteger(gIdx) && !solvedGroupIndices.includes(gIdx)) {
            solvedGroupIndices.push(gIdx);
            remainingTiles = remainingTiles.filter(t => t.groupIdx !== gIdx);
            selectedTexts.clear();
            Sound.correct();
            setFeedback(`✅ Teammate linked: ${currentPuzzle.groups[gIdx].title}!`, 'good');
            renderSolvedGroups(true);
            renderGrid(false);
            updateControls();
            mpReportLocalState();
            if (solvedGroupIndices.length === 4) finishBoard(true);
        }
        return;
    }

    if (type === 'mistake_made' && mpState.mode === 'coop' && !mpState.finished) {
        mistakesUsed = Math.max(mistakesUsed, Number(payload.mistakesUsed) || mistakesUsed + 1);
        Sound.wrong();
        renderMistakes(true);
        setFeedback(`💔 Teammate made a mistake! (${getMaxMistakes() - mistakesUsed} left)`, 'bad');
        mpRefreshStandings();
        if (mistakesUsed >= getMaxMistakes()) {
            revealAllRemaining();
            finishBoard(false);
        }
        return;
    }

    if (type === 'player_state') {
        const p = mpState.players[senderId];
        if (p) {
            p.solved = Number(payload.solved) || 0;
            p.mistakes = Number(payload.mistakes) || 0;
            p.finished = Boolean(payload.finished);
            p.won = Boolean(payload.won);
        }
        mpRefreshStandings();
        mpCheckFinish();
    }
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
    startDailyMode();
}

if (window.CGMP && typeof window.CGMP.register === 'function') {
    window.CGMP.register({
        id: 'linkage',
        name: 'Linkage',
        href: 'wordGames/linkage.html',
        maxPlayers: 4,
        modes: [
            { id: 'versus', label: '2-4P Speed Link', desc: 'Same 4×4 board — first to link all 4 groups wins!' },
            { id: 'coop', label: '2-4P Co-op Board', desc: 'Link all 4 trivia groups together with 6 shared mistakes.' }
        ],
        onStart: mpStartMatch,
        onMessage: mpHandleMessage,
        onPeerLeave: mpHandlePeerLeave,
        onExit: mpExitMatch
    });
}

// ---------------- Boot ----------------
startDailyMode();
