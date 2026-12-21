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

function i18nT(key, fallback, params) {
    if (window.CGI18n && typeof window.CGI18n.t === 'function') {
        return window.CGI18n.t(key, fallback, params);
    }
    return fallback !== undefined ? fallback : key;
}

function fmtNum(n) {
    if (window.CGI18n && typeof window.CGI18n.formatNumber === 'function') {
        return window.CGI18n.formatNumber(n);
    }
    return Number(n).toLocaleString();
}

let deck = [];
let playerHand = [];
let dealerHand = [];
let bankroll = readNumber(STORAGE.bankroll, 1000);
let bestBankroll = readNumber(STORAGE.best, Math.max(1000, bankroll));
let bet = Math.min(100, Math.max(MIN_BET, bankroll));
let active = false;
let dealing = false;
let resultState = { key: 'blackjack.msg.choose', fallback: 'Choose your wager and deal.', params: null };
let dealerRevealed = false;

function setResult(key, fallback, params) {
    resultState = { key, fallback, params: params || null };
}

function getResultText() {
    return i18nT(resultState.key, resultState.fallback, resultState.params);
}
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
    if (bankroll > bestBankroll) {
        bestBankroll = bankroll;
        writeNumber(STORAGE.best, bestBankroll);
    }
    writeNumber(STORAGE.bankroll, bankroll);
    document.getElementById('hud-chips').textContent = fmtNum(bankroll);
    document.getElementById('hud-best').textContent = fmtNum(bestBankroll);
    document.getElementById('bet-value').textContent = fmtNum(bet);
    updateButtons();
}

function updateButtons() {
    const canBet = !active && !dealing && bankroll >= MIN_BET;
    document.getElementById('bet-down').disabled = active || dealing || bet <= MIN_BET;
    document.getElementById('bet-up').disabled = active || dealing || bet >= bankroll;
    document.getElementById('deal-btn').disabled = !canBet;
    document.getElementById('deal-btn').textContent = active
        ? i18nT('blackjack.handInPlay', 'Hand In Play')
        : playerHand.length
            ? i18nT('blackjack.nextHand', 'Next Hand')
            : i18nT('blackjack.dealHand', 'Deal Hand');
    document.getElementById('hit-btn').disabled = !active || dealing;
    document.getElementById('stand-btn').disabled = !active || dealing;
    document.getElementById('double-btn').disabled = !active || dealing || playerHand.length !== 2 || bankroll < bet;
    document.getElementById('reset-btn').hidden = active || bankroll >= MIN_BET;
}

async function startRound() {
    if (active || dealing || bankroll < MIN_BET) return;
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
    setResult('blackjack.msg.dealing', 'Dealing…');
    dealCard(playerHand, 0, true);
    dealCard(dealerHand, 260, true);
    dealCard(playerHand, 520, true);
    dealCard(dealerHand, 780, false);
    updateBest();
    draw();
    await wait(780 + DEAL_MS + FLIP_MS + 150);
    dealing = false;
    setResult('blackjack.msg.yourTurn', 'Your turn — hit or stand.');
    if (isBlackjack(playerHand) || isBlackjack(dealerHand)) {
        if (isBlackjack(playerHand) && isBlackjack(dealerHand)) {
            finishRound('push', 'blackjack.msg.bothBj', 'Both have blackjack — push.');
        } else if (isBlackjack(playerHand)) {
            bankroll += bet * 2.5;
            finishRound('win', 'blackjack.msg.playerBj', 'Blackjack! Paid 3:2.');
        } else {
            finishRound('loss', 'blackjack.msg.dealerBj', 'Dealer blackjack.');
        }
        return;
    }
    updateBest();
    draw();
}

async function playerHit() {
    if (!active || dealing) return;
    dealing = true;
    dealCard(playerHand);
    updateButtons();
    draw();
    await wait(DEAL_MS + FLIP_MS + 160);
    dealing = false;
    const total = handValue(playerHand);
    if (total > 21) {
        revealDealer();
        finishRound('loss', 'blackjack.msg.bust', 'Bust — {total}.', { total });
    } else if (total === 21) {
        stand();
    } else {
        setResult('blackjack.msg.hitOrStand', '{total} — hit or stand.', { total });
        updateButtons();
        draw();
    }
}

async function stand() {
    if (!active || dealing) return;
    dealing = true;
    updateButtons();
    setResult('blackjack.msg.dealerTurn', 'Dealer\'s turn…');
    deckShiftTarget = 1;
    draw();
    await wait(600);
    revealDealer();
    setResult('blackjack.msg.dealerReveals', 'Dealer reveals the hidden card…');
    draw();
    await wait(FLIP_MS + 650);
    while (handValue(dealerHand) < 17) {
        setResult('blackjack.msg.dealerDraws', 'Dealer draws…');
        dealCard(dealerHand, 0, true);
        draw();
        await wait(DEAL_MS + FLIP_MS + 160 + 550);
    }
    dealing = false;

    const playerTotal = handValue(playerHand);
    const dealerTotal = handValue(dealerHand);
    if (dealerTotal > 21 || playerTotal > dealerTotal) {
        bankroll += bet * 2;
        if (dealerTotal > 21) {
            finishRound('win', 'blackjack.msg.dealerBust', 'Dealer busts with {dealerTotal} — you win!', { dealerTotal });
        } else {
            finishRound('win', 'blackjack.msg.youWin', 'You win, {playerTotal} to {dealerTotal}.', { playerTotal, dealerTotal });
        }
    } else if (playerTotal === dealerTotal) {
        bankroll += bet;
        finishRound('push', 'blackjack.msg.push', 'Push — both have {total}.', { total: playerTotal });
    } else {
        finishRound('loss', 'blackjack.msg.dealerWins', 'Dealer wins, {dealerTotal} to {playerTotal}.', { dealerTotal, playerTotal });
    }
}

async function doubleDown() {
    if (!active || dealing || playerHand.length !== 2 || bankroll < bet) return;
    bankroll -= bet;
    bet *= 2;
    dealing = true;
    dealCard(playerHand);
    updateBest();
    draw();
    await wait(DEAL_MS + FLIP_MS + 200);
    dealing = false;
    if (handValue(playerHand) > 21) {
        revealDealer();
        const total = handValue(playerHand);
        finishRound('loss', 'blackjack.msg.doubleBust', 'Doubled and bust — {total}.', { total });
    } else {
        await stand();
    }
}

function finishRound(outcome, msgKey, msgFallback, params) {
    revealDealer();
    active = false;
    setResult(msgKey, msgFallback, params);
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
        const hidden = hideHole && index === 1;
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
    const maxTextW = Math.max(120, width - inset * 2 - 24);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = `700 ${Math.max(12, Math.min(16, width * 0.022))}px Inter, sans-serif`;
    ctx.fillText(i18nT('blackjack.dealerLabel', 'DEALER'), centerX, dealerY - 26, maxTextW);
    ctx.fillText(i18nT('blackjack.youLabel', 'YOU'), centerX, playerY - 26, maxTextW);

    if (dealerHand.length) {
        drawHand(dealerHand, centerX, dealerY, cardWidth, cardHeight, active && !dealerRevealed);
        const dealerSeen = dealerHand.filter(c => hasLanded(c, nowTs));
        const dealerScore = active && !dealerRevealed
            ? (dealerHand[0].rank === 'A' ? '11 / 1' : String(handValue([dealerHand[0]])))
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
        ctx.fillText(String(handValue(playerHand.filter(c => hasLanded(c, nowTs)))), centerX, playerY + cardHeight + 19);
    } else {
        drawCard(null, centerX - cardWidth / 2, playerY, cardWidth, cardHeight, true);
    }

    const messageY = Math.min(playerY - 48, (dealerY + cardHeight + playerY) / 2);
    ctx.fillStyle = theme.accent || '#e4572e';
    ctx.font = `700 ${Math.max(14, Math.min(21, width * 0.03))}px Inter, sans-serif`;
    ctx.fillText(getResultText(), centerX, messageY, maxTextW);

    ctx.fillStyle = 'rgba(255,255,255,0.36)';
    ctx.font = `600 10px "JetBrains Mono", monospace`;
    ctx.fillText(i18nT('blackjack.footerNote', 'BLACKJACK  ·  PLAY CHIPS ONLY'), centerX, height - (compact ? 68 : 74), maxTextW);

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
    if (active) return;
    bet = Math.max(MIN_BET, bet - MIN_BET);
    updateBest();
    draw();
});
document.getElementById('bet-up').addEventListener('click', () => {
    if (active) return;
    bet = Math.min(bankroll, bet + MIN_BET);
    updateBest();
    draw();
});
document.getElementById('deal-btn').addEventListener('click', startRound);
document.getElementById('hit-btn').addEventListener('click', playerHit);
document.getElementById('stand-btn').addEventListener('click', stand);
document.getElementById('double-btn').addEventListener('click', doubleDown);
document.getElementById('reset-btn').addEventListener('click', () => {
    if (active || bankroll >= MIN_BET) return;
    bankroll = 1000;
    bet = 100;
    setResult('blackjack.msg.chipsReset', 'Chips reset — good luck!');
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
    const key = event.key.toLowerCase();
    if (key === 'h') playerHit();
    else if (key === 's') stand();
    else if (key === 'd') doubleDown();
    else if (key === 'n' && !active) startRound();
});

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
    const bjHelpBtn = document.getElementById('blackjack-help-btn');
    if (bjHelpBtn) {
        bjHelpBtn.setAttribute('data-i18n-title', 'arcade.howToPlay');
        bjHelpBtn.setAttribute('data-i18n-aria', 'arcade.howToPlay');
        bjHelpBtn.setAttribute('data-am-label-i18n', 'mobile.howToPlay');
        if (window.CGI18n && typeof window.CGI18n.applyDOM === 'function') {
            window.CGI18n.applyDOM(bjHelpBtn);
        }
    }
    CG.onThemeChange(draw);
}

if (window.CGI18n && typeof window.CGI18n.onLangChange === 'function') {
    window.CGI18n.onLangChange(() => {
        updateBest();
        draw();
    });
}

window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
updateBest();
resize();
