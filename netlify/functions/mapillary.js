const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

async function fetchJson(targetUrl, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(targetUrl, { signal: controller.signal });
    const body = await res.text();
    if (!res.ok) {
      let msg = `Mapillary API returned HTTP ${res.status}`;
      try {
        const parsed = JSON.parse(body);
        if (parsed && parsed.error && parsed.error.message) msg = parsed.error.message;
      } catch (_) {}
      throw new Error(msg);
    }
    try {
      return JSON.parse(body);
    } catch (_) {
      throw new Error('Invalid JSON from Mapillary API');
    }
  } catch (err) {
    if (err && err.name === 'AbortError') {
      throw new Error('Mapillary API request timed out');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function sendJson(statusCode, payload, cacheControl = 'no-store') {
  return {
    statusCode,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json',
      'Cache-Control': cacheControl,
    },
    body: JSON.stringify(payload),
  };
}

exports.handler = async (event) => {
  if (event && event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: CORS_HEADERS, body: '' };
  }

  const params = (event && event.queryStringParameters) || {};
  const action = String(params.action || 'config').trim();
  const token = process.env.MAPILLARY_ACCESS_TOKEN || '';

  if (action === 'config') {
    return sendJson(200, {
      configured: Boolean(token),
      accessToken: token || null,
    }, 'public, max-age=300');
  }

  if (action === 'images') {
    if (!token) {
      return sendJson(503, {
        error: 'MAPILLARY_ACCESS_TOKEN is not configured on the server.',
      });
    }

    const bbox = String(params.bbox || '').trim();
    const rawParts = bbox.split(',');
    const parts = rawParts.map((s) => (s.trim() === '' ? NaN : Number(s.trim())));
    if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) {
      return sendJson(400, {
        error: 'Valid bbox parameter (minLng,minLat,maxLng,maxLat) is required.',
      });
    }

    let [minLng, minLat, maxLng, maxLat] = parts;
    if (
      minLng < -180 || maxLng > 180 ||
      minLat < -90 || maxLat > 90 ||
      minLng >= maxLng || minLat >= maxLat
    ) {
      return sendJson(400, {
        error: 'bbox coordinates must satisfy -180 <= minLng < maxLng <= 180 and -90 <= minLat < maxLat <= 90.',
      });
    }

    // Mapillary v4 hard limit: bbox area must be <= 0.010 square degrees
    const area = (maxLng - minLng) * (maxLat - minLat);
    const MAX_AREA = 0.0085;
    if (area > MAX_AREA) {
      const scale = Math.sqrt(MAX_AREA / area);
      const cLng = (minLng + maxLng) / 2;
      const cLat = (minLat + maxLat) / 2;
      const halfW = ((maxLng - minLng) * scale) / 2;
      const halfH = ((maxLat - minLat) * scale) / 2;
      minLng = cLng - halfW;
      maxLng = cLng + halfW;
      minLat = cLat - halfH;
      maxLat = cLat + halfH;
    }

    const limit = Math.min(Math.max(parseInt(params.limit || '3', 10) || 3, 1), 50);
    const clampedBbox = [minLng, minLat, maxLng, maxLat].map((n) => Number(n.toFixed(5)));
    const targetUrl =
      `https://graph.mapillary.com/images` +
      `?access_token=${encodeURIComponent(token)}` +
      `&fields=id,geometry,computed_geometry,is_pano,creator` +
      `&bbox=${clampedBbox.join(',')}` +
      `&is_pano=true` +
      `&limit=${limit}`;

    try {
      const data = await fetchJson(targetUrl);
      return sendJson(200, { data: Array.isArray(data && data.data) ? data.data : [] });
    } catch (err) {
      return sendJson(502, { error: (err && err.message) || 'Failed to query Mapillary API.' });
    }
  }

  return sendJson(400, { error: 'Unknown action. Use action=config or action=images.' });
};
