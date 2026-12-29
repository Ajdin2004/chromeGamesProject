// =============================================================================
// TEXAS HOLD'EM POKER — Fullscreen CG Shell Edition
// =============================================================================
'use strict';

const canvas = (typeof document !== 'undefined') ? document.getElementById('gameCanvas') : null;
const ctx = canvas ? canvas.getContext('2d') : null;

// ---------------------------------------------------------------------------
// Theme & CG Helpers
// ---------------------------------------------------------------------------
const TABLE_PALETTES = {
    stars: {
        railOuter: '#142033',
        railBorder: 'rgba(190, 215, 242, 0.25)',
        feltCenter: '#14444a',
        feltMid: '#0d2e35',
        feltEdge: '#071b22',
        panelBg: 'rgba(10, 18, 30, 0.80)',
        panelBorder: 'rgba(190, 215, 242, 0.20)',
        textMain: '#eef3f8',
        textMuted: '#a2afc0',
        cardFace: '#ffffff',
        cardBorder: '#cbd5e1',
        cardBack: '#142544',
        potText: '#facc15',
        suitWatermark: 'rgba(255, 255, 255, 0.05)'
    },
    charcoal: {
        railOuter: '#1e1e24',
        railBorder: 'rgba(255, 255, 255, 0.16)',
        feltCenter: '#184237',
        feltMid: '#102e26',
        feltEdge: '#091b16',
        panelBg: 'rgba(16, 16, 18, 0.84)',
        panelBorder: 'rgba(255, 255, 255, 0.16)',
        textMain: '#f2f0eb',
        textMuted: '#9f9c95',
        cardFace: '#f8f7f3',
        cardBorder: '#d4d1c9',
        cardBack: '#1d2430',
        potText: '#facc15',
        suitWatermark: 'rgba(255, 255, 255, 0.05)'
    },
    oled: {
        railOuter: '#141418',
        railBorder: 'rgba(255, 255, 255, 0.18)',
        feltCenter: '#10352a',
        feltMid: '#09221b',
        feltEdge: '#030d0a',
        panelBg: 'rgba(6, 6, 7, 0.88)',
        panelBorder: 'rgba(255, 255, 255, 0.18)',
        textMain: '#f5f4f0',
        textMuted: '#85837d',
        cardFace: '#ffffff',
        cardBorder: '#d4d4d8',
        cardBack: '#111827',
        potText: '#facc15',
        suitWatermark: 'rgba(255, 255, 255, 0.05)'
    },
    slate: {
        railOuter: '#272d37',
        railBorder: 'rgba(255, 255, 255, 0.18)',
        feltCenter: '#1e4a47',
        feltMid: '#163736',
        feltEdge: '#0e2425',
        panelBg: 'rgba(34, 39, 48, 0.84)',
        panelBorder: 'rgba(255, 255, 255, 0.18)',
        textMain: '#ecece8',
        textMuted: '#a8a6a0',
        cardFace: '#f8f8f6',
        cardBorder: '#cbd5e1',
        cardBack: '#243447',
        potText: '#fde047',
        suitWatermark: 'rgba(255, 255, 255, 0.05)'
    },
    editorial: {
        railOuter: '#1c1d1f',
        railBorder: 'rgba(28, 29, 31, 0.45)',
        feltCenter: '#2e6a4b',
        feltMid: '#215038',
        feltEdge: '#153826',
        panelBg: 'rgba(255, 255, 255, 0.92)',
        panelBorder: '#1c1d1f',
        textMain: '#17181a',
        textMuted: '#57595d',
        cardFace: '#ffffff',
        cardBorder: '#1c1d1f',
        cardBack: '#1e293b',
        potText: '#b45309',
        suitWatermark: 'rgba(23, 24, 26, 0.06)'
    },
    sepia: {
        railOuter: '#5b462c',
        railBorder: 'rgba(70, 55, 30, 0.45)',
        feltCenter: '#48603c',
        feltMid: '#374b2e',
        feltEdge: '#273620',
        panelBg: 'rgba(240, 230, 205, 0.92)',
        panelBorder: '#8c7a56',
        textMain: '#2b2418',
        textMuted: '#6f6350',
        cardFace: '#fcf8ee',
        cardBorder: '#8c7a56',
        cardBack: '#4a3525',
        potText: '#92400e',
        suitWatermark: 'rgba(43, 36, 24, 0.06)'
    },
    grain: {
        railOuter: '#3a3426',
        railBorder: 'rgba(58, 52, 38, 0.45)',
        feltCenter: '#335d46',
        feltMid: '#264836',
        feltEdge: '#193326',
        panelBg: 'rgba(253, 250, 242, 0.92)',
        panelBorder: '#3a3426',
        textMain: '#262219',
        textMuted: '#6b6352',
        cardFace: '#fdfaf2',
        cardBorder: '#3a3426',
        cardBack: '#2c3d34',
        potText: '#a16207',
        suitWatermark: 'rgba(38, 34, 25, 0.06)'
    }
};

function getTheme() {
    if (typeof window !== 'undefined' && window.CG && typeof window.CG.getTheme === 'function') {
        return window.CG.getTheme();
    }
    return { bg: 'stars', accent: '#e4572e', accentFg: '#ffffff', radius: 'sharp', motion: 'on', isLight: false };
}

function getTablePalette() {
    const t = getTheme();
    return TABLE_PALETTES[t.bg] || TABLE_PALETTES.stars;
}

function playSfx(type, opts) {
    if (typeof window !== 'undefined' && window.CG && typeof window.CG.sfx === 'function') {
        window.CG.sfx(type, opts);
    }
}

function showToast(msg, icon) {
    if (typeof window !== 'undefined' && window.CG && typeof window.CG.toast === 'function') {
        window.CG.toast(msg, icon);
    }
}

// ---------------------------------------------------------------------------
// Cards & Deck
// ---------------------------------------------------------------------------
const SUITS = ['hearts', 'diamonds', 'clubs', 'spades'];
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const COLORS = { hearts: '#dc2626', diamonds: '#dc2626', clubs: '#18181b', spades: '#18181b' };
const SUIT_ICONS = { hearts: '♥', diamonds: '♦', clubs: '♣', spades: '♠' };

class Card {
    constructor(suit, rank) {
        this.suit = suit;
        this.rank = rank;
        this.faceUp = false;
        this.x = 0; this.y = 0;
        this.tx = 0; this.ty = 0;
        this.flipStart = -1;
        this.flipDur = 400;
    }
    get color() { return COLORS[this.suit]; }
    get rankValue() { return RANKS.indexOf(this.rank) + 2; }
    key() { return this.suit + ':' + this.rank; }

    draw(x, y, opts = {}) {
        if (!ctx) return;
        const pal = getTablePalette();
        const theme = getTheme();
        const scale = opts.scale || 1;
        const w = CARD_WIDTH * scale;
        const h = CARD_HEIGHT * scale;
        const r = CARD_RADIUS * scale;
        const glow = opts.glow || false;
        const dim = opts.dim || false;

        let faceUp = this.faceUp;
        let sx = 1;
        if (opts.flipT !== undefined && opts.flipT >= 0 && theme.motion === 'on') {
            faceUp = opts.flipT < 0.5 ? !this.faceUp : this.faceUp;
            sx = Math.max(0.05, Math.abs(Math.cos(opts.flipT * Math.PI)));
        }

        ctx.save();
        ctx.translate(x, y);
        ctx.scale(sx, 1);
        ctx.translate(-w / 2, -h / 2);

        ctx.shadowColor = glow ? theme.accent : 'rgba(0,0,0,0.34)';
        ctx.shadowBlur = glow ? (theme.motion === 'on' ? 16 : 0) : 6;
        ctx.shadowOffsetX = 1.5;
        ctx.shadowOffsetY = 2.5;

        ctx.fillStyle = faceUp ? pal.cardFace : pal.cardBack;
        ctx.beginPath();
        ctx.roundRect(0, 0, w, h, r);
        ctx.fill();

        if (glow) {
            ctx.shadowBlur = 0;
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 3;
            ctx.stroke();
        }

        if (!faceUp) {
            ctx.shadowBlur = 0;
            ctx.strokeStyle = 'rgba(255,255,255,0.22)';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            const inset = Math.max(3, w * 0.1);
            ctx.fillStyle = 'rgba(255,255,255,0.06)';
            ctx.beginPath();
            ctx.roundRect(inset, inset, w - inset * 2, h - inset * 2, Math.max(2, r - 2));
            ctx.fill();

            ctx.strokeStyle = theme.accent;
            ctx.globalAlpha = 0.72;
            ctx.lineWidth = 1.4;
            ctx.stroke();

            ctx.fillStyle = theme.accent;
            ctx.beginPath();
            ctx.moveTo(w * 0.5, h * 0.30);
            ctx.lineTo(w * 0.64, h * 0.50);
            ctx.lineTo(w * 0.5, h * 0.70);
            ctx.lineTo(w * 0.36, h * 0.50);
            ctx.closePath();
            ctx.fill();
            ctx.globalAlpha = 1;
        } else {
            ctx.shadowBlur = 0;
            if (!glow) {
                ctx.strokeStyle = pal.cardBorder;
                ctx.lineWidth = 1;
                ctx.stroke();
            }

            const rankFont = Math.max(9, w * 0.22);
            const smallSuitFont = Math.max(8, w * 0.19);
            const bigSuitFont = Math.max(16, w * 0.46);

            ctx.fillStyle = this.color;
            ctx.globalAlpha = dim ? 0.45 : 1;
            ctx.font = `800 ${rankFont}px Inter, sans-serif`;
            ctx.textAlign = 'left';
            ctx.fillText(this.rank, w * 0.1, h * 0.195);

            ctx.font = `${smallSuitFont}px serif`;
            ctx.fillText(SUIT_ICONS[this.suit], w * 0.1, h * 0.345);

            ctx.font = `${bigSuitFont}px serif`;
            ctx.textAlign = 'center';
            ctx.fillText(SUIT_ICONS[this.suit], w / 2, h * 0.54 + bigSuitFont * 0.32);
            ctx.globalAlpha = 1;
        }
        ctx.restore();
    }
}

// ---------------------------------------------------------------------------
// Hand evaluation — best 5 of N (5, 6, or 7 cards)
// ---------------------------------------------------------------------------
function compareEval(a, b) {
    if (a.rank !== b.rank) return a.rank - b.rank;
    for (let i = 0; i < Math.min(a.tiebreakers.length, b.tiebreakers.length); i++) {
        if (a.tiebreakers[i] !== b.tiebreakers[i]) return a.tiebreakers[i] - b.tiebreakers[i];
    }
    return 0;
}

function straightHigh5(uniqDesc) {
    if (uniqDesc.length < 5) return 0;
    if (uniqDesc.includes(14) && uniqDesc.includes(2) && uniqDesc.includes(3) && uniqDesc.includes(4) && uniqDesc.includes(5)) return 5;
    for (let i = 0; i <= uniqDesc.length - 5; i++) {
        if (uniqDesc[i] - uniqDesc[i + 4] === 4) return uniqDesc[i];
    }
    return 0;
}

function evaluate5(cards) {
    const vals = cards.map(c => c.rankValue).sort((a, b) => b - a);
    const cnt = {};
    vals.forEach(v => cnt[v] = (cnt[v] || 0) + 1);
    const uniq = Object.keys(cnt).map(Number).sort((a, b) => b - a);
    const flush = cards.length >= 5 && cards.every(c => c.suit === cards[0].suit);
    const sh = flush ? straightHigh5(uniq) : 0;

    if (sh) {
        return { rank: sh === 14 ? 9 : 8, tiebreakers: [sh], cards };
    }
    const four = uniq.find(v => cnt[v] === 4);
    if (four !== undefined) {
        return { rank: 7, tiebreakers: [four, ...uniq.filter(v => v !== four)], cards };
    }
    const three = uniq.find(v => cnt[v] === 3);
    const pair1 = uniq.find(v => cnt[v] === 2);
    if (three !== undefined && pair1 !== undefined) {
        return { rank: 6, tiebreakers: [three, pair1], cards };
    }
    if (flush) {
        return { rank: 5, tiebreakers: vals, cards };
    }
    const sh2 = straightHigh5(uniq);
    if (sh2) {
        return { rank: 4, tiebreakers: [sh2], cards };
    }
    if (three !== undefined) {
        return { rank: 3, tiebreakers: [three, ...uniq.filter(v => v !== three)], cards };
    }
    const pairs = uniq.filter(v => cnt[v] === 2);
    if (pairs.length === 2) {
        const kick = uniq.find(v => cnt[v] === 1);
        return { rank: 2, tiebreakers: [pairs[0], pairs[1], kick], cards };
    }
    if (pairs.length === 1) {
        return { rank: 1, tiebreakers: [pairs[0], ...uniq.filter(v => v !== pairs[0])], cards };
    }
    return { rank: 0, tiebreakers: vals, cards };
}

function evaluateCards(cards) {
    if (cards.length < 5) return evaluate5(cards);
    if (cards.length === 5) return evaluate5(cards);
    const n = cards.length;
    let best = null;
    for (let a = 0; a < n - 4; a++)
        for (let b = a + 1; b < n - 3; b++)
            for (let c = b + 1; c < n - 2; c++)
                for (let d = c + 1; d < n - 1; d++)
                    for (let e = d + 1; e < n; e++) {
                        const combo = [cards[a], cards[b], cards[c], cards[d], cards[e]];
                        const ev = evaluate5(combo);
                        if (!best || compareEval(ev, best) > 0) best = ev;
                    }
    return best;
}

const RANK_LABEL = { 14: 'A', 13: 'K', 12: 'Q', 11: 'J', 10: '10', 9: '9', 8: '8', 7: '7', 6: '6', 5: '5', 4: '4', 3: '3', 2: '2' };
const RANK_PLURAL = { 14: 'Aces', 13: 'Kings', 12: 'Queens', 11: 'Jacks', 10: 'Tens', 9: 'Nines', 8: 'Eights', 7: 'Sevens', 6: 'Sixes', 5: 'Fives', 4: 'Fours', 3: 'Threes', 2: 'Twos' };

function handLabel(ev) {
    if (!ev) return 'High Card';
    switch (ev.rank) {
        case 9: return 'Royal Flush';
        case 8: return `Straight Flush, ${RANK_LABEL[ev.tiebreakers[0]]} high`;
        case 7: return `Four of a Kind, ${RANK_PLURAL[ev.tiebreakers[0]]}`;
        case 6: return `Full House, ${RANK_PLURAL[ev.tiebreakers[0]]} full of ${RANK_PLURAL[ev.tiebreakers[1]]}`;
        case 5: return `Flush, ${RANK_LABEL[ev.tiebreakers[0]]} high`;
        case 4: return `Straight, ${RANK_LABEL[ev.tiebreakers[0]]} high`;
        case 3: return `Three of a Kind, ${RANK_PLURAL[ev.tiebreakers[0]]}`;
        case 2: return `Two Pair, ${RANK_PLURAL[ev.tiebreakers[0]]} & ${RANK_PLURAL[ev.tiebreakers[1]]}`;
        case 1: return `Pair of ${RANK_PLURAL[ev.tiebreakers[0]]}`;
        default: return `High Card, ${RANK_LABEL[ev.tiebreakers[0]]}`;
    }
}

function getLiveHandSummary() {
    if (!seats[0] || seats[0].hand.length < 2) return { text: 'Waiting…', tier: 'neutral' };
    if (seats[0].folded) return { text: 'Folded', tier: 'neutral' };

    const hole = seats[0].hand;
    if (community.length === 0) {
        const v1 = hole[0].rankValue;
        const v2 = hole[1].rankValue;
        const hi = Math.max(v1, v2);
        const lo = Math.min(v1, v2);
        const suited = hole[0].suit === hole[1].suit;
        if (v1 === v2) {
            return {
                text: `Pocket ${RANK_PLURAL[v1]}`,
                tier: hi >= 10 ? 'strong' : 'draw'
            };
        }
        if (hi >= 12 && lo >= 10) {
            return { text: `${RANK_LABEL[hi]}-${RANK_LABEL[lo]}${suited ? 's' : ''} · Strong`, tier: 'strong' };
        }
        if (suited && Math.abs(v1 - v2) <= 2) {
            return { text: `${RANK_LABEL[hi]}-${RANK_LABEL[lo]}s · Suited Conn.`, tier: 'draw' };
        }
        if (suited) {
            return { text: `${RANK_LABEL[hi]}-${RANK_LABEL[lo]}s · Suited`, tier: 'neutral' };
        }
        return { text: `${RANK_LABEL[hi]}-${RANK_LABEL[lo]} High`, tier: 'neutral' };
    }

    const all = [...hole, ...community];
    const ev = evaluateCards(all);
    let label = handLabel(ev);
    let tier = ev.rank >= 2 ? 'strong' : (ev.rank === 1 ? 'draw' : 'neutral');

    // Check flush / straight draws on flop & turn
    if (community.length < 5 && ev.rank < 5) {
        const suitCounts = {};
        all.forEach(c => { suitCounts[c.suit] = (suitCounts[c.suit] || 0) + 1; });
        const hasFlushDraw = Object.values(suitCounts).some(n => n === 4);

        const uniq = [...new Set(all.map(c => c.rankValue))];
        if (uniq.includes(14)) uniq.push(1);
        uniq.sort((a, b) => a - b);
        let hasStraightDraw = false;
        for (let i = 0; i <= uniq.length - 4; i++) {
            if (uniq[i + 3] - uniq[i] <= 4) {
                hasStraightDraw = true;
                break;
            }
        }

        if (hasFlushDraw && ev.rank < 4) {
            label += ' · Flush Draw';
            if (tier === 'neutral') tier = 'draw';
        } else if (hasStraightDraw && ev.rank < 4) {
            label += ' · Straight Draw';
            if (tier === 'neutral') tier = 'draw';
        }
    }

    return { text: label, tier };
}

function updateHandStrengthBadge() {
    if (typeof document === 'undefined') return;
    const badge = document.getElementById('hand-strength-badge');
    if (!badge) return;
    const info = getLiveHandSummary();
    badge.textContent = info.text;
    badge.classList.remove('strong', 'draw');
    if (info.tier === 'strong') badge.classList.add('strong');
    else if (info.tier === 'draw') badge.classList.add('draw');
}

// ---------------------------------------------------------------------------
// Responsive Layout (100vw x 100dvh aware of corner HUDs & bottom bar)
// ---------------------------------------------------------------------------
let CARD_WIDTH = 70;
let CARD_HEIGHT = 100;
let CARD_RADIUS = 8;

function viewportSize() {
    if (!canvas) return { w: 800, h: 600 };
    const rect = canvas.getBoundingClientRect();
    return {
        w: Math.max(1, rect.width || window.innerWidth),
        h: Math.max(1, rect.height || window.innerHeight)
    };
}

function getSafeZones() {
    let topSafe = 54;
    let bottomSafe = 112;
    if (typeof document !== 'undefined') {
        const hudTl = document.getElementById('hud-tl');
        const topbar = document.getElementById('topbar-actions');
        const burger = document.getElementById('cg-mobile-burger');
        const ctrl = document.getElementById('poker-controls');
        if (hudTl) topSafe = Math.max(topSafe, hudTl.getBoundingClientRect().bottom + 8);
        if (topbar) topSafe = Math.max(topSafe, topbar.getBoundingClientRect().bottom + 8);
        if (burger) {
            const br = burger.getBoundingClientRect();
            if (br.height > 0) topSafe = Math.max(topSafe, br.bottom + 8);
        }
        if (ctrl) {
            const cr = ctrl.getBoundingClientRect();
            if (cr.height > 0) bottomSafe = Math.max(96, (window.innerHeight - cr.top) + 8);
        }
    }
    return { topSafe, bottomSafe };
}

function computeLayout() {
    if (!canvas) return;
    const { w, h } = viewportSize();
    const { topSafe, bottomSafe } = getSafeZones();
    const playH = Math.max(220, h - topSafe - bottomSafe);
    const portrait = h > w * 1.05;
    const veryShort = playH < 360;

    const communityCap = (w - 36 - 4 * 7) / 5;
    const widthCap = portrait ? w * 0.12 : w * 0.072;
    const heightCap = playH * (portrait ? 0.18 : 0.22);

    CARD_WIDTH = Math.max(32, Math.min(communityCap, widthCap, heightCap / 1.45, portrait ? 58 : 82));
    CARD_HEIGHT = CARD_WIDTH * 1.45;
    CARD_RADIUS = Math.max(4, CARD_WIDTH * 0.09);

    canvas.__pokerViewport = { w, h, portrait, veryShort, topSafe, bottomSafe, playH };
}

function resize() {
    if (!canvas) return;
    const container = document.getElementById('game-container');
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${rect.height}px`;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    computeLayout();
}

function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
}

function seatCardScale(seatIdx) {
    const v = canvas.__pokerViewport || viewportSize();
    if (seatIdx === 0) return v.portrait ? 1.05 : 1.08;
    return v.portrait ? 0.84 : 0.90;
}

function cardSizeForSeat(seatIdx) {
    const scale = seatCardScale(seatIdx);
    return { w: CARD_WIDTH * scale, h: CARD_HEIGHT * scale };
}

function layout() {
    const { w, h } = viewportSize();
    const zones = getSafeZones();
    const v = canvas.__pokerViewport || { portrait: h > w * 1.05, veryShort: false, ...zones };
    const portrait = v.portrait;
    const topSafe = v.topSafe ?? zones.topSafe;
    const bottomSafe = v.bottomSafe ?? zones.bottomSafe;
    const playTop = topSafe;
    const playBottom = h - bottomSafe;
    const playH = Math.max(220, playBottom - playTop);

    const playerCard = cardSizeForSeat(0);
    const aiCard = cardSizeForSeat(1);

    const left = Math.max(14, w * 0.035);
    const right = w - left;

    const aiPanelHeight = 58;
    const aiCardY = clamp(
        playTop + aiPanelHeight + 18 + aiCard.h * 0.5,
        playTop + 62,
        playTop + playH * 0.30
    );

    const playerCardY = clamp(
        playBottom - playerCard.h * 0.5 - 12,
        playTop + playH * 0.65,
        playBottom - playerCard.h * 0.52
    );

    const boardY = clamp(
        (aiCardY + playerCardY) * 0.50,
        aiCardY + aiCard.h * 0.5 + CARD_HEIGHT * 0.62,
        playerCardY - playerCard.h * 0.5 - CARD_HEIGHT * 0.58
    );

    const potY = clamp(boardY - CARD_HEIGHT * 0.84, aiCardY + aiCard.h * 0.45, boardY - CARD_HEIGHT * 0.55 - 24);

    const sideX = clamp(w * (portrait ? 0.19 : 0.17), aiCard.w * 0.72 + 12, w * 0.29);
    const centerX = w * 0.5;
    const sideRightX = w - sideX;

    return {
        w, h, portrait, playTop, playBottom, playH,
        left, right,
        AI_CARDS_Y: aiCardY,
        COMMUNITY_Y: boardY,
        POT_Y: potY,
        PLAYER_CARDS_Y: playerCardY,
        deck: { x: left + CARD_WIDTH * 0.4, y: boardY },
        pot: portrait
            ? { x: centerX, y: potY }
            : { x: w - Math.min(115, w * 0.14), y: playerCardY - 12 },
        community: { x: centerX, y: boardY },
        seats: [
            { x: centerX, y: playerCardY },
            { x: sideX, y: aiCardY },
            { x: centerX, y: aiCardY },
            { x: sideRightX, y: aiCardY }
        ]
    };
}

// ---------------------------------------------------------------------------
// Game state
// ---------------------------------------------------------------------------
const AI_PERSONALITIES = {
    Sage: { raiseAgg: 0.35, bluffFreq: 0.15, foldTight: 0.6 },
    Viper: { raiseAgg: 0.75, bluffFreq: 0.4, foldTight: 0.15 },
    Ace: { raiseAgg: 0.5, bluffFreq: 0.22, foldTight: 0.4 }
};

const BLIND_LEVELS = [
    [10, 20],
    [15, 30],
    [25, 50],
    [40, 80],
    [60, 120],
    [100, 200],
    [150, 300]
];

let seats = [];
let community = [];
let deck = [];
let pot = 0;
let displayPot = 0;
let currentBet = 0;
let actionQueue = [];
let dealerPos = 0;
let smallBlind = 10;
let bigBlind = 20;
let tableFormat = 'cash'; // 'cash' | 'tourney'
let tourneyHands = 0;
let handNumber = 0;
let mode = 'idle'; // idle | dealing | betting | street | showdown | payout | gameover
let phaseLabel = '';
let playerTurn = false;
let pendingAIPlayer = -1;
let aiThinkUntil = 0;
let streetUntil = 0;
let afterStreet = null;
let showdownUntil = 0;
let payoutUntil = 0;
let afterPayout = null;
let dealingT = 0;
let dealingCards = [];
let dealDurTotal = 0;
let winningKeys = [];
let winningEval = null;
let bestSeatIdx = -1;
let actionFeed = [];
let confetti = [];
let floatingChips = [];
let lastNow = typeof performance !== 'undefined' ? performance.now() : 0;
let resultShown = false;
let gameOverMsg = '';
let handHistory = [];

// ---------------------------------------------------------------------------
// 2-4P Multiplayer state (declared at top to avoid TDZ)
// ---------------------------------------------------------------------------
const mp = {
    active: false,
    mode: '1v1',
    isHost: false,
    localId: 'local',
    playerCount: 1,
    maxHands: 10,
    coopTarget: 3000,
    rng: null,
    ended: false,
    timers: [],
    soloBackup: null,
    privateHole: null, // { handId, cards: [{ suit, rank }] }
    table: null,       // latest public table snapshot
    host: null         // authoritative host state (never sent raw)
};

function makeSeat(name, isPlayer, personality) {
    return { name, isPlayer, personality, chips: 1000, bet: 0, totalBet: 0, folded: false, hand: [] };
}
function playerSeat() { return seats[0]; }
function activeActors() { return seats.map((s, i) => i).filter(i => !seats[i].folded && seats[i].chips > 0); }
function activeContenders() { return seats.map((s, i) => i).filter(i => !seats[i].folded); }

function createDeck() {
    deck = [];
    for (const suit of SUITS) for (const rank of RANKS) deck.push(new Card(suit, rank));
    for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }
}

function loadChips() {
    try {
        const v = parseInt(localStorage.getItem('poker_chips'), 10);
        if (Number.isFinite(v) && v >= 0) return v === 0 ? 0 : v;
    } catch (e) { /* ignore */ }
    return 1000;
}

function getBestChips() {
    try { return parseInt(localStorage.getItem('poker_best_chips'), 10) || 1000; } catch (e) { return 1000; }
}

function saveChips() {
    if (mp.active || (typeof window !== 'undefined' && window.CGMP && window.CGMP.isActive())) return;
    try { localStorage.setItem('poker_chips', String(playerSeat().chips)); } catch (e) { /* ignore */ }
}

function saveBestChips() {
    if (mp.active || (typeof window !== 'undefined' && window.CGMP && window.CGMP.isActive())) return;
    try {
        const best = parseInt(localStorage.getItem('poker_best_chips'), 10) || 0;
        if (playerSeat().chips > best) localStorage.setItem('poker_best_chips', String(playerSeat().chips));
    } catch (e) { /* ignore */ }
}

function updateTopHUD() {
    if (typeof document === 'undefined' || !seats[0]) return;
    const cEl = document.getElementById('hud-chips');
    const bEl = document.getElementById('hud-best');
    const blEl = document.getElementById('hud-blinds');
    const pEl = document.getElementById('hud-pot');
    const cashBtn = document.getElementById('mode-cash-btn');
    const tourBtn = document.getElementById('mode-tourney-btn');
    const rebuyHud = document.getElementById('rebuy-hud-btn');

    if (cEl) cEl.textContent = String(playerSeat().chips);
    if (bEl) bEl.textContent = mp.active ? String(getBestChips()) : String(Math.max(getBestChips(), playerSeat().chips));
    if (blEl) blEl.textContent = `${smallBlind}/${bigBlind}`;
    if (pEl) pEl.textContent = String(pot);
    if (cashBtn) {
        cashBtn.classList.toggle('active', !mp.active && tableFormat === 'cash');
        cashBtn.disabled = mp.active;
    }
    if (tourBtn) {
        tourBtn.classList.toggle('active', !mp.active && tableFormat === 'tourney');
        tourBtn.disabled = mp.active;
    }
    if (rebuyHud) {
        const canRebuy = !mp.active && tableFormat === 'cash' && playerSeat().chips <= 0 && mode !== 'dealing' && mode !== 'betting';
        rebuyHud.hidden = !canRebuy;
    }
}

function updateBlindsForFormat() {
    if (tableFormat === 'cash') {
        smallBlind = 10;
        bigBlind = 20;
    } else {
        const lvl = Math.min(BLIND_LEVELS.length - 1, Math.floor(tourneyHands / 4));
        const prevBB = bigBlind;
        smallBlind = BLIND_LEVELS[lvl][0];
        bigBlind = BLIND_LEVELS[lvl][1];
        if (bigBlind > prevBB && tourneyHands > 0) {
            showToast(`Blinds up! ${smallBlind}/${bigBlind}`, 'fa-arrow-trend-up');
        }
    }
}

function performRebuy() {
    playerSeat().chips = 1000;
    saveChips();
    hideOverlay();
    playSfx('powerup');
    showToast('Rebuy +1,000 chips', 'fa-coins');
    updateTopHUD();
    newHand();
}

// ---------------------------------------------------------------------------
// Game flow
// ---------------------------------------------------------------------------
function newHand() {
    if (mode === 'dealing' || mode === 'betting' || mode === 'street') return;

    if (playerSeat().chips <= 0) {
        if (tableFormat === 'cash') {
            performRebuy();
            return;
        }
        // Tournament reset
        seats.forEach(s => s.chips = 1000);
        tourneyHands = 0;
        saveChips();
    }

    // In cash mode, busted AI players auto-rebuy so table stays 4-handed
    if (tableFormat === 'cash') {
        seats.slice(1).forEach(s => {
            if (s.chips <= 0) s.chips = 1000;
        });
    }

    hideOverlay();
    createDeck();
    community = [];
    pot = 0; displayPot = 0; currentBet = 0;
    actionQueue = [];
    playerTurn = false;
    pendingAIPlayer = -1;
    afterStreet = null;
    afterPayout = null;
    winningKeys = []; winningEval = null; bestSeatIdx = -1;
    actionFeed = []; floatingChips = []; confetti = [];
    seats.forEach(s => { s.hand = []; s.bet = 0; s.totalBet = 0; s.folded = s.chips <= 0; });

    // Ensure dealer button sits on an eligible (non-busted) seat
    if (seats[dealerPos] && seats[dealerPos].folded) {
        for (let k = 1; k <= 4; k++) {
            const cand = (dealerPos + k) % 4;
            if (!seats[cand].folded) { dealerPos = cand; break; }
        }
    }

    handNumber++;
    if (tableFormat === 'tourney') {
        updateBlindsForFormat();
        tourneyHands++;
    } else {
        smallBlind = 10;
        bigBlind = 20;
    }

    phaseLabel = tableFormat === 'tourney' ? `Sit-n-Go · ${smallBlind}/${bigBlind}` : 'Preflop';
    dealHoleCards();
    mode = 'dealing';
    dealingT = 0;
    updateOverlay();
    updateTopHUD();
    updateHandStrengthBadge();
}

function dealHoleCards() {
    const L = layout();
    dealingCards = [];
    let delay = 0;
    for (let r = 0; r < 2; r++) {
        for (let i = 0; i < 4; i++) {
            if (seats[i].folded) continue;
            const card = deck.pop();
            card.faceUp = (i === 0);
            card.x = L.deck.x; card.y = L.deck.y;
            const tgt = seatCardPos(i, r);
            card.tx = tgt.x; card.ty = tgt.y;
            card.flipStart = -1;
            card.arrived = false;
            card.dealDelay = delay;
            card.dealDur = getTheme().motion === 'on' ? 480 : 10;
            seats[i].hand.push(card);
            dealingCards.push(card);
            playSfx('card');
            delay += getTheme().motion === 'on' ? 110 : 10;
        }
    }
    dealDurTotal = delay;
    logAction(`Hand #${handNumber} — dealing…`);
}

function seatCardPos(seatIdx, cardIdx) {
    const L = layout();
    const s = L.seats[seatIdx];
    const n = seats[seatIdx].hand.length || 2;
    const scale = seatCardScale(seatIdx);
    const spacing = seatIdx === 0
        ? CARD_WIDTH * scale + Math.max(6, CARD_WIDTH * 0.10)
        : CARD_WIDTH * scale * 0.62;
    return {
        x: s.x - ((n - 1) * spacing) / 2 + cardIdx * spacing,
        y: s.y
    };
}

function startBettingRound(firstToAct) {
    mode = 'betting';
    buildActionQueue(firstToAct);
    runTurn();
}

function buildActionQueue(firstToAct) {
    actionQueue = [];
    const active = activeActors();
    if (!active.length) return;
    let idx = active.indexOf(firstToAct);
    if (idx === -1) {
        for (let k = 1; k <= 4; k++) {
            const cand = (firstToAct + k) % 4;
            if (active.includes(cand)) { idx = active.indexOf(cand); break; }
        }
        if (idx === -1) idx = 0;
    }
    for (let i = 0; i < active.length; i++) actionQueue.push(active[(idx + i) % active.length]);
}

function runTurn() {
    if (mode !== 'betting') return;
    while (actionQueue.length > 0) {
        const idx = actionQueue[0];
        if (seats[idx].folded || seats[idx].chips <= 0) { actionQueue.shift(); continue; }
        // If only 1 player still has chips and already matches currentBet, run out remaining streets
        const actors = activeActors();
        if (actors.length === 1 && seats[actors[0]].bet >= currentBet) {
            actionQueue = [];
            break;
        }
        if (seats[idx].isPlayer) {
            playerTurn = true;
            updateButtons();
            return;
        }
        playerTurn = false;
        updateButtons();
        pendingAIPlayer = idx;
        aiThinkUntil = performance.now() + 450 + Math.random() * 550;
        return;
    }
    endBettingRound();
}

function advanceAfterAction(skipShift = false) {
    if (mode !== 'betting') return;
    updateTopHUD();
    const contenders = activeContenders();
    if (contenders.length === 1) {
        awardPot(contenders[0], 'everyone folded');
        return;
    }
    if (contenders.length === 0) return;
    if (!skipShift) actionQueue.shift();
    runTurn();
}

function endBettingRound() {
    if (mode !== 'betting') return;
    const contenders = activeContenders();
    if (contenders.length === 1) {
        awardPot(contenders[0], 'everyone folded');
        return;
    }
    seats.forEach(s => { s.bet = 0; });
    currentBet = 0;
    if (community.length === 0) {
        burnAndStreet(3, 'Flop');
    } else if (community.length === 3) {
        burnAndStreet(1, 'Turn');
    } else if (community.length === 4) {
        burnAndStreet(1, 'River');
    } else {
        startShowdown();
    }
}

function burnAndStreet(count, label) {
    mode = 'street';
    phaseLabel = label;
    deck.pop();
    playSfx('card');
    const L = layout();
    const spacing = CARD_WIDTH + Math.max(5, CARD_WIDTH * 0.10);
    const startX = L.community.x - ((community.length + count - 1) * spacing) / 2;
    community.forEach((c, i) => {
        c.tx = startX + i * spacing;
        c.ty = L.community.y;
    });
    for (let i = 0; i < count; i++) {
        const card = deck.pop();
        card.faceUp = true;
        card.x = L.deck.x; card.y = L.deck.y;
        const idx = community.length;
        card.tx = startX + idx * spacing;
        card.ty = L.community.y;
        card.flipStart = performance.now() + i * 200;
        card.flipDur = 360;
        card.arrived = true;
        community.push(card);
    }
    updateHandStrengthBadge();
    streetUntil = performance.now() + count * 200 + 420;
    afterStreet = () => {
        mode = 'betting';
        logAction(`${label} dealt`);
        startBettingRound((dealerPos + 1) % 4);
    };
}

function startShowdown() {
    mode = 'showdown';
    phaseLabel = 'Showdown';
    playSfx('open');
    let base = performance.now() + 300;
    seats.forEach((s, i) => {
        if (i > 0 && !s.folded) {
            s.hand.forEach(c => { c.flipStart = base + (i - 1) * 240; c.flipDur = 360; });
        }
    });
    showdownUntil = base + 3 * 240 + 450;
    logAction('Showdown!');
}

function computeWinnerAndAward() {
    const evals = activeContenders().map(i => ({
        i,
        ev: evaluateCards([...seats[i].hand, ...community])
    }));

    let bestE = evals[0].ev;
    let bestList = [evals[0]];
    for (const e2 of evals.slice(1)) {
        const cmp = compareEval(e2.ev, bestE);
        if (cmp > 0) { bestE = e2.ev; bestList = [e2]; }
        else if (cmp === 0) bestList.push(e2);
    }
    winningEval = bestE;
    winningKeys = (bestE.cards || []).map(c => c.key());
    bestSeatIdx = bestList[0].i;

    const before = playerSeat().chips;
    payoutSidePots();
    const won = playerSeat().chips - before;

    if (getTheme().motion === 'on') {
        spawnPayoutChips(bestSeatIdx);
    }

    const playerIsBest = bestList.some(b => b.i === 0);
    const aiChipsLeft = seats.slice(1).filter(s => s.chips > 0).length;

    if (playerSeat().chips <= 0) {
        gameOverMsg = 'busted';
    } else if (tableFormat === 'tourney' && aiChipsLeft === 0) {
        gameOverMsg = 'cleared';
    } else if (playerIsBest) {
        gameOverMsg = 'win';
    } else {
        gameOverMsg = 'lose';
    }

    mode = 'payout';
    payoutUntil = performance.now() + (getTheme().motion === 'on' ? 1200 : 350);
    afterPayout = () => finishHand(won);
    saveChips();
    saveBestChips();
    updateTopHUD();
}

function payoutSidePots() {
    const contributors = [0, 1, 2, 3].map(i => ({ i, totalBet: seats[i].totalBet, folded: seats[i].folded }));
    const levels = [...new Set(contributors.filter(c => c.totalBet > 0).map(c => c.totalBet))].sort((a, b) => a - b);
    let prev = 0;
    for (const level of levels) {
        const elig = contributors.filter(c => c.totalBet >= level);
        const segment = (level - prev) * elig.length;
        const contenders = elig.filter(c => !c.folded);
        if (segment > 0 && contenders.length > 0) {
            const evals = contenders.map(c => ({ i: c.i, ev: evaluateCards([...seats[c.i].hand, ...community]) }));
            let best = evals[0].ev;
            let winners = [evals[0]];
            for (const e2 of evals.slice(1)) {
                const cmp = compareEval(e2.ev, best);
                if (cmp > 0) { best = e2.ev; winners = [e2]; }
                else if (cmp === 0) winners.push(e2);
            }
            const share = Math.floor(segment / winners.length);
            const rem = segment - share * winners.length;
            winners.forEach((w, idx) => { seats[w.i].chips += share + (idx === 0 ? rem : 0); });
        }
        prev = level;
    }
    pot = 0;
}

function awardPot(seatIdx, reason) {
    const name = seatIdx === 0 ? 'You' : seats[seatIdx].name;
    const amount = pot;
    const playerBefore = playerSeat().chips;
    pot = 0;
    seats[seatIdx].chips += amount;
    winningKeys = [];
    winningEval = null;
    bestSeatIdx = seatIdx;
    logAction(`${name} wins ${amount}! (${reason})`);
    if (getTheme().motion === 'on') {
        spawnPayoutChips(seatIdx);
    }

    const won = playerSeat().chips - playerBefore;

    const aiChipsLeft = seats.slice(1).filter(s => s.chips > 0).length;
    if (playerSeat().chips <= 0) gameOverMsg = 'busted';
    else if (tableFormat === 'tourney' && aiChipsLeft === 0) gameOverMsg = 'cleared';
    else gameOverMsg = seatIdx === 0 ? 'win' : 'lose';

    mode = 'payout';
    payoutUntil = performance.now() + (getTheme().motion === 'on' ? 1100 : 350);
    afterPayout = () => finishHand(won);
    saveChips();
    saveBestChips();
    updateTopHUD();
}

function showResultOverlay(wonAmount) {
    const overlay = document.getElementById('result-overlay');
    const titleEl = document.getElementById('result-title');
    const descEl = document.getElementById('result-desc');
    const btn = document.getElementById('result-new-game');
    const rebuyBtn = document.getElementById('result-rebuy-btn');
    if (!overlay || !titleEl || !descEl || !btn) return;

    resultShown = true;

    if (gameOverMsg === 'win' || gameOverMsg === 'cleared') {
        playSfx('win');
    } else if (gameOverMsg === 'lose' || gameOverMsg === 'busted') {
        playSfx('fail');
    }

    if (rebuyBtn) rebuyBtn.hidden = true;

    if (gameOverMsg === 'win') {
        if (getTheme().motion === 'on') launchConfetti();
        titleEl.innerHTML = `<i class="fa-solid fa-trophy" style="color:var(--star-color);"></i> You Win!`;
        descEl.textContent = winningEval
            ? `You take ${wonAmount} chips with ${handLabel(winningEval)}!`
            : `You take the pot (${wonAmount} chips)!`;
        btn.textContent = 'Next Hand';
    } else if (gameOverMsg === 'lose') {
        titleEl.innerHTML = `<i class="fa-solid fa-robot" style="color:var(--wrong-red);"></i> ${seats[bestSeatIdx].name} Wins`;
        descEl.textContent = winningEval
            ? `${seats[bestSeatIdx].name} takes the pot with ${handLabel(winningEval)}.`
            : `${seats[bestSeatIdx].name} takes the pot.`;
        btn.textContent = 'Next Hand';
    } else if (gameOverMsg === 'busted') {
        titleEl.innerHTML = `<i class="fa-solid fa-skull" style="color:var(--wrong-red);"></i> Out of Chips`;
        if (tableFormat === 'cash') {
            descEl.textContent = `Your stack hit 0. Rebuy 1,000 chips to keep playing!`;
            btn.textContent = 'Rebuy 1,000';
        } else {
            descEl.textContent = `Eliminated from the Sit-n-Go. Start a fresh tournament!`;
            btn.textContent = 'New Tournament';
        }
    } else if (gameOverMsg === 'cleared') {
        if (getTheme().motion === 'on') launchConfetti();
        titleEl.innerHTML = `<i class="fa-solid fa-crown" style="color:var(--star-color);"></i> Champion!`;
        descEl.textContent = `All opponents eliminated! Bankroll: ${playerSeat().chips} chips.`;
        btn.textContent = 'New Tournament';
    } else {
        titleEl.innerHTML = `<i class="fa-solid fa-handshake" style="color:var(--accent);"></i> Hand Complete`;
        descEl.textContent = `Bankroll: ${playerSeat().chips} chips.`;
        btn.textContent = 'Next Hand';
    }

    overlay.classList.add('active');
    overlay.setAttribute('aria-hidden', 'false');
}

function hideOverlay() {
    resultShown = false;
    const overlay = document.getElementById('result-overlay');
    if (overlay) {
        overlay.classList.remove('active');
        overlay.setAttribute('aria-hidden', 'true');
    }
}

// ---------------------------------------------------------------------------
// Player actions
// ---------------------------------------------------------------------------
function playerFoldAct() {
    if (!playerTurn || mode !== 'betting') return;
    seats[0].folded = true;
    playSfx('card');
    logAction('You fold.');
    playerTurn = false;
    updateHandStrengthBadge();
    advanceAfterAction();
}

function playerCheckAct() {
    if (!playerTurn || mode !== 'betting') return;
    if (seats[0].bet < currentBet) return;
    playSfx('click');
    logAction('You check.');
    playerTurn = false;
    advanceAfterAction();
}

function playerCallAct() {
    if (!playerTurn || mode !== 'betting') return;
    const toCall = Math.min(currentBet - seats[0].bet, seats[0].chips);
    const p = seats[0];
    p.chips -= toCall;
    p.bet += toCall;
    p.totalBet += toCall;
    pot += toCall;
    playSfx('pop');
    logAction(`You call ${toCall}.`);
    playerTurn = false;
    advanceAfterAction();
}

function playerRaiseTo(raiseTo) {
    if (!playerTurn || mode !== 'betting') return;
    const p = seats[0];
    const capped = Math.min(raiseTo, p.chips + p.bet);
    if (capped <= currentBet) {
        playerCallAct();
        return;
    }
    const amount = capped - p.bet;
    p.chips -= amount;
    p.bet = capped;
    p.totalBet += amount;
    pot += amount;
    currentBet = capped;
    if (p.chips === 0) {
        playSfx('powerup');
    } else {
        playSfx('combo', { step: Math.min(6, Math.max(1, Math.floor(capped / Math.max(1, bigBlind * 2)))) });
    }
    logAction(`You raise to ${capped}.`);
    playerTurn = false;
    rebuildAfterRaise(0);
    advanceAfterAction(true);
}

function rebuildAfterRaise(raiserIdx) {
    actionQueue = [];
    for (let k = 1; k < 4; k++) {
        const cand = (raiserIdx + k) % 4;
        if (!seats[cand].folded && seats[cand].chips > 0) {
            actionQueue.push(cand);
        }
    }
}

// ---------------------------------------------------------------------------
// AI logic
// ---------------------------------------------------------------------------
function aiAct(idx) {
    const ai = seats[idx];
    if (ai.folded || ai.chips <= 0 || mode !== 'betting') {
        pendingAIPlayer = -1;
        return;
    }
    const pers = AI_PERSONALITIES[ai.name] || AI_PERSONALITIES.Ace;
    const toCall = Math.min(currentBet - ai.bet, ai.chips);
    const rand = Math.random();

    if (community.length === 0) {
        const h1 = ai.hand[0].rankValue, h2 = ai.hand[1].rankValue;
        const paired = h1 === h2;
        const high = Math.max(h1, h2);
        const suited = ai.hand[0].suit === ai.hand[1].suit;
        let score = paired ? 6 : 0;
        score += high >= 14 ? 4 : high >= 12 ? 3 : high >= 10 ? 2 : 0;
        score += Math.abs(h1 - h2) <= 2 ? 2 : 0;
        score += suited ? 1 : 0;
        decideAI(idx, score / 12, toCall, pers, rand);
        return;
    }

    const ev = evaluateCards([...ai.hand, ...community]);
    decideAI(idx, ev.rank / 9, toCall, pers, rand);
}

function decideAI(idx, strength01, toCall, pers, rand) {
    const ai = seats[idx];
    const potOdds = pot + toCall > 0 ? toCall / (pot + toCall) : 0;

    if (toCall === 0) {
        if (strength01 >= 0.55 || rand < pers.raiseAgg) {
            const bet = betSizeAI(ai);
            applyAIBet(idx, bet);
        } else {
            logAction(`${ai.name} checks.`);
            pendingAIPlayer = -1;
            advanceAfterAction();
        }
        return;
    }

    if (strength01 >= 0.6 || (strength01 >= 0.4 && rand < 0.5)) {
        if (rand < pers.raiseAgg * 0.6) {
            const bet = betSizeAI(ai);
            applyAIBet(idx, bet);
        } else {
            const callAmount = Math.min(toCall, ai.chips);
            ai.chips -= callAmount;
            ai.bet += callAmount;
            ai.totalBet += callAmount;
            pot += callAmount;
            playSfx('pop');
            logAction(`${ai.name} calls ${callAmount}.`);
            pendingAIPlayer = -1;
            advanceAfterAction();
        }
    } else if (rand < pers.bluffFreq && strength01 >= 0.15) {
        const bet = betSizeAI(ai, true);
        applyAIBet(idx, bet);
    } else if (potOdds > 0.18 && rand < 0.5) {
        const callAmount = Math.min(toCall, ai.chips);
        ai.chips -= callAmount;
        ai.bet += callAmount;
        ai.totalBet += callAmount;
        pot += callAmount;
        playSfx('pop');
        logAction(`${ai.name} calls ${callAmount}.`);
        pendingAIPlayer = -1;
        advanceAfterAction();
    } else if (rand < pers.foldTight) {
        ai.folded = true;
        logAction(`${ai.name} folds.`);
        pendingAIPlayer = -1;
        advanceAfterAction();
    } else {
        const callAmount = Math.min(toCall, ai.chips);
        ai.chips -= callAmount;
        ai.bet += callAmount;
        ai.totalBet += callAmount;
        pot += callAmount;
        playSfx('pop');
        logAction(`${ai.name} calls ${callAmount}.`);
        pendingAIPlayer = -1;
        advanceAfterAction();
    }
}

function betSizeAI(ai, bluff = false) {
    let target;
    if (bluff) {
        target = Math.floor(pot * (0.4 + Math.random() * 0.4));
    } else if (pot === 0) {
        target = bigBlind * (1 + Math.floor(Math.random() * 3));
    } else {
        target = Math.floor(pot * (0.5 + Math.random() * 0.8));
    }
    const minBet = currentBet > 0 ? currentBet + bigBlind : bigBlind;
    const raiseTo = Math.max(minBet, currentBet + target);
    return Math.min(raiseTo, ai.chips + ai.bet);
}

function applyAIBet(idx, raiseTo) {
    const ai = seats[idx];
    const capped = Math.min(raiseTo, ai.chips + ai.bet);
    if (capped <= currentBet) {
        const toCall = Math.min(currentBet - ai.bet, ai.chips);
        ai.chips -= toCall;
        ai.bet += toCall;
        ai.totalBet += toCall;
        pot += toCall;
        playSfx('pop');
        logAction(`${ai.name} calls ${toCall}.`);
        pendingAIPlayer = -1;
        advanceAfterAction();
        return;
    }
    const amount = capped - ai.bet;
    ai.chips -= amount;
    ai.bet = capped;
    ai.totalBet += amount;
    pot += amount;
    currentBet = capped;
    playSfx('combo', { step: 1 });
    logAction(`${ai.name} raises to ${capped}.`);
    pendingAIPlayer = -1;
    rebuildAfterRaise(idx);
    advanceAfterAction(true);
}

// ---------------------------------------------------------------------------
// Animation / update loop
// ---------------------------------------------------------------------------
function logAction(text) {
    actionFeed.push({ text, t: lastNow });
    if (actionFeed.length > 4) actionFeed.shift();
}

function update(now) {
    const dt = Math.min(now - lastNow, 50);
    lastNow = now;
    const motionOn = getTheme().motion === 'on';

    if (!mp.active) {
        if (mode === 'dealing') {
            dealingT += dt;
            let allArrived = true;
            for (const card of dealingCards) {
                if (!card.arrived) {
                    if (dealingT >= card.dealDelay) {
                        const t = Math.min(1, (dealingT - card.dealDelay) / card.dealDur);
                        const e = motionOn ? (1 - Math.pow(1 - t, 3)) : 1;
                        const from = layout().deck;
                        card.x = from.x + (card.tx - from.x) * e;
                        card.y = from.y + (card.ty - from.y) * e;
                        if (t >= 1) { card.arrived = true; card.x = card.tx; card.y = card.ty; }
                        else allArrived = false;
                    } else {
                        allArrived = false;
                    }
                }
            }
            if (allArrived) {
                mode = 'betting';
                const eligible = seats.map((s, i) => i).filter(i => !seats[i].folded && seats[i].chips > 0);
                if (eligible.length < 2) {
                    if (eligible.length === 1) awardPot(eligible[0], 'walk');
                    else mode = 'idle';
                    return;
                }
                const dIdx = eligible.includes(dealerPos) ? eligible.indexOf(dealerPos) : 0;
                const sb = eligible.length === 2 ? eligible[dIdx] : eligible[(dIdx + 1) % eligible.length];
                const bb = eligible.length === 2 ? eligible[(dIdx + 1) % eligible.length] : eligible[(dIdx + 2) % eligible.length];
                const firstAct = eligible.length === 2 ? sb : eligible[(dIdx + 3) % eligible.length];
                const sbPaid = postBlind(sb, smallBlind);
                const bbPaid = postBlind(bb, bigBlind);
                currentBet = Math.max(sbPaid, bbPaid);
                logAction(`Blinds: ${seats[sb].name} ${sbPaid} / ${seats[bb].name} ${bbPaid}`);
                updateTopHUD();
                startBettingRound(firstAct);
            }
        }

        if (mode === 'street' && now >= streetUntil) {
            const cb = afterStreet;
            afterStreet = null;
            if (cb) cb();
        }

        if (mode === 'betting' && pendingAIPlayer >= 0) {
            if (now >= aiThinkUntil) {
                const idx = pendingAIPlayer;
                pendingAIPlayer = -1;
                aiAct(idx);
            }
        }

        if (mode === 'showdown' && now >= showdownUntil) {
            computeWinnerAndAward();
        }

        if (mode === 'payout' && now >= payoutUntil) {
            const cb = afterPayout;
            afterPayout = null;
            if (cb) cb();
        }
    }

    const k = motionOn ? (1 - Math.exp(-dt * 0.014)) : 1;
    if (mode !== 'dealing') {
        const allCards = [...seats.flatMap(s => (s && !s.vacant ? s.hand : [])), ...community];
        for (const c of allCards) {
            const dx = c.tx - c.x, dy = c.ty - c.y;
            if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
                c.x += dx * k;
                c.y += dy * k;
                if (Math.abs(c.tx - c.x) < 0.5) c.x = c.tx;
                if (Math.abs(c.ty - c.y) < 0.5) c.y = c.ty;
            }
        }
    }

    floatingChips = motionOn ? floatingChips.filter(ch => now < ch.end) : [];
    if (confetti.length > 0 && motionOn) updateConfetti(now);
    else if (!motionOn) confetti = [];

    displayPot += (pot - displayPot) * Math.min(1, dt * 0.008);
    if (Math.abs(pot - displayPot) < 0.5) displayPot = pot;
}

function postBlind(idx, amt) {
    const s = seats[idx];
    if (s.folded || s.chips <= 0) return 0;
    const paid = Math.min(amt, s.chips);
    s.chips -= paid;
    s.bet += paid;
    s.totalBet += paid;
    pot += paid;
    playSfx('pop');
    return paid;
}

function spawnPayoutChips(seatIdx) {
    if (getTheme().motion !== 'on') return;
    const L = layout();
    const fromX = L.pot.x, fromY = L.pot.y;
    const to = L.seats[seatIdx];
    const theme = getTheme();
    const colors = [theme.accent, '#eab308', '#22c55e', '#38bdf8', '#f8fafc'];
    const n = Math.min(10, 5 + Math.floor(Math.random() * 4));
    for (let i = 0; i < n; i++) {
        floatingChips.push({
            x: fromX + (Math.random() - 0.5) * 40,
            y: fromY + (Math.random() - 0.5) * 30,
            tx: to.x + (Math.random() - 0.5) * 80,
            ty: to.y + CARD_HEIGHT * 0.5 + 14 + Math.random() * 10,
            start: performance.now() + i * 55,
            dur: 650,
            color: colors[i % colors.length],
            end: performance.now() + i * 55 + 650
        });
    }
}

function cardFlipT(card, now) {
    if (card.flipStart < 0) return -1;
    const t = (now - card.flipStart) / card.flipDur;
    if (t >= 1) { card.flipStart = -1; card.flipDur = 400; return -1; }
    return Math.max(0, t);
}

// ---------------------------------------------------------------------------
// Confetti (motion-gated)
// ---------------------------------------------------------------------------
function launchConfetti() {
    if (getTheme().motion !== 'on') return;
    const theme = getTheme();
    const colors = [theme.accent, '#facc15', '#22c55e', '#38bdf8', '#f472b6', '#ffffff'];
    for (let i = 0; i < 120; i++) {
        confetti.push({
            x: Math.random() * canvas.width,
            y: -Math.random() * canvas.height * 0.5,
            vx: (Math.random() - 0.5) * 3,
            vy: Math.random() * 2 + 2,
            size: Math.random() * 6 + 4,
            color: colors[Math.floor(Math.random() * colors.length)],
            rotation: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.2,
            born: performance.now()
        });
    }
}

function updateConfetti(now) {
    confetti = confetti.filter(p => p.y < canvas.height + 40 && now - p.born < 7000);
    confetti.forEach(p => {
        p.x += p.vx; p.y += p.vy; p.vy += 0.03; p.rotation += p.rotSpeed;
    });
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------
function roundedPanel(x, y, w, h, r, fill, stroke = null, lineWidth = 1) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
    }
}

function fitText(text, maxWidth, startSize, minSize = 9, weight = 700) {
    let size = startSize;
    while (size > minSize) {
        ctx.font = `${weight} ${size}px Inter, sans-serif`;
        if (ctx.measureText(text).width <= maxWidth) return size;
        size -= 1;
    }
    return minSize;
}

function drawTable(L) {
    const { w, h, portrait, playTop, playH } = L;
    const pal = getTablePalette();
    const theme = getTheme();

    const tableRx = Math.min(w * 0.46, portrait ? w * 0.47 : w * 0.44);
    const tableRy = Math.min(playH * 0.44, h * 0.36);
    const tableCy = playTop + playH * 0.49;

    // Outer table rail
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
    ctx.shadowBlur = 26;
    ctx.fillStyle = pal.railOuter;
    ctx.beginPath();
    ctx.ellipse(w / 2, tableCy, tableRx + 10, tableRy + 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Felt surface
    const felt = ctx.createRadialGradient(w / 2, tableCy, 20, w / 2, tableCy, Math.max(tableRx, tableRy));
    felt.addColorStop(0, pal.feltCenter);
    felt.addColorStop(0.58, pal.feltMid);
    felt.addColorStop(1, pal.feltEdge);

    ctx.fillStyle = felt;
    ctx.beginPath();
    ctx.ellipse(w / 2, tableCy, tableRx, tableRy, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = theme.accent;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(w / 2, tableCy, tableRx * 0.90, tableRy * 0.88, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Phase pill centered near top of play area
    const phase = phaseLabel ? phaseLabel.toUpperCase() : "TEXAS HOLD'EM";
    const phaseW = Math.min(200, w * (portrait ? 0.44 : 0.28));
    const phaseX = w / 2 - phaseW / 2;
    const phaseY = playTop + 2;

    roundedPanel(phaseX, phaseY, phaseW, 24, 12, pal.panelBg, pal.panelBorder);
    ctx.fillStyle = pal.textMain;
    ctx.textAlign = 'center';
    ctx.font = `800 ${Math.max(10, Math.min(11.5, w * 0.015))}px JetBrains Mono, monospace`;
    ctx.fillText(phase, phaseX + phaseW / 2, phaseY + 16);

    // Subtle corner suit marks
    ctx.fillStyle = pal.suitWatermark;
    ctx.font = `${Math.max(28, Math.min(58, w * 0.06))}px serif`;
    ctx.fillText('♠', w * 0.06, L.playBottom - 16);
    ctx.fillText('♥', w * 0.94, L.playBottom - 16);
}

function drawPot(L) {
    const pal = getTablePalette();
    const theme = getTheme();
    const w = Math.min(176, L.w * 0.34);
    const h = 38;
    const x = L.pot.x - w / 2;
    const y = L.pot.y - h / 2;

    roundedPanel(x, y, w, h, 19, pal.panelBg, theme.accent, 1.5);
    ctx.fillStyle = pal.potText;
    ctx.textAlign = 'center';
    ctx.font = `800 ${Math.max(12, Math.min(16, L.w * 0.021))}px JetBrains Mono, monospace`;
    ctx.fillText(`POT ${Math.round(displayPot)}`, L.pot.x, y + 25);
}

function drawCommunity(L, now) {
    const spacing = CARD_WIDTH + Math.max(5, CARD_WIDTH * 0.10);
    const total = 5;
    const startX = L.community.x - ((total - 1) * spacing) / 2;
    const pal = getTablePalette();

    for (let i = 0; i < total; i++) {
        const x = startX + i * spacing;
        ctx.fillStyle = 'rgba(255,255,255,0.03)';
        ctx.strokeStyle = pal.panelBorder;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(x - CARD_WIDTH / 2, L.community.y - CARD_HEIGHT / 2, CARD_WIDTH, CARD_HEIGHT, CARD_RADIUS);
        ctx.fill();
        ctx.stroke();
    }

    community.forEach(card => {
        const glow = winningKeys.includes(card.key());
        card.draw(card.x, card.y, { flipT: cardFlipT(card, now), glow });
    });
}

function drawSeat(idx, L) {
    const s = seats[idx];
    if (!s || s.vacant) return;
    const pos = L.seats[idx];
    const isPlayer = idx === 0;
    const scale = seatCardScale(idx);
    const dims = cardSizeForSeat(idx);
    const pal = getTablePalette();
    const theme = getTheme();
    const acting = (mode === 'betting' && ((playerTurn && isPlayer) || pendingAIPlayer === idx)) && !s.folded;

    const panelGap = isPlayer ? 16 : 14;
    const cardTop = pos.y - dims.h / 2;

    const infoWidth = isPlayer ? Math.min(220, L.w * 0.56) : Math.min(148, L.w * 0.30);
    const infoHeight = s.bet > 0 && !s.folded ? 58 : 42;

    const panelX = isPlayer && !L.portrait
        ? L.left + 6
        : pos.x - infoWidth / 2;
    const panelY = isPlayer && !L.portrait
        ? pos.y - infoHeight / 2
        : cardTop - panelGap - infoHeight;

    const panelCenterX = panelX + infoWidth / 2;

    roundedPanel(
        panelX, panelY, infoWidth, infoHeight, 10,
        pal.panelBg,
        acting ? theme.accent : (isPlayer ? theme.accent : pal.panelBorder),
        acting ? 2 : 1
    );

    ctx.textAlign = 'center';

    if (acting) {
        ctx.fillStyle = theme.accent;
        ctx.font = `800 ${Math.max(9, Math.min(11, L.w * 0.014))}px JetBrains Mono, monospace`;
        ctx.fillText(isPlayer ? 'YOUR TURN' : (s.isHuman ? 'ACTING…' : 'THINKING…'), panelCenterX, panelY - 6);
    }

    const nameMax = infoWidth - 16;
    const nameSize = fitText(s.name, nameMax, isPlayer ? 14 : 12, 9, 800);
    ctx.fillStyle = s.folded ? pal.textMuted : (isPlayer ? theme.accent : pal.textMain);
    ctx.font = `800 ${nameSize}px Inter, sans-serif`;
    ctx.fillText(s.name, panelCenterX, panelY + 18);

    ctx.fillStyle = pal.potText;
    ctx.font = `700 ${Math.max(10, Math.min(11.5, infoWidth * 0.075))}px JetBrains Mono, monospace`;
    ctx.fillText(`${s.chips} chips`, panelCenterX, panelY + 34);

    if (s.bet > 0 && !s.folded) {
        const badgeW = Math.min(82, infoWidth * 0.52);
        roundedPanel(panelCenterX - badgeW / 2, panelY + 38, badgeW, 16, 8, theme.accentSoft, theme.accent, 1);
        ctx.fillStyle = pal.textMain;
        ctx.font = `800 ${Math.max(8.5, Math.min(10, badgeW * 0.13))}px JetBrains Mono, monospace`;
        ctx.fillText(`Bet ${s.bet}`, panelCenterX, panelY + 50);
    }

    s.hand.forEach(card => {
        const glow = winningKeys.includes(card.key());
        const dim = s.folded;
        card.draw(card.x, card.y, {
            scale,
            glow,
            dim,
            flipT: cardFlipT(card, performance.now())
        });
    });
}

function drawDealerButton(L, now) {
    if (!seats[dealerPos] || seats[dealerPos].vacant) return;
    const pos = L.seats[dealerPos];
    const dims = cardSizeForSeat(dealerPos);
    const theme = getTheme();
    const r = Math.max(9, Math.min(13, CARD_WIDTH * 0.18));

    const x = clamp(pos.x - dims.w * 0.62, r + 4, L.w - r - 4);
    const y = clamp(pos.y - dims.h * 0.55, r + 4, L.h - r - 4);

    const pulse = theme.motion === 'on' ? 0.5 + 0.5 * Math.sin(now * 0.004) : 0.8;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = theme.accent;
    ctx.globalAlpha = 0.65 + pulse * 0.35;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#111827';
    ctx.font = `800 ${Math.max(9, r * 0.9)}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('D', x, y + r * 0.32);
}

function drawActionFeed(L, now) {
    if (L.portrait) return;
    const pal = getTablePalette();
    const shown = actionFeed.slice(-3);
    const feedX = Math.max(14, L.w * 0.035);
    const feedY = L.playTop + L.playH * 0.44;
    const maxWidth = Math.min(240, L.w * 0.25);

    shown.forEach((item, i) => {
        const age = now - item.t;
        const alpha = age > 2600 ? Math.max(0, 1 - (age - 2600) / 900) : 1;
        ctx.globalAlpha = alpha;
        const size = fitText(item.text, maxWidth, 11, 8.5, 600);
        ctx.font = `600 ${size}px Inter, sans-serif`;
        ctx.textAlign = 'left';
        ctx.fillStyle = pal.textMain;
        ctx.fillText(item.text, feedX, feedY + i * 17);
    });
    ctx.globalAlpha = 1;
}

function drawFloatingChips(now) {
    if (getTheme().motion !== 'on') return;
    floatingChips.forEach(ch => {
        if (now < ch.start) return;
        const t = Math.min(1, (now - ch.start) / ch.dur);
        const e = 1 - Math.pow(1 - t, 3);
        const x = ch.x + (ch.tx - ch.x) * e;
        const y = ch.y + (ch.ty - ch.y) * e - Math.sin(t * Math.PI) * 38;
        ctx.save();
        ctx.translate(x, y);
        for (let k = 0; k < 3; k++) {
            ctx.fillStyle = ch.color;
            ctx.beginPath();
            ctx.ellipse(0, -k * 3, 8, 10, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(0,0,0,0.3)';
            ctx.lineWidth = 1;
            ctx.stroke();
        }
        ctx.restore();
    });
}

function drawConfetti() {
    if (getTheme().motion !== 'on') return;
    confetti.forEach(p => {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx.restore();
    });
}

function draw(now) {
    if (!ctx || !canvas) return;
    const L = layout();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    drawTable(L);
    drawCommunity(L, now);
    for (let i = 0; i < 4; i++) drawSeat(i, L);
    drawPot(L);
    drawDealerButton(L, now);
    drawActionFeed(L, now);
    drawFloatingChips(now);
    if (confetti.length > 0) drawConfetti();

    ctx.restore();
}

// ---------------------------------------------------------------------------
// Raise slider, quick bet presets, & hand history UI
// ---------------------------------------------------------------------------
function getRaiseBounds() {
    const p = seats[0];
    const maxRaiseTo = p.chips + p.bet;
    const minRaiseTo = currentBet + bigBlind;
    return {
        min: Math.min(minRaiseTo, maxRaiseTo),
        max: maxRaiseTo
    };
}

function updateRaiseSlider() {
    const slider = document.getElementById('raise-slider');
    const value = document.getElementById('raise-value');
    const raiseBtn = document.getElementById('raise-slider-btn');
    const halfBtn = document.getElementById('bet-half-btn');
    const potBtn = document.getElementById('bet-pot-btn');
    if (!slider || !value || !raiseBtn || !seats[0]) return;

    const canAct = playerTurn && mode === 'betting' && !seats[0].folded;
    const bounds = getRaiseBounds();
    const canRaise = canAct && bounds.max > currentBet && bounds.max >= bounds.min;

    slider.disabled = !canRaise;
    raiseBtn.disabled = !canRaise;
    if (halfBtn) halfBtn.disabled = !canRaise;
    if (potBtn) potBtn.disabled = !canRaise;

    if (!canRaise) {
        value.textContent = '—';
        raiseBtn.textContent = 'Raise';
        return;
    }

    slider.min = String(bounds.min);
    slider.max = String(bounds.max);

    let current = Number(slider.value);
    if (!Number.isFinite(current) || current < bounds.min || current > bounds.max) {
        current = Math.min(bounds.max, Math.max(bounds.min, currentBet + bigBlind));
        slider.value = String(current);
    }

    value.textContent = `to ${current}`;
    raiseBtn.textContent = current >= bounds.max ? 'All-In' : `Raise ${current}`;
}

function setPresetRaise(mult) {
    const slider = document.getElementById('raise-slider');
    if (!slider || slider.disabled) return;
    const bounds = getRaiseBounds();
    const base = Math.max(bigBlind, pot);
    const target = clamp(Math.round(currentBet + base * mult), bounds.min, bounds.max);
    slider.value = String(target);
    playSfx('click');
    updateRaiseSlider();
}

function commitSliderRaise() {
    const slider = document.getElementById('raise-slider');
    if (!slider) return;
    const amount = Number(slider.value);
    if (Number.isFinite(amount)) playerRaiseTo(amount);
}

function recordCompletedHand(result, wonAmount) {
    handHistory.unshift({
        number: handNumber,
        result,
        amount: wonAmount,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        hand: seats[0].hand.map(c => `${c.rank}${SUIT_ICONS[c.suit]}`),
        board: community.map(c => `${c.rank}${SUIT_ICONS[c.suit]}`),
        actions: actionFeed.map(x => x.text).slice(-5)
    });
    handHistory = handHistory.slice(0, 30);
    renderHandHistory();
}

function escHtmlPoker(str) {
    return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function renderHandHistory() {
    const list = document.getElementById('history-list');
    if (!list) return;

    if (!handHistory.length) {
        list.innerHTML = '<div class="history-item"><small>No completed hands yet.</small></div>';
        return;
    }

    list.innerHTML = handHistory.map(h => {
        const cls = h.result === 'Win' ? 'win' : h.result === 'Loss' ? 'loss' : 'push';
        const signed = h.amount > 0 ? `+${h.amount}` : `${h.amount}`;
        return `
            <div class="history-item">
                <div class="history-line">
                    <strong>Hand #${h.number}</strong>
                    <strong class="history-result ${cls}">${escHtmlPoker(h.result)} ${escHtmlPoker(signed)}</strong>
                </div>
                <small>${escHtmlPoker(h.time)} · ${escHtmlPoker(h.hand.join(' ') || '—')}</small>
                <small>Board: ${escHtmlPoker(h.board.join(' ') || '—')}</small>
                <div class="history-actions">${escHtmlPoker(h.actions.join(' · '))}</div>
            </div>
        `;
    }).join('');
}

function finishHand(wonAmount) {
    dealerPos = (dealerPos + 1) % 4;
    let result = 'Push';
    if (gameOverMsg === 'win' || gameOverMsg === 'cleared') result = 'Win';
    else if (gameOverMsg === 'lose' || gameOverMsg === 'busted') result = 'Loss';

    recordCompletedHand(result, wonAmount);
    showResultOverlay(wonAmount);
    updateButtons();
    updateTopHUD();
    updateHandStrengthBadge();
}

// ---------------------------------------------------------------------------
// UI buttons
// ---------------------------------------------------------------------------
function updateButtons() {
    const fold = document.getElementById('fold-btn');
    const check = document.getElementById('check-btn');
    const call = document.getElementById('call-btn');
    const allInBtn = document.getElementById('raise-all-btn');
    const newGame = document.getElementById('new-game');
    if (!fold) return;

    const canAct = playerTurn && mode === 'betting' && !seats[0].folded;

    fold.disabled = !canAct;
    check.disabled = !canAct || seats[0].bet < currentBet;
    call.disabled = !canAct || seats[0].bet >= currentBet;
    call.textContent = seats[0].bet >= currentBet
        ? 'Call'
        : `Call ${Math.min(currentBet - seats[0].bet, seats[0].chips)}`;

    if (allInBtn) allInBtn.disabled = !canAct || seats[0].chips <= 0;
    if (newGame) {
        if (mp.active) {
            const hostCanAdvance = mp.isHost && mp.host && (mp.host.street === 'showdown' || mp.host.street === 'hand_over') && !mp.ended;
            newGame.disabled = !hostCanAdvance;
            newGame.textContent = hostCanAdvance ? 'Next Hand' : 'MP Table';
        } else {
            newGame.disabled = (mode === 'dealing' || mode === 'betting' || mode === 'street');
            newGame.textContent = 'New Hand';
        }
    }

    updateRaiseSlider();
    updateTopHUD();
    updateHandStrengthBadge();
}

function updateOverlay() {
    const btn = document.getElementById('result-new-game');
    if (btn) btn.textContent = 'Next Hand';
}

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

// ---------------------------------------------------------------------------
// Bootstrapping (browser only)
// ---------------------------------------------------------------------------
if (typeof document !== 'undefined' && document.getElementById('gameCanvas')) {
    (function boot() {
        if (window.CG) {
            CG.mountActions({
                container: '#topbar-actions',
                extraButtons: [
                    {
                        id: 'hand-history-btn',
                        title: 'Hand History',
                        iconHtml: '<i class="fa-solid fa-clock-rotate-left"></i>',
                        onClick: () => {
                            const panel = document.getElementById('history-panel');
                            if (panel) {
                                panel.classList.add('open');
                                panel.setAttribute('aria-hidden', 'false');
                                renderHandHistory();
                                playSfx('open');
                            }
                        }
                    },
                    {
                        id: 'poker-help-btn',
                        title: 'Hand Rankings & Rules',
                        iconHtml: '<i class="fa-regular fa-circle-question"></i>',
                        onClick: () => openModal('help-overlay')
                    }
                ]
            });

            CG.onThemeChange(() => {
                computeLayout();
                repositionActiveCards();
            });
        }

        window.addEventListener('resize', () => {
            resize();
            repositionActiveCards();
        });
        window.addEventListener('orientationchange', () => {
            setTimeout(() => {
                resize();
                repositionActiveCards();
            }, 90);
        });

        resize();

        document.getElementById('new-game').addEventListener('click', () => {
            if (mp.active) {
                if (mp.isHost && mp.host && (mp.host.street === 'showdown' || mp.host.street === 'hand_over') && !mp.ended) {
                    mpHostClearTimers();
                    mpHostAfterHand();
                }
                return;
            }
            newHand();
        });
        document.getElementById('fold-btn').addEventListener('click', () => {
            if (mp.active) { mpSendAction('fold', 0); return; }
            playerFoldAct();
        });
        document.getElementById('check-btn').addEventListener('click', () => {
            if (mp.active) { mpSendAction('check', 0); return; }
            playerCheckAct();
        });
        document.getElementById('call-btn').addEventListener('click', () => {
            if (mp.active) { mpSendAction('call', 0); return; }
            playerCallAct();
        });

        const raiseSlider = document.getElementById('raise-slider');
        const raiseSliderBtn = document.getElementById('raise-slider-btn');
        const halfBtn = document.getElementById('bet-half-btn');
        const potBtn = document.getElementById('bet-pot-btn');

        if (raiseSlider) raiseSlider.addEventListener('input', updateRaiseSlider);
        if (raiseSliderBtn) raiseSliderBtn.addEventListener('click', () => {
            if (mp.active) {
                const amt = Number(raiseSlider ? raiseSlider.value : 0);
                if (Number.isFinite(amt)) mpSendAction('raise', amt);
                return;
            }
            commitSliderRaise();
        });
        if (halfBtn) halfBtn.addEventListener('click', () => setPresetRaise(0.5));
        if (potBtn) potBtn.addEventListener('click', () => setPresetRaise(1.0));

        document.getElementById('raise-all-btn').addEventListener('click', () => {
            if (mp.active) {
                mpSendAction('allin', seats[0].chips + seats[0].bet);
                return;
            }
            playerRaiseTo(seats[0].chips + seats[0].bet);
        });

        document.getElementById('mode-cash-btn').addEventListener('click', () => {
            if (mp.active || tableFormat === 'cash') return;
            tableFormat = 'cash';
            playSfx('click');
            showToast('Cash Table · Blinds 10/20', 'fa-coins');
            updateTopHUD();
        });

        document.getElementById('mode-tourney-btn').addEventListener('click', () => {
            if (mp.active || tableFormat === 'tourney') return;
            tableFormat = 'tourney';
            tourneyHands = 0;
            seats.forEach(s => s.chips = 1000);
            saveChips();
            playSfx('click');
            showToast('Sit-n-Go · Blinds escalate every 4 hands', 'fa-trophy');
            mode = 'idle';
            newHand();
        });

        document.getElementById('rebuy-hud-btn').addEventListener('click', () => { if (!mp.active) performRebuy(); });
        document.getElementById('result-rebuy-btn').addEventListener('click', () => { if (!mp.active) performRebuy(); });

        const historyPanel = document.getElementById('history-panel');
        const historyClose = document.getElementById('history-close');
        if (historyClose && historyPanel) {
            historyClose.addEventListener('click', () => {
                historyPanel.classList.remove('open');
                historyPanel.setAttribute('aria-hidden', 'true');
                playSfx('close');
            });
        }

        const helpOverlay = document.getElementById('help-overlay');
        document.getElementById('help-close-btn').addEventListener('click', () => closeModal('help-overlay'));
        if (helpOverlay) {
            helpOverlay.addEventListener('click', e => {
                if (e.target === helpOverlay) closeModal('help-overlay');
            });
        }

        const resultBtn = document.getElementById('result-new-game');
        if (resultBtn) {
            resultBtn.addEventListener('click', () => {
                if (gameOverMsg === 'busted' || gameOverMsg === 'cleared') {
                    if (tableFormat === 'tourney') {
                        seats.forEach(s => s.chips = 1000);
                        tourneyHands = 0;
                        saveChips();
                    } else {
                        performRebuy();
                        return;
                    }
                }
                newHand();
            });
        }

        seats = [
            makeSeat('You', true, null),
            makeSeat('Sage', false, AI_PERSONALITIES.Sage),
            makeSeat('Viper', false, AI_PERSONALITIES.Viper),
            makeSeat('Ace', false, AI_PERSONALITIES.Ace)
        ];
        playerSeat().chips = loadChips();
        if (playerSeat().chips <= 0) {
            playerSeat().chips = 1000;
            saveChips();
        }
        updateTopHUD();

        lastNow = performance.now();
        newHand();
        function frame(now) {
            update(now);
            draw(now);
            requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
    })();
}

function repositionActiveCards() {
    if (!seats.length) return;
    const L = layout();
    seats.forEach((seat, seatIdx) => {
        if (!seat || seat.vacant) return;
        seat.hand.forEach((card, cardIdx) => {
            const tgt = seatCardPos(seatIdx, cardIdx);
            card.tx = tgt.x;
            card.ty = tgt.y;
            if (mode !== 'dealing') {
                card.x = tgt.x;
                card.y = tgt.y;
            }
        });
    });

    if (community.length > 0) {
        const spacing = CARD_WIDTH + Math.max(5, CARD_WIDTH * 0.10);
        const startX = L.community.x - ((community.length - 1) * spacing) / 2;
        community.forEach((card, i) => {
            card.tx = startX + i * spacing;
            card.ty = L.community.y;
            if (mode !== 'dealing') {
                card.x = card.tx;
                card.y = card.ty;
            }
        });
    }
}

// ---------------------------------------------------------------------------
// 2-4P Private Texas Hold'em Multiplayer (Host-Authoritative, Zero Card Leaks)
// ---------------------------------------------------------------------------
function mpHostClearTimers() {
    while (mp.timers.length) clearTimeout(mp.timers.pop());
}

function mpHostSchedule(fn, ms) {
    const id = setTimeout(() => {
        mp.timers = mp.timers.filter(t => t !== id);
        if (mp.active) fn();
    }, ms);
    mp.timers.push(id);
}

function mpGetRoster(mpCtx) {
    if (mpCtx && Array.isArray(mpCtx.players) && mpCtx.players.length) return mpCtx.players;
    const list = [];
    const localId = (mpCtx && mpCtx.localId) || (mpCtx && mpCtx.isHost ? 'host' : 'guest-1');
    if (mpCtx && mpCtx.localPlayer) list.push({ id: localId, name: mpCtx.localPlayer.name || 'You', isHost: !!mpCtx.isHost });
    if (mpCtx && mpCtx.peerPlayer) list.push({ id: mpCtx.isHost ? 'guest-1' : 'host', name: mpCtx.peerPlayer.name || 'Rival', isHost: !mpCtx.isHost });
    return list;
}

function mpGetLocalId(mpCtx) {
    return (mpCtx && mpCtx.localId) || (mpCtx && mpCtx.isHost ? 'host' : 'guest-1');
}

function mpSetStandings(rows, statusText) {
    if (typeof window === 'undefined' || !window.CGMP || !window.CGMP.isActive()) return;
    if (typeof window.CGMP.setStandings === 'function') {
        window.CGMP.setStandings(rows, statusText);
    } else if (typeof window.CGMP.setHud === 'function') {
        const me = rows.find(r => r.id === mp.localId) || rows[0];
        const peer = rows.find(r => r.id !== mp.localId) || rows[1];
        window.CGMP.setHud({
            localLabel: me ? me.name : 'You',
            localValue: me ? me.value : '',
            peerLabel: peer ? peer.name : 'Peer',
            peerValue: peer ? peer.value : '',
            status: statusText || ''
        });
    }
}

function mpMakeShuffledDeck() {
    const cards = [];
    for (const suit of SUITS) for (const rank of RANKS) cards.push(new Card(suit, rank));
    const rng = mp.rng || Math.random;
    for (let i = cards.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    return cards;
}

function mpSerializeCards(arr) {
    return (arr || []).map(c => ({ suit: c.suit, rank: c.rank }));
}

function mpVisualSlotMap(totalSeats) {
    if (totalSeats <= 2) return [0, 2];
    if (totalSeats === 3) return [0, 1, 3];
    return [0, 1, 2, 3];
}

function mpHostCanAct(s) {
    return Boolean(s && !s.left && s.inHand && !s.folded && s.chips > 0);
}

function mpHostContenders() {
    const h = mp.host;
    return h ? h.seats.map((s, i) => i).filter(i => h.seats[i].inHand && !h.seats[i].folded) : [];
}

function mpHostBuildPublicTable(showdownCards = null) {
    const h = mp.host;
    return {
        handId: h.handNum,
        maxHands: h.maxHands,
        street: h.street,
        community: mpSerializeCards(h.community),
        pot: h.pot,
        currentBet: h.currentBet,
        smallBlind: h.smallBlind,
        bigBlind: h.bigBlind,
        dealerIdx: h.dealerIdx,
        activeIdx: h.activeIdx,
        activePeerId: (h.activeIdx >= 0 && h.seats[h.activeIdx]) ? h.seats[h.activeIdx].peerId : null,
        lastAction: h.lastAction,
        winningKeys: h.winningKeys,
        bestHandLabel: h.bestHandLabel,
        coopTarget: h.coopTarget,
        showdownCards,
        seats: h.seats.map(s => ({
            peerId: s.peerId,
            name: s.name,
            isHuman: s.isHuman,
            isAI: s.isAI,
            chips: s.chips,
            bet: s.bet,
            totalBet: s.totalBet,
            folded: s.folded,
            inHand: s.inHand,
            left: s.left,
            lastAct: s.lastAct
        }))
    };
}

function mpHostBroadcast(showdownCards = null) {
    if (!mp.active || !mp.isHost || !mp.host) return;
    const snap = mpHostBuildPublicTable(showdownCards);
    window.CGMP.send('table', snap);
    mpApplyPublicTable(snap);
}

function mpHostBuildQueueFrom(startIdx, excludeIdx = -1) {
    const h = mp.host;
    const n = h.seats.length;
    const q = [];
    for (let k = 0; k < n; k++) {
        const idx = (startIdx + k) % n;
        if (idx === excludeIdx) continue;
        if (mpHostCanAct(h.seats[idx])) q.push(idx);
    }
    return q;
}

function mpHostDealNewHand() {
    const h = mp.host;
    if (!h || !mp.active || mp.ended) return;
    mpHostClearTimers();

    const eligible = h.seats.map((s, i) => i).filter(i => !h.seats[i].left && h.seats[i].chips > 0);
    if (eligible.length < 2) {
        mpHostFinishMatch();
        return;
    }

    h.handNum++;
    const lvl = Math.min(BLIND_LEVELS.length - 1, Math.floor((h.handNum - 1) / 3));
    h.smallBlind = BLIND_LEVELS[lvl][0];
    h.bigBlind = BLIND_LEVELS[lvl][1];
    h.deck = mpMakeShuffledDeck();
    h.community = [];
    h.holeCards = {};
    h.pot = 0;
    h.currentBet = 0;
    h.winningKeys = [];
    h.bestHandLabel = '';
    h.street = 'preflop';

    // Rotate dealer button to next eligible seat
    let nextDealer = eligible[0];
    for (let k = 1; k <= h.seats.length; k++) {
        const cand = (h.dealerIdx + k) % h.seats.length;
        if (eligible.includes(cand)) { nextDealer = cand; break; }
    }
    h.dealerIdx = nextDealer;

    // Reset per-hand fields and deal private hole cards (NEVER put in public state!)
    h.seats.forEach((s, i) => {
        s.bet = 0;
        s.totalBet = 0;
        s.lastAct = '';
        if (!s.left && s.chips > 0) {
            s.inHand = true;
            s.folded = false;
            h.holeCards[i] = [h.deck.pop(), h.deck.pop()];
        } else {
            s.inHand = false;
            s.folded = true;
            h.holeCards[i] = [];
        }
    });

    // In 4-human Co-op (no AI bots), House injects a High-Roller Bonus into each pot
    if (mp.mode === 'coop' && h.seats.every(s => s.isHuman)) {
        h.pot += 150;
    }

    // Deliver private hole cards strictly to each respective human player ONLY
    h.seats.forEach((s, i) => {
        if (!s.isHuman || !s.inHand) return;
        const priv = mpSerializeCards(h.holeCards[i]);
        if (s.peerId === mp.localId) {
            mp.privateHole = { handId: h.handNum, cards: priv };
        } else {
            window.CGMP.send('hole', { handId: h.handNum, cards: priv }, { to: s.peerId });
        }
    });

    // Post blinds (Heads-up vs 3-4P rules)
    const dPos = eligible.indexOf(h.dealerIdx);
    const sbIdx = eligible.length === 2 ? h.dealerIdx : eligible[(dPos + 1) % eligible.length];
    const bbIdx = eligible.length === 2 ? eligible[(dPos + 1) % eligible.length] : eligible[(dPos + 2) % eligible.length];
    const firstActIdx = eligible.length === 2 ? sbIdx : eligible[(dPos + 3) % eligible.length];

    const post = (idx, amt) => {
        const s = h.seats[idx];
        const paid = Math.min(amt, s.chips);
        s.chips -= paid;
        s.bet += paid;
        s.totalBet += paid;
        h.pot += paid;
        return paid;
    };
    const sbPaid = post(sbIdx, h.smallBlind);
    const bbPaid = post(bbIdx, h.bigBlind);
    h.currentBet = Math.max(sbPaid, bbPaid);
    h.lastAction = `Hand #${h.handNum}: Blinds ${h.seats[sbIdx].name} ${sbPaid} / ${h.seats[bbIdx].name} ${bbPaid}`;

    h.toActQueue = mpHostBuildQueueFrom(firstActIdx);
    mpHostRunNextActor();
}

function mpHostRunNextActor() {
    const h = mp.host;
    if (!h || !mp.active) return;

    const contenders = mpHostContenders();
    if (contenders.length === 1) {
        mpHostAwardUncontested(contenders[0]);
        return;
    }
    if (contenders.length === 0) {
        mpHostAfterHand();
        return;
    }

    while (h.toActQueue.length > 0 && !mpHostCanAct(h.seats[h.toActQueue[0]])) {
        h.toActQueue.shift();
    }

    if (h.toActQueue.length === 0) {
        mpHostAdvanceStreet();
        return;
    }

    // If only 1 player can still bet and their bet already matches currentBet, skip to runout
    const actorsLeft = h.seats.filter(mpHostCanAct);
    if (actorsLeft.length === 1 && actorsLeft[0].bet >= h.currentBet) {
        mpHostAdvanceStreet();
        return;
    }

    h.activeIdx = h.toActQueue[0];
    mpHostBroadcast(null);

    const actor = h.seats[h.activeIdx];
    if (actor && actor.isAI) {
        mpHostSchedule(() => mpHostRunAI(h.activeIdx), 700);
    }
}

function mpHostRunAI(seatIdx) {
    const h = mp.host;
    if (!h || h.activeIdx !== seatIdx) return;
    const ai = h.seats[seatIdx];
    if (!mpHostCanAct(ai)) { mpHostRunNextActor(); return; }

    const hole = h.holeCards[seatIdx] || [];
    const pers = AI_PERSONALITIES[ai.name] || AI_PERSONALITIES.Ace;
    const toCall = Math.min(h.currentBet - ai.bet, ai.chips);
    const rand = (mp.rng || Math.random)();

    let strength01 = 0.35;
    if (h.community.length === 0 && hole.length === 2) {
        const h1 = hole[0].rankValue, h2 = hole[1].rankValue;
        let score = (h1 === h2) ? 6 : 0;
        const hi = Math.max(h1, h2);
        score += hi >= 14 ? 4 : hi >= 12 ? 3 : hi >= 10 ? 2 : 0;
        score += Math.abs(h1 - h2) <= 2 ? 2 : 0;
        score += hole[0].suit === hole[1].suit ? 1 : 0;
        strength01 = score / 12;
    } else if (hole.length === 2) {
        strength01 = evaluateCards([...hole, ...h.community]).rank / 9;
    }

    const potOdds = h.pot + toCall > 0 ? toCall / (h.pot + toCall) : 0;
    if (toCall === 0) {
        if (strength01 >= 0.58 || rand < pers.raiseAgg * 0.7) {
            const target = Math.max(h.bigBlind, Math.floor(h.pot * (0.45 + rand * 0.5)));
            mpHostApplyAction(seatIdx, 'raise', h.currentBet + target);
        } else {
            mpHostApplyAction(seatIdx, 'check', 0);
        }
        return;
    }

    if (strength01 >= 0.62 && rand < pers.raiseAgg * 0.6) {
        const target = Math.max(h.bigBlind, Math.floor(h.pot * 0.6));
        mpHostApplyAction(seatIdx, 'raise', h.currentBet + target);
    } else if (strength01 >= 0.36 || (potOdds < 0.22 && rand < 0.65) || rand < pers.bluffFreq) {
        mpHostApplyAction(seatIdx, 'call', 0);
    } else if (rand < pers.foldTight) {
        mpHostApplyAction(seatIdx, 'fold', 0);
    } else {
        mpHostApplyAction(seatIdx, 'call', 0);
    }
}

function mpHostApplyAction(seatIdx, action, amount) {
    const h = mp.host;
    if (!h || !mp.active || h.activeIdx !== seatIdx) return;
    if (h.street === 'showdown' || h.street === 'hand_over' || h.street === 'match_over') return;

    const s = h.seats[seatIdx];
    if (!mpHostCanAct(s)) return;

    if (action === 'fold') {
        s.folded = true;
        s.lastAct = 'Fold';
        h.lastAction = `${s.name} folds.`;
        h.toActQueue.shift();
        mpHostRunNextActor();
        return;
    }

    if (action === 'check') {
        if (s.bet < h.currentBet) return;
        s.lastAct = 'Check';
        h.lastAction = `${s.name} checks.`;
        h.toActQueue.shift();
        mpHostRunNextActor();
        return;
    }

    if (action === 'call') {
        const toCall = Math.min(Math.max(0, h.currentBet - s.bet), s.chips);
        s.chips -= toCall;
        s.bet += toCall;
        s.totalBet += toCall;
        h.pot += toCall;
        s.lastAct = s.chips === 0 ? 'All-In' : `Call ${toCall}`;
        h.lastAction = toCall === 0 ? `${s.name} checks.` : `${s.name} calls ${toCall}.`;
        h.toActQueue.shift();
        mpHostRunNextActor();
        return;
    }

    if (action === 'raise' || action === 'allin') {
        const maxTo = s.chips + s.bet;
        const minTo = Math.min(maxTo, h.currentBet + h.bigBlind);
        const target = action === 'allin'
            ? maxTo
            : Math.min(maxTo, Math.max(minTo, Math.floor(Number(amount) || minTo)));
        if (target <= h.currentBet) {
            mpHostApplyAction(seatIdx, 'call', 0);
            return;
        }
        const diff = target - s.bet;
        s.chips -= diff;
        s.bet = target;
        s.totalBet += diff;
        h.pot += diff;
        h.currentBet = target;
        s.lastAct = s.chips === 0 ? `All-In ${target}` : `Raise ${target}`;
        h.lastAction = s.chips === 0 ? `${s.name} goes All-In (${target})!` : `${s.name} raises to ${target}.`;
        h.toActQueue = mpHostBuildQueueFrom((seatIdx + 1) % h.seats.length, seatIdx);
        mpHostRunNextActor();
    }
}

function mpHostAdvanceStreet() {
    const h = mp.host;
    if (!h || !mp.active) return;

    const contenders = mpHostContenders();
    if (contenders.length <= 1) {
        if (contenders.length === 1) mpHostAwardUncontested(contenders[0]);
        else mpHostAfterHand();
        return;
    }

    h.seats.forEach(s => { s.bet = 0; s.lastAct = ''; });
    h.currentBet = 0;

    if (h.street === 'preflop') {
        h.street = 'flop';
        h.deck.pop(); // burn
        h.community.push(h.deck.pop(), h.deck.pop(), h.deck.pop());
        h.lastAction = 'Flop dealt.';
    } else if (h.street === 'flop') {
        h.street = 'turn';
        h.deck.pop();
        h.community.push(h.deck.pop());
        h.lastAction = 'Turn dealt.';
    } else if (h.street === 'turn') {
        h.street = 'river';
        h.deck.pop();
        h.community.push(h.deck.pop());
        h.lastAction = 'River dealt.';
    } else {
        mpHostShowdown();
        return;
    }

    const actorsLeft = h.seats.filter(mpHostCanAct);
    if (actorsLeft.length <= 1) {
        // All-in runout: reveal next street cleanly with dramatic pause
        h.activeIdx = -1;
        h.toActQueue = [];
        mpHostBroadcast(null);
        mpHostSchedule(() => mpHostAdvanceStreet(), 950);
        return;
    }

    const eligible = h.seats.map((s, i) => i).filter(i => h.seats[i].inHand && !h.seats[i].folded);
    const firstPost = (h.dealerIdx + 1) % h.seats.length;
    h.toActQueue = mpHostBuildQueueFrom(firstPost);
    if (!h.toActQueue.length && eligible.length > 1) {
        h.activeIdx = -1;
        mpHostBroadcast(null);
        mpHostSchedule(() => mpHostAdvanceStreet(), 900);
        return;
    }
    mpHostRunNextActor();
}

function mpHostAwardUncontested(winnerIdx) {
    const h = mp.host;
    if (!h) return;
    const amt = h.pot;
    h.seats[winnerIdx].chips += amt;
    h.pot = 0;
    h.street = 'hand_over';
    h.activeIdx = -1;
    h.toActQueue = [];
    h.winningKeys = [];
    h.bestHandLabel = '';
    h.lastAction = `${h.seats[winnerIdx].name} wins ${amt} chips (everyone folded).`;
    mpHostBroadcast(null);
    mpHostSchedule(() => mpHostAfterHand(), 2600);
}

function mpHostShowdown() {
    const h = mp.host;
    if (!h) return;
    h.street = 'showdown';
    h.activeIdx = -1;
    h.toActQueue = [];

    const contenders = mpHostContenders();
    const evals = contenders.map(i => ({
        i,
        ev: evaluateCards([...h.holeCards[i], ...h.community])
    }));
    let bestE = evals[0].ev;
    let bestList = [evals[0]];
    for (const e2 of evals.slice(1)) {
        const cmp = compareEval(e2.ev, bestE);
        if (cmp > 0) { bestE = e2.ev; bestList = [e2]; }
        else if (cmp === 0) bestList.push(e2);
    }

    // Side-pot payout across all seats
    const contributors = h.seats.map((s, i) => ({ i, totalBet: s.totalBet, folded: s.folded }));
    const levels = [...new Set(contributors.filter(c => c.totalBet > 0).map(c => c.totalBet))].sort((a, b) => a - b);
    let prev = 0;
    let distributed = 0;
    for (const level of levels) {
        const elig = contributors.filter(c => c.totalBet >= level);
        const segment = (level - prev) * elig.length;
        const eligibleContenders = elig.filter(c => !c.folded);
        if (segment > 0 && eligibleContenders.length > 0) {
            const subEvals = eligibleContenders.map(c => ({
                i: c.i,
                ev: evaluateCards([...h.holeCards[c.i], ...h.community])
            }));
            let b = subEvals[0].ev;
            let winners = [subEvals[0]];
            for (const e2 of subEvals.slice(1)) {
                const cmp = compareEval(e2.ev, b);
                if (cmp > 0) { b = e2.ev; winners = [e2]; }
                else if (cmp === 0) winners.push(e2);
            }
            const share = Math.floor(segment / winners.length);
            const rem = segment - share * winners.length;
            winners.forEach((w, idx) => { h.seats[w.i].chips += share + (idx === 0 ? rem : 0); });
            distributed += segment;
        }
        prev = level;
    }
    // Award any extra bonus chips (e.g. 4P co-op house bonus) to main showdown winners
    const extraBonus = Math.max(0, h.pot - distributed);
    if (extraBonus > 0 && bestList.length > 0) {
        const share = Math.floor(extraBonus / bestList.length);
        const rem = extraBonus - share * bestList.length;
        bestList.forEach((w, idx) => { h.seats[w.i].chips += share + (idx === 0 ? rem : 0); });
    }
    h.pot = 0;

    const showdownCards = {};
    contenders.forEach(i => {
        showdownCards[i] = mpSerializeCards(h.holeCards[i]);
    });

    h.winningKeys = (bestE.cards || []).map(c => c.key());
    h.bestHandLabel = handLabel(bestE);
    const winNames = bestList.map(w => h.seats[w.i].name).join(' & ');
    h.lastAction = `${winNames} ${bestList.length > 1 ? 'split' : 'wins'} with ${h.bestHandLabel}!`;

    mpHostBroadcast(showdownCards);
    mpHostSchedule(() => mpHostAfterHand(), 3400);
}

function mpHostAfterHand() {
    const h = mp.host;
    if (!h || !mp.active || mp.ended) return;

    const humans = h.seats.filter(s => s.isHuman);
    const activeHumans = humans.filter(s => !s.left && s.chips > 0);
    const teamChips = humans.reduce((sum, s) => sum + s.chips, 0);
    const activeSeatsTotal = h.seats.filter(s => !s.left && s.chips > 0).length;

    if (mp.mode === 'coop') {
        if (teamChips >= h.coopTarget || activeHumans.length === 0 || activeSeatsTotal < 2 || h.handNum >= h.maxHands) {
            mpHostFinishMatch();
            return;
        }
    } else {
        if (activeHumans.length <= 1 || h.handNum >= h.maxHands) {
            mpHostFinishMatch();
            return;
        }
    }
    mpHostDealNewHand();
}

function mpHostFinishMatch() {
    const h = mp.host;
    if (!h || mp.ended) return;
    mpHostClearTimers();
    h.street = 'match_over';
    h.activeIdx = -1;
    const payload = {
        mode: mp.mode,
        handsPlayed: h.handNum,
        coopTarget: h.coopTarget,
        seats: h.seats.map(s => ({
            peerId: s.peerId,
            name: s.name,
            isHuman: s.isHuman,
            chips: s.chips,
            left: s.left
        }))
    };
    window.CGMP.send('match_over', payload);
    mpShowMatchResult(payload);
}

function mpSendAction(action, amount) {
    if (!mp.active || !mp.table) return;
    if (mp.table.activePeerId !== mp.localId) return;
    const msg = { handId: mp.table.handId, action, amount };
    if (mp.isHost && mp.host) {
        const myIdx = mp.host.seats.findIndex(s => s.peerId === mp.localId);
        if (myIdx >= 0) mpHostApplyAction(myIdx, action, amount);
    } else {
        window.CGMP.send('action', msg, { toHostOnly: true });
    }
}

function mpApplyPublicTable(tbl) {
    if (!mp.active || !tbl || !Array.isArray(tbl.seats)) return;
    mp.table = tbl;

    const n = tbl.seats.length;
    const localIdx = Math.max(0, tbl.seats.findIndex(s => s.peerId === mp.localId));
    const slotMap = mpVisualSlotMap(n);

    const nextSeats = [0, 1, 2, 3].map(() => ({
        name: '', isPlayer: false, isHuman: false, personality: null,
        chips: 0, bet: 0, totalBet: 0, folded: true, hand: [], vacant: true
    }));

    let mappedDealer = 0;
    let mappedActive = -1;
    const L = layout();

    for (let offset = 0; offset < n; offset++) {
        const tIdx = (localIdx + offset) % n;
        const src = tbl.seats[tIdx];
        const vIdx = slotMap[offset];
        const isLocal = (offset === 0);
        const sObj = {
            name: isLocal ? `${src.name} (You)` : src.name,
            isPlayer: isLocal,
            isHuman: src.isHuman,
            personality: null,
            chips: src.chips,
            bet: src.bet,
            totalBet: src.totalBet,
            folded: src.folded || !src.inHand,
            hand: [],
            vacant: false
        };

        if (isLocal && mp.privateHole && mp.privateHole.handId === tbl.handId && src.inHand) {
            sObj.hand = mp.privateHole.cards.map(c => {
                const card = new Card(c.suit, c.rank);
                card.faceUp = true;
                return card;
            });
        } else if (tbl.showdownCards && tbl.showdownCards[tIdx]) {
            sObj.hand = tbl.showdownCards[tIdx].map(c => {
                const card = new Card(c.suit, c.rank);
                card.faceUp = true;
                return card;
            });
        } else if (src.inHand && !src.folded) {
            const c1 = new Card('spades', 'A'); c1.faceUp = false;
            const c2 = new Card('hearts', 'K'); c2.faceUp = false;
            sObj.hand = [c1, c2];
        }

        nextSeats[vIdx] = sObj;
        if (tIdx === tbl.dealerIdx) mappedDealer = vIdx;
        if (tIdx === tbl.activeIdx) mappedActive = vIdx;
    }

    seats = nextSeats;
    dealerPos = mappedDealer;
    pot = tbl.pot;
    currentBet = tbl.currentBet;
    smallBlind = tbl.smallBlind;
    bigBlind = tbl.bigBlind;
    handNumber = tbl.handId;
    winningKeys = tbl.winningKeys || [];

    const spacing = CARD_WIDTH + Math.max(5, CARD_WIDTH * 0.10);
    const startX = L.community.x - ((Math.max(1, tbl.community.length) - 1) * spacing) / 2;
    community = (tbl.community || []).map((c, idx) => {
        const card = new Card(c.suit, c.rank);
        card.faceUp = true;
        card.x = startX + idx * spacing;
        card.y = L.community.y;
        card.tx = card.x;
        card.ty = card.y;
        return card;
    });

    repositionActiveCards();
    seats.forEach(s => {
        if (!s || s.vacant) return;
        s.hand.forEach(c => { c.x = c.tx; c.y = c.ty; });
    });

    const streetName = tbl.street ? tbl.street.toUpperCase() : 'HOLD\'EM';
    phaseLabel = `HAND ${tbl.handId}/${tbl.maxHands} · ${streetName}`;
    mode = (tbl.street === 'showdown' || tbl.street === 'hand_over' || tbl.street === 'match_over') ? 'idle' : 'betting';
    playerTurn = (mode === 'betting' && tbl.activePeerId === mp.localId);
    pendingAIPlayer = (mode === 'betting' && !playerTurn && mappedActive > 0) ? mappedActive : -1;

    if (tbl.lastAction) {
        const prev = actionFeed[actionFeed.length - 1];
        if (!prev || prev.text !== tbl.lastAction) logAction(tbl.lastAction);
    }

    // Update CGMP standings
    const humanSeats = tbl.seats.filter(s => s.isHuman);
    const rows = [...humanSeats].sort((a, b) => b.chips - a.chips).map(s => ({
        id: s.peerId,
        name: s.peerId === mp.localId ? `${s.name} (You)` : s.name,
        value: `${s.chips.toLocaleString()} chips${s.lastAct ? ' · ' + s.lastAct : ''}`,
        active: tbl.activePeerId === s.peerId && mode === 'betting',
        dead: s.left || s.chips <= 0
    }));
    let statusText = `Hand ${tbl.handId}/${tbl.maxHands} · Pot ${tbl.pot}`;
    if (mp.mode === 'coop') {
        const teamChips = humanSeats.reduce((sum, s) => sum + s.chips, 0);
        statusText = `Hand ${tbl.handId}/${tbl.maxHands} · Team ${teamChips.toLocaleString()} / ${tbl.coopTarget.toLocaleString()}`;
    } else if (tbl.activeIdx >= 0 && tbl.seats[tbl.activeIdx]) {
        statusText = tbl.activePeerId === mp.localId
            ? `Your turn! (Hand ${tbl.handId}/${tbl.maxHands})`
            : `${tbl.seats[tbl.activeIdx].name}'s turn`;
    }
    mpSetStandings(rows, statusText);
    hideOverlay();
    updateButtons();
}

function mpShowMatchResult(payload) {
    if (!mp.active || mp.ended || !payload) return;
    mp.ended = true;
    const humans = (payload.seats || []).filter(s => s.isHuman);
    const sorted = [...humans].sort((a, b) => b.chips - a.chips);

    if (payload.mode === 'coop') {
        const teamChips = humans.reduce((sum, s) => sum + s.chips, 0);
        const target = payload.coopTarget || mp.coopTarget;
        const won = teamChips >= target;
        window.CGMP.showResult({
            outcome: won ? 'coop-win' : 'coop-loss',
            title: won ? 'High-Roller Target Hit!' : 'Table Target Missed',
            subtitle: `Team finished with ${teamChips.toLocaleString()} / ${target.toLocaleString()} chips over ${payload.handsPlayed} hands.`,
            stats: [
                { label: 'Team Chips', value: teamChips.toLocaleString() },
                ...sorted.map(s => ({ label: s.name, value: `${s.chips.toLocaleString()} chips` }))
            ]
        });
        return;
    }

    const topChips = sorted.length ? sorted[0].chips : 0;
    const leaders = sorted.filter(s => s.chips === topChips);
    const me = humans.find(s => s.peerId === mp.localId);
    const myChips = me ? me.chips : 0;
    let outcome = 'loss';
    let title = sorted[0] ? `${sorted[0].name} Wins the Table!` : 'Match Complete';
    if (myChips === topChips && leaders.length === 1) {
        outcome = 'win';
        title = 'Poker Champion!';
    } else if (myChips === topChips && leaders.length > 1) {
        outcome = 'draw';
        title = 'Split Title!';
    }
    window.CGMP.showResult({
        outcome,
        title,
        subtitle: outcome === 'win'
            ? `You dominated the table with ${myChips.toLocaleString()} chips!`
            : outcome === 'draw'
                ? `Tied at ${topChips.toLocaleString()} chips.`
                : `Finished with ${myChips.toLocaleString()} vs ${topChips.toLocaleString()} chips.`,
        stats: sorted.map((s, idx) => ({
            label: `#${idx + 1} ${s.name}`,
            value: `${s.chips.toLocaleString()} chips`
        }))
    });
}

if (typeof window !== 'undefined' && window.CGMP && typeof window.CGMP.register === 'function') {
    window.CGMP.register({
        id: 'poker',
        name: "Texas Hold'em",
        href: 'games/poker.html',
        mountTarget: '#topbar-actions',
        maxPlayers: 4,
        modes: [
            {
                id: '1v1',
                label: "Private Hold'em (2–4P)",
                desc: 'Host deals private hole cards to each seat. Win all chips or lead after the hand limit!'
            },
            {
                id: 'coop',
                label: 'Co-op High-Roller (2–4P)',
                desc: 'Sit together vs AI sharks and reach the shared team chip target!'
            }
        ],
        options: [
            {
                id: 'hands',
                label: 'Hand Limit',
                default: '10',
                choices: [
                    { value: '8', label: '8 Hands' },
                    { value: '10', label: '10 Hands' },
                    { value: '15', label: '15 Hands' }
                ]
            }
        ],
        onStart(mpCtx) {
            mpHostClearTimers();
            if (!mp.active) {
                mp.soloBackup = {
                    tableFormat,
                    chips: seats[0] ? seats[0].chips : loadChips()
                };
            }
            const roster = mpGetRoster(mpCtx);
            mp.active = true;
            mp.mode = (mpCtx && mpCtx.mode) || '1v1';
            mp.isHost = Boolean(mpCtx && mpCtx.isHost);
            mp.localId = mpGetLocalId(mpCtx);
            mp.playerCount = Math.max(2, (mpCtx && mpCtx.playerCount) || roster.length);
            mp.maxHands = parseInt(mpCtx && mpCtx.options && mpCtx.options.hands, 10) || 10;
            mp.rng = (mpCtx && typeof mpCtx.rng === 'function') ? mpCtx.rng : window.CGMP.createRng((mpCtx && mpCtx.seed) || 'poker');
            mp.ended = false;
            mp.privateHole = null;
            mp.table = null;
            mp.host = null;
            hideOverlay();
            actionFeed = [];
            confetti = [];
            floatingChips = [];

            if (mp.isHost) {
                const tableSeats = roster.map(p => ({
                    peerId: p.id,
                    name: p.name || 'Player',
                    isHuman: true,
                    isAI: false,
                    chips: 1000,
                    bet: 0,
                    totalBet: 0,
                    folded: false,
                    inHand: true,
                    left: false,
                    lastAct: ''
                }));
                let aiCount = 0;
                if (mp.mode === 'coop') {
                    const aiNames = ['Sage', 'Viper', 'Ace'];
                    while (tableSeats.length < 4) {
                        const name = aiNames[aiCount % aiNames.length];
                        aiCount++;
                        tableSeats.push({
                            peerId: `ai-${aiCount}`,
                            name,
                            isHuman: false,
                            isAI: true,
                            chips: 1000,
                            bet: 0,
                            totalBet: 0,
                            folded: false,
                            inHand: true,
                            left: false,
                            lastAct: ''
                        });
                    }
                }
                mp.coopTarget = aiCount > 0
                    ? roster.length * 1000 + Math.min(aiCount * 600, 1000)
                    : roster.length * 1000 + 600;

                mp.host = {
                    handNum: 0,
                    maxHands: mp.maxHands,
                    coopTarget: mp.coopTarget,
                    street: 'preflop',
                    deck: [],
                    community: [],
                    holeCards: {},
                    pot: 0,
                    currentBet: 0,
                    smallBlind: 10,
                    bigBlind: 20,
                    dealerIdx: -1,
                    activeIdx: -1,
                    toActQueue: [],
                    winningKeys: [],
                    bestHandLabel: '',
                    lastAction: '',
                    seats: tableSeats
                };
                mpHostDealNewHand();
            } else {
                phaseLabel = 'CONNECTING TO TABLE…';
                updateButtons();
            }
        },
        onMessage(type, payload, mpCtx, fromPeerId) {
            if (!mp.active || !payload) return;
            if (type === 'hole') {
                mp.privateHole = { handId: payload.handId, cards: payload.cards || [] };
                if (mp.table && mp.table.handId === payload.handId) {
                    mpApplyPublicTable(mp.table);
                }
            } else if (type === 'table' && !mp.isHost) {
                mpApplyPublicTable(payload);
            } else if (type === 'action' && mp.isHost && mp.host) {
                const senderId = fromPeerId || 'guest-1';
                if (payload.handId !== mp.host.handNum) return;
                const sIdx = mp.host.seats.findIndex(s => s.peerId === senderId);
                if (sIdx >= 0 && mp.host.activeIdx === sIdx) {
                    mpHostApplyAction(sIdx, payload.action, payload.amount);
                }
            } else if (type === 'match_over' && !mp.isHost) {
                mpShowMatchResult(payload);
            }
        },
        onPeerLeave(mpCtx) {
            if (!mp.active) return;
            if (mp.isHost && mp.host) {
                const remainingIds = new Set(mpGetRoster(mpCtx).map(p => p.id));
                remainingIds.add(mp.localId);
                let activeLeftIdx = -1;
                mp.host.seats.forEach((s, idx) => {
                    if (s.isHuman && !remainingIds.has(s.peerId) && !s.left) {
                        s.left = true;
                        s.folded = true;
                        s.lastAct = 'Left';
                        if (mp.host.activeIdx === idx) activeLeftIdx = idx;
                    }
                });
                const humansLeft = mp.host.seats.filter(s => s.isHuman && !s.left).length;
                if (humansLeft <= 1 && mp.mode !== 'coop') {
                    mpHostFinishMatch();
                } else if (activeLeftIdx >= 0) {
                    mp.host.toActQueue.shift();
                    mpHostRunNextActor();
                } else {
                    mpHostBroadcast(null);
                }
            }
        },
        onExit() {
            mpHostClearTimers();
            mp.active = false;
            mp.ended = false;
            mp.privateHole = null;
            mp.table = null;
            mp.host = null;
            mp.rng = null;
            seats = [
                makeSeat('You', true, null),
                makeSeat('Sage', false, AI_PERSONALITIES.Sage),
                makeSeat('Viper', false, AI_PERSONALITIES.Viper),
                makeSeat('Ace', false, AI_PERSONALITIES.Ace)
            ];
            tableFormat = (mp.soloBackup && mp.soloBackup.tableFormat) || 'cash';
            playerSeat().chips = (mp.soloBackup && mp.soloBackup.chips > 0) ? mp.soloBackup.chips : loadChips();
            mp.soloBackup = null;
            dealerPos = 0;
            mode = 'idle';
            playerTurn = false;
            pendingAIPlayer = -1;
            updateTopHUD();
            newHand();
        }
    });
}

// ---------------------------------------------------------------------------
// Node testability
// ---------------------------------------------------------------------------
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { Card, evaluateCards, evaluate5, compareEval, handLabel, SUITS, RANKS };
}
