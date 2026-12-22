/* ============================================================
   ATELIER CHARACTER-DLE MULTIPLAYER ADAPTER (atelier-dle-mp.js)
   Unlocks 1v1 Attribute Race + 1v1 Co-op Shared Board for all
   8 character-dle games using shared/cg-mp.js.
   ============================================================ */
(function (window, document) {
    'use strict';

    function attach(cfg) {
        if (!window.CGMP || !cfg) return;

        var st = {
            mode: '1v1',
            localDone: false,
            localSolved: false,
            localAttempts: 0,
            peerDone: false,
            peerSolved: false,
            peerAttempts: 0,
            peerRows: [],
            coopTurn: 0,
            receivingRemote: false,
            lastObservedLen: 0
        };

        var inputEl = cfg.inputEl || document.querySelector('#character-input, #hero-input, #champ-input, #resonator-input, #agent-input');
        var btnGuess = cfg.btnGuess || document.getElementById('btn-guess');
        var guessesContainer = cfg.guessesContainer || document.getElementById('guesses-container');
        var toastEl = cfg.toastEl || document.getElementById('toast');
        var victoryModal = cfg.victoryModal || document.getElementById('victory-modal');
        var gameoverModal = cfg.gameoverModal || document.getElementById('gameover-modal');

        function maxG() {
            return typeof cfg.getMaxGuesses === 'function' ? cfg.getMaxGuesses() : 8;
        }

        function canAct() {
            if (!CGMP.isActive()) return true;
            if (st.mode === '1v1') return !st.localDone;
            var isHostTurn = (st.coopTurn % 2) === 0;
            return CGMP.isHost() ? isHostTurn : !isHostTurn;
        }

        function hideSoloModals() {
            if (victoryModal) victoryModal.classList.remove('active', 'open');
            if (gameoverModal) gameoverModal.classList.remove('active', 'open');
        }

        function buildMiniHtml() {
            if (!st.peerRows.length) return '';
            var html = '<div class="cgmp-mini-rows">';
            for (var i = 0; i < st.peerRows.length; i++) {
                html += '<div class="cgmp-mini-row">';
                for (var j = 0; j < st.peerRows[i].length; j++) {
                    html += '<span class="cgmp-mini-cell ' + st.peerRows[i][j] + '"></span>';
                }
                html += '</div>';
            }
            html += '</div>';
            return html;
        }

        function refreshHud() {
            if (!CGMP.isActive()) return;
            var players = CGMP.getPlayers();
            var hist = cfg.getHistory();
            var mx = maxG();
            if (st.mode === '1v1') {
                CGMP.setHud({
                    localLabel: players.local.name,
                    localValue: st.localDone ? (st.localSolved ? st.localAttempts + '/' + mx + ' ✓' : 'X/' + mx) : hist.length + '/' + mx,
                    peerLabel: players.peer ? players.peer.name : 'Rival',
                    peerValue: st.peerDone ? (st.peerSolved ? st.peerAttempts + '/' + mx + ' ✓' : 'X/' + mx) : st.peerRows.length + '/' + mx,
                    status: st.localDone && !st.peerDone ? 'Waiting for rival…' : 'Attribute Race',
                    extraHtml: buildMiniHtml()
                });
            } else {
                var myTurn = canAct();
                CGMP.setHud({
                    localLabel: 'Guesses',
                    localValue: hist.length + '/' + mx,
                    peerLabel: 'Turn',
                    peerValue: myTurn ? 'Yours' : (players.peer ? players.peer.name : 'Partner'),
                    status: myTurn ? 'Your turn to guess!' : 'Waiting for ' + (players.peer ? players.peer.name : 'partner') + '…',
                    turn: myTurn ? 'local' : 'peer'
                });
            }
        }

        function checkRaceEnd() {
            if (!st.localDone || !st.peerDone) return;
            var players = CGMP.getPlayers();
            var target = cfg.getTarget();
            var mx = maxG();
            var outcome = 'draw';
            var title = 'Tie Game!';
            if (st.localSolved && !st.peerSolved) { outcome = 'win'; title = 'You Solved It First!'; }
            else if (!st.localSolved && st.peerSolved) { outcome = 'loss'; title = (players.peer ? players.peer.name : 'Rival') + ' Won!'; }
            else if (st.localSolved && st.peerSolved) {
                if (st.localAttempts < st.peerAttempts) { outcome = 'win'; title = 'You Won (Fewer Guesses)!'; }
                else if (st.localAttempts > st.peerAttempts) { outcome = 'loss'; title = (players.peer ? players.peer.name : 'Rival') + ' Won!'; }
                else { outcome = 'draw'; title = 'Dead Heat (' + st.localAttempts + '/' + mx + ')!'; }
            } else {
                title = 'Both Stumped!';
            }
            hideSoloModals();
            CGMP.showResult({
                outcome: outcome,
                title: title,
                subtitle: 'Mystery pick was ' + (target ? target.name : '?'),
                stats: [
                    { label: players.local.name, value: st.localSolved ? st.localAttempts + '/' + mx : 'X/' + mx },
                    { label: players.peer ? players.peer.name : 'Rival', value: st.peerSolved ? st.peerAttempts + '/' + mx : 'X/' + mx }
                ]
            });
        }

        // Capture-phase turn gate for Co-op & finished 1v1
        if (btnGuess) {
            btnGuess.addEventListener('click', function (e) {
                if (!CGMP.isActive() || st.receivingRemote) return;
                if (!canAct()) {
                    e.stopImmediatePropagation();
                    e.preventDefault();
                    if (toastEl) toastEl.textContent = st.mode === 'coop' ? "Wait for your partner's guess!" : 'Waiting for rival to finish…';
                }
            }, true);
        }
        if (inputEl) {
            inputEl.addEventListener('keydown', function (e) {
                if (e.key !== 'Enter' || !CGMP.isActive() || st.receivingRemote) return;
                if (!canAct()) {
                    e.stopImmediatePropagation();
                    e.preventDefault();
                    if (toastEl) toastEl.textContent = st.mode === 'coop' ? "Wait for your partner's guess!" : 'Waiting for rival to finish…';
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

                // Extract anonymized color codes from the newest rendered row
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
                    CGMP.send('row', { codes: codes, solved: solved, failed: failed, attempts: hist.length });
                    if (solved || failed) {
                        st.localDone = true;
                        st.localSolved = solved;
                        st.localAttempts = hist.length;
                        refreshHud();
                        checkRaceEnd();
                    } else {
                        refreshHud();
                    }
                } else {
                    if (!st.receivingRemote) {
                        CGMP.send('coop_guess', { name: lastName });
                    }
                    st.coopTurn++;
                    if (solved) {
                        CGMP.showResult({
                            outcome: 'coop-win',
                            title: 'Team Found ' + (target ? target.name : 'It') + '!',
                            subtitle: cfg.name + ' Co-op',
                            stats: [{ label: 'Team Guesses', value: hist.length + '/' + mx }]
                        });
                    } else if (failed) {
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

        CGMP.register({
            id: cfg.id,
            name: cfg.name,
            href: cfg.href,
            modes: [
                { id: '1v1', label: '1v1 Attribute Race', desc: 'Same mystery character — solve in fewer guesses with live rival tiles' },
                { id: 'coop', label: '1v1 Co-op Board', desc: 'Share 8 guesses & alternate picks together' }
            ],
            isAssetsReady: function () {
                var pool = cfg.getPool();
                return Array.isArray(pool) && pool.length > 0;
            },
            onStart: function (ctx) {
                var pool = cfg.getPool();
                if (!pool || !pool.length) return;
                var picked = ctx.rng.pick(pool);
                st.mode = ctx.mode;
                st.localDone = false;
                st.localSolved = false;
                st.localAttempts = 0;
                st.peerDone = false;
                st.peerSolved = false;
                st.peerAttempts = 0;
                st.peerRows = [];
                st.coopTurn = 0;
                st.receivingRemote = false;
                st.lastObservedLen = 0;

                hideSoloModals();
                cfg.startOnlineRound(picked);
                if (toastEl) {
                    toastEl.textContent = ctx.mode === 'coop'
                        ? (ctx.isHost ? 'Co-op started — you guess first!' : 'Co-op started — partner guesses first!')
                        : '1v1 Race started! Find the mystery character!';
                }
                refreshHud();
            },
            onMessage: function (type, payload) {
                if (type === 'row' && payload) {
                    if (Array.isArray(payload.codes)) st.peerRows.push(payload.codes);
                    if (payload.solved || payload.failed) {
                        st.peerDone = true;
                        st.peerSolved = Boolean(payload.solved);
                        st.peerAttempts = payload.attempts || st.peerRows.length;
                    }
                    refreshHud();
                    checkRaceEnd();
                } else if (type === 'coop_guess' && payload && payload.name) {
                    st.receivingRemote = true;
                    try { cfg.submitName(payload.name); } finally { st.receivingRemote = false; }
                }
            },
            onExit: function () {
                hideSoloModals();
                if (typeof cfg.exitOnline === 'function') cfg.exitOnline();
            }
        });
    }

    window.AtelierDleMP = { attach: attach };
})(window, document);
