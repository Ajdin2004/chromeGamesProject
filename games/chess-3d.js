/* ============================================================
   Chromium Games — Realistic 3D Outdoor Park Chess Renderer
   Three.js PBR + PMREM IBL, GLSL atmospheric sky & clouds,
   animated Fresnel pond water, branching trees with layered
   leaf clusters, GPU wind-swaying instanced meadow grass,
   carved limestone & oak park table, and sculpted Staunton pieces.
   ============================================================ */
(function (global) {
    'use strict';

    const SQUARE_SIZE = 0.62;
    const BOARD_TOP_Y = 0.08;
    const PIECE_SCALE = 0.265;
    const GROUND_Y = -3.05;
    function getSunDir() {
        return new THREE.Vector3(24, 26, 18).normalize();
    }

    function rcToWorld(r, c) {
        return {
            x: (c - 3.5) * SQUARE_SIZE,
            z: (r - 3.5) * SQUARE_SIZE
        };
    }

    function parseCssColor(str, fallbackHex) {
        if (!str) return new THREE.Color(fallbackHex);
        try {
            return new THREE.Color(str.trim());
        } catch (e) {
            return new THREE.Color(fallbackHex);
        }
    }

    // Deterministic PRNG for organic, reproducible nature layout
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

    // Terrain height function shared by ground, trees, grass, rocks, flowers
    function getTerrainHeight(x, z) {
        const dist = Math.hypot(x, z);
        let h = 0;
        if (dist > 13.0) {
            const blend = Math.min(1, (dist - 13.0) / 18);
            const smooth = blend * blend * (3 - 2 * blend);
            h = (Math.sin(x * 0.052) * Math.cos(z * 0.048) * 2.8 +
                 Math.sin(x * 0.105 + z * 0.078) * 1.15 +
                 Math.cos(x * 0.025 - z * 0.03) * 1.6) * smooth;
            if (dist > 44) h += (dist - 44) * 0.095;
        }
        // Carve natural pond basin at (18, -13)
        const pondDist = Math.hypot(x - 18, z + 13);
        if (pondDist < 9.2) {
            const k = Math.cos((pondDist / 9.2) * (Math.PI / 2));
            h -= k * k * 1.45;
        }
        return GROUND_Y + h;
    }

    // ============================================================
    // 1. PROCEDURAL PBR TEXTURE GENERATORS (Albedo + Bump Maps)
    // ============================================================

    function createWoodPBR(baseHex, grainHex, seed, repeatX, repeatY) {
        const size = 256;
        const cMap = document.createElement('canvas');
        const cBump = document.createElement('canvas');
        cMap.width = cBump.width = size;
        cMap.height = cBump.height = size;
        const ctx = cMap.getContext('2d');
        const bctx = cBump.getContext('2d');
        const rand = mulberry32(seed * 9173 + 17);

        ctx.fillStyle = baseHex;
        ctx.fillRect(0, 0, size, size);
        bctx.fillStyle = '#808080';
        bctx.fillRect(0, 0, size, size);

        // Rich wood grain fibers
        for (let i = 0; i < 95; i++) {
            const y = rand() * size;
            const lw = 0.7 + rand() * 2.4;
            const freq = 0.015 + rand() * 0.02;
            const amp = 1.5 + rand() * 5.0;
            const phase = rand() * Math.PI * 2;
            const dark = rand() > 0.35;

            ctx.strokeStyle = dark ? grainHex : '#ffffff';
            ctx.globalAlpha = dark ? (0.08 + rand() * 0.16) : 0.045;
            ctx.lineWidth = lw;

            bctx.strokeStyle = dark ? '#545454' : '#a8a8a8';
            bctx.globalAlpha = 0.25;
            bctx.lineWidth = lw;

            ctx.beginPath();
            bctx.beginPath();
            for (let x = 0; x <= size; x += 16) {
                const yy = y + Math.sin(x * freq + phase) * amp;
                if (x === 0) {
                    ctx.moveTo(x, yy);
                    bctx.moveTo(x, yy);
                } else {
                    ctx.lineTo(x, yy);
                    bctx.lineTo(x, yy);
                }
            }
            ctx.stroke();
            bctx.stroke();
        }

        // Fine wood pores
        ctx.globalAlpha = 0.06;
        bctx.globalAlpha = 0.16;
        for (let i = 0; i < 420; i++) {
            const x = rand() * size;
            const y = rand() * size;
            const len = 3 + rand() * 10;
            ctx.fillStyle = i % 3 === 0 ? '#ffffff' : '#000000';
            ctx.fillRect(x, y, len, 1);
            bctx.fillStyle = '#404040';
            bctx.fillRect(x, y, len, 1);
        }

        const map = new THREE.CanvasTexture(cMap);
        const bumpMap = new THREE.CanvasTexture(cBump);
        [map, bumpMap].forEach((t) => {
            t.wrapS = THREE.RepeatWrapping;
            t.wrapT = THREE.RepeatWrapping;
            if (repeatX || repeatY) t.repeat.set(repeatX || 1, repeatY || 1);
        });
        map.encoding = THREE.sRGBEncoding;
        return { map, bumpMap };
    }

    function createStonePBR(baseHex, seed, repeat) {
        const size = 256;
        const cMap = document.createElement('canvas');
        const cBump = document.createElement('canvas');
        cMap.width = cBump.width = size;
        cMap.height = cBump.height = size;
        const ctx = cMap.getContext('2d');
        const bctx = cBump.getContext('2d');
        const rand = mulberry32(seed * 4129 + 3);

        ctx.fillStyle = baseHex;
        ctx.fillRect(0, 0, size, size);
        bctx.fillStyle = '#808080';
        bctx.fillRect(0, 0, size, size);

        // Mineral mottling
        for (let i = 0; i < 240; i++) {
            const x = rand() * size;
            const y = rand() * size;
            const r = 4 + rand() * 20;
            const light = rand() > 0.5;
            ctx.fillStyle = light ? 'rgba(255,252,244,0.09)' : 'rgba(35,32,28,0.10)';
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();

            bctx.fillStyle = light ? 'rgba(220,220,220,0.16)' : 'rgba(40,40,40,0.16)';
            bctx.beginPath();
            bctx.arc(x, y, r * 0.8, 0, Math.PI * 2);
            bctx.fill();
        }
        // Fine limestone pits & subtle moss flecks
        for (let i = 0; i < 650; i++) {
            const x = rand() * size;
            const y = rand() * size;
            const s = 1 + rand() * 2;
            ctx.fillStyle = rand() > 0.92 ? 'rgba(72,102,52,0.18)' : (rand() > 0.5 ? 'rgba(0,0,0,0.11)' : 'rgba(255,255,255,0.08)');
            ctx.fillRect(x, y, s, s);
            bctx.fillStyle = rand() > 0.5 ? '#3a3a3a' : '#bababa';
            bctx.fillRect(x, y, s, s);
        }

        const map = new THREE.CanvasTexture(cMap);
        const bumpMap = new THREE.CanvasTexture(cBump);
        [map, bumpMap].forEach((t) => {
            t.wrapS = THREE.RepeatWrapping;
            t.wrapT = THREE.RepeatWrapping;
            if (repeat) t.repeat.set(repeat, repeat);
        });
        map.encoding = THREE.sRGBEncoding;
        return { map, bumpMap };
    }

    function createCobblePBR() {
        const size = 512;
        const cMap = document.createElement('canvas');
        const cBump = document.createElement('canvas');
        cMap.width = cBump.width = size;
        cMap.height = cBump.height = size;
        const ctx = cMap.getContext('2d');
        const bctx = cBump.getContext('2d');
        const rand = mulberry32(90210);

        // Mossy soil mortar background
        ctx.fillStyle = '#4e5244';
        ctx.fillRect(0, 0, size, size);
        bctx.fillStyle = '#202020';
        bctx.fillRect(0, 0, size, size);

        // Subtle moss tint in mortar joints
        for (let i = 0; i < 120; i++) {
            ctx.fillStyle = 'rgba(74, 108, 48, 0.28)';
            ctx.beginPath();
            ctx.arc(rand() * size, rand() * size, 8 + rand() * 18, 0, Math.PI * 2);
            ctx.fill();
        }

        const rows = 10;
        const cols = 8;
        const cellW = size / cols;
        const cellH = size / rows;

        for (let r = 0; r < rows; r++) {
            const offset = (r % 2) * (cellW * 0.5);
            for (let c = -1; c <= cols; c++) {
                const jx = (rand() - 0.5) * 4;
                const jy = (rand() - 0.5) * 3;
                const x = c * cellW + offset + 3.5 + jx;
                const y = r * cellH + 3.5 + jy;
                const w = cellW - 7;
                const h = cellH - 7;

                const base = 132 + Math.floor(rand() * 44);
                const warm = Math.floor(rand() * 14);
                ctx.fillStyle = `rgb(${base + warm}, ${base + Math.floor(warm * 0.65)}, ${base - 8})`;

                // Draw rounded stone slab
                const rad = 7;
                const drawRounded = (target) => {
                    target.beginPath();
                    target.moveTo(x + rad, y);
                    target.lineTo(x + w - rad, y);
                    target.quadraticCurveTo(x + w, y, x + w, y + rad);
                    target.lineTo(x + w, y + h - rad);
                    target.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
                    target.lineTo(x + rad, y + h);
                    target.quadraticCurveTo(x, y + h, x, y + h - rad);
                    target.lineTo(x, y + rad);
                    target.quadraticCurveTo(x, y, x + rad, y);
                    target.closePath();
                    target.fill();
                };
                drawRounded(ctx);

                // Raised bump center + soft beveled rim
                const bVal = 175 + Math.floor(rand() * 55);
                bctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
                drawRounded(bctx);

                // Inner surface mineral speckle
                ctx.fillStyle = 'rgba(255,255,255,0.07)';
                ctx.fillRect(x + 4, y + 4, w * 0.45, h * 0.35);
            }
        }

        const map = new THREE.CanvasTexture(cMap);
        const bumpMap = new THREE.CanvasTexture(cBump);
        [map, bumpMap].forEach((t) => {
            t.wrapS = THREE.RepeatWrapping;
            t.wrapT = THREE.RepeatWrapping;
            t.repeat.set(4.5, 4.5);
        });
        map.encoding = THREE.sRGBEncoding;
        return { map, bumpMap };
    }

    function createBarkPBR() {
        const size = 256;
        const cMap = document.createElement('canvas');
        const cBump = document.createElement('canvas');
        cMap.width = cBump.width = size;
        cMap.height = cBump.height = size;
        const ctx = cMap.getContext('2d');
        const bctx = cBump.getContext('2d');
        const rand = mulberry32(4411);

        ctx.fillStyle = '#4c3a2b';
        ctx.fillRect(0, 0, size, size);
        bctx.fillStyle = '#808080';
        bctx.fillRect(0, 0, size, size);

        // Vertical bark fissures
        for (let i = 0; i < 140; i++) {
            const x = rand() * size;
            const lw = 1.5 + rand() * 4.5;
            const dark = rand() > 0.35;
            ctx.strokeStyle = dark ? '#2a1e15' : '#6c5844';
            ctx.globalAlpha = 0.45;
            ctx.lineWidth = lw;
            bctx.strokeStyle = dark ? '#242424' : '#d2d2d2';
            bctx.globalAlpha = 0.55;
            bctx.lineWidth = lw;

            ctx.beginPath();
            bctx.beginPath();
            for (let y = 0; y <= size; y += 24) {
                const xx = x + Math.sin(y * 0.04 + i) * 3.5;
                if (y === 0) {
                    ctx.moveTo(xx, y);
                    bctx.moveTo(xx, y);
                } else {
                    ctx.lineTo(xx, y);
                    bctx.lineTo(xx, y);
                }
            }
            ctx.stroke();
            bctx.stroke();
        }
        // Subtle green lichen flecks
        ctx.globalAlpha = 0.22;
        for (let i = 0; i < 35; i++) {
            ctx.fillStyle = '#7c8c5e';
            ctx.beginPath();
            ctx.arc(rand() * size, rand() * size, 2 + rand() * 5, 0, Math.PI * 2);
            ctx.fill();
        }

        const map = new THREE.CanvasTexture(cMap);
        const bumpMap = new THREE.CanvasTexture(cBump);
        [map, bumpMap].forEach((t) => {
            t.wrapS = THREE.RepeatWrapping;
            t.wrapT = THREE.RepeatWrapping;
            t.repeat.set(2, 4);
        });
        map.encoding = THREE.sRGBEncoding;
        return { map, bumpMap };
    }

    function createGrassGroundPBR() {
        const size = 512;
        const cMap = document.createElement('canvas');
        const cBump = document.createElement('canvas');
        cMap.width = cBump.width = size;
        cMap.height = cBump.height = size;
        const ctx = cMap.getContext('2d');
        const bctx = cBump.getContext('2d');
        const rand = mulberry32(7717);

        ctx.fillStyle = '#487537';
        ctx.fillRect(0, 0, size, size);
        bctx.fillStyle = '#707070';
        bctx.fillRect(0, 0, size, size);

        // Layered organic lawn & clover patches
        for (let i = 0; i < 260; i++) {
            const x = rand() * size;
            const y = rand() * size;
            const r = 10 + rand() * 36;
            const roll = rand();
            ctx.fillStyle = roll < 0.35 ? 'rgba(94, 138, 56, 0.24)'
                : roll < 0.7 ? 'rgba(54, 92, 40, 0.26)'
                : roll < 0.9 ? 'rgba(116, 146, 62, 0.16)'
                : 'rgba(84, 72, 46, 0.14)'; // tiny soil undertone
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
        }

        // Dense grass blade micro-texture
        for (let i = 0; i < 2400; i++) {
            const x = rand() * size;
            const y = rand() * size;
            const dx = (rand() - 0.5) * 5;
            const dy = -(3 + rand() * 7);
            ctx.strokeStyle = rand() > 0.45 ? 'rgba(128, 174, 72, 0.35)' : 'rgba(42, 74, 30, 0.38)';
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + dx, y + dy);
            ctx.stroke();

            bctx.strokeStyle = rand() > 0.5 ? '#c4c4c4' : '#3a3a3a';
            bctx.beginPath();
            bctx.moveTo(x, y);
            bctx.lineTo(x + dx, y + dy);
            bctx.stroke();
        }

        const map = new THREE.CanvasTexture(cMap);
        const bumpMap = new THREE.CanvasTexture(cBump);
        [map, bumpMap].forEach((t) => {
            t.wrapS = THREE.RepeatWrapping;
            t.wrapT = THREE.RepeatWrapping;
            t.repeat.set(22, 22);
        });
        map.encoding = THREE.sRGBEncoding;
        return { map, bumpMap };
    }

    // Alpha-cutout botanical leaf-cluster sprig for realistic branching tree canopies
    function createLeafClusterTexture(mode) {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        const ctx = canvas.getContext('2d');
        const rand = mulberry32(mode === 'blossom' ? 303 : (mode === 'pine' ? 505 : 101));

        ctx.clearRect(0, 0, size, size);

        if (mode === 'pine') {
            // Central woody twig
            ctx.strokeStyle = '#4f3a26';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(size * 0.5, size * 0.94);
            ctx.lineTo(size * 0.5, size * 0.14);
            ctx.stroke();

            // Radiating pine needles
            for (let i = 0; i < 180; i++) {
                const t = i / 180;
                const y = size * (0.88 - t * 0.72);
                const spread = (1 - t * 0.65) * 95;
                const side = i % 2 === 0 ? 1 : -1;
                const len = spread * (0.55 + rand() * 0.5);
                const angle = side * (0.45 + rand() * 0.75) - Math.PI / 2;
                const shade = Math.floor(65 + rand() * 48 + t * 22);
                ctx.strokeStyle = `rgb(${Math.floor(shade * 0.48)}, ${shade}, ${Math.floor(shade * 0.45)})`;
                ctx.lineWidth = 2.4;
                ctx.beginPath();
                ctx.moveTo(size * 0.5, y);
                ctx.lineTo(size * 0.5 + Math.cos(angle) * len, y + Math.sin(angle) * len);
                ctx.stroke();
            }
        } else {
            // Fine branching twig inside cluster
            ctx.strokeStyle = '#4e3927';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(128, 224);
            ctx.quadraticCurveTo(124, 150, 128, 70);
            ctx.moveTo(126, 175);
            ctx.lineTo(74, 124);
            ctx.moveTo(126, 155);
            ctx.lineTo(184, 114);
            ctx.stroke();

            // 32 layered pointed leaves or cherry blossoms
            const count = mode === 'blossom' ? 38 : 34;
            for (let i = 0; i < count; i++) {
                const ang = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.5;
                const dist = 14 + rand() * 82;
                const lx = 128 + Math.cos(ang) * dist;
                const ly = 124 + Math.sin(ang) * dist * 0.9;
                const rot = ang + (rand() - 0.5) * 0.9;
                const lw = mode === 'blossom' ? (16 + rand() * 12) : (20 + rand() * 14);
                const lh = mode === 'blossom' ? (14 + rand() * 10) : (12 + rand() * 8);

                ctx.save();
                ctx.translate(lx, ly);
                ctx.rotate(rot);

                if (mode === 'blossom') {
                    const lum = 220 + Math.floor(rand() * 35);
                    ctx.fillStyle = `rgb(${lum}, ${Math.floor(lum * 0.78)}, ${Math.floor(lum * 0.85)})`;
                    for (let p = 0; p < 5; p++) {
                        ctx.rotate((Math.PI * 2) / 5);
                        ctx.beginPath();
                        ctx.ellipse(lh * 0.45, 0, lh * 0.55, lh * 0.36, 0, 0, Math.PI * 2);
                        ctx.fill();
                    }
                    ctx.fillStyle = '#f5d07a';
                    ctx.beginPath();
                    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
                    ctx.fill();
                } else {
                    // Leaf gradient (neutral-bright white/green so instanceColor tints cleanly!)
                    const shade = 175 + Math.floor(rand() * 75);
                    ctx.fillStyle = `rgb(${Math.floor(shade * 0.85)}, ${shade}, ${Math.floor(shade * 0.72)})`;
                    ctx.beginPath();
                    ctx.moveTo(-lw * 0.5, 0);
                    ctx.quadraticCurveTo(0, -lh, lw * 0.5, 0);
                    ctx.quadraticCurveTo(0, lh, -lw * 0.5, 0);
                    ctx.closePath();
                    ctx.fill();

                    // Central leaf vein
                    ctx.strokeStyle = 'rgba(255,255,235,0.28)';
                    ctx.lineWidth = 1.2;
                    ctx.beginPath();
                    ctx.moveTo(-lw * 0.42, 0);
                    ctx.lineTo(lw * 0.42, 0);
                    ctx.stroke();
                }
                ctx.restore();
            }
        }

        const tex = new THREE.CanvasTexture(canvas);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
    }

    function createCoordLabelTexture(text, colorHex) {
        const canvas = document.createElement('canvas');
        canvas.width = 64;
        canvas.height = 64;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, 64, 64);
        ctx.fillStyle = colorHex || '#dcd4c0';
        ctx.font = '700 34px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, 32, 34);
        const tex = new THREE.CanvasTexture(canvas);
        tex.needsUpdate = true;
        return tex;
    }

    // ============================================================
    // 2. CUSTOM GLSL SHADERS (Atmospheric Sky, Fresnel Pond, Grass)
    // ============================================================

    function createAtmosphericSkyMaterial() {
        return new THREE.ShaderMaterial({
            side: THREE.BackSide,
            depthWrite: false,
            fog: false,
            uniforms: {
                uTime: { value: 0 },
                uSunDir: { value: getSunDir() }
            },
            vertexShader: `
                varying vec3 vWorldPos;
                void main() {
                    vec4 wp = modelMatrix * vec4(position, 1.0);
                    vWorldPos = wp.xyz;
                    gl_Position = projectionMatrix * viewMatrix * wp;
                }
            `,
            fragmentShader: `
                uniform float uTime;
                uniform vec3 uSunDir;
                varying vec3 vWorldPos;

                float hash(vec2 p) {
                    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
                }
                float noise(vec2 p) {
                    vec2 i = floor(p);
                    vec2 f = fract(p);
                    f = f * f * (3.0 - 2.0 * f);
                    return mix(
                        mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
                        f.y
                    );
                }
                float fbm(vec2 p) {
                    float v = 0.0;
                    float a = 0.5;
                    for (int i = 0; i < 4; i++) {
                        v += a * noise(p);
                        p = p * 2.04 + vec2(11.3, 7.1);
                        a *= 0.5;
                    }
                    return v;
                }

                void main() {
                    vec3 dir = normalize(vWorldPos);
                    float y = clamp(dir.y, -0.25, 1.0);
                    float up = max(dir.y, 0.0);

                    // Rayleigh-style zenith to warm afternoon horizon
                    vec3 zenith = vec3(0.20, 0.49, 0.84);
                    vec3 midSky = vec3(0.49, 0.74, 0.94);
                    vec3 horizon = vec3(0.87, 0.91, 0.86);
                    vec3 warmGlow = vec3(1.0, 0.93, 0.78);
                    vec3 groundTint = vec3(0.42, 0.52, 0.38);

                    vec3 col = mix(horizon, midSky, pow(up, 0.42));
                    col = mix(col, zenith, pow(up, 1.15));
                    if (y < 0.0) {
                        col = mix(horizon, groundTint, clamp(-y * 4.0, 0.0, 1.0));
                    }

                    // Mie sun halo & solar disc
                    float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
                    col += warmGlow * pow(sunAmt, 5.0) * 0.28;
                    col += vec3(1.0, 0.98, 0.90) * pow(sunAmt, 64.0) * 0.55;
                    col += vec3(1.0, 0.99, 0.94) * smoothstep(0.9982, 0.9994, sunAmt) * 1.4;

                    // Soft drifting cumulus cloud deck projected onto sky dome
                    if (dir.y > 0.03) {
                        vec2 uv = dir.xz / (dir.y + 0.18) * 1.15;
                        uv += vec2(uTime * 0.008, uTime * 0.003);
                        float c1 = fbm(uv);
                        float c2 = fbm(uv * 2.1 - vec2(uTime * 0.004, 0.0));
                        float density = smoothstep(0.48, 0.80, c1 * 0.75 + c2 * 0.35);
                        float horizonFade = smoothstep(0.03, 0.24, dir.y);
                        vec3 cloudCol = mix(vec3(0.86, 0.89, 0.93), vec3(1.0, 0.99, 0.96), 0.5 + 0.5 * pow(sunAmt, 2.0));
                        col = mix(col, cloudCol, density * horizonFade * 0.72);
                    }

                    gl_FragColor = vec4(col, 1.0);
                }
            `
        });
    }

    function createPondWaterMaterial() {
        return new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            uniforms: {
                uTime: { value: 0 },
                uSunDir: { value: getSunDir() }
            },
            vertexShader: `
                varying vec3 vWorldPos;
                varying vec2 vUv;
                void main() {
                    vUv = uv;
                    vec4 wp = modelMatrix * vec4(position, 1.0);
                    vWorldPos = wp.xyz;
                    gl_Position = projectionMatrix * viewMatrix * wp;
                }
            `,
            fragmentShader: `
                uniform float uTime;
                uniform vec3 uSunDir;
                varying vec3 vWorldPos;
                varying vec2 vUv;

                void main() {
                    vec2 p = vWorldPos.xz * 0.85;
                    float t = uTime;
                    // Multi-directional ripple height derivatives
                    float w1 = sin(p.x * 2.4 + t * 1.3 + cos(p.y * 1.8 - t * 0.8));
                    float w2 = cos(p.y * 3.1 - t * 1.6 + sin(p.x * 2.2 + t * 1.1));
                    float w3 = sin((p.x + p.y) * 4.5 + t * 2.1);

                    vec3 N = normalize(vec3(
                        (w1 * 0.045 + w3 * 0.02),
                        1.0,
                        (w2 * 0.045 - w3 * 0.02)
                    ));

                    vec3 V = normalize(cameraPosition - vWorldPos);
                    vec3 L = normalize(uSunDir);

                    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
                    vec3 deepCol = vec3(0.10, 0.30, 0.34);
                    vec3 shallowCol = vec3(0.22, 0.48, 0.44);
                    vec3 skyRefl = vec3(0.68, 0.84, 0.95);

                    float radial = length(vUv - vec2(0.5)) * 2.0;
                    vec3 waterBase = mix(deepCol, shallowCol, smoothstep(0.35, 0.96, radial));
                    vec3 col = mix(waterBase, skyRefl, clamp(fresnel * 0.78 + 0.14, 0.0, 0.88));

                    // Sparkling solar specular glints
                    vec3 H = normalize(L + V);
                    float spec = pow(max(dot(N, H), 0.0), 110.0);
                    col += vec3(1.0, 0.96, 0.84) * spec * 1.35;

                    // Soft shoreline foam/feathering
                    float edgeAlpha = smoothstep(1.0, 0.86, radial);
                    gl_FragColor = vec4(col, edgeAlpha * 0.88);
                }
            `
        });
    }

    function createInstancedGrassMaterial() {
        return new THREE.ShaderMaterial({
            side: THREE.DoubleSide,
            uniforms: {
                uTime: { value: 0 },
                uSunDir: { value: getSunDir() },
                uFogColor: { value: new THREE.Color(0xcce0ce) },
                uFogDensity: { value: 0.0082 }
            },
            vertexShader: `
                uniform float uTime;
                varying float vHeight;
                varying vec3 vColor;
                varying float vFogDepth;

                void main() {
                    vHeight = clamp(position.y / 0.62, 0.0, 1.0);
                    #ifdef USE_INSTANCING_COLOR
                        vColor = instanceColor;
                    #else
                        vColor = vec3(0.36, 0.58, 0.25);
                    #endif

                    vec3 pos = position;
                    #ifdef USE_INSTANCING
                        vec4 worldOrigin = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
                    #else
                        vec4 worldOrigin = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
                    #endif

                    // Travelling wind wave across meadow
                    float gust = sin(uTime * 1.9 + worldOrigin.x * 0.28 + worldOrigin.z * 0.22) * 0.55 +
                                 sin(uTime * 3.4 + worldOrigin.x * 0.62 - worldOrigin.z * 0.45) * 0.22;
                    float bend = vHeight * vHeight;
                    pos.x += gust * 0.22 * bend;
                    pos.z += gust * 0.14 * bend;

                    #ifdef USE_INSTANCING
                        vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(pos, 1.0);
                    #else
                        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
                    #endif
                    vFogDepth = -mvPos.z;
                    gl_Position = projectionMatrix * mvPos;
                }
            `,
            fragmentShader: `
                uniform vec3 uFogColor;
                uniform float uFogDensity;
                varying float vHeight;
                varying vec3 vColor;
                varying float vFogDepth;

                void main() {
                    // Natural root AO to warm sunlit blade tips
                    vec3 rootCol = vColor * 0.46;
                    vec3 tipCol = vColor * vec3(1.22, 1.28, 0.92);
                    vec3 col = mix(rootCol, tipCol, pow(vHeight, 0.72));

                    // Exponential fog matching scene.fog
                    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
                    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));
                    gl_FragColor = vec4(col, 1.0);
                }
            `
        });
    }

    // Cinematic Depth-of-Field Bokeh Shader (focused sharply on the chessboard)
    function createDoFMaterial() {
        return new THREE.ShaderMaterial({
            depthTest: false,
            depthWrite: false,
            uniforms: {
                tColor: { value: null },
                tDepth: { value: null },
                uResolution: { value: new THREE.Vector2(1, 1) },
                uCameraNear: { value: 0.1 },
                uCameraFar: { value: 260.0 },
                uFocusDistance: { value: 7.4 },
                uFocusRange: { value: 2.6 },
                uMaxBlur: { value: 14.0 }
            },
            vertexShader: `
                varying vec2 vUv;
                void main() {
                    vUv = uv;
                    gl_Position = vec4(position.xy, 0.0, 1.0);
                }
            `,
            fragmentShader: `
                uniform sampler2D tColor;
                uniform sampler2D tDepth;
                uniform vec2 uResolution;
                uniform float uCameraNear;
                uniform float uCameraFar;
                uniform float uFocusDistance;
                uniform float uFocusRange;
                uniform float uMaxBlur;
                varying vec2 vUv;

                float getLinearDepth(float fragZ) {
                    float z_n = 2.0 * fragZ - 1.0;
                    return (2.0 * uCameraNear * uCameraFar) /
                           (uCameraFar + uCameraNear - z_n * (uCameraFar - uCameraNear));
                }

                float computeCoC(float depth) {
                    float signedDist = depth - uFocusDistance;
                    float excess = max(0.0, abs(signedDist) - uFocusRange);
                    // Background blurs strongly & dreamily; near foreground softens gently
                    float ramp = signedDist > 0.0 ? 7.5 : 3.8;
                    float c = clamp(excess / ramp, 0.0, 1.0);
                    return c * c * (3.0 - 2.0 * c);
                }

                void main() {
                    vec4 centerSample = texture2D(tColor, vUv);
                    float centerDepth = getLinearDepth(texture2D(tDepth, vUv).x);
                    float centerCoC = computeCoC(centerDepth);

                    // Keep the in-focus chessboard and pieces 100% razor sharp
                    if (centerCoC < 0.008) {
                        gl_FragColor = centerSample;
                        return;
                    }

                    // Interleaved gradient noise rotates Vogel disk per pixel for creamy optical bokeh
                    float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
                    vec2 texel = 1.0 / max(uResolution, vec2(1.0));
                    float blurPx = centerCoC * uMaxBlur;

                    vec3 acc = centerSample.rgb;
                    float totalWeight = 1.0;

                    const int SAMPLES = 28;
                    const float GOLDEN_ANGLE = 2.39996323;

                    for (int i = 0; i < SAMPLES; i++) {
                        float fi = float(i);
                        float r = sqrt((fi + 0.5) / float(SAMPLES));
                        float a = fi * GOLDEN_ANGLE + jitter;
                        vec2 offset = vec2(cos(a), sin(a)) * r * blurPx * texel;
                        vec2 uv = clamp(vUv + offset, vec2(0.001), vec2(0.999));

                        vec3 sCol = texture2D(tColor, uv).rgb;
                        float sDepth = getLinearDepth(texture2D(tDepth, uv).x);
                        float sCoC = computeCoC(sDepth);

                        // Prevent sharp foreground chess pieces from bleeding dark halos into blurred park behind them
                        float w = 1.0;
                        if (sDepth < centerDepth - 0.35) {
                            w *= smoothstep(0.02, 0.30, sCoC);
                        }

                        // Subtle luminous bokeh boost for sunlit highlights & sky peeks
                        float lum = dot(sCol, vec3(0.299, 0.587, 0.114));
                        w *= (1.0 + smoothstep(0.72, 1.0, lum) * 1.45 * centerCoC);

                        acc += sCol * w;
                        totalWeight += w;
                    }

                    gl_FragColor = vec4(acc / totalWeight, 1.0);
                }
            `
        });
    }

    // ============================================================
    // 3. PROCEDURAL SCULPTED STAUNTON PIECES (with Baize Felt Base)
    // ============================================================

    function buildLathe(points, segments) {
        const vecs = points.map(([r, y]) => new THREE.Vector2(r, y));
        const geom = new THREE.LatheGeometry(vecs, segments || 30);
        geom.computeVertexNormals();
        return geom;
    }

    function createPieceGeometryCache(feltMat) {
        const cache = {};

        const addFeltBase = (group, radius) => {
            const pad = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.96, radius * 0.98, 0.05, 24), feltMat);
            pad.position.y = 0.025;
            pad.userData.keepMat = true;
            group.add(pad);
        };

        const makePawn = () => {
            const group = new THREE.Group();
            addFeltBase(group, 0.72);
            const body = new THREE.Mesh(buildLathe([
                [0.0, 0.05], [0.72, 0.05], [0.72, 0.16], [0.64, 0.24],
                [0.54, 0.32], [0.42, 0.44], [0.32, 0.74], [0.26, 1.04],
                [0.40, 1.12], [0.40, 1.20], [0.24, 1.26], [0.22, 1.34]
            ], 28));
            body.castShadow = body.receiveShadow = true;
            group.add(body);

            const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 26, 20));
            head.position.y = 1.64;
            head.castShadow = head.receiveShadow = true;
            group.add(head);
            return group;
        };

        const makeRook = () => {
            const group = new THREE.Group();
            addFeltBase(group, 0.78);
            const body = new THREE.Mesh(buildLathe([
                [0.0, 0.05], [0.78, 0.05], [0.78, 0.18], [0.70, 0.28],
                [0.58, 0.38], [0.48, 0.52], [0.44, 1.20], [0.50, 1.34],
                [0.62, 1.46], [0.62, 1.74], [0.42, 1.74], [0.42, 1.58], [0.0, 1.58]
            ], 30));
            body.castShadow = body.receiveShadow = true;
            group.add(body);

            const merlonGeom = new THREE.BoxGeometry(0.24, 0.26, 0.18);
            for (let i = 0; i < 6; i++) {
                const angle = (i / 6) * Math.PI * 2;
                const merlon = new THREE.Mesh(merlonGeom);
                merlon.position.set(Math.cos(angle) * 0.51, 1.86, Math.sin(angle) * 0.51);
                merlon.rotation.y = -angle + Math.PI / 2;
                merlon.castShadow = merlon.receiveShadow = true;
                group.add(merlon);
            }
            return group;
        };

        const makeKnight = () => {
            const group = new THREE.Group();
            addFeltBase(group, 0.78);
            const pedestal = new THREE.Mesh(buildLathe([
                [0.0, 0.05], [0.78, 0.05], [0.78, 0.18], [0.68, 0.30],
                [0.56, 0.44], [0.50, 0.58], [0.0, 0.58]
            ], 28));
            pedestal.castShadow = pedestal.receiveShadow = true;
            group.add(pedestal);

            const shape = new THREE.Shape();
            shape.moveTo(-0.38, 0.50);
            shape.bezierCurveTo(-0.46, 0.97, -0.44, 1.50, -0.18, 1.90);
            shape.lineTo(-0.08, 2.18);
            shape.lineTo(0.08, 1.98);
            shape.bezierCurveTo(0.32, 1.88, 0.54, 1.64, 0.62, 1.40);
            shape.lineTo(0.50, 1.26);
            shape.lineTo(0.32, 1.30);
            shape.bezierCurveTo(0.20, 1.26, 0.14, 1.08, 0.28, 0.88);
            shape.bezierCurveTo(0.42, 0.70, 0.42, 0.56, 0.36, 0.50);
            shape.closePath();

            const extrudeGeom = new THREE.ExtrudeGeometry(shape, {
                depth: 0.40,
                bevelEnabled: true,
                bevelThickness: 0.085,
                bevelSize: 0.075,
                bevelSegments: 5
            });
            extrudeGeom.translate(0, 0, -0.20);
            extrudeGeom.rotateY(Math.PI / 2);
            extrudeGeom.computeVertexNormals();

            const head = new THREE.Mesh(extrudeGeom);
            head.castShadow = head.receiveShadow = true;
            group.add(head);
            return group;
        };

        const makeBishop = () => {
            const group = new THREE.Group();
            addFeltBase(group, 0.78);
            const body = new THREE.Mesh(buildLathe([
                [0.0, 0.05], [0.78, 0.05], [0.78, 0.18], [0.68, 0.28],
                [0.56, 0.40], [0.42, 0.58], [0.34, 1.16], [0.48, 1.26],
                [0.48, 1.36], [0.32, 1.44], [0.44, 1.66], [0.46, 1.88],
                [0.34, 2.10], [0.14, 2.26], [0.0, 2.30]
            ], 30));
            body.castShadow = body.receiveShadow = true;
            group.add(body);

            const orb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 14));
            orb.position.y = 2.38;
            orb.castShadow = true;
            group.add(orb);

            const ring = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.055, 10, 26));
            ring.rotation.x = Math.PI / 2;
            ring.position.y = 1.32;
            ring.castShadow = true;
            group.add(ring);
            return group;
        };

        const makeQueen = () => {
            const group = new THREE.Group();
            addFeltBase(group, 0.84);
            const body = new THREE.Mesh(buildLathe([
                [0.0, 0.05], [0.84, 0.05], [0.84, 0.20], [0.74, 0.30],
                [0.60, 0.44], [0.46, 0.66], [0.36, 1.38], [0.52, 1.52],
                [0.52, 1.64], [0.36, 1.74], [0.54, 2.18], [0.58, 2.28],
                [0.38, 2.24], [0.24, 2.38], [0.0, 2.44]
            ], 32));
            body.castShadow = body.receiveShadow = true;
            group.add(body);

            const pearlGeom = new THREE.SphereGeometry(0.085, 12, 10);
            for (let i = 0; i < 8; i++) {
                const angle = (i / 8) * Math.PI * 2;
                const pearl = new THREE.Mesh(pearlGeom);
                pearl.position.set(Math.cos(angle) * 0.52, 2.32, Math.sin(angle) * 0.52);
                pearl.castShadow = true;
                group.add(pearl);
            }

            const topOrb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 14));
            topOrb.position.y = 2.54;
            topOrb.castShadow = true;
            group.add(topOrb);
            return group;
        };

        const makeKing = () => {
            const group = new THREE.Group();
            addFeltBase(group, 0.88);
            const body = new THREE.Mesh(buildLathe([
                [0.0, 0.05], [0.88, 0.05], [0.88, 0.20], [0.78, 0.32],
                [0.64, 0.46], [0.48, 0.70], [0.38, 1.50], [0.56, 1.66],
                [0.56, 1.78], [0.40, 1.88], [0.56, 2.26], [0.52, 2.42],
                [0.32, 2.54], [0.0, 2.58]
            ], 32));
            body.castShadow = body.receiveShadow = true;
            group.add(body);

            const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.44, 0.13));
            vBar.position.y = 2.78;
            vBar.castShadow = true;
            group.add(vBar);

            const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.13));
            hBar.position.y = 2.84;
            hBar.castShadow = true;
            group.add(hBar);
            return group;
        };

        cache.p = makePawn();
        cache.r = makeRook();
        cache.n = makeKnight();
        cache.b = makeBishop();
        cache.q = makeQueen();
        cache.k = makeKing();
        return cache;
    }

    function clonePieceTemplate(template, material) {
        const clone = template.clone(true);
        clone.traverse((child) => {
            if (child.isMesh) {
                if (!child.userData.keepMat) child.material = material;
                child.castShadow = true;
                child.receiveShadow = true;
            }
        });
        return clone;
    }

    // ============================================================
    // 4. MAIN CHESS 3D CONTROLLER
    // ============================================================

    class Chess3DView {
        constructor(container, callbacks) {
            this.container = container;
            this.callbacks = callbacks || {};
            this.active = false;
            this.interactive = true;
            this.disposed = false;
            this.flipped = false;
            this.topDown = false;
            this.camTransition = null;

            this.camTarget = new THREE.Vector3(0, 0.12, 0);
            this.theta = 0;
            this.phi = 0.90;
            this.radius = 7.4;
            this.targetTheta = 0;
            this.targetPhi = 0.90;
            this.targetRadius = 7.4;
            this.viewOffsetY = 0;
            this._lastAspect = 1;

            this.dofEnabled = true;
            this.dofSupported = false;
            this.dofTarget = null;
            this.dofScene = null;
            this.dofCamera = null;
            this.dofMat = null;

            this.isDragging = false;
            this.pointerMoved = false;
            this.downX = 0;
            this.downY = 0;
            this.lastX = 0;
            this.lastY = 0;
            this.pinchDist = 0;

            this.state = {
                board: null,
                selectedSquare: null,
                validMoves: [],
                lastMove: null,
                hintMove: null,
                whiteInCheck: false,
                blackInCheck: false
            };

            this.pieceMeshes = new Map();
            this.animations = [];
            this.particles = [];
            this.butterflies = [];
            this.steamWisps = [];
            this.pollenSystem = null;
            this.skyMat = null;
            this.pondMat = null;
            this.grassMat = null;
            this.leafMeshes = [];
            this.clock = new THREE.Clock();
            this.rafId = null;

            this._initScene();
            this._initDoF();
            this._applyInitialFraming();
            this._buildEnvironmentMap();
            this._buildParkEnvironment();
            this._buildBoard();
            this._buildHighlightMeshes();
            this._bindEvents();
            this._observeTheme();
            this.applyTheme();
        }

        _initDoF() {
            const caps = this.renderer.capabilities;
            const hasDepthTex = caps.isWebGL2 || Boolean(this.renderer.extensions.get('WEBGL_depth_texture'));
            if (!hasDepthTex) {
                this.dofSupported = false;
                this.dofEnabled = false;
                return;
            }
            try {
                const dpr = this.renderer.getPixelRatio();
                const rtW = Math.max(1, Math.floor(this.container.clientWidth * dpr));
                const rtH = Math.max(1, Math.floor(this.container.clientHeight * dpr));

                this.dofTarget = new THREE.WebGLRenderTarget(rtW, rtH, {
                    minFilter: THREE.LinearFilter,
                    magFilter: THREE.LinearFilter,
                    format: THREE.RGBAFormat,
                    type: THREE.UnsignedByteType,
                    encoding: THREE.sRGBEncoding
                });
                this.dofTarget.depthBuffer = true;
                this.dofTarget.depthTexture = new THREE.DepthTexture(rtW, rtH);

                this.dofMat = createDoFMaterial();
                this.dofMat.uniforms.tColor.value = this.dofTarget.texture;
                this.dofMat.uniforms.tDepth.value = this.dofTarget.depthTexture;
                this.dofMat.uniforms.uResolution.value.set(rtW, rtH);
                this.dofMat.uniforms.uCameraNear.value = this.camera.near;
                this.dofMat.uniforms.uCameraFar.value = this.camera.far;
                this.dofMat.uniforms.uMaxBlur.value = Math.max(8, Math.min(22, Math.min(rtW, rtH) * 0.0155));

                this.dofScene = new THREE.Scene();
                this.dofCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
                this.dofScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.dofMat));
                this.dofSupported = true;
            } catch (e) {
                this.dofSupported = false;
                this.dofEnabled = false;
            }
        }

        _initScene() {
            this.scene = new THREE.Scene();
            this.scene.fog = new THREE.FogExp2(0xcce0ce, 0.0082);

            const w = Math.max(1, this.container.clientWidth);
            const h = Math.max(1, this.container.clientHeight);

            this.camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 260);
            this._updateCameraImmediate();

            this.renderer = new THREE.WebGLRenderer({
                antialias: true,
                alpha: false,
                powerPreference: 'high-performance'
            });
            this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
            this.renderer.setSize(w, h);
            this.renderer.shadowMap.enabled = true;
            this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
            this.renderer.outputEncoding = THREE.sRGBEncoding;
            this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
            this.renderer.toneMappingExposure = 1.04;
            this.renderer.physicallyCorrectLights = false;

            this.canvas = this.renderer.domElement;
            this.canvas.className = 'chess3d-canvas';
            this.container.insertBefore(this.canvas, this.container.firstChild);

            // Outdoor golden-afternoon lighting rig
            this.hemiLight = new THREE.HemisphereLight(0xbfe3ff, 0x456334, 0.72);
            this.scene.add(this.hemiLight);

            this.keyLight = new THREE.DirectionalLight(0xfff0cc, 1.38);
            this.keyLight.position.copy(getSunDir()).multiplyScalar(32);
            this.keyLight.castShadow = true;
            this.keyLight.shadow.mapSize.width = 2048;
            this.keyLight.shadow.mapSize.height = 2048;
            this.keyLight.shadow.camera.near = 6;
            this.keyLight.shadow.camera.far = 75;
            const d = 16.5;
            this.keyLight.shadow.camera.left = -d;
            this.keyLight.shadow.camera.right = d;
            this.keyLight.shadow.camera.top = d;
            this.keyLight.shadow.camera.bottom = -d;
            this.keyLight.shadow.bias = -0.00045;
            this.scene.add(this.keyLight);

            this.rimLight = new THREE.DirectionalLight(0x9bcaff, 0.36);
            this.rimLight.position.set(-18, 12, -16);
            this.scene.add(this.rimLight);

            // Piece materials: satin-lacquered boxwood ivory & ebonized rosewood
            this.feltMat = new THREE.MeshStandardMaterial({
                color: 0x1e5c36,
                roughness: 0.95,
                metalness: 0.0
            });
            this.pieceTemplates = createPieceGeometryCache(this.feltMat);

            const ivoryTex = createWoodPBR('#f3ebd8', '#d9cbb0', 21, 1, 1);
            const ebonyTex = createWoodPBR('#242022', '#100e10', 22, 1, 1);

            this.whitePieceMat = new THREE.MeshPhysicalMaterial({
                map: ivoryTex.map,
                bumpMap: ivoryTex.bumpMap,
                bumpScale: 0.004,
                color: 0xffffff,
                roughness: 0.24,
                metalness: 0.03,
                clearcoat: 0.38,
                clearcoatRoughness: 0.22,
                envMapIntensity: 1.05
            });

            this.blackPieceMat = new THREE.MeshPhysicalMaterial({
                map: ebonyTex.map,
                bumpMap: ebonyTex.bumpMap,
                bumpScale: 0.005,
                color: 0xffffff,
                roughness: 0.22,
                metalness: 0.08,
                clearcoat: 0.45,
                clearcoatRoughness: 0.18,
                envMapIntensity: 1.35
            });

            this.raycaster = new THREE.Raycaster();
            this.pointerNDC = new THREE.Vector2();

            this.piecesGroup = new THREE.Group();
            this.scene.add(this.piecesGroup);

            this.fxGroup = new THREE.Group();
            this.scene.add(this.fxGroup);
        }

        // Bake a procedural outdoor park sky/ground environment cubemap for realistic PBR reflections
        _buildEnvironmentMap() {
            try {
                const pmrem = new THREE.PMREMGenerator(this.renderer);
                const envScene = new THREE.Scene();

                const envSky = new THREE.Mesh(
                    new THREE.SphereGeometry(40, 24, 16),
                    createAtmosphericSkyMaterial()
                );
                envScene.add(envSky);

                // Green meadow hemisphere bounce for bottom reflections
                const envGround = new THREE.Mesh(
                    new THREE.CircleGeometry(38, 24),
                    new THREE.MeshBasicMaterial({ color: 0x446833 })
                );
                envGround.rotation.x = -Math.PI / 2;
                envGround.position.y = -3;
                envScene.add(envGround);

                const rt = pmrem.fromScene(envScene, 0.04);
                this.scene.environment = rt.texture;
                pmrem.dispose();
            } catch (e) {
                // Graceful fallback if PMREM unavailable
            }
        }

        _buildParkEnvironment() {
            const rand = mulberry32(2026);
            this.parkGroup = new THREE.Group();
            this.scene.add(this.parkGroup);

            // 1. Atmospheric Scattering Sky Dome + Animated Clouds
            this.skyMat = createAtmosphericSkyMaterial();
            const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(165, 36, 24), this.skyMat);
            this.parkGroup.add(skyMesh);

            // 2. Undulating Meadow Ground with PBR Grass + Bump
            const grassPBR = createGrassGroundPBR();
            const groundGeom = new THREE.PlaneGeometry(240, 240, 72, 72);
            groundGeom.rotateX(-Math.PI / 2);
            const posAttr = groundGeom.attributes.position;
            for (let i = 0; i < posAttr.count; i++) {
                const x = posAttr.getX(i);
                const z = posAttr.getZ(i);
                posAttr.setY(i, getTerrainHeight(x, z));
            }
            groundGeom.computeVertexNormals();
            const groundMesh = new THREE.Mesh(
                groundGeom,
                new THREE.MeshStandardMaterial({
                    map: grassPBR.map,
                    bumpMap: grassPBR.bumpMap,
                    bumpScale: 0.06,
                    roughness: 0.94,
                    metalness: 0.0,
                    envMapIntensity: 0.45
                })
            );
            groundMesh.receiveShadow = true;
            this.parkGroup.add(groundMesh);

            // 3. Mossy Flagstone Cobblestone Patio + Carved Stone Curb + Stepping Paths
            const cobblePBR = createCobblePBR();
            const patioMat = new THREE.MeshStandardMaterial({
                map: cobblePBR.map,
                bumpMap: cobblePBR.bumpMap,
                bumpScale: 0.085,
                roughness: 0.86,
                metalness: 0.04
            });
            const patio = new THREE.Mesh(new THREE.CylinderGeometry(11.4, 11.75, 0.24, 48), patioMat);
            patio.position.y = GROUND_Y + 0.04;
            patio.receiveShadow = true;
            this.parkGroup.add(patio);

            const limestonePBR = createStonePBR('#b8b0a0', 31, 3);
            const curbMat = new THREE.MeshStandardMaterial({
                map: limestonePBR.map,
                bumpMap: limestonePBR.bumpMap,
                bumpScale: 0.06,
                roughness: 0.84,
                metalness: 0.04
            });
            // Segmented curved curb stones around patio perimeter
            const curbSegs = 36;
            const curbStoneGeom = new THREE.BoxGeometry(2.02, 0.28, 0.44);
            for (let i = 0; i < curbSegs; i++) {
                const a = (i / curbSegs) * Math.PI * 2;
                const stone = new THREE.Mesh(curbStoneGeom, curbMat);
                stone.position.set(Math.cos(a) * 11.45, GROUND_Y + 0.12, Math.sin(a) * 11.45);
                stone.rotation.y = -a + Math.PI / 2;
                stone.castShadow = true;
                stone.receiveShadow = true;
                this.parkGroup.add(stone);
            }

            // Winding natural flagstone garden paths
            const stepMat = new THREE.MeshStandardMaterial({
                map: limestonePBR.map,
                bumpMap: limestonePBR.bumpMap,
                bumpScale: 0.05,
                color: 0xc9c0ae,
                roughness: 0.88
            });
            [0.62, -2.42].forEach((baseAngle) => {
                for (let step = 0; step < 15; step++) {
                    const r = 12.2 + step * 1.92;
                    const ang = baseAngle + Math.sin(step * 0.42) * 0.14;
                    const sx = Math.cos(ang) * r;
                    const sz = Math.sin(ang) * r;
                    const sy = getTerrainHeight(sx, sz);
                    const slab = new THREE.Mesh(
                        new THREE.CylinderGeometry(0.88 + rand() * 0.22, 0.98 + rand() * 0.18, 0.14, 7),
                        stepMat
                    );
                    slab.scale.set(1.15, 1.0, 0.85);
                    slab.position.set(sx, sy + 0.03, sz);
                    slab.rotation.y = rand() * Math.PI;
                    slab.receiveShadow = true;
                    this.parkGroup.add(slab);
                }
            });

            // 4. Multi-Plank Weathered Oak & Carved Limestone Park Chess Table
            const oakPBR = createWoodPBR('#855e3c', '#4a2f19', 12, 2, 1);
            const oakDarkPBR = createWoodPBR('#5a3d24', '#2e1d10', 14, 1, 1);
            const oakMat = new THREE.MeshStandardMaterial({
                map: oakPBR.map,
                bumpMap: oakPBR.bumpMap,
                bumpScale: 0.045,
                roughness: 0.68,
                metalness: 0.04
            });
            const oakTrimMat = new THREE.MeshStandardMaterial({
                map: oakDarkPBR.map,
                bumpMap: oakDarkPBR.bumpMap,
                bumpScale: 0.04,
                roughness: 0.72,
                metalness: 0.05
            });
            const wroughtIronMat = new THREE.MeshStandardMaterial({
                color: 0x22262b,
                roughness: 0.42,
                metalness: 0.78,
                envMapIntensity: 1.2
            });

            // 7 beveled oak planks with realistic hairline seams under the chessboard (compact park table)
            const plankCount = 7;
            const totalW = 7.60;
            const gap = 0.032;
            const plankW = (totalW - gap * (plankCount - 1)) / plankCount;
            const plankGeom = new THREE.BoxGeometry(plankW, 0.28, 7.60);
            for (let i = 0; i < plankCount; i++) {
                const plank = new THREE.Mesh(plankGeom, oakMat);
                plank.position.set(-totalW / 2 + plankW / 2 + i * (plankW + gap), -0.40, 0);
                plank.castShadow = true;
                plank.receiveShadow = true;
                this.parkGroup.add(plank);
            }

            // Mitered perimeter rim around tabletop + wrought-iron corner brackets
            const rimNS = new THREE.BoxGeometry(7.98, 0.30, 0.19);
            const rimEW = new THREE.BoxGeometry(0.19, 0.30, 7.62);
            [[0, -0.405, 3.895, rimNS], [0, -0.405, -3.895, rimNS], [3.895, -0.405, 0, rimEW], [-3.895, -0.405, 0, rimEW]].forEach(([rx, ry, rz, g]) => {
                const m = new THREE.Mesh(g, oakTrimMat);
                m.position.set(rx, ry, rz);
                m.castShadow = true;
                m.receiveShadow = true;
                this.parkGroup.add(m);
            });
            [[-3.95, -3.95], [3.95, -3.95], [-3.95, 3.95], [3.95, 3.95]].forEach(([cx, cz]) => {
                const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.24), wroughtIronMat);
                bracket.position.set(cx, -0.405, cz);
                bracket.castShadow = true;
                this.parkGroup.add(bracket);
            });

            // Recessed timber under-apron
            const tableApron = new THREE.Mesh(new THREE.BoxGeometry(6.85, 0.24, 6.85), oakTrimMat);
            tableApron.position.y = -0.66;
            tableApron.castShadow = true;
            tableApron.receiveShadow = true;
            this.parkGroup.add(tableApron);

            // Classical turned limestone pedestal resting on patio
            const pedestal = new THREE.Mesh(
                buildLathe([
                    [1.68, 0.0], [1.68, 0.20], [1.50, 0.30], [1.32, 0.42],
                    [0.92, 0.56], [0.76, 0.78], [0.66, 1.28], [0.72, 1.72],
                    [0.90, 1.92], [1.26, 2.12], [1.40, 2.24], [0.0, 2.24]
                ], 28),
                curbMat
            );
            pedestal.position.y = GROUND_Y + 0.14;
            pedestal.castShadow = true;
            pedestal.receiveShadow = true;
            this.parkGroup.add(pedestal);

            // Cozy tabletop props: glazed porcelain coffee cup on saucer placed cleanly outside the board edge (board plinth ends at ±2.90)
            const mugGroup = new THREE.Group();
            mugGroup.position.set(3.36, -0.26, 3.28);
            mugGroup.scale.setScalar(0.64);
            const ceramicMat = new THREE.MeshPhysicalMaterial({
                color: 0xf0e7d8,
                roughness: 0.18,
                metalness: 0.02,
                clearcoat: 0.75,
                clearcoatRoughness: 0.12
            });
            const saucer = new THREE.Mesh(buildLathe([[0.0, 0.0], [0.36, 0.0], [0.54, 0.08], [0.48, 0.10], [0.28, 0.04], [0.0, 0.04]], 24), ceramicMat);
            saucer.castShadow = saucer.receiveShadow = true;
            mugGroup.add(saucer);

            const cup = new THREE.Mesh(buildLathe([[0.0, 0.04], [0.26, 0.04], [0.31, 0.56], [0.28, 0.58], [0.24, 0.54], [0.22, 0.10], [0.0, 0.10]], 24), ceramicMat);
            cup.castShadow = cup.receiveShadow = true;
            mugGroup.add(cup);

            const coffeeTop = new THREE.Mesh(
                new THREE.CircleGeometry(0.265, 22),
                new THREE.MeshPhysicalMaterial({ color: 0x2a160c, roughness: 0.06, clearcoat: 1.0, envMapIntensity: 1.5 })
            );
            coffeeTop.rotation.x = -Math.PI / 2;
            coffeeTop.position.y = 0.50;
            mugGroup.add(coffeeTop);

            const mugHandle = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.042, 10, 18, Math.PI), ceramicMat);
            mugHandle.position.set(0.28, 0.33, 0);
            mugHandle.rotation.z = -Math.PI / 2;
            mugGroup.add(mugHandle);
            this.parkGroup.add(mugGroup);

            for (let s = 0; s < 4; s++) {
                const wisp = new THREE.Mesh(
                    new THREE.SphereGeometry(0.065, 8, 8),
                    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, depthWrite: false })
                );
                wisp.position.set(3.36, 0.14 + s * 0.15, 3.28);
                this.parkGroup.add(wisp);
                this.steamWisps.push({ mesh: wisp, phase: s * 1.57, baseX: 3.36, baseZ: 3.28 });
            }

            // Curled fallen leaves resting cleanly on the exposed oak table corners
            const leafShape = new THREE.Shape();
            leafShape.moveTo(0, -0.17);
            leafShape.bezierCurveTo(0.14, -0.08, 0.14, 0.09, 0, 0.19);
            leafShape.bezierCurveTo(-0.14, 0.09, -0.14, -0.08, 0, -0.17);
            const fallenLeafGeom = new THREE.ShapeGeometry(leafShape);
            const leafCols = [0xc96c2c, 0xc99c34, 0x628f3e];
            [[-3.44, -3.14, 0.6], [-3.14, -3.46, 2.2], [3.44, -3.34, 1.3]].forEach(([lx, lz, rot], idx) => {
                const leaf = new THREE.Mesh(
                    fallenLeafGeom,
                    new THREE.MeshStandardMaterial({ color: leafCols[idx], roughness: 0.72, side: THREE.DoubleSide })
                );
                leaf.rotation.x = -Math.PI / 2 + 0.08;
                leaf.rotation.z = rot;
                leaf.position.set(lx, -0.248, lz);
                this.parkGroup.add(leaf);
            });

            // 5. Ergonomic Contoured Park Benches (7 curved slats with clean non-clipping wrought-iron frames)
            const makeBench = (zPos, rotY) => {
                const b = new THREE.Group();
                b.position.set(0, GROUND_Y + 0.14, zPos);
                b.rotation.y = rotY;
                const slatProfile = [
                    // Seat slats [y, z, tiltX]
                    [1.48, -0.56, 0.06],
                    [1.48, -0.20, 0.00],
                    [1.48, 0.16, -0.04],
                    [1.52, 0.50, -0.22],
                    // Backrest slats leaning backward 13° along dz/dy = +0.231
                    [1.88, 0.72, -1.344],
                    [2.24, 0.803, -1.344],
                    [2.60, 0.886, -1.344]
                ];
                const slatGeom = new THREE.BoxGeometry(5.30, 0.09, 0.30);
                slatProfile.forEach(([sy, sz, rx]) => {
                    const slat = new THREE.Mesh(slatGeom, oakMat);
                    slat.position.set(0, sy, sz);
                    slat.rotation.x = rx;
                    slat.castShadow = slat.receiveShadow = true;
                    b.add(slat);
                });
                // Outer side frames sit outside the ±2.65 wood slats; center support sits strictly underneath & behind
                [-2.72, 0, 2.72].forEach((lx, idx) => {
                    // Front vertical leg (stops flush below front seat slat at y = 1.42)
                    const legF = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.42, 0.14), wroughtIronMat);
                    legF.position.set(lx, 0.71, -0.50);
                    legF.castShadow = true;
                    b.add(legF);
                    // Rear vertical leg (stops flush below rear seat slat at y = 1.42)
                    const legB = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.42, 0.14), wroughtIronMat);
                    legB.position.set(lx, 0.71, 0.56);
                    legB.castShadow = true;
                    b.add(legB);
                    // Under-seat horizontal stretcher flush beneath seat slats
                    const stretcher = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 1.24), wroughtIronMat);
                    stretcher.position.set(lx, 1.38, 0.08);
                    b.add(stretcher);
                    // Tilted rear backrest spine running strictly BEHIND the backrest slats
                    const backSpine = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.36, 0.09), wroughtIronMat);
                    backSpine.position.set(lx, 2.08, 0.88);
                    backSpine.rotation.x = 0.227;
                    backSpine.castShadow = true;
                    b.add(backSpine);
                    if (idx !== 1) {
                        // Outer armrest post & bar (outside slats at x = ±2.72)
                        const post = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.64, 0.10), wroughtIronMat);
                        post.position.set(lx, 1.72, -0.50);
                        post.castShadow = true;
                        b.add(post);
                        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 1.42), wroughtIronMat);
                        arm.position.set(lx, 2.04, 0.17);
                        arm.castShadow = true;
                        b.add(arm);
                    }
                });
                this.parkGroup.add(b);
            };
            makeBench(6.05, 0);
            makeBench(-6.05, Math.PI);

            // 6. Realistic Animated Fresnel Pond + River Stones + Lily Pads + Cattails
            const pondGroup = new THREE.Group();
            pondGroup.position.set(18, GROUND_Y - 0.18, -13);
            this.pondMat = createPondWaterMaterial();
            const waterSurface = new THREE.Mesh(new THREE.CircleGeometry(7.6, 48), this.pondMat);
            waterSurface.rotation.x = -Math.PI / 2;
            pondGroup.add(waterSurface);

            // Mossy river boulders around pond shore
            const boulderPBR = createStonePBR('#72756c', 88, 1);
            const rockMat = new THREE.MeshStandardMaterial({
                map: boulderPBR.map,
                bumpMap: boulderPBR.bumpMap,
                bumpScale: 0.08,
                roughness: 0.88
            });
            for (let i = 0; i < 24; i++) {
                const a = (i / 24) * Math.PI * 2 + (rand() - 0.5) * 0.16;
                const r = 7.0 + rand() * 0.9;
                const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45 + rand() * 0.55, 1), rockMat);
                rock.scale.set(1.15 + rand() * 0.4, 0.5 + rand() * 0.3, 0.95 + rand() * 0.3);
                rock.position.set(Math.cos(a) * r, 0.08, Math.sin(a) * r);
                rock.rotation.set(rand() * 2, rand() * 3, rand());
                rock.castShadow = rock.receiveShadow = true;
                pondGroup.add(rock);
            }
            // Lily pads & lotus blooms
            const padMat = new THREE.MeshStandardMaterial({ color: 0x357a38, roughness: 0.48 });
            const lotusMat = new THREE.MeshStandardMaterial({ color: 0xf7b2ca, roughness: 0.45 });
            [[-1.8, 1.4], [2.1, -0.9], [0.4, 2.7], [-2.5, -1.8], [1.6, 1.8], [-0.4, -2.5]].forEach(([px, pz], idx) => {
                const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.03, 18, 1, false, 0, Math.PI * 1.86), padMat);
                pad.position.set(px, 0.025, pz);
                pad.rotation.y = idx * 1.4;
                pondGroup.add(pad);
                if (idx % 2 === 0) {
                    const blossom = new THREE.Group();
                    blossom.position.set(px, 0.06, pz);
                    for (let pt = 0; pt < 6; pt++) {
                        const petal = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 5), lotusMat);
                        const pa = (pt / 6) * Math.PI * 2;
                        petal.position.set(Math.cos(pa) * 0.07, 0.06, Math.sin(pa) * 0.07);
                        petal.rotation.z = -Math.cos(pa) * 0.5;
                        petal.rotation.x = Math.sin(pa) * 0.5;
                        blossom.add(petal);
                    }
                    pondGroup.add(blossom);
                }
            });
            // Shoreline cattail reeds
            const reedStemMat = new THREE.MeshStandardMaterial({ color: 0x4b7433, roughness: 0.85 });
            const cattailMat = new THREE.MeshStandardMaterial({ color: 0x52311b, roughness: 0.92 });
            for (let i = 0; i < 16; i++) {
                const a = 0.6 + (i / 16) * 2.4;
                const r = 6.7 + rand() * 0.6;
                const h = 1.6 + rand() * 1.1;
                const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, h, 5), reedStemMat);
                stem.position.set(Math.cos(a) * r, h * 0.45, Math.sin(a) * r);
                stem.rotation.z = (rand() - 0.5) * 0.16;
                pondGroup.add(stem);
                if (i % 2 === 0) {
                    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.42, 8), cattailMat);
                    head.position.set(stem.position.x, h * 0.8, stem.position.z);
                    pondGroup.add(head);
                }
            }
            this.parkGroup.add(pondGroup);

            // 7. Cast-Iron Victorian Park Lampposts
            const glassMat = new THREE.MeshPhysicalMaterial({
                color: 0xfff8e2,
                emissive: 0xffd27a,
                emissiveIntensity: 0.42,
                roughness: 0.15,
                transparent: true,
                opacity: 0.88
            });
            [[-10.4, -5.8], [10.4, -5.8], [-10.4, 6.2]].forEach(([lx, lz]) => {
                const lamp = new THREE.Group();
                lamp.position.set(lx, GROUND_Y + 0.1, lz);
                const post = new THREE.Mesh(
                    buildLathe([[0.34, 0], [0.34, 0.35], [0.22, 0.8], [0.16, 1.5], [0.12, 5.2], [0.18, 6.1], [0.36, 6.35], [0.12, 6.45]], 12),
                    wroughtIronMat
                );
                post.castShadow = true;
                lamp.add(post);
                const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.24, 0.72, 6), glassMat);
                lantern.position.y = 6.82;
                lamp.add(lantern);
                const roof = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.42, 6), wroughtIronMat);
                roof.position.y = 7.38;
                roof.castShadow = true;
                lamp.add(roof);
                this.parkGroup.add(lamp);
            });

            // 8. Branching Trees with Layered Instanced Alpha-Cutout Foliage Clusters
            this._buildRealisticTrees(rand);

            // 9. GPU Wind-Swaying Instanced Meadow Grass (3,600 blades)
            this._buildInstancedGrass(rand);

            // 10. Natural Wildflowers & Ferns around the clearing
            this._buildWildflowersAndFerns(rand);

            // 11. Drifting Sunlit Pollen Motes & Fluttering Butterflies
            const moteCount = 95;
            const motePositions = new Float32Array(moteCount * 3);
            for (let i = 0; i < moteCount; i++) {
                motePositions[i * 3] = (rand() - 0.5) * 36;
                motePositions[i * 3 + 1] = GROUND_Y + 1.0 + rand() * 11;
                motePositions[i * 3 + 2] = (rand() - 0.5) * 36;
            }
            const moteGeom = new THREE.BufferGeometry();
            moteGeom.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
            this.pollenSystem = new THREE.Points(moteGeom, new THREE.PointsMaterial({
                color: 0xfff8d8,
                size: 0.13,
                transparent: true,
                opacity: 0.62,
                depthWrite: false
            }));
            this.parkGroup.add(this.pollenSystem);

            const wingGeom = new THREE.PlaneGeometry(0.24, 0.18);
            const bfColors = [0xffd166, 0x90e0ef, 0xffafcc];
            for (let b = 0; b < 3; b++) {
                const bf = new THREE.Group();
                const wMat = new THREE.MeshBasicMaterial({ color: bfColors[b], side: THREE.DoubleSide });
                const leftW = new THREE.Mesh(wingGeom, wMat);
                leftW.position.x = -0.11;
                const rightW = new THREE.Mesh(wingGeom, wMat);
                rightW.position.x = 0.11;
                bf.add(leftW, rightW);
                this.parkGroup.add(bf);
                this.butterflies.push({
                    group: bf, leftW, rightW,
                    cx: (b - 1) * 9, cz: b === 1 ? -9 : 7,
                    rx: 4.8 + b * 1.2, rz: 3.6 + b * 0.9,
                    speed: 0.34 + b * 0.11, phase: b * 2.2
                });
            }
        }

        _buildRealisticTrees(rand) {
            const barkPBR = createBarkPBR();
            const barkMat = new THREE.MeshStandardMaterial({
                map: barkPBR.map,
                bumpMap: barkPBR.bumpMap,
                bumpScale: 0.08,
                roughness: 0.92
            });

            const oakLeafTex = createLeafClusterTexture('oak');
            const blossomLeafTex = createLeafClusterTexture('blossom');
            const pineBoughTex = createLeafClusterTexture('pine');

            const makeCardGeom = (size) => {
                // Two crossed slightly angled cards so foliage has rich 3D volume from every orbit angle
                const g1 = new THREE.PlaneGeometry(size, size);
                const g2 = new THREE.PlaneGeometry(size, size);
                g2.rotateY(Math.PI / 2);
                const merged = new THREE.BufferGeometry();
                const p1 = g1.attributes.position.array;
                const p2 = g2.attributes.position.array;
                const n1 = g1.attributes.normal.array;
                const n2 = g2.attributes.normal.array;
                const u1 = g1.attributes.uv.array;
                const u2 = g2.attributes.uv.array;

                const pos = new Float32Array(p1.length + p2.length);
                pos.set(p1, 0); pos.set(p2, p1.length);
                const norm = new Float32Array(n1.length + n2.length);
                norm.set(n1, 0); norm.set(n2, n1.length);
                const uv = new Float32Array(u1.length + u2.length);
                uv.set(u1, 0); uv.set(u2, u1.length);

                const idx = [0, 2, 1, 2, 3, 1, 4, 6, 5, 6, 7, 5];
                merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
                merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
                merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
                merged.setIndex(idx);
                return merged;
            };

            const leafCardGeom = makeCardGeom(2.55);
            const pineCardGeom = makeCardGeom(2.9);

            const oakInstances = [];
            const blossomInstances = [];
            const pineInstances = [];

            const treeSpecs = [
                [-16, -13, 1.15, 'oak'], [-22, -5, 1.25, 'pine'], [-18, 9, 1.05, 'blossom'],
                [-14, 17, 1.20, 'oak'], [-4, 20, 1.12, 'oak'], [9, 18, 1.22, 'pine'],
                [18, 14, 1.12, 'blossom'], [23, 3, 1.18, 'oak'], [10, -20, 1.16, 'oak'],
                [-4, -19, 1.22, 'pine'], [26, -21, 1.28, 'pine'], [-28, -19, 1.38, 'oak'],
                [-31, 4, 1.32, 'oak'], [-25, 22, 1.24, 'pine'], [3, 30, 1.36, 'oak'],
                [26, 23, 1.28, 'oak'], [33, -4, 1.40, 'pine'], [28, -15, 1.08, 'blossom'],
                [-14, -30, 1.32, 'oak'], [15, -31, 1.36, 'pine'], [-36, -10, 1.45, 'pine'],
                [36, 12, 1.40, 'oak'], [-19, 32, 1.32, 'oak'], [18, 33, 1.35, 'pine'],
                // Nearby sunward shade oak whose branches cast natural dappled light across the clearing
                [14.5, 10.5, 1.12, 'oak']
            ];

            const dummy = new THREE.Object3D();
            const color = new THREE.Color();

            treeSpecs.forEach(([tx, tz, sc, type]) => {
                const ty = getTerrainHeight(tx, tz) - 0.15;

                if (type === 'pine') {
                    const trunkH = 9.2 * sc;
                    const trunk = new THREE.Mesh(
                        new THREE.CylinderGeometry(0.16 * sc, 0.46 * sc, trunkH, 9),
                        barkMat
                    );
                    trunk.position.set(tx, ty + trunkH * 0.5, tz);
                    trunk.castShadow = trunk.receiveShadow = true;
                    this.parkGroup.add(trunk);

                    // Layered whorled pine boughs from bottom to crown
                    const tiers = 7;
                    for (let tier = 0; tier < tiers; tier++) {
                        const f = tier / (tiers - 1);
                        const y = ty + (2.8 + f * 6.8) * sc;
                        const ringR = (1.85 - f * 1.45) * sc;
                        const sprigs = Math.max(3, 7 - tier);
                        for (let s = 0; s < sprigs; s++) {
                            const a = (s / sprigs) * Math.PI * 2 + tier * 0.7;
                            dummy.position.set(tx + Math.cos(a) * ringR, y, tz + Math.sin(a) * ringR);
                            dummy.rotation.set((rand() - 0.5) * 0.4, a + rand() * 0.6, (rand() - 0.5) * 0.4);
                            dummy.scale.setScalar((1.05 - f * 0.45) * sc);
                            dummy.updateMatrix();
                            color.setRGB(0.68 + f * 0.25, 0.78 + f * 0.24, 0.66 + f * 0.2);
                            pineInstances.push({ matrix: dummy.matrix.clone(), color: color.clone() });
                        }
                    }
                } else {
                    // Curved tapered trunk via TubeGeometry
                    const leanX = (rand() - 0.5) * 0.7 * sc;
                    const leanZ = (rand() - 0.5) * 0.7 * sc;
                    const trunkTop = new THREE.Vector3(tx + leanX, ty + 4.3 * sc, tz + leanZ);
                    const trunkCurve = new THREE.CatmullRomCurve3([
                        new THREE.Vector3(tx, ty, tz),
                        new THREE.Vector3(tx + leanX * 0.4, ty + 2.2 * sc, tz + leanZ * 0.4),
                        trunkTop
                    ]);
                    const trunkMesh = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 6, 0.36 * sc, 8, false), barkMat);
                    trunkMesh.castShadow = trunkMesh.receiveShadow = true;
                    this.parkGroup.add(trunkMesh);

                    // Root flare cone
                    const flare = new THREE.Mesh(new THREE.CylinderGeometry(0.38 * sc, 0.68 * sc, 1.1 * sc, 8), barkMat);
                    flare.position.set(tx, ty + 0.5 * sc, tz);
                    flare.castShadow = true;
                    this.parkGroup.add(flare);

                    // 5 diverging limbs with layered leaf-cluster sprigs
                    const limbCount = 5;
                    const targetArr = type === 'blossom' ? blossomInstances : oakInstances;
                    for (let b = 0; b < limbCount; b++) {
                        const a = (b / limbCount) * Math.PI * 2 + rand() * 0.5;
                        const reach = (1.8 + rand() * 1.4) * sc;
                        const lift = (2.1 + rand() * 1.4) * sc;
                        const endPt = new THREE.Vector3(
                            trunkTop.x + Math.cos(a) * reach,
                            trunkTop.y + lift,
                            trunkTop.z + Math.sin(a) * reach
                        );
                        const midPt = trunkTop.clone().lerp(endPt, 0.5);
                        midPt.y += 0.45 * sc;
                        const limbCurve = new THREE.CatmullRomCurve3([trunkTop, midPt, endPt]);
                        const limbMesh = new THREE.Mesh(new THREE.TubeGeometry(limbCurve, 5, 0.16 * sc, 6, false), barkMat);
                        limbMesh.castShadow = true;
                        this.parkGroup.add(limbMesh);

                        // Cluster 6-8 leafy sprigs around each limb tip & upper crown
                        for (let k = 0; k < 7; k++) {
                            const ox = (rand() - 0.5) * 2.6 * sc;
                            const oy = (rand() - 0.35) * 2.0 * sc;
                            const oz = (rand() - 0.5) * 2.6 * sc;
                            dummy.position.set(endPt.x + ox, endPt.y + oy, endPt.z + oz);
                            dummy.rotation.set(rand() * 0.9, rand() * Math.PI * 2, rand() * 0.9);
                            dummy.scale.setScalar((0.88 + rand() * 0.52) * sc);
                            dummy.updateMatrix();

                            // Sun-dappled shading: warm top & sunward leaves, cool deeper shade underneath
                            const sunFactor = Math.max(0, Math.min(1, 0.45 + (oy / (2.0 * sc)) * 0.4 + (ox > 0 ? 0.12 : -0.08)));
                            if (type === 'blossom') {
                                color.setRGB(0.88 + sunFactor * 0.14, 0.78 + sunFactor * 0.16, 0.82 + sunFactor * 0.14);
                            } else {
                                color.setRGB(
                                    0.24 + sunFactor * 0.24,
                                    0.42 + sunFactor * 0.30,
                                    0.18 + sunFactor * 0.10
                                );
                            }
                            targetArr.push({ matrix: dummy.matrix.clone(), color: color.clone() });
                        }
                    }
                }
            });

            const buildLeafInstanced = (items, geom, tex) => {
                if (items.length === 0) return;
                const mat = new THREE.MeshStandardMaterial({
                    map: tex,
                    alphaTest: 0.42,
                    side: THREE.DoubleSide,
                    roughness: 0.76,
                    metalness: 0.0,
                    envMapIntensity: 0.55
                });
                const mesh = new THREE.InstancedMesh(geom, mat, items.length);
                mesh.castShadow = true;
                mesh.receiveShadow = true;
                items.forEach((it, idx) => {
                    mesh.setMatrixAt(idx, it.matrix);
                    mesh.setColorAt(idx, it.color);
                });
                mesh.instanceMatrix.needsUpdate = true;
                if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
                this.parkGroup.add(mesh);
                this.leafMeshes.push(mesh);
            };

            buildLeafInstanced(oakInstances, leafCardGeom, oakLeafTex);
            buildLeafInstanced(blossomInstances, leafCardGeom, blossomLeafTex);
            buildLeafInstanced(pineInstances, pineCardGeom, pineBoughTex);
        }

        _buildInstancedGrass(rand) {
            // Curved tapered grass blade geometry (3 vertical segments)
            const bladeGeom = new THREE.BufferGeometry();
            const verts = new Float32Array([
                -0.042, 0.00, 0.00,   0.042, 0.00, 0.00,
                -0.032, 0.22, 0.02,   0.032, 0.22, 0.02,
                -0.016, 0.44, 0.07,   0.016, 0.44, 0.07,
                 0.000, 0.64, 0.14
            ]);
            const indices = [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6];
            bladeGeom.setAttribute('position', new THREE.BufferAttribute(verts, 3));
            bladeGeom.setIndex(indices);
            bladeGeom.computeVertexNormals();

            this.grassMat = createInstancedGrassMaterial();
            const count = 3400;
            const grassMesh = new THREE.InstancedMesh(bladeGeom, this.grassMat, count);
            grassMesh.frustumCulled = false;

            const dummy = new THREE.Object3D();
            const col = new THREE.Color();
            let placed = 0;
            let tries = 0;

            while (placed < count && tries < count * 4) {
                tries++;
                const angle = rand() * Math.PI * 2;
                // Concentrate lush grass around patio edge & mid-ground clearing
                const r = 11.75 + Math.pow(rand(), 1.35) * 34;
                const x = Math.cos(angle) * r;
                const z = Math.sin(angle) * r;

                // Keep pond water clear
                if (Math.hypot(x - 18, z + 13) < 7.7) continue;

                const y = getTerrainHeight(x, z);
                dummy.position.set(x, y - 0.03, z);
                dummy.rotation.set((rand() - 0.5) * 0.2, rand() * Math.PI * 2, (rand() - 0.5) * 0.2);
                const s = 0.72 + rand() * 0.95;
                dummy.scale.set(s, s * (0.8 + rand() * 0.65), s);
                dummy.updateMatrix();
                grassMesh.setMatrixAt(placed, dummy.matrix);

                const tint = rand();
                col.setRGB(
                    0.26 + tint * 0.18,
                    0.46 + tint * 0.22,
                    0.16 + tint * 0.10
                );
                grassMesh.setColorAt(placed, col);
                placed++;
            }

            grassMesh.count = placed;
            grassMesh.instanceMatrix.needsUpdate = true;
            if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
            this.parkGroup.add(grassMesh);
        }

        _buildWildflowersAndFerns(rand) {
            const flowerColors = [0xfff099, 0xf7a8ca, 0xc3b1f7, 0xffffff, 0xffbd59];
            const flowerMats = flowerColors.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 }));
            const stemMat = new THREE.MeshStandardMaterial({ color: 0x3b6e2c, roughness: 0.85 });
            const fernMat = new THREE.MeshStandardMaterial({ color: 0x35692a, roughness: 0.78, side: THREE.DoubleSide });

            const stemGeom = new THREE.CylinderGeometry(0.015, 0.02, 0.42, 4);
            const petalGeom = new THREE.DodecahedronGeometry(0.09, 0);
            const frondGeom = new THREE.PlaneGeometry(0.32, 0.95);
            frondGeom.translate(0, 0.45, 0);

            for (let i = 0; i < 32; i++) {
                const a = (i / 32) * Math.PI * 2 + (rand() - 0.5) * 0.14;
                const r = 12.2 + rand() * 7.5;
                const cx = Math.cos(a) * r;
                const cz = Math.sin(a) * r;
                if (Math.hypot(cx - 18, cz + 13) < 8.2) continue;

                const cy = getTerrainHeight(cx, cz);

                // Lush fern tuft
                if (i % 2 === 0) {
                    const fern = new THREE.Group();
                    fern.position.set(cx, cy, cz);
                    for (let f = 0; f < 6; f++) {
                        const frond = new THREE.Mesh(frondGeom, fernMat);
                        frond.rotation.y = (f / 6) * Math.PI * 2 + rand() * 0.3;
                        frond.rotation.x = 0.78 + rand() * 0.25;
                        fern.add(frond);
                    }
                    this.parkGroup.add(fern);
                }

                // Wildflower patch (stems + blooms)
                const mat = flowerMats[i % flowerMats.length];
                for (let f = 0; f < 5; f++) {
                    const fx = cx + (rand() - 0.5) * 2.2;
                    const fz = cz + (rand() - 0.5) * 2.2;
                    const fy = getTerrainHeight(fx, fz);
                    const stem = new THREE.Mesh(stemGeom, stemMat);
                    stem.position.set(fx, fy + 0.18, fz);
                    this.parkGroup.add(stem);
                    const bloom = new THREE.Mesh(petalGeom, mat);
                    bloom.position.set(fx, fy + 0.40, fz);
                    this.parkGroup.add(bloom);
                }
            }
        }

        _buildBoard() {
            this.boardGroup = new THREE.Group();
            this.scene.add(this.boardGroup);

            // Outer sculpted mahogany/walnut board frame
            const framePBR = createWoodPBR('#2a1d17', '#120b08', 3, 2, 2);
            this.frameMat = new THREE.MeshStandardMaterial({
                map: framePBR.map,
                bumpMap: framePBR.bumpMap,
                bumpScale: 0.015,
                color: 0xffffff,
                roughness: 0.42,
                metalness: 0.08
            });
            const outerFrame = new THREE.Mesh(new THREE.BoxGeometry(5.58, 0.22, 5.58), this.frameMat);
            outerFrame.position.y = -0.05;
            outerFrame.receiveShadow = outerFrame.castShadow = true;
            this.boardGroup.add(outerFrame);

            const plinthMat = new THREE.MeshStandardMaterial({ color: 0x161210, roughness: 0.58, metalness: 0.14 });
            const plinth = new THREE.Mesh(new THREE.BoxGeometry(5.80, 0.10, 5.80), plinthMat);
            plinth.position.y = -0.21;
            plinth.receiveShadow = plinth.castShadow = true;
            this.boardGroup.add(plinth);

            // Brushed brass/accent inlay trim around the 8x8 playing field
            this.trimMat = new THREE.MeshStandardMaterial({
                color: 0xe4572e,
                roughness: 0.28,
                metalness: 0.78,
                envMapIntensity: 1.3
            });
            const trimOuter = new THREE.Mesh(new THREE.BoxGeometry(5.06, 0.024, 5.06), this.trimMat);
            trimOuter.position.y = 0.048;
            trimOuter.receiveShadow = true;
            this.boardGroup.add(trimOuter);

            // 64 individual tiles with PBR wood grain + bump + soft satin sheen
            this.lightTileMat = new THREE.MeshStandardMaterial({
                color: 0xffffff,
                roughness: 0.34,
                metalness: 0.04,
                envMapIntensity: 0.85
            });
            this.darkTileMat = new THREE.MeshStandardMaterial({
                color: 0xffffff,
                roughness: 0.36,
                metalness: 0.06,
                envMapIntensity: 0.95
            });

            this.tiles = [];
            const tileGeom = new THREE.BoxGeometry(SQUARE_SIZE - 0.006, 0.06, SQUARE_SIZE - 0.006);
            for (let r = 0; r < 8; r++) {
                this.tiles[r] = [];
                for (let c = 0; c < 8; c++) {
                    const isLight = (r + c) % 2 === 0;
                    const tile = new THREE.Mesh(tileGeom, isLight ? this.lightTileMat : this.darkTileMat);
                    const pos = rcToWorld(r, c);
                    tile.position.set(pos.x, BOARD_TOP_Y - 0.03, pos.z);
                    tile.receiveShadow = true;
                    tile.userData = { isTile: true, r, c };
                    this.boardGroup.add(tile);
                    this.tiles[r][c] = tile;
                }
            }

            // File (a-h) & Rank (1-8) border labels
            const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
            const labelGeom = new THREE.PlaneGeometry(0.21, 0.21);
            const labelEdge = 2.64;
            this.coordLabels = [];
            for (let i = 0; i < 8; i++) {
                const fTex = createCoordLabelTexture(files[i], '#ddd4c2');
                const fMat = new THREE.MeshBasicMaterial({ map: fTex, transparent: true, opacity: 0.8, depthWrite: false });
                const fBottom = new THREE.Mesh(labelGeom, fMat);
                fBottom.rotation.x = -Math.PI / 2;
                fBottom.position.set((i - 3.5) * SQUARE_SIZE, 0.062, labelEdge);
                this.boardGroup.add(fBottom);

                const fTop = new THREE.Mesh(labelGeom, fMat);
                fTop.rotation.x = -Math.PI / 2;
                fTop.rotation.z = Math.PI;
                fTop.position.set((i - 3.5) * SQUARE_SIZE, 0.062, -labelEdge);
                this.boardGroup.add(fTop);

                const rTex = createCoordLabelTexture(String(8 - i), '#ddd4c2');
                const rMat = new THREE.MeshBasicMaterial({ map: rTex, transparent: true, opacity: 0.8, depthWrite: false });
                const rLeft = new THREE.Mesh(labelGeom, rMat);
                rLeft.rotation.x = -Math.PI / 2;
                rLeft.position.set(-labelEdge, 0.062, (i - 3.5) * SQUARE_SIZE);
                this.boardGroup.add(rLeft);

                const rRight = new THREE.Mesh(labelGeom, rMat);
                rRight.rotation.x = -Math.PI / 2;
                rRight.rotation.z = Math.PI;
                rRight.position.set(labelEdge, 0.062, (i - 3.5) * SQUARE_SIZE);
                this.boardGroup.add(rRight);

                this.coordLabels.push(fMat, rMat);
            }
        }

        _buildHighlightMeshes() {
            this.highlightsGroup = new THREE.Group();
            this.scene.add(this.highlightsGroup);

            const hoverGeom = new THREE.RingGeometry(0.23, 0.285, 4);
            hoverGeom.rotateZ(Math.PI / 4);
            hoverGeom.rotateX(-Math.PI / 2);
            this.hoverMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false });
            this.hoverMesh = new THREE.Mesh(hoverGeom, this.hoverMat);
            this.hoverMesh.position.y = BOARD_TOP_Y + 0.006;
            this.hoverMesh.visible = false;
            this.highlightsGroup.add(this.hoverMesh);

            const padGeom = new THREE.PlaneGeometry(SQUARE_SIZE * 0.92, SQUARE_SIZE * 0.92);
            padGeom.rotateX(-Math.PI / 2);
            this.selectedMat = new THREE.MeshBasicMaterial({ color: 0xe4572e, transparent: true, opacity: 0.42, depthWrite: false });
            this.selectedMesh = new THREE.Mesh(padGeom, this.selectedMat);
            this.selectedMesh.position.y = BOARD_TOP_Y + 0.005;
            this.selectedMesh.visible = false;
            this.highlightsGroup.add(this.selectedMesh);

            this.lastFromMat = new THREE.MeshBasicMaterial({ color: 0xf4b942, transparent: true, opacity: 0.34, depthWrite: false });
            this.lastToMat = new THREE.MeshBasicMaterial({ color: 0xe4572e, transparent: true, opacity: 0.38, depthWrite: false });
            this.lastFromMesh = new THREE.Mesh(padGeom, this.lastFromMat);
            this.lastFromMesh.position.y = BOARD_TOP_Y + 0.003;
            this.lastFromMesh.visible = false;
            this.highlightsGroup.add(this.lastFromMesh);

            this.lastToMesh = new THREE.Mesh(padGeom, this.lastToMat);
            this.lastToMesh.position.y = BOARD_TOP_Y + 0.003;
            this.lastToMesh.visible = false;
            this.highlightsGroup.add(this.lastToMesh);

            const ringGeom = new THREE.RingGeometry(0.195, 0.27, 32);
            ringGeom.rotateX(-Math.PI / 2);
            this.hintMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.85, depthWrite: false });
            this.hintFromMesh = new THREE.Mesh(ringGeom, this.hintMat);
            this.hintFromMesh.position.y = BOARD_TOP_Y + 0.009;
            this.hintFromMesh.visible = false;
            this.highlightsGroup.add(this.hintFromMesh);

            this.hintToMesh = new THREE.Mesh(ringGeom, this.hintMat);
            this.hintToMesh.position.y = BOARD_TOP_Y + 0.009;
            this.hintToMesh.visible = false;
            this.highlightsGroup.add(this.hintToMesh);

            this.checkMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.72, depthWrite: false });
            this.checkMesh = new THREE.Mesh(padGeom, this.checkMat);
            this.checkMesh.position.y = BOARD_TOP_Y + 0.007;
            this.checkMesh.visible = false;
            this.highlightsGroup.add(this.checkMesh);

            this.validMovesGroup = new THREE.Group();
            this.highlightsGroup.add(this.validMovesGroup);
            this.moveDotGeom = new THREE.CylinderGeometry(0.088, 0.088, 0.022, 20);
            this.moveDotMat = new THREE.MeshBasicMaterial({ color: 0xe4572e, transparent: true, opacity: 0.84 });
            this.captureRingGeom = new THREE.RingGeometry(0.21, 0.275, 28);
            this.captureRingGeom.rotateX(-Math.PI / 2);
            this.captureRingMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.88, depthWrite: false });
        }

        // --- Theme Sync ---
        applyTheme() {
            const cs = getComputedStyle(document.body);
            const rootCs = getComputedStyle(document.documentElement);
            const lightStr = (cs.getPropertyValue('--board-light') || rootCs.getPropertyValue('--board-light') || '#e6dac4').trim();
            const darkStr = (cs.getPropertyValue('--board-dark') || rootCs.getPropertyValue('--board-dark') || '#5c402c').trim();
            const accentStr = (cs.getPropertyValue('--accent') || '#e4572e').trim();

            const lightCol = parseCssColor(lightStr, 0xe6dac4);
            const darkCol = parseCssColor(darkStr, 0x5c402c);
            const accentCol = parseCssColor(accentStr, 0xe4572e);

            // Warm slightly toward natural wood tones while respecting user's palette
            const lHex = '#' + lightCol.clone().lerp(new THREE.Color(0xefe2ca), 0.35).getHexString();
            const dHex = '#' + darkCol.clone().lerp(new THREE.Color(0x523724), 0.35).getHexString();
            const lGrain = '#' + lightCol.clone().multiplyScalar(0.75).getHexString();
            const dGrain = '#' + darkCol.clone().multiplyScalar(0.68).getHexString();

            if (this.lightTileMat.map) this.lightTileMat.map.dispose();
            if (this.lightTileMat.bumpMap) this.lightTileMat.bumpMap.dispose();
            if (this.darkTileMat.map) this.darkTileMat.map.dispose();
            if (this.darkTileMat.bumpMap) this.darkTileMat.bumpMap.dispose();

            const lp = createWoodPBR(lHex, lGrain, 1, 1, 1);
            const dp = createWoodPBR(dHex, dGrain, 2, 1, 1);
            this.lightTileMat.map = lp.map;
            this.lightTileMat.bumpMap = lp.bumpMap;
            this.lightTileMat.bumpScale = 0.012;
            this.darkTileMat.map = dp.map;
            this.darkTileMat.bumpMap = dp.bumpMap;
            this.darkTileMat.bumpScale = 0.014;
            this.lightTileMat.needsUpdate = true;
            this.darkTileMat.needsUpdate = true;

            this.trimMat.color.copy(accentCol).lerp(new THREE.Color(0xd4a44a), 0.45);
            this.selectedMat.color.copy(accentCol);
            this.lastToMat.color.copy(accentCol);
            this.moveDotMat.color.copy(accentCol);
        }

        _observeTheme() {
            this.themeObserver = new MutationObserver(() => this.applyTheme());
            this.themeObserver.observe(document.body, {
                attributes: true,
                attributeFilter: ['data-bg', 'data-accent', 'style', 'class']
            });
            this.themeObserver.observe(document.documentElement, {
                attributes: true,
                attributeFilter: ['data-bg', 'data-accent', 'style']
            });
        }

        // --- Public API ---
        setActive(isActive) {
            this.active = Boolean(isActive);
            if (this.active) {
                this.resize();
                if (!this.rafId) {
                    this.clock.getDelta();
                    this._loop();
                }
            } else {
                if (this.rafId) {
                    cancelAnimationFrame(this.rafId);
                    this.rafId = null;
                }
                if (this.animations.length > 0) {
                    const pending = this.animations.splice(0, this.animations.length);
                    for (let i = 0; i < pending.length; i++) {
                        if (pending[i].onComplete) pending[i].onComplete();
                    }
                }
            }
        }

        getMatched2DRadius(gridPx) {
            const vh = Math.max(1, this.container.clientHeight || window.innerHeight);
            const vw = Math.max(1, this.container.clientWidth || window.innerWidth);
            const gp = Math.max(120, gridPx || Math.min(vh * 0.80, vw * 0.78, 740) * 0.889);
            const halfTan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
            const boardGridWorld = 8 * SQUARE_SIZE;
            const distToSurface = (boardGridWorld * vh) / (2 * halfTan * gp);
            return distToSurface - (this.camTarget.y - BOARD_TOP_Y);
        }

        _renderOnce() {
            if (!this.renderer || !this.scene || !this.camera) return;
            if (this.dofEnabled && this.dofSupported && this.dofTarget && this.dofMat) {
                const focusDist = this.camera.position.distanceTo(this.camTarget);
                this.dofMat.uniforms.uFocusDistance.value = focusDist;
                this.dofMat.uniforms.uFocusRange.value = 1.05 + 2.15 * Math.sin(this.phi);

                this.renderer.setRenderTarget(this.dofTarget);
                this.renderer.render(this.scene, this.camera);
                this.renderer.setRenderTarget(null);
                this.renderer.render(this.dofScene, this.dofCamera);
            } else {
                this.renderer.render(this.scene, this.camera);
            }
        }

        snapTo2D(boardPx) {
            this.camTransition = null;
            this.interactive = false;
            this.topDown = false;
            this.setActive(false);
            this.resize();
            this.theta = this.targetTheta = this.flipped ? Math.PI : 0;
            this.phi = this.targetPhi = 0.002;
            this.radius = this.targetRadius = this.getMatched2DRadius(boardPx);
            this.hoverMesh.visible = false;
            this._updateCameraImmediate();
            this._renderOnce();
        }

        transitionTo2D(boardPx, opts) {
            opts = opts || {};
            this.interactive = false;
            this.topDown = false;
            this.hoverMesh.visible = false;
            this.setActive(true);
            const toTheta = this.flipped ? Math.PI : 0;
            const toRadius = this.getMatched2DRadius(boardPx);
            let dTheta = toTheta - this.theta;
            while (dTheta > Math.PI) dTheta -= Math.PI * 2;
            while (dTheta < -Math.PI) dTheta += Math.PI * 2;

            this.camTransition = {
                fromTheta: this.theta,
                deltaTheta: dTheta,
                fromPhi: this.phi,
                toPhi: 0.002,
                fromRadius: this.radius,
                toRadius,
                elapsed: 0,
                duration: 0.48,
                midAt: 0.68,
                midFired: false,
                onMid: opts.onReveal2D,
                onDone: () => {
                    this.setActive(false);
                    this._renderOnce();
                    if (opts.onDone) opts.onDone();
                }
            };
        }

        transitionTo3D(boardPx, opts) {
            opts = opts || {};
            this.topDown = false;
            this.interactive = true;
            this.resize();
            const baseTheta = this.flipped ? Math.PI : 0;
            const startRadius = this.getMatched2DRadius(boardPx);
            if (!this.active) {
                this.theta = baseTheta;
                this.phi = 0.002;
                this.radius = startRadius;
                this._updateCameraImmediate();
                this._renderOnce();
            }
            if (opts.onHide2D) opts.onHide2D();
            this.setActive(true);
            let dTheta = baseTheta - this.theta;
            while (dTheta > Math.PI) dTheta -= Math.PI * 2;
            while (dTheta < -Math.PI) dTheta += Math.PI * 2;

            const targetR = this.getDefaultRadius(false);
            this.targetTheta = baseTheta;
            this.targetPhi = 0.90;
            this.targetRadius = targetR;

            this.camTransition = {
                fromTheta: this.theta,
                deltaTheta: dTheta,
                fromPhi: this.phi,
                toPhi: 0.90,
                fromRadius: this.radius,
                toRadius: targetR,
                elapsed: 0,
                duration: 0.52,
                midAt: 1.0,
                midFired: true,
                onDone: opts.onDone
            };
        }

        setFlipped(flipped) {
            this.flipped = Boolean(flipped);
            this.targetTheta = this.flipped ? Math.PI : 0;
        }

        _applyInitialFraming() {
            const r = this.getDefaultRadius(false);
            this.radius = this.targetRadius = r;
            this._lastAspect = this.camera ? this.camera.aspect : 1;
            this._updateCameraImmediate();
        }

        getDefaultRadius(isTopDown) {
            const aspect = (this.camera && this.camera.aspect > 0) ? this.camera.aspect : 1;
            const halfTanV = Math.tan(THREE.MathUtils.degToRad((this.camera ? this.camera.fov : 42) * 0.5));
            const halfTanH = Math.max(0.08, halfTanV * aspect);
            // Fit full walnut board + subtle tabletop breathing room horizontally on portrait phones
            const fitWidth = isTopDown ? 6.2 : 6.7;
            const rForWidth = fitWidth / (2 * halfTanH);
            const baseR = isTopDown ? 8.1 : 7.4;
            return Math.max(baseR, rForWidth);
        }

        getZoomBounds() {
            const defR = this.getDefaultRadius(false);
            return {
                min: Math.max(4.2, defR * 0.52),
                max: Math.max(16.5, defR * 1.55)
            };
        }

        setViewOffsetY(offsetPx) {
            this.viewOffsetY = Number.isFinite(offsetPx) ? offsetPx : 0;
            this._applyCameraProjection();
        }

        _applyCameraProjection() {
            if (!this.container || !this.camera) return;
            const w = Math.max(1, this.container.clientWidth);
            const h = Math.max(1, this.container.clientHeight);
            this.camera.aspect = w / h;
            if (Math.abs(this.viewOffsetY) > 1) {
                this.camera.setViewOffset(w, h, 0, this.viewOffsetY, w, h);
            } else {
                this.camera.clearViewOffset();
                this.camera.updateProjectionMatrix();
            }
        }

        resetCamera() {
            this.topDown = false;
            this.targetTheta = this.flipped ? Math.PI : 0;
            this.targetPhi = 0.90;
            this.targetRadius = this.getDefaultRadius(false);
        }

        toggleTopDown() {
            this.topDown = !this.topDown;
            this.targetPhi = this.topDown ? 0.08 : 0.90;
            this.targetRadius = this.getDefaultRadius(this.topDown);
            return this.topDown;
        }

        resize(viewOffsetY) {
            if (!this.container || !this.renderer) return;
            if (typeof viewOffsetY === 'number' && Number.isFinite(viewOffsetY)) {
                this.viewOffsetY = viewOffsetY;
            }
            const w = Math.max(1, this.container.clientWidth);
            const h = Math.max(1, this.container.clientHeight);
            const prevAspect = this._lastAspect || (w / h);
            const newAspect = w / h;
            this._applyCameraProjection();
            this.renderer.setSize(w, h);

            // Re-frame gracefully if aspect ratio changed significantly (e.g., phone rotation)
            if (Math.abs(newAspect - prevAspect) > 0.08 && !this.camTransition) {
                const bounds = this.getZoomBounds();
                const ideal = this.getDefaultRadius(this.topDown);
                if (this.targetRadius < bounds.min || this.targetRadius > bounds.max ||
                    (prevAspect >= 1 && newAspect < 1) || (prevAspect < 1 && newAspect >= 1)) {
                    this.targetRadius = ideal;
                }
            }
            this._lastAspect = newAspect;

            if (this.dofTarget && this.dofMat) {
                const dpr = this.renderer.getPixelRatio();
                const rtW = Math.max(1, Math.floor(w * dpr));
                const rtH = Math.max(1, Math.floor(h * dpr));
                this.dofTarget.setSize(rtW, rtH);
                this.dofMat.uniforms.uResolution.value.set(rtW, rtH);
                this.dofMat.uniforms.uMaxBlur.value = Math.max(8, Math.min(22, Math.min(rtW, rtH) * 0.0155));
            }
        }

        syncState(state) {
            this.state = {
                board: state.board,
                selectedSquare: state.selectedSquare,
                validMoves: state.validMoves || [],
                lastMove: state.lastMove,
                hintMove: state.hintMove,
                whiteInCheck: Boolean(state.whiteInCheck),
                blackInCheck: Boolean(state.blackInCheck)
            };
            this._rebuildPieces();
            this._updateHighlights();
        }

        _createPieceMesh(code, r, c) {
            const isWhite = code === code.toUpperCase();
            const type = code.toLowerCase();
            const template = this.pieceTemplates[type];
            if (!template) return null;

            const mesh = clonePieceTemplate(template, isWhite ? this.whitePieceMat : this.blackPieceMat);
            mesh.scale.setScalar(PIECE_SCALE);
            if (type === 'n' && !isWhite) mesh.rotation.y = Math.PI;
            const pos = rcToWorld(r, c);
            mesh.position.set(pos.x, BOARD_TOP_Y, pos.z);
            mesh.userData = { isPiece: true, code, r, c };
            return mesh;
        }

        _rebuildPieces() {
            if (!this.state.board) return;
            while (this.piecesGroup.children.length > 0) {
                this.piecesGroup.remove(this.piecesGroup.children[0]);
            }
            this.pieceMeshes.clear();

            for (let r = 0; r < 8; r++) {
                for (let c = 0; c < 8; c++) {
                    const code = this.state.board[r][c];
                    if (code === '.') continue;
                    const mesh = this._createPieceMesh(code, r, c);
                    if (mesh) {
                        this.piecesGroup.add(mesh);
                        this.pieceMeshes.set(`${r},${c}`, mesh);
                    }
                }
            }
        }

        _updateHighlights() {
            const { selectedSquare, validMoves, lastMove, hintMove, board, whiteInCheck, blackInCheck } = this.state;

            if (selectedSquare) {
                const pos = rcToWorld(selectedSquare.r, selectedSquare.c);
                this.selectedMesh.position.set(pos.x, BOARD_TOP_Y + 0.006, pos.z);
                this.selectedMesh.visible = true;
            } else {
                this.selectedMesh.visible = false;
            }

            if (lastMove) {
                const f = rcToWorld(lastMove.fromR, lastMove.fromC);
                const t = rcToWorld(lastMove.toR, lastMove.toC);
                this.lastFromMesh.position.set(f.x, BOARD_TOP_Y + 0.004, f.z);
                this.lastToMesh.position.set(t.x, BOARD_TOP_Y + 0.004, t.z);
                this.lastFromMesh.visible = true;
                this.lastToMesh.visible = true;
            } else {
                this.lastFromMesh.visible = false;
                this.lastToMesh.visible = false;
            }

            if (hintMove) {
                const f = rcToWorld(hintMove.fromR, hintMove.fromC);
                const t = rcToWorld(hintMove.toR, hintMove.toC);
                this.hintFromMesh.position.set(f.x, BOARD_TOP_Y + 0.012, f.z);
                this.hintToMesh.position.set(t.x, BOARD_TOP_Y + 0.012, t.z);
                this.hintFromMesh.visible = true;
                this.hintToMesh.visible = true;
            } else {
                this.hintFromMesh.visible = false;
                this.hintToMesh.visible = false;
            }

            let checkPos = null;
            if (board && (whiteInCheck || blackInCheck)) {
                const targetKing = whiteInCheck ? 'K' : 'k';
                for (let r = 0; r < 8; r++) {
                    for (let c = 0; c < 8; c++) {
                        if (board[r][c] === targetKing) {
                            checkPos = rcToWorld(r, c);
                            break;
                        }
                    }
                    if (checkPos) break;
                }
            }
            if (checkPos) {
                this.checkMesh.position.set(checkPos.x, BOARD_TOP_Y + 0.009, checkPos.z);
                this.checkMesh.visible = true;
            } else {
                this.checkMesh.visible = false;
            }

            while (this.validMovesGroup.children.length > 0) {
                this.validMovesGroup.remove(this.validMovesGroup.children[0]);
            }
            if (validMoves && validMoves.length > 0 && board) {
                for (const mv of validMoves) {
                    const pos = rcToWorld(mv.r, mv.c);
                    if (board[mv.r][mv.c] !== '.') {
                        const ring = new THREE.Mesh(this.captureRingGeom, this.captureRingMat);
                        ring.position.set(pos.x, BOARD_TOP_Y + 0.012, pos.z);
                        ring.userData = { isMoveMarker: true, r: mv.r, c: mv.c };
                        this.validMovesGroup.add(ring);
                    } else {
                        const dot = new THREE.Mesh(this.moveDotGeom, this.moveDotMat);
                        dot.position.set(pos.x, BOARD_TOP_Y + 0.02, pos.z);
                        dot.userData = { isMoveMarker: true, r: mv.r, c: mv.c };
                        this.validMovesGroup.add(dot);
                    }
                }
            }
        }

        animateMove(fromR, fromC, toR, toC, opts, onComplete) {
            const mesh = this.pieceMeshes.get(`${fromR},${fromC}`);
            if (!mesh || !this.active) {
                if (onComplete) onComplete();
                return;
            }

            const pieceCode = mesh.userData.code || '';
            const isKnight = pieceCode.toLowerCase() === 'n';
            const startPos = mesh.position.clone();
            const endWorld = rcToWorld(toR, toC);
            const endPos = new THREE.Vector3(endWorld.x, BOARD_TOP_Y, endWorld.z);

            let rookAnim = null;
            if (pieceCode.toLowerCase() === 'k' && Math.abs(toC - fromC) === 2) {
                const rookFromC = toC === 6 ? 7 : 0;
                const rookToC = toC === 6 ? 5 : 3;
                const rookMesh = this.pieceMeshes.get(`${fromR},${rookFromC}`);
                if (rookMesh) {
                    const rEnd = rcToWorld(fromR, rookToC);
                    rookAnim = {
                        mesh: rookMesh,
                        start: rookMesh.position.clone(),
                        end: new THREE.Vector3(rEnd.x, BOARD_TOP_Y, rEnd.z)
                    };
                }
            }

            let capturedMesh = this.pieceMeshes.get(`${toR},${toC}`);
            if (!capturedMesh && pieceCode.toLowerCase() === 'p' && toC !== fromC) {
                capturedMesh = this.pieceMeshes.get(`${fromR},${toC}`);
            }

            this.animations.push({
                mesh,
                startPos,
                endPos,
                arcHeight: isKnight ? 0.62 : 0.19,
                rookAnim,
                capturedMesh,
                elapsed: 0,
                duration: isKnight ? 0.30 : 0.24,
                burstSpawned: false,
                onComplete
            });
        }

        spawnCaptureBurst(r, c, colorHex) {
            if (!this.active) return;
            const pos = rcToWorld(r, c);
            const geom = new THREE.BoxGeometry(0.055, 0.055, 0.055);
            const col = colorHex || 0xef4444;
            for (let i = 0; i < 14; i++) {
                const mat = new THREE.MeshStandardMaterial({
                    color: i % 2 === 0 ? col : 0xf4b942,
                    roughness: 0.35,
                    metalness: 0.2,
                    transparent: true,
                    opacity: 1
                });
                const p = new THREE.Mesh(geom, mat);
                p.position.set(pos.x, BOARD_TOP_Y + 0.24, pos.z);
                const angle = (Math.PI * 2 * i) / 14 + (Math.random() - 0.5) * 0.35;
                const speed = 1.0 + Math.random() * 1.25;
                this.fxGroup.add(p);
                this.particles.push({
                    mesh: p,
                    vx: Math.cos(angle) * speed,
                    vy: 1.7 + Math.random() * 1.3,
                    vz: Math.sin(angle) * speed,
                    life: 0,
                    maxLife: 0.55 + Math.random() * 0.2
                });
            }
        }

        _updateCameraImmediate() {
            const sinPhi = Math.sin(this.phi);
            this.camera.position.set(
                this.camTarget.x + this.radius * sinPhi * Math.sin(this.theta),
                this.camTarget.y + this.radius * Math.cos(this.phi),
                this.camTarget.z + this.radius * sinPhi * Math.cos(this.theta)
            );
            this.camera.lookAt(this.camTarget);
        }

        _pickSquareFromClient(clientX, clientY) {
            const rect = this.canvas.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0) return null;
            this.pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
            this.pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
            this.raycaster.setFromCamera(this.pointerNDC, this.camera);

            // Check valid move markers first (makes clicking empty legal destinations like castling squares effortless)
            if (this.validMovesGroup.children.length > 0) {
                const markerHits = this.raycaster.intersectObjects(this.validMovesGroup.children, false);
                if (markerHits.length > 0) {
                    const md = markerHits[0].object.userData;
                    if (md && md.isMoveMarker) return { r: md.r, c: md.c };
                }
            }

            // Compare closest piece hit vs closest tile hit by camera distance so pieces behind an empty square never steal clicks
            const pieceHits = this.raycaster.intersectObjects(this.piecesGroup.children, true);
            let bestPiece = null;
            if (pieceHits.length > 0) {
                let obj = pieceHits[0].object;
                while (obj && !obj.userData.isPiece) obj = obj.parent;
                if (obj && obj.userData.isPiece) {
                    bestPiece = { r: obj.userData.r, c: obj.userData.c, dist: pieceHits[0].distance };
                }
            }

            const tileMeshes = [];
            for (let r = 0; r < 8; r++) {
                for (let c = 0; c < 8; c++) tileMeshes.push(this.tiles[r][c]);
            }
            const tileHits = this.raycaster.intersectObjects(tileMeshes, false);
            let bestTile = null;
            if (tileHits.length > 0) {
                const ud = tileHits[0].object.userData;
                bestTile = { r: ud.r, c: ud.c, dist: tileHits[0].distance };
            }

            if (bestPiece && bestTile) {
                return bestPiece.dist <= bestTile.dist ? { r: bestPiece.r, c: bestPiece.c } : { r: bestTile.r, c: bestTile.c };
            }
            if (bestPiece) return { r: bestPiece.r, c: bestPiece.c };
            if (bestTile) return { r: bestTile.r, c: bestTile.c };
            return null;
        }

        _bindEvents() {
            const el = this.canvas;

            this._onPointerDown = (e) => {
                if (!this.active || !this.interactive) return;
                if (e.button !== undefined && e.button !== 0 && e.button !== 2) return;
                this.camTransition = null;
                this.isDragging = true;
                this.pointerMoved = false;
                this.downX = this.lastX = e.clientX;
                this.downY = this.lastY = e.clientY;
                el.setPointerCapture && el.setPointerCapture(e.pointerId);
            };

            this._onPointerMove = (e) => {
                if (!this.active || !this.interactive) return;
                if (this.isDragging) {
                    const dx = e.clientX - this.lastX;
                    const dy = e.clientY - this.lastY;
                    this.lastX = e.clientX;
                    this.lastY = e.clientY;

                    if (Math.hypot(e.clientX - this.downX, e.clientY - this.downY) > 5) {
                        this.pointerMoved = true;
                    }
                    if (this.pointerMoved) {
                        this.topDown = false;
                        this.targetTheta -= dx * 0.0085;
                        this.targetPhi = Math.max(0.12, Math.min(1.36, this.targetPhi - dy * 0.0075));
                        this.hoverMesh.visible = false;
                    }
                    return;
                }

                const hit = this._pickSquareFromClient(e.clientX, e.clientY);
                if (hit) {
                    const pos = rcToWorld(hit.r, hit.c);
                    this.hoverMesh.position.set(pos.x, BOARD_TOP_Y + 0.008, pos.z);
                    this.hoverMesh.visible = true;
                    el.style.cursor = 'pointer';
                } else {
                    this.hoverMesh.visible = false;
                    el.style.cursor = 'grab';
                }
            };

            this._onPointerUp = (e) => {
                if (!this.isDragging) return;
                this.isDragging = false;
                el.releasePointerCapture && el.releasePointerCapture(e.pointerId);

                if (!this.pointerMoved && (e.button === undefined || e.button === 0)) {
                    const hit = this._pickSquareFromClient(e.clientX, e.clientY);
                    if (hit && typeof this.callbacks.onSquareClick === 'function') {
                        this.callbacks.onSquareClick(hit.r, hit.c);
                    }
                }
            };

            this._onWheel = (e) => {
                if (!this.active || !this.interactive) return;
                e.preventDefault();
                this.camTransition = null;
                const bounds = this.getZoomBounds();
                this.targetRadius = Math.max(bounds.min, Math.min(bounds.max, this.targetRadius + e.deltaY * 0.008));
            };

            this._onContextMenu = (e) => e.preventDefault();

            this._onTouchStart = (e) => {
                if (!this.active || !this.interactive) return;
                if (e.touches.length === 2) {
                    this.isDragging = false;
                    this.pinchDist = Math.hypot(
                        e.touches[0].clientX - e.touches[1].clientX,
                        e.touches[0].clientY - e.touches[1].clientY
                    );
                }
            };
            this._onTouchMove = (e) => {
                if (!this.active || !this.interactive) return;
                if (e.touches.length === 2) {
                    e.preventDefault();
                    const d = Math.hypot(
                        e.touches[0].clientX - e.touches[1].clientX,
                        e.touches[0].clientY - e.touches[1].clientY
                    );
                    if (this.pinchDist > 0) {
                        const bounds = this.getZoomBounds();
                        this.targetRadius = Math.max(bounds.min, Math.min(bounds.max, this.targetRadius + (this.pinchDist - d) * 0.025));
                    }
                    this.pinchDist = d;
                }
            };

            this._onPointerCancel = () => {
                this.isDragging = false;
            };

            el.addEventListener('pointerdown', this._onPointerDown);
            window.addEventListener('pointermove', this._onPointerMove);
            window.addEventListener('pointerup', this._onPointerUp);
            window.addEventListener('pointercancel', this._onPointerCancel);
            el.addEventListener('wheel', this._onWheel, { passive: false });
            el.addEventListener('contextmenu', this._onContextMenu);
            el.addEventListener('touchstart', this._onTouchStart, { passive: true });
            el.addEventListener('touchmove', this._onTouchMove, { passive: false });

            this._resizeObserver = new ResizeObserver(() => {
                if (this.active) this.resize();
            });
            this._resizeObserver.observe(this.container);
        }

        _loop() {
            if (!this.active || this.disposed) return;
            this.rafId = requestAnimationFrame(() => this._loop());

            const dt = Math.min(this.clock.getDelta(), 0.05);
            const t = this.clock.elapsedTime;

            // Smooth camera transition (2D <-> 3D swoop) or interactive orbit damping
            if (this.camTransition) {
                const tr = this.camTransition;
                tr.elapsed += dt;
                const rawP = Math.min(1, tr.elapsed / tr.duration);
                const ease = rawP < 0.5 ? 4 * rawP * rawP * rawP : 1 - Math.pow(-2 * rawP + 2, 3) / 2;
                this.theta = tr.fromTheta + tr.deltaTheta * ease;
                this.phi = tr.fromPhi + (tr.toPhi - tr.fromPhi) * ease;
                this.radius = tr.fromRadius + (tr.toRadius - tr.fromRadius) * ease;
                this.targetTheta = this.theta;
                this.targetPhi = this.phi;
                this.targetRadius = this.radius;
                if (!tr.midFired && rawP >= tr.midAt) {
                    tr.midFired = true;
                    if (tr.onMid) tr.onMid();
                }
                this._updateCameraImmediate();
                if (rawP >= 1) {
                    const done = tr.onDone;
                    this.camTransition = null;
                    this._renderOnce();
                    if (done) done();
                    return;
                }
            } else {
                let dTheta = this.targetTheta - this.theta;
                while (dTheta > Math.PI) dTheta -= Math.PI * 2;
                while (dTheta < -Math.PI) dTheta += Math.PI * 2;
                const lerpFactor = Math.min(1, dt * 10);
                this.theta += dTheta * lerpFactor;
                this.phi += (this.targetPhi - this.phi) * lerpFactor;
                this.radius += (this.targetRadius - this.radius) * lerpFactor;
                this._updateCameraImmediate();
            }

            // Update GLSL shader timers (drifting clouds, pond ripples, swaying meadow grass)
            if (this.skyMat) this.skyMat.uniforms.uTime.value = t;
            if (this.pondMat) this.pondMat.uniforms.uTime.value = t;
            if (this.grassMat) this.grassMat.uniforms.uTime.value = t;

            // Ambient nature motion
            if (this.pollenSystem) {
                this.pollenSystem.rotation.y = t * 0.018;
                this.pollenSystem.position.y = Math.sin(t * 0.4) * 0.22;
            }
            for (let i = 0; i < this.steamWisps.length; i++) {
                const sw = this.steamWisps[i];
                const cycle = (t * 0.52 + sw.phase) % 1.0;
                sw.mesh.position.y = 0.14 + cycle * 0.65;
                sw.mesh.position.x = sw.baseX + Math.sin(t * 1.8 + sw.phase) * 0.05;
                sw.mesh.scale.setScalar(0.55 + cycle * 1.0);
                sw.mesh.material.opacity = Math.sin(cycle * Math.PI) * 0.22;
            }
            for (let i = 0; i < this.butterflies.length; i++) {
                const bf = this.butterflies[i];
                const ang = t * bf.speed + bf.phase;
                const nx = bf.cx + Math.cos(ang) * bf.rx;
                const nz = bf.cz + Math.sin(ang * 2) * bf.rz * 0.5;
                const ny = -0.6 + Math.sin(t * 2.1 + bf.phase) * 0.45;
                bf.group.rotation.y = Math.atan2(nx - bf.group.position.x, nz - bf.group.position.z);
                bf.group.position.set(nx, ny, nz);
                const flap = Math.sin(t * 15 + bf.phase) * 0.85;
                bf.leftW.rotation.y = flap;
                bf.rightW.rotation.y = -flap;
            }

            // Selected piece float
            const sel = this.state.selectedSquare;
            this.pieceMeshes.forEach((mesh, key) => {
                const isAnim = this.animations.some(a => a.mesh === mesh || (a.rookAnim && a.rookAnim.mesh === mesh));
                if (isAnim) return;
                const isSel = sel && key === `${sel.r},${sel.c}`;
                const targetY = isSel ? BOARD_TOP_Y + 0.13 + Math.sin(t * 5.0) * 0.03 : BOARD_TOP_Y;
                mesh.position.y += (targetY - mesh.position.y) * Math.min(1, dt * 14);
            });

            if (this.checkMesh.visible) {
                this.checkMat.opacity = 0.45 + 0.35 * (0.5 + 0.5 * Math.sin(t * 6.5));
            }
            if (this.hintFromMesh.visible) {
                this.hintMat.opacity = 0.55 + 0.4 * (0.5 + 0.5 * Math.sin(t * 5.0));
            }

            // Step piece move animations
            for (let i = this.animations.length - 1; i >= 0; i--) {
                const a = this.animations[i];
                a.elapsed += dt;
                const rawP = Math.min(1, a.elapsed / a.duration);
                const p = rawP < 0.5 ? 4 * rawP * rawP * rawP : 1 - Math.pow(-2 * rawP + 2, 3) / 2;

                a.mesh.position.lerpVectors(a.startPos, a.endPos, p);
                a.mesh.position.y += Math.sin(rawP * Math.PI) * a.arcHeight;

                if (a.rookAnim) {
                    a.rookAnim.mesh.position.lerpVectors(a.rookAnim.start, a.rookAnim.end, p);
                    a.rookAnim.mesh.position.y += Math.sin(rawP * Math.PI) * 0.16;
                }

                if (a.capturedMesh && rawP > 0.55) {
                    const fade = Math.max(0, 1 - (rawP - 0.55) / 0.45);
                    a.capturedMesh.scale.setScalar(PIECE_SCALE * fade);
                    a.capturedMesh.position.y = BOARD_TOP_Y + (1 - fade) * 0.35;
                    if (!a.burstSpawned) {
                        a.burstSpawned = true;
                        this.spawnCaptureBurst(a.capturedMesh.userData.r, a.capturedMesh.userData.c, 0xef4444);
                    }
                }

                if (rawP >= 1) {
                    this.animations.splice(i, 1);
                    if (a.onComplete) a.onComplete();
                }
            }

            // Step 3D capture particles
            for (let i = this.particles.length - 1; i >= 0; i--) {
                const pt = this.particles[i];
                pt.life += dt;
                pt.vy -= 9.5 * dt;
                pt.mesh.position.x += pt.vx * dt;
                pt.mesh.position.y += pt.vy * dt;
                pt.mesh.position.z += pt.vz * dt;
                pt.mesh.rotation.x += 6 * dt;
                pt.mesh.rotation.y += 5 * dt;
                const rem = Math.max(0, 1 - pt.life / pt.maxLife);
                pt.mesh.material.opacity = rem;
                pt.mesh.scale.setScalar(0.3 + rem * 0.7);
                if (pt.life >= pt.maxLife || pt.mesh.position.y < -0.5) {
                    this.fxGroup.remove(pt.mesh);
                    pt.mesh.material.dispose();
                    this.particles.splice(i, 1);
                }
            }

            this._renderOnce();
        }
    }

    global.Chess3D = {
        instance: null,
        isSupported() {
            if (typeof global.THREE === 'undefined') return false;
            try {
                const c = document.createElement('canvas');
                return Boolean(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
            } catch (e) {
                return false;
            }
        },
        init(container, callbacks) {
            if (!this.isSupported() || !container) return null;
            if (!this.instance) {
                this.instance = new Chess3DView(container, callbacks);
            }
            return this.instance;
        }
    };
})(window);
