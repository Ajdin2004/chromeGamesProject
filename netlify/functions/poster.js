// Game poster lookup.
// Tier 1: RAWG API (requires RAWG_API_KEY env var on Netlify)
// Tier 2: Wikipedia API (pilicense=any&redirects=1, then video game search)
// Tier 3: Steam Store Search API (free, no key required)
// Usage: /.netlify/functions/poster?title=Minecraft

const JSON_HEADERS = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*'
};

const WIKI_HEADERS = {
    'User-Agent': 'ChromiumGames/1.0 (https://github.com/chromium-games)'
};

function respond(statusCode, payload) {
    return {
        statusCode,
        headers: JSON_HEADERS,
        body: JSON.stringify(payload)
    };
}

async function fetchJsonWithTimeout(targetUrl, options = {}, timeoutMs = 6000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(targetUrl, { ...options, signal: controller.signal });
        if (!res.ok) return null;
        return await res.json();
    } catch (err) {
        return null;
    } finally {
        clearTimeout(timer);
    }
}

async function urlExists(targetUrl, timeoutMs = 3500) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(targetUrl, { method: 'HEAD', signal: controller.signal });
        return res.ok;
    } catch (err) {
        return false;
    } finally {
        clearTimeout(timer);
    }
}

function extractFirstWikiThumbnail(data) {
    const pages = data && data.query && data.query.pages ? Object.values(data.query.pages) : [];
    pages.sort((a, b) => (a.index ?? 999) - (b.index ?? 999));
    for (const page of pages) {
        if (page && page.thumbnail && page.thumbnail.source) {
            return page.thumbnail.source;
        }
    }
    return null;
}

exports.handler = async (event) => {
    const params = (event && event.queryStringParameters) || {};
    const title = (params.title || '').trim();

    if (!title) {
        return respond(400, { error: 'Title parameter is required' });
    }

    // --- Tier 1: RAWG API (requires API key) ---
    const apiKey = process.env.RAWG_API_KEY;
    if (apiKey) {
        const rawgUrl = `https://api.rawg.io/api/games?key=${encodeURIComponent(apiKey)}&search=${encodeURIComponent(title)}&page_size=1`;
        const data = await fetchJsonWithTimeout(rawgUrl);
        if (data && data.results && data.results.length > 0 && data.results[0].background_image) {
            return respond(200, { posterUrl: data.results[0].background_image, source: 'rawg' });
        }
    }

    // --- Tier 2a: Wikipedia exact/redirect pageimages (pilicense=any) ---
    const wikiExactUrl = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(title)}&prop=pageimages&pilicense=any&redirects=1&format=json&pithumbsize=600&origin=*`;
    const wikiExactData = await fetchJsonWithTimeout(wikiExactUrl, { headers: WIKI_HEADERS });
    const exactThumb = extractFirstWikiThumbnail(wikiExactData);
    if (exactThumb) {
        return respond(200, { posterUrl: exactThumb, source: 'wikipedia-exact' });
    }

    // --- Tier 2b: Wikipedia search ("<title> video game") ---
    const wikiSearchUrl = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(title + ' video game')}&gsrlimit=3&prop=pageimages&pilicense=any&format=json&pithumbsize=600&origin=*`;
    const wikiSearchData = await fetchJsonWithTimeout(wikiSearchUrl, { headers: WIKI_HEADERS });
    const searchThumb = extractFirstWikiThumbnail(wikiSearchData);
    if (searchThumb) {
        return respond(200, { posterUrl: searchThumb, source: 'wikipedia-search' });
    }

    // --- Tier 3: Steam Store Search API ---
    const steamUrl = `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(title)}&cc=US&l=en`;
    const steamData = await fetchJsonWithTimeout(steamUrl);
    const items = steamData && Array.isArray(steamData.items) ? steamData.items : [];
    if (items.length > 0) {
        const normalizedTarget = title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
        const bestItem = items.find(it =>
            it && it.name && it.name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() === normalizedTarget
        ) || items[0];

        if (bestItem && bestItem.id) {
            const libraryCover = `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${bestItem.id}/library_600x900_2x.jpg`;
            if (await urlExists(libraryCover)) {
                return respond(200, { posterUrl: libraryCover, source: 'steam-library' });
            }
            const headerCover = `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${bestItem.id}/header.jpg`;
            if (await urlExists(headerCover)) {
                return respond(200, { posterUrl: headerCover, source: 'steam-header' });
            }
        }
        if (bestItem && bestItem.tiny_image) {
            return respond(200, { posterUrl: bestItem.tiny_image, source: 'steam-tiny' });
        }
    }

    return respond(404, { posterUrl: null, message: 'No poster found' });
};
