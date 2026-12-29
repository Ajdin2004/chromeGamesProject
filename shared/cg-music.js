/* ============================================================
   CHROMIUM GAMES · SITE-WIDE JUKEBOX & SEAMLESS MUSIC ENGINE
   shared/cg-music.js
   - Manages all 10 -dle game soundtracks with producer credits
   - Play-to-unlock progression + Mastery badges + Mystery Vinyl Crates
     + 5s Needle-Drop previews + Hidden Groove Easter egg
   - Seamless cross-page playback across index.html & all 50 games
   - Track-switch prompt when entering a game with a different track
   - Integrates with AtelierMedia.initMusic & existing voiceline ducking
   ============================================================ */
(function (window, document) {
    'use strict';

    if (window.CGMusic && window.CGMusic.__initialized) return;

    var VAULT_KEY = 'cg_music_vault_v1';
    var STATE_KEY = 'cg_music_state_v1';
    var MAX_AUDIO_VOL = 0.12;
    var DEFAULT_VOL = 0.25;
    var FADE_IN_MS = 180;
    var MAX_RESUME_DRIFT_SEC = 3.5;

    /* ---------- Asset Root Path Resolution ---------- */
    function getRootPrefix() {
        try {
            if (document.currentScript) {
                var curSrc = document.currentScript.getAttribute('src') || '';
                var curIdx = curSrc.toLowerCase().indexOf('shared/cg-music.js');
                if (curIdx >= 0) return curSrc.slice(0, curIdx);
            }
        } catch (_) { /* ignore */ }
        try {
            var scripts = document.getElementsByTagName('script');
            for (var i = scripts.length - 1; i >= 0; i--) {
                var src = scripts[i].getAttribute('src') || '';
                if (/cg-music\.js(\?.*)?$/i.test(src)) {
                    var idx = src.toLowerCase().indexOf('shared/cg-music.js');
                    if (idx >= 0) return src.slice(0, idx);
                }
            }
        } catch (_) { /* ignore */ }
        try {
            var p = window.location.pathname || '';
            if (/\/(games|wordGames)\//i.test(p)) return '../';
        } catch (_) { /* ignore */ }
        return '';
    }

    var ROOT_PREFIX = getRootPrefix();

    function assetUrl(rel) {
        if (!rel) return '';
        if (/^https?:\/\//i.test(rel)) return rel;
        return ROOT_PREFIX + rel.replace(/^\/+/, '');
    }

    function getCurrentSlug() {
        try {
            var p = (window.location.pathname || '').split('?')[0].split('#')[0];
            var base = p.split('/').pop() || '';
            if (!base || base.toLowerCase() === 'index.html') return 'index';
            return base.replace(/\.html$/i, '').toLowerCase();
        } catch (_) {
            return 'index';
        }
    }

    /* ---------- Ensure Companion Stylesheet Loaded ---------- */
    function ensureStylesheet() {
        if (!document.head) return;
        if (document.querySelector('link[href*="cg-music.css"]')) return;
        var link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = assetUrl('shared/cg-music.css');
        document.head.appendChild(link);
    }
    ensureStylesheet();

    /* ---------- Soundtrack Catalog & Producer Credits ---------- */
    var TRACKS = [
        {
            id: 'loldle',
            game: 'Loldle',
            franchise: 'League of Legends',
            title: 'League of Legends Soundtrack',
            producer: 'Riot Games Music',
            credit: 'Music © Riot Games · League of Legends OST',
            file: 'music/loltrack.mp3',
            href: 'wordGames/loldle.html',
            preview: 'assets/previews/loldle.jpg',
            statsKey: 'loldle_stats',
            endlessKey: 'loldle_endless_stats',
            savePrefixes: ['loldle_ddragon_save_', 'loldle_save_', 'loldle_daily_'],
            color: '#c89b3c'
        },
        {
            id: 'deadlockdle',
            game: 'Deadlockdle',
            franchise: 'Deadlock',
            title: 'Main Menu Theme',
            producer: 'Valve · Dead Air',
            credit: 'Deadlock Soundtrack · Valve / Dead Air',
            file: 'music/deadlockdle.mp3',
            href: 'wordGames/deadlockdle.html',
            preview: 'assets/previews/deadlockdle.jpg',
            statsKey: 'deadlockdle_stats',
            endlessKey: 'deadlockdle_endless_stats',
            savePrefixes: ['deadlockdle_save_', 'deadlockdle_daily_'],
            color: '#e07a3f'
        },
        {
            id: 'overwatchdle',
            game: 'Overwatchdle',
            franchise: 'Overwatch 2',
            title: 'A New Era',
            producer: 'Blizzard Entertainment · Overwatch Music Team',
            credit: 'Overwatch 2 Original Soundtrack · Blizzard Entertainment',
            file: 'music/overwatchdle.mp3',
            href: 'wordGames/overwatchdle.html',
            preview: 'assets/previews/overwatchdle.jpg',
            statsKey: 'overwatchdle_stats',
            endlessKey: 'overwatchdle_endless_stats',
            savePrefixes: ['overwatchdle_save_', 'overwatchdle_quote_save_'],
            color: '#f99e1a'
        },
        {
            id: 'warframedle',
            game: 'Warframedle',
            franchise: 'Warframe',
            title: 'We All Lift Together',
            producer: 'Keith Power · Digital Extremes',
            credit: 'Warframe Original Soundtrack · Keith Power / Digital Extremes',
            file: 'music/warframedle.mp3',
            href: 'wordGames/warframedle.html',
            preview: 'assets/previews/warframedle.jpg',
            statsKey: 'warframedle_stats',
            endlessKey: 'warframedle_endless_stats',
            savePrefixes: ['warframedle_save_', 'warframedle_ability_save_'],
            color: '#e0b84c'
        },
        {
            id: 'wuthering',
            game: 'Wutherdle',
            franchise: 'Wuthering Waves',
            title: "Moon's Voice Ends, Heart's Light Shines (Instrumental)",
            producer: 'Kuro Games · Wuthering Waves OST',
            credit: 'Simulacrum of the Heart OST · ℗ Kuro Games',
            file: 'music/wuwatrack.mp3',
            href: 'wordGames/wuthering.html',
            preview: 'assets/previews/wuthering.jpg',
            statsKey: 'wutherdle_stats',
            endlessKey: 'wutherdle_endless_stats',
            savePrefixes: ['wutherdle_save_', 'wuthering_save_', 'wutheringdle_save_'],
            color: '#00d4ff'
        },
        {
            id: 'genshindle',
            game: 'Genshindle',
            franchise: 'Genshin Impact',
            title: 'Lullaby of the New Moon (I): Somnias a Luna',
            producer: 'HOYO-MiX · HoYoverse',
            credit: 'Genshin Impact Luna I OST · HOYO-MiX / HoYoverse',
            file: 'music/genshintrack.mp3',
            href: 'wordGames/genshindle.html',
            preview: 'assets/previews/genshindle.jpg',
            statsKey: 'genshindle_stats',
            endlessKey: 'genshindle_endless_stats',
            savePrefixes: ['genshindle_save_', 'genshindle_daily_'],
            color: '#7c9cf5'
        },
        {
            id: 'starraildle',
            game: 'Starraildle',
            franchise: 'Honkai: Star Rail',
            title: 'Honkai: Star Rail Soundtrack',
            producer: 'HOYO-MiX · HoYoverse',
            credit: 'Honkai: Star Rail OST · HOYO-MiX / HoYoverse',
            file: 'music/starrailtrack.mp3',
            href: 'wordGames/starraildle.html',
            preview: 'assets/previews/starraildle.jpg',
            statsKey: 'starraildle_stats',
            endlessKey: 'starraildle_endless_stats',
            savePrefixes: ['starraildle_save_', 'starraildle_daily_'],
            color: '#d4af37'
        },
        {
            id: 'zenlessdle',
            game: 'Zenlessdle',
            franchise: 'Zenless Zone Zero',
            title: 'Zenless Zone Zero Soundtrack',
            producer: 'Sān-Z · HOYO-MiX · HoYoverse',
            credit: 'Zenless Zone Zero OST · Sān-Z / HOYO-MiX',
            file: 'music/zzztrack.mp3',
            href: 'wordGames/zenlessdle.html',
            preview: 'assets/previews/zenlessdle.jpg',
            statsKey: 'zenlessdle_stats',
            endlessKey: 'zenlessdle_endless_stats',
            savePrefixes: ['zenlessdle_save_', 'zenlessdle_daily_'],
            color: '#d8f62a'
        },
        {
            id: 'endfieldle',
            game: 'Endfieldle',
            franchise: 'Arknights: Endfield',
            title: 'Protocol Flow',
            producer: 'Hypergryph · GRYPHLINE · Metal Scar Radio',
            credit: 'Zeroth Directive OST Vol. 1 · ℗ GRYPHLINE',
            file: 'music/endfieldle.mp3',
            href: 'wordGames/endfieldle.html',
            preview: 'assets/previews/endfieldle.jpg',
            statsKey: 'endfieldle_stats',
            endlessKey: 'endfieldle_endless_stats',
            savePrefixes: ['endfieldle_save_', 'endfieldle_daily_'],
            color: '#f5c518'
        },
        {
            id: 'silverpalacedle',
            game: 'Silver Palacedle',
            franchise: 'Silver Palace',
            title: 'Detective Death Theme (Opening)',
            producer: 'Elementa · Silver Palace OST',
            credit: 'Silver Palace OST · Elementa',
            file: 'music/silverpalacedle.mp3',
            href: 'wordGames/silverpalacedle.html',
            preview: 'assets/previews/silverpalacedle.jpg',
            statsKey: 'silverpalacedle_stats',
            endlessKey: 'silverpalacedle_endless_stats',
            savePrefixes: ['silverpalacedle_save_', 'silverpalacedle_daily_'],
            color: '#a5b4fc'
        }
    ];

    var TRACK_BY_ID = {};
    for (var ti = 0; ti < TRACKS.length; ti++) {
        TRACK_BY_ID[TRACKS[ti].id] = TRACKS[ti];
    }

    function getTrack(id) {
        return id && TRACK_BY_ID[id] ? TRACK_BY_ID[id] : null;
    }

    /* ---------- Inline SVG Icons (Font-Awesome independent!) ---------- */
    var ICONS = {
        disc: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/></svg>',
        music: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
        play: '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><polygon points="6,4 20,12 6,20"/></svg>',
        pause: '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><rect x="5" y="4" width="5" height="16" rx="1"/><rect x="14" y="4" width="5" height="16" rx="1"/></svg>',
        prev: '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><rect x="4" y="5" width="3" height="14" rx="1"/><polygon points="20,5 9,12 20,19"/></svg>',
        next: '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><rect x="17" y="5" width="3" height="14" rx="1"/><polygon points="4,5 15,12 4,19"/></svg>',
        shuffle: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/></svg>',
        repeat: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>',
        vol: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>',
        volMute: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>',
        lock: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
        unlock: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>',
        crate: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><polyline points="3.29 7 12 12 20.71 7"/><line x1="12" y1="22" x2="12" y2="12"/></svg>',
        star: '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
        chevronDown: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>',
        chevronUp: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="18 15 12 9 6 15"/></svg>',
        close: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
        arrowRight: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>',
        headphones: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>',
        vault: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="12" cy="12" r="4"/><line x1="12" y1="8" x2="12" y2="12"/></svg>'
    };

    /* ---------- Storage Helpers ---------- */
    function readJSON(key, fallback) {
        try {
            var raw = window.localStorage.getItem(key);
            if (!raw) return fallback;
            var parsed = JSON.parse(raw);
            return parsed !== null && parsed !== undefined ? parsed : fallback;
        } catch (_) {
            return fallback;
        }
    }

    function writeJSON(key, val) {
        try {
            window.localStorage.setItem(key, JSON.stringify(val));
            return true;
        } catch (_) {
            return false;
        }
    }

    function clamp(v, min, max) {
        return Math.min(max, Math.max(min, v));
    }

    function escapeHtml(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function fmtTime(sec) {
        if (!isFinite(sec) || sec < 0) return '0:00';
        var m = Math.floor(sec / 60);
        var s = Math.floor(sec % 60);
        return m + ':' + (s < 10 ? '0' + s : String(s));
    }

    /* ---------- Vault & Unlock Progression ---------- */
    function readVault() {
        var v = readJSON(VAULT_KEY, null);
        if (!v || typeof v !== 'object' || Array.isArray(v)) {
            return { unlocked: {}, tokensSpent: 0, grooveBonus: 0 };
        }
        return {
            unlocked: (v.unlocked && typeof v.unlocked === 'object' && !Array.isArray(v.unlocked)) ? Object.assign({}, v.unlocked) : {},
            tokensSpent: Math.max(0, parseInt(v.tokensSpent, 10) || 0),
            grooveBonus: Math.max(0, parseInt(v.grooveBonus, 10) || 0)
        };
    }

    function saveVault(v) {
        writeJSON(VAULT_KEY, v);
    }

    function hasPlayedTrackGameInStorage(track) {
        if (!track) return false;
        try {
            // Check play_counts from index hub
            var plays = readJSON('play_counts', {});
            if (plays && typeof plays === 'object' && !Array.isArray(plays)) {
                if ((parseInt(plays[track.href], 10) || 0) > 0) return true;
                if ((parseInt(plays['/' + track.href], 10) || 0) > 0) return true;
            }
            // Check game's own stats
            if (track.statsKey) {
                var st = readJSON(track.statsKey, null);
                if (st && typeof st === 'object' && ((st.played || 0) > 0 || (st.won || 0) > 0)) return true;
            }
            if (track.endlessKey) {
                var es = readJSON(track.endlessKey, null);
                if (es && typeof es === 'object' && ((es.best || 0) > 0 || (es.streak || 0) > 0 || (es.played || 0) > 0)) return true;
            }
            // Check any daily save keys
            if (Array.isArray(track.savePrefixes)) {
                for (var i = 0; i < window.localStorage.length; i++) {
                    var k = window.localStorage.key(i);
                    if (!k) continue;
                    for (var p = 0; p < track.savePrefixes.length; p++) {
                        if (k.indexOf(track.savePrefixes[p]) === 0) return true;
                    }
                }
            }
        } catch (_) { /* ignore */ }
        return false;
    }

    function isTrackMastered(track) {
        if (!track) return false;
        try {
            if (track.statsKey) {
                var st = readJSON(track.statsKey, null);
                if (st && typeof st === 'object' && (parseInt(st.won, 10) || 0) > 0) return true;
            }
            if (track.endlessKey) {
                var es = readJSON(track.endlessKey, null);
                if (es && typeof es === 'object' && ((parseInt(es.best, 10) || 0) > 0 || (parseInt(es.streak, 10) || 0) > 0)) return true;
            }
        } catch (_) { /* ignore */ }
        return false;
    }

    // Sync retroactively for returning players (brand-new users have 0 unlocked!)
    // Skips `skipTrackId` so landing on a -dle page triggers its live unlock toast.
    function syncRetroactiveUnlocks(skipTrackId) {
        var v = readVault();
        var changed = false;
        for (var i = 0; i < TRACKS.length; i++) {
            var tr = TRACKS[i];
            if (skipTrackId && tr.id === skipTrackId) continue;
            if (!v.unlocked[tr.id] && hasPlayedTrackGameInStorage(tr)) {
                v.unlocked[tr.id] = { at: Date.now(), via: 'game' };
                changed = true;
            }
        }
        if (changed) saveVault(v);
        return v;
    }

    function getUniqueGamesPlayedCount() {
        var count = 0;
        try {
            var plays = readJSON('play_counts', {});
            if (plays && typeof plays === 'object' && !Array.isArray(plays)) {
                var keys = Object.keys(plays);
                for (var i = 0; i < keys.length; i++) {
                    if ((parseInt(plays[keys[i]], 10) || 0) > 0) count++;
                }
            }
        } catch (_) { /* ignore */ }
        return count;
    }

    function getDailyBestStreak() {
        var st = readJSON('cg_daily_streak', null);
        if (!st || typeof st !== 'object') return 0;
        return Math.max(parseInt(st.count, 10) || 0, parseInt(st.best, 10) || 0);
    }

    function getTokenInfo() {
        var v = readVault();
        var uniquePlayed = getUniqueGamesPlayedCount();
        var totalPoints = uniquePlayed + (v.grooveBonus || 0);
        var fromPlays = Math.floor(totalPoints / 3);
        var fromStreak = Math.floor(getDailyBestStreak() / 2);
        var earned = fromPlays + fromStreak;
        var available = Math.max(0, earned - (v.tokensSpent || 0));
        var progressMod = totalPoints % 3;
        return {
            uniquePlayed: uniquePlayed,
            earned: earned,
            spent: v.tokensSpent || 0,
            available: available,
            progress: progressMod,
            needed: 3,
            grooveFound: (v.grooveBonus || 0) > 0
        };
    }

    function getUnlockedTracks() {
        var v = readVault();
        var out = [];
        for (var i = 0; i < TRACKS.length; i++) {
            if (v.unlocked[TRACKS[i].id]) out.push(TRACKS[i]);
        }
        return out;
    }

    function getLockedTracks() {
        var v = readVault();
        var out = [];
        for (var i = 0; i < TRACKS.length; i++) {
            if (!v.unlocked[TRACKS[i].id]) out.push(TRACKS[i]);
        }
        return out;
    }

    function isUnlocked(trackId) {
        var v = readVault();
        return Boolean(v.unlocked && v.unlocked[trackId]);
    }

    function unlockTrack(trackId, via, silent) {
        var tr = getTrack(trackId);
        if (!tr) return false;
        var v = readVault();
        if (v.unlocked[trackId]) return false;
        v.unlocked[trackId] = { at: Date.now(), via: via || 'game' };
        saveVault(v);
        if (!silent) {
            showMusicToast(
                'Soundtrack Unlocked: ' + tr.title,
                tr.game + ' · ' + tr.producer + ' — Added to Hub Jukebox!'
            );
            playUiSfx('xp');
        }
        try {
            window.dispatchEvent(new CustomEvent('cg-music-unlock', { detail: { track: tr, via: via || 'game' } }));
        } catch (_) { /* ignore */ }
        refreshAllUI();
        return true;
    }

    /* ---------- Playback State Persistence ---------- */
    function readState() {
        var raw = readJSON(STATE_KEY, null);
        var def = {
            trackId: '',
            isPlaying: false,
            siteWide: true,
            currentTime: 0,
            savedAt: 0,
            volume: DEFAULT_VOL,
            muted: false,
            shuffle: false,
            repeat: 'all',
            dockCollapsed: false,
            userPaused: false,
            pausedForSongless: false
        };
        if (!raw || typeof raw !== 'object') return def;
        return {
            trackId: typeof raw.trackId === 'string' ? raw.trackId : '',
            isPlaying: Boolean(raw.isPlaying),
            siteWide: raw.siteWide === undefined ? true : Boolean(raw.siteWide),
            currentTime: (typeof raw.currentTime === 'number' && isFinite(raw.currentTime) && raw.currentTime >= 0) ? raw.currentTime : 0,
            savedAt: (typeof raw.savedAt === 'number' && isFinite(raw.savedAt)) ? raw.savedAt : 0,
            volume: (typeof raw.volume === 'number' && isFinite(raw.volume)) ? clamp(raw.volume, 0, 1) : DEFAULT_VOL,
            muted: Boolean(raw.muted),
            shuffle: Boolean(raw.shuffle),
            repeat: raw.repeat === 'one' ? 'one' : 'all',
            dockCollapsed: Boolean(raw.dockCollapsed),
            userPaused: Boolean(raw.userPaused),
            pausedForSongless: Boolean(raw.pausedForSongless)
        };
    }

    var state = readState();
    var currentSlug = getCurrentSlug();
    var isIndexPage = currentSlug === 'index';
    var isSonglessPage = currentSlug === 'songless';
    var pageTrack = getTrack(currentSlug);

    /* ---------- Single Managed Audio Element ---------- */
    var audioEl = null;
    var ownedAudio = false;
    var previewAudio = null;
    var previewTrackId = '';
    var previewTimer = null;
    var resumeAfterPreview = false;
    var fadeRaf = null;
    var duckFactor = 1;
    var autoplayBlocked = false;
    var unlockGestureBound = false;
    var playAttemptSeq = 0;
    var pendingSeekListener = null;
    var persistIntervalId = null;
    var gameAdapter = null; // Attached when a -dle page calls AtelierMedia.initMusic
    var activePromptTrackId = '';
    var modalFilter = 'all';
    var crateSpinning = false;
    var grooveTapCount = 0;
    var grooveTapTimer = null;
    var tabId = String(Date.now()) + '-' + Math.random().toString(36).slice(2, 8);
    var broadcastChan = null;

    try {
        if (typeof BroadcastChannel === 'function') {
            broadcastChan = new BroadcastChannel('cg_music_sync');
            broadcastChan.onmessage = function (ev) {
                var d = ev && ev.data;
                if (!d || d.tabId === tabId) return;
                if (d.type === 'playing' && audioEl && !audioEl.paused) {
                    audioEl.pause();
                    state.isPlaying = false;
                    refreshAllUI();
                }
            };
        }
    } catch (_) { broadcastChan = null; }

    function notifyOtherTabsPlaying() {
        if (!broadcastChan) return;
        try {
            broadcastChan.postMessage({ type: 'playing', tabId: tabId, trackId: state.trackId });
        } catch (_) { /* ignore */ }
    }

    function playUiSfx(cue) {
        try {
            if (window.CG && typeof window.CG.sfx === 'function') {
                window.CG.sfx(cue);
            } else if (window.CG_HUB && typeof window.CG_HUB.sfx === 'function') {
                window.CG_HUB.sfx(cue);
            }
        } catch (_) { /* ignore */ }
    }

    function showMusicToast(title, subtitle) {
        if (!document.body) return;
        var wrap = document.getElementById('cg-music-toast-wrap');
        if (!wrap) {
            wrap = document.createElement('div');
            wrap.id = 'cg-music-toast-wrap';
            wrap.className = 'cg-music-toast-wrap';
            wrap.setAttribute('aria-live', 'polite');
            document.body.appendChild(wrap);
        }
        while (wrap.children.length >= 2) {
            wrap.removeChild(wrap.firstChild);
        }
        var el = document.createElement('div');
        el.className = 'cg-music-toast';
        el.innerHTML =
            '<span style="color:var(--accent,#e4572e);display:inline-flex;flex-shrink:0">' + ICONS.disc + '</span>' +
            '<div><span>' + escapeHtml(title) + '</span>' +
            (subtitle ? '<span class="cg-music-toast-sub">' + escapeHtml(subtitle) + '</span>' : '') +
            '</div>';
        wrap.appendChild(el);
        setTimeout(function () {
            el.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
            el.style.opacity = '0';
            el.style.transform = 'translateX(24px)';
            setTimeout(function () {
                if (el.parentNode) el.parentNode.removeChild(el);
            }, 260);
        }, 3800);
    }

    function computeTargetVolume() {
        if (state.muted) return 0;
        var v = clamp(state.volume, 0, 1);
        return Math.pow(v, 1.35) * MAX_AUDIO_VOL * duckFactor;
    }

    function cancelFade() {
        if (fadeRaf) {
            cancelAnimationFrame(fadeRaf);
            fadeRaf = null;
        }
    }

    function applyVolumeImmediate() {
        if (!audioEl) return;
        cancelFade();
        audioEl.muted = state.muted;
        audioEl.volume = computeTargetVolume();
    }

    function fadeVolumeIn() {
        if (!audioEl) return;
        cancelFade();
        var target = computeTargetVolume();
        audioEl.muted = state.muted;
        if (target <= 0.001) {
            audioEl.volume = 0;
            return;
        }
        var start = performance.now ? performance.now() : Date.now();
        audioEl.volume = Math.min(0.01, target);
        function step(now) {
            if (!audioEl || audioEl.paused) {
                fadeRaf = null;
                return;
            }
            var t = clamp(((now || Date.now()) - start) / FADE_IN_MS, 0, 1);
            audioEl.volume = computeTargetVolume() * t;
            if (t < 1) {
                fadeRaf = requestAnimationFrame(step);
            } else {
                fadeRaf = null;
            }
        }
        fadeRaf = requestAnimationFrame(step);
    }

    function persistState(includeTime) {
        if (includeTime && audioEl && state.trackId) {
            var ct = audioEl.currentTime;
            if (typeof ct === 'number' && isFinite(ct) && ct >= 0) {
                state.currentTime = ct;
            }
            state.savedAt = Date.now();
        }
        writeJSON(STATE_KEY, state);
    }

    function ensureAudioElement(preferredEl) {
        if (preferredEl && preferredEl !== audioEl) {
            if (audioEl && ownedAudio) {
                try { audioEl.pause(); } catch (_) { /* ignore */ }
                if (audioEl.parentNode) audioEl.parentNode.removeChild(audioEl);
            }
            audioEl = preferredEl;
            ownedAudio = false;
            bindAudioEvents(audioEl);
            return audioEl;
        }
        if (audioEl) return audioEl;
        var existing = document.getElementById('bg-music');
        if (existing) {
            audioEl = existing;
            ownedAudio = false;
        } else {
            audioEl = document.createElement('audio');
            audioEl.id = 'cg-music-audio';
            audioEl.preload = 'auto';
            audioEl.style.display = 'none';
            if (document.body) document.body.appendChild(audioEl);
            ownedAudio = true;
        }
        bindAudioEvents(audioEl);
        return audioEl;
    }

    function safePlay(mediaEl, onReject) {
        if (!mediaEl || typeof mediaEl.play !== 'function') return;
        try {
            var p = mediaEl.play();
            if (p && typeof p.catch === 'function') {
                p.catch(function (err) {
                    if (typeof onReject === 'function') onReject(err);
                });
            }
        } catch (err) {
            if (typeof onReject === 'function') onReject(err);
        }
    }

    function startPersistInterval() {
        if (persistIntervalId) return;
        persistIntervalId = setInterval(function () {
            if (audioEl && !audioEl.paused && state.trackId) {
                persistState(true);
            } else {
                stopPersistInterval();
            }
        }, 450);
    }

    function stopPersistInterval() {
        if (persistIntervalId) {
            clearInterval(persistIntervalId);
            persistIntervalId = null;
        }
    }

    function bindAudioEvents(el) {
        if (!el || el.__cgMusicBound) return;
        el.__cgMusicBound = true;
        el.addEventListener('timeupdate', function () {
            if (!el.paused && state.trackId) {
                state.currentTime = el.currentTime || 0;
                state.savedAt = Date.now();
            }
            syncTimeUI();
        });
        el.addEventListener('loadedmetadata', function () {
            syncTimeUI();
        });
        el.addEventListener('ended', function () {
            stopPersistInterval();
            if (state.repeat === 'one') {
                el.currentTime = 0;
                safePlay(el);
                return;
            }
            var unlocked = getUnlockedTracks();
            if (unlocked.length <= 1) {
                el.currentTime = 0;
                safePlay(el);
                return;
            }
            playNextTrack();
        });
        el.addEventListener('play', function () {
            autoplayBlocked = false;
            state.isPlaying = true;
            state.userPaused = false;
            state.pausedForSongless = false;
            startPersistInterval();
            notifyOtherTabsPlaying();
            persistState(true);
            refreshAllUI();
        });
        el.addEventListener('pause', function () {
            stopPersistInterval();
            if (!el.ended) {
                persistState(true);
            }
            refreshAllUI();
        });
        el.addEventListener('error', function (ev) {
            stopPersistInterval();
            if (gameAdapter && typeof gameAdapter.onError === 'function') {
                try { gameAdapter.onError(ev); } catch (_) { /* ignore */ }
            }
        });
    }

    function loadTrackIntoAudio(track, seekSeconds) {
        var el = ensureAudioElement();
        if (pendingSeekListener) {
            el.removeEventListener('loadedmetadata', pendingSeekListener);
            pendingSeekListener = null;
        }
        var desiredSrc = assetUrl(track.file);
        var currentAttr = el.getAttribute('data-cg-track-id') || '';
        var needsLoad = currentAttr !== track.id;

        // Check if existing <source> inside #bg-music already matches this track
        if (needsLoad && !ownedAudio && !el.getAttribute('data-cg-track-id')) {
            var srcChild = el.querySelector('source');
            var existingSrc = (el.getAttribute('src') || (srcChild ? srcChild.getAttribute('src') : '') || '').toLowerCase();
            if (existingSrc && existingSrc.indexOf(track.file.split('/').pop().toLowerCase()) !== -1) {
                el.setAttribute('data-cg-track-id', track.id);
                needsLoad = false;
            }
        }

        el.loop = (state.repeat === 'one' || getUnlockedTracks().length <= 1);

        if (needsLoad) {
            // Clear <source> children so setting el.src always takes immediate effect
            var sources = el.querySelectorAll('source');
            for (var i = 0; i < sources.length; i++) {
                sources[i].parentNode.removeChild(sources[i]);
            }
            el.setAttribute('data-cg-track-id', track.id);
            el.src = desiredSrc;
            el.load();
        }

        if (typeof seekSeconds === 'number' && isFinite(seekSeconds) && seekSeconds > 0.05) {
            var expectedTrackId = track.id;
            var applySeek = function () {
                pendingSeekListener = null;
                if (el.getAttribute('data-cg-track-id') !== expectedTrackId) return;
                try {
                    var dur = el.duration;
                    var target = (isFinite(dur) && dur > 1) ? (seekSeconds % dur) : seekSeconds;
                    if (Math.abs((el.currentTime || 0) - target) > 0.35) {
                        el.currentTime = target;
                    }
                } catch (_) { /* ignore */ }
            };
            if (el.readyState >= 1) {
                applySeek();
            } else {
                pendingSeekListener = applySeek;
                el.addEventListener('loadedmetadata', applySeek, { once: true });
            }
        }
        return el;
    }

    function bindUnlockOnFirstGesture() {
        if (unlockGestureBound) return;
        unlockGestureBound = true;
        var resume = function () {
            unlockGestureBound = false;
            document.removeEventListener('pointerdown', resume, true);
            document.removeEventListener('keydown', resume, true);
            if (autoplayBlocked && state.trackId && !state.userPaused && !isSonglessPage) {
                playTrack(state.trackId, { resumeTime: state.currentTime, fade: true, fromGesture: true });
            }
        };
        document.addEventListener('pointerdown', resume, true);
        document.addEventListener('keydown', resume, true);
    }

    function stopPreview(skipResume) {
        if (previewTimer) {
            clearTimeout(previewTimer);
            previewTimer = null;
        }
        if (previewAudio) {
            try {
                previewAudio.pause();
                previewAudio.src = '';
            } catch (_) { /* ignore */ }
            previewAudio = null;
        }
        var hadPreview = Boolean(previewTrackId);
        previewTrackId = '';
        if (!skipResume && resumeAfterPreview) {
            resumeAfterPreview = false;
            if (audioEl && state.trackId && state.isPlaying) {
                safePlay(audioEl);
            }
        } else {
            resumeAfterPreview = false;
        }
        if (hadPreview) refreshModalGrid();
    }

    function startPreview(trackId) {
        var tr = getTrack(trackId);
        if (!tr) return;
        if (previewTrackId === trackId) {
            stopPreview(false);
            return;
        }
        stopPreview(true);
        if (audioEl && !audioEl.paused) {
            resumeAfterPreview = true;
            audioEl.pause();
        }
        previewTrackId = trackId;
        previewAudio = new Audio(assetUrl(tr.file));
        previewAudio.volume = clamp(Math.pow(clamp(state.volume, 0.25, 1), 1.35) * MAX_AUDIO_VOL, 0.02, MAX_AUDIO_VOL);
        previewAudio.addEventListener('loadedmetadata', function () {
            try {
                if (previewAudio && isFinite(previewAudio.duration) && previewAudio.duration > 20) {
                    previewAudio.currentTime = Math.min(25, previewAudio.duration * 0.15);
                }
            } catch (_) { /* ignore */ }
        }, { once: true });
        safePlay(previewAudio, function () {
            stopPreview(false);
        });
        previewTimer = setTimeout(function () {
            stopPreview(false);
        }, 5200);
        refreshModalGrid();
    }

    function playTrack(trackId, opts) {
        var cfg = opts || {};
        var tr = getTrack(trackId);
        if (!tr) return false;
        if (!isUnlocked(trackId)) {
            if (cfg.forceUnlock) {
                unlockTrack(trackId, cfg.via || 'game', Boolean(cfg.silentUnlock));
            } else {
                return false;
            }
        }
        stopPreview(true);

        var attempt = ++playAttemptSeq;
        var isSame = state.trackId === trackId;
        var seekSec = typeof cfg.resumeTime === 'number' ? cfg.resumeTime : (isSame && !cfg.restart ? (audioEl ? audioEl.currentTime : state.currentTime) : 0);

        state.trackId = trackId;
        state.isPlaying = true;
        state.userPaused = false;
        state.pausedForSongless = false;
        if (typeof cfg.siteWide === 'boolean') state.siteWide = cfg.siteWide;
        if (cfg.restart) state.currentTime = 0;
        state.savedAt = Date.now();
        persistState(false);
        refreshAllUI();

        var el = loadTrackIntoAudio(tr, seekSec);
        if (cfg.fade) {
            el.volume = 0.005;
        } else {
            applyVolumeImmediate();
        }

        var promise = null;
        try {
            promise = el.play();
        } catch (syncErr) {
            if (attempt === playAttemptSeq && (!syncErr || syncErr.name !== 'AbortError')) {
                autoplayBlocked = true;
                bindUnlockOnFirstGesture();
                refreshAllUI();
            }
            return true;
        }
        if (promise && typeof promise.then === 'function') {
            promise.then(function () {
                if (attempt !== playAttemptSeq) return;
                autoplayBlocked = false;
                if (cfg.fade) fadeVolumeIn();
                else applyVolumeImmediate();
                persistState(true);
                refreshAllUI();
                if (gameAdapter && typeof gameAdapter.onPlaying === 'function') {
                    try { gameAdapter.onPlaying(); } catch (_) { /* ignore */ }
                }
            }).catch(function (err) {
                if (attempt !== playAttemptSeq) return;
                if (err && err.name === 'AbortError') return;
                autoplayBlocked = true;
                bindUnlockOnFirstGesture();
                refreshAllUI();
                if (gameAdapter && typeof gameAdapter.onBlocked === 'function') {
                    try { gameAdapter.onBlocked(); } catch (_) { /* ignore */ }
                }
            });
        } else {
            if (cfg.fade) fadeVolumeIn();
            else applyVolumeImmediate();
            persistState(true);
            refreshAllUI();
        }
        return true;
    }

    function pauseMusic(byUser) {
        playAttemptSeq++;
        stopPreview(true);
        stopPersistInterval();
        state.isPlaying = false;
        if (byUser !== false) {
            state.userPaused = true;
            state.pausedForSongless = false;
        }
        autoplayBlocked = false;
        if (audioEl && !audioEl.paused) {
            audioEl.pause();
        }
        persistState(true);
        refreshAllUI();
    }

    function togglePlay() {
        if (audioEl && !audioEl.paused && state.isPlaying) {
            pauseMusic(true);
            return;
        }
        if (state.trackId && isUnlocked(state.trackId)) {
            playTrack(state.trackId, { resumeTime: state.currentTime, fade: true });
            return;
        }
        var unlocked = getUnlockedTracks();
        if (unlocked.length > 0) {
            playTrack(unlocked[0].id, { restart: true, fade: true });
            return;
        }
        // No tracks unlocked yet -> open Jukebox Vault to show how to unlock
        openJukeboxModal();
    }

    function playNextTrack(dir) {
        var step = dir === -1 ? -1 : 1;
        var unlocked = getUnlockedTracks();
        if (unlocked.length === 0) {
            openJukeboxModal();
            return;
        }
        if (unlocked.length === 1) {
            playTrack(unlocked[0].id, { restart: true, fade: true });
            return;
        }
        var idx = -1;
        for (var i = 0; i < unlocked.length; i++) {
            if (unlocked[i].id === state.trackId) { idx = i; break; }
        }
        var nextIdx;
        if (state.shuffle && unlocked.length > 1) {
            do {
                nextIdx = Math.floor(Math.random() * unlocked.length);
            } while (nextIdx === idx);
        } else {
            nextIdx = idx === -1 ? 0 : (idx + step + unlocked.length) % unlocked.length;
        }
        playTrack(unlocked[nextIdx].id, { restart: true, fade: true });
    }

    function setVolume(vol) {
        var v = clamp(Number(vol), 0, 1);
        if (!isFinite(v)) return;
        state.volume = v;
        if (v > 0 && state.muted) state.muted = false;
        applyVolumeImmediate();
        persistState(false);
        syncVolumeSliders();
        if (previewAudio) {
            previewAudio.volume = clamp(Math.pow(clamp(state.volume, 0.25, 1), 1.35) * MAX_AUDIO_VOL, 0.02, MAX_AUDIO_VOL);
        }
    }

    function toggleMute() {
        state.muted = !state.muted;
        applyVolumeImmediate();
        persistState(false);
        refreshAllUI();
    }

    function setSiteWide(on) {
        state.siteWide = Boolean(on);
        persistState(true);
        refreshAllUI();
        showMusicToast(
            state.siteWide ? 'Site-Wide Music Enabled' : 'Page-Only Music Mode',
            state.siteWide
                ? 'Your soundtrack will keep playing across the Hub and games.'
                : 'Music will stay on the current page only.'
        );
    }

    function toggleShuffle() {
        state.shuffle = !state.shuffle;
        persistState(false);
        refreshAllUI();
    }

    function toggleRepeat() {
        state.repeat = state.repeat === 'one' ? 'all' : 'one';
        if (audioEl) audioEl.loop = (state.repeat === 'one' || getUnlockedTracks().length <= 1);
        persistState(false);
        refreshAllUI();
    }

    function duck() {
        duckFactor = 0.2;
        applyVolumeImmediate();
    }

    function restore() {
        duckFactor = 1;
        applyVolumeImmediate();
    }

    /* ---------- Mystery Vinyl Crate Unboxing Animation ---------- */
    function crackMysteryCrate() {
        if (crateSpinning) return;
        var locked = getLockedTracks();
        var tok = getTokenInfo();
        if (locked.length === 0 || tok.available <= 0) return;

        crateSpinning = true;
        var v = readVault();
        v.tokensSpent = (v.tokensSpent || 0) + 1;
        saveVault(v);

        var chosen = locked[Math.floor(Math.random() * locked.length)];
        var stage = document.getElementById('cg-crate-stage');
        var reelImg = document.getElementById('cg-crate-reel-img');
        var reelKicker = document.getElementById('cg-crate-reel-kicker');
        var reelName = document.getElementById('cg-crate-reel-name');
        var reelAction = document.getElementById('cg-crate-reel-action');

        if (stage) stage.classList.remove('hidden');
        if (reelAction) reelAction.innerHTML = '';
        if (reelKicker) reelKicker.textContent = 'Cracking Mystery Vinyl Crate...';

        var steps = 16;
        var stepIdx = 0;
        var pool = locked.length >= 3 ? locked : TRACKS;

        function spinTick() {
            var pick = stepIdx === steps ? chosen : pool[stepIdx % pool.length];
            if (reelImg) reelImg.src = assetUrl(pick.preview);
            if (reelName) reelName.textContent = pick.game + ' — ' + pick.title;
            playUiSfx('tick');

            // Highlight matching card in grid
            var modal = document.getElementById('cg-jb-modal');
            if (modal) {
                var cards = modal.querySelectorAll('.cg-track-card');
                for (var c = 0; c < cards.length; c++) {
                    cards[c].classList.toggle('is-roulette-hi', cards[c].getAttribute('data-track-id') === pick.id);
                }
            }

            if (stepIdx >= steps) {
                crateSpinning = false;
                unlockTrack(chosen.id, 'crate', true);
                playUiSfx('win');
                if (reelKicker) reelKicker.textContent = 'NEW SOUNDTRACK UNLOCKED!';
                if (reelName) reelName.textContent = chosen.title + ' · ' + chosen.producer;
                if (reelAction) {
                    reelAction.innerHTML = '<button type="button" class="cg-crate-btn" data-play-revealed="' + chosen.id + '">' + ICONS.play + ' Play Now</button>';
                    var btn = reelAction.querySelector('[data-play-revealed]');
                    if (btn) {
                        btn.addEventListener('click', function () {
                            playTrack(chosen.id, { restart: true, fade: true, siteWide: true });
                            playUiSfx('click');
                        });
                    }
                }
                showMusicToast('Mystery Crate Unlocked: ' + chosen.title, chosen.game + ' · ' + chosen.producer);
                refreshAllUI();
                return;
            }

            stepIdx++;
            var delay = 75 + Math.floor(Math.pow(stepIdx / steps, 2.2) * 210);
            setTimeout(spinTick, delay);
        }

        spinTick();
    }

    /* ---------- Continuous Snapshot Persistence on Navigation ---------- */
    function flushBeforeLeave() {
        if (audioEl && state.trackId) {
            if (!audioEl.paused) {
                state.isPlaying = true;
            }
            persistState(true);
        }
    }

    window.addEventListener('pagehide', flushBeforeLeave);
    window.addEventListener('beforeunload', flushBeforeLeave);
    document.addEventListener('visibilitychange', function () {
        if (document.hidden) flushBeforeLeave();
    });
    document.addEventListener('click', function (ev) {
        var a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
        if (a) flushBeforeLeave();
    }, true);

    /* ---------- UI: Header Trigger (index.html) ---------- */
    function mountHeaderTrigger() {
        if (!isIndexPage) return;
        var existing = document.getElementById('cg-jukebox-btn');
        if (existing) {
            syncHeaderTrigger();
            return;
        }
        var actions = document.querySelector('.header-actions');
        if (!actions) return;

        var btn = document.createElement('button');
        btn.id = 'cg-jukebox-btn';
        btn.type = 'button';
        btn.className = 'cg-jukebox-trigger';
        btn.title = 'Open Site-Wide Soundtrack Jukebox';
        btn.setAttribute('aria-label', 'Open Soundtrack Jukebox');
        btn.innerHTML =
            '<span class="cg-eq-bars" id="cg-hdr-eq"><span></span><span></span><span></span></span>' +
            '<span class="cg-jb-btn-label" id="cg-hdr-label">Jukebox</span>' +
            '<span class="cg-jb-count" id="cg-hdr-count">0/10</span>' +
            '<span class="cg-jb-token-dot hidden" id="cg-hdr-token" title="Mystery Crate Token ready!">1</span>';

        btn.addEventListener('click', function () {
            openJukeboxModal();
            playUiSfx('open');
        });

        var sfxBtn = document.getElementById('sfx-toggle-btn');
        if (sfxBtn && sfxBtn.parentNode === actions) {
            actions.insertBefore(btn, sfxBtn);
        } else {
            actions.appendChild(btn);
        }
        syncHeaderTrigger();
    }

    function syncHeaderTrigger() {
        var btn = document.getElementById('cg-jukebox-btn');
        if (!btn) return;
        var unlocked = getUnlockedTracks().length;
        var tok = getTokenInfo();
        var locked = getLockedTracks().length;
        var playing = Boolean(audioEl && !audioEl.paused && state.isPlaying);
        var tr = getTrack(state.trackId);

        btn.classList.toggle('is-playing', playing);
        var eq = document.getElementById('cg-hdr-eq');
        if (eq) eq.classList.toggle('is-active', playing);
        var lbl = document.getElementById('cg-hdr-label');
        if (lbl) lbl.textContent = (playing && tr) ? tr.game : 'Jukebox';
        var cnt = document.getElementById('cg-hdr-count');
        if (cnt) cnt.textContent = unlocked + '/' + TRACKS.length;
        var dot = document.getElementById('cg-hdr-token');
        if (dot) {
            var showDot = tok.available > 0 && locked > 0;
            dot.classList.toggle('hidden', !showDot);
            if (showDot) dot.textContent = String(tok.available);
        }
    }

    /* ---------- UI: Floating Dock & Track-Switch Prompt ---------- */
    function ensureDock() {
        if (!document.body) return null;
        var dock = document.getElementById('cg-music-dock');
        if (!dock) {
            dock = document.createElement('div');
            dock.id = 'cg-music-dock';
            dock.className = 'cg-music-dock is-hidden';
            dock.setAttribute('aria-label', 'Site-wide music player');
            document.body.appendChild(dock);
        }
        return dock;
    }

    function updateConsentOffset(dock) {
        if (!dock) return;
        var cb = document.getElementById('consent-banner');
        var visible = Boolean(cb && !cb.classList.contains('hidden'));
        dock.classList.toggle('has-consent-offset', visible);
    }

    function renderDock() {
        var dock = ensureDock();
        if (!dock) return;
        updateConsentOffset(dock);

        var unlocked = getUnlockedTracks();
        var tr = getTrack(state.trackId);
        var playing = Boolean(audioEl && !audioEl.paused && state.isPlaying);
        var hasPrompt = Boolean(activePromptTrackId && getTrack(activePromptTrackId));

        // Decide whether the dock should be visible on this page
        var showMiniCard = false;
        if (isIndexPage) {
            // On index: show dock whenever user has unlocked at least 1 track or is playing
            showMiniCard = unlocked.length > 0 || playing;
        } else if (pageTrack) {
            // On -dle pages: topbar already has #btn-music; only show dock if prompt or autoplay resume is needed
            showMiniCard = autoplayBlocked;
        } else {
            // On non-dle games: show compact dock only if siteWide music is playing or pausedForSongless or autoplayBlocked
            showMiniCard = playing || autoplayBlocked || (state.siteWide && Boolean(tr) && isUnlocked(tr.id));
        }

        if (!showMiniCard && !hasPrompt) {
            dock.classList.add('is-hidden');
            dock.innerHTML = '';
            return;
        }

        dock.classList.remove('is-hidden');
        var html = '';

        // 1. Track-switch prompt (when entering a -dle game with a different soundtrack)
        if (hasPrompt) {
            var newTr = getTrack(activePromptTrackId);
            var curTr = getTrack(state.trackId);
            var isActivelyPlayingOther = Boolean(curTr && curTr.id !== newTr.id && (playing || state.isPlaying));
            html +=
                '<div class="cg-track-prompt" role="region" aria-label="New game soundtrack option">' +
                    '<div class="cg-track-prompt-head">' +
                        '<span class="cg-track-prompt-kicker">' + ICONS.disc + ' New Game Soundtrack</span>' +
                        '<button type="button" class="cg-track-prompt-close" data-cg-prompt="keep" title="Dismiss" aria-label="Dismiss soundtrack prompt">' + ICONS.close + '</button>' +
                    '</div>' +
                    '<div class="cg-track-prompt-body">' +
                        (isActivelyPlayingOther ? '<div class="cg-track-prompt-line">Currently playing: <strong>' + escapeHtml(curTr.title) + '</strong> (' + escapeHtml(curTr.game) + ')</div>' : '') +
                        '<div class="cg-track-prompt-line">' + escapeHtml(newTr.game) + ' Theme: <strong>' + escapeHtml(newTr.title) + '</strong></div>' +
                        '<div class="cg-track-prompt-credit">Producer: ' + escapeHtml(newTr.producer) + '</div>' +
                    '</div>' +
                    '<div class="cg-track-prompt-actions">' +
                        '<button type="button" class="cg-prompt-btn" data-cg-prompt="keep">' + (isActivelyPlayingOther ? 'Keep Current' : 'Stay Quiet') + '</button>' +
                        '<button type="button" class="cg-prompt-btn is-primary" data-cg-prompt="switch">' + ICONS.play + ' Play ' + escapeHtml(newTr.game) + '</button>' +
                    '</div>' +
                '</div>';
        }

        // 2. Autoplay-blocked quick resume pill
        if (autoplayBlocked && tr) {
            html +=
                '<button type="button" class="cg-resume-banner" data-cg-action="resume">' +
                    '<span>' + ICONS.play + ' Resume: ' + escapeHtml(tr.title) + '</span>' +
                    '<span style="font-family:var(--font-mono);font-size:0.62rem">TAP</span>' +
                '</button>';
        }

        // 3. Mini-player card or compact pill
        if (showMiniCard && !pageTrack) {
            var activeTrack = tr || unlocked[0];
            var collapsed = !isIndexPage ? (state.dockCollapsed !== false && !dock.__expandedOnGame) : Boolean(state.dockCollapsed);
            if (!activeTrack) {
                // fallback
            } else if (collapsed) {
                html +=
                    '<div class="cg-dock-pill' + (playing ? ' is-playing' : '') + '">' +
                        '<button type="button" class="cg-dock-pill-btn is-primary" data-cg-action="toggle" title="' + (playing ? 'Pause' : 'Play') + '" aria-label="' + (playing ? 'Pause music' : 'Play music') + '">' +
                            (playing ? ICONS.pause : ICONS.play) +
                        '</button>' +
                        '<button type="button" class="cg-dock-pill-meta" data-cg-action="expand" title="Expand music player">' +
                            '<span class="cg-dock-pill-title">' + escapeHtml(activeTrack.title) + '</span>' +
                            '<span class="cg-dock-pill-sub">' + escapeHtml(activeTrack.producer) + '</span>' +
                        '</button>' +
                        '<button type="button" class="cg-dock-pill-btn" data-cg-action="vault" title="Open Soundtrack Jukebox" aria-label="Open Soundtrack Jukebox">' + ICONS.vault + '</button>' +
                        '<button type="button" class="cg-dock-pill-btn" data-cg-action="expand" title="Expand controls" aria-label="Expand controls">' + ICONS.chevronUp + '</button>' +
                    '</div>';
            } else {
                var dur = (audioEl && isFinite(audioEl.duration)) ? audioEl.duration : 0;
                var cur = (audioEl && isFinite(audioEl.currentTime)) ? audioEl.currentTime : state.currentTime;
                var pct = dur > 0 ? Math.min(100, (cur / dur) * 100) : 0;
                var volPct = Math.round(state.volume * 100);
                html +=
                    '<div class="cg-dock-card' + (playing ? ' is-playing' : '') + '">' +
                        '<div class="cg-dock-top">' +
                            '<div class="cg-dock-art">' +
                                '<img src="' + escapeHtml(assetUrl(activeTrack.preview)) + '" alt="" onerror="this.style.display=\'none\'">' +
                                '<span class="cg-vinyl-badge" aria-hidden="true"></span>' +
                            '</div>' +
                            '<div class="cg-dock-info">' +
                                '<div class="cg-dock-game-row">' +
                                    '<span class="cg-dock-game-tag">' + escapeHtml(activeTrack.game) + '</span>' +
                                    (isSonglessPage ? '<span class="cg-dock-game-tag">Paused for Songless</span>' : '') +
                                '</div>' +
                                '<div class="cg-dock-title" title="' + escapeHtml(activeTrack.title) + '">' + escapeHtml(activeTrack.title) + '</div>' +
                                '<div class="cg-dock-credit" title="' + escapeHtml(activeTrack.credit) + '">' + escapeHtml(activeTrack.producer) + '</div>' +
                            '</div>' +
                            '<div class="cg-dock-head-actions">' +
                                '<button type="button" class="cg-dock-pill-btn" data-cg-action="collapse" title="Minimize player" aria-label="Minimize player">' + ICONS.chevronDown + '</button>' +
                            '</div>' +
                        '</div>' +
                        '<div class="cg-dock-progress-row">' +
                            '<span class="cg-dock-time" data-cg-time="cur">' + fmtTime(cur) + '</span>' +
                            '<input type="range" class="cg-music-range" data-cg-seek="1" min="0" max="1000" value="' + Math.round(pct * 10) + '" aria-label="Track progress">' +
                            '<span class="cg-dock-time is-end" data-cg-time="dur">' + fmtTime(dur) + '</span>' +
                        '</div>' +
                        '<div class="cg-dock-controls">' +
                            '<div class="cg-dock-transport">' +
                                '<button type="button" class="cg-dock-pill-btn" data-cg-action="prev" title="Previous track" aria-label="Previous track">' + ICONS.prev + '</button>' +
                                '<button type="button" class="cg-dock-pill-btn is-primary" data-cg-action="toggle" title="' + (playing ? 'Pause' : 'Play') + '" aria-label="' + (playing ? 'Pause' : 'Play') + '">' + (playing ? ICONS.pause : ICONS.play) + '</button>' +
                                '<button type="button" class="cg-dock-pill-btn" data-cg-action="next" title="Next track" aria-label="Next track">' + ICONS.next + '</button>' +
                            '</div>' +
                            '<div class="cg-dock-vol">' +
                                '<button type="button" class="cg-dock-pill-btn" data-cg-action="mute" title="' + (state.muted ? 'Unmute music' : 'Mute music') + '" aria-label="' + (state.muted ? 'Unmute music' : 'Mute music') + '">' + (state.muted ? ICONS.volMute : ICONS.vol) + '</button>' +
                                '<input type="range" class="cg-music-range" data-cg-vol="1" min="0" max="100" value="' + volPct + '" aria-label="Music volume">' +
                            '</div>' +
                        '</div>' +
                        '<div class="cg-dock-foot">' +
                            '<button type="button" class="cg-sitewide-toggle' + (state.siteWide ? ' is-on' : '') + '" data-cg-action="sitewide" aria-pressed="' + state.siteWide + '" title="Keep playing seamlessly across the entire site">' +
                                '<span class="cg-sitewide-dot" aria-hidden="true"></span>' +
                                '<span>Site-Wide: ' + (state.siteWide ? 'ON' : 'OFF') + '</span>' +
                            '</button>' +
                            '<button type="button" class="cg-dock-vault-btn" data-cg-action="vault">' +
                                ICONS.disc + ' Jukebox (' + unlocked.length + '/' + TRACKS.length + ')' +
                            '</button>' +
                        '</div>' +
                    '</div>';
            }
        }

        dock.innerHTML = html;
        bindDockEvents(dock);
    }

    function bindDockEvents(dock) {
        dock.querySelectorAll('[data-cg-prompt]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var act = btn.getAttribute('data-cg-prompt');
                var targetId = activePromptTrackId;
                activePromptTrackId = '';
                if (act === 'switch' && targetId) {
                    playTrack(targetId, { restart: true, fade: true, forceUnlock: true, silentUnlock: true });
                    var t = getTrack(targetId);
                    if (t) showMusicToast('Now Playing: ' + t.title, t.producer);
                } else {
                    playUiSfx('click');
                }
                renderDock();
            });
        });

        dock.querySelectorAll('[data-cg-action]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var act = btn.getAttribute('data-cg-action');
                if (act === 'toggle') { togglePlay(); playUiSfx('click'); }
                else if (act === 'resume') {
                    playTrack(state.trackId, { resumeTime: state.currentTime, fade: true, fromGesture: true });
                }
                else if (act === 'prev') { playNextTrack(-1); playUiSfx('click'); }
                else if (act === 'next') { playNextTrack(1); playUiSfx('click'); }
                else if (act === 'mute') { toggleMute(); playUiSfx('click'); }
                else if (act === 'sitewide') { setSiteWide(!state.siteWide); playUiSfx('click'); }
                else if (act === 'vault') { openJukeboxModal(); playUiSfx('open'); }
                else if (act === 'collapse') {
                    if (isIndexPage) {
                        state.dockCollapsed = true;
                        persistState(false);
                    } else {
                        dock.__expandedOnGame = false;
                    }
                    playUiSfx('click');
                    renderDock();
                } else if (act === 'expand') {
                    if (isIndexPage) {
                        state.dockCollapsed = false;
                        persistState(false);
                    } else {
                        dock.__expandedOnGame = true;
                    }
                    playUiSfx('click');
                    renderDock();
                }
            });
        });

        dock.querySelectorAll('[data-cg-vol]').forEach(function (sl) {
            sl.addEventListener('input', function () {
                setVolume(Number(sl.value) / 100);
            });
        });

        dock.querySelectorAll('[data-cg-seek]').forEach(function (sl) {
            sl.addEventListener('input', function () {
                if (!audioEl || !isFinite(audioEl.duration) || audioEl.duration <= 0) return;
                audioEl.currentTime = (Number(sl.value) / 1000) * audioEl.duration;
                state.currentTime = audioEl.currentTime;
                syncTimeUI();
            });
        });
    }

    /* ---------- UI: Full Soundtrack Jukebox & Vinyl Vault Modal ---------- */
    function ensureJukeboxModal() {
        var modal = document.getElementById('cg-jb-modal');
        if (modal) return modal;
        modal = document.createElement('div');
        modal.id = 'cg-jb-modal';
        modal.className = 'cg-jb-modal hidden';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-labelledby', 'cg-jb-title');

        modal.addEventListener('click', function (ev) {
            if (ev.target === modal) closeJukeboxModal();
        });
        document.addEventListener('keydown', function (ev) {
            if (ev.key === 'Escape' && !modal.classList.contains('hidden')) {
                closeJukeboxModal();
                ev.stopPropagation();
            }
        }, true);

        document.body.appendChild(modal);
        return modal;
    }

    function openJukeboxModal() {
        var modal = ensureJukeboxModal();
        renderJukeboxModal();
        modal.classList.remove('hidden');
    }

    function closeJukeboxModal() {
        stopPreview(false);
        var modal = document.getElementById('cg-jb-modal');
        if (modal) modal.classList.add('hidden');
        playUiSfx('close');
    }

    function renderJukeboxModal() {
        var modal = document.getElementById('cg-jb-modal');
        if (!modal) return;

        var unlocked = getUnlockedTracks();
        var locked = getLockedTracks();
        var masteredCount = 0;
        for (var m = 0; m < unlocked.length; m++) {
            if (isTrackMastered(unlocked[m])) masteredCount++;
        }
        var tok = getTokenInfo();
        var activeTrack = getTrack(state.trackId) || unlocked[0] || null;
        var playing = Boolean(audioEl && !audioEl.paused && state.isPlaying);
        var dur = (audioEl && isFinite(audioEl.duration)) ? audioEl.duration : 0;
        var cur = (audioEl && isFinite(audioEl.currentTime)) ? audioEl.currentTime : state.currentTime;
        var seekVal = dur > 0 ? Math.round((cur / dur) * 1000) : 0;
        var volPct = Math.round(state.volume * 100);

        var deckHtml;
        if (activeTrack) {
            deckHtml =
                '<div class="cg-jb-deck">' +
                    '<div class="cg-jb-turntable" id="cg-jb-turntable" title="Click the vinyl disc...">' +
                        '<div class="cg-jb-vinyl-disc' + (playing ? ' is-spinning' : '') + '">' +
                            '<div class="cg-jb-vinyl-label">' +
                                '<img src="' + escapeHtml(assetUrl(activeTrack.preview)) + '" alt="" onerror="this.style.display=\'none\'">' +
                            '</div>' +
                        '</div>' +
                    '</div>' +
                    '<div class="cg-jb-deck-info">' +
                        '<div class="cg-jb-now-kicker">' +
                            '<span class="cg-eq-bars' + (playing ? ' is-active' : '') + '"><span></span><span></span><span></span></span>' +
                            '<span>' + (playing ? 'Now Spinning' : 'Loaded on Deck') + ' · ' + escapeHtml(activeTrack.game) + '</span>' +
                        '</div>' +
                        '<h3 class="cg-jb-now-title">' + escapeHtml(activeTrack.title) + '</h3>' +
                        '<div class="cg-jb-now-credit">' + escapeHtml(activeTrack.credit) + '</div>' +
                        '<div class="cg-dock-progress-row">' +
                            '<span class="cg-dock-time" data-cg-time="cur">' + fmtTime(cur) + '</span>' +
                            '<input type="range" class="cg-music-range" data-cg-seek="1" min="0" max="1000" value="' + seekVal + '" aria-label="Track progress">' +
                            '<span class="cg-dock-time is-end" data-cg-time="dur">' + fmtTime(dur) + '</span>' +
                        '</div>' +
                        '<div class="cg-jb-deck-controls">' +
                            '<div class="cg-jb-transport">' +
                                '<button type="button" class="cg-jb-ctrl-btn' + (state.shuffle ? ' is-active' : '') + '" data-jb-act="shuffle" title="Shuffle">' + ICONS.shuffle + '</button>' +
                                '<button type="button" class="cg-jb-ctrl-btn" data-jb-act="prev" title="Previous">' + ICONS.prev + '</button>' +
                                '<button type="button" class="cg-jb-ctrl-btn is-play" data-jb-act="toggle" title="' + (playing ? 'Pause' : 'Play') + '">' + (playing ? ICONS.pause : ICONS.play) + '</button>' +
                                '<button type="button" class="cg-jb-ctrl-btn" data-jb-act="next" title="Next">' + ICONS.next + '</button>' +
                                '<button type="button" class="cg-jb-ctrl-btn' + (state.repeat === 'one' ? ' is-active' : '') + '" data-jb-act="repeat" title="' + (state.repeat === 'one' ? 'Repeat One' : 'Repeat All') + '">' + ICONS.repeat + '</button>' +
                            '</div>' +
                            '<div class="cg-dock-vol">' +
                                '<button type="button" class="cg-jb-ctrl-btn" data-jb-act="mute" title="' + (state.muted ? 'Unmute' : 'Mute') + '">' + (state.muted ? ICONS.volMute : ICONS.vol) + '</button>' +
                                '<input type="range" class="cg-music-range" data-cg-vol="1" min="0" max="100" value="' + volPct + '" aria-label="Music volume">' +
                            '</div>' +
                            '<button type="button" class="cg-sitewide-toggle' + (state.siteWide ? ' is-on' : '') + '" data-jb-act="sitewide" aria-pressed="' + state.siteWide + '">' +
                                '<span class="cg-sitewide-dot" aria-hidden="true"></span>' +
                                '<span>Play Across Site: ' + (state.siteWide ? 'ON' : 'OFF') + '</span>' +
                            '</button>' +
                        '</div>' +
                    '</div>' +
                '</div>';
        } else {
            deckHtml =
                '<div class="cg-jb-deck">' +
                    '<div class="cg-jb-turntable" id="cg-jb-turntable" title="Empty turntable — play a game to unlock your first record!">' +
                        '<div class="cg-jb-vinyl-disc">' +
                            '<div class="cg-jb-vinyl-label" style="color:var(--accent,#e4572e)">' + ICONS.music + '</div>' +
                        '</div>' +
                    '</div>' +
                    '<div class="cg-jb-deck-info">' +
                        '<div class="cg-jb-now-kicker">' + ICONS.lock + ' Empty Turntable · 0 / ' + TRACKS.length + ' Unlocked</div>' +
                        '<h3 class="cg-jb-now-title">Play Any -dle Game to Unlock Its Soundtrack</h3>' +
                        '<div class="cg-jb-now-credit">Every character -dle game holds its own soundtrack. Jump in to unlock its record, win to earn a Gold Mastered sleeve, or play any 3 arcade games to earn a Mystery Vinyl Crate token!</div>' +
                    '</div>' +
                '</div>';
        }

        // Mystery Crate Bar
        var canCrack = tok.available > 0 && locked.length > 0;
        var pipsHtml = '';
        for (var p = 0; p < tok.needed; p++) {
            pipsHtml += '<span class="cg-crate-pip' + (p < tok.progress ? ' is-filled' : '') + '"></span>';
        }
        var crateDesc = locked.length === 0
            ? 'All ' + TRACKS.length + ' soundtracks collected! You own the complete Chromium Games vinyl vault.'
            : (canCrack
                ? 'You have ' + tok.available + ' Vinyl Token' + (tok.available === 1 ? '' : 's') + ' ready! Crack open a Mystery Crate to unlock a surprise soundtrack right now.'
                : 'Play any 3 unique games across the site (or build a 2-day Daily Streak) to earn a Vinyl Token. Progress: ' + tok.progress + ' / ' + tok.needed + ' games.');

        var crateHtml =
            '<div class="cg-jb-crate-bar' + (canCrack ? ' is-ready' : '') + '">' +
                '<div class="cg-jb-crate-info">' +
                    '<div class="cg-jb-crate-title">' + ICONS.crate + ' Mystery Vinyl Crate</div>' +
                    '<div class="cg-jb-crate-desc">' + escapeHtml(crateDesc) + '</div>' +
                    (locked.length > 0 ? '<div class="cg-jb-crate-pips" aria-label="Progress toward next token">' + pipsHtml + '</div>' : '') +
                '</div>' +
                '<button type="button" class="cg-crate-btn" id="cg-crack-crate-btn"' + (canCrack ? '' : ' disabled') + '>' +
                    ICONS.crate + (locked.length === 0 ? ' Collection Complete' : (canCrack ? ' Crack Mystery Crate (' + tok.available + ')' : ' Need 1 Token')) +
                '</button>' +
            '</div>' +
            '<div class="cg-crate-stage hidden" id="cg-crate-stage">' +
                '<div class="cg-crate-reel">' +
                    '<div class="cg-crate-reel-art"><img id="cg-crate-reel-img" src="" alt=""></div>' +
                    '<div class="cg-crate-reel-text">' +
                        '<span class="cg-crate-reel-kicker" id="cg-crate-reel-kicker">Cracking Crate...</span>' +
                        '<span class="cg-crate-reel-name" id="cg-crate-reel-name">---</span>' +
                    '</div>' +
                '</div>' +
                '<div id="cg-crate-reel-action"></div>' +
            '</div>';

        // Credits Grid
        var creditsHtml = '';
        for (var ci = 0; ci < TRACKS.length; ci++) {
            var ct = TRACKS[ci];
            creditsHtml += '<div><strong>' + escapeHtml(ct.game) + ':</strong> ' + escapeHtml(ct.title) + ' — ' + escapeHtml(ct.producer) + '</div>';
        }

        modal.innerHTML =
            '<div class="cg-jb-dialog">' +
                '<div class="cg-jb-header">' +
                    '<div class="cg-jb-title-block">' +
                        '<h2 id="cg-jb-title" class="cg-jb-title">' + ICONS.disc + ' Soundtrack Jukebox</h2>' +
                        '<div class="cg-jb-badges">' +
                            '<span class="cg-jb-pill is-accent">' + unlocked.length + ' / ' + TRACKS.length + ' Unlocked</span>' +
                            '<span class="cg-jb-pill is-gold">' + ICONS.star + ' ' + masteredCount + ' Mastered</span>' +
                            '<span class="cg-jb-pill">' + ICONS.crate + ' ' + tok.available + ' Vinyl Token' + (tok.available === 1 ? '' : 's') + '</span>' +
                        '</div>' +
                    '</div>' +
                    '<button type="button" class="cg-jb-close" id="cg-jb-close" title="Close Jukebox" aria-label="Close Jukebox">' + ICONS.close + '</button>' +
                '</div>' +
                deckHtml +
                crateHtml +
                '<div class="cg-jb-tabs">' +
                    '<div class="cg-jb-seg" role="tablist" aria-label="Filter soundtracks">' +
                        '<button type="button" class="cg-jb-tab' + (modalFilter === 'all' ? ' active' : '') + '" data-jb-filter="all">All (' + TRACKS.length + ')</button>' +
                        '<button type="button" class="cg-jb-tab' + (modalFilter === 'unlocked' ? ' active' : '') + '" data-jb-filter="unlocked">Unlocked (' + unlocked.length + ')</button>' +
                        '<button type="button" class="cg-jb-tab' + (modalFilter === 'locked' ? ' active' : '') + '" data-jb-filter="locked">Locked (' + locked.length + ')</button>' +
                    '</div>' +
                    '<span style="font-family:var(--font-mono);font-size:0.64rem;color:var(--ink-muted)">Win a -dle round to earn ★ Mastered sleeves</span>' +
                '</div>' +
                '<div class="cg-jb-grid" id="cg-jb-grid"></div>' +
                '<div class="cg-jb-credits">' +
                    '<div class="cg-jb-credits-head"><span>Soundtrack Credits &amp; Producer Attribution</span><span>All rights belong to respective owners</span></div>' +
                    '<div class="cg-jb-credits-list">' + creditsHtml + '</div>' +
                '</div>' +
            '</div>';

        bindModalEvents(modal);
        refreshModalGrid();
    }

    function refreshModalGrid() {
        var grid = document.getElementById('cg-jb-grid');
        if (!grid) return;
        var v = readVault();
        var playing = Boolean(audioEl && !audioEl.paused && state.isPlaying);

        var list = TRACKS.filter(function (tr) {
            var u = Boolean(v.unlocked[tr.id]);
            if (modalFilter === 'unlocked') return u;
            if (modalFilter === 'locked') return !u;
            return true;
        });

        if (list.length === 0) {
            grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:1.4rem;border:1.5px dashed var(--line-soft);border-radius:var(--r-sm);font-size:0.8rem;color:var(--ink-muted)">No soundtracks in this filter yet.</div>';
            return;
        }

        var html = '';
        for (var i = 0; i < list.length; i++) {
            var tr = list[i];
            var unlocked = Boolean(v.unlocked[tr.id]);
            var mastered = unlocked && isTrackMastered(tr);
            var isCur = unlocked && state.trackId === tr.id;
            var isCurPlaying = isCur && playing;
            var isPrev = previewTrackId === tr.id;

            var statusChip = '';
            if (isCurPlaying) {
                statusChip = '<span class="cg-track-status-chip is-playing">Playing</span>';
            } else if (mastered) {
                statusChip = '<span class="cg-track-status-chip is-mastered">★ Mastered</span>';
            } else if (unlocked) {
                statusChip = '<span class="cg-track-status-chip">Unlocked</span>';
            } else {
                statusChip = '<span class="cg-track-status-chip">' + ICONS.lock + ' Locked</span>';
            }

            var actionsHtml;
            if (unlocked) {
                actionsHtml =
                    '<button type="button" class="cg-track-btn' + (isCurPlaying ? '' : ' is-primary') + '" data-jb-play="' + tr.id + '">' +
                        (isCurPlaying ? (ICONS.pause + ' Pause') : (ICONS.play + ' Play')) +
                    '</button>' +
                    '<a class="cg-track-btn" href="' + escapeHtml(assetUrl(tr.href)) + '" style="flex:0 0 auto;padding:0.4rem 0.65rem" title="Open ' + escapeHtml(tr.game) + '">' +
                        ICONS.arrowRight +
                    '</a>';
            } else {
                actionsHtml =
                    '<button type="button" class="cg-track-btn' + (isPrev ? ' is-previewing' : '') + '" data-jb-preview="' + tr.id + '" title="Listen to a 5-second Needle Drop teaser">' +
                        ICONS.headphones + (isPrev ? ' Stop Preview' : ' 5s Preview') +
                    '</button>' +
                    '<a class="cg-track-btn is-primary" href="' + escapeHtml(assetUrl(tr.href)) + '" data-jb-launch="' + escapeHtml(tr.href) + '">' +
                        'Play ' + escapeHtml(tr.game) + ' ' + ICONS.arrowRight +
                    '</a>';
            }

            html +=
                '<article class="cg-track-card' + (unlocked ? '' : ' is-locked') + (isCur ? ' is-current' : '') + '" data-track-id="' + tr.id + '">' +
                    '<div class="cg-track-sleeve">' +
                        '<img src="' + escapeHtml(assetUrl(tr.preview)) + '" alt="' + escapeHtml(tr.game) + '" loading="lazy" onerror="this.style.display=\'none\'">' +
                        '<div class="cg-track-sleeve-badges">' +
                            '<span class="cg-track-game-chip">' + escapeHtml(tr.game) + '</span>' +
                            statusChip +
                        '</div>' +
                    '</div>' +
                    '<div class="cg-track-meta">' +
                        '<div class="cg-track-title">' + escapeHtml(tr.title) + '</div>' +
                        '<div class="cg-track-producer">' + escapeHtml(tr.producer) + '</div>' +
                    '</div>' +
                    '<div class="cg-track-actions">' + actionsHtml + '</div>' +
                '</article>';
        }
        grid.innerHTML = html;

        grid.querySelectorAll('[data-jb-play]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var id = btn.getAttribute('data-jb-play');
                if (state.trackId === id && audioEl && !audioEl.paused) {
                    pauseMusic(true);
                } else {
                    playTrack(id, { restart: state.trackId !== id, fade: true });
                }
                playUiSfx('click');
            });
        });

        grid.querySelectorAll('[data-jb-preview]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                startPreview(btn.getAttribute('data-jb-preview'));
                playUiSfx('click');
            });
        });

        grid.querySelectorAll('[data-jb-launch]').forEach(function (a) {
            a.addEventListener('click', function () {
                var href = a.getAttribute('data-jb-launch');
                if (window.CG_HUB && typeof window.CG_HUB.recordPlay === 'function') {
                    window.CG_HUB.recordPlay(href);
                }
                flushBeforeLeave();
            });
        });
    }

    function bindModalEvents(modal) {
        var closeBtn = modal.querySelector('#cg-jb-close');
        if (closeBtn) closeBtn.addEventListener('click', closeJukeboxModal);

        var crackBtn = modal.querySelector('#cg-crack-crate-btn');
        if (crackBtn) crackBtn.addEventListener('click', crackMysteryCrate);

        var turntable = modal.querySelector('#cg-jb-turntable');
        if (turntable) {
            turntable.addEventListener('click', function () {
                grooveTapCount++;
                clearTimeout(grooveTapTimer);
                grooveTapTimer = setTimeout(function () { grooveTapCount = 0; }, 1600);
                playUiSfx('pop');
                if (grooveTapCount >= 7) {
                    grooveTapCount = 0;
                    var v = readVault();
                    if (!v.grooveBonus) {
                        v.grooveBonus = 1;
                        saveVault(v);
                        playUiSfx('powerup');
                        showMusicToast('Secret Groove Found!', '+1 progress toward your next Mystery Vinyl Crate token!');
                        renderJukeboxModal();
                    }
                }
            });
        }

        modal.querySelectorAll('[data-jb-act]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var act = btn.getAttribute('data-jb-act');
                if (act === 'toggle') { togglePlay(); playUiSfx('click'); }
                else if (act === 'prev') { playNextTrack(-1); playUiSfx('click'); }
                else if (act === 'next') { playNextTrack(1); playUiSfx('click'); }
                else if (act === 'shuffle') { toggleShuffle(); playUiSfx('click'); }
                else if (act === 'repeat') { toggleRepeat(); playUiSfx('click'); }
                else if (act === 'mute') { toggleMute(); playUiSfx('click'); }
                else if (act === 'sitewide') { setSiteWide(!state.siteWide); playUiSfx('click'); }
            });
        });

        modal.querySelectorAll('[data-jb-filter]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                modalFilter = btn.getAttribute('data-jb-filter') || 'all';
                modal.querySelectorAll('[data-jb-filter]').forEach(function (b) {
                    b.classList.toggle('active', b === btn);
                });
                playUiSfx('click');
                refreshModalGrid();
            });
        });

        modal.querySelectorAll('[data-cg-vol]').forEach(function (sl) {
            sl.addEventListener('input', function () {
                setVolume(Number(sl.value) / 100);
            });
        });

        modal.querySelectorAll('[data-cg-seek]').forEach(function (sl) {
            sl.addEventListener('input', function () {
                if (!audioEl || !isFinite(audioEl.duration) || audioEl.duration <= 0) return;
                audioEl.currentTime = (Number(sl.value) / 1000) * audioEl.duration;
                state.currentTime = audioEl.currentTime;
                syncTimeUI();
            });
        });
    }

    /* ---------- Sync Helpers ---------- */
    function syncTimeUI() {
        var cur = (audioEl && isFinite(audioEl.currentTime)) ? audioEl.currentTime : state.currentTime;
        var dur = (audioEl && isFinite(audioEl.duration)) ? audioEl.duration : 0;
        var seekVal = dur > 0 ? Math.round((cur / dur) * 1000) : 0;

        document.querySelectorAll('[data-cg-time="cur"]').forEach(function (el) { el.textContent = fmtTime(cur); });
        document.querySelectorAll('[data-cg-time="dur"]').forEach(function (el) { el.textContent = fmtTime(dur); });
        document.querySelectorAll('[data-cg-seek]').forEach(function (sl) {
            if (document.activeElement !== sl) sl.value = String(seekVal);
        });
    }

    function syncVolumeSliders() {
        var pct = Math.round(state.volume * 100);
        document.querySelectorAll('[data-cg-vol]').forEach(function (sl) {
            if (document.activeElement !== sl) sl.value = String(pct);
        });
        if (gameAdapter && gameAdapter.slider) {
            if (document.activeElement !== gameAdapter.slider) gameAdapter.slider.value = String(pct);
            if (gameAdapter.output) gameAdapter.output.value = pct + '%';
        }
    }

    function syncGameAdapterUI() {
        if (!gameAdapter || !gameAdapter.button) return;
        var playing = Boolean(audioEl && !audioEl.paused && state.isPlaying);
        var btn = gameAdapter.button;
        btn.classList.toggle('playing', playing);
        btn.setAttribute('aria-pressed', String(playing));
        btn.setAttribute('aria-label', playing ? 'Pause music' : 'Play music');
        btn.title = playing ? 'Pause music' : 'Play music';
        btn.innerHTML = playing
            ? '<i class="fa-solid fa-volume-high"></i>'
            : '<i class="fa-solid fa-volume-xmark"></i>';

        syncVolumeSliders();

        var tr = getTrack(state.trackId) || pageTrack;
        if (gameAdapter.metaEl && tr) {
            var titleEl = gameAdapter.metaEl.querySelector('.cg-popout-track-name');
            var creditEl = gameAdapter.metaEl.querySelector('.cg-popout-credit');
            var swBtn = gameAdapter.metaEl.querySelector('[data-popout-sw]');
            if (titleEl) titleEl.textContent = tr.title + ' (' + tr.game + ')';
            if (creditEl) creditEl.textContent = tr.producer;
            if (swBtn) {
                swBtn.classList.toggle('is-on', state.siteWide);
                swBtn.setAttribute('aria-pressed', String(state.siteWide));
                swBtn.innerHTML = '<span class="cg-sitewide-dot"></span><span>Site-Wide: ' + (state.siteWide ? 'ON' : 'OFF') + '</span>';
            }
        }
    }

    function refreshAllUI() {
        syncHeaderTrigger();
        renderDock();
        syncGameAdapterUI();
        var modal = document.getElementById('cg-jb-modal');
        if (modal && !modal.classList.contains('hidden')) {
            renderJukeboxModal();
        }
    }

    /* ---------- Attach Game Audio (called by AtelierMedia.initMusic) ---------- */
    function attachGameAudio(options) {
        if (!options || !options.button || !options.audio) return false;

        var button = options.button;
        var audio = options.audio;
        if (button.__cgMusicAttached) {
            syncGameAdapterUI();
            return true;
        }
        button.__cgMusicAttached = true;
        var detectedTrack = pageTrack || getTrack(options.key);
        var trackId = detectedTrack ? detectedTrack.id : options.key;

        // Unlock this -dle game's soundtrack automatically on play/visit
        var newlyUnlocked = false;
        if (detectedTrack) {
            newlyUnlocked = unlockTrack(detectedTrack.id, 'game', false);
        }

        ensureAudioElement(audio);

        var control = button.closest('.cg-music-control');
        if (!control) {
            control = document.createElement('div');
            control.className = 'cg-music-control';
            button.parentNode.insertBefore(control, button);
            control.appendChild(button);
        }
        control.setAttribute('data-menu-label', 'Music');

        var popout = control.querySelector('.music-volume-popout');
        if (!popout) {
            popout = document.createElement('div');
            popout.className = 'music-volume-popout';
            popout.setAttribute('role', 'group');
            popout.setAttribute('aria-label', 'Background music volume');
            popout.innerHTML =
                '<label for="cg-game-vol-slider">Music volume</label>' +
                '<output class="music-volume-value" for="cg-game-vol-slider">' + Math.round(state.volume * 100) + '%</output>' +
                '<input id="cg-game-vol-slider" type="range" min="0" max="100" step="1" value="' + Math.round(state.volume * 100) + '" aria-label="Music volume">';
            control.appendChild(popout);
        }

        var slider = popout.querySelector('input[type="range"]');
        var output = popout.querySelector('output');
        if (slider) {
            slider.min = '0';
            slider.max = '100';
            slider.step = '1';
            slider.value = String(Math.round(state.volume * 100));
            if (output) output.value = slider.value + '%';
            slider.addEventListener('input', function () {
                setVolume(Number(slider.value) / 100);
            });
        }

        // Inject Now Playing + Producer Credit + Site-Wide toggle + Jukebox launcher into popout
        var metaEl = popout.querySelector('.cg-popout-meta');
        if (!metaEl) {
            metaEl = document.createElement('div');
            metaEl.className = 'cg-popout-meta';
            metaEl.innerHTML =
                '<div class="cg-popout-track-name"></div>' +
                '<div class="cg-popout-credit"></div>' +
                '<div class="cg-popout-row">' +
                    '<button type="button" class="cg-sitewide-toggle" data-popout-sw="1" title="Keep playing seamlessly across the entire site"></button>' +
                    '<button type="button" class="cg-dock-vault-btn" data-popout-jb="1">' + ICONS.disc + ' Jukebox</button>' +
                '</div>';
            popout.appendChild(metaEl);

            var swBtn = metaEl.querySelector('[data-popout-sw]');
            if (swBtn) {
                swBtn.addEventListener('click', function (e) {
                    e.stopPropagation();
                    setSiteWide(!state.siteWide);
                    playUiSfx('click');
                });
            }
            var jbBtn = metaEl.querySelector('[data-popout-jb]');
            if (jbBtn) {
                jbBtn.addEventListener('click', function (e) {
                    e.stopPropagation();
                    openJukeboxModal();
                    playUiSfx('open');
                });
            }
        }

        control.addEventListener('pointerenter', function () { control.classList.remove('pointer-away'); });
        control.addEventListener('pointerleave', function () { control.classList.add('pointer-away'); });
        control.addEventListener('focusin', function () { control.classList.remove('pointer-away'); });
        document.addEventListener('pointerdown', function (ev) {
            if (!control.contains(ev.target)) control.classList.add('pointer-away');
        });

        gameAdapter = {
            trackId: trackId,
            button: button,
            audio: audio,
            slider: slider,
            output: output,
            metaEl: metaEl,
            onPlaying: options.onPlaying,
            onBlocked: options.onBlocked,
            onError: options.onError
        };

        button.addEventListener('click', function () {
            if (audioEl && !audioEl.paused && state.isPlaying) {
                pauseMusic(true);
            } else {
                var target = (state.trackId && isUnlocked(state.trackId)) ? state.trackId : trackId;
                playTrack(target, { resumeTime: state.trackId === target ? state.currentTime : 0, fade: true });
            }
        });

        // Decide what plays on arrival at this -dle game:
        var carriedTrack = (state.siteWide && state.isPlaying && state.trackId && isUnlocked(state.trackId))
            ? getTrack(state.trackId)
            : null;

        if (carriedTrack && detectedTrack && carriedTrack.id !== detectedTrack.id) {
            // Seamlessly continue the carried-over track AND offer the choice to switch!
            var delta = state.savedAt > 0 ? clamp((Date.now() - state.savedAt) / 1000, 0, MAX_RESUME_DRIFT_SEC) : 0;
            activePromptTrackId = detectedTrack.id;
            playTrack(carriedTrack.id, { resumeTime: state.currentTime + delta, fade: true });
        } else if (carriedTrack && detectedTrack && carriedTrack.id === detectedTrack.id) {
            // Same track already playing -> seamless continuation, no prompt needed!
            var deltaSame = state.savedAt > 0 ? clamp((Date.now() - state.savedAt) / 1000, 0, MAX_RESUME_DRIFT_SEC) : 0;
            playTrack(detectedTrack.id, { resumeTime: state.currentTime + deltaSame, fade: true });
        } else if (!state.userPaused && detectedTrack) {
            // Fresh arrival with no site-wide playback active: start this game's soundtrack
            // (respecting legacy per-game disabled preference if user previously turned it off)
            var legacyKey = (options.key || detectedTrack.id) + '_music_enabled';
            var legacyPref = null;
            try { legacyPref = window.localStorage.getItem(legacyKey); } catch (_) { /* ignore */ }
            if (legacyPref !== 'false') {
                playTrack(detectedTrack.id, { restart: state.trackId !== detectedTrack.id, fade: true });
            } else {
                state.trackId = detectedTrack.id;
                syncGameAdapterUI();
            }
        } else if (detectedTrack) {
            // User previously paused music — offer subtle switch prompt if this is a brand-new track
            if (newlyUnlocked) {
                activePromptTrackId = detectedTrack.id;
            }
            syncGameAdapterUI();
            renderDock();
        }

        return true;
    }

    /* ---------- Boot Sequence on Every Page ---------- */
    function boot() {
        syncRetroactiveUnlocks(pageTrack ? pageTrack.id : '');
        mountHeaderTrigger();

        // Watch consent banner dismiss on index.html to slide dock smoothly
        if (isIndexPage) {
            var cb = document.getElementById('consent-banner');
            if (cb && typeof MutationObserver === 'function') {
                var mo = new MutationObserver(function () {
                    updateConsentOffset(document.getElementById('cg-music-dock'));
                });
                mo.observe(cb, { attributes: true, attributeFilter: ['class'] });
            }
            window.addEventListener('cg-hub-record-play', function () {
                refreshAllUI();
            });
            document.addEventListener('keydown', function (ev) {
                var activeEl = document.activeElement;
                var tag = activeEl ? activeEl.tagName : '';
                if (['INPUT', 'TEXTAREA', 'SELECT'].indexOf(tag) !== -1 || (activeEl && activeEl.isContentEditable)) return;
                if (document.querySelector('.modal-overlay:not(.hidden), .cgmp-overlay.open, .cgmp-result-overlay.open')) return;
                if ((ev.key === 'm' || ev.key === 'M') && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
                    ev.preventDefault();
                    var modal = document.getElementById('cg-jb-modal');
                    if (modal && !modal.classList.contains('hidden')) {
                        closeJukeboxModal();
                    } else {
                        openJukeboxModal();
                        playUiSfx('open');
                    }
                }
            });
        }

        // Handle any AtelierMedia.initMusic call that fired before cg-music.js loaded
        if (window.__cgMusicPendingAttach) {
            var pending = window.__cgMusicPendingAttach;
            window.__cgMusicPendingAttach = null;
            attachGameAudio(pending);
            return;
        }

        // If this is a -dle page, AtelierMedia.initMusic will call attachGameAudio().
        // Schedule a fallback unlock/boot in case a -dle page doesn't call initMusic.
        if (pageTrack) {
            setTimeout(function () {
                if (!gameAdapter) {
                    unlockTrack(pageTrack.id, 'game', false);
                    resumeIfSiteWide();
                }
            }, 400);
            return;
        }

        // Special handling for Songless (audio-clip guessing game)
        if (isSonglessPage) {
            if (state.siteWide && state.isPlaying && state.trackId) {
                state.pausedForSongless = true;
                state.isPlaying = false;
                persistState(false);
                showMusicToast('Background Music Paused', 'Paused automatically so you can hear Songless clips.');
            }
            refreshAllUI();
            return;
        }

        // Resuming from Songless onto another page
        if (state.pausedForSongless && state.siteWide && state.trackId && isUnlocked(state.trackId)) {
            state.pausedForSongless = false;
            state.isPlaying = true;
            state.savedAt = Date.now();
            persistState(false);
        }

        resumeIfSiteWide();
    }

    function resumeIfSiteWide() {
        if (state.siteWide && state.isPlaying && state.trackId && isUnlocked(state.trackId)) {
            var delta = state.savedAt > 0 ? clamp((Date.now() - state.savedAt) / 1000, 0, MAX_RESUME_DRIFT_SEC) : 0;
            playTrack(state.trackId, { resumeTime: state.currentTime + delta, fade: true });
        } else {
            refreshAllUI();
        }
    }

    // Cross-tab storage sync for unlocked vault, playback prefs, and storage clear
    window.addEventListener('storage', function (ev) {
        if (!ev || ev.key === null) {
            state = readState();
            if (audioEl && !audioEl.paused) {
                try { audioEl.pause(); } catch (_) { /* ignore */ }
            }
            applyVolumeImmediate();
            refreshAllUI();
            return;
        }
        if (ev.key === VAULT_KEY || ev.key === 'play_counts') {
            syncRetroactiveUnlocks();
            refreshAllUI();
        } else if (ev.key === STATE_KEY) {
            var next = readState();
            state.volume = next.volume;
            state.muted = next.muted;
            state.siteWide = next.siteWide;
            state.shuffle = next.shuffle;
            state.repeat = next.repeat;
            if (audioEl) {
                audioEl.loop = (state.repeat === 'one' || getUnlockedTracks().length <= 1);
            }
            applyVolumeImmediate();
            refreshAllUI();
        }
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot, { once: true });
    } else {
        boot();
    }

    /* ---------- Public API ---------- */
    window.CGMusic = {
        __initialized: true,
        TRACKS: TRACKS,
        getTrack: getTrack,
        isUnlocked: isUnlocked,
        isMastered: function (id) { return isTrackMastered(getTrack(id)); },
        getUnlockedTracks: getUnlockedTracks,
        getLockedTracks: getLockedTracks,
        getTokenInfo: getTokenInfo,
        unlockTrack: unlockTrack,
        playTrack: playTrack,
        pause: function () { pauseMusic(true); },
        togglePlay: togglePlay,
        next: function () { playNextTrack(1); },
        prev: function () { playNextTrack(-1); },
        setVolume: setVolume,
        setSiteWide: setSiteWide,
        duck: duck,
        restore: restore,
        openJukebox: openJukeboxModal,
        closeJukebox: closeJukeboxModal,
        attachGameAudio: attachGameAudio,
        getState: function () { return Object.assign({}, state); },
        refresh: refreshAllUI
    };
})(window, document);
