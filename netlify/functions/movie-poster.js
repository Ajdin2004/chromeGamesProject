// Movie poster lookup using the free iTunes Search API (no API key required)
// Usage: /.netlify/functions/movie-poster?title=Avatar&year=2009

const JSON_HEADERS = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*'
};

function respond(statusCode, payload) {
    return {
        statusCode,
        headers: JSON_HEADERS,
        body: JSON.stringify(payload)
    };
}

function normalizeTitle(str) {
    return String(str || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function pickBestItunesMovie(results, title, year) {
    const withArt = results.filter(r => r && r.artworkUrl100);
    if (!withArt.length) return null;

    const normTarget = normalizeTitle(title);
    const targetYear = year ? parseInt(year, 10) : NaN;

    let best = withArt[0];
    let bestScore = -1;

    for (const item of withArt) {
        let score = 0;
        const normName = normalizeTitle(item.trackName || item.collectionName);
        if (normName === normTarget) score += 10;
        else if (normName.includes(normTarget) || normTarget.includes(normName)) score += 4;

        if (!isNaN(targetYear) && item.releaseDate) {
            const relYear = parseInt(String(item.releaseDate).slice(0, 4), 10);
            if (relYear === targetYear) score += 8;
            else if (Math.abs(relYear - targetYear) <= 1) score += 4;
        }

        if (score > bestScore) {
            bestScore = score;
            best = item;
        }
    }

    return best;
}

exports.handler = async (event) => {
    const params = (event && event.queryStringParameters) || {};
    const title = (params.title || '').trim();
    const year = (params.year || '').trim();

    if (!title) {
        return respond(400, { error: 'Title parameter is required' });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);

    try {
        const searchUrl = `https://itunes.apple.com/search?term=${encodeURIComponent(title)}&media=movie&entity=movie&limit=5&country=US`;
        const response = await fetch(searchUrl, { signal: controller.signal });

        if (!response.ok) {
            throw new Error(`iTunes API returned status ${response.status}`);
        }

        const data = await response.json();
        const results = Array.isArray(data.results) ? data.results : [];
        const match = pickBestItunesMovie(results, title, year);

        if (match && match.artworkUrl100) {
            // Scale up artwork from 100x100 to 600x600 for better quality
            const posterUrl = match.artworkUrl100.replace('100x100', '600x600');
            return respond(200, { posterUrl });
        }

        return respond(404, { posterUrl: null, message: 'No poster found' });
    } catch (err) {
        console.error('Error fetching movie poster:', err);
        return respond(500, { error: 'Failed to fetch poster' });
    } finally {
        clearTimeout(timer);
    }
};
