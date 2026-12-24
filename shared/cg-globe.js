/* ============================================================
   CGGlobe - shared Earth / globe engine
   Used by Earthdle, Earth Trivia and Solar Trivia so that the Earth
   looks identical everywhere (satellite imagery, relief, atmosphere).

   - CGGlobe.create(container, opts)   -> configured globe.gl instance
   - CGGlobe.dragGuard(container)      -> { wasDrag(event) } click-vs-drag helper
   - CGGlobe.applySimEarth(THREE, ...) -> gives a three.js planet the same look
   Requires globe.gl (create) or three.js (applySimEarth) to be loaded
   by the host page.
   ============================================================ */
(function (global) {
    'use strict';

    var IMG = 'https://unpkg.com/three-globe/example/img/';

    var TEX = {
        satellite: IMG + 'earth-blue-marble.jpg',   /* NASA satellite imagery */
        relief: IMG + 'earth-topology.png',
        night: IMG + 'earth-night.jpg',
        sky: IMG + 'night-sky.png'
    };

    var LOOK = {
        atmosphereColor: '#6db6ff',
        atmosphereAltitude: 0.17,
        bumpScale: 6,
        simAtmosphere: '#4aa8ff'
    };

    /* ---------- globe.gl instance ---------- */
    function create(container, opts) {
        opts = opts || {};
        if (typeof global.Globe !== 'function' || !container) return null;

        var g = global.Globe()(container)
            .backgroundColor('rgba(0,0,0,0)')
            .globeImageUrl(TEX.satellite)
            .bumpImageUrl(TEX.relief)
            .showAtmosphere(true)
            .atmosphereColor(LOOK.atmosphereColor)
            .atmosphereAltitude(LOOK.atmosphereAltitude);

        if (opts.sky) g.backgroundImageUrl(TEX.sky);

        try {
            var mat = g.globeMaterial();
            if (mat) {
                mat.bumpScale = LOOK.bumpScale;
                if (mat.shininess !== undefined) mat.shininess = 8;
            }
        } catch (e) { /* cosmetic only */ }

        var accent = opts.accent || '#10b981';
        var p = opts.polygons;
        if (p) {
            g.polygonSideColor(p.sideColor || function () { return hexToRgba(accent, 0.16); });
            if (p.strokeColor) g.polygonStrokeColor(p.strokeColor);
            if (p.capColor) g.polygonCapColor(p.capColor);
            if (p.altitude) g.polygonAltitude(p.altitude);
            if (p.label) g.polygonLabel(p.label);
            if (p.onHover) g.onPolygonHover(p.onHover);
            if (p.onClick) g.onPolygonClick(p.onClick);
        }

        var c = g.controls();
        c.autoRotate = !!opts.autoRotate;
        c.autoRotateSpeed = opts.autoRotateSpeed || 0.6;
        c.enableDamping = true;
        c.dampingFactor = 0.08;
        if (opts.pov) g.pointOfView(opts.pov, 0);
        return g;
    }

    function hexToRgba(hex, a) {
        var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '');
        if (!m) return 'rgba(16,185,129,' + a + ')';
        return 'rgba(' + parseInt(m[1], 16) + ',' + parseInt(m[2], 16) + ',' + parseInt(m[3], 16) + ',' + a + ')';
    }

    /* Distinguish a click from a drag-to-rotate gesture. */
    function dragGuard(container, maxPx) {
        var limit = maxPx || 6;
        var down = null, maxDist = 0, lastDist = 0;
        container.addEventListener('pointerdown', function (e) {
            if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
            down = { x: e.clientX, y: e.clientY };
            maxDist = 0;
            lastDist = 0;
        });
        global.addEventListener('pointermove', function (e) {
            if (!down) return;
            var d = Math.hypot(e.clientX - down.x, e.clientY - down.y);
            if (d > maxDist) maxDist = d;
        }, true);
        global.addEventListener('pointerup', function (e) {
            if (!down) return;
            lastDist = Math.max(maxDist, Math.hypot(e.clientX - down.x, e.clientY - down.y));
            down = null;
        }, true);
        global.addEventListener('pointercancel', function () { down = null; }, true);
        return {
            wasDrag: function (event) {
                var d = lastDist;
                if (down && event && typeof event.clientX === 'number') {
                    d = Math.max(maxDist, Math.hypot(event.clientX - down.x, event.clientY - down.y));
                }
                return d > limit;
            }
        };
    }

    /* ---------- three.js planet (Solar Trivia) ---------- */
    function loadSimTexture(THREE, url, renderer, isColor) {
        return new Promise(function (resolve, reject) {
            var loader = new THREE.TextureLoader();
            loader.setCrossOrigin('anonymous');
            loader.load(url, function (tex) {
                if (isColor && THREE.sRGBEncoding && 'encoding' in tex) tex.encoding = THREE.sRGBEncoding;
                try {
                    if (renderer && renderer.capabilities) {
                        tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
                    }
                } catch (e) { /* ignore */ }
                tex.needsUpdate = true;
                resolve(tex);
            }, undefined, reject);
        });
    }

    /* Swap the procedural Earth in the solar-system sim for the shared
       satellite look. Procedural textures stay as the offline fallback. */
    function applySimEarth(THREE, target) {
        target = target || {};
        var renderer = target.renderer;
        var mat = target.material;
        if (mat) {
            loadSimTexture(THREE, TEX.satellite, renderer, true).then(function (tex) {
                if (target.isDisposed && target.isDisposed()) { tex.dispose(); return; }
                mat.map = tex;
                mat.roughnessMap = null;
                mat.roughness = 0.82;
                mat.needsUpdate = true;
            }).catch(function () { /* keep procedural fallback */ });
            loadSimTexture(THREE, TEX.relief, renderer, false).then(function (tex) {
                if (target.isDisposed && target.isDisposed()) { tex.dispose(); return; }
                mat.bumpMap = tex;
                mat.bumpScale = 0.9;
                mat.needsUpdate = true;
            }).catch(function () { });
        }
        if (target.nightMaterial && target.nightMaterial.uniforms && target.nightMaterial.uniforms.nightMap) {
            loadSimTexture(THREE, TEX.night, renderer, true).then(function (tex) {
                if (target.isDisposed && target.isDisposed()) { tex.dispose(); return; }
                target.nightMaterial.uniforms.nightMap.value = tex;
            }).catch(function () { });
        }
    }

    global.CGGlobe = {
        TEX: TEX,
        LOOK: LOOK,
        create: create,
        dragGuard: dragGuard,
        applySimEarth: applySimEarth,
        hexToRgba: hexToRgba
    };
})(window);
