// RAWG Games dataset proxy.
// Fetches popular, recognizable video games with rich metadata & imagery from RAWG API.
// Cached in-memory to keep responses fast and stay well within RAWG rate limits.
// Usage: /.netlify/functions/rawg-games?pages=4

const CORS_HEADERS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
};

const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour
let cachedPayload = null;
let cachedAt = 0;

function respond(statusCode, payload) {
    return {
        statusCode,
        headers: {
            ...CORS_HEADERS,
            'Content-Type': 'application/json',
            'Cache-Control': statusCode === 200 ? 'public, max-age=3600' : 'no-store'
        },
        body: JSON.stringify(payload)
    };
}

async function fetchJsonWithTimeout(targetUrl, timeoutMs = 8000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(targetUrl, { signal: controller.signal });
        if (!res.ok) return null;
        return await res.json();
    } catch (_) {
        return null;
    } finally {
        clearTimeout(timer);
    }
}

function normalizeRawgGame(g) {
    if (!g || !g.name || !g.background_image) return null;
    const year = g.released ? parseInt(String(g.released).slice(0, 4), 10) : null;
    const genres = Array.isArray(g.genres) ? g.genres.map(x => x && x.name).filter(Boolean) : [];
    const platforms = Array.isArray(g.parent_platforms)
        ? g.parent_platforms.map(x => x && x.platform && x.platform.name).filter(Boolean)
        : [];
    const screenshots = Array.isArray(g.short_screenshots)
        ? g.short_screenshots.map(s => s && s.image).filter(Boolean).slice(0, 5)
        : [];

    return {
        rawgId: g.id,
        title: g.name,
        year: Number.isFinite(year) ? year : null,
        released: g.released || '',
        metacritic: Number.isFinite(g.metacritic) ? g.metacritic : null,
        rating: Number.isFinite(g.rating) ? Math.round(g.rating * 100) / 100 : null,
        added: Number.isFinite(g.added) ? g.added : 0,
        genres,
        platforms,
        esrb: g.esrb_rating && g.esrb_rating.name ? g.esrb_rating.name : '',
        backgroundImage: g.background_image,
        screenshots
    };
}

exports.handler = async (event) => {
    if (event && event.httpMethod === 'OPTIONS') {
        return { statusCode: 204, headers: CORS_HEADERS, body: '' };
    }

    const apiKey = process.env.RAWG_API_KEY;
    if (!apiKey) {
        return respond(503, { error: 'RAWG_API_KEY is not configured', games: [] });
    }

    const params = (event && event.queryStringParameters) || {};
    const requestedPages = Math.min(5, Math.max(1, parseInt(params.pages, 10) || 4));

    if (cachedPayload && (Date.now() - cachedAt) < CACHE_TTL_MS && cachedPayload.pages >= requestedPages) {
        return respond(200, {
            source: 'rawg-cache',
            count: cachedPayload.games.length,
            games: cachedPayload.games
        });
    }

    const pageNumbers = Array.from({ length: requestedPages }, (_, i) => i + 1);
    const pageResults = await Promise.all(pageNumbers.map(page => {
        const url = `https://api.rawg.io/api/games?key=${encodeURIComponent(apiKey)}&ordering=-added&page_size=40&page=${page}`;
        return fetchJsonWithTimeout(url);
    }));

    const seen = new Set();
    const games = [];
    for (const data of pageResults) {
        if (!data || !Array.isArray(data.results)) continue;
        for (const item of data.results) {
            const normalized = normalizeRawgGame(item);
            if (!normalized) continue;
            const key = normalized.title.toLowerCase();
            if (seen.has(key)) continue;
            seen.add(key);
            games.push(normalized);
        }
    }

    if (!games.length) {
        return respond(502, { error: 'Failed to load games from RAWG API', games: [] });
    }

    cachedPayload = { pages: requestedPages, games };
    cachedAt = Date.now();

    return respond(200, {
        source: 'rawg',
        count: games.length,
        games
    });
};
