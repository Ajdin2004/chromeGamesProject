/* SONGdless — daily song guessing game.
 *  - Hears a short clip of a mystery song (iTunes Search API previews via proxy)
 *  - Each wrong guess reveals another lyric line (LRCLIB + lyrics.ovh via proxy)
 *  - 6 attempts, then reveal.
 */
const ITUNES_BASE = 'https://itunes.apple.com/search';
const STATS_KEY = 'songless_stats';

function getLocalDateStr(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
let TODAY = getLocalDateStr();
const SEED = new Date().getFullYear() * 10000 + (new Date().getMonth() + 1) * 100 + new Date().getDate();

function isMotionOn() {
    return !window.CG || window.CG.getTheme().motion === 'on';
}

function isAudioMuted() {
    return !!(window.CG && typeof window.CG.isMuted === 'function' && window.CG.isMuted());
}

function playSfx(type, opts) {
    if (isAudioMuted()) return;
    if (window.CG && typeof window.CG.sfx === 'function') {
        window.CG.sfx(type, opts);
    }
}

function hexToRgbTuple(hex) {
    const clean = String(hex || '#00d9ee').replace('#', '');
    if (clean.length === 3) {
        return [
            parseInt(clean[0] + clean[0], 16) || 0,
            parseInt(clean[1] + clean[1], 16) || 217,
            parseInt(clean[2] + clean[2], 16) || 238
        ];
    }
    return [
        parseInt(clean.slice(0, 2), 16) || 0,
        parseInt(clean.slice(2, 4), 16) || 217,
        parseInt(clean.slice(4, 6), 16) || 238
    ];
}

const GENRES = [
    { key: 'pop',     label: 'Pop',     icon: 'fa-music',        terms: ['Taylor Swift', 'Ariana Grande', 'Dua Lipa', 'The Weeknd', 'Ed Sheeran', 'Katy Perry', 'Billie Eilish', 'Bruno Mars', 'Harry Styles', 'Justin Bieber', 'Lady Gaga', 'Rihanna', 'Shawn Mendes', 'Post Malone', 'Doja Cat', 'Adele', 'Sia', 'Camila Cabello', 'Lewis Capaldi', 'Olivia Rodrigo'] },
    { key: 'hiphop',  label: 'Hip-Hop', icon: 'fa-headphones',   terms: ['Drake', 'Kendrick Lamar', 'J. Cole', 'Travis Scott', 'Jay-Z', 'Nicki Minaj', 'Lil Wayne', 'Kanye West', 'Future', 'Cardi B', 'Megan Thee Stallion', 'A$AP Rocky', 'Playboi Carti', 'Wiz Khalifa', 'Tyler, the Creator', 'Ice Spice', 'Young Thug', 'Lil Uzi Vert', 'Big Sean', 'Lil Baby'] },
    { key: 'rap',     label: 'Rap',     icon: 'fa-microphone',   terms: ['Eminem', '50 Cent', 'Snoop Dogg', 'Nas', 'Dr. Dre', 'Ice Cube', 'Notorious B.I.G.', 'Tupac', 'Lil Nas X', 'Kendrick Lamar', 'Tech N9ne', 'MF DOOM', 'Kid Cudi', 'Logic', 'J. Cole', 'Chance the Rapper', 'Common', 'Lauryn Hill', 'Big L', 'Mobb Deep'] },
    { key: 'rock',    label: 'Rock',    icon: 'fa-guitar',       terms: ['Queen', 'The Beatles', 'Nirvana', 'AC/DC', 'Led Zeppelin', 'Pink Floyd', 'The Rolling Stones', 'Guns N Roses', 'Bon Jovi'] },
    { key: 'rnb',     label: 'R&B',     icon: 'fa-heart',        terms: ['Beyonce', 'Rihanna', 'SZA', 'Usher', 'Mariah Carey', 'Alicia Keys', 'John Legend', 'Chris Brown', 'Trey Songz'] },
    { key: 'country', label: 'Country', icon: 'fa-hat-cowboy',   terms: ['Taylor Swift', 'Luke Bryan', 'Carrie Underwood', 'Luke Combs', 'Dolly Parton', 'Garth Brooks', 'Kenny Chesney', 'Shania Twain', 'Morgan Wallen'] }
];
let gameMode = 'daily';

const ENDLESS_BASE = 100;
const ENDLESS_TIME_PENALTY = 2;
const ENDLESS_TIME_CAP_SEC = 30;

let currentGenreKey = GENRES[0].key;

function getGenreByKey(key) { return GENRES.find(g => g.key === key) || GENRES[0]; }
function currentGenre() { return getGenreByKey(currentGenreKey); }
const stateKey  = () => `songless_state_${TODAY}_${currentGenreKey}`;
const trackKey  = () => `songless_track_${TODAY}_${currentGenreKey}`;
const dailyPlaceholderKey = () => `songless_daily_placeholder_${TODAY}_${currentGenreKey}`;

const MAX_ATTEMPTS = 6;
const PREVIEW_RAMP = [1, 2, 4, 7, 11, 16];
const MAX_PREVIEW_SECONDS = 16;
const ARTWORK_BLUR_START_PX = 6;
const ARTWORK_BLUR_STEP_PX = 1;
const MAX_LYRIC_CHECKS = 8;

const STOP_WORDS = new Set([
    'A','AN','THE','IN','ON','AT','TO','OF','FOR','AND','YOU','I','ME','MY','IS','ARE',
    'WAS','WERE','IT','WE','HE','SHE','THEY','THESE','THOSE','YOUR','YOURE','ITS','THEYRE',
    'BE','AM','DO','DONT','CAN','CANT','SO','BUT','OR','IF','THAT','THIS','WITH'
]);

const playBtn0 = document.getElementById('playMelodyBtn');
let cluePreview = document.getElementById('cluePreview');
const guessInput = document.getElementById('guessInput');
const guessBtn = document.getElementById('guessBtn');
const skipBtn = document.getElementById('skipBtn');
const genreBar = document.getElementById('genreBar');
const modeToggle = document.getElementById('modeToggle');
const scoreBadge = document.getElementById('scoreBadge');
const scoreDisplay = document.getElementById('scoreDisplay');
const countdownBadge = document.getElementById('countdownBadge');
const messageBox = document.getElementById('messageBox');
const attemptDisplay = document.getElementById('attemptDisplay');
const hintDisplay = document.getElementById('hintDisplay');
const boardContainer = document.getElementById('boardContainer');
const suggestionBox = document.getElementById('suggestionBox');
const lyricBox = document.getElementById('lyricBox');
const lyricToggleBtn = document.getElementById('lyricToggleBtn');
const lyricToggleLabel = document.getElementById('lyricToggleLabel');
const lyricBody = document.getElementById('lyricBody');
const lyricClue = document.getElementById('lyricClue');
const lyricSrc = document.getElementById('lyricSrc');
let lyricsExpanded = false;

function syncLyricVisibility(hasLyrics) {
    if (!lyricBox) return;
    if (!hasLyrics) {
        lyricBox.hidden = true;
        lyricBox.classList.add('is-empty');
        if (lyricBody) lyricBody.hidden = true;
        if (lyricToggleBtn) lyricToggleBtn.setAttribute('aria-expanded', 'false');
        return;
    }
    lyricBox.hidden = false;
    lyricBox.classList.remove('is-empty');
    const expanded = gameOver || lyricsExpanded;
    if (lyricBody) lyricBody.hidden = !expanded;
    if (lyricToggleBtn) lyricToggleBtn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    if (lyricToggleLabel) {
        const count = revealedLyricCount();
        lyricToggleLabel.textContent = expanded
            ? 'Hide lyrics'
            : `Check lyrics (${count}/${lyricLines.length})`;
    }
}

if (lyricToggleBtn) {
    lyricToggleBtn.addEventListener('click', () => {
        lyricsExpanded = !lyricsExpanded;
        playSfx('click');
        syncLyricVisibility(!!(lyrics && lyrics.found && lyricLines.length > 0));
    });
}
const progressFill = document.getElementById('progressFill');
const progressCount = document.getElementById('progressCount');
const progressTicks = document.getElementById('progressTicks');
const statsModal = document.getElementById('stats-modal');
const btnStats = document.getElementById('btn-stats');
const btnCloseStats = document.getElementById('btn-close-stats');

let suggestionTimer = null;
let suggestionCache = {};
let suggestionDisabled = false;
let selectedSuggestion = null;
let playBtn = playBtn0;

let dailyTrack = null;
let lyrics = null;
let lyricLines = [];
let audio = new Audio();
audio.crossOrigin = "anonymous";
audio.muted = isAudioMuted();
let previewStopTimer = null;
let attempts = 0;
let guesses = [];
let gameOver = false;
const SONG_MAX_SCALE = 0.36;
let volume = 0.35;

function syncSonglessAudio() {
    const clampedVol = Math.max(0, Math.min(1, Number(volume) || 0));
    if (window.CG && window.CG.audio && typeof window.CG.audio.registerMedia === 'function') {
        window.CG.audio.registerMedia(audio, clampedVol * SONG_MAX_SCALE);
    } else {
        const master = (window.CG && typeof window.CG.getVolume === 'function') ? window.CG.getVolume() : 0.7;
        audio.muted = isAudioMuted();
        audio.volume = isAudioMuted() ? 0 : Math.min(SONG_MAX_SCALE, clampedVol * SONG_MAX_SCALE * master);
    }
}
syncSonglessAudio();

let endlessScore = 0;
let endlessRounds = 0;
let endlessRoundStartTime = 0;
let endlessHistory = [];
let endlessUsedTerms = [];
let modeLoadToken = 0;

// --- Multiplayer State (declared before boot/init to avoid TDZ) ---
const MP_TOTAL_ROUNDS = 5;
const MP_COOP_TARGET = 4;
const mpState = {
    active: false,
    mode: 'versus',
    ctx: null,
    rng: null,
    genreOption: 'all',
    localId: 'host',
    players: {},
    playerOrder: [],
    roundIndex: 0,
    roundStartMs: 0,
    roundResolved: false,
    roundTracks: [],
    resolvingRounds: {},
    usedTrackKeys: new Set(),
    waitingRoundIdx: -1,
    localScore: 0,
    localSolved: 0,
    coopSolved: 0,
    finished: false,
    advanceTimer: null,
    requestTimer: null
};

function isMpActive() {
    return Boolean(mpState.active || (window.CGMP && typeof window.CGMP.isActive === 'function' && window.CGMP.isActive()));
}

if (window.CG) {
    if (typeof window.CG.onMuteChange === 'function') {
        window.CG.onMuteChange(() => {
            syncSonglessAudio();
            updateVolumeIcon();
        });
    }
    if (typeof window.CG.onVolumeChange === 'function') {
        window.CG.onVolumeChange(() => {
            syncSonglessAudio();
            updateVolumeIcon();
        });
    }
}

// --- Stats ---
function defaultStats() {
    return {
        played: 0,
        won: 0,
        currentStreak: 0,
        maxStreak: 0,
        distribution: [0, 0, 0, 0, 0, 0],
        lastPlayedDate: null
    };
}

function getStats() {
    try {
        const parsed = Object.assign(defaultStats(), JSON.parse(localStorage.getItem(STATS_KEY) || '{}'));
        if (!Array.isArray(parsed.distribution) || parsed.distribution.length < MAX_ATTEMPTS) {
            parsed.distribution = [0, 0, 0, 0, 0, 0];
        }
        return parsed;
    } catch (e) {
        return defaultStats();
    }
}

function saveStats(st) {
    if (isMpActive()) return;
    try { localStorage.setItem(STATS_KEY, JSON.stringify(st)); } catch (e) {}
}

function recordDailyStats(won, attemptsUsed) {
    if (isMpActive()) return;
    const st = getStats();
    const key = `${TODAY}_${currentGenreKey}`;
    if (st.lastPlayedDate === key) return;
    st.played++;
    if (won) {
        st.won++;
        st.currentStreak++;
        st.maxStreak = Math.max(st.maxStreak, st.currentStreak);
        if (attemptsUsed >= 1 && attemptsUsed <= MAX_ATTEMPTS) {
            st.distribution[attemptsUsed - 1]++;
        }
    } else {
        st.currentStreak = 0;
    }
    st.lastPlayedDate = key;
    saveStats(st);
}

function renderStatsModal() {
    const st = getStats();
    document.getElementById('stats-played').textContent = String(st.played);
    document.getElementById('stats-won').textContent = String(st.won);
    document.getElementById('stats-streak').textContent = String(st.currentStreak);
    document.getElementById('stats-max-streak').textContent = String(st.maxStreak);

    const dist = document.getElementById('stats-distribution');
    dist.innerHTML = '';
    const maxCount = Math.max(...st.distribution, 1);
    for (let i = 0; i < MAX_ATTEMPTS; i++) {
        const row = document.createElement('div');
        row.className = 'dist-row';
        const lbl = document.createElement('span');
        lbl.className = 'dist-label';
        lbl.textContent = String(i + 1);
        const bar = document.createElement('div');
        bar.className = 'dist-bar';
        bar.textContent = String(st.distribution[i]);
        bar.style.width = Math.max(18, (st.distribution[i] / maxCount) * 100) + '%';
        row.appendChild(lbl);
        row.appendChild(bar);
        dist.appendChild(row);
    }
}

// --- Audio Visualizer (Flowing Waveform Ribbons — active only when Show Wallpaper is ON) ---
let audioCtx = null;
let analyser = null;
let audioSource = null;
let visualizerRafId = null;
let visualizerResizeBound = false;
let ribbonPhase = 0;
let ribbonEnergy = 0;
const canvas = document.getElementById('visualizerBg');
let canvasCtx = canvas ? canvas.getContext('2d') : null;
const auraBg = document.getElementById('auraBg');

function isLiveBackdropActive() {
    return document.body.classList.contains('wallpaper-on');
}

function updateAuraBackground(artUrl) {
    if (!auraBg) return;
    if (artUrl) {
        auraBg.style.backgroundImage = `url("${String(artUrl).replace(/"/g, '%22')}")`;
        auraBg.classList.add('has-art');
    } else {
        auraBg.classList.remove('has-art');
    }
}

function stopVisualizerLoop() {
    if (visualizerRafId !== null) {
        cancelAnimationFrame(visualizerRafId);
        visualizerRafId = null;
    }
    if (canvasCtx && canvas) {
        canvasCtx.clearRect(0, 0, canvas.width, canvas.height);
    }
}

function syncVisualizerLoop() {
    if (!canvas || !canvasCtx) return;
    if (isLiveBackdropActive() && isMotionOn()) {
        if (!visualizerResizeBound) {
            visualizerResizeBound = true;
            window.addEventListener('resize', resizeCanvas);
        }
        resizeCanvas();
        if (visualizerRafId === null) {
            drawVisualizer();
        }
    } else {
        stopVisualizerLoop();
    }
}

function initVisualizer() {
    try {
        if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
            const sharedCtx = window.CG && window.CG.audio && typeof window.CG.audio.getContext === 'function'
                ? window.CG.audio.getContext()
                : null;
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            audioCtx = sharedCtx || new AudioContext();
            analyser = audioCtx.createAnalyser();
            analyser.fftSize = 256;

            audioSource = audioCtx.createMediaElementSource(audio);
            audioSource.connect(analyser);
            analyser.connect(audioCtx.destination);
        }
        syncVisualizerLoop();
        if (audioCtx && audioCtx.state === 'suspended') {
            audioCtx.resume().catch(() => {});
        }
    } catch (e) {
        /* WebAudio visualizer optional — never block audio playback */
    }
}

function resizeCanvas() {
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}

function drawVisualizer() {
    if (!canvasCtx || !canvas || !isLiveBackdropActive() || !isMotionOn()) {
        visualizerRafId = null;
        if (canvasCtx && canvas) canvasCtx.clearRect(0, 0, canvas.width, canvas.height);
        return;
    }
    visualizerRafId = requestAnimationFrame(drawVisualizer);

    const w = canvas.width;
    const h = canvas.height;
    canvasCtx.clearRect(0, 0, w, h);

    const isPlaying = audio && !audio.paused && !audio.ended;
    let timeData = null;
    let targetEnergy = 0;

    if (analyser && isPlaying) {
        const freqData = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(freqData);
        let bassSum = 0;
        const bins = Math.min(14, freqData.length);
        for (let i = 0; i < bins; i++) bassSum += freqData[i];
        targetEnergy = (bassSum / (bins * 255));

        timeData = new Uint8Array(analyser.fftSize);
        analyser.getByteTimeDomainData(timeData);
    }

    ribbonEnergy += (targetEnergy - ribbonEnergy) * 0.1;
    ribbonPhase += isPlaying ? 0.022 + ribbonEnergy * 0.026 : 0.008;

    const accentHex = (window.CG && window.CG.getTheme().accent) || '#00d9ee';
    const [r, g, b] = hexToRgbTuple(accentHex);

    const ribbons = [
        { yRatio: 0.62, amp: 24, freq: 0.0042, speed: 1.0, strokeAlpha: 0.24, fillAlpha: 0.055, width: 1.6, phaseOffset: 0 },
        { yRatio: 0.68, amp: 18, freq: 0.0056, speed: -0.78, strokeAlpha: 0.18, fillAlpha: 0.04, width: 1.3, phaseOffset: 2.1 },
        { yRatio: 0.74, amp: 14, freq: 0.0034, speed: 0.62, strokeAlpha: 0.14, fillAlpha: 0.032, width: 1.1, phaseOffset: 4.3 }
    ];

    const step = Math.max(8, Math.floor(w / 96));

    ribbons.forEach((rb, idx) => {
        const baseY = h * rb.yRatio;
        const dynAmp = rb.amp + ribbonEnergy * (idx === 0 ? 54 : idx === 1 ? 38 : 26);

        canvasCtx.beginPath();
        for (let x = 0; x <= w + step; x += step) {
            const normX = x / w;
            const envelope = Math.sin(normX * Math.PI);
            let wave = Math.sin(x * rb.freq + ribbonPhase * rb.speed + rb.phaseOffset) * dynAmp * (0.42 + envelope * 0.72);
            wave += Math.cos(x * rb.freq * 1.9 - ribbonPhase * rb.speed * 0.65) * (dynAmp * 0.28);

            if (timeData) {
                const sampleIdx = Math.min(timeData.length - 1, Math.floor(normX * timeData.length));
                const audioSample = (timeData[sampleIdx] - 128) / 128;
                wave += audioSample * (42 + ribbonEnergy * 34) * envelope;
            }

            const y = baseY + wave;
            if (x === 0) canvasCtx.moveTo(x, y);
            else canvasCtx.lineTo(x, y);
        }

        const activeBoost = isPlaying ? 0.1 + ribbonEnergy * 0.16 : 0;
        canvasCtx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${Math.min(0.6, rb.strokeAlpha + activeBoost)})`;
        canvasCtx.lineWidth = rb.width;
        canvasCtx.stroke();

        canvasCtx.lineTo(w + step, h);
        canvasCtx.lineTo(0, h);
        canvasCtx.closePath();
        const grad = canvasCtx.createLinearGradient(0, baseY - dynAmp, 0, h);
        grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${Math.min(0.2, rb.fillAlpha + activeBoost * 0.35)})`);
        grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
        canvasCtx.fillStyle = grad;
        canvasCtx.fill();
    });
}

if (typeof MutationObserver === 'function' && document.body) {
    const backdropObserver = new MutationObserver(() => syncVisualizerLoop());
    backdropObserver.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-anim'] });
}
syncVisualizerLoop();

// --- CORS & Scheme-Redirect Safe Fetcher ---
async function safeiTunesQuery(params) {
    const proxyUrl = `/api/itunes-search?${params}`;
    try {
        const res = await fetch(proxyUrl);
        if (res.ok) return await res.json();
    } catch (err) {}
    return await safeItunesJsonpQuery(params);
}

function safeItunesJsonpQuery(params) {
    return new Promise((resolve) => {
        const directUrl = `${ITUNES_BASE}?${params}`;
        const callbackName = `songlessJSONP_${Math.random().toString(36).slice(2)}`;
        const url = `${directUrl}&callback=${callbackName}&urlDesc=`;
        const script = document.createElement('script');
        let timeoutId;

        function cleanup() {
            if (timeoutId) clearTimeout(timeoutId);
            delete window[callbackName];
            if (script.parentNode) script.parentNode.removeChild(script);
        }

        window[callbackName] = (data) => {
            cleanup(); resolve(data);
        };

        script.onerror = () => {
            cleanup(); suggestionDisabled = true; hideSuggestions(); resolve(null);
        };

        timeoutId = setTimeout(() => {
            cleanup(); suggestionDisabled = true; hideSuggestions(); resolve(null);
        }, 10000);

        script.src = url;
        script.type = 'text/javascript';
        script.async = true;
        script.crossOrigin = 'anonymous';
        script.referrerPolicy = 'no-referrer';
        document.body.appendChild(script);
    });
}

async function fetchLyrics(artist, title) {
    const q = `/api/lyrics?artist=${encodeURIComponent(artist)}&title=${encodeURIComponent(title)}`;
    try {
        const res = await fetch(q);
        if (!res.ok) return { found: false };
        return await res.json();
    } catch (err) { return { found: false }; }
}

function setMessage(text, type = 'info') {
    if (messageBox) {
        messageBox.textContent = text;
        messageBox.className = `message-box ${type}`;
    }
}

function normalizeForCompare(s) {
    return (s || '').toString().toUpperCase().replace(/[^A-Z0-9 ]+/g, '').replace(/\s+/g, ' ').trim();
}

function stripFeaturedTag(s) {
    return String(s || '').replace(/\s*\((feat\.?|ft\.?|with)[^)]*\)/gi, '').replace(/\s*-\s*(remaster|radio edit|single version).*$/i, '').trim();
}

function maskTitle(s) {
    if (!s) return '';
    return s.replace(/[A-Za-z0-9]/g, '•');
}

function buildLyricLines() {
    if (!lyrics || !lyrics.found) { lyricLines = []; return; }
    let lines;
    if (lyrics.syncedLyrics) {
        lines = String(lyrics.syncedLyrics).split(/\n+/).map(l => l.replace(/^\s*\[[0-9:. \]]+\]\s*/, '').trim());
    } else if (lyrics.plainLyrics) {
        lines = String(lyrics.plainLyrics).split(/\n+/).map(l => l.trim());
    } else {
        lyricLines = []; return;
    }
    lyricLines = lines.filter(l => {
        if (!l || /^[\[\(].*[\]\)]$/.test(l) || /^[≈~•\-\*]+$/.test(l)) return false;
        if (l.replace(/[^A-Za-z0-9]/g, '').length < 2 || l.length > 90) return false;
        return true;
    });
}

function titleMaskWords() {
    const out = new Set();
    if (!dailyTrack || !dailyTrack.trackName) return out;
    String(dailyTrack.trackName).split(/[^A-Za-z0-9]+/).forEach(w => {
        const up = (w || '').toUpperCase();
        if (up.length >= 2 && !STOP_WORDS.has(up)) out.add(up);
    });
    return out;
}

function maskLyricLine(line) {
    if (!line) return '';
    if (gameOver) return line;
    const maskWords = titleMaskWords();
    if (maskWords.size === 0) return line;
    return line.replace(/[A-Za-z0-9']+/g, (tok) => {
        const key = tok.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
        if (key.length >= 2 && maskWords.has(key)) return tok.replace(/[A-Za-z0-9]/g, '•');
        return tok;
    });
}

function revealedLyricCount() {
    if (gameOver) return lyricLines.length;
    return Math.min(lyricLines.length, 1 + Math.min(attempts, MAX_ATTEMPTS - 1));
}

function updateLyricClue() {
    if (!lyricClue) return;
    const hasLyrics = !!(lyrics && lyrics.found && lyricLines.length > 0);
    if (!hasLyrics) {
        lyricClue.textContent = '';
        lyricClue.className = 'lyric-clue';
        if (lyricSrc) lyricSrc.textContent = '';
        syncLyricVisibility(false);
        return;
    }
    const count = revealedLyricCount();
    const shown = lyricLines.slice(0, count);
    const maskedShown = shown.map(maskLyricLine);
    const masked = maskedShown.join('  /  ');
    lyricClue.textContent = `"${masked}"`;
    lyricClue.className = 'lyric-clue' + (maskedShown.some((m, i) => m !== shown[i]) ? ' masked' : '');
    if (lyricSrc) lyricSrc.textContent = `${lyrics.source === 'lyrclib' ? 'LRCLIB' : 'lyrics.ovh'} · ${shown.length}/${lyricLines.length} lines`;
    syncLyricVisibility(true);
}

function revealSeconds() {
    return Math.min(MAX_PREVIEW_SECONDS, PREVIEW_RAMP[Math.min(attempts, MAX_ATTEMPTS - 1)]);
}

function updatePlayButtonState(isPlaying) {
    const disc = document.getElementById('vinylDisc');
    const deck = document.getElementById('vinylDeck');
    const stage = document.getElementById('vinylStage');
    const studioBg = document.getElementById('studioBg');
    if (disc) disc.classList.toggle('is-playing', isPlaying);
    if (deck) deck.classList.toggle('is-playing', isPlaying);
    if (stage) stage.classList.toggle('is-playing', isPlaying);
    if (studioBg) studioBg.classList.toggle('is-playing', isPlaying);
    if (!playBtn) return;
    playBtn.classList.toggle('pulse-anim', isPlaying);
    playBtn.innerHTML = isPlaying
        ? '<i class="fa-solid fa-pause"></i> Pause'
        : '<i class="fa-solid fa-play"></i> Play';
}

function togglePlayPause() {
    if (!dailyTrack || !dailyTrack.previewUrl) return;
    if (!audio.paused && !audio.ended) {
        if (previewStopTimer) clearTimeout(previewStopTimer);
        audio.pause();
        updatePlayButtonState(false);
        return;
    }
    playSnippet(revealSeconds(), false);
}

function playSnippet(seconds, preservePosition = false) {
    if (!dailyTrack || !dailyTrack.previewUrl) return;
    initVisualizer();
    try {
        if (previewStopTimer) clearTimeout(previewStopTimer);
        if (!preservePosition) {
            audio.pause();
            audio.src = dailyTrack.previewUrl;
            audio.currentTime = 0;
        }
        syncSonglessAudio();
        updatePlayButtonState(true);
        audio.play().catch(() => updatePlayButtonState(false));
        const stopAfter = Math.min(seconds, MAX_PREVIEW_SECONDS);
        const remaining = Math.max(0, stopAfter - (Number.isFinite(audio.currentTime) ? audio.currentTime : 0));
        previewStopTimer = setTimeout(() => {
            try {
                audio.pause();
                updatePlayButtonState(false);
            } catch (e) {}
        }, remaining * 1000 + 250);
    } catch (e) {}
}

function playFullPreview() { playSongRemainder(); }

function playSongRemainder() {
    if (!dailyTrack || !dailyTrack.previewUrl) return;
    initVisualizer();
    try {
        if (previewStopTimer) clearTimeout(previewStopTimer);
        const currentPosition = Number.isFinite(audio.currentTime) && audio.src && audio.currentTime > 0 ? audio.currentTime : revealSeconds();
        audio.pause();
        if (!audio.src || !audio.src.includes(dailyTrack.previewUrl)) audio.src = dailyTrack.previewUrl;
        audio.currentTime = Math.max(0, currentPosition);
        syncSonglessAudio();
        audio.play().catch(() => {});
        updatePlayButtonState(true);
        audio.onended = () => updatePlayButtonState(false);
    } catch (e) {}
}

function showResultPanel(won, matchedBy = '') {
    if (!dailyTrack || !messageBox) return;
    const oldModal = document.querySelector('#resultModal');
    if (oldModal) oldModal.remove();
    const panel = document.createElement('section');
    panel.id = 'resultPanel';
    panel.className = 'result-panel';
    const art = document.createElement('img');
    art.className = 'result-art'; art.src = dailyTrack.artwork || '';
    const details = document.createElement('div');
    const kicker = document.createElement('div'); kicker.className = 'result-kicker'; kicker.textContent = won ? `Solved${matchedBy ? ` by ${matchedBy}` : ''}` : 'Song revealed';
    const title = document.createElement('div'); title.className = 'result-title'; title.textContent = dailyTrack.trackName;
    const artist = document.createElement('div'); artist.className = 'result-artist'; artist.textContent = dailyTrack.artistName;
    const stats = document.createElement('div'); stats.className = 'result-stats';
    stats.innerHTML = `<span class="result-stat">Attempts <strong>${attempts}/${MAX_ATTEMPTS}</strong></span><span class="result-stat">Lyrics <strong>${lyricLines.length} lines</strong></span>`;
    details.append(kicker, title, artist, stats);
    const play = document.createElement('button'); play.type = 'button'; play.className = 'result-play'; play.innerHTML = '<i class="fa-solid fa-play"></i> Play rest';
    play.addEventListener('click', () => { playSongRemainder(); play.innerHTML = '<i class="fa-solid fa-volume-high"></i> Playing'; });
    const close = document.createElement('button');
    close.type = 'button'; close.className = 'result-close'; close.innerHTML = '<i class="fa-solid fa-xmark"></i>';
    panel.append(art, details, play, close);
    const modal = document.createElement('div');
    modal.id = 'resultModal'; modal.className = 'result-modal-overlay';
    modal.addEventListener('click', event => { if (event.target === modal) modal.remove(); });
    close.addEventListener('click', () => modal.remove());
    modal.appendChild(panel);
    document.body.appendChild(modal);
}

function setTrackLoading(isLoading, label = 'Spinning up…') {
    const stage = document.getElementById('vinylStage');
    if (stage) stage.classList.toggle('is-loading', isLoading);
    if (isLoading) {
        if (playBtn) playBtn.disabled = true;
        const kicker = stage && stage.querySelector('.track-kicker');
        if (kicker) kicker.textContent = 'Cueing Track';
        const answerEl = document.getElementById('answerTitle');
        if (answerEl) answerEl.textContent = label;
    } else if (playBtn && dailyTrack) {
        playBtn.disabled = false;
    }
}

function setResultModalLoading(isLoading) {
    const modal = document.querySelector('#resultModal');
    if (modal) modal.classList.toggle('loading', isLoading);
}

function renderEndlessHistory() {
    const panel = document.getElementById('historyPanel');
    const list = document.getElementById('historyList');
    const count = document.getElementById('historyCount');
    if (!panel || !list) return;
    panel.classList.toggle('visible', gameMode === 'endless' && endlessHistory.length > 0);
    if (count) count.textContent = `${endlessHistory.length} played`;
    list.innerHTML = '';
    endlessHistory.forEach(entry => {
        const row = document.createElement('div');
        row.className = 'history-entry';
        const art = document.createElement('img'); art.src = entry.artwork || '';
        const info = document.createElement('div');
        const song = document.createElement('div'); song.className = 'history-song'; song.textContent = entry.trackName;
        const artist = document.createElement('div'); artist.className = 'history-artist'; artist.textContent = entry.artistName;
        info.append(song, artist);
        const result = document.createElement('div'); result.className = `history-result${entry.won ? '' : ' missed'}`;
        result.textContent = entry.won ? `+${entry.points} pts` : 'Missed';
        row.append(art, info, result);
        list.appendChild(row);
    });
}

function recordEndlessHistory(won, points = 0) {
    if (!dailyTrack || gameMode !== 'endless') return;
    endlessHistory.unshift({ trackName: dailyTrack.trackName, artistName: dailyTrack.artistName, artwork: dailyTrack.artwork, won, points });
    if (endlessHistory.length > 12) endlessHistory.length = 12;
    renderEndlessHistory();
}

function updateAttemptDisplay() {
    if (attemptDisplay) attemptDisplay.textContent = `${attempts}/${MAX_ATTEMPTS}`;
    updateSongProgress();
}

function getArtworkBlurPx() {
    if (gameOver) return 0;
    return Math.max(0, ARTWORK_BLUR_START_PX - attempts * ARTWORK_BLUR_STEP_PX);
}

function updateArtworkBlur() {
    const art = document.getElementById('albumArt');
    if (!art) return;
    const blurPx = getArtworkBlurPx();
    art.style.filter = `blur(${blurPx}px)`;
    art.style.transform = blurPx > 0 ? 'scale(1.1)' : 'scale(1)';
}

function buildProgressTicks() {
    if (!progressTicks) return;
    progressTicks.innerHTML = '';
    const secs = revealSeconds();
    for (let i = 0; i < MAX_ATTEMPTS; i++) {
        const t = document.createElement('div');
        t.className = 'tick' + (PREVIEW_RAMP[i] <= secs ? ' active' : '');
        t.style.left = ((PREVIEW_RAMP[i] / MAX_PREVIEW_SECONDS) * 100) + '%';
        t.dataset.sec = `${PREVIEW_RAMP[i]}s`;
        progressTicks.appendChild(t);
    }
}

function updateSongProgress() {
    if (!progressFill) return;
    const playing = audio && !audio.paused && !audio.ended && isFinite(audio.currentTime);
    const posSecs = playing ? Math.max(0, audio.currentTime) : revealSeconds();
    const pct = playing
        ? Math.min(100, (posSecs / MAX_PREVIEW_SECONDS) * 100)
        : Math.min(100, Math.round((posSecs / MAX_PREVIEW_SECONDS) * 100));
    progressFill.style.width = pct + '%';
    if (progressCount) {
        progressCount.textContent = playing
            ? `${Math.floor(audio.currentTime)}s / ${Math.min(revealSeconds(), MAX_PREVIEW_SECONDS)}s`
            : `${revealSeconds()}s / ${MAX_PREVIEW_SECONDS}s`;
    }
    if (progressTicks) {
        const ticks = progressTicks.querySelectorAll('.tick');
        const unlockSecs = revealSeconds();
        ticks.forEach(t => {
            const pos = parseFloat(t.style.left) || 0;
            const isActive = (pos / 100) * MAX_PREVIEW_SECONDS <= unlockSecs;
            t.classList.toggle('active', isActive);
        });
    }
    if (audio.paused || audio.ended) {
        updatePlayButtonState(false);
    }
}

function handleSkip() {
    if (gameOver || !skipBtn || skipBtn.disabled) return;
    if (mpState.active && (mpState.roundResolved || !dailyTrack)) return;
    playSfx('click');
    guesses.push({ text: 'Skipped', status: 'skip' });
    updateBoardList();
    attempts++;
    updateAttemptDisplay();
    updateAutofillState();
    updateLyricClue();
    updateHint();
    updateArtworkBlur();

    if (mpState.active && mpState.mode === 'coop') {
        const localName = (mpState.players[mpState.localId] && mpState.players[mpState.localId].name) || 'Teammate';
        mpSend('coop_skip', {
            roundIndex: mpState.roundIndex,
            attempts,
            by: localName,
            text: 'Skipped',
            status: 'skip'
        });
    }

    if (attempts >= MAX_ATTEMPTS) {
        playSfx('fail');
        if (mpState.active) {
            mpHandleRoundMissed();
            return;
        }
        if (gameMode === 'endless') {
            gameOver = true;
            setMessage(`It was: ${dailyTrack.trackName} — ${dailyTrack.artistName}. Next round!`, 'error');
            playFullPreview();
            updateLyricClue();
            showResultPanel(false);
            recordEndlessHistory(false);
            setTimeout(() => nextEndlessRound(), 400);
        } else {
            setMessage(`Out of attempts. It was: ${dailyTrack.trackName} — ${dailyTrack.artistName}`, 'error');
            endGame(false);
        }
        return;
    }

    const secs = revealSeconds();
    if (cluePreview) cluePreview.textContent = `Preview: ${secs}s / ${MAX_PREVIEW_SECONDS}s`;
    playSnippet(secs, true);
    setMessage(`Skipped a guess — ${MAX_ATTEMPTS - attempts} attempts left.`, 'info');
    if (!mpState.active && gameMode === 'daily') saveState(false);
    guessInput.value = '';
    selectedSuggestion = null;
    hideSuggestions();
}

function saveState(passed) {
    if (isMpActive()) return;
    const state = { date: TODAY, genre: currentGenreKey, attempts, guesses, gameOver, passed, dailyTrack, lyrics, lyricLines };
    try { localStorage.setItem(stateKey(), JSON.stringify(state)); } catch (e) {}
}

function restoreState() {
    let raw;
    try { raw = localStorage.getItem(stateKey()); } catch (e) { return false; }
    if (!raw) return false;
    try {
        const s = JSON.parse(raw);
        if (s.date !== TODAY) return false;
        attempts = s.attempts || 0;
        guesses = s.guesses || [];
        gameOver = s.gameOver || false;
        dailyTrack = s.dailyTrack || null;
        lyrics = s.lyrics || null;
        lyricLines = s.lyricLines || [];
        if (s.guesses && boardContainer) updateBoardList();
        updateAttemptDisplay();
        updateHint();
        updateLyricClue();
        return true;
    } catch (e) { return false; }
}

function albumRevealsSongName(collectionName) {
    const track = normalizeForCompare(dailyTrack && dailyTrack.trackName);
    const album = normalizeForCompare(collectionName);
    if (!track || !album) return true;
    return album === track || album.includes(track) || track.includes(album);
}

function updateHint() {
    if (!hintDisplay) return;
    if (!dailyTrack) { hintDisplay.textContent = '—'; return; }
    if (attempts >= 3 && dailyTrack.artistName) {
        hintDisplay.textContent = `Artist starts with '${dailyTrack.artistName.charAt(0)}'`;
    } else if (dailyTrack.collectionName && !albumRevealsSongName(dailyTrack.collectionName)) {
        hintDisplay.textContent = dailyTrack.collectionName;
    } else {
        hintDisplay.textContent = 'Popular track';
    }
}

function updateBoardList() {
    if (!boardContainer) return;
    boardContainer.innerHTML = '';
    guesses.forEach(entry => {
        const item = typeof entry === 'string' ? { text: entry, status: 'wrong' } : entry;
        const div = document.createElement('div');
        let statusClass = 'wrong-match';
        let tagLabel = 'MISS';
        if (item.status === 'correct') { statusClass = 'correct-match'; tagLabel = 'MATCH'; }
        else if (item.status === 'artist') { statusClass = 'artist-match'; tagLabel = 'ARTIST MATCH'; }
        else if (item.status === 'skip') { statusClass = ''; tagLabel = 'SKIP'; }

        div.className = `guess-row-item guess-row-anim ${statusClass}`.trim();

        const txt = document.createElement('span');
        txt.textContent = item.text;
        const tag = document.createElement('span');
        tag.className = 'guess-tag';
        tag.textContent = tagLabel;

        div.appendChild(txt);
        div.appendChild(tag);
        boardContainer.appendChild(div);
    });
    boardContainer.scrollTop = boardContainer.scrollHeight;
}

function celebrateSuccess() {
    if (!isMotionOn()) return;
    const overlay = document.getElementById('celebrationOverlay');
    if (!overlay) return;
    overlay.innerHTML = '';
    overlay.classList.add('active');
    const accent = (window.CG && window.CG.getTheme().accent) || '#00d9ee';
    const colors = [accent, '#22c55e', '#34d399', '#38bdf8', '#fbbf24'];
    const count = 28;
    const width = window.innerWidth;
    for (let i = 0; i < count; i++) {
        const piece = document.createElement('div');
        piece.className = 'confetti-piece';
        piece.style.left = `${Math.random() * width}px`;
        piece.style.background = colors[Math.floor(Math.random() * colors.length)];
        piece.style.transform = `rotate(${Math.random() * 360}deg)`;
        piece.style.animationDuration = `${1.6 + Math.random() * 0.8}s`;
        piece.style.animationDelay = `${Math.random() * 0.2}s`;
        piece.style.width = `${6 + Math.random() * 6}px`;
        piece.style.height = `${12 + Math.random() * 12}px`;
        overlay.appendChild(piece);
    }
    setTimeout(() => {
        overlay.classList.remove('active');
        overlay.innerHTML = '';
    }, 2200);
}

function buildShareText() {
    if (!dailyTrack) return '';
    const cells = guesses.map(entry => {
        const status = typeof entry === 'string' ? 'wrong' : entry.status;
        if (status === 'correct') return '🟩';
        if (status === 'artist') return '🟨';
        if (status === 'skip') return '⬛';
        return '🟥';
    });
    while (cells.length < MAX_ATTEMPTS) cells.push('⬜');
    const grid = cells.slice(0, MAX_ATTEMPTS).join('');
    return `SONGdless ${TODAY} (${currentGenre().label})\n${grid}\n${dailyTrack.trackName} — ${dailyTrack.artistName}`;
}

function showShareRow() {
    const existing = document.querySelector('#shareRow');
    if (existing) existing.remove();
    const row = document.createElement('div');
    row.id = 'shareRow'; row.className = 'share-row';
    const btn = document.createElement('button');
    btn.className = 'share-btn';
    btn.innerHTML = '<i class="fa-solid fa-share-nodes"></i> Copy Share Link';
    btn.addEventListener('click', () => {
        const text = window.location.href.split(/[?#]/)[0];
        playSfx('click');
        try {
            navigator.clipboard.writeText(text).then(() => {
                btn.textContent = '✓ Copied!';
                setTimeout(() => { btn.innerHTML = '<i class="fa-solid fa-share-nodes"></i> Share'; }, 1500);
            }, () => fallbackCopy(text, btn));
        } catch (e) { fallbackCopy(text, btn); }
    });
    row.appendChild(btn);
    messageBox.parentNode.insertBefore(row, messageBox.nextSibling);
}

function fallbackCopy(text, btn) {
    try {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta); ta.select(); document.execCommand('copy');
        document.body.removeChild(ta);
        btn.textContent = '✓ Copied!';
        setTimeout(() => { btn.innerHTML = '<i class="fa-solid fa-share-nodes"></i> Share'; }, 1500);
    } catch (e) {}
}

async function fetchDailyTrack(opts = {}) {
    const isCurrentLoad = () => opts.loadToken === undefined || opts.loadToken === modeLoadToken;
    const terms = currentGenre().terms;
    if (!opts.fresh) {
        let stored;
        try { stored = localStorage.getItem(trackKey()); } catch (e) {}
        if (!stored) { try { stored = localStorage.getItem(dailyPlaceholderKey()); } catch (e) {} }
        if (stored) {
            try {
                if (!isCurrentLoad()) return false;
                const data = JSON.parse(stored);
                dailyTrack = data.track || null;
                lyrics = data.lyrics || { found: false };
                buildLyricLines();
                return !!dailyTrack;
            } catch (e) {}
        }
    }

    let ordered = terms.slice();
    if (opts.fresh && endlessUsedTerms.length) {
        const fresh = terms.filter(t => !endlessUsedTerms.includes(t));
        if (fresh.length) ordered = fresh;
    }

    const termIndex = opts.fresh ? Math.floor(Math.random() * ordered.length) : SEED % ordered.length;
    const termQueries = [];
    for (let pass = 0; pass < ordered.length; pass++) {
        const term = ordered[(termIndex + pass) % ordered.length];
        const params = `term=${encodeURIComponent(term)}&media=music&entity=song&limit=25&country=US`;
        termQueries.push(safeiTunesQuery(params));
    }
    const resultsArrays = await Promise.all(termQueries);
    if (!isCurrentLoad()) return false;

    const candidates = [];
    let fallback = null;
    for (let pass = 0; pass < ordered.length; pass++) {
        const data = resultsArrays[pass];
        const results = (data && data.results) || [];
        if (!results.length) continue;
        const start = opts.fresh ? Math.floor(Math.random() * results.length) : SEED % results.length;
        for (let offset = 0; offset < results.length; offset++) {
            const item = results[(start + offset) % results.length];
            if (!item || !item.previewUrl) continue;
            if (!fallback) fallback = buildTrack(item);
            candidates.push(item);
        }
    }

    let lyricChecks = 0;
    const batchSize = 4;
    for (let i = 0; i < candidates.length && lyricChecks < MAX_LYRIC_CHECKS; i += batchSize) {
        const batch = candidates.slice(i, i + batchSize);
        const take = Math.min(batch.length, MAX_LYRIC_CHECKS - lyricChecks);
        const slice = batch.slice(0, take);
        lyricChecks += slice.length;

        const lyrResults = await Promise.all(slice.map(item => fetchLyrics(item.artistName, item.trackName)));
        for (let j = 0; j < slice.length; j++) {
            const lyr = lyrResults[j];
            if (lyr && lyr.found) {
                if (!isCurrentLoad()) return false;
                dailyTrack = buildTrack(slice[j]);
                lyrics = lyr;
                buildLyricLines();
                if (lyricLines.length >= 3) {
                    if (!opts.fresh) cacheDaily();
                    if (opts.fresh) recordEndlessTerm(dailyTrack.collectionName);
                    return true;
                }
            }
        }
    }

    if (fallback) {
        if (!isCurrentLoad()) return false;
        dailyTrack = fallback;
        lyrics = { found: false, plainLyrics: null, syncedLyrics: null, source: 'none' };
        lyricLines = [];
        if (!opts.fresh) cacheDaily();
        if (opts.fresh) recordEndlessTerm(dailyTrack.collectionName);
        return true;
    }

    dailyTrack = null;
    return false;
}

function recordEndlessTerm(collectionName) {
    const mark = (collectionName || '').trim();
    if (mark && endlessUsedTerms.length < 40) endlessUsedTerms.push(mark);
}

function buildTrack(item) {
    return {
        trackName: item.trackName,
        artistName: item.artistName,
        previewUrl: item.previewUrl,
        artwork: (item.artworkUrl100 || item.artworkUrl60 || '').replace(/\/(\d+)x\1/, '/300x300'),
        collectionName: item.collectionName || ''
    };
}

function cacheDaily() {
    if (isMpActive()) return;
    try { localStorage.setItem(trackKey(), JSON.stringify({ track: dailyTrack, lyrics })); } catch (e) {}
}

function saveDailyPlaceholder() {
    if (isMpActive()) return;
    if (!dailyTrack || gameMode !== 'daily') return;
    try { localStorage.setItem(dailyPlaceholderKey(), JSON.stringify({ track: dailyTrack, lyrics })); } catch (e) {}
}

function updateAutofillState() {
    if (!guessInput) return;
    if (attempts === 0) {
        guessInput.setAttribute('name', `songless_${Math.random().toString(36).slice(2, 7)}`);
        guessInput.setAttribute('autocomplete', 'none');
    } else {
        guessInput.setAttribute('name', 'songlessGuess');
        guessInput.setAttribute('autocomplete', 'on');
    }
}

function suggestionsAllowed() { return attempts > 0 && !suggestionDisabled; }

function hideSuggestions() {
    if (!suggestionBox) return;
    suggestionBox.style.display = 'none';
    suggestionBox.innerHTML = '';
}

function renderSuggestions(items) {
    if (!suggestionBox || !suggestionsAllowed()) return;
    suggestionBox.innerHTML = '';
    if (!items || items.length === 0) { hideSuggestions(); return; }

    items.forEach(it => {
        const row = document.createElement('div');
        row.className = 'suggestion-row';
        row.dataset.trackName = it.trackName;
        row.dataset.artistName = it.artistName;
        const strong = document.createElement('strong');
        strong.textContent = it.trackName;
        const span = document.createElement('span');
        span.textContent = it.artistName;
        row.appendChild(strong);
        row.appendChild(span);
        row.addEventListener('mousedown', (ev) => ev.preventDefault());
        row.addEventListener('click', () => {
            selectedSuggestion = { trackName: it.trackName, artistName: it.artistName };
            if (guessInput) guessInput.value = `${it.trackName} — ${it.artistName}`;
            hideSuggestions();
            if (guessInput) guessInput.focus();
        });
        suggestionBox.appendChild(row);
    });

    suggestionBox.style.display = 'block';
}

async function fetchSuggestions(term) {
    if (!term || term.length < 2 || suggestionDisabled) return [];
    if (suggestionCache[term]) return suggestionCache[term];

    const params = `term=${encodeURIComponent(term)}&media=music&entity=song&limit=6&country=US`;
    let data = null;
    try { data = await safeiTunesQuery(params); } catch (e) { suggestionDisabled = true; return []; }
    if (!data || !data.results) return [];
    const items = data.results.filter(r => r.previewUrl).map(r => ({ trackName: r.trackName, artistName: r.artistName }));
    suggestionCache[term] = items;
    return items;
}

function scheduleSuggestions(term) {
    if (!suggestionsAllowed()) return;
    if (suggestionTimer) clearTimeout(suggestionTimer);
    suggestionTimer = setTimeout(async () => {
        const items = await fetchSuggestions(term);
        renderSuggestions(items);
    }, 200);
}

function checkCorrectGuess(guess) {
    if (!dailyTrack) return false;
    const rawParts = String(guess || '').split('—').map(s => s.trim());
    const guessTitle = normalizeForCompare(stripFeaturedTag(rawParts[0] || guess));
    const guessArtist = normalizeForCompare(rawParts[1] || '');
    const fullGuess = normalizeForCompare(guess);

    const nTitle = normalizeForCompare(stripFeaturedTag(dailyTrack.trackName));
    const nArtist = normalizeForCompare(dailyTrack.artistName);

    if (
        guessTitle === nTitle ||
        fullGuess === nTitle ||
        (nTitle.length >= 4 && guessTitle.length >= 4 && (guessTitle.includes(nTitle) || nTitle.includes(guessTitle)))
    ) {
        return 'title';
    }

    if (
        (guessArtist && (guessArtist === nArtist || nArtist.includes(guessArtist) || guessArtist.includes(nArtist))) ||
        (fullGuess.length >= 3 && (fullGuess === nArtist || nArtist.includes(fullGuess) || fullGuess.includes(nArtist)))
    ) {
        return 'artist';
    }

    return false;
}

function endGame(won) {
    gameOver = true;
    updateLyricClue();
    updateArtworkBlur();
    const answerEl = document.getElementById('answerTitle');
    if (answerEl && dailyTrack) {
        answerEl.textContent = `${dailyTrack.trackName} — ${dailyTrack.artistName}`;
    }
    playFullPreview();
    showResultPanel(won, won ? 'song' : '');
    if (guessInput) guessInput.disabled = true;
    if (guessBtn) guessBtn.disabled = true;
    if (skipBtn) skipBtn.disabled = true;
    hideSuggestions();
    if (gameMode === 'daily') {
        recordDailyStats(won, guesses.length);
        saveState(won);
        showShareRow();
    }
}

function updateEndlessUI() {
    if (scoreBadge) scoreBadge.style.display = gameMode === 'endless' ? 'inline-flex' : 'none';
    if (countdownBadge) countdownBadge.style.display = gameMode === 'daily' ? 'inline-flex' : 'none';
    if (scoreDisplay) scoreDisplay.textContent = String(endlessScore);
}

async function nextEndlessRound() {
    const loadToken = modeLoadToken;
    attempts = 0; guesses = []; gameOver = false; selectedSuggestion = null;
    lyrics = null; lyricLines = []; lyricsExpanded = false;
    syncLyricVisibility(false);
    setResultModalLoading(true);
    setTrackLoading(true, `Digging through ${currentGenre().label}…`);
    if (boardContainer) boardContainer.innerHTML = '';
    if (guessInput) { guessInput.value = ''; guessInput.disabled = false; }
    if (guessBtn) guessBtn.disabled = false;
    if (skipBtn) skipBtn.disabled = false;
    updateAutofillState();
    hideSuggestions();

    await fetchDailyTrack({ fresh: true, loadToken });
    if (gameMode !== 'endless' || loadToken !== modeLoadToken) return;
    if (!dailyTrack) {
        setResultModalLoading(false);
        setTrackLoading(false);
        setMessage('Could not load another track for endless mode — try switching genre.', 'error');
        if (guessInput) guessInput.disabled = true;
        if (guessBtn) guessBtn.disabled = true;
        if (skipBtn) skipBtn.disabled = true;
        return;
    }

    const resultModal = document.querySelector('#resultModal');
    if (resultModal) resultModal.remove();

    endlessRounds++;
    endlessRoundStartTime = Date.now();
    buildMelodyBox();
    buildProgressTicks();
    updateSongProgress();
    updateLyricClue();
    setTimeout(() => {
        if (cluePreview) cluePreview.textContent = `Preview: ${revealSeconds()}s / ${MAX_PREVIEW_SECONDS}s`;
        playSnippet(revealSeconds());
        setMessage(`Endless round ${endlessRounds} — name the song!`, 'info');
    }, 250);
}

function endlessRoundScore() {
    const elapsedSec = Math.min(ENDLESS_TIME_CAP_SEC, (Date.now() - endlessRoundStartTime) / 1000);
    const attemptPenalty = Math.max(0, attempts) * 10;
    const timePenalty = Math.floor(elapsedSec * ENDLESS_TIME_PENALTY);
    return Math.max(5, ENDLESS_BASE - attemptPenalty - timePenalty);
}

async function handleGuess() {
    if (gameOver || !guessInput) return;
    if (mpState.active && (mpState.roundResolved || !dailyTrack)) return;
    const raw = guessInput.value.trim();
    if (!raw) { setMessage('Please type a song title or artist.', 'warning'); return; }

    if (guesses.map(x => (typeof x === 'string' ? x : x.text).toUpperCase()).includes(raw.toUpperCase())) {
        setMessage('You already guessed that.', 'warning');
        guessInput.value = '';
        return;
    }

    const res = checkCorrectGuess(raw);
    if (res === 'title') {
        guesses.push({ text: raw, status: 'correct' });
        updateBoardList();
        playSfx('win');
        if (mpState.active) {
            mpHandleLocalSolved(raw);
            return;
        }
        if (gameMode === 'endless') {
            const pts = endlessRoundScore();
            gameOver = true;
            endlessScore += pts;
            updateEndlessUI();
            setMessage(`🎉 +${pts} pts — ${dailyTrack.trackName} — ${dailyTrack.artistName}`, 'success');
            celebrateSuccess();
            playFullPreview();
            updateLyricClue();
            showResultPanel(true, 'song');
            recordEndlessHistory(true, pts);
            setTimeout(() => nextEndlessRound(), 1600);
        } else {
            setMessage(`🎉 Correct! ${dailyTrack.trackName} — ${dailyTrack.artistName}`, 'success');
            celebrateSuccess();
            endGame(true);
        }
        return;
    }

    const isArtistMatch = res === 'artist';
    guesses.push({ text: raw, status: isArtistMatch ? 'artist' : 'wrong' });
    updateBoardList();

    attempts++;
    updateAttemptDisplay();
    updateAutofillState();
    updateLyricClue();
    updateHint();
    updateArtworkBlur();

    if (mpState.active && mpState.mode === 'coop') {
        const localName = (mpState.players[mpState.localId] && mpState.players[mpState.localId].name) || 'Teammate';
        mpSend('coop_skip', {
            roundIndex: mpState.roundIndex,
            attempts,
            by: localName,
            text: raw,
            status: isArtistMatch ? 'artist' : 'wrong'
        });
    }

    if (attempts >= MAX_ATTEMPTS) {
        playSfx('fail');
        if (mpState.active) {
            mpHandleRoundMissed();
            return;
        }
        if (gameMode === 'endless') {
            gameOver = true;
            setMessage(`It was: ${dailyTrack.trackName} — ${dailyTrack.artistName}. Next round!`, 'error');
            playFullPreview();
            updateLyricClue();
            showResultPanel(false);
            recordEndlessHistory(false);
            setTimeout(() => nextEndlessRound(), 1800);
        } else {
            setMessage(`❌ Out of attempts. It was: ${dailyTrack.trackName} — ${dailyTrack.artistName}`, 'error');
            endGame(false);
        }
        return;
    }

    const secs = revealSeconds();
    if (cluePreview) cluePreview.textContent = `Preview: ${secs}s / ${MAX_PREVIEW_SECONDS}s`;
    playSnippet(secs);
    if (isArtistMatch) {
        playSfx('combo');
        setMessage(`🟨 Right artist (${dailyTrack.artistName})! Now guess the song — ${MAX_ATTEMPTS - attempts} left.`, 'warning');
    } else {
        playSfx('wrong');
        setMessage(`Not quite — ${MAX_ATTEMPTS - attempts} attempts left.`, 'info');
    }
    if (!mpState.active && gameMode === 'daily') saveState(false);
    guessInput.value = '';
    selectedSuggestion = null;
    hideSuggestions();
}

let volIconEl = null;
function updateVolumeIcon() {
    if (!volIconEl) return;
    const masterZero = window.CG && typeof window.CG.getVolume === 'function' && window.CG.getVolume() <= 0;
    if (isAudioMuted() || volume === 0 || masterZero) {
        volIconEl.className = 'fa-solid fa-volume-xmark';
    } else if (volume < 0.5) {
        volIconEl.className = 'fa-solid fa-volume-low';
    } else {
        volIconEl.className = 'fa-solid fa-volume-high';
    }
}

function buildMelodyBox() {
    const melodyBox = document.querySelector('.melody-box');
    if (!melodyBox) return;
    melodyBox.innerHTML = '';

    const deck = document.createElement('div');
    deck.id = 'vinylDeck';
    deck.className = 'vinyl-deck';

    const disc = document.createElement('div');
    disc.id = 'vinylDisc';
    disc.className = 'vinyl-disc';
    disc.title = 'Play or pause preview';

    const spinner = document.createElement('div');
    spinner.className = 'vinyl-spinner';

    const labelRing = document.createElement('div');
    labelRing.className = 'vinyl-label-ring';

    const art = document.createElement('img');
    art.id = 'albumArt';
    art.className = 'album-art';
    art.src = dailyTrack.artwork;
    art.alt = dailyTrack.trackName;
    labelRing.appendChild(art);
    spinner.appendChild(labelRing);

    const spindle = document.createElement('div');
    spindle.className = 'vinyl-spindle';
    const sheen = document.createElement('div');
    sheen.className = 'vinyl-sheen';
    disc.append(spinner, spindle, sheen);
    disc.addEventListener('click', togglePlayPause);

    const tonearm = document.createElement('div');
    tonearm.className = 'vinyl-tonearm';
    tonearm.setAttribute('aria-hidden', 'true');
    tonearm.innerHTML = '<div class="tonearm-pivot"></div><div class="tonearm-rod"></div><div class="tonearm-head"></div>';
    deck.append(disc, tonearm);

    const info = document.createElement('div');
    info.className = 'melody-info';
    const kicker = document.createElement('div');
    kicker.className = 'track-kicker';
    kicker.textContent = gameOver ? 'Now Playing' : 'Mystery Track';
    const titleRow = document.createElement('div');
    titleRow.className = 'loading-row';
    const eq = document.createElement('div');
    eq.className = 'loading-eq';
    eq.setAttribute('aria-hidden', 'true');
    eq.innerHTML = '<span></span><span></span><span></span><span></span><span></span>';
    const title = document.createElement('strong');
    title.id = 'answerTitle';
    title.textContent = gameOver ? `${dailyTrack.trackName} — ${dailyTrack.artistName}` : maskTitle(dailyTrack.trackName);
    titleRow.append(eq, title);
    const clue = document.createElement('div');
    clue.id = 'cluePreview'; clue.className = 'clue-text';
    clue.innerHTML = `<i class="fa-regular fa-lightbulb"></i> <strong>Preview: ${revealSeconds()}s / ${MAX_PREVIEW_SECONDS}s</strong>`;
    cluePreview = clue;
    info.append(kicker, titleRow, clue);

    const left = document.createElement('div');
    left.className = 'melody-left';
    left.append(deck, info);

    const right = document.createElement('div');
    right.className = 'melody-right';

    const play = document.createElement('button');
    play.type = 'button';
    play.id = 'playMelodyBtn';
    play.className = 'play-btn';
    play.innerHTML = '<i class="fa-solid fa-play"></i> Play';
    right.appendChild(play);

    const volControl = document.createElement('div');
    volControl.className = 'volume-control';
    const volIcon = document.createElement('i');
    volIconEl = volIcon;
    const volSlider = document.createElement('input');
    volSlider.type = 'range'; volSlider.className = 'volume-slider';
    volSlider.min = '0'; volSlider.max = '100';
    volSlider.value = String(Math.round(volume * 100));
    volSlider.setAttribute('aria-label', 'Music Volume');
    volControl.appendChild(volIcon); volControl.appendChild(volSlider);
    right.appendChild(volControl);
    updateVolumeIcon();

    volSlider.addEventListener('input', () => {
        volume = volSlider.value / 100;
        syncSonglessAudio();
        if (volume > 0 && isAudioMuted() && window.CG && typeof window.CG.setMuted === 'function') {
            window.CG.setMuted(false);
        }
        updateVolumeIcon();
    });

    melodyBox.appendChild(left); melodyBox.appendChild(right);
    playBtn = play;
    play.addEventListener('click', togglePlayPause);
    setTrackLoading(false);
    updateArtworkBlur();
    updateAuraBackground(dailyTrack && dailyTrack.artwork);
}

function updateGenreBar() {
    if (!genreBar) return;
    genreBar.innerHTML = '';
    GENRES.forEach(g => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'genre-chip' + (g.key === currentGenreKey ? ' active' : '');
        chip.dataset.genre = g.key;
        chip.innerHTML = `<i class="fa-solid ${g.icon}"></i><span>${g.label}</span>`;
        chip.setAttribute('aria-pressed', g.key === currentGenreKey ? 'true' : 'false');
        chip.addEventListener('click', () => {
            playSfx('click');
            loadGenre(g.key);
        });
        genreBar.appendChild(chip);
    });
}

function loadGenre(key) {
    if (mpState.active) return;
    if (key === currentGenreKey && dailyTrack && !document.querySelector('#shareRow')) {
        updateGenreBar(); return;
    }
    currentGenreKey = key;
    try { localStorage.setItem('songless_genre', key); } catch (e) {}

    try { audio.pause(); audio.removeAttribute('src'); } catch (e) {}
    const oldRow = document.querySelector('#shareRow');
    if (oldRow) oldRow.remove();

    attempts = 0; guesses = []; gameOver = false; selectedSuggestion = null;
    dailyTrack = null; lyrics = null; lyricLines = []; lyricsExpanded = false;
    syncLyricVisibility(false);
    suggestionCache = {}; suggestionDisabled = false;
    if (boardContainer) boardContainer.innerHTML = '';
    if (guessInput) { guessInput.value = ''; guessInput.disabled = false; }
    if (guessBtn) guessBtn.disabled = false;
    if (skipBtn) skipBtn.disabled = false;
    hideSuggestions();

    if (hintDisplay) hintDisplay.textContent = 'Loading...';
    if (lyricClue) lyricClue.textContent = 'Loading lyrics...';
    if (lyricSrc) lyricSrc.textContent = '';

    updateGenreBar();
    if (gameMode === 'endless') {
        setMessage('Loading...');
        nextEndlessRound();
    } else {
        setMessage('Loading today\'s song...');
        updateAttemptDisplay();
        loadGenreTrack();
    }
}

async function loadGenreTrack() {
    const loadToken = modeLoadToken;
    setTrackLoading(true, `Cueing ${currentGenre().label} track…`);
    await fetchDailyTrack({ loadToken });
    if (gameMode !== 'daily' || loadToken !== modeLoadToken) return;
    const restored = restoreState();
    if (!restored || !dailyTrack) {
        updateAutofillState();
    }
    if (!dailyTrack) {
        setTrackLoading(false);
        setMessage('No track available for this genre today — try another.', 'error');
        if (hintDisplay) hintDisplay.textContent = '—';
        if (guessInput) guessInput.disabled = true;
        if (guessBtn) guessBtn.disabled = true;
        if (skipBtn) skipBtn.disabled = true;
        if (playBtn) playBtn.disabled = true;
        return;
    }

    buildMelodyBox();
    buildProgressTicks();
    updateSongProgress();

    if (!restored) {
        updateLyricClue();
        setTimeout(() => {
            if (cluePreview) cluePreview.textContent = `Preview: ${revealSeconds()}s / ${MAX_PREVIEW_SECONDS}s`;
            playSnippet(revealSeconds());
            setMessage(`Guess the song title from the clip AND lyrics — ${MAX_ATTEMPTS} attempts.`, 'info');
        }, 300);
    } else if (gameOver) {
        if (guessInput) guessInput.disabled = true;
        if (guessBtn) guessBtn.disabled = true;
        if (skipBtn) skipBtn.disabled = true;
        showShareRow();
    }
}

function updateModeUI() {
    if (modeToggle) {
        modeToggle.querySelectorAll('.mode-btn').forEach(b => {
            b.classList.toggle('active', b.dataset.mode === gameMode);
        });
    }
    updateEndlessUI();
}

function setMode(mode) {
    if (mpState.active) return;
    if (mode === gameMode) return;
    playSfx('click');
    if (gameMode === 'daily') {
        saveDailyPlaceholder();
        if (!gameOver) saveState(false);
    }
    modeLoadToken++;
    gameMode = mode;
    const modeParams = new URLSearchParams(location.search);
    modeParams.set('mode', mode);
    history.replaceState(null, '', `${location.pathname}?${modeParams.toString()}`);
    updateModeUI();

    try { audio.pause(); audio.removeAttribute('src'); } catch (e) {}
    const oldRow = document.querySelector('#shareRow');
    if (oldRow) oldRow.remove();
    const oldResult = document.querySelector('#resultModal');
    if (oldResult) oldResult.remove();
    hideSuggestions();

    attempts = 0; guesses = []; gameOver = false; selectedSuggestion = null;
    dailyTrack = null; lyrics = null; lyricLines = []; lyricsExpanded = false;
    syncLyricVisibility(false);
    if (boardContainer) boardContainer.innerHTML = '';
    if (guessInput) { guessInput.value = ''; guessInput.disabled = false; }
    if (guessBtn) guessBtn.disabled = false;
    if (skipBtn) skipBtn.disabled = false;
    if (hintDisplay) hintDisplay.textContent = 'Loading...';
    if (lyricClue) lyricClue.textContent = 'Loading lyrics...';
    if (lyricSrc) lyricSrc.textContent = '';
    updateAttemptDisplay();

    if (gameMode === 'endless') {
        endlessScore = 0; endlessRounds = 0; endlessUsedTerms = [];
        endlessHistory = [];
        renderEndlessHistory();
        updateEndlessUI();
        setMessage('Loading endless round...');
        nextEndlessRound();
    } else {
        endlessScore = 0; endlessRounds = 0; endlessUsedTerms = [];
        endlessHistory = [];
        renderEndlessHistory();
        setMessage('Loading today\'s song...');
        loadGenreTrack();
    }
}

async function init() {
    let savedGenre = null;
    try { savedGenre = localStorage.getItem('songless_genre'); } catch (e) {}
    if (savedGenre && getGenreByKey(savedGenre)) currentGenreKey = savedGenre;

    let savedMode = null;
    try { savedMode = localStorage.getItem('songless_mode'); } catch (e) {}
    if (savedMode === 'daily' || savedMode === 'endless') gameMode = savedMode;
    const requestedMode = new URLSearchParams(location.search).get('mode');
    if (requestedMode === 'daily' || requestedMode === 'endless') gameMode = requestedMode;

    updateGenreBar();
    updateModeUI();
    setMessage('Loading today\'s song...');
    updateAttemptDisplay();

    if (modeToggle) {
        modeToggle.addEventListener('click', (e) => {
            if (mpState.active) return;
            const btn = e.target.closest('.mode-btn');
            if (!btn) return;
            const mode = btn.dataset.mode;
            if (mode === gameMode) return;
            try { localStorage.setItem('songless_mode', mode); } catch (err) {}
            setMode(mode);
        });
    }

    if (btnStats) {
        btnStats.addEventListener('click', () => {
            playSfx('click');
            renderStatsModal();
            statsModal.classList.add('active');
        });
    }
    if (btnCloseStats) btnCloseStats.addEventListener('click', () => statsModal.classList.remove('active'));
    if (statsModal) statsModal.addEventListener('click', e => { if (e.target === statsModal) statsModal.classList.remove('active'); });

    const helpModal = document.getElementById('help-modal');
    document.getElementById('help-btn')?.addEventListener('click', () => { playSfx('click'); helpModal.classList.add('active'); });
    document.getElementById('help-close')?.addEventListener('click', () => helpModal.classList.remove('active'));
    document.getElementById('help-ok')?.addEventListener('click', () => helpModal.classList.remove('active'));
    helpModal?.addEventListener('click', e => {
        if (e.target === helpModal) helpModal.classList.remove('active');
    });

    ['timeupdate', 'playing', 'durationchange', 'pause', 'ended', 'seeked'].forEach(ev =>
        audio.addEventListener(ev, updateSongProgress)
    );

    // Note: guessBtn is type="submit" inside #guessForm, so #guessForm's submit listener handles clicks
    if (skipBtn) skipBtn.addEventListener('click', handleSkip);
    if (guessInput) {
        guessInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault(); handleGuess();
            } else if (e.key === 'Tab' && suggestionBox && suggestionBox.style.display === 'block') {
                const first = suggestionBox.querySelector('.suggestion-row');
                if (first) {
                    e.preventDefault();
                    selectedSuggestion = {
                        trackName: first.dataset.trackName || '',
                        artistName: first.dataset.artistName || ''
                    };
                    guessInput.value = `${selectedSuggestion.trackName} — ${selectedSuggestion.artistName}`;
                    hideSuggestions();
                    guessInput.focus();
                }
            }
        });
        guessInput.addEventListener('input', (e) => {
            selectedSuggestion = null;
            const term = e.target.value.trim();
            if (!suggestionsAllowed() || term.length < 2) { hideSuggestions(); return; }
            scheduleSuggestions(term);
        });
        guessInput.addEventListener('blur', () => setTimeout(hideSuggestions, 200));
    }

    const guessForm = document.getElementById('guessForm');
    if (guessForm) {
        guessForm.addEventListener('submit', (e) => { e.preventDefault(); handleGuess(); });
    }

    document.addEventListener('click', (e) => {
        if (suggestionBox && guessInput && !suggestionBox.contains(e.target) && !guessInput.contains(e.target)) {
            hideSuggestions();
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const target = e.target;
        if (target === guessInput || (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable))) return;
        if ((statsModal && statsModal.classList.contains('active')) || (helpModal && helpModal.classList.contains('active'))) return;
        if (e.code === 'Space') {
            if (target && (target.tagName === 'BUTTON' || target.tagName === 'A')) return;
            e.preventDefault();
            togglePlayPause();
        } else if (e.key === '?') {
            e.preventDefault();
            helpModal?.classList.add('active');
        }
    });

    if (!mpState.active) {
        if (gameMode === 'endless') {
            nextEndlessRound();
        } else {
            await loadGenreTrack();
        }
    }
}

// --- Multiplayer (2-4P Host-Authoritative Track Resolution via CGMP) ---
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

function extractLyricLinesFromObj(lyrObj) {
    if (!lyrObj || !lyrObj.found) return [];
    let rawLines = [];
    if (lyrObj.syncedLyrics) {
        rawLines = String(lyrObj.syncedLyrics).split(/\n+/).map(l => l.replace(/^\s*\[[0-9:. \]]+\]\s*/, '').trim());
    } else if (lyrObj.plainLyrics) {
        rawLines = String(lyrObj.plainLyrics).split(/\n+/).map(l => l.trim());
    }
    return rawLines.filter(l => {
        if (!l || /^[\[\(].*[\]\)]$/.test(l) || /^[≈~•\-\*]+$/.test(l)) return false;
        if (l.replace(/[^A-Za-z0-9]/g, '').length < 2 || l.length > 90) return false;
        return true;
    });
}

function mpShuffle(arr, rng) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = out[i];
        out[i] = out[j];
        out[j] = tmp;
    }
    return out;
}

function mpCalcRoundPoints(usedAttempts, startMs) {
    const elapsedSec = Math.min(30, Math.max(0, (Date.now() - startMs) / 1000));
    const skipPenalty = Math.max(0, usedAttempts) * 15;
    const timePenalty = Math.floor(elapsedSec * 0.8);
    return Math.max(20, 120 - skipPenalty - timePenalty);
}

function mpRefreshStandings() {
    if (!mpState.active || !window.CGMP || !window.CGMP.isActive()) return;
    const list = mpState.playerOrder.map(id => mpState.players[id]).filter(Boolean);

    if (mpState.mode === 'coop') {
        list.sort((a, b) => b.solved - a.solved);
        const rows = list.map(p => ({
            id: p.id,
            name: p.name,
            value: `${p.solved} solved`,
            active: p.id === mpState.localId && !mpState.finished,
            dead: Boolean(p.left)
        }));
        const statusText = `Round ${Math.min(mpState.roundIndex + 1, MP_TOTAL_ROUNDS)}/${MP_TOTAL_ROUNDS} · Team: ${mpState.coopSolved}/${MP_COOP_TARGET} needed`;
        if (typeof window.CGMP.setStandings === 'function') {
            window.CGMP.setStandings(rows, statusText);
        } else if (typeof window.CGMP.setHud === 'function') {
            const me = rows.find(r => r.id === mpState.localId) || rows[0];
            const opp = rows.find(r => r.id !== mpState.localId) || rows[1];
            window.CGMP.setHud({
                localLabel: me ? me.name : 'You',
                localValue: me ? me.value : '0',
                peerLabel: opp ? opp.name : 'Peer',
                peerValue: opp ? opp.value : '0',
                status: statusText
            });
        }
        return;
    }

    list.sort((a, b) => b.score - a.score);
    const rows = list.map(p => ({
        id: p.id,
        name: p.name,
        value: `${p.score} pts (${p.done ? 'Done' : `R${p.round}/${MP_TOTAL_ROUNDS}`})`,
        active: p.id === mpState.localId && !p.done,
        dead: Boolean(p.left)
    }));
    const me = mpState.players[mpState.localId];
    const statusText = me && me.done
        ? 'Waiting for rivals…'
        : `Round ${Math.min(mpState.roundIndex + 1, MP_TOTAL_ROUNDS)}/${MP_TOTAL_ROUNDS}`;

    if (typeof window.CGMP.setStandings === 'function') {
        window.CGMP.setStandings(rows, statusText);
    } else if (typeof window.CGMP.setHud === 'function') {
        const localRow = rows.find(r => r.id === mpState.localId) || rows[0];
        const oppRow = rows.find(r => r.id !== mpState.localId) || rows[1];
        window.CGMP.setHud({
            localLabel: localRow ? localRow.name : 'You',
            localValue: localRow ? localRow.value : '0 pts',
            peerLabel: oppRow ? oppRow.name : 'Peer',
            peerValue: oppRow ? oppRow.value : '0 pts',
            status: statusText
        });
    }
}

function mpHostResolveTrack(roundIndex) {
    if (mpState.roundTracks[roundIndex]) {
        return Promise.resolve(mpState.roundTracks[roundIndex]);
    }
    if (mpState.resolvingRounds[roundIndex]) {
        return mpState.resolvingRounds[roundIndex];
    }

    const rng = mpState.rng || Math.random;
    const genrePool = mpState.genreOption && mpState.genreOption !== 'all'
        ? [getGenreByKey(mpState.genreOption)]
        : GENRES;

    const task = (async () => {
        const chosenGenre = genrePool[Math.floor(rng() * genrePool.length)] || GENRES[0];
        const terms = mpShuffle(chosenGenre.terms, rng).slice(0, 6);
        const queries = terms.map(term =>
            safeiTunesQuery(`term=${encodeURIComponent(term)}&media=music&entity=song&limit=20&country=US`)
        );
        const resultsArrays = await Promise.all(queries);

        const candidates = [];
        let fallbackTrack = null;
        for (let i = 0; i < resultsArrays.length; i++) {
            const list = (resultsArrays[i] && resultsArrays[i].results) || [];
            const shuffled = mpShuffle(list, rng);
            for (let j = 0; j < shuffled.length; j++) {
                const item = shuffled[j];
                if (!item || !item.previewUrl || !item.trackName || !item.artistName) continue;
                const tKey = normalizeForCompare(`${item.artistName}|${item.trackName}`);
                if (mpState.usedTrackKeys.has(tKey)) continue;
                if (!fallbackTrack) fallbackTrack = buildTrack(item);
                candidates.push({ item, tKey });
                if (candidates.length >= 10) break;
            }
            if (candidates.length >= 10) break;
        }

        let resolvedTrack = null;
        let resolvedLyrics = { found: false, plainLyrics: null, syncedLyrics: null, source: 'none' };
        let resolvedLines = [];

        const checkSlice = candidates.slice(0, 4);
        if (checkSlice.length) {
            const lyrResults = await Promise.all(
                checkSlice.map(c => fetchLyrics(c.item.artistName, c.item.trackName))
            );
            for (let k = 0; k < checkSlice.length; k++) {
                const lyr = lyrResults[k];
                const lines = extractLyricLinesFromObj(lyr);
                if (lyr && lyr.found && lines.length >= 2) {
                    resolvedTrack = buildTrack(checkSlice[k].item);
                    resolvedLyrics = lyr;
                    resolvedLines = lines;
                    mpState.usedTrackKeys.add(checkSlice[k].tKey);
                    break;
                }
            }
        }

        if (!resolvedTrack && fallbackTrack) {
            resolvedTrack = fallbackTrack;
            mpState.usedTrackKeys.add(normalizeForCompare(`${fallbackTrack.artistName}|${fallbackTrack.trackName}`));
        }

        const payload = {
            roundIndex,
            genreLabel: chosenGenre.label,
            track: resolvedTrack,
            lyrics: resolvedLyrics,
            lyricLines: resolvedLines
        };

        mpState.roundTracks[roundIndex] = payload;
        if (mpState.active) {
            mpSend('round_track', payload);
        }
        return payload;
    })();

    mpState.resolvingRounds[roundIndex] = task;
    return task.finally(() => {
        delete mpState.resolvingRounds[roundIndex];
    });
}

function mpApplyRoundTrack(data) {
    if (!mpState.active || !data) return;
    if (mpState.requestTimer) {
        clearTimeout(mpState.requestTimer);
        mpState.requestTimer = null;
    }
    mpState.waitingRoundIdx = -1;
    mpState.roundResolved = false;
    mpState.roundStartMs = Date.now();

    if (!data.track) {
        setTrackLoading(false);
        setMessage(`Round ${mpState.roundIndex + 1}/${MP_TOTAL_ROUNDS}: track unavailable — skipping to next round.`, 'warning');
        mpHandleRoundMissed();
        return;
    }

    dailyTrack = data.track;
    lyrics = data.lyrics || { found: false };
    lyricLines = Array.isArray(data.lyricLines) && data.lyricLines.length
        ? data.lyricLines.slice()
        : [];
    if (!lyricLines.length && lyrics && lyrics.found) {
        buildLyricLines();
    }

    attempts = 0;
    guesses = [];
    gameOver = false;
    selectedSuggestion = null;
    if (boardContainer) boardContainer.innerHTML = '';
    if (guessInput) { guessInput.value = ''; guessInput.disabled = false; }
    if (guessBtn) guessBtn.disabled = false;
    if (skipBtn) skipBtn.disabled = false;
    updateAutofillState();
    hideSuggestions();

    buildMelodyBox();
    buildProgressTicks();
    updateAttemptDisplay();
    updateHint();
    updateSongProgress();
    updateLyricClue();

    const genreTag = data.genreLabel ? ` (${data.genreLabel})` : '';
    setTimeout(() => {
        if (!mpState.active || mpState.roundIndex !== data.roundIndex) return;
        if (cluePreview) cluePreview.textContent = `Preview: ${revealSeconds()}s / ${MAX_PREVIEW_SECONDS}s`;
        playSnippet(revealSeconds());
        setMessage(
            mpState.mode === 'coop'
                ? `Co-op Round ${mpState.roundIndex + 1}/${MP_TOTAL_ROUNDS}${genreTag} — work together to name the song!`
                : `Round ${mpState.roundIndex + 1}/${MP_TOTAL_ROUNDS}${genreTag} — fewer skips & faster guesses score higher!`,
            'info'
        );
    }, 220);

    // Host proactively pre-resolves the next round in the background
    if (mpState.ctx && mpState.ctx.isHost && data.roundIndex + 1 < MP_TOTAL_ROUNDS) {
        mpHostResolveTrack(data.roundIndex + 1);
    }
}

async function mpLoadRound(roundIndex) {
    if (!mpState.active || mpState.finished) return;
    if (mpState.advanceTimer) { clearTimeout(mpState.advanceTimer); mpState.advanceTimer = null; }
    if (mpState.requestTimer) { clearTimeout(mpState.requestTimer); mpState.requestTimer = null; }
    if (previewStopTimer) { clearTimeout(previewStopTimer); previewStopTimer = null; }
    try { audio.pause(); audio.removeAttribute('src'); } catch (e) {}
    const oldResult = document.querySelector('#resultModal');
    if (oldResult) oldResult.remove();
    const oldShare = document.querySelector('#shareRow');
    if (oldShare) oldShare.remove();

    mpState.roundIndex = roundIndex;
    mpState.roundResolved = false;
    dailyTrack = null;
    lyrics = null;
    lyricLines = [];
    lyricsExpanded = false;
    syncLyricVisibility(false);
    attempts = 0;
    guesses = [];
    gameOver = false;
    if (boardContainer) boardContainer.innerHTML = '';
    if (guessInput) { guessInput.value = ''; guessInput.disabled = true; }
    if (guessBtn) guessBtn.disabled = true;
    if (skipBtn) skipBtn.disabled = true;
    hideSuggestions();
    updateAttemptDisplay();
    mpRefreshStandings();

    if (mpState.roundTracks[roundIndex]) {
        mpApplyRoundTrack(mpState.roundTracks[roundIndex]);
        return;
    }

    mpState.waitingRoundIdx = roundIndex;
    if (hintDisplay) hintDisplay.textContent = 'Syncing…';
    if (lyricClue) lyricClue.textContent = `Loading Round ${roundIndex + 1}/${MP_TOTAL_ROUNDS}…`;
    if (lyricSrc) lyricSrc.textContent = '';

    if (mpState.ctx && mpState.ctx.isHost) {
        setMessage(`Resolving Round ${roundIndex + 1}/${MP_TOTAL_ROUNDS} track…`, 'info');
        const data = await mpHostResolveTrack(roundIndex);
        if (!mpState.active || mpState.roundIndex !== roundIndex) return;
        mpApplyRoundTrack(data);
    } else {
        setMessage(`Waiting for host to broadcast Round ${roundIndex + 1}/${MP_TOTAL_ROUNDS}…`, 'info');
        mpSend('request_round_track', { roundIndex });
        mpState.requestTimer = setTimeout(() => {
            if (mpState.active && mpState.waitingRoundIdx === roundIndex) {
                mpSend('request_round_track', { roundIndex });
            }
        }, 2500);
    }
}

function mpRevealCurrentTrackUI() {
    updateLyricClue();
    updateArtworkBlur();
    const answerEl = document.getElementById('answerTitle');
    if (answerEl && dailyTrack) {
        answerEl.textContent = `${dailyTrack.trackName} — ${dailyTrack.artistName}`;
    }
    if (guessInput) guessInput.disabled = true;
    if (guessBtn) guessBtn.disabled = true;
    if (skipBtn) skipBtn.disabled = true;
    hideSuggestions();
    playFullPreview();
}

function mpScheduleAdvance() {
    if (mpState.advanceTimer) clearTimeout(mpState.advanceTimer);
    const nextIdx = mpState.roundIndex + 1;
    if (nextIdx >= MP_TOTAL_ROUNDS) {
        if (mpState.mode === 'coop') {
            mpState.advanceTimer = setTimeout(() => mpFinishCoop(), 1900);
        } else {
            mpCheckVersusFinish();
            if (!mpState.finished) {
                setMessage('All 5 rounds complete! Waiting for other players to finish…', 'info');
            }
        }
        return;
    }
    mpState.advanceTimer = setTimeout(() => {
        if (mpState.active && !mpState.finished) {
            mpLoadRound(nextIdx);
        }
    }, 2200);
}

function mpHandleLocalSolved(rawGuess) {
    if (!mpState.active || mpState.roundResolved) return;
    mpState.roundResolved = true;
    gameOver = true;
    celebrateSuccess();
    mpRevealCurrentTrackUI();

    const me = mpState.players[mpState.localId];
    if (mpState.mode === 'coop') {
        mpState.coopSolved += 1;
        mpState.localSolved += 1;
        if (me) me.solved = mpState.localSolved;
        if (scoreDisplay) scoreDisplay.textContent = `${mpState.coopSolved}/${MP_TOTAL_ROUNDS}`;
        setMessage(`🎉 Solved Round ${mpState.roundIndex + 1}/${MP_TOTAL_ROUNDS}! ${dailyTrack.trackName} — ${dailyTrack.artistName}`, 'success');
        mpSend('coop_solved', {
            roundIndex: mpState.roundIndex,
            by: me ? me.name : 'Teammate',
            guess: rawGuess,
            attempts: attempts + 1
        });
        mpRefreshStandings();
        mpScheduleAdvance();
        return;
    }

    const pts = mpCalcRoundPoints(attempts, mpState.roundStartMs);
    mpState.localScore += pts;
    mpState.localSolved += 1;
    const finishedAll = mpState.roundIndex + 1 >= MP_TOTAL_ROUNDS;
    if (me) {
        me.round = mpState.roundIndex + 1;
        me.score = mpState.localScore;
        me.solved = mpState.localSolved;
        me.done = finishedAll;
    }
    if (scoreDisplay) scoreDisplay.textContent = String(mpState.localScore);
    setMessage(`🎉 +${pts} pts — ${dailyTrack.trackName} — ${dailyTrack.artistName}`, 'success');
    mpSend('round_progress', {
        round: mpState.roundIndex + 1,
        score: mpState.localScore,
        solved: mpState.localSolved,
        done: finishedAll
    });
    mpRefreshStandings();
    mpScheduleAdvance();
}

function mpHandleRoundMissed() {
    if (!mpState.active || mpState.roundResolved) return;
    mpState.roundResolved = true;
    gameOver = true;
    mpRevealCurrentTrackUI();

    const me = mpState.players[mpState.localId];
    const trackLabel = dailyTrack ? `${dailyTrack.trackName} — ${dailyTrack.artistName}` : 'Unknown track';
    if (mpState.mode === 'coop') {
        setMessage(`❌ Round ${mpState.roundIndex + 1} missed! It was: ${trackLabel}`, 'error');
        mpRefreshStandings();
        mpScheduleAdvance();
        return;
    }

    const finishedAll = mpState.roundIndex + 1 >= MP_TOTAL_ROUNDS;
    if (me) {
        me.round = mpState.roundIndex + 1;
        me.score = mpState.localScore;
        me.solved = mpState.localSolved;
        me.done = finishedAll;
    }
    setMessage(`❌ Out of attempts — it was: ${trackLabel}`, 'error');
    mpSend('round_progress', {
        round: mpState.roundIndex + 1,
        score: mpState.localScore,
        solved: mpState.localSolved,
        done: finishedAll
    });
    mpRefreshStandings();
    mpScheduleAdvance();
}

function mpFinishCoop(reason) {
    if (!mpState.active || mpState.finished) return;
    mpState.finished = true;
    if (mpState.advanceTimer) { clearTimeout(mpState.advanceTimer); mpState.advanceTimer = null; }
    try { audio.pause(); } catch (e) {}

    const won = mpState.coopSolved >= MP_COOP_TARGET;
    const ranked = mpState.playerOrder
        .map(id => mpState.players[id])
        .filter(Boolean)
        .sort((a, b) => b.solved - a.solved);

    window.CGMP.showResult({
        outcome: won ? 'coop-win' : 'coop-loss',
        title: won ? 'Music Detectives Win!' : 'Case Unsolved',
        subtitle: reason || `Team solved ${mpState.coopSolved} / ${MP_TOTAL_ROUNDS} tracks (needed ${MP_COOP_TARGET}).`,
        stats: [
            { label: 'Songs Solved', value: `${mpState.coopSolved} / ${MP_TOTAL_ROUNDS}` },
            { label: 'Target', value: `${MP_COOP_TARGET} / ${MP_TOTAL_ROUNDS}` }
        ].concat(ranked.map(p => ({ label: p.name, value: `${p.solved} solved` })))
    });
}

function mpCheckVersusFinish() {
    if (!mpState.active || mpState.finished || mpState.mode !== 'versus') return;
    const activeNonLeft = mpState.playerOrder
        .map(id => mpState.players[id])
        .filter(p => p && !p.left);

    if (!activeNonLeft.length || !activeNonLeft.every(p => p.done)) return;

    mpState.finished = true;
    if (mpState.advanceTimer) { clearTimeout(mpState.advanceTimer); mpState.advanceTimer = null; }
    try { audio.pause(); } catch (e) {}

    const ranked = mpState.playerOrder
        .map(id => mpState.players[id])
        .filter(Boolean)
        .sort((a, b) => b.score - a.score || b.solved - a.solved);

    const me = mpState.players[mpState.localId] || { score: mpState.localScore, solved: mpState.localSolved };
    const topScore = ranked[0] ? ranked[0].score : 0;
    const leaders = ranked.filter(p => p.score === topScore);
    let outcome = 'loss';
    let title = `${ranked[0] ? ranked[0].name : 'Rival'} Wins the Music Quiz!`;
    if (me.score === topScore && leaders.length === 1) {
        outcome = 'win';
        title = 'Music Quiz Champion!';
    } else if (me.score === topScore && leaders.length > 1) {
        outcome = 'draw';
        title = 'Music Quiz Tie!';
    }

    window.CGMP.showResult({
        outcome,
        title,
        subtitle: `You scored ${me.score} pts (${me.solved}/${MP_TOTAL_ROUNDS} solved).`,
        stats: ranked.map((p, i) => ({
            label: `#${i + 1} ${p.name}`,
            value: `${p.score} pts (${p.solved}/${MP_TOTAL_ROUNDS})`
        }))
    });
}

function mpStartMatch(ctx) {
    modeLoadToken++;
    if (mpState.advanceTimer) { clearTimeout(mpState.advanceTimer); mpState.advanceTimer = null; }
    if (mpState.requestTimer) { clearTimeout(mpState.requestTimer); mpState.requestTimer = null; }
    if (previewStopTimer) { clearTimeout(previewStopTimer); previewStopTimer = null; }
    try { audio.pause(); audio.removeAttribute('src'); } catch (e) {}
    if (statsModal) statsModal.classList.remove('active');
    const helpModal = document.getElementById('help-modal');
    if (helpModal) helpModal.classList.remove('active');

    const normPlayers = mpGetNormalizedPlayers(ctx);
    const localId = mpResolveLocalId(ctx);
    const rng = (ctx && typeof ctx.rng === 'function')
        ? ctx.rng
        : (window.CGMP && typeof window.CGMP.createRng === 'function' ? window.CGMP.createRng((ctx && ctx.seed) || 'sl') : Math.random);

    mpState.active = true;
    mpState.mode = (ctx && ctx.mode) || 'versus';
    mpState.ctx = ctx;
    mpState.rng = rng;
    mpState.genreOption = (ctx && ctx.options && ctx.options.genre) || 'all';
    mpState.localId = localId;
    mpState.players = {};
    mpState.playerOrder = [];
    mpState.roundIndex = 0;
    mpState.roundStartMs = Date.now();
    mpState.roundResolved = false;
    mpState.roundTracks = [];
    mpState.resolvingRounds = {};
    mpState.usedTrackKeys = new Set();
    mpState.waitingRoundIdx = -1;
    mpState.localScore = 0;
    mpState.localSolved = 0;
    mpState.coopSolved = 0;
    mpState.finished = false;

    normPlayers.forEach(p => {
        mpState.players[p.id] = {
            id: p.id,
            name: p.name,
            round: 0,
            score: 0,
            solved: 0,
            done: false,
            left: false
        };
        mpState.playerOrder.push(p.id);
    });

    if (scoreBadge) scoreBadge.style.display = 'inline-flex';
    if (countdownBadge) countdownBadge.style.display = 'none';
    if (scoreDisplay) scoreDisplay.textContent = mpState.mode === 'coop' ? `0/${MP_TOTAL_ROUNDS}` : '0';

    mpLoadRound(0);
}

function mpHandleMessage(type, payload, ctx, fromPeerId) {
    if (!mpState.active || !payload) return;
    const senderId = mpResolveSenderId(fromPeerId, ctx);
    const sender = mpState.players[senderId];
    const senderName = (sender && sender.name) || payload.by || 'Player';

    if (type === 'round_track') {
        const rIdx = Number(payload.roundIndex);
        if (!Number.isInteger(rIdx) || rIdx < 0 || rIdx >= MP_TOTAL_ROUNDS) return;
        mpState.roundTracks[rIdx] = payload;
        if (mpState.waitingRoundIdx === rIdx && mpState.roundIndex === rIdx) {
            mpApplyRoundTrack(payload);
        }
        return;
    }

    if (type === 'request_round_track') {
        if (mpState.ctx && mpState.ctx.isHost) {
            const rIdx = Number(payload.roundIndex);
            if (!Number.isInteger(rIdx) || rIdx < 0 || rIdx >= MP_TOTAL_ROUNDS) return;
            if (mpState.roundTracks[rIdx]) {
                mpSend('round_track', mpState.roundTracks[rIdx]);
            } else {
                mpHostResolveTrack(rIdx);
            }
        }
        return;
    }

    if (type === 'round_progress' && mpState.mode === 'versus') {
        if (!mpState.players[senderId]) {
            mpState.players[senderId] = {
                id: senderId,
                name: senderName,
                round: 0,
                score: 0,
                solved: 0,
                done: false,
                left: false
            };
            mpState.playerOrder.push(senderId);
        }
        const p = mpState.players[senderId];
        p.round = Number(payload.round) || 0;
        p.score = Number(payload.score) || 0;
        p.solved = Number(payload.solved) || 0;
        p.done = Boolean(payload.done);
        mpRefreshStandings();
        mpCheckVersusFinish();
        return;
    }

    if (type === 'coop_skip' && mpState.mode === 'coop') {
        if (Number(payload.roundIndex) !== mpState.roundIndex || mpState.roundResolved) return;
        const entryText = `${senderName}: ${payload.text || 'Skipped'}`;
        guesses.push({ text: entryText, status: payload.status || 'skip' });
        updateBoardList();

        attempts = Math.min(MAX_ATTEMPTS, Math.max(attempts + 1, Number(payload.attempts) || (attempts + 1)));
        updateAttemptDisplay();
        updateAutofillState();
        updateLyricClue();
        updateHint();
        updateArtworkBlur();

        if (attempts >= MAX_ATTEMPTS) {
            playSfx('fail');
            mpHandleRoundMissed();
        } else {
            const secs = revealSeconds();
            if (cluePreview) cluePreview.textContent = `Preview: ${secs}s / ${MAX_PREVIEW_SECONDS}s`;
            setMessage(`${senderName} unlocked more clues — ${MAX_ATTEMPTS - attempts} team attempts left.`, 'info');
        }
        return;
    }

    if (type === 'coop_solved' && mpState.mode === 'coop') {
        if (Number(payload.roundIndex) !== mpState.roundIndex || mpState.roundResolved) return;
        mpState.roundResolved = true;
        gameOver = true;
        mpState.coopSolved += 1;
        if (sender) sender.solved += 1;
        guesses.push({ text: `${senderName}: ${payload.guess || 'Solved!'}`, status: 'correct' });
        updateBoardList();
        playSfx('win');
        celebrateSuccess();
        mpRevealCurrentTrackUI();
        if (scoreDisplay) scoreDisplay.textContent = `${mpState.coopSolved}/${MP_TOTAL_ROUNDS}`;
        const label = dailyTrack ? `${dailyTrack.trackName} — ${dailyTrack.artistName}` : 'Track solved!';
        setMessage(`🎉 ${senderName} solved Round ${mpState.roundIndex + 1}/${MP_TOTAL_ROUNDS}! ${label}`, 'success');
        mpRefreshStandings();
        mpScheduleAdvance();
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
        if (mpState.mode === 'coop') {
            mpFinishCoop('Teammates disconnected before finishing all 5 rounds.');
        } else {
            mpState.finished = true;
            if (mpState.advanceTimer) { clearTimeout(mpState.advanceTimer); mpState.advanceTimer = null; }
            try { audio.pause(); } catch (e) {}
            window.CGMP.showResult({
                outcome: 'win',
                title: 'Victory by Disconnect',
                subtitle: `Other players left the room. Your score: ${mpState.localScore} pts.`,
                stats: [{ label: 'Your Score', value: `${mpState.localScore} pts` }]
            });
        }
        return;
    }
    if (mpState.mode === 'versus') mpCheckVersusFinish();
}

function mpExitMatch() {
    if (mpState.advanceTimer) { clearTimeout(mpState.advanceTimer); mpState.advanceTimer = null; }
    if (mpState.requestTimer) { clearTimeout(mpState.requestTimer); mpState.requestTimer = null; }
    if (previewStopTimer) { clearTimeout(previewStopTimer); previewStopTimer = null; }
    try { audio.pause(); audio.removeAttribute('src'); } catch (e) {}
    mpState.active = false;
    mpState.ctx = null;
    mpState.rng = null;
    mpState.players = {};
    mpState.playerOrder = [];
    mpState.roundTracks = [];
    mpState.resolvingRounds = {};
    mpState.usedTrackKeys = new Set();
    mpState.waitingRoundIdx = -1;
    mpState.finished = false;
    modeLoadToken++;
    updateModeUI();
    updateGenreBar();
    if (gameMode === 'endless') {
        nextEndlessRound();
    } else {
        loadGenreTrack();
    }
}

if (window.CGMP && typeof window.CGMP.register === 'function') {
    window.CGMP.register({
        id: 'songless',
        name: 'SONGdless',
        href: 'wordGames/songless.html',
        maxPlayers: 4,
        modes: [
            {
                id: 'versus',
                label: '2-4P Music Quiz Duel',
                desc: '5 identical mystery songs. Fewer skips & faster guesses earn more points!'
            },
            {
                id: 'coop',
                label: '2-4P Co-op Music Detective',
                desc: 'Share skips & clues across 5 tracks — solve 4/5 together to win!'
            }
        ],
        options: [
            {
                id: 'genre',
                label: 'Playlist',
                default: 'all',
                choices: [
                    { value: 'all', label: 'All Genres' },
                    { value: 'pop', label: 'Pop' },
                    { value: 'hiphop', label: 'Hip-Hop' },
                    { value: 'rap', label: 'Rap' },
                    { value: 'rock', label: 'Rock' },
                    { value: 'rnb', label: 'R&B' },
                    { value: 'country', label: 'Country' }
                ]
            }
        ],
        onStart: mpStartMatch,
        onMessage: mpHandleMessage,
        onPeerLeave: mpHandlePeerLeave,
        onExit: mpExitMatch
    });
}

function msUntilLocalMidnight() {
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 24, 0, 0, 0);
    return midnight.getTime() - now.getTime();
}

function updateResetTimer() {
    const el = document.getElementById('resetTimer');
    if (!el) return;
    const totalSec = Math.max(0, Math.floor(msUntilLocalMidnight() / 1000));
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    el.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function checkDayRollover() {
    if (getLocalDateStr() === TODAY) return false;
    location.reload();
    return true;
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
updateResetTimer();
setInterval(() => { if (!checkDayRollover()) updateResetTimer(); }, 1000);
