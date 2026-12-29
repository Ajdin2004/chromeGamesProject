/* ============================================================
   CHROMIUM GAMES · FREE P2P MULTIPLAYER SDK (shared/cg-mp.js)
   ------------------------------------------------------------
   Zero-cost WebRTC P2P multiplayer via PeerJS Cloud + Google/CF
   STUN servers, with automatic same-browser BroadcastChannel
   fast-path for instant local multi-tab play & offline testing.

   Features:
   - 2 to 4 players via Host Star Topology (auto-relay)
   - 4-character unambiguous room codes (e.g. K7M2)
   - 1-click private invite links (?room=K7M2) + auto-join
   - Homepage room probe (CGMP.probeRoom) for direct hub join
   - Unified Lobby UI (Versus + Co-op + room options)
   - Deterministic Mulberry32 PRNG (CGMP.createRng)
   - Floating live HUD (2P scores & 2-4P standings) + Rematch
   ============================================================ */
(function (window, document) {
    'use strict';

    if (window.CGMP) return;

    var CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    var PEER_PREFIX = 'cgmp-v1-';
    var BC_NAME = 'cgmp-local-bridge-v1';
    var PEERJS_URLS = [
        'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js',
        'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js'
    ];
    var ICE_SERVERS = [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun.cloudflare.com:3478' },
        { urls: 'stun:global.stun.twilio.com:3478' }
    ];
    var EMOTES = ['👋', '🔥', '👏', 'GG', '😮', '🤝'];
    var PLAYER_COLORS = ['#22c55e', '#38bdf8', '#f59e0b', '#e879f9'];

    var SVG_USERS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M22 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>';

    /* ---------- Auto-inject cg-mp.css ---------- */
    (function ensureCss() {
        try {
            if (!document || !document.querySelector) return;
            if (document.querySelector('link[data-cgmp-css], link[href*="cg-mp.css"]')) return;
            var src = '';
            var scripts = document.getElementsByTagName ? document.getElementsByTagName('script') : [];
            for (var i = scripts.length - 1; i >= 0; i--) {
                var s = scripts[i].getAttribute('src') || '';
                if (s.indexOf('cg-mp.js') !== -1) {
                    src = s.replace(/cg-mp\.js(\?.*)?$/, 'cg-mp.css');
                    break;
                }
            }
            if (!src) src = '../shared/cg-mp.css';
            var link = document.createElement('link');
            link.rel = 'stylesheet';
            link.href = src;
            link.setAttribute('data-cgmp-css', '1');
            var parent = document.head || document.documentElement;
            if (parent && parent.appendChild) parent.appendChild(link);
        } catch (e) { /* headless / minimal DOM */ }
    })();

    /* ---------- Deterministic Seeded PRNG (FNV-1a + Mulberry32) ---------- */
    function hashSeed(str) {
        var s = String(str == null ? '0' : str);
        var h = 0x811c9dc5;
        for (var i = 0; i < s.length; i++) {
            h ^= s.charCodeAt(i);
            h = (h + (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24)) >>> 0;
        }
        return h >>> 0;
    }

    function createRng(seed) {
        var a = (typeof seed === 'number' ? seed : hashSeed(seed)) >>> 0;
        var next = function () {
            a |= 0;
            a = (a + 0x6D2B79F5) | 0;
            var t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
        next.int = function (min, max) {
            return min + Math.floor(next() * (max - min + 1));
        };
        next.pick = function (arr) {
            if (!arr || !arr.length) return undefined;
            return arr[Math.floor(next() * arr.length)];
        };
        next.shuffle = function (arr) {
            var out = arr.slice();
            for (var i = out.length - 1; i > 0; i--) {
                var j = Math.floor(next() * (i + 1));
                var tmp = out[i]; out[i] = out[j]; out[j] = tmp;
            }
            return out;
        };
        return next;
    }

    function randomCode() {
        var out = '';
        var bytes = new Uint8Array(4);
        if (window.crypto && window.crypto.getRandomValues) {
            window.crypto.getRandomValues(bytes);
            for (var i = 0; i < 4; i++) out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
        } else {
            for (var j = 0; j < 4; j++) out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
        }
        return out;
    }

    function sanitizeCode(raw) {
        return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    }

    function makeSeed() {
        return Date.now().toString(36) + '-' + randomCode() + randomCode();
    }

    /* ---------- Player Identity (shared with index.html localStorage) ---------- */
    var tabId = 'p-' + Math.random().toString(36).slice(2, 10) + '-' + (Date.now() % 10000).toString(36);

    function sanitizeIcon(icon) {
        var s = typeof icon === 'string' ? icon.trim() : '';
        return /^fa-[a-z0-9-]+$/i.test(s) ? s : 'fa-gamepad';
    }

    function isSafeGameHref(href) {
        return typeof href === 'string' && /^(games|wordGames)\/[a-z0-9_-]+\.html$/i.test(href);
    }

    function sanitizeColor(color, fallback) {
        if (typeof color !== 'string') return fallback;
        var c = color.trim();
        if (/^(#[0-9a-f]{3,8}|(rgb|rgba|hsl|hsla)\([0-9.,%\s+-]+\)|var\(--[a-z0-9-]+\)|[a-z]{3,20})$/i.test(c)) {
            return c;
        }
        return fallback;
    }

    function sanitizeExtraHtml(rawHtml) {
        if (rawHtml == null || rawHtml === '') return '';
        var str = String(rawHtml);
        if (!document || !document.createElement) return escHtml(str);
        try {
            var tpl = document.createElement('template');
            tpl.innerHTML = str;
            var ALLOWED_TAGS = { DIV: 1, SPAN: 1, STRONG: 1, EM: 1, SMALL: 1, B: 1, I: 1, BR: 1 };
            var walk = function (node) {
                var children = Array.prototype.slice.call(node.childNodes || []);
                for (var i = 0; i < children.length; i++) {
                    var child = children[i];
                    if (child.nodeType === 3) continue; // text node
                    if (child.nodeType !== 1 || !ALLOWED_TAGS[child.tagName]) {
                        if (child.parentNode) child.parentNode.removeChild(child);
                        continue;
                    }
                    var attrs = Array.prototype.slice.call(child.attributes || []);
                    for (var a = 0; a < attrs.length; a++) {
                        var name = attrs[a].name.toLowerCase();
                        var val = attrs[a].value;
                        if (name === 'class') {
                            var cleanCls = val.split(/\s+/).filter(function (tok) {
                                return /^[a-z0-9_-]+$/i.test(tok);
                            }).join(' ');
                            if (cleanCls) child.setAttribute('class', cleanCls);
                            else child.removeAttribute('class');
                        } else if (name === 'title' || name === 'aria-label' || name === 'aria-hidden') {
                            child.setAttribute(name, val.slice(0, 120));
                        } else {
                            child.removeAttribute(attrs[a].name);
                        }
                    }
                    walk(child);
                }
            };
            walk(tpl.content);
            var wrap = document.createElement('div');
            wrap.appendChild(tpl.content.cloneNode(true));
            return wrap.innerHTML;
        } catch (e) {
            return escHtml(str);
        }
    }

    function getLocalPlayer() {
        var name = 'Player';
        var icon = 'fa-gamepad';
        try {
            name = (localStorage.getItem('cg_player_name') || '').trim() || ('Player_' + Math.floor(100 + Math.random() * 900));
            localStorage.setItem('cg_player_name', name);
            icon = sanitizeIcon(localStorage.getItem('cg_player_icon'));
        } catch (e) {
            name = 'Player_' + Math.floor(100 + Math.random() * 900);
        }
        return { id: tabId, name: name.slice(0, 20), icon: icon };
    }

    function savePlayerName(next) {
        var clean = String(next || '').trim().slice(0, 20);
        if (!clean) return getLocalPlayer().name;
        try { localStorage.setItem('cg_player_name', clean); } catch (e) { /* ignore */ }
        return clean;
    }

    function playSfx(cue) {
        try {
            if (window.CG && typeof window.CG.sfx === 'function') window.CG.sfx(cue);
        } catch (e) { /* ignore */ }
    }

    function showToast(msg, icon) {
        try {
            if (window.CG && typeof window.CG.toast === 'function') {
                window.CG.toast(msg, icon);
                return;
            }
        } catch (e) { /* ignore */ }
    }

    function escHtml(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    /* ---------- Lazy PeerJS Loader ---------- */
    var peerJsPromise = null;
    function loadPeerJs() {
        if (typeof window.Peer === 'function') return Promise.resolve(window.Peer);
        if (peerJsPromise) return peerJsPromise;
        peerJsPromise = new Promise(function (resolve, reject) {
            if (!document || !document.head || !document.createElement) {
                peerJsPromise = null;
                reject(new Error('WebRTC unavailable in headless mode'));
                return;
            }
            var idx = 0;
            function tryNext() {
                if (idx >= PEERJS_URLS.length) {
                    peerJsPromise = null;
                    reject(new Error('Could not load WebRTC library (check internet connection)'));
                    return;
                }
                var url = PEERJS_URLS[idx++];
                var sc = document.createElement('script');
                sc.src = url;
                sc.async = true;
                sc.onload = function () {
                    if (typeof window.Peer === 'function') resolve(window.Peer);
                    else tryNext();
                };
                sc.onerror = function () {
                    if (sc.remove) sc.remove();
                    tryNext();
                };
                document.head.appendChild(sc);
            }
            tryNext();
        });
        return peerJsPromise;
    }

    function createBroadcastChannelSafe() {
        try {
            if (typeof window.BroadcastChannel === 'function') {
                return new window.BroadcastChannel(BC_NAME);
            }
        } catch (e) { /* unsupported */ }
        return null;
    }

    /* ---------- SDK State ---------- */
    var adapter = null;
    var state = {
        phase: 'idle',          // idle | hosting | joining | lobby | playing
        role: null,             // 'host' | 'guest' | null
        code: '',
        transport: null,        // 'webrtc' | 'local' | 'mixed' | null
        mode: '1v1',
        options: {},
        seed: '',
        localId: tabId,
        hostId: null,
        localIndex: 0,
        localPlayer: getLocalPlayer(),
        peerPlayer: null,       // first remote player (backwards-compat for 2P)
        players: [],            // ordered array [{ id, name, icon, isHost, index, ready }]
        localReady: false,
        peerReady: false,       // backwards-compat summary for 2P
        localRematch: false,
        rematchCount: 0,
        rematchTotal: 2,
        pingMs: null,
        lastPongAt: 0,
        statusText: '',
        statusKind: 'info',     // info | ok | error
        hudCollapsed: false
    };

    var peerObj = null;
    var dataConn = null;        // Guest's single WebRTC connection to Host
    var localBc = null;
    var guestHostTabId = null;  // Guest's BroadcastChannel peer ID for Host
    var hostPeers = {};         // Host Star Topology map: peerId -> { id, transport, bcTabId, conn, player, rematch, lastPongAt, joinSeq }
    var hostJoinSeq = 0;
    var pingTimer = null;
    var joinTimeout = null;
    var localProbeTimer = null;
    var assetWaitTimer = null;
    var joinGen = 0;

    /* DOM references */
    var triggerBtn = null;
    var modalOverlay = null;
    var modalBody = null;
    var modalTitle = null;
    var hudEl = null;
    var resultOverlay = null;

    function getMaxPlayers() {
        var m = adapter && adapter.maxPlayers ? Number(adapter.maxPlayers) : 2;
        if (!isFinite(m) || m < 2) m = 2;
        if (m > 4) m = 4;
        return Math.floor(m);
    }

    function getDefaultOptions(cfg) {
        var opts = {};
        if (cfg && Array.isArray(cfg.options)) {
            for (var i = 0; i < cfg.options.length; i++) {
                var o = cfg.options[i];
                opts[o.id] = o.default !== undefined ? String(o.default) : (o.choices && o.choices[0] ? String(o.choices[0].value) : '');
            }
        }
        return opts;
    }

    function getInviteUrl(code) {
        try {
            var u = new URL(window.location.href);
            u.searchParams.set('room', code);
            return u.toString();
        } catch (e) {
            return (window.location ? window.location.pathname : '') + '?room=' + code;
        }
    }

    function clearRoomParamFromUrl() {
        try {
            if (!window.location || !window.history || !window.history.replaceState) return;
            var u = new URL(window.location.href);
            if (u.searchParams.has('room')) {
                u.searchParams.delete('room');
                window.history.replaceState({}, '', u.toString());
            }
        } catch (e) { /* ignore */ }
    }

    /* ---------- Player Roster Management ---------- */
    function clonePlayer(p) {
        if (!p || typeof p !== 'object') return null;
        var idx = (typeof p.index === 'number' && isFinite(p.index) && p.index >= 0) ? Math.floor(p.index) : 0;
        return {
            id: String(p.id || '').slice(0, 64),
            name: String(p.name || 'Player').slice(0, 20),
            icon: sanitizeIcon(p.icon),
            isHost: Boolean(p.isHost),
            index: idx,
            ready: Boolean(p.ready)
        };
    }

    function clonePlayersList(list) {
        var out = [];
        if (!Array.isArray(list)) return out;
        var cap = Math.min(list.length, 4);
        for (var i = 0; i < cap; i++) {
            var cp = clonePlayer(list[i]);
            if (cp) out.push(cp);
        }
        return out;
    }

    function syncCompatPlayerFields() {
        var localEntry = null;
        var firstRemote = null;
        for (var i = 0; i < state.players.length; i++) {
            var p = state.players[i];
            if (p.id === tabId) {
                localEntry = p;
            } else if (!firstRemote) {
                firstRemote = p;
            }
        }
        if (localEntry) {
            state.localIndex = localEntry.index;
            state.localPlayer = clonePlayer(localEntry);
            state.localReady = Boolean(localEntry.ready);
        }
        state.peerPlayer = firstRemote ? clonePlayer(firstRemote) : null;
        state.peerReady = firstRemote ? Boolean(firstRemote.ready) : false;
    }

    function rebuildHostPlayers(reindexGuests) {
        if (state.role !== 'host') return;
        var guestList = [];
        var ids = Object.keys(hostPeers);
        for (var i = 0; i < ids.length; i++) {
            guestList.push(hostPeers[ids[i]]);
        }
        guestList.sort(function (a, b) { return a.joinSeq - b.joinSeq; });

        var list = [{
            id: tabId,
            name: state.localPlayer.name,
            icon: state.localPlayer.icon || 'fa-gamepad',
            isHost: true,
            index: 0,
            ready: Boolean(state.localReady)
        }];

        for (var j = 0; j < guestList.length; j++) {
            var g = guestList[j];
            if (reindexGuests || typeof g.player.index !== 'number' || g.player.index < 1) {
                g.player.index = j + 1;
            }
            g.player.isHost = false;
            list.push(clonePlayer(g.player));
        }

        state.players = list;
        state.hostId = tabId;
        state.localIndex = 0;
        syncCompatPlayerFields();

        // Update host transport summary
        var hasLocal = false, hasWebrtc = false;
        for (var k = 0; k < guestList.length; k++) {
            if (guestList[k].transport === 'local') hasLocal = true;
            if (guestList[k].transport === 'webrtc') hasWebrtc = true;
        }
        state.transport = (hasLocal && hasWebrtc) ? 'mixed' : (hasLocal ? 'local' : (hasWebrtc ? 'webrtc' : null));
    }

    function applyGuestPlayers(list) {
        if (!Array.isArray(list)) return;
        state.players = clonePlayersList(list);
        for (var i = 0; i < state.players.length; i++) {
            if (state.players[i].isHost) state.hostId = state.players[i].id;
        }
        syncCompatPlayerFields();
    }

    function getHostPeerCount() {
        return Object.keys(hostPeers).length;
    }

    function findPlayerById(id) {
        for (var i = 0; i < state.players.length; i++) {
            if (state.players[i].id === id) return state.players[i];
        }
        return null;
    }

    /* ---------- Raw Send / Transport Cleanup ---------- */
    function sendToPeer(peerId, packet) {
        var peer = hostPeers[peerId];
        if (!peer) return false;
        if (peer.transport === 'local' && localBc && peer.bcTabId) {
            try {
                localBc.postMessage({
                    _cgmp: 1,
                    from: tabId,
                    to: peer.bcTabId,
                    code: state.code,
                    packet: packet
                });
                return true;
            } catch (e) { return false; }
        }
        if (peer.transport === 'webrtc' && peer.conn && peer.conn.open) {
            try {
                peer.conn.send(packet);
                return true;
            } catch (e) { return false; }
        }
        return false;
    }

    function broadcastFromHost(packet, excludePeerId) {
        var ids = Object.keys(hostPeers);
        var sentAny = false;
        for (var i = 0; i < ids.length; i++) {
            if (excludePeerId && ids[i] === excludePeerId) continue;
            if (sendToPeer(ids[i], packet)) sentAny = true;
        }
        return sentAny;
    }

    function rawSendToHost(packet) {
        if (state.transport === 'local' && localBc && guestHostTabId) {
            try {
                localBc.postMessage({
                    _cgmp: 1,
                    from: tabId,
                    to: guestHostTabId,
                    code: state.code,
                    packet: packet
                });
                return true;
            } catch (e) { return false; }
        }
        if (state.transport === 'webrtc' && dataConn && dataConn.open) {
            try {
                dataConn.send(packet);
                return true;
            } catch (e) { return false; }
        }
        return false;
    }

    function rawSendSystem(packet) {
        if (state.role === 'host') return broadcastFromHost(packet, null);
        if (state.role === 'guest') return rawSendToHost(packet);
        return false;
    }

    function stopTimers() {
        if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
        if (joinTimeout) { clearTimeout(joinTimeout); joinTimeout = null; }
        if (localProbeTimer) { clearTimeout(localProbeTimer); localProbeTimer = null; }
        if (assetWaitTimer) { clearInterval(assetWaitTimer); assetWaitTimer = null; }
    }

    function teardownTransport(notifyPeer) {
        joinGen++;
        if (notifyPeer) {
            if (state.role === 'host' && getHostPeerCount() > 0) {
                broadcastFromHost({ _sys: 'leave', reason: 'Host closed the room' }, null);
            } else if (state.role === 'guest' && state.transport) {
                rawSendToHost({ _sys: 'leave', id: tabId });
            }
        }
        stopTimers();
        var ids = Object.keys(hostPeers);
        for (var i = 0; i < ids.length; i++) {
            var p = hostPeers[ids[i]];
            if (p && p.conn) {
                try { p.conn.close(); } catch (e) { /* ignore */ }
            }
        }
        hostPeers = {};
        if (dataConn) {
            try { dataConn.close(); } catch (e) { /* ignore */ }
            dataConn = null;
        }
        if (peerObj) {
            try { peerObj.destroy(); } catch (e) { /* ignore */ }
            peerObj = null;
        }
        if (localBc) {
            try { localBc.close(); } catch (e) { /* ignore */ }
            localBc = null;
        }
        guestHostTabId = null;
        state.transport = null;
    }

    function startPingLoop() {
        if (pingTimer) return;
        state.lastPongAt = Date.now();
        pingTimer = setInterval(function () {
            if (state.role === 'host') {
                var ids = Object.keys(hostPeers);
                if (!ids.length) return;
                var now = Date.now();
                for (var i = 0; i < ids.length; i++) {
                    var pid = ids[i];
                    var peer = hostPeers[pid];
                    if (!peer) continue;
                    if (peer.transport === 'webrtc' && now - peer.lastPongAt > 14000) {
                        handleGuestDisconnectedOnHost(pid, (peer.player ? peer.player.name : 'Player') + ' timed out');
                        continue;
                    }
                    sendToPeer(pid, { _sys: 'ping', t: now });
                }
            } else if (state.role === 'guest') {
                if (!state.transport) return;
                if (state.transport === 'webrtc' && Date.now() - state.lastPongAt > 14000) {
                    handleHostDisconnectedOnGuest('Connection timed out');
                    return;
                }
                rawSendToHost({ _sys: 'ping', t: Date.now(), id: tabId });
            }
        }, 3000);
    }

    /* ---------- Context & Protocol Handling ---------- */
    function buildCtx() {
        var all = clonePlayersList(state.players);
        var local = clonePlayer(state.localPlayer) || { id: tabId, name: 'Player', icon: 'fa-gamepad', isHost: state.role === 'host', index: state.localIndex, ready: state.localReady };
        var peer = state.peerPlayer ? clonePlayer(state.peerPlayer) : null;
        return {
            role: state.role,
            isHost: state.role === 'host',
            code: state.code,
            mode: state.mode,
            options: Object.assign({}, state.options),
            seed: state.seed,
            rng: createRng(state.seed),
            localPlayer: local,
            peerPlayer: peer,
            localId: tabId,
            playerIndex: state.localIndex,
            players: all,
            playerCount: all.length || 1,
            send: sendGameMessage
        };
    }

    function syncLobbyStateToGuests() {
        if (state.role !== 'host') return;
        rebuildHostPlayers(state.phase !== 'playing');
        broadcastFromHost({
            _sys: 'lobby_sync',
            mode: state.mode,
            options: state.options,
            players: state.players,
            hostReady: state.localReady,
            hostPlayer: state.localPlayer
        }, null);
    }

    function getRematchTally() {
        var total = 1 + getHostPeerCount();
        var count = state.localRematch ? 1 : 0;
        var ids = Object.keys(hostPeers);
        for (var i = 0; i < ids.length; i++) {
            if (hostPeers[ids[i]].rematch) count++;
        }
        return { count: count, total: total };
    }

    function syncRematchFromHost() {
        if (state.role !== 'host') return;
        var tally = getRematchTally();
        state.rematchCount = tally.count;
        state.rematchTotal = tally.total;
        broadcastFromHost({
            _sys: 'rematch_sync',
            count: tally.count,
            total: tally.total
        }, null);
        updateResultRematchUI();
        if (tally.total >= 2 && tally.count >= tally.total) {
            triggerHostStartMatch();
        }
    }

    function handleIncomingPacket(packet, meta) {
        if (!packet || typeof packet !== 'object') return;
        meta = meta || {};

        if (packet._sys) {
            switch (packet._sys) {
                case 'hello':
                    if (state.role === 'host') {
                        // Ignore duplicate hello on an already-authenticated WebRTC connection
                        if (meta.transport === 'webrtc' && meta.peerId && hostPeers[meta.peerId] && hostPeers[meta.peerId].conn === meta.conn) {
                            return;
                        }
                        var maxP = getMaxPlayers();
                        var requestedId = (typeof packet.id === 'string' && packet.id.trim()) ? packet.id.trim().slice(0, 64) : '';
                        var senderId = meta.bcTabId || requestedId || (meta.conn && meta.conn.peer) || ('g-' + Math.random().toString(36).slice(2, 8));

                        if (packet.game && adapter && packet.game !== adapter.id) {
                            var wrongPkt = { _sys: 'wrong_game', expectedGame: adapter.id, expectedName: adapter.name, expectedHref: adapter.href };
                            if (meta.transport === 'local' && localBc && meta.bcTabId) {
                                localBc.postMessage({ _cgmp: 1, from: tabId, to: meta.bcTabId, code: state.code, packet: wrongPkt });
                            } else if (meta.conn && meta.conn.open) {
                                meta.conn.send(wrongPkt);
                            }
                            return;
                        }

                        // Prevent spoofing host's own ID or overwriting another live peer's slot
                        if (senderId === tabId || (hostPeers[senderId] && hostPeers[senderId].conn !== meta.conn && hostPeers[senderId].bcTabId !== meta.bcTabId)) {
                            senderId = 'g-' + Math.random().toString(36).slice(2, 10) + '-' + (++hostJoinSeq);
                        }

                        if (state.phase === 'playing' || (!hostPeers[senderId] && getHostPeerCount() >= maxP - 1)) {
                            var fullPkt = { _sys: 'room_full', maxPlayers: maxP };
                            if (meta.transport === 'local' && localBc && meta.bcTabId) {
                                localBc.postMessage({ _cgmp: 1, from: tabId, to: meta.bcTabId, code: state.code, packet: fullPkt });
                            } else if (meta.conn && meta.conn.open) {
                                meta.conn.send(fullPkt);
                                setTimeout(function () { try { meta.conn.close(); } catch (e) {} }, 250);
                            }
                            return;
                        }

                        var incoming = packet.player || { name: 'Friend', icon: 'fa-gamepad' };
                        var pName = String(incoming.name || 'Friend').trim().slice(0, 20) || 'Friend';
                        var pIcon = sanitizeIcon(incoming.icon);

                        if (typeof meta.onAssignPeerId === 'function') {
                            meta.onAssignPeerId(senderId);
                        }

                        hostPeers[senderId] = {
                            id: senderId,
                            transport: meta.transport || 'local',
                            bcTabId: meta.bcTabId || null,
                            conn: meta.conn || null,
                            player: {
                                id: senderId,
                                name: pName,
                                icon: pIcon,
                                isHost: false,
                                index: 0,
                                ready: false
                            },
                            rematch: false,
                            lastPongAt: Date.now(),
                            joinSeq: ++hostJoinSeq
                        };

                        state.phase = 'lobby';
                        rebuildHostPlayers(true);
                        var myEntry = hostPeers[senderId].player;

                        setStatus(pName + ' joined! (' + state.players.length + '/' + maxP + ' players)', 'ok');
                        sendToPeer(senderId, {
                            _sys: 'welcome',
                            game: adapter ? adapter.id : '',
                            hostId: tabId,
                            yourId: senderId,
                            yourIndex: myEntry.index,
                            maxPlayers: maxP,
                            players: state.players,
                            hostPlayer: state.localPlayer,
                            mode: state.mode,
                            options: state.options,
                            hostReady: state.localReady
                        });
                        // Notify all other guests of updated roster
                        broadcastFromHost({
                            _sys: 'lobby_sync',
                            mode: state.mode,
                            options: state.options,
                            players: state.players,
                            hostReady: state.localReady,
                            hostPlayer: state.localPlayer
                        }, senderId);

                        startPingLoop();
                        playSfx('open');
                        renderModal();
                        syncTriggerBtn();
                    }
                    break;

                case 'welcome':
                    state.hostId = packet.hostId || null;
                    state.mode = packet.mode || state.mode;
                    state.options = Object.assign({}, state.options, packet.options || {});
                    if (Array.isArray(packet.players) && packet.players.length) {
                        applyGuestPlayers(packet.players);
                    } else {
                        state.peerPlayer = packet.hostPlayer || { id: state.hostId || 'host', name: 'Host', icon: 'fa-gamepad', isHost: true, index: 0, ready: Boolean(packet.hostReady) };
                        state.localIndex = typeof packet.yourIndex === 'number' ? packet.yourIndex : 1;
                        state.players = [
                            clonePlayer(state.peerPlayer),
                            { id: tabId, name: state.localPlayer.name, icon: state.localPlayer.icon, isHost: false, index: state.localIndex, ready: false }
                        ];
                        syncCompatPlayerFields();
                    }
                    state.localReady = false;
                    state.phase = 'lobby';
                    var hostName = state.peerPlayer ? state.peerPlayer.name : 'Host';
                    setStatus('Connected to ' + hostName + '! (' + state.players.length + '/' + (packet.maxPlayers || getMaxPlayers()) + ' players)', 'ok');
                    startPingLoop();
                    playSfx('open');
                    renderModal();
                    syncTriggerBtn();
                    break;

                case 'wrong_game':
                    var safeExpectedName = String(packet.expectedName || packet.expectedGame || 'another game').slice(0, 40);
                    if (isSafeGameHref(packet.expectedHref) && window.location) {
                        setStatus('Room ' + state.code + ' is playing ' + safeExpectedName + '. Redirecting…', 'info');
                        renderModal();
                        var rel = packet.expectedHref;
                        var pth = window.location.pathname || '';
                        var target = pth.indexOf('/games/') !== -1 || pth.indexOf('/wordGames/') !== -1
                            ? '../' + rel + '?room=' + encodeURIComponent(state.code)
                            : rel + '?room=' + encodeURIComponent(state.code);
                        setTimeout(function () { window.location.href = target; }, 550);
                    } else {
                        teardownTransport(false);
                        state.phase = 'idle';
                        state.role = null;
                        setStatus('Room ' + state.code + ' is for ' + safeExpectedName + '.', 'error');
                        renderModal();
                        syncTriggerBtn();
                    }
                    break;

                case 'room_full':
                    teardownTransport(false);
                    state.phase = 'idle';
                    state.role = null;
                    var fullMax = packet.maxPlayers || getMaxPlayers();
                    setStatus('Room ' + state.code + ' is already full (' + fullMax + '/' + fullMax + ' players).', 'error');
                    renderModal();
                    syncTriggerBtn();
                    break;

                case 'lobby_sync':
                    if (state.role === 'guest') {
                        if (packet.mode) state.mode = packet.mode;
                        if (packet.options) state.options = Object.assign({}, state.options, packet.options);
                        if (Array.isArray(packet.players)) {
                            applyGuestPlayers(packet.players);
                        } else if (packet.hostPlayer) {
                            state.peerPlayer = packet.hostPlayer;
                            state.peerReady = Boolean(packet.hostReady);
                        }
                        renderModal();
                    }
                    break;

                case 'ready':
                    if (state.role === 'host') {
                        var rPeerId = meta.peerId || meta.bcTabId || packet.id;
                        var rp = hostPeers[rPeerId];
                        if (rp) {
                            rp.player.ready = Boolean(packet.ready);
                            if (packet.player && packet.player.name) {
                                var nextName = String(packet.player.name).trim().slice(0, 20);
                                if (nextName) rp.player.name = nextName;
                            }
                            playSfx('click');
                            syncLobbyStateToGuests();
                            renderModal();
                            checkAllReadyToLaunch();
                        }
                    }
                    break;

                case 'start_match':
                    state.mode = packet.mode || state.mode;
                    state.options = Object.assign({}, state.options, packet.options || {});
                    state.seed = packet.seed || makeSeed();
                    if (Array.isArray(packet.players) && packet.players.length) {
                        applyGuestPlayers(packet.players);
                    }
                    state.localRematch = false;
                    state.rematchCount = 0;
                    state.rematchTotal = state.players.length || 2;
                    launchMatchLocal();
                    break;

                case 'rematch_vote':
                    if (state.role === 'host') {
                        var vPeerId = meta.peerId || meta.bcTabId || packet.id;
                        var vp = hostPeers[vPeerId];
                        if (vp) {
                            vp.rematch = Boolean(packet.vote);
                            syncRematchFromHost();
                        }
                    }
                    break;

                case 'rematch_sync':
                    if (state.role === 'guest') {
                        state.rematchCount = Number(packet.count) || 0;
                        state.rematchTotal = Number(packet.total) || state.players.length || 2;
                        updateResultRematchUI();
                    }
                    break;

                case 'back_to_lobby':
                    if (state.phase !== 'playing' && state.phase !== 'lobby') break;
                    if (state.role === 'host') {
                        state.localReady = false;
                        var hIds = Object.keys(hostPeers);
                        for (var hi = 0; hi < hIds.length; hi++) {
                            hostPeers[hIds[hi]].player.ready = false;
                            hostPeers[hIds[hi]].rematch = false;
                        }
                        rebuildHostPlayers(true);
                        broadcastFromHost({ _sys: 'back_to_lobby', players: state.players }, meta.peerId || meta.bcTabId || null);
                    } else if (Array.isArray(packet.players)) {
                        applyGuestPlayers(packet.players);
                    }
                    hideResultOverlay();
                    hideHud();
                    state.phase = 'lobby';
                    state.localReady = false;
                    setStatus('Returned to room lobby.', 'info');
                    openModal();
                    break;

                case 'peer_left':
                    if (state.role === 'guest') {
                        var leftName = String(packet.leftName || 'A player').slice(0, 20);
                        var leftId = packet.leftId || null;
                        if (Array.isArray(packet.players)) applyGuestPlayers(packet.players);
                        showToast(leftName + ' left the room', 'fa-plug-circle-xmark');
                        if (state.phase === 'playing') {
                            if (adapter && typeof adapter.onPeerLeave === 'function') {
                                try { adapter.onPeerLeave(buildCtx(), leftId); } catch (e) { /* ignore */ }
                            }
                        } else {
                            setStatus(leftName + ' left the lobby.', 'info');
                            renderModal();
                        }
                        syncTriggerBtn();
                    }
                    break;

                case 'emote':
                    var emotePeerId = state.role === 'host'
                        ? (meta.peerId || meta.bcTabId)
                        : (packet.id || meta.peerId);
                    var safeEmote = String(packet.emote || '👋').slice(0, 16);
                    var senderEmoteName;
                    if (state.role === 'host') {
                        var hostEp = emotePeerId ? hostPeers[emotePeerId] : null;
                        if (!hostEp) break;
                        senderEmoteName = hostEp.player ? hostEp.player.name : 'Peer';
                    } else {
                        var ep = emotePeerId ? findPlayerById(emotePeerId) : null;
                        senderEmoteName = ep ? ep.name : String(packet.fromName || (state.peerPlayer ? state.peerPlayer.name : 'Peer')).slice(0, 20);
                    }
                    showFloatingEmote(senderEmoteName + ': ' + safeEmote);
                    playSfx('pop');
                    if (state.role === 'host') {
                        broadcastFromHost({
                            _sys: 'emote',
                            emote: safeEmote,
                            fromName: senderEmoteName,
                            id: emotePeerId
                        }, emotePeerId);
                    }
                    break;

                case 'ping':
                    if (state.role === 'host') {
                        var pFrom = meta.peerId || meta.bcTabId || packet.id;
                        if (pFrom && hostPeers[pFrom]) {
                            hostPeers[pFrom].lastPongAt = Date.now();
                            sendToPeer(pFrom, { _sys: 'pong', t: packet.t });
                        }
                    } else {
                        rawSendToHost({ _sys: 'pong', t: packet.t, id: tabId });
                    }
                    break;

                case 'pong':
                    if (state.role === 'host') {
                        var pongFrom = meta.peerId || meta.bcTabId || packet.id;
                        if (pongFrom && hostPeers[pongFrom]) {
                            hostPeers[pongFrom].lastPongAt = Date.now();
                        }
                    } else {
                        state.lastPongAt = Date.now();
                    }
                    if (typeof packet.t === 'number' && isFinite(packet.t)) {
                        state.pingMs = Math.max(1, Math.round((Date.now() - packet.t) / 2));
                        updateHudPing();
                    }
                    break;

                case 'leave':
                    if (state.role === 'host') {
                        var leaveId = meta.peerId || meta.bcTabId || packet.id;
                        if (leaveId && hostPeers[leaveId]) {
                            var lname = hostPeers[leaveId].player ? hostPeers[leaveId].player.name : 'Player';
                            handleGuestDisconnectedOnHost(leaveId, lname + ' left the room');
                        }
                    } else {
                        handleHostDisconnectedOnGuest(String(packet.reason || 'Host left the room').slice(0, 80));
                    }
                    break;
            }
            return;
        }

        if (packet._game && state.phase === 'playing') {
            var fromId = state.role === 'host'
                ? (meta.peerId || meta.bcTabId || null)
                : (packet.fromId || meta.peerId || state.hostId);

            if (state.role === 'host') {
                if (!fromId || !hostPeers[fromId]) return;
                // Star topology relay: Host delivers locally & relays to other guests unless toHostOnly or targeted elsewhere
                if (packet.to && packet.to !== tabId) {
                    if (hostPeers[packet.to]) {
                        sendToPeer(packet.to, { _game: 1, type: packet.type, payload: packet.payload, fromId: fromId });
                    }
                    return;
                }
                if (adapter && typeof adapter.onMessage === 'function') {
                    try {
                        adapter.onMessage(packet.type, packet.payload, buildCtx(), fromId);
                    } catch (err) {
                        console.error('[CGMP] onMessage error:', err);
                    }
                }
                if (!packet.toHostOnly && !packet.to) {
                    broadcastFromHost({
                        _game: 1,
                        type: packet.type,
                        payload: packet.payload,
                        fromId: fromId
                    }, fromId);
                }
            } else {
                if (adapter && typeof adapter.onMessage === 'function') {
                    try {
                        adapter.onMessage(packet.type, packet.payload, buildCtx(), fromId);
                    } catch (err) {
                        console.error('[CGMP] onMessage error:', err);
                    }
                }
            }
        }
    }

    function sendGameMessage(type, payload, opts) {
        if (state.phase !== 'playing') return false;
        opts = opts || {};
        if (state.role === 'host') {
            var hostPkt = { _game: 1, type: type, payload: payload, fromId: tabId };
            if (opts.to) return sendToPeer(opts.to, hostPkt);
            return broadcastFromHost(hostPkt, null);
        }
        if (state.role === 'guest') {
            var guestPkt = { _game: 1, type: type, payload: payload, fromId: tabId };
            if (opts.toHostOnly) guestPkt.toHostOnly = true;
            if (opts.to) guestPkt.to = opts.to;
            return rawSendToHost(guestPkt);
        }
        return false;
    }

    function checkAllReadyToLaunch() {
        if (state.role !== 'host' || state.phase !== 'lobby') return;
        if (state.players.length < 2) return;
        for (var i = 0; i < state.players.length; i++) {
            if (!state.players[i].ready) return;
        }
        triggerHostStartMatch();
    }

    function triggerHostStartMatch() {
        if (state.role !== 'host' || getHostPeerCount() < 1) return;
        var seed = makeSeed();
        state.seed = seed;
        state.localRematch = false;
        var ids = Object.keys(hostPeers);
        for (var i = 0; i < ids.length; i++) {
            hostPeers[ids[i]].rematch = false;
        }
        rebuildHostPlayers(true);
        state.rematchCount = 0;
        state.rematchTotal = state.players.length;
        broadcastFromHost({
            _sys: 'start_match',
            mode: state.mode,
            options: state.options,
            seed: seed,
            players: state.players
        }, null);
        launchMatchLocal();
    }

    function launchMatchLocal() {
        var checkReady = function () {
            if (!adapter || typeof adapter.isAssetsReady !== 'function') return true;
            try { return Boolean(adapter.isAssetsReady()); } catch (e) { return true; }
        };
        var begin = function () {
            if (state.phase === 'idle') return;
            state.phase = 'playing';
            hideResultOverlay();
            closeModal();
            showHud();
            syncTriggerBtn();
            playSfx('levelup');
            if (adapter && typeof adapter.onStart === 'function') {
                try {
                    adapter.onStart(buildCtx());
                } catch (err) {
                    console.error('[CGMP] onStart error:', err);
                }
            }
        };
        if (checkReady()) {
            begin();
        } else {
            setStatus('Waiting for game assets to finish loading…', 'info');
            renderModal();
            if (assetWaitTimer) clearInterval(assetWaitTimer);
            var waited = 0;
            assetWaitTimer = setInterval(function () {
                waited += 150;
                if (checkReady() || waited > 15000) {
                    clearInterval(assetWaitTimer);
                    assetWaitTimer = null;
                    begin();
                }
            }, 150);
        }
    }

    function handleGuestDisconnectedOnHost(peerId, reason) {
        var peer = hostPeers[peerId];
        if (!peer) return;
        var leftName = peer.player ? peer.player.name : 'Player';
        if (peer.conn) {
            try { peer.conn.close(); } catch (e) { /* ignore */ }
        }
        delete hostPeers[peerId];

        var wasPlaying = state.phase === 'playing';
        var remainingGuests = getHostPeerCount();
        rebuildHostPlayers(!wasPlaying);

        if (remainingGuests > 0) {
            // Other guests still connected
            if (wasPlaying) {
                broadcastFromHost({ _sys: 'peer_left', leftId: peerId, leftName: leftName, players: state.players }, null);
                showToast(reason, 'fa-plug-circle-xmark');
                if (adapter && typeof adapter.onPeerLeave === 'function') {
                    try { adapter.onPeerLeave(buildCtx(), peerId); } catch (e) { /* ignore */ }
                }
                syncRematchFromHost();
            } else {
                syncLobbyStateToGuests();
                setStatus(reason + '. (' + state.players.length + '/' + getMaxPlayers() + ' players)', 'info');
                showToast(reason, 'fa-plug-circle-xmark');
                renderModal();
            }
            syncTriggerBtn();
            return;
        }

        // Last guest left — room returns to hosting state
        stopTimers();
        state.localReady = false;
        state.pingMs = null;
        rebuildHostPlayers(true);

        if (wasPlaying) {
            hideHud();
            hideResultOverlay();
            if (adapter && typeof adapter.onPeerLeave === 'function') {
                try { adapter.onPeerLeave(buildCtx(), peerId); } catch (e) { /* ignore */ }
            }
        }

        if (peerObj || localBc) {
            state.phase = 'hosting';
            setStatus(reason + '. Room ' + state.code + ' is still open — waiting for players to join.', 'error');
            showToast(reason, 'fa-plug-circle-xmark');
            if (wasPlaying) openModal();
            else renderModal();
        } else {
            teardownTransport(false);
            state.phase = 'idle';
            state.role = null;
            state.code = '';
            setStatus(reason + '.', 'error');
            if (wasPlaying) openModal();
            else renderModal();
        }
        syncTriggerBtn();
    }

    function handleHostDisconnectedOnGuest(reason) {
        var wasPlaying = state.phase === 'playing';
        teardownTransport(false);
        state.players = [];
        state.peerPlayer = null;
        state.peerReady = false;
        state.localReady = false;
        state.pingMs = null;
        state.phase = 'idle';
        state.role = null;
        state.code = '';
        state.hostId = null;

        if (wasPlaying) {
            hideHud();
            hideResultOverlay();
            if (adapter && typeof adapter.onPeerLeave === 'function') {
                try { adapter.onPeerLeave(buildCtx(), null); } catch (e) { /* ignore */ }
            }
        }

        setStatus(reason + '.', 'error');
        showToast(reason, 'fa-plug-circle-xmark');
        if (wasPlaying) openModal();
        else renderModal();
        syncTriggerBtn();
    }

    /* ---------- Host & Join Implementation ---------- */
    function setStatus(text, kind) {
        state.statusText = text || '';
        state.statusKind = kind || 'info';
    }

    function attachLocalHostBridge(code) {
        localBc = createBroadcastChannelSafe();
        if (!localBc) return;
        localBc.onmessage = function (ev) {
            var msg = ev.data;
            if (!msg || !msg._cgmp || msg.from === tabId || msg.code !== code) return;

            // Homepage room lookup probe
            if (msg.probe) {
                localBc.postMessage({
                    _cgmp: 1,
                    from: tabId,
                    to: msg.from,
                    code: code,
                    probeReply: {
                        game: adapter ? adapter.id : '',
                        name: adapter ? adapter.name : '',
                        href: adapter ? adapter.href : '',
                        hostName: state.localPlayer.name,
                        mode: state.mode,
                        playerCount: state.players.length || 1,
                        maxPlayers: getMaxPlayers()
                    }
                });
                return;
            }

            if (msg.joinRequest) {
                var maxP = getMaxPlayers();
                if (state.phase === 'playing' || (!hostPeers[msg.from] && getHostPeerCount() >= maxP - 1)) {
                    localBc.postMessage({
                        _cgmp: 1,
                        from: tabId,
                        to: msg.from,
                        code: code,
                        roomFull: true,
                        maxPlayers: maxP
                    });
                    return;
                }
                localBc.postMessage({
                    _cgmp: 1,
                    from: tabId,
                    to: msg.from,
                    code: code,
                    joinAccepted: true
                });
                return;
            }

            if (msg.to === tabId && msg.packet) {
                var knownPeer = hostPeers[msg.from];
                if (knownPeer || (msg.packet._sys === 'hello')) {
                    handleIncomingPacket(msg.packet, {
                        transport: 'local',
                        bcTabId: msg.from,
                        peerId: msg.from
                    });
                }
            }
        };
    }

    function createRoom(attempt) {
        var tries = attempt || 0;
        if (tries === 0) {
            teardownTransport(false);
            state.localPlayer = getLocalPlayer();
            state.role = 'host';
            state.hostId = tabId;
            state.phase = 'hosting';
            state.localReady = false;
            state.localRematch = false;
            hostPeers = {};
            hostJoinSeq = 0;
            rebuildHostPlayers(true);
        }
        var code = randomCode();
        state.code = code;
        setStatus('Opening room ' + code + '…', 'info');
        renderModal();
        syncTriggerBtn();

        // Always enable instant same-browser BroadcastChannel alongside WebRTC
        if (localBc) { try { localBc.close(); } catch (e) {} localBc = null; }
        attachLocalHostBridge(code);

        loadPeerJs().then(function (PeerCtor) {
            if ((state.phase !== 'hosting' && state.phase !== 'lobby') || state.code !== code) return;
            var p = new PeerCtor(PEER_PREFIX + code, {
                debug: 0,
                config: { iceServers: ICE_SERVERS }
            });
            peerObj = p;

            p.on('open', function () {
                if (peerObj !== p) return;
                if (state.phase === 'hosting') {
                    var maxP = getMaxPlayers();
                    setStatus('Room ' + code + ' is live! Share the code or invite link (up to ' + maxP + ' players).', 'ok');
                    renderModal();
                }
            });

            p.on('connection', function (conn) {
                if (peerObj !== p) { conn.close(); return; }
                var connPeerId = null;
                var wired = false;
                var onDrop = function (msg) {
                    if (connPeerId && hostPeers[connPeerId] && hostPeers[connPeerId].conn === conn) {
                        var nm = hostPeers[connPeerId].player ? hostPeers[connPeerId].player.name : 'Player';
                        handleGuestDisconnectedOnHost(connPeerId, nm + ' ' + msg);
                    }
                };
                conn.on('close', function () { onDrop('disconnected'); });
                conn.on('error', function () { onDrop('lost connection'); });

                var wireOpen = function () {
                    if (wired) return;
                    wired = true;
                    // Check if this is a lightweight homepage probe vs real game join
                    if (conn.metadata && conn.metadata.probe) {
                        conn.send({
                            _probeReply: {
                                game: adapter ? adapter.id : '',
                                name: adapter ? adapter.name : '',
                                href: adapter ? adapter.href : '',
                                hostName: state.localPlayer.name,
                                mode: state.mode,
                                playerCount: state.players.length || 1,
                                maxPlayers: getMaxPlayers()
                            }
                        });
                        setTimeout(function () { try { conn.close(); } catch (e) {} }, 400);
                        return;
                    }
                    var maxP = getMaxPlayers();
                    if (state.phase === 'playing' || getHostPeerCount() >= maxP - 1) {
                        conn.send({ _sys: 'room_full', maxPlayers: maxP });
                        setTimeout(function () { try { conn.close(); } catch (e) {} }, 250);
                        return;
                    }
                    conn.on('data', function (pkt) {
                        handleIncomingPacket(pkt, {
                            transport: 'webrtc',
                            conn: conn,
                            peerId: connPeerId,
                            onAssignPeerId: function (assigned) {
                                if (!connPeerId) connPeerId = assigned;
                            }
                        });
                    });
                };
                if (conn.open) wireOpen();
                else conn.on('open', wireOpen);
            });

            p.on('error', function (err) {
                if (peerObj !== p) return;
                if (err && err.type === 'unavailable-id' && tries < 5) {
                    try { p.destroy(); } catch (e) {}
                    peerObj = null;
                    createRoom(tries + 1);
                    return;
                }
                setStatus('Online relay unavailable (' + (err && err.type ? err.type : 'network') + '). Same-browser tab play still works with code ' + code + '!', 'error');
                renderModal();
            });
        }).catch(function () {
            if (state.phase === 'hosting') {
                setStatus('Room ' + code + ' ready for same-browser tabs (WebRTC relay offline).', 'info');
                renderModal();
            }
        });
        return code;
    }

    function joinRoom(rawCode) {
        var code = sanitizeCode(rawCode);
        if (code.length !== 4) {
            setStatus('Enter a 4-character room code (e.g. K7M2).', 'error');
            renderModal();
            return false;
        }
        teardownTransport(false);
        state.localPlayer = getLocalPlayer();
        state.role = 'guest';
        state.code = code;
        state.phase = 'joining';
        state.players = [];
        state.peerPlayer = null;
        state.localReady = false;
        state.peerReady = false;
        setStatus('Connecting to room ' + code + '…', 'info');
        renderModal();
        syncTriggerBtn();

        // Step 1: Try instant same-browser BroadcastChannel (240ms probe)
        var myGen = joinGen;
        var bc = createBroadcastChannelSafe();
        var connectedLocally = false;
        var abortedLocally = false;

        function startWebRtcJoin() {
            localProbeTimer = null;
            if (myGen !== joinGen || connectedLocally || abortedLocally || state.phase !== 'joining' || state.code !== code) return;
            if (bc) {
                try { bc.close(); } catch (e) {}
                if (localBc === bc) localBc = null;
                bc = null;
            }

            loadPeerJs().then(function (PeerCtor) {
                if (myGen !== joinGen || state.phase !== 'joining' || state.code !== code) return;
                var p = new PeerCtor(undefined, {
                    debug: 0,
                    config: { iceServers: ICE_SERVERS }
                });
                peerObj = p;

                joinTimeout = setTimeout(function () {
                    if (myGen === joinGen && state.phase === 'joining') {
                        teardownTransport(false);
                        state.phase = 'idle';
                        state.role = null;
                        setStatus('Could not reach room ' + code + '. Double-check the code or ask the host to recreate.', 'error');
                        renderModal();
                        syncTriggerBtn();
                    }
                }, 12000);

                p.on('open', function () {
                    if (peerObj !== p || myGen !== joinGen) return;
                    var conn = p.connect(PEER_PREFIX + code, { reliable: true, serialization: 'json' });
                    dataConn = conn;
                    var sentHello = false;
                    var onGuestOpen = function () {
                        if (sentHello || dataConn !== conn || myGen !== joinGen) return;
                        sentHello = true;
                        if (joinTimeout) { clearTimeout(joinTimeout); joinTimeout = null; }
                        state.transport = 'webrtc';
                        conn.send({
                            _sys: 'hello',
                            id: tabId,
                            game: adapter ? adapter.id : '',
                            player: state.localPlayer
                        });
                    };
                    if (conn.open) onGuestOpen();
                    else conn.on('open', onGuestOpen);
                    conn.on('data', function (pkt) {
                        handleIncomingPacket(pkt, { transport: 'webrtc', conn: conn });
                    });
                    conn.on('close', function () {
                        if (dataConn === conn && state.phase !== 'idle') {
                            handleHostDisconnectedOnGuest('Host closed the room');
                        }
                    });
                    conn.on('error', function () {
                        if (dataConn === conn && state.phase !== 'idle') {
                            handleHostDisconnectedOnGuest('Connection error');
                        }
                    });
                });

                p.on('error', function (err) {
                    if (peerObj !== p) return;
                    if (joinTimeout) { clearTimeout(joinTimeout); joinTimeout = null; }
                    teardownTransport(false);
                    state.phase = 'idle';
                    state.role = null;
                    var msg = (err && err.type === 'peer-unavailable')
                        ? 'Room ' + code + ' was not found. Check the 4-character code.'
                        : 'Could not connect (' + (err && err.type ? err.type : 'network error') + ').';
                    setStatus(msg, 'error');
                    renderModal();
                    syncTriggerBtn();
                });
            }).catch(function (err) {
                if (myGen !== joinGen) return;
                state.phase = 'idle';
                state.role = null;
                setStatus((err && err.message) || 'Unable to connect online.', 'error');
                renderModal();
                syncTriggerBtn();
            });
        }

        if (bc) {
            localBc = bc;
            bc.onmessage = function (ev) {
                var msg = ev.data;
                if (myGen !== joinGen || !msg || !msg._cgmp || msg.to !== tabId || msg.code !== code) return;
                if (msg.roomFull && !connectedLocally) {
                    abortedLocally = true;
                    teardownTransport(false);
                    state.phase = 'idle';
                    state.role = null;
                    var mx = msg.maxPlayers || getMaxPlayers();
                    setStatus('Room ' + code + ' is already full (' + mx + '/' + mx + ' players).', 'error');
                    renderModal();
                    syncTriggerBtn();
                    return;
                }
                if (msg.joinAccepted && !connectedLocally) {
                    connectedLocally = true;
                    if (localProbeTimer) { clearTimeout(localProbeTimer); localProbeTimer = null; }
                    guestHostTabId = msg.from;
                    state.transport = 'local';
                    state.pingMs = 1;
                    rawSendToHost({
                        _sys: 'hello',
                        id: tabId,
                        game: adapter ? adapter.id : '',
                        player: state.localPlayer
                    });
                    return;
                }
                if (connectedLocally && msg.from === guestHostTabId && msg.packet) {
                    handleIncomingPacket(msg.packet, { transport: 'local', bcTabId: msg.from });
                }
            };
            bc.postMessage({ _cgmp: 1, from: tabId, code: code, joinRequest: true });
            localProbeTimer = setTimeout(startWebRtcJoin, 240);
        } else {
            startWebRtcJoin();
        }
        return true;
    }

    function setReady(readyVal) {
        if (state.phase !== 'lobby') return;
        state.localReady = readyVal === undefined ? !state.localReady : Boolean(readyVal);
        playSfx('click');
        if (state.role === 'host') {
            syncLobbyStateToGuests();
            renderModal();
            checkAllReadyToLaunch();
        } else if (state.role === 'guest') {
            rawSendToHost({ _sys: 'ready', id: tabId, ready: state.localReady, player: state.localPlayer });
            for (var i = 0; i < state.players.length; i++) {
                if (state.players[i].id === tabId) state.players[i].ready = state.localReady;
            }
            renderModal();
        }
    }

    function voteRematch(voteVal) {
        if (state.phase !== 'playing') return;
        state.localRematch = voteVal === undefined ? !state.localRematch : Boolean(voteVal);
        playSfx('click');
        if (state.role === 'host') {
            syncRematchFromHost();
        } else if (state.role === 'guest') {
            rawSendToHost({ _sys: 'rematch_vote', id: tabId, vote: state.localRematch });
            updateResultRematchUI();
        }
    }

    /* ---------- Homepage Room Probe (for index.html Join Room) ---------- */
    function sanitizeProbeReply(raw) {
        if (!raw || typeof raw !== 'object' || !isSafeGameHref(raw.href)) return null;
        return {
            game: String(raw.game || '').slice(0, 40),
            name: String(raw.name || '').slice(0, 40),
            href: raw.href,
            hostName: String(raw.hostName || 'Host').slice(0, 20),
            mode: String(raw.mode || '1v1').slice(0, 24),
            playerCount: Math.max(1, Math.min(4, parseInt(raw.playerCount, 10) || 1)),
            maxPlayers: Math.max(2, Math.min(4, parseInt(raw.maxPlayers, 10) || 2))
        };
    }

    function probeRoom(rawCode) {
        var code = sanitizeCode(rawCode);
        if (code.length !== 4) return Promise.reject(new Error('Enter a 4-character room code.'));

        return new Promise(function (resolve, reject) {
            var settled = false;
            var done = function (ok, val) {
                if (settled) return;
                settled = true;
                if (ok) resolve(val);
                else reject(val);
            };

            // 1. Check same-browser BroadcastChannel first
            var bc = createBroadcastChannelSafe();
            if (bc) {
                bc.onmessage = function (ev) {
                    var msg = ev.data;
                    if (msg && msg._cgmp && msg.to === tabId && msg.code === code && msg.probeReply) {
                        var safeLocal = sanitizeProbeReply(msg.probeReply);
                        try { bc.close(); } catch (e) {}
                        if (safeLocal) done(true, safeLocal);
                        else done(false, new Error('Room ' + code + ' returned an invalid game target.'));
                    }
                };
                bc.postMessage({ _cgmp: 1, from: tabId, code: code, probe: true });
            }

            // 2. Fallback to PeerJS cloud probe
            setTimeout(function () {
                if (settled) return;
                if (bc) { try { bc.close(); } catch (e) {} }
                loadPeerJs().then(function (PeerCtor) {
                    if (settled) return;
                    var p = new PeerCtor(undefined, { debug: 0, config: { iceServers: ICE_SERVERS } });
                    var timer = setTimeout(function () {
                        try { p.destroy(); } catch (e) {}
                        done(false, new Error('Room ' + code + ' did not respond.'));
                    }, 9000);

                    p.on('open', function () {
                        if (settled) { try { p.destroy(); } catch (e) {} return; }
                        var conn = p.connect(PEER_PREFIX + code, { reliable: true, metadata: { probe: true } });
                        conn.on('data', function (pkt) {
                            if (pkt && pkt._probeReply) {
                                clearTimeout(timer);
                                var safeRemote = sanitizeProbeReply(pkt._probeReply);
                                try { conn.close(); p.destroy(); } catch (e) {}
                                if (safeRemote) done(true, safeRemote);
                                else done(false, new Error('Room ' + code + ' returned an invalid game target.'));
                            }
                        });
                        conn.on('close', function () {
                            if (!settled) {
                                clearTimeout(timer);
                                try { p.destroy(); } catch (e) {}
                                done(false, new Error('Room ' + code + ' closed before responding.'));
                            }
                        });
                        conn.on('error', function () {
                            clearTimeout(timer);
                            try { p.destroy(); } catch (e) {}
                            done(false, new Error('Room ' + code + ' not found.'));
                        });
                    });
                    p.on('error', function () {
                        clearTimeout(timer);
                        try { p.destroy(); } catch (e) {}
                        done(false, new Error('Room ' + code + ' not found.'));
                    });
                }).catch(function (err) {
                    done(false, err);
                });
            }, 220);
        });
    }

    function leaveRoom(silent) {
        var wasPlaying = state.phase === 'playing';
        teardownTransport(true);
        state.phase = 'idle';
        state.role = null;
        state.code = '';
        state.hostId = null;
        state.players = [];
        state.peerPlayer = null;
        state.localReady = false;
        state.peerReady = false;
        state.localRematch = false;
        state.rematchCount = 0;
        state.pingMs = null;
        clearRoomParamFromUrl();
        hideHud();
        hideResultOverlay();
        syncTriggerBtn();
        if (wasPlaying && adapter && typeof adapter.onExit === 'function') {
            try { adapter.onExit(); } catch (e) { /* ignore */ }
        }
        if (!silent) {
            setStatus('', 'info');
            renderModal();
        }
    }

    /* ---------- UI Construction: Topbar Trigger, Lobby Modal, HUD, Result ---------- */
    function mountTriggerButton() {
        if (!adapter || triggerBtn || !document || !document.querySelector || !document.body) return;
        var container = null;
        if (adapter.mountTarget) {
            container = typeof adapter.mountTarget === 'string'
                ? document.querySelector(adapter.mountTarget)
                : adapter.mountTarget;
        }
        if (!container) {
            container = document.querySelector('.cg-topbar-actions')
                || document.querySelector('.header-actions')
                || document.querySelector('.header-controls')
                || document.querySelector('header.hud-bar .hud-right')
                || document.querySelector('header.header-bar');
        }
        if (!container) {
            container = document.createElement('div');
            container.style.cssText = 'position:fixed;top:12px;right:12px;z-index:7000;display:flex;gap:8px;';
            document.body.appendChild(container);
        }

        var maxP = getMaxPlayers();
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'cgmp-open-btn';
        btn.className = 'cgmp-trigger-btn';
        btn.title = maxP > 2 ? ('Play 2–' + maxP + 'P Online or Co-op') : 'Play Co-op or Multiplayer';
        btn.setAttribute('aria-label', 'Multiplayer');
        btn.innerHTML = '<span class="cgmp-dot" aria-hidden="true"></span>' + SVG_USERS + '<span class="cgmp-btn-label">Play Online</span>';
        btn.addEventListener('click', function () {
            openModal();
            playSfx('open');
        });

        // Insert before Hub / Back link so Hub remains rightmost
        var hubEl = container.querySelector('.cg-hub-btn, .back-btn, .back-link, .atelier-burger-btn');
        if (hubEl && hubEl.parentNode === container) {
            container.insertBefore(btn, hubEl);
        } else {
            container.appendChild(btn);
        }
        triggerBtn = btn;

        // Notify arcade-mobile drawer if present
        if (window.ArcadeMobile && typeof window.ArcadeMobile.sync === 'function') {
            try { window.ArcadeMobile.sync(); } catch (e) { /* ignore */ }
        }
    }

    function syncTriggerBtn() {
        if (!triggerBtn) return;
        var connected = state.phase === 'lobby' || state.phase === 'playing' || state.phase === 'hosting';
        triggerBtn.classList.toggle('is-connected', connected);
        var lbl = triggerBtn.querySelector('.cgmp-btn-label');
        if (lbl) {
            if (state.phase === 'playing') lbl.textContent = 'Room ' + state.code;
            else if (state.phase === 'lobby' || state.phase === 'hosting') {
                lbl.textContent = state.code + (state.players.length > 1 ? ' (' + state.players.length + ')' : '');
            } else lbl.textContent = 'Play Online';
        }
    }

    function ensureModal() {
        if (modalOverlay || !document || !document.body) return;
        var maxP = getMaxPlayers();
        var ov = document.createElement('div');
        ov.className = 'cgmp-overlay';
        ov.id = 'cgmp-modal';
        ov.setAttribute('role', 'dialog');
        ov.setAttribute('aria-modal', 'true');
        ov.innerHTML =
            '<div class="cgmp-card">' +
                '<div class="cgmp-head">' +
                    '<div class="cgmp-title-wrap">' +
                        '<span class="cgmp-kicker" id="cgmp-modal-kicker">P2P Multiplayer · ' + (maxP > 2 ? ('Up to ' + maxP + 'P &amp; Co-op') : '1v1 &amp; Co-op') + '</span>' +
                        '<h2 class="cgmp-title" id="cgmp-modal-title">Play Online</h2>' +
                    '</div>' +
                    '<button type="button" class="cgmp-close" id="cgmp-close-btn" aria-label="Close">&times;</button>' +
                '</div>' +
                '<div id="cgmp-modal-body"></div>' +
            '</div>';
        document.body.appendChild(ov);
        modalOverlay = ov;
        modalTitle = ov.querySelector('#cgmp-modal-title');
        modalBody = ov.querySelector('#cgmp-modal-body');

        ov.querySelector('#cgmp-close-btn').addEventListener('click', function () {
            closeModal();
            playSfx('close');
        });
        ov.addEventListener('click', function (e) {
            if (e.target === ov) {
                closeModal();
                playSfx('close');
            }
        });
        ov.addEventListener('keydown', function (e) {
            if (ov.classList.contains('open')) {
                if (e.key === 'Escape') {
                    closeModal();
                    playSfx('close');
                }
                e.stopPropagation();
            }
        });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && modalOverlay && modalOverlay.classList.contains('open')) {
                closeModal();
                e.stopPropagation();
            }
        }, true);
    }

    function openModal() {
        ensureModal();
        if (!modalOverlay) return;
        state.localPlayer = getLocalPlayer();
        if (state.role === 'host') rebuildHostPlayers(state.phase !== 'playing');
        renderModal();
        modalOverlay.classList.add('open');
    }

    function closeModal() {
        if (modalOverlay) modalOverlay.classList.remove('open');
    }

    function renderModesAndOptionsHtml(isHost) {
        if (!adapter) return '';
        var html = '';
        if (Array.isArray(adapter.modes) && adapter.modes.length > 0) {
            html += '<div class="cgmp-section"><span class="cgmp-label">Game Mode' + (isHost ? '' : ' (Host Controls)') + '</span><div class="cgmp-mode-grid">';
            for (var i = 0; i < adapter.modes.length; i++) {
                var m = adapter.modes[i];
                var active = state.mode === m.id;
                html += '<button type="button" class="cgmp-mode-card' + (active ? ' active' : '') + '" data-cgmp-mode="' + escHtml(m.id) + '"' + (isHost ? '' : ' disabled') + '>' +
                    '<span class="cgmp-mode-title">' + escHtml(m.label) + '</span>' +
                    (m.desc ? '<span class="cgmp-mode-desc">' + escHtml(m.desc) + '</span>' : '') +
                '</button>';
            }
            html += '</div></div>';
        }
        if (Array.isArray(adapter.options) && adapter.options.length > 0) {
            html += '<div class="cgmp-section"><span class="cgmp-label">Match Options</span><div class="cgmp-box">';
            for (var j = 0; j < adapter.options.length; j++) {
                var opt = adapter.options[j];
                var cur = String(state.options[opt.id] !== undefined ? state.options[opt.id] : (opt.default || ''));
                html += '<div class="cgmp-opt-row"><span class="cgmp-opt-label">' + escHtml(opt.label) + '</span><div class="cgmp-opt-pills">';
                for (var k = 0; k < opt.choices.length; k++) {
                    var ch = opt.choices[k];
                    var chVal = String(ch.value);
                    html += '<button type="button" class="cgmp-opt-pill' + (cur === chVal ? ' active' : '') + '" data-cgmp-opt="' + escHtml(opt.id) + '" data-cgmp-val="' + escHtml(chVal) + '"' + (isHost ? '' : ' disabled') + '>' + escHtml(ch.label) + '</button>';
                }
                html += '</div></div>';
            }
            html += '</div></div>';
        }
        return html;
    }

    function bindModesAndOptionsEvents() {
        if (!modalBody) return;
        var modeBtns = modalBody.querySelectorAll('[data-cgmp-mode]');
        for (var i = 0; i < modeBtns.length; i++) {
            modeBtns[i].addEventListener('click', function () {
                if (state.role !== 'host' && state.phase !== 'idle') return;
                state.mode = this.getAttribute('data-cgmp-mode');
                state.localReady = false;
                var ids = Object.keys(hostPeers);
                for (var p = 0; p < ids.length; p++) hostPeers[ids[p]].player.ready = false;
                playSfx('click');
                if (state.role === 'host') syncLobbyStateToGuests();
                renderModal();
            });
        }
        var optBtns = modalBody.querySelectorAll('[data-cgmp-opt]');
        for (var j = 0; j < optBtns.length; j++) {
            optBtns[j].addEventListener('click', function () {
                if (state.role !== 'host' && state.phase !== 'idle') return;
                state.options[this.getAttribute('data-cgmp-opt')] = this.getAttribute('data-cgmp-val');
                state.localReady = false;
                var ids2 = Object.keys(hostPeers);
                for (var p2 = 0; p2 < ids2.length; p2++) hostPeers[ids2[p2]].player.ready = false;
                playSfx('click');
                if (state.role === 'host') syncLobbyStateToGuests();
                renderModal();
            });
        }
    }

    function renderModal() {
        if (!modalBody || !adapter) return;
        var maxP = getMaxPlayers();
        modalTitle.textContent = adapter.name + ' · Multiplayer';
        var kicker = modalOverlay && modalOverlay.querySelector('#cgmp-modal-kicker');
        if (kicker) kicker.textContent = 'P2P Multiplayer · ' + (maxP > 2 ? ('2–' + maxP + ' Players & Co-op') : '1v1 & Co-op');

        var statusHtml = state.statusText
            ? '<div class="cgmp-status-bar ' + escHtml(state.statusKind) + '">' + escHtml(state.statusText) + '</div>'
            : '';

        if (state.phase === 'idle') {
            modalBody.innerHTML =
                statusHtml +
                '<div class="cgmp-name-row">' +
                    '<span class="cgmp-label" style="margin:0;white-space:nowrap;">Your Name</span>' +
                    '<input type="text" id="cgmp-player-name" class="cgmp-name-input" maxlength="20" value="' + escHtml(state.localPlayer.name) + '" placeholder="Player name">' +
                '</div>' +
                renderModesAndOptionsHtml(true) +
                '<div class="cgmp-split">' +
                    '<div class="cgmp-box">' +
                        '<h3>Create Private Room</h3>' +
                        '<p>Generate a 4-character code and invite link for ' + (maxP > 2 ? ('up to ' + maxP + ' players.') : 'a friend.') + '</p>' +
                        '<button type="button" class="cgmp-btn primary" id="cgmp-create-btn">Create Room</button>' +
                    '</div>' +
                    '<div class="cgmp-box">' +
                        '<h3>Join with Code</h3>' +
                        '<input type="text" id="cgmp-join-input" class="cgmp-code-input" maxlength="4" placeholder="K7M2" autocomplete="off" spellcheck="false">' +
                        '<button type="button" class="cgmp-btn" id="cgmp-join-btn">Join Room</button>' +
                    '</div>' +
                '</div>';

            bindModesAndOptionsEvents();
            var nameInput = modalBody.querySelector('#cgmp-player-name');
            nameInput.addEventListener('change', function () {
                state.localPlayer.name = savePlayerName(nameInput.value);
                nameInput.value = state.localPlayer.name;
            });
            modalBody.querySelector('#cgmp-create-btn').addEventListener('click', function () {
                state.localPlayer.name = savePlayerName(nameInput.value);
                playSfx('click');
                createRoom(0);
            });
            var joinInput = modalBody.querySelector('#cgmp-join-input');
            var doJoin = function () {
                state.localPlayer.name = savePlayerName(nameInput.value);
                playSfx('click');
                joinRoom(joinInput.value);
            };
            modalBody.querySelector('#cgmp-join-btn').addEventListener('click', doJoin);
            joinInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') doJoin(); });
            joinInput.addEventListener('input', function () { joinInput.value = sanitizeCode(joinInput.value); });
            return;
        }

        if (state.phase === 'joining') {
            modalBody.innerHTML =
                statusHtml +
                '<div class="cgmp-btn-row">' +
                    '<button type="button" class="cgmp-btn danger full" id="cgmp-cancel-btn">Cancel</button>' +
                '</div>';
            modalBody.querySelector('#cgmp-cancel-btn').addEventListener('click', function () { leaveRoom(false); });
            return;
        }

        // hosting | lobby | playing
        var isHost = state.role === 'host';
        var slotsHtml = '';
        for (var s = 0; s < maxP; s++) {
            var p = state.players[s] || null;
            if (!p) {
                slotsHtml += '<div class="cgmp-player-slot empty">' +
                    '<div class="cgmp-avatar"><i class="fa-solid fa-hourglass-half"></i></div>' +
                    '<div class="cgmp-player-meta"><div class="cgmp-player-name">' + (s === 1 ? 'Waiting for player…' : 'Open slot (optional)') + '</div><div class="cgmp-player-role">Code ' + escHtml(state.code) + '</div></div>' +
                '</div>';
            } else {
                var isYou = p.id === tabId;
                var safeIdx = (typeof p.index === 'number' && isFinite(p.index) && p.index >= 0) ? Math.floor(p.index) : s;
                var roleLbl = (p.isHost ? 'Host' : ('P' + (safeIdx + 1))) + (isYou ? ' · You' : '');
                slotsHtml += '<div class="cgmp-player-slot' + (p.ready ? ' ready' : '') + '" data-pidx="' + safeIdx + '">' +
                    '<div class="cgmp-avatar"><i class="fa-solid ' + escHtml(sanitizeIcon(p.icon)) + '"></i></div>' +
                    '<div class="cgmp-player-meta"><div class="cgmp-player-name">' + escHtml(p.name) + '</div>' +
                    '<div class="cgmp-player-role">' + escHtml(roleLbl) + (p.ready ? ' · READY' : '') + '</div></div>' +
                '</div>';
            }
        }

        var connectedCount = state.players.length;
        var canStart = connectedCount >= 2;
        var primaryActionHtml = '';
        if (state.phase === 'playing') {
            primaryActionHtml = '<button type="button" class="cgmp-btn primary full" id="cgmp-resume-btn">Return to Match</button>';
        } else if (canStart) {
            primaryActionHtml = '<button type="button" class="cgmp-btn ' + (state.localReady ? 'success' : 'primary') + ' full" id="cgmp-ready-btn">' +
                (state.localReady ? '✓ Ready (Waiting for others)' : 'Ready Up') +
            '</button>';
            if (isHost) {
                primaryActionHtml += '<button type="button" class="cgmp-btn primary" id="cgmp-force-start-btn" title="Start immediately">Start Now</button>';
            }
        }

        var transportDesc = state.transport === 'local'
            ? 'Same-browser instant link'
            : (state.transport === 'mixed' ? 'Local + WebRTC Star Room' : 'WebRTC P2P private room');

        modalBody.innerHTML =
            '<div class="cgmp-code-banner">' +
                '<div>' +
                    '<div class="cgmp-label" style="margin-bottom:0.15rem;">Room Code</div>' +
                    '<div class="cgmp-code-value">' + escHtml(state.code) + '</div>' +
                    '<div class="cgmp-code-sub">' + transportDesc + '</div>' +
                '</div>' +
                '<div class="cgmp-btn-row">' +
                    '<button type="button" class="cgmp-btn" id="cgmp-copy-code">Copy Code</button>' +
                    '<button type="button" class="cgmp-btn primary" id="cgmp-copy-link">Copy Invite Link</button>' +
                '</div>' +
            '</div>' +
            statusHtml +
            '<div class="cgmp-roster-head">' +
                '<span class="cgmp-label" style="margin:0;">Players</span>' +
                '<span class="cgmp-roster-count">' + connectedCount + ' / ' + maxP + '</span>' +
            '</div>' +
            '<div class="cgmp-roster">' + slotsHtml + '</div>' +
            (state.phase !== 'playing' ? renderModesAndOptionsHtml(isHost) : '') +
            '<div class="cgmp-btn-row">' +
                primaryActionHtml +
                '<button type="button" class="cgmp-btn danger" id="cgmp-leave-btn">Leave Room</button>' +
            '</div>';

        bindModesAndOptionsEvents();

        modalBody.querySelector('#cgmp-copy-code').addEventListener('click', function () {
            copyText(state.code, 'Room code ' + state.code + ' copied!');
        });
        modalBody.querySelector('#cgmp-copy-link').addEventListener('click', function () {
            copyText(getInviteUrl(state.code), 'Invite link copied!');
        });
        modalBody.querySelector('#cgmp-leave-btn').addEventListener('click', function () {
            playSfx('close');
            leaveRoom(false);
        });

        var resumeBtn = modalBody.querySelector('#cgmp-resume-btn');
        if (resumeBtn) resumeBtn.addEventListener('click', closeModal);

        var readyBtn = modalBody.querySelector('#cgmp-ready-btn');
        if (readyBtn) {
            readyBtn.addEventListener('click', function () { setReady(!state.localReady); });
        }
        var startBtn = modalBody.querySelector('#cgmp-force-start-btn');
        if (startBtn) {
            startBtn.addEventListener('click', function () {
                playSfx('click');
                triggerHostStartMatch();
            });
        }
    }

    function copyText(text, toastMsg) {
        playSfx('click');
        if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(function () {
                showToast(toastMsg, 'fa-copy');
            }).catch(function () {
                fallbackCopy(text, toastMsg);
            });
        } else {
            fallbackCopy(text, toastMsg);
        }
    }

    function fallbackCopy(text, toastMsg) {
        if (!document || !document.body) return;
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.style.cssText = 'position:fixed;opacity:0;';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); showToast(toastMsg, 'fa-copy'); } catch (e) { /* ignore */ }
        ta.remove();
    }

    /* ---------- In-Match Floating HUD ---------- */
    function ensureHud() {
        if (hudEl || !document || !document.body) return;
        var el = document.createElement('div');
        el.className = 'cgmp-hud';
        el.id = 'cgmp-hud';
        el.innerHTML =
            '<span class="cgmp-hud-badge" id="cgmp-hud-badge">1V1</span>' +
            '<div class="cgmp-hud-body" id="cgmp-hud-body">' +
                '<span class="cgmp-hud-stat" id="cgmp-hud-local"><span id="cgmp-hud-local-lbl">You</span> <strong id="cgmp-hud-local-val">0</strong></span>' +
                '<span class="cgmp-hud-stat" id="cgmp-hud-peer"><span id="cgmp-hud-peer-lbl">Peer</span> <strong id="cgmp-hud-peer-val">0</strong></span>' +
                '<span class="cgmp-standings" id="cgmp-hud-standings"></span>' +
                '<span class="cgmp-hud-status" id="cgmp-hud-status"></span>' +
                '<span class="cgmp-hud-extra" id="cgmp-hud-extra"></span>' +
                '<span class="cgmp-hud-ping" id="cgmp-hud-ping"></span>' +
            '</div>' +
            '<div class="cgmp-hud-actions">' +
                '<button type="button" class="cgmp-hud-icon-btn" id="cgmp-emote-btn" title="Send quick reaction">👋</button>' +
                '<button type="button" class="cgmp-hud-icon-btn" id="cgmp-hud-lobby-btn" title="Room menu">⚙</button>' +
                '<button type="button" class="cgmp-hud-icon-btn" id="cgmp-hud-toggle-btn" title="Minimize HUD">−</button>' +
            '</div>';
        document.body.appendChild(el);
        hudEl = el;

        var emoteIdx = 0;
        el.querySelector('#cgmp-emote-btn').addEventListener('click', function () {
            var em = EMOTES[emoteIdx % EMOTES.length];
            emoteIdx++;
            rawSendSystem({ _sys: 'emote', emote: em, id: tabId, fromName: state.localPlayer.name });
            showFloatingEmote('You: ' + em);
            playSfx('pop');
        });
        el.querySelector('#cgmp-hud-lobby-btn').addEventListener('click', openModal);
        var toggleBtn = el.querySelector('#cgmp-hud-toggle-btn');
        var badgeEl = el.querySelector('#cgmp-hud-badge');
        function setHudCollapsed(next) {
            state.hudCollapsed = Boolean(next);
            hudEl.classList.toggle('collapsed', state.hudCollapsed);
            toggleBtn.textContent = state.hudCollapsed ? '+' : '−';
            toggleBtn.title = state.hudCollapsed ? 'Expand HUD' : 'Minimize HUD';
            toggleBtn.setAttribute('aria-expanded', String(!state.hudCollapsed));
            if (badgeEl && badgeEl.dataset.shortTag) {
                badgeEl.textContent = state.hudCollapsed ? badgeEl.dataset.shortTag : badgeEl.dataset.fullTag;
            }
        }
        toggleBtn.addEventListener('click', function () {
            setHudCollapsed(!state.hudCollapsed);
        });
        badgeEl.addEventListener('click', function () {
            if (state.hudCollapsed) setHudCollapsed(false);
        });
    }

    function showHud() {
        ensureHud();
        if (!hudEl) return;
        var badge = hudEl.querySelector('#cgmp-hud-badge');
        var isCoop = state.mode === 'coop';
        var pCount = state.players.length || 2;
        var modeTag = isCoop ? (pCount > 2 ? (pCount + 'P CO-OP') : 'CO-OP') : (pCount > 2 ? (pCount + 'P') : '1V1');
        badge.dataset.shortTag = modeTag;
        badge.dataset.fullTag = modeTag + ' · ' + state.code;
        badge.textContent = state.hudCollapsed ? badge.dataset.shortTag : badge.dataset.fullTag;
        badge.classList.toggle('coop', isCoop);
        hudEl.querySelector('#cgmp-hud-local-lbl').textContent = state.localPlayer.name;
        hudEl.querySelector('#cgmp-hud-peer-lbl').textContent = state.peerPlayer ? state.peerPlayer.name : 'Peer';
        hudEl.querySelector('#cgmp-hud-local-val').textContent = '';
        hudEl.querySelector('#cgmp-hud-peer-val').textContent = '';
        hudEl.querySelector('#cgmp-hud-status').textContent = '';
        hudEl.querySelector('#cgmp-hud-extra').innerHTML = '';
        var stEl = hudEl.querySelector('#cgmp-hud-standings');
        if (stEl) { stEl.innerHTML = ''; stEl.classList.remove('visible'); }
        hudEl.querySelector('#cgmp-hud-local').style.display = '';
        hudEl.querySelector('#cgmp-hud-peer').style.display = '';
        updateHudPing();
        hudEl.classList.add('visible');
    }

    function hideHud() {
        if (hudEl) hudEl.classList.remove('visible');
    }

    function updateHudPing() {
        if (!hudEl) return;
        var el = hudEl.querySelector('#cgmp-hud-ping');
        if (!el) return;
        el.textContent = state.pingMs != null ? (state.pingMs + 'ms') : '';
    }

    function setHud(opts) {
        if (!opts || state.phase !== 'playing') return;
        ensureHud();
        if (!hudEl) return;
        var localStat = hudEl.querySelector('#cgmp-hud-local');
        var peerStat = hudEl.querySelector('#cgmp-hud-peer');
        var stEl = hudEl.querySelector('#cgmp-hud-standings');
        if (stEl) stEl.classList.remove('visible');
        if (opts.localLabel !== undefined) hudEl.querySelector('#cgmp-hud-local-lbl').textContent = opts.localLabel;
        if (opts.localValue !== undefined) hudEl.querySelector('#cgmp-hud-local-val').textContent = String(opts.localValue);
        if (opts.peerLabel !== undefined) hudEl.querySelector('#cgmp-hud-peer-lbl').textContent = opts.peerLabel;
        if (opts.peerValue !== undefined) hudEl.querySelector('#cgmp-hud-peer-val').textContent = String(opts.peerValue);
        if (opts.status !== undefined) hudEl.querySelector('#cgmp-hud-status').textContent = opts.status;
        if (opts.extraHtml !== undefined) hudEl.querySelector('#cgmp-hud-extra').innerHTML = sanitizeExtraHtml(opts.extraHtml);
        if (opts.turn !== undefined) {
            localStat.classList.toggle('active-turn', opts.turn === 'local');
            peerStat.classList.toggle('active-turn', opts.turn === 'peer');
        }
        localStat.style.display = opts.hideScores ? 'none' : '';
        peerStat.style.display = opts.hideScores ? 'none' : '';
    }

    function setStandings(rows, statusText) {
        if (state.phase !== 'playing' || !Array.isArray(rows)) return;
        ensureHud();
        if (!hudEl) return;
        var localStat = hudEl.querySelector('#cgmp-hud-local');
        var peerStat = hudEl.querySelector('#cgmp-hud-peer');
        var stEl = hudEl.querySelector('#cgmp-hud-standings');
        if (localStat) localStat.style.display = 'none';
        if (peerStat) peerStat.style.display = 'none';
        if (stEl) {
            var html = '';
            for (var i = 0; i < rows.length; i++) {
                var r = rows[i];
                var pObj = r.id ? findPlayerById(r.id) : null;
                var fallbackColor = PLAYER_COLORS[(pObj ? pObj.index : i) % PLAYER_COLORS.length];
                var color = sanitizeColor(r.color, fallbackColor);
                var cls = 'cgmp-standing-chip'
                    + (r.active ? ' is-active' : '')
                    + (r.dead ? ' is-dead' : '')
                    + (r.id === tabId ? ' is-local' : '');
                html += '<span class="' + cls + '">' +
                    '<span class="cgmp-standing-dot" style="background:' + escHtml(color) + ';"></span>' +
                    '<span>' + escHtml(String(r.name || 'P' + (i + 1)).slice(0, 12)) + '</span> ' +
                    '<strong>' + escHtml(r.value !== undefined ? r.value : '') + '</strong>' +
                '</span>';
            }
            stEl.innerHTML = html;
            stEl.classList.add('visible');
        }
        if (statusText !== undefined) {
            hudEl.querySelector('#cgmp-hud-status').textContent = statusText;
        }
    }

    function showFloatingEmote(text) {
        if (!document || !document.body) return;
        var el = document.createElement('div');
        el.className = 'cgmp-emote-float';
        el.textContent = text;
        document.body.appendChild(el);
        setTimeout(function () { if (el.remove) el.remove(); }, 2000);
    }

    /* ---------- Match Result Overlay ---------- */
    function ensureResultOverlay() {
        if (resultOverlay || !document || !document.body) return;
        var ov = document.createElement('div');
        ov.className = 'cgmp-result-overlay';
        ov.id = 'cgmp-result-overlay';
        ov.innerHTML =
            '<div class="cgmp-result-card">' +
                '<span class="cgmp-result-badge" id="cgmp-res-badge">MATCH OVER</span>' +
                '<h2 class="cgmp-result-title" id="cgmp-res-title">Victory!</h2>' +
                '<p class="cgmp-result-sub" id="cgmp-res-sub"></p>' +
                '<div class="cgmp-result-stats" id="cgmp-res-stats"></div>' +
                '<div class="cgmp-btn-row" style="justify-content:center;">' +
                    '<button type="button" class="cgmp-btn primary full" id="cgmp-rematch-btn">Rematch</button>' +
                    '<button type="button" class="cgmp-btn" id="cgmp-res-lobby-btn">Lobby</button>' +
                    '<button type="button" class="cgmp-btn danger" id="cgmp-res-exit-btn">Leave</button>' +
                '</div>' +
            '</div>';
        document.body.appendChild(ov);
        resultOverlay = ov;

        ov.querySelector('#cgmp-rematch-btn').addEventListener('click', function () {
            voteRematch(!state.localRematch);
        });
        ov.querySelector('#cgmp-res-lobby-btn').addEventListener('click', function () {
            if (state.role === 'host') {
                state.localReady = false;
                var hIds = Object.keys(hostPeers);
                for (var hi = 0; hi < hIds.length; hi++) {
                    hostPeers[hIds[hi]].player.ready = false;
                    hostPeers[hIds[hi]].rematch = false;
                }
                rebuildHostPlayers(true);
                broadcastFromHost({ _sys: 'back_to_lobby', players: state.players }, null);
            } else {
                rawSendToHost({ _sys: 'back_to_lobby', id: tabId });
            }
            hideResultOverlay();
            hideHud();
            state.phase = 'lobby';
            state.localReady = false;
            openModal();
        });
        ov.querySelector('#cgmp-res-exit-btn').addEventListener('click', function () {
            leaveRoom(true);
        });
    }

    function updateResultRematchUI() {
        if (!resultOverlay) return;
        var btn = resultOverlay.querySelector('#cgmp-rematch-btn');
        if (!btn) return;
        var total = Math.max(2, state.rematchTotal || state.players.length || 2);
        var count = state.rematchCount || 0;
        if (state.localRematch) {
            btn.className = 'cgmp-btn success full';
            btn.textContent = count >= total
                ? 'Starting Rematch…'
                : ('✓ Rematch Ready (' + count + '/' + total + ')');
        } else {
            btn.className = 'cgmp-btn primary full';
            btn.textContent = count > 0
                ? ('Accept Rematch! (' + count + '/' + total + ')')
                : 'Rematch';
        }
    }

    function showResult(opts) {
        if (!opts) return;
        state.localRematch = false;
        if (state.role === 'host') {
            var tallyNow = getRematchTally();
            state.rematchCount = tallyNow.count;
            state.rematchTotal = tallyNow.total;
        } else {
            state.rematchTotal = state.players.length || 2;
        }

        ensureResultOverlay();
        if (!resultOverlay) return;

        var VALID_OUTCOMES = { win: 1, loss: 1, draw: 1, 'coop-win': 1, 'coop-loss': 1 };
        var outcome = VALID_OUTCOMES[opts.outcome] ? opts.outcome : 'draw';
        var badge = resultOverlay.querySelector('#cgmp-res-badge');
        badge.className = 'cgmp-result-badge ' + outcome;
        badge.textContent = outcome === 'win' ? 'VICTORY'
            : outcome === 'loss' ? 'DEFEAT'
            : outcome === 'coop-win' ? 'CO-OP VICTORY'
            : outcome === 'coop-loss' ? 'CO-OP OVER'
            : 'DRAW';

        resultOverlay.querySelector('#cgmp-res-title').textContent = opts.title || 'Match Complete';
        resultOverlay.querySelector('#cgmp-res-sub').textContent = opts.subtitle || '';

        var statsBox = resultOverlay.querySelector('#cgmp-res-stats');
        statsBox.innerHTML = '';
        if (Array.isArray(opts.stats) && opts.stats.length) {
            statsBox.style.display = 'grid';
            for (var i = 0; i < opts.stats.length; i++) {
                var st = opts.stats[i];
                var div = document.createElement('div');
                div.className = 'cgmp-result-stat';
                div.innerHTML = '<div class="cgmp-result-stat-lbl">' + escHtml(st.label) + '</div>' +
                    '<div class="cgmp-result-stat-val">' + escHtml(st.value) + '</div>';
                statsBox.appendChild(div);
            }
        } else {
            statsBox.style.display = 'none';
        }

        // Bump local MP win stat for hub XP
        if (outcome === 'win' || outcome === 'coop-win') {
            try {
                var k = outcome === 'coop-win' ? 'cg_mp_coop_wins' : 'cg_mp_wins';
                localStorage.setItem(k, String((parseInt(localStorage.getItem(k) || '0', 10) || 0) + 1));
            } catch (e) { /* ignore */ }
            playSfx('win');
        } else if (outcome === 'loss' || outcome === 'coop-loss') {
            playSfx('fail');
        } else {
            playSfx('score');
        }

        updateResultRematchUI();
        resultOverlay.classList.add('open');
    }

    function hideResultOverlay() {
        if (resultOverlay) resultOverlay.classList.remove('open');
    }

    /* ---------- Registration & Auto-Join from ?room=XXXX ---------- */
    function register(cfg) {
        adapter = cfg;
        state.mode = (cfg && Array.isArray(cfg.modes) && cfg.modes[0]) ? cfg.modes[0].id : '1v1';
        state.options = getDefaultOptions(cfg);

        var boot = function () {
            mountTriggerButton();
            try {
                if (window.location && window.location.search) {
                    var params = new URLSearchParams(window.location.search);
                    var roomParam = sanitizeCode(params.get('room'));
                    if (roomParam.length === 4) {
                        openModal();
                        joinRoom(roomParam);
                    }
                }
            } catch (e) { /* ignore */ }
        };

        if (document && document.readyState === 'loading' && document.addEventListener) {
            document.addEventListener('DOMContentLoaded', boot);
        } else {
            // Let cg-shell mount its buttons first on the same tick
            setTimeout(boot, 0);
        }
    }

    if (window.addEventListener) {
        window.addEventListener('beforeunload', function () {
            if (state.phase !== 'idle') teardownTransport(true);
        });
    }

    /* ---------- Public API ---------- */
    var api = {
        register: register,
        send: sendGameMessage,
        openModal: openModal,
        closeModal: closeModal,
        leave: leaveRoom,
        probeRoom: probeRoom,
        setHud: setHud,
        setStandings: setStandings,
        showResult: showResult,
        hideResult: hideResultOverlay,
        createRng: createRng,
        hashSeed: hashSeed,
        createRoom: createRoom,
        joinRoom: joinRoom,
        setReady: setReady,
        startMatch: triggerHostStartMatch,
        voteRematch: voteRematch,
        isActive: function () { return state.phase === 'playing'; },
        isInRoom: function () { return state.phase !== 'idle'; },
        isHost: function () { return state.role === 'host'; },
        getRole: function () { return state.role; },
        getMode: function () { return state.mode; },
        getOptions: function () { return Object.assign({}, state.options); },
        getSeed: function () { return state.seed; },
        getCode: function () { return state.code; },
        getMaxPlayers: getMaxPlayers,
        getLocalId: function () { return tabId; },
        getPlayerIndex: function () { return state.localIndex; },
        getPlayers: function () {
            return {
                local: clonePlayer(state.localPlayer),
                peer: state.peerPlayer ? clonePlayer(state.peerPlayer) : null,
                all: clonePlayersList(state.players)
            };
        }
    };

    window.CGMP = api;
    if (window.CG) window.CG.MP = api;
})(window, document);
