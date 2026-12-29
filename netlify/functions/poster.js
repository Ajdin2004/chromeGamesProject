// Game poster lookup (prioritizes vertical box art / cover posters over gameplay screenshots).
// Tier 1: Steam Store vertical box art (library_600x900_2x.jpg, exact/close title match)
// Tier 2: Verified Wikipedia video game box art (checks article description is a video game)
// Tier 3: RAWG API background_image (fallback when no box art is available)
// Tier 4: Steam Store header image (last resort)
// Usage: /.netlify/functions/poster?title=Minecraft&year=2011

const CORS_HEADERS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
};

const WIKI_HEADERS = {
    'User-Agent': 'ChromiumGames/1.0 (https://github.com/chromium-games)'
};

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

function normalizeTitle(str) {
    return String(str || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}

function stripEditionSuffix(normalized) {
    return normalized
        .replace(/\b(game of the year|goty|definitive|complete|enhanced|anniversary|special|deluxe|ultimate|standard|legendary|collectors|directors cut|remastered|hd|edition)\b/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

function isSteamTitleMatch(steamName, targetTitle) {
    const n = normalizeTitle(steamName);
    const t = normalizeTitle(targetTitle);
    if (!n || !t) return false;
    if (n === t) return true;
    // Allow edition suffixes (e.g. "Skyrim Special Edition"), but never sequels like "The Sims 4" or "Overwatch 2"
    return stripEditionSuffix(n) === stripEditionSuffix(t);
}

function pickBestRawgResult(results, title, targetYear) {
    const withImage = results.filter(r => r && r.background_image);
    if (!withImage.length) return null;

    const normalizedTarget = normalizeTitle(title);
    const exactMatches = withImage.filter(r => normalizeTitle(r.name) === normalizedTarget);

    if (exactMatches.length > 0) {
        if (targetYear) {
            const yearMatch = exactMatches.find(r => r.released && parseInt(r.released.slice(0, 4), 10) === targetYear);
            if (yearMatch) return yearMatch;
        }
        return exactMatches[0];
    }

    if (targetYear && normalizedTarget) {
        const closeYearMatch = withImage.find(r => {
            const n = normalizeTitle(r.name);
            const y = r.released ? parseInt(r.released.slice(0, 4), 10) : null;
            return y === targetYear && n && (n.includes(normalizedTarget) || normalizedTarget.includes(n));
        });
        if (closeYearMatch) return closeYearMatch;
    }

    return withImage[0];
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

function isVideoGameWikiPage(page, targetTitle) {
    if (!page || page.missing !== undefined) return false;
    const desc = String(page.description || '').toLowerCase();
    const rawTitle = String(page.title || '');
    const lowerTitle = rawTitle.toLowerCase();

    if (lowerTitle.startsWith('list of ')) return false;
    if (/\b(disambiguation|series|franchise|soundtrack|character|species|company|developer|publisher)\b/.test(desc)) {
        return false;
    }

    const isGame = lowerTitle.includes('(video game)')
        || /\b(video games?|arcade games?|browser games?|mobile games?|computer games?|action-adventure games?|role-playing games?|puzzle games?|platform games?|shooter games?|sandbox games?|fighting games?|racing games?|sports games?|strategy games?|simulation games?|survival games?|rhythm games?|battle royale games?|metroidvania|mmorpg)\b/.test(desc);

    if (!isGame) return false;

    // Ensure the matched Wikipedia article title actually corresponds to the requested game
    if (targetTitle) {
        const targetWords = normalizeTitle(targetTitle).split(' ').filter(w => w.length >= 2 && !['the', 'of', 'and', 'in', 'to'].includes(w));
        const pageNorm = normalizeTitle(rawTitle.replace(/\([^)]*\)/g, ''));
        if (targetWords.length > 0) {
            const matchedCount = targetWords.filter(w => pageNorm.includes(w)).length;
            if (matchedCount / targetWords.length < 0.6) return false;
        }
    }

    return true;
}

function isGoodCoverThumb(thumb) {
    if (!thumb || !thumb.source) return false;
    const src = thumb.source.toLowerCase();
    // Skip SVG logos/icons (e.g. text-only logos or Wikipedia icons)
    if (src.includes('.svg')) return false;
    return true;
}

function extractVerifiedWikiGamePoster(data, targetTitle, targetYear) {
    const pages = data && data.query && data.query.pages ? Object.values(data.query.pages) : [];
    const valid = pages
        .filter(p => isVideoGameWikiPage(p, targetTitle) && isGoodCoverThumb(p.thumbnail))
        .sort((a, b) => (a.index ?? 999) - (b.index ?? 999));

    if (!valid.length) return null;

    if (targetYear) {
        const yearStr = String(targetYear);
        const yearMatch = valid.find(p =>
            String(p.description || '').includes(yearStr) || String(p.title || '').includes(yearStr)
        );
        if (yearMatch) return yearMatch.thumbnail.source;
    }

    // Prefer portrait/square box art over ultra-wide banners
    const portraitOrSquare = valid.find(p => {
        const w = p.thumbnail.width || 0;
        const h = p.thumbnail.height || 0;
        return w > 0 && h >= w * 0.75;
    });

    return (portraitOrSquare || valid[0]).thumbnail.source;
}

exports.handler = async (event) => {
    if (event && event.httpMethod === 'OPTIONS') {
        return { statusCode: 204, headers: CORS_HEADERS, body: '' };
    }

    const params = (event && event.queryStringParameters) || {};
    const title = String(params.title || '').trim();
    const rawYear = parseInt(params.year, 10);
    const targetYear = Number.isFinite(rawYear) && rawYear >= 1970 && rawYear <= 2100 ? rawYear : null;

    if (!title) {
        return respond(400, { error: 'Title parameter is required' });
    }

    // --- Tier 1: Steam Store vertical box art (600x900) ---
    let steamFallbackItem = null;
    const steamUrl = `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(title)}&cc=US&l=en`;
    const steamData = await fetchJsonWithTimeout(steamUrl);
    const items = steamData && Array.isArray(steamData.items) ? steamData.items : [];
    if (items.length > 0) {
        const normalizedTarget = normalizeTitle(title);
        const bestItem = items.find(it => it && normalizeTitle(it.name) === normalizedTarget)
            || items.find(it => it && isSteamTitleMatch(it.name, title));

        if (bestItem && /^\d+$/.test(String(bestItem.id || ''))) {
            steamFallbackItem = bestItem;
            const libraryCover = `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${bestItem.id}/library_600x900_2x.jpg`;
            if (await urlExists(libraryCover)) {
                return respond(200, { posterUrl: libraryCover, source: 'steam-library' });
            }
        }
    }

    // --- Tier 2a: Verified Wikipedia video game exact/disambiguated page box art ---
    const wikiTitles = targetYear
        ? `${title} (${targetYear} video game)|${title} (video game)|${title}`
        : `${title} (video game)|${title}`;
    const wikiExactUrl = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(wikiTitles)}&prop=pageimages|description&pilicense=any&redirects=1&format=json&pithumbsize=600&origin=*`;
    const wikiExactData = await fetchJsonWithTimeout(wikiExactUrl, { headers: WIKI_HEADERS });
    const exactPoster = extractVerifiedWikiGamePoster(wikiExactData, title, targetYear);
    if (exactPoster) {
        return respond(200, { posterUrl: exactPoster, source: 'wikipedia-boxart' });
    }

    // --- Tier 2b: Verified Wikipedia video game search ---
    const wikiSearchQuery = targetYear ? `${title} ${targetYear} video game` : `${title} video game`;
    const wikiSearchUrl = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(wikiSearchQuery)}&gsrlimit=5&prop=pageimages|description&pilicense=any&format=json&pithumbsize=600&origin=*`;
    const wikiSearchData = await fetchJsonWithTimeout(wikiSearchUrl, { headers: WIKI_HEADERS });
    const searchPoster = extractVerifiedWikiGamePoster(wikiSearchData, title, targetYear);
    if (searchPoster) {
        return respond(200, { posterUrl: searchPoster, source: 'wikipedia-search-boxart' });
    }

    // --- Tier 3: RAWG API fallback (key art / background image) ---
    const apiKey = process.env.RAWG_API_KEY;
    if (apiKey) {
        const rawgUrl = `https://api.rawg.io/api/games?key=${encodeURIComponent(apiKey)}&search=${encodeURIComponent(title)}&page_size=5`;
        const data = await fetchJsonWithTimeout(rawgUrl);
        if (data && Array.isArray(data.results) && data.results.length > 0) {
            const best = pickBestRawgResult(data.results, title, targetYear);
            if (best && best.background_image) {
                return respond(200, { posterUrl: best.background_image, source: 'rawg' });
            }
        }
    }

    // --- Tier 4: Steam header / tiny image last resort ---
    if (steamFallbackItem && /^\d+$/.test(String(steamFallbackItem.id || ''))) {
        const headerCover = `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${steamFallbackItem.id}/header.jpg`;
        if (await urlExists(headerCover)) {
            return respond(200, { posterUrl: headerCover, source: 'steam-header' });
        }
        if (steamFallbackItem.tiny_image) {
            return respond(200, { posterUrl: steamFallbackItem.tiny_image, source: 'steam-tiny' });
        }
    }

    return respond(404, { posterUrl: null, message: 'No poster found' });
};
