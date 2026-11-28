// DREAMR — 9. szakasz, T04: rögzített mérési környezet lassú hálózathoz.
// Statikus kiszolgáló, ami a GitHub Pages-hez hasonlóan tömörít (gzip), és a Lighthouse „lassú 4G” profilját
// utánozza: 150 ms késleltetés kérésenként, összesen 1,6 Mbit/s (≈ 200 KB/s) közös sávszélesség.
// Futtatás:  node tools/slow-server.mjs [port=5180] [latencyMs=150] [kbps=1600]
// Korlát: a külső források (Google Fonts, jsDelivr) nem ezen a szerveren jönnek, így azokat nem lassítja.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { extname, join, normalize } from 'node:path';

const [port = 5180, latency = 150, kbps = 1600] = process.argv.slice(2).map(Number);
const ROOT = process.cwd(), BYTES_PER_MS = kbps * 1000 / 8 / 1000;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.webp': 'image/webp' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
let linkFreeAt = 0;   // közös „vezeték”: a válaszok egymás után férnek ki a sávszélességen
async function send(res, body) {
  const start = Math.max(Date.now(), linkFreeAt), dur = body.length / BYTES_PER_MS;
  linkFreeAt = start + dur;
  await sleep(start + dur - Date.now());
  res.end(body);
}
createServer(async (req, res) => {
  const t0 = Date.now();
  await sleep(latency);
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path.endsWith('/')) path += 'index.html';
  const file = normalize(join(ROOT, path));
  if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
  try {
    if (!(await stat(file)).isFile()) throw new Error('nem fájl');
    let body = await readFile(file); const type = TYPES[extname(file)] || 'application/octet-stream';
    const headers = { 'Content-Type': type, 'Cache-Control': 'no-store' };
    if (/text|json|javascript|svg/.test(type) && /gzip/.test(req.headers['accept-encoding'] || '')) { body = gzipSync(body, { level: 9 }); headers['Content-Encoding'] = 'gzip'; }
    res.writeHead(200, headers); await send(res, body);
    console.log(`${String(Date.now() - t0).padStart(5)} ms  ${String(body.length).padStart(7)} B  ${path}`);
  } catch { res.writeHead(404).end('nincs'); }
}).listen(port, () => console.log(`Lassú kiszolgáló: http://localhost:${port}  (késleltetés ${latency} ms, ${kbps} kbit/s)`));
