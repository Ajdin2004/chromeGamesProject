(function () {
    'use strict';

    const BlockFX = window.BlockFX;

    const canvas = document.getElementById('gameCanvas');
    const nextCanvas = document.getElementById('nextCanvas');
    const holdCanvas = document.getElementById('holdCanvas');
    const wrapper = document.getElementById('wrapper');
    const boardStage = document.getElementById('boardStage');

    const scoreEl = document.getElementById('score');
    const bestScoreEl = document.getElementById('bestScore');
    const levelEl = document.getElementById('level');
    const linesEl = document.getElementById('lines');
    const comboBadgeEl = document.getElementById('comboBadge');
    const holdPanelEl = document.getElementById('holdPanel');
    const bestPanelEl = document.getElementById('bestPanel');

    const pauseBtn = document.getElementById('pauseBtn');
    const sfxBtn = document.getElementById('sfxBtn');
    const sfxLabel = document.getElementById('sfxLabel');
    const performanceBtn = document.getElementById('performanceBtn');
    const performanceLabel = document.getElementById('performanceLabel');
    const settingsBtn = document.getElementById('settingsBtn');
    const settingsPanel = document.getElementById('settingsPanel');
    const restartBtnHeader = document.getElementById('restartBtnHeader');

    const pauseOverlay = document.getElementById('pauseOverlay');
    const resumeBtn = document.getElementById('resumeBtn');
    const pauseRestartBtn = document.getElementById('pauseRestartBtn');

    const gameOverOverlay = document.getElementById('gameOverOverlay');
    const finalScoreEl = document.getElementById('finalScore');
    const finalBestEl = document.getElementById('finalBest');
    const finalLinesEl = document.getElementById('finalLines');
    const finalLevelEl = document.getElementById('finalLevel');
    const newRecordPill = document.getElementById('newRecordPill');
    const restartBtn = document.getElementById('restartBtn');

    let ctx = canvas.getContext('2d');
    let nextCtx = nextCanvas.getContext('2d');
    let holdCtx = holdCanvas.getContext('2d');

    const COLS = 10;
    const ROWS = 20;
    const LOCK_DELAY_MS = 450;
    const MAX_LOCK_RESETS = 12;
    const LOCK_ANIM_DUR = 0.22;
    const SPAWN_ANIM_DUR = 0.13;

    const HIGHSCORE_KEY = 'blockpuzzler_highscore';
    const SFX_KEY = 'blockpuzzler_sfx';

    let blockSize = 28;
    let boardW = COLS * blockSize;
    let boardH = ROWS * blockSize;
    let nextW = 112;
    let nextH = 204;
    let holdW = 112;
    let holdH = 74;

    const fx = BlockFX.createFXEngine();

    // --- Safe Storage Helpers ---
    function readStorage(key, fallback) {
        try {
            const val = localStorage.getItem(key);
            return val !== null ? val : fallback;
        } catch (_) {
            return fallback;
        }
    }

    function writeStorage(key, val) {
        try {
            localStorage.setItem(key, String(val));
        } catch (_) {
            // Ignore private mode / storage quota errors
        }
    }

    let bestScore = Math.max(0, parseInt(readStorage(HIGHSCORE_KEY, '0'), 10) || 0);
    let sfxMuted = readStorage(SFX_KEY, 'on') === 'off';
    let performanceMode = readStorage('blockpuzzler_performance', 'off') === 'on';
    let brokeRecordThisRun = false;
    fx.setEnabled(!performanceMode);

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

    // --- Web Audio Synthesizer ---
    let audioCtx = null;
    let audioBus = null;
    let masterGainNode = null;

    function isGlobalSfxMuted() {
        return readStorage('sfx_muted', '0') === '1';
    }

    function readCgVolume() {
        const raw = readStorage('cg_volume', '');
        if (raw === '') return 0.7;
        const n = parseFloat(raw);
        return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0.7;
    }

    function computeMasterGain() {
        if (sfxMuted || isGlobalSfxMuted()) return 0;
        return Math.min(0.42, readCgVolume() * 0.42);
    }

    function syncMasterGain() {
        if (!masterGainNode || !audioCtx) return;
        const target = computeMasterGain();
        try {
            masterGainNode.gain.setTargetAtTime(target, audioCtx.currentTime, 0.015);
        } catch (_) {
            try { masterGainNode.gain.value = target; } catch (__) { /* ignore */ }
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
            } catch (_) {
                try {
                    if (!masterGainNode) masterGainNode = audioCtx.createGain();
                    masterGainNode.gain.value = computeMasterGain();
                    if (!audioBus) audioBus = masterGainNode;
                    masterGainNode.connect(audioCtx.destination);
                } catch (__) {
                    audioBus = audioCtx.destination;
                }
            }
        }
        syncMasterGain();
        return audioBus;
    }

    function initAudio() {
        if (sfxMuted || isGlobalSfxMuted()) return;
        try {
            if (!audioCtx) {
                const AudioCtor = window.AudioContext || window.webkitAudioContext;
                if (AudioCtor) audioCtx = new AudioCtor();
            }
            if (audioCtx && audioCtx.state === 'suspended') {
                audioCtx.resume().catch(() => {});
            }
            ensureAudioBus();
        } catch (_) {
            audioCtx = null;
        }
    }

    window.addEventListener('storage', (e) => {
        if (e.key === 'cg_volume' || e.key === 'sfx_muted') syncMasterGain();
    });

    function playTone(type, freqStart, freqEnd, dur, gainPeak, delay = 0) {
        if (sfxMuted || isGlobalSfxMuted() || !audioCtx || audioCtx.state !== 'running') return;
        const bus = ensureAudioBus();
        if (!bus) return;
        try {
            const t0 = audioCtx.currentTime + delay;
            const safeDur = Math.max(0.02, dur);
            const safePeak = Math.min(0.10, Math.max(0.0002, gainPeak));
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freqStart, t0);
            if (freqEnd !== freqStart) {
                osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + safeDur);
            }
            gain.gain.setValueAtTime(0.0001, t0);
            gain.gain.linearRampToValueAtTime(safePeak, t0 + 0.006);
            gain.gain.exponentialRampToValueAtTime(0.0001, t0 + safeDur);
            osc.connect(gain);
            gain.connect(bus);
            osc.start(t0);
            osc.stop(t0 + safeDur + 0.015);
        } catch (_) {
            // Ignore audio scheduling errors
        }
    }

    const Sound = {
        move() {
            playTone('triangle', 175, 130, 0.045, 0.045);
        },
        rotate() {
            playTone('sine', 340, 560, 0.075, 0.07);
        },
        hold() {
            playTone('triangle', 320, 440, 0.06, 0.065, 0);
            playTone('sine', 480, 640, 0.07, 0.06, 0.045);
        },
        drop() {
            playTone('sine', 190, 58, 0.11, 0.10);
            playTone('triangle', 110, 48, 0.07, 0.08);
        },
        lock() {
            playTone('triangle', 140, 90, 0.055, 0.06);
        },
        clear(lines, combo) {
            const pitchBoost = Math.min(1.5, 1 + Math.max(0, combo) * 0.06);
            const base = [440, 554.37, 659.25, 880];
            const count = lines === 4 ? 4 : Math.min(3, lines + 1);
            for (let i = 0; i < count; i++) {
                playTone(
                    lines === 4 ? 'triangle' : 'sine',
                    base[i] * pitchBoost,
                    base[i] * pitchBoost * 1.03,
                    0.15,
                    lines === 4 ? 0.095 : 0.085,
                    i * 0.055
                );
            }
        },
        levelUp() {
            const notes = [523.25, 659.25, 783.99, 1046.5];
            notes.forEach((f, idx) => {
                playTone('triangle', f, f * 1.02, 0.14, 0.09, idx * 0.065);
            });
        },
        gameOver() {
            const notes = [392, 329.63, 261.63, 196];
            notes.forEach((f, idx) => {
                playTone('sawtooth', f, f * 0.85, 0.18, 0.06, idx * 0.09);
            });
        }
    };

    // --- Tetromino Definitions (Standard SRS Spawn Matrices) ---
    const PIECES = [
        { name: 'I', color: '#22d3ee', matrix: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]] },
        { name: 'J', color: '#3b82f6', matrix: [[1, 0, 0], [1, 1, 1], [0, 0, 0]] },
        { name: 'L', color: '#f97316', matrix: [[0, 0, 1], [1, 1, 1], [0, 0, 0]] },
        { name: 'O', color: '#facc15', matrix: [[1, 1], [1, 1]] },
        { name: 'S', color: '#22c55e', matrix: [[0, 1, 1], [1, 1, 0], [0, 0, 0]] },
        { name: 'T', color: '#a855f7', matrix: [[0, 1, 0], [1, 1, 1], [0, 0, 0]] },
        { name: 'Z', color: '#f43f5e', matrix: [[1, 1, 0], [0, 1, 1], [0, 0, 0]] }
    ];

    // SRS Kick Tables in canvas Y-down coordinates (+Y is down)
    const JLSTZ_CW_KICKS = {
        '0>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
        '1>2': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
        '2>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
        '3>0': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]]
    };

    const I_CW_KICKS = {
        '0>1': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
        '1>2': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
        '2>3': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
        '3>0': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]]
    };

    // --- Game State ---
    let board = createEmptyBoard();
    let score = 0;
    let linesCleared = 0;
    let level = 1;
    let combo = -1;
    let b2bActive = false;

    let bag = [];
    let nextQueue = [];
    let activePiece = null;
    let holdPiece = null;
    let canHold = true;

    let pieceX = 0;
    let pieceY = 0;
    let spawnAnimAge = 0;

    let dropAccumulator = 0;
    let dropInterval = 800;
    let lockTimer = 0;
    let lockResets = 0;

    let isPaused = false;
    let isGameOver = false;
    let lastFrameTime = 0;
    let lastDrawTime = 0;

    function createEmptyBoard() {
        return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    }

    function createPieceData(index) {
        const template = PIECES[index];
        return {
            index,
            name: template.name,
            color: template.color,
            matrix: template.matrix.map(row => row.slice()),
            rot: 0
        };
    }

    function refillBag() {
        const indices = [0, 1, 2, 3, 4, 5, 6];
        for (let i = indices.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const tmp = indices[i];
            indices[i] = indices[j];
            indices[j] = tmp;
        }
        bag.push(...indices);
    }

    function takeFromBag() {
        if (bag.length === 0) refillBag();
        return createPieceData(bag.shift());
    }

    function ensureQueue() {
        while (nextQueue.length < 4) {
            nextQueue.push(takeFromBag());
        }
    }

    // --- HUD & Overlay Updates ---
    function syncSfxButton() {
        sfxBtn.classList.toggle('is-muted', sfxMuted);
        sfxBtn.setAttribute('aria-pressed', String(!sfxMuted));
        sfxBtn.title = `Sound effects: ${sfxMuted ? 'off' : 'on'} (M)`;
        sfxLabel.textContent = `Sound: ${sfxMuted ? 'Off' : 'On'}`;
    }

    function syncPauseUI() {
        const showingPause = isPaused && !isGameOver;
        pauseOverlay.classList.toggle('is-visible', showingPause);
        pauseOverlay.setAttribute('aria-hidden', String(!showingPause));
        pauseBtn.classList.toggle('is-active', showingPause);
    }

    function syncComboBadge() {
        comboBadgeEl.classList.remove('is-hot', 'is-b2b');
        if (combo >= 1 && b2bActive) {
            comboBadgeEl.textContent = `B2B · ${combo + 1}x`;
            comboBadgeEl.classList.add('is-b2b');
        } else if (combo >= 1) {
            comboBadgeEl.textContent = `COMBO x${combo + 1}`;
            comboBadgeEl.classList.add('is-hot');
        } else if (b2bActive) {
            comboBadgeEl.textContent = 'B2B READY';
            comboBadgeEl.classList.add('is-b2b');
        } else {
            comboBadgeEl.textContent = 'READY';
        }
    }

    function updateHUD() {
        scoreEl.textContent = score.toLocaleString();
        levelEl.textContent = level;
        linesEl.textContent = linesCleared;

        if (score > bestScore) {
            bestScore = score;
            brokeRecordThisRun = true;
            writeStorage(HIGHSCORE_KEY, bestScore);
        }
        bestScoreEl.textContent = bestScore.toLocaleString();
        bestPanelEl.classList.toggle('is-record', brokeRecordThisRun && score > 0);
        holdPanelEl.classList.toggle('is-used', !canHold && holdPiece !== null);
        syncComboBadge();
    }

    function showGameOverOverlay() {
        finalScoreEl.textContent = score.toLocaleString();
        finalBestEl.textContent = bestScore.toLocaleString();
        finalLinesEl.textContent = linesCleared;
        finalLevelEl.textContent = level;
        newRecordPill.classList.toggle('is-visible', brokeRecordThisRun && score > 0);
        gameOverOverlay.classList.add('is-visible');
        gameOverOverlay.setAttribute('aria-hidden', 'false');
    }

    function hideGameOverOverlay() {
        gameOverOverlay.classList.remove('is-visible');
        gameOverOverlay.setAttribute('aria-hidden', 'true');
    }

    // --- Dynamic HiDPI Canvas Sizing ---
    function resizeCanvas() {
        const stageRect = boardStage.getBoundingClientRect();
        const availW = Math.max(120, stageRect.width - 10);
        const availH = Math.max(240, stageRect.height - 10);

        blockSize = Math.max(12, Math.floor(Math.min(availW / COLS, availH / ROWS)));
        boardW = blockSize * COLS;
        boardH = blockSize * ROWS;

        const maxDpr = performanceMode ? 1 : 2.5;
        const mainRes = BlockFX.setupHiDPICanvas(canvas, boardW, boardH, maxDpr);
        ctx = mainRes.ctx;

        const isMobile = window.innerWidth <= 719;
        holdW = isMobile ? 70 : 120;
        holdH = isMobile ? 46 : 74;
        nextW = isMobile ? 70 : 120;
        nextH = isMobile ? 128 : 204;

        const holdRes = BlockFX.setupHiDPICanvas(holdCanvas, holdW, holdH, maxDpr);
        holdCtx = holdRes.ctx;

        const nextRes = BlockFX.setupHiDPICanvas(nextCanvas, nextW, nextH, maxDpr);
        nextCtx = nextRes.ctx;

        drawNextPieces();
        drawHoldPiece();
        draw();
    }

    window.addEventListener('resize', resizeCanvas);

    // --- Collision, Rotation & SRS Kicks ---
    function collide(matrix, offsetX, offsetY) {
        for (let y = 0; y < matrix.length; y++) {
            for (let x = 0; x < matrix[y].length; x++) {
                if (!matrix[y][x]) continue;
                const nx = offsetX + x;
                const ny = offsetY + y;
                if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
                if (ny >= 0 && board[ny][nx]) return true;
            }
        }
        return false;
    }

    function rotateMatrixCW(matrix) {
        const n = matrix.length;
        return Array.from({ length: n }, (_, r) =>
            Array.from({ length: n }, (_, c) => matrix[n - 1 - c][r])
        );
    }

    function rotateMatrixCCW(matrix) {
        const n = matrix.length;
        return Array.from({ length: n }, (_, r) =>
            Array.from({ length: n }, (_, c) => matrix[c][n - 1 - r])
        );
    }

    function getKickOffsets(pieceName, fromRot, toRot, dir) {
        if (pieceName === 'O') return [[0, 0]];
        const table = pieceName === 'I' ? I_CW_KICKS : JLSTZ_CW_KICKS;
        if (dir === 1) {
            return table[`${fromRot}>${toRot}`] || [[0, 0]];
        }
        const cwList = table[`${toRot}>${fromRot}`] || [[0, 0]];
        return cwList.map(([dx, dy]) => [-dx, -dy]);
    }

    function isGrounded() {
        return activePiece ? collide(activePiece.matrix, pieceX, pieceY + 1) : false;
    }

    function registerLockTouch() {
        if (isGrounded() && lockResets < MAX_LOCK_RESETS) {
            lockTimer = 0;
            lockResets++;
        }
    }

    function rotatePiece(dir = 1) {
        if (!activePiece || isPaused || isGameOver) return false;
        if (activePiece.name === 'O') {
            Sound.rotate();
            return true;
        }

        const oldRot = activePiece.rot;
        const newRot = (oldRot + dir + 4) % 4;
        const rotated = dir === 1
            ? rotateMatrixCW(activePiece.matrix)
            : rotateMatrixCCW(activePiece.matrix);

        const kicks = getKickOffsets(activePiece.name, oldRot, newRot, dir);
        for (let i = 0; i < kicks.length; i++) {
            const [dx, dy] = kicks[i];
            if (!collide(rotated, pieceX + dx, pieceY + dy)) {
                activePiece.matrix = rotated;
                activePiece.rot = newRot;
                pieceX += dx;
                pieceY += dy;
                registerLockTouch();
                Sound.rotate();
                return true;
            }
        }
        return false;
    }

    // --- Spawning, Holding & Reset ---
    function positionNewActivePiece(piece) {
        activePiece = piece;
        pieceX = Math.floor((COLS - activePiece.matrix[0].length) / 2);
        pieceY = activePiece.name === 'I' ? -1 : 0;
        spawnAnimAge = 0;
        if (performanceMode) spawnAnimAge = SPAWN_ANIM_DUR;
        dropAccumulator = 0;
        lockTimer = 0;
        lockResets = 0;

        if (collide(activePiece.matrix, pieceX, pieceY)) {
            triggerGameOver();
            return false;
        }
        return true;
    }

    function spawnPiece() {
        ensureQueue();
        const next = nextQueue.shift();
        ensureQueue();
        canHold = true;

        positionNewActivePiece(next);
        drawNextPieces();
        drawHoldPiece();
        updateHUD();
    }

    function holdActivePiece() {
        if (!activePiece || !canHold || isPaused || isGameOver) return;

        const currentIndex = activePiece.index;
        if (holdPiece === null) {
            holdPiece = createPieceData(currentIndex);
            ensureQueue();
            const next = nextQueue.shift();
            ensureQueue();
            positionNewActivePiece(next);
            drawNextPieces();
        } else {
            const swapIndex = holdPiece.index;
            holdPiece = createPieceData(currentIndex);
            positionNewActivePiece(createPieceData(swapIndex));
        }

        canHold = false;
        Sound.hold();
        drawHoldPiece();
        updateHUD();
    }

    function triggerGameOver() {
        isGameOver = true;
        isPaused = false;
        syncPauseUI();
        Sound.gameOver();
        showGameOverOverlay();
    }

    function resetGame() {
        board = createEmptyBoard();
        score = 0;
        linesCleared = 0;
        level = 1;
        combo = -1;
        b2bActive = false;
        dropInterval = 800;
        bag = [];
        nextQueue = [];
        holdPiece = null;
        canHold = true;
        brokeRecordThisRun = false;
        isPaused = false;
        isGameOver = false;

        fx.clear();
        hideGameOverOverlay();
        syncPauseUI();
        spawnPiece();
    }

    function togglePause() {
        if (isGameOver) return;
        isPaused = !isPaused;
        syncPauseUI();
    }

    function toggleSfx() {
        sfxMuted = !sfxMuted;
        writeStorage(SFX_KEY, sfxMuted ? 'off' : 'on');
        syncSfxButton();
        if (!sfxMuted) initAudio();
    }

    function syncPerformanceButton() {
        performanceBtn.classList.toggle('is-active', performanceMode);
        performanceBtn.setAttribute('aria-pressed', String(performanceMode));
        performanceBtn.title = `Performance mode: ${performanceMode ? 'on' : 'off'}`;
        performanceLabel.textContent = `Performance: ${performanceMode ? 'On' : 'Off'}`;
    }

    function togglePerformanceMode() {
        performanceMode = !performanceMode;
        writeStorage('blockpuzzler_performance', performanceMode ? 'on' : 'off');
        fx.setEnabled(!performanceMode);
        if (performanceMode) {
            for (const row of board) {
                for (const cell of row) {
                    if (cell) cell.animAge = LOCK_ANIM_DUR;
                }
            }
            spawnAnimAge = SPAWN_ANIM_DUR;
        }
        syncPerformanceButton();
        resizeCanvas();
    }

    // --- Piece Movement & Locking ---
    function moveLeft() {
        if (!activePiece || isPaused || isGameOver) return false;
        if (!collide(activePiece.matrix, pieceX - 1, pieceY)) {
            pieceX--;
            registerLockTouch();
            Sound.move();
            return true;
        }
        return false;
    }

    function moveRight() {
        if (!activePiece || isPaused || isGameOver) return false;
        if (!collide(activePiece.matrix, pieceX + 1, pieceY)) {
            pieceX++;
            registerLockTouch();
            Sound.move();
            return true;
        }
        return false;
    }

    function moveDown(isSoftDrop = false) {
        if (!activePiece || isPaused || isGameOver) return false;
        if (!collide(activePiece.matrix, pieceX, pieceY + 1)) {
            pieceY++;
            lockTimer = 0;
            if (isSoftDrop) {
                score += 1;
                updateHUD();
            }
            return true;
        }
        if (isSoftDrop) {
            lockTimer += 150;
            if (lockTimer >= LOCK_DELAY_MS) {
                lockPiece();
            }
        }
        return false;
    }

    function getGhostY() {
        if (!activePiece) return pieceY;
        let gy = pieceY;
        while (!collide(activePiece.matrix, pieceX, gy + 1)) {
            gy++;
        }
        return gy;
    }

    function hardDrop() {
        if (!activePiece || isPaused || isGameOver) return;

        const startY = pieceY;
        const targetY = getGhostY();
        const dropDist = Math.max(0, targetY - startY);

        if (dropDist > 0) {
            // Emit vertical hard-drop trails for each occupied column
            const m = activePiece.matrix;
            for (let x = 0; x < m[0].length; x++) {
                let minRow = Infinity;
                let maxRow = -1;
                for (let y = 0; y < m.length; y++) {
                    if (m[y][x]) {
                        if (y < minRow) minRow = y;
                        if (y > maxRow) maxRow = y;
                    }
                }
                if (maxRow >= 0) {
                    const px = (pieceX + x) * blockSize + 2;
                    const py1 = Math.max(0, (startY + minRow) * blockSize);
                    const py2 = (targetY + maxRow + 1) * blockSize;
                    fx.trail(px, py1, py2, Math.max(2, blockSize - 4), activePiece.color);
                }
            }
            score += dropDist * 2;
        }

        pieceY = targetY;
        fx.shake(Math.min(4.8, 1.8 + dropDist * 0.16));
        Sound.drop();
        lockPiece(true);
    }

    function lockPiece(fromHardDrop = false) {
        if (!activePiece) return;

        let toppedOut = false;
        const m = activePiece.matrix;
        for (let y = 0; y < m.length; y++) {
            for (let x = 0; x < m[y].length; x++) {
                if (!m[y][x]) continue;
                const by = pieceY + y;
                const bx = pieceX + x;
                if (by < 0) {
                    toppedOut = true;
                } else if (by < ROWS && bx >= 0 && bx < COLS) {
                    board[by][bx] = {
                        color: activePiece.color,
                        animAge: performanceMode ? LOCK_ANIM_DUR : 0
                    };
                }
            }
        }

        if (!fromHardDrop) {
            Sound.lock();
        }

        if (toppedOut) {
            updateHUD();
            triggerGameOver();
            return;
        }

        clearLines();
        spawnPiece();
    }

    function clearLines() {
        const clearedRows = [];
        for (let y = ROWS - 1; y >= 0; y--) {
            if (board[y].every(cell => cell !== null)) {
                clearedRows.push({
                    y,
                    colors: board[y].map(cell => cell.color)
                });
            }
        }

        const lineCount = clearedRows.length;
        if (lineCount === 0) {
            combo = -1;
            updateHUD();
            return;
        }

        // Emit FX before splicing rows
        const avgRowY = clearedRows.reduce((acc, r) => acc + r.y, 0) / lineCount;
        const sweepColor = lineCount === 4 ? '#facc15' : lineCount === 3 ? '#c084fc' : '#38bdf8';

        clearedRows.forEach(({ y, colors }) => {
            fx.sweep(0, y * blockSize, boardW, blockSize, sweepColor);
            for (let x = 0; x < COLS; x++) {
                if (lineCount >= 3 || x % 2 === 0) {
                    fx.burst(
                        (x + 0.5) * blockSize,
                        (y + 0.5) * blockSize,
                        colors[x] || sweepColor,
                        lineCount === 4 ? 9 : 6
                    );
                }
            }
        });

        // Remove cleared rows cleanly from bottom to top
        const clearedSet = new Set(clearedRows.map(r => r.y));
        const keptRows = board.filter((_, idx) => !clearedSet.has(idx));
        while (keptRows.length < ROWS) {
            keptRows.unshift(Array(COLS).fill(null));
        }
        board = keptRows;

        combo++;
        const prevLevel = level;
        const baseScores = [0, 100, 300, 500, 800];
        let gained = baseScores[lineCount] * level;

        let wasB2B = false;
        if (lineCount === 4) {
            if (b2bActive) {
                gained = Math.round(gained * 1.5);
                wasB2B = true;
            }
            b2bActive = true;
        } else {
            b2bActive = false;
        }

        if (combo >= 1) {
            gained += 50 * combo * level;
        }

        score += gained;
        linesCleared += lineCount;
        level = Math.floor(linesCleared / 10) + 1;
        dropInterval = Math.max(90, 800 - (level - 1) * 65);

        Sound.clear(lineCount, combo);

        // Callout Popups & Shockwave
        const labels = ['', 'SINGLE', 'DOUBLE', 'TRIPLE', 'TETRIS!'];
        const primaryText = wasB2B ? 'B2B TETRIS!' : labels[lineCount];
        const popupY = Math.max(blockSize * 2.5, (avgRowY + 0.5) * blockSize);
        fx.popup(primaryText, boardW * 0.5, popupY, sweepColor, lineCount === 4 ? 1.25 : 1.0);

        if (combo >= 1) {
            fx.popup(
                `COMBO x${combo + 1}!`,
                boardW * 0.5,
                Math.min(boardH - blockSize * 1.5, popupY + blockSize * 1.15),
                '#22d3ee',
                0.92
            );
        }

        if (lineCount === 4) {
            fx.ring(boardW * 0.5, popupY, '#facc15', boardW * 0.6);
            fx.shake(7);
        } else if (lineCount >= 2) {
            fx.shake(2.5 + lineCount);
        }

        if (level > prevLevel) {
            Sound.levelUp();
            fx.sweep(0, 0, boardW, boardH, '#38bdf8');
            fx.popup(`LEVEL ${level}!`, boardW * 0.5, boardH * 0.36, '#38bdf8', 1.18);
        }

        updateHUD();
    }

    // --- Drawing ---
    function drawPreviewPiece(targetCtx, targetW, targetH, piece, alpha = 1) {
        targetCtx.clearRect(0, 0, targetW, targetH);
        if (!piece) return;

        const m = piece.matrix;
        const bounds = getOccupiedBounds(m);
        const colsUsed = bounds.maxX - bounds.minX + 1;
        const rowsUsed = bounds.maxY - bounds.minY + 1;

        const cellSize = Math.floor(Math.min((targetW - 14) / 4, (targetH - 10) / 3));
        const totalW = colsUsed * cellSize;
        const totalH = rowsUsed * cellSize;
        const startX = (targetW - totalW) * 0.5;
        const startY = (targetH - totalH) * 0.5;

        for (let y = bounds.minY; y <= bounds.maxY; y++) {
            for (let x = bounds.minX; x <= bounds.maxX; x++) {
                if (!m[y][x]) continue;
                const px = startX + (x - bounds.minX) * cellSize + 1;
                const py = startY + (y - bounds.minY) * cellSize + 1;
                BlockFX.drawGemBlock(targetCtx, px, py, Math.max(4, cellSize - 2), piece.color, {
                    alpha,
                    glow: alpha > 0.7 ? 0.2 : 0
                });
            }
        }
    }

    function getOccupiedBounds(matrix) {
        let minX = matrix[0].length;
        let maxX = -1;
        let minY = matrix.length;
        let maxY = -1;
        for (let y = 0; y < matrix.length; y++) {
            for (let x = 0; x < matrix[y].length; x++) {
                if (matrix[y][x]) {
                    if (x < minX) minX = x;
                    if (x > maxX) maxX = x;
                    if (y < minY) minY = y;
                    if (y > maxY) maxY = y;
                }
            }
        }
        return { minX, maxX, minY, maxY };
    }

    function drawHoldPiece() {
        const alpha = canHold ? 1 : 0.42;
        drawPreviewPiece(holdCtx, holdW, holdH, holdPiece, alpha);
    }

    function drawNextPieces() {
        nextCtx.clearRect(0, 0, nextW, nextH);
        const slotCount = 3;
        const slotH = nextH / slotCount;
        const cellSize = Math.floor(Math.min((nextW - 14) / 4, (slotH - 8) / 2.3));

        for (let i = 0; i < slotCount && i < nextQueue.length; i++) {
            const piece = nextQueue[i];
            const m = piece.matrix;
            const bounds = getOccupiedBounds(m);
            const colsUsed = bounds.maxX - bounds.minX + 1;
            const rowsUsed = bounds.maxY - bounds.minY + 1;

            const totalW = colsUsed * cellSize;
            const totalH = rowsUsed * cellSize;
            const startX = (nextW - totalW) * 0.5;
            const startY = i * slotH + (slotH - totalH) * 0.5;
            const slotAlpha = i === 0 ? 1 : i === 1 ? 0.85 : 0.7;

            for (let y = bounds.minY; y <= bounds.maxY; y++) {
                for (let x = bounds.minX; x <= bounds.maxX; x++) {
                    if (!m[y][x]) continue;
                    const px = startX + (x - bounds.minX) * cellSize + 1;
                    const py = startY + (y - bounds.minY) * cellSize + 1;
                    BlockFX.drawGemBlock(nextCtx, px, py, Math.max(4, cellSize - 2), piece.color, {
                        alpha: slotAlpha,
                        glow: i === 0 ? 0.25 : 0
                    });
                }
            }

            if (i < slotCount - 1) {
                nextCtx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
                nextCtx.lineWidth = 1;
                nextCtx.beginPath();
                nextCtx.moveTo(10, Math.round((i + 1) * slotH) + 0.5);
                nextCtx.lineTo(nextW - 10, Math.round((i + 1) * slotH) + 0.5);
                nextCtx.stroke();
            }
        }
    }

    function drawWellBackground() {
        const bgGrad = ctx.createLinearGradient(0, 0, 0, boardH);
        bgGrad.addColorStop(0, '#070c1b');
        bgGrad.addColorStop(0.55, '#0b1228');
        bgGrad.addColorStop(1, '#091024');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, boardW, boardH);

        // Subtle drop-column alignment highlight under active piece
        if (activePiece && !isGameOver) {
            const bounds = getOccupiedBounds(activePiece.matrix);
            const colX = (pieceX + bounds.minX) * blockSize;
            const colW = (bounds.maxX - bounds.minX + 1) * blockSize;
            const colGrad = ctx.createLinearGradient(0, Math.max(0, pieceY * blockSize), 0, boardH);
            colGrad.addColorStop(0, 'rgba(56, 189, 248, 0.045)');
            colGrad.addColorStop(1, 'rgba(56, 189, 248, 0.01)');
            ctx.fillStyle = colGrad;
            ctx.fillRect(colX, 0, colW, boardH);
        }

        // Crisp subtle gridlines
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.065)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = 1; x < COLS; x++) {
            const px = x * blockSize + 0.5;
            ctx.moveTo(px, 0);
            ctx.lineTo(px, boardH);
        }
        for (let y = 1; y < ROWS; y++) {
            const py = y * blockSize + 0.5;
            ctx.moveTo(0, py);
            ctx.lineTo(boardW, py);
        }
        ctx.stroke();

        // Subtle intersection dots every 2 cells for clean visual rhythm
        ctx.fillStyle = 'rgba(148, 163, 184, 0.12)';
        for (let y = 2; y < ROWS; y += 2) {
            for (let x = 2; x < COLS; x += 2) {
                ctx.fillRect(x * blockSize - 0.5, y * blockSize - 0.5, 1, 1);
            }
        }
    }

    function draw() {
        ctx.clearRect(0, 0, boardW, boardH);

        const shake = fx.getShakeOffset();
        ctx.save();
        ctx.translate(shake.x, shake.y);

        drawWellBackground();

        const pad = Math.max(1, Math.round(blockSize * 0.05));
        const gemSize = Math.max(4, blockSize - pad * 2);

        // Placed blocks with lock flash & bounce
        for (let y = 0; y < ROWS; y++) {
            for (let x = 0; x < COLS; x++) {
                const cell = board[y][x];
                if (!cell) continue;

                let scale = 1;
                let flash = 0;
                if (cell.animAge < LOCK_ANIM_DUR) {
                    const p = cell.animAge / LOCK_ANIM_DUR;
                    scale = 0.85 + 0.15 * BlockFX.easeOutBack(p);
                    flash = Math.max(0, 1 - p * 1.45);
                }

                BlockFX.drawGemBlock(
                    ctx,
                    x * blockSize + pad,
                    y * blockSize + pad,
                    gemSize,
                    cell.color,
                    { scale, flash, glow: 0.1 }
                );
            }
        }

        // Ghost & Active Piece
        if (activePiece && !isGameOver) {
            const ghostY = getGhostY();
            const m = activePiece.matrix;

            if (ghostY > pieceY) {
                for (let y = 0; y < m.length; y++) {
                    for (let x = 0; x < m[y].length; x++) {
                        if (!m[y][x] || ghostY + y < 0) continue;
                        BlockFX.drawGhostBlock(
                            ctx,
                            (pieceX + x) * blockSize + pad,
                            (ghostY + y) * blockSize + pad,
                            gemSize,
                            activePiece.color,
                            { alpha: 0.2 }
                        );
                    }
                }
            }

            const spawnProgress = Math.min(1, spawnAnimAge / SPAWN_ANIM_DUR);
            const activeScale = spawnProgress < 1 ? 0.84 + 0.16 * BlockFX.easeOutBack(spawnProgress) : 1;

            for (let y = 0; y < m.length; y++) {
                for (let x = 0; x < m[y].length; x++) {
                    if (!m[y][x] || pieceY + y < 0) continue;
                    BlockFX.drawGemBlock(
                        ctx,
                        (pieceX + x) * blockSize + pad,
                        (pieceY + y) * blockSize + pad,
                        gemSize,
                        activePiece.color,
                        { scale: activeScale, glow: 0.38 }
                    );
                }
            }
        }

        // Particles, trails, sweeps, rings, popups
        fx.draw(ctx);

        ctx.restore();
    }

    // --- Keyboard Input (Simultaneous Held Keys + DAS/ARR) ---
    const keysPressed = new Set();
    const keyNextRepeatAt = {};
    const DAS_DELAY_MS = 145;
    const ARR_INTERVAL_MS = 48;

    function handleKeyAction(code, rawKey, isFirstPress) {
        const lower = rawKey.length === 1 ? rawKey.toLowerCase() : rawKey;

        if (lower === 'm') {
            if (isFirstPress) toggleSfx();
            return;
        }
        if (lower === 'r') {
            if (isFirstPress) resetGame();
            return;
        }
        if (lower === 'p' || rawKey === 'Escape') {
            if (isFirstPress) togglePause();
            return;
        }

        if (isGameOver) {
            if (isFirstPress && (rawKey === ' ' || rawKey === 'Enter')) {
                resetGame();
            }
            return;
        }

        if (isPaused) {
            if (isFirstPress && rawKey === 'Enter') {
                togglePause();
            }
            return;
        }

        if (rawKey === 'ArrowLeft' || lower === 'a') {
            moveLeft();
        } else if (rawKey === 'ArrowRight' || lower === 'd') {
            moveRight();
        } else if (rawKey === 'ArrowDown' || lower === 's') {
            moveDown(true);
        } else if (rawKey === 'ArrowUp' || lower === 'w') {
            if (isFirstPress) rotatePiece(1);
        } else if (lower === 'z') {
            if (isFirstPress) rotatePiece(-1);
        } else if (rawKey === ' ') {
            if (isFirstPress) hardDrop();
        } else if (lower === 'c' || rawKey === 'Shift') {
            if (isFirstPress) holdActivePiece();
        }
    }

    const PREVENT_KEYS = new Set([
        'ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp',
        ' ', 'a', 'd', 's', 'w', 'c', 'z', 'p', 'r', 'm',
        'A', 'D', 'S', 'W', 'C', 'Z', 'P', 'R', 'M'
    ]);

    window.addEventListener('keydown', e => {
        initAudio();
        if (PREVENT_KEYS.has(e.key)) {
            e.preventDefault();
        }
        const id = e.code || e.key;
        if (!keysPressed.has(id)) {
            keysPressed.add(id);
            keyNextRepeatAt[id] = performance.now() + DAS_DELAY_MS;
            handleKeyAction(id, e.key, true);
        }
    });

    window.addEventListener('keyup', e => {
        const id = e.code || e.key;
        keysPressed.delete(id);
        delete keyNextRepeatAt[id];
    });

    window.addEventListener('blur', () => {
        keysPressed.clear();
    });

    function processHeldKeys(now) {
        if (isPaused || isGameOver) return;
        keysPressed.forEach(id => {
            const nextAt = keyNextRepeatAt[id] || 0;
            if (now >= nextAt) {
                keyNextRepeatAt[id] = now + ARR_INTERVAL_MS;
                if (id === 'ArrowLeft' || id === 'KeyA') moveLeft();
                else if (id === 'ArrowRight' || id === 'KeyD') moveRight();
                else if (id === 'ArrowDown' || id === 'KeyS') moveDown(true);
            }
        });
    }

    // --- Touch Gesture Controls Scoped to Board Wrapper ---
    let touchStartX = 0;
    let touchStartY = 0;
    let touchStartTime = 0;
    let lastMoveX = 0;
    let lastTapTime = 0;
    let lastTapX = 0;
    let lastTapY = 0;
    const DOUBLE_TAP_DELAY = 300;
    const DOUBLE_TAP_DIST = 32;

    wrapper.addEventListener('touchstart', e => {
        initAudio();
        if (isPaused || isGameOver) return;
        if (e.target !== canvas) return;
        e.preventDefault();

        const touch = e.touches[0];
        touchStartX = touch.clientX;
        touchStartY = touch.clientY;
        lastMoveX = touch.clientX;
        touchStartTime = Date.now();
    }, { passive: false });

    wrapper.addEventListener('touchmove', e => {
        if (isPaused || isGameOver) return;
        if (e.target !== canvas) return;
        e.preventDefault();

        const touch = e.touches[0];
        const diffX = touch.clientX - lastMoveX;
        const diffY = touch.clientY - touchStartY;

        if (Math.abs(diffX) >= blockSize) {
            if (diffX > 0) moveRight();
            else moveLeft();
            lastMoveX = touch.clientX;
        }

        if (diffY >= blockSize * 1.35) {
            moveDown(true);
            touchStartY = touch.clientY;
        }
    }, { passive: false });

    wrapper.addEventListener('touchend', e => {
        if (isPaused || isGameOver) return;
        if (e.target !== canvas) return;

        const touch = e.changedTouches[0];
        const totalX = touch.clientX - touchStartX;
        const totalY = touch.clientY - touchStartY;
        const duration = Date.now() - touchStartTime;

        if (totalY > 95 && duration < 250 && Math.abs(totalX) < 60) {
            hardDrop();
        } else if (Math.abs(totalX) < 16 && Math.abs(totalY) < 16 && duration < 260) {
            const now = Date.now();
            const dt = now - lastTapTime;
            const dist = Math.hypot(touch.clientX - lastTapX, touch.clientY - lastTapY);

            if (dt < DOUBLE_TAP_DELAY && dist < DOUBLE_TAP_DIST) {
                rotatePiece(1);
                lastTapTime = 0;
            } else {
                lastTapTime = now;
                lastTapX = touch.clientX;
                lastTapY = touch.clientY;
            }
        }
    });

    // --- Header, Overlay & Compact Touch Buttons ---
    pauseBtn.addEventListener('click', () => {
        initAudio();
        togglePause();
    });

    sfxBtn.addEventListener('click', () => {
        toggleSfx();
    });

    performanceBtn.addEventListener('click', togglePerformanceMode);

    restartBtnHeader.addEventListener('click', () => {
        initAudio();
        resetGame();
    });

    resumeBtn.addEventListener('click', () => {
        initAudio();
        togglePause();
    });

    pauseRestartBtn.addEventListener('click', () => {
        initAudio();
        resetGame();
    });

    restartBtn.addEventListener('click', () => {
        initAudio();
        resetGame();
    });

    document.querySelectorAll('.touch-btn[data-action]').forEach(btn => {
        btn.addEventListener('click', e => {
            e.preventDefault();
            initAudio();
            const action = btn.dataset.action;
            if (action === 'left') moveLeft();
            else if (action === 'right') moveRight();
            else if (action === 'down') moveDown(true);
            else if (action === 'rotate') rotatePiece(1);
            else if (action === 'drop') hardDrop();
            else if (action === 'hold') holdActivePiece();
        });
    });

    // --- Main 60fps Game Loop ---
    function update(now = 0) {
        if (!lastFrameTime) lastFrameTime = now;
        const dtMs = Math.min(50, Math.max(0, now - lastFrameTime));
        const dtSec = dtMs / 1000;
        lastFrameTime = now;

        processHeldKeys(now);

        if (!isPaused && !isGameOver) {
            spawnAnimAge += dtSec;

            // Advance cell lock animations
            for (let y = 0; y < ROWS; y++) {
                for (let x = 0; x < COLS; x++) {
                    const cell = board[y][x];
                    if (cell && cell.animAge < LOCK_ANIM_DUR) {
                        cell.animAge += dtSec;
                    }
                }
            }

            if (isGrounded()) {
                lockTimer += dtMs;
                if (lockTimer >= LOCK_DELAY_MS) {
                    lockPiece(false);
                }
            } else {
                dropAccumulator += dtMs;
                if (dropAccumulator >= dropInterval) {
                    dropAccumulator -= dropInterval;
                    moveDown(false);
                }
            }
        }

        fx.update(dtSec);
        if (!performanceMode || now - lastDrawTime >= 1000 / 30) {
            lastDrawTime = now;
            draw();
        }
        requestAnimationFrame(update);
    }

    // --- Boot ---
    syncSfxButton();
    syncPauseUI();
    resizeCanvas();
    resetGame();
    requestAnimationFrame(update);
})();
