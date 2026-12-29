// ============================================================
//  Category Gauntlet — survive escalating trivia categories
//  Powered by Open Trivia DB (https://opentdb.com)
// ============================================================

const API_BASE = 'https://opentdb.com';

const STAGES = [
    { name: 'General Knowledge', id: 9,  difficulty: 'easy',   required: 3 },
    { name: 'Video Games',       id: 15, difficulty: 'easy',   required: 3 },
    { name: 'Film',              id: 11, difficulty: 'medium', required: 3 },
    { name: 'Science & Nature',  id: 17, difficulty: 'medium', required: 3 },
    { name: 'Computers',         id: 18, difficulty: 'hard',   required: 4 },
    { name: 'Geography',         id: 22, difficulty: 'medium', required: 4 },
    { name: 'Mythology',         id: 20, difficulty: 'hard',   required: 4 },
    { name: 'History',           id: 23, difficulty: 'hard',   required: 5 }
];

const MAX_LIVES = 3;
const TIME_BY_DIFFICULTY = { easy: 20, medium: 25, hard: 30 };
const MULT_BY_DIFFICULTY = { easy: 1, medium: 2, hard: 3 };
const STORAGE_STATS = 'gauntlet_stats';
const STORAGE_SFX = 'gauntlet_sfx';
const STORAGE_HUB_BEST = 'gauntlet_best_score';

// ---------------- Sound & Motion Integration ----------------
function isMotionOn() {
    return !window.CG || window.CG.getTheme().motion === 'on';
}

function isAudioMuted() {
    if (window.CG && typeof window.CG.isMuted === 'function') {
        return window.CG.isMuted();
    }
    try { return localStorage.getItem(STORAGE_SFX) === 'off'; } catch (e) { return false; }
}

if (window.CG && typeof window.CG.onMuteChange === 'function') {
    window.CG.onMuteChange((muted) => {
        try { localStorage.setItem(STORAGE_SFX, muted ? 'off' : 'on'); } catch (e) { /* ignore */ }
    });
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
    stageUp() { this.play('combo'); },
    win() { this.play('win'); },
    gameOver() { this.play('fail'); }
};

function syncHubBestScore(val) {
    if (isMpActive()) return;
    try { localStorage.setItem(STORAGE_HUB_BEST, String(Math.max(0, Number(val) || 0))); } catch (e) { /* ignore */ }
}

// ---------------- Multiplayer State (declared before boot/init to avoid TDZ) ----------------
const mpState = {
    active: false,
    mode: 'versus',
    ctx: null,
    rng: null,
    localId: 'host',
    players: {},
    playerOrder: [],
    stageCache: {},
    stagePromises: {},
    waitingStageIdx: -1,
    coopMaxLives: 5,
    finished: false,
    nextTimer: null
};

function isMpActive() {
    return Boolean(mpState.active || (window.CGMP && typeof window.CGMP.isActive === 'function' && window.CGMP.isActive()));
}

function getMaxLives() {
    return (mpState.active && mpState.mode === 'coop') ? mpState.coopMaxLives : MAX_LIVES;
}

// ---------------- State ----------------
let lives = MAX_LIVES;
let score = 0;
let streak = 0;
let bestRunStreak = 0;
let stageIdx = 0;
let stageCorrect = 0;
let questionQueue = [];
let currentQuestion = null;
let answeredThisQuestion = false;
let runActive = false;
let isPaused = false;
let awaitingBonus = false;
let fiftyUsed = false;
let skipUsed = false;
let totalCorrectThisRun = 0;
let totalAnsweredThisRun = 0;
let sessionToken = null;

let timerInterval = null;
let timeLeft = 0;
let timeTotal = 1;
let displayedScore = 0;
let scoreAnimId = null;
let lastRenderedLives = MAX_LIVES;
let lastStreakMult = 1;

let stats = loadStats();
syncHubBestScore(stats.bestScore);

// ---------------- DOM Elements ----------------
const startScreen = document.getElementById('start-screen');
const stagePreviewGrid = document.getElementById('stage-preview-grid');
const runUI = document.getElementById('run-ui');
const runHudPill = document.getElementById('run-hud-pill');
const loadingBox = document.getElementById('loading-box');
const btnStart = document.getElementById('btn-start');
const btnPause = document.getElementById('btn-pause');
const livesRow = document.getElementById('lives-row');
const scoreVal = document.getElementById('score-val');
const streakMultEl = document.getElementById('streak-mult');
const stageNumEl = document.getElementById('stage-num');
const stageProgressText = document.getElementById('stage-progress-text');
const stageDots = document.getElementById('stage-dots');
const timerFill = document.getElementById('timer-fill');
const qCard = document.getElementById('q-card');
const qCategory = document.getElementById('q-category');
const qDifficulty = document.getElementById('q-difficulty');
const questionText = document.getElementById('question-text');
const answersGrid = document.getElementById('answers-grid');
const feedbackEl = document.getElementById('feedback');
const btnFifty = document.getElementById('btn-fifty');
const btnSkip = document.getElementById('btn-skip');
const statBestScore = document.getElementById('stat-best-score');
const statBestStage = document.getElementById('stat-best-stage');
const statsModal = document.getElementById('stats-modal');
const helpModal = document.getElementById('help-modal');
const pauseModal = document.getElementById('pause-modal');
const stageBonusModal = document.getElementById('stage-bonus-modal');
const bonusChoicesEl = document.getElementById('bonus-choices');
const bonusSubtitleEl = document.getElementById('bonus-subtitle');
const gameoverModal = document.getElementById('gameover-modal');
const victoryModal = document.getElementById('victory-modal');
const stageBanner = document.getElementById('stage-banner');

// ---------------- Utilities ----------------
function shuffleArray(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

function decodeHtml(text) {
    const textarea = document.createElement('textarea');
    textarea.innerHTML = text;
    return textarea.value;
}

function defaultStats() {
    return { played: 0, bestScore: 0, bestStage: 0, bestStreak: 0, totalCorrect: 0, totalAnswered: 0 };
}

function loadStats() {
    const defaults = defaultStats();
    try {
        return { ...defaults, ...JSON.parse(localStorage.getItem(STORAGE_STATS) || '{}') };
    } catch (e) {
        return defaults;
    }
}

function saveStats() {
    if (isMpActive()) return;
    try { localStorage.setItem(STORAGE_STATS, JSON.stringify(stats)); } catch (e) { /* ignore */ }
    syncHubBestScore(stats.bestScore);
}

function showModal(modal) {
    modal.classList.add('active');
}

function hideModal(modal) {
    modal.classList.remove('active');
}

function getStreakMultiplier(s) {
    if (s >= 4) return 3;
    if (s >= 2) return 2;
    return 1;
}

function renderStagePreview() {
    if (!stagePreviewGrid) return;
    stagePreviewGrid.innerHTML = '';
    STAGES.forEach((st, idx) => {
        const card = document.createElement('div');
        card.className = 'stage-preview-card';
        card.style.setProperty('--i', String(idx));
        card.innerHTML = `
            <div class="sp-head">
                <span>Stage ${idx + 1} · ${st.required}Q</span>
                <span class="sp-diff ${st.difficulty}">${st.difficulty}</span>
            </div>
            <div class="sp-name">${st.name}</div>
        `;
        stagePreviewGrid.appendChild(card);
    });
}

function replayAnimClass(el, cls) {
    if (!el || !isMotionOn()) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
}

function setFeedback(text, tone = '') {
    feedbackEl.textContent = text;
    feedbackEl.className = 'toast' + (tone ? ' ' + tone : '');
    if (text) replayAnimClass(feedbackEl, 'toast-pop');
}

function spawnFloatingScore(anchorEl, text) {
    if (!isMotionOn() || !anchorEl) return;
    const rect = anchorEl.getBoundingClientRect();
    const el = document.createElement('div');
    el.className = 'float-score';
    el.textContent = text;
    el.style.left = `${rect.left + rect.width / 2}px`;
    el.style.top = `${rect.top + rect.height * 0.35}px`;
    document.body.appendChild(el);
    el.addEventListener('animationend', () => el.remove(), { once: true });
    setTimeout(() => { if (el.parentNode) el.remove(); }, 1100);
}

function animateScoreDisplay(target) {
    if (scoreAnimId) {
        cancelAnimationFrame(scoreAnimId);
        scoreAnimId = null;
    }
    if (!isMotionOn() || target <= displayedScore || target === 0) {
        displayedScore = target;
        scoreVal.textContent = String(target);
        return;
    }
    const startVal = displayedScore;
    const diff = target - startVal;
    const duration = Math.min(420, Math.max(200, diff * 0.9));
    const startTime = performance.now();
    replayAnimClass(scoreVal, 'score-pop');

    function step(now) {
        const t = Math.min(1, (now - startTime) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        displayedScore = Math.round(startVal + diff * eased);
        scoreVal.textContent = String(displayedScore);
        if (t < 1) {
            scoreAnimId = requestAnimationFrame(step);
        } else {
            displayedScore = target;
            scoreVal.textContent = String(target);
            scoreAnimId = null;
        }
    }
    scoreAnimId = requestAnimationFrame(step);
}

// ---------------- Open Trivia DB API ----------------
async function ensureToken() {
    if (sessionToken) return;
    try {
        const res = await fetch(`${API_BASE}/api_token.php?command=request`);
        const data = await res.json();
        if (data.token) sessionToken = data.token;
    } catch (err) {
        console.warn('Could not obtain trivia session token:', err);
    }
}

async function fetchQuestions(stage, extraCount = 0) {
    const amount = Math.max(stage.required + 3, extraCount || 0);
    let url = `${API_BASE}/api.php?amount=${amount}&category=${stage.id}&difficulty=${stage.difficulty}&type=multiple`;
    if (sessionToken) url += `&token=${encodeURIComponent(sessionToken)}`;

    let data;
    try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        data = await res.json();
    } catch (err) {
        throw new Error('Network error while fetching questions.');
    }

    if ((data.response_code === 3 || data.response_code === 4)) {
        sessionToken = null;
        await ensureToken();
        url = `${API_BASE}/api.php?amount=${amount}&category=${stage.id}&difficulty=${stage.difficulty}&type=multiple`;
        if (sessionToken) url += `&token=${encodeURIComponent(sessionToken)}`;
        const retryRes = await fetch(url);
        if (!retryRes.ok) throw new Error(`HTTP ${retryRes.status}`);
        data = await retryRes.json();
    }

    if (data.response_code !== 0 || !Array.isArray(data.results) || data.results.length === 0) {
        throw new Error(`No questions available (code ${data.response_code}).`);
    }

    return data.results.map(q => ({
        question: decodeHtml(q.question),
        correct: decodeHtml(q.correct_answer),
        incorrect: q.incorrect_answers.map(decodeHtml),
        category: decodeHtml(q.category),
        difficulty: q.difficulty
    }));
}

// Curated fallback trivia bank per stage (prevents OpenTDB rate-limit/offline stalls in MP)
const FALLBACK_STAGE_QUESTIONS = [
    // Stage 0: General Knowledge (easy)
    [
        { question: 'What is the largest planet in our Solar System?', correct: 'Jupiter', incorrect: ['Saturn', 'Neptune', 'Earth'] },
        { question: 'How many continents are there on Earth?', correct: '7', incorrect: ['5', '6', '8'] },
        { question: 'Which chemical element has the symbol O?', correct: 'Oxygen', incorrect: ['Gold', 'Osmium', 'Oganesson'] },
        { question: 'What is the capital city of France?', correct: 'Paris', incorrect: ['Lyon', 'Marseille', 'Brussels'] },
        { question: 'Which ocean is the largest by surface area?', correct: 'Pacific Ocean', incorrect: ['Atlantic Ocean', 'Indian Ocean', 'Arctic Ocean'] },
        { question: 'How many days are in a standard leap year?', correct: '366', incorrect: ['364', '365', '367'] },
        { question: 'Which instrument has 88 keys on a standard full-size model?', correct: 'Piano', incorrect: ['Accordion', 'Harpsichord', 'Organ'] }
    ],
    // Stage 1: Video Games (easy)
    [
        { question: 'Which Italian plumber is Nintendo’s iconic mascot?', correct: 'Mario', incorrect: ['Sonic', 'Link', 'Kirby'] },
        { question: 'In Minecraft, what material is needed to craft a Nether Portal frame?', correct: 'Obsidian', incorrect: ['Bedrock', 'Diamond', 'Cobblestone'] },
        { question: 'What is the name of the protagonist in The Legend of Zelda series?', correct: 'Link', incorrect: ['Zelda', 'Ganon', 'Epona'] },
        { question: 'Which battle royale game features the Storm and Battle Bus?', correct: 'Fortnite', incorrect: ['Apex Legends', 'PUBG', 'Overwatch'] },
        { question: 'Which Sega mascot is a blue hedgehog?', correct: 'Sonic', incorrect: ['Tails', 'Knuckles', 'Shadow'] },
        { question: 'What color is the ghost Blinky in Pac-Man?', correct: 'Red', incorrect: ['Pink', 'Cyan', 'Orange'] },
        { question: 'Which studio developed Portal and Half-Life?', correct: 'Valve', incorrect: ['Bethesda', 'Ubisoft', 'Capcom'] }
    ],
    // Stage 2: Film (medium)
    [
        { question: 'Who directed the 1993 sci-fi classic Jurassic Park?', correct: 'Steven Spielberg', incorrect: ['James Cameron', 'Ridley Scott', 'George Lucas'] },
        { question: 'Which 2019 South Korean film became the first non-English language Best Picture Oscar winner?', correct: 'Parasite', incorrect: ['Oldboy', 'Minari', 'Train to Busan'] },
        { question: 'In The Matrix, which color pill does Neo swallow?', correct: 'Red', incorrect: ['Blue', 'Green', 'Gold'] },
        { question: 'Who composed the iconic film scores for Star Wars and Indiana Jones?', correct: 'John Williams', incorrect: ['Hans Zimmer', 'Ennio Morricone', 'Howard Shore'] },
        { question: 'Which animated Studio Ghibli film features the spirit No-Face?', correct: 'Spirited Away', incorrect: ['My Neighbor Totoro', 'Princess Mononoke', 'Howl’s Moving Castle'] },
        { question: 'What is the name of the fictional African nation in Black Panther?', correct: 'Wakanda', incorrect: ['Genosha', 'Sokovia', 'Latveria'] },
        { question: 'Who directed Inception and Interstellar?', correct: 'Christopher Nolan', incorrect: ['Denis Villeneuve', 'David Fincher', 'Martin Scorsese'] }
    ],
    // Stage 3: Science & Nature (medium)
    [
        { question: 'What is the powerhouse organelle of a eukaryotic cell?', correct: 'Mitochondria', incorrect: ['Ribosome', 'Golgi apparatus', 'Lysosome'] },
        { question: 'Which gas makes up roughly 78% of Earth’s atmosphere?', correct: 'Nitrogen', incorrect: ['Oxygen', 'Argon', 'Carbon Dioxide'] },
        { question: 'What is the hardest naturally occurring mineral on the Mohs scale?', correct: 'Diamond', incorrect: ['Quartz', 'Topaz', 'Corundum'] },
        { question: 'Which planet in our Solar System rotates on its side at roughly 98 degrees?', correct: 'Uranus', incorrect: ['Venus', 'Mars', 'Mercury'] },
        { question: 'What is the SI unit of electrical resistance?', correct: 'Ohm', incorrect: ['Watt', 'Volt', 'Ampere'] },
        { question: 'How many bones are in an adult human body?', correct: '206', incorrect: ['186', '216', '256'] },
        { question: 'What is the chemical symbol for Tungsten?', correct: 'W', incorrect: ['Tu', 'Tg', 'Tn'] }
    ],
    // Stage 4: Computers (hard)
    [
        { question: 'What is the worst-case time complexity of binary search on a sorted array of size n?', correct: 'O(log n)', incorrect: ['O(1)', 'O(n)', 'O(n log n)'] },
        { question: 'Which port number is the default for HTTPS traffic?', correct: '443', incorrect: ['80', '22', '8080'] },
        { question: 'Who is credited with writing the first algorithm intended for Charles Babbage’s Analytical Engine?', correct: 'Ada Lovelace', incorrect: ['Grace Hopper', 'Alan Turing', 'Margaret Hamilton'] },
        { question: 'In TCP/IP networking, what does DNS stand for?', correct: 'Domain Name System', incorrect: ['Dynamic Network Service', 'Data Node Standard', 'Distributed Name Socket'] },
        { question: 'Which data structure strictly follows Last-In, First-Out (LIFO) ordering?', correct: 'Stack', incorrect: ['Queue', 'Heap', 'Linked List'] },
        { question: 'What hexadecimal value equals decimal 255?', correct: 'FF', incorrect: ['FE', 'F0', '100'] },
        { question: 'Which Unix command changes file access permissions?', correct: 'chmod', incorrect: ['chown', 'grep', 'lsmod'] },
        { question: 'Which sorting algorithm has guaranteed O(n log n) worst-case time complexity?', correct: 'Merge Sort', incorrect: ['Quick Sort', 'Bubble Sort', 'Insertion Sort'] }
    ],
    // Stage 5: Geography (medium)
    [
        { question: 'Which river flows through Cairo, Egypt?', correct: 'Nile', incorrect: ['Tigris', 'Congo', 'Zambezi'] },
        { question: 'What is the capital city of Australia?', correct: 'Canberra', incorrect: ['Sydney', 'Melbourne', 'Brisbane'] },
        { question: 'Which mountain range separates Europe from Asia?', correct: 'Ural Mountains', incorrect: ['Alps', 'Carpathians', 'Pyrenees'] },
        { question: 'Which country has the longest coastline in the world?', correct: 'Canada', incorrect: ['Russia', 'Indonesia', 'Australia'] },
        { question: 'Lake Baikal, the world’s deepest freshwater lake, is located in which country?', correct: 'Russia', incorrect: ['Mongolia', 'Kazakhstan', 'China'] },
        { question: 'Which desert covers much of northern China and southern Mongolia?', correct: 'Gobi Desert', incorrect: ['Atacama Desert', 'Kalahari Desert', 'Sahara Desert'] },
        { question: 'What is the smallest independent country in the world by land area?', correct: 'Vatican City', incorrect: ['Monaco', 'San Marino', 'Liechtenstein'] },
        { question: 'Which strait separates Spain from Morocco?', correct: 'Strait of Gibraltar', incorrect: ['Strait of Hormuz', 'Bering Strait', 'Strait of Malacca'] }
    ],
    // Stage 6: Mythology (hard)
    [
        { question: 'In Norse mythology, what is the name of Odin’s eight-legged horse?', correct: 'Sleipnir', incorrect: ['Fenrir', 'Jormungandr', 'Huginn'] },
        { question: 'Which Greek hero solved the riddle of the Sphinx?', correct: 'Oedipus', incorrect: ['Perseus', 'Theseus', 'Odysseus'] },
        { question: 'In Egyptian mythology, who is the jackal-headed god of embalming and the dead?', correct: 'Anubis', incorrect: ['Horus', 'Osiris', 'Thoth'] },
        { question: 'What is the name of the blacksmith god of fire and the forge in Greek mythology?', correct: 'Hephaestus', incorrect: ['Ares', 'Hermes', 'Dionysus'] },
        { question: 'In Norse myth, what bridge connects Midgard to Asgard?', correct: 'Bifrost', incorrect: ['Yggdrasil', 'Valhalla', 'Gjallarhorn'] },
        { question: 'Who was the Roman counterpart of the Greek goddess Athena?', correct: 'Minerva', incorrect: ['Juno', 'Diana', 'Venus'] },
        { question: 'In Greek mythology, which river of the Underworld caused forgetfulness when drunk?', correct: 'Lethe', incorrect: ['Styx', 'Acheron', 'Phlegethon'] },
        { question: 'Which Aztec feathered serpent deity was associated with wind and learning?', correct: 'Quetzalcoatl', incorrect: ['Tezcatlipoca', 'Huitzilopochtli', 'Tlaloc'] }
    ],
    // Stage 7: History (hard)
    [
        { question: 'In what year did the Western Roman Empire traditionally fall?', correct: '476 AD', incorrect: ['410 AD', '395 AD', '527 AD'] },
        { question: 'Which treaty ended World War I between Germany and the Allied Powers in 1919?', correct: 'Treaty of Versailles', incorrect: ['Treaty of Westphalia', 'Treaty of Tordesillas', 'Treaty of Utrecht'] },
        { question: 'Who was the first Emperor of a unified China?', correct: 'Qin Shi Huang', incorrect: ['Kublai Khan', 'Emperor Wu of Han', 'Sun Yat-sen'] },
        { question: 'Which ancient library was famously located in Ptolemaic Egypt?', correct: 'Library of Alexandria', incorrect: ['Library of Pergamum', 'Library of Celsus', 'House of Wisdom'] },
        { question: 'The Magna Carta was sealed by King John of England in which year?', correct: '1215', incorrect: ['1066', '1348', '1492'] },
        { question: 'Which empire was ruled by Mansa Musa in the 14th century?', correct: 'Mali Empire', incorrect: ['Songhai Empire', 'Ottoman Empire', 'Inca Empire'] },
        { question: 'Which battle in 1815 marked Napoleon Bonaparte’s final defeat?', correct: 'Battle of Waterloo', incorrect: ['Battle of Austerlitz', 'Battle of Trafalgar', 'Battle of Leipzig'] },
        { question: 'Who invented the movable-type printing press in Europe around 1440?', correct: 'Johannes Gutenberg', incorrect: ['Galileo Galilei', 'Leonardo da Vinci', 'Isaac Newton'] },
        { question: 'In which city was the Archduke Franz Ferdinand assassinated in 1914?', correct: 'Sarajevo', incorrect: ['Vienna', 'Belgrade', 'Prague'] }
    ]
];

// ---------------- Run / Stage Flow ----------------
function startRun() {
    Sound.click();
    clearTimeout(mpState.nextTimer);
    stopTimer();

    lives = MAX_LIVES;
    lastRenderedLives = lives;
    score = 0;
    displayedScore = 0;
    streak = 0;
    lastStreakMult = 1;
    bestRunStreak = 0;
    stageIdx = 0;
    stageCorrect = 0;
    questionQueue = [];
    currentQuestion = null;
    fiftyUsed = false;
    skipUsed = false;
    totalCorrectThisRun = 0;
    totalAnsweredThisRun = 0;
    runActive = true;
    isPaused = false;
    awaitingBonus = false;
    runUI.classList.remove('is-paused');
    qCard.classList.remove('q-correct', 'q-wrong', 'q-enter', 'q-skip-out', 'shake');

    if (!mpState.active) {
        stats.played++;
        saveStats();
    }

    startScreen.style.display = 'none';
    runUI.style.display = 'flex';
    runHudPill.style.display = 'inline-flex';
    btnPause.style.display = mpState.active ? 'none' : 'inline-flex';

    btnFifty.disabled = false;
    btnSkip.disabled = false;

    renderLives();
    updateHud();
    renderStageDots();
    feedbackEl.textContent = '';

    beginStage(0);
}

async function beginStage(index) {
    stageIdx = index;
    stageCorrect = 0;

    const stage = STAGES[index];
    stageNumEl.textContent = index + 1;
    renderStageDots();
    updateHud();

    document.getElementById('banner-stage').textContent = `STAGE ${index + 1} OF ${STAGES.length}`;
    document.getElementById('banner-name').textContent = stage.name;
    document.getElementById('banner-diff').textContent =
        `${stage.difficulty.charAt(0).toUpperCase() + stage.difficulty.slice(1)} · Get ${stage.required} correct to advance`;

    if (index > 0) Sound.stageUp();
    stageBanner.classList.add('active');

    stopTimer();
    setQuestionLoading(true);
    setTimeout(() => stageBanner.classList.remove('active'), 1500);

    if (mpState.active) {
        mpLoadStageForPlayer(index);
        return;
    }

    try {
        questionQueue = shuffleArray(await fetchQuestions(stage));
        setQuestionLoading(false);
        nextQuestion();
    } catch (err) {
        console.warn('[Gauntlet] OpenTDB unavailable, using offline question bank:', err);
        questionQueue = buildFallbackStageQuestions(index, Math.random);
        setQuestionLoading(false);
        setFeedback('Using offline trivia bank for this stage.', '');
        nextQuestion();
    }
}

function setQuestionLoading(loading) {
    loadingBox.style.display = loading ? 'flex' : 'none';
    answersGrid.innerHTML = '';
}

// ---------------- Question Rendering & Timer ----------------
function nextQuestion() {
    if (!runActive || isPaused || awaitingBonus) return;

    if (questionQueue.length === 0) {
        if (mpState.active) {
            const cached = mpState.stageCache[stageIdx];
            if (Array.isArray(cached) && cached.length) {
                questionQueue = cached.slice();
            } else {
                questionQueue = buildFallbackStageQuestions(stageIdx, mpState.rng || Math.random);
            }
        } else {
            setQuestionLoading(true);
            fetchQuestions(STAGES[stageIdx])
                .then(qs => {
                    if (!runActive) return;
                    setQuestionLoading(false);
                    questionQueue = shuffleArray(qs);
                    nextQuestion();
                })
                .catch(err => {
                    console.warn('[Gauntlet] Fallback bank used for refill:', err);
                    if (!runActive) return;
                    setQuestionLoading(false);
                    questionQueue = buildFallbackStageQuestions(stageIdx, Math.random);
                    nextQuestion();
                });
            return;
        }
    }

    currentQuestion = questionQueue.shift();
    answeredThisQuestion = false;
    setFeedback('');

    qCard.classList.remove('q-correct', 'q-wrong', 'q-skip-out', 'shake');
    qCategory.textContent = currentQuestion.category;
    const diff = currentQuestion.difficulty;
    qDifficulty.textContent = diff.toUpperCase();
    qDifficulty.className = `diff-${diff}`;

    questionText.textContent = currentQuestion.question;
    replayAnimClass(qCard, 'q-enter');

    answersGrid.innerHTML = '';
    const answers = Array.isArray(currentQuestion.choices) && currentQuestion.choices.length
        ? currentQuestion.choices.slice()
        : shuffleArray([currentQuestion.correct, ...currentQuestion.incorrect]);
    answers.forEach((answerText, idx) => {
        const btn = document.createElement('button');
        btn.className = 'answer-btn' + (isMotionOn() ? ' ans-enter' : '');
        btn.style.setProperty('--i', String(idx));
        btn.dataset.answer = answerText;

        const keycap = document.createElement('span');
        keycap.className = 'answer-keycap';
        keycap.textContent = String(idx + 1);

        const label = document.createElement('span');
        label.textContent = answerText;

        btn.appendChild(keycap);
        btn.appendChild(label);
        btn.onclick = () => handleAnswer(btn, answerText === currentQuestion.correct);
        answersGrid.appendChild(btn);
    });

    startTimer(diff);
}

function startTimer(difficulty, preserveLeft = false) {
    stopTimer();
    if (!preserveLeft) {
        timeTotal = TIME_BY_DIFFICULTY[difficulty] || 20;
        timeLeft = timeTotal;
    }
    updateTimerBar();

    timerInterval = setInterval(() => {
        if (isPaused) return;
        timeLeft -= 0.1;
        updateTimerBar();
        if (timeLeft <= 0) {
            stopTimer();
            handleTimeout();
        }
    }, 100);
}

function stopTimer() {
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
}

function updateTimerBar() {
    const pct = Math.max(0, (timeLeft / timeTotal) * 100);
    timerFill.style.width = pct + '%';
    timerFill.classList.toggle('warning', pct < 50 && pct >= 30);
    timerFill.classList.toggle('danger', pct < 30);
}

// ---------------- Pause Overlay (without leaking question) ----------------
function togglePause(forceState = null) {
    if (mpState.active) return;
    if (!runActive || awaitingBonus) return;
    const next = forceState !== null ? forceState : !isPaused;
    if (next === isPaused) return;

    isPaused = next;
    Sound.click();
    if (isPaused) {
        stopTimer();
        runUI.classList.add('is-paused');
        showModal(pauseModal);
    } else {
        hideModal(pauseModal);
        runUI.classList.remove('is-paused');
        if (!answeredThisQuestion && currentQuestion) {
            startTimer(currentQuestion.difficulty, true);
        }
    }
}

// ---------------- Answering ----------------
function lockAnswers() {
    answersGrid.querySelectorAll('.answer-btn').forEach(b => b.disabled = true);
}

function revealCorrectAnswer() {
    answersGrid.querySelectorAll('.answer-btn').forEach(b => {
        if (b.dataset.answer === currentQuestion.correct) b.classList.add('correct');
    });
}

function triggerShake(el) {
    if (!isMotionOn() || !el) return;
    el.classList.remove('shake');
    void el.offsetWidth;
    el.classList.add('shake');
}

function handleAnswer(btn, isCorrect) {
    if (answeredThisQuestion || !runActive || isPaused || awaitingBonus) return;
    answeredThisQuestion = true;
    stopTimer();
    lockAnswers();
    totalAnsweredThisRun++;

    if (isCorrect) {
        btn.classList.add('correct');
        qCard.classList.add('q-correct');
        Sound.correct();
        totalCorrectThisRun++;
        stageCorrect++;
        streak++;
        bestRunStreak = Math.max(bestRunStreak, streak);

        const stage = STAGES[stageIdx];
        const diffMult = MULT_BY_DIFFICULTY[currentQuestion.difficulty] || 1;
        const streakMult = getStreakMultiplier(streak);
        const basePoints = 100 * diffMult * streakMult;
        const timeBonus = Math.round(Math.max(0, timeLeft)) * diffMult;
        const totalGained = basePoints + timeBonus;
        score += totalGained;
        spawnFloatingScore(btn, `+${totalGained}${streakMult > 1 ? ` · ${streakMult}×` : ''}`);
        setFeedback(`✅ Correct! +${basePoints} pts (${streakMult}×)${timeBonus > 0 ? ` · +${timeBonus} speed` : ''}`, 'good');

        updateHud();
        if (mpState.active) mpReportLocalState(false);
        mpState.nextTimer = setTimeout(() => {
            if (!runActive) return;
            if (stageCorrect >= stage.required) advanceStage();
            else nextQuestion();
        }, 1250);
    } else {
        btn.classList.add('wrong');
        qCard.classList.add('q-wrong');
        revealCorrectAnswer();
        Sound.wrong();
        streak = 0;
        updateHud();
        loseLife('❌ Wrong! Streak reset.');
    }
}

function handleTimeout() {
    if (answeredThisQuestion || !runActive || isPaused) return;
    answeredThisQuestion = true;
    lockAnswers();
    revealCorrectAnswer();
    qCard.classList.add('q-wrong');
    Sound.wrong();
    totalAnsweredThisRun++;
    streak = 0;
    updateHud();
    loseLife("⏰ Time's up! Streak reset.");
}

function loseLife(message) {
    lives = Math.max(0, lives - 1);
    renderLives();
    triggerShake(qCard);
    setFeedback(message, 'bad');

    if (mpState.active) {
        if (mpState.mode === 'coop') {
            mpSend('life_lost', { stage: stageIdx + 1, lives });
        }
        mpReportLocalState(false);
    }

    if (lives <= 0) {
        runActive = false;
        mpState.nextTimer = setTimeout(() => endRun(false), 1150);
    } else {
        mpState.nextTimer = setTimeout(() => nextQuestion(), 1450);
    }
}

// ---------------- Stage Clear Bonus Choice ----------------
function advanceStage() {
    if (stageIdx + 1 >= STAGES.length) {
        runActive = false;
        endRun(true);
        return;
    }
    openStageBonusModal();
}

function openStageBonusModal() {
    awaitingBonus = true;
    stopTimer();
    Sound.stageUp();
    const clearedStage = STAGES[stageIdx];
    bonusSubtitleEl.textContent = `${clearedStage.name} cleared! Pick a reward before Stage ${stageIdx + 2}:`;

    const maxL = getMaxLives();
    const options = [
        {
            icon: 'fa-heart',
            text: lives < maxL ? (mpState.active && mpState.mode === 'coop' ? 'Restore +1 Team Heart' : 'Restore +1 Heart') : '+200 Bonus Points (Full Hearts)',
            apply: () => {
                if (lives < maxL) {
                    lives++;
                    renderLives();
                    if (mpState.active && mpState.mode === 'coop') {
                        mpSend('life_gained', { lives });
                    }
                } else {
                    score += 200;
                }
            }
        },
        {
            icon: 'fa-scissors',
            text: fiftyUsed ? 'Recharge 50/50 Lifeline' : '+150 Bonus Points (50/50 Ready)',
            apply: () => {
                if (fiftyUsed) {
                    fiftyUsed = false;
                    btnFifty.disabled = false;
                } else {
                    score += 150;
                }
            }
        },
        {
            icon: 'fa-forward',
            text: skipUsed ? 'Recharge Skip Lifeline' : '+150 Bonus Points (Skip Ready)',
            apply: () => {
                if (skipUsed) {
                    skipUsed = false;
                    btnSkip.disabled = false;
                } else {
                    score += 150;
                }
            }
        }
    ];

    bonusChoicesEl.innerHTML = '';
    options.forEach((opt, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'bonus-choice-btn';
        btn.style.setProperty('--i', String(i));
        btn.innerHTML = `<span><i class="fa-solid ${opt.icon}"></i>${opt.text}</span><span class="bonus-key">${i + 1}</span>`;
        btn.onclick = () => {
            if (!awaitingBonus) return;
            awaitingBonus = false;
            Sound.click();
            opt.apply();
            updateHud();
            if (mpState.active) mpReportLocalState(false);
            hideModal(stageBonusModal);
            beginStage(stageIdx + 1);
        };
        bonusChoicesEl.appendChild(btn);
    });

    showModal(stageBonusModal);
}

// ---------------- Lifelines ----------------
function useFifty() {
    if (fiftyUsed || answeredThisQuestion || !runActive || isPaused || awaitingBonus || !currentQuestion) return;
    fiftyUsed = true;
    btnFifty.disabled = true;
    Sound.click();

    const wrongButtons = [...answersGrid.querySelectorAll('.answer-btn')]
        .filter(b => b.dataset.answer !== currentQuestion.correct);
    shuffleArray(wrongButtons).slice(0, 2).forEach(b => {
        b.classList.add('eliminated');
        b.disabled = true;
    });
}

function useSkip() {
    if (skipUsed || answeredThisQuestion || !runActive || isPaused || awaitingBonus) return;
    skipUsed = true;
    btnSkip.disabled = true;
    Sound.click();
    setFeedback('⏭ Question skipped — no penalty.');
    if (isMotionOn()) {
        stopTimer();
        replayAnimClass(qCard, 'q-skip-out');
        setTimeout(() => {
            if (runActive && !isPaused && !awaitingBonus) nextQuestion();
        }, 180);
    } else {
        nextQuestion();
    }
}

// ---------------- End of Run ----------------
function endRun(victory) {
    clearTimeout(mpState.nextTimer);
    stopTimer();
    runActive = false;
    isPaused = false;
    awaitingBonus = false;
    runUI.classList.remove('is-paused');
    btnPause.style.display = 'none';

    if (mpState.active) {
        mpHandleLocalEnd(victory);
        return;
    }

    const stageReached = victory ? STAGES.length : stageIdx + 1;
    stats.bestScore = Math.max(stats.bestScore, score);
    stats.bestStage = Math.max(stats.bestStage, stageReached);
    stats.bestStreak = Math.max(stats.bestStreak || 0, bestRunStreak);
    stats.totalCorrect += totalCorrectThisRun;
    stats.totalAnswered += totalAnsweredThisRun;
    saveStats();
    updateStatsBar();

    if (victory) {
        document.getElementById('vic-score').textContent = score;
        document.getElementById('vic-lives').textContent = lives;
        document.getElementById('vic-accuracy').textContent = formatAccuracy();
        document.getElementById('vic-best').textContent = stats.bestScore;
        const newBest = score >= stats.bestScore && score > 0;
        document.getElementById('vic-newbest').style.display = newBest ? 'block' : 'none';
        Sound.win();
        showModal(victoryModal);
        runConfetti();
    } else {
        document.getElementById('go-score').textContent = score;
        document.getElementById('go-stage').textContent = `${stageReached} / ${STAGES.length}`;
        document.getElementById('go-correct').textContent = `${totalCorrectThisRun} of ${totalAnsweredThisRun}`;
        document.getElementById('go-best').textContent = stats.bestScore;
        const newBest = score >= stats.bestScore && score > 0;
        document.getElementById('go-newbest').style.display = newBest ? 'block' : 'none';
        Sound.gameOver();
        showModal(gameoverModal);
    }
}

function backToStart() {
    clearTimeout(mpState.nextTimer);
    stopTimer();
    runActive = false;
    isPaused = false;
    awaitingBonus = false;
    runUI.classList.remove('is-paused');
    hideModal(pauseModal);
    hideModal(stageBonusModal);
    hideModal(gameoverModal);
    hideModal(victoryModal);
    runUI.style.display = 'none';
    runHudPill.style.display = 'none';
    btnPause.style.display = 'none';
    startScreen.style.display = 'flex';
    questionText.textContent = 'Loading...';
}

// ---------------- Rendering Helpers ----------------
function renderLives() {
    const maxL = getMaxLives();
    const existing = livesRow.querySelectorAll('.heart');
    if (existing.length !== maxL) {
        livesRow.innerHTML = '';
        for (let i = 0; i < maxL; i++) {
            const heart = document.createElement('i');
            heart.className = 'fa-solid fa-heart heart' + (i < lives ? '' : ' lost');
            livesRow.appendChild(heart);
        }
        lastRenderedLives = lives;
        return;
    }

    existing.forEach((heart, i) => {
        const shouldBeAlive = i < lives;
        const wasLost = heart.classList.contains('lost');
        heart.classList.remove('heart-break', 'heart-gain');
        if (shouldBeAlive && wasLost) {
            heart.classList.remove('lost');
            if (lives > lastRenderedLives) replayAnimClass(heart, 'heart-gain');
        } else if (!shouldBeAlive && !wasLost) {
            heart.classList.add('lost');
            if (lives < lastRenderedLives) replayAnimClass(heart, 'heart-break');
        }
    });
    lastRenderedLives = lives;
}

function renderStageDots() {
    const existing = stageDots.querySelectorAll('.stage-dot');
    if (existing.length !== STAGES.length) {
        stageDots.innerHTML = '';
        STAGES.forEach((_, i) => {
            const dot = document.createElement('div');
            dot.className = 'stage-dot' + (i < stageIdx ? ' done' : (i === stageIdx ? ' current' : ''));
            stageDots.appendChild(dot);
        });
    } else {
        existing.forEach((dot, i) => {
            const wasDone = dot.classList.contains('done');
            const isDone = i < stageIdx;
            const isCurrent = i === stageIdx;
            dot.classList.toggle('done', isDone);
            dot.classList.toggle('current', isCurrent);
            if (isDone && !wasDone) {
                dot.style.removeProperty('--stage-fill');
                replayAnimClass(dot, 'just-cleared');
            } else if (!isCurrent) {
                dot.style.removeProperty('--stage-fill');
            }
        });
    }
    updateCurrentStageDotFill();
}

function updateCurrentStageDotFill() {
    const currentDot = stageDots.querySelectorAll('.stage-dot')[stageIdx];
    if (!currentDot) return;
    const required = STAGES[stageIdx] ? STAGES[stageIdx].required : 3;
    const ratio = Math.min(1, Math.max(0, stageCorrect / required));
    currentDot.style.setProperty('--stage-fill', String(ratio));
}

function updateHud() {
    animateScoreDisplay(score);
    const mult = getStreakMultiplier(streak);
    streakMultEl.textContent = `${mult}×`;
    streakMultEl.classList.toggle('mult-2', mult === 2);
    streakMultEl.classList.toggle('mult-3', mult >= 3);
    if (mult > lastStreakMult) {
        replayAnimClass(streakMultEl, 'mult-pop');
    }
    lastStreakMult = mult;

    const required = STAGES[stageIdx] ? STAGES[stageIdx].required : 3;
    stageProgressText.textContent = `${stageCorrect}/${required}`;
    updateCurrentStageDotFill();
}

function updateStatsBar() {
    statBestScore.textContent = stats.bestScore;
    statBestStage.textContent = stats.bestStage > 0 ? `${stats.bestStage}/${STAGES.length}` : '–';
}

function formatAccuracy() {
    if (totalAnsweredThisRun === 0) return '0%';
    return Math.round((totalCorrectThisRun / totalAnsweredThisRun) * 100) + '%';
}

function renderStatsModal() {
    document.getElementById('stats-played').textContent = stats.played;
    document.getElementById('stats-best-score').textContent = stats.bestScore;
    document.getElementById('stats-best-stage').textContent = stats.bestStage > 0 ? `${stats.bestStage}/${STAGES.length}` : '–';
    const acc = stats.totalAnswered > 0 ? Math.round((stats.totalCorrect / stats.totalAnswered) * 100) : 0;
    document.getElementById('stats-accuracy').textContent = acc + '%';
    document.getElementById('stats-total-correct').textContent = stats.totalCorrect;
    document.getElementById('stats-best-streak').textContent = stats.bestStreak || 0;
}

// ---------------- Confetti (motion-gated) ----------------
let confettiAnimId = null;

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

    const accent = (window.CG && window.CG.getTheme().accent) || '#e4572e';
    const pieces = Array.from({ length: 120 }, () => ({
        x: Math.random() * width,
        y: Math.random() * height - height,
        size: Math.random() * 10 + 5,
        color: [accent, '#facc15', '#22c55e', '#eab308', '#ef4444', '#a855f7'][Math.floor(Math.random() * 6)],
        speedY: Math.random() * 120 + 80,
        speedX: (Math.random() - 0.5) * 120,
        rotation: Math.random() * 360,
        rotationSpeed: (Math.random() - 0.5) * 360
    }));

    let lastTime = performance.now();

    function draw(now) {
        if (!isMotionOn()) {
            confettiAnimId = null;
            ctx.clearRect(0, 0, width, height);
            return;
        }
        const dt = Math.min(100, now - lastTime) / 1000;
        lastTime = now;
        ctx.clearRect(0, 0, width, height);

        for (const p of pieces) {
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

        if (victoryModal.classList.contains('active')) {
            confettiAnimId = requestAnimationFrame(draw);
        } else {
            confettiAnimId = null;
            ctx.clearRect(0, 0, width, height);
        }
    }

    if (confettiAnimId) cancelAnimationFrame(confettiAnimId);
    confettiAnimId = requestAnimationFrame(draw);
}

// ---------------- Event Wiring & Init ----------------
btnStart.addEventListener('click', startRun);
btnPause.addEventListener('click', () => togglePause());
document.getElementById('btn-resume').addEventListener('click', () => togglePause(false));
document.getElementById('btn-quit-run').addEventListener('click', backToStart);
document.getElementById('btn-play-again-lose').addEventListener('click', () => { hideModal(gameoverModal); startRun(); });
document.getElementById('btn-play-again-vic').addEventListener('click', () => { hideModal(victoryModal); startRun(); });
document.getElementById('btn-close-lose').addEventListener('click', backToStart);
document.getElementById('btn-close-vic').addEventListener('click', backToStart);

btnFifty.addEventListener('click', useFifty);
btnSkip.addEventListener('click', useSkip);

document.getElementById('btn-stats').addEventListener('click', () => { Sound.click(); renderStatsModal(); showModal(statsModal); });
document.getElementById('btn-close-stats').addEventListener('click', () => hideModal(statsModal));
statsModal.addEventListener('click', (e) => { if (e.target === statsModal) hideModal(statsModal); });

document.getElementById('btn-reset-stats').addEventListener('click', () => {
    if (confirm('Reset all Category Gauntlet stats?')) {
        stats = defaultStats();
        saveStats();
        updateStatsBar();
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

    if (e.key === '?' && !runActive) {
        e.preventDefault();
        showModal(helpModal);
        return;
    }

    if (awaitingBonus && ['1', '2', '3'].includes(e.key)) {
        const idx = parseInt(e.key, 10) - 1;
        const btns = bonusChoicesEl.querySelectorAll('.bonus-choice-btn');
        if (btns[idx]) {
            e.preventDefault();
            btns[idx].click();
        }
        return;
    }

    if ((e.key.toLowerCase() === 'p' || e.key === 'Escape') && runActive && !awaitingBonus && !statsModal.classList.contains('active') && !helpModal.classList.contains('active')) {
        e.preventDefault();
        togglePause();
        return;
    }

    if (runActive && !isPaused && !awaitingBonus && !answeredThisQuestion && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = parseInt(e.key, 10) - 1;
        const btns = answersGrid.querySelectorAll('.answer-btn');
        if (btns[idx] && !btns[idx].disabled) {
            e.preventDefault();
            btns[idx].click();
        }
    }
});

// ---------------- Multiplayer (2-4P Host-Authoritative OpenTDB via CGMP) ----------------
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

function buildFallbackStageQuestions(stageIndex, rng) {
    const stage = STAGES[stageIndex] || STAGES[0];
    const bank = FALLBACK_STAGE_QUESTIONS[stageIndex] || FALLBACK_STAGE_QUESTIONS[0];
    return shuffleWithRng(bank, rng).map(q => ({
        question: q.question,
        correct: q.correct,
        incorrect: q.incorrect.slice(),
        choices: shuffleWithRng([q.correct, ...q.incorrect], rng),
        category: stage.name,
        difficulty: stage.difficulty
    }));
}

function mpFetchAuthoritativeStage(stageIndex) {
    if (mpState.stageCache[stageIndex]) {
        return Promise.resolve(mpState.stageCache[stageIndex]);
    }
    if (mpState.stagePromises[stageIndex]) {
        return mpState.stagePromises[stageIndex];
    }

    const stage = STAGES[stageIndex];
    const rng = mpState.rng || Math.random;
    const task = (async () => {
        let qs = [];
        try {
            const fetched = await fetchQuestions(stage, Math.max(stage.required + 4, 8));
            qs = shuffleWithRng(fetched, rng).map(q => ({
                question: q.question,
                correct: q.correct,
                incorrect: q.incorrect.slice(),
                choices: shuffleWithRng([q.correct, ...q.incorrect], rng),
                category: q.category,
                difficulty: q.difficulty
            }));
        } catch (err) {
            console.warn('[Gauntlet MP] OpenTDB fetch failed/rate-limited, using fallback bank:', err);
        }

        if (qs.length < stage.required + 2) {
            const fb = buildFallbackStageQuestions(stageIndex, rng);
            const seen = new Set(qs.map(q => q.question));
            fb.forEach(q => {
                if (!seen.has(q.question)) {
                    qs.push(q);
                    seen.add(q.question);
                }
            });
        }

        mpState.stageCache[stageIndex] = qs;
        if (mpState.active) {
            mpSend('stage_questions', { stageIndex, questions: qs });
        }
        return qs;
    })();

    mpState.stagePromises[stageIndex] = task;
    return task.finally(() => {
        delete mpState.stagePromises[stageIndex];
    });
}

async function mpLoadStageForPlayer(index) {
    mpState.waitingStageIdx = index;
    if (Array.isArray(mpState.stageCache[index]) && mpState.stageCache[index].length) {
        mpState.waitingStageIdx = -1;
        questionQueue = mpState.stageCache[index].slice();
        setQuestionLoading(false);
        nextQuestion();
        return;
    }

    if (mpState.ctx && mpState.ctx.isHost) {
        questionText.textContent = `Loading Stage ${index + 1} questions…`;
        const qs = await mpFetchAuthoritativeStage(index);
        if (!mpState.active || !runActive || stageIdx !== index) return;
        mpState.waitingStageIdx = -1;
        questionQueue = qs.slice();
        setQuestionLoading(false);
        nextQuestion();
    } else {
        questionText.textContent = `Waiting for host to broadcast Stage ${index + 1}…`;
        mpSend('request_stage', { stageIndex: index });
    }
}

function mpTeamScoreTotal() {
    return mpState.playerOrder.reduce((sum, id) => {
        const p = mpState.players[id];
        return sum + (p ? p.score : 0);
    }, 0);
}

function mpRefreshStandings() {
    if (!mpState.active || !window.CGMP || !window.CGMP.isActive()) return;
    const list = mpState.playerOrder.map(id => mpState.players[id]).filter(Boolean);
    list.sort((a, b) => {
        if (mpState.mode === 'versus' && a.alive !== b.alive) return a.alive ? -1 : 1;
        return b.score - a.score;
    });

    const rows = list.map(p => {
        const suffix = mpState.mode === 'coop'
            ? (p.conquered ? ' ★' : ` · S${p.stage}`)
            : (!p.alive ? ' · Out' : (p.conquered ? ' ★' : ` · S${p.stage} ${p.lives}❤`));
        return {
            id: p.id,
            name: p.name,
            value: `${p.score} pts${suffix}`,
            active: p.id === mpState.localId && p.alive && !p.finished,
            dead: Boolean(p.left || (mpState.mode === 'versus' && !p.alive))
        };
    });

    let statusText = '';
    if (mpState.mode === 'coop') {
        statusText = `Team Lives: ${lives}/${mpState.coopMaxLives} · Team: ${mpTeamScoreTotal()} pts`;
    } else {
        const aliveNum = list.filter(p => !p.left && p.alive).length;
        statusText = `Survivors: ${aliveNum}/${list.length} · Stage ${stageIdx + 1}/${STAGES.length}`;
    }

    if (typeof window.CGMP.setStandings === 'function') {
        window.CGMP.setStandings(rows, statusText);
    } else if (typeof window.CGMP.setHud === 'function') {
        const me = rows.find(r => r.id === mpState.localId) || rows[0];
        const opp = rows.find(r => r.id !== mpState.localId) || rows[1];
        window.CGMP.setHud({
            localLabel: me ? me.name : 'You',
            localValue: me ? me.value : '0 pts',
            peerLabel: opp ? opp.name : 'Peer',
            peerValue: opp ? opp.value : '0 pts',
            status: statusText
        });
    }
}

function mpReportLocalState(conqueredFlag = false) {
    if (!mpState.active) return;
    const me = mpState.players[mpState.localId];
    const alive = mpState.mode === 'coop' ? lives > 0 : lives > 0;
    const conquered = Boolean(conqueredFlag || (me && me.conquered));
    const finished = Boolean(!alive || conquered || (me && me.finished));
    if (me) {
        me.score = score;
        me.lives = lives;
        me.stage = conquered ? STAGES.length : (stageIdx + 1);
        me.alive = alive;
        me.conquered = conquered;
        me.finished = finished;
    }
    mpSend('player_state', {
        score,
        lives,
        stage: conquered ? STAGES.length : (stageIdx + 1),
        alive,
        conquered,
        finished
    });
    mpRefreshStandings();
}

function mpFinishCoop(won, reason) {
    if (!mpState.active || mpState.finished) return;
    mpState.finished = true;
    runActive = false;
    stopTimer();
    clearTimeout(mpState.nextTimer);
    hideModal(stageBonusModal);
    lockAnswers();

    const teamScore = mpTeamScoreTotal();
    const ranked = mpState.playerOrder
        .map(id => mpState.players[id])
        .filter(Boolean)
        .sort((a, b) => b.score - a.score);

    if (won) {
        Sound.win();
        runConfetti();
    } else {
        Sound.gameOver();
    }

    window.CGMP.showResult({
        outcome: won ? 'coop-win' : 'coop-loss',
        title: won ? 'Gauntlet Conquered Together!' : 'Team Out of Lives',
        subtitle: reason || (won
            ? `Squad survived all ${STAGES.length} stages with ${lives} shared lives left!`
            : `The squad ran out of shared lives at Stage ${stageIdx + 1}.`),
        stats: [
            { label: 'Team Score', value: `${teamScore} pts` },
            { label: 'Shared Lives', value: `${lives}/${mpState.coopMaxLives}` }
        ].concat(ranked.map(p => ({ label: p.name, value: `${p.score} pts (S${p.stage})` })))
    });
}

function mpCheckFinish() {
    if (!mpState.active || mpState.finished) return;
    const list = mpState.playerOrder.map(id => mpState.players[id]).filter(Boolean);
    const activeNonLeft = list.filter(p => !p.left);

    if (mpState.mode === 'coop') {
        if (lives <= 0) {
            mpFinishCoop(false);
            return;
        }
        if (activeNonLeft.length > 0 && activeNonLeft.every(p => p.conquered)) {
            mpFinishCoop(true);
        }
        return;
    }

    // Versus survival finish logic:
    // End if all non-left players are done (dead or conquered), OR if only 1 survivor remains and nobody conquered.
    const stillPlaying = activeNonLeft.filter(p => p.alive && !p.finished);
    const anyConquered = activeNonLeft.some(p => p.conquered);

    if (stillPlaying.length > 1) return;
    if (stillPlaying.length === 1 && anyConquered) return;

    mpState.finished = true;
    runActive = false;
    stopTimer();
    clearTimeout(mpState.nextTimer);
    hideModal(stageBonusModal);
    lockAnswers();

    const me = mpState.players[mpState.localId] || { score, stage: stageIdx + 1, alive: false, conquered: false };
    const ranked = list.slice().sort((a, b) => {
        if (a.conquered !== b.conquered) return a.conquered ? -1 : 1;
        if (a.alive !== b.alive) return a.alive ? -1 : 1;
        if (b.score !== a.score) return b.score - a.score;
        return b.stage - a.stage;
    });

    let outcome = 'loss';
    let title = `${ranked[0] ? ranked[0].name : 'Rival'} Survives the Gauntlet!`;
    if (stillPlaying.length === 1 && !anyConquered) {
        const survivor = stillPlaying[0];
        if (survivor.id === mpState.localId) {
            outcome = 'win';
            title = 'Last Survivor Standing!';
            Sound.win();
            runConfetti();
        } else {
            outcome = 'loss';
            title = `${survivor.name} is the Last Survivor!`;
            Sound.gameOver();
        }
    } else {
        const top = ranked[0];
        const tiedTop = ranked.filter(p =>
            p.conquered === top.conquered &&
            p.alive === top.alive &&
            p.score === top.score
        );
        if (tiedTop.some(p => p.id === mpState.localId)) {
            if (tiedTop.length === 1) {
                outcome = 'win';
                title = 'Gauntlet Champion!';
                Sound.win();
                runConfetti();
            } else {
                outcome = 'draw';
                title = 'Gauntlet Draw!';
            }
        } else {
            Sound.gameOver();
        }
    }

    window.CGMP.showResult({
        outcome,
        title,
        subtitle: `Your score: ${me.score} pts · Stage ${me.stage}/${STAGES.length}`,
        stats: ranked.map((p, idx) => ({
            label: `#${idx + 1} ${p.name}`,
            value: `${p.score} pts · S${p.stage}${p.conquered ? ' ★' : (!p.alive ? ' ✗' : '')}`
        }))
    });
}

function mpHandleLocalEnd(victory) {
    if (!mpState.active) return;
    mpReportLocalState(Boolean(victory));
    if (mpState.mode === 'coop') {
        if (!victory) {
            mpFinishCoop(false);
        } else {
            feedbackEl.textContent = '🏆 You cleared all 8 stages! Cheering on your squad…';
            feedbackEl.className = 'toast good';
            mpCheckFinish();
        }
        return;
    }

    feedbackEl.textContent = victory
        ? '🏆 All 8 stages conquered! Waiting for other players…'
        : '💀 Out of lives! Watching remaining survivors…';
    feedbackEl.className = victory ? 'toast good' : 'toast bad';
    mpCheckFinish();
}

function mpStartMatch(ctx) {
    stopTimer();
    clearTimeout(mpState.nextTimer);
    hideModal(pauseModal);
    hideModal(stageBonusModal);
    hideModal(gameoverModal);
    hideModal(victoryModal);
    hideModal(statsModal);
    hideModal(helpModal);

    const normPlayers = mpGetNormalizedPlayers(ctx);
    const localId = mpResolveLocalId(ctx);
    const playerCount = (ctx && ctx.playerCount) || normPlayers.length || 2;
    const rng = (ctx && typeof ctx.rng === 'function')
        ? ctx.rng
        : (window.CGMP && typeof window.CGMP.createRng === 'function' ? window.CGMP.createRng((ctx && ctx.seed) || 'gt') : Math.random);

    mpState.active = true;
    mpState.mode = (ctx && ctx.mode) || 'versus';
    mpState.ctx = ctx;
    mpState.rng = rng;
    mpState.localId = localId;
    mpState.players = {};
    mpState.playerOrder = [];
    mpState.stageCache = {};
    mpState.stagePromises = {};
    mpState.waitingStageIdx = -1;
    mpState.coopMaxLives = 3 + playerCount;
    mpState.finished = false;

    const startLives = mpState.mode === 'coop' ? mpState.coopMaxLives : MAX_LIVES;

    normPlayers.forEach(p => {
        mpState.players[p.id] = {
            id: p.id,
            name: p.name,
            score: 0,
            lives: startLives,
            stage: 1,
            alive: true,
            conquered: false,
            finished: false,
            left: false
        };
        mpState.playerOrder.push(p.id);
    });

    lives = startLives;
    lastRenderedLives = lives;
    score = 0;
    displayedScore = 0;
    streak = 0;
    lastStreakMult = 1;
    bestRunStreak = 0;
    stageIdx = 0;
    stageCorrect = 0;
    questionQueue = [];
    currentQuestion = null;
    fiftyUsed = false;
    skipUsed = false;
    totalCorrectThisRun = 0;
    totalAnsweredThisRun = 0;
    runActive = true;
    isPaused = false;
    awaitingBonus = false;
    runUI.classList.remove('is-paused');
    qCard.classList.remove('q-correct', 'q-wrong', 'q-enter', 'q-skip-out', 'shake');

    startScreen.style.display = 'none';
    runUI.style.display = 'flex';
    runHudPill.style.display = 'inline-flex';
    btnPause.style.display = 'none';
    btnFifty.disabled = false;
    btnSkip.disabled = false;

    renderLives();
    updateHud();
    renderStageDots();
    feedbackEl.textContent = '';
    mpRefreshStandings();

    beginStage(0);
}

function mpHandleMessage(type, payload, ctx, fromPeerId) {
    if (!mpState.active || !payload) return;
    const senderId = mpResolveSenderId(fromPeerId, ctx);
    const sender = mpState.players[senderId];

    if (type === 'stage_questions') {
        const sIdx = Number(payload.stageIndex);
        if (!Number.isInteger(sIdx) || !Array.isArray(payload.questions) || !payload.questions.length) return;
        mpState.stageCache[sIdx] = payload.questions;
        if (mpState.waitingStageIdx === sIdx && runActive && stageIdx === sIdx) {
            mpState.waitingStageIdx = -1;
            questionQueue = payload.questions.slice();
            setQuestionLoading(false);
            nextQuestion();
        }
        return;
    }

    if (type === 'request_stage') {
        if (mpState.ctx && mpState.ctx.isHost) {
            const sIdx = Number(payload.stageIndex);
            if (!Number.isInteger(sIdx) || sIdx < 0 || sIdx >= STAGES.length) return;
            if (mpState.stageCache[sIdx]) {
                mpSend('stage_questions', { stageIndex: sIdx, questions: mpState.stageCache[sIdx] });
            } else {
                mpFetchAuthoritativeStage(sIdx);
            }
        }
        return;
    }

    if (type === 'life_lost' && mpState.mode === 'coop' && !mpState.finished) {
        lives = Math.max(0, lives - 1);
        renderLives();
        triggerShake(qCard);
        const who = sender ? sender.name : 'Teammate';
        feedbackEl.textContent = `💔 ${who} lost a shared team life! (${lives} left)`;
        feedbackEl.className = 'toast bad';
        mpRefreshStandings();
        if (lives <= 0) {
            mpFinishCoop(false, `${who} lost the final shared team life!`);
        }
        return;
    }

    if (type === 'life_gained' && mpState.mode === 'coop' && !mpState.finished) {
        lives = Math.min(mpState.coopMaxLives, lives + 1);
        renderLives();
        const who = sender ? sender.name : 'Teammate';
        feedbackEl.textContent = `❤️ ${who} restored +1 shared team heart! (${lives}/${mpState.coopMaxLives})`;
        feedbackEl.className = 'toast good';
        mpRefreshStandings();
        return;
    }

    if (type === 'player_state') {
        if (!mpState.players[senderId]) {
            mpState.players[senderId] = {
                id: senderId,
                name: (ctx && ctx.peerPlayer && ctx.peerPlayer.name) || 'Player',
                score: 0,
                lives: MAX_LIVES,
                stage: 1,
                alive: true,
                conquered: false,
                finished: false,
                left: false
            };
            mpState.playerOrder.push(senderId);
        }
        const p = mpState.players[senderId];
        p.score = Number(payload.score) || 0;
        p.lives = Number(payload.lives) || 0;
        p.stage = Number(payload.stage) || 1;
        p.alive = Boolean(payload.alive);
        p.conquered = Boolean(payload.conquered);
        p.finished = Boolean(payload.finished);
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
            mpState.players[id].alive = false;
            mpState.players[id].finished = true;
        }
    });
    mpRefreshStandings();

    const aliveNonLeft = mpState.playerOrder.filter(id => mpState.players[id] && !mpState.players[id].left);
    if (aliveNonLeft.length < 2 && !mpState.finished) {
        if (mpState.mode === 'coop') {
            mpFinishCoop(false, 'All teammates disconnected from the gauntlet.');
        } else {
            mpState.finished = true;
            runActive = false;
            stopTimer();
            clearTimeout(mpState.nextTimer);
            window.CGMP.showResult({
                outcome: 'win',
                title: 'Victory by Disconnect',
                subtitle: `All other contenders left. Your score: ${score} pts (Stage ${stageIdx + 1}).`,
                stats: [{ label: 'Your Score', value: `${score} pts` }]
            });
        }
        return;
    }
    mpCheckFinish();
}

function mpExitMatch() {
    clearTimeout(mpState.nextTimer);
    mpState.active = false;
    mpState.ctx = null;
    mpState.rng = null;
    mpState.players = {};
    mpState.playerOrder = [];
    mpState.stageCache = {};
    mpState.stagePromises = {};
    mpState.waitingStageIdx = -1;
    mpState.finished = false;
    lives = MAX_LIVES;
    backToStart();
    renderLives();
}

if (window.CGMP && typeof window.CGMP.register === 'function') {
    window.CGMP.register({
        id: 'gauntlet',
        name: 'Category Gauntlet',
        href: 'wordGames/gauntlet.html',
        maxPlayers: 4,
        modes: [
            {
                id: 'versus',
                label: '2-4P Trivia Survival',
                desc: 'Same OpenTDB stages! Last survivor or highest score wins.'
            },
            {
                id: 'coop',
                label: '2-4P Co-op Shared Lives',
                desc: 'Shared squad hearts — survive all 8 trivia stages together!'
            }
        ],
        onStart: mpStartMatch,
        onMessage: mpHandleMessage,
        onPeerLeave: mpHandlePeerLeave,
        onExit: mpExitMatch
    });
}

renderStagePreview();
updateStatsBar();
renderLives();
renderStageDots();
