// --- Checkers Engine + Fullscreen CG Shell Integration ---
const PIECE_SYMBOLS = {
    'r': '●', 'R': '●',
    'b': '●', 'B': '●'
};

const PIECE_VALUES = {
    'r': 100, 'R': 300,
    'b': -100, 'B': -300
};

const STATS_KEY = 'checkers_stats';
const WINS_KEY = 'checkers_wins';
const AUTOSAVE_KEY = 'neon_checkers_autosave';

function createInitialBoard() {
    const board = Array(8).fill(null).map(() => Array(8).fill('.'));
    for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 8; c++) {
            if ((r + c) % 2 === 1) board[r][c] = 'r';
        }
    }
    for (let r = 5; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            if ((r + c) % 2 === 1) board[r][c] = 'b';
        }
    }
    return board;
}

// --- i18n Helper ---
function t(key, fallback, params) {
    if (window.CGI18n && typeof window.CGI18n.t === 'function') {
        return window.CGI18n.t(key, fallback, params);
    }
    if (!params) return fallback !== undefined ? fallback : key;
    return String(fallback !== undefined ? fallback : key).replace(/\{([a-zA-Z0-9_.-]+)\}/g, (m, k) => (params[k] !== undefined ? params[k] : m));
}

// --- Engine State ---
let boardState = [];
let turn = 'b'; // 'b' = White (Player) starts, 'r' = Dark (AI/P2)
let selectedSquare = null;
let lastMove = null;
let hintMove = null;
let validMoves = [];
let moveLog = [];
let undoStack = [];
let gameMode = 'ai'; // 'ai' or '2p'
let aiDifficulty = 3;
let isAnimating = false;
let gameOver = false;
let gameWinner = null; // null | 'white' | 'dark' | 'draw'
let noCaptureCount = 0;
let multiJumpPiece = null;
let multiJumpFrom = null;
let multiJumpCount = 0;
let boardFlipped = false;
let aiTimeoutId = null;

// --- DOM References ---
const boardEl = document.getElementById('board');
const statusEl = document.getElementById('status');
const jumpBannerEl = document.getElementById('jump-banner');
const moveLogEl = document.getElementById('move-log');
const diffSlider = document.getElementById('difficulty-slider');
const diffVal = document.getElementById('diff-val');
const btnVsAi = document.getElementById('btn-vs-ai');
const btn2p = document.getElementById('btn-2p');
const scoreWins = document.getElementById('score-wins');
const scoreLosses = document.getElementById('score-losses');
const scoreDraws = document.getElementById('score-draws');
const hudTurnEl = document.getElementById('hud-turn');
const hudWldEl = document.getElementById('hud-wld');
const countWhiteEl = document.getElementById('count-white');
const countRedEl = document.getElementById('count-red');
const pieceBarWhiteEl = document.getElementById('piece-bar-white');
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

function spawnBurst(sqEl, color, count = 14) {
    if (!isMotionOn() || !sqEl || !fxLayer) return;
    const rect = sqEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const accent = color || (window.CG ? window.CG.getTheme().accent : '#f4b942');
    for (let i = 0; i < count; i++) {
        const p = document.createElement('div');
        p.className = 'cg-particle';
        p.style.left = `${cx}px`;
        p.style.top = `${cy}px`;
        p.style.background = i % 2 === 0 ? '#f4b942' : accent;
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
        const dist = 22 + Math.random() * 40;
        fxLayer.appendChild(p);
        p.animate(
            [
                { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
                { transform: `translate(calc(-50% + ${Math.cos(angle) * dist}px), calc(-50% + ${Math.sin(angle) * dist}px)) scale(0.2)`, opacity: 0 }
            ],
            { duration: 520, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' }
        ).onfinish = () => p.remove();
    }
}

// --- Scoreboard Persistence ---
function loadStats() {
    try {
        const parsed = JSON.parse(localStorage.getItem(STATS_KEY));
        return {
            wins: Number(parsed && parsed.wins) || 0,
            losses: Number(parsed && parsed.losses) || 0,
            draws: Number(parsed && parsed.draws) || 0
        };
    } catch (e) {
        return { wins: 0, losses: 0, draws: 0 };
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
    hudWldEl.textContent = `${stats.wins}/${stats.losses}/${stats.draws}`;
}

// --- Piece Count & Capture Ring Helpers ---
function getSideCaptureSquares(board, side) {
    const coords = [];
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const p = board[r][c];
            if (p === '.') continue;
            const belongs = side === 'r' ? isRedPiece(p) : isBluePiece(p);
            if (belongs && getCaptureMovesForPiece(r, c, board).length > 0) {
                coords.push({ r, c });
            }
        }
    }
    return coords;
}

function updatePieceCountBar() {
    let whiteCount = 0, whiteKings = 0;
    let redCount = 0, redKings = 0;
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const p = boardState[r][c];
            if (p === 'b') whiteCount++;
            else if (p === 'B') { whiteCount++; whiteKings++; }
            else if (p === 'r') redCount++;
            else if (p === 'R') { redCount++; redKings++; }
        }
    }
    countWhiteEl.textContent = t('checkers.countWhite', 'White: {count} ({kings}K)', { count: whiteCount, kings: whiteKings });
    countRedEl.textContent = t('checkers.countDark', 'Dark: {count} ({kings}K)', { count: redCount, kings: redKings });
    const total = whiteCount + redCount;
    const pct = total > 0 ? Math.round((whiteCount / total) * 100) : 50;
    pieceBarWhiteEl.style.width = `${pct}%`;
}

// --- Undo Snapshots ---
function cloneSnapshot() {
    return {
        boardState: JSON.parse(JSON.stringify(boardState)),
        turn,
        lastMove: lastMove ? { ...lastMove } : null,
        moveLog: [...moveLog],
        gameOver,
        gameWinner,
        noCaptureCount,
        multiJumpPiece: multiJumpPiece ? { ...multiJumpPiece } : null,
        multiJumpFrom: multiJumpFrom ? { ...multiJumpFrom } : null
    };
}

function restoreSnapshot(snap) {
    boardState = JSON.parse(JSON.stringify(snap.boardState));
    turn = snap.turn;
    lastMove = snap.lastMove ? { ...snap.lastMove } : null;
    moveLog = [...snap.moveLog];
    gameOver = snap.gameOver;
    gameWinner = snap.gameWinner || null;
    noCaptureCount = snap.noCaptureCount;
    multiJumpPiece = snap.multiJumpPiece ? { ...snap.multiJumpPiece } : null;
    multiJumpFrom = snap.multiJumpFrom ? { ...snap.multiJumpFrom } : null;
    selectedSquare = null;
    validMoves = [];
    hintMove = null;
}

function updateActionButtons() {
    btnUndo.disabled = undoStack.length === 0 || isAnimating;
    btnHint.disabled = gameOver || isAnimating || (gameMode === 'ai' && turn === 'r');
}

// --- Board Rendering ---
function renderBoard() {
    if (boardEl.children.length !== 64) {
        boardEl.innerHTML = '';
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const sq = document.createElement('div');
                const isLight = (r + c) % 2 === 0;
                sq.className = `square ${isLight ? 'light' : 'dark'}`;
                sq.dataset.row = r;
                sq.dataset.col = c;
                sq.addEventListener('click', () => handleSquareClick(r, c));
                boardEl.appendChild(sq);
            }
        }
    }

    const captureSquares = !gameOver ? getSideCaptureSquares(boardState, turn) : [];
    const showJumpAlert = !gameOver && (Boolean(multiJumpPiece) || captureSquares.length > 0);
    jumpBannerEl.classList.toggle('visible', showJumpAlert);
    if (multiJumpPiece) {
        jumpBannerEl.textContent = t('checkers.multiJump', 'Multi-Jump Required!');
    } else if (captureSquares.length > 0) {
        jumpBannerEl.textContent = t('checkers.jumpAvailable', 'Jump Available!');
    }

    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const sq = boardEl.children[r * 8 + c];
            const piece = boardState[r][c];

            sq.className = `square ${(r + c) % 2 === 0 ? 'light' : 'dark'}`;

            if (selectedSquare && selectedSquare.r === r && selectedSquare.c === c) {
                sq.classList.add('selected');
            }

            if (lastMove) {
                if (lastMove.fromR === r && lastMove.fromC === c) sq.classList.add('last-move-from');
                if (lastMove.toR === r && lastMove.toC === c) sq.classList.add('last-move-to');
            }

            if (hintMove) {
                if (hintMove.fromR === r && hintMove.fromC === c) sq.classList.add('hint-from');
                if (hintMove.toR === r && hintMove.toC === c) sq.classList.add('hint-to');
            }

            if (multiJumpPiece && multiJumpPiece.r === r && multiJumpPiece.c === c) {
                sq.classList.add('must-jump');
            } else if (captureSquares.some(cs => cs.r === r && cs.c === c)) {
                sq.classList.add('capture-available');
            }

            const isMove = validMoves.some(m => m.r === r && m.c === c);
            if (isMove) {
                if (validMoves.find(m => m.r === r && m.c === c)?.capture) sq.classList.add('valid-capture');
                else sq.classList.add('valid-move');
            }

            let pSpan = sq.querySelector('.piece');
            if (piece !== '.') {
                const isRed = piece === 'r' || piece === 'R';
                const isKingPiece = piece === 'R' || piece === 'B';
                if (!pSpan) {
                    pSpan = document.createElement('span');
                    sq.appendChild(pSpan);
                }
                pSpan.className = `piece ${isRed ? 'red-piece' : 'blue-piece'}${isKingPiece ? ' king' : ''}`;
                pSpan.textContent = PIECE_SYMBOLS[piece];
                pSpan.style.transform = '';
                pSpan.style.zIndex = '1';
            } else if (pSpan) {
                pSpan.remove();
            }
        }
    }

    updatePieceCountBar();
}

// --- Animated Piece Motion Handler ---
function animateAndMove(fromR, fromC, toR, toC, capturedR = null, capturedC = null) {
    const fromSq = boardEl.children[fromR * 8 + fromC];
    const toSq = boardEl.children[toR * 8 + toC];
    const pieceEl = fromSq ? fromSq.querySelector('.piece') : null;

    if (!isMotionOn() || !fromSq || !toSq || !pieceEl) {
        makeMove(fromR, fromC, toR, toC, capturedR, capturedC);
        afterMoveDispatch(toR, toC);
        return;
    }

    isAnimating = true;
    updateActionButtons();

    const fromRect = fromSq.getBoundingClientRect();
    const toRect = toSq.getBoundingClientRect();
    const deltaX = toRect.left - fromRect.left;
    const deltaY = toRect.top - fromRect.top;

    pieceEl.style.zIndex = '100';
    pieceEl.style.transition = 'transform 0.18s ease-in-out';
    pieceEl.style.transform = `translate(${deltaX}px, ${deltaY}px)`;

    setTimeout(() => {
        makeMove(fromR, fromC, toR, toC, capturedR, capturedC);
        isAnimating = false;
        updateActionButtons();
        afterMoveDispatch(toR, toC);
    }, 185);
}

function afterMoveDispatch(toR, toC) {
    if (multiJumpPiece) {
        selectedSquare = { r: toR, c: toC };
        validMoves = getCaptureMovesForPiece(toR, toC, boardState);
        renderBoard();

        if (gameMode === 'ai' && turn === 'r' && !gameOver) {
            aiTimeoutId = setTimeout(triggerAiMove, 230);
        }
        return;
    }

    if (gameMode === 'ai' && turn === 'r' && !gameOver) {
        aiTimeoutId = setTimeout(triggerAiMove, 230);
    }
}

// --- Move Generation ---
function isRedPiece(piece) {
    return piece === 'r' || piece === 'R';
}

function isBluePiece(piece) {
    return piece === 'b' || piece === 'B';
}

function isKing(piece) {
    return piece === 'R' || piece === 'B';
}

function getSimpleMovesForPiece(r, c, board) {
    const piece = board[r][c];
    if (piece === '.') return [];
    const moves = [];
    const red = isRedPiece(piece);
    const king = isKing(piece);
    const dirs = [];

    if (red || king) dirs.push([1, -1], [1, 1]);
    if (!red || king) dirs.push([-1, -1], [-1, 1]);

    for (const [dr, dc] of dirs) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc] === '.') {
            moves.push({ r: nr, c: nc, capture: false });
        }
    }
    return moves;
}

function getCaptureMovesForPiece(r, c, board) {
    const piece = board[r][c];
    if (piece === '.') return [];
    const moves = [];
    const red = isRedPiece(piece);
    const king = isKing(piece);
    const dirs = [];

    if (red || king) dirs.push([1, -1], [1, 1]);
    if (!red || king) dirs.push([-1, -1], [-1, 1]);

    for (const [dr, dc] of dirs) {
        const mr = r + dr;
        const mc = c + dc;
        const nr = r + 2 * dr;
        const nc = c + 2 * dc;

        if (mr >= 0 && mr < 8 && mc >= 0 && mc < 8 && nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
            const mid = board[mr][mc];
            const dest = board[nr][nc];
            if (mid !== '.' && dest === '.') {
                const isEnemy = red ? isBluePiece(mid) : isRedPiece(mid);
                if (isEnemy) {
                    moves.push({ r: nr, c: nc, capture: true, capturedR: mr, capturedC: mc });
                }
            }
        }
    }
    return moves;
}

function getAllMovesForSide(board, side) {
    const allMoves = [];
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const piece = board[r][c];
            if (piece === '.') continue;
            const isSidePiece = side === 'r' ? isRedPiece(piece) : isBluePiece(piece);
            if (!isSidePiece) continue;

            const captures = getCaptureMovesForPiece(r, c, board);
            if (captures.length > 0) {
                for (const m of captures) {
                    allMoves.push({ fromR: r, fromC: c, toR: m.r, toC: m.c, capture: true, capturedR: m.capturedR, capturedC: m.capturedC });
                }
            } else {
                const simple = getSimpleMovesForPiece(r, c, board);
                for (const m of simple) {
                    allMoves.push({ fromR: r, fromC: c, toR: m.r, toC: m.c, capture: false });
                }
            }
        }
    }
    return allMoves;
}

function hasCaptureMoves(r, c, board) {
    return getCaptureMovesForPiece(r, c, board).length > 0;
}

// --- Game Flow ---
function initBoard() {
    if (aiTimeoutId) {
        clearTimeout(aiTimeoutId);
        aiTimeoutId = null;
    }
    boardState = createInitialBoard();
    turn = 'b';
    selectedSquare = null;
    lastMove = null;
    hintMove = null;
    validMoves = [];
    moveLog = [];
    undoStack = [];
    gameOver = false;
    gameWinner = null;
    isAnimating = false;
    noCaptureCount = 0;
    multiJumpPiece = null;
    multiJumpFrom = null;
    multiJumpCount = 0;
    renderLog();
    renderBoard();
    updateStatus();
    updateActionButtons();

    if (gameMode === 'ai' && turn === 'r') {
        aiTimeoutId = setTimeout(triggerAiMove, 250);
    }
}

function handleSquareClick(r, c) {
    if (isAnimating || gameOver) return;
    if (gameMode === 'ai' && turn === 'r') return;

    const piece = boardState[r][c];
    const isRed = piece !== '.' && isRedPiece(piece);
    const isBlue = piece !== '.' && isBluePiece(piece);

    if (multiJumpPiece) {
        if (piece !== '.' && r === multiJumpPiece.r && c === multiJumpPiece.c) {
            selectedSquare = { r, c };
            validMoves = getCaptureMovesForPiece(r, c, boardState);
            renderBoard();
            return;
        }
        if (selectedSquare) {
            const targetMove = validMoves.find(m => m.r === r && m.c === c);
            if (targetMove) {
                const fromR = selectedSquare.r;
                const fromC = selectedSquare.c;
                selectedSquare = null;
                validMoves = [];
                hintMove = null;
                animateAndMove(fromR, fromC, r, c, targetMove.capturedR, targetMove.capturedC);
                return;
            }
        }
        return;
    }

    if (piece !== '.' && ((turn === 'r' && isRed) || (turn === 'b' && isBlue))) {
        selectedSquare = { r, c };
        hintMove = null;
        validMoves = getValidMovesForPiece(r, c, boardState);
        renderBoard();
        return;
    }

    if (selectedSquare) {
        const targetMove = validMoves.find(m => m.r === r && m.c === c);
        if (targetMove) {
            const fromR = selectedSquare.r;
            const fromC = selectedSquare.c;
            selectedSquare = null;
            validMoves = [];
            hintMove = null;
            animateAndMove(fromR, fromC, r, c, targetMove.capturedR, targetMove.capturedC);
        } else {
            selectedSquare = null;
            validMoves = [];
            renderBoard();
        }
    }
}

function getValidMovesForPiece(r, c, board) {
    const piece = board[r][c];
    if (piece === '.') return [];
    const captures = getCaptureMovesForPiece(r, c, board);
    if (captures.length > 0) return captures;
    return getSimpleMovesForPiece(r, c, board);
}

function makeMove(fromR, fromC, toR, toC, capturedR = null, capturedC = null) {
    undoStack.push(cloneSnapshot());
    hintMove = null;

    const piece = boardState[fromR][fromC];
    const isCapture = capturedR != null && capturedC != null;

    lastMove = { fromR, fromC, toR, toC };

    if (isCapture) {
        if (multiJumpPiece) {
            multiJumpCount++;
            playSfx('combo', { step: multiJumpCount });
        } else {
            multiJumpCount = 0;
            playSfx('capture');
        }
        boardState[capturedR][capturedC] = '.';
        noCaptureCount = 0;
    } else {
        multiJumpCount = 0;
        playSfx('move');
        noCaptureCount++;
    }

    boardState[toR][toC] = piece;
    boardState[fromR][fromC] = '.';

    let promoted = false;
    if (piece === 'r' && toR === 7) {
        boardState[toR][toC] = 'R';
        promoted = true;
    } else if (piece === 'b' && toR === 0) {
        boardState[toR][toC] = 'B';
        promoted = true;
    }

    if (promoted) {
        playSfx('powerup');
        spawnBurst(boardEl.children[toR * 8 + toC], '#f4b942', 16);
    }

    const colNames = ['a','b','c','d','e','f','g','h'];
    const notation = `${piece.toUpperCase()}${colNames[fromC]}${8-fromR} ${isCapture ? '×' : '→'} ${colNames[toC]}${8-toR}${promoted ? ' (King)' : ''}`;
    moveLog.push(notation);
    renderLog();

    if (isCapture && !promoted && hasCaptureMoves(toR, toC, boardState)) {
        multiJumpPiece = { r: toR, c: toC };
        multiJumpFrom = { r: fromR, c: fromC };
        renderBoard();
        updateActionButtons();
        return;
    }

    multiJumpPiece = null;
    multiJumpFrom = null;
    multiJumpCount = 0;

    turn = turn === 'r' ? 'b' : 'r';

    const opponent = turn;
    const opponentMoves = getAllMovesForSide(boardState, opponent);

    if (opponentMoves.length === 0) {
        const winnerSide = opponent === 'r' ? 'white' : 'dark';
        handleGameEnd(winnerSide);
        return;
    }

    if (noCaptureCount >= 40) {
        handleGameEnd('draw');
        return;
    }

    updateStatus();
    renderBoard();
    updateActionButtons();
    autoSaveGame();
}

function renderGameEndStatus() {
    if (gameWinner === 'draw' || gameWinner === null) {
        statusEl.textContent = t('checkers.draw', 'Draw!');
    } else if (gameMode === 'ai') {
        statusEl.textContent = gameWinner === 'white'
            ? t('checkers.youWin', 'You Win!')
            : t('checkers.aiWins', 'AI Wins!');
    } else {
        statusEl.textContent = gameWinner === 'white'
            ? t('checkers.whiteWins', 'White Wins!')
            : t('checkers.darkWins', 'Dark Wins!');
    }
    hudTurnEl.textContent = t('checkers.done', 'Done');
}

function handleGameEnd(winnerSide) {
    gameOver = true;
    gameWinner = winnerSide || 'draw';
    const stats = loadStats();

    if (gameWinner === 'draw') {
        playSfx('click');
        stats.draws++;
    } else if (gameMode === 'ai') {
        if (gameWinner === 'white') {
            playSfx('win');
            stats.wins++;
            spawnBurst(boardEl, null, 22);
        } else {
            playSfx('fail');
            stats.losses++;
        }
    } else {
        playSfx('win');
        if (gameWinner === 'white') stats.wins++;
        else stats.losses++;
        spawnBurst(boardEl, null, 22);
    }

    renderGameEndStatus();
    saveStats(stats);
    updateScoreboard();
    renderBoard();
    updateActionButtons();
    autoSaveGame();
}

function updateStatus() {
    if (gameOver) {
        renderGameEndStatus();
        return;
    }

    if (gameMode === 'ai') {
        statusEl.textContent = turn === 'b'
            ? t('checkers.yourTurn', 'Your Turn (White)')
            : t('checkers.aiThinking', 'AI Thinking...');
        hudTurnEl.textContent = turn === 'b'
            ? t('checkers.white', 'White')
            : t('checkers.ai', 'AI');
    } else {
        statusEl.textContent = turn === 'r'
            ? t('checkers.darkTurn', "Dark's Turn")
            : t('checkers.whiteTurn', "White's Turn");
        hudTurnEl.textContent = turn === 'r'
            ? t('checkers.dark', 'Dark')
            : t('checkers.white', 'White');
    }
}

// --- AI Logic ---
function evaluateBoard(board) {
    let score = 0;
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const piece = board[r][c];
            if (piece === '.') continue;

            const base = PIECE_VALUES[piece] || 0;
            let positional = 0;

            if (piece === 'r') {
                positional += r * 3;
                if (c >= 2 && c <= 5) positional += 2;
            } else if (piece === 'b') {
                positional -= (7 - r) * 3;
                if (c >= 2 && c <= 5) positional -= 2;
            } else if (piece === 'R' || piece === 'B') {
                if (c >= 2 && c <= 5) positional += (piece === 'R' ? 3 : -3);
            }

            if (piece === 'r' && r === 0) positional += 5;
            if (piece === 'b' && r === 7) positional -= 5;

            score += base + positional;
        }
    }
    return score;
}

function minimax(board, depth, isMaximizing, alpha, beta) {
    if (depth === 0) return { score: evaluateBoard(board) };

    const side = isMaximizing ? 'r' : 'b';
    const moves = getAllMovesForSide(board, side);

    if (moves.length === 0) {
        return { score: isMaximizing ? -10000 - depth : 10000 + depth };
    }

    let bestMove = null;
    let bestScore = isMaximizing ? -Infinity : Infinity;

    if (depth <= 2) {
        for (let i = moves.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [moves[i], moves[j]] = [moves[j], moves[i]];
        }
    }

    for (const move of moves) {
        const boardCopy = JSON.parse(JSON.stringify(board));
        const piece = boardCopy[move.fromR][move.fromC];

        if (move.capture) {
            boardCopy[move.capturedR][move.capturedC] = '.';
        }

        boardCopy[move.toR][move.toC] = piece;
        boardCopy[move.fromR][move.fromC] = '.';

        let promoted = false;
        if (piece === 'r' && move.toR === 7) {
            boardCopy[move.toR][move.toC] = 'R';
            promoted = true;
        }
        if (piece === 'b' && move.toR === 0) {
            boardCopy[move.toR][move.toC] = 'B';
            promoted = true;
        }

        let result;
        if (move.capture && !promoted && hasCaptureMoves(move.toR, move.toC, boardCopy)) {
            result = minimaxMultiJump(boardCopy, move.toR, move.toC, depth, isMaximizing, alpha, beta);
        } else {
            result = minimax(boardCopy, depth - 1, !isMaximizing, alpha, beta);
        }

        if (isMaximizing) {
            if (result.score > bestScore) {
                bestScore = result.score;
                bestMove = move;
            }
            alpha = Math.max(alpha, bestScore);
        } else {
            if (result.score < bestScore) {
                bestScore = result.score;
                bestMove = move;
            }
            beta = Math.min(beta, bestScore);
        }
        if (beta <= alpha) break;
    }

    return { score: bestScore, move: bestMove };
}

function minimaxMultiJump(board, r, c, depth, isMaximizing, alpha, beta) {
    const captures = getCaptureMovesForPiece(r, c, board);
    if (captures.length === 0 || depth === 0) {
        return { score: evaluateBoard(board) };
    }

    const piece = board[r][c];
    let bestScore = isMaximizing ? -Infinity : Infinity;

    for (const cap of captures) {
        const boardCopy = JSON.parse(JSON.stringify(board));
        boardCopy[cap.capturedR][cap.capturedC] = '.';
        boardCopy[cap.r][cap.c] = piece;
        boardCopy[r][c] = '.';

        let promoted = false;
        if (piece === 'r' && cap.r === 7) {
            boardCopy[cap.r][cap.c] = 'R';
            promoted = true;
        }
        if (piece === 'b' && cap.r === 0) {
            boardCopy[cap.r][cap.c] = 'B';
            promoted = true;
        }

        let result;
        if (!promoted && hasCaptureMoves(cap.r, cap.c, boardCopy)) {
            result = minimaxMultiJump(boardCopy, cap.r, cap.c, depth - 1, isMaximizing, alpha, beta);
        } else {
            result = minimax(boardCopy, depth - 1, !isMaximizing, alpha, beta);
        }

        if (isMaximizing) {
            bestScore = Math.max(bestScore, result.score);
            alpha = Math.max(alpha, bestScore);
        } else {
            bestScore = Math.min(bestScore, result.score);
            beta = Math.min(beta, bestScore);
        }
        if (beta <= alpha) break;
    }

    return { score: bestScore };
}

function triggerAiMove() {
    if (gameOver || gameMode !== 'ai' || turn !== 'r') return;
    let depth;
    switch (aiDifficulty) {
        case 1: depth = 2; break;
        case 2: depth = 3; break;
        case 3: depth = 4; break;
        case 4: depth = 6; break;
        case 5: depth = 8; break;
        default: depth = 4;
    }

    let finalMove = null;
    if (multiJumpPiece) {
        const captures = getCaptureMovesForPiece(multiJumpPiece.r, multiJumpPiece.c, boardState);
        if (captures.length > 0) {
            finalMove = {
                fromR: multiJumpPiece.r,
                fromC: multiJumpPiece.c,
                toR: captures[0].r,
                toC: captures[0].c,
                capture: true,
                capturedR: captures[0].capturedR,
                capturedC: captures[0].capturedC
            };
        }
    } else {
        const result = minimax(boardState, depth, true, -Infinity, Infinity);
        finalMove = result.move;
    }

    if (finalMove) {
        animateAndMove(finalMove.fromR, finalMove.fromC, finalMove.toR, finalMove.toC, finalMove.capturedR, finalMove.capturedC);
    }
}

// --- Undo & Hint ---
function undoMove() {
    if (isAnimating || undoStack.length === 0) return;
    if (aiTimeoutId) {
        clearTimeout(aiTimeoutId);
        aiTimeoutId = null;
    }

    if (gameMode === 'ai') {
        let snap = undoStack.pop();
        while (snap && snap.turn !== 'b' && undoStack.length > 0) {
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
    if (isAnimating || gameOver) return;
    if (gameMode === 'ai' && turn === 'r') return;

    let bestMove = null;
    if (multiJumpPiece) {
        const captures = getCaptureMovesForPiece(multiJumpPiece.r, multiJumpPiece.c, boardState);
        if (captures.length > 0) {
            bestMove = {
                fromR: multiJumpPiece.r,
                fromC: multiJumpPiece.c,
                toR: captures[0].r,
                toC: captures[0].c
            };
        }
    } else {
        const isMax = turn === 'r';
        const res = minimax(boardState, 4, isMax, -Infinity, Infinity);
        bestMove = res.move;
    }

    if (bestMove) {
        hintMove = bestMove;
        playSfx('click');
        renderBoard();
        const colNames = ['a','b','c','d','e','f','g','h'];
        showToast(t('checkers.hintToast', 'Hint: {from} → {to}', {
            from: `${colNames[bestMove.fromC]}${8 - bestMove.fromR}`,
            to: `${colNames[bestMove.toC]}${8 - bestMove.toR}`
        }), 'fa-lightbulb');
    }
}

// --- Move Log ---
function renderLog() {
    moveLogEl.innerHTML = '';
    const kingTag = t('checkers.kingTag', ' (King)');
    moveLog.forEach((entry, idx) => {
        const displayEntry = String(entry).replace(/ \(King\)$/, kingTag);
        const div = document.createElement('div');
        div.className = 'move-entry';
        div.innerHTML = `<span>#${idx + 1}</span><span>${displayEntry}</span>`;
        moveLogEl.appendChild(div);
    });
    moveLogEl.scrollTop = moveLogEl.scrollHeight;
}

// --- Save / Load ---
function autoSaveGame() {
    const saveState = { boardState, turn, moveLog, lastMove, aiDifficulty, gameMode, gameOver, gameWinner, noCaptureCount, multiJumpPiece, multiJumpFrom };
    try { localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(saveState)); } catch (e) { /* ignore */ }
}

function manualSaveGame() {
    autoSaveGame();
    playSfx('click');
    showToast(t('checkers.gameSaved', 'Game Saved!'), 'fa-floppy-disk');
}

function loadSavedGame() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(AUTOSAVE_KEY)); } catch (e) { saved = null; }
    if (!saved || !saved.boardState) {
        showToast(t('checkers.noSavedGame', 'No saved game found!'), 'fa-circle-exclamation');
        return;
    }

    if (aiTimeoutId) {
        clearTimeout(aiTimeoutId);
        aiTimeoutId = null;
    }

    boardState = saved.boardState;
    turn = saved.turn || 'b';
    moveLog = saved.moveLog || [];
    lastMove = saved.lastMove || null;
    aiDifficulty = saved.aiDifficulty || 3;
    gameMode = saved.gameMode || 'ai';
    gameOver = Boolean(saved.gameOver);
    gameWinner = saved.gameWinner || (gameOver ? (turn === 'r' ? 'white' : 'dark') : null);
    noCaptureCount = saved.noCaptureCount || 0;
    multiJumpPiece = saved.multiJumpPiece || null;
    multiJumpFrom = saved.multiJumpFrom || null;
    undoStack = [];
    hintMove = null;
    selectedSquare = null;
    validMoves = [];

    diffSlider.value = aiDifficulty;
    diffVal.textContent = aiDifficulty;

    btnVsAi.classList.toggle('active', gameMode === 'ai');
    btn2p.classList.toggle('active', gameMode === '2p');
    document.getElementById('ai-difficulty-box').style.display = gameMode === 'ai' ? 'inline-flex' : 'none';

    renderLog();
    renderBoard();
    updateStatus();
    updateActionButtons();
    playSfx('click');
    showToast(t('checkers.gameLoaded', 'Saved game loaded!'), 'fa-folder-open');
}

// --- Event Listeners ---
diffSlider.addEventListener('input', (e) => {
    aiDifficulty = parseInt(e.target.value, 10);
    diffVal.textContent = aiDifficulty;
});

btnVsAi.addEventListener('click', () => {
    playSfx('click');
    gameMode = 'ai';
    btnVsAi.classList.add('active');
    btn2p.classList.remove('active');
    document.getElementById('ai-difficulty-box').style.display = 'inline-flex';
    initBoard();
});

btn2p.addEventListener('click', () => {
    playSfx('click');
    gameMode = '2p';
    btn2p.classList.add('active');
    btnVsAi.classList.remove('active');
    document.getElementById('ai-difficulty-box').style.display = 'none';
    initBoard();
});

document.getElementById('btn-reset').addEventListener('click', () => {
    playSfx('click');
    initBoard();
});

btnUndo.addEventListener('click', undoMove);
btnHint.addEventListener('click', showHint);

document.getElementById('btn-flip').addEventListener('click', () => {
    playSfx('click');
    boardFlipped = !boardFlipped;
    boardEl.classList.toggle('flipped', boardFlipped);
});

document.getElementById('btn-close-stats').addEventListener('click', () => {
    playSfx('click');
    statsOverlay.classList.remove('open');
});
document.getElementById('btn-reset-stats').addEventListener('click', () => {
    playSfx('click');
    saveStats({ wins: 0, losses: 0, draws: 0 });
    updateScoreboard();
    showToast(t('checkers.statsReset', 'Checkers stats reset'), 'fa-rotate-right');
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

function syncTopbarButtonsI18n() {
    const map = [
        ['btn-save', 'checkers.saveGame', 'Save Game'],
        ['btn-load', 'checkers.loadGame', 'Load Game'],
        ['btn-stats', 'checkers.statistics', 'Statistics'],
        ['btn-help', 'checkers.help', 'Help']
    ];
    map.forEach(([id, key, fallback]) => {
        const el = document.getElementById(id);
        if (!el) return;
        const lbl = t(key, fallback);
        el.title = lbl;
        el.setAttribute('aria-label', lbl);
        el.setAttribute('data-am-label-i18n', key);
    });
}

// Mount top-right CG action cluster
if (window.CG && typeof window.CG.mountActions === 'function') {
    window.CG.mountActions({
        extraButtons: [
            {
                id: 'btn-save',
                title: t('checkers.saveGame', 'Save Game'),
                iconHtml: '<i class="fa-solid fa-floppy-disk"></i>',
                onClick: manualSaveGame
            },
            {
                id: 'btn-load',
                title: t('checkers.loadGame', 'Load Game'),
                iconHtml: '<i class="fa-solid fa-folder-open"></i>',
                onClick: loadSavedGame
            },
            {
                id: 'btn-stats',
                title: t('checkers.statistics', 'Statistics'),
                iconHtml: '<i class="fa-solid fa-chart-simple"></i>',
                onClick: () => {
                    playSfx('click');
                    updateScoreboard();
                    statsOverlay.classList.add('open');
                }
            },
            {
                id: 'btn-help',
                title: t('checkers.help', 'Help'),
                iconHtml: '<i class="fa-solid fa-circle-question"></i>',
                onClick: () => {
                    playSfx('click');
                    helpOverlay.classList.add('open');
                }
            }
        ]
    });
    syncTopbarButtonsI18n();
}

if (window.CGI18n && typeof window.CGI18n.onLangChange === 'function') {
    window.CGI18n.onLangChange(() => {
        syncTopbarButtonsI18n();
        renderBoard();
        renderLog();
        updateStatus();
    });
}

// --- Init ---
updateScoreboard();
initBoard();
