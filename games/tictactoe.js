// --- Tic-Tac-Toe Engine + Fullscreen CG Shell Integration ---
const EMPTY = '';
const X = 'X';
const O = 'O';

const STATS_KEY = 'tictactoe_stats';
const WINS_KEY = 'tictactoe_wins';
const AUTOSAVE_KEY = 'tictactoe_autosave';

const WIN_LINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
];

const PUZZLES = [
    {
        name: "Win in 1 - Top Row Finish",
        board: [X, X, EMPTY, O, O, EMPTY, EMPTY, EMPTY, EMPTY],
        solution: 2,
        player: X
    },
    {
        name: "Win in 1 - Diagonal Finish",
        board: [X, O, EMPTY, EMPTY, X, O, EMPTY, EMPTY, EMPTY],
        solution: 8,
        player: X
    },
    {
        name: "Win in 1 - Middle Column",
        board: [O, X, EMPTY, EMPTY, X, O, EMPTY, EMPTY, EMPTY],
        solution: 7,
        player: X
    },
    {
        name: "Win in 1 - Bottom Row",
        board: [EMPTY, O, EMPTY, O, EMPTY, EMPTY, X, X, EMPTY],
        solution: 8,
        player: X
    },
    {
        name: "Win in 1 - Right Column",
        board: [O, EMPTY, X, EMPTY, O, X, EMPTY, EMPTY, EMPTY],
        solution: 8,
        player: X
    }
];

// --- Game State ---
let board = Array(9).fill(EMPTY);
let currentPlayer = X;
let gameMode = 'ai'; // 'ai', '2p', 'puzzle'
let variant = 'classic'; // 'classic' | 'infinite'
let aiDifficulty = 3;
let gameOver = false;
let winningLine = null;
let hintCell = null;
let moveLog = [];
let undoStack = [];
let xQueue = [];
let oQueue = [];
let currentPuzzleIdx = 0;
let isAiThinking = false;
let aiTimeoutId = null;

// --- Multiplayer State (declared before boot calls) ---
let mpState = {
    mode: '1v1',
    localMark: X,
    coopTurnIndex: 0,
    round: 1,
    targetWins: 2,
    localWins: 0,
    peerWins: 0,
    coopWins: 0,
    coopLosses: 0,
    roundTimer: null
};

// --- DOM References ---
const boardEl = document.getElementById('board');
const winLinePath = document.getElementById('win-line-path');
const statusEl = document.getElementById('status');
const moveLogEl = document.getElementById('move-log');
const diffSlider = document.getElementById('difficulty-slider');
const diffVal = document.getElementById('diff-val');
const btnVsAi = document.getElementById('btn-vs-ai');
const btn2p = document.getElementById('btn-2p');
const btnPuzzles = document.getElementById('btn-puzzles');
const btnVarClassic = document.getElementById('btn-var-classic');
const btnVarInfinite = document.getElementById('btn-var-infinite');
const variantBar = document.getElementById('variant-bar');
const variantNote = document.getElementById('variant-note');
const puzzlePanel = document.getElementById('puzzle-panel');
const puzzleDesc = document.getElementById('puzzle-desc');
const scoreWins = document.getElementById('score-wins');
const scoreLosses = document.getElementById('score-losses');
const scoreDraws = document.getElementById('score-draws');
const scoreStreak = document.getElementById('score-streak');
const hudWldEl = document.getElementById('hud-wld');
const hudStreakEl = document.getElementById('hud-streak');
const btnUndo = document.getElementById('btn-undo');
const btnHint = document.getElementById('btn-hint');
const statsOverlay = document.getElementById('stats-overlay');
const helpOverlay = document.getElementById('help-overlay');
const fxLayer = document.getElementById('fx-layer');

// --- Shell & SFX Helpers ---
function playSfx(name, opts) {
    if (window.CG && typeof window.CG.sfx === 'function') {
        window.CG.sfx(name, opts);
    }
}

function showToast(msg, icon) {
    if (window.CG && typeof window.CG.toast === 'function') {
        window.CG.toast(msg, icon);
    }
}

function isMotionOn() {
    if (window.CG && typeof window.CG.getTheme === 'function') {
        return window.CG.getTheme().motion === 'on';
    }
    return true;
}

function spawnConfetti() {
    if (!isMotionOn() || !fxLayer) return;
    const rect = boardEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const accent = window.CG ? window.CG.getTheme().accent : '#e4572e';
    const colors = [accent, '#2e9e4f', '#f4b942', '#60a5fa'];
    for (let i = 0; i < 24; i++) {
        const c = document.createElement('div');
        c.className = 'cg-confetti';
        c.style.left = `${cx}px`;
        c.style.top = `${cy}px`;
        c.style.background = colors[i % colors.length];
        const angle = Math.random() * Math.PI * 2;
        const dist = 50 + Math.random() * 140;
        const rot = (Math.random() - 0.5) * 360;
        fxLayer.appendChild(c);
        c.animate(
            [
                { transform: 'translate(-50%, -50%) scale(1) rotate(0deg)', opacity: 1 },
                { transform: `translate(calc(-50% + ${Math.cos(angle) * dist}px), calc(-50% + ${Math.sin(angle) * dist}px)) scale(0.35) rotate(${rot}deg)`, opacity: 0 }
            ],
            { duration: 680 + Math.random() * 220, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' }
        ).onfinish = () => c.remove();
    }
}

// --- Scoreboard Persistence ---
function loadStats() {
    try {
        const parsed = JSON.parse(localStorage.getItem(STATS_KEY));
        return {
            wins: Number(parsed && parsed.wins) || 0,
            losses: Number(parsed && parsed.losses) || 0,
            draws: Number(parsed && parsed.draws) || 0,
            winStreak: Number(parsed && parsed.winStreak) || 0,
            bestStreak: Number(parsed && parsed.bestStreak) || 0
        };
    } catch (e) {
        return { wins: 0, losses: 0, draws: 0, winStreak: 0, bestStreak: 0 };
    }
}

function saveStats(stats) {
    try {
        localStorage.setItem(STATS_KEY, JSON.stringify(stats));
        localStorage.setItem(WINS_KEY, String(Number(stats.wins) || 0));
    } catch (e) { /* ignore */ }
}

function updateScoreboard() {
    const stats = loadStats();
    try {
        localStorage.setItem(WINS_KEY, String(stats.wins));
    } catch (e) { /* ignore */ }
    scoreWins.textContent = stats.wins;
    scoreLosses.textContent = stats.losses;
    scoreDraws.textContent = stats.draws;
    scoreStreak.textContent = stats.bestStreak;
    hudWldEl.textContent = `${stats.wins}/${stats.losses}/${stats.draws}`;
    hudStreakEl.textContent = String(stats.winStreak);
}

// --- Strike-Through SVG ---
function renderWinLine() {
    if (!winningLine) {
        winLinePath.classList.remove('active');
        winLinePath.style.strokeDasharray = '';
        winLinePath.style.strokeDashoffset = '';
        return;
    }
    const startIdx = winningLine[0];
    const endIdx = winningLine[2];
    const coord = (idx) => ({
        x: (idx % 3) * 100 + 50,
        y: Math.floor(idx / 3) * 100 + 50
    });
    const p1 = coord(startIdx);
    const p2 = coord(endIdx);
    winLinePath.setAttribute('x1', String(p1.x));
    winLinePath.setAttribute('y1', String(p1.y));
    winLinePath.setAttribute('x2', String(p2.x));
    winLinePath.setAttribute('y2', String(p2.y));
    winLinePath.classList.add('active');

    const len = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    if (isMotionOn()) {
        winLinePath.style.strokeDasharray = `${len}`;
        winLinePath.style.strokeDashoffset = `${len}`;
        winLinePath.getBoundingClientRect();
        winLinePath.style.transition = 'stroke-dashoffset 0.32s ease-out';
        winLinePath.style.strokeDashoffset = '0';
    } else {
        winLinePath.style.transition = 'none';
        winLinePath.style.strokeDasharray = '';
        winLinePath.style.strokeDashoffset = '';
    }
}

// --- Board Rendering ---
function renderBoard() {
    if (boardEl.children.length !== 9) {
        boardEl.innerHTML = '';
        for (let i = 0; i < 9; i++) {
            const cell = document.createElement('div');
            cell.className = 'cell';
            cell.dataset.index = i;
            cell.addEventListener('click', () => handleCellClick(i));
            boardEl.appendChild(cell);
        }
    }

    let fadingIdx = -1;
    if (variant === 'infinite' && gameMode !== 'puzzle' && !gameOver) {
        const activeQ = currentPlayer === X ? xQueue : oQueue;
        if (activeQ.length >= 3) fadingIdx = activeQ[0];
    }

    for (let i = 0; i < 9; i++) {
        const cell = boardEl.children[i];
        const val = board[i];

        cell.className = 'cell';
        if (val !== EMPTY) cell.classList.add('filled');
        if (winningLine && winningLine.includes(i)) cell.classList.add('winning');
        if (hintCell === i) cell.classList.add('hint-cell');
        if (fadingIdx === i) cell.classList.add('fading-mark');

        let markEl = cell.querySelector('.mark');
        if (val !== EMPTY) {
            if (!markEl) {
                markEl = document.createElement('span');
                cell.appendChild(markEl);
            }
            markEl.className = `mark ${val === X ? 'mark-x' : 'mark-o'}`;
            markEl.textContent = val === X ? '✕' : '◯';
        } else if (markEl) {
            markEl.remove();
        }
    }

    renderWinLine();
}

// --- Win Detection ---
function checkWinner(b) {
    for (const line of WIN_LINES) {
        const [a, c, d] = line;
        if (b[a] !== EMPTY && b[a] === b[c] && b[a] === b[d]) {
            return { winner: b[a], line };
        }
    }
    return null;
}

function isBoardFull(b) {
    return b.every(cell => cell !== EMPTY);
}

// --- Undo Snapshots ---
function cloneSnapshot() {
    return {
        board: [...board],
        currentPlayer,
        gameOver,
        winningLine: winningLine ? [...winningLine] : null,
        moveLog: [...moveLog],
        xQueue: [...xQueue],
        oQueue: [...oQueue]
    };
}

function restoreSnapshot(snap) {
    board = [...snap.board];
    currentPlayer = snap.currentPlayer;
    gameOver = snap.gameOver;
    winningLine = snap.winningLine ? [...snap.winningLine] : null;
    moveLog = [...snap.moveLog];
    xQueue = [...snap.xQueue];
    oQueue = [...snap.oQueue];
    hintCell = null;
}

function updateActionButtons() {
    const mpOn = window.CGMP && CGMP.isActive();
    btnUndo.disabled = mpOn || undoStack.length === 0 || isAiThinking;
    btnHint.disabled = mpOn || gameOver || isAiThinking || (gameMode === 'ai' && currentPlayer !== X);
}

// --- Game Flow ---
function initBoard(customBoard = null) {
    if (aiTimeoutId) {
        clearTimeout(aiTimeoutId);
        aiTimeoutId = null;
    }
    board = customBoard ? [...customBoard] : Array(9).fill(EMPTY);
    currentPlayer = X;
    gameOver = false;
    winningLine = null;
    hintCell = null;
    moveLog = [];
    undoStack = [];
    xQueue = [];
    oQueue = [];
    isAiThinking = false;
    renderLog();
    renderBoard();
    updateStatus();
    updateActionButtons();
}

function handleCellClick(i) {
    if (gameOver || isAiThinking) return;
    if (board[i] !== EMPTY) return;
    if (window.CGMP && CGMP.isActive()) {
        if (!mpCanLocalMove()) {
            showToast("Wait for your turn!", 'fa-hourglass-half');
            return;
        }
        makeMove(i, currentPlayer);
        CGMP.send('move', { cell: i, player: board[i] });
        return;
    }
    if (gameMode === 'ai' && currentPlayer !== X) return;

    makeMove(i, currentPlayer);
}

function makeMove(i, player) {
    undoStack.push(cloneSnapshot());
    hintCell = null;

    let vanished = false;
    if (variant === 'infinite' && gameMode !== 'puzzle') {
        const q = player === X ? xQueue : oQueue;
        if (q.length >= 3) {
            const oldestIdx = q.shift();
            board[oldestIdx] = EMPTY;
            vanished = true;
        }
        q.push(i);
    }

    board[i] = player;
    moveLog.push({ player, pos: i });
    renderLog();
    playSfx(vanished ? 'move' : 'pop');
    renderBoard();

    const result = checkWinner(board);
    if (result) {
        gameOver = true;
        winningLine = result.line;
        renderBoard();
        handleGameEnd(result.winner);
        updateActionButtons();
        return;
    }

    if (variant === 'classic' && isBoardFull(board)) {
        gameOver = true;
        handleGameEnd(null);
        updateActionButtons();
        return;
    }

    if (gameMode === 'puzzle') {
        gameOver = true;
        statusEl.textContent = "Incorrect! Try Again (Undo or Retry).";
        playSfx('fail');
        updateActionButtons();
        return;
    }

    currentPlayer = currentPlayer === X ? O : X;
    updateStatus();
    updateActionButtons();
    autoSaveGame();

    if (gameMode === 'ai' && currentPlayer === O && !gameOver) {
        const mpOn = window.CGMP && CGMP.isActive();
        if (!mpOn || CGMP.isHost()) {
            isAiThinking = true;
            updateActionButtons();
            statusEl.textContent = "AI Thinking...";
            aiTimeoutId = setTimeout(triggerAiMove, 320);
        } else {
            statusEl.textContent = "AI Thinking...";
        }
    }
    if (window.CGMP && CGMP.isActive()) mpRefreshHud();
}

function handleGameEnd(winner) {
    if (window.CGMP && CGMP.isActive()) {
        mpHandleRoundEnd(winner);
        return;
    }
    const stats = loadStats();

    if (winner === null) {
        statusEl.textContent = "Draw!";
        playSfx('click');
        stats.draws++;
    } else if (gameMode === 'ai') {
        if (winner === X) {
            statusEl.textContent = "You Win!";
            playSfx('win');
            stats.wins++;
            stats.winStreak++;
            if (stats.winStreak > stats.bestStreak) stats.bestStreak = stats.winStreak;
            spawnConfetti();
        } else {
            statusEl.textContent = "AI Wins!";
            playSfx('fail');
            stats.losses++;
            stats.winStreak = 0;
        }
    } else if (gameMode === 'puzzle') {
        if (winner === X) {
            statusEl.textContent = "Puzzle Solved!";
            playSfx('win');
            stats.wins++;
            stats.winStreak++;
            if (stats.winStreak > stats.bestStreak) stats.bestStreak = stats.winStreak;
            spawnConfetti();
        } else {
            statusEl.textContent = "Incorrect! Try Again.";
            playSfx('fail');
        }
    } else {
        statusEl.textContent = `${winner} Wins!`;
        playSfx('win');
        if (winner === X) {
            stats.wins++;
            stats.winStreak++;
            if (stats.winStreak > stats.bestStreak) stats.bestStreak = stats.winStreak;
        } else {
            stats.losses++;
            stats.winStreak = 0;
        }
        spawnConfetti();
    }

    saveStats(stats);
    updateScoreboard();
    autoSaveGame();
}

function updateStatus() {
    if (gameOver) return;

    if (gameMode === 'ai') {
        statusEl.textContent = currentPlayer === X ? "Your Turn (X)" : "AI Thinking...";
    } else if (gameMode === 'puzzle') {
        statusEl.textContent = currentPlayer === X ? "Find the Winning Move (X)" : "O's Turn";
    } else {
        statusEl.textContent = `${currentPlayer}'s Turn`;
    }
}

// --- AI Logic (Supports Classic & Infinite 3-Piece) ---
function getEmptyCells(b) {
    return b.map((v, i) => v === EMPTY ? i : -1).filter(i => i !== -1);
}

function minimaxClassic(b, depth, isMaximizing, alpha, beta) {
    const result = checkWinner(b);
    if (result) return result.winner === O ? 10 - depth : depth - 10;
    if (isBoardFull(b)) return 0;

    const empty = getEmptyCells(b);
    if (isMaximizing) {
        let best = -Infinity;
        for (const i of empty) {
            b[i] = O;
            best = Math.max(best, minimaxClassic(b, depth + 1, false, alpha, beta));
            b[i] = EMPTY;
            alpha = Math.max(alpha, best);
            if (beta <= alpha) break;
        }
        return best;
    } else {
        let best = Infinity;
        for (const i of empty) {
            b[i] = X;
            best = Math.min(best, minimaxClassic(b, depth + 1, true, alpha, beta));
            b[i] = EMPTY;
            beta = Math.min(beta, best);
            if (beta <= alpha) break;
        }
        return best;
    }
}

function minimaxInfinite(b, xq, oq, depth, maxDepth, isMaximizing, alpha, beta) {
    const result = checkWinner(b);
    if (result) return result.winner === O ? 20 - depth : depth - 20;
    if (depth >= maxDepth) return 0;

    const empty = getEmptyCells(b);
    if (isMaximizing) {
        let best = -Infinity;
        for (const i of empty) {
            const nb = [...b];
            const nxq = [...xq];
            const noq = [...oq];
            if (noq.length >= 3) {
                const rem = noq.shift();
                nb[rem] = EMPTY;
            }
            nb[i] = O;
            noq.push(i);
            best = Math.max(best, minimaxInfinite(nb, nxq, noq, depth + 1, maxDepth, false, alpha, beta));
            alpha = Math.max(alpha, best);
            if (beta <= alpha) break;
        }
        return best;
    } else {
        let best = Infinity;
        for (const i of empty) {
            const nb = [...b];
            const nxq = [...xq];
            const noq = [...oq];
            if (nxq.length >= 3) {
                const rem = nxq.shift();
                nb[rem] = EMPTY;
            }
            nb[i] = X;
            nxq.push(i);
            best = Math.min(best, minimaxInfinite(nb, nxq, noq, depth + 1, maxDepth, true, alpha, beta));
            beta = Math.min(beta, best);
            if (beta <= alpha) break;
        }
        return best;
    }
}

function getBestMoveFor(player, b, xq, oq) {
    const empty = getEmptyCells(b);
    if (empty.length === 0) return undefined;

    const isInf = variant === 'infinite' && gameMode !== 'puzzle';
    let bestScore = player === O ? -Infinity : Infinity;
    let bestMove = empty[0];

    for (const i of empty) {
        let score;
        if (isInf) {
            const nb = [...b];
            const nxq = [...xq];
            const noq = [...oq];
            const q = player === O ? noq : nxq;
            if (q.length >= 3) {
                const rem = q.shift();
                nb[rem] = EMPTY;
            }
            nb[i] = player;
            q.push(i);
            score = minimaxInfinite(nb, nxq, noq, 0, 5, player === X, -Infinity, Infinity);
        } else {
            b[i] = player;
            score = minimaxClassic(b, 0, player === X, -Infinity, Infinity);
            b[i] = EMPTY;
        }

        if (player === O ? score > bestScore : score < bestScore) {
            bestScore = score;
            bestMove = i;
        }
    }
    return bestMove;
}

function triggerAiMove() {
    if (gameOver || gameMode !== 'ai' || currentPlayer !== O) {
        isAiThinking = false;
        updateActionButtons();
        return;
    }

    let move;
    const empty = getEmptyCells(board);

    if (aiDifficulty <= 2) {
        if (aiDifficulty === 2 && Math.random() < 0.5) {
            move = findBlockingMove();
        }
        if (move === undefined) {
            move = empty[Math.floor(Math.random() * empty.length)];
        }
    } else if (aiDifficulty === 3) {
        move = findWinningMove(O) ?? findBlockingMove() ?? findStrategicMove();
    } else {
        move = getBestMoveFor(O, [...board], [...xQueue], [...oQueue]);
    }

    isAiThinking = false;
    if (move !== undefined && !gameOver) {
        if (window.CGMP && CGMP.isActive() && CGMP.isHost()) {
            CGMP.send('ai_move', { cell: move });
        }
        makeMove(move, O);
    } else {
        updateActionButtons();
    }
}

function findWinningMove(player) {
    const empty = getEmptyCells(board);
    const isInf = variant === 'infinite' && gameMode !== 'puzzle';
    for (const i of empty) {
        const nb = [...board];
        if (isInf) {
            const q = player === X ? xQueue : oQueue;
            if (q.length >= 3) nb[q[0]] = EMPTY;
        }
        nb[i] = player;
        if (checkWinner(nb)) return i;
    }
    return undefined;
}

function findBlockingMove() {
    return findWinningMove(X);
}

function findStrategicMove() {
    const empty = getEmptyCells(board);
    if (board[4] === EMPTY) return 4;
    const corners = [0, 2, 6, 8].filter(i => board[i] === EMPTY);
    if (corners.length > 0) return corners[Math.floor(Math.random() * corners.length)];
    return empty[Math.floor(Math.random() * empty.length)];
}

// --- Undo & Hint ---
function undoMove() {
    if (isAiThinking || undoStack.length === 0) return;

    if (gameMode === 'ai') {
        let snap = undoStack.pop();
        while (snap && snap.currentPlayer !== X && undoStack.length > 0) {
            snap = undoStack.pop();
        }
        if (snap) restoreSnapshot(snap);
    } else {
        const snap = undoStack.pop();
        if (snap) restoreSnapshot(snap);
    }

    playSfx('click');
    renderLog();
    renderBoard();
    updateStatus();
    updateActionButtons();
    autoSaveGame();
}

function showHint() {
    if (isAiThinking || gameOver) return;
    if (gameMode === 'ai' && currentPlayer !== X) return;

    let best;
    if (gameMode === 'puzzle') {
        best = PUZZLES[currentPuzzleIdx].solution;
    } else {
        best = getBestMoveFor(currentPlayer, [...board], [...xQueue], [...oQueue]);
    }

    if (best !== undefined) {
        hintCell = best;
        playSfx('click');
        renderBoard();
        const row = Math.floor(best / 3) + 1;
        const col = (best % 3) + 1;
        showToast(`Hint: Row ${row}, Col ${col}`, 'fa-lightbulb');
    }
}

// --- Move Log ---
function renderLog() {
    moveLogEl.innerHTML = '';
    moveLog.forEach((entry, idx) => {
        const div = document.createElement('div');
        div.className = 'move-entry';
        const row = Math.floor(entry.pos / 3) + 1;
        const col = (entry.pos % 3) + 1;
        div.innerHTML = `<span>#${idx + 1}</span><span>${entry.player} → ${row},${col}</span>`;
        moveLogEl.appendChild(div);
    });
    moveLogEl.scrollTop = moveLogEl.scrollHeight;
}

// --- Save / Load ---
function autoSaveGame() {
    if (gameMode === 'puzzle' || (window.CGMP && CGMP.isActive())) return;
    const saveState = { board, currentPlayer, gameMode, variant, aiDifficulty, moveLog, xQueue, oQueue, gameOver, winningLine };
    try { localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(saveState)); } catch (e) { /* ignore */ }
}

function manualSaveGame() {
    if (gameMode === 'puzzle') {
        showToast("Saving unavailable in Puzzle Mode", 'fa-circle-info');
        return;
    }
    autoSaveGame();
    playSfx('click');
    showToast("Game Saved!", 'fa-floppy-disk');
}

function syncModeUI() {
    btnVsAi.classList.toggle('active', gameMode === 'ai');
    btn2p.classList.toggle('active', gameMode === '2p');
    btnPuzzles.classList.toggle('active', gameMode === 'puzzle');
    puzzlePanel.style.display = gameMode === 'puzzle' ? 'flex' : 'none';
    document.getElementById('ai-difficulty-box').style.display = gameMode === 'ai' ? 'inline-flex' : 'none';
    variantBar.style.display = gameMode === 'puzzle' ? 'none' : 'flex';
    btnVarClassic.classList.toggle('active', variant === 'classic');
    btnVarInfinite.classList.toggle('active', variant === 'infinite');
    variantNote.textContent = variant === 'infinite' ? 'Max 3 marks each (oldest fades)' : 'Standard 3×3';
}

function loadSavedGame() {
    if (window.CGMP && CGMP.isActive()) {
        showToast("Unavailable during multiplayer", 'fa-circle-info');
        return;
    }
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(AUTOSAVE_KEY)); } catch (e) { saved = null; }
    if (!saved || !saved.board) {
        showToast("No saved game found!", 'fa-circle-exclamation');
        return;
    }

    if (aiTimeoutId) {
        clearTimeout(aiTimeoutId);
        aiTimeoutId = null;
    }

    board = saved.board;
    currentPlayer = saved.currentPlayer || X;
    gameMode = saved.gameMode || 'ai';
    variant = saved.variant || 'classic';
    aiDifficulty = saved.aiDifficulty || 3;
    moveLog = saved.moveLog || [];
    xQueue = saved.xQueue || [];
    oQueue = saved.oQueue || [];
    gameOver = Boolean(saved.gameOver);
    winningLine = saved.winningLine || null;
    undoStack = [];
    hintCell = null;
    isAiThinking = false;

    diffSlider.value = aiDifficulty;
    diffVal.textContent = aiDifficulty;

    syncModeUI();
    renderLog();
    renderBoard();
    updateStatus();
    updateActionButtons();
    playSfx('click');
    showToast("Saved game loaded!", 'fa-folder-open');

    if (gameMode === 'ai' && currentPlayer === O && !gameOver) {
        isAiThinking = true;
        updateActionButtons();
        statusEl.textContent = "AI Thinking...";
        aiTimeoutId = setTimeout(triggerAiMove, 320);
    }
}

// --- Puzzle Mode ---
function loadPuzzle(idx) {
    const puzzle = PUZZLES[idx];
    puzzleDesc.textContent = puzzle.name;
    initBoard(puzzle.board);
    currentPlayer = puzzle.player;
    statusEl.textContent = "Find the Winning Move (X)";
}

// --- Event Listeners ---
diffSlider.addEventListener('input', (e) => {
    aiDifficulty = parseInt(e.target.value, 10);
    diffVal.textContent = aiDifficulty;
});

btnVsAi.addEventListener('click', () => {
    if (window.CGMP && CGMP.isActive()) { showToast("Leave multiplayer to change mode", 'fa-circle-info'); return; }
    playSfx('click');
    gameMode = 'ai';
    syncModeUI();
    initBoard();
});

btn2p.addEventListener('click', () => {
    if (window.CGMP && CGMP.isActive()) { showToast("Leave multiplayer to change mode", 'fa-circle-info'); return; }
    playSfx('click');
    gameMode = '2p';
    syncModeUI();
    initBoard();
});

btnPuzzles.addEventListener('click', () => {
    if (window.CGMP && CGMP.isActive()) { showToast("Leave multiplayer to change mode", 'fa-circle-info'); return; }
    playSfx('click');
    gameMode = 'puzzle';
    syncModeUI();
    currentPuzzleIdx = 0;
    loadPuzzle(0);
});

btnVarClassic.addEventListener('click', () => {
    if (window.CGMP && CGMP.isActive()) { showToast("Variant locked in multiplayer", 'fa-circle-info'); return; }
    playSfx('click');
    variant = 'classic';
    syncModeUI();
    initBoard();
});

btnVarInfinite.addEventListener('click', () => {
    if (window.CGMP && CGMP.isActive()) { showToast("Variant locked in multiplayer", 'fa-circle-info'); return; }
    playSfx('click');
    variant = 'infinite';
    syncModeUI();
    initBoard();
});

document.getElementById('btn-next-puzzle').addEventListener('click', () => {
    if (window.CGMP && CGMP.isActive()) return;
    playSfx('click');
    currentPuzzleIdx = (currentPuzzleIdx + 1) % PUZZLES.length;
    loadPuzzle(currentPuzzleIdx);
});

document.getElementById('btn-reset').addEventListener('click', () => {
    if (window.CGMP && CGMP.isActive()) { showToast("Use multiplayer menu for rematch", 'fa-circle-info'); return; }
    playSfx('click');
    if (gameMode === 'puzzle') loadPuzzle(currentPuzzleIdx);
    else initBoard();
});

btnUndo.addEventListener('click', undoMove);
btnHint.addEventListener('click', showHint);

document.getElementById('btn-close-stats').addEventListener('click', () => {
    playSfx('click');
    statsOverlay.classList.remove('open');
});
document.getElementById('btn-reset-stats').addEventListener('click', () => {
    playSfx('click');
    saveStats({ wins: 0, losses: 0, draws: 0, winStreak: 0, bestStreak: 0 });
    updateScoreboard();
    showToast("Tic-Tac-Toe stats reset", 'fa-rotate-right');
});
document.getElementById('btn-close-help').addEventListener('click', () => {
    playSfx('click');
    helpOverlay.classList.remove('open');
});

[statsOverlay, helpOverlay].forEach(ov => {
    ov.addEventListener('click', (e) => {
        if (e.target === ov) ov.classList.remove('open');
    });
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        statsOverlay.classList.remove('open');
        helpOverlay.classList.remove('open');
    }
});

// Mount top-right CG action cluster
if (window.CG && typeof window.CG.mountActions === 'function') {
    window.CG.mountActions({
        extraButtons: [
            {
                id: 'btn-save',
                title: 'Save Game',
                iconHtml: '<i class="fa-solid fa-floppy-disk"></i>',
                onClick: manualSaveGame
            },
            {
                id: 'btn-load',
                title: 'Load Game',
                iconHtml: '<i class="fa-solid fa-folder-open"></i>',
                onClick: loadSavedGame
            },
            {
                id: 'btn-stats',
                title: 'Statistics',
                iconHtml: '<i class="fa-solid fa-chart-simple"></i>',
                onClick: () => {
                    playSfx('click');
                    updateScoreboard();
                    statsOverlay.classList.add('open');
                }
            },
            {
                id: 'btn-help',
                title: 'Help',
                iconHtml: '<i class="fa-solid fa-circle-question"></i>',
                onClick: () => {
                    playSfx('click');
                    helpOverlay.classList.add('open');
                }
            }
        ]
    });
}

// --- Init ---
updateScoreboard();
syncModeUI();
initBoard();

// --- Multiplayer Adapter (1v1 + Co-op) ---
function mpClearRoundTimer() {
    if (mpState.roundTimer) {
        clearTimeout(mpState.roundTimer);
        mpState.roundTimer = null;
    }
}

function mpCanLocalMove() {
    if (!window.CGMP || !CGMP.isActive()) return true;
    if (mpState.mode === '1v1') return currentPlayer === mpState.localMark;
    if (currentPlayer !== X) return false;
    const isHostTurn = (mpState.coopTurnIndex % 2) === 0;
    return CGMP.isHost() ? isHostTurn : !isHostTurn;
}

function mpRefreshHud() {
    if (!window.CGMP || !CGMP.isActive()) return;
    const players = CGMP.getPlayers();
    const myTurn = mpCanLocalMove();
    if (mpState.mode === '1v1') {
        const turnMark = currentPlayer;
        statusEl.textContent = myTurn ? `Your Turn (${mpState.localMark})` : `${players.peer ? players.peer.name : 'Opponent'}'s Turn (${turnMark})`;
        CGMP.setHud({
            localLabel: `${players.local.name} (${mpState.localMark})`,
            localValue: mpState.localWins,
            peerLabel: `${players.peer ? players.peer.name : 'Peer'} (${mpState.localMark === X ? O : X})`,
            peerValue: mpState.peerWins,
            status: `Round ${mpState.round} · First to ${mpState.targetWins}`,
            turn: myTurn ? 'local' : 'peer'
        });
    } else {
        const turnText = currentPlayer === O ? 'AI Thinking…' : (myTurn ? 'Your Turn (Team X)' : `${players.peer ? players.peer.name : 'Partner'}'s Turn (Team X)`);
        statusEl.textContent = turnText;
        CGMP.setHud({
            localLabel: 'Team Wins',
            localValue: mpState.coopWins,
            peerLabel: 'AI Wins',
            peerValue: mpState.coopLosses,
            status: turnText,
            turn: currentPlayer === X ? (myTurn ? 'local' : 'peer') : null
        });
    }
}

function mpStartRound(starterMark) {
    mpClearRoundTimer();
    initBoard();
    currentPlayer = starterMark || X;
    if (mpState.mode === 'coop') mpState.coopTurnIndex = 0;
    updateStatus();
    mpRefreshHud();
}

function mpHandleRoundEnd(winner) {
    const players = CGMP.getPlayers();
    if (mpState.mode === '1v1') {
        if (winner === mpState.localMark) {
            mpState.localWins++;
            playSfx('win');
            spawnConfetti();
        } else if (winner !== null) {
            mpState.peerWins++;
            playSfx('fail');
        } else {
            playSfx('click');
        }
        mpRefreshHud();
        if (mpState.localWins >= mpState.targetWins || mpState.peerWins >= mpState.targetWins) {
            const won = mpState.localWins > mpState.peerWins;
            CGMP.showResult({
                outcome: won ? 'win' : 'loss',
                title: won ? 'You Won the Match!' : `${players.peer ? players.peer.name : 'Opponent'} Won!`,
                subtitle: `${variant === 'infinite' ? 'Infinite 3-Piece' : 'Classic 3×3'} · First to ${mpState.targetWins}`,
                stats: [
                    { label: players.local.name, value: mpState.localWins },
                    { label: players.peer ? players.peer.name : 'Opponent', value: mpState.peerWins }
                ]
            });
            return;
        }
        statusEl.textContent = winner ? `${winner === mpState.localMark ? 'You' : (players.peer ? players.peer.name : 'Opponent')} took Round ${mpState.round}! Next round…` : `Round ${mpState.round} Draw! Next round…`;
        mpClearRoundTimer();
        mpState.roundTimer = setTimeout(() => {
            mpState.roundTimer = null;
            if (!CGMP.isActive()) return;
            mpState.round++;
            const nextStarter = (mpState.round % 2 === 1) ? X : O;
            mpStartRound(nextStarter);
        }, 1250);
    } else {
        if (winner === X) {
            mpState.coopWins++;
            playSfx('win');
            spawnConfetti();
        } else if (winner === O) {
            mpState.coopLosses++;
            playSfx('fail');
        }
        mpRefreshHud();
        if (mpState.coopWins >= mpState.targetWins || mpState.coopLosses >= mpState.targetWins) {
            const won = mpState.coopWins >= mpState.targetWins;
            CGMP.showResult({
                outcome: won ? 'coop-win' : 'coop-loss',
                title: won ? 'Team Victory!' : 'AI Defeated the Team',
                subtitle: `Co-op vs AI (Lvl ${aiDifficulty})`,
                stats: [
                    { label: 'Team Wins', value: mpState.coopWins },
                    { label: 'AI Wins', value: mpState.coopLosses }
                ]
            });
            return;
        }
        statusEl.textContent = winner === X ? 'Team took the round! Next round…' : (winner === O ? 'AI took the round! Next round…' : 'Draw! Next round…');
        mpClearRoundTimer();
        mpState.roundTimer = setTimeout(() => {
            mpState.roundTimer = null;
            if (!CGMP.isActive()) return;
            mpState.round++;
            mpStartRound(X);
        }, 1250);
    }
}

if (window.CGMP) {
    CGMP.register({
        id: 'tictactoe',
        name: 'Tic-Tac-Toe',
        href: 'games/tictactoe.html',
        modes: [
            { id: '1v1', label: '1v1 Versus', desc: 'Head-to-head match (Classic or Infinite 3-Piece)' },
            { id: 'coop', label: '1v1 Co-op vs AI', desc: 'Alternate Team X moves together against the AI' }
        ],
        options: [
            { id: 'variant', label: 'Rules', choices: [
                { value: 'infinite', label: 'Infinite 3-Piece' },
                { value: 'classic', label: 'Classic 3×3' }
            ], default: 'infinite' },
            { id: 'target', label: 'First To', choices: [
                { value: '1', label: '1 Win' },
                { value: '2', label: '2 Wins (Bo3)' },
                { value: '3', label: '3 Wins (Bo5)' }
            ], default: '2' }
        ],
        onStart(ctx) {
            mpClearRoundTimer();
            mpState.mode = ctx.mode;
            mpState.localMark = ctx.isHost ? X : O;
            mpState.round = 1;
            mpState.targetWins = parseInt(ctx.options.target || '2', 10) || 2;
            mpState.localWins = 0;
            mpState.peerWins = 0;
            mpState.coopWins = 0;
            mpState.coopLosses = 0;
            mpState.coopTurnIndex = 0;
            variant = ctx.options.variant === 'classic' ? 'classic' : 'infinite';
            gameMode = ctx.mode === 'coop' ? 'ai' : '2p';
            aiDifficulty = 4;
            diffSlider.value = aiDifficulty;
            diffVal.textContent = aiDifficulty;
            syncModeUI();
            mpStartRound(X);
        },
        onMessage(type, payload) {
            if (!payload || !Number.isInteger(payload.cell) || payload.cell < 0 || payload.cell > 8) return;
            if (mpState.roundTimer && gameOver) {
                // Flush pending round transition if peer started next round slightly earlier
                mpClearRoundTimer();
                mpState.round++;
                const nextStarter = mpState.mode === '1v1' ? ((mpState.round % 2 === 1) ? X : O) : X;
                mpStartRound(nextStarter);
            }
            if (type === 'move') {
                if (!gameOver && board[payload.cell] === EMPTY) {
                    if (payload.player && payload.player !== currentPlayer) return;
                    makeMove(payload.cell, currentPlayer);
                }
            } else if (type === 'ai_move') {
                if (!gameOver && board[payload.cell] === EMPTY && currentPlayer === O) {
                    makeMove(payload.cell, O);
                }
            }
        },
        onExit() {
            mpClearRoundTimer();
            gameMode = 'ai';
            syncModeUI();
            initBoard();
        }
    });
}
// Advance coop turn index exactly once on every Team X move (local or remote)
const _origMakeMoveTtt = makeMove;
makeMove = function (i, player) {
    const isMpCoopX = window.CGMP && CGMP.isActive() && mpState.mode === 'coop' && player === X;
    _origMakeMoveTtt(i, player);
    if (isMpCoopX) {
        mpState.coopTurnIndex++;
        mpRefreshHud();
    }
};
