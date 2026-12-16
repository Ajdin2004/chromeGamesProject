'use strict';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const levelSpan = document.getElementById('levelDisplay');
const bestSpan = document.getElementById('bestDisplay');
const currencySpan = document.getElementById('currencyDisplay');
const timerSpan = document.getElementById('timerDisplay');
const starsSpan = document.getElementById('starsDisplay');
const garageCurrencySpan = document.getElementById('garageCurrency');
const garageOverlay = document.getElementById('garageOverlay');
const garageList = document.getElementById('garageList');
const levelOverlay = document.getElementById('levelOverlay');
const levelGrid = document.getElementById('levelGrid');
const pauseOverlay = document.getElementById('pauseOverlay');
const helpOverlay = document.getElementById('helpOverlay');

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

function playSfx(name) {
    if (window.CG) window.CG.sfx(name);
}

// ----- STORAGE HELPERS -----
function safeGetStorage(key, fallback = null) {
    try { return localStorage.getItem(key); } catch (e) { return fallback; }
}
function safeSetStorage(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* ignore */ }
}
function safeGetJson(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        return raw ? (JSON.parse(raw) || fallback) : fallback;
    } catch (e) { return fallback; }
}

// ----- AUDIO SYNTHESIZER (Routed through CG.audio bus & synced with CG.getVolume/CG.isMuted) -----
let audioCtx = null;
let engineOsc1 = null;
let engineOsc2 = null;
let engineGain = null;
let engineFilter = null;
let masterGain = null;
let gameVolume = parseFloat(safeGetStorage('parking_volume'));
if (Number.isNaN(gameVolume)) gameVolume = 0.8;

function syncMasterVolume() {
    if (masterGain && audioCtx) {
        const cgVol = window.CG ? window.CG.getVolume() : 1;
        const target = (isMuted() || paused || gameState !== STATE_PLAYING || cgVol <= 0)
            ? 0
            : Math.min(0.25, gameVolume * 0.25);
        masterGain.gain.setTargetAtTime(target, audioCtx.currentTime, 0.03);
    }
}

function initAudio() {
    if (isMuted() || (window.CG && window.CG.getVolume() <= 0)) return;
    if (!audioCtx) {
        if (window.CG && window.CG.audio) {
            audioCtx = window.CG.audio.getContext();
            masterGain = window.CG.audio.createGain(Math.min(0.25, gameVolume * 0.25));
        } else {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return;
            audioCtx = new AC();
            masterGain = audioCtx.createGain();
            masterGain.gain.setValueAtTime(Math.min(0.25, gameVolume * 0.25), audioCtx.currentTime);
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
    engineGain.gain.linearRampToValueAtTime(0.05, now + 0.006);

    engineFilter = audioCtx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.setValueAtTime(500, now);

    engineOsc1 = audioCtx.createOscillator();
    engineOsc1.type = 'sawtooth';
    engineOsc1.frequency.setValueAtTime(45, now);

    engineOsc2 = audioCtx.createOscillator();
    engineOsc2.type = 'square';
    engineOsc2.frequency.setValueAtTime(90, now);

    engineOsc1.connect(engineFilter);
    engineOsc2.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(masterGain);

    engineOsc1.start(now);
    engineOsc2.start(now);
    syncMasterVolume();
}

function updateEngineAudio(speed) {
    if (isMuted() || !audioCtx || !engineOsc1 || !engineGain) return;
    const now = audioCtx.currentTime;
    const s = Math.min(Math.abs(speed), 4);
    const pitch = 42 + s * 26;
    engineOsc1.frequency.setTargetAtTime(pitch, now, 0.06);
    engineOsc2.frequency.setTargetAtTime(pitch * 1.5, now, 0.06);
    const cutoff = 380 + s * 260;
    engineFilter.frequency.setTargetAtTime(cutoff, now, 0.08);
}

function stopEngineSound() {
    if (engineGain && audioCtx) {
        const g = engineGain;
        const o1 = engineOsc1;
        const o2 = engineOsc2;
        engineOsc1 = null;
        engineOsc2 = null;
        engineGain = null;
        g.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.06);
        setTimeout(() => {
            try { if (o1) o1.stop(); } catch (e) { /* ignore */ }
            try { if (o2) o2.stop(); } catch (e) { /* ignore */ }
        }, 120);
    }
}

const Sound = {
    bump() { playSfx('hit'); },
    crash() {
        stopEngineSound();
        playSfx('explosion');
        setTimeout(() => playSfx('fail'), 110);
    },
    coin() { playSfx('pop'); },
    success() {
        stopEngineSound();
        playSfx('win');
    },
    fail() {
        stopEngineSound();
        playSfx('fail');
    }
};

// ----- GARAGE: VEHICLE MODELS & PAINT COLORS -----
const VEHICLE_TYPES = {
    hatch: { w: 30, h: 52, maxSpeed: 3.0, accel: 0.085, steer: 0.050, drift: 0.05 },
    sedan: { w: 34, h: 60, maxSpeed: 3.2, accel: 0.090, steer: 0.045, drift: 0.06 },
    muscle: { w: 36, h: 64, maxSpeed: 3.5, accel: 0.110, steer: 0.044, drift: 0.042 },
    sport: { w: 34, h: 62, maxSpeed: 3.8, accel: 0.120, steer: 0.047, drift: 0.032 },
    van: { w: 38, h: 70, maxSpeed: 2.8, accel: 0.075, steer: 0.040, drift: 0.085 },
    truck: { w: 40, h: 78, maxSpeed: 2.6, accel: 0.065, steer: 0.037, drift: 0.095 }
};

const VEHICLES = [
    { id: 'sedan', name: 'Street Sedan', type: 'sedan', price: 0 },
    { id: 'hatch', name: 'Zippy Hatch', type: 'hatch', price: 250 },
    { id: 'muscle', name: 'Muscle GT', type: 'muscle', price: 500 },
    { id: 'sport', name: 'Sport RS', type: 'sport', price: 800 },
    { id: 'van', name: 'City Cargo', type: 'van', price: 1100 },
    { id: 'truck', name: 'Hauler', type: 'truck', price: 1500 }
];

const CAR_COLORS = [
    { id: 'cyan', name: 'Cyber Blue', color: '#00f2fe', price: 0 },
    { id: 'lava', name: 'Lava Red', color: '#ff2a6d', price: 100 },
    { id: 'gold', name: 'Gold Crown', color: '#facc15', price: 200 },
    { id: 'purple', name: 'Neon Purple', color: '#a855f7', price: 300 },
    { id: 'green', name: 'Emerald', color: '#22c55e', price: 400 },
    { id: 'pearl', name: 'Pearl White', color: '#e2e8f0', price: 500 },
    { id: 'blaze', name: 'Blaze Orange', color: '#f97316', price: 600 },
    { id: 'sky', name: 'Sky Blue', color: '#38bdf8', price: 700 }
];

let currency = parseInt(safeGetStorage('parking_currency'), 10) || 0;
let ownedVehicles = safeGetJson('parking_owned', ['sedan']);
if (!ownedVehicles.includes('sedan')) ownedVehicles.push('sedan');
const savedEquippedVehicle = safeGetStorage('parking_equipped');
let equippedVehicle = ownedVehicles.includes(savedEquippedVehicle) ? savedEquippedVehicle : 'sedan';
let ownedColors = safeGetJson('parking_colors', ['cyan']);
if (!ownedColors.includes('cyan')) ownedColors.push('cyan');
const savedEquippedColor = safeGetStorage('parking_paint');
let equippedColor = ownedColors.includes(savedEquippedColor) ? savedEquippedColor : 'cyan';
let maxUnlocked = parseInt(safeGetStorage('parking_level'), 10) || 1;
let highScore = parseInt(safeGetStorage('parking_highscore'), 10) || 0;
let levelStars = safeGetJson('parking_stars', {});

function playerPaint() {
    return (CAR_COLORS.find(c => c.id === equippedColor) || CAR_COLORS[0]).color;
}

let VW = VEHICLE_TYPES.sedan.w;
let VH = VEHICLE_TYPES.sedan.h;
let VS = { ...VEHICLE_TYPES.sedan };

function syncVehicle() {
    const v = VEHICLES.find(item => item.id === equippedVehicle);
    VS = { ...(VEHICLE_TYPES[v?.type] || VEHICLE_TYPES.sedan) };
    VW = VS.w;
    VH = VS.h;
}
syncVehicle();

function saveData() {
    safeSetStorage('parking_currency', currency);
    safeSetStorage('parking_owned', JSON.stringify(ownedVehicles));
    safeSetStorage('parking_equipped', equippedVehicle);
    safeSetStorage('parking_colors', JSON.stringify(ownedColors));
    safeSetStorage('parking_paint', equippedColor);
    safeSetStorage('parking_level', maxUnlocked);
    safeSetStorage('parking_highscore', highScore);
    safeSetStorage('parking_stars', JSON.stringify(levelStars));
    currencySpan.textContent = String(currency);
    garageCurrencySpan.textContent = String(currency);
    bestSpan.textContent = String(highScore);
}

// ----- ACHIEVEMENTS -----
let lastParkFlawless = false;
const ACHIEVEMENTS = {
    firstPark: { name: 'First Park', desc: 'Complete Level 1', unlocked: false, check: () => maxUnlocked >= 2 },
    proParker: { name: 'Pro Parker', desc: 'Complete Level 5', unlocked: false, check: () => maxUnlocked >= 6 },
    parkLord: { name: 'Parking Lord', desc: 'Complete Level 10', unlocked: false, check: () => maxUnlocked >= 11 },
    flawless: { name: 'Flawless', desc: 'Park with zero damage', unlocked: false, check: () => lastParkFlawless },
    rich: { name: 'Rich', desc: 'Earn 1000 coins', unlocked: false, check: () => currency >= 1000 }
};
let unlockedAchievements = safeGetJson('parking_achievements', []);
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

// ----- FULLSCREEN LOT PROJECTION -----
let VIEW_W = 400;
let VIEW_H = 600;
let LOT_X = 0;
let LOT_Y = 0;

function resizeCanvas() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const coarse = window.matchMedia('(pointer: coarse)').matches;
    const padTop = vh <= 500 ? 44 : (vw <= 640 ? 94 : 52);
    const padBot = coarse ? (vh <= 500 ? 64 : 78) : 16;
    const availW = Math.max(240, vw - 16);
    const availH = Math.max(320, vh - padTop - padBot);

    const scale = Math.min(availW / 400, availH / 600);
    VIEW_W = vw / scale;
    VIEW_H = vh / scale;
    LOT_X = (VIEW_W - 400) / 2;
    LOT_Y = (padTop / scale) + Math.max(0, (availH / scale - 600) / 2);

    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    canvas.style.width = `${vw}px`;
    canvas.style.height = `${vh}px`;
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
}

// ----- GAME STATE & CAR PHYSICS -----
const STATE_START = 0;
const STATE_PLAYING = 1;
const STATE_COMPLETE = 2;
const STATE_FAILED = 3;
let gameState = STATE_START;
let paused = false;

const SPOT_W = 46;
const SPOT_H = 76;
const ANGLE_TOL = 0.21;

let car = { x: 200, y: 480, angle: 0, speed: 0, vx: 0, vy: 0 };
let obstacles = [];
let spot = { x: 270, y: 50, angle: 0 };
let levelIndex = 0;
let levelName = '';
let parTime = 30;
let totalScore = 0;
let levelScore = 0;
let damage = 0;
let elapsed = 0;
let holdTimer = 0;
let aligned = false;
let lastResult = null;
let particles = [];
let tyreMarks = [];
let frameCount = 0;
let selectLevel = 1;
let bumpCooldown = 0;
let damageCooldown = 0;
let shakeMag = 0;
const input = { up: false, down: false, left: false, right: false, hand: false };

// ----- LEVEL BUILD HELPERS -----
const PARKED_COLORS = ['#ef4444', '#f59e0b', '#a855f7', '#22c55e', '#e2e8f0', '#f97316', '#38bdf8'];
const rndColor = () => PARKED_COLORS[Math.floor(Math.random() * PARKED_COLORS.length)];
const mkCar = (x, y, angle = 0, color = rndColor()) => ({ kind: 'car', x, y, w: VEHICLE_TYPES.sedan.w, h: VEHICLE_TYPES.sedan.h, angle, color });
const mkHatch = (x, y, angle = 0, color = rndColor()) => ({ kind: 'car', x, y, w: VEHICLE_TYPES.hatch.w, h: VEHICLE_TYPES.hatch.h, angle, color });
const mkVan = (x, y, angle = 0, color = rndColor()) => ({ kind: 'car', x, y, w: VEHICLE_TYPES.van.w, h: VEHICLE_TYPES.van.h, angle, color });
const mkTruck = (x, y, angle = 0, color = rndColor()) => ({ kind: 'car', x, y, w: VEHICLE_TYPES.truck.w, h: VEHICLE_TYPES.truck.h, angle, color });
const mkWall = (x, y, w, h) => ({ kind: 'wall', x: x + w / 2, y: y + h / 2, w, h, angle: 0 });
const mkCone = (x, y) => ({ kind: 'cone', x, y, r: 7 });
const borders = () => [
    mkWall(0, 0, 400, 14), mkWall(0, 586, 400, 14),
    mkWall(0, 0, 14, 600), mkWall(386, 0, 14, 600)
];

const LEVELS = [
    { name: 'First Day', par: 25, start: { x: 270, y: 480, angle: 0 }, spot: { x: 270, y: 50, angle: 0 }, obstacles: [mkCar(130, 50), mkCar(200, 50)] },
    { name: 'Rush Hour', par: 35, start: { x: 200, y: 490, angle: 0 }, spot: { x: 200, y: 50, angle: 0 }, obstacles: [mkCar(60, 50), mkCar(130, 50), mkCar(270, 50), mkCar(340, 50)] },
    { name: 'Angled Lot', par: 40, start: { x: 90, y: 90, angle: Math.PI }, spot: { x: 230, y: 505, angle: 0.6 }, obstacles: [mkCar(90, 505, 0.6), mkCar(160, 505, 0.6), mkCar(310, 505, 0.6)] },
    { name: 'The Gauntlet', par: 45, start: { x: 200, y: 500, angle: 0 }, spot: { x: 270, y: 50, angle: 0 }, obstacles: [mkCar(60, 50), mkCar(130, 50), mkCar(200, 50), mkCar(340, 50), mkCone(120, 220), mkCone(280, 280), mkCone(120, 340), mkCone(280, 400)] },
    { name: 'Parallel Dreams', par: 60, start: { x: 130, y: 500, angle: 0 }, spot: { x: 60, y: 230, angle: Math.PI / 2 }, obstacles: [mkCar(60, 150, Math.PI / 2), mkCar(60, 310, Math.PI / 2), mkCone(150, 230)] },
    { name: 'Tight Squeeze', par: 50, start: { x: 340, y: 480, angle: 0 }, spot: { x: 340, y: 50, angle: 0 }, obstacles: [mkWall(14, 300, 240, 12), mkCar(60, 50), mkCar(130, 50), mkCar(200, 50), mkCar(270, 50), mkCone(310, 420)] },
    { name: 'Reverse Psychology', par: 50, start: { x: 340, y: 490, angle: 0 }, spot: { x: 200, y: 50, angle: -0.6 }, obstacles: [mkCar(60, 50, -0.6), mkCar(130, 50, -0.6), mkCar(270, 50, -0.6), mkCar(340, 50, -0.6), mkCone(160, 300), mkCone(240, 360), mkCone(120, 420)] },
    { name: 'Downtown Garage', par: 50, start: { x: 90, y: 490, angle: 0 }, spot: { x: 340, y: 160, angle: 0 }, obstacles: [mkCar(60, 50), mkCar(130, 50), mkCar(200, 50), mkCar(270, 50), mkCar(340, 50), mkCar(130, 160), mkCar(200, 160), mkCone(200, 320), mkCone(280, 380)] },
    { name: 'Coned Corner', par: 55, start: { x: 340, y: 500, angle: 0 }, spot: { x: 60, y: 50, angle: 0 }, obstacles: [mkCar(130, 50), mkCar(200, 50), mkCar(270, 50), mkCar(340, 50), mkCone(60, 160), mkCone(110, 200), mkCone(60, 260), mkCone(110, 300)] },
    { name: 'Mania', par: 70, start: { x: 60, y: 490, angle: 0 }, spot: { x: 340, y: 50, angle: 0.5 }, obstacles: [mkCar(60, 50, 0.5), mkCar(130, 50, 0.5), mkCar(250, 50, 0.5), mkCar(60, 160), mkCar(130, 160), mkCar(200, 160), mkCar(340, 160), mkCone(200, 300), mkCone(280, 360), mkCone(140, 330), mkCone(240, 420)] },
    { name: 'Van Life', par: 60, start: { x: 200, y: 490, angle: 0 }, spot: { x: 200, y: 50, angle: 0 }, obstacles: [mkVan(60, 50), mkVan(130, 50), mkVan(270, 50), mkVan(340, 50), mkCar(130, 160), mkCar(270, 160), mkCone(130, 300), mkCone(270, 360)] },
    { name: 'Big Rig', par: 65, start: { x: 200, y: 500, angle: 0 }, spot: { x: 130, y: 50, angle: 0, w: 58, h: 96 }, obstacles: [mkTruck(270, 50), mkTruck(340, 50), mkVan(340, 160), mkVan(60, 160), mkCone(270, 300), mkCone(200, 360), mkCone(270, 420)] },
    { name: 'Muscle Memory', par: 55, start: { x: 60, y: 500, angle: 0 }, spot: { x: 340, y: 490, angle: Math.PI }, obstacles: [mkCar(60, 50), mkCar(200, 50), mkVan(340, 50), mkCone(130, 220), mkCone(240, 220), mkCone(90, 320), mkCone(200, 320), mkCone(310, 320), mkCone(150, 410), mkCone(260, 410)] },
    { name: 'Rush Hour City', par: 65, start: { x: 340, y: 500, angle: 0 }, spot: { x: 60, y: 230, angle: Math.PI / 2 }, obstacles: [mkCar(60, 50), mkHatch(130, 50), mkVan(200, 50), mkCar(340, 50), mkVan(60, 150, Math.PI / 2), mkCar(60, 310, Math.PI / 2), mkCone(150, 230), mkCone(130, 400)] },
    { name: 'Truck Yard', par: 75, start: { x: 340, y: 490, angle: 0 }, spot: { x: 60, y: 50, angle: 0, w: 58, h: 96 }, obstacles: [mkTruck(200, 50), mkTruck(270, 50), mkTruck(340, 50), mkTruck(60, 160), mkVan(130, 160), mkVan(270, 160), mkWall(150, 300, 130, 12), mkCone(200, 420), mkCone(120, 240)] },
    { name: 'Tight Fit', par: 80, start: { x: 200, y: 500, angle: 0 }, spot: { x: 200, y: 50, angle: 0 }, obstacles: [mkWall(14, 250, 155, 12), mkWall(231, 250, 155, 12), mkWall(120, 130, 12, 60), mkWall(268, 130, 12, 60), mkCar(60, 50), mkCar(340, 50), mkCone(60, 380), mkCone(340, 380)] },
    { name: 'Sports Clinic', par: 70, start: { x: 200, y: 490, angle: 0 }, spot: { x: 200, y: 50, angle: 0.6 }, obstacles: [mkCar(60, 50, 0.6), mkCar(130, 50, 0.6), mkCar(270, 50, 0.6), mkCar(340, 50, 0.6), mkVan(130, 160), mkVan(270, 160), mkCone(60, 300), mkCone(200, 340), mkCone(340, 300)] },
    { name: 'Grand Finale', par: 90, start: { x: 60, y: 500, angle: 0 }, spot: { x: 340, y: 50, angle: -0.5 }, obstacles: [mkCar(60, 50, -0.5), mkCar(130, 50, -0.5), mkVan(200, 50, -0.5), mkTruck(60, 160), mkCar(130, 160), mkVan(270, 160), mkWall(120, 330, 160, 12), mkCone(320, 180), mkCone(220, 400), mkCone(140, 440), mkCone(340, 470)] }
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

function genLevel(n) {
    const diff = n - LEVELS.length;
    const rng = mulberry32(n * 7919 + 13);
    const pick = arr => arr[Math.floor(rng() * arr.length)];

    const cols = diff < 3 ? [60, 130, 200, 270, 340]
        : diff < 7 ? [55, 120, 185, 250, 315, 370].slice(0, 6)
            : [50, 110, 170, 230, 290, 350];
    const rows = diff < 4 ? [50, 160]
        : diff < 9 ? [50, 160, 270]
            : [50, 160, 270, 380];

    const obs = [];
    const spotCol = Math.floor(rng() * cols.length);
    const spotRow = Math.floor(rng() * 2);
    const tilt = diff >= 3 && rng() < 0.5 ? pick([0.5, -0.5, 0.6, -0.6]) : 0;
    const fillProb = Math.min(0.6, 0.3 + diff * 0.03);

    const makers = [mkCar, mkCar, mkHatch];
    if (diff >= 2) makers.push(mkVan);
    if (diff >= 4) makers.push(mkVan, mkTruck);
    if (diff >= 6) makers.push(mkTruck, mkHatch);
    const mkParked = (x, y, a) => pick(makers)(x, y, a);

    rows.forEach((rowY, r) => {
        cols.forEach((colX, c) => {
            if (r === spotRow && c === spotCol) return;
            if (r === 1 && (c === 0 || c === cols.length - 1)) return;
            if (rng() < fillProb) obs.push(mkParked(colX, rowY, tilt));
        });
    });

    const gaps = [];
    if (diff >= 5) {
        const wallCount = Math.min(3, 1 + Math.floor((diff - 5) / 3));
        const wallYs = [250, 320, 390].sort(() => rng() - 0.5).slice(0, wallCount);
        for (const wy of wallYs) {
            const gapX = 90 + Math.floor(rng() * 3) * 80;
            const gapW = Math.max(56, 90 - diff * 2);
            const leftW = gapX - gapW / 2 - 14;
            const rightX = gapX + gapW / 2;
            if (leftW > 20) obs.push(mkWall(14, wy, leftW, 12));
            if (rightX < 370) obs.push(mkWall(rightX, wy, 386 - rightX, 12));
            gaps.push({ x1: gapX - gapW / 2, x2: gapX + gapW / 2, y: wy });
        }
    }

    for (const g of gaps) {
        for (let i = obs.length - 1; i >= 0; i--) {
            const ob = obs[i];
            if (ob.kind !== 'car') continue;
            if (ob.x > g.x1 - 30 && ob.x < g.x2 + 30 && ob.y > g.y - 100 && ob.y < g.y + 100) {
                obs.splice(i, 1);
            }
        }
    }

    const coneCount = 3 + Math.min(9, diff);
    const sx = cols[Math.floor(rng() * cols.length)];
    const inGapCorridor = (cx, cy) => gaps.some(g => cx > g.x1 - 16 && cx < g.x2 + 16 && cy > g.y - 100 && cy < g.y + 100);
    const nearWallSeg = (cx, cy) => obs.some(o => o.kind === 'wall' && cx > o.x - o.w / 2 - 26 && cx < o.x + o.w / 2 + 26 && cy > o.y - o.h / 2 - 28 && cy < o.y + o.h / 2 + 28);
    for (let i = 0; i < coneCount; i++) {
        for (let tries = 0; tries < 30; tries++) {
            const cx = 40 + rng() * 320;
            const cy = 230 + rng() * 210;
            const nearSpot = Math.hypot(cx - cols[spotCol], cy - rows[spotRow]) < 110;
            const nearStart = Math.hypot(cx - sx, cy - 500) < 110;
            if (!nearSpot && !nearStart && !inGapCorridor(cx, cy) && !nearWallSeg(cx, cy)) {
                obs.push(mkCone(cx, cy));
                break;
            }
        }
    }

    const wideBay = diff >= 4 && rng() < 0.35;
    const sp = wideBay
        ? { x: cols[spotCol], y: rows[spotRow], angle: tilt, w: 58, h: 96 }
        : { x: cols[spotCol], y: rows[spotRow], angle: tilt };

    return {
        name: `Lot ${n}`,
        par: 45 + diff * 4,
        start: { x: sx, y: 500, angle: 0 },
        spot: sp,
        obstacles: obs
    };
}

function computeLiveStars() {
    if (damage === 0 && elapsed <= parTime) return 3;
    if (damage === 0 || elapsed <= parTime) return 2;
    return 1;
}

function formatStars(n) {
    return '★'.repeat(n) + '☆'.repeat(3 - n);
}

function updateHUD() {
    levelSpan.textContent = String(levelIndex + 1);
    bestSpan.textContent = String(highScore);
    currencySpan.textContent = String(currency);
    timerSpan.textContent = `${elapsed.toFixed(1)}s`;
    starsSpan.textContent = formatStars(computeLiveStars());
}

function buildLevel(idx) {
    levelIndex = idx;
    syncVehicle();
    const def = idx < LEVELS.length ? LEVELS[idx] : genLevel(idx + 1);
    levelName = def.name;
    parTime = def.par;
    obstacles = borders().concat(def.obstacles.map(o => ({ ...o })));
    removeOverlappingObstacles();
    spot = { ...def.spot };
    car.x = def.start.x;
    car.y = def.start.y;
    car.angle = def.start.angle;
    car.speed = 0;
    car.vx = 0;
    car.vy = 0;
    damage = 0;
    elapsed = 0;
    holdTimer = 0;
    aligned = false;
    particles = [];
    tyreMarks = [];
    levelScore = 0;
    bumpCooldown = 0;
    damageCooldown = 0;
    shakeMag = 0;
    input.up = input.down = input.left = input.right = input.hand = false;
    updateHUD();
}

function startLevel(idx) {
    buildLevel(idx);
    paused = false;
    pauseOverlay.classList.remove('open');
    gameState = STATE_PLAYING;
    initAudio();
    startEngineSound();
}

function setPaused(val) {
    if (gameState !== STATE_PLAYING && val) return;
    paused = Boolean(val);
    pauseOverlay.classList.toggle('open', paused);
    const pBtn = document.getElementById('pauseBtn');
    if (pBtn) pBtn.classList.toggle('active', paused);
    syncMasterVolume();
}

// ----- COLLISION MATH -----
function cornersOf(o) {
    const a = o.angle || 0;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const hw = o.w / 2;
    const hh = o.h / 2;
    return [
        { x: o.x + c * hw - s * -hh, y: o.y + s * hw + c * -hh },
        { x: o.x + c * hw - s * hh, y: o.y + s * hw + c * hh },
        { x: o.x + c * -hw - s * hh, y: o.y + s * -hw + c * hh },
        { x: o.x + c * -hw - s * -hh, y: o.y + s * -hw + c * -hh }
    ];
}

function projectCorners(corners, ax, ay) {
    let min = Infinity;
    let max = -Infinity;
    for (const p of corners) {
        const d = p.x * ax + p.y * ay;
        if (d < min) min = d;
        if (d > max) max = d;
    }
    return { min, max };
}

function rectsOverlap(a, b) {
    const axes = [];
    for (const o of [a, b]) {
        const ang = o.angle || 0;
        axes.push([Math.cos(ang), Math.sin(ang)], [-Math.sin(ang), Math.cos(ang)]);
    }
    const ca = cornersOf(a);
    const cb = cornersOf(b);
    for (const [ax, ay] of axes) {
        const pa = projectCorners(ca, ax, ay);
        const pb = projectCorners(cb, ax, ay);
        if (pa.max < pb.min || pb.max < pa.min) return false;
    }
    return true;
}

function circleHitsRect(cx, cy, r, o) {
    const ang = o.angle || 0;
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const dx = cx - o.x;
    const dy = cy - o.y;
    const lx = dx * c + dy * s;
    const ly = -dx * s + dy * c;
    const qx = Math.max(-o.w / 2, Math.min(o.w / 2, lx));
    const qy = Math.max(-o.h / 2, Math.min(o.h / 2, ly));
    return (lx - qx) * (lx - qx) + (ly - qy) * (ly - qy) <= r * r;
}

const CAR_HITBOX_SCALE = 0.85;

function carCollides(ob) {
    if (ob.kind === 'cone' && ob.knocked) return false;
    const carBox = { x: car.x, y: car.y, w: VW * CAR_HITBOX_SCALE, h: VH * CAR_HITBOX_SCALE, angle: car.angle };
    if (ob.kind === 'cone') return circleHitsRect(ob.x, ob.y, ob.r, carBox);
    return rectsOverlap(carBox, ob);
}

function knockCone(ob) {
    if (ob.knocked) return;
    ob.knocked = true;
    const d = Math.hypot(car.vx, car.vy) || 1;
    ob.vx = car.vx / d * (2.5 + Math.random() * 2);
    ob.vy = car.vy / d * (2.5 + Math.random() * 2);
    ob.spin = (Math.random() - 0.5) * 0.45;
    ob.rot = 0;
    ob.life = 55 + Math.random() * 20;
    car.speed *= 0.88;
    car.vx *= 0.88;
    car.vy *= 0.88;
    if (damageCooldown <= 0) {
        damage = Math.min(100, damage + 1);
        damageCooldown = 16;
        Sound.bump();
        if (motionOn()) shakeMag = 3;
    }
    addSparks(ob.x, ob.y, 5);
}

function removeOverlappingObstacles() {
    const aabbOf = (o, pad = 0) => {
        const c = Math.abs(Math.cos(o.angle || 0));
        const s = Math.abs(Math.sin(o.angle || 0));
        const ex = c * o.w / 2 + s * o.h / 2;
        const ey = s * o.w / 2 + c * o.h / 2;
        return { x1: o.x - ex - pad, y1: o.y - ey - pad, x2: o.x + ex + pad, y2: o.y + ey + pad };
    };
    const overlap = (a, b) => a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;
    for (let i = obstacles.length - 1; i >= 0; i--) {
        const ob = obstacles[i];
        if (ob.kind === 'wall') continue;
        const pad = ob.kind === 'cone' ? ob.r + 2 : 6;
        const bad = obstacles.some(o =>
            o !== ob && o.kind !== 'cone' &&
            (o.kind === 'wall' || ob.kind === 'cone') &&
            overlap(aabbOf(o, 2), aabbOf(ob, pad)));
        if (bad) obstacles.splice(i, 1);
    }
}

function updateDamageEffects() {
    if (!motionOn() || damage < 40) return;
    const s = Math.sin(car.angle);
    const c = Math.cos(car.angle);

    if (frameCount % Math.max(4, 22 - Math.floor(damage / 5)) === 0) {
        particles.push({
            x: car.x - s * VH * 0.35 + (Math.random() - 0.5) * VW * 0.4,
            y: car.y + c * VH * 0.35 + (Math.random() - 0.5) * VW * 0.4,
            vx: (Math.random() - 0.5) * 0.3,
            vy: (Math.random() - 0.5) * 0.3,
            life: 60 + Math.random() * 35,
            color: '#060a12'
        });
    }
    if (damage >= 75 && frameCount % 6 === 0) {
        particles.push({
            x: car.x - s * VH * 0.45 + (Math.random() - 0.5) * VW * 0.5,
            y: car.y + c * VH * 0.45 + (Math.random() - 0.5) * VW * 0.5,
            vx: (Math.random() - 0.5) * 0.5,
            vy: (Math.random() - 0.5) * 0.5,
            life: 32,
            color: 'rgba(120, 124, 134, 0.45)'
        });
    }
    if (damage >= 90 && frameCount % 3 === 0) {
        particles.push({
            x: car.x - s * VH * (0.3 + Math.random() * 0.25) + (Math.random() - 0.5) * VW * 0.5,
            y: car.y + c * VH * (0.3 + Math.random() * 0.25) + (Math.random() - 0.5) * VW * 0.5,
            vx: (Math.random() - 0.5) * 0.6,
            vy: (Math.random() - 0.5) * 0.6 - 0.3,
            life: 14 + Math.random() * 10,
            color: Math.random() < 0.4 ? '#facc15' : '#ef4444'
        });
    }
}

function explodeCar() {
    if (!motionOn()) return;
    const colors = ['#ef4444', '#f97316', '#facc15', '#e2e8f0', '#475569'];
    for (let i = 0; i < 60; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 1 + Math.random() * 5;
        particles.push({
            x: car.x + (Math.random() - 0.5) * VW,
            y: car.y + (Math.random() - 0.5) * VH,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            life: 30 + Math.random() * 35,
            color: colors[Math.floor(Math.random() * colors.length)]
        });
    }
}

function addSparks(x, y, count = 8) {
    if (!motionOn()) return;
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 4 + 1;
        particles.push({
            x, y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 15 + Math.random() * 10,
            color: Math.random() < 0.5 ? '#facc15' : '#ff2a6d'
        });
    }
}

// ----- CAR PHYSICS -----
function updateCar() {
    if (input.up) {
        car.speed = Math.min(VS.maxSpeed, car.speed + VS.accel);
    } else if (input.down) {
        if (car.speed > 0.05) car.speed = Math.max(0, car.speed - 0.2);
        else car.speed = Math.max(-VS.maxSpeed * 0.5, car.speed - 0.05);
    } else {
        car.speed *= 0.985;
        if (Math.abs(car.speed) < 0.012) car.speed = 0;
    }
    if (input.hand) {
        if (input.up) {
            car.speed *= 0.988;
        } else {
            car.speed *= 0.9;
            if (Math.abs(car.speed) < 0.012) car.speed = 0;
        }
    }

    const drifting = input.hand && Math.abs(car.speed) > 0.4;
    const forwardX = Math.sin(car.angle);
    const forwardY = -Math.cos(car.angle);

    const grip = drifting ? VS.drift : 0.5;
    car.vx += (forwardX * car.speed - car.vx) * grip;
    car.vy += (forwardY * car.speed - car.vy) * grip;

    const steerFactor = Math.min(1, Math.abs(car.speed) / 1.4);
    const steer = VS.steer * steerFactor * (car.speed < 0 ? -1 : 1) * (drifting ? 1.7 : 1);
    if (input.left) car.angle -= steer;
    if (input.right) car.angle += steer;

    const prevAngle = car.angle;
    const perpX = Math.cos(car.angle);
    const perpY = Math.sin(car.angle);
    const rearX = car.x - forwardX * VH * 0.3;
    const rearY = car.y - forwardY * VH * 0.3;
    const wlPrev = { x: rearX - perpX * VW * 0.38, y: rearY - perpY * VW * 0.38 };
    const wrPrev = { x: rearX + perpX * VW * 0.38, y: rearY + perpY * VW * 0.38 };

    const stepLen = Math.hypot(car.vx, car.vy);
    const steps = Math.max(1, Math.ceil(stepLen / 1));
    const sx = car.vx / steps;
    const sy = car.vy / steps;
    let goodX = car.x;
    let goodY = car.y;
    let hitOb = null;
    for (let i = 0; i < steps; i++) {
        car.x += sx;
        car.y += sy;
        let hitHere = null;
        for (const ob of obstacles) {
            if (!carCollides(ob)) continue;
            if (ob.kind === 'cone') { knockCone(ob); continue; }
            hitHere = ob;
            break;
        }
        if (hitHere) { hitOb = hitHere; car.x = goodX; car.y = goodY; break; }
        goodX = car.x;
        goodY = car.y;
    }

    const minX = 7 + VW / 2;
    const maxX = 400 - 7 - VW / 2;
    const minY = 7 + VH / 2;
    const maxY = 600 - 7 - VH / 2;
    if (car.x < minX || car.x > maxX || car.y < minY || car.y > maxY) {
        car.x = Math.max(minX, Math.min(maxX, car.x));
        car.y = Math.max(minY, Math.min(maxY, car.y));
        car.vx *= -0.3;
        car.vy *= -0.3;
        car.speed *= 0.5;
    }

    if (drifting && stepLen > 0.3) {
        const rear2X = car.x - forwardX * VH * 0.3;
        const rear2Y = car.y - forwardY * VH * 0.3;
        const wl = { x: rear2X - perpX * VW * 0.38, y: rear2Y - perpY * VW * 0.38 };
        const wr = { x: rear2X + perpX * VW * 0.38, y: rear2Y + perpY * VW * 0.38 };
        const a = Math.min(1, stepLen / 2.4) * 0.6;
        tyreMarks.push({ x1: wlPrev.x, y1: wlPrev.y, x2: wl.x, y2: wl.y, a });
        tyreMarks.push({ x1: wrPrev.x, y1: wrPrev.y, x2: wr.x, y2: wr.y, a });
        if (tyreMarks.length > 600) tyreMarks.splice(0, tyreMarks.length - 600);
    }

    if (motionOn() && drifting && frameCount % 2 === 0) {
        particles.push({
            x: car.x - forwardX * VH * 0.4 + (Math.random() - 0.5) * VW,
            y: car.y - forwardY * VH * 0.4 + (Math.random() - 0.5) * VW,
            vx: (Math.random() - 0.5) * 0.6,
            vy: (Math.random() - 0.5) * 0.6,
            life: 18 + Math.random() * 10,
            color: 'rgba(156, 163, 175, 0.42)'
        });
    }

    if (hitOb) {
        const ob = hitOb;
        car.angle = prevAngle;
        const impact = Math.abs(car.speed);
        car.speed = -car.speed * 0.25;
        car.vx = Math.sin(car.angle) * car.speed;
        car.vy = -Math.cos(car.angle) * car.speed;

        const dx = car.x - ob.x;
        const dy = car.y - ob.y;
        const d = Math.hypot(dx, dy) || 1;
        const oldX = car.x;
        const oldY = car.y;
        car.x = oldX + (dx / d) * 5;
        car.y = oldY + (dy / d) * 5;
        if (obstacles.some(o => carCollides(o))) { car.x = oldX; car.y = oldY; }

        const mx = (car.x + ob.x) / 2;
        const my = (car.y + ob.y) / 2;
        addSparks(mx, my, impact > 0.3 ? 14 : 6);

        if (damageCooldown <= 0) {
            if (impact > 0.25) {
                damage = Math.min(100, damage + 5 + impact * 9);
                Sound.bump();
                if (motionOn()) shakeMag = Math.min(9, 3 + impact * 2);
            } else {
                damage = Math.min(100, damage + 1.5);
            }
            damageCooldown = 24;
            bumpCooldown = 12;
        }
        if (damage >= 100) failLevel();
    }
}

// ----- PARKING DETECTION -----
function normalizeAngle(a) {
    return ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
}

function parkingState() {
    const ang = spot.angle;
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const SW = spot.w || SPOT_W;
    const SH = spot.h || SPOT_H;
    const dx = car.x - spot.x;
    const dy = car.y - spot.y;
    const lx = dx * c + dy * s;
    const ly = -dx * s + dy * c;
    const posOK = Math.abs(lx) <= (SW - VW) / 2 + 8 && Math.abs(ly) <= (SH - VH) / 2 + 8;
    const aAbs = Math.abs(normalizeAngle(car.angle - ang));
    const dAng = Math.min(aAbs, Math.PI - aAbs);
    const angleOK = dAng < ANGLE_TOL;
    const stopped = Math.abs(car.speed) < 0.06;
    return { lx, ly, dAng, ok: posOK && angleOK && stopped };
}

function checkParking() {
    const st = parkingState();
    aligned = st.ok;
    if (st.ok) {
        holdTimer += 1 / 60;
        if (holdTimer >= 1) completeLevel(st);
    } else {
        holdTimer = Math.max(0, holdTimer - 1 / 30);
    }
}

function completeLevel(st) {
    if (gameState !== STATE_PLAYING) return;
    const timeBonus = Math.max(0, Math.round((parTime - elapsed) * 4));
    const centering = Math.round((1 - Math.min(1, Math.hypot(st.lx, st.ly) / 18)) * 50);
    const precision = centering + Math.round((1 - Math.min(1, Math.abs(st.dAng) / ANGLE_TOL)) * 50);
    const noDmg = damage === 0 ? 50 : 0;
    const stars = computeLiveStars();
    levelScore = 100 + timeBonus + precision + noDmg + stars * 25;
    totalScore += levelScore;
    lastResult = { timeBonus, precision, noDmg, stars, reward: 10 + Math.floor(levelScore / 20) };

    const lvlKey = String(levelIndex + 1);
    levelStars[lvlKey] = Math.max(levelStars[lvlKey] || 0, stars);

    currency += lastResult.reward;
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
    if (damage >= 100) explodeCar();
    if (motionOn()) shakeMag = 12;
    Sound.crash();
    gameState = STATE_FAILED;
    saveData();
}

// ----- DRAWING -----
function drawLot() {
    ctx.fillStyle = theme.bg0;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    ctx.save();
    ctx.translate(LOT_X, LOT_Y);

    // Asphalt lot floor (kept crisp dark slate for high contrast in all themes)
    ctx.fillStyle = '#182032';
    ctx.fillRect(0, 0, 400, 600);

    // Theme accent perimeter curb
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, 397, 597);

    // Bay guide lines
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    [50, 160, 538].forEach(rowY => {
        [25, 95, 165, 235, 305, 375].forEach(bx => {
            ctx.beginPath();
            ctx.moveTo(bx, rowY - 38);
            ctx.lineTo(bx, rowY + 38);
            ctx.stroke();
        });
    });
    ctx.setLineDash([]);
    ctx.restore();
}

function drawSpot() {
    ctx.save();
    ctx.translate(spot.x, spot.y);
    ctx.rotate(spot.angle);
    const SW = spot.w || SPOT_W;
    const SH = spot.h || SPOT_H;

    const pulse = motionOn() ? (0.6 + Math.sin(frameCount * 0.08) * 0.4) : 0.85;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([9, 7]);
    ctx.strokeStyle = aligned ? '#22c55e' : `rgba(0,242,254,${0.45 + pulse * 0.55})`;
    ctx.strokeRect(-SW / 2, -SH / 2, SW, SH);
    ctx.setLineDash([]);

    if (aligned) {
        ctx.fillStyle = 'rgba(34,197,94,0.18)';
        ctx.fillRect(-SW / 2, -SH / 2, SW, SH);
    }

    ctx.fillStyle = aligned ? 'rgba(34,197,94,0.4)' : 'rgba(0,242,254,0.22)';
    ctx.font = '800 26px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('P', 0, 9);

    if (holdTimer > 0) {
        ctx.strokeStyle = '#22c55e';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 0, 27, -Math.PI / 2, -Math.PI / 2 + holdTimer * Math.PI * 2);
        ctx.stroke();
    }
    ctx.restore();
}

function drawWall(w) {
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(w.x - w.w / 2, w.y - w.h / 2, w.w, w.h, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    ctx.fillRect(w.x - w.w / 2 + 2, w.y - w.h / 2 + 2, Math.max(0, w.w - 4), 2);
}

function drawCone(c) {
    ctx.save();
    ctx.translate(c.x, c.y);
    if (c.knocked) {
        ctx.rotate(c.rot || 0);
        ctx.globalAlpha = Math.max(0, Math.min(1, (c.life || 0) / 40));
    }
    ctx.fillStyle = '#7c2d12';
    ctx.beginPath(); ctx.arc(0, 0, c.r + 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f97316';
    ctx.beginPath(); ctx.arc(0, 0, c.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, c.r * 0.55, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
}

function drawVehicle(x, y, angle, w, h, color, isPlayer = false) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    ctx.fillStyle = '#111827';
    ctx.fillRect(-w / 2 - 1, -h / 2 + 6, 6, 14);
    ctx.fillRect(w / 2 - 5, -h / 2 + 6, 6, 14);
    ctx.fillRect(-w / 2 - 1, h / 2 - 20, 6, 14);
    ctx.fillRect(w / 2 - 5, h / 2 - 20, 6, 14);

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 8);
    ctx.fill();

    ctx.fillStyle = 'rgba(16,20,38,0.7)';
    ctx.beginPath();
    ctx.roundRect(-w / 2 + 5, -h / 2 + 14, w - 10, 14, 4);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(-w / 2 + 5, h / 2 - 16, w - 10, 8, 3);
    ctx.fill();

    if (isPlayer) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-w / 2 + 4, -h / 2 + 2, 7, 4);
        ctx.fillRect(w / 2 - 11, -h / 2 + 2, 7, 4);
        ctx.fillStyle = 'rgba(0, 242, 254, 0.08)';
        ctx.beginPath();
        ctx.moveTo(-w / 2 + 4, -h / 2);
        ctx.lineTo(-w / 2 - 16, -h / 2 - 80);
        ctx.lineTo(w / 2 + 16, -h / 2 - 80);
        ctx.lineTo(w / 2 - 4, -h / 2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = (input.down || input.hand) ? '#ff2a2a' : 'rgba(239,68,68,0.85)';
        ctx.fillRect(-w / 2 + 4, h / 2 - 6, 7, 4);
        ctx.fillRect(w / 2 - 11, h / 2 - 6, 7, 4);
    } else {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(-w / 2 + 4, h / 2 - 6, 7, 4);
        ctx.fillRect(w / 2 - 11, h / 2 - 6, 7, 4);
    }
    ctx.restore();
}

function drawGuideArrow() {
    const dx = spot.x - car.x;
    const dy = spot.y - car.y;
    const d = Math.hypot(dx, dy);
    if (d < 150) return;
    const ang = Math.atan2(dy, dx);
    ctx.save();
    ctx.translate(car.x + Math.cos(ang) * 48, car.y + Math.sin(ang) * 48);
    ctx.rotate(ang);
    ctx.fillStyle = theme.accent;
    ctx.globalAlpha = 0.65 + (motionOn() ? Math.sin(frameCount * 0.1) * 0.25 : 0);
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-6, -7);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

function drawDamageBar(x, y) {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.roundRect(x, y, 100, 8, 4);
    ctx.fill();
    const dmg = Math.min(100, damage) / 100;
    ctx.fillStyle = dmg < 0.4 ? '#22c55e' : dmg < 0.75 ? '#facc15' : '#ef4444';
    if (dmg > 0) {
        ctx.beginPath();
        ctx.roundRect(x, y, Math.max(4, 100 * dmg), 8, 4);
        ctx.fill();
    }
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`DMG ${Math.round(damage)}%`, x, y - 5);
}

function drawUI() {
    ctx.save();
    ctx.translate(LOT_X, LOT_Y);

    if (gameState === STATE_PLAYING) {
        drawDamageBar(22, 34);
        ctx.textAlign = 'right';
        ctx.font = '700 11px "JetBrains Mono", monospace';
        ctx.fillStyle = elapsed > parTime ? '#ef4444' : '#cbd5e1';
        ctx.fillText(`${levelName.toUpperCase()} · PAR ${parTime}s`, 378, 30);

        if (holdTimer > 0) {
            ctx.textAlign = 'center';
            ctx.font = '800 15px "JetBrains Mono", monospace';
            ctx.fillStyle = '#22c55e';
            ctx.fillText('PARKING...', 200, 566);
        }
    } else if (gameState === STATE_START) {
        ctx.fillStyle = theme.bg1;
        ctx.strokeStyle = theme.line;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(36, 155, 328, 224, 14);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.font = '700 28px "Inknut Antiqua", Georgia, serif';
        ctx.fillStyle = theme.accent;
        ctx.fillText('PARKING MANIA', 200, 208);

        const prevStars = levelStars[String(selectLevel)] || 0;
        ctx.font = '800 16px "JetBrains Mono", monospace';
        ctx.fillStyle = theme.ink;
        ctx.fillText(`◀  LEVEL ${selectLevel}  ▶`, 200, 255);
        ctx.font = '700 14px "JetBrains Mono", monospace';
        ctx.fillStyle = '#facc15';
        ctx.fillText(prevStars ? formatStars(prevStars) : '☆☆☆', 200, 280);

        ctx.font = '600 12px Inter, sans-serif';
        ctx.fillStyle = theme.inkMuted;
        ctx.fillText('← / → to pick unlocked level (or use Map)', 200, 310);
        ctx.font = '700 13px Inter, sans-serif';
        ctx.fillStyle = theme.accent;
        ctx.fillText('Press Space / Tap Lot to Start', 200, 348);
    } else if (gameState === STATE_COMPLETE) {
        ctx.fillStyle = theme.bg1;
        ctx.strokeStyle = theme.line;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(30, 150, 340, 248, 14);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.font = '700 28px "Inknut Antiqua", Georgia, serif';
        ctx.fillStyle = '#22c55e';
        ctx.fillText('PARKED!', 200, 200);

        ctx.font = '800 22px Inter, sans-serif';
        ctx.fillStyle = '#facc15';
        ctx.fillText(formatStars(lastResult.stars), 200, 232);

        ctx.font = '700 15px "JetBrains Mono", monospace';
        ctx.fillStyle = theme.ink;
        ctx.fillText(`Score ${levelScore}  •  +${lastResult.reward} Coins`, 200, 266);

        ctx.font = '600 11px Inter, sans-serif';
        ctx.fillStyle = theme.inkMuted;
        ctx.fillText(`Time +${lastResult.timeBonus} · Precision +${lastResult.precision}${lastResult.noDmg ? ' · Flawless +50' : ''}`, 200, 294);
        ctx.fillText(`Best Level Score: ${highScore}`, 200, 318);

        ctx.font = '700 13px Inter, sans-serif';
        ctx.fillStyle = theme.accent;
        ctx.fillText('Press Space / Tap for Next Level', 200, 362);
    } else if (gameState === STATE_FAILED) {
        ctx.fillStyle = theme.bg1;
        ctx.strokeStyle = theme.line;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(36, 180, 328, 190, 14);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.font = '700 28px "Inknut Antiqua", Georgia, serif';
        ctx.fillStyle = '#ef4444';
        ctx.fillText('WRECKED', 200, 232);

        ctx.font = '700 15px "JetBrains Mono", monospace';
        ctx.fillStyle = theme.ink;
        ctx.fillText('Damage: 100%', 200, 272);

        ctx.font = '700 13px Inter, sans-serif';
        ctx.fillStyle = theme.accent;
        ctx.fillText('Press R or Tap to Retry', 200, 326);
    }

    ctx.restore();
}

// ----- MAIN LOOP -----
function update() {
    if (paused) return;
    frameCount++;
    if (bumpCooldown > 0) bumpCooldown--;
    if (damageCooldown > 0) damageCooldown--;
    if (shakeMag > 0.2) shakeMag *= 0.82;
    else shakeMag = 0;

    if (gameState === STATE_PLAYING) {
        elapsed += 1 / 60;
        updateCar();
        if (gameState === STATE_PLAYING) {
            updateDamageEffects();
            updateEngineAudio(car.speed);
            checkParking();
            updateHUD();
        }
    }

    particles = particles.filter(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.life--;
        return p.life > 0;
    });

    for (const ob of obstacles) {
        if (ob.kind !== 'cone' || !ob.knocked) continue;
        ob.x += ob.vx;
        ob.y += ob.vy;
        ob.vx *= 0.96;
        ob.vy *= 0.96;
        ob.rot += ob.spin;
        ob.life--;
    }
    obstacles = obstacles.filter(ob => !(ob.kind === 'cone' && ob.knocked && ob.life <= 0));

    if (frameCount % 30 === 0 && gameState === STATE_PLAYING) checkAchievements();
}

function draw() {
    ctx.save();
    if (shakeMag > 0 && motionOn()) {
        ctx.translate((Math.random() - 0.5) * shakeMag, (Math.random() - 0.5) * shakeMag);
    }

    drawLot();

    ctx.save();
    ctx.translate(LOT_X, LOT_Y);
    drawSpot();

    if (tyreMarks.length > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.8)';
        ctx.lineWidth = 3.5;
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

    obstacles.forEach(ob => {
        if (ob.kind === 'wall') drawWall(ob);
        else if (ob.kind === 'cone') drawCone(ob);
        else drawVehicle(ob.x, ob.y, ob.angle, ob.w, ob.h, ob.color, false);
    });

    drawVehicle(car.x, car.y, car.angle, VW, VH, playerPaint(), true);
    if (gameState === STATE_PLAYING) drawGuideArrow();

    particles.forEach(p => {
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, 2.6, 2.6);
    });
    ctx.restore();

    drawUI();
    ctx.restore();
}

function gameLoop() {
    update();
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

    mkHeader('Vehicles', 'changes size & handling');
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

function renderLevelSelect() {
    levelGrid.innerHTML = '';
    const totalShown = Math.max(18, maxUnlocked + 2);
    for (let lvl = 1; lvl <= totalShown; lvl++) {
        const unlocked = lvl <= maxUnlocked;
        const stars = levelStars[String(lvl)] || 0;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'lvl-tile' + (lvl === levelIndex + 1 ? ' current' : '');
        btn.disabled = !unlocked;
        btn.innerHTML = `
            <span class="lvl-num">${unlocked ? lvl : '<i class="fa-solid fa-lock"></i>'}</span>
            <span class="lvl-stars">${unlocked ? formatStars(stars) : 'Locked'}</span>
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
}

function anyModalOpen() {
    return garageOverlay.classList.contains('open') ||
        levelOverlay.classList.contains('open') ||
        pauseOverlay.classList.contains('open') ||
        helpOverlay.classList.contains('open');
}

function openGarage(open) {
    garageOverlay.classList.toggle('open', open);
    if (open) {
        levelOverlay.classList.remove('open');
        helpOverlay.classList.remove('open');
        if (gameState === STATE_PLAYING && !paused) setPaused(true);
        renderGarage();
        playSfx('open');
    } else {
        playSfx('close');
    }
}

function openLevelSelect(open) {
    levelOverlay.classList.toggle('open', open);
    if (open) {
        garageOverlay.classList.remove('open');
        helpOverlay.classList.remove('open');
        if (gameState === STATE_PLAYING && !paused) setPaused(true);
        renderLevelSelect();
        playSfx('open');
    } else {
        playSfx('close');
    }
}

document.getElementById('closeShop').addEventListener('click', () => openGarage(false));
garageOverlay.addEventListener('click', (e) => { if (e.target === garageOverlay) openGarage(false); });
document.getElementById('closeLevelBtn').addEventListener('click', () => openLevelSelect(false));
levelOverlay.addEventListener('click', (e) => { if (e.target === levelOverlay) openLevelSelect(false); });

document.getElementById('resumeBtn').addEventListener('click', () => setPaused(false));
document.getElementById('retryPauseBtn').addEventListener('click', () => startLevel(levelIndex));
document.getElementById('pauseLevelsBtn').addEventListener('click', () => {
    pauseOverlay.classList.remove('open');
    openLevelSelect(true);
});
document.getElementById('closeHelpBtn').addEventListener('click', () => helpOverlay.classList.remove('open'));
document.getElementById('helpDoneBtn').addEventListener('click', () => helpOverlay.classList.remove('open'));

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
    if (garageOverlay.classList.contains('open')) {
        if (e.key === 'Escape') openGarage(false);
        return;
    }
    if (levelOverlay.classList.contains('open')) {
        if (e.key === 'Escape') openLevelSelect(false);
        return;
    }
    if (helpOverlay.classList.contains('open')) {
        if (e.key === 'Escape') helpOverlay.classList.remove('open');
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
        if (e.code === 'Space' || e.code === 'Enter') {
            selectLevel = levelIndex + 2;
            startLevel(levelIndex + 1);
            e.preventDefault();
        }
        return;
    }

    if (gameState === STATE_FAILED) {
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
    else if (key === 'r' || key === 'R') startLevel(levelIndex);
});

window.addEventListener('keyup', e => {
    const key = e.key;
    if (key === 'ArrowUp' || key === 'w' || key === 'W') input.up = false;
    if (key === 'ArrowDown' || key === 's' || key === 'S') input.down = false;
    if (key === 'ArrowLeft' || key === 'a' || key === 'A') input.left = false;
    if (key === 'ArrowRight' || key === 'd' || key === 'D') input.right = false;
    if (key === ' ') input.hand = false;
});

canvas.addEventListener('pointerdown', () => {
    if (anyModalOpen() || paused) return;
    initAudio();
    if (gameState === STATE_START) startLevel(selectLevel - 1);
    else if (gameState === STATE_COMPLETE) { selectLevel = levelIndex + 2; startLevel(levelIndex + 1); }
    else if (gameState === STATE_FAILED) startLevel(levelIndex);
});

// ----- TOUCH CONTROLS -----
function bindTouchBtn(id, prop) {
    const btn = document.getElementById(id);
    if (!btn) return;
    const press = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (anyModalOpen() || paused) return;
        initAudio();
        if (gameState === STATE_START) { startLevel(selectLevel - 1); return; }
        if (gameState === STATE_COMPLETE) { selectLevel = levelIndex + 2; startLevel(levelIndex + 1); return; }
        if (gameState === STATE_FAILED) { startLevel(levelIndex); return; }
        input[prop] = true;
        btn.classList.add('pressed');
    };
    const release = (e) => {
        e.preventDefault();
        input[prop] = false;
        btn.classList.remove('pressed');
    };
    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('pointerleave', release);
}

bindTouchBtn('tGas', 'up');
bindTouchBtn('tBrake', 'down');
bindTouchBtn('tLeft', 'left');
bindTouchBtn('tRight', 'right');
bindTouchBtn('tHand', 'hand');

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
    if (document.hidden && gameState === STATE_PLAYING && !paused) setPaused(true);
});

// ----- MOUNT TOPBAR ACTIONS & SHELL LISTENERS -----
if (window.CG) {
    CG.mountActions({
        hubHref: '../index.html',
        extraButtons: [
            {
                id: 'shopToggle',
                title: 'Garage',
                iconHtml: '<i class="fa-solid fa-warehouse"></i>',
                onClick: () => openGarage(!garageOverlay.classList.contains('open'))
            },
            {
                id: 'levelSelectBtn',
                title: 'Select Level',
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
                title: 'Controls & Rules',
                iconHtml: '<i class="fa-solid fa-circle-question"></i>',
                onClick: () => {
                    const opening = !helpOverlay.classList.contains('open');
                    helpOverlay.classList.toggle('open', opening);
                    if (opening && gameState === STATE_PLAYING && !paused) setPaused(true);
                    playSfx(opening ? 'open' : 'close');
                }
            }
        ]
    });
    CG.onThemeChange((nextTheme) => { theme = nextTheme; });
    CG.onMuteChange((muted) => {
        if (muted) stopEngineSound();
        else if (gameState === STATE_PLAYING && !paused) initAudio();
        syncMasterVolume();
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
selectLevel = Math.max(1, maxUnlocked);
buildLevel(selectLevel - 1);
gameState = STATE_START;
saveData();
requestAnimationFrame(gameLoop);
