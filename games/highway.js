'use strict';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreSpan = document.getElementById('scoreDisplay');
const highSpan = document.getElementById('highDisplay');
const currencySpan = document.getElementById('currencyDisplay');
const shopCurrencySpan = document.getElementById('shopCurrency');
const trafficModeBtn = document.getElementById('trafficModeBtn');
const trafficModeLabel = document.getElementById('trafficModeLabel');
const streakPill = document.getElementById('streakPill');
const streakSpan = document.getElementById('streakDisplay');

const shopOverlay = document.getElementById('shopOverlay');
const shopList = document.getElementById('shopList');
const upgradeList = document.getElementById('upgradeList');
const achList = document.getElementById('achList');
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
let gameVolume = parseFloat(safeGetStorage('highway_volume'));
if (Number.isNaN(gameVolume)) gameVolume = 0.8;

function syncMasterVolume() {
    if (masterGain && audioCtx) {
        const cgVol = window.CG ? window.CG.getVolume() : 1;
        const target = (isMuted() || paused || gameState !== STATE_PLAYING || cgVol <= 0)
            ? 0
            : Math.min(0.28, gameVolume * 0.28);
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
    engineGain.gain.linearRampToValueAtTime(0.055, now + 0.006);

    engineFilter = audioCtx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.setValueAtTime(600, now);

    engineOsc1 = audioCtx.createOscillator();
    engineOsc1.type = 'sawtooth';
    engineOsc1.frequency.setValueAtTime(50, now);

    engineOsc2 = audioCtx.createOscillator();
    engineOsc2.type = 'square';
    engineOsc2.frequency.setValueAtTime(100, now);

    engineOsc1.connect(engineFilter);
    engineOsc2.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(masterGain);

    engineOsc1.start(now);
    engineOsc2.start(now);
    syncMasterVolume();
}

function updateEngineAudio(rpm, gear, isShift) {
    if (isMuted() || !audioCtx || !engineOsc1 || !engineGain) return;
    const now = audioCtx.currentTime;
    const pitch = 35 + (rpm / 8000) * (90 + gear * 25);
    engineOsc1.frequency.setTargetAtTime(pitch, now, 0.04);
    engineOsc2.frequency.setTargetAtTime(pitch * 1.5, now, 0.04);
    const cutoff = 400 + (rpm / 8000) * 1800;
    engineFilter.frequency.setTargetAtTime(cutoff, now, 0.05);
    if (isShift) {
        engineGain.gain.setValueAtTime(0.02, now);
        engineGain.gain.exponentialRampToValueAtTime(0.055, now + 0.12);
    }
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
    shift() {
        if (isMuted() || !audioCtx || !masterGain) return;
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(280, now + 0.09);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.09, now + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.095);
    },
    crash() {
        stopEngineSound();
        playSfx('explosion');
        setTimeout(() => playSfx('fail'), 110);
    },
    bump() {
        playSfx('hit');
    },
    honk() {
        if (isMuted() || !audioCtx || !masterGain) return;
        const now = audioCtx.currentTime;
        const osc1 = audioCtx.createOscillator();
        const osc2 = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc1.type = 'sawtooth';
        osc2.type = 'sawtooth';
        osc1.frequency.setValueAtTime(400, now);
        osc2.frequency.setValueAtTime(490, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.08, now + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(masterGain);
        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 0.25);
        osc2.stop(now + 0.25);
    },
    powerup() { playSfx('powerup'); },
    coin() { playSfx('pop'); },
    nearMiss() {
        if (window.CG) window.CG.sfx('combo', { step: Math.max(0, nearMissStreak - 2) });
    }
};

// ----- SHOP VEHICLES & UPGRADES -----
const VEHICLES = [
    { id: 'default', name: 'Cyber Blue', color: '#00f2fe', price: 0 },
    { id: 'lava', name: 'Lava Racer', color: '#ff2a6d', price: 150 },
    { id: 'gold', name: 'Gold Crown', color: '#facc15', price: 300 },
    { id: 'neon', name: 'Neon Purple', color: '#a855f7', price: 450 },
    { id: 'emerald', name: 'Emerald', color: '#22c55e', price: 600 },
    { id: 'ice', name: 'Iceberg', color: '#e2e8f0', price: 800 }
];

let currency = parseInt(safeGetStorage('highway_currency'), 10) || 0;
let ownedVehicles = safeGetJson('highway_owned', ['default']);
let equippedVehicle = safeGetStorage('highway_equipped') || 'default';
let engineLevel = parseInt(safeGetStorage('highway_engine_level'), 10) || 1;
let gearboxLevel = parseInt(safeGetStorage('highway_gearbox_level'), 10) || 1;
let revLimitLevel = parseInt(safeGetStorage('highway_rev_level'), 10) || 1;
let nitroUpgradeLevel = parseInt(safeGetStorage('highway_nitro_level'), 10) || 1;

const GEAR_RATIOS = [
    { gear: 1, minSpeed: 1.5, maxSpeed: 3.8, accel: 0.12 },
    { gear: 2, minSpeed: 3.0, maxSpeed: 6.0, accel: 0.08 },
    { gear: 3, minSpeed: 5.0, maxSpeed: 8.0, accel: 0.05 },
    { gear: 4, minSpeed: 7.0, maxSpeed: 10.2, accel: 0.035 },
    { gear: 5, minSpeed: 9.0, maxSpeed: 12.5, accel: 0.025 },
    { gear: 6, minSpeed: 11.0, maxSpeed: 14.8, accel: 0.018 },
    { gear: 7, minSpeed: 13.0, maxSpeed: 17.5, accel: 0.012 }
];

const GEARBOX_UPGRADES = [
    { level: 1, name: '4-Speed Standard Transmission', maxGears: 4, price: 0 },
    { level: 2, name: '5-Speed Sport Gearbox', maxGears: 5, price: 300 },
    { level: 3, name: '6-Speed Race Transmission', maxGears: 6, price: 600 },
    { level: 4, name: '7-Speed Sequential Dual-Clutch', maxGears: 7, price: 1000 }
];

const REV_UPGRADES = [
    { level: 1, name: 'Factory ECU Redline', maxRpm: 7000, price: 0 },
    { level: 2, name: 'Stage 1 ECU Tune (7,800 RPM)', maxRpm: 7800, price: 250 },
    { level: 3, name: 'High-Rev Valvetrain (8,500 RPM)', maxRpm: 8500, price: 550 },
    { level: 4, name: 'Race Spec ECU (9,500 RPM)', maxRpm: 9500, price: 950 }
];

const NITRO_UPGRADES = [
    { level: 1, name: 'Stock Nitro Injection', duration: 300, price: 0 },
    { level: 2, name: 'Dual Stage NOS Tanks', duration: 450, price: 350 },
    { level: 3, name: 'High-Flow N2O Supercharge', duration: 600, price: 700 }
];

const ENGINE_UPGRADES = [
    { level: 1, name: 'Stock V4 Engine', price: 0, mult: 1.0 },
    { level: 2, name: 'Turbocharger Stage 1', price: 200, mult: 1.25 },
    { level: 3, name: 'V6 Performance Core', price: 450, mult: 1.55 },
    { level: 4, name: 'Twin Turbo V8', price: 750, mult: 1.90 },
    { level: 5, name: 'Hyper-Car V12 Engine', price: 1200, mult: 2.30 }
];

function saveData() {
    safeSetStorage('highway_currency', currency);
    safeSetStorage('highway_owned', JSON.stringify(ownedVehicles));
    safeSetStorage('highway_equipped', equippedVehicle);
    safeSetStorage('highway_engine_level', engineLevel);
    safeSetStorage('highway_gearbox_level', gearboxLevel);
    safeSetStorage('highway_rev_level', revLimitLevel);
    safeSetStorage('highway_nitro_level', nitroUpgradeLevel);
    currencySpan.textContent = String(currency);
    shopCurrencySpan.textContent = String(currency);
}

// ----- ACHIEVEMENTS -----
const ACHIEVEMENTS = {
    firstDrive: { name: 'First Drive', desc: 'Score 50', unlocked: false, check: () => score >= 50 },
    speedster: { name: 'Speedster', desc: 'Score 200', unlocked: false, check: () => score >= 200 },
    proRacer: { name: 'Pro Racer', desc: 'Score 500', unlocked: false, check: () => score >= 500 },
    collector: { name: 'Collector', desc: 'Own 3 vehicles', unlocked: false, check: () => ownedVehicles.length >= 3 },
    rich: { name: 'Rich', desc: 'Earn 1000 coins', unlocked: false, check: () => currency >= 1000 }
};
let unlockedAchievements = safeGetJson('highway_achievements', []);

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
        safeSetStorage('highway_achievements', JSON.stringify(unlockedAchievements));
    }
}

// ----- FULLSCREEN PROJECTION -----
let VIEW_W = 400;
let VIEW_H = 600;
let ROAD_X = 0;

function resizeCanvas() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const scale = Math.min(vw / 400, vh / 600);
    VIEW_W = vw / scale;
    VIEW_H = vh / scale;
    ROAD_X = (VIEW_W - 400) / 2;

    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    canvas.style.width = `${vw}px`;
    canvas.style.height = `${vh}px`;
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);

    if (player) player.y = VIEW_H - 135;
}

// ----- GAME STATE & TRANSMISSION -----
const STATE_START = 0;
const STATE_PLAYING = 1;
const STATE_GAMEOVER = 2;
let gameState = STATE_START;
let paused = false;
let twoWayMode = false;

const LANES = [85, 160, 235, 310];
const CAR_WIDTH = 40;
const CAR_HEIGHT = 70;
let player = { lane: 2, x: LANES[2], targetX: LANES[2], y: 465 };

let currentGear = 1;
let currentRpm = 1000;
let vehicleSpeed = 2.0;
let shiftAnimationTimer = 0;

let traffic = [];
let particles = [];
let powerups = [];
let roadCoins = [];
let floatPopups = [];

let activeShield = false;
let nitroTimer = 0;
let doubleCoinsTimer = 0;
let magnetTimer = 0;

let nearMissStreak = 0;
let nearMissTimer = 0;
let shakeMag = 0;

let roadOffset = 0;
let score = 0;
let highScore = parseInt(safeGetStorage('highway_highscore'), 10) || 0;
highSpan.textContent = String(highScore);

let isBoosting = false;
let isBraking = false;
let honkFlashTimer = 0;
let frameCount = 0;

const POWERUP_TYPES = [
    { type: 'shield', color: '#00f2fe', label: '🛡️', duration: 0 },
    { type: 'nitro', color: '#facc15', label: '⚡', duration: 300 },
    { type: 'double', color: '#22c55e', label: '2x', duration: 360 },
    { type: 'magnet', color: '#a855f7', label: '🧲', duration: 360 }
];

function updateHUD() {
    scoreSpan.textContent = String(Math.floor(score));
    highSpan.textContent = String(highScore);
    currencySpan.textContent = String(currency);
    trafficModeLabel.textContent = twoWayMode ? '2-Way 1.5x' : '1-Way';
    if (nearMissStreak >= 2 && nearMissTimer > 0) {
        streakPill.style.display = 'inline-flex';
        streakSpan.textContent = `x${nearMissStreak}`;
    } else {
        streakPill.style.display = 'none';
    }
}

function resetGame() {
    player.lane = 2;
    player.x = LANES[2];
    player.targetX = LANES[2];
    player.y = VIEW_H - 135;
    currentGear = 1;
    currentRpm = 1200;
    vehicleSpeed = 2.0;
    shiftAnimationTimer = 0;
    traffic = [];
    particles = [];
    powerups = [];
    roadCoins = [];
    floatPopups = [];
    score = 0;
    roadOffset = 0;
    frameCount = 0;
    nearMissStreak = 0;
    nearMissTimer = 0;
    shakeMag = 0;
    isBoosting = false;
    isBraking = false;
    honkFlashTimer = 0;
    activeShield = false;
    nitroTimer = 0;
    doubleCoinsTimer = 0;
    magnetTimer = 0;
    paused = false;
    pauseOverlay.classList.remove('open');
    gameState = STATE_PLAYING;
    initAudio();
    startEngineSound();
    updateHUD();
}

function setPaused(val) {
    if (gameState !== STATE_PLAYING && val) return;
    paused = Boolean(val);
    pauseOverlay.classList.toggle('open', paused);
    const pBtn = document.getElementById('pauseBtn');
    if (pBtn) pBtn.classList.toggle('active', paused);
    syncMasterVolume();
}

// ----- TRAFFIC & SPAWNERS -----
function spawnTraffic() {
    const laneIndex = Math.floor(Math.random() * LANES.length);
    const inLane = traffic.some(car => car.lane === laneIndex && car.y < 170);
    if (inLane) return;

    const oncoming = twoWayMode && laneIndex < 2;
    const isTruck = score > 150 && Math.random() < 0.25;
    const colors = ['#ff2a6d', '#facc15', '#a855f7', '#22c55e', '#e2e8f0', '#f97316'];

    traffic.push({
        id: Math.random(),
        isTruck,
        oncoming,
        width: isTruck ? 46 : CAR_WIDTH,
        height: isTruck ? 115 : CAR_HEIGHT,
        lane: laneIndex,
        x: LANES[laneIndex],
        targetX: LANES[laneIndex],
        y: isTruck ? -125 : -CAR_HEIGHT,
        speed: oncoming ? -(Math.random() * 1.4 + 1.6) : (isTruck ? Math.random() * 1.2 + 1.2 : Math.random() * 2 + 1.8),
        color: isTruck ? '#64748b' : colors[Math.floor(Math.random() * colors.length)],
        isCrashed: false,
        nearMissed: false,
        rotation: 0,
        spinSpeed: 0,
        isBraking: false,
        brakeTimer: 0
    });
}

function spawnCoinSequence() {
    const laneIndex = Math.floor(Math.random() * LANES.length);
    const coinCount = Math.floor(Math.random() * 4) + 3;
    for (let i = 0; i < coinCount; i++) {
        roadCoins.push({ x: LANES[laneIndex], y: -40 - i * 38, r: 8 });
    }
}

function spawnPowerup() {
    if (Math.random() < 0.34) {
        const laneIndex = Math.floor(Math.random() * LANES.length);
        const pDef = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
        powerups.push({
            x: LANES[laneIndex],
            y: -30,
            r: 14,
            type: pDef.type,
            color: pDef.color,
            label: pDef.label,
            duration: pDef.duration
        });
    }
}

function addSparks(x, y, count = 8, colorOverride = null) {
    if (!motionOn()) return;
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const spd = Math.random() * 4 + 1;
        particles.push({
            x, y,
            vx: Math.cos(angle) * spd,
            vy: Math.sin(angle) * spd,
            life: 15 + Math.random() * 10,
            color: colorOverride || (Math.random() < 0.5 ? '#facc15' : '#ff2a6d')
        });
    }
}

function triggerHonk() {
    if (gameState !== STATE_PLAYING || paused) return;
    Sound.honk();
    honkFlashTimer = 18;

    traffic.forEach(car => {
        if (!car.isCrashed && !car.oncoming && car.y < player.y && car.y > player.y - 320) {
            if (Math.abs(car.x - player.x) < 60) {
                let swerveLeft = car.lane > (twoWayMode ? 2 : 0);
                let swerveRight = car.lane < LANES.length - 1;
                if (swerveLeft && traffic.some(other => other.lane === car.lane - 1 && Math.abs(other.y - car.y) < car.height * 1.5)) swerveLeft = false;
                if (swerveRight && traffic.some(other => other.lane === car.lane + 1 && Math.abs(other.y - car.y) < car.height * 1.5)) swerveRight = false;

                if (swerveLeft) { car.lane--; car.targetX = LANES[car.lane]; }
                else if (swerveRight) { car.lane++; car.targetX = LANES[car.lane]; }
                else { car.speed += 2.5; }
            }
        }
    });
}

function shiftGear(up = true) {
    const maxGear = GEARBOX_UPGRADES.find(g => g.level === gearboxLevel)?.maxGears || 4;
    const maxRpmCap = REV_UPGRADES.find(r => r.level === revLimitLevel)?.maxRpm || 7000;
    let shifted = false;

    if (up && currentGear < maxGear) {
        currentGear++;
        currentRpm = Math.max(1800, currentRpm * 0.62);
        shifted = true;
    } else if (!up && currentGear > 1) {
        currentGear--;
        currentRpm = Math.min(maxRpmCap, currentRpm * 1.38);
        shifted = true;
    }

    if (shifted) {
        shiftAnimationTimer = 15;
        Sound.shift();
        updateEngineAudio(currentRpm, currentGear, true);
    }
}

// ----- UPDATE ENGINE & TRANSMISSION PHYSICS -----
function update() {
    if (gameState !== STATE_PLAYING || paused) return;
    frameCount++;

    if (honkFlashTimer > 0) honkFlashTimer--;
    if (nitroTimer > 0) nitroTimer--;
    if (doubleCoinsTimer > 0) doubleCoinsTimer--;
    if (magnetTimer > 0) magnetTimer--;
    if (shiftAnimationTimer > 0) shiftAnimationTimer--;
    if (nearMissTimer > 0) {
        nearMissTimer--;
        if (nearMissTimer === 0) nearMissStreak = 0;
    }
    if (shakeMag > 0.2) shakeMag *= 0.84;
    else shakeMag = 0;

    const maxGearCap = GEARBOX_UPGRADES.find(g => g.level === gearboxLevel)?.maxGears || 4;
    const maxRpmCap = REV_UPGRADES.find(r => r.level === revLimitLevel)?.maxRpm || 7000;

    if (currentRpm >= maxRpmCap - 400 && currentGear < maxGearCap && shiftAnimationTimer === 0) {
        shiftGear(true);
    } else if (currentRpm <= 2200 && currentGear > 1 && shiftAnimationTimer === 0 && !isBoosting) {
        shiftGear(false);
    }

    const gData = GEAR_RATIOS[currentGear - 1];
    const engineMult = ENGINE_UPGRADES.find(e => e.level === engineLevel)?.mult || 1.0;
    const effectiveAccel = gData.accel * engineMult;

    if (isBoosting || nitroTimer > 0) {
        const boostBonus = nitroTimer > 0 ? 1.15 : 1.0;
        vehicleSpeed = Math.min(gData.maxSpeed * (1 + (engineLevel - 1) * 0.05) * boostBonus, vehicleSpeed + effectiveAccel);
        currentRpm = Math.min(maxRpmCap, currentRpm + effectiveAccel * 110);
        if (nitroTimer > 0 && motionOn() && frameCount % 3 === 0) shakeMag = Math.max(shakeMag, 2.2);
    } else if (isBraking) {
        vehicleSpeed = Math.max(1.2, vehicleSpeed - 0.16);
        currentRpm = Math.max(1000, currentRpm - 140);
    } else {
        if (vehicleSpeed > gData.minSpeed) vehicleSpeed -= 0.02;
        currentRpm = Math.max(1200, currentRpm - 30);
    }

    updateEngineAudio(currentRpm, currentGear, false);

    player.x += (player.targetX - player.x) * 0.25;
    roadOffset = (roadOffset + vehicleSpeed) % 40;

    const modeMult = twoWayMode ? 1.5 : 1.0;
    score += Math.floor((vehicleSpeed / 2.5) * modeMult);
    if (score > highScore) {
        highScore = score;
        safeSetStorage('highway_highscore', String(highScore));
    }

    const spawnRate = vehicleSpeed > 7.0 ? 0.05 : 0.036;
    if (Math.random() < spawnRate) spawnTraffic();
    if (frameCount % 160 === 0) spawnCoinSequence();
    if (frameCount % 260 === 0) spawnPowerup();

    // Coins
    roadCoins = roadCoins.filter(c => {
        c.y += vehicleSpeed * 0.9;
        if (magnetTimer > 0) {
            c.x += (player.x - c.x) * 0.15;
            c.y += (player.y - c.y) * 0.15;
        }
        const dist = Math.hypot(player.x - c.x, player.y - c.y);
        if (dist < c.r + CAR_WIDTH / 2) {
            const coinVal = doubleCoinsTimer > 0 ? 2 : 1;
            currency += coinVal;
            Sound.coin();
            saveData();
            addSparks(c.x, c.y, 4);
            return false;
        }
        return c.y < VIEW_H + 30;
    });

    // Powerups
    powerups = powerups.filter(p => {
        p.y += vehicleSpeed * 0.8;
        if (magnetTimer > 0) {
            p.x += (player.x - p.x) * 0.1;
            p.y += (player.y - p.y) * 0.1;
        }
        const dist = Math.hypot(player.x - p.x, player.y - p.y);
        if (dist < p.r + CAR_WIDTH / 2) {
            Sound.powerup();
            addSparks(p.x, p.y, 12, p.color);
            if (p.type === 'shield') activeShield = true;
            if (p.type === 'nitro') {
                const nCap = NITRO_UPGRADES.find(n => n.level === nitroUpgradeLevel)?.duration || 300;
                nitroTimer = nCap;
            }
            if (p.type === 'double') doubleCoinsTimer = p.duration;
            if (p.type === 'magnet') magnetTimer = p.duration;
            return false;
        }
        return p.y < VIEW_H + 40;
    });

    // Traffic movement
    traffic.forEach((car, i) => {
        if (!car.isCrashed && !car.oncoming && Math.random() < 0.003 && car.brakeTimer <= 0) {
            car.isBraking = true;
            car.brakeTimer = 60 + Math.floor(Math.random() * 60);
        }
        if (car.brakeTimer > 0) {
            car.brakeTimer--;
            if (car.brakeTimer === 0) car.isBraking = false;
        }

        let currentCarSpeed = car.isBraking ? car.speed * 0.4 : car.speed;
        if (car.isCrashed) currentCarSpeed = 0.5;

        car.y += vehicleSpeed - currentCarSpeed + 1.2;
        car.x += (car.targetX - car.x) * 0.15;
        if (car.isCrashed) car.rotation += car.spinSpeed;

        if (!car.isCrashed && !car.oncoming) {
            traffic.forEach((otherCar, j) => {
                if (i !== j && car.lane === otherCar.lane && !otherCar.oncoming) {
                    if (otherCar.y > car.y - car.height * 1.5 && otherCar.y < car.y) {
                        if (otherCar.isCrashed) {
                            car.isCrashed = true;
                            car.spinSpeed = (Math.random() - 0.5) * 0.3;
                            addSparks((car.x + otherCar.x) / 2, (car.y + otherCar.y) / 2, 10);
                            Sound.bump();
                        } else {
                            car.speed = Math.min(car.speed, otherCar.speed);
                        }
                    }
                }
            });
        }
    });

    // Collisions & Near-Miss Drift Streak
    for (let i = traffic.length - 1; i >= 0; i--) {
        const car = traffic[i];
        if (!car.isCrashed) {
            const dx = player.x - car.x;
            const dy = player.y - car.y;

            if (Math.abs(dx) < (CAR_WIDTH / 2 + car.width / 2) * 0.80 &&
                Math.abs(dy) < (CAR_HEIGHT / 2 + car.height / 2) * 0.80) {

                if (activeShield) {
                    activeShield = false;
                    Sound.bump();
                    if (motionOn()) shakeMag = 7;
                    car.isCrashed = true;
                    car.spinSpeed = dx >= 0 ? -0.45 : 0.45;
                    car.speed = 0.5;
                    const coinBonus = doubleCoinsTimer > 0 ? 10 : 5;
                    currency += coinBonus;
                    Sound.coin();
                    saveData();
                    addSparks(player.x, player.y, 26);
                    if (dx > 0 && car.lane > 0) car.lane--;
                    else if (dx <= 0 && car.lane < LANES.length - 1) car.lane++;
                    car.targetX = LANES[car.lane];
                    continue;
                }

                if (car.isTruck || car.oncoming) {
                    triggerCrash();
                    break;
                }

                const isRearPitBump = (player.y > car.y + 14);
                const isTrafficHittingPlayerBack = (car.y > player.y + 12);

                if (isRearPitBump) {
                    Sound.bump();
                    if (motionOn()) shakeMag = 4;
                    car.isCrashed = true;
                    car.spinSpeed = dx >= 0 ? -0.35 : 0.35;
                    car.speed = 0.5;
                    const coinBonus = doubleCoinsTimer > 0 ? 10 : 5;
                    currency += coinBonus;
                    Sound.coin();
                    saveData();
                    addSparks(car.x, car.y + car.height / 2, 18);
                    if (dx > 0 && car.lane > 0) car.lane--;
                    else if (dx <= 0 && car.lane < LANES.length - 1) car.lane++;
                    car.targetX = LANES[car.lane];
                } else if (isTrafficHittingPlayerBack) {
                    Sound.bump();
                    car.isCrashed = true;
                    car.spinSpeed = (Math.random() - 0.5) * 0.4;
                    car.speed = 0.5;
                    addSparks(car.x, car.y - car.height / 2, 10);
                } else {
                    triggerCrash();
                    break;
                }
            } else if (!car.nearMissed && vehicleSpeed >= 4.2) {
                // Close-call near-miss detection when passing tightly
                const absDx = Math.abs(dx);
                const absDy = Math.abs(dy);
                if (absDy < (CAR_HEIGHT / 2 + car.height / 2) && absDx >= (CAR_WIDTH / 2 + car.width / 2) * 0.80 && absDx < 92) {
                    car.nearMissed = true;
                    nearMissStreak = Math.min(5, Math.max(2, nearMissStreak + 1));
                    nearMissTimer = 170;
                    const bonus = Math.round(15 * nearMissStreak * modeMult);
                    score += bonus;
                    Sound.nearMiss();
                    addSparks((player.x + car.x) / 2, player.y, 10, theme.accent);
                    floatPopups.push({
                        x: player.x,
                        y: player.y - 24,
                        text: `NEAR MISS x${nearMissStreak} +${bonus}`,
                        life: 44,
                        color: theme.accent
                    });
                }
            }
        }

        if (car.y > VIEW_H + car.height * 2) traffic.splice(i, 1);
    }

    particles = particles.filter(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.life--;
        return p.life > 0;
    });

    floatPopups = floatPopups.filter(f => {
        f.y -= 0.8;
        f.life--;
        return f.life > 0;
    });

    if (frameCount % 30 === 0) checkAchievements();
    updateHUD();
}

function triggerCrash() {
    Sound.crash();
    if (motionOn()) shakeMag = 12;
    addSparks(player.x, player.y, 35);
    gameState = STATE_GAMEOVER;
    checkAchievements();
    saveData();
    updateHUD();
}

// ----- DRAWING -----
function drawCar(x, y, color, isPlayer = false, carObj = null) {
    ctx.save();
    ctx.translate(x, y);

    if (carObj && carObj.isCrashed) ctx.rotate(carObj.rotation);
    else if (carObj && carObj.oncoming) ctx.rotate(Math.PI);

    if (carObj && carObj.isTruck) {
        const w = carObj.width;
        const h = carObj.height;
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w, h - 30, 4);
        ctx.fill();

        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.roundRect(-w / 2 + 2, h / 2 - 30, w - 4, 28, 6);
        ctx.fill();

        ctx.fillStyle = 'rgba(16,20,38,0.85)';
        ctx.fillRect(-w / 2 + 6, h / 2 - 12, w - 12, 6);

        ctx.fillStyle = '#ff0000';
        ctx.fillRect(-w / 2 + 4, -h / 2 + 2, 8, 4);
        ctx.fillRect(w / 2 - 12, -h / 2 + 2, 8, 4);
        ctx.restore();
        return;
    }

    if (isPlayer && activeShield) {
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, CAR_HEIGHT / 2, CAR_HEIGHT * 0.65, 0, Math.PI * 2);
        ctx.stroke();
    }

    // Wheels
    ctx.fillStyle = '#111827';
    ctx.fillRect(-CAR_WIDTH / 2 - 4, 8, 6, 16);
    ctx.fillRect(CAR_WIDTH / 2 - 2, 8, 6, 16);
    ctx.fillRect(-CAR_WIDTH / 2 - 4, CAR_HEIGHT - 24, 6, 16);
    ctx.fillRect(CAR_WIDTH / 2 - 2, CAR_HEIGHT - 24, 6, 16);

    // Body
    ctx.fillStyle = carObj && carObj.isCrashed ? '#475569' : color;
    ctx.beginPath();
    ctx.roundRect(-CAR_WIDTH / 2, 0, CAR_WIDTH, CAR_HEIGHT, 8);
    ctx.fill();

    // Windshield
    ctx.fillStyle = 'rgba(16,20,38,0.72)';
    ctx.beginPath();
    ctx.roundRect(-CAR_WIDTH / 2 + 6, 16, CAR_WIDTH - 12, 16, 4);
    ctx.fill();

    if (isPlayer) {
        ctx.fillStyle = honkFlashTimer > 0 ? '#ffffff' : '#00f2fe';
        ctx.fillRect(-CAR_WIDTH / 2 + 4, 2, 8, 5);
        ctx.fillRect(CAR_WIDTH / 2 - 12, 2, 8, 5);

        ctx.fillStyle = honkFlashTimer > 0 ? 'rgba(255, 255, 255, 0.34)' : 'rgba(0, 242, 254, 0.09)';
        ctx.beginPath();
        ctx.moveTo(-CAR_WIDTH / 2 + 4, 0);
        ctx.lineTo(-CAR_WIDTH / 2 - 50, -220);
        ctx.lineTo(CAR_WIDTH / 2 + 50, -220);
        ctx.lineTo(CAR_WIDTH / 2 - 4, 0);
        ctx.closePath();
        ctx.fill();

        if ((isBoosting || nitroTimer > 0) && motionOn()) {
            ctx.fillStyle = 'rgba(255,100,0,0.75)';
            ctx.beginPath();
            ctx.moveTo(-10, CAR_HEIGHT);
            ctx.lineTo(0, CAR_HEIGHT + 20 + Math.random() * 10);
            ctx.lineTo(10, CAR_HEIGHT);
            ctx.fill();
        }
    } else if (carObj && carObj.oncoming) {
        // Bright oncoming headlights
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(-CAR_WIDTH / 2 + 4, 2, 8, 5);
        ctx.fillRect(CAR_WIDTH / 2 - 12, 2, 8, 5);
        ctx.fillStyle = 'rgba(254, 240, 138, 0.14)';
        ctx.beginPath();
        ctx.moveTo(-CAR_WIDTH / 2 + 4, 0);
        ctx.lineTo(-CAR_WIDTH / 2 - 26, -120);
        ctx.lineTo(CAR_WIDTH / 2 + 26, -120);
        ctx.lineTo(CAR_WIDTH / 2 - 4, 0);
        ctx.closePath();
        ctx.fill();
    } else {
        ctx.fillStyle = (carObj && carObj.isBraking) ? '#ff2a2a' : '#ef4444';
        ctx.fillRect(-CAR_WIDTH / 2 + 4, CAR_HEIGHT - 7, 8, 4);
        ctx.fillRect(CAR_WIDTH / 2 - 12, CAR_HEIGHT - 7, 8, 4);
    }
    ctx.restore();
}

function drawAnalogTachometer(centerX, centerY, radius) {
    ctx.save();
    ctx.translate(centerX, centerY);

    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const startAngle = Math.PI * 0.75;
    const endAngle = Math.PI * 2.25;
    const redlineAngle = startAngle + (endAngle - startAngle) * (6000 / 8000);

    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, radius - 4, redlineAngle, endAngle);
    ctx.stroke();

    for (let i = 0; i <= 8; i++) {
        const angle = startAngle + (endAngle - startAngle) * (i / 8);
        const tx = Math.cos(angle) * (radius - 8);
        const ty = Math.sin(angle) * (radius - 8);
        const lx = Math.cos(angle) * (radius - 4);
        const ly = Math.sin(angle) * (radius - 4);
        ctx.strokeStyle = i >= 6 ? '#ef4444' : '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(tx, ty);
        ctx.stroke();
    }

    const clampedRpm = Math.min(8000, Math.max(0, currentRpm));
    const needleAngle = startAngle + (endAngle - startAngle) * (clampedRpm / 8000);
    ctx.strokeStyle = clampedRpm >= 6500 ? '#ef4444' : theme.accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(needleAngle) * (radius - 6), Math.sin(needleAngle) * (radius - 6));
    ctx.stroke();

    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

function drawRoadCoins() {
    roadCoins.forEach(c => {
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(0, 0, c.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#000';
        ctx.font = '800 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('$', 0, 3.5);
        ctx.restore();
    });
}

function drawPowerups() {
    powerups.forEach(p => {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = '12px Inter, sans-serif';
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.fillText(p.label, 0, 4);
        ctx.restore();
    });
}

function drawRoad() {
    // Theme-matched shoulder backdrop across entire viewport
    ctx.fillStyle = theme.bg0;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Subtle roadside markers outside the 400px road strip
    const markerSpacing = 80;
    const mOff = (roadOffset * 2) % markerSpacing;
    ctx.fillStyle = theme.lineSoft || 'rgba(148, 163, 184, 0.25)';
    for (let y = -markerSpacing + mOff; y < VIEW_H + markerSpacing; y += markerSpacing) {
        if (ROAD_X > 24) {
            ctx.fillRect(ROAD_X - 24, y, 10, 26);
            ctx.fillRect(ROAD_X + 414, y, 10, 26);
        }
    }

    ctx.save();
    ctx.translate(ROAD_X, 0);

    // Dark high-contrast asphalt so vehicles & headlights always pop on light & dark themes
    ctx.fillStyle = '#182032';
    ctx.fillRect(42, 0, 316, VIEW_H);

    // Guardrails / shoulders
    ctx.fillStyle = theme.accent;
    ctx.fillRect(38, 0, 4, VIEW_H);
    ctx.fillRect(358, 0, 4, VIEW_H);

    // Center divider (double yellow in Two-Way mode, dashed white in One-Way)
    if (twoWayMode) {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.2;
        const midX = (LANES[1] + LANES[2]) / 2;
        ctx.beginPath();
        ctx.moveTo(midX - 3, 0); ctx.lineTo(midX - 3, VIEW_H);
        ctx.moveTo(midX + 3, 0); ctx.lineTo(midX + 3, VIEW_H);
        ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.24)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([20, 18]);
    ctx.lineDashOffset = -roadOffset;
    for (let i = 1; i < LANES.length; i++) {
        if (twoWayMode && i === 2) continue;
        const dx = (LANES[i - 1] + LANES[i]) / 2;
        ctx.beginPath();
        ctx.moveTo(dx, 0);
        ctx.lineTo(dx, VIEW_H);
        ctx.stroke();
    }
    ctx.setLineDash([]);

    // Speed lines during Nitro / high speed (motion-gated)
    if (motionOn() && (nitroTimer > 0 || vehicleSpeed > 10)) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 1.5;
        for (let k = 0; k < 6; k++) {
            const sx = 50 + ((k * 63 + frameCount * 7) % 300);
            const sy = ((k * 110 + frameCount * 24) % VIEW_H);
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx, sy + 28);
            ctx.stroke();
        }
    }

    ctx.restore();
}

function drawUI() {
    ctx.save();
    ctx.translate(ROAD_X, 0);

    if (gameState === STATE_PLAYING) {
        const dashY = VIEW_H - (window.matchMedia('(pointer: coarse)').matches ? 105 : 44);
        drawAnalogTachometer(76, dashY, 26);

        const maxGearCap = GEARBOX_UPGRADES.find(g => g.level === gearboxLevel)?.maxGears || 4;
        const maxRpmCap = REV_UPGRADES.find(r => r.level === revLimitLevel)?.maxRpm || 7000;

        ctx.textAlign = 'left';
        ctx.fillStyle = shiftAnimationTimer > 0 ? '#facc15' : '#ffffff';
        ctx.font = '800 17px "JetBrains Mono", monospace';
        ctx.fillText(`G${currentGear}/${maxGearCap}  ${Math.round(vehicleSpeed * 22)} MPH`, 112, dashY + 4);

        // Active powerup pills above tachometer
        const pBadges = [];
        if (activeShield) pBadges.push('🛡️ Shield');
        if (nitroTimer > 0) pBadges.push('⚡ Nitro');
        if (doubleCoinsTimer > 0) pBadges.push('2x Coins');
        if (magnetTimer > 0) pBadges.push('🧲 Magnet');
        if (pBadges.length) {
            ctx.font = '700 12px Inter, sans-serif';
            ctx.fillStyle = '#facc15';
            ctx.fillText(pBadges.join('  '), 112, dashY - 16);
        }

        if (currentRpm > maxRpmCap - 800 && currentGear < maxGearCap && Math.floor(frameCount / 10) % 2 === 0) {
            ctx.fillStyle = '#ef4444';
            ctx.font = '800 11px "JetBrains Mono", monospace';
            ctx.fillText('SHIFT UP [SHIFT]', 112, dashY + 20);
        }
    } else if (gameState === STATE_START) {
        const cy = VIEW_H * 0.42;
        ctx.fillStyle = theme.bg1;
        ctx.strokeStyle = theme.line;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(40, cy - 82, 320, 174, 14);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.font = '700 28px "Inknut Antiqua", Georgia, serif';
        ctx.fillStyle = theme.accent;
        ctx.fillText('HIGHWAY RACER', 200, cy - 28);
        ctx.font = '600 14px Inter, sans-serif';
        ctx.fillStyle = theme.ink;
        ctx.fillText(twoWayMode ? 'Mode: Two-Way (1.5x Score)' : 'Mode: One-Way Highway', 200, cy + 12);
        ctx.fillStyle = theme.inkMuted;
        ctx.font = '600 13px Inter, sans-serif';
        ctx.fillText('Press any key or tap road to drive', 200, cy + 52);
    } else if (gameState === STATE_GAMEOVER) {
        const cy = VIEW_H * 0.42;
        ctx.fillStyle = theme.bg1;
        ctx.strokeStyle = theme.line;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(34, cy - 96, 332, 200, 14);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.font = '700 28px "Inknut Antiqua", Georgia, serif';
        ctx.fillStyle = '#ef4444';
        ctx.fillText('CRASHED', 200, cy - 42);
        ctx.font = '700 17px "JetBrains Mono", monospace';
        ctx.fillStyle = theme.ink;
        ctx.fillText(`SCORE ${Math.floor(score)}  •  BEST ${highScore}`, 200, cy + 4);
        ctx.fillStyle = '#facc15';
        ctx.fillText(`🪙 ${currency} Coins`, 200, cy + 36);
        ctx.font = '700 13px Inter, sans-serif';
        ctx.fillStyle = theme.accent;
        ctx.fillText('Press Space / Tap to race again', 200, cy + 78);
    }

    ctx.restore();
}

// ----- MAIN LOOP -----
function gameLoop() {
    update();

    ctx.save();
    if (shakeMag > 0 && motionOn()) {
        ctx.translate((Math.random() - 0.5) * shakeMag, (Math.random() - 0.5) * shakeMag);
    }

    drawRoad();

    ctx.save();
    ctx.translate(ROAD_X, 0);
    drawRoadCoins();
    drawPowerups();
    traffic.forEach(car => drawCar(car.x, car.y, car.color, false, car));
    drawCar(player.x, player.y, VEHICLES.find(v => v.id === equippedVehicle)?.color || '#00f2fe', true);

    particles.forEach(p => {
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, 2.6, 2.6);
    });

    floatPopups.forEach(f => {
        ctx.save();
        ctx.globalAlpha = Math.min(1, f.life / 16);
        ctx.fillStyle = f.color;
        ctx.font = '800 13px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
    });
    ctx.restore();

    drawUI();
    ctx.restore();

    requestAnimationFrame(gameLoop);
}

// ----- TOUCH & KEYBOARD CONTROLS -----
function bindTouchHold(id, onDown, onUp) {
    const btn = document.getElementById(id);
    if (!btn) return;
    btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        initAudio();
        onDown();
    });
    const up = (e) => {
        e.preventDefault();
        if (onUp) onUp();
    };
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('pointerleave', up);
}

bindTouchHold('tLeft', () => {
    if (gameState !== STATE_PLAYING || paused) return;
    if (player.lane > 0) { player.lane--; player.targetX = LANES[player.lane]; Sound.shift(); }
});
bindTouchHold('tRight', () => {
    if (gameState !== STATE_PLAYING || paused) return;
    if (player.lane < LANES.length - 1) { player.lane++; player.targetX = LANES[player.lane]; Sound.shift(); }
});
bindTouchHold('tHonk', triggerHonk);
bindTouchHold('tBrake', () => { isBraking = true; }, () => { isBraking = false; });
bindTouchHold('tGas', () => { isBoosting = true; }, () => { isBoosting = false; });

let touchStartX = 0;
let touchStartY = 0;

canvas.addEventListener('touchstart', (e) => {
    if (anyModalOpen()) return;
    e.preventDefault();
    initAudio();
    if (gameState === STATE_START || gameState === STATE_GAMEOVER) {
        resetGame();
        return;
    }
    const t = e.changedTouches[0];
    if (t) {
        touchStartX = t.clientX;
        touchStartY = t.clientY;
    }
    isBoosting = true;
    isBraking = false;
}, { passive: false });

canvas.addEventListener('touchmove', (e) => {
    if (gameState !== STATE_PLAYING || paused) return;
    e.preventDefault();
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - touchStartX;
    const dy = t.clientY - touchStartY;
    if (Math.abs(dx) > 28 && Math.abs(dx) > Math.abs(dy)) {
        if (dx > 0 && player.lane < LANES.length - 1) {
            player.lane++; player.targetX = LANES[player.lane]; Sound.shift();
        } else if (dx < 0 && player.lane > 0) {
            player.lane--; player.targetX = LANES[player.lane]; Sound.shift();
        }
        touchStartX = t.clientX;
        touchStartY = t.clientY;
    }
}, { passive: false });

canvas.addEventListener('touchend', () => {
    isBoosting = false;
});

canvas.addEventListener('mousedown', (e) => {
    if (anyModalOpen() || e.button !== 0) return;
    initAudio();
    if (gameState === STATE_START || gameState === STATE_GAMEOVER) resetGame();
    else if (gameState === STATE_PLAYING && !paused) triggerHonk();
});

function anyModalOpen() {
    return shopOverlay.classList.contains('open') ||
        pauseOverlay.classList.contains('open') ||
        helpOverlay.classList.contains('open');
}

window.addEventListener('keydown', e => {
    if (shopOverlay.classList.contains('open')) {
        if (e.key === 'Escape') shopOverlay.classList.remove('open');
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

    if (gameState === STATE_START || gameState === STATE_GAMEOVER) {
        if (e.code === 'Space' || e.code === 'Enter' || e.key.startsWith('Arrow') || 'wasdWASD'.includes(e.key)) {
            e.preventDefault();
            resetGame();
        }
        return;
    }

    const key = e.key;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'a', 'A', 'd', 'D', 'w', 'W', 's', 'S', 'h', 'H', ' ', 'Shift', 'Control'].includes(key)) {
        e.preventDefault();
    }

    if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
        if (player.lane > 0) { player.lane--; player.targetX = LANES[player.lane]; Sound.shift(); }
    } else if (key === 'ArrowRight' || key === 'd' || key === 'D') {
        if (player.lane < LANES.length - 1) { player.lane++; player.targetX = LANES[player.lane]; Sound.shift(); }
    } else if (key === 'ArrowUp' || key === 'w' || key === 'W') {
        isBoosting = true;
    } else if (key === 'ArrowDown' || key === 's' || key === 'S') {
        isBraking = true;
    } else if (key === 'Shift') {
        shiftGear(true);
    } else if (key === 'Control') {
        shiftGear(false);
    } else if (key === 'h' || key === 'H' || key === ' ') {
        triggerHonk();
    }
});

window.addEventListener('keyup', e => {
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') isBoosting = false;
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') isBraking = false;
});

// ----- TRAFFIC MODE TOGGLE -----
trafficModeBtn.addEventListener('click', () => {
    twoWayMode = !twoWayMode;
    playSfx('click');
    updateHUD();
    if (window.CG) window.CG.toast(twoWayMode ? 'Two-Way Traffic: 1.5x Score!' : 'One-Way Highway Mode');
    if (gameState === STATE_PLAYING) resetGame();
});

// ----- GARAGE & ACHIEVEMENTS TABS -----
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
    upgradeList.appendChild(createUpgradeCard('fa-solid fa-fire-flame-curved', revLimitLevel, REV_UPGRADES, (next) => {
        if (currency >= next.price) { currency -= next.price; revLimitLevel++; saveData(); renderShop(); Sound.coin(); }
        else if (window.CG) window.CG.toast('Not enough coins!');
    }));
    upgradeList.appendChild(createUpgradeCard('fa-solid fa-bolt', nitroUpgradeLevel, NITRO_UPGRADES, (next) => {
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
                ${equipped ? '<button type="button" class="buy-btn equipped">✓ Equipped</button>' :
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

tabGarageBtn.addEventListener('click', () => {
    tabGarageBtn.classList.add('active');
    tabAchBtn.classList.remove('active');
    garageTabPane.style.display = 'block';
    achTabPane.style.display = 'none';
});
tabAchBtn.addEventListener('click', () => {
    tabAchBtn.classList.add('active');
    tabGarageBtn.classList.remove('active');
    achTabPane.style.display = 'block';
    garageTabPane.style.display = 'none';
    renderShop();
});

function openGarage(open) {
    shopOverlay.classList.toggle('open', open);
    if (open) {
        if (gameState === STATE_PLAYING && !paused) setPaused(true);
        renderShop();
        playSfx('open');
    } else {
        playSfx('close');
    }
}

document.getElementById('closeShop').addEventListener('click', () => openGarage(false));
shopOverlay.addEventListener('click', (e) => {
    if (e.target === shopOverlay) openGarage(false);
});

document.getElementById('resumeBtn').addEventListener('click', () => setPaused(false));
document.getElementById('restartPauseBtn').addEventListener('click', () => resetGame());
document.getElementById('pauseGarageBtn').addEventListener('click', () => {
    pauseOverlay.classList.remove('open');
    openGarage(true);
});
document.getElementById('closeHelpBtn').addEventListener('click', () => helpOverlay.classList.remove('open'));
document.getElementById('helpDoneBtn').addEventListener('click', () => helpOverlay.classList.remove('open'));

// ----- VOLUME SLIDER CONTROL -----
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
                title: 'Garage & Achievements',
                iconHtml: '<i class="fa-solid fa-store"></i>',
                onClick: () => openGarage(!shopOverlay.classList.contains('open'))
            },
            {
                id: 'pauseBtn',
                title: 'Pause (P)',
                iconHtml: '<i class="fa-solid fa-pause"></i>',
                onClick: () => setPaused(!paused)
            },
            {
                id: 'helpBtn',
                title: 'Controls & Info',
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
unlockedAchievements.forEach(key => { if (ACHIEVEMENTS[key]) ACHIEVEMENTS[key].unlocked = true; });
saveData();
updateHUD();
requestAnimationFrame(gameLoop);
