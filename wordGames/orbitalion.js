// ============================================================
//  Orbitalion — Fullscreen Multi-Stage Rocket Rarity Trivia
//  Daily Launch (7 prompts, 25s each) + Endless Launch (3 fuel cells)
// ============================================================

(function () {
    'use strict';

    const PROMPT_SECONDS = 25;
    const DAILY_COUNT = 7;
    const MAX_HEARTS = 3;
    const STORAGE_BEST_ALT = 'orbitalion_best_alt';
    const STORAGE_STATS = 'orbitalion_stats';
    const STORAGE_SFX = 'orbitalion_sfx';
    const STORAGE_RECENT_PROMPTS = 'orbitalion_recent_prompts';
    const RECENT_PROMPT_LIMIT = 45;

    function migrateLegacyStorage() {
        const pairs = [
            ['orbitallion_best_alt', STORAGE_BEST_ALT],
            ['orbitallion_stats', STORAGE_STATS],
            ['orbitallion_sfx', STORAGE_SFX],
            ['orbitallion_recent_prompts', STORAGE_RECENT_PROMPTS]
        ];
        try {
            for (const [oldKey, newKey] of pairs) {
                if (localStorage.getItem(newKey) === null) {
                    const legacyVal = localStorage.getItem(oldKey);
                    if (legacyVal !== null) {
                        localStorage.setItem(newKey, legacyVal);
                    }
                }
            }
        } catch (e) { /* ignore */ }
    }
    migrateLegacyStorage();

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

    function prefersReducedMotion() {
        return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    function triggerAnimClass(el, cls, clearMs = 0) {
        if (!el || !cls) return;
        el.classList.remove(cls);
        void el.offsetWidth;
        el.classList.add(cls);
        if (clearMs > 0) {
            const timerKey = `_animTimer_${cls}`;
            window.clearTimeout(el[timerKey]);
            el[timerKey] = window.setTimeout(() => {
                el.classList.remove(cls);
            }, clearMs);
        }
    }

    function getAnswerRowEl() {
        return (inputBox && inputBox.closest('.answer-row')) || inputBox;
    }

    function pulseInputState(kind) {
        const target = getAnswerRowEl();
        if (!target) return;
        target.classList.remove('is-ignition', 'is-near-miss', 'is-miss');
        if (!kind) return;
        void target.offsetWidth;
        target.classList.add(`is-${kind}`);
        const dur = kind === 'ignition' ? 680 : 480;
        window.clearTimeout(target._fxTimer);
        target._fxTimer = window.setTimeout(() => {
            target.classList.remove(`is-${kind}`);
        }, dur);
    }

    function animateCountUp(el, fromVal, toVal, formatFn, durationMs = 540) {
        if (!el) return;
        if (el._countRaf) {
            cancelAnimationFrame(el._countRaf);
            el._countRaf = 0;
        }
        if (prefersReducedMotion() || fromVal === toVal || durationMs <= 0) {
            el.textContent = formatFn(toVal);
            return;
        }
        const start = performance.now();
        function tick(now) {
            const t = Math.min(1, (now - start) / durationMs);
            const eased = 1 - Math.pow(1 - t, 3);
            el.textContent = formatFn(fromVal + (toVal - fromVal) * eased);
            if (t < 1) {
                el._countRaf = requestAnimationFrame(tick);
            } else {
                el._countRaf = 0;
                el.textContent = formatFn(toVal);
            }
        }
        el._countRaf = requestAnimationFrame(tick);
    }

    function calcSpeedBonus(secondsLeft) {
        if (secondsLeft <= 0) return 0;
        return Math.round((Math.max(0, Math.min(PROMPT_SECONDS, secondsLeft)) / PROMPT_SECONDS) * 50);
    }

    function calcStreakBonus(streak) {
        if (streak <= 1) return 0;
        return Math.min(40, (streak - 1) * 10);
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

    const mpWheelCard = document.getElementById('mp-wheel-card');
    const mpWheelTitle = document.getElementById('mp-wheel-title');
    const mpWheelOdds = document.getElementById('mp-wheel-odds');
    const mpWheelCanvas = document.getElementById('mp-wheel-canvas');
    const mpWheelLegend = document.getElementById('mp-wheel-legend');
    const mpWheelResult = document.getElementById('mp-wheel-result');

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

    let burnRumble = null;

    const Sound = {
        startBurnRumble(altKm) {
            this.stopBurnRumble();
            if (!sfxEnabled || isGlobalSfxMuted() || altKm >= 100) return;
            initAudio();
            const bus = ensureAudioBus();
            if (!audioCtx || !bus) return;
            const now = audioCtx.currentTime;

            // Cozy looping warm rumble (low-passed noise + subtle sub triangle)
            const len = Math.floor(audioCtx.sampleRate * 1.5);
            const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
            const ch = buf.getChannelData(0);
            let lastOut = 0;
            for (let i = 0; i < len; i++) {
                const white = Math.random() * 2 - 1;
                ch[i] = (lastOut + 0.04 * white) / 1.04;
                lastOut = ch[i];
                ch[i] *= 2.8;
            }
            const noise = audioCtx.createBufferSource();
            noise.buffer = buf;
            noise.loop = true;

            const filter = audioCtx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(210, now);

            const sub = audioCtx.createOscillator();
            sub.type = 'triangle';
            sub.frequency.setValueAtTime(52, now);

            const subGain = audioCtx.createGain();
            subGain.gain.setValueAtTime(0.08, now);

            const master = audioCtx.createGain();
            const density = Math.max(0, 1 - altKm / 100);
            master.gain.setValueAtTime(0.0001, now);
            master.gain.linearRampToValueAtTime(0.11 * density, now + 0.14);

            noise.connect(filter);
            filter.connect(master);
            sub.connect(subGain);
            subGain.connect(master);
            master.connect(bus);

            noise.start(now);
            sub.start(now);
            burnRumble = { noise, sub, filter, master };
        },
        updateBurnRumble(altKm) {
            if (!burnRumble || !audioCtx) return;
            const now = audioCtx.currentTime;
            if (!sfxEnabled || isGlobalSfxMuted() || altKm >= 100) {
                this.stopBurnRumble();
                return;
            }
            // Atmosphere thins cleanly approaching the 100 km Kármán line
            const density = Math.max(0, 1 - altKm / 100);
            const smooth = density * density;
            try {
                burnRumble.master.gain.setTargetAtTime(0.11 * smooth, now, 0.08);
                burnRumble.filter.frequency.setTargetAtTime(140 + 180 * density, now, 0.08);
            } catch (_) { /* ignore */ }
        },
        stopBurnRumble() {
            if (!burnRumble) return;
            const r = burnRumble;
            burnRumble = null;
            if (audioCtx) {
                const now = audioCtx.currentTime;
                try {
                    r.master.gain.cancelScheduledValues(now);
                    r.master.gain.setTargetAtTime(0.0001, now, 0.06);
                    r.noise.stop(now + 0.25);
                    r.sub.stop(now + 0.25);
                } catch (_) { /* ignore */ }
            }
        },
        ignition(isGem, streak = 1) {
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
            } else if (streak >= 2) {
                const pitchBoost = Math.pow(1.06, Math.min(streak - 1, 6));
                scheduleTone('triangle', 440 * pitchBoost, 554.37 * pitchBoost, 0.16, 0.05, 0.06);
                scheduleTone('sine', 659.25 * pitchBoost, 659.25 * pitchBoost, 0.2, 0.045, 0.12);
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
        nearMiss() {
            scheduleTone('triangle', 290, 250, 0.09, 0.05, 0);
            scheduleTone('triangle', 240, 210, 0.11, 0.045, 0.08);
        },
        hint() {
            scheduleTone('sine', 523.25, 659.25, 0.11, 0.04, 0);
        },
        error() {
            scheduleTone('sawtooth', 170, 105, 0.16, 0.075, 0);
        },
        tickUrgent() {
            scheduleTone('sine', 860, 860, 0.07, 0.04, 0);
        },
        ufoContact() {
            // Cozy retro warbly sci-fi arpeggio for clicking the rare UFO
            [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, idx) => {
                scheduleTone(idx % 2 === 0 ? 'triangle' : 'sine', freq * 0.96, freq * 1.05, 0.16, 0.065, idx * 0.055);
            });
        },
        spaceEvent(kind) {
            if (kind === 'ufo') {
                this.ufoContact();
                return;
            }
            if (kind === 'comet') {
                [698.46, 987.77, 1396.91].forEach((f, idx) => {
                    scheduleTone('sine', f, f * 1.04, 0.22, 0.055, idx * 0.05);
                });
            } else if (kind === 'meteor') {
                scheduleTone('triangle', 980, 1480, 0.14, 0.055, 0);
                scheduleTone('sine', 1320, 1760, 0.16, 0.04, 0.05);
            } else if (kind === 'asteroid') {
                scheduleTone('square', 260, 140, 0.08, 0.045, 0);
                scheduleTone('triangle', 520, 680, 0.09, 0.04, 0.04);
            } else if (kind === 'satellite') {
                scheduleTone('sine', 880, 880, 0.08, 0.05, 0);
                scheduleTone('sine', 1174.66, 1174.66, 0.12, 0.045, 0.09);
            } else {
                // Weather balloon / cozy default blip
                scheduleTone('triangle', 587.33, 783.99, 0.11, 0.045, 0);
            }
        },
        wheelTick(progress = 0) {
            const slow = progress > 0.72;
            const base = slow ? 590 : 780;
            const end = slow ? 720 : 940;
            scheduleTone('triangle', base, end, slow ? 0.046 : 0.032, slow ? 0.045 : 0.035, 0);
        },
        wheelWin() {
            [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
                scheduleTone('triangle', f, f * 1.02, 0.24, 0.07, idx * 0.055);
            });
        },
        mishap(kind) {
            if (!sfxEnabled || isGlobalSfxMuted()) return;
            initAudio();
            const bus = ensureAudioBus();
            if (!audioCtx || !bus) return;
            const now = audioCtx.currentTime;
            if (kind === 'explode') {
                const dur = 0.7;
                const buf = audioCtx.createBuffer(1, Math.floor(audioCtx.sampleRate * dur), audioCtx.sampleRate);
                const ch = buf.getChannelData(0);
                for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1);
                const src = audioCtx.createBufferSource();
                src.buffer = buf;
                const flt = audioCtx.createBiquadFilter();
                flt.type = 'lowpass';
                flt.frequency.setValueAtTime(520, now);
                flt.frequency.exponentialRampToValueAtTime(90, now + dur);
                const g = audioCtx.createGain();
                g.gain.setValueAtTime(0.18, now);
                g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
                src.connect(flt);
                flt.connect(g);
                g.connect(bus);
                src.start(now);
                src.stop(now + dur + 0.02);
            } else if (kind === 'fall') {
                scheduleTone('sine', 640, 150, 0.72, 0.06, 0);
                scheduleTone('triangle', 420, 110, 0.78, 0.045, 0.05);
            } else if (kind === 'small-explode') {
                const dur = 0.32;
                const buf = audioCtx.createBuffer(1, Math.floor(audioCtx.sampleRate * dur), audioCtx.sampleRate);
                const ch = buf.getChannelData(0);
                for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1);
                const src = audioCtx.createBufferSource();
                src.buffer = buf;
                const flt = audioCtx.createBiquadFilter();
                flt.type = 'lowpass';
                flt.frequency.setValueAtTime(680, now);
                flt.frequency.exponentialRampToValueAtTime(140, now + dur);
                const g = audioCtx.createGain();
                g.gain.setValueAtTime(0.14, now);
                g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
                src.connect(flt);
                flt.connect(g);
                g.connect(bus);
                src.start(now);
                src.stop(now + dur + 0.02);
                scheduleTone('triangle', 220, 90, 0.22, 0.07, 0);
            } else {
                // Engine misfire: staccato sputtering coughs + low thuds
                [0, 0.13, 0.26, 0.40].forEach((offset, idx) => {
                    const dur = 0.08;
                    const buf = audioCtx.createBuffer(1, Math.floor(audioCtx.sampleRate * dur), audioCtx.sampleRate);
                    const ch = buf.getChannelData(0);
                    for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1);
                    const src = audioCtx.createBufferSource();
                    src.buffer = buf;
                    const flt = audioCtx.createBiquadFilter();
                    flt.type = 'lowpass';
                    flt.frequency.setValueAtTime(340 - idx * 30, now + offset);
                    const g = audioCtx.createGain();
                    g.gain.setValueAtTime(0.09, now + offset);
                    g.gain.exponentialRampToValueAtTime(0.0001, now + offset + dur);
                    src.connect(flt);
                    flt.connect(g);
                    g.connect(bus);
                    src.start(now + offset);
                    src.stop(now + offset + dur + 0.01);
                    scheduleTone('square', 130 - idx * 8, 85 - idx * 5, 0.07, 0.04, offset);
                });
            }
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
            .replace(/\bc\s*\+\+/g, 'cpp')
            .replace(/\bc\s*#/g, 'csharp')
            .replace(/\bf\s*#/g, 'fsharp')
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

    // Detects close-but-not-yet-accepted guesses without spoiling the answer
    function checkNearMiss(promptObj, userRaw) {
        if (!promptObj || !userRaw) return null;
        const norm = normalizeText(userRaw);
        const normCompact = compactText(norm);
        if (normCompact.length < 3) return null;

        for (const ans of promptObj.answers) {
            const candidates = [ans.text].concat(ans.aliases || []);
            for (const c of candidates) {
                const cn = normalizeText(c);
                const cnCompact = compactText(cn);
                if (!cnCompact) continue;

                // Valid short prefix (e.g. "fra" for "France" or "jup" for "Jupiter")
                if (normCompact.length >= 3 && cnCompact.startsWith(normCompact) && cnCompact.length > normCompact.length) {
                    return 'prefix';
                }
                // Slightly out-of-range spelling miss
                if (normCompact.length >= 4 && cnCompact.length >= 4 && Math.abs(normCompact.length - cnCompact.length) <= 2) {
                    const dist = damerauLevenshtein(normCompact, cnCompact, 2);
                    if (dist <= 2) return 'spelling';
                }
            }
        }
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

        if (autocompleteChip && autocompleteChipText && answerInput) {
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

    function isValidPrompt(p) {
        return Boolean(p && p.id != null && typeof p.prompt === 'string' && Array.isArray(p.answers) && p.answers.length > 0);
    }

    // Parses ../data/orbitalion_daily_prompts.json into { schedule, pool }.
    // Supports:
    //  1) { schedule: { "YYYY-MM-DD": [prompts...] }, pool: [prompts...] }
    //  2) { weeks: [ { weekStart: "YYYY-MM-DD", days: { "YYYY-MM-DD": [...] }, prompts: [...] } ] }
    //  3) Top-level array: [prompts...]
    function parseDailyDataset(raw) {
        const schedule = {};
        const seenIds = new Set();
        const pool = [];

        function addToPool(p) {
            if (!isValidPrompt(p) || seenIds.has(p.id)) return;
            seenIds.add(p.id);
            pool.push(p);
        }

        function addDayList(dateKey, list) {
            if (typeof dateKey !== 'string' || !Array.isArray(list)) return;
            const valid = list.filter(isValidPrompt);
            if (!valid.length) return;
            schedule[dateKey] = valid;
            for (const p of valid) addToPool(p);
        }

        if (Array.isArray(raw)) {
            for (const p of raw) addToPool(p);
            return { schedule, pool };
        }
        if (!raw || typeof raw !== 'object') return { schedule, pool };

        if (raw.schedule && typeof raw.schedule === 'object') {
            for (const [dateKey, list] of Object.entries(raw.schedule)) {
                addDayList(dateKey, list);
            }
        }
        if (raw.days && typeof raw.days === 'object') {
            for (const [dateKey, list] of Object.entries(raw.days)) {
                addDayList(dateKey, list);
            }
        }
        if (Array.isArray(raw.weeks)) {
            for (const wk of raw.weeks) {
                if (!wk || typeof wk !== 'object') continue;
                if (wk.days && typeof wk.days === 'object') {
                    for (const [dateKey, list] of Object.entries(wk.days)) {
                        addDayList(dateKey, list);
                    }
                }
                if (Array.isArray(wk.prompts)) {
                    for (const p of wk.prompts) addToPool(p);
                }
            }
        }
        if (Array.isArray(raw.pool)) {
            for (const p of raw.pool) addToPool(p);
        }
        if (Array.isArray(raw.prompts)) {
            for (const p of raw.prompts) addToPool(p);
        }
        return { schedule, pool };
    }

    // Daily selection:
    //  1) If orbitalion_daily_prompts.json has an explicit date entry in schedule[dateKey], use it.
    //  2) Otherwise cycle-shuffle through the dedicated weekly dailyPromptsData pool without repeats.
    //  3) Falls back to promptsData (existing dataset) only if the daily pool has fewer than DAILY_COUNT prompts.
    function pickDailyPrompts(dateKey) {
        const scheduled = Array.isArray(dailySchedule[dateKey]) ? dailySchedule[dateKey] : [];
        if (scheduled.length >= DAILY_COUNT) {
            return scheduled.slice(0, DAILY_COUNT);
        }

        const primaryPool = dailyPromptsData.length >= DAILY_COUNT
            ? dailyPromptsData
            : (dailyPromptsData.length > 0
                ? dailyPromptsData.concat(promptsData.filter(p => !dailyPromptsData.some(dp => dp.id === p.id)))
                : promptsData);

        if (scheduled.length > 0) {
            const pickedIds = new Set(scheduled.map(p => p.id));
            const remainder = primaryPool.filter(p => !pickedIds.has(p.id));
            const fill = shuffleSeeded(remainder, mulberry32(hashStr('orbitalion-daily-fill-' + dateKey)))
                .slice(0, DAILY_COUNT - scheduled.length);
            return scheduled.concat(fill);
        }

        const [y, m, d] = dateKey.split('-').map(Number);
        const dayNum = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
        const n = primaryPool.length;
        const perCycle = Math.max(1, Math.floor(n / DAILY_COUNT));
        const cycle = Math.floor(dayNum / perCycle);
        const slot = dayNum % perCycle;
        const order = shuffleSeeded(primaryPool, mulberry32(hashStr('orbitalion-daily-cycle-' + cycle)));
        let picks = order.slice(slot * DAILY_COUNT, slot * DAILY_COUNT + DAILY_COUNT);
        if (picks.length < DAILY_COUNT) {
            const extra = order.filter(p => !picks.includes(p));
            picks = picks.concat(shuffleSeeded(extra, mulberry32(hashStr('fill-' + dateKey))).slice(0, DAILY_COUNT - picks.length));
        }
        const rng = mulberry32(hashStr('orbitalion-' + dateKey));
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
        if (!allAnswersEl || !currentPrompt) return;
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
                .sort((a, b) => b.rarity - a.rarity);
            if (!items.length) return '';
            const chips = items.map(a => `<span class="aa-chip${a.text.toLowerCase() === picked ? ' picked' : ''}">${escapeHtml(a.text)}<small>${a.rarity}</small></span>`).join('');
            return `<div class="aa-group ${g.cls}"><h4>${g.label}</h4><div class="aa-chips">${chips}</div></div>`;
        }).join('');
    }

    function getPromptExtremes(promptObj) {
        const sorted = [...promptObj.answers].sort((a, b) => a.rarity - b.rarity);
        const obvious = sorted.find(a => a.rarity === 1) || sorted[0];
        const gem = sorted.find(a => a.rarity === 100) || sorted[sorted.length - 1];
        return { obvious, gem };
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

    function nonNegInt(val) {
        const n = Number(val);
        return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
    }

    function loadStats() {
        const out = structuredClone(DEFAULT_STATS);
        try {
            const raw = localStorage.getItem(STORAGE_STATS);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object') {
                    out.bestAlt = nonNegInt(parsed.bestAlt);
                    out.bestDailyAlt = nonNegInt(parsed.bestDailyAlt);
                    out.bestEndlessAlt = nonNegInt(parsed.bestEndlessAlt);
                    out.bestBurnKm = nonNegInt(parsed.bestBurnKm);
                    out.dailyRuns = nonNegInt(parsed.dailyRuns);
                    out.streak = nonNegInt(parsed.streak);
                    out.lastDailyDate = typeof parsed.lastDailyDate === 'string' ? parsed.lastDailyDate : '';
                    const pt = (parsed.tiers && typeof parsed.tiers === 'object') ? parsed.tiers : {};
                    out.tiers = {
                        shallow: nonNegInt(pt.shallow),
                        deep: nonNegInt(pt.deep),
                        abyssal: nonNegInt(pt.abyssal),
                        legendary: nonNegInt(pt.legendary)
                    };
                    out.unlockedAchievements = Array.isArray(parsed.unlockedAchievements)
                        ? parsed.unlockedAchievements.filter(x => typeof x === 'string')
                        : [];
                    if (parsed.dailyState && typeof parsed.dailyState === 'object' && Array.isArray(parsed.dailyState.logs)) {
                        out.dailyState = {
                            ...parsed.dailyState,
                            date: typeof parsed.dailyState.date === 'string' ? parsed.dailyState.date : '',
                            totalAlt: nonNegInt(parsed.dailyState.totalAlt),
                            completed: Boolean(parsed.dailyState.completed),
                            logs: parsed.dailyState.logs
                        };
                    }
                }
            }
        } catch (e) { /* corrupted stats JSON — keep defaults */ }
        try {
            const storedBest = parseInt(localStorage.getItem(STORAGE_BEST_ALT) || '0', 10);
            if (Number.isFinite(storedBest) && storedBest >= 0) {
                out.bestAlt = Math.max(out.bestAlt, storedBest);
            }
        } catch (e) { /* ignore */ }
        return out;
    }

    function saveStats() {
        if (isMpActive()) return;
        try {
            localStorage.setItem(STORAGE_STATS, JSON.stringify(stats));
            localStorage.setItem(STORAGE_BEST_ALT, String(stats.bestAlt));
        } catch (e) { /* ignore */ }
    }

    let stats = loadStats();

    function loadRecentPromptIds() {
        try {
            const raw = localStorage.getItem(STORAGE_RECENT_PROMPTS);
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch (e) {
            return [];
        }
    }

    function recordRecentPrompt(promptObj) {
        if (!promptObj || promptObj.id == null || isMpActive()) return;
        const recent = loadRecentPromptIds().filter(id => id !== promptObj.id);
        recent.push(promptObj.id);
        while (recent.length > RECENT_PROMPT_LIMIT) recent.shift();
        try { localStorage.setItem(STORAGE_RECENT_PROMPTS, JSON.stringify(recent)); } catch (e) { /* ignore */ }
    }

    function spreadCategories(list) {
        const out = list.slice();
        for (let i = 1; i < out.length; i++) {
            if (out[i].category === out[i - 1].category) {
                const j = out.findIndex((p, k) => k > i && p.category !== out[i - 1].category);
                if (j > -1) { const t = out[i]; out[i] = out[j]; out[j] = t; }
            }
        }
        return out;
    }

    function buildEndlessQueue() {
        const recentSet = new Set(loadRecentPromptIds());
        const fresh = shuffleSeeded(promptsData.filter(p => !recentSet.has(p.id)), Math.random);
        const seen = shuffleSeeded(promptsData.filter(p => recentSet.has(p.id)), Math.random);
        return spreadCategories(fresh.concat(seen));
    }

    // ---------------- Multiplayer State (declared before boot/init) ----------------
    const MP_COOP_ALT_PER_PLAYER = 2400; // Calibrated to Mars Flyby (~343 km/burn × 7 burns)
    // Rocket colors matching OrbitalVisuals.ROCKET_PALETTES (Slot 0 = Host Classic Orange)
    const MP_ROCKET_COLORS = ['#f97316', '#38bdf8', '#22c55e', '#c084fc'];
    const MP_WHEEL_COLORS = ['#ea580c', '#0284c7', '#16a34a', '#9333ea', '#ca8a04', '#e11d48'];

    const mpState = {
        active: false,
        mode: 'versus',
        isHost: false,
        ctx: null,
        localId: 'host',
        players: {},
        playerOrder: [],
        coopTargetAlt: 4800,
        coopUsedByPrompt: [],
        coopVotes: [],
        coopResolved: [],
        coopWheelTimer: 0,
        coopWheelRaf: 0,
        coopGraceTimer: 0,
        coopNextTimer: 0,
        versusLocks: {},
        versusAdvanced: {},
        versusNextTimer: 0,
        versusGraceTimer: 0,
        finished: false
    };

    function isMpActive() {
        return Boolean(mpState.active || (window.CGMP && typeof window.CGMP.isActive === 'function' && window.CGMP.isActive()));
    }

    // ---------------- Game State ----------------
    let promptsData = [];       // Existing dataset used for Endless & Multiplayer
    let dailyPromptsData = [];  // Dedicated weekly-updated dataset used for Daily Launch
    let dailySchedule = {};     // Optional YYYY-MM-DD -> [prompts...] exact daily overrides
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
    let burnStreak = 0;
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
            const prevHudAlt = lastHudAlt;
            lastHudAlt = rounded;
            altitudeReadout.textContent = `${rounded.toLocaleString()} km`;
            if (prevHudAlt >= 0 && rounded > prevHudAlt && !prefersReducedMotion()) {
                triggerAnimClass(altitudeReadout, 'is-pop', 420);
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
    const PAUSE_LIMIT_SEC = 180;
    let awaitingContinue = false;
    let pauseDeadlineMs = 0;
    let pauseIntervalHandle = null;

    function formatPauseCountdown(sec) {
        const clamped = Math.max(0, Math.ceil(sec));
        const m = Math.floor(clamped / 60);
        const s = clamped % 60;
        return `${m}:${String(s).padStart(2, '0')}`;
    }

    function clearPauseLimit() {
        if (pauseIntervalHandle) {
            window.clearInterval(pauseIntervalHandle);
            pauseIntervalHandle = null;
        }
        pauseDeadlineMs = 0;
    }

    function startPauseLimit() {
        clearPauseLimit();
        pauseDeadlineMs = Date.now() + PAUSE_LIMIT_SEC * 1000;
        setSkipBtnLabel('continue', PAUSE_LIMIT_SEC);
        pauseIntervalHandle = window.setInterval(() => {
            if (!awaitingContinue || !runActive || runFinished) {
                clearPauseLimit();
                return;
            }
            const remainingSec = (pauseDeadlineMs - Date.now()) / 1000;
            if (remainingSec <= 0) {
                clearPauseLimit();
                advancePrompt();
                return;
            }
            setSkipBtnLabel('continue', remainingSec);
        }, 1000);
    }

    function isFinalBurn() {
        if (mpState.active && mpState.mode === 'versus') return hearts <= 0;
        if ((mpState.active && mpState.mode === 'coop') || mode === 'daily') return promptIdx + 1 >= DAILY_COUNT;
        if (mode === 'endless') return hearts <= 0;
        return false;
    }

    function setSkipBtnLabel(modeStr, remainingSec) {
        if (!btnSkipBurn) return;
        if (modeStr === 'continue') {
            const base = isFinalBurn() ? 'View Results' : 'Continue';
            const timerSuffix = Number.isFinite(remainingSec)
                ? ` (${formatPauseCountdown(remainingSec)})`
                : '';
            btnSkipBurn.innerHTML = `${base}${timerSuffix} <kbd>Enter</kbd>`;
            btnSkipBurn.classList.add('ready');
        } else {
            btnSkipBurn.innerHTML = 'Skip Flight <kbd>Enter</kbd>';
            btnSkipBurn.classList.remove('ready');
        }
    }

    function setFlyingMode(flying) {
        const on = Boolean(flying);
        if (missionDeck) missionDeck.classList.toggle('is-flying', on);
        if (runUI) runUI.classList.toggle('is-flying', on);
    }

    function setBurnBannerVisible(visible) {
        if (!burnFlightBanner) return;
        burnFlightBanner.classList.toggle('visible', Boolean(visible));
        if (!visible) {
            burnFlightBanner.removeAttribute('data-tier');
            setSkipBtnLabel('skip');
        }
    }

    function mpClearWheelTimers() {
        if (mpState.coopWheelTimer) {
            window.clearTimeout(mpState.coopWheelTimer);
            mpState.coopWheelTimer = 0;
        }
        if (mpState.coopGraceTimer) {
            window.clearTimeout(mpState.coopGraceTimer);
            mpState.coopGraceTimer = 0;
        }
        if (mpState.coopNextTimer) {
            window.clearTimeout(mpState.coopNextTimer);
            mpState.coopNextTimer = 0;
        }
        if (mpState.versusNextTimer) {
            window.clearTimeout(mpState.versusNextTimer);
            mpState.versusNextTimer = 0;
        }
        if (mpState.versusGraceTimer) {
            window.clearTimeout(mpState.versusGraceTimer);
            mpState.versusGraceTimer = 0;
        }
        if (mpState.coopWheelRaf) {
            cancelAnimationFrame(mpState.coopWheelRaf);
            mpState.coopWheelRaf = 0;
        }
    }

    function mpHideWheel() {
        mpClearWheelTimers();
        if (mpWheelCard) mpWheelCard.hidden = true;
        if (missionDeck) missionDeck.classList.remove('is-wheel-open');
        if (runUI) runUI.classList.remove('is-wheel-open');
    }

    function resetTransientEffects() {
        clearInterval(timerHandle);
        timerHandle = null;
        clearPauseLimit();
        mpHideWheel();
        awaitingContinue = false;
        window.clearTimeout(achToastTimer);
        achToastTimer = 0;
        achQueue.length = 0;
        achToast.classList.remove('visible');
        window.clearTimeout(stageCalloutTimer);
        stageCalloutTimer = 0;
        stageCallout.classList.remove('visible');
        setBurnBannerVisible(false);
        setFlyingMode(false);
        Sound.stopBurnRumble();
    }

    function computeTrailingStreak(logs) {
        let count = 0;
        for (let i = logs.length - 1; i >= 0; i--) {
            if (logs[i] && !logs[i].missed) count += 1;
            else break;
        }
        return count;
    }

    function isAnyModalOpen() {
        return Boolean(document.querySelector('.modal-overlay.active, .cgmp-modal:not(.hidden), .cgmp-overlay.active'));
    }

    function restoreActiveFocus() {
        if (!runActive || runFinished || isAnyModalOpen() || isMobileMenuOpen()) return;
        window.setTimeout(() => {
            if (isAnyModalOpen() || isMobileMenuOpen()) return;
            if (promptResolved && revealCard.classList.contains('visible') && !btnNextPrompt.disabled) {
                try { btnNextPrompt.focus({ preventScroll: true }); } catch (_) { btnNextPrompt.focus(); }
            } else if (!promptResolved && answerInput && !answerInput.disabled) {
                const isCoarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
                if (!isCoarse) {
                    try { answerInput.focus({ preventScroll: true }); } catch (_) { answerInput.focus(); }
                }
            }
        }, 30);
    }

    function onAltitudeStep(curAlt, prevAlt) {
        updateTelemetryHud(curAlt);
        Sound.updateBurnRumble(curAlt);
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
        Sound.stopBurnRumble();
        if (!runActive || !log) return;

        if (!mpState.active) {
            stats.tiers[log.tierKey] = (stats.tiers[log.tierKey] || 0) + 1;
            if (log.km > stats.bestBurnKm) stats.bestBurnKm = log.km;
            if (totalAlt > stats.bestAlt) {
                stats.bestAlt = totalAlt;
                isNewRecordThisRun = true;
            }
        }

        const streakTag = log.streak >= 2 ? ` · ${log.streak}× streak` : '';
        feedbackToast.className = 'feedback-toast ok';
        feedbackToast.textContent = log.fuzzy
            ? `Typo forgiven → ${log.answer} (+${log.km} km${streakTag})`
            : `Locked: ${log.answer} (+${log.km} km${streakTag})`;

        runLogs.push(log);

        if (!mpState.active) {
            const flawlessDaily = mode === 'daily' && runLogs.length === DAILY_COUNT && runLogs.every(l => !l.missed);
            unlockAchievements({ totalAlt, rarity: log.rarity, flawlessDaily });
            persistProgress();
            renderHeaderStats();
        } else if (mpState.mode === 'versus') {
            if (!mpState.versusLocks[promptIdx]) mpState.versusLocks[promptIdx] = {};
            mpState.versusLocks[promptIdx][mpState.localId] = {
                altitude: totalAlt,
                hearts,
                stalled: false,
                done: hearts <= 0
            };
            mpReportLocalProgress({ burning: false });
            if (log.streak >= 2) triggerAnimClass(statStreak, 'is-pop', 420);
            triggerAnimClass(statBestAlt, 'is-pop', 420);
            renderHistoryList();
            if (btnSkipBurn) {
                btnSkipBurn.disabled = true;
                btnSkipBurn.classList.remove('ready');
                btnSkipBurn.textContent = 'Waiting for rivals…';
            }
            const { lockedCount, totalCount } = mpGetVersusLockCounts(promptIdx);
            if (burnFlightStatus) {
                burnFlightStatus.textContent = `LOCKED +${log.km} km · Waiting for rivals (${lockedCount}/${totalCount})…`;
            }
            mpMaybeAdvanceVersusRound(promptIdx, false);
            return;
        } else {
            // Shared rocket co-op: update crew altitude together
            const me = mpState.players[mpState.localId];
            if (me) {
                me.stage = runLogs.length;
                me.altitude = totalAlt;
                me.done = runLogs.length >= DAILY_COUNT;
            }
            mpState.playerOrder.forEach(id => {
                const p = mpState.players[id];
                if (p) {
                    p.stage = runLogs.length;
                    p.altitude = totalAlt;
                    p.done = runLogs.length >= DAILY_COUNT;
                }
            });
            mpRefreshStandings();
        }

        if (log.streak >= 2) {
            triggerAnimClass(statStreak, 'is-pop', 420);
        }
        triggerAnimClass(statBestAlt, 'is-pop', 420);
        if (mode === 'daily') renderBurnDots();
        renderHistoryList();

        // In Shared Rocket co-op, auto-advance smoothly together so the crew stays synced
        if (mpState.active && mpState.mode === 'coop') {
            setSkipBtnLabel('continue');
            mpState.coopNextTimer = window.setTimeout(() => {
                mpState.coopNextTimer = 0;
                if (mpState.active && mpState.mode === 'coop') advancePrompt();
            }, 1700);
            return;
        }

        // Pause cleanly after the burn animation until the player chooses to continue
        awaitingContinue = true;
        startPauseLimit();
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
            if (log && i === runLogs.length - 1 && !prefersReducedMotion()) {
                triggerAnimClass(dot, 'is-pop', 450);
            }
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
        if (!flightHistory) return;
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
        clearPauseLimit();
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
                startDesc.textContent = `Daily complete · ${totalAlt.toLocaleString()} km (${getMilestone(totalAlt).short}). View log or play Endless.`;
                btnStartLaunch.innerHTML = '<i class="fa-solid fa-clipboard-list"></i> VIEW DAILY LOG';
            } else if (ds && ds.date === today && !ds.completed && Array.isArray(ds.logs) && ds.logs.length > 0 && ds.logs.length < DAILY_COUNT) {
                totalAlt = ds.totalAlt || 0;
                currentStageNum = getStage(totalAlt).num;
                runLogs = ds.logs.slice();
                const nextBurn = runLogs.length + 1;
                if (window.OrbitalVisuals) window.OrbitalVisuals.setInstantAltitude(totalAlt, currentStageNum);
                startDesc.textContent = `In progress · ${totalAlt.toLocaleString()} km (${getMilestone(totalAlt).short}). Burn ${nextBurn}/${DAILY_COUNT} next.`;
                btnStartLaunch.innerHTML = `<i class="fa-solid fa-play"></i> RESUME BURN ${nextBurn}/${DAILY_COUNT}`;
            } else {
                totalAlt = 0;
                currentStageNum = 1;
                runLogs = [];
                if (window.OrbitalVisuals) window.OrbitalVisuals.reset();
                updateTelemetryHud(0);
                startDesc.textContent = '7 prompts · 25s each. Obvious answers lift off; rare answers launch into deep space.';
                btnStartLaunch.innerHTML = '<i class="fa-solid fa-fire"></i> BEGIN LAUNCH';
            }
        } else {
            totalAlt = 0;
            currentStageNum = 1;
            runLogs = [];
            if (window.OrbitalVisuals) window.OrbitalVisuals.reset();
            updateTelemetryHud(0);
            startDesc.textContent = 'Endless climb · 3 fuel cells. Rare answers blast past every planet.';
            btnStartLaunch.innerHTML = '<i class="fa-solid fa-infinity"></i> BEGIN ENDLESS';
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
        const hasPrompts = mode === 'daily'
            ? (dailyPromptsData.length > 0 || promptsData.length > 0)
            : promptsData.length > 0;
        if (!hasPrompts) return;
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
            runQueue = buildEndlessQueue();
            burnDots.style.display = 'none';
            fuelHearts.classList.add('visible');
            renderFuelHearts();
        }

        if (resumeDaily) {
            runLogs = ds.logs.slice();
            promptIdx = runLogs.length;
            totalAlt = ds.totalAlt || 0;
            burnStreak = computeTrailingStreak(runLogs);
            currentStageNum = getStage(totalAlt).num;
            if (window.OrbitalVisuals) window.OrbitalVisuals.setInstantAltitude(totalAlt, currentStageNum);
        } else {
            runLogs = [];
            promptIdx = 0;
            totalAlt = 0;
            burnStreak = 0;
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
            runQueue = runQueue.concat(buildEndlessQueue());
        }

        currentPrompt = runQueue[promptIdx];
        if (mode === 'endless') recordRecentPrompt(currentPrompt);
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
        setFlyingMode(false);
        if (revealCard) {
            revealCard.classList.remove('visible', 'missed', 'tier-pop');
            revealCard.removeAttribute('data-tier');
        }
        pulseInputState('');
        answerInput.value = '';
        answerInput.disabled = false;
        clearPrediction();
        btnSubmit.disabled = false;
        feedbackToast.className = 'feedback-toast';
        feedbackToast.textContent = burnStreak >= 2
            ? `Streak ×${burnStreak} · +${calcStreakBonus(burnStreak + 1)} km on next lock.`
            : 'Rarer answers = higher thrust.';

        if (btnSkipBurn) {
            btnSkipBurn.disabled = false;
            btnSkipBurn.classList.remove('ready');
            btnSkipBurn.innerHTML = 'Skip Flight <kbd>Enter</kbd>';
        }
        startPromptTimer();
        if (mpState.active && mpState.mode === 'versus' && mpState.isHost) {
            mpArmVersusSafetyTimer(promptIdx);
        }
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
        timerPill.classList.remove('urgent', 'warning');
        timerText.textContent = `${PROMPT_SECONDS.toFixed(1)}s`;
        timerFill.style.width = '100%';

        timerHandle = window.setInterval(() => {
            if (promptResolved) return;
            const elapsed = (performance.now() - promptStartMs) / 1000;
            const rem = Math.max(0, PROMPT_SECONDS - elapsed);
            timerText.textContent = `${rem.toFixed(1)}s`;
            timerFill.style.width = `${(rem / PROMPT_SECONDS) * 100}%`;

            timerPill.classList.toggle('warning', rem <= 10 && rem > 5);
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
            const near = checkNearMiss(currentPrompt, raw);
            if (near) {
                Sound.nearMiss();
                pulseInputState('near-miss');
                window.OrbitalVisuals?.pulseAnswerFeedback?.('near-miss', 0.6);
            } else {
                Sound.error();
                pulseInputState('miss');
                window.OrbitalVisuals?.pulseAnswerFeedback?.('miss', 0.85);
            }
            inputBox.classList.remove('shake');
            void inputBox.offsetWidth;
            inputBox.classList.add('shake');
            feedbackToast.className = 'feedback-toast err';
            if (near === 'prefix') {
                feedbackToast.textContent = `On radar — keep typing "${raw}…"`;
            } else if (near === 'spelling') {
                feedbackToast.textContent = `Close — check spelling of "${raw}".`;
            } else {
                feedbackToast.textContent = `"${raw}" didn't lock — try again.`;
            }
            answerInput.select();
            return;
        }

        const key = normalizeText(match.ans.text);
        if (mpState.active && mpState.mode === 'coop') {
            // Shared Rocket Co-op: duplicate answers are ALLOWED and boost luck-wheel odds!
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
            const speedBonus = calcSpeedBonus(rem);
            const me = mpState.players[mpState.localId];
            const vote = {
                playerId: mpState.localId,
                playerName: (me && me.name) || 'You',
                key,
                text: match.ans.text,
                rarity: match.ans.rarity,
                speedBonus,
                stalled: false
            };
            if (!mpState.coopVotes[promptIdx]) mpState.coopVotes[promptIdx] = {};
            mpState.coopVotes[promptIdx][mpState.localId] = vote;
            mpSend('coop_vote', { promptIdx, vote });

            pulseInputState('ignition');
            Sound.hint();
            const votedCount = Object.keys(mpState.coopVotes[promptIdx]).length;
            const activeCount = mpState.playerOrder.filter(id => mpState.players[id] && !mpState.players[id].left).length;
            feedbackToast.className = 'feedback-toast ok';
            feedbackToast.textContent = `Locked: ${match.ans.text} — waiting for crew (${votedCount}/${activeCount})…`;
            mpMaybeResolveCoopRound(promptIdx, false);
            return;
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
        burnStreak += 1;
        const baseKm = calcBaseKm(match.ans.rarity);
        const speedBonus = calcSpeedBonus(rem);
        const streakBonus = calcStreakBonus(burnStreak);
        const km = baseKm + speedBonus + streakBonus;
        const tier = getTier(match.ans.rarity);
        const isGem = match.ans.rarity >= 85;

        const fromAlt = totalAlt;
        totalAlt += km;
        burnTargetAlt = totalAlt;

        const { obvious, gem } = getPromptExtremes(currentPrompt);
        const fxTier = match.ans.rarity >= 90 ? 'supernova' : tier.key;
        const fxIntensity = Math.min(1.5, 0.75 + (match.ans.rarity / 100) * 0.75);
        pulseInputState('ignition');
        window.OrbitalVisuals?.pulseAnswerFeedback?.(fxTier, fxIntensity);
        Sound.ignition(isGem, burnStreak);

        if (revealCard) revealCard.classList.remove('visible', 'missed', 'tier-pop');
        if (burnFlightBanner) burnFlightBanner.setAttribute('data-tier', fxTier);
        const streakLabel = streakBonus > 0 ? ` · +${streakBonus} streak` : '';
        if (burnFlightStatus) {
            burnFlightStatus.textContent = `${tier.label.toUpperCase()} · ${match.ans.text}${streakLabel}`;
        }
        if (burnFlightTarget) {
            animateCountUp(burnFlightTarget, 0, km, v => `+${Math.round(v).toLocaleString()} km`, 560);
            triggerAnimClass(burnFlightTarget, 'is-pop', 580);
        }
        setFlyingMode(true);
        setBurnBannerVisible(true);

        feedbackToast.className = 'feedback-toast ok';
        feedbackToast.textContent = match.fuzzy
            ? `Autocorrected → ${match.ans.text} (+${km} km…)`
            : `Locked: ${match.ans.text} (+${km} km…)`;

        const log = {
            prompt: currentPrompt.prompt,
            answer: match.ans.text,
            rarity: match.ans.rarity,
            baseKm,
            speedBonus,
            streakBonus,
            streak: burnStreak,
            km,
            tierKey: tier.key,
            tierLabel: tier.label,
            emoji: tier.emoji,
            fuzzy: match.fuzzy,
            missed: false,
            obviousName: obvious ? obvious.text : '',
            obviousKm: obvious ? calcBaseKm(obvious.rarity) : 0,
            gemName: gem ? gem.text : '',
            gemKm: gem ? calcBaseKm(gem.rarity) : 0
        };

        const orbitOverlapKm = Math.max(0, Math.min(totalAlt, 400) - Math.min(fromAlt, 400));
        const orbitFrac = km > 0 ? orbitOverlapKm / km : 0;
        const padWeightSec = fromAlt < 45 ? 1.35 : 0;
        const orbitWeightSec = orbitFrac * 1.4;
        const baseDur = Math.max(1.85, Math.min(3.3, 1.85 + km / 460));
        const durationSec = Math.min(5.5, baseDur + padWeightSec + orbitWeightSec);
        if (mpState.active && mpState.mode === 'versus') {
            if (!mpState.versusLocks[promptIdx]) mpState.versusLocks[promptIdx] = {};
            mpState.versusLocks[promptIdx][mpState.localId] = {
                altitude: totalAlt,
                hearts,
                stalled: false,
                done: hearts <= 0
            };
            const me = mpState.players[mpState.localId];
            if (me) {
                me.stage = runLogs.length + 1;
                me.altitude = totalAlt;
                me.hearts = hearts;
                me.burning = true;
            }
            mpSend('versus_lock', {
                promptIdx,
                stage: runLogs.length + 1,
                altitude: totalAlt,
                hearts,
                burning: true,
                stalled: false,
                mishap: null,
                done: false
            });
            mpRefreshStandings();
            if (mpState.isHost) {
                mpMaybeAdvanceVersusRound(promptIdx, false);
            }
        }
        if (window.OrbitalVisuals) {
            Sound.startBurnRumble(fromAlt);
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

        // Shared Rocket Co-op: submit a stalled vote & wait for crew / host resolution
        if (mpState.active && mpState.mode === 'coop') {
            const me = mpState.players[mpState.localId];
            const vote = {
                playerId: mpState.localId,
                playerName: (me && me.name) || 'You',
                stalled: true
            };
            if (!mpState.coopVotes[promptIdx]) mpState.coopVotes[promptIdx] = {};
            mpState.coopVotes[promptIdx][mpState.localId] = vote;
            mpSend('coop_vote', { promptIdx, vote });
            Sound.error();
            pulseInputState('miss');
            feedbackToast.className = 'feedback-toast err';
            feedbackToast.textContent = 'Timed out — waiting for crew…';
            if (mpState.isHost) {
                mpMaybeResolveCoopRound(promptIdx, false);
                if (!mpState.coopResolved[promptIdx] && !mpState.coopGraceTimer) {
                    const pIdxSnap = promptIdx;
                    mpState.coopGraceTimer = window.setTimeout(() => {
                        mpState.coopGraceTimer = 0;
                        mpMaybeResolveCoopRound(pIdxSnap, true);
                    }, 1600);
                }
            }
            return;
        }

        setBurnBannerVisible(false);
        pulseInputState('miss');

        let mishapKind = null;
        if (mpState.active && mpState.mode === 'versus') {
            if (totalAlt < 1) {
                mishapKind = 'misfire';
            } else {
                const pool = ['misfire', 'small-explode', 'fall', 'explode'];
                mishapKind = pool[Math.floor(Math.random() * pool.length)];
            }
            Sound.mishap(mishapKind);
            window.OrbitalVisuals?.triggerLocalMishap?.(mishapKind);
        } else {
            window.OrbitalVisuals?.pulseAnswerFeedback?.('miss', 1.0);
            Sound.error();
        }

        burnStreak = 0;
        if (mode === 'endless') {
            hearts = Math.max(0, hearts - 1);
            renderFuelHearts();
        }

        feedbackToast.className = 'feedback-toast err';
        feedbackToast.textContent = mishapKind === 'explode'
            ? 'Engine exploded!'
            : (mishapKind === 'small-explode'
                ? 'Thruster blowback!'
                : (mishapKind === 'misfire'
                    ? 'Engine misfire!'
                    : (mishapKind === 'fall' ? 'Falling back to Earth!' : 'Timed out — fuel stalled.')));

        const { obvious, gem } = getPromptExtremes(currentPrompt);
        const log = {
            prompt: currentPrompt.prompt,
            answer: '',
            rarity: 0,
            baseKm: 0,
            speedBonus: 0,
            streakBonus: 0,
            streak: 0,
            km: 0,
            tierKey: 'missed',
            tierLabel: 'Stalled',
            emoji: '💥',
            missed: true,
            obviousName: obvious ? obvious.text : '',
            obviousKm: obvious ? calcBaseKm(obvious.rarity) : 0,
            gemName: gem ? gem.text : '',
            gemKm: gem ? calcBaseKm(gem.rarity) : 0
        };
        runLogs.push(log);
        if (mpState.active && mpState.mode === 'versus') {
            if (!mpState.versusLocks[promptIdx]) mpState.versusLocks[promptIdx] = {};
            mpState.versusLocks[promptIdx][mpState.localId] = {
                altitude: totalAlt,
                hearts,
                stalled: true,
                done: hearts <= 0
            };
            const me = mpState.players[mpState.localId];
            if (me) {
                me.stage = runLogs.length;
                me.altitude = totalAlt;
                me.hearts = hearts;
                me.burning = false;
                me.done = hearts <= 0;
            }
            mpSend('versus_lock', {
                promptIdx,
                stage: runLogs.length,
                altitude: totalAlt,
                hearts,
                burning: false,
                stalled: true,
                mishap: mishapKind,
                done: hearts <= 0
            });
            mpRefreshStandings();
            mpCheckFinish();
        } else if (mpState.active) {
            mpReportLocalProgress({ burning: false, stalled: true, mishap: mishapKind });
        } else {
            persistProgress();
        }
        if (mode === 'daily') renderBurnDots();
        renderHistoryList();

        if (revealCard) revealCard.classList.remove('visible', 'missed', 'tier-pop');
        if (burnFlightBanner) burnFlightBanner.setAttribute('data-tier', 'miss');
        if (burnFlightStatus) {
            const fuelSuffix = ` · Fuel ${hearts}/${MAX_HEARTS}`;
            burnFlightStatus.textContent = mishapKind === 'explode'
                ? `STALLED · ENGINE EXPLODED${fuelSuffix}`
                : (mishapKind === 'small-explode'
                    ? `STALLED · THRUSTER BLAST${fuelSuffix}`
                    : (mishapKind === 'misfire'
                        ? `STALLED · ENGINE MISFIRE${fuelSuffix}`
                        : (mishapKind === 'fall'
                            ? `STALLED · FALLING BACK${fuelSuffix}`
                            : (mode === 'endless' ? `STALLED${fuelSuffix}` : 'STALLED · Timed out'))));
        }
        if (burnFlightTarget) burnFlightTarget.textContent = '+0 km';
        setFlyingMode(true);
        setBurnBannerVisible(true);

        if (mpState.active && mpState.mode === 'versus') {
            if (btnSkipBurn) {
                btnSkipBurn.disabled = true;
                btnSkipBurn.classList.remove('ready');
                btnSkipBurn.textContent = hearts <= 0 ? 'Out of fuel…' : 'Waiting for rivals…';
            }
            const { lockedCount, totalCount } = mpGetVersusLockCounts(promptIdx);
            if (burnFlightStatus) {
                const label = hearts <= 0 ? 'OUT OF FUEL · Watching rivals' : `${burnFlightStatus.textContent} · Waiting (${lockedCount}/${totalCount})`;
                burnFlightStatus.textContent = label;
            }
            if (mpState.isHost) {
                mpMaybeAdvanceVersusRound(promptIdx, false);
                if (!mpState.versusAdvanced[promptIdx] && !mpState.versusGraceTimer) {
                    const pIdxSnap = promptIdx;
                    mpState.versusGraceTimer = window.setTimeout(() => {
                        mpState.versusGraceTimer = 0;
                        mpMaybeAdvanceVersusRound(pIdxSnap, true);
                    }, 2200);
                }
            }
            return;
        }

        awaitingContinue = true;
        startPauseLimit();
    }

    function showReveal(log) {
        const { obvious, gem } = getPromptExtremes(currentPrompt);
        allAnswersEl.hidden = true;
        btnToggleAnswers.setAttribute('aria-expanded', 'false');
        btnToggleAnswers.querySelector('span').textContent = 'VIEW ALL ANSWERS';
        renderAllAnswers(log);

        const revealTierKey = log.missed ? 'miss' : (log.rarity >= 90 ? 'supernova' : log.tierKey);
        revealCard.setAttribute('data-tier', revealTierKey);
        revealCard.classList.toggle('missed', log.missed);
        revealCard.classList.add('visible');
        triggerAnimClass(revealCard, 'tier-pop', 650);

        revealStatusLabel.textContent = log.missed ? 'Burn Stalled' : 'Burn Complete';
        revealAnswer.textContent = log.missed ? 'Missed' : log.answer;
        if (log.missed) {
            revealMeters.textContent = '+0 km';
        } else {
            animateCountUp(revealMeters, 0, log.km, v => `+${Math.round(v).toLocaleString()} km`, 560);
            triggerAnimClass(revealMeters, 'is-pop', 580);
            triggerAnimClass(statBestAlt, 'is-pop', 420);
        }

        revealTier.className = `tier-badge ${log.missed ? 'tier-missed' : `tier-${log.tierKey}`}`;
        revealTier.textContent = log.missed ? 'Timed Out' : `${log.tierLabel} (${log.rarity}/100)`;

        revealBreakdown.textContent = log.missed
            ? (mode === 'endless' ? `Fuel: ${hearts}/${MAX_HEARTS}` : 'Ready for next burn')
            : `${log.baseKm} km base + ${log.speedBonus} km speed${log.streakBonus > 0 ? ` + ${log.streakBonus} km streak (×${log.streak})` : ''}`;

        benchObviousName.textContent = obvious.text;
        benchObviousAlt.textContent = `${calcBaseKm(obvious.rarity)} km`;
        benchGemName.textContent = gem.text;
        benchGemAlt.textContent = `${calcBaseKm(gem.rarity)} km`;

        const isDone = (mode === 'daily' && promptIdx + 1 >= DAILY_COUNT) || (mode === 'endless' && hearts <= 0);
        btnNextPrompt.disabled = false;
        btnNextPrompt.innerHTML = isDone
            ? (mpState.active ? 'FINISH <i class="fa-solid fa-flag-checkered"></i>' : 'VIEW LOG <i class="fa-solid fa-flag-checkered"></i>')
            : 'NEXT BURN <i class="fa-solid fa-arrow-right"></i>';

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
            if (isComplete && stats.lastDailyDate !== today && (!stats.dailyState || stats.dailyState.date !== today || !stats.dailyState.completed)) {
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
        clearPauseLimit();
        awaitingContinue = false;
        setBurnBannerVisible(false);
        setFlyingMode(false);
        if (mpState.active) {
            if (mpState.mode === 'versus') {
                if (hearts <= 0) {
                    runFinished = true;
                    if (btnNextPrompt) {
                        btnNextPrompt.disabled = true;
                        btnNextPrompt.innerHTML = '<i class="fa-solid fa-hourglass-half"></i> OUT OF FUEL · WATCHING RIVALS…';
                    }
                    feedbackToast.className = 'feedback-toast err';
                    feedbackToast.textContent = 'Out of fuel! Waiting for rivals to finish…';
                    mpCheckFinish();
                    return;
                }
                promptIdx = (promptIdx + 1) % runQueue.length;
                loadCurrentPrompt();
                return;
            }
            if (promptIdx + 1 >= DAILY_COUNT) {
                runFinished = true;
                if (btnNextPrompt) {
                    btnNextPrompt.disabled = true;
                    btnNextPrompt.innerHTML = '<i class="fa-solid fa-hourglass-half"></i> WAITING FOR CREW…';
                }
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
        runLogs.forEach((l, idx) => {
            const row = document.createElement('div');
            row.className = 'history-row summary-burn-row';
            const cls = l.missed ? 'tier-missed' : `tier-${l.tierKey}`;
            const breakdown = l.missed
                ? 'Timed out'
                : `${l.baseKm || 0} base + ${l.speedBonus || 0} speed${l.streakBonus > 0 ? ` + ${l.streakBonus} streak` : ''} · Rarity ${l.rarity}/100`;
            const gemHint = l.gemName
                ? ` · Gem: ${escapeHtml(l.gemName)} (${l.gemKm} km)`
                : '';
            row.innerHTML = `
                <div class="history-left">
                    <span class="tier-badge ${cls}">${l.emoji} ${l.missed ? 'Stall' : l.tierLabel}</span>
                    <div class="summary-burn-meta">
                        <span class="history-ans">${idx + 1}. ${escapeHtml(l.missed ? 'Missed' : l.answer)}</span>
                        <span class="summary-burn-prompt">${escapeHtml(l.prompt)}</span>
                        <span class="summary-burn-sub">${breakdown}${gemHint}</span>
                    </div>
                </div>
                <span class="history-alt${l.missed ? ' missed' : ''}">${l.missed ? '+0 km' : `+${l.km} km`}</span>
            `;
            summaryLog.appendChild(row);
        });

        btnPlayAgain.textContent = mode === 'daily' ? 'TRY ENDLESS LAUNCH' : 'LAUNCH AGAIN';
        btnShareLog.classList.remove('copied');
        btnShareLog.innerHTML = '<i class="fa-solid fa-share-nodes"></i> Share';

        summaryModal.classList.add('active');
        if (totalAlt >= 400) runConfetti();
    }

    function buildShareText() {
        const m = getMilestone(totalAlt);
        const header = mode === 'daily'
            ? `🚀 Orbitalion — ${getTodayKey()}`
            : `🚀 Orbitalion (Endless)`;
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
                return;
            }
            if (mpState.active && mpState.mode === 'versus') return;
            if (awaitingContinue) {
                advancePrompt();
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
            if (!sfxEnabled) Sound.stopBurnRumble();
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
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === 'Escape') {
            if (isMobileMenuOpen()) {
                setMobileMenuOpen(false);
                return;
            }
            if (isAnyModalOpen()) {
                document.querySelectorAll('.modal-overlay.active').forEach(m => m.classList.remove('active'));
                restoreActiveFocus();
                return;
            }
        }
        if (e.key !== 'Enter' && e.key !== ' ') return;
        if (e.repeat) return;
        if (!runActive || runFinished || isAnyModalOpen() || isMobileMenuOpen()) return;
        const target = e.target;
        if (target === answerInput) return;
        if (target instanceof HTMLElement && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return;
        if (performance.now() - justSubmittedAt < 120) return;

        const interactive = target instanceof HTMLElement ? target.closest('button, a') : null;
        const burning = Boolean(window.OrbitalVisuals && window.OrbitalVisuals.isBurning());
        if (burning) {
            if (interactive && interactive !== btnSkipBurn) return;
            e.preventDefault();
            window.OrbitalVisuals.finishBurnNow();
            return;
        }

        if (awaitingContinue) {
            if (interactive && interactive !== btnSkipBurn && interactive !== btnNextPrompt) return;
            e.preventDefault();
            advancePrompt();
            return;
        }

        if (promptResolved && e.key === 'Enter') {
            if (interactive && interactive !== btnNextPrompt) return;
            e.preventDefault();
            advancePrompt();
        }
    });

    btnHint.addEventListener('click', () => {
        const opening = !hintBox.classList.contains('visible');
        hintBox.classList.toggle('visible');
        btnHint.classList.add('used');
        if (opening) Sound.hint();
    });

    btnSfx.addEventListener('click', () => {
        sfxEnabled = !sfxEnabled;
        try { localStorage.setItem(STORAGE_SFX, sfxEnabled ? 'on' : 'off'); } catch (e) { /* ignore */ }
        if (!sfxEnabled) Sound.stopBurnRumble();
        updateSfxBtn();
        syncMasterGain();
    });

    btnAchievements.addEventListener('click', openAchievementsModal);
    btnCloseAch.addEventListener('click', () => { achModal.classList.remove('active'); restoreActiveFocus(); });
    btnStats.addEventListener('click', openStatsModal);
    btnCloseStats.addEventListener('click', () => { statsModal.classList.remove('active'); restoreActiveFocus(); });
    btnHelp.addEventListener('click', () => helpModal.classList.add('active'));
    btnCloseHelp.addEventListener('click', () => { helpModal.classList.remove('active'); restoreActiveFocus(); });
    btnCloseSummary.addEventListener('click', () => { summaryModal.classList.remove('active'); restoreActiveFocus(); });

    btnShareLog.addEventListener('click', async () => {
        const url = window.location.href.split(/[?#]/)[0];
        const text = totalAlt > 0
            ? `🚀 Play Orbitalion! I reached ${totalAlt.toLocaleString()} km (${getMilestone(totalAlt).label}).`
            : '🚀 Play Orbitalion — launch from Earth with rare trivia answers!';
        if (navigator.share) {
            try {
                await navigator.share({ title: 'Orbitalion', text, url });
                return;
            } catch (e) {
                if (e && e.name === 'AbortError') return;
            }
        }
        let copied = false;
        const sharePayload = `${text}\n${url}`;
        try {
            if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                await navigator.clipboard.writeText(sharePayload);
                copied = true;
            }
        } catch (e) { /* fallback below */ }
        if (!copied) {
            try {
                const ta = document.createElement('textarea');
                ta.value = sharePayload;
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.select();
                copied = document.execCommand('copy');
                document.body.removeChild(ta);
            } catch (e) { copied = false; }
        }
        if (copied) {
            btnShareLog.classList.add('copied');
            btnShareLog.innerHTML = '<i class="fa-solid fa-check"></i> Link Copied!';
            window.setTimeout(() => {
                btnShareLog.classList.remove('copied');
                btnShareLog.innerHTML = '<i class="fa-solid fa-share-nodes"></i> Share';
            }, 2000);
        } else {
            btnShareLog.textContent = 'Copy failed';
        }
    });

    btnPlayAgain.addEventListener('click', () => {
        summaryModal.classList.remove('active');
        if (mode === 'daily') switchMode('endless');
        startLaunch();
    });

    [summaryModal, achModal, statsModal, helpModal].forEach(modal => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.classList.remove('active');
                restoreActiveFocus();
            }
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
            let guestSlot = 1;
            const hostFirst = [...ctx.players].sort((a, b) => Number(Boolean(b.isHost)) - Number(Boolean(a.isHost)));
            return hostFirst.map((p, idx) => {
                const isHost = Boolean(p.isHost || idx === 0 && !ctx.players.some(x => x.isHost));
                const slot = isHost ? 0 : Math.min(3, guestSlot++);
                return {
                    id: p.id || (p.isLocal ? (ctx.localId || 'local') : `peer-${idx}`),
                    name: p.name || `Player ${slot + 1}`,
                    isHost,
                    slot,
                    isLocal: Boolean(p.isLocal || p.id === ctx.localId)
                };
            });
        }
        const localIsHost = Boolean(ctx && ctx.isHost);
        const localId = (ctx && ctx.localId) || (localIsHost ? 'host' : 'guest');
        const peerId = localIsHost ? 'guest' : 'host';
        const out = [{
            id: localId,
            name: (ctx && ctx.localPlayer && ctx.localPlayer.name) || 'You',
            isHost: localIsHost,
            slot: localIsHost ? 0 : 1,
            isLocal: true
        }];
        if (ctx && ctx.peerPlayer) {
            out.push({
                id: peerId,
                name: ctx.peerPlayer.name || 'Friend',
                isHost: !localIsHost,
                slot: localIsHost ? 1 : 0,
                isLocal: false
            });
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

    function pickSeededPrompts(rng, limit) {
        const order = shuffleSeeded(promptsData, rng);
        const maxCount = Number.isFinite(limit) ? limit : DAILY_COUNT;
        const picks = order.slice(0, Math.min(maxCount, order.length));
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
        if (mpState.mode === 'coop') return totalAlt;
        return mpState.playerOrder.reduce((sum, id) => {
            const p = mpState.players[id];
            return sum + (p ? p.altitude : 0);
        }, 0);
    }

    function mpSyncPeerRockets() {
        if (!window.OrbitalVisuals || typeof window.OrbitalVisuals.setPeerRockets !== 'function') return;
        if (!mpState.active || mpState.mode !== 'versus') {
            window.OrbitalVisuals.setPeerRockets([]);
            return;
        }
        const peers = mpState.playerOrder
            .filter(id => id !== mpState.localId)
            .map(id => mpState.players[id])
            .filter(Boolean)
            .map(p => ({
                id: p.id,
                name: p.name,
                slot: p.slot,
                altitude: p.altitude,
                burning: Boolean(p.burning),
                stage: getStage(p.altitude).num,
                left: Boolean(p.left)
            }));
        window.OrbitalVisuals.setPeerRockets(peers);
    }

    function mpRefreshStandings() {
        if (!mpState.active || !window.CGMP || !window.CGMP.isActive()) return;
        const list = mpState.playerOrder.map(id => mpState.players[id]).filter(Boolean);
        if (mpState.mode !== 'coop') {
            list.sort((a, b) => b.altitude - a.altitude);
        }

        const dotGlyph = ['🟠', '🔵', '🟢', '🟣'];
        const rows = list.map(p => ({
            id: p.id,
            name: mpState.mode === 'versus'
                ? `${dotGlyph[(p.slot || 0) % 4]} ${p.name}`
                : p.name,
            value: mpState.mode === 'coop'
                ? `${(mpState.coopVotes[promptIdx] && mpState.coopVotes[promptIdx][p.id]) ? 'Locked' : 'Typing…'}`
                : `${p.altitude.toLocaleString()} km (${p.done ? 'Out' : '🔥'.repeat(Math.max(0, Number.isFinite(p.hearts) ? p.hearts : MAX_HEARTS))})`,
            active: p.id === mpState.localId && !p.done,
            dead: Boolean(p.left)
        }));

        let statusText = '';
        if (mpState.mode === 'coop') {
            statusText = `Shared Rocket: ${totalAlt.toLocaleString()} km · B${Math.min(runLogs.length + 1, DAILY_COUNT)}/${DAILY_COUNT}`;
        } else {
            const me = mpState.players[mpState.localId];
            statusText = me && me.done ? 'Out of fuel — watching rivals…' : `Fuel ${hearts}/${MAX_HEARTS} · Burn ${runLogs.length + 1}`;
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

    function mpReportLocalProgress(extra) {
        if (!mpState.active) return;
        const opts = extra || {};
        const me = mpState.players[mpState.localId];
        const done = mpState.mode === 'versus' ? (hearts <= 0) : (runLogs.length >= DAILY_COUNT);
        const stageVal = Number.isFinite(opts.stageOverride) ? opts.stageOverride : runLogs.length;
        if (me) {
            me.stage = stageVal;
            me.altitude = totalAlt;
            me.hearts = hearts;
            me.burning = Boolean(opts.burning);
            me.done = done;
        }
        mpSend('burn_update', {
            stage: stageVal,
            altitude: totalAlt,
            hearts,
            burning: Boolean(opts.burning),
            stalled: Boolean(opts.stalled),
            mishap: opts.mishap || null,
            done
        });
        mpRefreshStandings();
        if (done) mpCheckFinish();
    }

    // ---------------- Shared Rocket Co-op Weighted Luck Wheel ----------------
    function mpMaybeResolveCoopRound(pIdx, force) {
        if (!mpState.active || mpState.mode !== 'coop' || !mpState.isHost) return;
        if (mpState.coopResolved[pIdx]) return;
        const activeIds = mpState.playerOrder.filter(id => mpState.players[id] && !mpState.players[id].left);
        const bucket = mpState.coopVotes[pIdx] || {};
        const allVoted = activeIds.length > 0 && activeIds.every(id => Boolean(bucket[id]));
        if (!allVoted && !force) {
            mpRefreshStandings();
            return;
        }
        if (mpState.coopGraceTimer) {
            window.clearTimeout(mpState.coopGraceTimer);
            mpState.coopGraceTimer = 0;
        }
        mpState.coopResolved[pIdx] = true;

        const validVotes = activeIds
            .map(id => bucket[id])
            .filter(v => v && !v.stalled);

        if (!validVotes.length) {
            const payload = { promptIdx: pIdx, allStalled: true, votes: [] };
            mpSend('coop_resolve', payload);
            mpApplyCoopResolution(payload);
            return;
        }

        const winVoteIdx = Math.floor(Math.random() * validVotes.length);
        const spinTurns = 6 + Math.random() * 2.5;
        const sliceJitter = 0.2 + Math.random() * 0.6;
        const payload = { promptIdx: pIdx, allStalled: false, votes: validVotes, winVoteIdx, spinTurns, sliceJitter };
        mpSend('coop_resolve', payload);
        mpApplyCoopResolution(payload);
    }

    function mpBuildWheelSlices(votes) {
        const grouped = new Map();
        for (const v of votes) {
            if (!v || v.stalled) continue;
            const existing = grouped.get(v.key);
            if (existing) {
                existing.count += 1;
                existing.voters.push(v.playerName || 'Player');
            } else {
                grouped.set(v.key, {
                    key: v.key,
                    text: v.text,
                    rarity: v.rarity,
                    count: 1,
                    voters: [v.playerName || 'Player'],
                    color: MP_WHEEL_COLORS[grouped.size % MP_WHEEL_COLORS.length]
                });
            }
        }
        return Array.from(grouped.values());
    }

    function mpDrawWheelFrame(slices, angleRad, winnerKey, nowSec, celebratePhase) {
        if (!mpWheelCanvas) return;
        const wctx = mpWheelCanvas.getContext('2d');
        if (!wctx) return;
        const W = mpWheelCanvas.width;
        const H = mpWheelCanvas.height;
        const cx = W * 0.5;
        const cy = H * 0.5;
        const rOuter = Math.min(cx, cy) - 4;
        const r = rOuter - 13;
        const total = slices.reduce((s, sl) => s + sl.count, 0) || 1;
        const tSec = Number.isFinite(nowSec) ? nowSec : (performance.now() * 0.001);

        wctx.clearRect(0, 0, W, H);

        // Outer machined dark-slate bezel + inner gold trim ring
        wctx.save();
        wctx.beginPath();
        wctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
        wctx.fillStyle = '#0f172a';
        wctx.fill();
        wctx.lineWidth = 3;
        wctx.strokeStyle = '#334155';
        wctx.stroke();

        wctx.beginPath();
        wctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
        wctx.lineWidth = 2.5;
        wctx.strokeStyle = '#f59e0b';
        wctx.stroke();

        // 16 chasing arcade rim lights
        const bulbCount = 16;
        const rBulb = rOuter - 5.5;
        const chaseIdx = Math.floor(tSec * 9) % bulbCount;
        for (let i = 0; i < bulbCount; i++) {
            const ba = (i / bulbCount) * Math.PI * 2 - Math.PI * 0.5;
            const bx = cx + Math.cos(ba) * rBulb;
            const by = cy + Math.sin(ba) * rBulb;
            let bColor;
            if (winnerKey) {
                const pulseOn = Math.floor((celebratePhase || tSec) * 6) % 2 === 0;
                bColor = pulseOn ? '#fef08a' : '#fb923c';
            } else {
                const dist = (i - chaseIdx + bulbCount) % bulbCount;
                bColor = (dist === 0 || dist === 8)
                    ? '#fde047'
                    : (i % 2 === 0 ? 'rgba(56, 189, 248, 0.72)' : 'rgba(250, 204, 21, 0.28)');
            }
            wctx.beginPath();
            wctx.arc(bx, by, 2.7, 0, Math.PI * 2);
            wctx.fillStyle = bColor;
            wctx.fill();
        }
        wctx.restore();

        // Rotating inner wheel face
        wctx.save();
        wctx.translate(cx, cy);
        wctx.rotate(angleRad);

        let cur = 0;
        const pegAngles = [];
        for (const sl of slices) {
            const span = (sl.count / total) * Math.PI * 2;
            const end = cur + span;
            pegAngles.push(cur);

            const isWin = Boolean(winnerKey && sl.key === winnerKey);
            const grad = wctx.createRadialGradient(0, 0, 14, 0, 0, r);
            grad.addColorStop(0, isWin ? '#fef08a' : sl.color);
            grad.addColorStop(0.62, sl.color);
            grad.addColorStop(1, '#0f172a');

            wctx.beginPath();
            wctx.moveTo(0, 0);
            wctx.arc(0, 0, r, cur, end);
            wctx.closePath();
            wctx.fillStyle = grad;
            wctx.fill();

            if (isWin) {
                const glowAlpha = 0.2 + 0.16 * Math.sin((celebratePhase || tSec) * 10);
                wctx.fillStyle = `rgba(254, 240, 138, ${glowAlpha.toFixed(3)})`;
                wctx.fill();
            }

            wctx.lineWidth = isWin ? 3.5 : 2;
            wctx.strokeStyle = isWin ? '#fef08a' : '#090d16';
            wctx.stroke();

            // High-contrast shadowed label + bold vote count
            const mid = cur + span * 0.5;
            wctx.save();
            wctx.rotate(mid);
            wctx.textAlign = 'right';
            wctx.textBaseline = 'middle';
            wctx.font = '800 11px "JetBrains Mono", monospace';
            const shortTxt = sl.text.length > 10 ? `${sl.text.slice(0, 9)}…` : sl.text;
            const label = sl.count > 1 ? `${shortTxt} ${sl.count}×` : shortTxt;
            wctx.fillStyle = '#090d16';
            wctx.fillText(label, r - 11, 1.5);
            wctx.fillStyle = '#fffbeb';
            wctx.fillText(label, r - 12, 0);
            wctx.restore();

            cur = end;
        }

        // Brass/gold boundary pegs passing beneath the top flipper needle
        for (const pa of pegAngles) {
            const px = Math.cos(pa) * (r - 2);
            const py = Math.sin(pa) * (r - 2);
            wctx.beginPath();
            wctx.arc(px, py, 3, 0, Math.PI * 2);
            wctx.fillStyle = '#fef08a';
            wctx.fill();
            wctx.lineWidth = 1;
            wctx.strokeStyle = '#78350f';
            wctx.stroke();
        }
        wctx.restore();

        // Center mission hub medallion with crisp mini pixel rocket glyph
        wctx.save();
        wctx.translate(cx, cy);
        wctx.beginPath();
        wctx.arc(0, 0, 20, 0, Math.PI * 2);
        wctx.fillStyle = '#0f172a';
        wctx.fill();
        wctx.lineWidth = 3;
        wctx.strokeStyle = '#f59e0b';
        wctx.stroke();

        wctx.beginPath();
        wctx.arc(0, 0, 15, 0, Math.PI * 2);
        wctx.lineWidth = 1;
        wctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        wctx.stroke();

        // Mini pixel rocket inside medallion
        wctx.fillStyle = '#f97316';
        wctx.fillRect(-2, -9, 4, 3);
        wctx.fillStyle = '#f8fafc';
        wctx.fillRect(-3, -6, 6, 9);
        wctx.fillStyle = '#38bdf8';
        wctx.fillRect(-1.5, -4, 3, 3);
        wctx.fillStyle = '#ea580c';
        wctx.fillRect(-5, 0, 2, 4);
        wctx.fillRect(3, 0, 2, 4);
        wctx.fillStyle = '#fde047';
        wctx.fillRect(-1.5, 3, 3, 4);
        wctx.restore();
    }

    function mpApplyCoopResolution(payload) {
        const pIdx = Number(payload.promptIdx);
        if (!Number.isInteger(pIdx)) return;
        mpState.coopResolved[pIdx] = true;
        if (mpState.coopGraceTimer) {
            window.clearTimeout(mpState.coopGraceTimer);
            mpState.coopGraceTimer = 0;
        }
        clearInterval(timerHandle);
        timerHandle = null;
        promptResolved = true;
        answerInput.disabled = true;
        btnSubmit.disabled = true;

        if (payload.allStalled || !Array.isArray(payload.votes) || !payload.votes.length) {
            if (!currentPrompt) return;
            burnStreak = 0;
            const coopMishap = totalAlt < 1 ? 'misfire' : (Math.random() < 0.5 ? 'misfire' : 'fall');
            Sound.mishap(coopMishap);
            window.OrbitalVisuals?.triggerLocalMishap?.(coopMishap);
            const { obvious, gem } = getPromptExtremes(currentPrompt);
            runLogs.push({
                prompt: currentPrompt.prompt,
                answer: '',
                rarity: 0,
                baseKm: 0,
                speedBonus: 0,
                streakBonus: 0,
                streak: 0,
                km: 0,
                tierKey: 'missed',
                tierLabel: 'Stalled',
                emoji: '💥',
                missed: true,
                obviousName: obvious ? obvious.text : '',
                obviousKm: obvious ? calcBaseKm(obvious.rarity) : 0,
                gemName: gem ? gem.text : '',
                gemKm: gem ? calcBaseKm(gem.rarity) : 0
            });
            if (burnFlightBanner) burnFlightBanner.setAttribute('data-tier', 'miss');
            if (burnFlightStatus) {
                burnFlightStatus.textContent = totalAlt < 1
                    ? 'CREW MISFIRE · Still on pad!'
                    : 'CREW STALLED · No launch!';
            }
            if (burnFlightTarget) burnFlightTarget.textContent = '+0 km';
            setFlyingMode(true);
            setBurnBannerVisible(true);
            mpState.coopNextTimer = window.setTimeout(() => {
                mpState.coopNextTimer = 0;
                if (mpState.active && mpState.mode === 'coop') advancePrompt();
            }, 1500);
            return;
        }

        mpRunCoopWheel(payload);
    }

    function mpRunCoopWheel(payload) {
        const clamp = (v, lo, hi) => (v < lo ? lo : (v > hi ? hi : v));
        const votes = payload.votes;
        const winIdx = clamp(Number(payload.winVoteIdx) || 0, 0, votes.length - 1);
        const winner = votes[winIdx];
        const slices = mpBuildWheelSlices(votes);
        const total = votes.length;

        // Calculate exact winning slice angular range in canvas local space
        let acc = 0;
        let winStart = 0;
        let winEnd = Math.PI * 2;
        for (const sl of slices) {
            const span = (sl.count / total) * Math.PI * 2;
            if (sl.key === winner.key) {
                winStart = acc;
                winEnd = acc + span;
                break;
            }
            acc += span;
        }

        const jitter = Number.isFinite(payload.sliceJitter) ? clamp(payload.sliceJitter, 0.15, 0.85) : 0.5;
        const winAngleLocal = winStart + (winEnd - winStart) * jitter;
        const turns = Number.isFinite(payload.spinTurns) ? payload.spinTurns : 5.5;
        // Pointer is at top (-PI/2); rotate wheel so winAngleLocal lands under -PI/2
        const targetAngle = (Math.floor(turns) * Math.PI * 2) + ((-Math.PI * 0.5 - winAngleLocal) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);

        if (mpWheelOdds) {
            mpWheelOdds.textContent = slices.length === 1
                ? 'UNANIMOUS'
                : slices.map(s => s.count).sort((a, b) => b - a).join(' : ');
        }
        if (mpWheelTitle) {
            mpWheelTitle.innerHTML = `<i class="fa-solid fa-dharmachakra"></i> CREW LUCK WHEEL (${total}P)`;
        }
        if (mpWheelLegend) {
            mpWheelLegend.innerHTML = slices.map(sl => {
                const pct = Math.round((sl.count / total) * 100);
                return `<span class="mp-wheel-chip" data-wheel-key="${escapeHtml(sl.key)}" style="border-left-color:${sl.color}"><span class="mp-wheel-swatch" style="background:${sl.color}"></span>${escapeHtml(sl.text)} · ${sl.count}/${total} (${pct}%)</span>`;
            }).join('');
        }
        if (mpWheelResult) {
            mpWheelResult.classList.remove('is-landed');
            mpWheelResult.textContent = 'Spinning for launch…';
        }
        const pointerEl = mpWheelCard ? mpWheelCard.querySelector('.mp-wheel-pointer') : null;
        if (pointerEl) pointerEl.classList.remove('is-tick');
        if (mpWheelCard) mpWheelCard.hidden = false;
        if (missionDeck) missionDeck.classList.add('is-wheel-open');
        if (runUI) runUI.classList.add('is-wheel-open');

        // Build cumulative boundaries for crisp tick SFX
        const bounds = [];
        let bAcc = 0;
        for (const sl of slices) {
            bAcc += (sl.count / total) * Math.PI * 2;
            bounds.push(bAcc);
        }

        const durMs = 4600;
        const holdMs = 1650;
        const startTime = performance.now();
        let lastSliceIdx = -1;
        let pointerTickTimer = 0;

        function pulsePointer() {
            if (!pointerEl) return;
            pointerEl.classList.add('is-tick');
            window.clearTimeout(pointerTickTimer);
            pointerTickTimer = window.setTimeout(() => pointerEl.classList.remove('is-tick'), 85);
        }

        function tickWheel(now) {
            if (!mpState.active) {
                window.clearTimeout(pointerTickTimer);
                mpHideWheel();
                return;
            }
            const t = clamp((now - startTime) / durMs, 0, 1);
            const eased = 1 - Math.pow(1 - t, 3.4);
            const angle = targetAngle * eased;
            const nowSec = now * 0.001;
            mpDrawWheelFrame(slices, angle, t >= 1 ? winner.key : null, nowSec, nowSec);

            // Detect slice passing the top pointer (-PI/2)
            const rel = ((-Math.PI * 0.5 - angle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
            const curSlice = bounds.findIndex(b => rel < b);
            if (curSlice !== lastSliceIdx) {
                if (lastSliceIdx !== -1 && t < 0.995) {
                    Sound.wheelTick(t);
                    pulsePointer();
                }
                lastSliceIdx = curSlice;
            }

            if (t < 1) {
                mpState.coopWheelRaf = requestAnimationFrame(tickWheel);
                return;
            }

            Sound.wheelWin();

            // Compute shared rocket burn altitude from winning answer
            burnStreak += 1;
            const baseKm = calcBaseKm(winner.rarity);
            const speedBonus = Math.max(0, Number(winner.speedBonus) || 0);
            const streakBonus = calcStreakBonus(burnStreak);
            const km = baseKm + speedBonus + streakBonus;
            if (mpWheelResult) {
                mpWheelResult.classList.add('is-landed');
                mpWheelResult.textContent = `SELECTED: ${winner.text} · +${km.toLocaleString()} km!`;
            }
            if (mpWheelLegend) {
                mpWheelLegend.querySelectorAll('.mp-wheel-chip').forEach(ch => {
                    ch.classList.toggle('is-winner', ch.getAttribute('data-wheel-key') === winner.key);
                });
            }

            const landedAt = performance.now();
            function celebrateWheel(cNow) {
                if (!mpState.active) {
                    mpHideWheel();
                    return;
                }
                const elapsed = cNow - landedAt;
                mpDrawWheelFrame(slices, targetAngle, winner.key, cNow * 0.001, elapsed * 0.001);
                if (elapsed < holdMs) {
                    mpState.coopWheelRaf = requestAnimationFrame(celebrateWheel);
                } else {
                    mpState.coopWheelRaf = 0;
                    window.clearTimeout(pointerTickTimer);
                    mpHideWheel();
                    mpLaunchCoopBurn(winner, baseKm, speedBonus, streakBonus, km);
                }
            }
            mpState.coopWheelRaf = requestAnimationFrame(celebrateWheel);
        }

        mpState.coopWheelRaf = requestAnimationFrame(tickWheel);
    }

    function mpLaunchCoopBurn(winner, baseKm, speedBonus, streakBonus, km) {
        if (!mpState.active || !currentPrompt) return;
        const tier = getTier(winner.rarity);
        const isGem = winner.rarity >= 85;
        const fromAlt = totalAlt;
        totalAlt += km;
        burnTargetAlt = totalAlt;

        const { obvious, gem } = getPromptExtremes(currentPrompt);
        const fxTier = winner.rarity >= 90 ? 'supernova' : tier.key;
        const fxIntensity = Math.min(1.5, 0.75 + (winner.rarity / 100) * 0.75);
        window.OrbitalVisuals?.pulseAnswerFeedback?.(fxTier, fxIntensity);
        Sound.ignition(isGem, burnStreak);

        if (burnFlightBanner) burnFlightBanner.setAttribute('data-tier', fxTier);
        if (burnFlightStatus) {
            burnFlightStatus.textContent = `CREW PICK · ${winner.text}`;
        }
        if (burnFlightTarget) {
            animateCountUp(burnFlightTarget, 0, km, v => `+${Math.round(v).toLocaleString()} km`, 560);
            triggerAnimClass(burnFlightTarget, 'is-pop', 580);
        }
        setFlyingMode(true);
        setBurnBannerVisible(true);

        const log = {
            prompt: currentPrompt.prompt,
            answer: winner.text,
            rarity: winner.rarity,
            baseKm,
            speedBonus,
            streakBonus,
            streak: burnStreak,
            km,
            tierKey: tier.key,
            tierLabel: tier.label,
            emoji: tier.emoji,
            fuzzy: false,
            missed: false,
            obviousName: obvious ? obvious.text : '',
            obviousKm: obvious ? calcBaseKm(obvious.rarity) : 0,
            gemName: gem ? gem.text : '',
            gemKm: gem ? calcBaseKm(gem.rarity) : 0
        };

        const orbitOverlapKm = Math.max(0, Math.min(totalAlt, 400) - Math.min(fromAlt, 400));
        const orbitFrac = km > 0 ? orbitOverlapKm / km : 0;
        const padWeightSec = fromAlt < 45 ? 1.35 : 0;
        const orbitWeightSec = orbitFrac * 1.4;
        const baseDur = Math.max(1.85, Math.min(3.3, 1.85 + km / 460));
        const durationSec = Math.min(5.5, baseDur + padWeightSec + orbitWeightSec);

        if (window.OrbitalVisuals) {
            Sound.startBurnRumble(fromAlt);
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
            const teamAlt = totalAlt;
            const won = teamAlt >= mpState.coopTargetAlt;
            const statsList = [
                { label: 'Shared Altitude', value: `${teamAlt.toLocaleString()} km` },
                { label: 'Orbit Zone', value: getMilestone(teamAlt).short },
                { label: 'Target', value: `${mpState.coopTargetAlt.toLocaleString()} km` }
            ];

            window.CGMP.showResult({
                outcome: won ? 'coop-win' : 'coop-loss',
                title: won ? 'Shared Orbit Achieved!' : 'Short of Mission Target',
                subtitle: won
                    ? `Crew flew the shared rocket to ${teamAlt.toLocaleString()} km (${getMilestone(teamAlt).label})!`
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
        mpState.isHost = Boolean(ctx && ctx.isHost);
        mpState.ctx = ctx;
        mpState.localId = localId;
        mpState.players = {};
        mpState.playerOrder = [];
        mpState.coopTargetAlt = 1800; // Shared 1-rocket target across 7 burns
        mpState.coopUsedByPrompt = Array.from({ length: DAILY_COUNT }, () => new Set());
        mpState.coopVotes = Array.from({ length: DAILY_COUNT }, () => ({}));
        mpState.coopResolved = Array(DAILY_COUNT).fill(false);
        mpState.versusLocks = {};
        mpState.versusAdvanced = {};
        mpState.finished = false;

        normPlayers.forEach(p => {
            mpState.players[p.id] = {
                id: p.id,
                name: p.name,
                isHost: Boolean(p.isHost),
                slot: Number.isFinite(p.slot) ? p.slot : 0,
                stage: 0,
                altitude: 0,
                hearts: MAX_HEARTS,
                burning: false,
                done: false,
                left: false
            };
            mpState.playerOrder.push(p.id);
        });

        mode = mpState.mode === 'versus' ? 'endless' : 'daily';
        runActive = true;
        runFinished = false;
        isNewRecordThisRun = false;
        hearts = MAX_HEARTS;
        runLogs = [];
        promptIdx = 0;
        totalAlt = 0;
        burnStreak = 0;
        currentStageNum = 1;

        const rng = (ctx && typeof ctx.rng === 'function')
            ? ctx.rng
            : (window.CGMP && typeof window.CGMP.createRng === 'function' ? window.CGMP.createRng((ctx && ctx.seed) || 'mp') : Math.random);
        runQueue = pickSeededPrompts(rng, mpState.mode === 'versus' ? promptsData.length : DAILY_COUNT);

        if (mpState.mode === 'versus') {
            burnDots.style.display = 'none';
            fuelHearts.classList.add('visible');
            renderFuelHearts();
        } else {
            burnDots.style.display = 'flex';
            fuelHearts.classList.remove('visible');
        }
        if (window.OrbitalVisuals) {
            window.OrbitalVisuals.reset();
            const me = mpState.players[mpState.localId];
            if (mpState.mode === 'coop') {
                window.OrbitalVisuals.setLocalRocketAccent?.(0);
                window.OrbitalVisuals.setPeerRockets?.([]);
            } else {
                window.OrbitalVisuals.setLocalRocketAccent?.(me ? me.slot : 0);
                mpSyncPeerRockets();
            }
        }
        updateTelemetryHud(0);

        startCard.style.display = 'none';
        runUI.classList.add('active');
        renderHistoryList();
        mpRefreshStandings();
        loadCurrentPrompt();

        if (mpState.mode === 'coop') {
            feedbackToast.className = 'feedback-toast ok';
            feedbackToast.textContent = 'Shared Rocket: matching answers stack odds on the luck wheel!';
        }
    }

    // ---------------- Versus (Rocket Race) Simultaneous Lockstep ----------------
    function mpArmVersusSafetyTimer(pIdx) {
        if (!mpState.active || mpState.mode !== 'versus' || !mpState.isHost) return;
        if (mpState.versusGraceTimer) {
            window.clearTimeout(mpState.versusGraceTimer);
            mpState.versusGraceTimer = 0;
        }
        const pIdxSnap = pIdx;
        mpState.versusGraceTimer = window.setTimeout(() => {
            mpState.versusGraceTimer = 0;
            mpMaybeAdvanceVersusRound(pIdxSnap, true);
        }, (PROMPT_SECONDS + 3.5) * 1000);
    }

    function mpGetVersusLockCounts(pIdx) {
        const bucket = mpState.versusLocks[pIdx] || {};
        const roundPlayers = mpState.playerOrder
            .map(id => mpState.players[id])
            .filter(p => p && !p.left && (!p.done || Boolean(bucket[p.id])));
        const lockedCount = roundPlayers.filter(p => Boolean(bucket[p.id])).length;
        return { roundPlayers, lockedCount, totalCount: roundPlayers.length };
    }

    function mpMaybeAdvanceVersusRound(pIdx, force) {
        if (!mpState.active || mpState.mode !== 'versus' || !mpState.isHost) return;
        if (mpState.versusAdvanced[pIdx] || mpState.finished) return;
        const { roundPlayers, lockedCount, totalCount } = mpGetVersusLockCounts(pIdx);
        const allLocked = totalCount > 0 && lockedCount >= totalCount;
        if (!allLocked && !force) return;

        mpState.versusAdvanced[pIdx] = true;
        if (mpState.versusGraceTimer) {
            window.clearTimeout(mpState.versusGraceTimer);
            mpState.versusGraceTimer = 0;
        }
        if (mpState.versusNextTimer) {
            window.clearTimeout(mpState.versusNextTimer);
            mpState.versusNextTimer = 0;
        }
        const nextIdx = pIdx + 1;
        mpState.versusNextTimer = window.setTimeout(() => {
            mpState.versusNextTimer = 0;
            if (!mpState.active || mpState.mode !== 'versus' || mpState.finished) return;
            mpSend('versus_next', { fromIdx: pIdx, nextIdx });
            mpApplyVersusNext(nextIdx);
        }, 1800);
    }

    function mpApplyVersusNext(nextIdx) {
        if (!mpState.active || mpState.mode !== 'versus' || mpState.finished) return;
        if (mpState.versusNextTimer) {
            window.clearTimeout(mpState.versusNextTimer);
            mpState.versusNextTimer = 0;
        }
        if (mpState.versusGraceTimer) {
            window.clearTimeout(mpState.versusGraceTimer);
            mpState.versusGraceTimer = 0;
        }
        clearInterval(timerHandle);
        timerHandle = null;
        clearPauseLimit();
        awaitingContinue = false;

        // Check if every surviving player is now out of fuel -> finish immediately
        mpCheckFinish();
        if (mpState.finished) return;

        if (hearts > 0) {
            promptIdx = nextIdx % runQueue.length;
            setBurnBannerVisible(false);
            setFlyingMode(false);
            loadCurrentPrompt();
        } else {
            runFinished = true;
            setFlyingMode(true);
            setBurnBannerVisible(true);
            if (burnFlightBanner) burnFlightBanner.setAttribute('data-tier', 'miss');
            if (burnFlightStatus) burnFlightStatus.textContent = `OUT OF FUEL · Spectating Burn #${nextIdx + 1}…`;
            if (btnSkipBurn) {
                btnSkipBurn.disabled = true;
                btnSkipBurn.classList.remove('ready');
                btnSkipBurn.textContent = 'Spectating…';
            }
            if (mpState.isHost) {
                mpArmVersusSafetyTimer(nextIdx);
            }
        }
    }

    function mpHandleMessage(type, payload, ctx, fromPeerId) {
        if (!mpState.active || !payload) return;
        const senderId = mpResolveSenderId(fromPeerId, ctx);
        const sender = mpState.players[senderId];

        if ((type === 'burn_update' || type === 'versus_lock') && mpState.mode === 'versus') {
            if (!mpState.players[senderId]) {
                const nextSlot = Math.min(3, mpState.playerOrder.length);
                mpState.players[senderId] = {
                    id: senderId,
                    name: (ctx && ctx.peerPlayer && ctx.peerPlayer.name) || 'Player',
                    isHost: false,
                    slot: nextSlot,
                    stage: 0,
                    altitude: 0,
                    hearts: MAX_HEARTS,
                    burning: false,
                    done: false,
                    left: false
                };
                mpState.playerOrder.push(senderId);
            }
            const p = mpState.players[senderId];
            p.stage = Number(payload.stage) || 0;
            p.altitude = Number(payload.altitude) || 0;
            if (Number.isFinite(payload.hearts)) p.hearts = payload.hearts;
            p.burning = Boolean(payload.burning);
            p.done = Boolean(payload.done);
            mpSyncPeerRockets();
            if (payload.mishap) {
                window.OrbitalVisuals?.triggerPeerMishap?.(senderId, payload.mishap);
                Sound.mishap(payload.mishap);
                const msg = payload.mishap === 'explode'
                    ? `💥 ${p.name} exploded!`
                    : (payload.mishap === 'small-explode'
                        ? `🔥 ${p.name} blew a thruster!`
                        : (payload.mishap === 'misfire'
                            ? `💨 ${p.name} had an engine misfire!`
                            : `📉 ${p.name} is falling!`));
                showStageCallout(msg);
            }
            if (type === 'versus_lock') {
                const pIdx = Number(payload.promptIdx);
                if (Number.isInteger(pIdx) && pIdx >= 0) {
                    if (!mpState.versusLocks[pIdx]) mpState.versusLocks[pIdx] = {};
                    mpState.versusLocks[pIdx][senderId] = {
                        altitude: p.altitude,
                        hearts: p.hearts,
                        stalled: Boolean(payload.stalled),
                        done: p.done
                    };
                    if (promptResolved && pIdx === promptIdx && burnFlightStatus && hearts > 0) {
                        const { lockedCount, totalCount } = mpGetVersusLockCounts(pIdx);
                        burnFlightStatus.textContent = `Waiting for rivals (${lockedCount}/${totalCount})…`;
                    }
                    if (mpState.isHost) {
                        mpMaybeAdvanceVersusRound(pIdx, false);
                    }
                }
            }
            mpRefreshStandings();
            mpCheckFinish();
            return;
        }

        if (type === 'versus_next' && mpState.mode === 'versus') {
            const nextIdx = Number(payload.nextIdx);
            if (Number.isInteger(nextIdx) && nextIdx >= 0) {
                mpApplyVersusNext(nextIdx);
            }
            return;
        }

        if (type === 'burn_update') {
            if (!mpState.players[senderId]) {
                const nextSlot = Math.min(3, mpState.playerOrder.length);
                mpState.players[senderId] = {
                    id: senderId,
                    name: (ctx && ctx.peerPlayer && ctx.peerPlayer.name) || 'Player',
                    isHost: false,
                    slot: nextSlot,
                    stage: 0,
                    altitude: 0,
                    burning: false,
                    done: false,
                    left: false
                };
                mpState.playerOrder.push(senderId);
            }
            const p = mpState.players[senderId];
            p.stage = Number(payload.stage) || 0;
            p.altitude = Number(payload.altitude) || 0;
            if (Number.isFinite(payload.hearts)) p.hearts = payload.hearts;
            p.burning = Boolean(payload.burning);
            p.done = Boolean(payload.done);
            mpSyncPeerRockets();
            if (payload.mishap && mpState.mode === 'versus') {
                window.OrbitalVisuals?.triggerPeerMishap?.(senderId, payload.mishap);
                Sound.mishap(payload.mishap);
                const msg = payload.mishap === 'explode'
                    ? `💥 ${p.name} exploded!`
                    : (payload.mishap === 'small-explode'
                        ? `🔥 ${p.name} blew a thruster!`
                        : (payload.mishap === 'misfire'
                            ? `💨 ${p.name} had an engine misfire!`
                            : `📉 ${p.name} is falling!`));
                showStageCallout(msg);
            }
            mpRefreshStandings();
            mpCheckFinish();
            return;
        }

        if (type === 'coop_vote' && mpState.mode === 'coop') {
            const pIdx = Number(payload.promptIdx);
            if (!Number.isInteger(pIdx) || pIdx < 0 || pIdx >= DAILY_COUNT || !payload.vote) return;
            if (!mpState.coopVotes[pIdx]) mpState.coopVotes[pIdx] = {};
            mpState.coopVotes[pIdx][senderId] = payload.vote;
            mpRefreshStandings();
            if (mpState.isHost) {
                mpMaybeResolveCoopRound(pIdx, false);
            }
            return;
        }

        if (type === 'coop_resolve' && mpState.mode === 'coop') {
            const pIdx = Number(payload.promptIdx);
            if (!Number.isInteger(pIdx) || pIdx < 0 || pIdx >= DAILY_COUNT) return;
            if (mpState.coopResolved[pIdx]) return;
            mpApplyCoopResolution(payload);
            return;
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
        mpSyncPeerRockets();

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
        if (mpState.isHost && !mpState.finished) {
            if (mpState.mode === 'versus') {
                mpMaybeAdvanceVersusRound(promptIdx, false);
            } else if (mpState.mode === 'coop') {
                mpMaybeResolveCoopRound(promptIdx, false);
            }
        }
    }

    function mpExitMatch() {
        mpHideWheel();
        mpState.active = false;
        mpState.isHost = false;
        mpState.ctx = null;
        mpState.players = {};
        mpState.playerOrder = [];
        mpState.coopUsedByPrompt = [];
        mpState.coopVotes = [];
        mpState.coopResolved = [];
        mpState.versusLocks = {};
        mpState.versusAdvanced = {};
        mpState.finished = false;
        if (btnSkipBurn) {
            btnSkipBurn.disabled = false;
            btnSkipBurn.innerHTML = 'Skip Flight <kbd>Enter</kbd>';
        }
        window.OrbitalVisuals?.setPeerRockets?.([]);
        window.OrbitalVisuals?.setLocalRocketAccent?.(0);
        btnNextPrompt.disabled = false;
        resetTransientEffects();
        showStartScreen();
    }

    if (window.CGMP && typeof window.CGMP.register === 'function') {
        window.CGMP.register({
            id: 'orbitalion',
            name: 'Orbitalion',
            href: 'wordGames/orbitalion.html',
            mountTarget: '#launch-topbar .header-controls',
            maxPlayers: 4,
            modes: [
                {
                    id: 'versus',
                    label: '2-4P Rocket Race',
                    desc: 'Endless race (3 fuel cells)! Fly colored rockets live — stalls trigger misfires, falls, or explosions. Highest wins!'
                },
                {
                    id: 'coop',
                    label: '2-4P Shared Rocket (Wheel)',
                    desc: 'Share 1 rocket! Duplicate answers stack odds on the weighted luck wheel (e.g. 3 vs 1).'
                }
            ],
            isAssetsReady: () => promptsData.length > 0,
            onStart: mpStartMatch,
            onMessage: mpHandleMessage,
            onPeerLeave: mpHandlePeerLeave,
            onExit: mpExitMatch
        });
    }

    // ---------------- Interactive Space / Sky Events ----------------
    function isUiOverlayTarget(target) {
        if (!(target instanceof Element)) return false;
        return Boolean(target.closest(
            '.launch-topbar, .mission-deck, .flight-ruler-card, .modal-overlay, .mobile-drawer, .mobile-menu-drawer, #mobile-menu-drawer, button, input, a, textarea, select, label'
        ));
    }

    function getCanvasCoords(e) {
        if (!spaceCanvas) return { x: e.clientX, y: e.clientY };
        const rect = spaceCanvas.getBoundingClientRect();
        return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    function getCurrentDisplayAlt() {
        return lastHudAlt >= 0 ? lastHudAlt : totalAlt;
    }

    document.addEventListener('pointermove', (e) => {
        if (!window.OrbitalEvents || typeof window.OrbitalEvents.hitTest !== 'function') return;
        if (isAnyModalOpen() || isMobileMenuOpen() || isUiOverlayTarget(e.target)) {
            document.body.classList.remove('event-hover');
            return;
        }
        const { x, y } = getCanvasCoords(e);
        const hit = Boolean(window.OrbitalEvents.hitTest(x, y, getCurrentDisplayAlt()));
        document.body.classList.toggle('event-hover', hit);
    });

    document.addEventListener('click', (e) => {
        if (!window.OrbitalEvents || typeof window.OrbitalEvents.handleClick !== 'function') return;
        if (isAnyModalOpen() || isMobileMenuOpen() || isUiOverlayTarget(e.target)) return;
        const { x, y } = getCanvasCoords(e);
        const result = window.OrbitalEvents.handleClick(x, y, getCurrentDisplayAlt());
        if (!result) return;

        Sound.spaceEvent(result.kind);
        const bonus = Math.max(0, Number(result.bonusKm) || 0);
        if (runActive && !runFinished && !mpState.active && bonus > 0) {
            totalAlt += bonus;
            if (window.OrbitalVisuals && window.OrbitalVisuals.isBurning()) {
                burnTargetAlt += bonus;
            }
            if (window.OrbitalVisuals && typeof window.OrbitalVisuals.nudgeAltitude === 'function') {
                window.OrbitalVisuals.nudgeAltitude(totalAlt, 0.55);
            } else {
                updateTelemetryHud(totalAlt);
            }
            if (totalAlt > stats.bestAlt) {
                stats.bestAlt = totalAlt;
                isNewRecordThisRun = true;
                triggerAnimClass(statBestAlt, 'is-pop', 420);
            }
            unlockAchievements({ totalAlt, rarity: 0, flawlessDaily: false });
            persistProgress();
            renderHeaderStats();
            showStageCallout(`${result.label} +${bonus} km`);
        } else {
            showStageCallout(result.label);
        }
    });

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
            const endlessUrls = [
                '../data/orbitalion_prompts.json',
                '../data/orbitalion_prompts_v2.json'
            ];
            const dailyUrl = '../data/orbitalion_daily_prompts.json';

            const [endlessSettled, dailyResult] = await Promise.all([
                Promise.allSettled(
                    endlessUrls.map(u => fetch(u).then(r => {
                        if (!r.ok) throw new Error(`HTTP ${r.status}`);
                        return r.json();
                    }))
                ),
                fetch(dailyUrl, { cache: 'no-cache' })
                    .then(r => (r.ok ? r.json() : null))
                    .catch(() => null)
            ]);

            const seenIds = new Set();
            const merged = [];
            for (const s of endlessSettled) {
                if (s.status !== 'fulfilled' || !Array.isArray(s.value)) continue;
                for (const p of s.value) {
                    if (!isValidPrompt(p) || seenIds.has(p.id)) continue;
                    seenIds.add(p.id);
                    merged.push(p);
                }
            }

            if (dailyResult) {
                const parsedDaily = parseDailyDataset(dailyResult);
                dailySchedule = parsedDaily.schedule;
                dailyPromptsData = parsedDaily.pool;
            }

            if (!merged.length && !dailyPromptsData.length) throw new Error('No prompt datasets loaded');
            promptsData = merged;
            showStartScreen();
        } catch (err) {
            startDesc.textContent = 'Unable to load launch prompts dataset. Please refresh or check local server.';
            btnStartLaunch.disabled = true;
        }
    }

    init();
})();
