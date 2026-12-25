// Serves the built game (dist/). The game itself runs in the players' browsers.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

// The game host sets these. The defaults are for running on your own computer.
const HOST = process.env.HOST ?? '127.0.0.1';
const PORT = Number(process.env.PORT ?? 3000);

const DIST = path.join(import.meta.dirname, '..', 'dist');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function cacheControl(url) {
  if (url === '/index.html') return 'no-cache'; // so players get updates straight away
  if (/^\/assets\/[^/]+$/.test(url)) return 'public, max-age=31536000, immutable'; // names contain a hash
  return 'public, max-age=86400'; // card images
}

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('dist/ is missing. Run "npm run build" first.');
  process.exit(1);
}

// The whole site is a few MB, so keep it in memory. Only these exact paths can be requested.
const files = new Map();
for (const entry of fs.readdirSync(DIST, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const file = path.join(entry.parentPath, entry.name);
  const url = '/' + path.relative(DIST, file).split(path.sep).join('/');
  const body = fs.readFileSync(file);
  files.set(url, {
    body,
    headers: {
      'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream',
      'content-length': body.length,
      'cache-control': cacheControl(url),
    },
  });
}
files.set('/', files.get('/index.html'));

const server = http.createServer((request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { allow: 'GET, HEAD' }).end();
    return;
  }
  const url = request.url.split('?')[0];
  if (url === '/health') {
    response.end('ok'); // Required by the game host.
    return;
  }
  const file = files.get(url);
  if (!file) {
    response.writeHead(404).end('Not found');
    return;
  }
  response.writeHead(200, file.headers).end(file.body); // Node drops the body for HEAD.
});

server.listen(PORT, HOST, () => console.log(`Playing at http://${HOST}:${PORT}`));
