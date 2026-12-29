(() => {
    'use strict';

    // --- Multiplayer State (declared at top to avoid TDZ during boot) ---
    const mp = {
        active: false,
        mode: '1v1',
        isHost: false,
        localId: 'local',
        playerIndex: 0,
        playerCount: 2,
        players: [], // [{ id, name, score, clears, alive }]
        rng: null,
        coopTurn: 0,
        coopTarget: 2500,
        matchOver: false
    };

    function isMpActive() {
        return Boolean(mp.active || (window.CGMP && typeof CGMP.isActive === 'function' && CGMP.isActive()));
    }

    function isMyCoopTurn() {
        if (!mp.active || mp.mode !== 'coop') return true;
        return mp.playerIndex === (mp.coopTurn % Math.max(1, mp.playerCount));
    }

    function canPlayerInteract() {
        if (isGameOver || mp.matchOver) return false;
        if (mp.active && mp.mode === 'coop' && !isMyCoopTurn()) return false;
        return true;
    }

    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');
    const dragCanvas = document.getElementById('dragCanvas');
    let dragCtx = dragCanvas ? dragCanvas.getContext('2d') : null;

    const wrapper = document.getElementById('wrapper');
    const boardStage = document.getElementById('boardStage');
    const piecesRow = document.getElementById('piecesRow');
    const scoreEl = document.getElementById('score');
    const highScoreEl = document.getElementById('highScore');
    const bestPanel = document.getElementById('bestPanel');
    const streakPanel = document.getElementById('streakPanel');
    const streakValueEl = document.getElementById('streakValue');

    const sfxBtn = document.getElementById('sfxBtn');
    const sfxIcon = document.getElementById('sfxIcon');
    const sfxLabel = document.getElementById('sfxLabel');
    const performanceBtn = document.getElementById('performanceBtn');
    const performanceLabel = performanceBtn ? performanceBtn.querySelector('.btn-label') : null;
    const settingsBtn = document.getElementById('settingsBtn');
    const settingsPanel = document.getElementById('settingsPanel');
    const newGameBtn = document.getElementById('newGameBtn');

    const gameOverOverlay = document.getElementById('gameOverOverlay');
    const gameOverBadge = document.getElementById('gameOverBadge');
    const finalScoreEl = document.getElementById('finalScore');
    const finalBestEl = document.getElementById('finalBest');
    const finalClearsEl = document.getElementById('finalClears');
    const restartBtn = document.getElementById('restartBtn');

    const GRID_SIZE = 9;
    const SUB_GRID = 3;
    const PLACE_ANIM_DURATION = 0.22;
    const CLEAR_ANIM_DURATION = 0.26;
    const TAP_DIST = 14;
    const MOUSE_DRAG_THRESHOLD = 5;

    let cellSize = 44;
    let boardPx = cellSize * GRID_SIZE;
    let fx = window.BlockFX ? window.BlockFX.createFXEngine() : null;

    // --- Safe Storage ---
    function safeGetStorage(key, fallback = null) {
        try {
            const val = localStorage.getItem(key);
            return val !== null ? val : fallback;
        } catch (e) {
            return fallback;
        }
    }

    function safeSetStorage(key, value) {
        try {
            localStorage.setItem(key, String(value));
        } catch (e) {
            /* ignore storage quota/privacy restrictions */
        }
    }

    let performanceMode = safeGetStorage('blockudoku_performance', 'off') === 'on';
    if (fx) fx.setEnabled(!performanceMode);

    function setSettingsOpen(isOpen) {
        settingsPanel.hidden = !isOpen;
        settingsBtn.setAttribute('aria-expanded', String(isOpen));
    }

    settingsBtn.addEventListener('click', () => {
        setSettingsOpen(settingsPanel.hidden);
    });

    document.addEventListener('pointerdown', (event) => {
        if (!settingsPanel.contains(event.target) && !settingsBtn.contains(event.target)) {
            setSettingsOpen(false);
        }
    });

    // --- Audio Engine ---
    let audioCtx = null;
    let audioBus = null;
    let masterGainNode = null;
    let sfxEnabled = safeGetStorage('blockudoku_sfx', 'on') !== 'off';

    function isGlobalSfxMuted() {
        return safeGetStorage('sfx_muted', '0') === '1';
    }

    function readCgVolume() {
        const raw = safeGetStorage('cg_volume', '');
        if (raw === '') return 0.7;
        const n = parseFloat(raw);
        return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0.7;
    }

    function computeMasterGain() {
        if (!sfxEnabled || isGlobalSfxMuted()) return 0;
        return Math.min(0.42, readCgVolume() * 0.42);
    }

    function syncMasterGain() {
        if (!masterGainNode || !audioCtx) return;
        const target = computeMasterGain();
        try {
            masterGainNode.gain.setTargetAtTime(target, audioCtx.currentTime, 0.015);
        } catch (e) {
            try { masterGainNode.gain.value = target; } catch (_) {}
        }
    }

    function ensureAudioBus() {
        if (!audioCtx) return null;
        if (!audioBus) {
            try {
                audioBus = audioCtx.createGain();
                audioBus.gain.setValueAtTime(1, audioCtx.currentTime);

                const lowpass = audioCtx.createBiquadFilter();
                lowpass.type = 'lowpass';
                lowpass.frequency.setValueAtTime(11000, audioCtx.currentTime);
                lowpass.Q.setValueAtTime(0.5, audioCtx.currentTime);

                const compressor = audioCtx.createDynamicsCompressor();
                compressor.threshold.setValueAtTime(-16, audioCtx.currentTime);
                compressor.knee.setValueAtTime(12, audioCtx.currentTime);
                compressor.ratio.setValueAtTime(12, audioCtx.currentTime);
                compressor.attack.setValueAtTime(0.002, audioCtx.currentTime);
                compressor.release.setValueAtTime(0.14, audioCtx.currentTime);

                masterGainNode = audioCtx.createGain();
                masterGainNode.gain.setValueAtTime(computeMasterGain(), audioCtx.currentTime);

                audioBus.connect(lowpass);
                lowpass.connect(compressor);
                compressor.connect(masterGainNode);
                masterGainNode.connect(audioCtx.destination);
            } catch (e) {
                try {
                    if (!masterGainNode) masterGainNode = audioCtx.createGain();
                    masterGainNode.gain.value = computeMasterGain();
                    if (!audioBus) audioBus = masterGainNode;
                    masterGainNode.connect(audioCtx.destination);
                } catch (_) {
                    audioBus = audioCtx.destination;
                }
            }
        }
        syncMasterGain();
        return audioBus;
    }

    function initAudio() {
        if (!sfxEnabled || isGlobalSfxMuted()) return;
        try {
            if (!audioCtx) {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (AudioCtx) audioCtx = new AudioCtx();
            }
            if (audioCtx && audioCtx.state === 'suspended') {
                audioCtx.resume().catch(() => {});
            }
            ensureAudioBus();
        } catch (e) {
            /* ignore audio context restrictions */
        }
    }

    window.addEventListener('storage', (e) => {
        if (e.key === 'cg_volume' || e.key === 'sfx_muted') syncMasterGain();
    });

    function playTone(freqStart, freqEnd, duration, type, volume, delay = 0) {
        if (!sfxEnabled || isGlobalSfxMuted() || !audioCtx) return;
        const bus = ensureAudioBus();
        if (!bus) return;
        try {
            const now = audioCtx.currentTime + delay;
            const safeDur = Math.max(0.02, duration);
            const safeVol = Math.min(0.095, Math.max(0.0002, volume));
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freqStart, now);
            if (freqEnd !== freqStart) {
                osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + safeDur);
            }
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.linearRampToValueAtTime(safeVol, now + 0.006);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + safeDur);
            osc.connect(gain);
            gain.connect(bus);
            osc.start(now);
            osc.stop(now + safeDur + 0.015);
        } catch (e) {
            /* ignore */
        }
    }

    const Sound = {
        place() {
            playTone(250, 145, 0.075, 'triangle', 0.09);
            playTone(420, 320, 0.045, 'sine', 0.05, 0.01);
        },
        clear(combo = 1, streak = 1) {
            const boost = Math.min(6, (combo - 1) + Math.max(0, streak - 1)) * 32;
            playTone(440 + boost, 480 + boost, 0.11, 'triangle', 0.085, 0);
            playTone(554.37 + boost, 587.33 + boost, 0.13, 'triangle', 0.085, 0.065);
            playTone(659.25 + boost, 740 + boost, 0.19, 'sine', 0.09, 0.13);
        },
        subClear(combo = 1, streak = 1) {
            const boost = Math.min(6, (combo - 1) + Math.max(0, streak - 1)) * 35;
            const notes = [523.25, 659.25, 783.99, 1046.5];
            notes.forEach((n, idx) => {
                playTone(n + boost, n + boost * 1.04, 0.18, 'sine', 0.085, idx * 0.06);
            });
        },
        newBest() {
            playTone(659.25, 659.25, 0.12, 'sine', 0.08, 0);
            playTone(880, 987.77, 0.2, 'sine', 0.09, 0.09);
        },
        invalid() {
            playTone(150, 110, 0.07, 'sine', 0.05);
        },
        gameOver() {
            playTone(349.23, 293.66, 0.18, 'triangle', 0.09, 0);
            playTone(293.66, 220, 0.22, 'triangle', 0.085, 0.15);
            playTone(220, 130.81, 0.4, 'sawtooth', 0.075, 0.32);
        }
    };

    function syncSfxUI() {
        if (!sfxBtn || !sfxIcon || !sfxLabel) return;
        sfxBtn.classList.toggle('muted', !sfxEnabled);
        sfxBtn.setAttribute('aria-pressed', String(sfxEnabled));
        sfxIcon.className = sfxEnabled ? 'fa-solid fa-volume-high' : 'fa-solid fa-volume-xmark';
        sfxLabel.textContent = `Sound: ${sfxEnabled ? 'On' : 'Off'}`;
        sfxBtn.title = `Sound effects: ${sfxEnabled ? 'on' : 'off'}`;
    }

    function syncPerformanceUI() {
        if (!performanceBtn) return;
        performanceBtn.classList.toggle('performance-on', performanceMode);
        performanceBtn.setAttribute('aria-pressed', String(performanceMode));
        performanceBtn.title = `Performance mode: ${performanceMode ? 'on' : 'off'}`;
        if (performanceLabel) {
            performanceLabel.textContent = `Performance Mode: ${performanceMode ? 'On' : 'Off'}`;
        }
    }

    if (performanceBtn) {
        performanceBtn.addEventListener('click', () => {
            performanceMode = !performanceMode;
            safeSetStorage('blockudoku_performance', performanceMode ? 'on' : 'off');
            if (fx) fx.setEnabled(!performanceMode);
            if (performanceMode) {
                placedAnimations = [];
                clearingCells = [];
            }
            syncPerformanceUI();
            resizeCanvas();
        });
    }

    if (sfxBtn) {
        sfxBtn.addEventListener('click', () => {
            sfxEnabled = !sfxEnabled;
            safeSetStorage('blockudoku_sfx', sfxEnabled ? 'on' : 'off');
            syncSfxUI();
            syncMasterGain();
            if (sfxEnabled) {
                initAudio();
                Sound.place();
            }
        });
    }

    // --- Piece Definitions (polyominoes) ---
    const PIECE_TYPES = [
        { name: 'single', color: '#38bdf8', matrix: [[1]] },
        { name: 'domino', color: '#60a5fa', matrix: [[1, 1]] },
        { name: 'tromino-i', color: '#f97316', matrix: [[1, 1, 1]] },
        { name: 'tromino-l', color: '#22c55e', matrix: [[1, 0], [1, 1]] },
        { name: 'tetromino-i', color: '#a855f7', matrix: [[1, 1, 1, 1]] },
        { name: 'tetromino-o', color: '#facc15', matrix: [[1, 1], [1, 1]] },
        { name: 'tetromino-l', color: '#fb7185', matrix: [[1, 0, 0], [1, 1, 1]] },
        { name: 'tetromino-j', color: '#818cf8', matrix: [[0, 0, 1], [1, 1, 1]] },
        { name: 'tetromino-t', color: '#ec4899', matrix: [[0, 1, 0], [1, 1, 1]] },
        { name: 'tetromino-s', color: '#14b8a6', matrix: [[0, 1, 1], [1, 1, 0]] },
        { name: 'tetromino-z', color: '#f43f5e', matrix: [[1, 1, 0], [0, 1, 1]] },
        { name: 'pentomino-p', color: '#c084fc', matrix: [[1, 1], [1, 1], [1, 0]] },
        { name: 'pentomino-plus', color: '#22d3ee', matrix: [[0, 1, 0], [1, 1, 1], [0, 1, 0]] },
        { name: 'pentomino-u', color: '#3b82f6', matrix: [[1, 0, 1], [1, 1, 1]] },
        { name: 'pentomino-v', color: '#eab308', matrix: [[1, 0], [1, 0], [1, 1]] }
    ];

    // --- Game State ---
    let board = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(0));
    let pieces = [];
    let score = 0;
    let highScore = Math.max(0, parseInt(safeGetStorage('blockudoku_highscore', '0'), 10) || 0);
    let streak = 0;
    let clearsCount = 0;
    let brokeRecordThisRun = false;
    let isGameOver = false;

    // --- Drag & Selection State ---
    let dragging = null; // { slotIndex, piece, pointerX, pointerY, liftY, isTouch }
    let mouseDownSlot = null; // { slotIndex, startX, startY }
    let selectedSlot = null;
    let hoverCell = null; // { row, col }
    let hoverValid = false;
    let predictedClears = { rows: [], cols: [], subs: [], hasClears: false };

    // --- Animation State ---
    let placedAnimations = []; // { row, col, color, elapsed }
    let clearingCells = []; // { row, col, color, elapsed }
    let lastTime = 0;
    let lastDrawTime = 0;
    let pulseTime = 0;
    let needsDraw = true;

    highScoreEl.textContent = highScore;
    syncSfxUI();
    syncPerformanceUI();

    // --- HiDPI Canvas Sizing ---
    function resizeCanvas() {
        const stageRect = (boardStage || wrapper.parentElement).getBoundingClientRect();
        const wrapperStyle = getComputedStyle(wrapper);
        const padX = parseFloat(wrapperStyle.paddingLeft || '0') + parseFloat(wrapperStyle.paddingRight || '0') + 4;
        const padY = parseFloat(wrapperStyle.paddingTop || '0') + parseFloat(wrapperStyle.paddingBottom || '0') + 4;

        const availW = Math.max(180, stageRect.width - padX);
        const availH = Math.max(180, stageRect.height - padY);
        const maxBoardSize = Math.min(availW, availH, 486);

        cellSize = Math.max(20, Math.floor(maxBoardSize / GRID_SIZE));
        boardPx = cellSize * GRID_SIZE;

        if (window.BlockFX) {
            const maxDpr = performanceMode ? 1 : 2.5;
            window.BlockFX.setupHiDPICanvas(canvas, boardPx, boardPx, maxDpr);
            if (dragCanvas) {
                const res = window.BlockFX.setupHiDPICanvas(dragCanvas, window.innerWidth, window.innerHeight, maxDpr);
                dragCtx = res.ctx;
            }
        } else {
            canvas.width = boardPx;
            canvas.height = boardPx;
            if (dragCanvas) {
                dragCanvas.width = window.innerWidth;
                dragCanvas.height = window.innerHeight;
            }
        }

        drawAllPieces();
        needsDraw = true;
        draw();
    }

    window.addEventListener('resize', resizeCanvas);

    // --- Piece Helpers ---
    function rotateMatrix(matrix) {
        const rows = matrix.length;
        const cols = matrix[0].length;
        const rotated = Array.from({ length: cols }, () => Array(rows).fill(0));
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                rotated[c][rows - 1 - r] = matrix[r][c];
            }
        }
        return rotated;
    }

    function getRandomPiece() {
        const rand = (mp.active && typeof mp.rng === 'function') ? mp.rng : Math.random;
        const p = PIECE_TYPES[Math.floor(rand() * PIECE_TYPES.length)];
        let matrix = p.matrix.map(row => [...row]);
        const rotations = Math.floor(rand() * 4);
        for (let i = 0; i < rotations; i++) {
            matrix = rotateMatrix(matrix);
        }
        return {
            name: p.name,
            matrix,
            color: p.color
        };
    }

    function getPieceSize(piece) {
        return {
            rows: piece.matrix.length,
            cols: piece.matrix[0].length
        };
    }

    function canPlace(piece, row, col) {
        if (!piece) return false;
        const { rows, cols } = getPieceSize(piece);
        if (row < 0 || col < 0 || row + rows > GRID_SIZE || col + cols > GRID_SIZE) return false;
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                if (piece.matrix[r][c] && board[row + r][col + c]) return false;
            }
        }
        return true;
    }

    function canPlaceAnywhere(piece) {
        if (!piece) return false;
        const { rows, cols } = getPieceSize(piece);
        for (let r = 0; r <= GRID_SIZE - rows; r++) {
            for (let c = 0; c <= GRID_SIZE - cols; c++) {
                if (canPlace(piece, r, c)) return true;
            }
        }
        return false;
    }

    function canAnyPiecePlace() {
        for (const piece of pieces) {
            if (canPlaceAnywhere(piece)) return true;
        }
        return false;
    }

    // --- Clear Prediction & Detection ---
    function getPredictedClears(piece, row, col) {
        const result = { rows: [], cols: [], subs: [], hasClears: false };
        if (!piece) return result;
        const { rows, cols } = getPieceSize(piece);

        const isCellFilled = (r, c) => {
            if (board[r][c]) return true;
            const pr = r - row;
            const pc = c - col;
            if (pr >= 0 && pr < rows && pc >= 0 && pc < cols) {
                return Boolean(piece.matrix[pr][pc]);
            }
            return false;
        };

        for (let r = 0; r < GRID_SIZE; r++) {
            let full = true;
            for (let c = 0; c < GRID_SIZE; c++) {
                if (!isCellFilled(r, c)) { full = false; break; }
            }
            if (full) result.rows.push(r);
        }

        for (let c = 0; c < GRID_SIZE; c++) {
            let full = true;
            for (let r = 0; r < GRID_SIZE; r++) {
                if (!isCellFilled(r, c)) { full = false; break; }
            }
            if (full) result.cols.push(c);
        }

        for (let sr = 0; sr < GRID_SIZE; sr += SUB_GRID) {
            for (let sc = 0; sc < GRID_SIZE; sc += SUB_GRID) {
                let full = true;
                for (let r = sr; r < sr + SUB_GRID; r++) {
                    for (let c = sc; c < sc + SUB_GRID; c++) {
                        if (!isCellFilled(r, c)) { full = false; break; }
                    }
                    if (!full) break;
                }
                if (full) result.subs.push({ row: sr, col: sc });
            }
        }

        result.hasClears = result.rows.length + result.cols.length + result.subs.length > 0;
        return result;
    }

    function updateStreakUI() {
        if (!streakPanel || !streakValueEl) return;
        streakValueEl.textContent = streak;
        streakPanel.classList.toggle('active', streak >= 1);
    }

    function updateScore(added) {
        score += added;
        scoreEl.textContent = score;
        if (!isMpActive() && score > highScore) {
            const wasFirstRecord = !brokeRecordThisRun && highScore > 0;
            highScore = score;
            brokeRecordThisRun = true;
            safeSetStorage('blockudoku_highscore', highScore);
            highScoreEl.textContent = highScore;
            if (bestPanel) {
                bestPanel.classList.remove('new-record');
                void bestPanel.offsetWidth;
                bestPanel.classList.add('new-record');
            }
            if (wasFirstRecord) {
                Sound.newBest();
            }
        }
    }

    function placePiece(piece, row, col) {
        const { rows, cols } = getPieceSize(piece);
        let placedBlocks = 0;
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                if (piece.matrix[r][c]) {
                    board[row + r][col + c] = piece.color;
                    if (!performanceMode) {
                        placedAnimations.push({
                            row: row + r,
                            col: col + c,
                            color: piece.color,
                            elapsed: 0
                        });
                    }
                    placedBlocks++;
                }
            }
        }

        updateScore(placedBlocks * 10);
        Sound.place();
        checkClears();
        needsDraw = true;
    }

    function checkClears() {
        const cleared = { rows: [], cols: [], subs: [] };

        for (let r = 0; r < GRID_SIZE; r++) {
            if (board[r].every(cell => cell !== 0)) cleared.rows.push(r);
        }

        for (let c = 0; c < GRID_SIZE; c++) {
            let full = true;
            for (let r = 0; r < GRID_SIZE; r++) {
                if (!board[r][c]) { full = false; break; }
            }
            if (full) cleared.cols.push(c);
        }

        for (let sr = 0; sr < GRID_SIZE; sr += SUB_GRID) {
            for (let sc = 0; sc < GRID_SIZE; sc += SUB_GRID) {
                let full = true;
                for (let r = sr; r < sr + SUB_GRID; r++) {
                    for (let c = sc; c < sc + SUB_GRID; c++) {
                        if (!board[r][c]) { full = false; break; }
                    }
                    if (!full) break;
                }
                if (full) cleared.subs.push({ row: sr, col: sc });
            }
        }

        const totalClears = cleared.rows.length + cleared.cols.length + cleared.subs.length;
        if (totalClears === 0) {
            streak = 0;
            updateStreakUI();
            return;
        }

        streak += 1;
        clearsCount += totalClears;
        updateStreakUI();

        const lineBonus = (cleared.rows.length + cleared.cols.length) * 50;
        const subBonus = cleared.subs.length * 100;
        const comboBonus = totalClears > 1 ? (totalClears - 1) * 50 : 0;
        const streakBonus = streak > 1 ? (streak - 1) * 25 : 0;
        const totalPoints = lineBonus + subBonus + comboBonus + streakBonus;
        updateScore(totalPoints);

        if (cleared.subs.length > 0) {
            Sound.subClear(totalClears, streak);
        } else {
            Sound.clear(totalClears, streak);
        }

        // Collect unique cells to clear so board state updates deterministically without timer races
        const toClearMap = new Map();
        const addClearCell = (r, c) => {
            const key = `${r},${c}`;
            if (!toClearMap.has(key) && board[r][c]) {
                toClearMap.set(key, { row: r, col: c, color: board[r][c] });
            }
        };

        cleared.rows.forEach(r => {
            for (let c = 0; c < GRID_SIZE; c++) addClearCell(r, c);
        });
        cleared.cols.forEach(c => {
            for (let r = 0; r < GRID_SIZE; r++) addClearCell(r, c);
        });
        cleared.subs.forEach(s => {
            for (let r = s.row; r < s.row + SUB_GRID; r++) {
                for (let c = s.col; c < s.col + SUB_GRID; c++) addClearCell(r, c);
            }
        });

        let sumX = 0;
        let sumY = 0;
        let cellCount = 0;

        toClearMap.forEach(cell => {
            if (!performanceMode) {
                clearingCells.push({
                    row: cell.row,
                    col: cell.col,
                    color: cell.color,
                    elapsed: 0
                });
            }
            // Remove any snap-in animation for cells immediately being cleared
            placedAnimations = placedAnimations.filter(a => !(a.row === cell.row && a.col === cell.col));
            board[cell.row][cell.col] = 0;

            const cx = (cell.col + 0.5) * cellSize;
            const cy = (cell.row + 0.5) * cellSize;
            sumX += cx;
            sumY += cy;
            cellCount++;

            if (fx) {
                fx.burst(cx, cy, cell.color, totalClears > 1 ? 8 : 6);
            }
        });

        if (fx) {
            cleared.rows.forEach(r => {
                fx.sweep(0, r * cellSize, boardPx, cellSize, '#38bdf8');
                fx.ring(boardPx * 0.5, (r + 0.5) * cellSize, '#38bdf8', cellSize * 1.9);
            });
            cleared.cols.forEach(c => {
                fx.sweep(c * cellSize, 0, cellSize, boardPx, '#818cf8');
                fx.ring((c + 0.5) * cellSize, boardPx * 0.5, '#818cf8', cellSize * 1.9);
            });
            cleared.subs.forEach(s => {
                const sx = s.col * cellSize;
                const sy = s.row * cellSize;
                fx.sweep(sx, sy, cellSize * SUB_GRID, cellSize * SUB_GRID, '#facc15');
                fx.ring(sx + cellSize * 1.5, sy + cellSize * 1.5, '#facc15', cellSize * 2.6);
            });

            const centerX = cellCount > 0 ? sumX / cellCount : boardPx * 0.5;
            const centerY = cellCount > 0 ? sumY / cellCount : boardPx * 0.5;
            const clampedX = Math.max(boardPx * 0.22, Math.min(boardPx * 0.78, centerX));
            const clampedY = Math.max(boardPx * 0.24, Math.min(boardPx * 0.78, centerY));

            const mainColor = cleared.subs.length > 0 ? '#facc15' : '#38bdf8';
            fx.popup(`+${totalPoints}`, clampedX, clampedY, mainColor, totalClears > 1 ? 1.15 : 1);

            if (totalClears > 1) {
                fx.popup(`COMBO x${totalClears}!`, clampedX, clampedY - 26, '#c084fc', 1.05);
                fx.shake(Math.min(7.5, 2.5 + totalClears * 1.4));
            } else if (cleared.subs.length > 0) {
                fx.shake(2.4);
            }

            if (streak >= 2) {
                const offset = totalClears > 1 ? -50 : -26;
                fx.popup(`STREAK x${streak}!`, clampedX, clampedY + offset, '#fb923c', 0.95);
            }
        }
    }

    // --- Piece Tray Management ---
    function spawnPieces() {
        pieces = [getRandomPiece(), getRandomPiece(), getRandomPiece()];
        drawAllPieces();
    }

    function removePiece(slotIndex) {
        pieces[slotIndex] = getRandomPiece();
        drawAllPieces();
    }

    function checkGameOver() {
        if (!canAnyPiecePlace()) {
            isGameOver = true;
            Sound.gameOver();

            if (isMpActive()) {
                if (mp.mode === '1v1') {
                    const me = mp.players.find(p => p.id === mp.localId);
                    if (me) {
                        me.score = score;
                        me.clears = clearsCount;
                        me.alive = false;
                    }
                    if (window.CGMP) {
                        CGMP.send('score_update', { score, clears: clearsCount, alive: false });
                    }
                    syncMpHud();
                    checkVersusMatchEnd();
                }
                return;
            }

            if (score > highScore) {
                highScore = score;
                brokeRecordThisRun = true;
                safeSetStorage('blockudoku_highscore', highScore);
                highScoreEl.textContent = highScore;
            }

            finalScoreEl.textContent = score;
            if (finalBestEl) finalBestEl.textContent = highScore;
            if (finalClearsEl) finalClearsEl.textContent = clearsCount;
            if (gameOverBadge) {
                if (brokeRecordThisRun && score > 0) {
                    gameOverBadge.textContent = 'New High Score!';
                    gameOverBadge.classList.add('best-run');
                } else {
                    gameOverBadge.textContent = 'No Moves Left';
                    gameOverBadge.classList.remove('best-run');
                }
            }
            gameOverOverlay.classList.add('visible');
        }
    }

    // --- Drawing ---
    function roundRect(targetCtx, x, y, w, h, r) {
        const radius = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
        targetCtx.beginPath();
        targetCtx.moveTo(x + radius, y);
        targetCtx.lineTo(x + w - radius, y);
        targetCtx.quadraticCurveTo(x + w, y, x + w, y + radius);
        targetCtx.lineTo(x + w, y + h - radius);
        targetCtx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
        targetCtx.lineTo(x + radius, y + h);
        targetCtx.quadraticCurveTo(x, y + h, x, y + h - radius);
        targetCtx.lineTo(x, y + radius);
        targetCtx.quadraticCurveTo(x, y, x + radius, y);
        targetCtx.closePath();
    }

    function drawBlockFallback(targetCtx, px, py, size, color, alpha = 1) {
        targetCtx.save();
        targetCtx.globalAlpha *= alpha;
        targetCtx.fillStyle = color;
        targetCtx.fillRect(px, py, size, size);
        targetCtx.restore();
    }

    function renderGem(targetCtx, px, py, size, color, opts = {}) {
        if (window.BlockFX) {
            window.BlockFX.drawGemBlock(targetCtx, px, py, size, color, opts);
        } else {
            drawBlockFallback(targetCtx, px, py, size, color, opts.alpha ?? 1);
        }
    }

    function renderGhost(targetCtx, px, py, size, color, opts = {}) {
        if (window.BlockFX) {
            window.BlockFX.drawGhostBlock(targetCtx, px, py, size, color, opts);
        } else {
            targetCtx.save();
            targetCtx.fillStyle = opts.invalid ? 'rgba(251, 113, 133, 0.3)' : 'rgba(56, 189, 248, 0.25)';
            targetCtx.fillRect(px, py, size, size);
            targetCtx.restore();
        }
    }

    function drawGrid() {
        ctx.fillStyle = '#080d1b';
        ctx.fillRect(0, 0, boardPx, boardPx);

        // Alternating 3x3 subgrid recess shading
        for (let sr = 0; sr < GRID_SIZE; sr += SUB_GRID) {
            for (let sc = 0; sc < GRID_SIZE; sc += SUB_GRID) {
                const isEven = ((sr / SUB_GRID) + (sc / SUB_GRID)) % 2 === 0;
                ctx.fillStyle = isEven ? 'rgba(30, 41, 59, 0.34)' : 'rgba(15, 23, 42, 0.46)';
                ctx.fillRect(sc * cellSize, sr * cellSize, cellSize * SUB_GRID, cellSize * SUB_GRID);
            }
        }

        // Tactile recessed cell pockets
        const recessPad = Math.max(1.5, cellSize * 0.065);
        const recessRadius = Math.max(3, cellSize * 0.16);
        const recessSize = cellSize - recessPad * 2;
        for (let r = 0; r < GRID_SIZE; r++) {
            for (let c = 0; c < GRID_SIZE; c++) {
                const px = c * cellSize + recessPad;
                const py = r * cellSize + recessPad;
                roundRect(ctx, px, py, recessSize, recessSize, recessRadius);
                ctx.fillStyle = 'rgba(2, 6, 23, 0.34)';
                ctx.fill();
                ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
                ctx.lineWidth = 1;
                ctx.stroke();
            }
        }

        // Thin cell lines
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
        ctx.lineWidth = 1;
        for (let i = 1; i < GRID_SIZE; i++) {
            if (i % SUB_GRID === 0) continue;
            const pos = i * cellSize;
            ctx.beginPath();
            ctx.moveTo(pos, 0);
            ctx.lineTo(pos, boardPx);
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(0, pos);
            ctx.lineTo(boardPx, pos);
            ctx.stroke();
        }

        // Crisp 3x3 divider borders
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
        ctx.lineWidth = 1.75;
        for (let i = SUB_GRID; i < GRID_SIZE; i += SUB_GRID) {
            const pos = i * cellSize;
            ctx.beginPath();
            ctx.moveTo(pos, 0);
            ctx.lineTo(pos, boardPx);
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(0, pos);
            ctx.lineTo(boardPx, pos);
            ctx.stroke();
        }

        // Subtle outer border
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(0.75, 0.75, boardPx - 1.5, boardPx - 1.5);
    }

    function drawClearPreviewHighlight(pulse) {
        if (!predictedClears.hasClears) return;

        const fillAlpha = 0.12 + 0.07 * pulse;
        const borderAlpha = 0.45 + 0.25 * pulse;

        ctx.save();
        predictedClears.rows.forEach(r => {
            const y = r * cellSize;
            ctx.fillStyle = `rgba(56, 189, 248, ${fillAlpha})`;
            ctx.fillRect(0, y, boardPx, cellSize);
            ctx.strokeStyle = `rgba(56, 189, 248, ${borderAlpha})`;
            ctx.lineWidth = 1.5;
            ctx.strokeRect(1, y + 1, boardPx - 2, cellSize - 2);
        });

        predictedClears.cols.forEach(c => {
            const x = c * cellSize;
            ctx.fillStyle = `rgba(56, 189, 248, ${fillAlpha})`;
            ctx.fillRect(x, 0, cellSize, boardPx);
            ctx.strokeStyle = `rgba(56, 189, 248, ${borderAlpha})`;
            ctx.lineWidth = 1.5;
            ctx.strokeRect(x + 1, 1, cellSize - 2, boardPx - 2);
        });

        predictedClears.subs.forEach(s => {
            const x = s.col * cellSize;
            const y = s.row * cellSize;
            const w = cellSize * SUB_GRID;
            ctx.fillStyle = `rgba(250, 204, 21, ${fillAlpha + 0.03})`;
            ctx.fillRect(x, y, w, w);
            ctx.strokeStyle = `rgba(250, 204, 21, ${borderAlpha + 0.1})`;
            ctx.lineWidth = 2;
            ctx.strokeRect(x + 1, y + 1, w - 2, w - 2);
        });
        ctx.restore();
    }

    function isInPredictedClear(r, c) {
        if (!predictedClears.hasClears) return false;
        if (predictedClears.rows.includes(r)) return true;
        if (predictedClears.cols.includes(c)) return true;
        for (const s of predictedClears.subs) {
            if (r >= s.row && r < s.row + SUB_GRID && c >= s.col && c < s.col + SUB_GRID) {
                return true;
            }
        }
        return false;
    }

    function drawDragFloatingPiece() {
        if (!dragCtx || !dragCanvas) return;
        dragCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        if (!dragging) return;

        const piece = dragging.piece;
        const { rows, cols } = getPieceSize(piece);
        const visualX = dragging.pointerX;
        const visualY = dragging.pointerY - dragging.liftY;
        const blockPad = Math.max(1.5, cellSize * 0.065);
        const blockSize = cellSize - blockPad * 2;
        const radius = Math.max(3, blockSize * 0.2);

        const totalW = cols * cellSize;
        const totalH = rows * cellSize;
        const originX = visualX - totalW * 0.5;
        const originY = visualY - totalH * 0.5;

        dragCtx.save();
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                if (piece.matrix[r][c]) {
                    const px = originX + c * cellSize + blockPad;
                    const py = originY + r * cellSize + blockPad;
                    renderGem(dragCtx, px, py, blockSize, piece.color, {
                        alpha: 0.96,
                        scale: 1.03,
                        glow: 0.6,
                        radius
                    });
                }
            }
        }
        dragCtx.restore();
    }

    function draw() {
        const drawTime = performance.now();
        if (performanceMode && drawTime - lastDrawTime < 1000 / 30) {
            needsDraw = true;
            return;
        }
        lastDrawTime = drawTime;
        needsDraw = false;

        const shake = fx ? fx.getShakeOffset() : { x: 0, y: 0 };
        const pulse = performanceMode ? 0.5 : 0.5 + 0.5 * Math.sin(pulseTime * 7);

        ctx.save();
        ctx.clearRect(0, 0, boardPx, boardPx);
        ctx.translate(shake.x, shake.y);

        drawGrid();
        drawClearPreviewHighlight(pulse);

        const cellPad = Math.max(1.5, cellSize * 0.065);
        const blockSize = cellSize - cellPad * 2;
        const blockRadius = Math.max(3, blockSize * 0.2);

        // Draw placed board blocks
        const placedMap = new Map();
        for (const anim of placedAnimations) {
            placedMap.set(`${anim.row},${anim.col}`, anim);
        }

        for (let r = 0; r < GRID_SIZE; r++) {
            for (let c = 0; c < GRID_SIZE; c++) {
                const color = board[r][c];
                if (!color) continue;

                const px = c * cellSize + cellPad;
                const py = r * cellSize + cellPad;
                const anim = placedMap.get(`${r},${c}`);
                const willClearGlow = isInPredictedClear(r, c) ? (0.75 + 0.35 * pulse) : 0;

                if (anim) {
                    const t = Math.min(1, anim.elapsed / PLACE_ANIM_DURATION);
                    const easedScale = window.BlockFX ? window.BlockFX.easeOutBack(t) : t;
                    const easedCubic = window.BlockFX ? window.BlockFX.easeOutCubic(t) : t;
                    const scale = 0.5 + 0.5 * easedScale;
                    const flash = Math.max(0, 1 - easedCubic * 1.28);
                    renderGem(ctx, px, py, blockSize, color, {
                        scale,
                        flash,
                        glow: Math.max(willClearGlow, flash * 0.6),
                        radius: blockRadius
                    });
                } else {
                    renderGem(ctx, px, py, blockSize, color, {
                        glow: willClearGlow,
                        radius: blockRadius
                    });
                }
            }
        }

        // Draw clearing cells shrinking & flashing out
        for (const cell of clearingCells) {
            const t = Math.min(1, cell.elapsed / CLEAR_ANIM_DURATION);
            const eased = window.BlockFX ? window.BlockFX.easeOutCubic(t) : t;
            const px = cell.col * cellSize + cellPad;
            const py = cell.row * cellSize + cellPad;
            renderGem(ctx, px, py, blockSize, cell.color, {
                alpha: Math.max(0, 1 - eased),
                scale: Math.max(0.05, 1 - 0.85 * eased),
                flash: Math.max(0, 0.8 * (1 - eased)),
                glow: 0.9 * (1 - eased),
                radius: blockRadius
            });
        }

        // Draw hover / snap ghost preview
        if ((dragging || selectedSlot !== null) && hoverCell) {
            const piece = dragging ? dragging.piece : pieces[selectedSlot];
            if (piece) {
                const { rows, cols } = getPieceSize(piece);
                const ghostColor = hoverValid
                    ? (predictedClears.hasClears ? '#facc15' : piece.color)
                    : '#fb7185';
                const ghostAlpha = hoverValid
                    ? (predictedClears.hasClears ? 0.36 + 0.08 * pulse : 0.3)
                    : 0.25;

                for (let r = 0; r < rows; r++) {
                    for (let c = 0; c < cols; c++) {
                        if (!piece.matrix[r][c]) continue;
                        const gx = hoverCell.col + c;
                        const gy = hoverCell.row + r;
                        if (gx >= 0 && gx < GRID_SIZE && gy >= 0 && gy < GRID_SIZE) {
                            renderGhost(
                                ctx,
                                gx * cellSize + cellPad,
                                gy * cellSize + cellPad,
                                blockSize,
                                ghostColor,
                                {
                                    alpha: ghostAlpha,
                                    invalid: !hoverValid,
                                    radius: blockRadius
                                }
                            );
                        }
                    }
                }
            }
        }

        // Draw BlockFX particles, rings, sweeps, popups
        if (fx) {
            fx.draw(ctx);
        }

        ctx.restore();

        drawDragFloatingPiece();
    }

    // --- Piece Preview Tray Drawing ---
    function drawPieceOnCanvas(pieceCanvas, piece) {
        const slot = pieceCanvas.parentElement;
        const maxW = Math.max(40, slot.clientWidth - 14);
        const maxH = Math.max(40, slot.clientHeight - 14);
        const { rows, cols } = getPieceSize(piece);
        const step = Math.floor(Math.min(maxW / Math.max(cols, 3), maxH / Math.max(rows, 3), 24));
        const blockStep = Math.max(10, step);

        const cssW = cols * blockStep;
        const cssH = rows * blockStep;

        let pCtx;
        if (window.BlockFX) {
            pCtx = window.BlockFX.setupHiDPICanvas(pieceCanvas, cssW, cssH, performanceMode ? 1 : 2.5).ctx;
        } else {
            pieceCanvas.width = cssW;
            pieceCanvas.height = cssH;
            pCtx = pieceCanvas.getContext('2d');
        }

        pCtx.clearRect(0, 0, cssW, cssH);
        const pad = Math.max(1, blockStep * 0.08);
        const bSize = blockStep - pad * 2;
        const radius = Math.max(2.5, bSize * 0.2);

        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                if (piece.matrix[r][c]) {
                    renderGem(pCtx, c * blockStep + pad, r * blockStep + pad, bSize, piece.color, {
                        radius,
                        glow: 0.15
                    });
                }
            }
        }
    }

    function drawAllPieces() {
        for (let i = 0; i < 3; i++) {
            const pieceCanvas = document.getElementById(`pieceCanvas${i}`);
            if (!pieceCanvas) continue;
            const slot = pieceCanvas.parentElement;
            const piece = pieces[i];
            if (piece) {
                slot.classList.remove('empty');
                const placeable = canPlaceAnywhere(piece);
                slot.classList.toggle('unplaceable', !placeable);
                drawPieceOnCanvas(pieceCanvas, piece);
            } else {
                slot.classList.add('empty');
                slot.classList.remove('unplaceable');
                const pCtx = pieceCanvas.getContext('2d');
                pCtx.clearRect(0, 0, pieceCanvas.width, pieceCanvas.height);
            }
        }
    }

    // --- Coordinates, Selection & Dragging ---
    function clearSelection() {
        if (selectedSlot !== null) {
            const prevSlot = document.querySelector(`.piece-slot[data-slot="${selectedSlot}"]`);
            if (prevSlot) prevSlot.classList.remove('selected');
            selectedSlot = null;
        }
    }

    function clearHoverState() {
        hoverCell = null;
        hoverValid = false;
        predictedClears = { rows: [], cols: [], subs: [], hasClears: false };
    }

    function selectPiece(slotIndex) {
        if (!canPlayerInteract()) {
            if (mp.active && mp.mode === 'coop' && !isMyCoopTurn()) Sound.invalid();
            return;
        }
        initAudio();
        const piece = pieces[slotIndex];
        if (!piece) return;

        if (selectedSlot === slotIndex) {
            clearSelection();
            clearHoverState();
            needsDraw = true;
            draw();
            return;
        }

        clearSelection();
        const slot = document.querySelector(`.piece-slot[data-slot="${slotIndex}"]`);
        selectedSlot = slotIndex;
        if (slot) slot.classList.add('selected');
        clearHoverState();
        needsDraw = true;
        draw();
    }

    function updatePreview(clientX, clientY) {
        const piece = dragging ? dragging.piece : (selectedSlot !== null ? pieces[selectedSlot] : null);
        if (!piece) {
            clearHoverState();
            return;
        }

        const rect = canvas.getBoundingClientRect();
        const relX = (clientX - rect.left) / cellSize;
        const relY = (clientY - rect.top) / cellSize;

        if (relX < -0.65 || relY < -0.65 || relX > GRID_SIZE + 0.65 || relY > GRID_SIZE + 0.65) {
            clearHoverState();
            needsDraw = true;
            draw();
            return;
        }

        const { rows, cols } = getPieceSize(piece);
        const col = Math.round(relX - cols * 0.5);
        const row = Math.round(relY - rows * 0.5);

        hoverCell = { row, col };
        hoverValid = canPlace(piece, row, col);
        predictedClears = hoverValid
            ? getPredictedClears(piece, row, col)
            : { rows: [], cols: [], subs: [], hasClears: false };

        needsDraw = true;
        draw();
    }

    function startDrag(slotIndex, clientX, clientY, isTouch) {
        if (!canPlayerInteract()) return;
        initAudio();
        const piece = pieces[slotIndex];
        if (!piece) return;

        if (dragging) {
            const prevSlot = document.querySelector(`.piece-slot[data-slot="${dragging.slotIndex}"]`);
            if (prevSlot) prevSlot.classList.remove('dragging');
        }

        clearSelection();
        clearHoverState();

        const liftY = isTouch ? Math.max(48, cellSize * 1.15) : 0;
        dragging = {
            slotIndex,
            piece,
            pointerX: clientX,
            pointerY: clientY,
            liftY,
            isTouch
        };

        const slot = document.querySelector(`.piece-slot[data-slot="${slotIndex}"]`);
        if (slot) slot.classList.add('dragging');

        updatePreview(clientX, clientY - liftY);
    }

    function commitPlacement(piece, slotIndex, row, col) {
        if (!canPlayerInteract()) return;
        placePiece(piece, row, col);
        removePiece(slotIndex);
        clearHoverState();

        if (mp.active) {
            if (mp.mode === 'coop') {
                mp.coopTurn += 1;
                const won = score >= mp.coopTarget;
                const lost = !won && !canAnyPiecePlace();
                if (lost) isGameOver = true;
                if (window.CGMP) {
                    CGMP.send('coop_move', {
                        board: board.map(r => r.slice()),
                        pieces: pieces.map(p => p ? { name: p.name, color: p.color, matrix: p.matrix.map(r => r.slice()) } : null),
                        score,
                        streak,
                        clearsCount,
                        coopTurn: mp.coopTurn,
                        won,
                        lost
                    });
                }
                drawAllPieces();
                syncCoopTurnUI();
                syncMpHud();
                needsDraw = true;
                draw();
                if (won || lost) finishCoopMatch(won);
                return;
            }

            checkGameOver();
            if (!isGameOver) {
                const me = mp.players.find(p => p.id === mp.localId);
                if (me) {
                    me.score = score;
                    me.clears = clearsCount;
                    me.alive = true;
                }
                if (window.CGMP) {
                    CGMP.send('score_update', { score, clears: clearsCount, alive: true });
                }
                syncMpHud();
                checkVersusMatchEnd();
            }
            drawAllPieces();
            needsDraw = true;
            draw();
            return;
        }

        checkGameOver();
        drawAllPieces();
        needsDraw = true;
        draw();
    }

    function endDrag() {
        if (!dragging) return;
        const { slotIndex, piece } = dragging;
        const slot = document.querySelector(`.piece-slot[data-slot="${slotIndex}"]`);
        if (slot) slot.classList.remove('dragging');

        const canCommit = Boolean(hoverCell && hoverValid);
        const targetRow = hoverCell ? hoverCell.row : 0;
        const targetCol = hoverCell ? hoverCell.col : 0;

        dragging = null;

        if (canCommit) {
            commitPlacement(piece, slotIndex, targetRow, targetCol);
        } else {
            if (hoverCell) Sound.invalid();
            clearHoverState();
            needsDraw = true;
            draw();
        }
    }

    // --- Mouse Input ---
    document.querySelectorAll('.piece-slot').forEach(slot => {
        slot.addEventListener('mousedown', (e) => {
            if (e.button !== 0 || !canPlayerInteract()) return;
            e.preventDefault();
            initAudio();
            const slotIndex = parseInt(slot.dataset.slot, 10);
            if (!pieces[slotIndex]) return;
            mouseDownSlot = {
                slotIndex,
                startX: e.clientX,
                startY: e.clientY
            };
        });
    });

    window.addEventListener('mousemove', (e) => {
        if (mouseDownSlot && !dragging) {
            const dist = Math.hypot(e.clientX - mouseDownSlot.startX, e.clientY - mouseDownSlot.startY);
            if (dist > MOUSE_DRAG_THRESHOLD) {
                startDrag(mouseDownSlot.slotIndex, e.clientX, e.clientY, false);
            }
        }

        if (dragging && !dragging.isTouch) {
            dragging.pointerX = e.clientX;
            dragging.pointerY = e.clientY;
            updatePreview(e.clientX, e.clientY - dragging.liftY);
        } else if (selectedSlot !== null && e.target === canvas) {
            updatePreview(e.clientX, e.clientY);
        }
    });

    window.addEventListener('mouseup', (e) => {
        if (dragging && !dragging.isTouch) {
            dragging.pointerX = e.clientX;
            dragging.pointerY = e.clientY;
            updatePreview(e.clientX, e.clientY - dragging.liftY);
            mouseDownSlot = null;
            endDrag();
            return;
        }

        if (mouseDownSlot) {
            const clickedSlot = mouseDownSlot.slotIndex;
            mouseDownSlot = null;
            selectPiece(clickedSlot);
            return;
        }

        if (selectedSlot !== null && e.target === canvas) {
            updatePreview(e.clientX, e.clientY);
            if (hoverCell && hoverValid) {
                const slotIdx = selectedSlot;
                const piece = pieces[slotIdx];
                clearSelection();
                commitPlacement(piece, slotIdx, hoverCell.row, hoverCell.col);
            } else {
                clearHoverState();
                needsDraw = true;
                draw();
            }
        }
    });

    canvas.addEventListener('mouseleave', () => {
        if (!dragging && selectedSlot !== null) {
            clearHoverState();
            needsDraw = true;
            draw();
        }
    });

    // --- Touch Input (Tap-to-Place + Ergonomic Lifted Drag) ---
    let activeTouchSlot = null; // { slotIndex, startX, startY, moved }

    document.querySelectorAll('.piece-slot').forEach(slot => {
        slot.addEventListener('touchstart', (e) => {
            if (!canPlayerInteract() || e.touches.length === 0) return;
            e.preventDefault();
            initAudio();
            const touch = e.touches[0];
            const slotIndex = parseInt(slot.dataset.slot, 10);
            if (!pieces[slotIndex]) return;
            activeTouchSlot = {
                slotIndex,
                startX: touch.clientX,
                startY: touch.clientY,
                moved: false
            };
        }, { passive: false });
    });

    window.addEventListener('touchmove', (e) => {
        if (!activeTouchSlot || e.touches.length === 0) return;
        e.preventDefault();
        const touch = e.touches[0];
        const dist = Math.hypot(touch.clientX - activeTouchSlot.startX, touch.clientY - activeTouchSlot.startY);

        if (!activeTouchSlot.moved && dist > TAP_DIST) {
            activeTouchSlot.moved = true;
            startDrag(activeTouchSlot.slotIndex, touch.clientX, touch.clientY, true);
        }

        if (dragging && dragging.isTouch) {
            dragging.pointerX = touch.clientX;
            dragging.pointerY = touch.clientY;
            updatePreview(touch.clientX, touch.clientY - dragging.liftY);
        }
    }, { passive: false });

    function finishSlotTouch() {
        if (!activeTouchSlot) return;
        const { slotIndex, moved } = activeTouchSlot;
        activeTouchSlot = null;
        if (!moved) {
            selectPiece(slotIndex);
        } else if (dragging && dragging.isTouch) {
            endDrag();
        }
    }

    window.addEventListener('touchend', (e) => {
        if (activeTouchSlot) {
            e.preventDefault();
            finishSlotTouch();
        }
    }, { passive: false });

    window.addEventListener('touchcancel', () => {
        if (activeTouchSlot) {
            activeTouchSlot = null;
        }
        if (dragging && dragging.isTouch) {
            const slot = document.querySelector(`.piece-slot[data-slot="${dragging.slotIndex}"]`);
            if (slot) slot.classList.remove('dragging');
            dragging = null;
            clearHoverState();
            needsDraw = true;
            draw();
        }
    });

    window.addEventListener('blur', () => {
        mouseDownSlot = null;
        activeTouchSlot = null;
        if (dragging) {
            const slot = document.querySelector(`.piece-slot[data-slot="${dragging.slotIndex}"]`);
            if (slot) slot.classList.remove('dragging');
            dragging = null;
            clearHoverState();
            needsDraw = true;
            draw();
        }
    });

    canvas.addEventListener('touchstart', (e) => {
        if (!canPlayerInteract() || e.touches.length === 0) return;
        e.preventDefault();
        initAudio();
        if (selectedSlot !== null) {
            const touch = e.touches[0];
            updatePreview(touch.clientX, touch.clientY);
        }
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
        if (!canPlayerInteract() || e.touches.length === 0) return;
        e.preventDefault();
        if (selectedSlot !== null) {
            const touch = e.touches[0];
            updatePreview(touch.clientX, touch.clientY);
        }
    }, { passive: false });

    canvas.addEventListener('touchend', (e) => {
        if (!canPlayerInteract()) return;
        e.preventDefault();
        if (selectedSlot !== null) {
            if (hoverCell && hoverValid) {
                const slotIdx = selectedSlot;
                const piece = pieces[slotIdx];
                clearSelection();
                commitPlacement(piece, slotIdx, hoverCell.row, hoverCell.col);
            } else {
                clearHoverState();
                needsDraw = true;
                draw();
            }
        }
    }, { passive: false });

    // --- Reset / New Game ---
    function resetGame() {
        board = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(0));
        score = 0;
        streak = 0;
        clearsCount = 0;
        brokeRecordThisRun = false;
        isGameOver = false;

        placedAnimations = [];
        clearingCells = [];
        if (fx) fx.clear();

        if (dragging) {
            const slot = document.querySelector(`.piece-slot[data-slot="${dragging.slotIndex}"]`);
            if (slot) slot.classList.remove('dragging');
        }
        dragging = null;
        mouseDownSlot = null;
        activeTouchSlot = null;
        clearSelection();
        clearHoverState();

        scoreEl.textContent = '0';
        updateStreakUI();
        if (bestPanel) bestPanel.classList.remove('new-record');
        gameOverOverlay.classList.remove('visible');

        spawnPieces();
        needsDraw = true;
        draw();
    }

    restartBtn.addEventListener('click', () => {
        initAudio();
        if (mp.active) {
            if (window.CGMP) CGMP.openModal();
            return;
        }
        resetGame();
    });

    if (newGameBtn) {
        newGameBtn.addEventListener('click', () => {
            initAudio();
            if (mp.active) {
                if (window.CGMP) CGMP.openModal();
                return;
            }
            resetGame();
        });
    }

    // --- Multiplayer Helpers & CGMP Registration ---
    function buildPlayersFromCtx(ctxData) {
        if (ctxData && Array.isArray(ctxData.players) && ctxData.players.length > 0) {
            return ctxData.players.map((p, idx) => ({
                id: p.id || (idx === 0 ? 'host' : 'guest-' + idx),
                name: p.name || ('Player ' + (idx + 1)),
                score: 0,
                clears: 0,
                alive: true
            }));
        }
        const hostName = (ctxData && ctxData.isHost ? ctxData.localPlayer?.name : ctxData?.peerPlayer?.name) || 'Host';
        const guestName = (ctxData && ctxData.isHost ? ctxData.peerPlayer?.name : ctxData?.localPlayer?.name) || 'Guest';
        return [
            { id: 'host', name: hostName, score: 0, clears: 0, alive: true },
            { id: 'guest', name: guestName, score: 0, clears: 0, alive: true }
        ];
    }

    function syncCoopTurnUI() {
        if (!piecesRow) return;
        const waiting = mp.active && mp.mode === 'coop' && !isMyCoopTurn() && !mp.matchOver;
        piecesRow.classList.toggle('mp-waiting', waiting);
        if (waiting) {
            clearSelection();
            clearHoverState();
        }
    }

    function syncMpHud() {
        if (!mp.active || !window.CGMP) return;
        if (mp.mode === 'coop') {
            const activeIdx = mp.coopTurn % Math.max(1, mp.playerCount);
            const activePlayer = mp.players[activeIdx];
            const turnLabel = activeIdx === mp.playerIndex
                ? `Your turn · Goal ${score.toLocaleString()} / ${mp.coopTarget.toLocaleString()}`
                : `${activePlayer ? activePlayer.name : 'Teammate'}'s turn · ${score.toLocaleString()} / ${mp.coopTarget.toLocaleString()}`;
            const rows = mp.players.map((p, idx) => ({
                id: p.id,
                name: p.name,
                value: idx === activeIdx ? '▶' : '·',
                active: idx === activeIdx,
                dead: false
            }));
            if (typeof CGMP.setStandings === 'function') {
                CGMP.setStandings(rows, turnLabel);
            } else {
                const peer = mp.players.find(p => p.id !== mp.localId);
                CGMP.setHud({
                    localLabel: 'Team',
                    localValue: `${score}/${mp.coopTarget}`,
                    peerLabel: peer ? peer.name : 'Partner',
                    peerValue: activeIdx === mp.playerIndex ? 'Your Turn' : 'Playing',
                    turn: activeIdx === mp.playerIndex ? 'local' : 'peer',
                    status: turnLabel
                });
            }
            return;
        }

        const sorted = mp.players.slice().sort((a, b) => (b.score - a.score) || (Number(b.alive) - Number(a.alive)));
        const aliveList = mp.players.filter(p => p.alive);
        const deadList = mp.players.filter(p => !p.alive);
        let statusText = `${aliveList.length}/${mp.players.length} boards active`;
        if (isGameOver && !mp.matchOver) {
            statusText = 'No moves left — watching rivals…';
        } else if (aliveList.length === 1 && deadList.length > 0 && aliveList[0].id === mp.localId) {
            const bestDead = Math.max(...deadList.map(p => p.score));
            if (score <= bestDead) {
                statusText = `Pass ${bestDead.toLocaleString()} pts to win!`;
            }
        }

        const rows = sorted.map(p => ({
            id: p.id,
            name: p.name,
            value: p.score.toLocaleString(),
            active: p.id === mp.localId && p.alive,
            dead: !p.alive
        }));
        if (typeof CGMP.setStandings === 'function') {
            CGMP.setStandings(rows, statusText);
        } else {
            const me = mp.players.find(p => p.id === mp.localId) || { name: 'You', score };
            const rival = mp.players.find(p => p.id !== mp.localId) || { name: 'Rival', score: 0 };
            CGMP.setHud({
                localLabel: me.name,
                localValue: me.score.toLocaleString(),
                peerLabel: rival.name,
                peerValue: rival.score.toLocaleString(),
                status: statusText
            });
        }
    }

    function checkVersusMatchEnd() {
        if (!mp.active || mp.mode !== '1v1' || mp.matchOver) return;
        const aliveList = mp.players.filter(p => p.alive);
        const deadList = mp.players.filter(p => !p.alive);

        let shouldEnd = false;
        if (aliveList.length === 0) {
            shouldEnd = true;
        } else if (aliveList.length === 1 && deadList.length > 0) {
            const bestDeadScore = Math.max(...deadList.map(p => p.score));
            if (aliveList[0].score > bestDeadScore) {
                shouldEnd = true;
            }
        }
        if (!shouldEnd) return;

        mp.matchOver = true;
        const sorted = mp.players.slice().sort((a, b) => b.score - a.score);
        const topScore = sorted[0] ? sorted[0].score : 0;
        const winners = sorted.filter(p => p.score === topScore);
        const localWon = winners.some(p => p.id === mp.localId);
        const isDraw = winners.length > 1 && localWon;

        const outcome = isDraw ? 'draw' : (localWon ? 'win' : 'loss');
        const title = isDraw
            ? 'Tie Game!'
            : (localWon ? 'You Win!' : `${winners[0] ? winners[0].name : 'Rival'} Wins!`);
        const subtitle = isDraw
            ? `Tied at ${topScore.toLocaleString()} points on the seeded pieces.`
            : `${winners[0] ? winners[0].name : 'Winner'} finished highest with ${topScore.toLocaleString()} pts.`;
        const stats = sorted.map(p => ({
            label: p.name,
            value: `${p.score.toLocaleString()} pts`
        }));
        if (window.CGMP) {
            CGMP.showResult({ outcome, title, subtitle, stats });
        }
    }

    function finishCoopMatch(won) {
        if (mp.matchOver) return;
        mp.matchOver = true;
        syncCoopTurnUI();
        if (window.CGMP) {
            CGMP.showResult({
                outcome: won ? 'coop-win' : 'coop-loss',
                title: won ? 'Board Mastered!' : 'Out of Moves!',
                subtitle: won
                    ? `Team reached ${score.toLocaleString()} / ${mp.coopTarget.toLocaleString()} points together!`
                    : `Board filled at ${score.toLocaleString()} / ${mp.coopTarget.toLocaleString()} points.`,
                stats: [
                    { label: 'Team Score', value: score.toLocaleString() },
                    { label: 'Target', value: mp.coopTarget.toLocaleString() },
                    { label: 'Total Clears', value: String(clearsCount) },
                    { label: 'Turns', value: String(mp.coopTurn) }
                ]
            });
        }
    }

    if (window.CGMP) {
        CGMP.register({
            id: 'blockudoku',
            name: 'Blockudoku',
            href: 'games/blockudoku.html',
            mountTarget: '.header-actions',
            maxPlayers: 4,
            modes: [
                {
                    id: '1v1',
                    label: 'Score Attack (2–4P)',
                    desc: 'Identical seeded pieces! Outscore rivals or be the last board standing.'
                },
                {
                    id: 'coop',
                    label: 'Co-op Shared Board (2–4P)',
                    desc: 'Take turns placing pieces on one shared 9×9 board to hit the team score goal.'
                }
            ],
            options: [
                {
                    id: 'target',
                    label: 'Co-op Target',
                    default: '2500',
                    choices: [
                        { value: '1500', label: '1,500' },
                        { value: '2500', label: '2,500' },
                        { value: '4000', label: '4,000' }
                    ]
                }
            ],
            onStart(ctxData) {
                mp.active = true;
                mp.mode = (ctxData && ctxData.mode) || '1v1';
                mp.isHost = Boolean(ctxData && ctxData.isHost);
                mp.players = buildPlayersFromCtx(ctxData);
                mp.localId = (ctxData && ctxData.localId) || (mp.isHost ? 'host' : 'guest');
                mp.playerCount = (ctxData && ctxData.playerCount) || mp.players.length || 2;
                mp.playerIndex = (ctxData && typeof ctxData.playerIndex === 'number')
                    ? ctxData.playerIndex
                    : Math.max(0, mp.players.findIndex(p => p.id === mp.localId));
                mp.rng = (ctxData && ctxData.rng) || CGMP.createRng(ctxData ? ctxData.seed : 'blockudoku');
                mp.coopTurn = 0;
                mp.coopTarget = Math.max(1000, parseInt(ctxData?.options?.target || '2500', 10) || 2500);
                mp.matchOver = false;

                resetGame();
                syncCoopTurnUI();
                syncMpHud();
            },
            onMessage(type, payload, ctxData, fromPeerId) {
                if (!mp.active || !payload) return;
                const senderId = fromPeerId || (mp.isHost ? 'guest' : 'host');

                if (type === 'score_update' && mp.mode === '1v1') {
                    let entry = mp.players.find(p => p.id === senderId);
                    if (!entry && mp.players.length === 2) {
                        entry = mp.players.find(p => p.id !== mp.localId);
                    }
                    if (entry) {
                        entry.score = Number(payload.score) || 0;
                        entry.clears = Number(payload.clears) || 0;
                        entry.alive = Boolean(payload.alive);
                    }
                    syncMpHud();
                    checkVersusMatchEnd();
                    return;
                }

                if (type === 'coop_move' && mp.mode === 'coop') {
                    const prevClears = clearsCount;
                    if (Array.isArray(payload.board) && payload.board.length === GRID_SIZE) {
                        board = payload.board.map(r => r.slice());
                    }
                    if (Array.isArray(payload.pieces) && payload.pieces.length === 3) {
                        pieces = payload.pieces.map(p => p ? {
                            name: p.name,
                            color: p.color,
                            matrix: p.matrix.map(r => r.slice())
                        } : null);
                    }
                    score = Number(payload.score) || 0;
                    streak = Number(payload.streak) || 0;
                    clearsCount = Number(payload.clearsCount) || 0;
                    mp.coopTurn = Number(payload.coopTurn) || (mp.coopTurn + 1);

                    scoreEl.textContent = score;
                    updateStreakUI();
                    clearSelection();
                    clearHoverState();
                    drawAllPieces();
                    syncCoopTurnUI();
                    syncMpHud();
                    needsDraw = true;
                    draw();

                    if (clearsCount > prevClears) Sound.clear(clearsCount - prevClears, streak);
                    else Sound.place();

                    if (payload.won) finishCoopMatch(true);
                    else if (payload.lost) {
                        isGameOver = true;
                        Sound.gameOver();
                        finishCoopMatch(false);
                    }
                }
            },
            onPeerLeave(ctxData) {
                if (!mp.active || mp.matchOver) return;
                const remainingIds = (ctxData && Array.isArray(ctxData.players))
                    ? new Set(ctxData.players.map(p => p.id))
                    : new Set([mp.localId]);

                if (mp.mode === '1v1') {
                    mp.players.forEach(p => {
                        if (p.id !== mp.localId && !remainingIds.has(p.id)) {
                            p.alive = false;
                        }
                    });
                    syncMpHud();
                    const othersAlive = mp.players.filter(p => p.id !== mp.localId && p.alive);
                    if (othersAlive.length === 0 && !isGameOver) {
                        mp.matchOver = true;
                        CGMP.showResult({
                            outcome: 'win',
                            title: 'Opponent Disconnected',
                            subtitle: 'You are the last player remaining!',
                            stats: mp.players.map(p => ({ label: p.name, value: `${p.score.toLocaleString()} pts` }))
                        });
                    } else {
                        checkVersusMatchEnd();
                    }
                } else {
                    if (ctxData && Array.isArray(ctxData.players) && ctxData.players.length >= 2) {
                        mp.players = ctxData.players.map(p => ({
                            id: p.id,
                            name: p.name,
                            score,
                            clears: clearsCount,
                            alive: true
                        }));
                        mp.playerCount = mp.players.length;
                        mp.playerIndex = (typeof ctxData.playerIndex === 'number')
                            ? ctxData.playerIndex
                            : Math.max(0, mp.players.findIndex(p => p.id === mp.localId));
                        syncCoopTurnUI();
                        syncMpHud();
                    } else {
                        mp.matchOver = true;
                        CGMP.showResult({
                            outcome: 'coop-loss',
                            title: 'Partner Left',
                            subtitle: `Ended at ${score.toLocaleString()} / ${mp.coopTarget.toLocaleString()} points.`,
                            stats: [{ label: 'Team Score', value: score.toLocaleString() }]
                        });
                    }
                }
            },
            onExit() {
                mp.active = false;
                mp.rng = null;
                mp.matchOver = false;
                mp.players = [];
                if (piecesRow) piecesRow.classList.remove('mp-waiting');
                resetGame();
            }
        });
    }

    // --- 60fps Animation Loop ---
    function animate(time) {
        if (!lastTime) lastTime = time;
        const dtSec = Math.min(0.05, Math.max(0, (time - lastTime) / 1000));
        lastTime = time;

        let active = needsDraw;

        if (placedAnimations.length > 0) {
            for (const anim of placedAnimations) anim.elapsed += dtSec;
            placedAnimations = placedAnimations.filter(a => a.elapsed < PLACE_ANIM_DURATION);
            active = true;
        }

        if (clearingCells.length > 0) {
            for (const cell of clearingCells) cell.elapsed += dtSec;
            clearingCells = clearingCells.filter(c => c.elapsed < CLEAR_ANIM_DURATION);
            active = true;
        }

        if (fx) {
            fx.update(dtSec);
            if (fx.hasActive()) active = true;
        }

        if (predictedClears.hasClears) {
            pulseTime += dtSec;
            active = true;
        } else {
            pulseTime = 0;
        }

        if (active) draw();

        requestAnimationFrame(animate);
    }

    // --- Init ---
    spawnPieces();
    resizeCanvas();
    requestAnimationFrame(animate);
    requestAnimationFrame(resizeCanvas);
    window.addEventListener('load', resizeCanvas);
})();
