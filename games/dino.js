'use strict';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreSpan = document.getElementById('scoreDisplay');
const highSpan = document.getElementById('highDisplay');
const speedSpan = document.getElementById('speedDisplay');
const grazePill = document.getElementById('grazePill');
const grazeSpan = document.getElementById('grazeDisplay');

const editorOverlay = document.getElementById('editorOverlay');
const pauseOverlay = document.getElementById('pauseOverlay');
const helpOverlay = document.getElementById('helpOverlay');
const pixelGrid = document.getElementById('pixelGrid');

// ----- THEME & SHELL SYNC -----
let theme = window.CG ? window.CG.getTheme() : {
    bg: 'stars', mode: 'dark', isLight: false, accent: '#e4572e',
    bg0: '#080d18', bg1: '#101827', bg2: '#172235',
    ink: '#eef3f8', inkMuted: '#a2afc0', line: '#2d405b', motion: 'on'
};

function motionOn() {
    return !theme || theme.motion === 'on';
}

function playSfx(name, opts) {
    if (window.CG) window.CG.sfx(name, opts);
}

// ----- LOGICAL PROJECTION (FULLSCREEN RESPONSIVE) -----
let LOGICAL_W = 1000;
let LOGICAL_H = 440;
let GROUND_Y = 350;
let DINO_X = 76;

// ----- CONSTANTS -----
const GROUND_HEIGHT = 180;
const GRAVITY = 0.65;
const FAST_FALL_GRAVITY = 1.85;
const JUMP_VELOCITY = -12.2;
const CUT_JUMP_FACTOR = 0.45;
const DUCK_HEIGHT = 32;
const RUN_HEIGHT = 64;
const BASE_SPEED = 6;
const MAX_SPEED = 13.5;
const MIN_OBSTACLE_GAP = 200;
const PTERODACTYL_MIN_DISTANCE = 500;
const FIXED_DT = 1000 / 60;
const NIGHT_CYCLE_DISTANCE = 2200;
const NIGHT_TRANSITION_FRAMES = 90;

// ----- STATES -----
const STATE_START = 0;
const STATE_PLAYING = 1;
const STATE_GAMEOVER = 2;
let gameState = STATE_START;

function safeGetStorage(key, fallback = null) {
    try { return localStorage.getItem(key); } catch (e) { return fallback; }
}
function safeSetStorage(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* ignore */ }
}

let score = 0;
let bonusScore = 0;
let highScore = parseInt(safeGetStorage('dino_highscore'), 10) || 0;
highSpan.textContent = highScore;

let frameCount = 0;
let speed = BASE_SPEED;
let distance = 0;
let grazeStreak = 0;
let grazeTimer = 0;
let shakeMag = 0;
let milestoneFlash = 0;
let floatTexts = [];
let stars = [];
let clouds = [];

// ----- FIXED TIMESTEP ENGINE -----
let lastTime = 0;
let accumulator = 0;
let paused = false;
const MAX_FRAME_DELTA = 250;

// ----- DAY / NIGHT SYNCED TO THEME -----
let nightT = 0;
let nightTarget = 0;

function updateDayNight() {
    nightTarget = Math.floor(distance / NIGHT_CYCLE_DISTANCE) % 2 === 1 ? 1 : 0;
    const step = 1 / NIGHT_TRANSITION_FRAMES;
    if (nightT < nightTarget) nightT = Math.min(1, nightT + step);
    else if (nightT > nightTarget) nightT = Math.max(0, nightT - step);
}

function hexToRgb(hex) {
    const clean = (hex || '#080d18').replace('#', '');
    const full = clean.length === 3
        ? clean.split('').map(c => c + c).join('')
        : clean.padEnd(6, '0').slice(0, 6);
    return {
        r: parseInt(full.slice(0, 2), 16) || 0,
        g: parseInt(full.slice(2, 4), 16) || 0,
        b: parseInt(full.slice(4, 6), 16) || 0
    };
}

function mixRgb(a, b, t) {
    const r = Math.round(a.r + (b.r - a.r) * t);
    const g = Math.round(a.g + (b.g - a.g) * t);
    const bl = Math.round(a.b + (b.b - a.b) * t);
    return `rgb(${r}, ${g}, ${bl})`;
}

function getColors() {
    const t = nightT;
    const bg0 = hexToRgb(theme.bg0);
    const bg1 = hexToRgb(theme.bg1);
    const bg2 = hexToRgb(theme.bg2);
    const ink = hexToRgb(theme.ink);
    const muted = hexToRgb(theme.inkMuted);

    if (theme.isLight) {
        const duskTop = { r: 24, g: 30, b: 48 };
        const duskBot = { r: 42, g: 50, b: 74 };
        const duskGround = { r: 22, g: 26, b: 40 };
        const duskSprite = { r: 238, g: 242, b: 248 };
        const duskMuted = { r: 170, g: 184, b: 205 };
        return {
            skyTop: mixRgb(bg0, duskTop, t),
            skyBottom: mixRgb(bg1, duskBot, t),
            ground: mixRgb(bg2, duskGround, t),
            groundLine: mixRgb(ink, duskSprite, t),
            texture: mixRgb(muted, duskMuted, t),
            sprite: mixRgb(ink, duskSprite, t),
            cloud: t > 0.5 ? `rgba(220,230,245,${0.22})` : `rgba(${muted.r},${muted.g},${muted.b},0.22)`,
            textDark: mixRgb(ink, duskSprite, t),
            textMuted: mixRgb(muted, duskMuted, t),
            accent: theme.accent
        };
    }

    const nightSkyTop = { r: Math.max(0, bg0.r - 4), g: Math.max(0, bg0.g - 4), b: Math.min(255, bg0.b + 10) };
    const nightSkyBot = { r: bg1.r + 6, g: bg1.g + 8, b: Math.min(255, bg1.b + 20) };
    const dawnDayTop = { r: Math.min(255, bg1.r + 18), g: Math.min(255, bg1.g + 22), b: Math.min(255, bg1.b + 30) };
    return {
        skyTop: mixRgb(bg0, nightSkyTop, t),
        skyBottom: mixRgb(dawnDayTop, nightSkyBot, t),
        ground: mixRgb(bg1, bg0, t),
        groundLine: mixRgb(ink, { r: 215, g: 228, b: 244 }, t),
        texture: mixRgb(muted, { r: 130, g: 145, b: 170 }, t),
        sprite: mixRgb(ink, { r: 230, g: 240, b: 250 }, t),
        cloud: `rgba(${ink.r}, ${ink.g}, ${ink.b}, ${0.1 + t * 0.08})`,
        textDark: theme.ink,
        textMuted: theme.inkMuted,
        accent: theme.accent
    };
}

// ----- AUDIO (CG.sfx synced to CG.isMuted) -----
const Sound = {
    jump() { playSfx('move'); },
    score(milestone) {
        if (milestone % 500 === 0) playSfx('levelup');
        else playSfx('score');
    },
    graze() {
        if (grazeStreak > 1) playSfx('combo', { step: grazeStreak - 2 });
        else playSfx('pop');
    },
    hit() { playSfx('hit'); playSfx('fail'); }
};

// ----- DINO -----
const dino = {
    y: GROUND_Y - RUN_HEIGHT,
    velocity: 0,
    ducking: false,
    downHeld: false,
    jumpHeld: false,
    isGrounded: true,
    dead: false,
    legFrame: 0,

    reset() {
        this.y = GROUND_Y - RUN_HEIGHT;
        this.velocity = 0;
        this.ducking = false;
        this.downHeld = false;
        this.jumpHeld = false;
        this.isGrounded = true;
        this.legFrame = 0;
        this.dead = false;
    },

    startJump() {
        if (this.isGrounded) {
            this.velocity = JUMP_VELOCITY;
            this.isGrounded = false;
            this.ducking = false;
            this.jumpHeld = true;
            Sound.jump();
            spawnDust(4);
        }
    },

    endJump() {
        this.jumpHeld = false;
        if (this.velocity < 0) {
            this.velocity *= CUT_JUMP_FACTOR;
        }
    },

    duck(on) {
        this.downHeld = on;
        if (on && this.isGrounded) {
            this.ducking = true;
            this.y = GROUND_Y - DUCK_HEIGHT;
        } else if (!on) {
            this.ducking = false;
            if (this.isGrounded) {
                this.y = GROUND_Y - RUN_HEIGHT;
            }
        }
    },

    update() {
        const activeGravity = (!this.isGrounded && this.downHeld) ? FAST_FALL_GRAVITY : GRAVITY;
        this.velocity += activeGravity;
        this.y += this.velocity;

        const groundLevel = this.ducking ? GROUND_Y - DUCK_HEIGHT : GROUND_Y - RUN_HEIGHT;

        if (this.y >= groundLevel) {
            if (!this.isGrounded && this.velocity > 4) {
                spawnDust(5);
            }
            this.y = groundLevel;
            this.velocity = 0;
            this.isGrounded = true;

            if (this.downHeld) {
                this.ducking = true;
                this.y = GROUND_Y - DUCK_HEIGHT;
            }
        } else {
            this.isGrounded = false;
        }

        if (this.y < 0) {
            this.y = 0;
            this.velocity = 0;
        }

        if (gameState === STATE_PLAYING) this.legFrame++;
    },

    getBounds() {
        if (this.ducking) {
            return { x: DINO_X - 20, y: this.y, w: 56, h: DUCK_HEIGHT };
        }
        return { x: DINO_X - 20, y: this.y, w: 56, h: RUN_HEIGHT };
    },

    draw(palette) {
        ctx.save();
        if (this.dead) ctx.globalAlpha = 0.55;

        const shadowW = this.ducking ? 60 : 48;
        const shadowY = GROUND_Y + 3;
        ctx.fillStyle = `rgba(0,0,0,${theme.isLight ? 0.14 : 0.25})`;
        ctx.beginPath();
        ctx.ellipse(DINO_X + 2, shadowY, shadowW / 2, 4, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = palette.sprite;

        if (window.customDinoFrames && (window.customDinoFrames[0].some(Boolean) || window.customDinoFrames[1].some(Boolean))) {
            const pSizeX = 2;
            const pSizeY = this.ducking ? 1 : 2;
            const startX = DINO_X - 16;
            const currentHitboxHeight = this.ducking ? DUCK_HEIGHT : RUN_HEIGHT;

            let bottomMostRow = 0;
            for (let f = 0; f < 2; f++) {
                if (window.customDinoFrames[f]) {
                    for (let i = 0; i < 1024; i++) {
                        if (window.customDinoFrames[f][i]) {
                            const row = Math.floor(i / 32);
                            if (row > bottomMostRow) bottomMostRow = row;
                        }
                    }
                }
            }

            const startY = (this.y + currentHitboxHeight) - ((bottomMostRow + 1) * pSizeY);
            let frameIndex = 0;
            if (this.isGrounded && !this.ducking && gameState === STATE_PLAYING) {
                frameIndex = Math.floor(this.legFrame / 5) % 2;
            }
            const activeFrame = window.customDinoFrames[frameIndex].some(Boolean)
                ? window.customDinoFrames[frameIndex]
                : window.customDinoFrames[0];

            for (let i = 0; i < 1024; i++) {
                if (activeFrame[i]) {
                    const col = i % 32;
                    const row = Math.floor(i / 32);
                    ctx.fillRect(startX + col * pSizeX, startY + row * pSizeY, pSizeX, pSizeY);
                }
            }
            ctx.restore();
            return;
        }

        const x = DINO_X - 18;
        const y = this.ducking ? this.y + DUCK_HEIGHT - 28 : this.y + RUN_HEIGHT - 46;

        if (this.ducking) {
            ctx.fillRect(x - 14, y + 10, 14, 4);
            ctx.fillRect(x - 8, y + 14, 10, 4);
            ctx.fillRect(x - 2, y + 6, 36, 14);
            ctx.fillRect(x + 30, y + 2, 22, 12);
            ctx.fillRect(x + 42, y + 10, 10, 3);
            ctx.fillStyle = palette.accent;
            ctx.fillRect(x + 38, y + 4, 3, 3);
            ctx.fillStyle = palette.sprite;
            const legStep = Math.floor(this.legFrame / 4) % 2 === 0;
            ctx.fillRect(x + 8, y + 20, 6, 8);
            ctx.fillRect(x + 24, y + 20, 6, 8);
            if (legStep) ctx.fillRect(x + 4, y + 26, 8, 2);
            else ctx.fillRect(x + 20, y + 26, 8, 2);
        } else {
            ctx.fillRect(x + 28, y + 0, 28, 12);
            ctx.fillRect(x + 26, y + 15, 18, 4);
            ctx.fillRect(x + 42, y + 4, 4, 3);
            ctx.fillStyle = palette.accent;
            ctx.fillRect(x + 38, y + 3, 4, 4);
            ctx.fillStyle = palette.sprite;
            ctx.fillRect(x + 10, y + 10, 28, 22);
            ctx.fillRect(x - 2, y + 14, 12, 10);
            ctx.fillRect(x - 10, y + 18, 8, 8);
            ctx.fillRect(x - 16, y + 22, 6, 5);
            ctx.fillRect(x + 38, y + 18, 8, 5);
            ctx.fillRect(x + 36, y + 20, 2, 6);
            if (!this.isGrounded) {
                ctx.fillRect(x + 12, y + 32, 7, 8);
                ctx.fillRect(x + 22, y + 32, 7, 6);
            } else {
                const legStep = Math.floor(this.legFrame / 4) % 2 === 0;
                if (legStep) {
                    ctx.fillRect(x + 12, y + 32, 7, 10);
                    ctx.fillRect(x + 10, y + 42, 12, 4);
                    ctx.fillRect(x + 24, y + 32, 7, 5);
                    ctx.fillRect(x + 28, y + 37, 5, 5);
                } else {
                    ctx.fillRect(x + 12, y + 32, 7, 5);
                    ctx.fillRect(x + 10, y + 37, 5, 5);
                    ctx.fillRect(x + 24, y + 32, 7, 10);
                    ctx.fillRect(x + 22, y + 42, 12, 4);
                }
            }
        }
        ctx.restore();
    }
};

// ----- DUST & BURST PARTICLES (MOTION-GATED) -----
let dustParticles = [];

function spawnDust(count, xPos = DINO_X, yPos = GROUND_Y - 4, color = null) {
    if (!motionOn()) return;
    for (let i = 0; i < count; i++) {
        dustParticles.push({
            x: xPos + (Math.random() - 0.5) * 20,
            y: yPos - Math.random() * 6,
            vx: -speed * 0.25 + (Math.random() - 0.5) * 2.5,
            vy: -Math.random() * 2.2 - 0.4,
            size: 2.5 + Math.random() * 3.5,
            life: 1,
            decay: 0.03 + Math.random() * 0.03,
            color: color
        });
    }
}

function spawnBurst(xPos, yPos, count, color) {
    if (!motionOn()) return;
    for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.5 + Math.random() * 4;
        dustParticles.push({
            x: xPos,
            y: yPos,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 0.8,
            size: 2.5 + Math.random() * 3,
            life: 1,
            decay: 0.028 + Math.random() * 0.02,
            color: color || theme.accent
        });
    }
}

function updateDust() {
    for (let i = dustParticles.length - 1; i >= 0; i--) {
        const p = dustParticles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.08;
        p.life -= p.decay;
        if (p.life <= 0) dustParticles.splice(i, 1);
    }
    for (let i = floatTexts.length - 1; i >= 0; i--) {
        const ft = floatTexts[i];
        ft.y += ft.vy;
        ft.life--;
        if (ft.life <= 0) floatTexts.splice(i, 1);
    }
}

function drawDust(palette) {
    dustParticles.forEach(p => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life * 0.75);
        ctx.fillStyle = p.color || palette.texture;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.5, p.size * p.life), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    });
    floatTexts.forEach(ft => {
        ctx.save();
        ctx.globalAlpha = Math.min(1, ft.life / 18);
        ctx.fillStyle = ft.color || theme.accent;
        ctx.font = '800 16px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
    });
}

// ----- MULTIPLAYER STATE (declared before any boot calls to avoid TDZ) -----
const MP_GHOST_COLORS = ['#38bdf8', '#f59e0b', '#e879f9', '#4ade80'];
const MP_SPAWN_OFFSET = 960;
const mpDino = {
    mode: '1v1',
    rng: null,
    localId: 'local',
    playerCount: 1,
    players: {},
    coopTarget: 1000,
    ended: false
};

function mpIsActive() {
    return Boolean(window.CGMP && CGMP.isActive());
}

function mpRand() {
    return (mpIsActive() && mpDino.rng) ? mpDino.rng() : Math.random();
}

// ----- OBSTACLES -----
let obstacles = [];
let spawnTimer = 0;

function spawnObstacle() {
    const r = mpRand();
    let type, w, h, y;
    const pterodactylUnlocked = distance > PTERODACTYL_MIN_DISTANCE;

    if (!pterodactylUnlocked) {
        if (r < 0.55) {
            type = 'small-cactus'; w = 16; h = 32; y = GROUND_Y - h;
        } else {
            type = 'large-cactus'; w = 24; h = 48; y = GROUND_Y - h;
        }
    } else {
        if (r < 0.44) {
            type = 'small-cactus'; w = 16; h = 32; y = GROUND_Y - h;
        } else if (r < 0.74) {
            type = 'large-cactus'; w = 24; h = 48; y = GROUND_Y - h;
        } else {
            type = 'pterodactyl'; w = 40; h = 26;
            const alt = mpRand();
            if (alt < 0.42) y = GROUND_Y - 56;
            else if (alt < 0.74) y = GROUND_Y - 88;
            else y = GROUND_Y - 128;
        }
    }
    const spawnX = mpIsActive() ? (DINO_X + MP_SPAWN_OFFSET) : (LOGICAL_W + 24);
    obstacles.push({ type, x: spawnX, w, h, y, passed: false, minGap: Infinity });
}

function updateObstacles() {
    spawnTimer--;
    if (spawnTimer <= 0) {
        const spawnX = mpIsActive() ? (DINO_X + MP_SPAWN_OFFSET) : (LOGICAL_W + 24);
        const lastX = obstacles.length > 0 ? obstacles[obstacles.length - 1].x : -Infinity;
        if (spawnX - lastX >= MIN_OBSTACLE_GAP) {
            spawnObstacle();
        }
        const gapFrames = Math.floor((52 + mpRand() * 52) * (BASE_SPEED / speed));
        spawnTimer = Math.max(32, Math.min(108, gapFrames));
    }

    const db = dino.getBounds();
    const dinoRight = db.x + db.w;
    const dinoBottom = db.y + db.h;

    for (let i = obstacles.length - 1; i >= 0; i--) {
        const o = obstacles[i];
        o.x -= speed;

        // Track vertical clearance while overlapping horizontally for near-miss graze
        if (o.x < dinoRight + 10 && o.x + o.w > db.x - 10) {
            const vGap = o.y >= dinoBottom ? o.y - dinoBottom : (db.y >= o.y + o.h ? db.y - (o.y + o.h) : 0);
            if (vGap < o.minGap) o.minGap = vGap;
        }

        // Check passed obstacle for near-miss graze bonus
        if (!o.passed && o.x + o.w < db.x) {
            o.passed = true;
            if (o.minGap > 0 && o.minGap <= 26) {
                grazeStreak = Math.min(8, grazeStreak + 1);
                grazeTimer = 240;
                const pts = 15 * grazeStreak;
                bonusScore += pts;
                Sound.graze();
                spawnBurst(DINO_X, db.y + db.h * 0.5, 8, theme.accent);
                floatTexts.push({
                    x: DINO_X + 20,
                    y: db.y - 12,
                    vy: -1.1,
                    life: 44,
                    text: grazeStreak > 1 ? `GRAZE x${grazeStreak} +${pts}` : `GRAZE +${pts}`,
                    color: theme.accent
                });
            }
        }

        if (o.x + o.w < -20) obstacles.splice(i, 1);
    }
}

function checkCollision() {
    const db = dino.getBounds();
    for (const o of obstacles) {
        const d = { x: db.x + 5, y: db.y + 4, w: db.w - 10, h: db.h - 8 };
        const ob = { x: o.x + 4, y: o.y + 4, w: o.w - 8, h: o.h - 8 };
        if (d.x < ob.x + ob.w && d.x + d.w > ob.x && d.y < ob.y + ob.h && d.y + d.h > ob.y) {
            return true;
        }
    }
    return false;
}

function drawObstacles(palette) {
    obstacles.forEach(o => {
        ctx.fillStyle = palette.sprite;
        if (o.type === 'small-cactus') {
            ctx.fillRect(o.x + 4, o.y, 8, o.h);
            ctx.fillRect(o.x, o.y + 8, 4, 12);
            ctx.fillRect(o.x - 2, o.y + 6, 4, 4);
            ctx.fillRect(o.x + 12, o.y + 12, 4, 10);
            ctx.fillRect(o.x + 14, o.y + 10, 4, 4);
        } else if (o.type === 'large-cactus') {
            ctx.fillRect(o.x + 6, o.y, 12, o.h);
            ctx.fillRect(o.x, o.y + 10, 6, 16);
            ctx.fillRect(o.x - 2, o.y + 6, 4, 6);
            ctx.fillRect(o.x + 18, o.y + 14, 6, 14);
            ctx.fillRect(o.x + 20, o.y + 10, 4, 6);
            ctx.fillRect(o.x + 2, o.y + 4, 4, 8);
            ctx.fillRect(o.x + 4, o.y, 4, 6);
        } else if (o.type === 'pterodactyl') {
            ctx.fillRect(o.x + 8, o.y + 8, 20, 10);
            ctx.fillRect(o.x + 26, o.y + 4, 10, 8);
            ctx.fillRect(o.x + 34, o.y + 6, 6, 3);
            ctx.fillStyle = palette.accent;
            ctx.fillRect(o.x + 30, o.y + 5, 3, 3);
            ctx.fillStyle = palette.sprite;
            const flap = Math.floor(frameCount / 8) % 2 === 0;
            if (flap) {
                ctx.fillRect(o.x + 4, o.y, 14, 6);
                ctx.fillRect(o.x + 2, o.y - 4, 8, 6);
            } else {
                ctx.fillRect(o.x + 4, o.y + 14, 14, 6);
                ctx.fillRect(o.x + 2, o.y + 18, 8, 6);
            }
        }
    });
}

// ----- GROUND & SCENERY -----
let groundOffset = 0;

function drawGround(palette) {
    ctx.fillStyle = palette.groundLine;
    ctx.fillRect(0, GROUND_Y, LOGICAL_W, 3);

    ctx.fillStyle = palette.ground;
    ctx.fillRect(0, GROUND_Y + 3, LOGICAL_W, LOGICAL_H - GROUND_Y);

    ctx.fillStyle = palette.texture;
    const dashW = 24;
    const gap = 20;
    const total = dashW + gap;
    const offset = -(groundOffset % total);
    for (let x = offset; x < LOGICAL_W; x += total) {
        ctx.fillRect(x, GROUND_Y + 12, dashW, 3);
        ctx.fillRect(x + 12, GROUND_Y + 24, 6, 2);
    }
}

function initScenery() {
    clouds = [];
    for (let i = 0; i < 6; i++) {
        clouds.push({
            x: Math.random() * LOGICAL_W,
            y: 48 + Math.random() * Math.max(60, GROUND_Y * 0.36),
            w: 42 + Math.random() * 34,
            speed: Math.random() * 0.35 + 0.2
        });
    }
    stars = [];
    for (let i = 0; i < 42; i++) {
        stars.push({
            x: Math.random() * LOGICAL_W,
            y: 20 + Math.random() * Math.max(80, GROUND_Y * 0.55),
            size: Math.random() * 2 + 1,
            twinkle: Math.random() * Math.PI * 2
        });
    }
}

function drawClouds(palette) {
    clouds.forEach(c => {
        c.x -= c.speed * (speed / BASE_SPEED);
        if (c.x + c.w * 1.5 < 0) {
            c.x = LOGICAL_W + c.w;
            c.y = 48 + Math.random() * Math.max(60, GROUND_Y * 0.36);
        }
        ctx.fillStyle = palette.cloud;
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, c.w * 0.4, 10, 0, 0, Math.PI * 2);
        ctx.ellipse(c.x - c.w * 0.25, c.y + 4, c.w * 0.3, 8, 0, 0, Math.PI * 2);
        ctx.ellipse(c.x + c.w * 0.25, c.y + 3, c.w * 0.3, 9, 0, 0, Math.PI * 2);
        ctx.fill();
    });
}

function drawStars(palette) {
    const baseVis = theme.isLight ? nightT : Math.max(0.35, nightT);
    if (baseVis <= 0.02) return;
    stars.forEach(s => {
        const tw = motionOn() ? (0.5 + 0.5 * Math.sin(frameCount * 0.05 + s.twinkle)) : 0.75;
        ctx.save();
        ctx.globalAlpha = baseVis * tw * 0.65;
        ctx.fillStyle = palette.sprite;
        ctx.fillRect(s.x, s.y, s.size, s.size);
        ctx.restore();
    });
}

function drawMoon(palette) {
    if (nightT <= 0.02) return;
    const moonX = LOGICAL_W - 110;
    const moonY = Math.max(76, GROUND_Y * 0.22);
    const moonR = 20;
    ctx.save();
    ctx.globalAlpha = nightT * 0.9;
    ctx.fillStyle = palette.sprite;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = palette.skyTop;
    ctx.beginPath();
    ctx.arc(moonX + 7, moonY - 4, moonR - 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

// ----- UI OVERLAYS ON CANVAS -----
function drawUI(palette) {
    ctx.textAlign = 'center';
    if (gameState === STATE_START) {
        const cy = Math.max(120, GROUND_Y * 0.44);
        ctx.font = '700 32px "Inknut Antiqua", Georgia, serif';
        ctx.fillStyle = palette.textDark;
        ctx.fillText('CHROME DINO', LOGICAL_W / 2, cy);
        ctx.font = '600 15px Inter, sans-serif';
        ctx.fillStyle = palette.textMuted;
        ctx.fillText('Press Space / Tap to start running', LOGICAL_W / 2, cy + 34);
    } else if (gameState === STATE_GAMEOVER) {
        const cardW = Math.min(310, LOGICAL_W - 40);
        const cardH = 152;
        const cx = LOGICAL_W / 2 - cardW / 2;
        const cy = Math.max(76, GROUND_Y * 0.42 - cardH / 2);

        ctx.save();
        ctx.fillStyle = theme.bg1;
        ctx.strokeStyle = theme.line;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(cx, cy, cardW, cardH, 12);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ef4444';
        ctx.font = '700 24px "Inknut Antiqua", Georgia, serif';
        ctx.fillText('GAME OVER', LOGICAL_W / 2, cy + 40);

        ctx.fillStyle = theme.ink;
        ctx.font = '700 17px "JetBrains Mono", monospace';
        ctx.fillText(`SCORE ${score}  •  BEST ${highScore}`, LOGICAL_W / 2, cy + 78);

        ctx.fillStyle = theme.accent;
        ctx.font = '700 13px Inter, sans-serif';
        ctx.fillText(mpIsActive() ? 'Crashed — waiting for other runners…' : 'Space / Tap to run again', LOGICAL_W / 2, cy + 118);
        ctx.restore();
    }

    if (milestoneFlash > 0 && motionOn()) {
        ctx.save();
        ctx.globalAlpha = (milestoneFlash / 24) * 0.14;
        ctx.fillStyle = theme.accent;
        ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
        ctx.restore();
    }
}

// ----- FULLSCREEN DPR-AWARE SCALING ENGINE -----
function resizeCanvas() {
    const vw = Math.max(1, window.innerWidth);
    const vh = Math.max(1, window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const prevGroundY = GROUND_Y;
    if (vw >= 760) {
        LOGICAL_H = 440;
        LOGICAL_W = Math.max(760, Math.round(LOGICAL_H * (vw / vh)));
        GROUND_Y = Math.round(LOGICAL_H * 0.78);
        DINO_X = Math.max(74, Math.round(LOGICAL_W * 0.08));
    } else {
        LOGICAL_W = 640;
        LOGICAL_H = Math.max(520, Math.round(LOGICAL_W * (vh / vw)));
        GROUND_Y = Math.round(LOGICAL_H * 0.64);
        DINO_X = 72;
    }

    const deltaGround = GROUND_Y - prevGroundY;
    if (dino && deltaGround !== 0) {
        dino.y += deltaGround;
        obstacles.forEach(o => { o.y += deltaGround; });
    }

    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    canvas.style.width = `${vw}px`;
    canvas.style.height = `${vh}px`;

    const scaleX = (vw * dpr) / LOGICAL_W;
    const scaleY = (vh * dpr) / LOGICAL_H;
    ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

    if (!clouds.length) initScenery();
}

function updateHUD() {
    scoreSpan.textContent = score;
    highSpan.textContent = highScore;
    speedSpan.textContent = `${(speed / BASE_SPEED).toFixed(1)}x`;
    if (grazeStreak > 0 && grazeTimer > 0) {
        grazePill.style.display = 'inline-flex';
        grazeSpan.textContent = `x${grazeStreak}`;
    } else {
        grazePill.style.display = 'none';
    }
}

// ----- GAME CONTROL -----
function handleInputStart() {
    if (paused) return;
    if (gameState === STATE_START) {
        gameState = STATE_PLAYING;
        dino.startJump();
    } else if (gameState === STATE_PLAYING) {
        dino.startJump();
    } else if (gameState === STATE_GAMEOVER) {
        if (mpIsActive()) return;
        resetGame();
        gameState = STATE_PLAYING;
        dino.startJump();
    }
}

function gameOver() {
    if (gameState === STATE_PLAYING) {
        gameState = STATE_GAMEOVER;
        dino.dead = true;
        Sound.hit();
        if (motionOn()) {
            shakeMag = 10;
            spawnBurst(DINO_X + 10, dino.y + 24, 18, '#ef4444');
        }
        if (mpIsActive()) {
            const me = mpDino.players[mpDino.localId];
            if (me) {
                me.score = score;
                me.distance = Math.round(distance);
                me.alive = false;
            }
            CGMP.send('dead', { score, distance: Math.round(distance) });
            mpDinoRefreshHud();
            mpDinoCheckEnd();
        } else if (score > highScore) {
            highScore = score;
            safeSetStorage('dino_highscore', String(highScore));
            if (window.CG) window.CG.toast(`New Best: ${highScore}!`, 'fa-trophy');
        }
        updateHUD();
    }
}

function setPaused(val) {
    if (mpIsActive() && val) return;
    if (gameState !== STATE_PLAYING && val) return;
    paused = Boolean(val);
    pauseOverlay.classList.toggle('open', paused);
    const pBtn = document.getElementById('pauseBtn');
    if (pBtn) pBtn.classList.toggle('active', paused);
    if (!paused) {
        lastTime = performance.now();
        accumulator = 0;
    }
}

function openHelp(open) {
    helpOverlay.classList.toggle('open', open);
    if (!mpIsActive() && open && gameState === STATE_PLAYING && !paused) {
        setPaused(true);
    }
}

// ----- PHYSICS STEP -----
let lastMilestone = 0;
function physicsStep() {
    frameCount++;
    distance += speed;
    speed = Math.min(MAX_SPEED, BASE_SPEED + Math.floor(distance / 950) * 0.25);

    if (grazeTimer > 0) {
        grazeTimer--;
        if (grazeTimer === 0) grazeStreak = 0;
    }
    if (milestoneFlash > 0) milestoneFlash--;
    if (shakeMag > 0.2) shakeMag *= 0.84;
    else shakeMag = 0;

    const newScore = Math.floor(distance / 10) + bonusScore;
    if (newScore > score) {
        score = newScore;
        const currMilestone = Math.floor(score / 100) * 100;
        if (currMilestone > 0 && currMilestone > lastMilestone) {
            lastMilestone = currMilestone;
            Sound.score(currMilestone);
            milestoneFlash = 24;
            const isMajor = currMilestone % 500 === 0;
            spawnBurst(DINO_X + 20, dino.y, isMajor ? 22 : 12, theme.accent);
            floatTexts.push({
                x: LOGICAL_W / 2,
                y: Math.max(90, GROUND_Y * 0.35),
                vy: -0.6,
                life: 55,
                text: isMajor ? `★ ${currMilestone} PTS! ★` : `${currMilestone} PTS`,
                color: theme.accent
            });
        }
    }

    groundOffset += speed;
    updateDayNight();
    dino.update();
    updateObstacles();
    updateDust();
    updateHUD();
    if (checkCollision()) {
        gameOver();
    } else if (mpIsActive()) {
        const me = mpDino.players[mpDino.localId];
        if (me) {
            me.score = score;
            me.distance = Math.round(distance);
            me.alive = true;
        }
        if (frameCount % 3 === 0) {
            const h = dino.ducking ? DUCK_HEIGHT : RUN_HEIGHT;
            const yOff = Math.max(0, Math.round(GROUND_Y - (dino.y + h)));
            CGMP.send('ghost', {
                yOff,
                ducking: dino.ducking,
                legFrame: dino.legFrame,
                score,
                distance: Math.round(distance),
                alive: true
            });
            mpDinoRefreshHud();
        }
        if (mpDino.mode === 'coop' && !mpDino.ended) {
            const total = mpDinoTeamTotal();
            if (total >= mpDino.coopTarget) {
                mpDino.ended = true;
                gameState = STATE_GAMEOVER;
                CGMP.send('coop_win', { total });
                mpDinoShowCoopResult(true, total);
            }
        }
    }
}

function drawMpGhostDinos() {
    if (!mpIsActive()) return;
    const peers = Object.values(mpDino.players).filter(p => p.id !== mpDino.localId && p.alive);
    peers.forEach((p) => {
        const h = p.ducking ? DUCK_HEIGHT : RUN_HEIGHT;
        const gy = GROUND_Y - h - (p.yOff || 0);
        const gx = DINO_X - 18;
        const y = p.ducking ? gy + DUCK_HEIGHT - 28 : gy + RUN_HEIGHT - 46;
        ctx.save();
        ctx.globalAlpha = 0.48;
        ctx.fillStyle = p.color;
        if (p.ducking) {
            ctx.fillRect(gx - 14, y + 10, 14, 4);
            ctx.fillRect(gx - 8, y + 14, 10, 4);
            ctx.fillRect(gx - 2, y + 6, 36, 14);
            ctx.fillRect(gx + 30, y + 2, 22, 12);
            ctx.fillRect(gx + 42, y + 10, 10, 3);
            ctx.fillRect(gx + 8, y + 20, 6, 8);
            ctx.fillRect(gx + 24, y + 20, 6, 8);
        } else {
            ctx.fillRect(gx + 28, y + 0, 28, 12);
            ctx.fillRect(gx + 26, y + 15, 18, 4);
            ctx.fillRect(gx + 10, y + 10, 28, 22);
            ctx.fillRect(gx - 2, y + 14, 12, 10);
            ctx.fillRect(gx - 10, y + 18, 8, 8);
            ctx.fillRect(gx - 16, y + 22, 6, 5);
            ctx.fillRect(gx + 38, y + 18, 8, 5);
            const legStep = Math.floor((p.legFrame || 0) / 4) % 2 === 0;
            ctx.fillRect(gx + 12, y + 32, 7, legStep ? 10 : 5);
            ctx.fillRect(gx + 24, y + 32, 7, legStep ? 5 : 10);
        }
        ctx.globalAlpha = 0.9;
        ctx.font = '700 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = p.color;
        ctx.fillText(String(p.name || 'Rival').slice(0, 10), DINO_X + 8, gy - 8);
        ctx.restore();
    });
}

// ----- RENDER -----
function render() {
    const palette = getColors();

    ctx.save();
    if (shakeMag > 0 && motionOn()) {
        ctx.translate((Math.random() - 0.5) * shakeMag, (Math.random() - 0.5) * shakeMag);
    }

    const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    skyGrad.addColorStop(0, palette.skyTop);
    skyGrad.addColorStop(1, palette.skyBottom);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(-16, -16, LOGICAL_W + 32, LOGICAL_H + 32);

    drawStars(palette);
    drawMoon(palette);
    drawClouds(palette);
    drawGround(palette);
    drawObstacles(palette);
    drawDust(palette);
    drawMpGhostDinos();
    dino.draw(palette);
    drawUI(palette);

    ctx.restore();
}

// ----- EVENT LISTENERS -----
window.addEventListener('resize', resizeCanvas);

function anyModalOpen() {
    return editorOverlay.classList.contains('open') ||
        pauseOverlay.classList.contains('open') ||
        helpOverlay.classList.contains('open');
}

window.addEventListener('keydown', (e) => {
    if (document.querySelector('.cgmp-overlay.open')) return;
    const activeTag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
    if (editorOverlay.classList.contains('open')) {
        if (e.key === 'Escape') closeEditor();
        return;
    }
    if (helpOverlay.classList.contains('open')) {
        if (e.key === 'Escape') openHelp(false);
        return;
    }

    if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        const pop = document.getElementById('cg-theme-popover');
        if (e.key === 'Escape' && pop && pop.classList.contains('open')) return;
        if (!mpIsActive() && gameState === STATE_PLAYING) {
            e.preventDefault();
            setPaused(!paused);
        }
        return;
    }

    if (paused) return;

    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (!e.repeat) handleInputStart();
    }
    if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        dino.duck(true);
    }
});

window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        dino.endJump();
    }
    if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        dino.duck(false);
    }
});

window.addEventListener('blur', () => {
    dino.endJump();
    dino.duck(false);
});

// ----- TOUCH & POINTER CONTROLS (Left-half Duck / Right-half Jump + Swipe) -----
let touchStartY = 0;
let activeTouchSide = null;

canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (anyModalOpen() || paused) return;

    const t = e.touches[0];
    if (t) touchStartY = t.clientY;

    if (gameState === STATE_START || gameState === STATE_GAMEOVER) {
        handleInputStart();
        activeTouchSide = 'right';
        return;
    }

    if (t && t.clientX < window.innerWidth * 0.44) {
        activeTouchSide = 'left';
        dino.duck(true);
    } else {
        activeTouchSide = 'right';
        dino.startJump();
    }
}, { passive: false });

canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    if (anyModalOpen() || paused || e.touches.length === 0) return;
    const diffY = e.touches[0].clientY - touchStartY;
    if (diffY > 28) dino.duck(true);
}, { passive: false });

canvas.addEventListener('touchend', (e) => {
    e.preventDefault();
    if (activeTouchSide === 'left') dino.duck(false);
    else dino.endJump();
    if (e.touches.length === 0) {
        dino.duck(false);
        activeTouchSide = null;
    }
}, { passive: false });

canvas.addEventListener('mousedown', (e) => {
    if (anyModalOpen() || paused) return;
    if (e.button !== 0) return;
    handleInputStart();
});

canvas.addEventListener('mouseup', () => {
    dino.endJump();
    dino.duck(false);
});

document.addEventListener('visibilitychange', () => {
    if (mpIsActive()) return;
    if (document.hidden && gameState === STATE_PLAYING && !paused) {
        setPaused(true);
    }
});

// ----- MAIN LOOP -----
function gameLoop(now) {
    requestAnimationFrame(gameLoop);

    if (paused) {
        lastTime = now;
        render();
        return;
    }
    if (!lastTime) lastTime = now;

    let delta = now - lastTime;
    lastTime = now;
    if (delta > MAX_FRAME_DELTA) delta = MAX_FRAME_DELTA;

    accumulator += delta;
    while (accumulator >= FIXED_DT) {
        if (gameState === STATE_PLAYING) {
            physicsStep();
        } else {
            frameCount++;
            if (shakeMag > 0.2) shakeMag *= 0.84;
            else shakeMag = 0;
            updateDust();
        }
        accumulator -= FIXED_DT;
    }

    render();
}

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

// ----- 32x32 PIXEL EDITOR + PRESET SKINS -----
let savedCustomFrames = null;
try { savedCustomFrames = JSON.parse(safeGetStorage('dino_custom_frames')); } catch (e) { savedCustomFrames = null; }
window.customDinoFrames = Array.isArray(savedCustomFrames) && savedCustomFrames.length === 2
    ? savedCustomFrames
    : [new Array(1024).fill(false), new Array(1024).fill(false)];

function makePresetFrames(kind) {
    const f0 = new Array(1024).fill(false);
    const f1 = new Array(1024).fill(false);
    const paintRect = (arr, x0, y0, w, h, val = true) => {
        for (let y = y0; y < y0 + h; y++) {
            for (let x = x0; x < x0 + w; x++) {
                if (x >= 0 && x < 32 && y >= 0 && y < 32) arr[y * 32 + x] = val;
            }
        }
    };
    const clone = arr => arr.slice();

    if (kind === 'classic') {
        // Classic T-Rex silhouette in 32x32
        paintRect(f0, 14, 4, 12, 7);
        paintRect(f0, 18, 6, 2, 2, false); // eye
        paintRect(f0, 14, 12, 9, 2); // jaw
        paintRect(f0, 8, 11, 11, 11); // torso
        paintRect(f0, 4, 14, 4, 6); // tail
        paintRect(f0, 2, 12, 3, 4);
        paintRect(f0, 19, 15, 4, 2); // arm
        paintRect(f0, 22, 15, 1, 4);
        f1.splice(0, 1024, ...clone(f0));
        // Legs frame 0
        paintRect(f0, 9, 22, 3, 7); paintRect(f0, 9, 28, 5, 2);
        paintRect(f0, 15, 22, 3, 4); paintRect(f0, 16, 25, 3, 2);
        // Legs frame 1
        paintRect(f1, 9, 22, 3, 4); paintRect(f1, 10, 25, 3, 2);
        paintRect(f1, 15, 22, 3, 7); paintRect(f1, 15, 28, 5, 2);
    } else if (kind === 'cyber') {
        // Mecha Cyber Dino with glowing visor & jet dorsal fins
        paintRect(f0, 13, 3, 14, 8);
        paintRect(f0, 18, 5, 8, 2, false); // visor cutout
        paintRect(f0, 15, 12, 10, 2);
        paintRect(f0, 7, 10, 12, 12);
        paintRect(f0, 9, 7, 3, 3); // dorsal fin 1
        paintRect(f0, 13, 8, 3, 2); // dorsal fin 2
        paintRect(f0, 2, 13, 5, 4); // tail blade
        paintRect(f0, 19, 15, 5, 2);
        f1.splice(0, 1024, ...clone(f0));
        paintRect(f0, 9, 22, 4, 7); paintRect(f0, 9, 28, 6, 2);
        paintRect(f0, 15, 22, 3, 4);
        paintRect(f1, 9, 22, 3, 4);
        paintRect(f1, 14, 22, 4, 7); paintRect(f1, 14, 28, 6, 2);
    } else if (kind === 'ghost') {
        // Spooky Floating Ghost Runner
        paintRect(f0, 10, 5, 12, 16);
        paintRect(f0, 12, 3, 8, 2);
        paintRect(f0, 8, 8, 16, 13);
        paintRect(f0, 12, 10, 3, 3, false); // left eye
        paintRect(f0, 18, 10, 3, 3, false); // right eye
        paintRect(f0, 14, 15, 4, 2, false); // mouth
        f1.splice(0, 1024, ...clone(f0));
        // Wavy bottom tendrils alternating
        paintRect(f0, 8, 21, 3, 4); paintRect(f0, 14, 21, 4, 5); paintRect(f0, 21, 21, 3, 4);
        paintRect(f1, 10, 21, 3, 5); paintRect(f1, 16, 21, 4, 4); paintRect(f1, 22, 21, 2, 5);
    }
    return [f0, f1];
}

let isDrawing = false;
let currentFrame = 0;
let currentTool = 'brush';

function buildGrid() {
    pixelGrid.innerHTML = '';
    const frameData = window.customDinoFrames[currentFrame];
    for (let i = 0; i < 1024; i++) {
        const div = document.createElement('div');
        div.className = 'pixel' + (frameData[i] ? ' active' : '');
        div.dataset.idx = String(i);
        div.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            isDrawing = true;
            togglePixel(div, i, currentTool === 'brush');
        });
        div.addEventListener('pointerenter', () => {
            if (isDrawing) togglePixel(div, i, currentTool === 'brush');
        });
        pixelGrid.appendChild(div);
    }
}

pixelGrid.addEventListener('pointermove', (e) => {
    if (!isDrawing) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (el && el.classList && el.classList.contains('pixel') && el.dataset.idx !== undefined) {
        togglePixel(el, parseInt(el.dataset.idx, 10), currentTool === 'brush');
    }
});

function togglePixel(div, index, forceState) {
    window.customDinoFrames[currentFrame][index] = forceState;
    div.classList.toggle('active', forceState);
}

document.addEventListener('pointerup', () => { isDrawing = false; });
pixelGrid.addEventListener('pointerleave', () => { isDrawing = false; });

document.getElementById('btnFrame0').addEventListener('click', () => {
    currentFrame = 0;
    document.getElementById('btnFrame0').classList.add('active');
    document.getElementById('btnFrame1').classList.remove('active');
    buildGrid();
    playSfx('click');
});

document.getElementById('btnFrame1').addEventListener('click', () => {
    currentFrame = 1;
    document.getElementById('btnFrame1').classList.add('active');
    document.getElementById('btnFrame0').classList.remove('active');
    buildGrid();
    playSfx('click');
});

document.getElementById('btnCopy').addEventListener('click', () => {
    const targetFrame = currentFrame === 0 ? 1 : 0;
    window.customDinoFrames[targetFrame] = [...window.customDinoFrames[currentFrame]];
    playSfx('pop');
    if (window.CG) window.CG.toast(`Copied Frame ${currentFrame + 1} → Frame ${targetFrame + 1}`);
});

document.getElementById('btnBrush').addEventListener('click', () => {
    currentTool = 'brush';
    document.getElementById('btnBrush').classList.add('active');
    document.getElementById('btnEraser').classList.remove('active');
});

document.getElementById('btnEraser').addEventListener('click', () => {
    currentTool = 'eraser';
    document.getElementById('btnEraser').classList.add('active');
    document.getElementById('btnBrush').classList.remove('active');
});

document.getElementById('clearDinoBtn').addEventListener('click', () => {
    window.customDinoFrames[currentFrame] = new Array(1024).fill(false);
    buildGrid();
    playSfx('click');
});

document.getElementById('presetClassicBtn').addEventListener('click', () => {
    window.customDinoFrames = makePresetFrames('classic');
    buildGrid();
    playSfx('pop');
});
document.getElementById('presetCyberBtn').addEventListener('click', () => {
    window.customDinoFrames = makePresetFrames('cyber');
    buildGrid();
    playSfx('pop');
});
document.getElementById('presetGhostBtn').addEventListener('click', () => {
    window.customDinoFrames = makePresetFrames('ghost');
    buildGrid();
    playSfx('pop');
});

function openEditor() {
    if (mpIsActive()) {
        if (window.CG) window.CG.toast('Finish multiplayer match before editing skin');
        return;
    }
    buildGrid();
    editorOverlay.classList.add('open');
    paused = true;
    playSfx('open');
}

function closeEditor() {
    editorOverlay.classList.remove('open');
    lastTime = performance.now();
    accumulator = 0;
    paused = pauseOverlay.classList.contains('open');
    playSfx('close');
}

document.getElementById('closeEditorBtn').addEventListener('click', closeEditor);

document.getElementById('saveDinoBtn').addEventListener('click', () => {
    safeSetStorage('dino_custom_frames', JSON.stringify(window.customDinoFrames));
    editorOverlay.classList.remove('open');
    if (gameState === STATE_GAMEOVER) resetGame();
    gameState = STATE_PLAYING;
    lastTime = performance.now();
    accumulator = 0;
    paused = false;
    dino.startJump();
    playSfx('score');
});

// Pause & Help Modal Listeners
document.getElementById('resumeBtn').addEventListener('click', () => setPaused(false));
document.getElementById('restartPauseBtn').addEventListener('click', () => {
    if (mpIsActive()) return;
    setPaused(false);
    resetGame();
    gameState = STATE_PLAYING;
});
document.getElementById('pauseOpenEditorBtn').addEventListener('click', () => {
    pauseOverlay.classList.remove('open');
    openEditor();
});
document.getElementById('closeHelpBtn').addEventListener('click', () => openHelp(false));
document.getElementById('helpDoneBtn').addEventListener('click', () => openHelp(false));

function resetGame() {
    dino.reset();
    obstacles = [];
    dustParticles = [];
    floatTexts = [];
    spawnTimer = 30;
    score = 0;
    bonusScore = 0;
    lastMilestone = 0;
    grazeStreak = 0;
    grazeTimer = 0;
    milestoneFlash = 0;
    shakeMag = 0;
    speed = BASE_SPEED;
    distance = 0;
    frameCount = 0;
    groundOffset = 0;
    nightT = 0;
    nightTarget = 0;
    accumulator = 0;
    lastTime = performance.now();
    gameState = STATE_START;
    updateHUD();
}

// ----- MOUNT TOPBAR ACTIONS & THEME LISTENER -----
if (window.CG) {
    CG.mountActions({
        hubHref: '../index.html',
        extraButtons: [
            {
                id: 'openEditorBtn',
                title: 'Custom Dino Studio',
                iconHtml: '<i class="fa-solid fa-palette"></i>',
                onClick: openEditor
            },
            {
                id: 'pauseBtn',
                title: 'Pause (P)',
                iconHtml: '<i class="fa-solid fa-pause"></i>',
                onClick: () => setPaused(!paused)
            },
            {
                id: 'helpBtn',
                title: 'Controls & Help',
                iconHtml: '<i class="fa-solid fa-circle-question"></i>',
                onClick: () => openHelp(!helpOverlay.classList.contains('open'))
            }
        ]
    });
    CG.onThemeChange((nextTheme) => {
        theme = nextTheme;
        render();
    });
}

resizeCanvas();
updateHUD();
requestAnimationFrame(gameLoop);

// ----- MULTIPLAYER ADAPTER (2-4P Same-Seed Ghost Race + Co-op Combined Distance) -----
function mpDinoTeamTotal() {
    return Object.values(mpDino.players).reduce((sum, p) => sum + (p.score || 0), 0);
}

function mpDinoRefreshHud() {
    if (!mpIsActive()) return;
    const list = Object.values(mpDino.players).sort((a, b) => (b.score - a.score) || (a.index - b.index));
    const rows = list.map((p) => ({
        id: p.id,
        name: p.name,
        value: `${p.score}${p.alive ? '' : ' ✕'}`,
        active: p.id === mpDino.localId && p.alive,
        dead: !p.alive
    }));
    const me = mpDino.players[mpDino.localId];
    const status = mpDino.mode === 'coop'
        ? `Team ${mpDinoTeamTotal()} / ${mpDino.coopTarget}`
        : (me && !me.alive ? 'Crashed — watching rivals…' : 'Same-Seed Ghost Race');
    if (typeof CGMP.setStandings === 'function') {
        CGMP.setStandings(rows, status);
    } else if (typeof CGMP.setHud === 'function') {
        const peer = list.find(p => p.id !== mpDino.localId);
        CGMP.setHud({
            localLabel: me ? me.name : 'You',
            localValue: `${score}${me && !me.alive ? ' ✕' : ''}`,
            peerLabel: peer ? peer.name : 'Rival',
            peerValue: peer ? `${peer.score}${peer.alive ? '' : ' ✕'}` : '0',
            status
        });
    }
}

function mpDinoShowCoopResult(won, total) {
    const list = Object.values(mpDino.players).sort((a, b) => b.score - a.score);
    CGMP.showResult({
        outcome: won ? 'coop-win' : 'coop-loss',
        title: won ? 'Co-op Distance Cleared!' : 'All Dinos Down!',
        subtitle: `Team reached ${total} / ${mpDino.coopTarget} combined points`,
        stats: list.map(p => ({ label: p.name, value: `${p.score} pts` }))
    });
}

function mpDinoCheckEnd() {
    if (mpDino.ended) return;
    const all = Object.values(mpDino.players);
    if (!all.length) return;
    const anyAlive = all.some(p => p.alive);
    if (anyAlive) return;
    mpDino.ended = true;
    if (mpDino.mode === 'coop') {
        const total = mpDinoTeamTotal();
        mpDinoShowCoopResult(total >= mpDino.coopTarget, total);
        return;
    }
    const sorted = all.slice().sort((a, b) => (b.score - a.score) || (b.distance - a.distance));
    const topScore = sorted[0].score;
    const winners = sorted.filter(p => p.score === topScore);
    const localWon = winners.some(p => p.id === mpDino.localId);
    const outcome = localWon ? (winners.length > 1 ? 'draw' : 'win') : 'loss';
    CGMP.showResult({
        outcome,
        title: outcome === 'win' ? 'Fastest Dino Alive!' : (outcome === 'draw' ? 'Photo Finish Tie!' : `${sorted[0].name} Won the Race!`),
        subtitle: 'Identical seeded obstacles & speed curve',
        stats: sorted.map((p, idx) => ({ label: `#${idx + 1} ${p.name}`, value: `${p.score} pts` }))
    });
}

if (window.CGMP) {
    CGMP.register({
        id: 'dino',
        name: 'Dino Run',
        href: 'games/dino.html',
        maxPlayers: 4,
        modes: [
            { id: '1v1', label: '2–4P Ghost Race', desc: 'Identical seeded cacti & birds with live opponent ghosts' },
            { id: 'coop', label: '2–4P Co-op Relay', desc: 'Combine everyone’s score to clear the team distance goal' }
        ],
        options: [
            {
                id: 'goal',
                label: 'Co-op Target',
                choices: [
                    { value: '450', label: 'Short (450/p)' },
                    { value: '750', label: 'Standard (750/p)' },
                    { value: '1200', label: 'Marathon (1200/p)' }
                ],
                default: '750'
            }
        ],
        onStart(ctx) {
            mpDino.mode = ctx.mode || '1v1';
            mpDino.rng = ctx.rng || CGMP.createRng(ctx.seed);
            mpDino.localId = ctx.localId || (ctx.localPlayer && ctx.localPlayer.id) || (ctx.isHost ? 'host' : 'guest');
            const roster = Array.isArray(ctx.players) && ctx.players.length
                ? ctx.players
                : [
                    { id: mpDino.localId, name: (ctx.localPlayer && ctx.localPlayer.name) || 'You', index: ctx.playerIndex || 0 },
                    ...(ctx.peerPlayer ? [{ id: ctx.peerPlayer.id || 'peer', name: ctx.peerPlayer.name || 'Rival', index: ctx.isHost ? 1 : 0 }] : [])
                ];
            mpDino.playerCount = roster.length;
            mpDino.players = {};
            roster.forEach((p, idx) => {
                mpDino.players[p.id] = {
                    id: p.id,
                    name: p.name || `P${idx + 1}`,
                    index: typeof p.index === 'number' ? p.index : idx,
                    score: 0,
                    distance: 0,
                    yOff: 0,
                    ducking: false,
                    legFrame: 0,
                    alive: true,
                    color: MP_GHOST_COLORS[idx % MP_GHOST_COLORS.length]
                };
            });
            const perPlayer = parseInt(ctx.options && ctx.options.goal, 10) || 750;
            mpDino.coopTarget = perPlayer * mpDino.playerCount;
            mpDino.ended = false;
            setPaused(false);
            resetGame();
            gameState = STATE_PLAYING;
            mpDinoRefreshHud();
        },
        onMessage(type, payload, ctx, fromPeerId) {
            const senderId = fromPeerId || (ctx.peerPlayer && ctx.peerPlayer.id) || 'peer';
            if (type === 'ghost' && payload) {
                const p = mpDino.players[senderId];
                if (p) {
                    p.yOff = payload.yOff || 0;
                    p.ducking = Boolean(payload.ducking);
                    p.legFrame = payload.legFrame || 0;
                    p.score = payload.score || 0;
                    p.distance = payload.distance || 0;
                    p.alive = payload.alive !== false;
                }
                mpDinoRefreshHud();
            } else if (type === 'dead' && payload) {
                const p = mpDino.players[senderId];
                if (p) {
                    p.score = payload.score != null ? payload.score : p.score;
                    p.distance = payload.distance != null ? payload.distance : p.distance;
                    p.alive = false;
                }
                mpDinoRefreshHud();
                mpDinoCheckEnd();
            } else if (type === 'coop_win' && !mpDino.ended) {
                mpDino.ended = true;
                gameState = STATE_GAMEOVER;
                mpDinoShowCoopResult(true, (payload && payload.total) || mpDinoTeamTotal());
            }
        },
        onPeerLeave(ctx) {
            const activeIds = new Set((ctx && Array.isArray(ctx.players) ? ctx.players : []).map(p => p.id));
            Object.keys(mpDino.players).forEach((id) => {
                if (id !== mpDino.localId && activeIds.size && !activeIds.has(id)) {
                    mpDino.players[id].alive = false;
                }
            });
            mpDinoRefreshHud();
            mpDinoCheckEnd();
        },
        onExit() {
            mpDino.ended = false;
            setPaused(false);
            resetGame();
        }
    });
}
