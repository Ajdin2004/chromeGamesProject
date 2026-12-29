'use strict';

// ----- THEME & SHELL SYNC -----
let theme = window.CG ? window.CG.getTheme() : {
    bg: 'stars', mode: 'dark', isLight: false, accent: '#e4572e',
    bg0: '#080d18', bg1: '#101827', bg2: '#172235',
    ink: '#eef3f8', inkMuted: '#a2afc0', line: '#2d405b', motion: 'on'
};
const motionOn = () => !theme || theme.motion === 'on';
const isMuted = () => (window.CG ? window.CG.isMuted() : false);
const playSfx = (name, opts) => { if (window.CG) window.CG.sfx(name, opts); };

// ----- MULTIPLAYER STATE (declared before any boot calls to avoid TDZ) -----
const MP_GHOST_COLORS = ['#38bdf8', '#f59e0b', '#e879f9', '#4ade80'];
const mpJet = {
    mode: '1v1',
    rng: null,
    localId: 'local',
    playerCount: 1,
    players: {},
    coopTarget: 5000,
    ended: false
};

function mpIsActive() {
    return Boolean(window.CGMP && CGMP.isActive());
}

function mpRand() {
    return (mpIsActive() && mpJet.rng) ? mpJet.rng() : Math.random();
}

function mpRnd(a, b) {
    return a + mpRand() * (b - a);
}

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const wrapper = document.getElementById('gameWrapper');
const TAU = Math.PI * 2;
const WORLD = 5400;
const touchDevice = matchMedia('(pointer: coarse)').matches;
let W = 1280, H = 720, dpr = 1;

function resize() {
    W = Math.max(320, wrapper.clientWidth);
    H = Math.max(320, wrapper.clientHeight);
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

addEventListener('resize', resize);
addEventListener('orientationchange', () => setTimeout(resize, 100));
resize();

const AIRFRAMES = {
    f16: {
        name: 'F-16C FALCON',
        role: 'LIGHTWEIGHT DOGFIGHTER',
        speed: 9.0, turn: .096, hp: 95, missiles: 6, flares: 7,
        color: '#60a5fa',
        livery: { base: '#8c97a4', dark: '#616d7a', camo: '#737f8c', radome: '#525b66', trim: '#dbeafe', canopy: ['#f4ca72', '#6e4a12'] }
    },
    mig29: {
        name: 'MIG-29 FULCRUM',
        role: 'INTERCEPTOR / BRAWLER',
        speed: 8.5, turn: .084, hp: 120, missiles: 7, flares: 8,
        color: '#a3e635',
        livery: { base: '#84948c', dark: '#55655e', camo: '#66786e', radome: '#4b5552', trim: '#dcfce7', canopy: ['#9ad7e8', '#1d3c4a'] }
    },
    su27: {
        name: 'SU-27 FLANKER',
        role: 'AIR SUPERIORITY HEAVY',
        speed: 8.1, turn: .076, hp: 155, missiles: 8, flares: 10,
        color: '#38bdf8',
        livery: { base: '#79adc7', dark: '#46738c', camo: '#5a8da8', radome: '#e6edf2', trim: '#e0f2fe', canopy: ['#b7e4f7', '#1a4257'] }
    }
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const rnd = (a, b) => a + Math.random() * (b - a);
function turnToward(current, target, rate) {
    return current + clamp(angleDiff(target, current), -rate, rate);
}

let audio = null;
let audioBusGain = null;
function initAudio() {
    if (isMuted() || (window.CG && window.CG.getVolume() <= 0)) return;
    if (!audio) {
        if (window.CG && window.CG.audio) {
            audio = window.CG.audio.getContext();
            audioBusGain = window.CG.audio.createGain(0.28);
        } else {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return;
            audio = new AC();
            audioBusGain = audio.createGain();
            audioBusGain.gain.setValueAtTime(0.28, audio.currentTime);
            audioBusGain.connect(audio.destination);
        }
    }
    if (audio && audio.state === 'suspended') {
        audio.resume().catch(() => {});
    }
}

function tone(freq = 220, dur = .1, type = 'sine', vol = .06, end = freq) {
    if (isMuted() || (window.CG && window.CG.getVolume() <= 0)) return;
    if (!audio || !audioBusGain) initAudio();
    if (!audio || !audioBusGain) return;
    const t = audio.currentTime;
    const safeDur = Math.max(0.025, dur);
    const peak = Math.min(0.10, Math.max(0.005, vol));
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, freq), t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, end), t + safeDur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + safeDur);
    o.connect(g);
    g.connect(audioBusGain);
    o.start(t);
    o.stop(t + safeDur + 0.01);
}

const Sound = {
    cannon: () => tone(180, .055, 'sawtooth', .048, 55),
    missile: () => playSfx('shoot'),
    lock: () => tone(880, .12, 'sine', .065, 1100),
    broken: () => tone(500, .16, 'square', .042, 180),
    warning: () => tone(720, .09, 'square', .055, 720),
    flare: () => tone(280, .08, 'triangle', .07, 80),
    boom: () => playSfx('explosion'),
    pickup: () => playSfx('powerup'),
    wave: () => playSfx('levelup')
};

function safeGetStorage(key, fallback = null) {
    try { return localStorage.getItem(key); } catch (e) { return fallback; }
}
function safeSetStorage(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* ignore */ }
}

const ACE_BADGES = [
    { id: 'firstKill', label: 'FIRST BLOOD', check: (s) => s.kills >= 1 },
    { id: 'aceStreak', label: 'ACE 5x', check: (s) => s.bestCombo >= 5 },
    { id: 'baseBuster', label: 'BASE BUSTER', check: (s) => s.bases >= 1 },
    { id: 'veteran', label: 'WAVE 5', check: (s) => s.maxWave >= 5 },
    { id: 'topGun', label: 'TOP GUN 5K', check: (s) => s.bestScore >= 5000 }
];
let badgeProgress = (() => {
    try {
        return JSON.parse(safeGetStorage('jetfighter_badges') || '{}') || {};
    } catch (e) { return {}; }
})();

function updateBadges() {
    if (mpIsActive()) return;
    badgeProgress.kills = Math.max(badgeProgress.kills || 0, kills);
    badgeProgress.bestCombo = Math.max(badgeProgress.bestCombo || 0, bestCombo);
    badgeProgress.bases = Math.max(badgeProgress.bases || 0, basesDestroyed);
    badgeProgress.maxWave = Math.max(badgeProgress.maxWave || 0, wave);
    badgeProgress.bestScore = Math.max(badgeProgress.bestScore || 0, highScore);
    safeSetStorage('jetfighter_badges', JSON.stringify(badgeProgress));
}

let state = 'select', paused = false, selected = 'f16', player = null;
let wave = 1, score = 0, kills = 0, damageFlash = 0, combo = 0, comboTimer = 0, bestCombo = parseInt(safeGetStorage('jetfighter_bestcombo', '0') || '0', 10) || 0;
let distanceTravelled = 0, shotsFired = 0, shotsHit = 0, missionTime = 0;
let highScore = parseInt(safeGetStorage('jetfighter_highscore', '0') || '0', 10) || 0;
let enemies = [], bases = [], bullets = [], missiles = [], flares = [], particles = [], crates = [], terrain = [], clouds = [], floatTexts = [];
let explosions = [], decals = [];
let mapCoast = [], mapRiver = [], mapRoads = [], mapIslands = [];
let minimapCanvas = null;
let waveMission = '';
let keys = {}, frame = 0, spawnTimer = 0, waveTimer = 0, banner = '', bannerTimer = 0, shake = 0, lastLock = null, warningTick = 0, radarTick = 0, radarSpike = false;

// Missile regen: slow at first, every destroyed enemy base shortens the cycle
let basesDestroyed = 0;
const MISSILE_REGEN_BASE = 540; // frames (9s) per missile with no bases destroyed
const MISSILE_REGEN_STEP = 120;  // frames (0.5s) shaved off per base destroyed
const MISSILE_REGEN_MIN = 180;  // fastest interval (3s)
const missileRegenInterval = () => Math.max(MISSILE_REGEN_MIN, MISSILE_REGEN_BASE - basesDestroyed * MISSILE_REGEN_STEP);
const cam = { x: 0, y: 0, zoom: 1 };
const effects = { stars: [], streaks: [] };
const ui = { radarSweep: 0, flash: 0, hitPulse: 0, afterburner: false, rtbActive: false };
const fixedStep = 1000 / 60;
let friendlyAirfield = { x: WORLD / 2, y: WORLD - 650, angle: -Math.PI / 2 };
const touch = { stick: null, dx: 0, dy: 0, cannon: false, cannonId: null, abId: null };

function coastXAt(y) {
    const t = clamp(y / WORLD, 0, 1);
    return 620 + Math.sin(t * Math.PI * 2.4) * 210 + Math.cos(t * Math.PI * 5.2) * 85;
}

function isWater(x, y) {
    return x < coastXAt(y) + 40;
}

function makeTerrain() {
    terrain = []; clouds = []; mapCoast = []; mapRiver = []; mapRoads = []; mapIslands = [];

    // 1. Western coastline polygon points
    const steps = 42;
    for (let i = 0; i <= steps; i++) {
        const y = (i / steps) * WORLD;
        mapCoast.push({ x: coastXAt(y), y });
    }

    // Coastal islands offshore
    for (let i = 0; i < 4; i++) {
        const iy = mpRnd(550, WORLD - 550);
        const ix = mpRnd(140, Math.max(200, coastXAt(iy) - 180));
        mapIslands.push({ x: ix, y: iy, rx: mpRnd(65, 130), ry: mpRnd(45, 95), rot: mpRnd(0, TAU) });
    }

    // 2. Winding river flowing from eastern mountains down to the western coast
    const riverStartY = mpRnd(800, WORLD - 800);
    const riverEndY = mpRnd(1000, WORLD - 1000);
    const rSteps = 28;
    for (let i = 0; i <= rSteps; i++) {
        const t = i / rSteps;
        const rx = WORLD - 220 - t * (WORLD - 220 - (coastXAt(riverEndY) - 60));
        const ry = riverStartY + (riverEndY - riverStartY) * t + Math.sin(t * Math.PI * 3.5) * 320;
        mapRiver.push({ x: rx, y: clamp(ry, 260, WORLD - 260) });
    }

    // 3. Patchwork farmlands (with crop stripes)
    const fieldColors = ['#668443', '#7a924a', '#998f4d', '#587842', '#829552'];
    for (let i = 0; i < 36; i++) {
        const x = mpRnd(850, WORLD - 350), y = mpRnd(300, WORLD - 300);
        if (isWater(x - 160, y)) continue;
        terrain.push({ type: 'field', x, y, w: mpRnd(320, 760), h: mpRnd(220, 560), rot: mpRnd(-.45, .45), c: fieldColors[i % fieldColors.length], stripes: i % 2 === 0 });
    }

    // 4. Pine forest clusters
    for (let i = 0; i < 28; i++) {
        const x = mpRnd(850, WORLD - 280), y = mpRnd(260, WORLD - 260);
        if (isWater(x - 100, y)) continue;
        const trees = [];
        const n = Math.floor(mpRnd(10, 20));
        for (let k = 0; k < n; k++) {
            const a = mpRnd(0, TAU), d = mpRnd(10, 145);
            trees.push({ ox: Math.cos(a) * d, oy: Math.sin(a) * d, r: mpRnd(18, 36), shade: k % 3 });
        }
        terrain.push({ type: 'forest', x, y, r: 170, trees });
    }

    // 5. Inland lakes
    for (let i = 0; i < 7; i++) {
        const x = mpRnd(1150, WORLD - 550), y = mpRnd(450, WORLD - 450);
        if (dist({ x, y }, friendlyAirfield) < 420) continue;
        terrain.push({ type: 'lake', x, y, w: mpRnd(200, 440), h: mpRnd(130, 280), rot: mpRnd(0, TAU) });
    }

    // 6. Alpine mountain ranges (clustered in eastern/northern highlands)
    for (let i = 0; i < 16; i++) {
        const x = i < 10 ? mpRnd(WORLD * .55, WORLD - 250) : mpRnd(1200, WORLD - 400);
        const y = mpRnd(300, WORLD - 300);
        if (dist({ x, y }, friendlyAirfield) < 460 || isWater(x - 120, y)) continue;
        const peaks = [];
        const pn = Math.floor(mpRnd(5, 9));
        for (let k = 0; k < pn; k++) {
            peaks.push({ ox: mpRnd(-170, 170), oy: mpRnd(-120, 120), r: mpRnd(38, 76) });
        }
        peaks.sort((a, b) => a.oy - b.oy);
        terrain.push({ type: 'mountain', x, y, w: 420, h: 320, rot: 0, peaks });
    }

    // 7. Towns & Cities + connected road network
    const hubs = [{ x: friendlyAirfield.x, y: friendlyAirfield.y }];
    for (let i = 0; i < 11; i++) {
        const x = mpRnd(980, WORLD - 420), y = mpRnd(420, WORLD - 420);
        if (isWater(x - 140, y) || dist({ x, y }, friendlyAirfield) < 420) continue;
        const city = { type: i % 3 === 0 ? 'city' : 'town', x, y, w: i % 3 === 0 ? mpRnd(250, 380) : mpRnd(150, 230), h: i % 3 === 0 ? mpRnd(200, 310) : mpRnd(120, 190), rot: mpRnd(-.35, .35) };
        terrain.push(city);
        hubs.push({ x, y });
    }
    // Connect each settlement to its nearest 1-2 neighbors
    for (let i = 0; i < hubs.length; i++) {
        const others = hubs.map((h, idx) => ({ h, idx, d: dist(hubs[i], h) })).filter(o => o.idx !== i).sort((a, b) => a.d - b.d);
        others.slice(0, 2).forEach(o => {
            if (o.idx > i && o.d < 2200) {
                const mx = (hubs[i].x + o.h.x) / 2 + mpRnd(-110, 110);
                const my = (hubs[i].y + o.h.y) / 2 + mpRnd(-110, 110);
                mapRoads.push({ x1: hubs[i].x, y1: hubs[i].y, cx: mx, cy: my, x2: o.h.x, y2: o.h.y });
            }
        });
    }

    // 8. Multi-puff volumetric clouds
    for (let i = 0; i < 42; i++) {
        const puffs = [];
        const baseR = mpRnd(55, 120);
        const pn = Math.floor(mpRnd(4, 7));
        for (let k = 0; k < pn; k++) {
            puffs.push({ ox: mpRnd(-baseR * 1.1, baseR * 1.1), oy: mpRnd(-baseR * .6, baseR * .6), r: mpRnd(baseR * .55, baseR * 1.15) });
        }
        clouds.push({ x: mpRnd(-400, WORLD + 400), y: mpRnd(-400, WORLD + 400), r: baseR * 2.4, op: mpRnd(0.14, 0.28), puffs });
    }

    buildMinimapCache();
}

function buildMinimapCache() {
    const mw = 170, mh = 140;
    minimapCanvas = document.createElement('canvas');
    minimapCanvas.width = mw;
    minimapCanvas.height = mh;
    const mctx = minimapCanvas.getContext('2d');
    const sx = mw / WORLD, sy = mh / WORLD;

    // Land base
    mctx.fillStyle = '#3f5a3e';
    mctx.fillRect(0, 0, mw, mh);

    // Farmlands & forests
    terrain.forEach(t => {
        if (t.type === 'field') {
            mctx.fillStyle = 'rgba(130, 158, 78, .35)';
            mctx.fillRect((t.x - t.w / 2) * sx, (t.y - t.h / 2) * sy, t.w * sx, t.h * sy);
        } else if (t.type === 'forest') {
            mctx.fillStyle = 'rgba(28, 56, 36, .65)';
            mctx.beginPath(); mctx.arc(t.x * sx, t.y * sy, t.r * sx, 0, TAU); mctx.fill();
        } else if (t.type === 'mountain') {
            mctx.fillStyle = 'rgba(130, 138, 126, .6)';
            mctx.beginPath(); mctx.arc(t.x * sx, t.y * sy, 190 * sx, 0, TAU); mctx.fill();
        } else if (t.type === 'lake') {
            mctx.fillStyle = '#1b6d94';
            mctx.beginPath(); mctx.ellipse(t.x * sx, t.y * sy, (t.w / 2) * sx, (t.h / 2) * sy, t.rot, 0, TAU); mctx.fill();
        }
    });

    // Western ocean
    mctx.fillStyle = '#144c6e';
    mctx.beginPath();
    mctx.moveTo(0, 0);
    mapCoast.forEach(p => mctx.lineTo(p.x * sx, p.y * sy));
    mctx.lineTo(0, mh);
    mctx.closePath();
    mctx.fill();

    // River
    mctx.strokeStyle = '#2482ab';
    mctx.lineWidth = 2.2;
    mctx.beginPath();
    mapRiver.forEach((p, i) => i === 0 ? mctx.moveTo(p.x * sx, p.y * sy) : mctx.lineTo(p.x * sx, p.y * sy));
    mctx.stroke();

    // Roads
    mctx.strokeStyle = 'rgba(210, 196, 165, .32)';
    mctx.lineWidth = 1;
    mapRoads.forEach(r => {
        mctx.beginPath();
        mctx.moveTo(r.x1 * sx, r.y1 * sy);
        mctx.quadraticCurveTo(r.cx * sx, r.cy * sy, r.x2 * sx, r.y2 * sy);
        mctx.stroke();
    });

    // Cities
    terrain.filter(t => t.type === 'city' || t.type === 'town').forEach(t => {
        mctx.fillStyle = 'rgba(218, 200, 164, .65)';
        mctx.fillRect(t.x * sx - 2, t.y * sy - 2, 4, 4);
    });
}

function newAircraft(type, x, y, enemy = false) {
    const s = AIRFRAMES[type];
    return {
        type, x, y, angle: enemy ? rnd(0, TAU) : -Math.PI / 2,
        speed: enemy ? s.speed * .58 : 4.2, throttle: .65,
        hp: s.hp, maxHp: s.hp, r: 18, enemy,
        fire: 0, missile: 0, flare: 0, missiles: s.missiles, flares: s.flares,
        flareRegen: 0, missileRegen: 0, dead: false, contrail: 0, tracking: false, wanderAngle: 0,
        bank: 0, boost: 100, gunSide: 1, evadeTimer: 0, evadeDir: 1
    };
}

function safeLocation(min = 1000, landOnly = false) {
    let p, tries = 0;
    do {
        p = { x: mpRnd(landOnly ? 1050 : 480, WORLD - 450), y: mpRnd(450, WORLD - 450) };
        tries++;
    } while (
        tries < 60 && (
            (player && dist(p, player) < min) ||
            dist(p, friendlyAirfield) < min + 250 ||
            (landOnly && isWater(p.x - 120, p.y)) ||
            (landOnly && bases.some(b => dist(p, b) < 750))
        )
    );
    return p;
}

function getWaveConfig(w) {
    if (w === 1) return { title: 'AIR PATROL', bases: 0, fighters: 3, aces: 0, obj: 'INTERCEPT 3 ENEMY FIGHTERS' };
    if (w === 2) return { title: 'FIRST OUTPOST', bases: 1, fighters: 3, aces: 0, obj: 'DESTROY 1 ENEMY BASE & ESCORTS' };
    if (w === 3) return { title: 'FORWARD ASSAULT', bases: 2, fighters: 4, aces: 0, obj: 'DESTROY 2 ENEMY BASES' };
    if (w === 4) return { title: 'ACE INTERCEPT', bases: 2, fighters: 4, aces: 1, obj: 'DESTROY 2 BASES & ACE LEADER' };
    const bCount = Math.min(6, Math.floor((w + 1) / 2));
    const fCount = Math.min(8, 2 + Math.floor(w * 0.75));
    const aCount = Math.min(3, Math.floor((w - 2) / 2));
    return { title: `THEATER ESCALATION`, bases: bCount, fighters: fCount, aces: aCount, obj: `DESTROY ${bCount} BASES & ESCORTS` };
}

function spawnBase() {
    const p = safeLocation(1050, true);
    bases.push({ x: p.x, y: p.y, angle: mpRnd(0, TAU), hp: 280 + wave * 65, maxHp: 280 + wave * 65, spawn: mpRnd(260, 420), dead: false, r: 72 });
}

function spawnEnemy(source, forceAce = false) {
    const cap = 4 + wave * 2;
    if (enemies.length >= cap) return;
    const types = ['f16', 'mig29', 'su27'];
    const p = source ? { x: source.x + mpRnd(-90, 90), y: source.y + mpRnd(-90, 90) } : safeLocation(850, false);
    const ace = forceAce || (wave >= 4 && mpRand() < Math.min(.2, .05 + wave * .008));
    const e = newAircraft(types[Math.floor(mpRand() * 3)], p.x, p.y, true);
    e.ace = ace;
    const boost = 1 + (wave - 1) * .07;
    e.hp *= boost * (ace ? 1.75 : 1); e.maxHp = e.hp; e.speed *= Math.min(1.2, boost) * (ace ? 1.07 : 1);
    if (ace) { e.r = 22; e.flares += 3; e.missiles += 2; }
    e.angle = e.wanderAngle = Math.atan2(player.y - e.y, player.x - e.x);
    e.missile = mpRnd(200, 440);
    enemies.push(e);
}

function startGame() {
    initAudio();
    wave = 1; score = 0; kills = 0; combo = 0; comboTimer = 0; distanceTravelled = 0; shotsFired = 0; shotsHit = 0; missionTime = 0; frame = 0; basesDestroyed = 0; floatTexts = [];
    enemies = []; bases = []; bullets = []; missiles = []; flares = []; particles = []; crates = []; explosions = []; decals = [];
    friendlyAirfield.x = mpRnd(1450, WORLD - 1100);
    friendlyAirfield.y = mpRnd(1150, WORLD - 1100);
    makeTerrain();
    player = newAircraft(selected, friendlyAirfield.x, friendlyAirfield.y);
    player.angle = friendlyAirfield.angle;
    cam.zoom = 1;
    state = 'playing'; paused = false;
    beginWave(true);
}

function beginWave(first = false) {
    bases = []; enemies = []; missiles = missiles.filter(m => !m.enemy);
    const cfg = getWaveConfig(wave);
    for (let i = 0; i < cfg.bases; i++) spawnBase();
    for (let i = 0; i < cfg.fighters; i++) spawnEnemy(null, false);
    for (let i = 0; i < cfg.aces; i++) spawnEnemy(null, true);

    if (!first) {
        const s = AIRFRAMES[player.type];
        player.missiles = Math.min(s.missiles, player.missiles + Math.ceil(s.missiles * .6));
        player.flares = Math.min(s.flares, player.flares + 3);
        player.hp = Math.min(player.maxHp, player.hp + player.maxHp * .28);
    }

    spawnTimer = Math.max(160, 420 - wave * 18);
    waveMission = cfg.obj;
    banner = `WAVE ${wave}: ${cfg.title} — ${cfg.obj}`;
    bannerTimer = 210; waveTimer = 0;
}

function damage(o, n, weapon = 'cannon') {
    if (o.dead) return;
    o.hp -= n;
    if (o !== player) { shotsHit++; ui.hitPulse = 7; }
    burst(o.x, o.y, n > 30 ? '#ff9f43' : '#fff2a8', n > 30 ? 14 : 4);
    
    if (o === player) damageFlash = 25;
    if (o.hp > 0) return;
    
    o.dead = true;
    Sound.boom(rnd(.75, 1.15));
    if (motionOn()) shake = Math.max(shake, 10);
    burst(o.x, o.y, '#ff5d2e', 35);
    if (o.enemy) explode(o.x, o.y, o.ace ? 1.5 : 1.1);
    
    if (o.enemy) {
        let pts = weapon === 'missile' ? 250 : 100;
        if (o.ace) pts += 500;
        combo = comboTimer > 0 ? combo + 1 : 1;
        comboTimer = 150;
        if (!mpIsActive()) {
            bestCombo = Math.max(bestCombo, combo);
            safeSetStorage('jetfighter_bestcombo', String(bestCombo));
        }
        pts *= Math.min(5, 1 + Math.max(0, combo - 1) * .25);
        score += Math.round(pts); kills++;
        floatTexts.push({ x: o.x, y: o.y, text: `+${Math.round(pts)}`, life: 60, color: o.ace ? '#ff9f43' : '#67e8f9' });
        if (combo >= 2) {
            const medal = combo >= 8 ? 'GODLIKE' : combo >= 5 ? 'ACE STREAK' : combo >= 3 ? 'TRIPLE KILL' : 'DOUBLE KILL';
            floatTexts.push({ x: o.x, y: o.y + 18, text: `${combo}x ${medal}`, life: 54, color: '#facc15' });
            playSfx('combo', { step: Math.max(0, combo - 2) });
        }
    }
    
    if (bases.includes(o)) {
        score += 500;
        basesDestroyed++;
        explode(o.x, o.y, 2.3);
        if (motionOn()) shake = Math.max(shake, 14);
        crates.push({ x: o.x, y: o.y, r: 16, life: 1800 });
        floatTexts.push({ x: o.x, y: o.y, text: `+500`, life: 75, color: '#fbbf24' });
        floatTexts.push({ x: o.x, y: o.y + 26, text: `MSL REGEN ${(missileRegenInterval() / 60).toFixed(1)}s`, life: 75, color: '#67e8f9' });
        playSfx('score');
    }
    saveBest();
    updateBadges();
}

function saveBest() {
    if (mpIsActive()) return;
    if (score > highScore) { highScore = score; safeSetStorage('jetfighter_highscore', String(highScore)); }
}

function burst(x, y, color, count) {
    if (!motionOn()) return;
    for (let i = 0; i < count; i++) {
        const a = rnd(0, TAU), s = rnd(.5, 5);
        particles.push({ x, y, px: x, py: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rnd(15, 45), max: 45, color, size: rnd(2, 6) });
    }
}

// fireball + shockwave ring + fire sparks + lingering smoke + scorch decal
function explode(x, y, scale = 1) {
    const life = Math.round(22 + scale * 8);
    explosions.push({ x, y, r: scale * 6, maxR: 46 * scale, life, maxLife: life });
    if (motionOn()) {
        for (let i = 0; i < Math.round(10 * scale) + 6; i++) {
            const a = rnd(0, TAU), s = rnd(1, 4.5) * scale;
            particles.push({ x, y, px: x, py: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rnd(12, 30), max: 30, color: ['#fff3b0', '#ffb347', '#ff7a2e', '#ff5d2e'][i % 4], size: rnd(2.5, 5.5) * scale });
        }
        for (let i = 0; i < Math.round(6 * scale) + 3; i++) {
            const a = rnd(0, TAU), s = rnd(.2, 1.4);
            particles.push({ x: x + Math.cos(a) * rnd(0, 14 * scale), y: y + Math.sin(a) * rnd(0, 14 * scale), px: x, py: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rnd(34, 64), max: 64, color: 'rgba(105,105,110,.5)', size: rnd(6, 13) * scale, soft: true, grow: .3 * scale });
        }
    }
    decals.push({ x, y, r: 16 * scale + 8, life: 900, maxLife: 900 });
    if (decals.length > 40) decals.shift();
}

function shoot(a) {
    if (a.fire > 0) return;
    if (!a.enemy) shotsFired++;
    a.fire = a.enemy ? Math.max(8, 20 - wave) : 4;
    Sound.cannon();
    const spread = a.enemy ? rnd(-.042, .042) : rnd(-.013, .013);
    const ang = a.angle + spread;
    const muzzleSpeed = a.speed + (a.enemy ? 13 : 19);
    a.gunSide = -(a.gunSide || 1);
    const sideOff = a.enemy ? 0 : a.gunSide * 4.5;
    const sx = a.x + Math.cos(ang) * 26 - Math.sin(ang) * sideOff;
    const sy = a.y + Math.sin(ang) * 26 + Math.cos(ang) * sideOff;
    bullets.push({
        x: sx, y: sy,
        vx: Math.cos(ang) * muzzleSpeed,
        vy: Math.sin(ang) * muzzleSpeed,
        life: a.enemy ? 54 : 58,
        enemy: a.enemy, owner: a
    });
    burst(sx, sy, '#fff7ae', 2);
    particles.push({ x: sx + Math.cos(ang) * 4, y: sy + Math.sin(ang) * 4, px: sx, py: sy, vx: Math.cos(ang) * 2, vy: Math.sin(ang) * 2, life: 4, max: 4, color: '#fff7ae', size: 4.5, soft: true, grow: 1.4 });
}

function acquireTarget(a, enemyTarget) {
    const pool = enemyTarget ? [player] : [...enemies.filter(e => !e.dead), ...bases.filter(b => !b.dead)];
    let best = null, bestScore = Infinity;
    pool.forEach(t => {
        const d = dist(a, t);
        const ad = Math.abs(angleDiff(Math.atan2(t.y - a.y, t.x - a.x), a.angle));
        if (d < 1050 && ad < .66) {
            const scoreVal = d * (1 + ad * 1.4);
            if (scoreVal < bestScore) { best = t; bestScore = scoreVal; }
        }
    });
    return best;
}

function launch(a, target) {
    if (a.missiles <= 0 || a.missile > 0 || !target) return false;
    a.missiles--;
    a.missile = a.enemy ? 110 : 34;
    Sound.missile();
    const side = (a.missiles % 2 ? 1 : -1) * 11;
    const mx = a.x - Math.sin(a.angle) * side;
    const my = a.y + Math.cos(a.angle) * side;
    missiles.push({
        x: mx, y: my, px: mx, py: my,
        angle: a.angle,
        speed: Math.max(a.speed + 2.5, 7.5),
        target, enemy: a.enemy, life: 290, trail: [], owner: a
    });
    if (!a.enemy && motionOn()) shake = Math.max(shake, 3);
    return true;
}

function deployFlares(a) {
    if (a.flares <= 0 || a.flare > 0) return;
    a.flares--; a.flare = 36; Sound.flare();
    const spawned = [];
    for (let i = 0; i < 6; i++) {
        const side = (i % 2 ? 1 : -1) * rnd(0.4, 1.1);
        const f = {
            x: a.x - Math.cos(a.angle) * 10 + rnd(-8, 8),
            y: a.y - Math.sin(a.angle) * 10 + rnd(-8, 8),
            vx: -Math.cos(a.angle) * rnd(1.5, 3.2) - Math.sin(a.angle) * side * 2.2,
            vy: -Math.sin(a.angle) * rnd(1.5, 3.2) + Math.cos(a.angle) * side * 2.2,
            life: 120, owner: a
        };
        flares.push(f);
        spawned.push(f);
    }
    // Reliably spoof incoming missiles within flare defense envelope
    missiles.forEach(m => {
        if (m.target === a && dist(m, a) < 360) {
            m.target = spawned[Math.floor(Math.random() * spawned.length)];
        }
    });
    if (a === player) {
        floatTexts.push({ x: player.x, y: player.y - 26, text: 'FLARES OUT', life: 36, color: '#fef08a' });
    }
}

function updatePlayer() {
    const s = AIRFRAMES[player.type];
    let steer = (keys.ArrowLeft || keys.a ? -1 : 0) + (keys.ArrowRight || keys.d ? 1 : 0);
    if (touch.stick) steer = clamp(touch.dx / 45, -1, 1);

    if (keys.ArrowUp || keys.w) player.throttle = clamp(player.throttle + .024, .18, 1);
    if (keys.ArrowDown || keys.s) player.throttle = clamp(player.throttle - .024, .18, 1);

    const wantsAb = !!keys.Shift && player.boost > 2;
    if (wantsAb) {
        player.boost = Math.max(0, player.boost - .65);
        player.throttle = Math.max(player.throttle, .85);
    } else {
        player.boost = Math.min(100, player.boost + .32);
    }
    ui.afterburner = wantsAb;

    const targetSpeed = wantsAb ? s.speed * 1.3 : s.speed * (.34 + .66 * player.throttle);
    player.speed += (targetSpeed - player.speed) * .075;

    const turn = s.turn * (1.22 - (player.speed / s.speed) * .32);
    player.angle += steer * turn;
    player.bank += (steer - player.bank) * .18;

    const dx = Math.cos(player.angle) * player.speed, dy = Math.sin(player.angle) * player.speed;
    player.x = clamp(player.x + dx, 40, WORLD - 40);
    player.y = clamp(player.y + dy, 40, WORLD - 40);
    distanceTravelled += Math.hypot(dx, dy);

    // High-G wingtip condensation vortices
    if (Math.abs(steer) > .65 && player.speed > s.speed * .58 && frame % 2 === 0) {
        const span = player.type === 'su27' ? 23 : player.type === 'mig29' ? 19 : 17;
        [-span, span].forEach(wy => {
            const wx = player.x - Math.cos(player.angle) * 10 - Math.sin(player.angle) * wy;
            const wyPos = player.y - Math.sin(player.angle) * 10 + Math.cos(player.angle) * wy;
            particles.push({ x: wx, y: wyPos, px: wx - dx * .8, py: wyPos - dy * .8, vx: 0, vy: 0, life: 28, max: 28, color: 'rgba(232,247,255,.72)', size: 1.7 });
        });
    }

    if (keys[' '] || touch.cannon) shoot(player);

    // Friendly Airfield RTB: fly over home runway to repair hull & rearm faster
    const overHome = dist(player, friendlyAirfield) < 165;
    ui.rtbActive = overHome && (player.hp < player.maxHp || player.missiles < s.missiles || player.flares < s.flares);
    if (overHome) {
        if (player.hp < player.maxHp) player.hp = Math.min(player.maxHp, player.hp + .55);
        player.boost = Math.min(100, player.boost + 1.2);
        player.missileRegen += 3;
        player.flareRegen += 3;
    }

    player.flareRegen++;
    if (player.flareRegen >= 260) {
        player.flareRegen = 0;
        if (player.flares < s.flares) { player.flares++; Sound.pickup(); }
    }

    if (player.missiles < s.missiles) {
        player.missileRegen++;
        if (player.missileRegen >= missileRegenInterval()) {
            player.missileRegen = 0;
            player.missiles++;
            tone(620, .1, 'sine', .05, 940);
        }
    } else player.missileRegen = 0;

    [player, ...enemies].forEach(a => {
        a.fire = Math.max(0, a.fire - 1); a.missile = Math.max(0, a.missile - 1); a.flare = Math.max(0, a.flare - 1);
    });
}

function updateEnemies() {
    enemies.forEach(e => {
        if (e.dead) return;
        const s = AIRFRAMES[e.type];
        const d = dist(e, player);
        const angleToPlayer = Math.atan2(player.y - e.y, player.x - e.x);
        const alignedToPlayer = Math.abs(angleDiff(angleToPlayer, e.angle));

        if (!e.tracking && d < 2200) e.tracking = true;
        else if (e.tracking && d > 2700) { e.tracking = false; e.wanderAngle = angleToPlayer; }

        // Prevent frustrating head-on ramming: break off into an evasive pass when too close
        if (e.evadeTimer > 0) {
            e.evadeTimer--;
        } else if (d < 175 && alignedToPlayer < .75) {
            e.evadeTimer = 46;
            e.evadeDir = angleDiff(angleToPlayer, e.angle) >= 0 ? -1 : 1;
        }

        let desiredAngle;
        if (e.evadeTimer > 0) {
            desiredAngle = angleToPlayer + e.evadeDir * 1.95;
        } else if (e.tracking) {
            const lead = clamp(d / (e.speed + 12), 6, 38);
            desiredAngle = Math.atan2((player.y + Math.sin(player.angle) * player.speed * lead) - e.y, (player.x + Math.cos(player.angle) * player.speed * lead) - e.x);
        } else {
            desiredAngle = (e.x < 450 || e.x > WORLD - 450 || e.y < 450 || e.y > WORLD - 450)
                ? Math.atan2(WORLD / 2 - e.y, WORLD / 2 - e.x)
                : e.wanderAngle;
        }

        const prevAngle = e.angle;
        const maxTurn = s.turn * (.66 + wave * .022);
        e.angle = turnToward(e.angle, desiredAngle, maxTurn);
        const turnDelta = clamp(angleDiff(e.angle, prevAngle) / Math.max(.001, maxTurn), -1, 1);
        e.bank += (turnDelta - e.bank) * .16;

        e.speed += (s.speed * (.52 + Math.min(.22, wave * .02)) - e.speed) * .03;
        e.x = clamp(e.x + Math.cos(e.angle) * e.speed, 30, WORLD - 30);
        e.y = clamp(e.y + Math.sin(e.angle) * e.speed, 30, WORLD - 30);

        if (e.tracking && e.evadeTimer <= 0) {
            if (d < 680 && d > 140 && alignedToPlayer < .14 && frame % (e.ace ? 1 : 2) === 0) shoot(e);
            if (e.missile <= 0 && d < 980 && d > 260 && alignedToPlayer < .26 && Math.random() < .006 + wave * .0007) launch(e, player);
        }

        const incoming = missiles.find(m => !m.enemy && m.target === e && dist(m, e) < 280);
        if (incoming && wave >= 3 && e.flares > 0 && Math.random() < .04) deployFlares(e);

        if (dist(e, player) < e.r + player.r - 4) {
            damage(e, 24 + player.speed * 2, 'cannon');
            damage(player, 12 + e.speed * 1.4);
            e.evadeTimer = 50;
            e.angle += Math.PI * .75;
        }
    });
    enemies = enemies.filter(e => !e.dead);
}

function updateWeapons() {
    bullets.forEach(b => {
        b.x += b.vx; b.y += b.vy; b.life--;
        const targets = b.enemy ? [player] : [...enemies, ...bases];
        for (const t of targets) {
            const isBase = bases.includes(t);
            if (!t.dead && dist(b, t) < t.r + (isBase ? 20 : 6)) {
                damage(t, b.enemy ? 4.5 + wave * .3 : (isBase ? 16 : 11), 'cannon');
                b.life = 0; break;
            }
        }
    });
    bullets = bullets.filter(b => b.life > 0 && b.x > 0 && b.x < WORLD && b.y > 0 && b.y < WORLD);

    missiles.forEach(m => {
        m.px = m.x; m.py = m.y; m.life--;
        if (m.target && (m.target.dead || (m.target.owner && m.target.life <= 0))) m.target = null;

        if (m.target) {
            const decoy = flares.filter(f => f.owner === m.target && dist(f, m) < 300);
            if (decoy.length && Math.random() < .42) m.target = decoy[Math.floor(Math.random() * decoy.length)];
        }

        const pool = m.enemy ? [player, ...enemies.filter(e => e !== m.owner && !e.dead)] : [...enemies.filter(e => !e.dead), ...bases.filter(b => !b.dead)];
        const crossed = pool.find(t => !t.dead && t !== m.target && dist(m, t) < 42);
        if (crossed && (!m.target || !bases.includes(m.target))) m.target = crossed;

        if (!m.target) {
            let best = null, bd = 460;
            pool.forEach(t => { if (!t.dead) { const d = dist(m, t); if (d < bd) { best = t; bd = d; } } });
            m.target = best;
        }

        if (m.target) m.angle = turnToward(m.angle, Math.atan2(m.target.y - m.y, m.target.x - m.x), m.enemy ? .048 : .064);

        m.speed = Math.min(m.enemy ? 11.4 : 13.8, m.speed + .12);
        m.x += Math.cos(m.angle) * m.speed; m.y += Math.sin(m.angle) * m.speed;

        m.trail.unshift({ x: m.x - Math.cos(m.angle) * 8, y: m.y - Math.sin(m.angle) * 8 });
        if (m.trail.length > (m.enemy ? 12 : 16)) m.trail.pop();

        particles.push({ x: m.x - Math.cos(m.angle) * 9, y: m.y - Math.sin(m.angle) * 9, px: m.px, py: m.py, vx: rnd(-.25, .25), vy: rnd(-.25, .25), life: m.enemy ? 14 : 11, max: m.enemy ? 14 : 11, color: m.enemy ? '#ffb347' : '#fff6d8', size: m.enemy ? 4 : 3.2 });
        if (frame % 2 === 0) particles.push({ x: m.x - Math.cos(m.angle) * 14, y: m.y - Math.sin(m.angle) * 14, px: m.x, py: m.y, vx: rnd(-.5, .5) - Math.cos(m.angle) * .8, vy: rnd(-.5, .5) - Math.sin(m.angle) * .8, life: rnd(28, 46), max: 46, color: m.enemy ? 'rgba(120,118,116,.55)' : 'rgba(224,228,230,.5)', size: rnd(3.5, 6), soft: true, grow: m.enemy ? .16 : .22 });

        if (m.target && dist(m, m.target) < (m.target.r || 6) + 10) {
            if (m.target.owner !== undefined) { m.life = 0; explode(m.x, m.y, .55); Sound.boom(.5); }
            else {
                const isBase = bases.includes(m.target);
                damage(m.target, m.enemy ? 28 + wave * 2 : (isBase ? 125 : 95), 'missile');
                m.life = 0; if (motionOn()) shake = 8;
                if (!m.target.dead) explode(m.x, m.y, m.enemy ? 1 : 1.25);
            }
        }
    });
    missiles = missiles.filter(m => m.life > 0 && m.x > 0 && m.x < WORLD && m.y > 0 && m.y < WORLD);

    flares.forEach(f => { f.x += f.vx; f.y += f.vy; f.vx *= .97; f.vy *= .97; f.life--; if (f.life <= 0) f.dead = true; });
    flares = flares.filter(f => f.life > 0);
}

function updateWorld() {
    missionTime += 1 / 60;
    comboTimer = Math.max(0, comboTimer - 1);
    if (!comboTimer && combo > 0) combo = 0;
    ui.radarSweep = (ui.radarSweep + .035) % TAU;
    ui.hitPulse = Math.max(0, ui.hitPulse - 1);
    bases.forEach(b => {
        if (b.dead) return;
        b.spawn--;
        if (b.spawn <= 0) { spawnEnemy(b); b.spawn = Math.max(180, 440 - wave * 18) + rnd(0, 140); }
    });
    bases = bases.filter(b => !b.dead);

    // Only reinforce while active enemy bases remain (Wave 1 is a clean 3-fighter skirmish)
    if (bases.length > 0) {
        spawnTimer--;
        if (spawnTimer <= 0) {
            spawnEnemy(bases[Math.floor(Math.random() * bases.length)]);
            spawnTimer = Math.max(180, 520 - wave * 22) + rnd(0, 160);
        }
    }
    
    crates.forEach(c => {
        c.life--;
        if (dist(c, player) < 38) {
            const s = AIRFRAMES[player.type];
            player.missiles = Math.min(s.missiles, player.missiles + 3);
            player.flares = Math.min(s.flares, player.flares + 4);
            player.hp = Math.min(player.maxHp, player.hp + 45);
            c.life = 0; Sound.pickup(); banner = 'RESUPPLIED'; bannerTimer = 90;
            floatTexts.push({ x: player.x, y: player.y, text: `ARMED`, life: 60, color: '#34d399' });
        }
    });
    crates = crates.filter(c => c.life > 0);
    
    particles.forEach(p => { p.px = p.x; p.py = p.y; p.x += p.vx; p.y += p.vy; p.vx *= .97; p.vy *= .97; p.life--; if (p.grow) p.size += p.grow; });
    particles = particles.filter(p => p.life > 0);
    
    explosions.forEach(e => { e.r += (e.maxR - e.r) * .2; e.life--; });
    explosions = explosions.filter(e => e.life > 0);
    decals.forEach(d => d.life--);
    decals = decals.filter(d => d.life > 0);
    
    floatTexts.forEach(t => t.life--);
    floatTexts = floatTexts.filter(t => t.life > 0);
    
    const inbound = missiles.filter(m => m.enemy && m.target === player);
    if (inbound.length && frame - warningTick > Math.max(14, 45 - Math.min(...inbound.map(m => dist(m, player))) / 25)) { Sound.warning(); warningTick = frame; }
    
    radarSpike = enemies.some(e => !e.dead && dist(e, player) < 760 && Math.abs(angleDiff(Math.atan2(player.y - e.y, player.x - e.x), e.angle)) < .11);
    if (radarSpike && frame - radarTick > 110) { tone(640, .06, 'sine', .03, 520); radarTick = frame; }
    
    if (player.hp <= 0) {
        state = 'gameover';
        saveBest();
        Sound.boom(.55);
        if (mpIsActive()) {
            const me = mpJet.players[mpJet.localId];
            if (me) {
                me.score = score;
                me.kills = kills;
                me.wave = wave;
                me.alive = false;
            }
            CGMP.send('dead', { score, kills, wave });
            mpJetRefreshHud();
            mpJetCheckEnd();
        }
    }
    
    if (!bases.length && !enemies.length && !waveTimer) {
        score += 300 * wave; saveBest(); waveTimer = 180; banner = `WAVE ${wave} CLEAR  +${300 * wave}`; bannerTimer = 180; Sound.wave();
    }
    
    if (waveTimer > 0 && !--waveTimer) { wave++; beginWave(); }

    if (mpIsActive() && state === 'playing') {
        const me = mpJet.players[mpJet.localId];
        if (me) {
            me.x = player.x; me.y = player.y; me.angle = player.angle; me.bank = player.bank;
            me.score = score; me.kills = kills; me.wave = wave; me.alive = true;
        }
        if (frame % 4 === 0) {
            CGMP.send('ghost', {
                x: Math.round(player.x),
                y: Math.round(player.y),
                angle: Math.round(player.angle * 100) / 100,
                bank: Math.round(player.bank * 100) / 100,
                type: player.type,
                score,
                kills,
                wave,
                alive: true
            });
            mpJetRefreshHud();
        }
        if (mpJet.mode === 'coop' && !mpJet.ended) {
            const total = mpJetTeamScore();
            if (total >= mpJet.coopTarget) {
                mpJet.ended = true;
                state = 'gameover';
                CGMP.send('coop_win', { total });
                mpJetShowCoopResult(true, total);
            }
        }
    }
}

function update() {
    if (state !== 'playing' || paused) return;
    frame++;
    updatePlayer(); updateEnemies(); updateWeapons(); updateWorld();
    
    bannerTimer = Math.max(0, bannerTimer - 1);
    damageFlash = Math.max(0, damageFlash - 1);
    shake *= .88;
    
    const vw = W / cam.zoom, vh = H / cam.zoom;
    cam.x += (player.x - vw / 2 - cam.x) * .1; cam.y += (player.y - vh / 2 - cam.y) * .1;
    cam.x = clamp(cam.x, 0, Math.max(0, WORLD - vw)); cam.y = clamp(cam.y, 0, Math.max(0, WORLD - vh));
    
    const maxSpeed = AIRFRAMES[player.type].speed;
    const targetZoom = clamp(1.08 - (player.speed / maxSpeed) * .36, .72, 1.08);
    cam.zoom += (targetZoom - cam.zoom) * .04;
    
    const lock = acquireTarget(player, false);
    if (lock && !lastLock) Sound.lock();
    if (!lock && lastLock) Sound.broken();
    lastLock = lock;
}

function visible(o, pad = 100) {
    const vw = W / cam.zoom, vh = H / cam.zoom;
    return o.x > cam.x - pad && o.x < cam.x + vw + pad && o.y > cam.y - pad && o.y < cam.y + vh + pad;
}

function drawTerrain() {
    const vw = W / cam.zoom, vh = H / cam.zoom;
    const bg = ctx.createLinearGradient(cam.x, cam.y, cam.x, cam.y + vh);
    bg.addColorStop(0, '#557246'); bg.addColorStop(.5, '#68844c'); bg.addColorStop(1, '#3e593c');
    ctx.fillStyle = bg;
    ctx.fillRect(cam.x - 20, cam.y - 20, vw + 40, vh + 40);

    // Subtle elevation contour grid
    const grid = 220;
    ctx.strokeStyle = 'rgba(32,54,28,.13)'; ctx.lineWidth = 1;
    for (let x = Math.floor(cam.x / grid) * grid; x < cam.x + vw; x += grid) { ctx.beginPath(); ctx.moveTo(x, cam.y); ctx.lineTo(x, cam.y + vh); ctx.stroke(); }
    for (let y = Math.floor(cam.y / grid) * grid; y < cam.y + vh; y += grid) { ctx.beginPath(); ctx.moveTo(cam.x, y); ctx.lineTo(cam.x + vw, y); ctx.stroke(); }

    // 1. Farmlands & inland lakes
    terrain.filter(t => (t.type === 'field' || t.type === 'lake') && visible(t, 750)).forEach(t => {
        ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(t.rot);
        if (t.type === 'field') {
            ctx.fillStyle = t.c; ctx.globalAlpha = .68;
            ctx.fillRect(-t.w / 2, -t.h / 2, t.w, t.h);
            if (t.stripes) {
                ctx.fillStyle = 'rgba(255,255,255,.06)';
                for (let sx = -t.w / 2; sx < t.w / 2; sx += 36) ctx.fillRect(sx, -t.h / 2, 16, t.h);
            }
            ctx.strokeStyle = 'rgba(42,60,30,.45)'; ctx.lineWidth = 4;
            ctx.strokeRect(-t.w / 2, -t.h / 2, t.w, t.h);
            ctx.globalAlpha = 1;
        } else {
            ctx.fillStyle = '#c8b88a';
            ctx.beginPath(); ctx.ellipse(0, 0, t.w / 2 + 12, t.h / 2 + 12, 0, 0, TAU); ctx.fill();
            const g = ctx.createRadialGradient(0, 0, 15, 0, 0, t.w / 2);
            g.addColorStop(0, '#36b5d8'); g.addColorStop(.65, '#1979a3'); g.addColorStop(1, '#105475');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.ellipse(0, 0, t.w / 2, t.h / 2, 0, 0, TAU); ctx.fill();
        }
        ctx.restore();
    });

    // 2. Winding river (sandbank -> shallow -> deep channel)
    if (mapRiver.length > 1) {
        const strokeRiver = (color, width) => {
            ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
            ctx.beginPath();
            mapRiver.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
            ctx.stroke();
        };
        strokeRiver('#b8aa7c', 74);
        strokeRiver('#2895ba', 54);
        strokeRiver('#16688c', 30);
    }

    // 3. Western coastline & ocean bay
    if (cam.x < 1050 && mapCoast.length > 1) {
        ctx.save();
        // Sandy beach & shallow surf
        ctx.beginPath(); ctx.moveTo(-200, -100);
        mapCoast.forEach(p => ctx.lineTo(p.x + 28, p.y));
        ctx.lineTo(-200, WORLD + 100); ctx.closePath();
        ctx.fillStyle = '#cbb887'; ctx.fill();

        ctx.beginPath(); ctx.moveTo(-200, -100);
        mapCoast.forEach(p => ctx.lineTo(p.x + 8, p.y));
        ctx.lineTo(-200, WORLD + 100); ctx.closePath();
        ctx.fillStyle = '#3ab6cf'; ctx.fill();

        const seaGrad = ctx.createLinearGradient(0, 0, 900, 0);
        seaGrad.addColorStop(0, '#0b3d5c'); seaGrad.addColorStop(.75, '#136088'); seaGrad.addColorStop(1, '#228eb0');
        ctx.beginPath(); ctx.moveTo(-200, -100);
        mapCoast.forEach(p => ctx.lineTo(p.x - 16, p.y));
        ctx.lineTo(-200, WORLD + 100); ctx.closePath();
        ctx.fillStyle = seaGrad; ctx.fill();

        // Coastal islands
        mapIslands.filter(isl => visible(isl, 240)).forEach(isl => {
            ctx.save(); ctx.translate(isl.x, isl.y); ctx.rotate(isl.rot);
            ctx.fillStyle = '#cbb887'; ctx.beginPath(); ctx.ellipse(0, 0, isl.rx + 12, isl.ry + 12, 0, 0, TAU); ctx.fill();
            ctx.fillStyle = '#4e7344'; ctx.beginPath(); ctx.ellipse(0, 0, isl.rx, isl.ry, 0, 0, TAU); ctx.fill();
            ctx.restore();
        });
        ctx.restore();
    }

    // 4. Connected highway/road network
    if (mapRoads.length) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(58, 52, 46, .52)'; ctx.lineWidth = 14;
        mapRoads.forEach(r => {
            ctx.beginPath(); ctx.moveTo(r.x1, r.y1); ctx.quadraticCurveTo(r.cx, r.cy, r.x2, r.y2); ctx.stroke();
        });
        ctx.strokeStyle = 'rgba(220, 210, 182, .35)'; ctx.lineWidth = 2; ctx.setLineDash([14, 16]);
        mapRoads.forEach(r => {
            ctx.beginPath(); ctx.moveTo(r.x1, r.y1); ctx.quadraticCurveTo(r.cx, r.cy, r.x2, r.y2); ctx.stroke();
        });
        ctx.setLineDash([]);
        ctx.restore();
    }

    // 5. Forests, Towns/Cities, and Alpine Mountain Ridges
    terrain.filter(t => (t.type === 'forest' || t.type === 'town' || t.type === 'city' || t.type === 'mountain') && visible(t, 500)).forEach(t => {
        ctx.save(); ctx.translate(t.x, t.y);
        if (t.type === 'forest') {
            const greens = ['#27472c', '#315734', '#1f3b25'];
            t.trees.forEach(tr => {
                ctx.fillStyle = 'rgba(10,18,12,.28)';
                ctx.beginPath(); ctx.arc(tr.ox + 5, tr.oy + 6, tr.r, 0, TAU); ctx.fill();
                ctx.fillStyle = greens[tr.shade];
                ctx.beginPath(); ctx.arc(tr.ox, tr.oy, tr.r, 0, TAU); ctx.fill();
                ctx.fillStyle = 'rgba(160,210,130,.12)';
                ctx.beginPath(); ctx.arc(tr.ox - tr.r * .25, tr.oy - tr.r * .25, tr.r * .45, 0, TAU); ctx.fill();
            });
        } else if (t.type === 'mountain') {
            t.peaks.forEach(pk => {
                const { ox: x, oy: y, r } = pk;
                // Ground shadow
                ctx.fillStyle = 'rgba(15, 22, 18, .28)';
                ctx.beginPath(); ctx.moveTo(x - r * .9, y + r * .9); ctx.lineTo(x + r * .25, y - r * .85); ctx.lineTo(x + r * 1.25, y + r * .95); ctx.closePath(); ctx.fill();
                // Lit west slope
                ctx.fillStyle = '#6f7868';
                ctx.beginPath(); ctx.moveTo(x - r, y + r * .85); ctx.lineTo(x, y - r); ctx.lineTo(x + r * .12, y + r * .85); ctx.closePath(); ctx.fill();
                // Shaded east slope
                ctx.fillStyle = '#474f43';
                ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y + r * .85); ctx.lineTo(x + r * .12, y + r * .85); ctx.closePath(); ctx.fill();
                // Snowcap
                ctx.fillStyle = '#e5ece8';
                ctx.beginPath(); ctx.moveTo(x - r * .34, y - r * .32); ctx.lineTo(x, y - r); ctx.lineTo(x + r * .34, y - r * .32); ctx.lineTo(x, y - r * .46); ctx.closePath(); ctx.fill();
            });
        } else {
            ctx.rotate(t.rot);
            ctx.fillStyle = 'rgba(92, 88, 78, .78)';
            ctx.fillRect(-t.w / 2, -t.h / 2, t.w, t.h);
            ctx.strokeStyle = '#c9be9f'; ctx.lineWidth = 7;
            ctx.beginPath(); ctx.moveTo(-t.w / 2, 0); ctx.lineTo(t.w / 2, 0); ctx.moveTo(0, -t.h / 2); ctx.lineTo(0, t.h / 2); ctx.stroke();
            for (let x = -t.w / 2 + 12; x < t.w / 2 - 10; x += 26) {
                for (let y = -t.h / 2 + 12; y < t.h / 2 - 10; y += 26) {
                    if (Math.abs(x) < 12 || Math.abs(y) < 12) continue;
                    const bw = t.type === 'city' ? 17 : 12, bh = t.type === 'city' ? 16 : 11;
                    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x + 3, y + 3, bw, bh);
                    ctx.fillStyle = (Math.abs(x + y) % 3 === 0) ? '#c97259' : (Math.abs(x * y) % 2 === 0 ? '#d8c28c' : '#9aa5ad');
                    ctx.fillRect(x, y, bw, bh);
                }
            }
        }
        ctx.restore();
    });
}

// Parallax volumetric clouds with subtle ground shadows
function drawClouds() {
    ctx.save();
    ctx.translate(-cam.x * 0.12, -cam.y * 0.12);
    const minX = cam.x * 0.88 - 420, maxX = cam.x * 0.88 + W / cam.zoom + 420;
    const minY = cam.y * 0.88 - 420, maxY = cam.y * 0.88 + H / cam.zoom + 420;
    clouds.forEach(c => {
        if (c.x > minX && c.x < maxX && c.y > minY && c.y < maxY) {
            // Soft ground shadow
            ctx.fillStyle = `rgba(12, 24, 18, ${c.op * .45})`;
            c.puffs.forEach(p => {
                ctx.beginPath(); ctx.arc(c.x + p.ox + 36, c.y + p.oy + 42, p.r, 0, TAU); ctx.fill();
            });
            // Cloud body
            ctx.fillStyle = `rgba(244, 250, 255, ${c.op})`;
            c.puffs.forEach(p => {
                ctx.beginPath(); ctx.arc(c.x + p.ox, c.y + p.oy, p.r, 0, TAU); ctx.fill();
            });
        }
    });
    ctx.restore();
}

function jetPath(type) {
    ctx.beginPath();
    if (type === 'f16') {
        // F-16C Fighting Falcon: slender radome, smooth strakes, cropped delta wings, single-engine tail
        ctx.moveTo(33, 0);
        ctx.lineTo(24, -2.0);
        ctx.lineTo(14, -3.2);
        ctx.lineTo(6, -4.8);
        ctx.lineTo(-4, -17.5);
        ctx.lineTo(-10.5, -17.5);
        ctx.lineTo(-11.5, -5.2);
        ctx.lineTo(-18, -4.4);
        ctx.lineTo(-25.5, -11.8);
        ctx.lineTo(-29.5, -10.8);
        ctx.lineTo(-26, -3.5);
        ctx.lineTo(-29, -2.6);
        ctx.lineTo(-29, 2.6);
        ctx.lineTo(-26, 3.5);
        ctx.lineTo(-29.5, 10.8);
        ctx.lineTo(-25.5, 11.8);
        ctx.lineTo(-18, 4.4);
        ctx.lineTo(-11.5, 5.2);
        ctx.lineTo(-10.5, 17.5);
        ctx.lineTo(-4, 17.5);
        ctx.lineTo(6, 4.8);
        ctx.lineTo(14, 3.2);
        ctx.lineTo(24, 2.0);
        ctx.closePath();
    } else if (type === 'mig29') {
        // MiG-29 Fulcrum: wide curved LERX, swept trapezoidal wings, twin widely-spaced engine booms
        ctx.moveTo(31, 0);
        ctx.lineTo(22, -2.6);
        ctx.lineTo(14, -5.2);
        ctx.lineTo(6, -7.8);
        ctx.lineTo(-5, -19.5);
        ctx.lineTo(-12.5, -18.5);
        ctx.lineTo(-10.5, -7.4);
        ctx.lineTo(-19, -7.2);
        ctx.lineTo(-26, -14.2);
        ctx.lineTo(-30.5, -13.0);
        ctx.lineTo(-26.5, -6.4);
        ctx.lineTo(-28.5, -2.4);
        ctx.lineTo(-24, -1.6);
        ctx.lineTo(-24, 1.6);
        ctx.lineTo(-28.5, 2.4);
        ctx.lineTo(-26.5, 6.4);
        ctx.lineTo(-30.5, 13.0);
        ctx.lineTo(-26, 14.2);
        ctx.lineTo(-19, 7.2);
        ctx.lineTo(-10.5, 7.4);
        ctx.lineTo(-12.5, 18.5);
        ctx.lineTo(-5, 19.5);
        ctx.lineTo(6, 7.8);
        ctx.lineTo(14, 5.2);
        ctx.lineTo(22, 2.6);
        ctx.closePath();
    } else {
        // Su-27 Flanker: long needle nose, sweeping LERX, huge wingspan, twin booms + iconic central tail sting
        ctx.moveTo(38, 0);
        ctx.lineTo(27, -2.1);
        ctx.lineTo(17, -4.6);
        ctx.lineTo(8, -8.5);
        ctx.lineTo(-6, -23.5);
        ctx.lineTo(-14.5, -22.5);
        ctx.lineTo(-12, -9.2);
        ctx.lineTo(-21, -8.6);
        ctx.lineTo(-29, -16.8);
        ctx.lineTo(-33.5, -15.2);
        ctx.lineTo(-29.5, -8.2);
        ctx.lineTo(-30.5, -3.2);
        ctx.lineTo(-25.5, -2.2);
        ctx.lineTo(-34.5, -1.1);
        ctx.lineTo(-36, 0);
        ctx.lineTo(-34.5, 1.1);
        ctx.lineTo(-25.5, 2.2);
        ctx.lineTo(-30.5, 3.2);
        ctx.lineTo(-29.5, 8.2);
        ctx.lineTo(-33.5, 15.2);
        ctx.lineTo(-29, 16.8);
        ctx.lineTo(-21, 8.6);
        ctx.lineTo(-12, 9.2);
        ctx.lineTo(-14.5, 22.5);
        ctx.lineTo(-6, 23.5);
        ctx.lineTo(8, 8.5);
        ctx.lineTo(17, 4.6);
        ctx.lineTo(27, 2.1);
        ctx.closePath();
    }
}

function drawAfterburnerPlume(nx, ny, width, length, hot) {
    ctx.save();
    ctx.shadowColor = hot ? '#ff6b21' : '#38bdf8';
    ctx.shadowBlur = hot ? 14 : 9;
    // Outer plume
    ctx.fillStyle = hot ? 'rgba(255, 138, 43, .92)' : 'rgba(96, 210, 255, .85)';
    ctx.beginPath();
    ctx.moveTo(nx, ny - width);
    ctx.lineTo(nx - length, ny);
    ctx.lineTo(nx, ny + width);
    ctx.closePath();
    ctx.fill();
    // Inner hot core
    ctx.shadowBlur = 0;
    ctx.fillStyle = hot ? '#fff7d1' : '#e0f7ff';
    ctx.beginPath();
    ctx.moveTo(nx, ny - width * .52);
    ctx.lineTo(nx - length * .58, ny);
    ctx.lineTo(nx, ny + width * .52);
    ctx.closePath();
    ctx.fill();
    // Mach shock diamonds on afterburner
    if (hot && length > 14) {
        ctx.fillStyle = 'rgba(255,255,255,.85)';
        for (let i = 1; i <= 2; i++) {
            const dx = nx - length * (0.24 * i);
            ctx.beginPath();
            ctx.moveTo(dx + 2.4, ny); ctx.lineTo(dx, ny - 1.5); ctx.lineTo(dx - 2.4, ny); ctx.lineTo(dx, ny + 1.5);
            ctx.closePath(); ctx.fill();
        }
    }
    ctx.restore();
}

function drawJet(a, scale = 1, preview = false) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.angle);
    const bank = clamp(a.bank || 0, -1, 1);
    const bankCompression = 1 - Math.abs(bank) * .16;
    ctx.scale(scale, scale * bankCompression);

    const enemy = a.enemy;
    const liv = AIRFRAMES[a.type].livery;
    const baseColor = enemy ? (a.type === 'su27' ? '#5e6b73' : a.type === 'mig29' ? '#6d7861' : '#857e63') : liv.base;
    const darkColor = enemy ? (a.type === 'su27' ? '#3d474e' : a.type === 'mig29' ? '#495240' : '#5c5642') : liv.dark;
    const camoColor = enemy ? (a.type === 'su27' ? '#4c5961' : a.type === 'mig29' ? '#5b6650' : '#706a52') : liv.camo;
    const radomeColor = enemy ? '#343b3e' : liv.radome;
    const trimColor = enemy ? '#e7dec8' : liv.trim;

    // Ground drop shadow
    ctx.shadowColor = 'rgba(0,0,0,.48)';
    ctx.shadowBlur = preview ? 12 : 9;
    ctx.shadowOffsetX = -3;
    ctx.shadowOffsetY = preview ? 8 : 10;
    jetPath(a.type);
    ctx.fillStyle = baseColor;
    ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;

    // Clipped tactical camo, radome, banking shading & fuselage spine
    ctx.save();
    jetPath(a.type);
    ctx.clip();

    // Camouflage / splinter patches
    ctx.fillStyle = camoColor;
    if (a.type === 'su27') {
        ctx.beginPath(); ctx.moveTo(14, -18); ctx.lineTo(-4, -24); ctx.lineTo(-10, -4); ctx.lineTo(8, 2); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-2, 4); ctx.lineTo(-16, 24); ctx.lineTo(-28, 12); ctx.lineTo(-12, -2); ctx.closePath(); ctx.fill();
    } else if (a.type === 'mig29') {
        ctx.beginPath(); ctx.moveTo(12, -14); ctx.lineTo(-6, -20); ctx.lineTo(-14, -2); ctx.lineTo(2, 4); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-4, 6); ctx.lineTo(-18, 18); ctx.lineTo(-26, 8); ctx.lineTo(-12, -3); ctx.closePath(); ctx.fill();
    } else {
        // F-16 two-tone Ghost Gray aft/wing shading
        ctx.fillRect(-32, -20, 38, 40);
    }

    // Dynamic banking light/shadow across wings
    const shadeY = bank >= 0 ? 1 : -40;
    ctx.fillStyle = `rgba(0,0,0,${0.16 + Math.abs(bank) * 0.16})`;
    ctx.fillRect(-40, shadeY, 82, 40);
    ctx.fillStyle = `rgba(255,255,255,${0.12 + Math.abs(bank) * 0.12})`;
    ctx.fillRect(-40, bank >= 0 ? -40 : 1, 82, 39);

    // Nose radome cone
    const radomeX = a.type === 'su27' ? 24 : a.type === 'mig29' ? 20 : 22;
    ctx.fillStyle = radomeColor;
    ctx.fillRect(radomeX, -8, 18, 16);
    ctx.strokeStyle = 'rgba(0,0,0,.35)';
    ctx.lineWidth = .8;
    ctx.beginPath(); ctx.moveTo(radomeX, -6); ctx.lineTo(radomeX, 6); ctx.stroke();

    // Central fuselage spine highlight
    ctx.fillStyle = 'rgba(255,255,255,.22)';
    ctx.fillRect(-24, -1.6, 44, 3.2);

    // Twin engine nacelle booms (MiG-29 & Su-27)
    if (a.type !== 'f16') {
        const ny = a.type === 'su27' ? 5.4 : 4.4;
        const nLen = a.type === 'su27' ? 25 : 22;
        ctx.fillStyle = darkColor;
        ctx.fillRect(-31, -ny - 2.2, nLen, 4.4);
        ctx.fillRect(-31, ny - 2.2, nLen, 4.4);
        ctx.fillStyle = 'rgba(255,255,255,.14)';
        ctx.fillRect(-29, -ny - 1.2, nLen - 3, 1.4);
        ctx.fillRect(-29, ny - 1.2, nLen - 3, 1.4);
    }
    ctx.restore();

    // Crisp outer silhouette edge
    ctx.strokeStyle = trimColor;
    ctx.lineWidth = 1.05;
    jetPath(a.type);
    ctx.stroke();

    // Panel lines & control surfaces (ailerons / flaps)
    ctx.strokeStyle = 'rgba(15,23,30,.32)';
    ctx.lineWidth = .75;
    ctx.beginPath();
    if (a.type === 'f16') {
        ctx.moveTo(-8, -5); ctx.lineTo(-10, -17);
        ctx.moveTo(-8, 5); ctx.lineTo(-10, 17);
        ctx.moveTo(-24, -4); ctx.lineTo(-28, -11);
        ctx.moveTo(-24, 4); ctx.lineTo(-28, 11);
    } else if (a.type === 'mig29') {
        ctx.moveTo(-9, -7); ctx.lineTo(-12, -18);
        ctx.moveTo(-9, 7); ctx.lineTo(-12, 18);
        ctx.moveTo(4, -6.5); ctx.lineTo(-10, -7);
        ctx.moveTo(4, 6.5); ctx.lineTo(-10, 7);
    } else {
        ctx.moveTo(-10, -9); ctx.lineTo(-14, -22);
        ctx.moveTo(-10, 9); ctx.lineTo(-14, 22);
        ctx.moveTo(6, -7.5); ctx.lineTo(-12, -9);
        ctx.moveTo(6, 7.5); ctx.lineTo(-12, 9);
    }
    ctx.stroke();

    // Wingtip missile rails / ECM pods (signature F-16 AIM-9 & Su-27 Sorbitsiya pods)
    if (a.type === 'f16') {
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(-11.5, -18.5, 11, 1.5);
        ctx.fillRect(-11.5, 17.0, 11, 1.5);
        ctx.fillStyle = '#334155';
        ctx.fillRect(-1.5, -18.5, 2.2, 1.5);
        ctx.fillRect(-1.5, 17.0, 2.2, 1.5);
    } else if (a.type === 'su27') {
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(-15.5, -24.4, 12.5, 1.8);
        ctx.fillRect(-15.5, 22.6, 12.5, 1.8);
    }

    // Underwing ordnance pylons & missiles
    const py = a.type === 'su27' ? 14.5 : a.type === 'mig29' ? 12.5 : 10.5;
    const pl = a.type === 'su27' ? 10.5 : 8.5;
    ctx.fillStyle = '#e5eef2';
    ctx.fillRect(-9, -py - 1.2, pl, 1.4);
    ctx.fillRect(-9, py - .2, pl, 1.4);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-9 + pl - 2.2, -py - 1.2, 2.2, 1.4);
    ctx.fillRect(-9 + pl - 2.2, py - .2, 2.2, 1.4);

    // Cockpit canopy + forward IRST sensor on MiG-29 & Su-27
    const cx = a.type === 'su27' ? 14.5 : a.type === 'mig29' ? 12 : 12.5;
    const crx = a.type === 'su27' ? 8.2 : 7.2;
    const cry = a.type === 'f16' ? 2.8 : 2.9;
    const cg = ctx.createLinearGradient(cx - crx, -cry, cx + crx, cry);
    cg.addColorStop(0, liv.canopy[0]);
    cg.addColorStop(1, liv.canopy[1]);
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.ellipse(cx, 0, crx, cry, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(10,20,28,.85)'; ctx.lineWidth = .85; ctx.stroke();
    // Canopy specular glint
    ctx.fillStyle = 'rgba(255,255,255,.45)';
    ctx.beginPath(); ctx.ellipse(cx + 1.5, -cry * .35, crx * .42, cry * .22, 0, 0, TAU); ctx.fill();
    if (a.type !== 'f16') {
        // Canopy bow frame + IRST optical ball
        ctx.strokeStyle = darkColor; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(cx + 2.5, -cry); ctx.lineTo(cx + 2.5, cry); ctx.stroke();
        ctx.fillStyle = '#1e293b';
        ctx.beginPath(); ctx.arc(cx + crx + 1.8, -0.6, 1.1, 0, TAU); ctx.fill();
    }

    // Vertical tail stabilizer(s) with depth shadow
    ctx.fillStyle = darkColor;
    if (a.type === 'f16') {
        // Single centerline vertical fin
        ctx.fillStyle = 'rgba(0,0,0,.28)';
        ctx.fillRect(-26.5, -1.2 + bank * 2.5, 13.5, 2.4);
        ctx.fillStyle = baseColor;
        ctx.strokeStyle = 'rgba(15,23,30,.55)'; ctx.lineWidth = .8;
        ctx.fillRect(-27, -1.0, 13.5, 2.0);
        ctx.strokeRect(-27, -1.0, 13.5, 2.0);
    } else {
        // Twin outward-canted vertical stabilizers (MiG-29 & Su-27)
        const fy = a.type === 'su27' ? 6.2 : 5.2;
        const fx = a.type === 'su27' ? -27.5 : -25;
        const fl = a.type === 'su27' ? 12.5 : 11;
        ctx.fillStyle = darkColor;
        ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = .7;
        ctx.fillRect(fx, -fy - 1.1, fl, 2.1); ctx.strokeRect(fx, -fy - 1.1, fl, 2.1);
        ctx.fillRect(fx, fy - 1.0, fl, 2.1); ctx.strokeRect(fx, fy - 1.0, fl, 2.1);
    }

    // Engine exhaust nozzle(s) — single for F-16, twin for MiG-29 & Su-27
    const drawNozzle = (nx, ny, r) => {
        ctx.fillStyle = '#1f262b';
        ctx.fillRect(nx - 4, ny - r, 4.5, r * 2);
        ctx.fillStyle = '#475569';
        ctx.fillRect(nx - 2.6, ny - r * .72, 2.6, r * 1.44);
    };
    const showPlume = preview || a.throttle > .82 || enemy || (a === player && ui.afterburner);
    const isHotAb = (a === player && ui.afterburner) || (preview && a.type === selected);
    const fl = (isHotAb ? 22 : 11) + Math.sin(frame * .75) * 2.6;

    if (a.type === 'f16') {
        drawNozzle(-26.5, 0, 2.8);
        if (showPlume) drawAfterburnerPlume(-30.5, 0, isHotAb ? 3.2 : 2.3, fl, isHotAb);
    } else {
        const ny = a.type === 'su27' ? 5.4 : 4.4;
        const nx = a.type === 'su27' ? -27.5 : -25.5;
        drawNozzle(nx, -ny, 2.3);
        drawNozzle(nx, ny, 2.3);
        if (showPlume) {
            drawAfterburnerPlume(nx - 4, -ny, isHotAb ? 2.6 : 1.9, fl * .92, isHotAb);
            drawAfterburnerPlume(nx - 4, ny, isHotAb ? 2.6 : 1.9, fl * .92, isHotAb);
        }
    }

    // Wing insignia / roundels
    if (enemy) {
        ctx.fillStyle = '#dc2626'; ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = .8;
        const ry = a.type === 'su27' ? 15 : 11.5;
        [[-6, -ry], [-6, ry]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 2.7, 0, TAU); ctx.fill(); ctx.stroke(); });
    } else {
        ctx.fillStyle = AIRFRAMES[a.type].color;
        ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = .7;
        const ry = a.type === 'su27' ? 15 : 11.5;
        [[-5.5, -ry], [-5.5, ry]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 2.2, 0, TAU); ctx.fill(); ctx.stroke(); });
    }

    // Wingtip navigation lights (port red, starboard green)
    if (!preview && frame % 30 < 18) {
        const tipY = a.type === 'su27' ? 23 : a.type === 'mig29' ? 19 : 17.5;
        ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(-9, -tipY, 1.3, 0, TAU); ctx.fill();
        ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.arc(-9, tipY, 1.3, 0, TAU); ctx.fill();
    }

    ctx.restore();

    if (!preview && a.hp < a.maxHp * .45 && frame % 2 === 0) {
        particles.push({ x: a.x - Math.cos(a.angle) * 18, y: a.y - Math.sin(a.angle) * 18, px: a.x, py: a.y, vx: rnd(-.3, .3), vy: rnd(-.3, .3), life: 60, max: 60, color: '#30363a', size: rnd(4, 8) });
    }
}

function drawBase(b) {
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.angle);
    // Perimeter concrete compound
    ctx.fillStyle = 'rgba(72, 78, 76, .75)';
    ctx.fillRect(-108, -42, 216, 118);
    ctx.strokeStyle = 'rgba(239, 68, 68, .45)'; ctx.lineWidth = 2;
    ctx.strokeRect(-108, -42, 216, 118);
    // Asphalt runway + threshold bars + centerline
    ctx.fillStyle = '#333b40'; ctx.fillRect(-100, -18, 200, 36);
    ctx.fillStyle = '#e2decb';
    for (let y = -13; y <= 13; y += 6) { ctx.fillRect(-94, y - 1, 10, 2); ctx.fillRect(84, y - 1, 10, 2); }
    for (let i = -72; i < 74; i += 24) ctx.fillRect(i, -1, 12, 2);
    // Hardened aircraft hangars + fuel tanks
    ctx.fillStyle = '#535f66'; ctx.fillRect(-72, 26, 56, 36); ctx.fillRect(10, 26, 62, 38);
    ctx.fillStyle = '#252e34'; ctx.fillRect(-64, 32, 40, 24); ctx.fillRect(18, 32, 46, 26);
    ctx.fillStyle = '#9f332c'; ctx.fillRect(-72, 26, 56, 5); ctx.fillRect(10, 26, 62, 5);
    // Spinning radar dome on north apron
    ctx.fillStyle = '#3f4a50'; ctx.beginPath(); ctx.arc(-46, -30, 10, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2;
    const ra = frame * .06;
    ctx.beginPath(); ctx.moveTo(-46 - Math.cos(ra) * 7, -30 - Math.sin(ra) * 7); ctx.lineTo(-46 + Math.cos(ra) * 7, -30 + Math.sin(ra) * 7); ctx.stroke();
    // Fuel silos
    ctx.fillStyle = '#b9bcc0';
    [42, 62].forEach(fx => { ctx.beginPath(); ctx.arc(fx, -30, 7, 0, TAU); ctx.fill(); });
    ctx.restore();
    // Smoking damage indicator when below 55% HP
    if (b.hp < b.maxHp * .55 && frame % 4 === 0) {
        particles.push({ x: b.x + rnd(-40, 40), y: b.y + rnd(-20, 20), px: b.x, py: b.y, vx: rnd(-.4, .4), vy: rnd(-.5, -.1), life: 45, max: 45, color: 'rgba(60,60,64,.55)', size: rnd(6, 12), soft: true, grow: .18 });
    }
    drawBar(b.x - 48, b.y - 68, 96, 7, b.hp / b.maxHp, '#ef4444');
}

function drawFriendlyAirfield() {
    ctx.save(); ctx.translate(friendlyAirfield.x, friendlyAirfield.y); ctx.rotate(friendlyAirfield.angle);
    // Repair/rearm zone ring
    ctx.strokeStyle = ui.rtbActive ? 'rgba(52, 211, 153, .65)' : 'rgba(56, 189, 248, .28)';
    ctx.lineWidth = ui.rtbActive ? 3 : 2;
    ctx.setLineDash([12, 10]);
    ctx.beginPath(); ctx.arc(0, 0, 165, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#59666a'; ctx.fillRect(-180, -28, 360, 56);
    ctx.strokeStyle = '#f1f5d8'; ctx.lineWidth = 3; ctx.setLineDash([18, 16]);
    ctx.beginPath(); ctx.moveTo(-165, 0); ctx.lineTo(165, 0); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#2563eb'; ctx.fillRect(-130, 50, 90, 55); ctx.fillRect(10, 50, 95, 55);
    ctx.fillStyle = '#dbeafe'; ctx.font = '800 16px Outfit'; ctx.textAlign = 'center'; ctx.fillText('FRIENDLY AIRFIELD  •  REPAIR & REARM', 0, 130);
    ctx.restore();
}

function drawBar(x, y, w, h, p, color) {
    ctx.fillStyle = 'rgba(2,8,12,.72)'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color; ctx.fillRect(x, y, w * clamp(p, 0, 1), h);
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.strokeRect(x, y, w, h);
}

function drawObjects() {
    drawClouds(); // Render clouds right above terrain
    
    // fading scorch marks left by explosions
    decals.filter(visible).forEach(d => {
        ctx.globalAlpha = clamp(d.life / d.maxLife, 0, 1) * .5;
        ctx.fillStyle = '#2e2a22';
        ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, TAU); ctx.fill();
        ctx.globalAlpha = 1;
    });
    
    if (visible(friendlyAirfield, 220)) drawFriendlyAirfield();
    bases.filter(visible).forEach(drawBase);
    
    crates.filter(visible).forEach(c => {
        ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(frame * .025);
        ctx.shadowColor = '#67e8f9'; ctx.shadowBlur = 18;
        ctx.fillStyle = '#0e7490'; ctx.fillRect(-13, -13, 26, 26);
        ctx.fillStyle = '#fff'; ctx.fillRect(-8, -2, 16, 4); ctx.fillRect(-2, -8, 4, 16);
        ctx.restore();
    });
    
    bullets.filter(visible).forEach(b => {
        ctx.strokeStyle = b.enemy ? '#ff554c' : '#fff2a1'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * 1.6, b.y - b.vy * 1.6); ctx.stroke();
    });
    
    missiles.filter(visible).forEach(m => {
        // layered drawn smoke trail: wide soft smoke + short hot core
        const n = m.trail.length;
        for (let i = 0; i < n - 1; i++) {
            const f = 1 - i / n;
            ctx.strokeStyle = m.enemy ? `rgba(130,128,126,${.34 * f})` : `rgba(222,226,228,${.4 * f})`;
            ctx.lineWidth = 1 + 6.5 * f;
            ctx.beginPath(); ctx.moveTo(m.trail[i].x, m.trail[i].y); ctx.lineTo(m.trail[i + 1].x, m.trail[i + 1].y); ctx.stroke();
        }
        for (let i = 0; i < Math.min(5, n - 1); i++) {
            const f = 1 - i / 5;
            ctx.strokeStyle = m.enemy ? `rgba(255,140,60,${.75 * f})` : `rgba(255,214,140,${.8 * f})`;
            ctx.lineWidth = 1 + 2.6 * f;
            ctx.beginPath(); ctx.moveTo(m.trail[i].x, m.trail[i].y); ctx.lineTo(m.trail[i + 1].x, m.trail[i + 1].y); ctx.stroke();
        }
        // dart body + glowing exhaust
        ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(m.angle);
        ctx.fillStyle = m.enemy ? '#ffb199' : '#f4f8f8';
        ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-6, -3.2); ctx.lineTo(-6, 3.2); ctx.closePath(); ctx.fill();
        ctx.shadowColor = m.enemy ? '#ff8c2e' : '#ffe9a8'; ctx.shadowBlur = 12;
        ctx.fillStyle = m.enemy ? '#ff8c2e' : '#fff3c4';
        ctx.beginPath(); ctx.arc(-7, 0, 2.6, 0, TAU); ctx.fill();
        ctx.restore(); ctx.shadowBlur = 0;
    });
    
    flares.filter(visible).forEach(f => {
        ctx.globalAlpha = (f.life / 110) * (.75 + Math.random() * .25); ctx.fillStyle = '#fff7bd'; ctx.shadowColor = '#ff5b18'; ctx.shadowBlur = 20 + Math.random() * 12;
        ctx.beginPath(); ctx.arc(f.x, f.y, 5 + Math.random() * 2.4, 0, TAU); ctx.fill(); ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    });
    
    particles.filter(visible).forEach(p => {
        ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
        if (p.soft) {
            ctx.globalAlpha *= .6; ctx.fillStyle = p.color;
            ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(.5, p.size), 0, TAU); ctx.fill();
        } else {
            ctx.strokeStyle = p.color; ctx.fillStyle = p.color; ctx.lineWidth = p.size || 2;
            ctx.beginPath(); ctx.moveTo(p.px, p.py); ctx.lineTo(p.x, p.y); ctx.stroke();
        }
        ctx.globalAlpha = 1;
    });
    
    enemies.filter(visible).forEach(e => { drawJet(e, e.ace ? 1.12 : 1); drawBar(e.x - 22, e.y - (e.ace ? 39 : 34), 44, 4, e.hp / e.maxHp, e.ace ? '#f59e0b' : '#ef4444'); if(e.ace){ctx.fillStyle='#fbbf24';ctx.font='800 10px Outfit';ctx.textAlign='center';ctx.fillText('ACE',e.x,e.y-47);}});
    if (mpIsActive()) {
        Object.values(mpJet.players).forEach((p) => {
            if (p.id === mpJet.localId || !p.alive || !p.hasGhost) return;
            if (!visible(p, 120)) return;
            ctx.save();
            ctx.globalAlpha = 0.45;
            drawJet({
                type: AIRFRAMES[p.type] ? p.type : selected,
                x: p.x, y: p.y, angle: p.angle || -Math.PI / 2,
                bank: p.bank || 0, speed: 6, throttle: 0.7, enemy: false
            }, 1);
            ctx.globalAlpha = 0.9;
            ctx.fillStyle = p.color;
            ctx.font = '800 11px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(String(p.name || 'Wingman').slice(0, 10), p.x, p.y - 30);
            ctx.restore();
        });
    }
    drawJet(player);
    
    // explosion fireballs + shockwave rings (drawn over everything for impact)
    explosions.filter(visible).forEach(e => {
        const f = clamp(e.life / e.maxLife, 0, 1);
        const g = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, Math.max(1, e.r * .85));
        g.addColorStop(0, `rgba(255,244,214,${.85 * f})`);
        g.addColorStop(.45, `rgba(255,158,64,${.6 * f})`);
        g.addColorStop(1, 'rgba(255,90,40,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(e.x, e.y, e.r * .85, 0, TAU); ctx.fill();
        ctx.strokeStyle = `rgba(255,214,170,${.5 * f})`;
        ctx.lineWidth = 2.5 * f + .5;
        ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, TAU); ctx.stroke();
    });
    
    // cinematic speed streaks (motion-gated)
    if (ui.afterburner && motionOn()) {
        ctx.save(); ctx.globalAlpha=.22; ctx.strokeStyle='#e0f2fe'; ctx.lineWidth=2;
        for(let i=0;i<24;i++){ const ang=(i/24)*TAU; const len=rnd(35,110); const ox=player.x+Math.cos(ang)*rnd(70,180), oy=player.y+Math.sin(ang)*rnd(70,180); ctx.beginPath();ctx.moveTo(ox,oy);ctx.lineTo(ox-Math.cos(ang)*len,oy-Math.sin(ang)*len);ctx.stroke(); }
        ctx.restore();
    }
    floatTexts.filter(visible).forEach(t => {
        ctx.fillStyle = t.color;
        ctx.globalAlpha = clamp(t.life / 30, 0, 1);
        ctx.font = '800 22px Outfit';
        ctx.fillText(t.text, t.x, t.y - (60 - t.life) * 0.7);
        ctx.globalAlpha = 1;
    });
}

function panel(x, y, w, h) {
    ctx.fillStyle = theme.isLight ? 'rgba(250, 248, 243, 0.90)' : 'rgba(6, 16, 26, 0.80)';
    ctx.strokeStyle = theme.line || 'rgba(180,235,245,.3)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill(); ctx.stroke();
}

function drawEdgePointer(worldObj, color, label) {
    const sx = (worldObj.x - cam.x) * cam.zoom;
    const sy = (worldObj.y - cam.y) * cam.zoom;
    if (sx > 24 && sx < W - 24 && sy > 24 && sy < H - 24) return;
    const cx = W / 2, cy = H / 2;
    const ang = Math.atan2(sy - cy, sx - cx);
    const padX = W / 2 - 34, padY = H / 2 - 42;
    const cos = Math.cos(ang), sin = Math.sin(ang);
    const tx = Math.abs(cos) > .001 ? padX / Math.abs(cos) : Infinity;
    const ty = Math.abs(sin) > .001 ? padY / Math.abs(sin) : Infinity;
    const t = Math.min(tx, ty);
    const ex = cx + cos * t, ey = cy + sin * t;
    const km = (dist(player, worldObj) / 100).toFixed(1);

    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(ang);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(10, 0); ctx.lineTo(-6, -6); ctx.lineTo(-3, 0); ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = color;
    ctx.font = '800 10px Outfit';
    ctx.textAlign = 'center';
    ctx.fillText(`${label} ${km}`, ex - cos * 22, ey - sin * 18);
}

function drawHUD() {
    if (damageFlash > 0) {
        ctx.fillStyle = `rgba(255, 0, 0, ${damageFlash / 60})`;
        ctx.fillRect(0, 0, W, H);
    }

    const inbound = missiles.filter(m => m.enemy && m.target === player);
    if ((inbound.length || radarSpike) && motionOn()) {
        const pulseA = 0.08 + 0.08 * Math.abs(Math.sin(frame * 0.16));
        ctx.fillStyle = inbound.length ? `rgba(239, 68, 68, ${pulseA})` : `rgba(245, 158, 11, ${pulseA * 0.75})`;
        ctx.fillRect(0, 0, W, 14);
        ctx.fillRect(0, H - 14, W, 14);
        ctx.fillRect(0, 0, 14, H);
        ctx.fillRect(W - 14, 0, 14, H);
    }

    ctx.textBaseline = 'middle';
    const s = AIRFRAMES[player.type];
    const hudInk = theme.ink;
    const hudMuted = theme.inkMuted;

    const compact = W < 760;
    const shortLandscape = H < 440;
    const topPanelY = compact ? 56 : 62;
    const topPanelW = compact ? Math.min(182, Math.max(146, Math.floor(W * 0.46))) : 258;
    const topPanelH = compact ? (shortLandscape ? 92 : 104) : 124;
    const barX = compact ? 54 : 74;
    const barW = compact ? Math.max(76, topPanelW - 56) : 180;
    panel(12, topPanelY, topPanelW, topPanelH);
    ctx.fillStyle = hudInk; ctx.font = compact ? '800 12px Inter, sans-serif' : '800 14px Inter, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(s.name, 22, topPanelY + 16);
    ctx.font = '700 11px "JetBrains Mono", monospace'; ctx.fillText('HULL', 22, topPanelY + 37);

    const hp = player.hp / player.maxHp, hue = hp * 120;
    drawBar(barX, topPanelY + 32, barW, 9, hp, `hsl(${hue} 85% 48%)`);
    ctx.fillStyle = hudInk; ctx.fillText('AB', 22, topPanelY + 57);
    drawBar(barX, topPanelY + 52, barW, 7, player.boost / 100, ui.afterburner ? '#fb923c' : theme.accent);
    ctx.fillStyle = hudMuted;
    ctx.fillText(`THR ${Math.round(player.throttle * 100)}%  ${Math.round(player.speed * 115)} KTS`, 22, topPanelY + (shortLandscape ? 75 : 78));
    if (ui.rtbActive) {
        ctx.fillStyle = '#22c55e'; ctx.font = '800 10px "JetBrains Mono", monospace';
        ctx.fillText('● RTB: REPAIR & REARM', 22, topPanelY + (shortLandscape ? 88 : 95));
    }

    const weapW = compact ? Math.min(206, Math.max(168, W - 24)) : 270;
    const weapH = compact ? 58 : 66;
    const weapCentered = touchDevice && shortLandscape;
    const weapX = weapCentered ? Math.round((W - weapW) / 2) : 12;
    const weapY = weapCentered ? (H - weapH - 10) : (touchDevice ? (compact ? H - 182 : H - 100) : (H - (compact ? 78 : 86)));
    panel(weapX, weapY, weapW, weapH);
    ctx.fillStyle = hudInk; ctx.font = compact ? '700 11px "JetBrains Mono", monospace' : '700 13px "JetBrains Mono", monospace';
    ctx.fillText(`MSL ${player.missiles}/${s.missiles} ${'◆'.repeat(player.missiles)}`, weapX + 10, weapY + 18);
    ctx.fillText(`FLR ${player.flares}/${s.flares} • Q`, weapX + 10, weapY + 44);
    const regenInterval = missileRegenInterval();
    const reloading = player.missiles < s.missiles;
    const regenPct = reloading ? clamp(player.missileRegen / regenInterval, 0, 1) : 1;
    const regenY = weapY + 29;
    const regenBarW = compact ? Math.min(105, weapW - 72) : 140;
    ctx.fillStyle = theme.isLight ? 'rgba(0,0,0,.15)' : 'rgba(255,255,255,.15)'; ctx.fillRect(weapX + 10, regenY, regenBarW, 4);
    ctx.fillStyle = reloading ? theme.accent : '#22c55e'; ctx.fillRect(weapX + 10, regenY, regenBarW * regenPct, 4);
    ctx.fillStyle = hudMuted; ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.fillText(reloading ? `${Math.ceil((regenInterval - player.missileRegen) / 60)}s` : 'FULL', weapX + 18 + regenBarW, regenY + 2);

    // Top-left compact score pill on canvas above telemetry on desktop, or top-center
    const scoreX = compact ? 12 : W / 2;
    ctx.textAlign = compact ? 'left' : 'center';
    ctx.fillStyle = theme.isLight ? theme.bg1 : '#06101a';
    if (compact) {
        panel(12, 12, 186, 40);
        ctx.fillStyle = hudInk; ctx.font = '800 12px "JetBrains Mono", monospace';
        ctx.fillText(`SCR ${score}  HI ${highScore}`, 20, 24);
        ctx.fillStyle = hudMuted; ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.fillText(`W${wave} • ${enemies.length} AIR • ${bases.length} BASE`, 20, 41);
    } else {
        ctx.fillStyle = '#fff'; ctx.font = '800 16px "JetBrains Mono", monospace';
        ctx.fillText(`SCORE ${score}   BEST ${highScore}`, scoreX, 24);
        ctx.fillStyle = '#cfe8f0'; ctx.font = '700 13px "JetBrains Mono", monospace';
        ctx.fillText(`WAVE ${wave}   ENEMIES ${enemies.length}   BASES ${bases.length}`, scoreX, 46);
    }
    if (combo >= 2) {
        ctx.textAlign = 'center';
        ctx.fillStyle = '#facc15'; ctx.font = '800 13px "JetBrains Mono", monospace';
        ctx.fillText(`${combo}x COMBO`, W / 2, compact ? 74 : 66);
    }

    // Off-screen tactical directional indicators
    bases.forEach(b => drawEdgePointer(b, '#ef4444', 'BASE'));
    enemies.slice().sort((a, b) => dist(a, player) - dist(b, player)).slice(0, 3)
        .forEach(e => drawEdgePointer(e, e.ace ? '#fbbf24' : '#fb923c', e.ace ? 'ACE' : 'BOGEY'));
    if (player.hp < player.maxHp * .65 || player.missiles === 0) {
        drawEdgePointer(friendlyAirfield, '#34d399', 'HOME');
    }

    drawMinimap();

    // Center flight reticle
    ctx.strokeStyle = ui.hitPulse ? '#facc15' : 'rgba(224,242,254,.55)';
    ctx.lineWidth = ui.hitPulse ? 2 : 1;
    ctx.beginPath(); ctx.moveTo(W/2-8,H/2);ctx.lineTo(W/2-2,H/2);ctx.moveTo(W/2+2,H/2);ctx.lineTo(W/2+8,H/2);ctx.moveTo(W/2,H/2-8);ctx.lineTo(W/2,H/2-2);ctx.moveTo(W/2,H/2+2);ctx.lineTo(W/2,H/2+8);ctx.stroke();

    // Gun lead pipper for locked or nearest enemy jet
    const leadTarget = (lastLock && lastLock.enemy)
        ? lastLock
        : enemies.filter(e => !e.dead && dist(e, player) < 950).sort((a, b) => dist(a, player) - dist(b, player))[0];
    if (leadTarget) {
        const bulletSpd = player.speed + 19;
        const tHit = clamp(dist(leadTarget, player) / bulletSpd, 0, 42);
        const lx = leadTarget.x + Math.cos(leadTarget.angle) * leadTarget.speed * tHit;
        const ly = leadTarget.y + Math.sin(leadTarget.angle) * leadTarget.speed * tHit;
        const sx = (lx - cam.x) * cam.zoom, sy = (ly - cam.y) * cam.zoom;
        const ex = (leadTarget.x - cam.x) * cam.zoom, ey = (leadTarget.y - cam.y) * cam.zoom;
        if (sx > 10 && sx < W - 10 && sy > 10 && sy < H - 10) {
            ctx.save();
            ctx.strokeStyle = 'rgba(103, 232, 249, .38)'; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
            ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(sx, sy); ctx.stroke();
            ctx.setLineDash([]);
            ctx.strokeStyle = '#67e8f9'; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.arc(sx, sy, 9, 0, TAU); ctx.stroke();
            ctx.fillStyle = '#67e8f9'; ctx.beginPath(); ctx.arc(sx, sy, 2, 0, TAU); ctx.fill();
            ctx.restore();
        }
    }

    // Missile lock bracket
    const lock = lastLock;
    if (lock) {
        const sx = (lock.x - cam.x) * cam.zoom, sy = (lock.y - cam.y) * cam.zoom;
        const ready = player.missiles > 0 && player.missile <= 0;
        ctx.strokeStyle = ready ? '#facc15' : '#94a3b8'; ctx.lineWidth = 2;
        ctx.strokeRect(sx - 25, sy - 25, 50, 50);
        ctx.fillStyle = ready ? '#facc15' : '#94a3b8'; ctx.font = '800 12px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(ready ? 'LOCK [E]' : 'RELOADING', sx, sy - 35);
    }

    if (inbound.length) {
        ctx.textAlign = 'center';
        ctx.fillStyle = frame % 24 < 12 ? '#ef4444' : '#fff'; ctx.font = compact ? '800 15px "JetBrains Mono", monospace' : '800 20px "JetBrains Mono", monospace';
        ctx.fillText('⚠ MISSILE INBOUND [Q] FLARES ⚠', W / 2, compact ? 182 : 84);
        const m = inbound.sort((a, b) => dist(a, player) - dist(b, player))[0];
        const a = Math.atan2(m.y - player.y, m.x - player.x);
        ctx.save(); ctx.translate(W / 2 + Math.cos(a) * Math.min(W, H) * .32, H / 2 + Math.sin(a) * Math.min(W, H) * .32); ctx.rotate(a);
        ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-10, -10); ctx.lineTo(-10, 10); ctx.fill(); ctx.restore();
    } else if (radarSpike) {
        ctx.textAlign = 'center';
        ctx.fillStyle = frame % 24 < 12 ? '#f59e0b' : '#fff'; ctx.font = '800 14px "JetBrains Mono", monospace';
        ctx.fillText('⚠ ENEMY ON YOUR SIX', W / 2, compact ? 182 : 84);
    }

    if (bannerTimer) {
        ctx.textAlign = 'center';
        ctx.globalAlpha = Math.min(1, bannerTimer / 30);
        const bw = Math.min(W - 28, Math.max(280, banner.length * 12));
        panel(W / 2 - bw / 2, H * .22 - 28, bw, 56);
        ctx.fillStyle = hudInk; ctx.font = compact ? '800 14px Inter, sans-serif' : '800 19px Inter, sans-serif'; ctx.fillText(banner, W / 2, H * .22);
        ctx.globalAlpha = 1;
    }

    if (touchDevice) drawTouch();
}

function drawMinimap() {
    const compact = W < 760;
    const mw = compact ? Math.min(128, Math.max(96, Math.floor(W * 0.34))) : 180;
    const mh = compact ? Math.min(104, Math.max(82, Math.floor(H * 0.2))) : 150;
    const x = W - mw - 12;
    const y = compact ? 56 : 60;
    panel(x, y, mw, mh);
    ctx.save(); ctx.beginPath(); ctx.rect(x + 5, y + 5, mw - 10, mh - 10); ctx.clip();
    if (minimapCanvas) ctx.drawImage(minimapCanvas, x + 5, y + 5, mw - 10, mh - 10);
    else { ctx.fillStyle = '#36503b'; ctx.fillRect(x + 5, y + 5, mw - 10, mh - 10); }

    const px = v => x + 5 + clamp(v / WORLD, 0, 1) * (mw - 10);
    const py = v => y + 5 + clamp(v / WORLD, 0, 1) * (mh - 10);

    ctx.fillStyle = '#34d399'; ctx.fillRect(px(friendlyAirfield.x) - 3.5, py(friendlyAirfield.y) - 3.5, 7, 7);
    bases.forEach(b => { ctx.fillStyle = '#ef4444'; ctx.fillRect(px(b.x) - 3.5, py(b.y) - 3.5, 7, 7); });
    enemies.forEach(e => { ctx.fillStyle = e.ace ? '#fbbf24' : '#fb923c'; ctx.fillRect(px(e.x) - 1.5, py(e.y) - 1.5, 3, 3); });

    ctx.strokeStyle = 'rgba(103,232,249,.35)'; ctx.lineWidth = 1; ctx.beginPath();
    const rx = x + 5 + (mw - 10) / 2, ry = y + 5 + (mh - 10) / 2;
    ctx.moveTo(rx, ry); ctx.lineTo(rx + Math.cos(ui.radarSweep) * (mw - 10) * .45, ry + Math.sin(ui.radarSweep) * (mh - 10) * .45); ctx.stroke();
    ctx.fillStyle = '#67e8f9'; ctx.beginPath(); ctx.arc(px(player.x), py(player.y), 4, 0, TAU); ctx.fill(); ctx.restore();
    ctx.fillStyle = theme.ink; ctx.font = '800 9px "JetBrains Mono", monospace'; ctx.textAlign = 'left';
    ctx.fillText('RADAR', x + 10, y + 14);
}

function touchBtnLayout() {
    const stickX = Math.min(84, W * 0.2);
    const stickY = H - 78;
    const gun = { label: 'GUN', x: W - 56, y: H - 64, r: 34 };
    const msl = { label: 'MSL', x: W - 132, y: H - 104, r: 28 };
    const flr = { label: 'FLR', x: W - 132, y: H - 44, r: 26 };
    const ab  = { label: 'AB',  x: W - 56, y: H - 134, r: 26 };
    return { stickX, stickY, buttons: [gun, msl, flr, ab] };
}

function drawTouch() {
    const lay = touchBtnLayout();
    ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(lay.stickX, lay.stickY, 44, 0, TAU); ctx.stroke();
    ctx.fillStyle = theme.accentSoft || 'rgba(103,232,249,.35)';
    ctx.beginPath(); ctx.arc(lay.stickX + clamp(touch.dx, -32, 32), lay.stickY + clamp(touch.dy, -32, 32), 18, 0, TAU); ctx.fill();

    lay.buttons.forEach(b => {
        ctx.strokeStyle = b.label === 'AB' ? '#f59e0b' : theme.accent;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.stroke();
        ctx.fillStyle = b.label === 'AB' ? 'rgba(251,191,36,.28)' : 'rgba(15,23,42,.62)';
        ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = '800 11px "JetBrains Mono", monospace'; ctx.textAlign = 'center';
        ctx.fillText(b.label, b.x, b.y);
    });
}

function selectLayout() {
    const stacked = W < 680;
    if (stacked) {
        const cardW = Math.min(420, W - 28);
        const gap = 10;
        const availH = Math.max(300, H - 220);
        const cardH = Math.min(118, Math.floor((availH - gap * 2) / 3));
        const startX = (W - cardW) / 2;
        const startY = 122;
        return { stacked: true, compact: true, cardW, gap, cardH, y: startY, start: startX };
    }
    const compact = W < 820 || H < 620;
    const cardW = Math.min(265, (W - 60) / 3 - 10);
    const gap = 14;
    const cardH = compact ? Math.min(260, Math.max(210, H * .44)) : 320;
    const y = compact ? 118 : 162;
    return { stacked: false, compact, cardW, gap, cardH, y, start: (W - (cardW * 3 + gap * 2)) / 2 };
}

function drawStatBar(x, y, w, ratio, col) {
    ctx.fillStyle = theme.isLight ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.12)';
    ctx.fillRect(x, y, w, 5);
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w * clamp(ratio, 0, 1), 5);
}

function drawSelect() {
    frame++;
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, theme.bg0);
    bg.addColorStop(1, theme.bg1);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.textAlign = 'center';
    ctx.fillStyle = theme.ink;
    ctx.font = W < 540 ? '700 26px "Inknut Antiqua", Georgia, serif' : '700 38px "Inknut Antiqua", Georgia, serif';
    ctx.fillText('JET FIGHTER', W / 2, W < 540 ? 64 : 80);
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.fillStyle = theme.inkMuted;
    ctx.fillText(`SELECT AIRFRAME  •  BEST ${highScore}  •  COMBO ${bestCombo}x`, W / 2, W < 540 ? 94 : 114);

    const lay = selectLayout();

    Object.entries(AIRFRAMES).forEach(([k, s], i) => {
        const x = lay.stacked ? lay.start : lay.start + i * (lay.cardW + lay.gap);
        const y = lay.stacked ? lay.y + i * (lay.cardH + lay.gap) : lay.y;
        const w = lay.cardW;
        const h = lay.cardH;

        panel(x, y, w, h);
        if (k === selected) {
            ctx.strokeStyle = theme.accent;
            ctx.lineWidth = 3;
            ctx.strokeRect(x, y, w, h);
        }

        if (lay.stacked) {
            const previewJet = {
                type: k, x: x + 52, y: y + h / 2,
                angle: -Math.PI / 2, throttle: k === selected ? 1 : .8,
                enemy: false, bank: k === selected && motionOn() ? Math.sin(frame * .04) * .22 : 0,
                hp: s.hp, maxHp: s.hp
            };
            drawJet(previewJet, 1.25, true);

            const tx = x + 106;
            const bw = w - 122;
            ctx.textAlign = 'left';
            ctx.fillStyle = theme.ink;
            ctx.font = '800 14px Inter, sans-serif';
            ctx.fillText(`${i + 1}. ${s.name}`, tx, y + 22);
            ctx.fillStyle = s.color;
            ctx.font = '700 10px "JetBrains Mono", monospace';
            ctx.fillText(`${s.role} • ${s.missiles} MSL`, tx, y + 38);

            ctx.fillStyle = theme.inkMuted; ctx.font = '700 9px "JetBrains Mono", monospace';
            ctx.fillText('SPD', tx, y + 58); drawStatBar(tx + 34, y + 55, bw - 34, s.speed / 9.5, s.color);
            ctx.fillText('AGI', tx, y + 74); drawStatBar(tx + 34, y + 71, bw - 34, s.turn / 0.1, s.color);
            ctx.fillText('HUL', tx, y + 90); drawStatBar(tx + 34, y + 87, bw - 34, s.hp / 160, s.color);
        } else {
            const previewJet = {
                type: k, x: x + w / 2, y: y + (lay.compact ? 64 : 88),
                angle: -Math.PI / 2, throttle: k === selected ? 1 : .85,
                enemy: false, bank: k === selected && motionOn() ? Math.sin(frame * .04) * .25 : 0,
                hp: s.hp, maxHp: s.hp
            };
            drawJet(previewJet, lay.compact ? 1.5 : 2.0, true);

            ctx.textAlign = 'center';
            ctx.fillStyle = theme.ink; ctx.font = '800 17px Inter, sans-serif';
            ctx.fillText(`${i + 1}  ${s.name}`, x + w / 2, y + (lay.compact ? 130 : 162));
            ctx.fillStyle = s.color; ctx.font = '700 10px "JetBrains Mono", monospace';
            ctx.fillText(s.role, x + w / 2, y + (lay.compact ? 148 : 182));

            const bx = x + 20;
            const bw = w - 40;
            ctx.textAlign = 'left';
            ctx.fillStyle = theme.inkMuted; ctx.font = '700 10px "JetBrains Mono", monospace';
            const barBaseY = y + (lay.compact ? 168 : 206);
            ctx.fillText(`SPD ${Math.round(s.speed * 115)}`, bx, barBaseY);
            drawStatBar(bx, barBaseY + 12, bw, s.speed / 9.5, s.color);
            ctx.fillText(`AGI ${Math.round(s.turn * 1600)}`, bx, barBaseY + 28);
            drawStatBar(bx, barBaseY + 40, bw, s.turn / 0.1, s.color);
            ctx.fillText(`HULL ${s.hp} • ${s.missiles} MSL`, bx, barBaseY + 56);
            drawStatBar(bx, barBaseY + 68, bw, s.hp / 160, s.color);
        }
    });

    // Unlocked Ace Badges row
    const badgeY = lay.stacked ? (lay.y + 3 * (lay.cardH + lay.gap) + 18) : (lay.y + lay.cardH + 26);
    const unlockedList = ACE_BADGES.filter(b => b.check(badgeProgress)).map(b => `★ ${b.label}`);
    ctx.textAlign = 'center';
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.fillStyle = unlockedList.length ? theme.accent : theme.inkMuted;
    ctx.fillText(unlockedList.length ? unlockedList.join('   ') : 'BADGES: SCORE KILLS & DESTROY BASES TO UNLOCK', W / 2, badgeY);

    ctx.fillStyle = theme.ink;
    ctx.font = '800 14px Inter, sans-serif';
    ctx.fillText('PRESS SPACE / ENTER OR TAP AIRFRAME TO DEPLOY', W / 2, H - 46);
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.fillStyle = theme.inkMuted;
    ctx.fillText('WASD Fly • Space Gun • E Missile • Q Flare • Shift AB • P Pause', W / 2, H - 22);
}

function drawGameOver() {
    ctx.fillStyle = 'rgba(2,8,12,.76)'; ctx.fillRect(0, 0, W, H);
    const pw = Math.min(420, W - 28);
    panel(W / 2 - pw / 2, H / 2 - 165, pw, 330);
    ctx.textAlign = 'center'; ctx.fillStyle = '#ef4444'; ctx.font = '700 30px "Inknut Antiqua", Georgia, serif'; ctx.fillText('AIRCRAFT LOST', W / 2, H / 2 - 108);

    ctx.fillStyle = theme.ink; ctx.font = '800 22px "JetBrains Mono", monospace'; ctx.fillText(`SCORE  ${score}`, W / 2, H / 2 - 52);
    ctx.font = '600 15px Inter, sans-serif';
    ctx.fillText(`WAVE REACHED  ${wave}`, W / 2, H / 2 - 8);
    ctx.fillText(`KILLS  ${kills}  •  BASES  ${basesDestroyed}  •  BEST COMBO  ${bestCombo}x`, W / 2, H / 2 + 26);
    ctx.fillText(`TRAVEL  ${Math.round(distanceTravelled / 60)} KM`, W / 2, H / 2 + 60);
    ctx.fillText(`BEST SCORE  ${highScore}`, W / 2, H / 2 + 94);

    ctx.fillStyle = theme.accent; ctx.font = '800 14px Inter, sans-serif';
    ctx.fillText(mpIsActive() ? 'SHOT DOWN — MONITORING SQUADRON…' : 'SPACE / TAP TO RETURN TO HANGAR', W / 2, H / 2 + 136);
}

function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    if (state === 'select') { drawSelect(); return; }

    ctx.save();
    if (shake && motionOn()) ctx.translate(rnd(-shake, shake), rnd(-shake, shake));
    ctx.translate(W / 2, H / 2); ctx.scale(cam.zoom, cam.zoom); ctx.translate(-cam.x - W / (2 * cam.zoom), -cam.y - H / (2 * cam.zoom));

    drawTerrain(); drawObjects(); ctx.restore(); drawHUD();
    if (state === 'gameover') drawGameOver();
}

// 60FPS Hardware Independent Cap Implementation
let lastTime = 0, accumulator = 0;
function loop(timestamp) {
    requestAnimationFrame(loop);
    if (!lastTime) lastTime = timestamp;
    let dt = Math.min(100, timestamp - lastTime);
    lastTime = timestamp;
    accumulator += dt;
    while (accumulator >= fixedStep) { update(); accumulator -= fixedStep; }
    draw();
}
requestAnimationFrame(loop);

function setPaused(v) {
    if (mpIsActive() && v) return;
    if (state !== 'playing' && v) return;
    paused = v;
    document.getElementById('pauseOverlay')?.classList.toggle('open', v);
    document.getElementById('pauseBtn')?.classList.toggle('active', v);
}

function choose(n) { selected = ['f16', 'mig29', 'su27'][n] || selected; }

addEventListener('keydown', e => {
    if (document.querySelector('.cgmp-overlay.open')) return;
    const activeTag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
    const helpOv = document.getElementById('helpOverlay');
    if (helpOv && helpOv.classList.contains('open')) {
        if (e.key === 'Escape') helpOv.classList.remove('open');
        return;
    }
    initAudio(); keys[e.key] = true; keys[e.key.toLowerCase()] = true;
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();
    if (state === 'select') {
        if (e.key === '1' || e.key === '2' || e.key === '3') choose(+e.key - 1);
        if (e.key === ' ' || e.key === 'Enter') startGame(); return;
    }
    if (state === 'gameover' && (e.key === ' ' || e.key === 'Enter')) { if (!mpIsActive()) state = 'select'; return; }
    if (e.key.toLowerCase() === 'p' || e.key === 'Escape') {
        const pop = document.getElementById('cg-theme-popover');
        if (e.key === 'Escape' && pop && pop.classList.contains('open')) return;
        if (!mpIsActive()) setPaused(!paused);
    }
    if (state !== 'playing' || paused) return;
    if (e.key.toLowerCase() === 'e') launch(player, lastLock);
    if (e.key.toLowerCase() === 'q') deployFlares(player);
});

addEventListener('keyup', e => { keys[e.key] = false; keys[e.key.toLowerCase()] = false; });

function pointerPos(e) { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; }

canvas.addEventListener('pointerdown', e => {
    initAudio(); const p = pointerPos(e);
    if (state === 'gameover') { if (!mpIsActive()) state = 'select'; return; }
    if (state === 'select') {
        const lay = selectLayout();
        for (let i = 0; i < 3; i++) {
            const cx = lay.stacked ? lay.start : lay.start + i * (lay.cardW + lay.gap);
            const cy = lay.stacked ? lay.y + i * (lay.cardH + lay.gap) : lay.y;
            if (p.x > cx && p.x < cx + lay.cardW && p.y > cy && p.y < cy + lay.cardH) {
                choose(i); startGame(); return;
            }
        }
        return;
    }
    if (paused || !touchDevice) return;
    canvas.setPointerCapture(e.pointerId);

    const tLay = touchBtnLayout();
    const gun = tLay.buttons[0], msl = tLay.buttons[1], flr = tLay.buttons[2], ab = tLay.buttons[3];
    if (p.x < W * 0.4 && p.y > H * 0.5) {
        touch.stick = { id: e.pointerId, x: tLay.stickX, y: tLay.stickY };
        touch.dx = p.x - touch.stick.x; touch.dy = p.y - touch.stick.y;
    } else if (Math.hypot(p.x - gun.x, p.y - gun.y) < gun.r + 14) { touch.cannon = true; touch.cannonId = e.pointerId; }
    else if (Math.hypot(p.x - msl.x, p.y - msl.y) < msl.r + 12) launch(player, lastLock);
    else if (Math.hypot(p.x - flr.x, p.y - flr.y) < flr.r + 12) deployFlares(player);
    else if (Math.hypot(p.x - ab.x, p.y - ab.y) < ab.r + 12) { keys.Shift = true; touch.abId = e.pointerId; }
});

canvas.addEventListener('pointermove', e => {
    if (touch.stick && touch.stick.id === e.pointerId) {
        const p = pointerPos(e); touch.dx = p.x - touch.stick.x; touch.dy = p.y - touch.stick.y;
    }
});

function pointerUp(e) {
    if (touch.stick && touch.stick.id === e.pointerId) { touch.stick = null; touch.dx = touch.dy = 0; }
    if (touch.cannonId === e.pointerId) { touch.cannon = false; touch.cannonId = null; }
    if (touch.abId === e.pointerId) { keys.Shift = false; touch.abId = null; }
}
canvas.addEventListener('pointerup', pointerUp); canvas.addEventListener('pointercancel', pointerUp);

document.getElementById('resumeBtn')?.addEventListener('click', () => setPaused(false));
document.getElementById('restartBtn')?.addEventListener('click', () => { if (mpIsActive()) return; setPaused(false); state = 'select'; });
document.getElementById('closeHelpBtn')?.addEventListener('click', () => document.getElementById('helpOverlay')?.classList.remove('open'));
document.getElementById('helpDoneBtn')?.addEventListener('click', () => document.getElementById('helpOverlay')?.classList.remove('open'));
document.addEventListener('visibilitychange', () => { if (!mpIsActive() && document.hidden && state === 'playing' && !paused) setPaused(true); });
addEventListener('blur', () => {
    for (const k in keys) keys[k] = false;
    touch.stick = null; touch.dx = touch.dy = 0; touch.cannon = false; touch.cannonId = null; touch.abId = null;
    if (!mpIsActive() && state === 'playing' && !paused) setPaused(true);
});

if (window.CG) {
    CG.mountActions({
        hubHref: '../index.html',
        extraButtons: [
            {
                id: 'pauseBtn',
                title: 'Pause (P)',
                iconHtml: '<i class="fa-solid fa-pause"></i>',
                onClick: () => setPaused(!paused)
            },
            {
                id: 'helpBtn',
                title: 'Flight Manual & Controls',
                iconHtml: '<i class="fa-solid fa-circle-question"></i>',
                onClick: () => {
                    const ov = document.getElementById('helpOverlay');
                    const opening = !ov.classList.contains('open');
                    ov.classList.toggle('open', opening);
                    if (!mpIsActive() && opening && state === 'playing' && !paused) setPaused(true);
                    playSfx(opening ? 'open' : 'close');
                }
            }
        ]
    });
    CG.onThemeChange((nextTheme) => { theme = nextTheme; });
}

// ----- MULTIPLAYER ADAPTER (2-4P Same-Seed Air Combat Race + Co-op Squadron) -----
function mpJetTeamScore() {
    return Object.values(mpJet.players).reduce((sum, p) => sum + (p.score || 0), 0);
}

function mpJetRefreshHud() {
    if (!mpIsActive()) return;
    const sorted = Object.values(mpJet.players).sort((a, b) => (b.score - a.score) || (b.kills - a.kills));
    const rows = sorted.map((p) => ({
        id: p.id,
        name: p.name,
        value: `${p.score} · W${p.wave}${p.alive ? '' : ' ✕'}`,
        active: p.id === mpJet.localId && p.alive,
        dead: !p.alive
    }));
    const me = mpJet.players[mpJet.localId];
    const status = mpJet.mode === 'coop'
        ? `Squadron ${mpJetTeamScore()} / ${mpJet.coopTarget}`
        : (me && !me.alive ? 'Shot down — watching wingmen…' : 'Same-Seed Air Combat Race');
    if (typeof CGMP.setStandings === 'function') {
        CGMP.setStandings(rows, status);
    } else if (typeof CGMP.setHud === 'function') {
        const peer = sorted.find(p => p.id !== mpJet.localId);
        CGMP.setHud({
            localLabel: me ? me.name : 'You',
            localValue: `${score}${me && !me.alive ? ' ✕' : ''}`,
            peerLabel: peer ? peer.name : 'Rival',
            peerValue: peer ? `${peer.score}${peer.alive ? '' : ' ✕'}` : '0',
            status
        });
    }
}

function mpJetShowCoopResult(won, total) {
    const sorted = Object.values(mpJet.players).sort((a, b) => b.score - a.score);
    CGMP.showResult({
        outcome: won ? 'coop-win' : 'coop-loss',
        title: won ? 'Airspace Secured!' : 'Squadron Down!',
        subtitle: `Combined score: ${total} / ${mpJet.coopTarget}`,
        stats: sorted.map(p => ({ label: p.name, value: `${p.score} pts · ${p.kills} kills` }))
    });
}

function mpJetCheckEnd() {
    if (mpJet.ended) return;
    const all = Object.values(mpJet.players);
    if (!all.length || all.some(p => p.alive)) return;
    mpJet.ended = true;
    if (mpJet.mode === 'coop') {
        const total = mpJetTeamScore();
        mpJetShowCoopResult(total >= mpJet.coopTarget, total);
        return;
    }
    const sorted = all.slice().sort((a, b) => (b.score - a.score) || (b.kills - a.kills));
    const topScore = sorted[0].score;
    const winners = sorted.filter(p => p.score === topScore);
    const localWon = winners.some(p => p.id === mpJet.localId);
    const outcome = localWon ? (winners.length > 1 ? 'draw' : 'win') : 'loss';
    CGMP.showResult({
        outcome,
        title: outcome === 'win' ? 'Top Gun Ace!' : (outcome === 'draw' ? 'Split Airspace!' : `${sorted[0].name} Ruled the Skies!`),
        subtitle: 'Same-seed theater & wave escalation',
        stats: sorted.map((p, idx) => ({ label: `#${idx + 1} ${p.name}`, value: `${p.score} pts · W${p.wave} (${p.kills}K)` }))
    });
}

if (window.CGMP) {
    CGMP.register({
        id: 'jetfighter',
        name: 'Jet Fighter',
        href: 'games/jetfighter.html',
        maxPlayers: 4,
        modes: [
            { id: '1v1', label: '2–4P Ace Score Race', desc: 'Same-seed theater & enemy waves with live wingman ghosts' },
            { id: 'coop', label: '2–4P Co-op Squadron', desc: 'Combine pilot scores to hit the shared mission target' }
        ],
        options: [
            {
                id: 'airframe',
                label: 'Airframe',
                choices: [
                    { value: 'f16', label: 'F-16C Falcon' },
                    { value: 'mig29', label: 'MiG-29 Fulcrum' },
                    { value: 'su27', label: 'Su-27 Flanker' }
                ],
                default: 'f16'
            },
            {
                id: 'goal',
                label: 'Co-op Target',
                choices: [
                    { value: '2500', label: '2500 / pilot' },
                    { value: '4500', label: '4500 / pilot' },
                    { value: '7500', label: '7500 / pilot' }
                ],
                default: '4500'
            }
        ],
        onStart(ctx) {
            mpJet.mode = ctx.mode || '1v1';
            mpJet.rng = ctx.rng || CGMP.createRng(ctx.seed);
            mpJet.localId = ctx.localId || (ctx.localPlayer && ctx.localPlayer.id) || (ctx.isHost ? 'host' : 'guest');
            if (ctx.options && AIRFRAMES[ctx.options.airframe]) {
                selected = ctx.options.airframe;
            }
            const roster = Array.isArray(ctx.players) && ctx.players.length
                ? ctx.players
                : [
                    { id: mpJet.localId, name: (ctx.localPlayer && ctx.localPlayer.name) || 'You', index: ctx.playerIndex || 0 },
                    ...(ctx.peerPlayer ? [{ id: ctx.peerPlayer.id || 'peer', name: ctx.peerPlayer.name || 'Wingman', index: ctx.isHost ? 1 : 0 }] : [])
                ];
            mpJet.playerCount = roster.length;
            mpJet.players = {};
            roster.forEach((p, idx) => {
                mpJet.players[p.id] = {
                    id: p.id,
                    name: p.name || `P${idx + 1}`,
                    index: typeof p.index === 'number' ? p.index : idx,
                    x: WORLD / 2, y: WORLD / 2, angle: -Math.PI / 2, bank: 0, type: selected,
                    hasGhost: false,
                    score: 0, kills: 0, wave: 1, alive: true,
                    color: MP_GHOST_COLORS[idx % MP_GHOST_COLORS.length]
                };
            });
            const perPilot = parseInt(ctx.options && ctx.options.goal, 10) || 4500;
            mpJet.coopTarget = perPilot * mpJet.playerCount;
            mpJet.ended = false;
            setPaused(false);
            document.getElementById('helpOverlay')?.classList.remove('open');
            startGame();
            mpJetRefreshHud();
        },
        onMessage(type, payload, ctx, fromPeerId) {
            const senderId = fromPeerId || (ctx.peerPlayer && ctx.peerPlayer.id) || 'peer';
            const p = mpJet.players[senderId];
            if (type === 'ghost' && payload && p) {
                p.x = payload.x; p.y = payload.y; p.angle = payload.angle || 0; p.bank = payload.bank || 0;
                p.type = payload.type || selected;
                p.score = payload.score || 0; p.kills = payload.kills || 0; p.wave = payload.wave || 1;
                p.alive = payload.alive !== false;
                p.hasGhost = true;
                mpJetRefreshHud();
            } else if (type === 'dead' && payload && p) {
                p.score = payload.score != null ? payload.score : p.score;
                p.kills = payload.kills != null ? payload.kills : p.kills;
                p.wave = payload.wave != null ? payload.wave : p.wave;
                p.alive = false;
                p.hasGhost = false;
                mpJetRefreshHud();
                mpJetCheckEnd();
            } else if (type === 'coop_win' && !mpJet.ended) {
                mpJet.ended = true;
                state = 'gameover';
                mpJetShowCoopResult(true, (payload && payload.total) || mpJetTeamScore());
            }
        },
        onPeerLeave(ctx) {
            const activeIds = new Set((ctx && Array.isArray(ctx.players) ? ctx.players : []).map(p => p.id));
            Object.keys(mpJet.players).forEach((id) => {
                if (id !== mpJet.localId && activeIds.size && !activeIds.has(id)) {
                    mpJet.players[id].alive = false;
                    mpJet.players[id].hasGhost = false;
                }
            });
            mpJetRefreshHud();
            mpJetCheckEnd();
        },
        onExit() {
            mpJet.ended = false;
            setPaused(false);
            state = 'select';
        }
    });
}