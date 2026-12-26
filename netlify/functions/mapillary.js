const https = require('https');

function fetchJson(targetUrl) {
  return new Promise((resolve, reject) => {
    https
      .get(targetUrl, (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          if (res.statusCode < 200 || res.statusCode >= 300) {
            let msg = `Mapillary API returned HTTP ${res.statusCode}`;
            try {
              const parsed = JSON.parse(body);
              if (parsed.error && parsed.error.message) msg = parsed.error.message;
            } catch (_) {}
            return reject(new Error(msg));
          }
          try {
            resolve(JSON.parse(body));
          } catch (err) {
            reject(new Error('Invalid JSON from Mapillary API'));
          }
        });
      })
      .on('error', reject);
  });
}

function sendJson(statusCode, payload, cacheControl = 'no-store') {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': cacheControl,
    },
    body: JSON.stringify(payload),
  };
}

exports.handler = async (event) => {
  const params = (event && event.queryStringParameters) || {};
  const action = params.action || 'config';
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

    const bbox = (params.bbox || '').trim();
    const parts = bbox.split(',').map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) {
      return sendJson(400, {
        error: 'Valid bbox parameter (minLng,minLat,maxLng,maxLat) is required.',
      });
    }

    // Mapillary v4 hard limit: bbox area must be <= 0.010 square degrees
    let [minLng, minLat, maxLng, maxLat] = parts;
    const area = (maxLng - minLng) * (maxLat - minLat);
    const MAX_AREA = 0.0085;
    if (area > MAX_AREA && area > 0) {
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
      return sendJson(200, { data: Array.isArray(data.data) ? data.data : [] });
    } catch (err) {
      return sendJson(502, { error: err.message || 'Failed to query Mapillary API.' });
    }
  }

  return sendJson(400, { error: 'Unknown action. Use action=config or action=images.' });
};
