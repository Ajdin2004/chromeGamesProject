(function (window, document) {
    'use strict';

    /* ============================================================
       CONSTANTS & CONFIGURATION
       ============================================================ */
    const COLORS = ['red', 'blue', 'green', 'yellow'];
    const COLOR_LABELS = {
        red: 'Red',
        blue: 'Blue',
        green: 'Green',
        yellow: 'Yellow',
        wild: 'Wild'
    };
    const COLOR_ORDER = { red: 0, blue: 1, green: 2, yellow: 3, wild: 4 };
    const VALUE_ORDER = {
        '0': 0, '1': 1, '2': 2, '3': 3, '4': 4,
        '5': 5, '6': 6, '7': 7, '8': 8, '9': 9,
        skip: 10, reverse: 11, draw2: 12, wild: 13, wild4: 14
    };
    const BOT_NAMES = ['Bot Nova', 'Bot Pixel', 'Bot Vega'];
    const BOT_ICONS = ['fa-robot', 'fa-microchip', 'fa-meteor'];
    const STORAGE_WINS_KEY = 'uno_wins';
    const STORAGE_PLAYER_NAME = 'cg_player_name';
    const STORAGE_PLAYER_ICON = 'cg_player_icon';

    /* ============================================================
       DOM REFERENCES (gracefully resolved)
       ============================================================ */
    function $(id) {
        return document.getElementById(id);
    }

    const dom = {
        hudWins: $('hud-wins'),
        hudDeck: $('hud-deck'),
        hudDir: $('hud-dir'),
        hudRuleset: $('hud-ruleset'),
        topbarActions: $('topbar-actions'),

        stage: $('uno-stage'),
        opponentsBar: $('opponents-bar'),

        turnBanner: $('turn-banner'),
        turnDot: $('turn-dot'),
        turnText: $('turn-text'),
        activeColorPill: $('active-color-pill'),
        activeColorLabel: $('active-color-label'),
        drawPileBtn: $('draw-pile-btn'),
        drawPileCount: $('draw-pile-count'),
        discardSlot: $('discard-slot'),
        actionCallout: $('action-callout'),
        statusFeed: $('status-feed'),

        localPlayerName: $('local-player-name'),
        localCardCount: $('local-card-count'),
        localUnoBadge: $('local-uno-badge'),
        drawActionBtn: $('draw-action-btn'),
        passActionBtn: $('pass-action-btn'),
        unoCallBtn: $('uno-call-btn'),
        unoCatchBtn: $('uno-catch-btn'),
        sortHandBtn: $('sort-hand-btn'),
        playerHand: $('player-hand'),

        startOverlay: $('start-overlay'),
        setupRuleUno: $('setup-rule-uno'),
        setupRuleCrazy8: $('setup-rule-crazy8'),
        setupBots1: $('setup-bots-1'),
        setupBots2: $('setup-bots-2'),
        setupBots3: $('setup-bots-3'),
        setupDiffCasual: $('setup-diff-casual'),
        setupDiffSmart: $('setup-diff-smart'),
        startPlayBtn: $('start-play-btn'),
        startMpBtn: $('start-mp-btn'),
        startResumeBtn: $('start-resume-btn'),

        colorOverlay: $('color-overlay'),
        pickRed: $('pick-red'),
        pickBlue: $('pick-blue'),
        pickGreen: $('pick-green'),
        pickYellow: $('pick-yellow'),

        winOverlay: $('win-overlay'),
        winTitle: $('win-title'),
        winSubtitle: $('win-subtitle'),
        winStats: $('win-stats'),
        winPlayAgainBtn: $('win-play-again-btn'),
        winSetupBtn: $('win-setup-btn'),

        helpOverlay: $('help-overlay'),
        helpCloseBtn: $('help-close-btn')
    };

    /* ============================================================
       STORAGE & UTILITY HELPERS
       ============================================================ */
    function readWins() {
        try {
            const raw = window.localStorage.getItem(STORAGE_WINS_KEY);
            const n = parseInt(raw || '0', 10);
            return Number.isFinite(n) && n >= 0 ? n : 0;
        } catch (e) {
            return 0;
        }
    }

    function writeWins(val) {
        const clean = Math.max(0, Math.floor(Number(val) || 0));
        try {
            window.localStorage.setItem(STORAGE_WINS_KEY, String(clean));
        } catch (e) { /* private mode */ }
        if (dom.hudWins) dom.hudWins.textContent = String(clean);
        return clean;
    }

    function incrementWins() {
        return writeWins(readWins() + 1);
    }

    function getLocalProfile() {
        let name = 'You';
        let icon = 'fa-gamepad';
        try {
            const saved = (window.localStorage.getItem(STORAGE_PLAYER_NAME) || '').trim();
            if (saved) name = saved.slice(0, 20);
            const savedIcon = (window.localStorage.getItem(STORAGE_PLAYER_ICON) || '').trim();
            if (savedIcon && /^fa-[a-z0-9-]+$/i.test(savedIcon)) icon = savedIcon;
        } catch (e) { /* ignore */ }
        return { name, icon };
    }

    function sanitizeFaIcon(icon) {
        if (typeof icon === 'string' && /^fa-[a-z0-9-]+$/i.test(icon.trim())) {
            return icon.trim();
        }
        return 'fa-user';
    }

    function escHtml(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function shuffleInPlace(arr, rng) {
        const rand = typeof rng === 'function' ? rng : Math.random;
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(rand() * (i + 1));
            const tmp = arr[i];
            arr[i] = arr[j];
            arr[j] = tmp;
        }
        return arr;
    }

    function deterministicCardRot(cardId, stackIdx, stackLen) {
        if (stackIdx === stackLen - 1) return '0deg';
        let hash = 0;
        const s = String(cardId || stackIdx);
        for (let i = 0; i < s.length; i++) {
            hash = ((hash << 5) - hash + s.charCodeAt(i)) | 0;
        }
        const presets = [-7, -5, -3, 3, 5, 7];
        const deg = presets[Math.abs(hash + stackIdx * 3) % presets.length];
        return `${deg}deg`;
    }

    /* ============================================================
       AUDIO ENGINE (Web Audio synth routed to CG.audio.getBus())
       ============================================================ */
    let fallbackAudioCtx = null;
    let fallbackNoiseBuf = null;

    function isAudioMuted() {
        try {
            if (window.CG && typeof window.CG.isMuted === 'function') {
                return Boolean(window.CG.isMuted());
            }
            return window.localStorage.getItem('sfx_muted') === '1';
        } catch (e) {
            return false;
        }
    }

    function getAudioVolume() {
        try {
            if (window.CG && typeof window.CG.getVolume === 'function') {
                const v = Number(window.CG.getVolume());
                return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.7;
            }
            const raw = window.localStorage.getItem('cg_volume');
            if (raw === null || raw === '') return 0.7;
            const n = parseFloat(raw);
            return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0.7;
        } catch (e) {
            return 0.7;
        }
    }

    function getAudioSink() {
        if (isAudioMuted() || getAudioVolume() <= 0) return null;
        try {
            if (window.CG && window.CG.audio && typeof window.CG.audio.getContext === 'function' && typeof window.CG.audio.getBus === 'function') {
                const ctx = window.CG.audio.getContext();
                const bus = window.CG.audio.getBus();
                if (ctx && bus) return { ctx, bus, scale: 1 };
            }
        } catch (e) { /* fallback */ }

        try {
            if (!fallbackAudioCtx) {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (AC) fallbackAudioCtx = new AC();
            }
            if (!fallbackAudioCtx) return null;
            if (fallbackAudioCtx.state === 'suspended') {
                const p = fallbackAudioCtx.resume();
                if (p && typeof p.catch === 'function') p.catch(() => {});
            }
            return { ctx: fallbackAudioCtx, bus: fallbackAudioCtx.destination, scale: getAudioVolume() * 0.35 };
        } catch (e) {
            return null;
        }
    }

    function synthTone(freq, dur, type, gain, delay, slideTo) {
        const sink = getAudioSink();
        if (!sink) return;
        try {
            const { ctx, bus, scale } = sink;
            const t0 = ctx.currentTime + (delay || 0);
            const safeDur = Math.max(0.02, dur || 0.08);
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = type || 'triangle';
            osc.frequency.setValueAtTime(Math.max(30, freq), t0);
            if (slideTo && slideTo !== freq) {
                osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + safeDur);
            }
            const peak = Math.max(0.001, Math.min(0.24, (gain || 0.08) * scale));
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.linearRampToValueAtTime(peak, t0 + 0.006);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + safeDur);
            osc.connect(g);
            g.connect(bus);
            osc.start(t0);
            osc.stop(t0 + safeDur + 0.02);
        } catch (e) { /* ignore */ }
    }

    function synthNoise(dur, filterFreq, gain, delay) {
        const sink = getAudioSink();
        if (!sink) return;
        try {
            const { ctx, bus, scale } = sink;
            if (!fallbackNoiseBuf || fallbackNoiseBuf.sampleRate !== ctx.sampleRate) {
                const len = Math.floor(ctx.sampleRate * 0.25);
                const buf = ctx.createBuffer(1, len, ctx.sampleRate);
                const data = buf.getChannelData(0);
                for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
                fallbackNoiseBuf = buf;
            }
            const t0 = ctx.currentTime + (delay || 0);
            const safeDur = Math.max(0.02, dur || 0.05);
            const src = ctx.createBufferSource();
            src.buffer = fallbackNoiseBuf;
            const filter = ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(filterFreq || 1800, t0);
            filter.Q.setValueAtTime(1.5, t0);
            const g = ctx.createGain();
            const peak = Math.max(0.001, Math.min(0.18, (gain || 0.06) * scale));
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.linearRampToValueAtTime(peak, t0 + 0.004);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + safeDur);
            src.connect(filter);
            filter.connect(g);
            g.connect(bus);
            src.start(t0);
            src.stop(t0 + safeDur + 0.02);
        } catch (e) { /* ignore */ }
    }

    function cgSfx(cue) {
        try {
            if (window.CG && typeof window.CG.sfx === 'function') {
                window.CG.sfx(cue);
            }
        } catch (e) { /* ignore */ }
    }

    function playUnoSfx(cue) {
        if (isAudioMuted() || getAudioVolume() <= 0) return;
        switch (cue) {
            case 'play':
                cgSfx('card');
                synthTone(340, 0.055, 'triangle', 0.075, 0, 210);
                break;
            case 'draw':
                synthNoise(0.045, 2200, 0.06, 0);
                synthTone(420, 0.055, 'sine', 0.06, 0.01, 560);
                break;
            case 'skip':
                synthTone(659.25, 0.085, 'triangle', 0.09, 0, 622);
                synthTone(493.88, 0.13, 'triangle', 0.09, 0.065, 440);
                break;
            case 'reverse':
                synthTone(392.0, 0.07, 'triangle', 0.08, 0, 523.25);
                synthTone(523.25, 0.07, 'triangle', 0.08, 0.05, 659.25);
                synthTone(659.25, 0.11, 'sine', 0.085, 0.10, 493.88);
                break;
            case 'draw2':
                synthTone(148, 0.13, 'sine', 0.15, 0, 56);
                synthTone(260, 0.08, 'triangle', 0.09, 0.02, 180);
                synthTone(220, 0.10, 'triangle', 0.09, 0.095, 140);
                break;
            case 'wild4':
                synthTone(115, 0.22, 'sine', 0.18, 0, 42);
                synthNoise(0.09, 750, 0.08, 0);
                synthTone(330, 0.08, 'triangle', 0.085, 0.03, 277);
                synthTone(246.94, 0.08, 'triangle', 0.085, 0.09, 196);
                synthTone(196, 0.16, 'triangle', 0.10, 0.15, 146.83);
                break;
            case 'color':
                cgSfx('pop');
                synthTone(587.33, 0.09, 'sine', 0.08, 0, 783.99);
                synthTone(880.0, 0.14, 'triangle', 0.08, 0.06, 1046.5);
                break;
            case 'uno':
                synthTone(523.25, 0.09, 'triangle', 0.11, 0, 523.25);
                synthTone(659.25, 0.09, 'triangle', 0.11, 0.065, 659.25);
                synthTone(1046.5, 0.24, 'triangle', 0.13, 0.13, 1046.5);
                synthTone(783.99, 0.20, 'sine', 0.075, 0.14, 783.99);
                break;
            case 'catch':
                synthTone(270, 0.11, 'sawtooth', 0.085, 0, 185);
                synthTone(185, 0.18, 'sawtooth', 0.09, 0.095, 120);
                synthNoise(0.06, 1100, 0.07, 0);
                break;
            case 'shuffle':
                for (let i = 0; i < 5; i++) {
                    synthNoise(0.032, 1700 + i * 160, 0.055, i * 0.038);
                }
                break;
            case 'win':
                cgSfx('win');
                synthTone(523.25, 0.14, 'triangle', 0.09, 0.02);
                synthTone(659.25, 0.14, 'triangle', 0.09, 0.10);
                synthTone(783.99, 0.16, 'triangle', 0.09, 0.18);
                synthTone(1046.5, 0.30, 'sine', 0.11, 0.26);
                break;
            case 'lose':
                cgSfx('fail');
                synthTone(311.13, 0.15, 'triangle', 0.085, 0.02, 233.08);
                synthTone(220.0, 0.24, 'sine', 0.09, 0.14, 155.56);
                break;
            case 'wrong':
                cgSfx('wrong');
                break;
            case 'click':
            default:
                cgSfx('click');
                break;
        }
    }

    /* ============================================================
       DECK, RULES & CARD HELPERS
       ============================================================ */
    let cardIdSeq = 0;

    function buildDeck(rng) {
        const deck = [];
        for (let c = 0; c < COLORS.length; c++) {
            const color = COLORS[c];
            deck.push({ id: `c${++cardIdSeq}`, color, value: '0' });
            for (let n = 1; n <= 9; n++) {
                const v = String(n);
                deck.push({ id: `c${++cardIdSeq}`, color, value: v });
                deck.push({ id: `c${++cardIdSeq}`, color, value: v });
            }
            const actions = ['skip', 'reverse', 'draw2'];
            for (let a = 0; a < actions.length; a++) {
                deck.push({ id: `c${++cardIdSeq}`, color, value: actions[a] });
                deck.push({ id: `c${++cardIdSeq}`, color, value: actions[a] });
            }
        }
        for (let w = 0; w < 4; w++) {
            deck.push({ id: `c${++cardIdSeq}`, color: 'wild', value: 'wild' });
            deck.push({ id: `c${++cardIdSeq}`, color: 'wild', value: 'wild4' });
        }
        return shuffleInPlace(deck, rng);
    }

    function isWildCard(card, ruleset) {
        if (!card) return false;
        if (card.color === 'wild') return true;
        return ruleset === 'crazy8' && card.value === '8';
    }

    function isStarterNumberCard(card, ruleset) {
        if (!card || card.color === 'wild') return false;
        if (!/^[0-9]$/.test(card.value)) return false;
        if (ruleset === 'crazy8' && card.value === '8') return false;
        return true;
    }

    function canPlayCard(card, topCard, activeColor, ruleset) {
        if (!card || !topCard) return false;
        if (card.color === 'wild') return true;
        if (ruleset === 'crazy8' && card.value === '8') return true;
        if (card.color === activeColor) return true;
        if (card.value === topCard.value) return true;
        return false;
    }

    function getPlayableCards(hand, topCard, activeColor, ruleset) {
        if (!Array.isArray(hand)) return [];
        const out = [];
        for (let i = 0; i < hand.length; i++) {
            if (canPlayCard(hand[i], topCard, activeColor, ruleset)) out.push(hand[i]);
        }
        return out;
    }

    function cardPoints(card) {
        if (!card) return 0;
        if (card.color === 'wild') return 50;
        if (card.value === 'skip' || card.value === 'reverse' || card.value === 'draw2') return 20;
        const n = parseInt(card.value, 10);
        return Number.isFinite(n) ? n : 0;
    }

    function handPoints(hand) {
        if (!Array.isArray(hand)) return 0;
        let sum = 0;
        for (let i = 0; i < hand.length; i++) sum += cardPoints(hand[i]);
        return sum;
    }

    function drawFromDeck(deck, discardPile, count, rng) {
        const drawn = [];
        let reshuffled = false;
        for (let i = 0; i < count; i++) {
            if (deck.length === 0) {
                if (discardPile.length > 1) {
                    const top = discardPile[discardPile.length - 1];
                    const recycled = discardPile.slice(0, -1);
                    discardPile.length = 0;
                    discardPile.push(top);
                    shuffleInPlace(recycled, rng);
                    for (let r = 0; r < recycled.length; r++) deck.push(recycled[r]);
                    reshuffled = true;
                } else {
                    break;
                }
            }
            const card = deck.pop();
            if (card) drawn.push(card);
        }
        return { drawn, reshuffled };
    }

    function countActivePlayers(players) {
        let c = 0;
        for (let i = 0; i < players.length; i++) {
            if (!players[i].left) c++;
        }
        return c;
    }

    function getNextActiveIndex(players, fromIdx, direction, steps) {
        const len = players.length;
        if (!len) return 0;
        const stepCount = Math.max(1, steps || 1);
        const dir = direction >= 0 ? 1 : -1;
        let idx = fromIdx;
        let moved = 0;
        let guard = 0;
        while (moved < stepCount && guard < len * 4) {
            idx = (idx + dir + len) % len;
            guard++;
            if (!players[idx].left) moved++;
        }
        return idx;
    }

    function getCardCornerHtml(card) {
        switch (card.value) {
            case 'skip': return '<i class="fa-solid fa-ban" aria-hidden="true"></i>';
            case 'reverse': return '<i class="fa-solid fa-arrows-rotate" aria-hidden="true"></i>';
            case 'draw2': return '+2';
            case 'wild': return 'W';
            case 'wild4': return '+4';
            default: return escHtml(card.value);
        }
    }

    function getCardCenterHtml(card) {
        switch (card.value) {
            case 'skip': return '<i class="fa-solid fa-ban" aria-hidden="true"></i>';
            case 'reverse': return '<i class="fa-solid fa-arrows-rotate" aria-hidden="true"></i>';
            case 'draw2': return '+2';
            case 'wild': return 'W';
            case 'wild4': return '+4';
            default: return escHtml(card.value);
        }
    }

    function getCardLabel(card, ruleset) {
        if (!card) return 'Card';
        if (card.value === 'wild') return 'Wild';
        if (card.value === 'wild4') return 'Wild +4';
        const colorName = COLOR_LABELS[card.color] || '';
        const valMap = {
            skip: 'Skip',
            reverse: 'Reverse',
            draw2: '+2'
        };
        const vLabel = valMap[card.value] || card.value;
        if (ruleset === 'crazy8' && card.value === '8') {
            return `${colorName} 8 (Crazy Wild)`;
        }
        return `${colorName} ${vLabel}`;
    }

    function sortCards(cards, mode) {
        const copy = cards.slice();
        copy.sort((a, b) => {
            if (mode === 'value') {
                const vd = (VALUE_ORDER[a.value] ?? 99) - (VALUE_ORDER[b.value] ?? 99);
                if (vd !== 0) return vd;
                return (COLOR_ORDER[a.color] ?? 9) - (COLOR_ORDER[b.color] ?? 9);
            }
            const cd = (COLOR_ORDER[a.color] ?? 9) - (COLOR_ORDER[b.color] ?? 9);
            if (cd !== 0) return cd;
            return (VALUE_ORDER[a.value] ?? 99) - (VALUE_ORDER[b.value] ?? 99);
        });
        return copy;
    }

    function getCardInnerHtml(card) {
        const corner = getCardCornerHtml(card);
        const center = getCardCenterHtml(card);
        return (
            '<span class="uno-card-inner">' +
                '<span class="uno-card-corner uno-card-tl">' + corner + '</span>' +
                '<span class="uno-card-oval"></span>' +
                '<span class="uno-card-center">' + center + '</span>' +
                '<span class="uno-card-corner uno-card-br">' + corner + '</span>' +
            '</span>'
        );
    }

    /* ============================================================
       UI & SHARED RUNTIME STATE
       ============================================================ */
    let eventSeq = 0;
    let lastRenderedCalloutId = 0;
    let lastRenderedSfxId = 0;
    let calloutTimer = null;

    const setup = {
        ruleset: 'uno',
        botCount: 3,
        diff: 'smart',
        activeClass: 'active'
    };

    let selectedCardIndex = -1;
    let pendingWildCardId = null;
    let localSortMode = 'none'; // 'none' | 'color' | 'value'
    let mpLocalHandOrder = [];

    /* ============================================================
       SOLO ENGINE STATE
       ============================================================ */
    const solo = {
        started: false,
        active: false,
        ruleset: 'uno',
        diff: 'smart',
        deck: [],
        discardPile: [],
        players: [],
        turnIndex: 0,
        direction: 1,
        activeColor: 'red',
        drawnThisTurn: false,
        drawnCardId: null,
        pendingAutoPass: false,
        statusText: 'Select your setup and start playing!',
        callout: null,
        sfxCue: null,
        timers: [],
        botCatchTimer: null
    };

    /* ============================================================
       MULTIPLAYER STATE (2-4P Host Star Topology)
       ============================================================ */
    const mp = {
        active: false,
        isHost: false,
        localId: 'local',
        mode: 'uno',
        winsNeeded: 1,
        rng: null,
        ended: false,
        timers: [],
        host: null,
        view: null
    };

    function clearSoloTimers() {
        while (solo.timers.length) clearTimeout(solo.timers.pop());
        if (solo.botCatchTimer) {
            clearTimeout(solo.botCatchTimer);
            solo.botCatchTimer = null;
        }
    }

    function scheduleSolo(fn, ms) {
        const id = setTimeout(() => {
            solo.timers = solo.timers.filter(t => t !== id);
            if (!mp.active && solo.active) fn();
        }, ms);
        solo.timers.push(id);
        return id;
    }

    function clearMpTimers() {
        while (mp.timers.length) clearTimeout(mp.timers.pop());
    }

    function scheduleMp(fn, ms) {
        const id = setTimeout(() => {
            mp.timers = mp.timers.filter(t => t !== id);
            if (mp.active && !mp.ended) fn();
        }, ms);
        mp.timers.push(id);
        return id;
    }

    /* ============================================================
       OVERLAYS & CALLOUTS
       ============================================================ */
    function setOverlayOpen(el, open) {
        if (!el) return;
        el.classList.toggle('active', Boolean(open));
        el.setAttribute('aria-hidden', open ? 'false' : 'true');
    }

    function isAnyCgmpModalOpen() {
        return Boolean(
            document.querySelector('.cgmp-overlay.open') ||
            document.querySelector('.cgmp-result-overlay.open')
        );
    }

    function showCallout(text, tone) {
        if (!dom.actionCallout || !text) return;
        if (calloutTimer) {
            clearTimeout(calloutTimer);
            calloutTimer = null;
        }
        dom.actionCallout.classList.remove('show');
        dom.actionCallout.setAttribute('data-tone', tone || 'accent');
        dom.actionCallout.textContent = text;
        // Force reflow so rapid consecutive callouts animate crisply
        void dom.actionCallout.offsetWidth;
        dom.actionCallout.classList.add('show');
        calloutTimer = setTimeout(() => {
            if (dom.actionCallout) dom.actionCallout.classList.remove('show');
            calloutTimer = null;
        }, 1250);
    }

    function openStartOverlay() {
        if (mp.active) return;
        if (dom.startResumeBtn) {
            dom.startResumeBtn.hidden = !(solo.started && solo.active);
        }
        syncSetupButtons();
        setOverlayOpen(dom.startOverlay, true);
        cgSfx('open');
    }

    function closeStartOverlay() {
        setOverlayOpen(dom.startOverlay, false);
    }

    function openColorPicker(cardId) {
        pendingWildCardId = cardId;
        setOverlayOpen(dom.colorOverlay, true);
        cgSfx('open');
        if (dom.pickRed) {
            try { dom.pickRed.focus(); } catch (e) { /* ignore */ }
        }
    }

    function closeColorPicker() {
        pendingWildCardId = null;
        setOverlayOpen(dom.colorOverlay, false);
    }

    function openHelpOverlay() {
        setOverlayOpen(dom.helpOverlay, true);
        cgSfx('open');
    }

    function closeHelpOverlay() {
        setOverlayOpen(dom.helpOverlay, false);
        cgSfx('close');
    }

    function closeWinOverlay() {
        setOverlayOpen(dom.winOverlay, false);
    }

    function detectSetupActiveClass() {
        const candidates = [dom.setupRuleUno, dom.setupBots2, dom.setupDiffSmart];
        for (let i = 0; i < candidates.length; i++) {
            const el = candidates[i];
            if (!el) continue;
            if (el.classList.contains('active') && !el.classList.contains('is-active')) {
                setup.activeClass = 'active';
                return;
            }
            if (el.classList.contains('is-active')) {
                setup.activeClass = 'is-active';
                return;
            }
        }
        setup.activeClass = 'is-active';
    }

    function setSetupPill(el, on) {
        if (!el) return;
        el.classList.toggle('is-active', on);
        el.classList.toggle('active', on);
        el.setAttribute('aria-pressed', on ? 'true' : 'false');
    }

    function syncSetupButtons() {
        setSetupPill(dom.setupRuleUno, setup.ruleset === 'uno');
        setSetupPill(dom.setupRuleCrazy8, setup.ruleset === 'crazy8');
        setSetupPill(dom.setupBots1, setup.botCount === 1);
        setSetupPill(dom.setupBots2, setup.botCount === 2);
        setSetupPill(dom.setupBots3, setup.botCount === 3);
        setSetupPill(dom.setupDiffCasual, setup.diff === 'casual');
        setSetupPill(dom.setupDiffSmart, setup.diff === 'smart');
    }

    /* ============================================================
       VIEW MODEL & DOM RENDERING (Unified Solo + MP)
       ============================================================ */
    function getCurrentView() {
        if (mp.active && mp.view) return mp.view;
        return buildSoloView();
    }

    function buildSoloView() {
        const localPlayer = solo.players[0];
        return {
            isMp: false,
            active: solo.active,
            ruleset: solo.ruleset,
            deckCount: solo.deck.length,
            discardTop3: solo.discardPile.slice(-3),
            activeColor: solo.activeColor,
            direction: solo.direction,
            turnIndex: solo.turnIndex,
            localIndex: 0,
            localId: localPlayer ? localPlayer.id : 'human',
            players: solo.players.map(p => ({
                id: p.id,
                name: p.name,
                icon: p.icon,
                cardCount: p.hand.length,
                unoSafe: p.unoSafe,
                unoVulnerable: p.unoVulnerable,
                left: Boolean(p.left),
                roundWins: p.roundWins || 0,
                isBot: Boolean(p.isBot)
            })),
            myHand: localPlayer ? localPlayer.hand.slice() : [],
            drawnThisTurn: solo.turnIndex === 0 ? solo.drawnThisTurn : false,
            drawnCardId: solo.turnIndex === 0 ? solo.drawnCardId : null,
            pendingAutoPass: solo.turnIndex === 0 ? solo.pendingAutoPass : false,
            unoArmed: localPlayer ? Boolean(localPlayer.unoArmed) : false,
            statusText: solo.statusText,
            callout: solo.callout,
            sfxCue: solo.sfxCue,
            roundNum: 1,
            winsNeeded: 1
        };
    }

    function orderHandForDisplay(view) {
        if (!view || !Array.isArray(view.myHand)) return [];
        if (!view.isMp) return view.myHand;

        // Keep stable client-side ordering across Host snapshots in MP
        const byId = new Map();
        for (let i = 0; i < view.myHand.length; i++) {
            byId.set(view.myHand[i].id, view.myHand[i]);
        }
        const ordered = [];
        const nextOrder = [];
        for (let i = 0; i < mpLocalHandOrder.length; i++) {
            const id = mpLocalHandOrder[i];
            if (byId.has(id)) {
                ordered.push(byId.get(id));
                nextOrder.push(id);
                byId.delete(id);
            }
        }
        byId.forEach((card, id) => {
            ordered.push(card);
            nextOrder.push(id);
        });
        mpLocalHandOrder = nextOrder;
        return ordered;
    }

    function findVulnerableOpponent(view) {
        if (!view || !Array.isArray(view.players)) return null;
        for (let i = 0; i < view.players.length; i++) {
            const p = view.players[i];
            if (p.id !== view.localId && !p.left && p.unoVulnerable && p.cardCount === 1) {
                return p;
            }
        }
        return null;
    }

    /* ============================================================
       VISUAL FX: persistent discard pile + transition animations
       ============================================================ */
    let unoAnimState = null;
    let pileHistory = [];
    let pileFreshId = null;

    function animsOn() {
        const off = (document.documentElement.getAttribute('data-anim') === 'off') ||
            (document.body && document.body.getAttribute('data-anim') === 'off');
        if (off) return false;
        try {
            if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
        } catch (e) { /* ignore */ }
        return typeof Element !== 'undefined' && typeof Element.prototype.animate === 'function';
    }

    function hashStr(s) {
        let h = 0;
        s = String(s);
        for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
        return Math.abs(h);
    }

    function pileTransform(cardId, idx, len) {
        const h = hashStr(cardId);
        const isTop = idx === len - 1;
        const rot = ((h % 29) - 14) * (isTop ? 0.45 : 1);
        const x = (((h >> 3) % 15) - 7) * (isTop ? 0.4 : 1);
        const y = (((h >> 6) % 13) - 6) * (isTop ? 0.4 : 1);
        return { rot: rot.toFixed(1) + 'deg', x: x.toFixed(1) + 'px', y: y.toFixed(1) + 'px' };
    }

    function updatePileHistory(stack) {
        pileFreshId = null;
        if (!stack.length) {
            pileHistory = [];
            return pileHistory;
        }
        const top = stack[stack.length - 1];
        const last = pileHistory.length ? pileHistory[pileHistory.length - 1] : null;
        if (last && last.id === top.id) return pileHistory;
        let linked = -1;
        if (last) {
            for (let i = 0; i < stack.length; i++) {
                if (stack[i].id === last.id) { linked = i; break; }
            }
        }
        if (linked >= 0) {
            pileHistory = pileHistory.concat(stack.slice(linked + 1).map(c => ({ id: c.id, color: c.color, value: c.value })));
            pileFreshId = top.id;
        } else {
            pileHistory = stack.map(c => ({ id: c.id, color: c.color, value: c.value }));
        }
        if (pileHistory.length > 8) pileHistory = pileHistory.slice(-8);
        return pileHistory;
    }

    function elCenter(el) {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        if (!r.width && !r.height) return null;
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
    }

    function playerAnchor(view, idx) {
        if (idx === view.localIndex) {
            return elCenter(dom.playerHand) || elCenter(document.getElementById('player-dock'));
        }
        const p = view.players[idx];
        if (!p) return null;
        const nodes = document.querySelectorAll('.uno-opponent');
        for (let i = 0; i < nodes.length; i++) {
            if (nodes[i].getAttribute('data-player-id') === String(p.id)) return elCenter(nodes[i]);
        }
        return null;
    }

    function floatText(pt, text, tone) {
        if (!pt) return;
        const el = document.createElement('div');
        el.className = 'uno-float-text';
        el.setAttribute('data-tone', tone || 'accent');
        el.textContent = text;
        el.style.left = pt.x + 'px';
        el.style.top = pt.y + 'px';
        document.body.appendChild(el);
        const a = el.animate([
            { transform: 'translate(-50%, -30%) scale(0.6)', opacity: 0 },
            { transform: 'translate(-50%, -90%) scale(1.15)', opacity: 1, offset: 0.25 },
            { transform: 'translate(-50%, -190%) scale(1)', opacity: 0 }
        ], { duration: 1100, easing: 'ease-out' });
        a.onfinish = () => el.remove();
    }

    function flyGhostCard(from, to, delay, rotEnd) {
        if (!from || !to) return;
        const g = document.createElement('div');
        g.className = 'uno-card uno-card-back uno-ghost-card';
        g.innerHTML = '<span class="uno-card-inner"><span class="uno-back-oval">UNO</span></span>';
        g.style.left = from.x + 'px';
        g.style.top = from.y + 'px';
        g.style.opacity = '0';
        document.body.appendChild(g);
        const dx = to.x - from.x, dy = to.y - from.y;
        const a = g.animate([
            { transform: 'translate(-50%, -50%) scale(1.05) rotate(0deg)', opacity: 1 },
            { transform: 'translate(calc(-50% + ' + dx * 0.5 + 'px), calc(-50% + ' + (dy * 0.5 - 40) + 'px)) scale(0.95) rotate(' + (rotEnd / 2) + 'deg)', opacity: 1, offset: 0.55 },
            { transform: 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px)) scale(0.62) rotate(' + rotEnd + 'deg)', opacity: 0.2 }
        ], { duration: 520, delay: delay, easing: 'cubic-bezier(0.3, 0.7, 0.3, 1)', fill: 'both' });
        a.onfinish = () => g.remove();
    }

    function burstRing(slot, tone) {
        if (!slot) return;
        const ring = document.createElement('div');
        ring.className = 'uno-color-burst';
        ring.setAttribute('data-tone', tone || 'accent');
        slot.appendChild(ring);
        const a = ring.animate([
            { transform: 'translate(-50%, -50%) scale(0.5)', opacity: 0.9 },
            { transform: 'translate(-50%, -50%) scale(2.4)', opacity: 0 }
        ], { duration: 700, easing: 'ease-out' });
        a.onfinish = () => ring.remove();
    }

    function retrigger(el, cls) {
        if (!el) return;
        el.classList.remove(cls);
        void el.offsetWidth;
        el.classList.add(cls);
    }

    function runTransitionAnimations(view, prev) {
        if (!animsOn() || !prev || !prev.active || !view.active || prev.n !== view.players.length) return;

        let totalDelta = 0;
        const dec = [], inc = [];
        for (let i = 0; i < view.players.length; i++) {
            const p = view.players[i];
            const before = prev.counts[p.id];
            if (typeof before !== 'number') continue;
            const d = p.cardCount - before;
            totalDelta += Math.abs(d);
            if (d < 0) dec.push({ idx: i, n: -d });
            else if (d > 0) inc.push({ idx: i, n: d });
        }
        if (totalDelta > 14) return;

        const topNow = view.discardTop3 && view.discardTop3.length ? view.discardTop3[view.discardTop3.length - 1] : null;
        const slot = dom.discardSlot;
        const slotPt = elCenter(slot);
        const drawPt = elCenter(dom.drawPileBtn);

        // Card played onto the discard pile: fly from the player who played it
        if (topNow && prev.topId && topNow.id !== prev.topId && slot) {
            const topEl = slot.querySelector('.uno-discard-card.is-top');
            const src = dec.length ? playerAnchor(view, dec[0].idx) : drawPt;
            if (topEl && src && slotPt) {
                const dx = src.x - slotPt.x, dy = src.y - slotPt.y;
                const cs = getComputedStyle(topEl);
                const rot = parseFloat(cs.getPropertyValue('--card-rot')) || 0;
                const px = cs.getPropertyValue('--pile-x').trim() || '0px';
                const py = cs.getPropertyValue('--pile-y').trim() || '0px';
                const startRot = (dx >= 0 ? 1 : -1) * 18;
                const anim = topEl.animate([
                    { transform: 'translate(' + dx + 'px, ' + dy + 'px) scale(' + (dec[0] && dec[0].idx === view.localIndex ? 1.0 : 0.55) + ') rotate(' + startRot + 'deg)', opacity: 0.9 },
                    { transform: 'translate(' + px + ', ' + py + ') scale(1.12) rotate(' + rot + 'deg)', opacity: 1, offset: 0.82 },
                    { transform: 'translate(' + px + ', ' + py + ') scale(1) rotate(' + rot + 'deg)', opacity: 1 }
                ], { duration: 460, easing: 'cubic-bezier(0.25, 0.8, 0.3, 1)' });
                anim.onfinish = () => {
                    slot.animate([
                        { transform: 'scale(1)' },
                        { transform: 'scale(1.05)' },
                        { transform: 'scale(1)' }
                    ], { duration: 220, easing: 'ease-out' });
                };
            }
        }

        // Cards drawn: ghost cards fly from the draw pile to the drawer
        for (let k = 0; k < inc.length; k++) {
            const dst = playerAnchor(view, inc[k].idx);
            const n = Math.min(4, inc[k].n);
            for (let j = 0; j < n; j++) {
                flyGhostCard(drawPt, dst, j * 130, (inc[k].idx === view.localIndex ? 0 : (j % 2 ? 10 : -10)));
            }
            floatText(dst, '+' + inc[k].n, inc[k].n >= 2 ? 'red' : 'accent');
        }

        // Active colour changed
        if (prev.activeColor && view.activeColor !== prev.activeColor) {
            burstRing(slot, view.activeColor);
        }
        // Turn changed
        if (prev.turnIndex !== view.turnIndex) {
            retrigger(dom.turnBanner, 'uno-turn-flash');
        }
        // Direction reversed
        if (prev.direction !== view.direction) {
            const ring = document.getElementById('direction-ring');
            if (ring) {
                ring.animate([{ scale: '1' }, { scale: '1.4', opacity: 0.9 }, { scale: '1' }], { duration: 650, easing: 'ease-in-out' });
            }
            floatText(slotPt, view.direction >= 0 ? '↻ Clockwise' : '↺ Reversed', 'wild');
        }
    }

    function renderView(view) {
        if (!view) return;
        const prevAnim = unoAnimState;
        const fxOn = animsOn();
        let newCardIdx = 0;

        const isMyTurn = view.active && view.turnIndex === view.localIndex && !view.pendingAutoPass;
        const topCard = view.discardTop3 && view.discardTop3.length
            ? view.discardTop3[view.discardTop3.length - 1]
            : null;
        const displayedHand = orderHandForDisplay(view);
        const playableIds = new Set();
        if (isMyTurn && topCard) {
            for (let i = 0; i < displayedHand.length; i++) {
                if (canPlayCard(displayedHand[i], topCard, view.activeColor, view.ruleset)) {
                    playableIds.add(displayedHand[i].id);
                }
            }
        }
        const hasPlayable = playableIds.size > 0;
        const me = view.players[view.localIndex] || null;
        const activePlayer = view.players[view.turnIndex] || null;
        const vulnerableOpp = view.active ? findVulnerableOpponent(view) : null;

        // 1. HUD & Stage attributes
        const shownDeck = (!view.isMp && !solo.started) ? 108 : view.deckCount;
        if (dom.hudWins) dom.hudWins.textContent = String(readWins());
        if (dom.hudDeck) dom.hudDeck.textContent = String(shownDeck);
        if (dom.hudDir) {
            dom.hudDir.textContent = view.direction >= 0 ? '↻ CW' : '↺ CCW';
        }
        if (dom.hudRuleset) {
            dom.hudRuleset.textContent = view.ruleset === 'crazy8' ? 'Crazy 8s' : 'UNO';
        }
        if (dom.stage) {
            dom.stage.setAttribute('data-active-color', view.activeColor || 'red');
            dom.stage.setAttribute('data-direction', view.direction >= 0 ? '1' : '-1');
        }

        // 2. Opponents bar (ordered clockwise starting after local player)
        if (dom.opponentsBar) {
            const orderedOpps = [];
            const total = view.players.length;
            for (let offset = 1; offset < total; offset++) {
                const idx = (view.localIndex + offset) % total;
                orderedOpps.push({ player: view.players[idx], idx });
            }
            const groups = { left: '', top: '', right: '' };
            const nOpp = orderedOpps.length;
            const sideOf = (i) => {
                if (nOpp === 1) return 'top';
                if (nOpp % 2 === 1) {
                    const half = (nOpp - 1) / 2;
                    return i < half ? 'left' : (i === half ? 'top' : 'right');
                }
                return i < nOpp / 2 ? 'left' : 'right';
            };
            for (let i = 0; i < orderedOpps.length; i++) {
                const { player: p, idx } = orderedOpps[i];
                const classes = ['uno-opponent'];
                if (view.active && idx === view.turnIndex && !p.left) classes.push('is-turn');
                if (p.unoSafe && p.cardCount === 1 && !p.left) classes.push('is-uno');
                if (p.unoVulnerable && p.cardCount === 1 && !p.left) classes.push('is-vulnerable');
                if (p.left) classes.push('is-left');

                const showBadge = !p.left && p.cardCount === 1 && (p.unoSafe || p.unoVulnerable);
                const badgeText = p.unoVulnerable ? 'CATCH!' : 'UNO!';
                const visCap = sideOf(i) === 'top' ? 12 : 8;
                const miniCount = p.left ? 0 : Math.min(visCap, Math.max(0, p.cardCount));
                let miniHtml = '';
                for (let m = 0; m < miniCount; m++) {
                    miniHtml += '<span class="uno-card uno-card-back uno-opp-card"><span class="uno-card-inner"><span class="uno-back-oval"></span></span></span>';
                }
                if (!p.left && p.cardCount > visCap) {
                    miniHtml += '<span class="uno-opp-more">+' + (p.cardCount - visCap) + '</span>';
                }
                const cardTxt = p.left
                    ? 'Left'
                    : `${p.cardCount} ${p.cardCount === 1 ? 'card' : 'cards'}` +
                      (view.winsNeeded > 1 ? ` · ${p.roundWins}W` : '');

                groups[sideOf(i)] +=
                  '<div class="uno-seat">' +
                    '<div class="' + classes.join(' ') + '" data-player-id="' + escHtml(p.id) + '">' +
                        '<div class="uno-opp-header">' +
                            '<span class="uno-opp-avatar"><i class="fa-solid ' + sanitizeFaIcon(p.icon) + '" aria-hidden="true"></i></span>' +
                            '<span class="uno-opp-name">' + escHtml(p.name) + '</span>' +
                            '<span class="uno-opp-badge"' + (showBadge ? '' : ' hidden') + '>' + badgeText + '</span>' +
                        '</div>' +
                        '<div class="uno-opp-meta"><span class="uno-opp-count">' + escHtml(cardTxt) + '</span></div>' +
                    '</div>' +
                    '<div class="uno-opp-mini-hand">' + miniHtml + '</div>' +
                  '</div>';
            }
            let oppHtml = '';
            ['left', 'top', 'right'].forEach(side => {
                if (groups[side]) oppHtml += '<div class="uno-opp-group pos-' + side + '">' + groups[side] + '</div>';
            });
            dom.opponentsBar.innerHTML = oppHtml;
        }

        // 3. Center arena (turn banner, active color, draw pile, discard stack, status)
        if (dom.turnBanner) {
            dom.turnBanner.classList.toggle('is-my-turn', isMyTurn);
        }
        if (dom.turnDot) {
            dom.turnDot.setAttribute('data-color', view.activeColor || 'red');
        }
        if (dom.turnText) {
            if (!view.active) {
                dom.turnText.textContent = view.players.length ? 'Round Complete' : 'Ready to Play';
            } else if (isMyTurn) {
                dom.turnText.textContent = view.drawnThisTurn
                    ? 'Your Turn — Play card or Pass'
                    : 'Your Turn';
            } else if (view.turnIndex === view.localIndex && view.pendingAutoPass) {
                dom.turnText.textContent = 'No Playable Card — Passing…';
            } else if (activePlayer) {
                dom.turnText.textContent = `${activePlayer.name}'s Turn`;
            }
        }

        if (dom.activeColorPill) {
            dom.activeColorPill.setAttribute('data-color', view.activeColor || 'red');
        }
        if (dom.activeColorLabel) {
            dom.activeColorLabel.textContent = COLOR_LABELS[view.activeColor] || 'Red';
        }

        const canDrawNow = isMyTurn && !view.drawnThisTurn && !pendingWildCardId;
        const canPassNow = isMyTurn && view.drawnThisTurn && !pendingWildCardId;

        if (dom.drawPileBtn) {
            dom.drawPileBtn.disabled = !canDrawNow;
            dom.drawPileBtn.classList.toggle('is-hint', canDrawNow && !hasPlayable);
        }
        if (dom.drawPileCount) {
            dom.drawPileCount.textContent = String(shownDeck);
        }

        if (dom.discardSlot) {
            const stack = updatePileHistory(view.discardTop3 || []);
            let discardHtml = '';
            for (let i = 0; i < stack.length; i++) {
                const c = stack[i];
                const isTop = i === stack.length - 1;
                const pt = pileTransform(c.id, i, stack.length);
                const wildChosen = isTop && isWildCard(c, view.ruleset);
                const crazyCls = view.ruleset === 'crazy8' && c.value === '8' ? ' is-crazy8' : '';
                discardHtml +=
                    '<div class="uno-card uno-discard-card' + (isTop ? ' is-top' : '') + (isTop && pileFreshId === c.id && fxOn && prevAnim ? ' is-fresh' : '') + crazyCls + '"' +
                        ' data-color="' + escHtml(c.color) + '"' +
                        ' data-value="' + escHtml(c.value) + '"' +
                        (wildChosen ? ' data-chosen-color="' + escHtml(view.activeColor) + '"' : '') +
                        ' style="--card-rot:' + pt.rot + ';--pile-x:' + pt.x + ';--pile-y:' + pt.y + ';--depth:' + (stack.length - 1 - i) + ';"' +
                        ' aria-label="Discard pile: ' + escHtml(getCardLabel(c, view.ruleset)) + (wildChosen ? ', active color ' + COLOR_LABELS[view.activeColor] : '') + '">' +
                        getCardInnerHtml(c) +
                    '</div>';
            }
            dom.discardSlot.innerHTML = discardHtml;
        }

        if (dom.statusFeed) {
            dom.statusFeed.textContent = view.statusText || '';
        }

        // 4. Local player dock & action buttons
        if (dom.localPlayerName) {
            const baseName = me ? me.name : getLocalProfile().name;
            dom.localPlayerName.textContent = view.winsNeeded > 1 && me
                ? `${baseName} (${me.roundWins}/${view.winsNeeded}W)`
                : baseName;
        }
        if (dom.localCardCount) {
            const cnt = displayedHand.length;
            dom.localCardCount.textContent = `${cnt} ${cnt === 1 ? 'card' : 'cards'}`;
        }
        if (dom.localUnoBadge) {
            const showLocalUno = Boolean(
                view.active && me && (
                    (me.cardCount === 1 && me.unoSafe) ||
                    (me.cardCount === 2 && view.unoArmed)
                )
            );
            dom.localUnoBadge.hidden = !showLocalUno;
        }
        if (dom.drawActionBtn) {
            dom.drawActionBtn.disabled = !canDrawNow;
        }
        if (dom.passActionBtn) {
            dom.passActionBtn.hidden = !canPassNow;
            dom.passActionBtn.disabled = !canPassNow;
        }

        const canCallPostDrop = Boolean(view.active && me && me.cardCount === 1 && me.unoVulnerable);
        const canPreArmUno = Boolean(isMyTurn && me && me.cardCount === 2 && hasPlayable && !view.unoArmed && !pendingWildCardId);
        const canCallUno = canCallPostDrop || canPreArmUno;
        if (dom.unoCallBtn) {
            dom.unoCallBtn.disabled = !canCallUno;
            dom.unoCallBtn.classList.toggle('is-urgent', canCallPostDrop);
            dom.unoCallBtn.classList.toggle('is-armed', Boolean(view.unoArmed && me && me.cardCount === 2));
        }
        if (dom.unoCatchBtn) {
            dom.unoCatchBtn.hidden = !vulnerableOpp;
            dom.unoCatchBtn.disabled = !vulnerableOpp;
            if (vulnerableOpp) {
                dom.unoCatchBtn.title = `Catch ${vulnerableOpp.name} (+2 penalty)`;
            }
        }
        if (dom.sortHandBtn) {
            dom.sortHandBtn.disabled = displayedHand.length < 2;
        }

        // 5. Render player hand with dynamic overlap
        if (dom.playerHand) {
            const count = displayedHand.length;
            const overlapPx = count <= 5
                ? -24
                : Math.max(-60, Math.round(-24 - (count - 5) * 4.5));
            const fanMax = Math.min(16, count * 1.8);
            dom.playerHand.style.setProperty('--card-overlap', `${overlapPx}px`);

            if (prevAnim && count > 0 && (count < prevAnim.handIds.size || count - prevAnim.handIds.size >= 4 || !prevAnim.active || (prevAnim.handIds.size > 0 && !displayedHand.some(c => prevAnim.handIds.has(c.id))))) {
                selectedCardIndex = -1; // new round: drop last round's selection
                if (dom.playerHand) {
                    // new cards render under a stationary cursor: suppress stuck hover/focus lift until the pointer moves
                    dom.playerHand.classList.add('no-hover');
                    const clearNoHover = () => { if (dom.playerHand) dom.playerHand.classList.remove('no-hover'); };
                    document.addEventListener('pointermove', clearNoHover, { once: true });
                    document.addEventListener('pointerdown', clearNoHover, { once: true });
                    const ae = document.activeElement;
                    if (ae && dom.playerHand.contains(ae) && typeof ae.blur === 'function') ae.blur();
                }
            }
            if (selectedCardIndex >= count) {
                selectedCardIndex = count - 1;
            }
            if (count === 0) selectedCardIndex = -1;

            let handHtml = '';
            for (let i = 0; i < count; i++) {
                const card = displayedHand[i];
                const playable = playableIds.has(card.id);
                const classes = ['uno-card', playable ? 'is-playable' : 'is-unplayable'];
                if (i === selectedCardIndex) classes.push('is-selected');
                let newDelay = 0;
                if (fxOn && prevAnim && !prevAnim.handIds.has(card.id)) {
                    classes.push('is-new');
                    newDelay = prevAnim.handIds.size === 0 ? i * 0.05 : 0.42 + (newCardIdx++) * 0.13;
                }
                const tFan = count > 1 ? (i - (count - 1) / 2) / ((count - 1) / 2) : 0;
                const fanStyle = '--fan:' + (tFan * fanMax).toFixed(2) + 'deg;--fy:' + (tFan * tFan * 12).toFixed(1) + 'px;--new-delay:' + newDelay.toFixed(2) + 's;';
                if (view.ruleset === 'crazy8' && card.value === '8') classes.push('is-crazy8');

                const label = getCardLabel(card, view.ruleset) + (playable ? ', playable' : '');
                handHtml +=
                    '<button type="button" class="' + classes.join(' ') + '"' +
                        ' data-color="' + escHtml(card.color) + '"' +
                        ' data-value="' + escHtml(card.value) + '"' +
                        ' data-card-index="' + i + '"' +
                        ' data-card-id="' + escHtml(card.id) + '"' +
                        ' style="' + fanStyle + '"' +
                        ' role="listitem"' +
                        ' aria-label="' + escHtml(label) + '"' +
                        (playable ? '' : ' aria-disabled="true"') + '>' +
                        getCardInnerHtml(card) +
                    '</button>';
            }
            dom.playerHand.innerHTML = handHtml;
        }

        // 6. Trigger one-shot callout & SFX strictly once per sequence id
        if (view.callout && view.callout.id > lastRenderedCalloutId) {
            lastRenderedCalloutId = view.callout.id;
            showCallout(view.callout.text, view.callout.tone);
        }
        if (view.sfxCue && view.sfxCue.id > lastRenderedSfxId) {
            lastRenderedSfxId = view.sfxCue.id;
            playUnoSfx(view.sfxCue.cue);
        }

        // 7. Transition animations (play, draw, colour, turn, direction)
        try {
            runTransitionAnimations(view, prevAnim);
        } catch (e) { /* visual only */ }
        const counts = {};
        for (let i = 0; i < view.players.length; i++) counts[view.players[i].id] = view.players[i].cardCount;
        unoAnimState = {
            active: Boolean(view.active),
            n: view.players.length,
            counts: counts,
            topId: topCard ? topCard.id : null,
            activeColor: view.activeColor,
            turnIndex: view.turnIndex,
            direction: view.direction,
            handIds: new Set(displayedHand.map(c => c.id))
        };
    }

    function setEvent(target, calloutText, calloutTone, sfxCue) {
        if (calloutText) {
            target.callout = { id: ++eventSeq, text: calloutText, tone: calloutTone || 'accent' };
        }
        if (sfxCue) {
            target.sfxCue = { id: ++eventSeq, cue: sfxCue };
        }
    }

    /* ============================================================
       SOLO GAME ENGINE & SMART AI BOTS
       ============================================================ */
    function startSoloGame() {
        if (mp.active) return;
        clearSoloTimers();
        closeStartOverlay();
        closeWinOverlay();
        closeColorPicker();

        const profile = getLocalProfile();
        solo.ruleset = setup.ruleset;
        solo.diff = setup.diff;
        solo.started = true;
        solo.active = true;
        solo.deck = buildDeck(Math.random);
        solo.discardPile = [];
        solo.direction = 1;
        solo.turnIndex = 0;
        solo.drawnThisTurn = false;
        solo.drawnCardId = null;
        solo.pendingAutoPass = false;
        solo.callout = null;
        solo.sfxCue = null;
        selectedCardIndex = -1;
        localSortMode = 'none';
        unoAnimState = null;
        pileHistory = [];

        solo.players = [{
            id: 'human',
            name: profile.name || 'You',
            icon: profile.icon || 'fa-gamepad',
            hand: [],
            unoSafe: false,
            unoVulnerable: false,
            unoArmed: false,
            left: false,
            roundWins: 0,
            isBot: false
        }];

        const bots = Math.max(1, Math.min(3, setup.botCount));
        for (let b = 0; b < bots; b++) {
            solo.players.push({
                id: `bot-${b + 1}`,
                name: BOT_NAMES[b] || `Bot ${b + 1}`,
                icon: BOT_ICONS[b] || 'fa-robot',
                hand: [],
                unoSafe: false,
                unoVulnerable: false,
                unoArmed: false,
                left: false,
                roundWins: 0,
                isBot: true
            });
        }

        // Deal 7 cards to each player
        for (let r = 0; r < 7; r++) {
            for (let p = 0; p < solo.players.length; p++) {
                const c = solo.deck.pop();
                if (c) solo.players[p].hand.push(c);
            }
        }

        // Flip first non-Wild number card to start discard pile
        const skipped = [];
        let starter = null;
        while (solo.deck.length > 0) {
            const candidate = solo.deck.pop();
            if (isStarterNumberCard(candidate, solo.ruleset)) {
                starter = candidate;
                break;
            }
            skipped.push(candidate);
        }
        if (skipped.length) {
            for (let i = 0; i < skipped.length; i++) solo.deck.push(skipped[i]);
            shuffleInPlace(solo.deck, Math.random);
        }
        if (!starter) starter = solo.deck.pop();
        solo.discardPile.push(starter);
        solo.activeColor = COLORS.includes(starter.color) ? starter.color : 'red';

        solo.statusText = `Cards dealt! ${getCardLabel(starter, solo.ruleset)} starts — your turn.`;
        setEvent(solo, null, null, 'shuffle');
        renderView(buildSoloView());
    }

    function soloClearOtherVulnerabilities(exceptIdx) {
        for (let i = 0; i < solo.players.length; i++) {
            if (i !== exceptIdx) {
                solo.players[i].unoVulnerable = false;
            }
        }
        if (solo.botCatchTimer && exceptIdx !== 0) {
            clearTimeout(solo.botCatchTimer);
            solo.botCatchTimer = null;
        }
    }

    function soloScheduleBotCatchOnHuman() {
        if (solo.botCatchTimer) clearTimeout(solo.botCatchTimer);
        const delay = solo.diff === 'smart'
            ? (1450 + Math.floor(Math.random() * 250))
            : (2300 + Math.floor(Math.random() * 400));

        solo.botCatchTimer = setTimeout(() => {
            solo.botCatchTimer = null;
            if (mp.active || !solo.active) return;
            const human = solo.players[0];
            if (!human || !human.unoVulnerable || human.hand.length !== 1) return;

            const bots = solo.players.filter(p => p.isBot && !p.left);
            const catcher = bots[Math.floor(Math.random() * bots.length)] || { name: 'Bot' };
            const res = drawFromDeck(solo.deck, solo.discardPile, 2, Math.random);
            for (let i = 0; i < res.drawn.length; i++) human.hand.push(res.drawn[i]);
            human.unoVulnerable = false;
            human.unoSafe = false;
            human.unoArmed = false;

            solo.statusText = `${catcher.name} caught you without calling UNO! (+2 cards)`;
            setEvent(solo, 'CAUGHT +2!', 'red', 'catch');
            renderView(buildSoloView());
        }, delay);
    }

    function soloCommitPlay(playerIdx, cardId, chosenColor) {
        if (!solo.active || playerIdx !== solo.turnIndex) return;
        const player = solo.players[playerIdx];
        if (!player) return;
        const cardPos = player.hand.findIndex(c => c.id === cardId);
        if (cardPos === -1) return;
        const card = player.hand[cardPos];
        const topCard = solo.discardPile[solo.discardPile.length - 1];
        if (!canPlayCard(card, topCard, solo.activeColor, solo.ruleset)) return;

        // Clear any earlier vulnerability on other players once a new card is played
        soloClearOtherVulnerabilities(playerIdx);

        player.hand.splice(cardPos, 1);
        solo.discardPile.push(card);
        solo.drawnThisTurn = false;
        solo.drawnCardId = null;
        solo.pendingAutoPass = false;

        const wildPlay = isWildCard(card, solo.ruleset);
        const nextColor = wildPlay
            ? (COLORS.includes(chosenColor) ? chosenColor : 'red')
            : card.color;
        solo.activeColor = nextColor;

        // Check immediate round win
        if (player.hand.length === 0) {
            player.unoSafe = false;
            player.unoVulnerable = false;
            player.unoArmed = false;
            soloFinishRound(playerIdx);
            return;
        }

        // Check UNO status on dropping to 1 card
        let unoAnnounced = false;
        if (player.hand.length === 1) {
            if (player.unoArmed) {
                player.unoSafe = true;
                player.unoVulnerable = false;
                player.unoArmed = false;
                unoAnnounced = true;
            } else {
                player.unoSafe = false;
                player.unoVulnerable = true;
                if (playerIdx === 0) {
                    soloScheduleBotCatchOnHuman();
                }
            }
        } else {
            player.unoSafe = false;
            player.unoVulnerable = false;
            player.unoArmed = false;
        }

        // Apply card effect
        const activeCount = countActivePlayers(solo.players);
        let nextTurn = getNextActiveIndex(solo.players, playerIdx, solo.direction, 1);
        let calloutText = '';
        let calloutTone = nextColor;
        let sfxCue = 'play';
        let statusMsg = `${player.name} played ${getCardLabel(card, solo.ruleset)}.`;
        let reshuffledAny = false;

        if (card.value === 'skip') {
            const skippedIdx = getNextActiveIndex(solo.players, playerIdx, solo.direction, 1);
            nextTurn = getNextActiveIndex(solo.players, playerIdx, solo.direction, 2);
            calloutText = 'SKIP!';
            sfxCue = 'skip';
            statusMsg = `${player.name} skipped ${solo.players[skippedIdx].name}!`;
        } else if (card.value === 'reverse') {
            solo.direction *= -1;
            if (activeCount === 2) {
                nextTurn = playerIdx;
                calloutText = 'REVERSE!';
                sfxCue = 'reverse';
                statusMsg = `${player.name} played Reverse — plays again!`;
            } else {
                nextTurn = getNextActiveIndex(solo.players, playerIdx, solo.direction, 1);
                calloutText = 'REVERSE!';
                sfxCue = 'reverse';
                statusMsg = `${player.name} reversed play direction!`;
            }
        } else if (card.value === 'draw2') {
            const victimIdx = getNextActiveIndex(solo.players, playerIdx, solo.direction, 1);
            const victim = solo.players[victimIdx];
            const res = drawFromDeck(solo.deck, solo.discardPile, 2, Math.random);
            reshuffledAny = res.reshuffled;
            for (let i = 0; i < res.drawn.length; i++) victim.hand.push(res.drawn[i]);
            victim.unoSafe = false;
            victim.unoVulnerable = false;
            victim.unoArmed = false;
            nextTurn = getNextActiveIndex(solo.players, playerIdx, solo.direction, 2);
            calloutText = '+2!';
            sfxCue = 'draw2';
            statusMsg = `${player.name} hit ${victim.name} with +2!`;
        } else if (card.value === 'wild4') {
            const victimIdx = getNextActiveIndex(solo.players, playerIdx, solo.direction, 1);
            const victim = solo.players[victimIdx];
            const res = drawFromDeck(solo.deck, solo.discardPile, 4, Math.random);
            reshuffledAny = res.reshuffled;
            for (let i = 0; i < res.drawn.length; i++) victim.hand.push(res.drawn[i]);
            victim.unoSafe = false;
            victim.unoVulnerable = false;
            victim.unoArmed = false;
            nextTurn = getNextActiveIndex(solo.players, playerIdx, solo.direction, 2);
            calloutText = '+4!';
            calloutTone = nextColor;
            sfxCue = 'wild4';
            statusMsg = `${player.name} dropped Wild +4 (${COLOR_LABELS[nextColor]}) on ${victim.name}!`;
        } else if (card.value === 'wild') {
            calloutText = `${COLOR_LABELS[nextColor].toUpperCase()}!`;
            calloutTone = nextColor;
            sfxCue = 'color';
            statusMsg = `${player.name} played Wild and chose ${COLOR_LABELS[nextColor]}.`;
        } else if (solo.ruleset === 'crazy8' && card.value === '8') {
            calloutText = `CRAZY 8!`;
            calloutTone = nextColor;
            sfxCue = 'color';
            statusMsg = `${player.name} played Crazy 8 and chose ${COLOR_LABELS[nextColor]}!`;
        }

        if (unoAnnounced) {
            calloutText = calloutText ? `UNO! ${calloutText}` : 'UNO!';
            calloutTone = 'accent';
            sfxCue = 'uno';
            statusMsg += ` ${player.name} called UNO!`;
        } else if (player.unoVulnerable && playerIdx === 0) {
            statusMsg += ' Call UNO before a bot catches you!';
        }

        if (reshuffledAny) {
            statusMsg += ' (Discard reshuffled)';
        }

        solo.turnIndex = nextTurn;
        solo.statusText = statusMsg;
        setEvent(solo, calloutText || null, calloutTone, sfxCue);
        renderView(buildSoloView());

        soloMaybeRunBotTurn();
    }

    function soloHumanDraw() {
        if (!solo.active || solo.turnIndex !== 0 || solo.drawnThisTurn || solo.pendingAutoPass) return;
        const human = solo.players[0];
        const res = drawFromDeck(solo.deck, solo.discardPile, 1, Math.random);
        if (!res.drawn.length) {
            solo.statusText = 'Deck is empty — passing turn.';
            solo.turnIndex = getNextActiveIndex(solo.players, 0, solo.direction, 1);
            setEvent(solo, null, null, 'click');
            renderView(buildSoloView());
            soloMaybeRunBotTurn();
            return;
        }
        const drawnCard = res.drawn[0];
        human.hand.push(drawnCard);
        human.unoSafe = false;
        human.unoVulnerable = false;
        human.unoArmed = false;
        if (solo.botCatchTimer) {
            clearTimeout(solo.botCatchTimer);
            solo.botCatchTimer = null;
        }

        const topCard = solo.discardPile[solo.discardPile.length - 1];
        const playable = canPlayCard(drawnCard, topCard, solo.activeColor, solo.ruleset);
        solo.drawnThisTurn = true;
        solo.drawnCardId = drawnCard.id;
        selectedCardIndex = human.hand.length - 1;

        const reshuffleNote = res.reshuffled ? ' Deck reshuffled!' : '';
        if (playable) {
            solo.pendingAutoPass = false;
            solo.statusText = `You drew ${getCardLabel(drawnCard, solo.ruleset)} — play it now or Pass.${reshuffleNote}`;
            setEvent(solo, res.reshuffled ? 'RESHUFFLE!' : null, 'accent', res.reshuffled ? 'shuffle' : 'draw');
            renderView(buildSoloView());
        } else {
            solo.pendingAutoPass = true;
            solo.statusText = `You drew ${getCardLabel(drawnCard, solo.ruleset)} — no play, passing turn…${reshuffleNote}`;
            setEvent(solo, res.reshuffled ? 'RESHUFFLE!' : null, 'accent', res.reshuffled ? 'shuffle' : 'draw');
            renderView(buildSoloView());
            scheduleSolo(() => {
                solo.drawnThisTurn = false;
                solo.drawnCardId = null;
                solo.pendingAutoPass = false;
                solo.turnIndex = getNextActiveIndex(solo.players, 0, solo.direction, 1);
                solo.statusText = `${solo.players[solo.turnIndex].name}'s turn.`;
                renderView(buildSoloView());
                soloMaybeRunBotTurn();
            }, 560);
        }
    }

    function soloHumanPass() {
        if (!solo.active || solo.turnIndex !== 0 || !solo.drawnThisTurn || solo.pendingAutoPass) return;
        solo.drawnThisTurn = false;
        solo.drawnCardId = null;
        solo.turnIndex = getNextActiveIndex(solo.players, 0, solo.direction, 1);
        solo.statusText = `You passed. ${solo.players[solo.turnIndex].name}'s turn.`;
        setEvent(solo, null, null, 'click');
        renderView(buildSoloView());
        soloMaybeRunBotTurn();
    }

    function soloHumanCallUno() {
        if (!solo.active) return;
        const human = solo.players[0];
        if (!human) return;
        if (human.hand.length === 1 && human.unoVulnerable) {
            human.unoSafe = true;
            human.unoVulnerable = false;
            if (solo.botCatchTimer) {
                clearTimeout(solo.botCatchTimer);
                solo.botCatchTimer = null;
            }
            solo.statusText = 'You shouted UNO just in time!';
            setEvent(solo, 'UNO!', 'accent', 'uno');
            renderView(buildSoloView());
            return;
        }
        const topCard = solo.discardPile[solo.discardPile.length - 1];
        const hasPlay = getPlayableCards(human.hand, topCard, solo.activeColor, solo.ruleset).length > 0;
        if (solo.turnIndex === 0 && human.hand.length === 2 && hasPlay && !human.unoArmed) {
            human.unoArmed = true;
            solo.statusText = 'UNO armed! Play your card.';
            setEvent(solo, 'UNO!', 'accent', 'uno');
            renderView(buildSoloView());
        }
    }

    function soloHumanCatch(targetId) {
        if (!solo.active) return;
        const target = solo.players.find(p =>
            p.id !== 'human' &&
            !p.left &&
            p.unoVulnerable &&
            p.hand.length === 1 &&
            (!targetId || p.id === targetId)
        );
        if (!target) return;
        const res = drawFromDeck(solo.deck, solo.discardPile, 2, Math.random);
        for (let i = 0; i < res.drawn.length; i++) target.hand.push(res.drawn[i]);
        target.unoVulnerable = false;
        target.unoSafe = false;
        target.unoArmed = false;

        solo.statusText = `Caught! ${target.name} forgot to call UNO (+2 cards).`;
        setEvent(solo, 'CAUGHT +2!', 'red', 'catch');
        renderView(buildSoloView());
    }

    function pickBotWildColor(hand, diff) {
        const counts = { red: 0, blue: 0, green: 0, yellow: 0 };
        for (let i = 0; i < hand.length; i++) {
            const c = hand[i];
            if (COLORS.includes(c.color)) counts[c.color]++;
        }
        if (diff === 'casual' && Math.random() < 0.45) {
            return COLORS[Math.floor(Math.random() * COLORS.length)];
        }
        let bestCount = -1;
        let bestColors = [];
        for (let i = 0; i < COLORS.length; i++) {
            const col = COLORS[i];
            if (counts[col] > bestCount) {
                bestCount = counts[col];
                bestColors = [col];
            } else if (counts[col] === bestCount) {
                bestColors.push(col);
            }
        }
        return bestColors[Math.floor(Math.random() * bestColors.length)] || 'red';
    }

    function chooseBotCard(bot, playable, nextPlayer, ruleset, diff) {
        if (!playable.length) return null;
        if (playable.length === 1) return playable[0];

        const nonWilds = playable.filter(c => !isWildCard(c, ruleset));

        if (diff === 'casual') {
            if (nonWilds.length && Math.random() < 0.78) {
                return nonWilds[Math.floor(Math.random() * nonWilds.length)];
            }
            return playable[Math.floor(Math.random() * playable.length)];
        }

        // Smart AI
        const nextDanger = nextPlayer && nextPlayer.hand.length <= 2;
        if (nextDanger) {
            const attackOrder = ['wild4', 'draw2', 'skip', 'reverse'];
            for (let i = 0; i < attackOrder.length; i++) {
                const hit = playable.find(c => c.value === attackOrder[i]);
                if (hit) return hit;
            }
        }

        if (nonWilds.length) {
            const colorFreq = { red: 0, blue: 0, green: 0, yellow: 0 };
            for (let i = 0; i < bot.hand.length; i++) {
                if (COLORS.includes(bot.hand[i].color)) colorFreq[bot.hand[i].color]++;
            }
            let bestCard = nonWilds[0];
            let bestScore = -999;
            for (let i = 0; i < nonWilds.length; i++) {
                const c = nonWilds[i];
                let score = cardPoints(c) * 1.15 + (colorFreq[c.color] || 0) * 4;
                if (c.value === 'draw2' || c.value === 'skip' || c.value === 'reverse') score += 8;
                score += Math.random() * 2;
                if (score > bestScore) {
                    bestScore = score;
                    bestCard = c;
                }
            }
            return bestCard;
        }

        // Only wilds playable: prefer regular wild/crazy8 over wild4 unless next player is low
        const softWild = playable.find(c => c.value !== 'wild4');
        return softWild || playable[0];
    }

    function soloMaybeRunBotTurn() {
        if (mp.active || !solo.active) return;
        const current = solo.players[solo.turnIndex];
        if (!current || !current.isBot) return;

        // If any bot is currently UNO-vulnerable, give human a slightly longer beat to click Catch!
        const anyBotVulnerable = solo.players.some(p => p.isBot && p.unoVulnerable && p.hand.length === 1);
        const delay = anyBotVulnerable
            ? (1100 + Math.floor(Math.random() * 200))
            : (750 + Math.floor(Math.random() * 200));

        scheduleSolo(() => {
            if (mp.active || !solo.active) return;
            const idx = solo.turnIndex;
            const bot = solo.players[idx];
            if (!bot || !bot.isBot) return;

            const topCard = solo.discardPile[solo.discardPile.length - 1];
            const playable = getPlayableCards(bot.hand, topCard, solo.activeColor, solo.ruleset);

            if (playable.length > 0) {
                const nextIdx = getNextActiveIndex(solo.players, idx, solo.direction, 1);
                const chosen = chooseBotCard(bot, playable, solo.players[nextIdx], solo.ruleset, solo.diff);
                const remaining = bot.hand.filter(c => c.id !== chosen.id);
                const chosenColor = isWildCard(chosen, solo.ruleset)
                    ? pickBotWildColor(remaining, solo.diff)
                    : null;

                // Bot UNO forgetfulness so Catch mechanic is active & fun
                if (bot.hand.length === 2) {
                    const forgetChance = solo.diff === 'casual' ? 0.40 : 0.20;
                    bot.unoArmed = Math.random() >= forgetChance;
                }

                soloCommitPlay(idx, chosen.id, chosenColor);
                return;
            }

            // Bot draws 1 card
            const res = drawFromDeck(solo.deck, solo.discardPile, 1, Math.random);
            if (!res.drawn.length) {
                solo.turnIndex = getNextActiveIndex(solo.players, idx, solo.direction, 1);
                solo.statusText = `${bot.name} had no cards to draw and passed.`;
                renderView(buildSoloView());
                soloMaybeRunBotTurn();
                return;
            }

            const drawnCard = res.drawn[0];
            bot.hand.push(drawnCard);
            bot.unoSafe = false;
            bot.unoVulnerable = false;
            bot.unoArmed = false;

            const reshuffleNote = res.reshuffled ? ' (Deck reshuffled)' : '';
            if (canPlayCard(drawnCard, topCard, solo.activeColor, solo.ruleset)) {
                solo.statusText = `${bot.name} drew a playable card…${reshuffleNote}`;
                setEvent(solo, res.reshuffled ? 'RESHUFFLE!' : null, 'accent', res.reshuffled ? 'shuffle' : 'draw');
                renderView(buildSoloView());
                scheduleSolo(() => {
                    if (mp.active || !solo.active || solo.turnIndex !== idx) return;
                    const rem = bot.hand.filter(c => c.id !== drawnCard.id);
                    const col = isWildCard(drawnCard, solo.ruleset)
                        ? pickBotWildColor(rem, solo.diff)
                        : null;
                    if (bot.hand.length === 2) {
                        const forgetChance = solo.diff === 'casual' ? 0.40 : 0.20;
                        bot.unoArmed = Math.random() >= forgetChance;
                    }
                    soloCommitPlay(idx, drawnCard.id, col);
                }, 520);
            } else {
                solo.statusText = `${bot.name} drew a card and passed.${reshuffleNote}`;
                setEvent(solo, res.reshuffled ? 'RESHUFFLE!' : null, 'accent', res.reshuffled ? 'shuffle' : 'draw');
                solo.turnIndex = getNextActiveIndex(solo.players, idx, solo.direction, 1);
                renderView(buildSoloView());
                soloMaybeRunBotTurn();
            }
        }, delay);
    }

    function soloFinishRound(winnerIdx) {
        clearSoloTimers();
        closeColorPicker();
        solo.active = false;
        const winner = solo.players[winnerIdx];
        const humanWon = winnerIdx === 0;

        let totalRoundPts = 0;
        for (let i = 0; i < solo.players.length; i++) {
            if (i !== winnerIdx) totalRoundPts += handPoints(solo.players[i].hand);
        }

        if (humanWon) {
            incrementWins();
            solo.statusText = `You emptied your hand and won +${totalRoundPts} pts!`;
            setEvent(solo, 'VICTORY!', 'accent', 'win');
        } else {
            solo.statusText = `${winner.name} emptied their hand (+${totalRoundPts} pts).`;
            setEvent(solo, 'ROUND OVER', 'red', 'lose');
        }

        renderView(buildSoloView());

        // Populate #win-overlay
        if (dom.winTitle) {
            dom.winTitle.textContent = humanWon ? 'You Win!' : `${winner.name} Wins!`;
        }
        if (dom.winSubtitle) {
            dom.winSubtitle.textContent = humanWon
                ? `First to 0 cards! You scored ${totalRoundPts} round points.`
                : `${winner.name} cleared their hand first for ${totalRoundPts} points.`;
        }
        if (dom.winStats) {
            const ranked = solo.players
                .map((p, idx) => ({
                    name: p.name,
                    cards: p.hand.length,
                    pts: idx === winnerIdx ? totalRoundPts : handPoints(p.hand),
                    isWinner: idx === winnerIdx
                }))
                .sort((a, b) => {
                    if (a.isWinner !== b.isWinner) return a.isWinner ? -1 : 1;
                    if (a.cards !== b.cards) return a.cards - b.cards;
                    return a.pts - b.pts;
                });

            let rowsHtml = '';
            for (let i = 0; i < ranked.length; i++) {
                const r = ranked[i];
                const ptsText = r.isWinner ? `+${r.pts} pts` : `${r.pts} pts left`;
                rowsHtml +=
                    '<div class="uno-stat-row' + (r.isWinner ? ' is-winner' : '') + '">' +
                        '<span>#' + (i + 1) + ' ' + escHtml(r.name) + '</span>' +
                        '<span>' + r.cards + (r.cards === 1 ? ' card' : ' cards') + ' · ' + escHtml(ptsText) + '</span>' +
                    '</div>';
            }
            dom.winStats.innerHTML = rowsHtml;
        }
        setOverlayOpen(dom.winOverlay, true);
    }

    /* ============================================================
       2-4P ONLINE MULTIPLAYER (CGMP Host Star Topology)
       ============================================================ */
    function mpGetRoster(mpCtx) {
        if (mpCtx && Array.isArray(mpCtx.players) && mpCtx.players.length) {
            return mpCtx.players;
        }
        const list = [];
        const localId = (mpCtx && mpCtx.localId) || (mpCtx && mpCtx.isHost ? 'host' : 'guest-1');
        if (mpCtx && mpCtx.localPlayer) {
            list.push({
                id: localId,
                name: mpCtx.localPlayer.name || 'You',
                icon: mpCtx.localPlayer.icon || 'fa-gamepad',
                isHost: Boolean(mpCtx.isHost)
            });
        }
        if (mpCtx && mpCtx.peerPlayer) {
            list.push({
                id: mpCtx.isHost ? 'guest-1' : 'host',
                name: mpCtx.peerPlayer.name || 'Rival',
                icon: mpCtx.peerPlayer.icon || 'fa-user',
                isHost: !mpCtx.isHost
            });
        }
        return list;
    }

    function mpSetStandings(view) {
        if (!window.CGMP || !CGMP.isActive() || !view) return;
        const rows = view.players.map((p, idx) => {
            const cardsStr = p.left
                ? 'Left'
                : `${p.cardCount} ${p.cardCount === 1 ? 'card' : 'cards'}` +
                  (p.unoSafe && p.cardCount === 1 ? ' · UNO' : '');
            const valueStr = view.winsNeeded > 1 ? `${p.roundWins}W · ${cardsStr}` : cardsStr;
            return {
                id: p.id,
                name: p.id === mp.localId ? `${p.name} (You)` : p.name,
                value: valueStr,
                active: view.active && idx === view.turnIndex && !p.left,
                dead: Boolean(p.left)
            };
        });
        const modeLabel = view.ruleset === 'crazy8' ? 'Crazy 8s' : 'UNO';
        const roundLabel = view.winsNeeded > 1 ? ` · R${view.roundNum} (FT${view.winsNeeded})` : '';
        const statusText = `${modeLabel}${roundLabel} · ${COLOR_LABELS[view.activeColor] || 'Red'}`;
        if (typeof CGMP.setStandings === 'function') {
            CGMP.setStandings(rows, statusText);
        }
    }

    function mpHostDealRound(startIndex) {
        const h = mp.host;
        if (!h) return;
        clearMpTimers();
        unoAnimState = null;
        pileHistory = [];
        h.deck = buildDeck(mp.rng);
        h.discardPile = [];
        h.direction = 1;
        h.drawnThisTurn = false;
        h.drawnCardId = null;
        h.pendingAutoPass = false;
        h.roundOver = false;

        for (let i = 0; i < h.players.length; i++) {
            const p = h.players[i];
            p.hand = [];
            p.unoSafe = false;
            p.unoVulnerable = false;
            p.unoArmed = false;
        }

        // Deal 7 cards to each active player
        for (let r = 0; r < 7; r++) {
            for (let i = 0; i < h.players.length; i++) {
                if (h.players[i].left) continue;
                const c = h.deck.pop();
                if (c) h.players[i].hand.push(c);
            }
        }

        // Flip starter non-Wild number card
        const skipped = [];
        let starter = null;
        while (h.deck.length > 0) {
            const candidate = h.deck.pop();
            if (isStarterNumberCard(candidate, h.ruleset)) {
                starter = candidate;
                break;
            }
            skipped.push(candidate);
        }
        if (skipped.length) {
            for (let i = 0; i < skipped.length; i++) h.deck.push(skipped[i]);
            shuffleInPlace(h.deck, mp.rng);
        }
        if (!starter) starter = h.deck.pop();
        h.discardPile.push(starter);
        h.activeColor = COLORS.includes(starter.color) ? starter.color : 'red';

        let starterTurn = (typeof startIndex === 'number' ? startIndex : 0) % h.players.length;
        if (h.players[starterTurn] && h.players[starterTurn].left) {
            starterTurn = getNextActiveIndex(h.players, starterTurn, 1, 1);
        }
        h.turnIndex = starterTurn;
        h.statusText = `Round ${h.roundNum}: ${getCardLabel(starter, h.ruleset)} starts — ${h.players[h.turnIndex].name}'s turn!`;
        setEvent(h, h.roundNum > 1 ? `ROUND ${h.roundNum}!` : null, 'accent', 'shuffle');
        mpHostBroadcast();
    }

    function mpHostBuildPersonalSnap(forIdx) {
        const h = mp.host;
        const me = h.players[forIdx];
        return {
            isMp: true,
            active: !h.roundOver && !mp.ended,
            ruleset: h.ruleset,
            deckCount: h.deck.length,
            discardTop3: h.discardPile.slice(-3).map(c => ({ id: c.id, color: c.color, value: c.value })),
            activeColor: h.activeColor,
            direction: h.direction,
            turnIndex: h.turnIndex,
            localIndex: forIdx,
            localId: me.id,
            players: h.players.map(pl => ({
                id: pl.id,
                name: pl.name,
                icon: pl.icon || 'fa-user',
                cardCount: pl.hand.length,
                unoSafe: Boolean(pl.unoSafe),
                unoVulnerable: Boolean(pl.unoVulnerable),
                left: Boolean(pl.left),
                roundWins: pl.roundWins || 0,
                isBot: false
            })),
            myHand: me.hand.map(c => ({ id: c.id, color: c.color, value: c.value })),
            drawnThisTurn: h.turnIndex === forIdx ? h.drawnThisTurn : false,
            drawnCardId: h.turnIndex === forIdx ? h.drawnCardId : null,
            pendingAutoPass: h.turnIndex === forIdx ? h.pendingAutoPass : false,
            unoArmed: Boolean(me.unoArmed),
            statusText: h.statusText,
            callout: h.callout,
            sfxCue: h.sfxCue,
            roundNum: h.roundNum,
            winsNeeded: h.winsNeeded
        };
    }

    function mpHostBroadcast() {
        if (!mp.active || !mp.isHost || !mp.host) return;
        const h = mp.host;
        for (let i = 0; i < h.players.length; i++) {
            const p = h.players[i];
            const snap = mpHostBuildPersonalSnap(i);
            if (p.id === mp.localId) {
                mpApplyState(snap);
            } else if (!p.left && window.CGMP && typeof CGMP.send === 'function') {
                CGMP.send('uno_state', snap, { to: p.id });
            }
        }
    }

    function mpHostFinishMatch(winnerId, forfeitReason) {
        const h = mp.host;
        if (!h || mp.ended) return;
        clearMpTimers();
        h.roundOver = true;
        const payload = {
            winnerId,
            forfeitReason: forfeitReason || '',
            ruleset: h.ruleset,
            roundsPlayed: h.roundNum,
            winsNeeded: h.winsNeeded,
            players: h.players.map(p => ({
                id: p.id,
                name: p.name,
                roundWins: p.roundWins,
                totalPoints: p.totalPoints,
                cardsLeft: p.hand.length,
                left: Boolean(p.left)
            }))
        };
        if (window.CGMP && typeof CGMP.send === 'function') {
            CGMP.send('uno_match_over', payload);
        }
        mpShowMatchResult(payload);
    }

    function mpHostClearOtherVulnerabilities(exceptIdx) {
        const h = mp.host;
        for (let i = 0; i < h.players.length; i++) {
            if (i !== exceptIdx) h.players[i].unoVulnerable = false;
        }
    }

    function mpHostHandleAction(senderId, action) {
        const h = mp.host;
        if (!mp.active || !mp.isHost || !h || mp.ended || h.roundOver || !action) return;
        const pIdx = h.players.findIndex(p => p.id === senderId);
        if (pIdx === -1) return;
        const player = h.players[pIdx];
        if (player.left) return;

        // UNO call (allowed on own turn with 2 cards to pre-arm, or anytime with 1 vulnerable card)
        if (action.kind === 'uno') {
            if (player.hand.length === 1 && player.unoVulnerable) {
                player.unoSafe = true;
                player.unoVulnerable = false;
                h.statusText = `${player.name} called UNO!`;
                setEvent(h, 'UNO!', 'accent', 'uno');
                mpHostBroadcast();
                return;
            }
            const top = h.discardPile[h.discardPile.length - 1];
            const hasPlay = getPlayableCards(player.hand, top, h.activeColor, h.ruleset).length > 0;
            if (pIdx === h.turnIndex && player.hand.length === 2 && hasPlay && !player.unoArmed) {
                player.unoArmed = true;
                h.statusText = `${player.name} armed UNO!`;
                setEvent(h, 'UNO!', 'accent', 'uno');
                mpHostBroadcast();
            }
            return;
        }

        // Catch vulnerable opponent (allowed by any active opponent)
        if (action.kind === 'catch') {
            const target = h.players.find(pl =>
                pl.id !== senderId &&
                !pl.left &&
                pl.unoVulnerable &&
                pl.hand.length === 1 &&
                (!action.targetId || pl.id === action.targetId)
            );
            if (!target) return;
            const res = drawFromDeck(h.deck, h.discardPile, 2, mp.rng);
            for (let i = 0; i < res.drawn.length; i++) target.hand.push(res.drawn[i]);
            target.unoVulnerable = false;
            target.unoSafe = false;
            target.unoArmed = false;
            h.statusText = `${player.name} caught ${target.name} without calling UNO! (+2 cards)`;
            setEvent(h, 'CAUGHT +2!', 'red', 'catch');
            mpHostBroadcast();
            return;
        }

        // All remaining actions strictly require being current turn player & not auto-passing
        if (pIdx !== h.turnIndex || h.pendingAutoPass) return;

        if (action.kind === 'draw') {
            if (h.drawnThisTurn) return;
            const res = drawFromDeck(h.deck, h.discardPile, 1, mp.rng);
            if (!res.drawn.length) {
                h.turnIndex = getNextActiveIndex(h.players, pIdx, h.direction, 1);
                h.statusText = `Deck empty — ${player.name} passed.`;
                setEvent(h, null, null, 'click');
                mpHostBroadcast();
                return;
            }
            const drawnCard = res.drawn[0];
            player.hand.push(drawnCard);
            player.unoSafe = false;
            player.unoVulnerable = false;
            player.unoArmed = false;

            const top = h.discardPile[h.discardPile.length - 1];
            const playable = canPlayCard(drawnCard, top, h.activeColor, h.ruleset);
            h.drawnThisTurn = true;
            h.drawnCardId = drawnCard.id;

            const reshuffleNote = res.reshuffled ? ' (Deck reshuffled)' : '';
            if (playable) {
                h.pendingAutoPass = false;
                h.statusText = `${player.name} drew a playable card…${reshuffleNote}`;
                setEvent(h, res.reshuffled ? 'RESHUFFLE!' : null, 'accent', res.reshuffled ? 'shuffle' : 'draw');
                mpHostBroadcast();
            } else {
                h.pendingAutoPass = true;
                h.statusText = `${player.name} drew a card — no play, passing turn…${reshuffleNote}`;
                setEvent(h, res.reshuffled ? 'RESHUFFLE!' : null, 'accent', res.reshuffled ? 'shuffle' : 'draw');
                mpHostBroadcast();
                scheduleMp(() => {
                    if (!mp.host || mp.host.roundOver) return;
                    mp.host.drawnThisTurn = false;
                    mp.host.drawnCardId = null;
                    mp.host.pendingAutoPass = false;
                    mp.host.turnIndex = getNextActiveIndex(mp.host.players, pIdx, mp.host.direction, 1);
                    mp.host.statusText = `${mp.host.players[mp.host.turnIndex].name}'s turn.`;
                    mpHostBroadcast();
                }, 560);
            }
            return;
        }

        if (action.kind === 'pass') {
            if (!h.drawnThisTurn) return;
            h.drawnThisTurn = false;
            h.drawnCardId = null;
            h.turnIndex = getNextActiveIndex(h.players, pIdx, h.direction, 1);
            h.statusText = `${player.name} passed. ${h.players[h.turnIndex].name}'s turn.`;
            setEvent(h, null, null, 'click');
            mpHostBroadcast();
            return;
        }

        if (action.kind === 'play') {
            const cardPos = player.hand.findIndex(c => c.id === action.cardId);
            if (cardPos === -1) return;
            const card = player.hand[cardPos];
            const top = h.discardPile[h.discardPile.length - 1];
            if (!canPlayCard(card, top, h.activeColor, h.ruleset)) return;

            const wildPlay = isWildCard(card, h.ruleset);
            if (wildPlay && !COLORS.includes(action.chosenColor)) return;

            mpHostClearOtherVulnerabilities(pIdx);
            player.hand.splice(cardPos, 1);
            h.discardPile.push(card);
            h.drawnThisTurn = false;
            h.drawnCardId = null;
            h.pendingAutoPass = false;

            const nextColor = wildPlay ? action.chosenColor : card.color;
            h.activeColor = nextColor;

            // Check round win
            if (player.hand.length === 0) {
                player.unoSafe = false;
                player.unoVulnerable = false;
                player.unoArmed = false;
                player.roundWins++;
                let roundPts = 0;
                for (let i = 0; i < h.players.length; i++) {
                    if (i !== pIdx && !h.players[i].left) {
                        roundPts += handPoints(h.players[i].hand);
                    }
                }
                player.totalPoints += roundPts;
                h.roundOver = true;

                if (player.roundWins >= h.winsNeeded) {
                    h.statusText = `${player.name} wins the match! (+${roundPts} pts)`;
                    setEvent(h, 'MATCH WON!', 'accent', 'win');
                    mpHostBroadcast();
                    mpHostFinishMatch(player.id, '');
                } else {
                    h.statusText = `${player.name} wins Round ${h.roundNum} (+${roundPts} pts)! Next round starting…`;
                    setEvent(h, `ROUND ${h.roundNum} WON!`, 'accent', 'uno');
                    mpHostBroadcast();
                    scheduleMp(() => {
                        if (!mp.host || mp.ended) return;
                        mp.host.roundNum++;
                        mpHostDealRound((pIdx + 1) % mp.host.players.length);
                    }, 2200);
                }
                return;
            }

            // UNO state check
            let unoAnnounced = false;
            if (player.hand.length === 1) {
                if (player.unoArmed) {
                    player.unoSafe = true;
                    player.unoVulnerable = false;
                    player.unoArmed = false;
                    unoAnnounced = true;
                } else {
                    player.unoSafe = false;
                    player.unoVulnerable = true;
                }
            } else {
                player.unoSafe = false;
                player.unoVulnerable = false;
                player.unoArmed = false;
            }

            const activeCount = countActivePlayers(h.players);
            let nextTurn = getNextActiveIndex(h.players, pIdx, h.direction, 1);
            let calloutText = '';
            let calloutTone = nextColor;
            let sfxCue = 'play';
            let statusMsg = `${player.name} played ${getCardLabel(card, h.ruleset)}.`;
            let reshuffledAny = false;

            if (card.value === 'skip') {
                const skippedIdx = getNextActiveIndex(h.players, pIdx, h.direction, 1);
                nextTurn = getNextActiveIndex(h.players, pIdx, h.direction, 2);
                calloutText = 'SKIP!';
                sfxCue = 'skip';
                statusMsg = `${player.name} skipped ${h.players[skippedIdx].name}!`;
            } else if (card.value === 'reverse') {
                h.direction *= -1;
                if (activeCount === 2) {
                    nextTurn = pIdx;
                    calloutText = 'REVERSE!';
                    sfxCue = 'reverse';
                    statusMsg = `${player.name} played Reverse — plays again!`;
                } else {
                    nextTurn = getNextActiveIndex(h.players, pIdx, h.direction, 1);
                    calloutText = 'REVERSE!';
                    sfxCue = 'reverse';
                    statusMsg = `${player.name} reversed direction!`;
                }
            } else if (card.value === 'draw2') {
                const victimIdx = getNextActiveIndex(h.players, pIdx, h.direction, 1);
                const victim = h.players[victimIdx];
                const res = drawFromDeck(h.deck, h.discardPile, 2, mp.rng);
                reshuffledAny = res.reshuffled;
                for (let i = 0; i < res.drawn.length; i++) victim.hand.push(res.drawn[i]);
                victim.unoSafe = false;
                victim.unoVulnerable = false;
                victim.unoArmed = false;
                nextTurn = getNextActiveIndex(h.players, pIdx, h.direction, 2);
                calloutText = '+2!';
                sfxCue = 'draw2';
                statusMsg = `${player.name} hit ${victim.name} with +2!`;
            } else if (card.value === 'wild4') {
                const victimIdx = getNextActiveIndex(h.players, pIdx, h.direction, 1);
                const victim = h.players[victimIdx];
                const res = drawFromDeck(h.deck, h.discardPile, 4, mp.rng);
                reshuffledAny = res.reshuffled;
                for (let i = 0; i < res.drawn.length; i++) victim.hand.push(res.drawn[i]);
                victim.unoSafe = false;
                victim.unoVulnerable = false;
                victim.unoArmed = false;
                nextTurn = getNextActiveIndex(h.players, pIdx, h.direction, 2);
                calloutText = '+4!';
                calloutTone = nextColor;
                sfxCue = 'wild4';
                statusMsg = `${player.name} dropped Wild +4 (${COLOR_LABELS[nextColor]}) on ${victim.name}!`;
            } else if (card.value === 'wild') {
                calloutText = `${COLOR_LABELS[nextColor].toUpperCase()}!`;
                calloutTone = nextColor;
                sfxCue = 'color';
                statusMsg = `${player.name} played Wild and chose ${COLOR_LABELS[nextColor]}.`;
            } else if (h.ruleset === 'crazy8' && card.value === '8') {
                calloutText = 'CRAZY 8!';
                calloutTone = nextColor;
                sfxCue = 'color';
                statusMsg = `${player.name} played Crazy 8 and chose ${COLOR_LABELS[nextColor]}!`;
            }

            if (unoAnnounced) {
                calloutText = calloutText ? `UNO! ${calloutText}` : 'UNO!';
                calloutTone = 'accent';
                sfxCue = 'uno';
                statusMsg += ` ${player.name} called UNO!`;
            }
            if (reshuffledAny) statusMsg += ' (Discard reshuffled)';

            h.turnIndex = nextTurn;
            h.statusText = statusMsg;
            setEvent(h, calloutText || null, calloutTone, sfxCue);
            mpHostBroadcast();
        }
    }

    function mpSendAction(action) {
        if (!mp.active || !action) return;
        if (mp.isHost) {
            mpHostHandleAction(mp.localId, action);
        } else if (window.CGMP && typeof CGMP.send === 'function') {
            CGMP.send('uno_action', action, { toHostOnly: true });
        }
    }

    function mpApplyState(snap) {
        if (!mp.active || !snap) return;
        mp.view = snap;
        if (pendingWildCardId) {
            const stillHas = (snap.myHand || []).some(c => c.id === pendingWildCardId);
            if (!stillHas || snap.turnIndex !== snap.localIndex) {
                closeColorPicker();
            }
        }
        renderView(snap);
        mpSetStandings(snap);
    }

    function mpShowMatchResult(payload) {
        if (!mp.active || mp.ended || !payload) return;
        mp.ended = true;
        closeColorPicker();
        const players = Array.isArray(payload.players) ? payload.players : [];
        const winner = players.find(p => p.id === payload.winnerId) || players[0];
        const iWon = Boolean(winner && winner.id === mp.localId);

        if (iWon) {
            incrementWins();
        }

        const sorted = players.slice().sort((a, b) => {
            if (a.id === payload.winnerId) return -1;
            if (b.id === payload.winnerId) return 1;
            if (a.left !== b.left) return a.left ? 1 : -1;
            if (b.roundWins !== a.roundWins) return b.roundWins - a.roundWins;
            return a.cardsLeft - b.cardsLeft;
        });

        const modeName = payload.ruleset === 'crazy8' ? 'Crazy Eights' : 'Classic UNO';
        const subtitle = payload.forfeitReason
            ? payload.forfeitReason
            : iWon
                ? `You won ${modeName} (${payload.roundsPlayed} round${payload.roundsPlayed === 1 ? '' : 's'})!`
                : `${winner ? winner.name : 'Opponent'} won ${modeName}!`;

        if (window.CGMP && typeof CGMP.showResult === 'function') {
            CGMP.showResult({
                outcome: iWon ? 'win' : 'loss',
                title: iWon ? 'UNO Champion!' : `${winner ? winner.name : 'Opponent'} Wins!`,
                subtitle,
                stats: sorted.map((p, idx) => ({
                    label: `#${idx + 1} ${p.name}`,
                    value: p.left
                        ? 'Left'
                        : (payload.winsNeeded > 1
                            ? `${p.roundWins}W · ${p.totalPoints} pts`
                            : `${p.cardsLeft} ${p.cardsLeft === 1 ? 'card' : 'cards'} · ${p.totalPoints} pts`)
                }))
            });
        }
    }

    /* ============================================================
       PLAYER INTERACTION DISPATCH (Unified Solo + MP)
       ============================================================ */
    function handlePlayCardById(cardId) {
        if (pendingWildCardId) return;
        const view = getCurrentView();
        if (!view || !view.active || view.turnIndex !== view.localIndex || view.pendingAutoPass) return;
        const card = (view.myHand || []).find(c => c.id === cardId);
        if (!card) return;
        const topCard = view.discardTop3 && view.discardTop3.length
            ? view.discardTop3[view.discardTop3.length - 1]
            : null;

        if (!canPlayCard(card, topCard, view.activeColor, view.ruleset)) {
            playUnoSfx('wrong');
            if (dom.statusFeed) {
                dom.statusFeed.textContent = `Can't play ${getCardLabel(card, view.ruleset)} — match ${COLOR_LABELS[view.activeColor]} or ${topCard ? topCard.value.toUpperCase() : 'top card'}, or draw!`;
            }
            return;
        }

        if (isWildCard(card, view.ruleset)) {
            openColorPicker(card.id);
            return;
        }

        if (mp.active) {
            mpSendAction({ kind: 'play', cardId: card.id, chosenColor: null });
        } else {
            soloCommitPlay(0, card.id, null);
        }
    }

    function handlePickWildColor(color) {
        if (!COLORS.includes(color) || !pendingWildCardId) {
            closeColorPicker();
            return;
        }
        const cardId = pendingWildCardId;
        closeColorPicker();
        if (mp.active) {
            mpSendAction({ kind: 'play', cardId, chosenColor: color });
        } else {
            soloCommitPlay(0, cardId, color);
        }
    }

    function handleDrawAction() {
        if (pendingWildCardId) return;
        if (mp.active) {
            mpSendAction({ kind: 'draw' });
        } else {
            soloHumanDraw();
        }
    }

    function handlePassAction() {
        if (pendingWildCardId) return;
        if (mp.active) {
            mpSendAction({ kind: 'pass' });
        } else {
            soloHumanPass();
        }
    }

    function handleUnoCallAction() {
        if (pendingWildCardId) return;
        if (mp.active) {
            mpSendAction({ kind: 'uno' });
        } else {
            soloHumanCallUno();
        }
    }

    function handleCatchAction(targetId) {
        const view = getCurrentView();
        const opp = targetId
            ? (view.players || []).find(p => p.id === targetId && p.unoVulnerable && p.cardCount === 1)
            : findVulnerableOpponent(view);
        if (!opp) return;
        if (mp.active) {
            mpSendAction({ kind: 'catch', targetId: opp.id });
        } else {
            soloHumanCatch(opp.id);
        }
    }

    function handleSortHand() {
        localSortMode = localSortMode === 'color' ? 'value' : 'color';
        if (mp.active && mp.view) {
            const sorted = sortCards(orderHandForDisplay(mp.view), localSortMode);
            mpLocalHandOrder = sorted.map(c => c.id);
            playUnoSfx('click');
            renderView(mp.view);
            if (dom.statusFeed) {
                dom.statusFeed.textContent = `Hand sorted by ${localSortMode === 'color' ? 'color' : 'value'}.`;
            }
        } else if (solo.players[0]) {
            solo.players[0].hand = sortCards(solo.players[0].hand, localSortMode);
            playUnoSfx('click');
            solo.statusText = `Hand sorted by ${localSortMode === 'color' ? 'color' : 'value'}.`;
            renderView(buildSoloView());
        }
    }

    /* ============================================================
       EVENT LISTENERS (DOM + KEYBOARD)
       ============================================================ */
    function bindDomEvents() {
        // Setup overlay options
        if (dom.setupRuleUno) {
            dom.setupRuleUno.addEventListener('click', () => {
                setup.ruleset = 'uno';
                syncSetupButtons();
                playUnoSfx('click');
            });
        }
        if (dom.setupRuleCrazy8) {
            dom.setupRuleCrazy8.addEventListener('click', () => {
                setup.ruleset = 'crazy8';
                syncSetupButtons();
                playUnoSfx('click');
            });
        }
        if (dom.setupBots1) {
            dom.setupBots1.addEventListener('click', () => {
                setup.botCount = 1;
                syncSetupButtons();
                playUnoSfx('click');
            });
        }
        if (dom.setupBots2) {
            dom.setupBots2.addEventListener('click', () => {
                setup.botCount = 2;
                syncSetupButtons();
                playUnoSfx('click');
            });
        }
        if (dom.setupBots3) {
            dom.setupBots3.addEventListener('click', () => {
                setup.botCount = 3;
                syncSetupButtons();
                playUnoSfx('click');
            });
        }
        if (dom.setupDiffCasual) {
            dom.setupDiffCasual.addEventListener('click', () => {
                setup.diff = 'casual';
                syncSetupButtons();
                playUnoSfx('click');
            });
        }
        if (dom.setupDiffSmart) {
            dom.setupDiffSmart.addEventListener('click', () => {
                setup.diff = 'smart';
                syncSetupButtons();
                playUnoSfx('click');
            });
        }
        if (dom.startPlayBtn) {
            dom.startPlayBtn.addEventListener('click', () => {
                playUnoSfx('click');
                startSoloGame();
            });
        }
        if (dom.startResumeBtn) {
            dom.startResumeBtn.addEventListener('click', () => {
                playUnoSfx('click');
                closeStartOverlay();
            });
        }
        if (dom.startMpBtn) {
            dom.startMpBtn.addEventListener('click', () => {
                playUnoSfx('click');
                if (window.CGMP && typeof CGMP.openModal === 'function') {
                    CGMP.openModal();
                }
            });
        }

        // Color picker buttons
        const pickButtons = [dom.pickRed, dom.pickBlue, dom.pickGreen, dom.pickYellow];
        for (let i = 0; i < pickButtons.length; i++) {
            const btn = pickButtons[i];
            if (!btn) continue;
            btn.addEventListener('click', () => {
                const c = btn.getAttribute('data-pick-color') || COLORS[i];
                handlePickWildColor(c);
            });
        }
        if (dom.colorOverlay) {
            dom.colorOverlay.addEventListener('click', e => {
                if (e.target === dom.colorOverlay) {
                    closeColorPicker();
                    playUnoSfx('click');
                }
            });
        }

        // Win overlay buttons
        if (dom.winPlayAgainBtn) {
            dom.winPlayAgainBtn.addEventListener('click', () => {
                playUnoSfx('click');
                startSoloGame();
            });
        }
        if (dom.winSetupBtn) {
            dom.winSetupBtn.addEventListener('click', () => {
                playUnoSfx('click');
                closeWinOverlay();
                openStartOverlay();
            });
        }

        // Help overlay
        if (dom.helpCloseBtn) {
            dom.helpCloseBtn.addEventListener('click', closeHelpOverlay);
        }
        if (dom.helpOverlay) {
            dom.helpOverlay.addEventListener('click', e => {
                if (e.target === dom.helpOverlay) closeHelpOverlay();
            });
        }

        // Gameplay actions
        if (dom.drawPileBtn) dom.drawPileBtn.addEventListener('click', handleDrawAction);
        if (dom.drawActionBtn) dom.drawActionBtn.addEventListener('click', handleDrawAction);
        if (dom.passActionBtn) dom.passActionBtn.addEventListener('click', handlePassAction);
        if (dom.unoCallBtn) dom.unoCallBtn.addEventListener('click', handleUnoCallAction);
        if (dom.unoCatchBtn) dom.unoCatchBtn.addEventListener('click', () => handleCatchAction(null));
        if (dom.sortHandBtn) dom.sortHandBtn.addEventListener('click', handleSortHand);

        // Delegated click on hand cards
        if (dom.playerHand) {
            dom.playerHand.addEventListener('click', e => {
                const btn = e.target.closest('button.uno-card');
                if (!btn) return;
                const idx = parseInt(btn.getAttribute('data-card-index'), 10);
                if (Number.isFinite(idx)) selectedCardIndex = idx;
                const cardId = btn.getAttribute('data-card-id');
                if (cardId) handlePlayCardById(cardId);
            });
        }

        // Delegated click on vulnerable opponent tile to catch them directly
        if (dom.opponentsBar) {
            dom.opponentsBar.addEventListener('click', e => {
                const oppEl = e.target.closest('.uno-opponent.is-vulnerable');
                if (!oppEl) return;
                const targetId = oppEl.getAttribute('data-player-id');
                if (targetId) handleCatchAction(targetId);
            });
        }
    }

    function bindKeyboardEvents() {
        window.addEventListener('keydown', e => {
            // Ignore when typing in inputs or when CGMP modal is open
            const tag = e.target && e.target.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) {
                return;
            }
            if (isAnyCgmpModalOpen()) return;

            const key = e.key;
            const lower = key.toLowerCase();

            // Help overlay active
            if (dom.helpOverlay && dom.helpOverlay.classList.contains('active')) {
                if (key === 'Escape') {
                    e.preventDefault();
                    closeHelpOverlay();
                }
                return;
            }

            // Color picker overlay active
            if (dom.colorOverlay && dom.colorOverlay.classList.contains('active')) {
                if (key === 'Escape') {
                    e.preventDefault();
                    closeColorPicker();
                    playUnoSfx('click');
                } else if (key === '1' || lower === 'r') {
                    e.preventDefault();
                    handlePickWildColor('red');
                } else if (key === '2' || lower === 'b') {
                    e.preventDefault();
                    handlePickWildColor('blue');
                } else if (key === '3' || lower === 'g') {
                    e.preventDefault();
                    handlePickWildColor('green');
                } else if (key === '4' || lower === 'y') {
                    e.preventDefault();
                    handlePickWildColor('yellow');
                }
                return;
            }

            // Start overlay active
            if (dom.startOverlay && dom.startOverlay.classList.contains('active')) {
                if (key === 'Escape' && solo.started && solo.active) {
                    e.preventDefault();
                    closeStartOverlay();
                    cgSfx('close');
                }
                return;
            }

            // Win overlay active
            if (dom.winOverlay && dom.winOverlay.classList.contains('active')) {
                if (key === 'Escape') {
                    e.preventDefault();
                    closeWinOverlay();
                    openStartOverlay();
                }
                return;
            }

            const view = getCurrentView();
            if (!view || !view.active) return;
            const hand = orderHandForDisplay(view);

            if (key === 'ArrowLeft' || key === 'ArrowRight') {
                if (!hand.length) return;
                e.preventDefault();
                if (selectedCardIndex < 0 || selectedCardIndex >= hand.length) {
                    selectedCardIndex = key === 'ArrowRight' ? 0 : hand.length - 1;
                } else {
                    selectedCardIndex = (selectedCardIndex + (key === 'ArrowRight' ? 1 : -1) + hand.length) % hand.length;
                }
                renderView(view);
                if (dom.playerHand) {
                    const selBtn = dom.playerHand.querySelector(`.uno-card[data-card-index="${selectedCardIndex}"]`);
                    if (selBtn && typeof selBtn.scrollIntoView === 'function') {
                        selBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                    }
                }
                return;
            }

            if (key === 'Enter' || key === ' ') {
                // Avoid double-triggering if focus is already on an explicit UI button
                if (tag === 'BUTTON' && !e.target.classList.contains('uno-card')) return;
                if (!hand.length) return;
                e.preventDefault();
                if (selectedCardIndex < 0 || selectedCardIndex >= hand.length) {
                    const top = view.discardTop3[view.discardTop3.length - 1];
                    const firstPlayable = hand.findIndex(c => canPlayCard(c, top, view.activeColor, view.ruleset));
                    selectedCardIndex = firstPlayable !== -1 ? firstPlayable : 0;
                    renderView(view);
                    return;
                }
                handlePlayCardById(hand[selectedCardIndex].id);
                return;
            }

            if (/^[1-9]$/.test(key)) {
                const idx = parseInt(key, 10) - 1;
                if (idx >= 0 && idx < hand.length) {
                    e.preventDefault();
                    selectedCardIndex = idx;
                    handlePlayCardById(hand[idx].id);
                }
                return;
            }

            if (lower === 'd') {
                e.preventDefault();
                handleDrawAction();
            } else if (lower === 'p') {
                e.preventDefault();
                handlePassAction();
            } else if (lower === 'u') {
                e.preventDefault();
                handleUnoCallAction();
            } else if (lower === 'c') {
                e.preventDefault();
                handleCatchAction(null);
            } else if (lower === 's') {
                e.preventDefault();
                handleSortHand();
            }
        });
    }

    /* ============================================================
       CGMP REGISTRATION (2-4P Online Multiplayer)
       ============================================================ */
    if (window.CGMP && typeof window.CGMP.register === 'function') {
        window.CGMP.register({
            id: 'uno',
            name: 'UNO / Crazy Eights',
            href: 'games/uno.html',
            mountTarget: '#topbar-actions',
            maxPlayers: 4,
            modes: [
                {
                    id: 'uno',
                    label: 'Classic UNO (2–4P)',
                    desc: 'Host-dealt 108-card deck. First to 0 cards wins!'
                },
                {
                    id: 'crazy8',
                    label: 'Crazy Eights (2–4P)',
                    desc: 'All 8s are Wild! First to empty hand wins.'
                }
            ],
            options: [
                {
                    id: 'target',
                    label: 'Match',
                    default: '1',
                    choices: [
                        { value: '1', label: 'Single Round' },
                        { value: '3', label: 'First to 2 Wins' }
                    ]
                }
            ],
            onStart(mpCtx) {
                clearSoloTimers();
                clearMpTimers();
                closeStartOverlay();
                closeWinOverlay();
                closeColorPicker();
                closeHelpOverlay();

                const roster = mpGetRoster(mpCtx);
                mp.active = true;
                mp.isHost = Boolean(mpCtx && mpCtx.isHost);
                mp.localId = (mpCtx && mpCtx.localId) || (mp.isHost ? 'host' : 'guest-1');
                mp.mode = (mpCtx && mpCtx.mode === 'crazy8') ? 'crazy8' : 'uno';
                const targetOpt = mpCtx && mpCtx.options ? String(mpCtx.options.target || '1') : '1';
                mp.winsNeeded = targetOpt === '3' ? 2 : 1;
                mp.rng = (mpCtx && typeof mpCtx.rng === 'function')
                    ? mpCtx.rng
                    : (window.CGMP && typeof CGMP.createRng === 'function'
                        ? CGMP.createRng((mpCtx && mpCtx.seed) || 'uno')
                        : Math.random);
                mp.ended = false;
                mp.host = null;
                mp.view = null;
                mpLocalHandOrder = [];
                selectedCardIndex = -1;
                localSortMode = 'none';
                lastRenderedCalloutId = 0;
                lastRenderedSfxId = 0;
                unoAnimState = null;
                pileHistory = [];

                if (mp.isHost) {
                    mp.host = {
                        ruleset: mp.mode,
                        deck: [],
                        discardPile: [],
                        players: roster.map(p => ({
                            id: p.id,
                            name: p.name || 'Player',
                            icon: sanitizeFaIcon(p.icon || 'fa-user'),
                            hand: [],
                            unoSafe: false,
                            unoVulnerable: false,
                            unoArmed: false,
                            left: false,
                            roundWins: 0,
                            totalPoints: 0
                        })),
                        turnIndex: 0,
                        direction: 1,
                        activeColor: 'red',
                        drawnThisTurn: false,
                        drawnCardId: null,
                        pendingAutoPass: false,
                        statusText: 'Dealing cards…',
                        callout: null,
                        sfxCue: null,
                        roundNum: 1,
                        winsNeeded: mp.winsNeeded,
                        roundOver: false
                    };
                    mpHostDealRound(0);
                } else {
                    if (dom.statusFeed) dom.statusFeed.textContent = 'Waiting for host to deal cards…';
                }
            },
            onMessage(type, payload, mpCtx, fromPeerId) {
                if (!mp.active || !payload) return;
                if (type === 'uno_action' && mp.isHost) {
                    const senderId = fromPeerId || 'guest-1';
                    mpHostHandleAction(senderId, payload);
                } else if (type === 'uno_state' && !mp.isHost) {
                    mpApplyState(payload);
                } else if (type === 'uno_match_over' && !mp.isHost) {
                    mpShowMatchResult(payload);
                }
            },
            onPeerLeave(mpCtx, leftPeerId) {
                if (!mp.active) return;
                if (mp.isHost && mp.host && !mp.ended) {
                    const h = mp.host;
                    const remainingIds = new Set(mpGetRoster(mpCtx).map(p => p.id));
                    remainingIds.add(mp.localId);

                    let leftNames = [];
                    let wasCurrentTurn = false;
                    let returnedAny = false;

                    for (let i = 0; i < h.players.length; i++) {
                        const p = h.players[i];
                        const departed = (!remainingIds.has(p.id)) || (leftPeerId && p.id === leftPeerId);
                        if (departed && !p.left) {
                            p.left = true;
                            p.unoSafe = false;
                            p.unoVulnerable = false;
                            p.unoArmed = false;
                            leftNames.push(p.name);
                            if (i === h.turnIndex) wasCurrentTurn = true;
                            while (p.hand.length) {
                                h.deck.push(p.hand.pop());
                                returnedAny = true;
                            }
                        }
                    }

                    if (returnedAny) {
                        shuffleInPlace(h.deck, mp.rng);
                    }

                    const activePlayers = h.players.filter(p => !p.left);
                    if (activePlayers.length <= 1) {
                        const survivor = activePlayers[0] || h.players.find(p => p.id === mp.localId);
                        const reason = leftNames.length
                            ? `${leftNames.join(', ')} disconnected — ${survivor ? survivor.name : 'You'} win by forfeit!`
                            : 'Opponent disconnected — you win by forfeit!';
                        mpHostFinishMatch(survivor ? survivor.id : mp.localId, reason);
                        return;
                    }

                    if (wasCurrentTurn) {
                        clearMpTimers();
                        h.drawnThisTurn = false;
                        h.drawnCardId = null;
                        h.pendingAutoPass = false;
                        h.turnIndex = getNextActiveIndex(h.players, h.turnIndex, h.direction, 1);
                    }

                    if (leftNames.length) {
                        h.statusText = `${leftNames.join(', ')} left the match. ${h.players[h.turnIndex].name}'s turn.`;
                    }
                    mpHostBroadcast();
                } else if (!mp.isHost && leftPeerId === null) {
                    // Host disconnected — restore clean solo state so Guest isn't locked out
                    mpCleanupToSolo();
                }
            },
            onExit() {
                mpCleanupToSolo();
            }
        });
    }

    function mpCleanupToSolo() {
        clearMpTimers();
        closeColorPicker();
        mp.active = false;
        mp.isHost = false;
        mp.ended = false;
        mp.host = null;
        mp.view = null;
        mp.rng = null;
        mpLocalHandOrder = [];
        selectedCardIndex = -1;
        lastRenderedCalloutId = 0;
        lastRenderedSfxId = 0;
        unoAnimState = null;
        pileHistory = [];
        solo.callout = null;
        solo.sfxCue = null;

        if (solo.started && solo.active) {
            renderView(buildSoloView());
            soloMaybeRunBotTurn();
        } else {
            renderView(buildSoloView());
            openStartOverlay();
        }
    }

    /* ============================================================
       TOPBAR MOUNT & BOOTSTRAP
       ============================================================ */
    function init() {
        detectSetupActiveClass();
        syncSetupButtons();
        bindDomEvents();
        bindKeyboardEvents();

        if (window.CG && typeof window.CG.mountActions === 'function') {
            window.CG.mountActions({
                container: '#topbar-actions',
                extraButtons: [
                    {
                        id: 'uno-new-btn',
                        title: 'New Game',
                        iconHtml: '<i class="fa-solid fa-rotate-right"></i>',
                        onClick: () => {
                            if (mp.active) {
                                if (window.CGMP && typeof CGMP.openModal === 'function') CGMP.openModal();
                                return;
                            }
                            openStartOverlay();
                        }
                    },
                    {
                        id: 'uno-help-btn',
                        title: 'How to Play',
                        iconHtml: '<i class="fa-regular fa-circle-question"></i>',
                        onClick: openHelpOverlay
                    }
                ]
            });
        }

        if (dom.hudWins) dom.hudWins.textContent = String(readWins());

        // Initial render + show start overlay unless auto-joining a room via ?room=
        renderView(buildSoloView());
        let hasRoomParam = false;
        try {
            const params = new URLSearchParams(window.location.search || '');
            hasRoomParam = Boolean(params.get('room'));
        } catch (e) { /* ignore */ }

        if (hasRoomParam) {
            closeStartOverlay();
        } else if (dom.startOverlay) {
            if (dom.startResumeBtn) dom.startResumeBtn.hidden = true;
            setOverlayOpen(dom.startOverlay, true);
        }
    }

    // Run immediately (uno.js sits at end of <body>) so CG.mountActions registers
    // extraButtons BEFORE cg-shell.js's DOMContentLoaded auto-mount claims #topbar-actions.
    init();
})(window, document);
