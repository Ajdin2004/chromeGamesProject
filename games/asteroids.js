(function () {
    'use strict';

    const isTouchDevice = window.matchMedia('(pointer: coarse)').matches;
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');
    const wrapper = document.getElementById('gameWrapper');

    const scoreSpan = document.getElementById('scoreDisplay');
    const highSpan = document.getElementById('highDisplay');
    const waveSpan = document.getElementById('waveDisplay');
    const livesSpan = document.getElementById('livesDisplay');
    const powerupPill = document.getElementById('powerupPill');
    const powerupLabel = document.getElementById('powerupLabel');
    const powerupFill = document.getElementById('powerupFill');

    const pauseOverlay = document.getElementById('pauseOverlay');
    const helpOverlay = document.getElementById('helpOverlay');
    const pauseScoreEl = document.getElementById('pauseScore');
    const pauseBestEl = document.getElementById('pauseBest');
    const pauseWaveEl = document.getElementById('pauseWave');
    const pauseTimeEl = document.getElementById('pauseTime');
    const touchWarpBtn = document.getElementById('touchWarpBtn');
    const touchFireBtn = document.getElementById('touchFireBtn');

    function i18nT(key, fallback, params) {
        if (window.CGI18n && typeof window.CGI18n.t === 'function') {
            return window.CGI18n.t(key, fallback, params);
        }
        return fallback !== undefined ? fallback : key;
    }

    // Dynamic viewport-filling logical space (min side = 620 logical units)
    let LOGICAL_W = 800;
    let LOGICAL_H = 620;
    let dprScale = 1;

    function resize() {
        const rect = wrapper.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.max(1, Math.round(rect.width * dpr));
        const targetH = Math.max(1, Math.round(rect.height * dpr));
        if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
        }
        const minCss = Math.max(1, Math.min(rect.width, rect.height));
        const scaleFactor = 620 / minCss;
        LOGICAL_W = Math.max(360, Math.round(rect.width * scaleFactor));
        LOGICAL_H = Math.max(360, Math.round(rect.height * scaleFactor));
        dprScale = targetW / LOGICAL_W;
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
                bg: theme.bg0 || '#f2f0ea',
                star: 'rgba(23, 24, 26, 0.28)',
                ship: theme.accent || '#0f766e',
                shipStroke: '#17181a',
                thrust: '#ea580c',
                bullet: '#17181a',
                tripleBullet: '#6d28d9',
                ufo: '#b91c1c',
                enemyBullet: '#dc2626',
                asteroids: ['#0f766e', '#b91c1c', '#6d28d9', '#1d4ed8'],
                overlayScrim: 'rgba(245, 241, 230, 0.8)',
                cardBg: theme.bg1,
                textMain: theme.ink,
                textMuted: theme.inkMuted,
                danger: '#b91c1c'
            };
        }
        return {
            bg: theme.bg0 || '#070913',
            star: '#ffffff',
            ship: theme.accent || '#00f2fe',
            shipStroke: theme.accent || '#00f2fe',
            thrust: '#ff0080',
            bullet: '#00f2fe',
            tripleBullet: '#a855f7',
            ufo: '#ef4444',
            enemyBullet: '#ef4444',
            asteroids: ['#00f2fe', '#ff0080', '#a855f7', '#22c55e'],
            overlayScrim: 'rgba(5, 8, 16, 0.72)',
            cardBg: theme.bg1,
            textMain: theme.ink || '#eef3f8',
            textMuted: theme.inkMuted || '#a2afc0',
            danger: '#ef4444'
        };
    }

    // ----- GAME STATE -----
    const STATE_START = 0;
    const STATE_PLAYING = 1;
    const STATE_GAMEOVER = 2;
    let gameState = STATE_START;
    let paused = false;
    let helpOpen = false;

    let score = 0;
    let highScore = parseInt(safeGetStorage('asteroids_highscore'), 10) || 0;
    let lives = 3;
    let wave = 1;
    let survivalFrames = 0;
    let shotsFiredWave = 0;
    let shotsHitWave = 0;
    let lastThrustSfx = 0;

    const ship = {
        x: 400,
        y: 310,
        r: 13,
        angle: -Math.PI / 2,
        rotationSpeed: 0.085,
        vx: 0,
        vy: 0,
        thrust: 0.145,
        friction: 0.988,
        isThrusting: false,
        invulnerableTimer: 0,
        shieldTimer: 0,
        tripleShotTimer: 0,
        rapidFireTimer: 0
    };

    let bullets = [];
    let enemyBullets = [];
    let asteroids = [];
    let powerups = [];
    let particles = [];
    let enemyShip = null;
    let enemySpawnTimer = 300;
    let lastShotTime = 0;
    const keys = {};

    let shake = { x: 0, y: 0, power: 0 };
    let waveBanner = { textKey: '', textFallback: '', textParams: null, subKey: '', subFallback: '', subParams: null, timer: 0 };

    let stars = [];
    function generateStars() {
        stars = [];
        for (let i = 0; i < 80; i++) {
            stars.push({
                nx: Math.random(),
                ny: Math.random(),
                speed: 0.0003 + Math.random() * 0.001,
                size: Math.random() < 0.2 ? 2.2 : 1.2,
                alpha: 0.3 + Math.random() * 0.65
            });
        }
    }
    generateStars();

    const touchState = {
        joystick: { active: false, pointerId: null, baseX: 0, baseY: 0, dx: 0, dy: 0 },
        fire: { active: false, pointerId: null }
    };

    const POWERUP_TYPES = [
        { type: 'shield', color: '#0ea5e9', label: 'SHIELD', icon: '🛡️', duration: 360 },
        { type: 'triple', color: '#a855f7', label: 'TRIPLE', icon: '⚡', duration: 360 },
        { type: 'rapid',  color: '#eab308', label: 'RAPID',  icon: '🔥', duration: 360 },
        { type: 'life',   color: '#ef4444', label: 'LIFE',   icon: '❤️', duration: 0 }
    ];

    // ----- HUD & TOPBAR -----
    function formatTime(seconds) {
        const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
        const ss = String(Math.floor(seconds % 60)).padStart(2, '0');
        return `${mm}:${ss}`;
    }

    function updateHud() {
        scoreSpan.textContent = score;
        highSpan.textContent = highScore;
        waveSpan.textContent = wave;
        livesSpan.textContent = lives > 0 ? '❤️'.repeat(Math.min(5, lives)) : '💀';

        let activePu = null;
        if (ship.shieldTimer > 0) activePu = { label: i18nT('asteroids.pu.shield', '🛡️ SHIELD'), pct: ship.shieldTimer / 360 };
        else if (ship.tripleShotTimer > 0) activePu = { label: i18nT('asteroids.pu.triple', '⚡ TRIPLE'), pct: ship.tripleShotTimer / 360 };
        else if (ship.rapidFireTimer > 0) activePu = { label: i18nT('asteroids.pu.rapid', '🔥 RAPID'), pct: ship.rapidFireTimer / 360 };

        if (activePu && gameState === STATE_PLAYING) {
            powerupPill.classList.add('show');
            powerupLabel.textContent = activePu.label;
            powerupFill.style.width = `${Math.round(activePu.pct * 100)}%`;
        } else {
            powerupPill.classList.remove('show');
        }

        pauseScoreEl.textContent = score;
        pauseBestEl.textContent = highScore;
        pauseWaveEl.textContent = wave;
        pauseTimeEl.textContent = formatTime(Math.floor(survivalFrames / 60));
    }

    function addScore(pts) {
        score += pts;
        if (score > highScore) {
            highScore = score;
            safeSetStorage('asteroids_highscore', String(highScore));
        }
        updateHud();
    }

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
        syncPauseUI();
        if (window.CG) window.CG.sfx(paused ? 'open' : 'close');
    }

    function togglePause() {
        if (helpOpen) { setHelpOpen(false); return; }
        if (gameState === STATE_PLAYING) setPaused(!paused);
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
                    title: 'Flight Manual',
                    ariaLabel: 'Flight Manual',
                    iconHtml: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>',
                    onClick: () => setHelpOpen(!helpOpen)
                }
            ]
        });
        pauseBtnEl = document.getElementById('pauseBtn');
        helpBtnEl = document.getElementById('helpBtn');
        if (pauseBtnEl) {
            pauseBtnEl.setAttribute('data-i18n-title', 'arcade.pauseTitle');
            pauseBtnEl.setAttribute('data-i18n-aria', 'arcade.pauseAria');
            pauseBtnEl.setAttribute('data-am-label-i18n', 'arcade.pause');
            if (window.CGI18n && window.CGI18n.applyDOM) window.CGI18n.applyDOM(pauseBtnEl);
        }
        if (helpBtnEl) {
            helpBtnEl.setAttribute('data-i18n-title', 'asteroids.btnManualTitle');
            helpBtnEl.setAttribute('data-i18n-aria', 'asteroids.btnManualTitle');
            helpBtnEl.setAttribute('data-am-label-i18n', 'mobile.controls');
            if (window.CGI18n && window.CGI18n.applyDOM) window.CGI18n.applyDOM(helpBtnEl);
        }
    }

    document.getElementById('resumeBtn').addEventListener('click', () => setPaused(false));
    document.getElementById('restartBtn').addEventListener('click', () => {
        paused = false;
        syncPauseUI();
        resetGame();
    });
    document.getElementById('closeHelpBtn').addEventListener('click', () => setHelpOpen(false));
    helpOverlay.addEventListener('click', (e) => {
        if (e.target === helpOverlay) setHelpOpen(false);
    });

    // ----- HELPERS -----
    function wrapBounds(obj, radius = 0) {
        if (obj.x < -radius) obj.x = LOGICAL_W + radius;
        if (obj.x > LOGICAL_W + radius) obj.x = -radius;
        if (obj.y < -radius) obj.y = LOGICAL_H + radius;
        if (obj.y > LOGICAL_H + radius) obj.y = -radius;
    }

    function spawnAsteroid(x, y, radius, level = 3) {
        const vertexCount = Math.floor(Math.random() * 4) + 8;
        const offsets = [];
        for (let i = 0; i < vertexCount; i++) {
            offsets.push(Math.random() * 0.38 + 0.8);
        }
        const angle = Math.random() * Math.PI * 2;
        const speed = (4 - level) * 0.85 + Math.random() * 0.5 + wave * 0.1;

        asteroids.push({
            x: x !== undefined ? x : (Math.random() < 0.5 ? 0 : LOGICAL_W),
            y: y !== undefined ? y : Math.random() * LOGICAL_H,
            r: radius,
            level,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            rotAngle: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.04,
            vertexCount,
            offsets,
            colorIdx: level
        });
    }

    function spawnEnemyShip() {
        const side = Math.random() < 0.5 ? 0 : LOGICAL_W;
        enemyShip = {
            x: side,
            y: Math.random() * (LOGICAL_H - 140) + 70,
            r: 17,
            vx: side === 0 ? 2.1 : -2.1,
            vy: (Math.random() - 0.5) * 1.5,
            fireTimer: 65,
            changeDirTimer: 110
        };
    }

    function trySpawnPowerup(x, y) {
        if (Math.random() < 0.24) {
            const pDef = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
            const angle = Math.random() * Math.PI * 2;
            powerups.push({
                x, y,
                vx: Math.cos(angle) * 0.65,
                vy: Math.sin(angle) * 0.65,
                r: 12,
                life: 480,
                ...pDef
            });
        }
    }

    function createWave() {
        asteroids = [];
        powerups = [];
        enemyShip = null;
        shotsFiredWave = 0;
        shotsHitWave = 0;
        const count = 4 + wave;
        for (let i = 0; i < count; i++) {
            let x, y, dist;
            do {
                x = Math.random() * LOGICAL_W;
                y = Math.random() * LOGICAL_H;
                dist = Math.hypot(x - ship.x, y - ship.y);
            } while (dist < 140);
            spawnAsteroid(x, y, 36, 3);
        }
    }

    function addExplosion(x, y, color, count = 16) {
        if (theme.motion !== 'on') return;
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = Math.random() * 4.8 + 1;
            particles.push({
                x, y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                life: Math.random() * 20 + 20,
                maxLife: 40,
                color
            });
        }
    }

    function resetGame() {
        paused = false;
        score = 0;
        lives = 3;
        wave = 1;
        survivalFrames = 0;
        ship.x = LOGICAL_W / 2;
        ship.y = LOGICAL_H / 2;
        ship.vx = 0;
        ship.vy = 0;
        ship.angle = -Math.PI / 2;
        ship.invulnerableTimer = 120;
        ship.shieldTimer = 0;
        ship.tripleShotTimer = 0;
        ship.rapidFireTimer = 0;
        bullets = [];
        enemyBullets = [];
        powerups = [];
        particles = [];
        enemyShip = null;
        enemySpawnTimer = 300;
        shake.power = 0;
        waveBanner = {
            textKey: 'asteroids.waveTitle',
            textFallback: 'WAVE {wave}',
            textParams: { wave: 1 },
            subKey: 'asteroids.waveStartSub',
            subFallback: 'Clear all asteroids',
            subParams: null,
            timer: 80
        };
        touchState.joystick.active = false;
        touchState.fire.active = false;
        createWave();
        gameState = STATE_PLAYING;
        syncPauseUI();
    }

    function hyperspaceTeleport() {
        const pal = getPalette();
        addExplosion(ship.x, ship.y, pal.ship, 14);
        if (window.CG) window.CG.sfx('open');
        ship.x = 40 + Math.random() * (LOGICAL_W - 80);
        ship.y = 40 + Math.random() * (LOGICAL_H - 80);
        ship.vx = 0;
        ship.vy = 0;
        ship.invulnerableTimer = 60;
        addExplosion(ship.x, ship.y, pal.ship, 14);
    }

    function fireBullets() {
        if (window.CG) window.CG.sfx('shoot');
        const speed = 10.5;
        if (ship.tripleShotTimer > 0) {
            [-0.24, 0, 0.24].forEach((offset) => {
                const ang = ship.angle + offset;
                shotsFiredWave++;
                bullets.push({
                    x: ship.x + Math.cos(ang) * ship.r * 1.4,
                    y: ship.y + Math.sin(ang) * ship.r * 1.4,
                    vx: Math.cos(ang) * speed + ship.vx * 0.4,
                    vy: Math.sin(ang) * speed + ship.vy * 0.4,
                    life: 62
                });
            });
        } else {
            shotsFiredWave++;
            bullets.push({
                x: ship.x + Math.cos(ship.angle) * ship.r * 1.4,
                y: ship.y + Math.sin(ship.angle) * ship.r * 1.4,
                vx: Math.cos(ship.angle) * speed + ship.vx * 0.4,
                vy: Math.sin(ship.angle) * speed + ship.vy * 0.4,
                life: 62
            });
        }
    }

    function damageShip() {
        const pal = getPalette();
        lives--;
        if (window.CG) window.CG.sfx('explosion');
        addExplosion(ship.x, ship.y, pal.ship, 24);
        if (theme.motion === 'on') shake.power = 8;

        if (lives <= 0) {
            gameState = STATE_GAMEOVER;
        } else {
            ship.x = LOGICAL_W / 2;
            ship.y = LOGICAL_H / 2;
            ship.vx = 0;
            ship.vy = 0;
            ship.angle = -Math.PI / 2;
            ship.invulnerableTimer = 120;
        }
        updateHud();
    }

    // ----- UPDATE -----
    function updateStep() {
        particles = particles.filter((p) => {
            p.x += p.vx;
            p.y += p.vy;
            p.life--;
            return p.life > 0;
        });

        if (shake.power > 0) {
            shake.power *= 0.85;
            if (shake.power < 0.25) shake.power = 0;
        }
        if (waveBanner.timer > 0) waveBanner.timer--;

        if (gameState !== STATE_PLAYING || paused) return;

        survivalFrames++;
        if (survivalFrames % 60 === 0) updateHud();

        if (theme.motion === 'on') {
            stars.forEach((s) => {
                s.ny += s.speed;
                if (s.ny > 1) { s.ny = 0; s.nx = Math.random(); }
            });
        }

        if (keys['ArrowLeft'] || keys['a'] || keys['A']) ship.angle -= ship.rotationSpeed;
        if (keys['ArrowRight'] || keys['d'] || keys['D']) ship.angle += ship.rotationSpeed;

        if (touchState.joystick.active) {
            const j = touchState.joystick;
            if (Math.abs(j.dx) > 8) {
                ship.angle += (j.dx / 55) * ship.rotationSpeed;
            }
        }

        ship.isThrusting = Boolean(keys['ArrowUp'] || keys['w'] || keys['W'] || (touchState.joystick.active && touchState.joystick.dy < -8));

        if (ship.isThrusting) {
            ship.vx += Math.cos(ship.angle) * ship.thrust;
            ship.vy += Math.sin(ship.angle) * ship.thrust;
            const nowMs = performance.now();
            if (nowMs - lastThrustSfx > 140) {
                lastThrustSfx = nowMs;
                if (window.CG) window.CG.sfx('move');
            }
            if (theme.motion === 'on' && Math.random() < 0.65) {
                const pal = getPalette();
                const rearAngle = ship.angle + Math.PI + (Math.random() - 0.5) * 0.5;
                particles.push({
                    x: ship.x - Math.cos(ship.angle) * ship.r,
                    y: ship.y - Math.sin(ship.angle) * ship.r,
                    vx: Math.cos(rearAngle) * (Math.random() * 3 + 2),
                    vy: Math.sin(rearAngle) * (Math.random() * 3 + 2),
                    life: 16,
                    maxLife: 16,
                    color: pal.thrust
                });
            }
        }

        ship.vx *= ship.friction;
        ship.vy *= ship.friction;
        ship.x += ship.vx;
        ship.y += ship.vy;
        wrapBounds(ship, ship.r);

        if (ship.invulnerableTimer > 0) ship.invulnerableTimer--;
        if (ship.shieldTimer > 0) ship.shieldTimer--;
        if (ship.tripleShotTimer > 0) ship.tripleShotTimer--;
        if (ship.rapidFireTimer > 0) ship.rapidFireTimer--;
        if (ship.shieldTimer > 0 || ship.tripleShotTimer > 0 || ship.rapidFireTimer > 0) {
            updateHud();
        } else if (powerupPill.classList.contains('show')) {
            updateHud();
        }

        const fireCooldown = ship.rapidFireTimer > 0 ? 85 : 165;
        if (touchState.fire.active || keys[' '] || keys['Space']) {
            const now = Date.now();
            if (now - lastShotTime > fireCooldown) {
                fireBullets();
                lastShotTime = now;
            }
        }

        // Enemy UFO after Wave 1
        if (wave > 1 && !enemyShip) {
            enemySpawnTimer--;
            if (enemySpawnTimer <= 0) {
                spawnEnemyShip();
                enemySpawnTimer = 580 + Math.random() * 360;
            }
        }

        if (enemyShip) {
            enemyShip.x += enemyShip.vx;
            enemyShip.y += enemyShip.vy;
            enemyShip.changeDirTimer--;
            if (enemyShip.changeDirTimer <= 0) {
                enemyShip.vy = (Math.random() - 0.5) * 2;
                enemyShip.changeDirTimer = 110;
            }
            if (enemyShip.x < -30 || enemyShip.x > LOGICAL_W + 30) {
                enemyShip = null;
            } else {
                enemyShip.fireTimer--;
                if (enemyShip.fireTimer <= 0) {
                    if (window.CG) window.CG.sfx('hit');
                    const angle = Math.atan2(ship.y - enemyShip.y, ship.x - enemyShip.x) + (Math.random() - 0.5) * 0.28;
                    enemyBullets.push({
                        x: enemyShip.x,
                        y: enemyShip.y,
                        vx: Math.cos(angle) * 5.8,
                        vy: Math.sin(angle) * 5.8,
                        life: 95
                    });
                    enemyShip.fireTimer = 92;
                }
            }
        }

        bullets = bullets.filter((b) => {
            b.x += b.vx;
            b.y += b.vy;
            b.life--;
            wrapBounds(b);
            return b.life > 0;
        });

        enemyBullets = enemyBullets.filter((eb) => {
            eb.x += eb.vx;
            eb.y += eb.vy;
            eb.life--;
            wrapBounds(eb);
            if (ship.invulnerableTimer <= 0 && ship.shieldTimer <= 0) {
                if (Math.hypot(ship.x - eb.x, ship.y - eb.y) < ship.r) {
                    damageShip();
                    return false;
                }
            }
            return eb.life > 0;
        });

        asteroids.forEach((a) => {
            a.x += a.vx;
            a.y += a.vy;
            a.rotAngle += a.rotSpeed;
            wrapBounds(a, a.r);
        });

        powerups = powerups.filter((p) => {
            p.x += p.vx;
            p.y += p.vy;
            p.life--;
            wrapBounds(p, p.r);
            if (Math.hypot(ship.x - p.x, ship.y - p.y) < ship.r + p.r) {
                if (window.CG) window.CG.sfx('powerup');
                addExplosion(p.x, p.y, p.color, 14);
                if (p.type === 'shield') ship.shieldTimer = p.duration;
                if (p.type === 'triple') ship.tripleShotTimer = p.duration;
                if (p.type === 'rapid') ship.rapidFireTimer = p.duration;
                if (p.type === 'life') lives++;
                updateHud();
                return false;
            }
            return p.life > 0;
        });

        const pal = getPalette();

        // Bullets vs Enemy UFO & Asteroids
        bullets = bullets.filter((b) => {
            if (enemyShip && Math.hypot(b.x - enemyShip.x, b.y - enemyShip.y) < enemyShip.r) {
                shotsHitWave++;
                if (window.CG) window.CG.sfx('explosion');
                addExplosion(enemyShip.x, enemyShip.y, pal.ufo, 22);
                if (theme.motion === 'on') shake.power = Math.max(shake.power, 4);
                addScore(200);
                trySpawnPowerup(enemyShip.x, enemyShip.y);
                enemyShip = null;
                return false;
            }

            for (let i = asteroids.length - 1; i >= 0; i--) {
                const a = asteroids[i];
                if (Math.hypot(b.x - a.x, b.y - a.y) < a.r) {
                    shotsHitWave++;
                    const aColor = pal.asteroids[a.colorIdx % pal.asteroids.length];
                    if (window.CG) window.CG.sfx('hit');
                    addExplosion(a.x, a.y, aColor, 14);
                    if (theme.motion === 'on') shake.power = Math.max(shake.power, 3);
                    addScore((4 - a.level) * 20);
                    trySpawnPowerup(a.x, a.y);

                    if (a.level > 1) {
                        spawnAsteroid(a.x, a.y, a.r * 0.56, a.level - 1);
                        spawnAsteroid(a.x, a.y, a.r * 0.56, a.level - 1);
                    }
                    asteroids.splice(i, 1);
                    return false;
                }
            }
            return true;
        });

        // Wave clear check (accuracy bonus + toast)
        if (asteroids.length === 0) {
            const accuracy = shotsFiredWave > 0 ? Math.min(100, Math.round((shotsHitWave / shotsFiredWave) * 100)) : 100;
            const bonus = Math.round(accuracy * 2 * wave);
            addScore(bonus);
            wave++;
            ship.invulnerableTimer = 70;
            createWave();
            waveBanner = {
                textKey: 'asteroids.waveTitle',
                textFallback: 'WAVE {wave}',
                textParams: { wave },
                subKey: 'asteroids.waveBonusSub',
                subFallback: 'Accuracy {acc}% · +{bonus} Bonus',
                subParams: { acc: accuracy, bonus },
                timer: 110
            };
            if (window.CG) {
                window.CG.sfx('levelup');
                window.CG.toast(i18nT('asteroids.waveClearToast', 'Wave {wave} Clear! Accuracy {acc}% (+{bonus})', { wave: wave - 1, acc: accuracy, bonus }));
            }
            updateHud();
        }

        // Ship vs Asteroid
        if (ship.invulnerableTimer <= 0 && ship.shieldTimer <= 0) {
            for (let i = 0; i < asteroids.length; i++) {
                const a = asteroids[i];
                if (Math.hypot(ship.x - a.x, ship.y - a.y) < ship.r + a.r * 0.84) {
                    damageShip();
                    break;
                }
            }
        }
    }

    // ----- RENDER -----
    function drawShip(pal) {
        if (ship.invulnerableTimer > 0 && Math.floor(ship.invulnerableTimer / 6) % 2 === 0) return;

        ctx.save();
        ctx.translate(ship.x, ship.y);

        if (ship.shieldTimer > 0) {
            ctx.strokeStyle = pal.ship;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(0, 0, ship.r * 1.85, 0, Math.PI * 2);
            ctx.stroke();
        }

        ctx.rotate(ship.angle);
        ctx.strokeStyle = pal.shipStroke;
        ctx.fillStyle = theme.isLight ? pal.ship : 'transparent';
        ctx.lineWidth = 2.5;
        if (!theme.isLight) {
            ctx.shadowColor = pal.ship;
            ctx.shadowBlur = 10;
        }

        ctx.beginPath();
        ctx.moveTo(ship.r * 1.45, 0);
        ctx.lineTo(-ship.r, -ship.r * 0.85);
        ctx.lineTo(-ship.r * 0.4, 0);
        ctx.lineTo(-ship.r, ship.r * 0.85);
        ctx.closePath();
        if (theme.isLight) ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;

        if (ship.isThrusting) {
            ctx.strokeStyle = pal.thrust;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(-ship.r * 0.5, -ship.r * 0.4);
            ctx.lineTo(-ship.r * 1.55 - (theme.motion === 'on' ? Math.random() * 5 : 2), 0);
            ctx.lineTo(-ship.r * 0.5, ship.r * 0.4);
            ctx.stroke();
        }

        ctx.restore();
    }

    function draw(now) {
        ctx.save();
        ctx.setTransform(dprScale, 0, 0, dprScale, 0, 0);

        if (shake.power > 0 && theme.motion === 'on') {
            shake.x = (Math.random() - 0.5) * shake.power;
            shake.y = (Math.random() - 0.5) * shake.power;
            ctx.translate(shake.x, shake.y);
        }

        const pal = getPalette();

        ctx.fillStyle = pal.bg;
        ctx.fillRect(-12, -12, LOGICAL_W + 24, LOGICAL_H + 24);

        // Starfield
        stars.forEach((s) => {
            ctx.globalAlpha = s.alpha;
            ctx.fillStyle = pal.star;
            ctx.fillRect(s.nx * LOGICAL_W, s.ny * LOGICAL_H, s.size, s.size);
        });
        ctx.globalAlpha = 1;

        // Asteroids
        asteroids.forEach((a) => {
            const aColor = pal.asteroids[a.colorIdx % pal.asteroids.length];
            ctx.save();
            ctx.translate(a.x, a.y);
            ctx.rotate(a.rotAngle);
            ctx.strokeStyle = aColor;
            ctx.lineWidth = 2.4;
            if (!theme.isLight) {
                ctx.shadowColor = aColor;
                ctx.shadowBlur = 9;
            }
            ctx.beginPath();
            for (let i = 0; i < a.vertexCount; i++) {
                const ang = (i / a.vertexCount) * Math.PI * 2;
                const rad = a.r * a.offsets[i];
                const vx = Math.cos(ang) * rad;
                const vy = Math.sin(ang) * rad;
                if (i === 0) ctx.moveTo(vx, vy);
                else ctx.lineTo(vx, vy);
            }
            ctx.closePath();
            if (theme.isLight) {
                ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
                ctx.fill();
            }
            ctx.stroke();
            ctx.restore();
        });

        // Powerups
        powerups.forEach((p) => {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.strokeStyle = p.color;
            ctx.lineWidth = 2.2;
            ctx.fillStyle = theme.isLight ? '#ffffff' : 'rgba(10, 14, 26, 0.8)';
            ctx.beginPath();
            ctx.arc(0, 0, p.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.font = '12px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = pal.textMain;
            ctx.fillText(p.icon, 0, 4);
            ctx.restore();
        });

        // Enemy UFO
        if (enemyShip) {
            ctx.save();
            ctx.translate(enemyShip.x, enemyShip.y);
            ctx.strokeStyle = pal.ufo;
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.ellipse(0, 0, enemyShip.r, enemyShip.r * 0.5, 0, 0, Math.PI * 2);
            ctx.moveTo(-enemyShip.r * 0.6, -enemyShip.r * 0.2);
            ctx.ellipse(0, -enemyShip.r * 0.2, enemyShip.r * 0.5, enemyShip.r * 0.4, 0, Math.PI, 0);
            ctx.stroke();
            ctx.restore();
        }

        if (gameState === STATE_PLAYING || gameState === STATE_START) {
            drawShip(pal);
        }

        // Bullets
        ctx.fillStyle = ship.tripleShotTimer > 0 ? pal.tripleBullet : pal.bullet;
        bullets.forEach((b) => {
            ctx.beginPath();
            ctx.arc(b.x, b.y, 2.8, 0, Math.PI * 2);
            ctx.fill();
        });

        ctx.fillStyle = pal.enemyBullet;
        enemyBullets.forEach((eb) => {
            ctx.beginPath();
            ctx.arc(eb.x, eb.y, 3.3, 0, Math.PI * 2);
            ctx.fill();
        });

        // Particles
        particles.forEach((p) => {
            ctx.fillStyle = p.color;
            ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
            ctx.fillRect(p.x, p.y, 2.8, 2.8);
        });
        ctx.globalAlpha = 1;

        // Touch virtual joystick visualization
        if (gameState === STATE_PLAYING && isTouchDevice && touchState.joystick.active) {
            const j = touchState.joystick;
            ctx.strokeStyle = theme.accent;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(j.baseX, j.baseY, 42, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = theme.accentSoft || 'rgba(228, 87, 46, 0.25)';
            ctx.beginPath();
            ctx.arc(j.baseX + j.dx, j.baseY + j.dy, 18, 0, Math.PI * 2);
            ctx.fill();
        }

        // Wave banner
        const maxFullW = Math.max(240, LOGICAL_W - 32);
        if (waveBanner.timer > 0) {
            ctx.globalAlpha = Math.min(1, waveBanner.timer / 24);
            ctx.textAlign = 'center';
            ctx.fillStyle = theme.accent;
            ctx.font = '700 34px "Inknut Antiqua", Georgia, serif';
            ctx.fillText(i18nT(waveBanner.textKey, waveBanner.textFallback, waveBanner.textParams), LOGICAL_W / 2, LOGICAL_H * 0.34, maxFullW);
            if (waveBanner.subKey) {
                ctx.fillStyle = pal.textMain;
                ctx.font = '700 15px "JetBrains Mono", monospace';
                ctx.fillText(i18nT(waveBanner.subKey, waveBanner.subFallback, waveBanner.subParams), LOGICAL_W / 2, LOGICAL_H * 0.34 + 34, maxFullW);
            }
            ctx.globalAlpha = 1;
        }

        // Start & Game Over
        if (gameState === STATE_START) {
            ctx.fillStyle = pal.overlayScrim;
            ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
            ctx.textAlign = 'center';
            ctx.fillStyle = pal.textMain;
            ctx.font = '700 40px "Inknut Antiqua", Georgia, serif';
            ctx.fillText('ASTEROIDS', LOGICAL_W / 2, LOGICAL_H / 2 - 36, maxFullW);
            ctx.fillStyle = pal.textMuted;
            ctx.font = '600 16px Inter, sans-serif';
            ctx.fillText(i18nT('asteroids.startPrompt', 'Press Space or Tap to Launch'), LOGICAL_W / 2, LOGICAL_H / 2 + 18, maxFullW);
            ctx.fillStyle = theme.accent;
            ctx.font = '600 13px "JetBrains Mono", monospace';
            ctx.fillText(i18nT('asteroids.startControls', 'Rotate: ←/→ · Thrust: ↑ · Fire: Space · Warp: Shift'), LOGICAL_W / 2, LOGICAL_H / 2 + 52, maxFullW);
        } else if (gameState === STATE_GAMEOVER) {
            ctx.fillStyle = pal.overlayScrim;
            ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
            const cardW = Math.min(340, LOGICAL_W - 24);
            ctx.fillStyle = pal.cardBg;
            ctx.strokeStyle = theme.line;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.roundRect(LOGICAL_W / 2 - cardW / 2, LOGICAL_H / 2 - 115, cardW, 230, 12);
            ctx.fill();
            ctx.stroke();

            const maxCardW = Math.max(180, cardW - 28);
            ctx.textAlign = 'center';
            ctx.fillStyle = pal.danger;
            ctx.font = '700 28px "Inknut Antiqua", Georgia, serif';
            ctx.fillText(i18nT('asteroids.shipDestroyed', 'SHIP DESTROYED'), LOGICAL_W / 2, LOGICAL_H / 2 - 58, maxCardW);

            ctx.fillStyle = pal.textMain;
            ctx.font = '700 17px "JetBrains Mono", monospace';
            ctx.fillText(i18nT('arcade.scoreBest', 'Score: {score}   Best: {best}', { score, best: highScore }), LOGICAL_W / 2, LOGICAL_H / 2 - 12, maxCardW);
            ctx.fillStyle = pal.textMuted;
            ctx.font = '600 14px Inter, sans-serif';
            ctx.fillText(i18nT('asteroids.gameOverSub', 'Wave {wave} · Survived {time}', { wave, time: formatTime(Math.floor(survivalFrames / 60)) }), LOGICAL_W / 2, LOGICAL_H / 2 + 22, maxCardW);

            ctx.fillStyle = theme.accent;
            ctx.font = '700 15px Inter, sans-serif';
            ctx.fillText(i18nT('asteroids.relaunchPrompt', 'Press Space or Tap to Relaunch'), LOGICAL_W / 2, LOGICAL_H / 2 + 76, maxCardW);
        }

        ctx.restore();
    }

    // ----- INPUTS -----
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

        keys[e.key] = true;
        if (e.code === 'Space') {
            e.preventDefault();
            if (gameState !== STATE_PLAYING) {
                resetGame();
                return;
            }
        }
        if ((e.key === 'Shift' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') && gameState === STATE_PLAYING && !paused) {
            hyperspaceTeleport();
        }
    });

    window.addEventListener('keyup', (e) => {
        keys[e.key] = false;
    });

    function toLogical(clientX, clientY) {
        const rect = canvas.getBoundingClientRect();
        return {
            x: ((clientX - rect.left) / rect.width) * LOGICAL_W,
            y: ((clientY - rect.top) / rect.height) * LOGICAL_H
        };
    }

    canvas.addEventListener('pointerdown', (e) => {
        if (helpOpen || paused) return;
        if (gameState !== STATE_PLAYING) {
            resetGame();
            return;
        }
        if (!isTouchDevice) return;

        canvas.setPointerCapture(e.pointerId);
        const pos = toLogical(e.clientX, e.clientY);
        if (pos.x < LOGICAL_W / 2) {
            if (!touchState.joystick.active) {
                touchState.joystick.active = true;
                touchState.joystick.pointerId = e.pointerId;
                touchState.joystick.baseX = pos.x;
                touchState.joystick.baseY = pos.y;
                touchState.joystick.dx = 0;
                touchState.joystick.dy = 0;
            }
        } else {
            if (!touchState.fire.active) {
                touchState.fire.active = true;
                touchState.fire.pointerId = e.pointerId;
            }
        }
    });

    canvas.addEventListener('pointermove', (e) => {
        if (!touchState.joystick.active || e.pointerId !== touchState.joystick.pointerId) return;
        e.preventDefault();
        const pos = toLogical(e.clientX, e.clientY);
        let dx = pos.x - touchState.joystick.baseX;
        let dy = pos.y - touchState.joystick.baseY;
        const maxDist = 42;
        const dist = Math.hypot(dx, dy);
        if (dist > maxDist) {
            dx = (dx / dist) * maxDist;
            dy = (dy / dist) * maxDist;
        }
        touchState.joystick.dx = dx;
        touchState.joystick.dy = dy;
    });

    function releasePointer(e) {
        if (touchState.joystick.active && e.pointerId === touchState.joystick.pointerId) {
            touchState.joystick.active = false;
            touchState.joystick.pointerId = null;
            touchState.joystick.dx = 0;
            touchState.joystick.dy = 0;
        }
        if (touchState.fire.active && e.pointerId === touchState.fire.pointerId) {
            touchState.fire.active = false;
            touchState.fire.pointerId = null;
        }
    }
    canvas.addEventListener('pointerup', releasePointer);
    canvas.addEventListener('pointercancel', releasePointer);

    // Touch pad Fire & Warp buttons
    touchFireBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (gameState !== STATE_PLAYING) { resetGame(); return; }
        if (!paused && !helpOpen) touchState.fire.active = true;
    });
    touchFireBtn.addEventListener('pointerup', () => { touchState.fire.active = false; });
    touchFireBtn.addEventListener('pointercancel', () => { touchState.fire.active = false; });

    touchWarpBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (gameState === STATE_PLAYING && !paused && !helpOpen) {
            hyperspaceTeleport();
        }
    });

    document.addEventListener('visibilitychange', () => {
        if (document.hidden && gameState === STATE_PLAYING && !paused) {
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

    if (window.CGI18n && typeof window.CGI18n.onLangChange === 'function') {
        window.CGI18n.onLangChange(() => { updateHud(); });
    }
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', () => setTimeout(resize, 100));
    resize();
    updateHud();
    requestAnimationFrame(loop);
})();
