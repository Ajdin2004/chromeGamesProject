/* ============================================================
   CHROMIUM GAMES · FREE P2P MULTIPLAYER SDK (shared/cg-mp.js)
   ------------------------------------------------------------
   Zero-cost WebRTC P2P multiplayer via PeerJS Cloud + Google/CF
   STUN servers, with automatic same-browser BroadcastChannel
   fast-path for instant local two-tab play & offline testing.

   Features:
   - 4-character unambiguous room codes (e.g. K7M2)
   - 1-click private invite links (?room=K7M2) + auto-join
   - Homepage room probe (CGMP.probeRoom) for direct hub join
   - Unified Lobby UI (1v1 Versus + 1v1 Co-op + room options)
   - Deterministic Mulberry32 PRNG (CGMP.createRng)
   - Floating live Rival/Partner HUD + Rematch handshake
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

    var SVG_USERS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M22 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>';

    /* ---------- Auto-inject cg-mp.css ---------- */
    (function ensureCss() {
        if (document.querySelector('link[data-cgmp-css], link[href*="cg-mp.css"]')) return;
        var src = '';
        var scripts = document.getElementsByTagName('script');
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
        (document.head || document.documentElement).appendChild(link);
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
    function getLocalPlayer() {
        var name = 'Player';
        var icon = 'fa-gamepad';
        try {
            name = (localStorage.getItem('cg_player_name') || '').trim() || ('Player_' + Math.floor(100 + Math.random() * 900));
            localStorage.setItem('cg_player_name', name);
            icon = localStorage.getItem('cg_player_icon') || 'fa-gamepad';
        } catch (e) { /* private mode */ }
        return { name: name.slice(0, 20), icon: icon };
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
            .replace(/"/g, '&quot;');
    }

    /* ---------- Lazy PeerJS Loader ---------- */
    var peerJsPromise = null;
    function loadPeerJs() {
        if (typeof window.Peer === 'function') return Promise.resolve(window.Peer);
        if (peerJsPromise) return peerJsPromise;
        peerJsPromise = new Promise(function (resolve, reject) {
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
                    sc.remove();
                    tryNext();
                };
                document.head.appendChild(sc);
            }
            tryNext();
        });
        return peerJsPromise;
    }

    /* ---------- BroadcastChannel Same-Browser Bridge ---------- */
    var tabId = 'tab-' + Math.random().toString(36).slice(2, 10);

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
        transport: null,        // 'webrtc' | 'local' | null
        mode: '1v1',
        options: {},
        seed: '',
        localPlayer: getLocalPlayer(),
        peerPlayer: null,
        localReady: false,
        peerReady: false,
        localRematch: false,
        peerRematch: false,
        pingMs: null,
        lastPongAt: 0,
        statusText: '',
        statusKind: 'info',     // info | ok | error
        hudCollapsed: false
    };

    var peerObj = null;
    var dataConn = null;
    var localBc = null;
    var localPeerTabId = null;
    var pingTimer = null;
    var joinTimeout = null;
    var assetWaitTimer = null;

    /* DOM references */
    var triggerBtn = null;
    var modalOverlay = null;
    var modalBody = null;
    var modalTitle = null;
    var hudEl = null;
    var resultOverlay = null;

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
            return window.location.pathname + '?room=' + code;
        }
    }

    function clearRoomParamFromUrl() {
        try {
            var u = new URL(window.location.href);
            if (u.searchParams.has('room')) {
                u.searchParams.delete('room');
                window.history.replaceState({}, '', u.toString());
            }
        } catch (e) { /* ignore */ }
    }

    /* ---------- Raw Send / Transport Cleanup ---------- */
    function rawSend(packet) {
        if (state.transport === 'local' && localBc && localPeerTabId) {
            try {
                localBc.postMessage({
                    _cgmp: 1,
                    from: tabId,
                    to: localPeerTabId,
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

    function stopTimers() {
        if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
        if (joinTimeout) { clearTimeout(joinTimeout); joinTimeout = null; }
        if (assetWaitTimer) { clearInterval(assetWaitTimer); assetWaitTimer = null; }
    }

    function teardownTransport(notifyPeer) {
        if (notifyPeer && state.peerPlayer) {
            rawSend({ _sys: 'leave' });
        }
        stopTimers();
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
        localPeerTabId = null;
        state.transport = null;
    }

    function startPingLoop() {
        if (pingTimer) clearInterval(pingTimer);
        state.lastPongAt = Date.now();
        pingTimer = setInterval(function () {
            if (!state.peerPlayer) return;
            if (state.transport === 'webrtc' && Date.now() - state.lastPongAt > 14000) {
                handlePeerDisconnected('Connection timed out');
                return;
            }
            rawSend({ _sys: 'ping', t: Date.now() });
        }, 3000);
    }

    /* ---------- Protocol Handling ---------- */
    function buildCtx() {
        return {
            role: state.role,
            isHost: state.role === 'host',
            code: state.code,
            mode: state.mode,
            options: Object.assign({}, state.options),
            seed: state.seed,
            rng: createRng(state.seed),
            localPlayer: Object.assign({}, state.localPlayer),
            peerPlayer: state.peerPlayer ? Object.assign({}, state.peerPlayer) : null,
            send: sendGameMessage
        };
    }

    function syncLobbyStateToPeer() {
        if (state.role !== 'host') return;
        rawSend({
            _sys: 'lobby_sync',
            mode: state.mode,
            options: state.options,
            hostReady: state.localReady,
            hostPlayer: state.localPlayer
        });
    }

    function handleIncomingPacket(packet) {
        if (!packet || typeof packet !== 'object') return;

        if (packet._sys) {
            switch (packet._sys) {
                case 'hello':
                    state.peerPlayer = packet.player || { name: 'Friend', icon: 'fa-gamepad' };
                    state.peerReady = false;
                    if (state.role === 'host') {
                        if (packet.game && adapter && packet.game !== adapter.id) {
                            rawSend({ _sys: 'wrong_game', expectedGame: adapter.id, expectedName: adapter.name, expectedHref: adapter.href });
                            return;
                        }
                        state.phase = 'lobby';
                        setStatus(state.peerPlayer.name + ' joined! Choose a mode and ready up.', 'ok');
                        rawSend({
                            _sys: 'welcome',
                            game: adapter ? adapter.id : '',
                            hostPlayer: state.localPlayer,
                            mode: state.mode,
                            options: state.options,
                            hostReady: state.localReady
                        });
                        startPingLoop();
                        playSfx('open');
                        renderModal();
                        syncTriggerBtn();
                    }
                    break;

                case 'welcome':
                    state.peerPlayer = packet.hostPlayer || { name: 'Host', icon: 'fa-gamepad' };
                    state.mode = packet.mode || state.mode;
                    state.options = Object.assign({}, state.options, packet.options || {});
                    state.peerReady = Boolean(packet.hostReady);
                    state.localReady = false;
                    state.phase = 'lobby';
                    setStatus('Connected to ' + state.peerPlayer.name + '! Click Ready when set.', 'ok');
                    startPingLoop();
                    playSfx('open');
                    renderModal();
                    syncTriggerBtn();
                    break;

                case 'wrong_game':
                    setStatus('Room ' + state.code + ' is playing ' + (packet.expectedName || packet.expectedGame) + '. Redirecting…', 'info');
                    renderModal();
                    if (packet.expectedHref) {
                        var rel = packet.expectedHref;
                        var target = window.location.pathname.indexOf('/games/') !== -1 || window.location.pathname.indexOf('/wordGames/') !== -1
                            ? '../' + rel + '?room=' + encodeURIComponent(state.code)
                            : rel + '?room=' + encodeURIComponent(state.code);
                        setTimeout(function () { window.location.href = target; }, 550);
                    }
                    break;

                case 'lobby_sync':
                    if (state.role === 'guest') {
                        if (packet.mode) state.mode = packet.mode;
                        if (packet.options) state.options = Object.assign({}, state.options, packet.options);
                        if (packet.hostPlayer) state.peerPlayer = packet.hostPlayer;
                        state.peerReady = Boolean(packet.hostReady);
                        renderModal();
                    }
                    break;

                case 'ready':
                    state.peerReady = Boolean(packet.ready);
                    if (packet.player) state.peerPlayer = packet.player;
                    playSfx('click');
                    renderModal();
                    checkBothReadyToLaunch();
                    break;

                case 'start_match':
                    state.mode = packet.mode || state.mode;
                    state.options = Object.assign({}, state.options, packet.options || {});
                    state.seed = packet.seed || makeSeed();
                    state.localRematch = false;
                    state.peerRematch = false;
                    launchMatchLocal();
                    break;

                case 'rematch_vote':
                    state.peerRematch = Boolean(packet.vote);
                    updateResultRematchUI();
                    if (state.role === 'host' && state.localRematch && state.peerRematch) {
                        triggerHostStartMatch();
                    }
                    break;

                case 'back_to_lobby':
                    hideResultOverlay();
                    hideHud();
                    state.phase = 'lobby';
                    state.localReady = false;
                    state.peerReady = false;
                    setStatus('Returned to room lobby.', 'info');
                    openModal();
                    break;

                case 'emote':
                    showFloatingEmote((state.peerPlayer ? state.peerPlayer.name : 'Peer') + ': ' + String(packet.emote || '👋'));
                    playSfx('pop');
                    break;

                case 'ping':
                    rawSend({ _sys: 'pong', t: packet.t });
                    break;

                case 'pong':
                    state.lastPongAt = Date.now();
                    if (typeof packet.t === 'number') {
                        state.pingMs = Math.max(1, Math.round((Date.now() - packet.t) / 2));
                        updateHudPing();
                    }
                    break;

                case 'leave':
                    handlePeerDisconnected((state.peerPlayer ? state.peerPlayer.name : 'Other player') + ' left the room');
                    break;
            }
            return;
        }

        if (packet._game && adapter && typeof adapter.onMessage === 'function' && state.phase === 'playing') {
            try {
                adapter.onMessage(packet.type, packet.payload, buildCtx());
            } catch (err) {
                console.error('[CGMP] onMessage error:', err);
            }
        }
    }

    function sendGameMessage(type, payload) {
        if (state.phase !== 'playing') return false;
        return rawSend({ _game: 1, type: type, payload: payload });
    }

    function checkBothReadyToLaunch() {
        if (state.role !== 'host' || state.phase !== 'lobby') return;
        if (state.localReady && state.peerReady) {
            triggerHostStartMatch();
        }
    }

    function triggerHostStartMatch() {
        if (state.role !== 'host') return;
        var seed = makeSeed();
        state.seed = seed;
        state.localRematch = false;
        state.peerRematch = false;
        rawSend({
            _sys: 'start_match',
            mode: state.mode,
            options: state.options,
            seed: seed
        });
        launchMatchLocal();
    }

    function launchMatchLocal() {
        var checkReady = function () {
            if (!adapter || typeof adapter.isAssetsReady !== 'function') return true;
            try { return Boolean(adapter.isAssetsReady()); } catch (e) { return true; }
        };
        var begin = function () {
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

    function handlePeerDisconnected(reason) {
        var wasPlaying = state.phase === 'playing';
        stopTimers();
        if (dataConn) {
            try { dataConn.close(); } catch (e) { /* ignore */ }
            dataConn = null;
        }
        localPeerTabId = null;
        state.peerPlayer = null;
        state.peerReady = false;
        state.localReady = false;
        state.pingMs = null;

        if (wasPlaying) {
            hideHud();
            if (adapter && typeof adapter.onPeerLeave === 'function') {
                try { adapter.onPeerLeave(buildCtx()); } catch (e) { /* ignore */ }
            }
        }

        if (state.role === 'host' && (peerObj || localBc)) {
            state.phase = 'hosting';
            setStatus(reason + '. Room ' + state.code + ' is still open — waiting for a player to join.', 'error');
            showToast(reason, 'fa-plug-circle-xmark');
            if (wasPlaying) openModal();
            else renderModal();
        } else {
            teardownTransport(false);
            state.phase = 'idle';
            state.role = null;
            state.code = '';
            setStatus(reason + '.', 'error');
            showToast(reason, 'fa-plug-circle-xmark');
            if (wasPlaying) openModal();
            else renderModal();
        }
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
                        mode: state.mode
                    }
                });
                return;
            }

            if (msg.joinRequest && !state.peerPlayer) {
                localPeerTabId = msg.from;
                state.transport = 'local';
                localBc.postMessage({
                    _cgmp: 1,
                    from: tabId,
                    to: msg.from,
                    code: code,
                    joinAccepted: true
                });
                return;
            }

            if (msg.to === tabId && msg.from === localPeerTabId && msg.packet) {
                handleIncomingPacket(msg.packet);
            }
        };
    }

    function createRoom(attempt) {
        var tries = attempt || 0;
        if (tries === 0) {
            teardownTransport(false);
            state.localPlayer = getLocalPlayer();
            state.role = 'host';
            state.phase = 'hosting';
            state.peerPlayer = null;
            state.localReady = false;
            state.peerReady = false;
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
            if (state.phase !== 'hosting' || state.code !== code) return;
            var p = new PeerCtor(PEER_PREFIX + code, {
                debug: 0,
                config: { iceServers: ICE_SERVERS }
            });
            peerObj = p;

            p.on('open', function () {
                if (peerObj !== p) return;
                setStatus('Room ' + code + ' is live! Share the code or invite link with a friend.', 'ok');
                renderModal();
            });

            p.on('connection', function (conn) {
                if (peerObj !== p) { conn.close(); return; }
                conn.on('open', function () {
                    // Check if this is a lightweight homepage probe vs real game join
                    if (conn.metadata && conn.metadata.probe) {
                        conn.send({
                            _probeReply: {
                                game: adapter ? adapter.id : '',
                                name: adapter ? adapter.name : '',
                                href: adapter ? adapter.href : '',
                                hostName: state.localPlayer.name,
                                mode: state.mode
                            }
                        });
                        setTimeout(function () { try { conn.close(); } catch (e) {} }, 400);
                        return;
                    }
                    if (state.peerPlayer) {
                        conn.send({ _sys: 'room_full' });
                        setTimeout(function () { try { conn.close(); } catch (e) {} }, 250);
                        return;
                    }
                    dataConn = conn;
                    state.transport = 'webrtc';
                    conn.on('data', handleIncomingPacket);
                    conn.on('close', function () {
                        if (dataConn === conn) handlePeerDisconnected('Opponent disconnected');
                    });
                    conn.on('error', function () {
                        if (dataConn === conn) handlePeerDisconnected('Connection lost');
                    });
                });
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
            setStatus('WebRTC relay offline — same-browser tab play is active with code ' + code + '.', 'error');
            renderModal();
        });
    }

    function joinRoom(rawCode) {
        var code = sanitizeCode(rawCode);
        if (code.length !== 4) {
            setStatus('Enter a 4-character room code (e.g. K7M2).', 'error');
            renderModal();
            return;
        }
        teardownTransport(false);
        state.localPlayer = getLocalPlayer();
        state.role = 'guest';
        state.code = code;
        state.phase = 'joining';
        state.peerPlayer = null;
        state.localReady = false;
        state.peerReady = false;
        setStatus('Connecting to room ' + code + '…', 'info');
        renderModal();
        syncTriggerBtn();

        // Step 1: Try instant same-browser BroadcastChannel (220ms probe)
        var bc = createBroadcastChannelSafe();
        var connectedLocally = false;

        function startWebRtcJoin() {
            if (connectedLocally || state.phase !== 'joining' || state.code !== code) return;
            if (bc) { try { bc.close(); } catch (e) {} bc = null; }

            loadPeerJs().then(function (PeerCtor) {
                if (state.phase !== 'joining' || state.code !== code) return;
                var p = new PeerCtor(undefined, {
                    debug: 0,
                    config: { iceServers: ICE_SERVERS }
                });
                peerObj = p;

                joinTimeout = setTimeout(function () {
                    if (state.phase === 'joining') {
                        teardownTransport(false);
                        state.phase = 'idle';
                        state.role = null;
                        setStatus('Could not reach room ' + code + '. Double-check the code or ask the host to recreate.', 'error');
                        renderModal();
                        syncTriggerBtn();
                    }
                }, 12000);

                p.on('open', function () {
                    if (peerObj !== p) return;
                    var conn = p.connect(PEER_PREFIX + code, { reliable: true, serialization: 'json' });
                    dataConn = conn;
                    conn.on('open', function () {
                        if (joinTimeout) { clearTimeout(joinTimeout); joinTimeout = null; }
                        state.transport = 'webrtc';
                        conn.send({
                            _sys: 'hello',
                            game: adapter ? adapter.id : '',
                            player: state.localPlayer
                        });
                    });
                    conn.on('data', function (pkt) {
                        if (pkt && pkt._sys === 'room_full') {
                            teardownTransport(false);
                            state.phase = 'idle';
                            state.role = null;
                            setStatus('Room ' + code + ' is already full (2/2 players).', 'error');
                            renderModal();
                            syncTriggerBtn();
                            return;
                        }
                        handleIncomingPacket(pkt);
                    });
                    conn.on('close', function () {
                        if (dataConn === conn && state.phase !== 'idle') {
                            handlePeerDisconnected('Host closed the room');
                        }
                    });
                    conn.on('error', function () {
                        if (dataConn === conn && state.phase !== 'idle') {
                            handlePeerDisconnected('Connection error');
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
                state.phase = 'idle';
                state.role = null;
                setStatus(err.message || 'Unable to connect online.', 'error');
                renderModal();
                syncTriggerBtn();
            });
        }

        if (bc) {
            localBc = bc;
            bc.onmessage = function (ev) {
                var msg = ev.data;
                if (!msg || !msg._cgmp || msg.to !== tabId || msg.code !== code) return;
                if (msg.joinAccepted && !connectedLocally) {
                    connectedLocally = true;
                    localPeerTabId = msg.from;
                    state.transport = 'local';
                    state.pingMs = 1;
                    rawSend({
                        _sys: 'hello',
                        game: adapter ? adapter.id : '',
                        player: state.localPlayer
                    });
                    return;
                }
                if (connectedLocally && msg.from === localPeerTabId && msg.packet) {
                    handleIncomingPacket(msg.packet);
                }
            };
            bc.postMessage({ _cgmp: 1, from: tabId, code: code, joinRequest: true });
            setTimeout(startWebRtcJoin, 240);
        } else {
            startWebRtcJoin();
        }
    }

    /* ---------- Homepage Room Probe (for index.html Join Room) ---------- */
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
                        try { bc.close(); } catch (e) {}
                        done(true, msg.probeReply);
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
                        var conn = p.connect(PEER_PREFIX + code, { reliable: true, metadata: { probe: true } });
                        conn.on('data', function (pkt) {
                            if (pkt && pkt._probeReply) {
                                clearTimeout(timer);
                                try { conn.close(); p.destroy(); } catch (e) {}
                                done(true, pkt._probeReply);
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
        state.peerPlayer = null;
        state.localReady = false;
        state.peerReady = false;
        state.localRematch = false;
        state.peerRematch = false;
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
        if (!adapter || triggerBtn) return;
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

        var btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'cgmp-open-btn';
        btn.className = 'cgmp-trigger-btn';
        btn.title = 'Play 1v1 or Co-op Multiplayer';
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
            else if (state.phase === 'lobby' || state.phase === 'hosting') lbl.textContent = state.code;
            else lbl.textContent = 'Play Online';
        }
    }

    function ensureModal() {
        if (modalOverlay) return;
        var ov = document.createElement('div');
        ov.className = 'cgmp-overlay';
        ov.id = 'cgmp-modal';
        ov.setAttribute('role', 'dialog');
        ov.setAttribute('aria-modal', 'true');
        ov.innerHTML =
            '<div class="cgmp-card">' +
                '<div class="cgmp-head">' +
                    '<div class="cgmp-title-wrap">' +
                        '<span class="cgmp-kicker">P2P Multiplayer · 1v1 &amp; Co-op</span>' +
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
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && modalOverlay && modalOverlay.classList.contains('open')) {
                closeModal();
            }
        });
    }

    function openModal() {
        ensureModal();
        state.localPlayer = getLocalPlayer();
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
                state.peerReady = false;
                playSfx('click');
                if (state.role === 'host') syncLobbyStateToPeer();
                renderModal();
            });
        }
        var optBtns = modalBody.querySelectorAll('[data-cgmp-opt]');
        for (var j = 0; j < optBtns.length; j++) {
            optBtns[j].addEventListener('click', function () {
                if (state.role !== 'host' && state.phase !== 'idle') return;
                state.options[this.getAttribute('data-cgmp-opt')] = this.getAttribute('data-cgmp-val');
                state.localReady = false;
                state.peerReady = false;
                playSfx('click');
                if (state.role === 'host') syncLobbyStateToPeer();
                renderModal();
            });
        }
    }

    function renderModal() {
        if (!modalBody || !adapter) return;
        modalTitle.textContent = adapter.name + ' · Multiplayer';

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
                        '<p>Generate a 4-character code and direct invite link for a friend.</p>' +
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
        var p1 = isHost ? state.localPlayer : state.peerPlayer;
        var p2 = isHost ? state.peerPlayer : state.localPlayer;
        var p1Ready = isHost ? state.localReady : state.peerReady;
        var p2Ready = isHost ? state.peerReady : state.localReady;

        var slotHtml = function (player, roleLabel, isReady) {
            if (!player) {
                return '<div class="cgmp-player-slot empty">' +
                    '<div class="cgmp-avatar"><i class="fa-solid fa-hourglass-half"></i></div>' +
                    '<div class="cgmp-player-meta"><div class="cgmp-player-name">Waiting for friend…</div><div class="cgmp-player-role">Share code ' + escHtml(state.code) + '</div></div>' +
                '</div>';
            }
            return '<div class="cgmp-player-slot' + (isReady ? ' ready' : '') + '">' +
                '<div class="cgmp-avatar"><i class="fa-solid ' + escHtml(player.icon || 'fa-gamepad') + '"></i></div>' +
                '<div class="cgmp-player-meta"><div class="cgmp-player-name">' + escHtml(player.name) + '</div>' +
                '<div class="cgmp-player-role">' + roleLabel + (isReady ? ' · READY' : '') + '</div></div>' +
            '</div>';
        };

        var primaryActionHtml = '';
        if (state.phase === 'playing') {
            primaryActionHtml = '<button type="button" class="cgmp-btn primary full" id="cgmp-resume-btn">Return to Match</button>';
        } else if (state.peerPlayer) {
            primaryActionHtml = '<button type="button" class="cgmp-btn ' + (state.localReady ? 'success' : 'primary') + ' full" id="cgmp-ready-btn">' +
                (state.localReady ? '✓ Ready (Waiting for other player)' : 'Ready Up') +
            '</button>';
            if (isHost) {
                primaryActionHtml += '<button type="button" class="cgmp-btn primary" id="cgmp-force-start-btn" title="Start immediately">Start Now</button>';
            }
        }

        modalBody.innerHTML =
            '<div class="cgmp-code-banner">' +
                '<div>' +
                    '<div class="cgmp-label" style="margin-bottom:0.15rem;">Room Code</div>' +
                    '<div class="cgmp-code-value">' + escHtml(state.code) + '</div>' +
                    '<div class="cgmp-code-sub">' + (state.transport === 'local' ? 'Same-browser instant link' : 'WebRTC P2P private room') + '</div>' +
                '</div>' +
                '<div class="cgmp-btn-row">' +
                    '<button type="button" class="cgmp-btn" id="cgmp-copy-code">Copy Code</button>' +
                    '<button type="button" class="cgmp-btn primary" id="cgmp-copy-link">Copy Invite Link</button>' +
                '</div>' +
            '</div>' +
            statusHtml +
            '<div class="cgmp-roster">' +
                slotHtml(p1, 'Host', p1Ready) +
                slotHtml(p2, 'Guest', p2Ready) +
            '</div>' +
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
            readyBtn.addEventListener('click', function () {
                state.localReady = !state.localReady;
                playSfx('click');
                rawSend({ _sys: 'ready', ready: state.localReady, player: state.localPlayer });
                renderModal();
                checkBothReadyToLaunch();
            });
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
        if (navigator.clipboard && navigator.clipboard.writeText) {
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
        if (hudEl) return;
        var el = document.createElement('div');
        el.className = 'cgmp-hud';
        el.id = 'cgmp-hud';
        el.innerHTML =
            '<span class="cgmp-hud-badge" id="cgmp-hud-badge">1V1</span>' +
            '<div class="cgmp-hud-body" id="cgmp-hud-body">' +
                '<span class="cgmp-hud-stat" id="cgmp-hud-local"><span id="cgmp-hud-local-lbl">You</span> <strong id="cgmp-hud-local-val">0</strong></span>' +
                '<span class="cgmp-hud-stat" id="cgmp-hud-peer"><span id="cgmp-hud-peer-lbl">Peer</span> <strong id="cgmp-hud-peer-val">0</strong></span>' +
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
            rawSend({ _sys: 'emote', emote: em });
            showFloatingEmote('You: ' + em);
            playSfx('pop');
        });
        el.querySelector('#cgmp-hud-lobby-btn').addEventListener('click', openModal);
        el.querySelector('#cgmp-hud-toggle-btn').addEventListener('click', function () {
            state.hudCollapsed = !state.hudCollapsed;
            hudEl.classList.toggle('collapsed', state.hudCollapsed);
            this.textContent = state.hudCollapsed ? '+' : '−';
        });
    }

    function showHud() {
        ensureHud();
        var badge = hudEl.querySelector('#cgmp-hud-badge');
        var isCoop = state.mode === 'coop';
        badge.textContent = (isCoop ? 'CO-OP' : '1V1') + ' · ' + state.code;
        badge.classList.toggle('coop', isCoop);
        hudEl.querySelector('#cgmp-hud-local-lbl').textContent = state.localPlayer.name;
        hudEl.querySelector('#cgmp-hud-peer-lbl').textContent = state.peerPlayer ? state.peerPlayer.name : 'Peer';
        hudEl.querySelector('#cgmp-hud-local-val').textContent = '';
        hudEl.querySelector('#cgmp-hud-peer-val').textContent = '';
        hudEl.querySelector('#cgmp-hud-status').textContent = '';
        hudEl.querySelector('#cgmp-hud-extra').innerHTML = '';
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
        var localStat = hudEl.querySelector('#cgmp-hud-local');
        var peerStat = hudEl.querySelector('#cgmp-hud-peer');
        if (opts.localLabel !== undefined) hudEl.querySelector('#cgmp-hud-local-lbl').textContent = opts.localLabel;
        if (opts.localValue !== undefined) hudEl.querySelector('#cgmp-hud-local-val').textContent = String(opts.localValue);
        if (opts.peerLabel !== undefined) hudEl.querySelector('#cgmp-hud-peer-lbl').textContent = opts.peerLabel;
        if (opts.peerValue !== undefined) hudEl.querySelector('#cgmp-hud-peer-val').textContent = String(opts.peerValue);
        if (opts.status !== undefined) hudEl.querySelector('#cgmp-hud-status').textContent = opts.status;
        if (opts.extraHtml !== undefined) hudEl.querySelector('#cgmp-hud-extra').innerHTML = opts.extraHtml;
        if (opts.turn !== undefined) {
            localStat.classList.toggle('active-turn', opts.turn === 'local');
            peerStat.classList.toggle('active-turn', opts.turn === 'peer');
        }
        localStat.style.display = opts.hideScores ? 'none' : '';
        peerStat.style.display = opts.hideScores ? 'none' : '';
    }

    function showFloatingEmote(text) {
        var el = document.createElement('div');
        el.className = 'cgmp-emote-float';
        el.textContent = text;
        document.body.appendChild(el);
        setTimeout(function () { el.remove(); }, 2000);
    }

    /* ---------- Match Result Overlay ---------- */
    function ensureResultOverlay() {
        if (resultOverlay) return;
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
            state.localRematch = !state.localRematch;
            playSfx('click');
            rawSend({ _sys: 'rematch_vote', vote: state.localRematch });
            updateResultRematchUI();
            if (state.role === 'host' && state.localRematch && state.peerRematch) {
                triggerHostStartMatch();
            }
        });
        ov.querySelector('#cgmp-res-lobby-btn').addEventListener('click', function () {
            rawSend({ _sys: 'back_to_lobby' });
            hideResultOverlay();
            hideHud();
            state.phase = 'lobby';
            state.localReady = false;
            state.peerReady = false;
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
        if (state.localRematch) {
            btn.className = 'cgmp-btn success full';
            btn.textContent = state.peerRematch ? 'Starting Rematch…' : '✓ Rematch Ready (Waiting…)';
        } else {
            btn.className = 'cgmp-btn primary full';
            btn.textContent = state.peerRematch ? 'Accept Rematch!' : 'Rematch';
        }
    }

    function showResult(opts) {
        if (!opts) return;
        ensureResultOverlay();
        state.localRematch = false;
        state.peerRematch = false;

        var outcome = opts.outcome || 'draw';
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
                var params = new URLSearchParams(window.location.search);
                var roomParam = sanitizeCode(params.get('room'));
                if (roomParam.length === 4) {
                    openModal();
                    joinRoom(roomParam);
                }
            } catch (e) { /* ignore */ }
        };

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', boot);
        } else {
            // Let cg-shell mount its buttons first on the same tick
            setTimeout(boot, 0);
        }
    }

    window.addEventListener('beforeunload', function () {
        if (state.phase !== 'idle') teardownTransport(true);
    });

    /* ---------- Public API ---------- */
    var api = {
        register: register,
        send: sendGameMessage,
        openModal: openModal,
        closeModal: closeModal,
        leave: leaveRoom,
        probeRoom: probeRoom,
        setHud: setHud,
        showResult: showResult,
        hideResult: hideResultOverlay,
        createRng: createRng,
        hashSeed: hashSeed,
        isActive: function () { return state.phase === 'playing'; },
        isInRoom: function () { return state.phase !== 'idle'; },
        isHost: function () { return state.role === 'host'; },
        getRole: function () { return state.role; },
        getMode: function () { return state.mode; },
        getOptions: function () { return Object.assign({}, state.options); },
        getSeed: function () { return state.seed; },
        getCode: function () { return state.code; },
        getPlayers: function () {
            return {
                local: Object.assign({}, state.localPlayer),
                peer: state.peerPlayer ? Object.assign({}, state.peerPlayer) : null
            };
        }
    };

    window.CGMP = api;
    if (window.CG) window.CG.MP = api;
})(window, document);
