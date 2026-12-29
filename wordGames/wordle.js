/* ============================================================
   WORDLE — Daily & Endless 5-letter word puzzle
   Preserves: wordle_stats, wordle_streak, wordle_save_${TODAY},
              wordle_wordlist_v1, wordle_wallpaper
   ============================================================ */
'use strict';

// ---- Audio (synced with CG.sfx & CG.isMuted) ----
function playSfx(type, opts) {
    if (window.CG && typeof window.CG.sfx === 'function') {
        window.CG.sfx(type, opts);
    }
}

function isMotionEnabled() {
    return !window.CG || typeof window.CG.getTheme !== 'function' || window.CG.getTheme().motion === 'on';
}

// ---- Expanded Word Bank for Daily & Endless Targets ----
const TARGET_WORDS_BY_LENGTH = {
4: [
    "ABLE","ACID","AGED","ALSO","AREA","ARMY","AUNT","AWAY","BABY","BACK","BALL","BAND","BANK","BASE","BATH","BEAR","BEAT","BELL","BEST","BIKE","BIRD","BLOW","BLUE","BOAT","BODY","BONE","BOOK","BOOM","BOWL","BULK","BURN","BUSY","CAKE","CALL","CALM","CAME","CARD","CARE","CASE","CASH","CAST","CELL","CHAT","CHIP","CITY","CLAY","CLUB","COAL","COAT","CODE","COLD","COME","COOK","COOL","COPY","CORE","COST","CREW","DARK","DATA","DATE","DAWN","DEAD","DEAL","DEAR","DEBT","DEEP","DESK","DISH","DOOR","DOWN","DRAW","DROP","DRUM","DUST","EACH","EARN","EASY","EDGE","EDIT","ENVY","EVEN","EVER","EXIT","FACE","FACT","FAIL","FAIR","FARM","FAST","FEAR","FEED","FELL","FILM","FIND","FINE","FIRE","FISH","FIVE","FLAG","FLOW","FOOD","FORM","FORT","FOUR","FREE","FROM","FUEL","FULL","GAME","GATE","GIFT","GIRL","GIVE","GLAD","GOAL","GOAT","GOOD","GRAY","GREW","GRID","GROW","HAIR","HALF","HAND","HARD","HEAD","HEAR","HEAT","HELP","HERB","HIGH","HILL","HOLD","HOLE","HOME","HOPE","HOST","HOUR","HUGE","IDEA","IRON","ITEM","JOIN","JUMP","JUST","KEEP","KEYS","KICK","KING","KNEE","KNOW","LACK","LAKE","LAND","LAST","LATE","LAWN","LEFT","LENS","LESS","LIFE","LIKE","LINE","LINK","LIST","LIVE","LOAD","LOCK","LONG","LOOK","LOVE","LUCK","MAIN","MAKE","MALE","MANY","MARK","MASK","MASS","MEAL","MEAN","MEAT","MEET","MENU","MILD","MILK","MIND","MISS","MOON","MORE","MOST","MOVE","MUCH","MUST","NAME","NEAR","NEAT","NECK","NEED","NEWS","NEXT","NICE","NINE","NODE","NONE","NOSE","NOTE","OKAY","ONCE","ONLY","OPEN","ORBIT","OVEN","PACE","PACK","PAGE","PAIN","PAIR","PALM","PARK","PART","PASS","PATH","PEAK","PERF","PICK","PINK","PIPE","PLAN","PLAY","PLUS","POEM","POND","POOL","PORT","POST","PURE","PUSH","RAIN","RANK","RATE","READ","REAL","RELY","REST","RICE","RICH","RIDE","RING","RISE","ROAD","ROCK","ROLE","ROOM","ROOT","ROPE","ROSE","RULE","SAFE","SAME","SAND","SAVE","SEAT","SEED","SEEK","SELF","SHIP","SHOP","SHOW","SHUT","SIDE","SIGN","SITE","SIZE","SKIN","SKIP","SLIP","SLOW","SNOW","SOFT","SOIL","SOLD","SONG","SORT","SOUL","SPOT","STAR","STAY","STEP","STOP","SUIT","SURE","SWIM","TAIL","TAKE","TALL","TAPE","TASK","TEAM","TELL","TENT","TERM","TEST","TEXT","THAN","THAT","THEM","THEN","THEY","THIN","THIS","TIDE","TIME","TINY","TONE","TOOL","TOPS","TOWN","TREE","TRIP","TRUE","TUBE","TWIN","TYPE","UNIT","USER","VIEW","WALK","WALL","WARM","WASH","WAVE","WAYS","WEAK","WEEK","WELL","WEST","WIND","WISE","WISH","WOOD","WOOL","WORD","WORK","YARD","YEAR","ZONE"
],
5: [
    "APPLE", "BEACH", "BRAIN", "BREAD", "CHAIR", "CHEST", "CLOCK", "CLOUD",
    "CROWN", "DANCE", "DREAM", "DRIVE", "EARTH", "FAITH", "FIELD", "FLAME",
    "FRUIT", "GLASS", "GREEN", "HEART", "HOUSE", "LIGHT", "MONEY", "MUSIC",
    "OCEAN", "PARTY", "PHONE", "PLANT", "POWER", "RADIO", "RIVER", "SMILE",
    "SPACE", "STONE", "TABLE", "TIGER", "WATER", "WORLD", "YOUTH", "NIGHT",
    "AMBER", "ANGEL", "BRAVE", "BRICK", "CARGO", "CHARM", "CORAL", "CRAFT",
    "EAGLE", "EMBER", "FROST", "GIANT", "GLOBE", "GRACE", "GRAPE", "HONEY",
    "IVORY", "JOKER", "KARMA", "LEMON", "LUNAR", "MAGIC", "MAPLE", "NOBLE",
    "OLIVE", "PEARL", "PIANO", "PRISM", "QUEST", "ROBIN", "SCALE", "SPARK",
    "STORM", "SUGAR", "SWIFT", "TORCH", "TRAIL", "UNITY", "VIVID", "WHALE"
],
6: [
    "ABROAD","ACCEPT","ACCESS","ACROSS","ACTION","ACTIVE","ACTUAL","ADVICE","AFTER","AGAIN",
    "AGENT","AIRPORT","ALWAYS","AMOUNT","ANGEL","ANIMAL","ANOTHER","ANSWER","APPLE","APPLY",
    "ARTIST","ASSET","AUTHOR","AUTUMN","AVATAR","BATTLE","BEACH","BEHIND","BETTER","BIRD",
    "BLACK","BOARD","BORDER","BRAIN","BRANCH","BRAVE","BREAD","BREAK","BRIDGE","BRIGHT",
    "BROKEN","BROWN","BUBBLE","BUTTON","CAMERA","CANDLE","CANDLE","CARRY","CASTLE","CENTER",
    "CHAIN","CHAIR","CHANGE","CHASE","CHEESE","CHERRY","CHOOSE","CIRCLE","CLIENT","CLOSED",
    "COAST","COFFEE","COLOR","COMMON","CORNER","COTTON","COUNTRY","COURSE","CREDIT","CROWN",
    "CUSTOM","DANGER","DREAM","DRIVEN","DURING","EARLY","EARTH","EIGHT","ENERGY","ENGINE",
    "ENOUGH","EVENT","EXACT","EXIST","EXTRA","FABRIC","FAIR","FAMILY","FAVOR","FELLOW",
    "FIELD","FINGER","FLAME","FLOOR","FLOWER","FOCUS","FOREST","FORM","FUTURE","FRAME",
    "FRESH","FRIDAY","FRONT","FRUIT","FUNNY","GARDEN","GIANT","GIVEN","GLASS","GLOBE",
    "GOLDEN","GRACE","GRADE","GREAT","GREEN","GROUP","GROW","GUEST","GUIDE","HAPPY",
    "HEART","HELLO","HONEY","HORSE","HOTEL","HOUSE","HUMAN","IDEAL","IMAGE","INNER",
    "INPUT","JACKET","JUMP","JUNGLE","KEYBOARD","KITCHEN","KNIGHT","KNOWN","LADDER",
    "LARGE","LASER","LATTER","LAUGH","LAYER","LEADER","LEARN","LEMON","LIGHT","LIMIT",
    "LITTLE","LOCAL","LOGIC","LONGER","LOVELY","LUNCH","MAGIC","MAINLY","MAKE","MARKET",
    "MASTER","MATCH","MAYBE","MEADOW","METAL","MIDDLE","MIGHT","MINUTE","MODEL","MONEY",
    "MONTH","MORNING","MOUSE","MOVIE","MUSIC","NEARBY","NEED","NEVER","NIGHT","NOBLE",
    "NOISE","NORTH","NOVEL","OCEAN","OFFER","OFTEN","ONLINE","ORANGE","ORDER","OTHER",
    "OUTSIDE","PANEL","PAPER","PARTY","PEACE","PHONE","PICK","PIANO","PIECE","PILOT",
    "PIXEL","PLACE","PLAIN","PLANE","PLANET","PLANT","PLATE","POINT","POUND","POWER",
    "PRIZE","PUBLIC","PURPLE","QUICK","QUIET","RADIO","RAIN","RANGE","REACH","READY",
    "RIGHT","RIVER","ROAD","ROBOT","ROCK","ROUND","ROUTE","ROYAL","SCALE","SCENE",
    "SCHOOL","SCORE","SCREEN","SEARCH","SECOND","SECRET","SEVEN","SHADOW","SHAPE","SHARE",
    "SHIFT","SHIRT","SHORE","SHORT","SHOWER","SILENT","SIMPLE","SINCE","SINGLE","SKILL",
    "SMILE","SMOKE","SOLID","SOLVE","SORRY","SOUND","SOUTH","SPACE","SPEAK","SPEED",
    "SPIRIT","SPOKEN","SPORT","SPRING","STACK","STAGE","STAND","START","STEAM","STILL",
    "STONE","STORM","STORY","STRONG","STUDY","SUGAR","SUMMER","SUNSET","SUPER","SWEET",
    "TABLE","TASTE","TEACH","THANK","THEME","THERE","THING","THINK","THREE","TICKET",
    "TIMBER","TODAY","TOWER","TOWN","TRACK","TRADE","TRAIN","TREAT","TREE","TRIAL",
    "TRUCK","TRULY","TULIP","TWICE","UNDER","UNION","UNIQUE","UNIT","VALUE","VIDEO",
    "VOICE","WATER","WEALTH","WEEK","WHITE","WHOLE","WINDOW","WINTER","WOMAN","WORLD",
    "WORTH","WRITE","WRONG","YELLOW","YOUNG","ZEBRA"
],
7: [
    "ABILITY","ABSENCE","ACADEMY","ACCOUNT","ACHIEVE","ACTUAL","ADDRESS","ADVANCE","ADVICE",
    "AIRPORT","ALBUM","ANIMAL","ANOTHER","ANSWER","APPEAL","ARRIVE","ARTICLE","ARTIST",
    "AUTUMN","BALANCE","BATTLE","BEACH","BECAUSE","BECOME","BEFORE","BEHIND","BETWEEN",
    "BICYCLE","BORDER","BOTTOM","BRANCH","BREATH","BRIDGE","BROTHER","BROWN","BUTTON",
    "CABINET","CAMERA","CANDLE","CAPTAIN","CAPTURE","CAREFUL","CARRIER","CASTLE","CENTER",
    "CENTURY","CHANCE","CHANGE","CHAPTER","CHARITY","CHARM","CHILDREN","CHOOSE","CIRCLE",
    "CITIZEN","CLASSIC","CLIENT","CLOSE","CLOUD","COFFEE","COLLECT","COLOR","COMMON",
    "COMPLEX","CONCEPT","CONTROL","CORNER","COUNTRY","COURAGE","CREATE","CREDIT","CUSTOM",
    "DANGER","DEBATE","DECIDE","DEEPLY","DESIGN","DETAIL","DIGITAL","DINNER","DIRECT",
    "DOCTOR","DOUBLE","DRAWING","DRIVER","DYNAMIC","EARLY","EARTH","EFFECT","EFFORT",
    "ENERGY","ENGLISH","ENOUGH","ENTIRE","ESCAPE","EXAMPLE","EXPRESS","FAMILY","FASHION",
    "FATHER","FEATURE","FEELING","FIELD","FINGER","FINISH","FLIGHT","FLOWER","FOREST",
    "FORMER","FORWARD","FRIDAY","FRONT","FUTURE","GARDEN","GENERAL","GENTLE","GIFT",
    "GLASS","GLOBAL","GOLDEN","GROWTH","HAPPEN","HEALTH","HEART","HISTORY","HOLIDAY",
    "HONEST","HOSPITAL","HUMAN","HUNTER","IMPACT","IMPORT","INCLUDE","INCOME","INSIDE",
    "ISLAND","JACKET","JOURNEY","JUNIOR","JUNGLE","KINGDOM","KITCHEN","LADDER","LAPTOP",
    "LARGE","LATELY","LEADER","LEGEND","LENGTH","LETTER","LIBRARY","LIGHT","LIMIT",
    "LITTLE","LONDON","LONGER","LOVELY","MACHINE","MAGNET","MANAGE","MARKET","MASTER",
    "MATTER","MEADOW","MEMBER","MEMORY","METHOD","MIDDLE","MIGHTY","MINERAL","MINUTE",
    "MISSION","MOBILE","MODERN","MOMENT","MONDAY","MORNING","MOTHER","MOTION","MUSIC",
    "NATION","NATURE","NEARBY","NOTICE","NUMBER","OBJECT","OFFICE","ONLINE","ORANGE",
    "ORIGIN","PALACE","PANEL","PARENT","PARTNER","PASSAGE","PATTERN","PEOPLE","PERIOD",
    "PERSON","PICTURE","PLANET","PLASTIC","PLAYER","PLEASE","POCKET","POLICE","POPULAR",
    "PRACTICE","PRETTY","PRINCE","PROCESS","PRODUCT","PROFIT","PROJECT","PROMISE","PROTECT",
    "PURPLE","QUALITY","QUARTER","RACING","RAIN","RANDOM","READER","RECORD","REFLECT",
    "REGION","RELAX","REMOTE","REPEAT","REPORT","RESCUE","RESULT","RETURN","REVIEW",
    "SCHOOL","SEARCH","SEASON","SECOND","SECRET","SENSE","SCHOOL","SIMPLE","SINGLE",
    "SISTER","SKILL","SOCIAL","SOURCE","SPEAKER","SPECIAL","SPIRIT","SPRING","STABLE",
    "STATUS","STREAM","STREET","STRONG","STUDENT","SUMMER","SUNSET","SUPPLY","SYSTEM",
    "TABLE","TEACHER","THERE","THREAD","THROUGH","TICKET","TIMBER","TODAY","TOMORROW",
    "TONIGHT","TOURISM","TOWER","TRAVEL","TREAT","TRULY","UNIQUE","UNIVERSE","UPDATE",
    "VALLEY","VILLAGE","VIRTUAL","VISION","VISUAL","WEATHER","WELCOME","WEEKEND","WINDOW",
    "WINNER","WINTER","WOMAN","WONDER","WOODEN","WORKER","WRITING","YELLOW","YOUNG"
]
};

Object.keys(TARGET_WORDS_BY_LENGTH).forEach(length => {
    TARGET_WORDS_BY_LENGTH[length] = [...new Set(
        TARGET_WORDS_BY_LENGTH[length].filter(word => word.length === Number(length))
    )];
});

// Local dictionary fallback cache
const VALID_GUESSES_CACHE = new Set([
    ...Object.values(TARGET_WORDS_BY_LENGTH).flat(),
    "ABACK", "ABUSE", "ACTOR", "ACUTE", "ADAPT", "ADMIT", "ADOPT", "ADULT", "AFTER", "AGAIN",
    "AGENT", "AGREE", "AHEAD", "ALARM", "ALBUM", "ALERT", "ALIEN", "ALIGN", "ALIKE", "ALIVE",
    "ALLOW", "ALONE", "ALONG", "ALTER", "AMONG", "ANGER", "ANGLE", "ANGRY", "APART", "APPLY",
    "ARENA", "ARGUE", "ARISE", "ARRAY", "ASIDE", "ASSET", "AUDIO", "AUDIT", "AVOID", "AWAKE",
    "AWARE", "BADLY", "BAKER", "BASES", "BASIC", "BASIS", "BEGAN", "BEGIN", "BEGUN", "BEING",
    "BELOW", "BENCH", "BIRTH", "BLACK", "BLAME", "BLIND", "BLOCK", "BLOOD", "BOARD", "BOOST",
    "BOOTH", "BOUND", "BRAND", "BREAK", "BREED", "BRIEF", "BRING", "BROAD", "BROKE", "BROWN",
    "BUILD", "BUILT", "BUYER", "CABLE", "CARRY", "CATCH", "CAUSE", "CHAIN", "CHART", "CHASE",
    "CHEAP", "CHECK", "CHIEF", "CHILD", "CLAIM", "CLASS", "CLEAN", "CLEAR", "CLIMB", "CLOSE",
    "COACH", "COAST", "COULD", "COUNT", "COURT", "COVER", "CRASH", "CREAM", "CRIME", "CROSS",
    "CROWD", "CURVE", "CYCLE", "DAILY", "DATED", "DEALT", "DEATH", "DEBUT", "DELAY", "DEPTH",
    "DOING", "DOUBT", "DOZEN", "DRAFT", "DRAMA", "DRAWN", "DRESS", "DRINK", "DROVE", "DYING",
    "EAGER", "EARLY", "EIGHT", "ELITE", "EMPTY", "ENEMY", "ENJOY", "ENTER", "ENTRY", "EQUAL",
    "ERROR", "EVENT", "EVERY", "EXACT", "EXIST", "EXTRA", "FALSE", "FAULT", "FIBER", "FIFTH",
    "FIFTY", "FIGHT", "FINAL", "FIRST", "FIXED", "FLASH", "FLEET", "FLOOR", "FLUID", "FOCUS",
    "FORCE", "FORTH", "FORTY", "FORUM", "FOUND", "FRAME", "FRANK", "FRAUD", "FRESH", "FRONT",
    "FULLY", "FUNNY", "GIVEN", "GOING", "GRAND", "GRANT", "GRASS", "GREAT", "GROSS", "GROUP",
    "GROWN", "GUARD", "GUESS", "GUEST", "GUIDE", "HAPPY", "HARRY", "HEAVY", "HENCE", "HORSE",
    "HOTEL", "HUMAN", "IDEAL", "IMAGE", "INDEX", "INNER", "INPUT", "ISSUE", "JOINT", "JONES",
    "JUDGE", "KNOWN", "LABEL", "LARGE", "LASER", "LATER", "LAUGH", "LAYER", "LEARN", "LEASE",
    "LEAST", "LEAVE", "LEGAL", "LEVEL", "LIMIT", "LINKS", "LIVES", "LOCAL", "LOGIC", "LOOSE",
    "LOWER", "LUCKY", "LUNCH", "LYING", "MAJOR", "MAKER", "MARCH", "MATCH", "MAYBE", "MAYOR",
    "MEANT", "MEDIA", "METAL", "MIGHT", "MINOR", "MINUS", "MIXED", "MODEL", "MONTH", "MORAL",
    "MOTOR", "MOUNT", "MOUSE", "MOUTH", "MOVIE", "NEEDS", "NEVER", "NEWLY", "NOISE", "NORTH",
    "NOTED", "NOVEL", "NURSE", "OCCUR", "OFFER", "OFTEN", "ORDER", "OTHER", "OUGHT", "PAINT",
    "PANEL", "PAPER", "PEACE", "PETER", "PHASE", "PHOTO", "PIECE", "PILOT", "PITCH", "PLACE",
    "PLAIN", "PLANE", "PLATE", "POINT", "POUND", "PRESS", "PRICE", "PRIDE", "PRIME", "PRINT",
    "PRIOR", "PRIZE", "PROOF", "PROUD", "PROVE", "QUEEN", "QUICK", "QUIET", "QUITE", "RAISE",
    "RANGE", "RAPID", "RATIO", "REACH", "REACT", "READY", "REFER", "RIGHT", "RIVAL", "ROMAN",
    "ROUGH", "ROUND", "ROUTE", "ROYAL", "RURAL", "SCENE", "SCOPE", "SCORE", "SENSE", "SERVE",
    "SEVEN", "SHALL", "SHAPE", "SHARE", "SHARP", "SHEET", "SHELF", "SHELL", "SHIFT", "SHIRT",
    "SHOCK", "SHOOT", "SHORT", "SHOWN", "SIGHT", "SINCE", "SIXTH", "SIXTY", "SIZED", "SKILL",
    "SLEEP", "SLIDE", "SMALL", "SMART", "SMITH", "SOLID", "SOLVE", "SORRY", "SOUND", "SOUTH",
    "SPARE", "SPEAK", "SPEED", "SPEND", "SPENT", "SPLIT", "SPOKE", "SPORT", "STAFF", "STAGE",
    "STAKE", "STAND", "START", "STATE", "STEAM", "STEEL", "STICK", "STILL", "STOCK", "STOOD",
    "STORE", "STORY", "STRIP", "STUCK", "STUDY", "STUFF", "STYLE", "SUITE", "SUPER", "SWEET",
    "TAKEN", "TASTE", "TAXES", "TEACH", "TEETH", "TEXAS", "THANK", "THEFT", "THEIR", "THEME",
    "THERE", "THESE", "THICK", "THING", "THINK", "THIRD", "THOSE", "THREE", "THREW", "THROW",
    "TIGHT", "TIMES", "TIRED", "TITLE", "TODAY", "TOPIC", "TOTAL", "TOUCH", "TOUGH", "TOWER",
    "TRACK", "TRADE", "TRAIN", "TREAT", "TREND", "TRIAL", "TRIED", "TRIES", "TRUCK", "TRULY",
    "TRUST", "TRUTH", "TWICE", "UNDER", "UNDUE", "UNION", "UNTIL", "UPPER", "UPSET", "URBAN",
    "USAGE", "USUAL", "VALID", "VALUE", "VIDEO", "VIRUS", "VISIT", "VITAL", "VOICE", "WASTE",
    "WATCH", "WHEEL", "WHERE", "WHICH", "WHILE", "WHITE", "WHOLE", "WHOSE", "WOMAN", "WOMEN",
    "WORRY", "WORSE", "WORST", "WORTH", "WOULD", "WOUND", "WRITE", "WRONG", "WROTE", "YIELD",
    "YOUNG"
]);

const _NOW_DATE = new Date();
const TODAY_DATE_STR = `${_NOW_DATE.getFullYear()}-${String(_NOW_DATE.getMonth() + 1).padStart(2, '0')}-${String(_NOW_DATE.getDate()).padStart(2, '0')}`;
const YESTERDAY_DATE_STR = (() => {
    const d = new Date(_NOW_DATE.getFullYear(), _NOW_DATE.getMonth(), _NOW_DATE.getDate() - 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
})();
const TODAY_SEED = _NOW_DATE.getFullYear() * 10000 + (_NOW_DATE.getMonth() + 1) * 100 + _NOW_DATE.getDate();

function pruneOldSaves() {
    try {
        for (let i = localStorage.length - 1; i >= 0; i--) {
            const k = localStorage.key(i);
            if (k && k.startsWith('wordle_save_') && !k.endsWith(TODAY_DATE_STR)) {
                localStorage.removeItem(k);
            }
        }
    } catch (e) { /* ignore */ }
}

function getDailySaveKey() {
    return WORD_LENGTH === 5
        ? `wordle_save_${TODAY_DATE_STR}`
        : `wordle_save_${WORD_LENGTH}_${TODAY_DATE_STR}`;
}

function getStatsKey() {
    return WORD_LENGTH === 5 ? 'wordle_stats' : `wordle_stats_${WORD_LENGTH}`;
}

function getDailyWord() {
    const words = TARGET_WORDS_BY_LENGTH[WORD_LENGTH];
    return words[(TODAY_SEED + WORD_LENGTH * 7919) % words.length];
}

const MAX_ATTEMPTS = 6;
let WORD_LENGTH = 5;

let gameMode = 'daily'; // 'daily' | 'endless'
let hardMode = false;
let targetWord = getDailyWord();
let currentAttempt = 0;
let currentGuess = '';
let gameOver = false;
let boardStateHistory = [];
let lastWinAttempt = null;
let endlessStreak = 0;
let isSubmitting = false;
let isRevealing = false;
let toastTimer = null;

// ---- Multiplayer State (declared before boot initBoard to avoid TDZ) ----
const mpWordle = {
    mode: '1v1',
    localId: 'local',
    playerIndex: 0,
    playerCount: 2,
    roster: [],
    byId: {},
    coopTurn: 0,
    receivingRemote: false,
    resultShown: false
};

const boardEl = document.getElementById('board');
const toastEl = document.getElementById('toast');
const hudStreakEl = document.getElementById('hud-streak');
const modeDailyBtn = document.getElementById('mode-daily');
const modeEndlessBtn = document.getElementById('mode-endless');
const lengthButtons = [4, 5, 6, 7].map(length => document.getElementById(`length-${length}`));
const hardToggleBtn = document.getElementById('hard-toggle');
const hardLabelEl = document.getElementById('hard-label');
const endlessBanner = document.getElementById('endless-banner');
const endlessStatusEl = document.getElementById('endless-status');
const nextWordBtn = document.getElementById('next-word-btn');
const confettiCanvas = document.getElementById('confetti-canvas');

function readStats() {
    let stats = null;
    try { stats = JSON.parse(localStorage.getItem(getStatsKey())); } catch (e) { /* ignore */ }
    if (!stats || typeof stats !== 'object') {
        stats = { played: 0, wins: 0, currentStreak: 0, maxStreak: 0, dist: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 } };
    }
    if (!stats.dist) {
        stats.dist = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    }
    return stats;
}

function syncStreakHud() {
    if (gameMode === 'daily') {
        const stats = readStats();
        hudStreakEl.textContent = String(stats.currentStreak || 0);
    } else {
        hudStreakEl.textContent = String(endlessStreak);
    }
}

function resetKeyboardUI() {
    document.querySelectorAll('.key').forEach(k => k.removeAttribute('data-state'));
}

function buildBoardGrid() {
    boardEl.innerHTML = '';
    for (let r = 0; r < MAX_ATTEMPTS; r++) {
        const row = document.createElement('div');
        row.className = 'row';
        row.id = `row-${r}`;
        row.style.gridTemplateColumns = `repeat(${WORD_LENGTH}, var(--tile-size))`;
        for (let c = 0; c < WORD_LENGTH; c++) {
            const tile = document.createElement('div');
            tile.className = 'tile';
            tile.id = `tile-${r}-${c}`;
            row.appendChild(tile);
        }
        boardEl.appendChild(row);
    }
}

function initBoard() {
    buildBoardGrid();
    resetKeyboardUI();
    currentAttempt = 0;
    currentGuess = '';
    gameOver = false;
    lastWinAttempt = null;

    if (gameMode === 'daily') {
        targetWord = getDailyWord();
        endlessBanner.classList.remove('visible');
        restoreDailyProgress();
        pruneOldSaves();
    } else {
        pickEndlessWord();
        endlessBanner.classList.add('visible');
        endlessStatusEl.textContent = `Endless Practice · Streak ${endlessStreak}`;
        nextWordBtn.style.display = 'inline-flex';
    }
    syncStreakHud();
}

function pickEndlessWord() {
    const words = TARGET_WORDS_BY_LENGTH[WORD_LENGTH];
    let next = words[Math.floor(Math.random() * words.length)];
    if (words.length > 1 && next === targetWord) {
        next = words[(words.indexOf(next) + 1) % words.length];
    }
    targetWord = next;
    boardStateHistory = [];
    currentAttempt = 0;
    currentGuess = '';
    gameOver = false;
    lastWinAttempt = null;
}

function startNextEndless() {
    if (isRevealing) return;
    buildBoardGrid();
    resetKeyboardUI();
    pickEndlessWord();
    endlessStatusEl.textContent = `Endless Practice · Streak ${endlessStreak}`;
    playSfx('click');
}

function applyKeyState(char, state) {
    const keyBtn = document.querySelector(`.key[data-key="${char}"]`);
    if (!keyBtn) return;
    const prev = keyBtn.getAttribute('data-state');
    if (prev === 'correct') return;
    if (prev === 'present' && state === 'absent') return;
    keyBtn.setAttribute('data-state', state);
}

function restoreDailyProgress() {
    let savedData = null;
    try { savedData = JSON.parse(localStorage.getItem(getDailySaveKey())); } catch (e) { /* ignore */ }
    if (!savedData) return;

    boardStateHistory = savedData.history || [];
    currentAttempt = boardStateHistory.length;
    gameOver = Boolean(savedData.gameOver);
    if (savedData.hardMode) {
        hardMode = true;
        syncHardButton();
    }

    boardStateHistory.forEach((item, r) => {
        const guessArr = item.guess.split('');
        guessArr.forEach((char, c) => {
            const tile = document.getElementById(`tile-${r}-${c}`);
            if (!tile) return;
            tile.textContent = char;
            tile.setAttribute('data-state', item.states[c]);
            applyKeyState(char, item.states[c]);
        });
    });

    if (gameOver) {
        const passed = Boolean(savedData.passed);
        if (passed) lastWinAttempt = boardStateHistory.length;
        showToast(passed ? 'Daily Wordle Complete!' : `Word was: ${targetWord}`);
    }
}

function saveDailyProgress(passed) {
    if (gameMode !== 'daily' || (window.CGMP && CGMP.isActive())) return;
    const data = {
        date: TODAY_DATE_STR,
        length: WORD_LENGTH,
        history: boardStateHistory,
        gameOver: gameOver,
        passed: passed,
        hardMode: hardMode
    };
    try { localStorage.setItem(getDailySaveKey(), JSON.stringify(data)); } catch (e) { /* ignore */ }
}

function updateStats(passed, attemptsUsed) {
    if (gameMode !== 'daily' || (window.CGMP && CGMP.isActive())) return;
    const stats = readStats();
    if (stats.lastPlayedDate === TODAY_DATE_STR) return;
    stats.played++;
    if (passed) {
        stats.wins++;
        const consecutive = !stats.lastWinDate || stats.lastWinDate === YESTERDAY_DATE_STR;
        stats.currentStreak = consecutive ? (stats.currentStreak + 1) : 1;
        stats.maxStreak = Math.max(stats.maxStreak, stats.currentStreak);
        stats.lastWinDate = TODAY_DATE_STR;
        if (attemptsUsed >= 1 && attemptsUsed <= 6) {
            stats.dist[attemptsUsed] = (stats.dist[attemptsUsed] || 0) + 1;
        }
    } else {
        stats.currentStreak = 0;
    }
    stats.lastPlayedDate = TODAY_DATE_STR;

    try {
        localStorage.setItem(getStatsKey(), JSON.stringify(stats));
        if (WORD_LENGTH === 5) localStorage.setItem('wordle_streak', stats.currentStreak);
    } catch (e) { /* ignore */ }
    syncStreakHud();
}

function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2500);
}

function shakeCurrentRow() {
    if (!isMotionEnabled()) return;
    const row = document.getElementById(`row-${currentAttempt}`);
    if (!row) return;
    row.classList.remove('shake');
    void row.offsetWidth;
    row.classList.add('shake');
}

// ---- Confetti (gated on CG.getTheme().motion === 'on') ----
function launchConfetti() {
    if (!isMotionEnabled() || !confettiCanvas) return;
    const ctx = confettiCanvas.getContext('2d');
    if (!ctx) return;
    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;
    const theme = window.CG ? window.CG.getTheme() : { accent: '#2e9e4f' };
    const colors = [theme.accent, '#2e9e4f', '#eab308', '#38bdf8', '#f472b6'];
    const pieces = Array.from({ length: 70 }, () => ({
        x: Math.random() * confettiCanvas.width,
        y: -20 - Math.random() * 120,
        vx: (Math.random() - 0.5) * 4,
        vy: 3 + Math.random() * 4,
        size: 6 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.2,
        color: colors[(Math.random() * colors.length) | 0]
    }));

    let frames = 0;
    function tick() {
        frames++;
        ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
        for (let i = 0; i < pieces.length; i++) {
            const p = pieces[i];
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.08;
            p.rot += p.vr;
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
            ctx.restore();
        }
        if (frames < 110) {
            requestAnimationFrame(tick);
        } else {
            ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
        }
    }
    requestAnimationFrame(tick);
}

// ---- Word List Loading ----
const WORD_LIST_URL = 'https://cdn.jsdelivr.net/gh/tabatkins/wordle-list@main/words';
const WORD_LIST_STORAGE_KEY = 'wordle_wordlist_v1';
const DICTIONARY_API_URL = 'https://api.dictionaryapi.dev/api/v2/entries/en/';
const DICTIONARY_API_CACHE = new Map();
function getWordListStorageKey() {
    return `wordle_wordlist_v1_${WORD_LENGTH}`;
}

function addWordsToCache(text) {
    text.split(/\r?\n/).forEach(w => {
        const word = w.trim().toUpperCase();
        if (word.length === WORD_LENGTH) VALID_GUESSES_CACHE.add(word);
    });
}

function loadCachedWordList() {
    try {
        if (WORD_LENGTH === 5) {
            const cached = localStorage.getItem(getWordListStorageKey()) ||
                localStorage.getItem(WORD_LIST_STORAGE_KEY);
            if (cached) addWordsToCache(cached);
        }
    } catch (e) { /* ignore */ }
}

async function fetchWordList() {
    if (WORD_LENGTH !== 5) return;
    try {
        const res = await fetch(WORD_LIST_URL);
        if (res.ok) {
            const text = await res.text();
            addWordsToCache(text);
            try { localStorage.setItem(getWordListStorageKey(), text); } catch (e) { /* ignore */ }
        }
    } catch (e) { /* offline fallback */ }
}

async function isValidEnglishWord(word) {
    if (VALID_GUESSES_CACHE.has(word)) return true;
    if (WORD_LENGTH === 5) return false;
    if (DICTIONARY_API_CACHE.has(word)) return DICTIONARY_API_CACHE.get(word);

    const response = await fetch(`${DICTIONARY_API_URL}${encodeURIComponent(word.toLowerCase())}`);
    if (response.status === 404) {
        DICTIONARY_API_CACHE.set(word, false);
        return false;
    }
    if (!response.ok) {
        throw new Error(`Dictionary API returned ${response.status}`);
    }

    const entries = await response.json();
    const isValid = Array.isArray(entries) && entries.length > 0;
    DICTIONARY_API_CACHE.set(word, isValid);
    return isValid;
}

// ---- Hard Mode Validation ----
function validateHardMode(guess) {
    if (!hardMode || boardStateHistory.length === 0) return null;
    const prev = boardStateHistory[boardStateHistory.length - 1];
    const mustInclude = [];
    for (let i = 0; i < WORD_LENGTH; i++) {
        if (prev.states[i] === 'correct') {
            if (guess[i] !== prev.guess[i]) {
                return `Hard Mode: Position ${i + 1} must be ${prev.guess[i]}`;
            }
        } else if (prev.states[i] === 'present') {
            mustInclude.push(prev.guess[i]);
        }
    }
    for (const ch of mustInclude) {
        if (!guess.includes(ch)) {
            return `Hard Mode: Guess must contain ${ch}`;
        }
    }
    return null;
}

// ---- Key Input Handling ----
async function handleKey(key) {
    if (gameOver || isSubmitting || isRevealing) return;
    if (statsModal.classList.contains('active') || helpModal.classList.contains('active')) return;
    if (window.CGMP && CGMP.isActive() && !mpWordleCanType()) {
        if (key === 'ENTER') {
            const activeP = mpWordleGetTurnPlayer();
            showToast(mpWordle.mode === 'coop'
                ? `Wait for ${activeP ? activeP.name : 'teammate'}'s guess!`
                : 'Waiting for other players to finish…');
        }
        return;
    }

    if (key === 'ENTER') {
        if (currentGuess.length === WORD_LENGTH) {
            const hardErr = validateHardMode(currentGuess);
            if (hardErr) {
                showToast(hardErr);
                shakeCurrentRow();
                playSfx('wrong');
                return;
            }
            isSubmitting = true;
            let isValid = false;
            try {
                isValid = await isValidEnglishWord(currentGuess);
            } catch (error) {
                showToast('Dictionary lookup failed. Check your connection and try again.');
                shakeCurrentRow();
                playSfx('wrong');
                return;
            } finally {
                isSubmitting = false;
            }
            if (isValid) {
                submitGuess();
            } else {
                showToast('Not in word list');
                shakeCurrentRow();
                playSfx('wrong');
            }
        } else {
            showToast('Not enough letters');
            shakeCurrentRow();
            playSfx('wrong');
        }
    } else if (key === 'BACKSPACE' || key === 'BACK') {
        if (currentGuess.length > 0) {
            currentGuess = currentGuess.slice(0, -1);
            updateRowUI();
            playSfx('move');
        }
    } else if (/^[A-Z]$/.test(key)) {
        if (currentGuess.length < WORD_LENGTH) {
            currentGuess += key;
            updateRowUI();
            playSfx('move');
        }
    }
}

function updateRowUI() {
    for (let c = 0; c < WORD_LENGTH; c++) {
        const tile = document.getElementById(`tile-${currentAttempt}-${c}`);
        if (!tile) continue;
        if (c < currentGuess.length) {
            tile.textContent = currentGuess[c];
            tile.setAttribute('data-state', 'active');
        } else {
            tile.textContent = '';
            tile.removeAttribute('data-state');
        }
    }
}

// ---- Submit & Process Guess ----
function submitGuess(isRemoteGuess = false) {
    const guess = currentGuess;
    const guessArr = guess.split('');
    const targetArr = targetWord.split('');
    const letterStates = Array(WORD_LENGTH).fill('absent');

    guessArr.forEach((char, i) => {
        if (char === targetArr[i]) {
            letterStates[i] = 'correct';
            targetArr[i] = null;
        }
    });

    guessArr.forEach((char, i) => {
        if (letterStates[i] !== 'correct' && targetArr.includes(char)) {
            letterStates[i] = 'present';
            targetArr[targetArr.indexOf(char)] = null;
        }
    });

    const rowIndex = currentAttempt;
    boardStateHistory.push({ guess: guess, states: letterStates });
    currentAttempt++;
    currentGuess = '';
    isRevealing = true;

    const motion = isMotionEnabled();
    const stepDelay = motion ? 180 : 0;

    guessArr.forEach((char, i) => {
        setTimeout(() => {
            const tile = document.getElementById(`tile-${rowIndex}-${i}`);
            if (tile) {
                tile.setAttribute('data-state', letterStates[i]);
                if (motion) {
                    tile.classList.add('flip-reveal');
                    setTimeout(() => tile.classList.remove('flip-reveal'), 480);
                }
            }
            applyKeyState(char, letterStates[i]);
            if (motion || i === 0) playSfx('pop');
        }, i * stepDelay);
    });

    setTimeout(() => {
        isRevealing = false;
        const mpOn = window.CGMP && CGMP.isActive();
        if (mpOn) {
            mpWordleAfterRow(guess, letterStates, rowIndex, guess === targetWord, rowIndex === MAX_ATTEMPTS - 1, isRemoteGuess);
            return;
        }
        if (guess === targetWord) {
            gameOver = true;
            lastWinAttempt = rowIndex + 1;
            if (motion) {
                for (let c = 0; c < WORD_LENGTH; c++) {
                    const tile = document.getElementById(`tile-${rowIndex}-${c}`);
                    if (tile) {
                        setTimeout(() => tile.classList.add('win-bounce'), c * 65);
                    }
                }
                launchConfetti();
            }
            playSfx('win');
            if (gameMode === 'daily') {
                showToast('Genius! Daily Wordle Solved!');
                updateStats(true, rowIndex + 1);
                saveDailyProgress(true);
            } else {
                endlessStreak++;
                endlessStatusEl.textContent = `Solved "${targetWord}"! · Streak ${endlessStreak}`;
                syncStreakHud();
                showToast(`Nice! Solved in ${rowIndex + 1}/6!`);
            }
        } else if (rowIndex === MAX_ATTEMPTS - 1) {
            gameOver = true;
            playSfx('fail');
            showToast(`Game Over! Word was: ${targetWord}`);
            if (gameMode === 'daily') {
                updateStats(false, 0);
                saveDailyProgress(false);
            } else {
                endlessStreak = 0;
                endlessStatusEl.textContent = `Word was ${targetWord} · Streak reset`;
                syncStreakHud();
            }
        } else {
            saveDailyProgress(false);
        }
    }, WORD_LENGTH * stepDelay + 40);
}

// ---- Mode & Hard Mode Controls ----
function setMode(mode) {
    if (gameMode === mode || isRevealing) return;
    gameMode = mode;
    modeDailyBtn.classList.toggle('active', mode === 'daily');
    modeEndlessBtn.classList.toggle('active', mode === 'endless');
    playSfx('click');
    initBoard();
}

function setLength(length) {
    if (WORD_LENGTH === length || isRevealing) return;
    WORD_LENGTH = length;
    lengthButtons.forEach((button, index) => {
        button.classList.toggle('active', index + 4 === length);
    });
    boardStateHistory = [];
    hardMode = false;
    syncHardButton();
    document.getElementById('help-objective').innerHTML =
        `Guess the <strong>${length}-letter word</strong> in <strong>6 attempts</strong> or less.`;
    loadCachedWordList();
    fetchWordList();
    playSfx('click');
    initBoard();
}

function syncHardButton() {
    hardToggleBtn.classList.toggle('active', hardMode);
    hardToggleBtn.setAttribute('aria-pressed', String(hardMode));
    hardLabelEl.textContent = hardMode ? 'Hard: On' : 'Hard: Off';
}

modeDailyBtn.addEventListener('click', () => setMode('daily'));
modeEndlessBtn.addEventListener('click', () => setMode('endless'));
lengthButtons.forEach((button, index) => {
    button.addEventListener('click', () => setLength(index + 4));
});
nextWordBtn.addEventListener('click', startNextEndless);

hardToggleBtn.addEventListener('click', () => {
    if (gameMode === 'daily' && !gameOver && boardStateHistory.length > 0 && !hardMode) {
        showToast('Hard Mode can only be enabled at the start of a round');
        playSfx('hit');
        return;
    }
    hardMode = !hardMode;
    syncHardButton();
    playSfx('click');
    showToast(hardMode ? 'Hard Mode enabled' : 'Hard Mode off');
});

// ---- Input Listeners ----
window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return;
    const k = e.key.toUpperCase();
    if (k === 'ENTER' && gameMode === 'endless' && gameOver && !(window.CGMP && CGMP.isActive()) && !statsModal.classList.contains('active') && !helpModal.classList.contains('active')) {
        startNextEndless();
        return;
    }
    handleKey(k);
});

document.querySelectorAll('.key').forEach(btn => {
    btn.addEventListener('click', () => handleKey(btn.dataset.key));
});

// ---- Stats Modal & Share ----
loadCachedWordList();
fetchWordList();

const statsModal = document.getElementById('stats-modal');
const guessDistEl = document.getElementById('guess-dist');

function renderStatsModal() {
    const stats = readStats();
    const winPct = stats.played > 0 ? Math.round((stats.wins / stats.played) * 100) : 0;
    document.getElementById('stat-played').textContent = stats.played;
    document.getElementById('stat-win-pct').textContent = winPct;
    document.getElementById('stat-streak').textContent = stats.currentStreak;
    document.getElementById('stat-max-streak').textContent = stats.maxStreak;

    const maxCount = Math.max(1, ...[1, 2, 3, 4, 5, 6].map(n => stats.dist[n] || 0));
    guessDistEl.innerHTML = '';
    for (let n = 1; n <= 6; n++) {
        const count = stats.dist[n] || 0;
        const pct = Math.max(8, Math.round((count / maxCount) * 100));
        const row = document.createElement('div');
        row.className = 'dist-row';
        const lbl = document.createElement('span');
        lbl.className = 'dist-label';
        lbl.textContent = String(n);
        const track = document.createElement('div');
        track.className = 'dist-track';
        const bar = document.createElement('div');
        bar.className = 'dist-bar' + (lastWinAttempt === n ? ' highlight' : '');
        bar.style.width = `${pct}%`;
        bar.textContent = String(count);
        track.appendChild(bar);
        row.appendChild(lbl);
        row.appendChild(track);
        guessDistEl.appendChild(row);
    }
}

document.getElementById('stats-btn').addEventListener('click', () => {
    renderStatsModal();
    statsModal.classList.add('active');
    playSfx('open');
});
document.getElementById('stats-close').addEventListener('click', () => {
    statsModal.classList.remove('active');
    playSfx('close');
});
statsModal.addEventListener('click', e => {
    if (e.target === statsModal) statsModal.classList.remove('active');
});

// ---- Help Modal ----
const helpModal = document.getElementById('help-modal');
document.getElementById('help-btn').addEventListener('click', () => {
    helpModal.classList.add('active');
    playSfx('open');
});
document.getElementById('help-close').addEventListener('click', () => {
    helpModal.classList.remove('active');
    playSfx('close');
});
document.getElementById('help-ok').addEventListener('click', () => {
    helpModal.classList.remove('active');
    playSfx('close');
});
helpModal.addEventListener('click', e => {
    if (e.target === helpModal) helpModal.classList.remove('active');
});

function buildShareGrid() {
    return boardStateHistory
        .map(item => item.states
            .map(s => s === 'correct' ? '\u{1F7E9}' : s === 'present' ? '\u{1F7E8}' : '\u2B1B')
            .join(''))
        .join('\n');
}

async function copyShareResult() {
    if (boardStateHistory.length === 0) {
        showToast('Make a guess first!');
        return;
    }
    const label = gameMode === 'daily'
        ? `Daily ${WORD_LENGTH}-Letter Wordle ${TODAY_DATE_STR}`
        : `Wordle ${WORD_LENGTH}-Letter Endless`;
    const scoreStr = gameOver && !boardStateHistory.some(g => g.guess === targetWord)
        ? `X/${MAX_ATTEMPTS}`
        : `${boardStateHistory.length}/${MAX_ATTEMPTS}`;
    const hardMark = hardMode ? '*' : '';
    const text = window.location.href.split(/[?#]/)[0];
    try {
        await navigator.clipboard.writeText(text);
        showToast('Link copied to clipboard!');
        playSfx('score');
    } catch (e) {
        showToast("Couldn't copy link");
    }
}

document.getElementById('share-btn').addEventListener('click', copyShareResult);
document.getElementById('modal-share-btn').addEventListener('click', copyShareResult);

// ---- Wallpaper & Particle Interactions ----
let particlesActive = true;
try { particlesActive = localStorage.getItem('wordle_wallpaper') !== 'false'; } catch (e) { /* ignore */ }
const btnWallpaper = document.getElementById('btn-wallpaper');
const particles = document.querySelectorAll('.particle');

function syncWallpaperButton() {
    if (!btnWallpaper) return;
    btnWallpaper.classList.toggle('active', particlesActive);
    btnWallpaper.title = particlesActive ? 'Hide floating tiles' : 'Show floating tiles';
    const icon = btnWallpaper.querySelector('i');
    if (icon) icon.className = particlesActive ? 'fa-solid fa-image' : 'fa-regular fa-image';
}
syncWallpaperButton();

if (!particlesActive) {
    particles.forEach(p => p.style.display = 'none');
}

if (btnWallpaper) {
    btnWallpaper.addEventListener('click', () => {
        particlesActive = !particlesActive;
        try { localStorage.setItem('wordle_wallpaper', particlesActive); } catch (e) { /* ignore */ }
        syncWallpaperButton();
        playSfx('click');

        if (!particlesActive) {
            if (!isMotionEnabled()) {
                particles.forEach(p => p.style.display = 'none');
                return;
            }
            particles.forEach(p => {
                const rect = p.getBoundingClientRect();
                p.dataset.origStyle = p.style.cssText;
                p.style.left = rect.left + 'px';
                p.style.top = rect.top + 'px';
                p.style.bottom = 'auto';
                p.classList.add('popping');
                setTimeout(() => {
                    if (!particlesActive) p.style.display = 'none';
                }, 400);
            });
        } else {
            particles.forEach(p => {
                if (p.dataset.origStyle) p.style.cssText = p.dataset.origStyle;
                p.style.display = 'block';
                p.classList.remove('popping');
                p.style.animationName = 'none';
                void p.offsetHeight;
                p.style.animationName = '';
            });
        }
    });
}

document.addEventListener('click', function (e) {
    if (e.target.classList.contains('particle') && particlesActive && isMotionEnabled()) {
        const p = e.target;
        const rect = p.getBoundingClientRect();
        const originalCssText = p.style.cssText;
        p.style.left = rect.left + 'px';
        p.style.top = rect.top + 'px';
        p.style.bottom = 'auto';
        p.classList.add('popping');
        playSfx('pop');
        setTimeout(() => {
            if (particlesActive) {
                p.classList.remove('popping');
                p.style.cssText = originalCssText;
                p.style.animationName = 'none';
                void p.offsetHeight;
                p.style.animationName = '';
            }
        }, 400);
    }
});

initBoard();

// ---- Multiplayer Adapter (2–4P Color-Grid Race + 2–4P Co-op Shared Board) ----
function mpWordleGetRoster(ctx) {
    if (ctx && Array.isArray(ctx.players) && ctx.players.length) {
        return ctx.players.map((p, i) => ({
            id: p.id || (p.isHost ? 'host' : `p-${i}`),
            name: p.name || `Player ${i + 1}`,
            index: typeof p.index === 'number' ? p.index : i
        }));
    }
    const pl = window.CGMP && typeof CGMP.getPlayers === 'function' ? CGMP.getPlayers() : null;
    if (pl && Array.isArray(pl.all) && pl.all.length) {
        return pl.all.map((p, i) => ({
            id: p.id || (p.isHost ? 'host' : `p-${i}`),
            name: p.name || `Player ${i + 1}`,
            index: typeof p.index === 'number' ? p.index : i
        }));
    }
    const out = [];
    if (pl && pl.local) out.push({ id: (ctx && ctx.localId) || 'local', name: pl.local.name || 'You', index: (ctx && typeof ctx.playerIndex === 'number') ? ctx.playerIndex : 0 });
    if (pl && pl.peer) out.push({ id: 'peer', name: pl.peer.name || 'Rival', index: (ctx && ctx.isHost) ? 1 : 0 });
    return out.sort((a, b) => a.index - b.index);
}

function mpWordleEnsurePlayer(id, name) {
    if (!mpWordle.byId[id]) {
        mpWordle.byId[id] = { id, name: name || 'Player', done: false, solved: false, attempts: 0, rows: [], left: false };
    } else if (name) {
        mpWordle.byId[id].name = name;
    }
    return mpWordle.byId[id];
}

function mpWordleGetTurnPlayer() {
    if (!mpWordle.roster.length) return null;
    const idx = mpWordle.coopTurn % Math.max(1, mpWordle.playerCount);
    return mpWordle.roster.find(p => p.index === idx) || mpWordle.roster[idx % mpWordle.roster.length];
}

function mpWordleCanType() {
    if (!window.CGMP || !CGMP.isActive()) return true;
    if (mpWordle.resultShown) return false;
    const me = mpWordle.byId[mpWordle.localId];
    if (mpWordle.mode === '1v1') return !me || !me.done;
    return mpWordle.playerIndex === (mpWordle.coopTurn % Math.max(1, mpWordle.playerCount));
}

function mpBuildMiniRowsHtml(rows) {
    if (!rows || !rows.length) return '';
    return '<div class="cgmp-mini-rows">' + rows.map(r =>
        '<div class="cgmp-mini-row">' + (Array.isArray(r) ? r : []).map(c => {
            const safe = c === 'g' || c === 'y' || c === 'x' ? c : 'x';
            return `<span class="cgmp-mini-cell ${safe}"></span>`;
        }).join('') + '</div>'
    ).join('') + '</div>';
}

function mpWordleSortedRace() {
    return mpWordle.roster
        .map(p => mpWordleEnsurePlayer(p.id, p.name))
        .sort((a, b) => {
            if (a.left !== b.left) return a.left ? 1 : -1;
            if (a.solved !== b.solved) return a.solved ? -1 : 1;
            if (a.solved && b.solved && a.attempts !== b.attempts) return a.attempts - b.attempts;
            if (a.done !== b.done) return a.done ? 1 : -1;
            return b.rows.length - a.rows.length;
        });
}

function mpWordleRefreshHud() {
    if (!window.CGMP || !CGMP.isActive()) return;
    const me = mpWordleEnsurePlayer(mpWordle.localId);
    if (mpWordle.mode === '1v1') {
        if (mpWordle.playerCount <= 2) {
            const rivalMeta = mpWordle.roster.find(p => p.id !== mpWordle.localId);
            const rival = rivalMeta ? mpWordleEnsurePlayer(rivalMeta.id, rivalMeta.name) : null;
            CGMP.setHud({
                localLabel: me.name,
                localValue: me.done ? (me.solved ? `${me.attempts}/6 ✓` : 'X/6') : `${boardStateHistory.length}/6`,
                peerLabel: rival ? rival.name : 'Rival',
                peerValue: rival ? (rival.done ? (rival.solved ? `${rival.attempts}/6 ✓` : 'X/6') : `${rival.rows.length}/6`) : '0/6',
                status: me.done && rival && !rival.done && !rival.left ? `Waiting for ${rival.name}…` : `${WORD_LENGTH}-letter race`,
                extraHtml: rival ? mpBuildMiniRowsHtml(rival.rows) : ''
            });
        } else if (typeof CGMP.setStandings === 'function') {
            const entries = mpWordleSortedRace();
            const rows = entries.map(p => {
                const count = p.id === mpWordle.localId ? boardStateHistory.length : p.rows.length;
                return {
                    id: p.id,
                    name: p.name,
                    value: p.left ? 'Left' : (p.done ? (p.solved ? `${p.attempts}/6 ✓` : 'X/6') : `${count}/6`),
                    active: p.id === mpWordle.localId && !p.done,
                    dead: p.left || (p.done && !p.solved)
                };
            });
            const pending = entries.filter(p => !p.left && !p.done).length;
            CGMP.setStandings(rows, me.done && pending > 0 ? `Waiting for ${pending} player(s)…` : `${WORD_LENGTH}-letter race · ${mpWordle.playerCount}P`);
        }
    } else {
        const myTurn = mpWordleCanType();
        const activeP = mpWordleGetTurnPlayer();
        const activeName = activeP ? activeP.name : 'Partner';
        if (mpWordle.playerCount > 2 && typeof CGMP.setStandings === 'function') {
            const rows = mpWordle.roster.map(p => ({
                id: p.id,
                name: p.name,
                value: activeP && p.id === activeP.id ? 'GUESSING' : 'Wait',
                active: Boolean(activeP && p.id === activeP.id)
            }));
            CGMP.setStandings(rows, `${myTurn ? 'Your turn!' : activeName + "'s turn"} · ${boardStateHistory.length}/${MAX_ATTEMPTS}`);
        } else {
            CGMP.setHud({
                localLabel: 'Guesses',
                localValue: `${boardStateHistory.length}/${MAX_ATTEMPTS}`,
                peerLabel: 'Turn',
                peerValue: myTurn ? 'Yours' : activeName,
                status: myTurn ? 'Your turn to guess!' : `Waiting for ${activeName}…`,
                turn: myTurn ? 'local' : 'peer'
            });
        }
    }
}

function mpWordleCheckRaceEnd() {
    if (mpWordle.mode !== '1v1' || mpWordle.resultShown) return;
    const active = mpWordle.roster.map(p => mpWordleEnsurePlayer(p.id, p.name)).filter(p => !p.left);
    if (!active.length || active.some(p => !p.done)) return;
    mpWordle.resultShown = true;

    const ranked = mpWordleSortedRace();
    const solvers = active.filter(p => p.solved);
    let outcome = 'draw';
    let title = active.length === 2 ? 'Both Stumped!' : 'Everyone Stumped!';
    if (solvers.length > 0) {
        const best = Math.min(...solvers.map(p => p.attempts));
        const winners = solvers.filter(p => p.attempts === best);
        const iWon = winners.some(p => p.id === mpWordle.localId);
        if (iWon && winners.length === 1) { outcome = 'win'; title = 'You Won the Word Race!'; }
        else if (iWon) { outcome = 'draw'; title = `Tied for 1st (${best}/6)!`; }
        else { outcome = 'loss'; title = winners.length === 1 ? `${winners[0].name} Won!` : `${winners.map(w => w.name).join(' & ')} Tied!`; }
    }
    CGMP.showResult({
        outcome,
        title,
        subtitle: `Secret word was ${targetWord}`,
        stats: ranked.map(p => ({
            label: p.name + (p.id === mpWordle.localId ? ' (You)' : ''),
            value: p.left ? 'Left' : (p.solved ? `${p.attempts}/6 ✓` : 'X/6')
        }))
    });
}

function mpWordleAfterRow(guess, letterStates, rowIndex, solved, outOfTries, isRemoteGuess = false) {
    const codes = letterStates.map(s => s === 'correct' ? 'g' : s === 'present' ? 'y' : 'x');
    if (mpWordle.mode === '1v1') {
        const me = mpWordleEnsurePlayer(mpWordle.localId);
        me.rows.push(codes);
        CGMP.send('row', { codes, solved, outOfTries, attempts: rowIndex + 1 });
        if (solved || outOfTries) {
            gameOver = true;
            me.done = true;
            me.solved = solved;
            me.attempts = rowIndex + 1;
            if (solved) { launchConfetti(); playSfx('win'); showToast(`Solved in ${rowIndex + 1}/6!`); }
            else { playSfx('fail'); showToast(`Word was ${targetWord}`); }
            mpWordleRefreshHud();
            mpWordleCheckRaceEnd();
        } else {
            mpWordleRefreshHud();
        }
    } else {
        if (!isRemoteGuess && !mpWordle.receivingRemote) {
            CGMP.send('coop_guess', { guess });
        }
        mpWordle.coopTurn++;
        if (solved) {
            gameOver = true;
            mpWordle.resultShown = true;
            launchConfetti();
            playSfx('win');
            CGMP.showResult({
                outcome: 'coop-win',
                title: 'Team Solved It!',
                subtitle: `Word was ${targetWord}`,
                stats: [{ label: 'Team Guesses', value: `${rowIndex + 1}/${MAX_ATTEMPTS}` }]
            });
        } else if (outOfTries) {
            gameOver = true;
            mpWordle.resultShown = true;
            playSfx('fail');
            CGMP.showResult({
                outcome: 'coop-loss',
                title: 'Out of Guesses!',
                subtitle: `Secret word was ${targetWord}`,
                stats: [{ label: 'Guesses', value: `${MAX_ATTEMPTS}/${MAX_ATTEMPTS}` }]
            });
        } else {
            mpWordleRefreshHud();
        }
    }
}

if (window.CGMP) {
    CGMP.register({
        id: 'wordle',
        name: 'Wordle',
        href: 'wordGames/wordle.html',
        maxPlayers: 4,
        modes: [
            { id: '1v1', label: '2–4P Word Race', desc: 'Same secret word — fewest guesses wins with live standings' },
            { id: 'coop', label: '2–4P Co-op Board', desc: 'Share one 6-row board and rotate guesses together' }
        ],
        options: [
            { id: 'len', label: 'Letters', choices: [
                { value: '5', label: '5 Letters' },
                { value: '4', label: '4 Letters' },
                { value: '6', label: '6 Letters' }
            ], default: '5' },
            { id: 'hard', label: 'Hard Mode', choices: [
                { value: '0', label: 'Off' },
                { value: '1', label: 'On' }
            ], default: '0' }
        ],
        onStart(ctx) {
            const len = parseInt(ctx.options.len || '5', 10) || 5;
            WORD_LENGTH = len;
            lengthButtons.forEach((b, idx) => b.classList.toggle('active', idx + 4 === len));
            hardMode = ctx.options.hard === '1';
            syncHardButton();
            gameMode = 'endless';
            modeDailyBtn.classList.remove('active');
            modeEndlessBtn.classList.add('active');
            loadCachedWordList();
            fetchWordList();

            const pool = TARGET_WORDS_BY_LENGTH[WORD_LENGTH] || TARGET_WORDS_BY_LENGTH[5];
            targetWord = ctx.rng.pick(pool);
            mpWordle.mode = ctx.mode;
            mpWordle.roster = mpWordleGetRoster(ctx);
            mpWordle.localId = ctx.localId || (ctx.isHost ? 'host' : 'local');
            mpWordle.playerIndex = typeof ctx.playerIndex === 'number' ? ctx.playerIndex : (ctx.isHost ? 0 : 1);
            mpWordle.playerCount = ctx.playerCount || mpWordle.roster.length || 2;
            mpWordle.byId = {};
            mpWordle.roster.forEach(p => mpWordleEnsurePlayer(p.id, p.name));
            mpWordleEnsurePlayer(mpWordle.localId, ctx.localPlayer ? ctx.localPlayer.name : 'You');
            mpWordle.coopTurn = 0;
            mpWordle.receivingRemote = false;
            mpWordle.resultShown = false;

            currentAttempt = 0;
            currentGuess = '';
            gameOver = false;
            isSubmitting = false;
            isRevealing = false;
            boardStateHistory = [];
            buildBoardGrid();
            resetKeyboardUI();
            endlessBanner.classList.remove('visible');
            mpWordleRefreshHud();
            const firstP = mpWordleGetTurnPlayer();
            showToast(ctx.mode === 'coop'
                ? (mpWordleCanType() ? 'Co-op started — you guess first!' : `Co-op started — ${firstP ? firstP.name : 'Host'} guesses first!`)
                : `${mpWordle.playerCount}P Wordle Race started!`);
        },
        onMessage(type, payload, ctx, fromPeerId) {
            if (type === 'row' && payload) {
                const sid = fromPeerId || 'peer';
                const p = mpWordleEnsurePlayer(sid);
                if (Array.isArray(payload.codes)) p.rows.push(payload.codes);
                if (payload.solved || payload.outOfTries) {
                    p.done = true;
                    p.solved = Boolean(payload.solved);
                    p.attempts = payload.attempts || p.rows.length;
                }
                mpWordleRefreshHud();
                mpWordleCheckRaceEnd();
            } else if (type === 'coop_guess' && payload && payload.guess && !gameOver) {
                currentGuess = String(payload.guess).toUpperCase();
                updateRowUI();
                submitGuess(true);
            }
        },
        onPeerLeave(ctx) {
            const nextRoster = mpWordleGetRoster(ctx);
            const stillHere = new Set(nextRoster.map(p => p.id));
            Object.keys(mpWordle.byId).forEach(id => {
                if (!stillHere.has(id)) {
                    mpWordle.byId[id].left = true;
                    mpWordle.byId[id].done = true;
                }
            });
            mpWordle.roster = nextRoster;
            mpWordle.playerCount = (ctx && ctx.playerCount) || nextRoster.length || 1;
            if (ctx && typeof ctx.playerIndex === 'number') mpWordle.playerIndex = ctx.playerIndex;
            mpWordleRefreshHud();
            mpWordleCheckRaceEnd();
        },
        onExit() {
            gameMode = 'daily';
            modeDailyBtn.classList.add('active');
            modeEndlessBtn.classList.remove('active');
            initBoard();
        }
    });
}
