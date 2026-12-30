/* ============================================================
   CHROMIUM GAMES · HUB FEATURES RUNTIME (shared/cg-hub-features.js)
   1. Daily Checklist & Streak Tracker (#daily-checklist-mount)
   2. Smart Recommendations (#smart-recs-mount)
   3. Cross-Game Achievements (#profile-achievements-mount)
   4. Profile Export / Import Save (#profile-sync-mount)
   5. Weekly Arcade Gauntlet (#weekly-gauntlet-mount + #gauntlet-leaderboard-mount)
   ============================================================ */
(function (window, document) {
    'use strict';

    /* ---------- Safe Storage & Utility Helpers ---------- */
    function lsGet(key) {
        try { return window.localStorage.getItem(key); } catch (_) { return null; }
    }
    function lsSet(key, value) {
        try { window.localStorage.setItem(key, String(value)); return true; } catch (_) { return false; }
    }
    function lsRemove(key) {
        try { window.localStorage.removeItem(key); return true; } catch (_) { return false; }
    }
    function lsKeys() {
        var out = [];
        try {
            for (var i = 0; i < window.localStorage.length; i++) {
                var k = window.localStorage.key(i);
                if (typeof k === 'string') out.push(k);
            }
        } catch (_) { /* private mode */ }
        return out;
    }
    function readJSON(key, fallback) {
        try {
            var raw = window.localStorage.getItem(key);
            if (!raw) return fallback;
            var parsed = JSON.parse(raw);
            return parsed === null || parsed === undefined ? fallback : parsed;
        } catch (_) {
            return fallback;
        }
    }
    function writeJSON(key, val) {
        try { window.localStorage.setItem(key, JSON.stringify(val)); return true; } catch (_) { return false; }
    }

    function escapeHtml(val) {
        return String(val === null || val === undefined ? '' : val)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function safeSlugFromHref(href) {
        if (!href) return '';
        var clean = String(href).split('?')[0].split('#')[0];
        var parts = clean.split('/');
        return (parts[parts.length - 1] || '').replace(/\.html$/i, '').toLowerCase();
    }

    function pad2(n) {
        return n < 10 ? '0' + n : String(n);
    }

    function getLocalDateStr(d) {
        var dt = d || new Date();
        return dt.getFullYear() + '-' + pad2(dt.getMonth() + 1) + '-' + pad2(dt.getDate());
    }

    function getUTCDateStr(d) {
        var dt = d || new Date();
        return dt.getUTCFullYear() + '-' + pad2(dt.getUTCMonth() + 1) + '-' + pad2(dt.getUTCDate());
    }

    function getPrevDateStr(dateStr) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''))) return '';
        var parts = dateStr.split('-').map(Number);
        var dt = new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0);
        dt.setDate(dt.getDate() - 1);
        return getLocalDateStr(dt);
    }

    function isConsecutiveDay(prevStr, currStr) {
        return Boolean(prevStr && currStr && getPrevDateStr(currStr) === prevStr);
    }

    function isDangerousKey(k) {
        return k === '__proto__' || k === 'constructor' || k === 'prototype';
    }

    function safeInt(v) {
        var n = parseInt(v, 10);
        return isFinite(n) && n > 0 ? n : 0;
    }

    function formatNumber(n) {
        try { return Number(n || 0).toLocaleString(); } catch (_) { return String(n || 0); }
    }

    function formatDateShort(ts) {
        if (!ts) return '';
        try {
            return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        } catch (_) {
            return '';
        }
    }

    function getHub() {
        return window.CG_HUB || null;
    }

    function getGameSlug(game) {
        return safeSlugFromHref(game && game.href);
    }

    function findGameBySlug(slug) {
        var hub = getHub();
        if (!hub || !Array.isArray(hub.GAMES)) return null;
        var target = String(slug || '').toLowerCase();
        for (var i = 0; i < hub.GAMES.length; i++) {
            if (getGameSlug(hub.GAMES[i]) === target) return hub.GAMES[i];
        }
        return null;
    }

    function renderIconHtml(game, cls) {
        var hub = getHub();
        if (hub && typeof hub.renderGameFavicon === 'function') {
            return hub.renderGameFavicon(game, cls || 'cg-daily-chip-fav');
        }
        var icon = escapeHtml((game && game.icon) || 'fa-gamepad');
        return '<i class="fa-solid ' + icon + '"></i>';
    }

    function hasReducedMotion() {
        try {
            var anim = document.body ? document.body.getAttribute('data-anim') : null;
            if (anim === 'off') return true;
            if (anim === 'on') return false;
            return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        } catch (_) {
            return false;
        }
    }

    function safeNotify(msg, icon) {
        var hub = getHub();
        if (hub && typeof hub.showToast === 'function') {
            hub.showToast(msg, icon);
        }
    }

    function safeSfx(name) {
        var hub = getHub();
        if (hub && typeof hub.sfx === 'function') {
            hub.sfx(name);
        }
    }

    /* ============================================================
       1. DAILY CHECKLIST & STREAK TRACKER
       ============================================================ */
    var DAILY_SLUGS = [
        'wordle', 'riddler', 'flagguessr', 'earthdle', 'loldle', 'deadlockdle',
        'wuthering', 'zenlessdle', 'genshindle', 'starraildle', 'endfieldle',
        'silverpalacedle', 'overwatchdle', 'warframedle', 'songless', 'boxoffice'
    ];

    var DAILY_KEY_PREFIXES = {
        wordle: ['wordle_save_', 'wordle_daily_'],
        riddler: ['riddler_save_', 'riddler_daily_'],
        flagguessr: ['flagguessr_save_', 'flagguessr_daily_'],
        earthdle: ['earthdle_3d_save_', 'earthdle_save_', 'earthdle_daily_'],
        loldle: ['loldle_ddragon_save_', 'loldle_save_', 'loldle_daily_'],
        deadlockdle: ['deadlockdle_save_', 'deadlockdle_daily_'],
        wuthering: ['wutherdle_save_', 'wuthering_save_', 'wutheringdle_save_', 'wuthering_daily_'],
        zenlessdle: ['zenlessdle_save_', 'zenlessdle_daily_'],
        genshindle: ['genshindle_save_', 'genshindle_daily_'],
        starraildle: ['starraildle_save_', 'starraildle_daily_'],
        endfieldle: ['endfieldle_save_', 'endfieldle_daily_'],
        silverpalacedle: ['silverpalacedle_save_', 'silverpalacedle_daily_'],
        overwatchdle: ['overwatchdle_save_', 'overwatchdle_quote_save_'],
        warframedle: ['warframedle_save_', 'warframedle_ability_save_'],
        songless: ['songless_state_', 'songless_save_', 'songless_daily_'],
        boxoffice: ['boxoffice_save_', 'boxoffice_daily_', 'imdb_rumble_save_']
    };

    var DAILY_STREAK_KEY = 'cg_daily_streak';
    var DAILY_COLLAPSED_KEY = 'cg_daily_collapsed';

    function getDailyGames() {
        var list = [];
        for (var i = 0; i < DAILY_SLUGS.length; i++) {
            var g = findGameBySlug(DAILY_SLUGS[i]);
            if (g) list.push({ slug: DAILY_SLUGS[i], game: g });
        }
        return list;
    }

    function readStringArray(key) {
        var arr = readJSON(key, []);
        if (!Array.isArray(arr)) return [];
        var seen = {};
        var out = [];
        for (var i = 0; i < arr.length; i++) {
            var v = String(arr[i] || '').toLowerCase();
            if (v && !seen[v]) { seen[v] = true; out.push(v); }
        }
        return out;
    }

    function isSavePayloadCompleted(raw) {
        if (raw === null || raw === undefined || raw === '') return false;
        var parsed = null;
        try {
            parsed = JSON.parse(raw);
        } catch (_) {
            var s = String(raw).trim().toLowerCase();
            return s === 'true' || s === '1' || s === 'won' || s === 'done' || s === 'completed';
        }
        if (parsed === null || parsed === undefined) return false;
        if (typeof parsed !== 'object') return Boolean(parsed);

        var status = typeof parsed.status === 'string' ? parsed.status.toLowerCase() : '';
        if (
            parsed.gameOver === true ||
            parsed.completed === true ||
            parsed.finished === true ||
            parsed.solved === true ||
            parsed.won === true ||
            parsed.isWon === true ||
            parsed.done === true ||
            parsed.failed === true ||
            status === 'won' || status === 'lost' || status === 'complete' || status === 'completed'
        ) {
            return true;
        }
        // Explicitly still in progress
        if (
            parsed.gameOver === false ||
            parsed.completed === false ||
            parsed.finished === false ||
            parsed.done === false
        ) {
            return false;
        }
        return true;
    }

    function detectAutoCompletedDailySlugs(localDate, utcDate) {
        var keys = lsKeys();
        var done = {};
        var dates = localDate === utcDate ? [localDate] : [localDate, utcDate];

        for (var i = 0; i < keys.length; i++) {
            var k = keys[i];
            if (k.indexOf('cg_daily_') === 0) continue;

            var hasTodayInKey = false;
            for (var d = 0; d < dates.length; d++) {
                if (k.indexOf(dates[d]) !== -1) { hasTodayInKey = true; break; }
            }

            // Songless stores state under songless_state_<genre> with { date: TODAY, gameOver: true }
            if (!done.songless && k.indexOf('songless_state_') === 0) {
                var slRaw = lsGet(k);
                var slObj = null;
                try { slObj = slRaw ? JSON.parse(slRaw) : null; } catch (_) { slObj = null; }
                if (slObj && typeof slObj === 'object' && (slObj.date === localDate || slObj.date === utcDate) && isSavePayloadCompleted(slRaw)) {
                    done.songless = true;
                }
                continue;
            }

            if (!hasTodayInKey) continue;

            for (var s = 0; s < DAILY_SLUGS.length; s++) {
                var slug = DAILY_SLUGS[s];
                if (done[slug]) continue;
                var prefixes = DAILY_KEY_PREFIXES[slug] || [slug + '_'];
                for (var p = 0; p < prefixes.length; p++) {
                    if (k.indexOf(prefixes[p]) === 0) {
                        var raw = lsGet(k);
                        if (isSavePayloadCompleted(raw)) {
                            done[slug] = true;
                        }
                        break;
                    }
                }
            }
        }

        // Check boxoffice stats object if it tracks today's date
        if (!done.boxoffice) {
            var boStats = readJSON('imdb_rumble_stats', null);
            if (boStats && typeof boStats === 'object') {
                var boDate = boStats.lastPlayedDate || boStats.lastDate || '';
                if (boDate && (boDate === localDate || boDate === utcDate)) {
                    done.boxoffice = true;
                }
            }
        }

        return done;
    }

    function getDailyStatusMap() {
        var today = getLocalDateStr();
        var utc = getUTCDateStr();
        var autoMap = detectAutoCompletedDailySlugs(today, utc);

        var dailyGames = getDailyGames();
        var status = {};
        var doneCount = 0;

        for (var i = 0; i < dailyGames.length; i++) {
            var slug = dailyGames[i].slug;
            var isDone = Boolean(autoMap[slug]);
            status[slug] = { done: isDone, source: isDone ? 'auto' : '' };
            if (isDone) doneCount++;
        }

        return {
            today: today,
            games: dailyGames,
            status: status,
            doneCount: doneCount,
            total: dailyGames.length
        };
    }

    function readDailyStreakState() {
        var raw = readJSON(DAILY_STREAK_KEY, null);
        if (!raw || typeof raw !== 'object') {
            return { count: 0, best: 0, lastDate: '' };
        }
        return {
            count: safeInt(raw.count),
            best: safeInt(raw.best),
            lastDate: typeof raw.lastDate === 'string' ? raw.lastDate : ''
        };
    }

    function syncDailyStreak(doneCount, today) {
        var state = readDailyStreakState();
        var changed = false;

        if (doneCount >= 1) {
            if (state.lastDate === today) {
                if (state.count < 1) { state.count = 1; changed = true; }
                if (state.best < state.count) { state.best = state.count; changed = true; }
            } else if (isConsecutiveDay(state.lastDate, today)) {
                state.count = state.count + 1;
                state.lastDate = today;
                if (state.best < state.count) state.best = state.count;
                changed = true;
            } else {
                state.count = 1;
                state.lastDate = today;
                if (state.best < 1) state.best = 1;
                changed = true;
            }
            if (changed) writeJSON(DAILY_STREAK_KEY, state);
        } else {
            // If lastDate is older than yesterday, active streak has reset (keep best)
            var yesterday = getPrevDateStr(today);
            if (state.lastDate && state.lastDate !== today && state.lastDate !== yesterday) {
                return { count: 0, best: state.best, lastDate: state.lastDate };
            }
        }
        return state;
    }

    function toggleInnerHtml(collapsed) {
        return '<i class="fa-solid ' + (collapsed ? 'fa-eye' : 'fa-eye-slash') + '" aria-hidden="true"></i> <span>' + (collapsed ? 'Show' : 'Hide') + '</span>';
    }

    function renderDailyChecklist() {
        var mount = document.getElementById('daily-checklist-mount');
        if (!mount) return;
        var hub = getHub();
        if (!hub || !Array.isArray(hub.GAMES)) return;

        var info = getDailyStatusMap();
        if (info.total === 0) {
            mount.innerHTML = '';
            return;
        }
        var streak = syncDailyStreak(info.doneCount, info.today);
        var pct = Math.round((info.doneCount / info.total) * 100);
        var collapsed = lsGet(DAILY_COLLAPSED_KEY) === '1';
        var allDone = info.doneCount === info.total;

        var chipsHtml = info.games.map(function (entry) {
            var st = info.status[entry.slug] || { done: false };
            var safeName = escapeHtml(entry.game.name);
            var safeHref = escapeHtml(entry.game.href);
            var safeSlug = escapeHtml(entry.slug);
            var titleTip = st.done
                ? (entry.game.name + ' — Completed today')
                : ('Play ' + entry.game.name);
            return (
                '<a class="cg-daily-chip' + (st.done ? ' is-done' : '') + '" href="' + safeHref + '" data-daily-slug="' + safeSlug + '" title="' + escapeHtml(titleTip) + '">' +
                    '<span class="cg-daily-chip-icon">' + renderIconHtml(entry.game, 'cg-daily-chip-fav') + '</span>' +
                    '<span class="cg-daily-chip-name">' + safeName + '</span>' +
                    '<span class="cg-daily-status" aria-hidden="true">' +
                        '<i class="fa-solid ' + (st.done ? 'fa-check' : 'fa-arrow-right') + '"></i>' +
                    '</span>' +
                '</a>'
            );
        }).join('');

        mount.innerHTML =
            '<div class="cg-hf-card cg-daily-strip' + (collapsed ? ' is-collapsed' : '') + '">' +
                '<div class="cg-hf-header">' +
                    '<div class="cg-hf-title-group">' +
                        '<h2 class="cg-hf-title"><i class="fa-solid fa-calendar-check"></i> Daily Checklist</h2>' +
                        '<span class="cg-hf-pill' + (allDone ? ' is-done' : ' is-accent') + '">' +
                            info.doneCount + ' / ' + info.total + ' Done Today' +
                        '</span>' +
                    '</div>' +
                    '<div class="cg-daily-meta">' +
                        '<span class="cg-hf-pill is-streak"><i class="fa-solid fa-fire"></i> ' + streak.count + ' Day Streak</span>' +
                        '<span class="cg-hf-pill">Best: ' + streak.best + '</span>' +
                        '<button type="button" class="cg-hf-btn cg-hf-toggle" data-daily-collapse="1" ' +
                            'aria-expanded="' + (collapsed ? 'false' : 'true') + '" ' +
                            'aria-controls="cg-daily-body" ' +
                            'aria-label="' + (collapsed ? 'Show Daily Checklist' : 'Hide Daily Checklist') + '" ' +
                            'title="' + (collapsed ? 'Show Daily Checklist' : 'Hide Daily Checklist') + '">' +
                            toggleInnerHtml(collapsed) +
                        '</button>' +
                    '</div>' +
                '</div>' +
                '<div class="cg-hf-progress" role="progressbar" aria-valuenow="' + info.doneCount + '" aria-valuemin="0" aria-valuemax="' + info.total + '">' +
                    '<div class="cg-hf-progress-fill' + (allDone ? ' is-done' : '') + '" style="width:' + pct + '%"></div>' +
                '</div>' +
                '<div class="cg-daily-body" id="cg-daily-body">' +
                    '<div class="cg-daily-row">' + chipsHtml + '</div>' +
                '</div>' +
            '</div>';

        var collapseBtn = mount.querySelector('[data-daily-collapse]');
        if (collapseBtn) {
            collapseBtn.addEventListener('click', function () {
                var strip = mount.querySelector('.cg-daily-strip');
                if (!strip) return;
                var nextCollapsed = !strip.classList.contains('is-collapsed');
                strip.classList.toggle('is-collapsed', nextCollapsed);
                collapseBtn.setAttribute('aria-expanded', nextCollapsed ? 'false' : 'true');
                collapseBtn.setAttribute('aria-label', nextCollapsed ? 'Show Daily Checklist' : 'Hide Daily Checklist');
                collapseBtn.title = nextCollapsed ? 'Show Daily Checklist' : 'Hide Daily Checklist';
                collapseBtn.innerHTML = toggleInnerHtml(nextCollapsed);
                lsSet(DAILY_COLLAPSED_KEY, nextCollapsed ? '1' : '0');
                safeSfx('click');
            });
        }

        mount.querySelectorAll('.cg-daily-chip').forEach(function (link) {
            link.addEventListener('click', function () {
                var href = link.getAttribute('href');
                if (hub && typeof hub.recordPlay === 'function') {
                    hub.recordPlay(href);
                }
            });
        });
    }

    /* ============================================================
       2. SMART RECOMMENDATIONS
       ============================================================ */
    var STARTER_SLUGS = ['wordle', 'snake', 'solartrivia', 'flappybird', 'chess', 'blockudoku'];
    var CAT_LABELS = {
        word: 'Word & Trivia',
        dle: 'Character -dle',
        geography: 'Geography & Space',
        arcade: 'Classic Arcade',
        retro: 'Retro',
        action: 'Action & Driving',
        puzzle: 'Puzzle & Sandbox',
        board: 'Board & Tabletop',
        cards: 'Card',
        strategy: 'Strategy',
        multiplayer: 'Multiplayer'
    };
    var recShuffleSeed = 0;

    function seededHash(str) {
        var h = 2166136261;
        for (var i = 0; i < str.length; i++) {
            h ^= str.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return h >>> 0;
    }

    function mulberry32(seed) {
        var a = seed >>> 0;
        return function () {
            a |= 0;
            a = (a + 0x6D2B79F5) | 0;
            var t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    function buildRecommendations() {
        var hub = getHub();
        if (!hub || !Array.isArray(hub.GAMES) || hub.GAMES.length === 0) return [];

        var favs = typeof hub.getFavorites === 'function' ? hub.getFavorites() : [];
        if (!Array.isArray(favs)) favs = [];
        var recent = typeof hub.getRecent === 'function' ? hub.getRecent() : [];
        if (!Array.isArray(recent)) recent = [];
        var playsMap = (typeof hub.getJSON === 'function' && hub.KEYS && hub.KEYS.PLAYS)
            ? hub.getJSON(hub.KEYS.PLAYS, {})
            : {};
        if (!playsMap || typeof playsMap !== 'object' || Array.isArray(playsMap)) playsMap = {};

        var totalPlaySessions = 0;
        var playKeys = Object.keys(playsMap || {});
        for (var pk = 0; pk < playKeys.length; pk++) {
            totalPlaySessions += safeInt(playsMap[playKeys[pk]]);
        }

        var hasHistory = favs.length > 0 || recent.length > 0 || totalPlaySessions > 0;
        var targetCount = 6;

        // New user starter picks
        if (!hasHistory) {
            var starters = [];
            var used = {};
            for (var si = 0; si < STARTER_SLUGS.length; si++) {
                var sg = findGameBySlug(STARTER_SLUGS[si]);
                if (sg) {
                    starters.push({ game: sg, reason: 'Starter pick', wildcard: false });
                    used[hub.normalizePath(sg.href)] = true;
                }
            }
            if (recShuffleSeed > 0 && starters.length > 1) {
                var rngS = mulberry32(seededHash('starter:' + recShuffleSeed));
                for (var j = starters.length - 1; j > 0; j--) {
                    var sw = Math.floor(rngS() * (j + 1));
                    var tmp = starters[j]; starters[j] = starters[sw]; starters[sw] = tmp;
                }
            }
            return starters.slice(0, targetCount);
        }

        // Compute weighted category affinity: favorites (3x), recent (2x), play counts (1x)
        var catWeight = {};
        var favCatWeight = {};
        var seenCat = {};

        function addWeight(href, weight, isFav) {
            var g = typeof hub.findGame === 'function' ? hub.findGame(href) : null;
            if (!g || !Array.isArray(g.categories)) return;
            for (var ci = 0; ci < g.categories.length; ci++) {
                var c = g.categories[ci];
                catWeight[c] = (catWeight[c] || 0) + weight;
                if (isFav) favCatWeight[c] = (favCatWeight[c] || 0) + weight;
                if (weight > 0) seenCat[c] = true;
            }
        }

        favs.forEach(function (href) { addWeight(href, 3, true); });
        recent.forEach(function (href) { addWeight(href, 2, false); });
        playKeys.forEach(function (href) {
            var cnt = safeInt(playsMap[href]);
            if (cnt > 0) addWeight(href, cnt, false);
        });

        var favSet = {};
        favs.forEach(function (h) { favSet[h] = true; });

        var rng = mulberry32(seededHash('recs:' + recShuffleSeed + ':' + totalPlaySessions + ':' + favs.length));

        // Build candidate list (prefer unplayed or <= 1 play)
        var primaryPool = [];
        var wildcardPool = [];
        var allCatsSet = {};

        for (var gi = 0; gi < hub.GAMES.length; gi++) {
            var game = hub.GAMES[gi];
            var normHref = hub.normalizePath(game.href);
            var plays = typeof hub.getPlayCount === 'function' ? hub.getPlayCount(game.href) : 0;
            var cats = Array.isArray(game.categories) ? game.categories : [];
            cats.forEach(function (c) { allCatsSet[c] = true; });

            if (plays > 1 || favSet[normHref]) continue;

            var score = 0;
            var bestCat = '';
            var bestCatScore = -1;
            var favContribution = 0;
            var nonFavContribution = 0;
            var isUnexplored = true;

            for (var k = 0; k < cats.length; k++) {
                var cat = cats[k];
                var w = catWeight[cat] || 0;
                if (seenCat[cat]) isUnexplored = false;
                if (cat === 'multiplayer') continue; // avoid letting multiplayer dominate every pick
                score += w;
                if (w > bestCatScore) { bestCatScore = w; bestCat = cat; }
                favContribution += (favCatWeight[cat] || 0);
                nonFavContribution += Math.max(0, w - (favCatWeight[cat] || 0));
            }

            // Include multiplayer weight softly if no other category matched
            if (score === 0 && cats.indexOf('multiplayer') !== -1 && catWeight.multiplayer) {
                score = catWeight.multiplayer * 0.5;
                bestCat = 'multiplayer';
            }

            // Bonus for brand-new games
            var unplayedBonus = plays === 0 ? 1.5 : 0;
            var jitter = rng() * (recShuffleSeed > 0 ? 4.5 : 1.2);

            if (isUnexplored) {
                wildcardPool.push({ game: game, score: unplayedBonus + jitter });
            } else if (score > 0) {
                var reason;
                if (favContribution > 0 && favContribution >= nonFavContribution * 0.65) {
                    reason = 'Matches your Favorites';
                } else {
                    reason = 'Because you play ' + (CAT_LABELS[bestCat] || 'Games' ) + ' Games';
                }
                primaryPool.push({ game: game, score: score + unplayedBonus + jitter, reason: reason });
            } else {
                wildcardPool.push({ game: game, score: unplayedBonus + jitter });
            }
        }

        primaryPool.sort(function (a, b) { return b.score - a.score; });
        wildcardPool.sort(function (a, b) { return b.score - a.score; });

        var picked = [];
        var pickedHrefs = {};

        function pushPick(item, reason, wildcard) {
            if (!item || !item.game) return false;
            var h = hub.normalizePath(item.game.href);
            if (pickedHrefs[h]) return false;
            pickedHrefs[h] = true;
            picked.push({ game: item.game, reason: reason, wildcard: Boolean(wildcard) });
            return true;
        }

        // Aim for 4 primary + 2 wildcard (or 5 + 1 if wildcard pool is small)
        var maxPrimary = wildcardPool.length >= 2 ? 4 : (wildcardPool.length === 1 ? 5 : targetCount);
        for (var pi = 0; pi < primaryPool.length && picked.length < maxPrimary; pi++) {
            pushPick(primaryPool[pi], primaryPool[pi].reason, false);
        }

        for (var wi = 0; wi < wildcardPool.length && picked.length < targetCount; wi++) {
            pushPick(wildcardPool[wi], 'Try a new genre', true);
        }

        // Backfill from remaining primary or any unpicked game if user played almost everything
        for (var bi = 0; bi < primaryPool.length && picked.length < targetCount; bi++) {
            pushPick(primaryPool[bi], primaryPool[bi].reason, false);
        }
        if (picked.length < targetCount) {
            var extras = hub.GAMES.slice();
            for (var ei = extras.length - 1; ei > 0; ei--) {
                var er = Math.floor(rng() * (ei + 1));
                var et = extras[ei]; extras[ei] = extras[er]; extras[er] = et;
            }
            for (var xi = 0; xi < extras.length && picked.length < targetCount; xi++) {
                pushPick({ game: extras[xi] }, 'Worth a replay', false);
            }
        }

        return picked;
    }

    function renderSmartRecommendations() {
        var mount = document.getElementById('smart-recs-mount');
        if (!mount) return;
        var hub = getHub();
        if (!hub || typeof hub.buildTile !== 'function') return;

        var picks = buildRecommendations();
        if (!picks.length) {
            mount.innerHTML = '';
            return;
        }

        mount.innerHTML =
            '<section class="shelf cg-recs-shelf">' +
                '<div class="shelf-head">' +
                    '<i class="fa-solid fa-wand-magic-sparkles"></i>' +
                    'Recommended for You' +
                    '<span class="shelf-count">' + picks.length + '</span>' +
                    '<div class="shelf-nav">' +
                        '<button type="button" class="cg-recs-shuffle" data-recs-shuffle="1" title="Shuffle recommendations">' +
                            '<i class="fa-solid fa-shuffle"></i> Shuffle' +
                        '</button>' +
                        '<button type="button" class="shelf-nav-btn" data-dir="-1" title="Scroll back" aria-label="Scroll back">' +
                            '<i class="fa-solid fa-chevron-left"></i>' +
                        '</button>' +
                        '<button type="button" class="shelf-nav-btn" data-dir="1" title="Scroll forward" aria-label="Scroll forward">' +
                            '<i class="fa-solid fa-chevron-right"></i>' +
                        '</button>' +
                    '</div>' +
                '</div>' +
                '<div class="shelf-track"></div>' +
            '</section>';

        var track = mount.querySelector('.shelf-track');
        picks.forEach(function (pick, idx) {
            var tile = hub.buildTile(pick.game);
            tile.style.setProperty('--rec-i', String(idx));
            var reasonPill = document.createElement('span');
            reasonPill.className = 'cg-rec-reason' + (pick.wildcard ? ' is-wildcard' : '');
            reasonPill.textContent = pick.reason;
            tile.appendChild(reasonPill);
            if (typeof hub.registerCardHandlers === 'function') {
                hub.registerCardHandlers(tile);
            }
            track.appendChild(tile);
        });

        if (typeof hub.updateCardMeta === 'function') {
            hub.updateCardMeta();
        }

        mount.querySelectorAll('.shelf-nav-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var dir = Number(btn.dataset.dir) || 1;
                track.scrollBy({ left: dir * track.clientWidth * 0.8, behavior: hasReducedMotion() ? 'auto' : 'smooth' });
            });
        });

        var shuffleBtn = mount.querySelector('[data-recs-shuffle]');
        if (shuffleBtn) {
            shuffleBtn.addEventListener('click', function () {
                recShuffleSeed++;
                safeSfx('random');
                renderSmartRecommendations();
            });
        }
    }

    /* ============================================================
       3. CROSS-GAME ACHIEVEMENTS
       ============================================================ */
    var ACH_KEY = 'cg_achievements_v1';
    var CUSTOMIZED_KEY = 'cg_studio_customized';
    var achFilter = 'all';

    function readAchState() {
        var raw = readJSON(ACH_KEY, null);
        if (!raw || typeof raw !== 'object' || Array.isArray(raw) || !raw.unlocked || typeof raw.unlocked !== 'object' || Array.isArray(raw.unlocked)) {
            return { unlocked: {} };
        }
        var clean = {};
        var keys = Object.keys(raw.unlocked);
        for (var i = 0; i < keys.length; i++) {
            var k = keys[i];
            if (!isDangerousKey(k) && raw.unlocked[k]) {
                clean[k] = raw.unlocked[k];
            }
        }
        return { unlocked: clean };
    }

    function saveAchState(state) {
        writeJSON(ACH_KEY, { unlocked: state.unlocked });
    }

    function getPlaysMap() {
        var hub = getHub();
        var map = (hub && typeof hub.getJSON === 'function' && hub.KEYS && hub.KEYS.PLAYS)
            ? hub.getJSON(hub.KEYS.PLAYS, {})
            : readJSON('play_counts', {});
        return (map && typeof map === 'object' && !Array.isArray(map)) ? map : {};
    }

    function getTotalSessions() {
        var plays = getPlaysMap();
        var keys = Object.keys(plays);
        var total = 0;
        for (var i = 0; i < keys.length; i++) total += safeInt(plays[keys[i]]);
        return total;
    }

    function getPlayedUniqueGames() {
        var hub = getHub();
        var plays = getPlaysMap();
        var out = [];
        var seen = {};
        Object.keys(plays).forEach(function (href) {
            if (safeInt(plays[href]) <= 0) return;
            var norm = hub && typeof hub.normalizePath === 'function' ? hub.normalizePath(href) : href;
            if (seen[norm]) return;
            seen[norm] = true;
            var g = hub && typeof hub.findGame === 'function' ? hub.findGame(norm) : null;
            if (g) out.push(g);
        });
        return out;
    }

    function countUniqueCategoriesPlayed() {
        var games = getPlayedUniqueGames();
        var cats = {};
        games.forEach(function (g) {
            (g.categories || []).forEach(function (c) {
                if (c !== 'multiplayer') cats[c] = true;
            });
        });
        return Object.keys(cats).length;
    }

    function countUniquePlayedInCategory(cat) {
        var games = getPlayedUniqueGames();
        var count = 0;
        games.forEach(function (g) {
            if (Array.isArray(g.categories) && g.categories.indexOf(cat) !== -1) count++;
        });
        return count;
    }

    function getTotalRawScore() {
        var hub = getHub();
        if (!hub || !Array.isArray(hub.SCORE_KEYS) || typeof hub.readScore !== 'function') return 0;
        var sum = 0;
        for (var i = 0; i < hub.SCORE_KEYS.length; i++) {
            sum += hub.readScore(hub.SCORE_KEYS[i]);
        }
        return sum;
    }

    function hasStrategyWin() {
        var hub = getHub();
        var read = (hub && typeof hub.readScore === 'function') ? hub.readScore : function (k) { return safeInt(lsGet(k)); };
        return (
            read('tictactoe_wins') > 0 ||
            read('checkers_wins') > 0 ||
            read('chess_wins') > 0 ||
            read('blackjack_wins') > 0 ||
            read('poker_wins') > 0 ||
            read('battleship_wins') > 0 ||
            read('uno_wins') > 0
        );
    }

    function hasCompletedAnyGauntlet() {
        var raw = readJSON(GAUNTLET_KEY, null);
        if (!raw || typeof raw !== 'object') return false;
        if (raw.completedAt) return true;
        if (Array.isArray(raw.stages) && raw.stages.length === 3 && raw.stages.every(function (s) { return s && s.completed; })) {
            return true;
        }
        if (Array.isArray(raw.history) && raw.history.some(function (h) { return h && h.completedAt; })) {
            return true;
        }
        return false;
    }

    function hasCustomizedTheme() {
        var hub = getHub();
        var pKey = (hub && hub.KEYS && hub.KEYS.PERSONAL) ? hub.KEYS.PERSONAL : 'cg_personal';
        return Boolean(lsGet(CUSTOMIZED_KEY) === '1' || lsGet(pKey));
    }

    var ACHIEVEMENTS = [
        {
            id: 'first_steps',
            title: 'First Steps',
            desc: 'Play your first game.',
            icon: 'fa-shoe-prints',
            xp: 25,
            progress: function () {
                var c = Math.min(1, getTotalSessions());
                return { current: c, target: 1, done: c >= 1, label: c + ' / 1' };
            }
        },
        {
            id: 'arcade_regular',
            title: 'Arcade Regular',
            desc: 'Play 10 total sessions.',
            icon: 'fa-gamepad',
            xp: 50,
            progress: function () {
                var c = getTotalSessions();
                return { current: Math.min(c, 10), target: 10, done: c >= 10, label: Math.min(c, 10) + ' / 10' };
            }
        },
        {
            id: 'dedicated_gamer',
            title: 'Dedicated Gamer',
            desc: 'Play 50 total sessions.',
            icon: 'fa-trophy',
            xp: 120,
            progress: function () {
                var c = getTotalSessions();
                return { current: Math.min(c, 50), target: 50, done: c >= 50, label: Math.min(c, 50) + ' / 50' };
            }
        },
        {
            id: 'genre_explorer',
            title: 'Genre Explorer',
            desc: 'Play games from 4+ categories.',
            icon: 'fa-compass',
            xp: 60,
            progress: function () {
                var c = countUniqueCategoriesPlayed();
                return { current: Math.min(c, 4), target: 4, done: c >= 4, label: Math.min(c, 4) + ' / 4 genres' };
            }
        },
        {
            id: 'curator',
            title: 'Curator',
            desc: 'Favorite 5 games.',
            icon: 'fa-star',
            xp: 40,
            progress: function () {
                var hub = getHub();
                var c = hub && typeof hub.getFavorites === 'function' ? hub.getFavorites().length : 0;
                return { current: Math.min(c, 5), target: 5, done: c >= 5, label: Math.min(c, 5) + ' / 5' };
            }
        },
        {
            id: 'wordsmith',
            title: 'Wordsmith',
            desc: 'Play 3 different word/daily games.',
            icon: 'fa-spell-check',
            xp: 50,
            progress: function () {
                var c = countUniquePlayedInCategory('word');
                return { current: Math.min(c, 3), target: 3, done: c >= 3, label: Math.min(c, 3) + ' / 3 games' };
            }
        },
        {
            id: 'retro_revival',
            title: 'Retro Revival',
            desc: 'Play 3 different retro games.',
            icon: 'fa-compact-disc',
            xp: 50,
            progress: function () {
                var c = countUniquePlayedInCategory('retro');
                return { current: Math.min(c, 3), target: 3, done: c >= 3, label: Math.min(c, 3) + ' / 3 games' };
            }
        },
        {
            id: 'tactician',
            title: 'Tactician',
            desc: 'Win a strategy game or play 3 strategy games.',
            icon: 'fa-chess-knight',
            xp: 60,
            progress: function () {
                var won = hasStrategyWin();
                var played = countUniquePlayedInCategory('strategy');
                var done = won || played >= 3;
                return {
                    current: done ? 3 : Math.min(played, 3),
                    target: 3,
                    done: done,
                    label: won ? 'Strategy won!' : (Math.min(played, 3) + ' / 3 games')
                };
            }
        },
        {
            id: 'daily_hat_trick',
            title: 'Daily Hat-Trick',
            desc: 'Complete 3 dailies in one day.',
            icon: 'fa-calendar-check',
            xp: 80,
            progress: function () {
                var c = getDailyStatusMap().doneCount;
                return { current: Math.min(c, 3), target: 3, done: c >= 3, label: Math.min(c, 3) + ' / 3 today' };
            }
        },
        {
            id: 'streak_keeper',
            title: 'Streak Keeper',
            desc: 'Reach a 3-day daily streak.',
            icon: 'fa-fire',
            xp: 100,
            progress: function () {
                var st = readDailyStreakState();
                var best = Math.max(st.count, st.best);
                return { current: Math.min(best, 3), target: 3, done: best >= 3, label: Math.min(best, 3) + ' / 3 days' };
            }
        },
        {
            id: 'high_roller',
            title: 'High Roller',
            desc: 'Reach 500+ total raw score across Hall of Fame games.',
            icon: 'fa-dice',
            xp: 75,
            progress: function () {
                var c = getTotalRawScore();
                return { current: Math.min(c, 500), target: 500, done: c >= 500, label: formatNumber(Math.min(c, 500)) + ' / 500' };
            }
        },
        {
            id: 'hof_legend',
            title: 'Hall of Fame Legend',
            desc: 'Reach 2,500+ total raw score across Hall of Fame games.',
            icon: 'fa-crown',
            xp: 150,
            progress: function () {
                var c = getTotalRawScore();
                return { current: Math.min(c, 2500), target: 2500, done: c >= 2500, label: formatNumber(Math.min(c, 2500)) + ' / 2,500' };
            }
        },
        {
            id: 'gauntlet_challenger',
            title: 'Gauntlet Challenger',
            desc: 'Complete a Weekly Arcade Gauntlet.',
            icon: 'fa-shield-halved',
            xp: 120,
            progress: function () {
                var done = hasCompletedAnyGauntlet();
                return { current: done ? 1 : 0, target: 1, done: done, label: done ? '1 / 1' : '0 / 1' };
            }
        },
        {
            id: 'customizer',
            title: 'Customizer',
            desc: 'Save a custom theme in Personalization Studio.',
            icon: 'fa-palette',
            xp: 30,
            progress: function () {
                var done = hasCustomizedTheme();
                return { current: done ? 1 : 0, target: 1, done: done, label: done ? 'Saved' : '0 / 1' };
            }
        },
        {
            id: 'crate_digger',
            title: 'Crate Digger',
            desc: 'Unlock 3 soundtracks in the Site-Wide Jukebox.',
            icon: 'fa-record-vinyl',
            xp: 50,
            progress: function () {
                var v = readJSON('cg_music_vault_v1', null);
                var unlockedObj = (v && v.unlocked && typeof v.unlocked === 'object' && !Array.isArray(v.unlocked)) ? v.unlocked : null;
                var c = unlockedObj ? Object.keys(unlockedObj).filter(function (k) { return Boolean(unlockedObj[k]); }).length : 0;
                return { current: Math.min(c, 3), target: 3, done: c >= 3, label: Math.min(c, 3) + ' / 3 tracks' };
            }
        },
        {
            id: 'vinyl_audiophile',
            title: 'Vinyl Audiophile',
            desc: 'Unlock all 10 game soundtracks in the Jukebox.',
            icon: 'fa-music',
            xp: 150,
            progress: function () {
                var v = readJSON('cg_music_vault_v1', null);
                var unlockedObj = (v && v.unlocked && typeof v.unlocked === 'object' && !Array.isArray(v.unlocked)) ? v.unlocked : null;
                var c = unlockedObj ? Object.keys(unlockedObj).filter(function (k) { return Boolean(unlockedObj[k]); }).length : 0;
                return { current: Math.min(c, 10), target: 10, done: c >= 10, label: Math.min(c, 10) + ' / 10 tracks' };
            }
        }
    ];

    function computeBonusXP() {
        var state = readAchState();
        var bonus = 0;
        for (var i = 0; i < ACHIEVEMENTS.length; i++) {
            var ach = ACHIEVEMENTS[i];
            if (Object.prototype.hasOwnProperty.call(state.unlocked, ach.id) && state.unlocked[ach.id]) {
                bonus += ach.xp;
            }
        }
        return bonus;
    }

    function evaluateAchievements(notify) {
        var state = readAchState();
        var newlyUnlocked = [];
        var now = Date.now();

        for (var i = 0; i < ACHIEVEMENTS.length; i++) {
            var ach = ACHIEVEMENTS[i];
            if (state.unlocked[ach.id]) continue;
            var prog = ach.progress();
            if (prog && prog.done) {
                state.unlocked[ach.id] = now;
                newlyUnlocked.push(ach);
            }
        }

        if (newlyUnlocked.length > 0) {
            saveAchState(state);
            var hub = getHub();
            if (hub && typeof hub.updateXPCard === 'function') {
                hub.updateXPCard();
            }
            if (notify) {
                if (newlyUnlocked.length <= 2) {
                    newlyUnlocked.forEach(function (ach) {
                        safeNotify('Achievement Unlocked: ' + ach.title + ' (+' + ach.xp + ' XP)', ach.icon);
                    });
                } else {
                    var totalNewXP = newlyUnlocked.reduce(function (s, a) { return s + a.xp; }, 0);
                    safeNotify(newlyUnlocked.length + ' Achievements Unlocked (+' + totalNewXP + ' XP)', 'fa-trophy');
                }
                safeSfx('xp');
            }
        }

        renderAchievements();
        return newlyUnlocked;
    }

    function renderAchievements() {
        var mount = document.getElementById('profile-achievements-mount');
        if (!mount) return;

        var state = readAchState();
        var unlockedCount = 0;
        var bonusXP = 0;
        var items = ACHIEVEMENTS.map(function (ach) {
            var unlockedAt = state.unlocked[ach.id] || 0;
            var prog = ach.progress();
            var isUnlocked = Boolean(unlockedAt);
            if (isUnlocked) {
                unlockedCount++;
                bonusXP += ach.xp;
            }
            return { ach: ach, unlockedAt: unlockedAt, isUnlocked: isUnlocked, prog: prog };
        });

        var filtered = items.filter(function (it) {
            if (achFilter === 'unlocked') return it.isUnlocked;
            if (achFilter === 'locked') return !it.isUnlocked;
            return true;
        });

        var pct = Math.round((unlockedCount / ACHIEVEMENTS.length) * 100);
        var cardsHtml = filtered.length === 0
            ? '<div class="cg-ach-empty">No achievements in this filter yet.</div>'
            : filtered.map(function (it) {
                var a = it.ach;
                var barPct = it.isUnlocked ? 100 : Math.min(100, Math.round(((it.prog.current || 0) / Math.max(1, it.prog.target || 1)) * 100));
                var rightMeta = it.isUnlocked
                    ? ('Unlocked ' + escapeHtml(formatDateShort(it.unlockedAt)))
                    : escapeHtml(it.prog.label);
                return (
                    '<article class="cg-ach-card' + (it.isUnlocked ? ' is-unlocked' : ' is-locked') + '">' +
                        '<div class="cg-ach-card-top">' +
                            '<div class="cg-ach-icon"><i class="fa-solid ' + escapeHtml(a.icon) + '"></i></div>' +
                            '<div class="cg-ach-info">' +
                                '<div class="cg-ach-title-row">' +
                                    '<span class="cg-ach-title">' + escapeHtml(a.title) + '</span>' +
                                    '<span class="cg-ach-xp">+' + a.xp + ' XP</span>' +
                                '</div>' +
                                '<p class="cg-ach-desc">' + escapeHtml(a.desc) + '</p>' +
                            '</div>' +
                        '</div>' +
                        '<div class="cg-ach-bar"><div class="cg-ach-bar-fill" style="width:' + barPct + '%"></div></div>' +
                        '<div class="cg-ach-foot">' +
                            '<span>' + (it.isUnlocked ? '<i class="fa-solid fa-check"></i> Complete' : 'In Progress') + '</span>' +
                            '<span>' + rightMeta + '</span>' +
                        '</div>' +
                    '</article>'
                );
            }).join('');

        mount.innerHTML =
            '<section class="cg-ach-section" aria-label="Achievements">' +
                '<div class="cg-hf-header">' +
                    '<div>' +
                        '<h3 class="cg-hf-title"><i class="fa-solid fa-award"></i> Achievements</h3>' +
                        '<div class="cg-ach-summary">' + unlockedCount + ' / ' + ACHIEVEMENTS.length + ' Unlocked · +' + formatNumber(bonusXP) + ' Bonus XP</div>' +
                    '</div>' +
                '</div>' +
                '<div class="cg-hf-progress" role="progressbar" aria-valuenow="' + unlockedCount + '" aria-valuemin="0" aria-valuemax="' + ACHIEVEMENTS.length + '">' +
                    '<div class="cg-hf-progress-fill' + (unlockedCount === ACHIEVEMENTS.length ? ' is-done' : '') + '" style="width:' + pct + '%"></div>' +
                '</div>' +
                '<div class="cg-ach-tabs" role="tablist" aria-label="Filter achievements">' +
                    '<button type="button" class="cg-ach-tab' + (achFilter === 'all' ? ' active' : '') + '" data-ach-filter="all" role="tab" aria-selected="' + (achFilter === 'all') + '">All</button>' +
                    '<button type="button" class="cg-ach-tab' + (achFilter === 'unlocked' ? ' active' : '') + '" data-ach-filter="unlocked" role="tab" aria-selected="' + (achFilter === 'unlocked') + '">Unlocked (' + unlockedCount + ')</button>' +
                    '<button type="button" class="cg-ach-tab' + (achFilter === 'locked' ? ' active' : '') + '" data-ach-filter="locked" role="tab" aria-selected="' + (achFilter === 'locked') + '">Locked (' + (ACHIEVEMENTS.length - unlockedCount) + ')</button>' +
                '</div>' +
                '<div class="cg-ach-grid">' + cardsHtml + '</div>' +
            '</section>';

        mount.querySelectorAll('[data-ach-filter]').forEach(function (tab) {
            tab.addEventListener('click', function () {
                achFilter = tab.getAttribute('data-ach-filter') || 'all';
                safeSfx('click');
                renderAchievements();
            });
        });

        // Keep modal level display in sync with bonus XP
        var levelEl = document.getElementById('profile-player-level');
        var hub = getHub();
        if (levelEl && hub && typeof hub.xpLevel === 'function' && typeof hub.xpPct === 'function') {
            levelEl.textContent = 'LVL ' + hub.xpLevel() + ' · ' + Math.round(hub.xpPct() * 100) + '% to next level';
        }
    }

    /* ============================================================
       4. PROFILE EXPORT / IMPORT SAVE
       ============================================================ */
    var SYNC_EXACT_KEYS = {
        selected_theme: true,
        sfx_muted: true,
        dev_banner_dismissed: true,
        cookie_consent: true,
        cg_volume: true,
        cg_personal: true,
        recently_played: true,
        favorite_games: true,
        play_counts: true
    };

    var SYNC_PREFIXES = [
        'cg_', 'game_', 'atelier_', 'wordle_', 'riddler_', 'flagguessr_', 'earthdle_',
        'earthtrivia_', 'solartrivia_', 'panoguessr_', 'loldle_', 'deadlockdle_',
        'overwatchdle_', 'warframedle_', 'linkage_', 'factorbluff_',
        'wuthering_', 'wutherdle_', 'zenlessdle_', 'genshindle_', 'starraildle_',
        'endfieldle_', 'silverpalacedle_', 'songless_', 'boxoffice_', 'imdb_rumble_',
        'orbital_', 'orbitalion_', 'orbitallion_', 'orbitallaunch_', 'orbitalslingshot_', 'typingrush_', 'gauntlet_', 'videogames_',
        'boggle_', 'flappy_', 'dino_', 'snake_', 'blockpuzzler_', 'blockudoku_',
        'pong_', 'highway_', 'parking_', 'poker_', 'blackjack_', 'chess_',
        'checkers_', 'tictactoe_', 'solitaire_', 'minesweeper_', 'darts_',
        'pacman_', 'asteroids_', 'invaders_', 'spaceinvaders_', 'jetfighter_',
        'tankbattle_', 'battleship_', 'airhockey_', 'uno_',
        'pool_', 'elementalsandbox_'
    ];

    function getDynamicExactKeys() {
        var set = Object.assign({}, SYNC_EXACT_KEYS);
        var hub = getHub();
        if (hub) {
            if (Array.isArray(hub.SCORE_KEYS)) {
                hub.SCORE_KEYS.forEach(function (k) { if (k) set[k] = true; });
            }
            if (Array.isArray(hub.LEADERBOARD_CONFIG)) {
                hub.LEADERBOARD_CONFIG.forEach(function (g) { if (g && g.key) set[g.key] = true; });
            }
            if (hub.KEYS && typeof hub.KEYS === 'object') {
                Object.keys(hub.KEYS).forEach(function (name) {
                    var k = hub.KEYS[name];
                    if (typeof k === 'string' && k) set[k] = true;
                });
            }
        }
        return set;
    }

    function isSyncKey(key, exactSet) {
        if (!key || typeof key !== 'string' || isDangerousKey(key)) return false;
        if (exactSet && exactSet[key]) return true;
        for (var i = 0; i < SYNC_PREFIXES.length; i++) {
            if (key.indexOf(SYNC_PREFIXES[i]) === 0) return true;
        }
        if (/(highscore|leaderboard|best_score|best_streak|best_alt|best_chips|_wins)$/i.test(key)) {
            return true;
        }
        return false;
    }

    function collectSyncData() {
        var exact = getDynamicExactKeys();
        var keys = lsKeys();
        var data = {};
        var count = 0;
        keys.sort();
        for (var i = 0; i < keys.length; i++) {
            var k = keys[i];
            if (!isSyncKey(k, exact)) continue;
            var val = lsGet(k);
            if (val !== null) {
                data[k] = val;
                count++;
            }
        }
        return {
            payload: {
                app: 'chromium-games',
                version: 1,
                exportedAt: new Date().toISOString(),
                keys: data
            },
            count: count
        };
    }

    function utf8ToBase64(str) {
        if (typeof TextEncoder !== 'undefined') {
            var bytes = new TextEncoder().encode(str);
            var bin = '';
            for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
            return window.btoa(bin);
        }
        return window.btoa(unescape(encodeURIComponent(str)));
    }

    function base64ToUtf8(b64) {
        var bin = window.atob(b64);
        if (typeof TextDecoder !== 'undefined') {
            var bytes = new Uint8Array(bin.length);
            for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            return new TextDecoder().decode(bytes);
        }
        return decodeURIComponent(escape(bin));
    }

    function sanitizeImportedObject(rawObj) {
        if (!rawObj || typeof rawObj !== 'object' || Array.isArray(rawObj)) {
            throw new Error('Save data must be a JSON object.');
        }
        var source = (rawObj.keys && typeof rawObj.keys === 'object' && !Array.isArray(rawObj.keys))
            ? rawObj.keys
            : rawObj;
        var clean = {};
        var names = Object.keys(source);
        var count = 0;
        var MAX_IMPORT_KEYS = 500;
        var MAX_VALUE_LEN = 204800;
        for (var i = 0; i < names.length && count < MAX_IMPORT_KEYS; i++) {
            var k = names[i];
            if (!k || isDangerousKey(k)) continue;
            if (!Object.prototype.hasOwnProperty.call(source, k)) continue;
            if (!/^[a-z0-9_.:-]{1,120}$/i.test(k)) continue;
            var v = source[k];
            if (v === null || v === undefined) continue;
            var serialized = '';
            if (typeof v === 'string') {
                serialized = v;
            } else if (typeof v === 'number' || typeof v === 'boolean') {
                serialized = String(v);
            } else {
                try {
                    serialized = JSON.stringify(v);
                } catch (_) {
                    continue;
                }
            }
            if (serialized.length > MAX_VALUE_LEN) continue;
            clean[k] = serialized;
            count++;
        }
        if (count === 0) throw new Error('No valid save keys found in backup.');
        return { clean: clean, count: count };
    }

    function parseSyncInput(inputText) {
        var text = String(inputText || '').trim();
        if (!text) throw new Error('Paste a CG1: sync code or JSON backup first.');
        var jsonStr = text;
        if (text.indexOf('CG1:') === 0) {
            var b64 = text.slice(4).replace(/\s+/g, '');
            if (!b64) throw new Error('Sync code is empty.');
            try {
                jsonStr = base64ToUtf8(b64);
            } catch (_) {
                throw new Error('Sync code is corrupted or invalid base64.');
            }
        }
        var parsed;
        try {
            parsed = JSON.parse(jsonStr);
        } catch (_) {
            throw new Error('Save data is not valid JSON.');
        }
        return sanitizeImportedObject(parsed);
    }

    function applyImportedSave(clean, count, statusEl) {
        var ok = window.confirm('Import ' + count + ' saved keys into this browser? Existing keys with the same names will be overwritten.');
        if (!ok) {
            if (statusEl) { statusEl.className = 'cg-sync-status'; statusEl.textContent = 'Import cancelled.'; }
            return;
        }
        var restored = 0;
        var names = Object.keys(clean);
        for (var i = 0; i < names.length; i++) {
            var k = names[i];
            if (isDangerousKey(k)) continue;
            if (lsSet(k, clean[k])) restored++;
        }

        var hub = getHub();
        if (hub && typeof hub.refreshAll === 'function') {
            try { hub.refreshAll(); } catch (_) { /* ignore */ }
        }
        refreshAllHubFeatures(true);
        if (statusEl) {
            statusEl.className = 'cg-sync-status is-ok';
            statusEl.textContent = 'Imported ' + restored + ' keys successfully.';
        }
        safeNotify('Save imported (' + restored + ' keys)', 'fa-cloud-arrow-down');
        safeSfx('xp');
    }

    function copyTextToClipboard(text) {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return false; });
        }
        return Promise.resolve(false);
    }

    function renderProfileSync() {
        var mount = document.getElementById('profile-sync-mount');
        if (!mount) return;
        var count = collectSyncData().count;

        mount.innerHTML =
            '<section class="cg-sync-section" aria-label="Save Export and Import">' +
                '<div class="cg-hf-header">' +
                    '<h3 class="cg-hf-title"><i class="fa-solid fa-floppy-disk"></i> Save &amp; Sync Backup</h3>' +
                    '<span class="cg-hf-pill">' + count + ' Keys Tracked</span>' +
                '</div>' +
                '<p class="cg-sync-desc">Back up your scores, favorites, streaks, achievements, themes, and daily game progress to move between browsers or devices.</p>' +
                '<div class="cg-sync-actions">' +
                    '<button type="button" class="cg-hf-btn is-primary" data-sync-copy="1"><i class="fa-solid fa-copy"></i> Copy Sync Code</button>' +
                    '<button type="button" class="cg-hf-btn" data-sync-download="1"><i class="fa-solid fa-download"></i> Download Backup (.json)</button>' +
                    '<button type="button" class="cg-hf-btn" data-sync-load-file="1"><i class="fa-solid fa-upload"></i> Load .json File</button>' +
                    '<input type="file" class="cg-sync-file-input" data-sync-file="1" accept=".json,application/json">' +
                '</div>' +
                '<textarea class="cg-sync-textarea" data-sync-input="1" placeholder="Paste a CG1:... sync code or raw JSON backup here..."></textarea>' +
                '<div class="cg-sync-actions" style="margin-top:0.5rem;margin-bottom:0">' +
                    '<button type="button" class="cg-hf-btn" data-sync-import="1"><i class="fa-solid fa-file-import"></i> Import Code</button>' +
                '</div>' +
                '<div class="cg-sync-status" data-sync-status="1" aria-live="polite"></div>' +
            '</section>';

        var textarea = mount.querySelector('[data-sync-input]');
        var statusEl = mount.querySelector('[data-sync-status]');
        var fileInput = mount.querySelector('[data-sync-file]');

        function setStatus(msg, kind) {
            if (!statusEl) return;
            statusEl.className = 'cg-sync-status' + (kind === 'ok' ? ' is-ok' : (kind === 'err' ? ' is-err' : ''));
            statusEl.textContent = msg;
        }

        mount.querySelector('[data-sync-copy]').addEventListener('click', function () {
            try {
                var exp = collectSyncData();
                var code = 'CG1:' + utf8ToBase64(JSON.stringify(exp.payload));
                textarea.value = code;
                copyTextToClipboard(code).then(function (ok) {
                    if (!ok) {
                        textarea.focus();
                        textarea.select();
                        try { document.execCommand('copy'); ok = true; } catch (_) { ok = false; }
                    }
                    setStatus('Generated sync code (' + exp.count + ' keys)' + (ok ? ' and copied to clipboard.' : '. Select and copy the text above.'), 'ok');
                    safeNotify(ok ? 'Sync code copied to clipboard' : 'Sync code ready to copy', 'fa-copy');
                    safeSfx('click');
                });
            } catch (err) {
                setStatus('Could not export save: ' + (err && err.message ? err.message : 'unknown error'), 'err');
            }
        });

        mount.querySelector('[data-sync-download]').addEventListener('click', function () {
            try {
                var exp = collectSyncData();
                var blob = new Blob([JSON.stringify(exp.payload, null, 2)], { type: 'application/json' });
                var url = URL.createObjectURL(blob);
                var a = document.createElement('a');
                a.href = url;
                a.download = 'chromium-games-save-' + getLocalDateStr() + '.json';
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
                setStatus('Downloaded backup (' + exp.count + ' keys).', 'ok');
                safeNotify('Backup downloaded', 'fa-download');
                safeSfx('click');
            } catch (err) {
                setStatus('Download failed: ' + (err && err.message ? err.message : 'unknown error'), 'err');
            }
        });

        mount.querySelector('[data-sync-import]').addEventListener('click', function () {
            try {
                var res = parseSyncInput(textarea.value);
                applyImportedSave(res.clean, res.count, statusEl);
            } catch (err) {
                setStatus(err && err.message ? err.message : 'Invalid save code.', 'err');
            }
        });

        mount.querySelector('[data-sync-load-file]').addEventListener('click', function () {
            fileInput.value = '';
            fileInput.click();
        });

        fileInput.addEventListener('change', function () {
            var file = fileInput.files && fileInput.files[0];
            if (!file) return;
            var reader = new FileReader();
            reader.onload = function () {
                try {
                    var content = String(reader.result || '');
                    var res = parseSyncInput(content);
                    applyImportedSave(res.clean, res.count, statusEl);
                } catch (err) {
                    setStatus(err && err.message ? err.message : 'Could not read backup file.', 'err');
                }
            };
            reader.onerror = function () {
                setStatus('Failed to read file.', 'err');
            };
            reader.readAsText(file);
        });
    }

    /* ============================================================
       5. WEEKLY ARCADE GAUNTLET
       ============================================================ */
    var GAUNTLET_KEY = 'cg_weekly_gauntlet_v1';
    var GAUNTLET_COLLAPSED_KEY = 'cg_gauntlet_collapsed';
    var GAUNTLET_POOLS = [
        { label: 'Arcade / Retro', slugs: ['snake', 'flappybird', 'dino', 'pacman', 'asteroids', 'spaceinvaders', 'pong', 'highway'] },
        { label: 'Word / Trivia / Skill', slugs: ['typingrush', 'earthtrivia', 'solartrivia', 'boxoffice', 'panoguessr', 'orbitalion', 'gauntlet'] },
        { label: 'Puzzle / Precision', slugs: ['blockpuzzler', 'blockudoku', 'parking', 'jetfighter', 'orbitalslingshot'] }
    ];
    var gauntletCountdownTimer = 0;

    function getISOWeekId(date) {
        var d = date ? new Date(date.getTime()) : new Date();
        var utc = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
        var dayNum = utc.getUTCDay() || 7;
        utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
        var yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
        var weekNo = Math.ceil((((utc - yearStart) / 86400000) + 1) / 7);
        return utc.getUTCFullYear() + '-W' + pad2(weekNo);
    }

    function getNextMondayCountdownText(nowDate) {
        var now = nowDate || new Date();
        var next = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
        var day = next.getDay(); // 0=Sun, 1=Mon
        var daysAhead = day === 0 ? 1 : (8 - day);
        next.setDate(next.getDate() + daysAhead);
        var diffMs = Math.max(0, next.getTime() - now.getTime());
        var totalMins = Math.floor(diffMs / 60000);
        var d = Math.floor(totalMins / (60 * 24));
        var h = Math.floor((totalMins % (60 * 24)) / 60);
        var m = totalMins % 60;
        return d + 'd ' + h + 'h ' + m + 'm';
    }

    function findLeaderboardEntryBySlug(slug) {
        var hub = getHub();
        if (!hub || !Array.isArray(hub.LEADERBOARD_CONFIG)) return null;
        var target = String(slug || '').toLowerCase();
        var aliases = target === 'orbitalion' ? ['orbitalion', 'orbitallion'] : [target];
        for (var i = 0; i < hub.LEADERBOARD_CONFIG.length; i++) {
            var entry = hub.LEADERBOARD_CONFIG[i];
            if (entry && aliases.indexOf(safeSlugFromHref(entry.href)) !== -1) return entry;
        }
        return null;
    }

    function buildWeekStages(weekId) {
        var rng = mulberry32(seededHash('gauntlet:' + weekId));
        var stages = [];
        for (var i = 0; i < GAUNTLET_POOLS.length; i++) {
            var pool = GAUNTLET_POOLS[i].slugs;
            var pickedSlug = pool[Math.floor(rng() * pool.length)];
            var lb = findLeaderboardEntryBySlug(pickedSlug);
            var game = findGameBySlug(pickedSlug);
            stages.push({
                href: (game && game.href) || (lb && lb.href) || ('games/' + pickedSlug + '.html'),
                slug: pickedSlug,
                name: (lb && lb.name) || (game && game.name) || pickedSlug,
                key: (lb && lb.key) || (pickedSlug + '_highscore'),
                baseline: 0,
                bestDelta: 0,
                score: 0,
                completed: false,
                startedAt: 0
            });
        }
        return stages;
    }

    function loadAndReconcileGauntlet() {
        var hub = getHub();
        var weekId = getISOWeekId();
        var raw = readJSON(GAUNTLET_KEY, null);
        var state = (raw && typeof raw === 'object') ? raw : null;
        var history = (state && Array.isArray(state.history))
            ? state.history.filter(function (h) { return h && typeof h === 'object'; }).slice(0, 16)
            : [];
        var dirty = false;
        var stagesInvalid = !state || state.weekId !== weekId || !Array.isArray(state.stages) || state.stages.length !== 3 ||
            state.stages.some(function (s) { return !s || typeof s !== 'object' || typeof s.slug !== 'string' || typeof s.href !== 'string'; });

        if (stagesInvalid) {
            // Archive prior week if it had any progress
            if (state && state.weekId && Array.isArray(state.stages) && state.stages.some(function (s) { return s && s.completed; })) {
                history = history.filter(function (h) { return h && h.weekId !== state.weekId; });
                history.unshift({
                    weekId: String(state.weekId),
                    totalScore: safeInt(state.totalScore),
                    stages: state.stages.filter(function (s) { return s && typeof s === 'object'; }).map(function (s) {
                        return { slug: String(s.slug || ''), name: String(s.name || ''), score: safeInt(s.score), bestDelta: safeInt(s.bestDelta), completed: Boolean(s.completed) };
                    }),
                    completedAt: state.completedAt || null
                });
                history = history.slice(0, 12);
            }
            state = {
                weekId: weekId,
                stages: buildWeekStages(weekId),
                totalScore: 0,
                completedAt: null,
                history: history
            };
            dirty = true;
        }

        // Reconcile any updated high scores from localStorage after launching a stage
        var readScore = (hub && typeof hub.readScore === 'function')
            ? hub.readScore
            : function (k) { return safeInt(lsGet(k)); };

        var allDone = true;
        var total = 0;

        for (var i = 0; i < state.stages.length; i++) {
            var st = state.stages[i];
            if (!st) continue;
            var curScore = readScore(st.key);
            var baseline = safeInt(st.baseline);
            if (st.startedAt && curScore > baseline) {
                var delta = curScore - baseline;
                if (delta > safeInt(st.bestDelta)) { st.bestDelta = delta; dirty = true; }
                if (curScore > safeInt(st.score)) { st.score = curScore; dirty = true; }
                if (!st.completed) { st.completed = true; dirty = true; }
            }
            if (st.completed) {
                // Also reflect PB improvements written externally
                if (curScore > safeInt(st.score) && st.startedAt) {
                    st.score = curScore;
                    if (curScore > baseline) st.bestDelta = Math.max(safeInt(st.bestDelta), curScore - baseline);
                    dirty = true;
                }
            } else {
                allDone = false;
            }
            total += safeInt(st.score);
        }

        if (state.totalScore !== total) {
            state.totalScore = total;
            dirty = true;
        }

        var justCompleted = false;
        if (allDone && !state.completedAt) {
            state.completedAt = Date.now();
            justCompleted = true;
            dirty = true;
        }
        if (allDone && state.completedAt) {
            var existingHist = (state.history || []).find(function (h) { return h && h.weekId === state.weekId; });
            if (!existingHist || safeInt(existingHist.totalScore) !== state.totalScore) {
                state.history = (state.history || []).filter(function (h) { return h && h.weekId !== state.weekId; });
                state.history.unshift({
                    weekId: state.weekId,
                    totalScore: state.totalScore,
                    stages: state.stages.map(function (s) {
                        return { slug: s.slug, name: s.name, score: safeInt(s.score), bestDelta: safeInt(s.bestDelta), completed: Boolean(s.completed) };
                    }),
                    completedAt: state.completedAt
                });
                state.history = state.history.slice(0, 12);
                dirty = true;
            }
        }

        if (dirty) {
            writeJSON(GAUNTLET_KEY, state);
        }

        if (justCompleted) {
            safeNotify('Weekly Gauntlet Complete! Total: ' + formatNumber(state.totalScore), 'fa-shield-halved');
            safeSfx('xp');
            evaluateAchievements(true);
        }

        return state;
    }

    function launchGauntletStage(stageIndex) {
        var hub = getHub();
        var state = loadAndReconcileGauntlet();
        var st = state.stages[stageIndex];
        if (!st) return;

        var readScore = (hub && typeof hub.readScore === 'function')
            ? hub.readScore
            : function (k) { return safeInt(lsGet(k)); };

        st.baseline = readScore(st.key);
        st.startedAt = Date.now();
        writeJSON(GAUNTLET_KEY, state);

        if (hub && typeof hub.recordPlay === 'function') {
            hub.recordPlay(st.href);
        }

        var url = st.href + '?gauntlet=1&stage=' + stageIndex + '&week=' + encodeURIComponent(state.weekId);
        window.location.href = url;
    }

    function manuallyCompleteGauntletStage(stageIndex, enteredScore) {
        var state = loadAndReconcileGauntlet();
        var st = state.stages[stageIndex];
        if (!st) return;

        var numeric = Math.max(0, safeInt(enteredScore));
        st.score = Math.max(safeInt(st.score), numeric);
        st.bestDelta = Math.max(safeInt(st.bestDelta), numeric > safeInt(st.baseline) ? (numeric - safeInt(st.baseline)) : numeric);
        st.completed = true;
        st.startedAt = st.startedAt || Date.now();

        writeJSON(GAUNTLET_KEY, state);
        safeNotify('Stage ' + (stageIndex + 1) + ' logged (' + formatNumber(st.score) + ' pts)', 'fa-check');
        safeSfx('xp');

        loadAndReconcileGauntlet();
        renderWeeklyGauntlet();
        renderGauntletLeaderboard();
        evaluateAchievements(true);
    }

    function renderWeeklyGauntlet() {
        var mount = document.getElementById('weekly-gauntlet-mount');
        if (!mount) return;
        var hub = getHub();
        if (!hub || !Array.isArray(hub.GAMES)) return;

        var state = loadAndReconcileGauntlet();
        var nextIdx = state.stages.findIndex(function (s) { return !s.completed; });
        var allDone = nextIdx === -1;
        var doneCount = state.stages.filter(function (s) { return s.completed; }).length;
        var countdown = getNextMondayCountdownText();
        var collapsed = lsGet(GAUNTLET_COLLAPSED_KEY) === '1';

        var stagesHtml = state.stages.map(function (st, idx) {
            var game = findGameBySlug(st.slug);
            var isCompleted = Boolean(st.completed);
            var isNext = !isCompleted && idx === nextIdx;
            var isLocked = !isCompleted && !isNext;
            var statusLabel = isCompleted ? 'Completed' : (isNext ? 'Up Next' : 'Locked');
            var stateCls = isCompleted ? 'is-completed' : (isNext ? 'is-next' : 'is-locked');
            var poolLabel = (GAUNTLET_POOLS[idx] && GAUNTLET_POOLS[idx].label) || ('Stage ' + (idx + 1));

            var thumbInner = (game && game.preview)
                ? renderIconHtml(game, 'cg-g-favicon') + '<img class="cg-g-preview" src="' + escapeHtml(game.preview) + '" alt="" loading="lazy" decoding="async" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover" onerror="this.remove()">'
                : renderIconHtml(game || { icon: 'fa-gamepad' }, 'cg-g-favicon');

            var scoreText = isCompleted
                ? ('Score: <strong>' + formatNumber(st.score) + '</strong>' + (st.bestDelta > 0 ? (' (+' + formatNumber(st.bestDelta) + ' PB)') : ''))
                : 'Score: —';

            var actionBtn = isLocked
                ? '<button type="button" class="cg-hf-btn is-ghost" disabled><i class="fa-solid fa-lock"></i> Locked</button>'
                : ('<button type="button" class="cg-hf-btn' + (isNext ? ' is-primary' : ' is-ghost') + '" data-g-play="' + idx + '">' +
                    '<i class="fa-solid fa-play"></i> ' + (isCompleted ? 'Replay' : 'Play Stage') +
                   '</button>');

            var logBtn = isLocked
                ? ''
                : ('<button type="button" class="cg-hf-btn is-ghost" data-g-toggle-log="' + idx + '" title="Log score or mark done">' +
                    '<i class="fa-solid fa-pen-to-square"></i> ' + (isCompleted ? 'Update' : 'Log Score') +
                   '</button>');

            var logForm = isLocked
                ? ''
                : ('<div class="cg-g-log-form" data-g-log-form="' + idx + '">' +
                    '<input type="number" min="0" inputmode="numeric" class="cg-g-log-input" placeholder="Score" value="' + (st.score > 0 ? st.score : '') + '" data-g-log-input="' + idx + '">' +
                    '<button type="button" class="cg-hf-btn is-primary is-ghost" data-g-log-save="' + idx + '">Mark Done</button>' +
                   '</div>');

            return (
                '<article class="cg-g-stage ' + stateCls + '">' +
                    '<div class="cg-g-stage-head">' +
                        '<span class="cg-g-step-label">Stage ' + (idx + 1) + ' · ' + escapeHtml(poolLabel) + '</span>' +
                        '<span class="cg-g-status">' + escapeHtml(statusLabel) + '</span>' +
                    '</div>' +
                    '<div class="cg-g-game">' +
                        '<div class="cg-g-thumb">' + thumbInner + '</div>' +
                        '<div class="cg-g-game-meta">' +
                            '<div class="cg-g-name">' + escapeHtml(st.name) + '</div>' +
                            '<div class="cg-g-score">' + scoreText + '</div>' +
                        '</div>' +
                    '</div>' +
                    '<div class="cg-g-stage-actions">' + actionBtn + logBtn + '</div>' +
                    logForm +
                '</article>'
            );
        }).join('');

        var ctaBtn = allDone
            ? '<button type="button" class="cg-hf-btn" data-g-play="0"><i class="fa-solid fa-rotate-right"></i> Replay Gauntlet</button>'
            : '<button type="button" class="cg-hf-btn is-primary" data-g-play="' + nextIdx + '"><i class="fa-solid fa-play"></i> Play Next Stage (' + (nextIdx + 1) + '/3)</button>';

        mount.innerHTML =
            '<div class="cg-hf-card cg-gauntlet-card' + (collapsed ? ' is-collapsed' : '') + '">' +
                '<div class="cg-hf-header">' +
                    '<div class="cg-hf-title-group">' +
                        '<h2 class="cg-hf-title"><i class="fa-solid fa-shield-halved"></i> Weekly Arcade Gauntlet</h2>' +
                        '<span class="cg-hf-pill is-accent">' + escapeHtml(state.weekId) + '</span>' +
                        '<span class="cg-hf-pill' + (allDone ? ' is-done' : '') + '">' + (allDone ? '<i class="fa-solid fa-check"></i> Completed' : (doneCount + ' / 3 Done')) + '</span>' +
                    '</div>' +
                    '<div class="cg-gauntlet-meta">' +
                        '<span class="cg-hf-pill" data-g-countdown="1"><i class="fa-regular fa-clock"></i> Resets in ' + escapeHtml(countdown) + '</span>' +
                        '<button type="button" class="cg-hf-btn cg-hf-toggle cg-gauntlet-toggle" data-g-collapse="1" ' +
                            'aria-expanded="' + (collapsed ? 'false' : 'true') + '" ' +
                            'aria-controls="cg-gauntlet-body" ' +
                            'aria-label="' + (collapsed ? 'Show Weekly Arcade Gauntlet' : 'Hide Weekly Arcade Gauntlet') + '" ' +
                            'title="' + (collapsed ? 'Show Weekly Arcade Gauntlet' : 'Hide Weekly Arcade Gauntlet') + '">' +
                            toggleInnerHtml(collapsed) +
                        '</button>' +
                    '</div>' +
                '</div>' +
                '<div class="cg-gauntlet-body" id="cg-gauntlet-body">' +
                    '<div class="cg-gauntlet-stages">' + stagesHtml + '</div>' +
                    '<div class="cg-gauntlet-foot">' +
                        '<div class="cg-gauntlet-total">Combined Score: <strong>' + formatNumber(state.totalScore) + '</strong></div>' +
                        ctaBtn +
                    '</div>' +
                '</div>' +
            '</div>';

        var collapseBtn = mount.querySelector('[data-g-collapse]');
        if (collapseBtn) {
            collapseBtn.addEventListener('click', function () {
                var card = mount.querySelector('.cg-gauntlet-card');
                if (!card) return;
                var nextCollapsed = !card.classList.contains('is-collapsed');
                card.classList.toggle('is-collapsed', nextCollapsed);
                collapseBtn.setAttribute('aria-expanded', nextCollapsed ? 'false' : 'true');
                collapseBtn.setAttribute('aria-label', nextCollapsed ? 'Show Weekly Arcade Gauntlet' : 'Hide Weekly Arcade Gauntlet');
                collapseBtn.title = nextCollapsed ? 'Show Weekly Arcade Gauntlet' : 'Hide Weekly Arcade Gauntlet';
                collapseBtn.innerHTML = toggleInnerHtml(nextCollapsed);
                lsSet(GAUNTLET_COLLAPSED_KEY, nextCollapsed ? '1' : '0');
                safeSfx('click');
            });
        }

        mount.querySelectorAll('[data-g-play]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var idx = parseInt(btn.getAttribute('data-g-play'), 10);
                if (!isNaN(idx)) launchGauntletStage(idx);
            });
        });

        mount.querySelectorAll('[data-g-toggle-log]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var idx = btn.getAttribute('data-g-toggle-log');
                var form = mount.querySelector('[data-g-log-form="' + idx + '"]');
                if (!form) return;
                form.classList.toggle('is-open');
                if (form.classList.contains('is-open')) {
                    var input = form.querySelector('input');
                    if (input) input.focus();
                }
            });
        });

        mount.querySelectorAll('[data-g-log-save]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var idx = parseInt(btn.getAttribute('data-g-log-save'), 10);
                var input = mount.querySelector('[data-g-log-input="' + idx + '"]');
                manuallyCompleteGauntletStage(idx, input ? input.value : 0);
            });
        });

        mount.querySelectorAll('[data-g-log-input]').forEach(function (inp) {
            inp.addEventListener('keydown', function (e) {
                if (e.key !== 'Enter') return;
                var idx = parseInt(inp.getAttribute('data-g-log-input'), 10);
                manuallyCompleteGauntletStage(idx, inp.value);
            });
        });

        startGauntletCountdownTick();
    }

    function startGauntletCountdownTick() {
        if (gauntletCountdownTimer) return;
        gauntletCountdownTimer = window.setInterval(function () {
            var el = document.querySelector('[data-g-countdown]');
            if (!el) return;
            el.innerHTML = '<i class="fa-regular fa-clock"></i> Resets in ' + escapeHtml(getNextMondayCountdownText());
        }, 30000);
    }

    function renderGauntletLeaderboard() {
        var mount = document.getElementById('gauntlet-leaderboard-mount');
        if (!mount) return;
        var state = loadAndReconcileGauntlet();
        var doneCount = state.stages.filter(function (s) { return s.completed; }).length;

        var currentRows = state.stages.map(function (st, idx) {
            return (
                '<tr>' +
                    '<td><span class="rank-badge ' + (st.completed ? 'rank-1' : 'rank-n') + '">' + (idx + 1) + '</span></td>' +
                    '<td><strong>' + escapeHtml(st.name) + '</strong></td>' +
                    '<td>' + (st.completed ? 'Done' : 'Pending') + '</td>' +
                    '<td class="text-right score-val">' + formatNumber(st.score) + '</td>' +
                    '<td class="text-right">' + (st.bestDelta > 0 ? ('+' + formatNumber(st.bestDelta)) : '—') + '</td>' +
                '</tr>'
            );
        }).join('');

        var history = Array.isArray(state.history) ? state.history : [];
        var bestTotal = history.reduce(function (m, h) { return Math.max(m, safeInt(h && h.totalScore)); }, 0);

        var historyHtml = history.length === 0
            ? '<div class="cg-glb-empty">No past completed Gauntlet weeks yet. Finish all 3 stages to record your first run!</div>'
            : (
                '<table class="leaderboard-table">' +
                    '<thead><tr><th>Week</th><th>Stages</th><th>Status</th><th class="text-right">Total</th></tr></thead>' +
                    '<tbody>' +
                        history.map(function (h) {
                            var stDone = Array.isArray(h.stages) ? h.stages.filter(function (s) { return s && s.completed; }).length : 0;
                            var isBest = safeInt(h.totalScore) > 0 && safeInt(h.totalScore) === bestTotal;
                            return (
                                '<tr>' +
                                    '<td><strong>' + escapeHtml(h.weekId || '') + '</strong>' + (isBest ? ' <i class="fa-solid fa-trophy" style="color:var(--star-color)"></i>' : '') + '</td>' +
                                    '<td>' + stDone + ' / 3</td>' +
                                    '<td>' + (h.completedAt ? escapeHtml(formatDateShort(h.completedAt)) : 'Partial') + '</td>' +
                                    '<td class="text-right score-val">' + formatNumber(h.totalScore) + '</td>' +
                                '</tr>'
                            );
                        }).join('') +
                    '</tbody>' +
                '</table>'
            );

        mount.innerHTML =
            '<div class="cg-glb-summary">' +
                '<div><strong>Week ' + escapeHtml(state.weekId) + '</strong> · ' + doneCount + ' / 3 Stages</div>' +
                '<div class="score-val">' + formatNumber(state.totalScore) + ' pts</div>' +
            '</div>' +
            '<div class="cg-glb-heading">Current Week Breakdown</div>' +
            '<table class="leaderboard-table">' +
                '<thead><tr><th>#</th><th>Game</th><th>Status</th><th class="text-right">Score</th><th class="text-right">Delta</th></tr></thead>' +
                '<tbody>' + currentRows + '</tbody>' +
            '</table>' +
            '<div class="cg-glb-heading">Past Weeks History</div>' +
            historyHtml;
    }

    function scrollToGauntletIfHash() {
        if (window.location.hash !== '#gauntlet') return;
        var target = document.getElementById('weekly-gauntlet-mount');
        if (!target) return;
        try {
            target.scrollIntoView({ behavior: hasReducedMotion() ? 'auto' : 'smooth', block: 'center' });
        } catch (_) {
            target.scrollIntoView();
        }
    }

    /* ============================================================
       INITIALIZATION & EVENT WIRING
       ============================================================ */
    function refreshAllHubFeatures(notifyAch) {
        renderDailyChecklist();
        renderWeeklyGauntlet();
        renderSmartRecommendations();
        evaluateAchievements(Boolean(notifyAch));
        renderProfileSync();
        renderGauntletLeaderboard();
    }

    function boot() {
        var hub = getHub();
        if (!hub) return;

        // Override bonus XP hook so XP ring reflects unlocked achievements
        hub.getBonusXP = computeBonusXP;

        refreshAllHubFeatures(true);
        if (typeof hub.updateXPCard === 'function') {
            hub.updateXPCard();
        }

        // React immediately when a game is launched from the hub
        window.addEventListener('cg-hub-record-play', function () {
            renderDailyChecklist();
            renderSmartRecommendations();
            evaluateAchievements(true);
        });

        // React immediately when Personalization Studio saves
        window.addEventListener('cg-studio-saved', function () {
            lsSet(CUSTOMIZED_KEY, '1');
            evaluateAchievements(true);
        });

        // React immediately when a Jukebox soundtrack is unlocked
        window.addEventListener('cg-music-unlock', function () {
            evaluateAchievements(true);
        });

        // Re-evaluate when player modal opens (live progress bars + updated sync count)
        var playerCardBtn = document.getElementById('player-card');
        if (playerCardBtn) {
            playerCardBtn.addEventListener('click', function () {
                evaluateAchievements(false);
                renderProfileSync();
            });
        }

        // Refresh gauntlet leaderboard when leaderboard modal opens
        var lbBtn = document.getElementById('open-leaderboard-btn');
        if (lbBtn) {
            lbBtn.addEventListener('click', function () {
                renderGauntletLeaderboard();
            });
        }

        // Re-evaluate Curator achievement immediately when any favorite star is toggled
        document.addEventListener('click', function (e) {
            if (e.target && e.target.closest && e.target.closest('.fav-star')) {
                setTimeout(function () { evaluateAchievements(true); }, 0);
            }
        });

        // Reconcile on cross-tab storage changes, tab focus, and window return/bfcache restore
        window.addEventListener('storage', function () {
            refreshAllHubFeatures(true);
        });
        window.addEventListener('focus', function () {
            renderDailyChecklist();
            evaluateAchievements(true);
        });
        document.addEventListener('visibilitychange', function () {
            if (document.visibilityState === 'visible') {
                renderDailyChecklist();
                evaluateAchievements(true);
            }
        });
        window.addEventListener('pageshow', function (e) {
            if (e && e.persisted) refreshAllHubFeatures(true);
        });
        window.addEventListener('hashchange', scrollToGauntletIfHash);
        if (window.location.hash === '#gauntlet') {
            setTimeout(scrollToGauntletIfHash, 120);
        }

        // Expose lightweight debug/integration handle
        window.CG_HUB_FEATURES = {
            refreshAll: refreshAllHubFeatures,
            evaluateAchievements: evaluateAchievements,
            renderDailyChecklist: renderDailyChecklist,
            renderSmartRecommendations: renderSmartRecommendations,
            renderWeeklyGauntlet: renderWeeklyGauntlet,
            renderGauntletLeaderboard: renderGauntletLeaderboard,
            renderProfileSync: renderProfileSync,
            getISOWeekId: getISOWeekId
        };
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }
})(window, document);
