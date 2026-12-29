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
const VIEW_MODE_KEY = 'checkers_view_mode';

let viewMode = '2d'; // '2d' | '3d'
let checkers3D = null;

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
let noCaptureCount = 0;
let multiJumpPiece = null;
let multiJumpFrom = null;
let multiJumpCount = 0;
let boardFlipped = false;
let aiTimeoutId = null;
let animTimeoutId = null;
let boardSessionId = 0;
const mpCheckers = { mode: '1v1', localSide: 'b', coopTurn: 0 };

// --- DOM References ---
const gameWrapper = document.getElementById('game-wrapper');
const boardEl = document.getElementById('board');
const board3dWrap = document.getElementById('board-3d-wrap');
const btnView2d = document.getElementById('btn-view-2d');
const btnView3d = document.getElementById('btn-view-3d');
const btnCamReset = document.getElementById('btn-cam-reset');
const btnCamTopdown = document.getElementById('btn-cam-topdown');
const btnCamHud = document.getElementById('btn-cam-hud');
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
    if (!isMotionOn() || !sqEl || !fxLayer || viewMode === '3d') return;
    const rect = sqEl.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;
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
    countWhiteEl.textContent = `White: ${whiteCount} (${whiteKings}K)`;
    countRedEl.textContent = `Dark: ${redCount} (${redKings}K)`;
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
    noCaptureCount = snap.noCaptureCount;
    multiJumpPiece = snap.multiJumpPiece ? { ...snap.multiJumpPiece } : null;
    multiJumpFrom = snap.multiJumpFrom ? { ...snap.multiJumpFrom } : null;
    selectedSquare = null;
    validMoves = [];
    hintMove = null;
}

function updateActionButtons() {
    const mpOn = window.CGMP && CGMP.isActive();
    btnUndo.disabled = mpOn || undoStack.length === 0 || isAnimating;
    btnHint.disabled = mpOn || gameOver || isAnimating || (gameMode === 'ai' && turn === 'r');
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
        jumpBannerEl.textContent = 'Multi-Jump Required!';
    } else if (captureSquares.length > 0) {
        jumpBannerEl.textContent = 'Jump Available!';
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
                pSpan.style.transition = '';
                pSpan.style.transform = '';
                pSpan.style.zIndex = '1';
            } else if (pSpan) {
                pSpan.remove();
            }
        }
    }

    updatePieceCountBar();
    sync3DBoard(captureSquares);
}

function get2DBoardSize() {
    if (!boardEl) return 620;
    const rect = boardEl.getBoundingClientRect();
    return rect.width > 80 ? rect.width : 620;
}

function get3DViewOffsetY() {
    if (!gameWrapper) return 0;
    const rect = gameWrapper.getBoundingClientRect();
    if (rect.height <= 0) return 0;
    const centerY = rect.top + rect.height * 0.5;
    return (window.innerHeight * 0.5) - centerY;
}

function sync3DBoard(captureSquares, force = false) {
    if ((!force && viewMode !== '3d') || !checkers3D) return;
    const caps = Array.isArray(captureSquares)
        ? captureSquares
        : (!gameOver ? getSideCaptureSquares(boardState, turn) : []);
    checkers3D.syncState({
        board: boardState,
        selectedSquare,
        validMoves,
        lastMove,
        hintMove,
        captureSquares: caps,
        multiJumpPiece
    });
}

function ensure3DInitialized() {
    if (checkers3D) return checkers3D;
    if (window.Checkers3D && window.Checkers3D.isSupported() && board3dWrap) {
        checkers3D = window.Checkers3D.init(board3dWrap, {
            onSquareClick: (r, c) => handleSquareClick(r, c)
        });
    }
    return checkers3D;
}

function setViewMode(mode, silent = false) {
    let targetMode = mode === '3d' ? '3d' : '2d';
    // Lazy-init 3D only when actually entering 3D mode (zero 3D assets built in 2D-only sessions)
    if (targetMode === '3d' && !ensure3DInitialized()) {
        targetMode = '2d';
        if (!silent) showToast('3D view requires WebGL', 'fa-triangle-exclamation');
    }

    const prevMode = viewMode;
    viewMode = targetMode;
    const is3d = viewMode === '3d';

    document.body.classList.toggle('view-is-2d', !is3d);
    if (btnView2d) btnView2d.classList.toggle('active', !is3d);
    if (btnView3d) btnView3d.classList.toggle('active', is3d);
    if (btnCamTopdown) btnCamTopdown.classList.remove('active');

    const boardPx = get2DBoardSize();
    const offsetY = get3DViewOffsetY();

    if (silent || !checkers3D || !isMotionOn() || prevMode === viewMode) {
        if (gameWrapper) gameWrapper.classList.toggle('visible-2d', !is3d);
        if (board3dWrap) board3dWrap.classList.toggle('visible-3d', is3d);
        if (checkers3D) {
            checkers3D.setFlipped(boardFlipped);
            if (is3d) {
                sync3DBoard(undefined, true);
                checkers3D.interactive = true;
                checkers3D.setActive(true);
                requestAnimationFrame(() => checkers3D && checkers3D.resize(get3DViewOffsetY()));
            } else {
                checkers3D.interactive = false;
                checkers3D.setActive(false);
            }
        }
    } else if (!is3d) {
        // Seamless 3D -> 2D: swoop overhead, crossfade 2D board in & fade 3D park out to plain background
        checkers3D.setFlipped(boardFlipped);
        checkers3D.setViewOffsetY(offsetY);
        sync3DBoard(undefined, true);
        checkers3D.transitionTo2D(boardPx, {
            onReveal2D: () => {
                if (viewMode === '2d') {
                    if (gameWrapper) gameWrapper.classList.add('visible-2d');
                    if (board3dWrap) board3dWrap.classList.remove('visible-3d');
                }
            },
            onDone: () => {
                if (viewMode === '2d') {
                    if (gameWrapper) gameWrapper.classList.add('visible-2d');
                    if (board3dWrap) board3dWrap.classList.remove('visible-3d');
                }
            }
        });
    } else {
        // Seamless 2D -> 3D: sync 3D board at aligned top-down pose, fade 3D park in & swoop into park view
        checkers3D.setFlipped(boardFlipped);
        checkers3D.setViewOffsetY(offsetY);
        sync3DBoard(undefined, true);
        if (board3dWrap) board3dWrap.classList.add('visible-3d');
        checkers3D.transitionTo3D(boardPx, {
            onHide2D: () => {
                if (viewMode === '3d' && gameWrapper) gameWrapper.classList.remove('visible-2d');
            }
        });
    }

    try { localStorage.setItem(VIEW_MODE_KEY, viewMode); } catch (e) { /* ignore */ }
}

window.addEventListener('resize', () => {
    if (viewMode === '3d' && checkers3D) {
        checkers3D.resize(get3DViewOffsetY());
    }
});

// --- Animated Piece Motion Handler ---
function animateAndMove(fromR, fromC, toR, toC, capturedR = null, capturedC = null) {
    if (viewMode === '3d' && checkers3D && isMotionOn()) {
        const sid = boardSessionId;
        isAnimating = true;
        updateActionButtons();
        checkers3D.animateMove(fromR, fromC, toR, toC, capturedR, capturedC, () => {
            if (sid !== boardSessionId) return;
            makeMove(fromR, fromC, toR, toC, capturedR, capturedC);
            isAnimating = false;
            updateActionButtons();
            afterMoveDispatch(toR, toC);
        });
        return;
    }

    const fromSq = boardEl.children[fromR * 8 + fromC];
    const toSq = boardEl.children[toR * 8 + toC];
    const pieceEl = fromSq ? fromSq.querySelector('.piece') : null;

    if (!isMotionOn() || viewMode === '3d' || !fromSq || !toSq || !pieceEl) {
        makeMove(fromR, fromC, toR, toC, capturedR, capturedC);
        afterMoveDispatch(toR, toC);
        return;
    }

    const sid = boardSessionId;
    isAnimating = true;
    updateActionButtons();

    const fromRect = fromSq.getBoundingClientRect();
    const toRect = toSq.getBoundingClientRect();
    const deltaX = toRect.left - fromRect.left;
    const deltaY = toRect.top - fromRect.top;

    pieceEl.style.zIndex = '100';
    pieceEl.style.transition = 'transform 0.18s ease-in-out';
    pieceEl.style.transform = boardFlipped
        ? `translate(${-deltaX}px, ${-deltaY}px) rotate(180deg)`
        : `translate(${deltaX}px, ${deltaY}px)`;

    animTimeoutId = setTimeout(() => {
        animTimeoutId = null;
        if (sid !== boardSessionId) return;
        makeMove(fromR, fromC, toR, toC, capturedR, capturedC);
        isAnimating = false;
        updateActionButtons();
        afterMoveDispatch(toR, toC);
    }, 185);
}

function afterMoveDispatch(toR, toC) {
    const mpOn = window.CGMP && CGMP.isActive();
    if (multiJumpPiece) {
        selectedSquare = { r: toR, c: toC };
        validMoves = getCaptureMovesForPiece(toR, toC, boardState);
        renderBoard();

        if (gameMode === 'ai' && turn === 'r' && !gameOver) {
            if (!mpOn || CGMP.isHost()) {
                aiTimeoutId = setTimeout(triggerAiMove, 230);
            }
        }
        if (mpOn) mpRefreshCheckersHud();
        return;
    }

    if (gameMode === 'ai' && turn === 'r' && !gameOver) {
        if (!mpOn || CGMP.isHost()) {
            aiTimeoutId = setTimeout(triggerAiMove, 230);
        }
    }
    if (mpOn) mpRefreshCheckersHud();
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
    boardSessionId++;
    if (aiTimeoutId) {
        clearTimeout(aiTimeoutId);
        aiTimeoutId = null;
    }
    if (animTimeoutId) {
        clearTimeout(animTimeoutId);
        animTimeoutId = null;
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
    const mpOn = window.CGMP && CGMP.isActive();
    if (mpOn && !mpCanCheckersAct()) {
        showToast("Wait for your turn!", 'fa-hourglass-half');
        return;
    }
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
                if (mpOn) CGMP.send('move', { fromR, fromC, toR: r, toC: c, capturedR: targetMove.capturedR, capturedC: targetMove.capturedC });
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
            if (mpOn) CGMP.send('move', { fromR, fromC, toR: r, toC: c, capturedR: targetMove.capturedR, capturedC: targetMove.capturedC });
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
        if (viewMode === '3d' && checkers3D && isMotionOn()) checkers3D.spawnBurst(toR, toC, 0xf4b942);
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
    if (window.CGMP && CGMP.isActive() && mpCheckers.mode === 'coop' && turn === 'r') {
        mpCheckers.coopTurn++;
    }

    const opponent = turn;
    const opponentMoves = getAllMovesForSide(boardState, opponent);

    if (opponentMoves.length === 0) {
        const winner = opponent === 'r' ? 'White' : 'Dark';
        handleGameEnd(winner);
        return;
    }

    if (noCaptureCount >= 40) {
        handleGameEnd(null);
        return;
    }

    updateStatus();
    renderBoard();
    updateActionButtons();
    autoSaveGame();
}

function handleGameEnd(winner) {
    gameOver = true;
    if (window.CGMP && CGMP.isActive()) {
        hudTurnEl.textContent = 'Done';
        renderBoard();
        updateActionButtons();
        const players = CGMP.getPlayers();
        if (mpCheckers.mode === '1v1') {
            const localWon = (winner === 'White' && mpCheckers.localSide === 'b') || (winner === 'Dark' && mpCheckers.localSide === 'r');
            const outcome = winner === null ? 'draw' : (localWon ? 'win' : 'loss');
            statusEl.textContent = winner === null ? 'Draw!' : `${winner} Wins!`;
            CGMP.showResult({
                outcome,
                title: winner === null ? 'Draw (40-Move Rule)' : (localWon ? 'You Won!' : `${players.peer ? players.peer.name : 'Opponent'} Won!`),
                subtitle: `${moveLog.length} total moves`,
                stats: [
                    { label: 'Moves', value: moveLog.length },
                    { label: 'Winner', value: winner || 'Draw' }
                ]
            });
        } else {
            const teamWon = winner === 'White';
            const outcome = winner === null ? 'draw' : (teamWon ? 'coop-win' : 'coop-loss');
            CGMP.showResult({
                outcome,
                title: winner === null ? 'Draw!' : (teamWon ? 'Team Victory!' : 'AI Won'),
                subtitle: `Co-op Tag-Team vs AI (Lvl ${aiDifficulty})`,
                stats: [{ label: 'Moves', value: moveLog.length }]
            });
        }
        return;
    }
    const stats = loadStats();

    if (winner === null) {
        statusEl.textContent = "Draw!";
        playSfx('click');
        stats.draws++;
    } else if (gameMode === 'ai') {
        if (winner === 'White') {
            statusEl.textContent = "You Win!";
            playSfx('win');
            stats.wins++;
            spawnBurst(boardEl, null, 22);
            if (viewMode === '3d' && checkers3D && isMotionOn()) checkers3D.spawnBurst(3, 3, 0xf4b942);
        } else {
            statusEl.textContent = "AI Wins!";
            playSfx('fail');
            stats.losses++;
        }
    } else {
        statusEl.textContent = `${winner} Wins!`;
        playSfx('win');
        if (winner === 'White') stats.wins++;
        else stats.losses++;
        spawnBurst(boardEl, null, 22);
        if (viewMode === '3d' && checkers3D && isMotionOn()) checkers3D.spawnBurst(3, 3, 0xf4b942);
    }

    hudTurnEl.textContent = 'Done';
    saveStats(stats);
    updateScoreboard();
    renderBoard();
    updateActionButtons();
    autoSaveGame();
}

function updateStatus() {
    if (gameOver) return;

    if (gameMode === 'ai') {
        statusEl.textContent = turn === 'b' ? "Your Turn (White)" : "AI Thinking...";
        hudTurnEl.textContent = turn === 'b' ? 'White' : 'AI';
    } else {
        statusEl.textContent = turn === 'r' ? "Dark's Turn" : "White's Turn";
        hudTurnEl.textContent = turn === 'r' ? 'Dark' : 'White';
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

function cloneBoardFast(board) {
    return [
        board[0].slice(), board[1].slice(), board[2].slice(), board[3].slice(),
        board[4].slice(), board[5].slice(), board[6].slice(), board[7].slice()
    ];
}

function minimax(board, depth, isMaximizing, alpha, beta, deadline = 0) {
    if (depth === 0) return { score: evaluateBoard(board) };

    const side = isMaximizing ? 'r' : 'b';
    const moves = getAllMovesForSide(board, side);

    if (moves.length === 0) {
        return { score: isMaximizing ? -10000 - depth : 10000 + depth };
    }

    if (depth <= 2) {
        for (let i = moves.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [moves[i], moves[j]] = [moves[j], moves[i]];
        }
    } else {
        // Order captures first for strong alpha-beta pruning
        moves.sort((a, b) => (b.capture ? 1 : 0) - (a.capture ? 1 : 0));
    }

    let bestMove = moves[0];
    let bestScore = isMaximizing ? -Infinity : Infinity;

    for (let i = 0; i < moves.length; i++) {
        if (deadline > 0 && i > 0 && performance.now() > deadline) break;
        const move = moves[i];
        const boardCopy = cloneBoardFast(board);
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
            result = minimaxMultiJump(boardCopy, move.toR, move.toC, depth, isMaximizing, alpha, beta, deadline);
        } else {
            result = minimax(boardCopy, depth - 1, !isMaximizing, alpha, beta, deadline);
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

function minimaxMultiJump(board, r, c, depth, isMaximizing, alpha, beta, deadline = 0) {
    const captures = getCaptureMovesForPiece(r, c, board);
    if (captures.length === 0 || depth === 0) {
        return { score: evaluateBoard(board) };
    }

    const piece = board[r][c];
    let bestScore = isMaximizing ? -Infinity : Infinity;
    let bestCap = captures[0];

    for (let i = 0; i < captures.length; i++) {
        if (deadline > 0 && i > 0 && performance.now() > deadline) break;
        const cap = captures[i];
        const boardCopy = cloneBoardFast(board);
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
            result = minimaxMultiJump(boardCopy, cap.r, cap.c, depth - 1, isMaximizing, alpha, beta, deadline);
        } else {
            result = minimax(boardCopy, depth - 1, !isMaximizing, alpha, beta, deadline);
        }

        if (isMaximizing) {
            if (result.score > bestScore) {
                bestScore = result.score;
                bestCap = cap;
            }
            alpha = Math.max(alpha, bestScore);
        } else {
            if (result.score < bestScore) {
                bestScore = result.score;
                bestCap = cap;
            }
            beta = Math.min(beta, bestScore);
        }
        if (beta <= alpha) break;
    }

    return { score: bestScore, cap: bestCap };
}

function triggerAiMove() {
    if (gameOver || gameMode !== 'ai' || turn !== 'r') return;
    let depth;
    switch (aiDifficulty) {
        case 1: depth = 2; break;
        case 2: depth = 3; break;
        case 3: depth = 4; break;
        case 4: depth = 5; break;
        case 5: depth = 6; break;
        default: depth = 4;
    }

    const deadline = performance.now() + 700;
    let finalMove = null;
    if (multiJumpPiece) {
        const captures = getCaptureMovesForPiece(multiJumpPiece.r, multiJumpPiece.c, boardState);
        if (captures.length > 0) {
            const pick = captures.length === 1
                ? captures[0]
                : (minimaxMultiJump(boardState, multiJumpPiece.r, multiJumpPiece.c, Math.min(depth, 4), true, -Infinity, Infinity, deadline).cap || captures[0]);
            finalMove = {
                fromR: multiJumpPiece.r,
                fromC: multiJumpPiece.c,
                toR: pick.r,
                toC: pick.c,
                capture: true,
                capturedR: pick.capturedR,
                capturedC: pick.capturedC
            };
        }
    } else {
        const result = minimax(boardState, depth, true, -Infinity, Infinity, deadline);
        finalMove = result.move;
    }

    if (finalMove) {
        if (window.CGMP && CGMP.isActive() && CGMP.isHost()) {
            CGMP.send('ai_move', {
                fromR: finalMove.fromR,
                fromC: finalMove.fromC,
                toR: finalMove.toR,
                toC: finalMove.toC,
                capturedR: finalMove.capturedR ?? null,
                capturedC: finalMove.capturedC ?? null
            });
        }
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
        showToast(`Hint: ${colNames[bestMove.fromC]}${8 - bestMove.fromR} → ${colNames[bestMove.toC]}${8 - bestMove.toR}`, 'fa-lightbulb');
    }
}

// --- Move Log ---
function renderLog() {
    moveLogEl.innerHTML = '';
    moveLog.forEach((entry, idx) => {
        const div = document.createElement('div');
        div.className = 'move-entry';
        div.innerHTML = `<span>#${idx + 1}</span><span>${entry}</span>`;
        moveLogEl.appendChild(div);
    });
    moveLogEl.scrollTop = moveLogEl.scrollHeight;
}

// --- Save / Load ---
function autoSaveGame() {
    if (window.CGMP && CGMP.isActive()) return;
    const saveState = { boardState, turn, moveLog, lastMove, aiDifficulty, gameMode, gameOver, noCaptureCount, multiJumpPiece, multiJumpFrom };
    try { localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(saveState)); } catch (e) { /* ignore */ }
}

function manualSaveGame() {
    autoSaveGame();
    playSfx('click');
    showToast("Game Saved!", 'fa-floppy-disk');
}

function loadSavedGame() {
    if (window.CGMP && CGMP.isActive()) {
        showToast("Unavailable during multiplayer", 'fa-circle-info');
        return;
    }
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(AUTOSAVE_KEY)); } catch (e) { saved = null; }
    if (!saved || !saved.boardState) {
        showToast("No saved game found!", 'fa-circle-exclamation');
        return;
    }

    boardSessionId++;
    if (aiTimeoutId) {
        clearTimeout(aiTimeoutId);
        aiTimeoutId = null;
    }
    if (animTimeoutId) {
        clearTimeout(animTimeoutId);
        animTimeoutId = null;
    }

    boardState = saved.boardState;
    turn = saved.turn || 'b';
    moveLog = saved.moveLog || [];
    lastMove = saved.lastMove || null;
    aiDifficulty = saved.aiDifficulty || 3;
    gameMode = saved.gameMode || 'ai';
    gameOver = Boolean(saved.gameOver);
    isAnimating = false;
    noCaptureCount = saved.noCaptureCount || 0;
    multiJumpPiece = saved.multiJumpPiece || null;
    multiJumpFrom = saved.multiJumpFrom || null;
    undoStack = [];
    hintMove = null;
    selectedSquare = multiJumpPiece ? { r: multiJumpPiece.r, c: multiJumpPiece.c } : null;
    validMoves = multiJumpPiece ? getCaptureMovesForPiece(multiJumpPiece.r, multiJumpPiece.c, boardState) : [];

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
    showToast("Saved game loaded!", 'fa-folder-open');

    if (gameMode === 'ai' && turn === 'r' && !gameOver) {
        aiTimeoutId = setTimeout(triggerAiMove, 300);
    }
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
    btnVsAi.classList.add('active');
    btn2p.classList.remove('active');
    document.getElementById('ai-difficulty-box').style.display = 'inline-flex';
    initBoard();
});

btn2p.addEventListener('click', () => {
    if (window.CGMP && CGMP.isActive()) { showToast("Leave multiplayer to change mode", 'fa-circle-info'); return; }
    playSfx('click');
    gameMode = '2p';
    btn2p.classList.add('active');
    btnVsAi.classList.remove('active');
    document.getElementById('ai-difficulty-box').style.display = 'none';
    initBoard();
});

document.getElementById('btn-reset').addEventListener('click', () => {
    if (window.CGMP && CGMP.isActive()) { showToast("Use multiplayer menu for rematch", 'fa-circle-info'); return; }
    playSfx('click');
    initBoard();
});

btnUndo.addEventListener('click', undoMove);
btnHint.addEventListener('click', showHint);

document.getElementById('btn-flip').addEventListener('click', () => {
    playSfx('click');
    boardFlipped = !boardFlipped;
    boardEl.classList.toggle('flipped', boardFlipped);
    if (gameWrapper) gameWrapper.classList.toggle('flipped', boardFlipped);
    if (checkers3D) checkers3D.setFlipped(boardFlipped);
});

if (btnView2d) {
    btnView2d.addEventListener('click', () => {
        if (viewMode === '2d') return;
        playSfx('click');
        setViewMode('2d');
    });
}
if (btnView3d) {
    btnView3d.addEventListener('click', () => {
        if (viewMode === '3d') return;
        playSfx('click');
        setViewMode('3d');
    });
}
if (btnCamReset) {
    btnCamReset.addEventListener('click', () => {
        playSfx('click');
        if (checkers3D) checkers3D.resetCamera();
        if (btnCamTopdown) btnCamTopdown.classList.remove('active');
    });
}
if (btnCamTopdown) {
    btnCamTopdown.addEventListener('click', () => {
        playSfx('click');
        if (checkers3D) {
            const isTop = checkers3D.toggleTopDown();
            btnCamTopdown.classList.toggle('active', isTop);
        }
    });
}
if (btnCamHud) {
    btnCamHud.addEventListener('click', () => {
        playSfx('click');
        const hidden = document.body.classList.toggle('hud-hidden');
        btnCamHud.classList.toggle('active', hidden);
    });
}

document.getElementById('btn-close-stats').addEventListener('click', () => {
    playSfx('click');
    statsOverlay.classList.remove('open');
});
document.getElementById('btn-reset-stats').addEventListener('click', () => {
    playSfx('click');
    saveStats({ wins: 0, losses: 0, draws: 0 });
    updateScoreboard();
    showToast("Checkers stats reset", 'fa-rotate-right');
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
initBoard();
try {
    const savedView = localStorage.getItem(VIEW_MODE_KEY);
    setViewMode(savedView === '3d' ? '3d' : '2d', true);
} catch (e) {
    setViewMode('2d', true);
}

// --- Multiplayer Adapter (1v1 + Co-op) ---
function mpCanCheckersAct() {
    if (!window.CGMP || !CGMP.isActive()) return true;
    if (mpCheckers.mode === '1v1') return turn === mpCheckers.localSide;
    if (turn !== 'b') return false;
    const isHostTurn = (mpCheckers.coopTurn % 2) === 0;
    return CGMP.isHost() ? isHostTurn : !isHostTurn;
}

function mpCountPieces() {
    let w = 0, d = 0;
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            if (isBluePiece(boardState[r][c])) w++;
            else if (isRedPiece(boardState[r][c])) d++;
        }
    }
    return { w, d };
}

function mpRefreshCheckersHud() {
    if (!window.CGMP || !CGMP.isActive()) return;
    const players = CGMP.getPlayers();
    const counts = mpCountPieces();
    const myTurn = mpCanCheckersAct();
    if (mpCheckers.mode === '1v1') {
        const myLabel = mpCheckers.localSide === 'b' ? 'White' : 'Dark';
        const peerLabel = mpCheckers.localSide === 'b' ? 'Dark' : 'White';
        statusEl.textContent = myTurn ? `Your Turn (${myLabel})` : `${players.peer ? players.peer.name : 'Opponent'}'s Turn (${peerLabel})`;
        CGMP.setHud({
            localLabel: `${players.local.name} (${myLabel})`,
            localValue: mpCheckers.localSide === 'b' ? counts.w : counts.d,
            peerLabel: `${players.peer ? players.peer.name : 'Peer'} (${peerLabel})`,
            peerValue: mpCheckers.localSide === 'b' ? counts.d : counts.w,
            status: multiJumpPiece ? 'Multi-jump chain!' : (myTurn ? 'Your move' : 'Opponent moving…'),
            turn: myTurn ? 'local' : 'peer'
        });
    } else {
        const st = turn === 'r' ? 'AI Thinking…' : (myTurn ? 'Your Move (Team White)' : `${players.peer ? players.peer.name : 'Partner'}'s Move`);
        statusEl.textContent = st;
        CGMP.setHud({
            localLabel: 'Team White',
            localValue: counts.w,
            peerLabel: 'AI Dark',
            peerValue: counts.d,
            status: st,
            turn: turn === 'b' ? (myTurn ? 'local' : 'peer') : null
        });
    }
    btnUndo.disabled = true;
    btnHint.disabled = true;
}

if (window.CGMP) {
    CGMP.register({
        id: 'checkers',
        name: 'Checkers',
        href: 'games/checkers.html',
        modes: [
            { id: '1v1', label: '1v1 Checkers', desc: 'Online head-to-head with live multi-jumps' },
            { id: 'coop', label: '1v1 Co-op vs AI', desc: 'Tag-team White pieces against the Checkers AI' }
        ],
        options: [
            { id: 'aiLevel', label: 'Co-op AI', choices: [
                { value: '2', label: 'Easy' },
                { value: '3', label: 'Medium' },
                { value: '4', label: 'Hard' }
            ], default: '3' }
        ],
        onStart(ctx) {
            mpCheckers.mode = ctx.mode;
            mpCheckers.localSide = ctx.isHost ? 'b' : 'r';
            mpCheckers.coopTurn = 0;
            gameMode = ctx.mode === 'coop' ? 'ai' : '2p';
            aiDifficulty = parseInt(ctx.options.aiLevel || '3', 10) || 3;
            diffSlider.value = aiDifficulty;
            diffVal.textContent = aiDifficulty;
            btnVsAi.classList.toggle('active', gameMode === 'ai');
            btn2p.classList.toggle('active', gameMode === '2p');
            document.getElementById('ai-difficulty-box').style.display = gameMode === 'ai' ? 'inline-flex' : 'none';
            boardFlipped = (ctx.mode === '1v1' && !ctx.isHost);
            boardEl.classList.toggle('flipped', boardFlipped);
            if (gameWrapper) gameWrapper.classList.toggle('flipped', boardFlipped);
            if (checkers3D) checkers3D.setFlipped(boardFlipped);
            initBoard();
            mpRefreshCheckersHud();
        },
        onMessage(type, payload) {
            if ((type === 'move' || type === 'ai_move') && payload && !gameOver) {
                const { fromR, fromC, toR, toC, capturedR, capturedC } = payload;
                const validCoord = (n) => Number.isInteger(n) && n >= 0 && n < 8;
                if (!validCoord(fromR) || !validCoord(fromC) || !validCoord(toR) || !validCoord(toC)) return;
                if (boardState[fromR][fromC] === '.') return;
                const capR = validCoord(capturedR) ? capturedR : null;
                const capC = validCoord(capturedC) ? capturedC : null;
                animateAndMove(fromR, fromC, toR, toC, capR, capC);
            }
        },
        onExit() {
            boardFlipped = false;
            boardEl.classList.remove('flipped');
            if (gameWrapper) gameWrapper.classList.remove('flipped');
            if (checkers3D) checkers3D.setFlipped(false);
            gameMode = 'ai';
            btnVsAi.classList.add('active');
            btn2p.classList.remove('active');
            document.getElementById('ai-difficulty-box').style.display = 'inline-flex';
            initBoard();
        }
    });
}
