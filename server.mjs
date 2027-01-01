// AquaTrack zero-dependency static server (Node >= 18, ESM).
// Supports HTTP Range requests (needed by video scrubbing, GLB/WASM loaders and CheerpJ).
// Usage:
//   npm run dev
//   npm run dev -- --port 8080 --host 0.0.0.0
//   node server.mjs 8080
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));

function parseArgs(argv) {
  let port = Number(process.env.PORT) || 7100;
  let host = process.env.HOST || '127.0.0.1';
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--port' || a === '-p') {
      const v = Number(argv[++i]);
      if (Number.isInteger(v) && v > 0 && v < 65536) port = v;
    } else if (a.startsWith('--port=')) {
      const v = Number(a.slice(7));
      if (Number.isInteger(v) && v > 0 && v < 65536) port = v;
    } else if (a === '--host' || a === '-H') {
      if (argv[i + 1] && !argv[i + 1].startsWith('-')) host = argv[++i];
    } else if (a.startsWith('--host=')) {
      host = a.slice(7) || host;
    } else if (/^\d+$/.test(a)) {
      const v = Number(a);
      if (v > 0 && v < 65536) port = v;
    }
  }
  return { port, host };
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.exr': 'image/x-exr',
};

function resolveFile(urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath.split('?')[0].split('#')[0]);
  } catch {
    return null;
  }
  if (decoded.includes('\0')) return null;
  const rel = decoded.replace(/^[/\\]+/, '');
  const full = path.resolve(ROOT, rel || 'index.html');
  if (full !== ROOT && !full.startsWith(ROOT + path.sep)) return null;
  try {
    if (fs.statSync(full).isDirectory()) {
      const idx = path.join(full, 'index.html');
      if (fs.existsSync(idx)) return idx;
      return null;
    }
    return full;
  } catch {
    return null;
  }
}

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    res.end();
    return;
  }
  const file = resolveFile(req.url || '/');
  if (!file || !fs.existsSync(file)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
    return;
  }
  const stat = fs.statSync(file);
  const size = stat.size;
  const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
  const baseHeaders = {
    'Content-Type': type,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-cache',
  };

  const range = req.headers.range;
  if (range) {
    const m = /^bytes\s*=\s*(\d*)-(\d*)$/i.exec(range.trim());
    if (m && (m[1] !== '' || m[2] !== '')) {
      let start;
      let end;
      if (m[1] === '') {
        // suffix range: last N bytes
        const n = Number(m[2]);
        start = Math.max(0, size - n);
        end = size - 1;
      } else {
        start = Number(m[1]);
        end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
      }
      if (start >= size || start > end || size === 0) {
        res.writeHead(416, { ...baseHeaders, 'Content-Range': `bytes */${size}` });
        res.end();
        return;
      }
      res.writeHead(206, {
        ...baseHeaders,
        'Content-Range': `bytes ${start}-${end}/${size}`,
        'Content-Length': end - start + 1,
      });
      if (req.method === 'HEAD') { res.end(); return; }
      const stream = fs.createReadStream(file, { start, end });
      stream.on('error', () => res.destroy());
      stream.pipe(res);
      return;
    }
  }

  res.writeHead(200, { ...baseHeaders, 'Content-Length': size });
  if (req.method === 'HEAD') { res.end(); return; }
  const stream = fs.createReadStream(file);
  stream.on('error', () => res.destroy());
  stream.pipe(res);
});

const { port, host } = parseArgs(process.argv.slice(2));
server.on('error', (err) => {
  console.error(`AquaTrack server error: ${err.message}`);
  process.exit(1);
});
server.listen(port, host, () => {
  console.log(`AquaTrack running at http://${host}:${port}/`);
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 1500).unref();
  });
}
