(function () {
    'use strict';

    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');
    const wrapper = document.getElementById('gameWrapper');

    const highSpan = document.getElementById('highDisplay');
    const streakSpan = document.getElementById('streakDisplay');
    const rallyBadge = document.getElementById('rallyBadge');
    const aiDiffSelect = document.getElementById('ai-diff');
    const aiDiffBox = document.getElementById('ai-difficulty-box');
    const scoreLimitSelect = document.getElementById('score-limit');
    const orbsToggleBtn = document.getElementById('orbsToggleBtn');
    const modeBtns = document.querySelectorAll('.mode-btn');

    const pauseOverlay = document.getElementById('pauseOverlay');
    const helpOverlay = document.getElementById('helpOverlay');
    const pauseModeLabel = document.getElementById('pauseModeLabel');
    const pauseScoreEl = document.getElementById('pauseScore');
    const pauseBestEl = document.getElementById('pauseBest');
    const pauseRallyEl = document.getElementById('pauseRally');
    const pauseStreakEl = document.getElementById('pauseStreak');
    const orientWarning = document.getElementById('orientation-warning');

    const VIRTUAL_W = 800;
    const VIRTUAL_H = 500;
    let dprScaleX = 1;
    let dprScaleY = 1;

    function resize() {
        const rect = wrapper.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.max(1, Math.round(rect.width * dpr));
        const h = Math.max(1, Math.round(rect.height * dpr));
        if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
        }
        dprScaleX = w / VIRTUAL_W;
        dprScaleY = h / VIRTUAL_H;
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
        bg: 'stars', isLight: false, accent: '#e4572e', motion: 'on',
        bg0: '#080d18', bg1: '#101827', bg2: '#172235',
        surface: '#172235', ink: '#eef3f8', inkMuted: '#a2afc0', line: '#2d405b'
    };
    if (window.CG) {
        window.CG.onThemeChange((nextTheme) => { theme = nextTheme; });
    }

    function getPalette() {
        if (theme.isLight) {
            return {
                court: theme.surface || '#ffffff',
                centerLine: 'rgba(20, 20, 24, 0.2)',
                scoreGhost: 'rgba(20, 20, 24, 0.14)',
                p1: theme.accent || '#0f766e',
                p2: '#be123c',
                paddleStroke: '#17181a',
                ball: '#17181a',
                trail: 'rgba(23, 24, 26, 0.22)',
                overlayScrim: 'rgba(245, 241, 230, 0.82)',
                cardBg: theme.bg1,
                textMain: theme.ink,
                textMuted: theme.inkMuted
            };
        }
        return {
            court: theme.bg1 || '#101827',
            centerLine: 'rgba(255, 255, 255, 0.15)',
            scoreGhost: 'rgba(255, 255, 255, 0.16)',
            p1: theme.accent || '#00f2fe',
            p2: '#fb7185',
            paddleStroke: 'rgba(255, 255, 255, 0.22)',
            ball: '#ffffff',
            trail: 'rgba(255, 255, 255, 0.28)',
            overlayScrim: 'rgba(5, 8, 16, 0.72)',
            cardBg: theme.bg1,
            textMain: theme.ink || '#eef3f8',
            textMuted: theme.inkMuted || '#a2afc0'
        };
    }

    // ----- CONFIG & STATE -----
    let gameMode = 'ai';
    let WINNING_SCORE = 5;
    let orbsEnabled = true;
    let currentAiDifficulty = 'medium';

    const AI_PROFILES = {
        easy:       { speed: 4.1, margin: 28, mult: 1.0 },
        medium:     { speed: 5.8, margin: 14, mult: 1.5 },
        hard:       { speed: 7.4, margin: 5,  mult: 2.0 },
        impossible: { speed: 9.8, margin: 0,  mult: 3.0 }
    };

    const PADDLE_W = 14;
    const BASE_PADDLE_H = 92;

    const player1 = {
        x: 24,
        y: VIRTUAL_H / 2 - BASE_PADDLE_H / 2,
        prevY: VIRTUAL_H / 2 - BASE_PADDLE_H / 2,
        vy: 0,
        h: BASE_PADDLE_H,
        bigTimer: 0,
        score: 0,
        speed: 7.5
    };

    const player2 = {
        x: VIRTUAL_W - 24 - PADDLE_W,
        y: VIRTUAL_H / 2 - BASE_PADDLE_H / 2,
        prevY: VIRTUAL_H / 2 - BASE_PADDLE_H / 2,
        vy: 0,
        h: BASE_PADDLE_H,
        bigTimer: 0,
        score: 0,
        speed: 7.5
    };

    let balls = [];
    let powerOrbs = [];
    let orbSpawnTimer = 360;
    let particles = [];
    let popups = [];
    let shakePower = 0;

    let rallyCount = 0;
    let bestRally = 0;
    let aiMatchPoints = 0;
    let aiWinStreak = 0;
    let pongHighScore = parseInt(safeGetStorage('pong_highscore'), 10) || 0;

    let paused = false;
    let helpOpen = false;
    let isGameOver = false;
    let winnerText = '';
    const keys = {};

    const mpPong = {
        mode: '1v1',
        remoteP2Y: VIRTUAL_H / 2 - BASE_PADDLE_H / 2,
        frameTick: 0,
        coopTarget: 15,
        coopLives: 3
    };

    // ----- HUD & TOPBAR -----
    function syncHud() {
        highSpan.textContent = pongHighScore;
        streakSpan.textContent = aiWinStreak;
        if (rallyCount >= 2 && !isGameOver) {
            rallyBadge.textContent = `Rally x${rallyCount}`;
            rallyBadge.classList.add('show');
        } else {
            rallyBadge.classList.remove('show');
        }
        pauseModeLabel.textContent = gameMode === 'ai' ? `1P vs AI (${currentAiDifficulty})` : '2 Players Local';
        pauseScoreEl.textContent = `${player1.score} - ${player2.score}`;
        pauseBestEl.textContent = pongHighScore;
        pauseRallyEl.textContent = bestRally;
        pauseStreakEl.textContent = aiWinStreak;
    }

    function syncHighScore(val) {
        if (val > pongHighScore) {
            pongHighScore = val;
            safeSetStorage('pong_highscore', String(pongHighScore));
        }
        syncHud();
    }

    let pauseBtnEl = null;
    let helpBtnEl = null;

    function syncPauseUI() {
        pauseOverlay.classList.toggle('active', paused);
        if (pauseBtnEl) pauseBtnEl.classList.toggle('active', paused);
        syncHud();
    }

    function setPaused(next) {
        if (window.CGMP && CGMP.isActive()) return;
        if (isGameOver) return;
        paused = Boolean(next);
        syncPauseUI();
        if (window.CG) window.CG.sfx(paused ? 'open' : 'close');
    }

    function togglePause() {
        if (helpOpen) { setHelpOpen(false); return; }
        if (window.CGMP && CGMP.isActive()) return;
        if (!isGameOver) setPaused(!paused);
    }

    function setHelpOpen(next) {
        helpOpen = Boolean(next);
        helpOverlay.classList.toggle('active', helpOpen);
        if (helpBtnEl) helpBtnEl.classList.toggle('active', helpOpen);
        if (!(window.CGMP && CGMP.isActive()) && helpOpen && !isGameOver && !paused) {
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
        if (window.CGMP && CGMP.isActive()) return;
        paused = false;
        syncPauseUI();
        resetGame();
    });
    document.getElementById('closeHelpBtn').addEventListener('click', () => setHelpOpen(false));
    helpOverlay.addEventListener('click', (e) => {
        if (e.target === helpOverlay) setHelpOpen(false);
    });
    document.getElementById('dismissOrientBtn').addEventListener('click', () => {
        orientWarning.classList.add('dismissed');
        if (window.CG) window.CG.sfx('click');
    });

    // ----- FX & ORBS -----
    function emitSparks(x, y, color, count) {
        if (theme.motion !== 'on') return;
        for (let i = 0; i < count; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 1.4 + Math.random() * 4;
            particles.push({
                x, y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                life: 18 + Math.random() * 12,
                maxLife: 30,
                size: 2.5 + Math.random() * 2.5,
                color
            });
        }
    }

    function addPopup(x, y, text, color) {
        popups.push({ x, y, text, color, life: 45, maxLife: 45 });
    }

    const ORB_TYPES = [
        { type: 'big', label: 'BIG PADDLE', color: '#22c55e', symbol: '↕' },
        { type: 'multi', label: 'MULTI-BALL', color: '#a855f7', symbol: '✦' },
        { type: 'turbo', label: 'TURBO BALL', color: '#f59e0b', symbol: '⚡' }
    ];

    function spawnOrb() {
        const def = ORB_TYPES[Math.floor(Math.random() * ORB_TYPES.length)];
        powerOrbs.push({
            x: VIRTUAL_W * (0.32 + Math.random() * 0.36),
            y: 70 + Math.random() * (VIRTUAL_H - 140),
            r: 15,
            ttl: 540,
            ...def
        });
    }

    function createBall(direction = 1, yPos = VIRTUAL_H / 2, speed = 5.6) {
        const angle = (Math.random() - 0.5) * 0.65;
        return {
            x: VIRTUAL_W / 2,
            y: yPos,
            radius: 8,
            speed,
            dx: direction * speed * Math.cos(angle),
            dy: speed * Math.sin(angle),
            lastHitter: direction > 0 ? 1 : 2,
            turboTimer: 0,
            trail: []
        };
    }

    function resetBall(direction = 1) {
        balls = [createBall(direction)];
        rallyCount = 0;
        syncHud();
    }

    function resetGame() {
        paused = false;
        isGameOver = false;
        player1.score = 0;
        player2.score = 0;
        player1.h = BASE_PADDLE_H;
        player2.h = BASE_PADDLE_H;
        player1.bigTimer = 0;
        player2.bigTimer = 0;
        player1.y = VIRTUAL_H / 2 - BASE_PADDLE_H / 2;
        player2.y = VIRTUAL_H / 2 - BASE_PADDLE_H / 2;
        aiMatchPoints = 0;
        powerOrbs = [];
        orbSpawnTimer = 320;
        particles = [];
        popups = [];
        shakePower = 0;
        resetBall(Math.random() < 0.5 ? 1 : -1);
        syncPauseUI();
    }

    // ----- UPDATE -----
    function applyOrb(orb, ball) {
        if (window.CG) window.CG.sfx('powerup');
        emitSparks(orb.x, orb.y, orb.color, 16);
        addPopup(orb.x, orb.y - 16, orb.label, orb.color);
        if (orb.type === 'big') {
            const p = ball.lastHitter === 2 ? player2 : player1;
            p.h = 136;
            p.bigTimer = 480;
            p.y = Math.min(VIRTUAL_H - p.h, p.y);
        } else if (orb.type === 'multi') {
            const extra = createBall(ball.dx >= 0 ? -1 : 1, ball.y, Math.min(11, ball.speed));
            extra.x = ball.x;
            extra.dy = -ball.dy || 3;
            balls.push(extra);
        } else if (orb.type === 'turbo') {
            ball.speed = Math.min(14.5, ball.speed + 2.4);
            const norm = Math.hypot(ball.dx, ball.dy) || 1;
            ball.dx = (ball.dx / norm) * ball.speed;
            ball.dy = (ball.dy / norm) * ball.speed;
            ball.turboTimer = 240;
        }
    }

    function checkWinner() {
        if (window.CGMP && CGMP.isActive()) {
            if (mpPong.mode === 'coop') {
                if (mpPong.coopLives <= 0) {
                    isGameOver = true;
                    winnerText = 'Co-op Over';
                    CGMP.send('end', { outcome: 'coop-loss', rally: bestRally, target: mpPong.coopTarget });
                    CGMP.showResult({
                        outcome: 'coop-loss',
                        title: 'Out of Lives!',
                        subtitle: `Best rally: ${bestRally} / ${mpPong.coopTarget}`,
                        stats: [{ label: 'Best Rally', value: bestRally }, { label: 'Goal', value: mpPong.coopTarget }]
                    });
                }
                return;
            }
            if (player1.score >= WINNING_SCORE || player2.score >= WINNING_SCORE) {
                isGameOver = true;
                const hostWon = player1.score >= WINNING_SCORE;
                winnerText = hostWon ? 'Host Wins!' : 'Guest Wins!';
                CGMP.send('end', { hostWon, s1: player1.score, s2: player2.score, bestRally });
                mpPongShow1v1End(hostWon, player1.score, player2.score, bestRally);
            }
            return;
        }
        if (player1.score >= WINNING_SCORE) {
            winnerText = 'Player 1 Wins!';
            isGameOver = true;
            if (gameMode === 'ai') {
                aiWinStreak++;
                const diffMult = AI_PROFILES[currentAiDifficulty].mult;
                aiMatchPoints += Math.round(50 * diffMult + aiWinStreak * 25 + (player1.score - player2.score) * 10);
                syncHighScore(aiMatchPoints);
            }
            if (window.CG) window.CG.sfx('win');
            syncHud();
        } else if (player2.score >= WINNING_SCORE) {
            winnerText = gameMode === 'ai' ? 'AI Wins!' : 'Player 2 Wins!';
            isGameOver = true;
            if (gameMode === 'ai') {
                aiWinStreak = 0;
                if (window.CG) window.CG.sfx('fail');
            } else {
                if (window.CG) window.CG.sfx('win');
            }
            syncHud();
        }
    }

    function updateStep() {
        particles = particles.filter((pt) => {
            pt.x += pt.vx;
            pt.y += pt.vy;
            pt.life--;
            return pt.life > 0;
        });
        popups = popups.filter((pop) => {
            pop.y -= 0.7;
            pop.life--;
            return pop.life > 0;
        });
        if (shakePower > 0) {
            shakePower *= 0.85;
            if (shakePower < 0.25) shakePower = 0;
        }

        if (isGameOver || paused) return;

        const mpOn = window.CGMP && CGMP.isActive();

        // Track paddle velocities for English/spin
        player1.prevY = player1.y;
        player2.prevY = player2.y;

        // Guest online: predict own right paddle locally and skip physics simulation (host is authoritative)
        if (mpOn && !CGMP.isHost()) {
            if (keys['w'] || keys['W'] || keys['ArrowUp']) {
                player2.y = Math.max(0, player2.y - player2.speed);
            }
            if (keys['s'] || keys['S'] || keys['ArrowDown']) {
                player2.y = Math.min(VIRTUAL_H - player2.h, player2.y + player2.speed);
            }
            mpPong.frameTick++;
            if (mpPong.frameTick % 2 === 0) {
                CGMP.send('p2', { y: Math.round(player2.y) });
            }
            return;
        }

        if (player1.bigTimer > 0) {
            player1.bigTimer--;
            if (player1.bigTimer === 0) player1.h = BASE_PADDLE_H;
        }
        if (player2.bigTimer > 0) {
            player2.bigTimer--;
            if (player2.bigTimer === 0) player2.h = BASE_PADDLE_H;
        }

        // P1 movement (W/S, or ArrowUp/Down in 1P / Online Host mode)
        if (keys['w'] || keys['W'] || ((gameMode === 'ai' || mpOn) && keys['ArrowUp'])) {
            player1.y = Math.max(0, player1.y - player1.speed);
        }
        if (keys['s'] || keys['S'] || ((gameMode === 'ai' || mpOn) && keys['ArrowDown'])) {
            player1.y = Math.min(VIRTUAL_H - player1.h, player1.y + player1.speed);
        }

        // P2 / AI movement
        if (mpOn) {
            player2.y = Math.max(0, Math.min(VIRTUAL_H - player2.h, mpPong.remoteP2Y));
        } else if (gameMode === 'pvp') {
            if (keys['ArrowUp']) player2.y = Math.max(0, player2.y - player2.speed);
            if (keys['ArrowDown']) player2.y = Math.min(VIRTUAL_H - player2.h, player2.y + player2.speed);
        } else {
            const profile = AI_PROFILES[currentAiDifficulty];
            // Track closest incoming ball (or primary ball)
            const targetBall = balls.slice().sort((a, b) => b.x - a.x)[0];
            if (targetBall) {
                const center = player2.y + player2.h / 2;
                const aimY = targetBall.dx > 0 ? targetBall.y : VIRTUAL_H / 2;
                if (center < aimY - profile.margin) {
                    player2.y = Math.min(VIRTUAL_H - player2.h, player2.y + profile.speed);
                } else if (center > aimY + profile.margin) {
                    player2.y = Math.max(0, player2.y - profile.speed);
                }
            }
        }

        player1.vy = player1.y - player1.prevY;
        player2.vy = player2.y - player2.prevY;

        // Orbs lifecycle
        if (orbsEnabled && balls.length > 0) {
            if (powerOrbs.length < 2) {
                orbSpawnTimer--;
                if (orbSpawnTimer <= 0) {
                    spawnOrb();
                    orbSpawnTimer = 420;
                }
            }
            for (let i = powerOrbs.length - 1; i >= 0; i--) {
                powerOrbs[i].ttl--;
                if (powerOrbs[i].ttl <= 0) powerOrbs.splice(i, 1);
            }
        }

        const pal = getPalette();

        // Update all active balls
        for (let bIdx = balls.length - 1; bIdx >= 0; bIdx--) {
            const ball = balls[bIdx];
            ball.trail.push({ x: ball.x, y: ball.y });
            if (ball.trail.length > 9) ball.trail.shift();
            if (ball.turboTimer > 0) ball.turboTimer--;

            ball.x += ball.dx;
            ball.y += ball.dy;

            // Top/bottom walls
            if (ball.y - ball.radius <= 0) {
                ball.y = ball.radius;
                ball.dy = Math.abs(ball.dy) || 1.8;
                if (window.CG) window.CG.sfx('move');
                emitSparks(ball.x, ball.y, pal.ball, 5);
            } else if (ball.y + ball.radius >= VIRTUAL_H) {
                ball.y = VIRTUAL_H - ball.radius;
                ball.dy = -(Math.abs(ball.dy) || 1.8);
                if (window.CG) window.CG.sfx('move');
                emitSparks(ball.x, ball.y, pal.ball, 5);
            }

            // Orb collisions
            for (let o = powerOrbs.length - 1; o >= 0; o--) {
                const orb = powerOrbs[o];
                if (Math.hypot(ball.x - orb.x, ball.y - orb.y) < ball.radius + orb.r) {
                    applyOrb(orb, ball);
                    powerOrbs.splice(o, 1);
                }
            }

            // Paddle collision
            const isLeft = ball.x < VIRTUAL_W / 2;
            const paddle = isLeft ? player1 : player2;
            const paddleColor = isLeft ? pal.p1 : pal.p2;

            if (
                ball.x - ball.radius < paddle.x + PADDLE_W &&
                ball.x + ball.radius > paddle.x &&
                ball.y + ball.radius > paddle.y &&
                ball.y - ball.radius < paddle.y + paddle.h
            ) {
                const collidePoint = Math.max(-1, Math.min(1, (ball.y - (paddle.y + paddle.h / 2)) / (paddle.h / 2)));
                const angleRad = (Math.PI / 3.8) * collidePoint;
                const direction = isLeft ? 1 : -1;

                ball.speed = Math.min(14, ball.speed + 0.38);
                const spinVy = Math.max(-2.6, Math.min(2.6, paddle.vy * 0.25));
                ball.dx = direction * ball.speed * Math.cos(angleRad);
                ball.dy = ball.speed * Math.sin(angleRad) + spinVy;
                ball.x = isLeft ? paddle.x + PADDLE_W + ball.radius : paddle.x - ball.radius;
                ball.lastHitter = isLeft ? 1 : 2;

                rallyCount++;
                bestRally = Math.max(bestRally, rallyCount);
                syncHud();

                if (mpOn && mpPong.mode === 'coop' && rallyCount >= mpPong.coopTarget) {
                    isGameOver = true;
                    winnerText = 'Co-op Rally Cleared!';
                    CGMP.send('end', { outcome: 'coop-win', rally: rallyCount, target: mpPong.coopTarget });
                    CGMP.showResult({
                        outcome: 'coop-win',
                        title: `${rallyCount}-Hit Co-op Rally!`,
                        subtitle: `Team hit the ${mpPong.coopTarget}-hit goal!`,
                        stats: [{ label: 'Rally', value: rallyCount }, { label: 'Lives Left', value: mpPong.coopLives }]
                    });
                    return;
                }

                if (window.CG) window.CG.sfx('hit');
                emitSparks(ball.x, ball.y, paddleColor, 10);
            }

            // Scoring
            if (ball.x + ball.radius < 0) {
                if (mpOn && mpPong.mode === 'coop') {
                    mpPong.coopLives--;
                    rallyCount = 0;
                } else {
                    player2.score++;
                }
                if (theme.motion === 'on') shakePower = 9;
                emitSparks(8, ball.y, pal.p2, 16);
                if (window.CG) window.CG.sfx('score');
                balls.splice(bIdx, 1);
                checkWinner();
                if (!isGameOver && balls.length === 0) resetBall(1);
                else syncHud();
            } else if (ball.x - ball.radius > VIRTUAL_W) {
                if (mpOn && mpPong.mode === 'coop') {
                    mpPong.coopLives--;
                    rallyCount = 0;
                } else {
                    player1.score++;
                }
                if (!mpOn && gameMode === 'ai') {
                    aiMatchPoints += 10 + Math.min(20, rallyCount * 2);
                    syncHighScore(aiMatchPoints);
                }
                if (theme.motion === 'on') shakePower = 9;
                emitSparks(VIRTUAL_W - 8, ball.y, pal.p1, 16);
                if (window.CG) window.CG.sfx('score');
                balls.splice(bIdx, 1);
                checkWinner();
                if (!isGameOver && balls.length === 0) resetBall(-1);
                else syncHud();
            }
        }

        // Host online: stream 30Hz snapshot to guest
        if (mpOn && CGMP.isHost()) {
            mpPong.frameTick++;
            if (mpPong.frameTick % 2 === 0) {
                CGMP.send('snap', {
                    p1y: Math.round(player1.y),
                    p1h: player1.h,
                    p2h: player2.h,
                    s1: player1.score,
                    s2: player2.score,
                    rally: rallyCount,
                    lives: mpPong.coopLives,
                    balls: balls.map((b) => ({ x: Math.round(b.x), y: Math.round(b.y), t: b.turboTimer > 0 ? 1 : 0 })),
                    orbs: powerOrbs.map((o) => ({ x: Math.round(o.x), y: Math.round(o.y), type: o.type, color: o.color, symbol: o.symbol, r: o.r }))
                });
                mpPongRefreshHud();
            }
        }
    }

    // ----- RENDER -----
    function draw(now) {
        ctx.save();
        ctx.setTransform(dprScaleX, 0, 0, dprScaleY, 0, 0);

        if (shakePower > 0 && theme.motion === 'on') {
            ctx.translate((Math.random() - 0.5) * shakePower, (Math.random() - 0.5) * shakePower);
        }

        const pal = getPalette();

        ctx.fillStyle = pal.court;
        ctx.fillRect(-10, -10, VIRTUAL_W + 20, VIRTUAL_H + 20);

        // Center dashed line
        ctx.strokeStyle = pal.centerLine;
        ctx.lineWidth = 3;
        ctx.setLineDash([12, 12]);
        ctx.beginPath();
        ctx.moveTo(VIRTUAL_W / 2, 0);
        ctx.lineTo(VIRTUAL_W / 2, VIRTUAL_H);
        ctx.stroke();
        ctx.setLineDash([]);

        // Center circle
        ctx.beginPath();
        ctx.arc(VIRTUAL_W / 2, VIRTUAL_H / 2, 54, 0, Math.PI * 2);
        ctx.stroke();

        // Scores watermark
        ctx.font = '800 64px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = pal.scoreGhost;
        ctx.fillText(String(player1.score), VIRTUAL_W / 4, 84);
        ctx.fillText(String(player2.score), (3 * VIRTUAL_W) / 4, 84);

        // Power-up orbs
        powerOrbs.forEach((orb) => {
            const pulse = theme.motion === 'on' ? 1 + 0.1 * Math.sin(now * 0.008) : 1;
            ctx.save();
            ctx.translate(orb.x, orb.y);
            ctx.scale(pulse, pulse);
            if (!theme.isLight) {
                ctx.shadowColor = orb.color;
                ctx.shadowBlur = 14;
            }
            ctx.fillStyle = orb.color;
            ctx.beginPath();
            ctx.arc(0, 0, orb.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.strokeStyle = pal.paddleStroke;
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.font = '800 14px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(orb.symbol, 0, 5);
            ctx.restore();
        });

        // Paddles
        const drawPaddle = (p, color) => {
            ctx.save();
            if (!theme.isLight) {
                ctx.shadowColor = color;
                ctx.shadowBlur = 12;
            }
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.roundRect(p.x, p.y, PADDLE_W, p.h, 5);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.strokeStyle = pal.paddleStroke;
            ctx.lineWidth = 1.6;
            ctx.stroke();
            ctx.restore();
        };
        drawPaddle(player1, pal.p1);
        drawPaddle(player2, pal.p2);

        // Balls & Trails
        balls.forEach((ball) => {
            ball.trail.forEach((pt, i) => {
                ctx.globalAlpha = ((i + 1) / ball.trail.length) * 0.38;
                ctx.fillStyle = ball.turboTimer > 0 ? '#f59e0b' : pal.ball;
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, ball.radius * ((i + 1) / ball.trail.length), 0, Math.PI * 2);
                ctx.fill();
            });
            ctx.globalAlpha = 1;

            ctx.save();
            const bColor = ball.turboTimer > 0 ? '#f59e0b' : pal.ball;
            if (!theme.isLight) {
                ctx.shadowColor = bColor;
                ctx.shadowBlur = 12;
            }
            ctx.fillStyle = bColor;
            ctx.beginPath();
            ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });

        // Particles & Popups
        particles.forEach((pt) => {
            ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
            ctx.fillStyle = pt.color;
            ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
        });
        ctx.globalAlpha = 1;

        popups.forEach((pop) => {
            ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
            ctx.font = '800 14px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = pop.color;
            ctx.fillText(pop.text, pop.x, pop.y);
        });
        ctx.globalAlpha = 1;

        if (isGameOver) {
            ctx.fillStyle = pal.overlayScrim;
            ctx.fillRect(0, 0, VIRTUAL_W, VIRTUAL_H);
            ctx.fillStyle = pal.cardBg;
            ctx.strokeStyle = theme.line;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.roundRect(VIRTUAL_W / 2 - 200, VIRTUAL_H / 2 - 110, 400, 220, 12);
            ctx.fill();
            ctx.stroke();

            ctx.textAlign = 'center';
            ctx.fillStyle = theme.accent;
            ctx.font = '700 32px "Inknut Antiqua", Georgia, serif';
            ctx.fillText(winnerText, VIRTUAL_W / 2, VIRTUAL_H / 2 - 36);

            ctx.fillStyle = pal.textMain;
            ctx.font = '700 18px "JetBrains Mono", monospace';
            ctx.fillText(`Final ${player1.score} - ${player2.score} · Best Rally x${bestRally}`, VIRTUAL_W / 2, VIRTUAL_H / 2 + 12);

            ctx.fillStyle = pal.textMuted;
            ctx.font = '600 15px Inter, sans-serif';
            ctx.fillText('Press Space or Tap to Play Again', VIRTUAL_W / 2, VIRTUAL_H / 2 + 64);
        }

        ctx.restore();
    }

    // ----- INPUTS -----
    window.addEventListener('keydown', (e) => {
        if (document.querySelector('.cgmp-overlay.open')) return;
        const activeTag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
        if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
        if (e.key === 'Escape') {
            if (helpOpen) { setHelpOpen(false); e.preventDefault(); return; }
            const pop = document.getElementById('cg-theme-popover');
            if (pop && pop.classList.contains('open')) return;
            if (!isGameOver) { togglePause(); e.preventDefault(); }
            return;
        }
        if (e.key === 'p' || e.key === 'P') {
            if (!isGameOver && !helpOpen) { togglePause(); e.preventDefault(); }
            return;
        }
        keys[e.key] = true;
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault();
        if (isGameOver && (e.code === 'Space' || e.key === ' ')) {
            e.preventDefault();
            if (!(window.CGMP && CGMP.isActive())) resetGame();
        }
    });

    window.addEventListener('keyup', (e) => {
        keys[e.key] = false;
    });

    window.addEventListener('blur', () => {
        for (const k in keys) keys[k] = false;
    });

    canvas.addEventListener('click', () => {
        if (isGameOver && !helpOpen && !(window.CGMP && CGMP.isActive())) resetGame();
    });

    function handleTouchMove(e) {
        e.preventDefault();
        if (paused || helpOpen) return;
        if (isGameOver) {
            if (!(window.CGMP && CGMP.isActive())) resetGame();
            return;
        }
        const rect = canvas.getBoundingClientRect();
        for (let i = 0; i < e.touches.length; i++) {
            const touch = e.touches[i];
            const gx = ((touch.clientX - rect.left) / rect.width) * VIRTUAL_W;
            const gy = ((touch.clientY - rect.top) / rect.height) * VIRTUAL_H;
            if (window.CGMP && CGMP.isActive()) {
                if (CGMP.isHost()) player1.y = Math.max(0, Math.min(VIRTUAL_H - player1.h, gy - player1.h / 2));
                else player2.y = Math.max(0, Math.min(VIRTUAL_H - player2.h, gy - player2.h / 2));
            } else if (gx < VIRTUAL_W / 2) {
                player1.y = Math.max(0, Math.min(VIRTUAL_H - player1.h, gy - player1.h / 2));
            } else if (gameMode === 'pvp') {
                player2.y = Math.max(0, Math.min(VIRTUAL_H - player2.h, gy - player2.h / 2));
            }
        }
    }
    canvas.addEventListener('touchmove', handleTouchMove, { passive: false });
    canvas.addEventListener('touchstart', (e) => {
        if (isGameOver) {
            if (!(window.CGMP && CGMP.isActive())) resetGame();
        } else handleTouchMove(e);
    }, { passive: false });

    modeBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
            if (window.CGMP && CGMP.isActive()) return;
            if (window.CG) window.CG.sfx('click');
            modeBtns.forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            gameMode = btn.dataset.mode;
            aiDiffBox.style.display = gameMode === 'ai' ? 'inline-flex' : 'none';
            resetGame();
        });
    });

    aiDiffSelect.addEventListener('change', (e) => {
        if (window.CGMP && CGMP.isActive()) return;
        currentAiDifficulty = e.target.value;
        if (window.CG) window.CG.sfx('click');
        resetGame();
    });

    scoreLimitSelect.addEventListener('change', (e) => {
        if (window.CGMP && CGMP.isActive()) return;
        WINNING_SCORE = parseInt(e.target.value, 10) || 5;
        if (window.CG) window.CG.sfx('click');
        resetGame();
    });

    orbsToggleBtn.addEventListener('click', () => {
        if (window.CGMP && CGMP.isActive()) return;
        orbsEnabled = !orbsEnabled;
        orbsToggleBtn.classList.toggle('active', orbsEnabled);
        if (!orbsEnabled) powerOrbs = [];
        if (window.CG) {
            window.CG.sfx('click');
            window.CG.toast(orbsEnabled ? 'Power-Up Orbs: On' : 'Power-Up Orbs: Off');
        }
    });

    document.addEventListener('visibilitychange', () => {
        if (document.hidden && !isGameOver && !paused && !(window.CGMP && CGMP.isActive())) {
            setPaused(true);
        }
    });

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
    const FIXED_STEP = 1000 / 60;
    let lastTime = 0;
    let accumulator = 0;

    function loop(timestamp) {
        if (!lastTime) lastTime = timestamp;
        const dt = Math.min(80, Math.max(0, timestamp - lastTime));
        lastTime = timestamp;
        accumulator += dt;
        while (accumulator >= FIXED_STEP) {
            updateStep();
            accumulator -= FIXED_STEP;
        }
        draw(timestamp);
        requestAnimationFrame(loop);
    }

    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', () => setTimeout(resize, 100));
    resize();
    resetGame();
    requestAnimationFrame(loop);

    // ----- MULTIPLAYER ADAPTER (1v1 Online Pong + Co-op Rally) -----
    function mpPongRefreshHud() {
        if (!window.CGMP || !CGMP.isActive()) return;
        const players = CGMP.getPlayers();
        if (mpPong.mode === '1v1') {
            CGMP.setHud({
                localLabel: `${players.local.name} (${CGMP.isHost() ? 'Left' : 'Right'})`,
                localValue: CGMP.isHost() ? player1.score : player2.score,
                peerLabel: `${players.peer ? players.peer.name : 'Rival'} (${CGMP.isHost() ? 'Right' : 'Left'})`,
                peerValue: CGMP.isHost() ? player2.score : player1.score,
                status: `First to ${WINNING_SCORE} · Rally ${rallyCount}`
            });
        } else {
            CGMP.setHud({
                localLabel: 'Rally',
                localValue: `${rallyCount}/${mpPong.coopTarget}`,
                peerLabel: 'Team Lives',
                peerValue: '♥'.repeat(Math.max(0, mpPong.coopLives)),
                status: 'Keep the volley alive together!'
            });
        }
    }

    function mpPongShow1v1End(hostWon, s1, s2, topRally) {
        const players = CGMP.getPlayers();
        const localWon = CGMP.isHost() ? hostWon : !hostWon;
        CGMP.showResult({
            outcome: localWon ? 'win' : 'loss',
            title: localWon ? 'You Won Pong!' : `${players.peer ? players.peer.name : 'Opponent'} Won!`,
            subtitle: `Best rally: ${topRally} hits`,
            stats: [
                { label: players.local.name, value: CGMP.isHost() ? s1 : s2 },
                { label: players.peer ? players.peer.name : 'Opponent', value: CGMP.isHost() ? s2 : s1 }
            ]
        });
    }

    if (window.CGMP) {
        CGMP.register({
            id: 'pong',
            name: 'Neon Pong',
            href: 'games/pong.html',
            modes: [
                { id: '1v1', label: '1v1 Online Pong', desc: 'Real-time paddle duel with optional Power-Up Orbs' },
                { id: 'coop', label: '1v1 Co-op Rally', desc: 'Work together to reach a target volley streak with 3 shared lives' }
            ],
            options: [
                { id: 'limit', label: 'Score / Goal', choices: [
                    { value: '5', label: '5 pts / 15 rally' },
                    { value: '7', label: '7 pts / 25 rally' }
                ], default: '5' },
                { id: 'orbs', label: 'Power Orbs', choices: [
                    { value: '1', label: 'On' },
                    { value: '0', label: 'Off' }
                ], default: '1' }
            ],
            onStart(ctx) {
                mpPong.mode = ctx.mode;
                mpPong.frameTick = 0;
                mpPong.remoteP2Y = VIRTUAL_H / 2 - BASE_PADDLE_H / 2;
                mpPong.coopLives = 3;
                mpPong.coopTarget = ctx.options.limit === '7' ? 25 : 15;
                WINNING_SCORE = parseInt(ctx.options.limit || '5', 10) || 5;
                orbsEnabled = ctx.mode === '1v1' && ctx.options.orbs !== '0';
                orbsToggleBtn.classList.toggle('active', orbsEnabled);
                gameMode = 'pvp';
                resetGame();
                mpPongRefreshHud();
            },
            onMessage(type, payload) {
                if (type === 'p2' && CGMP.isHost() && payload && typeof payload.y === 'number') {
                    mpPong.remoteP2Y = payload.y;
                } else if (type === 'snap' && !CGMP.isHost() && payload) {
                    player1.y = payload.p1y;
                    player1.h = payload.p1h || BASE_PADDLE_H;
                    player2.h = payload.p2h || BASE_PADDLE_H;
                    player2.y = Math.max(0, Math.min(VIRTUAL_H - player2.h, player2.y));
                    player1.score = payload.s1 || 0;
                    player2.score = payload.s2 || 0;
                    rallyCount = payload.rally || 0;
                    mpPong.coopLives = payload.lives ?? mpPong.coopLives;
                    balls = (payload.balls || []).map((b) => ({
                        x: b.x, y: b.y, radius: 8, speed: 6, dx: 0, dy: 0,
                        turboTimer: b.t ? 10 : 0, trail: []
                    }));
                    powerOrbs = payload.orbs || [];
                    syncHud();
                    mpPongRefreshHud();
                } else if (type === 'end' && !CGMP.isHost() && payload) {
                    isGameOver = true;
                    if (mpPong.mode === 'coop') {
                        CGMP.showResult({
                            outcome: payload.outcome,
                            title: payload.outcome === 'coop-win' ? `${payload.rally}-Hit Co-op Rally!` : 'Out of Lives!',
                            subtitle: `Goal was ${payload.target} hits`,
                            stats: [{ label: 'Rally', value: payload.rally }]
                        });
                    } else {
                        mpPongShow1v1End(payload.hostWon, payload.s1, payload.s2, payload.bestRally || rallyCount);
                    }
                }
            },
            onExit() {
                const activeModeBtn = document.querySelector('.mode-btn.active');
                gameMode = (activeModeBtn && activeModeBtn.dataset.mode) || 'ai';
                aiDiffBox.style.display = gameMode === 'ai' ? 'inline-flex' : 'none';
                WINNING_SCORE = parseInt(scoreLimitSelect.value, 10) || 5;
                orbsEnabled = orbsToggleBtn.classList.contains('active');
                resetGame();
            }
        });
    }
})();
