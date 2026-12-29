(function () {
    'use strict';

    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');
    const wrapper = document.getElementById('gameWrapper');

    const scoreSpan = document.getElementById('scoreDisplay');
    const highSpan = document.getElementById('highDisplay');
    const waveSpan = document.getElementById('waveDisplay');
    const livesSpan = document.getElementById('livesDisplay');
    const comboBadge = document.getElementById('comboBadge');
    const powerupPill = document.getElementById('powerupPill');
    const powerupText = document.getElementById('powerupText');
    const autoFireBtn = document.getElementById('autoFireBtn');
    const manualFirePad = document.getElementById('manualFirePad');
    const manualFireBtn = document.getElementById('manualFireBtn');

    const pauseOverlay = document.getElementById('pauseOverlay');
    const helpOverlay = document.getElementById('helpOverlay');
    const pauseScoreEl = document.getElementById('pauseScore');
    const pauseBestEl = document.getElementById('pauseBest');
    const pauseWaveEl = document.getElementById('pauseWave');
    const pauseLivesEl = document.getElementById('pauseLives');

    const LOGICAL_W = 500;
    const LOGICAL_H = 600;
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
                bg: theme.surface || '#ffffff',
                star: 'rgba(23, 24, 26, 0.28)',
                player: theme.accent || '#0f766e',
                playerStroke: '#17181a',
                cockpit: '#ffffff',
                thruster: '#ea580c',
                invaders: ['#be123c', '#6d28d9', '#0369a1', '#15803d'],
                invaderEye: '#ffffff',
                ufo: '#b91c1c',
                boss: '#9f1239',
                bunker: '#334155',
                playerBullet: '#17181a',
                enemyBullet: '#dc2626',
                powerupText: '#b45309',
                overlayScrim: 'rgba(245, 241, 230, 0.82)',
                cardBg: theme.bg1,
                textMain: theme.ink,
                textMuted: theme.inkMuted,
                danger: '#b91c1c'
            };
        }
        return {
            bg: theme.bg0 === '#000000' ? '#000000' : '#0b0816',
            star: '#ffffff',
            player: theme.accent || '#00f2fe',
            playerStroke: 'rgba(255,255,255,0.2)',
            cockpit: '#ffffff',
            thruster: '#ff0080',
            invaders: ['#ff0080', '#a855f7', '#00f2fe', '#22c55e'],
            invaderEye: '#000000',
            ufo: '#facc15',
            boss: '#f43f5e',
            bunker: '#22d3ee',
            playerBullet: '#00f2fe',
            enemyBullet: '#ff2a6d',
            powerupText: '#facc15',
            overlayScrim: 'rgba(5, 8, 16, 0.72)',
            cardBg: theme.bg1,
            textMain: theme.ink || '#eef3f8',
            textMuted: theme.inkMuted || '#a2afc0',
            danger: '#ef4444'
        };
    }

    // ----- STATE -----
    const STATE_START = 0;
    const STATE_PLAYING = 1;
    const STATE_GAMEOVER = 2;
    let gameState = STATE_START;
    let paused = false;
    let helpOpen = false;
    let autoFireOnTouch = true;

    let score = 0;
    let highScore = parseInt(safeGetStorage('invaders_highscore'), 10) || 0;
    let lives = 3;
    let wave = 1;

    let combo = 1;
    let comboTimer = 0;
    const COMBO_WINDOW = 140;

    const player = {
        x: LOGICAL_W / 2 - 22,
        y: 530,
        w: 44,
        h: 30,
        speed: 6,
        tripleShotTimer: 0,
        shieldActive: false,
        invulnTimer: 0,
        hitFlash: 0
    };

    let bullets = [];
    let enemyBullets = [];
    let invaders = [];
    let boss = null;
    let mysteryUfo = null;
    let ufoTimer = 420;
    let particles = [];
    let popups = [];
    let powerups = [];
    let bunkers = [];
    let stars = [];

    let invaderDirection = 1;
    let invaderSpeed = 1;
    let lastShotTime = 0;
    let animationFrame = 0;
    const keys = {};

    let shake = { x: 0, y: 0, power: 0 };
    let waveBanner = { text: '', sub: '', timer: 0 };

    const touchState = {
        active: false,
        pointerId: null,
        targetX: null,
        firing: false
    };

    const mpInv = {
        mode: 'coop',
        tick: 0,
        p2: { x: LOGICAL_W * 0.68, wantFire: false, lastShot: 0 },
        peerScore: 0,
        peerWave: 1,
        peerAlive: true,
        localAlive: true
    };

    for (let i = 0; i < 64; i++) {
        stars.push({
            x: Math.random() * LOGICAL_W,
            y: Math.random() * LOGICAL_H,
            speed: 0.3 + Math.random() * 1.1,
            size: Math.random() < 0.2 ? 2 : 1.1,
            alpha: 0.3 + Math.random() * 0.65
        });
    }

    // ----- HUD & OVERLAYS -----
    function updateHud() {
        scoreSpan.textContent = score;
        highSpan.textContent = highScore;
        waveSpan.textContent = wave;
        livesSpan.textContent = lives > 0 ? '❤️'.repeat(Math.min(5, lives)) : '💀';

        if (combo > 1 && gameState === STATE_PLAYING) {
            comboBadge.textContent = `x${combo}`;
            comboBadge.classList.add('show');
        } else {
            comboBadge.classList.remove('show');
        }

        const statuses = [];
        if (player.shieldActive) statuses.push('🛡️ SHIELD');
        if (player.tripleShotTimer > 0) statuses.push(`⚡ ${Math.ceil(player.tripleShotTimer / 60)}s`);
        if (statuses.length > 0 && gameState === STATE_PLAYING) {
            powerupPill.classList.add('show');
            powerupText.textContent = statuses.join(' · ');
        } else {
            powerupPill.classList.remove('show');
        }

        pauseScoreEl.textContent = score;
        pauseBestEl.textContent = highScore;
        pauseWaveEl.textContent = wave;
        pauseLivesEl.textContent = lives;
    }

    function addScore(pts) {
        score += pts;
        if (score > highScore && !(window.CGMP && CGMP.isActive())) {
            highScore = score;
            safeSetStorage('invaders_highscore', String(highScore));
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
                    title: 'Briefing & Scoring',
                    ariaLabel: 'Briefing & Scoring',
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

    autoFireBtn.addEventListener('click', () => {
        autoFireOnTouch = !autoFireOnTouch;
        autoFireBtn.classList.toggle('active', autoFireOnTouch);
        manualFirePad.classList.toggle('visible', !autoFireOnTouch);
        if (window.CG) {
            window.CG.sfx('click');
            window.CG.toast(autoFireOnTouch ? 'Touch Auto-Fire: On' : 'Touch Manual Fire: Use FIRE button');
        }
    });

    // ----- WAVE & ENTITIES -----
    function createWaveEntities() {
        invaders = [];
        boss = null;
        if (wave % 5 === 0) {
            // Elite Boss Wave every 5th wave
            const maxHp = 22 + wave * 3;
            boss = {
                x: LOGICAL_W / 2 - 58,
                y: 54,
                w: 116,
                h: 44,
                vx: 2.2 + Math.min(1.5, wave * 0.1),
                hp: maxHp,
                maxHp,
                fireTimer: 45,
                flash: 0
            };
            // Escort wingmen
            for (let c = 0; c < 6; c++) {
                invaders.push({
                    x: 65 + c * 68,
                    y: 122,
                    w: 32,
                    h: 22,
                    type: 0,
                    colorIdx: 0,
                    points: 40,
                    hp: 1,
                    flash: 0,
                    alive: true
                });
            }
        } else {
            const rows = 4;
            const cols = 8;
            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    invaders.push({
                        x: 45 + c * 50,
                        y: 58 + r * 38,
                        w: 32,
                        h: 22,
                        type: r,
                        colorIdx: r,
                        points: (rows - r) * 10,
                        hp: r === 0 && wave >= 3 ? 2 : 1,
                        flash: 0,
                        alive: true
                    });
                }
            }
        }
    }

    function createBunkers() {
        bunkers = [];
        const bunkerCount = 3;
        const spacing = LOGICAL_W / (bunkerCount + 1);
        for (let i = 1; i <= bunkerCount; i++) {
            bunkers.push({
                x: spacing * i - 32,
                y: 452,
                w: 64,
                h: 28,
                hp: 15,
                maxHp: 15
            });
        }
    }

    function repairBunkers() {
        bunkers.forEach((b) => {
            if (b.hp <= 0) b.hp = 6;
            else b.hp = Math.min(b.maxHp, b.hp + 5);
        });
    }

    function resetGame() {
        paused = false;
        score = 0;
        lives = 3;
        wave = 1;
        combo = 1;
        comboTimer = 0;
        player.x = LOGICAL_W / 2 - 22;
        player.tripleShotTimer = 0;
        player.shieldActive = false;
        player.invulnTimer = 0;
        player.hitFlash = 0;
        bullets = [];
        enemyBullets = [];
        particles = [];
        popups = [];
        powerups = [];
        mysteryUfo = null;
        ufoTimer = 380;
        invaderDirection = 1;
        invaderSpeed = 1;
        shake.power = 0;
        waveBanner = { text: 'WAVE 1', sub: 'Defend the sector', timer: 80 };
        createWaveEntities();
        createBunkers();
        gameState = STATE_PLAYING;
        syncPauseUI();
    }

    // ----- FX & COMBO -----
    function addExplosion(x, y, color, count = 14) {
        if (theme.motion !== 'on') return;
        for (let i = 0; i < count; i++) {
            particles.push({
                x, y,
                vx: (Math.random() - 0.5) * 6,
                vy: (Math.random() - 0.5) * 6,
                life: 24,
                maxLife: 24,
                color
            });
        }
    }

    function addPopup(x, y, text, color) {
        popups.push({ x, y, text, color, life: 44, maxLife: 44 });
    }

    function bumpCombo() {
        combo = comboTimer > 0 ? Math.min(4, combo + 1) : 1;
        comboTimer = COMBO_WINDOW;
        updateHud();
    }

    function spawnPowerup(x, y) {
        const types = ['TRIPLE', 'SHIELD', 'EMP'];
        const type = types[Math.floor(Math.random() * types.length)];
        powerups.push({ x, y, type, vy: 2.1 });
    }

    function fireBullet() {
        const now = Date.now();
        if (now - lastShotTime < 190) return;
        if (window.CG) window.CG.sfx('shoot');
        if (player.tripleShotTimer > 0) {
            bullets.push({ x: player.x + player.w / 2 - 12, y: player.y });
            bullets.push({ x: player.x + player.w / 2, y: player.y });
            bullets.push({ x: player.x + player.w / 2 + 12, y: player.y });
        } else {
            bullets.push({ x: player.x + player.w / 2, y: player.y });
        }
        lastShotTime = now;
    }

    function damagePlayer() {
        const pal = getPalette();
        if (player.shieldActive) {
            player.shieldActive = false;
            player.hitFlash = 10;
            if (window.CG) window.CG.sfx('hit');
            addExplosion(player.x + player.w / 2, player.y + player.h / 2, pal.player, 12);
            updateHud();
            return;
        }
        if (player.invulnTimer > 0) return;
        lives--;
        player.hitFlash = 16;
        player.invulnTimer = 110;
        if (window.CG) window.CG.sfx('explosion');
        addExplosion(player.x + player.w / 2, player.y + player.h / 2, pal.player, 20);
        if (theme.motion === 'on') shake.power = 7;
        if (lives <= 0) {
            gameState = STATE_GAMEOVER;
            if (window.CGMP && CGMP.isActive()) mpInvadersOnGameOver();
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
        popups = popups.filter((pop) => {
            pop.y -= 0.7;
            pop.life--;
            return pop.life > 0;
        });
        if (shake.power > 0) {
            shake.power *= 0.85;
            if (shake.power < 0.25) shake.power = 0;
        }
        if (waveBanner.timer > 0) waveBanner.timer--;

        if (gameState !== STATE_PLAYING || paused) return;

        const mpOn = window.CGMP && CGMP.isActive();
        // Guest in Co-op: send own cannon position & fire input, skip host sim
        if (mpOn && mpInv.mode === 'coop' && !CGMP.isHost()) {
            if ((keys['ArrowLeft'] || keys['a'] || keys['A']) && mpInv.p2.x > 10) mpInv.p2.x -= player.speed;
            if ((keys['ArrowRight'] || keys['d'] || keys['D']) && mpInv.p2.x < LOGICAL_W - player.w - 10) mpInv.p2.x += player.speed;
            if (touchState.active && touchState.targetX !== null) {
                const target = Math.max(10, Math.min(LOGICAL_W - player.w - 10, touchState.targetX - player.w / 2));
                mpInv.p2.x += (target - mpInv.p2.x) * 0.36;
            }
            const wantFire = Boolean((touchState.active && touchState.firing && autoFireOnTouch) || keys[' '] || keys['Space']);
            mpInv.tick++;
            if (mpInv.tick % 2 === 0 || wantFire) {
                CGMP.send('p2', { x: Math.round(mpInv.p2.x), fire: wantFire });
            }
            return;
        }

        animationFrame++;
        const pal = getPalette();

        if (comboTimer > 0) {
            comboTimer--;
            if (comboTimer === 0 && combo > 1) {
                combo = 1;
                updateHud();
            }
        }

        if (theme.motion === 'on') {
            stars.forEach((s) => {
                s.y += s.speed;
                if (s.y > LOGICAL_H) {
                    s.y = -2;
                    s.x = Math.random() * LOGICAL_W;
                }
            });
        }

        if ((keys['ArrowLeft'] || keys['a'] || keys['A']) && player.x > 10) {
            player.x -= player.speed;
        }
        if ((keys['ArrowRight'] || keys['d'] || keys['D']) && player.x < LOGICAL_W - player.w - 10) {
            player.x += player.speed;
        }

        if (touchState.active && touchState.targetX !== null) {
            const target = Math.max(10, Math.min(LOGICAL_W - player.w - 10, touchState.targetX - player.w / 2));
            player.x += (target - player.x) * 0.36;
            if (Math.abs(target - player.x) < 0.5) player.x = target;
        }

        if ((touchState.active && touchState.firing && autoFireOnTouch) || keys[' '] || keys['Space']) {
            fireBullet();
        }

        // Host Co-op: fire guest cannon bullets & broadcast 20Hz snapshot
        if (mpOn && mpInv.mode === 'coop' && CGMP.isHost()) {
            if (mpInv.p2.wantFire && Date.now() - mpInv.p2.lastShot >= 190) {
                mpInv.p2.lastShot = Date.now();
                bullets.push({ x: mpInv.p2.x + player.w / 2, y: player.y });
                if (window.CG) window.CG.sfx('shoot');
            }
            mpInv.tick++;
            if (mpInv.tick % 3 === 0) {
                CGMP.send('snap', {
                    p1x: Math.round(player.x),
                    p2x: Math.round(mpInv.p2.x),
                    score, wave, lives,
                    inv: invaders.map((v) => v.alive ? [Math.round(v.x), Math.round(v.y), v.type, v.colorIdx] : null).filter(Boolean),
                    bul: bullets.map((b) => [Math.round(b.x), Math.round(b.y)]),
                    ebul: enemyBullets.map((b) => [Math.round(b.x), Math.round(b.y)]),
                    bunk: bunkers.map((b) => b.hp),
                    boss: boss ? [Math.round(boss.x), Math.round(boss.y), boss.hp, boss.maxHp] : null
                });
                mpInvRefreshHud();
            }
        } else if (mpOn && mpInv.mode === '1v1') {
            mpInv.tick++;
            if (mpInv.tick % 20 === 0) {
                CGMP.send('race', { score, wave, lives, alive: true });
                mpInvRefreshHud();
            }
        }

        if (player.tripleShotTimer > 0) {
            player.tripleShotTimer--;
            if (player.tripleShotTimer % 30 === 0 || player.tripleShotTimer === 0) updateHud();
        }
        if (player.invulnTimer > 0) player.invulnTimer--;
        if (player.hitFlash > 0) player.hitFlash--;

        // Mystery UFO
        if (!mysteryUfo && !boss) {
            ufoTimer--;
            if (ufoTimer <= 0) {
                const fromLeft = Math.random() < 0.5;
                mysteryUfo = {
                    x: fromLeft ? -44 : LOGICAL_W + 44,
                    y: 26,
                    w: 42,
                    h: 20,
                    vx: fromLeft ? 2.4 : -2.4
                };
                ufoTimer = 600 + Math.random() * 350;
            }
        } else if (mysteryUfo) {
            mysteryUfo.x += mysteryUfo.vx;
            if (mysteryUfo.x < -60 || mysteryUfo.x > LOGICAL_W + 60) {
                mysteryUfo = null;
            }
        }

        // Player bullets
        bullets = bullets.filter((b) => {
            b.y -= 9.5;
            return b.y > -20;
        });

        // Enemy bullets
        enemyBullets = enemyBullets.filter((eb) => {
            eb.y += eb.vy || 4.6;
            eb.x += eb.vx || 0;
            if (eb.x > player.x && eb.x < player.x + player.w && eb.y > player.y && eb.y < player.y + player.h) {
                damagePlayer();
                return false;
            }
            if (mpOn && mpInv.mode === 'coop' && eb.x > mpInv.p2.x && eb.x < mpInv.p2.x + player.w && eb.y > player.y && eb.y < player.y + player.h) {
                damagePlayer();
                return false;
            }
            return eb.y < LOGICAL_H + 20;
        });

        // Boss update
        if (boss) {
            boss.x += boss.vx;
            if (boss.x <= 16 || boss.x + boss.w >= LOGICAL_W - 16) {
                boss.vx *= -1;
            }
            if (boss.flash > 0) boss.flash--;
            boss.fireTimer--;
            if (boss.fireTimer <= 0) {
                const cx = boss.x + boss.w / 2;
                const cy = boss.y + boss.h;
                [-1.1, 0, 1.1].forEach((vx) => {
                    enemyBullets.push({ x: cx, y: cy, vx, vy: 4.5 });
                });
                boss.fireTimer = Math.max(32, 62 - wave);
            }
        }

        // Invaders update
        let edgeHit = false;
        const activeInvaders = invaders.filter((inv) => inv.alive);

        if (activeInvaders.length === 0 && !boss) {
            wave++;
            invaderSpeed = Math.min(3.2, 1 + (wave - 1) * 0.25);
            repairBunkers();
            createWaveEntities();
            waveBanner = {
                text: wave % 5 === 0 ? `BOSS WAVE ${wave}!` : `WAVE ${wave}`,
                sub: 'Bunkers repaired!',
                timer: 95
            };
            if (window.CG) {
                window.CG.sfx('levelup');
                window.CG.toast(wave % 5 === 0 ? `Wave ${wave}: Mothership Incoming!` : `Wave ${wave} — Bunkers Repaired!`);
            }
            updateHud();
            return;
        }

        activeInvaders.forEach((inv) => {
            if (inv.flash > 0) inv.flash--;
            inv.x += invaderSpeed * invaderDirection;
            if (inv.x <= 14 || inv.x + inv.w >= LOGICAL_W - 14) edgeHit = true;

            if (Math.random() < 0.0011 + wave * 0.00045) {
                enemyBullets.push({ x: inv.x + inv.w / 2, y: inv.y + inv.h, vx: 0, vy: 4.5 });
            }
            if (gameState === STATE_PLAYING && inv.y + inv.h >= player.y) {
                lives = 0;
                gameState = STATE_GAMEOVER;
                if (window.CG) window.CG.sfx('fail');
                if (window.CGMP && CGMP.isActive()) mpInvadersOnGameOver();
                updateHud();
            }
        });

        if (edgeHit) {
            invaderDirection *= -1;
            invaders.forEach((inv) => { inv.y += 12; });
        }

        // Player bullets vs UFO, Boss, Invaders
        bullets = bullets.filter((b) => {
            if (mysteryUfo && b.x > mysteryUfo.x && b.x < mysteryUfo.x + mysteryUfo.w && b.y > mysteryUfo.y && b.y < mysteryUfo.y + mysteryUfo.h) {
                bumpCombo();
                const pts = 150 * combo;
                addScore(pts);
                if (window.CG) window.CG.sfx('explosion');
                addExplosion(mysteryUfo.x + mysteryUfo.w / 2, mysteryUfo.y + mysteryUfo.h / 2, pal.ufo, 18);
                addPopup(mysteryUfo.x + mysteryUfo.w / 2, mysteryUfo.y + 12, `+${pts} UFO!`, pal.ufo);
                if (theme.motion === 'on') shake.power = Math.max(shake.power, 4);
                spawnPowerup(mysteryUfo.x + mysteryUfo.w / 2, mysteryUfo.y + mysteryUfo.h);
                mysteryUfo = null;
                return false;
            }

            if (boss && b.x > boss.x && b.x < boss.x + boss.w && b.y > boss.y && b.y < boss.y + boss.h) {
                boss.hp--;
                boss.flash = 5;
                if (window.CG) window.CG.sfx('hit');
                addExplosion(b.x, b.y, pal.boss, 6);
                if (boss.hp <= 0) {
                    const pts = 500 + wave * 50;
                    addScore(pts);
                    if (window.CG) window.CG.sfx('explosion');
                    addExplosion(boss.x + boss.w / 2, boss.y + boss.h / 2, pal.boss, 30);
                    addPopup(boss.x + boss.w / 2, boss.y + 20, `+${pts} BOSS!`, pal.boss);
                    if (theme.motion === 'on') shake.power = 9;
                    spawnPowerup(boss.x + boss.w / 2, boss.y + boss.h / 2);
                    boss = null;
                }
                return false;
            }

            for (let j = 0; j < invaders.length; j++) {
                const inv = invaders[j];
                if (inv.alive && b.x > inv.x && b.x < inv.x + inv.w && b.y > inv.y && b.y < inv.y + inv.h) {
                    inv.hp--;
                    inv.flash = 6;
                    if (inv.hp <= 0) {
                        inv.alive = false;
                        bumpCombo();
                        const pts = inv.points * combo;
                        addScore(pts);
                        if (window.CG) window.CG.sfx(combo >= 3 ? 'combo' : 'hit', combo >= 3 ? { step: combo - 2 } : undefined);
                        const invColor = pal.invaders[inv.colorIdx % pal.invaders.length];
                        addExplosion(inv.x + inv.w / 2, inv.y + inv.h / 2, invColor, 14);
                        if (combo >= 2) addPopup(inv.x + inv.w / 2, inv.y, `+${pts} x${combo}`, invColor);
                        if (theme.motion === 'on') shake.power = Math.max(shake.power, 2.2);
                        if (Math.random() < 0.13) spawnPowerup(inv.x + inv.w / 2, inv.y);
                    } else {
                        if (window.CG) window.CG.sfx('move');
                    }
                    return false;
                }
            }
            return true;
        });

        // Bunkers
        bunkers.forEach((b) => {
            if (b.hp <= 0) return;
            bullets = bullets.filter((proj) => {
                if (proj.x > b.x && proj.x < b.x + b.w && proj.y > b.y && proj.y < b.y + b.h) {
                    b.hp--;
                    return false;
                }
                return true;
            });
            enemyBullets = enemyBullets.filter((proj) => {
                if (proj.x > b.x && proj.x < b.x + b.w && proj.y > b.y && proj.y < b.y + b.h) {
                    b.hp--;
                    return false;
                }
                return true;
            });
        });

        // Powerups
        powerups = powerups.filter((p) => {
            p.y += p.vy;
            const hitP1 = p.x > player.x - 10 && p.x < player.x + player.w + 10 && p.y > player.y && p.y < player.y + player.h;
            const hitP2 = mpOn && mpInv.mode === 'coop' && p.x > mpInv.p2.x - 10 && p.x < mpInv.p2.x + player.w + 10 && p.y > player.y && p.y < player.y + player.h;
            if (hitP1 || hitP2) {
                if (window.CG) window.CG.sfx('powerup');
                if (p.type === 'TRIPLE') player.tripleShotTimer = 340;
                if (p.type === 'SHIELD') player.shieldActive = true;
                if (p.type === 'EMP') {
                    let zapped = 0;
                    invaders.forEach((inv) => {
                        if (inv.alive && Math.random() < 0.4) {
                            inv.alive = false;
                            zapped++;
                            addScore(inv.points);
                            addExplosion(inv.x + inv.w / 2, inv.y + inv.h / 2, pal.invaders[inv.colorIdx % pal.invaders.length], 10);
                        }
                    });
                    if (zapped > 0) addPopup(player.x + player.w / 2, player.y - 12, `EMP x${zapped}!`, pal.powerupText);
                }
                updateHud();
                return false;
            }
            return p.y <= LOGICAL_H;
        });
    }

    // ----- RENDER -----
    function drawPlayerShip(pal) {
        const blink = player.invulnTimer > 0 && Math.floor(player.invulnTimer / 6) % 2 === 0;
        if (blink) return;

        ctx.save();
        ctx.translate(player.x, player.y);
        const w = player.w;
        ctx.fillStyle = player.hitFlash > 0 ? '#ffffff' : pal.player;
        if (!theme.isLight) {
            ctx.shadowColor = pal.player;
            ctx.shadowBlur = 10;
        }
        ctx.beginPath();
        ctx.moveTo(w / 2, 0);
        ctx.lineTo(w / 2 + 6, 12);
        ctx.lineTo(w - 4, 18);
        ctx.lineTo(w, 24);
        ctx.lineTo(w - 8, 28);
        ctx.lineTo(w / 2 + 8, 22);
        ctx.lineTo(w / 2, 28);
        ctx.lineTo(w / 2 - 8, 22);
        ctx.lineTo(8, 28);
        ctx.lineTo(0, 24);
        ctx.lineTo(4, 18);
        ctx.lineTo(w / 2 - 6, 12);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;
        if (theme.isLight) {
            ctx.strokeStyle = pal.playerStroke;
            ctx.lineWidth = 1.6;
            ctx.stroke();
        }
        ctx.fillStyle = pal.cockpit;
        ctx.beginPath();
        ctx.arc(w / 2, 10, 3, 0, Math.PI * 2);
        ctx.fill();

        if (gameState === STATE_PLAYING) {
            ctx.fillStyle = pal.thruster;
            ctx.beginPath();
            ctx.moveTo(w / 2 - 5, 26);
            ctx.lineTo(w / 2, 26 + (theme.motion === 'on' ? Math.random() * 7 + 4 : 6));
            ctx.lineTo(w / 2 + 5, 26);
            ctx.closePath();
            ctx.fill();
        }
        ctx.restore();

        // Draw 2nd Co-op Cannon
        if (window.CGMP && CGMP.isActive() && mpInv.mode === 'coop') {
            ctx.save();
            ctx.translate(mpInv.p2.x, player.y);
            ctx.fillStyle = '#38bdf8';
            ctx.beginPath();
            ctx.moveTo(w / 2, 0);
            ctx.lineTo(w - 4, 18);
            ctx.lineTo(w, 24);
            ctx.lineTo(w - 8, 28);
            ctx.lineTo(8, 28);
            ctx.lineTo(0, 24);
            ctx.lineTo(4, 18);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(w / 2, 11, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
    }

    function drawInvaderShip(inv, pal, frame) {
        const { x, y, w, type } = inv;
        const color = inv.flash > 0 ? '#ffffff' : pal.invaders[inv.colorIdx % pal.invaders.length];
        ctx.save();
        ctx.translate(x, y);
        ctx.fillStyle = color;
        ctx.beginPath();
        if (type === 0) {
            ctx.moveTo(w / 2, 0);
            ctx.lineTo(w - 4, 6);
            ctx.lineTo(w - 2, 14);
            ctx.lineTo(w - 8, 16);
            ctx.lineTo(w, 22 + (frame ? 2 : 0));
            ctx.lineTo(w - 10, 18);
            ctx.lineTo(w / 2, 22);
            ctx.lineTo(10, 18);
            ctx.lineTo(0, 22 + (frame ? 2 : 0));
            ctx.lineTo(8, 16);
            ctx.lineTo(2, 14);
            ctx.lineTo(4, 6);
        } else if (type === 1) {
            ctx.moveTo(8, 0);
            ctx.lineTo(w - 8, 0);
            ctx.lineTo(w, 8);
            ctx.lineTo(w - 4, 16);
            ctx.lineTo(w, 22 - (frame ? 2 : 0));
            ctx.lineTo(w - 10, 16);
            ctx.lineTo(w / 2, 20);
            ctx.lineTo(10, 16);
            ctx.lineTo(0, 22 - (frame ? 2 : 0));
            ctx.lineTo(4, 16);
            ctx.lineTo(0, 8);
        } else {
            ctx.moveTo(4, 0);
            ctx.lineTo(w - 4, 0);
            ctx.lineTo(w, 8);
            ctx.lineTo(w - 6, 12);
            ctx.lineTo(w - 2, 20);
            ctx.lineTo(w - 12, 18);
            ctx.lineTo(w / 2, 22);
            ctx.lineTo(12, 18);
            ctx.lineTo(2, 20);
            ctx.lineTo(6, 12);
            ctx.lineTo(0, 8);
        }
        ctx.closePath();
        ctx.fill();
        if (theme.isLight) {
            ctx.strokeStyle = '#17181a';
            ctx.lineWidth = 1.2;
            ctx.stroke();
        }
        ctx.fillStyle = pal.invaderEye;
        ctx.fillRect(w / 2 - 8, 7, 4, 4);
        ctx.fillRect(w / 2 + 4, 7, 4, 4);
        ctx.restore();
    }

    function draw() {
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

        stars.forEach((s) => {
            ctx.globalAlpha = s.alpha;
            ctx.fillStyle = pal.star;
            ctx.fillRect(s.x, s.y, s.size, s.size);
        });
        ctx.globalAlpha = 1;

        // Combo bar
        if (gameState === STATE_PLAYING && comboTimer > 0 && combo > 1) {
            ctx.fillStyle = theme.accent;
            ctx.fillRect(0, 0, LOGICAL_W * (comboTimer / COMBO_WINDOW), 4);
        }

        // Mystery UFO
        if (mysteryUfo) {
            ctx.save();
            ctx.translate(mysteryUfo.x + mysteryUfo.w / 2, mysteryUfo.y + mysteryUfo.h / 2);
            ctx.fillStyle = pal.ufo;
            ctx.beginPath();
            ctx.ellipse(0, 2, 20, 7, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(0, -3, 9, Math.PI, 0);
            ctx.fill();
            if (theme.isLight) {
                ctx.strokeStyle = '#17181a';
                ctx.lineWidth = 1.5;
                ctx.stroke();
            }
            ctx.restore();
        }

        // Boss Mothership
        if (boss) {
            ctx.save();
            ctx.fillStyle = boss.flash > 0 ? '#ffffff' : pal.boss;
            ctx.beginPath();
            ctx.roundRect(boss.x, boss.y, boss.w, boss.h, 12);
            ctx.fill();
            if (theme.isLight) {
                ctx.strokeStyle = '#17181a';
                ctx.lineWidth = 2;
                ctx.stroke();
            }
            // HP bar
            ctx.fillStyle = 'rgba(0,0,0,0.4)';
            ctx.fillRect(boss.x + 8, boss.y - 10, boss.w - 16, 5);
            ctx.fillStyle = '#22c55e';
            ctx.fillRect(boss.x + 8, boss.y - 10, (boss.w - 16) * (boss.hp / boss.maxHp), 5);
            ctx.restore();
        }

        drawPlayerShip(pal);

        if (player.shieldActive) {
            ctx.strokeStyle = pal.player;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(player.x + player.w / 2, player.y + player.h / 2, 30, 0, Math.PI * 2);
            ctx.stroke();
        }

        const frameToggle = Math.floor(animationFrame / 20) % 2 === 0;
        invaders.forEach((inv) => {
            if (inv.alive) drawInvaderShip(inv, pal, frameToggle);
        });

        bunkers.forEach((b) => {
            if (b.hp <= 0) return;
            ctx.save();
            ctx.globalAlpha = Math.max(0.25, b.hp / b.maxHp);
            ctx.fillStyle = pal.bunker;
            ctx.beginPath();
            ctx.roundRect(b.x, b.y, b.w, b.h, 6);
            ctx.fill();
            ctx.restore();
        });

        ctx.fillStyle = pal.playerBullet;
        bullets.forEach((b) => ctx.fillRect(b.x - 2, b.y, 4, 12));

        ctx.fillStyle = pal.enemyBullet;
        enemyBullets.forEach((eb) => ctx.fillRect(eb.x - 2, eb.y, 4, 12));

        powerups.forEach((p) => {
            ctx.fillStyle = pal.powerupText;
            ctx.font = '800 12px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(p.type, p.x, p.y);
        });

        particles.forEach((p) => {
            ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x, p.y, 3, 3);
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

        if (touchState.active && touchState.targetX !== null && gameState === STATE_PLAYING) {
            const tx = touchState.targetX;
            ctx.strokeStyle = theme.accent;
            ctx.globalAlpha = 0.35;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(tx, LOGICAL_H - 34, 14, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 1;
        }

        if (waveBanner.timer > 0) {
            ctx.globalAlpha = Math.min(1, waveBanner.timer / 24);
            ctx.textAlign = 'center';
            ctx.fillStyle = theme.accent;
            ctx.font = '700 32px "Inknut Antiqua", Georgia, serif';
            ctx.fillText(waveBanner.text, LOGICAL_W / 2, 230);
            if (waveBanner.sub) {
                ctx.fillStyle = pal.textMain;
                ctx.font = '700 14px "JetBrains Mono", monospace';
                ctx.fillText(waveBanner.sub, LOGICAL_W / 2, 262);
            }
            ctx.globalAlpha = 1;
        }

        if (gameState === STATE_START) {
            ctx.fillStyle = pal.overlayScrim;
            ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
            ctx.textAlign = 'center';
            ctx.fillStyle = pal.textMain;
            ctx.font = '700 32px "Inknut Antiqua", Georgia, serif';
            ctx.fillText('SPACE INVADERS', LOGICAL_W / 2, 240);
            ctx.fillStyle = pal.textMuted;
            ctx.font = '600 16px Inter, sans-serif';
            ctx.fillText('Press Space or Tap to Defend', LOGICAL_W / 2, 290);
            ctx.fillStyle = theme.accent;
            ctx.font = '600 13px "JetBrains Mono", monospace';
            ctx.fillText('←/→ Move · Space Fire · Boss every 5 Waves', LOGICAL_W / 2, 326);
        } else if (gameState === STATE_GAMEOVER) {
            ctx.fillStyle = pal.overlayScrim;
            ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
            ctx.fillStyle = pal.cardBg;
            ctx.strokeStyle = theme.line;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.roundRect(70, 190, 360, 210, 12);
            ctx.fill();
            ctx.stroke();

            ctx.textAlign = 'center';
            ctx.fillStyle = pal.danger;
            ctx.font = '700 30px "Inknut Antiqua", Georgia, serif';
            ctx.fillText('GAME OVER', LOGICAL_W / 2, 246);
            ctx.fillStyle = pal.textMain;
            ctx.font = '700 17px "JetBrains Mono", monospace';
            ctx.fillText(`Score: ${score}   Best: ${highScore}`, LOGICAL_W / 2, 294);
            ctx.fillStyle = pal.textMuted;
            ctx.font = '600 14px Inter, sans-serif';
            ctx.fillText(`Reached Wave ${wave}`, LOGICAL_W / 2, 324);
            ctx.fillStyle = theme.accent;
            ctx.font = '700 15px Inter, sans-serif';
            const inMp = window.CGMP && CGMP.isActive();
            ctx.fillText(inMp ? 'Waiting for match results…' : 'Press Space or Tap to Restart', LOGICAL_W / 2, 366);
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
                if (!(window.CGMP && CGMP.isActive())) resetGame();
                return;
            }
            if (!paused) fireBullet();
        }
    });

    window.addEventListener('keyup', (e) => {
        keys[e.key] = false;
    });

    window.addEventListener('blur', () => {
        for (const k in keys) keys[k] = false;
        touchState.active = false;
        touchState.pointerId = null;
        touchState.targetX = null;
        touchState.firing = false;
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
            if (!(window.CGMP && CGMP.isActive())) resetGame();
            return;
        }
        canvas.setPointerCapture(e.pointerId);
        const pos = toLogical(e.clientX, e.clientY);
        if (!touchState.active) {
            touchState.active = true;
            touchState.pointerId = e.pointerId;
            touchState.targetX = pos.x;
            touchState.firing = true;
        } else {
            fireBullet();
        }
    });

    canvas.addEventListener('pointermove', (e) => {
        if (!touchState.active || e.pointerId !== touchState.pointerId) return;
        e.preventDefault();
        touchState.targetX = toLogical(e.clientX, e.clientY).x;
    });

    function releasePointer(e) {
        if (touchState.active && e.pointerId === touchState.pointerId) {
            touchState.active = false;
            touchState.pointerId = null;
            touchState.targetX = null;
            touchState.firing = false;
        }
    }
    canvas.addEventListener('pointerup', releasePointer);
    canvas.addEventListener('pointercancel', releasePointer);

    manualFireBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (gameState !== STATE_PLAYING) {
            if (!(window.CGMP && CGMP.isActive())) resetGame();
            return;
        }
        if (!paused && !helpOpen) {
            if (window.CGMP && CGMP.isActive() && mpInv.mode === 'coop' && !CGMP.isHost()) {
                CGMP.send('p2', { x: Math.round(mpInv.p2.x), fire: true });
            } else {
                fireBullet();
            }
        }
    });

    document.addEventListener('visibilitychange', () => {
        if (document.hidden && gameState === STATE_PLAYING && !paused && !(window.CGMP && CGMP.isActive())) {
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
        draw();
        requestAnimationFrame(loop);
    }

    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', () => setTimeout(resize, 100));
    resize();
    createWaveEntities();
    createBunkers();
    updateHud();
    requestAnimationFrame(loop);

    // ----- MULTIPLAYER ADAPTER (2-Ship Co-op Defense + 1v1 Score Race) -----
    function mpInvRefreshHud() {
        if (!window.CGMP || !CGMP.isActive()) return;
        const players = CGMP.getPlayers();
        if (mpInv.mode === 'coop') {
            CGMP.setHud({
                localLabel: 'Team Score',
                localValue: score.toLocaleString(),
                peerLabel: `Wave ${wave}`,
                peerValue: '♥'.repeat(Math.max(0, lives)),
                status: CGMP.isHost() ? 'You: Accent Ship · Partner: Blue' : 'You: Blue Ship · Partner: Accent'
            });
        } else {
            CGMP.setHud({
                localLabel: players.local.name,
                localValue: `${score.toLocaleString()}${mpInv.localAlive ? '' : ' ✕'}`,
                peerLabel: players.peer ? players.peer.name : 'Rival',
                peerValue: `${mpInv.peerScore.toLocaleString()}${mpInv.peerAlive ? '' : ' ✕'}`,
                status: `Wave ${wave} vs Wave ${mpInv.peerWave}`
            });
        }
    }

    function mpInvadersOnGameOver() {
        mpInv.localAlive = false;
        const players = CGMP.getPlayers();
        if (mpInv.mode === 'coop') {
            if (CGMP.isHost()) CGMP.send('coop_end', { score, wave });
            CGMP.showResult({
                outcome: wave >= 3 ? 'coop-win' : 'coop-loss',
                title: wave >= 3 ? `Defended to Wave ${wave}!` : 'Earth Breached!',
                subtitle: '2-Ship Co-op Space Invaders',
                stats: [{ label: 'Team Score', value: score.toLocaleString() }, { label: 'Wave Reached', value: wave }]
            });
        } else {
            CGMP.send('race_dead', { score, wave });
            mpInvRefreshHud();
            if (!mpInv.peerAlive) mpInvShowRaceResult();
        }
    }

    function mpInvShowRaceResult() {
        const players = CGMP.getPlayers();
        const outcome = score > mpInv.peerScore ? 'win' : (score < mpInv.peerScore ? 'loss' : 'draw');
        CGMP.showResult({
            outcome,
            title: outcome === 'win' ? 'You Outscored Your Rival!' : (outcome === 'loss' ? `${players.peer ? players.peer.name : 'Rival'} Won!` : 'Tie Score!'),
            subtitle: '1v1 Space Invaders Score Race',
            stats: [
                { label: players.local.name, value: score.toLocaleString() },
                { label: players.peer ? players.peer.name : 'Rival', value: mpInv.peerScore.toLocaleString() }
            ]
        });
    }

    if (window.CGMP) {
        CGMP.register({
            id: 'spaceinvaders',
            name: 'Space Invaders',
            href: 'games/spaceinvaders.html',
            modes: [
                { id: 'coop', label: '1v1 Co-op Defense', desc: 'Two ships side-by-side defending the same invader waves & bosses' },
                { id: '1v1', label: '1v1 Score Race', desc: 'Survive waves simultaneously — highest score wins' }
            ],
            onStart(ctx) {
                mpInv.mode = ctx.mode;
                mpInv.tick = 0;
                mpInv.p2 = { x: LOGICAL_W * 0.68, wantFire: false, lastShot: 0 };
                mpInv.peerScore = 0;
                mpInv.peerWave = 1;
                mpInv.peerAlive = true;
                mpInv.localAlive = true;
                resetGame();
                if (ctx.mode === 'coop') {
                    player.x = LOGICAL_W * 0.25;
                    lives = 5;
                    updateHud();
                }
                mpInvRefreshHud();
            },
            onMessage(type, payload) {
                if (type === 'p2' && CGMP.isHost() && payload) {
                    mpInv.p2.x = payload.x;
                    mpInv.p2.wantFire = Boolean(payload.fire);
                } else if (type === 'snap' && !CGMP.isHost() && mpInv.mode === 'coop' && payload) {
                    player.x = payload.p1x;
                    score = payload.score || 0;
                    wave = payload.wave || 1;
                    lives = payload.lives ?? lives;
                    invaders = (payload.inv || []).map((v) => ({ x: v[0], y: v[1], w: 30, h: 24, type: v[2], colorIdx: v[3], alive: true, hp: 1, flash: 0, points: 10 }));
                    bullets = (payload.bul || []).map((b) => ({ x: b[0], y: b[1] }));
                    enemyBullets = (payload.ebul || []).map((b) => ({ x: b[0], y: b[1], vy: 4 }));
                    if (Array.isArray(payload.bunk)) {
                        bunkers.forEach((bk, idx) => { if (payload.bunk[idx] !== undefined) bk.hp = payload.bunk[idx]; });
                    }
                    boss = payload.boss ? { x: payload.boss[0], y: payload.boss[1], w: 120, h: 48, hp: payload.boss[2], maxHp: payload.boss[3], flash: 0 } : null;
                    updateHud();
                    mpInvRefreshHud();
                } else if (type === 'coop_end' && !CGMP.isHost() && payload) {
                    gameState = STATE_GAMEOVER;
                    score = payload.score || score;
                    wave = payload.wave || wave;
                    CGMP.showResult({
                        outcome: wave >= 3 ? 'coop-win' : 'coop-loss',
                        title: wave >= 3 ? `Defended to Wave ${wave}!` : 'Earth Breached!',
                        subtitle: '2-Ship Co-op Space Invaders',
                        stats: [{ label: 'Team Score', value: score.toLocaleString() }, { label: 'Wave Reached', value: wave }]
                    });
                } else if (type === 'race' && payload) {
                    mpInv.peerScore = payload.score || 0;
                    mpInv.peerWave = payload.wave || 1;
                    mpInvRefreshHud();
                } else if (type === 'race_dead' && payload) {
                    mpInv.peerScore = payload.score || mpInv.peerScore;
                    mpInv.peerWave = payload.wave || mpInv.peerWave;
                    mpInv.peerAlive = false;
                    mpInvRefreshHud();
                    if (!mpInv.localAlive) mpInvShowRaceResult();
                }
            },
            onPeerLeave() {
                if (mpInv.mode === '1v1') {
                    mpInv.peerAlive = false;
                    mpInvRefreshHud();
                    if (!mpInv.localAlive) mpInvShowRaceResult();
                }
            },
            onExit() {
                gameState = STATE_START;
                resetGame();
                gameState = STATE_START;
            }
        });
    }
})();
