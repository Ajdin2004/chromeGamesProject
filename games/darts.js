/* ============================================================
   NEON DARTS — 501, 301 & Around the Clock
   Aiming: two-stage sweeping crosshair (tap/click/space).
   Preserves darts_highscore (lowerIsBetter: fewest darts for 501).
   ============================================================ */
'use strict';

// ----- Theme & Shell -----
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

// ----- Canvas setup -----
const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const SIZE = 520;
const CX = SIZE / 2;
const CY = SIZE / 2;
const R = 196;

function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = SIZE * dpr;
    canvas.height = SIZE * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// ----- Board geometry -----
const SEG_ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
const RING = {
    bull: 0.075,
    outerBull: 0.1875,
    tripleIn: 0.582,
    tripleOut: 0.629,
    doubleIn: 0.953,
    doubleOut: 1.0
};

const COL_DARK = '#141824';
const COL_LIGHT = '#ebe5d4';
const COL_RED = '#dc2626';
const COL_GREEN = '#15803d';

const boardLayer = document.createElement('canvas');

function paintBoard() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    boardLayer.width = SIZE * dpr;
    boardLayer.height = SIZE * dpr;
    const b = boardLayer.getContext('2d');
    b.setTransform(dpr, 0, 0, dpr, 0, 0);

    const bandInner = theme.isLight ? '#23201c' : '#101524';
    const bandOuter = theme.isLight ? '#161411' : '#060811';
    const wireCol = 'rgba(203, 213, 225, 0.58)';
    const numCol = theme.isLight ? '#f5f1e6' : '#e2e8f0';

    b.beginPath();
    b.arc(CX, CY, R * 1.24, 0, Math.PI * 2);
    const bandGrad = b.createRadialGradient(CX, CY, R, CX, CY, R * 1.24);
    bandGrad.addColorStop(0, bandInner);
    bandGrad.addColorStop(1, bandOuter);
    b.fillStyle = bandGrad;
    b.fill();
    b.strokeStyle = theme.accent;
    b.lineWidth = 2.5;
    b.stroke();

    for (let i = 0; i < 20; i++) {
        const aMid = (-90 + i * 18) * Math.PI / 180;
        const a0 = aMid - Math.PI / 20;
        const a1 = aMid + Math.PI / 20;
        const even = i % 2 === 0;

        const wedge = (rIn, rOut, fill) => {
            b.beginPath();
            b.arc(CX, CY, rOut, a0, a1);
            b.arc(CX, CY, rIn, a1, a0, true);
            b.closePath();
            b.fillStyle = fill;
            b.fill();
            b.strokeStyle = wireCol;
            b.lineWidth = 1.2;
            b.stroke();
        };
        wedge(R * RING.doubleIn, R * RING.doubleOut, even ? COL_RED : COL_GREEN);
        wedge(R * RING.tripleIn, R * RING.tripleOut, even ? COL_RED : COL_GREEN);
        wedge(R * RING.outerBull, R * RING.tripleIn, even ? COL_DARK : COL_LIGHT);
        wedge(R * RING.tripleOut, R * RING.doubleIn, even ? COL_DARK : COL_LIGHT);
    }

    // Outer Bull (25)
    b.beginPath();
    b.arc(CX, CY, R * RING.outerBull, 0, Math.PI * 2);
    b.fillStyle = COL_GREEN;
    b.fill();
    b.strokeStyle = wireCol;
    b.lineWidth = 1.2;
    b.stroke();

    // Inner Bullseye (50)
    b.beginPath();
    b.arc(CX, CY, R * RING.bull, 0, Math.PI * 2);
    b.fillStyle = COL_RED;
    b.fill();
    b.strokeStyle = wireCol;
    b.lineWidth = 1.2;
    b.stroke();

    b.font = '800 17px "JetBrains Mono", monospace';
    b.textAlign = 'center';
    b.textBaseline = 'middle';
    for (let i = 0; i < 20; i++) {
        const aMid = (-90 + i * 18) * Math.PI / 180;
        const nx = CX + Math.cos(aMid) * R * 1.115;
        const ny = CY + Math.sin(aMid) * R * 1.115;
        b.fillStyle = numCol;
        b.fillText(SEG_ORDER[i], nx, ny);
    }
}
paintBoard();

// ----- Scoring -----
function scoreAt(px, py) {
    const dx = px - CX;
    const dy = py - CY;
    const dist = Math.hypot(dx, dy);
    const rNorm = dist / R;

    let segVal = 0;
    if (rNorm <= RING.doubleOut) {
        let deg = Math.atan2(dy, dx) * 180 / Math.PI + 90;
        if (deg < 0) deg += 360;
        segVal = SEG_ORDER[Math.floor(((deg + 9) % 360) / 18)];
    }

    if (rNorm > RING.doubleOut) return { points: 0, label: 'Miss', mult: 0, seg: 0 };
    if (rNorm <= RING.bull) return { points: 50, label: 'BULL', mult: 2, seg: 25 };
    if (rNorm <= RING.outerBull) return { points: 25, label: '25', mult: 1, seg: 25 };
    if (rNorm >= RING.tripleIn && rNorm <= RING.tripleOut)
        return { points: segVal * 3, label: `T${segVal}`, mult: 3, seg: segVal };
    if (rNorm >= RING.doubleIn)
        return { points: segVal * 2, label: `D${segVal}`, mult: 2, seg: segVal };
    return { points: segVal, label: `${segVal}`, mult: 1, seg: segVal };
}

// ----- Checkout Suggestion Solver (<= 170) -----
const ALL_THROWS = (() => {
    const arr = [];
    for (let v = 20; v >= 1; v--) {
        arr.push({ label: `T${v}`, pts: v * 3, isDouble: false });
        arr.push({ label: `D${v}`, pts: v * 2, isDouble: true });
        arr.push({ label: `${v}`, pts: v, isDouble: false });
    }
    arr.push({ label: 'Bull', pts: 50, isDouble: true });
    arr.push({ label: '25', pts: 25, isDouble: false });
    return arr;
})();

const FINISH_DOUBLES = ALL_THROWS.filter(t => t.isDouble);

function getCheckoutHint(rem, dartsLeft) {
    if (rem < 2 || rem > 170) return '';
    // 1-dart finish
    const oneD = FINISH_DOUBLES.find(d => d.pts === rem);
    if (oneD) return oneD.label;
    // Direct single finish (this game allows 0 via any segment, still prefer pro doubles first)
    if (dartsLeft >= 2) {
        for (const a of ALL_THROWS) {
            if (a.pts >= rem) continue;
            const d = FINISH_DOUBLES.find(x => x.pts === rem - a.pts);
            if (d) return `${a.label} · ${d.label}`;
        }
    }
    if (dartsLeft >= 3) {
        for (const a of ALL_THROWS) {
            if (a.pts >= rem) continue;
            for (const b of ALL_THROWS) {
                if (a.pts + b.pts >= rem) continue;
                const d = FINISH_DOUBLES.find(x => x.pts === rem - a.pts - b.pts);
                if (d) return `${a.label} · ${b.label} · ${d.label}`;
            }
        }
    }
    // Fallback for odd/bogey numbers (169, 168, 166, 165, 163, 162, 159 or <40 odd)
    if (rem <= 20) return `${rem}`;
    if (rem <= 60 && rem % 3 === 0) return `T${rem / 3}`;
    return 'T20 · Setup';
}

// ----- DOM refs -----
const remainingLabelEl = document.getElementById('remainingLabel');
const remainingEl = document.getElementById('remaining');
const lastThrowEl = document.getElementById('last-throw');
const dartsUsedEl = document.getElementById('darts-used');
const bestEl = document.getElementById('best');
const pipsEl = document.getElementById('pips');
const visitLogEl = document.getElementById('visit-log');
const checkoutPill = document.getElementById('checkoutPill');
const checkoutGuide = document.getElementById('checkoutGuide');
const startOverlay = document.getElementById('start-overlay');
const winOverlay = document.getElementById('win-overlay');
const statsOverlay = document.getElementById('statsOverlay');
const helpOverlay = document.getElementById('helpOverlay');

// ----- Storage helpers -----
function safeGetStorage(key, fallback = null) {
    try { return localStorage.getItem(key); } catch (e) { return fallback; }
}
function safeSetStorage(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* ignore */ }
}

// ----- Game & Session State -----
let gameVariant = '501'; // '501' | '301' | 'clock'
let mode = 'start';      // start | aim-h | aim-v | fly | over
let remaining = 501;
let visitStartScore = 501;
let clockTarget = 1;     // 1..20, then 25 (Bull)
let dartsInVisit = 0;
let dartsUsed = 0;
let visitThrows = [];
let stuckDarts = [];
let flyDart = null;
let aimPos = -1;
let aimDir = 1;
let lockedX = CX;
let lockedY = CY;
let lastTs = 0;
let shakeMag = 0;
let confetti = [];
let floatPopups = [];
let turnTimer = null;

function clearTurnTimer() {
    if (turnTimer !== null) {
        clearTimeout(turnTimer);
        turnTimer = null;
    }
}

// ----- Multiplayer State (declared before boot calls) -----
const mpDarts = {
    mode: '1v1',
    players: [],    // [{ id, name, index, rem, clock }]
    turnIdx: 0,
    sharedDartsBudget: 24,
    visitStart: 501,
    remoteQueue: []
};

const session = {
    totalDarts: 0,
    totalPoints: 0,
    count180: 0,
    count100: 0,
    highVisit: 0,
    legsWon: 0
};

function startTargetValue() {
    if (gameVariant === '301') return 301;
    if (gameVariant === 'clock') return 1;
    return 501;
}

function sweepSpeed() {
    const visitsDone = Math.floor(dartsUsed / 3);
    return Math.min(1.0 + visitsDone * 0.16, 2.35);
}

function scatterRadius() {
    return 4 + sweepSpeed() * 13.5;
}

function spawnConfetti(x, y, count, col) {
    if (!motionOn()) return;
    const palette = [theme.accent, '#facc15', '#22c55e', '#38bdf8', '#f8fafc'];
    for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.5 + Math.random() * 4.5;
        confetti.push({
            x, y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 1.2,
            size: 2.5 + Math.random() * 3.5,
            life: 1,
            decay: 0.02 + Math.random() * 0.02,
            color: col || palette[i % palette.length]
        });
    }
}

function addPopup(x, y, text, color) {
    floatPopups.push({ x, y, text, color: color || theme.accent, life: 48 });
}

function updateCheckoutUI() {
    let targetRem = remaining;
    if (window.CGMP && CGMP.isActive() && mpDarts.mode === '1v1') {
        const me = mpDarts.players.find(p => p.id === CGMP.getLocalId());
        if (me) targetRem = me.rem;
    }
    if (gameVariant === 'clock' || targetRem > 170 || targetRem <= 0) {
        checkoutPill.style.display = 'none';
        return;
    }
    const dartsLeft = Math.max(1, 3 - dartsInVisit);
    const hint = getCheckoutHint(targetRem, dartsLeft);
    if (hint) {
        checkoutPill.style.display = 'inline-flex';
        checkoutGuide.textContent = `${targetRem} = ${hint}`;
    } else {
        checkoutPill.style.display = 'none';
    }
}

function updateBestChip() {
    if (gameVariant === '501') {
        const best = Math.max(0, parseInt(safeGetStorage('darts_highscore', '0') || '0', 10) || 0);
        bestEl.textContent = best > 0 ? `${best}` : '—';
    } else if (gameVariant === '301') {
        const best = Math.max(0, parseInt(safeGetStorage('darts_301_best', '0') || '0', 10) || 0);
        bestEl.textContent = best > 0 ? `${best}` : '—';
    } else {
        const best = Math.max(0, parseInt(safeGetStorage('darts_clock_best', '0') || '0', 10) || 0);
        bestEl.textContent = best > 0 ? `${best}` : '—';
    }
}

function updateStatsModal() {
    const avg = session.totalDarts > 0 ? ((session.totalPoints / session.totalDarts) * 3).toFixed(1) : '0.0';
    const best501 = Math.max(0, parseInt(safeGetStorage('darts_highscore', '0') || '0', 10) || 0);
    document.getElementById('statAvg').textContent = avg;
    document.getElementById('statBest501').textContent = best501 > 0 ? `${best501} darts` : '—';
    document.getElementById('stat180').textContent = String(session.count180);
    document.getElementById('stat100').textContent = String(session.count100);
    document.getElementById('statHighVisit').textContent = String(session.highVisit);
    document.getElementById('statLegs').textContent = String(session.legsWon);
}

function resetGame(showStart = true) {
    clearTurnTimer();
    mode = 'start';
    remaining = gameVariant === 'clock' ? 21 : startTargetValue();
    visitStartScore = remaining;
    clockTarget = 1;
    dartsInVisit = 0;
    dartsUsed = 0;
    visitThrows = [];
    stuckDarts = [];
    flyDart = null;
    aimPos = -1;
    aimDir = 1;

    remainingLabelEl.textContent = gameVariant === 'clock' ? 'Hit' : gameVariant;
    remainingEl.textContent = gameVariant === 'clock' ? '1' : String(remaining);
    lastThrowEl.textContent = '—';
    dartsUsedEl.textContent = '0';
    renderPips();
    renderVisitLog();
    updateCheckoutUI();
    updateBestChip();
    winOverlay.classList.remove('open');
    startOverlay.classList.toggle('open', showStart);
}

function beginAiming() {
    startOverlay.classList.remove('open');
    winOverlay.classList.remove('open');
    resetGame(false);
    mode = 'aim-h';
    aimPos = Math.random() < 0.5 ? -1 : 1;
    aimDir = aimPos < 0 ? 1 : -1;
}

function anyModalOpen() {
    return startOverlay.classList.contains('open') ||
        winOverlay.classList.contains('open') ||
        statsOverlay.classList.contains('open') ||
        helpOverlay.classList.contains('open');
}

function primaryAction() {
    if (anyModalOpen()) return;
    if (window.CGMP && CGMP.isActive() && !mpDartsCanThrow()) return;
    if (mode === 'start' || mode === 'over') {
        if (window.CGMP && CGMP.isActive()) return;
        beginAiming();
        return;
    }
    if (mode === 'aim-h') {
        lockedX = CX + aimPos * R * 1.02;
        aimPos = 0;
        aimDir = 1;
        mode = 'aim-v';
        playSfx('click');
        return;
    }
    if (mode === 'aim-v') {
        lockedY = CY + aimPos * R * 1.02;
        playSfx('click');
        throwDart();
    }
}

// ----- Throw & visit resolution -----
function throwDart() {
    const scatter = scatterRadius();
    const jitterX = (Math.random() * 2 - 1) * scatter;
    const jitterY = (Math.random() * 2 - 1) * scatter;
    const target = { x: lockedX + jitterX, y: lockedY + jitterY };
    if (window.CGMP && CGMP.isActive()) {
        CGMP.send('dart', { x: target.x, y: target.y });
    }
    flyDart = { from: { x: CX, y: SIZE }, to: target, t: 0 };
    mode = 'fly';
}

function landDart() {
    if (window.CGMP && CGMP.isActive()) {
        mpHandleDartLand();
        return;
    }
    const tx = flyDart.to.x;
    const ty = flyDart.to.y;
    const hit = scoreAt(tx, ty);
    stuckDarts.push({ x: tx, y: ty });
    flyDart = null;
    dartsUsed++;
    dartsInVisit++;
    visitThrows.push(hit);
    lastThrowEl.textContent = hit.label;
    dartsUsedEl.textContent = String(dartsUsed);
    renderPips();

    if (motionOn()) shakeMag = hit.points > 0 ? 3.5 : 1.5;

    if (hit.points === 0) {
        playSfx('fail');
        addPopup(tx, ty - 10, 'MISS', '#ef4444');
    } else if (hit.label === 'BULL' || hit.mult === 3) {
        playSfx('combo', { step: hit.label === 'BULL' ? 5 : 2 });
        spawnConfetti(tx, ty, hit.label === 'BULL' ? 22 : 12);
        addPopup(tx, ty - 12, hit.label, theme.accent);
    } else {
        playSfx('hit');
        addPopup(tx, ty - 10, hit.label, theme.ink);
    }

    if (gameVariant === 'clock') {
        session.totalDarts++;
        session.totalPoints += hit.points;

        const targetHit = clockTarget <= 20
            ? (hit.seg === clockTarget)
            : (hit.seg === 25);

        if (targetHit) {
            playSfx('score');
            spawnConfetti(tx, ty, 14);
            if (clockTarget === 25) {
                remaining = 0;
                remainingEl.textContent = 'DONE';
                winGame();
                return;
            }
            clockTarget = clockTarget < 20 ? clockTarget + 1 : 25;
            remaining = 21 - (clockTarget === 25 ? 20 : clockTarget - 1);
            remainingEl.textContent = clockTarget === 25 ? 'Bull' : String(clockTarget);
            if (window.CG) window.CG.toast(`Hit! Next: ${clockTarget === 25 ? 'Bull' : clockTarget}`);
        }

        if (dartsInVisit >= 3) {
            renderVisitLog();
            endVisit();
        } else {
            renderVisitLog();
            clearTurnTimer();
            turnTimer = setTimeout(() => {
                turnTimer = null;
                if (mode === 'fly') { aimPos = Math.random() < 0.5 ? -1 : 1; mode = 'aim-h'; }
            }, 520);
        }
        return;
    }

    // 501 / 301 rules
    session.totalDarts++;
    const nextRemaining = remaining - hit.points;

    if (nextRemaining < 0 || nextRemaining === 1) {
        const scoredBeforeBust = Math.max(0, visitStartScore - remaining);
        session.totalPoints = Math.max(0, session.totalPoints - scoredBeforeBust);
        remaining = visitStartScore;
        remainingEl.textContent = String(remaining);
        playSfx('fail');
        renderVisitLog('BUST!');
        if (window.CG) window.CG.toast('Bust! Score reverted', 'fa-xmark');
        updateCheckoutUI();
        endVisit();
        return;
    }

    session.totalPoints += hit.points;

    if (nextRemaining === 0) {
        remaining = 0;
        remainingEl.textContent = '0';
        updateCheckoutUI();
        recordVisitStats();
        winGame();
        return;
    }

    remaining = nextRemaining;
    remainingEl.textContent = String(remaining);
    updateCheckoutUI();

    if (dartsInVisit >= 3) {
        recordVisitStats();
        renderVisitLog();
        endVisit();
    } else {
        renderVisitLog();
        clearTurnTimer();
        turnTimer = setTimeout(() => {
            turnTimer = null;
            if (mode === 'fly') { aimPos = Math.random() < 0.5 ? -1 : 1; mode = 'aim-h'; }
        }, 520);
    }
}

function recordVisitStats() {
    if (gameVariant === 'clock') return;
    const visitTotal = visitThrows.reduce((sum, t) => sum + t.points, 0);
    if (visitTotal > session.highVisit) session.highVisit = visitTotal;
    if (visitTotal === 180) {
        session.count180++;
        playSfx('combo');
        spawnConfetti(CX, CY, 36, '#facc15');
        if (window.CG) window.CG.toast('180! MAXIMUM!', 'fa-fire');
    } else if (visitTotal >= 100) {
        session.count100++;
    }
}

function endVisit() {
    visitStartScore = remaining;
    stuckDarts = [];
    dartsInVisit = 0;
    visitThrows = [];
    clearTurnTimer();
    turnTimer = setTimeout(() => {
        turnTimer = null;
        if (mode !== 'fly') return;
        renderPips();
        updateCheckoutUI();
        aimPos = Math.random() < 0.5 ? -1 : 1;
        aimDir = 1;
        mode = 'aim-h';
    }, 850);
}

function winGame() {
    mode = 'over';
    session.legsWon++;
    playSfx('win');
    spawnConfetti(CX, CY, 48);

    document.getElementById('win-darts').textContent = String(dartsUsed);
    const modeLabel = gameVariant === 'clock' ? 'Around the Clock' : `${gameVariant} Checkout`;
    document.getElementById('win-subtitle').textContent = `Darts To Finish (${modeLabel})`;

    let detail = gameVariant === 'clock'
        ? `Cleared 1–20 + Bull in ${dartsUsed} darts`
        : `Checkout: ${stuckDarts.slice(-3).map(d => scoreAt(d.x, d.y).label).join(' → ')}`;

    if (gameVariant === '501') {
        const best = Math.max(0, parseInt(safeGetStorage('darts_highscore', '0') || '0', 10) || 0);
        if (dartsUsed > 0 && (best === 0 || dartsUsed < best)) {
            safeSetStorage('darts_highscore', String(dartsUsed));
            detail += ' — New 501 Best!';
        }
    } else if (gameVariant === '301') {
        const best = Math.max(0, parseInt(safeGetStorage('darts_301_best', '0') || '0', 10) || 0);
        if (dartsUsed > 0 && (best === 0 || dartsUsed < best)) {
            safeSetStorage('darts_301_best', String(dartsUsed));
            detail += ' — New 301 Best!';
        }
    } else {
        const best = Math.max(0, parseInt(safeGetStorage('darts_clock_best', '0') || '0', 10) || 0);
        if (dartsUsed > 0 && (best === 0 || dartsUsed < best)) {
            safeSetStorage('darts_clock_best', String(dartsUsed));
            detail += ' — New Clock Best!';
        }
    }

    document.getElementById('win-detail').textContent = detail;
    updateBestChip();
    updateStatsModal();
    winOverlay.classList.add('open');
}

// ----- HUD helpers -----
function renderPips() {
    pipsEl.innerHTML = '';
    for (let i = 0; i < 3; i++) {
        const pip = document.createElement('div');
        pip.className = 'pip' + (i < dartsInVisit ? ' thrown' : '');
        pipsEl.appendChild(pip);
    }
}

function renderVisitLog(prefix) {
    const parts = prefix ? [prefix] : [];
    if (visitThrows.length) parts.push(visitThrows.map(t => t.label).join(' + '));
    if (!parts.length && !prefix) parts.push('Visit 1');
    visitLogEl.textContent = parts.join(' · ');
}

// ----- Rendering -----
const AIM_RANGE = R * 1.02;

function updateSweep(dt) {
    const dt60 = dt * 60;
    if (mode === 'aim-h' || mode === 'aim-v') {
        aimPos += aimDir * sweepSpeed() * dt;
        if (aimPos > 1) { aimPos = 1; aimDir = -1; }
        if (aimPos < -1) { aimPos = -1; aimDir = 1; }
    }
    if (shakeMag > 0.15) shakeMag *= Math.pow(0.82, dt60);
    else shakeMag = 0;

    for (let i = confetti.length - 1; i >= 0; i--) {
        const p = confetti[i];
        p.x += p.vx * dt60;
        p.y += p.vy * dt60;
        p.vy += 0.12 * dt60;
        p.life -= p.decay * dt60;
        if (p.life <= 0) confetti.splice(i, 1);
    }
    for (let i = floatPopups.length - 1; i >= 0; i--) {
        const f = floatPopups[i];
        f.y -= 0.75 * dt60;
        f.life -= dt60;
        if (f.life <= 0) floatPopups.splice(i, 1);
    }
}

function drawClockTargetHighlight() {
    if (gameVariant !== 'clock' || mode === 'start' || mode === 'over') return;
    ctx.save();
    ctx.strokeStyle = theme.accent;
    ctx.fillStyle = theme.accentSoft || 'rgba(228,87,46,0.22)';
    ctx.lineWidth = 3;
    if (clockTarget === 25) {
        ctx.beginPath();
        ctx.arc(CX, CY, R * RING.outerBull, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    } else {
        const idx = SEG_ORDER.indexOf(clockTarget);
        if (idx !== -1) {
            const aMid = (-90 + idx * 18) * Math.PI / 180;
            const a0 = aMid - Math.PI / 20;
            const a1 = aMid + Math.PI / 20;
            ctx.beginPath();
            ctx.arc(CX, CY, R * RING.doubleOut, a0, a1);
            ctx.arc(CX, CY, R * RING.outerBull, a1, a0, true);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        }
    }
    ctx.restore();
}

function drawCrosshair() {
    if (mode !== 'aim-h' && mode !== 'aim-v') return;
    const curX = mode === 'aim-h' ? CX + aimPos * AIM_RANGE : lockedX;
    const curY = mode === 'aim-h' ? CY : CY + aimPos * AIM_RANGE;
    const scatter = scatterRadius();

    ctx.save();
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([7, 9]);
    ctx.beginPath();
    if (mode === 'aim-h') {
        ctx.moveTo(curX, CY - AIM_RANGE);
        ctx.lineTo(curX, CY + AIM_RANGE);
    } else {
        ctx.moveTo(CX - AIM_RANGE, curY);
        ctx.lineTo(CX + AIM_RANGE, curY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.moveTo(lockedX, CY - AIM_RANGE);
        ctx.lineTo(lockedX, CY + AIM_RANGE);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.globalAlpha = 1;
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(curX, curY, 12, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = 0.34;
    ctx.setLineDash([3, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(curX, curY, scatter, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
}

function drawStuckDart(x, y, i) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.35 + i * 0.12);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(0, -2); ctx.lineTo(11, -8); ctx.lineTo(13, 0); ctx.lineTo(11, 8); ctx.lineTo(0, 2);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(0, 0); ctx.stroke();
    ctx.fillStyle = theme.accent;
    ctx.beginPath(); ctx.arc(0, 0, 2.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(10,12,24,0.7)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
}

function drawFlyingDart(dt) {
    if (!flyDart) return;
    flyDart.t = Math.min(flyDart.t + (dt > 0 ? dt / 0.24 : 16 / 240), 1);
    const e = 1 - (1 - flyDart.t) * (1 - flyDart.t);
    const x = flyDart.from.x + (flyDart.to.x - flyDart.from.x) * e;
    const y = flyDart.from.y + (flyDart.to.y - flyDart.from.y) * e;
    const scale = 1.6 - 0.6 * e;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.rotate(Math.atan2(flyDart.to.y - flyDart.from.y, flyDart.to.x - flyDart.from.x) + Math.PI / 2);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(0, -3); ctx.lineTo(10, -9); ctx.lineTo(12, 0); ctx.lineTo(10, 9); ctx.lineTo(0, 3);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(0, 0); ctx.stroke();
    ctx.fillStyle = theme.accent;
    ctx.beginPath(); ctx.arc(0, 0, 2.8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    if (flyDart.t >= 1) landDart();
}

function frame(ts) {
    const dt = lastTs ? Math.min((ts - lastTs) / 1000, 0.05) : 0;
    lastTs = ts;
    updateSweep(dt);

    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.save();
    if (shakeMag > 0 && motionOn()) {
        ctx.translate((Math.random() - 0.5) * shakeMag, (Math.random() - 0.5) * shakeMag);
    }

    ctx.drawImage(boardLayer, 0, 0, SIZE, SIZE);
    drawClockTargetHighlight();
    stuckDarts.forEach((d, i) => drawStuckDart(d.x, d.y, i));
    drawCrosshair();
    drawFlyingDart(dt);

    confetti.forEach(p => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.size, p.size);
        ctx.restore();
    });

    floatPopups.forEach(f => {
        ctx.save();
        ctx.globalAlpha = Math.min(1, f.life / 16);
        ctx.fillStyle = f.color;
        ctx.font = '800 15px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
    });

    ctx.restore();
    requestAnimationFrame(frame);
}

// ----- Input -----
canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    primaryAction();
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        statsOverlay.classList.remove('open');
        helpOverlay.classList.remove('open');
        return;
    }
    if (e.code === 'Space' || e.code === 'Enter') {
        if (anyModalOpen()) return;
        e.preventDefault();
        primaryAction();
    }
});

// Mode selector
document.querySelectorAll('#modeSelector .mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('#modeSelector .mode-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        gameVariant = btn.dataset.mode;
        playSfx('click');
        resetGame(true);
    });
});

document.getElementById('btn-start').addEventListener('click', () => {
    playSfx('click');
    beginAiming();
});

document.getElementById('btn-again').addEventListener('click', () => {
    playSfx('click');
    beginAiming();
});

document.getElementById('btn-mode-menu').addEventListener('click', () => {
    playSfx('click');
    resetGame(true);
});

document.getElementById('closeStatsBtn').addEventListener('click', () => statsOverlay.classList.remove('open'));
document.getElementById('statsDoneBtn').addEventListener('click', () => statsOverlay.classList.remove('open'));
document.getElementById('closeHelpBtn').addEventListener('click', () => helpOverlay.classList.remove('open'));
document.getElementById('helpDoneBtn').addEventListener('click', () => helpOverlay.classList.remove('open'));

// ----- Mount Topbar Actions & Theme Sync -----
if (window.CG) {
    CG.mountActions({
        hubHref: '../index.html',
        extraButtons: [
            {
                id: 'btn-new',
                title: 'New Game / Mode',
                iconHtml: '<i class="fa-solid fa-rotate-right"></i>',
                onClick: () => {
                    playSfx('click');
                    if (window.CGMP && CGMP.isActive()) {
                        CGMP.openModal();
                        return;
                    }
                    resetGame(true);
                }
            },
            {
                id: 'statsBtn',
                title: 'Session Stats',
                iconHtml: '<i class="fa-solid fa-chart-simple"></i>',
                onClick: () => {
                    updateStatsModal();
                    statsOverlay.classList.toggle('open');
                    helpOverlay.classList.remove('open');
                    playSfx('open');
                }
            },
            {
                id: 'helpBtn',
                title: 'Rules & Controls',
                iconHtml: '<i class="fa-solid fa-circle-question"></i>',
                onClick: () => {
                    helpOverlay.classList.toggle('open');
                    statsOverlay.classList.remove('open');
                    playSfx('open');
                }
            }
        ]
    });
    CG.onThemeChange((nextTheme) => {
        theme = nextTheme;
        paintBoard();
    });
}

// ----- Init -----
resetGame(true);
requestAnimationFrame(frame);

// ----- Multiplayer Adapter (2-4P Alternating 3-Dart Visits + Co-op Checkout) -----
function mpDartsActivePlayer() {
    if (!mpDarts.players.length) return null;
    return mpDarts.players[mpDarts.turnIdx % mpDarts.players.length];
}

function mpDartsCanThrow() {
    if (!window.CGMP || !CGMP.isActive()) return true;
    const active = mpDartsActivePlayer();
    return Boolean(active && active.id === CGMP.getLocalId() && (mode === 'aim-h' || mode === 'aim-v'));
}

function mpDartsFormatVal(pl) {
    if (gameVariant === 'clock') return pl.clock === 25 ? 'Bull' : String(pl.clock);
    return String(pl.rem);
}

function mpDartsRefreshHud() {
    if (!window.CGMP || !CGMP.isActive()) return;
    const myId = CGMP.getLocalId();
    const active = mpDartsActivePlayer();
    const myTurn = Boolean(active && active.id === myId);
    const activeName = active ? active.name : 'Peer';

    if (mpDarts.players.length > 2) {
        if (mpDarts.mode === '1v1') {
            const me = mpDarts.players.find(p => p.id === myId);
            if (me) remainingEl.textContent = mpDartsFormatVal(me);
            const rows = mpDarts.players.map((p, idx) => ({
                id: p.id,
                name: p.name,
                value: mpDartsFormatVal(p),
                active: idx === mpDarts.turnIdx
            }));
            CGMP.setStandings(rows, myTurn ? `Your visit (${3 - dartsInVisit} left)` : `${activeName} throwing…`);
        } else {
            const left = Math.max(0, mpDarts.sharedDartsBudget - dartsUsed);
            remainingEl.textContent = gameVariant === 'clock' ? (clockTarget === 25 ? 'Bull' : String(clockTarget)) : String(remaining);
            const rows = mpDarts.players.map((p, idx) => ({
                id: p.id,
                name: p.name,
                value: idx === mpDarts.turnIdx ? '🎯' : '·',
                active: idx === mpDarts.turnIdx
            }));
            CGMP.setStandings(rows, `Team ${remainingEl.textContent} · ${left} darts left`);
        }
        return;
    }

    const players = CGMP.getPlayers();
    const me = mpDarts.players.find(p => p.id === myId) || mpDarts.players[0];
    const rival = mpDarts.players.find(p => p.id !== myId) || mpDarts.players[1];
    if (mpDarts.mode === '1v1') {
        const myVal = me ? mpDartsFormatVal(me) : String(remaining);
        const peerVal = rival ? mpDartsFormatVal(rival) : '—';
        remainingEl.textContent = myVal;
        CGMP.setHud({
            localLabel: players.local.name,
            localValue: myVal,
            peerLabel: players.peer ? players.peer.name : 'Peer',
            peerValue: peerVal,
            status: myTurn ? `Your visit (${3 - dartsInVisit} left)` : `${activeName} throwing…`,
            turn: myTurn ? 'local' : 'peer'
        });
    } else {
        const left = Math.max(0, mpDarts.sharedDartsBudget - dartsUsed);
        remainingEl.textContent = gameVariant === 'clock' ? (clockTarget === 25 ? 'Bull' : String(clockTarget)) : String(remaining);
        CGMP.setHud({
            localLabel: gameVariant === 'clock' ? 'Target' : 'Team Left',
            localValue: remainingEl.textContent,
            peerLabel: 'Darts Left',
            peerValue: left,
            status: myTurn ? `Your visit (${3 - dartsInVisit} left)` : `${activeName} throwing…`,
            turn: myTurn ? 'local' : 'peer'
        });
    }
}

function mpDartsFlushQueue() {
    if (mpDarts.remoteQueue.length > 0 && !flyDart && mode !== 'over') {
        clearTurnTimer();
        const next = mpDarts.remoteQueue.shift();
        flyDart = { from: { x: CX, y: SIZE }, to: { x: next.x, y: next.y }, t: 0 };
        mode = 'fly';
        return true;
    }
    return false;
}

function mpDartsNextVisit() {
    stuckDarts = [];
    dartsInVisit = 0;
    visitThrows = [];
    if (mpDarts.players.length > 0) {
        mpDarts.turnIdx = (mpDarts.turnIdx + 1) % mpDarts.players.length;
    }
    const active = mpDartsActivePlayer();
    if (mpDarts.mode === '1v1' && active) {
        mpDarts.visitStart = active.rem;
        remaining = active.rem;
        clockTarget = active.clock;
    } else {
        mpDarts.visitStart = remaining;
    }
    if (mpDartsFlushQueue()) {
        renderPips();
        renderVisitLog();
        updateCheckoutUI();
        mpDartsRefreshHud();
        return;
    }
    clearTurnTimer();
    turnTimer = setTimeout(() => {
        turnTimer = null;
        if (!CGMP.isActive() || mode === 'over') return;
        renderPips();
        renderVisitLog();
        updateCheckoutUI();
        if (mpDartsFlushQueue()) return;
        const cur = mpDartsActivePlayer();
        if (cur && cur.id === CGMP.getLocalId()) {
            aimPos = -1;
            aimDir = 1;
            mode = 'aim-h';
        } else {
            mode = 'wait';
        }
        mpDartsRefreshHud();
    }, 850);
}

function mpHandleDartLand() {
    const tx = flyDart.to.x;
    const ty = flyDart.to.y;
    const hit = scoreAt(tx, ty);
    stuckDarts.push({ x: tx, y: ty });
    flyDart = null;
    dartsUsed++;
    dartsInVisit++;
    visitThrows.push(hit);
    lastThrowEl.textContent = hit.label;
    dartsUsedEl.textContent = String(dartsUsed);
    renderPips();

    if (motionOn()) shakeMag = hit.points > 0 ? 3.5 : 1.5;
    if (hit.points === 0) { playSfx('fail'); addPopup(tx, ty - 10, 'MISS', '#ef4444'); }
    else if (hit.label === 'BULL' || hit.mult === 3) { playSfx('combo', { step: 3 }); spawnConfetti(tx, ty, 14); addPopup(tx, ty - 12, hit.label, theme.accent); }
    else { playSfx('hit'); addPopup(tx, ty - 10, hit.label, theme.ink); }

    const active = mpDartsActivePlayer();
    const myId = CGMP.getLocalId();
    const shooterIsLocal = Boolean(active && active.id === myId);

    if (mpDarts.mode === '1v1' && active) {
        if (gameVariant === 'clock') {
            let curT = active.clock;
            const targetHit = curT <= 20 ? (hit.seg === curT) : (hit.seg === 25);
            if (targetHit) {
                playSfx('score');
                if (curT === 25) {
                    mode = 'over';
                    spawnConfetti(CX, CY, 44);
                    CGMP.showResult({
                        outcome: shooterIsLocal ? 'win' : 'loss',
                        title: shooterIsLocal ? 'Game Shot! You Win!' : `${active.name} Wins!`,
                        subtitle: `Around the Clock (${mpDarts.players.length}P)`,
                        stats: [{ label: 'Total Darts', value: dartsUsed }, ...mpDarts.players.map(p => ({ label: p.name, value: mpDartsFormatVal(p) }))]
                    });
                    return;
                }
                active.clock = curT < 20 ? curT + 1 : 25;
                clockTarget = active.clock;
            }
        } else {
            const nextRem = active.rem - hit.points;
            if (nextRem < 0 || nextRem === 1) {
                active.rem = mpDarts.visitStart;
                remaining = active.rem;
                playSfx('fail');
                renderVisitLog('BUST!');
                mpDartsRefreshHud();
                mpDartsNextVisit();
                return;
            }
            active.rem = nextRem;
            remaining = nextRem;
            if (nextRem === 0) {
                mode = 'over';
                spawnConfetti(CX, CY, 44);
                CGMP.showResult({
                    outcome: shooterIsLocal ? 'win' : 'loss',
                    title: shooterIsLocal ? 'Game Shot! You Win!' : `${active.name} Wins!`,
                    subtitle: `${gameVariant} Match (${mpDarts.players.length}P)`,
                    stats: mpDarts.players.map(p => ({ label: p.name, value: p.rem }))
                });
                return;
            }
        }
    } else {
        // Co-op shared score & dart budget
        if (gameVariant === 'clock') {
            const targetHit = clockTarget <= 20 ? (hit.seg === clockTarget) : (hit.seg === 25);
            if (targetHit) {
                playSfx('score');
                if (clockTarget === 25) {
                    mode = 'over';
                    spawnConfetti(CX, CY, 44);
                    CGMP.showResult({
                        outcome: 'coop-win',
                        title: 'Team Cleared the Clock!',
                        subtitle: `Finished in ${dartsUsed}/${mpDarts.sharedDartsBudget} darts`,
                        stats: [{ label: 'Darts Used', value: dartsUsed }]
                    });
                    return;
                }
                clockTarget = clockTarget < 20 ? clockTarget + 1 : 25;
            }
        } else {
            const nextRem = remaining - hit.points;
            if (nextRem < 0 || nextRem === 1) {
                remaining = mpDarts.visitStart;
                playSfx('fail');
                renderVisitLog('BUST!');
                if (dartsUsed >= mpDarts.sharedDartsBudget) {
                    mode = 'over';
                    CGMP.showResult({ outcome: 'coop-loss', title: 'Out of Darts!', subtitle: `${remaining} points left`, stats: [{ label: 'Remaining', value: remaining }] });
                    return;
                }
                mpDartsRefreshHud();
                mpDartsNextVisit();
                return;
            }
            remaining = nextRem;
            if (remaining === 0) {
                mode = 'over';
                spawnConfetti(CX, CY, 44);
                CGMP.showResult({
                    outcome: 'coop-win',
                    title: 'Team Checkout!',
                    subtitle: `${gameVariant} cleared in ${dartsUsed}/${mpDarts.sharedDartsBudget} darts`,
                    stats: [{ label: 'Darts Used', value: dartsUsed }]
                });
                return;
            }
        }
        if (dartsUsed >= mpDarts.sharedDartsBudget) {
            mode = 'over';
            CGMP.showResult({
                outcome: 'coop-loss',
                title: 'Out of Darts!',
                subtitle: gameVariant === 'clock' ? `Reached ${clockTarget === 25 ? 'Bull' : clockTarget}` : `${remaining} remaining`,
                stats: [{ label: 'Darts Used', value: dartsUsed }]
            });
            return;
        }
    }

    renderVisitLog();
    updateCheckoutUI();
    mpDartsRefreshHud();
    if (dartsInVisit >= 3) {
        mpDartsNextVisit();
    } else if (!mpDartsFlushQueue()) {
        clearTurnTimer();
        turnTimer = setTimeout(() => {
            turnTimer = null;
            if (!CGMP.isActive() || mode === 'over') return;
            if (mpDartsFlushQueue()) return;
            const cur = mpDartsActivePlayer();
            if (cur && cur.id === CGMP.getLocalId()) {
                aimPos = -1;
                aimDir = 1;
                mode = 'aim-h';
            } else {
                mode = 'wait';
            }
        }, 480);
    }
}

if (window.CGMP) {
    CGMP.register({
        id: 'darts',
        name: 'Neon Darts',
        href: 'games/darts.html',
        maxPlayers: 4,
        modes: [
            { id: '1v1', label: '2–4P Darts', desc: 'Alternating 3-dart visits — first player to finish wins' },
            { id: 'coop', label: '2–4P Co-op Checkout', desc: 'Share one score & beat the team dart budget together' }
        ],
        options: [
            { id: 'variant', label: 'Format', choices: [
                { value: '301', label: '301' },
                { value: '501', label: '501' },
                { value: 'clock', label: 'Clock' }
            ], default: '301' }
        ],
        onStart(ctx) {
            gameVariant = ctx.options.variant || '301';
            mpDarts.mode = ctx.mode;
            mpDarts.turnIdx = 0;
            const startVal = gameVariant === '501' ? 501 : 301;
            mpDarts.players = ctx.players.map(pl => ({
                id: pl.id,
                name: pl.name,
                index: pl.index,
                rem: startVal,
                clock: 1
            }));
            mpDarts.visitStart = startVal;
            mpDarts.sharedDartsBudget = gameVariant === '501' ? 24 : (gameVariant === 'clock' ? 30 : 15);
            mpDarts.remoteQueue = [];
            resetGame(false);
            remaining = startVal;
            clockTarget = 1;
            mode = ctx.isHost ? 'aim-h' : 'wait';
            aimPos = -1;
            aimDir = 1;
            updateCheckoutUI();
            mpDartsRefreshHud();
        },
        onMessage(type, payload) {
            if (type === 'dart' && payload && typeof payload.x === 'number' && typeof payload.y === 'number') {
                if (mode === 'over') return;
                if (flyDart) {
                    mpDarts.remoteQueue.push({ x: payload.x, y: payload.y });
                    return;
                }
                clearTurnTimer();
                flyDart = { from: { x: CX, y: SIZE }, to: { x: payload.x, y: payload.y }, t: 0 };
                mode = 'fly';
            }
        },
        onPeerLeave(ctx, leftId) {
            clearTurnTimer();
            mpDarts.remoteQueue = [];
            if (!leftId) {
                mpDarts.players = [];
                resetGame(true);
                return;
            }
            if (mode === 'over') return;
            const leftIdx = mpDarts.players.findIndex(p => p.id === leftId);
            if (leftIdx === -1) return;
            const wasTheirTurn = leftIdx === mpDarts.turnIdx;
            mpDarts.players.splice(leftIdx, 1);
            if (mpDarts.players.length < 2) {
                mode = 'over';
                return;
            }
            if (leftIdx < mpDarts.turnIdx) mpDarts.turnIdx--;
            mpDarts.turnIdx = mpDarts.turnIdx % mpDarts.players.length;
            if (wasTheirTurn) {
                stuckDarts = [];
                dartsInVisit = 0;
                visitThrows = [];
                const cur = mpDartsActivePlayer();
                if (mpDarts.mode === '1v1' && cur) {
                    mpDarts.visitStart = cur.rem;
                    remaining = cur.rem;
                    clockTarget = cur.clock;
                }
                if (cur && cur.id === CGMP.getLocalId()) {
                    aimPos = -1;
                    aimDir = 1;
                    mode = 'aim-h';
                } else {
                    mode = 'wait';
                }
            }
            updateCheckoutUI();
            mpDartsRefreshHud();
        },
        onExit() {
            clearTurnTimer();
            mpDarts.remoteQueue = [];
            mpDarts.players = [];
            resetGame(true);
        }
    });
}
