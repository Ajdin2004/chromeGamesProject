// ============================================================
//  Orbital Launch — Dedicated 60fps Canvas & Visuals Engine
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

    const PLANET_SPECS = [
        { id: 'moon',    alt: 1200, r: 44, side: -1, title: 'MOON',    altLabel: '1,200 km', glow: 'rgba(226, 232, 240, 0.28)' },
        { id: 'mars',    alt: 2400, r: 50, side:  1, title: 'MARS',    altLabel: '2,400 km', glow: 'rgba(251, 146, 60, 0.30)' },
        { id: 'jupiter', alt: 3800, r: 78, side: -1, title: 'JUPITER', altLabel: '3,800 km', glow: 'rgba(253, 186, 116, 0.28)' },
        { id: 'saturn',  alt: 5200, r: 58, side:  1, title: 'SATURN',  altLabel: '5,200 km', glow: 'rgba(253, 224, 71, 0.26)' },
        { id: 'uranus',  alt: 6800, r: 46, side: -1, title: 'URANUS',  altLabel: '6,800 km', glow: 'rgba(103, 232, 249, 0.30)' },
        { id: 'neptune', alt: 8500, r: 46, side:  1, title: 'NEPTUNE', altLabel: '8,500 km', glow: 'rgba(96, 165, 250, 0.34)' }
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

    function lerpColor(c1, c2, t) {
        const k = clamp(t, 0, 1);
        return `rgb(${Math.round(lerp(c1[0], c2[0], k))}, ${Math.round(lerp(c1[1], c2[1], k))}, ${Math.round(lerp(c1[2], c2[2], k))})`;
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

    let thrustBoost = 0;
    let cameraShake = 0;
    let ignitionFlare = 0;
    let separationFlash = 0;
    let gemAura = 0;
    let flightPulse = 0;

    // Procedural ambient data
    const stars = Array.from({ length: 280 }, (_, i) => ({
        x: Math.random(),
        y: Math.random(),
        r: 0.5 + Math.random() * 1.85,
        layer: 0.14 + Math.random() * 0.86,
        phase: Math.random() * Math.PI * 2,
        hue: i % 9 === 0
            ? 'rgba(186, 230, 253,'
            : (i % 7 === 0 ? 'rgba(254, 240, 138,' : (i % 15 === 0 ? 'rgba(233, 213, 255,' : 'rgba(248, 250, 252,'))
    }));

    const clouds = Array.from({ length: 14 }, (_, i) => ({
        x: Math.random() * 1.15,
        altKm: 4.5 + i * 3.8 + Math.random() * 2.5,
        w: 115 + Math.random() * 175,
        h: 32 + Math.random() * 26,
        speed: 0.004 + Math.random() * 0.007,
        alpha: 0.18 + Math.random() * 0.18
    }));

    const nebulaWisps = [
        { x: 0.28, y: 0.28, rx: 0.36, color: [168, 85, 247], alpha: 0.34, speed: 0.08 },
        { x: 0.62, y: 0.42, rx: 0.30, color: [56, 189, 248], alpha: 0.24, speed: 0.05 },
        { x: 0.45, y: 0.68, rx: 0.34, color: [244, 63, 94],  alpha: 0.18, speed: 0.07 },
        { x: 0.34, y: 0.33, rx: 0.18, color: [250, 204, 21], alpha: 0.12, speed: 0.10 }
    ];

    const particles = [];
    const detachedStages = [];
    const shockwaves = [];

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
            scale = clamp(Math.min(stageH / 235, W / 410), 0.42, 0.90);
            planetScale = clamp(Math.min(W / 560, stageH / 245), 0.42, 0.78);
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
            scale = clamp(Math.min(stageH / 255, corridorW / 260), 0.50, 0.86);
            planetScale = clamp(scale * 0.88, 0.45, 0.76);
            padRestY = stageBottom - 46 * scale;
            flightCruiseY = stageTop + stageH * 0.54;
        } else {
            const rulerEl = document.getElementById('flight-ruler-card');
            const deckEl = document.getElementById('mission-deck');
            const rulerRect = rulerEl ? rulerEl.getBoundingClientRect() : null;
            const deckRect = deckEl ? deckEl.getBoundingClientRect() : null;
            leftEdge = (rulerRect && rulerRect.right > 60 && rulerRect.right < W * 0.45)
                ? (rulerRect.right + 14)
                : (W <= 960 ? 204 : 248);
            rightEdge = (deckRect && deckRect.left > leftEdge + 120)
                ? (deckRect.left - 14)
                : (W - Math.min(445, W * 0.42) - 24);
            corridorW = Math.max(180, rightEdge - leftEdge);
            centerX = leftEdge + corridorW * 0.5;
            stageTop = headerBottom + 4;
            stageBottom = H;
            stageH = Math.max(240, stageBottom - stageTop);
            scale = W <= 960 ? clamp(corridorW / 260, 0.72, 0.96) : 1.0;
            planetScale = scale;
            padRestY = Math.max(240, H - 138 * scale);
            flightCruiseY = H * 0.50;
        }

        const liftT = smoothstep(0, 35, displayAlt);
        const baseRy = lerp(padRestY, flightCruiseY, liftT);

        return {
            isMobile,
            isStackedMobile,
            isCompactLandscape,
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
        if (fromAlt < 45) {
            if (toAlt > 45) {
                if (t <= 0.38) {
                    const u = clamp(t / 0.38, 0, 1);
                    const eased = 1 - Math.cos(u * Math.PI * 0.5);
                    return lerp(fromAlt, 45, eased);
                }
                const v = clamp((t - 0.38) / 0.62, 0, 1);
                const eased = 0.18 * v + 0.82 * easeInOutCubic(v);
                return lerp(45, toAlt, eased);
            }
            const eased = Math.pow(Math.sin(clamp(t, 0, 1) * Math.PI * 0.5), 1.55);
            return lerp(fromAlt, toAlt, eased);
        }
        return lerp(fromAlt, toAlt, easeInOutCubic(t));
    }

    // ---------------- Particle & Effect Spawners ----------------
    function spawnPadSteam(rx, groundY, scale) {
        if (Math.random() > 0.42) return;
        const sc = scale || 1;
        const side = Math.random() > 0.5 ? 1 : -1;
        particles.push({
            x: rx + side * (8 + Math.random() * 14) * sc,
            y: groundY - (22 + Math.random() * 44) * sc,
            vx: (-14 + (Math.random() - 0.5) * 16) * sc,
            vy: (-14 - Math.random() * 16) * sc,
            r: (5 + Math.random() * 8) * sc,
            life: 1,
            decay: 0.48 + Math.random() * 0.38,
            kind: 'steam'
        });
    }

    function spawnTrenchSmoke(rx, groundY, intensity, scale) {
        const sc = scale || 1;
        const count = intensity > 0.6 ? 4 : 2;
        for (let i = 0; i < count; i++) {
            const dir = Math.random() > 0.5 ? 1 : -1;
            particles.push({
                x: rx + dir * (14 + Math.random() * 24) * sc,
                y: groundY + (-2 + Math.random() * 8) * sc,
                vx: dir * (75 + Math.random() * 145) * (0.6 + intensity * 0.5) * sc,
                vy: (-18 - Math.random() * 38) * sc,
                r: (12 + Math.random() * 18) * sc,
                life: 1,
                decay: 0.52 + Math.random() * 0.35,
                kind: 'trenchSmoke'
            });
        }
        // Bright incandescent sparks rebounding from the flame deflector
        if (Math.random() < 0.7) {
            const dir = Math.random() > 0.5 ? 1 : -1;
            particles.push({
                x: rx + dir * (6 + Math.random() * 14) * sc,
                y: groundY + 2 * sc,
                vx: dir * (110 + Math.random() * 160) * sc,
                vy: (-35 - Math.random() * 55) * sc,
                r: (2.2 + Math.random() * 3.2) * sc,
                life: 1,
                decay: 1.6 + Math.random() * 0.9,
                kind: 'spark'
            });
        }
    }

    function spawnExhaust(rx, nozzleY, stgNum, boost, isGem, scale) {
        const sc = scale || 1;
        const active = boost > 0.15;
        const count = active ? (isGem ? 6 : 4) : 2;
        const kind = stgNum === 4 ? 'ion' : (stgNum === 3 ? 'plasma' : 'fire');
        for (let i = 0; i < count; i++) {
            const spread = (stgNum === 1 ? 24 : 10) * sc;
            particles.push({
                x: rx + (Math.random() - 0.5) * spread,
                y: nozzleY + Math.random() * 6 * sc,
                vx: (Math.random() - 0.5) * (active ? 68 : 22) * sc,
                vy: (145 + Math.random() * (active ? 235 : 85)) * sc,
                r: ((stgNum === 4 ? 3 : 5) + Math.random() * (active ? 11 : 5)) * sc,
                life: 1,
                decay: active ? 1.28 : 1.95,
                kind
            });
        }
    }

    function spawnRcsPuffs(rx, ry, scale) {
        const sc = scale || 1;
        [-1, 1].forEach(dir => {
            for (let i = 0; i < 6; i++) {
                particles.push({
                    x: rx + dir * 13 * sc,
                    y: ry + (-12 + (Math.random() - 0.5) * 18) * sc,
                    vx: dir * (85 + Math.random() * 110) * sc,
                    vy: (Math.random() - 0.5) * 45 * sc,
                    r: (4 + Math.random() * 7) * sc,
                    life: 1,
                    decay: 1.45 + Math.random() * 0.65,
                    kind: 'rcs'
                });
            }
        });
        // Pyrotechnic separation bolts
        for (let i = 0; i < 14; i++) {
            const ang = (Math.PI * 2 * i) / 14 + Math.random() * 0.3;
            const spd = (70 + Math.random() * 120) * sc;
            particles.push({
                x: rx,
                y: ry + 16 * sc,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd + 30 * sc,
                r: (2 + Math.random() * 2.5) * sc,
                life: 1,
                decay: 1.5 + Math.random() * 0.7,
                kind: 'spark'
            });
        }
    }

    // ---------------- Sky & Backdrop Renderers ----------------
    function getSkyPalette(alt) {
        if (alt < 40) {
            const t = alt / 40;
            return {
                top: lerpColor([22, 92, 174], [12, 34, 88], t),
                bot: lerpColor([124, 194, 244], [34, 78, 146], t),
                starAlpha: Math.max(0, (alt - 14) / 42)
            };
        }
        if (alt < 130) {
            const t = (alt - 40) / 90;
            return {
                top: lerpColor([12, 34, 88], [4, 7, 16], t),
                bot: lerpColor([34, 78, 146], [8, 15, 32], t),
                starAlpha: lerp(0.58, 1, t)
            };
        }
        if (alt > 8000) {
            const t = Math.min(1, (alt - 8000) / 3500);
            return {
                top: lerpColor([4, 7, 16], [15, 7, 32], t),
                bot: lerpColor([8, 15, 32], [11, 20, 46], t),
                starAlpha: 1
            };
        }
        return { top: 'rgb(4, 7, 16)', bot: 'rgb(8, 15, 32)', starAlpha: 1 };
    }

    function drawInterstellarNebula(W, H, alt) {
        if (alt <= 7600) return;
        const strength = smoothstep(7600, 10800, alt);
        ctx.save();
        for (const wisp of nebulaWisps) {
            const cx = wisp.x * W;
            const cy = ((wisp.y * H + (alt - 7600) * wisp.speed) % (H * 1.3)) - H * 0.15;
            const radius = Math.max(40, W * wisp.rx);
            const a = wisp.alpha * strength;
            const g = ctx.createRadialGradient(cx, cy, radius * 0.06, cx, cy, radius);
            g.addColorStop(0, `rgba(${wisp.color[0]}, ${wisp.color[1]}, ${wisp.color[2]}, ${a.toFixed(3)})`);
            g.addColorStop(0.45, `rgba(${wisp.color[0]}, ${wisp.color[1]}, ${wisp.color[2]}, ${(a * 0.42).toFixed(3)})`);
            g.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, W, H);
        }
        ctx.restore();
    }

    function drawEarthLimb(rx, layout, W, H, alt) {
        if (alt < 32 || alt > 640) return;
        const fadeIn = smoothstep(32, 65, alt);
        const fadeOut = 1 - smoothstep(460, 640, alt);
        const alpha = fadeIn * fadeOut;
        if (alpha <= 0.01) return;

        const baseH = layout.isStackedMobile ? layout.stageBottom : H;
        const earthDrop = Math.max(0, alt - 35) * (layout.isStackedMobile ? 0.85 : 1.38);
        const earthR = Math.max(260, W * (layout.isStackedMobile ? 1.55 : 1.32));
        const earthCy = baseH + earthR - (layout.isStackedMobile ? 38 : 64) + earthDrop;

        ctx.save();
        ctx.globalAlpha = alpha;

        // Atmospheric blue-cyan halo above limb
        const halo = ctx.createRadialGradient(rx, earthCy, earthR - 14, rx, earthCy, earthR + 54);
        halo.addColorStop(0, 'rgba(56, 189, 248, 0.0)');
        halo.addColorStop(0.32, 'rgba(56, 189, 248, 0.55)');
        halo.addColorStop(0.62, 'rgba(14, 165, 233, 0.22)');
        halo.addColorStop(1, 'rgba(14, 165, 233, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(rx, earthCy, earthR + 54, Math.PI, Math.PI * 2);
        ctx.fill();

        // Ocean & planetary sphere body
        const sphere = ctx.createRadialGradient(rx - W * 0.12, earthCy - earthR * 0.86, 20, rx, earthCy, earthR);
        sphere.addColorStop(0, '#1d4ed8');
        sphere.addColorStop(0.55, '#0f3d7a');
        sphere.addColorStop(0.92, '#0b254f');
        sphere.addColorStop(1, '#38bdf8');
        ctx.fillStyle = sphere;
        ctx.beginPath();
        ctx.arc(rx, earthCy, earthR, Math.PI, Math.PI * 2);
        ctx.fill();

        // Subtle cloud/atmosphere rim highlight
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.65)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(rx, earthCy, earthR - 1, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();

        ctx.restore();
    }

    function drawLeoSatellite(layout, W, H, alt, nowSec) {
        const delta = 400 - alt;
        if (Math.abs(delta) > 230) return;

        const fade = 1 - smoothstep(110, 230, Math.abs(delta));
        if (fade <= 0.01) return;

        const sc = layout.scale;
        // Drifts gently across the launch corridor
        const progress = (alt - 170) / 460;
        const margin = 56 * sc;
        const sx = clamp(
            layout.centerX + lerp(-layout.corridorW * 0.28, layout.corridorW * 0.28, progress),
            layout.leftEdge + margin,
            layout.rightEdge - margin
        );
        const anchorY = layout.isMobile ? layout.flightCruiseY : H * 0.36;
        const sy = anchorY - delta * (layout.isStackedMobile ? 0.45 : 0.85);

        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(sx, sy);
        ctx.scale(sc, sc);
        ctx.rotate(-0.18);

        // Twin blue photovoltaic solar arrays
        const drawWing = (wx) => {
            ctx.fillStyle = '#0369a1';
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 1.2;
            ctx.fillRect(wx, -9, 34, 18);
            ctx.strokeRect(wx, -9, 34, 18);
            ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
            ctx.beginPath();
            ctx.moveTo(wx, 0); ctx.lineTo(wx + 34, 0);
            ctx.moveTo(wx + 11, -9); ctx.lineTo(wx + 11, 9);
            ctx.moveTo(wx + 23, -9); ctx.lineTo(wx + 23, 9);
            ctx.stroke();
        };
        drawWing(-46);
        drawWing(12);

        // Connecting truss
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(-13, -2, 26, 4);

        // Pressurized gold/silver spacecraft module
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(-7, -11, 14, 22);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(-5, -18, 10, 8);

        // Dish & blinking beacon
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 15, 7, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();

        const blink = Math.sin(nowSec * 5.2) > 0.2;
        ctx.fillStyle = blink ? '#22c55e' : '#14532d';
        ctx.beginPath();
        ctx.arc(0, -20, 2.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        // Telemetry badge
        ctx.save();
        ctx.globalAlpha = fade * 0.9;
        drawSpaceLabelBadge(sx, sy + 28 * sc, 'ORBITAL STATION · 400 km', '#38bdf8', W);
        ctx.restore();
    }

    function drawSpaceLabelBadge(x, y, text, accentColor, maxW) {
        ctx.save();
        ctx.font = '700 10px "JetBrains Mono", monospace';
        const padX = 8;
        const w = ctx.measureText(text).width + padX * 2;
        const h = 19;
        const safeMaxW = maxW || 1280;
        const bx = clamp(x - w / 2, 8, Math.max(8, safeMaxW - w - 8));
        const by = y - h / 2;

        ctx.fillStyle = 'rgba(10, 15, 28, 0.82)';
        ctx.strokeStyle = accentColor || 'rgba(148, 163, 184, 0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        if (ctx.roundRect) {
            ctx.roundRect(bx, by, w, h, 99);
        } else {
            ctx.rect(bx, by, w, h);
        }
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#e2e8f0';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, bx + w / 2, y + 0.5);
        ctx.restore();
    }

    function drawPlanetBody(planet, cx, cy, r) {
        ctx.save();
        ctx.translate(cx, cy);

        // Subtle atmospheric outer glow
        const halo = ctx.createRadialGradient(0, 0, r * 0.75, 0, 0, r * 1.65);
        halo.addColorStop(0, planet.glow);
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2);
        ctx.fill();

        const id = planet.id;
        if (id === 'moon') {
            const g = ctx.createRadialGradient(-r * 0.32, -r * 0.32, r * 0.08, 0, 0, r);
            g.addColorStop(0, '#f1f5f9');
            g.addColorStop(0.68, '#94a3b8');
            g.addColorStop(1, '#334155');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
            ctx.save();
            ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip();
            ctx.fillStyle = 'rgba(51, 65, 85, 0.30)';
            ctx.beginPath(); ctx.ellipse(-r * 0.25, -r * 0.18, r * 0.34, r * 0.18, -0.2, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.ellipse(r * 0.30, r * 0.28, r * 0.27, r * 0.14, 0.35, 0, Math.PI * 2); ctx.fill();
            const craters = [
                [-0.48, 0.02, 0.12], [-0.18, -0.47, 0.10], [0.18, -0.20, 0.13],
                [0.48, -0.08, 0.09], [-0.06, 0.26, 0.16], [0.35, 0.55, 0.10],
                [-0.42, 0.48, 0.08]
            ];
            for (const [ox, oy, size] of craters) {
                const cx = ox * r;
                const cy = oy * r;
                const craterR = size * r;
                ctx.fillStyle = 'rgba(30, 41, 59, 0.28)';
                ctx.beginPath(); ctx.arc(cx + craterR * 0.08, cy + craterR * 0.12, craterR, 0, Math.PI * 2); ctx.fill();
                ctx.strokeStyle = 'rgba(248, 250, 252, 0.28)';
                ctx.lineWidth = Math.max(1, r * 0.035);
                ctx.beginPath(); ctx.arc(cx - craterR * 0.08, cy - craterR * 0.08, craterR * 0.82, Math.PI * 1.05, Math.PI * 1.85); ctx.stroke();
            }
            ctx.restore();
        } else if (id === 'mars') {
            const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.08, 0, 0, r);
            g.addColorStop(0, '#fdba74');
            g.addColorStop(0.42, '#ea580c');
            g.addColorStop(0.82, '#9a3412');
            g.addColorStop(1, '#431407');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
            ctx.save();
            ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip();
            // Dark surface regions, dust bands, and polar ice caps.
            ctx.fillStyle = 'rgba(67, 20, 7, 0.36)';
            ctx.beginPath(); ctx.ellipse(-r * 0.18, r * 0.14, r * 0.36, r * 0.18, 0.25, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.ellipse(r * 0.43, -r * 0.20, r * 0.18, r * 0.10, -0.4, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = 'rgba(255, 204, 139, 0.28)';
            ctx.lineWidth = r * 0.07;
            ctx.beginPath(); ctx.moveTo(-r * 0.88, r * 0.48); ctx.quadraticCurveTo(0, r * 0.30, r * 0.86, r * 0.42); ctx.stroke();
            ctx.fillStyle = 'rgba(254, 243, 199, 0.86)';
            ctx.beginPath(); ctx.ellipse(0, -r * 0.83, r * 0.32, r * 0.12, 0, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.ellipse(-r * 0.08, r * 0.88, r * 0.23, r * 0.08, 0, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
        } else if (id === 'jupiter') {
            ctx.save();
            ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip();
            const g = ctx.createLinearGradient(0, -r, 0, r);
            g.addColorStop(0, '#d6b48a');
            g.addColorStop(0.24, '#9a5b32');
            g.addColorStop(0.45, '#f5e6cf');
            g.addColorStop(0.62, '#c26925');
            g.addColorStop(0.82, '#e6c59c');
            g.addColorStop(1, '#6b310d');
            ctx.fillStyle = g;
            ctx.fillRect(-r, -r, r * 2, r * 2);
            for (let band = -4; band <= 4; band++) {
                const y = band * r * 0.22;
                ctx.strokeStyle = band % 2 === 0 ? 'rgba(120, 63, 34, 0.36)' : 'rgba(255, 237, 213, 0.32)';
                ctx.lineWidth = r * (band % 2 === 0 ? 0.075 : 0.045);
                ctx.beginPath();
                ctx.moveTo(-r, y);
                ctx.bezierCurveTo(-r * 0.45, y - r * 0.08, r * 0.45, y + r * 0.08, r, y - r * 0.015);
                ctx.stroke();
            }
            // Great Red Spot with a lighter, swirling center.
            ctx.fillStyle = 'rgba(145, 54, 35, 0.78)';
            ctx.beginPath(); ctx.ellipse(r * 0.26, r * 0.24, r * 0.25, r * 0.145, -0.1, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = 'rgba(255, 218, 185, 0.56)';
            ctx.lineWidth = r * 0.035;
            ctx.beginPath(); ctx.ellipse(r * 0.26, r * 0.24, r * 0.17, r * 0.085, -0.1, 0.2, Math.PI * 1.75); ctx.stroke();
            ctx.fillStyle = 'rgba(238, 143, 102, 0.72)';
            ctx.beginPath(); ctx.ellipse(r * 0.27, r * 0.24, r * 0.12, r * 0.06, -0.1, 0, Math.PI * 2); ctx.fill();
            // Night-side terminator shading
            const shade = ctx.createRadialGradient(-r * 0.35, -r * 0.25, r * 0.2, 0, 0, r * 1.05);
            shade.addColorStop(0, 'rgba(0,0,0,0)');
            shade.addColorStop(1, 'rgba(10, 12, 24, 0.58)');
            ctx.fillStyle = shade;
            ctx.fillRect(-r, -r, r * 2, r * 2);
            ctx.restore();
        } else if (id === 'saturn') {
            // Back half of rings
            ctx.strokeStyle = 'rgba(253, 224, 71, 0.42)';
            ctx.lineWidth = r * 0.19;
            ctx.beginPath(); ctx.ellipse(0, 0, r * 2.15, r * 0.54, -0.25, Math.PI, Math.PI * 2); ctx.stroke();
            ctx.strokeStyle = 'rgba(202, 138, 4, 0.32)';
            ctx.lineWidth = r * 0.08;
            ctx.beginPath(); ctx.ellipse(0, 0, r * 1.72, r * 0.43, -0.25, Math.PI, Math.PI * 2); ctx.stroke();

            const g = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r);
            g.addColorStop(0, '#fef08a');
            g.addColorStop(0.68, '#ca8a04');
            g.addColorStop(1, '#713f12');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
            ctx.save();
            ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip();
            ctx.strokeStyle = 'rgba(255, 248, 210, 0.26)';
            ctx.lineWidth = r * 0.09;
            ctx.beginPath(); ctx.moveTo(-r, -r * 0.25); ctx.quadraticCurveTo(0, -r * 0.18, r, -r * 0.30); ctx.stroke();
            ctx.strokeStyle = 'rgba(120, 53, 15, 0.28)';
            ctx.lineWidth = r * 0.07;
            ctx.beginPath(); ctx.moveTo(-r, r * 0.42); ctx.quadraticCurveTo(0, r * 0.34, r, r * 0.45); ctx.stroke();
            ctx.restore();

            // Front half of rings
            ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
            ctx.lineWidth = r * 0.19;
            ctx.beginPath(); ctx.ellipse(0, 0, r * 2.15, r * 0.54, -0.25, 0, Math.PI); ctx.stroke();
            ctx.strokeStyle = 'rgba(253, 224, 71, 0.48)';
            ctx.lineWidth = r * 0.08;
            ctx.beginPath(); ctx.ellipse(0, 0, r * 1.72, r * 0.43, -0.25, 0, Math.PI); ctx.stroke();
        } else if (id === 'uranus') {
            // Uranus has a steeply tilted, very faint ring system.
            ctx.strokeStyle = 'rgba(165, 243, 252, 0.28)';
            ctx.lineWidth = Math.max(1.2, r * 0.035);
            ctx.beginPath(); ctx.ellipse(0, 0, r * 1.58, r * 0.22, 1.42, 0, Math.PI * 2); ctx.stroke();
            const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.08, 0, 0, r);
            g.addColorStop(0, '#cffafe');
            g.addColorStop(0.65, '#06b6d4');
            g.addColorStop(1, '#164e63');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
            ctx.save();
            ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip();
            ctx.strokeStyle = 'rgba(224, 242, 254, 0.18)';
            ctx.lineWidth = r * 0.11;
            ctx.beginPath(); ctx.moveTo(-r, -r * 0.24); ctx.quadraticCurveTo(0, -r * 0.18, r, -r * 0.25); ctx.stroke();
            ctx.restore();
        } else if (id === 'neptune') {
            const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.08, 0, 0, r);
            g.addColorStop(0, '#93c5fd');
            g.addColorStop(0.62, '#2563eb');
            g.addColorStop(1, '#1e1b4b');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
            ctx.save();
            ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip();
            ctx.strokeStyle = 'rgba(147, 197, 253, 0.27)';
            ctx.lineWidth = r * 0.10;
            ctx.beginPath(); ctx.moveTo(-r, -r * 0.36); ctx.quadraticCurveTo(0, -r * 0.27, r, -r * 0.39); ctx.stroke();
            ctx.strokeStyle = 'rgba(191, 219, 254, 0.22)';
            ctx.lineWidth = r * 0.06;
            ctx.beginPath(); ctx.moveTo(-r, r * 0.48); ctx.quadraticCurveTo(0, r * 0.38, r, r * 0.44); ctx.stroke();
            // Great Dark Spot and its bright companion clouds.
            ctx.fillStyle = 'rgba(15, 23, 72, 0.58)';
            ctx.beginPath(); ctx.ellipse(-r * 0.24, r * 0.12, r * 0.23, r * 0.15, -0.18, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = 'rgba(219, 234, 254, 0.62)';
            ctx.lineWidth = Math.max(1, r * 0.035);
            ctx.beginPath(); ctx.ellipse(-r * 0.42, r * 0.31, r * 0.12, r * 0.045, -0.15, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
        }

        ctx.restore();
    }

    function drawPassingPlanets(layout, W, H, alt) {
        for (const p of PLANET_SPECS) {
            const deltaAlt = p.alt - alt;
            if (Math.abs(deltaAlt) >= 920) continue;

            const fade = 1 - smoothstep(550, 920, Math.abs(deltaAlt));
            if (fade <= 0.01) continue;

            const pr = p.r * layout.planetScale;
            const anchorY = layout.isMobile ? layout.flightCruiseY : H * 0.48;
            const vertFactor = layout.isStackedMobile ? 0.34 : (layout.isCompactLandscape ? 0.48 : 0.62);
            const py = anchorY - deltaAlt * vertFactor;

            const span = layout.isStackedMobile
                ? Math.max(pr + 42 * layout.scale, layout.corridorW * 0.31)
                : Math.min(220, layout.corridorW * 0.32);
            const rawPx = layout.centerX + p.side * span;
            const margin = pr * (p.id === 'saturn' ? 1.85 : 1.1) + 12;
            const minX = layout.leftEdge + margin;
            const maxX = layout.rightEdge - margin;
            const px = minX <= maxX ? clamp(rawPx, minX, maxX) : layout.centerX;

            ctx.save();
            ctx.globalAlpha = fade;
            drawPlanetBody(p, px, py, pr);
            drawSpaceLabelBadge(px, py + pr + 18, `${p.title} · ${p.altLabel}`, 'rgba(148, 163, 184, 0.5)', W);
            ctx.restore();
        }
    }

    // Detailed terrain behind/around the pad: mountains, sea, hills, grass, road, facilities
    function drawGroundScenery(rx, layout, W, H, alt, groundY, burning) {
        const sc = layout.scale;
        const padScrollY = alt * 28 * sc;
        const baseY = groundY - padScrollY; // ground line at alt 0
        const t = performance.now() / 1000;
        const glow = clamp(ignitionFlare, 0, 1);

        // Warm launch-site glow separates the pad from the cool morning sky.
        const horizonGlow = ctx.createRadialGradient(rx, baseY - 24 * sc, 0, rx, baseY - 24 * sc, 250 * sc);
        horizonGlow.addColorStop(0, 'rgba(255, 190, 112, 0.24)');
        horizonGlow.addColorStop(0.38, 'rgba(249, 115, 22, 0.10)');
        horizonGlow.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = horizonGlow;
        ctx.fillRect(rx - 250 * sc, baseY - 274 * sc, 500 * sc, 500 * sc);

        // Far mountain range (slow parallax)
        const mY = baseY + padScrollY * 0.55 - 22 * sc;
        ctx.fillStyle = '#16233a';
        ctx.beginPath();
        ctx.moveTo(0, mY + 30 * sc);
        for (let x = 0; x <= W + 20; x += 20) {
            const h = (30 + 22 * Math.sin(x * 0.011 + 1.3) + 14 * Math.sin(x * 0.029 + 0.4) + 8 * Math.sin(x * 0.07)) * sc;
            ctx.lineTo(x, mY - h);
        }
        ctx.lineTo(W + 20, mY + 30 * sc);
        ctx.closePath();
        ctx.fill();
        // Snow caps / ridge highlight
        ctx.strokeStyle = 'rgba(186, 214, 255, 0.22)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let x = 0; x <= W + 20; x += 20) {
            const h = (30 + 22 * Math.sin(x * 0.011 + 1.3) + 14 * Math.sin(x * 0.029 + 0.4) + 8 * Math.sin(x * 0.07)) * sc;
            if (x === 0) ctx.moveTo(x, mY - h); else ctx.lineTo(x, mY - h);
        }
        ctx.stroke();

        // Nearer rolling hills
        const hY = baseY + padScrollY * 0.8 - 8 * sc;
        ctx.fillStyle = '#0f2a24';
        ctx.beginPath();
        ctx.moveTo(0, hY + 20 * sc);
        for (let x = 0; x <= W + 20; x += 16) {
            const h = (14 + 9 * Math.sin(x * 0.017 + 2.1) + 5 * Math.sin(x * 0.043)) * sc;
            ctx.lineTo(x, hY - h);
        }
        ctx.lineTo(W + 20, hY + 20 * sc);
        ctx.closePath();
        ctx.fill();

        // Ocean strip with shimmering highlights and a sun-glint column
        const sY = baseY + padScrollY * 0.9 - 6 * sc;
        const sea = ctx.createLinearGradient(0, sY - 12 * sc, 0, sY + 10 * sc);
        sea.addColorStop(0, '#1e4a6e');
        sea.addColorStop(1, '#0b2540');
        ctx.fillStyle = sea;
        ctx.fillRect(0, sY - 12 * sc, W, 22 * sc);
        ctx.fillStyle = 'rgba(186, 230, 253, 0.22)';
        for (let i = 0; i < 26; i++) {
            const x = ((i * 97.3 + t * (6 + (i % 5))) % (W + 60)) - 30;
            const y = sY - 10 * sc + ((i * 53) % 18) * sc;
            ctx.fillRect(x, y, (10 + (i % 4) * 6) * sc, 1.4 * sc);
        }

        // Ground: gradient grass with soil banding
        const gg = ctx.createLinearGradient(0, groundY, 0, groundY + 160 * sc);
        gg.addColorStop(0, '#143325');
        gg.addColorStop(0.5, '#0c1c16');
        gg.addColorStop(1, '#070f0c');
        ctx.fillStyle = gg;
        ctx.fillRect(0, groundY, W, H - groundY + 80);
        // Grass tufts
        ctx.strokeStyle = 'rgba(74, 140, 96, 0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 0; i < 90; i++) {
            const gx = (i * 71.7) % W;
            const gy = groundY + 6 * sc + ((i * 37) % 70) * sc;
            ctx.moveTo(gx, gy);
            ctx.lineTo(gx - 1.5 * sc, gy - 4 * sc);
            ctx.moveTo(gx, gy);
            ctx.lineTo(gx + 1.5 * sc, gy - 4 * sc);
        }
        ctx.stroke();
        // Access road with dashed centerline
        ctx.fillStyle = '#1b2433';
        ctx.fillRect(0, groundY + 30 * sc, W, 12 * sc);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.55)';
        for (let x = 0; x < W; x += 34 * sc) ctx.fillRect(x, groundY + 35.5 * sc, 16 * sc, 1.4 * sc);

        // Facilities anchored to the pad
        ctx.save();
        ctx.translate(rx, groundY);
        ctx.scale(sc, sc);

        // Vehicle Assembly Building (left, far)
        const vabWall = ctx.createLinearGradient(-330, -92, -212, 0);
        vabWall.addColorStop(0, '#202d40');
        vabWall.addColorStop(0.55, '#35445a');
        vabWall.addColorStop(1, '#263449');
        ctx.fillStyle = vabWall;
        ctx.fillRect(-330, -92, 118, 92);
        ctx.fillStyle = '#3a475d';
        ctx.fillRect(-330, -92, 118, 8);
        ctx.fillStyle = '#111c2c';
        ctx.fillRect(-292, -78, 42, 78);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
        ctx.lineWidth = 1;
        for (const seamX of [-319, -306, -278, -263, -226]) {
            ctx.beginPath();
            ctx.moveTo(seamX, -82);
            ctx.lineTo(seamX, -4);
            ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.beginPath();
        ctx.moveTo(-329, -83);
        ctx.lineTo(-213, -83);
        ctx.stroke();
        // Lit control-room windows with cool glass highlights.
        for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 2; c++) {
                const wx = -244 + c * 14;
                const wy = -72 + r * 16;
                ctx.fillStyle = 'rgba(253, 224, 71, 0.18)';
                ctx.fillRect(wx - 2, wy - 2, 12, 10);
                ctx.fillStyle = 'rgba(253, 224, 71, 0.78)';
                ctx.fillRect(wx, wy, 8, 6);
                ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
                ctx.fillRect(wx + 1, wy + 1, 2, 4);
            }
        }
        // Recessed hangar door ribs add scale to the assembly building.
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.55)';
        for (let x = -288; x < -255; x += 8) {
            ctx.beginPath();
            ctx.moveTo(x, -74);
            ctx.lineTo(x, -4);
            ctx.stroke();
        }
        ctx.fillStyle = 'rgba(56, 189, 248, 0.65)';
        ctx.fillRect(-288, -8, 34, 2);

        // Cryogenic propellant tanks (right), with domed ends and service legs.
        for (let i = 0; i < 2; i++) {
            const cx = 190 + i * 50;
            const tankBody = ctx.createLinearGradient(cx - 18, 0, cx + 18, 0);
            tankBody.addColorStop(0, '#64748b');
            tankBody.addColorStop(0.28, '#e2e8f0');
            tankBody.addColorStop(0.62, '#aab8ca');
            tankBody.addColorStop(1, '#475569');
            ctx.fillStyle = tankBody;
            ctx.fillRect(cx - 17, -34, 34, 27);
            ctx.beginPath();
            ctx.ellipse(cx, -34, 17, 8, 0, Math.PI, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.ellipse(cx, -7, 17, 7, 0, 0, Math.PI);
            ctx.fill();
            ctx.strokeStyle = 'rgba(226, 232, 240, 0.58)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(cx - 13, -24);
            ctx.lineTo(cx + 13, -24);
            ctx.moveTo(cx - 13, -14);
            ctx.lineTo(cx + 13, -14);
            ctx.stroke();
            ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
            ctx.fillRect(cx - 10, -33, 3, 23);
            ctx.strokeStyle = '#64748b';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(cx - 11, -2);
            ctx.lineTo(cx - 14, 0);
            ctx.moveTo(cx + 11, -2);
            ctx.lineTo(cx + 14, 0);
            ctx.moveTo(cx, -1);
            ctx.lineTo(cx, 0);
            ctx.stroke();
        }
        // Pipeline to the pad
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(190, -4); ctx.lineTo(126, -4); ctx.stroke();

        // Control bunker and compact telemetry mast (no rotating dish).
        const bunkerWall = ctx.createLinearGradient(285, -28, 339, 0);
        bunkerWall.addColorStop(0, '#26374b');
        bunkerWall.addColorStop(1, '#172638');
        ctx.fillStyle = bunkerWall;
        ctx.fillRect(285, -26, 54, 26);
        ctx.fillStyle = '#475569';
        ctx.fillRect(285, -28, 54, 4);
        ctx.fillStyle = '#111c2b';
        ctx.fillRect(290, -19, 9, 19);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.75)';
        ctx.fillRect(303, -21, 7, 5);
        ctx.fillRect(314, -21, 7, 5);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.fillRect(304, -20, 2, 3);
        ctx.fillRect(315, -20, 2, 3);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(329, -28);
        ctx.lineTo(329, -58);
        ctx.moveTo(322, -51);
        ctx.lineTo(336, -51);
        ctx.moveTo(324, -45);
        ctx.lineTo(334, -45);
        ctx.moveTo(326, -39);
        ctx.lineTo(332, -39);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
        ctx.beginPath();
        ctx.moveTo(329, -55);
        ctx.lineTo(325, -51);
        ctx.moveTo(329, -55);
        ctx.lineTo(333, -51);
        ctx.stroke();
        const telemetryBeacon = Math.sin(t * 3.2) > 0.1;
        ctx.fillStyle = telemetryBeacon ? '#67e8f9' : '#164e63';
        ctx.beginPath();
        ctx.arc(329, -60, 2, 0, Math.PI * 2);
        ctx.fill();
        if (telemetryBeacon) {
            const beaconGlow = ctx.createRadialGradient(329, -60, 0, 329, -60, 9);
            beaconGlow.addColorStop(0, 'rgba(103, 232, 249, 0.45)');
            beaconGlow.addColorStop(1, 'rgba(103, 232, 249, 0)');
            ctx.fillStyle = beaconGlow;
            ctx.beginPath();
            ctx.arc(329, -60, 9, 0, Math.PI * 2);
            ctx.fill();
        }

        // Lightning-protection masts with blinking beacons
        const beaconOn = Math.sin(t * 3.2) > 0.2;
        for (const mx of [-150, 150, 255]) {
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(mx, 0); ctx.lineTo(mx, -118); ctx.stroke();
            ctx.fillStyle = beaconOn ? '#ef4444' : '#7f1d1d';
            ctx.beginPath(); ctx.arc(mx, -120, 2.6, 0, Math.PI * 2); ctx.fill();
            if (beaconOn) {
                const bg = ctx.createRadialGradient(mx, -120, 0, mx, -120, 14);
                bg.addColorStop(0, 'rgba(239, 68, 68, 0.5)');
                bg.addColorStop(1, 'rgba(239, 68, 68, 0)');
                ctx.fillStyle = bg;
                ctx.beginPath(); ctx.arc(mx, -120, 14, 0, Math.PI * 2); ctx.fill();
            }
        }

        // Floodlight poles with cones of light on the rocket
        for (const fx of [-104, 104]) {
            ctx.strokeStyle = '#64748b';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(fx, 0); ctx.lineTo(fx, -52); ctx.stroke();
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(fx - 5, -57, 10, 5);
            const dir = fx < 0 ? 1 : -1;
            const lg = ctx.createLinearGradient(fx, -54, fx + dir * 90, -90);
            lg.addColorStop(0, `rgba(254, 249, 195, ${(0.22 + glow * 0.2).toFixed(3)})`);
            lg.addColorStop(1, 'rgba(254, 249, 195, 0)');
            ctx.fillStyle = lg;
            ctx.beginPath();
            ctx.moveTo(fx, -54);
            ctx.lineTo(fx + dir * 95, -120);
            ctx.lineTo(fx + dir * 95, -40);
            ctx.closePath();
            ctx.fill();
        }

        // Perimeter fence
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = -W; x <= W; x += 22) {
            if (Math.abs(x) < 130) continue;
            ctx.moveTo(x, 0); ctx.lineTo(x, -9);
        }
        ctx.moveTo(-W, -8); ctx.lineTo(-130, -8);
        ctx.moveTo(130, -8); ctx.lineTo(W, -8);
        ctx.stroke();

        // Palm-like trees on the shoreline
        ctx.strokeStyle = '#3b2a1a';
        for (const px of [-420, -380, 400, 440]) {
            const sway = Math.sin(t * 1.3 + px) * 2;
            ctx.lineWidth = 2.4;
            ctx.beginPath(); ctx.moveTo(px, 0); ctx.quadraticCurveTo(px + sway, -18, px + sway * 1.5, -34); ctx.stroke();
            ctx.strokeStyle = '#1f6f46';
            ctx.lineWidth = 2;
            for (let a = -2; a <= 2; a++) {
                ctx.beginPath();
                ctx.moveTo(px + sway * 1.5, -34);
                ctx.quadraticCurveTo(px + sway * 1.5 + a * 7, -42, px + sway * 1.5 + a * 11, -30);
                ctx.stroke();
            }
            ctx.strokeStyle = '#3b2a1a';
        }

        // Heat shimmer / scorch glow on the ground at ignition
        if (glow > 0.05 || (burning && alt < 18)) {
            const ga = clamp(Math.max(glow, burning ? 0.6 : 0), 0, 1);
            const sg = ctx.createRadialGradient(0, 2, 6, 0, 2, 260);
            sg.addColorStop(0, `rgba(251, 146, 60, ${(0.35 * ga).toFixed(3)})`);
            sg.addColorStop(1, 'rgba(251, 146, 60, 0)');
            ctx.fillStyle = sg;
            ctx.fillRect(-260, -60, 520, 70);
        }
        ctx.restore();
    }

    function drawLaunchPadAndTower(rx, layout, W, H, alt, burning) {
        if (alt > 46) return;

        const sc = layout.scale;
        const padScrollY = alt * 28 * sc;
        const groundY = layout.padRestY + 42 * sc + padScrollY;
        if (groundY > H + 210) return;

        ctx.save();
        // Detailed terrain & facilities (also paints the full-width ground)
        drawGroundScenery(rx, layout, W, H, alt, groundY, burning);

        // Scaled launch complex anchored at (rx, groundY)
        ctx.translate(rx, groundY);
        ctx.scale(sc, sc);

        // Coastal concrete pad apron
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.moveTo(-122, 12);
        ctx.lineTo(-102, -4);
        ctx.lineTo(102, -4);
        ctx.lineTo(122, 12);
        ctx.closePath();
        ctx.fill();

        // Pad top deck highlight
        ctx.fillStyle = '#475569';
        ctx.fillRect(-102, -6, 204, 5);

        // Recessed flame trench + blast deflector glow
        ctx.fillStyle = '#090d16';
        ctx.fillRect(-38, -1, 76, 15);
        if (ignitionFlare > 0.05 || (burning && alt < 18)) {
            const glowAlpha = clamp(Math.max(ignitionFlare, burning ? 0.7 : 0), 0, 1);
            const tg = ctx.createRadialGradient(0, 4, 4, 0, 4, 62);
            tg.addColorStop(0, `rgba(254, 240, 138, ${(0.9 * glowAlpha).toFixed(3)})`);
            tg.addColorStop(0.45, `rgba(249, 115, 22, ${(0.55 * glowAlpha).toFixed(3)})`);
            tg.addColorStop(1, 'rgba(249, 115, 22, 0)');
            ctx.fillStyle = tg;
            ctx.beginPath();
            ctx.arc(0, 4, 62, 0, Math.PI * 2);
            ctx.fill();
        }

        // Hold-down clamps on pad
        ctx.fillStyle = '#64748b';
        ctx.fillRect(-28, -12, 6, 8);
        ctx.fillRect(22, -12, 6, 8);

        // Red-and-white lattice gantry tower beside pad
        const towerX = -68;
        const towerW = 24;
        const towerH = 166;
        const towerTop = -towerH;

        // Tower base concrete pedestal
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(towerX - 4, -10, towerW + 8, 12);

        // Alternating red/white vertical columns & cross-lattice
        const segs = 7;
        const segH = (towerH - 8) / segs;
        for (let s = 0; s < segs; s++) {
            const sy = towerTop + s * segH;
            ctx.strokeStyle = s % 2 === 0 ? '#dc2626' : '#f1f5f9';
            ctx.lineWidth = 2.6;
            ctx.strokeRect(towerX, sy, towerW, segH);
            ctx.beginPath();
            ctx.moveTo(towerX, sy);
            ctx.lineTo(towerX + towerW, sy + segH);
            ctx.moveTo(towerX + towerW, sy);
            ctx.lineTo(towerX, sy + segH);
            ctx.stroke();
        }

        // Tower windows, blinking beacon and pad markings
        ctx.fillStyle = 'rgba(253, 224, 71, 0.7)';
        for (let w = 0; w < 5; w++) ctx.fillRect(towerX + 8, towerTop + 20 + w * 26, 8, 4);
        ctx.fillStyle = Math.sin(performance.now() / 300) > 0 ? '#ef4444' : '#7f1d1d';
        ctx.beginPath();
        ctx.arc(towerX + towerW * 0.5, towerTop - 24, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#facc15';
        for (let m = -96; m < 96; m += 24) ctx.fillRect(m, 5, 12, 2);

        // Lightning mast on top of tower
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(towerX + towerW * 0.5, towerTop);
        ctx.lineTo(towerX + towerW * 0.5, towerTop - 22);
        ctx.stroke();

        // Retracting umbilical service arms (upper crew arm + lower fueling arm)
        const retract = smoothstep(0.2, 10, alt);
        const upperAngle = retract * 1.18;
        const lowerAngle = retract * 1.05;

        const drawServiceArm = (anchorY, len, angle, accent) => {
            ctx.save();
            ctx.translate(towerX + towerW, anchorY);
            ctx.rotate(-angle);
            ctx.fillStyle = '#e2e8f0';
            ctx.fillRect(0, -3, len, 6);
            ctx.fillStyle = accent;
            ctx.fillRect(len - 8, -4, 8, 8);
            ctx.restore();
        };

        drawServiceArm(towerTop + 34, 34, upperAngle, '#f97316');
        drawServiceArm(towerTop + 82, 32, lowerAngle, '#38bdf8');

        ctx.restore();
    }

    // ---------------- Multi-Stage Rocket Renderer ----------------
    function drawRocket(rx, ry, stgNum, idleOnPad, boost, isGemActive, alt, burning, scale) {
        ctx.save();
        ctx.translate(rx, ry);
        const sc = scale || 1;
        ctx.scale(sc, sc);

        const flicker = 0.86 + Math.random() * 0.34;
        const plumeScale = stgNum === 4 ? 68 : (44 + boost * 74);
        const plumeLen = idleOnPad ? 0 : plumeScale * flicker;

        const engineGlowAlpha = idleOnPad ? 0.055 : clamp(0.13 + boost * 0.12, 0.13, 0.42);
        const engineGlow = ctx.createRadialGradient(0, 30, 2, 0, 30, stgNum === 4 ? 40 : 64);
        engineGlow.addColorStop(0, `rgba(125, 211, 252, ${engineGlowAlpha.toFixed(3)})`);
        engineGlow.addColorStop(0.48, `rgba(249, 115, 22, ${(engineGlowAlpha * 0.42).toFixed(3)})`);
        engineGlow.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = engineGlow;
        ctx.beginPath();
        ctx.arc(0, 30, stgNum === 4 ? 40 : 64, 0, Math.PI * 2);
        ctx.fill();

        // Gem-burn outer aura
        if (!idleOnPad && isGemActive) {
            const aura = ctx.createRadialGradient(0, 12, 8, 0, 12, 74);
            aura.addColorStop(0, 'rgba(250, 204, 21, 0.32)');
            aura.addColorStop(0.55, 'rgba(56, 189, 248, 0.16)');
            aura.addColorStop(1, 'rgba(56, 189, 248, 0)');
            ctx.fillStyle = aura;
            ctx.beginPath();
            ctx.arc(0, 12, 74, 0, Math.PI * 2);
            ctx.fill();
        }

        // Exhaust Plume
        if (!idleOnPad) {
            if (stgNum === 4) {
                const ig = ctx.createLinearGradient(0, 26, 0, 26 + plumeLen);
                ig.addColorStop(0, 'rgba(224, 242, 254, 0.98)');
                ig.addColorStop(0.45, 'rgba(56, 189, 248, 0.65)');
                ig.addColorStop(1, 'rgba(56, 189, 248, 0)');
                ctx.fillStyle = ig;
                ctx.beginPath();
                ctx.moveTo(-7, 26); ctx.lineTo(7, 26); ctx.lineTo(0, 26 + plumeLen); ctx.closePath();
                ctx.fill();
            } else {
                const nozzleY = stgNum === 3 ? 34 : 40;
                const fg = ctx.createLinearGradient(0, nozzleY, 0, nozzleY + plumeLen);
                fg.addColorStop(0, '#fffbeb');
                fg.addColorStop(0.28, stgNum === 3 ? '#38bdf8' : '#facc15');
                fg.addColorStop(0.68, stgNum === 3 ? '#6366f1' : '#f97316');
                fg.addColorStop(1, 'rgba(249, 115, 22, 0)');
                ctx.fillStyle = fg;
                ctx.beginPath();
                ctx.moveTo(-11, nozzleY - 2); ctx.lineTo(11, nozzleY - 2); ctx.lineTo(0, nozzleY + plumeLen); ctx.closePath();
                ctx.fill();

                if (stgNum === 1) {
                    [-20, 20].forEach(bx => {
                        ctx.beginPath();
                        ctx.moveTo(bx - 5.5, 39); ctx.lineTo(bx + 5.5, 39); ctx.lineTo(bx, 39 + plumeLen * 0.8); ctx.closePath();
                        ctx.fill();
                    });
                }
            }
        }

        // Max-Q atmospheric vapor shock cone during supersonic climb (12..46 km)
        if (burning && alt > 12 && alt < 46) {
            const coneAlpha = Math.sin(clamp((alt - 12) / 34, 0, 1) * Math.PI) * 0.28;
            ctx.strokeStyle = `rgba(226, 232, 240, ${coneAlpha.toFixed(3)})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-30, -24);
            ctx.quadraticCurveTo(0, -86, 30, -24);
            ctx.stroke();
        }

        // Stage 4: Deployed Solar-Wing Ion Cruiser
        if (stgNum === 4) {
            const drawSolarWing = (wx, dir) => {
                // Support boom
                ctx.fillStyle = '#fbbf24';
                ctx.fillRect(dir > 0 ? 11 : -16, 2, 5, 4);
                // Solar array panel
                ctx.fillStyle = '#0284c7';
                ctx.strokeStyle = '#7dd3fc';
                ctx.lineWidth = 1.4;
                ctx.fillRect(wx, -5, 36, 18);
                ctx.strokeRect(wx, -5, 36, 18);
                // Photovoltaic cell grid
                ctx.strokeStyle = 'rgba(224, 242, 254, 0.38)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(wx, 4); ctx.lineTo(wx + 36, 4);
                ctx.moveTo(wx + 12, -5); ctx.lineTo(wx + 12, 13);
                ctx.moveTo(wx + 24, -5); ctx.lineTo(wx + 24, 13);
                ctx.stroke();
            };
            drawSolarWing(-51, -1);
            drawSolarWing(15, 1);

            // Cruiser hull
            const hull = ctx.createLinearGradient(-13, 0, 13, 0);
            hull.addColorStop(0, '#cbd5e1');
            hull.addColorStop(0.42, '#ffffff');
            hull.addColorStop(1, '#94a3b8');
            ctx.fillStyle = hull;
            ctx.beginPath();
            ctx.moveTo(0, -36);
            ctx.quadraticCurveTo(13, -16, 12, 18);
            ctx.lineTo(-12, 18);
            ctx.quadraticCurveTo(-13, -16, 0, -36);
            ctx.fill();

            // Gold Kapton spacecraft bus
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(-11, 5, 22, 12);
            ctx.fillStyle = '#334155';
            ctx.fillRect(-7, 18, 14, 8);

            // Glowing Ion core sensor
            ctx.fillStyle = '#0f172a';
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(0, -11, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#38bdf8';
            ctx.beginPath(); ctx.arc(0, -11, 2.3, 0, Math.PI * 2); ctx.fill();

            ctx.restore();
            return;
        }

        // Stage 1: Twin Solid Rocket Boosters (SRBs)
        if (stgNum === 1) {
            [-20, 20].forEach(bx => {
                // Strut connectors
                ctx.fillStyle = '#64748b';
                ctx.fillRect(bx > 0 ? 11 : -16, -2, 5, 3);
                ctx.fillRect(bx > 0 ? 11 : -16, 24, 5, 3);

                const srbGrad = ctx.createLinearGradient(bx - 6, 0, bx + 6, 0);
                srbGrad.addColorStop(0, '#cbd5e1');
                srbGrad.addColorStop(0.45, '#f8fafc');
                srbGrad.addColorStop(1, '#94a3b8');
                ctx.fillStyle = srbGrad;
                ctx.fillRect(bx - 5.5, -10, 11, 46);
                ctx.strokeStyle = 'rgba(15, 23, 42, 0.48)';
                ctx.lineWidth = 0.8;
                ctx.strokeRect(bx - 5.5, -10, 11, 46);
                ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
                ctx.fillRect(bx - 3.2, -8, 1.4, 27);
                ctx.fillStyle = 'rgba(30, 41, 59, 0.52)';
                ctx.fillRect(bx - 5.5, 1, 11, 2);
                ctx.fillRect(bx - 5.5, 18, 11, 2);

                // Orange SRB nose cone & band
                ctx.fillStyle = '#f97316';
                ctx.beginPath();
                ctx.moveTo(bx - 5.5, -10);
                ctx.lineTo(bx, -23);
                ctx.lineTo(bx + 5.5, -10);
                ctx.closePath();
                ctx.fill();
                ctx.fillRect(bx - 5.5, 21, 11, 5);

                // SRB nozzle
                ctx.fillStyle = '#475569';
                ctx.beginPath();
                ctx.moveTo(bx - 4, 36);
                ctx.lineTo(bx + 4, 36);
                ctx.lineTo(bx + 5.2, 41);
                ctx.lineTo(bx - 5.2, 41);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = '#1e293b';
                ctx.beginPath();
                ctx.ellipse(bx, 39, 3.2, 1.6, 0, 0, Math.PI * 2);
                ctx.fill();
            });
        }

        // Core Hull (Stages 1, 2, 3)
        const bodyTop = stgNum === 3 ? -36 : -54;
        const bodyBot = stgNum === 3 ? 28 : 34;

        // Delta tail fins (Stages 1 & 2)
        if (stgNum <= 2) {
            ctx.fillStyle = '#ea580c';
            ctx.beginPath();
            ctx.moveTo(-12, 14); ctx.lineTo(-22, 34); ctx.lineTo(-12, 34); ctx.closePath(); ctx.fill();
            ctx.beginPath();
            ctx.moveTo(12, 14); ctx.lineTo(22, 34); ctx.lineTo(12, 34); ctx.closePath(); ctx.fill();
        }

        const hullGrad = ctx.createLinearGradient(-13, 0, 13, 0);
        hullGrad.addColorStop(0, '#cbd5e1');
        hullGrad.addColorStop(0.42, '#ffffff');
        hullGrad.addColorStop(1, '#94a3b8');
        ctx.fillStyle = hullGrad;
        ctx.beginPath();
        ctx.moveTo(0, bodyTop - 16);
        ctx.quadraticCurveTo(13, bodyTop + 4, 12, bodyBot);
        ctx.lineTo(-12, bodyBot);
        ctx.quadraticCurveTo(-13, bodyTop + 4, 0, bodyTop - 16);
        ctx.fill();
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.62)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        // Long reflective edge and fine construction seams give the hull shape.
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-6.5, bodyTop + 10);
        ctx.quadraticCurveTo(-8.5, bodyTop + 25, -7, bodyBot - 5);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(51, 65, 85, 0.42)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(8, bodyTop + 12);
        ctx.quadraticCurveTo(10, bodyTop + 27, 8, bodyBot - 4);
        ctx.stroke();
        if (stgNum <= 2) {
            for (const seamY of [bodyTop + 42, bodyTop + 61]) {
                ctx.fillStyle = 'rgba(71, 85, 105, 0.72)';
                ctx.fillRect(-11.5, seamY, 23, 1.4);
                ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
                ctx.fillRect(-10, seamY + 1.4, 20, 1);
            }
            ctx.fillStyle = 'rgba(56, 189, 248, 0.68)';
            ctx.fillRect(7.5, bodyTop + 31, 2.2, 8);
            ctx.fillRect(7.5, bodyTop + 44, 2.2, 5);
        }

        // Nosecone accent
        const noseGradient = ctx.createLinearGradient(-10, 0, 10, 0);
        noseGradient.addColorStop(0, stgNum === 3 ? '#0284c7' : '#c2410c');
        noseGradient.addColorStop(0.48, stgNum === 3 ? '#7dd3fc' : '#fb923c');
        noseGradient.addColorStop(1, stgNum === 3 ? '#0369a1' : '#ea580c');
        ctx.fillStyle = noseGradient;
        ctx.beginPath();
        ctx.moveTo(0, bodyTop - 16);
        ctx.quadraticCurveTo(8, bodyTop - 3, 9.5, bodyTop + 6);
        ctx.lineTo(-9.5, bodyTop + 6);
        ctx.quadraticCurveTo(-8, bodyTop - 3, 0, bodyTop - 16);
        ctx.fill();
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
        ctx.lineWidth = 0.9;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-1, bodyTop - 10);
        ctx.quadraticCurveTo(-5, bodyTop - 1, -5.5, bodyTop + 4);
        ctx.stroke();

        // Interstage / thermal band
        if (stgNum <= 2) {
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(-12, -2, 24, 5);
        } else if (stgNum === 3) {
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(-12, 18, 24, 5);
        }

        // Sensor / crew viewport
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, bodyTop + 22, 4.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(186, 230, 253, 0.85)';
        ctx.beginPath();
        ctx.arc(-1.3, bodyTop + 20.6, 1.3, 0, Math.PI * 2);
        ctx.fill();

        // Main Engine Bell
        const engineBell = ctx.createLinearGradient(-10, 0, 10, 0);
        engineBell.addColorStop(0, '#1e293b');
        engineBell.addColorStop(0.5, '#94a3b8');
        engineBell.addColorStop(1, '#334155');
        ctx.fillStyle = engineBell;
        ctx.beginPath();
        ctx.moveTo(-7, bodyBot);
        ctx.lineTo(7, bodyBot);
        ctx.lineTo(10, bodyBot + 8);
        ctx.lineTo(-10, bodyBot + 8);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
        ctx.beginPath();
        ctx.ellipse(0, bodyBot + 7, 7.3, 1.8, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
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
                if (typeof onAltitudeStep === 'function') {
                    onAltitudeStep(displayAlt, prevAlt);
                }
                if (typeof onBurnComplete === 'function') {
                    onBurnComplete(burn.meta);
                }
            } else {
                let nextAlt = computeBurnAltitude(burn, t);
                if (burn.toAlt >= burn.fromAlt && nextAlt < prevAlt) {
                    nextAlt = prevAlt;
                }
                displayAlt = nextAlt;
                thrustBoost = Math.max(thrustBoost, burn.isGem ? 1.35 : 0.95);
                if (burn.fromAlt < 45 && displayAlt < 22) {
                    ignitionFlare = Math.max(ignitionFlare, 0.85);
                    cameraShake = Math.max(cameraShake, 3.2);
                }
                if (typeof onAltitudeStep === 'function') {
                    onAltitudeStep(displayAlt, prevAlt);
                }
            }
        }

        const burning = Boolean(activeBurn);
        flightPulse = burning ? 1 : Math.max(0, flightPulse - dt * 1.4);
        thrustBoost = burning ? thrustBoost : Math.max(0, thrustBoost - dt * 0.95);
        cameraShake = Math.max(0, cameraShake - dt * 14);
        ignitionFlare = Math.max(0, ignitionFlare - dt * 1.6);
        separationFlash = Math.max(0, separationFlash - dt * 2.8);
        gemAura = burning && activeBurn && activeBurn.isGem ? 1 : Math.max(0, gemAura - dt * 1.2);

        // 1. Sky-to-space gradient
        const pal = getSkyPalette(displayAlt);
        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, pal.top);
        sky.addColorStop(1, pal.bot);
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);

        // 2. Interstellar nebula (7600 -> 10500+ km)
        drawInterstellarNebula(W, H, displayAlt);

        // 3. Multi-depth parallax stars
        const nowSec = (rafNow || now) / 1000;
        if (pal.starAlpha > 0.02) {
            const stretch = displayAlt > 80 && thrustBoost > 0.35 ? thrustBoost * 10 : 0;
            for (const s of stars) {
                const sy = ((s.y * H + displayAlt * 0.45 * s.layer) % H + H) % H;
                const sx = s.x * W;
                const tw = 0.45 + 0.55 * Math.sin(nowSec * 2.1 + s.phase);
                ctx.fillStyle = `${s.hue}${(pal.starAlpha * tw * 0.92).toFixed(3)})`;
                if (stretch > 1) {
                    ctx.fillRect(sx - s.r * 0.5, sy, Math.max(1, s.r * 1.2), Math.max(s.r * 2, stretch * s.layer));
                } else {
                    ctx.beginPath();
                    ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }

        // Rocket screen corridor coordinates
        const layout = getViewportLayout(W, H);
        const sc = layout.scale;
        const shakeX = cameraShake > 0.15 ? (Math.random() - 0.5) * cameraShake * sc : 0;
        const shakeY = cameraShake > 0.15 ? (Math.random() - 0.5) * cameraShake * sc : 0;
        const rx = layout.centerX + shakeX;
        const ry = layout.baseRy + shakeY;

        // 4. Curved glowing Earth limb (32..640 km)
        drawEarthLimb(rx, layout, W, H, displayAlt);

        // 5. LEO Orbital Station pass (~400 km)
        drawLeoSatellite(layout, W, H, displayAlt, nowSec);

        // 6. Passing procedural planets + labels
        drawPassingPlanets(layout, W, H, displayAlt);

        // 7. Troposphere passing clouds (< 64 km)
        if (displayAlt < 64) {
            const cloudStep = 28 * sc;
            const cloudScroll = displayAlt * cloudStep;
            const cloudFade = 1 - smoothstep(42, 64, displayAlt);
            const cloudBaseY = layout.isStackedMobile ? layout.stageBottom : H * 0.64;
            for (const c of clouds) {
                c.x = (c.x + c.speed * dt) % 1.28;
                const cy = cloudBaseY - (c.altKm * cloudStep - cloudScroll);
                if (cy > -90 && cy < H + 90) {
                    const cx = c.x * W - 90;
                    const cw = c.w * sc;
                    const ch = c.h * sc;
                    ctx.fillStyle = `rgba(241, 245, 249, ${(c.alpha * cloudFade).toFixed(3)})`;
                    ctx.beginPath();
                    ctx.ellipse(cx, cy, cw * 0.5, ch * 0.5, 0, 0, Math.PI * 2);
                    ctx.ellipse(cx - cw * 0.25, cy + 6 * sc, cw * 0.34, ch * 0.38, 0, 0, Math.PI * 2);
                    ctx.ellipse(cx + cw * 0.25, cy + 6 * sc, cw * 0.34, ch * 0.38, 0, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }

        // 8. Concrete launch pad, flame trench, gantry tower & retracting service arms
        drawLaunchPadAndTower(rx, layout, W, H, displayAlt, burning);

        // 9. Detached tumbling stages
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
            const dsc = ds.scale || sc;
            ctx.save();
            ctx.globalAlpha = Math.max(0, ds.life);
            ctx.translate(ds.x, ds.y);
            ctx.rotate(ds.rot);
            ctx.scale(dsc, dsc);
            if (ds.kind === 'srb') {
                ctx.fillStyle = '#cbd5e1';
                ctx.fillRect(-5, -20, 10, 40);
                ctx.fillStyle = '#f97316';
                ctx.fillRect(-5, -20, 10, 7);
                ctx.fillStyle = '#475569';
                ctx.fillRect(-4, 20, 8, 4);
            } else {
                ctx.fillStyle = '#94a3b8';
                ctx.fillRect(-11, -20, 22, 40);
                ctx.fillStyle = ds.kind === 'core2' ? '#f59e0b' : '#f97316';
                ctx.fillRect(-11, -20, 22, 6);
                ctx.fillStyle = '#475569';
                ctx.fillRect(-8, 20, 16, 6);
            }
            ctx.restore();
        }

        // 10. Particles (pad steam, trench smoke, thruster exhaust, RCS puffs, sparks)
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
            ctx.save();
            const rad = Math.max(0.5,
                p.kind === 'steam' || p.kind === 'trenchSmoke'
                    ? p.r * (1.6 - p.life * 0.6)
                    : p.r * p.life
            );
            if (p.kind === 'steam') {
                ctx.globalAlpha = p.life * 0.36;
                ctx.fillStyle = '#e2e8f0';
            } else if (p.kind === 'trenchSmoke') {
                ctx.globalAlpha = p.life * 0.44;
                ctx.fillStyle = p.life > 0.72 ? '#cbd5e1' : '#94a3b8';
            } else if (p.kind === 'rcs') {
                ctx.globalAlpha = p.life * 0.55;
                ctx.fillStyle = '#e0f2fe';
            } else if (p.kind === 'spark') {
                ctx.globalAlpha = p.life * 0.92;
                ctx.fillStyle = p.life > 0.5 ? '#fef08a' : '#f97316';
            } else if (p.kind === 'ion') {
                ctx.globalAlpha = p.life * 0.78;
                ctx.fillStyle = '#38bdf8';
            } else if (p.kind === 'plasma') {
                ctx.globalAlpha = p.life * 0.78;
                ctx.fillStyle = '#a855f7';
            } else {
                ctx.globalAlpha = p.life * 0.74;
                ctx.fillStyle = p.life > 0.62 ? '#fef08a' : '#f97316';
            }
            ctx.beginPath();
            ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        // Expanding separation shockwaves & flash
        for (let i = shockwaves.length - 1; i >= 0; i--) {
            const sw = shockwaves[i];
            sw.r += sw.speed * dt;
            sw.life -= dt * 1.9;
            if (sw.life <= 0) {
                shockwaves.splice(i, 1);
                continue;
            }
            ctx.save();
            ctx.globalAlpha = Math.max(0, sw.life * 0.65);
            ctx.strokeStyle = sw.color;
            ctx.lineWidth = 2.5 * sw.life;
            ctx.beginPath();
            ctx.arc(sw.x, sw.y, Math.max(1, sw.r), 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        if (separationFlash > 0.02) {
            ctx.save();
            const flashR = 95 * sc;
            const fg = ctx.createRadialGradient(rx, ry + 12 * sc, 4 * sc, rx, ry + 12 * sc, flashR);
            fg.addColorStop(0, `rgba(255, 251, 235, ${(separationFlash * 0.75).toFixed(3)})`);
            fg.addColorStop(0.5, `rgba(56, 189, 248, ${(separationFlash * 0.35).toFixed(3)})`);
            fg.addColorStop(1, 'rgba(56, 189, 248, 0)');
            ctx.fillStyle = fg;
            ctx.beginPath();
            ctx.arc(rx, ry + 12 * sc, flashR, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        // 11. Draw active Rocket Stage
        drawRocket(rx, ry, currentStageNum, idleOnPad, thrustBoost, gemAura > 0.15, displayAlt, burning, sc);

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
            if (onPadReady) {
                onPadReady();
            }
        },

        startBurn(options) {
            const opts = options || {};
            const fromAlt = Number.isFinite(opts.fromAlt) ? opts.fromAlt : displayAlt;
            const toAlt = Number.isFinite(opts.toAlt) ? opts.toAlt : fromAlt;
            const durationSec = Math.max(0.05, Number(opts.durationSec) || 2.4);
            const isGem = Boolean(opts.isGem);

            displayAlt = fromAlt;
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

            let prev = displayAlt;
            const target = burn.toAlt;

            // Step cleanly through any crossed stage thresholds in ascending order
            const sortedStages = [...stages].sort((a, b) => a.minAlt - b.minAlt);
            for (const s of sortedStages) {
                if (s.minAlt > prev && s.minAlt < target) {
                    displayAlt = s.minAlt;
                    if (typeof onAltitudeStep === 'function') {
                        onAltitudeStep(displayAlt, prev);
                    }
                    prev = displayAlt;
                }
            }

            displayAlt = target;
            if (typeof onAltitudeStep === 'function') {
                onAltitudeStep(displayAlt, prev);
            }
            if (typeof onBurnComplete === 'function') {
                onBurnComplete(burn.meta);
            }
        },

        isBurning() {
            return Boolean(activeBurn);
        },

        getDisplayAlt() {
            return displayAlt;
        },

        setInstantAltitude(alt, stageNum) {
            activeBurn = null;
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
            if (typeof onAltitudeStep === 'function') {
                onAltitudeStep(displayAlt, displayAlt);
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
                y: ry + 16 * sc,
                r: 8 * sc,
                speed: 230 * sc,
                life: 1,
                color: currentStageNum === 4 ? '#38bdf8' : '#fef08a'
            });

            if (currentStageNum === 2) {
                detachedStages.push(
                    { kind: 'srb', x: rx - 20 * sc, y: ry + 26 * sc, vx: -56 * sc, vy: 58 * sc, rot: 0, vrot: -1.45, life: 1, scale: sc },
                    { kind: 'srb', x: rx + 20 * sc, y: ry + 26 * sc, vx:  56 * sc, vy: 58 * sc, rot: 0, vrot:  1.45, life: 1, scale: sc }
                );
            } else if (currentStageNum === 3) {
                detachedStages.push({ kind: 'core1', x: rx, y: ry + 48 * sc, vx: -18 * sc, vy: 88 * sc, rot: 0, vrot: -0.78, life: 1, scale: sc });
            } else if (currentStageNum === 4) {
                detachedStages.push({ kind: 'core2', x: rx, y: ry + 34 * sc, vx:  20 * sc, vy: 92 * sc, rot: 0, vrot:  0.88, life: 1, scale: sc });
            }
        },

        reset() {
            activeBurn = null;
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
        }
    };

    window.OrbitalVisuals = OrbitalVisuals;
})();
