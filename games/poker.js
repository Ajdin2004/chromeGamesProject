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
// i18n Helpers (Node-safe)
// ---------------------------------------------------------------------------
function t(key, fallback, params) {
    if (typeof window !== 'undefined' && window.CGI18n && typeof window.CGI18n.t === 'function') {
        return window.CGI18n.t(key, fallback, params);
    }
    let str = fallback !== undefined ? String(fallback) : String(key);
    if (params && typeof params === 'object') {
        str = str.replace(/\{([a-zA-Z0-9_.-]+)\}/g, (m, k) => (params[k] !== undefined ? String(params[k]) : m));
    }
    return str;
}

function fmtNum(n) {
    if (typeof window !== 'undefined' && window.CGI18n && typeof window.CGI18n.formatNumber === 'function') {
        return window.CGI18n.formatNumber(n);
    }
    return String(n);
}

function formatChips(n) {
    const formatted = fmtNum(n);
    if (typeof window !== 'undefined' && window.CGI18n && typeof window.CGI18n.plural === 'function') {
        return window.CGI18n.plural(n, {
            enOne: '{n} chip',
            enOther: '{n} chips',
            one: t('poker.chips.one', '{n} chip'),
            few: t('poker.chips.few', '{n} chips'),
            other: t('poker.chips.other', '{n} chips')
        }, { n: formatted });
    }
    return `${formatted} ${Math.abs(Number(n)) === 1 ? 'chip' : 'chips'}`;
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

function rankGenitivePlural(rankVal) {
    const en = RANK_PLURAL[rankVal] || String(rankVal);
    return t(`poker.rankGen.${rankVal}`, en);
}

function rankNominativePlural(rankVal) {
    const en = RANK_PLURAL[rankVal] || String(rankVal);
    return t(`poker.rankNom.${rankVal}`, en);
}

function handLabel(ev) {
    if (!ev) return t('poker.hand.highCardGeneric', 'High Card');
    switch (ev.rank) {
        case 9: return t('poker.hand.royalFlush', 'Royal Flush');
        case 8: return t('poker.hand.straightFlush', 'Straight Flush, {rank} high', { rank: RANK_LABEL[ev.tiebreakers[0]] });
        case 7: return t('poker.hand.fourOfAKind', 'Four of a Kind, {rankGen}', { rankGen: rankGenitivePlural(ev.tiebreakers[0]) });
        case 6: return t('poker.hand.fullHouse', 'Full House, {rankNom} full of {rankGen}', {
            rankNom: rankNominativePlural(ev.tiebreakers[0]),
            rankGen: rankGenitivePlural(ev.tiebreakers[1])
        });
        case 5: return t('poker.hand.flush', 'Flush, {rank} high', { rank: RANK_LABEL[ev.tiebreakers[0]] });
        case 4: return t('poker.hand.straight', 'Straight, {rank} high', { rank: RANK_LABEL[ev.tiebreakers[0]] });
        case 3: return t('poker.hand.threeOfAKind', 'Three of a Kind, {rankGen}', { rankGen: rankGenitivePlural(ev.tiebreakers[0]) });
        case 2: return t('poker.hand.twoPair', 'Two Pair, {r1} & {r2}', {
            r1: rankNominativePlural(ev.tiebreakers[0]),
            r2: rankNominativePlural(ev.tiebreakers[1])
        });
        case 1: return t('poker.hand.onePair', 'Pair of {rankGen}', { rankGen: rankGenitivePlural(ev.tiebreakers[0]) });
        default: return t('poker.hand.highCard', 'High Card, {rank}', { rank: RANK_LABEL[ev.tiebreakers[0]] });
    }
}

function getLiveHandSummary() {
    if (!seats[0] || seats[0].hand.length < 2) return { text: t('poker.badge.waiting', 'Waiting…'), tier: 'neutral' };
    if (seats[0].folded) return { text: t('poker.badge.folded', 'Folded'), tier: 'neutral' };

    const hole = seats[0].hand;
    if (community.length === 0) {
        const v1 = hole[0].rankValue;
        const v2 = hole[1].rankValue;
        const hi = Math.max(v1, v2);
        const lo = Math.min(v1, v2);
        const suited = hole[0].suit === hole[1].suit;
        if (v1 === v2) {
            return {
                text: t('poker.badge.pocket', 'Pocket {rankGen}', { rankGen: rankGenitivePlural(v1) }),
                tier: hi >= 10 ? 'strong' : 'draw'
            };
        }
        if (hi >= 12 && lo >= 10) {
            return {
                text: t('poker.badge.strong', '{hi}-{lo}{suited} · Strong', {
                    hi: RANK_LABEL[hi],
                    lo: RANK_LABEL[lo],
                    suited: suited ? 's' : ''
                }),
                tier: 'strong'
            };
        }
        if (suited && Math.abs(v1 - v2) <= 2) {
            return {
                text: t('poker.badge.suitedConn', '{hi}-{lo}s · Suited Conn.', {
                    hi: RANK_LABEL[hi],
                    lo: RANK_LABEL[lo]
                }),
                tier: 'draw'
            };
        }
        if (suited) {
            return {
                text: t('poker.badge.suited', '{hi}-{lo}s · Suited', {
                    hi: RANK_LABEL[hi],
                    lo: RANK_LABEL[lo]
                }),
                tier: 'neutral'
            };
        }
        return {
            text: t('poker.badge.highCards', '{hi}-{lo} High', {
                hi: RANK_LABEL[hi],
                lo: RANK_LABEL[lo]
            }),
            tier: 'neutral'
        };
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
            label += t('poker.badge.flushDraw', ' · Flush Draw');
            if (tier === 'neutral') tier = 'draw';
        } else if (hasStraightDraw && ev.rank < 4) {
            label += t('poker.badge.straightDraw', ' · Straight Draw');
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
    sage: {
        id: 'sage',
        defaultName: 'Sage',
        defaultStyle: 'Tight',
        defaultTagline: 'Waits patiently for strong hands',
        raiseAgg: 0.35,
        bluffFreq: 0.15,
        foldTight: 0.6
    },
    viper: {
        id: 'viper',
        defaultName: 'Viper',
        defaultStyle: 'Aggressive',
        defaultTagline: 'Applies pressure and bluffs often',
        raiseAgg: 0.75,
        bluffFreq: 0.4,
        foldTight: 0.15
    },
    ace: {
        id: 'ace',
        defaultName: 'Ace',
        defaultStyle: 'Balanced',
        defaultTagline: 'Adapts cleanly to every street',
        raiseAgg: 0.5,
        bluffFreq: 0.22,
        foldTight: 0.4
    }
};

function getAIPersonalityMeta(id) {
    const p = AI_PERSONALITIES[id] || AI_PERSONALITIES.ace;
    return {
        id: p.id,
        name: t(`poker.ai.${p.id}.name`, p.defaultName),
        style: t(`poker.ai.${p.id}.style`, p.defaultStyle),
        tagline: t(`poker.ai.${p.id}.tagline`, p.defaultTagline)
    };
}

function seatDisplayName(seatOrIdx) {
    const s = typeof seatOrIdx === 'number' ? seats[seatOrIdx] : seatOrIdx;
    if (!s) return '';
    if (s.isPlayer) return t('poker.seat.you', 'You');
    return getAIPersonalityMeta(s.id).name;
}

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
let phaseKey = 'idle'; // idle | preflop | tourneyPreflop | flop | turn | river | showdown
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
let lastResultWonAmount = 0;
let gameOverMsg = '';
let handHistory = [];

function makeSeat(id, name, isPlayer, personality) {
    return { id, name, isPlayer, personality, chips: 1000, bet: 0, totalBet: 0, folded: false, hand: [] };
}

function getPhaseDisplayLabel() {
    switch (phaseKey) {
        case 'tourneyPreflop':
            return t('poker.phase.tourneyPreflop', 'Sit-n-Go · {sb}/{bb}', { sb: fmtNum(smallBlind), bb: fmtNum(bigBlind) });
        case 'preflop':
            return t('poker.phase.preflop', 'Preflop');
        case 'flop':
            return t('poker.phase.flop', 'Flop');
        case 'turn':
            return t('poker.phase.turn', 'Turn');
        case 'river':
            return t('poker.phase.river', 'River');
        case 'showdown':
            return t('poker.phase.showdown', 'Showdown');
        default:
            return "TEXAS HOLD'EM";
    }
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
    try { localStorage.setItem('poker_chips', String(playerSeat().chips)); } catch (e) { /* ignore */ }
}

function saveBestChips() {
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

    if (cEl) cEl.textContent = fmtNum(playerSeat().chips);
    if (bEl) bEl.textContent = fmtNum(Math.max(getBestChips(), playerSeat().chips));
    if (blEl) blEl.textContent = `${fmtNum(smallBlind)}/${fmtNum(bigBlind)}`;
    if (pEl) pEl.textContent = fmtNum(pot);
    if (cashBtn) cashBtn.classList.toggle('active', tableFormat === 'cash');
    if (tourBtn) tourBtn.classList.toggle('active', tableFormat === 'tourney');
    if (rebuyHud) {
        const canRebuy = tableFormat === 'cash' && playerSeat().chips <= 0 && mode !== 'dealing' && mode !== 'betting';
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
            showToast(t('poker.toast.blindsUp', 'Blinds up! {sb}/{bb}', { sb: fmtNum(smallBlind), bb: fmtNum(bigBlind) }), 'fa-arrow-trend-up');
        }
    }
}

function performRebuy() {
    playerSeat().chips = 1000;
    saveChips();
    hideOverlay();
    playSfx('powerup');
    showToast(t('poker.toast.rebuy', 'Rebuy +{chips}', { chips: formatChips(1000) }), 'fa-coins');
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
    winningKeys = []; winningEval = null; bestSeatIdx = -1;
    actionFeed = []; floatingChips = []; confetti = [];
    seats.forEach(s => { s.hand = []; s.bet = 0; s.totalBet = 0; s.folded = s.chips <= 0; });

    handNumber++;
    if (tableFormat === 'tourney') {
        updateBlindsForFormat();
        tourneyHands++;
    } else {
        smallBlind = 10;
        bigBlind = 20;
    }

    phaseKey = tableFormat === 'tourney' ? 'tourneyPreflop' : 'preflop';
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
    logAction({ kind: 'dealing', handNumber });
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

function advanceAfterAction() {
    if (mode !== 'betting') return;
    updateTopHUD();
    const contenders = activeContenders();
    if (contenders.length === 1) {
        awardPot(contenders[0], 'everyone folded');
        return;
    }
    if (contenders.length === 0) return;
    actionQueue.shift();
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
        burnAndStreet(3, 'flop');
    } else if (community.length === 3) {
        burnAndStreet(1, 'turn');
    } else if (community.length === 4) {
        burnAndStreet(1, 'river');
    } else {
        startShowdown();
    }
}

function burnAndStreet(count, streetKey) {
    mode = 'street';
    phaseKey = streetKey;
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
        logAction({ kind: 'streetDealt', streetKey });
        startBettingRound((dealerPos + 1) % 4);
    };
}

function startShowdown() {
    mode = 'showdown';
    phaseKey = 'showdown';
    playSfx('open');
    let base = performance.now() + 300;
    seats.forEach((s, i) => {
        if (i > 0 && !s.folded) {
            s.hand.forEach(c => { c.flipStart = base + (i - 1) * 240; c.flipDur = 360; });
        }
    });
    showdownUntil = base + 3 * 240 + 450;
    logAction({ kind: 'showdown' });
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
            winners.forEach(w => { seats[w.i].chips += share; });
        }
        prev = level;
    }
    pot = 0;
}

function awardPot(seatIdx, reasonKey) {
    const amount = pot;
    const playerBefore = playerSeat().chips;
    pot = 0;
    seats[seatIdx].chips += amount;
    winningKeys = [];
    winningEval = null;
    bestSeatIdx = seatIdx;
    logAction({ kind: 'winsPot', seatId: seats[seatIdx].id, isPlayer: seatIdx === 0, amount, reasonKey });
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

function showResultOverlay(wonAmount, silent = false) {
    const overlay = document.getElementById('result-overlay');
    const titleEl = document.getElementById('result-title');
    const descEl = document.getElementById('result-desc');
    const btn = document.getElementById('result-new-game');
    const rebuyBtn = document.getElementById('result-rebuy-btn');
    if (!overlay || !titleEl || !descEl || !btn) return;

    resultShown = true;
    lastResultWonAmount = wonAmount;

    if (!silent) {
        if (gameOverMsg === 'win' || gameOverMsg === 'cleared') {
            playSfx('win');
        } else if (gameOverMsg === 'lose' || gameOverMsg === 'busted') {
            playSfx('fail');
        }
    }

    if (rebuyBtn) rebuyBtn.hidden = true;

    const setTitleWithIcon = (iconHtml, text) => {
        titleEl.innerHTML = iconHtml + ' ';
        titleEl.appendChild(document.createTextNode(text));
    };

    if (gameOverMsg === 'win') {
        if (!silent && getTheme().motion === 'on') launchConfetti();
        setTitleWithIcon('<i class="fa-solid fa-trophy" style="color:var(--star-color);"></i>', t('poker.result.youWin', 'You Win!'));
        descEl.textContent = winningEval
            ? t('poker.result.winWithHand', 'You take {chips} with {hand}!', {
                chips: formatChips(wonAmount),
                hand: handLabel(winningEval)
            })
            : t('poker.result.winPot', 'You take the pot ({chips})!', {
                chips: formatChips(wonAmount)
            });
        btn.textContent = t('poker.btn.nextHand', 'Next Hand');
    } else if (gameOverMsg === 'lose') {
        const winnerName = seatDisplayName(bestSeatIdx);
        setTitleWithIcon('<i class="fa-solid fa-robot" style="color:var(--wrong-red);"></i>', t('poker.result.aiWins', '{name} Wins', { name: winnerName }));
        descEl.textContent = winningEval
            ? t('poker.result.aiTakesWithHand', '{name} takes the pot with {hand}.', {
                name: winnerName,
                hand: handLabel(winningEval)
            })
            : t('poker.result.aiTakesPot', '{name} takes the pot.', { name: winnerName });
        btn.textContent = t('poker.btn.nextHand', 'Next Hand');
    } else if (gameOverMsg === 'busted') {
        setTitleWithIcon('<i class="fa-solid fa-skull" style="color:var(--wrong-red);"></i>', t('poker.result.outOfChips', 'Out of Chips'));
        if (tableFormat === 'cash') {
            descEl.textContent = t('poker.result.bustedCash', 'Your stack hit 0. Rebuy {chips} to keep playing!', {
                chips: formatChips(1000)
            });
            btn.textContent = t('poker.btn.rebuy1000', 'Rebuy 1,000');
        } else {
            descEl.textContent = t('poker.result.bustedTourney', 'Eliminated from the Sit-n-Go. Start a fresh tournament!');
            btn.textContent = t('poker.btn.newTournament', 'New Tournament');
        }
    } else if (gameOverMsg === 'cleared') {
        if (!silent && getTheme().motion === 'on') launchConfetti();
        setTitleWithIcon('<i class="fa-solid fa-crown" style="color:var(--star-color);"></i>', t('poker.result.champion', 'Champion!'));
        descEl.textContent = t('poker.result.clearedDesc', 'All opponents eliminated! Bankroll: {chips}.', {
            chips: formatChips(playerSeat().chips)
        });
        btn.textContent = t('poker.btn.newTournament', 'New Tournament');
    } else {
        setTitleWithIcon('<i class="fa-solid fa-handshake" style="color:var(--accent);"></i>', t('poker.result.handComplete', 'Hand Complete'));
        descEl.textContent = t('poker.result.bankroll', 'Bankroll: {chips}.', {
            chips: formatChips(playerSeat().chips)
        });
        btn.textContent = t('poker.btn.nextHand', 'Next Hand');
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
    logAction({ kind: 'youFold' });
    playerTurn = false;
    updateHandStrengthBadge();
    advanceAfterAction();
}

function playerCheckAct() {
    if (!playerTurn || mode !== 'betting') return;
    if (seats[0].bet < currentBet) return;
    playSfx('click');
    logAction({ kind: 'youCheck' });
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
    logAction({ kind: 'youCall', amount: toCall });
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
    logAction({ kind: 'youRaise', amount: capped });
    playerTurn = false;
    rebuildAfterRaise(0);
    advanceAfterAction();
}

function rebuildAfterRaise(raiserIdx) {
    const active = activeActors();
    actionQueue = [];
    if (!active.includes(raiserIdx)) return;
    const idx = active.indexOf(raiserIdx);
    for (let i = 1; i < active.length; i++) {
        actionQueue.push(active[(idx + i) % active.length]);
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
    const pers = ai.personality || AI_PERSONALITIES[ai.id] || AI_PERSONALITIES.ace;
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
            logAction({ kind: 'aiCheck', seatId: ai.id });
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
            logAction({ kind: 'aiCall', seatId: ai.id, amount: callAmount });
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
        logAction({ kind: 'aiCall', seatId: ai.id, amount: callAmount });
        pendingAIPlayer = -1;
        advanceAfterAction();
    } else if (rand < pers.foldTight) {
        ai.folded = true;
        logAction({ kind: 'aiFold', seatId: ai.id });
        pendingAIPlayer = -1;
        advanceAfterAction();
    } else {
        const callAmount = Math.min(toCall, ai.chips);
        ai.chips -= callAmount;
        ai.bet += callAmount;
        ai.totalBet += callAmount;
        pot += callAmount;
        playSfx('pop');
        logAction({ kind: 'aiCall', seatId: ai.id, amount: callAmount });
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
        logAction({ kind: 'aiCall', seatId: ai.id, amount: toCall });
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
    logAction({ kind: 'aiRaise', seatId: ai.id, amount: capped });
    pendingAIPlayer = -1;
    rebuildAfterRaise(idx);
    advanceAfterAction();
}

// ---------------------------------------------------------------------------
// Animation / update loop
// ---------------------------------------------------------------------------
function formatActionEntry(entry) {
    if (!entry) return '';
    if (typeof entry === 'string') return entry;
    const seatName = (id, isPlayer) => (isPlayer || id === 'player')
        ? t('poker.seat.you', 'You')
        : getAIPersonalityMeta(id).name;

    switch (entry.kind) {
        case 'dealing':
            return t('poker.log.dealing', 'Hand #{num} — dealing…', { num: fmtNum(entry.handNumber) });
        case 'blinds':
            return t('poker.log.blinds', 'Blinds: {sbName} {sb} / {bbName} {bb}', {
                sbName: seatName(entry.sbId, entry.sbIsPlayer),
                sb: fmtNum(entry.sb),
                bbName: seatName(entry.bbId, entry.bbIsPlayer),
                bb: fmtNum(entry.bb)
            });
        case 'streetDealt': {
            const st = entry.streetKey === 'flop'
                ? t('poker.phase.flop', 'Flop')
                : entry.streetKey === 'turn'
                    ? t('poker.phase.turn', 'Turn')
                    : t('poker.phase.river', 'River');
            return t('poker.log.streetDealt', '{street} dealt', { street: st });
        }
        case 'showdown':
            return t('poker.log.showdown', 'Showdown!');
        case 'winsPot': {
            const name = seatName(entry.seatId, entry.isPlayer);
            const reason = entry.reasonKey === 'everyone folded'
                ? t('poker.log.everyoneFolded', 'everyone folded')
                : entry.reasonKey;
            return t('poker.log.winsPot', '{name} wins {amount}! ({reason})', {
                name,
                amount: fmtNum(entry.amount),
                reason
            });
        }
        case 'youFold':
            return t('poker.log.youFold', 'You fold.');
        case 'youCheck':
            return t('poker.log.youCheck', 'You check.');
        case 'youCall':
            return t('poker.log.youCall', 'You call {amount}.', { amount: fmtNum(entry.amount) });
        case 'youRaise':
            return t('poker.log.youRaise', 'You raise to {amount}.', { amount: fmtNum(entry.amount) });
        case 'aiCheck':
            return t('poker.log.aiCheck', '{name} checks.', { name: seatName(entry.seatId, false) });
        case 'aiCall':
            return t('poker.log.aiCall', '{name} calls {amount}.', { name: seatName(entry.seatId, false), amount: fmtNum(entry.amount) });
        case 'aiFold':
            return t('poker.log.aiFold', '{name} folds.', { name: seatName(entry.seatId, false) });
        case 'aiRaise':
            return t('poker.log.aiRaise', '{name} raises to {amount}.', { name: seatName(entry.seatId, false), amount: fmtNum(entry.amount) });
        default:
            return entry.text || '';
    }
}

function logAction(spec) {
    actionFeed.push({ spec, t: lastNow });
    if (actionFeed.length > 4) actionFeed.shift();
}

function update(now) {
    const dt = Math.min(now - lastNow, 50);
    lastNow = now;
    const motionOn = getTheme().motion === 'on';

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
            const sb = (dealerPos + 1) % 4;
            const bb = (dealerPos + 2) % 4;
            postBlind(sb, smallBlind);
            postBlind(bb, bigBlind);
            currentBet = bigBlind;
            logAction({
                kind: 'blinds',
                sbId: seats[sb].id,
                sbIsPlayer: seats[sb].isPlayer,
                sb: smallBlind,
                bbId: seats[bb].id,
                bbIsPlayer: seats[bb].isPlayer,
                bb: bigBlind
            });
            updateTopHUD();
            startBettingRound((bb + 1) % 4);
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

    const k = motionOn ? (1 - Math.exp(-dt * 0.014)) : 1;
    if (mode !== 'dealing') {
        const allCards = [...seats.flatMap(s => s.hand), ...community];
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
    if (s.folded || s.chips <= 0) return;
    const paid = Math.min(amt, s.chips);
    s.chips -= paid;
    s.bet += paid;
    s.totalBet += paid;
    pot += paid;
    playSfx('pop');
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

function fitText(text, maxWidth, startSize, minSize = 9, weight = 700, family = 'Inter, sans-serif') {
    let size = startSize;
    while (size > minSize) {
        ctx.font = `${weight} ${size}px ${family}`;
        if (ctx.measureText(text).width <= maxWidth) return size;
        size -= 0.5;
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

    // Phase pill centered near top of play area (measured width so longer Bosnian labels never clip)
    const phase = getPhaseDisplayLabel().toUpperCase();
    const maxPhaseW = Math.max(160, w - 32);
    const basePhaseW = Math.min(200, w * (portrait ? 0.44 : 0.28));
    const phaseFontStart = Math.max(10, Math.min(11.5, w * 0.015));
    const phaseFont = fitText(phase, maxPhaseW - 26, phaseFontStart, 8.5, 800, 'JetBrains Mono, monospace');
    ctx.font = `800 ${phaseFont}px JetBrains Mono, monospace`;
    const measuredPhaseW = Math.ceil(ctx.measureText(phase).width) + 26;
    const phaseW = Math.min(maxPhaseW, Math.max(basePhaseW, measuredPhaseW));
    const phaseX = w / 2 - phaseW / 2;
    const phaseY = playTop + 2;

    roundedPanel(phaseX, phaseY, phaseW, 24, 12, pal.panelBg, pal.panelBorder);
    ctx.fillStyle = pal.textMain;
    ctx.textAlign = 'center';
    ctx.font = `800 ${phaseFont}px JetBrains Mono, monospace`;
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
    const potText = t('poker.table.pot', 'POT {amount}', { amount: fmtNum(Math.round(displayPot)) });
    const baseW = Math.min(176, L.w * 0.34);
    const maxW = Math.max(baseW, Math.min(220, L.w * 0.44));
    const potFontStart = Math.max(12, Math.min(16, L.w * 0.021));
    const potFont = fitText(potText, maxW - 24, potFontStart, 10, 800, 'JetBrains Mono, monospace');
    ctx.font = `800 ${potFont}px JetBrains Mono, monospace`;
    const w = Math.min(maxW, Math.max(baseW, Math.ceil(ctx.measureText(potText).width) + 26));
    const h = 38;
    const x = L.pot.x - w / 2;
    const y = L.pot.y - h / 2;

    roundedPanel(x, y, w, h, 19, pal.panelBg, theme.accent, 1.5);
    ctx.fillStyle = pal.potText;
    ctx.textAlign = 'center';
    ctx.font = `800 ${potFont}px JetBrains Mono, monospace`;
    ctx.fillText(potText, L.pot.x, y + 25);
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
        const turnText = isPlayer
            ? t('poker.seat.yourTurn', 'YOUR TURN')
            : t('poker.seat.thinking', 'THINKING…');
        const turnFont = fitText(turnText, infoWidth + 14, Math.max(9, Math.min(11, L.w * 0.014)), 8, 800, 'JetBrains Mono, monospace');
        ctx.fillStyle = theme.accent;
        ctx.font = `800 ${turnFont}px JetBrains Mono, monospace`;
        ctx.fillText(turnText, panelCenterX, panelY - 6);
    }

    const displayName = seatDisplayName(s);
    const nameMax = infoWidth - 16;
    const nameSize = fitText(displayName, nameMax, isPlayer ? 14 : 12, 9, 800);
    ctx.fillStyle = s.folded ? pal.textMuted : (isPlayer ? theme.accent : pal.textMain);
    ctx.font = `800 ${nameSize}px Inter, sans-serif`;
    ctx.fillText(displayName, panelCenterX, panelY + 18);

    const chipsText = formatChips(s.chips);
    const chipsFont = fitText(chipsText, infoWidth - 14, Math.max(10, Math.min(11.5, infoWidth * 0.075)), 8.5, 700, 'JetBrains Mono, monospace');
    ctx.fillStyle = pal.potText;
    ctx.font = `700 ${chipsFont}px JetBrains Mono, monospace`;
    ctx.fillText(chipsText, panelCenterX, panelY + 34);

    if (s.bet > 0 && !s.folded) {
        const betText = t('poker.seat.bet', 'Bet {amount}', { amount: fmtNum(s.bet) });
        const maxBadgeW = infoWidth - 12;
        const baseBadgeW = Math.min(82, infoWidth * 0.52);
        const badgeFont = fitText(betText, maxBadgeW - 14, 10, 8, 800, 'JetBrains Mono, monospace');
        ctx.font = `800 ${badgeFont}px JetBrains Mono, monospace`;
        const measuredBadgeW = Math.ceil(ctx.measureText(betText).width) + 16;
        const badgeW = Math.min(maxBadgeW, Math.max(baseBadgeW, measuredBadgeW));
        roundedPanel(panelCenterX - badgeW / 2, panelY + 38, badgeW, 16, 8, theme.accentSoft, theme.accent, 1);
        ctx.fillStyle = pal.textMain;
        ctx.font = `800 ${badgeFont}px JetBrains Mono, monospace`;
        ctx.fillText(betText, panelCenterX, panelY + 50);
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
        const text = formatActionEntry(item.spec);
        ctx.globalAlpha = alpha;
        const size = fitText(text, maxWidth, 11, 8.5, 600);
        ctx.font = `600 ${size}px Inter, sans-serif`;
        ctx.textAlign = 'left';
        ctx.fillStyle = pal.textMain;
        ctx.fillText(text, feedX, feedY + i * 17);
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
        raiseBtn.textContent = t('poker.btn.raise', 'Raise');
        return;
    }

    slider.min = String(bounds.min);
    slider.max = String(bounds.max);

    let current = Number(slider.value);
    if (!Number.isFinite(current) || current < bounds.min || current > bounds.max) {
        current = Math.min(bounds.max, Math.max(bounds.min, currentBet + bigBlind));
        slider.value = String(current);
    }

    value.textContent = t('poker.slider.to', 'to {amount}', { amount: fmtNum(current) });
    raiseBtn.textContent = current >= bounds.max
        ? t('poker.btn.allIn', 'All-In')
        : t('poker.btn.raiseAmount', 'Raise {amount}', { amount: fmtNum(current) });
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
    // Keep canonical 'Win' | 'Loss' | 'Push' in history records; translate at render time
    handHistory.unshift({
        number: handNumber,
        result,
        amount: wonAmount,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        hand: seats[0].hand.map(c => `${c.rank}${SUIT_ICONS[c.suit]}`),
        board: community.map(c => `${c.rank}${SUIT_ICONS[c.suit]}`),
        actions: actionFeed.map(x => x.spec).slice(-5)
    });
    handHistory = handHistory.slice(0, 30);
    renderHandHistory();
}

function translateHistoryResult(canonicalResult) {
    if (canonicalResult === 'Win') return t('poker.history.win', 'Win');
    if (canonicalResult === 'Loss') return t('poker.history.loss', 'Loss');
    return t('poker.history.push', 'Push');
}

function renderHandHistory() {
    const list = document.getElementById('history-list');
    if (!list) return;

    if (!handHistory.length) {
        list.innerHTML = `<div class="history-item"><small>${t('poker.history.empty', 'No completed hands yet.')}</small></div>`;
        return;
    }

    list.innerHTML = handHistory.map(h => {
        const cls = h.result === 'Win' ? 'win' : h.result === 'Loss' ? 'loss' : 'push';
        const resLabel = translateHistoryResult(h.result);
        const signed = h.amount > 0 ? `+${fmtNum(h.amount)}` : `${fmtNum(h.amount)}`;
        const handTitle = t('poker.history.handNum', 'Hand #{num}', { num: fmtNum(h.number) });
        const boardText = t('poker.history.board', 'Board: {cards}', { cards: h.board.join(' ') || '—' });
        const actionsText = (h.actions || []).map(a => formatActionEntry(a)).join(' · ');
        return `
            <div class="history-item">
                <div class="history-line">
                    <strong>${handTitle}</strong>
                    <strong class="history-result ${cls}">${resLabel} ${signed}</strong>
                </div>
                <small>${h.time} · ${h.hand.join(' ') || '—'}</small>
                <small>${boardText}</small>
                <div class="history-actions">${actionsText}</div>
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
        ? t('poker.btn.call', 'Call')
        : t('poker.btn.callAmount', 'Call {amount}', {
            amount: fmtNum(Math.min(currentBet - seats[0].bet, seats[0].chips))
        });

    if (allInBtn) allInBtn.disabled = !canAct || seats[0].chips <= 0;
    if (newGame) newGame.disabled = (mode === 'dealing' || mode === 'betting' || mode === 'street');

    updateRaiseSlider();
    updateTopHUD();
    updateHandStrengthBadge();
}

function updateOverlay() {
    const btn = document.getElementById('result-new-game');
    if (btn) btn.textContent = t('poker.btn.nextHand', 'Next Hand');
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
                        title: t('poker.action.history', 'Hand History'),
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
                        title: t('poker.action.help', 'Hand Rankings & Rules'),
                        iconHtml: '<i class="fa-regular fa-circle-question"></i>',
                        onClick: () => openModal('help-overlay')
                    }
                ]
            });

            const syncTopbarActionI18n = () => {
                const histBtn = document.getElementById('hand-history-btn');
                if (histBtn) {
                    const txt = t('poker.action.history', 'Hand History');
                    histBtn.title = txt;
                    histBtn.setAttribute('aria-label', txt);
                    histBtn.setAttribute('data-am-label-i18n', 'mobile.history');
                }
                const helpBtn = document.getElementById('poker-help-btn');
                if (helpBtn) {
                    const txt = t('poker.action.help', 'Hand Rankings & Rules');
                    helpBtn.title = txt;
                    helpBtn.setAttribute('aria-label', txt);
                    helpBtn.setAttribute('data-am-label-i18n', 'mobile.rules');
                }
            };
            syncTopbarActionI18n();

            if (window.CGI18n && typeof window.CGI18n.onLangChange === 'function') {
                window.CGI18n.onLangChange(() => {
                    syncTopbarActionI18n();
                    updateTopHUD();
                    updateButtons();
                    updateRaiseSlider();
                    updateHandStrengthBadge();
                    renderHandHistory();
                    if (resultShown) showResultOverlay(lastResultWonAmount, true);
                });
            }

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

        document.getElementById('new-game').addEventListener('click', newHand);
        document.getElementById('fold-btn').addEventListener('click', playerFoldAct);
        document.getElementById('check-btn').addEventListener('click', playerCheckAct);
        document.getElementById('call-btn').addEventListener('click', playerCallAct);

        const raiseSlider = document.getElementById('raise-slider');
        const raiseSliderBtn = document.getElementById('raise-slider-btn');
        const halfBtn = document.getElementById('bet-half-btn');
        const potBtn = document.getElementById('bet-pot-btn');

        if (raiseSlider) raiseSlider.addEventListener('input', updateRaiseSlider);
        if (raiseSliderBtn) raiseSliderBtn.addEventListener('click', commitSliderRaise);
        if (halfBtn) halfBtn.addEventListener('click', () => setPresetRaise(0.5));
        if (potBtn) potBtn.addEventListener('click', () => setPresetRaise(1.0));

        document.getElementById('raise-all-btn').addEventListener('click', () => {
            playerRaiseTo(seats[0].chips + seats[0].bet);
        });

        document.getElementById('mode-cash-btn').addEventListener('click', () => {
            if (tableFormat === 'cash') return;
            tableFormat = 'cash';
            playSfx('click');
            showToast(t('poker.toast.cashMode', 'Cash Table · Blinds 10/20'), 'fa-coins');
            updateTopHUD();
        });

        document.getElementById('mode-tourney-btn').addEventListener('click', () => {
            if (tableFormat === 'tourney') return;
            tableFormat = 'tourney';
            tourneyHands = 0;
            seats.forEach(s => s.chips = 1000);
            saveChips();
            playSfx('click');
            showToast(t('poker.toast.tourneyMode', 'Sit-n-Go · Blinds escalate every 4 hands'), 'fa-trophy');
            mode = 'idle';
            newHand();
        });

        document.getElementById('rebuy-hud-btn').addEventListener('click', performRebuy);
        document.getElementById('result-rebuy-btn').addEventListener('click', performRebuy);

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
            makeSeat('player', 'You', true, null),
            makeSeat('sage', 'Sage', false, AI_PERSONALITIES.sage),
            makeSeat('viper', 'Viper', false, AI_PERSONALITIES.viper),
            makeSeat('ace', 'Ace', false, AI_PERSONALITIES.ace)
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
// Node testability
// ---------------------------------------------------------------------------
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { Card, evaluateCards, evaluate5, compareEval, handLabel, SUITS, RANKS };
}
