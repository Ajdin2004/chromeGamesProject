/* ============================================================
   ATELIER CHARACTER-DLE MULTIPLAYER ADAPTER (atelier-dle-mp.js)
   Unlocks 2-4P Attribute Race + 2-4P Turn-Based Co-op for all
   8 character-dle games using shared/cg-mp.js.
   ============================================================ */
(function (window, document) {
    'use strict';

    function getRoster(ctx) {
        if (ctx && Array.isArray(ctx.players) && ctx.players.length) {
            return ctx.players.map(function (p, i) {
                return {
                    id: p.id || (p.isHost ? 'host' : 'p-' + i),
                    name: p.name || ('Player ' + (i + 1)),
                    index: typeof p.index === 'number' ? p.index : i
                };
            });
        }
        var pl = window.CGMP && typeof CGMP.getPlayers === 'function' ? CGMP.getPlayers() : null;
        if (pl && Array.isArray(pl.all) && pl.all.length) {
            return pl.all.map(function (p, i) {
                return {
                    id: p.id || (p.isHost ? 'host' : 'p-' + i),
                    name: p.name || ('Player ' + (i + 1)),
                    index: typeof p.index === 'number' ? p.index : i
                };
            });
        }
        var out = [];
        if (pl && pl.local) out.push({ id: (ctx && ctx.localId) || 'local', name: pl.local.name || 'You', index: (ctx && typeof ctx.playerIndex === 'number') ? ctx.playerIndex : 0 });
        if (pl && pl.peer) out.push({ id: 'peer', name: pl.peer.name || 'Rival', index: (ctx && ctx.isHost) ? 1 : 0 });
        out.sort(function (a, b) { return a.index - b.index; });
        return out;
    }

    function attach(cfg) {
        if (!window.CGMP || !cfg) return;

        var st = {
            mode: '1v1',
            localId: 'local',
            playerIndex: 0,
            playerCount: 2,
            roster: [],
            byId: {},
            coopTurn: 0,
            receivingRemote: false,
            remotePendingName: null,
            lastObservedLen: 0,
            resultShown: false,
            activeCustomMode: null
        };

        var inputEl = cfg.inputEl || document.querySelector('#character-input, #hero-input, #champ-input, #resonator-input, #agent-input, #frame-input, #operator-input');
        var btnGuess = cfg.btnGuess || document.getElementById('btn-guess');
        var guessesContainer = cfg.guessesContainer || document.getElementById('guesses-container');
        var toastEl = cfg.toastEl || document.getElementById('toast');
        var victoryModal = cfg.victoryModal || document.getElementById('victory-modal');
        var gameoverModal = cfg.gameoverModal || document.getElementById('gameover-modal');

        function maxG() {
            return typeof cfg.getMaxGuesses === 'function' ? cfg.getMaxGuesses() : 8;
        }

        function ensurePlayer(id, name) {
            if (!st.byId[id]) {
                st.byId[id] = {
                    id: id,
                    name: name || 'Player',
                    done: false,
                    solved: false,
                    attempts: 0,
                    rows: [],
                    left: false
                };
            } else if (name) {
                st.byId[id].name = name;
            }
            return st.byId[id];
        }

        function getActiveTurnPlayer() {
            if (!st.roster.length) return null;
            var turnIdx = st.coopTurn % Math.max(1, st.playerCount);
            for (var i = 0; i < st.roster.length; i++) {
                if (st.roster[i].index === turnIdx) return st.roster[i];
            }
            return st.roster[turnIdx % st.roster.length];
        }

        function canAct() {
            if (!CGMP.isActive()) return true;
            if (st.resultShown) return false;
            var me = st.byId[st.localId];
            if (st.mode === '1v1') return !me || !me.done;
            return st.playerIndex === (st.coopTurn % Math.max(1, st.playerCount));
        }

        function hideSoloModals() {
            if (victoryModal) victoryModal.classList.remove('active', 'open');
            if (gameoverModal) gameoverModal.classList.remove('active', 'open');
        }

        function buildMiniHtml(rows) {
            if (!rows || !rows.length) return '';
            var html = '<div class="cgmp-mini-rows">';
            for (var i = 0; i < rows.length; i++) {
                var row = Array.isArray(rows[i]) ? rows[i] : [];
                html += '<div class="cgmp-mini-row">';
                for (var j = 0; j < row.length; j++) {
                    var c = row[j];
                    var safe = (c === 'g' || c === 'y' || c === 'r' || c === 'x') ? c : 'x';
                    html += '<span class="cgmp-mini-cell ' + safe + '"></span>';
                }
                html += '</div>';
            }
            html += '</div>';
            return html;
        }

        function sortedRaceEntries() {
            var list = st.roster.map(function (p) { return ensurePlayer(p.id, p.name); });
            list.sort(function (a, b) {
                if (a.left !== b.left) return a.left ? 1 : -1;
                if (a.solved !== b.solved) return a.solved ? -1 : 1;
                if (a.solved && b.solved && a.attempts !== b.attempts) return a.attempts - b.attempts;
                if (a.done !== b.done) return a.done ? 1 : -1;
                return b.rows.length - a.rows.length;
            });
            return list;
        }

        function refreshHud() {
            if (!CGMP.isActive()) return;
            var hist = cfg.getHistory() || [];
            var mx = maxG();
            var me = ensurePlayer(st.localId);

            if (st.mode === '1v1') {
                if (st.playerCount <= 2 && typeof CGMP.setHud === 'function') {
                    var rival = null;
                    for (var i = 0; i < st.roster.length; i++) {
                        if (st.roster[i].id !== st.localId) {
                            rival = ensurePlayer(st.roster[i].id, st.roster[i].name);
                            break;
                        }
                    }
                    CGMP.setHud({
                        localLabel: me.name,
                        localValue: me.done ? (me.solved ? me.attempts + '/' + mx + ' ✓' : 'X/' + mx) : hist.length + '/' + mx,
                        peerLabel: rival ? rival.name : 'Rival',
                        peerValue: rival ? (rival.done ? (rival.solved ? rival.attempts + '/' + mx + ' ✓' : 'X/' + mx) : rival.rows.length + '/' + mx) : '0/' + mx,
                        status: me.done && rival && !rival.done && !rival.left ? 'Waiting for ' + rival.name + '…' : 'Attribute Race',
                        extraHtml: rival ? buildMiniHtml(rival.rows) : ''
                    });
                } else if (typeof CGMP.setStandings === 'function') {
                    var entries = sortedRaceEntries();
                    var rows = entries.map(function (p) {
                        var count = p.id === st.localId ? hist.length : p.rows.length;
                        var val = p.left ? 'Left' : (p.done ? (p.solved ? p.attempts + '/' + mx + ' ✓' : 'X/' + mx) : count + '/' + mx);
                        return {
                            id: p.id,
                            name: p.name,
                            value: val,
                            active: p.id === st.localId && !p.done,
                            dead: p.left || (p.done && !p.solved)
                        };
                    });
                    var pending = entries.filter(function (p) { return !p.left && !p.done; }).length;
                    CGMP.setStandings(rows, me.done && pending > 0 ? 'Waiting for ' + pending + ' player(s)…' : 'Attribute Race · ' + st.playerCount + 'P');
                }
            } else {
                var myTurn = canAct();
                var activeP = getActiveTurnPlayer();
                var activeName = activeP ? activeP.name : 'Partner';
                if (st.playerCount > 2 && typeof CGMP.setStandings === 'function') {
                    var coopRows = st.roster.map(function (p) {
                        var isTurn = activeP && p.id === activeP.id;
                        return {
                            id: p.id,
                            name: p.name,
                            value: isTurn ? 'GUESSING' : 'Wait',
                            active: isTurn
                        };
                    });
                    CGMP.setStandings(coopRows, (myTurn ? 'Your turn!' : activeName + "'s turn") + ' · ' + hist.length + '/' + mx + ' guesses');
                } else {
                    CGMP.setHud({
                        localLabel: 'Guesses',
                        localValue: hist.length + '/' + mx,
                        peerLabel: 'Turn',
                        peerValue: myTurn ? 'Yours' : activeName,
                        status: myTurn ? 'Your turn to guess!' : 'Waiting for ' + activeName + '…',
                        turn: myTurn ? 'local' : 'peer'
                    });
                }
            }
        }

        function checkRaceEnd() {
            if (st.mode !== '1v1' || st.resultShown) return;
            var active = st.roster.map(function (p) { return ensurePlayer(p.id, p.name); }).filter(function (p) { return !p.left; });
            if (!active.length) return;
            for (var i = 0; i < active.length; i++) {
                if (!active[i].done) return;
            }
            st.resultShown = true;

            var target = cfg.getTarget();
            var mx = maxG();
            var me = ensurePlayer(st.localId);
            var ranked = sortedRaceEntries();
            var solvers = active.filter(function (p) { return p.solved; });

            var outcome = 'draw';
            var title = 'Everyone Stumped!';
            if (solvers.length > 0) {
                var bestAttempts = Math.min.apply(null, solvers.map(function (p) { return p.attempts; }));
                var winners = solvers.filter(function (p) { return p.attempts === bestAttempts; });
                var iWon = winners.some(function (p) { return p.id === st.localId; });
                if (iWon && winners.length === 1) {
                    outcome = 'win';
                    title = 'You Won the Attribute Race!';
                } else if (iWon && winners.length > 1) {
                    outcome = 'draw';
                    title = 'Tied for 1st (' + bestAttempts + '/' + mx + ')!';
                } else {
                    outcome = 'loss';
                    title = (winners.length === 1 ? winners[0].name + ' Won!' : winners.map(function (w) { return w.name; }).join(' & ') + ' Tied for 1st!');
                }
            } else if (active.length === 2) {
                title = 'Both Stumped!';
            }

            hideSoloModals();
            CGMP.showResult({
                outcome: outcome,
                title: title,
                subtitle: 'Mystery pick was ' + (target ? target.name : '?'),
                stats: ranked.map(function (p) {
                    return {
                        label: p.name + (p.id === st.localId ? ' (You)' : ''),
                        value: p.left ? 'Left' : (p.solved ? p.attempts + '/' + mx + ' ✓' : 'X/' + mx)
                    };
                })
            });
        }

        function isCustomOrFree() {
            return Boolean(st.activeCustomMode) || (typeof cfg.isFreeGuessMode === 'function' && cfg.isFreeGuessMode());
        }

        function checkFreeCoopState(wasRemote, guessName) {
            if (!st.activeCustomMode || !cfg.freeCoopActive || !cfg.freeCoopActive()) return;
            var hist = cfg.getHistory() || [];
            var target = cfg.getTarget();
            var mx = maxG();
            if (!wasRemote && guessName) {
                CGMP.send('free_coop_guess', { name: guessName });
            }
            var solved = Boolean(target && hist.length && hist[hist.length - 1] === target.name);
            var failed = !solved && hist.length >= mx;
            if (solved || failed) {
                st.resultShown = true;
                setTimeout(hideSoloModals, 30);
                CGMP.showResult({
                    outcome: solved ? 'coop-win' : 'coop-loss',
                    title: solved ? ('Team Found ' + (target ? target.name : 'It') + '!') : 'Out of Guesses!',
                    subtitle: 'Answer was ' + (target ? target.name : '?'),
                    stats: [{ label: 'Team Guesses', value: hist.length + '/' + mx }]
                });
            } else if (typeof CGMP.setHud === 'function') {
                CGMP.setHud({
                    localLabel: 'Team Guesses',
                    localValue: hist.length + '/' + mx,
                    peerLabel: 'Mode',
                    peerValue: 'Co-op',
                    status: 'Free-for-all — anyone can guess!',
                    turn: 'local'
                });
            }
        }

        function scheduleFreeCoopCheck() {
            if (!CGMP.isActive() || st.receivingRemote || !st.activeCustomMode || !cfg.freeCoopActive || !cfg.freeCoopActive()) return;
            var prevLen = (cfg.getHistory() || []).length;
            setTimeout(function () {
                if (st.resultShown || !CGMP.isActive()) return;
                var hist = cfg.getHistory() || [];
                if (hist.length > prevLen) {
                    checkFreeCoopState(false, hist[hist.length - 1]);
                }
            }, 0);
        }

        // Capture-phase turn gate for Co-op & finished Race
        if (btnGuess) {
            btnGuess.addEventListener('click', function (e) {
                if (!CGMP.isActive() || st.receivingRemote) return;
                if (isCustomOrFree()) { scheduleFreeCoopCheck(); return; }
                if (!canAct()) {
                    e.stopImmediatePropagation();
                    e.preventDefault();
                    var activeP = getActiveTurnPlayer();
                    if (toastEl) toastEl.textContent = st.mode === 'coop'
                        ? ("Wait for " + (activeP ? activeP.name : 'teammate') + "'s guess!")
                        : 'Waiting for other players to finish…';
                }
            }, true);
        }
        if (inputEl) {
            inputEl.addEventListener('keydown', function (e) {
                if (e.key !== 'Enter' || !CGMP.isActive() || st.receivingRemote) return;
                if (isCustomOrFree()) { scheduleFreeCoopCheck(); return; }
                if (!canAct()) {
                    e.stopImmediatePropagation();
                    e.preventDefault();
                    var activeP = getActiveTurnPlayer();
                    if (toastEl) toastEl.textContent = st.mode === 'coop'
                        ? ("Wait for " + (activeP ? activeP.name : 'teammate') + "'s guess!")
                        : 'Waiting for other players to finish…';
                }
            }, true);
        }

        // Observe newly rendered guess rows to sync progress / coop guesses automatically
        if (guessesContainer && typeof MutationObserver === 'function') {
            var obs = new MutationObserver(function () {
                if (!CGMP.isActive()) return;
                var hist = cfg.getHistory();
                if (!hist || hist.length <= st.lastObservedLen) return;
                st.lastObservedLen = hist.length;

                var lastName = hist[hist.length - 1];
                var target = cfg.getTarget();
                var mx = maxG();
                var solved = Boolean(target && lastName === target.name);
                var failed = !solved && hist.length >= mx;

                var newestRow = guessesContainer.firstElementChild;
                var codes = [];
                if (newestRow) {
                    var boxes = newestRow.querySelectorAll('.attribute-box:not(.character-card):not(.champ-card):not(.hero-card):not(.agent-card):not(.resonator-card)');
                    for (var i = 0; i < boxes.length; i++) {
                        if (boxes[i].classList.contains('correct')) codes.push('g');
                        else if (boxes[i].classList.contains('partial')) codes.push('y');
                        else codes.push('r');
                    }
                }

                if (solved || failed) {
                    setTimeout(hideSoloModals, 30);
                }

                if (st.mode === '1v1') {
                    var me = ensurePlayer(st.localId);
                    me.rows.push(codes);
                    CGMP.send('row', { codes: codes, solved: solved, failed: failed, attempts: hist.length });
                    if (solved || failed) {
                        me.done = true;
                        me.solved = solved;
                        me.attempts = hist.length;
                        refreshHud();
                        checkRaceEnd();
                    } else {
                        refreshHud();
                    }
                } else {
                    var wasRemote = st.receivingRemote || (st.remotePendingName !== null && st.remotePendingName === lastName);
                    if (st.remotePendingName === lastName) st.remotePendingName = null;
                    if (!wasRemote) {
                        CGMP.send('coop_guess', { name: lastName });
                    }
                    st.coopTurn++;
                    if (solved) {
                        st.resultShown = true;
                        CGMP.showResult({
                            outcome: 'coop-win',
                            title: 'Team Found ' + (target ? target.name : 'It') + '!',
                            subtitle: cfg.name + ' Co-op (' + st.playerCount + 'P)',
                            stats: [{ label: 'Team Guesses', value: hist.length + '/' + mx }]
                        });
                    } else if (failed) {
                        st.resultShown = true;
                        CGMP.showResult({
                            outcome: 'coop-loss',
                            title: 'Out of Guesses!',
                            subtitle: 'Answer was ' + (target ? target.name : '?'),
                            stats: [{ label: 'Guesses', value: mx + '/' + mx }]
                        });
                    } else {
                        refreshHud();
                    }
                }
            });
            obs.observe(guessesContainer, { childList: true });
        }

        var registeredModes = [
            { id: 'coop', label: '2–4P Co-op Board', desc: 'Share 8 guesses & rotate picks around the table' }
        ];
        if (Array.isArray(cfg.extraModes)) {
            for (var em = 0; em < cfg.extraModes.length; em++) {
                registeredModes.push(cfg.extraModes[em]);
            }
        }

        // Shared host mode-switch sync across all games that pass cfg.onModeSwitch
        if (typeof cfg.onModeSwitch === 'function') {
            var modeButtons = [
                { id: 'btn-type-classic', type: 'classic' },
                { id: 'btn-type-quote', type: 'quote' },
                { id: 'btn-type-convo', type: 'convo' },
                { id: 'btn-type-skill', type: 'skill' },
                { id: 'btn-type-ability', type: 'ability' },
                { id: 'btn-type-ult', type: 'ult' },
                { id: 'btn-type-mindscape', type: 'mindscape' },
                { id: 'btn-type-groups', type: 'groups' },
                { id: 'btn-type-splash', type: 'splash' }
            ];
            modeButtons.forEach(function (mb) {
                var el = document.getElementById(mb.id);
                if (!el) return;
                el.addEventListener('click', function (e) {
                    if (!CGMP.isActive()) return;
                    e.stopImmediatePropagation();
                    e.preventDefault();
                    var isHost = typeof CGMP.isHost === 'function' ? CGMP.isHost() : true;
                    if (!isHost) {
                        if (toastEl) toastEl.textContent = 'Only the host can switch modes in multiplayer.';
                        return;
                    }
                    var seed = Math.floor(Math.random() * 1000000000);
                    st.resultShown = false;
                    hideSoloModals();
                    CGMP.send('switch_mode', { gameType: mb.type, seed: seed });
                    cfg.onModeSwitch(mb.type, seed);
                    if (mb.type !== 'classic') {
                        st.activeCustomMode = mb.type + '_coop';
                    } else {
                        st.activeCustomMode = null;
                    }
                }, true);
            });
        }

        CGMP.register({
            id: cfg.id,
            name: cfg.name,
            href: cfg.href,
            maxPlayers: 4,
            modes: registeredModes,
            isAssetsReady: function () {
                var pool = cfg.getPool();
                return Array.isArray(pool) && pool.length > 0;
            },
            onStart: function (ctx) {
                if (Array.isArray(cfg.extraModes) && cfg.extraModes.some(function (m) { return m.id === ctx.mode; })) {
                    st.activeCustomMode = ctx.mode;
                    st.mode = ctx.mode;
                    st.resultShown = false;
                    hideSoloModals();
                    if (typeof cfg.onCustomStart === 'function') cfg.onCustomStart(ctx);
                    return;
                }
                st.activeCustomMode = null;
                var pool = cfg.getPool();
                if (!pool || !pool.length) return;
                var picked = ctx.rng.pick(pool);
                st.mode = ctx.mode;
                st.roster = getRoster(ctx);
                st.localId = ctx.localId || (ctx.isHost ? 'host' : 'local');
                st.playerIndex = typeof ctx.playerIndex === 'number' ? ctx.playerIndex : (ctx.isHost ? 0 : 1);
                st.playerCount = ctx.playerCount || st.roster.length || 2;
                st.byId = {};
                for (var i = 0; i < st.roster.length; i++) {
                    ensurePlayer(st.roster[i].id, st.roster[i].name);
                }
                ensurePlayer(st.localId, ctx.localPlayer ? ctx.localPlayer.name : 'You');
                st.coopTurn = 0;
                st.receivingRemote = false;
                st.remotePendingName = null;
                st.lastObservedLen = 0;
                st.resultShown = false;

                hideSoloModals();
                cfg.startOnlineRound(picked);
                if (toastEl) {
                    var activeP = getActiveTurnPlayer();
                    toastEl.textContent = canAct()
                        ? 'Co-op started — you guess first!'
                        : 'Co-op started — ' + (activeP ? activeP.name : 'Host') + ' guesses first!';
                }
                refreshHud();
            },
            onMessage: function (type, payload, ctx, fromPeerId) {
                if (type === 'switch_mode' && payload && payload.gameType && typeof cfg.onModeSwitch === 'function') {
                    st.resultShown = false;
                    hideSoloModals();
                    cfg.onModeSwitch(payload.gameType, payload.seed);
                    st.activeCustomMode = payload.gameType !== 'classic' ? (payload.gameType + '_coop') : null;
                    return;
                }
                if (type === 'free_coop_guess' && st.activeCustomMode && payload && payload.name) {
                    st.receivingRemote = true;
                    try { cfg.submitName(payload.name); } finally { st.receivingRemote = false; }
                    checkFreeCoopState(true, payload.name);
                    return;
                }
                if (typeof cfg.onSharedMessage === 'function' && cfg.onSharedMessage(type, payload, ctx, fromPeerId)) {
                    return;
                }
                if (st.activeCustomMode && typeof cfg.onCustomMessage === 'function') {
                    cfg.onCustomMessage(type, payload, ctx, fromPeerId);
                    return;
                }
                if (type === 'coop_guess' && payload && payload.name) {
                    st.receivingRemote = true;
                    st.remotePendingName = payload.name;
                    try { cfg.submitName(payload.name); } finally { st.receivingRemote = false; }
                }
            },
            onPeerLeave: function (ctx) {
                if (st.activeCustomMode && typeof cfg.onCustomPeerLeave === 'function') {
                    cfg.onCustomPeerLeave(ctx);
                    return;
                }
                var nextRoster = getRoster(ctx);
                var stillHere = {};
                for (var i = 0; i < nextRoster.length; i++) stillHere[nextRoster[i].id] = true;
                Object.keys(st.byId).forEach(function (id) {
                    if (!stillHere[id]) {
                        st.byId[id].left = true;
                        st.byId[id].done = true;
                    }
                });
                st.roster = nextRoster;
                st.playerCount = (ctx && ctx.playerCount) || nextRoster.length || 1;
                if (ctx && typeof ctx.playerIndex === 'number') st.playerIndex = ctx.playerIndex;
                refreshHud();
            },
            onExit: function () {
                st.activeCustomMode = null;
                hideSoloModals();
                if (typeof cfg.onCustomExit === 'function') cfg.onCustomExit();
                if (typeof cfg.exitOnline === 'function') cfg.exitOnline();
            }
        });
    }

    window.AtelierDleMP = { attach: attach };
})(window, document);
