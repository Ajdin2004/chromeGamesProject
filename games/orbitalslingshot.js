/* ============================================================
   ORBITAL SLINGSHOT (GRAVITY GOLF) · Chromium Games
   Orbitalion Cozy Pixel-Art Edition
   - True N-body Newtonian gravity (F = G·m1·m2 / r²) with RK4
   - Crisp pixel-art planets, dithered space bands, pixel trails
   - Interactive Orbitalion cosmic events (UFOs, Meteors, Probes,
     Icy Comets, Mineral Rocks) with pixel fireworks & bonus score
   - 18 verified handcrafted holes across 3 Sectors + Sandbox
   - 10 Mission Achievements with gold Orbitalion toast popups
   ============================================================ */
(function () {
    'use strict';

    // ----- PHYSICS & WORLD CONSTANTS -----
    const WORLD_W = 1200;
    const WORLD_H = 740;
    const P = 3; // Crisp logical pixel-art grid size
    const PROBE_R = 6;
    const GATE_R = 27;
    const STAR_PICKUP_R = 22;
    const V_MIN = 85;
    const V_MAX = 460;
    const DT = 1 / 120;
    const MAX_FLIGHT_TIME = 16.5;
    const OOB_MARGIN = 250;

    const STORAGE_PROGRESS = 'orbitalslingshot_progress';
    const STORAGE_HIGHSCORE = 'orbitalslingshot_highscore';
    const STORAGE_PREFS = 'orbitalslingshot_prefs_v2';

    const SECTORS = [
        {
            id: 1, roman: 'I', name: 'Inner System',
            sub: 'Gravity assists, belts & aerobraking',
            skyTop: [7, 15, 34], skyMid: [11, 22, 48], skyBot: [16, 30, 62],
            nebulaAlpha: 0.14
        },
        {
            id: 2, roman: 'II', name: 'Binary Expanse',
            sub: 'Black holes, magnetars & orbiting moons',
            skyTop: [12, 10, 32], skyMid: [16, 16, 46], skyBot: [13, 24, 54],
            nebulaAlpha: 0.22
        },
        {
            id: 3, roman: 'III', name: 'Event Horizon',
            sub: 'Wormholes, singularities & grand tours',
            skyTop: [20, 8, 34], skyMid: [16, 12, 42], skyBot: [10, 18, 44],
            nebulaAlpha: 0.30
        },
        {
            id: 4, roman: 'IV', name: 'Orbital Mastery',
            sub: 'Stable orbits, relay sweeps, Oberth boosts, circuits & soft docking',
            skyTop: [6, 16, 34], skyMid: [10, 24, 48], skyBot: [14, 34, 58],
            nebulaAlpha: 0.18
        }
    ];

    // ----- 12 MISSION ACHIEVEMENTS -----
    const ACHIEVEMENTS = [
        { id: 'first_orbit',   icon: 'fa-rocket',             title: 'First Orbit',          desc: 'Reach your first destination.' },
        { id: 'ace_pilot',     icon: 'fa-crown',              title: 'Ace Pilot',            desc: 'Score a Hole-in-One on any mission.' },
        { id: 'star_hunter',   icon: 'fa-star',               title: 'Star Collector',       desc: 'Grab all 3 Star Shards in one shot.' },
        { id: 'slingshot_4g',  icon: 'fa-bolt',               title: 'Slingshot Master',     desc: 'Pull a 4.0G+ gravity whip maneuver.' },
        { id: 'event_horizon', icon: 'fa-circle-dot',         title: 'Event Horizon',        desc: 'Clear a mission with a Black Hole.' },
        { id: 'magnetar_bank', icon: 'fa-magnet',             title: 'Magnetic Bank',        desc: 'Clear a mission with a Magnetar Repulsor.' },
        { id: 'quantum_jump',  icon: 'fa-arrows-spin',        title: 'Quantum Jumper',       desc: 'Use a Wormhole to reach the Warp Gate.' },
        { id: 'orbit_master',  icon: 'fa-ring',               title: 'Kepler Legend',        desc: 'Lock a 2-revolution stable orbit around Saturn.' },
        { id: 'apollo_return', icon: 'fa-earth-americas',     title: 'Apollo Free-Return',   desc: 'Loop behind the Moon and splash down at Earth.' },
        { id: 'cosmic_spotter',icon: 'fa-meteor',             title: 'Cosmic Spotter',       desc: 'Tap a UFO, Comet, Meteor, or Probe event!' },
        { id: 'close_enc',     icon: 'fa-wand-magic-sparkles',title: 'Close Encounters',     desc: 'Trigger 3 rare cosmic events.' },
        { id: 'grand_champ',   icon: 'fa-trophy',             title: 'Galactic Champion',    desc: 'Clear all 24 missions of the tour.' }
    ];

    // ----- ORBITALION PIXEL SPRITE MAPS & 3×5 BITMAP FONT -----
    const PIXEL_FONT = {
        'A': ['010', '101', '111', '101', '101'], 'B': ['110', '101', '110', '101', '110'],
        'C': ['011', '100', '100', '100', '011'], 'D': ['110', '101', '101', '101', '110'],
        'E': ['111', '100', '110', '100', '111'], 'F': ['111', '100', '110', '100', '100'],
        'G': ['011', '100', '101', '101', '011'], 'H': ['101', '101', '111', '101', '101'],
        'I': ['111', '010', '010', '010', '111'], 'J': ['001', '001', '001', '101', '010'],
        'K': ['101', '101', '110', '101', '101'], 'L': ['100', '100', '100', '100', '111'],
        'M': ['101', '111', '111', '101', '101'], 'N': ['110', '101', '101', '101', '101'],
        'O': ['010', '101', '101', '101', '010'], 'P': ['110', '101', '110', '100', '100'],
        'Q': ['010', '101', '101', '111', '001'], 'R': ['110', '101', '110', '101', '101'],
        'S': ['011', '100', '010', '001', '110'], 'T': ['111', '010', '010', '010', '010'],
        'U': ['101', '101', '101', '101', '111'], 'V': ['101', '101', '101', '101', '010'],
        'W': ['101', '101', '111', '111', '101'], 'X': ['101', '101', '010', '101', '101'],
        'Y': ['101', '101', '010', '010', '010'], 'Z': ['111', '001', '010', '100', '111'],
        '0': ['111', '101', '101', '101', '111'], '1': ['010', '110', '010', '010', '111'],
        '2': ['110', '001', '010', '100', '111'], '3': ['110', '001', '010', '001', '110'],
        '4': ['101', '101', '111', '001', '001'], '5': ['111', '100', '110', '001', '110'],
        '6': ['011', '100', '111', '101', '111'], '7': ['111', '001', '010', '010', '010'],
        '8': ['111', '101', '111', '101', '111'], '9': ['111', '101', '111', '001', '110'],
        '+': ['000', '010', '111', '010', '000'], '-': ['000', '000', '111', '000', '000'],
        '!': ['010', '010', '010', '000', '010'], '.': ['000', '000', '000', '000', '010'],
        ' ': ['000', '000', '000', '000', '000']
    };

    const UFO_RIM_COLORS = ['#f43f5e', '#fde047', '#34d399', '#38bdf8', '#c084fc'];

    const UFO_SPRITE = [
        '......gggggg......',
        '.....gwgggggg.....',
        '....gwwgeegccg....',
        '....gggeeecccg....',
        '..ssssmmmmmmssss..',
        '.sm1mm2mm3mm4mm5s.',
        'sdddddddddddddddds',
        '.ddddmmmmmmmmdddd.',
        '...ddbbbbbbbbdd...',
        '.....bb....bb.....'
    ];

    const ASTEROID_FRAMES = [
        [
            '....mmmm....', '..mmhhhhmm..', '.mhhmmokhhm.', '.mhmddoommm.',
            'mhmmddmmmdmm', 'mmdmmmmmmddm', 'mddmmommmddm', 'mmdmkooomddm',
            '.mmddmmdddm.', '.dmddmmddmd.', '..dddddddd..', '....dddd....'
        ],
        [
            '...mmmmm....', '..mhhhhmm...', '.mhhmmdhhmm.', 'mhmmddmmokmm',
            'mmddmmmmokdm', 'mmdmmmmmmddm', 'mmdmmommmddm', '.mddmkomddd.',
            '.mmddmmdddm.', '..mddddddd..', '...dddddd...', '............'
        ],
        [
            '....mmmm....', '..mhhhhmmm..', '.mhmmddmhhm.', '.mmddmmmmhm.',
            'mddmmmmmmmdm', 'mddmookmmddm', 'mmdmmokmmddm', 'mmmdmmmmdddm',
            '.mddmddmddm.', '.dmddddddmd.', '..dddddddd..', '....dddd....'
        ],
        [
            '....mmmmm...', '...mhhhhmm..', '.mmhhmdmmhm.', '.mkommmddmm.',
            'mmokmmmmddmm', 'mddmmmmmmddm', 'mddmmommmddm', '.dddmkomddm.',
            '.mdddmmddmm.', '..dddddmmd..', '...dddddd...', '............'
        ]
    ];

    const CUBESAT_SPRITE = [
        '..........a...........',
        '..........a...........',
        '.pppppp..gyg..pppppp..',
        'pbbllbbpagygapbbllbbp.',
        'pbbllbbpggLggpbbllbbp.',
        'pbbllbbpayoyapbbllbbp.',
        '.pppppp..yoy..pppppp..',
        '.........a.a..........',
        '........a...a.........'
    ];

    const VOYAGER_SPRITE = [
        '......wwwww........',
        '....wwsssssww......',
        '...wsdddddddsw.....',
        '....wwsssssww......',
        '......wwaww........',
        '.......aaa.........',
        '......ggyggaaaaaaaa',
        '.....gyyLyyga.....r',
        '......oyoyo........',
        '.....a.....a.......',
        '....a.......a......'
    ];

    // Barrier rock palette (dark volcanic reef) vs Ambient collectible ore palette (sparkling gold/cyan)
    const BARRIER_ROCK_PAL = { h: '#94a3b8', m: '#475569', d: '#1e293b', o: '#64748b', k: '#cbd5e1' };
    const EVENT_ORE_PALETTES = [
        { h: '#cbd5e1', m: '#64748b', d: '#334155', o: '#f59e0b', k: '#fef08a' },
        { h: '#94a3b8', m: '#475569', d: '#1e293b', o: '#38bdf8', k: '#e0f2fe' },
        { h: '#d6b49c', m: '#8c6249', d: '#4a3123', o: '#fbbf24', k: '#fef3c7' }
    ];

    // ----- 18 HANDCRAFTED & RK4-VERIFIED HOLES -----
    // Planet styles map directly to Orbitalion's iconic pixel planets!
    const LEVELS = [
        // SECTOR I: INNER SYSTEM
        {
            id: 1, sector: 1, name: 'First Bend', par: 2,
            tip: 'Pull back to aim above SATURN — let its gravity bend your probe into the Warp Gate!',
            start: { x: 160, y: 480 },
            gate: { x: 1030, y: 480 },
            bodies: [
                { x: 600, y: 330, r: 56, mu: 13.0e6, type: 'planet', style: 'saturn', label: 'SATURN', rings: true }
            ],
            asteroids: [
                { x: 600, y: 505, r: 26 },
                { x: 600, y: 565, r: 28 },
                { x: 600, y: 625, r: 26 }
            ],
            stars: [{ x: 302, y: 291 }, { x: 590, y: 151 }, { x: 894, y: 284 }],
            hint: { ang: -60, spd: 216 }
        },
        {
            id: 2, sector: 1, name: 'Asteroid Wall', par: 2,
            tip: 'A debris reef seals the lower lane. Arc high over NEPTUNE to clear the asteroid belt.',
            start: { x: 150, y: 530 },
            gate: { x: 1040, y: 530 },
            bodies: [
                { x: 595, y: 350, r: 54, mu: 15.5e6, type: 'planet', style: 'neptune', label: 'NEPTUNE' }
            ],
            asteroids: [
                { x: 595, y: 465, r: 28 },
                { x: 595, y: 525, r: 30 },
                { x: 595, y: 585, r: 28 },
                { x: 595, y: 645, r: 26 },
                { x: 595, y: 705, r: 24 }
            ],
            stars: [{ x: 289, y: 331 }, { x: 589, y: 179 }, { x: 893, y: 331 }],
            hint: { ang: -62, spd: 228 }
        },
        {
            id: 3, sector: 1, name: 'Gravity Whip', par: 2,
            tip: 'Aim AWAY from the gate! Whip around MARS behind you for a blazing slingshot.',
            start: { x: 460, y: 525 },
            gate: { x: 960, y: 215 },
            bodies: [
                { x: 380, y: 345, r: 52, mu: 15.0e6, type: 'planet', style: 'mars', label: 'MARS' }
            ],
            asteroids: [
                { x: 590, y: 445, r: 26 },
                { x: 650, y: 405, r: 26 },
                { x: 710, y: 365, r: 26 },
                { x: 770, y: 325, r: 26 }
            ],
            stars: [{ x: 429, y: 183 }, { x: 685, y: 124 }, { x: 854, y: 148 }],
            hint: { ang: -156, spd: 336 }
        },
        {
            id: 4, sector: 1, name: 'Twin Sisters', par: 2,
            tip: 'Thread a gentle S-curve between URANUS and SATURN.',
            start: { x: 140, y: 210 },
            gate: { x: 1050, y: 530 },
            bodies: [
                { x: 440, y: 430, r: 52, mu: 12.5e6, type: 'planet', style: 'uranus', label: 'URANUS' },
                { x: 760, y: 300, r: 52, mu: 12.5e6, type: 'planet', style: 'saturn', label: 'SATURN', rings: true }
            ],
            asteroids: [
                { x: 440, y: 185, r: 26 },
                { x: 440, y: 120, r: 28 },
                { x: 760, y: 555, r: 26 },
                { x: 760, y: 620, r: 28 }
            ],
            stars: [{ x: 292, y: 184 }, { x: 566, y: 329 }, { x: 865, y: 539 }],
            hint: { ang: -32, spd: 120 }
        },
        {
            id: 5, sector: 1, name: 'Aerobrake', par: 2,
            tip: 'Nebula clouds softly brake your probe. Fire fast into the cloud so gravity drops you into the gate.',
            start: { x: 150, y: 370 },
            gate: { x: 865, y: 565 },
            bodies: [
                { x: 680, y: 370, r: 56, mu: 15.5e6, type: 'planet', style: 'jupiter', label: 'JUPITER' }
            ],
            nebulas: [
                { x: 680, y: 170, r: 125, drag: 1.15 }
            ],
            asteroids: [
                { x: 520, y: 490, r: 28 },
                { x: 575, y: 535, r: 28 },
                { x: 630, y: 580, r: 26 }
            ],
            stars: [{ x: 489, y: 193 }, { x: 830, y: 182 }, { x: 948, y: 371 }],
            hint: { ang: -32, spd: 360 }
        },
        {
            id: 6, sector: 1, name: 'Horseshoe Orbit', par: 3,
            tip: 'Execute a full 180° horseshoe return around JUPITER!',
            start: { x: 240, y: 530 },
            gate: { x: 240, y: 210 },
            bodies: [
                { x: 630, y: 370, r: 62, mu: 21.0e6, type: 'planet', style: 'jupiter', label: 'JUPITER' }
            ],
            asteroids: [
                { x: 100, y: 370, r: 28 },
                { x: 170, y: 370, r: 28 },
                { x: 240, y: 370, r: 30 },
                { x: 310, y: 370, r: 30 },
                { x: 380, y: 370, r: 30 },
                { x: 450, y: 370, r: 28 }
            ],
            stars: [{ x: 435, y: 587 }, { x: 729, y: 365 }, { x: 437, y: 146 }],
            hint: { ang: 34, spd: 168 }
        },

        // SECTOR II: BINARY EXPANSE
        {
            id: 7, sector: 2, name: 'Binary Waltz', par: 2,
            tip: 'MARS and NEPTUNE warp the corridor. Swing high over the binary pair.',
            start: { x: 140, y: 370 },
            gate: { x: 1050, y: 370 },
            bodies: [
                { x: 575, y: 255, r: 46, mu: 13.5e6, type: 'planet', style: 'mars', label: 'MARS' },
                { x: 625, y: 485, r: 46, mu: 13.5e6, type: 'planet', style: 'neptune', label: 'NEPTUNE' }
            ],
            asteroids: [
                { x: 600, y: 370, r: 24 }
            ],
            stars: [{ x: 290, y: 178 }, { x: 587, y: 60 }, { x: 882, y: 183 }],
            hint: { ang: -62, spd: 276 }
        },
        {
            id: 8, sector: 2, name: 'Event Horizon', par: 2,
            tip: 'Black Holes pack extreme gravity into a tiny core. Skim the photon ring for a steep bend!',
            start: { x: 180, y: 550 },
            gate: { x: 1000, y: 550 },
            bodies: [
                { x: 590, y: 310, r: 28, mu: 21.0e6, type: 'blackhole', label: 'SINGULARITY' }
            ],
            asteroids: [
                { x: 590, y: 475, r: 30 },
                { x: 590, y: 540, r: 30 },
                { x: 590, y: 605, r: 30 },
                { x: 590, y: 670, r: 28 }
            ],
            stars: [{ x: 274, y: 321 }, { x: 586, y: 129 }, { x: 895, y: 315 }],
            hint: { ang: -78, spd: 228 }
        },
        {
            id: 9, sector: 2, name: 'Magnetar Bank', par: 2,
            tip: 'Cyan Magnetars REPEL probes! Aim toward its field so it banks you cleanly over the reef.',
            start: { x: 160, y: 500 },
            gate: { x: 1040, y: 500 },
            bodies: [
                { x: 600, y: 270, r: 38, mu: 5.5e6, type: 'repulsor', label: 'MAGNETAR' }
            ],
            asteroids: [
                { x: 600, y: 475, r: 28 },
                { x: 600, y: 540, r: 30 },
                { x: 600, y: 605, r: 28 },
                { x: 600, y: 670, r: 26 }
            ],
            stars: [{ x: 386, y: 437 }, { x: 607, y: 400 }, { x: 828, y: 459 }],
            hint: { ang: -16, spd: 396 }
        },
        {
            id: 10, sector: 2, name: 'Push & Pull', par: 3,
            tip: 'Bank off the Magnetar cushion, dip under the reef, and let URANUS pull you home.',
            start: { x: 150, y: 265 },
            gate: { x: 1040, y: 255 },
            bodies: [
                { x: 420, y: 165, r: 34, mu: 5.2e6, type: 'repulsor', label: 'MAGNETAR' },
                { x: 790, y: 385, r: 52, mu: 14.5e6, type: 'planet', style: 'uranus', label: 'URANUS' }
            ],
            asteroids: [
                { x: 595, y: 150, r: 28 },
                { x: 595, y: 215, r: 28 },
                { x: 595, y: 280, r: 28 },
                { x: 595, y: 345, r: 26 }
            ],
            stars: [{ x: 340, y: 262 }, { x: 533, y: 352 }, { x: 862, y: 437 }],
            hint: { ang: -4, spd: 348 }
        },
        {
            id: 11, sector: 2, name: 'Tidal Moon', par: 3,
            tip: 'The pixel MOON orbits dynamically during flight — watch the live prediction bend with it!',
            start: { x: 150, y: 520 },
            gate: { x: 1040, y: 240 },
            bodies: [
                { x: 600, y: 380, r: 54, mu: 15.0e6, type: 'planet', style: 'neptune', label: 'NEPTUNE' },
                { x: 600, y: 205, r: 22, mu: 5.0e6, type: 'moon', style: 'moon', label: 'MOON',
                  orbit: { cx: 600, cy: 380, radius: 175, speed: 0.9, phase: -Math.PI * 0.65 } }
            ],
            asteroids: [
                { x: 420, y: 380, r: 24 },
                { x: 780, y: 380, r: 24 }
            ],
            stars: [{ x: 250, y: 314 }, { x: 492, y: 126 }, { x: 813, y: 111 }],
            hint: { ang: -74, spd: 216 }
        },
        {
            id: 12, sector: 2, name: 'The Keyhole', par: 3,
            tip: 'SATURN and MARS guard a central asteroid slit. Curve low-then-high through the keyhole.',
            start: { x: 140, y: 370 },
            gate: { x: 1050, y: 370 },
            bodies: [
                { x: 430, y: 220, r: 48, mu: 13.0e6, type: 'planet', style: 'saturn', label: 'SATURN', rings: true },
                { x: 770, y: 520, r: 48, mu: 13.0e6, type: 'planet', style: 'mars', label: 'MARS' }
            ],
            asteroids: [
                { x: 600, y: 120, r: 30 }, { x: 600, y: 190, r: 30 }, { x: 600, y: 260, r: 28 },
                { x: 600, y: 480, r: 28 }, { x: 600, y: 550, r: 30 }, { x: 600, y: 620, r: 30 }
            ],
            stars: [{ x: 278, y: 451 }, { x: 544, y: 403 }, { x: 856, y: 303 }],
            hint: { ang: 56, spd: 144 }
        },

        // SECTOR III: EVENT HORIZON
        {
            id: 13, sector: 3, name: 'Wormhole Express', par: 2,
            tip: 'An asteroid fortress bisects space. Curve into Wormhole A to emerge beyond the wall!',
            start: { x: 150, y: 530 },
            gate: { x: 1030, y: 530 },
            bodies: [
                { x: 375, y: 360, r: 46, mu: 13.5e6, type: 'planet', style: 'uranus', label: 'URANUS' },
                { x: 830, y: 360, r: 46, mu: 13.5e6, type: 'planet', style: 'saturn', label: 'SATURN', rings: true }
            ],
            wormholes: [
                { ax: 470, ay: 185, bx: 730, by: 185, r: 28 }
            ],
            asteroids: [
                { x: 600, y: 80, r: 30 }, { x: 600, y: 150, r: 30 }, { x: 600, y: 220, r: 30 },
                { x: 600, y: 290, r: 30 }, { x: 600, y: 360, r: 30 }, { x: 600, y: 430, r: 30 },
                { x: 600, y: 500, r: 30 }, { x: 600, y: 570, r: 30 }, { x: 600, y: 640, r: 30 },
                { x: 600, y: 710, r: 30 }
            ],
            stars: [{ x: 207, y: 293 }, { x: 801, y: 183 }, { x: 1033, y: 335 }],
            hint: { ang: -96, spd: 264 }
        },
        {
            id: 14, sector: 3, name: 'Singularity Canyon', par: 3,
            tip: 'Twin Black Holes flank a central Nebula. Slingshot across both singularities in an S-whip!',
            start: { x: 140, y: 560 },
            gate: { x: 1050, y: 190 },
            bodies: [
                { x: 430, y: 340, r: 26, mu: 17.5e6, type: 'blackhole', label: 'ALPHA' },
                { x: 770, y: 400, r: 26, mu: 17.5e6, type: 'blackhole', label: 'OMEGA' }
            ],
            nebulas: [
                { x: 600, y: 370, r: 105, drag: 0.7 }
            ],
            asteroids: [
                { x: 600, y: 145, r: 28 }, { x: 600, y: 210, r: 28 },
                { x: 600, y: 535, r: 28 }, { x: 600, y: 600, r: 28 }
            ],
            stars: [{ x: 490, y: 321 }, { x: 874, y: 545 }, { x: 1068, y: 372 }],
            hint: { ang: -58, spd: 336 }
        },
        {
            id: 15, sector: 3, name: 'Repulsor Pinball', par: 3,
            tip: 'Ricochet between two opposing Magnetar fields through the gap, then ride NEPTUNE!',
            start: { x: 150, y: 310 },
            gate: { x: 1040, y: 350 },
            bodies: [
                { x: 405, y: 190, r: 34, mu: 5.5e6, type: 'repulsor', label: 'MAGNETAR' },
                { x: 755, y: 555, r: 34, mu: 5.8e6, type: 'repulsor', label: 'MAGNETAR' },
                { x: 955, y: 220, r: 44, mu: 11.5e6, type: 'planet', style: 'neptune', label: 'NEPTUNE' }
            ],
            asteroids: [
                { x: 585, y: 190, r: 28 }, { x: 585, y: 255, r: 28 }, { x: 585, y: 320, r: 28 },
                { x: 585, y: 585, r: 28 }, { x: 585, y: 650, r: 28 }
            ],
            stars: [{ x: 366, y: 301 }, { x: 576, y: 396 }, { x: 795, y: 455 }],
            hint: { ang: -6, spd: 372 }
        },
        {
            id: 16, sector: 3, name: 'Eclipse Window', par: 3,
            tip: 'SATURN, its orbiting MOON, and a southern magnetar form a three-body puzzle.',
            start: { x: 150, y: 370 },
            gate: { x: 1050, y: 370 },
            bodies: [
                { x: 600, y: 370, r: 54, mu: 16.5e6, type: 'planet', style: 'saturn', label: 'SATURN', rings: true },
                { x: 600, y: 190, r: 22, mu: 4.5e6, type: 'moon', style: 'moon', label: 'MOON',
                  orbit: { cx: 600, cy: 370, radius: 180, speed: 0.95, phase: -Math.PI * 0.7 } },
                { x: 600, y: 620, r: 32, mu: 7.5e6, type: 'repulsor', label: 'MAGNETAR' }
            ],
            asteroids: [
                { x: 360, y: 370, r: 24 },
                { x: 840, y: 370, r: 24 }
            ],
            stars: [{ x: 274, y: 219 }, { x: 524, y: 106 }, { x: 847, y: 185 }],
            hint: { ang: -62, spd: 168 }
        },
        {
            id: 17, sector: 3, name: 'Quantum Relay', par: 3,
            tip: 'Jump through Wormhole A → B straight onto a hyperbolic arc around the singularity.',
            start: { x: 140, y: 370 },
            gate: { x: 990, y: 560 },
            bodies: [
                { x: 370, y: 500, r: 46, mu: 12.5e6, type: 'planet', style: 'neptune', label: 'NEPTUNE' },
                { x: 830, y: 365, r: 28, mu: 18.5e6, type: 'blackhole', label: 'SINGULARITY' }
            ],
            wormholes: [
                { ax: 470, ay: 220, bx: 730, by: 175, r: 28 }
            ],
            asteroids: [
                { x: 600, y: 70, r: 30 }, { x: 600, y: 140, r: 30 }, { x: 600, y: 210, r: 30 },
                { x: 600, y: 280, r: 30 }, { x: 600, y: 350, r: 30 }, { x: 600, y: 420, r: 30 },
                { x: 600, y: 490, r: 30 }, { x: 600, y: 560, r: 30 }, { x: 600, y: 630, r: 30 },
                { x: 600, y: 700, r: 30 }
            ],
            stars: [{ x: 325, y: 235 }, { x: 903, y: 180 }, { x: 1049, y: 357 }],
            hint: { ang: -50, spd: 312 }
        },
        {
            id: 18, sector: 3, name: 'Grand Tour', par: 4,
            tip: 'Finale: URANUS → Magnetar → Wormhole → Black Hole → Nebula Aerobrake → Warp Gate!',
            start: { x: 135, y: 530 },
            gate: { x: 1020, y: 550 },
            bodies: [
                { x: 345, y: 375, r: 46, mu: 14.0e6, type: 'planet', style: 'uranus', label: 'URANUS' },
                { x: 480, y: 590, r: 34, mu: 5.5e6, type: 'repulsor', label: 'MAGNETAR' },
                { x: 850, y: 365, r: 28, mu: 19.0e6, type: 'blackhole', label: 'SINGULARITY' }
            ],
            wormholes: [
                { ax: 475, ay: 185, bx: 740, by: 175, r: 30 }
            ],
            nebulas: [
                { x: 1035, y: 375, r: 105, drag: 0.6 }
            ],
            asteroids: [
                { x: 615, y: 80, r: 30 }, { x: 615, y: 150, r: 30 }, { x: 615, y: 220, r: 30 },
                { x: 615, y: 290, r: 30 }, { x: 615, y: 360, r: 30 }, { x: 615, y: 430, r: 30 },
                { x: 615, y: 500, r: 30 }, { x: 615, y: 570, r: 30 }, { x: 615, y: 640, r: 30 },
                { x: 615, y: 710, r: 30 }
            ],
            stars: [{ x: 228, y: 260 }, { x: 864, y: 170 }, { x: 1070, y: 364 }],
            hint: { ang: -92, spd: 288 }
        },

        // SECTOR IV: ORBITAL MASTERY (Alternate Destinations & Orbital Objectives)
        {
            id: 19, sector: 4, name: 'Stable Orbit', par: 2,
            modeBadge: 'ORBIT 2×',
            objective: { type: 'orbit', targetBody: 0, targetRevs: 2 },
            tip: 'ORBIT CAPTURE — No Warp Gate! Enter a closed orbit around SATURN and complete 2 full revolutions.',
            start: { x: 600, y: 185 },
            bodies: [
                { x: 600, y: 380, r: 58, mu: 15.0e6, type: 'planet', style: 'saturn', label: 'SATURN', rings: true }
            ],
            asteroids: [
                { x: 265, y: 380, r: 24 },
                { x: 935, y: 380, r: 24 }
            ],
            stars: [{ x: 781, y: 445 }, { x: 434, y: 279 }, { x: 756, y: 492 }],
            hint: { ang: 0, spd: 276 }
        },
        {
            id: 20, sector: 4, name: 'Beacon Sweep', par: 2,
            modeBadge: 'SWEEP 5',
            objective: { type: 'collectAll' },
            tip: 'DATA SWEEP — Sync all 5 orbital research beacons curving around JUPITER in a single pass!',
            start: { x: 240, y: 540 },
            bodies: [
                { x: 600, y: 375, r: 60, mu: 18.0e6, type: 'planet', style: 'jupiter', label: 'JUPITER' }
            ],
            beacons: [
                { x: 273, y: 411, r: 26 },
                { x: 391, y: 260, r: 26 },
                { x: 653, y: 208, r: 26 },
                { x: 839, y: 400, r: 26 },
                { x: 848, y: 606, r: 26 }
            ],
            asteroids: [],
            stars: [{ x: 316, y: 337 }, { x: 771, y: 283 }, { x: 857, y: 505 }],
            hint: { ang: -85, spd: 200 }
        },
        {
            id: 21, sector: 4, name: 'Oberth Slingshot', par: 2,
            modeBadge: '560+ KM/S',
            objective: { type: 'slingshotEscape', minSpeed: 560 },
            tip: 'HYPER BOOST — Dive razor-close past the Singularity to break 560 km/s, then hit the Escape Gate!',
            start: { x: 160, y: 520 },
            gate: { x: 1030, y: 500, label: 'ESCAPE GATE' },
            bodies: [
                { x: 595, y: 315, r: 28, mu: 23.0e6, type: 'blackhole', label: 'SINGULARITY' }
            ],
            asteroids: [
                { x: 595, y: 495, r: 28 },
                { x: 595, y: 560, r: 28 },
                { x: 595, y: 625, r: 28 }
            ],
            stars: [{ x: 297, y: 377 }, { x: 577, y: 212 }, { x: 865, y: 334 }],
            hint: { ang: -48, spd: 396 }
        },
        {
            id: 22, sector: 4, name: 'Flyby Circuit', par: 3,
            modeBadge: 'GATES 1→3',
            objective: { type: 'checkpoints' },
            tip: 'FLYBY CIRCUIT — Thread orbital checkpoint rings 1 → 2 → 3 in sequence between MARS and NEPTUNE!',
            start: { x: 135, y: 220 },
            bodies: [
                { x: 430, y: 440, r: 50, mu: 13.0e6, type: 'planet', style: 'mars', label: 'MARS' },
                { x: 775, y: 295, r: 50, mu: 13.0e6, type: 'planet', style: 'neptune', label: 'NEPTUNE' }
            ],
            checkpoints: [
                { x: 350, y: 205, r: 30 },
                { x: 721, y: 473, r: 30 },
                { x: 1021, y: 538, r: 30 }
            ],
            asteroids: [
                { x: 430, y: 620, r: 26 },
                { x: 775, y: 120, r: 26 }
            ],
            stars: [{ x: 243, y: 193 }, { x: 527, y: 297 }, { x: 888, y: 540 }],
            hint: { ang: -28, spd: 138 }
        },
        {
            id: 23, sector: 4, name: 'Apollo Return', par: 3,
            modeBadge: 'FREE-RETURN',
            objective: { type: 'figure8' },
            tip: 'APOLLO FREE-RETURN — Swing behind the far side of the MOON and ride gravity back to EARTH Splashdown!',
            start: { x: 245, y: 495 },
            gate: { x: 245, y: 245, label: 'SPLASHDOWN' },
            bodies: [
                { x: 215, y: 370, r: 54, mu: 6.0e6, type: 'planet', style: 'earth', label: 'EARTH' },
                { x: 820, y: 370, r: 42, mu: 19.0e6, type: 'planet', style: 'moon', label: 'MOON' }
            ],
            asteroids: [
                { x: 480, y: 370, r: 24 },
                { x: 560, y: 370, r: 24 }
            ],
            stars: [{ x: 521, y: 269 }, { x: 913, y: 463 }, { x: 499, y: 505 }],
            hint: { ang: -6, spd: 240 }
        },
        {
            id: 24, sector: 4, name: 'Soft Docking', par: 3,
            modeBadge: 'DOCK ≤215',
            objective: { type: 'dock', maxSpeed: 215 },
            tip: 'SOFT DOCKING — Aerobrake through the Nebula cloud to dock with the ORBITAL STATION at ≤ 215 km/s!',
            start: { x: 145, y: 370 },
            gate: { x: 895, y: 550, label: 'ORBITAL STATION' },
            bodies: [
                { x: 660, y: 375, r: 56, mu: 14.5e6, type: 'planet', style: 'jupiter', label: 'JUPITER' }
            ],
            nebulas: [
                { x: 675, y: 165, r: 135, drag: 1.45 }
            ],
            asteroids: [
                { x: 495, y: 495, r: 28 },
                { x: 555, y: 540, r: 28 },
                { x: 615, y: 585, r: 26 }
            ],
            stars: [{ x: 514, y: 215 }, { x: 843, y: 226 }, { x: 947, y: 388 }],
            hint: { ang: -26, spd: 444 }
        }
    ];

    const SANDBOX_PRESETS = [
        {
            name: 'Binary Slingshot',
            start: { x: 160, y: 470 },
            gate: { x: 1040, y: 270 },
            bodies: [
                { x: 470, y: 340, r: 52, mu: 14.5e6, type: 'planet', style: 'saturn', label: 'SATURN', rings: true },
                { x: 760, y: 430, r: 44, mu: 12.5e6, type: 'planet', style: 'neptune', label: 'NEPTUNE' }
            ],
            nebulas: [], asteroids: [], wormholes: [], stars: []
        },
        {
            name: 'Black Hole Lab',
            start: { x: 220, y: 520 },
            gate: { x: 220, y: 210 },
            bodies: [
                { x: 620, y: 370, r: 28, mu: 23.0e6, type: 'blackhole', label: 'SINGULARITY' },
                { x: 920, y: 370, r: 34, mu: 6.5e6, type: 'repulsor', label: 'MAGNETAR' }
            ],
            nebulas: [{ x: 620, y: 150, r: 100, drag: 0.75 }],
            asteroids: [], wormholes: [], stars: []
        },
        {
            name: 'Three-Body Dance',
            start: { x: 140, y: 370 },
            gate: { x: 1060, y: 370 },
            bodies: [
                { x: 420, y: 230, r: 44, mu: 12.5e6, type: 'planet', style: 'mars', label: 'MARS' },
                { x: 620, y: 500, r: 48, mu: 14.0e6, type: 'planet', style: 'jupiter', label: 'JUPITER' },
                { x: 820, y: 240, r: 36, mu: 6.0e6, type: 'repulsor', label: 'MAGNETAR' }
            ],
            nebulas: [], asteroids: [], wormholes: [], stars: []
        }
    ];

    // ----- DOM REFERENCES -----
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');
    const wrapper = document.getElementById('gameWrapper');

    const holePickerBtn = document.getElementById('holePickerBtn');
    const sectorBadge = document.getElementById('sectorBadge');
    const holeTitleHud = document.getElementById('holeTitleHud');
    const parHud = document.getElementById('parHud');
    const strokeHud = document.getElementById('strokeHud');
    const starsHud = document.getElementById('starsHud');
    const scoreHud = document.getElementById('scoreHud');
    const objPill = document.getElementById('objPill');
    const objText = document.getElementById('objText');
    const holeBanner = document.getElementById('holeBanner');

    const achBtn = document.getElementById('achBtn');
    const achCountHud = document.getElementById('achCountHud');
    const achOverlay = document.getElementById('achOverlay');
    const achGrid = document.getElementById('achGrid');
    const achSub = document.getElementById('achSub');
    const closeAchBtn = document.getElementById('closeAchBtn');
    const achToast = document.getElementById('achToast');
    const achToastIcon = document.getElementById('achToastIcon');
    const achToastTitle = document.getElementById('achToastTitle');
    const achToastDesc = document.getElementById('achToastDesc');

    const muteBtn = document.getElementById('muteBtn');
    const muteIcon = document.getElementById('muteIcon');
    const helpBtn = document.getElementById('helpBtn');

    const angleHud = document.getElementById('angleHud');
    const speedHud = document.getElementById('speedHud');
    const angMinusBtn = document.getElementById('angMinusBtn');
    const angPlusBtn = document.getElementById('angPlusBtn');
    const spdMinusBtn = document.getElementById('spdMinusBtn');
    const spdPlusBtn = document.getElementById('spdPlusBtn');
    const launchBtn = document.getElementById('launchBtn');
    const launchBtnLabel = document.getElementById('launchBtnLabel');
    const recallBtn = document.getElementById('recallBtn');
    const lastAimBtn = document.getElementById('lastAimBtn');
    const gridToggleBtn = document.getElementById('gridToggleBtn');
    const aimModeBtn = document.getElementById('aimModeBtn');
    const aimModeLabel = document.getElementById('aimModeLabel');
    const hintBtn = document.getElementById('hintBtn');
    const sandboxToggleBtn = document.getElementById('sandboxToggleBtn');

    const sandboxBar = document.getElementById('sandboxBar');
    const sbPresetBtn = document.getElementById('sbPresetBtn');
    const sbClearBtn = document.getElementById('sbClearBtn');

    const winOverlay = document.getElementById('winOverlay');
    const winGolfBadge = document.getElementById('winGolfBadge');
    const winTitle = document.getElementById('winTitle');
    const winSub = document.getElementById('winSub');
    const winStars = document.getElementById('winStars');
    const winStrokes = document.getElementById('winStrokes');
    const winHoleScore = document.getElementById('winHoleScore');
    const winPeakSpeed = document.getElementById('winPeakSpeed');
    const winPeakG = document.getElementById('winPeakG');
    const winCurve = document.getElementById('winCurve');
    const winTime = document.getElementById('winTime');
    const nextHoleBtn = document.getElementById('nextHoleBtn');
    const replayHoleBtn = document.getElementById('replayHoleBtn');
    const winMapBtn = document.getElementById('winMapBtn');

    const mapOverlay = document.getElementById('mapOverlay');
    const mapTotalScore = document.getElementById('mapTotalScore');
    const mapCleared = document.getElementById('mapCleared');
    const mapStars = document.getElementById('mapStars');
    const mapSectors = document.getElementById('mapSectors');
    const closeMapBtn = document.getElementById('closeMapBtn');
    const mapSandboxBtn = document.getElementById('mapSandboxBtn');
    const resetProgressBtn = document.getElementById('resetProgressBtn');

    const helpOverlay = document.getElementById('helpOverlay');
    const closeHelpBtn = document.getElementById('closeHelpBtn');

    // ----- STORAGE HELPERS -----
    function readJSON(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            if (!raw) return fallback;
            const parsed = JSON.parse(raw);
            return parsed !== null && parsed !== undefined ? parsed : fallback;
        } catch (_) {
            return fallback;
        }
    }

    function writeJSON(key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) { /* ignore */ }
    }

    function readScalar(key, fallback) {
        try {
            const v = localStorage.getItem(key);
            return v === null ? fallback : v;
        } catch (_) {
            return fallback;
        }
    }

    function writeScalar(key, value) {
        try { localStorage.setItem(key, String(value)); } catch (_) { /* ignore */ }
    }

    let progress = readJSON(STORAGE_PROGRESS, { holes: {}, lastHole: 0, achievements: {}, eventBonus: 0, eventsTriggered: 0 });
    if (!progress || typeof progress !== 'object') progress = { holes: {}, lastHole: 0, achievements: {}, eventBonus: 0, eventsTriggered: 0 };
    if (!progress.holes || typeof progress.holes !== 'object') progress.holes = {};
    if (!progress.achievements || typeof progress.achievements !== 'object') progress.achievements = {};
    if (typeof progress.eventBonus !== 'number') progress.eventBonus = 0;
    if (typeof progress.eventsTriggered !== 'number') progress.eventsTriggered = 0;

    const prefs = Object.assign({
        showGrid: false,
        aimMode: 'slingshot'
    }, readJSON(STORAGE_PREFS, {}));

    function savePrefs() {
        writeJSON(STORAGE_PREFS, prefs);
    }

    function computeTourTotals() {
        let holeScoreSum = 0;
        let cleared = 0;
        let totalStars = 0;
        for (const lvl of LEVELS) {
            const rec = progress.holes[String(lvl.id)];
            if (rec && rec.cleared) {
                cleared++;
                holeScoreSum += Number(rec.bestScore) || 0;
                totalStars += Number(rec.bestStars) || 0;
            }
        }
        const totalScore = holeScoreSum + (Number(progress.eventBonus) || 0);
        return { totalScore, cleared, totalStars };
    }

    function persistProgress() {
        writeJSON(STORAGE_PROGRESS, progress);
        const { totalScore } = computeTourTotals();
        const prevHigh = parseInt(readScalar(STORAGE_HIGHSCORE, '0'), 10) || 0;
        if (totalScore > prevHigh) {
            writeScalar(STORAGE_HIGHSCORE, totalScore);
        }
    }

    // ----- ACHIEVEMENTS ENGINE (Orbitalion Gold Toast Queue) -----
    const achQueue = [];
    let achToastBusy = false;

    function unlockAchievement(id) {
        if (progress.achievements[id]) return;
        const def = ACHIEVEMENTS.find((a) => a.id === id);
        if (!def) return;
        progress.achievements[id] = Date.now();
        persistProgress();
        updateAchHud();
        achQueue.push(def);
        pumpAchQueue();
    }

    function pumpAchQueue() {
        if (achToastBusy || achQueue.length === 0) return;
        achToastBusy = true;
        const def = achQueue.shift();
        achToastIcon.className = `fa-solid ${def.icon}`;
        achToastTitle.textContent = def.title;
        achToastDesc.textContent = def.desc;
        achToast.classList.add('visible');
        sfxAchievement();
        setTimeout(() => {
            achToast.classList.remove('visible');
            setTimeout(() => {
                achToastBusy = false;
                pumpAchQueue();
            }, 300);
        }, 3400);
    }

    function updateAchHud() {
        const count = Object.keys(progress.achievements).filter((k) => progress.achievements[k]).length;
        achCountHud.textContent = `${count}/${ACHIEVEMENTS.length}`;
    }

    function openAchModal() {
        const unlockedCount = Object.keys(progress.achievements).filter((k) => progress.achievements[k]).length;
        achSub.textContent = `${unlockedCount} / ${ACHIEVEMENTS.length} patches unlocked · ${progress.eventsTriggered} cosmic events tapped (+${progress.eventBonus} bonus pts)`;
        achGrid.innerHTML = ACHIEVEMENTS.map((a) => {
            const ok = Boolean(progress.achievements[a.id]);
            return `
                <div class="os-ach-card ${ok ? 'unlocked' : ''}">
                    <div class="os-ach-icon"><i class="fa-solid ${a.icon}"></i></div>
                    <div class="os-ach-copy">
                        <strong>${a.title}</strong>
                        <span>${a.desc}</span>
                    </div>
                </div>
            `;
        }).join('');
        achOverlay.classList.add('active');
    }

    // ----- SPACE SYNTH AUDIO -----
    function playTone(freq, dur, type, gainVal, endFreq, delay) {
        if (!window.CG || CG.isMuted() || CG.getVolume() <= 0) return;
        const ac = CG.audio && CG.audio.getContext ? CG.audio.getContext() : null;
        const bus = CG.audio && CG.audio.getBus ? CG.audio.getBus() : null;
        if (!ac || !bus) return;
        try {
            const t0 = ac.currentTime + (delay || 0);
            const osc = ac.createOscillator();
            const g = ac.createGain();
            osc.type = type || 'sine';
            osc.frequency.setValueAtTime(Math.max(40, freq), t0);
            if (endFreq && endFreq > 0) {
                osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + dur);
            }
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.linearRampToValueAtTime(gainVal || 0.14, t0 + 0.012);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
            osc.connect(g);
            g.connect(bus);
            osc.start(t0);
            osc.stop(t0 + dur + 0.02);
        } catch (_) { /* ignore */ }
    }

    function sfxLaunch() {
        playTone(170, 0.24, 'triangle', 0.18, 520, 0);
        playTone(95, 0.28, 'sawtooth', 0.08, 45, 0);
    }

    function sfxStar(count) {
        const notes = [587.33, 739.99, 987.77];
        const f = notes[Math.min(2, Math.max(0, count - 1))];
        playTone(f, 0.22, 'square', 0.09, f * 1.02, 0);
        playTone(f * 1.5, 0.24, 'triangle', 0.09, f * 1.52, 0.04);
    }

    function sfxWormhole() {
        playTone(260, 0.26, 'sine', 0.15, 880, 0);
        playTone(520, 0.24, 'triangle', 0.1, 220, 0.05);
    }

    function sfxSlingshot() {
        playTone(320, 0.22, 'triangle', 0.11, 680, 0);
    }

    function sfxCrash() {
        playTone(140, 0.28, 'sawtooth', 0.16, 42, 0);
        playTone(88, 0.34, 'square', 0.1, 34, 0.02);
    }

    function sfxWin() {
        const chord = [523.25, 659.25, 783.99, 1046.5];
        chord.forEach((f, idx) => {
            playTone(f, 0.38, 'triangle', 0.13, f * 1.005, idx * 0.07);
        });
    }

    function sfxAchievement() {
        playTone(659.25, 0.16, 'square', 0.08, 659.25, 0);
        playTone(880.00, 0.18, 'square', 0.08, 880.00, 0.09);
        playTone(1318.5, 0.32, 'triangle', 0.12, 1318.5, 0.18);
    }

    function sfxEvent(kind) {
        if (kind === 'ufo') {
            playTone(420, 0.12, 'sine', 0.13, 980, 0);
            playTone(980, 0.14, 'sine', 0.12, 540, 0.08);
            playTone(540, 0.18, 'triangle', 0.13, 1480, 0.16);
        } else if (kind === 'meteor' || kind === 'comet') {
            playTone(784, 0.16, 'triangle', 0.12, 1175, 0);
            playTone(1046, 0.24, 'sine', 0.10, 1568, 0.06);
        } else if (kind === 'satellite') {
            playTone(880, 0.09, 'square', 0.08, 880, 0);
            playTone(1174, 0.14, 'square', 0.08, 1174, 0.09);
        } else {
            playTone(300, 0.14, 'triangle', 0.12, 620, 0);
        }
    }

    let lastTickSfx = 0;
    function sfxAimTick() {
        const now = performance.now();
        if (now - lastTickSfx < 65) return;
        lastTickSfx = now;
        playTone(480, 0.025, 'square', 0.035, 520, 0);
    }

    function syncMuteUI() {
        const muted = window.CG ? CG.isMuted() : false;
        muteIcon.className = muted ? 'fa-solid fa-volume-xmark' : 'fa-solid fa-volume-high';
        muteBtn.classList.toggle('is-active', muted);
    }

    // ----- PIXEL-ART DRAWING PRIMITIVES (Orbitalion Style) -----
    function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function lerpRgb(c1, c2, t) {
        const k = clamp(t, 0, 1);
        return [Math.round(lerp(c1[0], c2[0], k)), Math.round(lerp(c1[1], c2[1], k)), Math.round(lerp(c1[2], c2[2], k))];
    }
    function rgbStr(c) { return `rgb(${c[0]},${c[1]},${c[2]})`; }
    function rgbaStr(c, a) { return `rgba(${c[0]},${c[1]},${c[2]},${clamp(a, 0, 1).toFixed(3)})`; }
    function snap(v, p) { return Math.round(v / p) * p; }

    function pRect(x, y, w, h, p, color) {
        if (color) ctx.fillStyle = color;
        const sx = Math.round(x / p) * p;
        const sy = Math.round(y / p) * p;
        const sw = Math.max(p, Math.round(w / p) * p);
        const sh = Math.max(p, Math.round(h / p) * p);
        ctx.fillRect(sx, sy, sw, sh);
    }

    function pCircle(cx, cy, r, p, color) {
        if (color) ctx.fillStyle = color;
        const pr = Math.max(1, Math.round(r / p));
        const ox = Math.round(cx / p) * p;
        const oy = Math.round(cy / p) * p;
        const rr = pr * pr;
        for (let row = -pr; row <= pr; row++) {
            const halfW = Math.floor(Math.sqrt(Math.max(0, rr - row * row)));
            if (halfW < 0) continue;
            ctx.fillRect(ox - halfW * p, oy + row * p, (halfW * 2 + 1) * p, p);
        }
    }

    function pRing(cx, cy, r, p, color, thickness, phaseShift, rainbow) {
        if (r < p) return;
        const steps = clamp(Math.round((Math.PI * 2 * r) / (p * 1.9)), 14, 72);
        const sz = Math.max(p, Math.round((thickness || p) / p) * p);
        for (let i = 0; i < steps; i++) {
            const a = (Math.PI * 2 * i) / steps + (phaseShift || 0);
            const x = Math.round((cx + Math.cos(a) * r) / p) * p;
            const y = Math.round((cy + Math.sin(a) * r) / p) * p;
            ctx.fillStyle = rainbow
                ? UFO_RIM_COLORS[(i + Math.floor((phaseShift || 0) * 6)) % UFO_RIM_COLORS.length]
                : color;
            ctx.fillRect(x, y, sz, sz);
        }
    }

    function drawPixelCrossStar(cx, cy, armLen, px, color, coreColor) {
        const x = snap(cx, px);
        const y = snap(cy, px);
        const arm = Math.max(1, Math.round(armLen));
        ctx.fillStyle = color;
        ctx.fillRect(x - arm * px, y, (arm * 2 + 1) * px, px);
        ctx.fillRect(x, y - arm * px, px, (arm * 2 + 1) * px);
        if (coreColor) {
            ctx.fillStyle = coreColor;
            ctx.fillRect(x, y, px, px);
        }
    }

    function drawPixelMap(map, palette, cx, cy, px, flipX) {
        const rows = map.length;
        const cols = map[0].length;
        const ox = Math.round((cx - cols * px * 0.5) / px) * px;
        const oy = Math.round((cy - rows * px * 0.5) / px) * px;
        for (let r = 0; r < rows; r++) {
            const rowStr = map[r];
            const py = oy + r * px;
            let c = 0;
            while (c < cols) {
                const idx = flipX ? (cols - 1 - c) : c;
                const ch = rowStr[idx];
                const color = palette[ch];
                if (!color) { c++; continue; }
                let run = 1;
                while (c + run < cols) {
                    const nIdx = flipX ? (cols - 1 - (c + run)) : (c + run);
                    if (palette[rowStr[nIdx]] === color) run++;
                    else break;
                }
                ctx.fillStyle = color;
                ctx.fillRect(ox + c * px, py, run * px, px);
                c += run;
            }
        }
    }

    function drawSpaceLabelBadge(x, y, text, accentColor) {
        ctx.save();
        ctx.font = '700 10px "JetBrains Mono", monospace';
        const padX = 7;
        const w = Math.ceil(ctx.measureText(text).width + padX * 2);
        const h = 17;
        const bx = snap(clamp(x - w * 0.5, 6, WORLD_W - w - 6), P);
        const by = snap(clamp(y - h * 0.5, 6, WORLD_H - h - 6), P);

        ctx.fillStyle = 'rgba(10, 15, 28, 0.88)';
        ctx.fillRect(bx, by, w, h);
        ctx.fillStyle = accentColor || '#94a3b8';
        ctx.fillRect(bx, by, w, 2);
        ctx.fillRect(bx, by + h - 2, w, 2);
        ctx.fillRect(bx, by, 2, h);
        ctx.fillRect(bx + w - 2, by, 2, h);

        ctx.fillStyle = '#f1f5f9';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, bx + w * 0.5, by + h * 0.5 + 0.5);
        ctx.restore();
    }

    function drawPixelLabel(text, cx, cy, px, color, alpha) {
        const upper = String(text || '').toUpperCase();
        const charW = 3, charH = 5, gap = 1;
        const totalCols = upper.length * (charW + gap) - gap;
        const textW = totalCols * px;
        const textH = charH * px;
        const padX = px * 3;
        const padY = px * 2;
        const boxW = textW + padX * 2;
        const boxH = textH + padY * 2;

        const clampedCx = clamp(Math.round(cx), Math.ceil(boxW * 0.5) + 8, WORLD_W - Math.ceil(boxW * 0.5) - 8);
        const bx = Math.round(clampedCx - boxW * 0.5);
        const by = Math.round(clamp(cy - boxH * 0.5, 8, WORLD_H - boxH - 8));

        ctx.save();
        ctx.globalAlpha = clamp(alpha, 0, 1);

        // Stepped notched dark pixel pill
        ctx.fillStyle = 'rgba(10, 15, 28, 0.90)';
        ctx.fillRect(bx + px, by, boxW - px * 2, boxH);
        ctx.fillRect(bx, by + px, boxW, boxH - px * 2);

        // Crisp 1-pixel notched colored border
        ctx.fillStyle = color;
        ctx.fillRect(bx + px, by, boxW - px * 2, px);
        ctx.fillRect(bx + px, by + boxH - px, boxW - px * 2, px);
        ctx.fillRect(bx, by + px, px, boxH - px * 2);
        ctx.fillRect(bx + boxW - px, by + px, px, boxH - px * 2);

        const tx0 = bx + padX;
        const ty0 = by + padY;
        for (let pass = 0; pass < 2; pass++) {
            const dx = pass === 0 ? px : 0;
            const dy = pass === 0 ? px : 0;
            ctx.fillStyle = pass === 0 ? '#020617' : color;
            for (let i = 0; i < upper.length; i++) {
                const glyph = PIXEL_FONT[upper[i]] || PIXEL_FONT[' '];
                const gx = tx0 + i * (charW + gap) * px + dx;
                for (let r = 0; r < charH; r++) {
                    const row = glyph[r];
                    for (let c = 0; c < charW; c++) {
                        if (row[c] === '1') ctx.fillRect(gx + c * px, ty0 + r * px + dy, px, px);
                    }
                }
            }
        }
        ctx.restore();
    }

    // ----- VIEWPORT & COORDINATE TRANSFORM -----
    let viewScale = 1;
    let viewOffsetX = 0;
    let viewOffsetY = 0;
    let dpr = 1;
    let cssW = 1200;
    let cssH = 740;

    function resize() {
        const rect = wrapper.getBoundingClientRect();
        cssW = Math.max(1, rect.width);
        cssH = Math.max(1, rect.height);
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.round(cssW * dpr);
        const targetH = Math.round(cssH * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
        }
        const padX = Math.max(10, cssW * 0.018);
        const padTop = cssW <= 780 ? 58 : 70;
        const padBottom = sandboxMode ? 126 : (cssW <= 780 ? 64 : 74);
        const availW = Math.max(200, cssW - padX * 2);
        const availH = Math.max(180, cssH - padTop - padBottom);
        viewScale = Math.min(availW / WORLD_W, availH / WORLD_H);
        viewOffsetX = (cssW - WORLD_W * viewScale) * 0.5;
        viewOffsetY = padTop + (availH - WORLD_H * viewScale) * 0.5;
    }

    function clientToWorld(clientX, clientY) {
        const rect = canvas.getBoundingClientRect();
        const sx = clientX - rect.left;
        const sy = clientY - rect.top;
        return {
            x: (sx - viewOffsetX) / viewScale,
            y: (sy - viewOffsetY) / viewScale
        };
    }

    // ----- INTERACTIVE ORBITALION COSMIC EVENTS (Rare, Special Moments) -----
    const cosmicEntities = [];
    const cosmicTrails = [];
    let nextCosmicEventTimer = 28 + Math.random() * 20; // First rare visitor after 28–48s
    let lastCosmicKind = '';

    function randRange(lo, hi) { return lo + Math.random() * (hi - lo); }
    function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

    function spawnCosmicUfo() {
        const dir = Math.random() < 0.5 ? 1 : -1;
        const y = randRange(75, WORLD_H - 95);
        cosmicEntities.push({
            kind: 'ufo',
            x: dir > 0 ? -70 : WORLD_W + 70,
            y, baseY: y,
            vx: dir * randRange(58, 90),
            vy: randRange(-6, 6),
            dir,
            bobAmp: randRange(7, 14),
            bobFreq: randRange(1.8, 2.8),
            phase: Math.random() * Math.PI * 2,
            state: 'cruise',
            warpTime: 0,
            trailTimer: 0,
            clickable: true,
            hitR: 46,
            px: 3
        });
    }

    function spawnCosmicMeteor() {
        const dir = Math.random() < 0.5 ? 1 : -1;
        const x = dir > 0 ? randRange(20, WORLD_W * 0.45) : randRange(WORLD_W * 0.55, WORLD_W - 20);
        const y = randRange(30, WORLD_H * 0.35);
        const ang = dir > 0 ? randRange(0.28, 0.65) : Math.PI - randRange(0.28, 0.65);
        const spd = randRange(235, 340);
        const palette = pick([
            { head: '#fef08a', tail: '#f97316' },
            { head: '#bae6fd', tail: '#38bdf8' },
            { head: '#f5d0fe', tail: '#a855f7' }
        ]);
        cosmicEntities.push({
            kind: 'meteor',
            x, y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            headColor: palette.head,
            tailColor: palette.tail,
            trailTimer: 0,
            clickable: true,
            hitR: 42,
            px: 3
        });
    }

    function spawnCosmicSatellite() {
        const dir = Math.random() < 0.5 ? 1 : -1;
        const y = randRange(80, WORLD_H - 90);
        cosmicEntities.push({
            kind: 'satellite',
            variant: Math.random() < 0.5 ? 'cubesat' : 'voyager',
            x: dir > 0 ? -70 : WORLD_W + 70,
            y, baseY: y,
            vx: dir * randRange(42, 68),
            vy: randRange(-8, 8),
            dir,
            phase: Math.random() * Math.PI * 2,
            pingAnim: 0,
            triggered: false,
            clickable: true,
            hitR: 44,
            px: 3
        });
    }

    function spawnCosmicComet() {
        const dir = Math.random() < 0.5 ? 1 : -1;
        const x = dir > 0 ? -90 : WORLD_W + 90;
        const y = randRange(80, WORLD_H * 0.65);
        cosmicEntities.push({
            kind: 'comet',
            x, y,
            vx: dir * randRange(72, 108),
            vy: randRange(-18, 22),
            dir,
            flareAnim: 0,
            trailTimer: 0,
            triggered: false,
            clickable: true,
            hitR: 48,
            px: 3
        });
    }

    function spawnCosmicOre() {
        const dir = Math.random() < 0.5 ? 1 : -1;
        cosmicEntities.push({
            kind: 'ore',
            x: dir > 0 ? -50 : WORLD_W + 50,
            y: randRange(75, WORLD_H - 85),
            vx: dir * randRange(45, 76),
            vy: randRange(-16, 16),
            dir,
            frame: Math.random() * 4,
            frameSpeed: randRange(2.4, 4.4),
            frameDir: Math.random() < 0.5 ? 1 : -1,
            palette: pick(EVENT_ORE_PALETTES),
            clickable: true,
            hitR: 38,
            px: 2
        });
    }

    function awardCosmicEvent(kind, x, y, points, labelText, color, rainbowRing) {
        progress.eventBonus = (progress.eventBonus || 0) + points;
        progress.eventsTriggered = (progress.eventsTriggered || 0) + 1;
        persistProgress();
        updateHud();
        sfxEvent(kind);

        spawnShockwave(x, y, color, 68, rainbowRing);
        if (rainbowRing) {
            spawnShockwave(x, y, '#facc15', 44, false);
        }
        spawnPixelBurst(x, y, color, 20, 150, true);
        spawnFloatLabel(x, y - 24, labelText, color);

        unlockAchievement('cosmic_spotter');
        if (progress.eventsTriggered >= 3) unlockAchievement('close_enc');
    }

    function triggerCosmicEntity(e, idx) {
        if (!e || !e.clickable) return false;
        e.clickable = false;

        if (e.kind === 'ufo') {
            e.state = 'warp';
            e.warpTime = 0;
            awardCosmicEvent('ufo', e.x, e.y, 100, 'UFO WARP! +100', '#5eead4', true);
            return true;
        }
        if (e.kind === 'meteor') {
            cosmicEntities.splice(idx, 1);
            awardCosmicEvent('meteor', e.x, e.y, 75, 'WISH CAUGHT! +75', '#fde047', false);
            return true;
        }
        if (e.kind === 'satellite') {
            e.triggered = true;
            e.pingAnim = 1;
            awardCosmicEvent('satellite', e.x, e.y, 50, 'PROBE PING! +50', '#38bdf8', false);
            return true;
        }
        if (e.kind === 'comet') {
            e.triggered = true;
            e.flareAnim = 1;
            e.vx *= 1.85;
            e.vy *= 1.85;
            awardCosmicEvent('comet', e.x, e.y, 100, 'COMET DUST! +100', '#67e8f9', false);
            return true;
        }
        if (e.kind === 'ore') {
            cosmicEntities.splice(idx, 1);
            awardCosmicEvent('ore', e.x, e.y, 50, 'ORE SHARD! +50', '#fbbf24', false);
            return true;
        }
        return false;
    }

    function findCosmicEventAt(wx, wy) {
        for (let i = cosmicEntities.length - 1; i >= 0; i--) {
            const e = cosmicEntities[i];
            if (!e.clickable) continue;
            if (Math.hypot(wx - e.x, wy - e.y) <= e.hitR) return i;
        }
        return -1;
    }

    function updateCosmicEvents(dtSec, nowSec) {
        // Strict cap: at most 1 rare cosmic event on screen at a time, with long quiet stretches between visits
        if (cosmicEntities.length === 0) {
            nextCosmicEventTimer -= dtSec;
            if (nextCosmicEventTimer <= 0) {
                if (Math.random() < 0.72) {
                    const weightedPool = ['meteor', 'meteor', 'satellite', 'satellite', 'ore', 'comet', 'ufo']
                        .filter((k) => k !== lastCosmicKind);
                    const chosen = pick(weightedPool);
                    lastCosmicKind = chosen;
                    if (chosen === 'ufo') spawnCosmicUfo();
                    else if (chosen === 'meteor') spawnCosmicMeteor();
                    else if (chosen === 'satellite') spawnCosmicSatellite();
                    else if (chosen === 'comet') spawnCosmicComet();
                    else spawnCosmicOre();
                }
                nextCosmicEventTimer = randRange(36, 62);
            }
        }

        for (let i = cosmicEntities.length - 1; i >= 0; i--) {
            const e = cosmicEntities[i];
            if (e.kind === 'ufo') {
                if (e.state === 'warp') {
                    e.warpTime += dtSec;
                    e.x += e.dir * (640 + e.warpTime * 1500) * dtSec;
                    e.y += Math.sin(e.warpTime * 22) * 28 * dtSec;
                    e.trailTimer -= dtSec;
                    if (e.trailTimer <= 0) {
                        e.trailTimer = 0.02;
                        cosmicTrails.push({ x: e.x - e.dir * 14, y: e.y + randRange(-6, 6), px: 3, life: 1, decay: 2.2, color: pick(UFO_RIM_COLORS) });
                    }
                } else {
                    e.x += e.vx * dtSec;
                    e.baseY += e.vy * dtSec;
                    e.y = e.baseY + Math.sin(nowSec * e.bobFreq + e.phase) * e.bobAmp;
                    e.trailTimer -= dtSec;
                    if (e.trailTimer <= 0) {
                        e.trailTimer = 0.08;
                        cosmicTrails.push({ x: e.x - e.dir * 22, y: e.y + randRange(-3, 3), px: 3, life: 0.72, decay: 1.5, color: '#5eead4' });
                    }
                    // Fun probe flyby surprise! If flying probe zips near UFO, UFO honks & hyper-warps!
                    if (phase === 'flying' && probe && e.clickable && Math.hypot(probe.x - e.x, probe.y - e.y) < 42) {
                        triggerCosmicEntity(e, i);
                    }
                }
            } else if (e.kind === 'meteor') {
                e.x += e.vx * dtSec;
                e.y += e.vy * dtSec;
                e.trailTimer -= dtSec;
                if (e.trailTimer <= 0) {
                    e.trailTimer = 0.03;
                    cosmicTrails.push({ x: e.x + randRange(-3, 3), y: e.y + randRange(-3, 3), px: 2, life: 0.85, decay: 2.5, color: Math.random() < 0.45 ? '#ffffff' : e.headColor });
                }
            } else if (e.kind === 'satellite') {
                e.x += e.vx * dtSec;
                e.baseY += e.vy * dtSec;
                e.y = e.baseY + Math.sin(nowSec * 1.5 + e.phase) * 4;
                if (e.pingAnim > 0) e.pingAnim = Math.max(0, e.pingAnim - dtSec * 0.8);
            } else if (e.kind === 'comet') {
                e.x += e.vx * dtSec;
                e.y += e.vy * dtSec;
                if (e.flareAnim > 0) e.flareAnim = Math.max(0, e.flareAnim - dtSec * 1.1);
                e.trailTimer -= dtSec;
                if (e.trailTimer <= 0) {
                    e.trailTimer = 0.04;
                    cosmicTrails.push({ x: e.x + randRange(-5, 5), y: e.y + randRange(-5, 5), px: 2, life: 0.9, decay: 1.4, color: Math.random() < 0.5 ? '#cffafe' : '#67e8f9' });
                }
            } else if (e.kind === 'ore') {
                e.x += e.vx * dtSec;
                e.y += e.vy * dtSec;
                e.frame += e.frameSpeed * e.frameDir * dtSec;
            }

            if (e.x < -160 || e.x > WORLD_W + 160 || e.y < -140 || e.y > WORLD_H + 140) {
                cosmicEntities.splice(i, 1);
            }
        }

        for (let i = cosmicTrails.length - 1; i >= 0; i--) {
            cosmicTrails[i].life -= cosmicTrails[i].decay * dtSec;
            if (cosmicTrails[i].life <= 0) cosmicTrails.splice(i, 1);
        }
        if (cosmicTrails.length > 110) cosmicTrails.splice(0, cosmicTrails.length - 110);
    }

    function drawCosmicEvents(nowSec) {
        ctx.save();
        // Trails
        for (const tr of cosmicTrails) {
            ctx.globalAlpha = clamp(tr.life * 0.85, 0, 1);
            ctx.fillStyle = tr.color;
            ctx.fillRect(snap(tr.x, tr.px), snap(tr.y, tr.px), tr.px, tr.px);
        }
        ctx.globalAlpha = 1;

        for (const e of cosmicEntities) {
            const px = e.px;
            const ix = snap(e.x, px);
            const iy = snap(e.y, px);

            if (e.kind === 'ufo') {
                if (e.state === 'warp') {
                    const stretch = Math.round(px * (10 + e.warpTime * 55));
                    const tailStart = e.dir === 1 ? ix - stretch : ix;
                    ctx.globalAlpha = 0.92;
                    ctx.fillStyle = '#5eead4';
                    ctx.fillRect(tailStart, iy - px * 2, stretch, px * 4);
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(tailStart + (e.dir === 1 ? Math.round(stretch * 0.3) : 0), iy - px, Math.round(stretch * 0.7), px * 2);
                    ctx.fillStyle = '#c084fc';
                    ctx.fillRect(tailStart, iy - px * 3, Math.round(stretch * 0.55), px);
                    ctx.fillStyle = '#fde047';
                    ctx.fillRect(tailStart, iy + px * 2, Math.round(stretch * 0.55), px);
                } else {
                    const beamPulse = 0.55 + 0.45 * Math.sin(nowSec * 5.2 + e.phase);
                    if (beamPulse > 0.25) {
                        const beamTop = iy + px * 5;
                        for (let r = 0; r < 8; r++) {
                            const rowW = (3 + r) * 2 * px;
                            const rowY = beamTop + r * px * 2;
                            ctx.globalAlpha = (1 - r / 8) * 0.32 * beamPulse;
                            ctx.fillStyle = r % 2 === 0 ? '#5eead4' : '#67e8f9';
                            const offset = ((Math.floor(nowSec * 10) + r) % 2) * px;
                            for (let bx = -rowW * 0.5 + offset; bx < rowW * 0.5; bx += px * 2) {
                                ctx.fillRect(snap(ix + bx, px), rowY, px, px);
                            }
                        }
                    }
                }
                const shift = Math.floor(nowSec * 7.5);
                const pal = {
                    w: '#ffffff', g: '#67e8f9', c: '#06b6d4', e: '#134e4a',
                    s: '#f1f5f9', m: '#94a3b8', d: '#334155',
                    b: (Math.floor(nowSec * 12) % 2 === 0) ? '#5eead4' : '#38bdf8',
                    '1': UFO_RIM_COLORS[(shift + 0) % 5], '2': UFO_RIM_COLORS[(shift + 1) % 5],
                    '3': UFO_RIM_COLORS[(shift + 2) % 5], '4': UFO_RIM_COLORS[(shift + 3) % 5],
                    '5': UFO_RIM_COLORS[(shift + 4) % 5]
                };
                ctx.globalAlpha = 1;
                drawPixelMap(UFO_SPRITE, pal, ix, iy, px, false);
            } else if (e.kind === 'meteor') {
                const spd = Math.hypot(e.vx, e.vy) || 1;
                const ux = -e.vx / spd, uy = -e.vy / spd;
                for (let s = 14; s >= 1; s--) {
                    const tx = snap(e.x + ux * s * px * 2.0, px);
                    const ty = snap(e.y + uy * s * px * 2.0, px);
                    const w = s <= 4 ? px * 2 : px;
                    ctx.globalAlpha = clamp((1 - s / 14) * 0.9, 0.08, 0.92);
                    ctx.fillStyle = s <= 3 ? '#ffffff' : (s <= 8 ? e.headColor : e.tailColor);
                    ctx.fillRect(tx, ty, w, w);
                }
                ctx.globalAlpha = 1;
                drawPixelCrossStar(e.x, e.y, 2, px, e.headColor, '#ffffff');
            } else if (e.kind === 'satellite') {
                const blink = Math.floor(nowSec * (e.pingAnim > 0.05 ? 14 : 3.2) + e.phase) % 2 === 0;
                const led = e.triggered ? (blink ? '#34d399' : '#67e8f9') : (blink ? '#ef4444' : '#38bdf8');
                ctx.globalAlpha = 1;
                if (e.variant === 'voyager') {
                    drawPixelMap(VOYAGER_SPRITE, { w: '#f8fafc', s: '#cbd5e1', d: '#64748b', g: '#fde047', y: '#f59e0b', o: '#b45309', a: '#94a3b8', L: led, r: blink ? '#38bdf8' : '#f43f5e' }, ix, iy, px, e.dir < 0);
                } else {
                    drawPixelMap(CUBESAT_SPRITE, { p: '#1e3a8a', b: '#2563eb', l: '#93c5fd', g: '#fde047', y: '#f59e0b', o: '#92400e', a: '#cbd5e1', L: led }, ix, iy, px, e.dir < 0);
                }
            } else if (e.kind === 'comet') {
                const spd = Math.hypot(e.vx, e.vy) || 1;
                const ux = -e.vx / spd, uy = -e.vy / spd;
                const nx = -uy, ny = ux;
                for (let s = 18; s >= 1; s--) {
                    const t = s / 18;
                    const curve = t * t * px * 5 * (e.dir > 0 ? -1 : 1);
                    const bx = e.x + ux * s * px * 2.2 + nx * curve;
                    const by = e.y + uy * s * px * 2.2 + ny * curve;
                    const spread = Math.round(1 + t * 3);
                    ctx.globalAlpha = (1 - t) * 0.48;
                    ctx.fillStyle = s < 8 ? '#bae6fd' : '#e0f2fe';
                    for (let k = -spread; k <= spread; k++) {
                        if (((s + k) & 1) === 0) {
                            ctx.fillRect(snap(bx + nx * k * px, px), snap(by + ny * k * px, px), px, px);
                        }
                    }
                }
                ctx.globalAlpha = 1;
                pCircle(ix, iy, px * 2.4, px, '#67e8f9');
                drawPixelCrossStar(ix, iy, 2, px, '#e0f2fe', '#ffffff');
            } else if (e.kind === 'ore') {
                const fi = ((Math.floor(e.frame) % 4) + 4) % 4;
                ctx.globalAlpha = 0.92;
                drawPixelMap(ASTEROID_FRAMES[fi], e.palette, ix, iy, px, e.dir < 0);
                if (Math.sin(nowSec * 6 + e.x * 0.04) > 0.65) {
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(ix, iy - px, px, px);
                }
            }
        }
        ctx.restore();
    }

    // ----- GAME STATE -----
    let sandboxMode = false;
    let sandboxTool = 'aim';
    let sandboxPresetIdx = 0;
    let sandboxLevel = cloneLevel(SANDBOX_PRESETS[0]);
    let sandboxDraggingItem = null;

    let currentHoleIdx = Math.min(LEVELS.length - 1, Math.max(0, Number(progress.lastHole) || 0));
    let activeLevel = null;

    let phase = 'aim'; // 'aim' | 'flying' | 'crashed' | 'won'
    let fastForward = false;
    let strokeCount = 1;
    let aimAngle = -Math.PI * 0.25;
    let aimSpeed = 240;
    let lastShot = null;
    let showHint = false;

    let probe = null;
    let flightTime = 0;
    let wormCooldown = 0;
    let usedWormholeThisShot = false;
    let collectedStars = [];
    let objState = {
        orbitSwept: 0,
        prevOrbitAng: 0,
        orbitRevsAnnounced: 0,
        minOrbitDist: Infinity,
        maxOrbitDist: 0,
        beaconsGot: [],
        nextCp: 0,
        oberthUnlocked: false,
        moonSwept: 0,
        prevMoonAng: 0,
        moonRounded: false,
        dockSpeed: 0
    };

    function resetObjState(lvl) {
        const obj = lvl && lvl.objective ? lvl.objective : null;
        const startX = lvl ? lvl.start.x : 0;
        const startY = lvl ? lvl.start.y : 0;
        let prevOrbitAng = 0;
        if (obj && obj.type === 'orbit' && lvl.bodies[obj.targetBody]) {
            const tb = lvl.bodies[obj.targetBody];
            prevOrbitAng = Math.atan2(startY - tb.y, startX - tb.x);
        }
        let prevMoonAng = 0;
        if (obj && obj.type === 'figure8' && lvl.bodies[1]) {
            prevMoonAng = Math.atan2(startY - lvl.bodies[1].y, startX - lvl.bodies[1].x);
        }
        objState = {
            orbitSwept: 0,
            prevOrbitAng,
            orbitRevsAnnounced: 0,
            minOrbitDist: Infinity,
            maxOrbitDist: 0,
            beaconsGot: (lvl && lvl.beacons ? lvl.beacons : []).map(() => false),
            nextCp: 0,
            oberthUnlocked: false,
            moonSwept: 0,
            prevMoonAng,
            moonRounded: false,
            dockSpeed: 0
        };
    }
    let currentTrail = [];
    let ghostTrails = [];
    let particles = [];
    let shockwaves = [];
    let floatLabels = [];
    let screenShake = 0;

    let peakSpeed = 0;
    let peakG = 0;
    let totalTurnRad = 0;
    let prevVelAng = 0;
    let slingshotCooldown = 0;
    let aerobrakeNotified = false;
    let crashTimer = 0;
    let winTimer = 0;

    const drag = {
        active: false,
        pointerId: null,
        startWorldX: 0,
        startWorldY: 0,
        curWorldX: 0,
        curWorldY: 0,
        moved: false
    };

    let previewCache = { key: '', points: [], crashAt: null, nearGate: false };

    // Orbitalion 3-tier pixel starfield + nebula clusters
    const bgStars = Array.from({ length: 220 }, (_, i) => {
        const tier = i < 130 ? 0 : (i < 192 ? 1 : 2);
        return {
            nx: Math.random(),
            ny: Math.random(),
            tier,
            phase: Math.random() * Math.PI * 2,
            twSpeed: 1.4 + Math.random() * 2.2,
            color: i % 11 === 0 ? '#bae6fd'
                : (i % 7 === 0 ? '#fef08a'
                : (i % 15 === 0 ? '#e9d5ff'
                : (i % 19 === 0 ? '#67e8f9' : '#f8fafc')))
        };
    });

    const nebulaClusters = [
        { x: 0.20, y: 0.26, r: 0.22, color: [168, 85, 247], alpha: 0.20 },
        { x: 0.74, y: 0.34, r: 0.20, color: [56, 189, 248],  alpha: 0.16 },
        { x: 0.48, y: 0.76, r: 0.22, color: [249, 115, 22],  alpha: 0.13 },
        { x: 0.82, y: 0.76, r: 0.18, color: [99, 102, 241],  alpha: 0.15 }
    ];

    function cloneLevel(src) { return JSON.parse(JSON.stringify(src)); }
    function getCurrentLevel() { return sandboxMode ? sandboxLevel : activeLevel; }

    // ----- RK4 N-BODY PHYSICS ENGINE -----
    function getBodyPos(b, t) {
        if (!b.orbit) return { x: b.x, y: b.y };
        const ang = b.orbit.phase + b.orbit.speed * t;
        return {
            x: b.orbit.cx + Math.cos(ang) * b.orbit.radius,
            y: b.orbit.cy + Math.sin(ang) * b.orbit.radius
        };
    }

    function computeAccel(lvl, x, y, vx, vy, t) {
        let ax = 0, ay = 0, gravAx = 0, gravAy = 0, inNebula = false;
        for (let i = 0; i < lvl.bodies.length; i++) {
            const b = lvl.bodies[i];
            const pos = getBodyPos(b, t);
            const dx = pos.x - x;
            const dy = pos.y - y;
            const d2 = dx * dx + dy * dy;
            const minR = Math.max(8, b.r * 0.5);
            const effD2 = d2 < minR * minR ? minR * minR : d2;
            const invD3 = 1 / (effD2 * Math.sqrt(effD2));
            const sign = b.type === 'repulsor' ? -1 : 1;
            const f = sign * b.mu * invD3;
            const fx = dx * f, fy = dy * f;
            ax += fx; ay += fy;
            gravAx += fx; gravAy += fy;
        }
        if (lvl.nebulas && lvl.nebulas.length) {
            for (let i = 0; i < lvl.nebulas.length; i++) {
                const n = lvl.nebulas[i];
                const dx = x - n.x, dy = y - n.y;
                const d2 = dx * dx + dy * dy;
                if (d2 < n.r * n.r) {
                    inNebula = true;
                    const dragK = n.drag * (1 - d2 / (n.r * n.r));
                    ax -= vx * dragK;
                    ay -= vy * dragK;
                }
            }
        }
        return { ax, ay, gravMag: Math.hypot(gravAx, gravAy), inNebula };
    }

    function rk4Integrate(lvl, s, t, dt) {
        const k1 = computeAccel(lvl, s.x, s.y, s.vx, s.vy, t);
        const k1x = s.vx, k1y = s.vy;

        const x2 = s.x + k1x * dt * 0.5, y2 = s.y + k1y * dt * 0.5;
        const vx2 = s.vx + k1.ax * dt * 0.5, vy2 = s.vy + k1.ay * dt * 0.5;
        const k2 = computeAccel(lvl, x2, y2, vx2, vy2, t + dt * 0.5);

        const x3 = s.x + vx2 * dt * 0.5, y3 = s.y + vy2 * dt * 0.5;
        const vx3 = s.vx + k2.ax * dt * 0.5, vy3 = s.vy + k2.ay * dt * 0.5;
        const k3 = computeAccel(lvl, x3, y3, vx3, vy3, t + dt * 0.5);

        const x4 = s.x + vx3 * dt, y4 = s.y + vy3 * dt;
        const vx4 = s.vx + k3.ax * dt, vy4 = s.vy + k3.ay * dt;
        const k4 = computeAccel(lvl, x4, y4, vx4, vy4, t + dt);

        s.x += (dt / 6) * (k1x + 2 * vx2 + 2 * vx3 + vx4);
        s.y += (dt / 6) * (k1y + 2 * vy2 + 2 * vy3 + vy4);
        s.vx += (dt / 6) * (k1.ax + 2 * k2.ax + 2 * k3.ax + k4.ax);
        s.vy += (dt / 6) * (k1.ay + 2 * k2.ay + 2 * k3.ay + k4.ay);
        return k1;
    }

    function computeTrajectoryPreview() {
        const lvl = getCurrentLevel();
        if (!lvl) return previewCache;
        const gx = lvl.gate ? lvl.gate.x : -1;
        const gy = lvl.gate ? lvl.gate.y : -1;
        const key = `${sandboxMode ? 'sb' : lvl.id}:${aimAngle.toFixed(4)}:${aimSpeed.toFixed(2)}:${lvl.bodies.length}:${lvl.start.x}:${lvl.start.y}:${gx}:${gy}`;
        if (previewCache.key === key && !sandboxMode) return previewCache;

        const previewDuration = sandboxMode ? 3.2 : (lvl.sector === 3 ? 2.15 : (lvl.sector === 4 ? 2.75 : (lvl.sector === 2 ? 2.45 : 2.75)));
        const steps = Math.floor(previewDuration / DT);
        const s = { x: lvl.start.x, y: lvl.start.y, vx: Math.cos(aimAngle) * aimSpeed, vy: Math.sin(aimAngle) * aimSpeed };
        let t = 0, wCool = 0;
        const points = [];
        let crashAt = null, nearGate = false;

        for (let step = 0; step < steps; step++) {
            rk4Integrate(lvl, s, t, DT);
            t += DT;
            if (wCool > 0) wCool -= DT;

            if (step % 6 === 0) {
                points.push({ x: s.x, y: s.y, speed: Math.hypot(s.vx, s.vy), alpha: Math.max(0.08, 1 - step / steps) });
            }

            if (lvl.gate && Math.hypot(s.x - lvl.gate.x, s.y - lvl.gate.y) <= GATE_R + PROBE_R) {
                nearGate = true;
                points.push({ x: s.x, y: s.y, speed: Math.hypot(s.vx, s.vy), alpha: 0.95 });
                if (!lvl.objective || lvl.objective.type !== 'figure8') break;
            }

            if (lvl.wormholes && wCool <= 0) {
                for (const wh of lvl.wormholes) {
                    const hitR = wh.r + PROBE_R;
                    if (Math.hypot(s.x - wh.ax, s.y - wh.ay) <= hitR) {
                        const vm = Math.hypot(s.vx, s.vy) || 1;
                        s.x = wh.bx + (s.vx / vm) * (hitR + 4);
                        s.y = wh.by + (s.vy / vm) * (hitR + 4);
                        wCool = 0.35;
                        points.push({ x: s.x, y: s.y, speed: vm, alpha: 0.85, jump: true });
                        break;
                    } else if (Math.hypot(s.x - wh.bx, s.y - wh.by) <= hitR) {
                        const vm = Math.hypot(s.vx, s.vy) || 1;
                        s.x = wh.ax + (s.vx / vm) * (hitR + 4);
                        s.y = wh.ay + (s.vy / vm) * (hitR + 4);
                        wCool = 0.35;
                        points.push({ x: s.x, y: s.y, speed: vm, alpha: 0.85, jump: true });
                        break;
                    }
                }
            }

            let hit = false;
            for (const b of lvl.bodies) {
                const pos = getBodyPos(b, t);
                if (Math.hypot(s.x - pos.x, s.y - pos.y) <= b.r + PROBE_R) {
                    crashAt = { x: s.x, y: s.y };
                    hit = true; break;
                }
            }
            if (hit) break;
            if (lvl.asteroids) {
                for (const a of lvl.asteroids) {
                    if (Math.hypot(s.x - a.x, s.y - a.y) <= a.r + PROBE_R) {
                        crashAt = { x: s.x, y: s.y };
                        hit = true; break;
                    }
                }
            }
            if (hit) break;
            if (s.x < -OOB_MARGIN || s.x > WORLD_W + OOB_MARGIN || s.y < -OOB_MARGIN || s.y > WORLD_H + OOB_MARGIN) break;
        }
        previewCache = { key, points, crashAt, nearGate };
        return previewCache;
    }

    // ----- LEVEL LOADING & FLIGHT CONTROL -----
    let bannerTimer = 0;
    function showCallout(text, ms) {
        if (!holeBanner) return;
        holeBanner.innerHTML = `<i class="fa-solid fa-satellite-dish" style="color:#f97316;"></i> <span>${text}</span>`;
        holeBanner.classList.add('visible');
        clearTimeout(bannerTimer);
        bannerTimer = setTimeout(() => holeBanner.classList.remove('visible'), ms || 5200);
    }

    function loadHole(index, keepGhosts) {
        sandboxMode = false;
        sandboxBar.classList.remove('show');
        sandboxToggleBtn.classList.remove('is-active');
        currentHoleIdx = ((index % LEVELS.length) + LEVELS.length) % LEVELS.length;
        activeLevel = cloneLevel(LEVELS[currentHoleIdx]);
        progress.lastHole = currentHoleIdx;
        persistProgress();

        phase = 'aim';
        fastForward = false;
        strokeCount = 1;
        showHint = false;
        hintBtn.classList.remove('is-active');
        probe = null;
        flightTime = 0;
        wormCooldown = 0;
        usedWormholeThisShot = false;
        collectedStars = (activeLevel.stars || []).map(() => false);
        resetObjState(activeLevel);
        currentTrail = [];
        if (!keepGhosts) {
            ghostTrails = [];
            lastShot = null;
        }
        particles = [];
        shockwaves = [];
        floatLabels = [];

        if (activeLevel.objective && activeLevel.objective.type === 'orbit') {
            aimAngle = 0.12;
            aimSpeed = 240;
        } else if (activeLevel.beacons && activeLevel.beacons.length) {
            aimAngle = Math.atan2(activeLevel.beacons[0].y - activeLevel.start.y, activeLevel.beacons[0].x - activeLevel.start.x);
            aimSpeed = 220;
        } else if (activeLevel.checkpoints && activeLevel.checkpoints.length) {
            aimAngle = Math.atan2(activeLevel.checkpoints[0].y - activeLevel.start.y, activeLevel.checkpoints[0].x - activeLevel.start.x) - 0.18;
            aimSpeed = 190;
        } else if (activeLevel.gate) {
            const dx = activeLevel.gate.x - activeLevel.start.x;
            const dy = activeLevel.gate.y - activeLevel.start.y;
            aimAngle = Math.atan2(dy, dx) - 0.55;
            aimSpeed = 240;
        } else {
            aimAngle = -0.35;
            aimSpeed = 240;
        }

        previewCache.key = '';
        winOverlay.classList.remove('active');
        resize();
        updateHud();
        showCallout(`HOLE ${activeLevel.id}: ${activeLevel.name.toUpperCase()} — ${activeLevel.tip}`, 5800);
    }

    function enterSandbox() {
        sandboxMode = true;
        sandboxBar.classList.add('show');
        sandboxToggleBtn.classList.add('is-active');
        phase = 'aim';
        fastForward = false;
        strokeCount = 1;
        showHint = false;
        probe = null;
        flightTime = 0;
        collectedStars = [];
        currentTrail = [];
        ghostTrails = [];
        lastShot = null;
        particles = [];
        shockwaves = [];
        floatLabels = [];
        previewCache.key = '';
        winOverlay.classList.remove('active');
        mapOverlay.classList.remove('active');
        resize();
        updateHud();
        showCallout('SANDBOX LAB — Place pixel planets, black holes & magnetars, then aim & fire!', 5200);
    }

    function prepareNextShot(incrementStroke) {
        if (currentTrail.length > 6) {
            ghostTrails.push(currentTrail.slice());
            if (ghostTrails.length > 3) ghostTrails.shift();
        }
        phase = 'aim';
        fastForward = false;
        if (incrementStroke && !sandboxMode) strokeCount++;
        probe = null;
        flightTime = 0;
        wormCooldown = 0;
        usedWormholeThisShot = false;
        const lvl = getCurrentLevel();
        collectedStars = (lvl.stars || []).map(() => false);
        resetObjState(lvl);
        currentTrail = [];
        previewCache.key = '';
        updateHud();
    }

    function launchProbe() {
        if (phase !== 'aim') return;
        const lvl = getCurrentLevel();
        lastShot = { ang: aimAngle, spd: aimSpeed };
        phase = 'flying';
        fastForward = false;
        flightTime = 0;
        wormCooldown = 0;
        usedWormholeThisShot = false;
        peakSpeed = aimSpeed;
        peakG = 0;
        totalTurnRad = 0;
        prevVelAng = aimAngle;
        slingshotCooldown = 0;
        aerobrakeNotified = false;
        collectedStars = (lvl.stars || []).map(() => false);
        resetObjState(lvl);
        currentTrail = [{ x: lvl.start.x, y: lvl.start.y, speed: aimSpeed, g: 0 }];

        probe = {
            x: lvl.start.x,
            y: lvl.start.y,
            vx: Math.cos(aimAngle) * aimSpeed,
            vy: Math.sin(aimAngle) * aimSpeed
        };

        spawnPixelBurst(lvl.start.x, lvl.start.y, '#f97316', 16, 125, false, aimAngle + Math.PI, 0.9);
        spawnShockwave(lvl.start.x, lvl.start.y, '#38bdf8', 42, false);
        sfxLaunch();
        updateHud();
    }

    // ----- PIXEL PARTICLE, RING & LABEL SPAWNERS -----
    function spawnPixelBurst(x, y, color, count, speedScale, includeStars, dirAng, spread) {
        const palette = [color, '#fef08a', '#ffffff', '#38bdf8'];
        for (let i = 0; i < count; i++) {
            const ang = dirAng !== undefined
                ? dirAng + (Math.random() - 0.5) * (spread || Math.PI * 2)
                : Math.random() * Math.PI * 2;
            const spd = (0.35 + Math.random() * 0.85) * (speedScale || 140);
            particles.push({
                x, y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                sz: i % 3 === 0 ? P * 2 : P,
                star: Boolean(includeStars && i % 4 === 0),
                life: 0.45 + Math.random() * 0.45,
                maxLife: 0.9,
                color: palette[i % palette.length]
            });
        }
        if (particles.length > 220) particles.splice(0, particles.length - 220);
    }

    function spawnShockwave(x, y, color, maxR, rainbow) {
        shockwaves.push({ x, y, r: 8, maxR: maxR || 70, alpha: 0.96, color: color || '#38bdf8', rainbow: Boolean(rainbow), phase: 0 });
    }

    function spawnFloatLabel(x, y, text, color) {
        floatLabels.push({ x, y, text, color: color || '#facc15', life: 1.35, maxLife: 1.35 });
    }

    // ----- GOLF SCORING & WIN -----
    function getGolfTerm(strokes, par) {
        if (strokes === 1) return { label: 'HOLE IN ONE!', bonus: 600, color: '#facc15' };
        const diff = strokes - par;
        if (diff <= -2) return { label: 'EAGLE!', bonus: 450, color: '#38bdf8' };
        if (diff === -1) return { label: 'BIRDIE!', bonus: 300, color: '#34d399' };
        if (diff === 0) return { label: 'PAR', bonus: 200, color: '#f8fafc' };
        if (diff === 1) return { label: 'BOGEY (+1)', bonus: 100, color: '#f97316' };
        return { label: `CLEARED (+${diff})`, bonus: 50, color: '#94a3b8' };
    }

    function handleWin(winX, winY) {
        phase = 'won';
        winTimer = 0.78;
        const lvl = getCurrentLevel();
        const cx = winX !== undefined ? winX : (lvl.gate ? lvl.gate.x : (probe ? probe.x : WORLD_W * 0.5));
        const cy = winY !== undefined ? winY : (lvl.gate ? lvl.gate.y : (probe ? probe.y : WORLD_H * 0.5));

        spawnPixelBurst(cx, cy, '#38bdf8', 26, 210, true);
        spawnPixelBurst(cx, cy, '#facc15', 22, 165, true);
        spawnShockwave(cx, cy, '#38bdf8', 112, true);
        spawnShockwave(cx, cy, '#facc15', 74, false);
        sfxWin();

        if (sandboxMode) {
            spawnFloatLabel(cx, cy - 34, 'WARP GATE HIT!', '#38bdf8');
            return;
        }

        const obj = lvl.objective || null;
        const starsGot = collectedStars.filter(Boolean).length;
        const golf = getGolfTerm(strokeCount, lvl.par);
        const turnDeg = Math.round(totalTurnRad * 180 / Math.PI);
        const styleBonus = Math.min(300, Math.round(turnDeg * 1.1));

        // Mission-specific orbital mastery bonuses & titles!
        let missionBonus = 0;
        let missionTitle = 'Warp Gate Reached';
        if (obj) {
            if (obj.type === 'orbit') {
                const ecc = (objState.maxOrbitDist + objState.minOrbitDist) > 0
                    ? (objState.maxOrbitDist - objState.minOrbitDist) / (objState.maxOrbitDist + objState.minOrbitDist)
                    : 0.5;
                missionBonus = ecc < 0.15 ? 350 : (ecc < 0.35 ? 220 : 120);
                missionTitle = ecc < 0.15 ? 'Perfect Circular Orbit!' : 'Stable Orbit Locked!';
                spawnFloatLabel(cx, cy - 28, ecc < 0.15 ? 'PERFECT ORBIT!' : 'ORBIT LOCKED!', '#facc15');
                unlockAchievement('orbit_master');
            } else if (obj.type === 'collectAll') {
                missionBonus = 250;
                missionTitle = 'All Beacons Synced!';
                spawnFloatLabel(cx, cy - 28, 'SWEEP COMPLETE!', '#34d399');
            } else if (obj.type === 'slingshotEscape') {
                missionBonus = Math.min(400, 180 + Math.round(Math.max(0, peakSpeed - obj.minSpeed) * 1.4));
                missionTitle = 'Hyper-Escape Achieved!';
                spawnFloatLabel(cx, cy - 28, `${Math.round(peakSpeed)} KM/S BOOST!`, '#f97316');
            } else if (obj.type === 'checkpoints') {
                missionBonus = 250;
                missionTitle = 'Flyby Circuit Complete!';
                spawnFloatLabel(cx, cy - 28, 'CIRCUIT CLEARED!', '#38bdf8');
            } else if (obj.type === 'figure8') {
                missionBonus = 320;
                missionTitle = 'Apollo Splashdown Home!';
                spawnFloatLabel(cx, cy - 28, 'WELCOME HOME!', '#34d399');
                unlockAchievement('apollo_return');
            } else if (obj.type === 'dock') {
                missionBonus = objState.dockSpeed < 165 ? 380 : 260;
                missionTitle = 'Orbital Station Docked!';
                spawnFloatLabel(cx, cy - 28, `SOFT DOCK ${Math.round(objState.dockSpeed)} KM/S!`, '#34d399');
            }
        }

        const holeScore = 500 + golf.bonus + starsGot * 150 + styleBonus + missionBonus;

        const key = String(lvl.id);
        const prev = progress.holes[key] || { cleared: false, bestStrokes: 999, bestStars: 0, bestScore: 0 };
        progress.holes[key] = {
            cleared: true,
            bestStrokes: Math.min(prev.bestStrokes || 999, strokeCount),
            bestStars: Math.max(prev.bestStars || 0, starsGot),
            bestScore: Math.max(prev.bestScore || 0, holeScore)
        };
        persistProgress();
        updateHud();

        // Check Mission Achievements!
        unlockAchievement('first_orbit');
        if (strokeCount === 1) unlockAchievement('ace_pilot');
        if (starsGot === 3) unlockAchievement('star_hunter');
        if ((peakG / 140) >= 4.0) unlockAchievement('slingshot_4g');
        if (lvl.bodies.some((b) => b.type === 'blackhole')) unlockAchievement('event_horizon');
        if (lvl.bodies.some((b) => b.type === 'repulsor')) unlockAchievement('magnetar_bank');
        if (usedWormholeThisShot) unlockAchievement('quantum_jump');
        if (computeTourTotals().cleared >= LEVELS.length) unlockAchievement('grand_champ');

        const sec = SECTORS[lvl.sector - 1] || SECTORS[0];
        winGolfBadge.textContent = golf.label;
        winGolfBadge.style.color = golf.color;
        winGolfBadge.style.borderColor = golf.color;
        winTitle.textContent = lvl.id === LEVELS.length ? 'Galactic Tour Complete!' : missionTitle;
        winSub.textContent = `Sector ${sec.roman} · Mission ${lvl.id} — ${lvl.name}`;
        winStars.innerHTML = [0, 1, 2].map((i) =>
            `<i class="fa-solid fa-star ${i < starsGot ? 'star-lit' : 'star-dim'}" style="animation-delay:${i * 0.12}s"></i>`
        ).join('');
        winStrokes.textContent = `${strokeCount} / Par ${lvl.par}`;
        winHoleScore.textContent = `+${holeScore.toLocaleString()}`;
        winPeakSpeed.textContent = `${Math.round(peakSpeed)} km/s`;
        winPeakG.textContent = `${(peakG / 140).toFixed(1)} G`;
        winCurve.textContent = `${turnDeg}°`;
        winTime.textContent = `${flightTime.toFixed(2)} s`;
        nextHoleBtn.textContent = lvl.id === LEVELS.length ? 'Play Mission 1 ↻' : 'Next Mission →';
    }

    function handleCrash(x, y, label) {
        phase = 'crashed';
        crashTimer = 0.72;
        screenShake = 8;
        spawnPixelBurst(x, y, '#f97316', 24, 175, false);
        spawnPixelBurst(x, y, '#fef08a', 12, 110, true);
        spawnShockwave(x, y, '#fb7185', 62, false);
        spawnFloatLabel(x, y - 18, label || 'IMPACT!', '#fb7185');
        sfxCrash();
    }

    // ----- SIMULATION STEP -----
    function stepPhysics() {
        const lvl = getCurrentLevel();
        if (!lvl || phase !== 'flying' || !probe) return;

        const substeps = fastForward ? 4 : 2;
        for (let i = 0; i < substeps; i++) {
            const info = rk4Integrate(lvl, probe, flightTime, DT);
            flightTime += DT;
            if (wormCooldown > 0) wormCooldown -= DT;
            if (slingshotCooldown > 0) slingshotCooldown -= DT;

            const spd = Math.hypot(probe.vx, probe.vy);
            if (spd > peakSpeed) peakSpeed = spd;
            if (info.gravMag > peakG) peakG = info.gravMag;

            const curAng = Math.atan2(probe.vy, probe.vx);
            let dAng = curAng - prevVelAng;
            while (dAng > Math.PI) dAng -= 2 * Math.PI;
            while (dAng < -Math.PI) dAng += 2 * Math.PI;
            totalTurnRad += Math.abs(dAng);
            prevVelAng = curAng;

            if (info.gravMag > 620 && slingshotCooldown <= 0) {
                slingshotCooldown = 1.6;
                const gVal = (info.gravMag / 140).toFixed(1);
                spawnFloatLabel(probe.x, probe.y - 20, `SLINGSHOT ${gVal}G!`, '#f97316');
                sfxSlingshot();
                if (parseFloat(gVal) >= 4.0) unlockAchievement('slingshot_4g');
            }

            if (info.inNebula && !aerobrakeNotified) {
                aerobrakeNotified = true;
                spawnFloatLabel(probe.x, probe.y - 20, 'AEROBRAKE!', '#2dd4bf');
            }

            // Pixel exhaust & slingshot sparks
            if (Math.random() < (info.gravMag > 450 ? 0.62 : 0.28)) {
                particles.push({
                    x: probe.x, y: probe.y,
                    vx: -probe.vx * 0.14 + (Math.random() - 0.5) * 32,
                    vy: -probe.vy * 0.14 + (Math.random() - 0.5) * 32,
                    sz: info.gravMag > 450 ? P * 2 : P,
                    star: info.gravMag > 560 && Math.random() < 0.35,
                    life: 0.32 + Math.random() * 0.22,
                    maxLife: 0.54,
                    color: speedToColor(spd, info.gravMag)
                });
            }

            if (i % 2 === 0) {
                currentTrail.push({ x: probe.x, y: probe.y, speed: spd, g: info.gravMag });
                if (currentTrail.length > 900) currentTrail.shift();
            }

            // Star Shards
            if (lvl.stars && lvl.stars.length) {
                for (let sIdx = 0; sIdx < lvl.stars.length; sIdx++) {
                    if (collectedStars[sIdx]) continue;
                    const st = lvl.stars[sIdx];
                    if (Math.hypot(probe.x - st.x, probe.y - st.y) <= STAR_PICKUP_R) {
                        collectedStars[sIdx] = true;
                        const cnt = collectedStars.filter(Boolean).length;
                        spawnPixelBurst(st.x, st.y, '#facc15', 18, 125, true);
                        spawnShockwave(st.x, st.y, '#facc15', 46, false);
                        spawnFloatLabel(st.x, st.y - 18, '+150 STAR!', '#facc15');
                        sfxStar(cnt);
                        updateHud();
                    }
                }
            }

            // Mission Objective Checks (Sector IV alternate objectives + standard Warp Gate)
            const obj = lvl.objective || null;
            if (!obj) {
                if (lvl.gate && Math.hypot(probe.x - lvl.gate.x, probe.y - lvl.gate.y) <= GATE_R + PROBE_R) {
                    handleWin(lvl.gate.x, lvl.gate.y);
                    return;
                }
            } else if (obj.type === 'orbit') {
                const tb = lvl.bodies[obj.targetBody];
                const dist = Math.hypot(probe.x - tb.x, probe.y - tb.y);
                if (dist < objState.minOrbitDist) objState.minOrbitDist = dist;
                if (dist > objState.maxOrbitDist) objState.maxOrbitDist = dist;
                const oAng = Math.atan2(probe.y - tb.y, probe.x - tb.x);
                let dO = oAng - objState.prevOrbitAng;
                while (dO > Math.PI) dO -= 2 * Math.PI;
                while (dO < -Math.PI) dO += 2 * Math.PI;
                objState.orbitSwept += dO;
                objState.prevOrbitAng = oAng;
                const revsDone = Math.abs(objState.orbitSwept) / (Math.PI * 2);
                if (Math.floor(revsDone) > objState.orbitRevsAnnounced && Math.floor(revsDone) < obj.targetRevs) {
                    objState.orbitRevsAnnounced = Math.floor(revsDone);
                    spawnShockwave(tb.x, tb.y, '#facc15', tb.r + 58, false);
                    spawnFloatLabel(probe.x, probe.y - 22, `REV ${objState.orbitRevsAnnounced}/${obj.targetRevs}!`, '#facc15');
                    sfxStar(objState.orbitRevsAnnounced);
                }
                if (revsDone >= obj.targetRevs) {
                    handleWin(probe.x, probe.y);
                    return;
                }
            } else if (obj.type === 'collectAll' && lvl.beacons) {
                for (let bIdx = 0; bIdx < lvl.beacons.length; bIdx++) {
                    if (objState.beaconsGot[bIdx]) continue;
                    const bc = lvl.beacons[bIdx];
                    if (Math.hypot(probe.x - bc.x, probe.y - bc.y) <= (bc.r || 26) + PROBE_R) {
                        objState.beaconsGot[bIdx] = true;
                        const synced = objState.beaconsGot.filter(Boolean).length;
                        spawnShockwave(bc.x, bc.y, '#34d399', 48, false);
                        spawnPixelBurst(bc.x, bc.y, '#34d399', 14, 120, true);
                        spawnFloatLabel(bc.x, bc.y - 22, `BEACON ${synced}/${lvl.beacons.length}!`, '#34d399');
                        sfxStar(Math.min(3, synced));
                        updateHud();
                        if (synced >= lvl.beacons.length) {
                            handleWin(bc.x, bc.y);
                            return;
                        }
                    }
                }
            } else if (obj.type === 'slingshotEscape') {
                if (!objState.oberthUnlocked && spd >= obj.minSpeed) {
                    objState.oberthUnlocked = true;
                    spawnShockwave(probe.x, probe.y, '#f97316', 58, false);
                    spawnFloatLabel(probe.x, probe.y - 22, `${obj.minSpeed}+ KM/S LOCKED!`, '#facc15');
                    sfxStar(3);
                    updateHud();
                }
                if (lvl.gate && Math.hypot(probe.x - lvl.gate.x, probe.y - lvl.gate.y) <= GATE_R + PROBE_R) {
                    if (objState.oberthUnlocked) {
                        handleWin(lvl.gate.x, lvl.gate.y);
                        return;
                    } else {
                        handleCrash(lvl.gate.x, lvl.gate.y, `NEED ${obj.minSpeed} KM/S!`);
                        return;
                    }
                }
            } else if (obj.type === 'checkpoints' && lvl.checkpoints) {
                const cp = lvl.checkpoints[objState.nextCp];
                if (cp && Math.hypot(probe.x - cp.x, probe.y - cp.y) <= (cp.r || 30) + PROBE_R) {
                    objState.nextCp++;
                    spawnShockwave(cp.x, cp.y, '#38bdf8', 54, false);
                    spawnPixelBurst(cp.x, cp.y, '#38bdf8', 16, 130, true);
                    spawnFloatLabel(cp.x, cp.y - 24, `GATE ${objState.nextCp}/${lvl.checkpoints.length}!`, '#38bdf8');
                    sfxStar(objState.nextCp);
                    updateHud();
                    if (objState.nextCp >= lvl.checkpoints.length) {
                        handleWin(cp.x, cp.y);
                        return;
                    }
                }
            } else if (obj.type === 'figure8') {
                const moon = lvl.bodies[1];
                const mDist = Math.hypot(probe.x - moon.x, probe.y - moon.y);
                const mAng = Math.atan2(probe.y - moon.y, probe.x - moon.x);
                let dM = mAng - objState.prevMoonAng;
                while (dM > Math.PI) dM -= 2 * Math.PI;
                while (dM < -Math.PI) dM += 2 * Math.PI;
                if (mDist < 235) objState.moonSwept += Math.abs(dM);
                objState.prevMoonAng = mAng;
                if (!objState.moonRounded && probe.x > moon.x + moon.r * 0.4 && objState.moonSwept > 1.2) {
                    objState.moonRounded = true;
                    spawnShockwave(moon.x, moon.y, '#34d399', moon.r + 48, false);
                    spawnFloatLabel(probe.x, probe.y - 24, 'FAR SIDE LOCKED!', '#34d399');
                    sfxStar(2);
                    updateHud();
                }
                if (objState.moonRounded && lvl.gate && Math.hypot(probe.x - lvl.gate.x, probe.y - lvl.gate.y) <= (GATE_R + 4) + PROBE_R) {
                    handleWin(lvl.gate.x, lvl.gate.y);
                    return;
                }
            } else if (obj.type === 'dock' && lvl.gate) {
                if (Math.hypot(probe.x - lvl.gate.x, probe.y - lvl.gate.y) <= (GATE_R + 2) + PROBE_R) {
                    if (spd <= obj.maxSpeed) {
                        objState.dockSpeed = spd;
                        handleWin(lvl.gate.x, lvl.gate.y);
                        return;
                    } else {
                        handleCrash(lvl.gate.x, lvl.gate.y, `TOO FAST! ${Math.round(spd)} KM/S`);
                        return;
                    }
                }
            }

            // Wormholes
            if (lvl.wormholes && wormCooldown <= 0) {
                for (const wh of lvl.wormholes) {
                    const hitR = wh.r + PROBE_R;
                    if (Math.hypot(probe.x - wh.ax, probe.y - wh.ay) <= hitR) {
                        const vm = Math.hypot(probe.vx, probe.vy) || 1;
                        spawnShockwave(wh.ax, wh.ay, '#e879f9', 54, false);
                        probe.x = wh.bx + (probe.vx / vm) * (hitR + 4);
                        probe.y = wh.by + (probe.vy / vm) * (hitR + 4);
                        currentTrail.push({ x: probe.x, y: probe.y, speed: vm, g: info.gravMag, jump: true });
                        spawnShockwave(wh.bx, wh.by, '#38bdf8', 58, false);
                        spawnPixelBurst(wh.bx, wh.by, '#e879f9', 16, 120, true);
                        spawnFloatLabel(wh.bx, wh.by - 28, 'WORMHOLE JUMP!', '#e879f9');
                        wormCooldown = 0.35;
                        usedWormholeThisShot = true;
                        sfxWormhole();
                        break;
                    } else if (Math.hypot(probe.x - wh.bx, probe.y - wh.by) <= hitR) {
                        const vm = Math.hypot(probe.vx, probe.vy) || 1;
                        spawnShockwave(wh.bx, wh.by, '#38bdf8', 54, false);
                        probe.x = wh.ax + (probe.vx / vm) * (hitR + 4);
                        probe.y = wh.ay + (probe.vy / vm) * (hitR + 4);
                        currentTrail.push({ x: probe.x, y: probe.y, speed: vm, g: info.gravMag, jump: true });
                        spawnShockwave(wh.ax, wh.ay, '#e879f9', 58, false);
                        spawnPixelBurst(wh.ax, wh.ay, '#38bdf8', 16, 120, true);
                        spawnFloatLabel(wh.ax, wh.ay - 28, 'WORMHOLE JUMP!', '#38bdf8');
                        wormCooldown = 0.35;
                        usedWormholeThisShot = true;
                        sfxWormhole();
                        break;
                    }
                }
            }

            // Body collisions
            for (const b of lvl.bodies) {
                const pos = getBodyPos(b, flightTime);
                if (Math.hypot(probe.x - pos.x, probe.y - pos.y) <= b.r + PROBE_R) {
                    handleCrash(probe.x, probe.y, b.type === 'blackhole' ? 'SPAGHETTIFIED!' : (b.type === 'repulsor' ? 'MAGNETAR BURN!' : 'HULL IMPACT!'));
                    return;
                }
            }

            // Asteroid collisions
            if (lvl.asteroids) {
                for (const a of lvl.asteroids) {
                    if (Math.hypot(probe.x - a.x, probe.y - a.y) <= a.r + PROBE_R) {
                        handleCrash(probe.x, probe.y, 'ASTEROID HIT!');
                        return;
                    }
                }
            }

            if (probe.x < -OOB_MARGIN || probe.x > WORLD_W + OOB_MARGIN || probe.y < -OOB_MARGIN || probe.y > WORLD_H + OOB_MARGIN) {
                spawnFloatLabel(clamp(probe.x, 80, WORLD_W - 80), clamp(probe.y, 60, WORLD_H - 60), 'LOST IN SPACE!', '#94a3b8');
                prepareNextShot(true);
                return;
            }

            if (flightTime >= MAX_FLIGHT_TIME) {
                spawnFloatLabel(probe.x, probe.y - 18, 'ORBIT TIMEOUT!', '#94a3b8');
                prepareNextShot(true);
                return;
            }
        }
    }

    function updateEffects(dtSec, nowSec) {
        updateCosmicEvents(dtSec, nowSec);

        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx * dtSec;
            p.y += p.vy * dtSec;
            p.vx *= 0.975;
            p.vy *= 0.975;
            p.life -= dtSec;
            if (p.life <= 0) particles.splice(i, 1);
        }
        for (let i = shockwaves.length - 1; i >= 0; i--) {
            const sw = shockwaves[i];
            sw.r += (sw.maxR - sw.r) * Math.min(1, dtSec * 8.5);
            sw.alpha -= dtSec * 1.85;
            sw.phase += dtSec * 2.4;
            if (sw.alpha <= 0) shockwaves.splice(i, 1);
        }
        for (let i = floatLabels.length - 1; i >= 0; i--) {
            const fl = floatLabels[i];
            fl.y -= 28 * dtSec;
            fl.life -= dtSec;
            if (fl.life <= 0) floatLabels.splice(i, 1);
        }
        if (screenShake > 0) screenShake = Math.max(0, screenShake - dtSec * 28);
        if (phase === 'crashed') {
            crashTimer -= dtSec;
            if (crashTimer <= 0) prepareNextShot(true);
        }
        if (phase === 'won' && winTimer > 0) {
            winTimer -= dtSec;
            if (winTimer <= 0) {
                if (sandboxMode) prepareNextShot(false);
                else winOverlay.classList.add('active');
            }
        }
    }

    function speedToColor(spd, g) {
        const t = clamp((spd - 140) / 360 + (g || 0) / 2200, 0, 1);
        if (t < 0.35) return '#38bdf8'; // Orbitalion Telemetry Cyan
        if (t < 0.65) return '#facc15'; // Orbitalion Gold
        if (t < 0.85) return '#f97316'; // Orbitalion Thrust Orange
        return '#f43f5e';               // Hyper Nova Rose
    }

    // ----- ORBITALION COZY PIXEL-ART RENDERERS -----
    function drawDitheredSpaceBackdrop(nowSec, lvl) {
        const sec = SECTORS[(lvl && lvl.sector ? lvl.sector - 1 : 0)] || SECTORS[0];
        const bands = 7;
        const bandH = Math.ceil(cssH / bands);
        const bp = cssW < 780 ? 2 : 3;
        const colors = [];
        for (let i = 0; i < bands; i++) {
            const t = i / (bands - 1);
            colors.push(t < 0.5 ? lerpRgb(sec.skyTop, sec.skyMid, t * 2) : lerpRgb(sec.skyMid, sec.skyBot, (t - 0.5) * 2));
        }
        for (let i = 0; i < bands; i++) {
            const y0 = i * bandH;
            ctx.fillStyle = rgbStr(colors[i]);
            ctx.fillRect(0, y0, cssW, bandH + 1);
            // Delicate Orbitalion checkerboard dither seam between sky bands
            if (i < bands - 1) {
                const seamY = snap(y0 + bandH - bp * 2, bp);
                ctx.fillStyle = rgbStr(colors[i + 1]);
                for (let x = 0; x < cssW; x += bp * 2) {
                    ctx.fillRect(x, seamY, bp, bp);
                    ctx.fillRect(x + bp, seamY + bp, bp, bp);
                }
            }
        }

        // Subtle, ultra-fine diagonal Milky Way stardust (tiny crisp pixels, no chunky squares)
        const mwStep = bp * 5;
        for (let y = 0; y < cssH; y += mwStep) {
            const cx = cssW * 0.14 + (y / cssH) * cssW * 0.74;
            for (let dx = -7; dx <= 7; dx++) {
                const x = snap(cx + dx * mwStep, bp);
                const dist = Math.abs(dx) / 7;
                const hash = Math.sin(x * 0.037 + y * 0.053) * 43758.5453;
                const frac = hash - Math.floor(hash);
                if (frac > dist * 0.72 + 0.56) {
                    const a = (1 - dist) * 0.06;
                    ctx.fillStyle = dx % 2 === 0 ? `rgba(196,181,253,${a.toFixed(3)})` : `rgba(125,211,252,${a.toFixed(3)})`;
                    ctx.fillRect(x, y, bp, bp);
                }
            }
        }

        // 3-tier crisp pixel twinkling stars
        for (let i = 0; i < bgStars.length; i++) {
            const st = bgStars[i];
            const tw = 0.55 + 0.45 * Math.sin(nowSec * st.twSpeed + st.phase);
            const sx = snap(st.nx * cssW, bp);
            const sy = snap(st.ny * cssH, bp);
            ctx.globalAlpha = (st.tier === 0 ? 0.36 : 0.74) * tw;
            if (st.tier === 2 && tw > 0.82) {
                drawPixelCrossStar(sx, sy, 1, Math.max(2, bp - 1), st.color, '#ffffff');
            } else {
                ctx.fillStyle = st.color;
                const sz = st.tier === 0 ? 2 : Math.max(2, bp);
                ctx.fillRect(sx, sy, sz, sz);
            }
        }
        ctx.globalAlpha = 1;
    }

    function drawSpacetimeMesh(lvl, simTime) {
        if (!prefs.showGrid) return;
        const step = 54;
        const cols = Math.floor(WORLD_W / step) + 1;
        const rows = Math.floor(WORLD_H / step) + 1;
        const bodySnap = lvl.bodies.map((b) => {
            const p = getBodyPos(b, simTime);
            return { x: p.x, y: p.y, mu: b.mu, r: b.r, sign: b.type === 'repulsor' ? -1 : 1 };
        });

        ctx.save();
        for (let r = 0; r < rows; r++) {
            const baseY = r * step;
            for (let c = 0; c < cols; c++) {
                const baseX = c * step;
                let dxT = 0, dyT = 0, well = 0;
                for (let k = 0; k < bodySnap.length; k++) {
                    const b = bodySnap[k];
                    const dx = b.x - baseX, dy = b.y - baseY;
                    const d2 = dx * dx + dy * dy;
                    const d = Math.sqrt(d2) + 1;
                    const soft = Math.max(b.r * 1.15, 42);
                    const pull = (b.mu / 1e6) * 210 / (d2 + soft * soft);
                    const disp = Math.min(26, pull * d);
                    dxT += (dx / d) * disp * b.sign;
                    dyT += (dy / d) * disp * b.sign;
                    well += Math.min(1, pull * 18);
                }
                const px = snap(baseX + dxT, P);
                const py = snap(baseY + dyT, P);
                const alpha = clamp(0.08 + well * 0.22, 0.08, 0.30);
                ctx.fillStyle = well > 0.35 ? `rgba(249, 115, 22, ${alpha.toFixed(2)})` : `rgba(125, 211, 252, ${alpha.toFixed(2)})`;
                ctx.fillRect(px, py, 2, 2);
            }
        }
        ctx.restore();
    }

    function drawNebulas(lvl, nowSec) {
        if (!lvl.nebulas) return;
        for (const n of lvl.nebulas) {
            ctx.save();
            const block = P * 3;
            const steps = Math.ceil(n.r / block);
            for (let gx = -steps; gx <= steps; gx++) {
                for (let gy = -steps; gy <= steps; gy++) {
                    const d = Math.hypot(gx, gy) / steps;
                    if (d >= 1) continue;
                    // Checkerboard pixel dither density falloff
                    if (((gx + gy) & 1) !== 0 && d > 0.48) continue;
                    const a = (1 - d) * 0.28;
                    ctx.fillStyle = ((gx ^ gy) & 1) ? `rgba(45,212,191,${a.toFixed(3)})` : `rgba(56,189,248,${(a * 0.85).toFixed(3)})`;
                    ctx.fillRect(snap(n.x + gx * block, P), snap(n.y + gy * block, P), block, block);
                }
            }
            pRing(n.x, n.y, n.r, P, 'rgba(94, 234, 212, 0.45)', P, nowSec * 0.2, false);
            // Drifting square motes
            ctx.fillStyle = '#99f6e4';
            for (let i = 0; i < 10; i++) {
                const ang = nowSec * 0.22 * (i % 2 ? 1 : -1) + i * 1.7;
                const dist = n.r * (0.25 + ((i * 37) % 62) / 100);
                pRect(n.x + Math.cos(ang) * dist, n.y + Math.sin(ang) * dist, P, P, P);
            }
            drawSpaceLabelBadge(n.x, n.y + n.r + 14, 'NEBULA DRAG', '#2dd4bf');
            ctx.restore();
        }
    }

    function drawWormholes(lvl, nowSec) {
        if (!lvl.wormholes) return;
        for (const wh of lvl.wormholes) {
            ctx.save();
            // Stepped pixel dashed tether
            const dist = Math.hypot(wh.bx - wh.ax, wh.by - wh.ay);
            const count = Math.floor(dist / 16);
            ctx.fillStyle = 'rgba(232, 121, 249, 0.34)';
            for (let i = 1; i < count; i++) {
                const t = i / count;
                pRect(lerp(wh.ax, wh.bx, t), lerp(wh.ay, wh.by, t), P * 2, P, P);
            }
            drawSinglePixelPortal(wh.ax, wh.ay, wh.r, '#e879f9', '#38bdf8', 'A', nowSec, 1);
            drawSinglePixelPortal(wh.bx, wh.by, wh.r, '#38bdf8', '#e879f9', 'B', nowSec, -1);
            ctx.restore();
        }
    }

    function drawSinglePixelPortal(x, y, r, col1, col2, label, nowSec, dir) {
        pCircle(x, y, r * 0.72, P, '#090418');
        pRing(x, y, r * 0.78, P, col2, P, -nowSec * 2.5 * dir, false);
        pRing(x, y, r, P, col1, P * 1.4, nowSec * 1.8 * dir, false);
        pRing(x, y, r + P * 3, P, 'rgba(232,121,249,0.22)', P, nowSec * 0.7 * dir, false);
        drawPixelLabel(label, x, y, 2, col1, 0.95);
    }

    function drawPixelPlanet(x, y, b, nowSec) {
        const pr = Math.max(P * 4, snap(b.r, P));
        const ox = snap(x, P);
        const oy = snap(y, P);
        const wellR = Math.min(220, pr + Math.sqrt(b.mu / 1e6) * 30);
        const style = b.style || 'saturn';

        // Subtle pulsing stepped gravity contour rings
        const ringPulse = (nowSec * 0.28) % 1;
        pRing(ox, oy, pr + (wellR - pr) * (1 - ringPulse), P, 'rgba(248, 250, 252, 0.14)', P, 0, false);
        pRing(ox, oy, pr + P * 4, P, 'rgba(226, 232, 240, 0.16)', P, 0, false);

        if (style === 'saturn') {
            const drawRingHalf = (front) => {
                const rx = pr * 1.92;
                const ry = pr * 0.44;
                const sA = front ? 0 : Math.PI;
                const eA = front ? Math.PI : Math.PI * 2;
                for (let a = sA; a <= eA; a += 0.08) {
                    const ux = Math.cos(a) * rx, uy = Math.sin(a) * ry;
                    const tx = ux * Math.cos(-0.24) - uy * Math.sin(-0.24);
                    const ty = ux * Math.sin(-0.24) + uy * Math.cos(-0.24);
                    pRect(ox + tx, oy + ty, P * 2, P * 2, P, '#fde047');
                    pRect(ox + tx * 0.78, oy + ty * 0.78, P * 2, P * 2, P, '#ca8a04');
                }
            };
            drawRingHalf(false);
            pCircle(ox, oy, pr, P, '#a16207');
            pCircle(ox - P * 2, oy - P * 2, pr * 0.80, P, '#eab308');
            pCircle(ox - P * 3, oy - P * 3, pr * 0.46, P, '#fef08a');
            drawRingHalf(true);
            pRect(ox - pr * 1.52, oy - pr * 0.56, P * 2, P * 2, P, '#fdba74');
            if (b.label) drawSpaceLabelBadge(ox, oy + pr + 18, b.label, '#facc15');
        } else if (style === 'jupiter') {
            pCircle(ox, oy, pr, P, '#9a5b32');
            const bands = [
                [-0.55, '#d6b48a', 0.22], [-0.28, '#f5e6cf', 0.20],
                [0.02, '#c26925', 0.22],  [0.32, '#e6c59c', 0.20],
                [0.58, '#6b310d', 0.18]
            ];
            for (const [by, col, bh] of bands) {
                const py = oy + by * pr;
                const half = Math.sqrt(Math.max(0, 1 - by * by)) * pr;
                pRect(ox - half + P, py, half * 2 - P * 2, Math.max(P * 2, bh * pr), P, col);
            }
            pRect(ox + pr * 0.12, oy + pr * 0.16, pr * 0.36, P * 3, P, '#913623');
            pRect(ox + pr * 0.18, oy + pr * 0.20, pr * 0.22, P * 2, P, '#ee8f66');
            if (b.label) drawSpaceLabelBadge(ox, oy + pr + 18, b.label, '#f97316');
        } else if (style === 'mars') {
            pCircle(ox, oy, pr, P, '#9a3412');
            pCircle(ox - P * 2, oy - P * 2, pr * 0.80, P, '#ea580c');
            pCircle(ox - P * 3, oy - P * 3, pr * 0.45, P, '#fb923c');
            pRect(ox - pr * 0.44, oy + pr * 0.12, pr * 0.62, P * 3, P, '#7c2d12');
            pRect(ox - pr * 0.26, oy - pr * 0.84, pr * 0.52, P * 2, P, '#fef3c7');
            if (b.label) drawSpaceLabelBadge(ox, oy + pr + 18, b.label, '#ea580c');
        } else if (style === 'uranus') {
            for (let a = 0; a < Math.PI * 2; a += 0.14) {
                pRect(ox + Math.cos(a) * pr * 0.22, oy + Math.sin(a) * pr * 1.48, P, P, P, 'rgba(165,243,252,0.52)');
            }
            pCircle(ox, oy, pr, P, '#164e63');
            pCircle(ox - P * 2, oy - P * 2, pr * 0.80, P, '#06b6d4');
            pCircle(ox - P * 3, oy - P * 3, pr * 0.46, P, '#cffafe');
            if (b.label) drawSpaceLabelBadge(ox, oy + pr + 18, b.label, '#22d3ee');
        } else if (style === 'neptune') {
            pCircle(ox, oy, pr, P, '#1e1b4b');
            pCircle(ox - P * 2, oy - P * 2, pr * 0.80, P, '#2563eb');
            pCircle(ox - P * 3, oy - P * 3, pr * 0.46, P, '#93c5fd');
            pRect(ox - pr * 0.34, oy + pr * 0.08, pr * 0.36, P * 3, P, '#172554');
            pRect(ox - pr * 0.44, oy + pr * 0.28, pr * 0.26, P, P, '#dbeafe');
            if (b.label) drawSpaceLabelBadge(ox, oy + pr + 18, b.label, '#3b82f6');
        } else if (style === 'earth') {
            pCircle(ox, oy, pr, P, '#1d4ed8');
            pCircle(ox - P * 2, oy - P * 2, pr * 0.80, P, '#2563eb');
            pCircle(ox - P * 3, oy - P * 3, pr * 0.45, P, '#60a5fa');
            // Cozy pixel continents
            pRect(ox - pr * 0.48, oy - pr * 0.32, pr * 0.46, pr * 0.30, P, '#16a34a');
            pRect(ox - pr * 0.34, oy - pr * 0.16, pr * 0.36, pr * 0.24, P, '#22c55e');
            pRect(ox + pr * 0.08, oy + pr * 0.06, pr * 0.42, pr * 0.32, P, '#15803d');
            pRect(ox + pr * 0.14, oy + pr * 0.12, pr * 0.26, pr * 0.18, P, '#22c55e');
            // Cloud wisps & polar cap
            pRect(ox - pr * 0.28, oy - pr * 0.84, pr * 0.56, P * 2, P, '#f1f5f9');
            pRect(ox - pr * 0.10, oy - pr * 0.40, pr * 0.36, P * 2, P, 'rgba(241,245,249,0.72)');
            pRing(ox, oy, pr + P, P, 'rgba(125,211,252,0.52)', P, 0, false);
            if (b.label) drawSpaceLabelBadge(ox, oy + pr + 18, b.label, '#38bdf8');
        } else {
            // Moon
            pCircle(ox, oy, pr, P, '#94a3b8');
            pCircle(ox - P, oy - P, pr * 0.78, P, '#cbd5e1');
            pCircle(ox - P * 2, oy - P * 2, pr * 0.45, P, '#f1f5f9');
            const craters = [[-0.36, -0.1, 0.22], [0.22, -0.32, 0.18], [0.26, 0.24, 0.20]];
            for (const [cxo, cyo, s] of craters) {
                pCircle(ox + cxo * pr, oy + cyo * pr, s * pr, P, '#64748b');
            }
            if (b.label) drawSpaceLabelBadge(ox, oy + pr + 18, b.label, '#cbd5e1');
        }
    }

    function drawPixelBlackHole(x, y, b, nowSec) {
        const pr = Math.max(P * 4, snap(b.r, P));
        const ox = snap(x, P);
        const oy = snap(y, P);

        // Swirling stepped pixel accretion rings (Orbitalion orange + nova violet)
        pRing(ox, oy, pr * 1.95, P, 'rgba(168, 85, 247, 0.32)', P, nowSec * 1.4, false);
        pRing(ox, oy, pr * 1.52, P, '#f97316', P * 1.5, -nowSec * 2.4, false);
        pRing(ox, oy, pr * 1.24, P, '#fde047', P, nowSec * 3.2, false);

        // Event horizon core
        pCircle(ox, oy, pr, P, '#030308');
        pRing(ox, oy, pr, P, '#e9d5ff', P, 0, false);

        if (b.label) drawSpaceLabelBadge(ox, oy + pr + 22, b.label, '#c084fc');
    }

    function drawPixelRepulsor(x, y, b, nowSec) {
        const pr = Math.max(P * 4, snap(b.r, P));
        const ox = snap(x, P);
        const oy = snap(y, P);
        const wellR = Math.min(185, pr + Math.sqrt(b.mu / 1e6) * 42);

        // Outward-expanding stepped pixel repulsion rings
        for (let i = 0; i < 3; i++) {
            const prog = (nowSec * 0.55 + i / 3) % 1;
            const rr = pr + (wellR - pr) * prog;
            ctx.globalAlpha = 0.55 * (1 - prog);
            pRing(ox, oy, rr, P, '#22d3ee', P, 0, false);
        }
        ctx.globalAlpha = 1;

        pCircle(ox, oy, pr, P, '#164e63');
        pCircle(ox - P, oy - P, pr * 0.80, P, '#22d3ee');
        pCircle(ox - P * 2, oy - P * 2, pr * 0.44, P, '#ecfeff');
        // Pixel minus glyph
        pRect(ox - pr * 0.38, oy - P * 0.5, pr * 0.76, P * 2, P, '#083344');

        if (b.label) drawSpaceLabelBadge(ox, oy + pr + 18, b.label, '#22d3ee');
    }

    function drawBodies(lvl, simTime, nowSec) {
        for (const b of lvl.bodies) {
            const pos = getBodyPos(b, simTime);
            if (b.orbit) {
                pRing(b.orbit.cx, b.orbit.cy, b.orbit.radius, P, 'rgba(203, 213, 225, 0.24)', P, 0, false);
            }
            if (b.type === 'blackhole') drawPixelBlackHole(pos.x, pos.y, b, nowSec);
            else if (b.type === 'repulsor') drawPixelRepulsor(pos.x, pos.y, b, nowSec);
            else drawPixelPlanet(pos.x, pos.y, b, nowSec);
        }
    }

    function drawBarrierAsteroids(lvl) {
        if (!lvl.asteroids) return;
        for (let i = 0; i < lvl.asteroids.length; i++) {
            const a = lvl.asteroids[i];
            const px = Math.max(3, Math.round((a.r * 2) / 11));
            const frame = ASTEROID_FRAMES[i % ASTEROID_FRAMES.length];
            drawPixelMap(frame, BARRIER_ROCK_PAL, a.x, a.y, px, i % 2 === 1);
        }
    }

    function drawStarShards(lvl, nowSec) {
        if (!lvl.stars) return;
        for (let i = 0; i < lvl.stars.length; i++) {
            if (collectedStars[i]) continue;
            const st = lvl.stars[i];
            const bob = Math.round(Math.sin(nowSec * 3.2 + i * 1.9) * 3);
            const arm = Math.sin(nowSec * 5 + i) > 0 ? 4 : 3;
            pRing(st.x, st.y + bob, 14, P, 'rgba(250, 204, 21, 0.3)', P, nowSec + i, false);
            drawPixelCrossStar(st.x, st.y + bob, arm, P, '#facc15', '#ffffff');
        }
    }

    function drawOrbitalStation(x, y, maxSpeed, nowSec) {
        const ox = snap(x, P);
        const oy = snap(y, P);
        const u = P;
        const curSpd = (phase === 'flying' && probe) ? Math.hypot(probe.vx, probe.vy) : 0;
        const safe = phase === 'flying' ? (curSpd <= maxSpeed) : true;
        const ringCol = safe ? '#34d399' : '#f97316';

        pRing(ox, oy, GATE_R + 4, P, ringCol, P, nowSec * 1.4, false);
        // Twin blue pixel solar wings (matching Orbitalion's LEO station!)
        const drawWing = (wx) => {
            pRect(ox + wx, oy - 3 * u, 9 * u, 6 * u, P, '#075985');
            pRect(ox + wx + u, oy - 2 * u, 7 * u, 4 * u, P, '#0284c7');
            pRect(ox + wx + u, oy - 2 * u, 7 * u, u, P, '#7dd3fc');
            pRect(ox + wx + 4 * u, oy - 3 * u, u, 6 * u, P, '#0c4a6e');
        };
        drawWing(-13 * u);
        drawWing(4 * u);
        // Truss & gold pressurized module
        pRect(ox - 4 * u, oy - u, 8 * u, 2 * u, P, '#94a3b8');
        pRect(ox - 2 * u, oy - 4 * u, 4 * u, 8 * u, P, '#f59e0b');
        pRect(ox - 2 * u, oy - 4 * u, 2 * u, 8 * u, P, '#fde047');
        const blink = Math.sin(nowSec * 5.2) > 0;
        pRect(ox - u, oy - 6 * u, 2 * u, 2 * u, P, blink ? '#4ade80' : '#14532d');
        drawSpaceLabelBadge(ox, oy + GATE_R + 22, `DOCK ≤${maxSpeed} KM/S`, ringCol);
    }

    function drawMissionElements(lvl, nowSec) {
        const obj = lvl.objective || null;

        // 1. Orbit Capture visual progress ring around target planet
        if (obj && obj.type === 'orbit' && lvl.bodies[obj.targetBody]) {
            const tb = lvl.bodies[obj.targetBody];
            const revs = Math.abs(objState.orbitSwept) / (Math.PI * 2);
            const pct = clamp(revs / obj.targetRevs, 0, 1);
            const ringR = tb.r + 36;
            pRing(tb.x, tb.y, ringR, P, 'rgba(56, 189, 248, 0.22)', P, 0, false);
            if (pct > 0.01) {
                const steps = Math.max(4, Math.round(pct * 56));
                for (let i = 0; i < steps; i++) {
                    const a = -Math.PI * 0.5 + (i / 56) * Math.PI * 2;
                    pRect(tb.x + Math.cos(a) * ringR, tb.y + Math.sin(a) * ringR, P * 1.5, P * 1.5, P, revs >= 1 ? '#34d399' : '#facc15');
                }
            }
            drawSpaceLabelBadge(tb.x, tb.y - tb.r - 22, `ORBIT ${revs.toFixed(1)} / ${obj.targetRevs}.0 REVS`, revs >= 1 ? '#34d399' : '#facc15');
        }

        // 2. Research Beacons (Beacon Sweep)
        if (lvl.beacons && lvl.beacons.length) {
            for (let i = 0; i < lvl.beacons.length; i++) {
                const bc = lvl.beacons[i];
                const done = Boolean(objState.beaconsGot[i]);
                const col = done ? '#34d399' : '#38bdf8';
                pRing(bc.x, bc.y, bc.r || 26, P, done ? 'rgba(52,211,153,0.45)' : 'rgba(56,189,248,0.65)', P, nowSec * (done ? 0.5 : 1.8) + i, false);
                pRect(bc.x - P * 2, bc.y - P * 2, P * 4, P * 4, P, done ? '#10b981' : '#0284c7');
                pRect(bc.x - P, bc.y - P, P * 2, P * 2, P, done ? '#ecfdf5' : '#fef08a');
                if (!done && Math.floor(nowSec * 4 + i) % 2 === 0) {
                    pRect(bc.x - P * 0.5, bc.y - P * 4, P, P * 2, P, '#facc15');
                }
            }
        }

        // 3. Numbered Checkpoint Gates (Flyby Circuit)
        if (lvl.checkpoints && lvl.checkpoints.length) {
            for (let i = 0; i < lvl.checkpoints.length; i++) {
                const cp = lvl.checkpoints[i];
                const passed = i < objState.nextCp;
                const active = i === objState.nextCp;
                const col = passed ? '#34d399' : (active ? '#facc15' : '#64748b');
                const r = cp.r || 30;
                pRing(cp.x, cp.y, r, P, col, active ? P * 1.5 : P, active ? nowSec * 2.2 : 0, false);
                if (active) pRing(cp.x, cp.y, r + P * 3, P, 'rgba(56,189,248,0.55)', P, -nowSec * 2.6, false);
                drawPixelLabel(String(i + 1), cp.x, cp.y, 2, col, passed ? 0.55 : 0.96);
            }
        }

        // 4. Destination Gate / Station / Splashdown
        if (!lvl.gate) return;
        const { x, y } = lvl.gate;
        if (obj && obj.type === 'dock') {
            drawOrbitalStation(x, y, obj.maxSpeed, nowSec);
            return;
        }
        if (obj && obj.type === 'figure8') {
            const ready = objState.moonRounded;
            const col = ready ? '#34d399' : '#f59e0b';
            pCircle(x, y, GATE_R * 0.52, P, ready ? '#065f46' : '#451a03');
            pRing(x, y, GATE_R, P, col, P * 1.5, nowSec * (ready ? 2.4 : 0.9), false);
            pRing(x, y, GATE_R + P * 3, P, ready ? '#a7f3d0' : 'rgba(250,204,21,0.35)', P, -nowSec * 1.6, false);
            drawSpaceLabelBadge(x, y - GATE_R - 18, ready ? 'RETURN HOME!' : 'SPLASHDOWN', col);
            return;
        }
        if (obj && obj.type === 'slingshotEscape') {
            const ready = objState.oberthUnlocked;
            const col = ready ? '#f97316' : '#38bdf8';
            pCircle(x, y, GATE_R * 0.65, P, ready ? '#9a3412' : '#0c4a6e');
            pCircle(x, y, GATE_R * 0.35, P, ready ? '#fef08a' : '#38bdf8');
            pRing(x, y, GATE_R, P, col, P * 1.5, nowSec * 2.2, false);
            pRing(x, y, GATE_R + P * 3, P, '#facc15', P, -nowSec * 2.6, false);
            drawSpaceLabelBadge(x, y + GATE_R + 20, ready ? 'ESCAPE READY!' : `NEED ${obj.minSpeed} KM/S`, col);
            return;
        }

        // Standard Warp Gate
        pCircle(x, y, GATE_R * 0.68, P, '#0f766e');
        pCircle(x, y, GATE_R * 0.45, P, '#38bdf8');
        pCircle(x, y, GATE_R * 0.22, P, '#ecfeff');
        pRing(x, y, GATE_R, P, '#38bdf8', P * 1.5, nowSec * 2.0, false);
        pRing(x, y, GATE_R + P * 3, P, '#facc15', P, -nowSec * 2.6, false);
        drawSpaceLabelBadge(x, y + GATE_R + 20, lvl.gate.label || 'WARP GATE', '#38bdf8');
    }

    function drawLaunchPad(lvl, nowSec) {
        const { x, y } = lvl.start;
        const pulse = Math.sin(nowSec * 4) > 0 ? 18 : 15;
        pRing(x, y, pulse, P, 'rgba(249, 115, 22, 0.6)', P, 0, false);
        pRing(x, y, 25, P, 'rgba(56, 189, 248, 0.28)', P, nowSec * 0.8, false);
        if (phase === 'aim') {
            drawPixelProbe(x, y, aimAngle, false);
        }
    }

    function drawPixelProbe(x, y, angle, thrusting) {
        ctx.save();
        ctx.translate(snap(x, P), snap(y, P));
        ctx.rotate(angle);
        const u = 2;

        if (thrusting) {
            const flick = (Math.floor(performance.now() / 45) % 2 === 0) ? 7 : 5;
            ctx.fillStyle = '#f97316';
            ctx.fillRect(-5 * u - flick * u, -1.5 * u, flick * u, 3 * u);
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(-5 * u - (flick - 2) * u, -0.5 * u, (flick - 2) * u, u);
        }
        // Sky-cyan pixel solar wings
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(-3 * u, -6 * u, 3 * u, 12 * u);
        ctx.fillStyle = '#7dd3fc';
        ctx.fillRect(-2 * u, -5 * u, u, 10 * u);

        // Crisp Orbitalion white rocket body + thrust-orange nosecone
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-4 * u, -2.5 * u, 7 * u, 5 * u);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(-4 * u, 0.5 * u, 7 * u, 2 * u);
        ctx.fillStyle = '#f97316';
        ctx.fillRect(3 * u, -2 * u, 3 * u, 4 * u);
        ctx.fillRect(6 * u, -u, 2 * u, 2 * u);
        // Cockpit window pixel
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(0, -u, 2 * u, 2 * u);
        ctx.restore();
    }

    function drawGhostTrails() {
        for (let gIdx = 0; gIdx < ghostTrails.length; gIdx++) {
            const trail = ghostTrails[gIdx];
            const alpha = 0.16 + 0.16 * ((gIdx + 1) / ghostTrails.length);
            ctx.fillStyle = `rgba(148, 163, 184, ${alpha.toFixed(2)})`;
            for (let i = 0; i < trail.length; i += 3) {
                const pt = trail[i];
                if (pt.jump) continue;
                ctx.fillRect(snap(pt.x, P), snap(pt.y, P), P, P);
            }
        }
    }

    function drawAimOverlay(lvl) {
        if (phase !== 'aim') return;
        const preview = computeTrajectoryPreview();

        // Optional Bearing Hint
        if (showHint && !sandboxMode && lvl.hint) {
            const hRad = lvl.hint.ang * Math.PI / 180;
            const hLen = (lvl.hint.spd / V_MAX) * 140;
            for (let d = 12; d <= hLen; d += 9) {
                pRect(lvl.start.x + Math.cos(hRad) * d, lvl.start.y + Math.sin(hRad) * d, P, P, P, 'rgba(250, 204, 21, 0.8)');
            }
            drawPixelCrossStar(lvl.start.x + Math.cos(hRad) * hLen, lvl.start.y + Math.sin(hRad) * hLen, 2, P, '#facc15', '#ffffff');
            drawSpaceLabelBadge(lvl.start.x + Math.cos(hRad) * (hLen + 26), lvl.start.y + Math.sin(hRad) * (hLen + 26), `HINT ${lvl.hint.ang}° · ${lvl.hint.spd}`, '#facc15');
        }

        // Stepped pixel prediction dots
        for (let i = 0; i < preview.points.length; i++) {
            const pt = preview.points[i];
            if (pt.jump) continue;
            const col = preview.nearGate ? '#34d399' : speedToColor(pt.speed, 0);
            ctx.globalAlpha = pt.alpha * 0.9;
            ctx.fillStyle = col;
            const sz = i % 3 === 0 ? P * 2 : P;
            ctx.fillRect(snap(pt.x - sz * 0.5, P), snap(pt.y - sz * 0.5, P), sz, sz);
        }
        ctx.globalAlpha = 1;

        if (preview.crashAt) {
            const cx = snap(preview.crashAt.x, P), cy = snap(preview.crashAt.y, P);
            ctx.fillStyle = '#fb7185';
            for (let k = -2; k <= 2; k++) {
                ctx.fillRect(cx + k * P, cy + k * P, P, P);
                ctx.fillRect(cx + k * P, cy - k * P, P, P);
            }
        }

        // Stepped launch vector & slingshot elastic
        const vecLen = 28 + ((aimSpeed - V_MIN) / (V_MAX - V_MIN)) * 120;
        const arrowCol = speedToColor(aimSpeed, 0);
        pRing(lvl.start.x, lvl.start.y, vecLen, P, 'rgba(56, 189, 248, 0.14)', P, 0, false);

        for (let d = 14; d <= vecLen; d += P * 1.5) {
            pRect(lvl.start.x + Math.cos(aimAngle) * d, lvl.start.y + Math.sin(aimAngle) * d, P, P, P, arrowCol);
        }
        drawPixelCrossStar(lvl.start.x + Math.cos(aimAngle) * vecLen, lvl.start.y + Math.sin(aimAngle) * vecLen, 2, P, arrowCol, '#ffffff');

        if (drag.active && prefs.aimMode === 'slingshot') {
            const backLen = vecLen * 0.82;
            for (let d = 12; d <= backLen; d += P * 3) {
                pRect(lvl.start.x - Math.cos(aimAngle) * d, lvl.start.y - Math.sin(aimAngle) * d, P, P, P, '#facc15');
            }
            pCircle(lvl.start.x - Math.cos(aimAngle) * backLen, lvl.start.y - Math.sin(aimAngle) * backLen, P * 2, P, '#f97316');
        }
    }

    function drawActivePixelTrail() {
        if (currentTrail.length < 2) return;
        ctx.save();
        for (let i = 1; i < currentTrail.length; i++) {
            const b = currentTrail[i];
            if (b.jump) continue;
            const ratio = i / currentTrail.length;
            const col = speedToColor(b.speed, b.g);
            const px = snap(b.x, P);
            const py = snap(b.y, P);

            // Outer stepped pixel bloom block
            ctx.globalAlpha = 0.22 * ratio;
            ctx.fillStyle = col;
            ctx.fillRect(px - P, py - P, P * 3, P * 3);

            // Crisp bright core pixel
            ctx.globalAlpha = 0.95 * (0.3 + 0.7 * ratio);
            ctx.fillStyle = ratio > 0.88 ? '#ffffff' : col;
            ctx.fillRect(px, py, P, P);
        }
        ctx.restore();
    }

    function drawEffects() {
        // Stepped pixel shockwaves
        for (const sw of shockwaves) {
            ctx.globalAlpha = clamp(sw.alpha, 0, 1);
            pRing(sw.x, sw.y, sw.r, P, sw.color, P, sw.phase, sw.rainbow);
        }
        ctx.globalAlpha = 1;

        // Crisp square pixels & cross-stars
        for (const p of particles) {
            ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
            if (p.star) {
                drawPixelCrossStar(p.x, p.y, 2, P, p.color, '#ffffff');
            } else {
                ctx.fillStyle = p.color;
                ctx.fillRect(snap(p.x, P), snap(p.y, P), p.sz, p.sz);
            }
        }
        ctx.globalAlpha = 1;

        // Orbitalion crisp 3×5 pixel bitmap callout badges
        for (const fl of floatLabels) {
            const fade = fl.life < 0.3 ? fl.life / 0.3 : 1;
            drawPixelLabel(fl.text, fl.x, fl.y, 2, fl.color, fade);
        }
    }

    function render(nowMs) {
        const nowSec = nowMs * 0.001;
        const lvl = getCurrentLevel();
        if (!lvl) return;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.imageSmoothingEnabled = false;
        drawDitheredSpaceBackdrop(nowSec, lvl);

        const shakeX = screenShake > 0 ? Math.round((Math.random() - 0.5) * screenShake) : 0;
        const shakeY = screenShake > 0 ? Math.round((Math.random() - 0.5) * screenShake) : 0;

        ctx.save();
        ctx.translate(Math.round(viewOffsetX + shakeX), Math.round(viewOffsetY + shakeY));
        ctx.scale(viewScale, viewScale);
        ctx.imageSmoothingEnabled = false;

        const simTime = phase === 'flying' ? flightTime : 0;

        drawSpacetimeMesh(lvl, simTime);
        drawNebulas(lvl, nowSec);
        drawCosmicEvents(nowSec);
        drawWormholes(lvl, nowSec);
        drawGhostTrails();
        drawAimOverlay(lvl);
        drawActivePixelTrail();
        drawBarrierAsteroids(lvl);
        drawBodies(lvl, simTime, nowSec);
        drawStarShards(lvl, nowSec);
        drawMissionElements(lvl, nowSec);
        drawLaunchPad(lvl, nowSec);

        if (phase === 'flying' && probe) {
            drawPixelProbe(probe.x, probe.y, Math.atan2(probe.vy, probe.vx), true);
        }

        drawEffects();
        ctx.restore();
    }

    // ----- HUD & MODALS -----
    function updateHud() {
        const lvl = getCurrentLevel();
        if (!lvl) return;

        if (sandboxMode) {
            sectorBadge.textContent = 'LAB';
            holeTitleHud.textContent = 'Gravity Sandbox';
            parHud.textContent = `${lvl.bodies.length} Bodies`;
        } else {
            const sec = SECTORS[lvl.sector - 1] || SECTORS[0];
            sectorBadge.textContent = `S-${sec.roman}`;
            holeTitleHud.textContent = `${lvl.id}/${LEVELS.length} · ${lvl.name}`;
            parHud.textContent = `Par ${lvl.par}`;
        }

        // Live Mission Objective Pill (for Sector IV special objectives)
        if (objPill && objText) {
            const obj = !sandboxMode && lvl.objective ? lvl.objective : null;
            if (!obj) {
                objPill.style.display = 'none';
            } else {
                objPill.style.display = 'inline-flex';
                let label = '';
                let lit = false;
                if (obj.type === 'orbit') {
                    const revs = Math.abs(objState.orbitSwept) / (Math.PI * 2);
                    label = `ORBIT ${revs.toFixed(1)}/${obj.targetRevs}.0`;
                    lit = revs >= 1;
                } else if (obj.type === 'collectAll') {
                    const got = objState.beaconsGot.filter(Boolean).length;
                    label = `BEACONS ${got}/${(lvl.beacons || []).length}`;
                    lit = got > 0;
                } else if (obj.type === 'slingshotEscape') {
                    label = objState.oberthUnlocked ? `BOOST ${Math.round(peakSpeed)} KM/S ✓` : `PEAK ${Math.round(peakSpeed)}/${obj.minSpeed}`;
                    lit = objState.oberthUnlocked;
                } else if (obj.type === 'checkpoints') {
                    label = `GATES ${objState.nextCp}/${(lvl.checkpoints || []).length}`;
                    lit = objState.nextCp > 0;
                } else if (obj.type === 'figure8') {
                    label = objState.moonRounded ? 'RETURN TO EARTH ✓' : 'ROUND FAR SIDE';
                    lit = objState.moonRounded;
                } else if (obj.type === 'dock') {
                    const curS = (phase === 'flying' && probe) ? Math.round(Math.hypot(probe.vx, probe.vy)) : Math.round(aimSpeed);
                    label = `DOCK ≤${obj.maxSpeed} (${curS})`;
                    lit = phase === 'flying' && curS <= obj.maxSpeed;
                }
                objText.textContent = label;
                objPill.classList.toggle('is-ready', lit);
            }
        }

        strokeHud.textContent = String(strokeCount);
        const litCount = collectedStars.filter(Boolean).length;
        starsHud.innerHTML = [0, 1, 2].map((i) =>
            `<i class="fa-solid fa-star ${i < litCount ? 'star-lit' : 'star-dim'}"></i>`
        ).join('');

        const { totalScore } = computeTourTotals();
        scoreHud.textContent = totalScore.toLocaleString();

        let deg = (aimAngle * 180) / Math.PI;
        while (deg > 180) deg -= 360;
        while (deg <= -180) deg += 360;
        angleHud.textContent = `${deg.toFixed(1)}°`;
        speedHud.textContent = `${Math.round(aimSpeed)}`;

        if (phase === 'flying') {
            launchBtnLabel.textContent = fastForward ? '2× ON' : '2× Fast';
            launchBtn.classList.toggle('is-active', fastForward);
        } else {
            launchBtnLabel.textContent = 'Launch';
            launchBtn.classList.remove('is-active');
        }

        lastAimBtn.disabled = !lastShot || phase !== 'aim';
        gridToggleBtn.classList.toggle('is-active', prefs.showGrid);
        aimModeLabel.textContent = prefs.aimMode === 'slingshot' ? 'Slingshot' : 'Direct';
        hintBtn.style.display = sandboxMode ? 'none' : '';
    }

    function openCourseMap() {
        const { totalScore, cleared, totalStars } = computeTourTotals();
        mapTotalScore.textContent = totalScore.toLocaleString();
        mapCleared.textContent = `${cleared} / ${LEVELS.length}`;
        mapStars.textContent = `${totalStars} / ${LEVELS.length * 3} ★`;

        mapSectors.innerHTML = '';
        for (const sec of SECTORS) {
            const secLevels = LEVELS.filter((l) => l.sector === sec.id);
            const block = document.createElement('div');
            block.className = 'os-sector-block';

            const secStars = secLevels.reduce((acc, l) => acc + ((progress.holes[String(l.id)] && progress.holes[String(l.id)].bestStars) || 0), 0);
            block.innerHTML = `
                <div class="os-sector-head">
                    <h4>Sector ${sec.roman} · ${sec.name}</h4>
                    <span>${secStars} / ${secLevels.length * 3} ★</span>
                </div>
                <div class="os-hole-grid"></div>
            `;
            const grid = block.querySelector('.os-hole-grid');
            for (const lvl of secLevels) {
                const rec = progress.holes[String(lvl.id)];
                const isCur = !sandboxMode && LEVELS[currentHoleIdx].id === lvl.id;
                const card = document.createElement('button');
                card.type = 'button';
                card.className = 'os-hole-card' + (isCur ? ' is-current' : '') + (rec && rec.cleared ? ' is-cleared' : '');
                const starsHtml = [0, 1, 2].map((i) =>
                    `<i class="fa-solid fa-star" style="color:${rec && i < rec.bestStars ? '#facc15' : '#475569'};opacity:${rec && i < rec.bestStars ? '1' : '0.35'};"></i>`
                ).join('');
                const bestTxt = rec && rec.cleared ? `Best ${rec.bestStrokes}` : 'Unplayed';
                const modeTag = lvl.modeBadge
                    ? `<span style="color:#38bdf8;font-size:0.58rem;border:1px solid rgba(56,189,248,0.45);padding:0 4px;border-radius:2px;">${lvl.modeBadge}</span>`
                    : `<span>Par ${lvl.par}</span>`;
                card.innerHTML = `
                    <div class="os-hole-card-top">
                        <span>M-${lvl.id}</span>
                        ${modeTag}
                    </div>
                    <div class="os-hole-card-name">${lvl.name}</div>
                    <div class="os-hole-card-foot">
                        <span>${starsHtml}</span>
                        <span style="color:${rec && rec.cleared ? '#34d399' : '#94a3b8'}">${bestTxt}</span>
                    </div>
                `;
                card.addEventListener('click', () => {
                    mapOverlay.classList.remove('active');
                    loadHole(lvl.id - 1, false);
                });
                grid.appendChild(card);
            }
            mapSectors.appendChild(block);
        }
        mapOverlay.classList.add('active');
    }

    // ----- SANDBOX INTERACTION -----
    function findSandboxTarget(wx, wy) {
        const lvl = sandboxLevel;
        if (Math.hypot(wx - lvl.start.x, wy - lvl.start.y) <= 28) return { kind: 'start' };
        if (Math.hypot(wx - lvl.gate.x, wy - lvl.gate.y) <= GATE_R + 10) return { kind: 'gate' };
        for (let i = lvl.bodies.length - 1; i >= 0; i--) {
            if (Math.hypot(wx - lvl.bodies[i].x, wy - lvl.bodies[i].y) <= lvl.bodies[i].r + 12) return { kind: 'body', index: i };
        }
        for (let i = (lvl.asteroids || []).length - 1; i >= 0; i--) {
            if (Math.hypot(wx - lvl.asteroids[i].x, wy - lvl.asteroids[i].y) <= lvl.asteroids[i].r + 10) return { kind: 'asteroid', index: i };
        }
        for (let i = (lvl.nebulas || []).length - 1; i >= 0; i--) {
            if (Math.hypot(wx - lvl.nebulas[i].x, wy - lvl.nebulas[i].y) <= lvl.nebulas[i].r) return { kind: 'nebula', index: i };
        }
        return null;
    }

    function handleSandboxClick(wx, wy) {
        const x = clamp(Math.round(wx), 40, WORLD_W - 40);
        const y = clamp(Math.round(wy), 40, WORLD_H - 40);
        const styles = ['saturn', 'jupiter', 'mars', 'uranus', 'neptune'];

        if (sandboxTool === 'planet') {
            const st = styles[sandboxLevel.bodies.length % styles.length];
            sandboxLevel.bodies.push({ x, y, r: 48, mu: 13.5e6, type: 'planet', style: st, label: st.toUpperCase(), rings: st === 'saturn' });
            previewCache.key = '';
            updateHud();
            sfxAimTick();
        } else if (sandboxTool === 'blackhole') {
            sandboxLevel.bodies.push({ x, y, r: 27, mu: 20.5e6, type: 'blackhole', label: 'SINGULARITY' });
            previewCache.key = '';
            updateHud();
            sfxAimTick();
        } else if (sandboxTool === 'repulsor') {
            sandboxLevel.bodies.push({ x, y, r: 35, mu: 6.5e6, type: 'repulsor', label: 'MAGNETAR' });
            previewCache.key = '';
            updateHud();
            sfxAimTick();
        } else if (sandboxTool === 'nebula') {
            if (!sandboxLevel.nebulas) sandboxLevel.nebulas = [];
            sandboxLevel.nebulas.push({ x, y, r: 105, drag: 0.9 });
            previewCache.key = '';
            sfxAimTick();
        } else if (sandboxTool === 'asteroid') {
            if (!sandboxLevel.asteroids) sandboxLevel.asteroids = [];
            sandboxLevel.asteroids.push({ x, y, r: 26 });
            previewCache.key = '';
            sfxAimTick();
        } else if (sandboxTool === 'delete') {
            const hit = findSandboxTarget(wx, wy);
            if (!hit) return;
            if (hit.kind === 'body') sandboxLevel.bodies.splice(hit.index, 1);
            else if (hit.kind === 'asteroid') sandboxLevel.asteroids.splice(hit.index, 1);
            else if (hit.kind === 'nebula') sandboxLevel.nebulas.splice(hit.index, 1);
            previewCache.key = '';
            updateHud();
            sfxAimTick();
        }
    }

    // ----- POINTER CONTROLS (Events Hit-Test First, Then Aim/Launch) -----
    function updateAimFromPointer(wx, wy) {
        const lvl = getCurrentLevel();
        if (!lvl) return;
        let dx, dy;
        if (prefs.aimMode === 'slingshot') {
            const nearPad = Math.hypot(drag.startWorldX - lvl.start.x, drag.startWorldY - lvl.start.y) < 95;
            const ox = nearPad ? lvl.start.x : drag.startWorldX;
            const oy = nearPad ? lvl.start.y : drag.startWorldY;
            dx = ox - wx;
            dy = oy - wy;
        } else {
            dx = wx - lvl.start.x;
            dy = wy - lvl.start.y;
        }
        const dist = Math.hypot(dx, dy);
        if (dist < 10) return;
        aimAngle = Math.atan2(dy, dx);
        const norm = clamp((dist - 14) / 210, 0, 1);
        aimSpeed = V_MIN + norm * (V_MAX - V_MIN);
        previewCache.key = '';
        updateHud();
    }

    function anyModalOpen() {
        return winOverlay.classList.contains('active') || mapOverlay.classList.contains('active') ||
            helpOverlay.classList.contains('active') || achOverlay.classList.contains('active');
    }

    canvas.addEventListener('pointerdown', (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        if (anyModalOpen()) return;
        e.preventDefault();
        const w = clientToWorld(e.clientX, e.clientY);

        // 1. Check Orbitalion interactive cosmic events FIRST! (Never misfires your probe!)
        const evIdx = findCosmicEventAt(w.x, w.y);
        if (evIdx >= 0) {
            triggerCosmicEntity(cosmicEntities[evIdx], evIdx);
            return;
        }

        canvas.setPointerCapture(e.pointerId);

        if (sandboxMode && sandboxTool !== 'aim') {
            if (phase === 'flying') prepareNextShot(false);
            if (sandboxTool === 'move') sandboxDraggingItem = findSandboxTarget(w.x, w.y);
            else handleSandboxClick(w.x, w.y);
            return;
        }

        if (phase === 'flying') {
            fastForward = !fastForward;
            updateHud();
            return;
        }
        if (phase !== 'aim') return;

        drag.active = true;
        drag.pointerId = e.pointerId;
        drag.startWorldX = w.x;
        drag.startWorldY = w.y;
        drag.curWorldX = w.x;
        drag.curWorldY = w.y;
        drag.moved = false;

        if (prefs.aimMode === 'direct') updateAimFromPointer(w.x, w.y);
    });

    canvas.addEventListener('pointermove', (e) => {
        const w = clientToWorld(e.clientX, e.clientY);

        // Hover cursor over clickable Orbitalion cosmic events
        if (!drag.active && !sandboxDraggingItem) {
            document.body.classList.toggle('event-hover', findCosmicEventAt(w.x, w.y) >= 0);
        }

        if (sandboxMode && sandboxTool === 'move' && sandboxDraggingItem) {
            const cx = clamp(Math.round(w.x), 35, WORLD_W - 35);
            const cy = clamp(Math.round(w.y), 35, WORLD_H - 35);
            if (sandboxDraggingItem.kind === 'start') { sandboxLevel.start.x = cx; sandboxLevel.start.y = cy; }
            else if (sandboxDraggingItem.kind === 'gate') { sandboxLevel.gate.x = cx; sandboxLevel.gate.y = cy; }
            else if (sandboxDraggingItem.kind === 'body' && sandboxLevel.bodies[sandboxDraggingItem.index]) {
                sandboxLevel.bodies[sandboxDraggingItem.index].x = cx; sandboxLevel.bodies[sandboxDraggingItem.index].y = cy;
            } else if (sandboxDraggingItem.kind === 'asteroid' && sandboxLevel.asteroids[sandboxDraggingItem.index]) {
                sandboxLevel.asteroids[sandboxDraggingItem.index].x = cx; sandboxLevel.asteroids[sandboxDraggingItem.index].y = cy;
            } else if (sandboxDraggingItem.kind === 'nebula' && sandboxLevel.nebulas[sandboxDraggingItem.index]) {
                sandboxLevel.nebulas[sandboxDraggingItem.index].x = cx; sandboxLevel.nebulas[sandboxDraggingItem.index].y = cy;
            }
            previewCache.key = '';
            return;
        }

        if (!drag.active || e.pointerId !== drag.pointerId) return;
        drag.curWorldX = w.x;
        drag.curWorldY = w.y;
        if (Math.hypot(w.x - drag.startWorldX, w.y - drag.startWorldY) > 10) {
            drag.moved = true;
            updateAimFromPointer(w.x, w.y);
        }
    });

    canvas.addEventListener('pointerup', (e) => {
        if (sandboxDraggingItem) { sandboxDraggingItem = null; return; }
        if (!drag.active || e.pointerId !== drag.pointerId) return;
        drag.active = false;
        drag.pointerId = null;
        if (drag.moved && phase === 'aim') launchProbe();
    });

    canvas.addEventListener('pointercancel', () => {
        drag.active = false;
        drag.pointerId = null;
        sandboxDraggingItem = null;
    });

    canvas.addEventListener('wheel', (e) => {
        if (phase !== 'aim') return;
        e.preventDefault();
        aimSpeed = clamp(aimSpeed + (e.deltaY < 0 ? 6 : -6), V_MIN, V_MAX);
        previewCache.key = '';
        updateHud();
    }, { passive: false });

    // ----- BUTTON & KEYBOARD WIRING -----
    function nudgeAngle(degDelta) {
        if (phase !== 'aim') return;
        aimAngle += (degDelta * Math.PI) / 180;
        previewCache.key = '';
        updateHud();
        sfxAimTick();
    }

    function nudgeSpeed(delta) {
        if (phase !== 'aim') return;
        aimSpeed = clamp(aimSpeed + delta, V_MIN, V_MAX);
        previewCache.key = '';
        updateHud();
        sfxAimTick();
    }

    angMinusBtn.addEventListener('click', () => nudgeAngle(-1));
    angPlusBtn.addEventListener('click', () => nudgeAngle(1));
    spdMinusBtn.addEventListener('click', () => nudgeSpeed(-8));
    spdPlusBtn.addEventListener('click', () => nudgeSpeed(8));

    launchBtn.addEventListener('click', () => {
        if (phase === 'aim') launchProbe();
        else if (phase === 'flying') { fastForward = !fastForward; updateHud(); }
    });

    recallBtn.addEventListener('click', () => {
        if (phase === 'flying') prepareNextShot(true);
        else if (phase === 'aim' && !sandboxMode) loadHole(currentHoleIdx, false);
        else if (sandboxMode) { ghostTrails = []; currentTrail = []; prepareNextShot(false); }
    });

    lastAimBtn.addEventListener('click', () => {
        if (!lastShot || phase !== 'aim') return;
        aimAngle = lastShot.ang;
        aimSpeed = lastShot.spd;
        previewCache.key = '';
        updateHud();
        sfxAimTick();
    });

    gridToggleBtn.addEventListener('click', () => {
        prefs.showGrid = !prefs.showGrid;
        savePrefs();
        updateHud();
    });

    aimModeBtn.addEventListener('click', () => {
        prefs.aimMode = prefs.aimMode === 'slingshot' ? 'direct' : 'slingshot';
        savePrefs();
        updateHud();
        showCallout(prefs.aimMode === 'slingshot'
            ? 'SLINGSHOT AIM — Pull back like a bowstring and release to launch'
            : 'DIRECT AIM — Point toward your launch bearing and release', 3200);
    });

    hintBtn.addEventListener('click', () => {
        if (sandboxMode) return;
        showHint = !showHint;
        hintBtn.classList.toggle('is-active', showHint);
        if (showHint) {
            const lvl = getCurrentLevel();
            showCallout(`FLIGHT COMPUTER BEARING: ${lvl.hint.ang}° AT ${lvl.hint.spd} KM/S`, 4200);
        }
    });

    sandboxToggleBtn.addEventListener('click', () => {
        if (sandboxMode) loadHole(currentHoleIdx, false);
        else enterSandbox();
    });

    sandboxBar.querySelectorAll('[data-tool]').forEach((btn) => {
        btn.addEventListener('click', () => {
            sandboxTool = btn.dataset.tool;
            sandboxBar.querySelectorAll('[data-tool]').forEach((b) => b.classList.toggle('selected', b === btn));
        });
    });

    sbPresetBtn.addEventListener('click', () => {
        sandboxPresetIdx = (sandboxPresetIdx + 1) % SANDBOX_PRESETS.length;
        sandboxLevel = cloneLevel(SANDBOX_PRESETS[sandboxPresetIdx]);
        ghostTrails = [];
        currentTrail = [];
        prepareNextShot(false);
        showCallout(`SANDBOX PRESET: ${sandboxLevel.name.toUpperCase()}`, 2800);
    });

    sbClearBtn.addEventListener('click', () => {
        sandboxLevel.bodies = [];
        sandboxLevel.asteroids = [];
        sandboxLevel.nebulas = [];
        ghostTrails = [];
        currentTrail = [];
        prepareNextShot(false);
    });

    holePickerBtn.addEventListener('click', openCourseMap);
    closeMapBtn.addEventListener('click', () => mapOverlay.classList.remove('active'));
    mapSandboxBtn.addEventListener('click', enterSandbox);
    resetProgressBtn.addEventListener('click', () => {
        if (!window.confirm('Reset all 18-hole Galactic Tour scores, stars, and patches?')) return;
        progress = { holes: {}, lastHole: 0, achievements: {}, eventBonus: 0, eventsTriggered: 0 };
        writeJSON(STORAGE_PROGRESS, progress);
        writeScalar(STORAGE_HIGHSCORE, 0);
        updateAchHud();
        mapOverlay.classList.remove('active');
        loadHole(0, false);
    });

    achBtn.addEventListener('click', openAchModal);
    closeAchBtn.addEventListener('click', () => achOverlay.classList.remove('active'));
    helpBtn.addEventListener('click', () => helpOverlay.classList.toggle('active'));
    closeHelpBtn.addEventListener('click', () => helpOverlay.classList.remove('active'));

    muteBtn.addEventListener('click', () => {
        if (window.CG && typeof CG.setMuted === 'function') {
            CG.setMuted(!CG.isMuted());
            syncMuteUI();
        }
    });
    if (window.CG && typeof CG.onMuteChange === 'function') {
        CG.onMuteChange(syncMuteUI);
    }

    nextHoleBtn.addEventListener('click', () => { winOverlay.classList.remove('active'); loadHole(currentHoleIdx + 1, false); });
    replayHoleBtn.addEventListener('click', () => { winOverlay.classList.remove('active'); loadHole(currentHoleIdx, false); });
    winMapBtn.addEventListener('click', () => { winOverlay.classList.remove('active'); openCourseMap(); });

    mapOverlay.addEventListener('click', (e) => { if (e.target === mapOverlay) mapOverlay.classList.remove('active'); });
    helpOverlay.addEventListener('click', (e) => { if (e.target === helpOverlay) helpOverlay.classList.remove('active'); });
    achOverlay.addEventListener('click', (e) => { if (e.target === achOverlay) achOverlay.classList.remove('active'); });

    window.addEventListener('keydown', (e) => {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
        if (e.key === 'Escape') {
            winOverlay.classList.remove('active');
            mapOverlay.classList.remove('active');
            helpOverlay.classList.remove('active');
            achOverlay.classList.remove('active');
            return;
        }
        if (anyModalOpen()) {
            if ((e.key === 'Enter' || e.key === ' ') && winOverlay.classList.contains('active')) {
                e.preventDefault();
                nextHoleBtn.click();
            }
            return;
        }
        const fine = e.shiftKey;
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { e.preventDefault(); nudgeAngle(fine ? -0.25 : -1.5); }
        else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { e.preventDefault(); nudgeAngle(fine ? 0.25 : 1.5); }
        else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { e.preventDefault(); nudgeSpeed(fine ? 2 : 10); }
        else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { e.preventDefault(); nudgeSpeed(fine ? -2 : -10); }
        else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); launchBtn.click(); }
        else if (e.key === 'r' || e.key === 'R') { e.preventDefault(); recallBtn.click(); }
        else if (e.key === 'l' || e.key === 'L') { e.preventDefault(); lastAimBtn.click(); }
        else if (e.key === 'g' || e.key === 'G') { e.preventDefault(); gridToggleBtn.click(); }
        else if (e.key === 'm' || e.key === 'M') { e.preventDefault(); aimModeBtn.click(); }
        else if (e.key === 'h' || e.key === 'H') { e.preventDefault(); hintBtn.click(); }
        else if (e.key === '[') loadHole(currentHoleIdx - 1, false);
        else if (e.key === ']') loadHole(currentHoleIdx + 1, false);
    });

    // ----- MAIN LOOP -----
    const FIXED_STEP = 1000 / 60;
    let lastTs = 0;
    let accum = 0;

    let hudTick = 0;

    function loop(ts) {
        if (!lastTs) lastTs = ts;
        const dtMs = Math.min(80, Math.max(0, ts - lastTs));
        lastTs = ts;
        accum += dtMs;
        const nowSec = ts * 0.001;
        while (accum >= FIXED_STEP) {
            stepPhysics();
            updateEffects(FIXED_STEP / 1000, nowSec);
            accum -= FIXED_STEP;
        }
        if (phase === 'flying' && !sandboxMode && activeLevel && activeLevel.objective) {
            hudTick++;
            if (hudTick % 6 === 0) updateHud();
        }
        render(ts);
        requestAnimationFrame(loop);
    }

    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', () => setTimeout(resize, 120));

    syncMuteUI();
    updateAchHud();
    loadHole(currentHoleIdx, false);
    requestAnimationFrame(loop);
})();
