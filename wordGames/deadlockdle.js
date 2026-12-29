// --- Audio & CG Shell Sync ---
function initAudio() {
    if (window.CG && window.CG.audio && typeof window.CG.audio.getContext === 'function') {
        window.CG.audio.getContext();
    }
}

const SFX_PREF_KEY = 'deadlockdle_sfx_enabled';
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

// Local bundled heroes dataset
const HEROES_URL = '../data/deadlockdle_heroes.json';
const INTERACTIONS_URL = '../data/deadlockdle_interactions.json';
const SPEAKER_ICONS = {
    A: 'https://cdn.deadlock.wiki/Hidden_King.png',
    B: 'https://cdn.deadlock.wiki/Archmother.png'
};

let HEROES = [];
let INTERACTIONS = [];
let TARGET_HERO = null;
let CURRENT_CONVO = null; // { heroes: [A, B], audio, lines }
let convoFound = []; // subset of CURRENT_CONVO.heroes
let gameType = 'classic'; // 'classic', 'convo', or 'ability'
let mpConvoSplit = null; // { mySpeaker: 'A'|'B', myTarget, peerTarget, myDone, mySolved, peerDone, peerSolved, peerAttempts, peerName }
let mpAbilityCoop = null; // { turn, playerIndex, playerCount, roster, receivingRemote }
let TODAY_DATE_STR = getLocalDateStr();
function getLocalDateStr(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const MAX_GUESSES = 8;
let guessesHistory = [];
let gameOver = false;
let currentMatches = [];
let suggestionActiveIndex = -1;
let lastGameWon = false;
let gameMode = 'daily';
let endlessRound = 1;

// DOM Elements
const inputEl = document.getElementById('hero-input');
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
const endlessCounterEl = document.getElementById('endless-counter');
const endlessRoundEl = document.getElementById('endless-round');
const endlessStreakEl = document.getElementById('endless-streak');
const endlessBestEl = document.getElementById('endless-best');
const countdownBar = document.getElementById('countdown-bar');
const btnNextRound = document.getElementById('btn-next-round');
const btnNextRoundLose = document.getElementById('btn-next-round-lose');
const btnFooterNextRound = document.getElementById('btn-footer-next-round');
const btnTypeClassic = document.getElementById('btn-type-classic');
const btnTypeConvo = document.getElementById('btn-type-convo');
const btnTypeAbility = document.getElementById('btn-type-ability');
const tableScrollWrapper = document.querySelector('.table-scroll-wrapper');
const convoStageEl = document.getElementById('convo-stage');
const convoSpeakersEl = document.getElementById('convo-speakers');
const convoLinesEl = document.getElementById('convo-lines');
const convoProgressFill = document.getElementById('convo-progress-fill');
const btnPlayConvoAudio = document.getElementById('btn-play-convo-audio');
const convoMetaEl = document.getElementById('convo-meta');
const convoHintsEl = document.getElementById('convo-hints');
const convoGuessListEl = document.getElementById('convo-guess-list');
const abilityStageEl = document.getElementById('ability-stage');
const abilityIconCanvas = document.getElementById('ability-icon-canvas');
const abilityClarityEl = document.getElementById('ability-clarity');
const abilityGuessesLeftEl = document.getElementById('ability-guesses-left');
const abilityHintsEl = document.getElementById('ability-hints');
const abilityGuessListEl = document.getElementById('ability-guess-list');
let convoAudioPlayer = null;
let convoAudioPlaying = false;
let convoFullPlayed = false;
let convoGapTimer = null;
let convoRafId = null;
let convoActiveLineIdx = -1;
let duckedBgMusicVolume = null;
let abilityImageObj = null;
let abilityImageSrc = '';
const ABILITY_PIXEL_LEVELS = [5, 7, 10, 13, 18, 24, 32, 44];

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
const winHeroType = document.getElementById('win-hero-type');
const winGunTag = document.getElementById('win-gun-tag');
const winComplexity = document.getElementById('win-complexity');
const winTags = document.getElementById('win-tags');
const winGender = document.getElementById('win-gender');
const winEmojiGrid = document.getElementById('win-emoji-grid');
const winOtherModesEl = document.getElementById('win-other-modes');
const guessDistributionEl = document.getElementById('guess-distribution');
const btnShare = document.getElementById('btn-share');
const btnCloseWin = document.getElementById('btn-close-win');

// Game over modal elements
const loseAvatar = document.getElementById('lose-avatar');
const loseName = document.getElementById('lose-name');
const loseHeroType = document.getElementById('lose-hero-type');
const loseGunTag = document.getElementById('lose-gun-tag');
const loseComplexity = document.getElementById('lose-complexity');
const loseTags = document.getElementById('lose-tags');
const loseGender = document.getElementById('lose-gender');
const loseEmojiGrid = document.getElementById('lose-emoji-grid');
const loseOtherModesEl = document.getElementById('lose-other-modes');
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
const STATS_KEY = 'deadlockdle_stats';
const ENDLESS_KEY = 'deadlockdle_endless_stats';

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
    if (gameType === 'convo') {
        const targets = CURRENT_CONVO ? CURRENT_CONVO.heroes : [];
        const row = guessesHistory.map(n => targets.includes(n) ? '🟩' : '🟥').join('');
        return row ? [row] : [];
    }
    if (gameType === 'ability') {
        const row = guessesHistory.map(n => n === TARGET_HERO.name ? '🟩' : '🟥').join('');
        return row ? [row] : [];
    }
    const attrKeys = ['gender', 'heroType', 'gunTag', 'complexity', 'tags'];
    return guessesHistory.map(heroName => {
        const hero = HEROES.find(r => r.name === heroName);
        if (!hero) return '';
        return attrKeys.map(key => {
            const status = compareAttribute(hero[key], TARGET_HERO[key]);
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
function showModal(modal) { modal.classList.add('active'); }
function hideModal(modal) { modal.classList.remove('active'); }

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
        color: ['#8b5cf6', '#14b8a6', '#22c55e', '#eab308', '#ef4444', '#00d4ff'][Math.floor(Math.random() * 6)],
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
    key: 'deadlockdle',
    button: btnMusic,
    audio: bgMusic,
    baseScale: 0.14,
    fallbackScale: 0.08,
    onPlaying: () => { if (toastEl) toastEl.textContent = "Guess today's mystery hero!"; },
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

// --- Victory Modal ---
btnCloseWin.addEventListener('click', () => {
    hideModal(victoryModal);
    stopConfetti();
});

btnShare.addEventListener('click', () => shareResults(btnShare, true));

// --- Mode Switching ---
function setGameMode(mode) {
    gameMode = mode;
    if (window.CG) window.CG.sfx('click');
    if (mode === 'daily') {
        btnDailyMode.classList.add('active');
        btnEndlessMode.classList.remove('active');
        endlessCounterEl.classList.remove('visible');
        if (countdownBar) countdownBar.style.display = 'flex';
        inputEl.placeholder = "Enter hero name...";
        toastEl.textContent = "Guess today's mystery hero!";
        resetToDaily();
    } else {
        btnEndlessMode.classList.add('active');
        btnDailyMode.classList.remove('active');
        endlessCounterEl.classList.add('visible');
        if (countdownBar) countdownBar.style.display = 'none';
        inputEl.placeholder = "Enter hero name...";
        toastEl.textContent = "Endless mode! Guess the mystery hero!";
        startEndlessRound();
    }
}

function getSaveKey() {
    if (gameType === 'convo') return `deadlockdle_convo_save_${TODAY_DATE_STR}`;
    if (gameType === 'ability') return `deadlockdle_ability_save_${TODAY_DATE_STR}`;
    return `deadlockdle_save_${TODAY_DATE_STR}`;
}

function getPoolForType(type = gameType) {
    if (type === 'ability') return HEROES.filter(h => Boolean(h.abilityIcon));
    return HEROES;
}

function getDailyConvo() {
    if (!INTERACTIONS.length) return null;
    const now = new Date();
    const seed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
    return INTERACTIONS[(seed * 19 + 7) % INTERACTIONS.length];
}

function getWrongCount() {
    if (gameType === 'convo') {
        const targets = CURRENT_CONVO ? CURRENT_CONVO.heroes : [];
        return guessesHistory.filter(n => !targets.includes(n)).length;
    }
    if (!TARGET_HERO) return 0;
    return guessesHistory.filter(n => n !== TARGET_HERO.name).length;
}

function duckBgMusic() {
    if (!bgMusic || bgMusic.paused || duckedBgMusicVolume !== null) return;
    duckedBgMusicVolume = bgMusic.volume;
    bgMusic.volume = Math.max(0.01, bgMusic.volume * 0.18);
}

function restoreBgMusic() {
    if (duckedBgMusicVolume === null) return;
    if (bgMusic) { try { bgMusic.volume = duckedBgMusicVolume; } catch (e) {} }
    duckedBgMusicVolume = null;
}

function clearConvoPlaybackHighlight() {
    if (convoRafId) { cancelAnimationFrame(convoRafId); convoRafId = null; }
    if (convoGapTimer) { clearTimeout(convoGapTimer); convoGapTimer = null; }
    convoActiveLineIdx = -1;
    if (convoProgressFill) convoProgressFill.style.width = '0%';
    if (convoSpeakersEl) {
        convoSpeakersEl.querySelectorAll('.speaker-slot').forEach(el => el.classList.remove('is-speaking'));
    }
    if (convoLinesEl) {
        convoLinesEl.querySelectorAll('.convo-line').forEach(el => el.classList.remove('is-speaking', 'dimmed'));
    }
}

function setActiveConvoLine(idx) {
    convoActiveLineIdx = idx;
    if (!CURRENT_CONVO || !CURRENT_CONVO.lines[idx]) return;
    const activeSpeaker = CURRENT_CONVO.lines[idx].speaker;
    if (convoSpeakersEl) {
        convoSpeakersEl.querySelectorAll('.speaker-slot').forEach(el => {
            el.classList.toggle('is-speaking', el.dataset.speaker === activeSpeaker);
        });
    }
    if (convoLinesEl) {
        convoLinesEl.querySelectorAll('.convo-line').forEach((el, i) => {
            el.classList.toggle('is-speaking', i === idx);
            el.classList.toggle('dimmed', i !== idx);
        });
    }
}

function updateConvoProgressBar() {
    if (!convoAudioPlaying || !CURRENT_CONVO || !CURRENT_CONVO.lines.length) return;
    const total = CURRENT_CONVO.lines.length;
    const lineIdx = Math.max(0, convoActiveLineIdx);
    const dur = convoAudioPlayer ? convoAudioPlayer.duration : 0;
    const cur = convoAudioPlayer ? convoAudioPlayer.currentTime : 0;
    const lineFrac = dur && isFinite(dur) ? Math.max(0, Math.min(1, cur / dur)) : 0;
    const pct = ((lineIdx + lineFrac) / total) * 100;
    if (convoProgressFill) convoProgressFill.style.width = `${pct.toFixed(1)}%`;
    convoRafId = requestAnimationFrame(updateConvoProgressBar);
}

function playConvoLine(idx, singleOnly = false) {
    if (!convoAudioPlaying || !CURRENT_CONVO || !CURRENT_CONVO.lines.length) return;
    if (idx >= CURRENT_CONVO.lines.length) {
        convoFullPlayed = true;
        convoAudioPlaying = false;
        clearConvoPlaybackHighlight();
        restoreBgMusic();
        updateConvoStage();
        return;
    }
    const line = CURRENT_CONVO.lines[idx];
    if (!line.audio) {
        if (singleOnly) { stopConvoAudio(); updateConvoStage(); return; }
        playConvoLine(idx + 1);
        return;
    }
    setActiveConvoLine(idx);
    if (convoAudioPlayer) {
        try { convoAudioPlayer.pause(); } catch (e) {}
    }
    const player = new Audio(line.audio);
    player.volume = getVoVolume();
    convoAudioPlayer = player;
    if (window.onVoVolumeChange && !window._voHooked) {
        window._voHooked = true;
        window.onVoVolumeChange(v => { if (convoAudioPlayer) convoAudioPlayer.volume = v; });
    }
    player.addEventListener('ended', () => {
        if (!convoAudioPlaying || convoAudioPlayer !== player) return;
        if (singleOnly) {
            convoAudioPlaying = false;
            clearConvoPlaybackHighlight();
            restoreBgMusic();
            updateConvoStage();
        } else {
            convoGapTimer = setTimeout(() => playConvoLine(idx + 1), 220);
        }
    });
    player.addEventListener('error', () => {
        if (!convoAudioPlaying || convoAudioPlayer !== player) return;
        if (singleOnly) { stopConvoAudio(); updateConvoStage(); }
        else playConvoLine(idx + 1);
    });
    player.play().then(() => {
        if (convoRafId) cancelAnimationFrame(convoRafId);
        updateConvoProgressBar();
    }).catch(() => {
        if (!convoAudioPlaying) return;
        convoAudioPlaying = false;
        clearConvoPlaybackHighlight();
        restoreBgMusic();
        if (toastEl) toastEl.textContent = 'Unable to play conversation audio.';
        updateConvoStage();
    });
}

function playSingleConvoLine(idx) {
    if (!convoFullPlayed || !CURRENT_CONVO || !CURRENT_CONVO.lines[idx]) return;
    const line = CURRENT_CONVO.lines[idx];
    if (!line.audio) return;
    initAudio();
    if (convoAudioPlaying && convoActiveLineIdx === idx) {
        stopConvoAudio();
        updateConvoStage();
        return;
    }
    stopConvoAudio();
    convoAudioPlaying = true;
    duckBgMusic();
    updateConvoStage();
    playConvoLine(idx, true);
}

function stopConvoAudio() {
    if (convoAudioPlayer) {
        try { convoAudioPlayer.pause(); convoAudioPlayer.currentTime = 0; } catch (e) {}
        convoAudioPlayer = null;
    }
    convoAudioPlaying = false;
    clearConvoPlaybackHighlight();
    restoreBgMusic();
    if (btnPlayConvoAudio) btnPlayConvoAudio.classList.remove('playing');
}

function toggleConvoAudio() {
    if (!CURRENT_CONVO) return;
    if (convoAudioPlaying) {
        stopConvoAudio();
        updateConvoStage();
        return;
    }
    initAudio();
    const hasPerLine = CURRENT_CONVO.lines.some(l => Boolean(l.audio));
    if (!hasPerLine && !CURRENT_CONVO.audio) return;

    convoAudioPlaying = true;
    duckBgMusic();
    updateConvoStage();
    if (hasPerLine) {
        playConvoLine(0);
    } else {
        // Fallback to combined audio clip if per-line clips are unavailable
        const player = new Audio(CURRENT_CONVO.audio);
        player.volume = getVoVolume();
        convoAudioPlayer = player;
        setActiveConvoLine(0);
        player.addEventListener('ended', () => { stopConvoAudio(); updateConvoStage(); });
        player.addEventListener('error', () => { stopConvoAudio(); if (toastEl) toastEl.textContent = 'Conversation audio failed to load.'; updateConvoStage(); });
        player.play().then(() => updateConvoProgressBar()).catch(() => { stopConvoAudio(); updateConvoStage(); });
    }
}

function syncGameTypeUI() {
    if (btnTypeClassic) btnTypeClassic.classList.toggle('active', gameType === 'classic');
    if (btnTypeConvo) btnTypeConvo.classList.toggle('active', gameType === 'convo');
    if (btnTypeAbility) btnTypeAbility.classList.toggle('active', gameType === 'ability');
    if (tableScrollWrapper) tableScrollWrapper.style.display = gameType === 'classic' ? '' : 'none';
    if (convoStageEl) convoStageEl.classList.toggle('visible', gameType === 'convo');
    if (abilityStageEl) abilityStageEl.classList.toggle('visible', gameType === 'ability');
    if (gameType !== 'classic') {
        if (traitHelperEl) { traitHelperEl.classList.remove('visible'); traitHelperEl.innerHTML = ''; }
        if (hintBox) { hintBox.classList.remove('visible'); hintBox.innerHTML = ''; }
    }
}

function syncFooterNextButton() {
    if (!btnFooterNextRound) return;
    btnFooterNextRound.classList.toggle('visible', gameOver);
    if (gameOver) {
        btnFooterNextRound.innerHTML = gameMode === 'endless'
            ? '<i class="fa-solid fa-forward"></i> Next Round'
            : '<i class="fa-solid fa-infinity"></i> Play Endless';
    }
}

function applySyncedModeSwitch(nextType, seed) {
    gameType = nextType;
    mpConvoSplit = null;
    mpAbilityCoop = null;
    if (inputEl) inputEl.placeholder = 'Enter hero name...';
    syncGameTypeUI();
    resetBoard();
    const s = Math.abs(Number(seed) || 0);
    if (nextType === 'convo' && INTERACTIONS.length) {
        CURRENT_CONVO = INTERACTIONS[s % INTERACTIONS.length];
        TARGET_HERO = HEROES.find(h => h.name === CURRENT_CONVO.heroes[0]) || HEROES[0];
        updateConvoStage();
        if (toastEl) toastEl.textContent = 'Host switched to Convo mode!';
    } else if (nextType === 'ability') {
        const pool = getPoolForType('ability');
        TARGET_HERO = pool[s % pool.length] || HEROES[0];
        if (window.CGMP && CGMP.isActive()) {
            const pl = CGMP.getPlayers ? CGMP.getPlayers() : null;
            const roster = (pl && pl.all && pl.all.length) ? pl.all : [{ name: 'Player 1' }, { name: 'Player 2' }];
            const myIndex = pl && pl.local && typeof pl.local.index === 'number'
                ? pl.local.index
                : (typeof CGMP.isHost === 'function' && CGMP.isHost() ? 0 : 1);
            mpAbilityCoop = {
                turn: 0,
                playerIndex: myIndex,
                playerCount: roster.length || 2,
                roster,
                receivingRemote: false
            };
            updateAbilityStage();
            updateAbilityCoopHud();
        } else {
            updateAbilityStage();
            if (toastEl) toastEl.textContent = 'Host switched to Ability mode!';
        }
    } else {
        TARGET_HERO = HEROES[s % HEROES.length] || HEROES[0];
        if (toastEl) toastEl.textContent = 'Host switched to Traits mode!';
    }
}

function setGameType(next, fromRemote = false) {
    if (next === gameType && !fromRemote) return;
    if (!fromRemote && window.CGMP && CGMP.isActive()) {
        const isHost = typeof CGMP.isHost === 'function' ? CGMP.isHost() : true;
        if (!isHost) {
            if (toastEl) toastEl.textContent = 'Only the host can switch modes in multiplayer.';
            return;
        }
        const seed = Math.floor(Math.random() * 1000000000);
        CGMP.send('switch_mode', { gameType: next, seed });
        applySyncedModeSwitch(next, seed);
        if (window.CG) window.CG.sfx('click');
        return;
    }
    gameType = next;
    syncGameTypeUI();
    if (window.CG) window.CG.sfx('click');
    if (gameMode === 'endless') startEndlessRound();
    else resetToDaily();
}

function renderStageGuessChip(container, hero, isCorrect) {
    if (!container || !hero) return;
    const chip = document.createElement('div');
    chip.className = 'stage-guess-chip' + (isCorrect ? ' correct' : '');
    if (hero.image) {
        const img = document.createElement('img');
        img.src = hero.image;
        img.alt = hero.name;
        chip.appendChild(img);
    }
    const name = document.createElement('span');
    name.textContent = hero.name;
    const status = document.createElement('i');
    status.className = `fa-solid ${isCorrect ? 'fa-check' : 'fa-xmark'} chip-status`;
    chip.appendChild(name);
    chip.appendChild(status);
    container.insertBefore(chip, container.firstChild);
}

function updateConvoStage() {
    if (!convoStageEl || !CURRENT_CONVO || gameType !== 'convo') return;
    const [nameA, nameB] = CURRENT_CONVO.heroes;
    const heroA = HEROES.find(h => h.name === nameA);
    const heroB = HEROES.find(h => h.name === nameB);
    const revealed = mpConvoSplit ? (mpConvoSplit.myDone && mpConvoSplit.peerDone) : gameOver;
    const wrongCount = getWrongCount();

    if (convoSpeakersEl) {
        convoSpeakersEl.innerHTML = '';
        [
            { code: 'A', name: nameA, hero: heroA, solved: convoFound.includes(nameA) || revealed },
            { code: 'B', name: nameB, hero: heroB, solved: convoFound.includes(nameB) || revealed }
        ].forEach(s => {
            const isMine = mpConvoSplit && mpConvoSplit.mySpeaker === s.code;
            const slot = document.createElement('div');
            slot.dataset.speaker = s.code;
            slot.className = `speaker-slot speaker-${s.code.toLowerCase()}`
                + (s.solved ? ' solved' : '')
                + (isMine && !revealed ? ' is-my-target' : '');
            if (s.solved && s.hero && s.hero.image) {
                const img = document.createElement('img');
                img.src = s.hero.image;
                img.alt = s.name;
                slot.appendChild(img);
            } else {
                const badge = document.createElement('span');
                badge.className = `speaker-badge badge-${s.code.toLowerCase()}`;
                const iconImg = document.createElement('img');
                iconImg.src = SPEAKER_ICONS[s.code];
                iconImg.alt = s.code === 'A' ? 'Hidden King' : 'Archmother';
                badge.appendChild(iconImg);
                slot.appendChild(badge);
            }
            const info = document.createElement('div');
            info.className = 'speaker-slot-info';
            if (mpConvoSplit) {
                const roleTag = document.createElement('span');
                roleTag.className = 'speaker-role-tag';
                roleTag.textContent = isMine
                    ? '★ YOU GUESS'
                    : `${mpConvoSplit.peerName} GUESSES`;
                info.appendChild(roleTag);
            }
            const label = document.createElement('span');
            label.className = 'speaker-slot-name';
            label.textContent = s.solved ? `${s.code}: ${s.name}` : `Speaker ${s.code}: ???`;
            info.appendChild(label);
            slot.appendChild(info);
            const eq = document.createElement('span');
            eq.className = 'eq-bars';
            eq.innerHTML = '<span></span><span></span><span></span>';
            slot.appendChild(eq);
            convoSpeakersEl.appendChild(slot);
        });
    }

    if (convoLinesEl) {
        convoLinesEl.innerHTML = '';
        CURRENT_CONVO.lines.forEach((line, idx) => {
            const isA = line.speaker === 'A';
            const solved = isA ? (convoFound.includes(nameA) || revealed) : (convoFound.includes(nameB) || revealed);
            const isMyLine = mpConvoSplit && mpConvoSplit.mySpeaker === line.speaker;
            const canReplay = convoFullPlayed && Boolean(line.audio);
            const div = document.createElement('div');
            div.className = `convo-line side-${isA ? 'a' : 'b'}` + (canReplay ? ' clickable' : '');
            if (canReplay) {
                div.title = 'Click to replay this line';
                div.addEventListener('click', () => playSingleConvoLine(idx));
            }
            const sp = document.createElement('div');
            sp.className = 'convo-line-speaker';
            const ownerSuffix = isMyLine && !revealed ? ' · YOU' : '';
            const replayHint = canReplay ? ' <i class="fa-solid fa-play convo-line-replay"></i>' : '';
            sp.innerHTML = `${escapeHtml(solved ? (isA ? nameA : nameB) : `Speaker ${line.speaker}`)}${ownerSuffix}${replayHint} <span class="eq-bars" style="margin-left:4px;height:11px;"><span></span><span></span><span></span></span>`;
            const tx = document.createElement('div');
            tx.textContent = line.text;
            div.appendChild(sp);
            div.appendChild(tx);
            convoLinesEl.appendChild(div);
        });
    }

    if (btnPlayConvoAudio) {
        const hasConvoAudio = Boolean(CURRENT_CONVO.audio) || (Array.isArray(CURRENT_CONVO.lines) && CURRENT_CONVO.lines.some(l => Boolean(l && l.audio)));
        if (!hasConvoAudio) {
            btnPlayConvoAudio.disabled = true;
            btnPlayConvoAudio.innerHTML = '<i class="fa-solid fa-volume-xmark"></i> No audio clip';
        } else {
            btnPlayConvoAudio.disabled = false;
            btnPlayConvoAudio.classList.toggle('playing', convoAudioPlaying);
            btnPlayConvoAudio.innerHTML = convoAudioPlaying
                ? '<i class="fa-solid fa-stop"></i> Stop Conversation'
                : '<i class="fa-solid fa-volume-high"></i> Play Conversation';
        }
    }

    if (convoMetaEl) {
        const left = Math.max(0, MAX_GUESSES - guessesHistory.length);
        convoMetaEl.textContent = revealed
            ? (lastGameWon ? `Both heroes found in ${guessesHistory.length}/${MAX_GUESSES}!` : `Answer: ${nameA} & ${nameB}`)
            : `Found ${convoFound.length}/2 · ${left} guess${left === 1 ? '' : 'es'} left`;
    }

    if (convoHintsEl) {
        convoHintsEl.innerHTML = '';
        const h1 = document.createElement('div');
        h1.className = 'clue-pill' + (wrongCount >= 3 || revealed ? ' unlocked' : '');
        h1.innerHTML = (wrongCount >= 3 || revealed) && heroA
            ? `<i class="fa-solid fa-user"></i> <strong>A:</strong> ${escapeHtml(heroA.heroType)} &middot; ${escapeHtml(heroA.gunTag)}`
            : `<i class="fa-solid fa-lock"></i> Speaker A Hint (${Math.max(0, 3 - wrongCount)} wrong left)`;
        convoHintsEl.appendChild(h1);
        const h2 = document.createElement('div');
        h2.className = 'clue-pill' + (wrongCount >= 5 || revealed ? ' unlocked' : '');
        h2.innerHTML = (wrongCount >= 5 || revealed) && heroB
            ? `<i class="fa-solid fa-user"></i> <strong>B:</strong> ${escapeHtml(heroB.heroType)} &middot; ${escapeHtml(heroB.gunTag)}`
            : `<i class="fa-solid fa-lock"></i> Speaker B Hint (${Math.max(0, 5 - wrongCount)} wrong left)`;
        convoHintsEl.appendChild(h2);
    }
}

function getAbilityPixelSize(wrongCount, revealed) {
    if (revealed) return 0;
    return ABILITY_PIXEL_LEVELS[Math.min(wrongCount, ABILITY_PIXEL_LEVELS.length - 1)];
}

function drawPixelatedAbilityIcon(img, pixelSize) {
    if (!abilityIconCanvas || !img || !img.complete || !img.naturalWidth) return;
    const w = abilityIconCanvas.width, h = abilityIconCanvas.height;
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
    off.width = pixelSize; off.height = pixelSize;
    const offCtx = off.getContext('2d');
    if (!offCtx) return;
    offCtx.imageSmoothingEnabled = true;
    offCtx.drawImage(img, 0, 0, pixelSize, pixelSize);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, 0, 0, pixelSize, pixelSize, 0, 0, w, h);
}

function updateAbilityStage() {
    if (!abilityStageEl || !TARGET_HERO || gameType !== 'ability') return;
    const wrongCount = getWrongCount();
    const revealed = gameOver;
    const pixelSize = getAbilityPixelSize(wrongCount, revealed);
    const clarityPct = revealed ? 100 : Math.max(0, Math.min(99, Math.round((wrongCount / MAX_GUESSES) * 100)));
    const targetSrc = TARGET_HERO.abilityIcon || '';
    if (abilityIconCanvas && targetSrc) {
        if (abilityImageSrc !== targetSrc || !abilityImageObj) {
            abilityImageSrc = targetSrc;
            const img = new Image();
            img.onload = () => {
                if (abilityImageSrc !== targetSrc) return;
                abilityImageObj = img;
                drawPixelatedAbilityIcon(img, getAbilityPixelSize(getWrongCount(), gameOver));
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
            ? (lastGameWon ? `Solved in ${guessesHistory.length}/${MAX_GUESSES}` : `Answer: ${TARGET_HERO.name}`)
            : `${left} guess${left === 1 ? '' : 'es'} left`;
    }
    if (abilityHintsEl) {
        abilityHintsEl.innerHTML = '';
        const h1 = document.createElement('div');
        h1.className = 'clue-pill' + (wrongCount >= 2 || revealed ? ' unlocked' : '');
        h1.innerHTML = (wrongCount >= 2 || revealed)
            ? `<i class="fa-solid fa-mask"></i> <strong>${escapeHtml(TARGET_HERO.heroType)}</strong> &middot; ${escapeHtml(TARGET_HERO.gunTag)}`
            : `<i class="fa-solid fa-lock"></i> Hint 1 (${2 - wrongCount} wrong left)`;
        abilityHintsEl.appendChild(h1);
        const h2 = document.createElement('div');
        h2.className = 'clue-pill' + (wrongCount >= 4 || revealed ? ' unlocked' : '');
        h2.innerHTML = (wrongCount >= 4 || revealed)
            ? `<i class="fa-solid fa-wand-magic-sparkles"></i> <strong>"${escapeHtml(TARGET_HERO.abilityName || 'Ability')}"</strong> &middot; Diff ${escapeHtml(TARGET_HERO.complexity)}`
            : `<i class="fa-solid fa-lock"></i> Hint 2 (${4 - wrongCount} wrong left)`;
        abilityHintsEl.appendChild(h2);
    }
}

function renderOtherModeSuggestions(container, modal) {
    if (!container) return;
    const modes = [
        { type: 'classic', label: 'Try Traits', icon: 'fa-table-cells' },
        { type: 'convo', label: 'Try Convo', icon: 'fa-comments' },
        { type: 'ability', label: 'Try Ability', icon: 'fa-wand-magic-sparkles' }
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

function resetBoard() {
    stopConvoAudio();
    convoFullPlayed = false;
    guessesHistory = [];
    convoFound = [];
    gameOver = false;
    lastGameWon = false;
    guessesContainer.innerHTML = '';
    if (convoGuessListEl) convoGuessListEl.innerHTML = '';
    if (convoHintsEl) convoHintsEl.innerHTML = '';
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
    syncFooterNextButton();
    syncGameTypeUI();
}

function startEndlessRound() {
    resetBoard();
    if (gameType === 'convo' && INTERACTIONS.length) {
        CURRENT_CONVO = INTERACTIONS[Math.floor(Math.random() * INTERACTIONS.length)];
        TARGET_HERO = HEROES.find(h => h.name === CURRENT_CONVO.heroes[0]) || HEROES[0];
        updateEndlessHUD();
        updateConvoStage();
        toastEl.textContent = `Convo Endless Round ${endlessRound}! Guess both heroes!`;
        return;
    }
    const pool = getPoolForType(gameType);
    TARGET_HERO = pool[Math.floor(Math.random() * pool.length)];
    updateEndlessHUD();
    if (gameType === 'ability') {
        updateAbilityStage();
        toastEl.textContent = `Ability Endless Round ${endlessRound}! Guess from the icon!`;
    } else {
        toastEl.textContent = `Endless Round ${endlessRound}! Guess the mystery hero!`;
    }
}

function resetToDaily() {
    resetBoard();
    if (gameType === 'convo' && INTERACTIONS.length) {
        CURRENT_CONVO = getDailyConvo();
        TARGET_HERO = HEROES.find(h => h.name === CURRENT_CONVO.heroes[0]) || HEROES[0];
        restoreProgress();
        updateConvoStage();
        if (!gameOver) toastEl.textContent = 'Guess both heroes having this conversation!';
        return;
    }
    const pool = getPoolForType(gameType);
    const now = new Date();
    const seed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
    const offset = gameType === 'ability' ? 17 : 0;
    TARGET_HERO = pool[(seed + offset) % pool.length];
    restoreProgress();
    if (gameType === 'ability') {
        updateAbilityStage();
        if (!gameOver) toastEl.textContent = "Guess today's hero from their pixelated ability icon!";
    } else if (!gameOver) {
        toastEl.textContent = "Guess today's mystery hero!";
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
if (btnTypeClassic) btnTypeClassic.addEventListener('click', () => setGameType('classic'));
if (btnTypeConvo) btnTypeConvo.addEventListener('click', () => setGameType('convo'));
if (btnTypeAbility) btnTypeAbility.addEventListener('click', () => setGameType('ability'));
if (btnPlayConvoAudio) btnPlayConvoAudio.addEventListener('click', toggleConvoAudio);
if (btnFooterNextRound) {
    btnFooterNextRound.addEventListener('click', () => {
        if (gameMode === 'endless') { endlessRound++; startEndlessRound(); }
        else setGameMode('endless');
    });
}
syncGameTypeUI();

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

function normalizeName(name) {
    if (!name) return '';
    return String(name).toLowerCase().replace(/[^a-z0-9]/g, '');
}

async function fetchHeroesData() {
    try {
        const res = await fetch(HEROES_URL);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();

        HEROES = Object.keys(data).map(key => {
            const r = data[key];
            return {
                id: key,
                name: r.name || key,
                image: r.image || '',
                gender: r.gender || 'Unknown',
                heroType: r.heroType || 'Unknown',
                gunTag: r.gunTag || 'Unknown',
                complexity: Number(r.complexity),
                tags: Array.isArray(r.tags) ? r.tags.join(', ') : '',
                abilityIcon: r.abilityIcon || '',
                abilityName: r.abilityName || ''
            };
        }).sort((a, b) => a.name.localeCompare(b.name));

        try {
            const intRes = await fetch(INTERACTIONS_URL);
            if (intRes.ok) INTERACTIONS = await intRes.json();
        } catch (e) { INTERACTIONS = []; }

        if (!HEROES.length || HEROES.some(hero => !Number.isFinite(hero.complexity))) {
            throw new Error('No heroes loaded from ' + HEROES_URL);
        }

        const now = new Date();
        const seed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
        TARGET_HERO = HEROES[seed % HEROES.length];

        inputEl.placeholder = "Enter hero name...";
        toastEl.textContent = "Guess today's mystery hero!";
        updateStatsDisplay();
        updateCountdown();
        setInterval(updateCountdown, 1000);
        restoreProgress();
    } catch (err) {
        console.error('Failed to load heroes from:', HEROES_URL, err);
        toastEl.textContent = "Error loading hero data. Serve over HTTP/S to play.";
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

function parseComplexity(complexity) {
    const value = Number(complexity);
    return Number.isFinite(value) ? value : NaN;
}

function getComplexityDirection(guessComplexity, targetComplexity) {
    const g = parseComplexity(guessComplexity);
    const t = parseComplexity(targetComplexity);
    if (isNaN(g) || isNaN(t)) return null;
    if (g < t) return 'higher';
    if (g > t) return 'lower';
    return null;
}

function handleAutocomplete() {
    const val = inputEl.value.toLowerCase().trim();
    suggestionsEl.innerHTML = '';

    if (!val || HEROES.length === 0) {
        currentMatches = [];
        suggestionsEl.style.display = 'none';
        return;
    }

    currentMatches = HEROES.filter(c =>
        c.name.toLowerCase().startsWith(val) && !guessesHistory.includes(c.name)
    )
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, 8);

    if (currentMatches.length > 0) {
        suggestionsEl.style.display = 'block';
        currentMatches.forEach((r, idx) => {
            const div = document.createElement('div');
            div.className = `suggestion-item ${idx === 0 ? 'active' : ''}`;
            div.setAttribute('role', 'option');
            div.dataset.index = idx;

            const info = document.createElement('div');
            info.className = 'suggestion-info';

            const img = document.createElement('img');
            img.src = r.image;
            img.alt = r.name;

            const nameSpan = document.createElement('span');
            nameSpan.textContent = r.name;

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
                selectHero(r.name);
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
        if (isSuggestionsVisible && suggestionActiveIndex >= 0) {
            e.preventDefault();
            selectHero(currentMatches[suggestionActiveIndex].name);
        } else {
            submitGuess();
        }
    }
});

const ATTR_ICONS = {
    gender: 'fa-venus-mars',
    heroType: 'fa-mask',
    gunTag: 'fa-gun',
    complexity: 'fa-signal',
    tags: 'fa-tags'
};

const ATTR_STATUS_ICONS = {
    correct: 'fa-check',
    partial: 'fa-circle-half-stroke',
    wrong: 'fa-xmark'
};

// --- Quick-Compare Summary Bar (Eliminated & Confirmed Attributes) ---
function updateTraitHelper() {
    if (!traitHelperEl) return;
    if (!guessesHistory.length || !TARGET_HERO) {
        traitHelperEl.classList.remove('visible');
        traitHelperEl.innerHTML = '';
        return;
    }
    const keys = [
        { key: 'gender', label: 'Gender' },
        { key: 'heroType', label: 'Type' },
        { key: 'gunTag', label: 'Gun' },
        { key: 'tags', label: 'Tags' }
    ];
    const confirmed = new Map();
    const eliminated = new Set();
    let minDifficulty = null;
    let maxDifficulty = null;

    guessesHistory.forEach(name => {
        const r = HEROES.find(x => x.name === name);
        if (!r) return;
        keys.forEach(({ key, label }) => {
            const st = compareAttribute(r[key], TARGET_HERO[key]);
            if (st === 'correct') confirmed.set(key, `${label}: ${r[key]}`);
            else if (st === 'wrong') eliminated.add(r[key]);
        });
        const direction = getComplexityDirection(r.complexity, TARGET_HERO.complexity);
        if (direction === 'higher' && (minDifficulty === null || r.complexity > minDifficulty)) {
            minDifficulty = r.complexity;
        } else if (direction === 'lower' && (maxDifficulty === null || r.complexity < maxDifficulty)) {
            maxDifficulty = r.complexity;
        } else if (!direction) {
            confirmed.set('complexity', `Difficulty: ${r.complexity}/4`);
        }
    });

    traitHelperEl.innerHTML = '';
    confirmed.forEach((text) => {
        const chip = document.createElement('span');
        chip.className = 'trait-chip confirmed';
        chip.innerHTML = `<i class="fa-solid fa-check"></i> ${escapeHtml(text)}`;
        traitHelperEl.appendChild(chip);
    });
    if (!confirmed.has('complexity') && (minDifficulty !== null || maxDifficulty !== null)) {
        const chip = document.createElement('span');
        chip.className = 'trait-chip range';
        const lo = minDifficulty !== null ? `>${minDifficulty}` : '';
        const hi = maxDifficulty !== null ? `<${maxDifficulty}` : '';
        chip.textContent = `Difficulty ${[lo, hi].filter(Boolean).join(' & ')}`;
        traitHelperEl.appendChild(chip);
    }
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
    if (!hintBox || !TARGET_HERO) return;
    if (guessesHistory.length === 0 || gameOver) {
        hintBox.classList.remove('visible');
        hintBox.innerHTML = '';
        return;
    }
    const n = guessesHistory.length;
    hintBox.innerHTML = '';

    const c1 = document.createElement('div');
    c1.className = 'clue-pill' + (n >= 3 ? ' unlocked' : '');
    if (n >= 3) {
        c1.innerHTML = `<i class="fa-solid fa-wand-magic-sparkles"></i> <strong>${escapeHtml(TARGET_HERO.heroType)}</strong> · ${escapeHtml(TARGET_HERO.gunTag)}`;
    } else {
        c1.innerHTML = `<i class="fa-solid fa-lock"></i> Hero Type &amp; Gun Style (${3 - n} left)`;
    }
    hintBox.appendChild(c1);

    const c2 = document.createElement('div');
    c2.className = 'clue-pill' + (n >= 5 ? ' unlocked' : '');
    if (n >= 5) {
        const firstLetter = TARGET_HERO.name.charAt(0);
        c2.innerHTML = `<i class="fa-solid fa-lightbulb"></i> <strong>Difficulty ${escapeHtml(TARGET_HERO.complexity)}/4</strong> · Starts '<strong>${escapeHtml(firstLetter)}</strong>' (${TARGET_HERO.name.length} chars)`;
    } else {
        c2.innerHTML = `<i class="fa-solid fa-lock"></i> Difficulty &amp; Initial (${5 - n} left)`;
    }
    hintBox.appendChild(c2);

    const c3 = document.createElement('div');
    c3.className = 'clue-pill' + (n >= 7 ? ' unlocked' : '');
    if (n >= 7) {
        if (TARGET_HERO.image) {
            const img = document.createElement('img');
            img.src = TARGET_HERO.image;
            img.alt = 'Hero silhouette';
            img.className = 'clue-silhouette';
            img.onerror = () => { img.style.display = 'none'; };
            c3.appendChild(img);
        }
        const span = document.createElement('span');
        span.innerHTML = `<strong>Tag:</strong> ${escapeHtml(TARGET_HERO.tags.split(', ')[0] || 'Unknown')}`;
        c3.appendChild(span);
    } else {
        c3.innerHTML = `<i class="fa-solid fa-lock"></i> Tag &amp; Silhouette (${7 - n} left)`;
    }
    hintBox.appendChild(c3);

    hintBox.classList.add('visible');
}

function submitGuess() {
    if (gameOver || !TARGET_HERO) return;
    initAudio();

    const val = inputEl.value.trim();
    if (!val) {
        toastEl.textContent = 'Please enter a hero name.';
        triggerShake();
        return;
    }

    let guessedHero = HEROES.find(r => normalizeName(r.name) === normalizeName(val));
    if (!guessedHero) guessedHero = HEROES.find(r => r.name.toLowerCase() === val.toLowerCase());
    if (!guessedHero) guessedHero = HEROES.find(r => r.name.toLowerCase().startsWith(val.toLowerCase()) || r.name.toLowerCase().includes(val.toLowerCase()));
    if (!guessedHero && currentMatches.length > 0) {
        const idx = suggestionActiveIndex >= 0 ? suggestionActiveIndex : 0;
        guessedHero = currentMatches[idx];
    }

    if (!guessedHero) {
        toastEl.textContent = "Hero not found!";
        triggerShake();
        return;
    }

    if (guessesHistory.includes(guessedHero.name)) {
        toastEl.textContent = "Already Guessed!";
        triggerShake();
        return;
    }

    if (gameType === 'convo' && !CURRENT_CONVO) {
        toastEl.textContent = 'Conversation data unavailable right now.';
        return;
    }

    guessesHistory.push(guessedHero.name);
    inputEl.value = '';
    suggestionsEl.style.display = 'none';

    if (gameType === 'convo' && CURRENT_CONVO) {
        if (mpConvoSplit) {
            const hit = guessedHero.name === mpConvoSplit.myTarget;
            if (hit && !convoFound.includes(guessedHero.name)) convoFound.push(guessedHero.name);
            renderStageGuessChip(convoGuessListEl, guessedHero, hit);
            Sound.guess();
            const failed = !hit && guessesHistory.length >= MAX_GUESSES;

            if (hit || failed) {
                mpConvoSplit.myDone = true;
                mpConvoSplit.mySolved = hit;
                mpConvoSplit.myAttempts = guessesHistory.length;
                gameOver = true;
                lastGameWon = hit;
                inputEl.disabled = true;
                btnGuess.disabled = true;
                if (hit) Sound.win();
                else Sound.lose();
            }
            if (window.CGMP && CGMP.isActive()) {
                CGMP.send('convo_split_guess', {
                    speaker: mpConvoSplit.mySpeaker,
                    name: guessedHero.name,
                    solved: hit,
                    failed: failed,
                    attempts: guessesHistory.length
                });
                updateConvoSplitHud();
                checkConvoSplitEnd();
            }
            if (!hit && !failed) {
                toastEl.textContent = `Guess Speaker ${mpConvoSplit.mySpeaker} · ${MAX_GUESSES - guessesHistory.length} left`;
            } else if (hit && !mpConvoSplit.peerDone) {
                toastEl.textContent = `You found Speaker ${mpConvoSplit.mySpeaker} (${guessedHero.name})! Waiting for partner…`;
            }
            updateConvoStage();
            return;
        }
        const hit = CURRENT_CONVO.heroes.includes(guessedHero.name);
        if (hit && !convoFound.includes(guessedHero.name)) convoFound.push(guessedHero.name);
        renderStageGuessChip(convoGuessListEl, guessedHero, hit);
        Sound.guess();

        if (convoFound.length >= 2) {
            gameOver = true;
            lastGameWon = true;
            Sound.win();
            toastEl.textContent = `Nailed it! ${CURRENT_CONVO.heroes[0]} & ${CURRENT_CONVO.heroes[1]}!`;
            inputEl.disabled = true;
            btnGuess.disabled = true;
            if (gameMode === 'daily') saveProgress(true);
            else recordEndlessResult(true);
            updateConvoStage();
            syncFooterNextButton();
            triggerVictoryModal(TARGET_HERO);
        } else if (guessesHistory.length >= MAX_GUESSES) {
            gameOver = true;
            lastGameWon = false;
            Sound.lose();
            toastEl.textContent = `Game Over! It was ${CURRENT_CONVO.heroes[0]} & ${CURRENT_CONVO.heroes[1]}.`;
            inputEl.disabled = true;
            btnGuess.disabled = true;
            if (gameMode === 'daily') saveProgress(false);
            else recordEndlessResult(false);
            updateConvoStage();
            syncFooterNextButton();
            triggerGameOverModal(TARGET_HERO);
        } else {
            toastEl.textContent = hit
                ? `Got ${guessedHero.name}! Find the other hero! (${MAX_GUESSES - guessesHistory.length} left)`
                : `${MAX_GUESSES - guessesHistory.length} guesses left`;
            updateConvoStage();
            if (gameMode === 'daily') saveProgress(false);
        }
        return;
    }

    const isCorrect = guessedHero.name === TARGET_HERO.name;
    if (gameType === 'ability') renderStageGuessChip(abilityGuessListEl, guessedHero, isCorrect);
    else renderRowUI(guessedHero, true);
    Sound.guess();

    if (mpAbilityCoop && window.CGMP && CGMP.isActive()) {
        if (!mpAbilityCoop.receivingRemote) {
            CGMP.send('ability_coop_guess', { name: guessedHero.name });
        }
        mpAbilityCoop.turn++;
        if (isCorrect) {
            gameOver = true; lastGameWon = true; Sound.win();
            inputEl.disabled = true; btnGuess.disabled = true;
            updateAbilityStage();
            CGMP.showResult({
                outcome: 'coop-win',
                title: `Team Found ${TARGET_HERO.name}!`,
                subtitle: `Ability: ${TARGET_HERO.abilityName || 'Signature Ability'}`,
                stats: [{ label: 'Team Guesses', value: `${guessesHistory.length}/${MAX_GUESSES}` }]
            });
        } else if (guessesHistory.length >= MAX_GUESSES) {
            gameOver = true; lastGameWon = false; Sound.lose();
            inputEl.disabled = true; btnGuess.disabled = true;
            updateAbilityStage();
            CGMP.showResult({
                outcome: 'coop-loss',
                title: 'Out of Guesses!',
                subtitle: `Hero was ${TARGET_HERO.name} (${TARGET_HERO.abilityName || 'Ability'})`,
                stats: [{ label: 'Guesses', value: `${MAX_GUESSES}/${MAX_GUESSES}` }]
            });
        } else {
            updateAbilityStage();
            updateAbilityCoopHud();
        }
        return;
    }

    if (isCorrect) {
        gameOver = true;
        lastGameWon = true;
        Sound.win();
        toastEl.textContent = `Splendid! Deadlockdle Solved!`;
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
        triggerVictoryModal(TARGET_HERO);
    } else if (guessesHistory.length >= MAX_GUESSES) {
        gameOver = true;
        lastGameWon = false;
        Sound.lose();
        toastEl.textContent = `Game Over! Hero was: ${TARGET_HERO.name}`;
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
        triggerGameOverModal(TARGET_HERO);
    } else {
        toastEl.textContent = `${MAX_GUESSES - guessesHistory.length} guesses left`;
        if (gameType === 'ability') updateAbilityStage();
        else { checkHintState(); updateTraitHelper(); }
        if (gameMode === 'daily') saveProgress(false);
    }
}

function renderRowUI(hero, shouldAnimate = false) {
    const animate = shouldAnimate && isMotionOn();
    const row = document.createElement('div');
    row.className = 'guess-row';

    const fields = [
        { key: 'gender', val: hero.gender, label: 'Gender' },
        { key: 'heroType', val: hero.heroType, label: 'Hero Type' },
        { key: 'gunTag', val: hero.gunTag, label: 'Gun Style' },
        { key: 'complexity', val: hero.complexity, label: 'Difficulty' },
        { key: 'tags', val: hero.tags, label: 'Tags' }
    ];

    const heroCard = document.createElement('div');
    heroCard.className = 'attribute-box character-card';
    if (animate) heroCard.classList.add('animate-flip');

    const avatar = document.createElement('img');
    avatar.src = hero.image;
    avatar.className = 'character-avatar';
    avatar.alt = hero.name;

    const nameSpan = document.createElement('span');
    nameSpan.textContent = hero.name;

    heroCard.appendChild(avatar);
    heroCard.appendChild(nameSpan);
    row.appendChild(heroCard);

    fields.forEach((f, idx) => {
        const status = compareAttribute(f.val, TARGET_HERO[f.key]);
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
        valueSpan.textContent = f.key === 'complexity' ? `${f.val}/4` : f.val;
        box.appendChild(valueSpan);

        if (f.key === 'complexity') {
            const direction = getComplexityDirection(f.val, TARGET_HERO.complexity);
            if (direction === 'higher') {
                const dirIcon = document.createElement('i');
                dirIcon.className = 'fa-solid fa-arrow-up attr-dir';
                dirIcon.title = 'Target has higher difficulty';
                box.appendChild(dirIcon);
            } else if (direction === 'lower') {
                const dirIcon = document.createElement('i');
                dirIcon.className = 'fa-solid fa-arrow-down attr-dir';
                dirIcon.title = 'Target has lower difficulty';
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

function triggerVictoryModal(hero) {
    if (!hero) return;

    winAvatar.src = hero.image || '';
    winName.textContent = hero.name || 'Hero';
    winHeroType.textContent = hero.heroType || 'Unknown';
    winGunTag.textContent = hero.gunTag || 'Unknown';
    winComplexity.textContent = `${hero.complexity}/4`;
    winTags.textContent = hero.tags || 'Unknown';
    winGender.textContent = hero.gender || 'Unknown';

    renderEmojiGridPreview(winEmojiGrid);
    renderOtherModeSuggestions(winOtherModesEl, victoryModal);

    const stats = getStats();
    renderGuessDistribution(guessDistributionEl, stats, gameMode === 'daily' ? guessesHistory.length : null);

    showModal(victoryModal);
    syncFooterNextButton();
    runConfetti();
}

function triggerGameOverModal(hero) {
    if (!hero) return;

    loseAvatar.src = hero.image || '';
    loseName.textContent = hero.name || 'Hero';
    loseHeroType.textContent = hero.heroType || 'Unknown';
    loseGunTag.textContent = hero.gunTag || 'Unknown';
    loseComplexity.textContent = `${hero.complexity}/4`;
    loseTags.textContent = hero.tags || 'Unknown';
    loseGender.textContent = hero.gender || 'Unknown';

    renderEmojiGridPreview(loseEmojiGrid);
    renderOtherModeSuggestions(loseOtherModesEl, gameoverModal);

    showModal(gameoverModal);
    syncFooterNextButton();
}

function restoreProgress() {
    let saved = null;
    try {
        saved = JSON.parse(localStorage.getItem(getSaveKey()));
    } catch (e) { saved = null; }
    if (!saved) return;

    guessesHistory = saved.history || [];
    convoFound = saved.convoFound || [];
    gameOver = Boolean(saved.gameOver);
    lastGameWon = saved.passed || false;

    guessesHistory.forEach(heroName => {
        const hero = HEROES.find(r => r.name === heroName);
        if (!hero) return;
        if (gameType === 'convo' && CURRENT_CONVO) renderStageGuessChip(convoGuessListEl, hero, CURRENT_CONVO.heroes.includes(hero.name));
        else if (gameType === 'ability') renderStageGuessChip(abilityGuessListEl, hero, hero.name === TARGET_HERO.name);
        else renderRowUI(hero, false);
    });

    if (gameType === 'convo') updateConvoStage();
    else if (gameType === 'ability') updateAbilityStage();
    else { checkHintState(); updateTraitHelper(); }
    syncFooterNextButton();

    if (gameOver) {
        inputEl.disabled = true;
        btnGuess.disabled = true;
        if (saved.passed) {
            toastEl.textContent = gameType === 'convo'
                ? 'Daily Convo Deadlockdle Solved!'
                : (gameType === 'ability' ? 'Daily Ability Deadlockdle Solved!' : 'Daily Deadlockdle Solved!');
        } else {
            toastEl.textContent = gameType === 'convo' && CURRENT_CONVO
                ? `Answer: ${CURRENT_CONVO.heroes[0]} & ${CURRENT_CONVO.heroes[1]}`
                : `Mystery Hero was: ${TARGET_HERO.name}`;
        }
    }
}

function saveProgress(passed = false) {
    if (window.CGMP && CGMP.isActive()) return;
    try {
        localStorage.setItem(getSaveKey(), JSON.stringify({
            date: TODAY_DATE_STR,
            history: guessesHistory,
            convoFound: convoFound,
            gameOver: gameOver,
            passed: passed
        }));
    } catch (e) { /* ignore */ }
}

// Start Game
fetchHeroesData();

inputEl.addEventListener('input', debounce(handleAutocomplete, 150));
btnGuess.addEventListener('click', submitGuess);

function updateConvoSplitHud() {
    if (!mpConvoSplit || !window.CGMP || !CGMP.isActive()) return;
    const myStatus = mpConvoSplit.myDone
        ? (mpConvoSplit.mySolved ? `${mpConvoSplit.myAttempts}/${MAX_GUESSES} ✓` : `X/${MAX_GUESSES}`)
        : `${guessesHistory.length}/${MAX_GUESSES}`;
    const peerStatus = mpConvoSplit.peerDone
        ? (mpConvoSplit.peerSolved ? `${mpConvoSplit.peerAttempts}/${MAX_GUESSES} ✓` : `X/${MAX_GUESSES}`)
        : `${mpConvoSplit.peerAttempts || 0}/${MAX_GUESSES}`;
    const otherSp = mpConvoSplit.mySpeaker === 'A' ? 'B' : 'A';
    CGMP.setHud({
        localLabel: `You (Speaker ${mpConvoSplit.mySpeaker})`,
        localValue: myStatus,
        peerLabel: `${mpConvoSplit.peerName} (Speaker ${otherSp})`,
        peerValue: peerStatus,
        status: mpConvoSplit.myDone && !mpConvoSplit.peerDone
            ? `Waiting for ${mpConvoSplit.peerName}…`
            : `Convo Split · Guess Speaker ${mpConvoSplit.mySpeaker}!`
    });
}

function checkConvoSplitEnd() {
    if (!mpConvoSplit || !mpConvoSplit.myDone || !mpConvoSplit.peerDone) return;
    if (!window.CGMP || !CGMP.isActive()) return;
    const [nameA, nameB] = CURRENT_CONVO.heroes;
    let outcome = 'draw';
    let title = 'Both Stumped!';
    if (mpConvoSplit.mySolved && mpConvoSplit.peerSolved) {
        outcome = 'coop-win';
        title = 'Both Speakers Identified!';
    } else if (mpConvoSplit.mySolved) {
        outcome = 'win';
        title = `You Found Speaker ${mpConvoSplit.mySpeaker}!`;
    } else if (mpConvoSplit.peerSolved) {
        outcome = 'loss';
        title = `${mpConvoSplit.peerName} Found Their Speaker!`;
    }
    CGMP.showResult({
        outcome,
        title,
        subtitle: `A: ${nameA} · B: ${nameB}`,
        stats: [
            { label: `Speaker ${mpConvoSplit.mySpeaker} (You)`, value: mpConvoSplit.mySolved ? `${mpConvoSplit.myAttempts}/${MAX_GUESSES} ✓` : `X/${MAX_GUESSES}` },
            { label: `Speaker ${mpConvoSplit.mySpeaker === 'A' ? 'B' : 'A'} (${mpConvoSplit.peerName})`, value: mpConvoSplit.peerSolved ? `${mpConvoSplit.peerAttempts}/${MAX_GUESSES} ✓` : `X/${MAX_GUESSES}` }
        ]
    });
}

function updateAbilityCoopHud() {
    if (!mpAbilityCoop || !window.CGMP || !CGMP.isActive()) return;
    // Allow all players to guess simultaneously in Ability Co-op
    if (inputEl) inputEl.disabled = gameOver;
    if (btnGuess) btnGuess.disabled = gameOver;
    if (mpAbilityCoop.playerCount > 2 && typeof CGMP.setStandings === 'function') {
        CGMP.setStandings(
            mpAbilityCoop.roster.map((p, i) => ({
                id: p.id || ('p-' + i),
                name: p.name || ('Player ' + (i + 1)),
                value: `${guessesHistory.length}/${MAX_GUESSES}`,
                active: !gameOver
            })),
            `Ability Co-op · ${guessesHistory.length}/${MAX_GUESSES} guesses`
        );
    } else if (typeof CGMP.setHud === 'function') {
        CGMP.setHud({
            localLabel: 'Team Guesses',
            localValue: `${guessesHistory.length}/${MAX_GUESSES}`,
            peerLabel: 'Mode',
            peerValue: 'Co-op',
            status: 'Free-for-all — anyone can guess!',
            turn: 'local'
        });
    }
    if (toastEl && !gameOver) {
        toastEl.textContent = `Ability Co-op! Anyone can guess (${MAX_GUESSES - guessesHistory.length} left)`;
    }
}

if (window.AtelierDleMP) {
    AtelierDleMP.attach({
        id: 'deadlockdle', name: 'Deadlockdle', href: 'wordGames/deadlockdle.html',
        inputEl, btnGuess, guessesContainer, toastEl, victoryModal, gameoverModal,
        getPool: () => gameType === 'ability' ? getPoolForType('ability') : HEROES,
        getTarget: () => TARGET_HERO,
        getHistory: () => guessesHistory,
        getMaxGuesses: () => MAX_GUESSES,
        isFreeGuessMode: () => Boolean(mpConvoSplit || mpAbilityCoop),
        extraModes: [
            { id: 'convo_split', label: '2P Convo Split', desc: 'Player 1 guesses Speaker A, Player 2 guesses Speaker B' },
            { id: 'ability_coop', label: '2–4P Ability Co-op', desc: 'Team up & guess together to identify a pixelated ability icon' }
        ],
        onCustomStart(ctx) {
            if (ctx.mode === 'ability_coop') {
                mpConvoSplit = null;
                const pool = getPoolForType('ability');
                if (!pool.length) return;
                gameMode = 'endless';
                btnEndlessMode.classList.add('active');
                btnDailyMode.classList.remove('active');
                endlessCounterEl.classList.add('visible');
                if (countdownBar) countdownBar.style.display = 'none';
                gameType = 'ability';
                syncGameTypeUI();
                resetBoard();
                TARGET_HERO = ctx.rng.pick(pool);
                const pl = window.CGMP && CGMP.getPlayers ? CGMP.getPlayers() : null;
                const roster = (ctx.players && ctx.players.length)
                    ? ctx.players
                    : (pl && pl.all && pl.all.length ? pl.all : [{ name: 'Player 1' }, { name: 'Player 2' }]);
                mpAbilityCoop = {
                    turn: 0,
                    playerIndex: typeof ctx.playerIndex === 'number' ? ctx.playerIndex : (ctx.isHost ? 0 : 1),
                    playerCount: ctx.playerCount || roster.length || 2,
                    roster,
                    receivingRemote: false
                };
                updateAbilityStage();
                updateAbilityCoopHud();
                return;
            }
            mpAbilityCoop = null;
            if (!INTERACTIONS.length) return;
            gameMode = 'endless';
            btnEndlessMode.classList.add('active');
            btnDailyMode.classList.remove('active');
            endlessCounterEl.classList.add('visible');
            if (countdownBar) countdownBar.style.display = 'none';
            gameType = 'convo';
            syncGameTypeUI();
            resetBoard();
            CURRENT_CONVO = ctx.rng.pick(INTERACTIONS);
            const [nameA, nameB] = CURRENT_CONVO.heroes;
            const myIndex = typeof ctx.playerIndex === 'number' ? ctx.playerIndex : (ctx.isHost ? 0 : 1);
            const mySpeaker = myIndex % 2 === 0 ? 'A' : 'B';
            const peerName = (ctx.peerPlayer && ctx.peerPlayer.name) || 'Partner';
            mpConvoSplit = {
                mySpeaker,
                myTarget: mySpeaker === 'A' ? nameA : nameB,
                peerTarget: mySpeaker === 'A' ? nameB : nameA,
                myDone: false,
                mySolved: false,
                myAttempts: 0,
                peerDone: false,
                peerSolved: false,
                peerAttempts: 0,
                peerName
            };
            TARGET_HERO = HEROES.find(h => h.name === mpConvoSplit.myTarget) || HEROES[0];
            if (inputEl) {
                inputEl.placeholder = `Guess Speaker ${mySpeaker} (${mySpeaker === 'A' ? 'Hidden King' : 'Archmother'})...`;
            }
            updateConvoStage();
            updateConvoSplitHud();
            if (toastEl) toastEl.textContent = `You are guessing Speaker ${mySpeaker}! (${mySpeaker === 'A' ? 'Hidden King' : 'Archmother'})`;
        },
        onSharedMessage(type, payload) {
            if (type === 'switch_mode' && payload && payload.gameType) {
                applySyncedModeSwitch(payload.gameType, payload.seed);
                return true;
            }
            if (type === 'ability_coop_guess' && mpAbilityCoop && payload && payload.name) {
                mpAbilityCoop.receivingRemote = true;
                try { inputEl.value = payload.name; submitGuess(); }
                finally { mpAbilityCoop.receivingRemote = false; }
                return true;
            }
            return false;
        },
        onCustomMessage(type, payload) {
            if (type === 'ability_coop_guess' && mpAbilityCoop && payload && payload.name) {
                mpAbilityCoop.receivingRemote = true;
                try { inputEl.value = payload.name; submitGuess(); }
                finally { mpAbilityCoop.receivingRemote = false; }
                return;
            }
            if (type === 'convo_split_guess' && mpConvoSplit && payload) {
                mpConvoSplit.peerAttempts = payload.attempts || mpConvoSplit.peerAttempts + 1;
                if (payload.solved && payload.name && !convoFound.includes(payload.name)) {
                    convoFound.push(payload.name);
                }
                if (payload.solved || payload.failed) {
                    mpConvoSplit.peerDone = true;
                    mpConvoSplit.peerSolved = Boolean(payload.solved);
                }
                updateConvoStage();
                updateConvoSplitHud();
                checkConvoSplitEnd();
            }
        },
        onCustomExit() {
            mpConvoSplit = null;
            mpAbilityCoop = null;
            if (inputEl) inputEl.placeholder = 'Enter hero name...';
        },
        startOnlineRound(picked) {
            mpConvoSplit = null;
            mpAbilityCoop = null;
            if (inputEl) inputEl.placeholder = 'Enter hero name...';
            gameMode = 'endless';
            btnEndlessMode.classList.add('active');
            btnDailyMode.classList.remove('active');
            endlessCounterEl.classList.add('visible');
            if (countdownBar) countdownBar.style.display = 'none';
            gameType = 'classic';
            syncGameTypeUI();
            resetBoard();
            TARGET_HERO = picked;
        },
        submitName(name) { inputEl.value = name; submitGuess(); },
        exitOnline() { mpConvoSplit = null; mpAbilityCoop = null; if (inputEl) inputEl.placeholder = 'Enter hero name...'; setGameMode('daily'); }
    });
}
