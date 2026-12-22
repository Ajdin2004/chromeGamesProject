(function () {
    'use strict';

    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');
    const wrapper = document.getElementById('gameWrapper');

    const scoreSpan = document.getElementById('scoreDisplay');
    const highSpan = document.getElementById('highDisplay');
    const comboBadge = document.getElementById('comboBadge');
    const pauseOverlay = document.getElementById('pauseOverlay');
    const helpOverlay = document.getElementById('helpOverlay');
    const pauseScoreEl = document.getElementById('pauseScore');
    const pauseBestEl = document.getElementById('pauseBest');
    const pauseFruitsEl = document.getElementById('pauseFruits');
    const pauseComboEl = document.getElementById('pauseCombo');
    const snakeDpad = document.getElementById('snakeDpad');
    const wallModeBtn = document.getElementById('wallModeBtn');
    const portalModeBtn = document.getElementById('portalModeBtn');

    const LOGICAL_SIZE = 480;
    let dprScale = 1;

    function resizeCanvas() {
        const rect = wrapper.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const target = Math.max(1, Math.round(Math.min(rect.width, rect.height) * dpr));
        if (canvas.width !== target || canvas.height !== target) {
            canvas.width = target;
            canvas.height = target;
        }
        dprScale = target / LOGICAL_SIZE;
    }

    // ----- STORAGE -----
    function safeGetStorage(key, fallback = null) {
        try { return localStorage.getItem(key); } catch (e) { return fallback; }
    }
    function safeSetStorage(key, value) {
        try { localStorage.setItem(key, value); } catch (e) { /* ignore */ }
    }

    // ----- THEME SYNC -----
    let theme = window.CG ? window.CG.getTheme() : {
        bg: 'stars', isLight: false, accent: '#e4572e', accentFg: '#ffffff',
        motion: 'on', bg0: '#080d18', bg1: '#101827', bg2: '#172235',
        surface: '#172235', ink: '#eef3f8', inkMuted: '#a2afc0',
        line: '#2d405b', canvasGrid: 'rgba(190, 215, 242, 0.10)'
    };
    if (window.CG) {
        window.CG.onThemeChange((nextTheme) => {
            theme = nextTheme;
        });
    }

    function getCanvasPalette() {
        if (theme.isLight) {
            return {
                bgInner: theme.surface || '#ffffff',
                bgOuter: theme.bg1 || '#f2f0ea',
                grid: theme.canvasGrid || 'rgba(20, 20, 24, 0.1)',
                pulseGlow: theme.accent,
                snakeHead: theme.accent,
                snakeBodyStart: '#0f766e',
                snakeBodyEnd: '#115e59',
                snakeStroke: theme.ink,
                eyeBg: '#ffffff',
                eyePupil: '#0f172a',
                food: '#dc2626',
                foodHi: '#fca5a5',
                golden: '#d97706',
                goldenHi: '#fde68a',
                overlayScrim: 'rgba(245, 241, 230, 0.84)',
                cardBg: theme.bg1,
                textMain: theme.ink,
                textMuted: theme.inkMuted,
                danger: '#b91c1c'
            };
        }
        return {
            bgInner: theme.bg2 || '#172235',
            bgOuter: theme.bg0 || '#080d18',
            grid: theme.canvasGrid || 'rgba(190, 215, 242, 0.08)',
            pulseGlow: theme.accent,
            snakeHead: theme.accent,
            snakeBodyStart: '#22d3ee',
            snakeBodyEnd: '#0284c7',
            snakeStroke: 'rgba(0, 0, 0, 0.35)',
            eyeBg: '#ffffff',
            eyePupil: '#0f172a',
            food: '#ff2a6d',
            foodHi: '#ff85ad',
            golden: '#facc15',
            goldenHi: '#fef9c3',
            overlayScrim: 'rgba(5, 8, 16, 0.72)',
            cardBg: theme.bg1,
            textMain: theme.ink || '#eef3f8',
            textMuted: theme.inkMuted || '#a2afc0',
            danger: '#ef4444'
        };
    }

    // ----- DIFFICULTY & MODE -----
    let currentDifficulty = 'easy';
    let portalMode = false;
    const DIFFICULTIES = {
        easy:   { tileCount: 15, fruitCount: 1, targetFruits: 10, baseSpeed: 130 },
        medium: { tileCount: 20, fruitCount: 2, targetFruits: 20, baseSpeed: 95 },
        hard:   { tileCount: 25, fruitCount: 3, targetFruits: 35, baseSpeed: 65 }
    };

    const diffBtns = document.querySelectorAll('.diff-btn');
    diffBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
            if (window.CG) window.CG.sfx('click');
            diffBtns.forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            currentDifficulty = btn.dataset.diff;
            if (gameState === STATE_PLAYING || gameState === STATE_GAMEOVER) {
                resetGame();
            } else {
                initIdleBoard();
            }
        });
    });

    function setPortalMode(enabled) {
        portalMode = enabled;
        wallModeBtn.classList.toggle('active', !portalMode);
        portalModeBtn.classList.toggle('active', portalMode);
        wrapper.classList.toggle('portal-active', portalMode);
        if (window.CG) {
            window.CG.sfx('click');
            window.CG.toast(portalMode ? 'Portal Walls: Edge Wrap On' : 'Classic Walls: Borders Solid');
        }
    }
    wallModeBtn.addEventListener('click', () => setPortalMode(false));
    portalModeBtn.addEventListener('click', () => setPortalMode(true));

    // ----- STATES -----
    const STATE_START = 0;
    const STATE_PLAYING = 1;
    const STATE_GAMEOVER = 2;

    let gameState = STATE_START;
    let paused = false;
    let helpOpen = false;

    let score = 0;
    let highScore = parseInt(safeGetStorage('snake_highscore'), 10) || 0;
    let fruitsEaten = 0;
    let combo = 1;
    let maxCombo = 1;
    let comboTimer = 0;
    const COMBO_WINDOW_MS = 3800;

    let tileCount = DIFFICULTIES.easy.tileCount;
    let gridSize = LOGICAL_SIZE / tileCount;
    let gameSpeed = DIFFICULTIES.easy.baseSpeed;
    let lastMoveTime = 0;
    let lastFrameTime = 0;

    let snake = [];
    let prevSnake = [];
    let dir = { x: 0, y: -1 };
    let nextDir = { x: 0, y: -1 };
    let foods = [];
    let goldenFruit = null;
    let goldenSpawnCooldown = 7000;
    let particles = [];
    let popups = [];
    let gridPulse = 0;

    // ----- HUD SYNC -----
    function updateHud() {
        scoreSpan.textContent = score;
        highSpan.textContent = highScore;
        if (combo > 1 && gameState === STATE_PLAYING) {
            comboBadge.textContent = `x${combo}`;
            comboBadge.classList.add('show');
        } else {
            comboBadge.classList.remove('show');
        }
        pauseScoreEl.textContent = score;
        pauseBestEl.textContent = highScore;
        pauseFruitsEl.textContent = fruitsEaten;
        pauseComboEl.textContent = `x${maxCombo}`;
    }

    function recordHighScore() {
        if (score > highScore) {
            highScore = score;
            safeSetStorage('snake_highscore', String(highScore));
        }
        updateHud();
    }

    // ----- TOPBAR & OVERLAYS -----
    let pauseBtnEl = null;
    let helpBtnEl = null;

    function syncPauseUI() {
        pauseOverlay.classList.toggle('active', paused);
        if (pauseBtnEl) pauseBtnEl.classList.toggle('active', paused);
        updateHud();
    }

    function setPaused(next) {
        if (gameState !== STATE_PLAYING) return;
        paused = Boolean(next);
        if (!paused) {
            lastMoveTime = performance.now();
        }
        syncPauseUI();
        if (window.CG) window.CG.sfx(paused ? 'open' : 'close');
    }

    function togglePause() {
        if (helpOpen) {
            setHelpOpen(false);
            return;
        }
        if (gameState === STATE_PLAYING) {
            setPaused(!paused);
        }
    }

    function setHelpOpen(next) {
        helpOpen = Boolean(next);
        helpOverlay.classList.toggle('active', helpOpen);
        if (helpBtnEl) helpBtnEl.classList.toggle('active', helpOpen);
        if (helpOpen && gameState === STATE_PLAYING && !paused) {
            paused = true;
            syncPauseUI();
        }
        if (window.CG) window.CG.sfx(helpOpen ? 'open' : 'close');
    }

    if (window.CG && window.CG.mountActions) {
        window.CG.mountActions({
            extraButtons: [
                {
                    id: 'pauseBtn',
                    title: 'Pause (P)',
                    ariaLabel: 'Pause game',
                    iconHtml: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>',
                    onClick: togglePause
                },
                {
                    id: 'helpBtn',
                    title: 'How to Play',
                    ariaLabel: 'How to Play',
                    iconHtml: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>',
                    onClick: () => setHelpOpen(!helpOpen)
                }
            ]
        });
        pauseBtnEl = document.getElementById('pauseBtn');
        helpBtnEl = document.getElementById('helpBtn');
    }

    document.getElementById('resumeBtn').addEventListener('click', () => setPaused(false));
    document.getElementById('restartBtn').addEventListener('click', () => {
        paused = false;
        syncPauseUI();
        resetGame();
    });
    document.getElementById('closeHelpBtn').addEventListener('click', () => setHelpOpen(false));
    document.getElementById('toggleDpadBtn').addEventListener('click', () => {
        snakeDpad.classList.toggle('visible');
        if (window.CG) window.CG.sfx('click');
    });

    helpOverlay.addEventListener('click', (e) => {
        if (e.target === helpOverlay) setHelpOpen(false);
    });

    // ----- FOOD & FX HELPERS -----
    function isCellOccupied(x, y) {
        if (snake.some((s) => s.x === x && s.y === y)) return true;
        if (mpSnake.active && mpSnake.s2.some((s) => s.x === x && s.y === y)) return true;
        if (foods.some((f) => f.x === x && f.y === y)) return true;
        if (goldenFruit && goldenFruit.x === x && goldenFruit.y === y) return true;
        return false;
    }

    function spawnSingleFood() {
        let pos = { x: 0, y: 0 };
        for (let attempts = 0; attempts < 140; attempts++) {
            pos = {
                x: Math.floor(Math.random() * tileCount),
                y: Math.floor(Math.random() * tileCount)
            };
            if (!isCellOccupied(pos.x, pos.y)) break;
        }
        return pos;
    }

    function spawnAllFood() {
        foods = [];
        const count = DIFFICULTIES[currentDifficulty].fruitCount;
        for (let i = 0; i < count; i++) {
            foods.push(spawnSingleFood());
        }
    }

    function spawnParticles(gx, gy, color, count) {
        if (theme.motion !== 'on') return;
        const cx = (gx + 0.5) * gridSize;
        const cy = (gy + 0.5) * gridSize;
        for (let i = 0; i < count; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 1.2 + Math.random() * 3.4;
            particles.push({
                x: cx,
                y: cy,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                life: 24 + Math.random() * 12,
                maxLife: 36,
                size: 2.5 + Math.random() * 2.5,
                color
            });
        }
    }

    function spawnPopup(gx, gy, text, color) {
        popups.push({
            x: (gx + 0.5) * gridSize,
            y: gy * gridSize + 6,
            text,
            color,
            life: 44,
            maxLife: 44
        });
    }

    // ----- INIT / RESET -----
    function initIdleBoard() {
        const config = DIFFICULTIES[currentDifficulty];
        tileCount = config.tileCount;
        gridSize = LOGICAL_SIZE / tileCount;
        gameSpeed = config.baseSpeed;
        const startX = Math.floor(tileCount / 2);
        const startY = Math.floor(tileCount / 2);
        snake = [
            { x: startX, y: startY },
            { x: startX, y: startY + 1 },
            { x: startX, y: startY + 2 }
        ];
        prevSnake = snake.map((s) => ({ ...s }));
        dir = { x: 0, y: -1 };
        nextDir = { x: 0, y: -1 };
        goldenFruit = null;
        spawnAllFood();
        updateHud();
    }

    function resetGame() {
        paused = false;
        syncPauseUI();
        initIdleBoard();
        score = 0;
        fruitsEaten = 0;
        combo = 1;
        maxCombo = 1;
        comboTimer = 0;
        goldenFruit = null;
        goldenSpawnCooldown = 6500;
        particles = [];
        popups = [];
        gridPulse = 0;
        lastMoveTime = performance.now();
        gameState = STATE_PLAYING;
        updateHud();
    }

    function gameOver() {
        if (gameState !== STATE_PLAYING) return;
        gameState = STATE_GAMEOVER;
        paused = false;
        syncPauseUI();
        if (window.CG) window.CG.sfx('fail');
        const pal = getCanvasPalette();
        spawnParticles(snake[0].x, snake[0].y, pal.danger, 22);
        recordHighScore();
    }

    // ----- UPDATE -----
    function updateTick() {
        prevSnake = snake.map((s) => ({ ...s }));
        dir = { ...nextDir };
        let head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

        if (portalMode) {
            head.x = (head.x + tileCount) % tileCount;
            head.y = (head.y + tileCount) % tileCount;
        } else {
            if (head.x < 0 || head.x >= tileCount || head.y < 0 || head.y >= tileCount) {
                gameOver();
                return;
            }
        }

        // Will snake grow this tick?
        const eatenIdx = foods.findIndex((f) => f.x === head.x && f.y === head.y);
        const ateGolden = goldenFruit && goldenFruit.x === head.x && goldenFruit.y === head.y;
        const willGrow = eatenIdx !== -1 || ateGolden;

        const bodyToCheck = willGrow ? snake : snake.slice(0, snake.length - 1);
        if (bodyToCheck.some((seg) => seg.x === head.x && seg.y === head.y)) {
            gameOver();
            return;
        }

        snake.unshift(head);
        const pal = getCanvasPalette();

        if (ateGolden) {
            fruitsEaten++;
            combo = comboTimer > 0 ? Math.min(5, combo + 1) : 1;
            maxCombo = Math.max(maxCombo, combo);
            comboTimer = COMBO_WINDOW_MS;
            const pts = 5 * combo;
            score += pts;
            goldenFruit = null;
            goldenSpawnCooldown = 9000 + Math.random() * 5000;
            if (window.CG) window.CG.sfx('powerup');
            spawnParticles(head.x, head.y, pal.golden, 20);
            spawnPopup(head.x, head.y, `+${pts} GOLD!`, pal.golden);
            if (theme.motion === 'on') gridPulse = 1;
            recordHighScore();
        } else if (eatenIdx !== -1) {
            fruitsEaten++;
            combo = comboTimer > 0 ? Math.min(5, combo + 1) : 1;
            maxCombo = Math.max(maxCombo, combo);
            comboTimer = COMBO_WINDOW_MS;
            const pts = combo;
            score += pts;
            foods.splice(eatenIdx, 1);
            foods.push(spawnSingleFood());
            if (window.CG) window.CG.sfx(combo >= 2 ? 'combo' : 'pop', combo >= 2 ? { step: combo - 2 } : undefined);
            spawnParticles(head.x, head.y, pal.food, 12);
            spawnPopup(head.x, head.y, combo > 1 ? `+${pts} (x${combo})` : '+1', pal.food);
            if (theme.motion === 'on') gridPulse = 0.75;
            gameSpeed = Math.max(42, DIFFICULTIES[currentDifficulty].baseSpeed - Math.floor(fruitsEaten / 2) * 2);
            recordHighScore();
        } else {
            snake.pop();
        }
    }

    function updateContinuous(dtMs) {
        if (gameState === STATE_PLAYING && !paused) {
            if (comboTimer > 0) {
                comboTimer = Math.max(0, comboTimer - dtMs);
                if (comboTimer === 0 && combo > 1) {
                    combo = 1;
                    updateHud();
                }
            }
            if (goldenFruit) {
                goldenFruit.ttl -= dtMs;
                if (goldenFruit.ttl <= 0) {
                    goldenFruit = null;
                    goldenSpawnCooldown = 8000 + Math.random() * 4000;
                }
            } else {
                goldenSpawnCooldown -= dtMs;
                if (goldenSpawnCooldown <= 0) {
                    const pos = spawnSingleFood();
                    goldenFruit = { x: pos.x, y: pos.y, ttl: 7500, maxTtl: 7500 };
                }
            }
        }

        if (gridPulse > 0) {
            gridPulse = Math.max(0, gridPulse - dtMs * 0.004);
        }

        particles = particles.filter((p) => {
            p.x += p.vx;
            p.y += p.vy;
            p.vx *= 0.94;
            p.vy *= 0.94;
            p.life--;
            return p.life > 0;
        });

        popups = popups.filter((pop) => {
            pop.y -= 0.65;
            pop.life--;
            return pop.life > 0;
        });
    }

    // ----- RENDER -----
    function draw(timestamp) {
        ctx.save();
        ctx.setTransform(dprScale, 0, 0, dprScale, 0, 0);
        const pal = getCanvasPalette();

        // Background
        const bgGrad = ctx.createRadialGradient(
            LOGICAL_SIZE / 2, LOGICAL_SIZE / 2, 40,
            LOGICAL_SIZE / 2, LOGICAL_SIZE / 2, LOGICAL_SIZE * 0.75
        );
        bgGrad.addColorStop(0, pal.bgInner);
        bgGrad.addColorStop(1, pal.bgOuter);
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, LOGICAL_SIZE, LOGICAL_SIZE);

        // Grid with subtle eat pulse
        ctx.strokeStyle = pal.grid;
        ctx.lineWidth = 1;
        for (let i = 0; i <= tileCount; i++) {
            const p = i * gridSize;
            ctx.beginPath();
            ctx.moveTo(p, 0);
            ctx.lineTo(p, LOGICAL_SIZE);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, p);
            ctx.lineTo(LOGICAL_SIZE, p);
            ctx.stroke();
        }

        if (gridPulse > 0 && theme.motion === 'on') {
            ctx.save();
            ctx.globalAlpha = gridPulse * 0.16;
            ctx.strokeStyle = pal.pulseGlow;
            ctx.lineWidth = 6;
            ctx.strokeRect(3, 3, LOGICAL_SIZE - 6, LOGICAL_SIZE - 6);
            ctx.restore();
        }

        // Combo decay bar along top edge
        if (gameState === STATE_PLAYING && comboTimer > 0 && combo > 1) {
            const pct = comboTimer / COMBO_WINDOW_MS;
            ctx.fillStyle = theme.accent;
            ctx.fillRect(0, 0, LOGICAL_SIZE * pct, 4);
        }

        // Regular fruits
        foods.forEach((food, idx) => {
            const pulse = theme.motion === 'on' ? 1 + 0.08 * Math.sin(timestamp / 260 + idx * 1.4) : 1;
            const rad = (gridSize / 2 - 2.5) * pulse;
            const cx = food.x * gridSize + gridSize / 2;
            const cy = food.y * gridSize + gridSize / 2;

            ctx.save();
            if (!theme.isLight) {
                ctx.shadowColor = pal.food;
                ctx.shadowBlur = 12;
            }
            ctx.fillStyle = pal.food;
            ctx.beginPath();
            ctx.arc(cx, cy, rad, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            if (theme.isLight) {
                ctx.strokeStyle = pal.snakeStroke;
                ctx.lineWidth = 1.5;
                ctx.stroke();
            }
            ctx.fillStyle = pal.foodHi;
            ctx.beginPath();
            ctx.arc(cx - rad * 0.28, cy - rad * 0.28, rad * 0.34, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });

        // Golden bonus fruit
        if (goldenFruit) {
            const cx = goldenFruit.x * gridSize + gridSize / 2;
            const cy = goldenFruit.y * gridSize + gridSize / 2;
            const rad = gridSize * 0.44;
            const ratio = Math.max(0, goldenFruit.ttl / goldenFruit.maxTtl);

            ctx.save();
            ctx.strokeStyle = pal.golden;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(cx, cy, rad + 3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
            ctx.stroke();

            if (!theme.isLight) {
                ctx.shadowColor = pal.golden;
                ctx.shadowBlur = 14;
            }
            ctx.fillStyle = pal.golden;
            ctx.beginPath();
            ctx.arc(cx, cy, rad * 0.88, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.fillStyle = pal.goldenHi;
            ctx.beginPath();
            ctx.arc(cx - rad * 0.24, cy - rad * 0.24, rad * 0.3, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        // Snake (smooth interpolation, skip cross-edge interpolation on portal wrap)
        const t = gameState === STATE_PLAYING && !paused
            ? Math.min(1, Math.max(0, (timestamp - lastMoveTime) / gameSpeed))
            : 1;

        for (let i = snake.length - 1; i >= 0; i--) {
            const cur = snake[i];
            const prev = i < prevSnake.length ? prevSnake[i] : cur;
            const wrapped = Math.abs(cur.x - prev.x) > 1 || Math.abs(cur.y - prev.y) > 1;
            const ix = wrapped ? cur.x : prev.x + (cur.x - prev.x) * t;
            const iy = wrapped ? cur.y : prev.y + (cur.y - prev.y) * t;

            const x = ix * gridSize + 1.5;
            const y = iy * gridSize + 1.5;
            const size = gridSize - 3;

            if (i === 0) {
                ctx.fillStyle = pal.snakeHead;
            } else {
                const ratio = i / Math.max(1, snake.length - 1);
                ctx.fillStyle = ratio < 0.5 ? pal.snakeBodyStart : pal.snakeBodyEnd;
            }

            ctx.beginPath();
            ctx.roundRect(x, y, size, size, Math.max(4, gridSize * 0.2));
            ctx.fill();

            if (theme.isLight) {
                ctx.strokeStyle = pal.snakeStroke;
                ctx.lineWidth = i === 0 ? 1.8 : 1.1;
                ctx.stroke();
            }

            if (i === 0) {
                const eyeOff = size * 0.24;
                const eyeRad = Math.max(2, size * 0.14);
                let ex1 = x + eyeOff, ey1 = y + eyeOff;
                let ex2 = x + size - eyeOff, ey2 = y + eyeOff;
                if (dir.x === 1) {
                    ex1 = x + size - eyeOff; ex2 = x + size - eyeOff;
                    ey1 = y + eyeOff; ey2 = y + size - eyeOff;
                } else if (dir.x === -1) {
                    ex1 = x + eyeOff; ex2 = x + eyeOff;
                    ey1 = y + eyeOff; ey2 = y + size - eyeOff;
                } else if (dir.y === 1) {
                    ex1 = x + eyeOff; ex2 = x + size - eyeOff;
                    ey1 = y + size - eyeOff; ey2 = y + size - eyeOff;
                }
                ctx.fillStyle = pal.eyeBg;
                ctx.beginPath();
                ctx.arc(ex1, ey1, eyeRad, 0, Math.PI * 2);
                ctx.arc(ex2, ey2, eyeRad, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = pal.eyePupil;
                ctx.beginPath();
                ctx.arc(ex1 + dir.x * 1.5, ey1 + dir.y * 1.5, eyeRad * 0.55, 0, Math.PI * 2);
                ctx.arc(ex2 + dir.x * 1.5, ey2 + dir.y * 1.5, eyeRad * 0.55, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // Second Snake (Multiplayer P2)
        if (mpSnake.active && mpSnake.s2.length > 0) {
            for (let i = mpSnake.s2.length - 1; i >= 0; i--) {
                const cur = mpSnake.s2[i];
                const prev = i < mpSnake.prevS2.length ? mpSnake.prevS2[i] : cur;
                const wrapped = Math.abs(cur.x - prev.x) > 1 || Math.abs(cur.y - prev.y) > 1;
                const ix = wrapped ? cur.x : prev.x + (cur.x - prev.x) * t;
                const iy = wrapped ? cur.y : prev.y + (cur.y - prev.y) * t;
                const x = ix * gridSize + 1.5;
                const y = iy * gridSize + 1.5;
                const size = gridSize - 3;
                ctx.fillStyle = i === 0 ? '#38bdf8' : (i < mpSnake.s2.length / 2 ? '#0ea5e9' : '#0284c7');
                ctx.beginPath();
                ctx.roundRect(x, y, size, size, Math.max(4, gridSize * 0.2));
                ctx.fill();
                if (i === 0) {
                    ctx.fillStyle = '#ffffff';
                    ctx.beginPath();
                    ctx.arc(x + size * 0.3, y + size * 0.3, Math.max(2, size * 0.12), 0, Math.PI * 2);
                    ctx.arc(x + size * 0.7, y + size * 0.3, Math.max(2, size * 0.12), 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }

        // Particles
        particles.forEach((p) => {
            ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        });
        ctx.globalAlpha = 1;

        // Floating popups
        popups.forEach((pop) => {
            ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
            ctx.font = '800 13px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = pop.color;
            ctx.fillText(pop.text, pop.x, pop.y);
        });
        ctx.globalAlpha = 1;

        // Target indicator while playing
        if (gameState === STATE_PLAYING) {
            const target = DIFFICULTIES[currentDifficulty].targetFruits;
            ctx.textAlign = 'left';
            ctx.font = '700 13px "JetBrains Mono", monospace';
            ctx.fillStyle = pal.textMuted;
            ctx.fillText(`Fruits ${fruitsEaten}/${target} · ${portalMode ? 'PORTAL' : 'WALLS'}`, 12, 22);
        }

        // Start & Game Over Overlays on canvas
        if (gameState === STATE_START) {
            ctx.fillStyle = pal.overlayScrim;
            ctx.fillRect(0, 0, LOGICAL_SIZE, LOGICAL_SIZE);
            ctx.textAlign = 'center';
            ctx.fillStyle = pal.textMain;
            ctx.font = '700 42px "Inknut Antiqua", Georgia, serif';
            ctx.fillText('SNAKE', LOGICAL_SIZE / 2, 195);
            ctx.font = '600 16px Inter, sans-serif';
            ctx.fillStyle = pal.textMuted;
            ctx.fillText('Press Arrow / WASD or Tap to Start', LOGICAL_SIZE / 2, 248);
            ctx.font = '600 13px "JetBrains Mono", monospace';
            ctx.fillStyle = theme.accent;
            ctx.fillText('Eat fast for x5 Combo · Grab Golden Fruit', LOGICAL_SIZE / 2, 282);
        } else if (gameState === STATE_GAMEOVER) {
            ctx.fillStyle = pal.overlayScrim;
            ctx.fillRect(0, 0, LOGICAL_SIZE, LOGICAL_SIZE);

            ctx.fillStyle = pal.cardBg;
            ctx.strokeStyle = theme.line;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(70, 130, 340, 220, 12);
            ctx.fill();
            ctx.stroke();

            ctx.textAlign = 'center';
            ctx.fillStyle = pal.danger;
            ctx.font = '700 30px "Inknut Antiqua", Georgia, serif';
            ctx.fillText('GAME OVER', LOGICAL_SIZE / 2, 186);

            ctx.fillStyle = pal.textMain;
            ctx.font = '700 18px "JetBrains Mono", monospace';
            ctx.fillText(`Score: ${score}   Best: ${highScore}`, LOGICAL_SIZE / 2, 232);
            ctx.fillStyle = pal.textMuted;
            ctx.font = '600 14px Inter, sans-serif';
            ctx.fillText(`Fruits: ${fruitsEaten} · Max Combo: x${maxCombo}`, LOGICAL_SIZE / 2, 264);

            ctx.fillStyle = theme.accent;
            ctx.font = '700 14px Inter, sans-serif';
            ctx.fillText('Press Space / Key or Tap to Restart', LOGICAL_SIZE / 2, 314);
        }

        ctx.restore();
    }

    // ----- INPUTS -----
    function queueDirection(dx, dy) {
        if (window.CGMP && CGMP.isActive()) {
            if (gameState !== STATE_PLAYING) return;
            if (CGMP.isHost()) {
                if (dx !== 0 && dir.x === 0) nextDir = { x: dx, y: 0 };
                if (dy !== 0 && dir.y === 0) nextDir = { x: 0, y: dy };
            } else {
                if (dx !== 0 && mpSnake.d2.x === 0) {
                    mpSnake.nextD2 = { x: dx, y: 0 };
                    CGMP.send('dir', mpSnake.nextD2);
                }
                if (dy !== 0 && mpSnake.d2.y === 0) {
                    mpSnake.nextD2 = { x: 0, y: dy };
                    CGMP.send('dir', mpSnake.nextD2);
                }
            }
            return;
        }
        if (gameState === STATE_START || gameState === STATE_GAMEOVER) {
            resetGame();
            if (dx !== -dir.x || dy !== -dir.y) {
                nextDir = { x: dx, y: dy };
            }
            return;
        }
        if (paused || helpOpen) return;
        if (dx !== 0 && dir.x === 0) nextDir = { x: dx, y: 0 };
        if (dy !== 0 && dir.y === 0) nextDir = { x: 0, y: dy };
    }

    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (helpOpen) { setHelpOpen(false); e.preventDefault(); return; }
            const pop = document.getElementById('cg-theme-popover');
            if (pop && pop.classList.contains('open')) return;
            if (gameState === STATE_PLAYING) { togglePause(); e.preventDefault(); }
            return;
        }
        if (e.key === 'p' || e.key === 'P') {
            if (gameState === STATE_PLAYING && !helpOpen) { togglePause(); e.preventDefault(); }
            return;
        }
        if (helpOpen) return;

        if (gameState === STATE_START || gameState === STATE_GAMEOVER) {
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'W', 'a', 'A', 's', 'S', 'd', 'D', ' '].includes(e.key) || e.code === 'Space') {
                e.preventDefault();
                resetGame();
            }
            return;
        }

        if (paused) return;
        const key = e.key;
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(key)) {
            e.preventDefault();
        }
        if (key === 'ArrowUp' || key === 'w' || key === 'W') queueDirection(0, -1);
        else if (key === 'ArrowDown' || key === 's' || key === 'S') queueDirection(0, 1);
        else if (key === 'ArrowLeft' || key === 'a' || key === 'A') queueDirection(-1, 0);
        else if (key === 'ArrowRight' || key === 'd' || key === 'D') queueDirection(1, 0);
    });

    // Canvas swipe + tap
    let touchStart = null;
    canvas.addEventListener('touchstart', (e) => {
        e.preventDefault();
        const t = e.touches[0];
        touchStart = { x: t.clientX, y: t.clientY };
        if (gameState === STATE_START || gameState === STATE_GAMEOVER) {
            resetGame();
            touchStart = null;
        }
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
        e.preventDefault();
        if (!touchStart || gameState !== STATE_PLAYING || paused) return;
        const t = e.touches[0];
        const dx = t.clientX - touchStart.x;
        const dy = t.clientY - touchStart.y;
        if (Math.abs(dx) < 16 && Math.abs(dy) < 16) return;
        if (Math.abs(dx) > Math.abs(dy)) {
            queueDirection(dx > 0 ? 1 : -1, 0);
        } else {
            queueDirection(0, dy > 0 ? 1 : -1);
        }
        touchStart = { x: t.clientX, y: t.clientY };
    }, { passive: false });

    canvas.addEventListener('touchend', () => { touchStart = null; });
    canvas.addEventListener('mousedown', () => {
        if (gameState === STATE_START || gameState === STATE_GAMEOVER) {
            resetGame();
        }
    });

    // Touch D-Pad buttons
    snakeDpad.querySelectorAll('button[data-dir]').forEach((btn) => {
        const handler = (e) => {
            e.preventDefault();
            const d = btn.dataset.dir;
            if (d === 'up') queueDirection(0, -1);
            else if (d === 'down') queueDirection(0, 1);
            else if (d === 'left') queueDirection(-1, 0);
            else if (d === 'right') queueDirection(1, 0);
        };
        btn.addEventListener('pointerdown', handler);
    });

    document.addEventListener('visibilitychange', () => {
        if (document.hidden && gameState === STATE_PLAYING && !paused && !(window.CGMP && CGMP.isActive())) {
            setPaused(true);
        }
    });

    // roundRect polyfill
    if (!CanvasRenderingContext2D.prototype.roundRect) {
        CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
            if (r > w / 2) r = w / 2;
            if (r > h / 2) r = h / 2;
            this.moveTo(x + r, y);
            this.lineTo(x + w - r, y);
            this.quadraticCurveTo(x + w, y, x + w, y + r);
            this.lineTo(x + w, y + h - r);
            this.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
            this.lineTo(x + r, y + h);
            this.quadraticCurveTo(x, y + h, x, y + h - r);
            this.lineTo(x, y + r);
            this.quadraticCurveTo(x, y, x + r, y);
            return this;
        };
    }

    // ----- LOOP -----
    function loop(timestamp) {
        if (!lastFrameTime) lastFrameTime = timestamp;
        const dt = Math.min(80, Math.max(0, timestamp - lastFrameTime));
        lastFrameTime = timestamp;

        if (gameState === STATE_PLAYING && !paused) {
            if (window.CGMP && CGMP.isActive()) {
                if (CGMP.isHost() && timestamp - lastMoveTime >= gameSpeed) {
                    mpSnakeHostTick();
                    lastMoveTime = timestamp;
                }
            } else if (timestamp - lastMoveTime >= gameSpeed) {
                updateTick();
                lastMoveTime = timestamp;
            }
        }
        updateContinuous(dt);
        draw(timestamp);
        requestAnimationFrame(loop);
    }

    window.addEventListener('resize', resizeCanvas);
    window.addEventListener('orientationchange', () => setTimeout(resizeCanvas, 100));
    resizeCanvas();
    initIdleBoard();
    requestAnimationFrame(loop);

    // ----- MULTIPLAYER ADAPTER (Shared-Grid 1v1 Battle Snake + Co-op) -----
    const mpSnake = {
        active: false,
        mode: '1v1',
        s2: [],
        prevS2: [],
        d2: { x: 0, y: 1 },
        nextD2: { x: 0, y: 1 },
        sc1: 0,
        sc2: 0,
        coopTarget: 45
    };

    function mpSnakeRefreshHud() {
        if (!window.CGMP || !CGMP.isActive()) return;
        const players = CGMP.getPlayers();
        if (mpSnake.mode === '1v1') {
            CGMP.setHud({
                localLabel: `${players.local.name} (${CGMP.isHost() ? 'Green' : 'Blue'})`,
                localValue: CGMP.isHost() ? mpSnake.sc1 : mpSnake.sc2,
                peerLabel: `${players.peer ? players.peer.name : 'Rival'} (${CGMP.isHost() ? 'Blue' : 'Green'})`,
                peerValue: CGMP.isHost() ? mpSnake.sc2 : mpSnake.sc1,
                status: 'Shared-Grid Battle Snake'
            });
        } else {
            const total = mpSnake.sc1 + mpSnake.sc2;
            CGMP.setHud({
                localLabel: 'Team Score',
                localValue: `${total}/${mpSnake.coopTarget}`,
                peerLabel: 'Lengths',
                peerValue: `${snake.length} + ${mpSnake.s2.length}`,
                status: 'Grow together without crashing!'
            });
        }
    }

    function mpSnakeEnd(payload) {
        gameState = STATE_GAMEOVER;
        const players = CGMP.getPlayers();
        if (mpSnake.mode === 'coop') {
            CGMP.showResult({
                outcome: payload.outcome,
                title: payload.outcome === 'coop-win' ? 'Team Goal Reached!' : 'Snake Crashed!',
                subtitle: `Combined score: ${payload.total} / ${mpSnake.coopTarget}`,
                stats: [
                    { label: 'Team Score', value: payload.total },
                    { label: 'Goal', value: mpSnake.coopTarget }
                ]
            });
        } else {
            let outcome = 'draw';
            let title = 'Head-On Draw!';
            if (payload.winner === 'host') {
                outcome = CGMP.isHost() ? 'win' : 'loss';
                title = CGMP.isHost() ? 'You Won Battle Snake!' : `${players.peer ? players.peer.name : 'Rival'} Won!`;
            } else if (payload.winner === 'guest') {
                outcome = CGMP.isHost() ? 'loss' : 'win';
                title = !CGMP.isHost() ? 'You Won Battle Snake!' : `${players.peer ? players.peer.name : 'Rival'} Won!`;
            }
            CGMP.showResult({
                outcome,
                title,
                subtitle: payload.reason || 'Shared-Grid Battle',
                stats: [
                    { label: players.local.name, value: CGMP.isHost() ? payload.sc1 : payload.sc2 },
                    { label: players.peer ? players.peer.name : 'Rival', value: CGMP.isHost() ? payload.sc2 : payload.sc1 }
                ]
            });
        }
    }

    function mpSnakeHostTick() {
        prevSnake = snake.map((s) => ({ ...s }));
        mpSnake.prevS2 = mpSnake.s2.map((s) => ({ ...s }));
        dir = { ...nextDir };
        mpSnake.d2 = { ...mpSnake.nextD2 };

        const stepHead = (arr, d) => {
            const h = { x: arr[0].x + d.x, y: arr[0].y + d.y };
            if (portalMode) {
                h.x = (h.x + tileCount) % tileCount;
                h.y = (h.y + tileCount) % tileCount;
                return { head: h, wall: false };
            }
            const wall = h.x < 0 || h.x >= tileCount || h.y < 0 || h.y >= tileCount;
            return { head: h, wall };
        };

        const r1 = stepHead(snake, dir);
        const r2 = stepHead(mpSnake.s2, mpSnake.d2);
        let dead1 = r1.wall;
        let dead2 = r2.wall;

        if (!dead1 && snake.slice(0, snake.length - 1).some((s) => s.x === r1.head.x && s.y === r1.head.y)) dead1 = true;
        if (!dead2 && mpSnake.s2.slice(0, mpSnake.s2.length - 1).some((s) => s.x === r2.head.x && s.y === r2.head.y)) dead2 = true;

        if (mpSnake.mode === '1v1') {
            if (!dead1 && mpSnake.s2.some((s) => s.x === r1.head.x && s.y === r1.head.y)) dead1 = true;
            if (!dead2 && snake.some((s) => s.x === r2.head.x && s.y === r2.head.y)) dead2 = true;
            if (!dead1 && !dead2 && r1.head.x === r2.head.x && r1.head.y === r2.head.y) { dead1 = true; dead2 = true; }
        }

        if (dead1 || dead2) {
            if (mpSnake.mode === 'coop') {
                const payload = { outcome: 'coop-loss', total: mpSnake.sc1 + mpSnake.sc2 };
                CGMP.send('end', payload);
                mpSnakeEnd(payload);
            } else {
                const winner = dead1 && dead2 ? 'draw' : (dead1 ? 'guest' : 'host');
                const payload = { winner, sc1: mpSnake.sc1, sc2: mpSnake.sc2, reason: dead1 && dead2 ? 'Double collision!' : 'Knockout!' };
                CGMP.send('end', payload);
                mpSnakeEnd(payload);
            }
            return;
        }

        const advance = (arr, head, isP1) => {
            const fIdx = foods.findIndex((f) => f.x === head.x && f.y === head.y);
            const ateGold = goldenFruit && goldenFruit.x === head.x && goldenFruit.y === head.y;
            arr.unshift(head);
            if (ateGold) {
                goldenFruit = null;
                if (isP1) mpSnake.sc1 += 5; else mpSnake.sc2 += 5;
                fruitsEaten++;
                if (window.CG) window.CG.sfx('powerup');
            } else if (fIdx !== -1) {
                foods.splice(fIdx, 1);
                foods.push(spawnSingleFood());
                if (isP1) mpSnake.sc1 += 1; else mpSnake.sc2 += 1;
                fruitsEaten++;
                if (window.CG) window.CG.sfx('pop');
            } else {
                arr.pop();
            }
        };

        advance(snake, r1.head, true);
        advance(mpSnake.s2, r2.head, false);
        score = mpSnake.mode === 'coop' ? (mpSnake.sc1 + mpSnake.sc2) : mpSnake.sc1;
        updateHud();

        if (mpSnake.mode === 'coop' && (mpSnake.sc1 + mpSnake.sc2) >= mpSnake.coopTarget) {
            const payload = { outcome: 'coop-win', total: mpSnake.sc1 + mpSnake.sc2 };
            CGMP.send('end', payload);
            mpSnakeEnd(payload);
            return;
        }

        CGMP.send('tick', {
            s1: snake,
            s2: mpSnake.s2,
            d1: dir,
            d2: mpSnake.d2,
            foods,
            golden: goldenFruit,
            sc1: mpSnake.sc1,
            sc2: mpSnake.sc2
        });
        mpSnakeRefreshHud();
    }

    if (window.CGMP) {
        CGMP.register({
            id: 'snake',
            name: 'Snake',
            href: 'games/snake.html',
            modes: [
                { id: '1v1', label: '1v1 Battle Snake', desc: 'Two snakes on one grid — cut off your rival to win' },
                { id: 'coop', label: '1v1 Co-op Harvest', desc: 'Share one grid (friendly pass-through) & hit the team fruit goal' }
            ],
            options: [
                { id: 'portal', label: 'Edges', choices: [
                    { value: '0', label: 'Walls' },
                    { value: '1', label: 'Portal Wrap' }
                ], default: '0' },
                { id: 'speed', label: 'Pace', choices: [
                    { value: '115', label: 'Chill' },
                    { value: '90', label: 'Classic' }
                ], default: '115' }
            ],
            onStart(ctx) {
                mpSnake.active = true;
                mpSnake.mode = ctx.mode;
                mpSnake.sc1 = 0;
                mpSnake.sc2 = 0;
                mpSnake.coopTarget = 40;
                currentDifficulty = 'medium';
                tileCount = 20;
                gridSize = LOGICAL_SIZE / tileCount;
                portalMode = ctx.options.portal === '1';
                gameSpeed = parseInt(ctx.options.speed || '115', 10) || 115;

                snake = [{ x: 5, y: 10 }, { x: 5, y: 11 }, { x: 5, y: 12 }];
                prevSnake = snake.map((s) => ({ ...s }));
                dir = { x: 0, y: -1 };
                nextDir = { x: 0, y: -1 };

                mpSnake.s2 = [{ x: 14, y: 10 }, { x: 14, y: 9 }, { x: 14, y: 8 }];
                mpSnake.prevS2 = mpSnake.s2.map((s) => ({ ...s }));
                mpSnake.d2 = { x: 0, y: 1 };
                mpSnake.nextD2 = { x: 0, y: 1 };

                foods = [];
                if (ctx.isHost) {
                    for (let i = 0; i < 3; i++) foods.push(spawnSingleFood());
                }
                goldenFruit = null;
                score = 0;
                fruitsEaten = 0;
                paused = false;
                gameState = STATE_PLAYING;
                lastMoveTime = performance.now();
                syncPauseUI();
                mpSnakeRefreshHud();
            },
            onMessage(type, payload) {
                if (type === 'dir' && CGMP.isHost() && payload) {
                    if (payload.x !== 0 && mpSnake.d2.x === 0) mpSnake.nextD2 = { x: payload.x, y: 0 };
                    if (payload.y !== 0 && mpSnake.d2.y === 0) mpSnake.nextD2 = { x: 0, y: payload.y };
                } else if (type === 'tick' && !CGMP.isHost() && payload) {
                    prevSnake = snake.map((s) => ({ ...s }));
                    mpSnake.prevS2 = mpSnake.s2.map((s) => ({ ...s }));
                    snake = payload.s1 || snake;
                    mpSnake.s2 = payload.s2 || mpSnake.s2;
                    dir = payload.d1 || dir;
                    mpSnake.d2 = payload.d2 || mpSnake.d2;
                    foods = payload.foods || foods;
                    goldenFruit = payload.golden || null;
                    mpSnake.sc1 = payload.sc1 || 0;
                    mpSnake.sc2 = payload.sc2 || 0;
                    score = mpSnake.mode === 'coop' ? (mpSnake.sc1 + mpSnake.sc2) : mpSnake.sc2;
                    lastMoveTime = performance.now();
                    updateHud();
                    mpSnakeRefreshHud();
                } else if (type === 'end' && payload) {
                    mpSnakeEnd(payload);
                }
            },
            onExit() {
                mpSnake.active = false;
                mpSnake.s2 = [];
                gameState = STATE_START;
                initIdleBoard();
            }
        });
    }
})();
