// --- Minesweeper Engine + Fullscreen CG Shell Integration ---
const DIFFICULTIES = {
    beginner: { rows: 9, cols: 9, mines: 10, name: 'Beginner' },
    intermediate: { rows: 16, cols: 16, mines: 40, name: 'Intermediate' },
    expert: { rows: 16, cols: 30, mines: 99, name: 'Expert' }
};

const STATS_KEY = 'minesweeper_stats';
const WINS_KEY = 'minesweeper_wins';
const DEFAULT_STATS = { wins: 0, losses: 0, bestTime: { beginner: null, intermediate: null, expert: null } };

// --- Game State ---
let difficulty = 'beginner';
let board = [];          // 2D: { mine, revealed, flagged, question, adjacent, hit, wrongFlag }
let gameOver = false;
let gameWon = false;
let firstClick = true;
let timerInterval = null;
let summaryTimer = null;
let elapsedTime = 0;
let flagsPlaced = 0;
let touchMode = 'reveal'; // 'reveal' | 'flag'
let qmarkEnabled = false;
let hintsUsed = 0;
let clickActions = 0;
let longPressTimer = null;
let longPressTriggered = false;

// --- Multiplayer State (declared before boot calls) ---
const mpMine = {
    mode: '1v1',
    coopLives: 3,
    coopMaxLives: 3,
    penalties: 0,
    peers: {},      // peerId -> { id, name, index, pct, time }
    receivingRemote: false,
    ended: false
};

// --- DOM References ---
const boardEl = document.getElementById('board');
const gameWrapper = document.getElementById('game-wrapper');
const statusEl = document.getElementById('status');
const mineCounterEl = document.getElementById('mine-counter').querySelector('span');
const timerEl = document.getElementById('timer').querySelector('span');
const resetBtn = document.getElementById('btn-reset');
const btnBeginner = document.getElementById('btn-beginner');
const btnIntermediate = document.getElementById('btn-intermediate');
const btnExpert = document.getElementById('btn-expert');
const btnTouchMode = document.getElementById('btn-touch-mode');
const touchModeLbl = document.getElementById('touch-mode-lbl');
const btnHint = document.getElementById('btn-hint');
const hintCountEl = document.getElementById('hint-count');
const btnQmarkToggle = document.getElementById('btn-qmark-toggle');
const qmarkLbl = document.getElementById('qmark-lbl');
const scoreWins = document.getElementById('score-wins');
const scoreLosses = document.getElementById('score-losses');
const scoreBest = document.getElementById('score-best');
const hudBestEl = document.getElementById('hud-best');
const statsOverlay = document.getElementById('stats-overlay');
const summaryOverlay = document.getElementById('summary-overlay');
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
    for (let i = 0; i < 28; i++) {
        const c = document.createElement('div');
        c.className = 'cg-confetti';
        c.style.left = `${cx}px`;
        c.style.top = `${cy}px`;
        c.style.background = colors[i % colors.length];
        const angle = Math.random() * Math.PI * 2;
        const dist = 60 + Math.random() * 170;
        const rot = (Math.random() - 0.5) * 400;
        fxLayer.appendChild(c);
        c.animate(
            [
                { transform: 'translate(-50%, -50%) scale(1) rotate(0deg)', opacity: 1 },
                { transform: `translate(calc(-50% + ${Math.cos(angle) * dist}px), calc(-50% + ${Math.sin(angle) * dist}px)) scale(0.3) rotate(${rot}deg)`, opacity: 0 }
            ],
            { duration: 740 + Math.random() * 240, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' }
        ).onfinish = () => c.remove();
    }
}

function triggerExplosionShake() {
    if (!isMotionOn() || !gameWrapper) return;
    gameWrapper.classList.remove('board-shake');
    void gameWrapper.offsetWidth;
    gameWrapper.classList.add('board-shake');
}

// --- Scoreboard Persistence ---
function normalizeStats(stats) {
    if (!stats || typeof stats !== 'object') return JSON.parse(JSON.stringify(DEFAULT_STATS));
    const normalized = {
        wins: Number(stats.wins) || 0,
        losses: Number(stats.losses) || 0,
        bestTime: { beginner: null, intermediate: null, expert: null }
    };
    if (stats.bestTime && typeof stats.bestTime === 'object') {
        for (const key of Object.keys(normalized.bestTime)) {
            if (typeof stats.bestTime[key] === 'number') normalized.bestTime[key] = stats.bestTime[key];
        }
    } else if (typeof stats.bestTime === 'number') {
        normalized.bestTime.beginner = stats.bestTime;
    }
    return normalized;
}

function loadStats() {
    try { return normalizeStats(JSON.parse(localStorage.getItem(STATS_KEY))); }
    catch (e) { return JSON.parse(JSON.stringify(DEFAULT_STATS)); }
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
    const best = stats.bestTime[difficulty];
    const bestStr = (best !== null && best !== undefined) ? `${best}s` : '--';
    scoreBest.textContent = bestStr;
    hudBestEl.textContent = bestStr;
}

// --- Board Setup ---
function initBoard() {
    const config = DIFFICULTIES[difficulty];
    const { rows, cols, mines } = config;

    board = [];
    gameOver = false;
    gameWon = false;
    firstClick = true;
    flagsPlaced = 0;
    elapsedTime = 0;
    hintsUsed = 0;
    clickActions = 0;
    clearInterval(timerInterval);
    timerInterval = null;
    clearTimeout(summaryTimer);
    summaryTimer = null;
    clearTimeout(longPressTimer);
    longPressTimer = null;
    longPressTriggered = false;
    summaryOverlay.classList.remove('open');
    gameWrapper.classList.remove('board-shake');

    for (let r = 0; r < rows; r++) {
        const row = [];
        for (let c = 0; c < cols; c++) {
            row.push({ mine: false, revealed: false, flagged: false, question: false, adjacent: 0, hit: false, wrongFlag: false });
        }
        board.push(row);
    }

    mineCounterEl.textContent = mines;
    timerEl.textContent = '0';
    hintCountEl.textContent = '0';
    statusEl.textContent = 'Click any cell to start!';
    resetBtn.innerHTML = '<i class="fa-solid fa-face-smile"></i> <span>New Game</span>';
    updateScoreboard();
    renderBoard();
}

function placeMines(safeRow, safeCol, rngOverride = null) {
    const config = DIFFICULTIES[difficulty];
    const { rows, cols, mines } = config;
    const rand = rngOverride || Math.random;

    let placed = 0;
    while (placed < mines) {
        const r = Math.floor(rand() * rows);
        const c = Math.floor(rand() * cols);
        if (board[r][c].mine) continue;
        if (Math.abs(r - safeRow) <= 1 && Math.abs(c - safeCol) <= 1) continue;
        board[r][c].mine = true;
        placed++;
    }

    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            if (!board[r][c].mine) {
                board[r][c].adjacent = countAdjacentMines(r, c);
            }
        }
    }
}

function countAdjacentMines(r, c) {
    let count = 0;
    for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < board.length && nc >= 0 && nc < board[0].length && board[nr][nc].mine) {
                count++;
            }
        }
    }
    return count;
}

function countAdjacentFlags(r, c) {
    let count = 0;
    for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < board.length && nc >= 0 && nc < board[0].length && board[nr][nc].flagged) {
                count++;
            }
        }
    }
    return count;
}

// --- 3BV Calculation ---
function compute3BV() {
    const rows = board.length;
    const cols = board[0].length;
    const visited = Array.from({ length: rows }, () => Array(cols).fill(false));
    let bv = 0;

    // 1. Connected 0-islands
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            if (!board[r][c].mine && board[r][c].adjacent === 0 && !visited[r][c]) {
                bv++;
                const queue = [[r, c]];
                visited[r][c] = true;
                while (queue.length > 0) {
                    const [cr, cc] = queue.shift();
                    for (let dr = -1; dr <= 1; dr++) {
                        for (let dc = -1; dc <= 1; dc++) {
                            const nr = cr + dr;
                            const nc = cc + dc;
                            if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && !visited[nr][nc] && !board[nr][nc].mine) {
                                visited[nr][nc] = true;
                                if (board[nr][nc].adjacent === 0) {
                                    queue.push([nr, nc]);
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    // 2. Remaining non-mine numbered cells not touching any 0-island
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            if (!board[r][c].mine && !visited[r][c]) {
                bv++;
            }
        }
    }

    return bv;
}

// --- Board Rendering ---
function renderBoard() {
    clearTimeout(longPressTimer);
    longPressTimer = null;
    const config = DIFFICULTIES[difficulty];
    const { rows, cols } = config;

    const gap = 2;
    const boardGapTotal = gap * (cols - 1);
    const maxWidth = window.innerWidth - (window.innerWidth <= 780 ? 28 : 48);
    const availableHeight = window.innerHeight - (window.innerHeight <= 500 ? 148 : (window.innerWidth <= 780 ? 172 : 180));
    const maxCellByWidth = Math.floor((maxWidth - boardGapTotal) / cols);
    const maxCellByHeight = Math.floor((availableHeight - gap * (rows - 1)) / rows);

    // Allow Expert (30 cols) to stay comfortably clickable (>=24px) and scroll horizontally inside .board-scroll on narrow viewports
    const minCell = difficulty === 'expert' ? 24 : 22;
    const cellSize = Math.max(minCell, Math.min(maxCellByWidth, maxCellByHeight, 40));

    boardEl.style.setProperty('--cell-size', `${cellSize}px`);
    boardEl.style.gridTemplateColumns = `repeat(${cols}, ${cellSize}px)`;
    boardEl.style.gridTemplateRows = `repeat(${rows}, ${cellSize}px)`;
    boardEl.innerHTML = '';

    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const cell = document.createElement('div');
            cell.className = 'cell';
            cell.dataset.row = r;
            cell.dataset.col = c;

            cell.addEventListener('click', () => {
                if (longPressTriggered) {
                    longPressTriggered = false;
                    return;
                }
                if (touchMode === 'flag' && !board[r][c].revealed) {
                    handleCellRightClick(r, c);
                } else {
                    handleCellClick(r, c);
                }
            });

            cell.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                handleCellRightClick(r, c);
            });

            cell.addEventListener('touchstart', () => {
                clearTimeout(longPressTimer);
                longPressTriggered = false;
                if (gameOver || gameWon || board[r][c].revealed) return;
                longPressTimer = setTimeout(() => {
                    longPressTriggered = true;
                    handleCellRightClick(r, c);
                }, 420);
            }, { passive: true });

            cell.addEventListener('touchend', () => {
                clearTimeout(longPressTimer);
            }, { passive: true });

            cell.addEventListener('touchcancel', () => {
                clearTimeout(longPressTimer);
                longPressTriggered = false;
            }, { passive: true });

            cell.addEventListener('touchmove', () => {
                clearTimeout(longPressTimer);
            }, { passive: true });

            boardEl.appendChild(cell);
        }
    }

    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            updateCellDisplay(r, c, 0, false);
        }
    }
}

function updateCellDisplay(r, c, cascadeDelayMs = 0, animateFlip = false) {
    const cell = boardEl.children[r * board[0].length + c];
    if (!cell) return;
    const data = board[r][c];

    cell.className = 'cell';
    cell.removeAttribute('data-num');
    cell.style.animationDelay = '';

    if (data.revealed) {
        cell.classList.add('revealed');
        cell.dataset.num = String(data.adjacent);
        if (animateFlip && isMotionOn()) {
            cell.classList.add('cascade-pop');
            if (cascadeDelayMs > 0) cell.style.animationDelay = `${cascadeDelayMs}ms`;
        }
        if (data.mine) {
            cell.classList.add('mine');
            if (data.hit) cell.classList.add('mine-hit');
            cell.innerHTML = '<i class="fa-solid fa-bomb"></i>';
        } else if (data.adjacent > 0) {
            cell.classList.add(`num-${data.adjacent}`);
            cell.textContent = data.adjacent;
        } else {
            cell.textContent = '';
        }
    } else if (data.wrongFlag) {
        cell.classList.add('wrong-flag');
        cell.innerHTML = '<i class="fa-solid fa-xmark"></i>';
    } else if (data.flagged) {
        cell.classList.add('flagged');
        cell.innerHTML = '<i class="fa-solid fa-flag"></i>';
    } else if (data.question) {
        cell.classList.add('question');
        cell.textContent = '?';
    } else {
        cell.textContent = '';
    }
}

function revealAllMines(hitRow, hitCol) {
    const config = DIFFICULTIES[difficulty];
    const { rows, cols } = config;

    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const data = board[r][c];
            if (data.mine) {
                data.revealed = true;
                const cell = boardEl.children[r * cols + c];
                cell.classList.add('mine');
                if (r === hitRow && c === hitCol) {
                    data.hit = true;
                    cell.classList.add('mine-hit');
                }
                cell.innerHTML = '<i class="fa-solid fa-bomb"></i>';
            } else if (data.flagged) {
                data.wrongFlag = true;
                const cell = boardEl.children[r * cols + c];
                cell.classList.add('wrong-flag');
                cell.innerHTML = '<i class="fa-solid fa-xmark"></i>';
            }
        }
    }
}

function markWinningCells() {
    const config = DIFFICULTIES[difficulty];
    const { rows, cols } = config;

    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const data = board[r][c];
            if (data.mine && !data.flagged) {
                data.flagged = true;
                data.question = false;
                const cell = boardEl.children[r * cols + c];
                cell.classList.add('flagged', 'winning');
                cell.innerHTML = '<i class="fa-solid fa-flag"></i>';
            }
        }
    }
    mineCounterEl.textContent = '0';
}

function openSummaryModal(won) {
    const bv = compute3BV();
    const secs = Math.max(1, elapsedTime);
    const bvs = (bv / secs).toFixed(2);
    const eff = clickActions > 0 ? Math.min(100, Math.round((bv / clickActions) * 100)) : 100;

    document.getElementById('summary-title').textContent = won ? 'Board Cleared!' : 'Mine Detonated!';
    document.getElementById('summary-sub').textContent = `${DIFFICULTIES[difficulty].name} · 3BV & Efficiency`;
    document.getElementById('sum-time').textContent = `${elapsedTime}s`;
    document.getElementById('sum-3bv').textContent = String(bv);
    document.getElementById('sum-3bvs').textContent = bvs;
    document.getElementById('sum-eff').textContent = `${eff}%`;
    document.getElementById('sum-clicks').textContent = String(clickActions);
    document.getElementById('sum-hints').textContent = String(hintsUsed);
    summaryOverlay.classList.add('open');
}

function triggerLose(hitR, hitC) {
    if (window.CGMP && CGMP.isActive()) {
        mpMineHandleHit(hitR, hitC);
        return;
    }
    gameOver = true;
    board[hitR][hitC].revealed = true;
    clearInterval(timerInterval);
    revealAllMines(hitR, hitC);
    statusEl.textContent = 'Game Over! Mine Hit!';
    resetBtn.innerHTML = '<i class="fa-solid fa-face-frown"></i> <span>Retry</span>';
    playSfx('explosion');
    playSfx('fail');
    triggerExplosionShake();

    const stats = loadStats();
    stats.losses++;
    saveStats(stats);
    updateScoreboard();
    clearTimeout(summaryTimer);
    summaryTimer = setTimeout(() => {
        summaryTimer = null;
        if (gameOver) openSummaryModal(false);
    }, 380);
}

function triggerWin() {
    gameWon = true;
    clearInterval(timerInterval);
    markWinningCells();
    if (window.CGMP && CGMP.isActive()) {
        playSfx('win');
        spawnConfetti();
        mpMineHandleWin();
        return;
    }
    statusEl.textContent = `Board Cleared in ${elapsedTime}s!`;
    resetBtn.innerHTML = '<i class="fa-solid fa-face-grin-stars"></i> <span>Play Again</span>';
    playSfx('win');
    spawnConfetti();

    const stats = loadStats();
    stats.wins++;
    const currentBest = stats.bestTime[difficulty];
    if (currentBest === null || currentBest === undefined || elapsedTime < currentBest) {
        stats.bestTime[difficulty] = elapsedTime;
    }
    saveStats(stats);
    updateScoreboard();
    clearTimeout(summaryTimer);
    summaryTimer = setTimeout(() => {
        summaryTimer = null;
        if (gameWon) openSummaryModal(true);
    }, 320);
}

// --- Game Logic ---
function handleCellClick(r, c) {
    if (gameOver || gameWon) return;
    const data = board[r][c];

    // Chord-click on already revealed numbered cell
    if (data.revealed) {
        if (data.adjacent > 0) {
            chordCell(r, c);
        }
        return;
    }

    if (data.flagged || data.question) return;

    if (firstClick) {
        firstClick = false;
        placeMines(r, c);
        startTimer();
        statusEl.textContent = 'Sweep in progress...';
    }

    clickActions++;

    if (data.mine) {
        triggerLose(r, c);
        return;
    }

    const revealedNow = revealCell(r, c, r, c);
    if (revealedNow > 4) {
        playSfx('combo', { step: Math.min(9, Math.floor(revealedNow / 6)) });
    } else {
        playSfx('pop');
    }

    if (window.CGMP && CGMP.isActive() && !mpMine.receivingRemote) {
        if (mpMine.mode === 'coop') CGMP.send('op', { op: 'reveal', r, c });
        else mpMineBroadcastProgress();
        mpMineRefreshHud();
    }

    if (checkWin()) {
        triggerWin();
    }
}

function chordCell(r, c) {
    const data = board[r][c];
    const adjFlags = countAdjacentFlags(r, c);
    if (adjFlags !== data.adjacent) return;

    let hitMine = null;
    let revealedTotal = 0;

    for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < board.length && nc >= 0 && nc < board[0].length) {
                const nb = board[nr][nc];
                if (!nb.revealed && !nb.flagged && !nb.question) {
                    if (nb.mine) {
                        hitMine = { r: nr, c: nc };
                        break;
                    } else {
                        revealedTotal += revealCell(nr, nc, r, c);
                    }
                }
            }
        }
        if (hitMine) break;
    }

    if (hitMine) {
        clickActions++;
        triggerLose(hitMine.r, hitMine.c);
        return;
    }

    if (revealedTotal > 0) {
        clickActions++;
        playSfx('combo', { step: Math.min(9, Math.max(1, Math.floor(revealedTotal / 4))) });
        if (window.CGMP && CGMP.isActive() && !mpMine.receivingRemote) {
            if (mpMine.mode === 'coop') CGMP.send('op', { op: 'chord', r, c });
            else mpMineBroadcastProgress();
            mpMineRefreshHud();
        }
        if (checkWin()) {
            triggerWin();
        }
    }
}

function handleCellRightClick(r, c) {
    if (gameOver || gameWon) return;
    const data = board[r][c];
    if (data.revealed) return;

    if (!data.flagged && !data.question) {
        data.flagged = true;
        flagsPlaced++;
        playSfx('flag');
    } else if (data.flagged) {
        data.flagged = false;
        flagsPlaced--;
        if (qmarkEnabled) {
            data.question = true;
        }
        playSfx('click');
    } else if (data.question) {
        data.question = false;
        playSfx('click');
    }

    const config = DIFFICULTIES[difficulty];
    mineCounterEl.textContent = config.mines - flagsPlaced;
    updateCellDisplay(r, c, 0, false);
    if (window.CGMP && CGMP.isActive() && mpMine.mode === 'coop' && !mpMine.receivingRemote) {
        CGMP.send('op', { op: 'flag', r, c, flagged: data.flagged });
    }
}

function revealCell(r, c, originR = r, originC = c) {
    const data = board[r][c];
    if (data.revealed || data.flagged || data.mine) return 0;

    data.revealed = true;
    data.question = false;
    const dist = Math.abs(r - originR) + Math.abs(c - originC);
    updateCellDisplay(r, c, Math.min(dist * 16, 200), true);
    let count = 1;

    if (data.adjacent === 0) {
        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                if (dr === 0 && dc === 0) continue;
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < board.length && nc >= 0 && nc < board[0].length) {
                    const neighbor = board[nr][nc];
                    if (!neighbor.revealed && !neighbor.flagged && !neighbor.mine) {
                        count += revealCell(nr, nc, originR, originC);
                    }
                }
            }
        }
    }
    return count;
}

function useSafeHint() {
    if (gameOver || gameWon) return;
    if (window.CGMP && CGMP.isActive() && mpMine.mode === '1v1') {
        showToast('Hints are disabled during MP Race!', 'fa-circle-info');
        return;
    }

    if (firstClick) {
        const midR = Math.floor(board.length / 2);
        const midC = Math.floor(board[0].length / 2);
        firstClick = false;
        placeMines(midR, midC);
        startTimer();
        statusEl.textContent = 'Sweep in progress...';
    }

    const zeroCells = [];
    const safeCells = [];
    for (let r = 0; r < board.length; r++) {
        for (let c = 0; c < board[0].length; c++) {
            const cell = board[r][c];
            if (!cell.revealed && !cell.mine && !cell.flagged) {
                if (cell.adjacent === 0) zeroCells.push({ r, c });
                else safeCells.push({ r, c });
            }
        }
    }

    const pool = zeroCells.length > 0 ? zeroCells : safeCells;
    if (pool.length === 0) {
        showToast("No safe unflagged cells left!", 'fa-circle-info');
        return;
    }

    const pick = pool[Math.floor(Math.random() * pool.length)];
    hintsUsed++;
    clickActions++;
    hintCountEl.textContent = String(hintsUsed);
    revealCell(pick.r, pick.c, pick.r, pick.c);
    if (window.CGMP && CGMP.isActive() && mpMine.mode === 'coop') {
        CGMP.send('op', { op: 'reveal', r: pick.r, c: pick.c });
        mpMineRefreshHud();
    }
    const cellEl = boardEl.children[pick.r * board[0].length + pick.c];
    if (cellEl) cellEl.classList.add('hint-flash');
    playSfx('pop');
    showToast("Safe cell revealed!", 'fa-lightbulb');

    if (checkWin()) {
        triggerWin();
    }
}

function checkWin() {
    const config = DIFFICULTIES[difficulty];
    const { rows, cols, mines } = config;
    let revealedCount = 0;

    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            if (board[r][c].revealed && !board[r][c].mine) revealedCount++;
        }
    }

    return revealedCount === (rows * cols - mines);
}

// --- Timer ---
function startTimer() {
    clearInterval(timerInterval);
    elapsedTime = 0;
    timerEl.textContent = '0';
    timerInterval = setInterval(() => {
        if (gameOver || gameWon) return;
        elapsedTime++;
        timerEl.textContent = elapsedTime;
    }, 1000);
}

// --- Difficulty & Bottom HUD Listeners ---
function setDifficulty(nextDiff) {
    if (window.CGMP && CGMP.isActive()) return;
    playSfx('click');
    difficulty = nextDiff;
    btnBeginner.classList.toggle('active', nextDiff === 'beginner');
    btnIntermediate.classList.toggle('active', nextDiff === 'intermediate');
    btnExpert.classList.toggle('active', nextDiff === 'expert');
    initBoard();
}

btnBeginner.addEventListener('click', () => setDifficulty('beginner'));
btnIntermediate.addEventListener('click', () => setDifficulty('intermediate'));
btnExpert.addEventListener('click', () => setDifficulty('expert'));

resetBtn.addEventListener('click', () => {
    if (window.CGMP && CGMP.isActive()) return;
    playSfx('click');
    initBoard();
});

btnTouchMode.addEventListener('click', () => {
    playSfx('click');
    touchMode = touchMode === 'reveal' ? 'flag' : 'reveal';
    btnTouchMode.classList.toggle('fab-flag-active', touchMode === 'flag');
    btnTouchMode.innerHTML = touchMode === 'flag'
        ? '<i class="fa-solid fa-flag"></i> <span id="touch-mode-lbl">Mode: Flag</span>'
        : '<i class="fa-solid fa-magnifying-glass"></i> <span id="touch-mode-lbl">Mode: Reveal</span>';
});

btnHint.addEventListener('click', useSafeHint);

btnQmarkToggle.addEventListener('click', () => {
    playSfx('click');
    qmarkEnabled = !qmarkEnabled;
    btnQmarkToggle.classList.toggle('active', qmarkEnabled);
    qmarkLbl.textContent = qmarkEnabled ? '?: On' : '?: Off';
});

// Modal controls
document.getElementById('btn-close-stats').addEventListener('click', () => {
    playSfx('click');
    statsOverlay.classList.remove('open');
});
document.getElementById('btn-reset-stats').addEventListener('click', () => {
    playSfx('click');
    saveStats(JSON.parse(JSON.stringify(DEFAULT_STATS)));
    updateScoreboard();
    showToast("Minesweeper stats reset", 'fa-rotate-right');
});
document.getElementById('btn-close-summary').addEventListener('click', () => {
    playSfx('click');
    summaryOverlay.classList.remove('open');
});
document.getElementById('btn-summary-retry').addEventListener('click', () => {
    playSfx('click');
    initBoard();
});
document.getElementById('btn-close-help').addEventListener('click', () => {
    playSfx('click');
    helpOverlay.classList.remove('open');
});

[statsOverlay, summaryOverlay, helpOverlay].forEach(ov => {
    ov.addEventListener('click', (e) => {
        if (e.target === ov) ov.classList.remove('open');
    });
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        statsOverlay.classList.remove('open');
        summaryOverlay.classList.remove('open');
        helpOverlay.classList.remove('open');
    }
});

// Mount top-right CG action cluster
if (window.CG && typeof window.CG.mountActions === 'function') {
    window.CG.mountActions({
        extraButtons: [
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

// --- Resize Handler ---
let resizeTimer = null;
window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
        renderBoard();
    }, 100);
});

// --- Init ---
updateScoreboard();
initBoard();

// --- Multiplayer Adapter (2-4P Speed Race + Co-op Shared Board) ---
function mpMineCalcPct() {
    const cfg = DIFFICULTIES[difficulty];
    const safeTotal = cfg.rows * cfg.cols - cfg.mines;
    let rev = 0;
    for (let r = 0; r < cfg.rows; r++) {
        for (let c = 0; c < cfg.cols; c++) {
            if (board[r][c].revealed && !board[r][c].mine) rev++;
        }
    }
    return safeTotal > 0 ? Math.min(100, Math.round((rev / safeTotal) * 100)) : 0;
}

function mpMineBroadcastProgress() {
    CGMP.send('progress', { pct: mpMineCalcPct(), time: elapsedTime + mpMine.penalties * 5 });
}

function mpMineStandingsRows(myPct) {
    const players = CGMP.getPlayers();
    const myId = CGMP.getLocalId();
    return players.all.map(p => {
        const pct = p.id === myId ? myPct : (mpMine.peers[p.id] ? mpMine.peers[p.id].pct : 0);
        return { id: p.id, name: p.name, value: `${pct}%`, active: p.id === myId };
    });
}

function mpMineRefreshHud() {
    if (!window.CGMP || !CGMP.isActive()) return;
    const players = CGMP.getPlayers();
    const myPct = mpMineCalcPct();
    if (mpMine.mode === '1v1') {
        if (players.all.length > 2) {
            const st = `Time ${elapsedTime + mpMine.penalties * 5}s` + (mpMine.penalties ? ` (+${mpMine.penalties * 5}s)` : '');
            CGMP.setStandings(mpMineStandingsRows(myPct), st);
            return;
        }
        const firstPeer = Object.values(mpMine.peers)[0];
        CGMP.setHud({
            localLabel: players.local.name,
            localValue: `${myPct}%`,
            peerLabel: players.peer ? players.peer.name : 'Rival',
            peerValue: `${firstPeer ? firstPeer.pct : 0}%`,
            status: `Time ${elapsedTime + mpMine.penalties * 5}s` + (mpMine.penalties ? ` (+${mpMine.penalties * 5}s pen)` : '')
        });
    } else {
        CGMP.setHud({
            localLabel: 'Cleared',
            localValue: `${myPct}%`,
            peerLabel: 'Team Lives',
            peerValue: '♥'.repeat(Math.max(0, mpMine.coopLives)),
            status: `Shared ${DIFFICULTIES[difficulty].name} (${players.all.length}P)`
        });
    }
}

function mpMineHandleHit(hitR, hitC) {
    const cell = board[hitR][hitC];
    playSfx('explosion');
    triggerExplosionShake();
    if (mpMine.mode === '1v1') {
        mpMine.penalties++;
        if (!cell.flagged) {
            cell.flagged = true;
            flagsPlaced++;
            mineCounterEl.textContent = DIFFICULTIES[difficulty].mines - flagsPlaced;
            updateCellDisplay(hitR, hitC, 0, false);
        }
        showToast('Mine hit! Auto-flagged (+5s penalty)', 'fa-bomb');
        mpMineBroadcastProgress();
        mpMineRefreshHud();
    } else {
        mpMine.coopLives--;
        if (!cell.flagged) {
            cell.flagged = true;
            flagsPlaced++;
            mineCounterEl.textContent = DIFFICULTIES[difficulty].mines - flagsPlaced;
            updateCellDisplay(hitR, hitC, 0, false);
        }
        if (!mpMine.receivingRemote) CGMP.send('coop_mine', { r: hitR, c: hitC, lives: mpMine.coopLives });
        mpMineRefreshHud();
        if (mpMine.coopLives <= 0 && !mpMine.ended) {
            mpMine.ended = true;
            gameOver = true;
            clearInterval(timerInterval);
            revealAllMines(hitR, hitC);
            CGMP.showResult({
                outcome: 'coop-loss',
                title: `All ${mpMine.coopMaxLives} Team Lives Lost!`,
                subtitle: `Cleared ${mpMineCalcPct()}% in ${elapsedTime}s`,
                stats: [{ label: 'Cleared', value: `${mpMineCalcPct()}%` }, { label: 'Time', value: `${elapsedTime}s` }]
            });
        } else {
            showToast(`Mine hit! ${mpMine.coopLives} team lives left`, 'fa-heart-crack');
        }
    }
}

function mpMineHandleWin() {
    if (mpMine.ended) return;
    mpMine.ended = true;
    const players = CGMP.getPlayers();
    const myTotalTime = elapsedTime + mpMine.penalties * 5;
    if (mpMine.mode === '1v1') {
        CGMP.send('won', { time: myTotalTime, name: players.local.name });
        CGMP.showResult({
            outcome: 'win',
            title: 'You Cleared It First!',
            subtitle: `${DIFFICULTIES[difficulty].name} Same-Board Race (${players.all.length}P)`,
            stats: mpMineStandingsRows(100).map(r => ({
                label: r.name,
                value: r.id === CGMP.getLocalId() ? `100% (${myTotalTime}s)` : r.value
            }))
        });
    } else {
        CGMP.send('coop_win', { time: elapsedTime });
        CGMP.showResult({
            outcome: 'coop-win',
            title: 'Team Cleared the Minefield!',
            subtitle: `${DIFFICULTIES[difficulty].name} Co-op (${players.all.length}P)`,
            stats: [
                { label: 'Time', value: `${elapsedTime}s` },
                { label: 'Lives Left', value: `${mpMine.coopLives}/${mpMine.coopMaxLives}` }
            ]
        });
    }
}

if (window.CGMP) {
    CGMP.register({
        id: 'minesweeper',
        name: 'Minesweeper',
        href: 'games/minesweeper.html',
        maxPlayers: 4,
        modes: [
            { id: '1v1', label: '2–4P Speed Race', desc: 'Identical seeded minefield — first player to clear 100% wins (+5s mine penalty)' },
            { id: 'coop', label: '2–4P Co-op Sweep', desc: 'Sweep ONE shared board live together with scaled shared team lives' }
        ],
        options: [
            { id: 'diff', label: 'Board Size', choices: [
                { value: 'beginner', label: '9×9 (10)' },
                { value: 'intermediate', label: '16×16 (40)' }
            ], default: 'beginner' }
        ],
        onStart(ctx) {
            mpMine.mode = ctx.mode;
            mpMine.coopMaxLives = Math.min(5, 1 + ctx.playerCount);
            mpMine.coopLives = mpMine.coopMaxLives;
            mpMine.penalties = 0;
            mpMine.peers = {};
            mpMine.ended = false;
            ctx.players.forEach(pl => {
                if (pl.id !== ctx.localId) {
                    mpMine.peers[pl.id] = { id: pl.id, name: pl.name, index: pl.index, pct: 0, time: 0 };
                }
            });
            mpMine.receivingRemote = false;
            difficulty = ctx.options.diff === 'intermediate' ? 'intermediate' : 'beginner';
            btnBeginner.classList.toggle('active', difficulty === 'beginner');
            btnIntermediate.classList.toggle('active', difficulty === 'intermediate');
            btnExpert.classList.remove('active');
            initBoard();
            const cfg = DIFFICULTIES[difficulty];
            const midR = Math.floor(cfg.rows / 2);
            const midC = Math.floor(cfg.cols / 2);
            firstClick = false;
            placeMines(midR, midC, ctx.rng);
            revealCell(midR, midC, midR, midC);
            startTimer();
            statusEl.textContent = ctx.mode === 'coop'
                ? `${ctx.playerCount}P Co-op sweep in progress!`
                : `${ctx.playerCount}P Speed Race in progress!`;
            mpMineRefreshHud();
        },
        onMessage(type, payload, ctx, fromPeerId) {
            if (type === 'progress' && payload && fromPeerId) {
                const p = mpMine.peers[fromPeerId];
                if (p) {
                    p.pct = payload.pct || 0;
                    p.time = payload.time || 0;
                }
                mpMineRefreshHud();
            } else if (type === 'won' && payload && !mpMine.ended) {
                mpMine.ended = true;
                gameOver = true;
                clearInterval(timerInterval);
                if (fromPeerId && mpMine.peers[fromPeerId]) mpMine.peers[fromPeerId].pct = 100;
                const winnerName = payload.name || (fromPeerId && mpMine.peers[fromPeerId] ? mpMine.peers[fromPeerId].name : 'Rival');
                CGMP.showResult({
                    outcome: 'loss',
                    title: `${winnerName} Cleared It First!`,
                    subtitle: `Finished in ${payload.time}s`,
                    stats: mpMineStandingsRows(mpMineCalcPct()).map(r => ({
                        label: r.name,
                        value: r.id === fromPeerId ? `100% (${payload.time}s)` : r.value
                    }))
                });
            } else if (type === 'coop_win' && payload && !mpMine.ended) {
                mpMine.ended = true;
                gameWon = true;
                clearInterval(timerInterval);
                markWinningCells();
                playSfx('win');
                spawnConfetti();
                CGMP.showResult({
                    outcome: 'coop-win',
                    title: 'Team Cleared the Minefield!',
                    subtitle: `${DIFFICULTIES[difficulty].name} Co-op`,
                    stats: [
                        { label: 'Time', value: `${payload.time || elapsedTime}s` },
                        { label: 'Lives Left', value: `${mpMine.coopLives}/${mpMine.coopMaxLives}` }
                    ]
                });
            } else if (type === 'op' && payload && mpMine.mode === 'coop' && !gameOver && !gameWon) {
                const r = payload.r;
                const c = payload.c;
                if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || r >= board.length || c < 0 || c >= board[0].length) return;
                mpMine.receivingRemote = true;
                try {
                    if (payload.op === 'reveal') {
                        const cell = board[r][c];
                        if (!cell.revealed && !cell.mine && (cell.flagged || cell.question)) {
                            if (cell.flagged) {
                                cell.flagged = false;
                                flagsPlaced--;
                                mineCounterEl.textContent = DIFFICULTIES[difficulty].mines - flagsPlaced;
                            }
                            cell.question = false;
                            updateCellDisplay(r, c, 0, false);
                        }
                        handleCellClick(r, c);
                    } else if (payload.op === 'chord') {
                        chordCell(r, c);
                    } else if (payload.op === 'flag') {
                        const cell = board[r][c];
                        if (!cell.revealed && cell.flagged !== Boolean(payload.flagged)) {
                            cell.flagged = Boolean(payload.flagged);
                            cell.question = false;
                            flagsPlaced += cell.flagged ? 1 : -1;
                            mineCounterEl.textContent = DIFFICULTIES[difficulty].mines - flagsPlaced;
                            updateCellDisplay(r, c, 0, false);
                        }
                    }
                } finally {
                    mpMine.receivingRemote = false;
                    mpMineRefreshHud();
                }
            } else if (type === 'coop_mine' && payload && mpMine.mode === 'coop' && !gameOver) {
                const r = payload.r;
                const c = payload.c;
                if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || r >= board.length || c < 0 || c >= board[0].length) return;
                mpMine.receivingRemote = true;
                try { mpMineHandleHit(r, c); } finally { mpMine.receivingRemote = false; }
            }
        },
        onPeerLeave(ctx, leftId) {
            if (leftId && mpMine.peers[leftId]) {
                delete mpMine.peers[leftId];
            }
            const roster = ctx && Array.isArray(ctx.players) ? ctx.players : [];
            if (roster.length < 2) {
                clearInterval(timerInterval);
                timerInterval = null;
                if (!mpMine.ended) {
                    mpMine.ended = true;
                    gameOver = true;
                }
                return;
            }
            const activeIds = new Set(roster.map(p => p.id));
            Object.keys(mpMine.peers).forEach(pid => {
                if (!activeIds.has(pid)) delete mpMine.peers[pid];
            });
            mpMineRefreshHud();
        },
        onExit() {
            mpMine.peers = {};
            mpMine.ended = false;
            initBoard();
        }
    });
}
