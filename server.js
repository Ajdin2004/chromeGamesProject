const http = require('http');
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
  if (res.headersSent || res.writableEnded) return;
  res.writeHead(status, headers);
  res.end(body);
}

function pipeFileStream(stream, res) {
  stream.on('error', () => {
    if (!res.headersSent) {
      sendResponse(res, 500, 'Internal Server Error');
    } else if (!res.destroyed) {
      res.destroy();
    }
  });
  stream.pipe(res);
}

function serveStatic(req, res, pathname) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname || '/');
  } catch (_) {
    return sendResponse(res, 400, 'Bad Request');
  }

  if (decodedPath.includes('\0')) {
    return sendResponse(res, 400, 'Bad Request');
  }

  if (decodedPath === '/') decodedPath = '/index.html';

  const normalized = path.resolve(ROOT, '.' + decodedPath);
  if (normalized !== ROOT && !normalized.startsWith(ROOT + path.sep)) {
    return sendResponse(res, 403, 'Forbidden');
  }

  // Block hidden dotfiles/directories (e.g. .env, .git, netlify/functions/.env)
  const relPath = path.relative(ROOT, normalized);
  if (relPath && relPath.split(path.sep).some((seg) => seg.startsWith('.'))) {
    return sendResponse(res, 403, 'Forbidden');
  }

  fs.stat(normalized, (err, stats) => {
    if (err || !stats.isFile()) {
      return sendResponse(res, 404, 'Not Found');
    }

    const ext = path.extname(normalized).toLowerCase();
    const contentType = mimeTypes[ext] || 'application/octet-stream';
    const total = stats.size;
    const isHead = req && req.method === 'HEAD';
    const range = req && req.headers ? req.headers.range : null;

    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/i.exec(range.trim());
      if (!match || (match[1] === '' && match[2] === '') || total === 0) {
        res.writeHead(416, { 'Content-Range': `bytes */${total}` });
        res.end();
        return;
      }

      let start;
      let end;
      if (match[1] === '') {
        // Suffix byte range: bytes=-N (last N bytes)
        const suffix = parseInt(match[2], 10);
        if (!Number.isFinite(suffix) || suffix <= 0) {
          res.writeHead(416, { 'Content-Range': `bytes */${total}` });
          res.end();
          return;
        }
        start = Math.max(0, total - suffix);
        end = total - 1;
      } else {
        start = parseInt(match[1], 10);
        end = match[2] !== '' ? Math.min(parseInt(match[2], 10), total - 1) : total - 1;
      }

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
      if (isHead) {
        res.end();
        return;
      }
      pipeFileStream(fs.createReadStream(normalized, { start, end }), res);
      return;
    }

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': total,
      'Accept-Ranges': 'bytes',
    });
    if (isHead) {
      res.end();
      return;
    }
    pipeFileStream(fs.createReadStream(normalized), res);
  });
}

function parseQueryParams(requestUrl) {
  const parsed = url.parse(requestUrl || '/', true);
  const raw = parsed.query || {};
  const single = {};
  for (const [key, val] of Object.entries(raw)) {
    single[key] = Array.isArray(val) ? val[0] : val;
  }
  return single;
}

// Reuse Netlify function logic for local development so local & production stay identical
const itunesSearchFunction = require('./netlify/functions/itunes-search.js');
const moviePosterFunction = require('./netlify/functions/movie-poster.js');
const gamePosterFunction = require('./netlify/functions/poster.js');
const rawgGamesFunction = require('./netlify/functions/rawg-games.js');
const triviaFunction = require('./netlify/functions/trivia.js');
const lyricsFunction = require('./netlify/functions/lyrics.js');
const mapillaryFunction = require('./netlify/functions/mapillary.js');

const API_ROUTES = new Map([
  ['/api/itunes-search', { fn: itunesSearchFunction, label: 'iTunes search' }],
  ['/.netlify/functions/itunes-search', { fn: itunesSearchFunction, label: 'iTunes search' }],
  ['/api/movie-poster', { fn: moviePosterFunction, label: 'Movie poster' }],
  ['/.netlify/functions/movie-poster', { fn: moviePosterFunction, label: 'Movie poster' }],
  ['/api/poster', { fn: gamePosterFunction, label: 'Game poster' }],
  ['/.netlify/functions/poster', { fn: gamePosterFunction, label: 'Game poster' }],
  ['/api/rawg-games', { fn: rawgGamesFunction, label: 'RAWG games' }],
  ['/.netlify/functions/rawg-games', { fn: rawgGamesFunction, label: 'RAWG games' }],
  ['/api/trivia', { fn: triviaFunction, label: 'Trivia' }],
  ['/.netlify/functions/trivia', { fn: triviaFunction, label: 'Trivia' }],
  ['/api/lyrics', { fn: lyricsFunction, label: 'Lyrics' }],
  ['/.netlify/functions/lyrics', { fn: lyricsFunction, label: 'Lyrics' }],
  ['/api/mapillary', { fn: mapillaryFunction, label: 'Mapillary' }],
  ['/.netlify/functions/mapillary', { fn: mapillaryFunction, label: 'Mapillary' }],
]);

async function invokeNetlifyFunction(fn, req, res, label) {
  const query = parseQueryParams(req.url);
  try {
    const result = await fn.handler({
      httpMethod: req.method || 'GET',
      queryStringParameters: query,
    });
    sendResponse(res, result.statusCode || 200, result.body || '', result.headers || {});
  } catch (error) {
    sendResponse(res, 500, JSON.stringify({ error: (error && error.message) || `${label} proxy failed.` }), {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store',
    });
  }
}

const server = http.createServer((req, res) => {
  const parsed = url.parse(req.url || '/');
  const pathname = parsed.pathname || '/';

  const route = API_ROUTES.get(pathname);
  if (route) {
    invokeNetlifyFunction(route.fn, req, res, route.label);
    return;
  }

  serveStatic(req, res, pathname);
});

server.listen(PORT, () => {
  console.log(`Development server running at http://localhost:${PORT}`);
  console.log('Use /api/itunes-search?term=... to proxy iTunes search requests.');
  console.log('Use /api/movie-poster?title=... to proxy movie poster requests.');
  console.log('Use /api/poster?title=... to proxy game poster requests.');
  console.log('Use /api/rawg-games?pages=4 to proxy RAWG games dataset requests.');
  console.log('Use /api/trivia?mode=daily|endless to proxy Open Trivia DB requests.');
  console.log('Use /api/lyrics?artist=...&title=... to proxy lyrics requests.');
  console.log('Use /api/mapillary?action=config|images to proxy Mapillary requests.');
});
