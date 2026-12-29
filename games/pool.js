/* ============================================================================
   8-Ball Pool · Fullscreen CG Shell Edition
   Features: Bot Difficulty (Easy/Pro/Shark), Cue Spin (English),
   Trajectory Length toggle (Short / Long Pro), Pocketed Rail Tray,
   Motion-gated particles & break shake, CG.getTheme() & CG.sfx() sync.
   ============================================================================ */
'use strict';

// ---- Multiplayer State (declared at top to avoid TDZ during boot) ----
const mp = {
    active: false,
    mode: '1v1',
    isHost: false,
    localName: 'Player 1',
    peerName: 'Player 2',
    coopShooter: 'host', // 'host' | 'guest' — alternates shots on Team 1 in Co-op Scotch Doubles
    shotTakenByTurn: 1,
    remoteAim: null,     // { active, angle, powerRatio, spinX, spinY }
    lastAimSentAt: 0,
    lastPlaceSentAt: 0,
    lastStreamAt: 0,
    guestShotInFlight: false,
    matchOver: false,
    savedIsPvE: true,
    savedBotDiff: 'pro'
};

function isMpActive() {
    return Boolean(mp.active || (window.CGMP && typeof CGMP.isActive === 'function' && CGMP.isActive()));
}

function canLocalControl() {
    if (!mp.active) return !(isPvE && currentTurn === 2);
    if (mp.matchOver) return false;
    if (!mp.isHost && mp.guestShotInFlight) return false;
    if (mp.mode === '1v1') return mp.isHost ? currentTurn === 1 : currentTurn === 2;
    return currentTurn === 1 && (mp.isHost ? mp.coopShooter === 'host' : mp.coopShooter === 'guest');
}

function toNorm(x, y) {
    const bw = Math.max(1, (bounds.right || 1) - (bounds.left || 0));
    const bh = Math.max(1, (bounds.bottom || 1) - (bounds.top || 0));
    return {
        nx: (x - (bounds.left || 0)) / bw,
        ny: (y - (bounds.top || 0)) / bh
    };
}

function fromNorm(nx, ny) {
    const bw = Math.max(1, (bounds.right || 1) - (bounds.left || 0));
    const bh = Math.max(1, (bounds.bottom || 1) - (bounds.top || 0));
    return {
        x: (bounds.left || 0) + nx * bw,
        y: (bounds.top || 0) + ny * bh
    };
}

const poolStage = document.getElementById('poolStage');
const canvas = document.getElementById('poolCanvas');
const ctx = canvas.getContext('2d');
const statusMsg = document.getElementById('statusMsg');
const foulBadge = document.getElementById('foulBadge');
const gameOverOverlay = document.getElementById('gameOverOverlay');
const winnerText = document.getElementById('winnerText');
const winnerSub = document.getElementById('winnerSub');

const p1Display = document.getElementById('p1Display');
const p2Display = document.getElementById('p2Display');

// ---- Orientation & Compact Mobile HUD State ----
let isForcedLandscape = false;
let isCompactHUD = false;
let stageW = window.innerWidth;
let stageH = window.innerHeight;
let orientationLockAttempted = false;

function isCoarsePointer() {
    return Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
}

function tryLockLandscape(force = false) {
    if (orientationLockAttempted && !force) return;
    if (!screen.orientation || typeof screen.orientation.lock !== 'function') return;
    if (!force && !isForcedLandscape && !isCoarsePointer()) return;
    orientationLockAttempted = true;
    try {
        const res = screen.orientation.lock('landscape');
        if (res && typeof res.catch === 'function') {
            res.catch(() => { /* fallback to CSS forced-landscape */ });
        }
    } catch (_) {
        /* ignore unsupported browsers */
    }
}

function applyViewportOrientation() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const isPortrait = vh > vw;
    const isMobileOrNarrow = vw <= 900 || isCoarsePointer();
    const nextForced = isPortrait && isMobileOrNarrow;

    stageW = nextForced ? vh : vw;
    stageH = nextForced ? vw : vh;
    isCompactHUD = nextForced || stageW <= 900 || stageH <= 540 || (isCoarsePointer() && stageW <= 1024);

    if (nextForced !== isForcedLandscape) {
        isAiming = false;
        isDraggingCueBall = false;
        draggingSpin = false;
        updatePowerHUD(0);
    }
    isForcedLandscape = nextForced;

    document.body.classList.toggle('forced-landscape', isForcedLandscape);
    document.body.classList.toggle('compact-hud', isCompactHUD);

    if (poolStage) {
        poolStage.style.width = `${stageW}px`;
        poolStage.style.height = `${stageH}px`;
        poolStage.style.transform = isForcedLandscape
            ? `translate(${vw}px, 0) rotate(90deg)`
            : '';
    }

    if (!isCompactHUD && typeof closeMenuDrawer === 'function') {
        closeMenuDrawer(true);
    }
}

// ---- Theme & CG Helpers ----
const POOL_PALETTES = {
    stars: {
        woodTop: '#5e3d22', woodMid: '#432a15', woodBot: '#29180b',
        cushion: '#0d5e43', feltCenter: '#138f60', feltEdge: '#0a4e36',
        pocketRim: 'rgba(190, 215, 242, 0.25)', diamond: 'rgba(235, 228, 200, 0.85)',
        line: 'rgba(255, 255, 255, 0.16)'
    },
    charcoal: {
        woodTop: '#6b4626', woodMid: '#4c3018', woodBot: '#301d0d',
        cushion: '#0d5b35', feltCenter: '#12854d', feltEdge: '#084e2c',
        pocketRim: 'rgba(255, 255, 255, 0.20)', diamond: 'rgba(240, 232, 205, 0.85)',
        line: 'rgba(255, 255, 255, 0.14)'
    },
    oled: {
        woodTop: '#4a311c', woodMid: '#311f10', woodBot: '#1b1008',
        cushion: '#084d2c', feltCenter: '#0d7342', feltEdge: '#043d22',
        pocketRim: 'rgba(255, 255, 255, 0.22)', diamond: 'rgba(245, 240, 220, 0.88)',
        line: 'rgba(255, 255, 255, 0.16)'
    },
    slate: {
        woodTop: '#744b28', woodMid: '#56361b', woodBot: '#38210f',
        cushion: '#125a52', feltCenter: '#1a8478', feltEdge: '#0f504a',
        pocketRim: 'rgba(255, 255, 255, 0.22)', diamond: 'rgba(240, 234, 210, 0.86)',
        line: 'rgba(255, 255, 255, 0.16)'
    },
    editorial: {
        woodTop: '#87582f', woodMid: '#684220', woodBot: '#472c14',
        cushion: '#1b5e3b', feltCenter: '#278454', feltEdge: '#185435',
        pocketRim: 'rgba(28, 29, 31, 0.45)', diamond: 'rgba(252, 246, 228, 0.92)',
        line: 'rgba(255, 255, 255, 0.22)'
    },
    sepia: {
        woodTop: '#6e4925', woodMid: '#513418', woodBot: '#36210d',
        cushion: '#324e2b', feltCenter: '#456b3b', feltEdge: '#2c4726',
        pocketRim: 'rgba(70, 55, 30, 0.45)', diamond: 'rgba(248, 238, 212, 0.90)',
        line: 'rgba(255, 248, 230, 0.20)'
    },
    grain: {
        woodTop: '#78502b', woodMid: '#593a1d', woodBot: '#3b2511',
        cushion: '#22543d', feltCenter: '#2e7555', feltEdge: '#1e4d38',
        pocketRim: 'rgba(58, 52, 38, 0.45)', diamond: 'rgba(250, 244, 226, 0.90)',
        line: 'rgba(255, 252, 242, 0.22)'
    }
};

function getTheme() {
    if (window.CG && typeof CG.getTheme === 'function') return CG.getTheme();
    return { bg: 'stars', accent: '#e4572e', accentFg: '#ffffff', motion: 'on', isLight: false };
}

function getPoolPalette() {
    const t = getTheme();
    return POOL_PALETTES[t.bg] || POOL_PALETTES.stars;
}

function playSfx(name, opts) {
    if (window.CG && typeof CG.sfx === 'function') CG.sfx(name, opts);
}

function showToast(msg, icon) {
    if (isForcedLandscape) {
        const container = document.getElementById('stageToastContainer');
        if (container) {
            const el = document.createElement('div');
            el.className = 'cg-toast';
            const iconEl = icon ? `<i class="fa-solid ${icon}"></i>` : '';
            el.innerHTML = `${iconEl}<span></span>`;
            const span = el.querySelector('span');
            if (span) span.textContent = String(msg);
            container.appendChild(el);
            setTimeout(() => {
                el.classList.add('fade-out');
                setTimeout(() => el.remove(), 260);
            }, 2200);
            return;
        }
    }
    if (window.CG && typeof CG.toast === 'function') CG.toast(msg, icon);
}

let lastHitSfxAt = 0;
function playHitSfx(intensity = 1) {
    const now = performance.now();
    if (now - lastHitSfxAt < 45 || intensity < 0.35) return;
    lastHitSfxAt = now;
    playSfx('hit');
}

// ---- Stats persistence ----
const POOL_STATS = { wins: 'pool_wins', games: 'pool_games' };

function readInt(key) {
    try {
        const v = parseInt(localStorage.getItem(key), 10);
        return Number.isFinite(v) && v >= 0 ? v : 0;
    } catch (e) {
        return 0;
    }
}

function writeInt(key, val) {
    try { localStorage.setItem(key, String(val)); } catch (e) { /* ignore */ }
}

// ---- Game Modes & Settings ----
let isPvE = true;
let botDifficulty = 'pro'; // 'easy' | 'pro' | 'shark'
let longTrajectory = true;
let cueSpin = { x: 0, y: 0 }; // [-1..1] English: x=side, y=-1 top/+1 draw
let activeShotSpin = { x: 0, y: 0, appliedOnHit: false };

function syncModeAndDifficultyUI() {
    const btnPvE = document.getElementById('btnPvE');
    const btnPvP = document.getElementById('btnPvP');
    const botDiffGroup = document.getElementById('botDiffGroup');
    if (btnPvE) btnPvE.classList.toggle('active', isPvE);
    if (btnPvP) btnPvP.classList.toggle('active', !isPvE);
    if (botDiffGroup) botDiffGroup.hidden = !isPvE;

    const dPvE = document.getElementById('drawerBtnPvE');
    const dPvP = document.getElementById('drawerBtnPvP');
    const dDiffSec = document.getElementById('drawerDiffSection');
    if (dPvE) dPvE.classList.toggle('active', isPvE);
    if (dPvP) dPvP.classList.toggle('active', !isPvE);
    if (dDiffSec) dDiffSec.hidden = !isPvE;

    ['easy', 'pro', 'shark'].forEach(d => {
        const btn = document.getElementById(`diff-${d}`);
        if (btn) btn.classList.toggle('active', d === botDifficulty);
        const cap = d.charAt(0).toUpperCase() + d.slice(1);
        const dBtn = document.getElementById(`drawerDiff${cap}`);
        if (dBtn) dBtn.classList.toggle('active', d === botDifficulty);
    });

    const p2Name = document.getElementById('p2Name');
    if (p2Name) p2Name.textContent = isPvE ? 'Bot' : 'P2';
}

function syncTrajectoryUI() {
    const lbl = document.getElementById('trajLabel');
    if (lbl) lbl.textContent = longTrajectory ? 'Long Pro' : 'Short';
    const dLong = document.getElementById('drawerTrajLong');
    const dShort = document.getElementById('drawerTrajShort');
    if (dLong) dLong.classList.toggle('active', longTrajectory);
    if (dShort) dShort.classList.toggle('active', !longTrajectory);
}

function setMode(botEnabled) {
    if (isMpActive()) return;
    isPvE = botEnabled;
    syncModeAndDifficultyUI();
    playSfx('click');
    initGame();
}

function setBotDifficulty(diff) {
    if (isMpActive()) return;
    botDifficulty = diff;
    syncModeAndDifficultyUI();
    playSfx('click');
    showToast(`Bot difficulty: ${diff.charAt(0).toUpperCase() + diff.slice(1)}`, 'fa-robot');
}

function setTrajectoryMode(isLong) {
    longTrajectory = Boolean(isLong);
    syncTrajectoryUI();
    playSfx('click');
    showToast(longTrajectory ? 'Trajectory: Long Pro' : 'Trajectory: Short', 'fa-crosshairs');
}

document.getElementById('btnPvE').addEventListener('click', () => setMode(true));
document.getElementById('btnPvP').addEventListener('click', () => setMode(false));
document.getElementById('diff-easy').addEventListener('click', () => setBotDifficulty('easy'));
document.getElementById('diff-pro').addEventListener('click', () => setBotDifficulty('pro'));
document.getElementById('diff-shark').addEventListener('click', () => setBotDifficulty('shark'));
document.getElementById('btnRestart').addEventListener('click', () => {
    playSfx('click');
    if (isMpActive()) {
        if (window.CGMP) CGMP.openModal();
        return;
    }
    initGame();
});

document.getElementById('btnTrajToggle').addEventListener('click', () => {
    setTrajectoryMode(!longTrajectory);
});

// ---- Cue Spin (English) Pad ----
const spinPad = document.getElementById('spinPad');
const spinDot = document.getElementById('spinDot');
const spinReset = document.getElementById('spinReset');
let draggingSpin = false;

function updateSpinUI() {
    if (!spinDot || !spinReset) return;
    spinDot.style.left = `${50 + cueSpin.x * 36}%`;
    spinDot.style.top = `${50 + cueSpin.y * 36}%`;
    if (Math.hypot(cueSpin.x, cueSpin.y) < 0.08) {
        spinReset.textContent = 'Center';
    } else {
        const vTag = cueSpin.y < -0.25 ? 'Top' : (cueSpin.y > 0.25 ? 'Draw' : '');
        const hTag = cueSpin.x < -0.25 ? 'L' : (cueSpin.x > 0.25 ? 'R' : '');
        spinReset.textContent = [vTag, hTag].filter(Boolean).join('·') || 'Spin';
    }
}

function setSpinFromPointer(e) {
    if (!spinPad) return;
    const rect = spinPad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const clientX = e.touches && e.touches.length ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches && e.touches.length ? e.touches[0].clientY : e.clientY;
    const r = Math.max(1, Math.min(rect.width, rect.height) / 2);
    let dx = clientX - cx;
    let dy = clientY - cy;
    if (isForcedLandscape) {
        const localDx = dy;
        const localDy = -dx;
        dx = localDx;
        dy = localDy;
    }
    let nx = dx / (r * 0.8);
    let ny = dy / (r * 0.8);
    const mag = Math.hypot(nx, ny);
    if (mag > 1) { nx /= mag; ny /= mag; }
    cueSpin.x = nx;
    cueSpin.y = ny;
    updateSpinUI();
}

if (spinPad) {
    spinPad.addEventListener('pointerdown', e => {
        if (!canLocalControl()) return;
        e.stopPropagation();
        tryLockLandscape();
        draggingSpin = true;
        try { spinPad.setPointerCapture(e.pointerId); } catch (_) {}
        setSpinFromPointer(e);
    });
    spinPad.addEventListener('pointermove', e => {
        if (!draggingSpin) return;
        e.stopPropagation();
        setSpinFromPointer(e);
    });
    spinPad.addEventListener('pointerup', e => {
        if (!draggingSpin) return;
        draggingSpin = false;
        e.stopPropagation();
        playSfx('click');
    });
    spinPad.addEventListener('pointercancel', () => {
        draggingSpin = false;
    });
    spinPad.addEventListener('dblclick', e => {
        if (!canLocalControl()) return;
        e.stopPropagation();
        cueSpin = { x: 0, y: 0 };
        updateSpinUI();
        playSfx('click');
    });
}

if (spinReset) {
    spinReset.addEventListener('click', e => {
        if (!canLocalControl()) return;
        e.stopPropagation();
        cueSpin = { x: 0, y: 0 };
        updateSpinUI();
        playSfx('click');
    });
}

// ---- Physics Constants ----
const TABLE_RATIO = 2;
const FRICTION = 0.985;
const RESTITUTION = 0.95;
const CUSHION_RESTITUTION = 0.8;
const FIXED_STEP = 1000 / 60;
const SUBSTEPS = 4;

let BALL_RADIUS = 10;
let POCKET_RADIUS = 18;
let botTimers = [];

// ---- Motion-Gated Particles & Break Shake ----
let particles = [];
let confetti = [];
let shakeMag = 0;

function spawnSparks(x, y, color, count = 8, speedMul = 1) {
    if (getTheme().motion !== 'on') return;
    for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = (1.2 + Math.random() * 2.6) * speedMul;
        particles.push({
            x, y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            life: 1,
            decay: 0.04 + Math.random() * 0.03,
            size: 2 + Math.random() * 2.2,
            color
        });
    }
}

function triggerShake(amount) {
    if (getTheme().motion !== 'on') return;
    shakeMag = Math.max(shakeMag, Math.min(8, amount));
}

function launchVictoryConfetti() {
    if (getTheme().motion !== 'on') return;
    confetti = [];
    const theme = getTheme();
    const colors = [theme.accent, '#facc15', '#22c55e', '#38bdf8', '#f472b6', '#ffffff'];
    for (let i = 0; i < 110; i++) {
        confetti.push({
            x: Math.random() * stageW,
            y: -Math.random() * stageH * 0.45,
            vx: (Math.random() - 0.5) * 3,
            vy: Math.random() * 2.4 + 2,
            size: Math.random() * 6 + 4,
            color: colors[Math.floor(Math.random() * colors.length)],
            rot: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.18
        });
    }
}

function clearBotTimers() {
    botTimers.forEach(id => clearTimeout(id));
    botTimers = [];
}

function getShotVelocity(powerRatio) {
    return Math.min(1, Math.max(0, powerRatio)) * (BALL_RADIUS * 1.95);
}

// ---- Entities ----
class Ball {
    constructor(id, x, y, color, stripe = false) {
        this.id = id;
        this.x = x;
        this.y = y;
        this.vx = 0;
        this.vy = 0;
        this.color = color;
        this.stripe = stripe;
        this.active = true;
        this.scale = 1;
        this.alpha = 1;
        this.tx = x;
        this.ty = y;
    }

    step(bounds, pockets, dtScale) {
        if (!this.active || this.scale < 1) return;

        this.x += this.vx * dtScale;
        this.y += this.vy * dtScale;

        const speed = Math.hypot(this.vx, this.vy);

        let inPocketRadius = false;
        for (const p of pockets) {
            const d = Math.hypot(this.x - p.x, this.y - p.y);
            if (d < POCKET_RADIUS * 0.85) {
                this.scale = 0.99;
                if (this.id === 0) {
                    playSfx('fail');
                } else {
                    if (turnPocketStreak > 0) {
                        playSfx('combo', { step: Math.min(9, turnPocketStreak) });
                    } else {
                        playSfx('score');
                    }
                    turnPocketStreak++;
                }
                spawnSparks(p.x, p.y, this.id === 0 ? '#ef4444' : getTheme().accent, 14, 1.3);
                handlePocketedBall(this);
                return;
            }
            if (d < POCKET_RADIUS * 1.25) inPocketRadius = true;
        }

        if (this.x < bounds.left - BALL_RADIUS * 0.4 || this.x > bounds.right + BALL_RADIUS * 0.4 ||
            this.y < bounds.top - BALL_RADIUS * 0.4 || this.y > bounds.bottom + BALL_RADIUS * 0.4) {
            let nearest = pockets[0];
            let nd = Infinity;
            for (const p of pockets) {
                const d = Math.hypot(this.x - p.x, this.y - p.y);
                if (d < nd) { nd = d; nearest = p; }
            }
            this.x = nearest.x;
            this.y = nearest.y;
            this.scale = 0.99;
            if (this.id === 0) {
                playSfx('fail');
            } else {
                if (turnPocketStreak > 0) {
                    playSfx('combo', { step: Math.min(9, turnPocketStreak) });
                } else {
                    playSfx('score');
                }
                turnPocketStreak++;
            }
            spawnSparks(nearest.x, nearest.y, getTheme().accent, 14, 1.3);
            handlePocketedBall(this);
            return;
        }

        // Cushion collisions (with subtle side-English deflection for cue ball)
        if (!inPocketRadius) {
            let bounced = false;
            const sideSpin = this.id === 0 ? activeShotSpin.x * 0.18 : 0;

            if (this.x - BALL_RADIUS < bounds.left) {
                this.x = bounds.left + BALL_RADIUS;
                this.vx = Math.abs(this.vx) * CUSHION_RESTITUTION;
                if (sideSpin !== 0) this.vy += Math.abs(this.vx) * sideSpin;
                bounced = true;
            } else if (this.x + BALL_RADIUS > bounds.right) {
                this.x = bounds.right - BALL_RADIUS;
                this.vx = -Math.abs(this.vx) * CUSHION_RESTITUTION;
                if (sideSpin !== 0) this.vy -= Math.abs(this.vx) * sideSpin;
                bounced = true;
            }

            if (this.y - BALL_RADIUS < bounds.top) {
                this.y = bounds.top + BALL_RADIUS;
                this.vy = Math.abs(this.vy) * CUSHION_RESTITUTION;
                if (sideSpin !== 0) this.vx -= Math.abs(this.vy) * sideSpin;
                bounced = true;
            } else if (this.y + BALL_RADIUS > bounds.bottom) {
                this.y = bounds.bottom - BALL_RADIUS;
                this.vy = -Math.abs(this.vy) * CUSHION_RESTITUTION;
                if (sideSpin !== 0) this.vx += Math.abs(this.vy) * sideSpin;
                bounced = true;
            }

            if (bounced) {
                playHitSfx(speed * 0.5);
                if (speed > 2.2) {
                    spawnSparks(this.x, this.y, 'rgba(255,255,255,0.75)', 4, 0.7);
                }
                if (this.id === 0) activeShotSpin.x *= 0.5;
            }
        }
    }

    applyFrictionAndVisuals() {
        if (!this.active) return;

        if (this.scale < 1) {
            this.scale -= 0.08;
            this.alpha -= 0.1;
            this.x += this.vx * 0.35;
            this.y += this.vy * 0.35;
            if (this.scale <= 0) {
                this.active = false;
                this.scale = 0;
                this.alpha = 0;
                this.vx = 0;
                this.vy = 0;
            }
            return;
        }

        const speed = Math.hypot(this.vx, this.vy);
        this.vx *= FRICTION;
        this.vy *= FRICTION;

        if (speed < 0.06) {
            this.vx = 0;
            this.vy = 0;
        }
    }

    draw(drawCtx) {
        if (!this.active || this.alpha <= 0) return;
        const R = BALL_RADIUS;

        drawCtx.save();
        drawCtx.globalAlpha = this.alpha;
        drawCtx.translate(this.x, this.y);
        drawCtx.scale(this.scale, this.scale);

        drawCtx.fillStyle = 'rgba(0, 0, 0, 0.32)';
        drawCtx.beginPath();
        drawCtx.arc(R * 0.1, R * 0.22, R * 0.95, 0, Math.PI * 2);
        drawCtx.fill();

        drawCtx.save();
        drawCtx.beginPath();
        drawCtx.arc(0, 0, R, 0, Math.PI * 2);
        drawCtx.clip();

        if (this.stripe) {
            const g = drawCtx.createLinearGradient(-R, -R, R, R);
            g.addColorStop(0, '#ffffff');
            g.addColorStop(1, '#d9dde3');
            drawCtx.fillStyle = g;
        } else {
            const g = drawCtx.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R * 1.25);
            g.addColorStop(0, shade(this.color, 0.45));
            g.addColorStop(0.55, this.color);
            g.addColorStop(1, shade(this.color, -0.55));
            drawCtx.fillStyle = g;
        }
        drawCtx.fillRect(-R, -R, R * 2, R * 2);

        if (this.stripe) {
            drawCtx.fillStyle = this.color;
            drawCtx.fillRect(-R, -R * 0.54, R * 2, R * 1.08);
        }

        if (this.id !== 0) {
            const rNum = R * 0.44;
            const ng = drawCtx.createRadialGradient(-rNum * 0.3, -rNum * 0.3, rNum * 0.1, 0, 0, rNum);
            ng.addColorStop(0, '#ffffff');
            ng.addColorStop(1, '#cfd4dc');
            drawCtx.fillStyle = ng;
            drawCtx.beginPath();
            drawCtx.arc(0, 0, rNum, 0, Math.PI * 2);
            drawCtx.fill();

            drawCtx.fillStyle = '#101418';
            drawCtx.font = `800 ${rNum * 1.15}px Inter, sans-serif`;
            drawCtx.textAlign = 'center';
            drawCtx.textBaseline = 'middle';
            drawCtx.fillText(this.id, 0, rNum * 0.08);
        } else if (Math.hypot(cueSpin.x, cueSpin.y) > 0.12 && isTableStill() && canLocalControl()) {
            // Subtle English contact indicator on the cue ball before shot
            drawCtx.fillStyle = getTheme().accent;
            drawCtx.beginPath();
            drawCtx.arc(cueSpin.x * R * 0.48, cueSpin.y * R * 0.48, R * 0.18, 0, Math.PI * 2);
            drawCtx.fill();
        }

        const shadeGrad = drawCtx.createRadialGradient(-R * 0.4, -R * 0.45, R * 0.1, 0, 0, R * 1.05);
        shadeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.32)');
        shadeGrad.addColorStop(0.35, 'rgba(255, 255, 255, 0.04)');
        shadeGrad.addColorStop(0.75, 'rgba(0, 0, 0, 0.12)');
        shadeGrad.addColorStop(1, 'rgba(0, 0, 0, 0.44)');
        drawCtx.fillStyle = shadeGrad;
        drawCtx.fillRect(-R, -R, R * 2, R * 2);

        drawCtx.restore();

        drawCtx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        drawCtx.beginPath();
        drawCtx.ellipse(-R * 0.38, -R * 0.42, R * 0.25, R * 0.14, -Math.PI / 4, 0, Math.PI * 2);
        drawCtx.fill();

        drawCtx.restore();
    }
}

function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    if (amt >= 0) {
        r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt;
    } else {
        r *= (1 + amt); g *= (1 + amt); b *= (1 + amt);
    }
    return `rgb(${r | 0}, ${g | 0}, ${b | 0})`;
}

// ---- Game State & Rules ----
let balls = [];
let pocketedOrder = [];
let pockets = [];
let bounds = {};
let prevBounds = null;
const isOnTable = b => b.active && b.scale >= 1;
function playerName(n) {
    if (mp.active) {
        const hostName = mp.isHost ? mp.localName : mp.peerName;
        const guestName = mp.isHost ? mp.peerName : mp.localName;
        if (mp.mode === '1v1') return n === 1 ? hostName : guestName;
        return n === 1 ? (mp.coopShooter === 'host' ? hostName : guestName) : 'Bot';
    }
    return n === 1 ? 'Player 1' : (isPvE ? 'Bot' : 'Player 2');
}
let cueBall = null;

let isAiming = false;
let isDraggingCueBall = false;
let aimStart = { x: 0, y: 0 };
let aimCurrent = { x: 0, y: 0 };
let cueBallInHand = true;
let isBreakShot = true;

let currentTurn = 1;
let players = {
    1: { type: null, pottedThisTurn: false },
    2: { type: null, pottedThisTurn: false }
};
let isTableOpen = true;
let firstHitBall = null;
let foulCommitted = false;
let eightBallPocketed = false;
let eightBallWasLegal = false;
let turnEnding = false;
let turnPocketStreak = 0;
let shotStartOpen = true;
let shotStartBreak = true;
let shotStartEightEligible = false;
let shotPocketed = [];

function beginShotTracking() {
    shotStartOpen = isTableOpen;
    shotStartBreak = isBreakShot;
    shotStartEightEligible = !isTableOpen && getRemainingCount(currentTurn) === 0;
    shotPocketed = [];
}

const COLOR_MAP = [
    '#ffffff',
    '#facc15', '#3b82f6', '#ef4444', '#a855f7', '#f97316', '#22c55e', '#881337',
    '#111827',
    '#facc15', '#3b82f6', '#ef4444', '#a855f7', '#f97316', '#22c55e', '#881337'
];

function setupTableDimensions() {
    if (window.innerWidth <= 0 || window.innerHeight <= 0) return;
    applyViewportOrientation();

    const w = stageW;
    const h = stageH;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const hudTl = document.getElementById('hud-tl');
    const topbar = document.getElementById('topbar-actions');
    const menuBtn = document.getElementById('poolMenuBtn');
    const hudBl = document.getElementById('hud-bl');
    const tray = document.getElementById('railTray');

    const topClearance = isCompactHUD ? 8 : 12;
    const botClearance = isCompactHUD ? 8 : 12;

    let topPad = isCompactHUD ? 38 : 56;
    if (hudTl && hudTl.offsetParent !== null && hudTl.offsetHeight > 0) {
        topPad = Math.max(topPad, hudTl.offsetTop + hudTl.offsetHeight + topClearance);
    }
    if (topbar && topbar.offsetParent !== null && topbar.offsetHeight > 0) {
        topPad = Math.max(topPad, topbar.offsetTop + topbar.offsetHeight + topClearance);
    }
    if (menuBtn && menuBtn.offsetParent !== null && menuBtn.offsetHeight > 0) {
        topPad = Math.max(topPad, menuBtn.offsetTop + menuBtn.offsetHeight + topClearance);
    }

    let botPad = isCompactHUD ? 42 : 62;
    if (hudBl && hudBl.offsetParent !== null && hudBl.offsetHeight > 0) {
        botPad = Math.max(botPad, (h - hudBl.offsetTop) + botClearance);
    }
    if (tray && tray.offsetParent !== null && tray.offsetHeight > 0) {
        botPad = Math.max(botPad, (h - tray.offsetTop) + botClearance);
    }

    const sidePad = isCompactHUD ? 18 : (w < 640 ? 22 : 36);
    const availableH = Math.max(150, h - topPad - botPad - 6);
    const availableW = Math.max(240, w - sidePad * 2);

    // Reserve exact room for wooden outer rail (railW = BALL_RADIUS * 1.6 = tableW * 1.6 / 52)
    const railFactor = 3.2 / 52;
    const maxTableWFromW = availableW / (1 + railFactor);
    const maxTableWFromH = availableH / (1 / TABLE_RATIO + railFactor);
    const tableW = Math.max(180, Math.min(maxTableWFromW, maxTableWFromH));
    const tableH = tableW / TABLE_RATIO;

    const offsetX = (w - tableW) / 2;
    const offsetY = topPad + (availableH - tableH) / 2;

    bounds = {
        left: offsetX,
        top: offsetY,
        right: offsetX + tableW,
        bottom: offsetY + tableH
    };

    BALL_RADIUS = tableW / 52;
    POCKET_RADIUS = BALL_RADIUS * 1.8;

    pockets = [
        { x: bounds.left, y: bounds.top },
        { x: (bounds.left + bounds.right) / 2, y: bounds.top - POCKET_RADIUS * 0.3 },
        { x: bounds.right, y: bounds.top },
        { x: bounds.left, y: bounds.bottom },
        { x: (bounds.left + bounds.right) / 2, y: bounds.bottom + POCKET_RADIUS * 0.3 },
        { x: bounds.right, y: bounds.bottom }
    ];

    if (prevBounds && balls.length > 0) {
        const oldW = prevBounds.right - prevBounds.left;
        const oldH = prevBounds.bottom - prevBounds.top;
        const newW = bounds.right - bounds.left;
        const newH = bounds.bottom - bounds.top;

        balls.forEach(b => {
            if (b.active) {
                const relX = oldW !== 0 ? (b.x - prevBounds.left) / oldW : 0.5;
                const relY = oldH !== 0 ? (b.y - prevBounds.top) / oldH : 0.5;
                b.x = bounds.left + relX * newW;
                b.y = bounds.top + relY * newH;
                b.tx = b.x;
                b.ty = b.y;
            }
        });
    }

    prevBounds = { ...bounds };
    tableCacheKey = '';
}

function renderRailTray() {
    const tray = document.getElementById('railTray');
    const container = document.getElementById('railTrayBalls');
    if (!container) return;
    if (!pocketedOrder.length) {
        if (tray) tray.classList.add('is-empty');
        container.innerHTML = '<span style="font-family:var(--font-mono);font-size:0.66rem;color:var(--ink-muted);">—</span>';
        return;
    }

    if (tray) tray.classList.remove('is-empty');
    container.innerHTML = pocketedOrder.map(id => {
        const color = COLOR_MAP[id];
        const isStripe = id > 8;
        if (isStripe) {
            return `<span class="tray-ball stripe" title="#${id}"><span class="tray-ball-band" style="background:${color};"></span><span class="tray-ball-num">${id}</span></span>`;
        }
        return `<span class="tray-ball" style="background:${color};" title="#${id}"><span class="tray-ball-num">${id}</span></span>`;
    }).join('');
}

function updatePowerHUD(ratio) {
    const fill = document.getElementById('powerFill');
    const txt = document.getElementById('powerText');
    const pct = Math.round(Math.min(1, Math.max(0, ratio)) * 100);
    if (fill) fill.style.width = `${pct}%`;
    if (txt) txt.textContent = `${pct}%`;
}

function initGame() {
    clearBotTimers();
    gameOverOverlay.classList.remove('active');
    gameOverOverlay.setAttribute('aria-hidden', 'true');

    currentTurn = 1;
    players = { 1: { type: null, pottedThisTurn: false }, 2: { type: null, pottedThisTurn: false } };
    isTableOpen = true;
    isBreakShot = true;
    firstHitBall = null;
    foulCommitted = false;
    eightBallPocketed = false;
    eightBallWasLegal = false;
    turnEnding = false;
    turnPocketStreak = 0;
    shotStartOpen = true;
    shotStartBreak = true;
    shotStartEightEligible = false;
    shotPocketed = [];
    isAiming = false;
    isDraggingCueBall = false;
    cueBallInHand = true;
    balls = [];
    pocketedOrder = [];
    particles = [];
    confetti = [];
    shakeMag = 0;

    setupTableDimensions();
    renderRailTray();
    updatePowerHUD(0);

    cueBall = new Ball(0, bounds.left + (bounds.right - bounds.left) * 0.25, (bounds.top + bounds.bottom) / 2, '#ffffff');
    balls.push(cueBall);

    const rackStartX = bounds.left + (bounds.right - bounds.left) * 0.72;
    const centerY = (bounds.top + bounds.bottom) / 2;
    const rowSpacing = BALL_RADIUS * 1.732;

    const rackPattern = [
        [1], [9, 2], [3, 8, 10], [11, 4, 12, 5], [13, 6, 14, 7, 15]
    ];

    let rowX = rackStartX;
    rackPattern.forEach((row, r) => {
        const startY = centerY - (r * BALL_RADIUS);
        row.forEach((id, c) => {
            balls.push(new Ball(id, rowX, startY + (c * BALL_RADIUS * 2.05), COLOR_MAP[id], id > 8));
        });
        rowX += rowSpacing;
    });

    updateUI();
    setStatus('Break Shot');
}

function updateUI() {
    p1Display.classList.toggle('active-turn', currentTurn === 1);
    p2Display.classList.toggle('active-turn', currentTurn === 2);

    const p1TypeEl = document.getElementById('p1Type');
    const p2TypeEl = document.getElementById('p2Type');
    const p1CountEl = document.getElementById('p1Count');
    const p2CountEl = document.getElementById('p2Count');
    const p1NameEl = p1Display ? p1Display.querySelector('span:first-child') : null;
    const p2NameEl = document.getElementById('p2Name');

    if (mp.active) {
        const hostName = (mp.isHost ? mp.localName : mp.peerName).slice(0, 12);
        const guestName = (mp.isHost ? mp.peerName : mp.localName).slice(0, 12);
        if (p1NameEl) p1NameEl.textContent = mp.mode === 'coop' ? 'Team' : hostName;
        if (p2NameEl) p2NameEl.textContent = mp.mode === 'coop' ? 'Bot' : guestName;
    } else {
        if (p1NameEl) p1NameEl.textContent = 'P1';
        if (p2NameEl) p2NameEl.textContent = isPvE ? 'Bot' : 'P2';
    }
    if (p1TypeEl) p1TypeEl.textContent = players[1].type ? players[1].type.toUpperCase() : 'OPEN';
    if (p2TypeEl) p2TypeEl.textContent = players[2].type ? players[2].type.toUpperCase() : 'OPEN';

    const solidsLeft = balls.filter(b => isOnTable(b) && b.id >= 1 && b.id <= 7).length;
    const stripesLeft = balls.filter(b => isOnTable(b) && b.id >= 9 && b.id <= 15).length;

    if (p1CountEl) p1CountEl.textContent = `(${players[1].type === 'solids' ? solidsLeft : (players[1].type === 'stripes' ? stripesLeft : 7)})`;
    if (p2CountEl) p2CountEl.textContent = `(${players[2].type === 'solids' ? solidsLeft : (players[2].type === 'stripes' ? stripesLeft : 7)})`;

    if (foulBadge) {
        foulBadge.hidden = !cueBallInHand || isBreakShot;
    }
    if (mp.active) syncMpHud();
}

function getRemainingCount(playerNum) {
    const t = players[playerNum].type;
    if (!t) return 7;
    return balls.filter(b => isOnTable(b) && (t === 'solids' ? (b.id >= 1 && b.id <= 7) : (b.id >= 9 && b.id <= 15))).length;
}

function isIllegalTarget(ball, playerNum) {
    if (!ball || ball.id === 0) return false;
    const myType = players[playerNum].type;
    if (ball.id === 8) return isTableOpen || getRemainingCount(playerNum) > 0;
    if (isTableOpen || !myType) return false;
    return (ball.id > 8 ? 'stripes' : 'solids') !== myType;
}

function findSafeCueBallSpot() {
    const startX = bounds.left + (bounds.right - bounds.left) * 0.25;
    const startY = (bounds.top + bounds.bottom) / 2;
    if (isPlacementValid(startX, startY)) return { x: startX, y: startY };
    for (let r = BALL_RADIUS * 2.2; r < (bounds.right - bounds.left) * 0.6; r += BALL_RADIUS * 1.4) {
        for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
            const tx = startX + Math.cos(a) * r;
            const ty = startY + Math.sin(a) * r;
            if (isPlacementValid(tx, ty)) return { x: tx, y: ty };
        }
    }
    return { x: startX, y: startY };
}

function setStatus(msg) {
    statusMsg.textContent = msg;
}

// ---- Rules & Logic ----
function handlePocketedBall(ball) {
    if (ball.id === 0) {
        foulCommitted = true;
        setStatus('Scratch! Ball in hand');
    } else if (ball.id === 8) {
        eightBallPocketed = true;
        eightBallWasLegal = shotStartEightEligible;
        if (!pocketedOrder.includes(8)) {
            pocketedOrder.push(8);
            renderRailTray();
        }
    } else {
        if (!pocketedOrder.includes(ball.id)) {
            pocketedOrder.push(ball.id);
            renderRailTray();
        }
        shotPocketed.push(ball.id);
    }
}

function checkTurnEnd() {
    if (!isTableStill() || turnEnding) return;
    if (mp.active && !mp.isHost) return;
    turnEnding = true;
    isBreakShot = false;
    let hadFoul = foulCommitted;

    if (!firstHitBall && !foulCommitted) {
        foulCommitted = true;
        hadFoul = true;
        playSfx('fail');
        setStatus('Foul! Missed all balls');
    } else if (firstHitBall && !foulCommitted) {
        if (shotStartOpen) {
            if (!shotStartBreak && firstHitBall.id === 8) {
                foulCommitted = true;
                hadFoul = true;
                playSfx('fail');
                setStatus('Foul! Hit 8-ball first');
            }
        } else {
            const hitType = firstHitBall.id > 8 ? 'stripes' : 'solids';
            if (firstHitBall.id === 8) {
                if (!shotStartEightEligible) {
                    foulCommitted = true;
                    hadFoul = true;
                    playSfx('fail');
                    setStatus('Foul! Hit 8-ball early');
                }
            } else if (hitType !== players[currentTurn].type) {
                foulCommitted = true;
                hadFoul = true;
                playSfx('fail');
                setStatus('Foul! Wrong ball first');
            }
        }
    }

    if (!foulCommitted && shotPocketed.length > 0) {
        if (shotStartOpen) {
            const isStripe = shotPocketed[0] > 8;
            const type = isStripe ? 'stripes' : 'solids';
            players[currentTurn].type = type;
            players[currentTurn === 1 ? 2 : 1].type = isStripe ? 'solids' : 'stripes';
            isTableOpen = false;
            players[currentTurn].pottedThisTurn = true;
            setStatus(`${playerName(currentTurn)} claims ${type}`);
        } else {
            const myType = players[currentTurn].type;
            if (shotPocketed.some(id => (id > 8 ? 'stripes' : 'solids') === myType)) {
                players[currentTurn].pottedThisTurn = true;
            }
        }
    }
    shotPocketed = [];

    if (eightBallPocketed) {
        const winnerNum = (eightBallWasLegal && !foulCommitted) ? currentTurn : (currentTurn === 1 ? 2 : 1);
        const reason = (eightBallWasLegal && !foulCommitted) ? 'Clean 8-ball pocket!' : 'Illegally pocketed 8-ball';
        const winTitle = mp.active && mp.mode === 'coop'
            ? (winnerNum === 1 ? 'Team Wins!' : 'Bot Wins!')
            : `${playerName(winnerNum)} Wins!`;
        eightBallPocketed = false;
        turnEnding = false;
        endGame(winnerNum, winTitle, reason);
        updateUI();
        return;
    }

    if (mp.active && mp.mode === 'coop' && mp.shotTakenByTurn === 1) {
        mp.coopShooter = mp.coopShooter === 'host' ? 'guest' : 'host';
    }

    if (foulCommitted || !players[currentTurn].pottedThisTurn) {
        turnPocketStreak = 0;
        currentTurn = currentTurn === 1 ? 2 : 1;
        if (foulCommitted) {
            cueBallInHand = true;
            cueBall.active = true;
            cueBall.scale = 1;
            cueBall.alpha = 1;
            cueBall.vx = 0; cueBall.vy = 0;
            const spot = findSafeCueBallSpot();
            cueBall.x = spot.x;
            cueBall.y = spot.y;
            cueBall.tx = spot.x;
            cueBall.ty = spot.y;
            setStatus(`${playerName(currentTurn)}: Ball in Hand`);
        } else {
            setStatus(`${playerName(currentTurn)}'s Turn`);
        }
    } else {
        setStatus(`${playerName(currentTurn)} continues`);
    }

    players[1].pottedThisTurn = false;
    players[2].pottedThisTurn = false;
    firstHitBall = null;
    foulCommitted = false;
    turnEnding = false;
    mp.remoteAim = null;

    updateUI();

    if (mp.active && mp.isHost) {
        sendTurnEndSnapshot(hadFoul, null);
    }

    if (isPvE && currentTurn === 2 && !gameOverOverlay.classList.contains('active') && !mp.matchOver) {
        if (!mp.active || mp.isHost) {
            botTimers.push(setTimeout(playBotTurn, 850));
        }
    }
}

function endGame(winnerNum, title, subtitle) {
    clearBotTimers();
    if (isMpActive()) {
        mp.matchOver = true;
        if (mp.isHost) {
            sendTurnEndSnapshot(false, { winnerNum, title, subtitle });
        }
        showMpPoolResult(winnerNum, title, subtitle);
        return;
    }

    writeInt(POOL_STATS.games, readInt(POOL_STATS.games) + 1);
    if (winnerNum === 1) {
        writeInt(POOL_STATS.wins, readInt(POOL_STATS.wins) + 1);
        playSfx('win');
        launchVictoryConfetti();
    } else {
        playSfx(isPvE ? 'fail' : 'win');
        if (!isPvE) launchVictoryConfetti();
    }

    winnerText.replaceChildren();
    const trophyIcon = document.createElement('i');
    trophyIcon.className = 'fa-solid fa-trophy';
    trophyIcon.style.color = 'var(--star-color)';
    winnerText.append(trophyIcon, document.createTextNode(' ' + String(title || '')));
    if (winnerSub) winnerSub.textContent = subtitle || '';
    gameOverOverlay.classList.add('active');
    gameOverOverlay.setAttribute('aria-hidden', 'false');
}

// ---- Physics Collision Engine (with Cue Spin Follow/Draw) ----
function resolveCollisions() {
    for (let i = 0; i < balls.length; i++) {
        for (let j = i + 1; j < balls.length; j++) {
            const b1 = balls[i];
            const b2 = balls[j];
            if (!isOnTable(b1) || !isOnTable(b2)) continue;

            const dx = b2.x - b1.x;
            const dy = b2.y - b1.y;
            const dist = Math.hypot(dx, dy);

            if (dist < BALL_RADIUS * 2) {
                if (b1.id === 0 && !firstHitBall) firstHitBall = b2;
                if (b2.id === 0 && !firstHitBall) firstHitBall = b1;

                const safeDist = dist > 0.0001 ? dist : 0.0001;
                const nx = dist > 0.0001 ? dx / safeDist : 1;
                const ny = dist > 0.0001 ? dy / safeDist : 0;
                const overlap = (BALL_RADIUS * 2 - dist) / 2;

                b1.x -= nx * overlap;
                b1.y -= ny * overlap;
                b2.x += nx * overlap;
                b2.y += ny * overlap;

                const kx = b1.vx - b2.vx;
                const ky = b1.vy - b2.vy;
                const vn = nx * kx + ny * ky;
                if (vn > 0) {
                    const p = vn * RESTITUTION;
                    b1.vx -= p * nx;
                    b1.vy -= p * ny;
                    b2.vx += p * nx;
                    b2.vy += p * ny;

                    // Apply Top/Back English spin on cue ball's first impact
                    if ((b1.id === 0 || b2.id === 0) && !activeShotSpin.appliedOnHit) {
                        activeShotSpin.appliedOnHit = true;
                        const cue = b1.id === 0 ? b1 : b2;
                        const followPower = -activeShotSpin.y * (BALL_RADIUS * 0.42);
                        if (Math.abs(followPower) > 0.05) {
                            cue.vx += nx * (b1.id === 0 ? followPower : -followPower);
                            cue.vy += ny * (b1.id === 0 ? followPower : -followPower);
                        }
                    }

                    playHitSfx(Math.abs(vn));
                    if (Math.abs(vn) > 5) {
                        spawnSparks((b1.x + b2.x) * 0.5, (b1.y + b2.y) * 0.5, 'rgba(255,255,255,0.8)', 5, 0.8);
                    }
                }
            }
        }
    }
}

// ---- Shot Prediction (Ghost Ball) ----
function getPrediction() {
    const dx = aimCurrent.x - aimStart.x;
    const dy = aimCurrent.y - aimStart.y;
    const angle = Math.atan2(-dy, -dx);

    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);

    let closestDist = Infinity;
    let hitBall = null;

    const tx1 = dirX !== 0 ? ((bounds.left + BALL_RADIUS) - cueBall.x) / dirX : Infinity;
    const tx2 = dirX !== 0 ? ((bounds.right - BALL_RADIUS) - cueBall.x) / dirX : Infinity;
    const ty1 = dirY !== 0 ? ((bounds.top + BALL_RADIUS) - cueBall.y) / dirY : Infinity;
    const ty2 = dirY !== 0 ? ((bounds.bottom - BALL_RADIUS) - cueBall.y) / dirY : Infinity;

    [tx1, tx2, ty1, ty2].forEach(t => {
        if (t > 0 && t < closestDist) closestDist = t;
    });

    balls.forEach(ball => {
        if (ball.id === 0 || !isOnTable(ball)) return;
        const ocX = cueBall.x - ball.x;
        const ocY = cueBall.y - ball.y;
        const b = 2.0 * (ocX * dirX + ocY * dirY);
        const c = (ocX * ocX + ocY * ocY) - (BALL_RADIUS * 2) * (BALL_RADIUS * 2);
        const discriminant = b * b - 4 * c;
        if (discriminant > 0) {
            const t = (-b - Math.sqrt(discriminant)) / 2.0;
            if (t > 0 && t < closestDist) {
                closestDist = t;
                hitBall = ball;
            }
        }
    });

    return {
        ghostX: cueBall.x + dirX * closestDist,
        ghostY: cueBall.y + dirY * closestDist,
        hitBall
    };
}

function isAimedNearPocket(ball, angle) {
    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);
    for (const p of pockets) {
        const vx = p.x - ball.x;
        const vy = p.y - ball.y;
        const dist = Math.hypot(vx, vy);
        if (dist < 1) continue;
        const dot = (vx * dirX + vy * dirY) / dist;
        if (dot > 0.985) return true;
    }
    return false;
}

// ---- Bot AI Logic (Easy / Pro / Shark) ----
function isPathBlocked(from, to, ignoreSet) {
    const segLen = Math.hypot(to.x - from.x, to.y - from.y);
    if (segLen < 0.001) return false;
    for (const obs of balls) {
        if (!isOnTable(obs) || ignoreSet.has(obs)) continue;
        const d = Math.abs((to.y - from.y) * obs.x - (to.x - from.x) * obs.y + to.x * from.y - to.y * from.x) / segLen;
        if (d < BALL_RADIUS * 2.02 && isBetween(from, obs, to)) return true;
    }
    return false;
}

function playBotTurn() {
    if (!isTableStill() || gameOverOverlay.classList.contains('active') || currentTurn !== 2) return;

    const jitterMap = { easy: 0.095, pro: 0.025, shark: 0.006 };
    const jitter = jitterMap[botDifficulty] ?? 0.025;

    const myType = players[2].type;
    let targetBalls = balls.filter(b => isOnTable(b) && b.id !== 0 && b.id !== 8);

    if (myType === 'solids') targetBalls = targetBalls.filter(b => b.id <= 7);
    if (myType === 'stripes') targetBalls = targetBalls.filter(b => b.id >= 9);

    if (targetBalls.length === 0) {
        const eight = balls.find(b => isOnTable(b) && b.id === 8);
        if (eight) targetBalls = [eight];
    }

    if (cueBallInHand && !isBreakShot && botDifficulty !== 'easy') {
        let bestSpot = null;
        let bestPlaceScore = -Infinity;
        for (const ball of targetBalls) {
            for (const pocket of pockets) {
                const aPocket = Math.atan2(pocket.y - ball.y, pocket.x - ball.x);
                const dPocket = Math.hypot(pocket.x - ball.x, pocket.y - ball.y);
                if (isPathBlocked(ball, pocket, new Set([cueBall, ball]))) continue;
                const placeDist = BALL_RADIUS * (botDifficulty === 'shark' ? 6.2 : 7.5);
                const px = ball.x - Math.cos(aPocket) * placeDist;
                const py = ball.y - Math.sin(aPocket) * placeDist;
                if (isPlacementValid(px, py) && !isPathBlocked({ x: px, y: py }, ball, new Set([cueBall, ball]))) {
                    const s = 500 - dPocket;
                    if (s > bestPlaceScore) { bestPlaceScore = s; bestSpot = { x: px, y: py }; }
                }
            }
        }
        if (bestSpot) {
            cueBall.x = bestSpot.x;
            cueBall.y = bestSpot.y;
            if (mp.active && mp.isHost && window.CGMP) {
                const norm = toNorm(cueBall.x, cueBall.y);
                CGMP.send('cue_place', { cueNx: norm.nx, cueNy: norm.ny });
            }
        }
    }

    const candidates = [];
    for (const ball of targetBalls) {
        for (const pocket of pockets) {
            const angleToPocket = Math.atan2(pocket.y - ball.y, pocket.x - ball.x);
            const distToPocket = Math.hypot(pocket.x - ball.x, pocket.y - ball.y);
            const ghost = {
                x: ball.x - Math.cos(angleToPocket) * (BALL_RADIUS * 2),
                y: ball.y - Math.sin(angleToPocket) * (BALL_RADIUS * 2)
            };

            const angleToGhost = Math.atan2(ghost.y - cueBall.y, ghost.x - cueBall.x);
            const distToGhost = Math.hypot(ghost.x - cueBall.x, ghost.y - cueBall.y);
            const cutDot = Math.cos(angleToPocket - angleToGhost);

            if (cutDot < (botDifficulty === 'shark' ? 0.18 : 0.26)) continue;

            const ignore = new Set([cueBall, ball]);
            if (isPathBlocked(cueBall, ghost, ignore)) continue;
            if (isPathBlocked(ball, pocket, ignore)) continue;

            const shotScore = cutDot * 140 - (distToGhost + distToPocket) * 0.08;
            const distFactor = Math.min(0.88, Math.max(0.38, (distToGhost + distToPocket) / ((bounds.right - bounds.left) * 1.15)));
            candidates.push({ shotScore, angle: angleToGhost, powerRatio: distFactor });
        }
    }

    candidates.sort((a, b) => b.shotScore - a.shotScore);

    let bestShot = null;
    if (candidates.length > 0) {
        const pickIdx = (botDifficulty === 'easy' && candidates.length > 1 && Math.random() < 0.45) ? 1 : 0;
        const chosen = candidates[pickIdx];
        bestShot = {
            angle: chosen.angle + (Math.random() - 0.5) * jitter,
            powerRatio: chosen.powerRatio
        };
    } else if (targetBalls.length > 0) {
        const fallbackBall = targetBalls[0];
        const angle = Math.atan2(fallbackBall.y - cueBall.y, fallbackBall.x - cueBall.x);
        bestShot = {
            angle: angle + (Math.random() - 0.5) * Math.max(0.08, jitter),
            powerRatio: botDifficulty === 'shark' ? 0.55 : 0.45
        };
    }

    if (bestShot) {
        const pullPx = bestShot.powerRatio * 120;
        isAiming = true;
        aimStart = { x: cueBall.x, y: cueBall.y };
        aimCurrent = {
            x: cueBall.x - Math.cos(bestShot.angle) * pullPx,
            y: cueBall.y - Math.sin(bestShot.angle) * pullPx
        };
        if (mp.active && mp.isHost && window.CGMP) {
            CGMP.send('aim_preview', { active: true, angle: bestShot.angle, powerRatio: bestShot.powerRatio, spinX: 0, spinY: 0 });
        }

        botTimers.push(setTimeout(() => {
            if (currentTurn !== 2 || gameOverOverlay.classList.contains('active') || mp.matchOver) {
                isAiming = false;
                return;
            }
            const vel = getShotVelocity(bestShot.powerRatio);
            activeShotSpin = { x: 0, y: 0, appliedOnHit: false };
            mp.shotTakenByTurn = 2;
            beginShotTracking();
            cueBall.vx = Math.cos(bestShot.angle) * vel;
            cueBall.vy = Math.sin(bestShot.angle) * vel;
            playHitSfx(vel * 0.6);
            if (bestShot.powerRatio > 0.72) triggerShake(4.5);
            isAiming = false;
            cueBallInHand = false;
            if (mp.active && mp.isHost && window.CGMP) {
                const norm = toNorm(cueBall.x, cueBall.y);
                CGMP.send('aim_preview', { active: false });
                CGMP.send('shot_fired', { angle: bestShot.angle, powerRatio: bestShot.powerRatio, spinX: 0, spinY: 0, cueNx: norm.nx, cueNy: norm.ny });
            }
            updateUI();
        }, 720));
    }
}

function isBetween(a, b, c) {
    const dot = (c.x - a.x) * (b.x - a.x) + (c.y - a.y) * (b.y - a.y);
    if (dot < 0) return false;
    const sqlen = (c.x - a.x) * (c.x - a.x) + (c.y - a.y) * (c.y - a.y);
    return dot <= sqlen;
}

// ---- Table Rendering (Cached per Theme & Size) ----
let tableCache = document.createElement('canvas');
let tableCacheKey = '';

function roundRectPath(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
}

function buildTableCache() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    tableCache.width = canvas.width;
    tableCache.height = canvas.height;
    const c = tableCache.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);

    const pal = getPoolPalette();
    const left = bounds.left, top = bounds.top, right = bounds.right, bottom = bounds.bottom;
    const railW = BALL_RADIUS * 1.6;
    const rx = left - railW, ry = top - railW;
    const rw = (right - left) + railW * 2;
    const rh = (bottom - top) + railW * 2;
    const rad = railW * 0.8;

    c.save();
    c.shadowColor = 'rgba(0, 0, 0, 0.52)';
    c.shadowBlur = 24;
    c.shadowOffsetY = 6;
    const wg = c.createLinearGradient(rx, ry, rx, ry + rh);
    wg.addColorStop(0, pal.woodTop);
    wg.addColorStop(0.5, pal.woodMid);
    wg.addColorStop(1, pal.woodBot);
    c.fillStyle = wg;
    roundRectPath(c, rx, ry, rw, rh, rad);
    c.fill();
    c.restore();

    c.save();
    roundRectPath(c, rx, ry, rw, rh, rad);
    c.clip();
    c.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    c.lineWidth = 1;
    for (let i = 0; i < 14; i++) {
        const yy = ry + (i + 0.5) * (rh / 14);
        c.beginPath();
        c.moveTo(rx, yy);
        c.bezierCurveTo(rx + rw * 0.3, ry + (i + 0.2) * (rh / 14), rx + rw * 0.7, ry + (i + 0.8) * (rh / 14), rx + rw, yy);
        c.stroke();
    }
    c.restore();

    c.fillStyle = pal.cushion;
    c.fillRect(left - BALL_RADIUS * 0.55, top - BALL_RADIUS * 0.55, (right - left) + BALL_RADIUS * 1.1, (bottom - top) + BALL_RADIUS * 1.1);

    const fg = c.createRadialGradient(
        (left + right) / 2, (top + bottom) / 2, (right - left) * 0.1,
        (left + right) / 2, (top + bottom) / 2, (right - left) * 0.68
    );
    fg.addColorStop(0, pal.feltCenter);
    fg.addColorStop(1, pal.feltEdge);
    c.fillStyle = fg;
    c.fillRect(left, top, right - left, bottom - top);

    c.save();
    c.beginPath();
    c.rect(left, top, right - left, bottom - top);
    c.clip();
    for (let i = 0; i < 1400; i++) {
        c.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.025)' : 'rgba(0, 0, 0, 0.04)';
        c.fillRect(left + Math.random() * (right - left), top + Math.random() * (bottom - top), 1.5, 1.5);
    }
    c.restore();

    pockets.forEach(p => {
        const pg = c.createRadialGradient(p.x, p.y - POCKET_RADIUS * 0.25, POCKET_RADIUS * 0.1, p.x, p.y, POCKET_RADIUS);
        pg.addColorStop(0, '#000000');
        pg.addColorStop(0.75, '#050505');
        pg.addColorStop(1, '#1a1a1a');
        c.fillStyle = pg;
        c.beginPath();
        c.arc(p.x, p.y, POCKET_RADIUS, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = pal.pocketRim;
        c.lineWidth = 2;
        c.stroke();
    });

    const headX = left + (right - left) * 0.25;
    const footX = left + (right - left) * 0.72;
    const midY = (top + bottom) / 2;
    c.strokeStyle = pal.line;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(headX, top);
    c.lineTo(headX, bottom);
    c.stroke();
    c.fillStyle = pal.line;
    [[headX, midY], [footX, midY]].forEach(([sx, sy]) => {
        c.beginPath();
        c.arc(sx, sy, BALL_RADIUS * 0.14, 0, Math.PI * 2);
        c.fill();
    });

    const drawDiamond = (x, y) => {
        const s = Math.max(3, railW * 0.16);
        c.save();
        c.translate(x, y);
        c.rotate(Math.PI / 4);
        c.fillRect(-s / 2, -s / 2, s, s);
        c.restore();
    };
    c.fillStyle = pal.diamond;
    [1 / 8, 2 / 8, 3 / 8, 5 / 8, 6 / 8, 7 / 8].forEach(f => {
        drawDiamond(left + f * (right - left), top - railW / 2);
        drawDiamond(left + f * (right - left), bottom + railW / 2);
    });
    [1 / 4, 2 / 4, 3 / 4].forEach(f => {
        drawDiamond(left - railW / 2, top + f * (bottom - top));
        drawDiamond(right + railW / 2, top + f * (bottom - top));
    });
}

function drawTable() {
    const theme = getTheme();
    const key = `${canvas.width}x${canvas.height}|${theme.bg}|${[bounds.left, bounds.top, bounds.right, bounds.bottom].join(',')}`;
    if (key !== tableCacheKey) {
        buildTableCache();
        tableCacheKey = key;
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    ctx.drawImage(tableCache, 0, 0, canvas.width / dpr, canvas.height / dpr);
}

// ---- Ball-in-hand helpers ----
function isPlacementValid(x, y) {
    if (x - BALL_RADIUS < bounds.left || x + BALL_RADIUS > bounds.right ||
        y - BALL_RADIUS < bounds.top || y + BALL_RADIUS > bounds.bottom) return false;
    return balls.every(b => b === cueBall || !b.active ||
        Math.hypot(b.x - x, b.y - y) >= BALL_RADIUS * 2.02);
}

function drawPlacementHint() {
    if (!cueBallInHand || !cueBall || !cueBall.active) return;
    const valid = isPlacementValid(cueBall.x, cueBall.y);
    const theme = getTheme();
    ctx.save();
    ctx.beginPath();
    ctx.arc(cueBall.x, cueBall.y, BALL_RADIUS * 1.7, 0, Math.PI * 2);
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = valid ? theme.accent : '#ef4444';
    ctx.stroke();
    ctx.restore();
}

function drawCueAndPrediction() {
    if (!cueBall || !cueBall.active) return;

    let angle;
    let power;
    let powerRatio;
    let isRemoteVisual = false;

    if (isAiming) {
        const dx = aimStart.x - aimCurrent.x;
        const dy = aimStart.y - aimCurrent.y;
        const rawPull = Math.hypot(dx, dy);
        if (rawPull < 2) return;
        angle = Math.atan2(dy, dx);
        power = Math.min(rawPull, 120);
        powerRatio = power / 120;
    } else if (mp.active && mp.remoteAim && mp.remoteAim.active && isTableStill()) {
        angle = mp.remoteAim.angle;
        powerRatio = Math.min(1, Math.max(0.02, mp.remoteAim.powerRatio || 0.2));
        power = powerRatio * 120;
        isRemoteVisual = true;
    } else {
        return;
    }

    const theme = getTheme();

    if (!isRemoteVisual && canLocalControl()) {
        updatePowerHUD(powerRatio);
    }

    const prevAimStart = aimStart;
    const prevAimCurrent = aimCurrent;
    if (isRemoteVisual) {
        aimStart = { x: cueBall.x, y: cueBall.y };
        aimCurrent = {
            x: cueBall.x - Math.cos(angle) * power,
            y: cueBall.y - Math.sin(angle) * power
        };
    }
    const prediction = getPrediction();
    if (isRemoteVisual) {
        aimStart = prevAimStart;
        aimCurrent = prevAimCurrent;
    }
    const illegal = prediction.hitBall && isIllegalTarget(prediction.hitBall, currentTurn);
    const guideColor = illegal ? '#ef4444' : theme.accent;

    ctx.save();
    ctx.strokeStyle = illegal ? 'rgba(239, 68, 68, 0.55)' : 'rgba(255, 255, 255, 0.5)';
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cueBall.x, cueBall.y);
    ctx.lineTo(prediction.ghostX, prediction.ghostY);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.strokeStyle = illegal ? 'rgba(239, 68, 68, 0.9)' : 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(prediction.ghostX, prediction.ghostY, BALL_RADIUS, 0, Math.PI * 2);
    ctx.stroke();

    if (prediction.hitBall) {
        const tgtAngle = Math.atan2(prediction.hitBall.y - prediction.ghostY, prediction.hitBall.x - prediction.ghostX);
        const pocketLocked = !illegal && isAimedNearPocket(prediction.hitBall, tgtAngle);
        const guideLen = longTrajectory ? (pocketLocked ? 175 : 135) : 48;

        ctx.strokeStyle = pocketLocked ? '#22c55e' : guideColor;
        ctx.lineWidth = pocketLocked ? 2.5 : 2;
        ctx.beginPath();
        ctx.moveTo(prediction.hitBall.x, prediction.hitBall.y);
        ctx.lineTo(prediction.hitBall.x + Math.cos(tgtAngle) * guideLen, prediction.hitBall.y + Math.sin(tgtAngle) * guideLen);
        ctx.stroke();

        const diff = Math.atan2(Math.sin(angle - tgtAngle), Math.cos(angle - tgtAngle));
        const deflectAngle = tgtAngle + (diff >= 0 ? Math.PI / 2 : -Math.PI / 2);
        const maxDeflect = longTrajectory ? 76 : 36;
        const deflectLen = Math.min(maxDeflect, Math.abs(Math.sin(diff)) * maxDeflect * 1.1);
        if (deflectLen > 8) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
            ctx.lineWidth = 1.3;
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            ctx.moveTo(prediction.ghostX, prediction.ghostY);
            ctx.lineTo(prediction.ghostX + Math.cos(deflectAngle) * deflectLen, prediction.ghostY + Math.sin(deflectAngle) * deflectLen);
            ctx.stroke();
            ctx.setLineDash([]);
        }
    }
    ctx.restore();

    // Cue stick
    const cueOffset = BALL_RADIUS + 10 + power * 0.28;
    const cueLength = Math.min(320, (bounds.right - bounds.left) * 0.45);

    ctx.save();
    ctx.translate(cueBall.x, cueBall.y);
    ctx.rotate(angle + Math.PI);

    const stickGrad = ctx.createLinearGradient(cueOffset, 0, cueOffset + cueLength, 0);
    stickGrad.addColorStop(0, '#f3f4f6');
    stickGrad.addColorStop(0.28, '#d97706');
    stickGrad.addColorStop(1, '#78350f');

    ctx.fillStyle = stickGrad;
    ctx.fillRect(cueOffset, -3, cueLength, 6);

    ctx.fillStyle = theme.accent;
    ctx.fillRect(cueOffset, -3, 6, 6);
    ctx.restore();
}

function drawParticlesAndConfetti() {
    if (getTheme().motion !== 'on') {
        particles = [];
        confetti = [];
        return;
    }

    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.life -= p.decay;
        if (p.life <= 0) {
            particles.splice(i, 1);
            continue;
        }
        ctx.save();
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const h = canvas.height / dpr;
    for (let i = confetti.length - 1; i >= 0; i--) {
        const p = confetti[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.03;
        p.rot += p.rotSpeed;
        if (p.y > h + 30) {
            confetti.splice(i, 1);
            continue;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx.restore();
    }
}

function isTableStill() {
    return balls.every(b => !b.active || (b.scale >= 1 && b.vx === 0 && b.vy === 0));
}

// ---- Pointer Controls ----
function getCanvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches && e.touches.length ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches && e.touches.length ? e.touches[0].clientY : e.clientY;
    if (isForcedLandscape) {
        const sx = rect.height > 0 ? stageW / rect.height : 1;
        const sy = rect.width > 0 ? stageH / rect.width : 1;
        return {
            x: (clientY - rect.top) * sx,
            y: (rect.right - clientX) * sy
        };
    }
    const sx = rect.width > 0 ? stageW / rect.width : 1;
    const sy = rect.height > 0 ? stageH / rect.height : 1;
    return {
        x: (clientX - rect.left) * sx,
        y: (clientY - rect.top) * sy
    };
}

canvas.addEventListener('contextmenu', e => {
    if (isAiming) {
        e.preventDefault();
        isAiming = false;
        updatePowerHUD(0);
        if (mp.active && window.CGMP) CGMP.send('aim_preview', { active: false });
    }
});

window.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
        if (isAiming) {
            isAiming = false;
            updatePowerHUD(0);
            if (mp.active && window.CGMP) CGMP.send('aim_preview', { active: false });
        }
        if (isMenuDrawerOpen()) closeMenuDrawer();
        closeModal('helpOverlay');
        closeModal('statsOverlay');
    }
});

canvas.addEventListener('pointerdown', e => {
    tryLockLandscape();
    if (e.button === 2) {
        isAiming = false;
        updatePowerHUD(0);
        if (mp.active && window.CGMP) CGMP.send('aim_preview', { active: false });
        return;
    }
    if (isMenuDrawerOpen()) return;
    if (!isTableStill() || !cueBall.active || gameOverOverlay.classList.contains('active') || mp.matchOver) return;
    if (!canLocalControl()) return;

    const pos = getCanvasPos(e);
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}

    if (cueBallInHand && Math.hypot(pos.x - cueBall.x, pos.y - cueBall.y) < BALL_RADIUS * 3) {
        isAiming = false;
        isDraggingCueBall = true;
    } else {
        isDraggingCueBall = false;
        isAiming = true;
        aimStart = pos;
        aimCurrent = pos;
    }
});

canvas.addEventListener('pointermove', e => {
    const pos = getCanvasPos(e);
    if (isAiming) {
        aimCurrent = pos;
        if (mp.active && window.CGMP) {
            const now = performance.now();
            if (now - mp.lastAimSentAt >= 65) {
                const dx = aimStart.x - aimCurrent.x;
                const dy = aimStart.y - aimCurrent.y;
                const pull = Math.hypot(dx, dy);
                if (pull >= 4) {
                    mp.lastAimSentAt = now;
                    CGMP.send('aim_preview', {
                        active: true,
                        angle: Math.atan2(dy, dx),
                        powerRatio: Math.min(pull, 120) / 120,
                        spinX: cueSpin.x,
                        spinY: cueSpin.y
                    });
                }
            }
        }
    } else if (isDraggingCueBall && cueBallInHand && canLocalControl()) {
        const headX = bounds.left + (bounds.right - bounds.left) * 0.25;
        const maxX = isBreakShot ? headX : bounds.right - BALL_RADIUS;
        cueBall.x = Math.max(bounds.left + BALL_RADIUS, Math.min(pos.x, maxX));
        cueBall.y = Math.max(bounds.top + BALL_RADIUS, Math.min(pos.y, bounds.bottom - BALL_RADIUS));
        cueBall.tx = cueBall.x;
        cueBall.ty = cueBall.y;
        if (mp.active && window.CGMP) {
            const now = performance.now();
            if (now - mp.lastPlaceSentAt >= 50) {
                mp.lastPlaceSentAt = now;
                const norm = toNorm(cueBall.x, cueBall.y);
                CGMP.send('cue_place', { cueNx: norm.nx, cueNy: norm.ny });
            }
        }
    }
});

canvas.addEventListener('pointerup', () => {
    if (isDraggingCueBall && mp.active && window.CGMP && cueBall) {
        const norm = toNorm(cueBall.x, cueBall.y);
        CGMP.send('cue_place', { cueNx: norm.nx, cueNy: norm.ny });
    }
    isDraggingCueBall = false;
    if (isAiming) {
        const dx = aimStart.x - aimCurrent.x;
        const dy = aimStart.y - aimCurrent.y;
        const power = Math.min(Math.hypot(dx, dy), 120);
        const angle = Math.atan2(dy, dx);

        if (power > 10 && canLocalControl()) {
            if (cueBallInHand && !isPlacementValid(cueBall.x, cueBall.y)) {
                setStatus('Place cue ball on open felt!');
                playSfx('hit');
                isAiming = false;
                updatePowerHUD(0);
                if (mp.active && window.CGMP) CGMP.send('aim_preview', { active: false });
                return;
            }
            const powerRatio = power / 120;
            const norm = toNorm(cueBall.x, cueBall.y);

            if (mp.active && !mp.isHost) {
                cueBallInHand = false;
                isAiming = false;
                mp.guestShotInFlight = true;
                updatePowerHUD(0);
                playHitSfx(getShotVelocity(powerRatio) * 0.6);
                if (isBreakShot && powerRatio > 0.65) triggerShake(6);
                else if (powerRatio > 0.85) triggerShake(3.5);
                if (window.CGMP) {
                    CGMP.send('aim_preview', { active: false });
                    CGMP.send('shoot', {
                        angle,
                        powerRatio,
                        spinX: cueSpin.x,
                        spinY: cueSpin.y,
                        cueNx: norm.nx,
                        cueNy: norm.ny
                    });
                }
                updateUI();
                return;
            }

            cueBallInHand = false;
            const vel = getShotVelocity(powerRatio);
            activeShotSpin = { x: cueSpin.x, y: cueSpin.y, appliedOnHit: false };
            mp.shotTakenByTurn = currentTurn;
            beginShotTracking();
            cueBall.vx = Math.cos(angle) * vel;
            cueBall.vy = Math.sin(angle) * vel;
            playHitSfx(vel * 0.6);
            if (isBreakShot && powerRatio > 0.65) triggerShake(6);
            else if (powerRatio > 0.85) triggerShake(3.5);
            if (mp.active && mp.isHost && window.CGMP) {
                CGMP.send('aim_preview', { active: false });
                CGMP.send('shot_fired', {
                    angle,
                    powerRatio,
                    spinX: cueSpin.x,
                    spinY: cueSpin.y,
                    cueNx: norm.nx,
                    cueNy: norm.ny
                });
            }
            updateUI();
        } else if (mp.active && window.CGMP) {
            CGMP.send('aim_preview', { active: false });
        }
        isAiming = false;
        updatePowerHUD(0);
    }
});

canvas.addEventListener('pointercancel', () => {
    isDraggingCueBall = false;
    if (isAiming && mp.active && window.CGMP) {
        CGMP.send('aim_preview', { active: false });
    }
    isAiming = false;
    updatePowerHUD(0);
});

window.addEventListener('blur', () => {
    draggingSpin = false;
    isDraggingCueBall = false;
    if (isAiming) {
        isAiming = false;
        updatePowerHUD(0);
        if (mp.active && window.CGMP) CGMP.send('aim_preview', { active: false });
    }
});

// ---- Compact Mobile Menu Drawer ----
const poolMenuBtn = document.getElementById('poolMenuBtn');
const poolMenuDrawer = document.getElementById('poolMenuDrawer');
const poolMenuBackdrop = document.getElementById('poolMenuBackdrop');
const poolMenuClose = document.getElementById('poolMenuClose');

function isMenuDrawerOpen() {
    return Boolean(poolMenuDrawer && poolMenuDrawer.classList.contains('open'));
}

function openMenuDrawer() {
    if (!poolMenuDrawer) return;
    isAiming = false;
    isDraggingCueBall = false;
    updatePowerHUD(0);
    syncModeAndDifficultyUI();
    syncTrajectoryUI();
    syncDrawerAudioUI();
    syncDrawerThemeUI();
    syncFullscreenUI();
    poolMenuDrawer.classList.add('open');
    poolMenuDrawer.setAttribute('aria-hidden', 'false');
    if (poolMenuBtn) poolMenuBtn.setAttribute('aria-expanded', 'true');
    playSfx('open');
}

function closeMenuDrawer(silent = false) {
    if (!poolMenuDrawer || !poolMenuDrawer.classList.contains('open')) return;
    poolMenuDrawer.classList.remove('open');
    poolMenuDrawer.setAttribute('aria-hidden', 'true');
    if (poolMenuBtn) poolMenuBtn.setAttribute('aria-expanded', 'false');
    if (!silent) playSfx('close');
}

function syncDrawerAudioUI() {
    const soundIcon = document.getElementById('drawerSoundIcon');
    const soundLabel = document.getElementById('drawerSoundLabel');
    const slider = document.getElementById('drawerVolSlider');
    const volVal = document.getElementById('drawerVolVal');
    const muted = window.CG && typeof CG.isMuted === 'function' ? CG.isMuted() : false;
    const vol = window.CG && typeof CG.getVolume === 'function' ? CG.getVolume() : 0.7;
    const pct = Math.round((muted ? 0 : vol) * 100);
    if (soundIcon) {
        soundIcon.className = muted || vol === 0 ? 'fa-solid fa-volume-xmark' : 'fa-solid fa-volume-high';
    }
    if (soundLabel) soundLabel.textContent = muted || vol === 0 ? 'Muted' : 'On';
    if (slider) {
        slider.value = String(Math.round(vol * 100));
        slider.style.setProperty('--cg-vol-pct', `${pct}%`);
    }
    if (volVal) {
        volVal.textContent = `${pct}%`;
        volVal.classList.toggle('is-muted', muted || vol === 0);
    }
}

function buildDrawerThemeSwatches() {
    const grid = document.getElementById('drawerThemeGrid');
    const sec = document.getElementById('drawerThemeSection');
    if (!grid) return;
    const themes = window.CG && CG.THEMES ? CG.THEMES : null;
    if (!themes) {
        if (sec) sec.hidden = true;
        return;
    }
    grid.innerHTML = '';
    Object.keys(themes).forEach(key => {
        const info = themes[key];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pool-theme-swatch';
        btn.dataset.poolTheme = key;
        btn.title = info.label || key;
        btn.setAttribute('aria-label', info.label || key);
        btn.style.background = info.swatch || info.bg0;
        btn.addEventListener('click', () => {
            if (window.CG && typeof CG.setTheme === 'function') {
                CG.setTheme({ bg: key });
                playSfx('click');
            }
        });
        grid.appendChild(btn);
    });
    syncDrawerThemeUI();
}

function syncDrawerThemeUI() {
    const grid = document.getElementById('drawerThemeGrid');
    if (!grid) return;
    const currentBg = getTheme().bg;
    grid.querySelectorAll('.pool-theme-swatch').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.poolTheme === currentBg);
    });
}

function syncFullscreenUI() {
    const fsBtn = document.getElementById('drawerFullscreenBtn');
    const fsIcon = document.getElementById('drawerFullscreenIcon');
    const fsLabel = document.getElementById('drawerFullscreenLabel');
    if (!fsBtn) return;
    const supported = Boolean(document.fullscreenEnabled || document.webkitFullscreenEnabled);
    fsBtn.hidden = !supported;
    const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    if (fsIcon) fsIcon.className = isFs ? 'fa-solid fa-compress' : 'fa-solid fa-expand';
    if (fsLabel) fsLabel.textContent = isFs ? 'Exit Full' : 'Fullscreen';
}

if (poolMenuBtn) {
    poolMenuBtn.addEventListener('click', () => {
        tryLockLandscape();
        if (isMenuDrawerOpen()) closeMenuDrawer();
        else openMenuDrawer();
    });
}
if (poolMenuBackdrop) poolMenuBackdrop.addEventListener('click', () => closeMenuDrawer());
if (poolMenuClose) poolMenuClose.addEventListener('click', () => closeMenuDrawer());

const drawerBtnPvE = document.getElementById('drawerBtnPvE');
const drawerBtnPvP = document.getElementById('drawerBtnPvP');
if (drawerBtnPvE) drawerBtnPvE.addEventListener('click', () => { setMode(true); closeMenuDrawer(true); });
if (drawerBtnPvP) drawerBtnPvP.addEventListener('click', () => { setMode(false); closeMenuDrawer(true); });

['Easy', 'Pro', 'Shark'].forEach(cap => {
    const el = document.getElementById(`drawerDiff${cap}`);
    if (el) el.addEventListener('click', () => setBotDifficulty(cap.toLowerCase()));
});

const drawerTrajLong = document.getElementById('drawerTrajLong');
const drawerTrajShort = document.getElementById('drawerTrajShort');
if (drawerTrajLong) drawerTrajLong.addEventListener('click', () => setTrajectoryMode(true));
if (drawerTrajShort) drawerTrajShort.addEventListener('click', () => setTrajectoryMode(false));

const drawerSoundBtn = document.getElementById('drawerSoundBtn');
const drawerVolSlider = document.getElementById('drawerVolSlider');
if (drawerSoundBtn) {
    drawerSoundBtn.addEventListener('click', () => {
        if (!window.CG) return;
        const nextMuted = !CG.isMuted();
        CG.setMuted(nextMuted);
        if (!nextMuted) playSfx('click');
        syncDrawerAudioUI();
    });
}
if (drawerVolSlider) {
    drawerVolSlider.addEventListener('input', () => {
        if (!window.CG) return;
        const nextVol = Math.min(1, Math.max(0, parseFloat(drawerVolSlider.value) / 100));
        if (CG.isMuted() && nextVol > 0) CG.setMuted(false);
        CG.setVolume(nextVol);
        syncDrawerAudioUI();
    });
    drawerVolSlider.addEventListener('change', () => {
        if (window.CG && !CG.isMuted() && CG.getVolume() > 0) playSfx('click');
    });
}

const drawerMpBtn = document.getElementById('drawerMpBtn');
const drawerRestartBtn = document.getElementById('drawerRestartBtn');
const drawerStatsBtn = document.getElementById('drawerStatsBtn');
const drawerHelpBtn = document.getElementById('drawerHelpBtn');
const drawerFullscreenBtn = document.getElementById('drawerFullscreenBtn');

if (drawerMpBtn) {
    drawerMpBtn.addEventListener('click', () => {
        closeMenuDrawer(true);
        if (window.CGMP) CGMP.openModal();
    });
}
if (drawerRestartBtn) {
    drawerRestartBtn.addEventListener('click', () => {
        closeMenuDrawer(true);
        playSfx('click');
        if (isMpActive()) {
            if (window.CGMP) CGMP.openModal();
            return;
        }
        initGame();
    });
}
if (drawerStatsBtn) {
    drawerStatsBtn.addEventListener('click', () => {
        closeMenuDrawer(true);
        refreshStatsModal();
        openModal('statsOverlay');
    });
}
if (drawerHelpBtn) {
    drawerHelpBtn.addEventListener('click', () => {
        closeMenuDrawer(true);
        openModal('helpOverlay');
    });
}
if (drawerFullscreenBtn) {
    drawerFullscreenBtn.addEventListener('click', () => {
        playSfx('click');
        const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
        if (isFs) {
            const exit = document.exitFullscreen || document.webkitExitFullscreen;
            if (exit) Promise.resolve(exit.call(document)).catch(() => {});
        } else {
            const root = document.documentElement;
            const req = root.requestFullscreen || root.webkitRequestFullscreen;
            if (req) {
                Promise.resolve(req.call(root))
                    .then(() => tryLockLandscape(true))
                    .catch(() => tryLockLandscape(true));
            } else {
                tryLockLandscape(true);
            }
        }
        closeMenuDrawer(true);
    });
}
document.addEventListener('fullscreenchange', () => {
    syncFullscreenUI();
    setTimeout(setupTableDimensions, 60);
});

// ---- Modals & CG Shell Mount ----
function openModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add('active');
    el.setAttribute('aria-hidden', 'false');
    playSfx('open');
}

function closeModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove('active');
    el.setAttribute('aria-hidden', 'true');
    playSfx('close');
}

function refreshStatsModal() {
    const wEl = document.getElementById('stat-pool-wins');
    const gEl = document.getElementById('stat-pool-games');
    if (wEl) wEl.textContent = String(readInt(POOL_STATS.wins));
    if (gEl) gEl.textContent = String(readInt(POOL_STATS.games));
}

document.getElementById('statsCloseBtn').addEventListener('click', () => closeModal('statsOverlay'));
document.getElementById('statsResetBtn').addEventListener('click', () => {
    writeInt(POOL_STATS.wins, 0);
    writeInt(POOL_STATS.games, 0);
    refreshStatsModal();
    playSfx('click');
    showToast('Pool stats reset');
});
document.getElementById('helpCloseBtn').addEventListener('click', () => closeModal('helpOverlay'));

['statsOverlay', 'helpOverlay'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
        el.addEventListener('click', e => {
            if (e.target === el) closeModal(id);
        });
    }
});

if (window.CG) {
    CG.mountActions({
        container: '#topbar-actions',
        extraButtons: [
            {
                id: 'pool-restart-btn',
                title: 'Re-rack Table',
                iconHtml: '<i class="fa-solid fa-rotate-right"></i>',
                onClick: () => {
                    playSfx('click');
                    if (isMpActive()) {
                        if (window.CGMP) CGMP.openModal();
                        return;
                    }
                    initGame();
                }
            },
            {
                id: 'pool-stats-btn',
                title: 'Stats',
                iconHtml: '<i class="fa-solid fa-chart-simple"></i>',
                onClick: () => {
                    refreshStatsModal();
                    openModal('statsOverlay');
                }
            },
            {
                id: 'pool-help-btn',
                title: 'How to Play',
                iconHtml: '<i class="fa-regular fa-circle-question"></i>',
                onClick: () => openModal('helpOverlay')
            }
        ]
    });

    CG.onThemeChange(() => {
        tableCacheKey = '';
        syncDrawerThemeUI();
        setupTableDimensions();
    });
    if (typeof CG.onMuteChange === 'function') CG.onMuteChange(syncDrawerAudioUI);
    if (typeof CG.onVolumeChange === 'function') CG.onVolumeChange(syncDrawerAudioUI);
}

buildDrawerThemeSwatches();
syncModeAndDifficultyUI();
syncTrajectoryUI();
syncDrawerAudioUI();
syncFullscreenUI();

// ---- Main Loop ----
let lastTime = 0;
let accumulator = 0;

function physicsTick() {
    const wasMoving = !isTableStill();

    const dtScale = 1 / SUBSTEPS;
    for (let s = 0; s < SUBSTEPS; s++) {
        balls.forEach(ball => ball.step(bounds, pockets, dtScale));
        resolveCollisions();
    }
    balls.forEach(ball => ball.applyFrictionAndVisuals());

    const isMovingNow = !isTableStill();
    if (wasMoving && !isMovingNow) checkTurnEnd();
}

function update(timestamp) {
    if (!lastTime) lastTime = timestamp;
    const dt = Math.min(100, Math.max(0, timestamp - lastTime));
    lastTime = timestamp;

    if (mp.active && !mp.isHost) {
        // Guest smoothly interpolates ball coordinates streamed from Host
        for (let i = 0; i < balls.length; i++) {
            const b = balls[i];
            if (b.active && typeof b.tx === 'number' && typeof b.ty === 'number') {
                b.x += (b.tx - b.x) * 0.48;
                b.y += (b.ty - b.y) * 0.48;
            }
        }
    } else {
        accumulator += dt;
        while (accumulator >= FIXED_STEP) {
            physicsTick();
            accumulator -= FIXED_STEP;
        }

        if (mp.active && mp.isHost && !isTableStill() && timestamp - mp.lastStreamAt >= 50) {
            mp.lastStreamAt = timestamp;
            streamBallsToGuest();
        }
    }

    ctx.save();
    if (shakeMag > 0.15 && getTheme().motion === 'on') {
        ctx.translate((Math.random() - 0.5) * shakeMag, (Math.random() - 0.5) * shakeMag);
        shakeMag *= 0.85;
    } else {
        shakeMag = 0;
    }

    drawTable();
    balls.forEach(ball => ball.draw(ctx));
    drawPlacementHint();
    drawCueAndPrediction();
    drawParticlesAndConfetti();
    ctx.restore();

    requestAnimationFrame(update);
}

let layoutRaf = 0;
function scheduleLayoutUpdate() {
    if (layoutRaf) cancelAnimationFrame(layoutRaf);
    layoutRaf = requestAnimationFrame(() => {
        layoutRaf = 0;
        setupTableDimensions();
    });
}

window.addEventListener('resize', scheduleLayoutUpdate);
window.addEventListener('load', scheduleLayoutUpdate);
window.addEventListener('orientationchange', () => setTimeout(setupTableDimensions, 90));
if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', scheduleLayoutUpdate);
}
if (screen.orientation) {
    screen.orientation.addEventListener('change', () => setTimeout(setupTableDimensions, 90));
}

initGame();
updateSpinUI();
requestAnimationFrame(update);

// ---- Multiplayer Sync & CGMP Registration ----
function serializeBallsNorm() {
    return balls.map(b => {
        const norm = toNorm(b.x, b.y);
        return [
            b.id,
            Math.round(norm.nx * 10000) / 10000,
            Math.round(norm.ny * 10000) / 10000,
            b.active ? 1 : 0,
            Math.round(b.scale * 100) / 100,
            Math.round(b.alpha * 100) / 100
        ];
    });
}

function applyBallsNorm(serialized, snap) {
    if (!Array.isArray(serialized)) return;
    for (let i = 0; i < serialized.length; i++) {
        const item = serialized[i];
        if (!Array.isArray(item) || item.length < 6) continue;
        const [id, nx, ny, activeFlag, scale, alpha] = item;
        const b = balls.find(ball => ball.id === id);
        if (!b) continue;
        const pos = fromNorm(nx, ny);
        b.tx = pos.x;
        b.ty = pos.y;
        if (snap || !b.active) {
            b.x = pos.x;
            b.y = pos.y;
        }
        b.active = Boolean(activeFlag);
        b.scale = Number(scale);
        b.alpha = Number(alpha);
        if (snap) {
            b.vx = 0;
            b.vy = 0;
        }
    }
}

function streamBallsToGuest() {
    if (!mp.active || !mp.isHost || !window.CGMP) return;
    CGMP.send('balls_sync', {
        balls: serializeBallsNorm(),
        pocketedOrder: pocketedOrder.slice()
    });
}

function sendTurnEndSnapshot(hadFoul, winnerObj) {
    if (!mp.active || !mp.isHost || !window.CGMP) return;
    CGMP.send('turn_end', {
        balls: serializeBallsNorm(),
        pocketedOrder: pocketedOrder.slice(),
        currentTurn,
        players: {
            1: { type: players[1].type },
            2: { type: players[2].type }
        },
        isTableOpen,
        isBreakShot,
        cueBallInHand,
        coopShooter: mp.coopShooter,
        status: statusMsg ? statusMsg.textContent : '',
        foul: Boolean(hadFoul),
        winner: winnerObj || null
    });
}

function syncMpHud() {
    if (!mp.active || !window.CGMP) return;
    const myTurn = canLocalControl();
    const p1Rem = getRemainingCount(1);
    const p2Rem = getRemainingCount(2);
    const p1Suit = players[1].type ? players[1].type.slice(0, 3).toUpperCase() : 'OPEN';
    const p2Suit = players[2].type ? players[2].type.slice(0, 3).toUpperCase() : 'OPEN';

    if (mp.mode === 'coop') {
        const statusText = currentTurn === 2
            ? 'Bot is shooting…'
            : (myTurn ? (cueBallInHand ? 'Your shot · Ball in Hand!' : 'Your shot (Team)') : `${mp.peerName}'s shot (Team)`);
        CGMP.setHud({
            localLabel: `Team (${p1Suit})`,
            localValue: `${p1Rem} left`,
            peerLabel: `Bot (${p2Suit})`,
            peerValue: `${p2Rem} left`,
            turn: myTurn ? 'local' : (currentTurn === 1 ? 'peer' : undefined),
            status: statusText
        });
        return;
    }

    const hostName = mp.isHost ? mp.localName : mp.peerName;
    const guestName = mp.isHost ? mp.peerName : mp.localName;
    const localNum = mp.isHost ? 1 : 2;
    const peerNum = mp.isHost ? 2 : 1;
    const localSuit = localNum === 1 ? p1Suit : p2Suit;
    const peerSuit = peerNum === 1 ? p1Suit : p2Suit;
    const localRem = localNum === 1 ? p1Rem : p2Rem;
    const peerRem = peerNum === 1 ? p1Rem : p2Rem;
    const statusText = myTurn
        ? (cueBallInHand ? 'Your Turn · Ball in Hand!' : 'Your Turn — Aim & Shoot')
        : `${peerNum === 1 ? hostName : guestName}'s Turn`;

    CGMP.setHud({
        localLabel: `${mp.localName} (${localSuit})`,
        localValue: `${localRem} left`,
        peerLabel: `${mp.peerName} (${peerSuit})`,
        peerValue: `${peerRem} left`,
        turn: myTurn ? 'local' : 'peer',
        status: statusText
    });
}

function showMpPoolResult(winnerNum, title, subtitle) {
    if (!window.CGMP) return;
    let outcome;
    if (mp.mode === 'coop') {
        outcome = winnerNum === 1 ? 'coop-win' : 'coop-loss';
        if (winnerNum === 1) launchVictoryConfetti();
    } else {
        const localNum = mp.isHost ? 1 : 2;
        outcome = winnerNum === localNum ? 'win' : 'loss';
        if (outcome === 'win') launchVictoryConfetti();
    }
    const hostName = mp.isHost ? mp.localName : mp.peerName;
    const guestName = mp.isHost ? mp.peerName : mp.localName;
    const stats = mp.mode === 'coop'
        ? [
            { label: 'Team Left', value: String(getRemainingCount(1)) },
            { label: 'Bot Left', value: String(getRemainingCount(2)) },
            { label: 'Pocketed', value: String(pocketedOrder.length) }
        ]
        : [
            { label: hostName, value: `${getRemainingCount(1)} left` },
            { label: guestName, value: `${getRemainingCount(2)} left` },
            { label: 'Pocketed', value: String(pocketedOrder.length) }
        ];
    CGMP.showResult({ outcome, title, subtitle, stats });
}

function setMpSoloControlsVisible(visible) {
    const modeSeg = document.getElementById('modeSegGroup');
    const diffSeg = document.getElementById('botDiffGroup');
    if (modeSeg) modeSeg.style.display = visible ? '' : 'none';
    if (diffSeg) diffSeg.style.display = visible ? '' : 'none';
}

if (window.CGMP) {
    CGMP.register({
        id: 'pool',
        name: 'Pool',
        href: 'games/pool.html',
        mountTarget: '#topbar-actions',
        maxPlayers: 2,
        modes: [
            {
                id: '1v1',
                label: '1v1 Online 8-Ball',
                desc: 'Host is Player 1, Guest is Player 2. Classic 8-Ball with live cue aim & spin!'
            },
            {
                id: 'coop',
                label: 'Co-op Scotch Doubles',
                desc: 'Alternate shots together on Team 1 to defeat the AI Bot!'
            }
        ],
        options: [
            {
                id: 'botDiff',
                label: 'Co-op Bot Skill',
                default: 'pro',
                choices: [
                    { value: 'easy', label: 'Easy' },
                    { value: 'pro', label: 'Pro' },
                    { value: 'shark', label: 'Shark' }
                ]
            }
        ],
        onStart(ctxData) {
            if (!mp.active) {
                mp.savedIsPvE = isPvE;
                mp.savedBotDiff = botDifficulty;
            }
            mp.active = true;
            mp.mode = (ctxData && ctxData.mode) || '1v1';
            mp.isHost = Boolean(ctxData && ctxData.isHost);
            mp.localName = (ctxData && ctxData.localPlayer && ctxData.localPlayer.name) || (mp.isHost ? 'Host' : 'Guest');
            mp.peerName = (ctxData && ctxData.peerPlayer && ctxData.peerPlayer.name) || (mp.isHost ? 'Guest' : 'Host');
            mp.coopShooter = 'host';
            mp.shotTakenByTurn = 1;
            mp.remoteAim = null;
            mp.lastAimSentAt = 0;
            mp.lastPlaceSentAt = 0;
            mp.lastStreamAt = 0;
            mp.guestShotInFlight = false;
            mp.matchOver = false;

            isPvE = mp.mode === 'coop';
            if (mp.mode === 'coop' && ctxData?.options?.botDiff) {
                botDifficulty = ctxData.options.botDiff;
            }
            setMpSoloControlsVisible(false);
            syncModeAndDifficultyUI();
            initGame();
            setStatus(canLocalControl() ? 'Break Shot!' : `${playerName(1)} to Break`);
            updateUI();

            if (mp.isHost) {
                sendTurnEndSnapshot(false, null);
            }
        },
        onMessage(type, payload) {
            if (!mp.active || !payload) return;

            if (type === 'aim_preview') {
                if (payload.active) {
                    mp.remoteAim = {
                        active: true,
                        angle: Number(payload.angle) || 0,
                        powerRatio: Number(payload.powerRatio) || 0.2,
                        spinX: Number(payload.spinX) || 0,
                        spinY: Number(payload.spinY) || 0
                    };
                } else {
                    mp.remoteAim = null;
                }
                return;
            }

            if (type === 'cue_place' && cueBall && cueBallInHand) {
                const pos = fromNorm(Number(payload.cueNx) || 0.25, Number(payload.cueNy) || 0.5);
                cueBall.x = pos.x;
                cueBall.y = pos.y;
                cueBall.tx = pos.x;
                cueBall.ty = pos.y;
                return;
            }

            if (type === 'shoot' && mp.isHost && !mp.matchOver) {
                const guestCanShoot = mp.mode === '1v1'
                    ? currentTurn === 2
                    : (currentTurn === 1 && mp.coopShooter === 'guest');
                if (!guestCanShoot || !isTableStill() || !cueBall || !cueBall.active) return;

                if (cueBallInHand && typeof payload.cueNx === 'number' && typeof payload.cueNy === 'number') {
                    const pos = fromNorm(payload.cueNx, payload.cueNy);
                    if (isPlacementValid(pos.x, pos.y)) {
                        cueBall.x = pos.x;
                        cueBall.y = pos.y;
                        cueBall.tx = pos.x;
                        cueBall.ty = pos.y;
                    }
                }
                const angle = Number(payload.angle) || 0;
                const powerRatio = Math.min(1, Math.max(0.05, Number(payload.powerRatio) || 0.3));
                const vel = getShotVelocity(powerRatio);
                cueBallInHand = false;
                mp.remoteAim = null;
                mp.shotTakenByTurn = currentTurn;
                beginShotTracking();
                activeShotSpin = {
                    x: Math.max(-1, Math.min(1, Number(payload.spinX) || 0)),
                    y: Math.max(-1, Math.min(1, Number(payload.spinY) || 0)),
                    appliedOnHit: false
                };
                cueBall.vx = Math.cos(angle) * vel;
                cueBall.vy = Math.sin(angle) * vel;
                playHitSfx(vel * 0.6);
                if (isBreakShot && powerRatio > 0.65) triggerShake(6);
                else if (powerRatio > 0.85) triggerShake(3.5);
                updateUI();
                return;
            }

            if (type === 'shot_fired' && !mp.isHost) {
                mp.remoteAim = null;
                mp.guestShotInFlight = true;
                cueBallInHand = false;
                const powerRatio = Math.min(1, Math.max(0.05, Number(payload.powerRatio) || 0.3));
                playHitSfx(getShotVelocity(powerRatio) * 0.6);
                if (isBreakShot && powerRatio > 0.65) triggerShake(6);
                else if (powerRatio > 0.85) triggerShake(3.5);
                updateUI();
                return;
            }

            if (type === 'balls_sync' && !mp.isHost) {
                applyBallsNorm(payload.balls, false);
                if (Array.isArray(payload.pocketedOrder) && payload.pocketedOrder.length !== pocketedOrder.length) {
                    const prevLen = pocketedOrder.length;
                    pocketedOrder = payload.pocketedOrder.slice();
                    renderRailTray();
                    if (pocketedOrder.length > prevLen) playSfx('score');
                }
                return;
            }

            if (type === 'turn_end' && !mp.isHost) {
                mp.guestShotInFlight = false;
                applyBallsNorm(payload.balls, true);
                if (Array.isArray(payload.pocketedOrder)) {
                    pocketedOrder = payload.pocketedOrder.slice();
                    renderRailTray();
                }
                currentTurn = Number(payload.currentTurn) || 1;
                if (payload.players && payload.players[1] && payload.players[2]) {
                    players[1].type = payload.players[1].type || null;
                    players[2].type = payload.players[2].type || null;
                }
                isTableOpen = Boolean(payload.isTableOpen);
                isBreakShot = Boolean(payload.isBreakShot);
                cueBallInHand = Boolean(payload.cueBallInHand);
                if (payload.coopShooter) mp.coopShooter = payload.coopShooter;
                mp.remoteAim = null;
                if (payload.status) setStatus(payload.status);
                if (payload.foul) playSfx('fail');
                updateUI();

                if (payload.winner && !mp.matchOver) {
                    mp.matchOver = true;
                    showMpPoolResult(payload.winner.winnerNum, payload.winner.title, payload.winner.subtitle);
                }
            }
        },
        onPeerLeave() {
            if (!mp.active || mp.matchOver) return;
            clearBotTimers();
            mp.matchOver = true;
            CGMP.showResult({
                outcome: mp.mode === 'coop' ? 'coop-loss' : 'win',
                title: mp.mode === 'coop' ? 'Partner Disconnected' : 'Opponent Disconnected',
                subtitle: mp.mode === 'coop' ? 'Your co-op partner left the table.' : 'You win the rack by forfeit!',
                stats: [{ label: 'Pocketed', value: String(pocketedOrder.length) }]
            });
        },
        onExit() {
            clearBotTimers();
            mp.active = false;
            mp.matchOver = false;
            mp.guestShotInFlight = false;
            mp.remoteAim = null;
            isPvE = mp.savedIsPvE;
            botDifficulty = mp.savedBotDiff;
            setMpSoloControlsVisible(true);
            syncModeAndDifficultyUI();
            initGame();
        }
    });
}
