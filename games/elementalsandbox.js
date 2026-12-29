(() => {
    'use strict';

    // --- Multiplayer State (declared at top to avoid TDZ during boot) ---
    const MP_WIDTH = 240;
    const MP_HEIGHT = 160;
    const MP_CURSOR_COLORS = ['#38bdf8', '#f472b6', '#facc15', '#34d399'];
    const mp = {
        active: false,
        mode: 'coop',
        isHost: false,
        localId: 'local',
        playerIndex: 0,
        playerCount: 2,
        players: [], // [{ id, name, color, reactions, discoveries: Set }]
        rng: null,
        remoteCursors: new Map(), // peerId -> { x, y, mat, painting, color, name, seenAt }
        lastCursorSentAt: 0,
        lastResyncAt: 0,
        lastHudSyncAt: 0,
        jamDurationSec: 0,
        jamRemainingMs: 0,
        matchOver: false,
        savedUnlocked: null,
        savedAchievements: null,
        savedBg: null
    };

    function isMpActive() {
        return Boolean(mp.active || (window.CGMP && typeof CGMP.isActive === 'function' && CGMP.isActive()));
    }

    function simRandom() {
        return (mp.active && typeof mp.rng === 'function') ? mp.rng() : Math.random();
    }

    const SAVE_KEY = 'elemental_sandbox_discoveries';
    const BACKGROUND_KEY = 'elemental_sandbox_background';
    const AIR = 0;
    const SKY_PIXEL_SIZE = 4;
    const TREE_MAX_HEIGHT = 32;
    const BRANCH_MAX_LENGTH = 7;
    const CROWN_BRANCH_OFFSET = 8;
    const WORLD_DAY_TICKS = 2400;
    const BACKGROUNDS = new Set(['meadow', 'ocean', 'desert', 'aurora']);
    const TICK_MS = 60;
    const MATERIALS = [
        { id: 'sand', name: 'Sand', color: '#e8c477', type: 'powder', icon: 'fa-mound', starter: true },
        { id: 'water', name: 'Water', color: '#55aee8', type: 'liquid', icon: 'fa-droplet', starter: true },
        { id: 'stone', name: 'Stone', color: '#8b98a1', type: 'solid', icon: 'fa-cube', starter: true },
        { id: 'soil', name: 'Soil', color: '#806044', type: 'powder', icon: 'fa-mountain-sun', starter: true },
        { id: 'seed', name: 'Seed', color: '#aed06e', type: 'powder', icon: 'fa-seedling', starter: true },
        { id: 'fire', name: 'Fire', color: '#ff7044', type: 'gas', icon: 'fa-fire', starter: true },
        { id: 'iron', name: 'Iron', color: '#aeb8c1', type: 'solid', icon: 'fa-cubes-stacked', starter: true },
        { id: 'snow', name: 'Snow', color: '#e1f1f1', type: 'powder', icon: 'fa-snowflake', starter: true },
        { id: 'oil', name: 'Oil', color: '#b88a42', type: 'liquid', icon: 'fa-oil-well', starter: true },
        { id: 'acid', name: 'Acid', color: '#b2d64b', type: 'liquid', icon: 'fa-flask', starter: true },
        { id: 'grass', name: 'Grass', color: '#62a94f', type: 'solid', icon: 'fa-seedling', starter: true },
        { id: 'mud', name: 'Mud', color: '#98734f', type: 'powder', icon: 'fa-water', unlock: 'Let water soak into soil.' },
        { id: 'wood', name: 'Wood', color: '#9b6845', type: 'solid', icon: 'fa-tree', unlock: 'Grow a seed in mud.' },
        { id: 'leaves', name: 'Leaves', color: '#5ab26a', type: 'solid', icon: 'fa-leaf', unlock: 'Grow a tree tall enough to branch.' },
        { id: 'flower', name: 'Wildflower', color: '#f1a4c7', type: 'solid', icon: 'fa-spa', unlock: 'Let moist grass bloom in daylight.' },
        { id: 'steam', name: 'Steam', color: '#b8e3df', type: 'gas', icon: 'fa-cloud', unlock: 'Evaporate water beside fire or lava.' },
        { id: 'ice', name: 'Ice', color: '#9eddf2', type: 'solid', icon: 'fa-icicles', unlock: 'Freeze water beside snow.' },
        { id: 'steel', name: 'Steel', color: '#d3e2e8', type: 'solid', icon: 'fa-shield-halved', unlock: 'Keep iron beside fire until it tempers.' },
        { id: 'glass', name: 'Glass', color: '#93e4e6', type: 'solid', icon: 'fa-gem', unlock: 'Melt sand beside fire.' },
        { id: 'brick', name: 'Brick', color: '#ba7359', type: 'solid', icon: 'fa-cubes', unlock: 'Bake mud beside fire.' },
        { id: 'lava', name: 'Lava', color: '#f05a32', type: 'liquid', icon: 'fa-volcano', unlock: 'Heat stone beside fire.' },
        { id: 'obsidian', name: 'Obsidian', color: '#59476f', type: 'solid', icon: 'fa-gem', unlock: 'Cool lava with water.' },
        { id: 'ash', name: 'Ash', color: '#87827d', type: 'powder', icon: 'fa-cloud', unlock: 'Let fire consume wood or leaves.' },
        { id: 'charcoal', name: 'Charcoal', color: '#413d3b', type: 'powder', icon: 'fa-fire-flame-curved', unlock: 'Heat wood near a flame.' },
        { id: 'smoke', name: 'Smoke', color: '#7d858a', type: 'gas', icon: 'fa-smog', unlock: 'Let a fire consume charcoal or leaves.' },
        { id: 'moss', name: 'Moss', color: '#77965a', type: 'solid', icon: 'fa-leaf', unlock: 'Keep stone wet long enough for moss to grow.' },
        { id: 'rust', name: 'Rust', color: '#ad573b', type: 'powder', icon: 'fa-gears', unlock: 'Corrode iron with acid.' },
        { id: 'dust', name: 'Dust', color: '#a5977f', type: 'powder', icon: 'fa-wind', unlock: 'Dissolve stone with acid.' }
    ];
    const ACHIEVEMENTS = [
        { id: 'first-discovery', name: 'Curious Mind', description: 'Discover your first new material.', icon: 'fa-lightbulb' },
        { id: 'first-tree', name: 'Rooted', description: 'Grow a seed into a tree.', icon: 'fa-tree' },
        { id: 'leafy-canopy', name: 'Room to Grow', description: 'Grow a tree with a leafy canopy.', icon: 'fa-leaf' },
        { id: 'five-elements', name: 'Mixing Things Up', description: 'Discover five new materials.', icon: 'fa-flask' },
        { id: 'fire-tender', name: 'Fire Tender', description: 'Make charcoal from wood.', icon: 'fa-fire' },
        { id: 'deep-freeze', name: 'Cold Snap', description: 'Turn water into ice.', icon: 'fa-snowflake' },
        { id: 'ecosystem', name: 'Little Ecosystem', description: 'Grow moss on wet stone.', icon: 'fa-seedling' },
        { id: 'mega-canopy', name: 'Forest Giant', description: 'Grow a tree tall enough to spread a giant canopy.', icon: 'fa-tree' },
        { id: 'wildflower', name: 'In Full Bloom', description: 'Let a wildflower bloom beside thriving grass.', icon: 'fa-spa' },
        { id: 'master-alchemist', name: 'Master Alchemist', description: 'Discover every material.', icon: 'fa-award' },
        { id: 'corrosion', name: 'Chemical Reaction', description: 'Corrode a material with acid.', icon: 'fa-vial' }
    ];
    const DISCOVERABLE = MATERIALS.filter(material => material.unlock);
    const MATERIAL_CODE = Object.fromEntries(MATERIALS.map((material, index) => [material.id, index + 1]));
    const COLORS = MATERIALS.map(material => parseColor(material.color));
    const ROOTED_GROUND = new Set(['soil', 'mud', 'grass', 'moss'].map(id => MATERIAL_CODE[id]));
    const BURNABLE = new Set(['leaves', 'flower', 'charcoal', 'oil'].map(id => MATERIAL_CODE[id]));
    const FIRE_ANCHORS = new Set(['sand', 'water', 'stone', 'mud', 'iron', 'wood', 'leaves', 'flower', 'charcoal', 'moss', 'oil'].map(id => MATERIAL_CODE[id]));
    const WATER_CODE = MATERIAL_CODE.water;
    const SKY_PALETTES = {
        meadow: { day: ['#70b5d5', '#f0d39d', '#88bdc2'], night: ['#11182f', '#33384f', '#253549'], twilight: '#e89178', hills: '#344f48' },
        ocean: { day: ['#4c9fcb', '#80d4d0', '#4b98a5'], night: ['#09152d', '#17334b', '#164456'], twilight: '#ed987a', hills: '#164b5b' },
        desert: { day: ['#bb7b78', '#ffd38f', '#d99969'], night: ['#17172e', '#433553', '#46334a'], twilight: '#ff9d72', hills: '#68464a' },
        aurora: { day: ['#628db5', '#b6a8bb', '#557c91'], night: ['#0c1430', '#242e50', '#172c46'], twilight: '#ad82c6', hills: '#223451' }
    };
    const canvas = document.getElementById('world');
    const context = canvas.getContext('2d', { alpha: true });
    const cursorCanvas = document.getElementById('mp-cursors');
    const cursorContext = cursorCanvas ? cursorCanvas.getContext('2d') : null;
    const skyCanvas = document.getElementById('sky');
    const skyContext = skyCanvas.getContext('2d', { alpha: true });
    const palette = document.getElementById('palette');
    const statusMessage = document.getElementById('status-message');
    const pauseButton = document.getElementById('pause-button');
    const brushInput = document.getElementById('brush-size');
    const brushValue = document.getElementById('brush-value');
    const speedSelect = document.getElementById('speed-select');
    const backgroundSelect = document.getElementById('background-select');
    const worldTimeLabel = document.getElementById('world-time');
    const timeIcon = document.getElementById('time-icon');
    const progressTrack = document.getElementById('progress-track');
    const progressDialog = document.getElementById('progress-dialog');
    const achievementList = document.getElementById('achievement-list');
    const achievementStack = document.getElementById('achievement-stack');
    const unlocked = new Set(MATERIALS.filter(material => material.starter).map(material => material.id));
    const earnedAchievements = new Set();
    const achievementQueue = [];

    let WIDTH = 0;
    let HEIGHT = 0;
    let SIZE = 0;
    let image;
    let grid = new Uint8Array(0);
    let age = new Uint16Array(0);
    let heat = new Uint16Array(0);
    let fuel = new Uint8Array(0);
    let treeStage = new Uint8Array(0);
    const LIQUID_DISPERSION = { water: 7, acid: 5, oil: 3, lava: 1 };
    const LIQUID_DENSITY = {
        [MATERIAL_CODE.oil]: 1,
        [MATERIAL_CODE.water]: 2,
        [MATERIAL_CODE.acid]: 3,
        [MATERIAL_CODE.lava]: 4
    };

    let treeBranch = new Int8Array(0);
    let flowDir = new Int8Array(0);
    let processed = new Uint8Array(0);
    let owner = new Int8Array(0);
    let selectedMaterial = 'sand';
    let paused = false;
    let painting = false;
    let lastPoint = null;
    let brushSize = Number(brushInput.value);
    let tickNumber = 0;
    let accumulator = 0;
    let lastFrameTime = 0;
    let lastStatsTime = 0;
    let showingAchievement = false;
    let worldTimeTicks = Math.round(WORLD_DAY_TICKS * 0.28);
    let skyWidth = 0;
    let skyHeight = 0;
    let skyScale = 1;
    let stars = [];
    let clouds = [];
    let lastDisplayedMinute = -1;

    function parseColor(hex) {
        return [
            Number.parseInt(hex.slice(1, 3), 16),
            Number.parseInt(hex.slice(3, 5), 16),
            Number.parseInt(hex.slice(5, 7), 16)
        ];
    }

    function mixColor(from, to, amount) {
        const start = parseColor(from);
        const end = parseColor(to);
        return `rgb(${start.map((channel, index) => Math.round(channel + (end[index] - channel) * amount)).join(',')})`;
    }

    function smoothstep(value) {
        const t = Math.max(0, Math.min(1, value));
        return t * t * (3 - 2 * t);
    }

    function currentElevation() {
        return Math.sin((worldTimeTicks / WORLD_DAY_TICKS - 0.25) * Math.PI * 2);
    }

    function currentDaylight() {
        return smoothstep((currentElevation() + 0.12) / 0.52);
    }

    function resizeSky() {
        skyScale = SKY_PIXEL_SIZE;
        skyWidth = Math.ceil(window.innerWidth / skyScale);
        skyHeight = Math.ceil(window.innerHeight / skyScale);
        skyCanvas.width = skyWidth;
        skyCanvas.height = skyHeight;
        skyContext.setTransform(1, 0, 0, 1, 0, 0);

        let seed = 12091;
        const random = () => {
            seed = (seed * 16807) % 2147483647;
            return (seed - 1) / 2147483646;
        };
        stars = Array.from({ length: 95 }, () => ({
            x: random(),
            y: random() * 0.7,
            radius: 0.6 + random() * 1.25,
            twinkle: random() * Math.PI * 2
        }));
        clouds = Array.from({ length: 6 }, (_, index) => ({
            x: random(),
            y: 0.14 + random() * 0.32,
            size: 0.65 + random() * 0.85,
            speed: 0.004 + random() * 0.008,
            shade: index % 2
        }));
        renderSky(performance.now());
    }

    function drawCloud(x, y, size, color) {
        const width = 112 / skyScale * size;
        const height = 28 / skyScale * size;
        skyContext.fillStyle = color;
        skyContext.beginPath();
        skyContext.ellipse(x, y, width * 0.45, height * 0.48, 0, 0, Math.PI * 2);
        skyContext.ellipse(x - width * 0.2, y + height * 0.03, width * 0.24, height * 0.38, 0, 0, Math.PI * 2);
        skyContext.ellipse(x + width * 0.03, y - height * 0.32, width * 0.24, height * 0.57, 0, 0, Math.PI * 2);
        skyContext.ellipse(x + width * 0.27, y - height * 0.12, width * 0.25, height * 0.43, 0, 0, Math.PI * 2);
        skyContext.fill();
    }

    function drawCelestialBody(phase, isSun, time, skyStart) {
        let progress = isSun
            ? (phase - 0.25) / 0.5
            : (phase >= 0.75 ? phase - 0.75 : phase + 0.25) / 0.5;
        if (!isSun && phase < 0.75 && phase > 0.67) progress -= 2;
        if (progress < -0.08 || progress > 1.08) return;
        const elevation = Math.sin(progress * Math.PI);
        const opacity = smoothstep(elevation / 0.18);
        if (opacity <= 0) return;
        const radius = Math.max(4, Math.min(7, skyWidth * 0.022));
        const x = progress * (skyWidth + radius * 2) - radius;
        const y = skyStart + (skyHeight - skyStart) * (0.82 - elevation * 0.62);
        skyContext.globalAlpha = opacity;
        const glow = skyContext.createRadialGradient(x, y, radius * 0.5, x, y, radius * 4);
        glow.addColorStop(0, isSun ? 'rgba(255,218,133,0.28)' : 'rgba(203,219,255,0.16)');
        glow.addColorStop(1, 'rgba(255,255,255,0)');
        skyContext.fillStyle = glow;
        skyContext.beginPath();
        skyContext.arc(x, y, radius * 4, 0, Math.PI * 2);
        skyContext.fill();

        if (isSun) {
            const sun = skyContext.createRadialGradient(x - radius * 0.28, y - radius * 0.3, radius * 0.08, x, y, radius);
            sun.addColorStop(0, '#fff8d8');
            sun.addColorStop(0.65, '#ffe49a');
            sun.addColorStop(1, '#ffb64f');
            skyContext.fillStyle = sun;
            skyContext.beginPath();
            skyContext.arc(x, y, radius, 0, Math.PI * 2);
            skyContext.fill();
            skyContext.strokeStyle = 'rgba(255,230,167,0.54)';
            skyContext.lineWidth = 2;
            skyContext.beginPath();
            skyContext.arc(x, y, radius + 4 + Math.sin(time / 500) * 1.4, 0, Math.PI * 2);
            skyContext.stroke();
            skyContext.globalAlpha = 1;
            return;
        }

        skyContext.fillStyle = '#edf1e8';
        skyContext.beginPath();
        skyContext.arc(x, y, radius * 0.82, 0, Math.PI * 2);
        skyContext.fill();
        skyContext.fillStyle = '#d2dbdc';
        skyContext.beginPath();
        skyContext.arc(x - radius * 0.25, y - radius * 0.14, radius * 0.15, 0, Math.PI * 2);
        skyContext.arc(x + radius * 0.3, y + radius * 0.21, radius * 0.1, 0, Math.PI * 2);
        skyContext.arc(x + radius * 0.12, y - radius * 0.38, radius * 0.08, 0, Math.PI * 2);
        skyContext.fill();
        skyContext.globalAlpha = 1;
    }

    function renderSky(time) {
        if (!skyWidth || !skyHeight) return;
        const phase = worldTimeTicks / WORLD_DAY_TICKS;
        const elevation = currentElevation();
        const daylight = currentDaylight();
        const twilight = Math.max(0, 1 - Math.abs(elevation) / 0.55);
        const skyStart = Math.min(skyHeight * 0.55, (document.querySelector('.topbar').getBoundingClientRect().bottom + 10) / skyScale);
        const palette = SKY_PALETTES[backgroundSelect.value] || SKY_PALETTES.meadow;
        const top = mixColor(palette.night[0], palette.day[0], daylight);
        const horizon = mixColor(palette.night[1], palette.day[1], daylight);
        const ground = mixColor(palette.night[2], palette.day[2], daylight);
        const gradient = skyContext.createLinearGradient(0, 0, 0, skyHeight);
        gradient.addColorStop(0, top);
        gradient.addColorStop(0.66, horizon);
        gradient.addColorStop(1, ground);
        skyContext.clearRect(0, 0, skyWidth, skyHeight);
        skyContext.fillStyle = gradient;
        skyContext.fillRect(0, 0, skyWidth, skyHeight);

        if (twilight > 0) {
            const glow = skyContext.createLinearGradient(0, skyHeight * 0.48, 0, skyHeight * 0.9);
            glow.addColorStop(0, 'rgba(0,0,0,0)');
            glow.addColorStop(0.5, `${mixColor(palette.night[1], palette.twilight, twilight)}`);
            glow.addColorStop(1, 'rgba(0,0,0,0)');
            skyContext.globalAlpha = twilight * 0.24;
            skyContext.fillStyle = glow;
            skyContext.fillRect(0, skyHeight * 0.4, skyWidth, skyHeight * 0.48);
            skyContext.globalAlpha = 1;
        }

        const starOpacity = Math.pow(1 - daylight, 1.35);
        if (starOpacity > 0.015) {
            for (const star of stars) {
                const twinkle = 0.62 + Math.sin(time * 0.002 + star.twinkle) * 0.32;
                skyContext.globalAlpha = starOpacity * twinkle;
                skyContext.fillStyle = '#fff6d8';
                skyContext.beginPath();
                skyContext.arc(star.x * skyWidth, star.y * skyHeight, star.radius, 0, Math.PI * 2);
                skyContext.fill();
            }
            skyContext.globalAlpha = 1;
        }

        drawCelestialBody(phase, true, time, skyStart);

        drawCelestialBody(phase, false, time, skyStart);
        for (const cloud of clouds) {
            const width = 112 / skyScale * cloud.size;
            const x = ((cloud.x * (skyWidth + width) + time * cloud.speed / skyScale) % (skyWidth + width)) - width / 2;
            const cloudAlpha = 0.13 + daylight * 0.55;
            drawCloud(x, skyStart + cloud.y * (skyHeight - skyStart), cloud.size,
                cloud.shade ? `rgba(255,255,255,${cloudAlpha * 0.72})` : `rgba(244,248,235,${cloudAlpha})`);
        }

        skyContext.globalAlpha = 0.17 + daylight * 0.12;
        skyContext.fillStyle = palette.hills;
        skyContext.beginPath();
        skyContext.moveTo(0, skyHeight * 0.88);
        skyContext.quadraticCurveTo(skyWidth * 0.18, skyHeight * 0.79, skyWidth * 0.34, skyHeight * 0.88);
        skyContext.quadraticCurveTo(skyWidth * 0.6, skyHeight * 0.98, skyWidth * 0.78, skyHeight * 0.85);
        skyContext.quadraticCurveTo(skyWidth * 0.92, skyHeight * 0.8, skyWidth, skyHeight * 0.87);
        skyContext.lineTo(skyWidth, skyHeight);
        skyContext.lineTo(0, skyHeight);
        skyContext.closePath();
        skyContext.fill();
        skyContext.globalAlpha = 1;

        const totalMinutes = Math.floor(phase * 24 * 60) % (24 * 60);
        if (totalMinutes !== lastDisplayedMinute) {
            lastDisplayedMinute = totalMinutes;
            worldTimeLabel.textContent = `${String(Math.floor(totalMinutes / 60)).padStart(2, '0')}:${String(totalMinutes % 60).padStart(2, '0')}`;
            timeIcon.classList.toggle('fa-sun', daylight >= 0.35);
            timeIcon.classList.toggle('fa-moon', daylight < 0.35);
            timeIcon.title = daylight >= 0.35 ? 'Daytime' : 'Nighttime';
        }
    }

    function materialFor(code) {
        return MATERIALS[code - 1];
    }

    function loadDiscoveries() {
        try {
            const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || '[]');
            const materials = Array.isArray(saved)
                ? saved.filter(id => id !== 'wood' && id !== 'leaves')
                : saved && (saved.version === 2 || saved.version === 3) && Array.isArray(saved.materials)
                    ? saved.materials
                    : [];
            const achievements = !Array.isArray(saved) && saved && saved.version === 3 && Array.isArray(saved.achievements)
                ? saved.achievements
                : [];
            for (const id of materials) {
                if (DISCOVERABLE.some(material => material.id === id)) unlocked.add(id);
            }
            for (const id of achievements) {
                if (ACHIEVEMENTS.some(achievement => achievement.id === id)) earnedAchievements.add(id);
            }
        } catch (error) {
            console.warn('Could not load sandbox discoveries:', error);
            setStatus('Saved discoveries could not be loaded in this browser.');
        }
    }

    function saveProgress() {
        if (isMpActive()) return true;
        try {
            localStorage.setItem(SAVE_KEY, JSON.stringify({
                version: 3,
                materials: [...unlocked],
                achievements: [...earnedAchievements]
            }));
            return true;
        } catch (error) {
            console.warn('Could not save sandbox discoveries:', error);
            return false;
        }
    }

    function setStatus(message) {
        statusMessage.textContent = message;
    }

    function loadBackground() {
        try {
            const saved = localStorage.getItem(BACKGROUND_KEY);
            if (saved && BACKGROUNDS.has(saved)) {
                backgroundSelect.value = saved;
                document.body.dataset.background = saved;
            }
        } catch (error) {
            console.warn('Could not load sandbox background:', error);
            setStatus('Saved background could not be loaded in this browser.');
        }
    }

    function applyBackgroundScene(background, broadcast = false) {
        if (!BACKGROUNDS.has(background)) {
            setStatus('That background is unavailable.');
            return;
        }
        backgroundSelect.value = background;
        document.body.dataset.background = background;
        if (!isMpActive()) {
            try {
                localStorage.setItem(BACKGROUND_KEY, background);
                setStatus(`${backgroundSelect.selectedOptions[0].textContent} scene selected.`);
            } catch (error) {
                console.warn('Could not save sandbox background:', error);
                setStatus('Background changed, but browser storage is unavailable.');
            }
        } else {
            setStatus(`${backgroundSelect.selectedOptions[0].textContent} scene selected.`);
            if (broadcast && window.CGMP) {
                CGMP.send('world_scene', { bg: background });
            }
        }
    }

    function changeBackground() {
        applyBackgroundScene(backgroundSelect.value, true);
    }

    function renderPalette() {
        palette.replaceChildren();
        const eraser = document.createElement('button');
        eraser.type = 'button';
        eraser.dataset.material = 'eraser';
        eraser.className = `material-btn${selectedMaterial === 'eraser' ? ' selected' : ''}`;
        eraser.setAttribute('aria-pressed', String(selectedMaterial === 'eraser'));
        eraser.setAttribute('aria-label', 'Eraser');
        eraser.innerHTML = '<i class="fa-solid fa-eraser" aria-hidden="true"></i><span>Eraser</span>';
        eraser.addEventListener('click', () => selectMaterial('eraser'));
        palette.append(eraser);

        for (const material of MATERIALS) {
            const button = document.createElement('button');
            const isUnlocked = unlocked.has(material.id);
            button.type = 'button';
            button.dataset.material = material.id;
            button.className = `material-btn${selectedMaterial === material.id ? ' selected' : ''}`;
            button.disabled = !isUnlocked;
            button.setAttribute('aria-pressed', String(selectedMaterial === material.id));
            button.setAttribute('aria-label', isUnlocked ? material.name : `${material.name} locked. ${material.unlock}`);
            button.title = isUnlocked ? material.name : material.unlock;
            button.innerHTML = `<span class="swatch" style="background:${material.color}"></span><span>${material.name}</span>${isUnlocked ? '' : '<i class="fa-solid fa-lock locked-icon" aria-hidden="true"></i>'}`;
            button.addEventListener('click', () => selectMaterial(material.id));
            palette.append(button);
        }
    }

    function selectMaterial(id) {
        const material = id === 'eraser' ? null : MATERIALS.find(item => item.id === id);
        if (id !== 'eraser' && (!material || !unlocked.has(id))) return;
        selectedMaterial = id;
        renderPalette();
        setStatus(id === 'eraser'
            ? 'Eraser selected. Draw over anything to remove it.'
            : `${material.name} selected. Drag across the world to draw.`);
    }

    function renderDiscoveries() {
        const found = DISCOVERABLE.filter(material => unlocked.has(material.id));
        const rank = found.length < 3 ? 'Curious beginner' : found.length < 7 ? 'Elemental tinkerer' : 'Master alchemist';
        document.getElementById('rank-name').textContent = rank;
        document.getElementById('discovery-count').textContent = `${found.length} / ${DISCOVERABLE.length} found`;
        document.getElementById('discovery-badge').textContent = String(found.length);
        document.getElementById('progress-fill').style.width = `${(found.length / DISCOVERABLE.length) * 100}%`;
        progressTrack.setAttribute('aria-valuemax', String(DISCOVERABLE.length));
        progressTrack.setAttribute('aria-valuenow', String(found.length));

        const list = document.getElementById('discovery-list');
        list.replaceChildren();
        for (const material of DISCOVERABLE) {
            const row = document.createElement('div');
            const isFound = unlocked.has(material.id);
            row.className = `discovery${isFound ? ' found' : ''}`;
            row.innerHTML = `<i class="fa-solid ${isFound ? 'fa-check' : 'fa-lock'}" aria-hidden="true"></i><span>${isFound ? `Discovered: ${material.name}` : material.unlock}</span>`;
            list.append(row);
        }
    }

    function renderAchievements() {
        const earned = ACHIEVEMENTS.filter(achievement => earnedAchievements.has(achievement.id));
        document.getElementById('achievement-count').textContent = `${earned.length} / ${ACHIEVEMENTS.length}`;
        achievementList.replaceChildren();
        for (const achievement of ACHIEVEMENTS) {
            const isEarned = earnedAchievements.has(achievement.id);
            const row = document.createElement('div');
            row.className = `achievement-row${isEarned ? ' unlocked' : ''}`;
            row.innerHTML = `<span class="achievement-icon"><i class="fa-solid ${isEarned ? achievement.icon : 'fa-lock'}" aria-hidden="true"></i></span>`;
            const copy = document.createElement('span');
            copy.className = 'achievement-copy';
            const name = document.createElement('strong');
            name.textContent = isEarned ? achievement.name : '???';
            const description = document.createElement('span');
            description.textContent = isEarned ? achievement.description : 'Keep experimenting to unlock this.';
            copy.append(name, description);
            row.append(copy);
            achievementList.append(row);
        }
    }

    function showNextAchievement() {
        if (showingAchievement || achievementQueue.length === 0) return;
        showingAchievement = true;
        const achievement = achievementQueue.shift();
        const toast = document.createElement('div');
        toast.className = 'achievement-toast';
        toast.innerHTML = `<span class="achievement-toast-icon"><i class="fa-solid ${achievement.icon}" aria-hidden="true"></i></span>`;
        const copy = document.createElement('span');
        copy.className = 'achievement-toast-copy';
        copy.innerHTML = '<span>Achievement unlocked</span>';
        const name = document.createElement('strong');
        name.textContent = achievement.name;
        const description = document.createElement('small');
        description.textContent = achievement.description;
        copy.append(name, description);
        toast.append(copy);
        achievementStack.replaceChildren(toast);
        requestAnimationFrame(() => toast.classList.add('visible'));
        window.setTimeout(() => {
            toast.classList.remove('visible');
            window.setTimeout(() => {
                toast.remove();
                showingAchievement = false;
                showNextAchievement();
            }, 250);
        }, 3300);
    }

    function awardAchievement(id) {
        if (earnedAchievements.has(id)) return;
        const achievement = ACHIEVEMENTS.find(item => item.id === id);
        if (!achievement) return;
        earnedAchievements.add(id);
        if (!saveProgress()) setStatus(`Achievement unlocked: ${achievement.name}. Browser storage is unavailable.`);
        renderAchievements();
        achievementQueue.push(achievement);
        showNextAchievement();
    }

    function discover(id) {
        if (unlocked.has(id)) return;
        const material = MATERIALS.find(item => item.id === id);
        if (!material) return;
        unlocked.add(id);
        const saved = saveProgress();
        renderPalette();
        renderDiscoveries();
        setStatus(saved
            ? `New material discovered: ${material.name}. It is now in your palette.`
            : `New material discovered: ${material.name}, but browser storage is unavailable.`);
        if (DISCOVERABLE.filter(item => unlocked.has(item.id)).length === 1) awardAchievement('first-discovery');
        if (id === 'wood') awardAchievement('first-tree');
        if (id === 'leaves') awardAchievement('leafy-canopy');
        if (id === 'charcoal') awardAchievement('fire-tender');
        if (id === 'ice') awardAchievement('deep-freeze');
        if (id === 'moss') awardAchievement('ecosystem');
        if (id === 'flower') awardAchievement('wildflower');
        if (id === 'rust' || id === 'dust') awardAchievement('corrosion');
        const foundCount = DISCOVERABLE.filter(item => unlocked.has(item.id)).length;
        if (foundCount >= 5) awardAchievement('five-elements');
        if (foundCount === DISCOVERABLE.length) awardAchievement('master-alchemist');
    }

    function clearWorld(broadcast = false) {
        grid.fill(AIR);
        age.fill(0);
        heat.fill(0);
        fuel.fill(0);
        treeStage.fill(0);
        treeBranch.fill(0);
        flowDir.fill(0);
        processed.fill(0);
        owner.fill(-1);
        renderWorld();
        updateParticleCount();
        setStatus('Fresh canvas. Your field journal is safe.');
        if (broadcast && mp.active && window.CGMP) {
            CGMP.send('world_clear', {});
        }
    }

    function indexOf(x, y) {
        return y * WIDTH + x;
    }

    function inside(x, y) {
        return x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT;
    }

    function adjacentIndex(x, y, matches) {
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                if (!dx && !dy) continue;
                const nx = x + dx;
                const ny = y + dy;
                if (inside(nx, ny)) {
                    const index = indexOf(nx, ny);
                    if (matches(grid[index])) return index;
                }
            }
        }
        return -1;
    }

    function nearbyFire(x, y) {
        return adjacentIndex(x, y, code => code === MATERIAL_CODE.fire) !== -1;
    }

    function hasWaterNearby(x, y) {
        return adjacentIndex(x, y, code => code === WATER_CODE) !== -1;
    }

    function clearCell(index) {
        grid[index] = AIR;
        age[index] = 0;
        heat[index] = 0;
        fuel[index] = 0;
        treeStage[index] = 0;
        treeBranch[index] = 0;
        flowDir[index] = 0;
        owner[index] = -1;
    }

    function moveTo(source, target) {
        if (grid[target] !== AIR) return false;
        grid[target] = grid[source];
        age[target] = age[source];
        heat[target] = heat[source];
        fuel[target] = fuel[source];
        treeStage[target] = treeStage[source];
        treeBranch[target] = treeBranch[source];
        flowDir[target] = flowDir[source];
        owner[target] = owner[source];
        clearCell(source);
        processed[source] = 1;
        processed[target] = 1;
        return true;
    }

    function swap(a, b) {
        [grid[a], grid[b]] = [grid[b], grid[a]];
        [age[a], age[b]] = [age[b], age[a]];
        [heat[a], heat[b]] = [heat[b], heat[a]];
        [fuel[a], fuel[b]] = [fuel[b], fuel[a]];
        [treeStage[a], treeStage[b]] = [treeStage[b], treeStage[a]];
        [treeBranch[a], treeBranch[b]] = [treeBranch[b], treeBranch[a]];
        [flowDir[a], flowDir[b]] = [flowDir[b], flowDir[a]];
        [owner[a], owner[b]] = [owner[b], owner[a]];
        processed[a] = 1;
        processed[b] = 1;
    }

    function findCellOwner(index) {
        if (owner[index] >= 0) return owner[index];
        const x = index % WIDTH;
        const y = Math.floor(index / WIDTH);
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                if (!dx && !dy) continue;
                const nx = x + dx;
                const ny = y + dy;
                if (!inside(nx, ny)) continue;
                const nOwner = owner[indexOf(nx, ny)];
                if (nOwner >= 0) return nOwner;
            }
        }
        return -1;
    }

    function creditMpReaction(actorIdx, materialId) {
        if (!mp.active || mp.matchOver || actorIdx < 0 || actorIdx >= mp.players.length) return;
        const player = mp.players[actorIdx];
        if (!player) return;
        player.reactions += 1;
        if (DISCOVERABLE.some(m => m.id === materialId)) {
            player.discoveries.add(materialId);
        }
    }

    function transform(index, id, life = 0, leavesAsh = false) {
        const actorIdx = mp.active ? findCellOwner(index) : -1;
        grid[index] = MATERIAL_CODE[id];
        age[index] = life;
        heat[index] = 0;
        fuel[index] = leavesAsh ? 1 : 0;
        treeStage[index] = 0;
        treeBranch[index] = 0;
        owner[index] = actorIdx;
        processed[index] = 1;
        discover(id);
        creditMpReaction(actorIdx, id);
    }

    function putLeaf(x, y, actorIdx = -1) {
        if (!inside(x, y)) return;
        const index = indexOf(x, y);
        if (grid[index] !== AIR) return;
        const resolved = actorIdx >= 0 ? actorIdx : (mp.active ? findCellOwner(index) : -1);
        grid[index] = MATERIAL_CODE.leaves;
        owner[index] = resolved;
        processed[index] = 1;
        discover('leaves');
        creditMpReaction(resolved, 'leaves');
    }

    function growSeed(index, y) {
        if (y + 1 >= HEIGHT || grid[index + WIDTH] !== MATERIAL_CODE.mud) return false;
        if (currentDaylight() < 0.25) return true;
        age[index]++;
        if (age[index] < 24) return true;
        const actorIdx = mp.active ? findCellOwner(index) : -1;
        grid[index] = MATERIAL_CODE.wood;
        age[index] = 0;
        treeStage[index] = 1;
        owner[index] = actorIdx;
        processed[index] = 1;
        discover('wood');
        creditMpReaction(actorIdx, 'wood');
        return true;
    }

    function growTree(index, x, y) {
        if (currentDaylight() < 0.25) return true;
        if (treeBranch[index]) return growBranch(index, x, y);
        const stage = treeStage[index];
        if (!stage) return false;
        age[index]++;
        if (age[index] < 24) return true;
        age[index] = 0;

        if (stage < TREE_MAX_HEIGHT && y > 0 && grid[index - WIDTH] === AIR) {
            const next = index - WIDTH;
            grid[next] = MATERIAL_CODE.wood;
            treeStage[next] = stage + 1;
            owner[next] = owner[index];
            processed[next] = 1;
            treeStage[index] = 0;
            if ((stage + 1) % 6 === 0) {
                startBranch(index, -1);
                startBranch(index, 1);
            }
            return true;
        }

        treeStage[index] = 0;
        startBranch(index, -1, true);
        startBranch(index, 1, true);
        putLeaf(x, y - 1, owner[index]);
        return true;
    }

    function startBranch(index, direction, isCrown = false) {
        const x = index % WIDTH;
        const y = Math.floor(index / WIDTH);
        const branchX = x + direction;
        if (!inside(branchX, y)) return;
        const branchIndex = indexOf(branchX, y);
        if (grid[branchIndex] !== AIR) return;
        grid[branchIndex] = MATERIAL_CODE.wood;
        treeBranch[branchIndex] = direction * (isCrown ? CROWN_BRANCH_OFFSET + 1 : 1);
        owner[branchIndex] = owner[index];
        processed[branchIndex] = 1;
    }

    function growBranch(index, x, y) {
        const marker = treeBranch[index];
        const direction = Math.sign(marker);
        const isCrown = Math.abs(marker) > CROWN_BRANCH_OFFSET;
        const stage = Math.abs(marker) - (isCrown ? CROWN_BRANCH_OFFSET : 0);
        age[index]++;
        if (age[index] < 6) return true;
        age[index] = 0;

        const branchOwner = owner[index];
        const nextX = x + direction;
        const nextY = y - (stage % 2 === 0 ? 1 : 0);
        if (stage < BRANCH_MAX_LENGTH && inside(nextX, nextY) && grid[indexOf(nextX, nextY)] === AIR) {
            const next = indexOf(nextX, nextY);
            grid[next] = MATERIAL_CODE.wood;
            treeBranch[next] = direction * (stage + 1 + (isCrown ? CROWN_BRANCH_OFFSET : 0));
            owner[next] = branchOwner;
            treeBranch[index] = 0;
            age[index] = 0;
            processed[next] = 1;
            putLeaf(x - direction, y - 1, branchOwner);
            if (stage >= 2) {
                putLeaf(x - direction, y - 2, branchOwner);
                putLeaf(x - direction * 2, y - 1, branchOwner);
            }
            if (stage % 2 === 0) putLeaf(x - direction, y + 1, branchOwner);
            return true;
        }

        treeBranch[index] = 0;
        putLeaf(x, y - 1, branchOwner);
        putLeaf(x, y + 1, branchOwner);
        putLeaf(x - direction, y - 1, branchOwner);
        putLeaf(x - direction, y - 2, branchOwner);
        putLeaf(x - direction * 2, y - 1, branchOwner);
        if (isCrown) awardAchievement('mega-canopy');
        return true;
    }

    function growGrass(index, x, y) {
        if (currentDaylight() < 0.3) return true;
        age[index] = Math.min(65535, age[index] + 1);
        if (age[index] < 36) return true;
        age[index] = 0;

        const damp = hasWaterNearby(x, y)
            || adjacentIndex(x, y, code => code === MATERIAL_CODE.mud) !== -1
            || (y + 1 < HEIGHT && ROOTED_GROUND.has(grid[index + WIDTH]));
        if (!damp) return true;

        const directions = simRandom() < 0.5
            ? [[-1, 0], [1, 0], [0, -1], [0, 1]]
            : [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (const [dx, dy] of directions) {
            const nx = x + dx;
            const ny = y + dy;
            if (!inside(nx, ny)) continue;
            const target = indexOf(nx, ny);
            if (grid[target] === MATERIAL_CODE.soil || grid[target] === MATERIAL_CODE.mud) {
                transform(target, 'grass');
                const above = y > 0 ? index - WIDTH : -1;
                if (above !== -1 && grid[above] === AIR && simRandom() < 0.08) {
                    transform(above, 'flower');
                }
                return true;
            }
        }

        const above = y > 0 ? index - WIDTH : -1;
        if (above !== -1 && grid[above] === AIR && simRandom() < 0.12) {
            transform(above, 'flower');
            return true;
        }
        return true;
    }

    function spawnSmoke(x, y) {
        if (!inside(x, y)) return;
        const index = indexOf(x, y);
        if (grid[index] !== AIR) return;
        const actorIdx = mp.active ? findCellOwner(index) : -1;
        grid[index] = MATERIAL_CODE.smoke;
        age[index] = 100;
        owner[index] = actorIdx;
        processed[index] = 1;
        discover('smoke');
        creditMpReaction(actorIdx, 'smoke');
    }

    function heatMaterial(index, threshold, result) {
        const x = index % WIDTH;
        const y = Math.floor(index / WIDTH);
        if (nearbyFire(x, y)) {
            heat[index] = Math.min(65535, heat[index] + 1);
            if (heat[index] >= threshold) {
                transform(index, result);
                return true;
            }
        } else if (heat[index]) {
            heat[index] = Math.max(0, heat[index] - 1);
        }
        return false;
    }

    function processReactions(index, x, y, material) {
        if (material.id === 'soil' && hasWaterNearby(x, y)) {
            transform(index, 'mud');
            return true;
        }
        if (material.id === 'grass' && growGrass(index, x, y)) return true;
        if (material.id === 'seed' && growSeed(index, y)) return true;
        if (material.id === 'wood' && (treeStage[index] || treeBranch[index]) && !nearbyFire(x, y) && growTree(index, x, y)) return true;
        if (material.id === 'stone' && hasWaterNearby(x, y)) {
            age[index]++;
            if (age[index] >= 90) {
                transform(index, 'moss');
                return true;
            }
        } else if (material.id === 'stone' && age[index]) {
            age[index] = Math.max(0, age[index] - 1);
        }
        if (material.id === 'wood' && !treeStage[index]) {
            if (nearbyFire(x, y)) {
                heat[index] = Math.min(65535, heat[index] + 1);
                if (heat[index] >= 45) {
                    transform(index, 'charcoal');
                    spawnSmoke(x, y - 1);
                    return true;
                }
            } else if (heat[index]) {
                heat[index] = Math.max(0, heat[index] - 1);
            }
        }
        if (material.id === 'acid') {
            const target = adjacentIndex(x, y, code => code === MATERIAL_CODE.iron || code === MATERIAL_CODE.stone);
            if (target !== -1) {
                age[index]++;
                if (age[index] >= 35) {
                    transform(target, grid[target] === MATERIAL_CODE.iron ? 'rust' : 'dust');
                    transform(index, 'water');
                    return true;
                }
            } else if (age[index]) {
                age[index] = Math.max(0, age[index] - 1);
            }
        }
        if (material.id === 'oil' && nearbyFire(x, y)) {
            transform(index, 'fire', 90, true);
            spawnSmoke(x, y - 1);
            return true;
        }
        if (material.id === 'snow' && nearbyFire(x, y)) {
            transform(index, 'water');
            return true;
        }
        if (material.id === 'ice' && nearbyFire(x, y)) {
            transform(index, 'water');
            return true;
        }

        if (material.id === 'water') {
            const lavaIndex = adjacentIndex(x, y, code => code === MATERIAL_CODE.lava);
            if (lavaIndex !== -1) {
                transform(lavaIndex, 'obsidian');
                transform(index, 'steam', 120);
                return true;
            }
            if (adjacentIndex(x, y, code => code === MATERIAL_CODE.snow) !== -1) {
                transform(index, 'ice');
                return true;
            }
            if (nearbyFire(x, y)) {
                transform(index, 'steam', 120);
                return true;
            }
        }
        if (material.id === 'lava' && hasWaterNearby(x, y)) {
            const waterIndex = adjacentIndex(x, y, code => code === WATER_CODE);
            transform(index, 'obsidian');
            if (waterIndex !== -1) transform(waterIndex, 'steam', 120);
            return true;
        }
        if (material.id === 'sand' && heatMaterial(index, 65, 'glass')) return true;
        if (material.id === 'iron' && heatMaterial(index, 60, 'steel')) return true;
        if (material.id === 'stone' && heatMaterial(index, 55, 'lava')) return true;
        if (material.id === 'mud' && heatMaterial(index, 45, 'brick')) return true;

        if (BURNABLE.has(grid[index]) && nearbyFire(x, y) && simRandom() < 0.035) {
            transform(index, 'fire', 90, true);
            spawnSmoke(x, y - 1);
            return true;
        }
        if (material.id === 'fire') {
            age[index] = Math.max(0, age[index] - 1);
            if (age[index] === 0) {
                if (fuel[index]) {
                    transform(index, 'ash');
                } else {
                    clearCell(index);
                    processed[index] = 1;
                }
                return true;
            }
            if (tickNumber % 3 === 0) {
                for (let dy = -1; dy <= 1; dy++) {
                    for (let dx = -1; dx <= 1; dx++) {
                        if (!dx && !dy) continue;
                        const nx = x + dx;
                        const ny = y + dy;
                        if (!inside(nx, ny)) continue;
                        const neighbor = indexOf(nx, ny);
                        if (BURNABLE.has(grid[neighbor]) && simRandom() < 0.12) {
                            transform(neighbor, 'fire', 90, true);
                            spawnSmoke(nx, ny - 1);
                        }
                    }
                }
            }
        } else if (material.id === 'steam' || material.id === 'smoke') {
            age[index] = Math.max(0, age[index] - 1);
            if (age[index] === 0) {
                clearCell(index);
                processed[index] = 1;
                return true;
            }
        }
        return false;
    }

    function tryPowderFall(index, x, y) {
        if (y + 1 >= HEIGHT) return false;
        const below = index + WIDTH;
        if (grid[below] === AIR) return moveTo(index, below);
        if (grid[below] === WATER_CODE && grid[index] !== WATER_CODE) {
            swap(index, below);
            return true;
        }
        const firstDirection = simRandom() < 0.5 ? -1 : 1;
        for (const dx of [firstDirection, -firstDirection]) {
            if (!inside(x + dx, y + 1)) continue;
            const diagonal = indexOf(x + dx, y + 1);
            if (grid[diagonal] === AIR) return moveTo(index, diagonal);
            if (grid[diagonal] === WATER_CODE && grid[index] !== WATER_CODE) {
                swap(index, diagonal);
                return true;
            }
        }
        return false;
    }

    function isLighterLiquid(myCode, otherCode) {
        const myDensity = LIQUID_DENSITY[myCode];
        const otherDensity = LIQUID_DENSITY[otherCode];
        return Boolean(myDensity && otherDensity && otherDensity < myDensity);
    }

    function tryLiquidFlow(index, x, y, id) {
        const myCode = grid[index];

        // 1. Fall straight down into air or sink through a lighter liquid (e.g. water sinks under oil)
        if (y + 1 < HEIGHT) {
            const below = index + WIDTH;
            if (grid[below] === AIR) return moveTo(index, below);
            if (isLighterLiquid(myCode, grid[below])) {
                swap(index, below);
                return true;
            }
        }

        // Preserve horizontal flow momentum so water spreads smoothly instead of random-walking
        let dir = flowDir[index];
        if (!dir) {
            dir = simRandom() < 0.5 ? -1 : 1;
            flowDir[index] = dir;
        }

        // 2. Slide diagonally downward into air or lighter liquid
        if (y + 1 < HEIGHT) {
            for (const dx of [dir, -dir]) {
                const nx = x + dx;
                if (!inside(nx, y + 1)) continue;
                const diag = indexOf(nx, y + 1);
                if (grid[diag] === AIR) {
                    flowDir[index] = dx;
                    return moveTo(index, diag);
                }
                if (isLighterLiquid(myCode, grid[diag])) {
                    flowDir[index] = dx;
                    swap(index, diag);
                    return true;
                }
            }
        }

        // Lava is thick and viscous; throttle its sideways spread
        if (id === 'lava' && tickNumber % 3 !== 0) return false;

        // 3. Multi-cell horizontal dispersion (water spreads rapidly and levels flat)
        const maxDisp = LIQUID_DISPERSION[id] || 4;
        for (const tryDir of [dir, -dir]) {
            let bestTarget = -1;
            let bestIsSwap = false;

            for (let step = 1; step <= maxDisp; step++) {
                const nx = x + tryDir * step;
                if (!inside(nx, y)) break;
                const cand = indexOf(nx, y);
                const candCode = grid[cand];

                if (candCode === AIR) {
                    bestTarget = cand;
                    bestIsSwap = false;
                    // Stop right at a drop-off so water pours cleanly over ledges
                    if (y + 1 < HEIGHT && grid[cand + WIDTH] === AIR) break;
                } else if (isLighterLiquid(myCode, candCode)) {
                    bestTarget = cand;
                    bestIsSwap = true;
                    break;
                } else {
                    break;
                }
            }

            if (bestTarget !== -1) {
                flowDir[index] = tryDir;
                if (bestIsSwap) {
                    swap(index, bestTarget);
                    return true;
                }
                return moveTo(index, bestTarget);
            }
        }

        // Blocked on both sides; flip preference for next tick
        flowDir[index] = -dir;
        return false;
    }

    function tryGasFlow(index, x, y) {
        if (y > 0 && grid[index - WIDTH] === AIR) return moveTo(index, index - WIDTH);
        const firstDirection = simRandom() < 0.5 ? -1 : 1;
        for (const dx of [firstDirection, -firstDirection]) {
            const nx = x + dx;
            if (inside(nx, y) && grid[indexOf(nx, y)] === AIR) return moveTo(index, indexOf(nx, y));
        }
        return false;
    }

    function stepSimulation() {
        tickNumber++;
        worldTimeTicks = (worldTimeTicks + 1) % WORLD_DAY_TICKS;
        processed.fill(0);
        const leftToRight = tickNumber % 2 === 0;
        for (let y = HEIGHT - 1; y >= 0; y--) {
            for (let offset = 0; offset < WIDTH; offset++) {
                const x = leftToRight ? offset : WIDTH - 1 - offset;
                const index = indexOf(x, y);
                if (processed[index] || grid[index] === AIR) continue;
                const material = materialFor(grid[index]);
                if (processReactions(index, x, y, material)) continue;
                if (material.id === 'fire' && adjacentIndex(x, y, code => FIRE_ANCHORS.has(code)) !== -1) {
                    processed[index] = 1;
                    continue;
                }
                if (material.type === 'powder') {
                    if (!tryPowderFall(index, x, y)) processed[index] = 1;
                } else if (material.type === 'liquid') {
                    if (!tryLiquidFlow(index, x, y, material.id)) processed[index] = 1;
                } else if (material.type === 'gas') {
                    if (!tryGasFlow(index, x, y)) processed[index] = 1;
                } else {
                    processed[index] = 1;
                }
            }
        }
    }

    function renderWorld() {
        if (!image) return;
        const pixels = image.data;
        for (let index = 0; index < SIZE; index++) {
            const code = grid[index];
            const offset = index * 4;
            if (!code) {
                pixels[offset] = 0;
                pixels[offset + 1] = 0;
                pixels[offset + 2] = 0;
                pixels[offset + 3] = 0;
            } else {
                const color = COLORS[code - 1];
                const variation = ((index * 17) % 9) - 4;
                pixels[offset] = Math.max(0, Math.min(255, color[0] + variation));
                pixels[offset + 1] = Math.max(0, Math.min(255, color[1] + variation));
                pixels[offset + 2] = Math.max(0, Math.min(255, color[2] + variation));
                pixels[offset + 3] = 255;
            }
        }
        context.putImageData(image, 0, 0);
    }

    function updateParticleCount() {
        let count = 0;
        for (const code of grid) if (code !== AIR) count++;
        document.getElementById('particle-count').textContent = count.toLocaleString();
    }

    function canvasPoint(event) {
        const bounds = canvas.getBoundingClientRect();
        const bw = Math.max(1, bounds.width);
        const bh = Math.max(1, bounds.height);
        return {
            x: Math.max(0, Math.min(WIDTH - 1, Math.floor((event.clientX - bounds.left) * WIDTH / bw))),
            y: Math.max(0, Math.min(HEIGHT - 1, Math.floor((event.clientY - bounds.top) * HEIGHT / bh)))
        };
    }

    function paintStamp(point, matId = selectedMaterial, size = brushSize, ownerIdx = mp.active ? mp.playerIndex : -1) {
        const radius = Math.floor((size - 1) / 2);
        const code = matId === 'eraser' ? AIR : (MATERIAL_CODE[matId] || AIR);
        for (let dy = -radius; dy <= radius; dy++) {
            for (let dx = -radius; dx <= radius; dx++) {
                if (dx * dx + dy * dy > radius * radius + 1) continue;
                const x = point.x + dx;
                const y = point.y + dy;
                if (!inside(x, y)) continue;
                const index = indexOf(x, y);
                if (grid[index] === code) continue;
                clearCell(index);
                grid[index] = code;
                age[index] = code === MATERIAL_CODE.fire ? 90 : 0;
                owner[index] = code === AIR ? -1 : ownerIdx;
            }
        }
    }

    function paintPoint(point, matId = selectedMaterial, size = brushSize, ownerIdx = mp.active ? mp.playerIndex : -1) {
        paintStamp(point, matId, size, ownerIdx);
        renderWorld();
        updateParticleCount();
    }

    function paintLine(from, to, matId = selectedMaterial, size = brushSize, ownerIdx = mp.active ? mp.playerIndex : -1) {
        const distance = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
        const steps = Math.max(1, distance);
        for (let step = 0; step <= steps; step++) {
            const fraction = step / steps;
            paintStamp({
                x: Math.round(from.x + (to.x - from.x) * fraction),
                y: Math.round(from.y + (to.y - from.y) * fraction)
            }, matId, size, ownerIdx);
        }
        renderWorld();
        updateParticleCount();
    }

    function resizeCursorCanvas() {
        if (!cursorCanvas || !cursorContext) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        cursorCanvas.width = Math.max(1, Math.round(window.innerWidth * dpr));
        cursorCanvas.height = Math.max(1, Math.round(window.innerHeight * dpr));
        cursorContext.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function renderRemoteCursors(now) {
        if (!cursorCanvas || !cursorContext) return;
        cursorContext.clearRect(0, 0, window.innerWidth, window.innerHeight);
        if (!mp.active || mp.remoteCursors.size === 0) return;

        const bounds = canvas.getBoundingClientRect();
        if (!bounds.width || !bounds.height || !WIDTH || !HEIGHT) return;

        cursorContext.save();
        cursorContext.font = '700 11px Outfit, sans-serif';
        cursorContext.textBaseline = 'middle';

        mp.remoteCursors.forEach((cur, peerId) => {
            if (now - cur.seenAt > 6000) {
                mp.remoteCursors.delete(peerId);
                return;
            }
            const sx = bounds.left + ((cur.x + 0.5) / WIDTH) * bounds.width;
            const sy = bounds.top + ((cur.y + 0.5) / HEIGHT) * bounds.height;
            const r = cur.painting ? 10 : 7;

            cursorContext.strokeStyle = cur.color;
            cursorContext.lineWidth = cur.painting ? 2.5 : 1.8;
            cursorContext.beginPath();
            cursorContext.arc(sx, sy, r, 0, Math.PI * 2);
            cursorContext.stroke();

            cursorContext.fillStyle = cur.color;
            cursorContext.beginPath();
            cursorContext.arc(sx, sy, 2.4, 0, Math.PI * 2);
            cursorContext.fill();

            const matObj = cur.mat === 'eraser' ? null : MATERIALS.find(m => m.id === cur.mat);
            const tagText = cur.name + (matObj ? ` · ${matObj.name}` : (cur.mat === 'eraser' ? ' · Eraser' : ''));
            const textW = cursorContext.measureText(tagText).width;
            const padX = 6;
            const pillW = textW + padX * 2;
            const pillH = 20;
            const px = Math.min(window.innerWidth - pillW - 6, Math.max(6, sx + 12));
            const py = Math.max(6, sy - 24);

            cursorContext.fillStyle = 'rgba(15, 25, 33, 0.88)';
            cursorContext.strokeStyle = cur.color;
            cursorContext.lineWidth = 1.4;
            cursorContext.beginPath();
            cursorContext.roundRect ? cursorContext.roundRect(px, py, pillW, pillH, 4) : cursorContext.rect(px, py, pillW, pillH);
            cursorContext.fill();
            cursorContext.stroke();

            cursorContext.fillStyle = '#f4f3df';
            cursorContext.fillText(tagText, px + padX, py + pillH / 2 + 0.5);
        });
        cursorContext.restore();
    }

    function resizeWorld(forceReset = false) {
        const oldWidth = WIDTH;
        const oldHeight = HEIGHT;
        const oldGrid = grid;
        const oldAge = age;
        const oldHeat = heat;
        const oldFuel = fuel;
        const oldStage = treeStage;
        const oldBranch = treeBranch;
        const oldOwner = owner;

        let nextW;
        let nextH;
        if (mp.active) {
            nextW = MP_WIDTH;
            nextH = MP_HEIGHT;
        } else {
            const pixelSize = Math.max(2, Math.min(4, window.innerWidth / 420, window.innerHeight / 280));
            nextW = Math.max(80, Math.min(420, Math.round(window.innerWidth / pixelSize)));
            nextH = Math.max(80, Math.min(280, Math.round(window.innerHeight / pixelSize)));
        }

        resizeSky();
        resizeCursorCanvas();
        if (!forceReset && nextW === WIDTH && nextH === HEIGHT && grid.length === nextW * nextH) {
            renderWorld();
            return;
        }

        WIDTH = nextW;
        HEIGHT = nextH;
        SIZE = WIDTH * HEIGHT;
        canvas.width = WIDTH;
        canvas.height = HEIGHT;
        image = context.createImageData(WIDTH, HEIGHT);
        grid = new Uint8Array(SIZE);
        age = new Uint16Array(SIZE);
        heat = new Uint16Array(SIZE);
        fuel = new Uint8Array(SIZE);
        treeStage = new Uint8Array(SIZE);
        treeBranch = new Int8Array(SIZE);
        flowDir = new Int8Array(SIZE);
        processed = new Uint8Array(SIZE);
        owner = new Int8Array(SIZE);
        owner.fill(-1);

        if (!forceReset && oldGrid.length) {
            for (let y = 0; y < oldHeight; y++) {
                for (let x = 0; x < oldWidth; x++) {
                    const source = y * oldWidth + x;
                    if (!oldGrid[source]) continue;
                    const nx = Math.min(WIDTH - 1, Math.round(x * (WIDTH - 1) / Math.max(1, oldWidth - 1)));
                    const ny = Math.min(HEIGHT - 1, Math.round(y * (HEIGHT - 1) / Math.max(1, oldHeight - 1)));
                    const target = indexOf(nx, ny);
                    if (grid[target]) continue;
                    grid[target] = oldGrid[source];
                    age[target] = oldAge[source];
                    heat[target] = oldHeat[source];
                    fuel[target] = oldFuel[source];
                    treeStage[target] = oldStage[source];
                    treeBranch[target] = oldBranch[source];
                    owner[target] = oldOwner.length === oldGrid.length ? oldOwner[source] : -1;
                }
            }
        }
        renderWorld();
        updateParticleCount();
    }

    function encodeGridRle() {
        const out = [];
        let i = 0;
        while (i < SIZE) {
            const val = grid[i];
            let run = 1;
            while (i + run < SIZE && grid[i + run] === val && run < 65535) {
                run++;
            }
            out.push(val, run);
            i += run;
        }
        return out;
    }

    function decodeGridRle(rle) {
        if (!Array.isArray(rle)) return;
        let idx = 0;
        for (let i = 0; i < rle.length - 1 && idx < SIZE; i += 2) {
            const rawVal = rle[i];
            const val = (Number.isInteger(rawVal) && rawVal >= 0 && rawVal <= MATERIALS.length) ? rawVal : AIR;
            const run = Math.max(0, Math.floor(Number(rle[i + 1]) || 0));
            const end = Math.min(SIZE, idx + run);
            for (let k = idx; k < end; k++) {
                if (grid[k] !== val) {
                    clearCell(k);
                    grid[k] = val;
                    if (val === MATERIAL_CODE.fire) age[k] = 90;
                }
            }
            idx = end;
        }
    }

    function frame(time) {
        if (!lastFrameTime) lastFrameTime = time;
        const elapsed = Math.min(100, time - lastFrameTime);
        lastFrameTime = time;
        if (!paused) {
            accumulator += elapsed * Number(speedSelect.value);
            let steps = 0;
            while (accumulator >= TICK_MS && steps < 6) {
                stepSimulation();
                accumulator -= TICK_MS;
                steps++;
            }
        }

        if (mp.active && !mp.matchOver) {
            if (mp.mode === '1v1' && mp.jamDurationSec > 0 && !paused) {
                mp.jamRemainingMs = Math.max(0, mp.jamRemainingMs - elapsed);
                if (mp.jamRemainingMs <= 0 && mp.isHost) {
                    finishJamMatch(true);
                }
            }
            if (time - mp.lastHudSyncAt > 450) {
                mp.lastHudSyncAt = time;
                syncMpHud();
            }
            if (mp.isHost && time - mp.lastResyncAt > 4000 && window.CGMP) {
                mp.lastResyncAt = time;
                CGMP.send('world_sync', {
                    rle: encodeGridRle(),
                    tickNumber,
                    worldTimeTicks,
                    paused,
                    speed: speedSelect.value,
                    jamRemainingMs: mp.jamRemainingMs,
                    scores: mp.players.map(p => ({
                        id: p.id,
                        reactions: p.reactions,
                        discoveries: [...p.discoveries]
                    }))
                });
            }
        }

        renderSky(time);
        renderWorld();
        renderRemoteCursors(time);
        if (time - lastStatsTime > 500) {
            updateParticleCount();
            lastStatsTime = time;
        }
        requestAnimationFrame(frame);
    }

    function sendCursorPos(point, isPaintingNow, force = false) {
        if (!mp.active || !window.CGMP) return;
        const now = performance.now();
        if (!force && now - mp.lastCursorSentAt < 50) return;
        mp.lastCursorSentAt = now;
        CGMP.send('cursor', {
            x: point.x,
            y: point.y,
            mat: selectedMaterial,
            painting: Boolean(isPaintingNow)
        });
    }

    canvas.addEventListener('pointerdown', event => {
        if (mp.active && mp.matchOver) return;
        painting = true;
        lastPoint = canvasPoint(event);
        try { canvas.setPointerCapture(event.pointerId); } catch (_) {}
        paintPoint(lastPoint);
        if (mp.active && window.CGMP) {
            CGMP.send('stroke', {
                x0: lastPoint.x,
                y0: lastPoint.y,
                x1: lastPoint.x,
                y1: lastPoint.y,
                mat: selectedMaterial,
                size: brushSize,
                tool: selectedMaterial === 'eraser' ? 'eraser' : 'brush'
            });
            sendCursorPos(lastPoint, true, true);
        }
        event.preventDefault();
    });
    canvas.addEventListener('pointermove', event => {
        const point = canvasPoint(event);
        if (mp.active && !mp.matchOver) {
            sendCursorPos(point, painting, false);
        }
        if (!painting || !lastPoint) return;
        paintLine(lastPoint, point);
        if (mp.active && window.CGMP) {
            CGMP.send('stroke', {
                x0: lastPoint.x,
                y0: lastPoint.y,
                x1: point.x,
                y1: point.y,
                mat: selectedMaterial,
                size: brushSize,
                tool: selectedMaterial === 'eraser' ? 'eraser' : 'brush'
            });
        }
        lastPoint = point;
    });
    function stopPainting() {
        if (painting && lastPoint && mp.active) {
            sendCursorPos(lastPoint, false, true);
        }
        painting = false;
        lastPoint = null;
    }
    canvas.addEventListener('pointerup', stopPainting);
    canvas.addEventListener('pointercancel', stopPainting);
    window.addEventListener('blur', stopPainting);
    canvas.addEventListener('contextmenu', event => event.preventDefault());

    function setPausedState(nextPaused, broadcast = false) {
        paused = Boolean(nextPaused);
        pauseButton.setAttribute('aria-pressed', String(paused));
        pauseButton.setAttribute('aria-label', paused ? 'Resume simulation' : 'Pause simulation');
        pauseButton.innerHTML = `<i class="fa-solid fa-${paused ? 'play' : 'pause'}" aria-hidden="true"></i><span class="tool-label">${paused ? 'Resume' : 'Pause'}</span>`;
        setStatus(paused ? 'Simulation paused. Your world is waiting.' : `Simulation running at ${speedSelect.value}× speed.`);
        lastFrameTime = 0;
        if (broadcast && mp.active && window.CGMP) {
            CGMP.send('world_pause', { paused });
        }
    }

    pauseButton.addEventListener('click', () => {
        setPausedState(!paused, true);
    });
    document.getElementById('clear-button').addEventListener('click', () => clearWorld(true));
    brushInput.addEventListener('input', () => {
        brushSize = Number(brushInput.value);
        brushValue.textContent = String(brushSize);
    });
    speedSelect.addEventListener('change', () => {
        setStatus(`Simulation speed set to ${speedSelect.value}×.`);
        accumulator = 0;
        if (mp.active && window.CGMP) {
            CGMP.send('world_speed', { speed: speedSelect.value });
        }
    });
    backgroundSelect.addEventListener('change', changeBackground);
    document.getElementById('progress-button').addEventListener('click', () => {
        if (typeof closeSandboxDrawer === 'function') closeSandboxDrawer();
        progressDialog.showModal();
    });
    document.getElementById('close-progress').addEventListener('click', () => progressDialog.close());
    progressDialog.addEventListener('click', event => {
        if (event.target === progressDialog) progressDialog.close();
    });
    window.addEventListener('resize', () => resizeWorld(false));

    // Responsive mobile burger menu drawer (reparents live DOM controls on <= 780px / <= 500px height)
    let closeSandboxDrawer = null;
    (function setupMobileSandboxDrawer() {
        const menuBtn = document.getElementById('sandbox-menu-btn');
        const backdrop = document.getElementById('sandbox-drawer-backdrop');
        const drawer = document.getElementById('sandbox-mobile-drawer');
        const closeBtn = document.getElementById('sandbox-drawer-close');
        const simHost = document.getElementById('sandbox-drawer-sim');
        const slidersHost = document.getElementById('sandbox-drawer-sliders');
        const statsHost = document.getElementById('sandbox-drawer-stats');
        const journalHost = document.getElementById('sandbox-drawer-journal');
        if (!menuBtn || !backdrop || !drawer || !simHost || !slidersHost || !statsHost || !journalHost) return;

        const mobileMQ = window.matchMedia ? window.matchMedia('(max-width: 780px), (max-height: 500px)') : null;
        const speedWrap = speedSelect ? speedSelect.closest('.speed-control') : null;
        const brushWrap = brushInput ? brushInput.closest('.brush-control') : null;
        const bgWrap = backgroundSelect ? backgroundSelect.closest('.background-control') : null;
        const clearBtn = document.getElementById('clear-button');
        const timeChip = document.getElementById('time-chip');
        const particleChip = document.getElementById('particle-chip');
        const progressBtn = document.getElementById('progress-button');

        const moveList = [
            { el: pauseButton, host: simHost },
            { el: clearBtn, host: simHost },
            { el: brushWrap, host: slidersHost },
            { el: speedWrap, host: slidersHost },
            { el: bgWrap, host: slidersHost },
            { el: timeChip, host: statsHost },
            { el: particleChip, host: statsHost },
            { el: progressBtn, host: journalHost }
        ].filter(item => item.el);

        let movedRecords = [];
        let isOpen = false;

        function setOpen(open) {
            isOpen = Boolean(open);
            drawer.classList.toggle('open', isOpen);
            backdrop.classList.toggle('open', isOpen);
            menuBtn.setAttribute('aria-expanded', String(isOpen));
            menuBtn.setAttribute('aria-label', isOpen ? 'Close sandbox menu' : 'Open sandbox menu');
            menuBtn.innerHTML = isOpen
                ? '<i class="fa-solid fa-xmark" aria-hidden="true"></i>'
                : '<i class="fa-solid fa-bars" aria-hidden="true"></i>';
        }
        closeSandboxDrawer = () => setOpen(false);

        function syncDrawerPlacement() {
            const mobile = mobileMQ ? mobileMQ.matches : (window.innerWidth <= 780 || window.innerHeight <= 500);
            const mpBtn = document.getElementById('cgmp-open-btn');
            if (mobile) {
                if (!movedRecords.length) {
                    for (const item of moveList) {
                        const placeholder = document.createComment('sandbox-mobile-slot');
                        if (item.el.parentNode) {
                            item.el.parentNode.insertBefore(placeholder, item.el);
                        }
                        movedRecords.push({ el: item.el, placeholder });
                        item.host.appendChild(item.el);
                    }
                    resizeSky();
                }
                if (mpBtn && mpBtn.parentNode !== journalHost) {
                    const placeholder = document.createComment('sandbox-mobile-mp-slot');
                    if (mpBtn.parentNode) mpBtn.parentNode.insertBefore(placeholder, mpBtn);
                    movedRecords.push({ el: mpBtn, placeholder });
                    journalHost.appendChild(mpBtn);
                }
            } else if (movedRecords.length) {
                setOpen(false);
                for (const rec of movedRecords) {
                    if (rec.placeholder && rec.placeholder.parentNode) {
                        rec.placeholder.parentNode.insertBefore(rec.el, rec.placeholder);
                        rec.placeholder.parentNode.removeChild(rec.placeholder);
                    }
                }
                movedRecords = [];
                resizeSky();
            }
        }

        [menuBtn, drawer, backdrop].forEach(el => {
            ['pointerdown', 'touchstart'].forEach(ev => {
                el.addEventListener(ev, e => e.stopPropagation());
            });
        });

        menuBtn.addEventListener('click', e => {
            e.stopPropagation();
            setOpen(!isOpen);
        });
        backdrop.addEventListener('click', () => setOpen(false));
        if (closeBtn) closeBtn.addEventListener('click', () => setOpen(false));
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape' && isOpen) setOpen(false);
        });

        if (mobileMQ) {
            if (typeof mobileMQ.addEventListener === 'function') mobileMQ.addEventListener('change', syncDrawerPlacement);
            else if (typeof mobileMQ.addListener === 'function') mobileMQ.addListener(syncDrawerPlacement);
        }
        syncDrawerPlacement();
        setTimeout(syncDrawerPlacement, 80);
    })();

    // --- Multiplayer Helpers & CGMP Registration ---
    function buildPlayersFromCtx(ctxData) {
        if (ctxData && Array.isArray(ctxData.players) && ctxData.players.length > 0) {
            return ctxData.players.map((p, idx) => ({
                id: p.id || (idx === 0 ? 'host' : 'guest-' + idx),
                name: p.name || ('Player ' + (idx + 1)),
                color: MP_CURSOR_COLORS[idx % MP_CURSOR_COLORS.length],
                reactions: 0,
                discoveries: new Set()
            }));
        }
        const hostName = (ctxData && ctxData.isHost ? ctxData.localPlayer?.name : ctxData?.peerPlayer?.name) || 'Host';
        const guestName = (ctxData && ctxData.isHost ? ctxData.peerPlayer?.name : ctxData?.localPlayer?.name) || 'Guest';
        return [
            { id: 'host', name: hostName, color: MP_CURSOR_COLORS[0], reactions: 0, discoveries: new Set() },
            { id: 'guest', name: guestName, color: MP_CURSOR_COLORS[1], reactions: 0, discoveries: new Set() }
        ];
    }

    function formatClock(ms) {
        const totalSec = Math.max(0, Math.ceil(ms / 1000));
        const m = Math.floor(totalSec / 60);
        const s = totalSec % 60;
        return `${m}:${String(s).padStart(2, '0')}`;
    }

    function syncMpHud() {
        if (!mp.active || !window.CGMP) return;
        const foundCount = DISCOVERABLE.filter(m => unlocked.has(m.id)).length;
        if (mp.mode === '1v1') {
            const sorted = mp.players.slice().sort((a, b) =>
                (b.discoveries.size - a.discoveries.size) || (b.reactions - a.reactions)
            );
            const timerPart = mp.jamDurationSec > 0 ? `⏱ ${formatClock(mp.jamRemainingMs)} · ` : '';
            const statusText = `${timerPart}${foundCount}/${DISCOVERABLE.length} discovered`;
            const rows = sorted.map(p => ({
                id: p.id,
                name: p.name,
                value: `${p.discoveries.size}✦ ${p.reactions}⚡`,
                active: p.id === mp.localId,
                dead: false
            }));
            if (typeof CGMP.setStandings === 'function') {
                CGMP.setStandings(rows, statusText);
            } else {
                const me = mp.players.find(p => p.id === mp.localId) || { name: 'You', discoveries: new Set(), reactions: 0 };
                const rival = mp.players.find(p => p.id !== mp.localId) || { name: 'Rival', discoveries: new Set(), reactions: 0 };
                CGMP.setHud({
                    localLabel: me.name,
                    localValue: `${me.discoveries.size}✦ (${me.reactions})`,
                    peerLabel: rival.name,
                    peerValue: `${rival.discoveries.size}✦ (${rival.reactions})`,
                    status: statusText
                });
            }
            return;
        }

        const statusText = `Shared 240×160 · ${foundCount}/${DISCOVERABLE.length} elements`;
        const rows = mp.players.map(p => ({
            id: p.id,
            name: p.name,
            value: `${p.reactions}⚡`,
            active: p.id === mp.localId,
            dead: false
        }));
        if (typeof CGMP.setStandings === 'function') {
            CGMP.setStandings(rows, statusText);
        } else {
            const me = mp.players.find(p => p.id === mp.localId) || { name: 'You', reactions: 0 };
            const partner = mp.players.find(p => p.id !== mp.localId) || { name: 'Partner', reactions: 0 };
            CGMP.setHud({
                localLabel: me.name,
                localValue: `${me.reactions}⚡`,
                peerLabel: partner.name,
                peerValue: `${partner.reactions}⚡`,
                status: statusText
            });
        }
    }

    function finishJamMatch(broadcast) {
        if (!mp.active || mp.matchOver || !window.CGMP) return;
        mp.matchOver = true;
        const sorted = mp.players.slice().sort((a, b) =>
            (b.discoveries.size - a.discoveries.size) || (b.reactions - a.reactions)
        );
        if (broadcast) {
            CGMP.send('jam_over', {
                scores: mp.players.map(p => ({
                    id: p.id,
                    reactions: p.reactions,
                    discoveries: [...p.discoveries]
                }))
            });
        }
        const top = sorted[0];
        const second = sorted[1];
        const isDraw = Boolean(top && second && top.discoveries.size === second.discoveries.size && top.reactions === second.reactions);
        const localWon = Boolean(!isDraw && top && top.id === mp.localId);
        const outcome = isDraw ? 'draw' : (localWon ? 'win' : 'loss');
        CGMP.showResult({
            outcome,
            title: isDraw ? 'Alchemist Tie!' : (localWon ? 'Master Builder!' : `${top ? top.name : 'Rival'} Wins!`),
            subtitle: `${top ? top.name : 'Winner'} triggered ${top ? top.discoveries.size : 0} unique discoveries (${top ? top.reactions : 0} reactions).`,
            stats: sorted.map(p => ({
                label: p.name,
                value: `${p.discoveries.size}✦ · ${p.reactions}⚡`
            }))
        });
    }

    function restoreSoloProgress() {
        if (mp.savedUnlocked) {
            unlocked.clear();
            mp.savedUnlocked.forEach(id => unlocked.add(id));
            mp.savedUnlocked = null;
        }
        if (mp.savedAchievements) {
            earnedAchievements.clear();
            mp.savedAchievements.forEach(id => earnedAchievements.add(id));
            mp.savedAchievements = null;
        }
        if (mp.savedBg && BACKGROUNDS.has(mp.savedBg)) {
            backgroundSelect.value = mp.savedBg;
            document.body.dataset.background = mp.savedBg;
            mp.savedBg = null;
        }
        if (selectedMaterial !== 'eraser' && !unlocked.has(selectedMaterial)) {
            selectedMaterial = 'sand';
        }
        renderPalette();
        renderDiscoveries();
        renderAchievements();
    }

    if (window.CGMP) {
        CGMP.register({
            id: 'elementalsandbox',
            name: 'Elemental Sandbox',
            href: 'games/elementalsandbox.html',
            mountTarget: '#sandbox-top-actions',
            maxPlayers: 4,
            modes: [
                {
                    id: 'coop',
                    label: 'Shared Sandbox (2–4P)',
                    desc: 'Build & react together on a synced 240×160 canvas with live partner cursors!'
                },
                {
                    id: '1v1',
                    label: 'Build & React Jam (2–4P)',
                    desc: 'Compete on the same shared 240×160 canvas to trigger the most element discoveries!'
                }
            ],
            options: [
                {
                    id: 'jamTime',
                    label: 'Jam Timer (1v1)',
                    default: '180',
                    choices: [
                        { value: '90', label: '90s' },
                        { value: '180', label: '3 min' },
                        { value: '0', label: 'Endless' }
                    ]
                }
            ],
            onStart(ctxData) {
                if (!mp.savedUnlocked) mp.savedUnlocked = [...unlocked];
                if (!mp.savedAchievements) mp.savedAchievements = [...earnedAchievements];
                if (!mp.savedBg) mp.savedBg = backgroundSelect.value;

                mp.active = true;
                mp.mode = (ctxData && ctxData.mode) || 'coop';
                mp.isHost = Boolean(ctxData && ctxData.isHost);
                mp.players = buildPlayersFromCtx(ctxData);
                mp.localId = (ctxData && ctxData.localId) || (mp.isHost ? 'host' : 'guest');
                mp.playerCount = (ctxData && ctxData.playerCount) || mp.players.length || 2;
                mp.playerIndex = (ctxData && typeof ctxData.playerIndex === 'number')
                    ? ctxData.playerIndex
                    : Math.max(0, mp.players.findIndex(p => p.id === mp.localId));
                mp.rng = (ctxData && ctxData.rng) || CGMP.createRng(ctxData ? ctxData.seed : 'sandbox');
                mp.remoteCursors.clear();
                mp.lastCursorSentAt = 0;
                mp.lastResyncAt = performance.now();
                mp.lastHudSyncAt = 0;
                mp.jamDurationSec = mp.mode === '1v1' ? (parseInt(ctxData?.options?.jamTime ?? '180', 10) || 0) : 0;
                mp.jamRemainingMs = mp.jamDurationSec * 1000;
                mp.matchOver = false;

                // Start MP with identical starter palette without touching solo localStorage
                unlocked.clear();
                MATERIALS.filter(m => m.starter).forEach(m => unlocked.add(m.id));
                if (!unlocked.has(selectedMaterial) && selectedMaterial !== 'eraser') {
                    selectedMaterial = 'sand';
                }
                renderPalette();
                renderDiscoveries();

                tickNumber = 0;
                accumulator = 0;
                worldTimeTicks = Math.round(WORLD_DAY_TICKS * 0.28);
                speedSelect.value = '1';
                setPausedState(false, false);
                resizeWorld(true);
                clearWorld(false);
                setStatus(mp.mode === '1v1'
                    ? 'Build & React Jam live! Trigger new element discoveries on the shared canvas.'
                    : 'Shared 240×160 Sandbox live! Draw together with your room.');
                syncMpHud();
            },
            onMessage(type, payload, ctxData, fromPeerId) {
                if (!mp.active || !payload) return;
                const senderId = fromPeerId || (mp.isHost ? 'guest' : 'host');
                let senderIdx = mp.players.findIndex(p => p.id === senderId);
                if (senderIdx === -1 && mp.players.length === 2) {
                    senderIdx = mp.players.findIndex(p => p.id !== mp.localId);
                }
                const sender = senderIdx >= 0 ? mp.players[senderIdx] : null;

                if (type === 'stroke') {
                    const mat = payload.tool === 'eraser' ? 'eraser' : (payload.mat || 'sand');
                    const size = Math.max(1, Math.min(13, Number(payload.size) || 5));
                    const x0 = Math.max(0, Math.min(WIDTH - 1, Math.round(Number(payload.x0) || 0)));
                    const y0 = Math.max(0, Math.min(HEIGHT - 1, Math.round(Number(payload.y0) || 0)));
                    const x1 = Math.max(0, Math.min(WIDTH - 1, Math.round(Number(payload.x1) || 0)));
                    const y1 = Math.max(0, Math.min(HEIGHT - 1, Math.round(Number(payload.y1) || 0)));
                    paintLine({ x: x0, y: y0 }, { x: x1, y: y1 }, mat, size, senderIdx);
                    if (sender) {
                        mp.remoteCursors.set(sender.id, {
                            x: x1,
                            y: y1,
                            mat,
                            painting: true,
                            color: sender.color,
                            name: sender.name,
                            seenAt: performance.now()
                        });
                    }
                    return;
                }

                if (type === 'cursor' && sender) {
                    mp.remoteCursors.set(sender.id, {
                        x: Math.max(0, Math.min(WIDTH - 1, Number(payload.x) || 0)),
                        y: Math.max(0, Math.min(HEIGHT - 1, Number(payload.y) || 0)),
                        mat: payload.mat || 'sand',
                        painting: Boolean(payload.painting),
                        color: sender.color,
                        name: sender.name,
                        seenAt: performance.now()
                    });
                    return;
                }

                if (type === 'world_clear') {
                    clearWorld(false);
                    setStatus(`${sender ? sender.name : 'Partner'} cleared the canvas.`);
                    return;
                }

                if (type === 'world_pause') {
                    setPausedState(Boolean(payload.paused), false);
                    return;
                }

                if (type === 'world_speed' && payload.speed) {
                    const spd = String(payload.speed);
                    if (['0.25', '0.5', '1', '2', '4'].includes(spd)) {
                        speedSelect.value = spd;
                        accumulator = 0;
                        setStatus(`Simulation speed set to ${speedSelect.value}×.`);
                    }
                    return;
                }

                if (type === 'world_scene' && payload.bg) {
                    applyBackgroundScene(String(payload.bg), false);
                    return;
                }

                if (type === 'world_sync' && !mp.isHost) {
                    decodeGridRle(payload.rle);
                    if (typeof payload.tickNumber === 'number') tickNumber = payload.tickNumber;
                    if (typeof payload.worldTimeTicks === 'number') worldTimeTicks = payload.worldTimeTicks;
                    if (typeof payload.paused === 'boolean' && payload.paused !== paused) {
                        setPausedState(payload.paused, false);
                    }
                    if (payload.speed && ['0.25', '0.5', '1', '2', '4'].includes(String(payload.speed))) {
                        speedSelect.value = String(payload.speed);
                    }
                    if (typeof payload.jamRemainingMs === 'number') mp.jamRemainingMs = payload.jamRemainingMs;
                    if (Array.isArray(payload.scores)) {
                        payload.scores.forEach(s => {
                            const p = mp.players.find(item => item.id === s.id);
                            if (p) {
                                p.reactions = Number(s.reactions) || 0;
                                p.discoveries = new Set(Array.isArray(s.discoveries) ? s.discoveries : []);
                            }
                        });
                    }
                    renderWorld();
                    syncMpHud();
                    return;
                }

                if (type === 'jam_over' && mp.mode === '1v1') {
                    if (Array.isArray(payload.scores)) {
                        payload.scores.forEach(s => {
                            const p = mp.players.find(item => item.id === s.id);
                            if (p) {
                                p.reactions = Number(s.reactions) || 0;
                                p.discoveries = new Set(Array.isArray(s.discoveries) ? s.discoveries : []);
                            }
                        });
                    }
                    finishJamMatch(false);
                }
            },
            onPeerLeave(ctxData) {
                if (!mp.active) return;
                const remainingIds = (ctxData && Array.isArray(ctxData.players))
                    ? new Set(ctxData.players.map(p => p.id))
                    : new Set([mp.localId]);
                mp.remoteCursors.forEach((_, peerId) => {
                    if (!remainingIds.has(peerId)) mp.remoteCursors.delete(peerId);
                });
                if (remainingIds.size < 2 && mp.mode === '1v1' && !mp.matchOver) {
                    mp.matchOver = true;
                    CGMP.showResult({
                        outcome: 'win',
                        title: 'Opponent Left',
                        subtitle: 'Your sandbox creations stand victorious!',
                        stats: mp.players.map(p => ({ label: p.name, value: `${p.discoveries.size}✦ · ${p.reactions}⚡` }))
                    });
                } else {
                    syncMpHud();
                }
            },
            onExit() {
                mp.active = false;
                mp.rng = null;
                mp.matchOver = false;
                mp.remoteCursors.clear();
                mp.players = [];
                if (cursorContext) cursorContext.clearRect(0, 0, window.innerWidth, window.innerHeight);
                restoreSoloProgress();
                resizeWorld(true);
                clearWorld(false);
            }
        });
    }

    loadDiscoveries();
    loadBackground();
    renderPalette();
    renderDiscoveries();
    renderAchievements();
    resizeWorld();
    requestAnimationFrame(frame);
})();
