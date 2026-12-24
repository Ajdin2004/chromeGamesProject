// ============================================================
//  Orbital Launch — Fullscreen Multi-Stage Rocket Rarity Trivia
//  Daily Launch (7 prompts, 25s each) + Endless Launch (3 fuel cells)
// ============================================================

(function () {
    'use strict';

    const PROMPT_SECONDS = 25;
    const DAILY_COUNT = 7;
    const MAX_HEARTS = 3;
    const STORAGE_BEST_ALT = 'orbitallaunch_best_alt';
    const STORAGE_STATS = 'orbitallaunch_stats';
    const STORAGE_SFX = 'orbitallaunch_sfx';

    // ---------------- Milestones & Rocket Stages ----------------
    const MILESTONES = [
        { alt: 0,     short: 'Pad',          label: 'Launch Pad · Sea Level',    planet: null },
        { alt: 100,   short: 'Space',        label: 'Kármán Line · Space',       planet: 'karman' },
        { alt: 400,   short: 'LEO',          label: 'Low Earth Orbit · Stage 2', planet: null },
        { alt: 1200,  short: 'Moon',         label: 'Lunar Orbit',               planet: 'moon' },
        { alt: 2400,  short: 'Mars',         label: 'Mars Flyby · Stage 3',      planet: 'mars' },
        { alt: 3800,  short: 'Jupiter',      label: 'Jovian System',             planet: 'jupiter' },
        { alt: 5200,  short: 'Saturn',       label: 'Saturn Rings · Stage 4',    planet: 'saturn' },
        { alt: 6800,  short: 'Uranus',       label: 'Uranian Ice Giant',         planet: 'uranus' },
        { alt: 8500,  short: 'Neptune',      label: 'Neptunian Outer Rim',       planet: 'neptune' },
        { alt: 10500, short: 'Interstellar', label: 'Interstellar Deep Space',   planet: 'interstellar' }
    ];

    const STAGES = [
        { num: 1, minAlt: 0,    name: 'STAGE 1 · HEAVY BOOSTERS', callout: 'MAIN ENGINE IGNITION' },
        { num: 2, minAlt: 400,  name: 'STAGE 2 · ORBITAL CORE',   callout: 'STAGE 1 SEPARATION · SRB JETTISON' },
        { num: 3, minAlt: 2400, name: 'STAGE 3 · DEEP TRANSFER',  callout: 'STAGE 2 SEPARATION · TRANS-PLANETARY BURN' },
        { num: 4, minAlt: 5200, name: 'STAGE 4 · ION CRUISER',    callout: 'STAGE 3 SEPARATION · ION ARRAYS DEPLOYED' }
    ];

    const ACHIEVEMENTS = [
        { id: 'liftoff',      name: 'Liftoff!',            desc: 'Clear the launch pad with a valid answer.',     icon: 'fa-rocket',          check: ctx => ctx.totalAlt > 0 },
        { id: 'karman',       name: 'Edge of Space',       desc: 'Cross the Kármán Line (100 km).',               icon: 'fa-earth-americas',  check: ctx => ctx.totalAlt >= 100 },
        { id: 'leo',          name: 'Stage 1 Separation',  desc: 'Reach Low Earth Orbit (400 km).',               icon: 'fa-satellite',       check: ctx => ctx.totalAlt >= 400 },
        { id: 'moon',         name: 'Lunar Flyby',         desc: 'Reach the Moon (1,200 km).',                    icon: 'fa-moon',            check: ctx => ctx.totalAlt >= 1200 },
        { id: 'mars',         name: 'Red Planet',          desc: 'Reach Mars & Stage 2 Separation (2,400 km).',   icon: 'fa-circle-dot',      check: ctx => ctx.totalAlt >= 2400 },
        { id: 'jupiter',      name: 'King of Planets',     desc: 'Reach Jupiter (3,800 km).',                     icon: 'fa-meteor',          check: ctx => ctx.totalAlt >= 3800 },
        { id: 'saturn',       name: 'Ring Bearer',         desc: 'Reach Saturn & Stage 3 Separation (5,200 km).', icon: 'fa-ring',            check: ctx => ctx.totalAlt >= 5200 },
        { id: 'uranus',       name: 'Tilted World',        desc: 'Reach Uranus (6,800 km).',                      icon: 'fa-circle-notch',    check: ctx => ctx.totalAlt >= 6800 },
        { id: 'neptune',      name: 'Outer Rim',           desc: 'Reach Neptune (8,500 km).',                     icon: 'fa-wind',            check: ctx => ctx.totalAlt >= 8500 },
        { id: 'interstellar', name: 'Interstellar',        desc: 'Enter Interstellar Space (10,500 km).',         icon: 'fa-star',            check: ctx => ctx.totalAlt >= 10500 },
        { id: 'supernova',    name: 'Supernova Answer',    desc: 'Submit an answer with rarity 90+.',             icon: 'fa-gem',             check: ctx => ctx.rarity >= 90 },
        { id: 'flawless',     name: 'Flawless Launch',     desc: 'Complete all 7 Daily burns without stalling.',  icon: 'fa-medal',           check: ctx => ctx.flawlessDaily }
    ];

    function getMilestone(alt) {
        let cur = MILESTONES[0];
        for (const m of MILESTONES) {
            if (alt >= m.alt) cur = m;
        }
        return cur;
    }

    function getStage(alt) {
        let cur = STAGES[0];
        for (const s of STAGES) {
            if (alt >= s.minAlt) cur = s;
        }
        return cur;
    }

    function getTier(rarity) {
        if (rarity >= 85) return { key: 'legendary', label: 'Supernova Gem',  cls: 'tier-legendary', emoji: '🌟' };
        if (rarity >= 60) return { key: 'abyssal',   label: 'Orbital',        cls: 'tier-abyssal',   emoji: '🛰️' };
        if (rarity >= 30) return { key: 'deep',      label: 'Stratosphere',   cls: 'tier-deep',      emoji: '🚀' };
        return                   { key: 'shallow',   label: 'Troposphere',    cls: 'tier-shallow',   emoji: '☁️' };
    }

    function calcBaseKm(rarity) {
        return Math.round(35 + rarity * 9.5);
    }

    function calcSpeedBonus(secondsLeft) {
        if (secondsLeft <= 0) return 0;
        return Math.round((Math.max(0, Math.min(PROMPT_SECONDS, secondsLeft)) / PROMPT_SECONDS) * 50);
    }

    // ---------------- DOM References ----------------
    const spaceCanvas = document.getElementById('space-canvas');
    const stageCallout = document.getElementById('stage-callout');
    const stageCalloutText = document.getElementById('stage-callout-text');
    const achToast = document.getElementById('ach-toast');
    const achToastIcon = document.getElementById('ach-toast-icon');
    const achToastTitle = document.getElementById('ach-toast-title');
    const achToastDesc = document.getElementById('ach-toast-desc');

    const btnToggleAnswers = document.getElementById('btn-toggle-answers');
    const allAnswersEl = document.getElementById('all-answers');
    const btnModeDaily = document.getElementById('btn-mode-daily');
    const btnModeEndless = document.getElementById('btn-mode-endless');
    const statBestAlt = document.getElementById('stat-best-alt');
    const statStreak = document.getElementById('stat-streak');
    const btnAchievements = document.getElementById('btn-achievements');
    const achCountLabel = document.getElementById('ach-count-label');
    const btnSfx = document.getElementById('btn-sfx');
    const btnStats = document.getElementById('btn-stats');
    const btnHelp = document.getElementById('btn-help');

    // Mobile burger menu & drawer elements
    const btnMobileMenu = document.getElementById('btn-mobile-menu');
    const mobileMenuDrawer = document.getElementById('mobile-menu-drawer');
    const mobileMenuBackdrop = document.getElementById('mobile-menu-backdrop');
    const mobileModePill = document.getElementById('mobile-mode-pill');
    const drawerBestAlt = document.getElementById('drawer-best-alt');
    const drawerStreak = document.getElementById('drawer-streak');
    const drawerModeDaily = document.getElementById('drawer-mode-daily');
    const drawerModeEndless = document.getElementById('drawer-mode-endless');
    const drawerBtnMp = document.getElementById('drawer-btn-mp');
    const drawerBtnSfx = document.getElementById('drawer-btn-sfx');
    const drawerSfxIcon = document.getElementById('drawer-sfx-icon');
    const drawerSfxState = document.getElementById('drawer-sfx-state');
    const drawerBtnAchievements = document.getElementById('drawer-btn-achievements');
    const drawerAchCount = document.getElementById('drawer-ach-count');
    const drawerBtnStats = document.getElementById('drawer-btn-stats');
    const drawerBtnHelp = document.getElementById('drawer-btn-help');
    const missionDeck = document.getElementById('mission-deck');

    const stageBadge = document.getElementById('stage-badge');
    const altitudeReadout = document.getElementById('altitude-readout');
    const zoneNameLabel = document.getElementById('zone-name-label');
    const milestoneList = document.getElementById('milestone-list');
    const milestoneTrackFill = document.getElementById('milestone-track-fill');

    const startCard = document.getElementById('start-card');
    const startDesc = document.getElementById('start-desc');
    const btnStartLaunch = document.getElementById('btn-start-launch');
    const runUI = document.getElementById('run-ui');

    const promptProgress = document.getElementById('prompt-progress');
    const burnDots = document.getElementById('burn-dots');
    const fuelHearts = document.getElementById('fuel-hearts');
    const timerPill = document.getElementById('timer-pill');
    const timerText = document.getElementById('timer-text');
    const timerFill = document.getElementById('timer-fill');

    const promptCategory = document.getElementById('prompt-category');
    const btnHint = document.getElementById('btn-hint');
    const promptQuestion = document.getElementById('prompt-question');
    const hintBox = document.getElementById('hint-box');

    const answerForm = document.getElementById('answer-form');
    const inputBox = document.getElementById('input-box');
    const answerInput = document.getElementById('answer-input');
    const inputFieldWrap = answerInput ? answerInput.parentElement : null;
    const answerGhost = document.getElementById('answer-ghost');
    const autocompleteChip = document.getElementById('autocomplete-chip');
    const autocompleteChipText = document.getElementById('autocomplete-chip-text');
    let currentPredictions = [];
    let currentPredIndex = 0;
    let currentPrediction = null;
    const btnSubmit = document.getElementById('btn-submit');
    const feedbackToast = document.getElementById('feedback-toast');
    const burnFlightBanner = document.getElementById('burn-flight-banner');
    const burnFlightStatus = document.getElementById('burn-flight-status');
    const burnFlightTarget = document.getElementById('burn-flight-target');
    const btnSkipBurn = document.getElementById('btn-skip-burn');

    const revealCard = document.getElementById('reveal-card');
    const revealStatusLabel = document.getElementById('reveal-status-label');
    const revealAnswer = document.getElementById('reveal-answer');
    const revealMeters = document.getElementById('reveal-meters');
    const revealTier = document.getElementById('reveal-tier');
    const revealBreakdown = document.getElementById('reveal-breakdown');
    const benchObviousName = document.getElementById('bench-obvious-name');
    const benchObviousAlt = document.getElementById('bench-obvious-alt');
    const benchGemName = document.getElementById('bench-gem-name');
    const benchGemAlt = document.getElementById('bench-gem-alt');
    const btnNextPrompt = document.getElementById('btn-next-prompt');
    const flightHistory = document.getElementById('flight-history');

    const summaryModal = document.getElementById('summary-modal');
    const summaryTitle = document.getElementById('summary-title');
    const summaryAlt = document.getElementById('summary-alt');
    const summaryZone = document.getElementById('summary-zone');
    const summaryNewbest = document.getElementById('summary-newbest');
    const sumMode = document.getElementById('sum-mode');
    const sumBest = document.getElementById('sum-best');
    const sumDeepest = document.getElementById('sum-deepest');
    const sumAvgRarity = document.getElementById('sum-avg-rarity');
    const summaryLog = document.getElementById('summary-log');
    const btnShareLog = document.getElementById('btn-share-log');
    const btnPlayAgain = document.getElementById('btn-play-again');
    const btnCloseSummary = document.getElementById('btn-close-summary');

    const achModal = document.getElementById('ach-modal');
    const achModalSub = document.getElementById('ach-modal-sub');
    const achGrid = document.getElementById('ach-grid');
    const btnCloseAch = document.getElementById('btn-close-ach');

    const statsModal = document.getElementById('stats-modal');
    const btnCloseStats = document.getElementById('btn-close-stats');
    const helpModal = document.getElementById('help-modal');
    const btnCloseHelp = document.getElementById('btn-close-help');

    // ---------------- Web Audio SFX ----------------
    let audioCtx = null;
    let audioBus = null;
    let masterGainNode = null;
    let sfxEnabled = true;
    try { sfxEnabled = localStorage.getItem(STORAGE_SFX) !== 'off'; } catch (e) { /* ignore */ }

    function isGlobalSfxMuted() {
        try { return localStorage.getItem('sfx_muted') === '1'; } catch (e) { return false; }
    }

    function readCgVolume() {
        try {
            const raw = localStorage.getItem('cg_volume');
            if (raw === null || raw === '') return 0.7;
            const n = parseFloat(raw);
            return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0.7;
        } catch (e) {
            return 0.7;
        }
    }

    function computeMasterGain() {
        if (!sfxEnabled || isGlobalSfxMuted()) return 0;
        return Math.min(0.42, readCgVolume() * 0.42);
    }

    function syncMasterGain() {
        if (!masterGainNode || !audioCtx) return;
        const target = computeMasterGain();
        try {
            masterGainNode.gain.setTargetAtTime(target, audioCtx.currentTime, 0.015);
        } catch (e) {
            try { masterGainNode.gain.value = target; } catch (_) { /* ignore */ }
        }
    }

    function ensureAudioBus() {
        if (!audioCtx) return null;
        if (!audioBus) {
            try {
                audioBus = audioCtx.createGain();
                audioBus.gain.setValueAtTime(1, audioCtx.currentTime);

                const lowpass = audioCtx.createBiquadFilter();
                lowpass.type = 'lowpass';
                lowpass.frequency.setValueAtTime(11000, audioCtx.currentTime);
                lowpass.Q.setValueAtTime(0.5, audioCtx.currentTime);

                const compressor = audioCtx.createDynamicsCompressor();
                compressor.threshold.setValueAtTime(-16, audioCtx.currentTime);
                compressor.knee.setValueAtTime(12, audioCtx.currentTime);
                compressor.ratio.setValueAtTime(12, audioCtx.currentTime);
                compressor.attack.setValueAtTime(0.002, audioCtx.currentTime);
                compressor.release.setValueAtTime(0.14, audioCtx.currentTime);

                masterGainNode = audioCtx.createGain();
                masterGainNode.gain.setValueAtTime(computeMasterGain(), audioCtx.currentTime);

                audioBus.connect(lowpass);
                lowpass.connect(compressor);
                compressor.connect(masterGainNode);
                masterGainNode.connect(audioCtx.destination);
            } catch (e) {
                try {
                    if (!masterGainNode) masterGainNode = audioCtx.createGain();
                    masterGainNode.gain.value = computeMasterGain();
                    if (!audioBus) audioBus = masterGainNode;
                    masterGainNode.connect(audioCtx.destination);
                } catch (_) {
                    audioBus = audioCtx.destination;
                }
            }
        }
        syncMasterGain();
        return audioBus;
    }

    function initAudio() {
        try {
            if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            if (audioCtx.state === 'suspended') audioCtx.resume();
            ensureAudioBus();
        } catch (e) { /* ignore */ }
    }

    window.addEventListener('storage', (e) => {
        if (e.key === 'cg_volume' || e.key === 'sfx_muted') syncMasterGain();
    });

    function updateSfxBtn() {
        btnSfx.classList.toggle('active', !sfxEnabled);
        btnSfx.innerHTML = sfxEnabled
            ? '<i class="fa-solid fa-volume-high"></i>'
            : '<i class="fa-solid fa-volume-xmark"></i>';
        btnSfx.title = sfxEnabled ? 'Mute sound' : 'Unmute sound';
        if (drawerSfxIcon) {
            drawerSfxIcon.className = sfxEnabled ? 'fa-solid fa-volume-high' : 'fa-solid fa-volume-xmark';
        }
        if (drawerSfxState) {
            drawerSfxState.textContent = sfxEnabled ? 'On' : 'Muted';
            drawerSfxState.classList.toggle('muted', !sfxEnabled);
        }
    }

    function setMobileMenuOpen(open) {
        if (!mobileMenuDrawer || !btnMobileMenu) return;
        const isOpen = Boolean(open);
        mobileMenuDrawer.classList.toggle('open', isOpen);
        mobileMenuDrawer.setAttribute('aria-hidden', String(!isOpen));
        if (mobileMenuBackdrop) {
            mobileMenuBackdrop.classList.toggle('open', isOpen);
            mobileMenuBackdrop.setAttribute('aria-hidden', String(!isOpen));
        }
        btnMobileMenu.setAttribute('aria-expanded', String(isOpen));
        btnMobileMenu.setAttribute('aria-label', isOpen ? 'Close mission menu' : 'Open mission menu');
        const icon = btnMobileMenu.querySelector('i');
        if (icon) icon.className = isOpen ? 'fa-solid fa-xmark' : 'fa-solid fa-bars';
    }

    function isMobileMenuOpen() {
        return Boolean(mobileMenuDrawer && mobileMenuDrawer.classList.contains('open'));
    }

    function syncViewportHeight() {
        const vv = window.visualViewport;
        const h = vv ? Math.round(vv.height) : window.innerHeight;
        if (h > 120) {
            document.documentElement.style.setProperty('--vvh', `${h}px`);
        }
        const isPortraitMobile = window.innerWidth <= 780 && window.innerHeight >= window.innerWidth;
        const inputFocused = document.activeElement === answerInput;
        const heightShrank = vv ? (vv.height < window.innerHeight * 0.80) : false;
        const kbActive = Boolean(isPortraitMobile && inputFocused && (heightShrank || h < 540));
        document.body.classList.toggle('kb-open', kbActive);
    }

    function scheduleTone(type, freqStart, freqEnd, dur, peakGain, delay) {
        if (!sfxEnabled || isGlobalSfxMuted()) return;
        initAudio();
        const bus = ensureAudioBus();
        if (!audioCtx || !bus) return;
        const t0 = audioCtx.currentTime + (delay || 0);
        const safeDur = Math.max(0.02, dur);
        const safeGain = Math.min(0.10, Math.max(0.0002, peakGain));
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freqStart, t0);
        if (freqEnd && freqEnd !== freqStart) {
            o.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + safeDur);
        }
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(safeGain, t0 + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + safeDur);
        o.connect(g);
        g.connect(bus);
        o.start(t0);
        o.stop(t0 + safeDur + 0.02);
    }

    const Sound = {
        ignition(isGem) {
            if (!sfxEnabled || isGlobalSfxMuted()) return;
            initAudio();
            const bus = ensureAudioBus();
            if (!audioCtx || !bus) return;
            const now = audioCtx.currentTime;

            // Thruster roar using filtered noise buffer
            const dur = isGem ? 0.85 : 0.55;
            const bufLen = Math.floor(audioCtx.sampleRate * dur);
            const buf = audioCtx.createBuffer(1, bufLen, audioCtx.sampleRate);
            const ch = buf.getChannelData(0);
            for (let i = 0; i < bufLen; i++) ch[i] = (Math.random() * 2 - 1);

            const noise = audioCtx.createBufferSource();
            noise.buffer = buf;
            const filter = audioCtx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(240, now);
            filter.frequency.exponentialRampToValueAtTime(920, now + dur * 0.6);
            const gain = audioCtx.createGain();
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.linearRampToValueAtTime(0.09, now + 0.005);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

            noise.connect(filter);
            filter.connect(gain);
            gain.connect(bus);
            noise.start(now);
            noise.stop(now + dur + 0.02);

            if (isGem) {
                [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
                    scheduleTone('triangle', freq, freq, 0.27, 0.075, 0.08 + idx * 0.06);
                });
            }
        },
        stageSep() {
            [320, 640, 960].forEach((freq, idx) => {
                scheduleTone(idx === 0 ? 'square' : 'sine', freq, freq, 0.32, idx === 0 ? 0.07 : 0.08, idx * 0.07);
            });
        },
        achievement() {
            [587.33, 783.99, 987.77, 1174.66].forEach((freq, idx) => {
                scheduleTone('triangle', freq, freq, 0.42, 0.08, idx * 0.07);
            });
        },
        error() {
            scheduleTone('sawtooth', 170, 105, 0.16, 0.075, 0);
        },
        tickUrgent() {
            scheduleTone('sine', 860, 860, 0.07, 0.04, 0);
        }
    };

    // ---------------- Date & Seeded RNG ----------------
    function pad2(n) { return String(n).padStart(2, '0'); }
    function getTodayKey(d = new Date()) {
        return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    }
    function getYesterdayKey() {
        const d = new Date();
        d.setDate(d.getDate() - 1);
        return getTodayKey(d);
    }
    function hashStr(str) {
        let h = 2166136261;
        for (let i = 0; i < str.length; i++) {
            h ^= str.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return h >>> 0;
    }
    function mulberry32(seed) {
        let a = seed >>> 0;
        return function () {
            a |= 0;
            a = (a + 0x6D2B79F5) | 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    function shuffleSeeded(arr, rng) {
        const out = arr.slice();
        for (let i = out.length - 1; i > 0; i--) {
            const j = Math.floor(rng() * (i + 1));
            const tmp = out[i];
            out[i] = out[j];
            out[j] = tmp;
        }
        return out;
    }

    // ---------------- Answer Normalization & Predictive Autocorrect ----------------
    function normalizeText(raw) {
        return String(raw || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/&/g, ' and ')
            .replace(/[^a-z0-9\s]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .replace(/^(the|a|an)\s+/i, '');
    }

    function compactText(norm) {
        return norm.replace(/\s+/g, '');
    }

    function singularize(word) {
        if (word.length <= 3) return word;
        if (word.endsWith('ies') && word.length > 4) return word.slice(0, -3) + 'y';
        if (word.endsWith('es') && word.length > 4 && /(s|x|z|ch|sh)es$/.test(word)) return word.slice(0, -2);
        if (word.endsWith('s') && !word.endsWith('ss') && !word.endsWith('us') && !word.endsWith('is')) return word.slice(0, -1);
        return word;
    }

    // Collapses doubled letters and normalizes common phonetic spelling slips
    function phoneticKey(str) {
        return compactText(str)
            .replace(/(.)\1+/g, '$1')
            .replace(/ph/g, 'f')
            .replace(/ck/g, 'k')
            .replace(/kh/g, 'k')
            .replace(/qu/g, 'kw')
            .replace(/c([eiy])/g, 's$1')
            .replace(/c/g, 'k')
            .replace(/z/g, 's')
            .replace(/y/g, 'i');
    }

    // Damerau-Levenshtein distance (treats adjacent letter swaps like "frnace" as 1 edit)
    function damerauLevenshtein(a, b, maxDist = 3) {
        const m = a.length;
        const n = b.length;
        if (Math.abs(m - n) > maxDist) return 99;
        if (m === 0) return n;
        if (n === 0) return m;

        const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
        for (let i = 0; i <= m; i++) dp[i][0] = i;
        for (let j = 0; j <= n; j++) dp[0][j] = j;

        for (let i = 1; i <= m; i++) {
            let rowMin = 99;
            for (let j = 1; j <= n; j++) {
                const cost = a[i - 1] === b[j - 1] ? 0 : 1;
                let val = Math.min(
                    dp[i - 1][j] + 1,
                    dp[i][j - 1] + 1,
                    dp[i - 1][j - 1] + cost
                );
                if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
                    val = Math.min(val, dp[i - 2][j - 2] + 1);
                }
                dp[i][j] = val;
                if (val < rowMin) rowMin = val;
            }
            if (rowMin > maxDist) return 99;
        }
        return dp[m][n];
    }

    function maxAllowedEdits(len) {
        if (len >= 11) return 3;
        if (len >= 7) return 2;
        if (len >= 4) return 1;
        return 0;
    }

    function matchAnswer(promptObj, userRaw) {
        const norm = normalizeText(userRaw);
        if (!norm) return null;

        const normCompact = compactText(norm);
        const normSing = norm.split(' ').map(singularize).join(' ');
        const normPhon = phoneticKey(norm);

        // Pass 1: Exact, spaceless-exact, or singular/plural match
        for (const ans of promptObj.answers) {
            const candidates = [ans.text].concat(ans.aliases || []);
            for (const c of candidates) {
                const cn = normalizeText(c);
                if (!cn) continue;
                if (cn === norm || compactText(cn) === normCompact) {
                    return { ans, fuzzy: false };
                }
                const cnSing = cn.split(' ').map(singularize).join(' ');
                if (cnSing === normSing && normSing.length >= 3) {
                    return { ans, fuzzy: false };
                }
            }
        }

        // Pass 2: Predictive autocorrect (phonetic, doubled letters, transpositions, typos, strong prefixes & distinctive words)
        if (normCompact.length < 4) return null;

        let bestAns = null;
        let bestScore = Infinity; // lower is better

        for (const ans of promptObj.answers) {
            const candidates = [ans.text].concat(ans.aliases || []);
            for (const c of candidates) {
                const cn = normalizeText(c);
                const cnCompact = compactText(cn);
                if (cnCompact.length < 4) continue;

                // 2a. Exact phonetic/deduplicated match (e.g. "misisipi" -> "Mississippi", "kazakstan" -> "Kazakhstan")
                const cnPhon = phoneticKey(cn);
                if (normPhon.length >= 4 && normPhon === cnPhon) {
                    const score = 0.25 + Math.abs(normCompact.length - cnCompact.length) * 0.05;
                    if (score < bestScore) { bestScore = score; bestAns = ans; }
                    continue;
                }

                // 2b. Damerau-Levenshtein on spaceless forms (handles swaps, missing/extra letters, missing spaces)
                const minLen = Math.min(normCompact.length, cnCompact.length);
                const maxLen = Math.max(normCompact.length, cnCompact.length);
                const limit = maxAllowedEdits(maxLen);
                if (limit > 0) {
                    const dist = damerauLevenshtein(normCompact, cnCompact, limit);
                    // For 4-char words, require same first letter or pure transposition to avoid false positives
                    const validShort = minLen > 4 || (dist === 1 && (normCompact[0] === cnCompact[0] || normCompact.length === cnCompact.length));
                    if (dist <= limit && validShort) {
                        const score = dist + (dist / maxLen);
                        if (score < bestScore) { bestScore = score; bestAns = ans; }
                        continue;
                    }
                }

                // 2c. Phonetic near-miss (1 edit on phonetic skeleton for longer words, e.g. "philipines" / "liechtenstien")
                if (normPhon.length >= 6 && cnPhon.length >= 6) {
                    const pDist = damerauLevenshtein(normPhon, cnPhon, 1);
                    if (pDist === 1) {
                        const score = 1.6 + Math.abs(normCompact.length - cnCompact.length) * 0.08;
                        if (score < bestScore) { bestScore = score; bestAns = ans; }
                        continue;
                    }
                }

                // 2d. Strong prefix match (e.g. "luxemb" -> "Luxembourg", "bosnia" -> "Bosnia and Herzegovina")
                if (normCompact.length >= 5 && cnCompact.startsWith(normCompact) && normCompact.length / cnCompact.length >= 0.5) {
                    const score = 2.2 + (1 - normCompact.length / cnCompact.length);
                    if (score < bestScore) { bestScore = score; bestAns = ans; }
                    continue;
                }

                // 2e. Distinctive word match inside multi-word answers (e.g. "kilimanjaro" -> "Mount Kilimanjaro")
                const words = cn.split(' ');
                if (words.length > 1 && norm.indexOf(' ') === -1 && normCompact.length >= 6) {
                    for (const w of words) {
                        if (w.length < 6) continue;
                        if (w === normCompact || damerauLevenshtein(normCompact, w, 1) <= 1) {
                            const score = 2.6 + (w === normCompact ? 0 : 0.4);
                            if (score < bestScore) { bestScore = score; bestAns = ans; }
                            break;
                        }
                    }
                }
            }
        }

        if (bestAns) return { ans: bestAns, fuzzy: true };
        return null;
    }

    function getPredictions(promptObj, userRaw) {
        if (!promptObj || !userRaw) return [];
        const trimmed = userRaw.trimStart();
        const norm = normalizeText(trimmed);
        if (norm.length < 2) return [];

        const lowerRaw = trimmed.toLowerCase();
        const seen = new Set();
        const results = [];

        const coopUsed = mpState.active && mpState.mode === 'coop' ? mpState.coopUsedByPrompt[promptIdx] : null;

        // 1. Direct prefixes on primary answer text (snappy inline ghost text starting at 2 chars)
        const directPrefixes = [];
        for (const ans of promptObj.answers) {
            const key = normalizeText(ans.text);
            if (usedAnswers.has(key) || (coopUsed && coopUsed.has(key))) continue;
            const textLower = ans.text.toLowerCase();
            if (textLower === lowerRaw) return []; // user already typed exact match
            if (textLower.startsWith(lowerRaw)) {
                directPrefixes.push(ans);
            }
        }
        directPrefixes.sort((a, b) => a.text.length - b.text.length);
        for (const ans of directPrefixes.slice(0, 5)) {
            seen.add(ans.text);
            results.push({ ans, isDirectPrefix: true });
        }

        // 2. Normalized prefixes on primary text or aliases (3+ chars)
        if (norm.length >= 3 && results.length < 5) {
            const normPrefixes = [];
            for (const ans of promptObj.answers) {
                const key = normalizeText(ans.text);
                if (usedAnswers.has(key) || (coopUsed && coopUsed.has(key)) || seen.has(ans.text)) continue;
                const candidates = [ans.text].concat(ans.aliases || []);
                for (const c of candidates) {
                    const cn = normalizeText(c);
                    if (cn === norm) return [];
                    if (cn.startsWith(norm)) {
                        normPrefixes.push(ans);
                        break;
                    }
                }
            }
            normPrefixes.sort((a, b) => a.text.length - b.text.length);
            for (const ans of normPrefixes) {
                if (results.length >= 5) break;
                seen.add(ans.text);
                results.push({ ans, isDirectPrefix: false });
            }
        }

        // 3. Fuzzy / phonetic autocorrect prediction (3+ chars, e.g. "frnace" -> "France")
        if (norm.length >= 3 && results.length === 0) {
            const fuzzyMatch = matchAnswer(promptObj, trimmed);
            if (fuzzyMatch && !usedAnswers.has(normalizeText(fuzzyMatch.ans.text)) && !(coopUsed && coopUsed.has(normalizeText(fuzzyMatch.ans.text)))) {
                if (fuzzyMatch.ans.text.toLowerCase() !== lowerRaw) {
                    results.push({ ans: fuzzyMatch.ans, isDirectPrefix: false });
                }
            }
        }

        return results;
    }

    function clearPrediction() {
        currentPredictions = [];
        currentPredIndex = 0;
        currentPrediction = null;
        if (answerGhost) {
            answerGhost.innerHTML = '';
            answerGhost.style.paddingRight = '';
        }
        if (autocompleteChip) {
            autocompleteChip.classList.add('hidden');
            autocompleteChip.classList.remove('is-prefix');
        }
        if (answerInput) answerInput.style.paddingRight = '';
    }

    function renderActivePrediction() {
        if (!currentPredictions.length) {
            clearPrediction();
            return;
        }
        const raw = answerInput.value;
        const pred = currentPredictions[currentPredIndex % currentPredictions.length];
        currentPrediction = pred.ans;
        const isInline = pred.isDirectPrefix && pred.ans.text.toLowerCase().startsWith(raw.toLowerCase());

        if (answerGhost) {
            if (isInline) {
                const rest = pred.ans.text.slice(raw.length);
                answerGhost.innerHTML = `<span class="ghost-typed">${escapeHtml(raw)}</span><span class="ghost-rest">${escapeHtml(rest)}</span>`;
                answerGhost.scrollLeft = answerInput.scrollLeft;
            } else {
                answerGhost.innerHTML = '';
            }
        }

        if (autocompleteChip && autocompleteChipText) {
            const multi = currentPredictions.length > 1 ? ` ${currentPredIndex + 1}/${currentPredictions.length}` : '';
            autocompleteChipText.textContent = isInline
                ? multi.trim()
                : `→ ${pred.ans.text}${multi}`;
            autocompleteChip.classList.toggle('is-prefix', isInline);
            autocompleteChip.classList.remove('hidden');

            // Dynamically match right padding to exact chip width (no clunky fixed jump!)
            const maxPad = answerInput.clientWidth ? Math.floor(answerInput.clientWidth * 0.66) : 220;
            const padPx = Math.min(maxPad, Math.max(46, autocompleteChip.offsetWidth + 14));
            answerInput.style.paddingRight = `${padPx}px`;
            if (answerGhost) answerGhost.style.paddingRight = `${padPx}px`;
        }
    }

    function updatePredictionUI() {
        if (!runActive || promptResolved || !currentPrompt || answerInput.disabled) {
            clearPrediction();
            return;
        }
        currentPredictions = getPredictions(currentPrompt, answerInput.value);
        currentPredIndex = 0;
        renderActivePrediction();
    }

    function acceptPrediction() {
        if (!currentPrediction) return false;
        answerInput.value = currentPrediction.text;
        clearPrediction();
        // Tactile audio chirp + subtle lock-in border flash
        scheduleTone('triangle', 660, 880, 0.05, 0.04, 0);
        scheduleTone('sine', 990, 1180, 0.055, 0.032, 0.025);
        if (inputFieldWrap) {
            inputFieldWrap.classList.remove('snap-flash');
            void inputFieldWrap.offsetWidth;
            inputFieldWrap.classList.add('snap-flash');
            window.setTimeout(() => inputFieldWrap.classList.remove('snap-flash'), 220);
        }
        try { answerInput.focus({ preventScroll: true }); } catch (_) { answerInput.focus(); }
        const len = answerInput.value.length;
        try { answerInput.setSelectionRange(len, len); } catch (_) {}
        return true;
    }

    // Daily selection: the pool is reshuffled per "cycle" and dealt out in chunks, so no prompt
    // repeats until the whole pool is used. Each day's chunk is then re-picked for category variety
    // and shuffled in order, so consecutive days feel very different.
    function pickDailyPrompts(dateKey) {
        const [y, m, d] = dateKey.split('-').map(Number);
        const dayNum = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
        const n = promptsData.length;
        const perCycle = Math.max(1, Math.floor(n / DAILY_COUNT));
        const cycle = Math.floor(dayNum / perCycle);
        const slot = dayNum % perCycle;
        const order = shuffleSeeded(promptsData, mulberry32(hashStr('orbitallaunch-cycle-' + cycle)));
        let picks = order.slice(slot * DAILY_COUNT, slot * DAILY_COUNT + DAILY_COUNT);
        if (picks.length < DAILY_COUNT) {
            const extra = order.filter(p => !picks.includes(p));
            picks = picks.concat(shuffleSeeded(extra, mulberry32(hashStr('fill-' + dateKey))).slice(0, DAILY_COUNT - picks.length));
        }
        const rng = mulberry32(hashStr('orbitallaunch-' + dateKey));
        picks = shuffleSeeded(picks, rng);
        for (let i = 1; i < picks.length; i++) {
            if (picks[i].category === picks[i - 1].category) {
                const j = picks.findIndex((p, k) => k > i && p.category !== picks[i - 1].category);
                if (j > -1) { const t = picks[i]; picks[i] = picks[j]; picks[j] = t; }
            }
        }
        return picks;
    }

    function renderAllAnswers(log) {
        const groups = [
            { label: 'Supernova Gem (85-100)', min: 85, max: 101, cls: 'tier-legendary' },
            { label: 'Orbital (60-84)', min: 60, max: 85, cls: 'tier-abyssal' },
            { label: 'Stratosphere (30-59)', min: 30, max: 60, cls: 'tier-deep' },
            { label: 'Troposphere (0-29)', min: 0, max: 30, cls: 'tier-shallow' }
        ];
        const picked = log.missed ? '' : String(log.answer || '').toLowerCase();
        allAnswersEl.innerHTML = groups.map(g => {
            const items = currentPrompt.answers
                .filter(a => a.rarity >= g.min && a.rarity < g.max)
                .sort((a, b) => a.rarity - b.rarity);
            if (!items.length) return '';
            const chips = items.map(a => `<span class="aa-chip${a.text.toLowerCase() === picked ? ' picked' : ''}">${escapeHtml(a.text)}<small>${a.rarity}</small></span>`).join('');
            return `<div class="aa-group ${g.cls}"><h4>${g.label}</h4><div class="aa-chips">${chips}</div></div>`;
        }).join('');
    }

    function getPromptExtremes(promptObj) {
        const sorted = [...promptObj.answers].sort((a, b) => a.rarity - b.rarity);
        return { obvious: sorted[0], gem: sorted[sorted.length - 1] };
    }

    function escapeHtml(str) {
        return String(str).replace(/[&<>"']/g, s => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        })[s]);
    }

    // ---------------- Persistent Stats & Achievements ----------------
    const DEFAULT_STATS = {
        bestAlt: 0,
        bestDailyAlt: 0,
        bestEndlessAlt: 0,
        bestBurnKm: 0,
        dailyRuns: 0,
        streak: 0,
        lastDailyDate: '',
        tiers: { shallow: 0, deep: 0, abyssal: 0, legendary: 0 },
        unlockedAchievements: [],
        dailyState: null
    };

    function loadStats() {
        try {
            const raw = localStorage.getItem(STORAGE_STATS);
            if (!raw) return structuredClone(DEFAULT_STATS);
            const parsed = JSON.parse(raw);
            return {
                ...structuredClone(DEFAULT_STATS),
                ...parsed,
                tiers: { ...DEFAULT_STATS.tiers, ...(parsed.tiers || {}) },
                unlockedAchievements: Array.isArray(parsed.unlockedAchievements) ? parsed.unlockedAchievements : []
            };
        } catch (e) {
            return structuredClone(DEFAULT_STATS);
        }
    }

    function saveStats() {
        if (isMpActive()) return;
        try {
            localStorage.setItem(STORAGE_STATS, JSON.stringify(stats));
            localStorage.setItem(STORAGE_BEST_ALT, String(stats.bestAlt));
        } catch (e) { /* ignore */ }
    }

    let stats = loadStats();

    // ---------------- Multiplayer State (declared before boot/init) ----------------
    const MP_COOP_ALT_PER_PLAYER = 2400; // Calibrated to Mars Flyby (~343 km/burn × 7 burns)
    const mpState = {
        active: false,
        mode: 'versus',
        ctx: null,
        localId: 'host',
        players: {},
        playerOrder: [],
        coopTargetAlt: 4800,
        coopUsedByPrompt: [],
        finished: false
    };

    function isMpActive() {
        return Boolean(mpState.active || (window.CGMP && typeof window.CGMP.isActive === 'function' && window.CGMP.isActive()));
    }

    // ---------------- Game State ----------------
    let promptsData = [];
    let mode = 'daily';
    let runActive = false;
    let runFinished = false;
    let totalAlt = 0;
    let currentStageNum = 1;
    let hearts = MAX_HEARTS;
    let promptIdx = 0;
    let runQueue = [];
    let currentPrompt = null;
    let promptResolved = false;
    let usedAnswers = new Set();
    let runLogs = [];
    let isNewRecordThisRun = false;
    let burnTargetAlt = 0;
    let justSubmittedAt = 0;

    let timerHandle = null;
    let promptStartMs = 0;
    let lastUrgentSec = -1;

    let lastHudAlt = -1;
    let lastHudStage = -1;
    let lastHudMilestone = -1;
    let lastHudHasAlt = null;
    let lastHudPct = '';

    // ---------------- Achievement Queue ----------------
    const achQueue = [];
    let achToastTimer = 0;
    let stageCalloutTimer = 0;

    function unlockAchievements(ctx) {
        if (isMpActive()) return;
        let unlockedAny = false;
        for (const a of ACHIEVEMENTS) {
            if (!stats.unlockedAchievements.includes(a.id) && a.check(ctx)) {
                stats.unlockedAchievements.push(a.id);
                achQueue.push(a);
                unlockedAny = true;
            }
        }
        if (unlockedAny) {
            saveStats();
            renderAchievementsHeader();
            pumpAchToast();
        }
    }

    function pumpAchToast() {
        if (achToastTimer || !achQueue.length) return;
        const next = achQueue.shift();
        achToastIcon.className = `fa-solid ${next.icon}`;
        achToastTitle.textContent = next.name;
        achToastDesc.textContent = next.desc;
        achToast.classList.add('visible');
        Sound.achievement();
        achToastTimer = window.setTimeout(() => {
            achToast.classList.remove('visible');
            achToastTimer = 0;
            if (achQueue.length) pumpAchToast();
        }, 3100);
    }

    function showStageCallout(text) {
        window.clearTimeout(stageCalloutTimer);
        stageCalloutText.textContent = text;
        stageCallout.classList.add('visible');
        stageCalloutTimer = window.setTimeout(() => {
            stageCallout.classList.remove('visible');
        }, 2800);
    }

    function renderAchievementsHeader() {
        const txt = `${stats.unlockedAchievements.length}/${ACHIEVEMENTS.length}`;
        achCountLabel.textContent = txt;
        if (drawerAchCount) drawerAchCount.textContent = txt;
    }

    function openAchievementsModal() {
        achModalSub.textContent = `${stats.unlockedAchievements.length} of ${ACHIEVEMENTS.length} unlocked across all launches.`;
        achGrid.innerHTML = '';
        for (const a of ACHIEVEMENTS) {
            const ok = stats.unlockedAchievements.includes(a.id);
            const card = document.createElement('div');
            card.className = `ach-card${ok ? ' unlocked' : ''}`;
            card.innerHTML = `
                <div class="ach-icon"><i class="fa-solid ${a.icon}"></i></div>
                <div>
                    <div class="ach-name">${escapeHtml(a.name)}</div>
                    <div class="ach-req">${escapeHtml(a.desc)}</div>
                </div>
            `;
            achGrid.appendChild(card);
        }
        achModal.classList.add('active');
    }

    // ---------------- Milestone Ruler ----------------
    function initMilestoneList() {
        const rows = milestoneList.querySelectorAll('.milestone-row');
        rows.forEach(r => r.remove());
        for (const m of MILESTONES) {
            const row = document.createElement('div');
            row.className = 'milestone-row';
            row.dataset.alt = String(m.alt);
            row.innerHTML = `<span>${m.short}</span><span class="milestone-km">${m.alt >= 1000 ? (m.alt / 1000).toFixed(1) + 'k' : m.alt}</span>`;
            milestoneList.appendChild(row);
        }
    }

    function updateTelemetryHud(alt) {
        const rounded = Math.round(alt);
        const m = getMilestone(alt);
        const s = getStage(alt);
        const hasAlt = alt > 0;
        const pctVal = Math.min(100, Math.pow(Math.min(alt, 10500) / 10500, 0.58) * 100);
        const pctStr = `${pctVal.toFixed(1)}%`;

        if (rounded !== lastHudAlt) {
            lastHudAlt = rounded;
            altitudeReadout.textContent = `${rounded.toLocaleString()} km`;
            if (burnFlightBanner && burnFlightBanner.classList.contains('visible')) {
                burnFlightTarget.textContent = `${rounded.toLocaleString()} / ${Math.round(burnTargetAlt).toLocaleString()} km`;
            }
        }

        if (m.alt !== lastHudMilestone || hasAlt !== lastHudHasAlt) {
            lastHudMilestone = m.alt;
            lastHudHasAlt = hasAlt;
            zoneNameLabel.textContent = m.label;
            const rows = milestoneList.querySelectorAll('.milestone-row');
            let currentRow = null;
            rows.forEach(row => {
                const mAlt = Number(row.dataset.alt);
                row.classList.toggle('reached', alt >= mAlt && (mAlt > 0 || alt > 0));
                const isCur = m.alt === mAlt;
                row.classList.toggle('current', isCur);
                if (isCur) currentRow = row;
            });
            // Keep active milestone chip visible in horizontal mobile strip without scrolling page
            if (currentRow && milestoneList.scrollWidth > milestoneList.clientWidth + 4) {
                const targetLeft = Math.max(0, currentRow.offsetLeft - (milestoneList.clientWidth - currentRow.offsetWidth) / 2);
                milestoneList.scrollTo({ left: targetLeft, behavior: 'smooth' });
            }
        }

        if (s.num !== lastHudStage) {
            lastHudStage = s.num;
            stageBadge.innerHTML = `<i class="fa-solid fa-fire"></i> ${s.name}`;
        }

        if (pctStr !== lastHudPct) {
            lastHudPct = pctStr;
            milestoneTrackFill.style.height = pctStr;
        }
    }

    // ---------------- Visuals & Flight Callbacks ----------------
    function setBurnBannerVisible(visible) {
        if (!burnFlightBanner) return;
        burnFlightBanner.classList.toggle('visible', Boolean(visible));
    }

    function resetTransientEffects() {
        clearInterval(timerHandle);
        timerHandle = null;
        window.clearTimeout(achToastTimer);
        achToastTimer = 0;
        achQueue.length = 0;
        achToast.classList.remove('visible');
        window.clearTimeout(stageCalloutTimer);
        stageCalloutTimer = 0;
        stageCallout.classList.remove('visible');
        setBurnBannerVisible(false);
    }

    function isAnyModalOpen() {
        return Boolean(document.querySelector('.modal-overlay.active'));
    }

    function onAltitudeStep(curAlt, prevAlt) {
        updateTelemetryHud(curAlt);
        if (runActive && curAlt > prevAlt) {
            const nextStage = getStage(curAlt);
            if (nextStage.num > currentStageNum) {
                currentStageNum = nextStage.num;
                if (window.OrbitalVisuals) {
                    window.OrbitalVisuals.triggerStageSeparation(currentStageNum);
                }
                Sound.stageSep();
                showStageCallout(nextStage.callout);
            }
            unlockAchievements({ totalAlt: curAlt, rarity: 0, flawlessDaily: false });
        }
    }

    function onBurnComplete(log) {
        setBurnBannerVisible(false);
        if (!runActive || !log) return;

        if (!mpState.active) {
            stats.tiers[log.tierKey] = (stats.tiers[log.tierKey] || 0) + 1;
            if (log.km > stats.bestBurnKm) stats.bestBurnKm = log.km;
            if (totalAlt > stats.bestAlt) {
                stats.bestAlt = totalAlt;
                isNewRecordThisRun = true;
            }
        }

        feedbackToast.className = 'feedback-toast ok';
        feedbackToast.textContent = log.fuzzy
            ? `Typo forgiven → ${log.answer} (+${log.km} km)!`
            : `Thrusters locked: ${log.answer} (+${log.km} km)!`;

        runLogs.push(log);

        if (!mpState.active) {
            const flawlessDaily = mode === 'daily' && runLogs.length === DAILY_COUNT && runLogs.every(l => !l.missed);
            unlockAchievements({ totalAlt, rarity: log.rarity, flawlessDaily });
            persistProgress();
            renderHeaderStats();
        } else {
            mpReportLocalProgress();
        }

        showReveal(log);
        window.setTimeout(() => {
            if (revealCard.classList.contains('visible') && !isAnyModalOpen()) {
                btnNextPrompt.focus();
            }
        }, 30);
    }

    // ---------------- UI Rendering ----------------
    function renderHeaderStats() {
        const bestStr = `${stats.bestAlt.toLocaleString()} km`;
        const streakStr = String(stats.streak);
        statBestAlt.textContent = bestStr;
        statStreak.textContent = streakStr;
        if (drawerBestAlt) drawerBestAlt.textContent = bestStr;
        if (drawerStreak) drawerStreak.textContent = streakStr;
        renderAchievementsHeader();
    }

    function renderBurnDots() {
        burnDots.innerHTML = '';
        for (let i = 0; i < DAILY_COUNT; i++) {
            const dot = document.createElement('span');
            dot.className = 'burn-dot';
            const log = runLogs[i];
            if (log) dot.classList.add(log.missed ? 'missed' : 'done');
            else if (i === promptIdx && runActive && !runFinished) dot.classList.add('current');
            burnDots.appendChild(dot);
        }
    }

    function renderFuelHearts() {
        fuelHearts.innerHTML = '';
        for (let i = 0; i < MAX_HEARTS; i++) {
            const h = document.createElement('i');
            h.className = `fa-solid fa-fire-flame-simple heart${i >= hearts ? ' lost' : ''}`;
            fuelHearts.appendChild(h);
        }
    }

    function renderHistoryList() {
        flightHistory.innerHTML = '';
        for (const l of [...runLogs].reverse()) {
            const row = document.createElement('div');
            row.className = 'history-row';
            const cls = l.missed ? 'tier-missed' : `tier-${l.tierKey}`;
            row.innerHTML = `
                <div class="history-left">
                    <span class="tier-badge ${cls}">${l.emoji} ${l.missed ? 'Stall' : l.tierLabel}</span>
                    <span class="history-ans">${escapeHtml(l.missed ? l.prompt : l.answer)}</span>
                </div>
                <span class="history-alt${l.missed ? ' missed' : ''}">${l.missed ? '+0 km' : `+${l.km} km`}</span>
            `;
            flightHistory.appendChild(row);
        }
    }

    function showStartScreen() {
        runActive = false;
        runFinished = false;
        resetTransientEffects();
        startCard.style.display = 'flex';
        runUI.classList.remove('active');

        const today = getTodayKey();
        const ds = stats.dailyState;
        if (mode === 'daily') {
            if (ds && ds.date === today && ds.completed) {
                totalAlt = ds.totalAlt || 0;
                currentStageNum = getStage(totalAlt).num;
                runLogs = (ds.logs || []).slice();
                if (window.OrbitalVisuals) window.OrbitalVisuals.setInstantAltitude(totalAlt, currentStageNum);
                startDesc.textContent = `Today's launch finished at ${totalAlt.toLocaleString()} km (${getMilestone(totalAlt).label}). Review your flight log or switch to Endless!`;
                btnStartLaunch.innerHTML = '<i class="fa-solid fa-clipboard-list"></i> VIEW DAILY LOG';
            } else if (ds && ds.date === today && !ds.completed && Array.isArray(ds.logs) && ds.logs.length > 0 && ds.logs.length < DAILY_COUNT) {
                totalAlt = ds.totalAlt || 0;
                currentStageNum = getStage(totalAlt).num;
                runLogs = ds.logs.slice();
                const nextBurn = runLogs.length + 1;
                if (window.OrbitalVisuals) window.OrbitalVisuals.setInstantAltitude(totalAlt, currentStageNum);
                startDesc.textContent = `Daily launch in progress at ${totalAlt.toLocaleString()} km (${getMilestone(totalAlt).label}). Resume at Burn ${nextBurn} of ${DAILY_COUNT}.`;
                btnStartLaunch.innerHTML = `<i class="fa-solid fa-play"></i> Resume Daily Launch (Burn ${nextBurn}/${DAILY_COUNT})`;
            } else {
                totalAlt = 0;
                currentStageNum = 1;
                runLogs = [];
                if (window.OrbitalVisuals) window.OrbitalVisuals.reset();
                updateTelemetryHud(0);
                startDesc.textContent = '7 prompts, 25 seconds each. Obvious answers clear the pad — rarer answers ignite booster stages and blast past the Moon, Mars, Saturn, and beyond.';
                btnStartLaunch.innerHTML = '<i class="fa-solid fa-fire"></i> BEGIN LAUNCH';
            }
        } else {
            totalAlt = 0;
            currentStageNum = 1;
            runLogs = [];
            if (window.OrbitalVisuals) window.OrbitalVisuals.reset();
            updateTelemetryHud(0);
            startDesc.textContent = 'Endless orbital climb with 3 fuel cells. Keep guessing rare answers to pass every planet into Interstellar Space!';
            btnStartLaunch.innerHTML = '<i class="fa-solid fa-infinity"></i> BEGIN ENDLESS LAUNCH';
        }
    }

    function switchMode(nextMode) {
        if (mpState.active) return;
        if (mode === nextMode) return;
        mode = nextMode;
        btnModeDaily.classList.toggle('active', mode === 'daily');
        btnModeEndless.classList.toggle('active', mode === 'endless');
        if (drawerModeDaily) drawerModeDaily.classList.toggle('active', mode === 'daily');
        if (drawerModeEndless) drawerModeEndless.classList.toggle('active', mode === 'endless');
        if (mobileModePill) mobileModePill.textContent = mode === 'daily' ? 'Daily' : 'Endless';
        resetTransientEffects();
        if (window.OrbitalVisuals) window.OrbitalVisuals.reset();
        updateTelemetryHud(0);
        showStartScreen();
    }

    function startLaunch() {
        if (mpState.active) return;
        if (!promptsData.length) return;
        initAudio();
        resetTransientEffects();

        const today = getTodayKey();
        const ds = stats.dailyState;
        if (mode === 'daily' && ds && ds.date === today && ds.completed) {
            runLogs = (ds.logs || []).slice();
            totalAlt = ds.totalAlt || 0;
            currentStageNum = getStage(totalAlt).num;
            isNewRecordThisRun = false;
            if (window.OrbitalVisuals) window.OrbitalVisuals.setInstantAltitude(totalAlt, currentStageNum);
            openSummaryModal();
            return;
        }

        const resumeDaily = mode === 'daily'
            && ds
            && ds.date === today
            && !ds.completed
            && Array.isArray(ds.logs)
            && ds.logs.length > 0
            && ds.logs.length < DAILY_COUNT;

        runActive = true;
        runFinished = false;
        isNewRecordThisRun = false;
        hearts = MAX_HEARTS;

        if (mode === 'daily') {
            runQueue = pickDailyPrompts(today);
            burnDots.style.display = 'flex';
            fuelHearts.classList.remove('visible');
        } else {
            runQueue = shuffleSeeded(promptsData, Math.random);
            burnDots.style.display = 'none';
            fuelHearts.classList.add('visible');
            renderFuelHearts();
        }

        if (resumeDaily) {
            runLogs = ds.logs.slice();
            promptIdx = runLogs.length;
            totalAlt = ds.totalAlt || 0;
            currentStageNum = getStage(totalAlt).num;
            if (window.OrbitalVisuals) window.OrbitalVisuals.setInstantAltitude(totalAlt, currentStageNum);
        } else {
            runLogs = [];
            promptIdx = 0;
            totalAlt = 0;
            currentStageNum = 1;
            if (window.OrbitalVisuals) window.OrbitalVisuals.reset();
            updateTelemetryHud(0);
        }

        startCard.style.display = 'none';
        runUI.classList.add('active');
        renderHistoryList();

        loadCurrentPrompt();
    }

    function loadCurrentPrompt() {
        if (mode === 'endless' && promptIdx >= runQueue.length) {
            runQueue = runQueue.concat(shuffleSeeded(promptsData, Math.random));
        }

        currentPrompt = runQueue[promptIdx];
        promptResolved = false;
        usedAnswers = new Set();

        promptProgress.textContent = mode === 'daily' ? `Burn ${promptIdx + 1} / ${DAILY_COUNT}` : `Burn #${promptIdx + 1}`;
        if (mode === 'daily') renderBurnDots();

        promptCategory.textContent = currentPrompt.category;
        promptQuestion.textContent = currentPrompt.prompt;
        hintBox.textContent = currentPrompt.hint;
        hintBox.classList.remove('visible');
        btnHint.classList.remove('used');

        setBurnBannerVisible(false);
        revealCard.classList.remove('visible', 'missed');
        answerInput.value = '';
        answerInput.disabled = false;
        clearPrediction();
        btnSubmit.disabled = false;
        feedbackToast.className = 'feedback-toast';
        feedbackToast.textContent = 'Rarer answers deliver higher thrust & altitude.';

        startPromptTimer();
        const isCoarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
        if (!isCoarse) {
            window.setTimeout(() => {
                try { answerInput.focus({ preventScroll: true }); } catch (_) { answerInput.focus(); }
            }, 40);
        }
        if (missionDeck) missionDeck.scrollTop = 0;
    }

    function startPromptTimer() {
        clearInterval(timerHandle);
        promptStartMs = performance.now();
        lastUrgentSec = -1;
        timerPill.classList.remove('urgent');
        timerText.textContent = `${PROMPT_SECONDS.toFixed(1)}s`;
        timerFill.style.width = '100%';

        timerHandle = window.setInterval(() => {
            if (promptResolved) return;
            const elapsed = (performance.now() - promptStartMs) / 1000;
            const rem = Math.max(0, PROMPT_SECONDS - elapsed);
            timerText.textContent = `${rem.toFixed(1)}s`;
            timerFill.style.width = `${(rem / PROMPT_SECONDS) * 100}%`;

            if (rem <= 5 && rem > 0) {
                timerPill.classList.add('urgent');
                const sec = Math.ceil(rem);
                if (sec !== lastUrgentSec) {
                    lastUrgentSec = sec;
                    Sound.tickUrgent();
                }
            }
            if (rem <= 0) {
                clearInterval(timerHandle);
                handleTimeout();
            }
        }, 80);
    }

    function handleGuessSubmit(e) {
        e.preventDefault();
        if (!runActive || promptResolved || !currentPrompt) return;
        if (window.OrbitalVisuals && window.OrbitalVisuals.isBurning()) return;
        const raw = answerInput.value.trim();
        if (!raw) return;

        const match = matchAnswer(currentPrompt, raw);
        if (!match) {
            Sound.error();
            inputBox.classList.remove('shake');
            void inputBox.offsetWidth;
            inputBox.classList.add('shake');
            feedbackToast.className = 'feedback-toast err';
            feedbackToast.textContent = `"${raw}" didn't ignite — try another answer!`;
            answerInput.select();
            return;
        }

        const key = normalizeText(match.ans.text);
        if (mpState.active && mpState.mode === 'coop') {
            if (!mpState.coopUsedByPrompt[promptIdx]) mpState.coopUsedByPrompt[promptIdx] = new Set();
            if (mpState.coopUsedByPrompt[promptIdx].has(key)) {
                Sound.error();
                inputBox.classList.remove('shake');
                void inputBox.offsetWidth;
                inputBox.classList.add('shake');
                feedbackToast.className = 'feedback-toast err';
                feedbackToast.textContent = `Teammate already used "${match.ans.text}" on this burn — pick another answer!`;
                answerInput.select();
                return;
            }
            mpState.coopUsedByPrompt[promptIdx].add(key);
            mpSend('used_answer', { promptIdx, key, text: match.ans.text });
        }
        if (usedAnswers.has(key)) {
            feedbackToast.className = 'feedback-toast err';
            feedbackToast.textContent = 'Already used this burn!';
            return;
        }
        usedAnswers.add(key);

        justSubmittedAt = performance.now();
        promptResolved = true;
        clearInterval(timerHandle);
        timerHandle = null;
        answerInput.blur();
        answerInput.disabled = true;
        btnSubmit.disabled = true;
        clearPrediction();
        syncViewportHeight();

        const elapsed = (performance.now() - promptStartMs) / 1000;
        const rem = Math.max(0, PROMPT_SECONDS - elapsed);
        const baseKm = calcBaseKm(match.ans.rarity);
        const speedBonus = calcSpeedBonus(rem);
        const km = baseKm + speedBonus;
        const tier = getTier(match.ans.rarity);
        const isGem = match.ans.rarity >= 85;

        const fromAlt = totalAlt;
        totalAlt += km;
        burnTargetAlt = totalAlt;

        Sound.ignition(isGem);

        revealCard.classList.remove('visible', 'missed');
        burnFlightStatus.textContent = isGem ? 'Supernova Ignition · Climbing' : 'Main Engine Burn · Climbing';
        burnFlightTarget.textContent = `${Math.round(fromAlt).toLocaleString()} / ${Math.round(totalAlt).toLocaleString()} km`;
        setBurnBannerVisible(true);

        feedbackToast.className = 'feedback-toast ok';
        feedbackToast.textContent = match.fuzzy
            ? `Autocorrected → ${match.ans.text} — climbing +${km} km…`
            : `Ignition: ${match.ans.text} — climbing +${km} km…`;

        const log = {
            prompt: currentPrompt.prompt,
            answer: match.ans.text,
            rarity: match.ans.rarity,
            baseKm,
            speedBonus,
            km,
            tierKey: tier.key,
            tierLabel: tier.label,
            emoji: tier.emoji,
            fuzzy: match.fuzzy,
            missed: false
        };

        const durationSec = Math.max(2.0, Math.min(3.8, 2.0 + km / 420));
        if (window.OrbitalVisuals) {
            window.OrbitalVisuals.startBurn({
                fromAlt,
                toAlt: totalAlt,
                durationSec,
                isGem,
                meta: log
            });
        } else {
            onAltitudeStep(totalAlt, fromAlt);
            onBurnComplete(log);
        }
    }

    function handleTimeout() {
        if (promptResolved || !currentPrompt) return;
        promptResolved = true;
        clearInterval(timerHandle);
        timerHandle = null;
        answerInput.blur();
        answerInput.disabled = true;
        btnSubmit.disabled = true;
        clearPrediction();
        syncViewportHeight();
        setBurnBannerVisible(false);
        Sound.error();

        if (mode === 'endless') {
            hearts = Math.max(0, hearts - 1);
            renderFuelHearts();
        }

        feedbackToast.className = 'feedback-toast err';
        feedbackToast.textContent = 'Burn timed out — fuel stalled!';

        const log = {
            prompt: currentPrompt.prompt,
            answer: '',
            rarity: 0,
            baseKm: 0,
            speedBonus: 0,
            km: 0,
            tierKey: 'missed',
            tierLabel: 'Stalled',
            emoji: '💥',
            missed: true
        };
        runLogs.push(log);
        if (mpState.active) {
            mpReportLocalProgress();
        } else {
            persistProgress();
        }
        showReveal(log);
        window.setTimeout(() => {
            if (revealCard.classList.contains('visible') && !isAnyModalOpen()) {
                btnNextPrompt.focus();
            }
        }, 30);
    }

    function showReveal(log) {
        const { obvious, gem } = getPromptExtremes(currentPrompt);
        allAnswersEl.hidden = true;
        btnToggleAnswers.setAttribute('aria-expanded', 'false');
        btnToggleAnswers.querySelector('span').textContent = 'VIEW ALL ANSWERS';
        renderAllAnswers(log);

        revealCard.classList.toggle('missed', log.missed);
        revealCard.classList.add('visible');

        revealStatusLabel.textContent = log.missed ? 'Burn Stalled' : 'Burn Complete';
        revealAnswer.textContent = log.missed ? 'No valid answer in time' : log.answer;
        revealMeters.textContent = log.missed ? '+0 km' : `+${log.km} km`;

        revealTier.className = `tier-badge ${log.missed ? 'tier-missed' : `tier-${log.tierKey}`}`;
        revealTier.textContent = log.missed ? 'Timed Out' : `${log.tierLabel} (${log.rarity}/100)`;

        revealBreakdown.textContent = log.missed
            ? (mode === 'endless' ? `Fuel cells: ${hearts}/${MAX_HEARTS}` : 'Proceed to next stage burn')
            : `${log.baseKm} km base + ${log.speedBonus} km speed`;

        benchObviousName.textContent = obvious.text;
        benchObviousAlt.textContent = `${calcBaseKm(obvious.rarity)} km`;
        benchGemName.textContent = gem.text;
        benchGemAlt.textContent = `${calcBaseKm(gem.rarity)} km`;

        const isDone = (mode === 'daily' && promptIdx + 1 >= DAILY_COUNT) || (mode === 'endless' && hearts <= 0);
        btnNextPrompt.disabled = false;
        btnNextPrompt.innerHTML = isDone
            ? (mpState.active ? 'FINISH MISSION <i class="fa-solid fa-flag-checkered"></i>' : 'VIEW FLIGHT LOG <i class="fa-solid fa-flag-checkered"></i>')
            : 'NEXT STAGE BURN <i class="fa-solid fa-arrow-right"></i>';

        if (mode === 'daily') renderBurnDots();
        renderHistoryList();
        if (missionDeck && window.innerWidth <= 780) {
            window.requestAnimationFrame(() => {
                if (revealCard.classList.contains('visible')) {
                    revealCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
            });
        }
    }

    btnToggleAnswers.addEventListener('click', () => {
        const open = allAnswersEl.hidden;
        allAnswersEl.hidden = !open;
        btnToggleAnswers.setAttribute('aria-expanded', String(open));
        btnToggleAnswers.querySelector('span').textContent = open ? 'HIDE ALL ANSWERS' : 'VIEW ALL ANSWERS';
    });

    function persistProgress() {
        if (isMpActive()) return;
        if (mode === 'daily') {
            const today = getTodayKey();
            const isComplete = runLogs.length >= DAILY_COUNT;
            if (isComplete && (!stats.dailyState || !stats.dailyState.completed)) {
                stats.dailyRuns += 1;
                stats.streak = stats.lastDailyDate === getYesterdayKey() ? stats.streak + 1 : 1;
                stats.lastDailyDate = today;
                if (totalAlt > stats.bestDailyAlt) stats.bestDailyAlt = totalAlt;
            }
            stats.dailyState = {
                date: today,
                completed: isComplete,
                totalAlt,
                logs: runLogs
            };
        } else if (hearts <= 0 && totalAlt > stats.bestEndlessAlt) {
            stats.bestEndlessAlt = totalAlt;
        }
        saveStats();
    }

    function advancePrompt() {
        if (mpState.active) {
            if (promptIdx + 1 >= DAILY_COUNT) {
                runFinished = true;
                btnNextPrompt.disabled = true;
                btnNextPrompt.innerHTML = '<i class="fa-solid fa-hourglass-half"></i> WAITING FOR CREW…';
                feedbackToast.className = 'feedback-toast ok';
                feedbackToast.textContent = 'All 7 burns complete! Waiting for other players to finish…';
                mpCheckFinish();
                return;
            }
            promptIdx += 1;
            loadCurrentPrompt();
            return;
        }
        const dailyDone = mode === 'daily' && promptIdx + 1 >= DAILY_COUNT;
        const endlessDone = mode === 'endless' && hearts <= 0;
        if (dailyDone || endlessDone) {
            runFinished = true;
            openSummaryModal();
            return;
        }
        promptIdx += 1;
        loadCurrentPrompt();
    }

    function openSummaryModal() {
        const m = getMilestone(totalAlt);
        summaryTitle.innerHTML = mode === 'daily'
            ? '<i class="fa-solid fa-rocket"></i> Daily Launch Complete'
            : '<i class="fa-solid fa-meteor"></i> Endless Flight Complete';

        summaryAlt.textContent = `${totalAlt.toLocaleString()} km`;
        summaryZone.textContent = m.label;
        summaryNewbest.classList.toggle('visible', isNewRecordThisRun);

        sumMode.textContent = mode === 'daily' ? `Daily (${getTodayKey()})` : `Endless (${runLogs.length})`;
        sumBest.textContent = `${stats.bestAlt.toLocaleString()} km`;

        const validLogs = runLogs.filter(l => !l.missed);
        const topBurn = validLogs.length ? [...validLogs].sort((a, b) => b.km - a.km)[0] : null;
        sumDeepest.textContent = topBurn ? `${topBurn.answer} (+${topBurn.km} km)` : '—';

        const avgRar = validLogs.length
            ? Math.round(validLogs.reduce((acc, l) => acc + l.rarity, 0) / validLogs.length)
            : 0;
        sumAvgRarity.textContent = `${avgRar}/100`;

        summaryLog.innerHTML = '';
        for (const l of runLogs) {
            const row = document.createElement('div');
            row.className = 'history-row';
            const cls = l.missed ? 'tier-missed' : `tier-${l.tierKey}`;
            row.innerHTML = `
                <div class="history-left">
                    <span class="tier-badge ${cls}">${l.emoji} ${l.missed ? 'Stall' : l.tierLabel}</span>
                    <span class="history-ans">${escapeHtml(l.missed ? l.prompt : l.answer)}</span>
                </div>
                <span class="history-alt${l.missed ? ' missed' : ''}">${l.missed ? '+0 km' : `+${l.km} km`}</span>
            `;
            summaryLog.appendChild(row);
        }

        btnPlayAgain.textContent = mode === 'daily' ? 'TRY ENDLESS LAUNCH' : 'LAUNCH AGAIN';
        btnShareLog.classList.remove('copied');
        btnShareLog.innerHTML = '<i class="fa-solid fa-share-nodes"></i> Share Flight Log';

        summaryModal.classList.add('active');
        if (totalAlt >= 400) runConfetti();
    }

    function buildShareText() {
        const m = getMilestone(totalAlt);
        const header = mode === 'daily'
            ? `🚀 Orbital Launch — ${getTodayKey()}`
            : `🚀 Orbital Launch (Endless)`;
        const lines = runLogs.map((l, idx) =>
            `${idx + 1}. ${l.emoji} ${l.missed ? '0 km (Stalled)' : `${l.km} km · ${l.tierLabel}`}`
        );
        return `${header}\nAltitude: ${totalAlt.toLocaleString()} km (${m.label})\n\n${lines.join('\n')}`;
    }

    function openStatsModal() {
        document.getElementById('stats-best-alt').textContent = `${stats.bestAlt.toLocaleString()} km`;
        document.getElementById('stats-daily-runs').textContent = String(stats.dailyRuns);
        document.getElementById('stats-streak').textContent = String(stats.streak);
        document.getElementById('stats-best-pick').textContent = `${stats.bestBurnKm.toLocaleString()} km`;

        document.getElementById('tier-count-shallow').textContent = String(stats.tiers.shallow || 0);
        document.getElementById('tier-count-deep').textContent = String(stats.tiers.deep || 0);
        document.getElementById('tier-count-abyssal').textContent = String(stats.tiers.abyssal || 0);
        document.getElementById('tier-count-legendary').textContent = String(stats.tiers.legendary || 0);

        statsModal.classList.add('active');
    }

    // ---------------- Confetti ----------------
    function runConfetti() {
        const canvas = document.getElementById('confetti-canvas');
        if (!canvas || !summaryModal) return;
        const container = canvas.parentElement || summaryModal;
        const rect = container.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.max(1, Math.floor(rect.width * dpr));
        canvas.height = Math.max(1, Math.floor(rect.height * dpr));
        const cctx = canvas.getContext('2d');
        cctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const pieces = Array.from({ length: 80 }, () => ({
            x: Math.random() * rect.width,
            y: Math.random() * -rect.height,
            size: 5 + Math.random() * 7,
            color: ['#f97316', '#38bdf8', '#facc15', '#a855f7', '#f8fafc'][Math.floor(Math.random() * 5)],
            vy: 90 + Math.random() * 110,
            vx: (Math.random() - 0.5) * 80,
            rot: Math.random() * Math.PI * 2
        }));

        let prev = performance.now();
        function step(t) {
            if (!summaryModal.classList.contains('active')) {
                cctx.clearRect(0, 0, rect.width, rect.height);
                return;
            }
            const dt = Math.min(0.05, (t - prev) / 1000);
            prev = t;
            cctx.clearRect(0, 0, rect.width, rect.height);
            let alive = false;
            for (const p of pieces) {
                p.y += p.vy * dt;
                p.x += p.vx * dt;
                p.rot += 3 * dt;
                if (p.y < rect.height + 20) alive = true;
                cctx.save();
                cctx.translate(p.x, p.y);
                cctx.rotate(p.rot);
                cctx.fillStyle = p.color;
                cctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
                cctx.restore();
            }
            if (alive) requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
    }

    // ---------------- Event Listeners ----------------
    btnModeDaily.addEventListener('click', () => switchMode('daily'));
    btnModeEndless.addEventListener('click', () => switchMode('endless'));
    btnStartLaunch.addEventListener('click', startLaunch);
    answerForm.addEventListener('submit', handleGuessSubmit);
    btnNextPrompt.addEventListener('click', advancePrompt);
    if (btnSkipBurn) {
        btnSkipBurn.addEventListener('click', () => {
            if (window.OrbitalVisuals && window.OrbitalVisuals.isBurning()) {
                window.OrbitalVisuals.finishBurnNow();
            }
        });
    }

    answerInput.addEventListener('input', updatePredictionUI);
    answerInput.addEventListener('scroll', () => {
        if (answerGhost) answerGhost.scrollLeft = answerInput.scrollLeft;
    });
    answerInput.addEventListener('keydown', (e) => {
        if (!currentPrediction) return;

        if (e.key === 'Tab') {
            e.preventDefault();
            acceptPrediction();
            return;
        }
        // Right Arrow at end of input also snaps in inline completion (IDE/shell feel)
        if (e.key === 'ArrowRight' &&
            answerInput.selectionStart === answerInput.value.length &&
            answerInput.selectionEnd === answerInput.value.length) {
            e.preventDefault();
            acceptPrediction();
            return;
        }
        // Up/Down arrows cycle through multiple matches smoothly
        if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && currentPredictions.length > 1) {
            e.preventDefault();
            const step = e.key === 'ArrowDown' ? 1 : -1;
            currentPredIndex = (currentPredIndex + step + currentPredictions.length) % currentPredictions.length;
            renderActivePrediction();
            scheduleTone('sine', 520, 600, 0.03, 0.02, 0);
            return;
        }
        if (e.key === 'Escape') {
            e.preventDefault();
            clearPrediction();
        }
    });
    let lastChipPointerMs = 0;
    if (autocompleteChip) {
        autocompleteChip.addEventListener('pointerdown', (e) => {
            if (!currentPrediction) return;
            e.preventDefault();
            lastChipPointerMs = performance.now();
            acceptPrediction();
        });
        autocompleteChip.addEventListener('click', (e) => {
            if (performance.now() - lastChipPointerMs < 350) return;
            e.preventDefault();
            acceptPrediction();
        });
    }

    answerInput.addEventListener('focus', () => {
        syncViewportHeight();
        window.setTimeout(syncViewportHeight, 220);
    });
    answerInput.addEventListener('blur', () => {
        window.setTimeout(syncViewportHeight, 120);
    });

    if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', syncViewportHeight);
        window.visualViewport.addEventListener('scroll', syncViewportHeight);
    }
    window.addEventListener('resize', () => {
        syncViewportHeight();
        if (window.innerWidth > 780 && window.innerHeight > 520 && isMobileMenuOpen()) {
            setMobileMenuOpen(false);
        }
    });
    window.addEventListener('orientationchange', () => {
        window.setTimeout(syncViewportHeight, 180);
    });

    if (btnMobileMenu) {
        btnMobileMenu.addEventListener('click', () => {
            setMobileMenuOpen(!isMobileMenuOpen());
        });
    }
    if (mobileMenuBackdrop) {
        mobileMenuBackdrop.addEventListener('click', () => setMobileMenuOpen(false));
    }
    if (drawerModeDaily) {
        drawerModeDaily.addEventListener('click', () => {
            switchMode('daily');
            setMobileMenuOpen(false);
        });
    }
    if (drawerModeEndless) {
        drawerModeEndless.addEventListener('click', () => {
            switchMode('endless');
            setMobileMenuOpen(false);
        });
    }
    if (drawerBtnMp) {
        drawerBtnMp.addEventListener('click', () => {
            setMobileMenuOpen(false);
            if (window.CGMP && typeof window.CGMP.openModal === 'function') {
                window.CGMP.openModal();
            }
        });
    }
    if (drawerBtnSfx) {
        drawerBtnSfx.addEventListener('click', () => {
            sfxEnabled = !sfxEnabled;
            try { localStorage.setItem(STORAGE_SFX, sfxEnabled ? 'on' : 'off'); } catch (e) { /* ignore */ }
            updateSfxBtn();
            syncMasterGain();
        });
    }
    if (drawerBtnAchievements) {
        drawerBtnAchievements.addEventListener('click', () => {
            setMobileMenuOpen(false);
            openAchievementsModal();
        });
    }
    if (drawerBtnStats) {
        drawerBtnStats.addEventListener('click', () => {
            setMobileMenuOpen(false);
            openStatsModal();
        });
    }
    if (drawerBtnHelp) {
        drawerBtnHelp.addEventListener('click', () => {
            setMobileMenuOpen(false);
            helpModal.classList.add('active');
        });
    }

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (isMobileMenuOpen()) {
                setMobileMenuOpen(false);
                return;
            }
            if (isAnyModalOpen()) {
                document.querySelectorAll('.modal-overlay.active').forEach(m => m.classList.remove('active'));
                return;
            }
        }
        if (e.key !== 'Enter' || e.repeat) return;
        if (!runActive || runFinished || isAnyModalOpen() || isMobileMenuOpen()) return;
        if (e.target === answerInput) return;
        if (performance.now() - justSubmittedAt < 120) return;

        const burning = Boolean(window.OrbitalVisuals && window.OrbitalVisuals.isBurning());
        if (burning) {
            e.preventDefault();
            window.OrbitalVisuals.finishBurnNow();
            return;
        }

        if (promptResolved) {
            const target = e.target;
            if (target instanceof HTMLElement) {
                const interactive = target.closest('button, a, input, textarea, select');
                if (interactive && interactive !== btnNextPrompt) return;
            }
            e.preventDefault();
            advancePrompt();
        }
    });

    btnHint.addEventListener('click', () => {
        hintBox.classList.toggle('visible');
        btnHint.classList.add('used');
    });

    btnSfx.addEventListener('click', () => {
        sfxEnabled = !sfxEnabled;
        try { localStorage.setItem(STORAGE_SFX, sfxEnabled ? 'on' : 'off'); } catch (e) { /* ignore */ }
        updateSfxBtn();
        syncMasterGain();
    });

    btnAchievements.addEventListener('click', openAchievementsModal);
    btnCloseAch.addEventListener('click', () => achModal.classList.remove('active'));
    btnStats.addEventListener('click', openStatsModal);
    btnCloseStats.addEventListener('click', () => statsModal.classList.remove('active'));
    btnHelp.addEventListener('click', () => helpModal.classList.add('active'));
    btnCloseHelp.addEventListener('click', () => helpModal.classList.remove('active'));
    btnCloseSummary.addEventListener('click', () => summaryModal.classList.remove('active'));

    btnShareLog.addEventListener('click', async () => {
        const text = window.location.href.split(/[?#]/)[0];
        try {
            await navigator.clipboard.writeText(text);
            btnShareLog.classList.add('copied');
            btnShareLog.innerHTML = '<i class="fa-solid fa-check"></i> Copied Link!';
        } catch (e) {
            btnShareLog.textContent = 'Copy failed — select from summary';
        }
    });

    btnPlayAgain.addEventListener('click', () => {
        summaryModal.classList.remove('active');
        if (mode === 'daily') switchMode('endless');
        startLaunch();
    });

    [summaryModal, achModal, statsModal, helpModal].forEach(modal => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.classList.remove('active');
        });
    });

    // ---------------- Multiplayer (2-4P Versus & Co-op via CGMP) ----------------
    function mpSend(type, payload) {
        if (!mpState.active) return false;
        if (mpState.ctx && typeof mpState.ctx.send === 'function') {
            return mpState.ctx.send(type, payload);
        }
        if (window.CGMP && typeof window.CGMP.send === 'function') {
            return window.CGMP.send(type, payload);
        }
        return false;
    }

    function mpGetNormalizedPlayers(ctx) {
        if (ctx && Array.isArray(ctx.players) && ctx.players.length) {
            return ctx.players.map((p, idx) => ({
                id: p.id || (p.isLocal ? (ctx.localId || 'local') : `peer-${idx}`),
                name: p.name || `Player ${idx + 1}`,
                isLocal: Boolean(p.isLocal || p.id === ctx.localId)
            }));
        }
        const localId = (ctx && ctx.localId) || (ctx && ctx.isHost ? 'host' : 'guest');
        const peerId = ctx && ctx.isHost ? 'guest' : 'host';
        const out = [{ id: localId, name: (ctx && ctx.localPlayer && ctx.localPlayer.name) || 'You', isLocal: true }];
        if (ctx && ctx.peerPlayer) {
            out.push({ id: peerId, name: ctx.peerPlayer.name || 'Friend', isLocal: false });
        }
        return out;
    }

    function mpResolveLocalId(ctx) {
        if (ctx && ctx.localId) return ctx.localId;
        if (ctx && Array.isArray(ctx.players)) {
            const me = ctx.players.find(p => p.isLocal);
            if (me && me.id) return me.id;
        }
        return ctx && ctx.isHost ? 'host' : 'guest';
    }

    function mpResolveSenderId(fromPeerId, ctx) {
        if (fromPeerId) return fromPeerId;
        return ctx && ctx.isHost ? 'guest' : 'host';
    }

    function pickSeededPrompts(rng) {
        const order = shuffleSeeded(promptsData, rng);
        const picks = order.slice(0, Math.min(DAILY_COUNT, order.length));
        for (let i = 1; i < picks.length; i++) {
            if (picks[i].category === picks[i - 1].category) {
                const j = picks.findIndex((p, k) => k > i && p.category !== picks[i - 1].category);
                if (j > -1) {
                    const t = picks[i];
                    picks[i] = picks[j];
                    picks[j] = t;
                }
            }
        }
        return picks;
    }

    function mpGetTeamAlt() {
        return mpState.playerOrder.reduce((sum, id) => {
            const p = mpState.players[id];
            return sum + (p ? p.altitude : 0);
        }, 0);
    }

    function mpRefreshStandings() {
        if (!mpState.active || !window.CGMP || !window.CGMP.isActive()) return;
        const list = mpState.playerOrder.map(id => mpState.players[id]).filter(Boolean);
        list.sort((a, b) => b.altitude - a.altitude);

        const rows = list.map(p => ({
            id: p.id,
            name: p.name,
            value: `${p.altitude.toLocaleString()} km (${p.done ? 'Done' : `B${p.stage}/${DAILY_COUNT}`})`,
            active: p.id === mpState.localId && !p.done,
            dead: Boolean(p.left)
        }));

        let statusText = '';
        if (mpState.mode === 'coop') {
            const teamAlt = mpGetTeamAlt();
            statusText = `Team: ${teamAlt.toLocaleString()} / ${mpState.coopTargetAlt.toLocaleString()} km`;
        } else {
            const me = mpState.players[mpState.localId];
            statusText = me && me.done ? 'Waiting for rivals…' : `Burn ${Math.min(runLogs.length + 1, DAILY_COUNT)}/${DAILY_COUNT}`;
        }

        if (typeof window.CGMP.setStandings === 'function') {
            window.CGMP.setStandings(rows, statusText);
        } else if (typeof window.CGMP.setHud === 'function') {
            const me = rows.find(r => r.id === mpState.localId) || rows[0];
            const opp = rows.find(r => r.id !== mpState.localId) || rows[1];
            window.CGMP.setHud({
                localLabel: me ? me.name : 'You',
                localValue: me ? me.value : '0 km',
                peerLabel: opp ? opp.name : 'Peer',
                peerValue: opp ? opp.value : '0 km',
                status: statusText
            });
        }
    }

    function mpReportLocalProgress() {
        if (!mpState.active) return;
        const me = mpState.players[mpState.localId];
        const done = runLogs.length >= DAILY_COUNT;
        if (me) {
            me.stage = runLogs.length;
            me.altitude = totalAlt;
            me.done = done;
        }
        mpSend('burn_update', { stage: runLogs.length, altitude: totalAlt, done });
        mpRefreshStandings();
        if (done) mpCheckFinish();
    }

    function mpCheckFinish() {
        if (!mpState.active || mpState.finished) return;
        const activePlayers = mpState.playerOrder
            .map(id => mpState.players[id])
            .filter(p => p && !p.left);

        if (!activePlayers.length || !activePlayers.every(p => p.done)) return;

        mpState.finished = true;
        runActive = false;
        runFinished = true;
        clearInterval(timerHandle);
        timerHandle = null;

        const ranked = mpState.playerOrder
            .map(id => mpState.players[id])
            .filter(Boolean)
            .sort((a, b) => b.altitude - a.altitude);

        if (mpState.mode === 'coop') {
            const teamAlt = mpGetTeamAlt();
            const won = teamAlt >= mpState.coopTargetAlt;
            const statsList = [
                { label: 'Team Altitude', value: `${teamAlt.toLocaleString()} km` },
                { label: 'Target', value: `${mpState.coopTargetAlt.toLocaleString()} km` }
            ].concat(ranked.map(p => ({ label: p.name, value: `${p.altitude.toLocaleString()} km` })));

            window.CGMP.showResult({
                outcome: won ? 'coop-win' : 'coop-loss',
                title: won ? 'Orbital Target Reached!' : 'Short of Mission Target',
                subtitle: won
                    ? `Crew combined for ${teamAlt.toLocaleString()} km (${getMilestone(teamAlt).label})!`
                    : `Crew reached ${teamAlt.toLocaleString()} km — needed ${mpState.coopTargetAlt.toLocaleString()} km.`,
                stats: statsList
            });
            return;
        }

        const me = mpState.players[mpState.localId] || { altitude: totalAlt, name: 'You' };
        const topAlt = ranked[0] ? ranked[0].altitude : 0;
        const topPlayers = ranked.filter(p => p.altitude === topAlt);
        let outcome = 'loss';
        let title = `${ranked[0] ? ranked[0].name : 'Rival'} Wins the Launch!`;
        if (me.altitude === topAlt && topPlayers.length === 1) {
            outcome = 'win';
            title = 'Highest Orbit Achieved!';
        } else if (me.altitude === topAlt && topPlayers.length > 1) {
            outcome = 'draw';
            title = 'Tied Altitude Finish!';
        }

        window.CGMP.showResult({
            outcome,
            title,
            subtitle: `Your altitude: ${me.altitude.toLocaleString()} km (${getMilestone(me.altitude).short})`,
            stats: ranked.map((p, idx) => ({
                label: `#${idx + 1} ${p.name}`,
                value: `${p.altitude.toLocaleString()} km`
            }))
        });
    }

    function mpStartMatch(ctx) {
        if (!promptsData.length) return;
        initAudio();
        resetTransientEffects();
        [summaryModal, achModal, statsModal, helpModal].forEach(m => m && m.classList.remove('active'));
        setMobileMenuOpen(false);

        const normPlayers = mpGetNormalizedPlayers(ctx);
        const localId = mpResolveLocalId(ctx);
        const playerCount = (ctx && ctx.playerCount) || normPlayers.length || 2;

        mpState.active = true;
        mpState.mode = (ctx && ctx.mode) || 'versus';
        mpState.ctx = ctx;
        mpState.localId = localId;
        mpState.players = {};
        mpState.playerOrder = [];
        mpState.coopTargetAlt = playerCount * MP_COOP_ALT_PER_PLAYER;
        mpState.coopUsedByPrompt = Array.from({ length: DAILY_COUNT }, () => new Set());
        mpState.finished = false;

        normPlayers.forEach(p => {
            mpState.players[p.id] = {
                id: p.id,
                name: p.name,
                stage: 0,
                altitude: 0,
                done: false,
                left: false
            };
            mpState.playerOrder.push(p.id);
        });

        mode = 'daily';
        runActive = true;
        runFinished = false;
        isNewRecordThisRun = false;
        hearts = MAX_HEARTS;
        runLogs = [];
        promptIdx = 0;
        totalAlt = 0;
        currentStageNum = 1;

        const rng = (ctx && typeof ctx.rng === 'function')
            ? ctx.rng
            : (window.CGMP && typeof window.CGMP.createRng === 'function' ? window.CGMP.createRng((ctx && ctx.seed) || 'mp') : Math.random);
        runQueue = pickSeededPrompts(rng);

        burnDots.style.display = 'flex';
        fuelHearts.classList.remove('visible');
        if (window.OrbitalVisuals) window.OrbitalVisuals.reset();
        updateTelemetryHud(0);

        startCard.style.display = 'none';
        runUI.classList.add('active');
        renderHistoryList();
        mpRefreshStandings();
        loadCurrentPrompt();

        if (mpState.mode === 'coop') {
            feedbackToast.className = 'feedback-toast ok';
            feedbackToast.textContent = `Co-op target: ${mpState.coopTargetAlt.toLocaleString()} km combined — give distinct answers from teammates!`;
        }
    }

    function mpHandleMessage(type, payload, ctx, fromPeerId) {
        if (!mpState.active || !payload) return;
        const senderId = mpResolveSenderId(fromPeerId, ctx);
        const sender = mpState.players[senderId];

        if (type === 'burn_update') {
            if (!mpState.players[senderId]) {
                mpState.players[senderId] = {
                    id: senderId,
                    name: (ctx && ctx.peerPlayer && ctx.peerPlayer.name) || 'Player',
                    stage: 0,
                    altitude: 0,
                    done: false,
                    left: false
                };
                mpState.playerOrder.push(senderId);
            }
            const p = mpState.players[senderId];
            p.stage = Number(payload.stage) || 0;
            p.altitude = Number(payload.altitude) || 0;
            p.done = Boolean(payload.done);
            mpRefreshStandings();
            mpCheckFinish();
            return;
        }

        if (type === 'used_answer' && mpState.mode === 'coop') {
            const pIdx = Number(payload.promptIdx);
            if (!Number.isInteger(pIdx) || pIdx < 0 || pIdx >= DAILY_COUNT) return;
            if (!mpState.coopUsedByPrompt[pIdx]) mpState.coopUsedByPrompt[pIdx] = new Set();
            if (payload.key) mpState.coopUsedByPrompt[pIdx].add(payload.key);
            if (pIdx === promptIdx && !promptResolved) {
                updatePredictionUI();
                const who = sender ? sender.name : 'Teammate';
                feedbackToast.className = 'feedback-toast';
                feedbackToast.textContent = `${who} claimed "${payload.text || 'an answer'}" on Burn ${pIdx + 1}!`;
            }
        }
    }

    function mpHandlePeerLeave(ctx) {
        if (!mpState.active) return;
        const remainingIds = new Set(mpGetNormalizedPlayers(ctx).map(p => p.id));
        mpState.playerOrder.forEach(id => {
            if (id !== mpState.localId && !remainingIds.has(id) && mpState.players[id]) {
                mpState.players[id].left = true;
                mpState.players[id].done = true;
            }
        });
        mpRefreshStandings();

        const aliveCount = mpState.playerOrder.filter(id => mpState.players[id] && !mpState.players[id].left).length;
        if (aliveCount < 2 && !mpState.finished) {
            mpState.finished = true;
            runActive = false;
            clearInterval(timerHandle);
            timerHandle = null;
            if (mpState.mode === 'versus') {
                window.CGMP.showResult({
                    outcome: 'win',
                    title: 'Victory by Disconnect',
                    subtitle: `All other astronauts left. Final altitude: ${totalAlt.toLocaleString()} km.`,
                    stats: [{ label: 'Your Altitude', value: `${totalAlt.toLocaleString()} km` }]
                });
            } else {
                const teamAlt = mpGetTeamAlt();
                const won = teamAlt >= mpState.coopTargetAlt;
                window.CGMP.showResult({
                    outcome: won ? 'coop-win' : 'coop-loss',
                    title: won ? 'Orbital Target Reached!' : 'Teammate Disconnected',
                    subtitle: `Crew combined for ${teamAlt.toLocaleString()} / ${mpState.coopTargetAlt.toLocaleString()} km before disconnecting.`,
                    stats: [
                        { label: 'Team Altitude', value: `${teamAlt.toLocaleString()} km` },
                        { label: 'Target', value: `${mpState.coopTargetAlt.toLocaleString()} km` }
                    ]
                });
            }
            return;
        }
        mpCheckFinish();
    }

    function mpExitMatch() {
        mpState.active = false;
        mpState.ctx = null;
        mpState.players = {};
        mpState.playerOrder = [];
        mpState.coopUsedByPrompt = [];
        mpState.finished = false;
        btnNextPrompt.disabled = false;
        resetTransientEffects();
        showStartScreen();
    }

    if (window.CGMP && typeof window.CGMP.register === 'function') {
        window.CGMP.register({
            id: 'orbitallaunch',
            name: 'Orbital Launch',
            href: 'wordGames/orbitallaunch.html',
            mountTarget: '#launch-topbar .header-controls',
            maxPlayers: 4,
            modes: [
                {
                    id: 'versus',
                    label: '2-4P Altitude Duel',
                    desc: '7 identical seeded burns. Highest final altitude wins!'
                },
                {
                    id: 'coop',
                    label: '2-4P Co-op Rocket',
                    desc: 'Combine team altitude across 7 burns — distinct answers per prompt!'
                }
            ],
            isAssetsReady: () => promptsData.length > 0,
            onStart: mpStartMatch,
            onMessage: mpHandleMessage,
            onPeerLeave: mpHandlePeerLeave,
            onExit: mpExitMatch
        });
    }

    // ---------------- Bootstrap ----------------
    async function init() {
        syncViewportHeight();
        initMilestoneList();
        updateSfxBtn();
        renderHeaderStats();

        if (window.OrbitalVisuals) {
            window.OrbitalVisuals.init({
                canvas: spaceCanvas,
                milestones: MILESTONES,
                stages: STAGES,
                onAltitudeStep,
                onBurnComplete,
                onPadReady() {
                    updateTelemetryHud(0);
                }
            });
        } else {
            updateTelemetryHud(0);
        }

        try {
            const res = await fetch('../data/orbitallaunch_prompts.json');
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            promptsData = await res.json();
            showStartScreen();
        } catch (err) {
            startDesc.textContent = 'Unable to load launch prompts dataset. Please refresh or check local server.';
            btnStartLaunch.disabled = true;
        }
    }

    init();
})();
