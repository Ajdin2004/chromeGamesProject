// Songless lyrics proxy.
// Primary: LRCLIB (free, no key, returns plainLyrics + syncedLyrics)
// Fallback: lyrics.ovh (free, no key, plain lyrics only)
// Usage: /api/lyrics?artist=Coldplay&title=Yellow
//
// Lyrics are cached in-memory (bounded Map) so repeated lookups for the
// same song never hit upstream rate limits, while misses use a short TTL
// and transient network outages are not cached.

const LRC_BASE = 'https://lrclib.net/api/get';
const OVH_CORE = 'https://api.lyrics.ovh/v1';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

/** Bounded in-memory cache: key -> { payload, expiresAt } */
const cache = new Map();
const MAX_CACHE_ENTRIES = 500;
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6h for confirmed hits
const MISS_TTL_MS = 5 * 60 * 1000;       // 5m for confirmed misses

function json(status, payload, cacheControl = 'no-store') {
  return {
    statusCode: status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json',
      'Cache-Control': cacheControl
    },
    body: JSON.stringify(payload)
  };
}

function cacheGet(key) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (hit.expiresAt < Date.now()) {
    cache.delete(key);
    return null;
  }
  return hit.payload;
}

function cacheSet(key, payload, ttlMs) {
  if (cache.size >= MAX_CACHE_ENTRIES && !cache.has(key)) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) cache.delete(oldestKey);
  }
  cache.set(key, { payload, expiresAt: Date.now() + ttlMs });
}

async function safeFetch(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    const text = await res.text();
    let data = null;
    try { data = JSON.parse(text); } catch (e) { data = null; }
    return { ok: res.ok, status: res.status, data };
  } catch (err) {
    return { ok: false, status: 0, data: null, error: err };
  } finally {
    clearTimeout(timer);
  }
}

/** Query LRCLIB's /api/get returning synced (and plain) lyrics if present. */
async function fromLrclib(artist, title) {
  const url = `${LRC_BASE}?artist_name=${encodeURIComponent(artist)}&track_name=${encodeURIComponent(title)}`;
  const { ok, status, data } = await safeFetch(url);
  if (!ok || !data || !data.plainLyrics) {
    return { found: false, status, source: 'lrclib' };
  }
  return {
    found: true,
    status,
    source: 'lrclib',
    plainLyrics: data.plainLyrics,
    syncedLyrics: data.syncedLyrics || null,
    instrumental: !!data.instrumental
  };
}

/** Query lyrics.ovh (plain text fallback). */
async function fromLyricsOvh(artist, title) {
  const url = `${OVH_CORE}/${encodeURIComponent(artist)}/${encodeURIComponent(title)}`;
  const { ok, status, data } = await safeFetch(url);
  if (!ok || !data || !data.lyrics) {
    return { found: false, status, source: 'lyrics.ovh' };
  }
  return {
    found: true,
    status,
    source: 'lyrics.ovh',
    plainLyrics: data.lyrics,
    syncedLyrics: null,
    instrumental: false
  };
}

exports.handler = async function (event) {
  if (event && event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: CORS_HEADERS, body: '' };
  }

  const params = (event && event.queryStringParameters) || {};
  const artist = String(params.artist || '').trim();
  const title = String(params.title || '').trim();

  if (!artist || !title) {
    return json(400, { error: 'Query parameters "artist" and "title" are required.' }, 'no-store');
  }

  // Cache keyed on normalized artist+title so case/spacing differences don't explode the map.
  const key = `${artist.toUpperCase()}|${title.toUpperCase()}`;
  const cached = cacheGet(key);
  if (cached) {
    return json(200, cached, cached.found ? 'public, max-age=7200' : 'public, max-age=300');
  }

  const lrc = await fromLrclib(artist, title);
  let result = lrc;
  let ovh = null;
  if (!result.found) {
    ovh = await fromLyricsOvh(artist, title);
    result = ovh;
  }

  if (!result.found) {
    const miss = { found: false, plainLyrics: null, syncedLyrics: null, source: 'none' };
    // Only cache confirmed misses (at least one upstream responded cleanly); never cache transient network outages
    if (lrc.status > 0 || (ovh && ovh.status > 0)) {
      cacheSet(key, miss, MISS_TTL_MS);
      return json(200, miss, 'public, max-age=300');
    }
    return json(200, miss, 'no-store');
  }

  const payload = {
    found: true,
    source: result.source,
    plainLyrics: result.plainLyrics,
    syncedLyrics: result.syncedLyrics,
    instrumental: result.instrumental
  };
  cacheSet(key, payload, CACHE_TTL_MS);
  return json(200, payload, 'public, max-age=7200');
};
