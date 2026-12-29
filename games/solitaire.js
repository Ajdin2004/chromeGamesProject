/* ============================================================================
   Solitaire · Klondike (Draw 1 / Draw 3, Vegas, Smart Hint, Auto-Complete)
   Full CG Shell integration (themes, motion gate, SFX, fullscreen HUD)
   ============================================================================ */
'use strict';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// ---- Layout metrics (computed dynamically) ----
let CARD_WIDTH = 80;
let CARD_HEIGHT = 112;
let CARD_RADIUS = 8;
let STACK_SPACING = 28;
let HIDDEN_SPACING = 11;
let COLUMN_SPACING = 16;
let TOP_MARGIN = 64;
let BOTTOM_MARGIN = 60;
let TABLEAU_GAP = 24;
let LEFT_MARGIN = 40;
let WASTE_FAN_OFFSET = 18;

const SUITS = ['hearts', 'diamonds', 'clubs', 'spades'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const SUIT_SYMBOLS = { hearts: '♥', diamonds: '♦', clubs: '♣', spades: '♠' };

const LERP_SPEED = 0.28;

// ---- Theme palettes for all 7 Personalization Studio themes ----
const FELT_PALETTES = {
    stars: {
        feltCenter: '#133a34',
        feltMid: '#0c2725',
        feltEdge: '#07171a',
        slotStroke: 'rgba(190, 215, 242, 0.22)',
        slotFill: 'rgba(8, 13, 24, 0.24)',
        slotSuit: 'rgba(190, 215, 242, 0.16)',
        cardFace: '#f8fafc',
        cardBorder: '#cbd5e1',
        redInk: '#dc2626',
        blackInk: '#0f172a',
        backFill: '#142544',
        backInner: 'rgba(255,255,255,0.08)'
    },
    charcoal: {
        feltCenter: '#18382e',
        feltMid: '#112821',
        feltEdge: '#0a1713',
        slotStroke: 'rgba(242, 240, 235, 0.20)',
        slotFill: 'rgba(0, 0, 0, 0.22)',
        slotSuit: 'rgba(242, 240, 235, 0.14)',
        cardFace: '#f7f6f2',
        cardBorder: '#d4d1c9',
        redInk: '#dc2626',
        blackInk: '#18181b',
        backFill: '#1d2430',
        backInner: 'rgba(255,255,255,0.08)'
    },
    oled: {
        feltCenter: '#0f2b22',
        feltMid: '#071913',
        feltEdge: '#010504',
        slotStroke: 'rgba(245, 244, 240, 0.22)',
        slotFill: 'rgba(0, 0, 0, 0.42)',
        slotSuit: 'rgba(245, 244, 240, 0.15)',
        cardFace: '#ffffff',
        cardBorder: '#d4d4d8',
        redInk: '#ef4444',
        blackInk: '#09090b',
        backFill: '#111827',
        backInner: 'rgba(255,255,255,0.09)'
    },
    slate: {
        feltCenter: '#234542',
        feltMid: '#1b3533',
        feltEdge: '#132425',
        slotStroke: 'rgba(236, 236, 232, 0.22)',
        slotFill: 'rgba(18, 28, 32, 0.20)',
        slotSuit: 'rgba(236, 236, 232, 0.16)',
        cardFace: '#f8f8f6',
        cardBorder: '#cbd5e1',
        redInk: '#dc2626',
        blackInk: '#1e293b',
        backFill: '#243447',
        backInner: 'rgba(255,255,255,0.08)'
    },
    editorial: {
        feltCenter: '#336b4d',
        feltMid: '#26533b',
        feltEdge: '#1a3b2a',
        slotStroke: 'rgba(255, 252, 244, 0.28)',
        slotFill: 'rgba(15, 36, 24, 0.18)',
        slotSuit: 'rgba(255, 252, 244, 0.22)',
        cardFace: '#ffffff',
        cardBorder: '#1c1d1f',
        redInk: '#b91c1c',
        blackInk: '#17181a',
        backFill: '#1e293b',
        backInner: 'rgba(255,255,255,0.10)'
    },
    sepia: {
        feltCenter: '#4b6140',
        feltMid: '#3b4e32',
        feltEdge: '#293823',
        slotStroke: 'rgba(248, 240, 220, 0.28)',
        slotFill: 'rgba(36, 28, 16, 0.16)',
        slotSuit: 'rgba(248, 240, 220, 0.20)',
        cardFace: '#fcf8ee',
        cardBorder: '#8c7a56',
        redInk: '#b91c1c',
        blackInk: '#2b2418',
        backFill: '#4a3525',
        backInner: 'rgba(255,245,220,0.12)'
    },
    grain: {
        feltCenter: '#365c47',
        feltMid: '#2a4a38',
        feltEdge: '#1c3427',
        slotStroke: 'rgba(253, 250, 242, 0.28)',
        slotFill: 'rgba(28, 24, 16, 0.15)',
        slotSuit: 'rgba(253, 250, 242, 0.20)',
        cardFace: '#fdfaf2',
        cardBorder: '#3a3426',
        redInk: '#b91c1c',
        blackInk: '#262219',
        backFill: '#2c3d34',
        backInner: 'rgba(253,250,242,0.10)'
    }
};

function getCurrentTheme() {
    return (window.CG && CG.getTheme) ? CG.getTheme() : {
        bg: 'stars', accent: '#e4572e', radius: 'sharp', motion: 'on', isLight: false
    };
}

function getFeltPalette() {
    const t = getCurrentTheme();
    return FELT_PALETTES[t.bg] || FELT_PALETTES.stars;
}

// ---- Offscreen Card Sprite Cache ----
const cardCache = new Map();
let feltPatternCanvas = null;
let feltPatternKey = '';

function buildFeltCache(w, h) {
    const pal = getFeltPalette();
    const t = getCurrentTheme();
    const key = `${w}x${h}|${t.bg}|${t.accent}`;
    if (feltPatternCanvas && feltPatternKey === key) return feltPatternCanvas;

    const c = document.createElement('canvas');
    c.width = Math.max(1, w);
    c.height = Math.max(1, h);
    const fCtx = c.getContext('2d');

    const grad = fCtx.createRadialGradient(w * 0.5, h * 0.44, Math.min(w, h) * 0.08, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    grad.addColorStop(0, pal.feltCenter);
    grad.addColorStop(0.58, pal.feltMid);
    grad.addColorStop(1, pal.feltEdge);
    fCtx.fillStyle = grad;
    fCtx.fillRect(0, 0, w, h);

    // Subtle baize weave stipple
    const dotCount = Math.min(2200, Math.floor((w * h) / 480));
    for (let i = 0; i < dotCount; i++) {
        fCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.035)';
        fCtx.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
    }

    feltPatternCanvas = c;
    feltPatternKey = key;
    return c;
}

function createCardSprite(suit, rank, faceUp) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pad = 15;
    const pal = getFeltPalette();
    const theme = getCurrentTheme();

    const offscreen = document.createElement('canvas');
    offscreen.width = Math.round((CARD_WIDTH + pad * 2) * dpr);
    offscreen.height = Math.round((CARD_HEIGHT + pad * 2) * dpr);

    const oCtx = offscreen.getContext('2d');
    oCtx.scale(dpr, dpr);

    // Drop shadow
    oCtx.shadowColor = 'rgba(0, 0, 0, 0.34)';
    oCtx.shadowBlur = 6;
    oCtx.shadowOffsetX = 1.5;
    oCtx.shadowOffsetY = 2.5;

    oCtx.fillStyle = faceUp ? pal.cardFace : pal.backFill;
    oCtx.beginPath();
    oCtx.roundRect(pad, pad, CARD_WIDTH, CARD_HEIGHT, CARD_RADIUS);
    oCtx.fill();

    oCtx.shadowColor = 'transparent';

    if (!faceUp) {
        // Card back with accent diamond weave
        oCtx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        oCtx.lineWidth = 1.5;
        oCtx.stroke();

        const inset = Math.max(4, CARD_WIDTH * 0.09);
        oCtx.fillStyle = pal.backInner;
        oCtx.beginPath();
        oCtx.roundRect(pad + inset, pad + inset, CARD_WIDTH - inset * 2, CARD_HEIGHT - inset * 2, Math.max(2, CARD_RADIUS - 2));
        oCtx.fill();

        oCtx.strokeStyle = theme.accent;
        oCtx.globalAlpha = 0.72;
        oCtx.lineWidth = 1.5;
        oCtx.stroke();

        // Center diamond emblem
        const cx = pad + CARD_WIDTH / 2;
        const cy = pad + CARD_HEIGHT / 2;
        const dw = CARD_WIDTH * 0.18;
        const dh = CARD_HEIGHT * 0.14;
        oCtx.fillStyle = theme.accent;
        oCtx.beginPath();
        oCtx.moveTo(cx, cy - dh);
        oCtx.lineTo(cx + dw, cy);
        oCtx.lineTo(cx, cy + dh);
        oCtx.lineTo(cx - dw, cy);
        oCtx.closePath();
        oCtx.fill();
        oCtx.globalAlpha = 1;
    } else {
        oCtx.strokeStyle = pal.cardBorder;
        oCtx.lineWidth = 1;
        oCtx.stroke();

        const isRed = suit === 'hearts' || suit === 'diamonds';
        const ink = isRed ? pal.redInk : pal.blackInk;
        const suitIcon = SUIT_SYMBOLS[suit];

        const rankFont = Math.max(10, CARD_WIDTH * 0.215);
        const smallSuitFont = Math.max(9, CARD_WIDTH * 0.185);
        const bigSuitFont = Math.max(18, CARD_WIDTH * 0.46);

        oCtx.fillStyle = ink;
        oCtx.font = `800 ${rankFont}px Inter, sans-serif`;
        oCtx.textAlign = 'left';
        oCtx.textBaseline = 'alphabetic';
        oCtx.fillText(rank, pad + CARD_WIDTH * 0.1, pad + CARD_HEIGHT * 0.195);

        oCtx.font = `${smallSuitFont}px serif`;
        oCtx.textAlign = 'right';
        oCtx.fillText(suitIcon, pad + CARD_WIDTH * 0.9, pad + CARD_HEIGHT * 0.19);

        oCtx.font = `${smallSuitFont}px serif`;
        oCtx.textAlign = 'left';
        oCtx.fillText(suitIcon, pad + CARD_WIDTH * 0.1, pad + CARD_HEIGHT * 0.34);

        // Center pip
        oCtx.font = `${bigSuitFont}px serif`;
        oCtx.textAlign = 'center';
        oCtx.fillText(suitIcon, pad + CARD_WIDTH / 2, pad + CARD_HEIGHT * 0.54 + bigSuitFont * 0.3);
    }

    return offscreen;
}

function generateCardCache() {
    cardCache.clear();
    cardCache.set('back', createCardSprite(null, null, false));
    for (const suit of SUITS) {
        for (const rank of RANKS) {
            cardCache.set(`${suit}_${rank}`, createCardSprite(suit, rank, true));
        }
    }
}

// ---- Card Entity ----
class Card {
    constructor(suit, rank) {
        this.suit = suit;
        this.rank = rank;
        this.faceUp = false;
        this.x = 0;
        this.y = 0;
        this.currentX = undefined;
        this.currentY = undefined;
    }

    get isRed() {
        return this.suit === 'hearts' || this.suit === 'diamonds';
    }

    get rankValue() {
        return RANKS.indexOf(this.rank) + 1;
    }

    draw(drawCtx, x, y, isSelected = false, instant = false, highlightColor = null) {
        let isMoving = false;
        const motionOn = getCurrentTheme().motion === 'on';

        if (this.currentX === undefined || instant || !motionOn) {
            this.currentX = x;
            this.currentY = y;
        } else {
            const dx = x - this.currentX;
            const dy = y - this.currentY;
            if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
                this.currentX += dx * LERP_SPEED;
                this.currentY += dy * LERP_SPEED;
                isMoving = true;
            } else {
                this.currentX = x;
                this.currentY = y;
            }
        }

        const rx = this.currentX;
        const ry = this.currentY;
        this.x = rx;
        this.y = ry;

        const key = this.faceUp ? `${this.suit}_${this.rank}` : 'back';
        const cached = cardCache.get(key);
        if (cached) {
            drawCtx.drawImage(cached, rx - 15, ry - 15, CARD_WIDTH + 30, CARD_HEIGHT + 30);
        }

        if (isSelected || highlightColor) {
            drawCtx.save();
            drawCtx.strokeStyle = highlightColor || getCurrentTheme().accent;
            drawCtx.lineWidth = 3;
            drawCtx.shadowColor = highlightColor || getCurrentTheme().accent;
            drawCtx.shadowBlur = 12;
            drawCtx.beginPath();
            drawCtx.roundRect(rx, ry, CARD_WIDTH, CARD_HEIGHT, CARD_RADIUS);
            drawCtx.stroke();
            drawCtx.restore();
        }

        return isMoving;
    }
}

// ---- Game State ----
let deck = [];
let tableau = [[], [], [], [], [], [], []];
let foundations = [[], [], [], []];
let stock = [];
let waste = [];

let drawCount = 1;      // 1 or 3
let vegasMode = false;
let score = 0;
let moves = 0;
let stockPasses = 0;
let elapsedSeconds = 0;
let timerInterval = null;
let timerStarted = false;

let draggedCards = null;
let dragSource = null;
let mouseX = 0;
let mouseY = 0;
let isDragging = false;
let dragOffsetX = 0;
let dragOffsetY = 0;
let dragMoved = false;

let history = [];
let gameWon = false;
let autoCompleting = false;
let autoCompleteTimer = null;
let confetti = [];
let activeHint = null; // { fromCard, targetRect, until }

// ---- Multiplayer State (declared before boot calls) ----
const mpSol = {
    mode: '1v1',
    rng: null,
    peers: {},      // peerId -> { id, name, index, cards, score }
    coopTarget: 52,
    ended: false
};

// ---- Stats persistence ----
const STATS_KEYS = {
    wins: 'solitaire_wins',
    games: 'solitaire_games',
    bestTime: 'solitaire_best_time',
    bestScore: 'solitaire_best_score'
};

function readInt(key, fallback = 0) {
    try {
        const v = parseInt(localStorage.getItem(key), 10);
        return Number.isFinite(v) ? v : fallback;
    } catch (e) {
        return fallback;
    }
}

function writeVal(key, val) {
    try { localStorage.setItem(key, String(val)); } catch (e) { /* ignore */ }
}

function formatTime(secs) {
    const s = Math.max(0, Math.floor(secs));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${rem < 10 ? '0' : ''}${rem}`;
}

function formatScore(val) {
    if (vegasMode) {
        return val < 0 ? `-$${Math.abs(val)}` : `$${val}`;
    }
    return String(val);
}

function sfx(name, opts) {
    if (window.CG && typeof CG.sfx === 'function') CG.sfx(name, opts);
}

function notify(msg, icon) {
    if (window.CG && typeof CG.toast === 'function') CG.toast(msg, icon);
}

// ---- HUD Sync ----
function updateHUD() {
    const scoreEl = document.getElementById('hud-score');
    const movesEl = document.getElementById('hud-moves');
    const timeEl = document.getElementById('hud-time');
    const undoBtn = document.getElementById('undo-btn');
    const autoBtn = document.getElementById('auto-complete-btn');
    const draw1Btn = document.getElementById('draw1-btn');
    const draw3Btn = document.getElementById('draw3-btn');
    const vegasBtn = document.getElementById('vegas-btn');

    if (scoreEl) scoreEl.textContent = formatScore(score);
    if (movesEl) movesEl.textContent = String(moves);
    if (timeEl) timeEl.textContent = formatTime(elapsedSeconds);
    if (undoBtn) undoBtn.disabled = history.length <= 1 || autoCompleting;
    if (draw1Btn) draw1Btn.classList.toggle('active', drawCount === 1);
    if (draw3Btn) draw3Btn.classList.toggle('active', drawCount === 3);
    if (vegasBtn) vegasBtn.classList.toggle('active', vegasMode);

    if (autoBtn) {
        autoBtn.hidden = !canAutoComplete();
        autoBtn.disabled = autoCompleting;
    }
}

function startTimerIfNeeded() {
    if (timerStarted || gameWon) return;
    timerStarted = true;
    if (timerInterval) clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        if (!gameWon && timerStarted) {
            elapsedSeconds++;
            const timeEl = document.getElementById('hud-time');
            if (timeEl) timeEl.textContent = formatTime(elapsedSeconds);
        }
    }, 1000);
}

function stopTimer() {
    timerStarted = false;
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
}

// ---- Demand-Driven Render Engine ----
let animFrameId = null;

function requestRender() {
    if (!animFrameId) {
        animFrameId = requestAnimationFrame(drawLoop);
    }
}

function drawLoop() {
    let keepAnimating = false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.width / dpr;
    const h = canvas.height / dpr;

    ctx.clearRect(0, 0, w, h);

    // Draw cached felt background
    const feltImg = buildFeltCache(Math.ceil(w), Math.ceil(h));
    ctx.drawImage(feltImg, 0, 0, w, h);

    const pal = getFeltPalette();
    const theme = getCurrentTheme();
    const now = performance.now();

    // Clear expired hint
    if (activeHint && now >= activeHint.until) {
        activeHint = null;
    }

    // Draw Foundations (Slots 3..6)
    for (let i = 0; i < 4; i++) {
        const x = LEFT_MARGIN + (i + 3) * (CARD_WIDTH + COLUMN_SPACING);
        const y = TOP_MARGIN;

        ctx.fillStyle = pal.slotFill;
        ctx.strokeStyle = pal.slotStroke;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(x, y, CARD_WIDTH, CARD_HEIGHT, CARD_RADIUS);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = pal.slotSuit;
        ctx.font = `${Math.max(18, CARD_WIDTH * 0.46)}px serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(['♥', '♦', '♣', '♠'][i], x + CARD_WIDTH / 2, y + CARD_HEIGHT / 2 + CARD_WIDTH * 0.16);

        const pile = foundations[i];
        if (pile.length > 0) {
            const topCard = pile[pile.length - 1];
            const underCard = pile.length > 1 ? pile[pile.length - 2] : null;
            if (isDragging && draggedCards && draggedCards.includes(topCard)) {
                if (underCard) underCard.draw(ctx, x, y, false, true);
            } else {
                const isHint = activeHint && activeHint.toSlot && activeHint.toSlot.type === 'foundation' && activeHint.toSlot.index === i;
                if (topCard.draw(ctx, x, y, false, false, isHint ? theme.accent : null)) keepAnimating = true;
            }
        }
    }

    // Draw Stock
    const stockX = LEFT_MARGIN;
    const stockY = TOP_MARGIN;
    if (stock.length > 0) {
        const topStock = stock[stock.length - 1];
        const isHint = activeHint && activeHint.toSlot && activeHint.toSlot.type === 'stock';
        if (topStock.draw(ctx, stockX, stockY, false, false, isHint ? theme.accent : null)) keepAnimating = true;
    } else {
        ctx.fillStyle = pal.slotFill;
        ctx.strokeStyle = pal.slotStroke;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(stockX, stockY, CARD_WIDTH, CARD_HEIGHT, CARD_RADIUS);
        ctx.fill();
        ctx.stroke();

        const maxPasses = vegasMode ? (drawCount === 1 ? 1 : 3) : Infinity;
        const canRecycle = waste.length > 0 && stockPasses + 1 < maxPasses;
        ctx.fillStyle = canRecycle ? pal.slotSuit : 'rgba(239,68,68,0.35)';
        ctx.font = `${Math.max(18, CARD_WIDTH * 0.34)}px Inter, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(canRecycle ? '↻' : '✕', stockX + CARD_WIDTH / 2, stockY + CARD_HEIGHT / 2 + CARD_WIDTH * 0.11);

        if (activeHint && activeHint.toSlot && activeHint.toSlot.type === 'stock') {
            drawHintRect(stockX, stockY, CARD_WIDTH, CARD_HEIGHT, now, theme.accent);
            keepAnimating = true;
        }
    }

    // Draw Waste (fanned up to 3 in Draw 3 mode)
    const wasteBaseX = LEFT_MARGIN + CARD_WIDTH + COLUMN_SPACING;
    if (waste.length > 0) {
        const visibleCount = drawCount === 3 ? Math.min(3, waste.length) : 1;
        const startIdx = waste.length - visibleCount;
        for (let k = startIdx; k < waste.length; k++) {
            const card = waste[k];
            const fanStep = k - startIdx;
            const wx = wasteBaseX + fanStep * WASTE_FAN_OFFSET;
            if (!isDragging || !draggedCards || !draggedCards.includes(card)) {
                const isHintCard = activeHint && activeHint.fromCard === card;
                if (card.draw(ctx, wx, stockY, false, false, isHintCard ? theme.accent : null)) keepAnimating = true;
            }
        }
    } else {
        ctx.fillStyle = pal.slotFill;
        ctx.strokeStyle = pal.slotStroke;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(wasteBaseX, stockY, CARD_WIDTH, CARD_HEIGHT, CARD_RADIUS);
        ctx.fill();
        ctx.stroke();
    }

    // Draw Tableau
    for (let i = 0; i < 7; i++) {
        const x = LEFT_MARGIN + i * (CARD_WIDTH + COLUMN_SPACING);
        const yBase = TOP_MARGIN + CARD_HEIGHT + TABLEAU_GAP;

        if (tableau[i].length === 0) {
            ctx.fillStyle = pal.slotFill;
            ctx.strokeStyle = pal.slotStroke;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(x, yBase, CARD_WIDTH, CARD_HEIGHT, CARD_RADIUS);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = pal.slotSuit;
            ctx.font = `700 ${Math.max(14, CARD_WIDTH * 0.28)}px Inter, sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillText('K', x + CARD_WIDTH / 2, yBase + CARD_HEIGHT / 2 + CARD_WIDTH * 0.1);
        }

        tableau[i].forEach((card, j) => {
            if (!isDragging || !draggedCards || !draggedCards.includes(card)) {
                const isHintCard = activeHint && activeHint.fromCard === card;
                const isHintTarget = activeHint && activeHint.toSlot && activeHint.toSlot.type === 'tableau' && activeHint.toSlot.index === i && j === tableau[i].length - 1;
                const hi = (isHintCard || isHintTarget) ? theme.accent : null;
                if (card.draw(ctx, x, tableauCardY(i, j), false, false, hi)) keepAnimating = true;
            }
        });
    }

    // Animated pulse ring for Smart Hint target slot (empty foundation/tableau)
    if (activeHint && activeHint.toSlot) {
        const ts = activeHint.toSlot;
        let rx = null, ry = null;
        if (ts.type === 'foundation' && foundations[ts.index].length === 0) {
            rx = LEFT_MARGIN + (ts.index + 3) * (CARD_WIDTH + COLUMN_SPACING);
            ry = TOP_MARGIN;
        } else if (ts.type === 'tableau' && tableau[ts.index].length === 0) {
            rx = LEFT_MARGIN + ts.index * (CARD_WIDTH + COLUMN_SPACING);
            ry = TOP_MARGIN + CARD_HEIGHT + TABLEAU_GAP;
        }
        if (rx !== null) {
            drawHintRect(rx, ry, CARD_WIDTH, CARD_HEIGHT, now, theme.accent);
        }
        keepAnimating = true;
    }

    // Draw Dragged Cards on top
    if (isDragging && draggedCards) {
        draggedCards.forEach((card, i) => {
            card.draw(ctx, mouseX - dragOffsetX, mouseY - dragOffsetY + i * STACK_SPACING, true, true);
        });
        keepAnimating = true;
    }

    // Confetti overlay (motion-gated)
    if (confetti.length > 0 && theme.motion === 'on') {
        updateAndDrawConfetti(w, h);
        keepAnimating = true;
    } else if (theme.motion !== 'on' && confetti.length > 0) {
        confetti = [];
    }

    if (keepAnimating) {
        animFrameId = requestAnimationFrame(drawLoop);
    } else {
        animFrameId = null;
    }
}

function drawHintRect(x, y, w, h, now, color) {
    const pulse = getCurrentTheme().motion === 'on' ? 0.55 + 0.45 * Math.sin(now * 0.01) : 0.9;
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.roundRect(x - 2, y - 2, w + 4, h + 4, CARD_RADIUS + 2);
    ctx.stroke();
    ctx.restore();
}

// ---- Game Lifecycle ----
function allCards() {
    return [
        ...tableau.flat(),
        ...foundations.flat(),
        ...stock,
        ...waste
    ];
}

function initGame() {
    stopAutoComplete();
    stopTimer();
    activeHint = null;
    elapsedSeconds = 0;
    moves = 0;
    stockPasses = 0;
    score = vegasMode ? -52 : 0;

    deck = [];
    for (const suit of SUITS) {
        for (const rank of RANKS) {
            deck.push(new Card(suit, rank));
        }
    }

    const shufRand = (window.CGMP && CGMP.isActive() && mpSol.rng) ? mpSol.rng : Math.random;
    for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(shufRand() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }

    tableau = [[], [], [], [], [], [], []];
    let cardIdx = 0;
    for (let i = 0; i < 7; i++) {
        for (let j = 0; j <= i; j++) {
            const card = deck[cardIdx++];
            if (j === i) card.faceUp = true;
            tableau[i].push(card);
        }
    }

    stock = deck.slice(cardIdx);
    stock.forEach(c => c.faceUp = false);
    waste = [];
    foundations = [[], [], [], []];

    allCards().forEach(c => {
        c.currentX = LEFT_MARGIN;
        c.currentY = TOP_MARGIN;
    });

    gameWon = false;
    confetti = [];
    hideWinOverlay();
    history = [];

    if (!(window.CGMP && CGMP.isActive())) {
        writeVal(STATS_KEYS.games, readInt(STATS_KEYS.games) + 1);
    }
    saveState();
    updateHUD();
    requestRender();
}

function addScore(delta) {
    if (vegasMode) {
        score += delta;
    } else {
        score = Math.max(0, score + delta);
    }
}

function saveState() {
    const state = {
        tableau: tableau.map(col => col.map(c => ({ ...c }))),
        foundations: foundations.map(f => f.map(c => ({ ...c }))),
        stock: stock.map(c => ({ ...c })),
        waste: waste.map(c => ({ ...c })),
        score,
        moves,
        stockPasses
    };
    history.push(JSON.stringify(state));
    if (history.length > 60) history.shift();
    updateHUD();
    checkWin();
    if (window.CGMP && CGMP.isActive()) mpSolSyncProgress();
}

function undo() {
    if (history.length <= 1 || autoCompleting) return;
    activeHint = null;
    history.pop();
    const prevState = JSON.parse(history[history.length - 1]);

    tableau = prevState.tableau.map(col => col.map(data => Object.assign(new Card(), data)));
    foundations = prevState.foundations.map(f => f.map(data => Object.assign(new Card(), data)));
    stock = prevState.stock.map(data => Object.assign(new Card(), data));
    waste = prevState.waste.map(data => Object.assign(new Card(), data));
    score = prevState.score ?? score;
    moves = prevState.moves ?? moves;
    stockPasses = prevState.stockPasses ?? stockPasses;

    gameWon = false;
    hideWinOverlay();
    sfx('click');
    updateHUD();
    requestRender();
    if (window.CGMP && CGMP.isActive()) mpSolSyncProgress();
}

// ---- Universal Fullscreen Layout Engine ----
function computeLayout() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.width / dpr;
    const h = canvas.height / dpr;

    // Measure actual corner HUDs so cards never overlap HUD pills on mobile or desktop
    const hudTl = document.getElementById('hud-tl');
    const topbar = document.getElementById('topbar-actions');
    const burger = document.getElementById('cg-mobile-burger');
    const hudBl = document.getElementById('hud-bl');

    let topClear = 56;
    if (hudTl) topClear = Math.max(topClear, hudTl.getBoundingClientRect().bottom + 10);
    if (topbar) topClear = Math.max(topClear, topbar.getBoundingClientRect().bottom + 10);
    if (burger) {
        const br = burger.getBoundingClientRect();
        if (br.height > 0) topClear = Math.max(topClear, br.bottom + 10);
    }

    let bottomClear = 54;
    if (hudBl) {
        const blRect = hudBl.getBoundingClientRect();
        if (blRect.height > 0) bottomClear = Math.max(bottomClear, (window.innerHeight - blRect.top) + 8);
    }

    TOP_MARGIN = Math.min(h * 0.25, Math.max(52, topClear));
    BOTTOM_MARGIN = Math.min(h * 0.18, Math.max(48, bottomClear));

    const maxSafeWidth = w * 0.95;
    const availHeight = Math.max(200, h - TOP_MARGIN - BOTTOM_MARGIN);

    const columnSpaceRatio = 0.15;
    const totalGridUnits = 7 + (6 * columnSpaceRatio);
    const maxCardWidthByWidth = maxSafeWidth / totalGridUnits;

    const cardAspectRatio = 1.4;
    const maxCardHeightByHeight = availHeight / 4.4;
    const maxCardWidthByHeight = maxCardHeightByHeight / cardAspectRatio;

    CARD_WIDTH = Math.max(36, Math.min(132, maxCardWidthByWidth, maxCardWidthByHeight));
    CARD_HEIGHT = CARD_WIDTH * cardAspectRatio;
    CARD_RADIUS = Math.max(4, CARD_WIDTH * 0.08);
    COLUMN_SPACING = CARD_WIDTH * columnSpaceRatio;
    WASTE_FAN_OFFSET = Math.max(10, Math.min(26, CARD_WIDTH * 0.26));

    const actualGridWidth = (7 * CARD_WIDTH) + (6 * COLUMN_SPACING);
    LEFT_MARGIN = (w - actualGridWidth) / 2;

    TABLEAU_GAP = Math.max(12, Math.min(32, CARD_HEIGHT * 0.2));

    const tableauStartY = TOP_MARGIN + CARD_HEIGHT + TABLEAU_GAP;
    const remainingHeight = Math.max(40, h - tableauStartY - BOTTOM_MARGIN - CARD_HEIGHT);
    STACK_SPACING = Math.max(10, Math.min(CARD_HEIGHT * 0.23, remainingHeight / 12));
    HIDDEN_SPACING = Math.max(4, STACK_SPACING * 0.36);

    generateCardCache();
}

function resize() {
    const container = document.getElementById('game-container');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = container.getBoundingClientRect();
    const width = Math.max(1, rect.width || window.innerWidth);
    const height = Math.max(1, rect.height || window.innerHeight);

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    feltPatternCanvas = null;
    computeLayout();
    requestRender();
}

let resizeTimer = null;
window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 40);
});
window.addEventListener('orientationchange', () => {
    setTimeout(resize, 100);
});

function tableauCardY(col, index) {
    let y = TOP_MARGIN + CARD_HEIGHT + TABLEAU_GAP;
    for (let k = 0; k < index; k++) {
        y += tableau[col][k] && tableau[col][k].faceUp ? STACK_SPACING : HIDDEN_SPACING;
    }
    return y;
}

function tableauStackHeight(col) {
    const arr = tableau[col];
    if (arr.length === 0) return TOP_MARGIN + CARD_HEIGHT + TABLEAU_GAP;
    return tableauCardY(col, arr.length - 1) + CARD_HEIGHT;
}

function getWasteTopPosition() {
    const visibleCount = drawCount === 3 ? Math.min(3, waste.length) : (waste.length > 0 ? 1 : 0);
    const fanOffset = visibleCount > 0 ? (visibleCount - 1) * WASTE_FAN_OFFSET : 0;
    return {
        x: LEFT_MARGIN + CARD_WIDTH + COLUMN_SPACING + fanOffset,
        y: TOP_MARGIN
    };
}

function getCardAt(x, y) {
    for (let i = 6; i >= 0; i--) {
        const col = tableau[i];
        for (let j = col.length - 1; j >= 0; j--) {
            const card = col[j];
            const cardX = LEFT_MARGIN + i * (CARD_WIDTH + COLUMN_SPACING);
            const cardY = tableauCardY(i, j);
            if (x >= cardX && x <= cardX + CARD_WIDTH && y >= cardY && y <= cardY + CARD_HEIGHT) {
                if (!card.faceUp) return null;
                return { type: 'tableau', colIndex: i, cardIndex: j, cards: col.slice(j) };
            }
        }
    }

    if (waste.length > 0) {
        const wp = getWasteTopPosition();
        if (x >= wp.x && x <= wp.x + CARD_WIDTH && y >= wp.y && y <= wp.y + CARD_HEIGHT) {
            return { type: 'waste', cards: [waste[waste.length - 1]] };
        }
    }

    for (let i = 0; i < 4; i++) {
        const xPos = LEFT_MARGIN + (i + 3) * (CARD_WIDTH + COLUMN_SPACING);
        const yPos = TOP_MARGIN;
        if (x >= xPos && x <= xPos + CARD_WIDTH && y >= yPos && y <= yPos + CARD_HEIGHT) {
            if (foundations[i].length > 0) {
                return { type: 'foundation', fIndex: i, cards: [foundations[i][foundations[i].length - 1]] };
            }
        }
    }

    return null;
}

function canDropOnFoundation(card, fIndex) {
    const target = foundations[fIndex];
    if (target.length === 0) return card.rank === 'A';
    const lastCard = target[target.length - 1];
    return card.suit === lastCard.suit && card.rankValue === lastCard.rankValue + 1;
}

function canDropOnTableau(card, colIndex) {
    const col = tableau[colIndex];
    if (col.length === 0) return card.rank === 'K';
    const lastCard = col[col.length - 1];
    if (!lastCard.faceUp) return false;
    return (card.isRed !== lastCard.isRed) && card.rankValue === lastCard.rankValue - 1;
}

function findFoundationFor(card) {
    for (let i = 0; i < 4; i++) {
        if (canDropOnFoundation(card, i)) return i;
    }
    return -1;
}

function removeFromSource(source) {
    if (source.type === 'tableau') {
        tableau[source.colIndex].splice(source.cardIndex);
    } else if (source.type === 'waste') {
        waste.pop();
    } else if (source.type === 'foundation') {
        foundations[source.fIndex].pop();
    }
}

function flipRevealedTableauCard(colIndex) {
    const col = tableau[colIndex];
    if (col.length > 0 && !col[col.length - 1].faceUp) {
        col[col.length - 1].faceUp = true;
        if (!vegasMode) addScore(5);
        sfx('card');
        return true;
    }
    return false;
}

function tryAutoFoundation(hit) {
    if (!hit || hit.cards.length !== 1 || autoCompleting) return false;
    const card = hit.cards[0];
    if (!card.faceUp || hit.type === 'foundation') return false;

    const fIndex = findFoundationFor(card);
    if (fIndex === -1) return false;

    isDragging = false;
    draggedCards = null;
    dragSource = null;

    startTimerIfNeeded();
    activeHint = null;
    removeFromSource(hit);
    foundations[fIndex].push(card);

    moves++;
    addScore(vegasMode ? 5 : 10);
    if (hit.type === 'tableau') {
        flipRevealedTableauCard(hit.colIndex);
    }
    sfx('score');
    saveState();
    requestRender();
    return true;
}

// ---- Smart Hint Engine ----
function findBestHint() {
    // 1. Any playable card straight to foundation
    if (waste.length > 0) {
        const wCard = waste[waste.length - 1];
        const fIdx = findFoundationFor(wCard);
        if (fIdx !== -1) {
            return { fromCard: wCard, toSlot: { type: 'foundation', index: fIdx }, text: `Move ${wCard.rank}${SUIT_SYMBOLS[wCard.suit]} to foundation` };
        }
    }
    for (let i = 0; i < 7; i++) {
        const col = tableau[i];
        if (col.length === 0) continue;
        const top = col[col.length - 1];
        const fIdx = findFoundationFor(top);
        if (fIdx !== -1) {
            return { fromCard: top, toSlot: { type: 'foundation', index: fIdx }, text: `Move ${top.rank}${SUIT_SYMBOLS[top.suit]} to foundation` };
        }
    }

    // 2. Tableau move that reveals a face-down card or frees an empty column usefully
    for (let i = 0; i < 7; i++) {
        const col = tableau[i];
        const firstUpIdx = col.findIndex(c => c.faceUp);
        if (firstUpIdx === -1) continue;
        const mover = col[firstUpIdx];
        for (let dest = 0; dest < 7; dest++) {
            if (dest === i) continue;
            if (!canDropOnTableau(mover, dest)) continue;
            // Avoid moving a King from an already-empty base to another empty slot
            if (mover.rank === 'K' && firstUpIdx === 0 && tableau[dest].length === 0) continue;
            return { fromCard: mover, toSlot: { type: 'tableau', index: dest }, text: `Move ${mover.rank}${SUIT_SYMBOLS[mover.suit]} to column ${dest + 1}` };
        }
    }

    // 3. Waste card to Tableau
    if (waste.length > 0) {
        const wCard = waste[waste.length - 1];
        for (let dest = 0; dest < 7; dest++) {
            if (canDropOnTableau(wCard, dest)) {
                return { fromCard: wCard, toSlot: { type: 'tableau', index: dest }, text: `Play ${wCard.rank}${SUIT_SYMBOLS[wCard.suit]} to column ${dest + 1}` };
            }
        }
    }

    // 4. Stock draw or recycle
    const maxPasses = vegasMode ? (drawCount === 1 ? 1 : 3) : Infinity;
    if (stock.length > 0 || (waste.length > 0 && stockPasses + 1 < maxPasses)) {
        return { fromCard: null, toSlot: { type: 'stock' }, text: stock.length > 0 ? 'Draw from stock' : 'Recycle waste pile' };
    }

    return null;
}

function triggerHint() {
    if (gameWon || autoCompleting) return;
    const hint = findBestHint();
    if (!hint) {
        sfx('hit');
        notify('No legal moves found — try Undo or New Game', 'fa-circle-exclamation');
        return;
    }
    activeHint = {
        fromCard: hint.fromCard,
        toSlot: hint.toSlot,
        until: performance.now() + 2400
    };
    sfx('click');
    notify(hint.text, 'fa-lightbulb');
    requestRender();
}

// ---- Auto-Complete Engine ----
let autoStockStepsWithoutMove = 0;

function canAutoComplete() {
    if (gameWon) return false;
    const allTableauFaceUp = tableau.every(col => col.every(c => c.faceUp));
    if (!allTableauFaceUp) return false;
    const remaining = allCards().length - foundations.reduce((acc, f) => acc + f.length, 0);
    if (remaining <= 0) return false;
    // Allow whenever stock+waste are empty, or in non-Vegas Draw 1 mode (every card reachable)
    return (stock.length === 0 && waste.length === 0) || (drawCount === 1 && !vegasMode);
}

function stopAutoComplete() {
    autoCompleting = false;
    autoStockStepsWithoutMove = 0;
    if (autoCompleteTimer) {
        clearTimeout(autoCompleteTimer);
        autoCompleteTimer = null;
    }
    updateHUD();
}

function startAutoComplete() {
    if (!canAutoComplete() || autoCompleting) return;
    startTimerIfNeeded();
    activeHint = null;
    autoCompleting = true;
    autoStockStepsWithoutMove = 0;
    sfx('powerup');
    updateHUD();
    stepAutoComplete();
}

function stepAutoComplete() {
    if (!autoCompleting || gameWon) {
        stopAutoComplete();
        return;
    }

    // Find lowest-rank card playable to foundation from tableau or waste
    let bestHit = null;
    let bestRank = 99;

    if (waste.length > 0) {
        const wCard = waste[waste.length - 1];
        if (findFoundationFor(wCard) !== -1 && wCard.rankValue < bestRank) {
            bestRank = wCard.rankValue;
            bestHit = { type: 'waste', cards: [wCard] };
        }
    }

    for (let i = 0; i < 7; i++) {
        const col = tableau[i];
        if (col.length === 0) continue;
        const c = col[col.length - 1];
        if (findFoundationFor(c) !== -1 && c.rankValue < bestRank) {
            bestRank = c.rankValue;
            bestHit = { type: 'tableau', colIndex: i, cardIndex: col.length - 1, cards: [c] };
        }
    }

    if (bestHit) {
        autoStockStepsWithoutMove = 0;
        const card = bestHit.cards[0];
        const fIdx = findFoundationFor(card);
        removeFromSource(bestHit);
        foundations[fIdx].push(card);
        moves++;
        addScore(vegasMode ? 5 : 10);
        sfx('combo', { step: Math.min(9, Math.max(0, card.rankValue - 1)) });
        saveState();
        requestRender();
        if (!gameWon) {
            autoCompleteTimer = setTimeout(stepAutoComplete, getCurrentTheme().motion === 'on' ? 85 : 25);
        } else {
            stopAutoComplete();
        }
        return;
    }

    // If Draw 1 and stock/waste still has cards, cycle stock (with cycle limit to prevent infinite loops)
    const maxCycleSteps = stock.length + waste.length + 2;
    if (drawCount === 1 && !vegasMode && (stock.length > 0 || waste.length > 0) && autoStockStepsWithoutMove < maxCycleSteps) {
        autoStockStepsWithoutMove++;
        if (drawFromStock(true)) {
            autoCompleteTimer = setTimeout(stepAutoComplete, getCurrentTheme().motion === 'on' ? 75 : 25);
            return;
        }
    }

    stopAutoComplete();
}

// ---- Win & Confetti ----
function checkWin() {
    if (gameWon) return;
    const won = foundations.every(f => f.length === 13);
    if (!won) return;

    gameWon = true;
    stopTimer();
    stopAutoComplete();

    // Time bonus in standard scoring
    if (!vegasMode && elapsedSeconds > 0) {
        const timeBonus = Math.max(0, Math.round(700000 / Math.max(30, elapsedSeconds)) / 100);
        score += Math.round(timeBonus);
    }

    const mpOn = window.CGMP && CGMP.isActive();
    if (!mpOn) {
        const prevWins = readInt(STATS_KEYS.wins);
        writeVal(STATS_KEYS.wins, prevWins + 1);

        const prevBestTime = readInt(STATS_KEYS.bestTime, 0);
        if (elapsedSeconds > 0 && (prevBestTime === 0 || elapsedSeconds < prevBestTime)) {
            writeVal(STATS_KEYS.bestTime, elapsedSeconds);
        }

        const prevBestScore = readInt(STATS_KEYS.bestScore, 0);
        if (score > prevBestScore) {
            writeVal(STATS_KEYS.bestScore, score);
        }
    }

    sfx('win');
    if (getCurrentTheme().motion === 'on') {
        launchConfetti();
    }
    if (!mpOn) showWinOverlay();
    updateHUD();
    requestRender();
}

function launchConfetti() {
    confetti = [];
    const theme = getCurrentTheme();
    const colors = [theme.accent, '#facc15', '#22c55e', '#38bdf8', '#f472b6', '#ffffff'];
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.width / dpr;
    const h = canvas.height / dpr;
    for (let i = 0; i < 130; i++) {
        confetti.push({
            x: Math.random() * w,
            y: -Math.random() * h * 0.45,
            vx: (Math.random() - 0.5) * 3.2,
            vy: Math.random() * 2.4 + 2.0,
            size: Math.random() * 6 + 4,
            color: colors[Math.floor(Math.random() * colors.length)],
            rotation: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.18
        });
    }
}

function updateAndDrawConfetti(w, h) {
    let stillActive = false;
    confetti.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.035;
        p.rotation += p.rotSpeed;

        if (p.y < h + 24) stillActive = true;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx.restore();
    });

    if (!stillActive) confetti = [];
}

function showWinOverlay() {
    const overlay = document.getElementById('win-overlay');
    if (!overlay) return;
    const ws = document.getElementById('win-score');
    const wt = document.getElementById('win-time');
    const wm = document.getElementById('win-moves');
    const wb = document.getElementById('win-best-time');
    const summary = document.getElementById('win-summary');

    if (ws) ws.textContent = formatScore(score);
    if (wt) wt.textContent = formatTime(elapsedSeconds);
    if (wm) wm.textContent = String(moves);
    const bestT = readInt(STATS_KEYS.bestTime, 0);
    if (wb) wb.textContent = bestT > 0 ? formatTime(bestT) : formatTime(elapsedSeconds);
    if (summary) summary.textContent = `Completed in ${moves} moves (${drawCount === 3 ? 'Draw 3' : 'Draw 1'}${vegasMode ? ' · Vegas' : ''}).`;

    overlay.classList.add('active');
    overlay.setAttribute('aria-hidden', 'false');
}

function hideWinOverlay() {
    const overlay = document.getElementById('win-overlay');
    if (!overlay) return;
    overlay.classList.remove('active');
    overlay.setAttribute('aria-hidden', 'true');
}

// ---- Stock Draw & Recycle ----
function drawFromStock(silent = false) {
    if (autoCompleting && !silent) return false;
    startTimerIfNeeded();
    activeHint = null;

    if (stock.length > 0) {
        const count = Math.min(drawCount, stock.length);
        for (let i = 0; i < count; i++) {
            const card = stock.pop();
            card.faceUp = true;
            waste.push(card);
        }
        moves++;
        if (!silent) sfx('card');
        saveState();
        requestRender();
        return true;
    }

    if (waste.length > 0) {
        const maxPasses = vegasMode ? (drawCount === 1 ? 1 : 3) : Infinity;
        if (stockPasses + 1 >= maxPasses) {
            if (!silent) {
                sfx('hit');
                notify('No stock passes left in Vegas mode', 'fa-ban');
            }
            return false;
        }
        while (waste.length > 0) {
            const card = waste.pop();
            card.faceUp = false;
            stock.push(card);
        }
        stockPasses++;
        moves++;
        if (!vegasMode && (drawCount === 1 || stockPasses > 3)) {
            addScore(-20);
        }
        if (!silent) sfx('card');
        saveState();
        requestRender();
        return true;
    }
    return false;
}

// ---- Pointer Handling ----
function handlePointerDown(x, y) {
    if (autoCompleting || gameWon) return;
    mouseX = x;
    mouseY = y;
    dragMoved = false;

    const stockX = LEFT_MARGIN;
    const stockY = TOP_MARGIN;
    if (x >= stockX && x <= stockX + CARD_WIDTH && y >= stockY && y <= stockY + CARD_HEIGHT) {
        drawFromStock(false);
        return;
    }

    const hit = getCardAt(x, y);
    if (hit) {
        activeHint = null;
        isDragging = true;
        draggedCards = hit.cards;
        dragSource = hit;

        const firstCard = draggedCards[0];
        dragOffsetX = x - firstCard.x;
        dragOffsetY = y - firstCard.y;
        requestRender();
    }
}

function handlePointerMove(x, y) {
    if (isDragging) {
        const dx = x - mouseX;
        const dy = y - mouseY;
        if (Math.abs(dx) > 2 || Math.abs(dy) > 2) dragMoved = true;
        requestRender();
    }
    mouseX = x;
    mouseY = y;
}

function handlePointerUp() {
    if (!isDragging) return;

    const dropX = mouseX;
    const dropY = mouseY;
    // Check overlap around center of dragged card as well as pointer position for forgiving touch drops
    const firstCard = draggedCards[0];
    const centerX = (mouseX - dragOffsetX) + CARD_WIDTH * 0.5;
    const centerY = (mouseY - dragOffsetY) + CARD_HEIGHT * 0.5;
    let moved = false;

    if (draggedCards.length === 1) {
        for (let i = 0; i < 4; i++) {
            const xPos = LEFT_MARGIN + (i + 3) * (CARD_WIDTH + COLUMN_SPACING);
            const yPos = TOP_MARGIN;
            const inRect = (px, py) => px >= xPos && px <= xPos + CARD_WIDTH && py >= yPos && py <= yPos + CARD_HEIGHT;
            if (inRect(dropX, dropY) || inRect(centerX, centerY)) {
                if (canDropOnFoundation(firstCard, i)) {
                    startTimerIfNeeded();
                    removeFromSource(dragSource);
                    foundations[i].push(firstCard);
                    if (dragSource.type !== 'foundation') {
                        addScore(vegasMode ? 5 : 10);
                    }
                    sfx('score');
                    moved = true;
                    break;
                }
            }
        }
    }

    if (!moved) {
        for (let i = 0; i < 7; i++) {
            const xPos = LEFT_MARGIN + i * (CARD_WIDTH + COLUMN_SPACING);
            const col = tableau[i];
            const stackBottom = tableauStackHeight(i);
            const yPos = col.length === 0 ? (TOP_MARGIN + CARD_HEIGHT + TABLEAU_GAP) : (stackBottom - CARD_HEIGHT);
            const dropZoneBottom = stackBottom + Math.max(70, CARD_HEIGHT * 0.7);

            const inCol = (px, py) => px >= xPos - COLUMN_SPACING * 0.35 && px <= xPos + CARD_WIDTH + COLUMN_SPACING * 0.35 && py >= yPos - 12 && py <= dropZoneBottom;
            if (inCol(dropX, dropY) || inCol(centerX, centerY)) {
                if (canDropOnTableau(firstCard, i)) {
                    if (dragSource.type === 'tableau' && dragSource.colIndex === i) break;
                    startTimerIfNeeded();
                    removeFromSource(dragSource);
                    draggedCards.forEach(c => tableau[i].push(c));
                    if (dragSource.type === 'waste' && !vegasMode) addScore(5);
                    else if (dragSource.type === 'foundation') addScore(vegasMode ? -5 : -15);
                    sfx('card');
                    moved = true;
                    break;
                }
            }
        }
    }

    if (moved) {
        moves++;
        if (dragSource.type === 'tableau') {
            flipRevealedTableauCard(dragSource.colIndex);
        }
        saveState();
    }

    isDragging = false;
    draggedCards = null;
    dragSource = null;
    requestRender();
}

// ---- Input Event Listeners ----
canvas.addEventListener('mousedown', e => {
    const rect = canvas.getBoundingClientRect();
    handlePointerDown(e.clientX - rect.left, e.clientY - rect.top);
});

window.addEventListener('mousemove', e => {
    const rect = canvas.getBoundingClientRect();
    handlePointerMove(e.clientX - rect.left, e.clientY - rect.top);
});

window.addEventListener('mouseup', () => handlePointerUp());

canvas.addEventListener('touchstart', e => {
    if (e.touches.length !== 1) return;
    const rect = canvas.getBoundingClientRect();
    const touch = e.touches[0];
    const x = touch.clientX - rect.left;
    const y = touch.clientY - rect.top;
    if (!checkDoubleTap(x, y)) {
        handlePointerDown(x, y);
    }
    e.preventDefault();
}, { passive: false });

canvas.addEventListener('touchmove', e => {
    if (e.touches.length !== 1) return;
    const rect = canvas.getBoundingClientRect();
    const touch = e.touches[0];
    handlePointerMove(touch.clientX - rect.left, touch.clientY - rect.top);
    if (isDragging) e.preventDefault();
}, { passive: false });

canvas.addEventListener('touchend', e => {
    handlePointerUp();
    e.preventDefault();
}, { passive: false });

canvas.addEventListener('touchcancel', () => {
    isDragging = false;
    draggedCards = null;
    dragSource = null;
    requestRender();
});

canvas.addEventListener('dblclick', e => {
    const rect = canvas.getBoundingClientRect();
    const hit = getCardAt(e.clientX - rect.left, e.clientY - rect.top);
    if (hit) tryAutoFoundation(hit);
});

let lastTapTime = 0;
let lastTapX = 0;
let lastTapY = 0;
function checkDoubleTap(x, y) {
    const now = Date.now();
    const dist = Math.hypot(x - lastTapX, y - lastTapY);
    if (now - lastTapTime < 320 && dist < 30) {
        const hit = getCardAt(x, y);
        lastTapTime = 0;
        if (hit && tryAutoFoundation(hit)) return true;
        return false;
    }
    lastTapTime = now;
    lastTapX = x;
    lastTapY = y;
    return false;
}

// ---- Modals & Controls ----
function openModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add('active');
    el.setAttribute('aria-hidden', 'false');
    sfx('open');
}

function closeModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove('active');
    el.setAttribute('aria-hidden', 'true');
    sfx('close');
}

function refreshStatsModal() {
    const wEl = document.getElementById('stat-wins');
    const gEl = document.getElementById('stat-games');
    const btEl = document.getElementById('stat-best-time');
    const bsEl = document.getElementById('stat-best-score');
    if (wEl) wEl.textContent = String(readInt(STATS_KEYS.wins));
    if (gEl) gEl.textContent = String(readInt(STATS_KEYS.games));
    const bt = readInt(STATS_KEYS.bestTime);
    if (btEl) btEl.textContent = bt > 0 ? formatTime(bt) : '—';
    if (bsEl) bsEl.textContent = String(readInt(STATS_KEYS.bestScore));
}

document.getElementById('new-game').addEventListener('click', () => {
    if (window.CGMP && CGMP.isActive()) {
        notify('Locked during multiplayer race', 'fa-lock');
        return;
    }
    sfx('click');
    initGame();
});
document.getElementById('undo-btn').addEventListener('click', undo);
document.getElementById('hint-btn').addEventListener('click', triggerHint);
document.getElementById('auto-complete-btn').addEventListener('click', startAutoComplete);

document.getElementById('draw1-btn').addEventListener('click', () => {
    if (window.CGMP && CGMP.isActive()) {
        notify('Draw mode locked during multiplayer', 'fa-lock');
        return;
    }
    if (drawCount === 1) return;
    drawCount = 1;
    sfx('click');
    notify('Draw 1 mode', 'fa-layer-group');
    initGame();
});

document.getElementById('draw3-btn').addEventListener('click', () => {
    if (window.CGMP && CGMP.isActive()) {
        notify('Draw mode locked during multiplayer', 'fa-lock');
        return;
    }
    if (drawCount === 3) return;
    drawCount = 3;
    sfx('click');
    notify('Draw 3 mode', 'fa-layer-group');
    initGame();
});

document.getElementById('vegas-btn').addEventListener('click', () => {
    if (window.CGMP && CGMP.isActive()) {
        notify('Scoring mode locked during multiplayer', 'fa-lock');
        return;
    }
    vegasMode = !vegasMode;
    sfx('click');
    notify(vegasMode ? 'Vegas Scoring ON (-$52 buy-in)' : 'Standard Scoring ON', 'fa-coins');
    initGame();
});

document.getElementById('win-new-game').addEventListener('click', () => {
    sfx('click');
    initGame();
});
document.getElementById('win-close-btn').addEventListener('click', () => closeModal('win-overlay'));

document.getElementById('stats-close-btn').addEventListener('click', () => closeModal('stats-overlay'));
document.getElementById('stats-reset-btn').addEventListener('click', () => {
    Object.values(STATS_KEYS).forEach(k => writeVal(k, 0));
    refreshStatsModal();
    sfx('click');
    notify('Solitaire stats reset');
});
document.getElementById('help-close-btn').addEventListener('click', () => closeModal('help-overlay'));

['win-overlay', 'stats-overlay', 'help-overlay'].forEach(id => {
    const overlay = document.getElementById(id);
    if (overlay) {
        overlay.addEventListener('click', e => {
            if (e.target === overlay) closeModal(id);
        });
    }
});

// Keyboard shortcuts
window.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
        closeModal('help-overlay');
        closeModal('stats-overlay');
        closeModal('win-overlay');
        return;
    }
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (document.querySelector('.cg-overlay.active')) return;
    const k = e.key.toLowerCase();
    if (k === 'z') {
        e.preventDefault();
        undo();
    } else if (k === 'h') {
        e.preventDefault();
        triggerHint();
    } else if (k === 'n') {
        if (window.CGMP && CGMP.isActive()) return;
        e.preventDefault();
        sfx('click');
        initGame();
    } else if (e.code === 'Space') {
        e.preventDefault();
        drawFromStock(false);
    }
});

// ---- CG Shell Mount & Theme Subscription ----
if (window.CG) {
    CG.mountActions({
        container: '#topbar-actions',
        extraButtons: [
            {
                id: 'sol-stats-btn',
                title: 'Stats',
                iconHtml: '<i class="fa-solid fa-chart-simple"></i>',
                onClick: () => {
                    refreshStatsModal();
                    openModal('stats-overlay');
                }
            },
            {
                id: 'sol-help-btn',
                title: 'How to Play',
                iconHtml: '<i class="fa-regular fa-circle-question"></i>',
                onClick: () => openModal('help-overlay')
            }
        ]
    });

    CG.onThemeChange(() => {
        feltPatternCanvas = null;
        computeLayout();
        generateCardCache();
        requestRender();
    });
}

// ---- Boot ----
document.fonts.ready.then(() => {
    resize();
    initGame();
});

// ---- Multiplayer Adapter (2-4P Same-Deck Race + Co-op Combined Foundations) ----
function mpSolCountFoundations() {
    return foundations.reduce((sum, f) => sum + f.length, 0);
}

function mpSolTeamCards() {
    let total = mpSolCountFoundations();
    const list = Object.values(mpSol.peers);
    for (let i = 0; i < list.length; i++) total += list[i].cards || 0;
    return total;
}

function mpSolRows() {
    const players = CGMP.getPlayers();
    const myId = CGMP.getLocalId();
    const myCards = mpSolCountFoundations();
    return players.all.map(p => {
        if (p.id === myId) return { id: p.id, name: p.name, cards: myCards, score };
        const pr = mpSol.peers[p.id];
        return { id: p.id, name: p.name, cards: pr ? pr.cards : 0, score: pr ? pr.score : 0 };
    });
}

function mpSolRefreshHud() {
    if (!window.CGMP || !CGMP.isActive()) return;
    const players = CGMP.getPlayers();
    const myCards = mpSolCountFoundations();
    const rows = mpSolRows();

    if (rows.length > 2) {
        const stRows = rows.map(r => ({
            id: r.id,
            name: r.name,
            value: `${r.cards}/52`,
            active: r.id === CGMP.getLocalId()
        }));
        const status = mpSol.mode === 'coop'
            ? `Team ${mpSolTeamCards()}/${mpSol.coopTarget}`
            : 'Same-Deck Race';
        CGMP.setStandings(stRows, status);
        return;
    }

    const firstPeer = Object.values(mpSol.peers)[0] || { cards: 0, score: 0 };
    if (mpSol.mode === '1v1') {
        CGMP.setHud({
            localLabel: players.local.name,
            localValue: `${myCards}/52 (${score})`,
            peerLabel: players.peer ? players.peer.name : 'Rival',
            peerValue: `${firstPeer.cards}/52 (${firstPeer.score})`,
            status: 'Same-Deck Klondike Race'
        });
    } else {
        CGMP.setHud({
            localLabel: 'Team Cards',
            localValue: `${myCards + firstPeer.cards}/${mpSol.coopTarget}`,
            peerLabel: players.peer ? players.peer.name : 'Partner',
            peerValue: `${firstPeer.cards} stacked`,
            status: 'Stack combined foundation cards!'
        });
    }
}

function mpSolSyncProgress() {
    if (mpSol.ended) return;
    const myCards = mpSolCountFoundations();
    const players = CGMP.getPlayers();
    CGMP.send('progress', { cards: myCards, score, won: myCards === 52, time: elapsedSeconds, name: players.local.name });
    mpSolRefreshHud();
    if (mpSol.mode === '1v1' && myCards === 52) {
        mpSol.ended = true;
        closeModal('win-overlay');
        CGMP.showResult({
            outcome: 'win',
            title: 'You Won the Solitaire Race!',
            subtitle: `Cleared all 52 cards in ${formatTime(elapsedSeconds)}`,
            stats: mpSolRows().map(r => ({ label: r.name, value: `${r.cards}/52 (${r.score})` }))
        });
    } else if (mpSol.mode === 'coop' && mpSolTeamCards() >= mpSol.coopTarget) {
        mpSol.ended = true;
        const total = mpSolTeamCards();
        CGMP.send('coop_win', { total, time: elapsedSeconds });
        CGMP.showResult({
            outcome: 'coop-win',
            title: 'Co-op Foundation Goal Cleared!',
            subtitle: `Team stacked ${total}/${mpSol.coopTarget} cards in ${formatTime(elapsedSeconds)}`,
            stats: mpSolRows().map(r => ({ label: r.name, value: `${r.cards} cards` }))
        });
    }
}

if (window.CGMP) {
    CGMP.register({
        id: 'solitaire',
        name: 'Solitaire',
        href: 'games/solitaire.html',
        mountTarget: '#topbar-actions',
        maxPlayers: 4,
        modes: [
            { id: '1v1', label: '2–4P Same-Deck Race', desc: 'Identical seeded Klondike shuffle — first to 52 foundation cards wins' },
            { id: 'coop', label: '2–4P Co-op Stack', desc: 'Race together to stack combined foundation cards across all tables' }
        ],
        options: [
            { id: 'draw', label: 'Draw Mode', choices: [
                { value: '1', label: 'Draw 1' },
                { value: '3', label: 'Draw 3' }
            ], default: '1' }
        ],
        onStart(ctx) {
            mpSol.mode = ctx.mode;
            mpSol.rng = CGMP.createRng(ctx.seed);
            mpSol.peers = {};
            ctx.players.forEach(pl => {
                if (pl.id !== ctx.localId) {
                    mpSol.peers[pl.id] = { id: pl.id, name: pl.name, index: pl.index, cards: 0, score: 0 };
                }
            });
            mpSol.coopTarget = 26 * ctx.playerCount;
            mpSol.ended = false;
            drawCount = ctx.options.draw === '3' ? 3 : 1;
            vegasMode = false;
            initGame();
            mpSolRefreshHud();
        },
        onMessage(type, payload, ctx, fromPeerId) {
            if (type === 'progress' && payload && fromPeerId) {
                const pr = mpSol.peers[fromPeerId];
                if (pr) {
                    pr.cards = payload.cards || 0;
                    pr.score = payload.score || 0;
                }
                mpSolRefreshHud();
                if (mpSol.mode === '1v1' && payload.won && !mpSol.ended) {
                    mpSol.ended = true;
                    const winnerName = payload.name || (pr ? pr.name : 'Rival');
                    CGMP.showResult({
                        outcome: 'loss',
                        title: `${winnerName} Finished First!`,
                        subtitle: `Completed in ${formatTime(payload.time || 0)}`,
                        stats: mpSolRows().map(r => ({ label: r.name, value: `${r.cards}/52 (${r.score})` }))
                    });
                } else if (mpSol.mode === 'coop' && mpSolTeamCards() >= mpSol.coopTarget && !mpSol.ended) {
                    mpSolSyncProgress();
                }
            } else if (type === 'coop_win' && !mpSol.ended) {
                mpSol.ended = true;
                CGMP.showResult({
                    outcome: 'coop-win',
                    title: 'Co-op Foundation Goal Cleared!',
                    subtitle: `Team stacked ${payload.total || mpSol.coopTarget} cards`,
                    stats: mpSolRows().map(r => ({ label: r.name, value: `${r.cards} cards` }))
                });
            }
        },
        onExit() {
            mpSol.rng = null;
            mpSol.peers = {};
            mpSol.ended = false;
            initGame();
        }
    });
}
