// --- Audio & CG Shell Sync ---
function initAudio() {
    if (window.CG && window.CG.audio && typeof window.CG.audio.getContext === 'function') {
        window.CG.audio.getContext();
    }
}

const SFX_PREF_KEY = 'loldle_sfx_enabled';
let sfxEnabled = true;
try { sfxEnabled = localStorage.getItem(SFX_PREF_KEY) !== 'false'; } catch (e) { /* ignore */ }

if (window.CG) {
    try {
        if (localStorage.getItem('sfx_muted') === null && localStorage.getItem(SFX_PREF_KEY) === 'false') {
            window.CG.setMuted(true);
        }
    } catch (e) { /* ignore */ }
    sfxEnabled = !window.CG.isMuted();
    try { localStorage.setItem(SFX_PREF_KEY, String(sfxEnabled)); } catch (e) { /* ignore */ }
    window.CG.onMuteChange((muted) => {
        sfxEnabled = !muted;
        try { localStorage.setItem(SFX_PREF_KEY, String(sfxEnabled)); } catch (e) { /* ignore */ }
    });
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

function getYesterdayDateStr() {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return getLocalDateStr(d);
}

function isMotionOn() {
    return !window.CG || window.CG.getTheme().motion === 'on';
}

const Sound = {
    play(cue) {
        if (!sfxEnabled) return;
        if (window.CG && typeof window.CG.sfx === 'function') {
            window.CG.sfx(cue);
        }
    },
    guess() { this.play('pop'); },
    win() { this.play('win'); },
    lose() { this.play('fail'); },
    invalid() { this.play('wrong'); }
};

function debounce(fn, wait = 150) {
    let t;
    return function(...args) {
        clearTimeout(t);
        t = setTimeout(() => fn.apply(this, args), wait);
    };
}

// Use compact local champions dataset
const CHAMPION_DETAILS_URL = '../data/champion_details.json';

let CHAMPIONS = [];
let TARGET_CHAMP = null;
let TODAY_DATE_STR = getLocalDateStr();
function getLocalDateStr(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
let MAX_GUESSES = 8;

let guessesHistory = [];
let gameOver = false;
let currentMatches = [];
let suggestionActiveIndex = -1;
let lastGameWon = false;
let gameMode = 'daily'; // 'daily' or 'endless'
let gameType = 'classic'; // 'classic' (traits), 'ability' (pixelated icon), or 'groups' (6x4)
let endlessRound = 1;

// DOM Elements
const inputEl = document.getElementById('champ-input');
const inputWrapper = document.getElementById('input-wrapper');
const btnGuess = document.getElementById('btn-guess');
const suggestionsEl = document.getElementById('suggestions');
const guessesContainer = document.getElementById('guesses-container');
const toastEl = document.getElementById('toast');
const hintBox = document.getElementById('hint-box');
const traitHelperEl = document.getElementById('trait-helper');
const btnMusic = document.getElementById('btn-music');
const bgMusic = document.getElementById('bg-music');
const btnStats = document.getElementById('btn-stats');
const btnHelp = document.getElementById('btn-help');
const btnDailyMode = document.getElementById('btn-daily-mode');
const btnEndlessMode = document.getElementById('btn-endless-mode');
const btnTypeClassic = document.getElementById('btn-type-classic');
const btnTypeAbility = document.getElementById('btn-type-ability');
const btnTypeGroups = document.getElementById('btn-type-groups');
const searchContainerEl = document.querySelector('.search-container');
const tableScrollWrapper = document.getElementById('table-scroll-wrapper');
const abilityStageEl = document.getElementById('ability-stage');
const abilityIconCanvas = document.getElementById('ability-icon-canvas');
const abilityClarityEl = document.getElementById('ability-clarity');
let abilityImageObj = null;
let abilityImageSrc = '';
const groupsStageEl = document.getElementById('groups-stage');
const groupsProgressEl = document.getElementById('groups-progress');
const groupsMistakeDotsEl = document.getElementById('groups-mistake-dots');
const groupsSolvedListEl = document.getElementById('groups-solved-list');
const groupsGridEl = document.getElementById('groups-grid');
const btnGroupsShuffle = document.getElementById('btn-groups-shuffle');
const btnGroupsClear = document.getElementById('btn-groups-clear');
const btnGroupsSubmit = document.getElementById('btn-groups-submit');
const btnGroupsNormal = document.getElementById('btn-groups-normal');
const btnGroupsHard = document.getElementById('btn-groups-hard');
let groupsDifficulty = 'normal';
try { if (localStorage.getItem('loldle_groups_diff') === 'hard') groupsDifficulty = 'hard'; } catch (e) { /* ignore */ }
let groupsTargetCount = groupsDifficulty === 'hard' ? 6 : 4;
let groupsMaxMistakes = groupsDifficulty === 'hard' ? 6 : 4;
let groupsData = []; // Array of { id, title, colorIndex, champs: string[] }
let groupsSolved = []; // Array of group ids
let groupsRemaining = []; // Array of champion names on the grid
let groupsSelected = []; // Currently selected champion names (max 4)
let groupsMistakesLeft = groupsMaxMistakes;
let groupsHistory = []; // Array of colorIndex arrays for share grid
let isGroupsAnimating = false;
let groupsLastPoppedId = null;
const GROUPS_EMOJIS = ['🟨', '🟩', '🟦', '🟪', '🟧', '🩵'];
const GROUPS_COLORS = ['#f9df6d', '#a0c35a', '#b0c4ef', '#ba81c5', '#f4a261', '#6fd3c8'];
const abilityGuessesLeftEl = document.getElementById('ability-guesses-left');
const abilityHintsEl = document.getElementById('ability-hints');
const abilityGuessListEl = document.getElementById('ability-guess-list');
const endlessCounterEl = document.getElementById('endless-counter');
const endlessRoundEl = document.getElementById('endless-round');
const endlessStreakEl = document.getElementById('endless-streak');
const endlessBestEl = document.getElementById('endless-best');
const countdownBar = document.getElementById('countdown-bar');
const btnNextRound = document.getElementById('btn-next-round');
const btnNextRoundLose = document.getElementById('btn-next-round-lose');
const btnTryAbility = document.getElementById('btn-try-ability');
const btnTryAbilityLose = document.getElementById('btn-try-ability-lose');

// Modal elements
const victoryModal = document.getElementById('victory-modal');
const gameoverModal = document.getElementById('gameover-modal');
const statsModal = document.getElementById('stats-modal');
const helpModal = document.getElementById('help-modal');

// Stats elements
const statStreakEl = document.getElementById('stat-streak');
const statMaxStreakEl = document.getElementById('stat-max-streak');
const statWinrateEl = document.getElementById('stat-winrate');
const countdownEl = document.getElementById('countdown');

// Victory modal elements
const winAvatar = document.getElementById('win-avatar');
const winName = document.getElementById('win-name');
const winGender = document.getElementById('win-gender');
const winPosition = document.getElementById('win-position');
const winSpecies = document.getElementById('win-species');
const winResource = document.getElementById('win-resource');
const winRange = document.getElementById('win-range');
const winRegion = document.getElementById('win-region');
const winEmojiGrid = document.getElementById('win-emoji-grid');
const guessDistributionEl = document.getElementById('guess-distribution');
const btnShare = document.getElementById('btn-share');
const btnCloseWin = document.getElementById('btn-close-win');

// Game over modal elements
const loseAvatar = document.getElementById('lose-avatar');
const loseName = document.getElementById('lose-name');
const loseGender = document.getElementById('lose-gender');
const losePosition = document.getElementById('lose-position');
const loseSpecies = document.getElementById('lose-species');
const loseResource = document.getElementById('lose-resource');
const loseRange = document.getElementById('lose-range');
const loseRegion = document.getElementById('lose-region');
const loseEmojiGrid = document.getElementById('lose-emoji-grid');
const btnShareLose = document.getElementById('btn-share-lose');
const btnCloseLose = document.getElementById('btn-close-lose');

// Stats modal elements
const statsPlayedEl = document.getElementById('stats-played');
const statsWonEl = document.getElementById('stats-won');
const statsStreakEl = document.getElementById('stats-streak');
const statsMaxStreakEl2 = document.getElementById('stats-max-streak');
const statsEndlessStreakEl = document.getElementById('stats-endless-streak');
const statsEndlessBestEl = document.getElementById('stats-endless-best');
const statsDistributionEl = document.getElementById('stats-distribution');
const btnCloseStats = document.getElementById('btn-close-stats');

// Help modal
const btnCloseHelp = document.getElementById('btn-close-help');

let confettiAnimId = null;

// --- Stats System ---
const STATS_KEY = 'loldle_stats';
const ENDLESS_KEY = 'loldle_endless_stats';

function getStats() {
    const defaultStats = {
        played: 0,
        won: 0,
        currentStreak: 0,
        maxStreak: 0,
        distribution: [0, 0, 0, 0, 0, 0, 0, 0], // guesses 1-8
        lastPlayedDate: null
    };
    try {
        const saved = JSON.parse(localStorage.getItem(STATS_KEY));
        if (saved && typeof saved === 'object') {
            defaultStats.played = sanitizeNonNegInt(saved.played);
            defaultStats.won = sanitizeNonNegInt(saved.won);
            defaultStats.currentStreak = sanitizeNonNegInt(saved.currentStreak);
            defaultStats.maxStreak = sanitizeNonNegInt(saved.maxStreak);
            if (Array.isArray(saved.distribution) && saved.distribution.length === 8) {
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
    try { localStorage.setItem(STATS_KEY, JSON.stringify(stats)); } catch (e) { /* ignore */ }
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
    if (window.CGMP && CGMP.isActive()) return;
    try { localStorage.setItem(ENDLESS_KEY, JSON.stringify(es)); } catch (e) { /* ignore */ }
}

function updateEndlessHUD() {
    const es = getEndlessStats();
    endlessRoundEl.textContent = endlessRound;
    endlessStreakEl.textContent = es.streak;
    endlessBestEl.textContent = es.best;
}

function recordEndlessResult(won) {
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
    statStreakEl.textContent = stats.currentStreak;
    statMaxStreakEl.textContent = stats.maxStreak;
    const winRate = stats.played > 0 ? Math.round((stats.won / stats.played) * 100) : 0;
    statWinrateEl.textContent = winRate + '%';
    updateEndlessHUD();
}

function recordGameResult(won, guessesUsed) {
    const stats = getStats();
    const today = TODAY_DATE_STR;

    if (stats.lastPlayedDate === today) return;

    stats.played++;
    if (won) {
        stats.won++;
        stats.currentStreak = (stats.lastPlayedDate === getYesterdayDateStr()) ? stats.currentStreak + 1 : 1;
        stats.maxStreak = Math.max(stats.maxStreak, stats.currentStreak);
        if (guessesUsed >= 1 && guessesUsed <= 8) {
            stats.distribution[guessesUsed - 1]++;
        }
    } else {
        stats.currentStreak = 0;
    }
    stats.lastPlayedDate = today;
    saveStats(stats);
    updateStatsDisplay();
}

function getDailyTarget() {
    const now = new Date();
    const seed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
    if (gameType === 'ability') {
        return CHAMPIONS[(seed * 31 + 17) % CHAMPIONS.length];
    }
    return CHAMPIONS[seed % CHAMPIONS.length];
}

function getSaveKey() {
    if (gameType === 'groups') return `loldle_groups_${groupsDifficulty}_save_${TODAY_DATE_STR}`;
    return gameType === 'ability'
        ? `loldle_ability_save_${TODAY_DATE_STR}`
        : `loldle_ddragon_save_${TODAY_DATE_STR}`;
}

function syncGroupsDiffUI() {
    if (btnGroupsNormal) btnGroupsNormal.classList.toggle('active', groupsDifficulty === 'normal');
    if (btnGroupsHard) btnGroupsHard.classList.toggle('active', groupsDifficulty === 'hard');
}

function setGroupsDifficulty(next) {
    if (next === groupsDifficulty) return;
    groupsDifficulty = next;
    groupsTargetCount = next === 'hard' ? 6 : 4;
    groupsMaxMistakes = next === 'hard' ? 6 : 4;
    try { localStorage.setItem('loldle_groups_diff', next); } catch (e) { /* ignore */ }
    syncGroupsDiffUI();
    if (window.CG) window.CG.sfx('click');
    if (gameMode === 'endless') {
        startEndlessRound();
    } else {
        resetToDaily();
    }
}

function mulberry32(seed) {
    let a = seed >>> 0;
    return function() {
        a |= 0;
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function shuffleWithRng(arr, rng) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = copy[i];
        copy[i] = copy[j];
        copy[j] = tmp;
    }
    return copy;
}

function buildCategoryCandidates() {
    const buckets = {
        region: new Map(),
        releaseYear: new Map(),
        species: new Map(),
        resource: new Map(),
        position: new Map(),
        range: new Map()
    };

    const add = (map, label, champ, matchFn) => {
        if (!label || label === 'Unknown') return;
        if (!map.has(label)) map.set(label, { label, champs: [], matchFn });
        map.get(label).champs.push(champ);
    };

    CHAMPIONS.forEach(c => {
        if (c.region && c.region !== 'Unknown') {
            add(buckets.region, c.region, c, x => x.region === c.region);
        }
        if (c.releaseYear && c.releaseYear !== 'Unknown') {
            add(buckets.releaseYear, c.releaseYear, c, x => x.releaseYear === c.releaseYear);
        }
        if (c.species && c.species !== 'Unknown') {
            const parts = String(c.species).split(/\s*,\s*/).map(s => s.trim()).filter(Boolean);
            parts.forEach(sp => {
                if (sp === 'Unknown') return;
                add(buckets.species, sp, c, x => String(x.species).split(/\s*,\s*/).map(s => s.trim()).includes(sp));
            });
        }
        if (c.resource && c.resource !== 'Unknown') {
            add(buckets.resource, c.resource, c, x => x.resource === c.resource);
        }
        if (c.position && c.position !== 'Unknown') {
            const parts = String(c.position).split(/\s*,\s*/).map(s => s.trim()).filter(Boolean);
            if (parts.length === 1) {
                const pos = parts[0];
                add(buckets.position, pos, c, x => String(x.position).split(/\s*,\s*/).map(s => s.trim()).includes(pos));
            }
        }
        if (c.range === 'Melee' || c.range === 'Ranged') {
            add(buckets.range, c.range, c, x => x.range === c.range);
        }
    });

    const formatTitle = (type, label) => {
        if (type === 'region') return `Region: ${label}`;
        if (type === 'releaseYear') return `Released in ${label}`;
        if (type === 'species') return `Species: ${label}`;
        if (type === 'resource') return `Resource: ${label}`;
        if (type === 'position') return `Role: ${label}`;
        if (type === 'range') return `${label} Champions`;
        return label;
    };

    const result = {};
    Object.keys(buckets).forEach(type => {
        result[type] = Array.from(buckets[type].values())
            .filter(entry => entry.champs.length >= 4)
            .map(entry => ({
                type,
                label: entry.label,
                title: formatTitle(type, entry.label),
                champs: entry.champs,
                matchFn: entry.matchFn
            }));
    });
    return result;
}

function generateGroupsPuzzle(seed, groupCount = groupsTargetCount) {
    const rng = mulberry32(seed);
    const candidatesByType = buildCategoryCandidates();
    const typeOrder = ['region', 'releaseYear', 'species', 'resource', 'position', 'range'];

    for (let attempt = 0; attempt < 25; attempt++) {
        const chosen = [];
        const usedNames = new Set();
        const shuffledTypes = shuffleWithRng(typeOrder, rng).slice(0, groupCount);

        for (const type of shuffledTypes) {
            const pool = shuffleWithRng(candidatesByType[type] || [], rng);
            let picked = null;
            for (const cand of pool) {
                const available = cand.champs.filter(c => !usedNames.has(c.name));
                if (available.length < 4) continue;
                // Prefer champs that do NOT match any already-chosen group's criterion
                const nonOverlapping = available.filter(c => !chosen.some(g => g.matchFn(c)));
                const pickFrom = nonOverlapping.length >= 4 ? nonOverlapping : available;
                const four = shuffleWithRng(pickFrom, rng).slice(0, 4);
                picked = {
                    id: chosen.length,
                    title: cand.title,
                    colorIndex: chosen.length,
                    champs: four.map(c => c.name),
                    matchFn: cand.matchFn
                };
                break;
            }
            if (picked) {
                picked.champs.forEach(n => usedNames.add(n));
                chosen.push(picked);
            }
        }

        if (chosen.length === groupCount) {
            return chosen.map(g => ({
                id: g.id,
                title: g.title,
                colorIndex: g.colorIndex,
                champs: g.champs
            }));
        }
    }
    return [];
}

function startGroupsGame(seed) {
    groupsTargetCount = groupsDifficulty === 'hard' ? 6 : 4;
    groupsMaxMistakes = groupsDifficulty === 'hard' ? 6 : 4;
    groupsData = generateGroupsPuzzle(seed, groupsTargetCount);
    groupsSolved = [];
    groupsSelected = [];
    groupsMistakesLeft = groupsMaxMistakes;
    groupsHistory = [];
    isGroupsAnimating = false;
    groupsLastPoppedId = null;
    groupsRemaining = shuffleWithRng(groupsData.flatMap(g => g.champs), mulberry32(seed + 999));
    gameOver = false;
    lastGameWon = false;
    syncGroupsDiffUI();
    renderGroupsStage();
    toastEl.textContent = 'Pick 4 champions that share something in common!';
}

function renderGroupsStage() {
    if (!groupsStageEl || gameType !== 'groups') return;

    const totalGroups = groupsData.length || groupsTargetCount;
    if (groupsProgressEl) {
        groupsProgressEl.innerHTML = `Solved: <strong>${groupsSolved.length}</strong> / ${totalGroups}`;
    }
    if (groupsMistakeDotsEl) {
        groupsMistakeDotsEl.innerHTML = '';
        for (let i = 0; i < groupsMaxMistakes; i++) {
            const dot = document.createElement('span');
            dot.className = 'mistake-dot' + (i >= groupsMistakesLeft ? ' used' : '');
            groupsMistakeDotsEl.appendChild(dot);
        }
    }

    if (groupsSolvedListEl) {
        groupsSolvedListEl.innerHTML = '';
        groupsSolved.forEach(gid => {
            const g = groupsData.find(x => x.id === gid);
            if (!g) return;
            const banner = document.createElement('div');
            banner.className = `group-banner group-color-${g.colorIndex % 6}` + (gid === groupsLastPoppedId ? ' banner-pop' : '');
            const title = document.createElement('div');
            title.className = 'group-banner-title';
            title.textContent = g.title;

            const avatars = document.createElement('div');
            avatars.className = 'group-banner-avatars';
            g.champs.forEach(name => {
                const c = CHAMPIONS.find(x => x.name === name);
                const card = document.createElement('div');
                card.className = 'group-banner-card';
                if (c && c.image) {
                    const img = document.createElement('img');
                    img.src = c.image;
                    img.alt = c.name;
                    card.appendChild(img);
                }
                const cap = document.createElement('span');
                cap.textContent = c ? c.name : name;
                card.appendChild(cap);
                avatars.appendChild(card);
            });

            banner.appendChild(title);
            banner.appendChild(avatars);
            groupsSolvedListEl.appendChild(banner);
        });
    }

    if (groupsGridEl) {
        groupsGridEl.innerHTML = '';
        groupsRemaining.forEach(name => {
            const champ = CHAMPIONS.find(c => c.name === name);
            if (!champ) return;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.dataset.champ = name;
            btn.className = 'group-tile' + (groupsSelected.includes(name) ? ' selected' : '');
            btn.disabled = gameOver || isGroupsAnimating;

            const img = document.createElement('img');
            img.src = champ.image;
            img.alt = champ.name;
            const label = document.createElement('span');
            label.textContent = champ.name;

            btn.appendChild(img);
            btn.appendChild(label);
            btn.addEventListener('click', () => toggleGroupTile(name));
            groupsGridEl.appendChild(btn);
        });
    }

    if (btnGroupsClear) btnGroupsClear.disabled = gameOver || isGroupsAnimating || groupsSelected.length === 0;
    if (btnGroupsShuffle) btnGroupsShuffle.disabled = gameOver || isGroupsAnimating || groupsRemaining.length <= 1;
    if (btnGroupsSubmit) {
        btnGroupsSubmit.disabled = gameOver || isGroupsAnimating || groupsSelected.length !== 4;
        btnGroupsSubmit.textContent = `Submit (${groupsSelected.length}/4)`;
    }
}

function animateGroupIntoBanner(group, onDone) {
    if (!isMotionOn() || !groupsGridEl || !groupsSolvedListEl) {
        groupsSolved.push(group.id);
        groupsLastPoppedId = group.id;
        groupsRemaining = groupsRemaining.filter(n => !group.champs.includes(n));
        groupsSelected = [];
        renderGroupsStage();
        if (onDone) onDone();
        return;
    }

    const accentColor = GROUPS_COLORS[group.colorIndex % GROUPS_COLORS.length];
    const tileEls = group.champs
        .map(name => groupsGridEl.querySelector(`.group-tile[data-champ="${CSS.escape(name)}"]`))
        .filter(Boolean);

    if (tileEls.length === 0) {
        groupsSolved.push(group.id);
        groupsLastPoppedId = group.id;
        groupsRemaining = groupsRemaining.filter(n => !group.champs.includes(n));
        groupsSelected = [];
        renderGroupsStage();
        if (onDone) onDone();
        return;
    }

    // Highlight and pulse the 4 matching tiles with their group color
    tileEls.forEach(el => {
        el.style.borderColor = accentColor;
        el.style.boxShadow = `0 0 0 3px ${accentColor}, 0 0 18px ${accentColor}`;
        el.classList.add('grouping-pulse');
    });

    setTimeout(() => {
        const listRect = groupsSolvedListEl.getBoundingClientRect();
        const targetCenterY = listRect.bottom + 24;
        const targetWidth = Math.min(listRect.width, 460);
        const startX = listRect.left + (listRect.width - targetWidth) / 2;
        const clones = [];

        tileEls.forEach((el, i) => {
            const rect = el.getBoundingClientRect();
            const clone = document.createElement('div');
            clone.className = 'group-fly-clone';
            clone.style.left = rect.left + 'px';
            clone.style.top = rect.top + 'px';
            clone.style.width = rect.width + 'px';
            clone.style.height = rect.height + 'px';
            clone.style.border = `2.5px solid ${accentColor}`;

            const img = el.querySelector('img');
            if (img) {
                const imgClone = document.createElement('img');
                imgClone.src = img.src;
                imgClone.alt = '';
                clone.appendChild(imgClone);
            }

            document.body.appendChild(clone);
            clones.push({ clone, rect, slot: i });
            el.style.opacity = '0';
        });

        // Trigger smooth flight toward the new banner row
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                clones.forEach(({ clone, rect, slot }) => {
                    const slotX = startX + (targetWidth / 4) * slot + (targetWidth / 8) - rect.width / 2;
                    const dx = slotX - rect.left;
                    const dy = targetCenterY - rect.height / 2 - rect.top;
                    clone.style.transform = `translate(${dx}px, ${dy}px) scale(0.55)`;
                    clone.style.opacity = '0.25';
                });
            });
        });

        setTimeout(() => {
            clones.forEach(({ clone }) => clone.remove());
            groupsSolved.push(group.id);
            groupsLastPoppedId = group.id;
            groupsRemaining = groupsRemaining.filter(n => !group.champs.includes(n));
            groupsSelected = [];
            renderGroupsStage();
            if (onDone) onDone();
        }, 460);
    }, 220);
}

function revealRemainingGroupsAnimated(onComplete) {
    const remainingGroups = groupsData.filter(g => !groupsSolved.includes(g.id));
    if (remainingGroups.length === 0) {
        if (onComplete) onComplete();
        return;
    }
    const nextGroup = remainingGroups[0];
    animateGroupIntoBanner(nextGroup, () => {
        setTimeout(() => revealRemainingGroupsAnimated(onComplete), 140);
    });
}

function toggleGroupTile(name) {
    if (gameOver || isGroupsAnimating) return;
    initAudio();
    const idx = groupsSelected.indexOf(name);
    if (idx >= 0) {
        groupsSelected.splice(idx, 1);
    } else if (groupsSelected.length < 4) {
        groupsSelected.push(name);
    } else {
        if (window.CG) window.CG.sfx('wrong');
        return;
    }
    if (window.CG) window.CG.sfx('click');
    renderGroupsStage();
}

function submitGroupsSelection() {
    if (gameOver || isGroupsAnimating || groupsSelected.length !== 4) return;
    initAudio();

    // Record color row for share grid
    const colorRow = groupsSelected.map(name => {
        const g = groupsData.find(x => x.champs.includes(name));
        return g ? g.colorIndex : 0;
    });
    groupsHistory.push(colorRow);

    const matchedGroup = groupsData.find(
        g => !groupsSolved.includes(g.id) && groupsSelected.every(name => g.champs.includes(name))
    );

    if (matchedGroup) {
        isGroupsAnimating = true;
        Sound.guess();
        renderGroupsStage();
        animateGroupIntoBanner(matchedGroup, () => {
            isGroupsAnimating = false;
            if (groupsSolved.length === groupsData.length) {
                gameOver = true;
                lastGameWon = true;
                Sound.win();
                toastEl.textContent = `Amazing! All ${groupsData.length} groups solved!`;
                if (gameMode === 'endless') recordEndlessResult(true);
                else saveGroupsProgress(true);
                renderGroupsStage();
                if (window.CG) window.CG.toast(`All ${groupsData.length} groups solved!`);
            } else {
                toastEl.textContent = `Matched: ${matchedGroup.title}! (${groupsData.length - groupsSolved.length} left)`;
                if (gameMode === 'daily') saveGroupsProgress(false);
                renderGroupsStage();
            }
        });
        return;
    }

    // Check if 3 of 4 belong to the same unsolved group
    let maxInOneGroup = 0;
    groupsData.forEach(g => {
        if (groupsSolved.includes(g.id)) return;
        const count = groupsSelected.filter(n => g.champs.includes(n)).length;
        if (count > maxInOneGroup) maxInOneGroup = count;
    });

    groupsMistakesLeft = Math.max(0, groupsMistakesLeft - 1);
    Sound.invalid();
    if (groupsGridEl && isMotionOn()) {
        groupsGridEl.classList.remove('shake');
        void groupsGridEl.offsetWidth;
        groupsGridEl.classList.add('shake');
    }

    if (groupsMistakesLeft === 0) {
        gameOver = true;
        lastGameWon = false;
        isGroupsAnimating = true;
        Sound.lose();
        groupsSelected = [];
        toastEl.textContent = 'Out of mistakes! Grouping remaining champions...';
        renderGroupsStage();
        revealRemainingGroupsAnimated(() => {
            isGroupsAnimating = false;
            groupsRemaining = [];
            toastEl.textContent = 'Out of mistakes! All groups revealed.';
            if (gameMode === 'endless') recordEndlessResult(false);
            else saveGroupsProgress(false);
            renderGroupsStage();
        });
    } else {
        toastEl.textContent = maxInOneGroup === 3
            ? `One away! ${groupsMistakesLeft} mistake${groupsMistakesLeft === 1 ? '' : 's'} left.`
            : `Not a match. ${groupsMistakesLeft} mistake${groupsMistakesLeft === 1 ? '' : 's'} left.`;
        if (gameMode === 'daily') saveGroupsProgress(false);
        renderGroupsStage();
    }
}

function saveGroupsProgress(passed = false) {
    if (window.CGMP && CGMP.isActive()) return;
    try {
        localStorage.setItem(getSaveKey(), JSON.stringify({
            date: TODAY_DATE_STR,
            groupsData,
            groupsSolved,
            groupsRemaining,
            groupsMistakesLeft,
            groupsHistory,
            gameOver,
            passed
        }));
    } catch (e) { /* ignore */ }
}

function restoreGroupsProgress() {
    let saved = null;
    try {
        saved = JSON.parse(localStorage.getItem(getSaveKey()));
    } catch (e) { saved = null; }
    if (!saved || saved.date !== TODAY_DATE_STR || !Array.isArray(saved.groupsData) || saved.groupsData.length !== groupsTargetCount) return false;
    groupsData = saved.groupsData;
    groupsSolved = Array.isArray(saved.groupsSolved) ? saved.groupsSolved : [];
    groupsRemaining = Array.isArray(saved.groupsRemaining) ? saved.groupsRemaining : [];
    groupsSelected = [];
    groupsMistakesLeft = typeof saved.groupsMistakesLeft === 'number' && Number.isFinite(saved.groupsMistakesLeft) ? saved.groupsMistakesLeft : groupsMaxMistakes;
    groupsHistory = Array.isArray(saved.groupsHistory) ? saved.groupsHistory : [];
    gameOver = Boolean(saved.gameOver);
    lastGameWon = Boolean(saved.passed);
    renderGroupsStage();
    if (gameOver) {
        toastEl.textContent = lastGameWon ? 'Daily Groups Solved!' : 'Out of mistakes! All groups revealed.';
    }
    return true;
}

function getAbilityWrongCount() {
    if (!TARGET_CHAMP) return 0;
    return guessesHistory.filter(name => name !== TARGET_CHAMP.name).length;
}

const ABILITY_PIXEL_LEVELS = [5, 7, 10, 13, 18, 24, 32, 44];

function getAbilityPixelSize(wrongCount, revealed) {
    if (revealed) return 0; // 0 = full resolution
    return ABILITY_PIXEL_LEVELS[Math.min(wrongCount, ABILITY_PIXEL_LEVELS.length - 1)];
}

function drawPixelatedAbilityIcon(img, pixelSize) {
    if (!abilityIconCanvas || !img || !img.complete || !img.naturalWidth) return;
    const w = abilityIconCanvas.width;
    const h = abilityIconCanvas.height;
    const ctx = abilityIconCanvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, w, h);

    if (!pixelSize || pixelSize <= 0) {
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(img, 0, 0, w, h);
        abilityIconCanvas.classList.add('revealed');
        return;
    }

    abilityIconCanvas.classList.remove('revealed');
    const off = document.createElement('canvas');
    off.width = pixelSize;
    off.height = pixelSize;
    const offCtx = off.getContext('2d');
    if (!offCtx) return;

    offCtx.imageSmoothingEnabled = true;
    offCtx.drawImage(img, 0, 0, pixelSize, pixelSize);

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, 0, 0, pixelSize, pixelSize, 0, 0, w, h);
}

function updateAbilityStage() {
    if (!abilityStageEl || !TARGET_CHAMP || gameType !== 'ability') return;
    const wrongCount = getAbilityWrongCount();
    const revealed = gameOver;
    const pixelSize = getAbilityPixelSize(wrongCount, revealed);
    const clarityPct = revealed
        ? 100
        : Math.max(0, Math.min(99, Math.round((wrongCount / MAX_GUESSES) * 100)));

    const targetSrc = TARGET_CHAMP.abilityIcon || '';
    if (abilityIconCanvas && targetSrc) {
        if (abilityImageSrc !== targetSrc || !abilityImageObj) {
            abilityImageSrc = targetSrc;
            const img = new Image();
            img.onload = () => {
                if (abilityImageSrc !== targetSrc) return;
                abilityImageObj = img;
                const latestWrong = getAbilityWrongCount();
                drawPixelatedAbilityIcon(img, getAbilityPixelSize(latestWrong, gameOver));
            };
            img.onerror = () => {
                if (abilityImageSrc !== targetSrc || !abilityIconCanvas) return;
                const ctx = abilityIconCanvas.getContext('2d');
                if (!ctx) return;
                ctx.clearRect(0, 0, abilityIconCanvas.width, abilityIconCanvas.height);
                ctx.fillStyle = 'rgba(255,255,255,0.65)';
                ctx.font = '700 14px sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('Icon unavailable', abilityIconCanvas.width / 2, abilityIconCanvas.height / 2);
            };
            img.src = targetSrc;
            abilityImageObj = img;
            const ctx = abilityIconCanvas.getContext('2d');
            if (ctx) ctx.clearRect(0, 0, abilityIconCanvas.width, abilityIconCanvas.height);
        } else if (abilityImageObj.complete && abilityImageObj.naturalWidth) {
            drawPixelatedAbilityIcon(abilityImageObj, pixelSize);
        }
    }
    if (abilityClarityEl) {
        abilityClarityEl.innerHTML = revealed
            ? `Clarity: <strong>100%</strong>`
            : `Clarity: <strong>${clarityPct}%</strong> (${pixelSize}&times;${pixelSize})`;
    }
    if (abilityGuessesLeftEl) {
        const left = Math.max(0, MAX_GUESSES - guessesHistory.length);
        abilityGuessesLeftEl.textContent = revealed
            ? (lastGameWon ? `Solved in ${guessesHistory.length}/${MAX_GUESSES}` : `Answer: ${TARGET_CHAMP.name}`)
            : `${left} guess${left === 1 ? '' : 'es'} left`;
    }

    if (abilityHintsEl) {
        abilityHintsEl.innerHTML = '';

        const h1 = document.createElement('div');
        h1.className = 'clue-pill' + (wrongCount >= 2 || revealed ? ' unlocked' : '');
        if (wrongCount >= 2 || revealed) {
            h1.innerHTML = `<i class="fa-solid fa-map-location-dot"></i> <strong>Region:</strong> ${escapeHtml(TARGET_CHAMP.region)} &middot; <strong>Pos:</strong> ${escapeHtml(TARGET_CHAMP.position)}`;
        } else {
            h1.innerHTML = `<i class="fa-solid fa-lock"></i> Hint 1 (${2 - wrongCount} wrong left)`;
        }
        abilityHintsEl.appendChild(h1);

        const h2 = document.createElement('div');
        h2.className = 'clue-pill' + (wrongCount >= 4 || revealed ? ' unlocked' : '');
        if (wrongCount >= 4 || revealed) {
            h2.innerHTML = `<i class="fa-solid fa-lightbulb"></i> <strong>Ability:</strong> "${escapeHtml(TARGET_CHAMP.abilityName || 'Signature Skill')}" &middot; <strong>${escapeHtml(TARGET_CHAMP.releaseYear)}</strong>`;
        } else {
            h2.innerHTML = `<i class="fa-solid fa-lock"></i> Hint 2 (${4 - wrongCount} wrong left)`;
        }
        abilityHintsEl.appendChild(h2);
    }
}

function renderAbilityGuessChip(champ, isCorrect) {
    if (!abilityGuessListEl || !champ) return;
    const chip = document.createElement('div');
    chip.className = 'ability-guess-chip' + (isCorrect ? ' correct' : '');

    const img = document.createElement('img');
    img.src = champ.image;
    img.alt = champ.name;

    const name = document.createElement('span');
    name.textContent = champ.name;

    const status = document.createElement('i');
    status.className = `fa-solid ${isCorrect ? 'fa-check' : 'fa-xmark'} ability-chip-status`;

    chip.appendChild(img);
    chip.appendChild(name);
    chip.appendChild(status);
    abilityGuessListEl.insertBefore(chip, abilityGuessListEl.firstChild);
}

function syncGameTypeUI() {
    const isAbility = gameType === 'ability';
    const isGroups = gameType === 'groups';
    if (btnTypeClassic) btnTypeClassic.classList.toggle('active', gameType === 'classic');
    if (btnTypeAbility) btnTypeAbility.classList.toggle('active', isAbility);
    if (btnTypeGroups) btnTypeGroups.classList.toggle('active', isGroups);
    if (abilityStageEl) abilityStageEl.classList.toggle('visible', isAbility);
    if (groupsStageEl) groupsStageEl.classList.toggle('visible', isGroups);
    if (tableScrollWrapper) tableScrollWrapper.style.display = gameType === 'classic' ? '' : 'none';
    if (searchContainerEl) searchContainerEl.style.display = isGroups ? 'none' : '';
    if (gameType !== 'classic') {
        if (traitHelperEl) {
            traitHelperEl.classList.remove('visible');
            traitHelperEl.innerHTML = '';
        }
        if (hintBox) {
            hintBox.classList.remove('visible');
            hintBox.innerHTML = '';
        }
    }
}

function setGameType(nextType) {
    if (nextType === gameType) return;
    gameType = nextType;
    syncGameTypeUI();
    if (window.CG) window.CG.sfx('click');
    if (gameMode === 'endless') {
        startEndlessRound();
    } else {
        resetToDaily();
    }
}

if (btnTypeClassic) btnTypeClassic.addEventListener('click', () => setGameType('classic'));
if (btnTypeAbility) btnTypeAbility.addEventListener('click', () => setGameType('ability'));
if (btnTypeGroups) btnTypeGroups.addEventListener('click', () => setGameType('groups'));
if (btnGroupsShuffle) {
    btnGroupsShuffle.addEventListener('click', () => {
        if (gameOver) return;
        groupsRemaining = shuffleWithRng(groupsRemaining, Math.random);
        if (window.CG) window.CG.sfx('click');
        renderGroupsStage();
    });
}
if (btnGroupsClear) {
    btnGroupsClear.addEventListener('click', () => {
        groupsSelected = [];
        if (window.CG) window.CG.sfx('click');
        renderGroupsStage();
    });
}
if (btnGroupsSubmit) {
    btnGroupsSubmit.addEventListener('click', submitGroupsSelection);
}
if (btnGroupsNormal) btnGroupsNormal.addEventListener('click', () => setGroupsDifficulty('normal'));
if (btnGroupsHard) btnGroupsHard.addEventListener('click', () => setGroupsDifficulty('hard'));
syncGroupsDiffUI();
syncGameTypeUI();

// --- Countdown Timer ---
function updateCountdown() {
    const todayStr = getLocalDateStr();
    if (todayStr !== TODAY_DATE_STR) {
        TODAY_DATE_STR = todayStr;
        if (gameMode === 'daily') resetToDaily();
    }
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
function getEmojiGridRows() {
    if (gameType === 'groups') {
        return groupsHistory.map(row => row.map(idx => GROUPS_EMOJIS[idx % GROUPS_EMOJIS.length]).join(''));
    }
    if (gameType === 'ability') {
        const row = guessesHistory.map(champName => champName === TARGET_CHAMP.name ? '🟩' : '🟥').join('');
        return row ? [row] : [];
    }
    const attrKeys = ['gender', 'position', 'species', 'resource', 'range', 'region'];
    return guessesHistory.map(champName => {
        const champ = CHAMPIONS.find(c => c.name === champName);
        if (!champ) return '';
        return attrKeys.map(key => {
            const status = compareAttribute(champ[key], TARGET_CHAMP[key]);
            if (status === 'correct') return '🟩';
            if (status === 'partial') return '🟨';
            return '⬛';
        }).join('');
    }).filter(Boolean);
}

function buildShareText() {
    return window.location.href.split(/[?#]/)[0];
}

function renderEmojiGridPreview(container) {
    if (!container) return;
    const rows = getEmojiGridRows();
    container.innerHTML = rows.join('<br>');
    container.style.display = rows.length ? 'block' : 'none';
}

async function shareResults(btn, won) {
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
    btn.classList.add('copied');
    btn.innerHTML = '<i class="fa-solid fa-check"></i> Copied!';
    if (window.CG) window.CG.toast('Share grid copied to clipboard!');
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

// --- Confetti (Motion-gated) ---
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

    const pieces = Array.from({ length: 140 }, () => ({
        x: Math.random() * width,
        y: Math.random() * height - height,
        size: Math.random() * 12 + 6,
        color: ['#f0c040', '#1e90ff', '#22c55e', '#eab308', '#ef4444', '#c8aa3c'][Math.floor(Math.random() * 6)],
        speedY: Math.random() * 120 + 80,
        speedX: (Math.random() - 0.5) * 120,
        rotation: Math.random() * 360,
        rotationSpeed: (Math.random() - 0.5) * 360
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

if (window.CG) {
    window.CG.onThemeChange((theme) => {
        if (theme.motion !== 'on') stopConfetti();
    });
}

// --- Guess Distribution Display ---
function renderGuessDistribution(container, stats, highlightGuess = null) {
    container.innerHTML = '';
    const maxCount = Math.max(...stats.distribution, 1);
    for (let i = 0; i < 8; i++) {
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

// --- Background Music Control ---
window.AtelierMedia.initMusic({
    key: 'loldle',
    button: btnMusic,
    audio: bgMusic,
    baseScale: 0.14,
    fallbackScale: 0.08,
    onPlaying: () => { if (toastEl) toastEl.textContent = "Guess today's mystery champion!"; },
    onBlocked: () => { if (toastEl) toastEl.textContent = 'Click anywhere on the page to enable audio.'; },
    onError: () => { if (toastEl) toastEl.textContent = 'Background music failed to load.'; }
});

// --- Stats Modal ---
btnStats.addEventListener('click', () => {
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

btnCloseStats.addEventListener('click', () => hideModal(statsModal));

// --- Help Modal ---
btnHelp.addEventListener('click', () => showModal(helpModal));
btnCloseHelp.addEventListener('click', () => hideModal(helpModal));

// --- Mode Switching ---
function setGameMode(mode) {
    gameMode = mode;
    if (window.CG) window.CG.sfx('click');
    if (mode === 'daily') {
        btnDailyMode.classList.add('active');
        btnEndlessMode.classList.remove('active');
        endlessCounterEl.classList.remove('visible');
        if (countdownBar) countdownBar.style.display = 'flex';
        inputEl.placeholder = "Enter champion name...";
        toastEl.textContent = "Guess today's mystery champion!";
        resetToDaily();
    } else {
        btnEndlessMode.classList.add('active');
        btnDailyMode.classList.remove('active');
        endlessCounterEl.classList.add('visible');
        if (countdownBar) countdownBar.style.display = 'none';
        inputEl.placeholder = "Enter champion name...";
        toastEl.textContent = "Endless mode! Guess the mystery champion!";
        startEndlessRound();
    }
}

function resetBoard() {
    guessesHistory = [];
    gameOver = false;
    lastGameWon = false;
    guessesContainer.innerHTML = '';
    if (abilityGuessListEl) abilityGuessListEl.innerHTML = '';
    if (abilityHintsEl) abilityHintsEl.innerHTML = '';
    hintBox.classList.remove('visible');
    hintBox.innerHTML = '';
    traitHelperEl.classList.remove('visible');
    traitHelperEl.innerHTML = '';
    inputEl.disabled = false;
    btnGuess.disabled = false;
    inputEl.value = '';
    suggestionsEl.style.display = 'none';
    currentMatches = [];
    suggestionActiveIndex = -1;
    btnShare.style.display = 'flex';
    btnShareLose.style.display = 'flex';
    btnNextRound.style.display = gameMode === 'endless' ? 'flex' : 'none';
    btnNextRoundLose.style.display = gameMode === 'endless' ? 'flex' : 'none';
    syncGameTypeUI();
}

function startEndlessRound() {
    resetBoard();
    if (gameType === 'groups') {
        const seed = Math.floor(Math.random() * 1000000000);
        startGroupsGame(seed);
        updateEndlessHUD();
        toastEl.textContent = `Groups Endless Round ${endlessRound}! Find all ${groupsTargetCount} groups!`;
        return;
    }
    TARGET_CHAMP = CHAMPIONS[Math.floor(Math.random() * CHAMPIONS.length)];
    updateEndlessHUD();
    if (gameType === 'ability') {
        updateAbilityStage();
        toastEl.textContent = `Ability Endless Round ${endlessRound}! Guess from the icon!`;
    } else {
        toastEl.textContent = `Endless Round ${endlessRound}! Guess the mystery champion!`;
    }
}

function resetToDaily() {
    resetBoard();
    if (gameType === 'groups') {
        if (!restoreGroupsProgress()) {
            const now = new Date();
            const baseSeed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
            const seed = groupsDifficulty === 'hard' ? baseSeed * 13 + 7 : baseSeed;
            startGroupsGame(seed);
        }
        return;
    }
    TARGET_CHAMP = getDailyTarget();
    restoreProgress();
    if (gameType === 'ability') {
        updateAbilityStage();
        if (!gameOver) {
            toastEl.textContent = "Guess today's champion from their pixelated ability icon!";
        }
    } else if (!gameOver) {
        toastEl.textContent = "Guess today's mystery champion!";
    }
}

btnDailyMode.addEventListener('click', () => {
    if (gameMode === 'daily') return;
    setGameMode('daily');
});

btnEndlessMode.addEventListener('click', () => {
    if (gameMode === 'endless') return;
    setGameMode('endless');
});

// --- Victory Modal ---
btnCloseWin.addEventListener('click', () => {
    hideModal(victoryModal);
    stopConfetti();
});

btnShare.addEventListener('click', () => shareResults(btnShare, true));

// Next round in endless mode
btnNextRound.addEventListener('click', () => {
    hideModal(victoryModal);
    stopConfetti();
    endlessRound++;
    startEndlessRound();
});

btnNextRoundLose.addEventListener('click', () => {
    hideModal(gameoverModal);
    endlessRound++;
    startEndlessRound();
});

if (btnTryAbility) {
    btnTryAbility.addEventListener('click', () => {
        hideModal(victoryModal);
        stopConfetti();
        setGameType('ability');
    });
}

if (btnTryAbilityLose) {
    btnTryAbilityLose.addEventListener('click', () => {
        hideModal(gameoverModal);
        setGameType('ability');
    });
}

// --- Game Over Modal ---
btnCloseLose.addEventListener('click', () => hideModal(gameoverModal));
btnShareLose.addEventListener('click', () => shareResults(btnShareLose, false));

// --- Keyboard Shortcuts ---
document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (isEditableTarget(e.target) || isEditableTarget(document.activeElement)) return;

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

// --- Inference Helpers ---
function inferGenderFromLore(lore) {
    if (!lore) return 'Unknown';
    const low = lore.toLowerCase();
    if (/\b(she|her|hers)\b/.test(low)) return 'Female';
    if (/\b(he|his|him)\b/.test(low)) return 'Male';
    if (/\b(they|their|theirs)\b/.test(low)) return 'Other';
    return 'Unknown';
}

function inferRegionFromLore(text) {
    if (!text) return null;
    const low = text.toLowerCase();
    const regions = {
        'demacia': 'Demacia',
        'noxus': 'Noxus',
        'ionia': 'Ionia',
        'freljord': 'Freljord',
        'piltover': 'Piltover',
        'zaun': 'Zaun',
        'bilgewater': 'Bilgewater',
        'shurima': 'Shurima',
        'bandle': 'Bandle City',
        'ixtal': 'Ixtal',
        'targon': 'Targon',
        'shadow isles': 'Shadow Isles',
        'runeterra': 'Runeterra',
        'the void': 'The Void',
        'void': 'The Void',
        'mount targon': 'Targon'
    };

    for (const key in regions) {
        if (low.includes(key)) return regions[key];
    }

    if (/\b(isles|isle|island|shadows|shadow)\b/.test(low)) return 'Shadow Isles';
    if (/\b(piltover|zaun|city|city-state)\b/.test(low)) return 'Piltover/Zaun';

    return null;
}

function inferSpeciesFromLore(text) {
    if (!text) return null;
    const low = text.toLowerCase();
    const speciesMap = {
        'vastaya': 'Vastaya',
        'vastayan': 'Vastaya',
        'yordle': 'Yordle',
        'human': 'Human',
        'voidborn': 'Void',
        'void': 'Void',
        'spirit': 'Spirit',
        'undead': 'Undead',
        'undying': 'Undead',
        'demon': 'Demon',
        'dragon': 'Dragon',
        'ascended': 'Ascended',
        'darkin': 'Darkin',
        'celestial': 'Celestial',
        'golem': 'Construct',
        'hextech': 'Hextech',
        'machine': 'Construct',
        'robot': 'Construct',
        'fox': 'Vastaya',
        'spider': 'Monster',
        'monkey': 'Primate',
        'lion': 'Beast',
        'wolf': 'Beast',
        'rabbit': 'Beast'
    };

    for (const key in speciesMap) {
        if (low.includes(key)) return speciesMap[key];
    }

    const titleSpecies = (text.match(/the\s([a-z\-\s]{3,30})/i) || [])[1];
    if (titleSpecies) {
        for (const key in speciesMap) {
            if (titleSpecies.toLowerCase().includes(key)) return speciesMap[key];
        }
    }

    return null;
}

function normalizeName(name) {
    if (!name) return '';
    return String(name).toLowerCase().replace(/[^a-z0-9]/g, '');
}

function mapMerakiPositions(positions) {
    if (!positions || positions.length === 0) return 'Unknown';
    const pos = positions.map(p => p.toLowerCase());
    if (pos.includes('top')) return 'Top';
    if (pos.includes('middle') || pos.includes('mid')) return 'Middle';
    if (pos.includes('bottom') || pos.includes('adc')) return 'Bottom';
    if (pos.includes('jungle')) return 'Jungle';
    if (pos.includes('support')) return 'Support';
    return positions.join(', ');
}

function humanizeResource(res) {
    if (!res) return 'Manaless';
    const r = String(res).toLowerCase();
    if (r.includes('mana')) return 'Mana';
    if (r.includes('energy')) return 'Energy';
    if (r === 'none') return 'Manaless';
    return res.replace(/_/g, ' ').toLowerCase().replace(/\b([a-z])/g, s => s.toUpperCase());
}

async function fetchChampionsData() {
    try {
        const res = await fetch(CHAMPION_DETAILS_URL);
        if (!res.ok) throw new Error(`HTTP ${res.status} loading ${CHAMPION_DETAILS_URL}`);
        const champsObj = await res.json();

        CHAMPIONS = Object.keys(champsObj).map(key => {
            const c = champsObj[key];
            return {
                id: c.id || c.key || key,
                name: c.name || key,
                title: c.title || '',
                image: c.icon || '',
                abilityIcon: c.abilityIcon || '',
                abilityName: c.abilityName || '',
                gender: c.gender || 'Unknown',
                position: c.position || 'Unknown',
                species: c.species || 'Unknown',
                resource: c.resource || 'Manaless',
                range: c.range || 'Unknown',
                region: c.region || 'Runeterra',
                releaseYear: c.releaseYear || 'Unknown'
            };
        }).sort((a, b) => a.name.localeCompare(b.name));

        if (!CHAMPIONS || CHAMPIONS.length === 0) {
            throw new Error('No champions loaded from ' + CHAMPION_DETAILS_URL);
        }

        TARGET_CHAMP = getDailyTarget();

        inputEl.placeholder = "Enter champion name...";
        toastEl.textContent = "Guess today's mystery champion!";
        updateStatsDisplay();
        updateCountdown();
        setInterval(updateCountdown, 1000);
        restoreProgress();
    } catch (err) {
        console.error('Failed to load champions from:', CHAMPION_DETAILS_URL, err);
        toastEl.textContent = "Error loading champion data. Serve over HTTP/S to play.";
        inputEl.disabled = true;
        btnGuess.disabled = true;
    }
}

function compareAttribute(val1, val2) {
    if (val1 === val2) return 'correct';
    const list1 = String(val1).split(/\s*,\s*/).map(s => s.trim().toLowerCase());
    const list2 = String(val2).split(/\s*,\s*/).map(s => s.trim().toLowerCase());
    if (list1.some(v => list2.includes(v))) return 'partial';
    return 'wrong';
}

function handleAutocomplete() {
    const val = inputEl.value.toLowerCase().trim();
    suggestionsEl.innerHTML = '';

    if (!val || CHAMPIONS.length === 0) {
        currentMatches = [];
        suggestionsEl.style.display = 'none';
        return;
    }

    currentMatches = CHAMPIONS.filter(c =>
        c.name.toLowerCase().startsWith(val) && !guessesHistory.includes(c.name)
    )
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, 8);

    if (currentMatches.length > 0) {
        suggestionsEl.style.display = 'block';
        currentMatches.forEach((c, idx) => {
            const div = document.createElement('div');
            div.className = `suggestion-item ${idx === 0 ? 'active' : ''}`;
            div.setAttribute('role', 'option');
            div.dataset.index = idx;

            const info = document.createElement('div');
            info.className = 'suggestion-info';

            const img = document.createElement('img');
            img.src = c.image;
            img.alt = c.name;

            const nameSpan = document.createElement('span');
            nameSpan.textContent = c.name;

            info.appendChild(img);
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
                selectChampion(c.name);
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

function selectChampion(name) {
    inputEl.value = name;
    suggestionsEl.style.display = 'none';
    inputEl.focus();
}

function triggerShake() {
    Sound.invalid();
    if (!isMotionOn()) return;
    inputWrapper.classList.remove('shake');
    void inputWrapper.offsetWidth;
    inputWrapper.classList.add('shake');
}

inputEl.addEventListener('keydown', e => {
    const isSuggestionsVisible = suggestionsEl.style.display === 'block' && currentMatches.length > 0;
    if (e.key === 'Escape' && isSuggestionsVisible) {
        suggestionsEl.style.display = 'none';
        return;
    }
    if (e.key === 'Tab' && isSuggestionsVisible) {
        e.preventDefault();
        const idx = suggestionActiveIndex >= 0 ? suggestionActiveIndex : 0;
        selectChampion(currentMatches[idx].name);
    } else if (e.key === 'ArrowDown' && isSuggestionsVisible) {
        e.preventDefault();
        suggestionActiveIndex = (suggestionActiveIndex + 1) % currentMatches.length;
        updateActiveSuggestion();
    } else if (e.key === 'ArrowUp' && isSuggestionsVisible) {
        e.preventDefault();
        suggestionActiveIndex = (suggestionActiveIndex - 1 + currentMatches.length) % currentMatches.length;
        updateActiveSuggestion();
    } else if (e.key === 'Enter') {
        if (isSuggestionsVisible && suggestionActiveIndex >= 0) {
            e.preventDefault();
            selectChampion(currentMatches[suggestionActiveIndex].name);
        } else {
            submitGuess();
        }
    }
});

const ATTR_ICONS = {
    gender: 'fa-venus-mars',
    position: 'fa-crosshairs',
    species: 'fa-dna',
    resource: 'fa-bolt',
    range: 'fa-ruler-horizontal',
    region: 'fa-map-location-dot'
};

const ATTR_STATUS_ICONS = {
    correct: 'fa-check',
    partial: 'fa-circle-half-stroke',
    wrong: 'fa-xmark'
};

// --- Eliminated & Confirmed Trait Helper ---
function updateTraitHelper() {
    if (!traitHelperEl) return;
    if (!guessesHistory.length || !TARGET_CHAMP) {
        traitHelperEl.classList.remove('visible');
        traitHelperEl.innerHTML = '';
        return;
    }
    const keys = [
        { key: 'gender', label: 'Gender' },
        { key: 'position', label: 'Pos' },
        { key: 'resource', label: 'Res' },
        { key: 'range', label: 'Range' },
        { key: 'region', label: 'Region' }
    ];
    const confirmed = new Map();
    const eliminated = new Set();

    guessesHistory.forEach(name => {
        const c = CHAMPIONS.find(x => x.name === name);
        if (!c) return;
        keys.forEach(({ key, label }) => {
            const st = compareAttribute(c[key], TARGET_CHAMP[key]);
            if (st === 'correct') confirmed.set(key, `${label}: ${c[key]}`);
            else if (st === 'wrong') eliminated.add(`${c[key]}`);
        });
    });

    traitHelperEl.innerHTML = '';
    confirmed.forEach((text) => {
        const chip = document.createElement('span');
        chip.className = 'trait-chip confirmed';
        chip.innerHTML = `<i class="fa-solid fa-check"></i> ${escapeHtml(text)}`;
        traitHelperEl.appendChild(chip);
    });
    Array.from(eliminated).slice(0, 8).forEach((val) => {
        const chip = document.createElement('span');
        chip.className = 'trait-chip eliminated';
        chip.textContent = val;
        traitHelperEl.appendChild(chip);
    });
    traitHelperEl.classList.toggle('visible', traitHelperEl.children.length > 0);
}

// --- Progressive Clues (3 / 5 / 7) ---
function checkHintState() {
    if (!hintBox || !TARGET_CHAMP) return;
    if (guessesHistory.length === 0 || gameOver) {
        hintBox.classList.remove('visible');
        hintBox.innerHTML = '';
        return;
    }
    const t1 = 3;
    const t2 = 5;
    const t3 = 7;
    const n = guessesHistory.length;

    hintBox.innerHTML = '';

    const c1 = document.createElement('div');
    c1.className = 'clue-pill' + (n >= t1 ? ' unlocked' : '');
    if (n >= t1) {
        c1.innerHTML = `<i class="fa-solid fa-scroll"></i> <strong>Title:</strong> ${escapeHtml(TARGET_CHAMP.title || 'Mystery Champion')}`;
    } else {
        c1.innerHTML = `<i class="fa-solid fa-lock"></i> Title (${t1 - n} left)`;
    }
    hintBox.appendChild(c1);

    const c2 = document.createElement('div');
    c2.className = 'clue-pill' + (n >= t2 ? ' unlocked' : '');
    if (n >= t2) {
        const firstLetter = TARGET_CHAMP.name.charAt(0);
        c2.innerHTML = `<i class="fa-solid fa-lightbulb"></i> <strong>${escapeHtml(TARGET_CHAMP.releaseYear)}</strong> · Starts '<strong>${escapeHtml(firstLetter)}</strong>'`;
    } else {
        c2.innerHTML = `<i class="fa-solid fa-lock"></i> Year &amp; Initial (${t2 - n} left)`;
    }
    hintBox.appendChild(c2);

    const c3 = document.createElement('div');
    c3.className = 'clue-pill' + (n >= t3 ? ' unlocked' : '');
    if (n >= t3) {
        if (TARGET_CHAMP.abilityIcon) {
            const img = document.createElement('img');
            img.src = TARGET_CHAMP.abilityIcon;
            img.alt = 'Ability clue';
            img.className = 'clue-ability-icon';
            img.onerror = () => { img.style.display = 'none'; };
            c3.appendChild(img);
        }
        const span = document.createElement('span');
        span.innerHTML = `<strong>Ability:</strong> ${escapeHtml(TARGET_CHAMP.abilityName || 'Signature Skill')}`;
        c3.appendChild(span);
    } else {
        c3.innerHTML = `<i class="fa-solid fa-lock"></i> Ability (${t3 - n} left)`;
    }
    hintBox.appendChild(c3);

    hintBox.classList.add('visible');
}

function submitGuess() {
    if (gameOver || !TARGET_CHAMP) return;
    initAudio();

    const val = inputEl.value.trim();
    if (!val) {
        toastEl.textContent = 'Please enter a champion name.';
        triggerShake();
        return;
    }

    let guessedChamp = CHAMPIONS.find(c => normalizeName(c.name) === normalizeName(val));
    if (!guessedChamp) guessedChamp = CHAMPIONS.find(c => c.name.toLowerCase() === val.toLowerCase());
    if (!guessedChamp) guessedChamp = CHAMPIONS.find(c => c.name.toLowerCase().startsWith(val.toLowerCase()) || c.name.toLowerCase().includes(val.toLowerCase()));
    if (!guessedChamp && currentMatches.length > 0) {
        const idx = suggestionActiveIndex >= 0 ? suggestionActiveIndex : 0;
        guessedChamp = currentMatches[idx];
    }

    if (!guessedChamp) {
        toastEl.textContent = "Champion not found!";
        triggerShake();
        return;
    }

    if (guessesHistory.includes(guessedChamp.name)) {
        toastEl.textContent = "Already Guessed!";
        triggerShake();
        return;
    }

    guessesHistory.push(guessedChamp.name);
    const isCorrect = guessedChamp.name === TARGET_CHAMP.name;
    if (gameType === 'ability') {
        renderAbilityGuessChip(guessedChamp, isCorrect);
    } else {
        renderRowUI(guessedChamp, true);
    }
    Sound.guess();

    inputEl.value = '';
    suggestionsEl.style.display = 'none';

    if (isCorrect) {
        gameOver = true;
        lastGameWon = true;
        Sound.win();
        toastEl.textContent = gameType === 'ability' ? `Nice! Ability Identified!` : `Splendid! Loldle Solved!`;
        inputEl.disabled = true;
        btnGuess.disabled = true;

        if (gameMode === 'daily') {
            if (gameType === 'classic') recordGameResult(true, guessesHistory.length);
            saveProgress(true);
        } else {
            recordEndlessResult(true);
        }
        if (gameType === 'ability') {
            updateAbilityStage();
        } else {
            checkHintState();
            updateTraitHelper();
        }
        triggerVictoryModal(TARGET_CHAMP);
    } else if (guessesHistory.length >= MAX_GUESSES) {
        gameOver = true;
        lastGameWon = false;
        Sound.lose();
        toastEl.textContent = `Game Over! Champion was: ${TARGET_CHAMP.name}`;
        inputEl.disabled = true;
        btnGuess.disabled = true;

        if (gameMode === 'daily') {
            if (gameType === 'classic') recordGameResult(false, 0);
            saveProgress(false);
        } else {
            recordEndlessResult(false);
        }
        if (gameType === 'ability') {
            updateAbilityStage();
        } else {
            checkHintState();
            updateTraitHelper();
        }
        triggerGameOverModal(TARGET_CHAMP);
    } else {
        toastEl.textContent = `${MAX_GUESSES - guessesHistory.length} guesses left`;
        if (gameType === 'ability') {
            updateAbilityStage();
        } else {
            checkHintState();
            updateTraitHelper();
        }
        if (gameMode === 'daily') saveProgress(false);
    }
}

function renderRowUI(champ, shouldAnimate = false) {
    const animate = shouldAnimate && isMotionOn();
    const row = document.createElement('div');
    row.className = 'guess-row';

    const fields = [
        { key: 'gender', val: champ.gender, label: 'Gender' },
        { key: 'position', val: champ.position, label: 'Position' },
        { key: 'species', val: champ.species, label: 'Species' },
        { key: 'resource', val: champ.resource, label: 'Resource' },
        { key: 'range', val: champ.range, label: 'Range' },
        { key: 'region', val: champ.region, label: 'Region' }
    ];

    const champCard = document.createElement('div');
    champCard.className = 'attribute-box champ-card';
    if (animate) champCard.classList.add('animate-flip');

    const avatar = document.createElement('img');
    avatar.src = champ.image;
    avatar.className = 'champ-avatar';
    avatar.alt = champ.name;

    const nameSpan = document.createElement('span');
    nameSpan.textContent = champ.name;

    champCard.appendChild(avatar);
    champCard.appendChild(nameSpan);
    row.appendChild(champCard);

    fields.forEach((f, idx) => {
        const status = compareAttribute(f.val, TARGET_CHAMP[f.key]);
        const box = document.createElement('div');
        box.className = 'attribute-box ' + status;
        box.setAttribute('data-label', f.label || f.key);
        if (animate) {
            box.classList.add('animate-flip');
            box.style.animationDelay = `${(idx + 1) * 0.1}s`;
        }

        const icon = document.createElement('i');
        icon.className = `fa-solid ${ATTR_ICONS[f.key]} attr-icon`;
        box.appendChild(icon);

        const valueSpan = document.createElement('span');
        valueSpan.textContent = f.val;
        box.appendChild(valueSpan);

        const statusIcon = document.createElement('i');
        statusIcon.className = `fa-solid ${ATTR_STATUS_ICONS[status]} attr-status`;
        box.appendChild(statusIcon);

        row.appendChild(box);
    });

    guessesContainer.insertBefore(row, guessesContainer.firstChild);
}

function triggerVictoryModal(champ) {
    if (!champ) return;

    winAvatar.src = champ.image || '';
    winName.textContent = champ.name || 'Champion';
    winGender.textContent = champ.gender || 'Unknown';
    winPosition.textContent = champ.position || 'Unknown';
    winSpecies.textContent = champ.species || 'Unknown';
    winResource.textContent = champ.resource || 'Unknown';
    winRange.textContent = champ.range || 'Unknown';
    winRegion.textContent = champ.region || 'Unknown';

    renderEmojiGridPreview(winEmojiGrid);

    const stats = getStats();
    renderGuessDistribution(guessDistributionEl, stats, gameMode === 'daily' ? guessesHistory.length : null);

    if (btnTryAbility) {
        btnTryAbility.style.display = gameType === 'classic' ? 'flex' : 'none';
    }

    showModal(victoryModal);
    runConfetti();
}

function triggerGameOverModal(champ) {
    if (!champ) return;

    loseAvatar.src = champ.image || '';
    loseName.textContent = champ.name || 'Champion';
    loseGender.textContent = champ.gender || 'Unknown';
    losePosition.textContent = champ.position || 'Unknown';
    loseSpecies.textContent = champ.species || 'Unknown';
    loseResource.textContent = champ.resource || 'Unknown';
    loseRange.textContent = champ.range || 'Unknown';
    loseRegion.textContent = champ.region || 'Unknown';

    renderEmojiGridPreview(loseEmojiGrid);

    if (btnTryAbilityLose) {
        btnTryAbilityLose.style.display = gameType === 'classic' ? 'flex' : 'none';
    }

    showModal(gameoverModal);
}

function restoreProgress() {
    let saved = null;
    try {
        saved = JSON.parse(localStorage.getItem(getSaveKey()));
    } catch (e) { saved = null; }
    if (!saved) return;

    guessesHistory = saved.history || [];
    gameOver = Boolean(saved.gameOver);
    lastGameWon = saved.passed || false;

    guessesHistory.forEach(champName => {
        const champ = CHAMPIONS.find(c => c.name === champName);
        if (!champ) return;
        if (gameType === 'ability') {
            renderAbilityGuessChip(champ, champ.name === TARGET_CHAMP.name);
        } else {
            renderRowUI(champ, false);
        }
    });

    if (gameType === 'ability') {
        updateAbilityStage();
    } else {
        checkHintState();
        updateTraitHelper();
    }

    if (gameOver) {
        inputEl.disabled = true;
        btnGuess.disabled = true;
        if (saved.passed) {
            toastEl.textContent = gameType === 'ability' ? `Daily Ability Loldle Solved!` : `Daily Loldle Solved!`;
        } else {
            toastEl.textContent = `Mystery Champion was: ${TARGET_CHAMP.name}`;
        }
    }
}

function saveProgress(passed = false) {
    if (window.CGMP && CGMP.isActive()) return;
    try {
        localStorage.setItem(getSaveKey(), JSON.stringify({
            date: TODAY_DATE_STR,
            history: guessesHistory,
            gameOver: gameOver,
            passed: passed
        }));
    } catch (e) { /* ignore */ }
}

// Start Game
fetchChampionsData();

inputEl.addEventListener('input', debounce(handleAutocomplete, 150));
btnGuess.addEventListener('click', submitGuess);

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
        id: 'loldle', name: 'Loldle', href: 'wordGames/loldle.html',
        inputEl, btnGuess, guessesContainer, toastEl, victoryModal, gameoverModal,
        getPool: () => CHAMPIONS,
        getTarget: () => TARGET_CHAMP,
        getHistory: () => guessesHistory,
        getMaxGuesses: () => MAX_GUESSES,
        freeCoopActive: () => mpFreeCoop,
        extraModes: [
            { id: 'ability_coop', label: '2–4P Ability Co-op', desc: 'Team up & guess together from a pixelated ability icon' }
        ],
        onCustomStart(ctx) {
            if (ctx.mode !== 'ability_coop') return;
            mpFreeCoop = true;
            const pool = CHAMPIONS.filter(c => Boolean(c.abilityIcon));
            if (!pool.length) return;
            enterEndlessNoSideEffect('ability');
            TARGET_CHAMP = ctx.rng.pick(pool);
            updateAbilityStage();
            if (window.CGMP && CGMP.setHud) {
                CGMP.setHud({ localLabel: 'Team Guesses', localValue: `0/${MAX_GUESSES}`, peerLabel: 'Mode', peerValue: 'Ability Co-op', status: 'Free-for-all — anyone can guess!', turn: 'local' });
            }
            if (toastEl) toastEl.textContent = 'Ability Co-op! Anyone can guess!';
        },
        onCustomExit() { mpFreeCoop = false; },
        onModeSwitch(type, seed) {
            const s = Math.abs(Number(seed) || 0);
            mpFreeCoop = type !== 'classic';
            enterEndlessNoSideEffect(type);
            if (type === 'groups') {
                startGroupsGame(s);
                if (toastEl) toastEl.textContent = 'Host switched to Groups mode!';
            } else if (type === 'ability') {
                const pool = CHAMPIONS.filter(c => Boolean(c.abilityIcon));
                TARGET_CHAMP = pool[s % pool.length] || CHAMPIONS[0];
                updateAbilityStage();
                if (toastEl) toastEl.textContent = 'Host switched to Ability mode!';
            } else {
                TARGET_CHAMP = CHAMPIONS[s % CHAMPIONS.length] || CHAMPIONS[0];
                if (toastEl) toastEl.textContent = 'Host switched to Traits mode!';
            }
        },
        startOnlineRound(picked) {
            mpFreeCoop = false;
            enterEndlessNoSideEffect('classic');
            TARGET_CHAMP = picked;
        },
        submitName(name) { inputEl.value = name; submitGuess(); },
        exitOnline() { mpFreeCoop = false; setGameMode('daily'); }
    });
}
