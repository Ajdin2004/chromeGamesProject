/* ============================================================
           PANOGUESSR 360° — Pannellum + Leaflet
           ============================================================ */
        const ROUNDS_PER_GAME = 5;
        const MAX_ROUND_POINTS = 5000;
        const MAX_TOTAL_POINTS = ROUNDS_PER_GAME * MAX_ROUND_POINTS;
        const HIGHSCORE_KEY = 'panoguessr_highscore';

        function t(key, fallback, params) {
            if (window.CGI18n && typeof window.CGI18n.t === 'function') {
                return window.CGI18n.t(key, fallback, params);
            }
            if (!params) return fallback;
            return String(fallback).replace(/\{([a-zA-Z0-9_.-]+)\}/g, (m, k) => (
                params[k] !== undefined && params[k] !== null ? String(params[k]) : m
            ));
        }

        function fmtNum(n, opts) {
            if (window.CGI18n && typeof window.CGI18n.formatNumber === 'function') {
                return window.CGI18n.formatNumber(n, opts);
            }
            return opts ? Number(n).toLocaleString(undefined, opts) : Number(n).toLocaleString();
        }

        function plural(n, forms, params) {
            if (window.CGI18n && typeof window.CGI18n.plural === 'function') {
                return window.CGI18n.plural(n, forms, params);
            }
            const tpl = Number(n) === 1
                ? (forms.enOne !== undefined ? forms.enOne : (forms.one !== undefined ? forms.one : forms.other))
                : (forms.enOther !== undefined ? forms.enOther : (forms.other !== undefined ? forms.other : forms.one));
            const merged = Object.assign({ n }, params || {});
            return String(tpl || '').replace(/\{([a-zA-Z0-9_.-]+)\}/g, (m, k) => (
                merged[k] !== undefined && merged[k] !== null ? String(merged[k]) : m
            ));
        }

        function formatPoints(pts) {
            return plural(pts, {
                enOne: '{pts} pt',
                enOther: '{pts} pts',
                one: t('pano.plural.pts.one', '{pts} pt'),
                few: t('pano.plural.pts.few', '{pts} pts'),
                other: t('pano.plural.pts.other', '{pts} pts')
            }, { pts: fmtNum(pts) });
        }

        function mountLangSwitchers() {
            if (!window.CGI18n || typeof window.CGI18n.createSwitcher !== 'function') return;
            ['hud-lang-slot', 'lobby-lang-slot'].forEach(slotId => {
                const slot = document.getElementById(slotId);
                if (slot && !slot.querySelector('.cg-lang-switcher')) {
                    slot.appendChild(window.CGI18n.createSwitcher({ variant: 'topbar', compact: true }));
                }
            });
        }

        const TERRITORIES = [
            { id: 'world', label: 'World (All)', labelKey: 'pano.territory.worldAll', icon: 'fa-globe', bounds: [[-55, -165], [72, 175]], scaleKm: 2000 },
            { id: 'balkans', label: 'Balkans', labelKey: 'pano.territory.balkans', icon: 'fa-mountain', bounds: [[36.5, 13.3], [46.9, 29.7]], scaleKm: 280 },
            { id: 'europe', label: 'Europe', labelKey: 'pano.territory.europe', icon: 'fa-landmark', bounds: [[35, -24], [70, 42]], scaleKm: 700 },
            { id: 'americas', label: 'Americas', labelKey: 'pano.territory.americas', icon: 'fa-mountain-sun', bounds: [[-54, -155], [66, -34]], scaleKm: 1500 },
            { id: 'asia', label: 'Asia', labelKey: 'pano.territory.asia', icon: 'fa-torii-gate', bounds: [[-8, 48], [60, 148]], scaleKm: 1300 },
            { id: 'africa', label: 'Africa & ME', labelKey: 'pano.territory.africa', icon: 'fa-sun', bounds: [[-35, -18], [37, 58]], scaleKm: 1300 }
        ];

        let allLocations = [];
        let locationsLoadState = 'loading'; // 'loading' | 'loaded' | 'error'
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
        let resultGuessMarker = null;
        let resultActualMarker = null;
        let summaryMap = null;
        let summaryActualMarkers = [];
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

        function getTerritoryName(id, shortWorld = false) {
            if (id === 'world' && shortWorld) {
                return t('pano.territory.world', 'World');
            }
            const entry = TERRITORIES.find(item => item.id === id);
            if (!entry) return id;
            return t(entry.labelKey, entry.label);
        }

        function getTerritoryLabel() {
            if (selectedTerritories.has('world')) return getTerritoryName('world', true);
            return Array.from(selectedTerritories)
                .map(id => getTerritoryName(id, false))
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
            if (km < 1) return `${fmtNum(Math.round(km * 1000))} m`;
            if (km < 100) return `${fmtNum(km, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km`;
            return `${fmtNum(Math.round(km))} km`;
        }

        function formatLocationTitle(loc) {
            if (/^mapillary/i.test(loc.name)) {
                const regionLabel = loc.balkan ? getTerritoryName('balkans') : getTerritoryName(loc.region);
                return t('pano.location.streetLevel', 'Street-Level Panorama ({region})', { region: regionLabel });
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
            if (score >= 22500) return t('pano.rank.worldMaster', 'World Master');
            if (score >= 18500) return t('pano.rank.globetrotter', 'Globetrotter');
            if (score >= 13500) return t('pano.rank.navigator', 'Navigator');
            if (score >= 8000) return t('pano.rank.explorer', 'Explorer');
            return t('pano.rank.traveler', 'Traveler');
        }

        function updateSubmitGuessBtn() {
            submitGuessBtn.disabled = !currentGuess;
            submitGuessBtn.textContent = currentGuess
                ? t('pano.map.lockGuess', 'Lock In Guess')
                : t('pano.map.placePin', 'Place a pin on the map');
        }

        /* ---- TERRITORY UI ---- */
        function renderTerritories() {
            const grid = document.getElementById('territory-grid');
            grid.innerHTML = '';

            TERRITORIES.forEach(item => {
                const count = allLocations.filter(l => matchesTerritory(l, item.id)).length;
                const countLabel = plural(count, {
                    enOne: '{count} panorama',
                    enOther: '{count} panoramas',
                    one: t('pano.plural.panorama.one', '{count} panorama'),
                    few: t('pano.plural.panorama.few', '{count} panoramas'),
                    other: t('pano.plural.panorama.other', '{count} panoramas')
                }, { count: fmtNum(count) });

                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = `territory-btn${selectedTerritories.has(item.id) ? ' active' : ''}`;
                btn.innerHTML = `
                    <span class="t-name"><i class="fa-solid ${item.icon}"></i> ${t(item.labelKey, item.label)}</span>
                    <span class="t-count">${countLabel}</span>
                `;
                btn.addEventListener('click', () => {
                    if (item.id === 'world') {
                        selectedTerritories = new Set(['world']);
                    } else {
                        selectedTerritories.delete('world');
                        if (selectedTerritories.has(item.id)) {
                            selectedTerritories.delete(item.id);
                            if (selectedTerritories.size === 0) selectedTerritories.add('world');
                        } else {
                            selectedTerritories.add(item.id);
                        }
                    }
                    renderTerritories();
                });
                grid.appendChild(btn);
            });

            const poolLbl = document.getElementById('pool-count-lbl');
            if (locationsLoadState === 'error') {
                poolLbl.textContent = t('pano.lobby.loadError', 'Error loading locations');
            } else if (locationsLoadState === 'loading') {
                poolLbl.textContent = t('pano.lobby.loadingLocations', 'Loading locations…');
            } else {
                const pool = getPool();
                poolLbl.textContent = plural(pool.length, {
                    enOne: '{count} location in pool',
                    enOther: '{count} locations in pool',
                    one: t('pano.plural.pool.one', '{count} location in pool'),
                    few: t('pano.plural.pool.few', '{count} locations in pool'),
                    other: t('pano.plural.pool.other', '{count} locations in pool')
                }, { count: fmtNum(pool.length) });
            }

            let best = 0;
            let savedDaily = null;
            const dailyKey = `panoguessr_daily_${getTodayKey()}_${getTerritoryKey()}`;
            try {
                best = Number(localStorage.getItem(HIGHSCORE_KEY) || 0);
                savedDaily = localStorage.getItem(dailyKey);
            } catch (_) {}
            document.getElementById('best-score-lbl').textContent = t('pano.lobby.bestScore', 'Best: {score}', { score: fmtNum(best) });

            // Check if today's Daily 5 for this territory selection is already completed
            const note = document.getElementById('daily-done-note');
            if (savedDaily) {
                try {
                    const parsed = JSON.parse(savedDaily);
                    note.textContent = t(
                        'pano.lobby.dailyCompleted',
                        '✓ Completed today ({score} / {max}) — click to replay',
                        { score: fmtNum(parsed.totalScore), max: fmtNum(MAX_TOTAL_POINTS) }
                    );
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
                    updateSubmitGuessBtn();
                });
            }
            if (guessMarker) {
                guessMap.removeLayer(guessMarker);
                guessMarker = null;
            }
            currentGuess = null;
            updateSubmitGuessBtn();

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
                showToast(t('pano.toast.minLocations', 'Select territories with at least {count} locations.', { count: ROUNDS_PER_GAME }));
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
            const modeLabel = gameMode === 'daily'
                ? t('pano.mode.dailyShort', 'Daily 5')
                : t('pano.mode.freeShort', 'Free Play');
            document.getElementById('hud-mode').textContent = `${modeLabel} · ${getTerritoryLabel()}`;
            document.getElementById('hud-round').textContent = `${currentRound + 1} / ${ROUNDS_PER_GAME}`;
            document.getElementById('hud-score').textContent = fmtNum(totalScore);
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
                showToast(t('pano.toast.noBackup', 'No backup locations left in this territory.'));
                return;
            }
            const replacement = pool[Math.floor(Math.random() * pool.length)];
            usedIds.add(replacement.id);
            roundLocations[currentRound] = replacement;
            loadRound();
            showToast(t('pano.toast.swapped', 'Swapped to a new 360° location'));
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

        function renderRoundResultContent(res) {
            document.getElementById('result-title').innerHTML =
                `<i class="fa-solid fa-flag-checkered"></i> ${t('pano.result.roundTitle', 'Round {round} of {total}', { round: res.round, total: ROUNDS_PER_GAME })}`;
            document.getElementById('result-sub').textContent =
                res.distKm < 25 ? t('pano.result.subIncredible', 'Incredible pin! Practically right on top of it.') :
                res.distKm < 250 ? t('pano.result.subGreat', 'Great regional read!') :
                res.distKm < 1200 ? t('pano.result.subNotBad', 'Not bad — right part of the world.') :
                t('pano.result.subTough', 'Tough one! Check out where it actually was.');

            document.getElementById('res-distance').textContent = formatDistance(res.distKm);
            document.getElementById('res-points').textContent = `+${fmtNum(res.points)}`;
            document.getElementById('res-total').textContent = `${fmtNum(totalScore)} / ${fmtNum(MAX_TOTAL_POINTS)}`;
            document.getElementById('res-bar-fill').style.width = `${(res.points / MAX_ROUND_POINTS) * 100}%`;

            document.getElementById('res-loc-name').textContent = formatLocationTitle(res.loc);
            const photoCredit = t('pano.result.photoLabel', 'Photo: {credit}', { credit: res.loc.credit });
            document.getElementById('res-loc-credit').innerHTML = res.loc.pageUrl
                ? `${photoCredit} · <a href="${res.loc.pageUrl}" target="_blank" rel="noopener noreferrer">Wikimedia Commons ↗</a>`
                : photoCredit;

            const nextBtn = document.getElementById('next-round-btn');
            nextBtn.innerHTML = currentRound + 1 < ROUNDS_PER_GAME
                ? `${t('pano.result.nextLocation', 'Next Location')} <i class="fa-solid fa-arrow-right"></i>`
                : `${t('pano.result.viewSummary', 'View Final Summary')} <i class="fa-solid fa-trophy"></i>`;

            if (resultGuessMarker) resultGuessMarker.setPopupContent(t('pano.map.yourGuess', 'Your Guess'));
            if (resultActualMarker) resultActualMarker.setPopupContent(formatLocationTitle(res.loc));
        }

        function showRoundResult(res) {
            mapDock.classList.remove('mobile-open');
            resultOverlay.classList.remove('hidden');

            resultGuessMarker = null;
            resultActualMarker = null;
            renderRoundResultContent(res);

            // Render result Leaflet map
            if (resultMap) { resultMap.remove(); resultMap = null; }
            resultMap = L.map('result-map', { zoomControl: true, worldCopyJump: true });
            createTileLayer().addTo(resultMap);

            const gLatLng = [res.guess.lat, res.guess.lng];
            const aLatLng = [res.loc.lat, res.loc.lng];

            resultGuessMarker = L.marker(gLatLng, { icon: makePinIcon('guess', 'G') })
                .addTo(resultMap)
                .bindPopup(t('pano.map.yourGuess', 'Your Guess'));
            resultActualMarker = L.marker(aLatLng, { icon: makePinIcon('actual', '★') })
                .addTo(resultMap)
                .bindPopup(formatLocationTitle(res.loc));
            L.polyline([gLatLng, aLatLng], { color: '#0ea5e9', weight: 3, dashArray: '7, 7' }).addTo(resultMap);

            const bounds = L.latLngBounds([gLatLng, aLatLng]);
            resultMap.fitBounds(bounds, { padding: [45, 45], maxZoom: 11 });
            setTimeout(() => resultMap.invalidateSize(), 120);
        }

        function renderSummaryContent() {
            if (!roundResults.length) return;
            const avgDist = roundResults.reduce((s, r) => s + r.distKm, 0) / roundResults.length;
            document.getElementById('summary-sub').textContent = gameMode === 'daily'
                ? t('pano.summary.subDaily', 'Daily 5 ({date}) · {territory}', { date: getTodayKey(), territory: getTerritoryLabel() })
                : t('pano.summary.subFree', 'Free Play · {territory}', { territory: getTerritoryLabel() });
            document.getElementById('sum-score').textContent = `${fmtNum(totalScore)} / ${fmtNum(MAX_TOTAL_POINTS)}`;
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
                    <span class="summary-pts">${formatPoints(r.points)}</span>
                `;
                list.appendChild(row);
            });

            summaryActualMarkers.forEach(({ marker, loc }) => {
                marker.setPopupContent(formatLocationTitle(loc));
            });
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

            summaryActualMarkers = [];
            renderSummaryContent();

            if (summaryMap) { summaryMap.remove(); summaryMap = null; }
            summaryMap = L.map('summary-map', { zoomControl: true, worldCopyJump: true });
            createTileLayer().addTo(summaryMap);

            const pts = [];
            roundResults.forEach(r => {
                const g = [r.guess.lat, r.guess.lng];
                const a = [r.loc.lat, r.loc.lng];
                pts.push(g, a);
                L.marker(g, { icon: makePinIcon('guess', String(r.round)) }).addTo(summaryMap);
                const actualMarker = L.marker(a, { icon: makePinIcon('actual', String(r.round)) })
                    .addTo(summaryMap)
                    .bindPopup(formatLocationTitle(r.loc));
                summaryActualMarkers.push({ marker: actualMarker, loc: r.loc });
                L.polyline([g, a], { color: '#0ea5e9', weight: 2.5, dashArray: '6, 6', opacity: 0.85 }).addTo(summaryMap);
            });
            summaryMap.fitBounds(L.latLngBounds(pts), { padding: [36, 36], maxZoom: 6 });
            setTimeout(() => summaryMap.invalidateSize(), 120);
        }

        function copyShareResult() {
            const header = gameMode === 'daily'
                ? t('pano.share.headerDaily', 'PanoGuessr 360° · Daily {date} ({territory})', { date: getTodayKey(), territory: getTerritoryLabel() })
                : t('pano.share.headerFree', 'PanoGuessr 360° · Free Play ({territory})', { territory: getTerritoryLabel() });
            const lines = roundResults.map(r => {
                const medal = r.points >= 4500 ? '🟩' : r.points >= 3000 ? '🟨' : r.points >= 1500 ? '🟧' : '🟥';
                return t('pano.share.roundLine', '{medal} R{round}: {pts} ({dist})', {
                    medal,
                    round: r.round,
                    pts: formatPoints(r.points),
                    dist: formatDistance(r.distKm)
                });
            });
            const scoreLine = t('pano.share.scoreLine', 'Score: {score} / {max} ({rank})', {
                score: fmtNum(totalScore),
                max: fmtNum(MAX_TOTAL_POINTS),
                rank: getRank(totalScore)
            });
            const text = `${header}\n${scoreLine}\n${lines.join('\n')}`;
            navigator.clipboard.writeText(text)
                .then(() => showToast(t('pano.toast.copied', 'Result copied to clipboard!')))
                .catch(() => showToast(t('pano.toast.copyFailed', 'Could not copy automatically.')));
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

        function refreshLocalizedUI() {
            renderTerritories();
            updateHud();
            updateSubmitGuessBtn();
            if (!resultOverlay.classList.contains('hidden') && roundResults.length > 0) {
                renderRoundResultContent(roundResults[roundResults.length - 1]);
            }
            if (!summaryOverlay.classList.contains('hidden') && roundResults.length > 0) {
                renderSummaryContent();
            }
        }

        if (window.CGI18n && typeof window.CGI18n.onLangChange === 'function') {
            window.CGI18n.onLangChange(refreshLocalizedUI);
        }

        /* ---- BOOT ---- */
        mountLangSwitchers();
        updateHud();
        updateSubmitGuessBtn();

        fetch('../data/panoguessr_locations.json')
            .then(r => {
                if (!r.ok) throw new Error('Failed to load locations');
                return r.json();
            })
            .then(data => {
                allLocations = data;
                locationsLoadState = 'loaded';
                renderTerritories();
            })
            .catch(() => {
                locationsLoadState = 'error';
                document.getElementById('pool-count-lbl').textContent = t('pano.lobby.loadError', 'Error loading locations');
                showToast(t('pano.toast.loadError', 'Could not load panoguessr_locations.json'));
            });