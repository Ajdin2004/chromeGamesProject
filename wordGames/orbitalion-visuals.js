// ============================================================
//  Orbitallion — Cozy Pixel-Art 60fps Canvas & Visuals Engine
//  Exposes window.OrbitalVisuals
// ============================================================

(function () {
    'use strict';

    const DEFAULT_MILESTONES = [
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

    const DEFAULT_STAGES = [
        { num: 1, minAlt: 0,    name: 'STAGE 1 · HEAVY BOOSTERS', callout: 'MAIN ENGINE IGNITION' },
        { num: 2, minAlt: 400,  name: 'STAGE 2 · ORBITAL CORE',   callout: 'STAGE 1 SEPARATION · SRB JETTISON' },
        { num: 3, minAlt: 2400, name: 'STAGE 3 · DEEP TRANSFER',  callout: 'STAGE 2 SEPARATION · TRANS-PLANETARY BURN' },
        { num: 4, minAlt: 5200, name: 'STAGE 4 · ION CRUISER',    callout: 'STAGE 3 SEPARATION · ION ARRAYS DEPLOYED' }
    ];

    // Multiplayer rocket accent palettes (Slot 0 = Host / Solo classic orange)
    const ROCKET_PALETTES = [
        { main: '#f97316', mid: '#ea580c', dark: '#c2410c', glow: '#fb923c' }, // Host: classic orange
        { main: '#38bdf8', mid: '#0284c7', dark: '#0369a1', glow: '#7dd3fc' }, // Guest 1: sky cyan
        { main: '#22c55e', mid: '#16a34a', dark: '#15803d', glow: '#86efac' }, // Guest 2: emerald
        { main: '#c084fc', mid: '#9333ea', dark: '#7e22ce', glow: '#d8b4fe' }  // Guest 3: cosmic violet
    ];

    function resolveRocketAccent(slotOrObj) {
        if (typeof slotOrObj === 'number' && Number.isFinite(slotOrObj)) {
            return ROCKET_PALETTES[Math.abs(Math.floor(slotOrObj)) % ROCKET_PALETTES.length];
        }
        if (slotOrObj && typeof slotOrObj === 'object' && slotOrObj.main) {
            return {
                main: slotOrObj.main,
                mid: slotOrObj.mid || slotOrObj.main,
                dark: slotOrObj.dark || slotOrObj.mid || slotOrObj.main,
                glow: slotOrObj.glow || slotOrObj.main
            };
        }
        return ROCKET_PALETTES[0];
    }

    const PLANET_SPECS = [
        { id: 'moon',    alt: 1200, r: 44, side: -1, title: 'MOON',    altLabel: '1,200 km', glow: '#94a3b8' },
        { id: 'mars',    alt: 2400, r: 50, side:  1, title: 'MARS',    altLabel: '2,400 km', glow: '#ea580c' },
        { id: 'jupiter', alt: 3800, r: 74, side: -1, title: 'JUPITER', altLabel: '3,800 km', glow: '#d97706' },
        { id: 'saturn',  alt: 5200, r: 54, side:  1, title: 'SATURN',  altLabel: '5,200 km', glow: '#eab308' },
        { id: 'uranus',  alt: 6800, r: 46, side: -1, title: 'URANUS',  altLabel: '6,800 km', glow: '#22d3ee' },
        { id: 'neptune', alt: 8500, r: 46, side:  1, title: 'NEPTUNE', altLabel: '8,500 km', glow: '#3b82f6' }
    ];

    // ---------------- Math Helpers ----------------
    function clamp(v, lo, hi) {
        return v < lo ? lo : (v > hi ? hi : v);
    }

    function lerp(a, b, t) {
        return a + (b - a) * t;
    }

    function smoothstep(edge0, edge1, x) {
        const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
        return t * t * (3 - 2 * t);
    }

    function easeInOutCubic(t) {
        const x = clamp(t, 0, 1);
        return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    }

    function lerpRgb(c1, c2, t) {
        const k = clamp(t, 0, 1);
        return [
            Math.round(lerp(c1[0], c2[0], k)),
            Math.round(lerp(c1[1], c2[1], k)),
            Math.round(lerp(c1[2], c2[2], k))
        ];
    }

    function rgbStr(c) {
        return `rgb(${c[0]},${c[1]},${c[2]})`;
    }

    function rgbaStr(c, a) {
        return `rgba(${c[0]},${c[1]},${c[2]},${clamp(a, 0, 1).toFixed(3)})`;
    }

    // Crisp pixel-grid snapping helpers
    function snap(v, p) {
        return Math.round(v / p) * p;
    }

    function pRect(x, y, w, h, p, color) {
        if (color) ctx.fillStyle = color;
        const sx = Math.round(x / p) * p;
        const sy = Math.round(y / p) * p;
        const sw = Math.max(p, Math.round(w / p) * p);
        const sh = Math.max(p, Math.round(h / p) * p);
        ctx.fillRect(sx, sy, sw, sh);
    }

    // Draw a filled stepped pixel circle (in pixel units relative to center cx, cy)
    function pCircle(cx, cy, r, p, color) {
        if (color) ctx.fillStyle = color;
        const pr = Math.max(1, Math.round(r / p));
        const ox = Math.round(cx / p) * p;
        const oy = Math.round(cy / p) * p;
        const rr = pr * pr;
        for (let row = -pr; row <= pr; row++) {
            const halfW = Math.floor(Math.sqrt(Math.max(0, rr - row * row)));
            if (halfW < 0) continue;
            ctx.fillRect(ox - halfW * p, oy + row * p, (halfW * 2 + 1) * p, p);
        }
    }

    // Draw a crisp dotted pixel ring (used for shockwaves & orbital arcs)
    function pRing(cx, cy, r, p, color, thickness, wobbleAmp, wobblePhase) {
        const steps = Math.max(16, Math.round((Math.PI * 2 * r) / (p * 1.6)));
        const sz = Math.max(p, Math.round(thickness / p) * p);
        ctx.fillStyle = color;
        for (let i = 0; i < steps; i++) {
            const a = (Math.PI * 2 * i) / steps;
            const wr = wobbleAmp ? (r + Math.sin(a * 6 + wobblePhase) * wobbleAmp) : r;
            const x = Math.round((cx + Math.cos(a) * wr) / p) * p;
            const y = Math.round((cy + Math.sin(a) * wr) / p) * p;
            ctx.fillRect(x, y, sz, sz);
        }
    }

    // ---------------- Engine State ----------------
    let canvas = null;
    let ctx = null;
    let rafId = null;
    let lastTs = 0;

    let milestones = DEFAULT_MILESTONES;
    let stages = DEFAULT_STAGES;
    let onAltitudeStep = null;
    let onBurnComplete = null;
    let onPadReady = null;

    let displayAlt = 0;
    let currentStageNum = 1;
    let activeBurn = null;
    let altNudge = null;

    let thrustBoost = 0;
    let cameraShake = 0;
    let ignitionFlare = 0;
    let separationFlash = 0;
    let gemAura = 0;
    let flightPulse = 0;
    let answerFlash = 0;
    let answerFlashRgb = [56, 189, 248];
    let speedSurge = 0;
    let burnFrameBlend = 0;

    // Multi-rocket multiplayer & stall mishap state
    let localRocketAccent = ROCKET_PALETTES[0];
    let localMishap = null;
    let peerRockets = [];

    // Launch-pad random ambient events (shuttle landing, distant rocket fall, distant sky explosion)
    let padEvent = null;
    let padEventTimer = 4.5 + Math.random() * 4.5;
    let lastPadEventKind = '';

    // ---------------- Procedural Ambient Data ----------------
    const MAX_PARTICLES = 240;

    const stars = Array.from({ length: 240 }, (_, i) => {
        const tier = i < 140 ? 0 : (i < 210 ? 1 : 2);
        return {
            x: Math.random(),
            y: Math.random(),
            tier,
            layer: tier === 0 ? 0.14 + Math.random() * 0.22 : (tier === 1 ? 0.36 + Math.random() * 0.30 : 0.72 + Math.random() * 0.42),
            phase: Math.random() * Math.PI * 2,
            twSpeed: 1.5 + Math.random() * 2.2,
            color: i % 11 === 0 ? [186, 230, 253]
                : (i % 7 === 0 ? [254, 240, 138]
                : (i % 15 === 0 ? [233, 213, 255]
                : (i % 19 === 0 ? [103, 232, 249] : [248, 250, 252])))
        };
    });

    const clouds = Array.from({ length: 16 }, (_, i) => {
        const high = i >= 11;
        return {
            x: Math.random() * 1.24,
            altKm: high ? (24 + (i - 11) * 5.8 + Math.random() * 3) : (3.5 + i * 2.8 + Math.random() * 2.2),
            w: high ? (150 + Math.random() * 120) : (96 + Math.random() * 96),
            h: high ? 12 : (24 + Math.random() * 18),
            speed: high ? (0.008 + Math.random() * 0.009) : (0.003 + Math.random() * 0.006),
            alpha: high ? 0.48 : 0.92,
            high,
            variant: i % 3
        };
    });

    const windLines = Array.from({ length: 18 }, () => ({
        x: Math.random(),
        y: Math.random(),
        len: 30 + Math.random() * 60,
        speed: 1.6 + Math.random() * 1.8
    }));

    const nebulaClusters = [
        { x: 0.24, y: 0.24, r: 0.24, color: [168, 85, 247], alpha: 0.24, speed: 0.07 },
        { x: 0.68, y: 0.38, r: 0.20, color: [56, 189, 248], alpha: 0.19, speed: 0.05 },
        { x: 0.46, y: 0.70, r: 0.22, color: [244, 63, 94],  alpha: 0.15, speed: 0.06 },
        { x: 0.78, y: 0.72, r: 0.18, color: [99, 102, 241], alpha: 0.18, speed: 0.05 }
    ];

    const particles = [];
    const detachedStages = [];
    const shockwaves = [];

    function pushParticle(p) {
        if (particles.length >= MAX_PARTICLES) {
            particles.shift();
        }
        particles.push(p);
    }

    function stageNumForAlt(alt) {
        let num = 1;
        for (const s of stages) {
            if (alt >= s.minAlt) num = s.num;
        }
        return num;
    }

    function getCanvasMetrics() {
        const rect = canvas ? canvas.getBoundingClientRect() : null;
        const W = Math.max(1, Math.round((rect && rect.width) || window.innerWidth || 1280));
        const H = Math.max(1, Math.round((rect && rect.height) || window.innerHeight || 720));
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        return { W, H, dpr };
    }

    function getViewportLayout(W, H) {
        const isCompactLandscape = W > H && H <= 520;
        const isStackedMobile = !isCompactLandscape && W <= 780;
        const isMobile = isStackedMobile || isCompactLandscape;
        const P = isMobile ? 2 : 3;

        const topbarEl = document.getElementById('launch-topbar');
        const headerBottom = topbarEl ? Math.max(44, Math.round(topbarEl.getBoundingClientRect().bottom)) : 64;

        let leftEdge;
        let rightEdge;
        let corridorW;
        let centerX;
        let stageTop;
        let stageBottom;
        let stageH;
        let scale;
        let planetScale;
        let padRestY;
        let flightCruiseY;

        if (isStackedMobile) {
            const skyEl = document.getElementById('mobile-sky-stage');
            const skyRect = skyEl ? skyEl.getBoundingClientRect() : null;
            if (skyRect && skyRect.height > 12) {
                stageTop = clamp(skyRect.top, headerBottom, H - 40);
                stageBottom = clamp(skyRect.bottom, stageTop + 44, H);
            } else {
                stageTop = headerBottom + 4;
                stageBottom = Math.min(H * 0.42, headerBottom + 210);
            }
            stageH = Math.max(52, stageBottom - stageTop);
            leftEdge = 10;
            rightEdge = W - 10;
            corridorW = Math.max(180, rightEdge - leftEdge);
            centerX = W * 0.5;
            scale = clamp(Math.min(stageH / 235, W / 410), 0.48, 0.92);
            planetScale = clamp(Math.min(W / 560, stageH / 245), 0.46, 0.82);
            padRestY = stageBottom - 44 * scale;
            flightCruiseY = stageTop + stageH * 0.54;
        } else if (isCompactLandscape) {
            const deckEl = document.getElementById('mission-deck');
            const deckRect = deckEl ? deckEl.getBoundingClientRect() : null;
            leftEdge = 10;
            rightEdge = (deckRect && deckRect.left > 140) ? (deckRect.left - 12) : Math.max(180, W * 0.44);
            corridorW = Math.max(150, rightEdge - leftEdge);
            centerX = leftEdge + corridorW * 0.54;
            stageTop = headerBottom + 4;
            stageBottom = H - 8;
            stageH = Math.max(110, stageBottom - stageTop);
            scale = clamp(Math.min(stageH / 255, corridorW / 260), 0.52, 0.88);
            planetScale = clamp(scale * 0.88, 0.46, 0.78);
            padRestY = stageBottom - 46 * scale;
            flightCruiseY = stageTop + stageH * 0.54;
        } else {
            const rulerEl = document.getElementById('flight-ruler-card');
            const deckEl = document.getElementById('mission-deck');
            const rulerRect = rulerEl ? rulerEl.getBoundingClientRect() : null;
            const deckRect = deckEl ? deckEl.getBoundingClientRect() : null;
            const rulerClear = (rulerRect && rulerRect.width > 0 && rulerRect.right < W * 0.32)
                ? (rulerRect.right + 12)
                : 24;
            const hasDeck = Boolean(deckRect && deckRect.width > 120 && deckRect.height > 40);
            const isRightDocked = hasDeck && deckRect.left > W * 0.48 && deckRect.top < H * 0.28;

            if (isRightDocked) {
                leftEdge = Math.max(rulerClear, 60);
                rightEdge = Math.max(leftEdge + 180, deckRect.left - 14);
                corridorW = Math.max(180, rightEdge - leftEdge);
                centerX = leftEdge + corridorW * 0.5;
                stageTop = headerBottom + 4;
                stageBottom = H;
                stageH = Math.max(240, stageBottom - stageTop);
                scale = W <= 960 ? clamp(corridorW / 260, 0.72, 0.96) : 1.0;
                planetScale = scale;
                padRestY = Math.max(240, H - 138 * scale);
                flightCruiseY = H * 0.50;
            } else {
                leftEdge = Math.max(24, rulerClear);
                rightEdge = W - 24;
                corridorW = Math.max(240, rightEdge - leftEdge);
                centerX = W * 0.5;
                stageTop = headerBottom + 4;
                stageBottom = H;
                stageH = Math.max(240, stageBottom - stageTop);
                const deckTop = (hasDeck && deckRect.top > stageTop + 130 && deckRect.top < H - 36)
                    ? deckRect.top
                    : (H * 0.62);
                const restUpperBottom = clamp(deckTop - 18, stageTop + 150, H - 90);
                const flyUpperBottom = clamp(H - 82, stageTop + 180, H - 64);
                const upperBottom = lerp(restUpperBottom, flyUpperBottom, burnFrameBlend);
                const upperH = Math.max(150, upperBottom - stageTop);
                const restScale = clamp(Math.min((restUpperBottom - stageTop) / 265, W / 560), 0.70, 1.0);
                const flyScale = clamp(Math.min((flyUpperBottom - stageTop) / 290, W / 540), 0.76, 1.08);
                scale = lerp(restScale, flyScale, burnFrameBlend);
                planetScale = clamp(scale * 0.96, 0.66, 1.02);
                padRestY = clamp(upperBottom - 54 * scale, stageTop + 115 * scale, H - 110 * scale);
                const restCruiseY = stageTop + Math.max(150, restUpperBottom - stageTop) * 0.48;
                const flyCruiseY = stageTop + upperH * 0.44;
                flightCruiseY = lerp(restCruiseY, flyCruiseY, burnFrameBlend);
            }
        }

        const liftT = smoothstep(0, 35, displayAlt);
        const baseRy = lerp(padRestY, flightCruiseY, liftT);

        return {
            isMobile,
            isStackedMobile,
            isCompactLandscape,
            P,
            leftEdge,
            rightEdge,
            corridorW,
            centerX,
            stageTop,
            stageBottom,
            stageH,
            scale,
            planetScale,
            padRestY,
            flightCruiseY,
            baseRy
        };
    }

    function getLiveRocketCoords() {
        const { W, H } = getCanvasMetrics();
        const layout = getViewportLayout(W, H);
        return { rx: layout.centerX, ry: layout.baseRy, W, H, layout };
    }

    function computeBurnAltitude(burn, t) {
        const { fromAlt, toAlt } = burn;
        const tt = clamp(t, 0, 1);
        if (fromAlt < 45) {
            if (toAlt <= 45) {
                const eased = Math.pow(tt, 1.9);
                return lerp(fromAlt, toAlt, eased);
            }
            if (toAlt <= 400) {
                if (tt <= 0.48) {
                    const u = clamp(tt / 0.48, 0, 1);
                    const eased = Math.pow(u, 2.25);
                    return lerp(fromAlt, 45, eased);
                }
                const v = clamp((tt - 0.48) / 0.52, 0, 1);
                const eased = 0.45 * Math.pow(v, 1.45) + 0.55 * easeInOutCubic(v);
                return lerp(45, toAlt, eased);
            }
            if (tt <= 0.42) {
                const u = clamp(tt / 0.42, 0, 1);
                const eased = Math.pow(u, 2.25);
                return lerp(fromAlt, 45, eased);
            }
            if (tt <= 0.78) {
                const w = clamp((tt - 0.42) / 0.36, 0, 1);
                const eased = 0.5 * Math.pow(w, 1.5) + 0.5 * easeInOutCubic(w);
                return lerp(45, 400, eased);
            }
            const z = clamp((tt - 0.78) / 0.22, 0, 1);
            const eased = 0.35 * z + 0.65 * easeInOutCubic(z);
            return lerp(400, toAlt, eased);
        }
        if (fromAlt < 400) {
            if (toAlt > 400) {
                const split = clamp(((400 - fromAlt) / Math.max(1, toAlt - fromAlt)) * 1.25, 0.25, 0.78);
                if (tt <= split) {
                    const u = clamp(tt / split, 0, 1);
                    const eased = 0.5 * Math.pow(u, 1.65) + 0.5 * easeInOutCubic(u);
                    return lerp(fromAlt, 400, eased);
                }
                const v = clamp((tt - split) / (1 - split), 0, 1);
                const eased = 0.35 * v + 0.65 * easeInOutCubic(v);
                return lerp(400, toAlt, eased);
            }
            const eased = 0.55 * Math.pow(tt, 1.75) + 0.45 * easeInOutCubic(tt);
            return lerp(fromAlt, toAlt, eased);
        }
        return lerp(fromAlt, toAlt, easeInOutCubic(tt));
    }

    // ---------------- Particle Spawners ----------------
    function spawnPadSteam(rx, groundY, scale) {
        if (Math.random() > 0.38) return;
        const sc = scale || 1;
        const side = Math.random() > 0.5 ? 1 : -1;
        pushParticle({
            x: rx + side * (10 + Math.random() * 14) * sc,
            y: groundY - (18 + Math.random() * 38) * sc,
            vx: (-14 + (Math.random() - 0.5) * 18) * sc,
            vy: (-12 - Math.random() * 16) * sc,
            r: (6 + Math.random() * 8) * sc,
            life: 1,
            decay: 0.48 + Math.random() * 0.34,
            kind: 'steam'
        });
    }

    function spawnTrenchSmoke(rx, groundY, intensity, scale) {
        const sc = scale || 1;
        const count = intensity > 0.6 ? 4 : 2;
        for (let i = 0; i < count; i++) {
            const dir = Math.random() > 0.5 ? 1 : -1;
            pushParticle({
                x: rx + dir * (14 + Math.random() * 24) * sc,
                y: groundY + (-4 + Math.random() * 8) * sc,
                vx: dir * (78 + Math.random() * 145) * (0.6 + intensity * 0.5) * sc,
                vy: (-18 - Math.random() * 40) * sc,
                r: (12 + Math.random() * 16) * sc,
                life: 1,
                decay: 0.50 + Math.random() * 0.34,
                kind: 'trenchSmoke'
            });
        }
        if (Math.random() < 0.72) {
            const dir = Math.random() > 0.5 ? 1 : -1;
            pushParticle({
                x: rx + dir * (6 + Math.random() * 14) * sc,
                y: groundY + 2 * sc,
                vx: dir * (115 + Math.random() * 170) * sc,
                vy: (-38 - Math.random() * 62) * sc,
                r: (3 + Math.random() * 3) * sc,
                life: 1,
                decay: 1.55 + Math.random() * 0.75,
                kind: 'spark'
            });
        }
    }

    function spawnExhaust(rx, nozzleY, stgNum, boost, isGem, scale) {
        const sc = scale || 1;
        const active = boost > 0.15;
        const count = active ? (isGem ? 5 : 3) : 1;
        const kind = stgNum === 4 ? 'ion' : (stgNum === 3 ? 'plasma' : 'fire');
        for (let i = 0; i < count; i++) {
            const spread = (stgNum === 1 ? 26 : 12) * sc;
            pushParticle({
                x: rx + (Math.random() - 0.5) * spread,
                y: nozzleY + Math.random() * 6 * sc,
                vx: (Math.random() - 0.5) * (active ? 54 : 18) * sc,
                vy: (150 + Math.random() * (active ? 225 : 85)) * sc,
                r: ((stgNum === 4 ? 4 : 6) + Math.random() * (active ? 9 : 4)) * sc,
                life: 1,
                decay: active ? 1.35 : 2.0,
                kind
            });
        }
    }

    function spawnRcsPuffs(rx, ry, scale) {
        const sc = scale || 1;
        [-1, 1].forEach(dir => {
            for (let i = 0; i < 5; i++) {
                pushParticle({
                    x: rx + dir * 13 * sc,
                    y: ry + (-12 + (Math.random() - 0.5) * 16) * sc,
                    vx: dir * (80 + Math.random() * 110) * sc,
                    vy: (Math.random() - 0.5) * 42 * sc,
                    r: (5 + Math.random() * 7) * sc,
                    life: 1,
                    decay: 1.4 + Math.random() * 0.65,
                    kind: 'rcs'
                });
            }
        });
        for (let i = 0; i < 14; i++) {
            const ang = (Math.PI * 2 * i) / 14 + Math.random() * 0.25;
            const spd = (76 + Math.random() * 125) * sc;
            pushParticle({
                x: rx,
                y: ry + 16 * sc,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd + 26 * sc,
                r: (3 + Math.random() * 2.5) * sc,
                life: 1,
                decay: 1.35 + Math.random() * 0.65,
                kind: i % 4 === 0 ? 'debris' : 'spark'
            });
        }
    }

    // ---------------- Cozy Banded & Dithered Sky ----------------
    function getSkyPalette(alt) {
        if (alt < 40) {
            const t = smoothstep(0, 40, alt);
            return {
                top: lerpRgb([18, 68, 148], [10, 26, 72], t),
                mid: lerpRgb([36, 126, 206], [18, 52, 112], t),
                bot: lerpRgb([152, 210, 245], [38, 86, 152], t),
                starAlpha: smoothstep(10, 46, alt) * 0.72
            };
        }
        if (alt < 140) {
            const t = smoothstep(40, 140, alt);
            return {
                top: lerpRgb([10, 26, 72], [5, 9, 20], t),
                mid: lerpRgb([18, 52, 112], [8, 14, 30], t),
                bot: lerpRgb([38, 86, 152], [11, 20, 42], t),
                starAlpha: lerp(0.68, 1, t)
            };
        }
        if (alt > 7600) {
            const t = smoothstep(7600, 11200, alt);
            return {
                top: lerpRgb([5, 9, 20], [18, 8, 36], t),
                mid: lerpRgb([8, 14, 30], [14, 16, 44], t),
                bot: lerpRgb([11, 20, 42], [12, 22, 50], t),
                starAlpha: 1
            };
        }
        return { top: [5, 9, 20], mid: [8, 14, 30], bot: [11, 20, 42], starAlpha: 1 };
    }

    // Classic stepped horizontal sky bands with checkerboard pixel dithering between adjacent bands
    function drawDitheredSky(W, H, alt, P) {
        const pal = getSkyPalette(alt);
        const bands = 7;
        const bandH = Math.ceil(H / bands);
        const colors = [];
        for (let i = 0; i < bands; i++) {
            const t = i / (bands - 1);
            colors.push(t < 0.5 ? lerpRgb(pal.top, pal.mid, t * 2) : lerpRgb(pal.mid, pal.bot, (t - 0.5) * 2));
        }

        for (let i = 0; i < bands; i++) {
            const y0 = i * bandH;
            ctx.fillStyle = rgbStr(colors[i]);
            ctx.fillRect(0, y0, W, bandH + 1);

            // Cozy checkerboard pixel dither seam along bottom edge of each band
            if (i < bands - 1) {
                const nextCol = rgbStr(colors[i + 1]);
                const seamY = snap(y0 + bandH - P * 2, P);
                ctx.fillStyle = nextCol;
                for (let x = 0; x < W; x += P * 2) {
                    ctx.fillRect(x, seamY, P, P);
                    ctx.fillRect(x + P, seamY + P, P, P);
                }
            }
        }

        // Warm stepped dawn horizon glow (< 62 km)
        if (alt < 62) {
            const fade = 1 - smoothstep(18, 62, alt);
            if (fade > 0.02) {
                const hY = snap(H * 0.72, P);
                ctx.fillStyle = `rgba(251,191,36,${(0.11 * fade).toFixed(3)})`;
                ctx.fillRect(0, hY, W, H - hY);
                ctx.fillStyle = `rgba(249,115,22,${(0.13 * fade).toFixed(3)})`;
                ctx.fillRect(0, hY + P * 14, W, H - hY);
                // Dither transition row
                ctx.fillStyle = `rgba(251,191,36,${(0.11 * fade).toFixed(3)})`;
                for (let x = 0; x < W; x += P * 2) {
                    ctx.fillRect(x, hY - P, P, P);
                }
            }
        }
        return pal;
    }

    // Pixelated diagonal Milky Way dust band (> 120 km)
    function drawPixelMilkyWay(W, H, alt, P) {
        if (alt < 120) return;
        const strength = smoothstep(120, 900, alt) * (alt > 7600 ? 1.15 : 0.72);
        const step = P * 4;
        for (let y = 0; y < H; y += step) {
            const cx = W * 0.12 + (y / H) * W * 0.78;
            for (let dx = -10; dx <= 10; dx++) {
                const x = snap(cx + dx * step, P);
                const dist = Math.abs(dx) / 10;
                const hash = Math.sin(x * 0.037 + y * 0.053) * 43758.5453;
                const frac = hash - Math.floor(hash);
                if (frac > dist * 0.85 + 0.35) {
                    const a = (1 - dist) * 0.09 * strength;
                    ctx.fillStyle = dx % 2 === 0
                        ? `rgba(196,181,253,${a.toFixed(3)})`
                        : `rgba(125,211,252,${a.toFixed(3)})`;
                    ctx.fillRect(x, y, P * 2, P * 2);
                }
            }
        }
    }

    // Stepped pixel Kármán aurora veil (68..195 km)
    function drawPixelKarmanAurora(W, H, alt, nowSec, P) {
        if (alt < 68 || alt > 195) return;
        const strength = Math.sin(smoothstep(68, 195, alt) * Math.PI);
        if (strength <= 0.03) return;
        const colW = P * 4;
        const baseY = H * 0.34;
        for (let x = 0; x < W; x += colW) {
            const wave = Math.sin(x * 0.008 + nowSec * 1.1) * 24 + Math.cos(x * 0.015 - nowSec * 0.6) * 12;
            const sy = snap(baseY + wave, P);
            ctx.fillStyle = `rgba(52,211,153,${(0.11 * strength).toFixed(3)})`;
            ctx.fillRect(x, sy, colW, P * 8);
            ctx.fillStyle = `rgba(56,189,248,${(0.09 * strength).toFixed(3)})`;
            ctx.fillRect(x, sy + P * 8, colW, P * 7);
            ctx.fillStyle = `rgba(167,139,250,${(0.06 * strength).toFixed(3)})`;
            ctx.fillRect(x, sy + P * 15, colW, P * 6);
        }
    }

    // Pixelated interstellar nebula clusters (7400+ km)
    function drawPixelNebula(W, H, alt, P) {
        if (alt <= 7400) return;
        const strength = smoothstep(7400, 10800, alt);
        const block = P * 3;
        for (const n of nebulaClusters) {
            const cx = n.x * W;
            const cy = ((n.y * H + (alt - 7400) * n.speed) % (H * 1.3)) - H * 0.15;
            const r = Math.max(40, W * n.r);
            const steps = Math.ceil(r / block);
            for (let gx = -steps; gx <= steps; gx += 2) {
                for (let gy = -steps; gy <= steps; gy += 2) {
                    const d = Math.hypot(gx, gy) / steps;
                    if (d >= 1) continue;
                    // Checkerboard density falloff
                    if (((gx + gy) & 2) !== 0 && d > 0.45) continue;
                    const a = (1 - d) * n.alpha * strength;
                    ctx.fillStyle = rgbaStr(n.color, a);
                    ctx.fillRect(snap(cx + gx * block, P), snap(cy + gy * block, P), block * 1.5, block * 1.5);
                }
            }
        }
    }

    // Soft pixel-friendly lower scrim for centered white HUD legibility
    function drawHudReadabilityScrim(W, H, alt) {
        const spaceBias = smoothstep(20, 120, alt);
        const lowerAlpha = lerp(0.42, 0.28, spaceBias);
        const lg = ctx.createLinearGradient(0, H * 0.50, 0, H);
        lg.addColorStop(0, 'rgba(3, 7, 18, 0)');
        lg.addColorStop(0.55, `rgba(3, 7, 18, ${(lowerAlpha * 0.5).toFixed(3)})`);
        lg.addColorStop(1, `rgba(3, 7, 18, ${lowerAlpha.toFixed(3)})`);
        ctx.fillStyle = lg;
        ctx.fillRect(0, H * 0.50, W, H * 0.50);
    }

    // ---------------- Cozy Pixel-Art Earth Limb ----------------
    function drawEarthLimb(rx, layout, W, H, alt) {
        if (alt < 32 || alt > 640) return;
        const fadeIn = smoothstep(32, 65, alt);
        const fadeOut = 1 - smoothstep(460, 640, alt);
        const alpha = fadeIn * fadeOut;
        if (alpha <= 0.02) return;

        const P = layout.P;
        const baseH = layout.isStackedMobile ? layout.stageBottom : H;
        const earthDrop = Math.max(0, alt - 35) * (layout.isStackedMobile ? 0.85 : 1.38);
        const earthR = Math.max(260, W * (layout.isStackedMobile ? 1.55 : 1.32));
        const earthCy = baseH + earthR - (layout.isStackedMobile ? 38 : 64) + earthDrop;

        ctx.save();
        ctx.globalAlpha = alpha;

        const colW = P * 2;
        for (let x = 0; x < W; x += colW) {
            const dx = x + colW * 0.5 - rx;
            if (Math.abs(dx) >= earthR) continue;
            const surfaceY = snap(earthCy - Math.sqrt(earthR * earthR - dx * dx), P);
            if (surfaceY > H + 12) continue;

            // Dithered outer atmospheric halo pixels
            ctx.fillStyle = 'rgba(56,189,248,0.22)';
            ctx.fillRect(x, surfaceY - P * 7, colW, P * 3);
            ctx.fillStyle = 'rgba(125,211,252,0.42)';
            ctx.fillRect(x, surfaceY - P * 4, colW, P * 2);
            // Crisp cyan-white pixel rim
            ctx.fillStyle = dx < -W * 0.06 ? '#fef08a' : '#bae6fd';
            ctx.fillRect(x, surfaceY - P * 2, colW, P * 2);

            // Deep ocean body
            ctx.fillStyle = '#1d4ed8';
            ctx.fillRect(x, surfaceY, colW, P * 8);
            ctx.fillStyle = '#0f3d7a';
            ctx.fillRect(x, surfaceY + P * 8, colW, H - surfaceY);

            // Stepped pixel continent bands
            const cont = Math.sin(x * 0.011 + 0.8) + Math.cos(x * 0.023 - 0.5);
            if (cont > 0.72) {
                ctx.fillStyle = '#15803d';
                ctx.fillRect(x, surfaceY + P * 4, colW, P * 6);
                ctx.fillStyle = '#22c55e';
                ctx.fillRect(x, surfaceY + P * 4, colW, P * 2);
            }
            // Stepped pixel cloud wisps over Earth
            if (((x / colW) % 13 < 4) && Math.sin(x * 0.03) > 0.1) {
                ctx.fillStyle = 'rgba(241,245,249,0.52)';
                ctx.fillRect(x, surfaceY + P * 2, colW, P * 2);
            }
        }

        ctx.restore();
    }

    // ---------------- Cozy Pixel-Art LEO Station ----------------
    function drawLeoSatellite(layout, W, H, alt, nowSec) {
        const delta = 400 - alt;
        if (Math.abs(delta) > 230) return;
        const fade = 1 - smoothstep(110, 230, Math.abs(delta));
        if (fade <= 0.02) return;

        const P = layout.P;
        const sc = layout.scale;
        const u = Math.max(2, Math.round(P * sc));
        const progress = (alt - 170) / 460;
        const margin = 60 * sc;
        const sx = snap(clamp(
            layout.centerX + lerp(-layout.corridorW * 0.28, layout.corridorW * 0.28, progress),
            layout.leftEdge + margin,
            layout.rightEdge - margin
        ), P);
        const anchorY = layout.isMobile ? layout.flightCruiseY : H * 0.34;
        const sy = snap(anchorY - delta * (layout.isStackedMobile ? 0.45 : 0.85), P);

        ctx.save();
        ctx.globalAlpha = fade;

        // Dashed pixel orbital track
        ctx.fillStyle = 'rgba(56,189,248,0.28)';
        for (let i = -9; i <= 9; i++) {
            if (Math.abs(i) < 3) continue;
            pRect(sx + i * u * 4, sy - i * u * 0.6, u * 2, u, P);
        }

        // Solar wing pixel panels
        const drawWing = (ox) => {
            pRect(sx + ox, sy - 3 * u, 11 * u, 6 * u, P, '#075985');
            pRect(sx + ox + u, sy - 2 * u, 9 * u, 4 * u, P, '#0284c7');
            pRect(sx + ox + u, sy - 2 * u, 9 * u, u, P, '#7dd3fc');
            ctx.fillStyle = '#0c4a6e';
            pRect(sx + ox + 4 * u, sy - 3 * u, u, 6 * u, P);
            pRect(sx + ox + 7 * u, sy - 3 * u, u, 6 * u, P);
        };
        drawWing(-16 * u);
        drawWing(5 * u);

        // White radiator fins
        pRect(sx - 3 * u, sy - 7 * u, 2 * u, 3 * u, P, '#f1f5f9');
        pRect(sx + u, sy - 7 * u, 2 * u, 3 * u, P, '#f1f5f9');
        // Truss
        pRect(sx - 5 * u, sy - u, 10 * u, 2 * u, P, '#94a3b8');
        // Pressurized gold/white core module
        pRect(sx - 2 * u, sy - 4 * u, 4 * u, 8 * u, P, '#f59e0b');
        pRect(sx - 2 * u, sy - 4 * u, 2 * u, 8 * u, P, '#fde047');
        pRect(sx - u, sy - 6 * u, 2 * u, 2 * u, P, '#e2e8f0');
        // Dish
        pRect(sx - 2 * u, sy + 4 * u, 4 * u, u, P, '#cbd5e1');
        // Blinking green beacon
        const blink = Math.sin(nowSec * 5.2) > 0.2;
        pRect(sx - u * 0.5, sy - 7 * u, u, u, P, blink ? '#4ade80' : '#14532d');

        drawSpaceLabelBadge(sx, sy + 10 * u, 'ORBITAL STATION · 400 km', '#38bdf8', W, P);
        ctx.restore();
    }

    function drawSpaceLabelBadge(x, y, text, accentColor, maxW, P) {
        ctx.save();
        ctx.font = '700 10px "JetBrains Mono", monospace';
        const padX = 8;
        const w = Math.ceil(ctx.measureText(text).width + padX * 2);
        const h = 18;
        const bx = snap(clamp(x - w / 2, 8, Math.max(8, (maxW || 1280) - w - 8)), P);
        const by = snap(y - h / 2, P);

        ctx.fillStyle = 'rgba(10, 15, 28, 0.88)';
        ctx.fillRect(bx, by, w, h);
        ctx.fillStyle = accentColor || '#94a3b8';
        ctx.fillRect(bx, by, w, 2);
        ctx.fillRect(bx, by + h - 2, w, 2);
        ctx.fillRect(bx, by, 2, h);
        ctx.fillRect(bx + w - 2, by, 2, h);

        ctx.fillStyle = '#f1f5f9';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, bx + w / 2, by + h / 2 + 0.5);
        ctx.restore();
    }

    // ---------------- Cozy Pixel-Art Planets ----------------
    function drawPlanetBody(planet, cx, cy, r, P) {
        const pr = Math.max(P * 4, snap(r, P));
        const ox = snap(cx, P);
        const oy = snap(cy, P);

        // Subtle pixel halo dots
        pRing(ox, oy, pr + P * 4, P, rgbaStr([226, 232, 240], 0.16), P, 0, 0);

        const id = planet.id;
        if (id === 'moon') {
            pCircle(ox, oy, pr, P, '#94a3b8');
            pCircle(ox - P * 2, oy - P * 2, pr * 0.78, P, '#cbd5e1');
            pCircle(ox - P * 3, oy - P * 3, pr * 0.48, P, '#f1f5f9');
            // Shaded craters
            const craters = [[-0.4, -0.1, 0.22], [0.22, -0.35, 0.18], [0.28, 0.24, 0.20], [-0.12, 0.36, 0.16]];
            for (const [cxo, cyo, s] of craters) {
                pCircle(ox + cxo * pr, oy + cyo * pr, s * pr, P, '#64748b');
                pCircle(ox + cxo * pr + P, oy + cyo * pr + P, s * pr * 0.6, P, '#475569');
            }
        } else if (id === 'mars') {
            pCircle(ox, oy, pr, P, '#9a3412');
            pCircle(ox - P * 2, oy - P * 2, pr * 0.80, P, '#ea580c');
            pCircle(ox - P * 3, oy - P * 3, pr * 0.45, P, '#fb923c');
            pRect(ox - pr * 0.45, oy + pr * 0.1, pr * 0.65, P * 3, P, '#7c2d12');
            pRect(ox - pr * 0.28, oy - pr * 0.86, pr * 0.56, P * 2, P, '#fef3c7');
        } else if (id === 'jupiter') {
            pCircle(ox, oy, pr, P, '#9a5b32');
            // Stepped horizontal cloud bands
            const bands = [
                [-0.55, '#d6b48a', 0.22], [-0.28, '#f5e6cf', 0.20],
                [0.02, '#c26925', 0.22],  [0.32, '#e6c59c', 0.20],
                [0.58, '#6b310d', 0.18]
            ];
            for (const [by, col, bh] of bands) {
                const y = oy + by * pr;
                const half = Math.sqrt(Math.max(0, 1 - by * by)) * pr;
                pRect(ox - half + P, y, half * 2 - P * 2, Math.max(P * 2, bh * pr), P, col);
            }
            // Pixel Great Red Spot
            pRect(ox + pr * 0.12, oy + pr * 0.16, pr * 0.36, P * 3, P, '#913623');
            pRect(ox + pr * 0.18, oy + pr * 0.20, pr * 0.22, P * 2, P, '#ee8f66');
            // Galilean pixel moons
            pRect(ox - pr * 1.32, oy - pr * 0.34, P * 2, P * 2, P, '#fde68a');
            pRect(ox + pr * 1.24, oy + pr * 0.24, P * 2, P * 2, P, '#e2e8f0');
        } else if (id === 'saturn') {
            // Back half of stepped pixel rings
            const drawRingHalf = (front) => {
                const rx = pr * 2.05;
                const ry = pr * 0.46;
                const startA = front ? 0 : Math.PI;
                const endA = front ? Math.PI : Math.PI * 2;
                for (let a = startA; a <= endA; a += 0.08) {
                    const ux = Math.cos(a) * rx;
                    const uy = Math.sin(a) * ry;
                    const tx = ux * Math.cos(-0.22) - uy * Math.sin(-0.22);
                    const ty = ux * Math.sin(-0.22) + uy * Math.cos(-0.22);
                    pRect(ox + tx, oy + ty, P * 2, P * 2, P, '#fde047');
                    pRect(ox + tx * 0.78, oy + ty * 0.78, P * 2, P * 2, P, '#ca8a04');
                }
            };
            drawRingHalf(false);
            pCircle(ox, oy, pr, P, '#a16207');
            pCircle(ox - P * 2, oy - P * 2, pr * 0.80, P, '#eab308');
            pCircle(ox - P * 3, oy - P * 3, pr * 0.46, P, '#fef08a');
            drawRingHalf(true);
            // Titan pixel moon
            pRect(ox - pr * 1.56, oy - pr * 0.62, P * 2, P * 2, P, '#fdba74');
        } else if (id === 'uranus') {
            // Faint steeply tilted pixel ring
            for (let a = 0; a < Math.PI * 2; a += 0.14) {
                const tx = Math.cos(a) * pr * 0.22;
                const ty = Math.sin(a) * pr * 1.52;
                pRect(ox + tx, oy + ty, P, P, P, 'rgba(165,243,252,0.52)');
            }
            pCircle(ox, oy, pr, P, '#164e63');
            pCircle(ox - P * 2, oy - P * 2, pr * 0.80, P, '#06b6d4');
            pCircle(ox - P * 3, oy - P * 3, pr * 0.46, P, '#cffafe');
        } else if (id === 'neptune') {
            pCircle(ox, oy, pr, P, '#1e1b4b');
            pCircle(ox - P * 2, oy - P * 2, pr * 0.80, P, '#2563eb');
            pCircle(ox - P * 3, oy - P * 3, pr * 0.46, P, '#93c5fd');
            pRect(ox - pr * 0.35, oy + pr * 0.08, pr * 0.36, P * 3, P, '#172554');
            pRect(ox - pr * 0.46, oy + pr * 0.28, pr * 0.26, P, P, '#dbeafe');
        }
    }

    function drawPassingPlanets(layout, W, H, alt) {
        const P = layout.P;
        for (const p of PLANET_SPECS) {
            const deltaAlt = p.alt - alt;
            if (Math.abs(deltaAlt) >= 920) continue;
            const fade = 1 - smoothstep(550, 920, Math.abs(deltaAlt));
            if (fade <= 0.02) continue;

            const pr = p.r * layout.planetScale;
            const anchorY = layout.isMobile ? layout.flightCruiseY : H * 0.42;
            const vertFactor = layout.isStackedMobile ? 0.34 : (layout.isCompactLandscape ? 0.48 : 0.58);
            const py = anchorY - deltaAlt * vertFactor;

            const span = layout.isStackedMobile
                ? Math.max(pr + 42 * layout.scale, layout.corridorW * 0.31)
                : Math.min(250, layout.corridorW * 0.32);
            const rawPx = layout.centerX + p.side * span;
            const margin = pr * (p.id === 'saturn' ? 1.85 : 1.1) + 12;
            const minX = layout.leftEdge + margin;
            const maxX = layout.rightEdge - margin;
            const px = minX <= maxX ? clamp(rawPx, minX, maxX) : layout.centerX;

            ctx.save();
            ctx.globalAlpha = fade;
            drawPlanetBody(p, px, py, pr, P);
            drawSpaceLabelBadge(px, py + pr + 18, `${p.title} · ${p.altLabel}`, p.glow, W, P);
            ctx.restore();
        }
    }

    // ---------------- Cozy Pixel-Art Ground & Launchpad ----------------
    function drawGroundScenery(rx, layout, W, H, alt, groundY, burning) {
        const P = layout.P;
        const sc = layout.scale;
        const padScrollY = alt * 28 * sc;
        const baseY = groundY - padScrollY;
        const t = performance.now() / 1000;

        // Terraced pixel mountains (far parallax)
        const mY = baseY + padScrollY * 0.55 - 22 * sc;
        const colW = P * 4;
        for (let x = 0; x < W; x += colW) {
            const mh = snap((30 + 22 * Math.sin(x * 0.011 + 1.3) + 14 * Math.sin(x * 0.029 + 0.4)) * sc, P);
            const topY = snap(mY - mh, P);
            ctx.fillStyle = '#1e3a5f';
            ctx.fillRect(x, topY, colW, mY - topY + 24 * sc);
            // Snow cap pixel strip
            if (mh > 42 * sc) {
                ctx.fillStyle = '#cbd5e1';
                ctx.fillRect(x, topY, colW, P * 2);
            }
        }

        // Stepped rolling pixel hills
        const hY = baseY + padScrollY * 0.8 - 6 * sc;
        for (let x = 0; x < W; x += colW) {
            const hh = snap((14 + 8 * Math.sin(x * 0.017 + 2.1) + 5 * Math.sin(x * 0.043)) * sc, P);
            ctx.fillStyle = '#113026';
            ctx.fillRect(x, snap(hY - hh, P), colW, hh + 24 * sc);
        }

        // Pixel ocean strip with sparkling dashes
        const sY = snap(baseY + padScrollY * 0.9 - 6 * sc, P);
        ctx.fillStyle = '#1e4a6e';
        ctx.fillRect(0, sY - 12 * sc, W, 16 * sc);
        ctx.fillStyle = '#0b2540';
        ctx.fillRect(0, sY + 4 * sc, W, 10 * sc);
        ctx.fillStyle = '#bae6fd';
        for (let i = 0; i < 18; i++) {
            const gx = snap(((i * 97 + t * 14) % (W + 40)) - 20, P);
            const gy = snap(sY - 8 * sc + (i % 3) * P * 2, P);
            ctx.fillRect(gx, gy, P * 3, P);
        }

        // Ground meadow & soil bands
        const gy = snap(groundY, P);
        ctx.fillStyle = '#166534';
        ctx.fillRect(0, gy, W, P * 2);
        ctx.fillStyle = '#143325';
        ctx.fillRect(0, gy + P * 2, W, P * 4);

        // Spaceport runway / airstrip in front of the launch pad
        ctx.fillStyle = '#334155';
        ctx.fillRect(0, gy + P * 6, W, P);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, gy + P * 7, W, P * 3);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, gy + P * 10, W, P);
        // White dashed runway centerline
        ctx.fillStyle = '#e2e8f0';
        for (let x = 0; x < W; x += P * 10) {
            ctx.fillRect(x, gy + P * 8, P * 4, P);
        }
        // Threshold marks near left/right edges
        for (let r = 0; r < 3; r++) {
            const ty = gy + P * 7 + r * P;
            ctx.fillRect(P * 3, ty, P * 4, P);
            ctx.fillRect(Math.max(0, snap(W - P * 7, P)), ty, P * 4, P);
        }
        // Softly blinking runway edge lights
        const lightPhase = Math.floor(t * 2.4) % 2;
        for (let i = 0, x = P * 6; x < W - P * 4; x += P * 14, i++) {
            const isAlt = (i + lightPhase) % 2 === 0;
            ctx.fillStyle = isAlt ? '#38bdf8' : '#fde047';
            ctx.fillRect(x, gy + P * 6, P, P);
            ctx.fillStyle = isAlt ? '#fde047' : '#38bdf8';
            ctx.fillRect(x, gy + P * 10, P, P);
        }

        // Foreground soil fill below runway
        ctx.fillStyle = '#0c1c16';
        ctx.fillRect(0, gy + P * 11, W, Math.max(40, H - gy));

        // Pixel facilities anchored to pad
        const u = Math.max(2, Math.round(P * sc));
        const ox = snap(rx, P);

        // Vehicle Assembly Building (left)
        pRect(ox - 104 * u, gy - 28 * u, 34 * u, 28 * u, P, '#263449');
        pRect(ox - 104 * u, gy - 28 * u, 34 * u, 3 * u, P, '#475569');
        pRect(ox - 92 * u, gy - 22 * u, 12 * u, 22 * u, P, '#0f172a');
        for (let r = 0; r < 3; r++) {
            pRect(ox - 76 * u, gy - 21 * u + r * 5 * u, 3 * u, 2 * u, P, '#fde047');
        }

        // Cryogenic tanks (right)
        for (let i = 0; i < 2; i++) {
            const tx = ox + (60 + i * 16) * u;
            pRect(tx, gy - 11 * u, 10 * u, 10 * u, P, '#cbd5e1');
            pRect(tx + u, gy - 13 * u, 8 * u, 2 * u, P, '#e2e8f0');
            pRect(tx + 7 * u, gy - 11 * u, 3 * u, 10 * u, P, '#64748b');
        }
        pRect(ox + 42 * u, gy - 2 * u, 22 * u, u, P, '#94a3b8');

        // Lightning masts with blinking pixel beacons
        const beaconOn = Math.sin(t * 3.2) > 0.2;
        for (const mx of [-50, 50]) {
            pRect(ox + mx * u, gy - 36 * u, u, 36 * u, P, '#94a3b8');
            pRect(ox + mx * u - u * 0.5, gy - 37 * u, 2 * u, 2 * u, P, beaconOn ? '#ef4444' : '#7f1d1d');
        }

        // Cozy pixel palm silhouettes far left/right
        for (const pxOff of [-130, 124]) {
            const px = ox + pxOff * u;
            const sway = Math.sin(t * 1.4 + pxOff) > 0.3 ? u : 0;
            pRect(px, gy - 10 * u, 2 * u, 10 * u, P, '#78350f');
            pRect(px - 3 * u + sway, gy - 12 * u, 8 * u, 2 * u, P, '#16a34a');
            pRect(px - u + sway, gy - 14 * u, 4 * u, 2 * u, P, '#22c55e');
        }

        // Ignition glow wash on ground
        if (ignitionFlare > 0.05 || (burning && alt < 18)) {
            const ga = clamp(Math.max(ignitionFlare, burning ? 0.6 : 0), 0, 1);
            ctx.fillStyle = `rgba(251,146,60,${(0.28 * ga).toFixed(3)})`;
            pRect(ox - 54 * u, gy - 4 * u, 108 * u, 8 * u, P);
        }
    }

    // ---------------- Launch-Pad Random Events ----------------
    function updatePadEvents(W, H, alt, dt, nowSec, layout) {
        if (alt >= 25) {
            padEvent = null;
            return;
        }
        const P = layout.P;
        const sc = layout.scale;
        const padScrollY = alt * 28 * sc;
        const groundY = layout.padRestY + 42 * sc + padScrollY;
        const runwayY = groundY + P * 8;
        const mountainRidgeY = groundY - padScrollY * 0.45 - 48 * sc;

        if (!padEvent) {
            if (alt < 2.5) {
                padEventTimer -= dt;
                if (padEventTimer <= 0) {
                    if (Math.random() < 0.65) {
                        const pool = ['shuttle', 'fall', 'explode'].filter(k => k !== lastPadEventKind);
                        const kind = pool[Math.floor(Math.random() * pool.length)];
                        lastPadEventKind = kind;

                        if (kind === 'shuttle') {
                            const dir = Math.random() < 0.5 ? 1 : -1;
                            const startX = dir > 0 ? -70 : W + 70;
                            const startY = Math.max(68, runwayY - 135 * sc);
                            const touchX = dir > 0 ? W * 0.28 : W * 0.72;
                            padEvent = {
                                kind: 'shuttle',
                                phase: 'approach',
                                dir,
                                x: startX,
                                y: startY,
                                startX,
                                startY,
                                touchX,
                                runwayBaseOffset: P * 8,
                                progress: 0,
                                approachDur: 3.1,
                                vx: dir * (135 + Math.random() * 25),
                                rolloutTime: 0,
                                chuteOpen: false,
                                gearDown: false,
                                smoke: [],
                                smokeTimer: 0
                            };
                        } else if (kind === 'fall') {
                            const side = Math.random() < 0.5 ? -1 : 1;
                            const x = clamp(layout.centerX + side * (W * (0.24 + Math.random() * 0.16)), 60, W - 60);
                            padEvent = {
                                kind: 'fall',
                                phase: 'falling',
                                side,
                                x,
                                y: -24,
                                worldY: -24 + padScrollY * 0.55,
                                vx: -side * (24 + Math.random() * 22),
                                vy: 115 + Math.random() * 40,
                                rot: side * 0.3,
                                vrot: -side * (2.6 + Math.random() * 1.4),
                                impactTime: 0,
                                impactX: x,
                                impactY: mountainRidgeY,
                                trail: [],
                                trailTimer: 0,
                                plume: []
                            };
                        } else {
                            const side = Math.random() < 0.5 ? -1 : 1;
                            const x = clamp(layout.centerX + side * (W * (0.22 + Math.random() * 0.18)), 60, W - 60);
                            const startWorldY = mountainRidgeY + 12 * sc + padScrollY * 0.55;
                            padEvent = {
                                kind: 'explode',
                                phase: 'climb',
                                side,
                                x,
                                y: mountainRidgeY + 12 * sc,
                                worldY: startWorldY,
                                vx: side * (8 + Math.random() * 10),
                                vy: -(92 + Math.random() * 28),
                                age: 0,
                                climbDur: 1.2 + Math.random() * 0.7,
                                boomTime: 0,
                                boomX: x,
                                boomY: mountainRidgeY,
                                trail: [],
                                trailTimer: 0,
                                sparks: [],
                                clouds: []
                            };
                        }
                    } else {
                        padEventTimer = 6 + Math.random() * 4;
                    }
                }
            }
            return;
        }

        const ev = padEvent;
        if (ev.kind === 'shuttle') {
            ev.smokeTimer -= dt;
            for (let i = ev.smoke.length - 1; i >= 0; i--) {
                const s = ev.smoke[i];
                s.x += s.vx * dt;
                s.y += s.vy * dt;
                s.life -= s.decay * dt;
                if (s.life <= 0) ev.smoke.splice(i, 1);
            }

            if (ev.phase === 'approach') {
                ev.progress = clamp(ev.progress + dt / ev.approachDur, 0, 1);
                const e = 1 - Math.pow(1 - ev.progress, 2.0);
                ev.x = lerp(ev.startX, ev.touchX, ev.progress);
                // Smooth flare right before touchdown on the runway
                const yCurve = Math.pow(ev.progress, 0.78);
                ev.y = lerp(ev.startY, runwayY - P * 2, yCurve);
                if (ev.progress > 0.68) ev.gearDown = true;
                if (ev.progress >= 1) {
                    ev.phase = 'rollout';
                    ev.rolloutTime = 0;
                    ev.chuteOpen = true;
                    ev.vx = ev.dir * (165 * Math.max(0.75, sc * 0.9));
                    for (let i = 0; i < 6 && ev.smoke.length < 24; i++) {
                        ev.smoke.push({
                            x: ev.x - ev.dir * (4 + i * 2) * P,
                            y: runwayY - P,
                            vx: -ev.dir * (20 + Math.random() * 35),
                            vy: -(12 + Math.random() * 20),
                            life: 1,
                            decay: 0.7 + Math.random() * 0.4,
                            size: P * 2
                        });
                    }
                }
            } else if (ev.phase === 'rollout') {
                ev.rolloutTime += dt;
                ev.y = runwayY - P * 2;
                ev.x += ev.vx * dt;
                ev.vx *= Math.max(0.3, 1 - dt * 0.55);
                if (ev.smokeTimer <= 0 && ev.smoke.length < 24) {
                    ev.smokeTimer = 0.14;
                    ev.smoke.push({
                        x: ev.x - ev.dir * P * 4,
                        y: runwayY - P,
                        vx: -ev.dir * (12 + Math.random() * 18),
                        vy: -(6 + Math.random() * 12),
                        life: 0.85,
                        decay: 0.95,
                        size: P * (Math.random() < 0.5 ? 2 : 1)
                    });
                }
                const minSpeed = 52 * Math.max(0.75, sc * 0.9);
                if (Math.abs(ev.vx) <= minSpeed || ev.rolloutTime > 2.6) {
                    ev.phase = 'taxi';
                    ev.chuteOpen = false;
                    ev.vx = ev.dir * minSpeed;
                }
            } else {
                ev.y = runwayY - P * 2;
                ev.x += ev.vx * dt;
                if ((ev.dir > 0 && ev.x > W + 90) || (ev.dir < 0 && ev.x < -90)) {
                    padEvent = null;
                    padEventTimer = 11 + Math.random() * 9;
                }
            }
        } else if (ev.kind === 'fall') {
            ev.trailTimer -= dt;
            for (let i = ev.trail.length - 1; i >= 0; i--) {
                const tr = ev.trail[i];
                tr.y -= 6 * dt;
                tr.life -= tr.decay * dt;
                if (tr.life <= 0) ev.trail.splice(i, 1);
            }
            if (ev.phase === 'falling') {
                ev.x += ev.vx * dt;
                ev.vy += 40 * dt;
                ev.worldY += ev.vy * dt;
                ev.y = ev.worldY - padScrollY * 0.55;
                ev.rot += ev.vrot * dt;
                if (ev.trailTimer <= 0) {
                    ev.trailTimer = 0.045;
                    if (ev.trail.length >= 36) ev.trail.shift();
                    ev.trail.push({
                        x: ev.x + (Math.random() - 0.5) * P * 2,
                        y: ev.y,
                        ember: Math.random() < 0.35,
                        life: 1,
                        decay: 0.72
                    });
                }
                if (ev.y >= mountainRidgeY + 6 * sc) {
                    ev.phase = 'impact';
                    ev.impactTime = 0;
                    ev.impactX = ev.x;
                    ev.impactY = mountainRidgeY + 4 * sc;
                    for (let i = 0; i < 10; i++) {
                        ev.plume.push({
                            x: ev.impactX + (Math.random() - 0.5) * P * 10,
                            y: ev.impactY,
                            vx: (Math.random() - 0.5) * 20,
                            vy: -(18 + Math.random() * 28),
                            life: 1,
                            decay: 0.42 + Math.random() * 0.18,
                            size: P * (2 + Math.floor(Math.random() * 2))
                        });
                    }
                }
            } else {
                ev.impactTime += dt;
                for (let i = ev.plume.length - 1; i >= 0; i--) {
                    const pl = ev.plume[i];
                    pl.x += pl.vx * dt;
                    pl.y += pl.vy * dt;
                    pl.vy *= (1 - dt * 0.6);
                    pl.life -= pl.decay * dt;
                    if (pl.life <= 0) ev.plume.splice(i, 1);
                }
                if (ev.impactTime >= 2.2) {
                    padEvent = null;
                    padEventTimer = 11 + Math.random() * 9;
                }
            }
        } else if (ev.kind === 'explode') {
            ev.trailTimer -= dt;
            for (let i = ev.trail.length - 1; i >= 0; i--) {
                const tr = ev.trail[i];
                tr.life -= tr.decay * dt;
                if (tr.life <= 0) ev.trail.splice(i, 1);
            }
            if (ev.phase === 'climb') {
                ev.age += dt;
                ev.x += (ev.vx + Math.sin(ev.age * 16) * 14) * dt;
                ev.worldY += ev.vy * dt;
                ev.y = ev.worldY - padScrollY * 0.55;
                if (ev.trailTimer <= 0) {
                    ev.trailTimer = 0.05;
                    if (ev.trail.length >= 30) ev.trail.shift();
                    ev.trail.push({ x: ev.x, y: ev.y + P * 3, life: 1, decay: 0.62 });
                }
                if (ev.age >= ev.climbDur) {
                    ev.phase = 'boom';
                    ev.boomTime = 0;
                    ev.boomX = ev.x;
                    ev.boomY = ev.y;
                    const sparkCount = 14 + Math.floor(Math.random() * 5);
                    for (let i = 0; i < sparkCount; i++) {
                        const ang = (Math.PI * 2 * i) / sparkCount + (Math.random() - 0.5) * 0.3;
                        const spd = 36 + Math.random() * 72;
                        ev.sparks.push({
                            x: ev.boomX,
                            y: ev.boomY,
                            vx: Math.cos(ang) * spd,
                            vy: Math.sin(ang) * spd - 12,
                            life: 1,
                            decay: 0.48 + Math.random() * 0.34,
                            color: i % 3 === 0 ? '#fef08a' : (i % 3 === 1 ? '#fb923c' : '#ef4444')
                        });
                    }
                    for (let i = 0; i < 8; i++) {
                        ev.clouds.push({
                            x: ev.boomX + (Math.random() - 0.5) * P * 8,
                            y: ev.boomY + (Math.random() - 0.5) * P * 6,
                            vx: (Math.random() - 0.5) * 14,
                            vy: -(8 + Math.random() * 14),
                            life: 1,
                            decay: 0.34 + Math.random() * 0.14,
                            r: P * (2 + Math.floor(Math.random() * 2))
                        });
                    }
                }
            } else {
                ev.boomTime += dt;
                for (let i = ev.sparks.length - 1; i >= 0; i--) {
                    const sp = ev.sparks[i];
                    sp.x += sp.vx * dt;
                    sp.y += sp.vy * dt;
                    sp.vy += 48 * dt;
                    sp.life -= sp.decay * dt;
                    if (sp.life <= 0) ev.sparks.splice(i, 1);
                }
                for (let i = ev.clouds.length - 1; i >= 0; i--) {
                    const cl = ev.clouds[i];
                    cl.x += cl.vx * dt;
                    cl.y += cl.vy * dt;
                    cl.life -= cl.decay * dt;
                    if (cl.life <= 0) ev.clouds.splice(i, 1);
                }
                if (ev.boomTime >= 2.8) {
                    padEvent = null;
                    padEventTimer = 11 + Math.random() * 9;
                }
            }
        }
    }

    function drawPadBgEvent(W, H, alt, layout, nowSec) {
        if (!padEvent || alt >= 25 || (padEvent.kind !== 'fall' && padEvent.kind !== 'explode')) return;
        const P = layout.P;
        const ev = padEvent;
        ctx.save();

        if (ev.kind === 'fall') {
            // Smoke & ember trail
            for (const tr of ev.trail) {
                ctx.globalAlpha = clamp(tr.life * 0.65, 0, 1);
                pRect(tr.x, tr.y, P * 2, P * 2, P, tr.ember ? '#fb923c' : '#94a3b8');
            }
            ctx.globalAlpha = 1;
            if (ev.phase === 'falling') {
                ctx.save();
                ctx.translate(snap(ev.x, P), snap(ev.y, P));
                ctx.rotate(Math.round(ev.rot / 0.26) * 0.26);
                pRect(-P, -P * 3, P * 2, P * 5, P, '#e2e8f0');
                pRect(-P, -P * 4, P * 2, P, P, '#f97316');
                pRect(-P * 2, P, P, P * 2, P, '#64748b');
                pRect(P, P, P, P * 2, P, '#64748b');
                // Faint falling tail flame
                pRect(-P * 0.5, P * 2, P, P * 2, P, (Math.floor(nowSec * 14) % 2 === 0) ? '#fde047' : '#f97316');
                ctx.restore();
            } else {
                const glow = clamp(1 - ev.impactTime / 1.4, 0, 1);
                if (glow > 0.05) {
                    ctx.globalAlpha = glow * 0.55;
                    pCircle(ev.impactX, ev.impactY, P * (6 + (1 - glow) * 10), P, '#f97316');
                    ctx.globalAlpha = glow * 0.85;
                    pCircle(ev.impactX, ev.impactY, P * (3 + (1 - glow) * 5), P, '#fef08a');
                }
                for (const pl of ev.plume) {
                    ctx.globalAlpha = clamp(pl.life * 0.72, 0, 1);
                    pRect(pl.x - pl.size * 0.5, pl.y - pl.size * 0.5, pl.size, pl.size, P, pl.life > 0.6 ? '#cbd5e1' : '#64748b');
                }
            }
        } else if (ev.kind === 'explode') {
            for (const tr of ev.trail) {
                ctx.globalAlpha = clamp(tr.life * 0.55, 0, 1);
                pRect(tr.x, tr.y, P, P * 2, P, '#cbd5e1');
            }
            ctx.globalAlpha = 1;
            if (ev.phase === 'climb') {
                const bx = snap(ev.x, P);
                const by = snap(ev.y, P);
                pRect(bx - P, by - P * 2, P * 2, P * 4, P, '#f1f5f9');
                pRect(bx - P, by - P * 3, P * 2, P, P, '#f97316');
                pRect(bx, by + P * 2, P, P * 2, P, (Math.floor(nowSec * 18) % 2 === 0) ? '#fef08a' : '#fb923c');
            } else {
                const bt = ev.boomTime;
                // Expanding stepped pixel shockwave ring
                if (bt < 1.1) {
                    ctx.globalAlpha = clamp(1 - bt / 1.1, 0, 1) * 0.75;
                    pRing(ev.boomX, ev.boomY, P * (3 + bt * 24), P, '#fde047', P);
                }
                // White -> yellow -> orange -> red stepped fireball
                if (bt < 0.75) {
                    const f = 1 - bt / 0.75;
                    ctx.globalAlpha = clamp(f * 1.1, 0, 1);
                    pCircle(ev.boomX, ev.boomY, P * (4 + (1 - f) * 5), P, '#ef4444');
                    pCircle(ev.boomX, ev.boomY, P * (3 + (1 - f) * 3.5), P, '#f97316');
                    pCircle(ev.boomX, ev.boomY, P * (2 + (1 - f) * 2), P, '#fde047');
                    if (bt < 0.25) {
                        pCircle(ev.boomX, ev.boomY, P * 2, P, '#ffffff');
                    }
                }
                // Falling glowing spark debris arcs
                for (const sp of ev.sparks) {
                    ctx.globalAlpha = clamp(sp.life, 0, 1);
                    pRect(sp.x, sp.y, P, P, P, sp.color);
                }
                // Lingering gray smoke puff cloud
                for (const cl of ev.clouds) {
                    ctx.globalAlpha = clamp(cl.life * 0.58, 0, 1);
                    pCircle(cl.x, cl.y, cl.r, P, '#64748b');
                }
            }
        }
        ctx.restore();
    }

    function drawPadFgEvent(W, H, alt, layout) {
        if (!padEvent || alt >= 25 || padEvent.kind !== 'shuttle') return;
        const P = layout.P;
        const ev = padEvent;
        const dir = ev.dir;
        const ox = snap(ev.x, P);
        const oy = snap(ev.y, P);

        ctx.save();
        // Tire smoke puffs
        for (const s of ev.smoke) {
            ctx.globalAlpha = clamp(s.life * 0.65, 0, 1);
            pRect(s.x - s.size * 0.5, s.y - s.size * 0.5, s.size, s.size, P, '#e2e8f0');
        }
        ctx.globalAlpha = 1;

        // Checkered orange & white pixel drag chute during rollout
        if (ev.chuteOpen) {
            const tetherStart = ox - dir * P * 9;
            const chuteX = ox - dir * P * 20;
            // Tether line
            ctx.fillStyle = '#cbd5e1';
            const minTx = Math.min(tetherStart, chuteX + dir * P * 3);
            ctx.fillRect(snap(minTx, P), oy - P * 2, snap(Math.abs(tetherStart - (chuteX + dir * P * 3)), P) + P, P);
            // Checkered canopy
            for (let r = 0; r < 3; r++) {
                for (let c = 0; c < 3; c++) {
                    const color = (r + c) % 2 === 0 ? '#f97316' : '#f8fafc';
                    pRect(chuteX - P + c * P, oy - P * 3 + r * P, P, P, P, color);
                }
            }
        }

        // Draw iconic pixel Space Shuttle orbiter (flipped cleanly by dir)
        ctx.translate(ox, oy);
        if (dir < 0) ctx.scale(-1, 1);

        // Landing gear struts & wheels
        if (ev.gearDown || ev.phase !== 'approach') {
            pRect(-P * 4, P * 1, P, P * 2, P, '#94a3b8');
            pRect(P * 5, P * 1, P, P * 2, P, '#94a3b8');
            pRect(-P * 5, P * 2, P * 2, P, P, '#0f172a');
            pRect(P * 4, P * 2, P * 2, P, P, '#0f172a');
        }

        // Vertical tail fin
        pRect(-P * 9, -P * 6, P * 3, P * 4, P, '#f8fafc');
        pRect(-P * 8, -P * 6, P * 2, P, P, '#cbd5e1');
        // Swept delta wing
        pRect(-P * 8, -P * 2, P * 9, P * 2, P, '#e2e8f0');
        pRect(-P * 8, -P * 1, P * 10, P, P, '#1e293b');
        // Main white orbiter fuselage
        pRect(-P * 9, -P * 3, P * 16, P * 3, P, '#f8fafc');
        // Cockpit nose taper & dark window
        pRect(P * 6, -P * 3, P * 2, P * 2, P, '#f8fafc');
        pRect(P * 5, -P * 3, P * 2, P, P, '#0ea5e9');
        pRect(P * 8, -P * 2, P * 2, P * 2, P, '#1e293b');
        // Black thermal belly tile
        pRect(-P * 9, 0, P * 18, P, P, '#0f172a');
        // Engine bells
        pRect(-P * 10, -P * 2, P, P * 2, P, '#475569');
        ctx.restore();
    }

    function drawLaunchPadAndTower(rx, layout, W, H, alt, burning) {
        if (alt > 46) return;
        const P = layout.P;
        const sc = layout.scale;
        const padScrollY = alt * 28 * sc;
        const groundY = layout.padRestY + 42 * sc + padScrollY;
        if (groundY > H + 210) return;

        drawGroundScenery(rx, layout, W, H, alt, groundY, burning);

        const u = Math.max(2, Math.round(P * sc));
        const ox = snap(rx, P);
        const gy = snap(groundY, P);

        // Stepped concrete launch pad apron
        pRect(ox - 34 * u, gy - 2 * u, 68 * u, 3 * u, P, '#475569');
        pRect(ox - 40 * u, gy + u, 80 * u, 3 * u, P, '#334155');
        // Caution stripes
        for (let m = -30; m < 30; m += 8) {
            pRect(ox + m * u, gy + u, 4 * u, u, P, '#facc15');
        }
        // Flame trench
        pRect(ox - 12 * u, gy, 24 * u, 4 * u, P, '#090d16');
        if (ignitionFlare > 0.05 || (burning && alt < 18)) {
            const ga = clamp(Math.max(ignitionFlare, burning ? 0.72 : 0), 0, 1);
            pRect(ox - 16 * u, gy - u, 32 * u, 4 * u, P, `rgba(249,115,22,${(0.65 * ga).toFixed(3)})`);
            pRect(ox - 10 * u, gy, 20 * u, 2 * u, P, `rgba(254,240,138,${(0.9 * ga).toFixed(3)})`);
        }

        // Hold-down clamps
        pRect(ox - 9 * u, gy - 4 * u, 2 * u, 3 * u, P, '#64748b');
        pRect(ox + 7 * u, gy - 4 * u, 2 * u, 3 * u, P, '#64748b');

        // Red-and-white pixel gantry tower
        const tx = ox - 23 * u;
        const towerSegs = 7;
        const segH = 7 * u;
        for (let s = 0; s < towerSegs; s++) {
            const sy = gy - (s + 1) * segH;
            const col = s % 2 === 0 ? '#dc2626' : '#f1f5f9';
            pRect(tx, sy, 2 * u, segH, P, col);
            pRect(tx + 6 * u, sy, 2 * u, segH, P, col);
            pRect(tx + 2 * u, sy, 4 * u, u, P, col);
            pRect(tx + 3 * u, sy + 3 * u, 2 * u, 2 * u, P, '#fde047');
        }
        const towerTop = gy - towerSegs * segH;
        // Lightning mast + blinking beacon
        pRect(tx + 3 * u, towerTop - 7 * u, u, 7 * u, P, '#cbd5e1');
        pRect(tx + 3 * u, towerTop - 9 * u, 2 * u, 2 * u, P, Math.sin(performance.now() / 280) > 0 ? '#ef4444' : '#7f1d1d');

        // Retracting pixel service arms
        const retract = smoothstep(0.2, 10, alt);
        const armRaise = Math.round(retract * 9) * u;
        pRect(tx + 8 * u, towerTop + 10 * u - armRaise, Math.max(2 * u, Math.round((11 - retract * 7) * u)), 2 * u, P, '#e2e8f0');
        pRect(tx + 8 * u, towerTop + 26 * u - armRaise * 0.8, Math.max(2 * u, Math.round((10 - retract * 6) * u)), 2 * u, P, '#38bdf8');
    }

    // ---------------- Cozy Pixel-Art Multi-Stage Rocket ----------------
    function drawRocket(rx, ry, stgNum, idleOnPad, boost, isGemActive, alt, burning, scale, P, accent) {
        const pal = accent || localRocketAccent || ROCKET_PALETTES[0];
        const u = Math.max(2, Math.round(P * (scale || 1)));
        const ox = Math.round(rx);
        const oy = Math.round(ry);
        const nowSec = performance.now() / 1000;
        const flick = Math.floor(nowSec * 18) % 3;
        const rect = (x, y, w, h, color) => {
            if (color) ctx.fillStyle = color;
            ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
        };

        // Chunky pixel-art exhaust flame + stepped Mach shock diamonds
        if (!idleOnPad) {
            const nozzleY = oy + (stgNum === 4 ? 9 : (stgNum === 3 ? 11 : 13)) * u;
            const flameRows = stgNum === 4
                ? (12 + flick * 2 + Math.round(boost * 8))
                : (10 + flick * 3 + Math.round(boost * 14));

            if (stgNum === 4) {
                rect(ox - 2 * u, nozzleY, 4 * u, flameRows * u * 0.6, '#7dd3fc');
                rect(ox - u, nozzleY, 2 * u, flameRows * u, '#38bdf8');
                rect(ox - u, nozzleY, 2 * u, flameRows * u * 0.4, '#f0f9ff');
            } else {
                const cOuter = stgNum === 3 ? '#6366f1' : '#f97316';
                const cMid = stgNum === 3 ? '#38bdf8' : '#facc15';
                const cCore = '#fffbeb';
                for (let r = 0; r < flameRows; r++) {
                    const t = r / flameRows;
                    const halfW = Math.max(1, Math.round((1 - t * 0.85) * 3.8));
                    rect(ox - halfW * u, nozzleY + r * u, halfW * 2 * u, u, t < 0.35 ? cMid : cOuter);
                    if (t < 0.62) {
                        const coreW = Math.max(1, Math.round((1 - t) * 2.2));
                        rect(ox - coreW * u, nozzleY + r * u, coreW * 2 * u, u, cCore);
                    }
                }
                // Stepped pixel Mach shock diamonds pulsing downward
                if (burning || boost > 0.25) {
                    const shift = Math.floor(nowSec * 14) % 5;
                    for (let d = 0; d < 3; d++) {
                        const dy = nozzleY + (2 + shift + d * 5) * u;
                        if (dy < nozzleY + (flameRows - 1) * u) {
                            rect(ox - u, dy, 2 * u, u, '#ffffff');
                        }
                    }
                }
                // Twin SRB pixel flames
                if (stgNum === 1) {
                    [-7, 7].forEach(bx => {
                        const sRows = Math.round(flameRows * 0.78);
                        for (let r = 0; r < sRows; r++) {
                            const t = r / sRows;
                            const hw = t < 0.5 ? 2 : 1;
                            rect(ox + (bx - hw) * u, nozzleY + r * u, hw * 2 * u, u, t < 0.35 ? '#facc15' : '#f97316');
                            if (t < 0.4) rect(ox + bx * u - u * 0.5, nozzleY + r * u, u, u, '#fffbeb');
                        }
                    });
                }
            }
        }

        // Gem-burn stepped pixel aura
        if (!idleOnPad && isGemActive) {
            pRing(ox, oy, 22 * u, u, flick === 0 ? 'rgba(250,204,21,0.5)' : 'rgba(56,189,248,0.5)', u, 0, 0);
        }

        // Max-Q pixel vapor chevron (11..50 km)
        if (burning && alt > 11 && alt < 50) {
            const va = Math.sin(clamp((alt - 11) / 39, 0, 1) * Math.PI) * 0.65;
            const vc = `rgba(241,245,249,${va.toFixed(3)})`;
            for (let i = 0; i < 6; i++) {
                rect(ox - (i + 1) * 2 * u, oy - 22 * u + i * 2 * u, 2 * u, u, vc);
                rect(ox + i * 2 * u, oy - 22 * u + i * 2 * u, 2 * u, u, vc);
            }
        }

        // Stage 4: Pixel Solar-Wing Ion Cruiser
        if (stgNum === 4) {
            const drawWing = (wx) => {
                rect(ox + wx * u, oy - 2 * u, 11 * u, 6 * u, '#0284c7');
                rect(ox + (wx + 1) * u, oy - u, 9 * u, 4 * u, '#38bdf8');
                rect(ox + (wx + 4) * u, oy - 2 * u, u, 6 * u, '#0369a1');
                rect(ox + (wx + 7) * u, oy - 2 * u, u, 6 * u, '#0369a1');
            };
            drawWing(-16);
            drawWing(5);
            // Cruiser hull
            rect(ox - u, oy - 12 * u, 2 * u, 2 * u, '#ffffff');
            rect(ox - 2 * u, oy - 10 * u, 4 * u, 2 * u, '#e2e8f0');
            rect(ox - 4 * u, oy - 8 * u, 8 * u, 12 * u, '#f8fafc');
            rect(ox + u, oy - 8 * u, 3 * u, 12 * u, '#94a3b8');
            rect(ox - 4 * u, oy + 2 * u, 8 * u, 4 * u, pal.main);
            rect(ox - 2 * u, oy + 6 * u, 4 * u, 3 * u, '#334155');
            // Ion core sensor window
            rect(ox - u, oy - 4 * u, 2 * u, 2 * u, pal.glow);
            return;
        }

        // Stage 1: Twin Solid Rocket Boosters (SRBs)
        if (stgNum === 1) {
            [-7, 7].forEach(bx => {
                // Struts
                rect(ox + (bx > 0 ? 4 : -6) * u, oy - u, 2 * u, u, '#64748b');
                rect(ox + (bx > 0 ? 4 : -6) * u, oy + 8 * u, 2 * u, u, '#64748b');
                // SRB nosecone
                rect(ox + (bx - 1) * u, oy - 7 * u, 2 * u, 2 * u, pal.main);
                rect(ox + (bx - 2) * u, oy - 5 * u, 4 * u, 2 * u, pal.mid);
                // SRB body
                rect(ox + (bx - 2) * u, oy - 3 * u, 4 * u, 14 * u, '#e2e8f0');
                rect(ox + (bx + 1) * u, oy - 3 * u, u, 14 * u, '#94a3b8');
                rect(ox + (bx - 2) * u, oy + 6 * u, 4 * u, 2 * u, pal.main);
                // SRB nozzle
                rect(ox + (bx - 1.5) * u, oy + 11 * u, 3 * u, 2 * u, '#475569');
            });
        }

        // Delta fins (Stages 1 & 2)
        if (stgNum <= 2) {
            rect(ox - 7 * u, oy + 8 * u, 3 * u, 3 * u, pal.mid);
            rect(ox - 6 * u, oy + 5 * u, 2 * u, 3 * u, pal.main);
            rect(ox + 4 * u, oy + 8 * u, 3 * u, 3 * u, pal.dark);
            rect(ox + 4 * u, oy + 5 * u, 2 * u, 3 * u, pal.mid);
        }

        // Core hull (pixel-stepped nosecone + shaded cylindrical body)
        const topY = stgNum === 3 ? -12 : -18;
        const botY = stgNum === 3 ? 9 : 11;
        const noseCol = pal.main;
        const noseDark = pal.dark;

        // Stepped nosecone
        rect(ox - u, oy + (topY - 4) * u, 2 * u, 2 * u, noseCol);
        rect(ox - 2 * u, oy + (topY - 2) * u, 4 * u, 2 * u, noseCol);
        rect(ox - 3 * u, oy + topY * u, 6 * u, 2 * u, noseCol);
        rect(ox + u, oy + topY * u, 2 * u, 2 * u, noseDark);

        // Main hull body with 3-tone metallic shading
        const bodyH = (botY - topY - 2) * u;
        const bodyY = oy + (topY + 2) * u;
        rect(ox - 4 * u, bodyY, 8 * u, bodyH, '#f1f5f9');
        rect(ox - 3 * u, bodyY, 2 * u, bodyH, '#ffffff');
        rect(ox + 2 * u, bodyY, 2 * u, bodyH, '#94a3b8');

        // Interstage / thermal band (player accent stripe on stage 3+)
        rect(ox - 4 * u, oy + (stgNum === 3 ? 5 : -1) * u, 8 * u, 2 * u, stgNum === 3 ? pal.main : '#1e293b');
        // Crew / sensor porthole
        rect(ox - 2 * u, bodyY + 4 * u, 4 * u, 4 * u, '#0f172a');
        rect(ox - u, bodyY + 5 * u, 2 * u, 2 * u, pal.glow);
        rect(ox - u, bodyY + 5 * u, u, u, '#e0f2fe');
        // Main engine bell
        rect(ox - 3 * u, oy + botY * u, 6 * u, 2 * u, '#475569');
        rect(ox - 2 * u, oy + (botY + 1) * u, 4 * u, u, '#1e293b');
    }

    // ---------------- Stall Mishaps & Multi-Player Opponent Rockets ----------------
    function createMishap(kind) {
        const k = (kind === 'explode' || kind === 'small-explode' || kind === 'fall' || kind === 'misfire')
            ? kind
            : 'misfire';
        const sparks = [];
        if (k === 'explode') {
            for (let i = 0; i < 18; i++) {
                const ang = (Math.PI * 2 * i) / 18 + (Math.random() - 0.5) * 0.25;
                const spd = 48 + Math.random() * 110;
                sparks.push({
                    x: 0,
                    y: 0,
                    vx: Math.cos(ang) * spd,
                    vy: Math.sin(ang) * spd - 16,
                    life: 1,
                    decay: 0.58 + Math.random() * 0.35,
                    color: i % 3 === 0 ? '#fef08a' : (i % 3 === 1 ? '#fb923c' : '#ef4444')
                });
            }
        } else if (k === 'small-explode') {
            for (let i = 0; i < 10; i++) {
                const ang = (Math.PI * 2 * i) / 10 + (Math.random() - 0.5) * 0.3;
                const spd = 34 + Math.random() * 70;
                sparks.push({
                    x: (Math.random() - 0.5) * 6,
                    y: 12,
                    vx: Math.cos(ang) * spd,
                    vy: Math.sin(ang) * spd + 12,
                    life: 1,
                    decay: 0.78 + Math.random() * 0.32,
                    color: i % 2 === 0 ? '#fef08a' : '#f97316'
                });
            }
        }
        const dur = k === 'small-explode' ? 1.9 : (k === 'misfire' ? 2.0 : 2.4);
        return { kind: k, time: 0, dur, sparks, smoke: [], smokeTimer: 0 };
    }

    function stepMishap(m, dt) {
        if (!m) return null;
        m.time += dt;
        m.smokeTimer -= dt;
        if (m.kind === 'misfire' && m.smokeTimer <= 0 && m.smoke.length < 18) {
            m.smokeTimer = 0.085;
            const cough = Math.floor(m.time * 12) % 2 === 0;
            m.smoke.push({
                x: (Math.random() - 0.5) * 10,
                y: 14 + Math.random() * 8,
                vx: (Math.random() - 0.5) * 28,
                vy: 28 + Math.random() * 26,
                life: 1,
                decay: cough ? 1.1 : 1.35,
                color: cough ? '#475569' : '#64748b'
            });
            if (cough && m.sparks.length < 16) {
                m.sparks.push({
                    x: (Math.random() - 0.5) * 6,
                    y: 14,
                    vx: (Math.random() - 0.5) * 52,
                    vy: 56 + Math.random() * 48,
                    life: 0.75,
                    decay: 1.85,
                    color: Math.random() < 0.5 ? '#fde047' : '#f97316'
                });
            }
        } else if (m.kind === 'small-explode' && m.smokeTimer <= 0 && m.smoke.length < 16) {
            m.smokeTimer = 0.09;
            m.smoke.push({
                x: (Math.random() - 0.5) * 12,
                y: 10 + (Math.random() - 0.5) * 6,
                vx: (Math.random() - 0.5) * 24,
                vy: 14 + Math.random() * 20,
                life: 1,
                decay: 1.0,
                color: '#475569'
            });
        } else if (m.kind === 'fall' && m.smokeTimer <= 0 && m.smoke.length < 18) {
            m.smokeTimer = 0.08;
            m.smoke.push({
                x: (Math.random() - 0.5) * 8,
                y: -6 + (Math.random() - 0.5) * 6,
                vx: (Math.random() - 0.5) * 18,
                vy: -36 - Math.random() * 24,
                life: 1,
                decay: 1.05,
                color: '#94a3b8'
            });
        }
        for (let i = m.smoke.length - 1; i >= 0; i--) {
            const s = m.smoke[i];
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            s.life -= s.decay * dt;
            if (s.life <= 0) m.smoke.splice(i, 1);
        }
        for (let i = m.sparks.length - 1; i >= 0; i--) {
            const sp = m.sparks[i];
            sp.x += sp.vx * dt;
            sp.y += sp.vy * dt;
            sp.vy += 85 * dt;
            sp.life -= sp.decay * dt;
            if (sp.life <= 0) m.sparks.splice(i, 1);
        }
        return m.time >= m.dur ? null : m;
    }

    function drawRocketWithMishap(rx, ry, stgNum, idleOnPad, boost, isGemActive, alt, burning, scale, P, accent, mishap) {
        if (!mishap) {
            drawRocket(rx, ry, stgNum, idleOnPad, boost, isGemActive, alt, burning, scale, P, accent);
            return;
        }
        const sc = scale || 1;
        const t = clamp(mishap.time / mishap.dur, 0, 1);
        const ox = snap(rx, P);
        const oy = snap(ry, P);

        if (mishap.kind === 'explode') {
            const bt = mishap.time;
            if (bt < 1.1) {
                ctx.save();
                ctx.globalAlpha = clamp(1 - bt / 1.1, 0, 1) * 0.82;
                pRing(ox, oy, P * (3 + bt * 26) * sc, P, '#fde047', P);
                ctx.restore();
            }
            if (bt < 0.85) {
                const f = 1 - bt / 0.85;
                ctx.save();
                ctx.globalAlpha = clamp(f * 1.1, 0, 1);
                pCircle(ox, oy, P * (5 + (1 - f) * 6) * sc, P, '#ef4444');
                pCircle(ox, oy, P * (3.5 + (1 - f) * 4) * sc, P, '#f97316');
                pCircle(ox, oy, P * (2 + (1 - f) * 2.5) * sc, P, '#fde047');
                if (bt < 0.25) pCircle(ox, oy, P * 2.2 * sc, P, '#ffffff');
                ctx.restore();
            }
            ctx.save();
            for (const sp of mishap.sparks) {
                ctx.globalAlpha = clamp(sp.life, 0, 1);
                pRect(ox + sp.x * sc, oy + sp.y * sc, P, P, P, sp.color);
            }
            ctx.restore();
            // Rocket blinks back in after the first 1.1s for the next burn
            if (bt >= 1.1 && Math.floor(bt * 12) % 2 === 0) {
                drawRocket(rx, ry, stgNum, true, 0, false, alt, false, scale, P, accent);
            }
            return;
        }

        if (mishap.kind === 'misfire') {
            const coughOffX = (Math.floor(t * 28) % 2 === 0 ? 1 : -1) * P * (1 - t);
            const coughOffY = (Math.floor(t * 16) % 3 === 0 ? -P : 0) * (1 - t * 0.7);
            const mx = snap(ox + coughOffX, P);
            const my = snap(oy + coughOffY, P);

            // Smoke cough puffs
            ctx.save();
            for (const s of mishap.smoke) {
                ctx.globalAlpha = clamp(s.life * 0.65, 0, 1);
                pRect(mx + s.x * sc, my + s.y * sc, P * 2, P * 2, P, s.color || '#475569');
            }
            ctx.restore();

            // Rocket stays upright & grounded
            drawRocket(mx, my, stgNum, true, 0, false, alt, false, scale, P, accent);

            // Intermittent sputter flame pixels at the nozzle
            const sputterOn = (Math.floor(t * 22) % 3 === 0) && t < 0.85;
            if (sputterOn) {
                const u = Math.max(2, Math.round(P * sc));
                const ny = my + (stgNum === 4 ? 9 : (stgNum === 3 ? 11 : 13)) * u;
                ctx.fillStyle = '#f97316';
                ctx.fillRect(Math.round(mx - u), Math.round(ny), 2 * u, 2 * u);
                ctx.fillStyle = '#fde047';
                ctx.fillRect(Math.round(mx - Math.round(u * 0.5)), Math.round(ny), u, u);
            }
            ctx.save();
            for (const sp of mishap.sparks) {
                ctx.globalAlpha = clamp(sp.life, 0, 1);
                pRect(mx + sp.x * sc, my + sp.y * sc, P, P, P, sp.color);
            }
            ctx.restore();
            return;
        }

        if (mishap.kind === 'small-explode') {
            const bt = mishap.time;
            const recoilY = bt < 0.35 ? -Math.sin((bt / 0.35) * Math.PI) * 8 * sc : 0;
            const jitterX = bt < 0.5 ? (Math.floor(bt * 30) % 2 === 0 ? P : -P) : 0;
            const bx = snap(ox + jitterX, P);
            const by = snap(oy + recoilY, P);
            const nozzleY = snap(by + 12 * Math.max(2, Math.round(P * sc)), P);

            // Trailing smoke
            ctx.save();
            for (const s of mishap.smoke) {
                ctx.globalAlpha = clamp(s.life * 0.62, 0, 1);
                pRect(bx + s.x * sc, by + s.y * sc, P * 2, P * 2, P, s.color || '#475569');
            }
            ctx.restore();

            // Rocket hull stays visible
            drawRocket(bx, by, stgNum, true, 0, false, alt, false, scale, P, accent);

            // Compact thruster blowback blast
            if (bt < 0.65) {
                ctx.save();
                ctx.globalAlpha = clamp(1 - bt / 0.65, 0, 1) * 0.78;
                pRing(bx, nozzleY, P * (2 + bt * 18) * sc, P, '#fde047', P);
                ctx.restore();
            }
            if (bt < 0.45) {
                const f = 1 - bt / 0.45;
                ctx.save();
                ctx.globalAlpha = clamp(f * 1.1, 0, 1);
                pCircle(bx, nozzleY, P * (3.2 + (1 - f) * 2.5) * sc, P, '#f97316');
                pCircle(bx, nozzleY, P * (1.8 + (1 - f) * 1.4) * sc, P, '#fde047');
                ctx.restore();
            }
            ctx.save();
            for (const sp of mishap.sparks) {
                ctx.globalAlpha = clamp(sp.life, 0, 1);
                pRect(bx + sp.x * sc, by + sp.y * sc, P, P, P, sp.color);
            }
            ctx.restore();
            return;
        }

        // 'fall' mishap
        const drop = t < 0.72 ? Math.sin((t / 0.72) * Math.PI * 0.5) : 1 - (t - 0.72) / 0.28;
        const offY = drop * 140 * sc;
        const rot = t < 0.72 ? Math.min(1, t * 2.2) * 2.3 : (1 - (t - 0.72) / 0.28) * 2.3;

        // Trailing smoke puffs
        ctx.save();
        for (const s of mishap.smoke) {
            ctx.globalAlpha = clamp(s.life * 0.58, 0, 1);
            pRect(ox + s.x * sc, oy + offY + s.y * sc, P * 2, P * 2, P, s.color || '#94a3b8');
        }
        ctx.restore();

        ctx.save();
        ctx.translate(ox, snap(oy + offY, P));
        ctx.rotate(rot);
        drawRocket(0, 0, stgNum, true, 0, false, alt, false, scale, P, accent);
        ctx.restore();
    }

    function computePeerBurnDuration(fromAlt, toAlt) {
        const km = Math.max(0, toAlt - fromAlt);
        const orbitOverlapKm = Math.max(0, Math.min(toAlt, 400) - Math.min(fromAlt, 400));
        const orbitFrac = km > 0 ? orbitOverlapKm / km : 0;
        const padWeightSec = fromAlt < 45 ? 1.35 : 0;
        const orbitWeightSec = orbitFrac * 1.4;
        const baseDur = Math.max(1.85, Math.min(3.3, 1.85 + km / 460));
        return Math.min(5.5, baseDur + padWeightSec + orbitWeightSec);
    }

    function drawPeerRockets(layout, W, H, rx, ry, dt, nowSec) {
        if (!peerRockets.length) return;
        const P = layout.P;
        const sc = layout.scale;
        const nowMs = performance.now();
        const activePeers = peerRockets.filter(p => p && !p.left);
        if (!activePeers.length) return;

        const baseOffsets = layout.isMobile ? [-82, 82, -138] : [-132, 132, -238];
        const laneScale = Math.max(0.65, sc);

        for (let i = 0; i < activePeers.length; i++) {
            const peer = activePeers[i];
            if (peer.burn) {
                const t = clamp((nowMs - peer.burn.startTime) / Math.max(1, peer.burn.durationSec * 1000), 0, 1);
                if (t >= 1) {
                    peer.dispAlt = peer.burn.toAlt;
                    peer.burn = null;
                } else {
                    peer.dispAlt = computeBurnAltitude(peer.burn, t);
                }
            } else if (Math.abs(peer.targetAlt - peer.dispAlt) > 0.5) {
                peer.dispAlt += (peer.targetAlt - peer.dispAlt) * Math.min(1, dt * 2.2);
            } else {
                peer.dispAlt = peer.targetAlt;
            }
            if (peer.mishap) {
                peer.mishap = stepMishap(peer.mishap, dt);
            }

            const laneOffset = baseOffsets[i % baseOffsets.length] * laneScale;
            const px = clamp(rx + laneOffset, layout.leftEdge + 40, layout.rightEdge - 40);
            const deltaAlt = peer.dispAlt - displayAlt;
            const shortName = String(peer.name || 'Peer').slice(0, 10);
            const altText = `${Math.round(peer.dispAlt)} km`;

            // True world-anchored vertical position (unlaunched peers stay on Earth's pad!)
            let rawPy;
            if (peer.dispAlt < 0.5) {
                rawPy = layout.padRestY + displayAlt * 28 * sc;
            } else if (displayAlt < 0.5) {
                rawPy = layout.padRestY - peer.dispAlt * 28 * sc;
            } else {
                rawPy = ry - deltaAlt * 1.45 * sc;
            }

            const onScreen = rawPy >= 64 && rawPy <= H - 56;
            if (onScreen) {
                const py = rawPy;
                const pScale = sc * 0.78;
                const pStage = stageNumForAlt(peer.dispAlt);
                const pBurning = Boolean(peer.burn || peer.burning);
                const pIdle = peer.dispAlt < 0.35 && !pBurning;

                if (peer.burn && peer.dispAlt < 16) {
                    spawnTrenchSmoke(px, layout.padRestY + 42 * sc + displayAlt * 28 * sc, 0.55, pScale);
                }
                drawRocketWithMishap(px, py, pStage, pIdle, pBurning ? 0.85 : 0, false, peer.dispAlt, pBurning, pScale, P, peer.accent, peer.mishap);

                // Nameplate tag below peer rocket
                ctx.save();
                ctx.font = '700 10px "JetBrains Mono", monospace';
                const label = `${shortName} · ${peer.dispAlt < 0.5 ? 'On Pad' : altText}`;
                const tw = Math.ceil(ctx.measureText(label).width);
                const bw = snap(tw + 12, P);
                const bh = snap(16, P);
                const bx = clamp(snap(px - bw * 0.5, P), layout.leftEdge + 6, Math.max(layout.leftEdge + 6, W - bw - 6));
                const by = clamp(snap(py + 30 * pScale, P), 72, H - bh - 12);
                ctx.fillStyle = 'rgba(6, 10, 20, 0.86)';
                ctx.fillRect(bx, by, bw, bh);
                ctx.strokeStyle = peer.accent.main;
                ctx.lineWidth = 2;
                ctx.strokeRect(bx, by, bw, bh);
                ctx.fillStyle = peer.accent.glow || '#f8fafc';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(label, bx + bw * 0.5, by + bh * 0.5 + 0.5);
                ctx.restore();
            } else {
                // Edge indicator badge for off-screen opponents
                const arrow = rawPy < 64 ? '▲' : '▼';
                const posText = peer.dispAlt < 0.5 ? 'On Pad' : altText;
                const label = `${arrow} ${shortName} (${posText})`;
                ctx.save();
                ctx.font = '700 10px "JetBrains Mono", monospace';
                const tw = Math.ceil(ctx.measureText(label).width);
                const bw = snap(tw + 14, P);
                const bh = snap(18, P);
                const bx = clamp(snap(px - bw * 0.5, P), layout.leftEdge + 6, Math.max(layout.leftEdge + 6, W - bw - 6));
                const by = rawPy < 64 ? 74 : H - 96;
                ctx.fillStyle = 'rgba(6, 10, 20, 0.90)';
                ctx.fillRect(bx, by, bw, bh);
                ctx.strokeStyle = peer.accent.main;
                ctx.lineWidth = 2;
                ctx.strokeRect(bx, by, bw, bh);
                ctx.fillStyle = peer.accent.glow || '#f8fafc';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(label, bx + bw * 0.5, by + bh * 0.5 + 0.5);
                ctx.restore();
            }
        }
    }

    // ---------------- Main Frame Loop ----------------
    function renderFrame(rafNow) {
        if (!canvas || !ctx) return;

        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;

        const { W, H, dpr } = getCanvasMetrics();
        const targetW = Math.max(1, Math.floor(W * dpr));
        const targetH = Math.max(1, Math.floor(H * dpr));
        if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.imageSmoothingEnabled = false;

        // Step active burn smoothly
        if (activeBurn) {
            const burn = activeBurn;
            const prevAlt = displayAlt;
            const durMs = Math.max(1, burn.durationSec * 1000);
            const t = clamp((now - burn.startTime) / durMs, 0, 1);

            if (t >= 1) {
                displayAlt = burn.toAlt;
                activeBurn = null;
                gemAura = burn.isGem ? 0.8 : gemAura;
                if (typeof onAltitudeStep === 'function') onAltitudeStep(displayAlt, prevAlt);
                if (typeof onBurnComplete === 'function') onBurnComplete(burn.meta);
            } else {
                let nextAlt = computeBurnAltitude(burn, t);
                if (burn.toAlt >= burn.fromAlt && nextAlt < prevAlt) nextAlt = prevAlt;
                displayAlt = nextAlt;
                thrustBoost = Math.max(thrustBoost, burn.isGem ? 1.35 : 0.95);
                if (burn.fromAlt < 45 && displayAlt < 38) {
                    ignitionFlare = Math.max(ignitionFlare, 0.85);
                    cameraShake = Math.max(cameraShake, 3.2);
                } else if (displayAlt < 100) {
                    cameraShake = Math.max(cameraShake, 1.4);
                }
                if (typeof onAltitudeStep === 'function') onAltitudeStep(displayAlt, prevAlt);
            }
        } else if (altNudge) {
            const prevAlt = displayAlt;
            const durMs = Math.max(1, altNudge.durationSec * 1000);
            const t = clamp((now - altNudge.startTime) / durMs, 0, 1);
            const eased = 1 - Math.pow(1 - t, 3);
            displayAlt = lerp(altNudge.fromAlt, altNudge.toAlt, eased);
            thrustBoost = Math.max(thrustBoost, 0.42 * (1 - t));
            if (typeof onAltitudeStep === 'function') onAltitudeStep(displayAlt, prevAlt);
            if (t >= 1) {
                displayAlt = altNudge.toAlt;
                altNudge = null;
            }
        }

        const burning = Boolean(activeBurn);
        const deckEl = document.getElementById('mission-deck');
        const runUiEl = document.getElementById('run-ui');
        const isFlyingUi = burning
            || Boolean(deckEl && deckEl.classList.contains('is-flying'))
            || Boolean(runUiEl && runUiEl.classList.contains('is-flying'));
        const targetFrameBlend = isFlyingUi ? 1 : 0;
        burnFrameBlend += (targetFrameBlend - burnFrameBlend) * Math.min(1, dt * 4.5);

        flightPulse = burning ? 1 : Math.max(0, flightPulse - dt * 1.4);
        thrustBoost = burning ? thrustBoost : Math.max(0, thrustBoost - dt * 0.95);
        cameraShake = Math.max(0, cameraShake - dt * 14);
        ignitionFlare = Math.max(0, ignitionFlare - dt * 1.6);
        separationFlash = Math.max(0, separationFlash - dt * 2.8);
        gemAura = burning && activeBurn && activeBurn.isGem ? 1 : Math.max(0, gemAura - dt * 1.2);
        answerFlash = Math.max(0, answerFlash - dt * 1.85);
        speedSurge = Math.max(0, speedSurge - dt * 1.15);

        const layout = getViewportLayout(W, H);
        const P = layout.P;
        const sc = layout.scale;
        const nowSec = (rafNow || now) / 1000;

        // 1. Banded dithered cozy pixel sky
        const pal = drawDitheredSky(W, H, displayAlt, P);

        // 2. Pixel Milky Way, nebula & Kármán aurora
        drawPixelMilkyWay(W, H, displayAlt, P);
        drawPixelNebula(W, H, displayAlt, P);
        drawPixelKarmanAurora(W, H, displayAlt, nowSec, P);

        // 3. Twinkling 1×1 & 2×2 pixel stars + cross-shaped hero stars
        if (pal.starAlpha > 0.03) {
            const stretch = displayAlt > 75 && thrustBoost > 0.30 ? Math.round(thrustBoost * 12) : 0;
            for (const s of stars) {
                const sy = snap(((s.y * H + displayAlt * 0.45 * s.layer) % H + H) % H, P);
                const sx = snap(s.x * W, P);
                const tw = 0.45 + 0.55 * Math.sin(nowSec * s.twSpeed + s.phase);
                ctx.fillStyle = rgbaStr(s.color, pal.starAlpha * tw * (s.tier === 0 ? 0.65 : 0.95));
                if (stretch > P) {
                    ctx.fillRect(sx, sy, P, Math.max(P * 2, snap(stretch * s.layer, P)));
                } else {
                    const sz = s.tier === 0 ? P : P * 2;
                    ctx.fillRect(sx, sy, sz, sz);
                    if (s.tier === 2 && tw > 0.78 && displayAlt > 110) {
                        ctx.fillStyle = rgbaStr(s.color, pal.starAlpha * tw * 0.48);
                        ctx.fillRect(sx - P, sy + P * 0.5, P * 4, P);
                        ctx.fillRect(sx + P * 0.5, sy - P, P, P * 4);
                    }
                }
            }
        }

        const shakeAmp = cameraShake > 0.12 ? cameraShake * sc * 0.65 : 0;
        const shakeX = shakeAmp > 0 ? Math.round((Math.sin(nowSec * 53.7) * 0.6 + (Math.random() - 0.5) * 0.8) * shakeAmp) : 0;
        const shakeY = shakeAmp > 0 ? Math.round((Math.cos(nowSec * 61.3) * 0.6 + (Math.random() - 0.5) * 0.8) * shakeAmp) : 0;
        const rx = layout.centerX + shakeX;
        const ry = layout.baseRy + shakeY;

        // 4. Pixel Earth limb & LEO station
        drawEarthLimb(rx, layout, W, H, displayAlt);
        drawLeoSatellite(layout, W, H, displayAlt, nowSec);

        // 5. Interactive ambient/rare pixel space events (UFO, asteroids, meteors, probes, comets, balloons)
        if (window.OrbitalEvents && typeof window.OrbitalEvents.updateAndDraw === 'function') {
            window.OrbitalEvents.updateAndDraw(ctx, W, H, displayAlt, dt, nowSec);
        }

        // 6. Passing pixel planets
        drawPassingPlanets(layout, W, H, displayAlt);

        // 7. Cozy stepped flat-bottom pixel clouds (< 68 km)
        if (displayAlt < 68) {
            const cloudStep = 28 * sc;
            const cloudScroll = displayAlt * cloudStep;
            const cloudFade = 1 - smoothstep(42, 68, displayAlt);
            const cloudBaseY = layout.isStackedMobile ? layout.stageBottom : H * 0.64;
            for (const c of clouds) {
                c.x = (c.x + c.speed * dt) % 1.32;
                const cy = snap(cloudBaseY - (c.altKm * cloudStep - cloudScroll), P);
                if (cy > -95 && cy < H + 95) {
                    const cx = snap(c.x * W - 95, P);
                    const cw = snap(c.w * sc, P);
                    const ch = snap(c.h * sc, P);
                    ctx.save();
                    ctx.globalAlpha = c.alpha * cloudFade;
                    if (c.high) {
                        ctx.fillStyle = '#e2e8f0';
                        ctx.fillRect(cx, cy, cw, P * 2);
                        ctx.fillRect(cx + P * 4, cy - P, cw - P * 8, P);
                    } else {
                        // Flat-bottom stepped cozy puff cloud
                        ctx.fillStyle = '#94a3b8';
                        ctx.fillRect(cx, cy, cw, P * 2);
                        ctx.fillStyle = '#e2e8f0';
                        ctx.fillRect(cx, cy - ch * 0.55, cw, ch * 0.55);
                        ctx.fillStyle = '#f8fafc';
                        ctx.fillRect(cx + Math.round(cw * 0.16), cy - ch, Math.round(cw * 0.42), ch * 0.5);
                        ctx.fillRect(cx + Math.round(cw * 0.48), cy - Math.round(ch * 0.8), Math.round(cw * 0.30), ch * 0.32);
                    }
                    ctx.restore();
                }
            }
        }

        // 7b. Pixel slipstream speed lines during atmospheric burns
        if ((burning || thrustBoost > 0.35) && displayAlt > 5 && displayAlt < 95) {
            const windFade = Math.sin(smoothstep(5, 95, displayAlt) * Math.PI) * clamp(thrustBoost, 0.25, 1);
            ctx.fillStyle = `rgba(226,232,240,${(windFade * 0.30).toFixed(3)})`;
            for (const wl of windLines) {
                wl.y = (wl.y + wl.speed * dt * (0.8 + thrustBoost * 0.9)) % 1.18;
                const wx = snap(layout.leftEdge + wl.x * layout.corridorW, P);
                const wy = snap((wl.y - 0.1) * H, P);
                ctx.fillRect(wx, wy, P, snap(wl.len * sc * 0.7, P));
            }
        }

        // 8. Pixel launchpad random events (bg), pad & gantry tower
        updatePadEvents(W, H, displayAlt, dt, nowSec, layout);
        drawPadBgEvent(W, H, displayAlt, layout, nowSec);
        drawLaunchPadAndTower(rx, layout, W, H, displayAlt, burning);

        // 9. Detached tumbling pixel stages
        for (let i = detachedStages.length - 1; i >= 0; i--) {
            const ds = detachedStages[i];
            ds.x += ds.vx * dt;
            ds.y += ds.vy * dt;
            ds.vy += 42 * dt;
            ds.rot += ds.vrot * dt;
            ds.life -= dt * 0.24;
            if (ds.life <= 0 || ds.y > H + 140) {
                detachedStages.splice(i, 1);
                continue;
            }
            const u = Math.max(2, Math.round(P * (ds.scale || sc)));
            ctx.save();
            ctx.globalAlpha = Math.max(0, ds.life);
            ctx.translate(snap(ds.x, P), snap(ds.y, P));
            ctx.rotate(Math.round(ds.rot / 0.26) * 0.26); // stepped pixel rotation feel
            if (ds.kind === 'srb') {
                ctx.fillStyle = '#cbd5e1'; ctx.fillRect(-2 * u, -6 * u, 4 * u, 12 * u);
                ctx.fillStyle = '#f97316'; ctx.fillRect(-2 * u, -6 * u, 4 * u, 2 * u);
            } else {
                ctx.fillStyle = '#94a3b8'; ctx.fillRect(-3 * u, -6 * u, 6 * u, 12 * u);
                ctx.fillStyle = ds.kind === 'core2' ? '#f59e0b' : '#f97316'; ctx.fillRect(-3 * u, -6 * u, 6 * u, 2 * u);
            }
            ctx.restore();
        }

        // 10. Crisp square pixel particles
        const idleOnPad = displayAlt < 0.35 && !burning && thrustBoost < 0.05;
        const padGroundY = layout.padRestY + 42 * sc + displayAlt * 28 * sc;
        if (idleOnPad) {
            spawnPadSteam(rx, padGroundY, sc);
        } else {
            if (displayAlt < 16 && (burning || ignitionFlare > 0.1)) {
                spawnTrenchSmoke(rx, padGroundY, Math.max(thrustBoost, ignitionFlare), sc);
            }
            const nozzleY = ry + (currentStageNum === 4 ? 26 : (currentStageNum === 3 ? 34 : 38)) * sc;
            spawnExhaust(rx, nozzleY, currentStageNum, thrustBoost, gemAura > 0.2, sc);
        }

        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (p.kind === 'trenchSmoke') {
                p.vx *= (1 - dt * 1.4);
                p.vy -= 18 * dt;
            }
            p.life -= p.decay * dt;
            if (p.life <= 0) {
                particles.splice(i, 1);
                continue;
            }
            const sz = Math.max(P, snap((p.kind === 'steam' || p.kind === 'trenchSmoke' ? p.r * (1.5 - p.life * 0.5) : p.r * p.life), P));
            const pxPos = snap(p.x - sz * 0.5, P);
            const pyPos = snap(p.y - sz * 0.5, P);

            ctx.save();
            if (p.kind === 'flare') {
                ctx.globalAlpha = p.life * 0.92;
                ctx.fillStyle = p.color || '#fef08a';
                ctx.fillRect(pxPos - P, pyPos + Math.round(sz * 0.5), sz + P * 2, P);
                ctx.fillRect(pxPos + Math.round(sz * 0.5), pyPos - P, P, sz + P * 2);
            } else {
                if (p.kind === 'steam') {
                    ctx.globalAlpha = p.life * 0.36;
                    ctx.fillStyle = '#e2e8f0';
                } else if (p.kind === 'trenchSmoke') {
                    ctx.globalAlpha = p.life * 0.48;
                    ctx.fillStyle = p.life > 0.65 ? '#cbd5e1' : '#94a3b8';
                } else if (p.kind === 'rcs') {
                    ctx.globalAlpha = p.life * 0.60;
                    ctx.fillStyle = '#e0f2fe';
                } else if (p.kind === 'spark') {
                    ctx.globalAlpha = p.life * 0.95;
                    ctx.fillStyle = p.color || (p.life > 0.5 ? '#fef08a' : '#f97316');
                } else if (p.kind === 'debris') {
                    ctx.globalAlpha = p.life * 0.88;
                    ctx.fillStyle = '#cbd5e1';
                } else if (p.kind === 'ion') {
                    ctx.globalAlpha = p.life * 0.80;
                    ctx.fillStyle = '#38bdf8';
                } else if (p.kind === 'plasma') {
                    ctx.globalAlpha = p.life * 0.80;
                    ctx.fillStyle = '#a855f7';
                } else {
                    ctx.globalAlpha = p.life * 0.78;
                    ctx.fillStyle = p.life > 0.58 ? '#fde047' : '#f97316';
                }
                ctx.fillRect(pxPos, pyPos, sz, sz);
            }
            ctx.restore();
        }

        // Expanding pixel-art shockwave rings
        for (let i = shockwaves.length - 1; i >= 0; i--) {
            const sw = shockwaves[i];
            sw.r += sw.speed * dt;
            sw.life -= dt * (sw.decay || 1.9);
            if (sw.life <= 0) {
                shockwaves.splice(i, 1);
                continue;
            }
            ctx.save();
            ctx.globalAlpha = Math.max(0, sw.life * (sw.alpha || 0.75));
            pRing(sw.x, sw.y, sw.r, P, sw.color, sw.width || P, sw.wobble ? 4 * sc : 0, sw.life * 20);
            ctx.restore();
        }

        // Subtle tier-tinted answer flash
        if (answerFlash > 0.01) {
            ctx.fillStyle = rgbaStr(answerFlashRgb, answerFlash * 0.22);
            ctx.fillRect(0, 0, W, H);
        }

        if (separationFlash > 0.02) {
            ctx.fillStyle = `rgba(255,251,235,${(separationFlash * 0.22).toFixed(3)})`;
            ctx.fillRect(0, 0, W, H);
        }

        // 10b. Live multiplayer opponent rockets (drawn behind local player rocket)
        drawPeerRockets(layout, W, H, rx, ry, dt, nowSec);

        // 11. Draw active cozy pixel-art Rocket Stage
        if (localMishap) {
            localMishap = stepMishap(localMishap, dt);
        }
        const effectiveBoost = thrustBoost + speedSurge * 0.45;
        drawRocketWithMishap(rx, ry, currentStageNum, idleOnPad, effectiveBoost, gemAura > 0.15, displayAlt, burning, sc, P, localRocketAccent, localMishap);

        // 11b. Foreground Space Shuttle landing on runway in front of pad
        drawPadFgEvent(W, H, displayAlt, layout);

        // 12. Subtle lower scrim so centered white prompt/input text pops cleanly
        drawHudReadabilityScrim(W, H, displayAlt);

        rafId = requestAnimationFrame(renderFrame);
    }

    // ---------------- Public API ----------------
    const OrbitalVisuals = {
        init(options) {
            const opts = options || {};
            canvas = opts.canvas || document.getElementById('space-canvas');
            ctx = canvas ? canvas.getContext('2d') : null;
            if (Array.isArray(opts.milestones) && opts.milestones.length) milestones = opts.milestones;
            if (Array.isArray(opts.stages) && opts.stages.length) stages = opts.stages;
            onAltitudeStep = typeof opts.onAltitudeStep === 'function' ? opts.onAltitudeStep : null;
            onBurnComplete = typeof opts.onBurnComplete === 'function' ? opts.onBurnComplete : null;
            onPadReady = typeof opts.onPadReady === 'function' ? opts.onPadReady : null;

            if (rafId !== null) {
                cancelAnimationFrame(rafId);
                rafId = null;
            }
            lastTs = performance.now();
            if (canvas && ctx) {
                rafId = requestAnimationFrame(renderFrame);
            }
            if (onPadReady) onPadReady();
        },

        startBurn(options) {
            const opts = options || {};
            const fromAlt = Number.isFinite(opts.fromAlt) ? opts.fromAlt : displayAlt;
            const toAlt = Number.isFinite(opts.toAlt) ? opts.toAlt : fromAlt;
            const durationSec = Math.max(0.05, Number(opts.durationSec) || 2.4);
            const isGem = Boolean(opts.isGem);

            displayAlt = fromAlt;
            altNudge = null;
            localMishap = null;
            activeBurn = {
                fromAlt,
                toAlt,
                durationSec,
                isGem,
                meta: opts.meta,
                startTime: performance.now()
            };
            thrustBoost = Math.max(thrustBoost, isGem ? 1.4 : 1.0);
            gemAura = isGem ? 1.0 : 0;
            if (fromAlt < 45) {
                ignitionFlare = 1.0;
                cameraShake = Math.max(cameraShake, isGem ? 7.5 : 5.0);
                const { rx, layout } = getLiveRocketCoords();
                spawnTrenchSmoke(rx, layout.padRestY + (42 + fromAlt * 28) * layout.scale, 1.0, layout.scale);
            } else {
                cameraShake = Math.max(cameraShake, isGem ? 5.0 : 2.6);
            }
        },

        finishBurnNow() {
            if (!activeBurn) return;
            const burn = activeBurn;
            activeBurn = null;
            altNudge = null;

            let prev = displayAlt;
            const target = burn.toAlt;
            const sortedStages = [...stages].sort((a, b) => a.minAlt - b.minAlt);
            for (const s of sortedStages) {
                if (s.minAlt > prev && s.minAlt < target) {
                    displayAlt = s.minAlt;
                    if (typeof onAltitudeStep === 'function') onAltitudeStep(displayAlt, prev);
                    prev = displayAlt;
                }
            }
            displayAlt = target;
            if (typeof onAltitudeStep === 'function') onAltitudeStep(displayAlt, prev);
            if (typeof onBurnComplete === 'function') onBurnComplete(burn.meta);
        },

        isBurning() {
            return Boolean(activeBurn);
        },

        getDisplayAlt() {
            return displayAlt;
        },

        nudgeAltitude(toAlt, durationSec = 0.55) {
            const target = Math.max(displayAlt, Number(toAlt) || displayAlt);
            if (target <= displayAlt) return;
            if (activeBurn) {
                activeBurn.toAlt = Math.max(activeBurn.toAlt, target);
                return;
            }
            altNudge = {
                fromAlt: displayAlt,
                toAlt: target,
                startTime: performance.now(),
                durationSec: Math.max(0.25, Number(durationSec) || 0.55)
            };
            thrustBoost = Math.max(thrustBoost, 0.52);
            flightPulse = Math.max(flightPulse, 0.45);
            speedSurge = Math.max(speedSurge, 0.25);
        },

        setInstantAltitude(alt, stageNum) {
            activeBurn = null;
            altNudge = null;
            const targetAlt = Math.max(0, Number(alt) || 0);
            displayAlt = targetAlt;
            currentStageNum = Number.isFinite(stageNum) ? stageNum : stageNumForAlt(targetAlt);
            detachedStages.length = 0;
            shockwaves.length = 0;
            thrustBoost = 0;
            cameraShake = 0;
            ignitionFlare = 0;
            separationFlash = 0;
            gemAura = 0;
            answerFlash = 0;
            speedSurge = 0;
            burnFrameBlend = 0;
            if (targetAlt >= 25) padEvent = null;
            if (typeof onAltitudeStep === 'function') onAltitudeStep(displayAlt, displayAlt);
        },

        pulseAnswerFeedback(tier, intensity = 1) {
            const key = String(tier || 'common').trim().toLowerCase();
            const k = clamp(Number.isFinite(Number(intensity)) ? Number(intensity) : 1, 0.25, 2.0);
            const palettes = {
                common:      { c1: '#38bdf8', c2: '#bae6fd', rgb: [56, 189, 248],  rings: 1, sparks: 12, shake: 2.2, flash: 0.14, surge: 0.42 },
                uncommon:    { c1: '#fb923c', c2: '#fde047', rgb: [251, 146, 60],  rings: 1, sparks: 14, shake: 2.8, flash: 0.17, surge: 0.52 },
                rare:        { c1: '#facc15', c2: '#fef08a', rgb: [250, 204, 21],  rings: 2, sparks: 18, shake: 4.0, flash: 0.22, surge: 0.72 },
                epic:        { c1: '#f97316', c2: '#e879f9', rgb: [232, 121, 249], rings: 2, sparks: 22, shake: 5.2, flash: 0.26, surge: 0.88 },
                legendary:   { c1: '#ec4899', c2: '#facc15', rgb: [236, 72, 153],  rings: 2, sparks: 26, shake: 6.2, flash: 0.30, surge: 1.02 },
                supernova:   { c1: '#a855f7', c2: '#38bdf8', rgb: [168, 85, 247],  rings: 3, sparks: 32, shake: 7.4, flash: 0.36, surge: 1.25 },
                gem:         { c1: '#a855f7', c2: '#38bdf8', rgb: [168, 85, 247],  rings: 3, sparks: 32, shake: 7.4, flash: 0.36, surge: 1.25 },
                'near-miss': { c1: '#f59e0b', c2: '#fde68a', rgb: [245, 158, 11],  rings: 1, sparks: 6,  shake: 1.8, flash: 0.10, surge: 0.12 },
                nearmiss:    { c1: '#f59e0b', c2: '#fde68a', rgb: [245, 158, 11],  rings: 1, sparks: 6,  shake: 1.8, flash: 0.10, surge: 0.12 },
                miss:        { c1: '#94a3b8', c2: '#ef4444', rgb: [239, 68, 68],   rings: 1, sparks: 5,  shake: 3.4, flash: 0.12, surge: 0.0, wobble: true }
            };
            const pal = palettes[key] || palettes.common;
            const { rx, ry, layout } = getLiveRocketCoords();
            const sc = layout.scale;
            const P = layout.P;
            const originY = ry + 8 * sc;

            for (let i = 0; i < pal.rings; i++) {
                shockwaves.push({
                    x: rx,
                    y: originY,
                    r: (8 + i * 10) * sc,
                    speed: (pal.wobble ? 145 : (210 + i * 56)) * sc * (0.85 + k * 0.2),
                    life: 1,
                    decay: pal.wobble ? 2.4 : (1.7 + i * 0.25),
                    width: pal.rings >= 3 ? P * 2 : P,
                    alpha: pal.wobble ? 0.56 : 0.85,
                    color: i % 2 === 0 ? pal.c1 : pal.c2,
                    wobble: Boolean(pal.wobble)
                });
            }

            const sparkCount = Math.min(34, Math.round(pal.sparks * k));
            for (let i = 0; i < sparkCount; i++) {
                const ang = (Math.PI * 2 * i) / sparkCount + (Math.random() - 0.5) * 0.35;
                const spd = (80 + Math.random() * (pal.wobble ? 85 : 175)) * sc * (0.8 + k * 0.25);
                const isFlare = !pal.wobble && i % 4 === 0;
                pushParticle({
                    x: rx + Math.cos(ang) * 8 * sc,
                    y: originY + Math.sin(ang) * 8 * sc,
                    vx: Math.cos(ang) * spd,
                    vy: Math.sin(ang) * spd + (pal.wobble ? 28 * sc : 0),
                    r: (isFlare ? 6 : 4) * sc,
                    life: 1,
                    decay: isFlare ? 1.5 : 1.45,
                    color: i % 2 === 0 ? pal.c1 : pal.c2,
                    kind: isFlare ? 'flare' : 'spark'
                });
            }

            answerFlash = Math.max(answerFlash, clamp(pal.flash * k, 0.05, 0.45));
            answerFlashRgb = pal.rgb;
            cameraShake = Math.max(cameraShake, pal.shake * k);
            if (pal.surge > 0) {
                speedSurge = Math.max(speedSurge, clamp(pal.surge * k, 0.1, 1.4));
                thrustBoost = Math.max(thrustBoost, clamp(0.45 + pal.surge * 0.6, 0.45, 1.5));
            }
        },

        triggerStageSeparation(newStageNum) {
            currentStageNum = Number(newStageNum) || currentStageNum;
            thrustBoost = Math.max(thrustBoost, 1.25);
            cameraShake = Math.max(cameraShake, 9.5);
            separationFlash = 1.0;

            const { rx, ry, layout } = getLiveRocketCoords();
            const sc = layout.scale;
            spawnRcsPuffs(rx, ry, sc);
            shockwaves.push({
                x: rx,
                y: ry + 14 * sc,
                r: 8 * sc,
                speed: 230 * sc,
                life: 1,
                width: layout.P * 2,
                color: currentStageNum === 4 ? '#38bdf8' : '#fef08a'
            });

            if (currentStageNum === 2) {
                detachedStages.push(
                    { kind: 'srb', x: rx - 20 * sc, y: ry + 24 * sc, vx: -56 * sc, vy: 58 * sc, rot: 0, vrot: -1.45, life: 1, scale: sc },
                    { kind: 'srb', x: rx + 20 * sc, y: ry + 24 * sc, vx:  56 * sc, vy: 58 * sc, rot: 0, vrot:  1.45, life: 1, scale: sc }
                );
            } else if (currentStageNum === 3) {
                detachedStages.push({ kind: 'core1', x: rx, y: ry + 44 * sc, vx: -18 * sc, vy: 88 * sc, rot: 0, vrot: -0.78, life: 1, scale: sc });
            } else if (currentStageNum === 4) {
                detachedStages.push({ kind: 'core2', x: rx, y: ry + 32 * sc, vx:  20 * sc, vy: 92 * sc, rot: 0, vrot:  0.88, life: 1, scale: sc });
            }
        },

        setLocalRocketAccent(slotOrAccent) {
            localRocketAccent = resolveRocketAccent(slotOrAccent);
        },

        setPeerRockets(list) {
            if (!Array.isArray(list)) {
                peerRockets = [];
                return;
            }
            const existing = new Map(peerRockets.map(p => [p.id, p]));
            const nowMs = performance.now();
            peerRockets = list.filter(Boolean).map((item, idx) => {
                const prev = existing.get(item.id);
                const slot = Number.isFinite(item.slot) ? item.slot : (idx + 1);
                const targetAlt = Math.max(0, Number(item.altitude) || 0);
                let dispAlt = prev ? prev.dispAlt : targetAlt;
                let burn = prev ? prev.burn : null;
                if (prev) {
                    if (targetAlt > prev.targetAlt + 0.5) {
                        burn = {
                            fromAlt: prev.dispAlt,
                            toAlt: targetAlt,
                            startTime: nowMs,
                            durationSec: computePeerBurnDuration(prev.dispAlt, targetAlt)
                        };
                    } else if (targetAlt < prev.dispAlt) {
                        burn = null;
                    }
                }
                return {
                    id: item.id,
                    name: item.name || `Player ${slot + 1}`,
                    slot,
                    accent: resolveRocketAccent(item.accent || slot),
                    dispAlt,
                    targetAlt,
                    burn,
                    burning: Boolean(item.burning),
                    stage: Number(item.stage) || stageNumForAlt(targetAlt),
                    left: Boolean(item.left),
                    mishap: prev ? prev.mishap : null
                };
            });
        },

        triggerLocalMishap(kind) {
            localMishap = createMishap(kind);
            const shake = kind === 'explode' ? 9.5 : (kind === 'small-explode' ? 6.5 : (kind === 'fall' ? 4.5 : 3.5));
            cameraShake = Math.max(cameraShake, shake);
        },

        triggerPeerMishap(peerId, kind) {
            const p = peerRockets.find(item => item && item.id === peerId);
            if (p) {
                p.mishap = createMishap(kind);
            }
        },

        getRocketPalettes() {
            return ROCKET_PALETTES.map(p => ({ ...p }));
        },

        reset() {
            activeBurn = null;
            altNudge = null;
            localMishap = null;
            localRocketAccent = ROCKET_PALETTES[0];
            peerRockets = [];
            displayAlt = 0;
            currentStageNum = 1;
            particles.length = 0;
            detachedStages.length = 0;
            shockwaves.length = 0;
            thrustBoost = 0;
            cameraShake = 0;
            ignitionFlare = 0;
            separationFlash = 0;
            gemAura = 0;
            flightPulse = 0;
            answerFlash = 0;
            speedSurge = 0;
            burnFrameBlend = 0;
            padEvent = null;
            padEventTimer = 4.5 + Math.random() * 4.5;
            lastPadEventKind = '';
            if (window.OrbitalEvents && typeof window.OrbitalEvents.reset === 'function') {
                window.OrbitalEvents.reset();
            }
        }
    };

    window.OrbitalVisuals = OrbitalVisuals;
})();
