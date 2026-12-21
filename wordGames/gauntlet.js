// ============================================================
//  Category Gauntlet — survive escalating trivia categories
//  Powered by Open Trivia DB (https://opentdb.com)
// ============================================================

const API_BASE = 'https://opentdb.com';

// ---------------- i18n Helpers ----------------
function i18nT(key, fallback, params) {
    if (window.CGI18n && typeof window.CGI18n.t === 'function') {
        return window.CGI18n.t(key, fallback, params);
    }
    if (!params) return fallback;
    return String(fallback).replace(/\{([a-zA-Z0-9_.-]+)\}/g, (m, k) => (params[k] !== undefined ? String(params[k]) : m));
}

function getStageName(stage) {
    return i18nT(`gt.stage.${stage.id}`, stage.name);
}

function getDiffLabel(diff) {
    const cap = diff.charAt(0).toUpperCase() + diff.slice(1);
    return i18nT(`gt.diff.${diff}`, cap);
}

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
    try { localStorage.setItem(STORAGE_HUB_BEST, String(Math.max(0, Number(val) || 0))); } catch (e) { /* ignore */ }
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
const stageHudChip = document.getElementById('stage-hud-chip');
const goalHudChip = document.getElementById('goal-hud-chip');
let stageNumEl = document.getElementById('stage-num');
let stageProgressText = document.getElementById('stage-progress-text');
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
        card.innerHTML = `
            <div class="sp-head">
                <span>${i18nT('gt.stageCardHead', 'Stage {n} · {req}Q', { n: idx + 1, req: st.required })}</span>
                <span class="sp-diff ${st.difficulty}">${getDiffLabel(st.difficulty)}</span>
            </div>
            <div class="sp-name">${getStageName(st)}</div>
        `;
        stagePreviewGrid.appendChild(card);
    });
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

async function fetchQuestions(stage) {
    const amount = stage.required + 3;
    let url = `${API_BASE}/api.php?amount=${amount}&category=${stage.id}&difficulty=${stage.difficulty}&type=multiple`;
    if (sessionToken) url += `&token=${encodeURIComponent(sessionToken)}`;

    let data;
    try {
        const res = await fetch(url);
        data = await res.json();
    } catch (err) {
        throw new Error(i18nT('gt.netError', 'Network error while fetching questions.'));
    }

    if ((data.response_code === 3 || data.response_code === 4)) {
        sessionToken = null;
        await ensureToken();
        url = `${API_BASE}/api.php?amount=${amount}&category=${stage.id}&difficulty=${stage.difficulty}&type=multiple`;
        if (sessionToken) url += `&token=${encodeURIComponent(sessionToken)}`;
        const retryRes = await fetch(url);
        data = await retryRes.json();
    }

    if (data.response_code !== 0 || !Array.isArray(data.results) || data.results.length === 0) {
        throw new Error(i18nT('gt.noQuestions', 'No questions available (code {code}).', { code: data.response_code }));
    }

    return data.results.map(q => ({
        question: decodeHtml(q.question),
        correct: decodeHtml(q.correct_answer),
        incorrect: q.incorrect_answers.map(decodeHtml),
        category: decodeHtml(q.category),
        difficulty: q.difficulty
    }));
}

// ---------------- Run / Stage Flow ----------------
function startRun() {
    Sound.click();

    lives = MAX_LIVES;
    score = 0;
    streak = 0;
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

    stats.played++;
    saveStats();

    startScreen.style.display = 'none';
    runUI.style.display = 'flex';
    runHudPill.style.display = 'inline-flex';
    btnPause.style.display = 'inline-flex';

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
    renderStageDots();
    updateHud();

    document.getElementById('banner-stage').textContent = i18nT('gt.bannerStage', 'STAGE {n} OF {total}', {
        n: index + 1,
        total: STAGES.length
    });
    document.getElementById('banner-name').textContent = getStageName(stage);
    document.getElementById('banner-diff').textContent = i18nT('gt.bannerDiff', '{diff} · Get {req} correct to advance', {
        diff: getDiffLabel(stage.difficulty),
        req: stage.required
    });

    if (index > 0) Sound.stageUp();
    stageBanner.classList.add('active');

    stopTimer();
    setQuestionLoading(true);
    setTimeout(() => stageBanner.classList.remove('active'), 1500);

    try {
        questionQueue = shuffleArray(await fetchQuestions(stage));
        setQuestionLoading(false);
        nextQuestion();
    } catch (err) {
        console.error(err);
        setQuestionLoading(false);
        questionText.textContent = i18nT('gt.loadFailTitle', 'Could not load questions.');
        feedbackEl.textContent = i18nT('gt.loadFailDetail', '⚠ {msg} Check your connection and try again.', { msg: err.message });
        feedbackEl.className = 'toast bad';
        runActive = false;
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
        setQuestionLoading(true);
        fetchQuestions(STAGES[stageIdx])
            .then(qs => {
                setQuestionLoading(false);
                questionQueue = shuffleArray(qs);
                nextQuestion();
            })
            .catch(err => {
                console.error(err);
                setQuestionLoading(false);
                feedbackEl.textContent = i18nT('gt.loadMoreFail', '⚠ Could not load more questions.');
                feedbackEl.className = 'toast bad';
                endRun(false);
            });
        return;
    }

    currentQuestion = questionQueue.shift();
    answeredThisQuestion = false;
    feedbackEl.textContent = '';
    feedbackEl.className = 'toast';

    qCategory.textContent = currentQuestion.category;
    const diff = currentQuestion.difficulty;
    qDifficulty.textContent = getDiffLabel(diff).toUpperCase();
    qDifficulty.className = `diff-${diff}`;

    questionText.textContent = currentQuestion.question;

    answersGrid.innerHTML = '';
    const answers = shuffleArray([currentQuestion.correct, ...currentQuestion.incorrect]);
    answers.forEach((answerText, idx) => {
        const btn = document.createElement('button');
        btn.className = 'answer-btn';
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
    timerFill.classList.toggle('danger', pct < 30);
}

// ---------------- Pause Overlay (without leaking question) ----------------
function togglePause(forceState = null) {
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
        score += basePoints + timeBonus;
        const speedStr = timeBonus > 0
            ? i18nT('gt.feedbackSpeed', ' · +{bonus} speed', { bonus: timeBonus })
            : '';
        feedbackEl.textContent = i18nT('gt.feedbackCorrect', '✅ Correct! +{base} pts ({mult}×){speed}', {
            base: basePoints,
            mult: streakMult,
            speed: speedStr
        });
        feedbackEl.className = 'toast good';

        updateHud();
        setTimeout(() => {
            if (!runActive) return;
            if (stageCorrect >= stage.required) advanceStage();
            else nextQuestion();
        }, 1250);
    } else {
        btn.classList.add('wrong');
        revealCorrectAnswer();
        Sound.wrong();
        streak = 0;
        updateHud();
        loseLife(i18nT('gt.feedbackWrong', '❌ Wrong! Streak reset.'));
    }
}

function handleTimeout() {
    if (answeredThisQuestion || !runActive || isPaused) return;
    answeredThisQuestion = true;
    lockAnswers();
    revealCorrectAnswer();
    Sound.wrong();
    totalAnsweredThisRun++;
    streak = 0;
    updateHud();
    loseLife(i18nT('gt.feedbackTimeout', "⏰ Time's up! Streak reset."));
}

function loseLife(message) {
    lives--;
    renderLives();
    triggerShake(qCard);
    feedbackEl.textContent = message;
    feedbackEl.className = 'toast bad';

    if (lives <= 0) {
        runActive = false;
        setTimeout(() => endRun(false), 1150);
    } else {
        setTimeout(() => nextQuestion(), 1450);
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

function renderStageBonusModal() {
    const clearedStage = STAGES[stageIdx];
    bonusSubtitleEl.textContent = i18nT('gt.bonusSub', '{stage} cleared! Pick a reward before Stage {next}:', {
        stage: getStageName(clearedStage),
        next: stageIdx + 2
    });

    const options = [
        {
            icon: 'fa-heart',
            text: lives < MAX_LIVES
                ? i18nT('gt.bonusHeart', 'Restore +1 Heart')
                : i18nT('gt.bonusHeartFull', '+200 Bonus Points (Full Hearts)'),
            apply: () => {
                if (lives < MAX_LIVES) {
                    lives++;
                    renderLives();
                } else {
                    score += 200;
                }
            }
        },
        {
            icon: 'fa-scissors',
            text: fiftyUsed
                ? i18nT('gt.bonusFifty', 'Recharge 50/50 Lifeline')
                : i18nT('gt.bonusFiftyReady', '+150 Bonus Points (50/50 Ready)'),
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
            text: skipUsed
                ? i18nT('gt.bonusSkip', 'Recharge Skip Lifeline')
                : i18nT('gt.bonusSkipReady', '+150 Bonus Points (Skip Ready)'),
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
        btn.innerHTML = `<span><i class="fa-solid ${opt.icon}"></i>${opt.text}</span><span class="bonus-key">${i + 1}</span>`;
        btn.onclick = () => {
            if (!awaitingBonus) return;
            awaitingBonus = false;
            Sound.click();
            opt.apply();
            updateHud();
            hideModal(stageBonusModal);
            beginStage(stageIdx + 1);
        };
        bonusChoicesEl.appendChild(btn);
    });
}

function openStageBonusModal() {
    awaitingBonus = true;
    stopTimer();
    Sound.stageUp();
    renderStageBonusModal();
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
    feedbackEl.textContent = i18nT('gt.feedbackSkip', '⏭ Question skipped — no penalty.');
    feedbackEl.className = 'toast';
    nextQuestion();
}

// ---------------- End of Run ----------------
function endRun(victory) {
    stopTimer();
    runActive = false;
    isPaused = false;
    awaitingBonus = false;
    runUI.classList.remove('is-paused');
    btnPause.style.display = 'none';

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
        document.getElementById('go-correct').textContent = i18nT('gt.correctOf', '{correct} of {total}', {
            correct: totalCorrectThisRun,
            total: totalAnsweredThisRun
        });
        document.getElementById('go-best').textContent = stats.bestScore;
        const newBest = score >= stats.bestScore && score > 0;
        document.getElementById('go-newbest').style.display = newBest ? 'block' : 'none';
        Sound.gameOver();
        showModal(gameoverModal);
    }
}

function backToStart() {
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
    questionText.textContent = i18nT('gt.loadingShort', 'Loading...');
}

// ---------------- Rendering Helpers ----------------
function renderLives() {
    livesRow.innerHTML = '';
    for (let i = 0; i < MAX_LIVES; i++) {
        const heart = document.createElement('i');
        heart.className = 'fa-solid fa-heart heart' + (i < lives ? '' : ' lost');
        livesRow.appendChild(heart);
    }
}

function renderStageDots() {
    stageDots.innerHTML = '';
    STAGES.forEach((_, i) => {
        const dot = document.createElement('div');
        dot.className = 'stage-dot' + (i < stageIdx ? ' done' : (i === stageIdx ? ' current' : ''));
        stageDots.appendChild(dot);
    });
}

function updateHud() {
    scoreVal.textContent = String(score);
    streakMultEl.textContent = `${getStreakMultiplier(streak)}×`;
    const required = STAGES[stageIdx] ? STAGES[stageIdx].required : 3;
    if (stageHudChip) {
        stageHudChip.innerHTML = i18nT('gt.stageHud', 'Stage <strong id="stage-num">{num}</strong>/{total}', {
            num: stageIdx + 1,
            total: STAGES.length
        });
        stageNumEl = document.getElementById('stage-num');
    } else if (stageNumEl) {
        stageNumEl.textContent = String(stageIdx + 1);
    }
    if (goalHudChip) {
        goalHudChip.innerHTML = i18nT('gt.goalHud', 'Goal <strong id="stage-progress-text">{done}/{req}</strong>', {
            done: stageCorrect,
            req: required
        });
        stageProgressText = document.getElementById('stage-progress-text');
    } else if (stageProgressText) {
        stageProgressText.textContent = `${stageCorrect}/${required}`;
    }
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
    if (confirm(i18nT('gt.resetConfirm', 'Reset all Category Gauntlet stats?'))) {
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

if (window.CGI18n) {
    if (typeof window.CGI18n.renderEnContentBadge === 'function') {
        window.CGI18n.renderEnContentBadge({
            target: '#en-badge-slot',
            key: 'gt.enBadge',
            text: 'Pitanja na engleskom · UI na bosanskom'
        });
    }
    if (typeof window.CGI18n.onLangChange === 'function') {
        window.CGI18n.onLangChange(() => {
            renderStagePreview();
            updateHud();
            if (currentQuestion) {
                qDifficulty.textContent = getDiffLabel(currentQuestion.difficulty).toUpperCase();
            }
            if (awaitingBonus && stageBonusModal.classList.contains('active')) {
                renderStageBonusModal();
            }
            if (gameoverModal.classList.contains('active')) {
                document.getElementById('go-correct').textContent = i18nT('gt.correctOf', '{correct} of {total}', {
                    correct: totalCorrectThisRun,
                    total: totalAnsweredThisRun
                });
            }
        });
    }
}

renderStagePreview();
updateStatsBar();
renderLives();
renderStageDots();
