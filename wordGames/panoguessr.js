/* ============================================================
           PANOGUESSR 360° — MapillaryJS + MapLibre GL JS (English)
           ============================================================ */
        const ROUNDS_PER_GAME = 5;
        const MAX_ROUND_POINTS = 5000;
        const HIGHSCORE_KEY = 'panoguessr_highscore';

        const TERRITORIES = [
            { id: 'world', label: 'World (All)', icon: 'fa-globe', bounds: [[-55, -165], [72, 175]], scaleKm: 2000 },
            { id: 'balkans', label: 'Balkans', icon: 'fa-mountain', bounds: [[36.5, 13.3], [46.9, 29.7]], scaleKm: 280 },
            { id: 'europe', label: 'Europe', icon: 'fa-landmark', bounds: [[35, -24], [70, 42]], scaleKm: 700 },
            { id: 'americas', label: 'Americas', icon: 'fa-mountain-sun', bounds: [[-54, -155], [66, -34]], scaleKm: 1500 },
            { id: 'asia', label: 'Asia', icon: 'fa-torii-gate', bounds: [[-8, 48], [60, 148]], scaleKm: 1300 },
            { id: 'africa', label: 'Africa & ME', icon: 'fa-sun', bounds: [[-35, -18], [37, 58]], scaleKm: 1300 }
        ];

        let allZones = [];
        let verifiedSeeds = [];
        let selectedTerritories = new Set(['world']);
        let gameMode = 'daily'; // 'daily' | 'free'
        let roundLocations = [];
        let currentRound = 0;
        let roundResults = [];
        let totalScore = 0;
        let currentGuess = null;
        let mlyViewer = null;
        let mlyViewerToken = '';
        let guessMap = null;
        let guessMapInitPromise = null;
        let guessMarker = null;
        let resultMap = null;
        let resultMapSeq = 0;
        let summaryMap = null;
        let summaryMapSeq = 0;
        let authInitPromise = null;
        let locationsInitPromise = null;
        let usedIds = new Set();
        let usedImageIds = new Set();
        let activeLoadSeq = 0;
        const roundResolvePromises = new Map();

        // Mapillary auth state & lazy library loaders
        let serverHasToken = false;
        let mapillaryToken = '';
        const zoneCache = new Map();
        const MLY_CFG_CACHE_KEY = 'panoguessr_mly_cfg_v1';
        const MLY_CFG_TTL_MS = 6 * 60 * 60 * 1000;
        let mapillaryLoadPromise = null;
        let maplibreLoadPromise = null;
        const prefetchedDailyFirst = new Map();
        const prefetchedDailyPromises = new Map();
        let prefetchedAnywhereLoc = null;
        let prefetchedAnywherePromise = null;
        let lobbyPrewarmTimer = null;

        function loadScriptWithFallback(urls, checkFn, label) {
            if (checkFn()) return Promise.resolve();
            return new Promise((resolve, reject) => {
                let idx = 0;
                const tryNext = () => {
                    if (checkFn()) return resolve();
                    if (idx >= urls.length) {
                        return reject(new Error(`${label} failed to load.`));
                    }
                    const script = document.createElement('script');
                    script.src = urls[idx++];
                    script.async = true;
                    script.onload = () => {
                        if (checkFn()) resolve();
                        else tryNext();
                    };
                    script.onerror = () => tryNext();
                    document.head.appendChild(script);
                };
                tryNext();
            });
        }

        function ensureMapillaryLoaded() {
            if (window.mapillary && window.mapillary.Viewer) return Promise.resolve();
            if (!mapillaryLoadPromise) {
                mapillaryLoadPromise = loadScriptWithFallback(
                    [
                        'https://cdn.jsdelivr.net/npm/mapillary-js@4.1.2/dist/mapillary.js',
                        'https://unpkg.com/mapillary-js@4.1.2/dist/mapillary.js'
                    ],
                    () => Boolean(window.mapillary && window.mapillary.Viewer),
                    'MapillaryJS'
                ).catch(err => {
                    mapillaryLoadPromise = null;
                    throw err;
                });
            }
            return mapillaryLoadPromise;
        }

        function ensureMapLibreLoaded() {
            if (window.maplibregl && window.maplibregl.Map) return Promise.resolve();
            if (!maplibreLoadPromise) {
                maplibreLoadPromise = loadScriptWithFallback(
                    [
                        'https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.js',
                        'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js'
                    ],
                    () => Boolean(window.maplibregl && window.maplibregl.Map),
                    'MapLibre GL JS'
                ).catch(err => {
                    maplibreLoadPromise = null;
                    throw err;
                });
            }
            return maplibreLoadPromise;
        }

        async function fetchWithTimeout(url, options = {}, timeoutMs = 4500) {
            if (typeof AbortController === 'undefined') {
                return fetch(url, options);
            }
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), timeoutMs);
            try {
                return await fetch(url, { ...options, signal: ctrl.signal });
            } finally {
                clearTimeout(timer);
            }
        }

        const MP_COOP_TARGET = 17500;
        const MP_PIN_COLORS = ['#0ea5e9', '#f59e0b', '#ec4899', '#a855f7'];
        const mpState = {
            active: false,
            ctx: null,
            mode: 'versus',
            localId: 'host',
            players: [],
            roundPins: {},
            readyNext: {},
            roundLocked: false,
            roundRevealed: false,
            coopTotal: 0,
            matchEnded: false,
            advanceTimer: null
        };

        const lobbyOverlay = document.getElementById('lobby-overlay');
        const resultOverlay = document.getElementById('result-overlay');
        const summaryOverlay = document.getElementById('summary-overlay');
        const mapDock = document.getElementById('map-dock');
        const mobileMapToggle = document.getElementById('mobile-map-toggle');
        const submitGuessBtn = document.getElementById('submit-guess-btn');
        const panoError = document.getElementById('pano-error');
        const panoErrorText = document.getElementById('pano-error-text');
        const panoLoading = document.getElementById('pano-loading');
        const panoLoadingText = document.getElementById('pano-loading-text');

        function isMpActive() {
            return mpState.active || Boolean(window.CGMP && typeof CGMP.isActive === 'function' && CGMP.isActive());
        }

        function mpEsc(str) {
            return String(str == null ? '' : str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;');
        }

        function mpGetLocalId(ctx) {
            if (ctx && ctx.localId) return ctx.localId;
            return (ctx && ctx.isHost) ? 'host' : 'guest';
        }

        function mpGetPlayers(ctx) {
            if (ctx && Array.isArray(ctx.players) && ctx.players.length) {
                return ctx.players.map((p, idx) => ({
                    id: p.id || (idx === 0 ? 'host' : `peer-${idx}`),
                    name: p.name || `Player ${idx + 1}`,
                    icon: p.icon || 'fa-gamepad'
                }));
            }
            const localId = mpGetLocalId(ctx);
            const peerId = localId === 'host' ? 'guest' : 'host';
            const list = [{
                id: localId,
                name: (ctx && ctx.localPlayer && ctx.localPlayer.name) || 'You',
                icon: (ctx && ctx.localPlayer && ctx.localPlayer.icon) || 'fa-gamepad'
            }];
            if (ctx && ctx.peerPlayer) {
                list.push({
                    id: peerId,
                    name: ctx.peerPlayer.name || 'Friend',
                    icon: ctx.peerPlayer.icon || 'fa-gamepad'
                });
            }
            if (ctx && !ctx.isHost && list.length === 2) list.reverse();
            return list;
        }

        function mpGetActivePlayers() {
            return mpState.players.filter(p => p.active);
        }

        function mpFindPlayer(id) {
            return mpState.players.find(p => p.id === id) || null;
        }

        function mpRenderStandings(statusText) {
            if (!mpState.active || !window.CGMP || !CGMP.isActive()) return;
            const pins = mpState.roundPins[currentRound] || {};
            const sorted = mpState.players.slice().sort((a, b) => {
                if (a.active !== b.active) return a.active ? -1 : 1;
                return b.totalScore - a.totalScore;
            });
            const rows = sorted.map(p => {
                const locked = Boolean(pins[p.id]);
                const tag = !p.active ? ' (left)' : (mpState.roundRevealed ? '' : (locked ? ' ✓' : ' …'));
                return {
                    id: p.id,
                    name: p.name,
                    value: `${p.totalScore.toLocaleString()} pts${tag}`,
                    active: !mpState.roundRevealed && locked,
                    dead: !p.active
                };
            });
            const defaultStatus = mpState.mode === 'coop'
                ? `R${currentRound + 1}/${ROUNDS_PER_GAME} · Team ${mpState.coopTotal.toLocaleString()} / ${MP_COOP_TARGET.toLocaleString()}`
                : `Round ${currentRound + 1}/${ROUNDS_PER_GAME}`;
            const status = statusText || defaultStatus;
            if (typeof CGMP.setStandings === 'function') {
                CGMP.setStandings(rows, status);
            } else if (typeof CGMP.setHud === 'function') {
                const me = rows.find(r => r.id === mpState.localId) || rows[0];
                const peer = rows.find(r => r.id !== mpState.localId) || rows[1];
                CGMP.setHud({
                    localLabel: me ? me.name : 'You',
                    localValue: me ? me.value : '0',
                    peerLabel: peer ? peer.name : 'Peer',
                    peerValue: peer ? peer.value : '0',
                    status
                });
            }
        }

        function showToast(msg) {
            const t = document.getElementById('toast');
            t.textContent = msg;
            t.classList.add('show');
            clearTimeout(t._timer);
            t._timer = setTimeout(() => t.classList.remove('show'), 2400);
        }

        function setLoading(visible, text) {
            if (text) panoLoadingText.textContent = text;
            panoLoading.classList.toggle('visible', Boolean(visible));
        }

        function setPanoError(visible, text) {
            if (text) panoErrorText.textContent = text;
            panoError.classList.toggle('visible', Boolean(visible));
        }

        function getTodayKey() {
            const d = new Date();
            const y = d.getFullYear();
            const m = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            return `${y}-${m}-${day}`;
        }

        function getTerritoryKey() {
            if (selectedTerritories.has('world')) return 'world';
            return Array.from(selectedTerritories).sort().join('+');
        }

        function getTerritoryLabel() {
            if (selectedTerritories.has('world')) return 'World';
            return Array.from(selectedTerritories)
                .map(id => TERRITORIES.find(t => t.id === id)?.label || id)
                .join(' + ');
        }

        // Deterministic PRNG (Mulberry32) for Daily 5 mode
        function hashString(str) {
            let h = 2166136261 >>> 0;
            for (let i = 0; i < str.length; i++) {
                h ^= str.charCodeAt(i);
                h = Math.imul(h, 16777619);
            }
            return h >>> 0;
        }
        function mulberry32(seed) {
            return function () {
                let t = seed += 0x6D2B79F5;
                t = Math.imul(t ^ (t >>> 15), t | 1);
                t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
                return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
            };
        }
        function seededShuffle(arr, seedStr) {
            const copy = [...arr];
            const rand = mulberry32(hashString(seedStr));
            for (let i = copy.length - 1; i > 0; i--) {
                const j = Math.floor(rand() * (i + 1));
                [copy[i], copy[j]] = [copy[j], copy[i]];
            }
            return copy;
        }
        function randomShuffle(arr) {
            const copy = [...arr];
            for (let i = copy.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [copy[i], copy[j]] = [copy[j], copy[i]];
            }
            return copy;
        }

        function haversineKm(lat1, lng1, lat2, lng2) {
            const R = 6371;
            const dLat = (lat2 - lat1) * Math.PI / 180;
            const dLng = (lng2 - lng1) * Math.PI / 180;
            const a = Math.sin(dLat / 2) ** 2 +
                Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
            return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        }

        function getScoreScaleKm() {
            if (gameMode === 'anywhere' || selectedTerritories.has('world') || selectedTerritories.size > 1) return 2000;
            const only = Array.from(selectedTerritories)[0];
            return TERRITORIES.find(t => t.id === only)?.scaleKm || 2000;
        }

        function computeScore(distanceKm) {
            if (distanceKm <= 0.15) return MAX_ROUND_POINTS;
            const scale = getScoreScaleKm();
            return Math.max(0, Math.round(MAX_ROUND_POINTS * Math.exp(-distanceKm / scale)));
        }

        function formatDistance(km) {
            if (km < 1) return `${Math.round(km * 1000)} m`;
            if (km < 100) return `${km.toFixed(1)} km`;
            return `${Math.round(km).toLocaleString()} km`;
        }

        function formatLocationTitle(loc) {
            return loc && loc.name ? loc.name : 'Mapillary Street View';
        }

        function matchesTerritory(item, territoryId) {
            if (territoryId === 'world') return true;
            if (territoryId === 'balkans') return Boolean(item.balkan);
            return item.region === territoryId;
        }

        function getPool() {
            if (selectedTerritories.has('world')) return allZones;
            const ids = Array.from(selectedTerritories);
            return allZones.filter(z => ids.some(id => matchesTerritory(z, id)));
        }

        function getSeedPool() {
            if (selectedTerritories.has('world')) return verifiedSeeds;
            const ids = Array.from(selectedTerritories);
            return verifiedSeeds.filter(s => ids.some(id => matchesTerritory(s, id)));
        }

        function getRank(score) {
            if (score >= 22500) return 'World Master';
            if (score >= 18500) return 'Globetrotter';
            if (score >= 13500) return 'Navigator';
            if (score >= 8000) return 'Explorer';
            return 'Traveler';
        }

        /* ---- MAPILLARY AUTH & API ---- */
        async function initMapillaryAuth() {
            try {
                const raw = sessionStorage.getItem(MLY_CFG_CACHE_KEY);
                if (raw) {
                    const cached = JSON.parse(raw);
                    if (cached && cached.accessToken && (Date.now() - Number(cached.ts || 0)) < MLY_CFG_TTL_MS) {
                        serverHasToken = true;
                        mapillaryToken = cached.accessToken;
                        return;
                    }
                }
            } catch (_) {}

            try {
                const res = await fetchWithTimeout('/api/mapillary?action=config', {}, 6000);
                if (!res.ok) return;
                const cfg = await res.json();
                if (cfg && cfg.configured && cfg.accessToken) {
                    serverHasToken = true;
                    mapillaryToken = cfg.accessToken;
                    try {
                        sessionStorage.setItem(MLY_CFG_CACHE_KEY, JSON.stringify({
                            accessToken: cfg.accessToken,
                            ts: Date.now()
                        }));
                    } catch (_) {}
                }
            } catch (_) {}
        }

        const MAX_BBOX_AREA = 0.0085; // Safely under Mapillary's 0.010 sq deg hard cap

        function clampBboxArea(bbox, maxArea = MAX_BBOX_AREA) {
            let [minLng, minLat, maxLng, maxLat] = bbox;
            const w = maxLng - minLng;
            const h = maxLat - minLat;
            const area = w * h;
            if (area > maxArea && area > 0) {
                const scale = Math.sqrt(maxArea / area);
                const cLng = (minLng + maxLng) / 2;
                const cLat = (minLat + maxLat) / 2;
                const hw = (w * scale) / 2;
                const hh = (h * scale) / 2;
                minLng = cLng - hw;
                maxLng = cLng + hw;
                minLat = cLat - hh;
                maxLat = cLat + hh;
            }
            return [
                Math.max(-180, minLng),
                Math.max(-85, minLat),
                Math.min(180, maxLng),
                Math.min(85, maxLat)
            ];
        }

        function expandBbox(bbox, pad) {
            return clampBboxArea([
                bbox[0] - pad,
                bbox[1] - pad,
                bbox[2] + pad,
                bbox[3] + pad
            ]);
        }

        function isMapillaryScanLimitError(msg) {
            return /checked\s+\d+\s+images|bounding box area is too large/i.test(String(msg || ''));
        }

        async function fetchMapillaryPanosInBbox(bbox, limit = 4) {
            const safeBbox = clampBboxArea(bbox);
            const key = `${safeBbox.map(n => n.toFixed(4)).join(',')}|${limit}`;
            if (zoneCache.has(key)) return zoneCache.get(key);

            let items = null;

            // Query Mapillary Graph API directly from the browser when token is present
            // to avoid extra serverless function round-trips and cold starts.
            if (mapillaryToken) {
                const url =
                    `https://graph.mapillary.com/images` +
                    `?access_token=${encodeURIComponent(mapillaryToken)}` +
                    `&fields=id,geometry,computed_geometry,is_pano,creator` +
                    `&bbox=${safeBbox.map(n => n.toFixed(5)).join(',')}` +
                    `&is_pano=true` +
                    `&limit=${limit}`;
                try {
                    const res = await fetchWithTimeout(url, {}, 4500);
                    if (!res.ok) {
                        const errBody = await res.json().catch(() => ({}));
                        const msg = (errBody.error && errBody.error.message) || `Mapillary API error (${res.status})`;
                        if (isMapillaryScanLimitError(msg)) {
                            zoneCache.set(key, []);
                            return [];
                        }
                        if (!serverHasToken) throw new Error(msg);
                    } else {
                        const json = await res.json();
                        items = Array.isArray(json.data) ? json.data : [];
                    }
                } catch (err) {
                    if (!serverHasToken) throw err;
                }
            }

            // Fallback to server proxy if direct query did not succeed
            if (items === null && serverHasToken) {
                const res = await fetchWithTimeout(
                    `/api/mapillary?action=images&bbox=${safeBbox.map(n => n.toFixed(5)).join(',')}&limit=${limit}`,
                    { cache: 'no-store' },
                    5500
                );
                if (!res.ok) {
                    const errBody = await res.json().catch(() => ({}));
                    const msg = errBody.error || `Server Mapillary error (${res.status})`;
                    if (isMapillaryScanLimitError(msg)) {
                        zoneCache.set(key, []);
                        return [];
                    }
                    throw new Error(msg);
                }
                const json = await res.json();
                items = Array.isArray(json.data) ? json.data : [];
            }

            const valid = (items || []).filter(it =>
                it &&
                it.id &&
                it.geometry &&
                Array.isArray(it.geometry.coordinates) &&
                it.geometry.coordinates.length >= 2 &&
                it.is_pano !== false
            );
            zoneCache.set(key, valid);
            return valid;
        }

        function getPanoCoords(item) {
            if (item && item.computed_geometry && Array.isArray(item.computed_geometry.coordinates) && item.computed_geometry.coordinates.length >= 2) {
                return item.computed_geometry.coordinates;
            }
            if (item && item.geometry && Array.isArray(item.geometry.coordinates) && item.geometry.coordinates.length >= 2) {
                return item.geometry.coordinates;
            }
            return null;
        }

        function preferReconstructedPanos(list) {
            const withSfm = list.filter(p => p && p.computed_geometry);
            if (withSfm.length) return withSfm;
            return list;
        }

        // Resolves as soon as the FIRST promise produces a truthy value (doesn't wait for slow stragglers)
        function raceFirstTruthy(promises) {
            return new Promise((resolve) => {
                if (!promises.length) return resolve(null);
                let remaining = promises.length;
                let done = false;
                for (const p of promises) {
                    Promise.resolve(p)
                        .then(val => {
                            if (!done && val) {
                                done = true;
                                resolve(val);
                            } else if (!done && --remaining === 0) {
                                resolve(null);
                            }
                        })
                        .catch(() => {
                            if (!done && --remaining === 0) {
                                resolve(null);
                            }
                        });
                }
            });
        }

        async function resolveZoneToLocation(zone, roundIndex, deterministicSeed, recordUsed = true) {
            // Already resolved concrete Mapillary image
            if (zone && zone.imageId && Number.isFinite(zone.lat) && Number.isFinite(zone.lng)) {
                return zone;
            }

            const cLng = (zone.bbox[0] + zone.bbox[2]) / 2;
            const cLat = (zone.bbox[1] + zone.bbox[3]) / 2;
            const tryBboxes = [
                { bbox: clampBboxArea(zone.bbox), limit: 3 },
                { bbox: clampBboxArea([cLng - 0.04, cLat - 0.04, cLng + 0.04, cLat + 0.04]), limit: 2 }
            ];

            for (const entry of tryBboxes) {
                try {
                    const panos = await fetchMapillaryPanosInBbox(entry.bbox, entry.limit);
                    const fresh = preferReconstructedPanos(
                        recordUsed ? panos.filter(p => !usedImageIds.has(String(p.id))) : panos
                    );
                    if (fresh.length) {
                        let chosen;
                        if (deterministicSeed) {
                            const sorted = fresh.slice().sort((a, b) => String(a.id).localeCompare(String(b.id)));
                            const rng = mulberry32(hashString(`${deterministicSeed}-${zone.id}-${roundIndex}`));
                            chosen = sorted[Math.floor(rng() * sorted.length)];
                        } else {
                            chosen = fresh[Math.floor(Math.random() * fresh.length)];
                        }
                        const coords = getPanoCoords(chosen);
                        if (!coords) continue;
                        const [lng, lat] = coords;
                        const imageId = String(chosen.id);
                        if (recordUsed) usedImageIds.add(imageId);
                        return {
                            id: `${zone.id}:${imageId}`,
                            imageId,
                            name: zone.name,
                            region: zone.region,
                            balkan: Boolean(zone.balkan),
                            lat: Number(lat),
                            lng: Number(lng),
                            credit: (chosen.creator && chosen.creator.username) || 'Mapillary Contributor'
                        };
                    }
                } catch (err) {
                    console.warn('Mapillary bbox query failed:', zone.id, err);
                }
            }

            return null;
        }

        // Rough populated-land regions across Earth so random sampling hits real roads quickly
        const WORLD_LAND_BOXES = [
            [-125, 25, -66, 50],   // North America (US / S. Canada)
            [-108, 14, -77, 26],   // Mexico / Central America / Caribbean
            [-80, -35, -35, 10],   // South America (North/Central)
            [-75, -54, -53, -34],  // Southern Cone
            [-10, 36, 40, 62],     // Europe
            [-24, 63, -13, 66],    // Iceland
            [-17, 18, 52, 37],     // North Africa & Middle East
            [-17, -35, 50, 18],    // Sub-Saharan Africa
            [26, 45, 90, 60],      // Eastern Europe / Central Asia
            [68, 8, 106, 36],      // South Asia & SE Asia mainland
            [95, -10, 142, 22],    // Maritime SE Asia
            [105, 20, 146, 46],    // East Asia
            [113, -44, 154, -12],  // Australia
            [166, -47, 179, -34]   // New Zealand
        ];

        function formatCoords(lat, lng) {
            const ns = lat >= 0 ? 'N' : 'S';
            const ew = lng >= 0 ? 'E' : 'W';
            return `${Math.abs(lat).toFixed(3)}° ${ns}, ${Math.abs(lng).toFixed(3)}° ${ew}`;
        }

        async function reverseGeocodeEnglish(lat, lng) {
            try {
                const res = await fetchWithTimeout(
                    `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&zoom=8&accept-language=en`,
                    {},
                    5000
                );
                if (!res.ok) return null;
                const d = await res.json();
                const addr = d && d.address;
                if (!addr) return d && d.display_name ? d.display_name : null;
                const place = addr.city || addr.town || addr.village || addr.municipality || addr.state || addr.region;
                const country = addr.country;
                if (place && country) return `${place}, ${country}`;
                return country || place || null;
            } catch (_) {
                return null;
            }
        }

        async function probeRandomLandPano() {
            const box = WORLD_LAND_BOXES[Math.floor(Math.random() * WORLD_LAND_BOXES.length)];
            const lng = box[0] + Math.random() * (box[2] - box[0]);
            const lat = box[1] + Math.random() * (box[3] - box[1]);
            const half = 0.042; // 0.084 x 0.084 = 0.0071 sq deg (under Mapillary's 0.010 limit)
            const bbox = clampBboxArea([lng - half, lat - half, lng + half, lat + half]);
            const panos = await fetchMapillaryPanosInBbox(bbox, 2);
            const fresh = preferReconstructedPanos(panos.filter(p => !usedImageIds.has(String(p.id))));
            if (!fresh.length) return null;
            return fresh[Math.floor(Math.random() * fresh.length)];
        }

        async function resolveAnywhereLocation(roundIndex, recordUsed = true) {
            // Fast parallel waves using raceFirstTruthy: resolves as soon as the FASTEST probe hits
            for (let wave = 0; wave < 3; wave++) {
                const chosen = await raceFirstTruthy([
                    probeRandomLandPano(),
                    probeRandomLandPano(),
                    probeRandomLandPano(),
                    probeRandomLandPano(),
                    probeRandomLandPano(),
                    probeRandomLandPano(),
                    probeRandomLandPano(),
                    probeRandomLandPano()
                ]);
                if (chosen) {
                    const coords = getPanoCoords(chosen);
                    if (coords) {
                        const [cLng, cLat] = coords;
                        const imageId = String(chosen.id);
                        if (recordUsed) usedImageIds.add(imageId);
                        return {
                            id: `anywhere:${imageId}`,
                            imageId,
                            name: formatCoords(Number(cLat), Number(cLng)),
                            needsGeocode: true,
                            region: 'world',
                            balkan: false,
                            lat: Number(cLat),
                            lng: Number(cLng),
                            credit: (chosen.creator && chosen.creator.username) || 'Mapillary Contributor'
                        };
                    }
                }
            }
            // Fallback to a random global zone (resolve on first hit)
            const candidates = randomShuffle(allZones.filter(z => !usedIds.has(z.id))).slice(0, 4);
            const hit = await raceFirstTruthy(
                candidates.map(z => resolveZoneToLocation(z, roundIndex, '', recordUsed).then(r => (r ? { z, r } : null)))
            );
            if (hit) {
                if (recordUsed) usedIds.add(hit.z.id);
                return hit.r;
            }
            // Last resort: verified Mapillary seed IDs
            const seedPool = verifiedSeeds.filter(s => !usedImageIds.has(String(s.imageId)));
            if (seedPool.length) {
                const seed = seedPool[Math.floor(Math.random() * seedPool.length)];
                if (recordUsed) usedImageIds.add(String(seed.imageId));
                return { ...seed };
            }
            throw new Error('Could not find a 360° Mapillary street view on this try.');
        }

        function prewarmLobbyLocations() {
            if (!mapillaryToken || !allZones.length || lobbyOverlay.classList.contains('hidden')) return;

            // 1. Pre-resolve Daily 5 Round 1 for the currently selected territory
            const territoryKey = getTerritoryKey();
            const dailyCacheKey = `${getTodayKey()}|${territoryKey}`;
            if (!prefetchedDailyFirst.has(dailyCacheKey) && !prefetchedDailyPromises.has(dailyCacheKey)) {
                const pool = getPool();
                if (pool.length >= ROUNDS_PER_GAME) {
                    const seed = `panoguessr-${getTodayKey()}-${territoryKey}`;
                    const firstZone = seededShuffle(pool, seed)[0];
                    if (firstZone) {
                        const p = resolveZoneToLocation(firstZone, 0, seed, false)
                            .then(loc => {
                                if (loc) prefetchedDailyFirst.set(dailyCacheKey, loc);
                                return loc;
                            })
                            .catch(() => null)
                            .finally(() => {
                                prefetchedDailyPromises.delete(dailyCacheKey);
                            });
                        prefetchedDailyPromises.set(dailyCacheKey, p);
                    }
                }
            }

            // 2. Pre-resolve 1 Anywhere on Earth location so standalone mode starts instantly
            if (!prefetchedAnywhereLoc && !prefetchedAnywherePromise) {
                prefetchedAnywherePromise = resolveAnywhereLocation(0, false)
                    .then(loc => {
                        if (loc) prefetchedAnywhereLoc = loc;
                        return loc;
                    })
                    .catch(() => null)
                    .finally(() => {
                        prefetchedAnywherePromise = null;
                    });
            }
        }

        function scheduleLobbyPrewarm() {
            clearTimeout(lobbyPrewarmTimer);
            lobbyPrewarmTimer = setTimeout(() => prewarmLobbyLocations(), 250);
        }

        async function resolveRoundLocation(roundIndex) {
            const candidate = roundLocations[roundIndex];
            if (candidate && candidate.imageId && Number.isFinite(candidate.lat) && Number.isFinite(candidate.lng)) {
                return candidate;
            }
            if (roundResolvePromises.has(roundIndex)) {
                return roundResolvePromises.get(roundIndex);
            }

            const task = (async () => {
                if (gameMode === 'anywhere' && !mpState.active) {
                    if (roundIndex === 0 && prefetchedAnywhereLoc) {
                        const warmed = prefetchedAnywhereLoc;
                        prefetchedAnywhereLoc = null;
                        usedImageIds.add(String(warmed.imageId));
                        roundLocations[roundIndex] = warmed;
                        return warmed;
                    }
                    if (roundIndex === 0 && prefetchedAnywherePromise) {
                        const warmed = await prefetchedAnywherePromise;
                        if (warmed && prefetchedAnywhereLoc === warmed) {
                            prefetchedAnywhereLoc = null;
                            usedImageIds.add(String(warmed.imageId));
                            roundLocations[roundIndex] = warmed;
                            return warmed;
                        }
                    }
                    const resolved = await resolveAnywhereLocation(roundIndex);
                    roundLocations[roundIndex] = resolved;
                    return resolved;
                }

                const detSeed = (gameMode === 'daily' && !mpState.active)
                    ? `panoguessr-${getTodayKey()}-${getTerritoryKey()}`
                    : '';

                if (roundIndex === 0 && detSeed) {
                    const dailyCacheKey = `${getTodayKey()}|${getTerritoryKey()}`;
                    let warmed = prefetchedDailyFirst.get(dailyCacheKey) || null;
                    if (!warmed && prefetchedDailyPromises.has(dailyCacheKey)) {
                        warmed = await prefetchedDailyPromises.get(dailyCacheKey);
                    }
                    if (warmed && warmed.imageId && Number.isFinite(warmed.lat) && Number.isFinite(warmed.lng)) {
                        usedImageIds.add(String(warmed.imageId));
                        const copy = { ...warmed };
                        roundLocations[roundIndex] = copy;
                        return copy;
                    }
                }

                // 1. Try the assigned zone first
                let resolved = null;
                let lastErr = null;
                try {
                    resolved = await resolveZoneToLocation(candidate, roundIndex, detSeed);
                } catch (err) {
                    lastErr = err;
                }

                // 2. If assigned zone had no 360° images, race 3 backup zones in parallel
                if (!resolved) {
                    const backups = randomShuffle(getPool().filter(z => !usedIds.has(z.id))).slice(0, 3);
                    const hit = await raceFirstTruthy(
                        backups.map(bz => resolveZoneToLocation(bz, roundIndex, detSeed).then(r => (r ? { bz, r } : null)))
                    );
                    if (hit) {
                        usedIds.add(hit.bz.id);
                        resolved = hit.r;
                    }
                }

                // 3. Final fallback to verified Mapillary seed IDs in the same territory
                if (!resolved) {
                    const seedPool = getSeedPool().filter(s => !usedImageIds.has(String(s.imageId)));
                    if (seedPool.length) {
                        const seed = seedPool[Math.floor(Math.random() * seedPool.length)];
                        usedImageIds.add(String(seed.imageId));
                        resolved = { ...seed };
                    }
                }

                if (!resolved) {
                    throw lastErr || new Error('Could not find a 360° Mapillary street view in this territory.');
                }

                roundLocations[roundIndex] = resolved;
                return resolved;
            })().finally(() => {
                roundResolvePromises.delete(roundIndex);
            });

            roundResolvePromises.set(roundIndex, task);
            return task;
        }

        function prefetchNextRound(fromRound) {
            const nextIdx = fromRound + 1;
            if (nextIdx >= ROUNDS_PER_GAME) return;
            if (mpState.active && mpState.ctx && !mpState.ctx.isHost) return;
            const nextLoc = roundLocations[nextIdx];
            if (!nextLoc || (nextLoc.imageId && Number.isFinite(nextLoc.lat))) return;
            resolveRoundLocation(nextIdx).catch(() => {});
        }

        /* ---- MAPILLARYJS VIEWER ---- */
        function destroyViewer() {
            if (mlyViewer) {
                try { mlyViewer.remove(); } catch (_) {}
                mlyViewer = null;
                mlyViewerToken = '';
            }
            const container = document.getElementById('panorama');
            if (container) container.innerHTML = '';
        }

        async function showMapillaryImage(imageId, locRef = null) {
            if (!window.mapillary || !window.mapillary.Viewer) {
                setLoading(true, 'Loading 360° street viewer…');
                await ensureMapillaryLoaded();
            }
            if (!window.mapillary || !window.mapillary.Viewer) {
                throw new Error('MapillaryJS failed to load.');
            }
            // Fresh Viewer per round flushes MapillaryJS's spatial cache so distant
            // round jumps never show stale frames or accumulate broken neighbor meshes.
            destroyViewer();
            mlyViewerToken = mapillaryToken;

            return new Promise((resolve) => {
                let settled = false;
                const finish = () => {
                    if (settled) return;
                    settled = true;
                    clearTimeout(timer);
                    resolve();
                };
                const timer = setTimeout(finish, 4500);

                mlyViewer = new mapillary.Viewer({
                    accessToken: mapillaryToken,
                    container: 'panorama',
                    imageId: String(imageId),
                    component: {
                        cover: false,
                        bearing: true,
                        direction: true,
                        sequence: false,
                        zoom: true,
                        attribution: true
                    }
                });

                let initialSynced = false;
                mlyViewer.on('image', (event) => {
                    if (!initialSynced && event && event.image) {
                        initialSynced = true;
                        const img = event.image;
                        // Lock round coordinates to the exact image MapillaryJS actually rendered
                        if (locRef && img.lngLat && Number.isFinite(img.lngLat.lat) && Number.isFinite(img.lngLat.lng)) {
                            locRef.lat = Number(img.lngLat.lat);
                            locRef.lng = Number(img.lngLat.lng);
                            if (locRef.needsGeocode) {
                                locRef.name = formatCoords(locRef.lat, locRef.lng);
                            }
                        }
                        if (locRef && img.id) {
                            locRef.imageId = String(img.id);
                        }
                    }
                    setLoading(false);
                    finish();
                });
            });
        }

        window.addEventListener('resize', () => {
            if (mlyViewer) {
                try { mlyViewer.resize(); } catch (_) {}
            }
        });

        /* ---- TERRITORY UI ---- */
        function renderTerritories() {
            const grid = document.getElementById('territory-grid');
            grid.innerHTML = '';

            TERRITORIES.forEach(t => {
                const count = allZones.filter(z => matchesTerritory(z, t.id)).length;

                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = `territory-btn${selectedTerritories.has(t.id) ? ' active' : ''}`;
                btn.innerHTML = `
                    <span class="t-name"><i class="fa-solid ${t.icon}"></i> ${t.label}</span>
                    <span class="t-count">${count} city zones</span>
                `;
                btn.addEventListener('click', () => {
                    if (t.id === 'world') {
                        selectedTerritories = new Set(['world']);
                    } else {
                        selectedTerritories.delete('world');
                        if (selectedTerritories.has(t.id)) {
                            selectedTerritories.delete(t.id);
                            if (selectedTerritories.size === 0) selectedTerritories.add('world');
                        } else {
                            selectedTerritories.add(t.id);
                        }
                    }
                    renderTerritories();
                    scheduleLobbyPrewarm();
                });
                grid.appendChild(btn);
            });

            const pool = getPool();
            document.getElementById('pool-count-lbl').textContent = `${pool.length} live Mapillary zones`;
            let best = 0;
            let savedDaily = null;
            const dailyKey = `panoguessr_daily_${getTodayKey()}_${getTerritoryKey()}`;
            try {
                const rawBest = Number(localStorage.getItem(HIGHSCORE_KEY));
                best = Number.isFinite(rawBest) && rawBest > 0 ? rawBest : 0;
                savedDaily = localStorage.getItem(dailyKey);
            } catch (_) {}
            document.getElementById('best-score-lbl').textContent = `Best: ${best.toLocaleString()}`;

            const note = document.getElementById('daily-done-note');
            if (savedDaily) {
                try {
                    const parsed = JSON.parse(savedDaily);
                    if (parsed && Number.isFinite(Number(parsed.totalScore))) {
                        note.textContent = `✓ Completed today (${Number(parsed.totalScore).toLocaleString()} / 25,000) — click to replay`;
                        note.classList.add('visible');
                    } else {
                        note.classList.remove('visible');
                    }
                } catch (_) { note.classList.remove('visible'); }
            } else {
                note.classList.remove('visible');
            }
        }

        /* ---- MAPLIBRE GL JS (OPENFREEMAP ENGLISH LABELS) ---- */
        let cachedEnglishStyle = null;
        let englishStylePromise = null;
        const OPENFREEMAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

        function applyEnglishLabels(style) {
            if (!style || !Array.isArray(style.layers)) return style;
            for (const layer of style.layers) {
                if (!layer.layout) continue;
                const tf = layer.layout['text-field'];
                if (!tf) continue;
                // Keep road shield numbers intact
                const tfStr = JSON.stringify(tf);
                if (tfStr.includes('"ref"') || tfStr.includes('ref_length')) continue;
                layer.layout['text-field'] = [
                    'coalesce',
                    ['get', 'name:en'],
                    ['get', 'name:latin'],
                    ['get', 'name']
                ];
            }
            return style;
        }

        function getEnglishMapStyle() {
            if (cachedEnglishStyle) return Promise.resolve(cachedEnglishStyle);
            if (englishStylePromise) return englishStylePromise;
            englishStylePromise = fetchWithTimeout(OPENFREEMAP_STYLE_URL, {}, 5000)
                .then(r => {
                    if (!r.ok) throw new Error('Could not load OpenFreeMap style');
                    return r.json();
                })
                .then(style => {
                    cachedEnglishStyle = applyEnglishLabels(style);
                    return cachedEnglishStyle;
                })
                .catch(() => {
                    englishStylePromise = null;
                    return OPENFREEMAP_STYLE_URL;
                });
            return englishStylePromise;
        }

        function createPinElement(type, label = '', bgColor = '') {
            const el = document.createElement('div');
            el.className = `pin-${type}`;
            if (bgColor) el.style.background = bgColor;
            el.innerHTML = label;
            return el;
        }

        function leafletBoundsToLngLat(bounds) {
            return [[bounds[0][1], bounds[0][0]], [bounds[1][1], bounds[1][0]]];
        }

        function addLinesLayer(map, lines) {
            const features = lines.map(line => ({
                type: 'Feature',
                properties: {
                    color: line.color || '#0ea5e9',
                    width: line.weight || 3,
                    opacity: line.opacity != null ? line.opacity : 0.9,
                    dashed: Boolean(line.dashed)
                },
                geometry: {
                    type: 'LineString',
                    coordinates: [[line.fromLng, line.fromLat], [line.toLng, line.toLat]]
                }
            }));
            const srcId = 'pano-lines';
            const add = () => {
                if (map.getSource(srcId)) {
                    map.getSource(srcId).setData({ type: 'FeatureCollection', features });
                    return;
                }
                map.addSource(srcId, {
                    type: 'geojson',
                    data: { type: 'FeatureCollection', features }
                });
                map.addLayer({
                    id: 'pano-lines-solid',
                    type: 'line',
                    source: srcId,
                    filter: ['==', ['get', 'dashed'], false],
                    layout: { 'line-cap': 'round', 'line-join': 'round' },
                    paint: {
                        'line-color': ['get', 'color'],
                        'line-width': ['get', 'width'],
                        'line-opacity': ['get', 'opacity']
                    }
                });
                map.addLayer({
                    id: 'pano-lines-dashed',
                    type: 'line',
                    source: srcId,
                    filter: ['==', ['get', 'dashed'], true],
                    layout: { 'line-cap': 'round', 'line-join': 'round' },
                    paint: {
                        'line-color': ['get', 'color'],
                        'line-width': ['get', 'width'],
                        'line-opacity': ['get', 'opacity'],
                        'line-dasharray': [2, 2]
                    }
                });
            };
            if (map.isStyleLoaded()) add();
            else map.once('load', add);
        }

        function fitMapToLngLats(map, lngLats, options = {}) {
            if (!lngLats.length) return;
            const bounds = new maplibregl.LngLatBounds(lngLats[0], lngLats[0]);
            for (let i = 1; i < lngLats.length; i++) bounds.extend(lngLats[i]);
            map.fitBounds(bounds, {
                padding: options.padding || 45,
                maxZoom: options.maxZoom || 12,
                duration: 0
            });
        }

        async function initGuessMap() {
            if (!guessMap) {
                if (!guessMapInitPromise) {
                    guessMapInitPromise = Promise.all([ensureMapLibreLoaded(), getEnglishMapStyle()]).then(([, style]) => {
                        if (guessMap) return;
                        guessMap = new maplibregl.Map({
                            container: 'guess-map',
                            style,
                            center: [10, 20],
                            zoom: 1,
                            minZoom: 0.8,
                            attributionControl: true
                        });
                        guessMap.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-left');

                        guessMap.on('click', e => {
                            if (mpState.active && (mpState.roundLocked || mpState.roundRevealed)) return;
                            const lng = ((e.lngLat.lng + 180) % 360 + 360) % 360 - 180;
                            currentGuess = { lat: e.lngLat.lat, lng };
                            if (guessMarker) {
                                guessMarker.setLngLat([currentGuess.lng, currentGuess.lat]);
                            } else {
                                guessMarker = new maplibregl.Marker({
                                    element: createPinElement('guess', '<i class="fa-solid fa-location-dot"></i>'),
                                    anchor: 'center'
                                })
                                    .setLngLat([currentGuess.lng, currentGuess.lat])
                                    .addTo(guessMap);
                            }
                            submitGuessBtn.disabled = false;
                            submitGuessBtn.textContent = 'Lock In Guess';
                        });
                    }).catch(() => {
                        showToast('Guess map failed to load. Check your connection.');
                    }).finally(() => {
                        guessMapInitPromise = null;
                    });
                }
                await guessMapInitPromise;
            }
            if (!guessMap) return;
            if (guessMarker) {
                guessMarker.remove();
                guessMarker = null;
            }
            currentGuess = null;
            submitGuessBtn.disabled = true;
            submitGuessBtn.textContent = 'Place a pin on the map';

            if (gameMode !== 'anywhere' && !selectedTerritories.has('world') && selectedTerritories.size === 1) {
                const t = TERRITORIES.find(x => x.id === Array.from(selectedTerritories)[0]);
                if (t) guessMap.fitBounds(leafletBoundsToLngLat(t.bounds), { padding: 14, duration: 0 });
            } else {
                guessMap.jumpTo({ center: [10, 20], zoom: 1 });
            }
            setTimeout(() => guessMap && guessMap.resize(), 260);
        }

        /* ---- GAME FLOW ---- */
        async function startGame(mode) {
            if (!allZones.length && locationsInitPromise) {
                await locationsInitPromise;
            }
            if (!mapillaryToken && authInitPromise) {
                await authInitPromise;
            }
            if (!mapillaryToken) {
                showToast('Mapillary access token is not configured on the server.');
                return;
            }

            gameMode = mode;
            currentRound = 0;
            roundResults = [];
            totalScore = 0;
            usedImageIds = new Set();
            roundResolvePromises.clear();

            if (mode === 'anywhere') {
                roundLocations = Array.from({ length: ROUNDS_PER_GAME }, (_, i) => ({ id: `anywhere-slot-${i}` }));
                usedIds = new Set();
            } else {
                const pool = getPool();
                if (pool.length < ROUNDS_PER_GAME) {
                    showToast(`Select territories with at least ${ROUNDS_PER_GAME} zones.`);
                    return;
                }
                if (mode === 'daily') {
                    const seed = `panoguessr-${getTodayKey()}-${getTerritoryKey()}`;
                    roundLocations = seededShuffle(pool, seed).slice(0, ROUNDS_PER_GAME).map(z => ({ ...z }));
                } else {
                    roundLocations = randomShuffle(pool).slice(0, ROUNDS_PER_GAME).map(z => ({ ...z }));
                }
                usedIds = new Set(roundLocations.map(z => z.id));
            }

            lobbyOverlay.classList.add('hidden');
            resultOverlay.classList.add('hidden');
            summaryOverlay.classList.add('hidden');
            mapDock.classList.remove('hidden');
            mobileMapToggle.classList.add('visible');

            loadRound();
        }

        function updateHud() {
            if (mpState.active) {
                const modeLbl = mpState.mode === 'coop' ? 'Co-op Best-Pin' : 'Royale';
                document.getElementById('hud-mode').textContent = `${modeLbl} · ${getTerritoryLabel()}`;
            } else if (gameMode === 'anywhere') {
                document.getElementById('hud-mode').textContent = 'Anywhere on Earth';
            } else {
                document.getElementById('hud-mode').textContent =
                    `${gameMode === 'daily' ? 'Daily 5' : 'Free Play'} · ${getTerritoryLabel()}`;
            }
            document.getElementById('hud-round').textContent = `${currentRound + 1} / ${ROUNDS_PER_GAME}`;
            document.getElementById('hud-score').textContent = totalScore.toLocaleString();
        }

        async function loadRound() {
            const loadSeq = ++activeLoadSeq;
            if (mpState.advanceTimer) {
                clearTimeout(mpState.advanceTimer);
                mpState.advanceTimer = null;
            }
            if (mpState.active) {
                mpState.roundLocked = false;
                mpState.roundRevealed = false;
            }
            updateHud();
            setPanoError(false);
            setLoading(true, 'Finding an explorable 360° street…');
            mapDock.classList.remove('mobile-open');

            // If guessMap already exists (Rounds 2-5), reset it immediately.
            // On Round 1, let the 360° panorama claim network & main thread first,
            // and initialize the minimap as soon as the pano renders (or after a short fallback).
            let mapFallbackTimer = null;
            if (guessMap) {
                initGuessMap();
            } else {
                currentGuess = null;
                submitGuessBtn.disabled = true;
                submitGuessBtn.textContent = 'Place a pin on the map';
                mapFallbackTimer = setTimeout(() => {
                    if (loadSeq === activeLoadSeq && !guessMap && lobbyOverlay.classList.contains('hidden')) {
                        initGuessMap();
                    }
                }, 1200);
            }

            // Guests in multiplayer wait for host to resolve & broadcast concrete imageId
            if (mpState.active && mpState.ctx && !mpState.ctx.isHost) {
                const existing = roundLocations[currentRound];
                if (!existing || !existing.imageId) {
                    setLoading(true, 'Waiting for host to drop the street view…');
                    mpRenderStandings();
                    return;
                }
            }

            try {
                const loc = await resolveRoundLocation(currentRound);
                if (loadSeq !== activeLoadSeq) {
                    if (mapFallbackTimer) clearTimeout(mapFallbackTimer);
                    return;
                }

                if (mpState.active && mpState.ctx && mpState.ctx.isHost) {
                    CGMP.send('round_loc', {
                        fromId: mpState.localId,
                        round: currentRound,
                        loc
                    });
                }

                await showMapillaryImage(loc.imageId, loc);
                if (mapFallbackTimer) clearTimeout(mapFallbackTimer);
                if (loadSeq !== activeLoadSeq) return;
                setLoading(false);
                if (!guessMap) initGuessMap();
                prefetchNextRound(currentRound);
                if (mpState.active) mpRenderStandings();
            } catch (err) {
                if (mapFallbackTimer) clearTimeout(mapFallbackTimer);
                if (loadSeq !== activeLoadSeq) return;
                setLoading(false);
                if (!guessMap && lobbyOverlay.classList.contains('hidden')) initGuessMap();
                if (lobbyOverlay.classList.contains('hidden')) {
                    setPanoError(true, err.message || "This Mapillary street view couldn't load.");
                }
            }
        }

        document.getElementById('skip-pano-btn').addEventListener('click', () => {
            if (mpState.active) {
                if (mpState.roundLocked || mpState.roundRevealed) return;
                if (mpState.ctx && mpState.ctx.isHost) {
                    mpHostSwapCurrentLocation();
                } else {
                    CGMP.send('swap_req', { fromId: mpState.localId, round: currentRound }, { toHostOnly: true });
                    showToast('Requested host to swap street view…');
                }
                return;
            }
            if (gameMode === 'anywhere') {
                roundResolvePromises.delete(currentRound);
                roundLocations[currentRound] = { id: `anywhere-slot-${currentRound}-${Date.now()}` };
                loadRound();
                showToast('Searching for a new spot on Earth…');
                return;
            }
            const pool = getPool().filter(z => !usedIds.has(z.id));
            if (!pool.length) {
                showToast('No backup zones left in this territory.');
                return;
            }
            roundResolvePromises.delete(currentRound);
            const replacement = { ...pool[Math.floor(Math.random() * pool.length)] };
            usedIds.add(replacement.id);
            roundLocations[currentRound] = replacement;
            loadRound();
            showToast('Swapped to a new 360° street');
        });

        function submitGuess() {
            const loc = roundLocations[currentRound];
            if (!currentGuess || !loc || !Number.isFinite(loc.lat) || !Number.isFinite(loc.lng)) return;

            const distKm = haversineKm(currentGuess.lat, currentGuess.lng, loc.lat, loc.lng);
            const points = computeScore(distKm);

            if (mpState.active) {
                if (mpState.roundLocked || mpState.roundRevealed) return;
                mpState.roundLocked = true;
                submitGuessBtn.disabled = true;
                submitGuessBtn.textContent = 'Locked in — waiting for others…';

                if (!mpState.roundPins[currentRound]) mpState.roundPins[currentRound] = {};
                mpState.roundPins[currentRound][mpState.localId] = {
                    round: currentRound,
                    lat: currentGuess.lat,
                    lng: currentGuess.lng,
                    distKm,
                    score: points
                };

                CGMP.send('pin', {
                    fromId: mpState.localId,
                    round: currentRound,
                    lat: currentGuess.lat,
                    lng: currentGuess.lng,
                    distKm,
                    score: points
                });

                const activeCount = mpGetActivePlayers().length;
                const lockedCount = mpGetActivePlayers().filter(p => Boolean(mpState.roundPins[currentRound][p.id])).length;
                mpRenderStandings(`R${currentRound + 1}/${ROUNDS_PER_GAME} · ${lockedCount}/${activeCount} locked in`);
                mpCheckRoundComplete();
                return;
            }

            totalScore += points;
            roundResults.push({
                round: currentRound + 1,
                loc,
                guess: { ...currentGuess },
                distKm,
                points
            });

            updateHud();
            showRoundResult(roundResults[roundResults.length - 1]);
        }

        function showRoundResult(res, mpEntries = null, mpBanner = '') {
            mapDock.classList.remove('mobile-open');
            resultOverlay.classList.remove('hidden');

            document.getElementById('result-title').innerHTML =
                `<i class="fa-solid fa-flag-checkered"></i> Round ${res.round} of ${ROUNDS_PER_GAME}`;
            document.getElementById('result-sub').textContent = mpBanner || (
                res.distKm < 25 ? 'Incredible pin! Practically right on top of it.' :
                res.distKm < 250 ? 'Great regional read!' :
                res.distKm < 1200 ? 'Not bad — right part of the world.' :
                'Tough one! Check out where it actually was.'
            );

            document.getElementById('res-distance').textContent = formatDistance(res.distKm);
            document.getElementById('res-points').textContent = `+${res.points.toLocaleString()}`;
            document.getElementById('res-total').textContent = `${totalScore.toLocaleString()} / 25,000`;
            document.getElementById('res-bar-fill').style.width = `${(res.points / MAX_ROUND_POINTS) * 100}%`;

            document.getElementById('res-loc-name').textContent = formatLocationTitle(res.loc);
            if (res.loc.needsGeocode) {
                const locRef = res.loc;
                reverseGeocodeEnglish(locRef.lat, locRef.lng).then(placeName => {
                    if (!placeName) return;
                    locRef.name = placeName;
                    locRef.needsGeocode = false;
                    if (!resultOverlay.classList.contains('hidden') && roundLocations[currentRound] === locRef) {
                        document.getElementById('res-loc-name').textContent = placeName;
                    }
                });
            }
            const creditName = mpEsc(res.loc.credit || 'Mapillary Contributor');
            const mlyLink = res.loc.imageId
                ? `https://www.mapillary.com/app/?pKey=${encodeURIComponent(res.loc.imageId)}`
                : '';
            document.getElementById('res-loc-credit').innerHTML = mlyLink
                ? `Street View: ${creditName} · <a href="${mlyLink}" target="_blank" rel="noopener noreferrer">Open on Mapillary ↗</a>`
                : `Street View: ${creditName} (Mapillary)`;

            const nextBtn = document.getElementById('next-round-btn');
            nextBtn.disabled = false;
            if (mpState.active) {
                nextBtn.innerHTML = currentRound + 1 < ROUNDS_PER_GAME
                    ? 'Ready for Next Location <i class="fa-solid fa-arrow-right"></i>'
                    : 'View Match Results <i class="fa-solid fa-trophy"></i>';
            } else {
                nextBtn.innerHTML = currentRound + 1 < ROUNDS_PER_GAME
                    ? 'Next Location <i class="fa-solid fa-arrow-right"></i>'
                    : 'View Final Summary <i class="fa-solid fa-trophy"></i>';
            }

            const myResultSeq = ++resultMapSeq;
            if (resultMap) { resultMap.remove(); resultMap = null; }
            Promise.all([ensureMapLibreLoaded(), getEnglishMapStyle()]).then(([, style]) => {
                if (myResultSeq !== resultMapSeq || resultOverlay.classList.contains('hidden')) return;
                resultMap = new maplibregl.Map({
                    container: 'result-map',
                    style,
                    center: [res.loc.lng, res.loc.lat],
                    zoom: 2,
                    attributionControl: true
                });
                resultMap.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-left');

                const aLngLat = [res.loc.lng, res.loc.lat];
                new maplibregl.Marker({ element: createPinElement('actual', '★'), anchor: 'center' })
                    .setLngLat(aLngLat)
                    .setPopup(new maplibregl.Popup({ offset: 14 }).setText(formatLocationTitle(res.loc)))
                    .addTo(resultMap);

                const fitPts = [aLngLat];
                const lines = [];
                if (Array.isArray(mpEntries) && mpEntries.length) {
                    mpEntries.forEach(entry => {
                        const pLngLat = [entry.pin.lng, entry.pin.lat];
                        fitPts.push(pLngLat);
                        const initial = mpEsc((entry.player.name || 'P').slice(0, 1).toUpperCase());
                        const labelText = `${entry.player.name}: ${formatDistance(entry.pin.distKm)} (+${entry.pin.score.toLocaleString()})`;
                        const el = createPinElement('guess', initial, entry.color);
                        el.title = labelText;
                        new maplibregl.Marker({ element: el, anchor: 'center' })
                            .setLngLat(pLngLat)
                            .setPopup(new maplibregl.Popup({ offset: 14 }).setText(labelText))
                            .addTo(resultMap);
                        lines.push({
                            fromLng: entry.pin.lng,
                            fromLat: entry.pin.lat,
                            toLng: res.loc.lng,
                            toLat: res.loc.lat,
                            color: entry.color,
                            weight: entry.isBest ? 4 : 2.5,
                            dashed: !entry.isBest,
                            opacity: 0.9
                        });
                    });
                } else {
                    const gLngLat = [res.guess.lng, res.guess.lat];
                    fitPts.push(gLngLat);
                    new maplibregl.Marker({ element: createPinElement('guess', 'G'), anchor: 'center' })
                        .setLngLat(gLngLat)
                        .setPopup(new maplibregl.Popup({ offset: 14 }).setText('Your Guess'))
                        .addTo(resultMap);
                    lines.push({
                        fromLng: res.guess.lng,
                        fromLat: res.guess.lat,
                        toLng: res.loc.lng,
                        toLat: res.loc.lat,
                        color: '#0ea5e9',
                        weight: 3,
                        dashed: true,
                        opacity: 0.95
                    });
                }

                addLinesLayer(resultMap, lines);
                fitMapToLngLats(resultMap, fitPts, { padding: 45, maxZoom: 12 });
                setTimeout(() => resultMap && resultMap.resize(), 120);
            }).catch(() => {});
        }

        function showSummary() {
            resultOverlay.classList.add('hidden');
            summaryOverlay.classList.remove('hidden');
            mapDock.classList.add('hidden');
            mobileMapToggle.classList.remove('visible');

            if (!isMpActive()) {
                try {
                    const rawBest = Number(localStorage.getItem(HIGHSCORE_KEY));
                    const prevBest = Number.isFinite(rawBest) && rawBest > 0 ? rawBest : 0;
                    if (totalScore > prevBest) localStorage.setItem(HIGHSCORE_KEY, String(totalScore));
                    if (gameMode === 'daily') {
                        const dailyKey = `panoguessr_daily_${getTodayKey()}_${getTerritoryKey()}`;
                        localStorage.setItem(dailyKey, JSON.stringify({ totalScore, date: getTodayKey() }));
                    }
                } catch (_) {}
            }

            const avgDist = roundResults.length
                ? roundResults.reduce((s, r) => s + r.distKm, 0) / roundResults.length
                : 0;
            document.getElementById('summary-sub').textContent =
                gameMode === 'anywhere'
                    ? 'Anywhere on Earth · 5 Random Street Views'
                    : `${gameMode === 'daily' ? `Daily 5 (${getTodayKey()})` : 'Free Play'} · ${getTerritoryLabel()}`;
            document.getElementById('sum-score').textContent = `${totalScore.toLocaleString()} / 25,000`;
            document.getElementById('sum-rank').textContent = getRank(totalScore);
            document.getElementById('sum-avg-dist').textContent = formatDistance(avgDist);

            const list = document.getElementById('summary-list');
            list.innerHTML = '';
            roundResults.forEach(r => {
                const row = document.createElement('div');
                row.className = 'summary-row';
                row.innerHTML = `
                    <span class="summary-num">${r.round}</span>
                    <span class="summary-name">${mpEsc(formatLocationTitle(r.loc))}</span>
                    <span class="summary-dist">${formatDistance(r.distKm)}</span>
                    <span class="summary-pts">${r.points.toLocaleString()} pts</span>
                `;
                list.appendChild(row);
            });

            const mySummarySeq = ++summaryMapSeq;
            if (summaryMap) { summaryMap.remove(); summaryMap = null; }
            Promise.all([ensureMapLibreLoaded(), getEnglishMapStyle()]).then(([, style]) => {
                if (mySummarySeq !== summaryMapSeq || summaryOverlay.classList.contains('hidden')) return;
                summaryMap = new maplibregl.Map({
                    container: 'summary-map',
                    style,
                    center: [10, 20],
                    zoom: 1,
                    attributionControl: true
                });
                summaryMap.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-left');

                const pts = [];
                const lines = [];
                roundResults.forEach(r => {
                    const g = [r.guess.lng, r.guess.lat];
                    const a = [r.loc.lng, r.loc.lat];
                    pts.push(g, a);
                    new maplibregl.Marker({ element: createPinElement('guess', String(r.round)), anchor: 'center' })
                        .setLngLat(g)
                        .addTo(summaryMap);
                    new maplibregl.Marker({ element: createPinElement('actual', String(r.round)), anchor: 'center' })
                        .setLngLat(a)
                        .setPopup(new maplibregl.Popup({ offset: 14 }).setText(formatLocationTitle(r.loc)))
                        .addTo(summaryMap);
                    lines.push({
                        fromLng: r.guess.lng,
                        fromLat: r.guess.lat,
                        toLng: r.loc.lng,
                        toLat: r.loc.lat,
                        color: '#0ea5e9',
                        weight: 2.5,
                        dashed: true,
                        opacity: 0.85
                    });
                });
                addLinesLayer(summaryMap, lines);
                fitMapToLngLats(summaryMap, pts, { padding: 36, maxZoom: 6 });
                setTimeout(() => summaryMap && summaryMap.resize(), 120);
            }).catch(() => {});
        }

        function copyShareResult() {
            const text = window.location.href.split(/[?#]/)[0];
            navigator.clipboard.writeText(text)
                .then(() => showToast('Link copied to clipboard!'))
                .catch(() => showToast('Could not copy automatically.'));
        }

        /* ---- EVENT LISTENERS ---- */
        document.getElementById('start-anywhere-btn').addEventListener('click', () => startGame('anywhere'));
        document.getElementById('header-start-btn').addEventListener('click', () => startGame('daily'));
        document.getElementById('start-daily-btn').addEventListener('click', () => startGame('daily'));
        document.getElementById('start-free-btn').addEventListener('click', () => startGame('free'));
        submitGuessBtn.addEventListener('click', submitGuess);

        document.getElementById('next-round-btn').addEventListener('click', () => {
            if (mpState.active) {
                if (!mpState.roundRevealed || mpState.matchEnded) return;
                if (!mpState.readyNext[currentRound]) mpState.readyNext[currentRound] = {};
                mpState.readyNext[currentRound][mpState.localId] = true;
                CGMP.send('next_ready', { fromId: mpState.localId, round: currentRound });
                const btn = document.getElementById('next-round-btn');
                const active = mpGetActivePlayers();
                const readyCount = active.filter(p => Boolean(mpState.readyNext[currentRound][p.id])).length;
                btn.disabled = true;
                btn.textContent = `Ready (${readyCount}/${active.length}) — waiting…`;
                mpCheckNextReady();
                return;
            }
            if (currentRound + 1 < ROUNDS_PER_GAME) {
                currentRound++;
                resultOverlay.classList.add('hidden');
                loadRound();
            } else {
                showSummary();
            }
        });

        document.getElementById('open-lobby-btn').addEventListener('click', () => {
            if (mpState.active) {
                if (window.CGMP && typeof CGMP.openModal === 'function') CGMP.openModal();
                return;
            }
            renderTerritories();
            lobbyOverlay.classList.remove('hidden');
        });
        document.getElementById('summary-lobby-btn').addEventListener('click', () => {
            summaryOverlay.classList.add('hidden');
            renderTerritories();
            lobbyOverlay.classList.remove('hidden');
        });
        document.getElementById('play-again-btn').addEventListener('click', () => startGame(gameMode === 'anywhere' ? 'anywhere' : 'free'));
        document.getElementById('share-result-btn').addEventListener('click', copyShareResult);

        document.getElementById('expand-map-btn').addEventListener('click', () => {
            mapDock.classList.toggle('expanded');
            setTimeout(() => guessMap && guessMap.resize(), 260);
        });
        mobileMapToggle.addEventListener('click', () => {
            mapDock.classList.add('mobile-open');
            if (!guessMap) initGuessMap();
            setTimeout(() => guessMap && guessMap.resize(), 260);
        });
        document.getElementById('close-mobile-map-btn').addEventListener('click', () => {
            mapDock.classList.remove('mobile-open');
            mapDock.classList.remove('expanded');
        });

        document.addEventListener('keydown', e => {
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            const target = e.target;
            if (target instanceof HTMLElement) {
                const tag = target.tagName;
                if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'A' || target.isContentEditable) {
                    return;
                }
            }
            if (document.querySelector('.modal-overlay.active, #atelier-mobile-drawer.open, .cgmp-modal:not(.hidden)')) return;
            if (e.code === 'Space' && lobbyOverlay.classList.contains('hidden') &&
                resultOverlay.classList.contains('hidden') && summaryOverlay.classList.contains('hidden')) {
                if (currentGuess && !submitGuessBtn.disabled) {
                    e.preventDefault();
                    submitGuess();
                }
            }
        });

        /* ---- MULTIPLAYER (CGMP 2-4P) ---- */
        async function mpHostSwapCurrentLocation() {
            if (!mpState.active || !mpState.ctx || !mpState.ctx.isHost) return;
            const pool = getPool().filter(z => !usedIds.has(z.id));
            if (!pool.length) {
                showToast('No backup zones left in this territory.');
                return;
            }
            roundResolvePromises.delete(currentRound);
            const replacement = { ...pool[Math.floor(Math.random() * pool.length)] };
            usedIds.add(replacement.id);
            roundLocations[currentRound] = replacement;
            mpState.roundPins[currentRound] = {};

            try {
                const resolved = await resolveRoundLocation(currentRound);
                CGMP.send('swap_loc', { fromId: mpState.localId, round: currentRound, loc: resolved });
                await showMapillaryImage(resolved.imageId, resolved);
                setLoading(false);
                showToast('Swapped to a new synced 360° street');
            } catch (err) {
                setLoading(false);
                setPanoError(true, err.message || 'Could not load backup street view.');
            }
        }

        function mpCheckRoundComplete() {
            if (!mpState.active || mpState.roundRevealed || mpState.matchEnded) return;
            const activePlayers = mpGetActivePlayers();
            const pins = mpState.roundPins[currentRound] || {};
            if (!activePlayers.length || !activePlayers.every(p => Boolean(pins[p.id]))) return;

            mpState.roundRevealed = true;
            const loc = roundLocations[currentRound];
            const entries = [];
            let bestEntry = null;

            mpState.players.forEach((p, idx) => {
                const pin = pins[p.id];
                if (!pin) return;
                p.totalScore += pin.score;
                const entry = {
                    player: p,
                    pin,
                    color: MP_PIN_COLORS[idx % MP_PIN_COLORS.length],
                    isBest: false
                };
                entries.push(entry);
                if (!bestEntry || pin.score > bestEntry.pin.score || (pin.score === bestEntry.pin.score && pin.distKm < bestEntry.pin.distKm)) {
                    bestEntry = entry;
                }
            });

            if (bestEntry) bestEntry.isBest = true;

            const localPin = pins[mpState.localId];
            let displayRes;
            let banner = '';
            if (mpState.mode === 'coop' && bestEntry) {
                mpState.coopTotal += bestEntry.pin.score;
                totalScore = mpState.coopTotal;
                displayRes = {
                    round: currentRound + 1,
                    loc,
                    guess: { lat: bestEntry.pin.lat, lng: bestEntry.pin.lng },
                    distKm: bestEntry.pin.distKm,
                    points: bestEntry.pin.score
                };
                banner = `Best Pin: ${bestEntry.player.name} (${formatDistance(bestEntry.pin.distKm)}, +${bestEntry.pin.score.toLocaleString()}) · Team: ${mpState.coopTotal.toLocaleString()} / ${MP_COOP_TARGET.toLocaleString()}`;
            } else {
                const me = mpFindPlayer(mpState.localId);
                totalScore = me ? me.totalScore : totalScore;
                const fallbackPin = localPin || (bestEntry ? bestEntry.pin : { lat: 0, lng: 0, distKm: 0, score: 0 });
                displayRes = {
                    round: currentRound + 1,
                    loc,
                    guess: { lat: fallbackPin.lat, lng: fallbackPin.lng },
                    distKm: fallbackPin.distKm,
                    points: fallbackPin.score
                };
                banner = bestEntry
                    ? `Round ${currentRound + 1} Winner: ${bestEntry.player.name} (${formatDistance(bestEntry.pin.distKm)}, +${bestEntry.pin.score.toLocaleString()} pts)`
                    : `Round ${currentRound + 1} revealed!`;
            }

            roundResults.push(displayRes);
            updateHud();
            mpRenderStandings();
            showRoundResult(displayRes, entries, banner);

            if (mpState.ctx && mpState.ctx.isHost) {
                if (mpState.advanceTimer) clearTimeout(mpState.advanceTimer);
                const roundSnap = currentRound;
                mpState.advanceTimer = setTimeout(() => {
                    if (!mpState.active || mpState.matchEnded || currentRound !== roundSnap || !mpState.roundRevealed) return;
                    if (currentRound + 1 < ROUNDS_PER_GAME) {
                        CGMP.send('advance_round', { fromId: mpState.localId, nextRound: currentRound + 1 });
                        mpAdvanceToRound(currentRound + 1);
                    } else {
                        CGMP.send('finish_match', { fromId: mpState.localId });
                        mpFinishMatch();
                    }
                }, 14000);
            }
        }

        function mpCheckNextReady() {
            if (!mpState.active || !mpState.roundRevealed || mpState.matchEnded) return;
            const activePlayers = mpGetActivePlayers();
            const readyMap = mpState.readyNext[currentRound] || {};
            const readyCount = activePlayers.filter(p => Boolean(readyMap[p.id])).length;
            const btn = document.getElementById('next-round-btn');
            if (readyMap[mpState.localId] && btn) {
                btn.disabled = true;
                btn.textContent = `Ready (${readyCount}/${activePlayers.length}) — waiting…`;
            }
            if (activePlayers.length > 0 && readyCount >= activePlayers.length) {
                if (mpState.ctx && mpState.ctx.isHost) {
                    if (currentRound + 1 < ROUNDS_PER_GAME) {
                        CGMP.send('advance_round', { fromId: mpState.localId, nextRound: currentRound + 1 });
                        mpAdvanceToRound(currentRound + 1);
                    } else {
                        CGMP.send('finish_match', { fromId: mpState.localId });
                        mpFinishMatch();
                    }
                }
            }
        }

        function mpAdvanceToRound(nextRound) {
            if (!mpState.active || mpState.matchEnded) return;
            if (nextRound >= ROUNDS_PER_GAME) {
                mpFinishMatch();
                return;
            }
            if (nextRound === currentRound && !mpState.roundRevealed) return;
            if (mpState.advanceTimer) {
                clearTimeout(mpState.advanceTimer);
                mpState.advanceTimer = null;
            }
            currentRound = nextRound;
            resultOverlay.classList.add('hidden');
            loadRound();
        }

        function mpFinishMatch() {
            if (!mpState.active || mpState.matchEnded) return;
            mpState.matchEnded = true;
            if (mpState.advanceTimer) {
                clearTimeout(mpState.advanceTimer);
                mpState.advanceTimer = null;
            }
            resultOverlay.classList.add('hidden');
            summaryOverlay.classList.add('hidden');

            const sorted = mpState.players.slice().sort((a, b) => b.totalScore - a.totalScore);
            if (mpState.mode === 'coop') {
                const won = mpState.coopTotal >= MP_COOP_TARGET;
                const stats = [
                    { label: 'Team Best-Pin', value: `${mpState.coopTotal.toLocaleString()} / 25,000` },
                    { label: 'Target Score', value: `${MP_COOP_TARGET.toLocaleString()}+` }
                ];
                sorted.forEach(p => {
                    stats.push({ label: p.name, value: `${p.totalScore.toLocaleString()} pts` });
                });
                CGMP.showResult({
                    outcome: won ? 'coop-win' : 'coop-loss',
                    title: won ? 'Expedition Success!' : 'Short of Target',
                    subtitle: won
                        ? `Your squad combined for ${mpState.coopTotal.toLocaleString()} pts across ${ROUNDS_PER_GAME} streets!`
                        : `Team finished with ${mpState.coopTotal.toLocaleString()} / ${MP_COOP_TARGET.toLocaleString()} pts needed.`,
                    stats
                });
            } else {
                const activeSorted = mpGetActivePlayers().sort((a, b) => b.totalScore - a.totalScore);
                const topScore = activeSorted.length ? activeSorted[0].totalScore : 0;
                const winners = activeSorted.filter(p => p.totalScore === topScore);
                const me = mpFindPlayer(mpState.localId);
                const isWinner = me && winners.some(w => w.id === me.id);
                const outcome = isWinner ? (winners.length > 1 ? 'draw' : 'win') : 'loss';
                const title = outcome === 'win'
                    ? 'GeoGuessr Royale Champion!'
                    : outcome === 'draw'
                        ? 'Photo Finish Draw!'
                        : `${winners[0] ? winners[0].name : 'Opponent'} Wins!`;
                const stats = sorted.map(p => ({
                    label: p.name + (p.active ? '' : ' (left)'),
                    value: `${p.totalScore.toLocaleString()} pts`
                }));
                CGMP.showResult({
                    outcome,
                    title,
                    subtitle: `${ROUNDS_PER_GAME} synced Mapillary 360° streets · ${getTerritoryLabel()}`,
                    stats
                });
            }
        }

        function mpStartMatch(ctx) {
            if (!mapillaryToken) {
                showToast('Mapillary access token is not configured on the server.');
                return;
            }
            if (mpState.advanceTimer) {
                clearTimeout(mpState.advanceTimer);
                mpState.advanceTimer = null;
            }
            const rawPlayers = mpGetPlayers(ctx);
            const localId = mpGetLocalId(ctx);
            mpState.active = true;
            mpState.ctx = ctx;
            mpState.mode = (ctx && ctx.mode) || 'versus';
            mpState.localId = localId;
            mpState.players = rawPlayers.map(p => ({
                id: p.id,
                name: p.name,
                active: true,
                totalScore: 0
            }));
            mpState.roundPins = {};
            mpState.readyNext = {};
            mpState.roundLocked = false;
            mpState.roundRevealed = false;
            mpState.coopTotal = 0;
            mpState.matchEnded = false;
            usedImageIds = new Set();

            const optTerr = (ctx && ctx.options && ctx.options.territory) || 'world';
            selectedTerritories = new Set([optTerr]);
            let pool = getPool();
            if (pool.length < ROUNDS_PER_GAME) {
                selectedTerritories = new Set(['world']);
                pool = getPool();
            }

            const orderedPool = pool.slice().sort((a, b) => String(a.id).localeCompare(String(b.id)));
            const rng = (ctx && ctx.rng) || (window.CGMP ? CGMP.createRng((ctx && ctx.seed) || 'pano') : Math.random);
            const shuffled = typeof rng.shuffle === 'function'
                ? rng.shuffle(orderedPool)
                : seededShuffle(orderedPool, String((ctx && ctx.seed) || 'pano'));

            roundLocations = shuffled.slice(0, ROUNDS_PER_GAME).map(z => ({ ...z }));
            usedIds = new Set(roundLocations.map(z => z.id));

            currentRound = 0;
            roundResults = [];
            totalScore = 0;

            lobbyOverlay.classList.add('hidden');
            resultOverlay.classList.add('hidden');
            summaryOverlay.classList.add('hidden');
            mapDock.classList.remove('hidden');
            mobileMapToggle.classList.add('visible');

            loadRound();
            showToast(mpState.mode === 'coop'
                ? `Co-op Best-Pin: reach ${MP_COOP_TARGET.toLocaleString()}+ pts together!`
                : 'GeoGuessr Royale: 5 synced Mapillary streets — highest total wins!');
        }

        if (window.CGMP && typeof CGMP.register === 'function') {
            CGMP.register({
                id: 'panoguessr',
                name: 'PanoGuessr',
                href: 'wordGames/panoguessr.html',
                mountTarget: '.hud-right',
                maxPlayers: 4,
                modes: [
                    { id: 'versus', label: '2-4P GeoGuessr Royale', desc: '5 synced 360° Mapillary streets. Lock pins, compare on the map, highest score wins!' },
                    { id: 'coop', label: '2-4P Co-op Best-Pin', desc: 'Team earns the best pin each round. Reach 17,500+ pts together!' }
                ],
                options: [
                    {
                        id: 'territory',
                        label: 'Territory',
                        default: 'world',
                        choices: [
                            { value: 'world', label: 'World' },
                            { value: 'europe', label: 'Europe' },
                            { value: 'americas', label: 'Americas' },
                            { value: 'asia', label: 'Asia' },
                            { value: 'balkans', label: 'Balkans' }
                        ]
                    }
                ],
                isAssetsReady: () => Array.isArray(allZones) && allZones.length >= ROUNDS_PER_GAME && Boolean(mapillaryToken),
                onStart: (ctx) => mpStartMatch(ctx),
                onMessage: (type, payload, ctx, fromPeerId) => {
                    if (!mpState.active || !payload) return;
                    const senderId = fromPeerId || payload.fromId || (mpState.localId === 'host' ? 'guest' : 'host');
                    if (type === 'round_loc' || type === 'swap_loc') {
                        const r = Number(payload.round);
                        if (payload.loc && payload.loc.imageId) {
                            roundLocations[r] = payload.loc;
                            usedIds.add(payload.loc.id);
                            usedImageIds.add(String(payload.loc.imageId));
                            if (r === currentRound && !mpState.roundRevealed) {
                                mpState.roundPins[r] = type === 'swap_loc' ? {} : (mpState.roundPins[r] || {});
                                showMapillaryImage(payload.loc.imageId, payload.loc)
                                    .then(() => setLoading(false))
                                    .catch(err => {
                                        setLoading(false);
                                        setPanoError(true, err.message || 'Could not load Mapillary street view.');
                                    });
                                if (type === 'swap_loc') showToast('Host swapped to a backup 360° street');
                            }
                        }
                    } else if (type === 'pin') {
                        const r = Number(payload.round);
                        if (!mpState.roundPins[r]) mpState.roundPins[r] = {};
                        mpState.roundPins[r][senderId] = {
                            round: r,
                            lat: Number(payload.lat),
                            lng: Number(payload.lng),
                            distKm: Number(payload.distKm),
                            score: Number(payload.score)
                        };
                        mpRenderStandings();
                        if (r === currentRound) mpCheckRoundComplete();
                    } else if (type === 'next_ready') {
                        const r = Number(payload.round);
                        if (!mpState.readyNext[r]) mpState.readyNext[r] = {};
                        mpState.readyNext[r][senderId] = true;
                        if (r === currentRound) mpCheckNextReady();
                    } else if (type === 'advance_round') {
                        mpAdvanceToRound(Number(payload.nextRound));
                    } else if (type === 'finish_match') {
                        mpFinishMatch();
                    } else if (type === 'swap_req') {
                        if (mpState.ctx && mpState.ctx.isHost && Number(payload.round) === currentRound && !mpState.roundRevealed) {
                            mpHostSwapCurrentLocation();
                        }
                    }
                },
                onPeerLeave: (ctx) => {
                    if (!mpState.active) return;
                    const remaining = new Set(mpGetPlayers(ctx).map(p => p.id));
                    mpState.players.forEach(p => {
                        if (p.id !== mpState.localId && !remaining.has(p.id)) p.active = false;
                    });
                    mpRenderStandings('A player disconnected');
                    const activePlayers = mpGetActivePlayers();
                    if (activePlayers.length <= 1 && !mpState.matchEnded) {
                        mpState.matchEnded = true;
                        if (mpState.advanceTimer) { clearTimeout(mpState.advanceTimer); mpState.advanceTimer = null; }
                        CGMP.showResult({
                            outcome: mpState.mode === 'coop' ? 'coop-loss' : 'win',
                            title: mpState.mode === 'coop' ? 'Teammate Disconnected' : 'Victory by Forfeit',
                            subtitle: 'Other players left the match.',
                            stats: mpState.players.map(p => ({ label: p.name, value: `${p.totalScore.toLocaleString()} pts` }))
                        });
                        return;
                    }
                    mpCheckRoundComplete();
                    mpCheckNextReady();
                },
                onExit: () => {
                    if (mpState.advanceTimer) {
                        clearTimeout(mpState.advanceTimer);
                        mpState.advanceTimer = null;
                    }
                    mpState.active = false;
                    mpState.ctx = null;
                    mpState.matchEnded = false;
                    setLoading(false);
                    resultOverlay.classList.add('hidden');
                    summaryOverlay.classList.add('hidden');
                    mapDock.classList.add('hidden');
                    mobileMapToggle.classList.remove('visible');
                    renderTerritories();
                    lobbyOverlay.classList.remove('hidden');
                }
            });
        }

        /* ---- BOOT ---- */
        // 1. Start MapillaryJS download & auth in parallel immediately (non-blocking)
        ensureMapillaryLoaded().catch(() => {});
        authInitPromise = initMapillaryAuth();

        // 2. Render lobby territories immediately once locations JSON arrives (don't wait on auth cold start)
        locationsInitPromise = fetch('../data/panoguessr_locations.json')
            .then(r => {
                if (!r.ok) throw new Error('Failed to load locations');
                return r.json();
            })
            .then(data => {
                if (Array.isArray(data)) {
                    allZones = data;
                    verifiedSeeds = [];
                } else {
                    allZones = Array.isArray(data.zones) ? data.zones : [];
                    verifiedSeeds = Array.isArray(data.seeds) ? data.seeds : [];
                }
                renderTerritories();
            })
            .catch(() => {
                document.getElementById('pool-count-lbl').textContent = 'Error loading zones';
                showToast('Could not load panoguessr_locations.json');
            });

        // 3. Once locations + auth are ready, pre-warm Round 1 in the background and load MapLibre + map style
        Promise.all([locationsInitPromise, authInitPromise]).then(() => {
            prewarmLobbyLocations();
            ensureMapLibreLoaded().catch(() => {});
            getEnglishMapStyle();
        });
