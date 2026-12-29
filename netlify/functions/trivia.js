/* ============================================================
   Trivia Orbs — Netlify Function (Open Trivia DB proxy)
   ------------------------------------------------------------
   GET /api/trivia?mode=daily
     -> 10 sanitized daily questions (answers stripped, key sent
        base64-obfuscated as a casual-cheat deterrent; real
        anti-cheat would need the future DB layer).
   GET /api/trivia?mode=endless&amount=&category=&difficulty=
     -> standard OpenTDB-style questions (fully decoded).

   Notes:
   - Uses encode=base64 upstream and decodes server-side, so the
     client never deals with HTML entities.
   - Responses cached in module scope (bounded Map keyed by local
     date within ±2 days of UTC today) to stay well inside
     OpenTDB's 1-request-per-5s limit across all timezones.
   ============================================================ */

var OPENTDB_URL = 'https://opentdb.com/api.php';
var DAILY_COUNT = 10;
var DAILY_POOL = 14;
var MAX_DAILY_CACHE_DATES = 4;

var CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

var dailyCache = new Map();

function isValidDateKey(s) {
  if (typeof s !== 'string' || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(s)) return false;
  var parsed = Date.parse(s + 'T00:00:00Z');
  if (!Number.isFinite(parsed)) return false;
  // Clamp accepted local dates to within ±2 days of UTC today to prevent cache-bypass spam
  var diffDays = Math.abs(parsed - Date.now()) / 86400000;
  return diffDays <= 2.5;
}

function json(status, body) {
  return {
    statusCode: status,
    headers: Object.assign({}, CORS_HEADERS, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store'
    }),
    body: JSON.stringify(body)
  };
}

function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

function utcToday() {
  return new Date().toISOString().slice(0, 10);
}

function hashSeed(str) {
  var h = 0x811c9dc5;
  for (var i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = (h + (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24)) >>> 0;
  }
  return h >>> 0;
}

function mulberry32(seed) {
  var a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleSeeded(arr, rng) {
  var out = arr.slice();
  for (var i = out.length - 1; i > 0; i--) {
    var j = Math.floor(rng() * (i + 1));
    var tmp = out[i]; out[i] = out[j]; out[j] = tmp;
  }
  return out;
}

function decodeB64(s) {
  if (s === null || s === undefined) return '';
  return Buffer.from(String(s), 'base64').toString('utf8');
}

/** Fetch from OpenTDB; retries once after 5s on rate-limit (code 5).
 *  All calls are serialized through a queue with >=5.2s spacing so
 *  concurrent requests never trip OpenTDB's per-IP rate limit. */
var upstreamQueue = Promise.resolve();
var lastUpstreamAt = 0;

function callOpentdb(params) {
  var run = async function () {
    var qs = new URLSearchParams(Object.assign({ type: 'multiple', encode: 'base64' }, params));
    var wait = lastUpstreamAt + 5200 - Date.now();
    if (wait > 0) await sleep(wait);

    var data = await attempt(qs);
    lastUpstreamAt = Date.now();
    if (data && data.response_code === 5) {
      await sleep(5200);
      data = await attempt(qs);
      lastUpstreamAt = Date.now();
    }
    if (!data || data.response_code !== 0 || !Array.isArray(data.results) || !data.results.length) {
      throw new Error('OpenTDB unavailable (response_code ' + (data ? data.response_code : 'n/a') + ')');
    }
    return data.results.map(decodeQuestion);
  };
  var p = upstreamQueue.then(run, run);
  upstreamQueue = p.catch(function () {});
  return p;
}

async function attempt(qs) {
  var controller = new AbortController();
  var timer = setTimeout(function () { controller.abort(); }, 7000);
  try {
    var res = await fetch(OPENTDB_URL + '?' + qs.toString(), { signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function decodeQuestion(q) {
  var incorrect = Array.isArray(q && q.incorrect_answers) ? q.incorrect_answers : [];
  return {
    category: decodeB64(q && q.category),
    type: q && q.type ? String(q.type) : 'multiple',
    difficulty: (q && q.difficulty) ? decodeB64(q.difficulty) : 'medium',
    question: decodeB64(q && q.question),
    correct_answer: decodeB64(q && q.correct_answer),
    incorrect_answers: incorrect.map(decodeB64)
  };
}

/** Daily set keyed by the player's LOCAL date (sent by the client) so the
 *  puzzle rotates at local midnight; falls back to UTC day if not supplied. */
async function getDailySet(requestedDate) {
  var date = isValidDateKey(requestedDate) ? requestedDate : utcToday();
  if (dailyCache.has(date)) return dailyCache.get(date);

  var pool = await callOpentdb({ amount: String(DAILY_POOL) });
  if (pool.length < DAILY_COUNT) throw new Error('Not enough questions returned');

  var rng = mulberry32(hashSeed('triviaorbs-' + date));
  var picks = shuffleSeeded(pool.map(function (_, i) { return i; }), rng).slice(0, DAILY_COUNT);

  var payload = {
    date: date,
    questions: picks.map(function (idx, i) {
      var q = pool[idx];
      return {
        category: q.category,
        difficulty: q.difficulty,
        question: q.question,
        options: shuffleSeeded([q.correct_answer].concat(q.incorrect_answers), mulberry32(hashSeed(date + ':' + i))),
        // Obfuscated (NOT secure) so the raw answer isn't sitting in DevTools.
        answer_key: Buffer.from(q.correct_answer, 'utf8').toString('base64')
      };
    })
  };
  if (dailyCache.size >= MAX_DAILY_CACHE_DATES) {
    var oldestKey = dailyCache.keys().next().value;
    if (oldestKey !== undefined) dailyCache.delete(oldestKey);
  }
  dailyCache.set(date, payload);
  return payload;
}

exports.handler = async function (event) {
  if (event && event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: CORS_HEADERS, body: '' };
  }

  var params = (event && event.queryStringParameters) || {};
  try {
    if ((params.mode || 'endless') === 'daily') {
      return json(200, await getDailySet(params.date));
    }
    // Endless / practice passthrough
    var amount = parseInt(params.amount, 10);
    if (!amount || amount < 1) amount = 10;
    if (amount > 30) amount = 30;
    var q = { amount: String(amount) };
    var cat = parseInt(params.category, 10);
    if (Number.isFinite(cat) && cat > 0) q.category = String(cat);
    if (params.difficulty && ['easy', 'medium', 'hard'].indexOf(params.difficulty) !== -1) q.difficulty = params.difficulty;
    var results = await callOpentdb(q);
    return json(200, { response_code: 0, results: results });
  } catch (err) {
    return json(502, { error: (err && err.message) || 'Failed to fetch trivia questions.' });
  }
};
