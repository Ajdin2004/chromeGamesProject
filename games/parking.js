'use strict';

// ============================================================
// PARKING MANIA — Precision Ackermann Driving & Parking Rework
// ============================================================

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const levelSpan = document.getElementById('levelDisplay');
const bestSpan = document.getElementById('bestDisplay');
const currencySpan = document.getElementById('currencyDisplay');
const timerSpan = document.getElementById('timerDisplay');
const starsSpan = document.getElementById('starsDisplay');
const gearSpan = document.getElementById('gearDisplay');
const hudGearBtn = document.getElementById('hudGearBtn');
const garageCurrencySpan = document.getElementById('garageCurrency');
const garageOverlay = document.getElementById('garageOverlay');
const garageList = document.getElementById('garageList');
const levelOverlay = document.getElementById('levelOverlay');
const levelGrid = document.getElementById('levelGrid');
const totalStarsLabel = document.getElementById('totalStarsLabel');
const pauseOverlay = document.getElementById('pauseOverlay');
const helpOverlay = document.getElementById('helpOverlay');

// Mobile menu elements
const mobileMenuBtn = document.getElementById('mobileMenuBtn');
const mobileMenuOverlay = document.getElementById('mobileMenuOverlay');
const menuBestDisplay = document.getElementById('menuBestDisplay');
const menuCoinsDisplay = document.getElementById('menuCoinsDisplay');
const menuPauseText = document.getElementById('menuPauseText');
const menuStarsMeta = document.getElementById('menuStarsMeta');
const menuSoundIcon = document.getElementById('menuSoundIcon');
const menuSoundText = document.getElementById('menuSoundText');
const steerGaugeThumb = document.getElementById('steerGaugeThumb');
const tGearBtn = document.getElementById('tGear');
const tBrakeLabel = document.getElementById('tBrakeLabel');
const tGasLabel = document.getElementById('tGasLabel');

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
const mpParking = {
    mode: '1v1',
    track: 'seeded',
    totalLots: 3,
    round: 0,
    seedHash: 1337,
    lotSeq: [],
    localId: 'local',
    playerCount: 1,
    players: {},
    teamScore: 0,
    teamClears: 0,
    teamTarget: 1200,
    teamWrecks: 0,
    maxWrecks: 6,
    localElapsedTotal: 0,
    localScoreTotal: 0,
    localClears: 0,
    localFinished: false,
    ended: false,
    nextLotTimer: null
};

function mpIsActive() {
    return Boolean(window.CGMP && CGMP.isActive());
}

// ----- STORAGE HELPERS -----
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

// ----- WEB AUDIO ENGINE (Engine hum, Sensor beeps, Scrape/Bump, Gear click, Screech, Chime) -----
let audioCtx = null;
let masterGain = null;
let engineOsc1 = null;
let engineOsc2 = null;
let engineGain = null;
let engineFilter = null;
let screechNode = null;
let screechGain = null;
let screechFilter = null;
let noiseBuf = null;

let gameVolume = parseFloat(safeGetStorage('parking_volume'));
if (Number.isNaN(gameVolume)) gameVolume = 0.8;

function getNoiseBuffer() {
    if (!audioCtx) return null;
    if (noiseBuf && noiseBuf.sampleRate === audioCtx.sampleRate) return noiseBuf;
    const len = Math.floor(audioCtx.sampleRate * 0.6);
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    noiseBuf = buf;
    return buf;
}

function syncMasterVolume() {
    if (masterGain && audioCtx) {
        const cgVol = window.CG ? window.CG.getVolume() : 1;
        const active = !isMuted() && !paused && gameState === STATE_PLAYING && cgVol > 0 && gameVolume > 0;
        const target = active ? Math.min(0.28, gameVolume * 0.28) : 0;
        masterGain.gain.setTargetAtTime(target, audioCtx.currentTime, 0.03);
    }
}

function initAudio() {
    if (isMuted() || (window.CG && window.CG.getVolume() <= 0)) return;
    if (!audioCtx) {
        if (window.CG && window.CG.audio) {
            audioCtx = window.CG.audio.getContext();
            masterGain = window.CG.audio.createGain(Math.min(0.28, gameVolume * 0.28));
        } else {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return;
            audioCtx = new AC();
            masterGain = audioCtx.createGain();
            masterGain.gain.setValueAtTime(Math.min(0.28, gameVolume * 0.28), audioCtx.currentTime);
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
    const now = audioCtx.currentTime;
    engineGain = audioCtx.createGain();
    engineGain.gain.setValueAtTime(0.0001, now);
    engineGain.gain.linearRampToValueAtTime(0.06, now + 0.04);

    engineFilter = audioCtx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.setValueAtTime(360, now);
    engineFilter.Q.setValueAtTime(1.4, now);

    engineOsc1 = audioCtx.createOscillator();
    engineOsc1.type = 'sawtooth';
    engineOsc1.frequency.setValueAtTime(42, now);

    engineOsc2 = audioCtx.createOscillator();
    engineOsc2.type = 'triangle';
    engineOsc2.frequency.setValueAtTime(84, now);

    engineOsc1.connect(engineFilter);
    engineOsc2.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(masterGain);

    engineOsc1.start(now);
    engineOsc2.start(now);

    // Subtle tire screech loop (gain controlled dynamically during handbrake drift)
    const nb = getNoiseBuffer();
    if (nb) {
        screechNode = audioCtx.createBufferSource();
        screechNode.buffer = nb;
        screechNode.loop = true;
        screechFilter = audioCtx.createBiquadFilter();
        screechFilter.type = 'bandpass';
        screechFilter.frequency.setValueAtTime(1450, now);
        screechFilter.Q.setValueAtTime(4.5, now);
        screechGain = audioCtx.createGain();
        screechGain.gain.setValueAtTime(0.0001, now);
        screechNode.connect(screechFilter);
        screechFilter.connect(screechGain);
        screechGain.connect(masterGain);
        screechNode.start(now);
    }

    syncMasterVolume();
}

function updateEngineAudio(speed, reversing, drifting) {
    if (isMuted() || !audioCtx || !engineOsc1 || !engineGain) return;
    const now = audioCtx.currentTime;
    const s = Math.min(Math.abs(speed), 4.5);
    const revWhine = reversing ? 1.18 : 1.0;
    const pitch = (38 + s * 22) * revWhine;
    engineOsc1.frequency.setTargetAtTime(pitch, now, 0.05);
    engineOsc2.frequency.setTargetAtTime(pitch * (reversing ? 2.02 : 1.5), now, 0.05);
    const cutoff = 280 + s * 240 + (reversing ? 180 : 0);
    engineFilter.frequency.setTargetAtTime(cutoff, now, 0.06);
    const vol = 0.045 + Math.min(0.05, s * 0.014);
    engineGain.gain.setTargetAtTime(vol, now, 0.06);

    if (screechGain) {
        const targetScreech = drifting ? Math.min(0.065, s * 0.025) : 0.0001;
        screechGain.gain.setTargetAtTime(targetScreech, now, 0.04);
    }
}

function stopEngineSound() {
    if (engineGain && audioCtx) {
        const g = engineGain;
        const o1 = engineOsc1;
        const o2 = engineOsc2;
        const sc = screechNode;
        const sg = screechGain;
        engineOsc1 = null;
        engineOsc2 = null;
        engineGain = null;
        screechNode = null;
        screechGain = null;
        try {
            g.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.05);
            if (sg) sg.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.04);
        } catch (e) { /* ignore */ }
        setTimeout(() => {
            try { if (o1) o1.stop(); } catch (e) { /* ignore */ }
            try { if (o2) o2.stop(); } catch (e) { /* ignore */ }
            try { if (sc) sc.stop(); } catch (e) { /* ignore */ }
        }, 120);
    }
}

function playParkingTone(freq, dur, type = 'sine', gain = 0.14, slideTo = null) {
    if (isMuted() || !audioCtx || !masterGain || gameVolume <= 0) return;
    if (window.CG && window.CG.getVolume() <= 0) return;
    try {
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(gain, now + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(now);
        osc.stop(now + dur + 0.02);
    } catch (e) { /* ignore */ }
}

function playScrapeNoise(intensity) {
    if (isMuted() || !audioCtx || !masterGain || gameVolume <= 0) return;
    const nb = getNoiseBuffer();
    if (!nb) return;
    try {
        const now = audioCtx.currentTime;
        const dur = 0.09 + Math.min(0.14, intensity * 0.04);
        const src = audioCtx.createBufferSource();
        src.buffer = nb;
        const filt = audioCtx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.setValueAtTime(420 + intensity * 140, now);
        filt.frequency.exponentialRampToValueAtTime(160, now + dur);
        filt.Q.setValueAtTime(1.5, now);
        const g = audioCtx.createGain();
        const peak = Math.min(0.24, 0.08 + intensity * 0.06);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(peak, now + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        src.connect(filt);
        filt.connect(g);
        g.connect(masterGain);
        src.start(now);
        src.stop(now + dur + 0.02);
    } catch (e) { /* ignore */ }
}

const Sound = {
    sensorBeep(closeness) {
        // closeness 0..1 (1 = very close)
        const freq = 1280 + closeness * 520;
        const dur = closeness > 0.78 ? 0.055 : 0.07;
        playParkingTone(freq, dur, 'sine', 0.11 + closeness * 0.06);
    },
    gearShift(isRev) {
        playParkingTone(isRev ? 360 : 480, 0.055, 'triangle', 0.14, isRev ? 240 : 620);
    },
    scrape(impact) {
        playParkingTone(135, 0.11, 'sine', Math.min(0.26, 0.12 + impact * 0.06), 44);
        playScrapeNoise(impact);
        if (impact > 0.6) playSfx('hit');
    },
    coneHit() {
        playParkingTone(240, 0.08, 'triangle', 0.14, 120);
    },
    horn() {
        playParkingTone(410, 0.12, 'sawtooth', 0.07);
        playParkingTone(516, 0.12, 'sawtooth', 0.06);
    },
    lockTick(progress) {
        playParkingTone(520 + progress * 440, 0.05, 'triangle', 0.1);
    },
    bayLock() {
        playSfx('score');
        playParkingTone(659.25, 0.12, 'triangle', 0.15);
        setTimeout(() => playParkingTone(987.77, 0.18, 'sine', 0.16), 75);
    },
    crash() {
        stopEngineSound();
        playSfx('explosion');
        setTimeout(() => playSfx('fail'), 120);
    },
    coin() { playSfx('pop'); },
    success() {
        stopEngineSound();
        playSfx('win');
    }
};

// ----- GARAGE: VEHICLES & PAINT (Preserving all existing IDs & storage keys) -----
const VEHICLE_TYPES = {
    hatch:  { w: 28, h: 48, maxSpeed: 3.1, maxRev: 1.85, accel: 0.105, brake: 0.22, maxSteer: 0.62, steerRate: 0.095, drift: 1.38 },
    sedan:  { w: 32, h: 56, maxSpeed: 3.25, maxRev: 1.9, accel: 0.10, brake: 0.21, maxSteer: 0.58, steerRate: 0.088, drift: 1.35 },
    muscle: { w: 34, h: 60, maxSpeed: 3.55, maxRev: 1.95, accel: 0.12, brake: 0.22, maxSteer: 0.56, steerRate: 0.086, drift: 1.48 },
    sport:  { w: 32, h: 58, maxSpeed: 3.8, maxRev: 2.0, accel: 0.13, brake: 0.24, maxSteer: 0.60, steerRate: 0.094, drift: 1.45 },
    van:    { w: 36, h: 66, maxSpeed: 2.85, maxRev: 1.7, accel: 0.085, brake: 0.19, maxSteer: 0.54, steerRate: 0.078, drift: 1.24 },
    truck:  { w: 38, h: 72, maxSpeed: 2.7, maxRev: 1.6, accel: 0.078, brake: 0.18, maxSteer: 0.52, steerRate: 0.074, drift: 1.2 }
};

const VEHICLES = [
    { id: 'sedan',  name: 'Street Sedan', type: 'sedan',  price: 0 },
    { id: 'hatch',  name: 'Zippy Hatch',  type: 'hatch',  price: 250 },
    { id: 'muscle', name: 'Muscle GT',    type: 'muscle', price: 500 },
    { id: 'sport',  name: 'Sport RS',     type: 'sport',  price: 800 },
    { id: 'van',    name: 'City Cargo',   type: 'van',    price: 1100 },
    { id: 'truck',  name: 'Hauler',       type: 'truck',  price: 1500 }
];

const CAR_COLORS = [
    { id: 'cyan',   name: 'Cyber Blue',   color: '#06b6d4', price: 0 },
    { id: 'lava',   name: 'Lava Red',     color: '#ef4444', price: 100 },
    { id: 'gold',   name: 'Gold Crown',   color: '#facc15', price: 200 },
    { id: 'purple', name: 'Neon Purple',  color: '#a855f7', price: 300 },
    { id: 'green',  name: 'Emerald',      color: '#22c55e', price: 400 },
    { id: 'pearl',  name: 'Pearl White',  color: '#e2e8f0', price: 500 },
    { id: 'blaze',  name: 'Blaze Orange', color: '#f97316', price: 600 },
    { id: 'sky',    name: 'Sky Blue',     color: '#38bdf8', price: 700 }
];

let currency = Math.max(0, parseInt(safeGetStorage('parking_currency'), 10) || 0);
let ownedVehicles = safeGetJson('parking_owned', ['sedan']);
if (!Array.isArray(ownedVehicles)) ownedVehicles = ['sedan'];
if (!ownedVehicles.includes('sedan')) ownedVehicles.push('sedan');
const savedEquippedVehicle = safeGetStorage('parking_equipped');
let equippedVehicle = ownedVehicles.includes(savedEquippedVehicle) ? savedEquippedVehicle : 'sedan';
let ownedColors = safeGetJson('parking_colors', ['cyan']);
if (!Array.isArray(ownedColors)) ownedColors = ['cyan'];
if (!ownedColors.includes('cyan')) ownedColors.push('cyan');
const savedEquippedColor = safeGetStorage('parking_paint');
let equippedColor = ownedColors.includes(savedEquippedColor) ? savedEquippedColor : 'cyan';
let maxUnlocked = Math.max(1, parseInt(safeGetStorage('parking_level'), 10) || 1);
let highScore = Math.max(0, parseInt(safeGetStorage('parking_highscore'), 10) || 0);
let levelStars = safeGetJson('parking_stars', {});
if (!levelStars || typeof levelStars !== 'object' || Array.isArray(levelStars)) levelStars = {};

function playerPaint() {
    return (CAR_COLORS.find(c => c.id === equippedColor) || CAR_COLORS[0]).color;
}

let VW = VEHICLE_TYPES.sedan.w;
let VH = VEHICLE_TYPES.sedan.h;
let VS = { ...VEHICLE_TYPES.sedan };

function syncVehicle() {
    if (mpIsActive() && mpParking.mode === '1v1') {
        VS = { ...VEHICLE_TYPES.sedan };
        VW = VS.w;
        VH = VS.h;
        return;
    }
    const v = VEHICLES.find(item => item.id === equippedVehicle);
    VS = { ...(VEHICLE_TYPES[v?.type] || VEHICLE_TYPES.sedan) };
    VW = VS.w;
    VH = VS.h;
}
syncVehicle();

function totalCampaignStars() {
    let sum = 0;
    for (let i = 1; i <= LEVELS.length; i++) {
        sum += levelStars[String(i)] || 0;
    }
    return sum;
}

function saveData() {
    if (!mpIsActive()) {
        safeSetStorage('parking_currency', currency);
        safeSetStorage('parking_owned', JSON.stringify(ownedVehicles));
        safeSetStorage('parking_equipped', equippedVehicle);
        safeSetStorage('parking_colors', JSON.stringify(ownedColors));
        safeSetStorage('parking_paint', equippedColor);
        safeSetStorage('parking_level', maxUnlocked);
        safeSetStorage('parking_highscore', highScore);
        safeSetStorage('parking_stars', JSON.stringify(levelStars));
    }
    if (currencySpan) currencySpan.textContent = String(currency);
    if (garageCurrencySpan) garageCurrencySpan.textContent = String(currency);
    if (bestSpan) bestSpan.textContent = String(highScore);
    if (menuBestDisplay) menuBestDisplay.textContent = String(highScore);
    if (menuCoinsDisplay) menuCoinsDisplay.textContent = String(currency);
    const ts = totalCampaignStars();
    if (totalStarsLabel) totalStarsLabel.textContent = `★ ${ts} / ${LEVELS.length * 3}`;
    if (menuStarsMeta) menuStarsMeta.textContent = `★ ${ts}/${LEVELS.length * 3}`;
}

// ----- ACHIEVEMENTS -----
let lastParkFlawless = false;
const ACHIEVEMENTS = {
    firstPark: { name: 'First Shift', desc: 'Complete Level 1', unlocked: false, check: () => maxUnlocked >= 2 },
    proParker: { name: 'Valet Pro', desc: 'Complete Level 5', unlocked: false, check: () => maxUnlocked >= 6 },
    parkLord:  { name: 'Midnight Ace', desc: 'Complete Level 10', unlocked: false, check: () => maxUnlocked >= 11 },
    flawless:  { name: 'Zero Scratches', desc: 'Park with 0% damage', unlocked: false, check: () => lastParkFlawless },
    rich:      { name: 'Valet Tycoon', desc: 'Earn 1000 coins', unlocked: false, check: () => currency >= 1000 }
};
let unlockedAchievements = safeGetJson('parking_achievements', []);
if (!Array.isArray(unlockedAchievements)) unlockedAchievements = [];
unlockedAchievements.forEach(key => { if (ACHIEVEMENTS[key]) ACHIEVEMENTS[key].unlocked = true; });

function checkAchievements() {
    let newUnlock = false;
    for (const [key, ach] of Object.entries(ACHIEVEMENTS)) {
        if (!ach.unlocked && ach.check()) {
            ach.unlocked = true;
            if (!unlockedAchievements.includes(key)) unlockedAchievements.push(key);
            newUnlock = true;
            if (window.CG) window.CG.toast(`🏆 ${ach.name}: ${ach.desc}`, 'fa-trophy');
        }
    }
    if (newUnlock) {
        safeSetStorage('parking_achievements', JSON.stringify(unlockedAchievements));
    }
}

// ----- VIRTUAL LOT PROJECTION -----
const LOT_W = 440;
const LOT_H = 640;
let VIEW_W = LOT_W;
let VIEW_H = LOT_H;
let LOT_X = 0;
let LOT_Y = 0;
let CANVAS_SCALE = 1;
let CANVAS_DPR = 1;

function isTouchLayout() {
    return document.body.classList.contains('touch-active') ||
        window.matchMedia('(pointer: coarse)').matches;
}

function resizeCanvas() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (vw <= 0 || vh <= 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    CANVAS_DPR = dpr;

    const touch = isTouchLayout();
    const compact = vw <= 780;
    const shortH = vh <= 540;
    const padTop = shortH ? 42 : (compact ? 48 : 56);
    const padBot = touch ? (shortH ? 68 : 88) : 14;
    const padSide = compact ? 6 : 16;

    const availW = Math.max(200, vw - padSide * 2);
    const availH = Math.max(240, vh - padTop - padBot);

    const scale = Math.min(availW / LOT_W, availH / LOT_H);
    CANVAS_SCALE = scale;
    VIEW_W = vw / scale;
    VIEW_H = vh / scale;
    LOT_X = (VIEW_W - LOT_W) / 2;
    LOT_Y = (padTop / scale) + Math.max(0, (availH / scale - LOT_H) / 2);

    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    canvas.style.width = `${vw}px`;
    canvas.style.height = `${vh}px`;
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
}

// ----- CACHED ASPHALT PATTERN & NIGHT LIGHTING LAYER -----
let asphaltPatternDay = null;
let asphaltPatternNight = null;
let lightCanvas = null;
let lightCtx = null;

function buildAsphaltPattern(baseColor, speckleLight, speckleDark) {
    const pc = document.createElement('canvas');
    pc.width = 96;
    pc.height = 96;
    const pctx = pc.getContext('2d');
    pctx.fillStyle = baseColor;
    pctx.fillRect(0, 0, 96, 96);
    let s = 1337;
    const rand = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    for (let i = 0; i < 340; i++) {
        pctx.fillStyle = rand() > 0.5 ? speckleLight : speckleDark;
        const x = Math.floor(rand() * 96);
        const y = Math.floor(rand() * 96);
        pctx.fillRect(x, y, rand() > 0.8 ? 2 : 1, 1);
    }
    return ctx.createPattern(pc, 'repeat');
}

function ensureOffscreenAssets() {
    if (!asphaltPatternDay) {
        asphaltPatternDay = buildAsphaltPattern('#1c2436', 'rgba(255,255,255,0.035)', 'rgba(0,0,0,0.12)');
        asphaltPatternNight = buildAsphaltPattern('#111827', 'rgba(255,255,255,0.028)', 'rgba(0,0,0,0.18)');
    }
    if (!lightCanvas) {
        lightCanvas = document.createElement('canvas');
        lightCanvas.width = LOT_W;
        lightCanvas.height = LOT_H;
        lightCtx = lightCanvas.getContext('2d');
    }
}

// ----- GAME STATE & CONSTANTS -----
const STATE_START = 0;
const STATE_PLAYING = 1;
const STATE_COMPLETE = 2;
const STATE_FAILED = 3;

let gameState = STATE_START;
let paused = false;

const SPOT_W = 48;
const SPOT_H = 80;
const ANGLE_TOL = 0.22; // ~12.6 deg
const HOLD_LOCK_SEC = 0.65;

let car = {
    x: 220, y: 540, angle: 0,
    speed: 0, vx: 0, vy: 0,
    steerAngle: 0,
    gear: 'D', // displayed gear: 'D' or 'R'
    manualRev: false, // true when user explicitly shifts gear lever to 'R'
    brakeHoldTimer: 0,
    braking: false,
    reversing: false,
    drifting: false
};

let obstacles = [];
let trafficCars = [];
let lamps = [];
let roadBands = [];
let bayList = [];
let activeBayIndex = 0;
let spot = { x: 292, y: 82, angle: 0 };
let isNightLot = false;

let levelIndex = 0;
let levelName = '';
let levelTag = '';
let levelTip = '';
let parTime = 25;
let totalScore = 0;
let levelScore = 0;
let damage = 0;
let scratches = 0;
let elapsed = 0;
let holdTimer = 0;
let aligned = false;
let alignHint = '';
let lastTickStep = 0;
let lastResult = null;
let bayAccuracies = [];

let particles = [];
let tyreMarks = [];
let callouts = [];
let frameCount = 0;
let selectLevel = 1;
let damageCooldown = 0;
let shakeMag = 0;
let sensorTimer = 0;
let sensorStatus = { front: 999, rear: 999, min: 999, frontAngle: 0, rearAngle: 0 };

const input = { up: false, down: false, left: false, right: false, hand: false };
const touchState = { gas: false, brake: false };

function clearInputs() {
    input.up = input.down = input.left = input.right = input.hand = false;
    touchState.gas = touchState.brake = false;
    ['tGas', 'tBrake', 'tLeft', 'tRight', 'tHand'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.remove('pressed');
    });
}

// ----- LEVEL BUILD HELPERS -----
const PARKED_PALETTE = ['#dc2626', '#d97706', '#7c3aed', '#16a34a', '#cbd5e1', '#ea580c', '#0284c7', '#475569', '#0d9488'];
function pickColor(seed) {
    return PARKED_PALETTE[Math.abs(seed) % PARKED_PALETTE.length];
}

const mkCar = (x, y, angle = 0, color = '#dc2626', vtype = 'sedan') => {
    const t = VEHICLE_TYPES[vtype] || VEHICLE_TYPES.sedan;
    return { kind: 'car', vtype, x, y, w: t.w, h: t.h, angle, color };
};
const mkHatch = (x, y, angle = 0, color = '#0284c7') => mkCar(x, y, angle, color, 'hatch');
const mkVan = (x, y, angle = 0, color = '#cbd5e1') => mkCar(x, y, angle, color, 'van');
const mkTruck = (x, y, angle = 0, color = '#d97706') => mkCar(x, y, angle, color, 'truck');
const mkCurb = (x, y, w, h, style = 'curb') => ({ kind: 'wall', style, x: x + w / 2, y: y + h / 2, w, h, angle: 0 });
const mkBollard = (x, y) => ({ kind: 'bollard', x, y, r: 6.5 });
const mkCone = (x, y) => ({ kind: 'cone', x, y, r: 7 });
const mkLamp = (x, y, radius = 145) => ({ x, y, radius });

// Traffic car definition:
// mode 'wrap': drives straight along y (or x) from start to end and loops seamlessly
// mode 'loop': follows closed waypoint polygon
function mkWrapTraffic(y, dir, startX, speed, color = '#e2e8f0', vtype = 'sedan', isPatrol = false) {
    const t = VEHICLE_TYPES[vtype] || VEHICLE_TYPES.sedan;
    return {
        mode: 'wrap', y, dir, x: startX, speed, color, vtype, isPatrol,
        w: t.w, h: t.h,
        angle: dir > 0 ? Math.PI / 2 : -Math.PI / 2,
        curSpeed: speed, braking: false, hornCd: 0
    };
}

function mkPatrolTraffic(waypoints, startIdx, speed, color = '#1e293b', isPatrol = true) {
    const t = VEHICLE_TYPES.sedan;
    const p0 = waypoints[startIdx % waypoints.length];
    const p1 = waypoints[(startIdx + 1) % waypoints.length];
    const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x) + Math.PI / 2;
    return {
        mode: 'loop', waypoints, wpIdx: (startIdx + 1) % waypoints.length,
        x: p0.x, y: p0.y, speed, color, vtype: 'sedan', isPatrol,
        w: t.w, h: t.h, angle: ang, curSpeed: speed, braking: false, hornCd: 0
    };
}

function buildBorders(openGaps = []) {
    // openGaps: [{ side: 'left'|'right', y1, y2 }]
    const res = [
        mkCurb(0, 0, LOT_W, 14, 'border'),
        mkCurb(0, LOT_H - 14, LOT_W, 14, 'border')
    ];
    const leftGaps = openGaps.filter(g => g.side === 'left').sort((a, b) => a.y1 - b.y1);
    const rightGaps = openGaps.filter(g => g.side === 'right').sort((a, b) => a.y1 - b.y1);

    const addSide = (x, gaps) => {
        let cur = 0;
        for (const g of gaps) {
            if (g.y1 > cur) res.push(mkCurb(x, cur, 14, g.y1 - cur, 'border'));
            cur = g.y2;
        }
        if (cur < LOT_H) res.push(mkCurb(x, cur, 14, LOT_H - cur, 'border'));
    };
    addSide(0, leftGaps);
    addSide(LOT_W - 14, rightGaps);
    return res;
}

// ----- 10 HANDCRAFTED PROGRESSIVE LEVELS -----
const LEVELS = [
    // 1. Open Lot
    {
        name: 'First Shift',
        tag: 'OPEN',
        tip: 'Pull smoothly into the green bay and stop to lock.',
        par: 18,
        start: { x: 220, y: 545, angle: 0 },
        spots: [{ x: 292, y: 82, angle: 0 }],
        lamps: [mkLamp(26, 220), mkLamp(414, 220), mkLamp(26, 460), mkLamp(414, 460)],
        obstacles: [
            mkCar(76, 82, 0, '#dc2626'),
            mkCar(148, 82, 0, '#0284c7'),
            mkHatch(220, 82, 0, '#eab308'),
            mkCar(364, 82, 0, '#16a34a'),
            mkVan(76, 535, 0, '#cbd5e1'),
            mkBollard(128, 370),
            mkBollard(312, 370),
            mkCone(160, 250)
        ]
    },
    // 2. Reverse Bay
    {
        name: 'Back It In',
        tag: 'REV',
        tip: 'Use Reverse (S / R) & the curved guide arc to back in.',
        par: 26,
        start: { x: 105, y: 540, angle: 0 },
        spots: [{ x: 292, y: 84, angle: Math.PI, requireFacing: true, label: 'REV' }],
        lamps: [mkLamp(26, 190), mkLamp(414, 190), mkLamp(26, 460), mkLamp(414, 460)],
        obstacles: [
            mkCar(76, 84, Math.PI, '#7c3aed'),
            mkCar(148, 84, Math.PI, '#ea580c'),
            mkCar(220, 84, Math.PI, '#0d9488'),
            mkCar(364, 84, Math.PI, '#dc2626'),
            mkCurb(14, 325, 220, 18),
            mkBollard(244, 334),
            mkCar(76, 415, Math.PI / 2, '#475569'),
            mkCone(335, 425),
            mkCone(370, 275)
        ]
    },
    // 3. Curbside Parallel Parking
    {
        name: 'Curbside Parallel',
        tag: 'PARALLEL',
        tip: 'Pull past the pocket, cut the wheel, and reverse alongside the curb.',
        par: 32,
        start: { x: 220, y: 545, angle: 0 },
        spots: [{ x: 84, y: 244, angle: 0, w: 48, h: 82 }],
        lamps: [mkLamp(34, 150), mkLamp(34, 420), mkLamp(406, 180), mkLamp(406, 450)],
        roadBands: [{ type: 'vstreet', x1: 52, x2: 388 }],
        obstacles: [
            mkCurb(14, 14, 38, 612, 'sidewalk'),
            mkCurb(388, 14, 38, 612, 'sidewalk'),
            mkCar(84, 134, 0, '#0284c7'),
            mkCar(84, 354, 0, '#dc2626'),
            mkHatch(84, 468, 0, '#16a34a'),
            mkCar(354, 120, Math.PI, '#d97706'),
            mkVan(354, 265, Math.PI, '#cbd5e1'),
            mkCar(354, 430, Math.PI, '#7c3aed'),
            mkBollard(44, 210),
            mkBollard(44, 278)
        ]
    },
    // 4. Tight S-Curve Alley
    {
        name: 'Service Alley',
        tag: 'ALLEY',
        tip: 'Thread the S-curve curbs cleanly—watch the bumper sonar.',
        par: 34,
        start: { x: 96, y: 560, angle: 0 },
        spots: [{ x: 346, y: 80, angle: 0 }],
        lamps: [mkLamp(30, 395), mkLamp(410, 250), mkLamp(30, 130), mkLamp(410, 520)],
        obstacles: [
            mkCurb(14, 435, 224, 20),
            mkBollard(248, 445),
            mkCurb(198, 285, 228, 20),
            mkBollard(186, 295),
            mkCurb(14, 155, 208, 20),
            mkBollard(232, 165),
            mkVan(270, 80, 0, '#cbd5e1'),
            mkCar(76, 80, Math.PI / 2, '#475569'),
            mkCone(372, 370),
            mkCone(72, 232)
        ]
    },
    // 5. Angled Shopping Plaza
    {
        name: 'Diagonal Strip',
        tag: 'ANGLED',
        tip: 'Loop the island and glide into the 40° plaza stall.',
        par: 30,
        start: { x: 88, y: 550, angle: 0 },
        spots: [{ x: 254, y: 94, angle: 0.65 }],
        lamps: [mkLamp(220, 315, 165), mkLamp(26, 190), mkLamp(414, 190)],
        obstacles: [
            mkCar(84, 94, 0.65, '#dc2626'),
            mkCar(169, 94, 0.65, '#0284c7'),
            mkHatch(340, 94, 0.65, '#eab308'),
            mkCurb(150, 302, 140, 26),
            mkBollard(142, 315),
            mkBollard(298, 315),
            mkCar(354, 445, -0.65, '#16a34a'),
            mkCar(354, 535, -0.65, '#7c3aed'),
            mkCone(82, 315),
            mkCone(358, 245)
        ]
    },
    // 6. Active Moving Traffic Avenue
    {
        name: 'Active Avenue',
        tag: 'TRAFFIC',
        tip: 'Time the two-way lot avenue traffic and park across the road.',
        par: 34,
        start: { x: 220, y: 552, angle: 0 },
        spots: [{ x: 148, y: 82, angle: 0 }],
        openGaps: [
            { side: 'left', y1: 215, y2: 375 },
            { side: 'right', y1: 215, y2: 375 }
        ],
        roadBands: [{ type: 'havenue', y1: 215, y2: 375 }],
        lamps: [mkLamp(30, 195), mkLamp(410, 195), mkLamp(30, 395), mkLamp(410, 395)],
        traffic: [
            mkWrapTraffic(255, -1, 360, 1.55, '#38bdf8', 'sedan', false),
            mkWrapTraffic(335, 1, 90, 1.45, '#f97316', 'hatch', false)
        ],
        obstacles: [
            mkCar(74, 82, 0, '#dc2626'),
            mkCar(222, 82, 0, '#7c3aed'),
            mkVan(296, 82, 0, '#cbd5e1'),
            mkCar(370, 82, 0, '#16a34a'),
            mkCurb(14, 192, 128, 16),
            mkCurb(298, 192, 128, 16),
            mkCurb(14, 382, 128, 16),
            mkCurb(298, 382, 128, 16),
            mkBollard(150, 200),
            mkBollard(290, 200),
            mkBollard(150, 390),
            mkBollard(290, 390)
        ]
    },
    // 7. Multi-Bay Valet Combo
    {
        name: 'Double Valet',
        tag: 'VALET',
        tip: 'Lock Bay 1 (Drop-off), then swing up and reverse into VIP Bay 2!',
        par: 46,
        start: { x: 96, y: 552, angle: 0 },
        spots: [
            { x: 356, y: 472, angle: Math.PI / 2, label: '1' },
            { x: 148, y: 84, angle: Math.PI, requireFacing: true, label: '2·REV' }
        ],
        lamps: [mkLamp(148, 305), mkLamp(292, 305), mkLamp(26, 170), mkLamp(414, 540)],
        obstacles: [
            mkCurb(136, 292, 168, 26),
            mkBollard(126, 305),
            mkBollard(314, 305),
            mkCar(74, 84, Math.PI, '#dc2626'),
            mkCar(222, 84, Math.PI, '#0284c7'),
            mkCar(296, 84, Math.PI, '#16a34a'),
            mkVan(370, 84, Math.PI, '#cbd5e1'),
            mkCar(356, 398, Math.PI / 2, '#d97706'),
            mkHatch(356, 548, Math.PI / 2, '#7c3aed'),
            mkCone(76, 305)
        ]
    },
    // 8. Security Patrol Loop
    {
        name: 'Security Loop',
        tag: 'PATROL',
        tip: 'Merge with the circling patrol cruisers to claim the north-east bay.',
        par: 42,
        start: { x: 82, y: 560, angle: 0 },
        spots: [{ x: 364, y: 82, angle: 0 }],
        lamps: [mkLamp(160, 240), mkLamp(280, 240), mkLamp(160, 400), mkLamp(280, 400)],
        traffic: [
            mkPatrolTraffic([
                { x: 82, y: 172 }, { x: 358, y: 172 },
                { x: 358, y: 474 }, { x: 82, y: 474 }
            ], 0, 1.45, '#1e293b', true),
            mkPatrolTraffic([
                { x: 82, y: 172 }, { x: 358, y: 172 },
                { x: 358, y: 474 }, { x: 82, y: 474 }
            ], 2, 1.45, '#1e293b', true)
        ],
        obstacles: [
            mkCurb(148, 228, 144, 188),
            mkCar(74, 82, 0, '#0284c7'),
            mkCar(148, 82, 0, '#dc2626'),
            mkCar(290, 82, 0, '#ea580c'),
            mkHatch(222, 560, Math.PI / 2, '#16a34a'),
            mkVan(348, 560, Math.PI / 2, '#cbd5e1'),
            mkBollard(156, 236),
            mkBollard(284, 236),
            mkBollard(156, 408),
            mkBollard(284, 408)
        ]
    },
    // 9. Night Shift Headlights Stage
    {
        name: 'Midnight Lot',
        tag: 'NIGHT',
        tip: 'Night shift! Sweep your headlights through the garage and reverse in.',
        par: 40,
        night: true,
        start: { x: 96, y: 556, angle: 0 },
        spots: [{ x: 222, y: 84, angle: Math.PI, requireFacing: true, label: 'REV' }],
        lamps: [
            mkLamp(30, 185, 135),
            mkLamp(410, 185, 135),
            mkLamp(30, 490, 135),
            mkLamp(410, 350, 135)
        ],
        obstacles: [
            mkCurb(14, 418, 214, 18),
            mkBollard(238, 427),
            mkCurb(206, 260, 220, 18),
            mkBollard(196, 269),
            mkCar(74, 84, Math.PI, '#dc2626'),
            mkCar(148, 84, Math.PI, '#0284c7'),
            mkCar(296, 84, Math.PI, '#7c3aed'),
            mkVan(370, 84, Math.PI, '#cbd5e1'),
            mkCar(84, 340, Math.PI / 2, '#d97706'),
            mkHatch(354, 495, -Math.PI / 2, '#16a34a'),
            mkCone(340, 355),
            mkCone(92, 200)
        ]
    },
    // 10. Grand Valet Night Finale
    {
        name: 'VIP Midnight',
        tag: 'NIGHT',
        tip: 'Final exam: Night lot + patrol cruiser + 2-bay valet combo!',
        par: 58,
        night: true,
        start: { x: 200, y: 558, angle: 0 },
        spots: [
            { x: 358, y: 458, angle: Math.PI / 2, label: '1' },
            { x: 148, y: 84, angle: Math.PI, requireFacing: true, label: '2·REV' }
        ],
        openGaps: [
            { side: 'left', y1: 256, y2: 344 },
            { side: 'right', y1: 256, y2: 344 }
        ],
        roadBands: [{ type: 'havenue', y1: 256, y2: 344 }],
        lamps: [
            mkLamp(30, 190, 145),
            mkLamp(410, 190, 145),
            mkLamp(30, 465, 145),
            mkLamp(410, 465, 145)
        ],
        traffic: [
            mkWrapTraffic(300, -1, 370, 1.55, '#1e293b', 'sedan', true)
        ],
        obstacles: [
            mkCar(74, 84, Math.PI, '#dc2626'),
            mkCar(222, 84, Math.PI, '#0284c7'),
            mkCar(296, 84, Math.PI, '#16a34a'),
            mkTruck(370, 86, Math.PI, '#d97706'),
            mkCar(358, 384, Math.PI / 2, '#7c3aed'),
            mkHatch(358, 534, Math.PI / 2, '#ea580c'),
            mkCurb(14, 232, 134, 16),
            mkCurb(292, 232, 134, 16),
            mkCurb(14, 352, 118, 16),
            mkCurb(14, 456, 130, 16),
            mkBollard(158, 240),
            mkBollard(282, 240),
            mkBollard(142, 360),
            mkCone(232, 192)
        ]
    }
];

function mulberry32(seed) {
    return function () {
        seed |= 0;
        seed = seed + 0x6D2B79F5 | 0;
        let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}

function genLevel(n, customSeed = null) {
    const diff = Math.max(1, n - LEVELS.length);
    const rng = mulberry32(customSeed !== null ? (customSeed >>> 0) : (n * 7919 + 31));
    const pick = arr => arr[Math.floor(rng() * arr.length)];
    const night = n % 3 === 0;
    const revRequired = rng() < 0.45;
    const cols = [74, 148, 222, 296, 370];
    const spotCol = Math.floor(rng() * cols.length);
    const tilt = diff >= 2 && rng() < 0.35 ? pick([0.45, -0.45]) : 0;

    const obs = [];
    const makers = [mkCar, mkHatch, mkVan];
    if (diff >= 3) makers.push(mkTruck);

    cols.forEach((cx, i) => {
        if (i === spotCol) return;
        if (rng() < 0.78) {
            obs.push(pick(makers)(cx, 84, revRequired ? Math.PI + tilt : tilt, pickColor(n * 7 + i)));
        }
    });

    const hasTraffic = diff >= 1 && rng() < 0.55;
    const traffic = [];
    const openGaps = [];
    const roadBands = [];
    if (hasTraffic) {
        openGaps.push({ side: 'left', y1: 265, y2: 355 }, { side: 'right', y1: 265, y2: 355 });
        roadBands.push({ type: 'havenue', y1: 265, y2: 355 });
        const dir = rng() < 0.5 ? 1 : -1;
        traffic.push(mkWrapTraffic(310, dir, dir > 0 ? 70 : 370, 1.4 + Math.min(0.8, diff * 0.08), '#1e293b', 'sedan', n % 2 === 0));
    } else {
        const wallY = 300 + Math.floor(rng() * 70);
        const leftSide = rng() < 0.5;
        if (leftSide) {
            obs.push(mkCurb(14, wallY, 210, 18));
            obs.push(mkBollard(234, wallY + 9));
        } else {
            obs.push(mkCurb(216, wallY, 210, 18));
            obs.push(mkBollard(206, wallY + 9));
        }
    }

    const startX = pick([96, 220, 344]);
    for (let i = 0; i < Math.min(4, 1 + Math.floor(diff / 2)); i++) {
        const cx = 70 + rng() * 300;
        const cy = hasTraffic ? (rng() < 0.5 ? 195 : 435) : (185 + rng() * 240);
        if (Math.hypot(cx - startX, cy - 552) > 100 && Math.hypot(cx - cols[spotCol], cy - 84) > 110) {
            obs.push(rng() < 0.4 ? mkBollard(cx, cy) : mkCone(cx, cy));
        }
    }

    const sp = {
        x: cols[spotCol],
        y: 84,
        angle: revRequired ? Math.PI + tilt : tilt,
        requireFacing: revRequired,
        label: revRequired ? 'REV' : ''
    };

    return {
        name: `Master Lot ${n}`,
        tag: night ? 'NIGHT' : (hasTraffic ? 'TRAFFIC' : (revRequired ? 'REV' : 'LOT')),
        tip: revRequired ? 'Back cleanly into the highlighted stall.' : 'Park cleanly inside the highlighted stall.',
        par: 34 + Math.min(20, diff * 2),
        night,
        start: { x: startX, y: 552, angle: 0 },
        spots: [sp],
        openGaps,
        roadBands,
        traffic,
        lamps: [mkLamp(30, 185), mkLamp(410, 185), mkLamp(30, 470), mkLamp(410, 470)],
        obstacles: obs
    };
}

// ----- LEVEL LOADING & STATE -----
function computeLiveStars(accPct = 100) {
    const clean = damage === 0;
    const onTime = elapsed <= parTime;
    const accurate = accPct >= 70;
    if (clean && onTime && accurate) return 3;
    if ((clean && onTime) || (clean && accurate) || (onTime && accurate && damage <= 20)) return 2;
    return 1;
}

function formatStars(n) {
    return '★'.repeat(n) + '☆'.repeat(3 - n);
}

function syncGearUI() {
    const isRev = car.gear === 'R';
    if (gearSpan) gearSpan.textContent = car.gear;
    if (hudGearBtn) hudGearBtn.classList.toggle('is-reverse', isRev);
    if (tGearBtn) {
        tGearBtn.textContent = car.gear;
        tGearBtn.classList.toggle('is-reverse', isRev);
    }
    if (tBrakeLabel) tBrakeLabel.textContent = car.manualRev ? 'BRK' : 'BRK/R';
    if (tGasLabel) tGasLabel.textContent = car.manualRev ? 'REV' : 'GAS';
}

function setGear(nextGear, playClick = true, isManual = false) {
    const changed = car.gear !== nextGear || (isManual && car.manualRev !== (nextGear === 'R'));
    car.gear = nextGear;
    if (isManual) car.manualRev = (nextGear === 'R');
    syncGearUI();
    if (changed && playClick && gameState === STATE_PLAYING) Sound.gearShift(nextGear === 'R');
}

function toggleGear() {
    const next = car.manualRev ? 'D' : 'R';
    setGear(next, true, true);
}

function updateHUD() {
    if (levelSpan) levelSpan.textContent = String(levelIndex + 1);
    if (bestSpan) bestSpan.textContent = String(highScore);
    if (currencySpan) currencySpan.textContent = String(currency);
    if (timerSpan) timerSpan.textContent = `${elapsed.toFixed(1)}s`;
    if (starsSpan) starsSpan.textContent = formatStars(computeLiveStars(100));
    if (steerGaugeThumb) {
        const pct = 50 + (car.steerAngle / VS.maxSteer) * 40;
        steerGaugeThumb.style.left = `${pct}%`;
    }
}

function addCallout(x, y, text, color = '#22c55e') {
    callouts.push({ x, y, text, color, life: 56, maxLife: 56 });
}

function buildLevel(idx) {
    levelIndex = idx;
    syncVehicle();
    let def;
    if (mpIsActive()) {
        const r = mpParking.round;
        if (mpParking.track === 'classic' && mpParking.lotSeq.length) {
            const pickIdx = mpParking.lotSeq[r % mpParking.lotSeq.length];
            def = LEVELS[pickIdx];
        } else {
            def = genLevel(LEVELS.length + 1 + (r % 6), mpParking.seedHash + r * 7919);
        }
    } else {
        def = idx < LEVELS.length ? LEVELS[idx] : genLevel(idx + 1);
    }
    levelName = def.name;
    levelTag = def.tag || '';
    levelTip = def.tip || '';
    parTime = def.par;
    isNightLot = Boolean(def.night);
    lamps = (def.lamps || []).map(l => ({ ...l }));
    roadBands = (def.roadBands || []).map(r => ({ ...r }));

    obstacles = buildBorders(def.openGaps || []).concat(def.obstacles.map(o => ({ ...o })));
    trafficCars = (def.traffic || []).map(t => ({
        ...t,
        waypoints: t.waypoints ? t.waypoints.map(p => ({ ...p })) : null
    }));

    bayList = def.spots.map(s => ({
        ...s,
        w: Math.max(s.w || SPOT_W, VW + 12),
        h: Math.max(s.h || SPOT_H, VH + 14)
    }));
    activeBayIndex = 0;
    spot = { ...bayList[0] };
    bayAccuracies = [];

    car.x = def.start.x;
    car.y = def.start.y;
    car.angle = def.start.angle;
    car.speed = 0;
    car.vx = 0;
    car.vy = 0;
    car.steerAngle = 0;
    car.gear = 'D';
    car.manualRev = false;
    car.brakeHoldTimer = 0;
    car.braking = false;
    car.reversing = false;
    car.drifting = false;
    syncGearUI();

    damage = 0;
    scratches = 0;
    elapsed = 0;
    holdTimer = 0;
    aligned = false;
    alignHint = '';
    lastTickStep = 0;
    particles = [];
    tyreMarks = [];
    callouts = [];
    levelScore = 0;
    damageCooldown = 0;
    shakeMag = 0;
    sensorTimer = 0;
    sensorStatus = { front: 999, rear: 999, min: 999, frontAngle: 0, rearAngle: 0 };
    clearInputs();
    updateHUD();
}

function startLevel(idx) {
    buildLevel(idx);
    paused = false;
    pauseOverlay.classList.remove('open');
    mobileMenuOverlay.classList.remove('open');
    if (mobileMenuBtn) mobileMenuBtn.setAttribute('aria-expanded', 'false');
    gameState = STATE_PLAYING;
    initAudio();
    startEngineSound();
}

function setPaused(val) {
    if (gameState !== STATE_PLAYING && val) return;
    paused = Boolean(val);
    if (paused) clearInputs();
    pauseOverlay.classList.toggle('open', paused && !mobileMenuOverlay.classList.contains('open') && !garageOverlay.classList.contains('open') && !levelOverlay.classList.contains('open') && !helpOverlay.classList.contains('open'));
    const pBtn = document.getElementById('pauseBtn');
    if (pBtn) pBtn.classList.toggle('active', paused);
    if (menuPauseText) menuPauseText.textContent = paused ? 'Resume' : 'Pause';
    syncMasterVolume();
}

// ----- COLLISION MATH (SAT with MTV + Circle-OBB MTV + Distance Queries) -----
function cornersOf(o) {
    const a = o.angle || 0;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const hw = o.w / 2;
    const hh = o.h / 2;
    return [
        { x: o.x + c * hw - s * -hh, y: o.y + s * hw + c * -hh },
        { x: o.x + c * hw - s * hh,  y: o.y + s * hw + c * hh },
        { x: o.x + c * -hw - s * hh, y: o.y + s * -hw + c * hh },
        { x: o.x + c * -hw - s * -hh, y: o.y + s * -hw + c * -hh }
    ];
}

function projectCorners(corners, ax, ay) {
    let min = Infinity;
    let max = -Infinity;
    for (let i = 0; i < corners.length; i++) {
        const d = corners[i].x * ax + corners[i].y * ay;
        if (d < min) min = d;
        if (d > max) max = d;
    }
    return { min, max };
}

function obbMTV(a, b) {
    const ca = cornersOf(a);
    const cb = cornersOf(b);
    const angA = a.angle || 0;
    const angB = b.angle || 0;
    const axes = [
        [Math.cos(angA), Math.sin(angA)],
        [-Math.sin(angA), Math.cos(angA)],
        [Math.cos(angB), Math.sin(angB)],
        [-Math.sin(angB), Math.cos(angB)]
    ];
    let minOverlap = Infinity;
    let bestNx = 0;
    let bestNy = 0;
    for (let i = 0; i < 4; i++) {
        const ax = axes[i][0];
        const ay = axes[i][1];
        const pa = projectCorners(ca, ax, ay);
        const pb = projectCorners(cb, ax, ay);
        const ov = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
        if (ov <= 0) return null;
        if (ov < minOverlap) {
            minOverlap = ov;
            bestNx = ax;
            bestNy = ay;
        }
    }
    // Ensure normal points from b toward a (push a out of b)
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    if (dx * bestNx + dy * bestNy < 0) {
        bestNx = -bestNx;
        bestNy = -bestNy;
    }
    return { nx: bestNx, ny: bestNy, depth: minOverlap };
}

function circleObbMTV(carBox, cx, cy, r) {
    const ang = carBox.angle || 0;
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const dx = cx - carBox.x;
    const dy = cy - carBox.y;
    const lx = dx * c + dy * s;
    const ly = -dx * s + dy * c;
    const hw = carBox.w / 2;
    const hh = carBox.h / 2;
    const qx = Math.max(-hw, Math.min(hw, lx));
    const qy = Math.max(-hh, Math.min(hh, ly));
    const vx = lx - qx;
    const vy = ly - qy;
    const distSq = vx * vx + vy * vy;
    if (distSq >= r * r) return null;
    const dist = Math.sqrt(distSq);
    let lnx, lny, depth;
    if (dist > 0.0001) {
        lnx = -vx / dist; // push car away from circle
        lny = -vy / dist;
        depth = r - dist;
    } else {
        lnx = 0;
        lny = -1;
        depth = r;
    }
    // rotate normal back to world
    return {
        nx: lnx * c - lny * s,
        ny: lnx * s + lny * c,
        depth
    };
}

function distPointToObb(px, py, o) {
    const ang = o.angle || 0;
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const dx = px - o.x;
    const dy = py - o.y;
    const lx = dx * c + dy * s;
    const ly = -dx * s + dy * c;
    const qx = Math.max(-o.w / 2, Math.min(o.w / 2, lx));
    const qy = Math.max(-o.h / 2, Math.min(o.h / 2, ly));
    return Math.hypot(lx - qx, ly - qy);
}

const CAR_HITBOX_SCALE = 0.90;

function getCarBox() {
    return { x: car.x, y: car.y, w: VW * CAR_HITBOX_SCALE, h: VH * CAR_HITBOX_SCALE, angle: car.angle };
}

function collideWithObstacle(carBox, ob) {
    if (ob.kind === 'cone' && ob.knocked) return null;
    if (ob.kind === 'cone' || ob.kind === 'bollard') {
        return circleObbMTV(carBox, ob.x, ob.y, ob.r);
    }
    return obbMTV(carBox, ob);
}

// ----- PROXIMITY PARKING SENSORS -----
function updateProximitySensors(dt) {
    const fx = Math.sin(car.angle);
    const fy = -Math.cos(car.angle);
    const rx = Math.cos(car.angle);
    const ry = Math.sin(car.angle);
    const hh = VH * 0.48;
    const hw = VW * 0.44;

    const frontPts = [
        { x: car.x + fx * hh, y: car.y + fy * hh },
        { x: car.x + fx * hh - rx * hw, y: car.y + fy * hh - ry * hw },
        { x: car.x + fx * hh + rx * hw, y: car.y + fy * hh + ry * hw }
    ];
    const rearPts = [
        { x: car.x - fx * hh, y: car.y - fy * hh },
        { x: car.x - fx * hh - rx * hw, y: car.y - fy * hh - ry * hw },
        { x: car.x - fx * hh + rx * hw, y: car.y - fy * hh + ry * hw }
    ];

    let dFront = 999;
    let dRear = 999;

    const checkList = (arr) => {
        for (let i = 0; i < arr.length; i++) {
            const ob = arr[i];
            if (ob.kind === 'cone' && ob.knocked) continue;
            // Quick coarse cull
            const maxR = Math.max(ob.w || 20, ob.h || 20, ob.r || 10) + VH + 45;
            if (Math.abs(ob.x - car.x) > maxR || Math.abs(ob.y - car.y) > maxR) continue;

            const isCircle = ob.kind === 'cone' || ob.kind === 'bollard';
            for (let j = 0; j < 3; j++) {
                const df = isCircle
                    ? Math.max(0, Math.hypot(frontPts[j].x - ob.x, frontPts[j].y - ob.y) - ob.r)
                    : distPointToObb(frontPts[j].x, frontPts[j].y, ob);
                if (df < dFront) dFront = df;

                const dr = isCircle
                    ? Math.max(0, Math.hypot(rearPts[j].x - ob.x, rearPts[j].y - ob.y) - ob.r)
                    : distPointToObb(rearPts[j].x, rearPts[j].y, ob);
                if (dr < dRear) dRear = dr;
            }
        }
    };

    checkList(obstacles);
    checkList(trafficCars);

    const minD = Math.min(dFront, dRear);
    sensorStatus.front = dFront;
    sensorStatus.rear = dRear;
    sensorStatus.min = minD;

    // Beep logic: prioritize active direction of travel, or very close obstacle while maneuvering
    const relevantDist = car.gear === 'R' || car.speed < -0.04
        ? Math.min(dRear, dFront + 10)
        : Math.min(dFront, dRear + 12);

    const activeDriving = Math.abs(car.speed) > 0.05 || input.up || input.down;
    if (relevantDist < 34 && activeDriving && !aligned) {
        const closeness = Math.max(0, Math.min(1, 1 - relevantDist / 34));
        const interval = relevantDist < 8 ? 0.11 : relevantDist < 17 ? 0.21 : 0.38;
        sensorTimer -= dt;
        if (sensorTimer <= 0) {
            Sound.sensorBeep(closeness);
            sensorTimer = interval;
        }
    } else {
        sensorTimer = Math.min(sensorTimer, 0.08);
    }
}

// ----- PARTICLES & EFFECTS -----
function addSparks(x, y, count = 8) {
    if (!motionOn()) return;
    for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 0.8 + Math.random() * 3.4;
        particles.push({
            x, y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            life: 14 + Math.random() * 12,
            size: 2.2 + Math.random() * 1.5,
            color: Math.random() < 0.5 ? '#facc15' : '#fb7185'
        });
    }
}

function addExhaustOrSmoke(x, y, color, size = 3.2, life = 22) {
    if (!motionOn()) return;
    particles.push({
        x, y,
        vx: (Math.random() - 0.5) * 0.45,
        vy: (Math.random() - 0.5) * 0.45,
        life,
        size,
        color
    });
}

function explodeCar() {
    if (!motionOn()) return;
    const colors = ['#ef4444', '#f97316', '#facc15', '#e2e8f0', '#475569'];
    for (let i = 0; i < 55; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 1 + Math.random() * 4.8;
        particles.push({
            x: car.x + (Math.random() - 0.5) * VW,
            y: car.y + (Math.random() - 0.5) * VH,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            life: 28 + Math.random() * 32,
            size: 3 + Math.random() * 2.5,
            color: colors[Math.floor(Math.random() * colors.length)]
        });
    }
}

function knockCone(ob) {
    if (ob.knocked) return;
    ob.knocked = true;
    const d = Math.hypot(car.vx, car.vy) || 1;
    ob.vx = (car.vx / d) * (2.2 + Math.random() * 1.8);
    ob.vy = (car.vy / d) * (2.2 + Math.random() * 1.8);
    ob.spin = (Math.random() - 0.5) * 0.42;
    ob.rot = 0;
    ob.life = 52;
    car.speed *= 0.9;
    Sound.coneHit();
    if (damageCooldown <= 0) {
        damage = Math.min(100, damage + 4);
        scratches++;
        damageCooldown = 18;
        if (motionOn()) shakeMag = 2.5;
        addCallout(ob.x, ob.y - 12, 'CONE!', '#fb923c');
    }
    addSparks(ob.x, ob.y, 4);
}

// ----- ACKERMANN CAR PHYSICS -----
function updateCar(dt60) {
    // 1. Steering input with smooth front-wheel angle
    const steerDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const speedNorm = Math.min(1, Math.abs(car.speed) / 2.2);
    // Slightly gentler steering rate at high speed, full nimble lock at parking speed
    const rate = VS.steerRate * (1 - speedNorm * 0.25) * dt60;
    if (steerDir !== 0) {
        car.steerAngle = Math.max(-VS.maxSteer, Math.min(VS.maxSteer, car.steerAngle + steerDir * rate));
    } else {
        // Real car behavior: self-centers smoothly while rolling, holds pre-angled wheels when stopped
        const returnRate = (0.008 + speedNorm * 0.085) * dt60;
        if (Math.abs(car.steerAngle) <= returnRate) car.steerAngle = 0;
        else car.steerAngle -= Math.sign(car.steerAngle) * returnRate;
    }

    // 2. Intuitive Throttle / Brake / Reverse & D/R Gear logic
    car.braking = false;
    const gas = input.up;
    const brk = input.down;

    if (car.manualRev) {
        // Explicit Reverse Gear ('R'): GAS reverses smoothly, BRK brakes cleanly
        if (gas) {
            if (car.speed > 0.05) {
                car.braking = true;
                car.speed = Math.max(0, car.speed - VS.brake * dt60);
            } else {
                car.speed = Math.max(-VS.maxRev, car.speed - VS.accel * 0.85 * dt60);
            }
        } else if (brk) {
            car.braking = true;
            if (Math.abs(car.speed) <= VS.brake * dt60) car.speed = 0;
            else car.speed -= Math.sign(car.speed) * VS.brake * dt60;
        } else {
            car.speed *= Math.pow(0.955, dt60);
            if (Math.abs(car.speed) < 0.015) car.speed = 0;
        }
    } else {
        // Default Automatic Drive ('D'): GAS = Forward, BRK/REV = Brake then Reverse smoothly
        if (gas) {
            car.brakeHoldTimer = 0;
            if (car.speed < -0.05) {
                car.braking = true;
                car.speed = Math.min(0, car.speed + VS.brake * dt60);
            } else {
                if (car.gear !== 'D') setGear('D', true, false);
                car.speed = Math.min(VS.maxSpeed, car.speed + VS.accel * dt60);
            }
        } else if (brk) {
            if (car.speed > 0.06) {
                car.braking = true;
                car.speed = Math.max(0, car.speed - VS.brake * dt60);
                car.brakeHoldTimer = 0;
            } else {
                car.brakeHoldTimer += dt60 / 60;
                if (car.brakeHoldTimer >= 0.11 || car.speed < -0.01) {
                    if (car.gear !== 'R') setGear('R', true, false);
                    car.speed = Math.max(-VS.maxRev, car.speed - VS.accel * 0.85 * dt60);
                } else {
                    car.braking = true;
                    car.speed = 0;
                }
            }
        } else {
            car.brakeHoldTimer = 0;
            car.speed *= Math.pow(0.955, dt60);
            if (Math.abs(car.speed) < 0.015) {
                car.speed = 0;
                if (car.gear !== 'D') setGear('D', false, false);
            }
        }
    }

    // 3. Handbrake: locks rear tires for crisp stop or tight pivot drift
    const drifting = input.hand && Math.abs(car.speed) > 0.65 && Math.abs(car.steerAngle) > 0.12;
    car.drifting = drifting;
    if (input.hand) {
        car.braking = true;
        const hbDecay = drifting ? 0.965 : 0.84;
        car.speed *= Math.pow(hbDecay, dt60);
        if (Math.abs(car.speed) < 0.025) car.speed = 0;
    }

    car.reversing = car.gear === 'R' || car.speed < -0.02;

    // 4. Ackermann bicycle kinematics
    const wheelbase = VH * 0.62;
    const prevX = car.x;
    const prevY = car.y;
    const prevAngle = car.angle;

    const fxPrev = Math.sin(car.angle);
    const fyPrev = -Math.cos(car.angle);
    const rxPrev = Math.cos(car.angle);
    const ryPrev = Math.sin(car.angle);
    const rearPrevX = car.x - fxPrev * VH * 0.31;
    const rearPrevY = car.y - fyPrev * VH * 0.31;
    const wlPrev = { x: rearPrevX - rxPrev * VW * 0.38, y: rearPrevY - ryPrev * VW * 0.38 };
    const wrPrev = { x: rearPrevX + rxPrev * VW * 0.38, y: rearPrevY + ryPrev * VW * 0.38 };

    const driftBoost = drifting ? VS.drift : 1.0;
    const omega = (car.speed / wheelbase) * Math.tan(car.steerAngle) * driftBoost;
    car.angle += omega * dt60;

    const fx = Math.sin(car.angle);
    const fy = -Math.cos(car.angle);

    // Subtle lateral grip lag only during handbrake drift; crisp zero-slop Ackermann tracking otherwise
    const grip = drifting ? 0.16 : 0.72;
    const targetVx = fx * car.speed;
    const targetVy = fy * car.speed;
    car.vx += (targetVx - car.vx) * Math.min(1, grip * dt60);
    car.vy += (targetVy - car.vy) * Math.min(1, grip * dt60);

    // 5. Sub-stepped movement & SAT MTV collision resolution
    const moveX = car.vx * dt60;
    const moveY = car.vy * dt60;
    const dist = Math.hypot(moveX, moveY);
    const steps = Math.max(1, Math.ceil(dist / 1.4));
    const sx = moveX / steps;
    const sy = moveY / steps;

    let hitInfo = null;
    for (let s = 0; s < steps; s++) {
        car.x += sx;
        car.y += sy;

        const carBox = getCarBox();
        const checkAll = (list, isTraffic) => {
            for (let i = 0; i < list.length; i++) {
                const ob = list[i];
                const mtv = collideWithObstacle(carBox, ob);
                if (!mtv) continue;
                if (ob.kind === 'cone') {
                    knockCone(ob);
                    continue;
                }
                // Push car cleanly out along MTV
                car.x += mtv.nx * (mtv.depth + 0.35);
                car.y += mtv.ny * (mtv.depth + 0.35);
                carBox.x = car.x;
                carBox.y = car.y;
                if (!hitInfo || mtv.depth > hitInfo.depth) {
                    hitInfo = { ob, mtv, isTraffic };
                }
            }
        };
        checkAll(obstacles, false);
        checkAll(trafficCars, true);
    }

    // Soft outer boundary clamp (prevents driving out of open avenue road gaps)
    const minX = 14 + VW * 0.45;
    const maxX = LOT_W - 14 - VW * 0.45;
    const minY = 14 + VH * 0.45;
    const maxY = LOT_H - 14 - VH * 0.45;
    if (car.x < minX || car.x > maxX || car.y < minY || car.y > maxY) {
        car.x = Math.max(minX, Math.min(maxX, car.x));
        car.y = Math.max(minY, Math.min(maxY, car.y));
        car.speed *= 0.35;
        car.vx *= 0.35;
        car.vy *= 0.35;
    }

    // Tire marks on handbrake drift or hard braking
    const moved = Math.hypot(car.x - prevX, car.y - prevY);
    const hardBrake = car.braking && Math.abs(car.speed) > 1.8;
    if ((drifting || hardBrake) && moved > 0.25) {
        const rx = Math.cos(car.angle);
        const ry = Math.sin(car.angle);
        const rearX = car.x - fx * VH * 0.31;
        const rearY = car.y - fy * VH * 0.31;
        const wl = { x: rearX - rx * VW * 0.38, y: rearY - ry * VW * 0.38 };
        const wr = { x: rearX + rx * VW * 0.38, y: rearY + ry * VW * 0.38 };
        const alpha = drifting ? Math.min(0.65, moved / 2.2) : 0.32;
        tyreMarks.push({ x1: wlPrev.x, y1: wlPrev.y, x2: wl.x, y2: wl.y, a: alpha });
        tyreMarks.push({ x1: wrPrev.x, y1: wrPrev.y, x2: wr.x, y2: wr.y, a: alpha });
        if (tyreMarks.length > 520) tyreMarks.splice(0, tyreMarks.length - 520);
        if (drifting && frameCount % 2 === 0) {
            addExhaustOrSmoke(wl.x, wl.y, 'rgba(190,200,215,0.38)', 3.6, 20);
            addExhaustOrSmoke(wr.x, wr.y, 'rgba(190,200,215,0.38)', 3.6, 20);
        }
    }

    // Handle collision response (tactile scrape/bump, never wedged)
    if (hitInfo) {
        const { ob, mtv, isTraffic } = hitInfo;
        const vn = car.vx * mtv.nx + car.vy * mtv.ny;
        const impactSpeed = Math.max(Math.abs(vn), Math.abs(car.speed) * 0.65);

        // Dampen normal component so car slides gracefully along curbs/walls
        if (vn < 0) {
            car.vx -= mtv.nx * vn * 1.25;
            car.vy -= mtv.ny * vn * 1.25;
        }
        car.speed = (car.vx * fx + car.vy * fy) * 0.55;
        // Slightly unwind angle if wedged turning into wall
        if (mtv.depth > 2) car.angle = prevAngle + (car.angle - prevAngle) * 0.3;

        const contactX = car.x - mtv.nx * (VW * 0.42);
        const contactY = car.y - mtv.ny * (VH * 0.35);
        addSparks(contactX, contactY, impactSpeed > 0.7 ? 12 : 5);

        if (damageCooldown <= 0) {
            const dmgAmt = isTraffic
                ? Math.max(12, Math.round(10 + impactSpeed * 12))
                : Math.max(6, Math.round(5 + impactSpeed * 9));
            damage = Math.min(100, damage + dmgAmt);
            scratches++;
            damageCooldown = 26;
            Sound.scrape(impactSpeed);
            if (motionOn()) shakeMag = Math.min(9, 2.5 + impactSpeed * 2.4);
            addCallout(contactX, contactY - 12, isTraffic ? 'CRASH!' : (impactSpeed > 1.2 ? 'BUMP!' : 'SCRATCH!'), '#f87171');
            if (damage >= 100) failLevel();
        }
    }
}

// ----- MOVING TRAFFIC / PATROL AI -----
function updateTraffic(dt60) {
    for (let i = 0; i < trafficCars.length; i++) {
        const tc = trafficCars[i];
        if (tc.hornCd > 0) tc.hornCd -= dt60;

        // Check if player is directly in front of this traffic car
        const fx = Math.sin(tc.angle);
        const fy = -Math.cos(tc.angle);
        const dx = car.x - tc.x;
        const dy = car.y - tc.y;
        const ahead = dx * fx + dy * fy;
        const lateral = Math.abs(-dx * fy + dy * fx);
        const blocked = ahead > 18 && ahead < 78 && lateral < (tc.w * 0.65 + VW * 0.65);

        tc.braking = blocked;
        const targetSpd = blocked ? 0 : tc.speed;
        const accel = blocked ? 0.16 : 0.07;
        tc.curSpeed += (targetSpd - tc.curSpeed) * Math.min(1, accel * dt60);
        if (blocked && tc.curSpeed < 0.25 && tc.hornCd <= 0 && gameState === STATE_PLAYING) {
            Sound.horn();
            tc.hornCd = 150;
        }

        if (tc.mode === 'wrap') {
            tc.x += tc.dir * tc.curSpeed * dt60;
            tc.angle = tc.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
            if (tc.dir > 0 && tc.x > LOT_W + 64) tc.x = -64;
            if (tc.dir < 0 && tc.x < -64) tc.x = LOT_W + 64;
        } else if (tc.mode === 'loop') {
            const target = tc.waypoints[tc.wpIdx];
            const tx = target.x - tc.x;
            const ty = target.y - tc.y;
            const dist = Math.hypot(tx, ty);
            if (dist < 10) {
                tc.wpIdx = (tc.wpIdx + 1) % tc.waypoints.length;
            } else {
                const desiredAngle = Math.atan2(ty, tx) + Math.PI / 2;
                const diff = normalizeAngle(desiredAngle - tc.angle);
                tc.angle += diff * Math.min(1, 0.14 * dt60);
                tc.x += Math.sin(tc.angle) * tc.curSpeed * dt60;
                tc.y -= Math.cos(tc.angle) * tc.curSpeed * dt60;
            }
        }
    }
}

// ----- PARKING ALIGNMENT & MULTI-BAY VALET LOGIC -----
function normalizeAngle(a) {
    return ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
}

function parkingState() {
    const ang = spot.angle || 0;
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const SW = spot.w || SPOT_W;
    const SH = spot.h || SPOT_H;
    const dx = car.x - spot.x;
    const dy = car.y - spot.y;
    const lx = dx * c + dy * s;
    const ly = -dx * s + dy * c;

    const maxLx = (SW - VW) / 2 + 7;
    const maxLy = (SH - VH) / 2 + 8;
    const posOK = Math.abs(lx) <= maxLx && Math.abs(ly) <= maxLy;
    const nearBay = Math.abs(lx) <= SW * 0.7 && Math.abs(ly) <= SH * 0.7;

    const rawDiff = Math.abs(normalizeAngle(car.angle - ang));
    const dAng = spot.requireFacing ? rawDiff : Math.min(rawDiff, Math.PI - rawDiff);
    const angleOK = dAng <= ANGLE_TOL;
    const wrongWay = Boolean(spot.requireFacing && posOK && rawDiff > Math.PI - 0.55);
    const stopped = Math.abs(car.speed) < 0.12;

    const centerScore = Math.max(0, 1 - Math.hypot(lx / Math.max(1, maxLx), ly / Math.max(1, maxLy)) * 0.7);
    const angleScore = Math.max(0, 1 - dAng / ANGLE_TOL);
    const accuracyPct = Math.round((centerScore * 0.55 + angleScore * 0.45) * 100);

    return { lx, ly, dAng, posOK, nearBay, angleOK, wrongWay, stopped, accuracyPct, ok: posOK && angleOK && stopped };
}

function checkParking(dt) {
    const st = parkingState();
    aligned = st.posOK && st.angleOK;

    if (st.wrongWay) alignHint = 'TURN AROUND · REVERSE IN';
    else if (st.posOK && !st.angleOK) alignHint = 'STRAIGHTEN WHEEL';
    else if (st.posOK && st.angleOK && !st.stopped) alignHint = 'STOP TO LOCK';
    else if (st.ok) alignHint = bayList.length > 1 ? `LOCKING BAY ${activeBayIndex + 1}/${bayList.length}...` : 'LOCKING IN...';
    else alignHint = '';

    if (st.ok) {
        holdTimer += dt;
        const step = Math.floor((holdTimer / HOLD_LOCK_SEC) * 4);
        if (step > lastTickStep && step <= 3) {
            lastTickStep = step;
            Sound.lockTick(step / 4);
        }
        if (holdTimer >= HOLD_LOCK_SEC) {
            bayAccuracies.push(st.accuracyPct);
            if (activeBayIndex + 1 < bayList.length) {
                // Multi-bay valet combo transition!
                activeBayIndex++;
                spot = { ...bayList[activeBayIndex] };
                holdTimer = 0;
                lastTickStep = 0;
                aligned = false;
                Sound.bayLock();
                addCallout(car.x, car.y - 26, `BAY ${activeBayIndex}/${bayList.length} LOCKED!`, '#4ade80');
                addSparks(car.x, car.y, 12);
            } else {
                completeLevel(st);
            }
        }
    } else {
        holdTimer = Math.max(0, holdTimer - dt * 2.2);
        if (holdTimer <= 0.01) lastTickStep = 0;
    }
}

function completeLevel(st) {
    if (gameState !== STATE_PLAYING) return;
    clearInputs();
    const avgAccuracy = bayAccuracies.length
        ? Math.round(bayAccuracies.reduce((a, b) => a + b, 0) / bayAccuracies.length)
        : st.accuracyPct;
    const timeBonus = Math.max(0, Math.round((parTime - elapsed) * 6));
    const accuracyBonus = Math.round(avgAccuracy * 1.4);
    const noDmgBonus = damage === 0 ? 120 : 0;
    const valetBonus = bayList.length > 1 ? 100 : 0;
    const stars = computeLiveStars(avgAccuracy);

    levelScore = 150 + timeBonus + accuracyBonus + noDmgBonus + valetBonus + stars * 40;
    totalScore += levelScore;
    const reward = 20 + Math.floor(levelScore / 15);
    lastResult = {
        timeBonus,
        accuracy: avgAccuracy,
        accuracyBonus,
        noDmg: damage === 0,
        underPar: elapsed <= parTime,
        stars,
        reward
    };

    if (mpIsActive()) {
        Sound.success();
        gameState = STATE_COMPLETE;
        updateHUD();
        mpParkingOnLotComplete(levelScore, elapsed);
        return;
    }

    const lvlKey = String(levelIndex + 1);
    levelStars[lvlKey] = Math.max(levelStars[lvlKey] || 0, stars);

    currency += reward;
    lastParkFlawless = damage === 0;
    maxUnlocked = Math.max(maxUnlocked, levelIndex + 2);
    highScore = Math.max(highScore, levelScore);
    saveData();
    checkAchievements();
    Sound.success();
    gameState = STATE_COMPLETE;
    updateHUD();
}

function failLevel() {
    if (gameState !== STATE_PLAYING) return;
    clearInputs();
    if (damage >= 100) explodeCar();
    if (motionOn()) shakeMag = 12;
    Sound.crash();
    gameState = STATE_FAILED;
    if (mpIsActive()) {
        mpParkingOnWreck();
        return;
    }
    saveData();
}

// ----- RENDERING -----
function drawLot() {
    ensureOffscreenAssets();
    ctx.fillStyle = theme.bg0;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    ctx.save();
    ctx.translate(LOT_X, LOT_Y);

    // Textured asphalt floor
    ctx.fillStyle = isNightLot ? asphaltPatternNight : asphaltPatternDay;
    ctx.fillRect(0, 0, LOT_W, LOT_H);

    // Subtle road bands (avenues / parallel streets)
    for (const rb of roadBands) {
        if (rb.type === 'havenue') {
            ctx.fillStyle = isNightLot ? '#0b101d' : '#141b2b';
            ctx.fillRect(0, rb.y1, LOT_W, rb.y2 - rb.y1);
            // Yellow double center line or dashed center
            const midY = (rb.y1 + rb.y2) / 2;
            ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
            ctx.lineWidth = 2;
            ctx.setLineDash([16, 12]);
            ctx.beginPath();
            ctx.moveTo(0, midY);
            ctx.lineTo(LOT_W, midY);
            ctx.stroke();
            ctx.setLineDash([]);
            // Crosswalk stripes near center
            ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
            for (let y = rb.y1 + 10; y < rb.y2 - 12; y += 16) {
                ctx.fillRect(198, y, 44, 7);
            }
        } else if (rb.type === 'vstreet') {
            ctx.fillStyle = isNightLot ? '#0b101d' : '#151d2e';
            ctx.fillRect(rb.x1, 14, rb.x2 - rb.x1, LOT_H - 28);
            const midX = (rb.x1 + rb.x2) / 2;
            ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
            ctx.lineWidth = 2;
            ctx.setLineDash([18, 14]);
            ctx.beginPath();
            ctx.moveTo(midX, 24);
            ctx.lineTo(midX, LOT_H - 24);
            ctx.stroke();
            ctx.setLineDash([]);
        }
    }

    // Subtle bay stall divider lines along standard top parking row (when not parallel street)
    const isParallel = roadBands.some(r => r.type === 'vstreet');
    if (!isParallel) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.13)';
        ctx.lineWidth = 2;
        [38, 112, 186, 260, 334, 408].forEach(bx => {
            ctx.beginPath();
            ctx.moveTo(bx, 38);
            ctx.lineTo(bx, 126);
            ctx.stroke();
        });
        // Wheel stops at top of top-row stalls
        ctx.fillStyle = 'rgba(226, 232, 240, 0.22)';
        [74, 148, 222, 296, 370].forEach(cx => {
            ctx.fillRect(cx - 16, 36, 32, 5);
        });
    }

    // Subtle accent perimeter trim
    ctx.strokeStyle = isNightLot ? 'rgba(56, 189, 248, 0.45)' : theme.accent;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(1.25, 1.25, LOT_W - 2.5, LOT_H - 2.5);

    ctx.restore();
}

function drawSpot() {
    // Also subtly preview upcoming bays in multi-bay valet levels
    for (let i = activeBayIndex + 1; i < bayList.length; i++) {
        const b = bayList[i];
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.angle || 0);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 5]);
        ctx.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h);
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.font = '800 12px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`BAY ${i + 1}`, 0, 4);
        ctx.restore();
    }

    ctx.save();
    ctx.translate(spot.x, spot.y);
    ctx.rotate(spot.angle || 0);
    const SW = spot.w || SPOT_W;
    const SH = spot.h || SPOT_H;
    const pulse = motionOn() ? (0.55 + Math.sin(frameCount * 0.09) * 0.45) : 0.85;

    // Soft bay glow fill
    const fillCol = aligned
        ? `rgba(34, 197, 94, ${0.22 + (holdTimer / HOLD_LOCK_SEC) * 0.22})`
        : `rgba(56, 189, 248, ${0.08 + pulse * 0.08})`;
    ctx.fillStyle = fillCol;
    ctx.beginPath();
    ctx.roundRect(-SW / 2, -SH / 2, SW, SH, 6);
    ctx.fill();

    // Dashed perimeter outline
    ctx.lineWidth = aligned ? 3 : 2.2;
    ctx.setLineDash(aligned ? [] : [8, 6]);
    ctx.strokeStyle = aligned ? '#22c55e' : `rgba(56, 189, 248, ${0.55 + pulse * 0.45})`;
    ctx.strokeRect(-SW / 2, -SH / 2, SW, SH);
    ctx.setLineDash([]);

    // Corner alignment brackets that snap inward when aligned
    const inset = aligned ? 1 : 4 + (1 - pulse) * 2.5;
    const bl = 10;
    ctx.strokeStyle = aligned ? '#4ade80' : '#38bdf8';
    ctx.lineWidth = 2.8;
    const corners = [
        [-SW / 2 - inset, -SH / 2 - inset, 1, 1],
        [SW / 2 + inset, -SH / 2 - inset, -1, 1],
        [-SW / 2 - inset, SH / 2 + inset, 1, -1],
        [SW / 2 + inset, SH / 2 + inset, -1, -1]
    ];
    for (const [cx, cy, sx, sy] of corners) {
        ctx.beginPath();
        ctx.moveTo(cx + sx * bl, cy);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx, cy + sy * bl);
        ctx.stroke();
    }

    // Center mark & directional nose chevron if facing is required
    ctx.fillStyle = aligned ? 'rgba(74, 222, 128, 0.72)' : 'rgba(56, 189, 248, 0.42)';
    ctx.font = '800 22px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(spot.label || 'P', 0, 7);

    if (spot.requireFacing) {
        // Draw nose-direction chevron pointing toward local -Y (front of bay)
        ctx.strokeStyle = aligned ? '#4ade80' : '#fbbf24';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-9, -SH / 2 + 18);
        ctx.lineTo(0, -SH / 2 + 8);
        ctx.lineTo(9, -SH / 2 + 18);
        ctx.stroke();
    }

    // Radial hold-to-lock confirmation ring
    if (holdTimer > 0) {
        const prog = Math.min(1, holdTimer / HOLD_LOCK_SEC);
        ctx.strokeStyle = 'rgba(34, 197, 94, 0.25)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, 26, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
        ctx.stroke();
    }

    ctx.restore();
}

// ----- BACKUP TRAJECTORY ARC (Ackermann Real-Time Projection) -----
function drawBackupTrajectory() {
    if (gameState !== STATE_PLAYING) return;
    if (car.gear !== 'R' && car.speed >= -0.02) return;

    const wheelbase = VH * 0.62;
    const steps = 24;
    const ds = -4.2; // reverse step length
    const halfW = VW * 0.44;
    const rearOff = VH * 0.48;

    let px = car.x;
    let py = car.y;
    let pang = car.angle;

    const leftPts = [];
    const rightPts = [];
    const bars = [];

    for (let i = 0; i <= steps; i++) {
        const fx = Math.sin(pang);
        const fy = -Math.cos(pang);
        const rx = Math.cos(pang);
        const ry = Math.sin(pang);
        const bx = px - fx * rearOff;
        const by = py - fy * rearOff;
        const lp = { x: bx - rx * halfW, y: by - ry * halfW };
        const rp = { x: bx + rx * halfW, y: by + ry * halfW };
        leftPts.push(lp);
        rightPts.push(rp);
        if (i === 7 || i === 15 || i === 23) bars.push([lp, rp, i]);

        const dTheta = (ds / wheelbase) * Math.tan(car.steerAngle);
        pang += dTheta;
        px += Math.sin(pang) * ds;
        py -= Math.cos(pang) * ds;
    }

    ctx.save();
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.62)';

    ctx.beginPath();
    leftPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();

    ctx.beginPath();
    rightPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();

    ctx.setLineDash([]);
    bars.forEach(([l, r, idx]) => {
        ctx.strokeStyle = idx === 7 ? 'rgba(239, 68, 68, 0.7)' : idx === 15 ? 'rgba(251, 191, 36, 0.52)' : 'rgba(56, 189, 248, 0.42)';
        ctx.lineWidth = idx === 7 ? 2.2 : 1.5;
        ctx.beginPath();
        ctx.moveTo(l.x, l.y);
        ctx.lineTo(r.x, r.y);
        ctx.stroke();
    });
    ctx.restore();
}

// ----- PROXIMITY BUMPER SONAR ARCS -----
function drawProximityArcs() {
    if (gameState !== STATE_PLAYING || aligned) return;
    const drawZone = (dist, isRear) => {
        if (dist > 34) return;
        const closeness = Math.max(0, Math.min(1, 1 - dist / 34));
        const color = dist < 9 ? '#ef4444' : dist < 19 ? '#f59e0b' : '#4ade80';
        const rings = dist < 9 ? 3 : dist < 19 ? 2 : 1;

        ctx.save();
        ctx.translate(car.x, car.y);
        ctx.rotate(car.angle);
        const baseY = isRear ? VH * 0.48 : -VH * 0.48;
        const aStart = isRear ? Math.PI * 0.22 : -Math.PI * 0.78;
        const aEnd = isRear ? Math.PI * 0.78 : -Math.PI * 0.22;

        ctx.strokeStyle = color;
        ctx.lineCap = 'round';
        for (let r = 1; r <= rings; r++) {
            ctx.globalAlpha = (0.35 + closeness * 0.55) * (1 - (r - 1) * 0.22);
            ctx.lineWidth = r === 1 ? 2.4 : 1.8;
            ctx.beginPath();
            ctx.arc(0, baseY + (isRear ? -4 : 4), 11 + r * 6, aStart, aEnd);
            ctx.stroke();
        }
        ctx.restore();
    };
    drawZone(sensorStatus.front, false);
    drawZone(sensorStatus.rear, true);
}

// ----- OBSTACLES & ENVIRONMENT PROPS -----
function drawWall(w) {
    const x = w.x - w.w / 2;
    const y = w.y - w.h / 2;
    ctx.save();
    // Cast shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 3, w.w, w.h, 3);
    ctx.fill();

    if (w.style === 'sidewalk') {
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.roundRect(x, y, w.w, w.h, 3);
        ctx.fill();
        // Sidewalk slab joints
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.lineWidth = 1;
        for (let sy = y + 36; sy < y + w.h - 10; sy += 36) {
            ctx.beginPath();
            ctx.moveTo(x + 2, sy);
            ctx.lineTo(x + w.w - 2, sy);
            ctx.stroke();
        }
        // Curb edge highlight
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.38)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, w.w - 2, w.h - 2);
    } else if (w.style === 'border') {
        ctx.fillStyle = '#273244';
        ctx.fillRect(x, y, w.w, w.h);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.fillRect(x, y, w.w, 2);
    } else {
        // Raised concrete island curb with hazard end tips
        ctx.fillStyle = '#3b4a62';
        ctx.beginPath();
        ctx.roundRect(x, y, w.w, w.h, 5);
        ctx.fill();
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        // Yellow reflective safety tips on ends
        ctx.fillStyle = 'rgba(250, 204, 21, 0.72)';
        if (w.w >= w.h) {
            ctx.fillRect(x + 2, y + 2, 6, w.h - 4);
            ctx.fillRect(x + w.w - 8, y + 2, 6, w.h - 4);
        } else {
            ctx.fillRect(x + 2, y + 2, w.w - 4, 6);
            ctx.fillRect(x + 2, y + w.h - 8, w.w - 4, 6);
        }
    }
    ctx.restore();
}

function drawBollard(b) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.arc(2, 2.5, b.r + 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#334155';
    ctx.beginPath(); ctx.arc(0, 0, b.r + 1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath(); ctx.arc(0, 0, b.r - 1.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.arc(0, 0, b.r * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
}

function drawCone(c) {
    ctx.save();
    ctx.translate(c.x, c.y);
    if (c.knocked) {
        ctx.rotate(c.rot || 0);
        ctx.globalAlpha = Math.max(0, Math.min(1, (c.life || 0) / 36));
    }
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.arc(1.5, 2, c.r + 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9a3412';
    ctx.beginPath(); ctx.roundRect(-c.r, -c.r, c.r * 2, c.r * 2, 3); ctx.fill();
    ctx.fillStyle = '#f97316';
    ctx.beginPath(); ctx.arc(0, 0, c.r * 0.88, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.88)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, 0, c.r * 0.5, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
}

function drawLampPost(l) {
    ctx.save();
    ctx.translate(l.x, l.y);
    // Warm subtle pool on day lot too
    if (!isNightLot) {
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 44);
        g.addColorStop(0, 'rgba(253, 224, 71, 0.14)');
        g.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.fill();
    }
    // Pole base
    ctx.fillStyle = '#475569';
    ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = isNightLot ? '#fef08a' : '#cbd5e1';
    ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
}

// ----- DETAILED TOP-DOWN VEHICLE RENDERER (WITH VISIBLE TURNING FRONT WHEELS!) -----
function drawWheel(wx, wy, ww, wh, rot = 0) {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(rot);
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.roundRect(-ww / 2, -wh / 2, ww, wh, 2);
    ctx.fill();
    // Subtle tread highlight
    ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.fillRect(-ww / 2 + 1, -wh / 2 + 2, ww - 2, 2);
    ctx.fillRect(-ww / 2 + 1, wh / 2 - 4, ww - 2, 2);
    ctx.restore();
}

function drawVehicle(opts) {
    const {
        x, y, angle, w, h, color,
        vtype = 'sedan',
        isPlayer = false,
        isPatrol = false,
        steerAngle = 0,
        braking = false,
        reversing = false,
        headlights = false
    } = opts;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // 1. Soft drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.roundRect(-w / 2 + 3, -h / 2 + 4, w, h, 8);
    ctx.fill();

    // 2. Four tires (front tires visually steer by steerAngle!)
    const wheelW = 5.5;
    const wheelH = 12.5;
    const frontY = -h / 2 + 12;
    const rearY = h / 2 - 12;
    const trackX = w / 2 - 0.6;

    drawWheel(-trackX, frontY, wheelW, wheelH, steerAngle);
    drawWheel(trackX, frontY, wheelW, wheelH, steerAngle);
    drawWheel(-trackX, rearY, wheelW, wheelH, 0);
    drawWheel(trackX, rearY, wheelW, wheelH, 0);

    // 3. Headlight beams (day subtle glow; night handled brightly in lighting layer + beam overlay)
    if (headlights) {
        const beamLen = isNightLot ? 150 : 72;
        const beamSpread = isNightLot ? 48 : 22;
        const g = ctx.createLinearGradient(0, -h / 2, 0, -h / 2 - beamLen);
        g.addColorStop(0, isNightLot ? 'rgba(255, 250, 220, 0.36)' : 'rgba(255, 250, 220, 0.14)');
        g.addColorStop(1, 'rgba(255, 250, 220, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(-w / 2 + 4, -h / 2);
        ctx.lineTo(-w / 2 - beamSpread, -h / 2 - beamLen);
        ctx.lineTo(w / 2 + beamSpread, -h / 2 - beamLen);
        ctx.lineTo(w / 2 - 4, -h / 2);
        ctx.closePath();
        ctx.fill();
    }

    // 4. Reverse light beams when backing up
    if (isPlayer && reversing) {
        const rg = ctx.createLinearGradient(0, h / 2, 0, h / 2 + 42);
        rg.addColorStop(0, isNightLot ? 'rgba(240, 249, 255, 0.42)' : 'rgba(240, 249, 255, 0.22)');
        rg.addColorStop(1, 'rgba(240, 249, 255, 0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.moveTo(-w / 2 + 5, h / 2);
        ctx.lineTo(-w / 2 - 12, h / 2 + 42);
        ctx.lineTo(w / 2 + 12, h / 2 + 42);
        ctx.lineTo(w / 2 - 5, h / 2);
        ctx.closePath();
        ctx.fill();
    }

    // 5. Side mirrors
    ctx.fillStyle = color;
    ctx.fillRect(-w / 2 - 3, -h / 2 + 16, 3.5, 5);
    ctx.fillRect(w / 2 - 0.5, -h / 2 + 16, 3.5, 5);

    // 6. Sculpted chassis body
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, vtype === 'truck' || vtype === 'van' ? 5 : 8);
    ctx.fill();

    // Subtle body sheen border
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Model-specific paint accents
    if (vtype === 'muscle') {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
        ctx.fillRect(-4.5, -h / 2 + 1, 3, h - 2);
        ctx.fillRect(1.5, -h / 2 + 1, 3, h - 2);
    } else if (isPatrol) {
        // White center doors/roof on security patrol car
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-w / 2 + 1, -h * 0.22, w - 2, h * 0.44);
    }

    // 7. Windshields, Cabin Roof, or Truck Bed
    if (vtype === 'truck') {
        // Front cab windshield
        ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
        ctx.beginPath();
        ctx.roundRect(-w / 2 + 4, -h / 2 + 12, w - 8, 10, 3);
        ctx.fill();
        // Open dark cargo bed
        ctx.fillStyle = 'rgba(15, 23, 42, 0.62)';
        ctx.beginPath();
        ctx.roundRect(-w / 2 + 4, -h / 2 + 32, w - 8, h - 38, 3);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.strokeRect(-w / 2 + 5, -h / 2 + 33, w - 10, h - 40);
    } else {
        // Front windshield
        ctx.fillStyle = 'rgba(12, 19, 34, 0.82)';
        ctx.beginPath();
        ctx.roundRect(-w / 2 + 4, -h / 2 + 12, w - 8, 12, 4);
        ctx.fill();
        // Glass glint
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.fillRect(-w / 2 + 6, -h / 2 + 14, w - 16, 3);

        // Roof panel highlight
        ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.beginPath();
        ctx.roundRect(-w / 2 + 5, -h / 2 + 25, w - 10, h - 43, 3);
        ctx.fill();

        // Rear window
        ctx.fillStyle = 'rgba(12, 19, 34, 0.78)';
        ctx.beginPath();
        ctx.roundRect(-w / 2 + 5, h / 2 - 16, w - 10, 8, 3);
        ctx.fill();

        if (vtype === 'sport') {
            // Rear carbon spoiler
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(-w / 2 + 2, h / 2 - 6.5, w - 4, 3.5);
        } else if (vtype === 'van') {
            // Roof cargo rails
            ctx.fillStyle = 'rgba(15,23,42,0.45)';
            ctx.fillRect(-w / 2 + 6, -h / 2 + 26, 2, h - 44);
            ctx.fillRect(w / 2 - 8, -h / 2 + 26, 2, h - 44);
        }
    }

    // Patrol flashing red/blue lightbar
    if (isPatrol) {
        const flash = Math.floor(frameCount / 10) % 2 === 0;
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-w / 2 + 5, -3, w - 10, 6);
        ctx.fillStyle = flash ? '#ef4444' : '#7f1d1d';
        ctx.fillRect(-w / 2 + 6, -2, (w - 12) / 2, 4);
        ctx.fillStyle = !flash ? '#38bdf8' : '#1e3a8a';
        ctx.fillRect(0, -2, (w - 12) / 2, 4);
        if (motionOn()) {
            ctx.fillStyle = flash ? 'rgba(239, 68, 68, 0.25)' : 'rgba(56, 189, 248, 0.25)';
            ctx.beginPath();
            ctx.arc(flash ? -5 : 5, 0, 14, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // 8. Front Headlights
    ctx.fillStyle = headlights ? '#fef9c3' : 'rgba(226, 232, 240, 0.45)';
    ctx.fillRect(-w / 2 + 3.5, -h / 2 + 1.5, 6.5, 3.5);
    ctx.fillRect(w / 2 - 10, -h / 2 + 1.5, 6.5, 3.5);

    // 9. Tail / Brake / Reverse lights
    if (braking) {
        // Vivid glowing brake lights
        ctx.fillStyle = 'rgba(239, 68, 68, 0.48)';
        ctx.beginPath();
        ctx.arc(-w / 2 + 6.5, h / 2 - 2, 7, 0, Math.PI * 2);
        ctx.arc(w / 2 - 6.5, h / 2 - 2, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff2a2a';
    } else {
        ctx.fillStyle = isPlayer || headlights ? 'rgba(220, 38, 38, 0.85)' : 'rgba(185, 28, 28, 0.55)';
    }
    ctx.fillRect(-w / 2 + 3.5, h / 2 - 4.5, 6.5, 3.5);
    ctx.fillRect(w / 2 - 10, h / 2 - 4.5, 6.5, 3.5);

    if (isPlayer && reversing) {
        // Crisp white reverse LEDs tucked inside taillights
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-w / 2 + 10.5, h / 2 - 4.5, 4.5, 3.5);
        ctx.fillRect(w / 2 - 15, h / 2 - 4.5, 4.5, 3.5);
    }

    ctx.restore();
}

// ----- NIGHT LOT HEADLIGHT & LAMP LIGHTING OVERLAY -----
function drawNightLighting() {
    if (!isNightLot || !lightCtx) return;

    lightCtx.globalCompositeOperation = 'source-over';
    lightCtx.clearRect(0, 0, LOT_W, LOT_H);
    lightCtx.fillStyle = 'rgba(4, 8, 18, 0.87)';
    lightCtx.fillRect(0, 0, LOT_W, LOT_H);

    lightCtx.globalCompositeOperation = 'destination-out';

    const punchCircle = (x, y, r, strength = 1) => {
        const g = lightCtx.createRadialGradient(x, y, r * 0.08, x, y, r);
        g.addColorStop(0, `rgba(0,0,0,${strength})`);
        g.addColorStop(0.6, `rgba(0,0,0,${strength * 0.52})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        lightCtx.fillStyle = g;
        lightCtx.beginPath();
        lightCtx.arc(x, y, r, 0, Math.PI * 2);
        lightCtx.fill();
    };

    const punchHeadlightCone = (cx, cy, ang, len, spread) => {
        lightCtx.save();
        lightCtx.translate(cx, cy);
        lightCtx.rotate(ang);
        const g = lightCtx.createRadialGradient(0, -18, 8, 0, -len * 0.55, len);
        g.addColorStop(0, 'rgba(0,0,0,1)');
        g.addColorStop(0.7, 'rgba(0,0,0,0.75)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        lightCtx.fillStyle = g;
        lightCtx.beginPath();
        lightCtx.moveTo(-14, -18);
        lightCtx.lineTo(-spread, -len);
        lightCtx.lineTo(spread, -len);
        lightCtx.lineTo(14, -18);
        lightCtx.closePath();
        lightCtx.fill();
        lightCtx.restore();
    };

    // Overhead lamp posts
    for (const l of lamps) {
        punchCircle(l.x, l.y, l.radius || 135, 0.92);
    }

    // Active parking bay beacon glow
    punchCircle(spot.x, spot.y, 92, 0.88);

    // Player car headlights + soft car halo + reverse lights
    punchCircle(car.x, car.y, 68, 0.85);
    punchHeadlightCone(car.x, car.y, car.angle, 215, 86);
    if (car.reversing) {
        punchHeadlightCone(car.x, car.y, car.angle + Math.PI, 105, 42);
    }

    // Patrol / traffic car headlights
    for (const tc of trafficCars) {
        punchCircle(tc.x, tc.y, 52, 0.72);
        punchHeadlightCone(tc.x, tc.y, tc.angle, 165, 62);
    }

    ctx.drawImage(lightCanvas, 0, 0);

    // Warm golden tint over lamp posts
    ctx.save();
    for (const l of lamps) {
        const g = ctx.createRadialGradient(l.x, l.y, 2, l.x, l.y, (l.radius || 135) * 0.75);
        g.addColorStop(0, 'rgba(253, 224, 71, 0.16)');
        g.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(l.x, l.y, (l.radius || 135) * 0.75, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
}

function drawGuideArrow() {
    const dx = spot.x - car.x;
    const dy = spot.y - car.y;
    const d = Math.hypot(dx, dy);
    if (d < 135) return;
    const ang = Math.atan2(dy, dx);
    ctx.save();
    ctx.translate(car.x + Math.cos(ang) * 48, car.y + Math.sin(ang) * 48);
    ctx.rotate(ang);
    ctx.fillStyle = aligned ? '#4ade80' : '#38bdf8';
    ctx.globalAlpha = 0.65 + (motionOn() ? Math.sin(frameCount * 0.11) * 0.25 : 0);
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(-6, -6.5);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-6, 6.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

function drawInLotHUD() {
    ctx.save();
    ctx.translate(LOT_X, LOT_Y);

    if (gameState === STATE_PLAYING) {
        // Damage / Scratch bar top-left of lot
        const bx = 22;
        const by = 28;
        ctx.fillStyle = 'rgba(10, 16, 28, 0.72)';
        ctx.beginPath();
        ctx.roundRect(bx - 6, by - 14, 118, 28, 6);
        ctx.fill();

        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.beginPath();
        ctx.roundRect(bx, by + 1, 104, 7, 4);
        ctx.fill();

        const dmg = Math.min(100, damage) / 100;
        ctx.fillStyle = dmg === 0 ? '#22c55e' : dmg < 0.5 ? '#facc15' : '#ef4444';
        if (dmg > 0) {
            ctx.beginPath();
            ctx.roundRect(bx, by + 1, Math.max(5, 104 * dmg), 7, 4);
            ctx.fill();
        }
        ctx.fillStyle = dmg === 0 ? '#86efac' : '#f8fafc';
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(dmg === 0 ? 'NO SCRATCH' : `DMG ${Math.round(damage)}%`, bx, by - 3);

        // Stage badge top-right of lot
        const rightText = `${levelName.toUpperCase()} · PAR ${parTime}s`;
        ctx.font = '700 10.5px "JetBrains Mono", monospace';
        const tw = ctx.measureText(rightText).width;
        ctx.fillStyle = 'rgba(10, 16, 28, 0.72)';
        ctx.beginPath();
        ctx.roundRect(LOT_W - 22 - tw - 12, by - 14, tw + 16, 24, 6);
        ctx.fill();
        ctx.textAlign = 'right';
        ctx.fillStyle = elapsed > parTime ? '#f87171' : '#e2e8f0';
        ctx.fillText(rightText, LOT_W - 26, by + 2);

        // Alignment guidance or initial subtle tip at bottom of lot
        const bottomMsg = alignHint || (elapsed < 4.2 ? levelTip : '');
        if (bottomMsg) {
            const isLock = alignHint.includes('LOCKING');
            const isWarn = alignHint.includes('TURN AROUND') || alignHint.includes('STRAIGHTEN');
            ctx.font = '700 11.5px "JetBrains Mono", monospace';
            const mw = Math.min(LOT_W - 44, ctx.measureText(bottomMsg).width + 22);
            ctx.fillStyle = isLock ? 'rgba(20, 83, 45, 0.88)' : isWarn ? 'rgba(120, 53, 15, 0.88)' : 'rgba(10, 16, 28, 0.8)';
            ctx.strokeStyle = isLock ? '#4ade80' : isWarn ? '#fbbf24' : 'rgba(148, 163, 184, 0.35)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.roundRect(LOT_W / 2 - mw / 2, LOT_H - 44, mw, 26, 999);
            ctx.fill();
            ctx.stroke();

            ctx.textAlign = 'center';
            ctx.fillStyle = isLock ? '#86efac' : isWarn ? '#fde68a' : '#e2e8f0';
            ctx.fillText(bottomMsg, LOT_W / 2, LOT_H - 27, LOT_W - 56);
        }
    } else if (gameState === STATE_START) {
        drawModalCard(158, 280, () => {
            ctx.textAlign = 'center';
            ctx.font = '700 28px "Inknut Antiqua", Georgia, serif';
            ctx.fillStyle = theme.accent;
            ctx.fillText('PARKING MANIA', LOT_W / 2, 210);

            const def = selectLevel - 1 < LEVELS.length ? LEVELS[selectLevel - 1] : { name: `Master Lot ${selectLevel}`, tag: 'LOT', tip: '' };
            const prevStars = levelStars[String(selectLevel)] || 0;
            ctx.font = '800 15px "JetBrains Mono", monospace';
            ctx.fillStyle = theme.ink;
            ctx.fillText(`◀  LVL ${selectLevel} · ${def.name.toUpperCase()}  ▶`, LOT_W / 2, 250);

            ctx.font = '700 16px Inter, sans-serif';
            ctx.fillStyle = '#facc15';
            ctx.fillText(prevStars ? formatStars(prevStars) : '☆☆☆', LOT_W / 2, 278);

            ctx.font = '600 12px Inter, sans-serif';
            ctx.fillStyle = theme.inkMuted;
            ctx.fillText(def.tip || 'Ackermann steering · Reverse assist · 3-Star mastery', LOT_W / 2, 310, 320);
            ctx.fillText('W/S Gas & Reverse · A/D Steer · Space Handbrake', LOT_W / 2, 334, 320);

            // Start pill button visual
            ctx.fillStyle = theme.accent;
            ctx.beginPath();
            ctx.roundRect(LOT_W / 2 - 112, 362, 224, 42, 8);
            ctx.fill();
            ctx.font = '800 13.5px "JetBrains Mono", monospace';
            ctx.fillStyle = theme.accentFg || '#ffffff';
            ctx.fillText('START SHIFT  (SPACE / TAP)', LOT_W / 2, 388);
        });
    } else if (gameState === STATE_COMPLETE && lastResult) {
        drawModalCard(136, 322, () => {
            ctx.textAlign = 'center';
            ctx.font = '700 28px "Inknut Antiqua", Georgia, serif';
            ctx.fillStyle = '#22c55e';
            ctx.fillText('PARKED!', LOT_W / 2, 188);

            ctx.font = '800 28px Inter, sans-serif';
            ctx.fillStyle = '#facc15';
            ctx.fillText(formatStars(lastResult.stars), LOT_W / 2, 226);

            ctx.font = '800 16px "JetBrains Mono", monospace';
            ctx.fillStyle = theme.ink;
            ctx.fillText(`SCORE ${levelScore}   ·   +${lastResult.reward} COINS`, LOT_W / 2, 260);

            // 3-star breakdown pills
            ctx.font = '700 11.5px "JetBrains Mono", monospace';
            const rows = [
                [`${lastResult.underPar ? '✓' : '✗'} Time ${elapsed.toFixed(1)}s / ${parTime}s`, lastResult.underPar ? '#4ade80' : '#f87171'],
                [`${lastResult.accuracy >= 70 ? '✓' : '✗'} Alignment Accuracy ${lastResult.accuracy}%`, lastResult.accuracy >= 70 ? '#4ade80' : '#fbbf24'],
                [`${lastResult.noDmg ? '✓' : '✗'} ${lastResult.noDmg ? 'Zero Scratches (+120)' : `${scratches} Scratch${scratches > 1 ? 'es' : ''} (${Math.round(damage)}% dmg)`}`, lastResult.noDmg ? '#4ade80' : '#f87171']
            ];
            rows.forEach(([txt, col], idx) => {
                ctx.fillStyle = col;
                ctx.fillText(txt, LOT_W / 2, 294 + idx * 24);
            });

            ctx.font = '600 11.5px Inter, sans-serif';
            ctx.fillStyle = theme.inkMuted;
            ctx.fillText(`Best High Score: ${highScore}`, LOT_W / 2, 376);

            // Next Level button visual
            ctx.fillStyle = theme.accent;
            ctx.beginPath();
            ctx.roundRect(LOT_W / 2 - 115, 396, 230, 40, 8);
            ctx.fill();
            ctx.font = '800 13px "JetBrains Mono", monospace';
            ctx.fillStyle = theme.accentFg || '#ffffff';
            ctx.fillText('NEXT LOT  (SPACE / TAP)', LOT_W / 2, 421);
        });
    } else if (gameState === STATE_FAILED) {
        drawModalCard(196, 206, () => {
            ctx.textAlign = 'center';
            ctx.font = '700 28px "Inknut Antiqua", Georgia, serif';
            ctx.fillStyle = '#ef4444';
            ctx.fillText('WRECKED', LOT_W / 2, 250);

            ctx.font = '700 14px "JetBrains Mono", monospace';
            ctx.fillStyle = theme.ink;
            ctx.fillText('Damage reached 100%', LOT_W / 2, 286);

            ctx.font = '600 12px Inter, sans-serif';
            ctx.fillStyle = theme.inkMuted;
            ctx.fillText('Use Reverse guide arcs & sonar beeps on tight corners.', LOT_W / 2, 314, 320);

            ctx.fillStyle = theme.accent;
            ctx.beginPath();
            ctx.roundRect(LOT_W / 2 - 102, 338, 204, 40, 8);
            ctx.fill();
            ctx.font = '800 13px "JetBrains Mono", monospace';
            ctx.fillStyle = theme.accentFg || '#ffffff';
            ctx.fillText('RETRY LOT  (R / TAP)', LOT_W / 2, 363);
        });
    }

    ctx.restore();
}

function drawModalCard(y, h, renderContent) {
    ctx.fillStyle = 'rgba(4, 8, 16, 0.56)';
    ctx.fillRect(0, 0, LOT_W, LOT_H);

    ctx.fillStyle = theme.bg1;
    ctx.strokeStyle = theme.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(32, y, LOT_W - 64, h, 14);
    ctx.fill();
    ctx.stroke();
    renderContent();
}

// ----- MAIN UPDATE & RENDER LOOP (dt-normalized for 60/120/144Hz parity) -----
let lastTimestamp = 0;

function update(dt) {
    if (paused) return;
    const dt60 = dt * 60;
    frameCount++;

    if (damageCooldown > 0) damageCooldown = Math.max(0, damageCooldown - dt60);
    if (shakeMag > 0.2) shakeMag *= Math.pow(0.82, dt60);
    else shakeMag = 0;

    updateTraffic(dt60);

    if (gameState === STATE_PLAYING) {
        elapsed += dt;
        updateCar(dt60);
        if (gameState === STATE_PLAYING) {
            updateProximitySensors(dt);
            updateEngineAudio(car.speed, car.reversing, car.drifting);
            checkParking(dt);
            updateHUD();
            if (mpIsActive() && frameCount % 3 === 0) {
                CGMP.send('ghost', {
                    x: Math.round(car.x * 10) / 10,
                    y: Math.round(car.y * 10) / 10,
                    angle: Math.round(car.angle * 100) / 100,
                    steer: Math.round(car.steerAngle * 100) / 100,
                    rev: car.reversing,
                    brk: car.braking,
                    round: mpParking.round,
                    score: mpParking.localScoreTotal,
                    clears: mpParking.localClears,
                    elapsed: Math.round((mpParking.localElapsedTotal + elapsed) * 10) / 10
                });
                const me = mpParking.players[mpParking.localId];
                if (me) me.elapsed = Math.round((mpParking.localElapsedTotal + elapsed) * 10) / 10;
            }
        }
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt60;
        p.y += p.vy * dt60;
        p.life -= dt60;
        if (p.life <= 0) particles.splice(i, 1);
    }

    // Floating callouts
    for (let i = callouts.length - 1; i >= 0; i--) {
        const c = callouts[i];
        c.y -= 0.45 * dt60;
        c.life -= dt60;
        if (c.life <= 0) callouts.splice(i, 1);
    }

    // Knocked cones physics
    for (let i = obstacles.length - 1; i >= 0; i--) {
        const ob = obstacles[i];
        if (ob.kind !== 'cone' || !ob.knocked) continue;
        ob.x += ob.vx * dt60;
        ob.y += ob.vy * dt60;
        ob.vx *= Math.pow(0.95, dt60);
        ob.vy *= Math.pow(0.95, dt60);
        ob.rot += ob.spin * dt60;
        ob.life -= dt60;
        if (ob.life <= 0) obstacles.splice(i, 1);
    }
}

function draw() {
    ctx.setTransform(CANVAS_SCALE * CANVAS_DPR, 0, 0, CANVAS_SCALE * CANVAS_DPR, 0, 0);
    ctx.save();
    if (shakeMag > 0 && motionOn()) {
        ctx.translate((Math.random() - 0.5) * shakeMag, (Math.random() - 0.5) * shakeMag);
    }

    drawLot();

    ctx.save();
    ctx.translate(LOT_X, LOT_Y);

    // Clip cleanly to lot bounds so wrapping avenue traffic never spills outside
    ctx.beginPath();
    ctx.rect(0, 0, LOT_W, LOT_H);
    ctx.clip();

    drawSpot();

    // Tire marks
    if (tyreMarks.length > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(10, 14, 24, 0.78)';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        for (const m of tyreMarks) {
            ctx.globalAlpha = m.a;
            ctx.beginPath();
            ctx.moveTo(m.x1, m.y1);
            ctx.lineTo(m.x2, m.y2);
            ctx.stroke();
        }
        ctx.restore();
    }

    // Backup camera trajectory arc (under car)
    drawBackupTrajectory();

    // Static obstacles
    for (const ob of obstacles) {
        if (ob.kind === 'wall') drawWall(ob);
        else if (ob.kind === 'bollard') drawBollard(ob);
        else if (ob.kind === 'cone') drawCone(ob);
        else if (ob.kind === 'car') {
            drawVehicle({
                x: ob.x, y: ob.y, angle: ob.angle,
                w: ob.w, h: ob.h, color: ob.color,
                vtype: ob.vtype || 'sedan',
                isPlayer: false,
                headlights: false
            });
        }
    }

    // Moving traffic & patrol cars
    for (const tc of trafficCars) {
        drawVehicle({
            x: tc.x, y: tc.y, angle: tc.angle,
            w: tc.w, h: tc.h, color: tc.color,
            vtype: tc.vtype,
            isPatrol: tc.isPatrol,
            braking: tc.braking,
            headlights: true
        });
    }

    // Proximity sonar arcs around player car
    drawProximityArcs();

    // Multiplayer ghost rival cars on the same lot
    if (mpIsActive()) {
        Object.values(mpParking.players).forEach((p) => {
            if (p.id === mpParking.localId || !p.hasGhost || p.round !== mpParking.round) return;
            ctx.save();
            ctx.globalAlpha = 0.46;
            drawVehicle({
                x: p.x, y: p.y, angle: p.angle,
                w: VEHICLE_TYPES.sedan.w, h: VEHICLE_TYPES.sedan.h,
                color: p.color,
                vtype: 'sedan',
                isPlayer: false,
                steerAngle: p.steer || 0,
                braking: Boolean(p.brk),
                reversing: Boolean(p.rev),
                headlights: false
            });
            ctx.globalAlpha = 0.92;
            ctx.font = '700 10px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = p.color;
            ctx.fillText(String(p.name || 'Rival').slice(0, 10), p.x, p.y - 34);
            ctx.restore();
        });
    }

    // Player car with turning front wheels & realistic lights
    const playerType = (mpIsActive() && mpParking.mode === '1v1')
        ? 'sedan'
        : (VEHICLES.find(v => v.id === equippedVehicle) || VEHICLES[0]).type;
    drawVehicle({
        x: car.x, y: car.y, angle: car.angle,
        w: VW, h: VH, color: playerPaint(),
        vtype: playerType,
        isPlayer: true,
        steerAngle: car.steerAngle,
        braking: car.braking,
        reversing: car.reversing,
        headlights: true
    });

    // Overhead lamp posts
    for (const l of lamps) drawLampPost(l);

    // Night-lot headlight darkness & light cones
    drawNightLighting();

    // Directional guide arrow when far from bay
    if (gameState === STATE_PLAYING) drawGuideArrow();

    // Particles
    for (const p of particles) {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life / 24));
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // Floating callouts
    for (const c of callouts) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, c.life / 24));
        ctx.font = '800 12px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillText(c.text, c.x + 1, c.y + 1);
        ctx.fillStyle = c.color;
        ctx.fillText(c.text, c.x, c.y);
        ctx.restore();
    }

    ctx.restore();

    drawInLotHUD();
    ctx.restore();
}

function gameLoop(ts) {
    if (!lastTimestamp) lastTimestamp = ts;
    const rawDt = (ts - lastTimestamp) / 1000;
    lastTimestamp = ts;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    update(dt);
    draw();
    requestAnimationFrame(gameLoop);
}

// ----- GARAGE & LEVEL SELECT RENDERERS -----
function renderGarage() {
    garageList.innerHTML = '';

    const mkCard = (item, kind, ownedList, equippedId, swatch) => {
        const owned = ownedList.includes(item.id);
        const equipped = equippedId === item.id;
        const div = document.createElement('div');
        div.className = 'vehicle-card';
        const swatchStyle = swatch ? item.color : '#475569';
        div.innerHTML = `
            <div class="info">
                <div class="color-dot" style="background:${swatchStyle}"></div>
                <div>
                    <div class="name">${item.name}${kind === 'veh' ? ` <span style="font-size:0.7em; opacity:0.7; text-transform:capitalize;">(${item.type})</span>` : ''}</div>
                    <div class="price">${item.price === 0 ? 'Free' : `<i class="fa-solid fa-coins" style="color:#facc15;"></i> ${item.price}`}</div>
                </div>
            </div>
            <div>
                ${equipped ? '<button type="button" class="buy-btn equipped">✓ Equipped</button>' :
                 owned ? `<button type="button" class="buy-btn owned" data-kind="${kind}" data-id="${item.id}">Equip</button>` :
                 `<button type="button" class="buy-btn" data-kind="${kind}" data-id="${item.id}" data-price="${item.price}">Buy</button>`}
            </div>
        `;
        garageList.appendChild(div);
    };

    const mkHeader = (title, subtitle) => {
        const h = document.createElement('div');
        h.className = 'section-header';
        h.textContent = `${title} — ${subtitle}`;
        garageList.appendChild(h);
    };

    mkHeader('Vehicles', 'changes size, turning lock & speed');
    VEHICLES.forEach(v => mkCard(v, 'veh', ownedVehicles, equippedVehicle, false));

    mkHeader('Paint', 'custom finish');
    CAR_COLORS.forEach(c => mkCard(c, 'col', ownedColors, equippedColor, true));

    garageList.querySelectorAll('.buy-btn[data-id]').forEach(btn => {
        btn.addEventListener('click', () => {
            const kind = btn.dataset.kind;
            const id = btn.dataset.id;
            const isVeh = kind === 'veh';
            const ownedList = isVeh ? ownedVehicles : ownedColors;
            if (ownedList.includes(id)) {
                if (isVeh) { equippedVehicle = id; syncVehicle(); }
                else { equippedColor = id; }
                saveData();
                renderGarage();
                playSfx('click');
                return;
            }
            const price = parseInt(btn.dataset.price, 10);
            if (currency >= price) {
                currency -= price;
                ownedList.push(id);
                if (isVeh) { equippedVehicle = id; syncVehicle(); }
                else { equippedColor = id; }
                saveData();
                renderGarage();
                Sound.coin();
                checkAchievements();
            } else if (window.CG) {
                window.CG.toast('Not enough coins!');
            }
        });
    });

    saveData();
}

function tagClass(tag) {
    if (tag === 'NIGHT') return 'tag-night';
    if (tag === 'TRAFFIC' || tag === 'PATROL') return 'tag-traffic';
    if (tag === 'VALET') return 'tag-valet';
    if (tag === 'REV' || tag === 'PARALLEL') return 'tag-rev';
    return '';
}

function renderLevelSelect() {
    levelGrid.innerHTML = '';
    const totalShown = Math.max(LEVELS.length, maxUnlocked + 1);
    for (let lvl = 1; lvl <= totalShown; lvl++) {
        const unlocked = lvl <= maxUnlocked;
        const stars = levelStars[String(lvl)] || 0;
        const def = lvl <= LEVELS.length ? LEVELS[lvl - 1] : { name: `Master Lot ${lvl}`, tag: 'ENDLESS' };
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'lvl-tile' + (lvl === levelIndex + 1 ? ' current' : '');
        btn.disabled = !unlocked;
        btn.innerHTML = `
            <div class="lvl-top">
                <span class="lvl-num">${unlocked ? `LVL ${lvl}` : '<i class="fa-solid fa-lock"></i>'}</span>
                ${def.tag ? `<span class="lvl-tag ${tagClass(def.tag)}">${def.tag}</span>` : ''}
            </div>
            <div class="lvl-name">${unlocked ? def.name : 'Locked Lot'}</div>
            <div class="lvl-stars">${unlocked ? formatStars(stars) : '☆☆☆'}</div>
        `;
        if (unlocked) {
            btn.addEventListener('click', () => {
                selectLevel = lvl;
                levelOverlay.classList.remove('open');
                startLevel(lvl - 1);
                playSfx('click');
            });
        }
        levelGrid.appendChild(btn);
    }
    saveData();
}

function anyModalOpen() {
    return garageOverlay.classList.contains('open') ||
        levelOverlay.classList.contains('open') ||
        pauseOverlay.classList.contains('open') ||
        helpOverlay.classList.contains('open') ||
        mobileMenuOverlay.classList.contains('open');
}

function closeAllModals() {
    garageOverlay.classList.remove('open');
    levelOverlay.classList.remove('open');
    pauseOverlay.classList.remove('open');
    helpOverlay.classList.remove('open');
    mobileMenuOverlay.classList.remove('open');
    if (mobileMenuBtn) mobileMenuBtn.setAttribute('aria-expanded', 'false');
}

function openGarage(open) {
    if (open) closeAllModals();
    garageOverlay.classList.toggle('open', open);
    if (open) {
        if (gameState === STATE_PLAYING && !paused) setPaused(true);
        renderGarage();
        playSfx('open');
    } else {
        if (gameState === STATE_PLAYING && paused && !anyModalOpen()) setPaused(false);
        playSfx('close');
    }
}

function openLevelSelect(open) {
    if (open) closeAllModals();
    levelOverlay.classList.toggle('open', open);
    if (open) {
        if (gameState === STATE_PLAYING && !paused) setPaused(true);
        renderLevelSelect();
        playSfx('open');
    } else {
        if (gameState === STATE_PLAYING && paused && !anyModalOpen()) setPaused(false);
        playSfx('close');
    }
}

function openHelp(open) {
    if (open) closeAllModals();
    helpOverlay.classList.toggle('open', open);
    if (open) {
        if (gameState === STATE_PLAYING && !paused) setPaused(true);
        playSfx('open');
    } else {
        if (gameState === STATE_PLAYING && paused && !anyModalOpen()) setPaused(false);
        playSfx('close');
    }
}

function syncMobileMenuSound() {
    const muted = isMuted();
    if (menuSoundIcon) menuSoundIcon.className = muted ? 'fa-solid fa-volume-xmark' : 'fa-solid fa-volume-high';
    if (menuSoundText) menuSoundText.textContent = muted ? 'Sound: Off' : 'Sound: On';
}

function openMobileMenu(open) {
    if (open) {
        closeAllModals();
        if (gameState === STATE_PLAYING && !paused) {
            paused = true;
            syncMasterVolume();
        }
        saveData();
        syncMobileMenuSound();
        if (menuPauseText) menuPauseText.textContent = gameState === STATE_PLAYING ? 'Resume Shift' : 'Close Menu';
        mobileMenuOverlay.classList.add('open');
        if (mobileMenuBtn) mobileMenuBtn.setAttribute('aria-expanded', 'true');
        playSfx('open');
    } else {
        mobileMenuOverlay.classList.remove('open');
        if (mobileMenuBtn) mobileMenuBtn.setAttribute('aria-expanded', 'false');
        if (gameState === STATE_PLAYING && paused) setPaused(false);
        playSfx('close');
    }
}

// Modal buttons
document.getElementById('closeShop').addEventListener('click', () => openGarage(false));
garageOverlay.addEventListener('click', (e) => { if (e.target === garageOverlay) openGarage(false); });
document.getElementById('closeLevelBtn').addEventListener('click', () => openLevelSelect(false));
levelOverlay.addEventListener('click', (e) => { if (e.target === levelOverlay) openLevelSelect(false); });

document.getElementById('resumeBtn').addEventListener('click', () => setPaused(false));
document.getElementById('retryPauseBtn').addEventListener('click', () => startLevel(levelIndex));
document.getElementById('pauseLevelsBtn').addEventListener('click', () => openLevelSelect(true));
document.getElementById('closeHelpBtn').addEventListener('click', () => openHelp(false));
document.getElementById('helpDoneBtn').addEventListener('click', () => openHelp(false));
helpOverlay.addEventListener('click', (e) => { if (e.target === helpOverlay) openHelp(false); });

// Mobile burger menu bindings
if (mobileMenuBtn) {
    mobileMenuBtn.addEventListener('click', () => {
        openMobileMenu(!mobileMenuOverlay.classList.contains('open'));
    });
}
document.getElementById('closeMobileMenuBtn').addEventListener('click', () => openMobileMenu(false));
mobileMenuOverlay.addEventListener('click', (e) => { if (e.target === mobileMenuOverlay) openMobileMenu(false); });
document.getElementById('menuPauseBtn').addEventListener('click', () => openMobileMenu(false));
document.getElementById('menuRestartBtn').addEventListener('click', () => {
    mobileMenuOverlay.classList.remove('open');
    if (mobileMenuBtn) mobileMenuBtn.setAttribute('aria-expanded', 'false');
    startLevel(levelIndex);
});
document.getElementById('menuLevelsBtn').addEventListener('click', () => openLevelSelect(true));
document.getElementById('menuGarageBtn').addEventListener('click', () => openGarage(true));
document.getElementById('menuSoundBtn').addEventListener('click', () => {
    if (window.CG && window.CG.setMuted) {
        window.CG.setMuted(!window.CG.isMuted());
        if (!window.CG.isMuted()) playSfx('click');
    }
    syncMobileMenuSound();
});
document.getElementById('menuHelpBtn').addEventListener('click', () => openHelp(true));
const menuMpBtn = document.getElementById('menuMpBtn');
if (menuMpBtn) {
    menuMpBtn.addEventListener('click', () => {
        openMobileMenu(false);
        if (window.CGMP) CGMP.openModal();
    });
}

// HUD gear pill toggle
if (hudGearBtn) {
    hudGearBtn.addEventListener('click', () => {
        if (gameState !== STATE_PLAYING || paused) return;
        initAudio();
        toggleGear();
    });
}

// ----- VOLUME SLIDER -----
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
        safeSetStorage('parking_volume', String(gameVolume));
        syncMasterVolume();
        updateVolumeIcon();
    });
}
updateVolumeIcon();

// ----- KEYBOARD & CANVAS INPUT -----
const DRIVE_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'a', 'A', 'd', 'D', 'w', 'W', 's', 'S', ' '];

window.addEventListener('keydown', e => {
    if (mobileMenuOverlay.classList.contains('open')) {
        if (e.key === 'Escape') openMobileMenu(false);
        return;
    }
    if (garageOverlay.classList.contains('open')) {
        if (e.key === 'Escape') openGarage(false);
        return;
    }
    if (levelOverlay.classList.contains('open')) {
        if (e.key === 'Escape') openLevelSelect(false);
        return;
    }
    if (helpOverlay.classList.contains('open')) {
        if (e.key === 'Escape') openHelp(false);
        return;
    }

    if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        if (gameState === STATE_PLAYING) {
            e.preventDefault();
            setPaused(!paused);
        }
        return;
    }

    if (paused) return;
    initAudio();
    const key = e.key;

    if (gameState === STATE_START) {
        if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
            selectLevel = Math.max(1, selectLevel - 1);
            buildLevel(selectLevel - 1);
        } else if (key === 'ArrowRight' || key === 'd' || key === 'D') {
            selectLevel = Math.min(maxUnlocked, selectLevel + 1);
            buildLevel(selectLevel - 1);
        } else if (e.code === 'Space' || e.code === 'Enter' || key === 'ArrowUp' || key === 'w' || key === 'W') {
            startLevel(selectLevel - 1);
        }
        e.preventDefault();
        return;
    }

    if (gameState === STATE_COMPLETE) {
        if (mpIsActive()) {
            if (!mpParking.localFinished && (e.code === 'Space' || e.code === 'Enter')) {
                mpParkingAdvanceLot();
                e.preventDefault();
            }
            return;
        }
        if (e.code === 'Space' || e.code === 'Enter') {
            selectLevel = levelIndex + 2;
            startLevel(levelIndex + 1);
            e.preventDefault();
        } else if (key === 'r' || key === 'R') {
            startLevel(levelIndex);
            e.preventDefault();
        }
        return;
    }

    if (gameState === STATE_FAILED) {
        if (mpIsActive() && mpParking.ended) return;
        if (key === 'r' || key === 'R' || e.code === 'Space' || e.code === 'Enter') {
            startLevel(levelIndex);
            e.preventDefault();
        }
        return;
    }

    if (DRIVE_KEYS.includes(key)) e.preventDefault();
    if (key === 'ArrowUp' || key === 'w' || key === 'W') input.up = true;
    else if (key === 'ArrowDown' || key === 's' || key === 'S') input.down = true;
    else if (key === 'ArrowLeft' || key === 'a' || key === 'A') input.left = true;
    else if (key === 'ArrowRight' || key === 'd' || key === 'D') input.right = true;
    else if (key === ' ') input.hand = true;
    else if (key === 'q' || key === 'Q' || key === 'Shift') {
        if (!e.repeat) toggleGear();
    } else if (key === 'r' || key === 'R') {
        if (!mpIsActive() || (!mpParking.ended && !mpParking.localFinished)) {
            startLevel(levelIndex);
        }
    }
});

window.addEventListener('blur', clearInputs);

window.addEventListener('keyup', e => {
    const key = e.key;
    if (key === 'ArrowUp' || key === 'w' || key === 'W') input.up = false;
    if (key === 'ArrowDown' || key === 's' || key === 'S') input.down = false;
    if (key === 'ArrowLeft' || key === 'a' || key === 'A') input.left = false;
    if (key === 'ArrowRight' || key === 'd' || key === 'D') input.right = false;
    if (key === ' ') input.hand = false;
});

canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') enableTouchDock();
    if (anyModalOpen() || paused) return;
    initAudio();
    if (gameState === STATE_START) {
        // Check if user tapped left/right arrows on start card to switch level
        const rect = canvas.getBoundingClientRect();
        const lx = (e.clientX - rect.left) / CANVAS_SCALE - LOT_X;
        const ly = (e.clientY - rect.top) / CANVAS_SCALE - LOT_Y;
        if (ly >= 224 && ly <= 274) {
            if (lx < LOT_W * 0.32) {
                selectLevel = Math.max(1, selectLevel - 1);
                buildLevel(selectLevel - 1);
                playSfx('click');
                return;
            }
            if (lx > LOT_W * 0.68) {
                selectLevel = Math.min(maxUnlocked, selectLevel + 1);
                buildLevel(selectLevel - 1);
                playSfx('click');
                return;
            }
        }
        startLevel(selectLevel - 1);
    } else if (gameState === STATE_COMPLETE) {
        if (mpIsActive()) {
            if (!mpParking.localFinished) mpParkingAdvanceLot();
            return;
        }
        selectLevel = levelIndex + 2;
        startLevel(levelIndex + 1);
    } else if (gameState === STATE_FAILED) {
        if (mpIsActive() && mpParking.ended) return;
        startLevel(levelIndex);
    }
});

// ----- TOUCH CONTROLS -----

function enableTouchDock() {
    if (!document.body.classList.contains('touch-active')) {
        document.body.classList.add('touch-active');
        resizeCanvas();
    }
}

window.addEventListener('touchstart', enableTouchDock, { passive: true, once: true });

function bindTouchBtn(id, prop, touchFlag = null) {
    const btn = document.getElementById(id);
    if (!btn) return;
    const press = (e) => {
        e.preventDefault();
        e.stopPropagation();
        enableTouchDock();
        if (anyModalOpen() || paused) return;
        initAudio();
        if (gameState === STATE_START) { startLevel(selectLevel - 1); return; }
        if (gameState === STATE_COMPLETE) {
            if (mpIsActive()) {
                if (!mpParking.localFinished) mpParkingAdvanceLot();
                return;
            }
            selectLevel = levelIndex + 2;
            startLevel(levelIndex + 1);
            return;
        }
        if (gameState === STATE_FAILED) {
            if (mpIsActive() && mpParking.ended) return;
            startLevel(levelIndex);
            return;
        }
        input[prop] = true;
        if (touchFlag) touchState[touchFlag] = true;
        btn.classList.add('pressed');
    };
    const release = (e) => {
        e.preventDefault();
        input[prop] = false;
        if (touchFlag) touchState[touchFlag] = false;
        btn.classList.remove('pressed');
    };
    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('pointerleave', release);
}

bindTouchBtn('tGas', 'up', 'gas');
bindTouchBtn('tBrake', 'down', 'brake');
bindTouchBtn('tLeft', 'left');
bindTouchBtn('tRight', 'right');
bindTouchBtn('tHand', 'hand');

if (tGearBtn) {
    tGearBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        enableTouchDock();
        if (anyModalOpen() || paused || gameState !== STATE_PLAYING) return;
        initAudio();
        toggleGear();
    });
}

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
    if (mpIsActive()) return;
    if (document.hidden && gameState === STATE_PLAYING && !paused) setPaused(true);
});

// ----- DESKTOP TOPBAR ACTIONS & SHELL LISTENERS -----
if (window.CG) {
    CG.mountActions({
        hubHref: '../index.html',
        extraButtons: [
            {
                id: 'restartBtn',
                title: 'Restart Level (R)',
                iconHtml: '<i class="fa-solid fa-rotate-right"></i>',
                onClick: () => startLevel(levelIndex)
            },
            {
                id: 'shopToggle',
                title: 'Garage',
                iconHtml: '<i class="fa-solid fa-warehouse"></i>',
                onClick: () => openGarage(!garageOverlay.classList.contains('open'))
            },
            {
                id: 'levelSelectBtn',
                title: 'Select Lot',
                iconHtml: '<i class="fa-solid fa-map"></i>',
                onClick: () => openLevelSelect(!levelOverlay.classList.contains('open'))
            },
            {
                id: 'pauseBtn',
                title: 'Pause (P)',
                iconHtml: '<i class="fa-solid fa-pause"></i>',
                onClick: () => setPaused(!paused)
            },
            {
                id: 'helpBtn',
                title: 'Driving Guide',
                iconHtml: '<i class="fa-solid fa-circle-question"></i>',
                onClick: () => openHelp(!helpOverlay.classList.contains('open'))
            }
        ]
    });
    CG.onThemeChange((nextTheme) => { theme = nextTheme; });
    CG.onMuteChange((muted) => {
        if (muted) stopEngineSound();
        else if (gameState === STATE_PLAYING && !paused) initAudio();
        syncMasterVolume();
        syncMobileMenuSound();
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
resizeCanvas();
selectLevel = Math.min(Math.max(1, maxUnlocked), LEVELS.length);
buildLevel(selectLevel - 1);
gameState = STATE_START;
saveData();
syncMobileMenuSound();
requestAnimationFrame(gameLoop);

// ----- MULTIPLAYER ADAPTER (2-4P Ghost Valet Time-Trial + Co-op Fleet) -----
function mpParkingRefreshHud() {
    if (!mpIsActive()) return;
    const all = Object.values(mpParking.players);
    const sorted = all.slice().sort((a, b) => (b.score - a.score) || (b.clears - a.clears) || (a.elapsed - b.elapsed));
    const rows = sorted.map((p) => ({
        id: p.id,
        name: p.name,
        value: mpParking.mode === 'coop'
            ? `${p.score} (${p.clears}L)`
            : (p.finished ? `✓ ${p.score} (${p.elapsed.toFixed(1)}s)` : `L${Math.min(p.clears + 1, mpParking.totalLots)}/${mpParking.totalLots} · ${p.score}`),
        active: p.id === mpParking.localId && !p.finished,
        dead: false
    }));
    const status = mpParking.mode === 'coop'
        ? `Fleet ${mpParking.teamScore}/${mpParking.teamTarget} · Lives ${Math.max(0, mpParking.maxWrecks - mpParking.teamWrecks)}`
        : (mpParking.localFinished ? 'Finished — waiting for rivals…' : `Lot ${mpParking.round + 1}/${mpParking.totalLots} Ghost Valet`);
    if (typeof CGMP.setStandings === 'function') {
        CGMP.setStandings(rows, status);
    } else if (typeof CGMP.setHud === 'function') {
        const me = mpParking.players[mpParking.localId];
        const peer = sorted.find(p => p.id !== mpParking.localId);
        CGMP.setHud({
            localLabel: me ? me.name : 'You',
            localValue: `${mpParking.localScoreTotal} (${mpParking.localClears}L)`,
            peerLabel: peer ? peer.name : 'Rival',
            peerValue: peer ? `${peer.score} (${peer.clears}L)` : '0',
            status
        });
    }
}

function mpParkingAdvanceLot() {
    if (mpParking.nextLotTimer) {
        clearTimeout(mpParking.nextLotTimer);
        mpParking.nextLotTimer = null;
    }
    if (!mpIsActive() || mpParking.ended || mpParking.localFinished) return;
    mpParking.round++;
    startLevel(mpParking.round);
    mpParkingRefreshHud();
}

function mpParkingOnLotComplete(pts, lotElapsed) {
    mpParking.localScoreTotal += pts;
    mpParking.localClears += 1;
    mpParking.localElapsedTotal += lotElapsed;
    const me = mpParking.players[mpParking.localId];
    if (me) {
        me.score = mpParking.localScoreTotal;
        me.clears = mpParking.localClears;
        me.elapsed = Math.round(mpParking.localElapsedTotal * 10) / 10;
    }

    if (mpParking.mode === 'coop') {
        mpParking.teamScore += pts;
        mpParking.teamClears += 1;
        CGMP.send('lot_clear', {
            pts,
            score: mpParking.localScoreTotal,
            clears: mpParking.localClears,
            elapsed: Math.round(mpParking.localElapsedTotal * 10) / 10
        });
        mpParkingRefreshHud();
        if (mpParking.teamScore >= mpParking.teamTarget && !mpParking.ended) {
            mpParking.ended = true;
            CGMP.send('coop_end', { won: true, total: mpParking.teamScore });
            mpParkingShowCoopResult(true, mpParking.teamScore);
            return;
        }
        mpParking.nextLotTimer = setTimeout(mpParkingAdvanceLot, 1100);
        return;
    }

    const doneAll = mpParking.localClears >= mpParking.totalLots;
    if (doneAll) {
        mpParking.localFinished = true;
        if (me) me.finished = true;
    }
    CGMP.send('lot_clear', {
        pts,
        score: mpParking.localScoreTotal,
        clears: mpParking.localClears,
        elapsed: Math.round(mpParking.localElapsedTotal * 10) / 10,
        finished: doneAll
    });
    mpParkingRefreshHud();
    if (doneAll) {
        mpParkingCheckPvpEnd();
    } else {
        mpParking.nextLotTimer = setTimeout(mpParkingAdvanceLot, 1100);
    }
}

function mpParkingOnWreck() {
    mpParking.localElapsedTotal += elapsed;
    if (mpParking.mode === 'coop') {
        mpParking.teamWrecks++;
        CGMP.send('wreck', { teamWrecks: mpParking.teamWrecks });
        mpParkingRefreshHud();
        if (mpParking.teamWrecks >= mpParking.maxWrecks && !mpParking.ended) {
            mpParking.ended = true;
            CGMP.send('coop_end', { won: false, total: mpParking.teamScore });
            mpParkingShowCoopResult(false, mpParking.teamScore);
        }
    } else {
        CGMP.send('wreck', {});
        mpParkingRefreshHud();
    }
}

function mpParkingShowCoopResult(won, total) {
    if (mpParking.nextLotTimer) { clearTimeout(mpParking.nextLotTimer); mpParking.nextLotTimer = null; }
    const sorted = Object.values(mpParking.players).sort((a, b) => b.score - a.score);
    CGMP.showResult({
        outcome: won ? 'coop-win' : 'coop-loss',
        title: won ? 'Fleet Target Cleared!' : 'Fleet Out of Cars!',
        subtitle: `Team scored ${total} / ${mpParking.teamTarget} (${mpParking.teamClears} lots cleared)`,
        stats: sorted.map(p => ({ label: p.name, value: `${p.score} pts (${p.clears}L)` }))
    });
}

function mpParkingCheckPvpEnd() {
    if (mpParking.ended || mpParking.mode !== '1v1') return;
    const all = Object.values(mpParking.players);
    if (!all.length || !all.every(p => p.finished)) return;
    mpParking.ended = true;
    const sorted = all.slice().sort((a, b) => (b.score - a.score) || (a.elapsed - b.elapsed));
    const top = sorted[0];
    const winners = sorted.filter(p => p.score === top.score && p.elapsed === top.elapsed);
    const localWon = winners.some(p => p.id === mpParking.localId);
    const outcome = localWon ? (winners.length > 1 ? 'draw' : 'win') : 'loss';
    CGMP.showResult({
        outcome,
        title: outcome === 'win' ? 'Champion Valet!' : (outcome === 'draw' ? 'Dead-Heat Finish!' : `${top.name} Won the Time-Trial!`),
        subtitle: `${mpParking.totalLots}-Lot Ghost Valet · Standard Sedan`,
        stats: sorted.map((p, idx) => ({ label: `#${idx + 1} ${p.name}`, value: `${p.score} pts · ${p.elapsed.toFixed(1)}s` }))
    });
}

if (window.CGMP) {
    CGMP.register({
        id: 'parking',
        name: 'Parking Mania',
        href: 'games/parking.html',
        maxPlayers: 4,
        modes: [
            { id: '1v1', label: '2–4P Ghost Valet', desc: 'Same seeded lots, standard sedan, live rival ghosts' },
            { id: 'coop', label: '2–4P Co-op Fleet', desc: 'Clear lots together to reach the fleet score target' }
        ],
        options: [
            {
                id: 'lots',
                label: 'Run Length',
                choices: [
                    { value: '1', label: '1 Lot Sprint' },
                    { value: '3', label: '3 Lots' },
                    { value: '5', label: '5 Lots' }
                ],
                default: '3'
            },
            {
                id: 'track',
                label: 'Lot Pool',
                choices: [
                    { value: 'seeded', label: 'Seeded Lots' },
                    { value: 'classic', label: 'Campaign Lots' }
                ],
                default: 'seeded'
            }
        ],
        onStart(ctx) {
            if (mpParking.nextLotTimer) { clearTimeout(mpParking.nextLotTimer); mpParking.nextLotTimer = null; }
            mpParking.mode = ctx.mode || '1v1';
            mpParking.track = (ctx.options && ctx.options.track) || 'seeded';
            mpParking.totalLots = parseInt(ctx.options && ctx.options.lots, 10) || 3;
            mpParking.round = 0;
            mpParking.seedHash = CGMP.hashSeed ? CGMP.hashSeed(ctx.seed) : 1337;
            const rng = ctx.rng || CGMP.createRng(ctx.seed);
            const indices = LEVELS.map((_, i) => i);
            mpParking.lotSeq = rng.shuffle ? rng.shuffle(indices) : indices;
            mpParking.localId = ctx.localId || (ctx.localPlayer && ctx.localPlayer.id) || (ctx.isHost ? 'host' : 'guest');
            const roster = Array.isArray(ctx.players) && ctx.players.length
                ? ctx.players
                : [
                    { id: mpParking.localId, name: (ctx.localPlayer && ctx.localPlayer.name) || 'You', index: ctx.playerIndex || 0 },
                    ...(ctx.peerPlayer ? [{ id: ctx.peerPlayer.id || 'peer', name: ctx.peerPlayer.name || 'Rival', index: ctx.isHost ? 1 : 0 }] : [])
                ];
            mpParking.playerCount = roster.length;
            mpParking.players = {};
            roster.forEach((p, idx) => {
                mpParking.players[p.id] = {
                    id: p.id,
                    name: p.name || `P${idx + 1}`,
                    index: typeof p.index === 'number' ? p.index : idx,
                    x: 220, y: 540, angle: 0, steer: 0, rev: false, brk: false,
                    hasGhost: false,
                    round: 0,
                    score: 0,
                    clears: 0,
                    elapsed: 0,
                    finished: false,
                    color: MP_GHOST_COLORS[idx % MP_GHOST_COLORS.length]
                };
            });
            mpParking.teamScore = 0;
            mpParking.teamClears = 0;
            mpParking.teamTarget = 450 * mpParking.totalLots * mpParking.playerCount;
            mpParking.teamWrecks = 0;
            mpParking.maxWrecks = 3 * mpParking.playerCount;
            mpParking.localElapsedTotal = 0;
            mpParking.localScoreTotal = 0;
            mpParking.localClears = 0;
            mpParking.localFinished = false;
            mpParking.ended = false;
            closeAllModals();
            startLevel(0);
            mpParkingRefreshHud();
        },
        onMessage(type, payload, ctx, fromPeerId) {
            const senderId = fromPeerId || (ctx.peerPlayer && ctx.peerPlayer.id) || 'peer';
            const p = mpParking.players[senderId];
            if (type === 'ghost' && payload && p) {
                p.x = payload.x;
                p.y = payload.y;
                p.angle = payload.angle || 0;
                p.steer = payload.steer || 0;
                p.rev = Boolean(payload.rev);
                p.brk = Boolean(payload.brk);
                p.round = payload.round || 0;
                p.score = payload.score != null ? payload.score : p.score;
                p.clears = payload.clears != null ? payload.clears : p.clears;
                p.elapsed = payload.elapsed != null ? payload.elapsed : p.elapsed;
                p.hasGhost = true;
            } else if (type === 'lot_clear' && payload && p) {
                p.score = payload.score != null ? payload.score : p.score;
                p.clears = payload.clears != null ? payload.clears : p.clears;
                p.elapsed = payload.elapsed != null ? payload.elapsed : p.elapsed;
                if (payload.finished) p.finished = true;
                if (mpParking.mode === 'coop') {
                    mpParking.teamScore += (payload.pts || 0);
                    mpParking.teamClears += 1;
                    if (mpParking.teamScore >= mpParking.teamTarget && !mpParking.ended) {
                        mpParking.ended = true;
                        mpParkingShowCoopResult(true, mpParking.teamScore);
                    }
                } else {
                    mpParkingCheckPvpEnd();
                }
                mpParkingRefreshHud();
            } else if (type === 'wreck' && mpParking.mode === 'coop') {
                mpParking.teamWrecks++;
                mpParkingRefreshHud();
                if (mpParking.teamWrecks >= mpParking.maxWrecks && !mpParking.ended) {
                    mpParking.ended = true;
                    mpParkingShowCoopResult(false, mpParking.teamScore);
                }
            } else if (type === 'coop_end' && payload && !mpParking.ended) {
                mpParking.ended = true;
                mpParkingShowCoopResult(Boolean(payload.won), payload.total || mpParking.teamScore);
            }
        },
        onPeerLeave(ctx, leftId) {
            if (!leftId && (!ctx || !Array.isArray(ctx.players) || ctx.players.length === 0)) {
                if (mpParking.nextLotTimer) { clearTimeout(mpParking.nextLotTimer); mpParking.nextLotTimer = null; }
                mpParking.ended = true;
                clearInputs();
                stopEngineSound();
                buildLevel(selectLevel - 1);
                gameState = STATE_START;
                return;
            }
            const activeIds = new Set((ctx && Array.isArray(ctx.players) ? ctx.players : []).map(p => p.id));
            Object.keys(mpParking.players).forEach((id) => {
                if (id !== mpParking.localId && (id === leftId || !activeIds.has(id))) {
                    mpParking.players[id].finished = true;
                    mpParking.players[id].hasGhost = false;
                }
            });
            mpParkingRefreshHud();
            mpParkingCheckPvpEnd();
        },
        onExit() {
            if (mpParking.nextLotTimer) { clearTimeout(mpParking.nextLotTimer); mpParking.nextLotTimer = null; }
            mpParking.ended = false;
            syncVehicle();
            buildLevel(selectLevel - 1);
            gameState = STATE_START;
            stopEngineSound();
        }
    });
}
