// --- Web Audio Synthesizer ---
let audioCtx = null;
let audioBus = null;
let masterGainNode = null;

function isGlobalSfxMuted() {
    try { return localStorage.getItem('sfx_muted') === '1'; } catch (e) { return false; }
}

function readCgVolume() {
    try {
        const raw = localStorage.getItem('cg_volume');
        if (raw === null || raw === '') return 0.7;
        const n = parseFloat(raw);
        return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0.7;
    } catch (e) {
        return 0.7;
    }
}

function computeMasterGain() {
    if (!settings.sound || isGlobalSfxMuted()) return 0;
    return Math.min(0.42, readCgVolume() * 0.42);
}

function syncMasterGain() {
    if (!masterGainNode || !audioCtx) return;
    const target = computeMasterGain();
    try {
        masterGainNode.gain.setTargetAtTime(target, audioCtx.currentTime, 0.015);
    } catch (e) {
        try { masterGainNode.gain.value = target; } catch (_) {}
    }
}

function ensureAudioBus() {
    if (!audioCtx) return null;
    if (!audioBus) {
        try {
            audioBus = audioCtx.createGain();
            audioBus.gain.setValueAtTime(1, audioCtx.currentTime);

            const lowpass = audioCtx.createBiquadFilter();
            lowpass.type = 'lowpass';
            lowpass.frequency.setValueAtTime(11000, audioCtx.currentTime);
            lowpass.Q.setValueAtTime(0.5, audioCtx.currentTime);

            const compressor = audioCtx.createDynamicsCompressor();
            compressor.threshold.setValueAtTime(-16, audioCtx.currentTime);
            compressor.knee.setValueAtTime(12, audioCtx.currentTime);
            compressor.ratio.setValueAtTime(12, audioCtx.currentTime);
            compressor.attack.setValueAtTime(0.002, audioCtx.currentTime);
            compressor.release.setValueAtTime(0.14, audioCtx.currentTime);

            masterGainNode = audioCtx.createGain();
            masterGainNode.gain.setValueAtTime(computeMasterGain(), audioCtx.currentTime);

            audioBus.connect(lowpass);
            lowpass.connect(compressor);
            compressor.connect(masterGainNode);
            masterGainNode.connect(audioCtx.destination);
        } catch (e) {
            try {
                if (!masterGainNode) masterGainNode = audioCtx.createGain();
                masterGainNode.gain.value = computeMasterGain();
                if (!audioBus) audioBus = masterGainNode;
                masterGainNode.connect(audioCtx.destination);
            } catch (_) {
                audioBus = audioCtx.destination;
            }
        }
    }
    syncMasterGain();
    return audioBus;
}

function initAudio() {
    try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
        ensureAudioBus();
    } catch (e) {}
}

window.addEventListener('storage', (e) => {
    if (e.key === 'cg_volume' || e.key === 'sfx_muted') syncMasterGain();
});

function scheduleTone(type, freqStart, freqEnd, dur, gainPeak, delay = 0) {
    if (!audioCtx || !settings.sound || isGlobalSfxMuted()) return;
    const bus = ensureAudioBus();
    if (!bus) return;
    try {
        const t0 = audioCtx.currentTime + delay;
        const safeDur = Math.max(0.02, dur);
        const safeGain = Math.min(0.10, Math.max(0.0002, gainPeak));
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freqStart, t0);
        if (freqEnd && freqEnd !== freqStart) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + safeDur);
        }
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(safeGain, t0 + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + safeDur);
        osc.connect(gain);
        gain.connect(bus);
        osc.start(t0);
        osc.stop(t0 + safeDur + 0.02);
    } catch (e) {}
}

const Sound = {
    guess() {
        scheduleTone('triangle', 300, 150, 0.08, 0.085);
    },
    win() {
        const notes = [523, 659, 783, 1046];
        notes.forEach((freq, i) => {
            scheduleTone('sine', freq, freq, 0.3, 0.09, i * 0.1);
        });
    },
    lose() {
        scheduleTone('sawtooth', 200, 80, 0.5, 0.08);
    },
    hint() {
        scheduleTone('sine', 880, 880, 0.15, 0.075);
    },
    achievement() {
        [660, 880, 1320].forEach((freq, i) => {
            scheduleTone('triangle', freq, freq, 0.2, 0.09, i * 0.08);
        });
    }
};

// --- Settings ---
const DEFAULT_SETTINGS = { sound: true, rotate: true };
let settings = { ...DEFAULT_SETTINGS };
function loadSettings() {
    try {
        const saved = JSON.parse(localStorage.getItem('earthdle_settings'));
        if (saved) settings = { ...DEFAULT_SETTINGS, ...saved };
    } catch (e) {}
}
function saveSettings() {
    try { localStorage.setItem('earthdle_settings', JSON.stringify(settings)); } catch (e) {}
}

// --- Stats ---
const STATS_KEY = 'earthdle_stats';
let stats = { played: 0, wins: 0, currentStreak: 0, bestStreak: 0, distribution: [0,0,0,0,0,0] };
function loadStats() {
    try {
        const saved = JSON.parse(localStorage.getItem(STATS_KEY));
        if (saved && typeof saved === 'object') {
            const toNonNegInt = (v) => {
                const n = Number(v);
                return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
            };
            stats = {
                played: toNonNegInt(saved.played),
                wins: toNonNegInt(saved.wins),
                currentStreak: toNonNegInt(saved.currentStreak),
                bestStreak: toNonNegInt(saved.bestStreak),
                distribution: Array.isArray(saved.distribution) && saved.distribution.length === 6
                    ? saved.distribution.map(toNonNegInt)
                    : [0, 0, 0, 0, 0, 0]
            };
        }
    } catch (e) {}
}
function saveStats() {
    if (typeof isMpActive === 'function' && isMpActive()) return;
    try { localStorage.setItem(STATS_KEY, JSON.stringify(stats)); } catch (e) {}
}
function recordGame(won, guessesUsed) {
    if (typeof isMpActive === 'function' && isMpActive()) return;
    stats.played++;
    if (won) {
        stats.wins++;
        stats.currentStreak++;
        stats.bestStreak = Math.max(stats.bestStreak, stats.currentStreak);
        const idx = Math.max(0, Math.min(guessesUsed - 1, 5));
        stats.distribution[idx]++;
    } else {
        stats.currentStreak = 0;
    }
    saveStats();
    updateHudStats();
    checkAchievements(won, guessesUsed);
}

// --- Achievements ---
const ACHIEVEMENTS_KEY = 'earthdle_achievements';
let achievements = {};
function loadAchievements() {
    try {
        achievements = JSON.parse(localStorage.getItem(ACHIEVEMENTS_KEY)) || {};
    } catch (e) { achievements = {}; }
}
function saveAchievements() {
    if (typeof isMpActive === 'function' && isMpActive()) return;
    try { localStorage.setItem(ACHIEVEMENTS_KEY, JSON.stringify(achievements)); } catch (e) {}
}
function unlockAchievement(id, name) {
    if (achievements[id]) return;
    achievements[id] = true;
    saveAchievements();
    toastEl.textContent = `🏆 Achievement Unlocked: ${name}!`;
    Sound.achievement();
}
function checkAchievements(won, guessesUsed) {
    if (won && stats.wins === 1) unlockAchievement('first_win', 'First Win');
    if (won && guessesUsed === 1) unlockAchievement('sharpshooter', 'Sharpshooter');
    if (won && guessesUsed === 6) unlockAchievement('comeback', 'Comeback');
    if (stats.wins >= 10) unlockAchievement('globe_trotter', 'Globe Trotter');
    if (stats.played >= 30) unlockAchievement('explorer', 'Explorer');
}

// --- Country Facts Dataset (embedded, offline-friendly) ---
const COUNTRY_FACTS = {
    'Afghanistan': { flag: '🇦🇫', capital: 'Kabul', population: '38.9M', area: '652,230 km²', continent: 'Asia' },
    'Albania': { flag: '🇦🇱', capital: 'Tirana', population: '2.8M', area: '28,748 km²', continent: 'Europe' },
    'Algeria': { flag: '🇩🇿', capital: 'Algiers', population: '43.9M', area: '2,381,741 km²', continent: 'Africa' },
    'Angola': { flag: '🇦🇴', capital: 'Luanda', population: '32.9M', area: '1,246,700 km²', continent: 'Africa' },
    'Argentina': { flag: '🇦🇷', capital: 'Buenos Aires', population: '45.2M', area: '2,780,400 km²', continent: 'South America' },
    'Armenia': { flag: '🇦🇲', capital: 'Yerevan', population: '3.0M', area: '29,743 km²', continent: 'Asia' },
    'Australia': { flag: '🇦🇺', capital: 'Canberra', population: '25.7M', area: '7,692,024 km²', continent: 'Oceania' },
    'Austria': { flag: '🇦🇹', capital: 'Vienna', population: '9.0M', area: '83,871 km²', continent: 'Europe' },
    'Azerbaijan': { flag: '🇦🇿', capital: 'Baku', population: '10.1M', area: '86,600 km²', continent: 'Asia' },
    'Bahamas': { flag: '🇧🇸', capital: 'Nassau', population: '0.4M', area: '13,943 km²', continent: 'North America' },
    'Bahrain': { flag: '🇧🇭', capital: 'Manama', population: '1.7M', area: '765 km²', continent: 'Asia' },
    'Bangladesh': { flag: '🇧🇩', capital: 'Dhaka', population: '164.7M', area: '147,570 km²', continent: 'Asia' },
    'Belarus': { flag: '🇧🇾', capital: 'Minsk', population: '9.4M', area: '207,600 km²', continent: 'Europe' },
    'Belgium': { flag: '🇧🇪', capital: 'Brussels', population: '11.6M', area: '30,528 km²', continent: 'Europe' },
    'Belize': { flag: '🇧🇿', capital: 'Belmopan', population: '0.4M', area: '22,966 km²', continent: 'North America' },
    'Benin': { flag: '🇧🇯', capital: 'Porto-Novo', population: '12.1M', area: '112,622 km²', continent: 'Africa' },
    'Bhutan': { flag: '🇧🇹', capital: 'Thimphu', population: '0.8M', area: '38,394 km²', continent: 'Asia' },
    'Bolivia': { flag: '🇧🇴', capital: 'Sucre', population: '11.7M', area: '1,098,581 km²', continent: 'South America' },
    'Bosnia and Herzegovina': { flag: '🇧🇦', capital: 'Sarajevo', population: '3.3M', area: '51,197 km²', continent: 'Europe' },
    'Botswana': { flag: '🇧🇼', capital: 'Gaborone', population: '2.4M', area: '581,730 km²', continent: 'Africa' },
    'Brazil': { flag: '🇧🇷', capital: 'Brasília', population: '212.6M', area: '8,515,767 km²', continent: 'South America' },
    'Brunei': { flag: '🇧🇳', capital: 'Bandar Seri Begawan', population: '0.4M', area: '5,765 km²', continent: 'Asia' },
    'Bulgaria': { flag: '🇧🇬', capital: 'Sofia', population: '6.9M', area: '110,879 km²', continent: 'Europe' },
    'Burkina Faso': { flag: '🇧🇫', capital: 'Ouagadougou', population: '20.9M', area: '274,200 km²', continent: 'Africa' },
    'Burundi': { flag: '🇧🇮', capital: 'Gitega', population: '11.9M', area: '27,834 km²', continent: 'Africa' },
    'Cambodia': { flag: '🇰🇭', capital: 'Phnom Penh', population: '16.7M', area: '181,035 km²', continent: 'Asia' },
    'Cameroon': { flag: '🇨🇲', capital: 'Yaoundé', population: '26.5M', area: '475,442 km²', continent: 'Africa' },
    'Canada': { flag: '🇨🇦', capital: 'Ottawa', population: '37.7M', area: '9,984,670 km²', continent: 'North America' },
    'Central African Republic': { flag: '🇨🇫', capital: 'Bangui', population: '4.8M', area: '622,984 km²', continent: 'Africa' },
    'Chad': { flag: '🇹🇩', capital: "N'Djamena", population: '16.4M', area: '1,284,000 km²', continent: 'Africa' },
    'Chile': { flag: '🇨🇱', capital: 'Santiago', population: '19.1M', area: '756,102 km²', continent: 'South America' },
    'China': { flag: '🇨🇳', capital: 'Beijing', population: '1.4B', area: '9,596,961 km²', continent: 'Asia' },
    'Colombia': { flag: '🇨🇴', capital: 'Bogotá', population: '50.9M', area: '1,141,748 km²', continent: 'South America' },
    'Congo': { flag: '🇨🇬', capital: 'Brazzaville', population: '5.5M', area: '342,000 km²', continent: 'Africa' },
    'Costa Rica': { flag: '🇨🇷', capital: 'San José', population: '5.1M', area: '51,100 km²', continent: 'North America' },
    'Croatia': { flag: '🇭🇷', capital: 'Zagreb', population: '4.1M', area: '56,594 km²', continent: 'Europe' },
    'Cuba': { flag: '🇨🇺', capital: 'Havana', population: '11.3M', area: '109,884 km²', continent: 'North America' },
    'Cyprus': { flag: '🇨🇾', capital: 'Nicosia', population: '1.2M', area: '9,251 km²', continent: 'Europe' },
    'Czech Republic': { flag: '🇨🇿', capital: 'Prague', population: '10.7M', area: '78,865 km²', continent: 'Europe' },
    'Denmark': { flag: '🇩🇰', capital: 'Copenhagen', population: '5.8M', area: '43,094 km²', continent: 'Europe' },
    'Djibouti': { flag: '🇩🇯', capital: 'Djibouti', population: '1.0M', area: '23,200 km²', continent: 'Africa' },
    'Dominican Republic': { flag: '🇩🇴', capital: 'Santo Domingo', population: '10.8M', area: '48,671 km²', continent: 'North America' },
    'Ecuador': { flag: '🇪🇨', capital: 'Quito', population: '17.6M', area: '283,561 km²', continent: 'South America' },
    'Egypt': { flag: '🇪🇬', capital: 'Cairo', population: '102.3M', area: '1,001,450 km²', continent: 'Africa' },
    'El Salvador': { flag: '🇸🇻', capital: 'San Salvador', population: '6.5M', area: '21,041 km²', continent: 'North America' },
    'Estonia': { flag: '🇪🇪', capital: 'Tallinn', population: '1.3M', area: '45,228 km²', continent: 'Europe' },
    'Eswatini': { flag: '🇸🇿', capital: 'Mbabane', population: '1.2M', area: '17,364 km²', continent: 'Africa' },
    'Ethiopia': { flag: '🇪🇹', capital: 'Addis Ababa', population: '114.9M', area: '1,104,300 km²', continent: 'Africa' },
    'Fiji': { flag: '🇫🇯', capital: 'Suva', population: '0.9M', area: '18,274 km²', continent: 'Oceania' },
    'Finland': { flag: '🇫🇮', capital: 'Helsinki', population: '5.5M', area: '338,424 km²', continent: 'Europe' },
    'France': { flag: '🇫🇷', capital: 'Paris', population: '67.4M', area: '643,801 km²', continent: 'Europe' },
    'Gabon': { flag: '🇬🇦', capital: 'Libreville', population: '2.2M', area: '267,668 km²', continent: 'Africa' },
    'Gambia': { flag: '🇬🇲', capital: 'Banjul', population: '2.4M', area: '11,295 km²', continent: 'Africa' },
    'Georgia': { flag: '🇬🇪', capital: 'Tbilisi', population: '4.0M', area: '69,700 km²', continent: 'Asia' },
    'Germany': { flag: '🇩🇪', capital: 'Berlin', population: '83.2M', area: '357,022 km²', continent: 'Europe' },
    'Ghana': { flag: '🇬🇭', capital: 'Accra', population: '31.1M', area: '238,533 km²', continent: 'Africa' },
    'Greece': { flag: '🇬🇷', capital: 'Athens', population: '10.4M', area: '131,957 km²', continent: 'Europe' },
    'Guatemala': { flag: '🇬🇹', capital: 'Guatemala City', population: '17.9M', area: '108,889 km²', continent: 'North America' },
    'Guinea': { flag: '🇬🇳', capital: 'Conakry', population: '13.1M', area: '245,857 km²', continent: 'Africa' },
    'Guyana': { flag: '🇬🇾', capital: 'Georgetown', population: '0.8M', area: '214,969 km²', continent: 'South America' },
    'Haiti': { flag: '🇭🇹', capital: 'Port-au-Prince', population: '11.4M', area: '27,750 km²', continent: 'North America' },
    'Honduras': { flag: '🇭🇳', capital: 'Tegucigalpa', population: '9.9M', area: '112,492 km²', continent: 'North America' },
    'Hungary': { flag: '🇭🇺', capital: 'Budapest', population: '9.7M', area: '93,028 km²', continent: 'Europe' },
    'Iceland': { flag: '🇮🇸', capital: 'Reykjavík', population: '0.4M', area: '103,000 km²', continent: 'Europe' },
    'India': { flag: '🇮🇳', capital: 'New Delhi', population: '1.4B', area: '3,287,263 km²', continent: 'Asia' },
    'Indonesia': { flag: '🇮🇩', capital: 'Jakarta', population: '273.5M', area: '1,904,569 km²', continent: 'Asia' },
    'Iran': { flag: '🇮🇷', capital: 'Tehran', population: '83.9M', area: '1,648,195 km²', continent: 'Asia' },
    'Iraq': { flag: '🇮🇶', capital: 'Baghdad', population: '40.2M', area: '438,317 km²', continent: 'Asia' },
    'Ireland': { flag: '🇮🇪', capital: 'Dublin', population: '4.9M', area: '70,273 km²', continent: 'Europe' },
    'Israel': { flag: '🇮🇱', capital: 'Jerusalem', population: '9.2M', area: '20,770 km²', continent: 'Asia' },
    'Italy': { flag: '🇮🇹', capital: 'Rome', population: '60.4M', area: '301,340 km²', continent: 'Europe' },
    'Jamaica': { flag: '🇯🇲', capital: 'Kingston', population: '2.9M', area: '10,991 km²', continent: 'North America' },
    'Japan': { flag: '🇯🇵', capital: 'Tokyo', population: '125.8M', area: '377,930 km²', continent: 'Asia' },
    'Jordan': { flag: '🇯🇴', capital: 'Amman', population: '10.2M', area: '89,342 km²', continent: 'Asia' },
    'Kazakhstan': { flag: '🇰🇿', capital: 'Nur-Sultan', population: '18.8M', area: '2,724,900 km²', continent: 'Asia' },
    'Kenya': { flag: '🇰🇪', capital: 'Nairobi', population: '53.8M', area: '580,367 km²', continent: 'Africa' },
    'Kuwait': { flag: '🇰🇼', capital: 'Kuwait City', population: '4.3M', area: '17,818 km²', continent: 'Asia' },
    'Kyrgyzstan': { flag: '🇰🇬', capital: 'Bishkek', population: '6.5M', area: '199,951 km²', continent: 'Asia' },
    'Laos': { flag: '🇱🇦', capital: 'Vientiane', population: '7.3M', area: '236,800 km²', continent: 'Asia' },
    'Latvia': { flag: '🇱🇻', capital: 'Riga', population: '1.9M', area: '64,589 km²', continent: 'Europe' },
    'Lebanon': { flag: '🇱🇧', capital: 'Beirut', population: '6.8M', area: '10,400 km²', continent: 'Asia' },
    'Lesotho': { flag: '🇱🇸', capital: 'Maseru', population: '2.1M', area: '30,355 km²', continent: 'Africa' },
    'Liberia': { flag: '🇱🇷', capital: 'Monrovia', population: '5.1M', area: '111,369 km²', continent: 'Africa' },
    'Libya': { flag: '🇱🇾', capital: 'Tripoli', population: '6.9M', area: '1,759,540 km²', continent: 'Africa' },
    'Lithuania': { flag: '🇱🇹', capital: 'Vilnius', population: '2.8M', area: '65,300 km²', continent: 'Europe' },
    'Luxembourg': { flag: '🇱🇺', capital: 'Luxembourg', population: '0.6M', area: '2,586 km²', continent: 'Europe' },
    'Madagascar': { flag: '🇲🇬', capital: 'Antananarivo', population: '27.7M', area: '587,041 km²', continent: 'Africa' },
    'Malawi': { flag: '🇲🇼', capital: 'Lilongwe', population: '19.1M', area: '118,484 km²', continent: 'Africa' },
    'Malaysia': { flag: '🇲🇾', capital: 'Kuala Lumpur', population: '32.4M', area: '330,803 km²', continent: 'Asia' },
    'Mali': { flag: '🇲🇱', capital: 'Bamako', population: '20.3M', area: '1,240,192 km²', continent: 'Africa' },
    'Mauritania': { flag: '🇲🇷', capital: 'Nouakchott', population: '4.6M', area: '1,030,700 km²', continent: 'Africa' },
    'Mexico': { flag: '🇲🇽', capital: 'Mexico City', population: '128.9M', area: '1,964,375 km²', continent: 'North America' },
    'Moldova': { flag: '🇲🇩', capital: 'Chișinău', population: '4.0M', area: '33,846 km²', continent: 'Europe' },
    'Mongolia': { flag: '🇲🇳', capital: 'Ulaanbaatar', population: '3.3M', area: '1,564,110 km²', continent: 'Asia' },
    'Montenegro': { flag: '🇲🇪', capital: 'Podgorica', population: '0.6M', area: '13,812 km²', continent: 'Europe' },
    'Morocco': { flag: '🇲🇦', capital: 'Rabat', population: '36.9M', area: '446,550 km²', continent: 'Africa' },
    'Mozambique': { flag: '🇲🇿', capital: 'Maputo', population: '31.3M', area: '801,590 km²', continent: 'Africa' },
    'Myanmar': { flag: '🇲🇲', capital: 'Naypyidaw', population: '54.4M', area: '676,578 km²', continent: 'Asia' },
    'Namibia': { flag: '🇳🇦', capital: 'Windhoek', population: '2.5M', area: '825,615 km²', continent: 'Africa' },
    'Nepal': { flag: '🇳🇵', capital: 'Kathmandu', population: '29.1M', area: '147,181 km²', continent: 'Asia' },
    'Netherlands': { flag: '🇳🇱', capital: 'Amsterdam', population: '17.1M', area: '41,850 km²', continent: 'Europe' },
    'New Zealand': { flag: '🇳🇿', capital: 'Wellington', population: '4.8M', area: '268,838 km²', continent: 'Oceania' },
    'Nicaragua': { flag: '🇳🇮', capital: 'Managua', population: '6.6M', area: '130,373 km²', continent: 'North America' },
    'Niger': { flag: '🇳🇪', capital: 'Niamey', population: '24.2M', area: '1,267,000 km²', continent: 'Africa' },
    'Nigeria': { flag: '🇳🇬', capital: 'Abuja', population: '206.1M', area: '923,768 km²', continent: 'Africa' },
    'North Korea': { flag: '🇰🇵', capital: 'Pyongyang', population: '25.8M', area: '120,538 km²', continent: 'Asia' },
    'North Macedonia': { flag: '🇲🇰', capital: 'Skopje', population: '2.1M', area: '25,713 km²', continent: 'Europe' },
    'Norway': { flag: '🇳🇴', capital: 'Oslo', population: '5.4M', area: '323,802 km²', continent: 'Europe' },
    'Oman': { flag: '🇴🇲', capital: 'Muscat', population: '5.1M', area: '309,500 km²', continent: 'Asia' },
    'Pakistan': { flag: '🇵🇰', capital: 'Islamabad', population: '220.9M', area: '881,913 km²', continent: 'Asia' },
    'Panama': { flag: '🇵🇦', capital: 'Panama City', population: '4.3M', area: '75,417 km²', continent: 'North America' },
    'Papua New Guinea': { flag: '🇵🇬', capital: 'Port Moresby', population: '8.9M', area: '462,840 km²', continent: 'Oceania' },
    'Paraguay': { flag: '🇵🇾', capital: 'Asunción', population: '7.1M', area: '406,752 km²', continent: 'South America' },
    'Peru': { flag: '🇵🇪', capital: 'Lima', population: '33.0M', area: '1,285,216 km²', continent: 'South America' },
    'Philippines': { flag: '🇵🇭', capital: 'Manila', population: '109.6M', area: '300,000 km²', continent: 'Asia' },
    'Poland': { flag: '🇵🇱', capital: 'Warsaw', population: '37.8M', area: '312,696 km²', continent: 'Europe' },
    'Portugal': { flag: '🇵🇹', capital: 'Lisbon', population: '10.2M', area: '92,090 km²', continent: 'Europe' },
    'Qatar': { flag: '🇶🇦', capital: 'Doha', population: '2.9M', area: '11,586 km²', continent: 'Asia' },
    'Romania': { flag: '🇷🇴', capital: 'Bucharest', population: '19.2M', area: '238,391 km²', continent: 'Europe' },
    'Russia': { flag: '🇷🇺', capital: 'Moscow', population: '145.9M', area: '17,098,242 km²', continent: 'Europe/Asia' },
    'Rwanda': { flag: '🇷🇼', capital: 'Kigali', population: '12.9M', area: '26,338 km²', continent: 'Africa' },
    'Saudi Arabia': { flag: '🇸🇦', capital: 'Riyadh', population: '34.8M', area: '2,149,690 km²', continent: 'Asia' },
    'Senegal': { flag: '🇸🇳', capital: 'Dakar', population: '16.7M', area: '196,722 km²', continent: 'Africa' },
    'Serbia': { flag: '🇷🇸', capital: 'Belgrade', population: '8.7M', area: '88,361 km²', continent: 'Europe' },
    'Sierra Leone': { flag: '🇸🇱', capital: 'Freetown', population: '8.0M', area: '71,740 km²', continent: 'Africa' },
    'Singapore': { flag: '🇸🇬', capital: 'Singapore', population: '5.9M', area: '728 km²', continent: 'Asia' },
    'Slovakia': { flag: '🇸🇰', capital: 'Bratislava', population: '5.5M', area: '49,035 km²', continent: 'Europe' },
    'Slovenia': { flag: '🇸🇮', capital: 'Ljubljana', population: '2.1M', area: '20,273 km²', continent: 'Europe' },
    'Somalia': { flag: '🇸🇴', capital: 'Mogadishu', population: '15.9M', area: '637,657 km²', continent: 'Africa' },
    'South Africa': { flag: '🇿🇦', capital: 'Pretoria', population: '59.3M', area: '1,221,037 km²', continent: 'Africa' },
    'South Korea': { flag: '🇰🇷', capital: 'Seoul', population: '51.8M', area: '100,210 km²', continent: 'Asia' },
    'South Sudan': { flag: '🇸🇸', capital: 'Juba', population: '11.2M', area: '644,329 km²', continent: 'Africa' },
    'Spain': { flag: '🇪🇸', capital: 'Madrid', population: '46.8M', area: '505,990 km²', continent: 'Europe' },
    'Sri Lanka': { flag: '🇱🇰', capital: 'Colombo', population: '21.4M', area: '65,610 km²', continent: 'Asia' },
    'Sudan': { flag: '🇸🇩', capital: 'Khartoum', population: '43.8M', area: '1,861,484 km²', continent: 'Africa' },
    'Suriname': { flag: '🇸🇷', capital: 'Paramaribo', population: '0.6M', area: '163,821 km²', continent: 'South America' },
    'Sweden': { flag: '🇸🇪', capital: 'Stockholm', population: '10.4M', area: '450,295 km²', continent: 'Europe' },
    'Switzerland': { flag: '🇨🇭', capital: 'Bern', population: '8.6M', area: '41,285 km²', continent: 'Europe' },
    'Syria': { flag: '🇸🇾', capital: 'Damascus', population: '17.5M', area: '185,180 km²', continent: 'Asia' },
    'Taiwan': { flag: '🇹🇼', capital: 'Taipei', population: '23.8M', area: '36,193 km²', continent: 'Asia' },
    'Tajikistan': { flag: '🇹🇯', capital: 'Dushanbe', population: '9.5M', area: '143,100 km²', continent: 'Asia' },
    'Tanzania': { flag: '🇹🇿', capital: 'Dodoma', population: '59.7M', area: '947,300 km²', continent: 'Africa' },
    'Thailand': { flag: '🇹🇭', capital: 'Bangkok', population: '69.8M', area: '513,120 km²', continent: 'Asia' },
    'Togo': { flag: '🇹🇬', capital: 'Lomé', population: '8.3M', area: '56,785 km²', continent: 'Africa' },
    'Trinidad and Tobago': { flag: '🇹🇹', capital: 'Port of Spain', population: '1.4M', area: '5,130 km²', continent: 'North America' },
    'Tunisia': { flag: '🇹🇳', capital: 'Tunis', population: '11.8M', area: '163,610 km²', continent: 'Africa' },
    'Turkey': { flag: '🇹🇷', capital: 'Ankara', population: '84.3M', area: '783,356 km²', continent: 'Europe/Asia' },
    'Turkmenistan': { flag: '🇹🇲', capital: 'Ashgabat', population: '6.0M', area: '488,100 km²', continent: 'Asia' },
    'Uganda': { flag: '🇺🇬', capital: 'Kampala', population: '45.7M', area: '241,550 km²', continent: 'Africa' },
    'Ukraine': { flag: '🇺🇦', capital: 'Kyiv', population: '43.7M', area: '603,550 km²', continent: 'Europe' },
    'United Arab Emirates': { flag: '🇦🇪', capital: 'Abu Dhabi', population: '9.9M', area: '83,600 km²', continent: 'Asia' },
    'United Kingdom': { flag: '🇬🇧', capital: 'London', population: '67.9M', area: '243,610 km²', continent: 'Europe' },
    'United States': { flag: '🇺🇸', capital: 'Washington, D.C.', population: '331.4M', area: '9,833,517 km²', continent: 'North America' },
    'Uruguay': { flag: '🇺🇾', capital: 'Montevideo', population: '3.5M', area: '176,215 km²', continent: 'South America' },
    'Uzbekistan': { flag: '🇺🇿', capital: 'Tashkent', population: '33.5M', area: '447,400 km²', continent: 'Asia' },
    'Venezuela': { flag: '🇻🇪', capital: 'Caracas', population: '28.4M', area: '916,445 km²', continent: 'South America' },
    'Vietnam': { flag: '🇻🇳', capital: 'Hanoi', population: '97.3M', area: '331,212 km²', continent: 'Asia' },
    'Yemen': { flag: '🇾🇪', capital: "Sana'a", population: '29.8M', area: '527,968 km²', continent: 'Asia' },
    'Zambia': { flag: '🇿🇲', capital: 'Lusaka', population: '18.4M', area: '752,612 km²', continent: 'Africa' },
    'Zimbabwe': { flag: '🇿🇼', capital: 'Harare', population: '14.9M', area: '390,757 km²', continent: 'Africa' }
};

// --- Global State ---
let worldGlobe;
let geoJsonFeatures = [];
let COUNTRIES = [];
let TARGET_COUNTRY = null;
// Use LOCAL date (not UTC/ISO) so the daily puzzle resets exactly at 00:00 local time
function getLocalDateStr(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
let TODAY_DATE_STR = getLocalDateStr();
const MAX_GUESSES = 6;
let guessesHistory = [];
let gameOver = false;
let hintsUsed = 0;
let currentMode = 'daily';
let currentDifficulty = 'normal';
let endlessRound = 1;
let endlessWins = 0;
let endlessStreak = 0;
let endlessUsedCountries = new Set();
let shareText = '';

// --- Multiplayer State (CGMP 2-4P) ---
const mpState = {
    active: false,
    ctx: null,
    mode: 'versus',
    localId: 'host',
    playerIndex: 0,
    players: [],
    coopTurn: 0,
    startedAt: 0,
    matchEnded: false,
    endTimer: null
};

function isMpActive() {
    return mpState.active || Boolean(window.CGMP && typeof CGMP.isActive === 'function' && CGMP.isActive());
}

function mpGetLocalId(ctx) {
    if (ctx && ctx.localId) return ctx.localId;
    return (ctx && ctx.isHost) ? 'host' : 'guest';
}

function mpGetPlayers(ctx) {
    if (ctx && Array.isArray(ctx.players) && ctx.players.length) {
        return ctx.players.map((p, idx) => ({
            id: p.id || (idx === 0 ? 'host' : `peer-${idx}`),
            name: p.name || `Player ${idx + 1}`,
            icon: p.icon || 'fa-gamepad'
        }));
    }
    const localId = mpGetLocalId(ctx);
    const peerId = localId === 'host' ? 'guest' : 'host';
    const list = [{
        id: localId,
        name: (ctx && ctx.localPlayer && ctx.localPlayer.name) || 'You',
        icon: (ctx && ctx.localPlayer && ctx.localPlayer.icon) || 'fa-gamepad'
    }];
    if (ctx && ctx.peerPlayer) {
        list.push({
            id: peerId,
            name: ctx.peerPlayer.name || 'Friend',
            icon: ctx.peerPlayer.icon || 'fa-gamepad'
        });
    }
    if (ctx && !ctx.isHost && list.length === 2) list.reverse();
    return list;
}

function mpGetActivePlayers() {
    return mpState.players.filter(p => p.active);
}

function mpFindPlayer(id) {
    return mpState.players.find(p => p.id === id) || null;
}

function mpGetCoopTurnPlayer() {
    const active = mpGetActivePlayers();
    if (!active.length) return null;
    return active[mpState.coopTurn % active.length];
}

function mpIsMyCoopTurn() {
    const cur = mpGetCoopTurnPlayer();
    return Boolean(cur && cur.id === mpState.localId);
}

function mpSyncCoopTurnUI() {
    if (!mpState.active || mpState.mode !== 'coop' || gameOver) return;
    const cur = mpGetCoopTurnPlayer();
    const myTurn = mpIsMyCoopTurn();
    inputEl.disabled = !myTurn;
    btnGuess.disabled = !myTurn;
    if (myTurn) {
        toastEl.textContent = `Your turn! Guess ${guessesHistory.length + 1}/${MAX_GUESSES} — click globe or type.`;
    } else {
        toastEl.textContent = `Waiting for ${cur ? cur.name : 'teammate'}'s guess (${guessesHistory.length}/${MAX_GUESSES})…`;
    }
}

function mpUpdateStandings(statusOverride) {
    if (!mpState.active || !window.CGMP || !CGMP.isActive()) return;
    let rows;
    let status;
    if (mpState.mode === 'coop') {
        const cur = mpGetCoopTurnPlayer();
        rows = mpState.players.map(p => ({
            id: p.id,
            name: p.name,
            value: !p.active ? 'left' : (cur && cur.id === p.id ? 'Active Turn' : 'Waiting'),
            active: Boolean(cur && cur.id === p.id && !gameOver),
            dead: !p.active
        }));
        const closest = guessesHistory.length ? Math.min(...guessesHistory.map(g => g.dist)) : null;
        status = statusOverride || `Shared ${guessesHistory.length}/${MAX_GUESSES}${closest != null ? ` · Best ${closest.toLocaleString()}km` : ''}`;
    } else {
        const sorted = mpState.players.slice().sort((a, b) => {
            if (a.active !== b.active) return a.active ? -1 : 1;
            if (a.solved !== b.solved) return a.solved ? -1 : 1;
            if (a.solved && b.solved) {
                if (a.attempts !== b.attempts) return a.attempts - b.attempts;
                return (a.finishMs || 0) - (b.finishMs || 0);
            }
            const da = a.closestKm != null ? a.closestKm : 999999;
            const db = b.closestKm != null ? b.closestKm : 999999;
            return da - db;
        });
        rows = sorted.map(p => {
            let val = `${p.attempts}/${MAX_GUESSES}`;
            if (p.solved) val = `Solved (${p.attempts}/${MAX_GUESSES})`;
            else if (p.failed) val = `X/${MAX_GUESSES}${p.closestKm != null ? ` · ${p.closestKm.toLocaleString()}km` : ''}`;
            else if (p.closestKm != null) val = `${p.attempts}/${MAX_GUESSES} · ${p.closestKm.toLocaleString()}km`;
            return {
                id: p.id,
                name: p.name,
                value: val,
                active: p.active && !p.solved && !p.failed,
                dead: !p.active || p.failed
            };
        });
        const me = mpFindPlayer(mpState.localId);
        status = statusOverride || (me && (me.solved || me.failed) ? 'Waiting for others…' : `Globe Race · ${guessesHistory.length}/${MAX_GUESSES}`);
    }

    if (typeof CGMP.setStandings === 'function') {
        CGMP.setStandings(rows, status);
    } else if (typeof CGMP.setHud === 'function') {
        const meRow = rows.find(r => r.id === mpState.localId) || rows[0];
        const peerRow = rows.find(r => r.id !== mpState.localId) || rows[1];
        CGMP.setHud({
            localLabel: meRow ? meRow.name : 'You',
            localValue: meRow ? meRow.value : '',
            peerLabel: peerRow ? peerRow.name : 'Peer',
            peerValue: peerRow ? peerRow.value : '',
            status,
            turn: mpState.mode === 'coop' ? (mpIsMyCoopTurn() ? 'local' : 'peer') : undefined
        });
    }
}

// --- DOM ---
const inputEl = document.getElementById('country-input');
const btnGuess = document.getElementById('btn-guess');
const suggestionsEl = document.getElementById('suggestions');
const guessesContainer = document.getElementById('guesses-container');
const toastEl = document.getElementById('toast');
const helpModal = document.getElementById('help-modal');
const btnHelp = document.getElementById('btn-help');
const btnCloseHelp = document.getElementById('btn-close-help');
const btnHint = document.getElementById('btn-hint');
const hintCountEl = document.getElementById('hint-count');
const hintDisplayEl = document.getElementById('hint-display');
const btnStats = document.getElementById('btn-stats');
const statsModal = document.getElementById('stats-modal');
const btnCloseStats = document.getElementById('btn-close-stats');
const btnSettings = document.getElementById('btn-settings');
const btnRotate = document.getElementById('btn-rotate');
const settingsModal = document.getElementById('settings-modal');
const btnCloseSettings = document.getElementById('btn-close-settings');
const btnResetStats = document.getElementById('btn-reset-stats');
const settingSound = document.getElementById('setting-sound');
const settingRotate = document.getElementById('setting-rotate');

const btnShare = document.getElementById('btn-share');
const btnFacts = document.getElementById('btn-facts');
const btnNextRound = document.getElementById('btn-next-round');
const factsModal = document.getElementById('facts-modal');
const factsTitle = document.getElementById('facts-title');
const factsContent = document.getElementById('facts-content');
const btnCloseFacts = document.getElementById('btn-close-facts');
const gameTitle = document.getElementById('game-title');
const endlessScoreEl = document.getElementById('endless-score');
const endlessRoundNum = document.getElementById('endless-round-num');
const endlessWinsNum = document.getElementById('endless-wins-num');
const endlessStreakNum = document.getElementById('endless-streak-num');
const difficultySelectorEl = document.getElementById('difficulty-selector');
const dailyCountdownEl = document.getElementById('daily-countdown');
const countdownTimerEl = document.getElementById('countdown-timer');
const confettiCanvas = document.getElementById('confetti-canvas');
const globeHoverPill = document.getElementById('globe-hover-pill');
const globeHoverLabel = document.getElementById('globe-hover-label');
const earthdlePanel = document.getElementById('earthdle-panel');
const globeContainer = document.getElementById('globe-container');
const globeOfflineFallback = document.getElementById('globe-offline-fallback');
const btnGlobeReset = document.getElementById('btn-globe-reset');
const btnPanelToggle = document.getElementById('btn-panel-toggle');
const btnSound = document.getElementById('btn-sound');
const hudStreakEl = document.getElementById('hud-streak');
const hudBestEl = document.getElementById('hud-best');
const modeBadgeEl = document.getElementById('mode-badge');
const diffBadgeEl = document.getElementById('diff-badge');
const missionTextEl = document.getElementById('mission-text');
const attemptPipsEl = document.getElementById('attempt-pips');
const countriesLoadedLabel = document.getElementById('countries-loaded-label');
const revealCard = document.getElementById('reveal-card');
const revealFlag = document.getElementById('reveal-flag');
const revealStatus = document.getElementById('reveal-status');
const revealCountry = document.getElementById('reveal-country');
const revealContinent = document.getElementById('reveal-continent');
const revealFact = document.getElementById('reveal-fact');
let currentMatches = [];
let suggestionActiveIndex = -1;
let hoveredFeature = null;
let globeDrag = null;
let isPanelHidden = false;
const GLOBE_CLICK_MAX_DRAG_PX = 6;

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function getFeatureCountryName(d) {
    return (d && d.properties && (d.properties.NAME || d.properties.ADMIN)) || '';
}

function getFeatureContinent(d) {
    const props = (d && d.properties) || {};
    if (props.CONTINENT) return props.CONTINENT;
    const name = getFeatureCountryName(d);
    const cont = getContinent(name);
    return cont && cont !== 'Unknown' ? cont : '';
}

function getGuessForFeature(d) {
    const name = getFeatureCountryName(d);
    return guessesHistory.find(g => g.name === name) || null;
}

function getPolygonCapColor(d) {
    const name = getFeatureCountryName(d);
    if (gameOver && TARGET_COUNTRY && name === TARGET_COUNTRY.name) {
        return 'rgba(16, 185, 129, 0.92)';
    }
    const g = getGuessForFeature(d);
    if (g) {
        return g.isCorrect ? 'rgba(16, 185, 129, 0.92)' : getProximityColor(g.dist);
    }
    if (hoveredFeature && getFeatureCountryName(hoveredFeature) === name) {
        return 'rgba(16, 185, 129, 0.36)';
    }
    return 'rgba(20, 32, 30, 0.72)';
}

function getPolygonStrokeColor(d) {
    const name = getFeatureCountryName(d);
    if (gameOver && TARGET_COUNTRY && name === TARGET_COUNTRY.name) return '#a7f3d0';
    if (hoveredFeature && getFeatureCountryName(hoveredFeature) === name) return '#34d399';
    return 'rgba(16, 185, 129, 0.42)';
}

function getPolygonAltitude(d) {
    const name = getFeatureCountryName(d);
    if (gameOver && TARGET_COUNTRY && name === TARGET_COUNTRY.name) return 0.065;
    const g = getGuessForFeature(d);
    if (g) return g.isCorrect ? 0.06 : 0.036;
    if (hoveredFeature && getFeatureCountryName(hoveredFeature) === name) return 0.025;
    return 0.008;
}

function formatPolygonLabel(d) {
    const name = getFeatureCountryName(d) || 'Unknown';
    const cont = getFeatureContinent(d);
    const g = getGuessForFeature(d);
    let extra = cont ? `<div style="color:#9f9c95;font-size:11px;">${escapeHtml(cont)}</div>` : '';
    if (g) {
        if (g.isCorrect) {
            extra += `<div style="color:#34d399;font-size:11px;font-weight:700;">Pinned Target</div>`;
        } else if (currentDifficulty === 'hard') {
            extra += `<div style="color:#fbbf24;font-size:11px;font-weight:700;">${g.dist.toLocaleString()} km</div>`;
        } else {
            extra += `<div style="color:#fbbf24;font-size:11px;font-weight:700;">${escapeHtml(g.arrow)} ${g.dist.toLocaleString()} km</div>`;
        }
    }
    return `<div style="background:rgba(16,16,18,0.94);border:1px solid #10b981;border-radius:4px;padding:6px 9px;font-family:Inter,sans-serif;font-size:12px;color:#f2f0eb;box-shadow:0 4px 12px rgba(0,0,0,0.45);"><strong>${escapeHtml(name)}</strong>${extra}</div>`;
}

function refreshGlobeAppearance() {
    if (!worldGlobe) return;
    worldGlobe
        .polygonCapColor(getPolygonCapColor)
        .polygonStrokeColor(getPolygonStrokeColor)
        .polygonAltitude(getPolygonAltitude);
}

function updateHoverPill(d) {
    if (!globeHoverLabel) return;
    if (d) {
        const name = getFeatureCountryName(d);
        const cont = getFeatureContinent(d);
        globeHoverLabel.textContent = cont ? `${name} · ${cont}` : name;
    } else {
        globeHoverLabel.textContent = gameOver ? 'Round complete — inspect the globe' : 'Click any country on Earth';
    }
}

function handlePolygonHover(d) {
    hoveredFeature = d || null;
    const container = document.getElementById('globe-container');
    if (container) {
        container.style.cursor = d ? 'pointer' : '';
    }
    updateHoverPill(hoveredFeature);
    refreshGlobeAppearance();
}

function handlePolygonClick(d, event) {
    if (!d || gameOver || !TARGET_COUNTRY) return;
    if (mpState.active && mpState.mode === 'coop' && !mpIsMyCoopTurn()) {
        const cur = mpGetCoopTurnPlayer();
        toastEl.textContent = `Wait for ${cur ? cur.name : 'teammate'}'s turn!`;
        return;
    }
    if (globeDrag && globeDrag.wasDrag(event)) return;

    const name = getFeatureCountryName(d);
    const country = COUNTRIES.find(c => c.name === name);
    if (country) {
        handleGuess(country);
    }
}

// --- Deep Space Backdrop (Matches Earth Trivia) ---
function initSpaceBackdrop() {
    const canvas = document.getElementById('space-bg-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stars = Array.from({ length: 420 }, () => ({
        x: Math.random(),
        y: Math.random(),
        r: 0.35 + Math.random() * 0.85,
        speed: 0.0012 + Math.random() * 0.0038,
        phase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.8 + Math.random() * 1.9,
        tint: Math.random() > 0.85
            ? 'rgba(167, 243, 208,'
            : (Math.random() > 0.72
                ? 'rgba(191, 219, 254,'
                : (Math.random() > 0.82 ? 'rgba(253, 230, 138,' : 'rgba(248, 250, 252,'))
    }));

    const shooters = [];
    let nextShooterAt = performance.now() + 2600;
    let lastTs = performance.now();

    function drawFrame(now) {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;

        const dpr = window.devicePixelRatio || 1;
        const W = window.innerWidth;
        const H = window.innerHeight;
        if (canvas.width !== Math.floor(W * dpr) || canvas.height !== Math.floor(H * dpr)) {
            canvas.width = Math.floor(W * dpr);
            canvas.height = Math.floor(H * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const bg = ctx.createLinearGradient(0, 0, W * 0.4, H);
        bg.addColorStop(0, '#03060d');
        bg.addColorStop(0.55, '#07111c');
        bg.addColorStop(1, '#040710');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        const n1 = ctx.createRadialGradient(W * 0.28, H * 0.45, 20, W * 0.28, H * 0.45, W * 0.48);
        n1.addColorStop(0, 'rgba(16, 185, 129, 0.13)');
        n1.addColorStop(0.5, 'rgba(14, 116, 144, 0.06)');
        n1.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = n1;
        ctx.fillRect(0, 0, W, H);

        const n2 = ctx.createRadialGradient(W * 0.78, H * 0.22, 10, W * 0.78, H * 0.22, W * 0.36);
        n2.addColorStop(0, 'rgba(79, 70, 229, 0.12)');
        n2.addColorStop(0.55, 'rgba(168, 85, 247, 0.05)');
        n2.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = n2;
        ctx.fillRect(0, 0, W, H);

        const tSec = now / 1000;
        for (const s of stars) {
            if (!reducedMotion) {
                s.x = (s.x + s.speed * dt) % 1;
            }
            const tw = reducedMotion ? 0.7 : (0.4 + 0.6 * Math.sin(tSec * s.twinkleSpeed + s.phase));
            ctx.fillStyle = `${s.tint}${(tw * 0.92).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
            ctx.fill();
        }

        if (!reducedMotion && now >= nextShooterAt) {
            nextShooterAt = now + 3800 + Math.random() * 5200;
            shooters.push({
                x: Math.random() * W * 0.75 + W * 0.1,
                y: Math.random() * H * 0.35 + 20,
                vx: 460 + Math.random() * 220,
                vy: 180 + Math.random() * 140,
                life: 1
            });
        }

        for (let i = shooters.length - 1; i >= 0; i--) {
            const st = shooters[i];
            st.x += st.vx * dt;
            st.y += st.vy * dt;
            st.life -= dt * 1.45;
            if (st.life <= 0) {
                shooters.splice(i, 1);
                continue;
            }
            ctx.save();
            ctx.globalAlpha = st.life * 0.75;
            const sg = ctx.createLinearGradient(st.x, st.y, st.x - st.vx * 0.12, st.y - st.vy * 0.12);
            sg.addColorStop(0, '#ecfeff');
            sg.addColorStop(1, 'rgba(16, 185, 129, 0)');
            ctx.strokeStyle = sg;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(st.x, st.y);
            ctx.lineTo(st.x - st.vx * 0.12, st.y - st.vy * 0.12);
            ctx.stroke();
            ctx.restore();
        }

        if (!reducedMotion) requestAnimationFrame(drawFrame);
    }

    requestAnimationFrame(drawFrame);
    if (reducedMotion) {
        window.addEventListener('resize', () => drawFrame(performance.now()));
    }
}

function updateGlobeViewportOffset() {
    if (!worldGlobe || typeof worldGlobe.camera !== 'function' || !globeContainer) return;
    const cam = worldGlobe.camera();
    if (!cam || typeof cam.setViewOffset !== 'function') return;
    const rect = globeContainer.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    if (!isPanelHidden && window.innerWidth > 960 && earthdlePanel) {
        const pRect = earthdlePanel.getBoundingClientRect();
        const offsetPx = pRect.width > 0 ? Math.round((pRect.width + 14) / 2) : 200;
        cam.setViewOffset(rect.width, rect.height, offsetPx, 0, rect.width, rect.height);
    } else if (typeof cam.clearViewOffset === 'function') {
        cam.clearViewOffset();
    }
    cam.updateProjectionMatrix();
}

function togglePanel() {
    isPanelHidden = !isPanelHidden;
    if (earthdlePanel) earthdlePanel.classList.toggle('panel-hidden', isPanelHidden);
    document.body.classList.toggle('panel-hidden', isPanelHidden);
    if (btnPanelToggle) {
        btnPanelToggle.classList.toggle('active', isPanelHidden);
        const icon = btnPanelToggle.querySelector('i');
        const label = btnPanelToggle.querySelector('.btn-text-opt');
        if (icon) icon.className = isPanelHidden ? 'fa-solid fa-eye' : 'fa-solid fa-eye-slash';
        if (label) label.textContent = isPanelHidden ? 'Show Panel' : 'Hide Panel';
        btnPanelToggle.title = isPanelHidden ? 'Show Game Drawer (Esc)' : 'Hide Game Drawer';
    }
    updateGlobeViewportOffset();
}

function updateHudStats() {
    if (hudStreakEl) hudStreakEl.textContent = String(stats.currentStreak || 0);
    if (hudBestEl) hudBestEl.textContent = String(stats.bestStreak || 0);
}

function updateSoundButton() {
    if (btnSound) {
        btnSound.classList.toggle('active', Boolean(settings.sound));
        const icon = btnSound.querySelector('i');
        if (icon) icon.className = settings.sound ? 'fa-solid fa-volume-high' : 'fa-solid fa-volume-xmark';
    }
    if (settingSound) settingSound.checked = Boolean(settings.sound);
}

function renderAttemptPips() {
    if (!attemptPipsEl) return;
    attemptPipsEl.innerHTML = `<span>${guessesHistory.length}/${MAX_GUESSES}</span>`;
    for (let i = 0; i < MAX_GUESSES; i++) {
        const dot = document.createElement('span');
        dot.className = 'attempt-dot';
        const g = guessesHistory[i];
        if (g) {
            dot.classList.add(g.isCorrect ? 'used-win' : 'used-wrong');
        }
        attemptPipsEl.appendChild(dot);
    }
}

function updateModeBadges() {
    if (modeBadgeEl) {
        if (mpState.active) {
            modeBadgeEl.textContent = mpState.mode === 'coop' ? 'CO-OP SHARED GLOBE' : 'MULTIPLAYER RACE';
        } else {
            modeBadgeEl.textContent = currentMode === 'daily' ? 'DAILY MYSTERY' : `ENDLESS · ROUND ${endlessRound}`;
        }
    }
    if (diffBadgeEl) {
        diffBadgeEl.textContent = currentDifficulty.toUpperCase();
    }
    if (missionTextEl) {
        if (currentDifficulty === 'hard') {
            missionTextEl.textContent = 'Hard Mode: Pin the mystery country in 6 guesses using geodesic distance only (compass & proximity hidden).';
        } else {
            missionTextEl.textContent = 'Pin the mystery country on the 3D globe in 6 guesses using geodesic distance and compass bearings.';
        }
    }
}

function showRevealCard(won) {
    if (!revealCard || !TARGET_COUNTRY) return;
    revealCard.classList.add('visible');
    revealCard.classList.toggle('missed', !won);

    const flagEntry = getFlagEntry(TARGET_COUNTRY.name);
    const legacy = COUNTRY_FACTS[TARGET_COUNTRY.name];
    if (revealFlag) {
        if (flagEntry && flagEntry.code) {
            revealFlag.src = `${FLAG_CDN}${flagEntry.code.toLowerCase()}.png`;
            revealFlag.alt = `Flag of ${TARGET_COUNTRY.name}`;
            revealFlag.style.display = 'block';
        } else {
            revealFlag.style.display = 'none';
        }
    }
    if (revealStatus) {
        revealStatus.textContent = won
            ? `SOLVED IN ${guessesHistory.length}/${MAX_GUESSES}`
            : 'OUT OF ATTEMPTS · ANSWER REVEALED';
    }
    if (revealCountry) revealCountry.textContent = TARGET_COUNTRY.name;
    if (revealContinent) {
        revealContinent.textContent = (flagEntry && flagEntry.continent) || (legacy && legacy.continent) || getContinent(TARGET_COUNTRY.name) || 'World';
    }
    if (revealFact) {
        const parts = [];
        const cap = (flagEntry && flagEntry.capital) || (legacy && legacy.capital);
        const pop = (flagEntry && flagEntry.population) || (legacy && legacy.population);
        const area = legacy && legacy.area;
        if (cap) parts.push(`Capital: ${cap}`);
        if (pop) parts.push(`Pop: ${pop}`);
        if (area) parts.push(`Area: ${area}`);
        revealFact.textContent = parts.length ? parts.join(' · ') : 'Inspect the globe or open Facts for more details.';
    }
}

function hideRevealCard() {
    if (revealCard) {
        revealCard.classList.remove('visible', 'missed');
    }
}

// --- Init Globe with stars ---
function initGlobe() {
    if (typeof Globe !== 'function' || !window.CGGlobe || !globeContainer) {
        if (globeOfflineFallback) globeOfflineFallback.classList.add('visible');
        if (toastEl) toastEl.textContent = '3D globe library failed to load. You can still search by country name.';
        return;
    }

    try {
        worldGlobe = window.CGGlobe.create(globeContainer, {
            accent: '#10b981',
            autoRotate: settings.rotate,
            autoRotateSpeed: 0.45,
            pov: { lat: 20, lng: 14, altitude: 2.15 },
            polygons: {
                strokeColor: getPolygonStrokeColor,
                capColor: getPolygonCapColor,
                altitude: getPolygonAltitude,
                label: formatPolygonLabel,
                onHover: handlePolygonHover,
                onClick: handlePolygonClick
            }
        });
        if (!worldGlobe) throw new Error('globe unavailable');
        syncRotateButton();
        globeDrag = window.CGGlobe.dragGuard(globeContainer, GLOBE_CLICK_MAX_DRAG_PX);
        setTimeout(updateGlobeViewportOffset, 120);
    } catch (err) {
        worldGlobe = null;
        if (globeOfflineFallback) globeOfflineFallback.classList.add('visible');
        if (toastEl) toastEl.textContent = '3D globe unavailable. Search countries by name below.';
    }
}

// --- Fetch GeoJSON (with mirror & offline coordinate fallback) ---
const FALLBACK_COORDS = {
    'Afghanistan':[33.9,67.7],'Albania':[41.1,20.1],'Algeria':[28.0,1.7],'Angola':[-11.2,17.9],
    'Argentina':[-38.4,-63.6],'Armenia':[40.1,45.0],'Australia':[-25.3,133.8],'Austria':[47.5,14.6],
    'Azerbaijan':[40.1,47.6],'Bangladesh':[23.7,90.4],'Belarus':[53.7,27.9],'Belgium':[50.5,4.5],
    'Bolivia':[-16.3,-63.6],'Bosnia and Herzegovina':[43.9,17.7],'Botswana':[-22.3,24.7],'Brazil':[-14.2,-51.9],
    'Bulgaria':[42.7,25.5],'Cambodia':[12.6,105.0],'Cameroon':[7.4,12.4],'Canada':[56.1,-106.3],
    'Chile':[-35.7,-71.5],'China':[35.9,104.2],'Colombia':[4.6,-74.3],'Costa Rica':[9.7,-83.8],
    'Croatia':[45.1,15.2],'Cuba':[21.5,-77.8],'Czech Republic':[49.8,15.5],'Denmark':[56.3,9.5],
    'Ecuador':[-1.8,-78.2],'Egypt':[26.8,30.8],'Estonia':[58.6,25.0],'Ethiopia':[9.1,40.5],
    'Finland':[61.9,25.7],'France':[46.2,2.2],'Georgia':[42.3,43.4],'Germany':[51.2,10.5],
    'Ghana':[7.9,-1.0],'Greece':[39.1,21.8],'Guatemala':[15.8,-90.2],'Hungary':[47.2,19.5],
    'Iceland':[64.9,-19.0],'India':[20.6,79.0],'Indonesia':[-0.8,113.9],'Iran':[32.4,53.7],
    'Iraq':[33.2,43.7],'Ireland':[53.4,-8.2],'Israel':[31.0,34.9],'Italy':[41.9,12.6],
    'Jamaica':[18.1,-77.3],'Japan':[36.2,138.3],'Jordan':[30.6,36.2],'Kazakhstan':[48.0,66.9],
    'Kenya':[0.0,37.9],'Latvia':[56.9,24.6],'Lithuania':[55.2,23.9],'Madagascar':[-18.8,46.9],
    'Malaysia':[4.2,101.9],'Mali':[17.6,-4.0],'Mexico':[23.6,-102.6],'Mongolia':[46.9,103.8],
    'Morocco':[31.8,-7.1],'Myanmar':[21.9,96.0],'Namibia':[-22.9,18.5],'Nepal':[28.4,84.1],
    'Netherlands':[52.1,5.3],'New Zealand':[-40.9,174.9],'Nigeria':[9.1,8.7],'Norway':[60.5,8.5],
    'Pakistan':[30.4,69.3],'Panama':[8.5,-80.8],'Papua New Guinea':[-6.3,143.9],'Paraguay':[-23.4,-58.4],
    'Peru':[-9.2,-75.0],'Philippines':[12.9,121.8],'Poland':[51.9,19.1],'Portugal':[39.4,-8.2],
    'Qatar':[25.4,51.2],'Romania':[45.9,25.0],'Russia':[61.5,105.3],'Saudi Arabia':[23.9,45.1],
    'Senegal':[14.5,-14.5],'Serbia':[44.0,21.0],'Slovakia':[48.7,19.7],'Slovenia':[46.2,15.0],
    'South Africa':[-30.6,22.9],'South Korea':[35.9,127.8],'Spain':[40.5,-3.7],'Sri Lanka':[7.9,80.8],
    'Sudan':[12.9,30.2],'Sweden':[60.1,18.6],'Switzerland':[46.8,8.2],'Taiwan':[23.7,121.0],
    'Tanzania':[-6.4,34.9],'Thailand':[15.9,100.9],'Tunisia':[33.9,9.5],'Turkey':[39.0,35.2],
    'Ukraine':[48.4,31.2],'United Arab Emirates':[23.4,53.8],'United Kingdom':[55.4,-3.4],
    'United States':[37.1,-95.7],'Uruguay':[-32.5,-55.8],'Uzbekistan':[41.4,64.6],'Venezuela':[6.4,-66.6],
    'Vietnam':[14.1,108.3],'Yemen':[15.6,48.5],'Zambia':[-13.1,27.8],'Zimbabwe':[-19.0,29.2]
};

async function fetchJsonWithTimeout(url, timeoutMs = 8000) {
    if (typeof AbortController === 'undefined') {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
        const res = await fetch(url, { signal: ctrl.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
    } finally {
        clearTimeout(timer);
    }
}

async function fetchGeoJsonDataset() {
    const urls = [
        'https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@master/geojson/ne_110m_admin_0_countries.geojson',
        'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson'
    ];
    let data = null;
    for (const url of urls) {
        try {
            const parsed = await fetchJsonWithTimeout(url, 8000);
            if (parsed && Array.isArray(parsed.features) && parsed.features.length) {
                data = parsed;
                break;
            }
        } catch (_) {}
    }

    if (data) {
        geoJsonFeatures = data.features;
        if (worldGlobe) worldGlobe.polygonsData(geoJsonFeatures);

        COUNTRIES = geoJsonFeatures.map(f => {
            const props = f.properties || {};
            const bbox = f.bbox || [0,0,0,0];
            const lon = (bbox[0] + bbox[2]) / 2 || 0;
            const lat = (bbox[1] + bbox[3]) / 2 || 0;
            return {
                name: props.NAME || props.ADMIN,
                lat: lat,
                lon: lon,
                feature: f
            };
        }).filter(c => c.name).sort((a, b) => a.name.localeCompare(b.name));
    } else {
        COUNTRIES = Object.entries(FALLBACK_COORDS)
            .map(([name, [lat, lon]]) => ({ name, lat, lon, feature: null }))
            .sort((a, b) => a.name.localeCompare(b.name));
        if (globeOfflineFallback) globeOfflineFallback.classList.add('visible');
    }

    if (countriesLoadedLabel) countriesLoadedLabel.textContent = `${COUNTRIES.length} nations`;
    setupDailyTarget();
    updateModeBadges();
    renderAttemptPips();
    toastEl.textContent = data ? "Pin today's mystery country!" : "Offline mode: search countries by name!";
    restoreProgress();
}

function setupDailyTarget() {
    if (!COUNTRIES.length) return;
    const now = new Date();
    const seed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
    TARGET_COUNTRY = COUNTRIES[seed % COUNTRIES.length];
}

function setupEndlessTarget() {
    if (!COUNTRIES.length) return;
    const available = COUNTRIES.filter(c => !endlessUsedCountries.has(c.name));
    if (available.length === 0) {
        endlessUsedCountries.clear();
        TARGET_COUNTRY = COUNTRIES[Math.floor(Math.random() * COUNTRIES.length)];
    } else {
        TARGET_COUNTRY = available[Math.floor(Math.random() * available.length)];
    }
    endlessUsedCountries.add(TARGET_COUNTRY.name);
}

// --- Helpers ---
function calculateDistanceKM(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(R * c);
}

function calculateBearingArrow(lat1, lon1, lat2, lon2) {
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const y = Math.sin(dLon) * Math.cos(lat2 * Math.PI / 180);
    const x = Math.cos(lat1 * Math.PI / 180) * Math.sin(lat2 * Math.PI / 180) -
              Math.sin(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.cos(dLon);
    let brng = Math.atan2(y, x) * 180 / Math.PI;
    brng = (brng + 360) % 360;
    const arrows = ['⬆️', '↗️', '➡️', '↘️', '⬇️', '↙️', '⬅️', '↖️'];
    return arrows[Math.round(brng / 45) % 8];
}

function getProximity(dist) {
    return Math.max(0, Math.round(100 - (dist / 20000) * 100));
}

function getProximityColor(dist) {
    const prox = getProximity(dist);
    if (prox >= 90) return '#22c55e';
    if (prox >= 70) return '#84cc16';
    if (prox >= 50) return '#eab308';
    if (prox >= 30) return '#f97316';
    return '#ef4444';
}

function getContinent(countryName) {
    const facts = COUNTRY_FACTS[countryName];
    if (facts) return facts.continent;
    const c = COUNTRIES.find(x => x.name === countryName);
    if (!c) return 'Unknown';
    if (c.lat > 0 && c.lon > -30 && c.lon < 60) return 'Europe';
    if (c.lat < 0 && c.lon > -30 && c.lon < 60) return 'Africa';
    if (c.lon > 60 && c.lon < 150) return 'Asia';
    if (c.lon < -30 && c.lon > -170) return 'Americas';
    return 'Oceania';
}

// --- Multi-Guess Globe Visualization ---
function updateAllGuessesOnGlobe() {
    geoJsonFeatures.forEach(f => {
        f.properties.customColor = 'rgba(15, 23, 42, 0.6)';
        f.properties.customAltitude = 0.01;
    });

    guessesHistory.forEach(guess => {
        const country = COUNTRIES.find(c => c.name === guess.name);
        if (!country || !country.feature) return;
        if (guess.isCorrect) {
            country.feature.properties.customColor = 'rgba(34, 197, 94, 0.85)';
            country.feature.properties.customAltitude = 0.05;
        } else {
            country.feature.properties.customColor = getProximityColor(guess.dist);
            country.feature.properties.customAltitude = 0.04;
        }
    });

    if (gameOver && TARGET_COUNTRY) {
        const target = COUNTRIES.find(c => c.name === TARGET_COUNTRY.name);
        if (target && target.feature) {
            target.feature.properties.customColor = 'rgba(34, 197, 94, 0.85)';
            target.feature.properties.customAltitude = 0.06;
        }
    }

    refreshGlobeAppearance();
}

function highlightCountryOnGlobe(country, isCorrect) {
    if (!country || !country.feature) return;
    updateAllGuessesOnGlobe();
    if (worldGlobe) {
        worldGlobe.controls().autoRotate = false;
        worldGlobe.pointOfView({ lat: country.lat, lng: country.lon, altitude: 1.8 }, 1200);
        syncRotateButton();
    }
}

// --- Confetti ---
let confettiParticles = [];
let confettiAnimating = false;

function launchConfetti() {
    if (!confettiCanvas) return;
    const ctx = confettiCanvas.getContext('2d');
    if (!ctx) return;
    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;
    const colors = ['#00f2fe', '#22c55e', '#eab308', '#f97316', '#8b5cf6', '#ef4444', '#ffffff'];
    
    for (let i = 0; i < 150; i++) {
        confettiParticles.push({
            x: Math.random() * confettiCanvas.width,
            y: -20 - Math.random() * confettiCanvas.height * 0.5,
            w: 6 + Math.random() * 8,
            h: 8 + Math.random() * 10,
            color: colors[Math.floor(Math.random() * colors.length)],
            vy: 2 + Math.random() * 4,
            vx: -1 + Math.random() * 2,
            rotation: Math.random() * Math.PI * 2,
            rotationSpeed: -0.1 + Math.random() * 0.2,
            opacity: 0.7 + Math.random() * 0.3
        });
    }
    
    if (!confettiAnimating) {
        confettiAnimating = true;
        animateConfetti();
    }
}

function animateConfetti() {
    const ctx = confettiCanvas.getContext('2d');
    ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    
    confettiParticles.forEach(p => {
        p.y += p.vy;
        p.x += p.vx;
        p.rotation += p.rotationSpeed;
        
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.globalAlpha = p.opacity;
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
    });
    
    confettiParticles = confettiParticles.filter(p => p.y < confettiCanvas.height + 20);
    
    if (confettiParticles.length > 0) {
        requestAnimationFrame(animateConfetti);
    } else {
        confettiAnimating = false;
        ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    }
}

function selectCountrySuggestion(country) {
    inputEl.value = country.name;
    suggestionsEl.style.display = 'none';
    inputEl.focus();
}

function updateActiveSuggestion() {
    const items = suggestionsEl.querySelectorAll('.suggestion-item');
    items.forEach((item, idx) => item.classList.toggle('active', idx === suggestionActiveIndex));
}

function handleAutocomplete() {
    const val = inputEl.value.toLowerCase().trim();
    suggestionsEl.innerHTML = '';
    suggestionActiveIndex = -1;
    currentMatches = [];

    if (!val || COUNTRIES.length === 0) {
        suggestionsEl.style.display = 'none';
        return;
    }

    // FIXED: Changed .includes() to .startsWith() and added alphabetical sorting
    const matches = COUNTRIES.filter(c => 
        c.name.toLowerCase().startsWith(val)
    )
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, 8);

    if (matches.length > 0) {
        currentMatches = matches;
        suggestionActiveIndex = 0;
        suggestionsEl.style.display = 'block';
        
        matches.forEach((c, idx) => {
            const div = document.createElement('div');
            div.className = 'suggestion-item';
            div.textContent = c.name;
            
            if (idx === suggestionActiveIndex) div.classList.add('active');
            
            div.addEventListener('click', () => selectCountrySuggestion(c));
            suggestionsEl.appendChild(div);
        });
    } else {
        suggestionsEl.style.display = 'none';
    }
}

// --- Hints ---
function useHint(fromRemote = false) {
    if (gameOver || !TARGET_COUNTRY) return;
    if (hintsUsed >= 2) {
        if (!fromRemote) toastEl.textContent = "No hints remaining!";
        return;
    }
    initAudio();
    hintsUsed++;
    hintCountEl.textContent = 2 - hintsUsed;
    if (btnHint) btnHint.disabled = hintsUsed >= 2;
    Sound.hint();

    if (hintsUsed === 1) {
        const continent = getContinent(TARGET_COUNTRY.name);
        hintDisplayEl.textContent = `Continent: ${continent}`;
    } else if (hintsUsed === 2) {
        const firstLetter = TARGET_COUNTRY.name[0];
        const continent = getContinent(TARGET_COUNTRY.name);
        hintDisplayEl.textContent = `${continent} · Starts with "${firstLetter}"`;
    }
    if (mpState.active && mpState.mode === 'coop' && !fromRemote) {
        CGMP.send('coop_hint', { fromId: mpState.localId, hintsUsed });
    }
    if (!isMpActive() && currentMode === 'daily') saveProgress(false);
}

// --- Share ---
function buildShareText(won) {
    const modeLabel = currentMode === 'daily' ? 'Daily' : 'Endless';
    const diffLabel = currentDifficulty.charAt(0).toUpperCase() + currentDifficulty.slice(1);
    const roundNum = currentMode === 'daily' 
        ? Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 86400000)
        : endlessRound;
    
    let text = `🌍 Earthdle ${modeLabel} #${roundNum} (${diffLabel}) ${won ? guessesHistory.length : 'X'}/6`;
    if (hintsUsed > 0) text += ` 💡${hintsUsed}`;
    text += '\n';
    
    guessesHistory.forEach(guess => {
        if (guess.isCorrect) {
            text += '🟩';
        } else {
            const prox = getProximity(guess.dist);
            if (prox >= 70) text += '🟨';
            else if (prox >= 40) text += '🟧';
            else text += '⬛';
        }
    });
    return text;
}

async function shareResult() {
    const link = window.location.href.split(/[?#]/)[0];
    try {
        await navigator.clipboard.writeText(link);
        toastEl.textContent = "Link copied to clipboard!";
    } catch (e) {
        const textarea = document.createElement('textarea');
        textarea.value = link;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        toastEl.textContent = "Link copied to clipboard!";
    }
}

// --- Flags Data & Facts ---
// Shared dataset from Flag Guessr (covers more countries) + its flag CDN for flag images
const FLAGS_URL = '../data/flags.json';
const FLAG_CDN = 'https://flagcdn.com/w320/';
let FLAGS_BY_NAME = {};
// Natural Earth map names differ from flags.json names — alias them here
const NAME_ALIASES = {
    'United States of America': 'United States',
    'Dem. Rep. Congo': 'DR Congo',
    'Dominican Rep.': 'Dominican Republic',
    'Central African Rep.': 'Central African Republic',
    'Eq. Guinea': 'Equatorial Guinea',
    'Solomon Is.': 'Solomon Islands',
    'Czechia': 'Czech Republic',
    'Bosnia and Herz.': 'Bosnia and Herzegovina',
    'S. Sudan': 'South Sudan'
};

async function fetchFlagsData() {
    try {
        const res = await fetch(FLAGS_URL);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        FLAGS_BY_NAME = {};
        Object.values(data).forEach(c => {
            FLAGS_BY_NAME[c.name.toLowerCase()] = c;
        });
        Object.entries(NAME_ALIASES).forEach(([mapName, canonical]) => {
            const entry = FLAGS_BY_NAME[canonical.toLowerCase()];
            if (entry) FLAGS_BY_NAME[mapName.toLowerCase()] = entry;
        });
    } catch (e) { /* flags dataset unavailable — facts fall back to embedded data */ }
}

function getFlagEntry(countryName) {
    if (!FLAGS_BY_NAME) return null;
    const aliasName = NAME_ALIASES[countryName];
    return FLAGS_BY_NAME[countryName.toLowerCase()] ||
           (aliasName ? FLAGS_BY_NAME[aliasName.toLowerCase()] : null) ||
           null;
}

function showFacts(countryName) {
    const flagEntry = getFlagEntry(countryName);
    const legacy = COUNTRY_FACTS[countryName];

    if (!flagEntry && !legacy) {
        factsTitle.textContent = countryName;
        factsContent.innerHTML = '<p style="text-align:center; color: var(--text-muted);">No detailed facts available for this country.</p>';
    } else {
        factsTitle.textContent = countryName;

        // Prefer a real flag image from the Flag Guessr CDN; fall back to emoji
        let flagHtml = '';
        if (flagEntry && flagEntry.code) {
            flagHtml = `<div class="fact-flag"><img src="${FLAG_CDN}${encodeURIComponent(flagEntry.code.toLowerCase())}.png" alt="Flag of ${escapeHtml(countryName)}" onerror="this.style.display='none'"></div>`;
        } else if (legacy && legacy.flag) {
            flagHtml = `<div class="fact-flag">${escapeHtml(legacy.flag)}</div>`;
        }

        const capital = (flagEntry && flagEntry.capital) || (legacy && legacy.capital);
        const population = (flagEntry && flagEntry.population) || (legacy && legacy.population);
        const continent = (flagEntry && flagEntry.continent) || (legacy && legacy.continent);
        const area = legacy && legacy.area;

        factsContent.innerHTML = `
            ${flagHtml}
            ${capital ? `<div class="fact-row"><span class="fact-label">Capital</span><span class="fact-value">${escapeHtml(capital)}</span></div>` : ''}
            ${population ? `<div class="fact-row"><span class="fact-label">Population</span><span class="fact-value">${escapeHtml(population)}</span></div>` : ''}
            ${area ? `<div class="fact-row"><span class="fact-label">Area</span><span class="fact-value">${escapeHtml(area)}</span></div>` : ''}
            ${continent ? `<div class="fact-row"><span class="fact-label">Continent</span><span class="fact-value">${escapeHtml(continent)}</span></div>` : ''}
        `;
    }
    factsModal.classList.add('active');
}

// --- Game Flow ---
function resetGameState() {
    guessesHistory = [];
    gameOver = false;
    hoveredFeature = null;
    hintsUsed = 0;
    hintCountEl.textContent = '2';
    if (btnHint) btnHint.disabled = false;
    hintDisplayEl.textContent = '';
    guessesContainer.innerHTML = '';
    inputEl.disabled = false;
    btnGuess.disabled = false;
    inputEl.value = '';
    suggestionsEl.style.display = 'none';
    btnShare.style.display = 'none';
    btnFacts.style.display = 'none';
    btnNextRound.style.display = 'none';
    hideRevealCard();
    renderAttemptPips();
    updateModeBadges();
    updateHoverPill(null);
    updateAllGuessesOnGlobe();
    if (worldGlobe) {
        worldGlobe.controls().autoRotate = settings.rotate;
        worldGlobe.controls().autoRotateSpeed = 0.45;
        syncRotateButton();
    }
}

function startEndlessRound() {
    resetGameState();
    setupEndlessTarget();
    endlessRoundNum.textContent = endlessRound;
    endlessWinsNum.textContent = endlessWins;
    endlessStreakNum.textContent = endlessStreak;
    updateModeBadges();
    toastEl.textContent = `Round ${endlessRound}: Pin the mystery country!`;
}

function switchMode(mode) {
    if (mpState.active) {
        toastEl.textContent = 'Leave multiplayer match to switch solo modes.';
        return;
    }
    if (mode === currentMode) return;
    currentMode = mode;
    
    document.querySelectorAll('.mode-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.mode === mode);
    });
    
    if (mode === 'daily') {
        gameTitle.innerHTML = 'Daily <em>Earthdle</em>';
        endlessScoreEl.style.display = 'none';
        difficultySelectorEl.style.display = 'none';
        dailyCountdownEl.style.display = 'flex';
        resetGameState();
        setupDailyTarget();
        restoreProgress();
    } else {
        gameTitle.innerHTML = 'Endless <em>Earthdle</em>';
        endlessScoreEl.style.display = 'flex';
        difficultySelectorEl.style.display = 'flex';
        dailyCountdownEl.style.display = 'none';
        endlessRound = 1;
        endlessWins = 0;
        endlessStreak = 0;
        endlessUsedCountries.clear();
        startEndlessRound();
    }
}

function switchDifficulty(diff) {
    if (mpState.active) {
        toastEl.textContent = 'Difficulty is locked during multiplayer matches.';
        return;
    }
    if (diff === currentDifficulty) return;
    currentDifficulty = diff;
    
    document.querySelectorAll('.diff-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.diff === diff);
    });
    
    if (currentMode === 'daily') {
        resetGameState();
        setupDailyTarget();
        restoreProgress();
    } else {
        startEndlessRound();
    }
}

function handleGuess(countryObj = null, fromRemote = false) {
    if (gameOver || !TARGET_COUNTRY) return;
    if (mpState.active && mpState.mode === 'coop' && !fromRemote && !mpIsMyCoopTurn()) {
        const cur = mpGetCoopTurnPlayer();
        toastEl.textContent = `Wait for ${cur ? cur.name : 'teammate'}'s turn!`;
        return;
    }
    initAudio();

    let guessedCountry = null;
    if (countryObj && typeof countryObj === 'object' && countryObj.name) {
        guessedCountry = countryObj;
    } else {
        const val = inputEl.value.trim();
        guessedCountry = COUNTRIES.find(c => c.name.toLowerCase() === val.toLowerCase()) || null;
    }

    if (!guessedCountry) {
        if (!fromRemote) toastEl.textContent = "Unknown Country!";
        return;
    }
    if (guessesHistory.some(g => g.name === guessedCountry.name)) {
        if (!fromRemote) toastEl.textContent = `Already guessed ${guessedCountry.name}!`;
        return;
    }

    if (mpState.active && mpState.mode === 'coop' && !fromRemote) {
        CGMP.send('coop_guess', {
            fromId: mpState.localId,
            countryName: guessedCountry.name,
            turn: mpState.coopTurn
        });
    }

    const dist = calculateDistanceKM(guessedCountry.lat, guessedCountry.lon, TARGET_COUNTRY.lat, TARGET_COUNTRY.lon);
    const arrow = dist === 0 ? "🎉" : calculateBearingArrow(guessedCountry.lat, guessedCountry.lon, TARGET_COUNTRY.lat, TARGET_COUNTRY.lon);
    const isCorrect = guessedCountry.name === TARGET_COUNTRY.name;
    const guessData = { name: guessedCountry.name, dist, arrow, isCorrect };

    guessesHistory.push(guessData);
    renderRowUI(guessData);
    renderAttemptPips();
    highlightCountryOnGlobe(guessedCountry, isCorrect);
    Sound.guess();

    if (!countryObj) {
        inputEl.value = '';
    }
    suggestionsEl.style.display = 'none';

    if (mpState.active) {
        if (mpState.mode === 'coop') {
            mpState.coopTurn++;
            if (isCorrect) {
                gameOver = true;
                Sound.win();
                toastEl.textContent = `Team solved it! ${TARGET_COUNTRY.name}!`;
                inputEl.disabled = true;
                btnGuess.disabled = true;
                updateAllGuessesOnGlobe();
                updateHoverPill(hoveredFeature);
                launchConfetti();
                if (worldGlobe) {
                    worldGlobe.controls().autoRotate = true;
                    worldGlobe.controls().autoRotateSpeed = 1.5;
                    worldGlobe.pointOfView({ lat: TARGET_COUNTRY.lat, lng: TARGET_COUNTRY.lon, altitude: 1.5 }, 1500);
                }
                btnFacts.style.display = 'inline-flex';
                showRevealCard(true);
                if (btnHint) btnHint.disabled = true;
                mpUpdateStandings('Solved!');
                mpFinishCoop(true);
            } else if (guessesHistory.length >= MAX_GUESSES) {
                gameOver = true;
                Sound.lose();
                toastEl.textContent = `Out of guesses! Country was: ${TARGET_COUNTRY.name}`;
                updateAllGuessesOnGlobe();
                updateHoverPill(hoveredFeature);
                if (worldGlobe) worldGlobe.pointOfView({ lat: TARGET_COUNTRY.lat, lng: TARGET_COUNTRY.lon, altitude: 1.5 }, 1500);
                inputEl.disabled = true;
                btnGuess.disabled = true;
                btnFacts.style.display = 'inline-flex';
                showRevealCard(false);
                if (btnHint) btnHint.disabled = true;
                mpUpdateStandings('Out of guesses');
                mpFinishCoop(false);
            } else {
                mpSyncCoopTurnUI();
                mpUpdateStandings();
            }
            return;
        }

        // Versus mode
        const attempts = guessesHistory.length;
        const closestKm = Math.min(...guessesHistory.map(g => g.dist));
        const solved = isCorrect;
        const failed = !isCorrect && attempts >= MAX_GUESSES;
        const finishMs = (solved || failed) ? Math.max(1, Date.now() - mpState.startedAt) : null;
        const me = mpFindPlayer(mpState.localId);
        if (me) {
            me.attempts = attempts;
            me.closestKm = closestKm;
            me.solved = solved;
            me.failed = failed;
            me.finishMs = finishMs;
        }
        CGMP.send('progress', {
            fromId: mpState.localId,
            attempts,
            closestKm,
            solved,
            failed,
            finishMs
        });

        if (solved) {
            gameOver = true;
            Sound.win();
            toastEl.textContent = `Solved ${TARGET_COUNTRY.name} in ${attempts}/${MAX_GUESSES}! Waiting for others…`;
            inputEl.disabled = true;
            btnGuess.disabled = true;
            updateAllGuessesOnGlobe();
            updateHoverPill(hoveredFeature);
            launchConfetti();
            if (worldGlobe) {
                worldGlobe.controls().autoRotate = true;
                worldGlobe.controls().autoRotateSpeed = 1.5;
                worldGlobe.pointOfView({ lat: TARGET_COUNTRY.lat, lng: TARGET_COUNTRY.lon, altitude: 1.5 }, 1500);
            }
            btnFacts.style.display = 'inline-flex';
            showRevealCard(true);
            if (btnHint) btnHint.disabled = true;
        } else if (failed) {
            gameOver = true;
            Sound.lose();
            toastEl.textContent = `Out of guesses (${TARGET_COUNTRY.name})! Waiting for others…`;
            updateAllGuessesOnGlobe();
            updateHoverPill(hoveredFeature);
            if (worldGlobe) worldGlobe.pointOfView({ lat: TARGET_COUNTRY.lat, lng: TARGET_COUNTRY.lon, altitude: 1.5 }, 1500);
            inputEl.disabled = true;
            btnGuess.disabled = true;
            btnFacts.style.display = 'inline-flex';
            showRevealCard(false);
            if (btnHint) btnHint.disabled = true;
        }
        mpUpdateStandings();
        if (solved || failed) mpCheckVersusEnd(true);
        return;
    }

    if (isCorrect) {
        gameOver = true;
        Sound.win();
        toastEl.textContent = "Splendid! Earthdle Solved!";
        inputEl.disabled = true;
        btnGuess.disabled = true;
        updateAllGuessesOnGlobe();
        updateHoverPill(hoveredFeature);
        launchConfetti();
        if (worldGlobe) {
            worldGlobe.controls().autoRotate = true;
            worldGlobe.controls().autoRotateSpeed = 1.5;
            worldGlobe.pointOfView({ lat: TARGET_COUNTRY.lat, lng: TARGET_COUNTRY.lon, altitude: 1.5 }, 1500);
        }
        
        if (currentMode === 'daily') {
            saveProgress(true);
            recordGame(true, guessesHistory.length);
        } else {
            endlessWins++;
            endlessStreak++;
            endlessWinsNum.textContent = endlessWins;
            endlessStreakNum.textContent = endlessStreak;
            recordGame(true, guessesHistory.length);
        }
        
        shareText = buildShareText(true);
        btnShare.style.display = 'inline-flex';
        btnFacts.style.display = 'inline-flex';
        if (currentMode === 'endless') btnNextRound.style.display = 'inline-flex';
        if (btnHint) btnHint.disabled = true;
        showRevealCard(true);
    } else if (guessesHistory.length >= MAX_GUESSES) {
        gameOver = true;
        Sound.lose();
        toastEl.textContent = `Game Over! Country was: ${TARGET_COUNTRY.name}`;
        updateAllGuessesOnGlobe();
        updateHoverPill(hoveredFeature);
        if (worldGlobe) worldGlobe.pointOfView({ lat: TARGET_COUNTRY.lat, lng: TARGET_COUNTRY.lon, altitude: 1.5 }, 1500);
        inputEl.disabled = true;
        btnGuess.disabled = true;
        
        if (currentMode === 'daily') {
            saveProgress(false);
            recordGame(false, 0);
        } else {
            endlessStreak = 0;
            endlessStreakNum.textContent = 0;
            recordGame(false, 0);
        }
        
        shareText = buildShareText(false);
        btnShare.style.display = 'inline-flex';
        btnFacts.style.display = 'inline-flex';
        if (currentMode === 'endless') btnNextRound.style.display = 'inline-flex';
        if (btnHint) btnHint.disabled = true;
        showRevealCard(false);
    } else {
        if (currentMode === 'daily') saveProgress(false);
    }
}

function getHeatTierForGuess(guess) {
    if (guess.isCorrect) return 'win';
    const prox = getProximity(guess.dist);
    if (prox >= 70) return 'hot';
    if (prox >= 50) return 'close';
    if (prox >= 30) return 'warm';
    return 'far';
}

function renderRowUI(guess) {
    const tier = getHeatTierForGuess(guess);
    const flagEntry = getFlagEntry(guess.name);
    const flagUrl = flagEntry && flagEntry.code ? `https://flagcdn.com/w80/${flagEntry.code.toLowerCase()}.png` : '';

    let proximityLabel = '';
    if (guess.isCorrect) {
        proximityLabel = '100%';
    } else if (currentDifficulty === 'hard') {
        proximityLabel = '—';
    } else {
        proximityLabel = `${getProximity(guess.dist)}%`;
    }

    let bearingText = '';
    if (guess.isCorrect) {
        bearingText = '🎯 0 km';
    } else if (currentDifficulty === 'hard') {
        bearingText = `${guess.dist.toLocaleString()} km`;
    } else {
        bearingText = `${escapeHtml(guess.arrow)} ${guess.dist.toLocaleString()} km`;
    }

    const row = document.createElement('div');
    row.className = `guess-item heat-${tier}`;
    row.innerHTML = `
        <div class="guess-country-wrap">
            ${flagUrl ? `<img class="guess-flag-thumb" src="${flagUrl}" alt="" onerror="this.style.display='none'">` : ''}
            <span class="guess-name">${escapeHtml(guess.name)}</span>
        </div>
        <div class="guess-metrics">
            <span class="bearing-badge">${bearingText}</span>
            <span class="heat-pill ${tier}">${proximityLabel}</span>
        </div>
    `;
    guessesContainer.appendChild(row);
}

// --- Save / Restore ---
function restoreProgress() {
    if (isMpActive() || currentMode !== 'daily') return;
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(`earthdle_3d_save_${TODAY_DATE_STR}`)); } catch (e) {}
    if (!saved || typeof saved !== 'object') return;
    guessesHistory = Array.isArray(saved.history) ? saved.history : [];
    gameOver = Boolean(saved.gameOver);
    hintsUsed = Math.max(0, Math.min(2, Number(saved.hintsUsed) || 0));
    hintCountEl.textContent = String(2 - hintsUsed);
    if (btnHint) btnHint.disabled = gameOver || hintsUsed >= 2;
    if (saved.hintText && typeof saved.hintText === 'string') hintDisplayEl.textContent = saved.hintText;
    
    guessesHistory.forEach(guess => {
        renderRowUI(guess);
    });
    renderAttemptPips();
    updateAllGuessesOnGlobe();
    
    if (gameOver) {
        inputEl.disabled = true;
        btnGuess.disabled = true;
        toastEl.textContent = saved.passed ? "Daily Earthdle Solved!" : `Mystery Country was: ${TARGET_COUNTRY.name}`;
        shareText = buildShareText(saved.passed);
        btnShare.style.display = 'inline-flex';
        btnFacts.style.display = 'inline-flex';
        showRevealCard(Boolean(saved.passed));
        updateHoverPill(hoveredFeature);
    }
}

function saveProgress(passed) {
    if (isMpActive() || currentMode !== 'daily') return;
    try {
        localStorage.setItem(`earthdle_3d_save_${TODAY_DATE_STR}`, JSON.stringify({
            date: TODAY_DATE_STR,
            history: guessesHistory,
            gameOver: gameOver,
            passed: passed,
            hintsUsed: hintsUsed,
            hintText: hintDisplayEl.textContent
        }));
    } catch (e) {}
}

// --- Stats Modal ---
function updateStatsModal() {
    document.getElementById('stat-games').textContent = stats.played;
    document.getElementById('stat-winrate').textContent = stats.played > 0 ? Math.round((stats.wins / stats.played) * 100) + '%' : '0%';
    document.getElementById('stat-streak').textContent = stats.currentStreak;
    document.getElementById('stat-best').textContent = stats.bestStreak;
    
    const distEl = document.getElementById('guess-distribution');
    distEl.innerHTML = '';
    const maxCount = Math.max(...stats.distribution, 1);
    stats.distribution.forEach((count, idx) => {
        const row = document.createElement('div');
        row.className = 'dist-row';
        const pct = Math.max(10, Math.round((count / maxCount) * 100));
        row.innerHTML = `<span class="dist-label">${idx + 1}</span><div class="dist-bar${count > 0 ? ' highlight' : ''}" style="width:${pct}%">${count}</div>`;
        distEl.appendChild(row);
    });
}

// --- Settings ---
function syncRotateButton() {
    if (!btnRotate) return;
    const isRotating = worldGlobe ? Boolean(worldGlobe.controls().autoRotate) : Boolean(settings.rotate);
    btnRotate.classList.toggle('active', isRotating);
    btnRotate.setAttribute('aria-pressed', String(isRotating));
    btnRotate.title = isRotating ? 'Pause Globe Rotation' : 'Resume Globe Rotation';
}

function setGlobeRotation(enabled, showFeedback = false) {
    settings.rotate = Boolean(enabled);
    if (settingRotate) settingRotate.checked = settings.rotate;
    saveSettings();
    if (worldGlobe) {
        worldGlobe.controls().autoRotate = settings.rotate;
        if (settings.rotate) worldGlobe.controls().autoRotateSpeed = 0.6;
    }
    syncRotateButton();
    if (showFeedback && toastEl) {
        toastEl.textContent = settings.rotate ? 'Globe rotation enabled' : 'Globe rotation paused';
    }
}

function updateSettingsUI() {
    settingSound.checked = settings.sound;
    settingRotate.checked = settings.rotate;
    syncRotateButton();
}

// --- Resize ---
function setupDynamicResize() {
    if (!globeContainer) return;
    const resizeGlobe = () => {
        if (!worldGlobe || !globeContainer) return;
        const rect = globeContainer.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
            worldGlobe.width(rect.width).height(rect.height);
            updateGlobeViewportOffset();
        }
    };
    resizeGlobe();
    window.addEventListener('resize', resizeGlobe);
    if (typeof ResizeObserver === 'function') {
        new ResizeObserver(resizeGlobe).observe(globeContainer);
    }
}

// --- Event Listeners ---
btnHelp.addEventListener('click', () => helpModal.classList.add('active'));
btnCloseHelp.addEventListener('click', () => helpModal.classList.remove('active'));

btnHint.addEventListener('click', () => useHint(false));

if (btnSound) {
    btnSound.addEventListener('click', () => {
        settings.sound = !settings.sound;
        saveSettings();
        syncMasterGain();
        updateSoundButton();
    });
}

if (btnGlobeReset) {
    btnGlobeReset.addEventListener('click', () => {
        if (!worldGlobe) return;
        worldGlobe.pointOfView({ lat: 20, lng: 14, altitude: 2.15 }, 700);
        updateGlobeViewportOffset();
    });
}

if (btnPanelToggle) {
    btnPanelToggle.addEventListener('click', togglePanel);
}

[helpModal, statsModal, settingsModal, factsModal].forEach(modal => {
    if (!modal) return;
    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.remove('active');
    });
});

document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') {
        const openModal = [helpModal, statsModal, settingsModal, factsModal].find(m => m && m.classList.contains('active'));
        if (openModal) {
            openModal.classList.remove('active');
        } else if (isPanelHidden) {
            togglePanel();
        }
    }
});

btnStats.addEventListener('click', () => {
    updateStatsModal();
    statsModal.classList.add('active');
});
btnCloseStats.addEventListener('click', () => statsModal.classList.remove('active'));

btnSettings.addEventListener('click', () => {
    updateSettingsUI();
    settingsModal.classList.add('active');
});
btnCloseSettings.addEventListener('click', () => settingsModal.classList.remove('active'));

btnResetStats.addEventListener('click', () => {
    if (confirm('Reset all statistics?')) {
        stats = { played: 0, wins: 0, currentStreak: 0, bestStreak: 0, distribution: [0,0,0,0,0,0] };
        saveStats();
        updateHudStats();
        updateStatsModal();
        toastEl.textContent = "Statistics reset!";
    }
});

settingSound.addEventListener('change', () => {
    settings.sound = settingSound.checked;
    saveSettings();
    syncMasterGain();
    updateSoundButton();
});
settingRotate.addEventListener('change', () => {
    setGlobeRotation(settingRotate.checked);
});
if (btnRotate) {
    btnRotate.addEventListener('click', () => {
        const isCurrentlyRotating = worldGlobe ? Boolean(worldGlobe.controls().autoRotate) : Boolean(settings.rotate);
        setGlobeRotation(!isCurrentlyRotating, true);
    });
}
btnShare.addEventListener('click', shareResult);
btnFacts.addEventListener('click', () => { if (TARGET_COUNTRY) showFacts(TARGET_COUNTRY.name); });
btnNextRound.addEventListener('click', () => {
    endlessRound++;
    startEndlessRound();
});
btnCloseFacts.addEventListener('click', () => factsModal.classList.remove('active'));

// Mode & Difficulty buttons
document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.addEventListener('click', () => switchMode(btn.dataset.mode));
});
document.querySelectorAll('.diff-btn').forEach(btn => {
    btn.addEventListener('click', () => switchDifficulty(btn.dataset.diff));
});

// --- Daily Reset & Cooldown (exact 00:00 local time) ---
function getMsUntilLocalMidnight() {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime();
}

function formatCooldown(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const h = String(Math.floor(totalSec / 3600)).padStart(2, '0');
    const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
    const s = String(totalSec % 60).padStart(2, '0');
    return `${h}:${m}:${s}`;
}

function updateCountdown() {
    if (currentMode !== 'daily') return;
    countdownTimerEl.textContent = formatCooldown(getMsUntilLocalMidnight());
}

// Detect the local date rollover and reset the daily game instantly at midnight,
// even while the tab is left open (no reload needed).
function checkMidnightReset() {
    if (isMpActive()) return;
    const todayStr = getLocalDateStr();
    if (todayStr === TODAY_DATE_STR) return;
    TODAY_DATE_STR = todayStr;
    if (currentMode !== 'daily') return;
    if (!COUNTRIES.length) return; // dataset not loaded yet
    gameOver = false;
    resetGameState();
    setupDailyTarget();
    toastEl.textContent = "New Daily Earthdle unlocked! Guess today's mystery country!";
}

setInterval(() => {
    checkMidnightReset();
    updateCountdown();
}, 1000);
updateCountdown();

// --- Multiplayer (CGMP 2-4P) ---
function mpFinishCoop(won) {
    if (!mpState.active || mpState.matchEnded) return;
    if (mpState.endTimer) clearTimeout(mpState.endTimer);
    mpState.endTimer = setTimeout(() => {
        if (!mpState.active || mpState.matchEnded) return;
        mpState.matchEnded = true;
        const closest = guessesHistory.length ? Math.min(...guessesHistory.map(g => g.dist)) : null;
        CGMP.showResult({
            outcome: won ? 'coop-win' : 'coop-loss',
            title: won ? 'Globe Conquered!' : 'Out of Guesses',
            subtitle: won
                ? `Your team found ${TARGET_COUNTRY.name} in ${guessesHistory.length}/${MAX_GUESSES} shared guesses!`
                : `The mystery country was ${TARGET_COUNTRY.name}.`,
            stats: [
                { label: 'Target', value: TARGET_COUNTRY.name },
                { label: 'Guesses Used', value: `${guessesHistory.length} / ${MAX_GUESSES}` },
                { label: 'Closest Pin', value: closest != null ? `${closest.toLocaleString()} km` : '—' },
                { label: 'Team Size', value: `${mpState.players.length} players` }
            ]
        });
    }, 950);
}

function mpCheckVersusEnd(delayForReveal) {
    if (!mpState.active || mpState.mode !== 'versus' || mpState.matchEnded) return;
    const active = mpGetActivePlayers();
    if (!active.length || !active.every(p => p.solved || p.failed)) return;

    const finalize = () => {
        if (!mpState.active || mpState.matchEnded) return;
        mpState.matchEnded = true;
        const solvers = active.filter(p => p.solved);
        let winners = [];
        if (solvers.length) {
            solvers.sort((a, b) => {
                if (a.attempts !== b.attempts) return a.attempts - b.attempts;
                return (a.finishMs || 0) - (b.finishMs || 0);
            });
            const best = solvers[0];
            winners = solvers.filter(p =>
                p.attempts === best.attempts &&
                Math.abs((p.finishMs || 0) - (best.finishMs || 0)) <= 400
            );
        } else {
            const ranked = active.slice().sort((a, b) => {
                const da = a.closestKm != null ? a.closestKm : 999999;
                const db = b.closestKm != null ? b.closestKm : 999999;
                return da - db;
            });
            const bestDist = ranked[0].closestKm;
            winners = ranked.filter(p => p.closestKm === bestDist);
        }

        const me = mpFindPlayer(mpState.localId);
        const isWin = me && winners.some(w => w.id === me.id);
        const outcome = isWin ? (winners.length > 1 ? 'draw' : 'win') : 'loss';
        const title = outcome === 'win'
            ? 'Globe Race Winner!'
            : outcome === 'draw'
                ? 'Dead Heat Draw!'
                : `${winners[0] ? winners[0].name : 'Opponent'} Wins!`;
        const stats = mpState.players.slice().sort((a, b) => {
            if (a.solved !== b.solved) return a.solved ? -1 : 1;
            if (a.solved && b.solved) return a.attempts - b.attempts || ((a.finishMs || 0) - (b.finishMs || 0));
            return (a.closestKm ?? 999999) - (b.closestKm ?? 999999);
        }).map(p => ({
            label: p.name + (p.active ? '' : ' (left)'),
            value: p.solved
                ? `Solved in ${p.attempts}/6 (${((p.finishMs || 0) / 1000).toFixed(1)}s)`
                : `Missed (${p.closestKm != null ? p.closestKm.toLocaleString() + ' km' : '—'})`
        }));
        CGMP.showResult({
            outcome,
            title,
            subtitle: `Mystery Country: ${TARGET_COUNTRY ? TARGET_COUNTRY.name : 'Unknown'}`,
            stats
        });
    };

    if (mpState.endTimer) {
        clearTimeout(mpState.endTimer);
        mpState.endTimer = null;
    }
    if (delayForReveal) {
        mpState.endTimer = setTimeout(finalize, 950);
    } else {
        finalize();
    }
}

function mpStartMatch(ctx) {
    if (mpState.endTimer) {
        clearTimeout(mpState.endTimer);
        mpState.endTimer = null;
    }
    const rawPlayers = mpGetPlayers(ctx);
    const localId = mpGetLocalId(ctx);
    const pIdx = (ctx && typeof ctx.playerIndex === 'number' && ctx.playerIndex >= 0)
        ? ctx.playerIndex
        : Math.max(0, rawPlayers.findIndex(p => p.id === localId));

    mpState.active = true;
    mpState.ctx = ctx;
    mpState.mode = (ctx && ctx.mode) || 'versus';
    mpState.localId = localId;
    mpState.playerIndex = pIdx;
    mpState.coopTurn = 0;
    mpState.startedAt = Date.now();
    mpState.matchEnded = false;
    mpState.players = rawPlayers.map(p => ({
        id: p.id,
        name: p.name,
        active: true,
        attempts: 0,
        closestKm: null,
        solved: false,
        failed: false,
        finishMs: null
    }));

    currentDifficulty = 'normal';
    document.querySelectorAll('.diff-btn').forEach(b => b.classList.toggle('active', b.dataset.diff === 'normal'));
    endlessScoreEl.style.display = 'none';
    difficultySelectorEl.style.display = 'none';
    dailyCountdownEl.style.display = 'none';
    gameTitle.innerHTML = mpState.mode === 'coop' ? 'Co-op <em>Earthdle</em>' : '<em>Earthdle</em> Race';

    const rng = (ctx && ctx.rng) || (window.CGMP ? CGMP.createRng((ctx && ctx.seed) || 'earthdle') : Math.random);
    const idx = Math.floor(rng() * COUNTRIES.length);
    TARGET_COUNTRY = COUNTRIES[idx];

    resetGameState();
    if (mpState.mode === 'coop') {
        mpSyncCoopTurnUI();
    } else {
        toastEl.textContent = 'Globe Race started! Find the mystery country in 6 guesses.';
    }
    mpUpdateStandings();
}

if (window.CGMP && typeof CGMP.register === 'function') {
    CGMP.register({
        id: 'earthdle',
        name: 'Earthdle',
        href: 'wordGames/earthdle.html',
        mountTarget: '.header-actions',
        maxPlayers: 4,
        modes: [
            { id: 'versus', label: '2-4P 3D Globe Race', desc: 'Same mystery country for everyone. Fewest guesses (or closest km) wins!' },
            { id: 'coop', label: '2-4P Co-op Shared Globe', desc: 'Take turns pinpointing the mystery country together within 6 guesses.' }
        ],
        isAssetsReady: () => Array.isArray(COUNTRIES) && COUNTRIES.length > 0,
        onStart: (ctx) => mpStartMatch(ctx),
        onMessage: (type, payload, ctx, fromPeerId) => {
            if (!mpState.active || !payload) return;
            const senderId = fromPeerId || payload.fromId || (mpState.localId === 'host' ? 'guest' : 'host');
            if (type === 'progress' && mpState.mode === 'versus') {
                const p = mpFindPlayer(senderId);
                if (p) {
                    p.attempts = Number(payload.attempts) || 0;
                    p.closestKm = payload.closestKm != null ? Number(payload.closestKm) : p.closestKm;
                    p.solved = Boolean(payload.solved);
                    p.failed = Boolean(payload.failed);
                    p.finishMs = payload.finishMs != null ? Number(payload.finishMs) : p.finishMs;
                }
                mpUpdateStandings();
                mpCheckVersusEnd(false);
            } else if (type === 'coop_guess' && mpState.mode === 'coop') {
                const country = COUNTRIES.find(c => c.name === payload.countryName);
                if (country) handleGuess(country, true);
            } else if (type === 'coop_hint' && mpState.mode === 'coop') {
                if (hintsUsed < Number(payload.hintsUsed || hintsUsed + 1)) {
                    useHint(true);
                }
            }
        },
        onPeerLeave: (ctx) => {
            if (!mpState.active) return;
            const remaining = new Set(mpGetPlayers(ctx).map(p => p.id));
            mpState.players.forEach(p => {
                if (p.id !== mpState.localId && !remaining.has(p.id)) p.active = false;
            });
            mpUpdateStandings('A player disconnected');
            const active = mpGetActivePlayers();
            if (active.length <= 1 && !mpState.matchEnded) {
                mpState.matchEnded = true;
                if (mpState.endTimer) { clearTimeout(mpState.endTimer); mpState.endTimer = null; }
                CGMP.showResult({
                    outcome: mpState.mode === 'coop' ? 'coop-loss' : 'win',
                    title: mpState.mode === 'coop' ? 'Teammate Disconnected' : 'Victory by Forfeit',
                    subtitle: `Target country: ${TARGET_COUNTRY ? TARGET_COUNTRY.name : '—'}`,
                    stats: mpState.players.map(p => ({
                        label: p.name,
                        value: p.solved ? `Solved (${p.attempts}/6)` : `${p.attempts}/6`
                    }))
                });
                return;
            }
            if (mpState.mode === 'versus') mpCheckVersusEnd(false);
            else mpSyncCoopTurnUI();
        },
        onExit: () => {
            if (mpState.endTimer) {
                clearTimeout(mpState.endTimer);
                mpState.endTimer = null;
            }
            mpState.active = false;
            mpState.ctx = null;
            mpState.matchEnded = false;
            if (currentMode === 'daily') {
                gameTitle.innerHTML = 'Daily <em>Earthdle</em>';
                dailyCountdownEl.style.display = 'flex';
                endlessScoreEl.style.display = 'none';
                difficultySelectorEl.style.display = 'none';
                resetGameState();
                if (COUNTRIES.length) {
                    setupDailyTarget();
                    restoreProgress();
                }
            } else {
                gameTitle.innerHTML = 'Endless <em>Earthdle</em>';
                dailyCountdownEl.style.display = 'none';
                endlessScoreEl.style.display = 'flex';
                difficultySelectorEl.style.display = 'flex';
                if (COUNTRIES.length) startEndlessRound();
            }
        }
    });
}

// --- Init ---
loadSettings();
loadStats();
loadAchievements();
updateHudStats();
updateSoundButton();
renderAttemptPips();
updateModeBadges();
initSpaceBackdrop();
fetchFlagsData();
initGlobe();
setupDynamicResize();
fetchGeoJsonDataset();

inputEl.addEventListener('input', handleAutocomplete);
btnGuess.addEventListener('click', () => handleGuess());
inputEl.addEventListener('keydown', e => {
    const isSuggestionsVisible = suggestionsEl.style.display === 'block' && currentMatches.length > 0;
    if (e.key === 'Tab' && isSuggestionsVisible) {
        e.preventDefault();
        const idx = suggestionActiveIndex >= 0 ? suggestionActiveIndex : 0;
        selectCountrySuggestion(currentMatches[idx]);
    } else if (e.key === 'ArrowDown' && isSuggestionsVisible) {
        e.preventDefault();
        suggestionActiveIndex = (suggestionActiveIndex + 1) % currentMatches.length;
        updateActiveSuggestion();
    } else if (e.key === 'ArrowUp' && isSuggestionsVisible) {
        e.preventDefault();
        suggestionActiveIndex = (suggestionActiveIndex - 1 + currentMatches.length) % currentMatches.length;
        updateActiveSuggestion();
    } else if (e.key === 'Enter') {
        if (isSuggestionsVisible && suggestionActiveIndex >= 0 && inputEl.value.trim().toLowerCase() !== currentMatches[suggestionActiveIndex].name.toLowerCase()) {
            e.preventDefault();
            selectCountrySuggestion(currentMatches[suggestionActiveIndex]);
        } else {
            handleGuess();
        }
    }
});