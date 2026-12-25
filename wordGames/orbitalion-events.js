// ============================================================
//  Orbitalion — Cozy Pixel-Art Interactive Sky & Space Events
//  Exposes window.OrbitalEvents
// ============================================================

(function () {
    'use strict';

    // ---------------- Caps & Constants ----------------
    const MAX_PARTICLES = 140;
    const MAX_TRAILS = 120;
    const MAX_RINGS = 16;
    const MAX_LABELS = 10;

    // Generous hitbox padding (px) for cozy desktop + touch tapping
    const HIT_PAD_DEFAULT = 32;
    const HIT_PAD_FAST = 36;

    // ---------------- Math Helpers ----------------
    function clamp(v, lo, hi) {
        return v < lo ? lo : (v > hi ? hi : v);
    }

    function randRange(lo, hi) {
        return lo + Math.random() * (hi - lo);
    }

    function pick(arr) {
        return arr[Math.floor(Math.random() * arr.length)];
    }

    // ---------------- 3x5 Crisp Pixel Bitmap Font ----------------
    // Every glyph is 5 rows of 3-bit strings (1 = filled pixel)
    const PIXEL_FONT = {
        'A': ['010', '101', '111', '101', '101'],
        'B': ['110', '101', '110', '101', '110'],
        'C': ['011', '100', '100', '100', '011'],
        'D': ['110', '101', '101', '101', '110'],
        'E': ['111', '100', '110', '100', '111'],
        'F': ['111', '100', '110', '100', '100'],
        'G': ['011', '100', '101', '101', '011'],
        'H': ['101', '101', '111', '101', '101'],
        'I': ['111', '010', '010', '010', '111'],
        'J': ['001', '001', '001', '101', '010'],
        'K': ['101', '101', '110', '101', '101'],
        'L': ['100', '100', '100', '100', '111'],
        'M': ['101', '111', '111', '101', '101'],
        'N': ['110', '101', '101', '101', '101'],
        'O': ['010', '101', '101', '101', '010'],
        'P': ['110', '101', '110', '100', '100'],
        'Q': ['010', '101', '101', '111', '001'],
        'R': ['110', '101', '110', '101', '101'],
        'S': ['011', '100', '010', '001', '110'],
        'T': ['111', '010', '010', '010', '010'],
        'U': ['101', '101', '101', '101', '111'],
        'V': ['101', '101', '101', '101', '010'],
        'W': ['101', '101', '111', '111', '101'],
        'X': ['101', '101', '010', '101', '101'],
        'Y': ['101', '101', '010', '010', '010'],
        'Z': ['111', '001', '010', '100', '111'],
        '0': ['111', '101', '101', '101', '111'],
        '1': ['010', '110', '010', '010', '111'],
        '2': ['110', '001', '010', '100', '111'],
        '3': ['110', '001', '010', '001', '110'],
        '4': ['101', '101', '111', '001', '001'],
        '5': ['111', '100', '110', '001', '110'],
        '6': ['011', '100', '111', '101', '111'],
        '7': ['111', '001', '010', '010', '010'],
        '8': ['111', '101', '111', '101', '111'],
        '9': ['111', '101', '111', '001', '110'],
        '+': ['000', '010', '111', '010', '000'],
        '-': ['000', '000', '111', '000', '000'],
        '!': ['010', '010', '010', '000', '010'],
        '.': ['000', '000', '000', '000', '010'],
        ' ': ['000', '000', '000', '000', '000']
    };

    // ---------------- Handcrafted Pixel-Art Sprite Maps ----------------

    // 1. Retro UFO Saucer (18x10)
    // Legend:
    //   w = bright glass highlight, g = cyan glass dome, c = deeper cyan glass
    //   e = cute alien eyes/silhouette, s = light silver, m = mid silver, d = dark hull
    //   1..5 = cycling rim light slots, b = thruster underglow
    const UFO_SPRITE = [
        '......gggggg......',
        '.....gwgggggg.....',
        '....gwwgeegccg....',
        '....gggeeecccg....',
        '..ssssmmmmmmssss..',
        '.sm1mm2mm3mm4mm5s.',
        'sdddddddddddddddds',
        '.ddddmmmmmmmmdddd.',
        '...ddbbbbbbbbdd...',
        '.....bb....bb.....'
    ];
    const UFO_RIM_COLORS = ['#f43f5e', '#fde047', '#34d399', '#38bdf8', '#c084fc'];

    // 2. Tumbling Pixel Asteroids (4 handcrafted 12x12 rotation frames)
    // Legend: h = highlight rock, m = mid rock, d = shadow rock, o = glowing ore/crystal, k = core glint
    const ASTEROID_FRAMES = [
        [
            '....mmmm....',
            '..mmhhhhmm..',
            '.mhhmmokhhm.',
            '.mhmddoommm.',
            'mhmmddmmmdmm',
            'mmdmmmmmmddm',
            'mddmmommmddm',
            'mmdmkooomddm',
            '.mmddmmdddm.',
            '.dmddmmddmd.',
            '..dddddddd..',
            '....dddd....'
        ],
        [
            '...mmmmm....',
            '..mhhhhmm...',
            '.mhhmmdhhmm.',
            'mhmmddmmokmm',
            'mmddmmmmokdm',
            'mmdmmmmmmddm',
            'mmdmmommmddm',
            '.mddmkomddd.',
            '.mmddmmdddm.',
            '..mddddddd..',
            '...dddddd...',
            '............'
        ],
        [
            '....mmmm....',
            '..mhhhhmmm..',
            '.mhmmddmhhm.',
            '.mmddmmmmhm.',
            'mddmmmmmmmdm',
            'mddmookmmddm',
            'mmdmmokmmddm',
            'mmmdmmmmdddm',
            '.mddmddmddm.',
            '.dmddddddmd.',
            '..dddddddd..',
            '....dddd....'
        ],
        [
            '....mmmmm...',
            '...mhhhhmm..',
            '.mmhhmdmmhm.',
            '.mkommmddmm.',
            'mmokmmmmddmm',
            'mddmmmmmmddm',
            'mddmmommmddm',
            '.dddmkomddm.',
            '.mdddmmddmm.',
            '..dddddmmd..',
            '...dddddd...',
            '............'
        ]
    ];

    const ASTEROID_PALETTES = [
        // Warm amber-ore asteroid
        { h: '#cbd5e1', m: '#64748b', d: '#334155', o: '#f59e0b', k: '#fef08a' },
        // Deep cyan-mineral asteroid
        { h: '#94a3b8', m: '#475569', d: '#1e293b', o: '#38bdf8', k: '#e0f2fe' },
        // Cozy terracotta-gold space rock
        { h: '#d6b49c', m: '#8c6249', d: '#4a3123', o: '#fbbf24', k: '#fef3c7' }
    ];

    // 4a. Solar-Panel CubeSat (22x9)
    // Legend: p = panel dark blue, b = panel bright blue, l = panel grid highlight
    //         g = gold foil bright, y = gold foil mid, o = gold foil shadow
    //         a = antenna/metal, L = blinking LED
    const CUBESAT_SPRITE = [
        '..........a...........',
        '..........a...........',
        '.pppppp..gyg..pppppp..',
        'pbbllbbpagygapbbllbbp.',
        'pbbllbbpggLggpbbllbbp.',
        'pbbllbbpayoyapbbllbbp.',
        '.pppppp..yoy..pppppp..',
        '.........a.a..........',
        '........a...a.........'
    ];

    // 4b. Voyager-style Gold-Dish Probe (19x11)
    // Legend: w = white dish bright, s = dish silver, d = dish shadow
    //         g = gold bus bright, y = gold mid, o = gold shadow
    //         a = strut/boom, L = blinking cyan/red LED, r = secondary beacon
    const VOYAGER_SPRITE = [
        '......wwwww........',
        '....wwsssssww......',
        '...wsdddddddsw.....',
        '....wwsssssww......',
        '......wwaww........',
        '.......aaa.........',
        '......ggyggaaaaaaaa',
        '.....gyyLyyga.....r',
        '......oyoyo........',
        '.....a.....a.......',
        '....a.......a......'
    ];

    // 6a. Cozy Pixel Weather Balloon (10x16)
    // Legend: w = cream highlight, o = warm orange, c = coral-orange, d = deep orange shadow
    //         t = tether string, s = white sonde box, b = blue accent, L = blinking sonde LED
    const BALLOON_SPRITE = [
        '...wwoo...',
        '..wwwooc..',
        '.wwwooccd.',
        '.wwoocccd.',
        'wwooccccdd',
        'wwooccccdd',
        '.wwoocccd.',
        '.wwoocccd.',
        '..wooccd..',
        '...wocd...',
        '....tt....',
        '....tt....',
        '...t..t...',
        '...sLbs...',
        '...ssss...',
        '....tt....'
    ];

    // 6b. Pixel Bird Flapping Frames (7x4)
    const BIRD_FRAMES = [
        [
            'b.....b',
            '.b...b.',
            '..bbb..',
            '...d...'
        ],
        [
            '.......',
            'bb...bb',
            '..bbb..',
            '...d...'
        ],
        [
            '.......',
            '..bbb..',
            '.b.d.b.',
            'b.....b'
        ]
    ];

    // ---------------- Pixel Drawing Primitives ----------------

    function drawPixelMap(ctx, map, palette, cx, cy, px, flipX) {
        const rows = map.length;
        const cols = map[0].length;
        const ox = Math.round(cx - (cols * px) * 0.5);
        const oy = Math.round(cy - (rows * px) * 0.5);

        for (let r = 0; r < rows; r++) {
            const rowStr = map[r];
            const py = oy + r * px;
            let c = 0;
            while (c < cols) {
                const idx = flipX ? (cols - 1 - c) : c;
                const ch = rowStr[idx];
                const color = palette[ch];
                if (!color) {
                    c++;
                    continue;
                }
                let run = 1;
                while (c + run < cols) {
                    const nIdx = flipX ? (cols - 1 - (c + run)) : (c + run);
                    if (palette[rowStr[nIdx]] === color) {
                        run++;
                    } else {
                        break;
                    }
                }
                ctx.fillStyle = color;
                ctx.fillRect(ox + c * px, py, run * px, px);
                c += run;
            }
        }
    }

    // Stepped pixel-art ring (zero ctx.arc / ctx.stroke!)
    function drawPixelRing(ctx, cx, cy, radius, px, color, alpha, rainbow, phaseShift) {
        if (radius < 2 || alpha <= 0.02) return;
        const icx = Math.round(cx);
        const icy = Math.round(cy);
        const stepSize = Math.max(2, px);
        const count = clamp(Math.round((Math.PI * 2 * radius) / (stepSize * 2.1)), 12, 56);
        const half = Math.floor(stepSize * 0.5);

        ctx.globalAlpha = clamp(alpha, 0, 1);
        for (let i = 0; i < count; i++) {
            const ang = (Math.PI * 2 * i) / count + (phaseShift || 0);
            const rx = Math.round((icx + Math.cos(ang) * radius) / stepSize) * stepSize;
            const ry = Math.round((icy + Math.sin(ang) * radius) / stepSize) * stepSize;
            ctx.fillStyle = rainbow
                ? UFO_RIM_COLORS[(i + Math.floor((phaseShift || 0) * 6)) % UFO_RIM_COLORS.length]
                : color;
            ctx.fillRect(rx - half, ry - half, stepSize, stepSize);
        }
    }

    // Crisp 4-point pixel cross-star
    function drawPixelCrossStar(ctx, cx, cy, armLen, px, color, coreColor) {
        const x = Math.round(cx);
        const y = Math.round(cy);
        const half = Math.floor(px * 0.5);
        const arm = Math.max(1, Math.round(armLen));

        ctx.fillStyle = color;
        ctx.fillRect(x - arm * px - half, y - half, (arm * 2 + 1) * px, px);
        ctx.fillRect(x - half, y - arm * px - half, px, (arm * 2 + 1) * px);

        if (coreColor) {
            ctx.fillStyle = coreColor;
            ctx.fillRect(x - half, y - half, px, px);
        }
    }

    // Crisp pixel-art text badge (zero fillText blur!)
    function drawPixelLabel(ctx, text, cx, cy, px, color, alpha, W) {
        const upper = String(text || '').toUpperCase();
        const charW = 3;
        const charH = 5;
        const gap = 1;
        const totalCols = upper.length * (charW + gap) - gap;
        const textW = totalCols * px;
        const textH = charH * px;

        const padX = px * 3;
        const padY = px * 2;
        const boxW = textW + padX * 2;
        const boxH = textH + padY * 2;

        const clampedCx = clamp(Math.round(cx), Math.ceil(boxW * 0.5) + 10, Math.max(Math.ceil(boxW * 0.5) + 10, W - Math.ceil(boxW * 0.5) - 10));
        const bx = Math.round(clampedCx - boxW * 0.5);
        const by = Math.round(cy - boxH * 0.5);

        ctx.globalAlpha = clamp(alpha, 0, 1);

        // Stepped cozy dark pixel pill background (notched corners)
        ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
        ctx.fillRect(bx + px, by, boxW - px * 2, boxH);
        ctx.fillRect(bx, by + px, boxW, boxH - px * 2);

        // Crisp 1-pixel colored border with clipped corners
        ctx.fillStyle = color;
        ctx.fillRect(bx + px, by, boxW - px * 2, px);
        ctx.fillRect(bx + px, by + boxH - px, boxW - px * 2, px);
        ctx.fillRect(bx, by + px, px, boxH - px * 2);
        ctx.fillRect(bx + boxW - px, by + px, px, boxH - px * 2);

        const tx0 = bx + padX;
        const ty0 = by + padY;

        // 1px dark shadow + crisp colored glyph pixels
        for (let pass = 0; pass < 2; pass++) {
            const dx = pass === 0 ? px : 0;
            const dy = pass === 0 ? px : 0;
            ctx.fillStyle = pass === 0 ? '#020617' : color;

            for (let i = 0; i < upper.length; i++) {
                const glyph = PIXEL_FONT[upper[i]] || PIXEL_FONT[' '];
                const gx = tx0 + i * (charW + gap) * px + dx;
                for (let r = 0; r < charH; r++) {
                    const row = glyph[r];
                    for (let c = 0; c < charW; c++) {
                        if (row[c] === '1') {
                            ctx.fillRect(gx + c * px, ty0 + r * px + dy, px, px);
                        }
                    }
                }
            }
        }
    }

    // ---------------- Module State ----------------
    let entities = [];
    let particles = [];
    let trails = [];
    let rings = [];
    let labels = [];

    let lastAlt = 0;
    let lastW = 1280;
    let lastH = 720;

    // Independent spawn timers (seconds until next spawn / check)
    let timers = {
        ufo: 18,
        asteroid: 18,
        meteor: 4.5,
        satellite: 5.5,
        comet: 22,
        balloon: 2.8,
        birds: 4.5
    };

    function resetTimers() {
        timers.ufo = randRange(18, 26);
        timers.asteroid = randRange(18, 26);
        timers.meteor = randRange(4.0, 7.5);
        timers.satellite = randRange(5.5, 9.5);
        timers.comet = randRange(22, 32);
        timers.balloon = randRange(2.2, 4.2);
        timers.birds = randRange(3.8, 6.8);
    }

    function pushParticle(p) {
        if (particles.length >= MAX_PARTICLES) {
            particles.shift();
        }
        particles.push(p);
    }

    function pushTrail(t) {
        if (trails.length >= MAX_TRAILS) {
            trails.shift();
        }
        trails.push(t);
    }

    function pushRing(r) {
        if (rings.length >= MAX_RINGS) {
            rings.shift();
        }
        rings.push(r);
    }

    function pushLabel(l) {
        if (labels.length >= MAX_LABELS) {
            labels.shift();
        }
        labels.push(l);
    }

    function countByKind(kind) {
        let n = 0;
        for (let i = 0; i < entities.length; i++) {
            if (entities[i].kind === kind) n++;
        }
        return n;
    }

    function getPixelScale(W) {
        return W < 560 ? 2 : 3;
    }

    // Safe vertical spawn band (clears topbar ~68px & avoids lower deck)
    function pickSkyY(H, minFrac, maxFrac) {
        const minY = Math.max(72, Math.round(H * minFrac));
        const maxY = Math.max(minY + 32, Math.round(H * maxFrac));
        return randRange(minY, maxY);
    }

    // ---------------- Entity Spawners ----------------

    function spawnUfo(W, H) {
        const px = getPixelScale(W);
        const dir = Math.random() < 0.5 ? 1 : -1;
        const speed = randRange(58, 86);
        const baseY = pickSkyY(H, 0.14, 0.50);
        entities.push({
            kind: 'ufo',
            clickable: true,
            triggered: false,
            state: 'cruise',
            warpTime: 0,
            x: dir === 1 ? -48 : W + 48,
            y: baseY,
            baseY,
            vx: dir * speed,
            vy: randRange(-5, 5),
            dir,
            px,
            halfW: Math.round(9 * px),
            halfH: Math.round(5 * px),
            hitPad: HIT_PAD_DEFAULT,
            age: 0,
            bobAmp: randRange(9, 16),
            bobFreq: randRange(1.7, 2.5),
            phase: randRange(0, Math.PI * 2),
            trailTimer: 0
        });
    }

    function spawnAsteroid(W, H) {
        const px = getPixelScale(W);
        const dir = Math.random() < 0.5 ? 1 : -1;
        const speedX = randRange(36, 72);
        const speedY = randRange(12, 34);
        const y = pickSkyY(H, 0.12, 0.46);
        const palette = pick(ASTEROID_PALETTES);
        entities.push({
            kind: 'asteroid',
            clickable: true,
            triggered: false,
            x: dir === 1 ? -36 : W + 36,
            y,
            vx: dir * speedX,
            vy: speedY,
            dir,
            px,
            halfW: Math.round(6 * px),
            halfH: Math.round(6 * px),
            hitPad: HIT_PAD_DEFAULT,
            palette,
            frame: Math.floor(Math.random() * ASTEROID_FRAMES.length),
            frameSpeed: randRange(2.4, 4.2),
            frameDir: Math.random() < 0.5 ? 1 : -1,
            age: 0
        });
    }

    function spawnMeteor(W, H) {
        const px = getPixelScale(W);
        const dir = Math.random() < 0.5 ? 1 : -1;
        const speed = randRange(175, 245);
        const angle = dir === 1 ? randRange(0.24, 0.54) : (Math.PI - randRange(0.24, 0.54));
        const isGold = Math.random() < 0.62;
        const startX = dir === 1 ? randRange(-20, W * 0.42) : randRange(W * 0.58, W + 20);
        const startY = pickSkyY(H, 0.10, 0.34);

        entities.push({
            kind: 'meteor',
            clickable: true,
            triggered: false,
            x: startX,
            y: startY,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            dir,
            px,
            halfW: Math.round(5 * px),
            halfH: Math.round(5 * px),
            hitPad: HIT_PAD_FAST,
            isGold,
            headColor: isGold ? '#fde047' : '#67e8f9',
            tailColor: isGold ? '#fb923c' : '#38bdf8',
            age: 0,
            trailTimer: 0
        });
    }

    function spawnSatellite(W, H, alt) {
        const px = getPixelScale(W);
        const dir = Math.random() < 0.5 ? 1 : -1;
        const isVoyager = alt >= 400 && Math.random() < 0.55;
        const speed = randRange(34, 56);
        const baseY = pickSkyY(H, 0.15, 0.52);

        entities.push({
            kind: 'satellite',
            variant: isVoyager ? 'voyager' : 'cubesat',
            clickable: true,
            triggered: false,
            pingAnim: 0,
            x: dir === 1 ? -54 : W + 54,
            y: baseY,
            baseY,
            vx: dir * speed,
            vy: randRange(-4, 4),
            dir,
            px,
            halfW: Math.round((isVoyager ? 9.5 : 11) * px),
            halfH: Math.round((isVoyager ? 5.5 : 4.5) * px),
            hitPad: HIT_PAD_DEFAULT,
            age: 0,
            phase: randRange(0, Math.PI * 2)
        });
    }

    function spawnComet(W, H) {
        const px = getPixelScale(W);
        const dir = Math.random() < 0.5 ? 1 : -1;
        const speed = randRange(92, 132);
        const angle = dir === 1 ? randRange(0.14, 0.34) : (Math.PI - randRange(0.14, 0.34));
        const startX = dir === 1 ? -46 : W + 46;
        const startY = pickSkyY(H, 0.12, 0.38);

        entities.push({
            kind: 'comet',
            clickable: true,
            triggered: false,
            flareAnim: 0,
            x: startX,
            y: startY,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            dir,
            px,
            halfW: Math.round(7 * px),
            halfH: Math.round(7 * px),
            hitPad: HIT_PAD_FAST,
            age: 0,
            trailTimer: 0
        });
    }

    function spawnBalloon(W, H) {
        const px = getPixelScale(W);
        const dir = Math.random() < 0.5 ? 1 : -1;
        const speedX = randRange(18, 32);
        const baseY = pickSkyY(H, 0.18, 0.54);

        entities.push({
            kind: 'balloon',
            clickable: true,
            triggered: false,
            pingAnim: 0,
            x: dir === 1 ? -30 : W + 30,
            y: baseY,
            baseY,
            vx: dir * speedX,
            vy: randRange(-6, -2.5),
            dir,
            px,
            halfW: Math.round(5 * px),
            halfH: Math.round(8 * px),
            hitPad: HIT_PAD_DEFAULT,
            age: 0,
            phase: randRange(0, Math.PI * 2)
        });
    }

    function spawnBirdFlock(W, H) {
        const px = Math.max(2, getPixelScale(W) - 1);
        const dir = Math.random() < 0.5 ? 1 : -1;
        const speedX = randRange(44, 68);
        const baseY = pickSkyY(H, 0.16, 0.48);
        const count = 3 + Math.floor(Math.random() * 3); // 3..5 birds in V-formation
        const members = [];
        for (let i = 0; i < count; i++) {
            const rank = i === 0 ? 0 : Math.ceil(i / 2);
            const side = i === 0 ? 0 : (i % 2 === 1 ? -1 : 1);
            members.push({
                ox: -dir * rank * (10 * px) + randRange(-2, 2),
                oy: side * rank * (6 * px) + randRange(-2, 2),
                phase: randRange(0, Math.PI * 2)
            });
        }
        entities.push({
            kind: 'birds',
            clickable: false,
            triggered: false,
            x: dir === 1 ? -64 : W + 64,
            y: baseY,
            baseY,
            vx: dir * speedX,
            vy: randRange(-4, 3),
            dir,
            px,
            members,
            age: 0,
            phase: randRange(0, Math.PI * 2)
        });
    }

    // ---------------- Click Reaction FX Builders ----------------

    function triggerUfoReaction(e) {
        e.triggered = true;
        e.clickable = false;
        e.state = 'warp';
        e.warpTime = 0;

        // Joyful rainbow plasma rings
        pushRing({
            x: e.x, y: e.y, r: 8, speed: 155, life: 1, decay: 1.55,
            px: e.px, color: '#5eead4', rainbow: true, phase: 0
        });
        pushRing({
            x: e.x, y: e.y, r: 4, speed: 105, life: 1, decay: 1.25,
            px: e.px, color: '#fde047', rainbow: true, phase: 1.4
        });

        // Rainbow plasma sparkles & cross-stars
        for (let i = 0; i < 24; i++) {
            const ang = (Math.PI * 2 * i) / 24 + randRange(-0.15, 0.15);
            const spd = randRange(55, 175);
            pushParticle({
                x: e.x,
                y: e.y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                px: e.px,
                size: i % 3 === 0 ? 2 : 1,
                life: 1,
                decay: randRange(1.0, 1.7),
                color: UFO_RIM_COLORS[i % UFO_RIM_COLORS.length],
                coreColor: '#ffffff',
                kind: i % 3 === 0 ? 'star' : 'pixel',
                drag: 2.0
            });
        }

        pushLabel({
            text: '+15 KM UFO!',
            x: e.x,
            y: e.y - 24,
            vy: -34,
            life: 1,
            decay: 0.62,
            color: '#5eead4',
            px: Math.max(2, e.px)
        });

        return { kind: 'ufo', label: 'UFO CONTACT!', bonusKm: 15, color: '#5eead4' };
    }

    function triggerAsteroidReaction(e, idx) {
        e.triggered = true;
        e.clickable = false;

        // Crisp amber zap ring
        pushRing({
            x: e.x, y: e.y, r: 6, speed: 140, life: 1, decay: 1.9,
            px: e.px, color: '#fbbf24', rainbow: false, phase: 0
        });

        // Glowing amber/cyan mineral shards + shaded rock chunks
        const shardColors = ['#fbbf24', '#fef08a', '#38bdf8', '#67e8f9', '#94a3b8', '#64748b'];
        for (let i = 0; i < 22; i++) {
            const ang = (Math.PI * 2 * i) / 22 + randRange(-0.22, 0.22);
            const spd = randRange(48, 165);
            const isMineral = i % 3 !== 2;
            pushParticle({
                x: e.x + randRange(-6, 6),
                y: e.y + randRange(-6, 6),
                vx: Math.cos(ang) * spd + e.vx * 0.25,
                vy: Math.sin(ang) * spd + e.vy * 0.25,
                px: e.px,
                size: isMineral ? (i % 4 === 0 ? 2 : 1) : 2,
                life: 1,
                decay: randRange(1.05, 1.85),
                color: isMineral ? shardColors[i % 4] : shardColors[4 + (i % 2)],
                coreColor: isMineral ? '#ffffff' : null,
                kind: (isMineral && i % 4 === 0) ? 'star' : 'shard',
                drag: 1.6
            });
        }

        pushLabel({
            text: '+5 KM ASTEROID!',
            x: e.x,
            y: e.y - 20,
            vy: -32,
            life: 1,
            decay: 0.68,
            color: '#fbbf24',
            px: Math.max(2, e.px)
        });

        // Remove shattered rock
        entities.splice(idx, 1);

        return { kind: 'asteroid', label: 'ASTEROID ZAPPED!', bonusKm: 5, color: '#fbbf24' };
    }

    function triggerMeteorReaction(e, idx) {
        e.triggered = true;
        e.clickable = false;

        // Golden wish burst ring
        pushRing({
            x: e.x, y: e.y, r: 6, speed: 155, life: 1, decay: 1.75,
            px: e.px, color: '#fde047', rainbow: false, phase: 0
        });

        // Burst of twinkling pixel cross-stars
        const wishColors = ['#fde047', '#fef9c3', '#fb923c', '#67e8f9', '#ffffff'];
        for (let i = 0; i < 22; i++) {
            const ang = (Math.PI * 2 * i) / 22 + randRange(-0.18, 0.18);
            const spd = randRange(45, 160);
            pushParticle({
                x: e.x,
                y: e.y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                px: e.px,
                size: i % 2 === 0 ? 2 : 1,
                life: 1,
                decay: randRange(0.95, 1.65),
                color: wishColors[i % wishColors.length],
                coreColor: '#ffffff',
                kind: i % 2 === 0 ? 'star' : 'pixel',
                drag: 2.2
            });
        }

        pushLabel({
            text: '+8 KM WISH!',
            x: e.x,
            y: e.y - 20,
            vy: -34,
            life: 1,
            decay: 0.65,
            color: '#fde047',
            px: Math.max(2, e.px)
        });

        entities.splice(idx, 1);

        return { kind: 'meteor', label: 'WISH CAUGHT!', bonusKm: 8, color: '#fde047' };
    }

    function triggerSatelliteReaction(e) {
        e.triggered = true;
        e.clickable = false;
        e.pingAnim = 1.0;

        // Concentric telemetry wave rings
        pushRing({
            x: e.x, y: e.y, r: 8, speed: 135, life: 1, decay: 1.45,
            px: e.px, color: '#38bdf8', rainbow: false, phase: 0
        });
        pushRing({
            x: e.x, y: e.y, r: 3, speed: 92, life: 1, decay: 1.15,
            px: e.px, color: '#a5f3fc', rainbow: false, phase: 0.5
        });

        // Telemetry bit sparkles
        const colors = ['#38bdf8', '#a5f3fc', '#34d399', '#fde047'];
        for (let i = 0; i < 16; i++) {
            const ang = (Math.PI * 2 * i) / 16 + randRange(-0.14, 0.14);
            const spd = randRange(42, 125);
            pushParticle({
                x: e.x,
                y: e.y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                px: e.px,
                size: i % 4 === 0 ? 2 : 1,
                life: 1,
                decay: randRange(1.15, 1.8),
                color: colors[i % colors.length],
                coreColor: '#ffffff',
                kind: i % 4 === 0 ? 'star' : 'pixel',
                drag: 2.1
            });
        }

        pushLabel({
            text: '+6 KM PROBE!',
            x: e.x,
            y: e.y - 22,
            vy: -32,
            life: 1,
            decay: 0.66,
            color: '#38bdf8',
            px: Math.max(2, e.px)
        });

        return { kind: 'satellite', label: 'PROBE PINGED!', bonusKm: 6, color: '#38bdf8' };
    }

    function triggerCometReaction(e) {
        e.triggered = true;
        e.clickable = false;
        e.flareAnim = 1.0;
        e.vx *= 1.9;
        e.vy *= 1.9;

        // Icy starlight rings
        pushRing({
            x: e.x, y: e.y, r: 8, speed: 160, life: 1, decay: 1.4,
            px: e.px, color: '#67e8f9', rainbow: false, phase: 0
        });
        pushRing({
            x: e.x, y: e.y, r: 4, speed: 112, life: 1, decay: 1.15,
            px: e.px, color: '#ecfeff', rainbow: false, phase: 0.8
        });

        // Icy starlight cross-stars & frost crystals
        const iceColors = ['#67e8f9', '#cffafe', '#38bdf8', '#ffffff', '#bae6fd'];
        for (let i = 0; i < 26; i++) {
            const ang = (Math.PI * 2 * i) / 26 + randRange(-0.18, 0.18);
            const spd = randRange(50, 170);
            pushParticle({
                x: e.x,
                y: e.y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                px: e.px,
                size: i % 2 === 0 ? 2 : 1,
                life: 1,
                decay: randRange(0.95, 1.65),
                color: iceColors[i % iceColors.length],
                coreColor: '#ffffff',
                kind: i % 2 === 0 ? 'star' : 'shard',
                drag: 1.8
            });
        }

        pushLabel({
            text: '+12 KM COMET!',
            x: e.x,
            y: e.y - 24,
            vy: -34,
            life: 1,
            decay: 0.62,
            color: '#67e8f9',
            px: Math.max(2, e.px)
        });

        return { kind: 'comet', label: 'COMET DUST!', bonusKm: 12, color: '#67e8f9' };
    }

    function triggerBalloonReaction(e) {
        e.triggered = true;
        e.clickable = false;
        e.pingAnim = 1.0;
        e.vy = Math.min(e.vy, -18); // Happy buoyant hop!

        // Cheerful telemetry blip rings
        pushRing({
            x: e.x, y: e.y + e.px * 4, r: 5, speed: 118, life: 1, decay: 1.65,
            px: e.px, color: '#fb923c', rainbow: false, phase: 0
        });
        pushRing({
            x: e.x, y: e.y + e.px * 4, r: 2, speed: 78, life: 1, decay: 1.35,
            px: e.px, color: '#fef08a', rainbow: false, phase: 0.6
        });

        // Cheerful warm blip sparkles
        const colors = ['#fb923c', '#fde047', '#fff7ed', '#38bdf8'];
        for (let i = 0; i < 14; i++) {
            const ang = (Math.PI * 2 * i) / 14 + randRange(-0.2, 0.2);
            const spd = randRange(36, 110);
            pushParticle({
                x: e.x,
                y: e.y + e.px * 2,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd - 16,
                px: e.px,
                size: i % 3 === 0 ? 2 : 1,
                life: 1,
                decay: randRange(1.2, 1.85),
                color: colors[i % colors.length],
                coreColor: '#ffffff',
                kind: i % 3 === 0 ? 'star' : 'pixel',
                drag: 2.2
            });
        }

        pushLabel({
            text: '+3 KM SONDE!',
            x: e.x,
            y: e.y - 22,
            vy: -30,
            life: 1,
            decay: 0.68,
            color: '#fb923c',
            px: Math.max(2, e.px)
        });

        return { kind: 'balloon', label: 'SONDE PING!', bonusKm: 3, color: '#fb923c' };
    }

    // ---------------- Entity Renderers ----------------

    function drawUfo(ctx, e, nowSec) {
        const px = e.px;
        const ix = Math.round(e.x);
        const iy = Math.round(e.y);

        // Hyper-warp stretch streak when clicked!
        if (e.state === 'warp') {
            const stretch = Math.round(px * (10 + e.warpTime * 55));
            const dir = e.dir;
            const tailStart = dir === 1 ? ix - stretch : ix;

            // Rainbow-cyan stepped warp beam
            ctx.globalAlpha = 0.92;
            ctx.fillStyle = '#5eead4';
            ctx.fillRect(tailStart, iy - px * 2, stretch, px * 4);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(tailStart + (dir === 1 ? Math.round(stretch * 0.3) : 0), iy - px, Math.round(stretch * 0.7), px * 2);
            ctx.fillStyle = '#c084fc';
            ctx.fillRect(tailStart, iy - px * 3, Math.round(stretch * 0.55), px);
            ctx.fillStyle = '#fde047';
            ctx.fillRect(tailStart, iy + px * 2, Math.round(stretch * 0.55), px);
        }

        // Shimmering pixel tractor beam underneath while cruising
        if (e.state === 'cruise') {
            const beamPulse = 0.55 + 0.45 * Math.sin(nowSec * 5.2 + e.phase);
            if (beamPulse > 0.25) {
                const beamTop = iy + px * 5;
                const beamRows = 9;
                for (let r = 0; r < beamRows; r++) {
                    const rowW = (3 + r) * 2 * px;
                    const rowY = beamTop + r * px * 2;
                    const fade = (1 - r / beamRows) * 0.36 * beamPulse;
                    ctx.globalAlpha = fade;
                    ctx.fillStyle = r % 2 === 0 ? '#5eead4' : '#67e8f9';
                    // Dithered horizontal pixel bars for cozy retro beam shimmer
                    const offset = ((Math.floor(nowSec * 10) + r) % 2) * px;
                    for (let bx = -rowW * 0.5 + offset; bx < rowW * 0.5; bx += px * 2) {
                        ctx.fillRect(Math.round(ix + bx), rowY, px, px);
                    }
                }
                // Rising little sparkle dots inside tractor beam
                ctx.globalAlpha = 0.78 * beamPulse;
                ctx.fillStyle = '#e0f2fe';
                for (let s = 0; s < 3; s++) {
                    const sy = beamTop + Math.round(((1 - ((nowSec * 0.9 + s * 0.33) % 1)) * beamRows * px * 2) / px) * px;
                    const sx = ix + Math.round(Math.sin(nowSec * 3 + s * 2.1) * px * 3);
                    ctx.fillRect(sx, sy, px, px);
                }
            }
        }

        // Cycling rim light palette
        const shift = Math.floor(nowSec * 7.5);
        const palette = {
            w: '#ffffff',
            g: '#67e8f9',
            c: '#06b6d4',
            e: '#134e4a',
            s: '#f1f5f9',
            m: '#94a3b8',
            d: '#334155',
            b: (Math.floor(nowSec * 12) % 2 === 0) ? '#5eead4' : '#38bdf8',
            '1': UFO_RIM_COLORS[(shift + 0) % UFO_RIM_COLORS.length],
            '2': UFO_RIM_COLORS[(shift + 1) % UFO_RIM_COLORS.length],
            '3': UFO_RIM_COLORS[(shift + 2) % UFO_RIM_COLORS.length],
            '4': UFO_RIM_COLORS[(shift + 3) % UFO_RIM_COLORS.length],
            '5': UFO_RIM_COLORS[(shift + 4) % UFO_RIM_COLORS.length]
        };

        ctx.globalAlpha = 1;
        drawPixelMap(ctx, UFO_SPRITE, palette, ix, iy, px, false);

        // Soft pixel aura corner glints on glass dome
        if (Math.floor(nowSec * 5 + e.phase) % 2 === 0) {
            ctx.globalAlpha = 0.85;
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(ix - px * 2, iy - px * 4, px, px);
        }
    }

    function drawAsteroid(ctx, e, nowSec) {
        const idx = ((Math.floor(e.frame) % ASTEROID_FRAMES.length) + ASTEROID_FRAMES.length) % ASTEROID_FRAMES.length;
        ctx.globalAlpha = 1;
        drawPixelMap(ctx, ASTEROID_FRAMES[idx], e.palette, e.x, e.y, e.px, e.dir < 0);

        // Occasional cozy ore glint pixel
        if (Math.sin(nowSec * 6 + e.x * 0.04) > 0.72) {
            ctx.globalAlpha = 0.9;
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(Math.round(e.x), Math.round(e.y - e.px), e.px, e.px);
        }
    }

    function drawMeteor(ctx, e, nowSec) {
        const px = e.px;
        const speed = Math.hypot(e.vx, e.vy) || 1;
        const ux = -e.vx / speed;
        const uy = -e.vy / speed;

        // Stepped pixel streak tail
        const segments = 15;
        for (let i = segments; i >= 1; i--) {
            const t = i / segments;
            const tx = Math.round((e.x + ux * i * px * 2.1) / px) * px;
            const ty = Math.round((e.y + uy * i * px * 2.1) / px) * px;
            const w = i <= 4 ? px * 2 : px;
            ctx.globalAlpha = clamp((1 - t) * 0.9, 0.08, 0.92);
            ctx.fillStyle = i <= 3 ? '#ffffff' : (i <= 8 ? e.headColor : e.tailColor);
            ctx.fillRect(tx - Math.floor(w * 0.5), ty - Math.floor(w * 0.5), w, w);

            // Alternating sparkle pixel alongside tail
            if (i % 3 === 1 && ((Math.floor(nowSec * 16) + i) % 2 === 0)) {
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(tx + px, ty - px, px, px);
            }
        }

        // Bright pixel cross-star head
        ctx.globalAlpha = 1;
        drawPixelCrossStar(ctx, e.x, e.y, 2, px, e.headColor, '#ffffff');
    }

    function drawSatellite(ctx, e, nowSec) {
        const px = e.px;
        const fastBlink = e.pingAnim > 0.05;
        const blinkOn = Math.floor(nowSec * (fastBlink ? 14 : 3.2) + e.phase) % 2 === 0;
        const ledColor = e.triggered
            ? (blinkOn ? '#34d399' : '#67e8f9')
            : (blinkOn ? '#ef4444' : '#38bdf8');

        ctx.globalAlpha = 1;
        if (e.variant === 'voyager') {
            const palette = {
                w: '#f8fafc',
                s: '#cbd5e1',
                d: '#64748b',
                g: '#fde047',
                y: '#f59e0b',
                o: '#b45309',
                a: '#94a3b8',
                L: ledColor,
                r: blinkOn ? '#38bdf8' : '#f43f5e'
            };
            drawPixelMap(ctx, VOYAGER_SPRITE, palette, e.x, e.y, px, e.dir < 0);
        } else {
            const palette = {
                p: '#1e3a8a',
                b: '#2563eb',
                l: '#93c5fd',
                g: '#fde047',
                y: '#f59e0b',
                o: '#92400e',
                a: '#cbd5e1',
                L: ledColor
            };
            drawPixelMap(ctx, CUBESAT_SPRITE, palette, e.x, e.y, px, e.dir < 0);
        }

        // Tiny glowing pixel halo around blinking LED
        if (blinkOn) {
            ctx.globalAlpha = 0.55;
            ctx.fillStyle = ledColor;
            ctx.fillRect(Math.round(e.x - px), Math.round(e.y - px), px * 2, px * 2);
        }
    }

    function drawComet(ctx, e, nowSec) {
        const px = e.px;
        const speed = Math.hypot(e.vx, e.vy) || 1;
        const ux = -e.vx / speed;
        const uy = -e.vy / speed;
        // Perpendicular vector for sweeping tail width
        const nx = -uy;
        const ny = ux;

        // 1. Soft pale-gold/ice dithered dust tail (slightly fanned/swept)
        const dustSteps = 22;
        for (let i = dustSteps; i >= 1; i--) {
            const t = i / dustSteps;
            const curve = t * t * px * 5 * (e.dir > 0 ? -1 : 1);
            const bx = e.x + ux * i * px * 2.3 + nx * curve;
            const by = e.y + uy * i * px * 2.3 + ny * curve;
            const spread = Math.round(1 + t * 3.5);
            ctx.globalAlpha = (1 - t) * 0.42;
            ctx.fillStyle = i < 9 ? '#bae6fd' : '#e0f2fe';
            for (let s = -spread; s <= spread; s++) {
                // Checkerboard dither pattern
                if ((i + s + Math.floor(nowSec * 8)) % 2 === 0) {
                    const rx = Math.round((bx + nx * s * px) / px) * px;
                    const ry = Math.round((by + ny * s * px) / px) * px;
                    ctx.fillRect(rx, ry, px, px);
                }
            }
        }

        // 2. Crisp cyan-blue dithered ion tail (straight & vibrant)
        const ionSteps = 26;
        for (let i = ionSteps; i >= 1; i--) {
            const t = i / ionSteps;
            const bx = e.x + ux * i * px * 2.5;
            const by = e.y + uy * i * px * 2.5;
            const halfW = i < 6 ? 2 : (i < 16 ? 1 : 0);
            ctx.globalAlpha = (1 - t) * 0.85;
            ctx.fillStyle = i < 5 ? '#ffffff' : (i < 14 ? '#67e8f9' : '#38bdf8');
            for (let s = -halfW; s <= halfW; s++) {
                if (i > 10 && (i + s) % 2 === 1) continue;
                const rx = Math.round((bx + nx * s * px) / px) * px;
                const ry = Math.round((by + ny * s * px) / px) * px;
                ctx.fillRect(rx, ry, px, px);
            }
        }

        // 3. Glowing cyan-white pixel nucleus + cross-flare
        const ix = Math.round(e.x);
        const iy = Math.round(e.y);
        const flareBonus = e.flareAnim > 0 ? Math.round(e.flareAnim * 2) : 0;

        ctx.globalAlpha = 0.45;
        ctx.fillStyle = '#67e8f9';
        ctx.fillRect(ix - px * 3, iy - px * 2, px * 6, px * 4);
        ctx.fillRect(ix - px * 2, iy - px * 3, px * 4, px * 6);

        ctx.globalAlpha = 0.95;
        ctx.fillStyle = '#cffafe';
        ctx.fillRect(ix - px * 2, iy - px * 2, px * 4, px * 4);

        ctx.globalAlpha = 1;
        drawPixelCrossStar(ctx, ix, iy, 3 + flareBonus, px, '#67e8f9', '#ffffff');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(ix - px, iy - px, px * 2, px * 2);
    }

    function drawBalloon(ctx, e, nowSec) {
        const px = e.px;
        const ledBlink = Math.floor(nowSec * (e.pingAnim > 0 ? 12 : 3.5) + e.phase) % 2 === 0;
        const palette = {
            w: '#fff7ed',
            o: '#fb923c',
            c: '#f97316',
            d: '#c2410c',
            t: '#cbd5e1',
            s: '#f8fafc',
            b: '#38bdf8',
            L: e.triggered ? (ledBlink ? '#fde047' : '#34d399') : (ledBlink ? '#fde047' : '#ef4444')
        };

        ctx.globalAlpha = 1;
        drawPixelMap(ctx, BALLOON_SPRITE, palette, e.x, e.y, px, false);

        // Little cheerful pixel radio blip arc above sonde when pinged
        if (e.pingAnim > 0.05) {
            const lift = Math.round((1 - e.pingAnim) * 14);
            const sx = Math.round(e.x);
            const sy = Math.round(e.y + px * 5 - lift);
            ctx.globalAlpha = clamp(e.pingAnim, 0, 1);
            ctx.fillStyle = '#fde047';
            ctx.fillRect(sx - px * 2, sy, px, px);
            ctx.fillRect(sx - px, sy - px, px * 2, px);
            ctx.fillRect(sx + px, sy, px, px);
        }
    }

    function drawBirds(ctx, e, nowSec) {
        const px = e.px;
        const palette = {
            b: '#1e293b',
            d: '#475569'
        };
        ctx.globalAlpha = 0.88;
        for (let i = 0; i < e.members.length; i++) {
            const m = e.members[i];
            const flapIdx = Math.floor(nowSec * 7.2 + m.phase) % BIRD_FRAMES.length;
            const bob = Math.sin(nowSec * 7.2 + m.phase) * px;
            drawPixelMap(ctx, BIRD_FRAMES[flapIdx], palette, e.x + m.ox, e.y + m.oy + bob, px, e.dir < 0);
        }
    }

    // ---------------- Hit Testing Helper ----------------

    function findHitEntity(x, y) {
        if (!Number.isFinite(x) || !Number.isFinite(y)) return -1;
        let bestIdx = -1;
        let bestDistSq = Infinity;

        for (let i = entities.length - 1; i >= 0; i--) {
            const e = entities[i];
            if (!e.clickable || e.triggered) continue;
            const pad = e.hitPad || HIT_PAD_DEFAULT;
            const rx = (e.halfW || 16) + pad;
            const ry = (e.halfH || 16) + pad;
            const dx = x - e.x;
            const dy = y - e.y;
            if (Math.abs(dx) <= rx && Math.abs(dy) <= ry) {
                const distSq = dx * dx + dy * dy;
                if (distSq < bestDistSq) {
                    bestDistSq = distSq;
                    bestIdx = i;
                }
            }
        }
        return bestIdx;
    }

    // ---------------- Public API ----------------

    const OrbitalEvents = {
        updateAndDraw(ctx, W, H, alt, dt, nowSec) {
            if (!ctx || !Number.isFinite(W) || !Number.isFinite(H) || W <= 0 || H <= 0) return;

            const safeDt = clamp(Number.isFinite(dt) ? dt : 0.016, 0, 0.1);
            const safeAlt = Number.isFinite(alt) ? Math.max(0, alt) : 0;
            const tSec = Number.isFinite(nowSec) ? nowSec : (performance.now() * 0.001);
            const altDelta = safeAlt - lastAlt;
            lastAlt = safeAlt;
            lastW = W;
            lastH = H;

            // 1. Update spawn timers based on current altitude band
            if (safeAlt < 45) {
                // Cozy Lower-Atmosphere Life
                timers.balloon -= safeDt;
                if (timers.balloon <= 0) {
                    if (countByKind('balloon') < 1) {
                        spawnBalloon(W, H);
                    }
                    timers.balloon = randRange(6.5, 11.5);
                }

                timers.birds -= safeDt;
                if (timers.birds <= 0) {
                    if (countByKind('birds') < 1) {
                        spawnBirdFlock(W, H);
                    }
                    timers.birds = randRange(7.5, 13.5);
                }
            }

            if (safeAlt >= 60) {
                // Shooting Stars / Meteors
                timers.meteor -= safeDt;
                if (timers.meteor <= 0) {
                    if (countByKind('meteor') < 2) {
                        spawnMeteor(W, H);
                    }
                    timers.meteor = randRange(5.5, 10.5);
                }
            }

            if (safeAlt >= 100) {
                // Alien UFO — extremely rare close to Earth, ramping up deeper into space
                timers.ufo -= safeDt;
                if (timers.ufo <= 0) {
                    let ufoChance = 0.03;
                    let ufoMin = 18;
                    let ufoMax = 26;
                    if (safeAlt >= 5200) {
                        ufoChance = 0.56;
                        ufoMin = 7.5;
                        ufoMax = 12;
                    } else if (safeAlt >= 3800) {
                        ufoChance = 0.40;
                        ufoMin = 9;
                        ufoMax = 14;
                    } else if (safeAlt >= 2400) {
                        ufoChance = 0.24;
                        ufoMin = 11;
                        ufoMax = 16;
                    } else if (safeAlt >= 1200) {
                        ufoChance = 0.10;
                        ufoMin = 14;
                        ufoMax = 20;
                    }
                    if (countByKind('ufo') < 1 && Math.random() < ufoChance) {
                        spawnUfo(W, H);
                    }
                    timers.ufo = randRange(ufoMin, ufoMax);
                }
            }

            if (safeAlt >= 100) {
                // Satellites & Space Probes — primary near Earth, tapering deeper into space
                timers.satellite -= safeDt;
                if (timers.satellite <= 0) {
                    let satCap = 2;
                    let satChance = 0.85;
                    let satMin = 5.5;
                    let satMax = 9.5;
                    if (safeAlt >= 3800) {
                        satCap = 1;
                        satChance = 0.30;
                        satMin = 16;
                        satMax = 24;
                    } else if (safeAlt >= 2400) {
                        satCap = 1;
                        satChance = 0.55;
                        satMin = 10;
                        satMax = 16;
                    }
                    if (countByKind('satellite') < satCap && Math.random() < satChance) {
                        spawnSatellite(W, H, safeAlt);
                    }
                    timers.satellite = randRange(satMin, satMax);
                }
            }

            if (safeAlt >= 120) {
                // Tumbling Pixel Asteroids — extra rare near Earth, increasing past Mars & Jupiter
                timers.asteroid -= safeDt;
                if (timers.asteroid <= 0) {
                    let astCap = 1;
                    let astChance = 0.14;
                    let astMin = 18;
                    let astMax = 26;
                    if (safeAlt >= 3800) {
                        astCap = 3;
                        astChance = 0.88;
                        astMin = 4.5;
                        astMax = 8.0;
                    } else if (safeAlt >= 2400) {
                        astCap = 2;
                        astChance = 0.78;
                        astMin = 5.5;
                        astMax = 9.5;
                    }
                    if (countByKind('asteroid') < astCap && Math.random() < astChance) {
                        spawnAsteroid(W, H);
                    }
                    timers.asteroid = randRange(astMin, astMax);
                }
            }

            if (safeAlt >= 250) {
                // Icy Comets — extra rare near Earth, increasing past Mars & Jupiter
                timers.comet -= safeDt;
                if (timers.comet <= 0) {
                    let comCap = 1;
                    let comChance = 0.10;
                    let comMin = 22;
                    let comMax = 32;
                    if (safeAlt >= 3800) {
                        comCap = 2;
                        comChance = 0.62;
                        comMin = 8;
                        comMax = 13;
                    } else if (safeAlt >= 2400) {
                        comCap = 1;
                        comChance = 0.38;
                        comMin = 12;
                        comMax = 18;
                    }
                    if (countByKind('comet') < comCap && Math.random() < comChance) {
                        spawnComet(W, H);
                    }
                    timers.comet = randRange(comMin, comMax);
                }
            }

            // 2. Update active entities
            const climbDrift = altDelta > 0.2 ? clamp(altDelta * 3.2, 0, 26) : 0;

            for (let i = entities.length - 1; i >= 0; i--) {
                const e = entities[i];
                e.age += safeDt;

                if (e.kind === 'ufo') {
                    if (e.state === 'warp') {
                        e.warpTime += safeDt;
                        const warpSpeed = 620 + e.warpTime * 1400;
                        e.x += e.dir * warpSpeed * safeDt;
                        e.y += Math.sin(e.warpTime * 22) * 28 * safeDt;
                        e.trailTimer -= safeDt;
                        if (e.trailTimer <= 0) {
                            e.trailTimer = 0.018;
                            pushTrail({
                                x: e.x - e.dir * e.px * 4,
                                y: e.y + randRange(-e.px * 2, e.px * 2),
                                px: e.px,
                                life: 1,
                                decay: 2.3,
                                color: pick(UFO_RIM_COLORS)
                            });
                        }
                    } else {
                        e.x += e.vx * safeDt;
                        e.baseY += e.vy * safeDt;
                        e.y = e.baseY + Math.sin(tSec * e.bobFreq + e.phase) * e.bobAmp;
                        e.trailTimer -= safeDt;
                        if (e.trailTimer <= 0) {
                            e.trailTimer = 0.075;
                            pushTrail({
                                x: e.x - e.dir * e.px * 8,
                                y: e.y + randRange(-e.px, e.px),
                                px: e.px,
                                life: 0.72,
                                decay: 1.5,
                                color: '#5eead4'
                            });
                        }
                    }
                } else if (e.kind === 'asteroid') {
                    e.x += e.vx * safeDt;
                    e.y += e.vy * safeDt + climbDrift * 0.45;
                    e.frame += e.frameSpeed * e.frameDir * safeDt;
                } else if (e.kind === 'meteor') {
                    e.x += e.vx * safeDt;
                    e.y += e.vy * safeDt;
                    e.trailTimer -= safeDt;
                    if (e.trailTimer <= 0) {
                        e.trailTimer = 0.032;
                        pushTrail({
                            x: e.x + randRange(-3, 3),
                            y: e.y + randRange(-3, 3),
                            px: Math.max(2, e.px - 1),
                            life: 0.85,
                            decay: 2.6,
                            color: Math.random() < 0.45 ? '#ffffff' : e.headColor
                        });
                    }
                } else if (e.kind === 'satellite') {
                    e.x += e.vx * safeDt;
                    e.baseY += e.vy * safeDt + climbDrift * 0.35;
                    e.y = e.baseY + Math.sin(tSec * 1.4 + e.phase) * 4;
                    if (e.pingAnim > 0) {
                        e.pingAnim = Math.max(0, e.pingAnim - safeDt * 0.8);
                    }
                } else if (e.kind === 'comet') {
                    e.x += e.vx * safeDt;
                    e.y += e.vy * safeDt + climbDrift * 0.2;
                    if (e.flareAnim > 0) {
                        e.flareAnim = Math.max(0, e.flareAnim - safeDt * 1.1);
                    }
                    e.trailTimer -= safeDt;
                    if (e.trailTimer <= 0) {
                        e.trailTimer = 0.04;
                        pushTrail({
                            x: e.x + randRange(-e.px * 2, e.px * 2),
                            y: e.y + randRange(-e.px * 2, e.px * 2),
                            px: Math.max(2, e.px - 1),
                            life: 0.9,
                            decay: 1.4,
                            color: Math.random() < 0.5 ? '#cffafe' : '#67e8f9'
                        });
                    }
                } else if (e.kind === 'balloon') {
                    e.x += e.vx * safeDt;
                    e.baseY += e.vy * safeDt + (safeAlt >= 45 ? 165 * safeDt : climbDrift * 1.4);
                    e.y = e.baseY + Math.sin(tSec * 1.9 + e.phase) * 5;
                    if (e.pingAnim > 0) {
                        e.pingAnim = Math.max(0, e.pingAnim - safeDt * 0.9);
                    }
                } else if (e.kind === 'birds') {
                    e.x += e.vx * safeDt;
                    e.baseY += e.vy * safeDt + (safeAlt >= 45 ? 185 * safeDt : climbDrift * 1.5);
                    e.y = e.baseY + Math.sin(tSec * 2.2 + e.phase) * 3;
                }

                // Cull off-screen entities cleanly
                const margin = e.kind === 'comet' ? 220 : 120;
                const offX = e.x < -margin || e.x > W + margin;
                const offY = e.y < -margin || e.y > H + margin;
                // Also retire space entities smoothly if player resets below atmosphere
                const wrongZone = (e.kind !== 'balloon' && e.kind !== 'birds' && safeAlt < 45 && e.age > 0.2);
                if (offX || offY || wrongZone) {
                    entities.splice(i, 1);
                }
            }

            // 3. Update trails, rings, particles, floating labels
            for (let i = trails.length - 1; i >= 0; i--) {
                const tr = trails[i];
                tr.life -= tr.decay * safeDt;
                if (tr.life <= 0) {
                    trails.splice(i, 1);
                }
            }

            for (let i = rings.length - 1; i >= 0; i--) {
                const rg = rings[i];
                rg.r += rg.speed * safeDt;
                rg.life -= rg.decay * safeDt;
                rg.phase += safeDt * 2.2;
                if (rg.life <= 0) {
                    rings.splice(i, 1);
                }
            }

            for (let i = particles.length - 1; i >= 0; i--) {
                const p = particles[i];
                const damp = Math.max(0, 1 - (p.drag || 1.6) * safeDt);
                p.vx *= damp;
                p.vy *= damp;
                p.x += p.vx * safeDt;
                p.y += p.vy * safeDt;
                p.life -= p.decay * safeDt;
                if (p.life <= 0) {
                    particles.splice(i, 1);
                }
            }

            for (let i = labels.length - 1; i >= 0; i--) {
                const lb = labels[i];
                lb.y += lb.vy * safeDt;
                lb.vy *= Math.max(0, 1 - 1.5 * safeDt);
                lb.life -= lb.decay * safeDt;
                if (lb.life <= 0) {
                    labels.splice(i, 1);
                }
            }

            // 4. Render everything crisp, integer-snapped, zero blurry strokes
            ctx.save();
            ctx.imageSmoothingEnabled = false;

            // 4a. Pixel trails
            for (let i = 0; i < trails.length; i++) {
                const tr = trails[i];
                const sz = tr.px;
                ctx.globalAlpha = clamp(tr.life * 0.85, 0, 1);
                ctx.fillStyle = tr.color;
                ctx.fillRect(Math.round(tr.x - sz * 0.5), Math.round(tr.y - sz * 0.5), sz, sz);
            }

            // 4b. Active sky & space entities
            for (let i = 0; i < entities.length; i++) {
                const e = entities[i];
                if (e.kind === 'birds') {
                    drawBirds(ctx, e, tSec);
                } else if (e.kind === 'balloon') {
                    drawBalloon(ctx, e, tSec);
                } else if (e.kind === 'meteor') {
                    drawMeteor(ctx, e, tSec);
                } else if (e.kind === 'asteroid') {
                    drawAsteroid(ctx, e, tSec);
                } else if (e.kind === 'satellite') {
                    drawSatellite(ctx, e, tSec);
                } else if (e.kind === 'comet') {
                    drawComet(ctx, e, tSec);
                } else if (e.kind === 'ufo') {
                    drawUfo(ctx, e, tSec);
                }
            }

            // 4c. Stepped pixel shockwave / telemetry rings
            for (let i = 0; i < rings.length; i++) {
                const rg = rings[i];
                drawPixelRing(ctx, rg.x, rg.y, rg.r, rg.px, rg.color, rg.life * 0.92, rg.rainbow, rg.phase);
            }

            // 4d. Click-burst pixel particles & cross-stars
            for (let i = 0; i < particles.length; i++) {
                const p = particles[i];
                const px = p.px;
                ctx.globalAlpha = clamp(p.life, 0, 1);

                if (p.kind === 'star') {
                    const arm = p.life > 0.45 ? p.size : 1;
                    drawPixelCrossStar(ctx, p.x, p.y, arm, px, p.color, p.coreColor);
                } else if (p.kind === 'shard') {
                    const s = Math.max(px, Math.round(px * p.size * (0.4 + p.life * 0.6)));
                    const ix = Math.round(p.x - s * 0.5);
                    const iy = Math.round(p.y - s * 0.5);
                    ctx.fillStyle = p.color;
                    ctx.fillRect(ix, iy, s, s);
                    if (p.coreColor && p.life > 0.4) {
                        ctx.fillStyle = p.coreColor;
                        ctx.fillRect(ix, iy, px, px);
                    }
                } else {
                    const sz = p.life > 0.35 ? px : Math.max(1, px - 1);
                    ctx.fillStyle = p.color;
                    ctx.fillRect(Math.round(p.x - sz * 0.5), Math.round(p.y - sz * 0.5), sz, sz);
                }
            }

            // 4e. Floating pixel feedback labels
            for (let i = 0; i < labels.length; i++) {
                const lb = labels[i];
                const fade = lb.life < 0.28 ? (lb.life / 0.28) : 1;
                drawPixelLabel(ctx, lb.text, lb.x, lb.y, lb.px, lb.color, fade, W);
            }

            ctx.restore();
        },

        handleClick(x, y, alt) {
            const idx = findHitEntity(x, y);
            if (idx < 0) return null;
            const e = entities[idx];

            if (e.kind === 'ufo') return triggerUfoReaction(e);
            if (e.kind === 'asteroid') return triggerAsteroidReaction(e, idx);
            if (e.kind === 'meteor') return triggerMeteorReaction(e, idx);
            if (e.kind === 'satellite') return triggerSatelliteReaction(e);
            if (e.kind === 'comet') return triggerCometReaction(e);
            if (e.kind === 'balloon') return triggerBalloonReaction(e);

            return null;
        },

        hitTest(x, y, alt) {
            return findHitEntity(x, y) >= 0;
        },

        reset() {
            entities.length = 0;
            particles.length = 0;
            trails.length = 0;
            rings.length = 0;
            labels.length = 0;
            lastAlt = 0;
            resetTimers();
        }
    };

    resetTimers();
    window.OrbitalEvents = OrbitalEvents;
})();
