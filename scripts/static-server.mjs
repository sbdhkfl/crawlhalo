// Tiny local preview server for public/ that proxies /api/* to a local Wrangler dev server.
// Usage: npm run dev (in one terminal) and npm run dev:static (in another), then open http://localhost:4173
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const PORT = Number(process.env.PORT || 4173);
const API_ORIGIN = process.env.API_ORIGIN || 'http://127.0.0.1:8787';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'cache-control': 'no-store', ...headers });
  res.end(body);
}

async function proxy(req, res) {
  const target = new URL(req.url, API_ORIGIN);
  const headers = { ...req.headers, host: target.host };
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;
  try {
    const upstream = await fetch(target, { method: req.method, headers, body });
    const buffer = Buffer.from(await upstream.arrayBuffer());
    const responseHeaders = {};
    upstream.headers.forEach((value, key) => {
      if (!['content-encoding', 'transfer-encoding', 'connection'].includes(key.toLowerCase())) responseHeaders[key] = value;
    });
    res.writeHead(upstream.status, responseHeaders);
    res.end(buffer);
  } catch (error) {
    send(res, 502, JSON.stringify({ ok: false, error: { code: 'proxy_error', message: `Could not reach local Worker at ${API_ORIGIN}. Start it with "npm run dev". (${error.message})` } }), {
      'content-type': 'application/json',
    });
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const requestUrl = new URL(req.url, `http://localhost:${PORT}`);
    if (requestUrl.pathname.startsWith('/api/')) return proxy(req, res);

    let pathname = decodeURIComponent(requestUrl.pathname);
    if (pathname.endsWith('/')) pathname += 'index.html';
    const filePath = path.resolve(ROOT, `.${pathname}`);
    if (filePath !== ROOT && !filePath.startsWith(ROOT + path.sep)) return send(res, 403, 'Forbidden');

    let target = filePath;
    try {
      const info = await stat(target);
      if (info.isDirectory()) target = path.join(target, 'index.html');
    } catch {
      const fallback = path.join(ROOT, '404.html');
      try {
        const body = await readFile(fallback);
        return send(res, 404, body, { 'content-type': MIME['.html'] });
      } catch {
        return send(res, 404, 'Not found');
      }
    }

    const data = await readFile(target);
    send(res, 200, data, { 'content-type': MIME[path.extname(target).toLowerCase()] || 'application/octet-stream' });
  } catch (error) {
    send(res, 500, `Static server error: ${error.message}`);
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Static preview: http://localhost:${PORT}  (proxying /api/* -> ${API_ORIGIN})`);
});
