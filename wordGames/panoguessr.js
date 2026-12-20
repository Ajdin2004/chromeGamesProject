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

        function makePinIcon(type, label = '') {
            return L.divIcon({
                className: '',
                html: `<div class="pin-${type}">${label}</div>`,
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

                guessMap.on('click', e => {
                    const lng = ((e.latlng.lng + 180) % 360 + 360) % 360 - 180;
                    currentGuess = { lat: e.latlng.lat, lng };
                    if (guessMarker) {
                        guessMarker.setLatLng([currentGuess.lat, currentGuess.lng]);
                    } else {
                        guessMarker = L.marker([currentGuess.lat, currentGuess.lng], {
                            icon: makePinIcon('guess', '<i class="fa-solid fa-location-dot"></i>')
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
            document.getElementById('hud-mode').textContent =
                `${gameMode === 'daily' ? 'Daily 5' : 'Free Play'} · ${getTerritoryLabel()}`;
            document.getElementById('hud-round').textContent = `${currentRound + 1} / ${ROUNDS_PER_GAME}`;
            document.getElementById('hud-score').textContent = totalScore.toLocaleString();
        }

        function loadRound() {
            const loc = roundLocations[currentRound];
            updateHud();
            panoError.classList.remove('visible');
            mapDock.classList.remove('mobile-open');

            if (panoViewer) {
                try { panoViewer.destroy(); } catch (_) {}
                panoViewer = null;
            }

            panoViewer = pannellum.viewer('panorama', {
                type: 'equirectangular',
                panorama: loc.url,
                autoLoad: true,
                showZoomCtrl: true,
                showFullscreenCtrl: false,
                compass: true,
                yaw: Math.floor(Math.random() * 360) - 180,
                pitch: 0,
                hfov: 100,
                crossOrigin: 'anonymous'
            });

            panoViewer.on('error', () => {
                panoError.classList.add('visible');
            });

            initGuessMap();
        }

        // Fallback if a Wikimedia thumbnail fails to load
        document.getElementById('skip-pano-btn').addEventListener('click', () => {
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

        function showRoundResult(res) {
            mapDock.classList.remove('mobile-open');
            resultOverlay.classList.remove('hidden');

            document.getElementById('result-title').innerHTML =
                `<i class="fa-solid fa-flag-checkered"></i> Round ${res.round} of ${ROUNDS_PER_GAME}`;
            document.getElementById('result-sub').textContent =
                res.distKm < 25 ? 'Incredible pin! Practically right on top of it.' :
                res.distKm < 250 ? 'Great regional read!' :
                res.distKm < 1200 ? 'Not bad — right part of the world.' :
                'Tough one! Check out where it actually was.';

            document.getElementById('res-distance').textContent = formatDistance(res.distKm);
            document.getElementById('res-points').textContent = `+${res.points.toLocaleString()}`;
            document.getElementById('res-total').textContent = `${totalScore.toLocaleString()} / 25,000`;
            document.getElementById('res-bar-fill').style.width = `${(res.points / MAX_ROUND_POINTS) * 100}%`;

            document.getElementById('res-loc-name').textContent = formatLocationTitle(res.loc);
            document.getElementById('res-loc-credit').innerHTML = res.loc.pageUrl
                ? `Photo: ${res.loc.credit} · <a href="${res.loc.pageUrl}" target="_blank" rel="noopener noreferrer">Wikimedia Commons ↗</a>`
                : `Photo: ${res.loc.credit}`;

            const nextBtn = document.getElementById('next-round-btn');
            nextBtn.innerHTML = currentRound + 1 < ROUNDS_PER_GAME
                ? 'Next Location <i class="fa-solid fa-arrow-right"></i>'
                : 'View Final Summary <i class="fa-solid fa-trophy"></i>';

            // Render result Leaflet map
            if (resultMap) { resultMap.remove(); resultMap = null; }
            resultMap = L.map('result-map', { zoomControl: true, worldCopyJump: true });
            createTileLayer().addTo(resultMap);

            const gLatLng = [res.guess.lat, res.guess.lng];
            const aLatLng = [res.loc.lat, res.loc.lng];

            L.marker(gLatLng, { icon: makePinIcon('guess', 'G') }).addTo(resultMap).bindPopup('Your Guess');
            L.marker(aLatLng, { icon: makePinIcon('actual', '★') }).addTo(resultMap).bindPopup(formatLocationTitle(res.loc));
            L.polyline([gLatLng, aLatLng], { color: '#0ea5e9', weight: 3, dashArray: '7, 7' }).addTo(resultMap);

            const bounds = L.latLngBounds([gLatLng, aLatLng]);
            resultMap.fitBounds(bounds, { padding: [45, 45], maxZoom: 11 });
            setTimeout(() => resultMap.invalidateSize(), 120);
        }

        function showSummary() {
            resultOverlay.classList.add('hidden');
            summaryOverlay.classList.remove('hidden');
            mapDock.classList.add('hidden');
            mobileMapToggle.classList.remove('visible');

            // Save highscore & daily record
            try {
                const prevBest = Number(localStorage.getItem(HIGHSCORE_KEY) || 0);
                if (totalScore > prevBest) localStorage.setItem(HIGHSCORE_KEY, String(totalScore));
                if (gameMode === 'daily') {
                    const dailyKey = `panoguessr_daily_${getTodayKey()}_${getTerritoryKey()}`;
                    localStorage.setItem(dailyKey, JSON.stringify({ totalScore, date: getTodayKey() }));
                }
            } catch (_) {}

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
                L.marker(g, { icon: makePinIcon('guess', String(r.round)) }).addTo(summaryMap);
                L.marker(a, { icon: makePinIcon('actual', String(r.round)) }).addTo(summaryMap).bindPopup(formatLocationTitle(r.loc));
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
            if (currentRound + 1 < ROUNDS_PER_GAME) {
                currentRound++;
                resultOverlay.classList.add('hidden');
                loadRound();
            } else {
                showSummary();
            }
        });

        document.getElementById('open-lobby-btn').addEventListener('click', () => {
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