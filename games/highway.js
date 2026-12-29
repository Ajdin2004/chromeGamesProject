'use strict';

// ============================================================
//  HIGHWAY RACER · OVERDRIVE
//  60fps delta-time arcade racer with smooth banking, Nitro,
//  Slipstream drafting, Near-Miss combos, signal-blinking
//  traffic, 4 dynamic zones, pickups, and mobile-first UX.
// ============================================================

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// HUD & Overlay Elements
const scoreSpan = document.getElementById('scoreDisplay');
const highSpan = document.getElementById('highDisplay');
const currencySpan = document.getElementById('currencyDisplay');
const shopCurrencySpan = document.getElementById('shopCurrency');
const trafficModeBtn = document.getElementById('trafficModeBtn');
const trafficModeLabel = document.getElementById('trafficModeLabel');
const zonePill = document.getElementById('zonePill');
const streakPill = document.getElementById('streakPill');
const streakSpan = document.getElementById('streakDisplay');
const touchLayer = document.getElementById('touchLayer');
const tNitroBtn = document.getElementById('tNitro');

const startOverlay = document.getElementById('startOverlay');
const gameOverOverlay = document.getElementById('gameOverOverlay');
const mobileMenuOverlay = document.getElementById('mobileMenuOverlay');
const shopOverlay = document.getElementById('shopOverlay');
const pauseOverlay = document.getElementById('pauseOverlay');
const helpOverlay = document.getElementById('helpOverlay');

const shopList = document.getElementById('shopList');
const upgradeList = document.getElementById('upgradeList');
const achList = document.getElementById('achList');

// ----- THEME & SHELL SYNC -----
let theme = window.CG ? window.CG.getTheme() : {
    bg: 'stars', mode: 'dark', isLight: false, accent: '#e4572e',
    bg0: '#080d18', bg1: '#101827', bg2: '#172235',
    ink: '#eef3f8', inkMuted: '#a2afc0', line: '#2d405b', motion: 'on'
};

function motionOn() {
    return !theme || theme.motion === 'on';
}

function isMuted() {
    return window.CG ? window.CG.isMuted() : false;
}

function playSfx(name, opts) {
    if (window.CG) window.CG.sfx(name, opts);
}

// ----- MULTIPLAYER STATE (declared before any boot calls to avoid TDZ) -----
const MP_GHOST_COLORS = ['#38bdf8', '#f59e0b', '#e879f9', '#4ade80'];
const mpHighway = {
    mode: '1v1',
    rng: null,
    localId: 'local',
    playerCount: 1,
    players: {},
    coopTargetM: 5000,
    sendTimer: 0,
    ended: false
};

function mpIsActive() {
    return Boolean(window.CGMP && CGMP.isActive());
}

function mpRand() {
    return (mpIsActive() && mpHighway.rng) ? mpHighway.rng() : Math.random();
}

// ----- STORAGE HELPERS (Preserving highway_highscore & garage keys) -----
function safeGetStorage(key, fallback = null) {
    try { return localStorage.getItem(key); } catch (e) { return fallback; }
}
function safeSetStorage(key, value) {
    try { localStorage.setItem(key, String(value)); } catch (e) { /* ignore */ }
}
function safeGetJson(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        return raw ? (JSON.parse(raw) || fallback) : fallback;
    } catch (e) { return fallback; }
}

// ----- MATH & COLOR HELPERS -----
function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
function lerp(a, b, t) { return a + (b - a) * t; }

function hexToRgb(hex) {
    const h = hex.replace('#', '');
    return [
        parseInt(h.slice(0, 2), 16) || 0,
        parseInt(h.slice(2, 4), 16) || 0,
        parseInt(h.slice(4, 6), 16) || 0
    ];
}

function lerpColor(hexA, hexB, t) {
    const a = hexToRgb(hexA);
    const b = hexToRgb(hexB);
    const r = Math.round(lerp(a[0], b[0], t));
    const g = Math.round(lerp(a[1], b[1], t));
    const bl = Math.round(lerp(a[2], b[2], t));
    return `rgb(${r},${g},${bl})`;
}

// ----- WEB AUDIO ENGINE -----
let audioCtx = null;
let masterGain = null;
let engineOsc1 = null;
let engineOsc2 = null;
let engineSub = null;
let engineFilter = null;
let engineGain = null;
let nitroNoise = null;
let nitroFilter = null;
let nitroGain = null;
let sharedNoiseBuf = null;

let gameVolume = parseFloat(safeGetStorage('highway_volume'));
if (Number.isNaN(gameVolume)) gameVolume = 0.8;

function getNoiseBuffer() {
    if (!audioCtx) return null;
    if (sharedNoiseBuf && sharedNoiseBuf.sampleRate === audioCtx.sampleRate) return sharedNoiseBuf;
    try {
        const len = Math.floor(audioCtx.sampleRate * 1.2);
        const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        sharedNoiseBuf = buf;
        return buf;
    } catch (e) { return null; }
}

function syncMasterVolume() {
    if (!masterGain || !audioCtx) return;
    const cgVol = window.CG ? window.CG.getVolume() : 1;
    const active = !isMuted() && !paused && gameState === STATE_PLAYING && cgVol > 0;
    const target = active ? Math.min(0.30, gameVolume * 0.30) : 0;
    try {
        masterGain.gain.setTargetAtTime(target, audioCtx.currentTime, 0.04);
    } catch (e) { /* ignore */ }
}

function initAudio() {
    if (isMuted() || (window.CG && window.CG.getVolume() <= 0)) return;
    if (!audioCtx) {
        if (window.CG && window.CG.audio) {
            audioCtx = window.CG.audio.getContext();
            masterGain = window.CG.audio.createGain(Math.min(0.30, gameVolume * 0.30));
        } else {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return;
            audioCtx = new AC();
            masterGain = audioCtx.createGain();
            masterGain.gain.setValueAtTime(Math.min(0.30, gameVolume * 0.30), audioCtx.currentTime);
            masterGain.connect(audioCtx.destination);
        }
        if (!audioCtx || !masterGain) return;
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
    }
    if (gameState === STATE_PLAYING && !paused) startEngineSound();
    syncMasterVolume();
}

function startEngineSound() {
    if (isMuted() || !audioCtx || !masterGain) return;
    if (engineOsc1) {
        syncMasterVolume();
        return;
    }
    try {
        const now = audioCtx.currentTime;
        engineGain = audioCtx.createGain();
        engineGain.gain.setValueAtTime(0.0001, now);
        engineGain.gain.linearRampToValueAtTime(0.065, now + 0.08);

        engineFilter = audioCtx.createBiquadFilter();
        engineFilter.type = 'lowpass';
        engineFilter.frequency.setValueAtTime(360, now);
        engineFilter.Q.setValueAtTime(1.8, now);

        engineOsc1 = audioCtx.createOscillator();
        engineOsc1.type = 'sawtooth';
        engineOsc1.frequency.setValueAtTime(52, now);

        engineOsc2 = audioCtx.createOscillator();
        engineOsc2.type = 'triangle';
        engineOsc2.frequency.setValueAtTime(104, now);

        engineSub = audioCtx.createOscillator();
        engineSub.type = 'sine';
        engineSub.frequency.setValueAtTime(26, now);

        const subGain = audioCtx.createGain();
        subGain.gain.setValueAtTime(0.45, now);

        engineOsc1.connect(engineFilter);
        engineOsc2.connect(engineFilter);
        engineSub.connect(subGain);
        subGain.connect(engineFilter);
        engineFilter.connect(engineGain);
        engineGain.connect(masterGain);

        engineOsc1.start(now);
        engineOsc2.start(now);
        engineSub.start(now);

        // Continuous nitro/wind rush layer (quiet unless boosting or slipstreaming)
        const nBuf = getNoiseBuffer();
        if (nBuf) {
            nitroNoise = audioCtx.createBufferSource();
            nitroNoise.buffer = nBuf;
            nitroNoise.loop = true;

            nitroFilter = audioCtx.createBiquadFilter();
            nitroFilter.type = 'bandpass';
            nitroFilter.frequency.setValueAtTime(750, now);
            nitroFilter.Q.setValueAtTime(1.4, now);

            nitroGain = audioCtx.createGain();
            nitroGain.gain.setValueAtTime(0.0001, now);

            nitroNoise.connect(nitroFilter);
            nitroFilter.connect(nitroGain);
            nitroGain.connect(masterGain);
            nitroNoise.start(now);
        }
        syncMasterVolume();
    } catch (e) { /* ignore */ }
}

function updateEngineAudio(speed, rpm, gear, boosting, drafting) {
    if (isMuted() || !audioCtx || !engineOsc1 || !engineGain) return;
    try {
        const now = audioCtx.currentTime;
        const rpmNorm = clamp(rpm / 9000, 0, 1);
        const baseFreq = 38 + rpmNorm * (78 + gear * 12) + (boosting ? 26 : 0);
        engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.04);
        engineOsc2.frequency.setTargetAtTime(baseFreq * 2.01, now, 0.04);
        if (engineSub) engineSub.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.04);

        const cutoff = 280 + rpmNorm * 1450 + (boosting ? 900 : 0);
        engineFilter.frequency.setTargetAtTime(cutoff, now, 0.05);

        const loadGain = 0.045 + rpmNorm * 0.03 + (boosting ? 0.025 : 0);
        engineGain.gain.setTargetAtTime(loadGain, now, 0.05);

        if (nitroGain && nitroFilter) {
            const rushTarget = boosting ? 0.14 : (drafting > 0.15 ? 0.045 * drafting : 0.0001);
            const rushFreq = boosting ? 1250 + rpmNorm * 650 : 620 + drafting * 520;
            nitroGain.gain.setTargetAtTime(rushTarget, now, 0.06);
            nitroFilter.frequency.setTargetAtTime(rushFreq, now, 0.06);
        }
    } catch (e) { /* ignore */ }
}

function stopEngineSound() {
    if (!audioCtx) return;
    const g = engineGain;
    const o1 = engineOsc1;
    const o2 = engineOsc2;
    const sub = engineSub;
    const nn = nitroNoise;
    const ng = nitroGain;
    engineOsc1 = null;
    engineOsc2 = null;
    engineSub = null;
    engineGain = null;
    engineFilter = null;
    nitroNoise = null;
    nitroFilter = null;
    nitroGain = null;

    const now = audioCtx.currentTime;
    try { if (g) g.gain.setTargetAtTime(0.0001, now, 0.04); } catch (e) {}
    try { if (ng) ng.gain.setTargetAtTime(0.0001, now, 0.04); } catch (e) {}
    setTimeout(() => {
        try { if (o1) o1.stop(); } catch (e) {}
        try { if (o2) o2.stop(); } catch (e) {}
        try { if (sub) sub.stop(); } catch (e) {}
        try { if (nn) nn.stop(); } catch (e) {}
    }, 110);
}

const Sound = {
    nearMiss(comboStep, isRazor) {
        if (window.CG) window.CG.sfx('combo', { step: clamp(comboStep, 0, 9) });
        if (isMuted() || !audioCtx || !masterGain) return;
        const buf = getNoiseBuffer();
        if (!buf) return;
        try {
            const now = audioCtx.currentTime;
            const src = audioCtx.createBufferSource();
            src.buffer = buf;
            const filter = audioCtx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(isRazor ? 2400 : 1700, now);
            filter.frequency.exponentialRampToValueAtTime(340, now + 0.19);
            filter.Q.setValueAtTime(2.0, now);
            const g = audioCtx.createGain();
            g.gain.setValueAtTime(0.0001, now);
            g.gain.linearRampToValueAtTime(isRazor ? 0.24 : 0.17, now + 0.03);
            g.gain.exponentialRampToValueAtTime(0.0001, now + 0.20);
            src.connect(filter);
            filter.connect(g);
            g.connect(masterGain);
            src.start(now);
            src.stop(now + 0.22);
        } catch (e) { /* ignore */ }
    },
    nitroIgnite() {
        if (isMuted() || !audioCtx || !masterGain) return;
        try {
            const now = audioCtx.currentTime;
            const osc = audioCtx.createOscillator();
            const g = audioCtx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(160, now);
            osc.frequency.exponentialRampToValueAtTime(640, now + 0.18);
            g.gain.setValueAtTime(0.0001, now);
            g.gain.linearRampToValueAtTime(0.11, now + 0.02);
            g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
            osc.connect(g);
            g.connect(masterGain);
            osc.start(now);
            osc.stop(now + 0.24);
        } catch (e) { /* ignore */ }
    },
    slingshot() {
        playSfx('score');
    },
    tireScreech() {
        if (isMuted() || !audioCtx || !masterGain) return;
        const buf = getNoiseBuffer();
        if (!buf) return;
        try {
            const now = audioCtx.currentTime;
            const src = audioCtx.createBufferSource();
            src.buffer = buf;
            const filter = audioCtx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(2200, now);
            filter.frequency.exponentialRampToValueAtTime(1500, now + 0.14);
            filter.Q.setValueAtTime(8.0, now);
            const g = audioCtx.createGain();
            g.gain.setValueAtTime(0.0001, now);
            g.gain.linearRampToValueAtTime(0.075, now + 0.015);
            g.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
            src.connect(filter);
            filter.connect(g);
            g.connect(masterGain);
            src.start(now);
            src.stop(now + 0.16);
        } catch (e) { /* ignore */ }
    },
    scrape() {
        playSfx('hit', { cooldown: 140 });
    },
    shieldBreak() {
        playSfx('hit');
        playSfx('explosion');
    },
    crash() {
        stopEngineSound();
        playSfx('explosion');
        setTimeout(() => playSfx('fail'), 130);
    },
    honk() {
        if (isMuted() || !audioCtx || !masterGain) return;
        try {
            const now = audioCtx.currentTime;
            const o1 = audioCtx.createOscillator();
            const o2 = audioCtx.createOscillator();
            const g = audioCtx.createGain();
            o1.type = 'sawtooth';
            o2.type = 'sawtooth';
            o1.frequency.setValueAtTime(415, now);
            o2.frequency.setValueAtTime(518, now);
            g.gain.setValueAtTime(0.0001, now);
            g.gain.linearRampToValueAtTime(0.10, now + 0.01);
            g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
            o1.connect(g);
            o2.connect(g);
            g.connect(masterGain);
            o1.start(now);
            o2.start(now);
            o1.stop(now + 0.26);
            o2.stop(now + 0.26);
        } catch (e) { /* ignore */ }
    },
    stageUp() {
        playSfx('levelup');
    },
    powerup() { playSfx('powerup'); },
    coin() { playSfx('pop'); }
};

// ----- PROGRESSION, GARAGE & ACHIEVEMENTS -----
const VEHICLES = [
    { id: 'default', name: 'Cyber GT', color: '#0ea5e9', stripe: '#e0f2fe', trim: '#38bdf8', price: 0 },
    { id: 'lava', name: 'Apex Rosso', color: '#ef4444', stripe: '#fde047', trim: '#fb7185', price: 150 },
    { id: 'gold', name: 'Solaris V12', color: '#eab308', stripe: '#1e293b', trim: '#fef08a', price: 300 },
    { id: 'neon', name: 'Phantom Violet', color: '#9333ea', stripe: '#22d3ee', trim: '#c084fc', price: 450 },
    { id: 'emerald', name: 'Viper Emerald', color: '#16a34a', stripe: '#f8fafc', trim: '#4ade80', price: 600 },
    { id: 'ice', name: 'Glacier RS', color: '#e2e8f0', stripe: '#0284c7', trim: '#38bdf8', price: 800 }
];

const ENGINE_UPGRADES = [
    { level: 1, name: 'Stock Turbo I4', price: 0, accelMult: 1.0, topBonus: 0 },
    { level: 2, name: 'Twin-Scroll Turbo', price: 200, accelMult: 1.15, topBonus: 12 },
    { level: 3, name: 'V6 Bi-Turbo Core', price: 450, accelMult: 1.32, topBonus: 24 },
    { level: 4, name: 'Supercharged V8', price: 750, accelMult: 1.50, topBonus: 36 },
    { level: 5, name: 'Hyper-Car V12', price: 1200, accelMult: 1.72, topBonus: 48 }
];

const GEARBOX_UPGRADES = [
    { level: 1, name: '5-Speed Sport Box', maxGears: 5, topBonus: 0, price: 0 },
    { level: 2, name: '6-Speed Close-Ratio', maxGears: 6, topBonus: 10, price: 300 },
    { level: 3, name: '7-Speed Dual-Clutch', maxGears: 7, topBonus: 22, price: 600 },
    { level: 4, name: '8-Speed Sequential GT', maxGears: 8, topBonus: 34, price: 1000 }
];

const REV_UPGRADES = [
    { level: 1, name: 'Street Grip Chassis', steerMult: 1.0, price: 0 },
    { level: 2, name: 'Sport Coilovers', steerMult: 1.12, price: 250 },
    { level: 3, name: 'Track Aero Package', steerMult: 1.24, price: 550 },
    { level: 4, name: 'GT3 Active Downforce', steerMult: 1.38, price: 950 }
];

const NITRO_UPGRADES = [
    { level: 1, name: 'Stock N2O Cell', drainRate: 28, rechargeRate: 5.0, boostBonus: 72, price: 0 },
    { level: 2, name: 'Dual-Stage Cryo Nitro', drainRate: 22, rechargeRate: 6.5, boostBonus: 84, price: 350 },
    { level: 3, name: 'Plasma Overdrive Core', drainRate: 17, rechargeRate: 8.5, boostBonus: 98, price: 700 }
];

let currency = Math.max(0, parseInt(safeGetStorage('highway_currency'), 10) || 0);
let ownedVehicles = safeGetJson('highway_owned', ['default']);
if (!Array.isArray(ownedVehicles) || !ownedVehicles.length) ownedVehicles = ['default'];
if (!ownedVehicles.includes('default')) ownedVehicles.push('default');
let equippedVehicle = safeGetStorage('highway_equipped') || 'default';
if (!ownedVehicles.includes(equippedVehicle)) equippedVehicle = 'default';
let engineLevel = clamp(parseInt(safeGetStorage('highway_engine_level'), 10) || 1, 1, ENGINE_UPGRADES.length);
let gearboxLevel = clamp(parseInt(safeGetStorage('highway_gearbox_level'), 10) || 1, 1, GEARBOX_UPGRADES.length);
let revLimitLevel = clamp(parseInt(safeGetStorage('highway_rev_level'), 10) || 1, 1, REV_UPGRADES.length);
let nitroUpgradeLevel = clamp(parseInt(safeGetStorage('highway_nitro_level'), 10) || 1, 1, NITRO_UPGRADES.length);

let highScore = Math.max(0, parseInt(safeGetStorage('highway_highscore'), 10) || 0);
let highScoreDirty = false;
let unlockedAchievements = safeGetJson('highway_achievements', []);
if (!Array.isArray(unlockedAchievements)) unlockedAchievements = [];

const ACHIEVEMENTS = {
    firstDrive: { name: 'First Drive', desc: 'Score 500 in one run', unlocked: false, check: () => score >= 500 },
    speedster: { name: 'Speedster', desc: 'Score 2,500 in one run', unlocked: false, check: () => score >= 2500 },
    proRacer: { name: 'Pro Racer', desc: 'Score 7,500 in one run', unlocked: false, check: () => score >= 7500 },
    nearMissKing: { name: 'Razor Reflexes', desc: 'Hit a 5x Near-Miss Combo', unlocked: false, check: () => runBestCombo >= 5 },
    zoneExplorer: { name: 'Horizon Chaser', desc: 'Reach Rainstorm Sprint', unlocked: false, check: () => currentStageIdx >= 3 },
    speedDemon: { name: 'Mach Asphalt', desc: 'Exceed 250 MPH', unlocked: false, check: () => runTopSpeed >= 250 },
    collector: { name: 'Collector', desc: 'Own 3 vehicles', unlocked: false, check: () => ownedVehicles.length >= 3 },
    rich: { name: 'High Roller', desc: 'Hold 1,000 coins', unlocked: false, check: () => currency >= 1000 }
};

function flushHighScore() {
    if (!mpIsActive() && highScoreDirty) {
        safeSetStorage('highway_highscore', String(Math.max(0, Math.floor(highScore))));
        highScoreDirty = false;
    }
}

function saveData() {
    if (!mpIsActive()) {
        safeSetStorage('highway_currency', currency);
        safeSetStorage('highway_owned', JSON.stringify(ownedVehicles));
        safeSetStorage('highway_equipped', equippedVehicle);
        safeSetStorage('highway_engine_level', engineLevel);
        safeSetStorage('highway_gearbox_level', gearboxLevel);
        safeSetStorage('highway_rev_level', revLimitLevel);
        safeSetStorage('highway_nitro_level', nitroUpgradeLevel);
        flushHighScore();
    }
    if (currencySpan) currencySpan.textContent = String(currency);
    if (shopCurrencySpan) shopCurrencySpan.textContent = String(currency);
    const menuCoins = document.getElementById('menuCoins');
    if (menuCoins) menuCoins.textContent = String(currency);
}

function checkAchievements() {
    if (mpIsActive()) return;
    let changed = false;
    for (const [key, ach] of Object.entries(ACHIEVEMENTS)) {
        if (!ach.unlocked && ach.check()) {
            ach.unlocked = true;
            if (!unlockedAchievements.includes(key)) unlockedAchievements.push(key);
            changed = true;
            if (window.CG) window.CG.toast(`${ach.name}: ${ach.desc}`, 'fa-trophy');
        }
    }
    if (changed) safeSetStorage('highway_achievements', JSON.stringify(unlockedAchievements));
}

// ----- DYNAMIC ZONES / ROAD STAGES -----
const ZONES = [
    {
        id: 'sunset',
        short: 'Sunset',
        name: 'Golden Sunset Highway',
        shoulderBg: '#2e1d2b',
        shoulderFar: '#4c2635',
        horizonGlow: 'rgba(251, 146, 60, 0.24)',
        asphalt: '#1e202c',
        asphaltEdge: '#2b2838',
        railAccent: '#f97316',
        dashColor: 'rgba(255, 241, 214, 0.34)',
        headlightAlpha: 0.14,
        streetlights: false,
        rain: false,
        trafficMult: 1.0
    },
    {
        id: 'neon',
        short: 'Midnight',
        name: 'Neon Midnight Expressway',
        shoulderBg: '#090d1e',
        shoulderFar: '#111833',
        horizonGlow: 'rgba(168, 85, 247, 0.20)',
        asphalt: '#111728',
        asphaltEdge: '#1a233d',
        railAccent: '#38bdf8',
        dashColor: 'rgba(186, 230, 253, 0.34)',
        headlightAlpha: 0.24,
        streetlights: true,
        rain: false,
        trafficMult: 1.16
    },
    {
        id: 'canyon',
        short: 'Canyon',
        name: 'Canyon Overpass',
        shoulderBg: '#2b1512',
        shoulderFar: '#5c281c',
        horizonGlow: 'rgba(245, 158, 11, 0.18)',
        asphalt: '#25262e',
        asphaltEdge: '#36343c',
        railAccent: '#facc15',
        dashColor: 'rgba(254, 249, 195, 0.36)',
        headlightAlpha: 0.14,
        streetlights: false,
        rain: false,
        trafficMult: 1.28
    },
    {
        id: 'storm',
        short: 'Storm',
        name: 'Rainstorm Sprint',
        shoulderBg: '#0c151d',
        shoulderFar: '#162532',
        horizonGlow: 'rgba(56, 189, 248, 0.16)',
        asphalt: '#131b26',
        asphaltEdge: '#1c2a3a',
        railAccent: '#22d3ee',
        dashColor: 'rgba(224, 242, 254, 0.30)',
        headlightAlpha: 0.28,
        streetlights: true,
        rain: true,
        trafficMult: 1.40
    }
];

const STAGE_LENGTH_M = 1150;

// ----- LOGICAL WORLD & CANVAS SCALING -----
const ROAD_W = 368;
const ASPHALT_LEFT = 18;
const ASPHALT_RIGHT = 350;
const LANES = [59.5, 142.5, 225.5, 308.5];
const PLAYER_W = 38;
const PLAYER_H = 72;

let VIEW_W = 400;
let VIEW_H = 680;
let ROAD_X = 16;
let baseScale = 1;
let dpr = 1;
let isTouchLayout = false;

function resizeCanvas() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (vw <= 0 || vh <= 0) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    isTouchLayout = window.matchMedia('(pointer: coarse)').matches || vw <= 780;

    const minWorldW = 396;
    const minWorldH = 680;
    baseScale = Math.min(vw / minWorldW, vh / minWorldH);
    VIEW_W = vw / baseScale;
    VIEW_H = vh / baseScale;
    ROAD_X = (VIEW_W - ROAD_W) / 2;

    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    canvas.style.width = `${vw}px`;
    canvas.style.height = `${vh}px`;

    if (player) {
        player.baseY = VIEW_H - (isTouchLayout ? 170 : 140);
        if (gameState !== STATE_PLAYING) player.y = player.baseY;
    }
}

// ----- TRAFFIC ARCHETYPES -----
const TRAFFIC_TYPES = [
    { kind: 'compact', w: 34, h: 60, minMph: 62, maxMph: 84, weight: 28, canMerge: true, colors: ['#ef4444', '#38bdf8', '#84cc16', '#facc15', '#f8fafc', '#fb923c'] },
    { kind: 'sedan',   w: 38, h: 72, minMph: 70, maxMph: 95, weight: 32, canMerge: true, colors: ['#94a3b8', '#3b82f6', '#e11d48', '#10b981', '#e2e8f0', '#6366f1'] },
    { kind: 'suv',     w: 42, h: 80, minMph: 64, maxMph: 86, weight: 16, canMerge: true, colors: ['#475569', '#d97706', '#0f766e', '#cbd5e1', '#7c3aed'] },
    { kind: 'muscle',  w: 40, h: 76, minMph: 90, maxMph: 120, weight: 14, canMerge: true, colors: ['#f43f5e', '#f59e0b', '#a855f7', '#06b6d4', '#22c55e'] },
    { kind: 'semi',    w: 46, h: 138, minMph: 54, maxMph: 68, weight: 10, canMerge: false, colors: ['#64748b', '#475569', '#334155', '#52525b'] }
];

const PICKUP_DEFS = [
    { type: 'shield', color: '#38bdf8', glow: 'rgba(56,189,248,0.4)', icon: 'SHD', label: 'SHIELD', duration: 0 },
    { type: 'nitro',  color: '#fb923c', glow: 'rgba(251,146,60,0.4)', icon: 'N2O', label: 'NITRO CELL', duration: 0 },
    { type: 'double', color: '#22c55e', glow: 'rgba(34,197,94,0.4)',  icon: '2X',  label: '2X SCORE', duration: 10 },
    { type: 'magnet', color: '#a855f7', glow: 'rgba(168,85,247,0.4)', icon: 'MAG', label: 'MAGNET', duration: 10 }
];

// ----- GAME STATE -----
const STATE_START = 0;
const STATE_PLAYING = 1;
const STATE_GAMEOVER = 2;

let gameState = STATE_START;
let paused = false;
let twoWayMode = false;

let player = {
    x: LANES[2],
    y: 520,
    baseY: 520,
    vx: 0,
    angle: 0,
    invulnTimer: 0,
    shieldPulse: 0
};

let speedMph = 85;
let currentGear = 1;
let currentRpm = 2200;
let nitro = 65;
let nitroActive = false;
let nitroFreeTimer = 0;
let slingshotTimer = 0;
let slipstreamCharge = 0;
let slipstreamTarget = null;

let activeShield = false;
let doubleScoreTimer = 0;
let magnetTimer = 0;

let comboCount = 0;
let comboTimer = 0;
let comboMaxTime = 3.5;

let score = 0;
let distanceM = 0;
let roadScroll = 0;
let sceneryScroll = 0;
let farScroll = 0;

let currentStageIdx = 0;
let prevStageIdx = 0;
let stageBlend = 1;
let stageLap = 1;
let stageBanner = null;
let lightningAlpha = 0;
let nextLightningIn = 6;

let camZoom = 1.0;
let nitroKick = 0;
let shakeMag = 0;
let honkFlashTimer = 0;
let screechCooldown = 0;
let wallScrapeCooldown = 0;

// Run stats for Game Over summary
let runNearMisses = 0;
let runBestCombo = 0;
let runTopSpeed = 0;
let runCoinsEarned = 0;
let runBeatHighScore = false;

// Entities
let traffic = [];
let roadCoins = [];
let pickups = [];
let particles = [];
let skidMarks = [];
let floatPopups = [];
let rainDrops = [];
let speedLines = [];
let sceneryProps = [];

// Spawner timers
let trafficSpawnTimer = 0.7;
let coinSpawnTimer = 2.6;
let pickupSpawnTimer = 6.5;
let achCheckTimer = 0;

// Input state
const keys = {
    left: false,
    right: false,
    gas: false,
    brake: false,
    nitro: false
};
let touchDragActive = false;
let touchTargetRoadX = null;

// ----- SCENERY & WEATHER INIT -----
function initAmbientPools() {
    rainDrops = [];
    for (let i = 0; i < 65; i++) {
        rainDrops.push({
            x: Math.random(),
            y: Math.random(),
            len: 14 + Math.random() * 18,
            spd: 580 + Math.random() * 260
        });
    }
    speedLines = [];
    for (let i = 0; i < 24; i++) {
        speedLines.push({
            side: i % 2 === 0 ? -1 : 1,
            offset: Math.random() * 160,
            y: Math.random() * 900,
            len: 40 + Math.random() * 80,
            spd: 1.1 + Math.random() * 0.8
        });
    }
    sceneryProps = [];
    for (let i = 0; i < 18; i++) {
        sceneryProps.push({
            side: i % 2 === 0 ? -1 : 1,
            y: i * 95,
            offset: 28 + Math.random() * 120,
            seed: Math.random(),
            scale: 0.75 + Math.random() * 0.55
        });
    }
}

// ----- HELPERS FOR UPGRADES (Normalized in Multiplayer for Fair Racing) -----
function getEngineSpec() { return mpIsActive() ? (ENGINE_UPGRADES[1] || ENGINE_UPGRADES[0]) : (ENGINE_UPGRADES[engineLevel - 1] || ENGINE_UPGRADES[0]); }
function getGearboxSpec() { return mpIsActive() ? (GEARBOX_UPGRADES[1] || GEARBOX_UPGRADES[0]) : (GEARBOX_UPGRADES[gearboxLevel - 1] || GEARBOX_UPGRADES[0]); }
function getHandlingSpec() { return mpIsActive() ? (REV_UPGRADES[1] || REV_UPGRADES[0]) : (REV_UPGRADES[revLimitLevel - 1] || REV_UPGRADES[0]); }
function getNitroSpec() { return mpIsActive() ? (NITRO_UPGRADES[1] || NITRO_UPGRADES[0]) : (NITRO_UPGRADES[nitroUpgradeLevel - 1] || NITRO_UPGRADES[0]); }

function getActiveZone() { return ZONES[currentStageIdx % ZONES.length]; }
function getPrevZone() { return ZONES[prevStageIdx % ZONES.length]; }

function getBlendedZoneColors() {
    const a = getPrevZone();
    const b = getActiveZone();
    const t = clamp(stageBlend, 0, 1);
    return {
        shoulderBg: lerpColor(a.shoulderBg, b.shoulderBg, t),
        shoulderFar: lerpColor(a.shoulderFar, b.shoulderFar, t),
        asphalt: lerpColor(a.asphalt, b.asphalt, t),
        asphaltEdge: lerpColor(a.asphaltEdge, b.asphaltEdge, t),
        railAccent: lerpColor(a.railAccent, b.railAccent, t),
        headlightAlpha: lerp(a.headlightAlpha, b.headlightAlpha, t),
        rainAlpha: lerp(a.rain ? 1 : 0, b.rain ? 1 : 0, t),
        streetlightsAlpha: lerp(a.streetlights ? 1 : 0, b.streetlights ? 1 : 0, t)
    };
}

// ----- HUD & OVERLAY MANAGEMENT -----
function syncModeUI() {
    if (trafficModeLabel) trafficModeLabel.textContent = twoWayMode ? '2-Way 1.5x' : '1-Way';
    const menuModeLabel = document.getElementById('menuModeLabel');
    if (menuModeLabel) menuModeLabel.textContent = twoWayMode ? 'Mode: 2-Way' : 'Mode: 1-Way';
    const btn1 = document.getElementById('startModeOneWay');
    const btn2 = document.getElementById('startModeTwoWay');
    if (btn1) btn1.classList.toggle('active', !twoWayMode);
    if (btn2) btn2.classList.toggle('active', twoWayMode);
}

function syncSoundMenuUI() {
    const muted = isMuted();
    const icon = document.getElementById('menuSoundIcon');
    const lbl = document.getElementById('menuSoundLabel');
    if (icon) icon.className = muted ? 'fa-solid fa-volume-xmark' : 'fa-solid fa-volume-high';
    if (lbl) lbl.textContent = muted ? 'Sound Off' : 'Sound On';
}

function updateHUD() {
    if (scoreSpan) scoreSpan.textContent = Math.floor(score).toLocaleString();
    if (highSpan) highSpan.textContent = Math.floor(highScore).toLocaleString();
    if (currencySpan) currencySpan.textContent = String(currency);

    const z = getActiveZone();
    if (zonePill) zonePill.textContent = stageLap > 1 ? `${z.short} L${stageLap}` : z.short;
    const menuZone = document.getElementById('menuZone');
    if (menuZone) menuZone.textContent = z.name;

    if (streakPill && streakSpan) {
        if (comboCount >= 1 && comboTimer > 0) {
            streakPill.style.display = 'inline-flex';
            streakSpan.textContent = `x${Math.min(8, comboCount + 1)}`;
        } else {
            streakPill.style.display = 'none';
        }
    }

    if (tNitroBtn) {
        tNitroBtn.classList.toggle('ready', nitro >= 15 && !nitroActive);
        tNitroBtn.classList.toggle('boosting', nitroActive);
    }

    if (touchLayer) {
        touchLayer.classList.toggle('active-run', gameState === STATE_PLAYING && !paused && !anyModalOpen());
    }
}

function anyModalOpen() {
    return shopOverlay.classList.contains('open') ||
        pauseOverlay.classList.contains('open') ||
        helpOverlay.classList.contains('open') ||
        mobileMenuOverlay.classList.contains('open') ||
        startOverlay.classList.contains('open') ||
        gameOverOverlay.classList.contains('open');
}

function closeAllModals() {
    shopOverlay.classList.remove('open');
    pauseOverlay.classList.remove('open');
    helpOverlay.classList.remove('open');
    mobileMenuOverlay.classList.remove('open');
    const mb = document.getElementById('mobileMenuBtn');
    if (mb) mb.setAttribute('aria-expanded', 'false');
}

function setPaused(val, showDesktopModal = true) {
    if (gameState !== STATE_PLAYING && val) return;
    paused = Boolean(val);
    if (paused) clearInputs();
    if (paused && showDesktopModal && !mobileMenuOverlay.classList.contains('open') && !shopOverlay.classList.contains('open') && !helpOverlay.classList.contains('open')) {
        pauseOverlay.classList.add('open');
    } else if (!paused) {
        pauseOverlay.classList.remove('open');
        mobileMenuOverlay.classList.remove('open');
        const mb = document.getElementById('mobileMenuBtn');
        if (mb) mb.setAttribute('aria-expanded', 'false');
    }
    const pBtn = document.getElementById('pauseBtn');
    if (pBtn) pBtn.classList.toggle('active', paused);
    syncMasterVolume();
    updateHUD();
}

function openMobileMenu(open) {
    const mb = document.getElementById('mobileMenuBtn');
    if (open) {
        if (gameState === STATE_PLAYING && !paused) setPaused(true, false);
        pauseOverlay.classList.remove('open');
        const resumeLbl = document.getElementById('menuResumeLabel');
        if (resumeLbl) {
            resumeLbl.textContent = gameState === STATE_PLAYING ? 'Resume Race' : 'Start Race';
        }
        syncSoundMenuUI();
        syncModeUI();
        saveData();
        mobileMenuOverlay.classList.add('open');
        if (mb) mb.setAttribute('aria-expanded', 'true');
        playSfx('open');
    } else {
        mobileMenuOverlay.classList.remove('open');
        if (mb) mb.setAttribute('aria-expanded', 'false');
        if (gameState === STATE_PLAYING && paused && !shopOverlay.classList.contains('open') && !helpOverlay.classList.contains('open')) {
            setPaused(false, false);
        }
        playSfx('close');
    }
    updateHUD();
}

// ----- RESET & START RACE -----
function resetGame() {
    closeAllModals();
    startOverlay.classList.remove('open');
    gameOverOverlay.classList.remove('open');

    player.x = LANES[2];
    player.baseY = VIEW_H - (isTouchLayout ? 170 : 140);
    player.y = player.baseY;
    player.vx = 0;
    player.angle = 0;
    player.invulnTimer = 0.6;
    player.shieldPulse = 0;

    speedMph = 95;
    currentGear = 2;
    currentRpm = 3400;
    nitro = 68;
    nitroActive = false;
    nitroFreeTimer = 0;
    slingshotTimer = 0;
    slipstreamCharge = 0;
    slipstreamTarget = null;

    activeShield = false;
    doubleScoreTimer = 0;
    magnetTimer = 0;

    comboCount = 0;
    comboTimer = 0;
    score = 0;
    distanceM = 0;
    currentStageIdx = 0;
    prevStageIdx = 0;
    stageBlend = 1;
    stageLap = 1;
    stageBanner = { title: 'STAGE 1', subtitle: ZONES[0].name, timer: 2.3, maxTimer: 2.3, accent: ZONES[0].railAccent };
    lightningAlpha = 0;

    camZoom = 1.0;
    nitroKick = 0;
    shakeMag = 0;
    honkFlashTimer = 0;
    clearInputs();

    runNearMisses = 0;
    runBestCombo = 0;
    runTopSpeed = 95;
    runCoinsEarned = 0;
    runBeatHighScore = false;

    traffic = [];
    roadCoins = [];
    pickups = [];
    particles = [];
    skidMarks = [];
    floatPopups = [];

    trafficSpawnTimer = 0.45;
    coinSpawnTimer = 2.0;
    pickupSpawnTimer = 5.5;

    paused = false;
    gameState = STATE_PLAYING;
    initAudio();
    startEngineSound();
    syncModeUI();
    updateHUD();
}

// ----- PARTICLE & POPUP HELPERS -----
function spawnSparks(x, y, count, colorA, colorB, spreadSpeed = 220) {
    if (!motionOn()) return;
    for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 60 + Math.random() * spreadSpeed;
        particles.push({
            x, y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd + 40,
            life: 0.22 + Math.random() * 0.28,
            maxLife: 0.5,
            size: 2 + Math.random() * 2.4,
            color: Math.random() < 0.5 ? colorA : colorB
        });
    }
}

function addPopup(x, y, text, color, scale = 1) {
    floatPopups.push({
        x: clamp(x, 60, ROAD_W - 60),
        y,
        text,
        color,
        scale,
        life: 1.05,
        maxLife: 1.05
    });
}

// ----- TRAFFIC SPAWNING & AI -----
function pickTrafficArchetype() {
    let total = 0;
    const allowSemi = distanceM > 140;
    for (const t of TRAFFIC_TYPES) {
        if (t.kind === 'semi' && !allowSemi) continue;
        total += t.weight;
    }
    let roll = mpRand() * total;
    for (const t of TRAFFIC_TYPES) {
        if (t.kind === 'semi' && !allowSemi) continue;
        roll -= t.weight;
        if (roll <= 0) return t;
    }
    return TRAFFIC_TYPES[1];
}

function isLaneClearInBand(laneIdx, minY, maxY, ignoreId = -1) {
    for (let i = 0; i < traffic.length; i++) {
        const c = traffic[i];
        if (c.id === ignoreId) continue;
        const occupies = (c.lane === laneIdx) || (c.targetLane === laneIdx);
        if (occupies && c.y + c.h * 0.5 > minY && c.y - c.h * 0.5 < maxY) {
            return false;
        }
    }
    return true;
}

function spawnTraffic() {
    // Guarantee at least 1 lane stays clear in the spawn band (anti-wall-of-death!)
    const blockedLanes = new Set();
    for (const c of traffic) {
        if (c.y < 245 && c.y > -200) {
            blockedLanes.add(c.lane);
            if (c.targetLane !== c.lane) blockedLanes.add(c.targetLane);
        }
    }
    if (blockedLanes.size >= 3) return;

    const candidates = [];
    for (let l = 0; l < LANES.length; l++) {
        if (isLaneClearInBand(l, -220, 175)) candidates.push(l);
    }
    if (candidates.length === 0) return;

    const laneIdx = candidates[Math.floor(mpRand() * candidates.length)];
    const oncoming = twoWayMode && laneIdx < 2;
    const spec = pickTrafficArchetype();

    // Avoid spawning oncoming semi-trucks in tight pairs
    const actualSpec = (oncoming && spec.kind === 'semi' && mpRand() < 0.65) ? TRAFFIC_TYPES[2] : spec;
    const zoneBoost = 1 + (stageLap - 1) * 0.08 + currentStageIdx * 0.04;
    const baseSpd = lerp(actualSpec.minMph, actualSpec.maxMph, mpRand()) * zoneBoost;

    traffic.push({
        id: mpRand(),
        kind: actualSpec.kind,
        w: actualSpec.w,
        h: actualSpec.h,
        lane: laneIdx,
        targetLane: laneIdx,
        x: LANES[laneIdx],
        targetX: LANES[laneIdx],
        y: -actualSpec.h - 20,
        speedMph: oncoming ? -baseSpd * 0.72 : baseSpd,
        desiredMph: oncoming ? -baseSpd * 0.72 : baseSpd,
        color: actualSpec.colors[Math.floor(mpRand() * actualSpec.colors.length)],
        oncoming,
        canMerge: actualSpec.canMerge && !oncoming,
        mergeCooldown: 1.5 + mpRand() * 3.0,
        blinkerDir: 0,      // -1 left, +1 right, 0 off
        blinkerTimer: 0,
        merging: false,
        angle: 0,
        braking: false,
        nearMissed: false,
        isCrashed: false,
        vx: 0,
        spin: 0,
        rotation: 0
    });
}

function spawnCoinLine() {
    const laneIdx = Math.floor(Math.random() * LANES.length);
    if (!isLaneClearInBand(laneIdx, -340, 20)) return;
    const count = 4 + Math.floor(Math.random() * 3);
    const curve = (Math.random() < 0.32 && laneIdx > 0 && laneIdx < 3) ? (Math.random() < 0.5 ? -1 : 1) : 0;
    for (let i = 0; i < count; i++) {
        const lx = LANES[laneIdx] + (curve ? Math.sin((i / (count - 1)) * Math.PI) * curve * 42 : 0);
        roadCoins.push({
            x: clamp(lx, ASPHALT_LEFT + 22, ASPHALT_RIGHT - 22),
            y: -40 - i * 44,
            r: 9,
            spin: i * 0.5
        });
    }
}

function spawnPickup() {
    const candidates = [];
    for (let l = 0; l < LANES.length; l++) {
        if (isLaneClearInBand(l, -120, 120)) candidates.push(l);
    }
    if (!candidates.length) return;
    const laneIdx = candidates[Math.floor(Math.random() * candidates.length)];
    // Smart weighted selection (don't spam shield if player already has shield)
    const pool = PICKUP_DEFS.filter(p => !(p.type === 'shield' && activeShield));
    const def = pool[Math.floor(Math.random() * pool.length)];
    pickups.push({
        x: LANES[laneIdx],
        y: -36,
        r: 17,
        pulse: Math.random() * Math.PI * 2,
        ...def
    });
}

function triggerHonk() {
    if (gameState !== STATE_PLAYING || paused) return;
    Sound.honk();
    honkFlashTimer = 0.32;

    for (const car of traffic) {
        if (car.isCrashed || car.oncoming || car.merging) continue;
        if (car.y < player.y - 20 && car.y > player.y - 340 && Math.abs(car.x - player.x) < 58) {
            const minLane = twoWayMode ? 2 : 0;
            const leftOk = car.lane > minLane && isLaneClearInBand(car.lane - 1, car.y - 130, car.y + 130, car.id);
            const rightOk = car.lane < LANES.length - 1 && isLaneClearInBand(car.lane + 1, car.y - 130, car.y + 130, car.id);
            if (leftOk || rightOk) {
                const dir = leftOk && rightOk ? (Math.random() < 0.5 ? -1 : 1) : (leftOk ? -1 : 1);
                car.blinkerDir = dir;
                car.blinkerTimer = 0.25;
                car.targetLane = car.lane + dir;
            }
        }
    }
}

// ----- CRASH & SHIELD DEFLECTION -----
function triggerCrash() {
    Sound.crash();
    if (motionOn()) shakeMag = 16;
    spawnSparks(player.x, player.y, 44, '#facc15', '#ef4444', 340);
    spawnSparks(player.x, player.y, 24, '#ffffff', '#fb923c', 220);

    gameState = STATE_GAMEOVER;
    nitroActive = false;
    clearInputs();
    if (mpIsActive()) {
        const me = mpHighway.players[mpHighway.localId];
        if (me) {
            me.distanceM = Math.round(distanceM);
            me.speedMph = 0;
            me.score = Math.floor(score);
            me.alive = false;
        }
        CGMP.send('dead', {
            distanceM: Math.round(distanceM),
            score: Math.floor(score),
            topSpeed: Math.round(runTopSpeed)
        });
        mpHighwayRefreshHud();
        mpHighwayCheckEnd();
        updateHUD();
        return;
    }
    checkAchievements();
    saveData();

    // Populate Game Over Summary
    const z = getActiveZone();
    const goScore = document.getElementById('goScore');
    const goBest = document.getElementById('goBest');
    const goNearMiss = document.getElementById('goNearMiss');
    const goTopSpeed = document.getElementById('goTopSpeed');
    const goDistance = document.getElementById('goDistance');
    const goCoins = document.getElementById('goCoins');
    const crashSub = document.getElementById('crashSubtext');
    const bestBadge = document.getElementById('newBestBadge');

    if (goScore) goScore.textContent = Math.floor(score).toLocaleString();
    if (goBest) goBest.textContent = Math.floor(highScore).toLocaleString();
    if (goNearMiss) goNearMiss.textContent = `${runNearMisses} (Max ${runBestCombo > 0 ? (runBestCombo + 1) + 'x' : '1x'})`;
    if (goTopSpeed) goTopSpeed.textContent = `${Math.round(runTopSpeed)} MPH`;
    if (goDistance) goDistance.textContent = `${(distanceM / 1000).toFixed(2)} km`;
    if (goCoins) goCoins.textContent = `+${runCoinsEarned}`;
    if (crashSub) crashSub.textContent = `Stage ${currentStageIdx + 1} · ${z.name}${stageLap > 1 ? ` (Lap ${stageLap})` : ''}`;
    if (bestBadge) bestBadge.style.display = runBeatHighScore ? 'inline-flex' : 'none';

    gameOverOverlay.classList.add('open');
    updateHUD();
}

// ----- MAIN PHYSICS UPDATE (Delta-Time Normalized) -----
function update(dt) {
    // Attract-mode scrolling background on Start screen
    if (gameState === STATE_START) {
        const idleWorldSpd = 380;
        roadScroll = (roadScroll + idleWorldSpd * dt) % 64;
        sceneryScroll = (sceneryScroll + idleWorldSpd * dt) % 240;
        farScroll = (farScroll + idleWorldSpd * 0.25 * dt) % 360;
        updateSceneryAndRain(dt, idleWorldSpd);
        return;
    }

    if (gameState !== STATE_PLAYING || paused) return;

    // Timers
    if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
    if (honkFlashTimer > 0) honkFlashTimer = Math.max(0, honkFlashTimer - dt);
    if (doubleScoreTimer > 0) doubleScoreTimer = Math.max(0, doubleScoreTimer - dt);
    if (magnetTimer > 0) magnetTimer = Math.max(0, magnetTimer - dt);
    if (nitroFreeTimer > 0) nitroFreeTimer = Math.max(0, nitroFreeTimer - dt);
    if (slingshotTimer > 0) slingshotTimer = Math.max(0, slingshotTimer - dt);
    if (screechCooldown > 0) screechCooldown = Math.max(0, screechCooldown - dt);
    if (wallScrapeCooldown > 0) wallScrapeCooldown = Math.max(0, wallScrapeCooldown - dt);
    if (stageBlend < 1) stageBlend = Math.min(1, stageBlend + dt * 0.42);
    if (stageBanner) {
        stageBanner.timer -= dt;
        if (stageBanner.timer <= 0) stageBanner = null;
    }
    if (comboTimer > 0) {
        comboTimer -= dt;
        if (comboTimer <= 0) {
            comboTimer = 0;
            comboCount = 0;
        }
    }
    if (shakeMag > 0.1) shakeMag *= Math.pow(0.015, dt);
    else shakeMag = 0;
    if (nitroKick > 0.001) nitroKick *= Math.pow(0.008, dt);
    else nitroKick = 0;

    player.shieldPulse += dt * 5;

    // ----- SPECS & NITRO -----
    const eng = getEngineSpec();
    const gbox = getGearboxSpec();
    const hand = getHandlingSpec();
    const nSpec = getNitroSpec();

    const wantNitro = keys.nitro || nitroFreeTimer > 0;
    if (wantNitro && (nitroActive || nitro >= 12 || nitroFreeTimer > 0)) {
        if (!nitroActive) {
            nitroActive = true;
            nitroKick = 0.045;
            if (motionOn()) shakeMag = Math.max(shakeMag, 4.5);
            Sound.nitroIgnite();
        }
        if (nitroFreeTimer <= 0) {
            nitro = Math.max(0, nitro - nSpec.drainRate * dt);
            if (nitro <= 0) nitroActive = false;
        }
    } else {
        nitroActive = false;
        nitro = Math.min(100, nitro + nSpec.rechargeRate * dt);
    }

    // ----- SLIPSTREAM (DRAFTING) DETECTION -----
    let foundDraft = null;
    let bestDraftGap = 999;
    if (speedMph >= 82) {
        for (const car of traffic) {
            if (car.isCrashed || car.oncoming) continue;
            const dx = Math.abs(car.x - player.x);
            const bumperGap = (player.y - PLAYER_H / 2) - (car.y + car.h / 2);
            if (dx < (car.w * 0.55 + 16) && bumperGap > 10 && bumperGap < 185) {
                if (bumperGap < bestDraftGap) {
                    bestDraftGap = bumperGap;
                    foundDraft = car;
                }
            }
        }
    }

    if (foundDraft) {
        slipstreamTarget = foundDraft;
        slipstreamCharge = Math.min(1, slipstreamCharge + dt * 1.15);
        nitro = Math.min(100, nitro + 18 * dt * slipstreamCharge);
    } else {
        if (slipstreamCharge >= 0.58 && slipstreamTarget) {
            // Slingshot pass boost!
            slingshotTimer = 1.1;
            const bonus = Math.round(110 * (twoWayMode ? 1.5 : 1) * (doubleScoreTimer > 0 ? 2 : 1));
            score += bonus;
            Sound.slingshot();
            addPopup(player.x, player.y - 46, `SLINGSHOT +${bonus}`, '#38bdf8', 1.05);
            spawnSparks(player.x, player.y + 20, 10, '#38bdf8', '#ffffff', 160);
        }
        slipstreamCharge = Math.max(0, slipstreamCharge - dt * 2.8);
        if (slipstreamCharge === 0) slipstreamTarget = null;
    }

    // ----- LONGITUDINAL SPEED & TRANSMISSION -----
    const zoneBonus = Math.min(28, (stageLap - 1) * 14 + currentStageIdx * 5);
    const maxNormalMph = 166 + eng.topBonus + gbox.topBonus + zoneBonus;
    const cruiseMph = maxNormalMph * 0.80;
    const draftBonus = slipstreamCharge * 22 + (slingshotTimer > 0 ? 18 : 0);
    const targetCap = nitroActive ? (maxNormalMph + nSpec.boostBonus) : ((keys.gas ? maxNormalMph : cruiseMph) + draftBonus);

    if (nitroActive) {
        speedMph += (210 * eng.accelMult) * dt;
        if (speedMph > targetCap) speedMph = lerp(speedMph, targetCap, clamp(dt * 6, 0, 1));
        if (motionOn() && Math.random() < 0.45) shakeMag = Math.max(shakeMag, 1.8);
    } else if (keys.brake) {
        if (speedMph > 135 && screechCooldown <= 0) {
            Sound.tireScreech();
            screechCooldown = 0.55;
        }
        speedMph = Math.max(54, speedMph - 245 * dt);
    } else if (keys.gas || speedMph < cruiseMph) {
        const accel = (keys.gas ? 68 : 48) * eng.accelMult;
        if (speedMph < targetCap) {
            speedMph = Math.min(targetCap, speedMph + accel * dt);
        } else {
            speedMph = Math.max(targetCap, speedMph - 45 * dt);
        }
    } else {
        // Gently coast down from Nitro/Full Throttle toward cruise
        speedMph = Math.max(cruiseMph, speedMph - 36 * dt);
    }

    runTopSpeed = Math.max(runTopSpeed, speedMph);

    // Compute smooth automatic gear & RPM readout for engine audio + cockpit
    const maxG = gbox.maxGears;
    const speedFrac = clamp((speedMph - 45) / (maxNormalMph + 65 - 45), 0, 1);
    const nextGear = clamp(Math.floor(speedFrac * maxG) + 1, 1, maxG);
    currentGear = nextGear;
    const gearSpan = 1 / maxG;
    const inGearFrac = clamp((speedFrac - (currentGear - 1) * gearSpan) / gearSpan, 0, 1);
    const targetRpm = 2400 + inGearFrac * 5600 + (nitroActive ? 1100 : 0);
    currentRpm = lerp(currentRpm, targetRpm, clamp(dt * 12, 0, 1));

    updateEngineAudio(speedMph, currentRpm, currentGear, nitroActive, slipstreamCharge);

    // ----- CRISP WEIGHTY ARCADE STEERING -----
    const maxLatSpd = (395 + (hand.steerMult - 1) * 170) * (nitroActive ? 1.08 : 1.0);
    const latAccel = 2200 * hand.steerMult;

    if (touchDragActive && touchTargetRoadX !== null) {
        const diff = touchTargetRoadX - player.x;
        const desiredVx = clamp(diff * 13, -maxLatSpd * 1.15, maxLatSpd * 1.15);
        player.vx = lerp(player.vx, desiredVx, clamp(dt * 18, 0, 1));
    } else {
        const steerDir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        if (steerDir !== 0) {
            // Extra bite when counter-steering for crisp snap!
            const counterBoost = (player.vx * steerDir < 0) ? 1.9 : 1.0;
            player.vx = clamp(player.vx + steerDir * latAccel * counterBoost * dt, -maxLatSpd, maxLatSpd);
        } else {
            player.vx *= Math.exp(-13.5 * dt);
            if (Math.abs(player.vx) < 4) player.vx = 0;
        }
    }

    player.x += player.vx * dt;

    // Guardrail bounds with sparks & gentle bounce
    const minX = ASPHALT_LEFT + PLAYER_W / 2 + 4;
    const maxX = ASPHALT_RIGHT - PLAYER_W / 2 - 4;
    if (player.x < minX) {
        player.x = minX;
        if (player.vx < -40 && wallScrapeCooldown <= 0) {
            spawnSparks(ASPHALT_LEFT + 2, player.y, 8, '#facc15', '#ffffff', 140);
            Sound.scrape();
            speedMph = Math.max(60, speedMph * 0.94);
            wallScrapeCooldown = 0.25;
        }
        player.vx = Math.max(0, -player.vx * 0.25);
    } else if (player.x > maxX) {
        player.x = maxX;
        if (player.vx > 40 && wallScrapeCooldown <= 0) {
            spawnSparks(ASPHALT_RIGHT - 2, player.y, 8, '#facc15', '#ffffff', 140);
            Sound.scrape();
            speedMph = Math.max(60, speedMph * 0.94);
            wallScrapeCooldown = 0.25;
        }
        player.vx = Math.min(0, -player.vx * 0.25);
    }

    // Smooth visual banking/drift lean angle
    const targetAngle = clamp((player.vx / maxLatSpd) * 0.22, -0.23, 0.23);
    player.angle = lerp(player.angle, targetAngle, clamp(dt * 15, 0, 1));

    // Subtle forward/back pitch position on road (surges slightly forward on Nitro, dips on brake)
    const targetY = player.baseY + (nitroActive ? -14 : (keys.brake ? 14 : 0));
    player.y = lerp(player.y, targetY, clamp(dt * 6, 0, 1));

    // Camera FOV / Zoom punch on Nitro
    const targetZoom = nitroActive ? (0.945 - nitroKick) : 1.0;
    camZoom = lerp(camZoom, targetZoom, clamp(dt * 5.5, 0, 1));

    // Tire skid marks on hard braking or aggressive high-speed weave
    const worldSpeed = speedMph * 4.4;
    if ((keys.brake && speedMph > 105) || (Math.abs(player.vx) > maxLatSpd * 0.72 && speedMph > 135)) {
        skidMarks.push({
            x1: player.x - 12,
            x2: player.x + 12,
            y: player.y + PLAYER_H * 0.36,
            alpha: keys.brake ? 0.36 : 0.22
        });
    }

    // Fiery Nitro exhaust particles
    if (nitroActive && motionOn()) {
        for (let k = 0; k < 2; k++) {
            const pipeX = player.x + (k === 0 ? -9 : 9);
            particles.push({
                x: pipeX + (Math.random() - 0.5) * 4,
                y: player.y + PLAYER_H * 0.52,
                vx: (Math.random() - 0.5) * 35 - player.vx * 0.12,
                vy: 180 + Math.random() * 140,
                life: 0.14 + Math.random() * 0.10,
                maxLife: 0.24,
                size: 3 + Math.random() * 3.5,
                color: Math.random() < 0.45 ? '#38bdf8' : (Math.random() < 0.6 ? '#fb923c' : '#fef08a')
            });
        }
    }

    // ----- DISTANCE, ZONES & SCORING -----
    const metersPerSec = speedMph * 0.44704;
    distanceM += metersPerSec * dt;
    roadScroll = (roadScroll + worldSpeed * dt) % 64;
    sceneryScroll = (sceneryScroll + worldSpeed * dt) % 240;
    farScroll = (farScroll + worldSpeed * 0.22 * dt) % 360;

    // Check Stage Progression
    const totalStagesPassed = Math.floor(distanceM / STAGE_LENGTH_M);
    const nextStageIdx = totalStagesPassed % ZONES.length;
    const nextLap = Math.floor(totalStagesPassed / ZONES.length) + 1;
    if (nextStageIdx !== currentStageIdx || nextLap !== stageLap) {
        prevStageIdx = currentStageIdx;
        currentStageIdx = nextStageIdx;
        stageLap = nextLap;
        stageBlend = 0;
        const z = getActiveZone();
        const stageBonus = 400 + totalStagesPassed * 150;
        score += stageBonus;
        Sound.stageUp();
        stageBanner = {
            title: stageLap > 1 ? `LAP ${stageLap} · STAGE ${currentStageIdx + 1}` : `STAGE ${currentStageIdx + 1}`,
            subtitle: `${z.name}  +${stageBonus}`,
            timer: 2.8,
            maxTimer: 2.8,
            accent: z.railAccent
        };
    }

    // Score accrual
    const modeMult = twoWayMode ? 1.5 : 1.0;
    const comboMult = comboCount >= 1 ? Math.min(8, comboCount + 1) : 1;
    const nitroScoreMult = nitroActive ? 1.4 : 1.0;
    const doubleMult = doubleScoreTimer > 0 ? 2.0 : 1.0;
    score += (metersPerSec * 1.15) * modeMult * nitroScoreMult * doubleMult * (1 + (comboMult - 1) * 0.18) * dt;

    if (!mpIsActive() && Math.floor(score) > highScore) {
        highScore = Math.floor(score);
        runBeatHighScore = true;
        highScoreDirty = true;
    }

    // ----- SPAWNERS -----
    const zone = getActiveZone();
    const difficulty = zone.trafficMult * (1 + (stageLap - 1) * 0.18);
    trafficSpawnTimer -= dt;
    if (trafficSpawnTimer <= 0) {
        spawnTraffic();
        const speedFactor = clamp(150 / Math.max(90, speedMph), 0.55, 1.15);
        trafficSpawnTimer = clamp((0.68 / difficulty) * speedFactor + mpRand() * 0.34, 0.28, 1.05);
    }

    coinSpawnTimer -= dt;
    if (coinSpawnTimer <= 0) {
        spawnCoinLine();
        coinSpawnTimer = 3.2 + Math.random() * 2.2;
    }

    pickupSpawnTimer -= dt;
    if (pickupSpawnTimer <= 0) {
        spawnPickup();
        pickupSpawnTimer = 7.5 + Math.random() * 4.5;
    }

    // ----- UPDATE COINS -----
    for (let i = roadCoins.length - 1; i >= 0; i--) {
        const c = roadCoins[i];
        c.y += worldSpeed * 0.92 * dt;
        c.spin += dt * 7;
        if (magnetTimer > 0) {
            const dist = Math.hypot(player.x - c.x, player.y - c.y);
            if (dist < 220) {
                c.x = lerp(c.x, player.x, clamp(dt * 9, 0, 1));
                c.y = lerp(c.y, player.y, clamp(dt * 9, 0, 1));
            }
        }
        if (Math.hypot(player.x - c.x, player.y - c.y) < c.r + PLAYER_W * 0.55) {
            const val = doubleScoreTimer > 0 ? 2 : 1;
            if (!mpIsActive()) currency += val;
            runCoinsEarned += val;
            score += 20 * doubleMult;
            Sound.coin();
            if (!mpIsActive()) saveData();
            spawnSparks(c.x, c.y, 5, '#facc15', '#fef08a', 120);
            roadCoins.splice(i, 1);
            continue;
        }
        if (c.y > VIEW_H + 50) roadCoins.splice(i, 1);
    }

    // ----- UPDATE PICKUPS -----
    for (let i = pickups.length - 1; i >= 0; i--) {
        const p = pickups[i];
        p.y += worldSpeed * 0.85 * dt;
        p.pulse += dt * 6;
        if (magnetTimer > 0) {
            const dist = Math.hypot(player.x - p.x, player.y - p.y);
            if (dist < 230) {
                p.x = lerp(p.x, player.x, clamp(dt * 7, 0, 1));
                p.y = lerp(p.y, player.y, clamp(dt * 7, 0, 1));
            }
        }
        if (Math.hypot(player.x - p.x, player.y - p.y) < p.r + PLAYER_W * 0.55) {
            Sound.powerup();
            spawnSparks(p.x, p.y, 18, p.color, '#ffffff', 220);
            addPopup(player.x, player.y - 44, p.label, p.color, 1.1);
            if (p.type === 'shield') activeShield = true;
            else if (p.type === 'nitro') {
                nitro = Math.min(100, nitro + 55);
                nitroFreeTimer = 0.75;
            } else if (p.type === 'double') {
                doubleScoreTimer = p.duration;
            } else if (p.type === 'magnet') {
                magnetTimer = p.duration;
            }
            pickups.splice(i, 1);
            continue;
        }
        if (p.y > VIEW_H + 60) pickups.splice(i, 1);
    }

    // ----- UPDATE TRAFFIC & LANE-CHANGING SIGNALS -----
    for (let i = traffic.length - 1; i >= 0; i--) {
        const car = traffic[i];

        if (car.isCrashed) {
            car.x += car.vx * dt;
            car.y += (worldSpeed * 0.78) * dt;
            car.rotation += car.spin * dt;
            if (car.y > VIEW_H + 200) traffic.splice(i, 1);
            continue;
        }

        // Traffic-to-traffic following & braking
        car.braking = false;
        if (!car.oncoming) {
            let leadSpeed = car.desiredMph;
            for (let j = 0; j < traffic.length; j++) {
                if (i === j) continue;
                const other = traffic[j];
                if (other.isCrashed || other.oncoming) continue;
                if (other.lane === car.lane || other.targetLane === car.lane) {
                    const gap = (car.y - car.h / 2) - (other.y + other.h / 2);
                    if (gap > -10 && gap < 125) {
                        leadSpeed = Math.min(leadSpeed, other.speedMph * 0.96);
                        if (gap < 85 && car.speedMph > other.speedMph + 3) car.braking = true;
                    }
                }
            }
            car.speedMph = lerp(car.speedMph, leadSpeed, clamp(dt * 4, 0, 1));
        }

        // Lane-changing AI with turn-signal telegraph
        if (car.canMerge && !car.merging && car.blinkerTimer <= 0) {
            car.mergeCooldown -= dt;
            if (car.mergeCooldown <= 0 && car.y > 25 && car.y < player.y - 185) {
                car.mergeCooldown = 2.4 + Math.random() * 2.5;
                if (Math.random() < (0.36 + currentStageIdx * 0.08)) {
                    const minLane = twoWayMode ? 2 : 0;
                    const dirs = [];
                    if (car.lane > minLane && isLaneClearInBand(car.lane - 1, car.y - 165, car.y + 165, car.id)) dirs.push(-1);
                    if (car.lane < LANES.length - 1 && isLaneClearInBand(car.lane + 1, car.y - 165, car.y + 165, car.id)) dirs.push(1);
                    if (dirs.length) {
                        const dir = dirs[Math.floor(Math.random() * dirs.length)];
                        car.blinkerDir = dir;
                        car.blinkerTimer = 1.05; // Clear ~1s warning blinker before merging!
                        car.targetLane = car.lane + dir;
                    }
                }
            }
        }

        if (car.blinkerTimer > 0) {
            car.blinkerTimer -= dt;
            if (car.blinkerTimer <= 0) {
                // Re-verify target lane is safe & player isn't right next to it
                const playerCloseInTarget = Math.abs(player.x - LANES[car.targetLane]) < 46 && Math.abs(player.y - car.y) < 115;
                if (!playerCloseInTarget && isLaneClearInBand(car.targetLane, car.y - 120, car.y + 120, car.id)) {
                    car.merging = true;
                    car.targetX = LANES[car.targetLane];
                } else {
                    // Abort merge safely
                    car.targetLane = car.lane;
                    car.blinkerDir = 0;
                }
            }
        }

        if (car.merging) {
            const dx = car.targetX - car.x;
            const step = clamp(dx * 5.2, -175, 175) * dt;
            car.x += step;
            car.angle = lerp(car.angle, clamp((dx / 85) * 0.19, -0.18, 0.18), clamp(dt * 12, 0, 1));
            if (Math.abs(dx) < 2) {
                car.x = car.targetX;
                car.lane = car.targetLane;
                car.merging = false;
                car.blinkerDir = 0;
            }
        } else {
            car.angle = lerp(car.angle, 0, clamp(dt * 10, 0, 1));
        }

        // Move vertically relative to player speed
        const relMph = speedMph - car.speedMph;
        car.y += relMph * 4.4 * dt;

        // Rain tire spray behind traffic
        if (zone.rain && motionOn() && Math.random() < 0.25 && car.y > -40 && car.y < VIEW_H) {
            particles.push({
                x: car.x + (Math.random() < 0.5 ? -car.w * 0.35 : car.w * 0.35),
                y: car.y + car.h * 0.48,
                vx: (Math.random() - 0.5) * 28,
                vy: 140 + Math.random() * 80,
                life: 0.18,
                maxLife: 0.18,
                size: 2.2,
                color: 'rgba(186, 230, 253, 0.45)'
            });
        }

        // ----- COLLISION & NEAR-MISS DETECTION -----
        const dx = player.x - car.x;
        const dy = player.y - car.y;
        const hitHalfW = (PLAYER_W / 2 + car.w / 2) * 0.80;
        const hitHalfH = (PLAYER_H / 2 + car.h / 2) * 0.84;

        if (Math.abs(dx) < hitHalfW && Math.abs(dy) < hitHalfH) {
            if (player.invulnTimer > 0) {
                // Brief invulnerability frames after shield deflect
            } else if (activeShield) {
                activeShield = false;
                player.invulnTimer = 1.25;
                Sound.shieldBreak();
                if (motionOn()) shakeMag = 11;
                car.isCrashed = true;
                car.vx = dx >= 0 ? -280 : 280;
                car.spin = dx >= 0 ? -7 : 7;
                spawnSparks(player.x, player.y, 28, '#38bdf8', '#ffffff', 300);
                addPopup(player.x, player.y - 45, 'SHIELD SAVED!', '#38bdf8', 1.15);
                continue;
            } else {
                triggerCrash();
                return;
            }
        } else if (!car.nearMissed && speedMph >= 92) {
            const absDx = Math.abs(dx);
            const absDy = Math.abs(dy);
            const edgeGapX = absDx - (PLAYER_W / 2 + car.w / 2);
            if (absDy < (PLAYER_H / 2 + car.h / 2) * 0.92 && edgeGapX >= -4 && edgeGapX < 46) {
                car.nearMissed = true;
                const isRazor = edgeGapX < 17;
                comboCount = Math.min(7, comboCount + 1);
                comboTimer = comboMaxTime;
                runNearMisses++;
                if (comboCount > runBestCombo) runBestCombo = comboCount;

                const mult = Math.min(8, comboCount + 1);
                const basePts = (isRazor ? 125 : 80) + (car.oncoming ? 85 : 0);
                const bonus = Math.round(basePts * mult * modeMult * doubleMult);
                score += bonus;

                const nitroGain = isRazor ? 22 : 14;
                nitro = Math.min(100, nitro + nitroGain);

                const coinReward = doubleScoreTimer > 0 ? 2 : 1;
                if (!mpIsActive()) currency += coinReward;
                runCoinsEarned += coinReward;
                if (!mpIsActive()) saveData();

                Sound.nearMiss(comboCount - 1, isRazor);
                const sparkX = player.x + (dx > 0 ? -PLAYER_W * 0.48 : PLAYER_W * 0.48);
                spawnSparks(sparkX, player.y, isRazor ? 16 : 10, '#facc15', '#38bdf8', 220);

                const label = car.oncoming
                    ? `ONCOMING x${mult} +${bonus}`
                    : (isRazor ? `RAZOR CLOSE! x${mult} +${bonus}` : `NEAR MISS x${mult} +${bonus}`);
                addPopup(player.x, player.y - 36, label, isRazor ? '#facc15' : '#38bdf8', isRazor ? 1.12 : 1.0);
            }
        }

        if (car.y > VIEW_H + car.h + 120 || car.y < -420) {
            traffic.splice(i, 1);
        }
    }

    // ----- UPDATE PARTICLES, SKID MARKS, POPUPS, SCENERY -----
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = skidMarks.length - 1; i >= 0; i--) {
        const s = skidMarks[i];
        s.y += worldSpeed * dt;
        s.alpha -= dt * 0.32;
        if (s.alpha <= 0 || s.y > VIEW_H + 30) skidMarks.splice(i, 1);
    }

    for (let i = floatPopups.length - 1; i >= 0; i--) {
        const f = floatPopups[i];
        f.y -= 52 * dt;
        f.life -= dt;
        if (f.life <= 0) floatPopups.splice(i, 1);
    }

    updateSceneryAndRain(dt, worldSpeed);

    // Rainstorm distant lightning
    if (zone.rain) {
        nextLightningIn -= dt;
        if (nextLightningIn <= 0) {
            lightningAlpha = 0.28;
            nextLightningIn = 5.5 + Math.random() * 8;
        }
    }
    if (lightningAlpha > 0) lightningAlpha = Math.max(0, lightningAlpha - dt * 1.4);

    achCheckTimer += dt;
    if (achCheckTimer >= 0.6) {
        achCheckTimer = 0;
        checkAchievements();
        flushHighScore();
    }

    if (mpIsActive()) {
        const me = mpHighway.players[mpHighway.localId];
        if (me) {
            me.x = player.x;
            me.distanceM = Math.round(distanceM);
            me.speedMph = Math.round(speedMph);
            me.score = Math.floor(score);
            me.alive = true;
        }
        mpHighway.sendTimer += dt;
        if (mpHighway.sendTimer >= 0.065) {
            mpHighway.sendTimer = 0;
            CGMP.send('state', {
                x: Math.round(player.x),
                distanceM: Math.round(distanceM),
                speedMph: Math.round(speedMph),
                score: Math.floor(score),
                alive: true
            });
            mpHighwayRefreshHud();
        }
        if (mpHighway.mode === 'coop' && !mpHighway.ended) {
            const totalM = mpHighwayTeamDistance();
            if (totalM >= mpHighway.coopTargetM) {
                mpHighway.ended = true;
                gameState = STATE_GAMEOVER;
                stopEngineSound();
                CGMP.send('coop_win', { totalM });
                mpHighwayShowCoopResult(true, totalM);
            }
        }
    }

    updateHUD();
}

function updateSceneryAndRain(dt, worldSpeed) {
    for (const p of sceneryProps) {
        p.y += worldSpeed * 0.88 * dt;
        if (p.y > VIEW_H + 140) {
            p.y = -120 - Math.random() * 60;
            p.offset = 24 + Math.random() * 140;
            p.seed = Math.random();
        }
    }
    for (const r of rainDrops) {
        r.y += (r.spd / Math.max(400, VIEW_H)) * dt;
        r.x -= 0.14 * dt;
        if (r.y > 1.05) { r.y = -0.05; r.x = Math.random() * 1.15; }
        if (r.x < -0.05) r.x += 1.15;
    }
    for (const sl of speedLines) {
        sl.y += (worldSpeed * 1.65 * sl.spd) * dt;
        if (sl.y > VIEW_H + 120) {
            sl.y = -100 - Math.random() * 120;
            sl.offset = 8 + Math.random() * 110;
        }
    }
}

// ============================================================
//  RENDERING ENGINE
// ============================================================

function drawBackdropAndScenery(blend) {
    const pad = 90;
    // Base shoulder terrain
    ctx.fillStyle = blend.shoulderBg;
    ctx.fillRect(-pad, -pad, VIEW_W + pad * 2, VIEW_H + pad * 2);

    // Subtle parallax terrain strips on far left/right
    const zone = getActiveZone();
    if (ROAD_X > 24) {
        // Distant horizon glow along top edge
        const hGrad = ctx.createLinearGradient(0, -pad, 0, VIEW_H * 0.45);
        hGrad.addColorStop(0, zone.horizonGlow);
        hGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = hGrad;
        ctx.fillRect(-pad, -pad, VIEW_W + pad * 2, VIEW_H * 0.5);

        // Far parallax bands (dunes / skyline / canyon cliffs / ridges)
        ctx.fillStyle = blend.shoulderFar;
        const bandH = 180;
        for (let y = -bandH + (farScroll % bandH); y < VIEW_H + bandH; y += bandH) {
            if (zone.id === 'neon') {
                // City skyline blocks
                ctx.fillRect(-pad, y, Math.max(0, ROAD_X - 42 + pad), 78);
                ctx.fillRect(ROAD_X + ROAD_W + 42, y + 36, Math.max(0, VIEW_W - (ROAD_X + ROAD_W) + pad), 88);
                // Lit city windows
                ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
                for (let wy = y + 12; wy < y + 66; wy += 18) {
                    for (let wx = 12; wx < ROAD_X - 58; wx += 26) {
                        ctx.fillRect(wx, wy, 10, 6);
                    }
                    for (let wx = ROAD_X + ROAD_W + 56; wx < VIEW_W - 14; wx += 26) {
                        ctx.fillRect(wx, wy + 36, 10, 6);
                    }
                }
                ctx.fillStyle = blend.shoulderFar;
            } else if (zone.id === 'canyon') {
                // Layered canyon mesa ledges
                ctx.fillRect(-pad, y, Math.max(0, ROAD_X - 28 + pad), 44);
                ctx.fillRect(ROAD_X + ROAD_W + 28, y + 60, Math.max(0, VIEW_W - (ROAD_X + ROAD_W) + pad), 52);
            } else {
                // Sunset dunes or storm hills
                ctx.beginPath();
                ctx.ellipse(ROAD_X * 0.42, y + 40, ROAD_X * 0.55, 58, 0, 0, Math.PI * 2);
                ctx.ellipse(ROAD_X + ROAD_W + (VIEW_W - (ROAD_X + ROAD_W)) * 0.58, y + 90, (VIEW_W - (ROAD_X + ROAD_W)) * 0.55, 62, 0, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // Midground parallax props (palms, neon towers, bridge pillars, pines)
        for (const p of sceneryProps) {
            const px = p.side < 0 ? (ROAD_X - 18 - p.offset) : (ROAD_X + ROAD_W + 18 + p.offset);
            if (px < -60 || px > VIEW_W + 60) continue;
            ctx.save();
            ctx.translate(px, p.y);
            ctx.scale(p.scale, p.scale);

            if (zone.id === 'sunset') {
                // Palm tree canopy top-down silhouette
                ctx.fillStyle = 'rgba(0,0,0,0.28)';
                ctx.beginPath();
                ctx.arc(6, 6, 18, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#1f3a2e';
                ctx.lineWidth = 4.5;
                for (let f = 0; f < 6; f++) {
                    const ang = (f / 6) * Math.PI * 2 + p.seed * 3;
                    ctx.beginPath();
                    ctx.moveTo(0, 0);
                    ctx.lineTo(Math.cos(ang) * 22, Math.sin(ang) * 22);
                    ctx.stroke();
                }
                ctx.fillStyle = '#3f2e21';
                ctx.beginPath();
                ctx.arc(0, 0, 5, 0, Math.PI * 2);
                ctx.fill();
            } else if (zone.id === 'neon') {
                // Glowing neon pylon / tower roof
                ctx.fillStyle = '#172038';
                ctx.fillRect(-16, -16, 32, 32);
                ctx.strokeStyle = p.seed > 0.5 ? '#ec4899' : '#38bdf8';
                ctx.lineWidth = 2;
                ctx.strokeRect(-14, -14, 28, 28);
            } else if (zone.id === 'canyon') {
                // Red-rock boulder / bridge pylon
                ctx.fillStyle = '#7c2d12';
                ctx.beginPath();
                ctx.roundRect(-18, -14, 36, 28, 8);
                ctx.fill();
                ctx.fillStyle = '#9a3412';
                ctx.beginPath();
                ctx.roundRect(-12, -8, 22, 16, 5);
                ctx.fill();
            } else {
                // Storm pine tree top-down
                ctx.fillStyle = '#0f2922';
                ctx.beginPath();
                ctx.arc(0, 0, 18, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#173b31';
                ctx.beginPath();
                ctx.arc(-2, -2, 11, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }
    }
}

function drawHighway(blend) {
    ctx.save();
    ctx.translate(ROAD_X, 0);

    // Road drop-shadow over canyon / shoulders
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(-10, -80, ROAD_W + 20, VIEW_H + 160);

    // Shoulder aprons
    ctx.fillStyle = blend.asphaltEdge;
    ctx.fillRect(0, -80, ROAD_W, VIEW_H + 160);

    // Main Asphalt surface
    ctx.fillStyle = blend.asphalt;
    ctx.fillRect(ASPHALT_LEFT, -80, ASPHALT_RIGHT - ASPHALT_LEFT, VIEW_H + 160);

    // Subtle asphalt lane wear tracks
    ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
    for (const lx of LANES) {
        ctx.fillRect(lx - 14, -80, 6, VIEW_H + 160);
        ctx.fillRect(lx + 8, -80, 6, VIEW_H + 160);
    }

    // Canyon overpass bridge expansion joints
    if (getActiveZone().id === 'canyon') {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
        const jointGap = 120;
        const jOff = sceneryScroll % jointGap;
        for (let y = -jointGap + jOff; y < VIEW_H + jointGap; y += jointGap) {
            ctx.fillRect(ASPHALT_LEFT, y, ASPHALT_RIGHT - ASPHALT_LEFT, 4);
        }
    }

    // Guardrails & Rumble Strips
    const rumbleH = 32;
    const rOff = roadScroll % (rumbleH * 2);
    for (let y = -rumbleH * 2 + rOff; y < VIEW_H + rumbleH * 2; y += rumbleH) {
        const isAccent = Math.floor((y - rOff) / rumbleH) % 2 === 0;
        ctx.fillStyle = isAccent ? blend.railAccent : 'rgba(255,255,255,0.75)';
        ctx.fillRect(ASPHALT_LEFT - 5, y, 5, rumbleH);
        ctx.fillRect(ASPHALT_RIGHT, y, 5, rumbleH);
    }

    // Metallic outer barrier rails
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(6, -80, 4, VIEW_H + 160);
    ctx.fillRect(ROAD_W - 10, -80, 4, VIEW_H + 160);

    // Center divider (double yellow in Two-Way mode, dashed in One-Way)
    const midX = (LANES[1] + LANES[2]) / 2;
    if (twoWayMode) {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(midX - 4, -80, 2.5, VIEW_H + 160);
        ctx.fillRect(midX + 1.5, -80, 2.5, VIEW_H + 160);
    }

    // Dashed Lane Dividers
    ctx.strokeStyle = getActiveZone().dashColor;
    ctx.lineWidth = 3;
    ctx.setLineDash([28, 36]);
    ctx.lineDashOffset = -roadScroll;
    for (let i = 1; i < LANES.length; i++) {
        if (twoWayMode && i === 2) continue;
        const lx = (LANES[i - 1] + LANES[i]) / 2;
        ctx.beginPath();
        ctx.moveTo(lx, -80);
        ctx.lineTo(lx, VIEW_H + 80);
        ctx.stroke();
    }
    ctx.setLineDash([]);

    // Tire Skid Marks
    for (const s of skidMarks) {
        ctx.fillStyle = `rgba(10, 12, 16, ${s.alpha})`;
        ctx.fillRect(s.x1 - 2.5, s.y, 5, 16);
        ctx.fillRect(s.x2 - 2.5, s.y, 5, 16);
    }

    // Wet Asphalt Reflections in Rainstorm
    if (blend.rainAlpha > 0.05) {
        ctx.fillStyle = `rgba(125, 211, 252, ${0.06 * blend.rainAlpha})`;
        for (let y = -120 + (sceneryScroll % 120); y < VIEW_H + 120; y += 120) {
            ctx.fillRect(ASPHALT_LEFT + 18, y, ASPHALT_RIGHT - ASPHALT_LEFT - 36, 26);
        }
    }

    // Overhead Streetlights & Light Cones (Midnight & Storm)
    if (blend.streetlightsAlpha > 0.04) {
        const lampStep = 240;
        const lOff = sceneryScroll % lampStep;
        for (let y = -lampStep + lOff; y < VIEW_H + lampStep; y += lampStep) {
            // Warm/cool pools of light on asphalt
            const poolColor = getActiveZone().id === 'storm' ? '56, 189, 248' : '251, 191, 36';
            for (const sideX of [ASPHALT_LEFT + 34, ASPHALT_RIGHT - 34]) {
                const rad = ctx.createRadialGradient(sideX, y, 4, sideX, y, 88);
                rad.addColorStop(0, `rgba(${poolColor}, ${0.20 * blend.streetlightsAlpha})`);
                rad.addColorStop(1, `rgba(${poolColor}, 0)`);
                ctx.fillStyle = rad;
                ctx.beginPath();
                ctx.arc(sideX, y, 88, 0, Math.PI * 2);
                ctx.fill();
            }
            // Lamp arms
            ctx.fillStyle = '#475569';
            ctx.fillRect(0, y - 2, 42, 4);
            ctx.fillRect(ROAD_W - 42, y - 2, 42, 4);
            ctx.fillStyle = `rgba(254, 240, 138, ${0.9 * blend.streetlightsAlpha})`;
            ctx.beginPath();
            ctx.arc(40, y, 4, 0, Math.PI * 2);
            ctx.arc(ROAD_W - 40, y, 4, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    ctx.restore();
}

function drawSlipstreamFX() {
    if (!slipstreamTarget || slipstreamCharge < 0.08) return;
    ctx.save();
    ctx.translate(ROAD_X, 0);
    const car = slipstreamTarget;
    const startY = car.y + car.h * 0.5;
    const endY = player.y - PLAYER_H * 0.35;
    if (endY <= startY) { ctx.restore(); return; }

    ctx.strokeStyle = `rgba(56, 189, 248, ${0.22 + slipstreamCharge * 0.55})`;
    ctx.lineWidth = 2 + slipstreamCharge * 1.5;
    ctx.setLineDash([14, 14]);
    ctx.lineDashOffset = -(roadScroll * 2.2);

    for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(car.x + side * (car.w * 0.44), startY);
        ctx.quadraticCurveTo(
            lerp(car.x, player.x, 0.5) + side * 26,
            lerp(startY, endY, 0.5),
            player.x + side * (PLAYER_W * 0.45),
            endY
        );
        ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
}

function drawVehicle(x, y, w, h, opts) {
    ctx.save();
    ctx.translate(x, y);
    if (opts.rotation) ctx.rotate(opts.rotation);
    if (opts.oncoming) ctx.rotate(Math.PI);

    // Drop shadow (shifts subtly with bank angle!)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.roundRect(-w / 2 + 4, -h / 2 + 6, w, h, opts.kind === 'semi' ? 5 : 10);
    ctx.fill();

    // Semi-truck custom detailed geometry
    if (opts.kind === 'semi') {
        // Long cargo trailer
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2 + 34, w, h - 34, 4);
        ctx.fill();
        // Ribbed roof lines
        ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
        for (let ry = -h / 2 + 44; ry < h / 2 - 8; ry += 14) {
            ctx.fillRect(-w / 2 + 3, ry, w - 6, 3);
        }
        // Trailer side accent stripe
        ctx.fillStyle = opts.color;
        ctx.fillRect(-w / 2 + 4, -h / 2 + 38, 4, h - 42);
        ctx.fillRect(w / 2 - 8, -h / 2 + 38, 4, h - 42);

        // Tractor Cab (front = top = -h/2)
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.roundRect(-w / 2 + 2, -h / 2, w - 4, 32, 6);
        ctx.fill();
        // Cab windshield
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.roundRect(-w / 2 + 6, -h / 2 + 7, w - 12, 10, 3);
        ctx.fill();
        // Cab headlights (front = -h/2)
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(-w / 2 + 5, -h / 2 + 1, 7, 3);
        ctx.fillRect(w / 2 - 12, -h / 2 + 1, 7, 3);
        if (opts.oncoming) {
            const beamGrad = ctx.createLinearGradient(0, -h / 2, 0, -h / 2 - 130);
            beamGrad.addColorStop(0, `rgba(254, 240, 138, ${opts.headlightAlpha * 0.85})`);
            beamGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
            ctx.fillStyle = beamGrad;
            ctx.beginPath();
            ctx.moveTo(-w / 2 + 4, -h / 2);
            ctx.lineTo(-w / 2 - 38, -h / 2 - 130);
            ctx.lineTo(w / 2 + 38, -h / 2 - 130);
            ctx.lineTo(w / 2 - 4, -h / 2);
            ctx.closePath();
            ctx.fill();
        }
        // Trailer rear brake / clearance lights (back = +h/2)
        ctx.fillStyle = opts.braking ? '#ff3b3b' : '#ef4444';
        ctx.fillRect(-w / 2 + 3, h / 2 - 4, 10, 4);
        ctx.fillRect(w / 2 - 13, h / 2 - 4, 10, 4);
        // Side amber marker lights
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(-w / 2, 0, 2, 6);
        ctx.fillRect(w / 2 - 2, 0, 2, 6);
        ctx.restore();
        return;
    }

    // Wheels
    ctx.fillStyle = '#0f172a';
    const wheelH = h * 0.22;
    ctx.fillRect(-w / 2 - 3, -h / 2 + 10, 4, wheelH);
    ctx.fillRect(w / 2 - 1, -h / 2 + 10, 4, wheelH);
    ctx.fillRect(-w / 2 - 3, h / 2 - 10 - wheelH, 4, wheelH);
    ctx.fillRect(w / 2 - 1, h / 2 - 10 - wheelH, 4, wheelH);

    // Car Body with metallic vertical sheen
    const bodyGrad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
    bodyGrad.addColorStop(0, opts.isCrashed ? '#475569' : opts.color);
    bodyGrad.addColorStop(0.5, opts.isCrashed ? '#64748b' : opts.color);
    bodyGrad.addColorStop(1, opts.isCrashed ? '#334155' : opts.color);
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, opts.kind === 'suv' ? 7 : 10);
    ctx.fill();

    // Specular highlight along roof & hood
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.beginPath();
    ctx.roundRect(-w / 2 + 3, -h / 2 + 3, w * 0.36, h - 6, 6);
    ctx.fill();

    // Racing Stripes (Player or Muscle)
    if (opts.stripe || opts.kind === 'muscle') {
        ctx.fillStyle = opts.stripe || 'rgba(255,255,255,0.78)';
        ctx.fillRect(-4.5, -h / 2 + 2, 3, h - 4);
        ctx.fillRect(1.5, -h / 2 + 2, 3, h - 4);
    }

    // Front Windshield
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.beginPath();
    ctx.roundRect(-w / 2 + 5, -h / 2 + h * 0.22, w - 10, h * 0.21, 4);
    ctx.fill();

    // Cabin Roof
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.beginPath();
    ctx.roundRect(-w / 2 + 6, -h / 2 + h * 0.44, w - 12, h * 0.24, 4);
    ctx.fill();

    // Rear Glass
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.beginPath();
    ctx.roundRect(-w / 2 + 6, h / 2 - h * 0.26, w - 12, h * 0.14, 3);
    ctx.fill();

    // Rear Spoiler (Player or Muscle)
    if (opts.isPlayer || opts.kind === 'muscle') {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-w / 2 + 2, h / 2 - 7, w - 4, 4);
    }

    // SUV Roof Rack bars
    if (opts.kind === 'suv') {
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-w / 2 + 8, -4); ctx.lineTo(w / 2 - 8, -4);
        ctx.moveTo(-w / 2 + 8, 12); ctx.lineTo(w / 2 - 8, 12);
        ctx.stroke();
    }

    // Headlights (front = -h/2)
    const hlColor = opts.isPlayer ? (honkFlashTimer > 0 ? '#ffffff' : '#e0f2fe') : '#fef08a';
    ctx.fillStyle = hlColor;
    ctx.fillRect(-w / 2 + 4, -h / 2 + 1, 8, 4);
    ctx.fillRect(w / 2 - 12, -h / 2 + 1, 8, 4);

    // Headlight Cones (Player & Oncoming traffic)
    if (opts.isPlayer || opts.oncoming) {
        const coneLen = opts.isPlayer ? (honkFlashTimer > 0 ? 270 : 210) : 130;
        const coneAlpha = opts.isPlayer
            ? (honkFlashTimer > 0 ? 0.36 : opts.headlightAlpha)
            : (opts.headlightAlpha * 0.85);
        const beamGrad = ctx.createLinearGradient(0, -h / 2, 0, -h / 2 - coneLen);
        beamGrad.addColorStop(0, opts.isPlayer ? `rgba(224, 242, 254, ${coneAlpha})` : `rgba(254, 240, 138, ${coneAlpha})`);
        beamGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(-w / 2 + 4, -h / 2);
        ctx.lineTo(-w / 2 - 46, -h / 2 - coneLen);
        ctx.lineTo(w / 2 + 46, -h / 2 - coneLen);
        ctx.lineTo(w / 2 - 4, -h / 2);
        ctx.closePath();
        ctx.fill();
    }

    // Taillights / Brake Lights (rear = +h/2)
    const braking = opts.braking || (opts.isPlayer && keys.brake);
    ctx.fillStyle = braking ? '#ff2a2a' : '#dc2626';
    ctx.fillRect(-w / 2 + 4, h / 2 - 4, 9, 4);
    ctx.fillRect(w / 2 - 13, h / 2 - 4, 9, 4);
    if (braking) {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
        ctx.beginPath();
        ctx.arc(-w / 2 + 8, h / 2, 11, 0, Math.PI * 2);
        ctx.arc(w / 2 - 8, h / 2, 11, 0, Math.PI * 2);
        ctx.fill();
    }

    // Turn Signal Blinkers (for lane-changing traffic!)
    if (opts.blinkerDir && Math.floor(performance.now() / 130) % 2 === 0) {
        const bx = opts.blinkerDir < 0 ? -w / 2 - 1 : w / 2 - 5;
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(bx, -h / 2 + 2, 6, 6);
        ctx.fillRect(bx, h / 2 - 8, 6, 6);
        // Glowing halo + subtle directional chevron so player spots merges immediately
        ctx.fillStyle = 'rgba(245, 158, 11, 0.45)';
        ctx.beginPath();
        ctx.arc(bx + 3, h / 2 - 5, 11, 0, Math.PI * 2);
        ctx.fill();

        const chevX = opts.blinkerDir < 0 ? -w / 2 - 14 : w / 2 + 14;
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(chevX - opts.blinkerDir * 4, -6);
        ctx.lineTo(chevX + opts.blinkerDir * 3, 0);
        ctx.lineTo(chevX - opts.blinkerDir * 4, 6);
        ctx.stroke();
    }

    // Player-only Nitro Fiery Exhaust & Energy Shield
    if (opts.isPlayer) {
        if (nitroActive && motionOn()) {
            const flick = 10 + Math.random() * 14;
            for (const ex of [-9, 9]) {
                // Outer orange flame
                ctx.fillStyle = 'rgba(251, 146, 60, 0.9)';
                ctx.beginPath();
                ctx.moveTo(ex - 5, h / 2);
                ctx.lineTo(ex, h / 2 + 22 + flick);
                ctx.lineTo(ex + 5, h / 2);
                ctx.closePath();
                ctx.fill();
                // Inner blue-white plasma core
                ctx.fillStyle = '#e0f2fe';
                ctx.beginPath();
                ctx.moveTo(ex - 2.6, h / 2);
                ctx.lineTo(ex, h / 2 + 12 + flick * 0.55);
                ctx.lineTo(ex + 2.6, h / 2);
                ctx.closePath();
                ctx.fill();
            }
        }

        if (activeShield) {
            const pulseR = 46 + Math.sin(player.shieldPulse) * 2.5;
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
            ctx.lineWidth = 3;
            ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
            ctx.beginPath();
            ctx.ellipse(0, 0, w * 0.78, pulseR, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }
    }

    ctx.restore();
}

function drawCoinsAndPickups() {
    ctx.save();
    ctx.translate(ROAD_X, 0);

    // Coins
    for (const c of roadCoins) {
        const stretch = Math.max(0.32, Math.abs(Math.cos(c.spin)));
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.scale(stretch, 1);
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(0, 0, c.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = '#713f12';
        ctx.font = '800 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('$', 0, 0.5);
        ctx.restore();
    }

    // Tactical Pickups
    for (const p of pickups) {
        const halo = p.r + 5 + Math.sin(p.pulse) * 2.5;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.fillStyle = p.glow;
        ctx.beginPath();
        ctx.arc(0, 0, halo, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = '800 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.icon, 0, 0.5);
        ctx.restore();
    }

    ctx.restore();
}

function drawWeatherAndSpeedFX(blend) {
    // Rain streaks
    if (blend.rainAlpha > 0.04 && motionOn()) {
        ctx.save();
        ctx.strokeStyle = `rgba(186, 230, 253, ${0.38 * blend.rainAlpha})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        for (const r of rainDrops) {
            const rx = r.x * VIEW_W;
            const ry = r.y * VIEW_H;
            ctx.moveTo(rx, ry);
            ctx.lineTo(rx - 4, ry + r.len);
        }
        ctx.stroke();
        ctx.restore();
    }

    // Distant lightning flash
    if (lightningAlpha > 0.01 && motionOn()) {
        ctx.fillStyle = `rgba(224, 242, 254, ${lightningAlpha})`;
        ctx.fillRect(-60, -60, VIEW_W + 120, VIEW_H + 120);
    }

    // High-speed & Nitro Speed Lines + Vignette
    const fastFactor = nitroActive ? 1.0 : clamp((speedMph - 165) / 80, 0, 0.55);
    if (fastFactor > 0.05 && motionOn()) {
        ctx.save();
        ctx.strokeStyle = nitroActive
            ? `rgba(251, 191, 36, ${0.30 * fastFactor})`
            : `rgba(255, 255, 255, ${0.18 * fastFactor})`;
        ctx.lineWidth = nitroActive ? 2.2 : 1.4;
        for (const sl of speedLines) {
            const sx = sl.side < 0 ? Math.max(8, ROAD_X + 20 - sl.offset * 0.45) : Math.min(VIEW_W - 8, ROAD_X + ROAD_W - 20 + sl.offset * 0.45);
            ctx.beginPath();
            ctx.moveTo(sx, sl.y);
            ctx.lineTo(sx, sl.y + sl.len * (nitroActive ? 1.55 : 1));
            ctx.stroke();
        }
        ctx.restore();
    }
}

function drawCockpitHUD() {
    if (gameState !== STATE_PLAYING) return;

    ctx.save();
    ctx.translate(ROAD_X, 0);

    const compactTopDash = isTouchLayout && VIEW_W < 620;

    // Active tactical buff badges
    const buffs = [];
    if (activeShield) buffs.push({ text: 'SHIELD', color: '#38bdf8' });
    if (doubleScoreTimer > 0) buffs.push({ text: `2X ${Math.ceil(doubleScoreTimer)}s`, color: '#22c55e' });
    if (magnetTimer > 0) buffs.push({ text: `MAG ${Math.ceil(magnetTimer)}s`, color: '#a855f7' });

    if (compactTopDash) {
        // Slim zero-overlap cockpit bar tucked right below top HUD pills on portrait phones
        const dashW = ROAD_W - 24;
        const dashH = 34;
        const dashX = 12;
        const dashY = 56;

        ctx.fillStyle = 'rgba(10, 15, 28, 0.82)';
        ctx.strokeStyle = nitroActive ? '#fb923c' : 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(dashX, dashY, dashW, dashH, 8);
        ctx.fill();
        ctx.stroke();

        // Speed + Gear left
        ctx.textAlign = 'left';
        ctx.fillStyle = nitroActive ? '#fdba74' : '#f8fafc';
        ctx.font = '800 14px "JetBrains Mono", monospace';
        ctx.fillText(`${Math.round(speedMph)} MPH`, dashX + 10, dashY + 15);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 9px "JetBrains Mono", monospace';
        ctx.fillText(`G${currentGear} · ${(distanceM / 1000).toFixed(1)}km`, dashX + 10, dashY + 27);

        // Nitro bar right side
        const barX = dashX + 104;
        const barY = dashY + 15;
        const barW = dashW - 114;
        const barH = 11;
        ctx.fillStyle = 'rgba(30, 41, 59, 0.95)';
        ctx.beginPath();
        ctx.roundRect(barX, barY, barW, barH, 5);
        ctx.fill();

        const nFrac = clamp(nitro / 100, 0, 1);
        const nGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
        if (nitroActive) {
            nGrad.addColorStop(0, '#f97316');
            nGrad.addColorStop(1, '#fef08a');
        } else if (nitro >= 15) {
            nGrad.addColorStop(0, '#0284c7');
            nGrad.addColorStop(1, '#38bdf8');
        } else {
            nGrad.addColorStop(0, '#475569');
            nGrad.addColorStop(1, '#64748b');
        }
        ctx.fillStyle = nGrad;
        ctx.beginPath();
        ctx.roundRect(barX + 1, barY + 1, Math.max(0, (barW - 2) * nFrac), barH - 2, 4);
        ctx.fill();

        ctx.fillStyle = nitroActive ? '#fef08a' : '#38bdf8';
        ctx.font = '800 8px "JetBrains Mono", monospace';
        ctx.fillText(nitroActive ? 'NITRO OVERDRIVE' : 'NITRO', barX, barY - 3);

        // Active buff pills directly below slim dash
        if (buffs.length) {
            let bx = dashX;
            for (const b of buffs) {
                ctx.fillStyle = 'rgba(10, 15, 28, 0.84)';
                ctx.strokeStyle = b.color;
                ctx.lineWidth = 1.3;
                ctx.beginPath();
                ctx.roundRect(bx, dashY + dashH + 5, 64, 16, 4);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = b.color;
                ctx.font = '800 8.5px "JetBrains Mono", monospace';
                ctx.textAlign = 'center';
                ctx.fillText(b.text, bx + 32, dashY + dashH + 16);
                bx += 70;
            }
        }
    }

    // Stage Transition Banner (top of road)
    if (stageBanner) {
        const t = stageBanner.timer;
        const alpha = t > stageBanner.maxTimer - 0.35
            ? (stageBanner.maxTimer - t) / 0.35
            : (t < 0.45 ? t / 0.45 : 1);
        ctx.save();
        ctx.globalAlpha = clamp(alpha, 0, 1);
        const by = compactTopDash ? (buffs.length ? 118 : 98) : 58;
        ctx.fillStyle = 'rgba(10, 15, 28, 0.86)';
        ctx.strokeStyle = stageBanner.accent;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(42, by, ROAD_W - 84, 48, 10);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = stageBanner.accent;
        ctx.font = '800 10px "JetBrains Mono", monospace';
        ctx.fillText(stageBanner.title, ROAD_W / 2, by + 17);
        ctx.fillStyle = '#f8fafc';
        ctx.font = '800 13px Inter, sans-serif';
        ctx.fillText(stageBanner.subtitle, ROAD_W / 2, by + 36);
        ctx.restore();
    }

    // Active Combo Meter right below top-center
    if (comboCount >= 1 && comboTimer > 0) {
        const mult = Math.min(8, comboCount + 1);
        const frac = clamp(comboTimer / comboMaxTime, 0, 1);
        const baseTop = compactTopDash ? (buffs.length ? 118 : 98) : 64;
        const cy = stageBanner ? baseTop + 56 : baseTop;
        const bw = 136;
        const bx = (ROAD_W - bw) / 2;
        ctx.fillStyle = 'rgba(10, 15, 28, 0.78)';
        ctx.beginPath();
        ctx.roundRect(bx, cy, bw, 22, 6);
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.roundRect(bx + 2, cy + 16, (bw - 4) * frac, 4, 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.font = '800 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`COMBO x${mult}`, ROAD_W / 2, cy + 12);
    }

    // Slipstream indicator pill near player
    if (slipstreamCharge > 0.12) {
        const sw = 84;
        const sx = clamp(player.x - sw / 2, 24, ROAD_W - sw - 24);
        const sy = player.y - PLAYER_H * 0.78;
        ctx.fillStyle = 'rgba(10, 15, 28, 0.78)';
        ctx.beginPath();
        ctx.roundRect(sx, sy, sw, 14, 4);
        ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.roundRect(sx + 2, sy + 2, (sw - 4) * slipstreamCharge, 10, 3);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 8px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('SLIPSTREAM', sx + sw / 2, sy + 10);
    }

    if (!compactTopDash) {
        // Desktop & landscape bottom cockpit dash
        const dashW = 248;
        const dashH = 54;
        const dashX = (ROAD_W - dashW) / 2;
        const dashY = VIEW_H - 68;

        if (buffs.length) {
            let bx = dashX;
            for (const b of buffs) {
                ctx.fillStyle = 'rgba(10, 15, 28, 0.84)';
                ctx.strokeStyle = b.color;
                ctx.lineWidth = 1.4;
                ctx.beginPath();
                ctx.roundRect(bx, dashY - 22, 66, 17, 5);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = b.color;
                ctx.font = '800 9px "JetBrains Mono", monospace';
                ctx.textAlign = 'center';
                ctx.fillText(b.text, bx + 33, dashY - 10);
                bx += 72;
            }
        }

        // Cockpit card
        ctx.fillStyle = 'rgba(10, 15, 28, 0.84)';
        ctx.strokeStyle = nitroActive ? '#fb923c' : 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(dashX, dashY, dashW, dashH, 10);
        ctx.fill();
        ctx.stroke();

        // Speed & Gear
        ctx.textAlign = 'left';
        ctx.fillStyle = nitroActive ? '#fdba74' : '#f8fafc';
        ctx.font = '800 22px "JetBrains Mono", monospace';
        ctx.fillText(String(Math.round(speedMph)).padStart(3, ' '), dashX + 12, dashY + 26);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 9px "JetBrains Mono", monospace';
        ctx.fillText(`MPH · G${currentGear}`, dashX + 14, dashY + 42);

        // Distance readout
        ctx.textAlign = 'right';
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.fillText(`${(distanceM / 1000).toFixed(2)} km`, dashX + dashW - 12, dashY + 17);

        // Nitro Bar
        const barX = dashX + 82;
        const barY = dashY + 26;
        const barW = dashW - 94;
        const barH = 12;
        ctx.fillStyle = 'rgba(30, 41, 59, 0.95)';
        ctx.beginPath();
        ctx.roundRect(barX, barY, barW, barH, 6);
        ctx.fill();

        const nFrac = clamp(nitro / 100, 0, 1);
        const nGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
        if (nitroActive) {
            nGrad.addColorStop(0, '#f97316');
            nGrad.addColorStop(1, '#fef08a');
        } else if (nitro >= 15) {
            nGrad.addColorStop(0, '#0284c7');
            nGrad.addColorStop(1, '#38bdf8');
        } else {
            nGrad.addColorStop(0, '#475569');
            nGrad.addColorStop(1, '#64748b');
        }
        ctx.fillStyle = nGrad;
        ctx.beginPath();
        ctx.roundRect(barX + 1, barY + 1, Math.max(0, (barW - 2) * nFrac), barH - 2, 5);
        ctx.fill();

        ctx.textAlign = 'left';
        ctx.fillStyle = nitroActive ? '#fef08a' : '#38bdf8';
        ctx.font = '800 9px "JetBrains Mono", monospace';
        ctx.fillText(nitroActive ? 'OVERDRIVE!' : 'NITRO [SHIFT/SPACE]', barX, barY - 5);
    }

    ctx.restore();
}

function render() {
    ctx.setTransform(baseScale * dpr, 0, 0, baseScale * dpr, 0, 0);

    const blend = getBlendedZoneColors();
    const vehicleSkin = VEHICLES.find(v => v.id === equippedVehicle) || VEHICLES[0];

    ctx.save();
    // Apply subtle camera zoom punch around player's forward anchor
    if (Math.abs(camZoom - 1) > 0.001 && motionOn()) {
        const cx = VIEW_W / 2;
        const cy = player.y - 40;
        ctx.translate(cx, cy);
        ctx.scale(camZoom, camZoom);
        ctx.translate(-cx, -cy);
    }

    // Screen shake
    if (shakeMag > 0.1 && motionOn()) {
        ctx.translate((Math.random() - 0.5) * shakeMag, (Math.random() - 0.5) * shakeMag);
    }

    drawBackdropAndScenery(blend);
    drawHighway(blend);
    drawCoinsAndPickups();
    drawSlipstreamFX();

    // Entities on road
    ctx.save();
    ctx.translate(ROAD_X, 0);

    for (const car of traffic) {
        drawVehicle(car.x, car.y, car.w, car.h, {
            kind: car.kind,
            color: car.color,
            oncoming: car.oncoming,
            braking: car.braking,
            blinkerDir: car.blinkerDir,
            isCrashed: car.isCrashed,
            rotation: car.isCrashed ? car.rotation : car.angle,
            headlightAlpha: blend.headlightAlpha
        });
    }

    // Multiplayer Opponent Ghost Cars (positioned relative to distanceM gap)
    if (mpIsActive()) {
        Object.values(mpHighway.players).forEach((p) => {
            if (p.id === mpHighway.localId || !p.alive) return;
            const gapM = (p.distanceM || 0) - distanceM;
            const ghostY = player.y - gapM * 18;
            const gx = clamp(p.x != null ? p.x : LANES[1], ASPHALT_LEFT + 22, ASPHALT_RIGHT - 22);
            if (ghostY > -PLAYER_H && ghostY < VIEW_H + PLAYER_H) {
                ctx.save();
                ctx.globalAlpha = 0.52;
                drawVehicle(gx, ghostY, PLAYER_W, PLAYER_H, {
                    isPlayer: true,
                    kind: 'player',
                    color: p.color,
                    stripe: '#ffffff',
                    rotation: 0,
                    headlightAlpha: blend.headlightAlpha * 0.5
                });
                ctx.globalAlpha = 0.94;
                ctx.font = '800 10px "JetBrains Mono", monospace';
                ctx.textAlign = 'center';
                ctx.strokeStyle = 'rgba(0,0,0,0.85)';
                ctx.lineWidth = 3;
                const tag = `${String(p.name || 'Rival').slice(0, 9)} ${gapM >= 0 ? '+' : ''}${Math.round(gapM)}m`;
                ctx.strokeText(tag, gx, ghostY - PLAYER_H * 0.62);
                ctx.fillStyle = p.color;
                ctx.fillText(tag, gx, ghostY - PLAYER_H * 0.62);
                ctx.restore();
            } else {
                const isAhead = ghostY <= -PLAYER_H;
                const edgeY = isAhead ? 68 : VIEW_H - 36;
                ctx.save();
                ctx.globalAlpha = 0.88;
                ctx.font = '800 10px "JetBrains Mono", monospace';
                ctx.textAlign = 'center';
                ctx.strokeStyle = 'rgba(0,0,0,0.85)';
                ctx.lineWidth = 3;
                const tag = `${isAhead ? '▲' : '▼'} ${String(p.name || 'Rival').slice(0, 8)} ${gapM >= 0 ? '+' : ''}${Math.round(gapM)}m`;
                ctx.strokeText(tag, gx, edgeY);
                ctx.fillStyle = p.color;
                ctx.fillText(tag, gx, edgeY);
                ctx.restore();
            }
        });
    }

    // Player Car (blink softly during shield invulnerability)
    const showPlayer = player.invulnTimer <= 0 || Math.floor(player.invulnTimer * 18) % 2 === 0;
    if (showPlayer) {
        drawVehicle(player.x, player.y, PLAYER_W, PLAYER_H, {
            isPlayer: true,
            kind: 'player',
            color: vehicleSkin.color,
            stripe: vehicleSkin.stripe,
            rotation: player.angle,
            headlightAlpha: blend.headlightAlpha
        });
    }

    // Particles
    for (const p of particles) {
        ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating Callouts
    for (const f of floatPopups) {
        ctx.save();
        ctx.globalAlpha = clamp(f.life / (f.maxLife * 0.4), 0, 1);
        ctx.font = `800 ${Math.round(13 * f.scale)}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.78)';
        ctx.lineWidth = 3.5;
        ctx.strokeText(f.text, f.x, f.y);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
    }

    ctx.restore();

    drawWeatherAndSpeedFX(blend);
    ctx.restore();

    // Un-zoomed crisp Cockpit HUD on top
    drawCockpitHUD();
}

// ----- MAIN ANIMATION LOOP -----
let lastTimestamp = 0;
function gameLoop(ts) {
    if (!lastTimestamp) lastTimestamp = ts;
    const dt = clamp((ts - lastTimestamp) / 1000, 0.001, 0.05);
    lastTimestamp = ts;

    update(dt);
    render();
    requestAnimationFrame(gameLoop);
}

// ============================================================
//  CONTROLS (Keyboard, Touch Buttons & Smooth Road Drag)
// ============================================================

function bindHoldButton(id, onDown, onUp) {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        initAudio();
        el.classList.add('pressed');
        onDown();
    });
    const release = (e) => {
        e.preventDefault();
        el.classList.remove('pressed');
        onUp();
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('pointerleave', release);
}

bindHoldButton('tLeft',  () => { keys.left = true;  touchDragActive = false; }, () => { keys.left = false; });
bindHoldButton('tRight', () => { keys.right = true; touchDragActive = false; }, () => { keys.right = false; });
bindHoldButton('tBrake', () => { keys.brake = true; }, () => { keys.brake = false; });
bindHoldButton('tNitro', () => { keys.nitro = true; }, () => { keys.nitro = false; });

// Smooth direct touch-drag steering on canvas (works alongside thumb buttons!)
let activeDragPointerId = null;

function clearInputs() {
    keys.left = keys.right = keys.gas = keys.brake = keys.nitro = false;
    touchDragActive = false;
    touchTargetRoadX = null;
    activeDragPointerId = null;
    ['tLeft', 'tRight', 'tBrake', 'tNitro'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.remove('pressed');
    });
}

function clientXToRoadX(clientX) {
    const rect = canvas.getBoundingClientRect();
    const worldX = (clientX - rect.left) / baseScale;
    return clamp(worldX - ROAD_X, ASPHALT_LEFT + PLAYER_W / 2 + 4, ASPHALT_RIGHT - PLAYER_W / 2 - 4);
}

canvas.addEventListener('pointerdown', (e) => {
    if (anyModalOpen()) return;
    if (gameState !== STATE_PLAYING || paused) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    initAudio();
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
        activeDragPointerId = e.pointerId;
        touchDragActive = true;
        touchTargetRoadX = clientXToRoadX(e.clientX);
    }
});

canvas.addEventListener('pointermove', (e) => {
    if (!touchDragActive || e.pointerId !== activeDragPointerId) return;
    touchTargetRoadX = clientXToRoadX(e.clientX);
});

function endCanvasDrag(e) {
    if (e.pointerId === activeDragPointerId) {
        activeDragPointerId = null;
        touchDragActive = false;
        touchTargetRoadX = null;
    }
}
canvas.addEventListener('pointerup', endCanvasDrag);
canvas.addEventListener('pointercancel', endCanvasDrag);
window.addEventListener('pointerup', endCanvasDrag);
window.addEventListener('pointercancel', endCanvasDrag);

// Keyboard
window.addEventListener('keydown', (e) => {
    if (shopOverlay.classList.contains('open')) {
        if (e.key === 'Escape') openGarage(false);
        return;
    }
    if (helpOverlay.classList.contains('open')) {
        if (e.key === 'Escape') closeHelp();
        return;
    }
    if (mobileMenuOverlay.classList.contains('open')) {
        if (e.key === 'Escape') openMobileMenu(false);
        return;
    }

    if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        if (gameState === STATE_PLAYING) {
            e.preventDefault();
            setPaused(!paused, true);
        }
        return;
    }

    if (gameState === STATE_START || gameState === STATE_GAMEOVER) {
        if (!mpIsActive() && (e.code === 'Space' || e.code === 'Enter')) {
            e.preventDefault();
            resetGame();
        }
        return;
    }

    if (paused) return;
    initAudio();

    const k = e.key;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Shift'].includes(k)) {
        e.preventDefault();
    }

    if (k === 'ArrowLeft' || k === 'a' || k === 'A') { keys.left = true; touchDragActive = false; }
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') { keys.right = true; touchDragActive = false; }
    else if (k === 'ArrowUp' || k === 'w' || k === 'W') { keys.gas = true; }
    else if (k === 'ArrowDown' || k === 's' || k === 'S') { keys.brake = true; }
    else if (k === 'Shift' || k === ' ') { keys.nitro = true; }
    else if (k === 'h' || k === 'H') { triggerHonk(); }
});

window.addEventListener('keyup', (e) => {
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') keys.left = false;
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') keys.right = false;
    else if (k === 'ArrowUp' || k === 'w' || k === 'W') keys.gas = false;
    else if (k === 'ArrowDown' || k === 's' || k === 'S') keys.brake = false;
    else if (k === 'Shift' || k === ' ') keys.nitro = false;
});

window.addEventListener('blur', clearInputs);
window.addEventListener('pagehide', flushHighScore);

// ============================================================
//  UI WIRING: START, GAMEOVER, MOBILE BURGER MENU, GARAGE
// ============================================================

function setTrafficMode(isTwoWay) {
    if (mpIsActive()) return;
    twoWayMode = Boolean(isTwoWay);
    playSfx('click');
    syncModeUI();
    if (window.CG) window.CG.toast(twoWayMode ? '2-Way Rush: Oncoming Traffic · 1.5x Score!' : '1-Way Highway Mode');
    if (gameState === STATE_PLAYING) resetGame();
}

if (trafficModeBtn) trafficModeBtn.addEventListener('click', () => setTrafficMode(!twoWayMode));
document.getElementById('startModeOneWay')?.addEventListener('click', () => setTrafficMode(false));
document.getElementById('startModeTwoWay')?.addEventListener('click', () => setTrafficMode(true));
document.getElementById('startRaceBtn')?.addEventListener('click', () => resetGame());
document.getElementById('startGarageBtn')?.addEventListener('click', () => openGarage(true));
document.getElementById('retryBtn')?.addEventListener('click', () => resetGame());
document.getElementById('goGarageBtn')?.addEventListener('click', () => openGarage(true));

// Mobile Burger Menu Button & Drawer Actions
document.getElementById('mobileMenuBtn')?.addEventListener('click', () => {
    openMobileMenu(!mobileMenuOverlay.classList.contains('open'));
});
document.getElementById('closeMobileMenu')?.addEventListener('click', () => openMobileMenu(false));
mobileMenuOverlay?.addEventListener('click', (e) => {
    if (e.target === mobileMenuOverlay) openMobileMenu(false);
});
document.getElementById('menuResumeBtn')?.addEventListener('click', () => {
    if (gameState === STATE_PLAYING) openMobileMenu(false);
    else resetGame();
});
document.getElementById('menuRestartBtn')?.addEventListener('click', () => {
    if (mpIsActive()) {
        openMobileMenu(false);
        if (window.CGMP) CGMP.openModal();
        return;
    }
    resetGame();
});
document.getElementById('menuSoundBtn')?.addEventListener('click', () => {
    if (window.CG) {
        window.CG.setMuted(!window.CG.isMuted());
        if (!window.CG.isMuted()) playSfx('click');
    }
    syncSoundMenuUI();
});
document.getElementById('menuModeBtn')?.addEventListener('click', () => {
    openMobileMenu(false);
    setTrafficMode(!twoWayMode);
});
document.getElementById('menuGarageBtn')?.addEventListener('click', () => {
    mobileMenuOverlay.classList.remove('open');
    document.getElementById('mobileMenuBtn')?.setAttribute('aria-expanded', 'false');
    openGarage(true);
});
document.getElementById('menuHelpBtn')?.addEventListener('click', () => {
    mobileMenuOverlay.classList.remove('open');
    document.getElementById('mobileMenuBtn')?.setAttribute('aria-expanded', 'false');
    helpOverlay.classList.add('open');
    playSfx('open');
});
document.getElementById('menuMpBtn')?.addEventListener('click', () => {
    openMobileMenu(false);
    if (window.CGMP) CGMP.openModal();
});

// Garage & Achievements
function renderShop() {
    upgradeList.innerHTML = '';

    const createUpgradeCard = (icon, currentLevel, upgradeArray, onBuy) => {
        const next = upgradeArray.find(u => u.level === currentLevel + 1);
        const curr = upgradeArray.find(u => u.level === currentLevel) || upgradeArray[0];
        const card = document.createElement('div');
        card.className = 'upgrade-card';
        card.innerHTML = `
            <div class="info">
                <div class="icon-box"><i class="${icon}"></i></div>
                <div>
                    <div class="name">${curr.name}</div>
                    <div class="price">Level ${currentLevel} / ${upgradeArray.length}</div>
                </div>
            </div>
            <div>
                ${next ? `<button type="button" class="buy-btn buy-upg-btn"><i class="fa-solid fa-coins"></i> ${next.price}</button>` :
                         `<button type="button" class="buy-btn maxed">MAX</button>`}
            </div>
        `;
        const btn = card.querySelector('.buy-upg-btn');
        if (btn) btn.addEventListener('click', () => onBuy(next));
        return card;
    };

    upgradeList.appendChild(createUpgradeCard('fa-solid fa-gauge-high', engineLevel, ENGINE_UPGRADES, (next) => {
        if (currency >= next.price) { currency -= next.price; engineLevel++; saveData(); renderShop(); Sound.coin(); }
        else if (window.CG) window.CG.toast('Not enough coins!');
    }));
    upgradeList.appendChild(createUpgradeCard('fa-solid fa-gear', gearboxLevel, GEARBOX_UPGRADES, (next) => {
        if (currency >= next.price) { currency -= next.price; gearboxLevel++; saveData(); renderShop(); Sound.coin(); }
        else if (window.CG) window.CG.toast('Not enough coins!');
    }));
    upgradeList.appendChild(createUpgradeCard('fa-solid fa-dharmachakra', revLimitLevel, REV_UPGRADES, (next) => {
        if (currency >= next.price) { currency -= next.price; revLimitLevel++; saveData(); renderShop(); Sound.coin(); }
        else if (window.CG) window.CG.toast('Not enough coins!');
    }));
    upgradeList.appendChild(createUpgradeCard('fa-solid fa-fire-flame-curved', nitroUpgradeLevel, NITRO_UPGRADES, (next) => {
        if (currency >= next.price) { currency -= next.price; nitroUpgradeLevel++; saveData(); renderShop(); Sound.coin(); }
        else if (window.CG) window.CG.toast('Not enough coins!');
    }));

    shopList.innerHTML = '';
    VEHICLES.forEach(v => {
        const owned = ownedVehicles.includes(v.id);
        const equipped = equippedVehicle === v.id;
        const div = document.createElement('div');
        div.className = 'vehicle-card';
        div.innerHTML = `
            <div class="info">
                <div class="color-dot" style="background:${v.color}"></div>
                <div>
                    <div class="name">${v.name}</div>
                    <div class="price">${v.price === 0 ? 'Free' : `<i class="fa-solid fa-coins"></i> ${v.price}`}</div>
                </div>
            </div>
            <div>
                ${equipped ? '<button type="button" class="buy-btn equipped">Equipped</button>' :
                 owned ? `<button type="button" class="buy-btn owned" data-id="${v.id}">Equip</button>` :
                 `<button type="button" class="buy-btn" data-id="${v.id}" data-price="${v.price}">Buy</button>`}
            </div>
        `;
        shopList.appendChild(div);
    });

    shopList.querySelectorAll('.buy-btn[data-id]').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = btn.dataset.id;
            if (ownedVehicles.includes(id)) {
                equippedVehicle = id;
                saveData();
                renderShop();
                playSfx('click');
                return;
            }
            const price = parseInt(btn.dataset.price, 10);
            if (currency >= price) {
                currency -= price;
                ownedVehicles.push(id);
                equippedVehicle = id;
                saveData();
                renderShop();
                Sound.coin();
                checkAchievements();
            } else if (window.CG) {
                window.CG.toast('Not enough coins!');
            }
        });
    });

    achList.innerHTML = '';
    Object.values(ACHIEVEMENTS).forEach(ach => {
        const card = document.createElement('div');
        card.className = 'ach-card' + (ach.unlocked ? ' unlocked' : '');
        card.innerHTML = `
            <div class="info">
                <div class="icon-box"><i class="fa-solid ${ach.unlocked ? 'fa-trophy' : 'fa-lock'}"></i></div>
                <div>
                    <div class="name">${ach.name}</div>
                    <div class="price">${ach.desc}</div>
                </div>
            </div>
            <span class="buy-btn ${ach.unlocked ? 'owned' : 'maxed'}">${ach.unlocked ? 'Unlocked' : 'Locked'}</span>
        `;
        achList.appendChild(card);
    });

    saveData();
}

const tabGarageBtn = document.getElementById('tabGarageBtn');
const tabAchBtn = document.getElementById('tabAchBtn');
const garageTabPane = document.getElementById('garageTabPane');
const achTabPane = document.getElementById('achTabPane');

tabGarageBtn?.addEventListener('click', () => {
    tabGarageBtn.classList.add('active');
    tabAchBtn.classList.remove('active');
    garageTabPane.style.display = 'block';
    achTabPane.style.display = 'none';
});
tabAchBtn?.addEventListener('click', () => {
    tabAchBtn.classList.add('active');
    tabGarageBtn.classList.remove('active');
    achTabPane.style.display = 'block';
    garageTabPane.style.display = 'none';
    renderShop();
});

function openGarage(open) {
    shopOverlay.classList.toggle('open', open);
    if (open) {
        if (gameState === STATE_PLAYING && !paused) setPaused(true, false);
        renderShop();
        playSfx('open');
    } else {
        playSfx('close');
        if (gameState === STATE_PLAYING && paused && !pauseOverlay.classList.contains('open') && !mobileMenuOverlay.classList.contains('open')) {
            setPaused(false, false);
        }
    }
    updateHUD();
}

document.getElementById('closeShop')?.addEventListener('click', () => openGarage(false));
shopOverlay?.addEventListener('click', (e) => { if (e.target === shopOverlay) openGarage(false); });

document.getElementById('resumeBtn')?.addEventListener('click', () => setPaused(false, true));
document.getElementById('restartPauseBtn')?.addEventListener('click', () => {
    if (mpIsActive()) {
        setPaused(false, true);
        if (window.CGMP) CGMP.openModal();
        return;
    }
    resetGame();
});
document.getElementById('pauseGarageBtn')?.addEventListener('click', () => {
    pauseOverlay.classList.remove('open');
    openGarage(true);
});

function closeHelp() {
    helpOverlay.classList.remove('open');
    playSfx('close');
    if (gameState === STATE_PLAYING && paused && !pauseOverlay.classList.contains('open') && !mobileMenuOverlay.classList.contains('open')) {
        setPaused(false, false);
    }
    updateHUD();
}
document.getElementById('closeHelpBtn')?.addEventListener('click', closeHelp);
document.getElementById('helpDoneBtn')?.addEventListener('click', closeHelp);
helpOverlay?.addEventListener('click', (e) => { if (e.target === helpOverlay) closeHelp(); });

// Engine Volume Slider
const volumeSlider = document.getElementById('volumeSlider');
const volumeIcon = document.getElementById('volumeIcon');

function updateVolumeIcon() {
    if (!volumeIcon) return;
    if (gameVolume <= 0) volumeIcon.className = 'fa-solid fa-volume-xmark';
    else if (gameVolume < 0.5) volumeIcon.className = 'fa-solid fa-volume-low';
    else volumeIcon.className = 'fa-solid fa-volume-high';
}

if (volumeSlider) {
    volumeSlider.value = String(Math.round(gameVolume * 100));
    volumeSlider.addEventListener('input', () => {
        gameVolume = parseFloat(volumeSlider.value) / 100;
        safeSetStorage('highway_volume', String(gameVolume));
        syncMasterVolume();
        updateVolumeIcon();
    });
}
updateVolumeIcon();

// Canvas roundRect polyfill
if (!CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
        if (r > w / 2) r = w / 2;
        if (r > h / 2) r = h / 2;
        this.moveTo(x + r, y);
        this.lineTo(x + w - r, y);
        this.quadraticCurveTo(x + w, y, x + w, y + r);
        this.lineTo(x + w, y + h - r);
        this.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        this.lineTo(x + r, y + h);
        this.quadraticCurveTo(x, y + h, x, y + h - r);
        this.lineTo(x, y + r);
        this.quadraticCurveTo(x, y, x + r, y);
        return this;
    };
}

document.addEventListener('visibilitychange', () => {
    if (document.hidden) flushHighScore();
    if (mpIsActive()) return;
    if (document.hidden && gameState === STATE_PLAYING && !paused) setPaused(true, !isTouchLayout);
});

// ----- MOUNT DESKTOP TOPBAR ACTIONS & SHELL LISTENERS -----
if (window.CG) {
    CG.mountActions({
        hubHref: '../index.html',
        extraButtons: [
            {
                id: 'shopToggle',
                title: 'Garage & Achievements',
                iconHtml: '<i class="fa-solid fa-car"></i>',
                onClick: () => openGarage(!shopOverlay.classList.contains('open'))
            },
            {
                id: 'pauseBtn',
                title: 'Pause (P)',
                iconHtml: '<i class="fa-solid fa-pause"></i>',
                onClick: () => setPaused(!paused, true)
            },
            {
                id: 'helpBtn',
                title: 'Controls & Guide',
                iconHtml: '<i class="fa-solid fa-circle-question"></i>',
                onClick: () => {
                    if (helpOverlay.classList.contains('open')) {
                        closeHelp();
                    } else {
                        helpOverlay.classList.add('open');
                        if (gameState === STATE_PLAYING && !paused) setPaused(true, false);
                        playSfx('open');
                        updateHUD();
                    }
                }
            }
        ]
    });
    CG.onThemeChange((nextTheme) => { theme = nextTheme; });
    CG.onMuteChange((muted) => {
        if (muted) stopEngineSound();
        else if (gameState === STATE_PLAYING && !paused) initAudio();
        syncMasterVolume();
        syncSoundMenuUI();
    });
    if (CG.onVolumeChange) {
        CG.onVolumeChange((vol) => {
            if (vol <= 0) stopEngineSound();
            else if (gameState === STATE_PLAYING && !paused) initAudio();
            syncMasterVolume();
        });
    }
}

// ----- INIT -----
window.addEventListener('resize', resizeCanvas);
initAmbientPools();
resizeCanvas();
unlockedAchievements.forEach(key => { if (ACHIEVEMENTS[key]) ACHIEVEMENTS[key].unlocked = true; });
syncModeUI();
syncSoundMenuUI();
saveData();
updateHUD();
requestAnimationFrame(gameLoop);

// ----- MULTIPLAYER ADAPTER (2-4P Live Distance Race + Co-op Highway Run) -----
function mpHighwayTeamDistance() {
    return Object.values(mpHighway.players).reduce((sum, p) => sum + (p.distanceM || 0), 0);
}

function mpHighwayRefreshHud() {
    if (!mpIsActive()) return;
    const sorted = Object.values(mpHighway.players).sort((a, b) => (b.distanceM - a.distanceM) || (b.score - a.score));
    const rows = sorted.map((p) => ({
        id: p.id,
        name: p.name,
        value: `${(p.distanceM / 1000).toFixed(2)}km${p.alive ? ` · ${p.speedMph}mph` : ' ✕'}`,
        active: p.id === mpHighway.localId && p.alive,
        dead: !p.alive
    }));
    const me = mpHighway.players[mpHighway.localId];
    const status = mpHighway.mode === 'coop'
        ? `Team ${(mpHighwayTeamDistance() / 1000).toFixed(2)} / ${(mpHighway.coopTargetM / 1000).toFixed(1)} km`
        : (me && !me.alive ? 'Wrecked — watching live racers…' : 'Live Distance Race · Normalized Specs');
    if (typeof CGMP.setStandings === 'function') {
        CGMP.setStandings(rows, status);
    } else if (typeof CGMP.setHud === 'function') {
        const peer = sorted.find(p => p.id !== mpHighway.localId);
        CGMP.setHud({
            localLabel: me ? me.name : 'You',
            localValue: `${(distanceM / 1000).toFixed(2)}km${me && !me.alive ? ' ✕' : ''}`,
            peerLabel: peer ? peer.name : 'Rival',
            peerValue: peer ? `${(peer.distanceM / 1000).toFixed(2)}km${peer.alive ? '' : ' ✕'}` : '0.00km',
            status
        });
    }
}

function mpHighwayShowCoopResult(won, totalM) {
    const sorted = Object.values(mpHighway.players).sort((a, b) => b.distanceM - a.distanceM);
    CGMP.showResult({
        outcome: won ? 'coop-win' : 'coop-loss',
        title: won ? 'Highway Run Complete!' : 'All Cars Wrecked!',
        subtitle: `Combined distance: ${(totalM / 1000).toFixed(2)} / ${(mpHighway.coopTargetM / 1000).toFixed(1)} km`,
        stats: sorted.map(p => ({ label: p.name, value: `${(p.distanceM / 1000).toFixed(2)} km · ${p.score} pts` }))
    });
}

function mpHighwayCheckEnd() {
    if (mpHighway.ended) return;
    const all = Object.values(mpHighway.players);
    if (!all.length || all.some(p => p.alive)) return;
    mpHighway.ended = true;
    if (mpHighway.mode === 'coop') {
        const totalM = mpHighwayTeamDistance();
        mpHighwayShowCoopResult(totalM >= mpHighway.coopTargetM, totalM);
        return;
    }
    const sorted = all.slice().sort((a, b) => (b.distanceM - a.distanceM) || (b.score - a.score));
    const topDist = sorted[0].distanceM;
    const winners = sorted.filter(p => p.distanceM === topDist);
    const localWon = winners.some(p => p.id === mpHighway.localId);
    const outcome = localWon ? (winners.length > 1 ? 'draw' : 'win') : 'loss';
    CGMP.showResult({
        outcome,
        title: outcome === 'win' ? 'King of the Highway!' : (outcome === 'draw' ? 'Dead Heat!' : `${sorted[0].name} Outdrove the Pack!`),
        subtitle: `${twoWayMode ? '2-Way Rush' : '1-Way Highway'} · Normalized Performance`,
        stats: sorted.map((p, idx) => ({ label: `#${idx + 1} ${p.name}`, value: `${(p.distanceM / 1000).toFixed(2)} km · ${p.score} pts` }))
    });
}

if (window.CGMP) {
    CGMP.register({
        id: 'highway',
        name: 'Highway Racer',
        href: 'games/highway.html',
        maxPlayers: 4,
        modes: [
            { id: '1v1', label: '2–4P Distance Race', desc: 'Normalized specs, live ghost cars by distance gap' },
            { id: 'coop', label: '2–4P Co-op Highway', desc: 'Combine everyone’s distance to clear the team target' }
        ],
        options: [
            {
                id: 'traffic',
                label: 'Traffic',
                choices: [
                    { value: '1way', label: '1-Way' },
                    { value: '2way', label: '2-Way Rush' }
                ],
                default: '1way'
            },
            {
                id: 'goal',
                label: 'Co-op Target',
                choices: [
                    { value: '1500', label: '1.5km / player' },
                    { value: '2500', label: '2.5km / player' },
                    { value: '4000', label: '4.0km / player' }
                ],
                default: '2500'
            }
        ],
        onStart(ctx) {
            mpHighway.mode = ctx.mode || '1v1';
            mpHighway.rng = ctx.rng || CGMP.createRng(ctx.seed);
            mpHighway.localId = ctx.localId || (ctx.localPlayer && ctx.localPlayer.id) || (ctx.isHost ? 'host' : 'guest');
            twoWayMode = Boolean(ctx.options && ctx.options.traffic === '2way');
            const roster = Array.isArray(ctx.players) && ctx.players.length
                ? ctx.players
                : [
                    { id: mpHighway.localId, name: (ctx.localPlayer && ctx.localPlayer.name) || 'You', index: ctx.playerIndex || 0 },
                    ...(ctx.peerPlayer ? [{ id: ctx.peerPlayer.id || 'peer', name: ctx.peerPlayer.name || 'Rival', index: ctx.isHost ? 1 : 0 }] : [])
                ];
            mpHighway.playerCount = roster.length;
            mpHighway.players = {};
            roster.forEach((p, idx) => {
                mpHighway.players[p.id] = {
                    id: p.id,
                    name: p.name || `P${idx + 1}`,
                    index: typeof p.index === 'number' ? p.index : idx,
                    x: LANES[idx % LANES.length],
                    distanceM: 0,
                    speedMph: 95,
                    score: 0,
                    alive: true,
                    color: MP_GHOST_COLORS[idx % MP_GHOST_COLORS.length]
                };
            });
            const perPlayerM = parseInt(ctx.options && ctx.options.goal, 10) || 2500;
            mpHighway.coopTargetM = perPlayerM * mpHighway.playerCount;
            mpHighway.sendTimer = 0;
            mpHighway.ended = false;
            resetGame();
            mpHighwayRefreshHud();
        },
        onMessage(type, payload, ctx, fromPeerId) {
            const senderId = fromPeerId || (ctx.peerPlayer && ctx.peerPlayer.id) || 'peer';
            const p = mpHighway.players[senderId];
            if (type === 'state' && payload && p) {
                if (payload.x != null) p.x = payload.x;
                p.distanceM = payload.distanceM || 0;
                p.speedMph = payload.speedMph || 0;
                p.score = payload.score || 0;
                p.alive = payload.alive !== false;
                mpHighwayRefreshHud();
            } else if (type === 'dead' && payload && p) {
                p.distanceM = payload.distanceM != null ? payload.distanceM : p.distanceM;
                p.score = payload.score != null ? payload.score : p.score;
                p.speedMph = 0;
                p.alive = false;
                mpHighwayRefreshHud();
                mpHighwayCheckEnd();
            } else if (type === 'coop_win' && !mpHighway.ended) {
                mpHighway.ended = true;
                gameState = STATE_GAMEOVER;
                stopEngineSound();
                mpHighwayShowCoopResult(true, (payload && payload.totalM) || mpHighwayTeamDistance());
            }
        },
        onPeerLeave(ctx, leftId) {
            if (!leftId && (!ctx || !Array.isArray(ctx.players) || ctx.players.length === 0)) {
                mpHighway.ended = true;
                stopEngineSound();
                clearInputs();
                gameState = STATE_START;
                startOverlay.classList.add('open');
                updateHUD();
                return;
            }
            const activeIds = new Set((ctx && Array.isArray(ctx.players) ? ctx.players : []).map(p => p.id));
            Object.keys(mpHighway.players).forEach((id) => {
                if (id !== mpHighway.localId && (id === leftId || !activeIds.has(id))) {
                    mpHighway.players[id].alive = false;
                }
            });
            mpHighwayRefreshHud();
            mpHighwayCheckEnd();
        },
        onExit() {
            mpHighway.ended = false;
            stopEngineSound();
            gameState = STATE_START;
            gameOverOverlay.classList.remove('open');
            startOverlay.classList.add('open');
            syncModeUI();
            updateHUD();
        }
    });
}
