// --- Video Game Showdown ---
// Guess which video game sold more copies worldwide.

const ROUNDS_PER_GAME = 10;
const TOTAL_MATCHUP_POOL = 2 * ROUNDS_PER_GAME;
const RAWG_TIMEOUT_MS = 9000;
const VG_RAWG_CACHE_KEY = 'vg_rawg_cache_v2';
const VG_CLASSIC_DAILY_KEY = 'gamesdle_classic_daily_v1';
const VG_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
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
    { title: 'Half-Life 2', year: 2004, unitsSold: 12000000, image: '', platform: 'PC' },
    { title: 'Mario Kart DS', year: 2005, unitsSold: 23600000, image: '', platform: 'Nintendo DS' },
    { title: 'Super Mario Land', year: 1989, unitsSold: 18140000, image: '', platform: 'Game Boy' },
    { title: 'Super Mario World', year: 1990, unitsSold: 20610000, image: '', platform: 'SNES' },
    { title: 'Super Mario 64', year: 1996, unitsSold: 11910000, image: '', platform: 'Nintendo 64' },
    { title: 'Super Mario Galaxy', year: 2007, unitsSold: 12800000, image: '', platform: 'Nintendo Wii' },
    { title: 'Super Mario Bros. 3', year: 1988, unitsSold: 17280000, image: '', platform: 'NES' },
    { title: 'New Super Mario Bros. Wii', year: 2009, unitsSold: 30320000, image: '', platform: 'Nintendo Wii' },
    { title: 'Pokemon Gold and Silver', year: 1999, unitsSold: 23730000, image: '', platform: 'Game Boy Color' },
    { title: 'Pokemon Diamond and Pearl', year: 2006, unitsSold: 17670000, image: '', platform: 'Nintendo DS' },
    { title: 'Pokemon Ruby and Sapphire', year: 2002, unitsSold: 16220000, image: '', platform: 'Game Boy Advance' },
    { title: 'Pokemon Sword and Shield', year: 2019, unitsSold: 26440000, image: '', platform: 'Nintendo Switch' },
    { title: 'Pokemon Scarlet and Violet', year: 2022, unitsSold: 25690000, image: '', platform: 'Nintendo Switch' },
    { title: 'Pokemon Sun and Moon', year: 2016, unitsSold: 16320000, image: '', platform: 'Nintendo 3DS' },
    { title: 'Pokemon Black and White', year: 2010, unitsSold: 15640000, image: '', platform: 'Nintendo DS' },
    { title: 'The Legend of Zelda: Tears of the Kingdom', year: 2023, unitsSold: 21040000, image: '', platform: 'Nintendo Switch' },
    { title: 'The Legend of Zelda: Ocarina of Time', year: 1998, unitsSold: 7600000, image: '', platform: 'Nintendo 64' },
    { title: 'The Legend of Zelda: Twilight Princess', year: 2006, unitsSold: 8850000, image: '', platform: 'Wii / GameCube' },
    { title: 'Mario Kart 7', year: 2011, unitsSold: 18990000, image: '', platform: 'Nintendo 3DS' },
    { title: 'Wii Sports Resort', year: 2009, unitsSold: 33140000, image: '', platform: 'Nintendo Wii' },
    { title: 'Wii Fit Plus', year: 2009, unitsSold: 21130000, image: '', platform: 'Nintendo Wii' },
    { title: 'Nintendogs', year: 2005, unitsSold: 23960000, image: '', platform: 'Nintendo DS' },
    { title: 'Brain Age', year: 2005, unitsSold: 19010000, image: '', platform: 'Nintendo DS' },
    { title: 'Super Smash Bros. Brawl', year: 2008, unitsSold: 13320000, image: '', platform: 'Nintendo Wii' },
    { title: 'Super Smash Bros. Melee', year: 2001, unitsSold: 7410000, image: '', platform: 'GameCube' },
    { title: 'Ring Fit Adventure', year: 2019, unitsSold: 15380000, image: '', platform: 'Nintendo Switch' },
    { title: 'Splatoon 2', year: 2017, unitsSold: 13600000, image: '', platform: 'Nintendo Switch' },
    { title: 'Splatoon 3', year: 2022, unitsSold: 11960000, image: '', platform: 'Nintendo Switch' },
    { title: 'Grand Theft Auto IV', year: 2008, unitsSold: 25000000, image: '', platform: 'Multi-platform' },
    { title: 'Grand Theft Auto: Vice City', year: 2002, unitsSold: 17500000, image: '', platform: 'Multi-platform' },
    { title: 'Grand Theft Auto III', year: 2001, unitsSold: 14500000, image: '', platform: 'Multi-platform' },
    { title: 'Red Dead Redemption', year: 2010, unitsSold: 23000000, image: '', platform: 'Multi-platform' },
    { title: 'Call of Duty: Modern Warfare 3', year: 2011, unitsSold: 30710000, image: '', platform: 'Multi-platform' },
    { title: 'Call of Duty: Black Ops II', year: 2012, unitsSold: 31000000, image: '', platform: 'Multi-platform' },
    { title: 'Call of Duty: Black Ops III', year: 2015, unitsSold: 43000000, image: '', platform: 'Multi-platform' },
    { title: 'Call of Duty: Ghosts', year: 2013, unitsSold: 28980000, image: '', platform: 'Multi-platform' },
    { title: 'Call of Duty: Modern Warfare 2', year: 2009, unitsSold: 25020000, image: '', platform: 'Multi-platform' },
    { title: 'Diablo III', year: 2012, unitsSold: 30000000, image: '', platform: 'Multi-platform' },
    { title: 'StarCraft', year: 1998, unitsSold: 11000000, image: '', platform: 'PC' },
    { title: 'World of Warcraft', year: 2004, unitsSold: 14000000, image: '', platform: 'PC' },
    { title: 'The Sims', year: 2000, unitsSold: 11240000, image: '', platform: 'PC' },
    { title: 'The Sims 2', year: 2004, unitsSold: 13000000, image: '', platform: 'PC' },
    { title: 'The Sims 3', year: 2009, unitsSold: 10000000, image: '', platform: 'PC' },
    { title: 'Fallout 4', year: 2015, unitsSold: 25000000, image: '', platform: 'Multi-platform' },
    { title: 'Fallout: New Vegas', year: 2010, unitsSold: 12000000, image: '', platform: 'Multi-platform' },
    { title: 'The Elder Scrolls IV: Oblivion', year: 2006, unitsSold: 9500000, image: '', platform: 'Multi-platform' },
    { title: 'The Elder Scrolls III: Morrowind', year: 2002, unitsSold: 4000000, image: '', platform: 'PC / Xbox' },
    { title: 'Dark Souls III', year: 2016, unitsSold: 10000000, image: '', platform: 'Multi-platform' },
    { title: 'Sekiro: Shadows Die Twice', year: 2019, unitsSold: 10000000, image: '', platform: 'Multi-platform' },
    { title: 'Bloodborne', year: 2015, unitsSold: 7460000, image: '', platform: 'PlayStation 4' },
    { title: 'Baldur\'s Gate 3', year: 2023, unitsSold: 15000000, image: '', platform: 'Multi-platform' },
    { title: 'Palworld', year: 2024, unitsSold: 15000000, image: '', platform: 'PC / Xbox' },
    { title: 'Helldivers 2', year: 2024, unitsSold: 12000000, image: '', platform: 'PC / PlayStation 5' },
    { title: 'Black Myth: Wukong', year: 2024, unitsSold: 20000000, image: '', platform: 'PC / PlayStation 5' },
    { title: 'Spider-Man', year: 2018, unitsSold: 20000000, image: '', platform: 'PlayStation / PC' },
    { title: 'Marvel\'s Spider-Man 2', year: 2023, unitsSold: 11000000, image: '', platform: 'PlayStation 5' },
    { title: 'Horizon Zero Dawn', year: 2017, unitsSold: 24300000, image: '', platform: 'PlayStation / PC' },
    { title: 'God of War Ragnarok', year: 2022, unitsSold: 15000000, image: '', platform: 'PlayStation / PC' },
    { title: 'Ghost of Tsushima', year: 2020, unitsSold: 13000000, image: '', platform: 'PlayStation / PC' },
    { title: 'Uncharted 4: A Thief\'s End', year: 2016, unitsSold: 16000000, image: '', platform: 'PlayStation / PC' },
    { title: 'The Last of Us Part II', year: 2020, unitsSold: 10000000, image: '', platform: 'PlayStation 4 / 5' },
    { title: 'Gran Turismo 3: A-Spec', year: 2001, unitsSold: 14890000, image: '', platform: 'PlayStation 2' },
    { title: 'Gran Turismo 4', year: 2004, unitsSold: 11760000, image: '', platform: 'PlayStation 2' },
    { title: 'Final Fantasy VII', year: 1997, unitsSold: 14400000, image: '', platform: 'PlayStation / Multi' },
    { title: 'Final Fantasy XV', year: 2016, unitsSold: 10000000, image: '', platform: 'Multi-platform' },
    { title: 'Resident Evil 5', year: 2009, unitsSold: 14500000, image: '', platform: 'Multi-platform' },
    { title: 'Resident Evil 7: Biohazard', year: 2017, unitsSold: 13700000, image: '', platform: 'Multi-platform' },
    { title: 'Resident Evil 2', year: 2019, unitsSold: 14200000, image: '', platform: 'Multi-platform' },
    { title: 'Resident Evil Village', year: 2021, unitsSold: 10500000, image: '', platform: 'Multi-platform' },
    { title: 'Monster Hunter: Rise', year: 2021, unitsSold: 15400000, image: '', platform: 'Multi-platform' },
    { title: 'Street Fighter II', year: 1991, unitsSold: 15500000, image: '', platform: 'Arcade / SNES' },
    { title: 'Mortal Kombat 11', year: 2019, unitsSold: 15000000, image: '', platform: 'Multi-platform' },
    { title: 'Tekken 7', year: 2017, unitsSold: 12000000, image: '', platform: 'Multi-platform' },
    { title: 'Sonic the Hedgehog', year: 1991, unitsSold: 15000000, image: '', platform: 'Sega Genesis' },
    { title: 'Doom', year: 1993, unitsSold: 3500000, image: '', platform: 'PC' },
    { title: 'Half-Life', year: 1998, unitsSold: 9300000, image: '', platform: 'PC' },
    { title: 'Garry\'s Mod', year: 2006, unitsSold: 25500000, image: '', platform: 'PC' },
    { title: 'Rust', year: 2018, unitsSold: 16000000, image: '', platform: 'PC / Console' },
    { title: 'Phasmophobia', year: 2020, unitsSold: 20000000, image: '', platform: 'PC / Console' },
    { title: 'Among Us', year: 2018, unitsSold: 18000000, image: '', platform: 'Multi-platform' },
    { title: 'Undertale', year: 2015, unitsSold: 5000000, image: '', platform: 'Multi-platform' },
    { title: 'Celeste', year: 2018, unitsSold: 2000000, image: '', platform: 'Multi-platform' },
    { title: 'Cuphead', year: 2017, unitsSold: 6000000, image: '', platform: 'Multi-platform' },
    { title: 'Hades', year: 2020, unitsSold: 5000000, image: '', platform: 'Multi-platform' },
    { title: 'BioShock', year: 2007, unitsSold: 4000000, image: '', platform: 'Multi-platform' },
    { title: 'Mass Effect 2', year: 2010, unitsSold: 5000000, image: '', platform: 'Multi-platform' },
    { title: 'Halo 3', year: 2007, unitsSold: 14500000, image: '', platform: 'Xbox 360' },
    { title: 'Halo: Reach', year: 2010, unitsSold: 9800000, image: '', platform: 'Xbox 360' },
    { title: 'Metal Gear Solid', year: 1998, unitsSold: 7000000, image: '', platform: 'PlayStation' },
    { title: 'Shadow of the Colossus', year: 2005, unitsSold: 2700000, image: '', platform: 'PlayStation 2' },
    { title: 'It Takes Two', year: 2021, unitsSold: 20000000, image: '', platform: 'Multi-platform' },
    { title: 'Rocket League', year: 2015, unitsSold: 10500000, image: '', platform: 'Multi-platform' },
    { title: 'Left 4 Dead 2', year: 2009, unitsSold: 12000000, image: '', platform: 'PC / Xbox 360' },
    { title: 'Civilization VI', year: 2016, unitsSold: 11000000, image: '', platform: 'Multi-platform' },
    { title: 'Valheim', year: 2021, unitsSold: 12000000, image: '', platform: 'PC / Xbox' },
    { title: 'Dead by Daylight', year: 2016, unitsSold: 10000000, image: '', platform: 'Multi-platform' },
    { title: 'Subnautica', year: 2018, unitsSold: 6000000, image: '', platform: 'Multi-platform' },
    { title: 'Persona 5', year: 2016, unitsSold: 7200000, image: '', platform: 'Multi-platform' },
    { title: 'Chrono Trigger', year: 1995, unitsSold: 3500000, image: '', platform: 'SNES / Multi' },
    { title: 'Kingdom Hearts', year: 2002, unitsSold: 6400000, image: '', platform: 'PlayStation 2' },
    { title: 'Assassin\'s Creed IV: Black Flag', year: 2013, unitsSold: 15000000, image: '', platform: 'Multi-platform' },
    { title: 'Assassin\'s Creed II', year: 2009, unitsSold: 9000000, image: '', platform: 'Multi-platform' },
    { title: 'Far Cry 3', year: 2012, unitsSold: 10000000, image: '', platform: 'Multi-platform' },
    { title: 'Far Cry 5', year: 2018, unitsSold: 10000000, image: '', platform: 'Multi-platform' },
    { title: 'Watch Dogs', year: 2014, unitsSold: 10000000, image: '', platform: 'Multi-platform' },
    { title: 'Tom Clancy\'s Rainbow Six Siege', year: 2015, unitsSold: 25000000, image: '', platform: 'Multi-platform' },
    { title: 'Euro Truck Simulator 2', year: 2012, unitsSold: 13000000, image: '', platform: 'PC' },
    { title: 'DayZ', year: 2018, unitsSold: 10000000, image: '', platform: 'PC / Console' },
    { title: 'No Man\'s Sky', year: 2016, unitsSold: 10000000, image: '', platform: 'Multi-platform' }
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
const VG_RANKS = [
    { name: 'Rookie', minXp: 0, icon: 'fa-seedling' },
    { name: 'Challenger', minXp: 250, icon: 'fa-gamepad' },
    { name: 'Historian', minXp: 700, icon: 'fa-clock-rotate-left' },
    { name: 'Collector', minXp: 1400, icon: 'fa-gem' },
    { name: 'Legend', minXp: 2500, icon: 'fa-crown' }
];

const VG_CATEGORIES = {
    sales: { id: 'sales', label: 'What Game Has Higher Worldwide Sales', icon: 'fa-sack-dollar', css: 'cat-sales' },
    metacritic: { id: 'metacritic', label: 'Which Game Has a Higher Metacritic Score', icon: 'fa-star', css: 'cat-metacritic' },
    older: { id: 'older', label: 'Which Game Was Released Earlier (Older)', icon: 'fa-hourglass-start', css: 'cat-older' },
    newer: { id: 'newer', label: 'Which Game Was Released More Recently', icon: 'fa-rocket', css: 'cat-newer' }
};

function getRankInfo(xp) {
    let idx = 0;
    for (let i = 0; i < VG_RANKS.length; i++) {
        if (xp >= VG_RANKS[i].minXp) idx = i;
    }
    const current = VG_RANKS[idx];
    const next = VG_RANKS[idx + 1] || null;
    const progress = next
        ? Math.min(100, Math.round(((xp - current.minXp) / (next.minXp - current.minXp)) * 100))
        : 100;
    return { index: idx, name: current.name, icon: current.icon, current, next, progress, xp };
}

function defaultStats() {
    return { played: 0, wins: 0, totalCorrect: 0, totalWrong: 0, bestStreak: 0, xp: 0 };
}

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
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

function loadStats() {
    const base = defaultStats();
    try {
        const parsed = JSON.parse(localStorage.getItem(VG_STATS_KEY) || '{}');
        if (parsed && typeof parsed === 'object') {
            base.played = sanitizeNonNegInt(parsed.played);
            base.wins = sanitizeNonNegInt(parsed.wins);
            base.totalCorrect = sanitizeNonNegInt(parsed.totalCorrect);
            base.totalWrong = sanitizeNonNegInt(parsed.totalWrong);
            base.bestStreak = sanitizeNonNegInt(parsed.bestStreak);
            base.xp = sanitizeNonNegInt(parsed.xp);
        }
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
let gameMode = 'classic'; // 'classic' | 'pixel' | 'showdown' | 'endless'
let currentBatch = [];
let currentCategory = 'sales'; // 'sales' | 'metacritic' | 'older' | 'newer'
let lastSpotlightKey = '';
let spotlightToken = 0;
let spotlightCleanup = null;
let isBossRound = false;
let roundHistory = []; // array of 'win' | 'loss'
let runXpGained = 0;
let usedPairKeys = new Set();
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

// 2-tier cached poster lookup:
// a) /api/poster?title=...&year=... (RAWG API -> Steam -> Wikipedia video game search)
// b) Client-side Wikipedia "<title> video game" fallback (if /api/poster is unreachable)
function getPosterCacheKey(title, year) {
    return year ? `${title}::${year}` : title;
}

async function fetchGamePoster(title, year) {
    const cacheKey = getPosterCacheKey(title, year);
    if (posterCache.has(cacheKey)) return posterCache.get(cacheKey);
    if (posterInflight.has(cacheKey)) return posterInflight.get(cacheKey);

    const task = (async () => {
        let posterUrl = null;

        try {
            const yearParam = year ? `&year=${encodeURIComponent(year)}` : '';
            const proxyRes = await fetch(`/api/poster?title=${encodeURIComponent(title)}${yearParam}`);
            if (proxyRes.ok) {
                const proxyData = await proxyRes.json();
                if (proxyData && proxyData.posterUrl) {
                    posterUrl = proxyData.posterUrl;
                }
            }
        } catch (err) { /* fall through to Wikipedia video game search */ }

        if (!posterUrl) {
            try {
                const searchRes = await fetch(
                    `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(title + ' video game')}&gsrlimit=3&prop=pageimages&pilicense=any&format=json&pithumbsize=600&origin=*`
                );
                if (searchRes.ok) {
                    posterUrl = extractFirstWikiThumbnail(await searchRes.json());
                }
            } catch (err) { /* ignore */ }
        }

        posterCache.set(cacheKey, posterUrl);
        if (posterUrl) preloadImageUrl(posterUrl);
        return posterUrl;
    })();

    posterInflight.set(cacheKey, task);
    try {
        return await task;
    } finally {
        posterInflight.delete(cacheKey);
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
const challengeChip = document.getElementById('challenge-chip');
const rankChip = document.getElementById('rank-chip');
const progressTrack = document.getElementById('progress-track');
const btnModeClassic = document.getElementById('btn-mode-classic');
const btnModeShowdown = document.getElementById('btn-mode-showdown');
const btnModeEndless = document.getElementById('btn-mode-endless');
const btnModePixel = document.getElementById('btn-mode-pixel');
const vgWorkspaceEl = document.querySelector('.vg-workspace');
const roundInfoEl = document.querySelector('.round-info');
const classicStageEl = document.getElementById('classic-stage');
const classicGuessesLeftEl = document.getElementById('classic-guesses-left');
const classicInput = document.getElementById('classic-input');
const classicDropdown = document.getElementById('classic-dropdown');
const btnClassicGuess = document.getElementById('btn-classic-guess');
const btnClassicGiveUp = document.getElementById('btn-classic-giveup');
const classicDailyBarEl = document.getElementById('classic-daily-bar');
const classicDailyStatusEl = document.getElementById('classic-daily-status');
const btnClassicViewResult = document.getElementById('btn-classic-view-result');
const classicRowsEl = document.getElementById('classic-rows');
const pixelStageEl = document.getElementById('pixel-stage');
const pixelFrameEl = document.querySelector('.pixel-frame');
const pixelCanvas = document.getElementById('pixel-canvas');
const pixelClarityEl = document.getElementById('pixel-clarity');
const pixelGuessesLeftEl = document.getElementById('pixel-guesses-left');
const pixelHintsEl = document.getElementById('pixel-hints');
const pixelInput = document.getElementById('pixel-input');
const pixelDropdown = document.getElementById('pixel-dropdown');
const btnPixelGuess = document.getElementById('btn-pixel-guess');
const btnPixelSkip = document.getElementById('btn-pixel-skip');
const pixelGuessesListEl = document.getElementById('pixel-guesses-list');
const pixelResultEl = document.getElementById('pixel-result');
const pixelResultTitleEl = document.getElementById('pixel-result-title');
const pixelResultDetailEl = document.getElementById('pixel-result-detail');
const btnPixelNext = document.getElementById('btn-pixel-next');
const dleEndModal = document.getElementById('dle-end-modal');
const dleEndBadge = document.getElementById('dle-end-badge');
const dleEndImg = document.getElementById('dle-end-img');
const dleEndTitle = document.getElementById('dle-end-title');
const dleEndMeta = document.getElementById('dle-end-meta');
const dleEndSummary = document.getElementById('dle-end-summary');
const dleEndCountdown = document.getElementById('dle-end-countdown');
const btnDleEndNext = document.getElementById('btn-dle-end-next');
const btnDleEndSwitch = document.getElementById('btn-dle-end-switch');
const btnDleEndClose = document.getElementById('btn-dle-end-close');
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
    return String(title || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}

function getPlatformHint(game) {
    if (game.platform) return game.platform;
    if (Array.isArray(game.platforms) && game.platforms.length) {
        return game.platforms.slice(0, 3).join(' / ');
    }
    const key = normalizeGameTitle(game.title);
    if (PLATFORM_HINTS[key]) return PLATFORM_HINTS[key];
    if (key.includes('wii')) return 'Nintendo Wii';
    if (key.includes('mario') || key.includes('zelda') || key.includes('pokemon')) return 'Nintendo';
    return 'Multi-platform';
}

function inferFallbackGenres(title) {
    const k = normalizeGameTitle(title);
    if (!k) return ['Action'];
    if (/\b(mario kart|gran turismo|forza|need for speed)\b/.test(k)) return ['Racing'];
    if (/\b(wii sports|wii fit|fifa|rocket league|ring fit|nba|madden)\b/.test(k)) return ['Sports'];
    if (/\b(smash bros|street fighter|mortal kombat|tekken)\b/.test(k)) return ['Fighting', 'Action'];
    if (/\b(tetris|portal|brain age|human fall flat)\b/.test(k)) return ['Puzzle'];
    if (/\b(starcraft|civilization)\b/.test(k)) return ['Strategy'];
    if (/\b(the sims|animal crossing|stardew valley|euro truck|nintendogs|garry s mod)\b/.test(k)) return ['Simulation'];
    if (/\b(pac man|duck hunt)\b/.test(k)) return ['Arcade'];
    if (/\b(super mario|sonic|celeste|cuphead|hollow knight)\b/.test(k)) return ['Platformer', 'Action'];
    if (/\b(pokemon|final fantasy|persona|chrono trigger|kingdom hearts|diablo|world of warcraft|baldur s gate|elden ring|dark souls|bloodborne|fallout|elder scrolls|witcher|cyberpunk|hogwarts|mass effect|undertale|monster hunter|palworld)\b/.test(k)) {
        return ['RPG', 'Action'];
    }
    if (/\b(call of duty|halo|doom|half life|counter strike|overwatch|pubg|splatoon|left 4 dead|rainbow six|borderlands|far cry|bioshock|helldivers|dayz|rust)\b/.test(k)) {
        return ['Shooter', 'Action'];
    }
    if (/\b(among us|wii play|phasmophobia|dead by daylight)\b/.test(k)) return ['Indie', 'Action'];
    if (/\b(minecraft|terraria|valheim|subnautica|no man s sky)\b/.test(k)) return ['Adventure', 'Indie'];
    return ['Action', 'Adventure'];
}

function deduplicateGames(rawGames) {
    const byKey = new Map();
    const maxValidYear = new Date().getFullYear() + 1;

    for (const item of rawGames) {
        const key = normalizeGameTitle(item.title);
        if (!key) continue;

        const year = Number.isFinite(item.year) && item.year >= 1970 && item.year <= maxValidYear ? item.year : 2020;
        const existing = byKey.get(key);
        if (!existing) {
            byKey.set(key, {
                ...item,
                year,
                unitsSold: Number.isFinite(item.unitsSold) ? item.unitsSold : 0,
                metacritic: Number.isFinite(item.metacritic) ? item.metacritic : null,
                rating: Number.isFinite(item.rating) ? item.rating : null,
                added: Number.isFinite(item.added) ? item.added : 0,
                genres: Array.isArray(item.genres) && item.genres.length ? item.genres : inferFallbackGenres(item.title),
                hasRawgGenres: Array.isArray(item.genres) && item.genres.length > 0,
                platforms: Array.isArray(item.platforms) ? item.platforms : [],
                esrb: item.esrb || '',
                backgroundImage: item.backgroundImage || '',
                screenshots: Array.isArray(item.screenshots) ? item.screenshots : []
            });
            continue;
        }

        if (Number.isFinite(item.unitsSold) && item.unitsSold > (existing.unitsSold || 0)) {
            existing.unitsSold = item.unitsSold;
        }
        if (year < existing.year) existing.year = year;
        if (!existing.image && item.image) existing.image = item.image;
        if (!existing.platform && item.platform) existing.platform = item.platform;
        if (!existing.rawgId && item.rawgId) existing.rawgId = item.rawgId;
        if (!existing.metacritic && Number.isFinite(item.metacritic)) existing.metacritic = item.metacritic;
        if (!existing.rating && Number.isFinite(item.rating)) existing.rating = item.rating;
        if (Number.isFinite(item.added) && item.added > (existing.added || 0)) existing.added = item.added;
        if ((!existing.hasRawgGenres) && Array.isArray(item.genres) && item.genres.length) {
            existing.genres = item.genres;
            existing.hasRawgGenres = true;
        }
        if ((!existing.platforms || !existing.platforms.length) && Array.isArray(item.platforms) && item.platforms.length) {
            existing.platforms = item.platforms;
        }
        if (!existing.esrb && item.esrb) existing.esrb = item.esrb;
        if (!existing.backgroundImage && item.backgroundImage) existing.backgroundImage = item.backgroundImage;
        if ((!existing.screenshots || !existing.screenshots.length) && Array.isArray(item.screenshots) && item.screenshots.length) {
            existing.screenshots = item.screenshots;
        }
    }

    return Array.from(byKey.values());
}

function createStyledFallbackCard(title, year) {
    const cardContainer = document.createElement('div');
    cardContainer.className = 'poster fallback-poster';
    cardContainer.innerHTML = `
        <i class="fa-solid fa-gamepad fallback-icon"></i>
        <div class="fallback-title">${escapeHtml(title)}</div>
        <div class="fallback-year">(${escapeHtml(year)})</div>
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

function loadCachedRawgGames() {
    try {
        const raw = localStorage.getItem(VG_RAWG_CACHE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || !Array.isArray(parsed.games) || !parsed.games.length) return null;
        const fresh = (Date.now() - (parsed.ts || 0)) < VG_CACHE_TTL_MS;
        return { games: parsed.games, fresh };
    } catch (e) {
        return null;
    }
}

function saveCachedRawgGames(games) {
    try {
        localStorage.setItem(VG_RAWG_CACHE_KEY, JSON.stringify({ ts: Date.now(), games }));
    } catch (e) { /* ignore quota */ }
}

async function fetchWikidataGames() {
    // 1. Start INSTANTLY with curated list merged with any cached RAWG games
    const cached = loadCachedRawgGames();
    const initialPool = cached && cached.games.length
        ? deduplicateGames(CURATED_FALLBACK_GAMES.concat(cached.games))
        : deduplicateGames(CURATED_FALLBACK_GAMES);

    GAMES = initialPool;
    datasetReady = true;
    applyModeVisibility(gameMode);
    if (!mpState.active) {
        if (gameMode === 'classic') startClassicRound();
        else if (gameMode === 'pixel') startPixelRound();
        else startGame();
    }

    // If RAWG cache is still fresh (<24h), skip network completely
    if (cached && cached.fresh) return;

    // 2. Fetch primary video game dataset from RAWG API proxy
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), RAWG_TIMEOUT_MS);

    try {
        const response = await fetch('/api/rawg-games?pages=5', { signal: controller.signal });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const data = await response.json();
        const remoteGames = Array.isArray(data && data.games) ? data.games : [];

        if (remoteGames.length >= 10) {
            saveCachedRawgGames(remoteGames);
            GAMES = deduplicateGames(CURATED_FALLBACK_GAMES.concat(remoteGames));
            if (gameMode === 'pixel' && (!pixelTarget || !pixelTarget.screenshots || pixelTarget.screenshots.length < 2)) {
                startPixelRound();
            } else if (gameMode === 'classic' && !classicGameOver && classicGuesses.length === 0) {
                startClassicRound();
            }
        }
    } catch (err) {
        console.warn('RAWG dataset refresh skipped:', err);
    } finally {
        clearTimeout(timeoutId);
    }
}

function hasMetacriticPool() {
    let count = 0;
    for (const g of GAMES) {
        if (Number.isFinite(g.metacritic) && g.metacritic > 0) {
            count++;
            if (count >= 6) return true;
        }
    }
    return false;
}

function pickCategoryForRound(roundNumber) {
    if (mpState.active) return 'sales';
    const mcReady = hasMetacriticPool();
    if (gameMode === 'showdown') {
        const pattern = mcReady
            ? ['sales', 'metacritic', 'older', 'sales', 'newer', 'metacritic', 'older', 'sales', 'metacritic', 'sales']
            : ['sales', 'older', 'sales', 'newer', 'sales', 'older', 'newer', 'sales', 'older', 'sales'];
        return pattern[(roundNumber - 1) % pattern.length];
    }
    const cycle = mcReady
        ? ['sales', 'metacritic', 'older', 'newer']
        : ['sales', 'older', 'sales', 'newer'];
    return cycle[(roundNumber - 1) % cycle.length];
}

function getMetricValue(game, category) {
    if (category === 'sales') return game.unitsSold || 0;
    if (category === 'metacritic') return game.metacritic || 0;
    return game.year || 2020;
}

function isMetricWinner(aVal, bVal, category) {
    if (category === 'older') return aVal <= bVal;
    return aVal >= bVal;
}

function formatMetricValue(value, category) {
    if (category === 'sales') return formatCopies(value);
    if (category === 'metacritic') return `${Math.round(value)} / 100`;
    return `${Math.round(value)}`;
}

function formatMetricDelta(aVal, bVal, category) {
    const diff = Math.abs(aVal - bVal);
    if (category === 'sales') {
        if (diff >= 1_000_000) return `+${(diff / 1_000_000).toFixed(1)}M`;
        if (diff >= 1_000) return `+${Math.round(diff / 1_000)}K`;
        return `+${Math.round(diff)}`;
    }
    if (category === 'metacritic') {
        return `+${Math.round(diff)} pts`;
    }
    return `${diff} yr${diff === 1 ? '' : 's'}`;
}

function isRazorThin(aVal, bVal, category) {
    if (aVal === bVal) return true;
    if (category === 'sales') {
        const hi = Math.max(aVal, bVal);
        const lo = Math.min(aVal, bVal);
        return (hi - lo) / Math.max(1, hi) <= 0.16;
    }
    if (category === 'metacritic') {
        return Math.abs(aVal - bVal) <= 3;
    }
    return Math.abs(aVal - bVal) <= 2;
}

function renderProgressTrack() {
    if (!progressTrack) return;
    if (mpState.active || gameMode === 'showdown') {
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
        progressTrack.style.display = 'flex';
    } else {
        const start = Math.max(1, round - 6);
        let html = '';
        for (let r = start; r < start + 10; r++) {
            const state = roundHistory[r - 1] || '';
            const cls = ['progress-pip'];
            if (state === 'win') cls.push('win');
            else if (state === 'loss') cls.push('loss');
            else if (r === round && gameActive) cls.push('current');
            html += `<span class="${cls.join(' ')}"></span>`;
        }
        progressTrack.innerHTML = html;
        progressTrack.style.display = 'flex';
    }
}

function updateChallengeChip() {
    if (!challengeChip) return;
    const cat = VG_CATEGORIES[currentCategory] || VG_CATEGORIES.sales;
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

    // Fade in dim backdrop & pop spotlight center-screen
    requestAnimationFrame(() => {
        if (myToken !== spotlightToken) return;
        backdrop.classList.add('active');
        ghost.classList.add('in');
    });

    // Hold briefly, then glide to its exact spot while restoring page brightness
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
    const info = getRankInfo(stats.xp || 0);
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

function getRoundPair(roundNumber, category = currentCategory) {
    if (mpState.active && Array.isArray(mpState.pairs) && mpState.pairs[roundNumber - 1]) {
        return mpState.pairs[roundNumber - 1];
    }

    const rawPool = GAMES.length >= 2 ? GAMES : currentBatch;
    let pool = rawPool;
    if (category === 'sales') {
        const salesPool = rawPool.filter(g => g && g.unitsSold > 0);
        if (salesPool.length >= 2) pool = salesPool;
    } else if (category === 'metacritic') {
        const mcPool = rawPool.filter(g => g && Number.isFinite(g.metacritic) && g.metacritic > 0);
        if (mcPool.length >= 2) pool = mcPool;
    }
    if (pool.length < 2) return { a: rawPool[0], b: rawPool[0] };

    // Difficulty progression: early rounds favor wider gaps, later rounds tighten
    const progress = gameMode === 'showdown'
        ? Math.min(1, (roundNumber - 1) / Math.max(1, ROUNDS_PER_GAME - 1))
        : Math.min(1, streak / 12);

    const candidates = [];
    for (let attempt = 0; attempt < 26; attempt++) {
        const a = pool[Math.floor(Math.random() * pool.length)];
        const b = pool[Math.floor(Math.random() * pool.length)];
        if (!a || !b || a.title === b.title) continue;
        const valA = getMetricValue(a, category);
        const valB = getMetricValue(b, category);
        if (valA === valB) continue; // avoid boring ties
        const pairKey = [normalizeGameTitle(a.title), normalizeGameTitle(b.title)].sort().join('||');
        if (usedPairKeys.has(pairKey) && attempt < 20) continue;

        let normDiff = 0.5;
        if (category === 'sales') {
            normDiff = Math.abs(valA - valB) / Math.max(1, Math.max(valA, valB));
        } else if (category === 'metacritic') {
            normDiff = Math.min(1, Math.abs(valA - valB) / 30);
        } else {
            normDiff = Math.min(1, Math.abs(valA - valB) / 25);
        }
        // Score closer to desired gap (early ~0.65 wide, late ~0.22 tight)
        const targetDiff = 0.65 - progress * 0.42;
        const fit = Math.abs(normDiff - targetDiff);
        candidates.push({ a, b, pairKey, fit });
    }

    if (candidates.length > 0) {
        candidates.sort((x, y) => x.fit - y.fit);
        const pick = candidates[Math.floor(Math.random() * Math.min(3, candidates.length))];
        usedPairKeys.add(pick.pairKey);
        return { a: pick.a, b: pick.b };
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
    fetchGamePoster(game.title, game.year);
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
    updateChallengeChip();
    updateRankChip();
    renderProgressTrack();
}

function applyModeVisibility(mode) {
    if (btnModeClassic) btnModeClassic.classList.toggle('active', mode === 'classic');
    if (btnModePixel) btnModePixel.classList.toggle('active', mode === 'pixel');
    if (btnModeShowdown) btnModeShowdown.classList.toggle('active', mode === 'showdown');
    if (btnModeEndless) btnModeEndless.classList.toggle('active', mode === 'endless');

    const isClassic = mode === 'classic';
    const isPixel = mode === 'pixel';
    const isDle = isClassic || isPixel;

    if (vgWorkspaceEl) vgWorkspaceEl.classList.toggle('dle-mode', isDle);
    if (roundInfoEl) roundInfoEl.style.display = isDle ? 'none' : '';
    if (vsContainer) vsContainer.style.display = isDle ? 'none' : '';
    if (resultBox) {
        resultBox.style.display = isDle ? 'none' : '';
        if (isDle) resultBox.classList.remove('visible');
    }
    if (classicStageEl) classicStageEl.classList.toggle('active', isClassic);
    if (pixelStageEl) pixelStageEl.classList.toggle('active', isPixel);
}

function setMode(mode) {
    if (mpState.active) return;
    if (mode === gameMode) return;
    Sound.click();
    gameMode = mode;
    closeDleEndModal();
    applyModeVisibility(mode);

    if (mode === 'classic') {
        clearCategorySpotlight();
        startClassicRound();
    } else if (mode === 'pixel') {
        clearCategorySpotlight();
        startPixelRound();
    } else {
        startGame();
    }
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
    roundHistory = [];
    runXpGained = 0;
    usedPairKeys = new Set();
    lastSpotlightKey = '';
    clearCategorySpotlight();
    gameActive = true;
    answeredThisRound = false;
    revealToken++;
    isRevealing = false;
    btnNext.innerHTML = '<i class="fa-solid fa-forward"></i> NEXT MATCHUP';
    resultTitle.style.color = '';

    updateHud();
    loadNextRound();
    toastEl.textContent = gameMode === 'endless'
        ? 'Endless Survival: rotating questions, tightening gaps!'
        : 'Questions rotate each round — Round 10 is a 2× XP Boss!';
}

function loadNextRound() {
    revealToken++;
    isRevealing = false;
    answeredThisRound = false;
    resultBox.classList.remove('visible');
    btnNext.disabled = true;

    currentCategory = pickCategoryForRound(round);
    isBossRound = !mpState.active && gameMode === 'showdown' && round === ROUNDS_PER_GAME;

    if (gameMode === 'endless' && (round * 2) >= currentBatch.length) {
        currentBatch = currentBatch.concat(shuffleArray(GAMES));
    }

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

function attachPosterToCard(card, game) {
    const cacheKey = getPosterCacheKey(game.title, game.year);
    const cached = posterCache.has(cacheKey) ? posterCache.get(cacheKey) : undefined;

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

    fetchGamePoster(game.title, game.year).then(posterUrl => {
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
        card.className = `movie-card${isBossRound ? ' boss-card' : ''}`;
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

        const winnerStamp = document.createElement('span');
        winnerStamp.className = 'winner-stamp';
        winnerStamp.innerHTML = '<i class="fa-solid fa-crown"></i> WINNER';
        card.appendChild(winnerStamp);

        attachPosterToCard(card, game);

        const title = document.createElement('div');
        title.className = 'movie-title';
        title.textContent = game.title;

        const hideYear = currentCategory === 'older' || currentCategory === 'newer';
        const hints = document.createElement('div');
        hints.className = 'game-hint-row';
        hints.innerHTML = hideYear
            ? `
                <span class="game-hint-chip clue-hidden" id="year-chip-${side}"><i class="fa-regular fa-calendar"></i> ????</span>
                <span class="game-hint-chip"><i class="fa-solid fa-gamepad"></i> ${escapeHtml(getPlatformHint(game))}</span>
              `
            : `
                <span class="game-hint-chip" id="year-chip-${side}"><i class="fa-regular fa-calendar"></i> ${escapeHtml(game.year)}</span>
                <span class="game-hint-chip"><i class="fa-solid fa-gamepad"></i> ${escapeHtml(getPlatformHint(game))}</span>
              `;

        const revealWrap = document.createElement('div');
        revealWrap.className = 'sales-reveal-wrap';
        revealWrap.id = `sales-wrap-${side}`;

        const sales = document.createElement('div');
        sales.className = 'sales-badge';
        sales.id = `sales-${side}`;
        sales.textContent = currentCategory === 'sales'
            ? formatCopies(0)
            : (currentCategory === 'metacritic' ? '0 / 100' : '1980');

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
    vsBadge.id = 'vs-badge';
    vsBadge.textContent = isBossRound ? 'BOSS' : 'VS';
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

    const cat = currentCategory;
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

    const pickedCard = document.getElementById(`game-${side}`);
    const otherSide = side === 'a' ? 'b' : 'a';
    const otherCard = document.getElementById(`game-${otherSide}`);
    if (pickedCard) pickedCard.classList.add('picked');

    const wrapA = document.getElementById('sales-wrap-a');
    const wrapB = document.getElementById('sales-wrap-b');
    const badgeA = document.getElementById('sales-a');
    const badgeB = document.getElementById('sales-b');
    const barA = document.getElementById('bar-a');
    const barB = document.getElementById('bar-b');
    const vsBadge = document.getElementById('vs-badge');

    if (wrapA) wrapA.classList.add('visible');
    if (wrapB) wrapB.classList.add('visible');
    if (vsBadge) {
        vsBadge.classList.add('suspense');
        vsBadge.textContent = '?';
    }

    const barPctFor = (val) => {
        if (cat === 'sales') {
            const maxUnits = Math.max(1, valA, valB);
            return Math.min(100, Math.max(6, (val / maxUnits) * 100));
        }
        if (cat === 'metacritic') {
            return Math.min(100, Math.max(6, Number(val) || 0));
        }
        const minY = 1978;
        const maxY = new Date().getFullYear();
        return Math.min(100, Math.max(8, ((val - minY) / Math.max(1, maxY - minY)) * 100));
    };

    const finalizeVerdict = () => {
        if (myToken !== revealToken) return;

        // Reveal hidden year chips
        ['a', 'b'].forEach(s => {
            const yc = document.getElementById(`year-chip-${s}`);
            const g = s === 'a' ? currentPair.a : currentPair.b;
            if (yc) {
                yc.classList.remove('clue-hidden');
                yc.innerHTML = `<i class="fa-regular fa-calendar"></i> ${g.year}`;
            }
        });

        [
            { val: valA, badge: badgeA, bar: barA },
            { val: valB, badge: badgeB, bar: barB }
        ].forEach(({ val, badge, bar }) => {
            if (badge) {
                badge.classList.remove('counting');
                badge.classList.add('reveal-pop');
                badge.textContent = formatMetricValue(val, cat);
            }
            if (bar) bar.style.width = `${barPctFor(val)}%`;
        });

        if (vsBadge) {
            vsBadge.classList.remove('suspense');
            vsBadge.classList.add('impact');
            vsBadge.innerHTML = `<span>${pickedCorrect ? '✓' : '✗'}</span><span class="vs-delta">${formatMetricDelta(valA, valB, cat)}</span>`;
        }

        const prevRank = getRankInfo(stats.xp || 0);
        let gainedXp = 0;

        if (pickedCorrect) {
            pickedCard.classList.add('correct');
            if (isMotionOn()) pickedCard.classList.add('flash-win');
            if (!isTie && otherCard) otherCard.classList.add('dim-loser');
            spawnCardSparks(pickedCard);

            score++;
            streak++;
            totalCorrect++;
            roundHistory[round - 1] = 'win';

            gainedXp = 25 + Math.min(streak, 6) * 5 + (razor ? 20 : 0);
            if (isBossRound) gainedXp *= 2;
            runXpGained += gainedXp;

            if (!mpState.active) {
                bestStreak = Math.max(bestStreak, streak);
                stats.bestStreak = Math.max(stats.bestStreak, bestStreak);
                stats.xp = (stats.xp || 0) + gainedXp;
                saveStats(stats);
            }

            const newRank = getRankInfo(stats.xp || 0);
            const leveledUp = !mpState.active && newRank.index > prevRank.index;
            if (leveledUp) runConfetti();

            const razorTag = razor && !isTie ? '<span class="razor-pill">RAZOR THIN</span>' : '';
            const bossTag = isBossRound ? ' · 2× BOSS' : '';
            const verb = cat === 'sales'
                ? 'sold more'
                : (cat === 'metacritic' ? 'scored higher' : (cat === 'older' ? 'released earlier' : 'released later'));

            resultTitle.innerHTML = `CORRECT! +${gainedXp} XP${bossTag}${razorTag}`;
            resultTitle.style.color = '';
            resultTitle.className = 'result-title correct-text';
            resultDetail.innerHTML = `
                <div><strong>${escapeHtml(picked.title)}</strong> (${formatMetricValue(pickedVal, cat)}) ${verb} than <strong>${escapeHtml(other.title)}</strong> (${formatMetricValue(otherVal, cat)}).</div>
                ${!mpState.active ? `<div class="xp-row"><span>${newRank.name}</span><div class="xp-bar"><div class="xp-bar-fill" style="width:${newRank.progress}%"></div></div><span>${newRank.xp} XP</span>${leveledUp ? `<span class="levelup-pill"><i class="fa-solid fa-arrow-up"></i> Level Up!</span>` : ''}</div>` : ''}
            `;
            Sound.correct();
        } else {
            pickedCard.classList.add('wrong');
            if (otherCard) otherCard.classList.add('correct');
            triggerShake(pickedCard);
            streak = 0;
            totalWrong++;
            roundHistory[round - 1] = 'loss';

            const verb = cat === 'sales'
                ? 'outsold it'
                : (cat === 'metacritic' ? 'scored higher' : (cat === 'older' ? 'is older' : 'is newer'));
            resultTitle.innerHTML = `WRONG!${razor ? '<span class="razor-pill">SO CLOSE!</span>' : ''}`;
            resultTitle.className = 'result-title';
            resultTitle.style.color = 'var(--secondary-red)';
            resultDetail.innerHTML = `<strong>${escapeHtml(other.title)}</strong> (${formatMetricValue(otherVal, cat)}) ${verb} vs <strong>${escapeHtml(picked.title)}</strong> (${formatMetricValue(pickedVal, cat)}).`;
            Sound.wrong();

            if (!mpState.active && gameMode === 'endless') {
                gameActive = false;
                recordRunStats(false);
                btnNext.innerHTML = '<i class="fa-solid fa-rotate-right"></i> PLAY AGAIN';
                toastEl.textContent = `Survival run ended! Final score: ${score} (+${runXpGained} XP)`;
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
            mpReportPick(Boolean(pickedCorrect));
        }
    };

    if (!isMotionOn()) {
        finalizeVerdict();
        return;
    }

    if (badgeA) badgeA.classList.add('counting');
    if (badgeB) badgeB.classList.add('counting');

    const duration = 1280;
    const start = performance.now();
    let lastTick = 0;

    function step(now) {
        if (myToken !== revealToken) return;
        const t = Math.min(1, (now - start) / duration);
        // Suspense curve: quick climb, tense crawl near the end
        const eased = 1 - Math.pow(1 - t, 3.6);

        if (cat === 'sales') {
            const maxBoth = Math.max(valA, valB);
            const targetFakeA = t < 0.72 ? maxBoth * 0.78 * eased : valA * (0.85 + 0.15 * ((t - 0.72) / 0.28));
            const targetFakeB = t < 0.72 ? maxBoth * 0.78 * eased : valB * (0.85 + 0.15 * ((t - 0.72) / 0.28));
            const jitter = (1 - t) * maxBoth * 0.06 * Math.sin(now * 0.045);
            const currA = Math.max(0, Math.round(targetFakeA + jitter));
            const currB = Math.max(0, Math.round(targetFakeB - jitter));

            if (badgeA) badgeA.textContent = formatCopies(currA);
            if (badgeB) badgeB.textContent = formatCopies(currB);
            if (barA) barA.style.width = `${barPctFor(currA)}%`;
            if (barB) barB.style.width = `${barPctFor(currB)}%`;
        } else if (cat === 'metacritic') {
            const currA = Math.min(100, Math.max(0, Math.round(valA * eased + (1 - t) * 4 * Math.sin(now * 0.04))));
            const currB = Math.min(100, Math.max(0, Math.round(valB * eased - (1 - t) * 4 * Math.sin(now * 0.04))));
            if (badgeA) badgeA.textContent = `${currA} / 100`;
            if (badgeB) badgeB.textContent = `${currB} / 100`;
            if (barA) barA.style.width = `${barPctFor(currA)}%`;
            if (barB) barB.style.width = `${barPctFor(currB)}%`;
        } else {
            const baseYear = 1980;
            const spanA = valA - baseYear;
            const spanB = valB - baseYear;
            const currA = Math.round(baseYear + spanA * eased + (1 - t) * 4 * Math.sin(now * 0.04));
            const currB = Math.round(baseYear + spanB * eased - (1 - t) * 4 * Math.sin(now * 0.04));
            if (badgeA) badgeA.textContent = String(currA);
            if (badgeB) badgeB.textContent = String(currB);
            if (barA) barA.style.width = `${barPctFor(currA)}%`;
            if (barB) barB.style.width = `${barPctFor(currB)}%`;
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
    if (won && !mpState.active) {
        stats.xp = (stats.xp || 0) + 100;
        runXpGained += 100;
    }
    recordRunStats(won);
    const rankInfo = getRankInfo(stats.xp || 0);
    resultTitle.textContent = won ? 'SHOWDOWN VICTORY!' : 'GAME COMPLETE!';
    resultTitle.style.color = '';
    resultTitle.className = 'result-title overall-text';
    resultDetail.innerHTML = `
        <div><strong>Final Score:</strong> ${score} / ${ROUNDS_PER_GAME} &nbsp;|&nbsp; <strong>Run XP:</strong> +${runXpGained}</div>
        <div><strong>Best Streak:</strong> ${bestStreak} &nbsp;|&nbsp; <strong>Rank:</strong> ${rankInfo.name} (${rankInfo.xp} XP)</div>
        <div class="xp-row"><span>${rankInfo.name}</span><div class="xp-bar"><div class="xp-bar-fill" style="width:${rankInfo.progress}%"></div></div><span>${rankInfo.next ? `Next: ${rankInfo.next.name}` : 'MAX'}</span></div>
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

// --- Pixel Guess Mode (RAWG Image + Progressive Pixelation & Hints) ---
const PIXEL_MAX_GUESSES = 6;
const PIXEL_LEVELS = [12, 18, 28, 42, 64, 96];

let pixelTarget = null;
let pixelGuesses = [];
let pixelGameOver = false;
let pixelWon = false;
let pixelImageObj = null;
let pixelImageSrc = '';
let pixelUsedKeys = new Set();
let pixelDropdownMatches = [];
let pixelDropdownIndex = -1;

function getPixelWidthForWrong(wrongCount, revealed) {
    if (revealed) return 0;
    return PIXEL_LEVELS[Math.min(wrongCount, PIXEL_LEVELS.length - 1)];
}

function drawPixelatedGameImage(img, pixelW) {
    if (!pixelCanvas || !img || !img.complete || !img.naturalWidth) return;
    const cw = pixelCanvas.width;
    const ch = pixelCanvas.height;
    const ctx = pixelCanvas.getContext('2d');
    if (!ctx) return;

    // Center-crop ("cover") coordinates from source image
    const srcRatio = img.naturalWidth / img.naturalHeight;
    const dstRatio = cw / ch;
    let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
    if (srcRatio > dstRatio) {
        sw = img.naturalHeight * dstRatio;
        sx = (img.naturalWidth - sw) / 2;
    } else {
        sh = img.naturalWidth / dstRatio;
        sy = (img.naturalHeight - sh) / 2;
    }

    ctx.clearRect(0, 0, cw, ch);
    if (!pixelW || pixelW <= 0) {
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
        pixelCanvas.classList.add('revealed');
        return;
    }

    pixelCanvas.classList.remove('revealed');
    const pixelH = Math.max(7, Math.round(pixelW * (ch / cw)));
    const off = document.createElement('canvas');
    off.width = pixelW;
    off.height = pixelH;
    const offCtx = off.getContext('2d');
    if (!offCtx) return;
    offCtx.imageSmoothingEnabled = true;
    offCtx.drawImage(img, sx, sy, sw, sh, 0, 0, pixelW, pixelH);

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, 0, 0, pixelW, pixelH, 0, 0, cw, ch);
}

function buildTitleMask(title) {
    return String(title || '').split(' ').map(word => {
        if (!word) return '';
        const first = word[0];
        const rest = word.slice(1).replace(/[A-Za-z0-9]/g, '_');
        return first + rest;
    }).join(' ');
}

function pickInGameScreenshot(game) {
    if (!game) return '';
    if (Array.isArray(game.screenshots) && game.screenshots.length) {
        const ingame = game.screenshots.filter(s => s && s !== game.backgroundImage);
        if (ingame.length) {
            return ingame[Math.floor(Math.random() * ingame.length)];
        }
        return game.screenshots[0];
    }
    return game.backgroundImage || '';
}

function pickNextPixelGame() {
    const screenshotPool = GAMES.filter(g => g && Array.isArray(g.screenshots) && g.screenshots.length >= 2);
    const rawgPool = GAMES.filter(g => g && g.backgroundImage);
    const pool = screenshotPool.length >= 4 ? screenshotPool : (rawgPool.length >= 4 ? rawgPool : GAMES);
    if (!pool.length) return null;

    let candidates = pool.filter(g => !pixelUsedKeys.has(normalizeGameTitle(g.title)));
    if (!candidates.length) {
        pixelUsedKeys.clear();
        candidates = pool;
    }

    // Weight toward well-known popular games while keeping variety
    const sorted = [...candidates].sort((a, b) => (b.added || b.unitsSold || 0) - (a.added || a.unitsSold || 0));
    const topSlice = sorted.slice(0, Math.min(sorted.length, 90));
    const chosen = topSlice[Math.floor(Math.random() * topSlice.length)];
    if (chosen) pixelUsedKeys.add(normalizeGameTitle(chosen.title));
    return chosen;
}

function loadPixelTargetImage(game) {
    if (!game || !pixelCanvas) return;
    const ctx = pixelCanvas.getContext('2d');
    if (ctx) {
        ctx.clearRect(0, 0, pixelCanvas.width, pixelCanvas.height);
    }

    const applySrc = (src, triedBg = false) => {
        if (!src || !pixelTarget || pixelTarget.title !== game.title) return;
        pixelImageSrc = src;
        const img = new Image();
        img.referrerPolicy = 'no-referrer';
        img.onload = () => {
            if (pixelImageSrc !== src) return;
            pixelImageObj = img;
            drawPixelatedGameImage(img, getPixelWidthForWrong(pixelGuesses.filter(g => !g.correct).length, pixelGameOver));
        };
        img.onerror = async () => {
            if (pixelImageSrc !== src) return;
            if (!triedBg && game.backgroundImage && game.backgroundImage !== src) {
                applySrc(game.backgroundImage, true);
                return;
            }
            const fallback = await fetchGamePoster(game.title, game.year);
            if (fallback && fallback !== src) applySrc(fallback, true);
        };
        img.src = src;
        pixelImageObj = img;
    };

    const primaryImg = pickInGameScreenshot(game);
    if (primaryImg) {
        applySrc(primaryImg, primaryImg === game.backgroundImage);
    } else {
        fetchGamePoster(game.title, game.year).then(url => {
            if (url) applySrc(url, true);
        });
    }
}

function renderPixelHints() {
    if (!pixelHintsEl || !pixelTarget) return;
    const wrongCount = pixelGuesses.filter(g => !g.correct).length;
    const rev = pixelGameOver;

    const genresText = Array.isArray(pixelTarget.genres) && pixelTarget.genres.length
        ? pixelTarget.genres.slice(0, 2).join(', ')
        : 'Video Game';
    const platText = getPlatformHint(pixelTarget);
    const mcText = Number.isFinite(pixelTarget.metacritic) ? ` · Metacritic ${pixelTarget.metacritic}` : '';
    const ratingText = Number.isFinite(pixelTarget.rating) ? `★ ${pixelTarget.rating}/5` : '';
    const esrbText = pixelTarget.esrb ? `${pixelTarget.esrb}` : '';
    const extraMeta = [esrbText, ratingText].filter(Boolean).join(' · ') || `${pixelTarget.title.split(' ').length} words`;

    const clues = [
        {
            unlockAt: 1,
            icon: 'fa-calendar',
            unlockedHtml: `<strong>${escapeHtml(pixelTarget.year || '?')}</strong> &middot; ${escapeHtml(genresText)}`,
            label: 'Year & Genre'
        },
        {
            unlockAt: 2,
            icon: 'fa-gamepad',
            unlockedHtml: `<strong>${escapeHtml(platText)}</strong>${escapeHtml(mcText)}`,
            label: 'Platform & Score'
        },
        {
            unlockAt: 3,
            icon: 'fa-font',
            unlockedHtml: `Title: <strong>${escapeHtml(buildTitleMask(pixelTarget.title))}</strong>`,
            label: 'Title Clue'
        },
        {
            unlockAt: 4,
            icon: 'fa-star',
            unlockedHtml: `<strong>${escapeHtml(extraMeta)}</strong>`,
            label: 'Rating Clue'
        }
    ];

    pixelHintsEl.innerHTML = '';
    for (const clue of clues) {
        const unlocked = rev || wrongCount >= clue.unlockAt;
        const justUnlocked = !rev && wrongCount === clue.unlockAt;
        const pill = document.createElement('div');
        pill.className = `clue-pill${unlocked ? ' unlocked' : ''}${justUnlocked ? ' just-unlocked' : ''}`;
        if (unlocked) {
            pill.innerHTML = `<i class="fa-solid ${clue.icon}"></i> ${clue.unlockedHtml}`;
        } else {
            const rem = clue.unlockAt - wrongCount;
            pill.innerHTML = `<i class="fa-solid fa-lock"></i> ${clue.label} (${rem} wrong)`;
        }
        pixelHintsEl.appendChild(pill);
    }
}

function renderPixelGuessesList() {
    if (!pixelGuessesListEl || !pixelTarget) return;
    pixelGuessesListEl.innerHTML = '';

    const targetGenres = new Set((pixelTarget.genres || []).map(g => g.toLowerCase()));

    for (const g of pixelGuesses) {
        const chip = document.createElement('div');
        chip.className = `pixel-guess-chip${g.correct ? ' correct' : ''}`;
        if (g.skipped) {
            chip.innerHTML = `<i class="fa-solid fa-forward-step"></i> Skipped`;
        } else if (g.correct) {
            chip.innerHTML = `<i class="fa-solid fa-check"></i> ${escapeHtml(g.title)} <span class="pg-tag match">${escapeHtml(g.year || '?')}</span>`;
        } else {
            let yearTag = '';
            if (g.year && pixelTarget.year) {
                if (g.year === pixelTarget.year) {
                    yearTag = `<span class="pg-tag match">${escapeHtml(g.year)} ✓</span>`;
                } else {
                    const arrow = g.year < pixelTarget.year ? '↑' : '↓';
                    yearTag = `<span class="pg-tag">${escapeHtml(g.year)} ${arrow}</span>`;
                }
            }
            const sharedGenre = (g.genres || []).find(gn => targetGenres.has(gn.toLowerCase()));
            const genreTag = sharedGenre ? `<span class="pg-tag match">${escapeHtml(sharedGenre)}</span>` : '';
            chip.innerHTML = `<i class="fa-solid fa-xmark"></i> ${escapeHtml(g.title)} ${yearTag} ${genreTag}`;
        }
        pixelGuessesListEl.appendChild(chip);
    }
}

function updatePixelStageUI() {
    if (!pixelTarget) return;
    const wrongCount = pixelGuesses.filter(g => !g.correct).length;
    const pixelW = getPixelWidthForWrong(wrongCount, pixelGameOver);
    const pixelH = pixelW ? Math.max(7, Math.round(pixelW * 9 / 16)) : 0;
    const clarityPct = pixelGameOver ? 100 : Math.min(95, Math.round((wrongCount / PIXEL_MAX_GUESSES) * 100));

    if (pixelImageObj && pixelImageObj.complete && pixelImageObj.naturalWidth) {
        drawPixelatedGameImage(pixelImageObj, pixelW);
    }

    if (pixelClarityEl) {
        pixelClarityEl.innerHTML = pixelGameOver
            ? `Clarity: <strong>100%</strong>`
            : `Clarity: <strong>${clarityPct}%</strong> (${pixelW}&times;${pixelH})`;
    }

    if (pixelGuessesLeftEl) {
        const left = Math.max(0, PIXEL_MAX_GUESSES - pixelGuesses.length);
        pixelGuessesLeftEl.textContent = pixelGameOver
            ? (pixelWon ? `Solved in ${pixelGuesses.length}/${PIXEL_MAX_GUESSES}` : `Answer: ${pixelTarget.title}`)
            : `${left} guess${left === 1 ? '' : 'es'} left`;
    }

    if (pixelInput) pixelInput.disabled = pixelGameOver;
    if (btnPixelGuess) btnPixelGuess.disabled = pixelGameOver;
    if (btnPixelSkip) btnPixelSkip.disabled = pixelGameOver;

    renderPixelHints();
    renderPixelGuessesList();
}

function finishPixelRound(won) {
    pixelGameOver = true;
    pixelWon = won;
    closePixelDropdown();

    let xpGain = 0;
    if (won) {
        Sound.correct();
        score++;
        streak++;
        totalCorrect++;
        if (streak > bestStreak) {
            bestStreak = streak;
            stats.bestStreak = bestStreak;
        }
        stats.totalCorrect++;
        stats.played++;
        stats.wins++;
        xpGain = Math.max(15, (PIXEL_MAX_GUESSES - pixelGuesses.length + 1) * 12);
        stats.xp = (stats.xp || 0) + xpGain;
        saveStats(stats);
        runConfetti();
        if (pixelResultTitleEl) {
            pixelResultTitleEl.style.color = '#22c55e';
            pixelResultTitleEl.textContent = `Correct! ${pixelTarget.title}`;
        }
        toastEl.textContent = `Solved in ${pixelGuesses.length}/${PIXEL_MAX_GUESSES} (+${xpGain} XP)!`;
    } else {
        Sound.wrong();
        streak = 0;
        totalWrong++;
        stats.totalWrong++;
        stats.played++;
        saveStats(stats);
        if (pixelResultTitleEl) {
            pixelResultTitleEl.style.color = 'var(--wrong-red)';
            pixelResultTitleEl.textContent = `It was ${pixelTarget.title}`;
        }
        toastEl.textContent = `Out of guesses! Try the next game.`;
    }

    const details = [
        pixelTarget.year ? `${pixelTarget.year}` : '',
        (pixelTarget.genres || []).slice(0, 2).join(', '),
        Number.isFinite(pixelTarget.metacritic) ? `Metacritic ${pixelTarget.metacritic}` : ''
    ].filter(Boolean).join(' · ');

    if (pixelResultDetailEl) pixelResultDetailEl.textContent = details || getPlatformHint(pixelTarget);
    if (pixelResultEl) pixelResultEl.classList.add('visible');

    scoreVal.textContent = String(score);
    streakVal.textContent = String(streak);
    bestVal.textContent = String(bestStreak);
    updateRankChip();
    updatePixelStageUI();

    if (pixelFrameEl && isMotionOn()) {
        pixelFrameEl.classList.remove('revealed-glow');
        void pixelFrameEl.offsetWidth;
        pixelFrameEl.classList.add('revealed-glow');
    }

    openDleEndModal({
        mode: 'pixel',
        won,
        target: pixelTarget,
        guessesUsed: pixelGuesses.length,
        maxGuesses: PIXEL_MAX_GUESSES,
        xpGain,
        previewSrc: pixelImageSrc || pixelTarget.backgroundImage || ''
    });
}

function startPixelRound() {
    if (!GAMES.length) return;
    pixelTarget = pickNextPixelGame();
    if (!pixelTarget) return;

    pixelGuesses = [];
    pixelGameOver = false;
    pixelWon = false;
    pixelImageObj = null;
    pixelImageSrc = '';
    closePixelDropdown();
    closeDleEndModal();

    if (pixelInput) {
        pixelInput.value = '';
        pixelInput.disabled = false;
    }
    if (pixelResultEl) pixelResultEl.classList.remove('visible');

    updatePixelStageUI();
    loadPixelTargetImage(pixelTarget);
    toastEl.textContent = 'Guess the video game from the pixelated image — each miss clears it & unlocks hints!';
    if (pixelInput) pixelInput.focus();
}

function closePixelDropdown() {
    pixelDropdownMatches = [];
    pixelDropdownIndex = -1;
    if (pixelDropdown) {
        pixelDropdown.classList.remove('open');
        pixelDropdown.innerHTML = '';
    }
}

function renderPixelDropdown(query) {
    if (!pixelDropdown || pixelGameOver) return;
    const q = normalizeGameTitle(query);
    if (!q) {
        closePixelDropdown();
        return;
    }

    const guessedKeys = new Set(pixelGuesses.map(g => normalizeGameTitle(g.title)));
    const matches = GAMES
        .filter(g => g && !guessedKeys.has(normalizeGameTitle(g.title)))
        .map(g => {
            const norm = normalizeGameTitle(g.title);
            const idx = norm.indexOf(q);
            return idx === -1 ? null : { game: g, idx, len: norm.length };
        })
        .filter(Boolean)
        .sort((a, b) => a.idx - b.idx || a.len - b.len)
        .slice(0, 8)
        .map(x => x.game);

    pixelDropdownMatches = matches;
    pixelDropdownIndex = matches.length ? 0 : -1;

    if (!matches.length) {
        closePixelDropdown();
        return;
    }

    pixelDropdown.innerHTML = '';
    matches.forEach((g, i) => {
        const item = document.createElement('div');
        item.className = `pixel-dd-item${i === pixelDropdownIndex ? ' active' : ''}`;
        item.setAttribute('role', 'option');
        item.innerHTML = `<span>${escapeHtml(g.title)}</span><span class="pixel-dd-meta">${escapeHtml(g.year || '')}</span>`;
        item.addEventListener('mousedown', (e) => {
            e.preventDefault();
            submitPixelGuess(g);
        });
        pixelDropdown.appendChild(item);
    });
    pixelDropdown.classList.add('open');
}

function submitPixelGuess(chosenGame) {
    if (pixelGameOver || !pixelTarget) return;

    let match = chosenGame;
    if (!match && pixelInput) {
        const raw = pixelInput.value.trim();
        if (!raw) return;
        const norm = normalizeGameTitle(raw);
        match = GAMES.find(g => normalizeGameTitle(g.title) === norm)
            || pixelDropdownMatches[Math.max(0, pixelDropdownIndex)]
            || pixelDropdownMatches[0];
        if (!match) {
            toastEl.textContent = 'Select a game from the suggestions list.';
            return;
        }
    }
    if (!match) return;

    const normGuess = normalizeGameTitle(match.title);
    if (pixelGuesses.some(g => normalizeGameTitle(g.title) === normGuess)) {
        toastEl.textContent = `You already guessed ${match.title}.`;
        return;
    }

    const isCorrect = normGuess === normalizeGameTitle(pixelTarget.title);
    pixelGuesses.push({
        title: match.title,
        year: match.year,
        genres: match.genres || [],
        skipped: false,
        correct: isCorrect
    });

    if (pixelInput) pixelInput.value = '';
    closePixelDropdown();

    if (isCorrect) {
        finishPixelRound(true);
    } else if (pixelGuesses.length >= PIXEL_MAX_GUESSES) {
        finishPixelRound(false);
    } else {
        Sound.wrong();
        if (pixelFrameEl && isMotionOn()) {
            pixelFrameEl.classList.remove('shake');
            void pixelFrameEl.offsetWidth;
            pixelFrameEl.classList.add('shake');
        }
        updatePixelStageUI();
        if (pixelInput) pixelInput.focus();
    }
}

function skipPixelGuess() {
    if (pixelGameOver || !pixelTarget) return;
    Sound.click();
    pixelGuesses.push({ title: '', year: null, genres: [], skipped: true, correct: false });
    if (pixelInput) pixelInput.value = '';
    closePixelDropdown();

    if (pixelGuesses.length >= PIXEL_MAX_GUESSES) {
        finishPixelRound(false);
    } else {
        if (pixelFrameEl && isMotionOn()) {
            pixelFrameEl.classList.remove('shake');
            void pixelFrameEl.offsetWidth;
            pixelFrameEl.classList.add('shake');
        }
        updatePixelStageUI();
        if (pixelInput) pixelInput.focus();
    }
}

// --- Shared Victory / Loss Modal (Classic & Pixel Guess) ---
let lastDleEndMode = 'classic';
let lastDleEndPayload = null;
let dailyCountdownTimer = null;

function getLocalDateKey() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function getTimeUntilMidnightStr() {
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
    const diffSec = Math.max(0, Math.floor((next - now) / 1000));
    const h = String(Math.floor(diffSec / 3600)).padStart(2, '0');
    const m = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
    const s = String(diffSec % 60).padStart(2, '0');
    return `${h}:${m}:${s}`;
}

function startDailyCountdown() {
    if (dailyCountdownTimer) clearInterval(dailyCountdownTimer);
    const tick = () => {
        const str = getTimeUntilMidnightStr();
        if (classicDailyStatusEl) {
            classicDailyStatusEl.textContent = `Daily completed · Next game in ${str}`;
        }
        if (dleEndCountdown && dleEndCountdown.classList.contains('visible')) {
            dleEndCountdown.textContent = `Next Classic Daily in ${str}`;
        }
        if (classicDailyDate && classicDailyDate !== getLocalDateKey() && gameMode === 'classic') {
            startClassicRound();
        }
    };
    tick();
    dailyCountdownTimer = setInterval(tick, 1000);
}

function openDleEndModal({ mode, won, target, guessesUsed, maxGuesses, xpGain, previewSrc }) {
    if (!dleEndModal || !target) return;
    lastDleEndMode = mode;
    lastDleEndPayload = { mode, won, target, guessesUsed, maxGuesses, xpGain, previewSrc };

    if (dleEndBadge) {
        dleEndBadge.className = `dle-end-badge ${won ? 'win' : 'lose'}`;
        dleEndBadge.textContent = won ? 'VICTORY!' : 'DEFEAT';
    }
    if (dleEndTitle) dleEndTitle.textContent = target.title;

    if (dleEndImg) {
        dleEndImg.onerror = () => { dleEndImg.style.display = 'none'; };
        const imgUrl = previewSrc || target.backgroundImage || '';
        if (imgUrl) {
            dleEndImg.src = imgUrl;
            dleEndImg.style.display = 'block';
        } else {
            dleEndImg.style.display = 'none';
            fetchGamePoster(target.title, target.year).then(url => {
                if (url && dleEndModal.classList.contains('active')) {
                    dleEndImg.src = url;
                    dleEndImg.style.display = 'block';
                }
            });
        }
    }

    if (dleEndMeta) {
        const pills = [
            target.year ? `${target.year}` : '',
            (target.genres || []).slice(0, 2).join(', '),
            getPlatformHint(target),
            Number.isFinite(target.metacritic) ? `Metacritic ${target.metacritic}` : '',
            target.esrb ? `ESRB: ${target.esrb}` : ''
        ].filter(Boolean);
        dleEndMeta.innerHTML = pills.map(p => `<span class="dle-end-pill">${escapeHtml(p)}</span>`).join('');
    }

    if (dleEndSummary) {
        dleEndSummary.textContent = won
            ? `Solved in ${guessesUsed}/${maxGuesses} · Streak ${streak} · +${xpGain} XP`
            : `Out of guesses (${maxGuesses}/${maxGuesses}) · Streak reset`;
    }

    const isClassicDaily = mode === 'classic';
    if (btnDleEndNext) {
        btnDleEndNext.style.display = isClassicDaily ? 'none' : 'inline-flex';
    }
    if (dleEndCountdown) {
        dleEndCountdown.classList.toggle('visible', isClassicDaily);
        if (isClassicDaily) {
            dleEndCountdown.textContent = `Next Classic Daily in ${getTimeUntilMidnightStr()}`;
            startDailyCountdown();
        }
    }

    if (btnDleEndSwitch) {
        btnDleEndSwitch.innerHTML = mode === 'pixel'
            ? '<i class="fa-solid fa-calendar-day"></i> Classic Daily'
            : '<i class="fa-solid fa-image"></i> Play Pixel Guess';
    }

    setTimeout(() => {
        if ((mode === 'pixel' && pixelGameOver) || (mode === 'classic' && classicGameOver)) {
            dleEndModal.classList.add('active');
        }
    }, 280);
}

function closeDleEndModal() {
    if (dleEndModal) dleEndModal.classList.remove('active');
}

// --- Classic Gamesdle Mode (Daily Reset & Full-Day Persistence) ---
const CLASSIC_MAX_GUESSES = 8;

let classicTarget = null;
let classicDailyDate = '';
let classicGuesses = [];
let classicGameOver = false;
let classicWon = false;
let classicDropdownMatches = [];
let classicDropdownIndex = -1;

function hashDateKey(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return h >>> 0;
}

function getClassicRichPool() {
    const rich = GAMES.filter(g =>
        g && Array.isArray(g.genres) && g.genres.length > 0 && Array.isArray(g.platforms) && g.platforms.length > 0 && g.backgroundImage
    );
    const pool = rich.length >= 10 ? rich : GAMES;
    return [...pool].sort((a, b) => normalizeGameTitle(a.title).localeCompare(normalizeGameTitle(b.title)));
}

function pickDailyClassicGame(dateKey) {
    const pool = getClassicRichPool();
    if (!pool.length) return null;
    const idx = hashDateKey(`gamesdle-classic-${dateKey}`) % pool.length;
    return pool[idx];
}

function loadClassicDailyState(todayKey) {
    try {
        const raw = localStorage.getItem(VG_CLASSIC_DAILY_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || parsed.date !== todayKey) return null;
        return parsed;
    } catch (_) {
        return null;
    }
}

function saveClassicDailyState() {
    if (!classicTarget || !classicDailyDate) return;
    try {
        localStorage.setItem(VG_CLASSIC_DAILY_KEY, JSON.stringify({
            date: classicDailyDate,
            targetTitle: classicTarget.title,
            guesses: classicGuesses.map(g => g.title),
            gameOver: classicGameOver,
            won: classicWon
        }));
    } catch (_) { /* ignore quota */ }
}

function compareStringSets(guessArr, targetArr) {
    const gSet = new Set((guessArr || []).map(x => String(x).toLowerCase()));
    const tSet = new Set((targetArr || []).map(x => String(x).toLowerCase()));
    if (!gSet.size || !tSet.size) return 'match-miss';
    let overlap = 0;
    for (const val of gSet) {
        if (tSet.has(val)) overlap++;
    }
    if (overlap === tSet.size && gSet.size === tSet.size) return 'match-exact';
    if (overlap > 0) return 'match-partial';
    return 'match-miss';
}

function renderClassicRow(guessGame, animate = true) {
    if (!classicRowsEl || !classicTarget) return;
    const row = document.createElement('div');
    row.className = `classic-row${animate ? ' animate-in' : ''}`;

    // 1. Game cell
    const thumbSrc = guessGame.backgroundImage || '';
    const thumbHtml = thumbSrc
        ? `<img class="classic-cell-thumb" src="${escapeHtml(thumbSrc)}" alt="" referrerpolicy="no-referrer">`
        : `<span class="classic-cell-thumb classic-thumb-pending" style="display:inline-flex;align-items:center;justify-content:center;"><i class="fa-solid fa-gamepad"></i></span>`;

    // 2. Year cell
    const gYear = guessGame.year || 0;
    const tYear = classicTarget.year || 0;
    let yearCls = 'match-miss';
    let yearArrow = '';
    if (gYear && tYear) {
        if (gYear === tYear) yearCls = 'match-exact';
        else {
            if (Math.abs(gYear - tYear) <= 3) yearCls = 'match-partial';
            yearArrow = gYear < tYear ? '<span class="classic-arrow">↑</span>' : '<span class="classic-arrow">↓</span>';
        }
    }

    // 3. Genre cell
    const gGenres = Array.isArray(guessGame.genres) && guessGame.genres.length ? guessGame.genres.slice(0, 2) : ['Unknown'];
    const genreCls = compareStringSets(guessGame.genres, classicTarget.genres);

    // 4. Platforms cell
    const gPlats = Array.isArray(guessGame.platforms) && guessGame.platforms.length
        ? guessGame.platforms.slice(0, 3)
        : [getPlatformHint(guessGame)];
    const tPlats = Array.isArray(classicTarget.platforms) && classicTarget.platforms.length
        ? classicTarget.platforms
        : [getPlatformHint(classicTarget)];
    const platCls = compareStringSets(gPlats, tPlats);

    // 5. Metacritic cell
    const gMc = Number.isFinite(guessGame.metacritic) ? guessGame.metacritic : null;
    const tMc = Number.isFinite(classicTarget.metacritic) ? classicTarget.metacritic : null;
    let mcCls = 'match-miss';
    let mcArrow = '';
    if (gMc !== null && tMc !== null) {
        if (gMc === tMc) mcCls = 'match-exact';
        else {
            if (Math.abs(gMc - tMc) <= 5) mcCls = 'match-partial';
            mcArrow = gMc < tMc ? '<span class="classic-arrow">↑</span>' : '<span class="classic-arrow">↓</span>';
        }
    } else if (gMc === null && tMc === null) {
        mcCls = 'match-exact';
    }

    // 6. ESRB cell
    const gEsrb = guessGame.esrb || 'Unrated';
    const tEsrb = classicTarget.esrb || 'Unrated';
    const esrbCls = gEsrb.toLowerCase() === tEsrb.toLowerCase() ? 'match-exact' : 'match-miss';

    row.innerHTML = `
        <div class="classic-cell cell-game">${thumbHtml}<span>${escapeHtml(guessGame.title)}</span></div>
        <div class="classic-cell ${yearCls}">${escapeHtml(gYear || '?')}${yearArrow}</div>
        <div class="classic-cell ${genreCls}">${escapeHtml(gGenres.join(', '))}</div>
        <div class="classic-cell ${platCls}">${escapeHtml(gPlats.join(', '))}</div>
        <div class="classic-cell ${mcCls}">${gMc !== null ? escapeHtml(gMc) : 'N/A'}${mcArrow}</div>
        <div class="classic-cell ${esrbCls}">${escapeHtml(gEsrb)}</div>
    `;

    classicRowsEl.prepend(row);

    // Hydrate missing thumbnail asynchronously so curated games without RAWG backgroundImage still show real art
    if (!thumbSrc) {
        const placeholder = row.querySelector('.classic-thumb-pending');
        if (placeholder) {
            fetchGamePoster(guessGame.title, guessGame.year).then(url => {
                if (url && row.contains(placeholder)) {
                    guessGame.backgroundImage = url;
                    const img = document.createElement('img');
                    img.className = 'classic-cell-thumb';
                    img.src = url;
                    img.alt = '';
                    img.referrerPolicy = 'no-referrer';
                    placeholder.replaceWith(img);
                }
            });
        }
    }
}

function updateClassicUI() {
    const left = Math.max(0, CLASSIC_MAX_GUESSES - classicGuesses.length);
    if (classicGuessesLeftEl) {
        classicGuessesLeftEl.innerHTML = classicGameOver
            ? (classicWon ? `Daily Solved in <strong>${classicGuesses.length}/${CLASSIC_MAX_GUESSES}</strong>` : `Today's Game: <strong>${escapeHtml(classicTarget ? classicTarget.title : '')}</strong>`)
            : `Daily &middot; <strong>${left}</strong> guess${left === 1 ? '' : 'es'} left`;
    }
    if (classicInput) classicInput.disabled = classicGameOver;
    if (btnClassicGuess) btnClassicGuess.disabled = classicGameOver;
    if (btnClassicGiveUp) btnClassicGiveUp.disabled = classicGameOver;
    if (classicDailyBarEl) {
        classicDailyBarEl.classList.toggle('visible', classicGameOver);
        if (classicGameOver) startDailyCountdown();
    }
}

function finishClassicRound(won, fromRestore = false) {
    classicGameOver = true;
    classicWon = won;
    closeClassicDropdown();

    let xpGain = 0;
    if (!fromRestore) {
        if (won) {
            Sound.correct();
            score++;
            streak++;
            totalCorrect++;
            if (streak > bestStreak) {
                bestStreak = streak;
                stats.bestStreak = bestStreak;
            }
            stats.totalCorrect++;
            stats.played++;
            stats.wins++;
            xpGain = Math.max(15, (CLASSIC_MAX_GUESSES - classicGuesses.length + 1) * 10);
            stats.xp = (stats.xp || 0) + xpGain;
            saveStats(stats);
            runConfetti();
            toastEl.textContent = `Daily Solved! ${classicTarget.title} in ${classicGuesses.length}/${CLASSIC_MAX_GUESSES} (+${xpGain} XP)!`;
        } else {
            Sound.wrong();
            streak = 0;
            totalWrong++;
            stats.totalWrong++;
            stats.played++;
            saveStats(stats);
            toastEl.textContent = `Today's game was ${classicTarget.title}! Come back tomorrow or play Pixel Guess.`;
        }
        saveClassicDailyState();
    }

    scoreVal.textContent = String(score);
    streakVal.textContent = String(streak);
    bestVal.textContent = String(bestStreak);
    updateRankChip();
    updateClassicUI();

    const modalPayload = {
        mode: 'classic',
        won,
        target: classicTarget,
        guessesUsed: classicGuesses.length,
        maxGuesses: CLASSIC_MAX_GUESSES,
        xpGain,
        previewSrc: classicTarget.backgroundImage || pickInGameScreenshot(classicTarget)
    };
    lastDleEndPayload = modalPayload;

    if (!fromRestore) {
        openDleEndModal(modalPayload);
    }
}

function startClassicRound() {
    if (!GAMES.length) return;
    const todayKey = getLocalDateKey();
    const saved = loadClassicDailyState(todayKey);

    classicDailyDate = todayKey;
    closeClassicDropdown();
    closeDleEndModal();

    if (saved && saved.targetTitle) {
        const foundTarget = GAMES.find(g => normalizeGameTitle(g.title) === normalizeGameTitle(saved.targetTitle));
        classicTarget = foundTarget || pickDailyClassicGame(todayKey);
    } else {
        classicTarget = pickDailyClassicGame(todayKey);
    }
    if (!classicTarget) return;

    classicGuesses = [];
    classicGameOver = false;
    classicWon = false;

    if (classicRowsEl) classicRowsEl.innerHTML = '';
    if (classicInput) classicInput.value = '';

    // Restore saved guesses for today
    if (saved && Array.isArray(saved.guesses) && saved.guesses.length) {
        for (const title of saved.guesses) {
            const matched = GAMES.find(g => normalizeGameTitle(g.title) === normalizeGameTitle(title));
            if (matched) {
                classicGuesses.push(matched);
                renderClassicRow(matched, false);
            }
        }
        if (saved.gameOver) {
            finishClassicRound(Boolean(saved.won), true);
            toastEl.textContent = saved.won
                ? `You already solved today's Classic Daily (${classicTarget.title})! Try Pixel Guess while waiting for tomorrow.`
                : `Today's Classic Daily was ${classicTarget.title}. Try Pixel Guess while waiting for tomorrow!`;
            return;
        }
    }

    updateClassicUI();
    toastEl.textContent = 'Classic Daily: guess today\'s mystery video game! Progress persists all day.';
    if (classicInput) classicInput.focus();
}

function closeClassicDropdown() {
    classicDropdownMatches = [];
    classicDropdownIndex = -1;
    if (classicDropdown) {
        classicDropdown.classList.remove('open');
        classicDropdown.innerHTML = '';
    }
}

function renderClassicDropdown(query) {
    if (!classicDropdown || classicGameOver) return;
    const q = normalizeGameTitle(query);
    if (!q) {
        closeClassicDropdown();
        return;
    }

    const guessedKeys = new Set(classicGuesses.map(g => normalizeGameTitle(g.title)));
    const matches = GAMES
        .filter(g => g && !guessedKeys.has(normalizeGameTitle(g.title)))
        .map(g => {
            const norm = normalizeGameTitle(g.title);
            const idx = norm.indexOf(q);
            const hasRich = g.backgroundImage && g.genres && g.genres.length ? 0 : 1;
            return idx === -1 ? null : { game: g, idx, hasRich, len: norm.length };
        })
        .filter(Boolean)
        .sort((a, b) => a.idx - b.idx || a.hasRich - b.hasRich || a.len - b.len)
        .slice(0, 8)
        .map(x => x.game);

    classicDropdownMatches = matches;
    classicDropdownIndex = matches.length ? 0 : -1;

    if (!matches.length) {
        closeClassicDropdown();
        return;
    }

    classicDropdown.innerHTML = '';
    matches.forEach((g, i) => {
        const item = document.createElement('div');
        item.className = `pixel-dd-item${i === classicDropdownIndex ? ' active' : ''}`;
        item.setAttribute('role', 'option');
        item.innerHTML = `<span>${escapeHtml(g.title)}</span><span class="pixel-dd-meta">${escapeHtml(g.year || '')}</span>`;
        item.addEventListener('mousedown', (e) => {
            e.preventDefault();
            submitClassicGuess(g);
        });
        classicDropdown.appendChild(item);
    });
    classicDropdown.classList.add('open');
}

function submitClassicGuess(chosenGame) {
    if (classicGameOver || !classicTarget) return;

    let match = chosenGame;
    if (!match && classicInput) {
        const raw = classicInput.value.trim();
        if (!raw) return;
        const norm = normalizeGameTitle(raw);
        match = GAMES.find(g => normalizeGameTitle(g.title) === norm)
            || classicDropdownMatches[Math.max(0, classicDropdownIndex)]
            || classicDropdownMatches[0];
        if (!match) {
            toastEl.textContent = 'Select a game from the suggestions list.';
            return;
        }
    }
    if (!match) return;

    const normGuess = normalizeGameTitle(match.title);
    if (classicGuesses.some(g => normalizeGameTitle(g.title) === normGuess)) {
        toastEl.textContent = `You already guessed ${match.title}.`;
        return;
    }

    classicGuesses.push(match);
    renderClassicRow(match, true);
    if (classicInput) classicInput.value = '';
    closeClassicDropdown();
    saveClassicDailyState();

    const isCorrect = normGuess === normalizeGameTitle(classicTarget.title);
    if (isCorrect) {
        finishClassicRound(true);
    } else if (classicGuesses.length >= CLASSIC_MAX_GUESSES) {
        finishClassicRound(false);
    } else {
        Sound.wrong();
        updateClassicUI();
        if (classicInput) classicInput.focus();
    }
}

// --- Event Wiring ---
if (btnModeClassic) btnModeClassic.addEventListener('click', () => setMode('classic'));
if (btnModeShowdown) btnModeShowdown.addEventListener('click', () => setMode('showdown'));
if (btnModeEndless) btnModeEndless.addEventListener('click', () => setMode('pixel'));
if (btnModePixel) btnModePixel.addEventListener('click', () => setMode('pixel'));

if (classicInput) {
    classicInput.addEventListener('input', () => renderClassicDropdown(classicInput.value));
    classicInput.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' && classicDropdownMatches.length) {
            e.preventDefault();
            classicDropdownIndex = (classicDropdownIndex + 1) % classicDropdownMatches.length;
            Array.from(classicDropdown.children).forEach((el, idx) => el.classList.toggle('active', idx === classicDropdownIndex));
        } else if (e.key === 'ArrowUp' && classicDropdownMatches.length) {
            e.preventDefault();
            classicDropdownIndex = (classicDropdownIndex - 1 + classicDropdownMatches.length) % classicDropdownMatches.length;
            Array.from(classicDropdown.children).forEach((el, idx) => el.classList.toggle('active', idx === classicDropdownIndex));
        } else if (e.key === 'Enter') {
            e.preventDefault();
            e.stopPropagation();
            if (!classicGameOver) submitClassicGuess();
        } else if (e.key === 'Escape') {
            closeClassicDropdown();
        }
    });
    classicInput.addEventListener('blur', () => setTimeout(closeClassicDropdown, 120));
}
if (btnClassicGuess) btnClassicGuess.addEventListener('click', () => submitClassicGuess());
if (btnClassicGiveUp) btnClassicGiveUp.addEventListener('click', () => {
    if (!classicGameOver && classicTarget) finishClassicRound(false);
});
if (btnClassicViewResult) btnClassicViewResult.addEventListener('click', () => {
    if (lastDleEndPayload && lastDleEndPayload.mode === 'classic') {
        openDleEndModal(lastDleEndPayload);
    }
});

if (btnDleEndNext) btnDleEndNext.addEventListener('click', () => {
    Sound.click();
    closeDleEndModal();
    if (lastDleEndMode === 'pixel') startPixelRound();
});
if (btnDleEndSwitch) btnDleEndSwitch.addEventListener('click', () => {
    closeDleEndModal();
    setMode(lastDleEndMode === 'pixel' ? 'classic' : 'pixel');
});
if (btnDleEndClose) btnDleEndClose.addEventListener('click', closeDleEndModal);
if (dleEndModal) dleEndModal.addEventListener('click', (e) => {
    if (e.target === dleEndModal) closeDleEndModal();
});

if (pixelInput) {
    pixelInput.addEventListener('input', () => renderPixelDropdown(pixelInput.value));
    pixelInput.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' && pixelDropdownMatches.length) {
            e.preventDefault();
            pixelDropdownIndex = (pixelDropdownIndex + 1) % pixelDropdownMatches.length;
            Array.from(pixelDropdown.children).forEach((el, idx) => el.classList.toggle('active', idx === pixelDropdownIndex));
        } else if (e.key === 'ArrowUp' && pixelDropdownMatches.length) {
            e.preventDefault();
            pixelDropdownIndex = (pixelDropdownIndex - 1 + pixelDropdownMatches.length) % pixelDropdownMatches.length;
            Array.from(pixelDropdown.children).forEach((el, idx) => el.classList.toggle('active', idx === pixelDropdownIndex));
        } else if (e.key === 'Enter') {
            e.preventDefault();
            e.stopPropagation();
            if (pixelGameOver) startPixelRound();
            else submitPixelGuess();
        } else if (e.key === 'Escape') {
            closePixelDropdown();
        }
    });
    pixelInput.addEventListener('blur', () => setTimeout(closePixelDropdown, 120));
}
if (btnPixelGuess) btnPixelGuess.addEventListener('click', () => submitPixelGuess());
if (btnPixelSkip) btnPixelSkip.addEventListener('click', () => skipPixelGuess());
if (btnPixelNext) btnPixelNext.addEventListener('click', () => { Sound.click(); startPixelRound(); });

statsBtn.addEventListener('click', () => {
    Sound.click();
    renderStatsModal();
    statsModal.classList.add('active');
});
statsClose.addEventListener('click', () => statsModal.classList.remove('active'));
statsModal.addEventListener('click', e => { if (e.target === statsModal) statsModal.classList.remove('active'); });
resetStatsBtn.addEventListener('click', () => {
    if (confirm('Reset all Gamesdle stats?')) {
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
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (helpModal.classList.contains('active') || statsModal.classList.contains('active')) return;
    if (dleEndModal && dleEndModal.classList.contains('active')) {
        if (e.key === 'Enter' && btnDleEndNext && btnDleEndNext.style.display !== 'none') {
            e.preventDefault();
            btnDleEndNext.click();
        } else if (e.key === 'Escape') {
            closeDleEndModal();
        }
        return;
    }
    if (isEditableTarget(e.target) || isEditableTarget(document.activeElement)) return;
    if (gameMode === 'pixel' || gameMode === 'classic') {
        if (e.key === '?') {
            e.preventDefault();
            helpModal.classList.add('active');
        } else if (e.key === 'Enter' && gameMode === 'pixel' && pixelGameOver) {
            e.preventDefault();
            startPixelRound();
        }
        return;
    }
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
    closeDleEndModal();
    applyModeVisibility('showdown');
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
