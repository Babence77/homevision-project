// DREAMR — AI-látvány: BÚTORJELÖLŐK a szobafotókon (helyi oldal, csak ezen a gépen).
// Futtatás:  node tools/ai-jelolo.mjs        → megnyílik a böngészőben: http://127.0.0.1:5190   (más port: --port=5191)
// Használat: a listában kiválasztod a bútort, és a fotón a padlóra kattintasz, ahol a bútor KÖZEPE álljon → ott megjelenik
//   a jelölő (a bútor képe + a száma). A jelölőből induló nyíl mutatja, merre néz a bútor ELEJE; a nyíl végén lévő fehér
//   pöttyel fordítható. Nincs kalibrálás, nincs doboz: a méretet és a perspektívát a modell a termék valódi méretéből és a
//   fotóból adja; a helyet és az irányt a jelölő.
// Mentéskor:
//   - a fotó .json-jába: marks: { <bútor>: { pins: [{ x, y, dir }] } }  (x, y: a kép arányában, dir: fok, 0 = jobbra, 90 = a kamera felé)
//   - .ai-proba/kepek/jeloles/<fotó>.orig.png  — a fotó helyesen elforgatva, metaadatok nélkül (ezt kapja a modell, erre illesztünk vissza)
//   - .ai-proba/kepek/jeloles/<fotó>.guide.jpg — elhelyezési vázlat: a fotó a számozott, színes jelölőkkel és nyilakkal (a modell 2. képe)
// Semmi nem megy ki az internetre; a szerver csak erről a gépről érhető el.
import { createServer } from 'node:http';
import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exec } from 'node:child_process';
process.chdir(join(dirname(fileURLToPath(import.meta.url)), '..'));
const { planFor, cleanMark, noFront } = await import('./ai-terv.mjs');

const DIR = '.ai-proba/kepek', OUT = join(DIR, 'jeloles'), PORT = +((process.argv.find(a => a.startsWith('--port=')) || '').slice(7) || 5190);
const photos = async () => (await readdir(DIR)).filter(f => /\.(jpe?g|png|webp)$/i.test(f)).sort();
const base = f => f.replace(/\.[^.]+$/, '');
const send = (res, code, body, type = 'application/json; charset=utf-8') => { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(body); };
const readBody = req => new Promise((ok, bad) => { const parts = []; let n = 0;
  req.on('data', c => { n += c.length; if (n > 60e6) { bad(new Error('túl nagy')); req.destroy(); } else parts.push(c); });
  req.on('end', () => ok(Buffer.concat(parts).toString('utf8'))); req.on('error', bad); });
const dataUrl = (s, type) => { const p = `data:${type};base64,`; if (typeof s !== 'string' || !s.startsWith(p)) throw new Error('hibás kép'); return Buffer.from(s.slice(p.length), 'base64'); };
const r3 = v => Math.round(v * 1000) / 1000;
// rövid magyar név a listához és a „… felé néz” szöveghez: „BESTÅ TV-állvány, fehér” → „TV-állvány”
const shortHu = name => String(name).split(',')[0].replace(/^([A-ZÁÉÍÓÖŐÚÜŰÄÅØ0-9-]{2,}\s+)+/, '').trim() || name;

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x'), list = await photos();
    if (req.method === 'GET' && url.pathname === '/') return send(res, 200, PAGE, 'text/html; charset=utf-8');
    if (req.method === 'GET' && url.pathname === '/api/photos') {
      const out = [];
      for (const f of list) {
        const jf = join(DIR, base(f) + '.json'); if (!existsSync(jf)) continue;
        const cfg = JSON.parse(await readFile(jf, 'utf8')), marks = {};
        for (const [k, m] of Object.entries(cfg.marks || {})) { const c = cleanMark(m); if (c) marks[k] = c.pins ? { pins: c.pins } : { old: c.poly }; }
        out.push({ file: f, room: cfg.room, marks, saved: existsSync(join(OUT, base(f) + '.guide.jpg')),
          items: planFor(cfg).map(it => ({ slot: it.slot, no: it.no, name: it.name, hu: shortHu(it.name), kind: it.kind, qty: it.qty, w: it.w, d: it.d, hex: it.hex, image: it.image, noFront: noFront(it) })) });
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
      for (const [k, m] of Object.entries(b.marks || {})) { const c = /^[a-z0-9_.-]+$/i.test(k) && cleanMark(m); if (!c || !c.pins) continue;
        marks[k] = { pins: c.pins.map(p => ({ x: r3(p.x), y: r3(p.y), dir: Math.round(p.dir) })) }; }
      cfg.marks = marks; delete cfg.floor;   // a régi (keretes / 3D) jelölés helyére a jelölők kerülnek
      await mkdir(OUT, { recursive: true });
      await writeFile(join(OUT, base(b.file) + '.orig.png'), dataUrl(b.orig, 'image/png'));
      await writeFile(join(OUT, base(b.file) + '.guide.jpg'), dataUrl(b.guide, 'image/jpeg'));
      await writeFile(jf, JSON.stringify(cfg, null, 1));
      console.log(`Mentve: ${b.file} — ${Object.keys(marks).length} bútor megjelölve`);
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
main{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:16px;padding:16px}
#stage{position:relative;justify-self:center;user-select:none;touch-action:none;cursor:crosshair}#stage.none{cursor:default}
#stage img#ph{display:block;max-width:100%;max-height:calc(100vh - 110px);border-radius:8px;pointer-events:none}
#ov{position:absolute;inset:0;pointer-events:none}
.pin{position:absolute;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;border:4px solid;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.45);cursor:grab;touch-action:none}
.pin img{width:100%;height:100%;object-fit:contain;border-radius:50%;pointer-events:none}
.pin b{position:absolute;right:-9px;top:-9px;min-width:22px;height:22px;padding:0 4px;border-radius:11px;color:#fff;font:800 13px/22px system-ui;text-align:center;border:2px solid #fff;pointer-events:none}
.pin.sel{box-shadow:0 0 0 3px #fff,0 0 0 6px #1c1915,0 2px 8px rgba(0,0,0,.45)}
.hd{position:absolute;width:24px;height:24px;margin:-12px 0 0 -12px;border-radius:50%;background:#fff;border:4px solid;box-shadow:0 1px 5px rgba(0,0,0,.5);cursor:grab;touch-action:none}
#hint{position:absolute;left:50%;top:12px;transform:translateX(-50%);background:rgba(28,25,21,.85);color:#fff;padding:7px 14px;border-radius:20px;font-weight:600;pointer-events:none;white-space:nowrap}
#hint:empty{display:none}
aside{background:#fff;border:1px solid #e5ddcf;border-radius:12px;padding:12px;align-self:start}
.it{display:grid;grid-template-columns:46px 1fr auto;gap:10px;align-items:center;padding:8px;border-radius:10px;border:2px solid transparent;cursor:pointer;margin-bottom:4px}
.it:hover{background:#faf7f1}.it.sel{border-color:#1c1915;background:#faf7f1}
.th{position:relative;width:46px;height:46px;border-radius:50%;border:3px solid;background:#fff}.th img{width:100%;height:100%;object-fit:contain;border-radius:50%}
.th b{position:absolute;right:-7px;top:-7px;min-width:19px;height:19px;border-radius:10px;color:#fff;font:800 11px/19px system-ui;text-align:center;border:2px solid #fff}
.it small{color:#6b6258}.st{font-size:12px}.st.ok{color:#2e7d32}.st.no-m{color:#9c4430}.st.old{color:#8a6d00}
.del{border:0;background:none;color:#9c4430;cursor:pointer;font-size:18px;padding:4px 6px;border-radius:6px}.del:hover{background:#f6e3dd}
.help{background:#fff8e6;border:1px solid #f0dfb2;border-radius:10px;padding:10px 12px;font-size:13px;margin-bottom:10px}.help ol{margin:4px 0 4px;padding-left:18px}
button.save{width:100%;padding:11px;font-weight:800;font-size:15px;border-radius:10px;border:0;background:#1c1915;color:#fff;cursor:pointer;margin-top:8px}
#msg{margin-top:8px;font-size:13px;min-height:1.4em}
</style>
<header><h1>Bútorok elhelyezése a fotón</h1><span id="tabs"></span></header>
<main><div id="stage"><img id="ph" alt=""><canvas id="ov"></canvas><div id="pins"></div><div id="hint"></div></div>
<aside>
 <div class="help"><b>Így működik:</b><ol>
  <li>Válaszd ki a bútort a listában.</li>
  <li>Kattints a fotón a <b>padlóra</b>, oda, ahol a bútor <b>közepe</b> álljon.</li>
  <li>A nyíl mutatja, merre néz a bútor <b>eleje</b> (ülőfelület, ajtók, képernyő). Fordításhoz húzd a nyíl végén lévő <b>fehér pöttyöt</b>.</li>
 </ol><small>A jelölőt húzással áthelyezheted, a ✕ törli. A méretet nem kell beállítani: a gép a bútor valódi méretével rajzolja be.</small></div>
 <div id="items"></div>
 <button class="save" id="save">Mentés</button><div id="msg"></div></aside></main>
<script>
var data = [], cur = 0, sel = 0, inst = 0, drag = null;
var $ = function (id) { return document.getElementById(id); }, ph = $('ph'), ov = $('ov'), ctx = ov.getContext('2d'), stage = $('stage');
var ARROW = 70;   // a nyíl hossza a képernyőn (képpont)

// ---------- adatok ----------
fetch('/api/photos').then(function (r) { return r.json(); }).then(function (d) {
  data = d; if (!d.length) { $('items').textContent = 'Nincs fotó (.json-nal) a .ai-proba/kepek mappában.'; return; } show(0); });
function P() { return data[cur]; }
function nextFree() { return P().items.findIndex(function (o) { return (pinsOfIt(o) || []).length < (o.qty || 1); }); }
function pinsOfIt(it) { var m = P().marks[it.slot]; return m && m.pins ? m.pins : null; }
function show(i) { cur = i; inst = 0; var p = P();
  $('tabs').innerHTML = data.map(function (x, k) { return '<button class="tab' + (k === i ? ' on' : '') + '" data-k="' + k + '">' + x.file.replace(/[.][^.]+$/, '') + (x.saved ? '<span class="ok">✓</span>' : '') + '</button>'; }).join('');
  var nx = nextFree(); sel = nx >= 0 ? nx : 0;
  ph.onload = resize; if (ph.getAttribute('src') !== '/kep/' + encodeURIComponent(p.file)) ph.src = '/kep/' + encodeURIComponent(p.file); $('msg').textContent = ''; render(); }
$('tabs').onclick = function (e) { var b = e.target.closest('.tab'); if (b) show(+b.dataset.k); };
function resize() { ov.width = ph.clientWidth; ov.height = ph.clientHeight; render(); }
addEventListener('resize', resize);

// ---------- merre néz (ugyanaz a szabály, mint a modellnek küldött szövegben: ai-terv.mjs, facing) ----------
var isRug = function (it) { return /rug|carpet/i.test(it.kind); }, weak = function (it) { return /coffee|side table|dining chair/i.test(it.kind); };
function facing(it, p) { if (it.noFront) return ''; var a = p.dir * Math.PI / 180, d = [Math.cos(a), Math.sin(a)], best = null;
  P().items.forEach(function (o) { if (o === it || isRug(o)) return; (pinsOfIt(o) || []).forEach(function (q) { var v = [q.x - p.x, q.y - p.y], L = Math.hypot(v[0], v[1]); if (L < 0.02) return;
    var ang = Math.acos(Math.max(-1, Math.min(1, (v[0] * d[0] + v[1] * d[1]) / L))) * 180 / Math.PI, sc = ang + (weak(o) ? 30 : 0);
    if (ang < 35 && (!best || sc < best.sc)) best = { o: o, sc: sc }; }); });
  if (best) return '→ ' + best.o.hu + ' felé néz';
  var s = Math.sin(a), c = Math.cos(a); return s > 0.7 ? '→ a kamera felé néz' : s < -0.7 ? '→ háttal a kamerának, befelé néz' : c > 0 ? '→ jobbra néz' : '→ balra néz'; }
// új jelölő kezdő iránya: a kézenfekvő párja felé (kanapé/fotel → TV, TV → kanapé, étkezőszék → asztal), különben a kamera felé
function defaultDir(it, x, y) { var want = /sofa|armchair|^chair|lounge/i.test(it.kind) ? /tv/i : /tv/i.test(it.kind) ? /sofa/i : /dining chair/i.test(it.kind) ? /dining table|^table/i : /desk chair|office chair/i.test(it.kind) ? /desk/i : null;
  var t = null; if (want) P().items.forEach(function (o) { var q = pinsOfIt(o); if (!t && q && want.test(o.kind)) t = q[0]; });
  return t ? Math.round(Math.atan2((t.y - y) * ov.height, (t.x - x) * ov.width) * 180 / Math.PI) : 90; }

// ---------- lista ----------
function list() { var p = P();
  $('items').innerHTML = p.items.map(function (it, k) { var ps = pinsOfIt(it), m = p.marks[it.slot], n = ps ? ps.length : 0, q = it.qty || 1;
    // a kép szélére tett nagy bútor nem fér a képbe → a modell máshova teszi (2026-12-08: a kanapé a 95%-on, a modell középre vitte)
    var edge = n && !isRug(it) && (it.w || 0) >= 80 && ps.some(function (z) { return z.x < 0.1 || z.x > 0.9; });
    var st = n >= q ? '<span class="st ok">✓ elhelyezve</span>' + (it.noFront ? '' : '<br><small>' + facing(it, ps[0]) + '</small>')
      + (edge ? '<br><span class="st old">⚠ a kép szélén van: ' + it.w + ' cm széles, itt nem fér a képbe — húzd beljebb</span>' : '')
      : n ? '<span class="st old">' + n + ' / ' + q + ' elhelyezve — kattints a padlóra a következőhöz</span>'
      : m && m.old ? '<span class="st old">régi keret — tegyél le új jelölőt (mentéskor a régi törlődik)</span>'
      : '<span class="st no-m">' + (k === sel ? 'most: kattints a padlóra a fotón' : 'nincs elhelyezve') + '</span>';
    return '<div class="it' + (k === sel ? ' sel' : '') + '" data-k="' + k + '"><div class="th" style="border-color:' + it.hex + '"><img src="' + it.image + '" referrerpolicy="no-referrer" alt=""><b style="background:' + it.hex + '">' + it.no + '</b></div>'
      + '<div><b>' + it.hu + '</b>' + (q > 1 ? ' — ' + q + ' db' : '') + '<br>' + st + '</div>'
      + (n || (m && m.old) ? '<button class="del" title="jelölő törlése" data-del="' + it.slot + '">✕</button>' : '<span></span>') + '</div>'; }).join(''); }
$('items').onclick = function (e) { var d = e.target.closest('[data-del]'); if (d) { delete P().marks[d.dataset.del]; render(); return; }
  var r = e.target.closest('.it'); if (r) { sel = +r.dataset.k; inst = 0; $('msg').textContent = ''; render(); } };

// ---------- jelölők (DOM) és nyilak (vászon) ----------
function render() { if (!P()) return; list(); var p = P(), W = ov.width, H = ov.height, html = '';
  ctx.clearRect(0, 0, W, H);
  p.items.forEach(function (it) { var m = p.marks[it.slot]; if (m && m.old) drawOld(ctx, m.old, it.hex, W, H); });
  p.items.forEach(function (it, k) { (pinsOfIt(it) || []).forEach(function (q, j) { var x = q.x * W, y = q.y * H, on = k === sel && j === inst;
    if (!it.noFront) { drawArrow(ctx, x, y, q.dir, ARROW, it.hex, 4); var a = q.dir * Math.PI / 180;
      if (on) html += '<div class="hd" title="húzd: forgatás" data-hd="' + k + ',' + j + '" style="left:' + (x + Math.cos(a) * ARROW) + 'px;top:' + (y + Math.sin(a) * ARROW) + 'px;border-color:' + it.hex + '"></div>'; }
    html += '<div class="pin' + (on ? ' sel' : '') + '" data-pin="' + k + ',' + j + '" title="' + it.hu + '" style="left:' + x + 'px;top:' + y + 'px;border-color:' + it.hex + '"><img src="' + it.image + '" referrerpolicy="no-referrer" alt=""><b style="background:' + it.hex + '">' + it.no + '</b></div>'; }); });
  $('pins').innerHTML = html;
  var it = p.items[sel], n = it ? (pinsOfIt(it) || []).length : 0;
  $('hint').textContent = !it ? '' : n < (it.qty || 1) ? 'Kattints a padlóra: ide kerül — ' + it.hu + (it.qty > 1 ? ' (' + (n + 1) + '. / ' + it.qty + ')' : '') : (it.noFront ? 'Húzással áthelyezheted' : 'Húzd a fehér pöttyöt: a nyíl a bútor eleje felé mutasson') + (nextFree() >= 0 ? ' — a következő (' + p.items[nextFree()].hu + '): kattints a padlóra' : ' — minden a helyén: Mentés');
  stage.className = nextFree() >= 0 ? '' : 'none'; }
function drawArrow(c, x, y, dir, L, col, lw) { var a = dir * Math.PI / 180, ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L, hl = lw * 3.5;
  c.lineCap = 'round';
  [['#fff', lw + 4], [col, lw]].forEach(function (s) { c.strokeStyle = s[0]; c.lineWidth = s[1]; c.beginPath(); c.moveTo(x, y); c.lineTo(ex - Math.cos(a) * hl * 0.6, ey - Math.sin(a) * hl * 0.6); c.stroke(); });
  c.beginPath(); c.moveTo(ex, ey); c.lineTo(ex - hl * Math.cos(a - 0.45), ey - hl * Math.sin(a - 0.45)); c.lineTo(ex - hl * Math.cos(a + 0.45), ey - hl * Math.sin(a + 0.45)); c.closePath();
  c.fillStyle = col; c.strokeStyle = '#fff'; c.lineWidth = 2; c.fill(); c.stroke(); }
function drawOld(c, poly, col, W, H) { c.setLineDash([6, 5]); c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); poly.forEach(function (q, i) { if (i) c.lineTo(q[0] * W, q[1] * H); else c.moveTo(q[0] * W, q[1] * H); }); c.closePath(); c.stroke(); c.setLineDash([]); }

// ---------- egér / érintés ----------
function pos(e) { var r = ph.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))]; }
stage.onpointerdown = function (e) { var p = P(), q = pos(e), t; if (!p) return;
  if ((t = e.target.closest('[data-hd]'))) { var hk = t.dataset.hd.split(','); drag = { t: 'rot', pin: pinsOfIt(p.items[+hk[0]])[+hk[1]] }; stage.setPointerCapture(e.pointerId); return; }
  if ((t = e.target.closest('[data-pin]'))) { var pk = t.dataset.pin.split(','), pn = pinsOfIt(p.items[+pk[0]])[+pk[1]], cs = p.items[sel], csFree = cs && (pinsOfIt(cs) || []).length < (cs.qty || 1);
    // a sima kattintás (húzás nélkül) a jelölőn LETESZI az elhelyezendő bútort, ha a kiválasztott bútor még nincs a helyén, vagy ha a
    // jelölő a szőnyegé (a dohányzóasztal a szőnyegen áll); a húzás mindig a meglévő jelölőt mozgatja
    var tgt = csFree ? sel : nextFree(), wait = tgt >= 0 && tgt !== +pk[0] && (csFree || isRug(p.items[+pk[0]]));
    drag = { t: 'move', pin: pn, off: [pn.x - q[0], pn.y - q[1]], k: +pk[0], j: +pk[1], wait: wait ? q : null, tgt: tgt };
    if (!drag.wait) { sel = drag.k; inst = drag.j; render(); } stage.setPointerCapture(e.pointerId); $('msg').textContent = ''; return; }
  var it = p.items[sel]; if (!it) return; var m = p.marks[it.slot], ps = pinsOfIt(it) || [];
  if (ps.length >= (it.qty || 1)) {   // ez már a helyén van → a padlóra kattintás a következő jelöletlen bútort teszi le
    var nx = nextFree(); if (nx < 0) { $('msg').textContent = 'Minden bútor a helyén van. Húzással mozgathatod őket, utána: Mentés.'; return; }
    sel = nx; inst = 0; it = p.items[sel]; m = p.marks[it.slot]; ps = []; }
  var pin = { x: q[0], y: q[1], dir: ps.length ? ps[ps.length - 1].dir : defaultDir(it, q[0], q[1]) };   // több darabnál (pl. székek) az előzővel egy irányba
  ps.push(pin); p.marks[it.slot] = { pins: ps }; inst = ps.length - 1; $('msg').textContent = '';
  drag = { t: 'move', pin: pin, off: [0, 0], placed: true }; stage.setPointerCapture(e.pointerId); render(); };
stage.onpointermove = function (e) { if (!drag) return; var q = pos(e);
  if (drag.wait) { if (Math.hypot((q[0] - drag.wait[0]) * ov.width, (q[1] - drag.wait[1]) * ov.height) < 6) return; drag.wait = null; sel = drag.k; inst = drag.j; }
  if (drag.t === 'rot') { var a = Math.atan2((q[1] - drag.pin.y) * ov.height, (q[0] - drag.pin.x) * ov.width) * 180 / Math.PI; drag.pin.dir = e.shiftKey ? Math.round(a / 15) * 15 : Math.round(a); }
  else { drag.pin.x = Math.max(0, Math.min(1, q[0] + drag.off[0])); drag.pin.y = Math.max(0, Math.min(1, q[1] + drag.off[1])); }
  render(); };
stage.onpointerup = function (e) { if (!drag) return; var placed = drag.placed, p = P(), w = drag.wait, drag0 = drag; drag = null;
  if (w) { sel = drag0.tgt; var it0 = p.items[sel], ps0 = pinsOfIt(it0) || [], pin0 = { x: w[0], y: w[1], dir: ps0.length ? ps0[ps0.length - 1].dir : defaultDir(it0, w[0], w[1]) };
    ps0.push(pin0); p.marks[it0.slot] = { pins: ps0 }; inst = ps0.length - 1; placed = true; }
  // lerakás után: ha ebből a bútorból már mind a helyén van és NINCS eleje (szőnyeg, lámpa, asztal), rögtön a következő jelöletlen jön;
  // ha van eleje, kijelölve marad, hogy a nyilát be lehessen fordítani
  if (placed) { var it = p.items[sel], ps = pinsOfIt(it) || []; if (ps.length >= (it.qty || 1) && it.noFront) { var nx = nextFree(); if (nx >= 0) { sel = nx; inst = 0; } } }
  render(); };
addEventListener('keydown', function (e) { if ((e.key === 'Delete' || e.key === 'Backspace') && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { var it = P() && P().items[sel], ps = it && pinsOfIt(it);
  if (ps && ps[inst]) { ps.splice(inst, 1); if (!ps.length) delete P().marks[it.slot]; inst = 0; render(); } } });

// ---------- mentés: a fotó (orig) és a modellnek szóló vázlat (guide) ----------
// A vázlatra NEM tesszük a termékképeket (más szerverről jönnek, a vászon nem menthető velük), hanem számozott, színes pöttyöt,
// nyilat és rövid angol feliratot — a modell ezt érti a legjobban.
$('save').onclick = function () { var p = P(), W0 = ph.naturalWidth, H0 = ph.naturalHeight, k = Math.min(1, 2048 / Math.max(W0, H0));
  var W = Math.round(W0 * k), H = Math.round(H0 * k), c = document.createElement('canvas'); c.width = W; c.height = H; var g = c.getContext('2d');
  g.drawImage(ph, 0, 0, W, H); var orig = c.toDataURL('image/png'), marks = {}, R = Math.max(14, Math.round(W / 70)), fs = Math.round(R * 1.15);
  p.items.forEach(function (it) { var ps = pinsOfIt(it); if (!ps || !ps.length) return; marks[it.slot] = { pins: ps.map(function (q) { return { x: q.x, y: q.y, dir: q.dir }; }) };
    ps.forEach(function (q, j) { var x = q.x * W, y = q.y * H; if (!it.noFront) drawArrow(g, x, y, q.dir, R * 4.2, it.hex, Math.max(4, R / 3.5));
      g.beginPath(); g.arc(x, y, R, 0, 7); g.fillStyle = it.hex; g.fill(); g.lineWidth = Math.max(3, R / 5); g.strokeStyle = '#fff'; g.stroke();
      g.font = '800 ' + fs + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(String(it.no), x, y + 1);
      // a felirat a nyíllal ellentétes oldalra kerül (ne takarja a nyilat); elejük nélküli bútornál a pötty alá
      if (j === 0) { var lab = it.kind, tw = g.measureText(lab).width + fs * 0.7, th = fs * 1.35, a = it.noFront ? Math.PI / 2 : q.dir * Math.PI / 180 + Math.PI, ca = Math.cos(a), sa = Math.sin(a);
        var dd = R + 6 + Math.abs(ca) * tw / 2 + Math.abs(sa) * th / 2; if (it.noFront) a = Math.PI / 2;
        var lx = Math.max(0, Math.min(W - tw, x + ca * dd - tw / 2)), ly = Math.max(0, Math.min(H - th, y + sa * dd - th / 2));
        g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(lx, ly, tw, th); g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(lab, lx + fs * 0.35, ly + fs * 0.7); } }); });
  var guide = c.toDataURL('image/jpeg', 0.9), missing = p.items.filter(function (it) { return (pinsOfIt(it) || []).length < (it.qty || 1); });
  $('msg').textContent = 'Mentés…';
  fetch('/api/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ file: p.file, orig: orig, guide: guide, marks: marks }) })
    .then(function (r) { return r.json(); }).catch(function (e) { return { error: e.message }; }).then(function (r) {
      if (r.ok) { p.saved = true; for (var s in p.marks) if (!p.marks[s].pins) delete p.marks[s]; show(cur);
        $('msg').innerHTML = '✓ Mentve (' + r.marks + ' bútor).' + (missing.length ? ' <b>Nincs (teljesen) elhelyezve:</b> ' + missing.map(function (it) { return it.hu; }).join(', ') + ' — ezeknek a gép választ helyet.' : ' Mehet a próbakör.'); }
      else $('msg').textContent = 'Hiba: ' + r.error; }); };
</script></html>`;
