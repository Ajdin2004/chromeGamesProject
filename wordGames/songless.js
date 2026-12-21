/* SONGdless — daily song guessing game.
 *  - Hears a short clip of a mystery song (iTunes Search API previews via proxy)
 *  - Each wrong guess reveals another lyric line (LRCLIB + lyrics.ovh via proxy)
 *  - 6 attempts, then reveal.
 */
const ITUNES_BASE = 'https://itunes.apple.com/search';
const STATS_KEY = 'songless_stats';

function i18nT(key, fallback, params) {
    if (window.CGI18n && typeof window.CGI18n.t === 'function') {
        return window.CGI18n.t(key, fallback, params);
    }
    if (!params) return fallback;
    return String(fallback).replace(/\{([a-zA-Z0-9_.-]+)\}/g, (m, k) => (params[k] !== undefined ? String(params[k]) : m));
}

function formatAttemptsLeft(n) {
    if (window.CGI18n && typeof window.CGI18n.plural === 'function') {
        return window.CGI18n.plural(n, {
            one: 'preostao {n} pokušaj',
            few: 'preostala {n} pokušaja',
            other: 'preostalo {n} pokušaja',
            enOne: '{n} attempt left',
            enOther: '{n} attempts left'
        });
    }
    return n === 1 ? '1 attempt left' : `${n} attempts left`;
}

function formatLyricLinesCount(n) {
    if (window.CGI18n && typeof window.CGI18n.plural === 'function') {
        return window.CGI18n.plural(n, {
            one: '{n} stih',
            few: '{n} stiha',
            other: '{n} stihova',
            enOne: '{n} line',
            enOther: '{n} lines'
        });
    }
    return n === 1 ? '1 line' : `${n} lines`;
}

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
const lyricClue = document.getElementById('lyricClue');
const lyricSrc = document.getElementById('lyricSrc');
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
let lastMsgSpec = null;
let lastResultPanelSpec = null;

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
        return Object.assign(defaultStats(), JSON.parse(localStorage.getItem(STATS_KEY) || '{}'));
    } catch (e) {
        return defaultStats();
    }
}

function saveStats(st) {
    try { localStorage.setItem(STATS_KEY, JSON.stringify(st)); } catch (e) {}
}

function recordDailyStats(won, attemptsUsed) {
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

// --- Audio Visualizer ---
let audioCtx = null;
let analyser = null;
let audioSource = null;
let visualizerStarted = false;
const canvas = document.getElementById('visualizerBg');
let canvasCtx = canvas ? canvas.getContext('2d') : null;

function initVisualizer() {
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

        if (canvas && canvasCtx && !visualizerStarted) {
            visualizerStarted = true;
            window.addEventListener('resize', resizeCanvas);
            resizeCanvas();
            drawVisualizer();
        }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}

function resizeCanvas() {
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}

function drawVisualizer() {
    requestAnimationFrame(drawVisualizer);
    if (!analyser || !canvasCtx || !canvas) return;

    canvasCtx.clearRect(0, 0, canvas.width, canvas.height);
    if (!isMotionOn()) return;

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    analyser.getByteFrequencyData(dataArray);

    const accentHex = (window.CG && window.CG.getTheme().accent) || '#00d9ee';
    const [r, g, b] = hexToRgbTuple(accentHex);

    const barWidth = (canvas.width / bufferLength) * 2.5;
    let x = 0;

    for (let i = 0; i < bufferLength; i++) {
        const barHeight = (dataArray[i] / 255) * (canvas.height / 2.2);
        const alpha = (dataArray[i] / 255) * 0.38;
        canvasCtx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
        canvasCtx.fillRect(x, canvas.height - barHeight, barWidth, barHeight);
        x += barWidth + 1;
    }
}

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
    lastMsgSpec = null;
    if (messageBox) {
        messageBox.textContent = text;
        messageBox.className = `message-box ${type}`;
    }
}

function setMessageI18n(key, fallback, params, type = 'info') {
    lastMsgSpec = { key, fallback, params, type };
    if (messageBox) {
        messageBox.textContent = i18nT(key, fallback, params);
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
    if (!lyrics || !lyrics.found || lyricLines.length === 0) {
        lyricClue.textContent = dailyTrack && dailyTrack.collectionName && !albumRevealsSongName(dailyTrack.collectionName)
            ? i18nT('sl.noLyricsAlbum', 'No lyrics available — hint: from album “{album}”', { album: dailyTrack.collectionName })
            : i18nT('sl.noLyrics', 'No lyrics available for this track.');
        lyricClue.className = 'lyric-clue';
        if (lyricSrc) lyricSrc.textContent = '';
        return;
    }
    const count = revealedLyricCount();
    const shown = lyricLines.slice(0, count);
    const maskedShown = shown.map(maskLyricLine);
    const masked = maskedShown.join('  /  ');
    lyricClue.textContent = `"${masked}"`;
    lyricClue.className = 'lyric-clue' + (maskedShown.some((m, i) => m !== shown[i]) ? ' masked' : '');
    if (lyricSrc) {
        lyricSrc.textContent = i18nT('sl.lyricLinesMeta', '{src} · {shown}/{total} lines', {
            src: lyrics.source === 'lyrclib' ? 'LRCLIB' : 'lyrics.ovh',
            shown: shown.length,
            total: lyricLines.length
        });
    }
}

function revealSeconds() {
    return Math.min(MAX_PREVIEW_SECONDS, PREVIEW_RAMP[Math.min(attempts, MAX_ATTEMPTS - 1)]);
}

function updatePlayButtonState(isPlaying) {
    if (!playBtn) return;
    playBtn.classList.toggle('pulse-anim', isPlaying);
    playBtn.innerHTML = isPlaying
        ? `<i class="fa-solid fa-pause"></i> ${i18nT('sl.pause', 'Pause')}`
        : `<i class="fa-solid fa-play"></i> ${i18nT('sl.play', 'Play')}`;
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
    lastResultPanelSpec = { won, matchedBy };
    const oldModal = document.querySelector('#resultModal');
    if (oldModal) oldModal.remove();
    const panel = document.createElement('section');
    panel.id = 'resultPanel';
    panel.className = 'result-panel';
    const art = document.createElement('img');
    art.className = 'result-art'; art.src = dailyTrack.artwork || '';
    const details = document.createElement('div');
    const kicker = document.createElement('div'); kicker.className = 'result-kicker';
    kicker.textContent = won
        ? (matchedBy === 'song' ? i18nT('sl.resultSolvedBySong', 'Solved by song') : i18nT('sl.resultSolved', 'Solved'))
        : i18nT('sl.resultRevealed', 'Song revealed');
    const title = document.createElement('div'); title.className = 'result-title'; title.textContent = dailyTrack.trackName;
    const artist = document.createElement('div'); artist.className = 'result-artist'; artist.textContent = dailyTrack.artistName;
    const stats = document.createElement('div'); stats.className = 'result-stats';
    stats.innerHTML = `<span class="result-stat">${i18nT('sl.resultAttempts', 'Attempts')} <strong>${attempts}/${MAX_ATTEMPTS}</strong></span><span class="result-stat">${i18nT('sl.resultLyrics', 'Lyrics')} <strong>${formatLyricLinesCount(lyricLines.length)}</strong></span>`;
    details.append(kicker, title, artist, stats);
    const play = document.createElement('button'); play.type = 'button'; play.className = 'result-play'; play.innerHTML = `<i class="fa-solid fa-play"></i> ${i18nT('sl.playRest', 'Play rest')}`;
    play.addEventListener('click', () => { playSongRemainder(); play.innerHTML = `<i class="fa-solid fa-volume-high"></i> ${i18nT('sl.playing', 'Playing')}`; });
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
    if (count) count.textContent = i18nT('sl.historyCount', '{n} played', { n: endlessHistory.length });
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
        result.textContent = entry.won
            ? i18nT('sl.pts', '+{pts} pts', { pts: entry.points })
            : i18nT('sl.historyMissed', 'Missed');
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
    playSfx('click');
    guesses.push({ text: 'Skipped', status: 'skip' });
    updateBoardList();
    attempts++;
    updateAttemptDisplay();
    updateAutofillState();
    updateLyricClue();
    updateHint();
    updateArtworkBlur();

    if (attempts >= MAX_ATTEMPTS) {
        playSfx('fail');
        if (gameMode === 'endless') {
            gameOver = true;
            setMessageI18n('sl.endlessMissed', 'It was: {track} — {artist}. Next round!', {
                track: dailyTrack.trackName,
                artist: dailyTrack.artistName
            }, 'error');
            playFullPreview();
            updateLyricClue();
            showResultPanel(false);
            recordEndlessHistory(false);
            setTimeout(() => nextEndlessRound(), 400);
        } else {
            setMessageI18n('sl.dailyMissed', 'Out of attempts. It was: {track} — {artist}', {
                track: dailyTrack.trackName,
                artist: dailyTrack.artistName
            }, 'error');
            endGame(false);
        }
        return;
    }

    const secs = revealSeconds();
    updateCluePreviewText();
    playSnippet(secs, true);
    setMessageI18n('sl.skippedMsg', 'Skipped a guess — {left}.', { left: formatAttemptsLeft(MAX_ATTEMPTS - attempts) }, 'info');
    if (gameMode === 'daily') saveState(false);
    guessInput.value = '';
    selectedSuggestion = null;
    hideSuggestions();
}

function updateCluePreviewText() {
    if (!cluePreview) return;
    const text = i18nT('sl.previewSecs', 'Preview: {secs}s / {max}s', {
        secs: revealSeconds(),
        max: MAX_PREVIEW_SECONDS
    });
    if (cluePreview.classList.contains('clue-text')) {
        cluePreview.innerHTML = `<i class="fa-regular fa-lightbulb"></i> <strong>${text}</strong>`;
    } else {
        cluePreview.textContent = text;
    }
}

function saveState(passed) {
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
        hintDisplay.textContent = i18nT('sl.hintArtistStarts', "Artist starts with '{letter}'", {
            letter: dailyTrack.artistName.charAt(0)
        });
    } else if (dailyTrack.collectionName && !albumRevealsSongName(dailyTrack.collectionName)) {
        hintDisplay.textContent = dailyTrack.collectionName;
    } else {
        hintDisplay.textContent = i18nT('sl.hintPopular', 'Popular track');
    }
}

function updateBoardList() {
    if (!boardContainer) return;
    boardContainer.innerHTML = '';
    guesses.forEach(entry => {
        const item = typeof entry === 'string' ? { text: entry, status: 'wrong' } : entry;
        const div = document.createElement('div');
        let statusClass = 'wrong-match';
        let tagLabel = i18nT('sl.tagMiss', 'MISS');
        if (item.status === 'correct') { statusClass = 'correct-match'; tagLabel = i18nT('sl.tagMatch', 'MATCH'); }
        else if (item.status === 'artist') { statusClass = 'artist-match'; tagLabel = i18nT('sl.tagArtist', 'ARTIST MATCH'); }
        else if (item.status === 'skip') { statusClass = ''; tagLabel = i18nT('sl.tagSkip', 'SKIP'); }

        div.className = `guess-row-item guess-row-anim ${statusClass}`.trim();

        const txt = document.createElement('span');
        txt.textContent = item.status === 'skip' ? i18nT('sl.skippedEntry', 'Skipped') : item.text;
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
    const header = i18nT('sl.shareHeader', 'SONGdless {date} ({genre})', {
        date: TODAY,
        genre: currentGenre().label
    });
    return `${header}\n${grid}\n${dailyTrack.trackName} — ${dailyTrack.artistName}`;
}

function showShareRow() {
    const existing = document.querySelector('#shareRow');
    if (existing) existing.remove();
    const row = document.createElement('div');
    row.id = 'shareRow'; row.className = 'share-row';
    const btn = document.createElement('button');
    btn.className = 'share-btn';
    btn.innerHTML = `<i class="fa-solid fa-share-nodes"></i> ${i18nT('sl.copyGrid', 'Copy Emoji Grid')}`;
    btn.addEventListener('click', () => {
        const text = buildShareText();
        playSfx('click');
        try {
            navigator.clipboard.writeText(text).then(() => {
                btn.textContent = i18nT('sl.copied', '✓ Copied!');
                setTimeout(() => { btn.innerHTML = `<i class="fa-solid fa-share-nodes"></i> ${i18nT('sl.copyGrid', 'Copy Emoji Grid')}`; }, 1500);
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
        btn.textContent = i18nT('sl.copied', '✓ Copied!');
        setTimeout(() => { btn.innerHTML = `<i class="fa-solid fa-share-nodes"></i> ${i18nT('sl.copyGrid', 'Copy Emoji Grid')}`; }, 1500);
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
    try { localStorage.setItem(trackKey(), JSON.stringify({ track: dailyTrack, lyrics })); } catch (e) {}
}

function saveDailyPlaceholder() {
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
    lyrics = null; lyricLines = [];
    setResultModalLoading(true);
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
        setMessageI18n('sl.noTrackEndless', 'Could not load another track for endless mode — try switching genre.', null, 'error');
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
        updateCluePreviewText();
        playSnippet(revealSeconds());
        setMessageI18n('sl.promptEndless', 'Endless round {n} — name the song!', { n: endlessRounds }, 'info');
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
    const raw = guessInput.value.trim();
    if (!raw) { setMessageI18n('sl.typePrompt', 'Please type a song title or artist.', null, 'warning'); return; }

    if (guesses.map(x => (typeof x === 'string' ? x : x.text).toUpperCase()).includes(raw.toUpperCase())) {
        setMessageI18n('sl.alreadyGuessed', 'You already guessed that.', null, 'warning');
        guessInput.value = '';
        return;
    }

    const res = checkCorrectGuess(raw);
    if (res === 'title') {
        guesses.push({ text: raw, status: 'correct' });
        updateBoardList();
        playSfx('win');
        if (gameMode === 'endless') {
            const pts = endlessRoundScore();
            gameOver = true;
            endlessScore += pts;
            updateEndlessUI();
            setMessageI18n('sl.correctEndless', '🎉 +{pts} pts — {track} — {artist}', {
                pts,
                track: dailyTrack.trackName,
                artist: dailyTrack.artistName
            }, 'success');
            celebrateSuccess();
            playFullPreview();
            updateLyricClue();
            showResultPanel(true, 'song');
            recordEndlessHistory(true, pts);
            setTimeout(() => nextEndlessRound(), 1600);
        } else {
            setMessageI18n('sl.correctDaily', '🎉 Correct! {track} — {artist}', {
                track: dailyTrack.trackName,
                artist: dailyTrack.artistName
            }, 'success');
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

    if (attempts >= MAX_ATTEMPTS) {
        playSfx('fail');
        if (gameMode === 'endless') {
            gameOver = true;
            setMessageI18n('sl.endlessMissed', 'It was: {track} — {artist}. Next round!', {
                track: dailyTrack.trackName,
                artist: dailyTrack.artistName
            }, 'error');
            playFullPreview();
            updateLyricClue();
            showResultPanel(false);
            recordEndlessHistory(false);
            setTimeout(() => nextEndlessRound(), 1800);
        } else {
            setMessageI18n('sl.dailyMissedIcon', '❌ Out of attempts. It was: {track} — {artist}', {
                track: dailyTrack.trackName,
                artist: dailyTrack.artistName
            }, 'error');
            endGame(false);
        }
        return;
    }

    const secs = revealSeconds();
    updateCluePreviewText();
    playSnippet(secs);
    if (isArtistMatch) {
        playSfx('combo');
        setMessageI18n('sl.artistMatchMsg', '🟨 Right artist ({artist})! Now guess the song — {left}.', {
            artist: dailyTrack.artistName,
            left: formatAttemptsLeft(MAX_ATTEMPTS - attempts)
        }, 'warning');
    } else {
        playSfx('wrong');
        setMessageI18n('sl.notQuiteMsg', 'Not quite — {left}.', {
            left: formatAttemptsLeft(MAX_ATTEMPTS - attempts)
        }, 'info');
    }
    if (gameMode === 'daily') saveState(false);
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

    const art = document.createElement('img');
    art.id = 'albumArt';
    art.className = 'album-art';
    art.src = dailyTrack.artwork;
    art.alt = dailyTrack.trackName;

    const info = document.createElement('div');
    info.style.minWidth = '0';
    const title = document.createElement('div');
    title.innerHTML = `<strong id="answerTitle">${gameOver ? dailyTrack.trackName + ' — ' + dailyTrack.artistName : maskTitle(dailyTrack.trackName)}</strong>`;
    title.style.marginBottom = '4px';
    const clue = document.createElement('div');
    clue.id = 'cluePreview'; clue.className = 'clue-text';
    clue.innerHTML = `<i class="fa-regular fa-lightbulb"></i> <strong>${i18nT('sl.previewSecs', 'Preview: {secs}s / {max}s', { secs: revealSeconds(), max: MAX_PREVIEW_SECONDS })}</strong>`;
    cluePreview = clue;
    info.appendChild(title); info.appendChild(clue);

    const left = document.createElement('div');
    left.className = 'melody-left';
    left.appendChild(art); left.appendChild(info);

    const right = document.createElement('div');
    right.className = 'melody-right';

    const play = document.createElement('button');
    play.type = 'button';
    play.id = 'playMelodyBtn';
    play.className = 'play-btn';
    play.innerHTML = `<i class="fa-solid fa-play"></i> ${i18nT('sl.play', 'Play')}`;
    right.appendChild(play);

    const volControl = document.createElement('div');
    volControl.className = 'volume-control';
    const volIcon = document.createElement('i');
    volIconEl = volIcon;
    const volSlider = document.createElement('input');
    volSlider.type = 'range'; volSlider.className = 'volume-slider';
    volSlider.min = '0'; volSlider.max = '100';
    volSlider.value = String(Math.round(volume * 100));
    volSlider.setAttribute('aria-label', i18nT('sl.musicVolumeAria', 'Music Volume'));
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
    updateArtworkBlur();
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
    if (key === currentGenreKey && dailyTrack && !document.querySelector('#shareRow')) {
        updateGenreBar(); return;
    }
    currentGenreKey = key;
    try { localStorage.setItem('songless_genre', key); } catch (e) {}

    try { audio.pause(); audio.removeAttribute('src'); } catch (e) {}
    const oldRow = document.querySelector('#shareRow');
    if (oldRow) oldRow.remove();

    attempts = 0; guesses = []; gameOver = false; selectedSuggestion = null;
    dailyTrack = null; lyrics = null; lyricLines = [];
    suggestionCache = {}; suggestionDisabled = false;
    if (boardContainer) boardContainer.innerHTML = '';
    if (guessInput) { guessInput.value = ''; guessInput.disabled = false; }
    if (guessBtn) guessBtn.disabled = false;
    if (skipBtn) skipBtn.disabled = false;
    hideSuggestions();

    if (hintDisplay) hintDisplay.textContent = i18nT('sl.loading', 'Loading...');
    if (lyricClue) lyricClue.textContent = i18nT('sl.loadingLyrics', 'Loading lyrics...');
    if (lyricSrc) lyricSrc.textContent = '';

    updateGenreBar();
    if (gameMode === 'endless') {
        setMessageI18n('sl.loading', 'Loading...');
        nextEndlessRound();
    } else {
        setMessageI18n('sl.loadingDaily', "Loading today's song...");
        updateAttemptDisplay();
        loadGenreTrack();
    }
}

async function loadGenreTrack() {
    const loadToken = modeLoadToken;
    await fetchDailyTrack({ loadToken });
    if (gameMode !== 'daily' || loadToken !== modeLoadToken) return;
    const restored = restoreState();
    if (!restored || !dailyTrack) {
        updateAutofillState();
    }
    if (!dailyTrack) {
        setMessageI18n('sl.noTrackGenre', 'No track available for this genre today — try another.', null, 'error');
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
            updateCluePreviewText();
            playSnippet(revealSeconds());
            setMessageI18n('sl.promptDaily', 'Guess the song title from the clip AND lyrics — {max} attempts.', { max: MAX_ATTEMPTS }, 'info');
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
    dailyTrack = null; lyrics = null; lyricLines = [];
    if (boardContainer) boardContainer.innerHTML = '';
    if (guessInput) { guessInput.value = ''; guessInput.disabled = false; }
    if (guessBtn) guessBtn.disabled = false;
    if (skipBtn) skipBtn.disabled = false;
    if (hintDisplay) hintDisplay.textContent = i18nT('sl.loading', 'Loading...');
    if (lyricClue) lyricClue.textContent = i18nT('sl.loadingLyrics', 'Loading lyrics...');
    if (lyricSrc) lyricSrc.textContent = '';
    updateAttemptDisplay();

    if (gameMode === 'endless') {
        endlessScore = 0; endlessRounds = 0; endlessUsedTerms = [];
        endlessHistory = [];
        renderEndlessHistory();
        updateEndlessUI();
        setMessageI18n('sl.loadingEndless', 'Loading endless round...');
        nextEndlessRound();
    } else {
        endlessScore = 0; endlessRounds = 0; endlessUsedTerms = [];
        endlessHistory = [];
        renderEndlessHistory();
        setMessageI18n('sl.loadingDaily', "Loading today's song...");
        loadGenreTrack();
    }
}

async function init() {
    if (window.CGI18n) {
        if (typeof window.CGI18n.renderEnContentBadge === 'function') {
            window.CGI18n.renderEnContentBadge({
                target: '#en-badge-slot',
                key: 'sl.enBadge',
                text: 'Pjesme na engleskom · UI na bosanskom'
            });
        }
        if (typeof window.CGI18n.onLangChange === 'function') {
            window.CGI18n.onLangChange(() => {
                updatePlayButtonState(Boolean(audio && !audio.paused && !audio.ended));
                if (dailyTrack) {
                    updateCluePreviewText();
                    updateLyricClue();
                    updateHint();
                }
                updateBoardList();
                renderEndlessHistory();
                const volSlider = document.querySelector('.volume-slider');
                if (volSlider) volSlider.setAttribute('aria-label', i18nT('sl.musicVolumeAria', 'Music Volume'));
                const shareBtn = document.querySelector('#shareRow .share-btn');
                if (shareBtn) shareBtn.innerHTML = `<i class="fa-solid fa-share-nodes"></i> ${i18nT('sl.copyGrid', 'Copy Emoji Grid')}`;
                if (document.querySelector('#resultModal') && lastResultPanelSpec) {
                    showResultPanel(lastResultPanelSpec.won, lastResultPanelSpec.matchedBy);
                }
                if (lastMsgSpec) {
                    if (lastMsgSpec.key === 'sl.artistMatchMsg' || lastMsgSpec.key === 'sl.notQuiteMsg' || lastMsgSpec.key === 'sl.skippedMsg') {
                        lastMsgSpec.params = Object.assign({}, lastMsgSpec.params, { left: formatAttemptsLeft(MAX_ATTEMPTS - attempts) });
                    }
                    messageBox.textContent = i18nT(lastMsgSpec.key, lastMsgSpec.fallback, lastMsgSpec.params);
                }
            });
        }
    }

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
    setMessageI18n('sl.loadingDaily', "Loading today's song...");
    updateAttemptDisplay();

    if (modeToggle) {
        modeToggle.addEventListener('click', (e) => {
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

    if (guessBtn) guessBtn.addEventListener('click', handleGuess);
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
        if (e.target === guessInput || (e.target && e.target.tagName === 'INPUT')) return;
        if (e.code === 'Space') {
            e.preventDefault();
            togglePlayPause();
        } else if (e.key === '?') {
            e.preventDefault();
            helpModal?.classList.add('active');
        }
    });

    if (gameMode === 'endless') {
        nextEndlessRound();
    } else {
        await loadGenreTrack();
    }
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
