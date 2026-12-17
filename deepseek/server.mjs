// 零依赖本地静态服务器。用法：node server.mjs [--open] [--port 8765]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const openFlag = args.includes('--open');
const testBridge = process.env.WJ_TEST_BRIDGE === '1';
let port = Number(process.env.PORT || 8791);
const portIdx = args.indexOf('--port');
if (portIdx >= 0 && args[portIdx + 1]) port = Number(args[portIdx + 1]);

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json',
};

const server = http.createServer((req, res) => {
  try {
    const u = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    let rel = decodeURIComponent(u.pathname);
    if (testBridge && req.method === 'POST' && rel === '/__wj_test_result') {
      let body = '';
      req.on('data', (chunk) => { body += chunk; if (body.length > 2_000_000) req.destroy(); });
      req.on('end', () => {
        try {
          fs.mkdirSync(path.join(ROOT, 'tools'), { recursive: true });
          fs.writeFileSync(path.join(ROOT, 'tools', 'browser-selftest.json'), body, 'utf8');
          res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
          res.end('{"ok":true}');
        } catch (e) {
          res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
          res.end(String(e));
        }
      });
      return;
    }
    if (rel === '/' || rel === '') rel = '/index.html';
    const file = path.resolve(ROOT, '.' + rel);
    if (!file.startsWith(ROOT + path.sep) && file !== ROOT) {
      res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }
    fs.stat(file, (err, stat) => {
      if (err || !stat.isFile()) {
        res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }
      const ext = path.extname(file).toLowerCase();
      res.writeHead(200, {
        'content-type': MIME[ext] || 'application/octet-stream',
        'cache-control': 'no-cache, no-store, must-revalidate',
        'x-content-type-options': 'nosniff',
      });
      if (req.method === 'HEAD') { res.end(); return; }
      fs.createReadStream(file).pipe(res);
    });
  } catch (e) {
    res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Internal error: ' + e.message);
  }
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`端口 ${port} 已被占用。请用 --port 指定其他端口，例如：node server.mjs --port 8766`);
    process.exit(1);
  }
  console.error(err);
  process.exit(1);
});

server.listen(port, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${port}/`;
  console.log(`\n  万境纪元 · MYRIAD EPOCH\n  本地地址：${url}\n  按 Ctrl+C 结束服务器。\n`);
  if (openFlag) {
    try {
      if (process.platform === 'win32') spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
      else if (process.platform === 'darwin') spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
      else spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
    } catch { /* 浏览器未能自动打开时仍可手动复制地址 */ }
  }
});
