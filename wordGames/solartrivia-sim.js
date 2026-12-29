/* ==========================================================================
 * Solar Trivia — Interactive 3D Solar System Simulation Engine
 * Exposes: window.SolarTriviaSim = { create(containerEl, opts) }
 * Uses Three.js r147 UMD global (`window.THREE`) with a complete high-craft
 * 2D Canvas fallback if WebGL or Three.js is unavailable.
 * ========================================================================== */
(function () {
  'use strict';

  const HEAT_COLORS = {
    win: '#10b981',
    same_system: '#38bdf8',
    close: '#facc15',
    warm: '#f97316',
    far: '#ef4444'
  };

  // Curated opening orbital angles (radians) for a balanced, cinematic 3/4 view
  // keeping all 8 planets + Ceres + Pluto cleanly inside the opening viewport.
  const INITIAL_ANGLES = {
    sun: 0,
    mercury: 0.12,
    venus: 2.85,
    earth: 0.92,
    moon: 1.05,
    mars: 3.25,
    ceres: 2.22,
    jupiter: 0.42,
    io: 0.55,
    europa: 2.75,
    ganymede: 4.65,
    saturn: 1.62,
    enceladus: 1.35,
    titan: 4.12,
    uranus: 4.18,
    neptune: 3.82,
    triton: 2.15,
    pluto: 4.48
  };

  // Ascending node offsets (radians) so inclined orbits feel genuinely 3D.
  const ASCENDING_NODES = {
    mercury: 0.84,
    venus: 1.34,
    earth: 0.0,
    moon: 2.18,
    mars: 0.86,
    ceres: 1.40,
    jupiter: 1.75,
    io: 0.25,
    europa: 1.1,
    ganymede: 2.4,
    saturn: 1.98,
    enceladus: 0.5,
    titan: 1.65,
    uranus: 1.29,
    neptune: 2.30,
    triton: 3.05,
    pluto: 1.92
  };

  // J2000.0 (2000-01-01 12:00:00 UTC) mean heliocentric/planetocentric elements
  // for approximate real-time solar system orientation.
  // L0: mean longitude at J2000 (deg), w: longitude of perihelion (deg),
  // e: orbital eccentricity, periodDays: sidereal orbital period in Earth days (negative = retrograde).
  const J2000_UTC_MS = Date.UTC(2000, 0, 1, 12, 0, 0);
  const MS_PER_DAY = 86400000;
  const EPHEMERIS_J2000 = {
    mercury:   { L0: 252.25, w: 77.46,  e: 0.2056, periodDays: 87.9691 },
    venus:     { L0: 181.98, w: 131.53, e: 0.0068, periodDays: 224.701 },
    earth:     { L0: 100.46, w: 102.94, e: 0.0167, periodDays: 365.25636 },
    moon:      { L0: 218.32, w: 83.35,  e: 0.0549, periodDays: 27.321661 },
    mars:      { L0: 355.45, w: 336.04, e: 0.0934, periodDays: 686.980 },
    ceres:     { L0: 153.94, w: 153.90, e: 0.0758, periodDays: 1681.63 },
    jupiter:   { L0: 34.40,  w: 14.75,  e: 0.0489, periodDays: 4332.589 },
    io:        { L0: 106.08, w: 0,      e: 0.0041, periodDays: 1.769138 },
    europa:    { L0: 175.73, w: 0,      e: 0.0090, periodDays: 3.551181 },
    ganymede:  { L0: 120.56, w: 0,      e: 0.0013, periodDays: 7.154553 },
    saturn:    { L0: 49.94,  w: 92.43,  e: 0.0565, periodDays: 10759.22 },
    enceladus: { L0: 200.30, w: 0,      e: 0.0047, periodDays: 1.370218 },
    titan:     { L0: 15.90,  w: 0,      e: 0.0288, periodDays: 15.945421 },
    uranus:    { L0: 313.23, w: 170.96, e: 0.0457, periodDays: 30688.5 },
    neptune:   { L0: 304.88, w: 44.97,  e: 0.0113, periodDays: 60195.0 },
    triton:    { L0: 142.00, w: 0,      e: 0.0000, periodDays: -5.876854 },
    pluto:     { L0: 238.93, w: 224.07, e: 0.2488, periodDays: 90560.0 }
  };

  function computeRealtimeAngle(body, nowMs) {
    const eph = EPHEMERIS_J2000[body.id];
    if (!eph || !eph.periodDays) return 0;
    const days = ((nowMs != null ? nowMs : Date.now()) - J2000_UTC_MS) / MS_PER_DAY;
    const meanLonDeg = eph.L0 + (days / eph.periodDays) * 360;
    const meanAnomRad = ((meanLonDeg - eph.w) * Math.PI) / 180;
    // First-order equation of center for elliptical orbits
    const eqCenterRad = 2 * eph.e * Math.sin(meanAnomRad) + 1.25 * eph.e * eph.e * Math.sin(2 * meanAnomRad);
    const trueLonRad = (meanLonDeg * Math.PI) / 180 + eqCenterRad;
    const node = ASCENDING_NODES[body.id] || 0;
    return trueLonRad - node;
  }

  function shortestAngleDelta(from, to) {
    const twoPi = Math.PI * 2;
    let d = (to - from) % twoPi;
    if (d > Math.PI) d -= twoPi;
    if (d < -Math.PI) d += twoPi;
    return d;
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  const STYLE_ID = 'solartrivia-sim-styles';

  function injectSimStyles() {
    if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = [
      '.st-sim-root{position:relative;width:100%;height:100%;overflow:hidden;background:#02050d;touch-action:none;user-select:none;-webkit-user-select:none;}',
      '.st-sim-canvas{display:block;width:100%;height:100%;outline:none;cursor:grab;}',
      '.st-sim-canvas.is-dragging{cursor:grabbing;}',
      '.st-sim-canvas.is-hovering{cursor:pointer;}',
      '.st-sim-labels{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:2;}',
      '.st-sim-label{position:absolute;left:0;top:0;transform:translate(-50%,-50%);display:inline-flex;align-items:center;gap:5px;padding:2px 7px 2px 5px;border-radius:999px;border:1px solid rgba(148,163,184,0.22);background:rgba(4,9,22,0.62);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);color:rgba(226,232,240,0.88);font-family:Inter,system-ui,-apple-system,sans-serif;font-size:10.5px;font-weight:600;letter-spacing:0.03em;line-height:1.2;white-space:nowrap;cursor:pointer;pointer-events:auto;transition:opacity 0.18s ease,border-color 0.18s ease,background-color 0.18s ease,box-shadow 0.18s ease,color 0.18s ease;text-shadow:0 1px 4px rgba(0,0,0,0.85);}',
      '.st-sim-label:hover,.st-sim-label:focus-visible{outline:none;background:rgba(10,20,42,0.92);border-color:rgba(56,189,248,0.72);color:#f8fafc;box-shadow:0 0 12px rgba(56,189,248,0.32);z-index:20;}',
      '.st-sim-label.is-moon{font-size:9.5px;padding:1.5px 6px 1.5px 4.5px;color:rgba(203,213,225,0.82);background:rgba(4,9,22,0.52);}',
      '.st-sim-label.is-sun{font-size:11px;color:#fef3c7;border-color:rgba(251,191,36,0.38);}',
      '.st-sim-label.is-focused{background:rgba(8,22,44,0.92);border-color:#38bdf8;color:#fff;box-shadow:0 0 14px rgba(56,189,248,0.38);z-index:25;}',
      '.st-sim-label.is-revealed{background:rgba(6,38,28,0.92);border-color:#10b981;color:#d1fae5;box-shadow:0 0 16px rgba(16,185,129,0.52);z-index:30;}',
      '.st-sim-label.is-hidden{opacity:0!important;pointer-events:none!important;}',
      '.st-sim-label-dot{width:6px;height:6px;border-radius:999px;flex:0 0 auto;box-shadow:0 0 5px currentColor;}',
      '.st-sim-label-heat{width:7px;height:7px;border-radius:999px;flex:0 0 auto;border:1px solid rgba(255,255,255,0.6);margin-left:1px;}'
    ].join('\n');
    document.head.appendChild(style);
  }

  /* ------------------------------------------------------------------------
   * Utilities: math, PRNG, fast 3D seamless value noise & fBm
   * ------------------------------------------------------------------------ */
  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hashString(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || 'solar');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function hexToRgb(hex) {
    const s = String(hex || '#94a3b8').replace('#', '');
    const full = s.length === 3 ? s[0] + s[0] + s[1] + s[1] + s[2] + s[2] : s;
    const n = parseInt(full, 16);
    if (!Number.isFinite(n)) return [148, 163, 184];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function rgbStr(r, g, b, a) {
    const rr = clamp(r | 0, 0, 255);
    const gg = clamp(g | 0, 0, 255);
    const bb = clamp(b | 0, 0, 255);
    if (a === undefined) return 'rgb(' + rr + ',' + gg + ',' + bb + ')';
    return 'rgba(' + rr + ',' + gg + ',' + bb + ',' + clamp(a, 0, 1).toFixed(3) + ')';
  }

  function makeNoise3D(seed) {
    const rng = mulberry32(seed);
    const perm = new Uint8Array(512);
    const vals = new Float32Array(256);
    const base = new Uint8Array(256);
    for (let i = 0; i < 256; i++) {
      base[i] = i;
      vals[i] = rng();
    }
    for (let i = 255; i > 0; i--) {
      const j = (rng() * (i + 1)) | 0;
      const tmp = base[i];
      base[i] = base[j];
      base[j] = tmp;
    }
    for (let i = 0; i < 512; i++) perm[i] = base[i & 255];

    function noise(x, y, z) {
      const xi = Math.floor(x);
      const yi = Math.floor(y);
      const zi = Math.floor(z);
      const xf = x - xi;
      const yf = y - yi;
      const zf = z - zi;
      const u = xf * xf * (3 - 2 * xf);
      const v = yf * yf * (3 - 2 * yf);
      const w = zf * zf * (3 - 2 * zf);

      const X = xi & 255;
      const Y = yi & 255;
      const Z = zi & 255;

      const pX = perm[X];
      const pX1 = perm[X + 1];
      const pXY = perm[pX + Y];
      const pXY1 = perm[pX + Y + 1];
      const pX1Y = perm[pX1 + Y];
      const pX1Y1 = perm[pX1 + Y + 1];

      const n000 = vals[perm[pXY + Z]];
      const n001 = vals[perm[pXY + Z + 1]];
      const n010 = vals[perm[pXY1 + Z]];
      const n011 = vals[perm[pXY1 + Z + 1]];
      const n100 = vals[perm[pX1Y + Z]];
      const n101 = vals[perm[pX1Y + Z + 1]];
      const n110 = vals[perm[pX1Y1 + Z]];
      const n111 = vals[perm[pX1Y1 + Z + 1]];

      const x00 = n000 + (n100 - n000) * u;
      const x10 = n010 + (n110 - n010) * u;
      const x01 = n001 + (n101 - n001) * u;
      const x11 = n011 + (n111 - n011) * u;

      const y0 = x00 + (x10 - x00) * v;
      const y1 = x01 + (x11 - x01) * v;
      return y0 + (y1 - y0) * w;
    }

    function fbm(x, y, z, octaves) {
      let sum = 0;
      let amp = 0.5;
      let freq = 1;
      let norm = 0;
      const count = octaves || 4;
      for (let i = 0; i < count; i++) {
        sum += amp * noise(x * freq, y * freq, z * freq);
        norm += amp;
        freq *= 2.04;
        amp *= 0.5;
      }
      return sum / norm;
    }

    return { noise, fbm };
  }

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function normalizeBody(raw, idx) {
    const id = String(raw.id || raw.name || 'body-' + idx).toLowerCase().trim();
    const name = String(raw.name || raw.id || 'Body ' + (idx + 1));
    return Object.assign({}, raw, {
      id,
      name,
      aliases: Array.isArray(raw.aliases) ? raw.aliases : [],
      type: raw.type || (raw.parent ? 'Moon' : 'Planet'),
      zone: raw.zone || '',
      parent: raw.parent || null,
      au: Number.isFinite(Number(raw.au)) ? Number(raw.au) : 0,
      orbitRadiusSim: Number.isFinite(Number(raw.orbitRadiusSim)) ? Number(raw.orbitRadiusSim) : 0,
      radiusSim: Math.max(0.18, Number.isFinite(Number(raw.radiusSim)) ? Number(raw.radiusSim) : 1),
      orbitSpeed: Number.isFinite(Number(raw.orbitSpeed)) ? Number(raw.orbitSpeed) : 0,
      rotationSpeed: Number.isFinite(Number(raw.rotationSpeed)) ? Number(raw.rotationSpeed) : 0.15,
      axialTiltDeg: Number.isFinite(Number(raw.axialTiltDeg)) ? Number(raw.axialTiltDeg) : 0,
      inclinationDeg: Number.isFinite(Number(raw.inclinationDeg)) ? Number(raw.inclinationDeg) : 0,
      eccentricity: clamp(Number.isFinite(Number(raw.eccentricity)) ? Number(raw.eccentricity) : 0, 0, 0.48),
      color: raw.color || '#94a3b8',
      accentColor: raw.accentColor || raw.color || '#38bdf8',
      moons: Array.isArray(raw.moons) ? raw.moons : []
    });
  }

  function computeLocalOrbitPoint(body, angle, out) {
    const a = body.orbitRadiusSim;
    if (!a || a <= 0) {
      out.x = 0;
      out.y = 0;
      out.z = 0;
      return out;
    }
    const e = body.eccentricity || 0;
    const b = a * Math.sqrt(Math.max(0.05, 1 - e * e));
    const c = a * e;
    const lx = Math.cos(angle) * a - c;
    const lz = Math.sin(angle) * b;

    const incDeg = body.inclinationDeg || 0;
    const incRad = (incDeg * Math.PI) / 180;
    const cosI = Math.cos(incRad);
    const sinI = Math.sin(incRad);
    const ry = lz * sinI;
    const rz = lz * cosI;

    const node = ASCENDING_NODES[body.id] || 0;
    const cosO = Math.cos(node);
    const sinO = Math.sin(node);
    out.x = lx * cosO - rz * sinO;
    out.y = ry;
    out.z = lx * sinO + rz * cosO;
    return out;
  }

  function prefersReducedMotion() {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (_) {
      return false;
    }
  }

  function makeLookup(bodies) {
    const byKey = new Map();
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      byKey.set(b.id.toLowerCase(), b);
      byKey.set(b.name.toLowerCase(), b);
      for (let j = 0; j < b.aliases.length; j++) {
        const al = String(b.aliases[j]).toLowerCase().trim();
        if (al && !byKey.has(al)) byKey.set(al, b);
      }
    }
    return function findBody(idOrName) {
      if (!idOrName) return null;
      if (typeof idOrName === 'object' && idOrName.id) {
        return byKey.get(String(idOrName.id).toLowerCase()) || null;
      }
      return byKey.get(String(idOrName).toLowerCase().trim()) || null;
    };
  }

  /* ------------------------------------------------------------------------
   * Procedural Texture Generators (seamless unit-sphere sampling)
   * ------------------------------------------------------------------------ */
  function paintSphereTexture(w, h, fn) {
    const canvas = makeCanvas(w, h);
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(w, h);
    const data = img.data;
    const pixel = [0, 0, 0, 255];

    for (let y = 0; y < h; y++) {
      const v = (y + 0.5) / h;
      const lat = (0.5 - v) * Math.PI; // +pi/2 north, -pi/2 south
      const cosLat = Math.cos(lat);
      const sinLat = Math.sin(lat);
      for (let x = 0; x < w; x++) {
        const u = (x + 0.5) / w;
        const lon = u * Math.PI * 2;
        const nx = cosLat * Math.cos(lon);
        const ny = sinLat;
        const nz = cosLat * Math.sin(lon);
        fn(nx, ny, nz, u, v, lat, lon, pixel);
        const idx = (y * w + x) * 4;
        data[idx] = clamp(pixel[0] | 0, 0, 255);
        data[idx + 1] = clamp(pixel[1] | 0, 0, 255);
        data[idx + 2] = clamp(pixel[2] | 0, 0, 255);
        data[idx + 3] = clamp(pixel[3] | 0, 0, 255);
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvas;
  }

  function stampCraters(ctx, w, h, seed, count, opts) {
    const rng = mulberry32(seed);
    const minR = (opts && opts.minR) || 2;
    const maxR = (opts && opts.maxR) || 14;
    const darkRgb = (opts && opts.dark) || [58, 58, 62];
    const rimRgb = (opts && opts.rim) || [205, 205, 212];
    const raysCount = (opts && opts.rays) || 0;

    for (let i = 0; i < count; i++) {
      const cx = rng() * w;
      const cy = (0.08 + rng() * 0.84) * h;
      const latScale = Math.max(0.4, Math.cos((cy / h - 0.5) * Math.PI));
      const r = minR + Math.pow(rng(), 2.1) * (maxR - minR);
      const rx = r / latScale;
      const alpha = 0.25 + rng() * 0.42;

      if (i < raysCount) {
        const numRays = 7 + ((rng() * 8) | 0);
        ctx.save();
        ctx.strokeStyle = rgbStr(rimRgb[0] + 25, rimRgb[1] + 25, rimRgb[2] + 25, 0.22);
        ctx.lineWidth = Math.max(0.8, r * 0.14);
        for (let k = 0; k < numRays; k++) {
          const ang = (k / numRays) * Math.PI * 2 + (rng() - 0.5) * 0.4;
          const len = r * (3.2 + rng() * 5.2);
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(ang) * rx * 0.8, cy + Math.sin(ang) * r * 0.8);
          ctx.lineTo(cx + Math.cos(ang) * (len / latScale), cy + Math.sin(ang) * len);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw wrapped across seam when close to edges
      const offsets = [0];
      if (cx - rx < 2) offsets.push(w);
      if (cx + rx > w - 2) offsets.push(-w);
      for (let oi = 0; oi < offsets.length; oi++) {
        const ox = cx + offsets[oi];
        const g = ctx.createRadialGradient(ox, cy, r * 0.15, ox, cy, rx);
        g.addColorStop(0, rgbStr(darkRgb[0], darkRgb[1], darkRgb[2], alpha));
        g.addColorStop(0.72, rgbStr(darkRgb[0] + 10, darkRgb[1] + 10, darkRgb[2] + 10, alpha * 0.72));
        g.addColorStop(0.88, rgbStr(rimRgb[0], rimRgb[1], rimRgb[2], alpha * 0.85));
        g.addColorStop(1, rgbStr(rimRgb[0], rimRgb[1], rimRgb[2], 0));
        ctx.save();
        ctx.translate(ox, cy);
        ctx.scale(1, r / rx);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  function createPlanetTextures(id, baseHex, accentHex) {
    const n1 = makeNoise3D(hashString('sim-' + id + '-1'));
    const n2 = makeNoise3D(hashString('sim-' + id + '-2'));
    const out = { map: null, clouds: null, night: null, roughness: null };

    if (id === 'sun') {
      const c = paintSphereTexture(512, 256, (nx, ny, nz, u, v, lat, lon, p) => {
        const w1 = n1.fbm(nx * 4.2, ny * 4.2, nz * 4.2, 4);
        const w2 = n2.fbm(nx * 9.5 + w1 * 2.1, ny * 9.5 - w1 * 1.4, nz * 9.5 + w1 * 1.7, 3);
        const cells = Math.pow(w2, 1.35);
        const spot = Math.abs(lat) < 0.72 && n1.fbm(nx * 3.8 + 4.1, ny * 3.8, nz * 3.8 - 2.3, 3) < 0.27;
        const t = spot ? cells * 0.35 : clamp(w1 * 0.45 + cells * 0.78, 0, 1);
        p[0] = lerp(195, 255, smoothstep(0.15, 0.7, t));
        p[1] = lerp(68, 245, smoothstep(0.18, 0.92, t));
        p[2] = lerp(10, 175, smoothstep(0.55, 1.0, t));
        p[3] = 255;
      });
      out.map = c;
      return out;
    }

    if (id === 'mercury') {
      const c = paintSphereTexture(256, 128, (nx, ny, nz, u, v, lat, lon, p) => {
        const h = n1.fbm(nx * 4.6, ny * 4.6, nz * 4.6, 4);
        const d = n2.fbm(nx * 11, ny * 11, nz * 11, 3);
        const g = lerp(88, 178, h * 0.65 + d * 0.35);
        p[0] = g + 4;
        p[1] = g;
        p[2] = g - 5;
        p[3] = 255;
      });
      stampCraters(c.getContext('2d'), 256, 128, 1011, 58, {
        minR: 1.5, maxR: 11, dark: [72, 70, 68], rim: [195, 192, 186], rays: 4
      });
      out.map = c;
      return out;
    }

    if (id === 'venus') {
      const c = paintSphereTexture(512, 256, (nx, ny, nz, u, v, lat, lon, p) => {
        const shear = Math.cos(lat) * 0.9;
        const swirl = n1.fbm(nx * 3.1 + shear, ny * 5.2, nz * 3.1, 4);
        const band = 0.5 + 0.5 * Math.sin(lat * 8.5 + swirl * 4.2);
        const haze = n2.fbm(nx * 6.5 - swirl, ny * 4.0, nz * 6.5 + swirl, 3);
        const t = clamp(band * 0.55 + haze * 0.45, 0, 1);
        p[0] = lerp(196, 246, t);
        p[1] = lerp(148, 214, t);
        p[2] = lerp(82, 152, t);
        p[3] = 255;
      });
      out.map = c;
      return out;
    }

    if (id === 'earth') {
      const w = 512;
      const h = 256;
      const nightCanvas = makeCanvas(w, h);
      const nCtx = nightCanvas.getContext('2d');
      const nImg = nCtx.createImageData(w, h);
      const nData = nImg.data;

      const roughCanvas = makeCanvas(w, h);
      const rCtx = roughCanvas.getContext('2d');
      const rImg = rCtx.createImageData(w, h);
      const rData = rImg.data;

      const c = paintSphereTexture(w, h, (nx, ny, nz, u, v, lat, lon, p) => {
        const cont = n1.fbm(nx * 2.15 + 0.8, ny * 2.15 - 0.3, nz * 2.15 + 1.4, 5);
        const detail = n2.fbm(nx * 7.8, ny * 7.8, nz * 7.8, 3);
        const elev = cont * 0.82 + detail * 0.18;
        const absLat = Math.abs(lat) / (Math.PI * 0.5);
        const polarIce = absLat + (detail - 0.5) * 0.14;
        const idx = (Math.floor(v * h) * w + Math.floor(u * w)) * 4;

        let nr = 0, ng = 0, nb = 0;
        let rough = 215;

        if (polarIce > 0.84) {
          p[0] = 232; p[1] = 240; p[2] = 248;
          rough = 140;
        } else if (elev < 0.515) {
          const depth = smoothstep(0.32, 0.515, elev);
          const shelf = smoothstep(0.47, 0.515, elev);
          p[0] = lerp(8, 28, depth) + shelf * 14;
          p[1] = lerp(34, 98, depth) + shelf * 44;
          p[2] = lerp(88, 168, depth) + shelf * 18;
          rough = 72;
        } else {
          const landH = clamp((elev - 0.515) / 0.36, 0, 1);
          const desert = smoothstep(0.14, 0.34, absLat) * (1 - smoothstep(0.38, 0.58, absLat)) * smoothstep(0.35, 0.72, detail);
          let lr = lerp(38, 92, landH);
          let lg = lerp(108, 128, landH);
          let lb = lerp(42, 54, landH);
          // Subtropical arid belts
          lr = lerp(lr, 194, desert * 0.85);
          lg = lerp(lg, 166, desert * 0.85);
          lb = lerp(lb, 112, desert * 0.85);
          // Boreal / high mountains
          if (landH > 0.62) {
            const mt = smoothstep(0.62, 0.92, landH);
            lr = lerp(lr, 152, mt);
            lg = lerp(lg, 146, mt);
            lb = lerp(lb, 138, mt);
          }
          if (landH > 0.86) {
            const snow = smoothstep(0.86, 0.98, landH);
            lr = lerp(lr, 236, snow);
            lg = lerp(lg, 240, snow);
            lb = lerp(lb, 244, snow);
          }
          p[0] = lr; p[1] = lg; p[2] = lb;
          rough = 218;

          // Subtle golden city lights on coastal & temperate lowlands
          if (absLat < 0.66 && elev < 0.66) {
            const coast = 1 - smoothstep(0.515, 0.62, elev);
            const cluster = n2.fbm(nx * 24, ny * 24, nz * 24, 3);
            const spark = n1.noise(nx * 56, ny * 56, nz * 56);
            if (cluster > 0.56 && spark > 0.58 && (coast > 0.25 || cluster > 0.66)) {
              const intensity = clamp((cluster - 0.54) * 2.8 * spark, 0, 1);
              nr = 255 * intensity;
              ng = 198 * intensity;
              nb = 98 * intensity;
            }
          }
        }
        p[3] = 255;

        if (idx >= 0 && idx + 3 < nData.length) {
          nData[idx] = nr | 0;
          nData[idx + 1] = ng | 0;
          nData[idx + 2] = nb | 0;
          nData[idx + 3] = 255;
          rData[idx] = rough;
          rData[idx + 1] = rough;
          rData[idx + 2] = rough;
          rData[idx + 3] = 255;
        }
      });

      nCtx.putImageData(nImg, 0, 0);
      rCtx.putImageData(rImg, 0, 0);

      const clouds = paintSphereTexture(512, 256, (nx, ny, nz, u, v, lat, lon, p) => {
        const w1 = n2.fbm(nx * 3.1 + 3.2, ny * 3.8, nz * 3.1 - 1.5, 4);
        const w2 = n1.fbm(nx * 6.5 + w1 * 1.4, ny * 7.2, nz * 6.5 - w1 * 1.2, 3);
        const band = 0.08 * Math.sin(lat * 6.0);
        const alpha = smoothstep(0.49, 0.78, w1 * 0.58 + w2 * 0.42 + band);
        p[0] = 248; p[1] = 251; p[2] = 255;
        p[3] = alpha * 225;
      });

      out.map = c;
      out.clouds = clouds;
      out.night = nightCanvas;
      out.roughness = roughCanvas;
      return out;
    }

    if (id === 'moon') {
      const c = paintSphereTexture(256, 128, (nx, ny, nz, u, v, lat, lon, p) => {
        const maria = n1.fbm(nx * 2.5 - 1.2, ny * 2.5, nz * 2.5 + 0.7, 4);
        const grain = n2.fbm(nx * 10, ny * 10, nz * 10, 3);
        const darkBasin = maria < 0.46 && lat > -0.35 && lat < 0.95 ? (1 - smoothstep(0.30, 0.46, maria)) : 0;
        const g = lerp(182, 92, darkBasin * 0.82) + (grain - 0.5) * 32;
        p[0] = g + 2;
        p[1] = g + 1;
        p[2] = g;
        p[3] = 255;
      });
      const ctx = c.getContext('2d');
      stampCraters(ctx, 256, 128, 2022, 54, {
        minR: 1.5, maxR: 11, dark: [94, 96, 102], rim: [222, 224, 228], rays: 0
      });
      // Prominent Tycho ray crater in the south
      const tx = 148, ty = 99;
      ctx.save();
      ctx.strokeStyle = 'rgba(244,246,250,0.34)';
      ctx.lineWidth = 1.2;
      const rngT = mulberry32(7731);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + (rngT() - 0.5) * 0.28;
        const len = 18 + rngT() * 34;
        ctx.beginPath();
        ctx.moveTo(tx + Math.cos(a) * 3, ty + Math.sin(a) * 3);
        ctx.lineTo(tx + Math.cos(a) * len, ty + Math.sin(a) * len * 0.75);
        ctx.stroke();
      }
      const tg = ctx.createRadialGradient(tx, ty, 0.8, tx, ty, 5.5);
      tg.addColorStop(0, 'rgba(130,132,138,0.9)');
      tg.addColorStop(0.7, 'rgba(242,244,248,0.95)');
      tg.addColorStop(1, 'rgba(242,244,248,0)');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.arc(tx, ty, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      out.map = c;
      return out;
    }

    if (id === 'mars') {
      const c = paintSphereTexture(512, 256, (nx, ny, nz, u, v, lat, lon, p) => {
        const base = n1.fbm(nx * 2.9 + 1.4, ny * 2.9, nz * 2.9 - 0.8, 4);
        const fine = n2.fbm(nx * 9.2, ny * 9.2, nz * 9.2, 3);
        const absLat = Math.abs(lat) / (Math.PI * 0.5);
        if (absLat + (fine - 0.5) * 0.1 > 0.885) {
          p[0] = 240; p[1] = 232; p[2] = 224; p[3] = 255;
          return;
        }
        const darkRegion = smoothstep(0.42, 0.65, base);
        let r = lerp(208, 126, darkRegion * 0.75) + (fine - 0.5) * 26;
        let g = lerp(112, 66, darkRegion * 0.75) + (fine - 0.5) * 18;
        let b = lerp(70, 46, darkRegion * 0.75) + (fine - 0.5) * 12;
        p[0] = r; p[1] = g; p[2] = b; p[3] = 255;
      });
      const ctx = c.getContext('2d');
      // Valles Marineris scar
      ctx.save();
      ctx.strokeStyle = 'rgba(72, 32, 20, 0.78)';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(212, 134);
      ctx.bezierCurveTo(238, 140, 268, 136, 294, 142);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(130, 58, 34, 0.5)';
      ctx.lineWidth = 8.5;
      ctx.stroke();
      ctx.restore();
      stampCraters(ctx, 512, 256, 3033, 38, {
        minR: 1.8, maxR: 12, dark: [108, 52, 32], rim: [224, 138, 92], rays: 0
      });
      out.map = c;
      return out;
    }

    if (id === 'ceres') {
      const c = paintSphereTexture(256, 128, (nx, ny, nz, u, v, lat, lon, p) => {
        const h = n1.fbm(nx * 4.2, ny * 4.2, nz * 4.2, 4);
        const f = n2.fbm(nx * 10, ny * 10, nz * 10, 3);
        const g = lerp(84, 144, h * 0.68 + f * 0.32);
        p[0] = g + 3; p[1] = g + 1; p[2] = g - 2; p[3] = 255;
      });
      const ctx = c.getContext('2d');
      stampCraters(ctx, 256, 128, 4044, 42, {
        minR: 1.5, maxR: 10, dark: [66, 65, 63], rim: [162, 160, 155], rays: 0
      });
      // Bright Occator carbonate salt spots
      const og = ctx.createRadialGradient(118, 56, 0.5, 118, 56, 5.5);
      og.addColorStop(0, 'rgba(255,255,255,0.96)');
      og.addColorStop(0.45, 'rgba(225,235,245,0.72)');
      og.addColorStop(1, 'rgba(200,210,220,0)');
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(118, 56, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(250,252,255,0.92)';
      ctx.beginPath();
      ctx.arc(124, 58, 1.5, 0, Math.PI * 2);
      ctx.fill();
      out.map = c;
      return out;
    }

    if (id === 'jupiter') {
      const palette = [
        [224, 206, 178],
        [178, 120, 82],
        [236, 222, 198],
        [152, 92, 62],
        [216, 186, 148],
        [136, 108, 96],
        [228, 208, 178],
        [188, 104, 68]
      ];
      const c = paintSphereTexture(512, 256, (nx, ny, nz, u, v, lat, lon, p) => {
        const turb = n1.fbm(nx * 5.2, ny * 9.8, nz * 5.2, 4);
        const eddy = n2.fbm(nx * 10.5 + turb * 1.8, ny * 16, nz * 10.5, 3);
        const latWarp = lat + (turb - 0.5) * 0.14 + (eddy - 0.5) * 0.045;
        const pos = ((latWarp / Math.PI) + 0.5) * (palette.length - 1) * 1.9;
        const i0 = Math.abs(Math.floor(pos)) % palette.length;
        const i1 = (i0 + 1) % palette.length;
        const f = pos - Math.floor(pos);
        const sf = f * f * (3 - 2 * f);
        let r = lerp(palette[i0][0], palette[i1][0], sf);
        let g = lerp(palette[i0][1], palette[i1][1], sf);
        let b = lerp(palette[i0][2], palette[i1][2], sf);
        // Subtle polar darkening
        const pole = smoothstep(0.68, 1.0, Math.abs(lat) / (Math.PI * 0.5));
        r = lerp(r, 118, pole * 0.55);
        g = lerp(g, 112, pole * 0.55);
        b = lerp(b, 104, pole * 0.55);
        p[0] = r + (eddy - 0.5) * 18;
        p[1] = g + (eddy - 0.5) * 15;
        p[2] = b + (eddy - 0.5) * 12;
        p[3] = 255;
      });
      // Great Red Spot
      const ctx = c.getContext('2d');
      const gx = 328, gy = 158;
      ctx.save();
      ctx.translate(gx, gy);
      ctx.scale(1.68, 1);
      const gg = ctx.createRadialGradient(0, 0, 2, 0, 0, 19);
      gg.addColorStop(0, 'rgba(196, 68, 42, 0.96)');
      gg.addColorStop(0.45, 'rgba(218, 98, 60, 0.92)');
      gg.addColorStop(0.75, 'rgba(190, 82, 52, 0.75)');
      gg.addColorStop(0.92, 'rgba(238, 224, 200, 0.55)');
      gg.addColorStop(1, 'rgba(238, 224, 200, 0)');
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.arc(0, 0, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      out.map = c;
      return out;
    }

    if (id === 'saturn') {
      const c = paintSphereTexture(512, 256, (nx, ny, nz, u, v, lat, lon, p) => {
        const turb = n1.fbm(nx * 3.4, ny * 8.0, nz * 3.4, 3);
        const latW = lat + (turb - 0.5) * 0.04;
        const b1 = 0.5 + 0.5 * Math.sin(latW * 16.0);
        const b2 = 0.5 + 0.5 * Math.cos(latW * 29.0);
        const t = b1 * 0.62 + b2 * 0.38;
        let r = lerp(196, 240, t);
        let g = lerp(172, 218, t);
        let b = lerp(124, 166, t);
        const pole = smoothstep(0.66, 1.0, Math.abs(lat) / (Math.PI * 0.5));
        r = lerp(r, 148, pole * 0.48);
        g = lerp(g, 146, pole * 0.42);
        b = lerp(b, 126, pole * 0.25);
        p[0] = r; p[1] = g; p[2] = b; p[3] = 255;
      });
      out.map = c;
      return out;
    }

    if (id === 'uranus') {
      const c = paintSphereTexture(512, 256, (nx, ny, nz, u, v, lat, lon, p) => {
        const h = n1.fbm(nx * 2.5, ny * 6.5, nz * 2.5, 3);
        const band = 0.5 + 0.5 * Math.sin(lat * 9.5 + h * 0.8);
        const pole = smoothstep(0.45, 0.98, Math.abs(lat) / (Math.PI * 0.5));
        p[0] = lerp(114, 178, band * 0.45 + pole * 0.55);
        p[1] = lerp(210, 238, band * 0.5 + pole * 0.5);
        p[2] = lerp(218, 244, band * 0.5 + pole * 0.5);
        p[3] = 255;
      });
      out.map = c;
      return out;
    }

    if (id === 'neptune') {
      const c = paintSphereTexture(512, 256, (nx, ny, nz, u, v, lat, lon, p) => {
        const turb = n1.fbm(nx * 4.2, ny * 9.5, nz * 4.2, 4);
        const band = 0.5 + 0.5 * Math.sin(lat * 11.0 + turb * 1.4);
        let r = lerp(28, 64, band);
        let g = lerp(68, 126, band);
        let b = lerp(176, 238, band);
        // Bright methane cirrus streaks
        const cirrus = n2.fbm(nx * 3.8 + 1.1, ny * 18.0, nz * 3.8 - 2.2, 3);
        if (cirrus > 0.67 && Math.abs(lat) < 0.85) {
          const s = smoothstep(0.67, 0.82, cirrus);
          r = lerp(r, 226, s * 0.72);
          g = lerp(g, 240, s * 0.72);
          b = lerp(b, 255, s * 0.72);
        }
        p[0] = r; p[1] = g; p[2] = b; p[3] = 255;
      });
      // Great Dark Spot
      const ctx = c.getContext('2d');
      ctx.save();
      ctx.translate(184, 152);
      ctx.scale(1.6, 1);
      const dg = ctx.createRadialGradient(0, 0, 2, 0, 0, 15);
      dg.addColorStop(0, 'rgba(18, 36, 108, 0.92)');
      dg.addColorStop(0.75, 'rgba(28, 56, 148, 0.62)');
      dg.addColorStop(1, 'rgba(38, 86, 198, 0)');
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      out.map = c;
      return out;
    }

    if (id === 'pluto') {
      const c = paintSphereTexture(256, 128, (nx, ny, nz, u, v, lat, lon, p) => {
        const h = n1.fbm(nx * 3.4, ny * 3.4, nz * 3.4, 4);
        const f = n2.fbm(nx * 8.5, ny * 8.5, nz * 8.5, 3);
        const darkTholin = smoothstep(0.32, 0.68, h);
        p[0] = lerp(196, 118, darkTholin * 0.7) + (f - 0.5) * 24;
        p[1] = lerp(168, 86, darkTholin * 0.7) + (f - 0.5) * 18;
        p[2] = lerp(142, 72, darkTholin * 0.7) + (f - 0.5) * 15;
        p[3] = 255;
      });
      // Tombaugh Regio bright nitrogen-ice heart
      const ctx = c.getContext('2d');
      ctx.save();
      ctx.translate(142, 68);
      ctx.beginPath();
      ctx.moveTo(0, 16);
      ctx.bezierCurveTo(-24, 2, -26, -18, -10, -18);
      ctx.bezierCurveTo(-3, -18, 0, -12, 0, -8);
      ctx.bezierCurveTo(2, -13, 8, -20, 17, -17);
      ctx.bezierCurveTo(30, -13, 24, 6, 0, 16);
      ctx.closePath();
      const hg = ctx.createRadialGradient(-2, -3, 2, 0, 0, 26);
      hg.addColorStop(0, 'rgba(248, 240, 232, 0.96)');
      hg.addColorStop(0.65, 'rgba(232, 214, 198, 0.88)');
      hg.addColorStop(1, 'rgba(218, 194, 174, 0.15)');
      ctx.fillStyle = hg;
      ctx.fill();
      ctx.restore();
      out.map = c;
      return out;
    }

    if (id === 'io') {
      const c = paintSphereTexture(256, 128, (nx, ny, nz, u, v, lat, lon, p) => {
        const w1 = n1.fbm(nx * 4.1, ny * 4.1, nz * 4.1, 4);
        const w2 = n2.fbm(nx * 8.2, ny * 8.2, nz * 8.2, 3);
        let r = lerp(218, 248, w1);
        let g = lerp(142, 224, w1 * 0.7 + w2 * 0.3);
        let b = lerp(42, 92, w2);
        if (w2 > 0.69) {
          const rust = smoothstep(0.69, 0.86, w2);
          r = lerp(r, 178, rust * 0.7);
          g = lerp(g, 76, rust * 0.7);
          b = lerp(b, 26, rust * 0.7);
        }
        p[0] = r; p[1] = g; p[2] = b; p[3] = 255;
      });
      // Volcanic calderas
      const ctx = c.getContext('2d');
      const rng = mulberry32(5512);
      for (let i = 0; i < 22; i++) {
        const x = rng() * 256;
        const y = (0.14 + rng() * 0.72) * 128;
        const r = 1.6 + rng() * 4.2;
        const g = ctx.createRadialGradient(x, y, 0.4, x, y, r * 2.1);
        g.addColorStop(0, 'rgba(38, 22, 16, 0.92)');
        g.addColorStop(0.35, 'rgba(148, 52, 22, 0.68)');
        g.addColorStop(1, 'rgba(220, 120, 32, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r * 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
      out.map = c;
      return out;
    }

    if (id === 'europa') {
      const c = paintSphereTexture(256, 128, (nx, ny, nz, u, v, lat, lon, p) => {
        const h = n1.fbm(nx * 3.8, ny * 3.8, nz * 3.8, 3);
        const mottle = n2.fbm(nx * 7.2, ny * 7.2, nz * 7.2, 3);
        p[0] = lerp(212, 240, h) - (mottle > 0.62 ? 22 : 0);
        p[1] = lerp(216, 242, h) - (mottle > 0.62 ? 36 : 0);
        p[2] = lerp(218, 246, h) - (mottle > 0.62 ? 48 : 0);
        p[3] = 255;
      });
      // Reddish-brown tectonic lineae fractures
      const ctx = c.getContext('2d');
      const rng = mulberry32(6613);
      ctx.save();
      for (let i = 0; i < 42; i++) {
        ctx.strokeStyle = i % 3 === 0 ? 'rgba(142, 78, 54, 0.62)' : 'rgba(166, 108, 82, 0.44)';
        ctx.lineWidth = 0.6 + rng() * 1.1;
        const x0 = rng() * 256;
        const y0 = rng() * 128;
        const ang = (rng() - 0.5) * Math.PI * 1.6;
        const len = 35 + rng() * 95;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(
          x0 + Math.cos(ang + 0.25) * len * 0.5,
          y0 + Math.sin(ang + 0.25) * len * 0.5,
          x0 + Math.cos(ang) * len,
          y0 + Math.sin(ang) * len
        );
        ctx.stroke();
      }
      ctx.restore();
      out.map = c;
      return out;
    }

    if (id === 'ganymede') {
      const c = paintSphereTexture(256, 128, (nx, ny, nz, u, v, lat, lon, p) => {
        const patch = n1.fbm(nx * 3.1, ny * 3.1, nz * 3.1, 4);
        const groove = Math.sin(lat * 26 + patch * 8) * 0.5 + 0.5;
        const t = patch * 0.72 + groove * 0.28;
        p[0] = lerp(102, 182, t);
        p[1] = lerp(94, 174, t);
        p[2] = lerp(88, 166, t);
        p[3] = 255;
      });
      stampCraters(c.getContext('2d'), 256, 128, 7714, 34, {
        minR: 1.4, maxR: 8.5, dark: [78, 74, 70], rim: [220, 218, 214], rays: 5
      });
      out.map = c;
      return out;
    }

    if (id === 'titan') {
      const c = paintSphereTexture(256, 128, (nx, ny, nz, u, v, lat, lon, p) => {
        const h = n1.fbm(nx * 2.8, ny * 5.2, nz * 2.8, 3);
        const band = 0.5 + 0.5 * Math.sin(lat * 6.5 + h * 1.1);
        const pole = smoothstep(0.6, 1.0, Math.abs(lat) / (Math.PI * 0.5));
        p[0] = lerp(204, 236, band * 0.55) - pole * 34;
        p[1] = lerp(136, 176, band * 0.55) - pole * 24;
        p[2] = lerp(46, 86, band * 0.55) - pole * 8;
        p[3] = 255;
      });
      out.map = c;
      return out;
    }

    if (id === 'enceladus') {
      const c = paintSphereTexture(256, 128, (nx, ny, nz, u, v, lat, lon, p) => {
        const h = n1.fbm(nx * 4.5, ny * 4.5, nz * 4.5, 3);
        const g = lerp(226, 250, h);
        p[0] = g - 4;
        p[1] = g;
        p[2] = g + 5;
        p[3] = 255;
      });
      // South polar cyan-blue "tiger stripes"
      const ctx = c.getContext('2d');
      ctx.save();
      for (let i = 0; i < 4; i++) {
        const y = 98 + i * 5.5;
        ctx.strokeStyle = 'rgba(72, 186, 232, 0.72)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(45 + i * 14, y);
        ctx.bezierCurveTo(95, y - 4, 155, y + 5, 212 - i * 12, y - 1);
        ctx.stroke();
      }
      ctx.restore();
      stampCraters(ctx, 256, 128, 8815, 16, {
        minR: 1.2, maxR: 5.5, dark: [188, 206, 224], rim: [252, 254, 255], rays: 0
      });
      out.map = c;
      return out;
    }

    if (id === 'triton') {
      const c = paintSphereTexture(256, 128, (nx, ny, nz, u, v, lat, lon, p) => {
        const cell = n1.fbm(nx * 9.5, ny * 9.5, nz * 9.5, 3);
        const frost = n2.fbm(nx * 3.0, ny * 3.0, nz * 3.0, 3);
        const southCap = smoothstep(0.1, -0.75, Math.sin(lat));
        p[0] = lerp(206, 232, frost) - cell * 22 + southCap * 18;
        p[1] = lerp(176, 212, frost) - cell * 20 + southCap * 12;
        p[2] = lerp(168, 206, frost) - cell * 18 + southCap * 16;
        p[3] = 255;
      });
      // Dark cryovolcanic geyser streaks
      const ctx = c.getContext('2d');
      const rng = mulberry32(9916);
      ctx.save();
      for (let i = 0; i < 18; i++) {
        const x = rng() * 256;
        const y = 78 + rng() * 34;
        ctx.strokeStyle = 'rgba(66, 52, 58, 0.45)';
        ctx.lineWidth = 1.6 + rng() * 2.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 12 + rng() * 22, y - 4 - rng() * 10);
        ctx.stroke();
      }
      ctx.restore();
      out.map = c;
      return out;
    }

    // Fallback generic procedural planet texture
    const [br, bg, bb] = hexToRgb(baseHex);
    const [ar, ag, ab] = hexToRgb(accentHex);
    out.map = paintSphereTexture(256, 128, (nx, ny, nz, u, v, lat, lon, p) => {
      const t = n1.fbm(nx * 4, ny * 4, nz * 4, 4);
      p[0] = lerp(br, ar, t);
      p[1] = lerp(bg, ag, t);
      p[2] = lerp(bb, ab, t);
      p[3] = 255;
    });
    return out;
  }

  function createSkyboxCanvas() {
    const w = 1024;
    const h = 512;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');

    // Deep cosmic background
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#02040a');
    bg.addColorStop(0.5, '#040814');
    bg.addColorStop(1, '#020309');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const rng = mulberry32(42069);

    // Subtle deep-space nebula clouds (indigo, cyan, violet, warm dust)
    const nebulae = [
      { x: 0.18, y: 0.34, rx: 220, ry: 95, col: 'rgba(56, 189, 248, 0.06)' },
      { x: 0.48, y: 0.50, rx: 310, ry: 120, col: 'rgba(99, 102, 241, 0.075)' },
      { x: 0.72, y: 0.62, rx: 240, ry: 90, col: 'rgba(139, 92, 246, 0.065)' },
      { x: 0.36, y: 0.46, rx: 190, ry: 72, col: 'rgba(245, 158, 11, 0.04)' },
      { x: 0.86, y: 0.30, rx: 180, ry: 78, col: 'rgba(14, 165, 233, 0.048)' }
    ];
    for (let i = 0; i < nebulae.length; i++) {
      const nb = nebulae[i];
      ctx.save();
      ctx.translate(nb.x * w, nb.y * h);
      ctx.rotate((rng() - 0.5) * 0.6);
      ctx.scale(1, nb.ry / nb.rx);
      const g = ctx.createRadialGradient(0, 0, 10, 0, 0, nb.rx);
      g.addColorStop(0, nb.col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, nb.rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Tilted Milky Way dust band
    ctx.save();
    for (let i = 0; i < 420; i++) {
      const u = rng();
      const centerV = 0.5 + 0.19 * Math.sin(u * Math.PI * 2 + 0.7);
      const spread = (rng() + rng() + rng() - 1.5) * 0.095;
      const x = u * w;
      const y = (centerV + spread) * h;
      const r = 10 + rng() * 34;
      const warm = rng() < 0.3;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      if (warm) {
        g.addColorStop(0, 'rgba(255, 214, 168, 0.028)');
      } else {
        g.addColorStop(0, 'rgba(165, 198, 255, 0.032)');
      }
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Subtle dark dust rift inside the galactic plane
    for (let i = 0; i < 95; i++) {
      const u = rng();
      const centerV = 0.5 + 0.19 * Math.sin(u * Math.PI * 2 + 0.7);
      const x = u * w;
      const y = (centerV + (rng() - 0.5) * 0.032) * h;
      const r = 8 + rng() * 22;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(2, 4, 10, 0.22)');
      g.addColorStop(1, 'rgba(2, 4, 10, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    return c;
  }

  function createGlowSpriteCanvas(stops) {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    for (let i = 0; i < stops.length; i++) {
      g.addColorStop(stops[i][0], stops[i][1]);
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    return c;
  }

  function createStarPointCanvas() {
    const c = makeCanvas(64, 64);
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.22, 'rgba(255,255,255,1)');
    g.addColorStop(0.55, 'rgba(220,235,255,0.22)');
    g.addColorStop(1, 'rgba(200,220,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return c;
  }

  function createSaturnRingCanvas() {
    const w = 1024;
    const h = 32;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const rng = mulberry32(9988);

    for (let x = 0; x < w; x++) {
      const t = x / (w - 1); // 0 = inner C edge, 1 = outer F edge
      let r = 212, g = 192, b = 152, a = 0;
      const micro = 0.85 + 0.3 * Math.sin(t * 210) * 0.5 + (rng() - 0.5) * 0.14;

      if (t >= 0.04 && t < 0.22) {
        // C ring (dusky translucent)
        const f = smoothstep(0.04, 0.1, t);
        r = 152; g = 138; b = 118;
        a = f * 0.28 * micro;
      } else if (t >= 0.22 && t < 0.56) {
        // B ring (bright dense ivory/gold)
        const warm = 0.5 + 0.5 * Math.sin(t * 48);
        r = lerp(218, 246, warm);
        g = lerp(196, 224, warm);
        b = lerp(152, 182, warm);
        a = clamp((0.68 + 0.22 * Math.sin(t * 82)) * micro, 0.35, 0.94);
      } else if (t >= 0.56 && t < 0.625) {
        // Cassini Division (crisp dark gap)
        a = 0.04;
      } else if (t >= 0.625 && t < 0.89) {
        // A ring (medium pearl-tan with Encke gap)
        if (t > 0.815 && t < 0.832) {
          a = 0.06;
        } else {
          r = 198; g = 182; b = 152;
          a = clamp(0.56 * micro, 0.22, 0.76);
        }
      } else if (t > 0.92 && t < 0.955) {
        // Delicate outer F ring
        r = 220; g = 206; b = 180;
        a = (1 - Math.abs(t - 0.9375) / 0.0175) * 0.38;
      }

      ctx.fillStyle = rgbStr(r, g, b, a);
      ctx.fillRect(x, 0, 1, h);
    }
    return c;
  }

  function createUranusRingCanvas() {
    const w = 512;
    const h = 16;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const bands = [
      { t: 0.22, w: 0.03, a: 0.16 },
      { t: 0.42, w: 0.02, a: 0.18 },
      { t: 0.62, w: 0.04, a: 0.22 },
      { t: 0.84, w: 0.05, a: 0.32 }
    ];
    for (let x = 0; x < w; x++) {
      const t = x / (w - 1);
      let a = 0.02;
      for (let i = 0; i < bands.length; i++) {
        const d = Math.abs(t - bands[i].t);
        if (d < bands[i].w) a = Math.max(a, (1 - d / bands[i].w) * bands[i].a);
      }
      ctx.fillStyle = rgbStr(180, 232, 242, a);
      ctx.fillRect(x, 0, 1, h);
    }
    return c;
  }

  function createHabitableZoneCanvas() {
    const w = 256;
    const h = 16;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    for (let x = 0; x < w; x++) {
      const t = x / (w - 1);
      const bell = Math.sin(t * Math.PI);
      const edge = (t < 0.03 || t > 0.97) ? 0.52 : 0;
      const a = Math.max(edge, Math.pow(bell, 0.72) * 0.26);
      ctx.fillStyle = rgbStr(16, 185, 129, a);
      ctx.fillRect(x, 0, 1, h);
    }
    return c;
  }

  // Three.js r147 RingGeometry UVs are planar by default — remap them radially
  // so concentric ring bands wrap smoothly around Saturn, Uranus, and HZ!
  function remapRingGeometryRadialUVs(geometry, innerRadius, outerRadius) {
    const pos = geometry.attributes.position;
    const uv = geometry.attributes.uv;
    const span = Math.max(0.0001, outerRadius - innerRadius);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const dist = Math.sqrt(x * x + y * y);
      const u = clamp((dist - innerRadius) / span, 0, 1);
      const v = (Math.atan2(y, x) + Math.PI) / (Math.PI * 2);
      uv.setXY(i, u, v);
    }
    uv.needsUpdate = true;
    return geometry;
  }

  /* ------------------------------------------------------------------------
   * Projected 2D HTML Labels Overlay Manager
   * ------------------------------------------------------------------------ */
  function createLabelOverlay(rootEl, bodies, handlers) {
    const layer = document.createElement('div');
    layer.className = 'st-sim-labels';
    rootEl.appendChild(layer);

    const chips = new Map();
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'st-sim-label';
      if (b.parent && b.parent !== 'Sun') btn.classList.add('is-moon');
      if (b.id === 'sun') btn.classList.add('is-sun');
      btn.setAttribute('aria-label', 'Inspect ' + b.name);

      const dot = document.createElement('span');
      dot.className = 'st-sim-label-dot';
      dot.style.backgroundColor = b.accentColor || b.color;
      dot.style.color = b.accentColor || b.color;
      btn.appendChild(dot);

      const text = document.createElement('span');
      text.textContent = b.name;
      btn.appendChild(text);

      const heat = document.createElement('span');
      heat.className = 'st-sim-label-heat';
      heat.style.display = 'none';
      btn.appendChild(heat);

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (handlers.onClick) handlers.onClick(b);
      });
      btn.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        if (handlers.onDblClick) handlers.onDblClick(b);
      });
      btn.addEventListener('pointerenter', () => {
        if (handlers.onHover) handlers.onHover(b);
      });
      btn.addEventListener('pointerleave', () => {
        if (handlers.onHover) handlers.onHover(null);
      });

      layer.appendChild(btn);
      chips.set(b.id, { el: btn, dot, heat, body: b });
    }

    function updateStates(guessMap, revealedName, focusedBody, hoveredBody) {
      const gm = guessMap || {};
      const rev = revealedName ? String(revealedName).toLowerCase() : null;
      chips.forEach((entry) => {
        const b = entry.body;
        const tier = gm[b.name] || gm[b.id] || null;
        const isRev = rev && (b.name.toLowerCase() === rev || b.id === rev);
        const isFoc = focusedBody && focusedBody.id === b.id;
        entry.el.classList.toggle('is-focused', Boolean(isFoc));
        entry.el.classList.toggle('is-revealed', Boolean(isRev));
        if (tier && HEAT_COLORS[tier]) {
          entry.heat.style.display = 'inline-block';
          entry.heat.style.backgroundColor = HEAT_COLORS[tier];
          entry.el.style.borderColor = isRev ? HEAT_COLORS.win : HEAT_COLORS[tier];
        } else if (isRev) {
          entry.heat.style.display = 'inline-block';
          entry.heat.style.backgroundColor = HEAT_COLORS.win;
        } else {
          entry.heat.style.display = 'none';
          entry.el.style.borderColor = '';
        }
        entry.el.style.zIndex = isRev ? '30' : isFoc ? '25' : (hoveredBody && hoveredBody.id === b.id ? '22' : (tier ? '12' : '5'));
      });
    }

    function destroy() {
      if (layer.parentNode) layer.parentNode.removeChild(layer);
      chips.clear();
    }

    return { layer, chips, updateStates, destroy };
  }

  /* ------------------------------------------------------------------------
   * WebGL Three.js Simulation Engine
   * ------------------------------------------------------------------------ */
  function createWebGLSim(rootEl, bodies, opts) {
    const THREE = window.THREE;
    const reduced = prefersReducedMotion();
    const findBody = makeLookup(bodies);

    const onHover = typeof opts.onHover === 'function' ? opts.onHover : () => {};
    const onFocusChange = typeof opts.onFocusChange === 'function' ? opts.onFocusChange : () => {};
    const onQuickGuess = typeof opts.onQuickGuess === 'function' ? opts.onQuickGuess : () => {};

    let width = Math.max(1, rootEl.clientWidth || 800);
    let height = Math.max(1, rootEl.clientHeight || 600);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    if ('outputEncoding' in renderer && THREE.sRGBEncoding) {
      renderer.outputEncoding = THREE.sRGBEncoding;
    }
    renderer.toneMapping = THREE.ACESFilmicToneMapping || THREE.NoToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.domElement.className = 'st-sim-canvas';
    rootEl.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#02050d');

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.15, 3200);
    let viewportOffsetX = 0;

    function applyCameraProjection() {
      camera.aspect = width / height;
      if (Math.abs(viewportOffsetX) > 0.5) {
        camera.setViewOffset(width, height, viewportOffsetX, 0, width, height);
      } else if (typeof camera.clearViewOffset === 'function') {
        camera.clearViewOffset();
      }
      camera.updateProjectionMatrix();
    }

    // Track disposable resources
    const disposables = [];
    function track(res) {
      if (res) disposables.push(res);
      return res;
    }
    function makeTex(canvas, isColor) {
      const tex = track(new THREE.CanvasTexture(canvas));
      if (isColor && 'encoding' in tex && THREE.sRGBEncoding) {
        tex.encoding = THREE.sRGBEncoding;
      }
      tex.needsUpdate = true;
      return tex;
    }

    // State
    let timeScale = 0.5;
    let realtimeMode = false;
    let realtimeBlending = false;
    let realtimeBlendStart = 0;
    const REALTIME_BLEND_MS = 1200;
    let showOrbits = true;
    let showLabels = true;
    let showHabitableZone = false;
    let autoOrbit = !reduced;
    let userPauseAutoOrbitUntil = 0;
    let focusedBody = null;
    let hoveredBody = null;
    let guessMap = {};
    let revealedBodyName = null;
    let destroyed = false;

    // Camera spherical orbit state
    const OVERVIEW = { yaw: -0.58, pitch: 0.56, distance: 214 };
    const TOPDOWN = { yaw: 0, pitch: 1.44, distance: 214 };
    let yaw = OVERVIEW.yaw;
    let pitch = OVERVIEW.pitch;
    let distance = OVERVIEW.distance;
    let targetYaw = OVERVIEW.yaw;
    let targetPitch = OVERVIEW.pitch;
    let targetDistance = OVERVIEW.distance;
    let minDistance = 12;
    const maxDistance = 330;
    const currentLookAt = new THREE.Vector3(0, 0, 0);
    const desiredLookAt = new THREE.Vector3(0, 0, 0);

    // Lighting
    const sunLight = new THREE.PointLight(0xfff1d6, 2.35, 0, 0);
    sunLight.position.set(0, 0, 0);
    scene.add(sunLight);
    scene.add(new THREE.HemisphereLight(0x45608f, 0x161d30, 0.4));
    scene.add(new THREE.AmbientLight(0x1f2b45, 0.3));

    // 1. Deep-space Skybox (smooth gradient, Milky Way band & soft nebulae — no baked blocky stars)
    const skyGeo = track(new THREE.SphereGeometry(1400, 40, 24));
    const skyMat = track(new THREE.MeshBasicMaterial({
      map: makeTex(createSkyboxCanvas(), true),
      side: THREE.BackSide,
      depthWrite: false
    }));
    const skyMesh = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyMesh);

    // 2. Two crisp screen-space pinpoint starfield layers (sizeAttenuation: false)
    const starTex = makeTex(createStarPointCanvas(), true);
    const starRng = mulberry32(13371);
    const starPalette = [
      [0.64, 0.80, 1.00], // O/B blue-white
      [0.84, 0.90, 1.00], // A white-blue
      [1.00, 0.99, 0.96], // F pure white
      [1.00, 0.94, 0.78], // G yellow-white
      [1.00, 0.78, 0.56]  // K/M warm amber
    ];
    function buildStarLayer(count, minBright, maxBright, pointSize, baseOpacity) {
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const r = 780 + starRng() * 540;
        const theta = starRng() * Math.PI * 2;
        const phi = Math.acos(2 * starRng() - 1);
        positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        positions[i * 3 + 1] = r * Math.cos(phi);
        positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

        const pRoll = starRng();
        const sp = pRoll < 0.16 ? starPalette[0]
          : pRoll < 0.42 ? starPalette[1]
          : pRoll < 0.72 ? starPalette[2]
          : pRoll < 0.9 ? starPalette[3] : starPalette[4];
        const bright = minBright + Math.pow(starRng(), 1.65) * (maxBright - minBright);
        colors[i * 3] = sp[0] * bright;
        colors[i * 3 + 1] = sp[1] * bright;
        colors[i * 3 + 2] = sp[2] * bright;
      }
      const geo = track(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      const mat = track(new THREE.PointsMaterial({
        size: pointSize,
        map: starTex,
        vertexColors: true,
        transparent: true,
        opacity: baseOpacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: false
      }));
      const pts = new THREE.Points(geo, mat);
      scene.add(pts);
      return { pts, mat };
    }
    buildStarLayer(4200, 0.28, 0.88, 1.4, 0.85);
    const accentStarLayer = buildStarLayer(450, 0.70, 1.00, 2.2, 0.92);
    const starMat = accentStarLayer.mat;

    // 3. Asteroid Belt (~1,650 points, r ~ 39..46)
    const beltGeo = track(new THREE.BufferGeometry());
    const astCount = 1650;
    const astPos = new Float32Array(astCount * 3);
    const astCol = new Float32Array(astCount * 3);
    const astRng = mulberry32(20261);
    for (let i = 0; i < astCount; i++) {
      const a = astRng() * Math.PI * 2;
      const r = 39 + Math.pow(astRng(), 0.92) * 7;
      const y = (astRng() + astRng() - 1) * 1.45;
      astPos[i * 3] = Math.cos(a) * r;
      astPos[i * 3 + 1] = y;
      astPos[i * 3 + 2] = Math.sin(a) * r;
      const g = 0.44 + astRng() * 0.34;
      astCol[i * 3] = g + 0.05;
      astCol[i * 3 + 1] = g + 0.02;
      astCol[i * 3 + 2] = g - 0.03;
    }
    beltGeo.setAttribute('position', new THREE.BufferAttribute(astPos, 3));
    beltGeo.setAttribute('color', new THREE.BufferAttribute(astCol, 3));
    const beltMat = track(new THREE.PointsMaterial({
      size: 0.45,
      map: starTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      sizeAttenuation: true
    }));
    const asteroidBelt = new THREE.Points(beltGeo, beltMat);
    scene.add(asteroidBelt);

    // 4. Kuiper Belt (~1,250 points, r ~ 124..144)
    const kuiperGeo = track(new THREE.BufferGeometry());
    const kCount = 1250;
    const kPos = new Float32Array(kCount * 3);
    const kCol = new Float32Array(kCount * 3);
    const kRng = mulberry32(30362);
    for (let i = 0; i < kCount; i++) {
      const a = kRng() * Math.PI * 2;
      const r = 124 + kRng() * 20;
      const y = (kRng() + kRng() - 1) * 4.8;
      kPos[i * 3] = Math.cos(a) * r;
      kPos[i * 3 + 1] = y;
      kPos[i * 3 + 2] = Math.sin(a) * r;
      const b = 0.42 + kRng() * 0.38;
      kCol[i * 3] = b * 0.74;
      kCol[i * 3 + 1] = b * 0.86;
      kCol[i * 3 + 2] = b * 1.12;
    }
    kuiperGeo.setAttribute('position', new THREE.BufferAttribute(kPos, 3));
    kuiperGeo.setAttribute('color', new THREE.BufferAttribute(kCol, 3));
    const kuiperMat = track(new THREE.PointsMaterial({
      size: 0.50,
      map: starTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.64,
      depthWrite: false,
      sizeAttenuation: true
    }));
    const kuiperBelt = new THREE.Points(kuiperGeo, kuiperMat);
    scene.add(kuiperBelt);

    // 5. Optional Habitable Zone emerald ring (22.2..32.8 around Earth's 26 sim orbit)
    const hzInner = 22.2;
    const hzOuter = 32.8;
    const hzGeo = remapRingGeometryRadialUVs(
      track(new THREE.RingGeometry(hzInner, hzOuter, 128, 1)),
      hzInner,
      hzOuter
    );
    const hzMat = track(new THREE.MeshBasicMaterial({
      map: makeTex(createHabitableZoneCanvas(), true),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    }));
    const habitableZoneMesh = new THREE.Mesh(hzGeo, hzMat);
    habitableZoneMesh.rotation.x = -Math.PI / 2;
    habitableZoneMesh.position.y = -0.05;
    habitableZoneMesh.visible = false;
    scene.add(habitableZoneMesh);

    // Custom Fresnel atmosphere helper
    function createAtmosphereMesh(radius, colorHex, power, intensity, backSide) {
      const geo = track(new THREE.SphereGeometry(radius, 36, 24));
      const mat = track(new THREE.ShaderMaterial({
        uniforms: {
          glowColor: { value: new THREE.Color(colorHex) },
          p: { value: power },
          intensity: { value: intensity }
        },
        vertexShader: [
          'varying vec3 vNormal;',
          'varying vec3 vViewDir;',
          'void main() {',
          '  vec4 worldPos = modelMatrix * vec4(position, 1.0);',
          '  vNormal = normalize(mat3(modelMatrix) * normal);',
          '  vViewDir = normalize(cameraPosition - worldPos.xyz);',
          '  gl_Position = projectionMatrix * viewMatrix * worldPos;',
          '}'
        ].join('\n'),
        fragmentShader: [
          'uniform vec3 glowColor;',
          'uniform float p;',
          'uniform float intensity;',
          'varying vec3 vNormal;',
          'varying vec3 vViewDir;',
          'void main() {',
          '  float ndotv = clamp(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0, 1.0);',
          '  float rim = pow(1.0 - ndotv, p) * intensity;',
          '  gl_FragColor = vec4(glowColor, rim);',
          '}'
        ].join('\n'),
        side: backSide ? THREE.BackSide : THREE.FrontSide,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false
      }));
      return new THREE.Mesh(geo, mat);
    }

    // 6. Build Celestial Bodies, Orbits, Trails, Hit Spheres, Beacons
    const bodyEntries = new Map();
    const hitMeshes = [];
    const glowSprites = [];
    let sunTexRef = null;
    const tempPt = { x: 0, y: 0, z: 0 };

    // Shared sphere & ring geometries
    const sphereHi = track(new THREE.SphereGeometry(1, 48, 32));
    const sphereMd = track(new THREE.SphereGeometry(1, 32, 22));
    const beaconGeo = track(new THREE.TorusGeometry(1, 0.065, 10, 48));
    const pulseGeo = track(new THREE.RingGeometry(0.84, 1.0, 48));

    // Pass 1: create groups & meshes
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      const isMoon = Boolean(b.parent && b.parent !== 'Sun');
      const isSun = b.id === 'sun';
      const pivot = new THREE.Group(); // lives at body's live position in parent space
      const tiltGroup = new THREE.Group(); // axial tilt (rings attach here)
      tiltGroup.rotation.z = (b.axialTiltDeg * Math.PI) / 180;
      pivot.add(tiltGroup);

      const textures = createPlanetTextures(b.id, b.color, b.accentColor);
      let mainMesh = null;
      let cloudMesh = null;
      let nightMesh = null;

      if (isSun) {
        const sunTex = makeTex(textures.map, true);
        sunTex.wrapS = THREE.RepeatWrapping;
        sunTex.wrapT = THREE.ClampToEdgeWrapping;
        sunTexRef = sunTex;
        const sunMat = track(new THREE.MeshBasicMaterial({ map: sunTex }));
        mainMesh = new THREE.Mesh(sphereHi, sunMat);
        mainMesh.scale.setScalar(b.radiusSim);
        tiltGroup.add(mainMesh);

        // Solar rim plasma glow
        tiltGroup.add(createAtmosphereMesh(b.radiusSim * 1.045, '#ff8f2e', 2.4, 0.9, false));

        // 3 volumetric additive corona sprites
        const s1 = new THREE.Sprite(track(new THREE.SpriteMaterial({
          map: makeTex(createGlowSpriteCanvas([
            [0, 'rgba(255,252,226,0.92)'],
            [0.24, 'rgba(255,214,116,0.52)'],
            [0.62, 'rgba(255,142,42,0.12)'],
            [1, 'rgba(255,90,10,0)']
          ]), true),
          blending: THREE.AdditiveBlending,
          transparent: true,
          depthWrite: false
        })));
        s1.scale.setScalar(b.radiusSim * 3.8);
        pivot.add(s1);

        const s2 = new THREE.Sprite(track(new THREE.SpriteMaterial({
          map: makeTex(createGlowSpriteCanvas([
            [0, 'rgba(255,180,72,0.45)'],
            [0.4, 'rgba(255,112,24,0.18)'],
            [1, 'rgba(200,52,8,0)']
          ]), true),
          blending: THREE.AdditiveBlending,
          transparent: true,
          depthWrite: false
        })));
        s2.scale.setScalar(b.radiusSim * 6.8);
        pivot.add(s2);

        const s3 = new THREE.Sprite(track(new THREE.SpriteMaterial({
          map: makeTex(createGlowSpriteCanvas([
            [0, 'rgba(255,132,36,0.18)'],
            [0.5, 'rgba(180,58,18,0.06)'],
            [1, 'rgba(120,24,6,0)']
          ]), true),
          blending: THREE.AdditiveBlending,
          transparent: true,
          depthWrite: false
        })));
        s3.scale.setScalar(b.radiusSim * 11.2);
        pivot.add(s3);

        glowSprites.push({ s1, s2, s3, base: b.radiusSim });
      } else {
        const matOpts = {
          map: makeTex(textures.map, true),
          roughness: (b.id === 'enceladus' || b.id === 'europa') ? 0.45 : (b.id === 'jupiter' || b.id === 'saturn' || b.id === 'uranus' || b.id === 'neptune' ? 0.85 : 0.78),
          metalness: 0.04
        };
        if (textures.roughness) {
          matOpts.roughnessMap = makeTex(textures.roughness, false);
          matOpts.roughness = 1.0;
        }
        const mat = track(new THREE.MeshStandardMaterial(matOpts));
        mainMesh = new THREE.Mesh(isMoon ? sphereMd : sphereHi, mat);
        mainMesh.scale.setScalar(b.radiusSim);
        tiltGroup.add(mainMesh);

        // Earth clouds + night-side golden city lights + blue Rayleigh atmosphere
        if (b.id === 'earth') {
          if (textures.clouds) {
            const cMat = track(new THREE.MeshStandardMaterial({
              map: makeTex(textures.clouds, true),
              transparent: true,
              opacity: 0.86,
              depthWrite: false,
              roughness: 0.92
            }));
            cloudMesh = new THREE.Mesh(sphereHi, cMat);
            cloudMesh.scale.setScalar(b.radiusSim * 1.02);
            tiltGroup.add(cloudMesh);
          }
          if (textures.night) {
            const nightTex = makeTex(textures.night, true);
            const nightMat = track(new THREE.ShaderMaterial({
              uniforms: {
                nightMap: { value: nightTex },
                sunPos: { value: new THREE.Vector3(0, 0, 0) }
              },
              vertexShader: [
                'varying vec2 vUv;',
                'varying vec3 vWorldNormal;',
                'varying vec3 vWorldPos;',
                'void main() {',
                '  vUv = uv;',
                '  vec4 wp = modelMatrix * vec4(position, 1.0);',
                '  vWorldPos = wp.xyz;',
                '  vWorldNormal = normalize(mat3(modelMatrix) * normal);',
                '  gl_Position = projectionMatrix * viewMatrix * wp;',
                '}'
              ].join('\n'),
              fragmentShader: [
                'uniform sampler2D nightMap;',
                'uniform vec3 sunPos;',
                'varying vec2 vUv;',
                'varying vec3 vWorldNormal;',
                'varying vec3 vWorldPos;',
                'void main() {',
                '  vec3 toSun = normalize(sunPos - vWorldPos);',
                '  float ndl = dot(normalize(vWorldNormal), toSun);',
                '  float nightMask = 1.0 - smoothstep(-0.26, 0.12, ndl);',
                '  vec3 col = texture2D(nightMap, vUv).rgb;',
                '  gl_FragColor = vec4(col * nightMask * 1.45, nightMask * length(col));',
                '}'
              ].join('\n'),
              blending: THREE.AdditiveBlending,
              transparent: true,
              depthWrite: false
            }));
            nightMesh = new THREE.Mesh(sphereHi, nightMat);
            nightMesh.scale.setScalar(b.radiusSim * 1.006);
            tiltGroup.add(nightMesh);
          }
          tiltGroup.add(createAtmosphereMesh(b.radiusSim * 1.075, '#4aa8ff', 2.8, 0.72, false));
          tiltGroup.add(createAtmosphereMesh(b.radiusSim * 1.14, '#2563eb', 4.2, 0.35, true));
          // Same satellite Earth as Earthdle / Earth Trivia (shared globe engine)
          if (window.CGGlobe && typeof window.CGGlobe.applySimEarth === 'function') {
            window.CGGlobe.applySimEarth(THREE, {
              renderer: renderer,
              material: mat,
              nightMaterial: nightMesh ? nightMesh.material : null,
              isDisposed: function () { return destroyed; }
            });
          }
        } else if (b.id === 'venus') {
          tiltGroup.add(createAtmosphereMesh(b.radiusSim * 1.06, '#f6c87a', 3.0, 0.56, false));
        } else if (b.id === 'mars') {
          tiltGroup.add(createAtmosphereMesh(b.radiusSim * 1.045, '#e89b6e', 3.6, 0.36, false));
        } else if (b.id === 'titan') {
          tiltGroup.add(createAtmosphereMesh(b.radiusSim * 1.14, '#f59e0b', 2.4, 0.72, false));
        } else if (b.id === 'neptune') {
          tiltGroup.add(createAtmosphereMesh(b.radiusSim * 1.06, '#60a5fa', 3.2, 0.42, false));
        } else if (b.id === 'uranus') {
          tiltGroup.add(createAtmosphereMesh(b.radiusSim * 1.05, '#7dd3fc', 3.5, 0.34, false));
        }

        // Saturn's iconic ring system with radially remapped UVs
        if (b.id === 'saturn') {
          const innerR = b.radiusSim * 1.32;
          const outerR = b.radiusSim * 2.42;
          const rGeo = remapRingGeometryRadialUVs(
            track(new THREE.RingGeometry(innerR, outerR, 112, 1)),
            innerR,
            outerR
          );
          const rMat = track(new THREE.MeshBasicMaterial({
            map: makeTex(createSaturnRingCanvas(), true),
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.94,
            depthWrite: false
          }));
          const ring = new THREE.Mesh(rGeo, rMat);
          ring.rotation.x = Math.PI / 2;
          tiltGroup.add(ring);
        }

        // Uranus's faint icy tilted ring
        if (b.id === 'uranus') {
          const innerR = b.radiusSim * 1.48;
          const outerR = b.radiusSim * 1.98;
          const rGeo = remapRingGeometryRadialUVs(
            track(new THREE.RingGeometry(innerR, outerR, 84, 1)),
            innerR,
            outerR
          );
          const rMat = track(new THREE.MeshBasicMaterial({
            map: makeTex(createUranusRingCanvas(), true),
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.78,
            depthWrite: false
          }));
          const ring = new THREE.Mesh(rGeo, rMat);
          ring.rotation.x = Math.PI / 2;
          tiltGroup.add(ring);
        }
      }

      // Slightly enlarged invisible hit sphere so tiny moons are effortless to click
      const hitRadius = b.id === 'sun' ? b.radiusSim * 1.12
        : isMoon ? Math.max(b.radiusSim * 2.7, 1.05)
        : Math.max(b.radiusSim * 1.55, 1.85);
      const hitMat = track(new THREE.MeshBasicMaterial({
        visible: false
      }));
      const hitMesh = new THREE.Mesh(sphereMd, hitMat);
      hitMesh.scale.setScalar(hitRadius);
      hitMesh.userData = { body: b };
      pivot.add(hitMesh);
      hitMeshes.push(hitMesh);

      // Glowing beacon indicator ring (for guess states & reveal)
      const beaconMat = track(new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      }));
      const beaconRing = new THREE.Mesh(beaconGeo, beaconMat);
      beaconRing.scale.setScalar(b.id === 'saturn' ? b.radiusSim * 2.7 : Math.max(b.radiusSim * 1.58, 1.15));
      beaconRing.rotation.x = Math.PI / 2;
      beaconRing.visible = false;
      pivot.add(beaconRing);

      // Hover reticle ring
      const hoverMat = track(new THREE.MeshBasicMaterial({
        color: 0xe2e8f0,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      }));
      const hoverRing = new THREE.Mesh(beaconGeo, hoverMat);
      hoverRing.scale.setScalar(b.id === 'saturn' ? b.radiusSim * 2.58 : Math.max(b.radiusSim * 1.42, 0.95));
      hoverRing.rotation.x = Math.PI / 2;
      hoverRing.visible = false;
      pivot.add(hoverRing);

      const angle = INITIAL_ANGLES[b.id] !== undefined ? INITIAL_ANGLES[b.id] : (i * 1.37) % (Math.PI * 2);

      bodyEntries.set(b.id, {
        body: b,
        isMoon,
        isSun,
        pivot,
        tiltGroup,
        mainMesh,
        cloudMesh,
        nightMesh,
        hitMesh,
        beaconRing,
        beaconMat,
        hoverRing,
        angle,
        orbitLine: null,
        orbitMat: null,
        trailLine: null,
        trailMat: null,
        trailGeo: null,
        trailPositions: null,
        trailBaseColor: new THREE.Color(b.accentColor || b.color),
        parentEntry: null,
        worldPos: new THREE.Vector3(),
        heatTier: null,
        isRevealed: false
      });
    }

    // Pass 2: attach pivots to parent pivots (or scene) and create orbits + trails
    const trailSegments = 40;
    bodyEntries.forEach((entry) => {
      const b = entry.body;
      let parentContainer = scene;
      if (b.parent && b.parent !== 'Sun') {
        const pBody = findBody(b.parent);
        if (pBody && bodyEntries.has(pBody.id)) {
          entry.parentEntry = bodyEntries.get(pBody.id);
          parentContainer = entry.parentEntry.pivot;
        }
      }
      parentContainer.add(entry.pivot);

      if (b.orbitRadiusSim > 0) {
        // Orbit ellipse
        const segs = entry.isMoon ? 96 : 168;
        const pts = [];
        for (let s = 0; s <= segs; s++) {
          computeLocalOrbitPoint(b, (s / segs) * Math.PI * 2, tempPt);
          pts.push(new THREE.Vector3(tempPt.x, tempPt.y, tempPt.z));
        }
        const oGeo = track(new THREE.BufferGeometry().setFromPoints(pts));
        const defaultColor = entry.isMoon ? 0x64748b : 0x5c7ea8;
        const oMat = track(new THREE.LineBasicMaterial({
          color: defaultColor,
          transparent: true,
          opacity: entry.isMoon ? 0.16 : 0.30,
          depthWrite: false
        }));
        const oLine = new THREE.Line(oGeo, oMat);
        parentContainer.add(oLine);
        entry.orbitLine = oLine;
        entry.orbitMat = oMat;

        // Motion trail arc behind heliocentric bodies (and subtle for moons)
        if (!entry.isMoon) {
          const tPositions = new Float32Array((trailSegments + 1) * 3);
          const tColors = new Float32Array((trailSegments + 1) * 3);
          const tGeo = track(new THREE.BufferGeometry());
          tGeo.setAttribute('position', new THREE.BufferAttribute(tPositions, 3));
          tGeo.setAttribute('color', new THREE.BufferAttribute(tColors, 3));
          const tMat = track(new THREE.LineBasicMaterial({
            vertexColors: true,
            transparent: true,
            opacity: 0.68,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          }));
          const tLine = new THREE.Line(tGeo, tMat);
          parentContainer.add(tLine);
          entry.trailLine = tLine;
          entry.trailMat = tMat;
          entry.trailGeo = tGeo;
          entry.trailPositions = tPositions;
          entry.trailColors = tColors;
        }
      }

      // Initialize position
      computeLocalOrbitPoint(b, entry.angle, tempPt);
      entry.pivot.position.set(tempPt.x, tempPt.y, tempPt.z);
    });

    function updateTrails() {
      bodyEntries.forEach((entry) => {
        if (!entry.trailLine || !entry.trailPositions) return;
        const b = entry.body;
        const dir = b.orbitSpeed >= 0 ? -1 : 1;
        const span = Math.min(0.68, Math.max(0.24, Math.abs(b.orbitSpeed) * 4.2 + 0.18));
        const col = entry.heatTier && HEAT_COLORS[entry.heatTier]
          ? new THREE.Color(HEAT_COLORS[entry.heatTier])
          : entry.trailBaseColor;
        for (let i = 0; i <= trailSegments; i++) {
          const frac = i / trailSegments; // 0 = head, 1 = tail
          const ang = entry.angle + dir * frac * span;
          computeLocalOrbitPoint(b, ang, tempPt);
          entry.trailPositions[i * 3] = tempPt.x;
          entry.trailPositions[i * 3 + 1] = tempPt.y;
          entry.trailPositions[i * 3 + 2] = tempPt.z;
          const fade = Math.pow(1 - frac, 2.0);
          entry.trailColors[i * 3] = col.r * fade;
          entry.trailColors[i * 3 + 1] = col.g * fade;
          entry.trailColors[i * 3 + 2] = col.b * fade;
        }
        entry.trailGeo.attributes.position.needsUpdate = true;
        entry.trailGeo.attributes.color.needsUpdate = true;
      });
    }
    updateTrails();

    // Expanding pulse shockwave rings
    const activePulses = [];
    function spawnPulse(bodyName, colorHex) {
      const b = findBody(bodyName);
      if (!b) return;
      const entry = bodyEntries.get(b.id);
      if (!entry) return;
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(colorHex || '#38bdf8'),
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(pulseGeo, mat);
      const baseScale = Math.max(b.radiusSim * 1.45, entry.isMoon ? 1.25 : 2.1);
      mesh.scale.setScalar(baseScale);
      scene.add(mesh);
      activePulses.push({
        mesh,
        mat,
        entry,
        age: 0,
        duration: 1.15,
        startScale: baseScale,
        endScale: baseScale * (entry.isMoon ? 4.4 : 4.8)
      });
    }

    // HTML labels overlay
    const labelOverlay = createLabelOverlay(rootEl, bodies, {
      onClick(b) {
        focusBody(b.id);
      },
      onDblClick(b) {
        onQuickGuess(b);
      },
      onHover(b) {
        setHovered(b);
      }
    });

    function refreshOrbitAndBeaconStates() {
      const gm = guessMap || {};
      const revLower = revealedBodyName ? String(revealedBodyName).toLowerCase() : null;
      const focusedParentId = focusedBody
        ? (focusedBody.parent && focusedBody.parent !== 'Sun' ? (findBody(focusedBody.parent) || {}).id : focusedBody.id)
        : null;

      bodyEntries.forEach((entry) => {
        const b = entry.body;
        const tier = gm[b.name] || gm[b.id] || null;
        const isRev = Boolean(revLower && (b.name.toLowerCase() === revLower || b.id === revLower));
        entry.heatTier = tier;
        entry.isRevealed = isRev;

        if (isRev) {
          entry.beaconRing.visible = true;
          entry.beaconMat.color.set(HEAT_COLORS.win);
        } else if (tier && HEAT_COLORS[tier]) {
          entry.beaconRing.visible = true;
          entry.beaconMat.color.set(HEAT_COLORS[tier]);
        } else {
          entry.beaconRing.visible = false;
        }

        if (entry.orbitMat) {
          if (isRev) {
            entry.orbitMat.color.set(HEAT_COLORS.win);
            entry.orbitMat.opacity = 0.88;
          } else if (tier && HEAT_COLORS[tier]) {
            entry.orbitMat.color.set(HEAT_COLORS[tier]);
            entry.orbitMat.opacity = 0.78;
          } else if (entry.isMoon) {
            const parentMatch = focusedParentId && entry.parentEntry && entry.parentEntry.body.id === focusedParentId;
            entry.orbitMat.color.setHex(parentMatch ? 0x7dd3fc : 0x64748b);
            entry.orbitMat.opacity = parentMatch ? 0.52 : 0.16;
          } else {
            const isFoc = focusedBody && focusedBody.id === b.id;
            entry.orbitMat.color.setHex(isFoc ? 0x7dd3fc : 0x5c7ea8);
            entry.orbitMat.opacity = isFoc ? 0.62 : 0.30;
          }
        }
      });
      labelOverlay.updateStates(guessMap, revealedBodyName, focusedBody, hoveredBody);
    }

    function setHovered(b) {
      const next = b || null;
      const changed = (next && next.id) !== (hoveredBody && hoveredBody.id);
      if (!changed) return;
      if (hoveredBody && bodyEntries.has(hoveredBody.id)) {
        bodyEntries.get(hoveredBody.id).hoverRing.visible = false;
      }
      hoveredBody = next;
      if (hoveredBody && bodyEntries.has(hoveredBody.id)) {
        bodyEntries.get(hoveredBody.id).hoverRing.visible = true;
      }
      renderer.domElement.classList.toggle('is-hovering', Boolean(hoveredBody));
      labelOverlay.updateStates(guessMap, revealedBodyName, focusedBody, hoveredBody);
      onHover(hoveredBody);
    }

    // Raycasting & pointer controls
    const raycaster = new THREE.Raycaster();
    const pointerNDC = new THREE.Vector2();
    const activePointers = new Map();
    let isDragging = false;
    let downX = 0;
    let downY = 0;
    let lastX = 0;
    let lastY = 0;
    let maxMoveDist = 0;
    let lastPinchDist = null;
    let lastHoverTime = 0;

    function raycastBody(clientX, clientY) {
      const rect = renderer.domElement.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNDC, camera);
      const hits = raycaster.intersectObjects(hitMeshes, false);
      if (!hits.length) return null;
      // Prefer smallest body (e.g. moon in front of or near a planet) if very close in depth
      const firstDist = hits[0].distance;
      let best = hits[0];
      for (let i = 1; i < hits.length; i++) {
        if (hits[i].distance - firstDist < 3.5) {
          const rBest = best.object.userData.body.radiusSim;
          const rCur = hits[i].object.userData.body.radiusSim;
          if (rCur < rBest) best = hits[i];
        }
      }
      return best.object.userData.body || null;
    }

    function onPointerDown(e) {
      if (e.button !== undefined && e.button !== 0) return;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activePointers.size === 1) {
        isDragging = true;
        downX = lastX = e.clientX;
        downY = lastY = e.clientY;
        maxMoveDist = 0;
        lastPinchDist = null;
        renderer.domElement.classList.add('is-dragging');
      } else if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      }
      try {
        renderer.domElement.setPointerCapture(e.pointerId);
      } catch (_) {}
    }

    function onPointerMove(e) {
      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        const d = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (lastPinchDist && d > 0) {
          const ratio = lastPinchDist / d;
          targetDistance = clamp(targetDistance * ratio, minDistance, maxDistance);
          userPauseAutoOrbitUntil = performance.now() + 3000;
        }
        lastPinchDist = d;
        maxMoveDist = 999;
        return;
      }

      if (isDragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        const total = Math.hypot(e.clientX - downX, e.clientY - downY);
        if (total > maxMoveDist) maxMoveDist = total;
        if (maxMoveDist > 3) {
          targetYaw -= dx * 0.0065;
          targetPitch = clamp(targetPitch + dy * 0.0058, -1.46, 1.46);
          userPauseAutoOrbitUntil = performance.now() + 3500;
        }
        return;
      }

      const now = performance.now();
      if (now - lastHoverTime > 28) {
        lastHoverTime = now;
        setHovered(raycastBody(e.clientX, e.clientY));
      }
    }

    function onPointerUp(e) {
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) lastPinchDist = null;
      if (isDragging && activePointers.size === 0) {
        isDragging = false;
        renderer.domElement.classList.remove('is-dragging');
        if (maxMoveDist <= 6) {
          const hit = raycastBody(e.clientX, e.clientY);
          if (hit) {
            focusBody(hit.id);
          }
        }
      }
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch (_) {}
    }

    function onPointerLeave() {
      if (!isDragging) setHovered(null);
    }

    function onWheel(e) {
      e.preventDefault();
      const factor = Math.exp(clamp(e.deltaY, -180, 180) * 0.0014);
      targetDistance = clamp(targetDistance * factor, minDistance, maxDistance);
    }

    function onDblClick(e) {
      if (maxMoveDist > 8) return;
      const hit = raycastBody(e.clientX, e.clientY);
      if (hit) {
        onQuickGuess(hit);
      }
    }

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
    renderer.domElement.addEventListener('dblclick', onDblClick);

    function notifyFocusChange(prevId) {
      const nextId = focusedBody ? focusedBody.id : null;
      if (nextId !== prevId) {
        onFocusChange(focusedBody);
      }
    }

    // Public API methods
    function focusBody(idOrName, fOpts) {
      if (!idOrName) {
        resetView(fOpts);
        return;
      }
      const b = findBody(idOrName);
      if (!b || !bodyEntries.has(b.id)) return;
      const prevId = focusedBody ? focusedBody.id : null;
      focusedBody = b;
      const entry = bodyEntries.get(b.id);
      minDistance = Math.max(b.radiusSim * 2.15, entry.isMoon ? 1.55 : 2.8);
      const desiredDist = b.id === 'saturn'
        ? b.radiusSim * 6.0
        : b.id === 'uranus'
          ? b.radiusSim * 5.1
          : b.id === 'sun'
            ? b.radiusSim * 4.5
            : Math.max(b.radiusSim * 4.1, entry.isMoon ? 2.55 : 4.2);
      targetDistance = clamp(desiredDist, minDistance, maxDistance);
      targetPitch = clamp(targetPitch, 0.14, 0.62);
      if (fOpts && fOpts.instant) {
        scene.updateMatrixWorld(true);
        entry.pivot.getWorldPosition(entry.worldPos);
        currentLookAt.copy(entry.worldPos);
        desiredLookAt.copy(entry.worldPos);
        yaw = targetYaw;
        pitch = targetPitch;
        distance = targetDistance;
      }
      refreshOrbitAndBeaconStates();
      notifyFocusChange(prevId);
    }

    function resetView(rOpts) {
      const prevId = focusedBody ? focusedBody.id : null;
      focusedBody = null;
      minDistance = 12;
      targetYaw = OVERVIEW.yaw;
      targetPitch = OVERVIEW.pitch;
      targetDistance = OVERVIEW.distance;
      desiredLookAt.set(0, 0, 0);
      if (rOpts && rOpts.instant) {
        yaw = targetYaw;
        pitch = targetPitch;
        distance = targetDistance;
        currentLookAt.set(0, 0, 0);
      }
      refreshOrbitAndBeaconStates();
      notifyFocusChange(prevId);
    }

    function setTopDownView() {
      const prevId = focusedBody ? focusedBody.id : null;
      focusedBody = null;
      minDistance = 12;
      targetYaw = TOPDOWN.yaw;
      targetPitch = TOPDOWN.pitch;
      targetDistance = TOPDOWN.distance;
      desiredLookAt.set(0, 0, 0);
      refreshOrbitAndBeaconStates();
      notifyFocusChange(prevId);
    }

    function beginRealtimeBlend(instant) {
      const ts = Date.now();
      if (reduced || instant) {
        realtimeBlending = false;
        bodyEntries.forEach((entry) => {
          const b = entry.body;
          if (b.orbitRadiusSim > 0) {
            entry.angle = computeRealtimeAngle(b, ts);
            computeLocalOrbitPoint(b, entry.angle, tempPt);
            entry.pivot.position.set(tempPt.x, tempPt.y, tempPt.z);
          }
        });
        updateTrails();
        return;
      }
      realtimeBlendStart = performance.now();
      realtimeBlending = true;
      bodyEntries.forEach((entry) => {
        const b = entry.body;
        if (b.orbitRadiusSim > 0) {
          const target = computeRealtimeAngle(b, ts);
          entry.rtStartAngle = entry.angle;
          entry.rtDelta = shortestAngleDelta(entry.angle, target);
        }
      });
    }

    function setTimeScale(scale) {
      const n = Number(scale);
      if (Number.isFinite(n) && n >= 0) {
        realtimeMode = false;
        realtimeBlending = false;
        timeScale = n;
      }
    }

    function setRealtime(enabled, rOpts) {
      const next = Boolean(enabled);
      const wasRealtime = realtimeMode;
      realtimeMode = next;
      if (realtimeMode && !wasRealtime) {
        beginRealtimeBlend(Boolean(rOpts && rOpts.instant));
      } else if (!realtimeMode) {
        realtimeBlending = false;
      }
    }

    function isRealtime() {
      return realtimeMode;
    }

    function getTimeScale() {
      return realtimeMode ? 'realtime' : timeScale;
    }

    function setShowOrbits(bool) {
      showOrbits = Boolean(bool);
      bodyEntries.forEach((entry) => {
        if (entry.orbitLine) entry.orbitLine.visible = showOrbits;
        if (entry.trailLine) entry.trailLine.visible = showOrbits;
      });
    }

    function setShowLabels(bool) {
      showLabels = Boolean(bool);
      labelOverlay.layer.style.display = showLabels ? '' : 'none';
    }

    function setShowHabitableZone(bool) {
      showHabitableZone = Boolean(bool);
      habitableZoneMesh.visible = showHabitableZone;
    }

    function setAutoOrbit(bool) {
      autoOrbit = Boolean(bool);
    }

    function setGuessStates(nextGuessMap, nextRevealed) {
      guessMap = nextGuessMap && typeof nextGuessMap === 'object' ? Object.assign({}, nextGuessMap) : {};
      revealedBodyName = nextRevealed || null;
      refreshOrbitAndBeaconStates();
    }

    function setViewportOffset(offsetPx) {
      const next = Number(offsetPx);
      viewportOffsetX = Number.isFinite(next) ? next : 0;
      applyCameraProjection();
    }

    function resize() {
      if (destroyed) return;
      width = Math.max(1, rootEl.clientWidth || 1);
      height = Math.max(1, rootEl.clientHeight || 1);
      applyCameraProjection();
      renderer.setSize(width, height, false);
    }

    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (resizeObserver) resizeObserver.observe(rootEl);
    window.addEventListener('resize', resize);

    // Animation loop
    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    const projVec = new THREE.Vector3();
    const camPosVec = new THREE.Vector3();

    function tick(now) {
      if (destroyed) return;
      rafId = requestAnimationFrame(tick);

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;
      const simDt = realtimeMode ? 0 : dt * timeScale;
      const nowEpochMs = realtimeMode ? Date.now() : 0;
      let rtEase = 1;
      if (realtimeMode && realtimeBlending) {
        const rawT = clamp((now - realtimeBlendStart) / REALTIME_BLEND_MS, 0, 1);
        rtEase = easeInOutCubic(rawT);
        if (rawT >= 1) realtimeBlending = false;
      }

      // Advance orbits & rotations
      bodyEntries.forEach((entry) => {
        const b = entry.body;
        if (b.orbitRadiusSim > 0) {
          if (realtimeMode) {
            if (realtimeBlending && entry.rtStartAngle !== undefined) {
              entry.angle = entry.rtStartAngle + entry.rtDelta * rtEase;
            } else {
              entry.angle = computeRealtimeAngle(b, nowEpochMs);
            }
          } else {
            entry.angle += b.orbitSpeed * simDt;
          }
          computeLocalOrbitPoint(b, entry.angle, tempPt);
          entry.pivot.position.set(tempPt.x, tempPt.y, tempPt.z);
        }
        if (entry.mainMesh) {
          entry.mainMesh.rotation.y += b.rotationSpeed * (realtimeMode ? dt * 0.04 : (simDt > 0 ? simDt : dt * 0.08));
        }
        if (entry.cloudMesh) {
          entry.cloudMesh.rotation.y += b.rotationSpeed * 1.18 * (realtimeMode ? dt * 0.05 : (simDt > 0 ? simDt : dt * 0.1));
        }
      });

      if (simDt > 0 || realtimeMode) {
        updateTrails();
        if (simDt > 0) {
          asteroidBelt.rotation.y += 0.007 * simDt;
          kuiperBelt.rotation.y += 0.002 * simDt;
        }
      }

      // Sun boiling texture drift & soft corona breathing
      if (sunTexRef) {
        sunTexRef.offset.x = (sunTexRef.offset.x + dt * (reduced ? 0.004 : 0.012)) % 1;
      }
      if (glowSprites.length && !reduced) {
        const pulse = 1 + Math.sin(elapsed * 1.65) * 0.032;
        const gs = glowSprites[0];
        gs.s1.scale.setScalar(gs.base * 3.8 * pulse);
        gs.s2.scale.setScalar(gs.base * 6.8 * (1 + Math.cos(elapsed * 1.1) * 0.04));
      }
      if (!reduced) {
        starMat.opacity = 0.86 + Math.sin(elapsed * 1.2) * 0.07;
      }

      // Gentle auto-orbit
      if (autoOrbit && !isDragging && now > userPauseAutoOrbitUntil) {
        const speed = focusedBody ? 0.055 : 0.028;
        targetYaw += speed * dt;
      }

      // Update world matrices once so camera & labels track live positions cleanly
      scene.updateMatrixWorld(true);
      bodyEntries.forEach((entry) => {
        entry.pivot.getWorldPosition(entry.worldPos);
      });

      // Live tracking of focused body
      if (focusedBody && bodyEntries.has(focusedBody.id)) {
        desiredLookAt.copy(bodyEntries.get(focusedBody.id).worldPos);
      } else {
        desiredLookAt.set(0, 0, 0);
      }

      const camSmooth = 1 - Math.exp(-dt * 6.5);
      currentLookAt.lerp(desiredLookAt, camSmooth);
      yaw = lerp(yaw, targetYaw, camSmooth);
      pitch = lerp(pitch, targetPitch, camSmooth);
      distance = lerp(distance, targetDistance, camSmooth);

      const cosP = Math.cos(pitch);
      camera.position.set(
        currentLookAt.x + distance * cosP * Math.sin(yaw),
        currentLookAt.y + distance * Math.sin(pitch),
        currentLookAt.z + distance * cosP * Math.cos(yaw)
      );
      camera.lookAt(currentLookAt);
      camPosVec.copy(camera.position);

      // Billboard beacons & pulse shockwaves
      bodyEntries.forEach((entry) => {
        if (entry.beaconRing.visible) {
          entry.beaconRing.lookAt(camPosVec);
          if (entry.isRevealed) {
            const p = 1 + Math.sin(elapsed * 4.5) * 0.14;
            const base = entry.body.id === 'saturn' ? entry.body.radiusSim * 2.7 : Math.max(entry.body.radiusSim * 1.62, 1.18);
            entry.beaconRing.scale.setScalar(base * p);
          }
        }
        if (entry.hoverRing.visible) {
          entry.hoverRing.lookAt(camPosVec);
        }
      });

      for (let i = activePulses.length - 1; i >= 0; i--) {
        const pl = activePulses[i];
        pl.age += dt;
        const t = pl.age / pl.duration;
        if (t >= 1) {
          scene.remove(pl.mesh);
          pl.mat.dispose();
          activePulses.splice(i, 1);
          continue;
        }
        const ease = 1 - Math.pow(1 - t, 3);
        pl.mesh.position.copy(pl.entry.worldPos);
        pl.mesh.lookAt(camPosVec);
        pl.mesh.scale.setScalar(lerp(pl.startScale, pl.endScale, ease));
        pl.mat.opacity = (1 - t) * 0.92;
      }

      renderer.render(scene, camera);

      // Update projected 2D HTML labels
      if (showLabels) {
        const focusedParentId = focusedBody
          ? (focusedBody.parent && focusedBody.parent !== 'Sun' ? (findBody(focusedBody.parent) || {}).id : focusedBody.id)
          : null;

        bodyEntries.forEach((entry) => {
          const chip = labelOverlay.chips.get(entry.body.id);
          if (!chip) return;

          const b = entry.body;
          const distToCam = entry.worldPos.distanceTo(camPosVec);
          const isImportant = Boolean(
            entry.isRevealed ||
            entry.heatTier ||
            (focusedBody && focusedBody.id === b.id) ||
            (hoveredBody && hoveredBody.id === b.id)
          );

          let visible = true;
          if (entry.isMoon && !isImportant) {
            const parentMatch = focusedParentId && entry.parentEntry && entry.parentEntry.body.id === focusedParentId;
            visible = Boolean(parentMatch || distToCam < 34);
          }

          if (!visible) {
            chip.el.classList.add('is-hidden');
            return;
          }

          // Project label slightly above the globe
          projVec.copy(entry.worldPos);
          projVec.y += b.radiusSim * 1.18 + (entry.isMoon ? 0.45 : 0.85);
          projVec.project(camera);

          if (projVec.z < -1 || projVec.z > 1) {
            chip.el.classList.add('is-hidden');
            return;
          }
          const sx = (projVec.x * 0.5 + 0.5) * width;
          const sy = (-projVec.y * 0.5 + 0.5) * height;
          if (sx < -40 || sx > width + 40 || sy < -30 || sy > height + 30) {
            chip.el.classList.add('is-hidden');
            return;
          }

          chip.el.classList.remove('is-hidden');
          chip.el.style.transform = 'translate3d(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px,0) translate(-50%,-100%)';
        });
      }
    }

    refreshOrbitAndBeaconStates();
    rafId = requestAnimationFrame(tick);

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      cancelAnimationFrame(rafId);
      if (resizeObserver) resizeObserver.disconnect();
      window.removeEventListener('resize', resize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('dblclick', onDblClick);
      for (let i = 0; i < activePulses.length; i++) {
        scene.remove(activePulses[i].mesh);
        activePulses[i].mat.dispose();
      }
      activePulses.length = 0;
      labelOverlay.destroy();
      for (let i = 0; i < disposables.length; i++) {
        try {
          if (disposables[i] && typeof disposables[i].dispose === 'function') disposables[i].dispose();
        } catch (_) {}
      }
      try {
        renderer.dispose();
      } catch (_) {}
      if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
    }

    return {
      focusBody,
      resetView,
      setTopDownView,
      setTimeScale,
      setRealtime,
      isRealtime,
      getTimeScale,
      setShowOrbits,
      setShowLabels,
      setShowHabitableZone,
      setAutoOrbit,
      setGuessStates,
      setViewportOffset,
      pulseBody: spawnPulse,
      getFocusedBody: () => focusedBody,
      isWebGL: () => true,
      resize,
      destroy
    };
  }

  /* ------------------------------------------------------------------------
   * High-Craft 2D Canvas Fallback Simulation Engine
   * ------------------------------------------------------------------------ */
  function createFallback2DSim(rootEl, bodies, opts) {
    const reduced = prefersReducedMotion();
    const findBody = makeLookup(bodies);
    const onHover = typeof opts.onHover === 'function' ? opts.onHover : () => {};
    const onFocusChange = typeof opts.onFocusChange === 'function' ? opts.onFocusChange : () => {};
    const onQuickGuess = typeof opts.onQuickGuess === 'function' ? opts.onQuickGuess : () => {};

    const canvas = document.createElement('canvas');
    canvas.className = 'st-sim-canvas';
    rootEl.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    let width = Math.max(1, rootEl.clientWidth || 800);
    let height = Math.max(1, rootEl.clientHeight || 600);
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    let timeScale = 0.5;
    let realtimeMode = false;
    let realtimeBlending = false;
    let realtimeBlendStart = 0;
    const REALTIME_BLEND_MS = 1200;
    let showOrbits = true;
    let showLabels = true;
    let showHabitableZone = false;
    let autoOrbit = !reduced;
    let focusedBody = null;
    let hoveredBody = null;
    let guessMap = {};
    let revealedBodyName = null;
    let destroyed = false;

    let yaw = -0.45;
    let targetYaw = -0.45;
    let pitch = 0.56;
    let targetPitch = 0.56;
    let zoom = 1.0;
    let targetZoom = 1.0;
    let camX = 0, camZ = 0;
    let targetCamX = 0, targetCamZ = 0;
    let viewportOffsetX = 0;
    let userPauseUntil = 0;

    // Stars (crisp 0.35-1.05px pinpoints)
    const starRng = mulberry32(42424);
    const stars = [];
    for (let i = 0; i < 420; i++) {
      stars.push({
        x: starRng(),
        y: starRng(),
        r: 0.35 + Math.pow(starRng(), 2.2) * 0.70,
        a: 0.25 + starRng() * 0.7,
        phase: starRng() * Math.PI * 2,
        tint: starRng() < 0.2 ? '#b8d8ff' : (starRng() < 0.85 ? '#f1f5f9' : '#fed7aa')
      });
    }

    // Belt dust dots
    const beltDots = [];
    const astRng = mulberry32(80808);
    for (let i = 0; i < 480; i++) {
      beltDots.push({ r: 39 + astRng() * 7, a: astRng() * Math.PI * 2, col: 'rgba(182,168,150,0.48)' });
    }
    for (let i = 0; i < 320; i++) {
      beltDots.push({ r: 124 + astRng() * 20, a: astRng() * Math.PI * 2, col: 'rgba(148,184,232,0.34)' });
    }

    const entries = bodies.map((b, i) => ({
      body: b,
      isMoon: Boolean(b.parent && b.parent !== 'Sun'),
      isSun: b.id === 'sun',
      angle: INITIAL_ANGLES[b.id] !== undefined ? INITIAL_ANGLES[b.id] : i * 1.4,
      wx: 0, wy: 0, wz: 0,
      sx: 0, sy: 0, sr: 4, depth: 0
    }));
    const entryById = new Map(entries.map((e) => [e.body.id, e]));
    const pulses = [];
    const tempPt = { x: 0, y: 0, z: 0 };

    const labelOverlay = createLabelOverlay(rootEl, bodies, {
      onClick(b) { focusBody(b.id); },
      onDblClick(b) { onQuickGuess(b); },
      onHover(b) { setHovered(b); }
    });

    function resize() {
      if (destroyed) return;
      width = Math.max(1, rootEl.clientWidth || 1);
      height = Math.max(1, rootEl.clientHeight || 1);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }
    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(rootEl);
    window.addEventListener('resize', resize);

    function project(wx, wy, wz) {
      const rx = wx - camX;
      const rz = wz - camZ;
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const px = rx * cosY - rz * sinY;
      const pz = rx * sinY + rz * cosY;
      const baseScale = (Math.min(width, height) / 292) * zoom;
      const tiltCos = Math.max(0.24, Math.sin(pitch));
      const sy = height * 0.5 + (pz * tiltCos - wy * Math.cos(pitch)) * baseScale;
      const sx = (width * 0.5 - viewportOffsetX) + px * baseScale;
      return { sx, sy, scale: baseScale, depth: pz };
    }

    function hitTest(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      let best = null;
      let bestD = Infinity;
      for (let i = 0; i < entries.length; i++) {
        const e = entries[i];
        const hitR = Math.max(e.sr * 1.4, e.isMoon ? 12 : 16);
        const d = Math.hypot(x - e.sx, y - e.sy);
        if (d <= hitR && d < bestD) {
          bestD = d;
          best = e.body;
        }
      }
      return best;
    }

    function setHovered(b) {
      const next = b || null;
      if ((next && next.id) === (hoveredBody && hoveredBody.id)) return;
      hoveredBody = next;
      canvas.classList.toggle('is-hovering', Boolean(hoveredBody));
      labelOverlay.updateStates(guessMap, revealedBodyName, focusedBody, hoveredBody);
      onHover(hoveredBody);
    }

    let dragging = false, downX = 0, downY = 0, lastX = 0, lastY = 0, maxMove = 0;
    function onDown(e) {
      if (e.button !== undefined && e.button !== 0) return;
      dragging = true;
      downX = lastX = e.clientX;
      downY = lastY = e.clientY;
      maxMove = 0;
      canvas.classList.add('is-dragging');
    }
    function onMove(e) {
      if (dragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        maxMove = Math.max(maxMove, Math.hypot(e.clientX - downX, e.clientY - downY));
        if (maxMove > 3) {
          targetYaw += dx * 0.006;
          targetPitch = clamp(targetPitch + dy * 0.005, 0.25, 1.54);
          userPauseUntil = performance.now() + 3000;
        }
      } else {
        setHovered(hitTest(e.clientX, e.clientY));
      }
    }
    function onUp(e) {
      if (dragging && maxMove <= 6) {
        const hit = hitTest(e.clientX, e.clientY);
        if (hit) { focusBody(hit.id); }
      }
      dragging = false;
      canvas.classList.remove('is-dragging');
    }
    function onWheel(e) {
      e.preventDefault();
      targetZoom = clamp(targetZoom * Math.exp(-clamp(e.deltaY, -160, 160) * 0.0018), 0.72, 12);
    }
    function onDbl(e) {
      if (maxMove > 8) return;
      const hit = hitTest(e.clientX, e.clientY);
      if (hit) onQuickGuess(hit);
    }

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointerleave', () => { dragging = false; canvas.classList.remove('is-dragging'); setHovered(null); });
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('dblclick', onDbl);

    function notifyFocusChange2D(prevId) {
      const nextId = focusedBody ? focusedBody.id : null;
      if (nextId !== prevId) onFocusChange(focusedBody);
    }
    function focusBody(idOrName) {
      if (!idOrName) { resetView(); return; }
      const b = findBody(idOrName);
      if (!b || !entryById.has(b.id)) return;
      const prevId = focusedBody ? focusedBody.id : null;
      focusedBody = b;
      targetZoom = b.id === 'sun' ? 3.2 : (b.parent && b.parent !== 'Sun' ? 7.5 : clamp(16 / Math.max(b.radiusSim, 1.2), 3.0, 7.0));
      labelOverlay.updateStates(guessMap, revealedBodyName, focusedBody, hoveredBody);
      notifyFocusChange2D(prevId);
    }
    function resetView() {
      const prevId = focusedBody ? focusedBody.id : null;
      focusedBody = null;
      targetYaw = -0.45;
      targetPitch = 0.56;
      targetZoom = 1.0;
      targetCamX = 0;
      targetCamZ = 0;
      labelOverlay.updateStates(guessMap, revealedBodyName, focusedBody, hoveredBody);
      notifyFocusChange2D(prevId);
    }
    function setTopDownView() {
      const prevId = focusedBody ? focusedBody.id : null;
      focusedBody = null;
      targetPitch = 1.54;
      targetZoom = 0.96;
      targetCamX = 0;
      targetCamZ = 0;
      labelOverlay.updateStates(guessMap, revealedBodyName, focusedBody, hoveredBody);
      notifyFocusChange2D(prevId);
    }
    function pulseBody(bodyName, colorHex) {
      const b = findBody(bodyName);
      if (!b || !entryById.has(b.id)) return;
      pulses.push({ entry: entryById.get(b.id), color: colorHex || '#38bdf8', age: 0, duration: 1.1 });
    }

    let rafId = 0, lastT = performance.now(), elapsed = 0;
    function tick(now) {
      if (destroyed) return;
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
      lastT = now;
      elapsed += dt;
      const simDt = realtimeMode ? 0 : dt * timeScale;
      const nowEpochMs = realtimeMode ? Date.now() : 0;
      let rtEase = 1;
      if (realtimeMode && realtimeBlending) {
        const rawT = clamp((now - realtimeBlendStart) / REALTIME_BLEND_MS, 0, 1);
        rtEase = easeInOutCubic(rawT);
        if (rawT >= 1) realtimeBlending = false;
      }

      if (autoOrbit && !dragging && now > userPauseUntil) {
        targetYaw += (focusedBody ? 0.04 : 0.018) * dt;
      }

      // Compute world positions (parents first)
      for (let i = 0; i < entries.length; i++) {
        const e = entries[i];
        if (e.body.orbitRadiusSim > 0) {
          if (realtimeMode) {
            if (realtimeBlending && e.rtStartAngle !== undefined) {
              e.angle = e.rtStartAngle + e.rtDelta * rtEase;
            } else {
              e.angle = computeRealtimeAngle(e.body, nowEpochMs);
            }
          } else {
            e.angle += e.body.orbitSpeed * simDt;
          }
        }
        if (!e.isMoon) {
          computeLocalOrbitPoint(e.body, e.angle, tempPt);
          e.wx = tempPt.x; e.wy = tempPt.y; e.wz = tempPt.z;
        }
      }
      for (let i = 0; i < entries.length; i++) {
        const e = entries[i];
        if (e.isMoon) {
          const pBody = findBody(e.body.parent);
          const pe = pBody ? entryById.get(pBody.id) : null;
          computeLocalOrbitPoint(e.body, e.angle, tempPt);
          e.wx = (pe ? pe.wx : 0) + tempPt.x;
          e.wy = (pe ? pe.wy : 0) + tempPt.y;
          e.wz = (pe ? pe.wz : 0) + tempPt.z;
        }
      }

      if (focusedBody && entryById.has(focusedBody.id)) {
        const fe = entryById.get(focusedBody.id);
        targetCamX = fe.wx;
        targetCamZ = fe.wz;
      } else {
        targetCamX = 0;
        targetCamZ = 0;
      }

      const sm = 1 - Math.exp(-dt * 6.5);
      yaw = lerp(yaw, targetYaw, sm);
      pitch = lerp(pitch, targetPitch, sm);
      zoom = lerp(zoom, targetZoom, sm);
      camX = lerp(camX, targetCamX, sm);
      camZ = lerp(camZ, targetCamZ, sm);

      ctx.save();
      ctx.scale(dpr, dpr);

      // Deep space background
      const bg = ctx.createRadialGradient(width * 0.5, height * 0.5, 10, width * 0.5, height * 0.5, Math.max(width, height) * 0.72);
      bg.addColorStop(0, '#091229');
      bg.addColorStop(0.55, '#040814');
      bg.addColorStop(1, '#02040a');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Twinkling stars
      for (let i = 0; i < stars.length; i++) {
        const st = stars[i];
        const tw = reduced ? 1 : (0.72 + 0.28 * Math.sin(elapsed * 1.4 + st.phase));
        ctx.globalAlpha = st.a * tw;
        ctx.fillStyle = st.tint;
        ctx.beginPath();
        ctx.arc(st.x * width, st.y * height, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Habitable zone
      if (showHabitableZone) {
        for (const r of [32.8, 22.2]) {
          ctx.beginPath();
          for (let s = 0; s <= 72; s++) {
            const a = (s / 72) * Math.PI * 2;
            const pr = project(Math.cos(a) * r, 0, Math.sin(a) * r);
            if (s === 0) ctx.moveTo(pr.sx, pr.sy); else ctx.lineTo(pr.sx, pr.sy);
          }
          ctx.strokeStyle = 'rgba(16, 185, 129, 0.42)';
          ctx.lineWidth = r === 32.8 ? 1.4 : 1;
          ctx.stroke();
        }
      }

      // Belts
      for (let i = 0; i < beltDots.length; i++) {
        const bd = beltDots[i];
        const a = bd.a + elapsed * 0.006 * timeScale;
        const pr = project(Math.cos(a) * bd.r, 0, Math.sin(a) * bd.r);
        ctx.fillStyle = bd.col;
        ctx.fillRect(pr.sx, pr.sy, 1.4, 1.4);
      }

      // Orbits
      const gm = guessMap || {};
      const revLower = revealedBodyName ? String(revealedBodyName).toLowerCase() : null;
      if (showOrbits) {
        for (let i = 0; i < entries.length; i++) {
          const e = entries[i];
          if (!e.body.orbitRadiusSim) continue;
          const pBody = e.isMoon ? findBody(e.body.parent) : null;
          const pe = pBody ? entryById.get(pBody.id) : null;
          const tier = gm[e.body.name] || gm[e.body.id] || null;
          const isRev = revLower && (e.body.name.toLowerCase() === revLower || e.body.id === revLower);

          ctx.beginPath();
          const segs = e.isMoon ? 48 : 88;
          for (let s = 0; s <= segs; s++) {
            computeLocalOrbitPoint(e.body, (s / segs) * Math.PI * 2, tempPt);
            const pr = project((pe ? pe.wx : 0) + tempPt.x, (pe ? pe.wy : 0) + tempPt.y, (pe ? pe.wz : 0) + tempPt.z);
            if (s === 0) ctx.moveTo(pr.sx, pr.sy); else ctx.lineTo(pr.sx, pr.sy);
          }
          ctx.strokeStyle = isRev ? HEAT_COLORS.win : (tier && HEAT_COLORS[tier] ? HEAT_COLORS[tier] : (e.isMoon ? 'rgba(148,163,184,0.22)' : 'rgba(92,126,168,0.34)'));
          ctx.lineWidth = (isRev || tier) ? 1.8 : 1;
          ctx.stroke();
        }
      }

      // Project & depth-sort bodies
      for (let i = 0; i < entries.length; i++) {
        const e = entries[i];
        const pr = project(e.wx, e.wy, e.wz);
        e.sx = pr.sx;
        e.sy = pr.sy;
        e.sr = Math.max(e.isMoon ? 2.5 : 3.6, e.body.radiusSim * pr.scale * (e.isSun ? 1.05 : 1.15));
        e.depth = pr.depth;
      }
      const sorted = entries.slice().sort((a, b) => a.depth - b.depth);
      for (let i = 0; i < sorted.length; i++) {
        const e = sorted[i];
        const b = e.body;
        const tier = gm[b.name] || gm[b.id] || null;
        const isRev = revLower && (b.name.toLowerCase() === revLower || b.id === revLower);

        if (e.isSun) {
          const glow = ctx.createRadialGradient(e.sx, e.sy, e.sr * 0.2, e.sx, e.sy, e.sr * 4.2);
          glow.addColorStop(0, 'rgba(255,248,200,0.95)');
          glow.addColorStop(0.28, 'rgba(255,190,64,0.52)');
          glow.addColorStop(0.65, 'rgba(255,112,24,0.14)');
          glow.addColorStop(1, 'rgba(255,80,10,0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(e.sx, e.sy, e.sr * 4.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Saturn / Uranus ring back
        if (b.id === 'saturn' || b.id === 'uranus') {
          ctx.save();
          ctx.translate(e.sx, e.sy);
          ctx.rotate(b.id === 'saturn' ? -0.36 : 1.35);
          ctx.strokeStyle = b.id === 'saturn' ? 'rgba(222,202,160,0.72)' : 'rgba(170,224,238,0.45)';
          ctx.lineWidth = b.id === 'saturn' ? Math.max(2, e.sr * 0.55) : 1.4;
          ctx.beginPath();
          ctx.ellipse(0, 0, e.sr * (b.id === 'saturn' ? 1.95 : 1.68), e.sr * (b.id === 'saturn' ? 0.62 : 0.42), 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Planet disc
        const disc = ctx.createRadialGradient(e.sx - e.sr * 0.3, e.sy - e.sr * 0.3, e.sr * 0.1, e.sx, e.sy, e.sr);
        disc.addColorStop(0, b.accentColor || b.color);
        disc.addColorStop(0.75, b.color);
        disc.addColorStop(1, '#0b1020');
        ctx.fillStyle = disc;
        ctx.beginPath();
        ctx.arc(e.sx, e.sy, e.sr, 0, Math.PI * 2);
        ctx.fill();

        if (isRev || tier) {
          ctx.strokeStyle = isRev ? HEAT_COLORS.win : HEAT_COLORS[tier];
          ctx.lineWidth = isRev ? 2.4 : 1.8;
          ctx.beginPath();
          ctx.arc(e.sx, e.sy, e.sr + 4 + (isRev ? Math.sin(elapsed * 4.5) * 2 : 0), 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Expanding pulse rings
      for (let i = pulses.length - 1; i >= 0; i--) {
        const pl = pulses[i];
        pl.age += dt;
        const t = pl.age / pl.duration;
        if (t >= 1) { pulses.splice(i, 1); continue; }
        ctx.strokeStyle = pl.color;
        ctx.globalAlpha = 1 - t;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(pl.entry.sx, pl.entry.sy, pl.entry.sr + t * 38, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      // Update HTML labels
      if (showLabels) {
        const focParent = focusedBody
          ? (focusedBody.parent && focusedBody.parent !== 'Sun' ? (findBody(focusedBody.parent) || {}).id : focusedBody.id)
          : null;
        for (let i = 0; i < entries.length; i++) {
          const e = entries[i];
          const chip = labelOverlay.chips.get(e.body.id);
          if (!chip) continue;
          const isImp = Boolean(revLower && e.body.name.toLowerCase() === revLower) || Boolean(gm[e.body.name] || gm[e.body.id]) || (focusedBody && focusedBody.id === e.body.id) || (hoveredBody && hoveredBody.id === e.body.id);
          const pBody = e.isMoon ? findBody(e.body.parent) : null;
          const show = !e.isMoon || isImp || (pBody && pBody.id === focParent) || zoom >= 3.2;
          if (!show || e.sx < -40 || e.sx > width + 40 || e.sy < -30 || e.sy > height + 30) {
            chip.el.classList.add('is-hidden');
          } else {
            chip.el.classList.remove('is-hidden');
            chip.el.style.transform = 'translate3d(' + e.sx.toFixed(1) + 'px,' + (e.sy - e.sr - 6).toFixed(1) + 'px,0) translate(-50%,-100%)';
          }
        }
      }
    }

    rafId = requestAnimationFrame(tick);

    return {
      focusBody,
      resetView,
      setTopDownView,
      setTimeScale(s) { const n = Number(s); if (Number.isFinite(n) && n >= 0) { realtimeMode = false; realtimeBlending = false; timeScale = n; } },
      setRealtime(enabled, rOpts) {
        const next = Boolean(enabled);
        const wasRealtime = realtimeMode;
        realtimeMode = next;
        if (realtimeMode && !wasRealtime) {
          const ts = Date.now();
          if (reduced || (rOpts && rOpts.instant)) {
            realtimeBlending = false;
            for (let i = 0; i < entries.length; i++) {
              if (entries[i].body.orbitRadiusSim > 0) entries[i].angle = computeRealtimeAngle(entries[i].body, ts);
            }
          } else {
            realtimeBlendStart = performance.now();
            realtimeBlending = true;
            for (let i = 0; i < entries.length; i++) {
              const e = entries[i];
              if (e.body.orbitRadiusSim > 0) {
                const target = computeRealtimeAngle(e.body, ts);
                e.rtStartAngle = e.angle;
                e.rtDelta = shortestAngleDelta(e.angle, target);
              }
            }
          }
        } else if (!realtimeMode) {
          realtimeBlending = false;
        }
      },
      isRealtime: () => realtimeMode,
      getTimeScale: () => (realtimeMode ? 'realtime' : timeScale),
      setShowOrbits(b) { showOrbits = Boolean(b); },
      setShowLabels(b) { showLabels = Boolean(b); labelOverlay.layer.style.display = showLabels ? '' : 'none'; },
      setShowHabitableZone(b) { showHabitableZone = Boolean(b); },
      setAutoOrbit(b) { autoOrbit = Boolean(b); },
      setGuessStates(m, rev) { guessMap = m ? Object.assign({}, m) : {}; revealedBodyName = rev || null; labelOverlay.updateStates(guessMap, revealedBodyName, focusedBody, hoveredBody); },
      setViewportOffset(offsetPx) { const n = Number(offsetPx); viewportOffsetX = Number.isFinite(n) ? n : 0; },
      pulseBody,
      getFocusedBody: () => focusedBody,
      isWebGL: () => false,
      resize,
      destroy() {
        if (destroyed) return;
        destroyed = true;
        cancelAnimationFrame(rafId);
        if (ro) ro.disconnect();
        window.removeEventListener('resize', resize);
        canvas.removeEventListener('pointerdown', onDown);
        canvas.removeEventListener('pointermove', onMove);
        canvas.removeEventListener('pointerup', onUp);
        canvas.removeEventListener('wheel', onWheel);
        canvas.removeEventListener('dblclick', onDbl);
        labelOverlay.destroy();
        if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      }
    };
  }

  /* ------------------------------------------------------------------------
   * No-op stub for missing container
   * ------------------------------------------------------------------------ */
  function createNoopSim() {
    return {
      focusBody() {},
      resetView() {},
      setTopDownView() {},
      setTimeScale() {},
      setRealtime() {},
      isRealtime: () => false,
      getTimeScale: () => 0.5,
      setShowOrbits() {},
      setShowLabels() {},
      setShowHabitableZone() {},
      setAutoOrbit() {},
      setGuessStates() {},
      setViewportOffset() {},
      pulseBody() {},
      getFocusedBody: () => null,
      isWebGL: () => false,
      resize() {},
      destroy() {}
    };
  }

  /* ------------------------------------------------------------------------
   * Public Factory
   * ------------------------------------------------------------------------ */
  function create(containerEl, opts) {
    if (!containerEl) return createNoopSim();
    injectSimStyles();

    const options = opts && typeof opts === 'object' ? opts : {};
    const rawBodies = Array.isArray(options.bodies) ? options.bodies : [];
    const bodies = rawBodies.map(normalizeBody);

    const rootEl = document.createElement('div');
    rootEl.className = 'st-sim-root';
    containerEl.appendChild(rootEl);

    function wrapDestroy(sim) {
      const origDestroy = sim.destroy;
      sim.destroy = function () {
        origDestroy();
        if (rootEl.parentNode) rootEl.parentNode.removeChild(rootEl);
      };
      return sim;
    }

    if (window.THREE && typeof window.THREE.WebGLRenderer === 'function') {
      try {
        return wrapDestroy(createWebGLSim(rootEl, bodies, options));
      } catch (_) {
        // Clean any partial nodes created before throwing and gracefully fall back to 2D Canvas
        while (rootEl.firstChild) rootEl.removeChild(rootEl.firstChild);
      }
    }
    return wrapDestroy(createFallback2DSim(rootEl, bodies, options));
  }

  window.SolarTriviaSim = { create };
})();
