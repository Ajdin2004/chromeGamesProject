// --- Chess Engine + Fullscreen CG Shell Integration ---
const PIECE_SYMBOLS = {
    'P': '♟', 'R': '♜', 'N': '♞', 'B': '♝', 'Q': '♛', 'K': '♚',
    'p': '♟', 'r': '♜', 'n': '♞', 'b': '♝', 'q': '♛', 'k': '♚'
};

const PIECE_VALUES = {
    'p': 10, 'n': 30, 'b': 30, 'r': 50, 'q': 90, 'k': 900,
    'P': -10, 'N': -30, 'B': -30, 'R': -50, 'Q': -90, 'K': -900
};

const MATERIAL_PTS = { 'p': 1, 'n': 3, 'b': 3, 'r': 5, 'q': 9, 'k': 0 };

const INITIAL_BOARD = [
    ['r','n','b','q','k','b','n','r'],
    ['p','p','p','p','p','p','p','p'],
    ['.','.','.','.','.','.','.','.'],
    ['.','.','.','.','.','.','.','.'],
    ['.','.','.','.','.','.','.','.'],
    ['.','.','.','.','.','.','.','.'],
    ['P','P','P','P','P','P','P','P'],
    ['R','N','B','Q','K','B','N','R']
];

const PUZZLES = [
    {
        name: "Mate in 1 - Scholar's Mate Finish",
        board: [
            ['r','n','b','q','k','b','.','r'],
            ['p','p','p','p','.','p','p','p'],
            ['.','.','.','.','p','.','.','.'],
            ['.','.','.','.','.','.','.','.'],
            ['.','.','B','.','.','.','.','.'],
            ['.','.','.','.','.','Q','.','.'],
            ['P','P','P','P','.','P','P','P'],
            ['R','N','B','.','K','.','N','R']
        ],
        solution: { fromR: 5, fromC: 5, toR: 1, toC: 5 }
    },
    {
        name: "Tactics - Back Rank Smother",
        board: [
            ['.','r','.','.','.','r','k','.'],
            ['p','p','.','.','.','p','p','p'],
            ['.','.','.','.','.','.','.','.'],
            ['.','.','.','.','Q','.','.','.'],
            ['.','.','.','.','.','.','.','.'],
            ['.','.','.','.','.','.','.','.'],
            ['P','P','P','.','.','P','P','P'],
            ['R','.','.','.','.','.','K','.']
        ],
        solution: { fromR: 3, fromC: 4, toR: 0, toC: 4 }
    },
    {
        name: "Mate in 1 - Arabian Corner",
        board: [
            ['.','.','.','.','.','.','.','k'],
            ['.','.','.','.','.','.','p','.'],
            ['.','.','.','.','.','N','.','.'],
            ['.','.','.','.','.','.','.','.'],
            ['.','.','.','.','.','.','.','R'],
            ['.','.','.','.','.','.','.','.'],
            ['.','.','.','.','.','.','.','.'],
            ['.','.','.','.','.','.','K','.']
        ],
        solution: { fromR: 4, fromC: 7, toR: 0, toC: 7 }
    },
    {
        name: "Mate in 1 - Anastasia's Rook",
        board: [
            ['.','.','.','.','.','.','.','.'],
            ['.','.','.','.','N','.','p','k'],
            ['.','.','.','.','.','.','.','.'],
            ['.','.','.','.','.','.','.','.'],
            ['.','.','.','.','R','.','.','.'],
            ['.','.','.','.','.','.','.','.'],
            ['.','.','.','.','.','.','.','.'],
            ['.','.','.','.','.','.','K','.']
        ],
        solution: { fromR: 4, fromC: 4, toR: 4, toC: 7 }
    }
];

const STATS_KEY = 'chess_stats';
const AUTOSAVE_KEY = 'neon_chess_autosave';
const VIEW_MODE_KEY = 'chess_view_mode';

// --- Engine State ---
let viewMode = '2d'; // '2d' | '3d'
let chess3D = null;
let boardState = [];
let turn = 'w';
let selectedSquare = null;
let lastMove = null;
let hintMove = null;
let validMoves = [];
let moveLog = [];
let undoStack = [];
let capturedByWhite = []; // black pieces captured by white
let capturedByBlack = []; // white pieces captured by black
let gameMode = 'ai'; // 'ai' | 'local' | 'puzzle'
let currentPuzzleIdx = 0;
let aiDifficulty = 3;
let isAnimating = false;
let gameOver = false;
let castlingRights = { K: true, Q: true, k: true, q: true };
let enPassantTarget = null;
let halfmoveClock = 0;
let boardFlipped = false;

// Chess Clock State
let clockBaseSeconds = 0; // 0 = untimed
let whiteTime = 0;
let blackTime = 0;
let clockInterval = null;
let aiTimeoutId = null;
let animTimeoutId = null;
let boardSessionId = 0;

// Pending promotion state
let pendingPromotion = null;
const mpChess = { mode: '1v1', localSide: 'w', coopTurn: 0 };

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
const moveLogEl = document.getElementById('move-log');
const diffSlider = document.getElementById('difficulty-slider');
const diffVal = document.getElementById('diff-val');
const btnVsAi = document.getElementById('btn-vs-ai');
const btnLocal = document.getElementById('btn-local');
const btnPuzzles = document.getElementById('btn-puzzles');
const puzzlePanel = document.getElementById('puzzle-panel');
const puzzleDesc = document.getElementById('puzzle-desc');
const clockSelect = document.getElementById('clock-select');
const clockWhiteEl = document.getElementById('clock-white');
const clockBlackEl = document.getElementById('clock-black');
const stripWhite = document.getElementById('strip-white');
const stripBlack = document.getElementById('strip-black');
const labelWhite = document.getElementById('label-white');
const labelBlack = document.getElementById('label-black');
const capturedWhiteEl = document.getElementById('captured-white');
const capturedBlackEl = document.getElementById('captured-black');
const advWhiteEl = document.getElementById('adv-white');
const advBlackEl = document.getElementById('adv-black');
const btnUndo = document.getElementById('btn-undo');
const btnHint = document.getElementById('btn-hint');
const promoOverlay = document.getElementById('promo-overlay');
const promoGrid = document.getElementById('promo-grid');
const statsOverlay = document.getElementById('stats-overlay');
const helpOverlay = document.getElementById('help-overlay');
const statWinsEl = document.getElementById('stat-wins');
const statLossesEl = document.getElementById('stat-losses');
const statDrawsEl = document.getElementById('stat-draws');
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

function spawnParticlesAtElement(el, color, count = 12) {
    if (!isMotionOn() || !el || !fxLayer || viewMode === '3d') return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const themeColor = color || (window.CG ? window.CG.getTheme().accent : '#e4572e');
    for (let i = 0; i < count; i++) {
        const p = document.createElement('div');
        p.className = 'cg-particle';
        p.style.left = `${cx}px`;
        p.style.top = `${cy}px`;
        p.style.background = i % 2 === 0 ? themeColor : '#f4b942';
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const dist = 24 + Math.random() * 44;
        const tx = Math.cos(angle) * dist;
        const ty = Math.sin(angle) * dist;
        fxLayer.appendChild(p);
        p.animate(
            [
                { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
                { transform: `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px)) scale(0.2)`, opacity: 0 }
            ],
            { duration: 480, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' }
        ).onfinish = () => p.remove();
    }
}

// --- Stats Persistence ---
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
    } catch (e) { /* ignore */ }
}

function renderStatsModal() {
    const s = loadStats();
    statWinsEl.textContent = s.wins;
    statLossesEl.textContent = s.losses;
    statDrawsEl.textContent = s.draws;
}

function recordOutcome(outcome) {
    if (gameMode === 'puzzle') return;
    const s = loadStats();
    if (outcome === 'win') s.wins++;
    else if (outcome === 'loss') s.losses++;
    else if (outcome === 'draw') s.draws++;
    saveStats(s);
    renderStatsModal();
}

// --- Clocks ---
function formatClock(secs) {
    const s = Math.max(0, Math.floor(secs));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function stopClock() {
    if (clockInterval) {
        clearInterval(clockInterval);
        clockInterval = null;
    }
}

function startClockIfEnabled() {
    stopClock();
    if (clockBaseSeconds <= 0 || gameOver || gameMode === 'puzzle') return;
    clockInterval = setInterval(() => {
        if (gameOver || pendingPromotion) return;
        if (promoOverlay.classList.contains('open') ||
            statsOverlay.classList.contains('open') ||
            helpOverlay.classList.contains('open')) return;

        if (turn === 'w') {
            whiteTime = Math.max(0, whiteTime - 1);
            if (whiteTime === 0) {
                stopClock();
                gameOver = true;
                statusEl.textContent = "Time Out! Black Wins!";
                playSfx(gameMode === 'ai' ? 'fail' : 'win');
                if (window.CGMP && CGMP.isActive()) mpShowChessEnd('Black', 'Time Out');
                else recordOutcome('loss');
                renderClocks();
                autoSaveGame();
                return;
            }
        } else {
            blackTime = Math.max(0, blackTime - 1);
            if (blackTime === 0) {
                stopClock();
                gameOver = true;
                statusEl.textContent = "Time Out! White Wins!";
                playSfx('win');
                if (window.CGMP && CGMP.isActive()) mpShowChessEnd('White', 'Time Out');
                else recordOutcome('win');
                renderClocks();
                autoSaveGame();
                return;
            }
        }
        renderClocks();
        if (window.CGMP && CGMP.isActive()) mpRefreshChessHud();
    }, 1000);
}

function renderClocks() {
    const enabled = clockBaseSeconds > 0 && gameMode !== 'puzzle';
    clockWhiteEl.classList.toggle('visible', enabled);
    clockBlackEl.classList.toggle('visible', enabled);
    if (!enabled) return;
    clockWhiteEl.textContent = formatClock(whiteTime);
    clockBlackEl.textContent = formatClock(blackTime);
    clockWhiteEl.classList.toggle('low-time', whiteTime <= 20);
    clockBlackEl.classList.toggle('low-time', blackTime <= 20);
}

function renderMaterialAndStrips() {
    stripWhite.classList.toggle('active-turn', !gameOver && turn === 'w');
    stripBlack.classList.toggle('active-turn', !gameOver && turn === 'b');

    labelWhite.textContent = gameMode === 'ai' ? 'White (You)' : 'White';
    labelBlack.textContent = gameMode === 'ai' ? 'Black (AI)' : (gameMode === 'puzzle' ? 'Black (Puzzle)' : 'Black');

    capturedWhiteEl.textContent = capturedByWhite.map(p => PIECE_SYMBOLS[p] || '').join('');
    capturedBlackEl.textContent = capturedByBlack.map(p => PIECE_SYMBOLS[p] || '').join('');

    let whiteMat = 0;
    let blackMat = 0;
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const p = boardState[r][c];
            if (p === '.') continue;
            const pts = MATERIAL_PTS[p.toLowerCase()] || 0;
            if (p === p.toUpperCase()) whiteMat += pts;
            else blackMat += pts;
        }
    }
    const diff = whiteMat - blackMat;
    advWhiteEl.classList.toggle('visible', diff > 0);
    advBlackEl.classList.toggle('visible', diff < 0);
    if (diff > 0) advWhiteEl.textContent = `+${diff}`;
    if (diff < 0) advBlackEl.textContent = `+${Math.abs(diff)}`;
}

// --- Snapshots for Undo ---
function cloneSnapshot() {
    return {
        boardState: JSON.parse(JSON.stringify(boardState)),
        turn,
        castlingRights: { ...castlingRights },
        enPassantTarget: enPassantTarget ? { ...enPassantTarget } : null,
        halfmoveClock,
        moveLog: [...moveLog],
        lastMove: lastMove ? { ...lastMove } : null,
        capturedByWhite: [...capturedByWhite],
        capturedByBlack: [...capturedByBlack],
        whiteTime,
        blackTime,
        gameOver
    };
}

function restoreSnapshot(snap) {
    boardState = JSON.parse(JSON.stringify(snap.boardState));
    turn = snap.turn;
    castlingRights = { ...snap.castlingRights };
    enPassantTarget = snap.enPassantTarget ? { ...snap.enPassantTarget } : null;
    halfmoveClock = snap.halfmoveClock;
    moveLog = [...snap.moveLog];
    lastMove = snap.lastMove ? { ...snap.lastMove } : null;
    capturedByWhite = [...snap.capturedByWhite];
    capturedByBlack = [...snap.capturedByBlack];
    whiteTime = snap.whiteTime;
    blackTime = snap.blackTime;
    gameOver = snap.gameOver;
    selectedSquare = null;
    validMoves = [];
    hintMove = null;
    pendingPromotion = null;
    promoOverlay.classList.remove('open');
}

function updateActionButtons() {
    const mpOn = window.CGMP && CGMP.isActive();
    btnUndo.disabled = mpOn || undoStack.length === 0 || isAnimating;
    btnHint.disabled = mpOn || gameOver || isAnimating || (gameMode === 'ai' && turn === 'b');
}

// --- Board Initialization ---
function initBoard(customBoard = null) {
    boardSessionId++;
    if (aiTimeoutId) {
        clearTimeout(aiTimeoutId);
        aiTimeoutId = null;
    }
    if (animTimeoutId) {
        clearTimeout(animTimeoutId);
        animTimeoutId = null;
    }
    boardState = customBoard
        ? JSON.parse(JSON.stringify(customBoard))
        : JSON.parse(JSON.stringify(INITIAL_BOARD));

    turn = 'w';
    selectedSquare = null;
    lastMove = null;
    hintMove = null;
    validMoves = [];
    moveLog = [];
    undoStack = [];
    capturedByWhite = [];
    capturedByBlack = [];
    isAnimating = false;
    gameOver = false;
    pendingPromotion = null;
    promoOverlay.classList.remove('open');
    castlingRights = { K: true, Q: true, k: true, q: true };
    enPassantTarget = null;
    halfmoveClock = 0;

    whiteTime = clockBaseSeconds;
    blackTime = clockBaseSeconds;

    renderLog();
    renderBoard();
    renderMaterialAndStrips();
    renderClocks();
    updateStatus();
    updateActionButtons();
    startClockIfEnabled();
}

// --- Render Board Grid ---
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

    const whiteInCheck = isInCheck(boardState, 'w');
    const blackInCheck = isInCheck(boardState, 'b');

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
            if ((piece === 'K' && whiteInCheck) || (piece === 'k' && blackInCheck)) {
                sq.classList.add('in-check');
            }

            const isMove = validMoves.some(m => m.r === r && m.c === c);
            if (isMove) {
                if (boardState[r][c] !== '.') sq.classList.add('valid-capture');
                else sq.classList.add('valid-move');
            }

            let pSpan = sq.querySelector('.piece');
            if (piece !== '.') {
                const isWhite = piece === piece.toUpperCase();
                if (!pSpan) {
                    pSpan = document.createElement('span');
                    sq.appendChild(pSpan);
                }
                pSpan.className = `piece ${isWhite ? 'white-piece' : 'black-piece'}`;
                pSpan.innerHTML = `<span class="glyph">${PIECE_SYMBOLS[piece]}</span>`;
                pSpan.style.transition = '';
                pSpan.style.transform = '';
                pSpan.style.zIndex = '1';
            } else if (pSpan) {
                pSpan.remove();
            }
        }
    }

    sync3DBoard(whiteInCheck, blackInCheck);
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

function sync3DBoard(whiteInCheck, blackInCheck, force = false) {
    if ((!force && viewMode !== '3d') || !chess3D) return;
    const wChk = typeof whiteInCheck === 'boolean' ? whiteInCheck : isInCheck(boardState, 'w');
    const bChk = typeof blackInCheck === 'boolean' ? blackInCheck : isInCheck(boardState, 'b');
    chess3D.syncState({
        board: boardState,
        selectedSquare,
        validMoves,
        lastMove,
        hintMove,
        whiteInCheck: wChk,
        blackInCheck: bChk
    });
}

function ensure3DInitialized() {
    if (chess3D) return chess3D;
    if (window.Chess3D && window.Chess3D.isSupported() && board3dWrap) {
        chess3D = window.Chess3D.init(board3dWrap, {
            onSquareClick: (r, c) => handleSquareClick(r, c)
        });
    }
    return chess3D;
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

    if (silent || !chess3D || !isMotionOn() || prevMode === viewMode) {
        if (gameWrapper) gameWrapper.classList.toggle('visible-2d', !is3d);
        if (board3dWrap) board3dWrap.classList.toggle('visible-3d', is3d);
        if (chess3D) {
            chess3D.setFlipped(boardFlipped);
            if (is3d) {
                sync3DBoard(undefined, undefined, true);
                chess3D.interactive = true;
                chess3D.setActive(true);
                requestAnimationFrame(() => chess3D && chess3D.resize(get3DViewOffsetY()));
            } else {
                chess3D.interactive = false;
                chess3D.setActive(false);
            }
        }
    } else if (!is3d) {
        // Seamless 3D -> 2D: swoop overhead, crossfade 2D board in & fade 3D park out to plain background
        chess3D.setFlipped(boardFlipped);
        chess3D.setViewOffsetY(offsetY);
        sync3DBoard(undefined, undefined, true);
        chess3D.transitionTo2D(boardPx, {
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
        chess3D.setFlipped(boardFlipped);
        chess3D.setViewOffsetY(offsetY);
        sync3DBoard(undefined, undefined, true);
        if (board3dWrap) board3dWrap.classList.add('visible-3d');
        chess3D.transitionTo3D(boardPx, {
            onHide2D: () => {
                if (viewMode === '3d' && gameWrapper) gameWrapper.classList.remove('visible-2d');
            }
        });
    }

    try { localStorage.setItem(VIEW_MODE_KEY, viewMode); } catch (e) { /* ignore */ }
}

window.addEventListener('resize', () => {
    if (viewMode === '3d' && chess3D) {
        chess3D.resize(get3DViewOffsetY());
    }
});

// --- Animated Piece Motion Handler ---
function animateAndMove(fromR, fromC, toR, toC, promoPiece = null) {
    const piece = boardState[fromR][fromC];
    const isHumanPromo = !promoPiece &&
        ((piece === 'P' && toR === 0) || (piece === 'p' && toR === 7)) &&
        !(gameMode === 'ai' && turn === 'b');

    if (isHumanPromo) {
        openPromotionPicker(fromR, fromC, toR, toC, piece === 'P' ? 'w' : 'b');
        return;
    }

    if (viewMode === '3d' && chess3D && isMotionOn()) {
        const sid = boardSessionId;
        isAnimating = true;
        updateActionButtons();
        chess3D.animateMove(fromR, fromC, toR, toC, { promoPiece }, () => {
            if (sid !== boardSessionId) return;
            makeMove(fromR, fromC, toR, toC, promoPiece);
            isAnimating = false;
            updateActionButtons();

            const mpOn = window.CGMP && CGMP.isActive();
            if (gameMode === 'ai' && turn === 'b' && !gameOver && (!mpOn || CGMP.isHost())) {
                aiTimeoutId = setTimeout(triggerAiMove, 220);
            }
        });
        return;
    }

    const fromSq = boardEl.children[fromR * 8 + fromC];
    const toSq = boardEl.children[toR * 8 + toC];
    const pieceEl = fromSq ? fromSq.querySelector('.piece') : null;

    if (!isMotionOn() || viewMode === '3d' || !fromSq || !toSq || !pieceEl) {
        makeMove(fromR, fromC, toR, toC, promoPiece);
        const mpOn = window.CGMP && CGMP.isActive();
        if (gameMode === 'ai' && turn === 'b' && !gameOver && (!mpOn || CGMP.isHost())) {
            aiTimeoutId = setTimeout(triggerAiMove, 180);
        }
        return;
    }

    const sid = boardSessionId;
    isAnimating = true;
    updateActionButtons();

    const fromRect = fromSq.getBoundingClientRect();
    const toRect = toSq.getBoundingClientRect();
    const deltaX = toRect.left - fromRect.left;
    const deltaY = toRect.top - fromRect.top;

    const sign = boardFlipped ? -1 : 1;
    pieceEl.style.zIndex = '100';
    pieceEl.style.transition = 'transform 0.18s ease-in-out';
    pieceEl.style.transform = `translate(${deltaX * sign}px, ${deltaY * sign}px)`;

    animTimeoutId = setTimeout(() => {
        animTimeoutId = null;
        if (sid !== boardSessionId) return;
        makeMove(fromR, fromC, toR, toC, promoPiece);
        isAnimating = false;
        updateActionButtons();

        const mpOn = window.CGMP && CGMP.isActive();
        if (gameMode === 'ai' && turn === 'b' && !gameOver && (!mpOn || CGMP.isHost())) {
            aiTimeoutId = setTimeout(triggerAiMove, 220);
        }
    }, 185);
}

function openPromotionPicker(fromR, fromC, toR, toC, side) {
    pendingPromotion = { fromR, fromC, toR, toC, side };
    promoGrid.innerHTML = '';
    const choices = [
        { code: side === 'w' ? 'Q' : 'q', label: 'Queen' },
        { code: side === 'w' ? 'R' : 'r', label: 'Rook' },
        { code: side === 'w' ? 'B' : 'b', label: 'Bishop' },
        { code: side === 'w' ? 'N' : 'n', label: 'Knight' }
    ];
    choices.forEach(ch => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'promo-btn';
        btn.innerHTML = `<span class="${side === 'w' ? 'white-piece' : 'black-piece'}">${PIECE_SYMBOLS[ch.code]}</span><span class="promo-lbl">${ch.label}</span>`;
        btn.addEventListener('click', () => {
            const p = pendingPromotion;
            pendingPromotion = null;
            promoOverlay.classList.remove('open');
            if (p) {
                playSfx('click');
                if (window.CGMP && CGMP.isActive()) {
                    CGMP.send('move', { fromR: p.fromR, fromC: p.fromC, toR: p.toR, toC: p.toC, promo: ch.code, whiteTime, blackTime });
                }
                animateAndMove(p.fromR, p.fromC, p.toR, p.toC, ch.code);
            }
        });
        promoGrid.appendChild(btn);
    });
    promoOverlay.classList.add('open');
}

function handleSquareClick(r, c) {
    if (isAnimating || gameOver || pendingPromotion) return;
    const mpOn = window.CGMP && CGMP.isActive();
    if (mpOn && !mpCanChessAct()) {
        showToast("Wait for your turn!", 'fa-hourglass-half');
        return;
    }
    if (gameMode === 'ai' && turn === 'b') return;

    const piece = boardState[r][c];
    const isWhite = piece !== '.' && piece === piece.toUpperCase();

    // Allow castling by clicking the King then clicking the corner Rook directly
    if (selectedSquare && piece !== '.' && ((turn === 'w' && isWhite) || (turn === 'b' && !isWhite))) {
        const selPiece = boardState[selectedSquare.r][selectedSquare.c];
        if (selPiece.toLowerCase() === 'k' && piece.toLowerCase() === 'r' && r === selectedSquare.r && (c === 7 || c === 0)) {
            const castleCol = c === 7 ? 6 : 2;
            const castleMove = validMoves.find(m => m.r === r && m.c === castleCol);
            if (castleMove) {
                const fromR = selectedSquare.r;
                const fromC = selectedSquare.c;
                selectedSquare = null;
                validMoves = [];
                hintMove = null;
                if (mpOn) {
                    CGMP.send('move', { fromR, fromC, toR: r, toC: castleCol, promo: null, whiteTime, blackTime });
                }
                animateAndMove(fromR, fromC, r, castleCol);
                return;
            }
        }
    }

    if (piece !== '.' && ((turn === 'w' && isWhite) || (turn === 'b' && !isWhite))) {
        selectedSquare = { r, c };
        hintMove = null;
        validMoves = getLegalMovesForPiece(r, c, boardState);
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
            const movingPiece = boardState[fromR][fromC];
            const willPromote = (movingPiece === 'P' && r === 0) || (movingPiece === 'p' && r === 7);
            if (mpOn && !willPromote) {
                CGMP.send('move', { fromR, fromC, toR: r, toC: c, promo: null, whiteTime, blackTime });
            }
            animateAndMove(fromR, fromC, r, c);
        } else {
            selectedSquare = null;
            validMoves = [];
            renderBoard();
        }
    }
}

function makeMove(fromR, fromC, toR, toC, promoPiece = null) {
    const prevSnapshot = cloneSnapshot();

    const piece = boardState[fromR][fromC];
    const target = boardState[toR][toC];
    const type = piece.toLowerCase();

    undoStack.push(prevSnapshot);
    hintMove = null;
    lastMove = { fromR, fromC, toR, toC };

    const isEnPassant = (type === 'p' && toC !== fromC && target === '.');
    const isCapture = target !== '.' || isEnPassant;

    if (isCapture) {
        playSfx('capture');
        const capturedPiece = isEnPassant ? boardState[fromR][toC] : target;
        if (capturedPiece !== '.') {
            if (piece === piece.toUpperCase()) capturedByWhite.push(capturedPiece);
            else capturedByBlack.push(capturedPiece);
        }
        const toSq = boardEl.children[toR * 8 + toC];
        spawnParticlesAtElement(toSq, '#ef4444', 10);
    } else {
        playSfx('move');
    }

    const colNames = ['a','b','c','d','e','f','g','h'];
    let notation;
    const isCastle = (type === 'k' && Math.abs(toC - fromC) === 2);
    if (isCastle) {
        notation = (toC > fromC) ? 'O-O' : 'O-O-O';
    } else {
        notation = `${piece.toUpperCase()}${colNames[fromC]}${8-fromR} → ${colNames[toC]}${8-toR}`;
    }

    boardState[toR][toC] = piece;
    boardState[fromR][fromC] = '.';

    if (isEnPassant) {
        boardState[fromR][toC] = '.';
        notation += ' (e.p.)';
    }

    if (isCastle) {
        const homeRow = fromR;
        if (toC === 6) {
            boardState[homeRow][5] = boardState[homeRow][7];
            boardState[homeRow][7] = '.';
        } else {
            boardState[homeRow][3] = boardState[homeRow][0];
            boardState[homeRow][0] = '.';
        }
    }

    if (piece === 'P' && toR === 0) {
        const chosen = promoPiece && promoPiece.toUpperCase() !== 'K' ? promoPiece.toUpperCase() : 'Q';
        boardState[toR][toC] = chosen;
        notation += ` =${chosen}`;
        playSfx('powerup');
    } else if (piece === 'p' && toR === 7) {
        const chosen = promoPiece && promoPiece.toLowerCase() !== 'k' ? promoPiece.toLowerCase() : 'q';
        boardState[toR][toC] = chosen;
        notation += ` =${chosen.toUpperCase()}`;
        playSfx('powerup');
    }

    if (piece === 'K') { castlingRights.K = false; castlingRights.Q = false; }
    if (piece === 'k') { castlingRights.k = false; castlingRights.q = false; }
    if ((fromR === 7 && fromC === 0) || (toR === 7 && toC === 0)) castlingRights.Q = false;
    if ((fromR === 7 && fromC === 7) || (toR === 7 && toC === 7)) castlingRights.K = false;
    if ((fromR === 0 && fromC === 0) || (toR === 0 && toC === 0)) castlingRights.q = false;
    if ((fromR === 0 && fromC === 7) || (toR === 0 && toC === 7)) castlingRights.k = false;

    if (type === 'p' && Math.abs(toR - fromR) === 2) {
        enPassantTarget = { r: (fromR + toR) / 2, c: fromC };
    } else {
        enPassantTarget = null;
    }

    if (type === 'p' || isCapture) halfmoveClock = 0;
    else halfmoveClock++;

    moveLog.push(notation);
    renderLog();

    if (gameMode === 'puzzle') {
        const puzzle = PUZZLES[currentPuzzleIdx];
        if (fromR === puzzle.solution.fromR && fromC === puzzle.solution.fromC &&
            toR === puzzle.solution.toR && toC === puzzle.solution.toC) {
            gameOver = true;
            statusEl.textContent = "SOLVED! Great Job!";
            playSfx('win');
            spawnParticlesAtElement(boardEl.children[toR * 8 + toC], null, 18);
            if (viewMode === '3d' && chess3D && isMotionOn()) chess3D.spawnCaptureBurst(toR, toC, 0xf4b942);
            renderBoard();
            renderMaterialAndStrips();
            updateActionButtons();
            return;
        } else {
            restoreSnapshot(prevSnapshot);
            undoStack.pop();
            playSfx('fail');
            renderLog();
            statusEl.textContent = "Incorrect Solution. Try Again!";
            renderBoard();
            renderMaterialAndStrips();
            updateActionButtons();
            return;
        }
    }

    turn = turn === 'w' ? 'b' : 'w';
    if (window.CGMP && CGMP.isActive() && mpChess.mode === 'coop' && turn === 'b') {
        mpChess.coopTurn++;
    }

    const opponent = turn;
    const inCheck = isInCheck(boardState, opponent);
    const hasMoves = hasLegalMoves(boardState, opponent);

    if (!hasMoves) {
        gameOver = true;
        stopClock();
        if (inCheck) {
            const winner = opponent === 'w' ? 'Black' : 'White';
            statusEl.textContent = `Checkmate! ${winner} Wins!`;
            playSfx(gameMode === 'ai' && winner === 'Black' ? 'fail' : 'win');
            if (!(window.CGMP && CGMP.isActive())) recordOutcome(winner === 'White' ? 'win' : 'loss');
            spawnParticlesAtElement(boardEl.children[toR * 8 + toC], null, 20);
            if (viewMode === '3d' && chess3D && isMotionOn()) chess3D.spawnCaptureBurst(toR, toC, 0xf4b942);
            if (window.CGMP && CGMP.isActive()) mpShowChessEnd(winner, 'Checkmate');
        } else {
            statusEl.textContent = "Stalemate! It's a Draw!";
            playSfx('click');
            if (!(window.CGMP && CGMP.isActive())) recordOutcome('draw');
            if (window.CGMP && CGMP.isActive()) mpShowChessEnd(null, 'Stalemate');
        }
        renderBoard();
        renderMaterialAndStrips();
        updateActionButtons();
        autoSaveGame();
        return;
    }

    if (isInsufficientMaterial(boardState)) {
        gameOver = true;
        stopClock();
        statusEl.textContent = "Draw - Insufficient Material!";
        playSfx('click');
        if (!(window.CGMP && CGMP.isActive())) recordOutcome('draw');
        if (window.CGMP && CGMP.isActive()) mpShowChessEnd(null, 'Insufficient Material');
        renderBoard();
        renderMaterialAndStrips();
        updateActionButtons();
        autoSaveGame();
        return;
    }
    if (halfmoveClock >= 100) {
        gameOver = true;
        stopClock();
        statusEl.textContent = "Draw - 50 Move Rule!";
        playSfx('click');
        if (!(window.CGMP && CGMP.isActive())) recordOutcome('draw');
        if (window.CGMP && CGMP.isActive()) mpShowChessEnd(null, '50-Move Rule');
        renderBoard();
        renderMaterialAndStrips();
        updateActionButtons();
        autoSaveGame();
        return;
    }

    if (inCheck && !isCapture) {
        playSfx('hit');
    }

    updateStatus();
    renderBoard();
    renderMaterialAndStrips();
    updateActionButtons();
    autoSaveGame();
    if (window.CGMP && CGMP.isActive()) mpRefreshChessHud();
}

// --- Attack / Check Detection (Direct, Fast, Accurate Pawn Diagonals) ---
function cloneBoardFast(board) {
    return [
        board[0].slice(), board[1].slice(), board[2].slice(), board[3].slice(),
        board[4].slice(), board[5].slice(), board[6].slice(), board[7].slice()
    ];
}

function isSquareAttacked(board, r, c, byWhite) {
    // 1. Pawn attacks (diagonal only, works even on empty squares)
    const pawnChar = byWhite ? 'P' : 'p';
    const pawnRow = byWhite ? r + 1 : r - 1;
    if (pawnRow >= 0 && pawnRow < 8) {
        if (c > 0 && board[pawnRow][c - 1] === pawnChar) return true;
        if (c < 7 && board[pawnRow][c + 1] === pawnChar) return true;
    }

    // 2. Knight attacks
    const knightChar = byWhite ? 'N' : 'n';
    const knOffsets = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
    for (let i = 0; i < 8; i++) {
        const nr = r + knOffsets[i][0];
        const nc = c + knOffsets[i][1];
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc] === knightChar) return true;
    }

    // 3. King attacks
    const kingChar = byWhite ? 'K' : 'k';
    for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc] === kingChar) return true;
        }
    }

    // 4. Orthogonal rays (Rook / Queen)
    const rookChar = byWhite ? 'R' : 'r';
    const queenChar = byWhite ? 'Q' : 'q';
    const orthoDirs = [[-1,0],[1,0],[0,-1],[0,1]];
    for (let i = 0; i < 4; i++) {
        let nr = r + orthoDirs[i][0];
        let nc = c + orthoDirs[i][1];
        while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
            const p = board[nr][nc];
            if (p !== '.') {
                if (p === rookChar || p === queenChar) return true;
                break;
            }
            nr += orthoDirs[i][0];
            nc += orthoDirs[i][1];
        }
    }

    // 5. Diagonal rays (Bishop / Queen)
    const bishopChar = byWhite ? 'B' : 'b';
    const diagDirs = [[-1,-1],[-1,1],[1,-1],[1,1]];
    for (let i = 0; i < 4; i++) {
        let nr = r + diagDirs[i][0];
        let nc = c + diagDirs[i][1];
        while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
            const p = board[nr][nc];
            if (p !== '.') {
                if (p === bishopChar || p === queenChar) return true;
                break;
            }
            nr += diagDirs[i][0];
            nc += diagDirs[i][1];
        }
    }

    return false;
}

function isInCheck(board, side) {
    const kingChar = side === 'w' ? 'K' : 'k';
    let kingR = -1, kingC = -1;
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            if (board[r][c] === kingChar) {
                kingR = r;
                kingC = c;
                break;
            }
        }
        if (kingR !== -1) break;
    }
    if (kingR === -1) return false;
    return isSquareAttacked(board, kingR, kingC, side !== 'w');
}

function getLegalMovesForPiece(r, c, board, allowSpecial = true) {
    const piece = board[r][c];
    if (piece === '.') return [];
    const side = piece === piece.toUpperCase() ? 'w' : 'b';
    const rawMoves = getValidMovesForPiece(r, c, board, allowSpecial);

    const type = piece.toLowerCase();
    if (type === 'k' && allowSpecial) {
        const homeRow = side === 'w' ? 7 : 0;
        if (r === homeRow && c === 4) {
            const enemyIsWhite = side !== 'w';
            const rookChar = side === 'w' ? 'R' : 'r';
            const kRight = side === 'w' ? castlingRights.K : castlingRights.k;
            const qRight = side === 'w' ? castlingRights.Q : castlingRights.q;

            if (kRight &&
                board[homeRow][5] === '.' && board[homeRow][6] === '.' &&
                board[homeRow][7] === rookChar &&
                !isSquareAttacked(board, homeRow, 4, enemyIsWhite) &&
                !isSquareAttacked(board, homeRow, 5, enemyIsWhite) &&
                !isSquareAttacked(board, homeRow, 6, enemyIsWhite)) {
                rawMoves.push({ r: homeRow, c: 6 });
            }
            if (qRight &&
                board[homeRow][1] === '.' && board[homeRow][2] === '.' && board[homeRow][3] === '.' &&
                board[homeRow][0] === rookChar &&
                !isSquareAttacked(board, homeRow, 4, enemyIsWhite) &&
                !isSquareAttacked(board, homeRow, 3, enemyIsWhite) &&
                !isSquareAttacked(board, homeRow, 2, enemyIsWhite)) {
                rawMoves.push({ r: homeRow, c: 2 });
            }
        }
    }

    return rawMoves.filter(move => {
        const boardCopy = cloneBoardFast(board);
        boardCopy[move.r][move.c] = piece;
        boardCopy[r][c] = '.';
        if (type === 'p' && move.c !== c && board[move.r][move.c] === '.') {
            boardCopy[r][move.c] = '.';
        }
        return !isInCheck(boardCopy, side);
    });
}

function hasLegalMoves(board, side) {
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const piece = board[r][c];
            if (piece === '.') continue;
            const isSidePiece = side === 'w' ? piece === piece.toUpperCase() : piece === piece.toLowerCase();
            if (isSidePiece && getLegalMovesForPiece(r, c, board).length > 0) {
                return true;
            }
        }
    }
    return false;
}

function isInsufficientMaterial(board) {
    const minors = [];
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const piece = board[r][c];
            if (piece === '.' || piece.toLowerCase() === 'k') continue;
            const type = piece.toLowerCase();
            if (type === 'p' || type === 'r' || type === 'q') return false;
            minors.push(type);
        }
    }
    return minors.length <= 1;
}

function getValidMovesForPiece(r, c, board, allowEnPassant = true) {
    const piece = board[r][c];
    if (piece === '.') return [];

    const isWhite = piece === piece.toUpperCase();
    const type = piece.toLowerCase();
    const moves = [];

    const isEnemy = (target) => {
        if (target === '.') return false;
        return isWhite ? target === target.toLowerCase() : target === target.toUpperCase();
    };

    const addMove = (tr, tc) => {
        if (tr >= 0 && tr < 8 && tc >= 0 && tc < 8) {
            const target = board[tr][tc];
            if (target === '.' || isEnemy(target)) {
                moves.push({ r: tr, c: tc });
                return target === '.';
            }
        }
        return false;
    };

    if (type === 'p') {
        const dir = isWhite ? -1 : 1;
        const startRow = isWhite ? 6 : 1;

        if (board[r + dir] && board[r + dir][c] === '.') {
            moves.push({ r: r + dir, c });
            if (r === startRow && board[r + 2 * dir] && board[r + 2 * dir][c] === '.') {
                moves.push({ r: r + 2 * dir, c });
            }
        }
        [-1, 1].forEach(dc => {
            if (c + dc >= 0 && c + dc < 8 && board[r + dir]) {
                const target = board[r + dir][c + dc];
                if (target !== '.' && isEnemy(target)) {
                    moves.push({ r: r + dir, c: c + dc });
                } else if (allowEnPassant && target === '.' && enPassantTarget &&
                         enPassantTarget.r === r + dir && enPassantTarget.c === c + dc) {
                    moves.push({ r: r + dir, c: c + dc });
                }
            }
        });
    }

    if (type === 'n') {
        const offsets = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
        offsets.forEach(([dr, dc]) => addMove(r + dr, c + dc));
    }

    const rayDirections = {
        'b': [[-1,-1],[-1,1],[1,-1],[1,1]],
        'r': [[-1,0],[1,0],[0,-1],[0,1]],
        'q': [[-1,-1],[-1,1],[1,-1],[1,1],[-1,0],[1,0],[0,-1],[0,1]],
        'k': [[-1,-1],[-1,1],[1,-1],[1,1],[-1,0],[1,0],[0,-1],[0,1]]
    };

    if (rayDirections[type]) {
        rayDirections[type].forEach(([dr, dc]) => {
            let step = 1;
            while (addMove(r + dr * step, c + dc * step)) {
                if (type === 'k') break;
                step++;
            }
        });
    }

    return moves;
}

function evaluateBoard(board) {
    let score = 0;
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const piece = board[r][c];
            if (piece !== '.') score += PIECE_VALUES[piece] || 0;
        }
    }
    return score;
}

function minimax(board, depth, isMaximizing, alpha, beta, ply = 0, deadline = 0) {
    const side = isMaximizing ? 'b' : 'w';
    const allowSpecial = ply === 0;
    const allMoves = [];

    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const piece = board[r][c];
            if (piece !== '.' && ((side === 'w' && piece === piece.toUpperCase()) || (side === 'b' && piece === piece.toLowerCase()))) {
                const moves = getLegalMovesForPiece(r, c, board, allowSpecial);
                for (let i = 0; i < moves.length; i++) {
                    const m = moves[i];
                    const capVal = board[m.r][m.c] !== '.' ? Math.abs(PIECE_VALUES[board[m.r][m.c]] || 0) : 0;
                    allMoves.push({ fromR: r, fromC: c, toR: m.r, toC: m.c, piece, capVal });
                }
            }
        }
    }

    if (allMoves.length === 0) {
        const inCheck = isInCheck(board, side);
        if (inCheck) {
            return { score: isMaximizing ? -(100000 - ply) : (100000 - ply), move: null };
        }
        return { score: 0, move: null };
    }

    // Order captures first for much stronger alpha-beta cutoffs
    allMoves.sort((a, b) => b.capVal - a.capVal);

    let bestMove = allMoves[0];
    let bestScore = isMaximizing ? -Infinity : Infinity;

    for (let i = 0; i < allMoves.length; i++) {
        if (deadline > 0 && i > 0 && performance.now() > deadline) break;
        const mv = allMoves[i];
        const boardCopy = cloneBoardFast(board);
        boardCopy[mv.toR][mv.toC] = mv.piece;
        boardCopy[mv.fromR][mv.fromC] = '.';
        if (mv.piece.toLowerCase() === 'p' && mv.toC !== mv.fromC && board[mv.toR][mv.toC] === '.') {
            boardCopy[mv.fromR][mv.toC] = '.';
        }
        if (mv.piece.toLowerCase() === 'k' && Math.abs(mv.toC - mv.fromC) === 2) {
            if (mv.toC === 6) {
                boardCopy[mv.fromR][5] = boardCopy[mv.fromR][7];
                boardCopy[mv.fromR][7] = '.';
            } else {
                boardCopy[mv.fromR][3] = boardCopy[mv.fromR][0];
                boardCopy[mv.fromR][0] = '.';
            }
        }
        if (mv.piece === 'P' && mv.toR === 0) boardCopy[mv.toR][mv.toC] = 'Q';
        if (mv.piece === 'p' && mv.toR === 7) boardCopy[mv.toR][mv.toC] = 'q';

        let result;
        if (depth <= 1) {
            result = { score: evaluateBoard(boardCopy) };
        } else {
            result = minimax(boardCopy, depth - 1, !isMaximizing, alpha, beta, ply + 1, deadline);
        }

        if (isMaximizing) {
            if (result.score > bestScore) {
                bestScore = result.score;
                bestMove = { fromR: mv.fromR, fromC: mv.fromC, toR: mv.toR, toC: mv.toC };
            }
            alpha = Math.max(alpha, bestScore);
        } else {
            if (result.score < bestScore) {
                bestScore = result.score;
                bestMove = { fromR: mv.fromR, fromC: mv.fromC, toR: mv.toR, toC: mv.toC };
            }
            beta = Math.min(beta, bestScore);
        }
        if (beta <= alpha) break;
    }

    return { score: bestScore, move: bestMove };
}

const DIFFICULTY_LEVELS = {
    1: { depth: 1, randomness: 0.6 },
    2: { depth: 1, randomness: 0.2 },
    3: { depth: 2, randomness: 0.1 },
    4: { depth: 2, randomness: 0.0 },
    5: { depth: 3, randomness: 0.0 }
};

function triggerAiMove() {
    if (gameOver || gameMode !== 'ai' || turn !== 'b') return;
    const config = DIFFICULTY_LEVELS[aiDifficulty] || DIFFICULTY_LEVELS[3];

    if (Math.random() < config.randomness) {
        const allMoves = [];
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const piece = boardState[r][c];
                if (piece !== '.' && piece === piece.toLowerCase()) {
                    getLegalMovesForPiece(r, c, boardState).forEach(m =>
                        allMoves.push({ fromR: r, fromC: c, toR: m.r, toC: m.c }));
                }
            }
        }
        if (allMoves.length > 0) {
            const mv = allMoves[Math.floor(Math.random() * allMoves.length)];
            if (window.CGMP && CGMP.isActive() && CGMP.isHost()) {
                CGMP.send('ai_move', { fromR: mv.fromR, fromC: mv.fromC, toR: mv.toR, toC: mv.toC, promo: 'q' });
            }
            animateAndMove(mv.fromR, mv.fromC, mv.toR, mv.toC);
        }
        return;
    }

    const deadline = performance.now() + 900;
    const result = minimax(boardState, config.depth, true, -Infinity, Infinity, 0, deadline);
    if (result.move) {
        if (window.CGMP && CGMP.isActive() && CGMP.isHost()) {
            CGMP.send('ai_move', { fromR: result.move.fromR, fromC: result.move.fromC, toR: result.move.toR, toC: result.move.toC, promo: 'q' });
        }
        animateAndMove(result.move.fromR, result.move.fromC, result.move.toR, result.move.toC);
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
        // Pop until it's White's turn again (or stack empty)
        let snap = undoStack.pop();
        while (snap && snap.turn !== 'w' && undoStack.length > 0) {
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
    renderMaterialAndStrips();
    renderClocks();
    updateStatus();
    updateActionButtons();
    startClockIfEnabled();
    autoSaveGame();
}

function showHint() {
    if (isAnimating || gameOver) return;
    if (gameMode === 'ai' && turn === 'b') return;

    if (gameMode === 'puzzle') {
        const sol = PUZZLES[currentPuzzleIdx].solution;
        hintMove = { ...sol };
    } else {
        const isMax = turn === 'b';
        const res = minimax(boardState, 2, isMax, -Infinity, Infinity);
        if (res.move) {
            hintMove = res.move;
        }
    }

    if (hintMove) {
        playSfx('click');
        renderBoard();
        const colNames = ['a','b','c','d','e','f','g','h'];
        showToast(`Hint: ${colNames[hintMove.fromC]}${8 - hintMove.fromR} → ${colNames[hintMove.toC]}${8 - hintMove.toR}`, 'fa-lightbulb');
    }
}

// --- Save / Load ---
function autoSaveGame() {
    if ((gameMode !== 'ai' && gameMode !== 'local') || (window.CGMP && CGMP.isActive())) return;
    const saveState = {
        boardState, turn, moveLog, lastMove, aiDifficulty,
        gameMode, castlingRights, enPassantTarget, halfmoveClock,
        capturedByWhite, capturedByBlack, clockBaseSeconds, whiteTime, blackTime, gameOver
    };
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

function syncModeUI(mode) {
    btnVsAi.classList.toggle('active', mode === 'ai');
    btnLocal.classList.toggle('active', mode === 'local');
    btnPuzzles.classList.toggle('active', mode === 'puzzle');
    puzzlePanel.style.display = mode === 'puzzle' ? 'flex' : 'none';
    document.getElementById('ai-difficulty-box').style.display = mode === 'ai' ? 'inline-flex' : 'none';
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

    gameMode = saved.gameMode || 'ai';
    boardState = saved.boardState;
    turn = saved.turn || 'w';
    moveLog = saved.moveLog || [];
    lastMove = saved.lastMove || null;
    aiDifficulty = saved.aiDifficulty || 3;
    castlingRights = saved.castlingRights || { K: true, Q: true, k: true, q: true };
    enPassantTarget = saved.enPassantTarget || null;
    halfmoveClock = saved.halfmoveClock || 0;
    capturedByWhite = saved.capturedByWhite || [];
    capturedByBlack = saved.capturedByBlack || [];
    clockBaseSeconds = saved.clockBaseSeconds || 0;
    whiteTime = saved.whiteTime || clockBaseSeconds;
    blackTime = saved.blackTime || clockBaseSeconds;
    gameOver = Boolean(saved.gameOver);
    isAnimating = false;
    undoStack = [];
    hintMove = null;
    selectedSquare = null;
    validMoves = [];

    diffSlider.value = aiDifficulty;
    diffVal.textContent = aiDifficulty;
    clockSelect.value = String(clockBaseSeconds);

    syncModeUI(gameMode);
    renderLog();
    renderBoard();
    renderMaterialAndStrips();
    renderClocks();
    updateStatus();
    updateActionButtons();
    startClockIfEnabled();
    playSfx('click');
    showToast("Saved game loaded!", 'fa-folder-open');

    if (gameMode === 'ai' && turn === 'b' && !gameOver) {
        aiTimeoutId = setTimeout(triggerAiMove, 300);
    }
}

function updateStatus() {
    if (gameMode === 'puzzle') return;
    if (gameOver) return;

    const inCheck = isInCheck(boardState, turn);
    const checkSuffix = inCheck ? " - CHECK!" : "";

    if (gameMode === 'ai') {
        statusEl.textContent = turn === 'w'
            ? `White's Turn (You)${checkSuffix}`
            : `Black's Turn (AI Thinking...)${checkSuffix}`;
    } else if (gameMode === 'local') {
        statusEl.textContent = turn === 'w'
            ? `White's Turn${checkSuffix}`
            : `Black's Turn${checkSuffix}`;
    }
}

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

// --- Event Wiring ---
diffSlider.addEventListener('input', (e) => {
    aiDifficulty = parseInt(e.target.value, 10);
    diffVal.textContent = aiDifficulty;
});

clockSelect.addEventListener('change', (e) => {
    if (window.CGMP && CGMP.isActive()) {
        clockSelect.value = String(clockBaseSeconds);
        showToast("Clock locked during multiplayer", 'fa-circle-info');
        return;
    }
    clockBaseSeconds = parseInt(e.target.value, 10) || 0;
    playSfx('click');
    if (gameMode === 'puzzle') loadPuzzle(currentPuzzleIdx);
    else initBoard();
});

btnVsAi.addEventListener('click', () => {
    if (window.CGMP && CGMP.isActive()) { showToast("Leave multiplayer to change mode", 'fa-circle-info'); return; }
    playSfx('click');
    gameMode = 'ai';
    syncModeUI(gameMode);
    initBoard();
});

btnLocal.addEventListener('click', () => {
    if (window.CGMP && CGMP.isActive()) { showToast("Leave multiplayer to change mode", 'fa-circle-info'); return; }
    playSfx('click');
    gameMode = 'local';
    syncModeUI(gameMode);
    initBoard();
});

btnPuzzles.addEventListener('click', () => {
    if (window.CGMP && CGMP.isActive()) { showToast("Leave multiplayer to change mode", 'fa-circle-info'); return; }
    playSfx('click');
    gameMode = 'puzzle';
    syncModeUI(gameMode);
    currentPuzzleIdx = 0;
    loadPuzzle(0);
});

document.getElementById('btn-next-puzzle').addEventListener('click', () => {
    if (window.CGMP && CGMP.isActive()) return;
    playSfx('click');
    currentPuzzleIdx = (currentPuzzleIdx + 1) % PUZZLES.length;
    loadPuzzle(currentPuzzleIdx);
});

function loadPuzzle(idx) {
    const puzzle = PUZZLES[idx];
    puzzleDesc.textContent = puzzle.name;
    initBoard(puzzle.board);
    statusEl.textContent = "White to Move";
}

document.getElementById('btn-reset').addEventListener('click', () => {
    if (window.CGMP && CGMP.isActive()) { showToast("Use multiplayer menu for rematch", 'fa-circle-info'); return; }
    playSfx('click');
    if (gameMode === 'puzzle') loadPuzzle(currentPuzzleIdx);
    else initBoard();
});

btnUndo.addEventListener('click', undoMove);
btnHint.addEventListener('click', showHint);

document.getElementById('btn-flip').addEventListener('click', () => {
    playSfx('click');
    boardFlipped = !boardFlipped;
    boardEl.classList.toggle('flipped', boardFlipped);
    if (gameWrapper) gameWrapper.classList.toggle('flipped', boardFlipped);
    if (chess3D) chess3D.setFlipped(boardFlipped);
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
        if (chess3D) chess3D.resetCamera();
        if (btnCamTopdown) btnCamTopdown.classList.remove('active');
    });
}
if (btnCamTopdown) {
    btnCamTopdown.addEventListener('click', () => {
        playSfx('click');
        if (chess3D) {
            const isTop = chess3D.toggleTopDown();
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

// Modal controls
document.getElementById('btn-close-stats').addEventListener('click', () => {
    playSfx('click');
    statsOverlay.classList.remove('open');
});
document.getElementById('btn-reset-stats').addEventListener('click', () => {
    playSfx('click');
    saveStats({ wins: 0, losses: 0, draws: 0 });
    renderStatsModal();
    showToast("Chess stats reset", 'fa-rotate-right');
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
                    renderStatsModal();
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

// Init
renderStatsModal();
syncModeUI(gameMode);
initBoard();
try {
    const savedView = localStorage.getItem(VIEW_MODE_KEY);
    setViewMode(savedView === '3d' ? '3d' : '2d', true);
} catch (e) {
    setViewMode('2d', true);
}

// --- Multiplayer Adapter (1v1 + Co-op) ---
function mpCanChessAct() {
    if (!window.CGMP || !CGMP.isActive()) return true;
    if (mpChess.mode === '1v1') return turn === mpChess.localSide;
    if (turn !== 'w') return false;
    const isHostTurn = (mpChess.coopTurn % 2) === 0;
    return CGMP.isHost() ? isHostTurn : !isHostTurn;
}

function mpShowChessEnd(winner, reason) {
    const players = CGMP.getPlayers();
    if (mpChess.mode === '1v1') {
        const localWon = (winner === 'White' && mpChess.localSide === 'w') || (winner === 'Black' && mpChess.localSide === 'b');
        const outcome = winner === null ? 'draw' : (localWon ? 'win' : 'loss');
        CGMP.showResult({
            outcome,
            title: winner === null ? `Draw (${reason})` : (localWon ? 'You Won!' : `${players.peer ? players.peer.name : 'Opponent'} Won!`),
            subtitle: `${reason} · ${moveLog.length} half-moves`,
            stats: [
                { label: 'Result', value: winner ? `${winner} Wins` : 'Draw' },
                { label: 'Moves', value: Math.ceil(moveLog.length / 2) }
            ]
        });
    } else {
        const teamWon = winner === 'White';
        const outcome = winner === null ? 'draw' : (teamWon ? 'coop-win' : 'coop-loss');
        CGMP.showResult({
            outcome,
            title: winner === null ? `Draw (${reason})` : (teamWon ? 'Team Checkmate!' : 'AI Won'),
            subtitle: `Co-op vs AI (Lvl ${aiDifficulty}) · ${reason}`,
            stats: [{ label: 'Moves', value: Math.ceil(moveLog.length / 2) }]
        });
    }
}

function mpRefreshChessHud() {
    if (!window.CGMP || !CGMP.isActive()) return;
    const players = CGMP.getPlayers();
    const myTurn = mpCanChessAct();
    const inCheck = isInCheck(boardState, turn);
    const chk = inCheck ? ' · CHECK!' : '';
    if (mpChess.mode === '1v1') {
        const myLbl = mpChess.localSide === 'w' ? 'White' : 'Black';
        const peerLbl = mpChess.localSide === 'w' ? 'Black' : 'White';
        statusEl.textContent = (myTurn ? `Your Turn (${myLbl})` : `${players.peer ? players.peer.name : 'Opponent'}'s Turn (${peerLbl})`) + chk;
        CGMP.setHud({
            localLabel: `${players.local.name} (${myLbl})`,
            localValue: clockBaseSeconds > 0 ? formatClock(mpChess.localSide === 'w' ? whiteTime : blackTime) : myLbl,
            peerLabel: `${players.peer ? players.peer.name : 'Peer'} (${peerLbl})`,
            peerValue: clockBaseSeconds > 0 ? formatClock(mpChess.localSide === 'w' ? blackTime : whiteTime) : peerLbl,
            status: (myTurn ? 'Your move' : 'Waiting…') + chk,
            turn: myTurn ? 'local' : 'peer'
        });
    } else {
        const st = (turn === 'b' ? 'AI Thinking…' : (myTurn ? 'Your Move (Team White)' : `${players.peer ? players.peer.name : 'Partner'}'s Move`)) + chk;
        statusEl.textContent = st;
        CGMP.setHud({
            localLabel: 'Team White',
            localValue: `Move ${Math.floor(moveLog.length / 2) + 1}`,
            peerLabel: 'AI Black',
            peerValue: `Lvl ${aiDifficulty}`,
            status: st,
            turn: turn === 'w' ? (myTurn ? 'local' : 'peer') : null
        });
    }
}

if (window.CGMP) {
    CGMP.register({
        id: 'chess',
        name: 'Chess',
        href: 'games/chess.html',
        modes: [
            { id: '1v1', label: '1v1 Chess', desc: 'Online head-to-head with optional Blitz/Rapid clocks' },
            { id: 'coop', label: '1v1 Co-op vs AI', desc: 'Alternate White moves together against the Chess AI' }
        ],
        options: [
            { id: 'clock', label: 'Clock (1v1)', choices: [
                { value: '0', label: 'No Clock' },
                { value: '180', label: '3 min' },
                { value: '300', label: '5 min' },
                { value: '600', label: '10 min' }
            ], default: '300' },
            { id: 'aiLevel', label: 'Co-op AI', choices: [
                { value: '2', label: 'Easy' },
                { value: '3', label: 'Medium' },
                { value: '4', label: 'Hard' }
            ], default: '3' }
        ],
        onStart(ctx) {
            mpChess.mode = ctx.mode;
            mpChess.localSide = ctx.isHost ? 'w' : 'b';
            mpChess.coopTurn = 0;
            gameMode = ctx.mode === 'coop' ? 'ai' : 'local';
            clockBaseSeconds = ctx.mode === '1v1' ? (parseInt(ctx.options.clock || '0', 10) || 0) : 0;
            clockSelect.value = String(clockBaseSeconds);
            aiDifficulty = parseInt(ctx.options.aiLevel || '3', 10) || 3;
            diffSlider.value = aiDifficulty;
            diffVal.textContent = aiDifficulty;
            syncModeUI(gameMode);
            boardFlipped = (ctx.mode === '1v1' && !ctx.isHost);
            boardEl.classList.toggle('flipped', boardFlipped);
            if (gameWrapper) gameWrapper.classList.toggle('flipped', boardFlipped);
            if (chess3D) chess3D.setFlipped(boardFlipped);
            initBoard();
            mpRefreshChessHud();
        },
        onMessage(type, payload) {
            if ((type === 'move' || type === 'ai_move') && payload && !gameOver) {
                const { fromR, fromC, toR, toC } = payload;
                const validCoord = (n) => Number.isInteger(n) && n >= 0 && n < 8;
                if (!validCoord(fromR) || !validCoord(fromC) || !validCoord(toR) || !validCoord(toC)) return;
                if (boardState[fromR][fromC] === '.') return;
                if (typeof payload.whiteTime === 'number') whiteTime = payload.whiteTime;
                if (typeof payload.blackTime === 'number') blackTime = payload.blackTime;
                renderClocks();
                animateAndMove(fromR, fromC, toR, toC, payload.promo || null);
            }
        },
        onExit() {
            boardFlipped = false;
            boardEl.classList.remove('flipped');
            if (gameWrapper) gameWrapper.classList.remove('flipped');
            if (chess3D) chess3D.setFlipped(false);
            gameMode = 'ai';
            syncModeUI(gameMode);
            initBoard();
        }
    });
}
