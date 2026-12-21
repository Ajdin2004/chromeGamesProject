(() => {
    'use strict';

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
        { id: 'sand', name: 'Sand', desc: 'Fine grains that pile and melt into glass beside fire.', color: '#e8c477', type: 'powder', icon: 'fa-mound', starter: true },
        { id: 'water', name: 'Water', desc: 'Flows freely, nourishes plants, and cools molten rock.', color: '#55aee8', type: 'liquid', icon: 'fa-droplet', starter: true },
        { id: 'stone', name: 'Stone', desc: 'Sturdy solid rock that grows moss when kept wet.', color: '#8b98a1', type: 'solid', icon: 'fa-cube', starter: true },
        { id: 'soil', name: 'Soil', desc: 'Fertile earth that turns to mud when soaked with water.', color: '#806044', type: 'powder', icon: 'fa-mountain-sun', starter: true },
        { id: 'seed', name: 'Seed', desc: 'Sprouts into a tall tree when planted on mud in daylight.', color: '#aed06e', type: 'powder', icon: 'fa-seedling', starter: true },
        { id: 'fire', name: 'Fire', desc: 'Hot rising flames that melt, temper, and ignite materials.', color: '#ff7044', type: 'gas', icon: 'fa-fire', starter: true },
        { id: 'iron', name: 'Iron', desc: 'Heavy metal that tempers into steel or rusts in acid.', color: '#aeb8c1', type: 'solid', icon: 'fa-cubes-stacked', starter: true },
        { id: 'snow', name: 'Snow', desc: 'Cold powder that freezes water into ice and melts near fire.', color: '#e1f1f1', type: 'powder', icon: 'fa-snowflake', starter: true },
        { id: 'oil', name: 'Oil', desc: 'Light flammable liquid that floats on top of water.', color: '#b88a42', type: 'liquid', icon: 'fa-oil-well', starter: true },
        { id: 'acid', name: 'Acid', desc: 'Corrosive liquid that eats through iron and stone.', color: '#b2d64b', type: 'liquid', icon: 'fa-flask', starter: true },
        { id: 'grass', name: 'Grass', desc: 'Spreads across damp earth and blooms in sunlight.', color: '#62a94f', type: 'solid', icon: 'fa-seedling', starter: true },
        { id: 'mud', name: 'Mud', desc: 'Wet soil ideal for seeds, or bakes into brick beside fire.', color: '#98734f', type: 'powder', icon: 'fa-water', unlock: 'Let water soak into soil.' },
        { id: 'wood', name: 'Wood', desc: 'Timber grown from seeds; heats into charcoal near flames.', color: '#9b6845', type: 'solid', icon: 'fa-tree', unlock: 'Grow a seed in mud.' },
        { id: 'leaves', name: 'Leaves', desc: 'Foliage sprouting from branches that burns easily.', color: '#5ab26a', type: 'solid', icon: 'fa-leaf', unlock: 'Grow a tree tall enough to branch.' },
        { id: 'flower', name: 'Wildflower', desc: 'Delicate blossom that sprouts on thriving sunlit grass.', color: '#f1a4c7', type: 'solid', icon: 'fa-spa', unlock: 'Let moist grass bloom in daylight.' },
        { id: 'steam', name: 'Steam', desc: 'Rising mist formed when water meets intense heat.', color: '#b8e3df', type: 'gas', icon: 'fa-cloud', unlock: 'Evaporate water beside fire or lava.' },
        { id: 'ice', name: 'Ice', desc: 'Frozen solid water that melts back into liquid near fire.', color: '#9eddf2', type: 'solid', icon: 'fa-icicles', unlock: 'Freeze water beside snow.' },
        { id: 'steel', name: 'Steel', desc: 'Tempered alloy forged by heating iron beside fire.', color: '#d3e2e8', type: 'solid', icon: 'fa-shield-halved', unlock: 'Keep iron beside fire until it tempers.' },
        { id: 'glass', name: 'Glass', desc: 'Clear solid formed when sand melts beside fire.', color: '#93e4e6', type: 'solid', icon: 'fa-gem', unlock: 'Melt sand beside fire.' },
        { id: 'brick', name: 'Brick', desc: 'Hardened clay block baked from mud beside fire.', color: '#ba7359', type: 'solid', icon: 'fa-cubes', unlock: 'Bake mud beside fire.' },
        { id: 'lava', name: 'Lava', desc: 'Dense molten rock that hardens into obsidian in water.', color: '#f05a32', type: 'liquid', icon: 'fa-volcano', unlock: 'Heat stone beside fire.' },
        { id: 'obsidian', name: 'Obsidian', desc: 'Dark volcanic glass formed when water cools lava.', color: '#59476f', type: 'solid', icon: 'fa-gem', unlock: 'Cool lava with water.' },
        { id: 'ash', name: 'Ash', desc: 'Fine grey residue left behind after flames burn out.', color: '#87827d', type: 'powder', icon: 'fa-cloud', unlock: 'Let fire consume wood or leaves.' },
        { id: 'charcoal', name: 'Charcoal', desc: 'Charred fuel made from heated wood that burns fiercely.', color: '#413d3b', type: 'powder', icon: 'fa-fire-flame-curved', unlock: 'Heat wood near a flame.' },
        { id: 'smoke', name: 'Smoke', desc: 'Drifting dark vapor rising from burning fuel.', color: '#7d858a', type: 'gas', icon: 'fa-smog', unlock: 'Let a fire consume charcoal or leaves.' },
        { id: 'moss', name: 'Moss', desc: 'Soft greenery that slowly creeps over damp stone.', color: '#77965a', type: 'solid', icon: 'fa-leaf', unlock: 'Keep stone wet long enough for moss to grow.' },
        { id: 'rust', name: 'Rust', desc: 'Crumbly oxide formed when acid corrodes iron.', color: '#ad573b', type: 'powder', icon: 'fa-gears', unlock: 'Corrode iron with acid.' },
        { id: 'dust', name: 'Dust', desc: 'Fine powder left when acid dissolves stone.', color: '#a5977f', type: 'powder', icon: 'fa-wind', unlock: 'Dissolve stone with acid.' }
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
    let lastDaylightState = null;
    let lastStatusSpec = { kind: 'initial' };

    function t(key, fallback, params) {
        if (window.CGI18n && typeof window.CGI18n.t === 'function') {
            return window.CGI18n.t(key, fallback, params);
        }
        let str = fallback !== undefined ? String(fallback) : String(key);
        if (params && typeof params === 'object') {
            str = str.replace(/\{([a-zA-Z0-9_.-]+)\}/g, (m, k) => (params[k] !== undefined ? String(params[k]) : m));
        }
        return str;
    }

    function fmtNum(n) {
        if (window.CGI18n && typeof window.CGI18n.formatNumber === 'function') {
            return window.CGI18n.formatNumber(n);
        }
        return Number(n).toLocaleString();
    }

    function materialName(material) {
        return t(`elementalsandbox.mat.${material.id}.name`, material.name);
    }

    function materialDesc(material) {
        return t(`elementalsandbox.mat.${material.id}.desc`, material.desc || '');
    }

    function materialUnlock(material) {
        return t(`elementalsandbox.unlock.${material.id}`, material.unlock || '');
    }

    function materialCategory(type) {
        const defaults = { powder: 'Powder', liquid: 'Liquid', solid: 'Solid', gas: 'Gas' };
        return t(`elementalsandbox.category.${type}`, defaults[type] || type);
    }

    function achievementName(achievement) {
        return t(`elementalsandbox.ach.${achievement.id}.name`, achievement.name);
    }

    function achievementDesc(achievement) {
        return t(`elementalsandbox.ach.${achievement.id}.desc`, achievement.description);
    }

    function sceneName(sceneId) {
        const defaults = { meadow: 'Meadow', ocean: 'Ocean', desert: 'Desert', aurora: 'Aurora' };
        return t(`elementalsandbox.scene.${sceneId}`, defaults[sceneId] || sceneId);
    }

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
        const isDay = daylight >= 0.35;
        if (totalMinutes !== lastDisplayedMinute) {
            lastDisplayedMinute = totalMinutes;
            lastDaylightState = isDay;
            worldTimeLabel.textContent = `${String(Math.floor(totalMinutes / 60)).padStart(2, '0')}:${String(totalMinutes % 60).padStart(2, '0')}`;
            timeIcon.classList.toggle('fa-sun', isDay);
            timeIcon.classList.toggle('fa-moon', !isDay);
            timeIcon.title = isDay
                ? t('elementalsandbox.daytime', 'Daytime')
                : t('elementalsandbox.nighttime', 'Nighttime');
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
            setStatusState({ kind: 'loadDiscoveriesErr' });
        }
    }

    function saveProgress() {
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

    function renderStatusText(spec) {
        if (!spec) return '';
        switch (spec.kind) {
            case 'initial':
                return t('elementalsandbox.status.initial', 'Start with soil and water. Plant a seed in the mud.');
            case 'loadDiscoveriesErr':
                return t('elementalsandbox.status.loadDiscoveriesErr', 'Saved discoveries could not be loaded in this browser.');
            case 'loadBackgroundErr':
                return t('elementalsandbox.status.loadBackgroundErr', 'Saved background could not be loaded in this browser.');
            case 'backgroundUnavailable':
                return t('elementalsandbox.status.backgroundUnavailable', 'That background is unavailable.');
            case 'sceneSelected':
                return t('elementalsandbox.status.sceneSelected', '{scene} scene selected.', {
                    scene: sceneName(spec.sceneId)
                });
            case 'backgroundStorageErr':
                return t('elementalsandbox.status.backgroundStorageErr', 'Background changed, but browser storage is unavailable.');
            case 'eraserSelected':
                return t('elementalsandbox.status.eraserSelected', 'Eraser selected. Draw over anything to remove it.');
            case 'materialSelected': {
                const mat = MATERIALS.find(item => item.id === spec.materialId);
                const name = mat ? materialName(mat) : spec.materialId;
                return t('elementalsandbox.status.materialSelected', '{name} selected. Drag across the world to draw.', { name });
            }
            case 'achievementStorageErr': {
                const ach = ACHIEVEMENTS.find(item => item.id === spec.achievementId);
                const name = ach ? achievementName(ach) : spec.achievementId;
                return t('elementalsandbox.status.achievementStorageErr', 'Achievement unlocked: {name}. Browser storage is unavailable.', { name });
            }
            case 'discovered': {
                const mat = MATERIALS.find(item => item.id === spec.materialId);
                const name = mat ? materialName(mat) : spec.materialId;
                return spec.saved
                    ? t('elementalsandbox.status.discovered', 'New material discovered: {name}. It is now in your palette.', { name })
                    : t('elementalsandbox.status.discoveredUnsaved', 'New material discovered: {name}, but browser storage is unavailable.', { name });
            }
            case 'clearWorld':
                return t('elementalsandbox.status.clearWorld', 'Fresh canvas. Your field journal is safe.');
            case 'paused':
                return t('elementalsandbox.status.paused', 'Simulation paused. Your world is waiting.');
            case 'running':
                return t('elementalsandbox.status.running', 'Simulation running at {speed}× speed.', { speed: spec.speed });
            case 'speedSet':
                return t('elementalsandbox.status.speedSet', 'Simulation speed set to {speed}×.', { speed: spec.speed });
            default:
                return '';
        }
    }

    function setStatusState(spec) {
        lastStatusSpec = spec;
        statusMessage.textContent = renderStatusText(spec);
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
            setStatusState({ kind: 'loadBackgroundErr' });
        }
    }

    function changeBackground() {
        const background = backgroundSelect.value;
        if (!BACKGROUNDS.has(background)) {
            setStatusState({ kind: 'backgroundUnavailable' });
            return;
        }
        document.body.dataset.background = background;
        try {
            localStorage.setItem(BACKGROUND_KEY, background);
            setStatusState({ kind: 'sceneSelected', sceneId: background });
        } catch (error) {
            console.warn('Could not save sandbox background:', error);
            setStatusState({ kind: 'backgroundStorageErr' });
        }
    }

    function renderPalette() {
        palette.replaceChildren();
        const eraserLabel = t('elementalsandbox.eraser', 'Eraser');
        const eraser = document.createElement('button');
        eraser.type = 'button';
        eraser.dataset.material = 'eraser';
        eraser.className = `material-btn${selectedMaterial === 'eraser' ? ' selected' : ''}`;
        eraser.setAttribute('aria-pressed', String(selectedMaterial === 'eraser'));
        eraser.setAttribute('aria-label', eraserLabel);
        eraser.title = t('elementalsandbox.eraserTitle', 'Eraser — Remove placed materials.');
        eraser.innerHTML = `<i class="fa-solid fa-eraser" aria-hidden="true"></i><span></span>`;
        eraser.querySelector('span').textContent = eraserLabel;
        eraser.addEventListener('click', () => selectMaterial('eraser'));
        palette.append(eraser);

        for (const material of MATERIALS) {
            const button = document.createElement('button');
            const isUnlocked = unlocked.has(material.id);
            const name = materialName(material);
            const cat = materialCategory(material.type);
            const desc = materialDesc(material);
            const hint = materialUnlock(material);
            button.type = 'button';
            button.dataset.material = material.id;
            button.className = `material-btn${selectedMaterial === material.id ? ' selected' : ''}`;
            button.disabled = !isUnlocked;
            button.setAttribute('aria-pressed', String(selectedMaterial === material.id));
            button.setAttribute('aria-label', isUnlocked
                ? `${name} (${cat})`
                : t('elementalsandbox.lockedAria', '{name} locked. {hint}', { name, hint }));
            button.title = isUnlocked
                ? `${name} (${cat}) — ${desc}`
                : hint;
            button.innerHTML = `<span class="swatch" style="background:${material.color}"></span><span class="mat-name"></span>${isUnlocked ? '' : '<i class="fa-solid fa-lock locked-icon" aria-hidden="true"></i>'}`;
            button.querySelector('.mat-name').textContent = name;
            button.addEventListener('click', () => selectMaterial(material.id));
            palette.append(button);
        }
    }

    function selectMaterial(id) {
        selectedMaterial = id;
        renderPalette();
        if (id === 'eraser') {
            setStatusState({ kind: 'eraserSelected' });
        } else {
            setStatusState({ kind: 'materialSelected', materialId: id });
        }
    }

    function renderDiscoveries() {
        const found = DISCOVERABLE.filter(material => unlocked.has(material.id));
        const rank = found.length < 3
            ? t('elementalsandbox.rank.beginner', 'Curious beginner')
            : found.length < 7
                ? t('elementalsandbox.rank.tinkerer', 'Elemental tinkerer')
                : t('elementalsandbox.rank.master', 'Master alchemist');
        document.getElementById('rank-name').textContent = rank;
        document.getElementById('discovery-count').textContent = t('elementalsandbox.discoveryCount', '{found} / {total} found', {
            found: fmtNum(found.length),
            total: fmtNum(DISCOVERABLE.length)
        });
        document.getElementById('discovery-badge').textContent = fmtNum(found.length);
        document.getElementById('progress-fill').style.width = `${(found.length / DISCOVERABLE.length) * 100}%`;
        progressTrack.setAttribute('aria-valuemax', String(DISCOVERABLE.length));
        progressTrack.setAttribute('aria-valuenow', String(found.length));

        const list = document.getElementById('discovery-list');
        list.replaceChildren();
        for (const material of DISCOVERABLE) {
            const row = document.createElement('div');
            const isFound = unlocked.has(material.id);
            row.className = `discovery${isFound ? ' found' : ''}`;
            const icon = document.createElement('i');
            icon.className = `fa-solid ${isFound ? 'fa-check' : 'fa-lock'}`;
            icon.setAttribute('aria-hidden', 'true');
            const span = document.createElement('span');
            span.textContent = isFound
                ? t('elementalsandbox.discoveredItem', 'Discovered: {name}', { name: materialName(material) })
                : materialUnlock(material);
            row.append(icon, span);
            list.append(row);
        }
    }

    function renderAchievements() {
        const earned = ACHIEVEMENTS.filter(achievement => earnedAchievements.has(achievement.id));
        document.getElementById('achievement-count').textContent = `${fmtNum(earned.length)} / ${fmtNum(ACHIEVEMENTS.length)}`;
        achievementList.replaceChildren();
        for (const achievement of ACHIEVEMENTS) {
            const isEarned = earnedAchievements.has(achievement.id);
            const row = document.createElement('div');
            row.className = `achievement-row${isEarned ? ' unlocked' : ''}`;
            row.innerHTML = `<span class="achievement-icon"><i class="fa-solid ${isEarned ? achievement.icon : 'fa-lock'}" aria-hidden="true"></i></span>`;
            const copy = document.createElement('span');
            copy.className = 'achievement-copy';
            const name = document.createElement('strong');
            name.textContent = isEarned ? achievementName(achievement) : '???';
            const description = document.createElement('span');
            description.textContent = isEarned
                ? achievementDesc(achievement)
                : t('elementalsandbox.ach.lockedHint', 'Keep experimenting to unlock this.');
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
        const heading = document.createElement('span');
        heading.textContent = t('elementalsandbox.ach.unlockedTitle', 'Achievement unlocked');
        const name = document.createElement('strong');
        name.textContent = achievementName(achievement);
        const description = document.createElement('small');
        description.textContent = achievementDesc(achievement);
        copy.append(heading, name, description);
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
        if (!saveProgress()) setStatusState({ kind: 'achievementStorageErr', achievementId: id });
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
        setStatusState({ kind: 'discovered', materialId: id, saved });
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

    function clearWorld() {
        grid.fill(AIR);
        age.fill(0);
        heat.fill(0);
        fuel.fill(0);
        treeStage.fill(0);
        treeBranch.fill(0);
        flowDir.fill(0);
        processed.fill(0);
        renderWorld();
        updateParticleCount();
        setStatusState({ kind: 'clearWorld' });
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
        processed[a] = 1;
        processed[b] = 1;
    }

    function transform(index, id, life = 0, leavesAsh = false) {
        grid[index] = MATERIAL_CODE[id];
        age[index] = life;
        heat[index] = 0;
        fuel[index] = leavesAsh ? 1 : 0;
        treeStage[index] = 0;
        treeBranch[index] = 0;
        processed[index] = 1;
        discover(id);
    }

    function putLeaf(x, y) {
        if (!inside(x, y)) return;
        const index = indexOf(x, y);
        if (grid[index] !== AIR) return;
        grid[index] = MATERIAL_CODE.leaves;
        processed[index] = 1;
        discover('leaves');
    }

    function growSeed(index, y) {
        if (y + 1 >= HEIGHT || grid[index + WIDTH] !== MATERIAL_CODE.mud) return false;
        if (currentDaylight() < 0.25) return true;
        age[index]++;
        if (age[index] < 24) return true;
        grid[index] = MATERIAL_CODE.wood;
        age[index] = 0;
        treeStage[index] = 1;
        processed[index] = 1;
        discover('wood');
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
        putLeaf(x, y - 1);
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

        const nextX = x + direction;
        const nextY = y - (stage % 2 === 0 ? 1 : 0);
        if (stage < BRANCH_MAX_LENGTH && inside(nextX, nextY) && grid[indexOf(nextX, nextY)] === AIR) {
            const next = indexOf(nextX, nextY);
            grid[next] = MATERIAL_CODE.wood;
            treeBranch[next] = direction * (stage + 1 + (isCrown ? CROWN_BRANCH_OFFSET : 0));
            treeBranch[index] = 0;
            age[index] = 0;
            processed[next] = 1;
            putLeaf(x - direction, y - 1);
            if (stage >= 2) {
                putLeaf(x - direction, y - 2);
                putLeaf(x - direction * 2, y - 1);
            }
            if (stage % 2 === 0) putLeaf(x - direction, y + 1);
            return true;
        }

        treeBranch[index] = 0;
        putLeaf(x, y - 1);
        putLeaf(x, y + 1);
        putLeaf(x - direction, y - 1);
        putLeaf(x - direction, y - 2);
        putLeaf(x - direction * 2, y - 1);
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

        const directions = Math.random() < 0.5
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
                if (above !== -1 && grid[above] === AIR && Math.random() < 0.08) {
                    transform(above, 'flower');
                }
                return true;
            }
        }

        const above = y > 0 ? index - WIDTH : -1;
        if (above !== -1 && grid[above] === AIR && Math.random() < 0.12) {
            transform(above, 'flower');
            return true;
        }
        return true;
    }

    function spawnSmoke(x, y) {
        if (!inside(x, y)) return;
        const index = indexOf(x, y);
        if (grid[index] !== AIR) return;
        grid[index] = MATERIAL_CODE.smoke;
        age[index] = 100;
        processed[index] = 1;
        discover('smoke');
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

        if (BURNABLE.has(grid[index]) && nearbyFire(x, y) && Math.random() < 0.035) {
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
                        if (BURNABLE.has(grid[neighbor]) && Math.random() < 0.12) {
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
        const firstDirection = Math.random() < 0.5 ? -1 : 1;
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
            dir = Math.random() < 0.5 ? -1 : 1;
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
        const firstDirection = Math.random() < 0.5 ? -1 : 1;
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
        document.getElementById('particle-count').textContent = fmtNum(count);
    }

    function canvasPoint(event) {
        const bounds = canvas.getBoundingClientRect();
        return {
            x: Math.max(0, Math.min(WIDTH - 1, Math.floor((event.clientX - bounds.left) * WIDTH / bounds.width))),
            y: Math.max(0, Math.min(HEIGHT - 1, Math.floor((event.clientY - bounds.top) * HEIGHT / bounds.height)))
        };
    }

    function paintStamp(point) {
        const radius = Math.floor((brushSize - 1) / 2);
        const code = selectedMaterial === 'eraser' ? AIR : MATERIAL_CODE[selectedMaterial];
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
            }
        }
    }

    function paintPoint(point) {
        paintStamp(point);
        renderWorld();
        updateParticleCount();
    }

    function paintLine(from, to) {
        const distance = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
        const steps = Math.max(1, distance);
        for (let step = 0; step <= steps; step++) {
            const fraction = step / steps;
            paintStamp({
                x: Math.round(from.x + (to.x - from.x) * fraction),
                y: Math.round(from.y + (to.y - from.y) * fraction)
            });
        }
        renderWorld();
        updateParticleCount();
    }

    function resizeWorld() {
        const oldWidth = WIDTH;
        const oldHeight = HEIGHT;
        const oldGrid = grid;
        const oldAge = age;
        const oldHeat = heat;
        const oldFuel = fuel;
        const oldStage = treeStage;
        const oldBranch = treeBranch;
        const pixelSize = Math.max(2, Math.min(4, window.innerWidth / 420, window.innerHeight / 280));
        WIDTH = Math.max(80, Math.min(420, Math.round(window.innerWidth / pixelSize)));
        HEIGHT = Math.max(80, Math.min(280, Math.round(window.innerHeight / pixelSize)));
        SIZE = WIDTH * HEIGHT;
        resizeSky();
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

        if (oldGrid.length) {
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
                }
            }
        }
        renderWorld();
        updateParticleCount();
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
        renderSky(time);
        renderWorld();
        if (time - lastStatsTime > 500) {
            updateParticleCount();
            lastStatsTime = time;
        }
        requestAnimationFrame(frame);
    }

    canvas.addEventListener('pointerdown', event => {
        painting = true;
        lastPoint = canvasPoint(event);
        canvas.setPointerCapture(event.pointerId);
        paintPoint(lastPoint);
        event.preventDefault();
    });
    canvas.addEventListener('pointermove', event => {
        if (!painting || !lastPoint) return;
        const point = canvasPoint(event);
        paintLine(lastPoint, point);
        lastPoint = point;
    });
    function stopPainting() {
        painting = false;
        lastPoint = null;
    }
    canvas.addEventListener('pointerup', stopPainting);
    canvas.addEventListener('pointercancel', stopPainting);
    canvas.addEventListener('contextmenu', event => event.preventDefault());

    function syncPauseButton() {
        pauseButton.setAttribute('aria-pressed', String(paused));
        pauseButton.setAttribute('aria-label', paused
            ? t('elementalsandbox.aria.resume', 'Resume simulation')
            : t('elementalsandbox.aria.pause', 'Pause simulation'));
        const label = paused
            ? t('elementalsandbox.resume', 'Resume')
            : t('elementalsandbox.pause', 'Pause');
        pauseButton.innerHTML = `<i class="fa-solid fa-${paused ? 'play' : 'pause'}" aria-hidden="true"></i><span class="tool-label"></span>`;
        pauseButton.querySelector('.tool-label').textContent = label;
    }

    pauseButton.addEventListener('click', () => {
        paused = !paused;
        syncPauseButton();
        setStatusState(paused ? { kind: 'paused' } : { kind: 'running', speed: speedSelect.value });
        lastFrameTime = 0;
    });
    document.getElementById('clear-button').addEventListener('click', clearWorld);
    brushInput.addEventListener('input', () => {
        brushSize = Number(brushInput.value);
        brushValue.textContent = fmtNum(brushSize);
    });
    speedSelect.addEventListener('change', () => {
        setStatusState({ kind: 'speedSet', speed: speedSelect.value });
        accumulator = 0;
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
    window.addEventListener('resize', resizeWorld);

    // Mount header language switcher (standalone page without cg-shell.js)
    let langSwitcherEl = null;
    const topActionsEl = document.getElementById('sandbox-top-actions');
    if (topActionsEl && window.CGI18n && typeof window.CGI18n.createSwitcher === 'function') {
        langSwitcherEl = window.CGI18n.createSwitcher({ variant: 'topbar', compact: true });
        topActionsEl.appendChild(langSwitcherEl);
    }

    // Responsive mobile burger menu drawer (reparents live DOM controls on <= 780px / <= 500px height)
    let closeSandboxDrawer = null;
    let syncMenuBtnAria = null;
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
            { el: progressBtn, host: journalHost },
            { el: langSwitcherEl, host: journalHost }
        ].filter(item => item.el);

        let movedRecords = [];
        let isOpen = false;

        function setOpen(open) {
            isOpen = Boolean(open);
            drawer.classList.toggle('open', isOpen);
            backdrop.classList.toggle('open', isOpen);
            menuBtn.setAttribute('aria-expanded', String(isOpen));
            menuBtn.setAttribute('aria-label', isOpen
                ? t('elementalsandbox.drawer.closeMenu', 'Close sandbox menu')
                : t('elementalsandbox.drawer.openMenu', 'Open sandbox menu'));
            menuBtn.innerHTML = isOpen
                ? '<i class="fa-solid fa-xmark" aria-hidden="true"></i>'
                : '<i class="fa-solid fa-bars" aria-hidden="true"></i>';
        }
        closeSandboxDrawer = () => setOpen(false);
        syncMenuBtnAria = () => {
            menuBtn.setAttribute('aria-label', isOpen
                ? t('elementalsandbox.drawer.closeMenu', 'Close sandbox menu')
                : t('elementalsandbox.drawer.openMenu', 'Open sandbox menu'));
        };

        function syncDrawerPlacement() {
            const mobile = mobileMQ ? mobileMQ.matches : (window.innerWidth <= 780 || window.innerHeight <= 500);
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
        syncMenuBtnAria();
    })();

    function syncLocaleUI() {
        syncPauseButton();
        if (typeof syncMenuBtnAria === 'function') syncMenuBtnAria();
        brushValue.textContent = fmtNum(brushSize);
        renderPalette();
        renderDiscoveries();
        renderAchievements();
        updateParticleCount();
        statusMessage.textContent = renderStatusText(lastStatusSpec);
        if (lastDaylightState !== null) {
            timeIcon.title = lastDaylightState
                ? t('elementalsandbox.daytime', 'Daytime')
                : t('elementalsandbox.nighttime', 'Nighttime');
        }
    }

    if (window.CGI18n && typeof window.CGI18n.onLangChange === 'function') {
        window.CGI18n.onLangChange(() => {
            syncLocaleUI();
        });
    }

    loadDiscoveries();
    loadBackground();
    syncLocaleUI();
    resizeWorld();
    requestAnimationFrame(frame);
})();
