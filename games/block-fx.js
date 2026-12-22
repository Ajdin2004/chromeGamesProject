(function (global) {
    'use strict';

    const DEFAULT_COLOR = { r: 56, g: 189, b: 248 };
    const DEEP_SHADOW = { r: 6, g: 10, b: 24 };
    const WHITE = { r: 255, g: 255, b: 255 };
    const INVALID_COLOR = '#fb7185';
    const colorCache = new Map();
    let probeCtx = null;

    function clamp01(t) {
        if (!Number.isFinite(t)) return 0;
        if (t <= 0) return 0;
        if (t >= 1) return 1;
        return t;
    }

    function easeOutCubic(t) {
        const u = clamp01(t);
        const inv = 1 - u;
        return 1 - inv * inv * inv;
    }

    function easeOutBack(t) {
        const u = clamp01(t);
        const c1 = 1.70158;
        const c3 = c1 + 1;
        const inv = u - 1;
        return 1 + c3 * inv * inv * inv + c1 * inv * inv;
    }

    function parseHexColor(str) {
        const hex = str.slice(1);
        if (hex.length === 3 || hex.length === 4) {
            const r = parseInt(hex[0] + hex[0], 16);
            const g = parseInt(hex[1] + hex[1], 16);
            const b = parseInt(hex[2] + hex[2], 16);
            if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
                return { r, g, b };
            }
        } else if (hex.length === 6 || hex.length === 8) {
            const r = parseInt(hex.slice(0, 2), 16);
            const g = parseInt(hex.slice(2, 4), 16);
            const b = parseInt(hex.slice(4, 6), 16);
            if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
                return { r, g, b };
            }
        }
        return null;
    }

    function parseRgbFunc(str) {
        const match = /^rgba?\(\s*([+-]?\d*\.?\d+)\s*[,\s]\s*([+-]?\d*\.?\d+)\s*[,\s]\s*([+-]?\d*\.?\d+)/i.exec(str);
        if (!match) return null;
        return {
            r: Math.max(0, Math.min(255, Math.round(Number(match[1])))),
            g: Math.max(0, Math.min(255, Math.round(Number(match[2])))),
            b: Math.max(0, Math.min(255, Math.round(Number(match[3]))))
        };
    }

    function parseColor(color) {
        if (typeof color !== 'string') return DEFAULT_COLOR;
        const key = color.trim();
        if (!key) return DEFAULT_COLOR;

        const cached = colorCache.get(key);
        if (cached) return cached;

        let parsed = null;
        if (key[0] === '#') {
            parsed = parseHexColor(key);
        } else if (/^rgba?\(/i.test(key)) {
            parsed = parseRgbFunc(key);
        }

        if (!parsed && typeof document !== 'undefined') {
            try {
                if (!probeCtx) {
                    const c = document.createElement('canvas');
                    c.width = 1;
                    c.height = 1;
                    probeCtx = c.getContext('2d');
                }
                if (probeCtx) {
                    probeCtx.fillStyle = '#010203';
                    probeCtx.fillStyle = key;
                    const normalized = probeCtx.fillStyle;
                    if (normalized[0] === '#') {
                        parsed = parseHexColor(normalized);
                    } else if (/^rgba?\(/i.test(normalized)) {
                        parsed = parseRgbFunc(normalized);
                    }
                }
            } catch (_) {
                parsed = null;
            }
        }

        const result = parsed || DEFAULT_COLOR;
        if (colorCache.size >= 256) {
            colorCache.clear();
        }
        colorCache.set(key, result);
        return result;
    }

    function mixRgb(a, b, t) {
        const u = clamp01(t);
        return {
            r: Math.round(a.r + (b.r - a.r) * u),
            g: Math.round(a.g + (b.g - a.g) * u),
            b: Math.round(a.b + (b.b - a.b) * u)
        };
    }

    function rgba(rgb, alpha) {
        return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${clamp01(alpha)})`;
    }

    function roundedRectPath(ctx, x, y, w, h, radius) {
        const r = Math.max(0, Math.min(radius, w * 0.5, h * 0.5));
        ctx.beginPath();
        if (r <= 0.01) {
            ctx.rect(x, y, w, h);
            return;
        }
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
    }

    function setupHiDPICanvas(canvas, cssWidth, cssHeight, maxDpr = 2.5) {
        const width = Math.max(0, Number(cssWidth) || 0);
        const height = Math.max(0, Number(cssHeight) || 0);
        const dpr = Math.min(
            (typeof window !== 'undefined' && window.devicePixelRatio) || 1,
            Math.max(1, Number(maxDpr) || 2.5)
        );
        const backingW = Math.max(1, Math.round(width * dpr));
        const backingH = Math.max(1, Math.round(height * dpr));

        if (canvas.width !== backingW) canvas.width = backingW;
        if (canvas.height !== backingH) canvas.height = backingH;
        canvas.style.width = width + 'px';
        canvas.style.height = height + 'px';

        const ctx = canvas.getContext('2d');
        if (ctx) {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        return { ctx, dpr, width, height };
    }

    function drawGemBlock(ctx, px, py, size, color, opts = {}) {
        if (!ctx || !Number.isFinite(size) || size <= 0) return;

        const alpha = opts.alpha ?? 1;
        const scale = opts.scale ?? 1;
        if (alpha <= 0 || scale <= 0) return;

        const radius = opts.radius ?? Math.max(3, size * 0.18);
        const glow = Math.max(0, opts.glow ?? 0);
        const flash = clamp01(opts.flash ?? 0);
        const baseRgb = parseColor(color);

        const lightStop = mixRgb(baseRgb, WHITE, 0.44);
        const midTopStop = mixRgb(baseRgb, WHITE, 0.15);
        const darkStop = mixRgb(baseRgb, DEEP_SHADOW, 0.46);
        const rimDark = mixRgb(baseRgb, DEEP_SHADOW, 0.65);

        ctx.save();
        ctx.globalAlpha *= clamp01(alpha);

        const cx = px + size * 0.5;
        const cy = py + size * 0.5;
        if (scale !== 1) {
            ctx.translate(cx, cy);
            ctx.scale(scale, scale);
            ctx.translate(-cx, -cy);
        }

        // Outer ambient gem glow
        if (glow > 0) {
            ctx.shadowColor = rgba(mixRgb(baseRgb, WHITE, 0.2), Math.min(0.9, 0.45 + glow * 0.35));
            ctx.shadowBlur = Math.max(4, size * 0.38 * glow);
        }

        // Multi-stop jewel body gradient
        const grad = ctx.createLinearGradient(px + size * 0.12, py, px + size * 0.88, py + size);
        grad.addColorStop(0, rgba(lightStop, 1));
        grad.addColorStop(0.28, rgba(midTopStop, 1));
        grad.addColorStop(0.68, rgba(baseRgb, 1));
        grad.addColorStop(1, rgba(darkStop, 1));

        roundedRectPath(ctx, px, py, size, size, radius);
        ctx.fillStyle = grad;
        ctx.fill();

        // Clear shadow before inner bevels and highlights
        ctx.shadowBlur = 0;
        ctx.shadowColor = 'transparent';

        if (size >= 6) {
            ctx.save();
            roundedRectPath(ctx, px, py, size, size, radius);
            ctx.clip();

            // Upper specular glossy pill
            const specPadX = size * 0.13;
            const specPadY = size * 0.09;
            const specW = Math.max(2, size - specPadX * 2);
            const specH = Math.max(2, size * 0.25);
            const specGrad = ctx.createLinearGradient(px, py + specPadY, px, py + specPadY + specH);
            specGrad.addColorStop(0, 'rgba(255, 255, 255, 0.52)');
            specGrad.addColorStop(1, 'rgba(255, 255, 255, 0.04)');
            roundedRectPath(ctx, px + specPadX, py + specPadY, specW, specH, specH * 0.5);
            ctx.fillStyle = specGrad;
            ctx.fill();

            // Subtle top-left inner rim highlight
            const rimWidth = Math.max(1, size * 0.065);
            const inset = rimWidth * 0.5 + 0.5;
            const innerR = Math.max(1, radius - inset);
            ctx.beginPath();
            ctx.moveTo(px + inset, py + size - inset - innerR);
            ctx.lineTo(px + inset, py + inset + innerR);
            ctx.quadraticCurveTo(px + inset, py + inset, px + inset + innerR, py + inset);
            ctx.lineTo(px + size - inset - innerR, py + inset);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
            ctx.lineWidth = rimWidth;
            ctx.lineCap = 'round';
            ctx.stroke();

            // Tactile bottom/right bevel shadow edge
            ctx.beginPath();
            ctx.moveTo(px + inset + innerR, py + size - inset);
            ctx.lineTo(px + size - inset - innerR, py + size - inset);
            ctx.quadraticCurveTo(px + size - inset, py + size - inset, px + size - inset, py + size - inset - innerR);
            ctx.lineTo(px + size - inset, py + inset + innerR);
            ctx.strokeStyle = rgba(rimDark, 0.52);
            ctx.lineWidth = rimWidth;
            ctx.lineCap = 'round';
            ctx.stroke();

            // Tiny corner glint on larger blocks
            if (size >= 16) {
                ctx.beginPath();
                ctx.arc(px + size * 0.22, py + size * 0.21, Math.max(1, size * 0.045), 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
                ctx.fill();
            }

            ctx.restore();
        }

        // Crisp hairline outer rim so adjacent gems remain distinct
        roundedRectPath(ctx, px + 0.5, py + 0.5, Math.max(0, size - 1), Math.max(0, size - 1), Math.max(0, radius - 0.5));
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Lock-in white flash overlay
        if (flash > 0) {
            roundedRectPath(ctx, px, py, size, size, radius);
            ctx.fillStyle = `rgba(255, 255, 255, ${flash * 0.88})`;
            ctx.fill();
        }

        ctx.restore();
    }

    function drawGhostBlock(ctx, px, py, size, color, opts = {}) {
        if (!ctx || !Number.isFinite(size) || size <= 0) return;

        const alpha = clamp01(opts.alpha ?? 0.22);
        const invalid = Boolean(opts.invalid);
        const radius = opts.radius ?? Math.max(3, size * 0.18);
        const rgb = parseColor(invalid ? INVALID_COLOR : color);
        const borderRgb = mixRgb(rgb, WHITE, invalid ? 0.15 : 0.28);

        ctx.save();

        // Subtle outer/inner glow
        ctx.shadowColor = rgba(rgb, invalid ? 0.35 : 0.3);
        ctx.shadowBlur = Math.max(4, size * 0.22);

        // Translucent fill
        roundedRectPath(ctx, px, py, size, size, radius);
        ctx.fillStyle = rgba(rgb, alpha);
        ctx.fill();

        // Subtle inner sheen gradient
        ctx.shadowBlur = 0;
        ctx.shadowColor = 'transparent';
        const innerGrad = ctx.createLinearGradient(px, py, px, py + size);
        innerGrad.addColorStop(0, rgba(mixRgb(rgb, WHITE, 0.45), Math.min(0.32, alpha * 0.9)));
        innerGrad.addColorStop(1, rgba(rgb, 0.02));
        roundedRectPath(ctx, px + 1, py + 1, Math.max(0, size - 2), Math.max(0, size - 2), Math.max(0, radius - 1));
        ctx.fillStyle = innerGrad;
        ctx.fill();

        // Crisp 0.7-alpha border inset by half stroke width
        const strokeW = Math.max(1.25, Math.min(2.2, size * 0.065));
        const half = strokeW * 0.5;
        roundedRectPath(
            ctx,
            px + half,
            py + half,
            Math.max(0, size - strokeW),
            Math.max(0, size - strokeW),
            Math.max(0, radius - half)
        );
        ctx.strokeStyle = rgba(borderRgb, 0.7);
        ctx.lineWidth = strokeW;
        ctx.stroke();

        ctx.restore();
    }

    function createFXEngine() {
        const particles = [];
        const rings = [];
        const sweeps = [];
        const trails = [];
        const popups = [];

        let shakeIntensity = 0;
        let shakeOffsetX = 0;
        let shakeOffsetY = 0;
        let shakePhase = 0;
        let enabled = true;

        const MAX_PARTICLES = 320;

        function burst(x, y, color, count = 10) {
            if (!enabled) return;
            const rgb = parseColor(color);
            const n = Math.max(0, Math.min(60, Math.round(count)));
            for (let i = 0; i < n; i++) {
                if (particles.length >= MAX_PARTICLES) {
                    particles.shift();
                }
                const angle = (Math.PI * 2 * i) / Math.max(1, n) + (Math.random() - 0.5) * 0.55;
                const speed = 55 + Math.random() * 175;
                const maxLife = 0.36 + Math.random() * 0.34;
                particles.push({
                    x,
                    y,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed - 25,
                    size: 2.5 + Math.random() * 3.5,
                    rgb,
                    bright: mixRgb(rgb, WHITE, 0.55),
                    life: maxLife,
                    maxLife,
                    drag: 3.4 + Math.random() * 1.8,
                    gravity: 240
                });
            }
        }

        function ring(x, y, color, maxRadius = 40) {
            if (!enabled) return;
            const rgb = parseColor(color);
            const rMax = Math.max(8, Number(maxRadius) || 40);
            rings.push({
                x,
                y,
                rgb,
                startRadius: Math.max(3, rMax * 0.14),
                maxRadius: rMax,
                elapsed: 0,
                duration: 0.38
            });
        }

        function sweep(x, y, w, h, color) {
            if (!enabled) return;
            const rgb = parseColor(color);
            sweeps.push({
                x,
                y,
                w: Math.max(1, w),
                h: Math.max(1, h),
                rgb,
                bright: mixRgb(rgb, WHITE, 0.65),
                elapsed: 0,
                duration: 0.34
            });
        }

        function trail(x, y1, y2, w, color) {
            if (!enabled) return;
            const rgb = parseColor(color);
            const top = Math.min(y1, y2);
            const bottom = Math.max(y1, y2);
            const height = bottom - top;
            if (height <= 1 || w <= 0) return;
            trails.push({
                x,
                y1: top,
                y2: bottom,
                w,
                rgb,
                bright: mixRgb(rgb, WHITE, 0.6),
                elapsed: 0,
                duration: 0.24
            });
        }

        function popup(text, x, y, color = '#facc15', scale = 1) {
            if (!enabled || text === undefined || text === null || text === '') return;
            const rgb = parseColor(color);
            popups.push({
                text: String(text),
                x,
                y,
                rgb,
                scale: Math.max(0.5, Number(scale) || 1),
                elapsed: 0,
                duration: 0.85
            });
        }

        function shake(intensity) {
            if (!enabled) return;
            const val = Number(intensity);
            if (!Number.isFinite(val) || val <= 0) return;
            shakeIntensity = Math.min(18, Math.max(shakeIntensity, val));
        }

        function getShakeOffset() {
            return { x: shakeOffsetX, y: shakeOffsetY };
        }

        function updateList(list, dt, onStep) {
            for (let i = list.length - 1; i >= 0; i--) {
                if (!onStep(list[i], dt)) {
                    list.splice(i, 1);
                }
            }
        }

        function update(dtSec) {
            if (!enabled || !Number.isFinite(dtSec) || dtSec <= 0) return;
            const dt = Math.min(dtSec, 0.05);

            updateList(trails, dt, (t, step) => {
                t.elapsed += step;
                return t.elapsed < t.duration;
            });

            updateList(sweeps, dt, (s, step) => {
                s.elapsed += step;
                return s.elapsed < s.duration;
            });

            updateList(rings, dt, (r, step) => {
                r.elapsed += step;
                return r.elapsed < r.duration;
            });

            updateList(particles, dt, (p, step) => {
                p.life -= step;
                if (p.life <= 0) return false;
                const damp = Math.exp(-p.drag * step);
                p.vx *= damp;
                p.vy = p.vy * damp + p.gravity * step;
                p.x += p.vx * step;
                p.y += p.vy * step;
                return true;
            });

            updateList(popups, dt, (pop, step) => {
                pop.elapsed += step;
                return pop.elapsed < pop.duration;
            });

            if (shakeIntensity > 0.12) {
                shakePhase += dt * 52;
                const angle = shakePhase + (Math.random() - 0.5) * 1.4;
                shakeOffsetX = Math.cos(angle) * shakeIntensity;
                shakeOffsetY = Math.sin(angle * 1.3) * shakeIntensity;
                shakeIntensity *= Math.exp(-14 * dt);
                if (shakeIntensity <= 0.12) {
                    shakeIntensity = 0;
                    shakeOffsetX = 0;
                    shakeOffsetY = 0;
                }
            } else {
                shakeIntensity = 0;
                shakeOffsetX = 0;
                shakeOffsetY = 0;
            }
        }

        function draw(ctx) {
            if (!enabled || !ctx) return;

            // 1. Hard-drop vertical light trails
            if (trails.length > 0) {
                ctx.save();
                for (let i = 0; i < trails.length; i++) {
                    const t = trails[i];
                    const p = clamp01(t.elapsed / t.duration);
                    const alpha = 1 - easeOutCubic(p);
                    const insetX = t.w * 0.08 * p;
                    const drawX = t.x + insetX;
                    const drawW = Math.max(1, t.w - insetX * 2);
                    const grad = ctx.createLinearGradient(0, t.y1, 0, t.y2);
                    grad.addColorStop(0, rgba(t.rgb, 0));
                    grad.addColorStop(0.55, rgba(t.rgb, 0.24 * alpha));
                    grad.addColorStop(1, rgba(t.bright, 0.58 * alpha));
                    ctx.fillStyle = grad;
                    ctx.fillRect(drawX, t.y1, drawW, t.y2 - t.y1);
                }
                ctx.restore();
            }

            // 2. Luminous line/area sweep bars
            if (sweeps.length > 0) {
                ctx.save();
                for (let i = 0; i < sweeps.length; i++) {
                    const s = sweeps[i];
                    const p = clamp01(s.elapsed / s.duration);
                    const eased = easeOutCubic(p);
                    const alpha = Math.max(0, 1 - eased);
                    const pad = 6 * eased;
                    const sx = s.x - pad;
                    const sy = s.y - pad;
                    const sw = s.w + pad * 2;
                    const sh = s.h + pad * 2;

                    ctx.shadowColor = rgba(s.rgb, 0.7 * alpha);
                    ctx.shadowBlur = 14 * (1 - p * 0.5);

                    const horizontal = s.w >= s.h;
                    const grad = horizontal
                        ? ctx.createLinearGradient(sx, sy, sx, sy + sh)
                        : ctx.createLinearGradient(sx, sy, sx + sw, sy);
                    grad.addColorStop(0, rgba(s.rgb, 0.1 * alpha));
                    grad.addColorStop(0.5, rgba(s.bright, 0.82 * alpha));
                    grad.addColorStop(1, rgba(s.rgb, 0.1 * alpha));

                    roundedRectPath(ctx, sx, sy, sw, sh, Math.min(8, Math.min(sw, sh) * 0.35));
                    ctx.fillStyle = grad;
                    ctx.fill();
                }
                ctx.restore();
            }

            // 3. Expanding shockwave rings
            if (rings.length > 0) {
                ctx.save();
                for (let i = 0; i < rings.length; i++) {
                    const r = rings[i];
                    const p = clamp01(r.elapsed / r.duration);
                    const eased = easeOutCubic(p);
                    const radius = r.startRadius + (r.maxRadius - r.startRadius) * eased;
                    const alpha = (1 - eased) * 0.85;

                    ctx.beginPath();
                    ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
                    ctx.strokeStyle = rgba(mixRgb(r.rgb, WHITE, 0.3), alpha);
                    ctx.lineWidth = Math.max(1, 3.8 * (1 - p));
                    ctx.shadowColor = rgba(r.rgb, alpha * 0.9);
                    ctx.shadowBlur = 10;
                    ctx.stroke();
                }
                ctx.restore();
            }

            // 4. Radial glowing particles
            if (particles.length > 0) {
                ctx.save();
                for (let i = 0; i < particles.length; i++) {
                    const pt = particles[i];
                    const t = clamp01(pt.life / pt.maxLife);
                    const radius = Math.max(0.4, pt.size * (0.25 + 0.75 * t));

                    ctx.globalAlpha = t;
                    ctx.shadowColor = rgba(pt.rgb, 0.85);
                    ctx.shadowBlur = radius * 2.4;
                    ctx.fillStyle = rgba(t > 0.65 ? pt.bright : pt.rgb, 1);
                    ctx.beginPath();
                    ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.restore();
            }

            // 5. Floating popups
            if (popups.length > 0) {
                ctx.save();
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                for (let i = 0; i < popups.length; i++) {
                    const pop = popups[i];
                    const p = clamp01(pop.elapsed / pop.duration);
                    const entry = p < 0.22 ? easeOutBack(p / 0.22) : 1;
                    const fade = p > 0.58 ? 1 - easeOutCubic((p - 0.58) / 0.42) : 1;
                    const yOffset = -38 * easeOutCubic(p);
                    const fontSize = Math.round(16 * pop.scale);

                    ctx.save();
                    ctx.translate(pop.x, pop.y + yOffset);
                    ctx.scale(entry, entry);
                    ctx.globalAlpha = fade;
                    ctx.font = `800 ${fontSize}px "Inter", "Segoe UI", system-ui, sans-serif`;

                    ctx.shadowColor = 'rgba(4, 8, 20, 0.78)';
                    ctx.shadowBlur = 8;
                    ctx.shadowOffsetY = 2;

                    ctx.lineWidth = Math.max(2.5, fontSize * 0.18);
                    ctx.strokeStyle = 'rgba(6, 10, 22, 0.85)';
                    ctx.lineJoin = 'round';
                    ctx.strokeText(pop.text, 0, 0);

                    ctx.shadowBlur = 0;
                    ctx.shadowOffsetY = 0;
                    ctx.fillStyle = rgba(mixRgb(pop.rgb, WHITE, 0.18), 1);
                    ctx.fillText(pop.text, 0, 0);
                    ctx.restore();
                }
                ctx.restore();
            }
        }

        function hasActive() {
            return (
                particles.length > 0 ||
                rings.length > 0 ||
                sweeps.length > 0 ||
                trails.length > 0 ||
                popups.length > 0 ||
                shakeIntensity > 0.12
            );
        }

        function clear() {
            particles.length = 0;
            rings.length = 0;
            sweeps.length = 0;
            trails.length = 0;
            popups.length = 0;
            shakeIntensity = 0;
            shakeOffsetX = 0;
            shakeOffsetY = 0;
            shakePhase = 0;
        }

        function setEnabled(value) {
            enabled = Boolean(value);
            if (!enabled) clear();
        }

        return {
            burst,
            ring,
            sweep,
            trail,
            popup,
            shake,
            getShakeOffset,
            update,
            draw,
            hasActive,
            clear,
            setEnabled
        };
    }

    global.BlockFX = {
        easeOutBack,
        easeOutCubic,
        setupHiDPICanvas,
        drawGemBlock,
        drawGhostBlock,
        createFXEngine
    };
})(typeof window !== 'undefined' ? window : globalThis);
