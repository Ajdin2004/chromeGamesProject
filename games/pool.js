const canvas = document.getElementById('poolCanvas');
const ctx = canvas.getContext('2d');
const statusMsg = document.getElementById('statusMsg');
const gameOverOverlay = document.getElementById('gameOverOverlay');
const winnerText = document.getElementById('winnerText');

// UI Elements
const p1Display = document.getElementById('p1Display');
const p2Display = document.getElementById('p2Display');
const p1Type = document.getElementById('p1Type');
const p2Type = document.getElementById('p2Type');
const p1Count = document.getElementById('p1Count');
const p2Count = document.getElementById('p2Count');

// Game Modes
let isPvE = true;
document.getElementById('btnPvE').addEventListener('click', (e) => setMode(true, e.target));
document.getElementById('btnPvP').addEventListener('click', (e) => setMode(false, e.target));
document.getElementById('btnRestart').addEventListener('click', initGame);

function setMode(botEnabled, btn) {
    isPvE = botEnabled;
    document.getElementById('btnPvE').classList.toggle('active', botEnabled);
    document.getElementById('btnPvP').classList.toggle('active', !botEnabled);
    document.getElementById('p2Display').innerHTML = `<span id="p2Count">(7)</span> <span id="p2Type" class="ball-type-badge">OPEN</span> ${botEnabled ? 'Bot' : 'Player 2'}`;
    initGame();
}

// --- Physics Constants ---
const TABLE_RATIO = 2; 
const FRICTION = 0.985;
const RESTITUTION = 0.95; 
const CUSHION_RESTITUTION = 0.8;
const FIXED_STEP = 1000 / 60;
const SUBSTEPS = 4;

let BALL_RADIUS = 10;
let POCKET_RADIUS = 18;
let botTimers = [];

function clearBotTimers() {
    botTimers.forEach(id => clearTimeout(id));
    botTimers = [];
}

function getShotVelocity(powerRatio) {
    // Normalized to table size (BALL_RADIUS = tableW / 52) so desktop & mobile feel identical
    return Math.min(1, Math.max(0, powerRatio)) * (BALL_RADIUS * 1.95);
}

// --- Web Audio Synthesizer ---
let audioCtx = null;
function initAudio() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
}

const Sound = {
    hit(volume = 1) {
        if (!audioCtx) return;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(300 + Math.random() * 100, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(100, audioCtx.currentTime + 0.05);
        gain.gain.setValueAtTime(Math.min(0.4, 0.05 * volume), audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.05);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(); osc.stop(audioCtx.currentTime + 0.05);
    },
    pocket() {
        if (!audioCtx) return;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(120, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(40, audioCtx.currentTime + 0.2);
        gain.gain.setValueAtTime(0.4, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.2);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(); osc.stop(audioCtx.currentTime + 0.2);
    }
};

// --- Entities ---
class Ball {
    constructor(id, x, y, color, stripe = false) {
        this.id = id;
        this.x = x;
        this.y = y;
        this.vx = 0;
        this.vy = 0;
        this.color = color;
        this.stripe = stripe;

        // Animation states
        this.active = true;
        this.scale = 1;
        this.alpha = 1;
    }

    step(bounds, pockets, dtScale) {
        if (!this.active) return;

        // Pocket animation shrinking state (runs once per tick, not per substep)
        if (this.scale < 1) return;

        this.x += this.vx * dtScale;
        this.y += this.vy * dtScale;

        const speed = Math.hypot(this.vx, this.vy);

        // Pocket Detection
        let inPocketRadius = false;
        for (let p of pockets) {
            const d = Math.hypot(this.x - p.x, this.y - p.y);
            if (d < POCKET_RADIUS * 0.85) {
                this.scale = 0.99; // trigger shrink animation
                Sound.pocket();
                handlePocketedBall(this);
                return;
            }
            if (d < POCKET_RADIUS * 1.25) {
                inPocketRadius = true;
            }
        }

        // Safety containment: never let a ball escape through a pocket mouth
        if (this.x < bounds.left - BALL_RADIUS * 0.4 || this.x > bounds.right + BALL_RADIUS * 0.4 ||
            this.y < bounds.top - BALL_RADIUS * 0.4 || this.y > bounds.bottom + BALL_RADIUS * 0.4) {
            let nearest = pockets[0];
            let nd = Infinity;
            for (let p of pockets) {
                const d = Math.hypot(this.x - p.x, this.y - p.y);
                if (d < nd) { nd = d; nearest = p; }
            }
            this.x = nearest.x;
            this.y = nearest.y;
            this.scale = 0.99;
            Sound.pocket();
            handlePocketedBall(this);
            return;
        }

        // Cushion Collisions
        if (!inPocketRadius) {
            if (this.x - BALL_RADIUS < bounds.left) {
                this.x = bounds.left + BALL_RADIUS;
                this.vx = Math.abs(this.vx) * CUSHION_RESTITUTION;
                Sound.hit(speed);
            } else if (this.x + BALL_RADIUS > bounds.right) {
                this.x = bounds.right - BALL_RADIUS;
                this.vx = -Math.abs(this.vx) * CUSHION_RESTITUTION;
                Sound.hit(speed);
            }

            if (this.y - BALL_RADIUS < bounds.top) {
                this.y = bounds.top + BALL_RADIUS;
                this.vy = Math.abs(this.vy) * CUSHION_RESTITUTION;
                Sound.hit(speed);
            } else if (this.y + BALL_RADIUS > bounds.bottom) {
                this.y = bounds.bottom - BALL_RADIUS;
                this.vy = -Math.abs(this.vy) * CUSHION_RESTITUTION;
                Sound.hit(speed);
            }
        }
    }

    applyFrictionAndVisuals() {
        if (!this.active) return;

        // Pocket shrink animation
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

    draw(ctx) {
        if (!this.active || this.alpha <= 0) return;
        const R = BALL_RADIUS;

        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.translate(this.x, this.y);
        ctx.scale(this.scale, this.scale);

        // Soft contact shadow on the felt
        ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
        ctx.beginPath();
        ctx.arc(R * 0.1, R * 0.22, R * 0.95, 0, Math.PI * 2);
        ctx.fill();

        // Clip everything to the sphere silhouette
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, R, 0, Math.PI * 2);
        ctx.clip();

        // Base sphere body
        if (this.stripe) {
            const g = ctx.createLinearGradient(-R, -R, R, R);
            g.addColorStop(0, '#ffffff');
            g.addColorStop(1, '#d9dde3');
            ctx.fillStyle = g;
        } else {
            const g = ctx.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R * 1.25);
            g.addColorStop(0, shade(this.color, 0.45));
            g.addColorStop(0.55, this.color);
            g.addColorStop(1, shade(this.color, -0.55));
            ctx.fillStyle = g;
        }
        ctx.fillRect(-R, -R, R * 2, R * 2);

        // Crisp horizontal colour band for striped balls
        if (this.stripe) {
            ctx.fillStyle = this.color;
            ctx.fillRect(-R, -R * 0.54, R * 2, R * 1.08);
        }

        // Centered, always-legible number circle
        if (this.id !== 0) {
            const rNum = R * 0.44;
            const ng = ctx.createRadialGradient(-rNum * 0.3, -rNum * 0.3, rNum * 0.1, 0, 0, rNum);
            ng.addColorStop(0, '#ffffff');
            ng.addColorStop(1, '#cfd4dc');
            ctx.fillStyle = ng;
            ctx.beginPath();
            ctx.arc(0, 0, rNum, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#101418';
            ctx.font = `800 ${rNum * 1.15}px Outfit, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(this.id, 0, rNum * 0.08);
        }

        // Fixed light shading overlay (top-left light source)
        const shadeGrad = ctx.createRadialGradient(-R * 0.4, -R * 0.45, R * 0.1, 0, 0, R * 1.05);
        shadeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.32)');
        shadeGrad.addColorStop(0.35, 'rgba(255, 255, 255, 0.04)');
        shadeGrad.addColorStop(0.75, 'rgba(0, 0, 0, 0.12)');
        shadeGrad.addColorStop(1, 'rgba(0, 0, 0, 0.44)');
        ctx.fillStyle = shadeGrad;
        ctx.fillRect(-R, -R, R * 2, R * 2);

        ctx.restore(); // remove sphere clip

        // Glossy specular highlight
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.beginPath();
        ctx.ellipse(-R * 0.38, -R * 0.42, R * 0.25, R * 0.14, -Math.PI / 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }
}

// Lighten (amt > 0) or darken (amt < 0) a hex colour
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


// --- Game State & Rules ---
let balls = [];
let pockets = [];
let bounds = {};
let prevBounds = null;
const isOnTable = b => b.active && b.scale >= 1;
function playerName(n) { return n === 1 ? 'Player 1' : (isPvE ? 'Bot' : 'Player 2'); }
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

const COLOR_MAP = [
    '#ffffff', // 0: Cue
    '#facc15', '#3b82f6', '#ef4444', '#a855f7', '#f97316', '#22c55e', '#881337', // 1-7 Solid
    '#111827', // 8: Black
    '#facc15', '#3b82f6', '#ef4444', '#a855f7', '#f97316', '#22c55e', '#881337'  // 9-15 Stripes
];

function setupTableDimensions() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w;
    canvas.height = h;

    // In landscape mode, reduce UI padding to let the table use more space.
    // Landscape has less vertical room but plenty of horizontal width; with
    // a fixed 2:1 ratio reducing vertical padding makes the table wider too.
    const isLandscape = w > h;
    const uiPaddingTop = isLandscape ? 50 : 60; 
    const uiPaddingBottom = isLandscape ? 50 : 75; 
    const availableH = h - uiPaddingTop - uiPaddingBottom - (isLandscape ? 10 : 30);
    const availableW = w - (isLandscape ? 10 : 30);

    let tableW = availableW;
    let tableH = tableW / TABLE_RATIO;

    if (tableH > availableH) {
        tableH = availableH;
        tableW = tableH * TABLE_RATIO;
    }

    const offsetX = (w - tableW) / 2;
    const offsetY = uiPaddingTop + 10 + (availableH - tableH) / 2;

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

    // Remap ball positions proportionally when the table is resized,
    // preserving each ball's relative position on the table across orientation changes.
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
            }
        });
    }

    prevBounds = {
        left: bounds.left,
        top: bounds.top,
        right: bounds.right,
        bottom: bounds.bottom
    };
}

function initGame() {
    clearBotTimers();
    gameOverOverlay.classList.remove('active');
    
    currentTurn = 1;
    players = { 1: { type: null, pottedThisTurn: false }, 2: { type: null, pottedThisTurn: false } };
    isTableOpen = true;
    isBreakShot = true;
    firstHitBall = null;
    foulCommitted = false;
    eightBallPocketed = false;
    eightBallWasLegal = false;
    turnEnding = false;
    isAiming = false;
    isDraggingCueBall = false;
    cueBallInHand = true;
    balls = [];

    setupTableDimensions();

    cueBall = new Ball(0, bounds.left + (bounds.right - bounds.left) * 0.25, (bounds.top + bounds.bottom) / 2, '#ffffff');
    balls.push(cueBall);

    // 15-ball rack setup
    const rackStartX = bounds.left + (bounds.right - bounds.left) * 0.72;
    const centerY = (bounds.top + bounds.bottom) / 2;
    const rowSpacing = BALL_RADIUS * 1.732;

    const rackPattern = [
        [1], [9, 2], [3, 8, 10], [11, 4, 12, 5], [13, 6, 14, 7, 15]
    ];

    let rowX = rackStartX;
    rackPattern.forEach((row, r) => {
        let startY = centerY - (r * BALL_RADIUS);
        row.forEach((id, c) => {
            const isStripe = id > 8;
            balls.push(new Ball(id, rowX, startY + (c * BALL_RADIUS * 2.05), COLOR_MAP[id], isStripe));
        });
        rowX += rowSpacing;
    });

    updateUI();
    setStatus("Break Shot! Drag cue ball to position.");
}

function updateUI() {
    p1Display.classList.toggle('active-turn', currentTurn === 1);
    p2Display.classList.toggle('active-turn', currentTurn === 2);

    const p1TypeEl = document.getElementById('p1Type');
    const p2TypeEl = document.getElementById('p2Type');
    const p1CountEl = document.getElementById('p1Count');
    const p2CountEl = document.getElementById('p2Count');

    if (p1TypeEl) p1TypeEl.textContent = players[1].type ? players[1].type.toUpperCase() : "OPEN";
    if (p2TypeEl) p2TypeEl.textContent = players[2].type ? players[2].type.toUpperCase() : "OPEN";

    const solidsLeft = balls.filter(b => isOnTable(b) && b.id >= 1 && b.id <= 7).length;
    const stripesLeft = balls.filter(b => isOnTable(b) && b.id >= 9 && b.id <= 15).length;

    if (p1CountEl) p1CountEl.textContent = `(${players[1].type === 'solids' ? solidsLeft : (players[1].type === 'stripes' ? stripesLeft : 7)})`;
    if (p2CountEl) p2CountEl.textContent = `(${players[2].type === 'solids' ? solidsLeft : (players[2].type === 'stripes' ? stripesLeft : 7)})`;
}

function getRemainingCount(playerNum) {
    const t = players[playerNum].type;
    if (!t) return 7;
    return balls.filter(b => isOnTable(b) && (t === 'solids' ? (b.id >= 1 && b.id <= 7) : (b.id >= 9 && b.id <= 15))).length;
}

function isIllegalTarget(ball, playerNum) {
    if (!ball || ball.id === 0) return false;
    const myType = players[playerNum].type;
    if (ball.id === 8) {
        return isTableOpen || getRemainingCount(playerNum) > 0;
    }
    if (isTableOpen || !myType) return false;
    const bType = ball.id > 8 ? 'stripes' : 'solids';
    return bType !== myType;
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

// --- Rules & Logic ---
function handlePocketedBall(ball) {
    if (ball.id === 0) {
        foulCommitted = true;
        setStatus("Scratch! Opponent gets ball in hand.");
    } else if (ball.id === 8) {
        eightBallPocketed = true;
        eightBallWasLegal = !isTableOpen && getRemainingCount(currentTurn) === 0;
    } else {
        const isStripe = ball.id > 8;
        const type = isStripe ? 'stripes' : 'solids';

        if (isTableOpen && !foulCommitted) {
            players[currentTurn].type = type;
            players[currentTurn === 1 ? 2 : 1].type = isStripe ? 'solids' : 'stripes';
            isTableOpen = false;
            players[currentTurn].pottedThisTurn = true;
            setStatus(`${playerName(currentTurn)} is ${type}!`);
        } else if (players[currentTurn].type === type) {
            players[currentTurn].pottedThisTurn = true;
        }
    }
}

function checkTurnEnd() {
    if (!isTableStill() || turnEnding) return;
    turnEnding = true;
    isBreakShot = false;

    if (!firstHitBall && !foulCommitted) {
        foulCommitted = true;
        setStatus("Foul! Failed to hit a ball.");
    } else if (firstHitBall && !isTableOpen && !foulCommitted) {
        const hitType = firstHitBall.id > 8 ? 'stripes' : 'solids';
        if (firstHitBall.id === 8) {
            if (getRemainingCount(currentTurn) > 0) {
                foulCommitted = true;
                setStatus("Foul! Hit the 8-ball early.");
            }
        } else if (hitType !== players[currentTurn].type) {
            foulCommitted = true;
            setStatus("Foul! Hit opponent's ball first.");
        }
    }

    // Resolve 8-ball after all balls settle (handles simultaneous scratch + 8-ball)
    if (eightBallPocketed) {
        if (eightBallWasLegal && !foulCommitted) {
            endGame(`${playerName(currentTurn)} Wins!`);
        } else {
            endGame(`${playerName(currentTurn === 1 ? 2 : 1)} Wins! (Illegally pocketed 8-ball)`);
        }
        eightBallPocketed = false;
        turnEnding = false;
        updateUI();
        return;
    }

    if (foulCommitted || !players[currentTurn].pottedThisTurn) {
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
            setStatus(`${playerName(currentTurn)}'s Turn. Ball in hand!`);
        } else {
            setStatus(`${playerName(currentTurn)}'s Turn.`);
        }
    } else {
        setStatus(`${playerName(currentTurn)} continues.`);
    }

    players[1].pottedThisTurn = false;
    players[2].pottedThisTurn = false;
    firstHitBall = null;
    foulCommitted = false;
    turnEnding = false;

    updateUI();

    if (isPvE && currentTurn === 2 && !gameOverOverlay.classList.contains('active')) {
        botTimers.push(setTimeout(playBotTurn, 900));
    }
}

function endGame(msg) {
    clearBotTimers();
    winnerText.textContent = msg;
    gameOverOverlay.classList.add('active');
}

// --- Physics Collision Engine ---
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

                // Only apply elastic impulse if balls are approaching each other
                const kx = b1.vx - b2.vx;
                const ky = b1.vy - b2.vy;
                const vn = nx * kx + ny * ky;
                if (vn > 0) {
                    const p = vn * RESTITUTION;
                    b1.vx -= p * nx;
                    b1.vy -= p * ny;
                    b2.vx += p * nx;
                    b2.vy += p * ny;
                    Sound.hit(Math.abs(vn));
                }
            }
        }
    }
}

// --- Shot Prediction (Ghost Ball) ---
function getPrediction() {
    const dx = aimCurrent.x - aimStart.x;
    const dy = aimCurrent.y - aimStart.y;
    const angle = Math.atan2(-dy, -dx); 
    
    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);

    let closestDist = Infinity;
    let hitBall = null;
    let ghostX = cueBall.x;
    let ghostY = cueBall.y;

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

    ghostX = cueBall.x + dirX * closestDist;
    ghostY = cueBall.y + dirY * closestDist;

    return { ghostX, ghostY, hitBall };
}

// --- Bot AI Logic ---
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

    const myType = players[2].type;
    let targetBalls = balls.filter(b => isOnTable(b) && b.id !== 0 && b.id !== 8);

    if (myType === 'solids') targetBalls = targetBalls.filter(b => b.id <= 7);
    if (myType === 'stripes') targetBalls = targetBalls.filter(b => b.id >= 9);

    if (targetBalls.length === 0) {
        const eight = balls.find(b => isOnTable(b) && b.id === 8);
        if (eight) targetBalls = [eight];
    }

    // If Bot has ball in hand, find a smart placement behind the easiest pocketable ball
    if (cueBallInHand && !isBreakShot) {
        let bestSpot = null;
        let bestPlaceScore = -Infinity;
        for (const ball of targetBalls) {
            for (const pocket of pockets) {
                const aPocket = Math.atan2(pocket.y - ball.y, pocket.x - ball.x);
                const dPocket = Math.hypot(pocket.x - ball.x, pocket.y - ball.y);
                if (isPathBlocked(ball, pocket, new Set([cueBall, ball]))) continue;
                const placeDist = BALL_RADIUS * 7.5;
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
        }
    }

    let bestShot = null;
    let bestScore = -Infinity;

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

            // Skip physically impossible back-cuts (> ~75 deg)
            if (cutDot < 0.26) continue;

            const ignore = new Set([cueBall, ball]);
            if (isPathBlocked(cueBall, ghost, ignore)) continue;
            if (isPathBlocked(ball, pocket, ignore)) continue;

            const shotScore = cutDot * 140 - (distToGhost + distToPocket) * 0.08;
            if (shotScore > bestScore) {
                bestScore = shotScore;
                const distFactor = Math.min(0.88, Math.max(0.38, (distToGhost + distToPocket) / ((bounds.right - bounds.left) * 1.15)));
                bestShot = { angle: angleToGhost + (Math.random() - 0.5) * 0.025, powerRatio: distFactor };
            }
        }
    }

    if (!bestShot && targetBalls.length > 0) {
        const fallbackBall = targetBalls[0];
        const angle = Math.atan2(fallbackBall.y - cueBall.y, fallbackBall.x - cueBall.x);
        bestShot = { angle: angle + (Math.random() - 0.5) * 0.08, powerRatio: 0.45 };
    }

    if (bestShot) {
        const pullPx = bestShot.powerRatio * 120;
        isAiming = true;
        aimStart = { x: cueBall.x, y: cueBall.y };
        aimCurrent = {
            x: cueBall.x - Math.cos(bestShot.angle) * pullPx,
            y: cueBall.y - Math.sin(bestShot.angle) * pullPx
        };

        botTimers.push(setTimeout(() => {
            if (currentTurn !== 2 || gameOverOverlay.classList.contains('active')) {
                isAiming = false;
                return;
            }
            const vel = getShotVelocity(bestShot.powerRatio);
            cueBall.vx = Math.cos(bestShot.angle) * vel;
            cueBall.vy = Math.sin(bestShot.angle) * vel;
            Sound.hit(vel * 0.6);
            isAiming = false;
            cueBallInHand = false;
        }, 780));
    }
}

function isBetween(a, b, c) {
    const dot = (c.x - a.x) * (b.x - a.x) + (c.y - a.y) * (b.y - a.y);
    if (dot < 0) return false;
    const sqlen = (c.x - a.x)*(c.x - a.x) + (c.y - a.y)*(c.y - a.y);
    if (dot > sqlen) return false;
    return true;
}

// --- Drawing Logic ---
// --- Table rendering (cached for performance) ---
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
    tableCache.width = canvas.width;
    tableCache.height = canvas.height;
    const c = tableCache.getContext('2d');
    const left = bounds.left, top = bounds.top, right = bounds.right, bottom = bounds.bottom;
    const railW = BALL_RADIUS * 1.6;
    const rx = left - railW, ry = top - railW;
    const rw = (right - left) + railW * 2;
    const rh = (bottom - top) + railW * 2;
    const rad = railW * 0.8;

    // Wooden outer rail with drop shadow
    c.save();
    c.shadowColor = 'rgba(0, 0, 0, 0.6)';
    c.shadowBlur = 24;
    c.shadowOffsetY = 6;
    const wg = c.createLinearGradient(rx, ry, rx, ry + rh);
    wg.addColorStop(0, '#8a5a2e');
    wg.addColorStop(0.5, '#6b431d');
    wg.addColorStop(1, '#4a2d12');
    c.fillStyle = wg;
    roundRectPath(c, rx, ry, rw, rh, rad);
    c.fill();
    c.restore();

    // Wood grain highlights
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

    // Cushion ring around the playing field
    c.fillStyle = '#0a5c34';
    c.fillRect(left - BALL_RADIUS * 0.55, top - BALL_RADIUS * 0.55, (right - left) + BALL_RADIUS * 1.1, (bottom - top) + BALL_RADIUS * 1.1);

    // Felt playing surface with lighting falloff
    const fg = c.createRadialGradient(
        (left + right) / 2, (top + bottom) / 2, (right - left) * 0.1,
        (left + right) / 2, (top + bottom) / 2, (right - left) * 0.68
    );
    fg.addColorStop(0, '#0e8a4d');
    fg.addColorStop(1, '#065f33');
    c.fillStyle = fg;
    c.fillRect(left, top, right - left, bottom - top);

    // Subtle felt texture
    c.save();
    c.beginPath();
    c.rect(left, top, right - left, bottom - top);
    c.clip();
    for (let i = 0; i < 1500; i++) {
        c.fillStyle = Math.random() > 0.5 ? 'rgba(255, 255, 255, 0.03)' : 'rgba(0, 0, 0, 0.05)';
        c.fillRect(left + Math.random() * (right - left), top + Math.random() * (bottom - top), 1.5, 1.5);
    }
    c.restore();

    // Pockets with rim highlights
    pockets.forEach(p => {
        const pg = c.createRadialGradient(p.x, p.y - POCKET_RADIUS * 0.25, POCKET_RADIUS * 0.1, p.x, p.y, POCKET_RADIUS);
        pg.addColorStop(0, '#000000');
        pg.addColorStop(0.75, '#050505');
        pg.addColorStop(1, '#1a1a1a');
        c.fillStyle = pg;
        c.beginPath();
        c.arc(p.x, p.y, POCKET_RADIUS, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = 'rgba(255, 255, 255, 0.18)';
        c.lineWidth = 2;
        c.stroke();
    });

    // Head string and spots
    const headX = left + (right - left) * 0.25;
    const footX = left + (right - left) * 0.72;
    const midY = (top + bottom) / 2;
    c.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(headX, top);
    c.lineTo(headX, bottom);
    c.stroke();
    c.fillStyle = 'rgba(255, 255, 255, 0.25)';
    [[headX, midY], [footX, midY]].forEach(([sx, sy]) => {
        c.beginPath();
        c.arc(sx, sy, BALL_RADIUS * 0.12, 0, Math.PI * 2);
        c.fill();
    });

    // Diamond sights on the rails
    const drawDiamond = (x, y) => {
        const s = Math.max(3, railW * 0.16);
        c.save();
        c.translate(x, y);
        c.rotate(Math.PI / 4);
        c.fillRect(-s / 2, -s / 2, s, s);
        c.restore();
    };
    c.fillStyle = 'rgba(240, 230, 200, 0.85)';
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
    const key = canvas.width + 'x' + canvas.height + '|' + [bounds.left, bounds.top, bounds.right, bounds.bottom].join(',');
    if (key !== tableCacheKey) {
        buildTableCache();
        tableCacheKey = key;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#0b0d19';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(tableCache, 0, 0);
}

// --- Ball-in-hand helpers ---
function isPlacementValid(x, y) {
    if (x - BALL_RADIUS < bounds.left || x + BALL_RADIUS > bounds.right ||
        y - BALL_RADIUS < bounds.top || y + BALL_RADIUS > bounds.bottom) return false;
    return balls.every(b => b === cueBall || !b.active ||
        Math.hypot(b.x - x, b.y - y) >= BALL_RADIUS * 2.02);
}

function drawPlacementHint() {
    if (!cueBallInHand || !cueBall || !cueBall.active) return;
    const valid = isPlacementValid(cueBall.x, cueBall.y);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cueBall.x, cueBall.y, BALL_RADIUS * 1.7, 0, Math.PI * 2);
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = valid ? 'rgba(0, 242, 254, 0.55)' : 'rgba(255, 82, 82, 0.85)';
    ctx.stroke();
    ctx.restore();
}


function drawCueAndPrediction() {
    if (!isAiming || !cueBall.active) return;

    const dx = aimStart.x - aimCurrent.x;
    const dy = aimStart.y - aimCurrent.y;
    const rawPull = Math.hypot(dx, dy);
    if (rawPull < 2) return;

    const angle = Math.atan2(dy, dx);
    const power = Math.min(rawPull, 120);
    const powerRatio = power / 120;

    const prediction = getPrediction();
    const illegal = prediction.hitBall && isIllegalTarget(prediction.hitBall, currentTurn);
    const guideColor = illegal ? 'rgba(255, 82, 82, 0.85)' : 'rgba(0, 242, 254, 0.72)';

    // Aiming line from cue ball to ghost ball
    ctx.save();
    ctx.strokeStyle = illegal ? 'rgba(255, 82, 82, 0.55)' : 'rgba(255, 255, 255, 0.45)';
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cueBall.x, cueBall.y);
    ctx.lineTo(prediction.ghostX, prediction.ghostY);
    ctx.stroke();

    // Ghost ball outline
    ctx.setLineDash([]);
    ctx.strokeStyle = illegal ? 'rgba(255, 82, 82, 0.9)' : 'rgba(255, 255, 255, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(prediction.ghostX, prediction.ghostY, BALL_RADIUS, 0, Math.PI * 2);
    ctx.stroke();

    if (prediction.hitBall) {
        const tgtAngle = Math.atan2(prediction.hitBall.y - prediction.ghostY, prediction.hitBall.x - prediction.ghostX);
        // Object ball trajectory line
        ctx.strokeStyle = guideColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(prediction.hitBall.x, prediction.hitBall.y);
        ctx.lineTo(prediction.hitBall.x + Math.cos(tgtAngle) * 72, prediction.hitBall.y + Math.sin(tgtAngle) * 72);
        ctx.stroke();

        // Cue ball deflection (tangent) line
        const diff = Math.atan2(Math.sin(angle - tgtAngle), Math.cos(angle - tgtAngle));
        const deflectAngle = tgtAngle + (diff >= 0 ? Math.PI / 2 : -Math.PI / 2);
        const deflectLen = Math.min(54, Math.abs(Math.sin(diff)) * 68);
        if (deflectLen > 8) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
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
    const cueLength = Math.min(340, canvas.width * 0.35);

    ctx.save();
    ctx.translate(cueBall.x, cueBall.y);
    ctx.rotate(angle + Math.PI);

    const stickGrad = ctx.createLinearGradient(cueOffset, 0, cueOffset + cueLength, 0);
    stickGrad.addColorStop(0, '#e5e7eb');
    stickGrad.addColorStop(0.28, '#d97706');
    stickGrad.addColorStop(1, '#78350f');

    ctx.fillStyle = stickGrad;
    ctx.fillRect(cueOffset, -3, cueLength, 6);

    ctx.fillStyle = '#00f2fe';
    ctx.fillRect(cueOffset, -3, 6, 6);
    ctx.restore();

    // Power Meter HUD (only for human player shots)
    if (!(isPvE && currentTurn === 2)) {
        const barW = Math.min(180, (bounds.right - bounds.left) * 0.28);
        const barH = 10;
        const bx = (bounds.left + bounds.right) / 2 - barW / 2;
        const by = bounds.bottom + BALL_RADIUS * 1.9;
        const hue = (1 - powerRatio) * 125; // green -> amber -> red
        ctx.save();
        ctx.fillStyle = 'rgba(11, 13, 25, 0.85)';
        roundRectPath(ctx, bx - 6, by - 6, barW + 12, barH + 12, 6);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.fillRect(bx, by, barW, barH);
        ctx.fillStyle = `hsl(${hue}, 90%, 52%)`;
        ctx.fillRect(bx, by, barW * powerRatio, barH);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 11px Outfit, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(`POWER ${Math.round(powerRatio * 100)}%  (Esc / Right-Click to cancel)`, bx + barW / 2, by - 8);
        ctx.restore();
    }
}

function isTableStill() {
    return balls.every(b => !b.active || (b.scale >= 1 && b.vx === 0 && b.vy === 0));
}

// --- Controls ---
function getCanvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return { x: clientX - rect.left, y: clientY - rect.top };
}

canvas.addEventListener('contextmenu', e => {
    if (isAiming) {
        e.preventDefault();
        isAiming = false;
    }
});

window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && isAiming) {
        isAiming = false;
    }
});

canvas.addEventListener('pointerdown', e => {
    initAudio();
    if (e.button === 2) { isAiming = false; return; }
    if (!isTableStill() || !cueBall.active || gameOverOverlay.classList.contains('active')) return;
    if (isPvE && currentTurn === 2) return;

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
    } else if (isDraggingCueBall && cueBallInHand) {
        const headX = bounds.left + (bounds.right - bounds.left) * 0.25;
        const maxX = isBreakShot ? headX : bounds.right - BALL_RADIUS;

        cueBall.x = Math.max(bounds.left + BALL_RADIUS, Math.min(pos.x, maxX));
        cueBall.y = Math.max(bounds.top + BALL_RADIUS, Math.min(pos.y, bounds.bottom - BALL_RADIUS));
    }
});

canvas.addEventListener('pointerup', e => {
    isDraggingCueBall = false;
    if (isAiming) {
        const dx = aimStart.x - aimCurrent.x;
        const dy = aimStart.y - aimCurrent.y;
        const power = Math.min(Math.hypot(dx, dy), 120);
        const angle = Math.atan2(dy, dx);

        if (power > 10) {
            if (cueBallInHand && !isPlacementValid(cueBall.x, cueBall.y)) {
                setStatus('Place the cue ball on a free spot first!');
                isAiming = false;
                return;
            }
            cueBallInHand = false;
            const vel = getShotVelocity(power / 120);
            cueBall.vx = Math.cos(angle) * vel;
            cueBall.vy = Math.sin(angle) * vel;
            Sound.hit(vel * 0.6);
        }
        isAiming = false;
    }
});

// ---------------------------------------------------------------------------
// Device Orientation & Screen Size Detector
// ---------------------------------------------------------------------------
let orientationDismissed = false;

function checkOrientation() {
    const overlay = document.getElementById('orientation-warning');

    // Detect small device in portrait mode
    const isSmallDevice = window.innerWidth <= 768;
    const isPortrait = window.innerHeight > window.innerWidth;

    if (overlay) {
        if (isSmallDevice && isPortrait && !orientationDismissed) {
            overlay.classList.remove('hidden');
            overlay.setAttribute('aria-hidden', 'false');
        } else {
            overlay.classList.add('hidden');
            overlay.setAttribute('aria-hidden', 'true');
        }
    }

    // Recalculate canvas and layout dimensions without resetting the game
    setupTableDimensions();
}


// --- Main Loop (60fps fixed timestep + 4x physics sub-stepping) ---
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

    accumulator += dt;
    while (accumulator >= FIXED_STEP) {
        physicsTick();
        accumulator -= FIXED_STEP;
    }

    drawTable();
    balls.forEach(ball => ball.draw(ctx));
    drawPlacementHint();
    drawCueAndPrediction();

    requestAnimationFrame(update);
}


// Listen to window size and orientation shifts
window.addEventListener('resize', checkOrientation);
window.addEventListener('orientationchange', checkOrientation);

// Screen Orientation API fallback for modern browsers
if (screen.orientation) {
    screen.orientation.addEventListener('change', checkOrientation);
}

document.getElementById('dismiss-orientation-btn')?.addEventListener('click', () => {
    orientationDismissed = true;
    checkOrientation();
});

// Run detection on page initialization
checkOrientation();


initGame();
requestAnimationFrame(update);