(function () {
    'use strict';

    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');
    const wrapper = document.getElementById('gameWrapper');

    const scoreSpan = document.getElementById('scoreDisplay');
    const highSpan = document.getElementById('highDisplay');
    const pauseOverlay = document.getElementById('pauseOverlay');
    const helpOverlay = document.getElementById('helpOverlay');
    const pauseScoreEl = document.getElementById('pauseScore');
    const pauseBestEl = document.getElementById('pauseBest');
    const pauseRingsEl = document.getElementById('pauseRings');
    const pauseMedalEl = document.getElementById('pauseMedal');

    const LOGICAL_W = 400;
    const LOGICAL_H = 600;
    const GROUND_H = 44;
    let dprScale = 1;

    function resizeCanvas() {
        const rect = wrapper.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.max(1, Math.round(rect.width * dpr));
        const h = Math.max(1, Math.round(rect.height * dpr));
        if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
        }
        dprScale = w / LOGICAL_W;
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

    function lerpColor(hex1, hex2, t) {
        const parse = (h) => {
            const c = h.replace('#', '');
            return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)];
        };
        const a = parse(hex1);
        const b = parse(hex2);
        const r = Math.round(a[0] + (b[0] - a[0]) * t);
        const g = Math.round(a[1] + (b[1] - a[1]) * t);
        const bl = Math.round(a[2] + (b[2] - a[2]) * t);
        return `rgb(${r}, ${g}, ${bl})`;
    }

    function getPalette() {
        const dusk = Math.min(1, score / 45);
        if (theme.isLight) {
            const top = lerpColor('#7dd3fc', '#f59e0b', dusk * 0.65);
            const mid = lerpColor('#bae6fd', '#fda4af', dusk * 0.55);
            const bot = lerpColor(theme.bg1 || '#faf8f3', '#fde68a', dusk * 0.45);
            return {
                skyTop: top,
                skyMid: mid,
                skyBot: bot,
                cloud: 'rgba(255, 255, 255, 0.72)',
                cityFar: 'rgba(51, 65, 85, 0.16)',
                cityNear: 'rgba(30, 41, 59, 0.24)',
                pipeMain: '#16a34a',
                pipeLight: '#4ade80',
                pipeCap: '#15803d',
                pipeStroke: '#14532d',
                groundTop: '#84a955',
                groundBody: '#c2a878',
                groundStroke: '#3a3426',
                birdBody: '#facc15',
                birdWing: '#fef08a',
                birdStroke: '#17181a',
                ring: '#d97706',
                ringGlow: '#f59e0b',
                overlayScrim: 'rgba(245, 241, 230, 0.78)',
                cardBg: theme.bg1,
                textMain: theme.ink,
                textMuted: theme.inkMuted,
                scoreShadow: 'rgba(255, 255, 255, 0.75)',
                danger: '#b91c1c',
                starOpacity: 0
            };
        }
        const top = lerpColor('#0f294a', '#1e1b4b', dusk);
        const mid = lerpColor('#1d4ed8', '#7c2d12', dusk * 0.85);
        const bot = lerpColor('#38bdf8', '#f97316', dusk * 0.7);
        return {
            skyTop: top,
            skyMid: mid,
            skyBot: bot,
            cloud: 'rgba(255, 255, 255, 0.18)',
            cityFar: 'rgba(8, 13, 24, 0.35)',
            cityNear: 'rgba(8, 13, 24, 0.58)',
            pipeMain: '#22c55e',
            pipeLight: '#86efac',
            pipeCap: '#15803d',
            pipeStroke: '#052e16',
            groundTop: '#65a30d',
            groundBody: '#3f3f46',
            groundStroke: '#09090b',
            birdBody: '#facc15',
            birdWing: '#fef08a',
            birdStroke: '#0f172a',
            ring: '#facc15',
            ringGlow: '#fbbf24',
            overlayScrim: 'rgba(5, 8, 16, 0.65)',
            cardBg: theme.bg1,
            textMain: theme.ink || '#eef3f8',
            textMuted: theme.inkMuted || '#a2afc0',
            scoreShadow: 'rgba(0, 0, 0, 0.55)',
            danger: '#ef4444',
            starOpacity: dusk * 0.75
        };
    }

    // ----- DIFFICULTY -----
    let difficulty = 'normal';
    const diffBtns = document.querySelectorAll('.diff-btn');
    diffBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
            if (window.CGMP && CGMP.isActive()) return;
            if (window.CG) window.CG.sfx('click');
            diffBtns.forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            difficulty = btn.dataset.diff;
            if (gameState === STATE_START || gameState === STATE_GAMEOVER) {
                resetGame(true);
            }
        });
    });

    function getDifficultyParams() {
        switch (difficulty) {
            case 'hard':
                return { gravity: 0.31, jump: -5.2, speed: 2.6, spawnRate: 92, gap: 124, ringBonus: 2 };
            case 'crazy':
                return { gravity: 0.37, jump: -4.9, speed: 3.15, spawnRate: 76, gap: 116, ringBonus: 3 };
            default:
                return { gravity: 0.25, jump: -5.4, speed: 2.1, spawnRate: 108, gap: 132, ringBonus: 2 };
        }
    }

    // ----- STATES -----
    const STATE_START = 0;
    const STATE_PLAYING = 1;
    const STATE_GAMEOVER = 2;

    let gameState = STATE_START;
    let paused = false;
    let helpOpen = false;
    let score = 0;
    let highScore = parseInt(safeGetStorage('flappy_highscore'), 10) || 0;
    let ringsCollected = 0;
    let frameCount = 0;
    let groundOffset = 0;
    let shakePower = 0;

    let pipes = [];
    let particles = [];
    let popups = [];
    let clouds = [];
    let bgStars = [];

    // ----- MULTIPLAYER STATE (declared before boot calls) -----
    const GHOST_COLORS = ['#22c55e', '#38bdf8', '#f59e0b', '#e879f9'];
    const mpFlappy = {
        mode: '1v1',
        rng: null,
        localAlive: true,
        peers: {},      // peerId -> { id, name, index, y, rot, score, alive }
        coopTarget: 20,
        ended: false
    };

    for (let i = 0; i < 6; i++) {
        clouds.push({
            x: Math.random() * LOGICAL_W,
            y: 50 + Math.random() * (LOGICAL_H * 0.45),
            w: 60 + Math.random() * 90,
            speed: 0.15 + Math.random() * 0.25
        });
    }
    for (let i = 0; i < 36; i++) {
        bgStars.push({
            x: Math.random() * LOGICAL_W,
            y: Math.random() * (LOGICAL_H * 0.65),
            r: Math.random() < 0.3 ? 1.8 : 1.1,
            phase: Math.random() * Math.PI * 2
        });
    }

    function getMedal(val) {
        if (val >= 80) return { name: 'Platinum', color: '#38bdf8' };
        if (val >= 50) return { name: 'Gold', color: '#facc15' };
        if (val >= 25) return { name: 'Silver', color: '#cbd5e1' };
        if (val >= 10) return { name: 'Bronze', color: '#d97706' };
        return { name: 'None', color: theme.inkMuted };
    }

    function updateHud() {
        scoreSpan.textContent = score;
        highSpan.textContent = highScore;
        pauseScoreEl.textContent = score;
        pauseBestEl.textContent = highScore;
        pauseRingsEl.textContent = ringsCollected;
        pauseMedalEl.textContent = getMedal(score).name;
    }

    function addScore(pts) {
        score += pts;
        if (score > highScore && !(window.CGMP && CGMP.isActive())) {
            highScore = score;
            safeSetStorage('flappy_highscore', String(highScore));
        }
        updateHud();
        if (window.CGMP && CGMP.isActive()) mpFlappyRefreshHud();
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
        if (window.CGMP && CGMP.isActive()) return;
        if (gameState !== STATE_PLAYING) return;
        paused = Boolean(next);
        syncPauseUI();
        if (window.CG) window.CG.sfx(paused ? 'open' : 'close');
    }

    function togglePause() {
        if (helpOpen) { setHelpOpen(false); return; }
        if (window.CGMP && CGMP.isActive()) return;
        if (gameState === STATE_PLAYING) setPaused(!paused);
    }

    function setHelpOpen(next) {
        helpOpen = Boolean(next);
        helpOverlay.classList.toggle('active', helpOpen);
        if (helpBtnEl) helpBtnEl.classList.toggle('active', helpOpen);
        if (!(window.CGMP && CGMP.isActive()) && helpOpen && gameState === STATE_PLAYING && !paused) {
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
        resetGame(false);
    });
    document.getElementById('closeHelpBtn').addEventListener('click', () => setHelpOpen(false));
    helpOverlay.addEventListener('click', (e) => {
        if (e.target === helpOverlay) setHelpOpen(false);
    });

    // ----- FX HELPERS -----
    function emitParticles(x, y, color, count, speedScale = 1) {
        if (theme.motion !== 'on') return;
        for (let i = 0; i < count; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = (0.8 + Math.random() * 2.8) * speedScale;
            particles.push({
                x, y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                life: 20 + Math.random() * 14,
                maxLife: 34,
                size: 2.5 + Math.random() * 2.5,
                color
            });
        }
    }

    function addPopup(x, y, text, color) {
        popups.push({ x, y, text, color, life: 42, maxLife: 42 });
    }

    // ----- BIRD -----
    const bird = {
        x: 92,
        y: 260,
        radius: 14,
        velocity: 0,
        rotation: 0,
        wingPhase: 0,
        reset() {
            this.y = 260;
            this.velocity = 0;
            this.rotation = 0;
            this.wingPhase = 0;
        },
        flap() {
            this.velocity = getDifficultyParams().jump;
            this.wingPhase = Math.PI;
            const pal = getPalette();
            emitParticles(this.x - 10, this.y + 4, pal.birdWing, 6, 0.85);
            if (window.CG) window.CG.sfx('move');
        },
        update() {
            const { gravity } = getDifficultyParams();
            this.velocity += gravity;
            this.y += this.velocity;
            this.wingPhase = Math.max(0, this.wingPhase - 0.18);
            this.rotation = Math.min(Math.PI / 4, Math.max(-Math.PI / 4, this.velocity / 9.5));

            if (this.y + this.radius >= LOGICAL_H - GROUND_H) {
                this.y = LOGICAL_H - GROUND_H - this.radius;
                gameOver();
            }
            if (this.y - this.radius <= 0) {
                this.y = this.radius;
                this.velocity = 0;
            }
        },
        draw(pal) {
            ctx.save();
            ctx.translate(this.x, this.y);
            ctx.rotate(this.rotation);

            // Body
            ctx.beginPath();
            ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
            ctx.fillStyle = pal.birdBody;
            ctx.fill();
            ctx.strokeStyle = pal.birdStroke;
            ctx.lineWidth = 2;
            ctx.stroke();

            // Wing
            const wingY = 2 + Math.sin(this.wingPhase) * 5;
            ctx.beginPath();
            ctx.ellipse(-4, wingY, 7, 4.5, -0.2, 0, Math.PI * 2);
            ctx.fillStyle = pal.birdWing;
            ctx.fill();
            ctx.strokeStyle = pal.birdStroke;
            ctx.lineWidth = 1.5;
            ctx.stroke();

            // Eye
            ctx.beginPath();
            ctx.arc(5, -4, 4.5, 0, Math.PI * 2);
            ctx.fillStyle = '#ffffff';
            ctx.fill();
            ctx.strokeStyle = pal.birdStroke;
            ctx.lineWidth = 1.2;
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(6.5, -4, 2.1, 0, Math.PI * 2);
            ctx.fillStyle = '#0f172a';
            ctx.fill();

            // Beak
            ctx.beginPath();
            ctx.moveTo(11, -1);
            ctx.lineTo(20, 3);
            ctx.lineTo(11, 7);
            ctx.closePath();
            ctx.fillStyle = '#f97316';
            ctx.fill();
            ctx.strokeStyle = pal.birdStroke;
            ctx.lineWidth = 1.4;
            ctx.stroke();

            ctx.restore();
        }
    };

    // ----- PIPES & GOLDEN RINGS -----
    function createPipe() {
        const { gap } = getDifficultyParams();
        const rand = (window.CGMP && CGMP.isActive() && mpFlappy.rng) ? mpFlappy.rng : Math.random;
        const minTop = 58;
        const maxTop = LOGICAL_H - GROUND_H - gap - 58;
        const topHeight = Math.floor(rand() * (maxTop - minTop + 1)) + minTop;
        const hasRing = rand() < 0.45;
        const ringOffset = (rand() - 0.5) * (gap * 0.34);
        pipes.push({
            x: LOGICAL_W + 10,
            top: topHeight,
            bottom: LOGICAL_H - GROUND_H - (topHeight + gap),
            gapY: topHeight + gap / 2 + ringOffset,
            hasRing,
            ringCollected: false,
            passed: false,
            grazed: false
        });
    }

    function updatePipes() {
        const { speed, spawnRate, ringBonus } = getDifficultyParams();
        if (frameCount % spawnRate === 0) createPipe();

        const pal = getPalette();
        for (let i = pipes.length - 1; i >= 0; i--) {
            const p = pipes[i];
            p.x -= speed;

            const birdLeft = bird.x - bird.radius + 2;
            const birdRight = bird.x + bird.radius - 2;
            const birdTop = bird.y - bird.radius + 2;
            const birdBottom = bird.y + bird.radius - 2;
            const inPipeX = birdRight > p.x && birdLeft < p.x + 52;
            const bottomY = LOGICAL_H - GROUND_H - p.bottom;

            if (inPipeX && (birdTop < p.top || birdBottom > bottomY)) {
                gameOver();
                return;
            }

            // Golden Ring pickup
            if (p.hasRing && !p.ringCollected) {
                const ringX = p.x + 26;
                const dist = Math.hypot(bird.x - ringX, bird.y - p.gapY);
                if (dist < bird.radius + 15) {
                    p.ringCollected = true;
                    ringsCollected++;
                    addScore(ringBonus);
                    emitParticles(ringX, p.gapY, pal.ring, 14, 1.2);
                    addPopup(ringX, p.gapY - 12, `+${ringBonus} RING!`, pal.ring);
                    if (window.CG) window.CG.sfx('powerup');
                }
            }

            // Near-miss graze check while inside pipe X
            if (inPipeX && !p.grazed) {
                const topDist = birdTop - p.top;
                const botDist = bottomY - birdBottom;
                if ((topDist >= 0 && topDist < 8) || (botDist >= 0 && botDist < 8)) {
                    p.grazed = true;
                    addScore(1);
                    addPopup(bird.x, bird.y - 22, '+1 GRAZE!', theme.accent);
                    if (window.CG) window.CG.sfx('pop');
                }
            }

            if (!p.passed && p.x + 52 < bird.x) {
                p.passed = true;
                addScore(1);
                emitParticles(bird.x, bird.y, pal.pipeLight, 7, 0.8);
                if (window.CG) window.CG.sfx('score');
            }

            if (p.x + 64 < 0) {
                pipes.splice(i, 1);
            }
        }
    }

    function drawPipes(pal, now) {
        pipes.forEach((p) => {
            const grad = ctx.createLinearGradient(p.x, 0, p.x + 52, 0);
            grad.addColorStop(0, pal.pipeMain);
            grad.addColorStop(0.45, pal.pipeLight);
            grad.addColorStop(1, pal.pipeMain);

            const bottomY = LOGICAL_H - GROUND_H - p.bottom;

            // Top pipe
            ctx.fillStyle = grad;
            ctx.fillRect(p.x, 0, 52, p.top);
            ctx.strokeStyle = pal.pipeStroke;
            ctx.lineWidth = 2;
            ctx.strokeRect(p.x, -1, 52, p.top + 1);

            ctx.fillStyle = pal.pipeCap;
            ctx.fillRect(p.x - 5, p.top - 18, 62, 18);
            ctx.strokeRect(p.x - 5, p.top - 18, 62, 18);

            // Bottom pipe
            ctx.fillStyle = grad;
            ctx.fillRect(p.x, bottomY, 52, p.bottom);
            ctx.strokeRect(p.x, bottomY, 52, p.bottom + 1);

            ctx.fillStyle = pal.pipeCap;
            ctx.fillRect(p.x - 5, bottomY, 62, 18);
            ctx.strokeRect(p.x - 5, bottomY, 62, 18);

            // Golden Ring
            if (p.hasRing && !p.ringCollected) {
                const rx = p.x + 26;
                const ry = p.gapY;
                const pulse = theme.motion === 'on' ? 1 + 0.08 * Math.sin(now * 0.008) : 1;
                ctx.save();
                ctx.translate(rx, ry);
                ctx.scale(0.65 * pulse, 1 * pulse);
                if (!theme.isLight) {
                    ctx.shadowColor = pal.ringGlow;
                    ctx.shadowBlur = 12;
                }
                ctx.strokeStyle = pal.ring;
                ctx.lineWidth = 4.5;
                ctx.beginPath();
                ctx.arc(0, 0, 14, 0, Math.PI * 2);
                ctx.stroke();
                ctx.shadowBlur = 0;
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.arc(0, 0, 14, -0.6, 0.8);
                ctx.stroke();
                ctx.restore();
            }
        });
    }

    function drawBackground(pal, now) {
        const sky = ctx.createLinearGradient(0, 0, 0, LOGICAL_H - GROUND_H);
        sky.addColorStop(0, pal.skyTop);
        sky.addColorStop(0.55, pal.skyMid);
        sky.addColorStop(1, pal.skyBot);
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

        // Dusk stars (dark themes)
        if (pal.starOpacity > 0.05) {
            bgStars.forEach((s) => {
                const tw = theme.motion === 'on' ? 0.65 + 0.35 * Math.sin(now * 0.003 + s.phase) : 0.85;
                ctx.globalAlpha = pal.starOpacity * tw;
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
                ctx.fill();
            });
            ctx.globalAlpha = 1;
        }

        // Parallax clouds
        clouds.forEach((c) => {
            if (gameState === STATE_PLAYING && !paused && theme.motion === 'on') {
                c.x -= c.speed;
                if (c.x < -c.w) c.x = LOGICAL_W + c.w;
            }
            ctx.fillStyle = pal.cloud;
            ctx.beginPath();
            ctx.ellipse(c.x, c.y, c.w * 0.45, 16, 0, 0, Math.PI * 2);
            ctx.ellipse(c.x - c.w * 0.25, c.y - 7, c.w * 0.26, 12, 0, 0, Math.PI * 2);
            ctx.ellipse(c.x + c.w * 0.25, c.y - 4, c.w * 0.22, 11, 0, 0, Math.PI * 2);
            ctx.fill();
        });

        // Cityline silhouette parallax
        const cityBase = LOGICAL_H - GROUND_H;
        const shift = (groundOffset * 0.25) % 80;
        ctx.fillStyle = pal.cityFar;
        for (let x = -80; x < LOGICAL_W + 80; x += 40) {
            const h = 36 + ((Math.abs(Math.round((x + shift) / 40)) * 29) % 48);
            ctx.fillRect(x - shift, cityBase - h, 34, h);
        }
        const shiftNear = (groundOffset * 0.45) % 90;
        ctx.fillStyle = pal.cityNear;
        for (let x = -90; x < LOGICAL_W + 90; x += 45) {
            const h = 24 + ((Math.abs(Math.round((x + shiftNear) / 45)) * 19) % 34);
            ctx.fillRect(x - shiftNear, cityBase - h, 38, h);
        }
    }

    function drawGround(pal) {
        const y0 = LOGICAL_H - GROUND_H;
        ctx.fillStyle = pal.groundBody;
        ctx.fillRect(0, y0, LOGICAL_W, GROUND_H);

        ctx.fillStyle = pal.groundTop;
        ctx.fillRect(0, y0, LOGICAL_W, 12);

        // Scrolling chevrons
        const step = 24;
        const offset = groundOffset % step;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
        for (let x = -step; x < LOGICAL_W + step; x += step) {
            ctx.beginPath();
            ctx.moveTo(x - offset, y0);
            ctx.lineTo(x + 12 - offset, y0);
            ctx.lineTo(x + 6 - offset, y0 + 12);
            ctx.lineTo(x - 6 - offset, y0 + 12);
            ctx.closePath();
            ctx.fill();
        }

        ctx.strokeStyle = pal.groundStroke;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, y0);
        ctx.lineTo(LOGICAL_W, y0);
        ctx.stroke();
    }

    function drawUI(pal) {
        ctx.textAlign = 'center';
        if (gameState === STATE_PLAYING) {
            ctx.font = '800 44px "JetBrains Mono", monospace';
            ctx.fillStyle = pal.scoreShadow;
            ctx.fillText(String(score), LOGICAL_W / 2 + 2, 74);
            ctx.fillStyle = theme.isLight ? theme.ink : '#ffffff';
            ctx.fillText(String(score), LOGICAL_W / 2, 72);
        } else if (gameState === STATE_START) {
            ctx.fillStyle = pal.overlayScrim;
            ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

            ctx.fillStyle = pal.textMain;
            ctx.font = '700 34px "Inknut Antiqua", Georgia, serif';
            ctx.fillText('FLAPPY BIRD', LOGICAL_W / 2, 220);

            ctx.font = '600 16px Inter, sans-serif';
            ctx.fillStyle = pal.textMuted;
            ctx.fillText('Tap or Press Space to Flap', LOGICAL_W / 2, 272);

            ctx.font = '600 13px "JetBrains Mono", monospace';
            ctx.fillStyle = theme.accent;
            ctx.fillText('Fly through Golden Rings for Bonus!', LOGICAL_W / 2, 304);
        } else if (gameState === STATE_GAMEOVER) {
            ctx.fillStyle = pal.overlayScrim;
            ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

            ctx.fillStyle = pal.cardBg;
            ctx.strokeStyle = theme.line;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(42, 150, 316, 260, 12);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = pal.danger;
            ctx.font = '700 28px "Inknut Antiqua", Georgia, serif';
            ctx.fillText('GAME OVER', LOGICAL_W / 2, 200);

            const medal = getMedal(score);
            ctx.beginPath();
            ctx.arc(106, 264, 24, 0, Math.PI * 2);
            ctx.fillStyle = medal.color;
            ctx.fill();
            ctx.strokeStyle = theme.line;
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = '#0f172a';
            ctx.font = '800 11px "JetBrains Mono", monospace';
            ctx.fillText(medal.name === 'None' ? '—' : medal.name.toUpperCase(), 106, 268);

            ctx.textAlign = 'left';
            ctx.fillStyle = pal.textMuted;
            ctx.font = '600 12px "JetBrains Mono", monospace';
            ctx.fillText('SCORE', 152, 244);
            ctx.fillText('BEST', 248, 244);
            ctx.fillStyle = pal.textMain;
            ctx.font = '800 24px "JetBrains Mono", monospace';
            ctx.fillText(String(score), 152, 272);
            ctx.fillText(String(highScore), 248, 272);

            ctx.textAlign = 'center';
            ctx.fillStyle = pal.textMuted;
            ctx.font = '600 13px Inter, sans-serif';
            ctx.fillText(`Rings Collected: ${ringsCollected}`, LOGICAL_W / 2, 318);

            ctx.fillStyle = theme.accent;
            ctx.font = '700 14px Inter, sans-serif';
            const inMp = window.CGMP && CGMP.isActive();
            ctx.fillText(inMp ? 'Crashed — watching rivals…' : 'Tap or Press Space to Restart', LOGICAL_W / 2, 372);
        }
    }

    // ----- ACTIONS -----
    function triggerAction() {
        if (helpOpen || paused) return;
        if (window.CGMP && CGMP.isActive()) {
            if (gameState === STATE_PLAYING) bird.flap();
            return;
        }
        if (gameState === STATE_START) {
            gameState = STATE_PLAYING;
            bird.flap();
        } else if (gameState === STATE_PLAYING) {
            bird.flap();
        } else if (gameState === STATE_GAMEOVER) {
            resetGame(false);
        }
    }

    function gameOver() {
        if (gameState !== STATE_PLAYING) return;
        gameState = STATE_GAMEOVER;
        paused = false;
        syncPauseUI();
        if (theme.motion === 'on') {
            shakePower = 10;
            emitParticles(bird.x, bird.y, '#ef4444', 18, 1.4);
        }
        if (window.CG) {
            window.CG.sfx('hit');
            setTimeout(() => window.CG.sfx('fail'), 90);
        }
        if (score > highScore && !(window.CGMP && CGMP.isActive())) {
            highScore = score;
            safeSetStorage('flappy_highscore', String(highScore));
        }
        updateHud();
        if (window.CGMP && CGMP.isActive()) {
            mpFlappy.localAlive = false;
            CGMP.send('dead', { score });
            mpFlappyRefreshHud();
            mpFlappyCheckEnd();
        }
    }

    function resetGame(keepStartState) {
        paused = false;
        bird.reset();
        pipes = [];
        particles = [];
        popups = [];
        score = 0;
        ringsCollected = 0;
        frameCount = 0;
        shakePower = 0;
        gameState = keepStartState ? STATE_START : STATE_PLAYING;
        if (!keepStartState) bird.flap();
        syncPauseUI();
    }

    // ----- EVENTS -----
    window.addEventListener('keydown', (e) => {
        if (document.querySelector('.cgmp-overlay.open')) return;
        const activeTag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
        if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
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
        if (e.code === 'Space' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
            e.preventDefault();
            triggerAction();
        }
    });

    canvas.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        triggerAction();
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

    // ----- FIXED TIMESTEP LOOP -----
    const FIXED_STEP = 1000 / 60;
    let lastTime = 0;
    let accumulator = 0;

    function updateStep() {
        const { speed } = getDifficultyParams();
        if (gameState === STATE_PLAYING && !paused) {
            frameCount++;
            groundOffset += speed;
            bird.update();
            updatePipes();
            if (window.CGMP && CGMP.isActive()) {
                if (frameCount % 4 === 0) {
                    CGMP.send('ghost', { y: Math.round(bird.y), rot: Number(bird.rotation.toFixed(2)), score, alive: true });
                    mpFlappyRefreshHud();
                }
                const teamTotal = mpFlappyTeamTotal();
                if (mpFlappy.mode === 'coop' && teamTotal >= mpFlappy.coopTarget && !mpFlappy.ended) {
                    mpFlappy.ended = true;
                    gameState = STATE_GAMEOVER;
                    CGMP.send('coop_win', { total: teamTotal });
                    mpFlappyShowCoopWin(teamTotal);
                }
            }
        } else if (gameState === STATE_START && theme.motion === 'on') {
            groundOffset += 0.6;
        }

        particles = particles.filter((pt) => {
            pt.x += pt.vx;
            pt.y += pt.vy;
            pt.vy += 0.08;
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
    }

    function drawFrame(now) {
        ctx.save();
        ctx.setTransform(dprScale, 0, 0, dprScale, 0, 0);

        if (shakePower > 0 && theme.motion === 'on') {
            ctx.translate((Math.random() - 0.5) * shakePower, (Math.random() - 0.5) * shakePower);
        }

        const pal = getPalette();
        drawBackground(pal, now);
        drawPipes(pal, now);
        drawGround(pal);
        if (window.CGMP && CGMP.isActive()) {
            const peerList = Object.values(mpFlappy.peers);
            for (let i = 0; i < peerList.length; i++) {
                const gp = peerList[i];
                if (!gp.alive) continue;
                const col = GHOST_COLORS[gp.index % GHOST_COLORS.length];
                const gx = bird.x - (gp.index % 3) * 6;
                ctx.save();
                ctx.globalAlpha = 0.48;
                ctx.translate(gx, gp.y);
                ctx.rotate(gp.rot || 0);
                ctx.beginPath();
                ctx.arc(0, 0, bird.radius, 0, Math.PI * 2);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 2;
                ctx.stroke();
                ctx.restore();
                ctx.save();
                ctx.font = '700 10px "JetBrains Mono", monospace';
                ctx.textAlign = 'center';
                ctx.fillStyle = col;
                ctx.fillText((gp.name || 'Peer').slice(0, 10), gx, gp.y - 20);
                ctx.restore();
            }
        }
        bird.draw(pal);

        particles.forEach((pt) => {
            ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
            ctx.fillStyle = pt.color;
            ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
        });
        ctx.globalAlpha = 1;

        popups.forEach((pop) => {
            ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
            ctx.font = '800 13px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = pop.color;
            ctx.fillText(pop.text, pop.x, pop.y);
        });
        ctx.globalAlpha = 1;

        drawUI(pal);
        ctx.restore();
    }

    function loop(timestamp) {
        if (!lastTime) lastTime = timestamp;
        const dt = Math.min(80, Math.max(0, timestamp - lastTime));
        lastTime = timestamp;
        accumulator += dt;
        while (accumulator >= FIXED_STEP) {
            updateStep();
            accumulator -= FIXED_STEP;
        }
        drawFrame(timestamp);
        requestAnimationFrame(loop);
    }

    window.addEventListener('resize', resizeCanvas);
    window.addEventListener('orientationchange', () => setTimeout(resizeCanvas, 100));
    resizeCanvas();
    resetGame(true);
    requestAnimationFrame(loop);

    // ----- MULTIPLAYER ADAPTER (2-4P Ghost Royale + Co-op Combined Flight) -----
    function mpFlappyTeamTotal() {
        let total = score;
        const list = Object.values(mpFlappy.peers);
        for (let i = 0; i < list.length; i++) total += list[i].score || 0;
        return total;
    }

    function mpFlappyAllRows() {
        const players = CGMP.getPlayers();
        const myId = CGMP.getLocalId();
        const rows = [];
        for (let i = 0; i < players.all.length; i++) {
            const p = players.all[i];
            if (p.id === myId) {
                rows.push({ id: p.id, name: p.name, index: p.index, score, alive: mpFlappy.localAlive });
            } else {
                const gp = mpFlappy.peers[p.id];
                rows.push({
                    id: p.id,
                    name: p.name,
                    index: p.index,
                    score: gp ? gp.score : 0,
                    alive: gp ? gp.alive : false
                });
            }
        }
        return rows;
    }

    function mpFlappyShowCoopWin(total) {
        const rows = mpFlappyAllRows();
        CGMP.showResult({
            outcome: 'coop-win',
            title: 'Co-op Goal Cleared!',
            subtitle: `Team flew past ${mpFlappy.coopTarget} combined points!`,
            stats: [{ label: 'Team Score', value: `${total}/${mpFlappy.coopTarget}` }, ...rows.map((r) => ({ label: r.name, value: r.score }))]
        });
    }

    function mpFlappyRefreshHud() {
        if (!window.CGMP || !CGMP.isActive()) return;
        const rows = mpFlappyAllRows();
        const anyPeerAlive = rows.some((r) => r.id !== CGMP.getLocalId() && r.alive);
        if (rows.length > 2) {
            const stRows = rows.map((r) => ({
                id: r.id,
                name: r.name,
                value: `${r.score}${r.alive ? '' : ' ✕'}`,
                active: r.id === CGMP.getLocalId() && r.alive,
                dead: !r.alive,
                color: GHOST_COLORS[r.index % GHOST_COLORS.length]
            }));
            const status = mpFlappy.mode === 'coop'
                ? `Team ${mpFlappyTeamTotal()}/${mpFlappy.coopTarget}`
                : (!mpFlappy.localAlive && anyPeerAlive ? 'Watching survivors…' : 'Ghost Royale');
            CGMP.setStandings(stRows, status);
            return;
        }
        const players = CGMP.getPlayers();
        const peerObj = Object.values(mpFlappy.peers)[0] || { score: 0, alive: false };
        if (mpFlappy.mode === '1v1') {
            CGMP.setHud({
                localLabel: players.local.name,
                localValue: `${score}${mpFlappy.localAlive ? '' : ' ✕'}`,
                peerLabel: players.peer ? players.peer.name : 'Rival',
                peerValue: `${peerObj.score}${peerObj.alive ? '' : ' ✕'}`,
                status: !mpFlappy.localAlive && peerObj.alive ? 'Crashed — watching rival…' : 'Same-Seed Ghost Race'
            });
        } else {
            CGMP.setHud({
                localLabel: 'Team Score',
                localValue: `${score + peerObj.score}/${mpFlappy.coopTarget}`,
                peerLabel: players.peer ? players.peer.name : 'Partner',
                peerValue: `${peerObj.score}${peerObj.alive ? '' : ' ✕'}`,
                status: 'Combined Flight Goal'
            });
        }
    }

    function mpFlappyCheckEnd() {
        if (mpFlappy.ended || mpFlappy.localAlive) return;
        const peerList = Object.values(mpFlappy.peers);
        if (peerList.some((p) => p.alive)) return;
        mpFlappy.ended = true;
        const rows = mpFlappyAllRows();
        if (mpFlappy.mode === 'coop') {
            const total = mpFlappyTeamTotal();
            const won = total >= mpFlappy.coopTarget;
            CGMP.showResult({
                outcome: won ? 'coop-win' : 'coop-loss',
                title: won ? 'Co-op Goal Cleared!' : 'All Birds Down!',
                subtitle: `Team scored ${total} / ${mpFlappy.coopTarget}`,
                stats: rows.map((r) => ({ label: r.name, value: r.score }))
            });
        } else {
            const sorted = rows.slice().sort((a, b) => b.score - a.score);
            const topScore = sorted[0] ? sorted[0].score : score;
            const tied = sorted.filter((r) => r.score === topScore);
            const myId = CGMP.getLocalId();
            let outcome = 'loss';
            let title = `${sorted[0] ? sorted[0].name : 'Rival'} Won!`;
            if (tied.length > 1 && tied.some((r) => r.id === myId)) {
                outcome = 'draw';
                title = 'Tie Flight!';
            } else if (sorted[0] && sorted[0].id === myId) {
                outcome = 'win';
                title = rows.length > 2 ? 'You Won Ghost Royale!' : 'You Outflew Your Rival!';
            }
            CGMP.showResult({
                outcome,
                title,
                subtitle: 'Same-seed pipes & rings',
                stats: sorted.map((r) => ({ label: r.name, value: r.score }))
            });
        }
    }

    if (window.CGMP) {
        CGMP.register({
            id: 'flappybird',
            name: 'Flappy Bird',
            href: 'games/flappybird.html',
            maxPlayers: 4,
            modes: [
                { id: '1v1', label: '2–4P Ghost Royale', desc: 'Identical seeded pipes & rings — outscore up to 3 rival ghosts' },
                { id: 'coop', label: '2–4P Co-op Flight', desc: 'Fly together to hit a combined team score target before everyone crashes' }
            ],
            options: [
                { id: 'diff', label: 'Difficulty', choices: [
                    { value: 'normal', label: 'Normal' },
                    { value: 'hard', label: 'Hard' }
                ], default: 'normal' }
            ],
            onStart(ctx) {
                difficulty = ctx.options.diff === 'hard' ? 'hard' : 'normal';
                diffBtns.forEach((b) => b.classList.toggle('active', b.dataset.diff === difficulty));
                mpFlappy.mode = ctx.mode;
                mpFlappy.rng = CGMP.createRng(ctx.seed);
                mpFlappy.localAlive = true;
                mpFlappy.peers = {};
                ctx.players.forEach((pl) => {
                    if (pl.id !== ctx.localId) {
                        mpFlappy.peers[pl.id] = {
                            id: pl.id,
                            name: pl.name,
                            index: pl.index,
                            y: LOGICAL_H * 0.42,
                            rot: 0,
                            score: 0,
                            alive: true
                        };
                    }
                });
                mpFlappy.coopTarget = (difficulty === 'hard' ? 8 : 10) * ctx.playerCount;
                mpFlappy.ended = false;
                resetGame(false);
                mpFlappyRefreshHud();
            },
            onMessage(type, payload, ctx, fromPeerId) {
                if (type === 'ghost' && payload && fromPeerId) {
                    const gp = mpFlappy.peers[fromPeerId];
                    if (gp) {
                        gp.y = payload.y;
                        gp.rot = payload.rot || 0;
                        gp.score = payload.score || 0;
                        gp.alive = payload.alive !== false;
                        mpFlappyRefreshHud();
                    }
                } else if (type === 'dead' && payload && fromPeerId) {
                    const gp = mpFlappy.peers[fromPeerId];
                    if (gp) {
                        gp.score = payload.score ?? gp.score;
                        gp.alive = false;
                        mpFlappyRefreshHud();
                        mpFlappyCheckEnd();
                    }
                } else if (type === 'coop_win' && !mpFlappy.ended) {
                    mpFlappy.ended = true;
                    gameState = STATE_GAMEOVER;
                    mpFlappyShowCoopWin(payload.total || mpFlappyTeamTotal());
                }
            },
            onPeerLeave(ctx, leftId) {
                if (leftId && mpFlappy.peers[leftId]) {
                    mpFlappy.peers[leftId].alive = false;
                    mpFlappyRefreshHud();
                    mpFlappyCheckEnd();
                }
            },
            onExit() {
                mpFlappy.peers = {};
                mpFlappy.rng = null;
                mpFlappy.ended = false;
                mpFlappy.localAlive = true;
                resetGame(true);
            }
        });
    }
})();
