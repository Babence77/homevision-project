// DREAMR — AI-látvány: ELHELYEZÉS MEGJELÖLÉSE a szobafotókon (helyi oldal, csak ezen a gépen).
// Futtatás:  node tools/ai-jelolo.mjs        → megnyílik a böngészőben: http://127.0.0.1:5190   (más port: --port=5191)
// 1) Padló: a fotón egy rácsot illesztesz a padlóhoz (4 sarok) → ebből a kamera nézőszöge és a perspektíva.
//    Kameramagasság-csúszka + 205 cm-es mérőrúd (ajtómagasság), hogy a lépték is stimmeljen.
// 2) Bútorok: kattintásra a bútor VALÓDI MÉRETŰ 3D dobozként áll a padlón (pl. 231×93×85 cm), a fotó perspektívájában;
//    húzással mozgatható, a függőleges tengelye körül forgatható (fogantyú / csúszka / Q, E). A nyíl jelöli az elejét.
// Mentéskor:
//   - a fotó .json-jába: floor (a padló beállítása) és marks (bútoronként a dobozok helye + a körvonaluk a fotón),
//   - .ai-proba/kepek/jeloles/<fotó>.orig.png  — a fotó helyesen elforgatva, metaadatok nélkül (ezt kapja a modell, erre illesztünk vissza),
//   - .ai-proba/kepek/jeloles/<fotó>.guide.jpg — elhelyezési vázlat: a fotó a színes, számozott 3D dobozokkal (a modell 2. képe).
// Semmi nem megy ki az internetre; a szerver csak erről a gépről érhető el.
import { createServer } from 'node:http';
import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exec } from 'node:child_process';
process.chdir(join(dirname(fileURLToPath(import.meta.url)), '..'));
const { planFor, cleanMark, cleanFloor } = await import('./ai-terv.mjs');

const DIR = '.ai-proba/kepek', OUT = join(DIR, 'jeloles'), PORT = +((process.argv.find(a => a.startsWith('--port=')) || '').slice(7) || 5190);
const photos = async () => (await readdir(DIR)).filter(f => /\.(jpe?g|png|webp)$/i.test(f)).sort();
const base = f => f.replace(/\.[^.]+$/, '');
const send = (res, code, body, type = 'application/json; charset=utf-8') => { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(body); };
const readBody = req => new Promise((ok, bad) => { const parts = []; let n = 0;
  req.on('data', c => { n += c.length; if (n > 60e6) { bad(new Error('túl nagy')); req.destroy(); } else parts.push(c); });
  req.on('end', () => ok(Buffer.concat(parts).toString('utf8'))); req.on('error', bad); });
const dataUrl = (s, type) => { const p = `data:${type};base64,`; if (typeof s !== 'string' || !s.startsWith(p)) throw new Error('hibás kép'); return Buffer.from(s.slice(p.length), 'base64'); };
const r3 = v => Math.round(v * 1000) / 1000, r1 = v => Math.round(v * 10) / 10;

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x'), list = await photos();
    if (req.method === 'GET' && url.pathname === '/') return send(res, 200, PAGE, 'text/html; charset=utf-8');
    if (req.method === 'GET' && url.pathname === '/api/photos') {
      const out = [];
      for (const f of list) {
        const jf = join(DIR, base(f) + '.json'); if (!existsSync(jf)) continue;
        const cfg = JSON.parse(await readFile(jf, 'utf8'));
        out.push({ file: f, room: cfg.room, style: cfg.style, len: cfg.len, wid: cfg.wid, marks: cfg.marks || {}, floor: cleanFloor(cfg.floor), saved: existsSync(join(OUT, base(f) + '.guide.jpg')),
          items: planFor(cfg).map(it => ({ slot: it.slot, no: it.no, name: it.name, kind: it.kind, qty: it.qty, w: it.w, d: it.d, h: it.h, hex: it.hex, color: it.color, image: it.image })) });
      }
      return send(res, 200, JSON.stringify(out));
    }
    if (req.method === 'GET' && url.pathname.startsWith('/kep/')) {
      const f = decodeURIComponent(url.pathname.slice(5)); if (!list.includes(f)) return send(res, 404, 'nincs');
      return send(res, 200, await readFile(join(DIR, f)), /\.png$/i.test(f) ? 'image/png' : /\.webp$/i.test(f) ? 'image/webp' : 'image/jpeg');
    }
    if (req.method === 'POST' && url.pathname === '/api/save') {
      const b = JSON.parse(await readBody(req)); if (!list.includes(b.file)) return send(res, 400, '{"error":"ismeretlen fotó"}');
      const jf = join(DIR, base(b.file) + '.json'), cfg = JSON.parse(await readFile(jf, 'utf8')), marks = {};
      for (const [k, m] of Object.entries(b.marks || {})) { const c = /^[a-z0-9_.-]+$/i.test(k) && cleanMark(m); if (!c) continue;
        marks[k] = c.d3 ? { box: c.box.map(r3), poly: c.poly.map(p => p.map(r3)), d3: { inst: c.d3.inst.map(i => ({ x: r1(i.x), y: r1(i.y), yaw: r1(i.yaw) })) } }
          : c.angle ? { box: c.box.map(r3), angle: r1(c.angle), poly: c.poly.map(p => p.map(r3)) } : c.box.map(r3); }
      cfg.marks = marks;
      const fl = cleanFloor(b.floor); if (fl) cfg.floor = { quad: fl.quad.map(p => p.map(r3)), camH: Math.round(fl.camH), f: fl.f == null ? null : r3(fl.f) };
      await mkdir(OUT, { recursive: true });
      await writeFile(join(OUT, base(b.file) + '.orig.png'), dataUrl(b.orig, 'image/png'));
      await writeFile(join(OUT, base(b.file) + '.guide.jpg'), dataUrl(b.guide, 'image/jpeg'));
      await writeFile(jf, JSON.stringify(cfg, null, 1));
      console.log(`Mentve: ${b.file} — ${Object.keys(marks).length} bútor${fl ? ', padló beállítva' : ''}`);
      return send(res, 200, JSON.stringify({ ok: true, marks: Object.keys(marks).length }));
    }
    send(res, 404, '{"error":"nincs ilyen"}');
  } catch (e) { send(res, 500, JSON.stringify({ error: e.message })); }
});
// ha a port foglalt (pl. még fut egy régebbi jelölőoldal), a következő szabad portot használjuk
let port = PORT;
server.on('error', e => { if (e.code === 'EADDRINUSE' && port < PORT + 10) { console.log(`Az ${port}-es port foglalt (valószínűleg még fut egy régebbi jelölőoldal egy másik terminálban — azt Ctrl+C-vel leállíthatod). Próbálom: ${port + 1}`); server.listen(++port, '127.0.0.1'); } else { console.error('Nem indul: ' + e.message); process.exit(1); } });
server.listen(port, '127.0.0.1');
server.on('listening', () => {
  const u = `http://127.0.0.1:${port}`;
  console.log(`Jelölő oldal: ${u}   (leállítás: Ctrl+C)`);
  if (!process.argv.includes('--no-open') && process.platform === 'win32') exec(`start "" "${u}"`);
});

// ---------------- az oldal (a böngészőben fut) ----------------
// A kliens kódjában nincs visszafelé idézőjel és dollár-kapcsos zárójel (ez a szöveg egy sablon-szövegben van).
const PAGE = `<!doctype html><html lang="hu"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>DREAMR — bútorok elhelyezése a fotón</title>
<style>
*{box-sizing:border-box}body{font:14px/1.45 system-ui,sans-serif;margin:0;background:#faf7f1;color:#1c1915}
header{padding:10px 16px;border-bottom:1px solid #e5ddcf;background:#fff;display:flex;gap:8px;flex-wrap:wrap;align-items:center}
header h1{font-size:16px;margin:0 12px 0 0}.tab{border:1px solid #d9cfbf;background:#fff;border-radius:8px;padding:5px 10px;cursor:pointer}.tab.on{background:#1c1915;color:#fff}
.tab .ok{color:#2e9d43;margin-left:4px}.tab.on .ok{color:#8fe39f}
main{display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:16px;padding:16px}
#stage{position:relative;justify-self:center;user-select:none;touch-action:none}#stage img{display:block;max-width:100%;max-height:calc(100vh - 110px);border-radius:8px}
#ov{position:absolute;inset:0;cursor:crosshair}#ov.mv{cursor:move}#ov.rt{cursor:grab}
aside{background:#fff;border:1px solid #e5ddcf;border-radius:12px;padding:12px;align-self:start}
.steps{display:flex;gap:6px;margin-bottom:10px}.steps button{flex:1;padding:8px;border-radius:9px;border:1px solid #d9cfbf;background:#fff;cursor:pointer;font-weight:700}.steps button.on{background:#1c1915;color:#fff}
.it{display:grid;grid-template-columns:28px 44px 1fr;gap:8px;align-items:center;padding:8px;border-radius:10px;border:2px solid transparent;cursor:pointer;margin-bottom:4px}
.it.sel{border-color:#1c1915;background:#faf7f1}.no{width:26px;height:26px;border-radius:6px;color:#fff;font-weight:800;display:grid;place-items:center}
.it img{width:44px;height:44px;object-fit:contain;background:#fff;border:1px solid #eee;border-radius:6px}.it small{color:#6b6258}
.st{font-size:12px}.st.ok{color:#2e7d32}.st.no-m{color:#9c4430}.st.old{color:#8a6d00}.del{border:0;background:none;color:#9c4430;cursor:pointer;font-size:12px;padding:0}
.help{background:#fff8e6;border:1px solid #f0dfb2;border-radius:10px;padding:10px;font-size:13px;margin-bottom:10px}
.ctl{margin:0 0 10px}.ctl input[type=range]{width:100%}.ctl small{color:#6b6258}
button.save{width:100%;padding:11px;font-weight:800;font-size:15px;border-radius:10px;border:0;background:#1c1915;color:#fff;cursor:pointer;margin-top:8px}
#msg{margin-top:8px;font-size:13px;min-height:1.4em}
</style>
<header><h1>Bútorok elhelyezése a fotón</h1><span id="tabs"></span></header>
<main><div id="stage"><img id="ph" alt=""><canvas id="ov"></canvas></div>
<aside>
<div class="steps"><button id="m-floor">1. Padló</button><button id="m-items">2. Bútorok</button></div>
<div id="p-floor">
 <div class="help"><b>A padló beállítása</b> (fotónként egyszer — ettől lesz pontos a bútorok mérete és iránya):<br>
 <b>1.</b> Húzd a sárga keret <b>4 sarkát</b> úgy, hogy a <b>szaggatott meghosszabbításai</b> pontosan a <b>fal és a padló találkozási vonalain</b> fussanak (pl. hátsó fal alja, oldalfal / konyhaszekrény alja). A rács vonalai a padlódeszkákkal legyenek párhuzamosak. Minél hosszabb vonalra illeszted, annál pontosabb.<br>
 <b>2.</b> Válaszd ki, milyen kamerával készült a fotó.<br>
 <b>3.</b> Kattints egy <b>ajtó aljához</b> a padlón: ott megjelenik a 205 cm-es mérőrúd. A tetején lévő <b>fehér kört húzd az ajtó tetejéhez</b> — ebből lesz a kameramagasság.</div>
 <div class="ctl"><label><b>Kamera:</b> <select id="lens"><option value="auto">Automatikus (a sárga keretből)</option><option value="0.75">Normál kamera (1×)</option><option value="0.37">Nagylátószögű (0,5×)</option><option value="kezi">Kézi beállítás</option></select></label>
  <input id="fov" type="range" min="0.25" max="1.6" step="0.01"><small id="finfo"></small></div>
 <div class="ctl"><label><b>Kameramagasság:</b> <span id="camv"></span> cm<input id="cam" type="range" min="60" max="250" step="1"></label></div>
 <div class="ctl" id="chk" style="background:#f3efe7;border-radius:8px;padding:8px;font-size:13px"></div>
</div>
<div id="p-items" style="display:none">
 <div class="help"><b>Bútorok:</b> válaszd ki a bútort a listában, és <b>kattints a padlóra</b>, ahova kerüljön — valódi méretű 3D dobozként jelenik meg. <b>Húzással</b> mozgathatod; a <b>fehér körrel</b> (a nyíl végén) vagy a csúszkával / <b>Q</b>, <b>E</b> billentyűvel forgathatod. A <b>nyíl a bútor eleje</b> (ülőfelület, ajtók, képernyő felőli oldal). Több darabnál (pl. 4 szék) mindegyik külön doboz.</div>
 <div class="ctl" id="rot" style="display:none"><label><b>Forgatás:</b> <span id="rotv"></span>°<input id="rotr" type="range" min="-180" max="180" step="1"></label></div>
 <div id="items"></div>
</div>
<button class="save" id="save">Mentés</button><div id="msg"></div></aside></main>
<script>
var data = [], cur = 0, sel = 0, inst = 0, mode = 'floor', drag = null;
var $ = function (id) { return document.getElementById(id); }, ph = $('ph'), ov = $('ov'), ctx = ov.getContext('2d');
var DEF_QUAD = [[0.12, 0.96], [0.88, 0.96], [0.72, 0.62], [0.28, 0.62]];

// ---------- geometria: homográfia (egységnégyzet → a rács 4 sarka) és a kamera ----------
function solve(A, b) { var n = b.length, i, j, k; for (i = 0; i < n; i++) { var p = i; for (k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k;
  var t = A[i]; A[i] = A[p]; A[p] = t; t = b[i]; b[i] = b[p]; b[p] = t; if (Math.abs(A[i][i]) < 1e-12) return null;
  for (k = i + 1; k < n; k++) { var c = A[k][i] / A[i][i]; for (j = i; j < n; j++) A[k][j] -= c * A[i][j]; b[k] -= c * b[i]; } }
  var x = new Array(n); for (i = n - 1; i >= 0; i--) { var s = b[i]; for (j = i + 1; j < n; j++) s -= A[i][j] * x[j]; x[i] = s / A[i][i]; } return x; }
function homog(dst) { var src = [[0, 0], [1, 0], [1, 1], [0, 1]], A = [], b = [];
  for (var i = 0; i < 4; i++) { var x = src[i][0], y = src[i][1], u = dst[i][0], v = dst[i][1];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v); }
  return solve(A, b); }
var dot = function (a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }, len = function (a) { return Math.sqrt(dot(a, a)); };
var mul = function (a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }, add = function (a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; };
var cross = function (a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; };
// cam: a padló-rácsból a kamera (fókusz, helyzet) — W, H: a rajzfelület mérete képpontban
function cam(fl, W, H) {
  var cx = W / 2, cy = H / 2, L = Math.max(W, H), q = fl.quad.map(function (p) { return [p[0] * W - cx, p[1] * H - cy]; }), h = homog(q);
  if (!h) return null;
  var fAuto = null, f2 = (Math.abs(h[6]) > 1e-9 && Math.abs(h[7]) > 1e-9) ? -(h[0] * h[1] + h[3] * h[4]) / (h[6] * h[7]) : -1;
  if (f2 > 0 && Math.sqrt(f2) > 0.2 * L && Math.sqrt(f2) < 3 * L) fAuto = Math.sqrt(f2) / L;
  var f = (fl.f != null ? fl.f : (fAuto || 0.55)) * L;
  var a1 = [h[0] / f, h[3] / f, h[6]], a2 = [h[1] / f, h[4] / f, h[7]], a3 = [h[2] / f, h[5] / f, 1];
  var lam = 1 / len(a1); if (lam * a3[2] < 0) lam = -lam;
  var r1 = mul(a1, lam), r2 = mul(a2, lam); r2 = add(r2, mul(r1, -dot(r1, r2))); r2 = mul(r2, 1 / len(r2));
  var r3 = cross(r1, r2), t = mul(a3, lam), up = dot(r3, t) < 0 ? r3 : mul(r3, -1), hU = Math.abs(dot(r3, t)), s = fl.camH / hU;
  var C = { f: f, fAuto: fAuto, W: W, H: H };
  C.proj = function (X, Y, Z) { var P = add(t, add(mul(r1, X / s), add(mul(r2, Y / s), mul(up, Z / s)))); if (P[2] < 1e-3) return null; return [f * P[0] / P[2] + cx, f * P[1] / P[2] + cy]; };
  C.toFloor = function (x, y) { var d = [(x - cx) / f, (y - cy) / f, 1], den = dot(d, up); if (Math.abs(den) < 1e-9) return null;
    var mu = dot(t, up) / den; if (mu <= 0) return null; var Q = add(mul(d, mu), mul(t, -1)); return [s * dot(Q, r1), s * dot(Q, r2)]; };
  var F = mul(up, dot(t, up)), QF = add(F, mul(t, -1)); C.foot = [s * dot(QF, r1), s * dot(QF, r2)];
  return C; }

// ---------- bútorok mint dobozok ----------
function hOf(it) { return it.h || (/rug|carpet/i.test(it.kind) ? 1 : /sofa/i.test(it.kind) ? 85 : 75); }
function corners3(it, I) { var w = it.w || 50, d = it.d || 50, h = hOf(it), a = I.yaw * Math.PI / 180, co = Math.cos(a), si = Math.sin(a), out = [];
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (c) { var lx = c[0] * w / 2, ly = c[1] * d / 2; out.push([I.x + lx * co - ly * si, I.y + lx * si + ly * co]); });
  return { base: out, h: h, front: [-si, co], c: [I.x, I.y], d: d }; }
function projBox(C, it, I) { var b = corners3(it, I), lo = [], hi = [];
  for (var i = 0; i < 4; i++) { var p = C.proj(b.base[i][0], b.base[i][1], 0), q = C.proj(b.base[i][0], b.base[i][1], b.h); if (!p || !q) return null; lo.push(p); hi.push(q); }
  var fc = [b.c[0] + b.front[0] * b.d / 2, b.c[1] + b.front[1] * b.d / 2], tip = [fc[0] + b.front[0] * 40, fc[1] + b.front[1] * 40], hd = [fc[0] + b.front[0] * 62, fc[1] + b.front[1] * 62];
  return { lo: lo, hi: hi, fc: C.proj(fc[0], fc[1], 0), tip: C.proj(tip[0], tip[1], 0), hd: C.proj(hd[0], hd[1], 0) }; }
function hull(P) { P = P.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }); if (P.length < 3) return P;
  var cr = function (o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }, lo = [], up = [], i;
  for (i = 0; i < P.length; i++) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], P[i]) <= 0) lo.pop(); lo.push(P[i]); }
  for (i = P.length - 1; i >= 0; i--) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], P[i]) <= 0) up.pop(); up.push(P[i]); }
  up.pop(); lo.pop(); return lo.concat(up); }
function inPoly(P, x, y) { var c = false; for (var i = 0, j = P.length - 1; i < P.length; j = i++) { var xi = P[i][0], yi = P[i][1], xj = P[j][0], yj = P[j][1];
  if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }

// ---------- adatok ----------
fetch('/api/photos').then(function (r) { return r.json(); }).then(function (d) {
  d.forEach(function (p) { p.floorSet = !!p.floor; p.floor = p.floor || { quad: DEF_QUAD.map(function (q) { return q.slice(); }), camH: 140, f: null }; p.pole = null;
    var M = {}; for (var k in p.marks) { var m = p.marks[k]; M[k] = m && m.d3 ? { inst: m.d3.inst } : { legacy: m }; } p.marks = M; });
  data = d; if (!d.length) { $('items').textContent = 'Nincs fotó (.json-nal) a .ai-proba/kepek mappában.'; return; } show(0); });
function P() { return data[cur]; }
function show(i) { cur = i; sel = 0; inst = 0; var p = P();
  $('tabs').innerHTML = data.map(function (x, k) { return '<button class="tab' + (k === i ? ' on' : '') + '" data-k="' + k + '">' + x.file.replace(/[.][^.]+$/, '') + (x.saved ? '<span class="ok">✓</span>' : '') + '</button>'; }).join('');
  setMode(p.floorSet ? 'items' : 'floor');
  ph.onload = function () { ov.width = ph.clientWidth; ov.height = ph.clientHeight; draw(); }; ph.src = '/kep/' + encodeURIComponent(p.file); $('msg').textContent = ''; }
$('tabs').onclick = function (e) { var b = e.target.closest('.tab'); if (b) show(+b.dataset.k); };
addEventListener('resize', function () { ov.width = ph.clientWidth; ov.height = ph.clientHeight; draw(); });
function setMode(m) { mode = m; $('m-floor').className = m === 'floor' ? 'on' : ''; $('m-items').className = m === 'items' ? 'on' : '';
  $('p-floor').style.display = m === 'floor' ? '' : 'none'; $('p-items').style.display = m === 'items' ? '' : 'none'; if (m === 'items') P().floorSet = true; ctlSync(); list(); draw(); }
$('m-floor').onclick = function () { setMode('floor'); }; $('m-items').onclick = function () { setMode('items'); };
function ctlSync() { var p = P(), fl = p.floor, W = ov.width || 800, H = ov.height || 600; $('cam').value = fl.camH; $('camv').textContent = Math.round(fl.camH);
  var C = cam(fl, W, H), fv = fl.f != null ? fl.f : (C && C.fAuto) || 0.55;
  $('lens').value = fl.f == null ? 'auto' : Math.abs(fl.f - 0.75) < 0.005 ? '0.75' : Math.abs(fl.f - 0.37) < 0.005 ? '0.37' : 'kezi'; $('fov').value = fv;
  $('finfo').textContent = fl.f == null ? (C && C.fAuto ? 'kiszámolva: ' + C.fAuto.toFixed(2) + ' (' + lensTxt(C.fAuto) + ')' : 'nem számolható ebből a keretből — alapérték; válaszd ki a kamerát') : 'látószög: ' + fv.toFixed(2) + ' (' + lensTxt(fv) + ')';
  var q = C && fl.quad.map(function (v) { return C.toFloor(v[0] * W, v[1] * H); }), ok = q && q.every(Boolean);
  var wq = ok ? Math.round(Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1])) : 0, dq = ok ? Math.round(Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1])) : 0, far = ok ? Math.round(Math.hypot(q[3][0] - C.foot[0], q[3][1] - C.foot[1]) / 10) * 10 : 0;
  $('chk').innerHTML = ok ? '<b>Ellenőrzés:</b> a sárga keret a padlón kb. <b>' + wq + ' × ' + dq + ' cm</b>; a kamera <b>' + Math.round(fl.camH) + ' cm</b> magasan, a keret hátsó sarka kb. ' + far + ' cm-re tőle.' + (p.pole ? '' : '<br>Még nincs mérőrúd: kattints egy ajtó aljához.') + '<br><small>Ha ezek a méretek nagyon eltérnek a valóságtól (a szoba ' + (p.len ? p.len + ' × ' + p.wid + ' m' : 'méreténél') + '), a sárga keret nincs pontosan a vonalakon.</small>' : 'A sárga keretet a padlóra tedd (a horizont alá).'; }
function lensTxt(v) { return v < 0.5 ? 'nagylátószög, 0,5×' : v < 0.95 ? 'normál, 1×' : 'teleobjektív, 2× vagy több'; }
$('lens').onchange = function () { var fl = P().floor, v = $('lens').value; if (v === 'auto') fl.f = null; else if (v === 'kezi') { var C = cam(fl, ov.width, ov.height); fl.f = +$('fov').value || (C && C.fAuto) || 0.55; } else fl.f = +v; ctlSync(); draw(); };
$('cam').oninput = function () { var p = P(), W = ov.width, H = ov.height, C = cam(p.floor, W, H), b = p.pole && C && C.proj(p.pole[0], p.pole[1], 0);
  p.floor.camH = +$('cam').value; var C2 = cam(p.floor, W, H); if (b && C2) p.pole = C2.toFloor(b[0], b[1]) || p.pole; ctlSync(); draw(); };
$('fov').oninput = function () { P().floor.f = +$('fov').value; ctlSync(); draw(); };
function list() { var p = P();
  $('items').innerHTML = p.items.map(function (it, k) { var m = p.marks[it.slot];
    var st = m && m.inst ? '<span class="st ok">✓ elhelyezve</span> <button class="del" data-del="' + it.slot + '">törlés</button>' : m && m.legacy ? '<span class="st old">régi keret — kattints a padlóra az új elhelyezéshez</span> <button class="del" data-del="' + it.slot + '">törlés</button>' : '<span class="st no-m">nincs elhelyezve</span>';
    return '<div class="it' + (k === sel ? ' sel' : '') + '" data-k="' + k + '"><div class="no" style="background:' + it.hex + '">' + it.no + '</div><img src="' + it.image + '" referrerpolicy="no-referrer"><div><b>' + it.name + '</b>' + (it.qty > 1 ? ' — ' + it.qty + ' db' : '') + '<br><small>' + it.w + '×' + it.d + '×' + hOf(it) + ' cm</small><br>' + st + '</div></div>'; }).join('');
  var m = p.marks[p.items[sel] && p.items[sel].slot]; $('rot').style.display = m && m.inst ? '' : 'none';
  if (m && m.inst && m.inst[inst]) { $('rotr').value = Math.round(m.inst[inst].yaw); $('rotv').textContent = Math.round(m.inst[inst].yaw); } }
$('items').onclick = function (e) { var d = e.target.dataset.del; if (d) { delete P().marks[d]; list(); draw(); return; } var r = e.target.closest('.it'); if (r) { sel = +r.dataset.k; inst = 0; list(); draw(); } };
function selInst() { var p = P(), m = p.items[sel] && p.marks[p.items[sel].slot]; return m && m.inst ? m.inst[inst] || null : null; }
$('rotr').oninput = function () { var I = selInst(); if (!I) return; I.yaw = +$('rotr').value; $('rotv').textContent = I.yaw; draw(); };
addEventListener('keydown', function (e) { var I = selInst(); if (!I || mode !== 'items' || (e.key !== 'q' && e.key !== 'e' && e.key !== 'Q' && e.key !== 'E')) return;
  I.yaw = ((I.yaw + (e.key.toLowerCase() === 'e' ? 5 : -5)) + 540) % 360 - 180; list(); draw(); });

// ---------- rajz ----------
function drawBoxes(c, C, guide) { var p = P(), lw = Math.max(2, Math.round(C.W / 300)), fs = Math.max(13, Math.round(C.W / 42));
  var all = []; p.items.forEach(function (it, k) { var m = p.marks[it.slot]; if (!m || !m.inst) return;
    m.inst.forEach(function (I, j) { var B = projBox(C, it, I); if (B) all.push({ it: it, k: k, j: j, B: B, depth: -(B.lo[0][1] + B.lo[2][1]) }); }); });
  all.sort(function (a, b) { return a.depth - b.depth; });
  all.forEach(function (o) { var B = o.B, it = o.it, poly = function (pts) { c.beginPath(); pts.forEach(function (q, i) { if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }); c.closePath(); };
    c.fillStyle = it.hex + '30'; poly(B.lo); c.fill();
    for (var i = 0; i < 4; i++) { var j = (i + 1) % 4; poly([B.lo[i], B.lo[j], B.hi[j], B.hi[i]]); c.fillStyle = it.hex + '1e'; c.fill(); }
    poly(B.hi); c.fillStyle = it.hex + '38'; c.fill();
    c.strokeStyle = it.hex; c.lineWidth = lw; poly(B.lo); c.stroke(); poly(B.hi); c.stroke(); for (i = 0; i < 4; i++) { c.beginPath(); c.moveTo(B.lo[i][0], B.lo[i][1]); c.lineTo(B.hi[i][0], B.hi[i][1]); c.stroke(); }
    // az eleje: vastag alsó él + nyíl a padlón
    c.lineWidth = lw * 2.5; c.beginPath(); c.moveTo(B.lo[3][0], B.lo[3][1]); c.lineTo(B.lo[2][0], B.lo[2][1]); c.stroke();
    if (B.fc && B.tip) { c.lineWidth = lw * 1.5; c.beginPath(); c.moveTo(B.fc[0], B.fc[1]); c.lineTo(B.tip[0], B.tip[1]); c.stroke();
      var ang = Math.atan2(B.tip[1] - B.fc[1], B.tip[0] - B.fc[0]), al = Math.max(8, lw * 4); c.beginPath(); c.moveTo(B.tip[0], B.tip[1]);
      c.lineTo(B.tip[0] - al * Math.cos(ang - 0.5), B.tip[1] - al * Math.sin(ang - 0.5)); c.lineTo(B.tip[0] - al * Math.cos(ang + 0.5), B.tip[1] - al * Math.sin(ang + 0.5)); c.closePath(); c.fillStyle = it.hex; c.fill(); }
    if (!guide && o.k === sel && o.j === inst && B.hd) { c.beginPath(); c.arc(B.hd[0], B.hd[1], 8, 0, 7); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 3; c.strokeStyle = it.hex; c.stroke(); }
  });
  // a feliratok a végén (ne takarják ki a dobozok); lapos bútornál (szőnyeg) az elülső élnél, különben a doboz tetejénél; egymást ne fedjék
  var used = [];
  all.forEach(function (o) { if (o.j !== 0) return; var B = o.B, it = o.it, flat = hOf(it) < 5, label = guide ? it.no + ' ' + it.kind : it.no + ' ' + it.name.split(',')[0];
    var anchor = flat ? B.lo.reduce(function (a, q) { return q[1] > a[1] ? q : a; }) : B.hi.reduce(function (a, q) { return q[1] < a[1] ? q : a; });
    c.font = '800 ' + fs + 'px system-ui,sans-serif'; var tw = c.measureText(label).width + fs * 0.6, th = fs * 1.3, x = Math.max(0, Math.min(C.W - tw, anchor[0] - tw / 2)), y = flat ? Math.min(C.H, anchor[1] + th + 4) : Math.max(th, anchor[1] - 6);
    for (var n = 0; n < 12 && used.some(function (u) { return x < u[0] + u[2] && x + tw > u[0] && y - th < u[1] && y > u[1] - u[3]; }); n++) y = flat ? y + th + 2 : y - th - 2;
    y = Math.max(th, Math.min(C.H, y)); used.push([x, y, tw, th]);
    c.fillStyle = it.hex; c.fillRect(x, y - th, tw, th); c.fillStyle = '#fff'; c.fillText(label, x + fs * 0.3, y - fs * 0.32); }); }
function drawLegacy(c, W, H) { var p = P(); p.items.forEach(function (it) { var m = p.marks[it.slot]; if (!m || !m.legacy) return; var L = m.legacy, pts = Array.isArray(L) ? [[L[0], L[1]], [L[2], L[1]], [L[2], L[3]], [L[0], L[3]]] : L.poly || [];
  c.setLineDash([6, 5]); c.strokeStyle = it.hex; c.lineWidth = 2; c.beginPath(); pts.forEach(function (q, i) { if (i) c.lineTo(q[0] * W, q[1] * H); else c.moveTo(q[0] * W, q[1] * H); }); c.closePath(); c.stroke(); c.setLineDash([]); }); }
function drawFloor(c, C) { var p = P(), W = C.W, H = C.H, q = p.floor.quad.map(function (v) { return [v[0] * W, v[1] * H]; });
  var fp = q.map(function (v) { return C.toFloor(v[0], v[1]); }).filter(Boolean); if (fp.length === 4) {
    var xs = fp.map(function (v) { return v[0]; }), ys = fp.map(function (v) { return v[1]; }), x0 = Math.floor(Math.min.apply(0, xs) / 50) * 50 - 50, x1 = Math.max.apply(0, xs) + 50, y0 = Math.floor(Math.min.apply(0, ys) / 50) * 50 - 50, y1 = Math.max.apply(0, ys) + 50, yTop = Math.min.apply(0, q.map(function (v) { return v[1]; })) - 0.04 * H;
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1;
    var seg = function (ax, ay, bx, by) { var n = 30, prev = null; c.beginPath(); for (var i = 0; i <= n; i++) { var r = C.proj(ax + (bx - ax) * i / n, ay + (by - ay) * i / n, 0);
      if (r && r[0] > -W && r[0] < 2 * W && r[1] > yTop && r[1] < 2 * H) { if (prev) c.lineTo(r[0], r[1]); else c.moveTo(r[0], r[1]); prev = r; } else prev = null; } c.stroke(); };
    for (var x = x0; x <= x1; x += 50) seg(x, y0, x, y1); for (var y = y0; y <= y1; y += 50) seg(x0, y, x1, y); }
  c.setLineDash([10, 7]); c.strokeStyle = 'rgba(255,204,0,.9)'; c.lineWidth = 1.5;
  for (var e = 0; e < 4; e++) { var A = q[e], Bq = q[(e + 1) % 4], dx = Bq[0] - A[0], dy = Bq[1] - A[1]; c.beginPath(); c.moveTo(A[0] - dx * 30, A[1] - dy * 30); c.lineTo(Bq[0] + dx * 30, Bq[1] + dy * 30); c.stroke(); }
  c.setLineDash([]);
  c.strokeStyle = '#ffcc00'; c.lineWidth = 3; c.beginPath(); q.forEach(function (v, i) { if (i) c.lineTo(v[0], v[1]); else c.moveTo(v[0], v[1]); }); c.closePath(); c.stroke();
  q.forEach(function (v) { c.beginPath(); c.arc(v[0], v[1], 9, 0, 7); c.fillStyle = '#ffcc00'; c.fill(); c.strokeStyle = '#1c1915'; c.lineWidth = 2; c.stroke(); });
  if (p.pole) { var a = C.proj(p.pole[0], p.pole[1], 0), b = C.proj(p.pole[0], p.pole[1], 205); if (a && b) { c.strokeStyle = '#fff'; c.lineWidth = 5; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
    c.strokeStyle = '#d32f2f'; c.lineWidth = 2; for (var z = 0; z <= 200; z += 50) { var m = C.proj(p.pole[0], p.pole[1], z); if (m) { c.beginPath(); c.moveTo(m[0] - 7, m[1]); c.lineTo(m[0] + 7, m[1]); c.stroke(); } }
    c.font = '700 13px system-ui'; c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 3; c.strokeText('205 cm (ajtó)', b[0] + 12, b[1] + 4); c.fillText('205 cm (ajtó)', b[0] + 12, b[1] + 4);
    c.beginPath(); c.arc(b[0], b[1], 8, 0, 7); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = '#d32f2f'; c.lineWidth = 3; c.stroke(); } } }
function draw() { var W = ov.width, H = ov.height; ctx.clearRect(0, 0, W, H); if (!W) return; var C = cam(P().floor, W, H); drawLegacy(ctx, W, H);
  if (C) { if (mode === 'floor') drawFloor(ctx, C); drawBoxes(ctx, C, false); } }

// ---------- egér ----------
function pos(e) { var r = ov.getBoundingClientRect(); return [Math.max(0, Math.min(r.width, e.clientX - r.left)), Math.max(0, Math.min(r.height, e.clientY - r.top))]; }
function hitBox(C, x, y) { var p = P(), best = null; p.items.forEach(function (it, k) { var m = p.marks[it.slot]; if (!m || !m.inst) return;
  m.inst.forEach(function (I, j) { var B = projBox(C, it, I); if (B && inPoly(hull(B.lo.concat(B.hi)), x, y)) { var dpt = B.lo[0][1] + B.lo[2][1]; if (!best || dpt > best.d) best = { k: k, j: j, d: dpt }; } }); }); return best; }
ov.onpointerdown = function (e) { var q = pos(e), W = ov.width, H = ov.height, p = P(), C = cam(p.floor, W, H); ov.setPointerCapture(e.pointerId); if (!C && mode !== 'floor') return;
  if (mode === 'floor') { if (p.pole && C) { var pt = C.proj(p.pole[0], p.pole[1], 205); if (pt && Math.hypot(pt[0] - q[0], pt[1] - q[1]) < 14) { drag = { t: 'poletop' }; return; } }
    for (var i = 0; i < 4; i++) { var v = p.floor.quad[i]; if (Math.hypot(v[0] * W - q[0], v[1] * H - q[1]) < 16) { drag = { t: 'corner', i: i }; return; } }
    var f = C && C.toFloor(q[0], q[1]); if (f) { p.pole = f; drag = { t: 'pole' }; draw(); } return; }
  var I = selInst(), it = p.items[sel];
  if (I) { var B = projBox(C, it, I); if (B && B.hd && Math.hypot(B.hd[0] - q[0], B.hd[1] - q[1]) < 14) { drag = { t: 'rot', I: I }; return; } }
  var hb = hitBox(C, q[0], q[1]);
  if (hb) { sel = hb.k; inst = hb.j; var I2 = selInst(), f0 = C.toFloor(q[0], q[1]); drag = { t: 'move', I: I2, off: f0 ? [I2.x - f0[0], I2.y - f0[1]] : [0, 0] }; list(); draw(); return; }
  var fp = C.toFloor(q[0], q[1]); if (!fp || !it) return;
  var m = p.marks[it.slot];
  if (m && m.inst) { var I3 = m.inst[inst] || m.inst[0]; I3.x = fp[0]; I3.y = fp[1]; drag = { t: 'move', I: I3, off: [0, 0] }; draw(); return; }
  var dx = C.foot[0] - fp[0], dy = C.foot[1] - fp[1], yaw = Math.round(Math.atan2(-dx, dy) * 180 / Math.PI), n = Math.max(1, it.qty || 1), a = yaw * Math.PI / 180, step = (it.w || 50) + 15, arr = [];
  for (var k2 = 0; k2 < n; k2++) { var o = (k2 - (n - 1) / 2) * step; arr.push({ x: fp[0] + o * Math.cos(a), y: fp[1] + o * Math.sin(a), yaw: yaw }); }
  p.marks[it.slot] = { inst: arr }; inst = 0; drag = { t: 'move', I: arr[0], off: [0, 0], all: n > 1 ? arr.map(function (z) { return [z.x - fp[0], z.y - fp[1]]; }) : null, arr: arr }; list(); draw(); };
ov.onpointermove = function (e) { var q = pos(e), W = ov.width, H = ov.height, p = P(), C = cam(p.floor, W, H);
  if (!drag) { if (mode !== 'items' || !C) { ov.className = ''; return; } var I = selInst(), B = I && projBox(C, p.items[sel], I);
    ov.className = B && B.hd && Math.hypot(B.hd[0] - q[0], B.hd[1] - q[1]) < 14 ? 'rt' : hitBox(C, q[0], q[1]) ? 'mv' : ''; return; }
  if (drag.t === 'corner') { p.floor.quad[drag.i] = [q[0] / W, q[1] / H]; ctlSync(); draw(); return; }
  if (drag.t === 'poletop' && C && p.pole) { var keep = p.floor.camH, best = null;   // a rúd padlóhelye a kameramagasságtól függ → a képpontot tartjuk
    var base = C.proj(p.pole[0], p.pole[1], 0);
    for (var hh = 40; hh <= 300; hh++) { p.floor.camH = hh; var C2 = cam(p.floor, W, H), pf = C2 && base && C2.toFloor(base[0], base[1]), tp = pf && C2.proj(pf[0], pf[1], 205);
      if (tp && (!best || Math.abs(tp[1] - q[1]) < best.e)) best = { h: hh, e: Math.abs(tp[1] - q[1]), pf: pf }; }
    if (best) { p.floor.camH = best.h; p.pole = best.pf; } else p.floor.camH = keep; ctlSync(); draw(); return; }
  if (!C) return; var f = C.toFloor(q[0], q[1]); if (!f) return;
  if (drag.t === 'pole') p.pole = f;
  else if (drag.t === 'rot') { var d = [f[0] - drag.I.x, f[1] - drag.I.y], y = Math.round(Math.atan2(-d[0], d[1]) * 180 / Math.PI); drag.I.yaw = e.shiftKey ? Math.round(y / 15) * 15 : y; list(); }
  else if (drag.all) drag.arr.forEach(function (z, i) { z.x = f[0] + drag.all[i][0]; z.y = f[1] + drag.all[i][1]; });
  else { drag.I.x = f[0] + drag.off[0]; drag.I.y = f[1] + drag.off[1]; }
  draw(); };
ov.onpointerup = function () { if (!drag) return; var placed = drag.arr; drag = null; var p = P();
  if (placed) { var nx = p.items.findIndex(function (it) { var m = p.marks[it.slot]; return !m || !m.inst; }); if (nx >= 0) { sel = nx; inst = 0; } }
  list(); draw(); };

// ---------- mentés ----------
$('save').onclick = function () { var p = P(), W0 = ph.naturalWidth, H0 = ph.naturalHeight, k = Math.min(1, 2048 / Math.max(W0, H0));
  var W = Math.round(W0 * k), H = Math.round(H0 * k), c = document.createElement('canvas'); c.width = W; c.height = H; var g = c.getContext('2d');
  g.drawImage(ph, 0, 0, W, H); var orig = c.toDataURL('image/png'), C = cam(p.floor, W, H), marks = {};
  p.items.forEach(function (it) { var m = p.marks[it.slot]; if (!m) return; if (m.legacy) { marks[it.slot] = m.legacy; return; } if (!C) return;
    var pts = []; m.inst.forEach(function (I) { var B = projBox(C, it, I); if (B) pts = pts.concat(B.lo, B.hi); }); if (pts.length < 3) return;
    var hl = hull(pts).map(function (v) { return [Math.max(-0.5, Math.min(1.5, v[0] / W)), Math.max(-0.5, Math.min(1.5, v[1] / H))]; }), cl = function (v) { return Math.max(0, Math.min(1, v)); };
    var bx = [cl(Math.min.apply(0, hl.map(function (v) { return v[0]; }))), cl(Math.min.apply(0, hl.map(function (v) { return v[1]; }))), cl(Math.max.apply(0, hl.map(function (v) { return v[0]; }))), cl(Math.max.apply(0, hl.map(function (v) { return v[1]; })))];
    if (bx[2] > bx[0] && bx[3] > bx[1]) marks[it.slot] = { box: bx, poly: hl, d3: { inst: m.inst } }; });
  // a vázlat: a 3D dobozok (a régi keretek is, szaggatott vonallal)
  if (C) drawBoxes(g, C, true); drawLegacy(g, W, H); var guide = c.toDataURL('image/jpeg', 0.9);
  $('msg').textContent = 'Mentés…';
  fetch('/api/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ file: p.file, orig: orig, guide: guide, marks: marks, floor: p.floorSet ? p.floor : null }) })
    .then(function (r) { return r.json(); }).catch(function (e) { return { error: e.message }; }).then(function (r) {
      if (r.ok) { p.saved = true; show(cur); $('msg').innerHTML = '✓ Mentve (' + r.marks + ' bútor).'; } else $('msg').textContent = 'Hiba: ' + r.error; }); };
</script></html>`;
