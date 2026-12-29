// iTunes Search API proxy (used by Songless for music previews)
// Usage: /.netlify/functions/itunes-search?term=Coldplay&media=music&entity=song&limit=6&country=US

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function respond(statusCode, payload, cacheControl = 'no-store') {
  return {
    statusCode,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json',
      'Cache-Control': cacheControl,
    },
    body: typeof payload === 'string' ? payload : JSON.stringify(payload),
  };
}

exports.handler = async function (event) {
  if (event && event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: CORS_HEADERS, body: '' };
  }

  const params = (event && event.queryStringParameters) || {};
  const term = String(params.term || '').trim();
  const media = String(params.media || 'music').trim() || 'music';
  const entity = String(params.entity || 'song').trim() || 'song';
  const parsedLimit = parseInt(params.limit, 10);
  const limit = String(Number.isFinite(parsedLimit) ? Math.min(50, Math.max(1, parsedLimit)) : 6);
  const rawCountry = String(params.country || 'US').trim().toUpperCase();
  const country = /^[A-Z]{2}$/.test(rawCountry) ? rawCountry : 'US';

  if (!term) {
    return respond(400, { error: 'Query parameter "term" is required.' });
  }

  const targetUrl = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=${encodeURIComponent(media)}&entity=${encodeURIComponent(entity)}&limit=${encodeURIComponent(limit)}&country=${encodeURIComponent(country)}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);

  try {
    const response = await fetch(targetUrl, { signal: controller.signal });
    const resultText = await response.text();

    let parsed;
    try {
      parsed = JSON.parse(resultText);
    } catch (_) {
      return respond(response.ok ? 502 : response.status, {
        error: `Invalid JSON from iTunes API (HTTP ${response.status}).`,
      });
    }

    if (!response.ok) {
      return respond(response.status, parsed);
    }

    return respond(200, JSON.stringify(parsed), 'public, max-age=300');
  } catch (error) {
    const isTimeout = error && error.name === 'AbortError';
    return respond(isTimeout ? 504 : 502, {
      error: isTimeout ? 'iTunes API request timed out.' : ((error && error.message) || 'Failed to fetch iTunes results.'),
    });
  } finally {
    clearTimeout(timer);
  }
};
