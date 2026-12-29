'use strict';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const SUITS = [
    { name: 'hearts', symbol: '♥', red: true },
    { name: 'diamonds', symbol: '♦', red: true },
    { name: 'clubs', symbol: '♣', red: false },
    { name: 'spades', symbol: '♠', red: false }
];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const MIN_BET = 25;
const STORAGE = {
    bankroll: 'blackjack_chips',
    best: 'blackjack_best_chips',
    wins: 'blackjack_wins',
    losses: 'blackjack_losses',
    pushes: 'blackjack_pushes'
};

const PALETTES = {
    stars: ['#133a34', '#0c2725', '#07171a'],
    charcoal: ['#18382e', '#112821', '#0a1713'],
    oled: ['#0f2b22', '#071913', '#010504'],
    slate: ['#234542', '#1b3533', '#132425'],
    editorial: ['#336b4d', '#26533b', '#1a3b2a'],
    sepia: ['#4b6140', '#3b4e32', '#293823'],
    grain: ['#365c47', '#2a4a38', '#1c3427']
};

// ----- MULTIPLAYER STATE (declared at top to avoid TDZ) -----
const mp = {
    active: false,
    mode: '1v1',
    isHost: false,
    localId: 'local',
    playerCount: 1,
    maxHands: 5,
    coopGoal: 2500,
    rng: null,
    ended: false,
    timers: [],
    soloBackup: null,
    table: null,
    host: null
};

let deck = [];
let playerHand = [];
let dealerHand = [];
let bankroll = readNumber(STORAGE.bankroll, 1000);
let bestBankroll = readNumber(STORAGE.best, Math.max(1000, bankroll));
let bet = Math.min(100, Math.max(MIN_BET, bankroll));
let preDoubleBet = null;
let soloSessionId = 0;
let active = false;
let dealing = false;
let result = 'Choose your wager and deal.';
let dealerRevealed = false;
let cssWidth = 0;
let cssHeight = 0;
let animationFrame = 0;
let hasCardMotion = false;
const cardMotions = new Map();
let deckShift = 0;
let deckShiftTarget = 0;
let deckPos = { x: 0, y: 0 };
const DEAL_MS = 520;
const FLIP_MS = 340;

function wait(ms) {
    const t = prefersReducedMotion() ? 0 : ms;
    return new Promise(resolve => window.setTimeout(resolve, t));
}

function hasLanded(card, now) {
    const m = cardMotions.get(card);
    return !(m && m.kind === 'deal' && now < m.start + m.duration);
}

function prefersReducedMotion() {
    return getTheme().motion === 'off' ||
        (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

function animateDeal(card, delay = 0, flip = false) {
    if (prefersReducedMotion()) return;
    const start = performance.now() + delay;
    const motion = { kind: 'deal', start, duration: DEAL_MS };
    if (flip) {
        motion.flipStart = start + DEAL_MS + 60;
        motion.flipDuration = FLIP_MS;
    }
    cardMotions.set(card, motion);
}

function animateFlip(card) {
    if (!card || prefersReducedMotion()) return;
    const now = performance.now();
    const motion = cardMotions.get(card);
    if (motion && motion.kind === 'deal') {
        motion.flipStart = Math.max(now, motion.start + motion.duration);
        motion.flipDuration = FLIP_MS;
        return;
    }
    cardMotions.set(card, { kind: 'flip', start: now, duration: FLIP_MS });
}

function revealDealer() {
    if (dealerRevealed) return;
    dealerRevealed = true;
    animateFlip(dealerHand[1]);
}

function readNumber(key, fallback) {
    try {
        const stored = localStorage.getItem(key);
        if (stored === null || stored.trim() === '') return fallback;
        const value = Number(stored);
        return Number.isFinite(value) && value >= 0 ? value : fallback;
    } catch (error) {
        return fallback;
    }
}

function writeNumber(key, value) {
    if (mp.active || (window.CGMP && CGMP.isActive())) return;
    try {
        localStorage.setItem(key, String(value));
    } catch (error) {
        console.warn(`Unable to save ${key}.`, error);
    }
}

function getTheme() {
    return window.CG && typeof CG.getTheme === 'function'
        ? CG.getTheme()
        : { bg: 'stars', accent: '#e4572e', accentFg: '#ffffff' };
}

function getFeltColors() {
    return PALETTES[getTheme().bg] || PALETTES.stars;
}

function makeDeck() {
    const cards = [];
    SUITS.forEach(suit => RANKS.forEach(rank => cards.push({ rank, suit })));
    for (let i = cards.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    return cards;
}

function handValue(hand) {
    let total = 0;
    let aces = 0;
    hand.forEach(card => {
        if (!card || card.hidden) return;
        if (card.rank === 'A') {
            total += 11;
            aces++;
        } else {
            total += ['J', 'Q', 'K'].includes(card.rank) ? 10 : Number(card.rank);
        }
    });
    while (total > 21 && aces > 0) {
        total -= 10;
        aces--;
    }
    return total;
}

function isBlackjack(hand) {
    return hand.length === 2 && handValue(hand) === 21;
}

function dealCard(hand, delay = 0, flip = true) {
    const card = deck.pop();
    if (card) {
        hand.push(card);
        animateDeal(card, delay, flip);
    }
}

function updateBest() {
    if (!mp.active) {
        if (bankroll > bestBankroll) {
            bestBankroll = bankroll;
            writeNumber(STORAGE.best, bestBankroll);
        }
        writeNumber(STORAGE.bankroll, bankroll);
    }
    document.getElementById('hud-chips').textContent = bankroll.toLocaleString();
    document.getElementById('hud-best').textContent = bestBankroll.toLocaleString();
    document.getElementById('bet-value').textContent = bet.toLocaleString();
    updateButtons();
}

function updateButtons() {
    if (mp.active) {
        const tbl = mp.table;
        const me = tbl && tbl.players ? tbl.players.find(p => p.id === mp.localId) : null;
        const phase = tbl ? tbl.phase : 'betting';
        const myChips = me ? me.chips : bankroll;
        const canAdjustBet = phase === 'betting' && me && !me.lockedBet && myChips >= MIN_BET;
        const canLockBet = canAdjustBet;
        const canNextHand = phase === 'round_over' && mp.isHost && tbl && tbl.handNum < tbl.maxHands;
        const canPlay = phase === 'playing' && me && me.status === 'playing';
        const canDouble = canPlay && me.hand.length === 2 && me.chips >= me.bet;

        document.getElementById('bet-down').disabled = !canAdjustBet || bet <= MIN_BET;
        document.getElementById('bet-up').disabled = !canAdjustBet || bet >= myChips;
        document.getElementById('deal-btn').disabled = !(canLockBet || canNextHand);
        document.getElementById('deal-btn').textContent = canLockBet
            ? 'Lock Bet'
            : (phase === 'betting' && me && me.lockedBet)
                ? 'Bet Locked'
                : canNextHand
                    ? 'Next Hand'
                    : (phase === 'playing' || phase === 'dealer')
                        ? 'Hand In Play'
                        : (me && me.status === 'out')
                            ? 'Busted Out'
                            : 'Waiting…';
        document.getElementById('hit-btn').disabled = !canPlay;
        document.getElementById('stand-btn').disabled = !canPlay;
        document.getElementById('double-btn').disabled = !canDouble;
        document.getElementById('reset-btn').hidden = true;
        return;
    }
    const canBet = !active && !dealing && bankroll >= MIN_BET;
    document.getElementById('bet-down').disabled = active || dealing || bet <= MIN_BET;
    document.getElementById('bet-up').disabled = active || dealing || bet >= bankroll;
    document.getElementById('deal-btn').disabled = !canBet;
    document.getElementById('deal-btn').textContent = active ? 'Hand In Play' : playerHand.length ? 'Next Hand' : 'Deal Hand';
    document.getElementById('hit-btn').disabled = !active || dealing;
    document.getElementById('stand-btn').disabled = !active || dealing;
    document.getElementById('double-btn').disabled = !active || dealing || playerHand.length !== 2 || bankroll < bet;
    document.getElementById('reset-btn').hidden = active || bankroll >= MIN_BET;
}

async function startRound() {
    if (mp.active || active || dealing || bankroll < MIN_BET) return;
    const sid = ++soloSessionId;
    preDoubleBet = null;
    deckShift = 0;
    deckShiftTarget = 0;
    bet = Math.min(bankroll, Math.max(MIN_BET, bet));
    bankroll -= bet;
    deck = makeDeck();
    playerHand = [];
    dealerHand = [];
    active = true;
    dealing = true;
    dealerRevealed = false;
    result = 'Dealing…';
    dealCard(playerHand, 0, true);
    dealCard(dealerHand, 260, true);
    dealCard(playerHand, 520, true);
    dealCard(dealerHand, 780, false);
    updateBest();
    draw();
    await wait(780 + DEAL_MS + FLIP_MS + 150);
    if (mp.active || sid !== soloSessionId) return;
    dealing = false;
    result = 'Your turn — hit or stand.';
    if (isBlackjack(playerHand) || isBlackjack(dealerHand)) {
        if (isBlackjack(playerHand) && isBlackjack(dealerHand)) {
            bankroll += bet;
            finishRound('push', 'Both have blackjack — push.');
        } else if (isBlackjack(playerHand)) {
            bankroll += Math.floor(bet * 2.5);
            finishRound('win', 'Blackjack! Paid 3:2.');
        } else {
            finishRound('loss', 'Dealer blackjack.');
        }
        return;
    }
    updateBest();
    draw();
}

async function playerHit() {
    if (mp.active || !active || dealing) return;
    const sid = soloSessionId;
    dealing = true;
    dealCard(playerHand);
    updateButtons();
    draw();
    await wait(DEAL_MS + FLIP_MS + 160);
    if (mp.active || sid !== soloSessionId) return;
    dealing = false;
    const total = handValue(playerHand);
    if (total > 21) {
        revealDealer();
        finishRound('loss', `Bust — ${total}.`);
    } else if (total === 21) {
        stand();
    } else {
        result = `${total} — hit or stand.`;
        updateButtons();
        draw();
    }
}

async function stand() {
    if (mp.active || !active || dealing) return;
    const sid = soloSessionId;
    dealing = true;
    updateButtons();
    result = 'Dealer\'s turn…';
    deckShiftTarget = 1;
    draw();
    await wait(600);
    if (mp.active || sid !== soloSessionId) return;
    revealDealer();
    result = 'Dealer reveals the hidden card…';
    draw();
    await wait(FLIP_MS + 650);
    if (mp.active || sid !== soloSessionId) return;
    while (handValue(dealerHand) < 17) {
        result = 'Dealer draws…';
        dealCard(dealerHand, 0, true);
        draw();
        await wait(DEAL_MS + FLIP_MS + 160 + 550);
        if (mp.active || sid !== soloSessionId) return;
    }
    dealing = false;

    const playerTotal = handValue(playerHand);
    const dealerTotal = handValue(dealerHand);
    if (dealerTotal > 21 || playerTotal > dealerTotal) {
        bankroll += bet * 2;
        finishRound('win', dealerTotal > 21 ? `Dealer busts with ${dealerTotal} — you win!` : `You win, ${playerTotal} to ${dealerTotal}.`);
    } else if (playerTotal === dealerTotal) {
        bankroll += bet;
        finishRound('push', `Push — both have ${playerTotal}.`);
    } else {
        finishRound('loss', `Dealer wins, ${dealerTotal} to ${playerTotal}.`);
    }
}

async function doubleDown() {
    if (mp.active || !active || dealing || playerHand.length !== 2 || bankroll < bet) return;
    const sid = soloSessionId;
    preDoubleBet = bet;
    bankroll -= bet;
    bet *= 2;
    dealing = true;
    dealCard(playerHand);
    updateBest();
    draw();
    await wait(DEAL_MS + FLIP_MS + 200);
    if (mp.active || sid !== soloSessionId) return;
    dealing = false;
    if (handValue(playerHand) > 21) {
        revealDealer();
        finishRound('loss', `Doubled and bust — ${handValue(playerHand)}.`);
    } else {
        await stand();
    }
}

function finishRound(outcome, message) {
    revealDealer();
    active = false;
    result = message;
    if (!mp.active) {
        if (preDoubleBet !== null) {
            bet = preDoubleBet;
            preDoubleBet = null;
        }
        if (bankroll >= MIN_BET) {
            bet = Math.min(bankroll, Math.max(MIN_BET, bet));
        }
    }
    const key = outcome === 'win' ? STORAGE.wins : outcome === 'loss' ? STORAGE.losses : STORAGE.pushes;
    writeNumber(key, readNumber(key, 0) + 1);
    updateBest();
    draw();
}

function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cssWidth = rect.width;
    cssHeight = rect.height;
    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
}

function drawCard(card, x, y, width, height, faceDown) {
    const radius = Math.max(5, width * 0.09);
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fillStyle = faceDown ? '#203047' : '#f8fafc';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = Math.max(1, width * 0.018);
    ctx.strokeStyle = faceDown ? 'rgba(255,255,255,0.72)' : '#d1d5db';
    ctx.stroke();
    if (faceDown) {
        ctx.beginPath();
        ctx.roundRect(x + width * 0.08, y + height * 0.055, width * 0.84, height * 0.89, radius * 0.65);
        ctx.strokeStyle = 'rgba(255,255,255,0.38)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(x + width * 0.08, y + height * 0.055, width * 0.84, height * 0.89, radius * 0.65);
        ctx.clip();
        ctx.fillStyle = 'rgba(255,255,255,0.13)';
        for (let i = -height; i < width + height; i += 9) {
            ctx.beginPath();
            ctx.moveTo(x + i, y + height * 0.1);
            ctx.lineTo(x + i - height * 0.55, y + height * 0.9);
            ctx.strokeStyle = 'rgba(255,255,255,0.12)';
            ctx.stroke();
        }
        ctx.restore();
    } else if (card) {
        const ink = card.suit.red ? '#c62828' : '#18212b';
        ctx.fillStyle = ink;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.font = `700 ${Math.max(14, width * 0.24)}px Inter, sans-serif`;
        ctx.fillText(card.rank, x + width * 0.11, y + height * 0.08);
        ctx.font = `${Math.max(12, width * 0.2)}px Arial, sans-serif`;
        ctx.fillText(card.suit.symbol, x + width * 0.12, y + height * 0.35);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `${Math.max(25, width * 0.55)}px Arial, sans-serif`;
        ctx.fillText(card.suit.symbol, x + width * 0.5, y + height * 0.56);
    }
    ctx.restore();
}

function drawAnimatedCard(card, x, y, width, height, faceDown, now) {
    let offsetX = 0;
    let offsetY = 0;
    let scale = 1;
    let scaleX = 1;
    let rotation = 0;
    let opacity = 1;
    const motion = cardMotions.get(card);

    if (motion && motion.kind === 'deal') {
        if (now < motion.start) {
            hasCardMotion = true;
            return;
        }
        const progress = Math.max(0, Math.min(1, (now - motion.start) / motion.duration));
        if (progress < 1) {
            const eased = 1 - Math.pow(1 - progress, 3);
            offsetX = (deckPos.x - (x + width / 2)) * (1 - eased);
            offsetY = (deckPos.y - (y + height / 2)) * (1 - eased) - Math.sin(Math.PI * progress) * height * 0.12;
            scale = 0.9 + eased * 0.1;
            rotation = 0.35 * (1 - eased) * (deckPos.x > x ? 1 : -1);
            faceDown = true;
            hasCardMotion = true;
        } else if (motion.flipStart === undefined) {
            cardMotions.delete(card);
        }

        if (motion.flipStart !== undefined) {
            if (now < motion.flipStart) {
                faceDown = true;
                hasCardMotion = true;
            } else {
                const flipProgress = Math.max(0, Math.min(1, (now - motion.flipStart) / motion.flipDuration));
                scaleX = Math.max(0.06, Math.abs(Math.cos(Math.PI * flipProgress)));
                faceDown = flipProgress < 0.5;
                if (flipProgress < 1) hasCardMotion = true;
                else cardMotions.delete(card);
            }
        }
    } else if (motion && motion.kind === 'flip') {
        const progress = Math.max(0, Math.min(1, (now - motion.start) / motion.duration));
        scaleX = Math.max(0.06, Math.abs(Math.cos(Math.PI * progress)));
        faceDown = progress < 0.5;
        if (progress < 1) hasCardMotion = true;
        else cardMotions.delete(card);
    }

    ctx.save();
    ctx.globalAlpha *= opacity;
    ctx.translate(x + width / 2 + offsetX, y + height / 2 + offsetY);
    ctx.rotate(rotation);
    ctx.scale(scale * scaleX, scale);
    drawCard(card, -width / 2, -height / 2, width, height, faceDown);
    ctx.restore();
}

function drawHand(hand, centerX, y, cardWidth, cardHeight, hideHole) {
    const overlap = Math.min(cardWidth * 0.28, 22);
    const spacing = cardWidth - overlap;
    const totalWidth = cardWidth + Math.max(0, hand.length - 1) * spacing;
    const startX = centerX - totalWidth / 2;
    const now = performance.now();
    hand.forEach((card, index) => {
        const hidden = (hideHole && index === 1) || Boolean(card && card.hidden);
        drawAnimatedCard(card, startX + index * spacing, y, cardWidth, cardHeight, hidden, now);
    });
}

function draw() {
    if (!ctx || !cssWidth || !cssHeight) return;
    hasCardMotion = false;
    const width = cssWidth;
    const height = cssHeight;
    const colors = getFeltColors();
    const theme = getTheme();
    const gradient = ctx.createRadialGradient(width * 0.5, height * 0.45, 10, width * 0.5, height * 0.48, Math.max(width, height) * 0.75);
    gradient.addColorStop(0, colors[0]);
    gradient.addColorStop(0.65, colors[1]);
    gradient.addColorStop(1, colors[2]);
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    const inset = Math.min(24, width * 0.045);
    ctx.beginPath();
    ctx.roundRect(inset, inset, width - inset * 2, height - inset * 2, Math.min(160, height * 0.22));
    ctx.strokeStyle = 'rgba(238, 230, 205, 0.17)';
    ctx.lineWidth = 2;
    ctx.stroke();

    const compact = height < 540;
    const cardWidth = Math.max(54, Math.min(88, width / 8.5, height * (compact ? 0.17 : 0.19)));
    const cardHeight = cardWidth * 1.42;
    const centerX = width / 2;
    const dealerY = Math.max(105, height * (compact ? 0.17 : 0.19));
    const controlsTop = document.querySelector('.controls').getBoundingClientRect().top;
    const playerY = Math.min(height * 0.59, controlsTop - cardHeight - 35);
    const palText = theme.isLight ? '#f8fafc' : '#f3f5ef';
    const nowTs = performance.now();

    deckShift += (deckShiftTarget - deckShift) * 0.14;
    if (Math.abs(deckShiftTarget - deckShift) > 0.002) hasCardMotion = true;
    else deckShift = deckShiftTarget;
    const deckX = Math.min(width - inset - cardWidth * 0.8, centerX + cardWidth * 3.4);
    const deckBaseY = dealerY - cardHeight * 0.05;
    const deckY = deckBaseY + deckShift * cardHeight * 0.32;
    deckPos = { x: deckX + cardWidth / 2, y: deckY + cardHeight / 2 };
    const layers = deck.length || active ? Math.max(1, Math.ceil(deck.length / 10)) : 5;
    for (let i = layers - 1; i >= 0; i--) {
        drawCard(null, deckX - i * 1.6, deckY - i * 1.6, cardWidth, cardHeight, true);
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = `700 ${Math.max(12, Math.min(16, width * 0.022))}px Inter, sans-serif`;
    ctx.fillText('DEALER', centerX, dealerY - 26);
    ctx.fillText('YOU', centerX, playerY - 26);

    if (dealerHand.length) {
        drawHand(dealerHand, centerX, dealerY, cardWidth, cardHeight, active && !dealerRevealed);
        const dealerSeen = dealerHand.filter(c => c && !c.hidden && hasLanded(c, nowTs));
        const dealerScore = active && !dealerRevealed
            ? (dealerHand[0] && hasLanded(dealerHand[0], nowTs)
                ? (dealerHand[0].rank === 'A' ? '11 / 1' : String(handValue([dealerHand[0]])))
                : '')
            : String(handValue(dealerSeen));
        ctx.fillStyle = palText;
        ctx.font = `700 ${Math.max(13, width * 0.021)}px "JetBrains Mono", monospace`;
        ctx.fillText(dealerScore, centerX, dealerY + cardHeight + 19);
    } else {
        drawCard(null, centerX - cardWidth / 2, dealerY, cardWidth, cardHeight, true);
    }

    if (playerHand.length) {
        drawHand(playerHand, centerX, playerY, cardWidth, cardHeight, false);
        ctx.fillStyle = palText;
        ctx.font = `700 ${Math.max(13, width * 0.021)}px "JetBrains Mono", monospace`;
        ctx.fillText(String(handValue(playerHand.filter(c => c && !c.hidden && hasLanded(c, nowTs)))), centerX, playerY + cardHeight + 19);
    } else {
        drawCard(null, centerX - cardWidth / 2, playerY, cardWidth, cardHeight, true);
    }

    if (mp.active && mp.table && Array.isArray(mp.table.players)) {
        const others = mp.table.players.filter(p => p.id !== mp.localId);
        if (others.length) {
            const pillW = Math.min(185, Math.max(120, (width - inset * 2 - 24) / Math.max(1, others.length) - 8));
            const pillH = 44;
            const totalW = others.length * pillW + (others.length - 1) * 8;
            let px = centerX - totalW / 2;
            const py = Math.max(dealerY + cardHeight + 30, Math.min(playerY - 96, (dealerY + cardHeight + playerY) / 2 - 48));
            others.forEach(p => {
                ctx.save();
                ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
                ctx.strokeStyle = p.status === 'playing' ? (theme.accent || '#e4572e') : 'rgba(255,255,255,0.2)';
                ctx.lineWidth = p.status === 'playing' ? 1.8 : 1;
                ctx.beginPath();
                ctx.roundRect(px, py, pillW, pillH, 9);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = palText;
                ctx.textAlign = 'center';
                ctx.font = '700 11px Inter, sans-serif';
                ctx.fillText(`${p.name.slice(0, 12)} · $${p.chips.toLocaleString()}`, px + pillW / 2, py + 15);
                const cardsStr = p.hand && p.hand.length
                    ? `${p.hand.map(c => c.rank + (c.suit ? c.suit.symbol : '')).join(' ')} (${handValue(p.hand)})`
                    : (p.lockedBet ? `Bet $${p.bet}` : 'Betting…');
                const tag = p.outcomeText || (p.status === 'bust' ? 'BUST' : p.status === 'blackjack' ? 'BJ!' : p.status === 'stood' ? 'STOOD' : p.status === 'out' ? 'OUT' : '');
                ctx.fillStyle = 'rgba(255,255,255,0.78)';
                ctx.font = '600 10px "JetBrains Mono", monospace';
                ctx.fillText(tag ? `${cardsStr} · ${tag}` : cardsStr, px + pillW / 2, py + 32);
                ctx.restore();
                px += pillW + 8;
            });
        }
    }

    const messageY = Math.min(playerY - 46, (dealerY + cardHeight + playerY) / 2 + (mp.active ? 18 : 0));
    ctx.fillStyle = theme.accent || '#e4572e';
    ctx.font = `700 ${Math.max(14, Math.min(20, width * 0.028))}px Inter, sans-serif`;
    ctx.fillText(result, centerX, messageY);

    ctx.fillStyle = 'rgba(255,255,255,0.42)';
    ctx.font = `600 10px "JetBrains Mono", monospace`;
    const footerText = mp.active && mp.table
        ? (mp.mode === 'coop'
            ? `CO-OP HEIST  ·  HAND ${mp.table.handNum}/${mp.table.maxHands}  ·  GOAL $${mp.coopGoal.toLocaleString()}`
            : `TOURNAMENT  ·  HAND ${mp.table.handNum}/${mp.table.maxHands}  ·  SHARED SHOE`)
        : 'BLACKJACK  ·  PLAY CHIPS ONLY';
    ctx.fillText(footerText, centerX, height - (compact ? 68 : 74));

    if (hasCardMotion && !animationFrame) {
        animationFrame = window.requestAnimationFrame(() => {
            animationFrame = 0;
            draw();
        });
    }
}

function openHelp() {
    const overlay = document.getElementById('help-overlay');
    overlay.classList.add('active');
    overlay.setAttribute('aria-hidden', 'false');
    if (window.CG && CG.sfx) CG.sfx('open');
}

function closeHelp() {
    const overlay = document.getElementById('help-overlay');
    overlay.classList.remove('active');
    overlay.setAttribute('aria-hidden', 'true');
    if (window.CG && CG.sfx) CG.sfx('close');
}

document.getElementById('bet-down').addEventListener('click', () => {
    if (mp.active) {
        if (!mp.table || mp.table.phase !== 'betting') return;
        const me = mp.table.players.find(p => p.id === mp.localId);
        if (!me || me.lockedBet) return;
        bet = Math.max(MIN_BET, bet - MIN_BET);
        updateBest();
        draw();
        return;
    }
    if (active) return;
    bet = Math.max(MIN_BET, bet - MIN_BET);
    updateBest();
    draw();
});
document.getElementById('bet-up').addEventListener('click', () => {
    if (mp.active) {
        if (!mp.table || mp.table.phase !== 'betting') return;
        const me = mp.table.players.find(p => p.id === mp.localId);
        if (!me || me.lockedBet) return;
        bet = Math.min(me.chips, bet + MIN_BET);
        updateBest();
        draw();
        return;
    }
    if (active) return;
    bet = Math.min(bankroll, bet + MIN_BET);
    updateBest();
    draw();
});
document.getElementById('deal-btn').addEventListener('click', () => {
    if (mp.active) {
        if (!mp.table) return;
        if (mp.table.phase === 'betting') {
            mpSendAction({ kind: 'bet', amount: bet });
        } else if (mp.table.phase === 'round_over' && mp.isHost && mp.table.handNum < mp.table.maxHands) {
            mpHostNextHand();
        }
        return;
    }
    startRound();
});
document.getElementById('hit-btn').addEventListener('click', () => {
    if (mp.active) { mpSendAction({ kind: 'hit' }); return; }
    playerHit();
});
document.getElementById('stand-btn').addEventListener('click', () => {
    if (mp.active) { mpSendAction({ kind: 'stand' }); return; }
    stand();
});
document.getElementById('double-btn').addEventListener('click', () => {
    if (mp.active) { mpSendAction({ kind: 'double' }); return; }
    doubleDown();
});
document.getElementById('reset-btn').addEventListener('click', () => {
    if (mp.active || active || bankroll >= MIN_BET) return;
    bankroll = 1000;
    bet = 100;
    result = 'Chips reset — good luck!';
    updateBest();
    draw();
});
document.getElementById('help-close-btn').addEventListener('click', closeHelp);
document.getElementById('help-overlay').addEventListener('click', event => {
    if (event.target === event.currentTarget) closeHelp();
});

window.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
        closeHelp();
        return;
    }
    if (event.target && ['INPUT', 'TEXTAREA', 'BUTTON'].includes(event.target.tagName)) return;
    const helpEl = document.getElementById('help-overlay');
    if (helpEl && helpEl.classList.contains('active')) return;
    const key = event.key.toLowerCase();
    if (mp.active) {
        if (key === 'h') mpSendAction({ kind: 'hit' });
        else if (key === 's') mpSendAction({ kind: 'stand' });
        else if (key === 'd') mpSendAction({ kind: 'double' });
        else if (key === 'n') {
            if (mp.table && mp.table.phase === 'betting') mpSendAction({ kind: 'bet', amount: bet });
            else if (mp.table && mp.table.phase === 'round_over' && mp.isHost && mp.table.handNum < mp.table.maxHands) mpHostNextHand();
        }
        return;
    }
    if (key === 'h') playerHit();
    else if (key === 's') stand();
    else if (key === 'd') doubleDown();
    else if (key === 'n' && !active) startRound();
});

// ----- 2-4P SHARED-TABLE MULTIPLAYER (HOST-AUTHORITATIVE SHOE) -----
function mpClearTimers() {
    while (mp.timers.length) clearTimeout(mp.timers.pop());
}

function mpSchedule(fn, ms) {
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
    if (!window.CGMP || !CGMP.isActive()) return;
    if (typeof CGMP.setStandings === 'function') {
        CGMP.setStandings(rows, statusText);
    } else if (typeof CGMP.setHud === 'function') {
        const me = rows.find(r => r.id === mp.localId) || rows[0];
        const peer = rows.find(r => r.id !== mp.localId) || rows[1];
        CGMP.setHud({
            localLabel: me ? me.name : 'You',
            localValue: me ? me.value : '',
            peerLabel: peer ? peer.name : 'Peer',
            peerValue: peer ? peer.value : '',
            status: statusText || ''
        });
    }
}

function mpBuildShoe() {
    const cards = [];
    for (let d = 0; d < 4; d++) {
        SUITS.forEach(suit => RANKS.forEach(rank => cards.push({ rank, suit })));
    }
    const rng = mp.rng || Math.random;
    for (let i = cards.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    return cards;
}

function mpHostPopCard() {
    if (!mp.host.shoe || mp.host.shoe.length < 20) {
        mp.host.shoe = mpBuildShoe();
    }
    return mp.host.shoe.pop();
}

function mpHostBuildPublicState() {
    const h = mp.host;
    const dealerCards = h.dealerHand.length
        ? (h.dealerRevealed
            ? h.dealerHand.map(c => ({ rank: c.rank, suit: c.suit }))
            : [
                { rank: h.dealerHand[0].rank, suit: h.dealerHand[0].suit },
                ...(h.dealerHand.length > 1 ? [{ hidden: true }] : [])
            ])
        : [];
    return {
        handNum: h.handNum,
        maxHands: h.maxHands,
        phase: h.phase,
        dealerRevealed: h.dealerRevealed,
        dealerCards,
        banner: h.banner,
        coopGoal: h.coopGoal,
        shoeCount: h.shoe.length,
        players: h.players.map(p => ({
            id: p.id,
            name: p.name,
            chips: p.chips,
            bet: p.bet,
            lockedBet: p.lockedBet,
            hand: p.hand.map(c => ({ rank: c.rank, suit: c.suit })),
            status: p.status,
            outcomeText: p.outcomeText,
            left: p.left
        }))
    };
}

function mpHostBroadcast() {
    if (!mp.active || !mp.isHost || !mp.host) return;
    const snap = mpHostBuildPublicState();
    CGMP.send('table_state', snap);
    mpApplyTableState(snap);
}

function mpHostCheckPhaseProgress() {
    const h = mp.host;
    if (!h || !mp.active) return;
    const activePlayers = h.players.filter(p => !p.left && p.status !== 'out');
    if (h.phase === 'betting') {
        if (activePlayers.length === 0) {
            mpHostFinishMatch();
            return;
        }
        if (activePlayers.every(p => p.lockedBet)) {
            mpHostDealHand();
        }
    } else if (h.phase === 'playing') {
        const stillPlaying = activePlayers.some(p => p.status === 'playing');
        if (!stillPlaying) {
            mpHostRunDealer();
        }
    }
}

function mpHostDealHand() {
    const h = mp.host;
    if (!h) return;
    if (h.shoe.length < 36) h.shoe = mpBuildShoe();
    h.dealerHand = [];
    h.dealerRevealed = false;
    h.phase = 'playing';
    h.players.forEach(p => {
        p.hand = [];
        p.outcomeText = '';
        if (p.left || p.status === 'out' || p.chips < MIN_BET) {
            p.status = 'out';
            p.bet = 0;
            return;
        }
        p.bet = Math.max(MIN_BET, Math.min(p.chips, p.bet));
        p.chips -= p.bet;
        p.status = 'playing';
    });

    // Deal 2 cards to each active player + 2 to dealer from shared shoe
    for (let r = 0; r < 2; r++) {
        h.players.forEach(p => {
            if (p.status === 'playing') p.hand.push(mpHostPopCard());
        });
        h.dealerHand.push(mpHostPopCard());
    }

    h.players.forEach(p => {
        if (p.status === 'playing' && isBlackjack(p.hand)) {
            p.status = 'blackjack';
            p.outcomeText = 'Blackjack!';
        }
    });

    h.banner = `Hand ${h.handNum}/${h.maxHands} — Play your hand!`;
    mpHostBroadcast();
    mpHostCheckPhaseProgress();
}

function mpHostRunDealer() {
    const h = mp.host;
    if (!h || h.phase === 'dealer' || h.phase === 'round_over' || h.phase === 'match_over') return;
    h.phase = 'dealer';
    h.dealerRevealed = true;
    h.banner = 'Dealer reveals hole card…';
    mpHostBroadcast();

    const stepDealer = () => {
        if (!mp.active || !mp.host || mp.host.phase !== 'dealer') return;
        const anyAlive = h.players.some(p => !p.left && p.status === 'stood');
        if (anyAlive && handValue(h.dealerHand) < 17) {
            h.dealerHand.push(mpHostPopCard());
            h.banner = `Dealer draws (${handValue(h.dealerHand)})…`;
            mpHostBroadcast();
            mpSchedule(stepDealer, 650);
            return;
        }
        mpHostSettleHand();
    };
    mpSchedule(stepDealer, 750);
}

function mpHostSettleHand() {
    const h = mp.host;
    if (!h) return;
    const dVal = handValue(h.dealerHand);
    const dBJ = isBlackjack(h.dealerHand);

    h.players.forEach(p => {
        if (p.status === 'out' || p.bet <= 0) return;
        const pVal = handValue(p.hand);
        const pBJ = p.status === 'blackjack';
        if (p.status === 'bust') {
            p.outcomeText = `Bust (${pVal})`;
        } else if (dBJ && pBJ) {
            p.chips += p.bet;
            p.outcomeText = 'Push (BJ)';
        } else if (pBJ) {
            p.chips += Math.floor(p.bet * 2.5);
            p.outcomeText = 'Blackjack 3:2!';
        } else if (dBJ) {
            p.outcomeText = 'Dealer BJ';
        } else if (dVal > 21 || pVal > dVal) {
            p.chips += p.bet * 2;
            p.outcomeText = `Win (+${p.bet})`;
        } else if (pVal === dVal) {
            p.chips += p.bet;
            p.outcomeText = 'Push';
        } else {
            p.outcomeText = `Lost (${pVal} vs ${dVal})`;
        }
        p.bet = 0;
    });

    h.phase = 'round_over';
    h.banner = dVal > 21 ? `Dealer busts (${dVal})!` : `Dealer stands on ${dVal}.`;
    mpHostBroadcast();

    const anyoneCanPlay = h.players.some(p => !p.left && p.chips >= MIN_BET);
    if (h.handNum >= h.maxHands || !anyoneCanPlay) {
        mpSchedule(() => mpHostFinishMatch(), 1800);
    } else {
        mpSchedule(() => mpHostNextHand(), 3000);
    }
}

function mpHostNextHand() {
    const h = mp.host;
    if (!h || !mp.active || h.phase !== 'round_over') return;
    mpClearTimers();
    h.handNum++;
    h.phase = 'betting';
    h.dealerHand = [];
    h.dealerRevealed = false;
    h.players.forEach(p => {
        p.hand = [];
        p.outcomeText = '';
        if (p.left || p.chips < MIN_BET) {
            p.status = 'out';
            p.lockedBet = true;
            p.bet = 0;
        } else {
            p.status = 'betting';
            p.lockedBet = false;
            p.bet = Math.min(p.chips, Math.max(MIN_BET, 100));
        }
    });
    h.banner = `Hand ${h.handNum}/${h.maxHands} — Set your wager & Lock Bet!`;
    mpHostBroadcast();
    mpHostCheckPhaseProgress();
}

function mpHostFinishMatch() {
    const h = mp.host;
    if (!h || mp.ended) return;
    mpClearTimers();
    h.phase = 'match_over';
    const payload = {
        mode: mp.mode,
        coopGoal: h.coopGoal,
        handsPlayed: h.handNum,
        players: h.players.map(p => ({ id: p.id, name: p.name, chips: p.chips, left: p.left }))
    };
    CGMP.send('match_over', payload);
    mpShowMatchResult(payload);
}

function mpHostHandleAction(peerId, action) {
    const h = mp.host;
    if (!h || !action || !mp.active) return;
    const p = h.players.find(pl => pl.id === peerId);
    if (!p || p.left || p.status === 'out') return;

    if (action.kind === 'bet' && h.phase === 'betting' && !p.lockedBet) {
        const amt = Math.max(MIN_BET, Math.min(p.chips, Math.floor(Number(action.amount) || MIN_BET)));
        p.bet = amt;
        p.lockedBet = true;
        p.status = 'ready';
        if (window.CG && CG.sfx) CG.sfx('click');
        mpHostBroadcast();
        mpHostCheckPhaseProgress();
        return;
    }

    if (h.phase !== 'playing' || p.status !== 'playing') return;

    if (action.kind === 'hit') {
        p.hand.push(mpHostPopCard());
        const total = handValue(p.hand);
        if (total > 21) {
            p.status = 'bust';
            p.outcomeText = `Bust (${total})`;
        } else if (total === 21) {
            p.status = 'stood';
        }
        mpHostBroadcast();
        mpHostCheckPhaseProgress();
    } else if (action.kind === 'stand') {
        p.status = 'stood';
        mpHostBroadcast();
        mpHostCheckPhaseProgress();
    } else if (action.kind === 'double' && p.hand.length === 2 && p.chips >= p.bet) {
        p.chips -= p.bet;
        p.bet *= 2;
        p.hand.push(mpHostPopCard());
        const total = handValue(p.hand);
        p.status = total > 21 ? 'bust' : 'stood';
        if (total > 21) p.outcomeText = `Bust (${total})`;
        mpHostBroadcast();
        mpHostCheckPhaseProgress();
    }
}

function mpSendAction(action) {
    if (!mp.active || !action) return;
    if (mp.isHost) {
        mpHostHandleAction(mp.localId, action);
    } else {
        CGMP.send('action', action, { toHostOnly: true });
    }
}

function mpApplyTableState(snap) {
    if (!mp.active || !snap) return;
    const prevDealerLen = dealerHand.length;
    const prevPlayerLen = playerHand.length;
    const wasRevealed = dealerRevealed;

    mp.table = snap;
    const me = snap.players.find(p => p.id === mp.localId) || snap.players[0];
    if (me) {
        bankroll = me.chips;
        if (snap.phase !== 'betting' || me.lockedBet) {
            bet = me.bet || Math.min(bankroll, Math.max(MIN_BET, bet));
        } else {
            bet = Math.min(Math.max(MIN_BET, bankroll), Math.max(MIN_BET, bet));
        }
        playerHand = (me.hand || []).map(c => ({ rank: c.rank, suit: c.suit }));
        if (playerHand.length > prevPlayerLen && playerHand.length > 0) {
            animateDeal(playerHand[playerHand.length - 1], 0, true);
            if (window.CG && CG.sfx) CG.sfx('card');
        }
    }

    dealerHand = (snap.dealerCards || []).map(c => c.hidden ? { hidden: true } : { rank: c.rank, suit: c.suit });
    dealerRevealed = Boolean(snap.dealerRevealed);
    if (dealerHand.length > prevDealerLen && dealerHand.length > 0) {
        animateDeal(dealerHand[dealerHand.length - 1], 0, dealerRevealed || dealerHand.length === 1);
    } else if (dealerRevealed && !wasRevealed && dealerHand[1]) {
        animateFlip(dealerHand[1]);
    }

    deck = new Array(Math.max(0, snap.shoeCount || 0));
    active = snap.phase === 'playing' || snap.phase === 'dealer';
    dealing = false;
    deckShiftTarget = snap.phase === 'dealer' ? 1 : 0;

    if (me && snap.phase === 'round_over' && me.outcomeText) {
        result = `${me.outcomeText} · ${snap.banner || ''}`;
    } else if (me && snap.phase === 'playing') {
        result = me.status === 'playing'
            ? `Hand ${snap.handNum}/${snap.maxHands} — Your turn (${handValue(playerHand)})`
            : `You ${me.status === 'bust' ? 'busted' : me.status === 'blackjack' ? 'hit Blackjack' : 'stood'} — waiting for table…`;
    } else {
        result = snap.banner || 'Waiting…';
    }

    const sorted = [...snap.players].sort((a, b) => b.chips - a.chips);
    const rows = sorted.map(p => {
        const tag = p.left
            ? 'Left'
            : p.status === 'playing'
                ? `Playing (${handValue(p.hand)})`
                : p.status === 'betting'
                    ? 'Betting'
                    : p.status === 'ready'
                        ? `Bet $${p.bet}`
                        : p.outcomeText || p.status.toUpperCase();
        return {
            id: p.id,
            name: p.id === mp.localId ? `${p.name} (You)` : p.name,
            value: `$${p.chips.toLocaleString()} · ${tag}`,
            active: p.status === 'playing' || (snap.phase === 'betting' && !p.lockedBet && !p.left && p.status !== 'out'),
            dead: p.left || p.status === 'out'
        };
    });

    let statusText = `Hand ${snap.handNum}/${snap.maxHands}`;
    if (mp.mode === 'coop') {
        const teamChips = snap.players.reduce((s, p) => s + p.chips, 0);
        statusText = `Hand ${snap.handNum}/${snap.maxHands} · Team $${teamChips.toLocaleString()} / $${mp.coopGoal.toLocaleString()}`;
    }
    mpSetStandings(rows, statusText);
    updateBest();
    draw();
}

function mpShowMatchResult(payload) {
    if (!mp.active || mp.ended || !payload) return;
    mp.ended = true;
    const players = payload.players || [];
    const sorted = [...players].sort((a, b) => b.chips - a.chips);

    if (payload.mode === 'coop') {
        const teamChips = players.reduce((s, p) => s + p.chips, 0);
        const won = teamChips >= (payload.coopGoal || mp.coopGoal);
        CGMP.showResult({
            outcome: won ? 'coop-win' : 'coop-loss',
            title: won ? 'Casino Heist Success!' : 'The House Won',
            subtitle: `Combined bankroll finished at $${teamChips.toLocaleString()} (Goal: $${(payload.coopGoal || mp.coopGoal).toLocaleString()}).`,
            stats: [
                { label: 'Team Bankroll', value: `$${teamChips.toLocaleString()}` },
                ...sorted.map(p => ({ label: p.name, value: `$${p.chips.toLocaleString()}` }))
            ]
        });
        return;
    }

    const topChips = sorted.length ? sorted[0].chips : 0;
    const leaders = sorted.filter(p => p.chips === topChips);
    const me = players.find(p => p.id === mp.localId);
    const myChips = me ? me.chips : bankroll;
    let outcome = 'loss';
    let title = sorted[0] ? `${sorted[0].name} Wins the Table!` : 'Tournament Over';
    if (myChips === topChips && leaders.length === 1) {
        outcome = 'win';
        title = 'Table Champion!';
    } else if (myChips === topChips && leaders.length > 1) {
        outcome = 'draw';
        title = 'Split Championship!';
    }
    CGMP.showResult({
        outcome,
        title,
        subtitle: outcome === 'win'
            ? `You finished on top with $${myChips.toLocaleString()} after ${payload.handsPlayed} hands!`
            : outcome === 'draw'
                ? `Tied for first at $${topChips.toLocaleString()} chips.`
                : `Finished with $${myChips.toLocaleString()} vs $${topChips.toLocaleString()}.`,
        stats: sorted.map((p, idx) => ({
            label: `#${idx + 1} ${p.name}`,
            value: `$${p.chips.toLocaleString()}`
        }))
    });
}

if (window.CGMP && typeof CGMP.register === 'function') {
    CGMP.register({
        id: 'blackjack',
        name: 'Blackjack',
        href: 'games/blackjack.html',
        mountTarget: '#topbar-actions',
        maxPlayers: 4,
        modes: [
            {
                id: '1v1',
                label: '5-Hand Tournament (2–4P)',
                desc: 'Shared Host-dealt shoe against the same Dealer. Highest chip stack wins!'
            },
            {
                id: 'coop',
                label: 'Co-op Casino Heist (2–4P)',
                desc: 'Combine your table bankroll to hit the heist target vs the Dealer!'
            }
        ],
        options: [
            {
                id: 'hands',
                label: 'Hands',
                default: '5',
                choices: [
                    { value: '5', label: '5 Hands' },
                    { value: '7', label: '7 Hands' },
                    { value: '10', label: '10 Hands' }
                ]
            }
        ],
        onStart(mpCtx) {
            soloSessionId++;
            preDoubleBet = null;
            mpClearTimers();
            if (!mp.active) {
                mp.soloBackup = { bankroll, bestBankroll, bet };
            }
            const roster = mpGetRoster(mpCtx);
            mp.active = true;
            mp.mode = (mpCtx && mpCtx.mode) || '1v1';
            mp.isHost = Boolean(mpCtx && mpCtx.isHost);
            mp.localId = mpGetLocalId(mpCtx);
            mp.playerCount = Math.max(2, (mpCtx && mpCtx.playerCount) || roster.length);
            mp.maxHands = parseInt(mpCtx && mpCtx.options && mpCtx.options.hands, 10) || 5;
            mp.coopGoal = mp.playerCount * 1000 + mp.playerCount * 250;
            mp.rng = (mpCtx && typeof mpCtx.rng === 'function') ? mpCtx.rng : CGMP.createRng((mpCtx && mpCtx.seed) || 'blackjack');
            mp.ended = false;
            mp.table = null;
            mp.host = null;

            bankroll = 1000;
            bet = 100;
            playerHand = [];
            dealerHand = [];
            dealerRevealed = false;
            active = false;
            dealing = false;

            if (mp.isHost) {
                mp.host = {
                    shoe: mpBuildShoe(),
                    handNum: 1,
                    maxHands: mp.maxHands,
                    phase: 'betting',
                    dealerHand: [],
                    dealerRevealed: false,
                    coopGoal: mp.coopGoal,
                    banner: `Hand 1/${mp.maxHands} — Set your wager & Lock Bet!`,
                    players: roster.map(p => ({
                        id: p.id,
                        name: p.name || 'Player',
                        chips: 1000,
                        bet: 100,
                        lockedBet: false,
                        hand: [],
                        status: 'betting',
                        outcomeText: '',
                        left: false
                    }))
                };
                mpHostBroadcast();
            } else {
                result = 'Waiting for host to open the table…';
                updateBest();
                draw();
            }
        },
        onMessage(type, payload, mpCtx, fromPeerId) {
            if (!mp.active || !payload) return;
            if (type === 'action' && mp.isHost) {
                const senderId = fromPeerId || 'guest-1';
                mpHostHandleAction(senderId, payload);
            } else if (type === 'table_state' && !mp.isHost) {
                mpApplyTableState(payload);
            } else if (type === 'match_over' && !mp.isHost) {
                mpShowMatchResult(payload);
            }
        },
        onPeerLeave(mpCtx) {
            if (!mp.active) return;
            if (mp.isHost && mp.host) {
                const remainingIds = new Set(mpGetRoster(mpCtx).map(p => p.id));
                remainingIds.add(mp.localId);
                mp.host.players.forEach(p => {
                    if (!remainingIds.has(p.id)) {
                        p.left = true;
                        p.lockedBet = true;
                        p.status = 'out';
                    }
                });
                const othersLeft = mp.host.players.filter(p => p.id !== mp.localId && !p.left).length;
                if (othersLeft === 0) {
                    mpHostFinishMatch();
                } else {
                    mpHostBroadcast();
                    mpHostCheckPhaseProgress();
                }
            }
        },
        onExit() {
            soloSessionId++;
            preDoubleBet = null;
            mpClearTimers();
            mp.active = false;
            mp.ended = false;
            mp.table = null;
            mp.host = null;
            mp.rng = null;
            if (mp.soloBackup) {
                bankroll = mp.soloBackup.bankroll;
                bestBankroll = mp.soloBackup.bestBankroll;
                bet = mp.soloBackup.bet;
                mp.soloBackup = null;
            }
            playerHand = [];
            dealerHand = [];
            dealerRevealed = false;
            active = false;
            dealing = false;
            deckShiftTarget = 0;
            result = 'Choose your wager and deal.';
            updateBest();
            draw();
        }
    });
}

if (window.CG) {
    CG.mountActions({
        container: '#topbar-actions',
        extraButtons: [{
            id: 'blackjack-help-btn',
            title: 'How to Play',
            iconHtml: '<i class="fa-regular fa-circle-question"></i>',
            onClick: openHelp
        }]
    });
    CG.onThemeChange(draw);
}

window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
updateBest();
resize();
