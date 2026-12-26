const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const url = require('url');

const ROOT = path.resolve(__dirname);
const PORT = process.env.PORT || 8888;

// Load local env vars from netlify/functions/.env without overriding existing process.env
function loadEnvFile(filePath) {
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq <= 0) continue;
      const key = line.slice(0, eq).trim();
      let val = line.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = val;
    }
  } catch (_) {}
}
loadEnvFile(path.join(ROOT, 'netlify', 'functions', '.env'));

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.webm': 'video/webm',
  '.txt': 'text/plain; charset=utf-8',
};

function sendResponse(res, status, body, headers = {}) {
  res.writeHead(status, headers);
  res.end(body);
}

function serveStatic(req, res, pathname) {
  if (pathname === '/') pathname = '/index.html';
  const filePath = path.join(ROOT, pathname);
  const normalized = path.normalize(filePath);

  if (!normalized.startsWith(ROOT)) {
    return sendResponse(res, 403, 'Forbidden');
  }

  fs.stat(normalized, (err, stats) => {
    if (err || !stats.isFile()) {
      return sendResponse(res, 404, 'Not Found');
    }

    const ext = path.extname(normalized).toLowerCase();
    const contentType = mimeTypes[ext] || 'application/octet-stream';
    const total = stats.size;
    const range = req && req.headers ? req.headers.range : null;

    if (range && /^bytes=\d*-\d*$/i.test(range)) {
      const parts = range.replace(/bytes=/i, '').split('-');
      const start = parts[0] ? parseInt(parts[0], 10) : 0;
      const end = parts[1] ? Math.min(parseInt(parts[1], 10), total - 1) : total - 1;
      if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= total || start > end) {
        res.writeHead(416, { 'Content-Range': `bytes */${total}` });
        res.end();
        return;
      }
      const chunkSize = (end - start) + 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${total}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': contentType,
      });
      fs.createReadStream(normalized, { start, end }).pipe(res);
      return;
    }

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': total,
      'Accept-Ranges': 'bytes',
    });
    fs.createReadStream(normalized).pipe(res);
  });
}

function parseQueryParams(requestUrl) {
  const parsed = url.parse(requestUrl, true);
  return parsed.query;
}

async function proxyItunes(req, res) {
  const query = parseQueryParams(req.url);
  const { term, media = 'music', entity = 'song', limit = '6', country = 'US' } = query;

  if (!term || !term.trim()) {
    return sendResponse(res, 400, JSON.stringify({ error: 'Query parameter "term" is required.' }), {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    });
  }

  const targetUrl = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=${encodeURIComponent(media)}&entity=${encodeURIComponent(entity)}&limit=${encodeURIComponent(limit)}&country=${encodeURIComponent(country)}`;

  https.get(targetUrl, (itunesRes) => {
    let body = '';
    itunesRes.setEncoding('utf8');
    itunesRes.on('data', (chunk) => { body += chunk; });
    itunesRes.on('end', () => {
      sendResponse(res, itunesRes.statusCode || 200, body, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      });
    });
  }).on('error', (error) => {
    sendResponse(res, 500, JSON.stringify({ error: error.message || 'Failed to fetch iTunes results.' }), {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    });
  });
}

// Reuse Netlify function logic for local development so local & production stay identical
const moviePosterFunction = require('./netlify/functions/movie-poster.js');
const gamePosterFunction = require('./netlify/functions/poster.js');
const rawgGamesFunction = require('./netlify/functions/rawg-games.js');

async function proxyMoviePoster(req, res) {
  const query = parseQueryParams(req.url);
  try {
    const result = await moviePosterFunction.handler({ queryStringParameters: query });
    sendResponse(res, result.statusCode, result.body, result.headers || {});
  } catch (error) {
    sendResponse(res, 500, JSON.stringify({ error: error.message || 'Movie poster proxy failed.' }), {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    });
  }
}

async function proxyGamePoster(req, res) {
  const query = parseQueryParams(req.url);
  try {
    const result = await gamePosterFunction.handler({ queryStringParameters: query });
    sendResponse(res, result.statusCode, result.body, result.headers || {});
  } catch (error) {
    sendResponse(res, 500, JSON.stringify({ error: error.message || 'Game poster proxy failed.' }), {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    });
  }
}

async function proxyRawgGames(req, res) {
  const query = parseQueryParams(req.url);
  try {
    const result = await rawgGamesFunction.handler({ queryStringParameters: query });
    sendResponse(res, result.statusCode, result.body, result.headers || {});
  } catch (error) {
    sendResponse(res, 500, JSON.stringify({ error: error.message || 'RAWG games proxy failed.' }), {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    });
  }
}

// Trivia Orbs — reuse the Netlify function logic for local development
const triviaFunction = require('./netlify/functions/trivia.js');

async function proxyTrivia(req, res) {
  const query = parseQueryParams(req.url);
  try {
    const result = await triviaFunction.handler({ queryStringParameters: query });
    sendResponse(res, result.statusCode, result.body, result.headers || {});
  } catch (error) {
    sendResponse(res, 500, JSON.stringify({ error: error.message || 'Trivia proxy failed.' }), {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    });
  }
}

// Songless — reuse the Netlify lyrics function logic for local development
const lyricsFunction = require('./netlify/functions/lyrics.js');

async function proxyLyrics(req, res) {
  const query = parseQueryParams(req.url);
  try {
    const result = await lyricsFunction.handler({ queryStringParameters: query });
    sendResponse(res, result.statusCode, result.body, result.headers || {});
  } catch (error) {
    sendResponse(res, 500, JSON.stringify({ error: error.message || 'Lyrics proxy failed.' }), {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    });
  }
}

// PanoGuessr — reuse the Netlify Mapillary function logic for local development
const mapillaryFunction = require('./netlify/functions/mapillary.js');

async function proxyMapillary(req, res) {
  const query = parseQueryParams(req.url);
  try {
    const result = await mapillaryFunction.handler({ queryStringParameters: query });
    sendResponse(res, result.statusCode, result.body, result.headers || {});
  } catch (error) {
    sendResponse(res, 500, JSON.stringify({ error: error.message || 'Mapillary proxy failed.' }), {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    });
  }
}

const server = http.createServer((req, res) => {
  const parsed = url.parse(req.url);
  const pathname = parsed.pathname;

  if (pathname === '/api/itunes-search' || pathname === '/.netlify/functions/itunes-search') {
    proxyItunes(req, res);
    return;
  }

  if (pathname === '/api/movie-poster' || pathname === '/.netlify/functions/movie-poster') {
    proxyMoviePoster(req, res);
    return;
  }

  if (pathname === '/api/poster' || pathname === '/.netlify/functions/poster') {
    proxyGamePoster(req, res);
    return;
  }

  if (pathname === '/api/rawg-games' || pathname === '/.netlify/functions/rawg-games') {
    proxyRawgGames(req, res);
    return;
  }

  if (pathname === '/api/trivia' || pathname === '/.netlify/functions/trivia') {
    proxyTrivia(req, res);
    return;
  }

  if (pathname === '/api/lyrics' || pathname === '/.netlify/functions/lyrics') {
    proxyLyrics(req, res);
    return;
  }

  if (pathname === '/api/mapillary' || pathname === '/.netlify/functions/mapillary') {
    proxyMapillary(req, res);
    return;
  }

  serveStatic(req, res, pathname);
});

server.listen(PORT, () => {
  console.log(`Development server running at http://localhost:${PORT}`);
  console.log('Use /api/itunes-search?term=... to proxy iTunes search requests.');
  console.log('Use /api/movie-poster?title=... to proxy movie poster requests.');
  console.log('Use /api/poster?title=... to proxy game poster requests.');
  console.log('Use /api/lyrics?artist=...&title=... to proxy lyrics requests.');
  console.log('Use /api/mapillary?action=config|images to proxy Mapillary requests.');
});