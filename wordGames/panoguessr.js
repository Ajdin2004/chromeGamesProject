/* ============================================================
           PANOGUESSR 360° — Pannellum + Leaflet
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

        let allLocations = [];
        let selectedTerritories = new Set(['world']);
        let gameMode = 'daily'; // 'daily' | 'free'
        let roundLocations = [];
        let currentRound = 0;
        let roundResults = [];
        let totalScore = 0;
        let currentGuess = null;
        let panoViewer = null;
        let guessMap = null;
        let guessMarker = null;
        let resultMap = null;
        let summaryMap = null;
        let usedIds = new Set();

        const MP_COOP_TARGET = 17500;
        const MP_PIN_COLORS = ['#0ea5e9', '#f59e0b', '#ec4899', '#a855f7'];
        const mpState = {
            active: false,
            ctx: null,
            mode: 'versus',
            localId: 'host',
            players: [],
            roundYaws: [],
            roundPins: {},
            readyNext: {},
            roundLocked: false,
            roundRevealed: false,
            coopTotal: 0,
            matchEnded: false,
            advanceTimer: null
        };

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

        function mpGetLocalId(ctx) {
            if (ctx && ctx.localId) return ctx.localId;
            return (ctx && ctx.isHost) ? 'host' : 'guest';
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

        const lobbyOverlay = document.getElementById('lobby-overlay');
        const resultOverlay = document.getElementById('result-overlay');
        const summaryOverlay = document.getElementById('summary-overlay');
        const mapDock = document.getElementById('map-dock');
        const mobileMapToggle = document.getElementById('mobile-map-toggle');
        const submitGuessBtn = document.getElementById('submit-guess-btn');
        const panoError = document.getElementById('pano-error');

        function showToast(msg) {
            const t = document.getElementById('toast');
            t.textContent = msg;
            t.classList.add('show');
            clearTimeout(t._timer);
            t._timer = setTimeout(() => t.classList.remove('show'), 2400);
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
            if (selectedTerritories.has('world') || selectedTerritories.size > 1) return 2000;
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
            if (/^mapillary/i.test(loc.name)) {
                const regionLabel = loc.balkan ? 'Balkans' : (TERRITORIES.find(t => t.id === loc.region)?.label || loc.region);
                return `Street-Level Panorama (${regionLabel})`;
            }
            return loc.name;
        }

        function matchesTerritory(loc, territoryId) {
            if (territoryId === 'world') return true;
            if (territoryId === 'balkans') return Boolean(loc.balkan);
            return loc.region === territoryId;
        }

        function getPool() {
            if (selectedTerritories.has('world')) return allLocations;
            const ids = Array.from(selectedTerritories);
            return allLocations.filter(loc => ids.some(id => matchesTerritory(loc, id)));
        }

        function getRank(score) {
            if (score >= 22500) return 'World Master';
            if (score >= 18500) return 'Globetrotter';
            if (score >= 13500) return 'Navigator';
            if (score >= 8000) return 'Explorer';
            return 'Traveler';
        }

        /* ---- TERRITORY UI ---- */
        function renderTerritories() {
            const grid = document.getElementById('territory-grid');
            grid.innerHTML = '';

            TERRITORIES.forEach(t => {
                const count = allLocations.filter(l => matchesTerritory(l, t.id)).length;

                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = `territory-btn${selectedTerritories.has(t.id) ? ' active' : ''}`;
                btn.innerHTML = `
                    <span class="t-name"><i class="fa-solid ${t.icon}"></i> ${t.label}</span>
                    <span class="t-count">${count} panoramas</span>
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
                });
                grid.appendChild(btn);
            });

            const pool = getPool();
            document.getElementById('pool-count-lbl').textContent = `${pool.length} locations in pool`;
            let best = 0;
            let savedDaily = null;
            const dailyKey = `panoguessr_daily_${getTodayKey()}_${getTerritoryKey()}`;
            try {
                best = Number(localStorage.getItem(HIGHSCORE_KEY) || 0);
                savedDaily = localStorage.getItem(dailyKey);
            } catch (_) {}
            document.getElementById('best-score-lbl').textContent = `Best: ${best.toLocaleString()}`;

            // Check if today's Daily 5 for this territory selection is already completed
            const note = document.getElementById('daily-done-note');
            if (savedDaily) {
                try {
                    const parsed = JSON.parse(savedDaily);
                    note.textContent = `✓ Completed today (${parsed.totalScore.toLocaleString()} / 25,000) — click to replay`;
                    note.classList.add('visible');
                } catch (_) { note.classList.remove('visible'); }
            } else {
                note.classList.remove('visible');
            }
        }

        /* ---- LEAFLET MAPS ---- */
        function createTileLayer() {
            return L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
                maxZoom: 19
            });
        }

        function createPinMarker(type, label = '', bgColor = '') {
            const style = bgColor ? ` style="background:${bgColor};"` : '';
            return L.divIcon({
                className: '',
                html: `<div class="pin-${type}"${style}>${label}</div>`,
                iconSize: [24, 24],
                iconAnchor: [12, 12]
            });
        }

        function initGuessMap() {
            if (!guessMap) {
                guessMap = L.map('guess-map', {
                    worldCopyJump: true,
                    minZoom: 1,
                    zoomControl: true
                }).setView([20, 0], 1);
                createTileLayer().addTo(guessMap);

                const mapClickEvent = 'click';
                guessMap.on(mapClickEvent, e => {
                    if (mpState.active && (mpState.roundLocked || mpState.roundRevealed)) return;
                    const lng = ((e.latlng.lng + 180) % 360 + 360) % 360 - 180;
                    currentGuess = { lat: e.latlng.lat, lng };
                    if (guessMarker) {
                        guessMarker.setLatLng([currentGuess.lat, currentGuess.lng]);
                    } else {
                        guessMarker = L.marker([currentGuess.lat, currentGuess.lng], {
                            icon: createPinMarker('guess', '<i class="fa-solid fa-location-dot"></i>')
                        }).addTo(guessMap);
                    }
                    submitGuessBtn.disabled = false;
                    submitGuessBtn.textContent = 'Lock In Guess';
                });
            }
            if (guessMarker) {
                guessMap.removeLayer(guessMarker);
                guessMarker = null;
            }
            currentGuess = null;
            submitGuessBtn.disabled = true;
            submitGuessBtn.textContent = 'Place a pin on the map';

            // Focus map on selected territory if a single territory is chosen
            if (!selectedTerritories.has('world') && selectedTerritories.size === 1) {
                const t = TERRITORIES.find(x => x.id === Array.from(selectedTerritories)[0]);
                if (t) guessMap.fitBounds(t.bounds, { padding: [10, 10] });
            } else {
                guessMap.setView([20, 10], 1);
            }
            setTimeout(() => guessMap.invalidateSize(), 260);
        }

        /* ---- GAME FLOW ---- */
        function startGame(mode) {
            const pool = getPool();
            if (pool.length < ROUNDS_PER_GAME) {
                showToast(`Select territories with at least ${ROUNDS_PER_GAME} locations.`);
                return;
            }

            gameMode = mode;
            currentRound = 0;
            roundResults = [];
            totalScore = 0;

            if (mode === 'daily') {
                const seed = `panoguessr-${getTodayKey()}-${getTerritoryKey()}`;
                roundLocations = seededShuffle(pool, seed).slice(0, ROUNDS_PER_GAME);
            } else {
                roundLocations = randomShuffle(pool).slice(0, ROUNDS_PER_GAME);
            }
            usedIds = new Set(roundLocations.map(l => l.id));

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
            } else {
                document.getElementById('hud-mode').textContent =
                    `${gameMode === 'daily' ? 'Daily 5' : 'Free Play'} · ${getTerritoryLabel()}`;
            }
            document.getElementById('hud-round').textContent = `${currentRound + 1} / ${ROUNDS_PER_GAME}`;
            document.getElementById('hud-score').textContent = totalScore.toLocaleString();
        }

        function loadRound() {
            const loc = roundLocations[currentRound];
            if (mpState.advanceTimer) {
                clearTimeout(mpState.advanceTimer);
                mpState.advanceTimer = null;
            }
            if (mpState.active) {
                mpState.roundLocked = false;
                mpState.roundRevealed = false;
            }
            updateHud();
            panoError.classList.remove('visible');
            mapDock.classList.remove('mobile-open');

            if (panoViewer) {
                try { panoViewer.destroy(); } catch (_) {}
                panoViewer = null;
            }

            const initialYaw = (mpState.active && typeof mpState.roundYaws[currentRound] === 'number')
                ? mpState.roundYaws[currentRound]
                : (Math.floor(Math.random() * 360) - 180);

            panoViewer = pannellum.viewer('panorama', {
                type: 'equirectangular',
                panorama: loc.url,
                autoLoad: true,
                showZoomCtrl: true,
                showFullscreenCtrl: false,
                compass: true,
                yaw: initialYaw,
                pitch: 0,
                hfov: 100,
                crossOrigin: 'anonymous'
            });

            const panoErrorEvent = 'error';
            panoViewer.on(panoErrorEvent, () => {
                panoError.classList.add('visible');
            });

            initGuessMap();
            if (mpState.active) mpRenderStandings();
        }

        // Fallback if a Wikimedia thumbnail fails to load
        document.getElementById('skip-pano-btn').addEventListener('click', () => {
            if (mpState.active) {
                if (mpState.roundLocked || mpState.roundRevealed) return;
                if (mpState.ctx && mpState.ctx.isHost) {
                    mpHostSwapCurrentLocation();
                } else {
                    CGMP.send('swap_req', { fromId: mpState.localId, round: currentRound }, { toHostOnly: true });
                    showToast('Requested host to swap failed panorama…');
                }
                return;
            }
            const pool = getPool().filter(l => !usedIds.has(l.id));
            if (!pool.length) {
                showToast('No backup locations left in this territory.');
                return;
            }
            const replacement = pool[Math.floor(Math.random() * pool.length)];
            usedIds.add(replacement.id);
            roundLocations[currentRound] = replacement;
            loadRound();
            showToast('Swapped to a new 360° location');
        });

        function submitGuess() {
            if (!currentGuess) return;
            const loc = roundLocations[currentRound];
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
            document.getElementById('res-loc-credit').innerHTML = res.loc.pageUrl
                ? `Photo: ${res.loc.credit} · <a href="${res.loc.pageUrl}" target="_blank" rel="noopener noreferrer">Wikimedia Commons ↗</a>`
                : `Photo: ${res.loc.credit}`;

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

            // Render result Leaflet map
            if (resultMap) { resultMap.remove(); resultMap = null; }
            resultMap = L.map('result-map', { zoomControl: true, worldCopyJump: true });
            createTileLayer().addTo(resultMap);

            const aLatLng = [res.loc.lat, res.loc.lng];
            L.marker(aLatLng, { icon: createPinMarker('actual', '★') })
                .addTo(resultMap)
                .bindPopup(formatLocationTitle(res.loc));

            const fitPts = [aLatLng];
            if (Array.isArray(mpEntries) && mpEntries.length) {
                mpEntries.forEach(entry => {
                    const pLatLng = [entry.pin.lat, entry.pin.lng];
                    fitPts.push(pLatLng);
                    const initial = mpEsc((entry.player.name || 'P').slice(0, 1).toUpperCase());
                    const labelText = `${mpEsc(entry.player.name)}: ${formatDistance(entry.pin.distKm)} (+${entry.pin.score.toLocaleString()})`;
                    L.marker(pLatLng, { icon: createPinMarker('guess', initial, entry.color) })
                        .addTo(resultMap)
                        .bindPopup(labelText)
                        .bindTooltip(labelText, { direction: 'top', offset: [0, -10] });
                    L.polyline([pLatLng, aLatLng], {
                        color: entry.color,
                        weight: entry.isBest ? 4 : 2.5,
                        dashArray: entry.isBest ? null : '7, 7',
                        opacity: 0.9
                    }).addTo(resultMap);
                });
            } else {
                const gLatLng = [res.guess.lat, res.guess.lng];
                fitPts.push(gLatLng);
                L.marker(gLatLng, { icon: createPinMarker('guess', 'G') }).addTo(resultMap).bindPopup('Your Guess');
                L.polyline([gLatLng, aLatLng], { color: '#0ea5e9', weight: 3, dashArray: '7, 7' }).addTo(resultMap);
            }

            const bounds = L.latLngBounds(fitPts);
            resultMap.fitBounds(bounds, { padding: [45, 45], maxZoom: 11 });
            setTimeout(() => resultMap.invalidateSize(), 120);
        }

        function showSummary() {
            resultOverlay.classList.add('hidden');
            summaryOverlay.classList.remove('hidden');
            mapDock.classList.add('hidden');
            mobileMapToggle.classList.remove('visible');

            // Save highscore & daily record (solo only)
            if (!isMpActive()) {
                try {
                    const prevBest = Number(localStorage.getItem(HIGHSCORE_KEY) || 0);
                    if (totalScore > prevBest) localStorage.setItem(HIGHSCORE_KEY, String(totalScore));
                    if (gameMode === 'daily') {
                        const dailyKey = `panoguessr_daily_${getTodayKey()}_${getTerritoryKey()}`;
                        localStorage.setItem(dailyKey, JSON.stringify({ totalScore, date: getTodayKey() }));
                    }
                } catch (_) {}
            }

            const avgDist = roundResults.reduce((s, r) => s + r.distKm, 0) / roundResults.length;
            document.getElementById('summary-sub').textContent =
                `${gameMode === 'daily' ? `Daily 5 (${getTodayKey()})` : 'Free Play'} · ${getTerritoryLabel()}`;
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
                    <span class="summary-name">${formatLocationTitle(r.loc)}</span>
                    <span class="summary-dist">${formatDistance(r.distKm)}</span>
                    <span class="summary-pts">${r.points.toLocaleString()} pts</span>
                `;
                list.appendChild(row);
            });

            if (summaryMap) { summaryMap.remove(); summaryMap = null; }
            summaryMap = L.map('summary-map', { zoomControl: true, worldCopyJump: true });
            createTileLayer().addTo(summaryMap);

            const pts = [];
            roundResults.forEach(r => {
                const g = [r.guess.lat, r.guess.lng];
                const a = [r.loc.lat, r.loc.lng];
                pts.push(g, a);
                L.marker(g, { icon: createPinMarker('guess', String(r.round)) }).addTo(summaryMap);
                L.marker(a, { icon: createPinMarker('actual', String(r.round)) }).addTo(summaryMap).bindPopup(formatLocationTitle(r.loc));
                L.polyline([g, a], { color: '#0ea5e9', weight: 2.5, dashArray: '6, 6', opacity: 0.85 }).addTo(summaryMap);
            });
            summaryMap.fitBounds(L.latLngBounds(pts), { padding: [36, 36], maxZoom: 6 });
            setTimeout(() => summaryMap.invalidateSize(), 120);
        }

        function copyShareResult() {
            const header = `PanoGuessr 360° · ${gameMode === 'daily' ? `Daily ${getTodayKey()}` : 'Free Play'} (${getTerritoryLabel()})`;
            const lines = roundResults.map(r => {
                const medal = r.points >= 4500 ? '🟩' : r.points >= 3000 ? '🟨' : r.points >= 1500 ? '🟧' : '🟥';
                return `${medal} R${r.round}: ${r.points.toLocaleString()} pts (${formatDistance(r.distKm)})`;
            });
            const text = `${header}\nScore: ${totalScore.toLocaleString()} / 25,000 (${getRank(totalScore)})\n${lines.join('\n')}`;
            navigator.clipboard.writeText(text)
                .then(() => showToast('Result copied to clipboard!'))
                .catch(() => showToast('Could not copy automatically.'));
        }

        /* ---- EVENT LISTENERS ---- */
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
        document.getElementById('play-again-btn').addEventListener('click', () => startGame('free'));
        document.getElementById('share-result-btn').addEventListener('click', copyShareResult);

        document.getElementById('expand-map-btn').addEventListener('click', () => {
            mapDock.classList.toggle('expanded');
            setTimeout(() => guessMap && guessMap.invalidateSize(), 260);
        });
        mobileMapToggle.addEventListener('click', () => {
            mapDock.classList.add('mobile-open');
            setTimeout(() => guessMap && guessMap.invalidateSize(), 260);
        });
        document.getElementById('close-mobile-map-btn').addEventListener('click', () => {
            mapDock.classList.remove('mobile-open');
            mapDock.classList.remove('expanded');
        });

        document.addEventListener('keydown', e => {
            if (e.code === 'Space' && lobbyOverlay.classList.contains('hidden') &&
                resultOverlay.classList.contains('hidden') && summaryOverlay.classList.contains('hidden')) {
                if (currentGuess && !submitGuessBtn.disabled) {
                    e.preventDefault();
                    submitGuess();
                }
            }
        });

        /* ---- MULTIPLAYER (CGMP 2-4P) ---- */
        function mpHostSwapCurrentLocation() {
            if (!mpState.active || !mpState.ctx || !mpState.ctx.isHost) return;
            const pool = getPool().filter(l => !usedIds.has(l.id));
            if (!pool.length) {
                showToast('No backup locations left in this territory.');
                return;
            }
            const replacement = pool[Math.floor(Math.random() * pool.length)];
            const newYaw = Math.floor(Math.random() * 360) - 180;
            usedIds.add(replacement.id);
            roundLocations[currentRound] = replacement;
            mpState.roundYaws[currentRound] = newYaw;
            mpState.roundPins[currentRound] = {};
            CGMP.send('swap_loc', { fromId: mpState.localId, round: currentRound, locId: replacement.id, yaw: newYaw });
            loadRound();
            showToast('Swapped to a new synced 360° location');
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

            // Host auto-advances after 14s if someone forgets to click ready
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
                        ? `Your squad combined for ${mpState.coopTotal.toLocaleString()} pts across ${ROUNDS_PER_GAME} locations!`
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
                    subtitle: `${ROUNDS_PER_GAME} seeded 360° panoramas · ${getTerritoryLabel()}`,
                    stats
                });
            }
        }

        function mpStartMatch(ctx) {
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

            roundLocations = shuffled.slice(0, ROUNDS_PER_GAME);
            mpState.roundYaws = roundLocations.map(() => Math.floor(rng() * 360) - 180);
            usedIds = new Set(roundLocations.map(l => l.id));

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
                : 'GeoGuessr Royale: 5 synced locations — highest total wins!');
        }

        if (window.CGMP && typeof CGMP.register === 'function') {
            CGMP.register({
                id: 'panoguessr',
                name: 'PanoGuessr',
                href: 'wordGames/panoguessr.html',
                mountTarget: '.hud-right',
                maxPlayers: 4,
                modes: [
                    { id: 'versus', label: '2-4P GeoGuessr Royale', desc: '5 synced 360° locations. Lock pins, compare on the map, highest score wins!' },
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
                isAssetsReady: () => Array.isArray(allLocations) && allLocations.length >= ROUNDS_PER_GAME,
                onStart: (ctx) => mpStartMatch(ctx),
                onMessage: (type, payload, ctx, fromPeerId) => {
                    if (!mpState.active || !payload) return;
                    const senderId = fromPeerId || payload.fromId || (mpState.localId === 'host' ? 'guest' : 'host');
                    if (type === 'pin') {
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
                    } else if (type === 'swap_loc') {
                        if (Number(payload.round) === currentRound && !mpState.roundRevealed) {
                            const rep = allLocations.find(l => l.id === payload.locId);
                            if (rep) {
                                usedIds.add(rep.id);
                                roundLocations[currentRound] = rep;
                                mpState.roundYaws[currentRound] = Number(payload.yaw) || 0;
                                mpState.roundPins[currentRound] = {};
                                loadRound();
                                showToast('Host swapped to a backup 360° location');
                            }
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
        fetch('../data/panoguessr_locations.json')
            .then(r => {
                if (!r.ok) throw new Error('Failed to load locations');
                return r.json();
            })
            .then(data => {
                allLocations = data;
                renderTerritories();
            })
            .catch(() => {
                document.getElementById('pool-count-lbl').textContent = 'Error loading locations';
                showToast('Could not load panoguessr_locations.json');
            });