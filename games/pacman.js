(function () {
    'use strict';

    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');
    const wrapper = document.getElementById('gameWrapper');

    const scoreSpan = document.getElementById('scoreDisplay');
    const highSpan = document.getElementById('highDisplay');
    const levelSpan = document.getElementById('levelDisplay');
    const livesHearts = document.getElementById('livesHearts');
    const pauseOverlay = document.getElementById('pauseOverlay');
    const helpOverlay = document.getElementById('helpOverlay');
    const pauseScoreEl = document.getElementById('pauseScore');
    const pauseBestEl = document.getElementById('pauseBest');
    const pauseLevelEl = document.getElementById('pauseLevel');
    const pauseLivesEl = document.getElementById('pauseLives');
    const pacDpad = document.getElementById('pacDpad');

    // ----- CONSTANTS -----
    const COLS = 21;
    const ROWS = 24;
    const LOGICAL_W = 672;
    const LOGICAL_H = 768;
    const TILE = LOGICAL_W / COLS; // 32
    const WALL = '#';
    const DOT = '.';
    const PELLET = 'o';
    const EMPTY = ' ';
    const DOOR = '-';

    // ----- MULTIPLAYER STATE (declared at top to avoid TDZ) -----
    const mp = {
        active: false,
        mode: '1v1',
        isHost: false,
        localId: 'local',
        playerCount: 1,
        coopTarget: 7000,
        rng: null,
        ended: false,
        lastSyncAt: 0,
        players: {}
    };

    function mpGetRoster(mpCtx) {
        if (mpCtx && Array.isArray(mpCtx.players) && mpCtx.players.length) return mpCtx.players;
        const list = [];
        const localId = (mpCtx && mpCtx.localId) || (mpCtx && mpCtx.isHost ? 'host' : 'guest-1');
        if (mpCtx && mpCtx.localPlayer) list.push({ id: localId, name: mpCtx.localPlayer.name || 'You', isHost: !!mpCtx.isHost });
        if (mpCtx && mpCtx.peerPlayer) list.push({ id: mpCtx.isHost ? 'guest-1' : 'host', name: mpCtx.peerPlayer.name || 'Rival', isHost: !mpCtx.isHost });
        return list;
    }

    function mpGetLocalId(mpCtx) {
        return (mpCtx && mpCtx.localId) || (mpCtx && mpCtx.isHost ? 'host' : 'guest-1');
    }

    function mpSetStandings(rows, statusText) {
        if (!window.CGMP || !CGMP.isActive()) return;
        if (typeof CGMP.setStandings === 'function') {
            CGMP.setStandings(rows, statusText);
        } else if (typeof CGMP.setHud === 'function') {
            const me = rows.find((r) => r.id === mp.localId) || rows[0];
            const peer = rows.find((r) => r.id !== mp.localId) || rows[1];
            CGMP.setHud({
                localLabel: me ? me.name : 'You',
                localValue: me ? me.value : '',
                peerLabel: peer ? peer.name : 'Peer',
                peerValue: peer ? peer.value : '',
                status: statusText || ''
            });
        }
    }

    function mpRefreshHud() {
        if (!mp.active) return;
        const list = Object.values(mp.players).sort((a, b) => b.score - a.score);
        const rows = list.map((p) => ({
            id: p.id,
            name: p.id === mp.localId ? `${p.name} (You)` : p.name,
            value: `${p.score.toLocaleString()} · L${p.level} · ${p.alive ? '❤️'.repeat(Math.max(0, Math.min(3, p.lives))) : (p.left ? 'Left' : '💀')}`,
            active: p.id === mp.localId && p.alive,
            dead: !p.alive
        }));
        let statusText = '';
        if (mp.mode === 'coop') {
            const teamScore = list.reduce((sum, p) => sum + (p.score || 0), 0);
            statusText = `Team ${teamScore.toLocaleString()} / ${mp.coopTarget.toLocaleString()}`;
        } else {
            const aliveCount = list.filter((p) => p.alive).length;
            const me = mp.players[mp.localId];
            statusText = (me && !me.alive && aliveCount > 0)
                ? `Run finished · ${aliveCount} still playing`
                : `${aliveCount}/${list.length} alive`;
        }
        mpSetStandings(rows, statusText);
    }

    function mpCheckEnd() {
        if (!mp.active || mp.ended) return;
        const list = Object.values(mp.players);
        if (!list.length) return;
        const activeList = list.filter((p) => !p.left);

        if (mp.mode === 'coop') {
            const teamScore = list.reduce((sum, p) => sum + (p.score || 0), 0);
            const allDead = activeList.every((p) => !p.alive);
            if (teamScore >= mp.coopTarget) {
                mp.ended = true;
                const stats = [
                    { label: 'Team Score', value: `${teamScore.toLocaleString()} / ${mp.coopTarget.toLocaleString()}` },
                    ...list.sort((a, b) => b.score - a.score).map((p) => ({
                        label: p.name,
                        value: `${p.score.toLocaleString()} pts (Lv ${p.level})`
                    }))
                ];
                CGMP.showResult({
                    outcome: 'coop-win',
                    title: 'Team Target Reached!',
                    subtitle: `Your squad racked up ${teamScore.toLocaleString()} combined points!`,
                    stats
                });
            } else if (allDead) {
                mp.ended = true;
                const stats = [
                    { label: 'Team Score', value: `${teamScore.toLocaleString()} / ${mp.coopTarget.toLocaleString()}` },
                    ...list.sort((a, b) => b.score - a.score).map((p) => ({
                        label: p.name,
                        value: `${p.score.toLocaleString()} pts (Lv ${p.level})`
                    }))
                ];
                CGMP.showResult({
                    outcome: 'coop-loss',
                    title: 'All Lives Lost',
                    subtitle: `Short by ${(mp.coopTarget - teamScore).toLocaleString()} points.`,
                    stats
                });
            }
            return;
        }

        // 1v1 / 2-4P Dot Race
        const othersActive = activeList.filter((p) => p.id !== mp.localId);
        const allDead = activeList.every((p) => !p.alive);
        if (othersActive.length === 0) {
            mp.ended = true;
            CGMP.showResult({
                outcome: 'win',
                title: 'Rivals Left',
                subtitle: 'You are the last player in the maze!',
                stats: list.sort((a, b) => b.score - a.score).map((p) => ({
                    label: p.name,
                    value: `${p.score.toLocaleString()} pts`
                }))
            });
            return;
        }
        if (allDead) {
            mp.ended = true;
            const sorted = [...list].sort((a, b) => b.score - a.score);
            const topScore = sorted[0].score;
            const leaders = sorted.filter((p) => p.score === topScore);
            const me = mp.players[mp.localId];
            const myScore = me ? me.score : score;
            let outcome = 'loss';
            let title = `${sorted[0].name} Wins!`;
            if (myScore === topScore && leaders.length === 1) {
                outcome = 'win';
                title = 'Maze Champion!';
            } else if (myScore === topScore && leaders.length > 1) {
                outcome = 'draw';
                title = 'Tie Game!';
            }
            CGMP.showResult({
                outcome,
                title,
                subtitle: outcome === 'win'
                    ? `You topped the board with ${myScore.toLocaleString()} points!`
                    : outcome === 'draw'
                        ? `Tied for first at ${topScore.toLocaleString()} points.`
                        : `Finished with ${myScore.toLocaleString()} vs ${topScore.toLocaleString()} pts.`,
                stats: sorted.map((p, idx) => ({
                    label: `#${idx + 1} ${p.name}`,
                    value: `${p.score.toLocaleString()} pts · Lv ${p.level}`
                }))
            });
        }
    }

    function mpBroadcastState(force) {
        if (!mp.active || !window.CGMP || !CGMP.isActive()) return;
        const now = performance.now();
        if (!force && now - mp.lastSyncAt < 180) return;
        mp.lastSyncAt = now;
        const alive = gameState !== STATE_GAMEOVER;
        const dots = Math.max(0, totalDots - dotsRemaining);
        const me = mp.players[mp.localId];
        if (me) {
            me.score = score;
            me.dots = dots;
            me.lives = lives;
            me.level = level;
            me.alive = alive;
        }
        CGMP.send('state', { score, dots, lives, level, alive });
        mpRefreshHud();
        mpCheckEnd();
    }

    let dprScale = 1;
    function resizeCanvas() {
        const rect = wrapper.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.max(1, Math.round(rect.width * dpr));
        const h = Math.max(1, Math.round(rect.height * dpr));
        if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
        }
        dprScale = w / LOGICAL_W;
    }

    // ----- STORAGE -----
    function safeGetStorage(key, fallback = null) {
        try { return localStorage.getItem(key); } catch (e) { return fallback; }
    }
    function safeSetStorage(key, value) {
        try { localStorage.setItem(key, value); } catch (e) { /* ignore */ }
    }

    // ----- THEME SYNC -----
    let theme = window.CG ? window.CG.getTheme() : {
        bg: 'stars', isLight: false, accent: '#e4572e', motion: 'on',
        bg0: '#080d18', bg1: '#101827', bg2: '#172235',
        surface: '#172235', ink: '#eef3f8', inkMuted: '#a2afc0', line: '#2d405b'
    };
    if (window.CG) {
        window.CG.onThemeChange((nextTheme) => { theme = nextTheme; });
    }

    function getPalette() {
        if (theme.isLight) {
            return {
                bg: theme.surface || '#ffffff',
                wallFill: '#1e293b',
                wallStroke: '#0f172a',
                dot: '#dc2626',
                pellet: theme.accent || '#d97706',
                door: '#db2777',
                pac: '#eab308',
                pacStroke: '#17181a',
                frightened: '#1d4ed8',
                frightenedFlash: '#dc2626',
                overlayScrim: 'rgba(245, 241, 230, 0.82)',
                cardBg: theme.bg1,
                textMain: theme.ink,
                textMuted: theme.inkMuted,
                danger: '#b91c1c',
                success: '#15803d'
            };
        }
        return {
            bg: theme.bg0 === '#000000' ? '#000000' : '#03050c',
            wallFill: '#1a237e',
            wallStroke: '#4f6bed',
            dot: '#ffb8ae',
            pellet: '#ffb8ae',
            door: '#f472b6',
            pac: '#facc15',
            pacStroke: '#facc15',
            frightened: '#2563eb',
            frightenedFlash: '#ffffff',
            overlayScrim: 'rgba(0, 0, 0, 0.72)',
            cardBg: theme.bg1,
            textMain: theme.ink || '#eef3f8',
            textMuted: theme.inkMuted || '#a2afc0',
            danger: '#ef4444',
            success: '#22c55e'
        };
    }

    // ----- MAZE LAYOUTS -----
    const MAZES = [
        [
            "#####################",
            "#.........#.........#",
            "#o##.####.#.####.##o#",
            "#...................#",
            "#.##.#.#######.#.##.#",
            "#....#....#....#....#",
            "####.#### # ####.####",
            "   #.#         #.#   ",
            "####.#.###-###.#.####",
            "    .  #     #  .    ",
            "####.#.#######.#.####",
            "   #.#         #.#   ",
            "####.#.#######.#.####",
            "#.........#.........#",
            "#.##.####.#.####.##.#",
            "#o.#......P......#.o#",
            "##.#.#.#######.#.#.##",
            "#....#....#....#....#",
            "#.#######.#.#######.#",
            "#...................#",
            "####.#######.########",
            "#...................#",
            "#...................#",
            "#####################"
        ],
        [
            "#####################",
            "#o.................o#",
            "#.###.###.###.###.###",
            "#.#.#.#.#.#.#.#.#.#.#",
            "#.#.#.#.#.#.#.#.#.#.#",
            "#...................#",
            "#.###.### # ###.###.#",
            "#.#   #       #   #.#",
            "#.###.#.###-###.#.###",
            "#.....# #   # #.....#",
            "#.###.#.#####.#.###.#",
            "#.#   #       #   #.#",
            "#.###.###.#.###.###.#",
            "#.........#.........#",
            "#.###.#######.###.###",
            "#o..#.....P.....#..o#",
            "###.#.###.###.###.###",
            "#.....#.......#.....#",
            "#.#####.#####.#####.#",
            "#...................#",
            "####.#######.########",
            "#...................#",
            "#...................#",
            "#####################"
        ],
        [
            "#####################",
            "#.........#.........#",
            "#o##.###.###.###.##o#",
            "#.....#.....#.....#.#",
            "###.#.#.###.#.#.#.###",
            "#...#.#.....#.#.#...#",
            "#.###.#.###.#.#.###.#",
            "   #.#         #.#   ",
            "####.#.###-###.#.####",
            "    .  #     #  .    ",
            "####.#.#######.#.####",
            "   #.#         #.#   ",
            "####.#.#######.#.####",
            "#.........#.........#",
            "#.##.####.#.####.##.#",
            "#o.#......P......#.o#",
            "##.#.#.#######.#.#.##",
            "#....#....#....#....#",
            "#.#######.#.#######.#",
            "#...................#",
            "####.#######.########",
            "#o.........#.......o#",
            "#...................#",
            "#####################"
        ],
        [
            "#####################",
            "#o.....#.....#.....o#",
            "#.###.#.###.#.###.#.#",
            "#...#.#...#.#...#.#.#",
            "###.#.###.#.###.#.#.#",
            "#...#.....#.....#.#.#",
            "#.###.#####.###.#.#.#",
            "   #.#         #.#   ",
            "####.#.###-###.#.####",
            "    .  #     #  .    ",
            "####.#.#######.#.####",
            "   #.#         #.#   ",
            "####.#.#######.#.####",
            "#.........#.........#",
            "#.##.####.#.####.##.#",
            "#o.#......P......#.o#",
            "##.#.#.#######.#.#.##",
            "#....#....#....#....#",
            "#.#######.#.#######.#",
            "#...................#",
            "####.#######.########",
            "#o.........#.......o#",
            "#...................#",
            "#####################"
        ]
    ];

    let MAZE = MAZES[0];

    // ----- STATES -----
    const STATE_START = 0;
    const STATE_PLAYING = 1;
    const STATE_DYING = 2;
    const STATE_GAMEOVER = 3;
    const STATE_LEVELCLEAR = 4;
    const STATE_READY = 5;

    let gameState = STATE_START;
    let paused = false;
    let helpOpen = false;

    let score = 0;
    let highScore = parseInt(safeGetStorage('pacman_highscore'), 10) || 0;
    let lives = 3;
    let level = 1;
    let totalDots = 0;
    let dotsRemaining = 0;
    let grid = [];
    let pac = null;
    let ghosts = [];
    let ghostEatenCombo = 0;
    let frightenedTimer = 0;
    let modeTimer = 0;
    let scatterMode = true;
    let speedMultiplier = 1.0;

    let readyTimer = 0;
    let hitStopTimer = 0;
    let deathTimer = 0;
    let levelClearTimer = 0;
    let wakaTick = 0;

    let bonusFruit = null;
    let fruitThresholds = [];
    let fruitSpawnPos = { x: 10, y: 15 };
    let particles = [];
    let popups = [];

    const FRUIT_TYPES = [
        { name: 'Cherry', color: '#ef4444', points: 100 },
        { name: 'Strawberry', color: '#f43f5e', points: 300 },
        { name: 'Orange', color: '#f97316', points: 500 },
        { name: 'Apple', color: '#22c55e', points: 700 },
        { name: 'Melon', color: '#10b981', points: 1000 }
    ];

    // ----- HUD & OVERLAYS -----
    function updateHUD() {
        scoreSpan.textContent = score;
        highSpan.textContent = highScore;
        levelSpan.textContent = level;
        livesHearts.textContent = lives > 0 ? '❤️'.repeat(Math.min(5, lives)) : '💀';
        pauseScoreEl.textContent = score;
        pauseBestEl.textContent = highScore;
        pauseLevelEl.textContent = level;
        pauseLivesEl.textContent = lives;
    }

    function addScore(pts) {
        score += pts;
        if (!mp.active && score > highScore) {
            highScore = score;
            safeSetStorage('pacman_highscore', String(highScore));
        }
        updateHUD();
        if (mp.active) mpBroadcastState(true);
    }

    let pauseBtnEl = null;
    let helpBtnEl = null;

    function syncPauseUI() {
        pauseOverlay.classList.toggle('active', paused);
        if (pauseBtnEl) pauseBtnEl.classList.toggle('active', paused);
        updateHUD();
    }

    function setPaused(next) {
        if (mp.active) return;
        if (gameState !== STATE_PLAYING && gameState !== STATE_READY) return;
        paused = Boolean(next);
        syncPauseUI();
        if (window.CG) window.CG.sfx(paused ? 'open' : 'close');
    }

    function togglePause() {
        if (helpOpen) { setHelpOpen(false); return; }
        if (mp.active) return;
        if (gameState === STATE_PLAYING || gameState === STATE_READY) {
            setPaused(!paused);
        }
    }

    function setHelpOpen(next) {
        helpOpen = Boolean(next);
        helpOverlay.classList.toggle('active', helpOpen);
        if (helpBtnEl) helpBtnEl.classList.toggle('active', helpOpen);
        if (!mp.active && helpOpen && (gameState === STATE_PLAYING || gameState === STATE_READY) && !paused) {
            paused = true;
            syncPauseUI();
        }
        if (window.CG) window.CG.sfx(helpOpen ? 'open' : 'close');
    }

    if (window.CG && window.CG.mountActions) {
        window.CG.mountActions({
            extraButtons: [
                {
                    id: 'pauseBtn',
                    title: 'Pause (P)',
                    ariaLabel: 'Pause game',
                    iconHtml: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>',
                    onClick: togglePause
                },
                {
                    id: 'helpBtn',
                    title: 'How to Play',
                    ariaLabel: 'How to Play',
                    iconHtml: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>',
                    onClick: () => setHelpOpen(!helpOpen)
                }
            ]
        });
        pauseBtnEl = document.getElementById('pauseBtn');
        helpBtnEl = document.getElementById('helpBtn');
    }

    document.getElementById('resumeBtn').addEventListener('click', () => setPaused(false));
    document.getElementById('restartBtn').addEventListener('click', () => {
        if (mp.active) return;
        paused = false;
        syncPauseUI();
        resetGame();
    });
    document.getElementById('closeHelpBtn').addEventListener('click', () => setHelpOpen(false));
    document.getElementById('toggleDpadBtn').addEventListener('click', () => {
        pacDpad.classList.toggle('visible');
        if (window.CG) window.CG.sfx('click');
    });
    helpOverlay.addEventListener('click', (e) => {
        if (e.target === helpOverlay) setHelpOpen(false);
    });

    // ----- FX HELPERS -----
    function spawnParticles(gx, gy, color, count) {
        if (theme.motion !== 'on') return;
        const cx = gx * TILE + TILE / 2;
        const cy = gy * TILE + TILE / 2;
        for (let i = 0; i < count; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 1.5 + Math.random() * 4;
            particles.push({
                x: cx, y: cy,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                life: 24 + Math.random() * 12,
                maxLife: 36,
                size: 3 + Math.random() * 2.5,
                color
            });
        }
    }

    function addPopup(gx, gy, text, color) {
        popups.push({
            x: gx * TILE + TILE / 2,
            y: gy * TILE,
            text,
            color,
            life: 46,
            maxLife: 46
        });
    }

    // ----- MAZE HELPERS -----
    function isPassable(x, y, forGhost) {
        const tx = Math.floor(x);
        const ty = Math.floor(y);
        if (tx < 0 || tx >= COLS) return true;
        if (ty < 0 || ty >= ROWS) return false;
        const c = grid[ty][tx];
        if (c === WALL) return false;
        if (c === DOOR) return forGhost;
        return true;
    }

    function wrapX(x) {
        if (x < -0.5) return COLS - 0.5;
        if (x > COLS - 0.5) return -0.5;
        return x;
    }

    function buildGrid() {
        grid = [];
        dotsRemaining = 0;
        MAZE = MAZES[(level - 1) % MAZES.length];

        for (let y = 0; y < ROWS; y++) {
            const source = MAZE[y] || '';
            const row = [];
            for (let x = 0; x < COLS; x++) {
                let c = source[x] ?? WALL;
                if (c === 'P') {
                    fruitSpawnPos = { x, y };
                    c = EMPTY;
                }
                row.push(c);
            }
            grid.push(row);
        }

        const start = { ...fruitSpawnPos };
        const reachable = new Set([`${start.x},${start.y}`]);
        const queue = [start];
        while (queue.length) {
            const { x, y } = queue.shift();
            const neighbors = [
                { x: x + 1, y }, { x: x - 1, y },
                { x, y: y + 1 }, { x, y: y - 1 }
            ];
            for (const n of neighbors) {
                let nx = n.x;
                if (nx < 0) nx = COLS - 1;
                if (nx >= COLS) nx = 0;
                const ny = n.y;
                if (ny < 0 || ny >= ROWS) continue;
                const key = `${nx},${ny}`;
                if (reachable.has(key) || grid[ny][nx] === WALL) continue;
                reachable.add(key);
                queue.push({ x: nx, y: ny });
            }
        }

        for (let y = 0; y < ROWS; y++) {
            for (let x = 0; x < COLS; x++) {
                if (grid[y][x] !== WALL && !reachable.has(`${x},${y}`)) {
                    grid[y][x] = WALL;
                }
                if (grid[y][x] === DOT || grid[y][x] === PELLET) {
                    dotsRemaining++;
                }
            }
        }
        totalDots = dotsRemaining;
        fruitThresholds = [Math.floor(totalDots * 0.68), Math.floor(totalDots * 0.34)];
        bonusFruit = null;
    }

    // ----- ENTITIES -----
    function createPac() {
        return {
            x: fruitSpawnPos.x,
            y: fruitSpawnPos.y,
            dir: { x: 0, y: 0 },
            nextDir: { x: 0, y: 0 },
            speed: 0.15,
            mouth: 0,
            moving: false
        };
    }

    const GHOST_COLORS = ['#ef4444', '#f472b6', '#22d3ee', '#fb923c'];
    const GHOST_NAMES = ['Blinky', 'Pinky', 'Inky', 'Clyde'];
    const GHOST_START = [
        { x: 10, y: 7 },
        { x: 9, y: 9 },
        { x: 10, y: 9 },
        { x: 11, y: 9 }
    ];
    const GHOST_HOME = { x: 10, y: 9 };
    const GHOST_EXIT = { x: 10, y: 7 };

    function getScatterTarget(i) {
        const targets = [
            { x: 0, y: 0 },
            { x: COLS - 1, y: 0 },
            { x: COLS - 1, y: ROWS - 1 },
            { x: 0, y: ROWS - 1 }
        ];
        return targets[i];
    }

    function createGhosts() {
        ghosts = GHOST_START.map((pos, i) => ({
            name: GHOST_NAMES[i],
            color: GHOST_COLORS[i],
            x: pos.x,
            y: pos.y,
            dir: { x: 0, y: 0 },
            mode: 'scatter',
            home: { ...pos },
            scatterTarget: getScatterTarget(i),
            anim: 0,
            released: i === 0,
            releaseTimer: i * 35,
            inHouse: i !== 0
        }));
    }

    function getDistance(x1, y1, x2, y2) {
        return Math.hypot(x2 - x1, y2 - y1);
    }

    function getValidDirs(x, y, currentDir, forGhost, allowReverse, allowDoor = true) {
        const dirs = [{ x: 0, y: -1 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 1, y: 0 }];
        let valid = dirs.filter((d) => {
            if (forGhost && !allowReverse && d.x === -currentDir.x && d.y === -currentDir.y) return false;
            const nx = Math.round(x + d.x);
            const ny = Math.round(y + d.y);
            if (forGhost && !allowDoor && ny >= 0 && ny < ROWS && nx >= 0 && nx < COLS && grid[ny][nx] === DOOR) {
                return false;
            }
            return isPassable(nx, ny, forGhost);
        });
        if (valid.length === 0 && forGhost) {
            valid = dirs.filter((d) => isPassable(Math.round(x + d.x), Math.round(y + d.y), forGhost));
        }
        return valid;
    }

    function getChaseTarget(ghost) {
        const p = pac;
        switch (ghost.name) {
            case 'Blinky':
                return { x: p.x, y: p.y };
            case 'Pinky':
                return { x: wrapX(p.x + p.dir.x * 4), y: p.y + p.dir.y * 4 };
            case 'Inky': {
                const ahead = { x: wrapX(p.x + p.dir.x * 2), y: p.y + p.dir.y * 2 };
                const blinky = ghosts[0];
                return {
                    x: wrapX(blinky.x + (ahead.x - blinky.x) * 2),
                    y: blinky.y + (ahead.y - blinky.y) * 2
                };
            }
            case 'Clyde': {
                const dist = Math.abs(ghost.x - p.x) + Math.abs(ghost.y - p.y);
                return dist > 8 ? { x: p.x, y: p.y } : getScatterTarget(3);
            }
            default:
                return { x: p.x, y: p.y };
        }
    }

    function updateGhost(ghost) {
        const speed = (ghost.mode === 'frightened' ? 0.062 : (ghost.mode === 'eaten' ? 0.25 : 0.12)) * speedMultiplier;
        const inHouse = ghost.y >= 8 && ghost.y <= 10 && ghost.x >= 9 && ghost.x <= 11;

        if (Math.abs(ghost.x - Math.round(ghost.x)) < speed - 1e-6 && Math.abs(ghost.y - Math.round(ghost.y)) < speed - 1e-6) {
            ghost.x = Math.round(ghost.x);
            ghost.y = Math.round(ghost.y);

            let target = null;
            if (ghost.mode === 'eaten') {
                target = GHOST_HOME;
                if (ghost.x === GHOST_HOME.x && ghost.y === GHOST_HOME.y) {
                    ghost.mode = 'scatter';
                    ghost.inHouse = true;
                    ghost.released = false;
                    ghost.releaseTimer = 30;
                    ghost.dir = { x: 0, y: 0 };
                }
            } else if (inHouse) {
                if (ghost.released) {
                    target = (ghost.y === 8 && ghost.x === 10) ? GHOST_EXIT : { x: 10, y: 8 };
                } else {
                    target = GHOST_HOME;
                }
            } else if (ghost.mode === 'frightened') {
                const valid = getValidDirs(ghost.x, ghost.y, ghost.dir, true, false, false);
                if (valid.length > 0) {
                    const r = (mp.active && mp.rng) ? mp.rng() : Math.random();
                    ghost.dir = valid[Math.floor(r * valid.length)];
                }
            } else {
                target = ghost.mode === 'chase' ? getChaseTarget(ghost) : ghost.scatterTarget;
            }

            if (target) {
                const valid = getValidDirs(ghost.x, ghost.y, ghost.dir, true, inHouse, inHouse || ghost.mode === 'eaten');
                if (valid.length > 0) {
                    let bestDir = valid[0];
                    let minDist = Infinity;
                    for (const d of valid) {
                        const dist = getDistance(ghost.x + d.x, ghost.y + d.y, target.x, target.y);
                        if (dist < minDist) {
                            minDist = dist;
                            bestDir = d;
                        }
                    }
                    ghost.dir = bestDir;
                }
            }
        }

        if (ghost.dir.x === 0 && ghost.dir.y === 0) {
            const fallback = getValidDirs(Math.round(ghost.x), Math.round(ghost.y), ghost.dir, true, true, ghost.inHouse || ghost.mode === 'eaten');
            if (fallback.length) ghost.dir = fallback[0];
        }

        ghost.x += ghost.dir.x * speed;
        ghost.y += ghost.dir.y * speed;
        ghost.x = wrapX(ghost.x);
        ghost.inHouse = ghost.y >= 8 && ghost.y <= 10 && ghost.x >= 9 && ghost.x <= 11;
        ghost.anim += 0.1;
    }

    // ----- RESET -----
    function resetPositions() {
        pac = createPac();
        createGhosts();
        ghostEatenCombo = 0;
        frightenedTimer = 0;
        modeTimer = 0;
        scatterMode = true;
        readyTimer = 75;
        gameState = STATE_READY;
    }

    function resetLevel() {
        buildGrid();
        resetPositions();
        updateHUD();
    }

    function resetGame() {
        paused = false;
        score = 0;
        lives = 3;
        level = 1;
        speedMultiplier = 1.0;
        particles = [];
        popups = [];
        hitStopTimer = 0;
        resetLevel();
        syncPauseUI();
    }

    // ----- FRUIT SPAWN -----
    function maybeSpawnFruit() {
        if (bonusFruit || fruitThresholds.length === 0) return;
        if (dotsRemaining <= fruitThresholds[0]) {
            fruitThresholds.shift();
            const fDef = FRUIT_TYPES[(level - 1) % FRUIT_TYPES.length];
            bonusFruit = {
                x: fruitSpawnPos.x,
                y: fruitSpawnPos.y,
                name: fDef.name,
                color: fDef.color,
                points: fDef.points,
                timer: 540
            };
        }
    }

    // ----- PAC UPDATE -----
    function updatePac() {
        const speed = pac.speed * speedMultiplier;

        if (Math.abs(pac.x - Math.round(pac.x)) < speed - 1e-6 && Math.abs(pac.y - Math.round(pac.y)) < speed - 1e-6) {
            const tx = Math.round(pac.x);
            const ty = Math.round(pac.y);

            if (pac.nextDir.x !== 0 || pac.nextDir.y !== 0) {
                if (isPassable(tx + pac.nextDir.x, ty + pac.nextDir.y, false)) {
                    pac.dir = { ...pac.nextDir };
                    pac.x = tx;
                    pac.y = ty;
                }
            }

            if (!isPassable(tx + pac.dir.x, ty + pac.dir.y, false)) {
                pac.dir = { x: 0, y: 0 };
                pac.x = tx;
                pac.y = ty;
            } else {
                pac.x = tx;
                pac.y = ty;
            }

            const gridX = ((tx % COLS) + COLS) % COLS;
            const cell = grid[ty][gridX];
            if (cell === DOT) {
                grid[ty][gridX] = EMPTY;
                dotsRemaining--;
                addScore(10);
                wakaTick++;
                if (wakaTick % 2 === 0 && window.CG) window.CG.sfx('move');
                maybeSpawnFruit();
            } else if (cell === PELLET) {
                grid[ty][gridX] = EMPTY;
                dotsRemaining--;
                addScore(50);
                if (window.CG) window.CG.sfx('powerup');
                frightenedTimer = 420;
                ghostEatenCombo = 0;
                ghosts.forEach((g) => { if (g.mode !== 'eaten') g.mode = 'frightened'; });
                spawnParticles(tx, ty, getPalette().pellet, 12);
                addPopup(tx, ty, '+50', getPalette().pellet);
                maybeSpawnFruit();
            }
        }

        pac.x += pac.dir.x * speed;
        pac.y += pac.dir.y * speed;
        pac.x = wrapX(pac.x);

        pac.moving = (pac.dir.x !== 0 || pac.dir.y !== 0);
        if (pac.moving) pac.mouth += 0.28;

        // Bonus fruit pickup
        if (bonusFruit) {
            if (getDistance(pac.x, pac.y, bonusFruit.x, bonusFruit.y) < 0.7) {
                addScore(bonusFruit.points);
                if (window.CG) window.CG.sfx('score');
                spawnParticles(bonusFruit.x, bonusFruit.y, bonusFruit.color, 16);
                addPopup(bonusFruit.x, bonusFruit.y, `+${bonusFruit.points} ${bonusFruit.name.toUpperCase()}!`, bonusFruit.color);
                bonusFruit = null;
            } else {
                bonusFruit.timer--;
                if (bonusFruit.timer <= 0) bonusFruit = null;
            }
        }

        // Level clear
        if (dotsRemaining <= 0) {
            gameState = STATE_LEVELCLEAR;
            levelClearTimer = 0;
            if (window.CG) window.CG.sfx('levelup');
            return;
        }

        // Ghost collisions
        for (const g of ghosts) {
            if (getDistance(pac.x, pac.y, g.x, g.y) < 0.62) {
                if (g.mode === 'frightened') {
                    g.mode = 'eaten';
                    ghostEatenCombo++;
                    const pts = 200 * Math.pow(2, ghostEatenCombo - 1);
                    addScore(pts);
                    hitStopTimer = 12;
                    spawnParticles(g.x, g.y, '#22d3ee', 18);
                    addPopup(g.x, g.y, `${pts}!`, '#facc15');
                    if (window.CG) window.CG.sfx('combo', { step: ghostEatenCombo - 1 });
                    break;
                } else if (g.mode !== 'eaten') {
                    die();
                    return;
                }
            }
        }
    }

    function die() {
        if (window.CG) window.CG.sfx('fail');
        gameState = STATE_DYING;
        deathTimer = 0;
        lives--;
        bonusFruit = null;
        updateHUD();
        if (mp.active) mpBroadcastState(true);
    }

    function updateStep() {
        particles = particles.filter((p) => {
            p.x += p.vx;
            p.y += p.vy;
            p.life--;
            return p.life > 0;
        });
        popups = popups.filter((pop) => {
            pop.y -= 0.7;
            pop.life--;
            return pop.life > 0;
        });

        if (paused) return;

        if (gameState === STATE_READY) {
            readyTimer--;
            if (readyTimer <= 0) {
                gameState = STATE_PLAYING;
            }
            return;
        }

        if (hitStopTimer > 0) {
            hitStopTimer--;
            return;
        }

        if (gameState === STATE_PLAYING) {
            updatePac();
            if (gameState !== STATE_PLAYING) return;

            ghosts.forEach((g) => {
                if (!g.released && g.inHouse) {
                    g.releaseTimer--;
                    if (g.releaseTimer <= 0) g.released = true;
                }
            });

            modeTimer++;
            if (modeTimer > 420) {
                modeTimer = 0;
                scatterMode = !scatterMode;
                ghosts.forEach((g) => {
                    if (g.mode !== 'frightened' && g.mode !== 'eaten') {
                        g.mode = scatterMode ? 'scatter' : 'chase';
                    }
                });
            }

            if (frightenedTimer > 0) {
                frightenedTimer--;
                if (frightenedTimer === 0) {
                    ghosts.forEach((g) => {
                        if (g.mode === 'frightened') g.mode = scatterMode ? 'scatter' : 'chase';
                    });
                }
            }

            ghosts.forEach((g) => updateGhost(g));
            if (mp.active) mpBroadcastState(false);
        } else if (gameState === STATE_DYING) {
            deathTimer++;
            if (deathTimer > 60) {
                if (lives <= 0) {
                    gameState = STATE_GAMEOVER;
                    if (mp.active) mpBroadcastState(true);
                } else {
                    resetPositions();
                }
            }
        } else if (gameState === STATE_LEVELCLEAR) {
            levelClearTimer++;
            if (levelClearTimer > 95) {
                level++;
                speedMultiplier = Math.min(1.45, 1.0 + (level - 1) * 0.05);
                resetLevel();
                if (mp.active) mpBroadcastState(true);
            }
        }
    }

    // ----- RENDER -----
    function drawFruit(pal) {
        if (!bonusFruit) return;
        const cx = bonusFruit.x * TILE + TILE / 2;
        const cy = bonusFruit.y * TILE + TILE / 2;
        ctx.save();
        ctx.fillStyle = bonusFruit.color;
        ctx.beginPath();
        ctx.arc(cx - 4, cy + 3, 6.5, 0, Math.PI * 2);
        ctx.arc(cx + 5, cy + 4, 6.5, 0, Math.PI * 2);
        ctx.fill();
        if (theme.isLight) {
            ctx.strokeStyle = pal.pacStroke;
            ctx.lineWidth = 1.4;
            ctx.stroke();
        }
        ctx.strokeStyle = '#22c55e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 3, cy - 2);
        ctx.quadraticCurveTo(cx + 1, cy - 12, cx + 6, cy - 9);
        ctx.moveTo(cx + 4, cy - 1);
        ctx.quadraticCurveTo(cx + 3, cy - 9, cx + 6, cy - 9);
        ctx.stroke();
        ctx.restore();
    }

    function draw(timestamp) {
        ctx.save();
        ctx.setTransform(dprScale, 0, 0, dprScale, 0, 0);
        const pal = getPalette();

        ctx.fillStyle = pal.bg;
        ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

        // Maze
        const flashWall = gameState === STATE_LEVELCLEAR && Math.floor(levelClearTimer / 10) % 2 === 0;
        for (let y = 0; y < ROWS; y++) {
            for (let x = 0; x < COLS; x++) {
                const c = grid[y][x];
                const px = x * TILE;
                const py = y * TILE;
                if (c === WALL) {
                    ctx.fillStyle = flashWall ? pal.success : pal.wallFill;
                    ctx.fillRect(px, py, TILE, TILE);
                    ctx.strokeStyle = flashWall ? '#ffffff' : pal.wallStroke;
                    ctx.lineWidth = 2;
                    ctx.strokeRect(px + 1, py + 1, TILE - 2, TILE - 2);
                } else if (c === DOT) {
                    ctx.fillStyle = pal.dot;
                    ctx.beginPath();
                    ctx.arc(px + TILE / 2, py + TILE / 2, 3.2, 0, Math.PI * 2);
                    ctx.fill();
                } else if (c === PELLET) {
                    const pulse = theme.motion === 'on' ? 1 + 0.16 * Math.sin(timestamp / 180) : 1;
                    ctx.fillStyle = pal.pellet;
                    ctx.beginPath();
                    ctx.arc(px + TILE / 2, py + TILE / 2, 6.5 * pulse, 0, Math.PI * 2);
                    ctx.fill();
                } else if (c === DOOR) {
                    ctx.fillStyle = pal.door;
                    ctx.fillRect(px + 2, py + TILE / 2 - 2, TILE - 4, 4);
                }
            }
        }

        drawFruit(pal);

        // Ghosts
        ghosts.forEach((g) => {
            const px = g.x * TILE + TILE / 2;
            const py = g.y * TILE + TILE / 2;
            const r = TILE * 0.42;

            if (g.mode !== 'eaten') {
                let color = g.color;
                if (g.mode === 'frightened') {
                    const endingSoon = frightenedTimer < 110;
                    const flash = endingSoon && Math.floor(timestamp / 100) % 2 === 0;
                    color = flash ? pal.frightenedFlash : pal.frightened;
                }
                ctx.fillStyle = color;
                ctx.beginPath();
                ctx.arc(px, py - r * 0.2, r, Math.PI, 0);
                const waveOffset = Math.sin(g.anim * 2) * 2;
                ctx.lineTo(px + r, py + r * 0.8 + waveOffset);
                for (let i = 0; i <= 4; i++) {
                    const wx = px + r - (i * r * 2) / 4;
                    const wy = py + r * 0.8 + (i % 2 === 0 ? waveOffset : -waveOffset);
                    ctx.lineTo(wx, wy);
                }
                ctx.lineTo(px - r, py + r * 0.8 + waveOffset);
                ctx.closePath();
                ctx.fill();
                if (theme.isLight) {
                    ctx.strokeStyle = pal.pacStroke;
                    ctx.lineWidth = 1.5;
                    ctx.stroke();
                }
            }

            if (g.mode === 'frightened') {
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(px - r * 0.3, py - r * 0.1, r * 0.24, 0, Math.PI * 2);
                ctx.arc(px + r * 0.3, py - r * 0.1, r * 0.24, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#1e3a8a';
                ctx.beginPath();
                ctx.arc(px - r * 0.3, py - r * 0.1, r * 0.11, 0, Math.PI * 2);
                ctx.arc(px + r * 0.3, py - r * 0.1, r * 0.11, 0, Math.PI * 2);
                ctx.fill();
            } else {
                const ex = g.dir.x * 2;
                const ey = g.dir.y * 2;
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(px - r * 0.3, py - r * 0.2, r * 0.3, 0, Math.PI * 2);
                ctx.arc(px + r * 0.3, py - r * 0.2, r * 0.3, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#1d4ed8';
                ctx.beginPath();
                ctx.arc(px - r * 0.3 + ex, py - r * 0.2 + ey, r * 0.15, 0, Math.PI * 2);
                ctx.arc(px + r * 0.3 + ex, py - r * 0.2 + ey, r * 0.15, 0, Math.PI * 2);
                ctx.fill();
            }
        });

        // Pac-Man
        if (gameState !== STATE_DYING) {
            const px = pac.x * TILE + TILE / 2;
            const py = pac.y * TILE + TILE / 2;
            const r = TILE * 0.45;
            const mouthAngle = pac.moving ? Math.abs(Math.sin(pac.mouth)) * 0.55 : 0.22;
            let angle = 0;
            if (pac.dir.x === 1) angle = 0;
            else if (pac.dir.x === -1) angle = Math.PI;
            else if (pac.dir.y === -1) angle = -Math.PI / 2;
            else if (pac.dir.y === 1) angle = Math.PI / 2;

            ctx.fillStyle = pal.pac;
            ctx.beginPath();
            ctx.arc(px, py, r, angle + mouthAngle, angle + Math.PI * 2 - mouthAngle);
            ctx.lineTo(px, py);
            ctx.closePath();
            ctx.fill();
            if (theme.isLight) {
                ctx.strokeStyle = pal.pacStroke;
                ctx.lineWidth = 1.6;
                ctx.stroke();
            }
        } else {
            const t = deathTimer / 60;
            const px = pac.x * TILE + TILE / 2;
            const py = pac.y * TILE + TILE / 2;
            ctx.strokeStyle = pal.pac;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(px, py, TILE * 0.45 + t * TILE * 1.8, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = pal.pac;
            ctx.beginPath();
            ctx.arc(px, py, Math.max(0, TILE * 0.45 * (1 - t)), 0, Math.PI * 2);
            ctx.fill();
        }

        // Particles & Popups
        particles.forEach((p) => {
            ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        });
        ctx.globalAlpha = 1;

        popups.forEach((pop) => {
            ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
            ctx.font = '800 18px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = pop.color;
            ctx.fillText(pop.text, pop.x, pop.y);
        });
        ctx.globalAlpha = 1;

        // Canvas Overlays
        ctx.textAlign = 'center';
        if (gameState === STATE_READY) {
            ctx.fillStyle = pal.pac;
            ctx.font = '800 32px "JetBrains Mono", monospace';
            const sec = Math.ceil(readyTimer / 25);
            ctx.fillText(`READY! ${sec}`, LOGICAL_W / 2, LOGICAL_H / 2 + 54);
        } else if (gameState === STATE_START) {
            ctx.fillStyle = pal.overlayScrim;
            ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
            ctx.fillStyle = pal.pac;
            ctx.font = '700 48px "Inknut Antiqua", Georgia, serif';
            ctx.fillText('PAC-MAN', LOGICAL_W / 2, LOGICAL_H / 2 - 40);
            ctx.fillStyle = pal.textMain;
            ctx.font = '600 20px Inter, sans-serif';
            ctx.fillText('Press Arrow / WASD or Tap to Start', LOGICAL_W / 2, LOGICAL_H / 2 + 24);
            ctx.fillStyle = pal.textMuted;
            ctx.font = '600 16px Inter, sans-serif';
            ctx.fillText('Eat dots · Grab fruit · Chain frightened ghosts', LOGICAL_W / 2, LOGICAL_H / 2 + 60);
        } else if (gameState === STATE_GAMEOVER) {
            ctx.fillStyle = pal.overlayScrim;
            ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
            ctx.fillStyle = pal.cardBg;
            ctx.strokeStyle = theme.line;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.roundRect(126, 250, 420, 260, 14);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = pal.danger;
            ctx.font = '700 40px "Inknut Antiqua", Georgia, serif';
            ctx.fillText(mp.active ? 'RUN COMPLETE' : 'GAME OVER', LOGICAL_W / 2, 325);
            ctx.fillStyle = pal.textMain;
            ctx.font = '700 24px "JetBrains Mono", monospace';
            ctx.fillText(mp.active ? `Final Score: ${score}` : `Score: ${score}   Best: ${highScore}`, LOGICAL_W / 2, 385);
            ctx.fillStyle = theme.accent;
            ctx.font = '700 18px Inter, sans-serif';
            ctx.fillText(mp.active ? 'Waiting for other players…' : 'Press Space or Tap to Restart', LOGICAL_W / 2, 455);
        } else if (gameState === STATE_LEVELCLEAR) {
            ctx.fillStyle = pal.overlayScrim;
            ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
            ctx.fillStyle = pal.success;
            ctx.font = '700 42px "Inknut Antiqua", Georgia, serif';
            ctx.fillText(`LEVEL ${level} CLEAR!`, LOGICAL_W / 2, LOGICAL_H / 2);
            ctx.fillStyle = pal.textMain;
            ctx.font = '700 24px "JetBrains Mono", monospace';
            ctx.fillText(`Score: ${score}`, LOGICAL_W / 2, LOGICAL_H / 2 + 48);
        }

        ctx.restore();
    }

    // ----- INPUTS -----
    function setDir(dx, dy) {
        if (gameState === STATE_START || gameState === STATE_GAMEOVER) {
            if (mp.active) return;
            resetGame();
        }
        if (paused || helpOpen) return;
        pac.nextDir = { x: dx, y: dy };
    }

    window.addEventListener('keydown', (e) => {
        if (document.querySelector('.cgmp-overlay.open')) return;
        const activeTag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
        if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
        if (e.key === 'Escape') {
            if (helpOpen) { setHelpOpen(false); e.preventDefault(); return; }
            const pop = document.getElementById('cg-theme-popover');
            if (pop && pop.classList.contains('open')) return;
            if (!mp.active && (gameState === STATE_PLAYING || gameState === STATE_READY)) { togglePause(); e.preventDefault(); }
            return;
        }
        if (e.key === 'p' || e.key === 'P') {
            if (!mp.active && (gameState === STATE_PLAYING || gameState === STATE_READY) && !helpOpen) { togglePause(); e.preventDefault(); }
            return;
        }
        if (helpOpen) return;

        const key = e.key;
        if (gameState === STATE_START || gameState === STATE_GAMEOVER) {
            if (mp.active) return;
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'W', 'a', 'A', 's', 'S', 'd', 'D', ' '].includes(key) || e.code === 'Space') {
                e.preventDefault();
                resetGame();
            }
            return;
        }
        if (paused) return;
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(key)) e.preventDefault();
        if (key === 'ArrowUp' || key === 'w' || key === 'W') setDir(0, -1);
        else if (key === 'ArrowDown' || key === 's' || key === 'S') setDir(0, 1);
        else if (key === 'ArrowLeft' || key === 'a' || key === 'A') setDir(-1, 0);
        else if (key === 'ArrowRight' || key === 'd' || key === 'D') setDir(1, 0);
    });

    let touchStart = null;
    canvas.addEventListener('touchstart', (e) => {
        e.preventDefault();
        const t = e.touches[0];
        touchStart = { x: t.clientX, y: t.clientY };
        if (gameState === STATE_START || gameState === STATE_GAMEOVER) {
            if (mp.active) return;
            resetGame();
            touchStart = null;
        }
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
        e.preventDefault();
        if (!touchStart || (gameState !== STATE_PLAYING && gameState !== STATE_READY) || paused) return;
        const t = e.touches[0];
        const dx = t.clientX - touchStart.x;
        const dy = t.clientY - touchStart.y;
        if (Math.abs(dx) < 16 && Math.abs(dy) < 16) return;
        if (Math.abs(dx) > Math.abs(dy)) {
            setDir(dx > 0 ? 1 : -1, 0);
        } else {
            setDir(0, dy > 0 ? 1 : -1);
        }
        touchStart = { x: t.clientX, y: t.clientY };
    }, { passive: false });

    canvas.addEventListener('touchend', () => { touchStart = null; });
    canvas.addEventListener('mousedown', () => {
        if (gameState === STATE_START || gameState === STATE_GAMEOVER) {
            if (mp.active) return;
            resetGame();
        }
    });

    pacDpad.querySelectorAll('button[data-dir]').forEach((btn) => {
        btn.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            const d = btn.dataset.dir;
            if (d === 'up') setDir(0, -1);
            else if (d === 'down') setDir(0, 1);
            else if (d === 'left') setDir(-1, 0);
            else if (d === 'right') setDir(1, 0);
        });
    });

    document.addEventListener('visibilitychange', () => {
        if (window.CGMP && CGMP.isActive()) return;
        if (document.hidden && (gameState === STATE_PLAYING || gameState === STATE_READY) && !paused) {
            setPaused(true);
        }
    });

    if (!CanvasRenderingContext2D.prototype.roundRect) {
        CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
            if (r > w / 2) r = w / 2;
            if (r > h / 2) r = h / 2;
            this.moveTo(x + r, y);
            this.lineTo(x + w - r, y);
            this.quadraticCurveTo(x + w, y, x + w, y + r);
            this.lineTo(x + w, y + h - r);
            this.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
            this.lineTo(x + r, y + h);
            this.quadraticCurveTo(x, y + h, x, y + h - r);
            this.lineTo(x, y + r);
            this.quadraticCurveTo(x, y, x + r, y);
            return this;
        };
    }

    // ----- LOOP -----
    const FIXED_STEP = 1000 / 60;
    let lastTime = 0;
    let accumulator = 0;

    function loop(timestamp) {
        if (!lastTime) lastTime = timestamp;
        const dt = Math.min(80, Math.max(0, timestamp - lastTime));
        lastTime = timestamp;
        accumulator += dt;
        while (accumulator >= FIXED_STEP) {
            updateStep();
            accumulator -= FIXED_STEP;
        }
        draw(timestamp);
        requestAnimationFrame(loop);
    }

    // ----- CGMP MULTIPLAYER REGISTRATION -----
    if (window.CGMP && typeof CGMP.register === 'function') {
        CGMP.register({
            id: 'pacman',
            name: 'Pac-Man',
            href: 'games/pacman.html',
            maxPlayers: 4,
            modes: [
                {
                    id: '1v1',
                    label: 'Dot Race (2–4P)',
                    desc: 'Same-seed maze & frightened ghosts. Highest score when everyone finishes wins!'
                },
                {
                    id: 'coop',
                    label: 'Co-op Score Run (2–4P)',
                    desc: 'Team up to hit the combined score target before all players lose their lives!'
                }
            ],
            options: [
                {
                    id: 'coopTarget',
                    label: 'Co-op Target (per player)',
                    default: '3500',
                    choices: [
                        { value: '2500', label: '2,500' },
                        { value: '3500', label: '3,500' },
                        { value: '5000', label: '5,000' }
                    ]
                }
            ],
            onStart(mpCtx) {
                const roster = mpGetRoster(mpCtx);
                mp.active = true;
                mp.mode = (mpCtx && mpCtx.mode) || '1v1';
                mp.isHost = Boolean(mpCtx && mpCtx.isHost);
                mp.localId = mpGetLocalId(mpCtx);
                mp.playerCount = Math.max(2, (mpCtx && mpCtx.playerCount) || roster.length);
                const perPlayer = parseInt(mpCtx && mpCtx.options && mpCtx.options.coopTarget, 10) || 3500;
                mp.coopTarget = perPlayer * mp.playerCount;
                mp.rng = (mpCtx && typeof mpCtx.rng === 'function') ? mpCtx.rng : CGMP.createRng((mpCtx && mpCtx.seed) || 'pacman');
                mp.ended = false;
                mp.lastSyncAt = 0;
                mp.players = {};
                roster.forEach((p) => {
                    mp.players[p.id] = {
                        id: p.id,
                        name: p.name || 'Player',
                        score: 0,
                        dots: 0,
                        lives: 3,
                        level: 1,
                        alive: true,
                        left: false
                    };
                });
                helpOpen = false;
                helpOverlay.classList.remove('active');
                resetGame();
                mpBroadcastState(true);
            },
            onMessage(type, payload, mpCtx, fromPeerId) {
                if (!mp.active || type !== 'state' || !payload) return;
                const senderId = fromPeerId || (mpCtx && mpCtx.isHost ? 'guest-1' : 'host');
                if (!mp.players[senderId]) {
                    const roster = mpGetRoster(mpCtx);
                    const found = roster.find((p) => p.id === senderId);
                    mp.players[senderId] = {
                        id: senderId,
                        name: (found && found.name) || 'Player',
                        score: 0,
                        dots: 0,
                        lives: 3,
                        level: 1,
                        alive: true,
                        left: false
                    };
                }
                const target = mp.players[senderId];
                if (typeof payload.score === 'number') target.score = payload.score;
                if (typeof payload.dots === 'number') target.dots = payload.dots;
                if (typeof payload.lives === 'number') target.lives = payload.lives;
                if (typeof payload.level === 'number') target.level = payload.level;
                if (typeof payload.alive === 'boolean') target.alive = payload.alive;
                mpRefreshHud();
                mpCheckEnd();
            },
            onPeerLeave(mpCtx) {
                if (!mp.active) return;
                const remainingIds = new Set(mpGetRoster(mpCtx).map((p) => p.id));
                remainingIds.add(mp.localId);
                Object.values(mp.players).forEach((p) => {
                    if (!remainingIds.has(p.id)) {
                        p.alive = false;
                        p.left = true;
                    }
                });
                mpRefreshHud();
                mpCheckEnd();
            },
            onExit() {
                mp.active = false;
                mp.ended = false;
                mp.rng = null;
                mp.players = {};
                paused = false;
                syncPauseUI();
                buildGrid();
                pac = createPac();
                createGhosts();
                gameState = STATE_START;
                updateHUD();
            }
        });
    }

    window.addEventListener('resize', resizeCanvas);
    window.addEventListener('orientationchange', () => setTimeout(resizeCanvas, 100));
    resizeCanvas();
    buildGrid();
    pac = createPac();
    createGhosts();
    gameState = STATE_START;
    updateHUD();
    requestAnimationFrame(loop);
})();
