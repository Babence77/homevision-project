// DREAMR — AI-látvány: ELHELYEZÉS MEGJELÖLÉSE a szobafotókon (helyi oldal, csak ezen a gépen).
// Futtatás:  node tools/ai-jelolo.mjs        → megnyílik a böngészőben: http://127.0.0.1:5190
// Minden fotón kijelölöd kerettel, hova kerüljön az egyes bútor. Mentéskor:
//   - a keretek a fotó .json-jába kerülnek (marks),
//   - .ai-proba/kepek/jeloles/<fotó>.orig.png  — a fotó helyesen elforgatva, metaadatok nélkül (ezt kapja a modell, erre illesztünk vissza),
//   - .ai-proba/kepek/jeloles/<fotó>.guide.jpg — elhelyezési vázlat: a fotó a színes, számozott keretekkel (a modell 2. képe).
// Semmi nem megy ki az internetre; a szerver csak erről a gépről érhető el.
import { createServer } from 'node:http';
import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exec } from 'node:child_process';
process.chdir(join(dirname(fileURLToPath(import.meta.url)), '..'));
const { planFor, cleanMark } = await import('./ai-terv.mjs');

const DIR = '.ai-proba/kepek', OUT = join(DIR, 'jeloles'), PORT = +((process.argv.find(a => a.startsWith('--port=')) || '').slice(7) || 5190);
const photos = async () => (await readdir(DIR)).filter(f => /\.(jpe?g|png|webp)$/i.test(f)).sort();
const base = f => f.replace(/\.[^.]+$/, '');
const send = (res, code, body, type = 'application/json; charset=utf-8') => { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(body); };
const readBody = req => new Promise((ok, bad) => { const parts = []; let n = 0;
  req.on('data', c => { n += c.length; if (n > 60e6) { bad(new Error('túl nagy')); req.destroy(); } else parts.push(c); });
  req.on('end', () => ok(Buffer.concat(parts).toString('utf8'))); req.on('error', bad); });
const dataUrl = (s, type) => { const p = `data:${type};base64,`; if (typeof s !== 'string' || !s.startsWith(p)) throw new Error('hibás kép'); return Buffer.from(s.slice(p.length), 'base64'); };

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x'), list = await photos();
    if (req.method === 'GET' && url.pathname === '/') return send(res, 200, PAGE, 'text/html; charset=utf-8');
    if (req.method === 'GET' && url.pathname === '/api/photos') {
      const out = [];
      for (const f of list) {
        const jf = join(DIR, base(f) + '.json'); if (!existsSync(jf)) continue;
        const cfg = JSON.parse(await readFile(jf, 'utf8'));
        out.push({ file: f, room: cfg.room, style: cfg.style, marks: cfg.marks || {}, saved: existsSync(join(OUT, base(f) + '.guide.jpg')),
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
      const r3 = v => Math.round(v * 1000) / 1000;
      for (const [k, m] of Object.entries(b.marks || {})) { const c = /^[a-z0-9_.-]+$/i.test(k) && cleanMark(m); if (!c) continue;
        marks[k] = c.angle ? { box: c.box.map(r3), angle: Math.round(c.angle * 10) / 10, poly: c.poly.map(p => p.map(r3)) } : c.box.map(r3); }
      cfg.marks = marks;
      await mkdir(OUT, { recursive: true });
      await writeFile(join(OUT, base(b.file) + '.orig.png'), dataUrl(b.orig, 'image/png'));
      await writeFile(join(OUT, base(b.file) + '.guide.jpg'), dataUrl(b.guide, 'image/jpeg'));
      await writeFile(jf, JSON.stringify(cfg, null, 1));
      console.log(`Mentve: ${b.file} — ${Object.keys(marks).length} keret`);
      return send(res, 200, JSON.stringify({ ok: true, marks: Object.keys(marks).length }));
    }
    send(res, 404, '{"error":"nincs ilyen"}');
  } catch (e) { send(res, 500, JSON.stringify({ error: e.message })); }
}).listen(PORT, '127.0.0.1', () => {
  const u = `http://127.0.0.1:${PORT}`;
  console.log(`Jelölő oldal: ${u}   (leállítás: Ctrl+C)`);
  if (!process.argv.includes('--no-open') && process.platform === 'win32') exec(`start "" "${u}"`);
});

const PAGE = `<!doctype html><html lang="hu"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>DREAMR — bútorok helyének megjelölése</title>
<style>
*{box-sizing:border-box}body{font:14px/1.45 system-ui,sans-serif;margin:0;background:#faf7f1;color:#1c1915}
header{padding:10px 16px;border-bottom:1px solid #e5ddcf;background:#fff;display:flex;gap:8px;flex-wrap:wrap;align-items:center}
header h1{font-size:16px;margin:0 12px 0 0}.tab{border:1px solid #d9cfbf;background:#fff;border-radius:8px;padding:5px 10px;cursor:pointer}.tab.on{background:#1c1915;color:#fff}
.tab .ok{color:#2e9d43;margin-left:4px}.tab.on .ok{color:#8fe39f}
main{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:16px;padding:16px}
#stage{position:relative;justify-self:center;user-select:none;touch-action:none}#stage img{display:block;max-width:100%;max-height:calc(100vh - 110px);border-radius:8px}
#ov{position:absolute;inset:0;cursor:crosshair}#ov.mv{cursor:move}#ov.rt{cursor:grab}
aside{background:#fff;border:1px solid #e5ddcf;border-radius:12px;padding:12px;align-self:start}
.it{display:grid;grid-template-columns:28px 44px 1fr;gap:8px;align-items:center;padding:8px;border-radius:10px;border:2px solid transparent;cursor:pointer;margin-bottom:4px}
.it.sel{border-color:#1c1915;background:#faf7f1}.no{width:26px;height:26px;border-radius:6px;color:#fff;font-weight:800;display:grid;place-items:center}
.it img{width:44px;height:44px;object-fit:contain;background:#fff;border:1px solid #eee;border-radius:6px}.it small{color:#6b6258}
.st{font-size:12px}.st.ok{color:#2e7d32}.st.no-m{color:#9c4430}.del{border:0;background:none;color:#9c4430;cursor:pointer;font-size:12px;padding:0}
.help{background:#fff8e6;border:1px solid #f0dfb2;border-radius:10px;padding:10px;font-size:13px;margin-bottom:10px}
button.save{width:100%;padding:11px;font-weight:800;font-size:15px;border-radius:10px;border:0;background:#1c1915;color:#fff;cursor:pointer;margin-top:8px}
#msg{margin-top:8px;font-size:13px;min-height:1.4em}
</style>
<header><h1>Bútorok helyének megjelölése</h1><span id="tabs"></span></header>
<main><div id="stage"><img id="ph" alt=""><canvas id="ov"></canvas></div>
<aside><div class="help"><b>Így jelölj:</b> válaszd ki a bútort a listában, majd <b>húzz egy keretet a fotón</b> oda, ahol állnia kell — <b>a padlótól a bútor tetejéig</b>, akkora méretben, amekkorának a képen látszania kell.<br>Több darabnál (pl. 4 szék) egy keretbe fogd az összeset (az asztal körül). Ha egy bútort nem jelölsz, az AI maga választ helyet.<br><b>Forgatás:</b> a kiválasztott bútor keretén fogd meg a felső kis kört és forgasd (vagy a csúszkával, ill. Q / E billentyűvel 5°-onként). A keret belsejét húzva <b>áthelyezheted</b>. Ferde keret = a bútor is úgy áll (a hosszabb oldala a keret hosszabb oldala mentén).</div>
<div id="rot" style="display:none;margin:0 0 10px"><label><b>Forgatás:</b> <span id="rotv">0°</span><br><input id="rotr" type="range" min="-90" max="90" step="1" value="0" style="width:100%"></label></div>
<div id="items"></div><button class="save" id="save">Mentés</button><div id="msg"></div></aside></main>
<script>
let data = [], cur = 0, sel = 0, drag = null;
const $ = id => document.getElementById(id), ph = $('ph'), ov = $('ov'), ctx = ov.getContext('2d');
fetch('/api/photos').then(r => r.json()).then(d => { d.forEach(p => { for (const k in p.marks) { const m = norm(p.marks[k]); if (m) p.marks[k] = m; else delete p.marks[k]; } }); data = d; if (!d.length) { $('items').textContent = 'Nincs fotó (.json-nal) a .ai-proba/kepek mappában.'; return; } show(0); });
function show(i) { cur = i; sel = 0; const p = data[i];
  $('tabs').innerHTML = data.map((x, k) => '<button class="tab' + (k === i ? ' on' : '') + '" data-k="' + k + '">' + x.file.replace(/\\.[^.]+$/, '') + (x.saved ? '<span class="ok">✓</span>' : '') + '</button>').join('');
  ph.onload = () => { ov.width = ph.clientWidth; ov.height = ph.clientHeight; draw(); }; ph.src = '/kep/' + encodeURIComponent(p.file); list(); $('msg').textContent = ''; }
$('tabs').onclick = e => { const b = e.target.closest('.tab'); if (b) show(+b.dataset.k); };
addEventListener('resize', () => { ov.width = ph.clientWidth; ov.height = ph.clientHeight; draw(); });
const norm = m => Array.isArray(m) ? { box: m, angle: 0 } : m && m.box ? { box: m.box, angle: +m.angle || 0 } : null;
function corners(m, W, H) { const b = m.box, cx = (b[0] + b[2]) / 2 * W, cy = (b[1] + b[3]) / 2 * H, hw = (b[2] - b[0]) / 2 * W, hh = (b[3] - b[1]) / 2 * H, a = m.angle * Math.PI / 180, co = Math.cos(a), si = Math.sin(a);
  return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([x, y]) => [cx + x * co - y * si, cy + x * si + y * co]); }
function handle(m, W, H) { const c = corners(m, W, H), mx = (c[0][0] + c[1][0]) / 2, my = (c[0][1] + c[1][1]) / 2, a = m.angle * Math.PI / 180; return [mx + 26 * Math.sin(a), my - 26 * Math.cos(a), mx, my]; }
function inside(m, W, H, x, y) { const P = corners(m, W, H); let c = false; for (let i = 0, j = 3; i < 4; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
function list() { const p = data[cur];
  $('items').innerHTML = p.items.map((it, k) => '<div class="it' + (k === sel ? ' sel' : '') + '" data-k="' + k + '"><div class="no" style="background:' + it.hex + '">' + it.no + '</div><img src="' + it.image + '" referrerpolicy="no-referrer"><div><b>' + it.name + '</b>' + (it.qty > 1 ? ' — ' + it.qty + ' db' : '') + '<br><small>' + it.w + '×' + it.d + (it.h ? '×' + it.h : '') + ' cm</small><br>' +
    (p.marks[it.slot] ? '<span class="st ok">✓ megjelölve' + (p.marks[it.slot].angle ? ' (' + Math.round(p.marks[it.slot].angle) + '°)' : '') + '</span> <button class="del" data-del="' + it.slot + '">törlés</button>' : '<span class="st no-m">nincs megjelölve</span>') + '</div></div>').join('');
  const m = p.marks[p.items[sel] && p.items[sel].slot]; $('rot').style.display = m ? '' : 'none'; if (m) { $('rotr').value = Math.max(-90, Math.min(90, Math.round(m.angle))); $('rotv').textContent = Math.round(m.angle) + '°'; } }
$('items').onclick = e => { const d = e.target.dataset.del; if (d) { delete data[cur].marks[d]; list(); draw(); return; } const r = e.target.closest('.it'); if (r) { sel = +r.dataset.k; list(); draw(); } };
$('rotr').oninput = () => { const p = data[cur], m = p.marks[p.items[sel].slot]; if (!m) return; m.angle = +$('rotr').value; $('rotv').textContent = m.angle + '°'; draw(); };
addEventListener('keydown', e => { const p = data[cur], m = p && p.items[sel] && p.marks[p.items[sel].slot]; if (!m || !/^[qe]$/i.test(e.key)) return;
  m.angle = Math.max(-180, Math.min(180, m.angle + (e.key.toLowerCase() === 'e' ? 5 : -5))); list(); draw(); });
function boxes(c, W, H, guide) { const p = data[cur], lw = Math.max(3, Math.round(W / 220));
  p.items.forEach((it, k) => { const m = p.marks[it.slot]; if (!m) return; const P = corners(m, W, H);
    c.beginPath(); P.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath();
    c.fillStyle = it.hex + (guide ? '33' : '2a'); c.fill(); c.strokeStyle = it.hex; c.lineWidth = lw; c.stroke();
    if (!guide && k === sel) { const [hx, hy, mx, my] = handle(m, W, H); c.beginPath(); c.moveTo(mx, my); c.lineTo(hx, hy); c.lineWidth = 2; c.stroke();
      c.beginPath(); c.arc(hx, hy, 8, 0, 7); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 3; c.stroke(); }
    const fs = Math.max(14, Math.round(W / 38)), label = guide ? it.no + ' ' + it.kind : it.no + ' ' + it.name.split(',')[0];
    const x = Math.max(0, Math.min(...P.map(q => q[0]))), y = Math.min(...P.map(q => q[1]));
    c.font = '800 ' + fs + 'px system-ui,sans-serif'; const tw = c.measureText(label).width + fs * 0.6;
    c.fillStyle = it.hex; c.fillRect(x, Math.max(0, y - fs * 1.3), tw, fs * 1.3); c.fillStyle = '#fff'; c.fillText(label, x + fs * 0.3, Math.max(fs * 1.0, y - fs * 0.3)); }); }
function draw() { ctx.clearRect(0, 0, ov.width, ov.height); boxes(ctx, ov.width, ov.height, false);
  if (drag && drag.mode === 'new') { const it = data[cur].items[sel]; ctx.setLineDash([8, 6]); ctx.strokeStyle = it.hex; ctx.lineWidth = 3; ctx.strokeRect(drag.x0, drag.y0, drag.x1 - drag.x0, drag.y1 - drag.y0); ctx.setLineDash([]); } }
const pos = e => { const r = ov.getBoundingClientRect(); return { x: Math.max(0, Math.min(r.width, e.clientX - r.left)), y: Math.max(0, Math.min(r.height, e.clientY - r.top)) }; };
const selMark = () => { const p = data[cur]; return p.items[sel] && p.marks[p.items[sel].slot]; };
ov.onpointerdown = e => { const q = pos(e), W = ov.width, H = ov.height, m = selMark(); ov.setPointerCapture(e.pointerId);
  if (m) { const [hx, hy] = handle(m, W, H);
    if (Math.hypot(q.x - hx, q.y - hy) < 14) { drag = { mode: 'rot', m }; return; }
    if (inside(m, W, H, q.x, q.y)) { drag = { mode: 'move', m, x: q.x, y: q.y, box: m.box.slice() }; return; } }
  drag = { mode: 'new', x0: q.x, y0: q.y, x1: q.x, y1: q.y }; };
ov.onpointermove = e => { const q = pos(e), W = ov.width, H = ov.height;
  if (!drag) { const m = selMark(); ov.className = !m ? '' : Math.hypot(q.x - handle(m, W, H)[0], q.y - handle(m, W, H)[1]) < 14 ? 'rt' : inside(m, W, H, q.x, q.y) ? 'mv' : ''; return; }
  if (drag.mode === 'new') { drag.x1 = q.x; drag.y1 = q.y; }
  else if (drag.mode === 'rot') { const b = drag.m.box, cx = (b[0] + b[2]) / 2 * W, cy = (b[1] + b[3]) / 2 * H;
    let a = Math.atan2(q.x - cx, cy - q.y) * 180 / Math.PI; if (!e.shiftKey) a = Math.round(a); else a = Math.round(a / 15) * 15; drag.m.angle = a; list(); }
  else { const dx = (q.x - drag.x) / W, dy = (q.y - drag.y) / H, b = drag.box, w = b[2] - b[0], h = b[3] - b[1];
    const x0 = Math.max(0, Math.min(1 - w, b[0] + dx)), y0 = Math.max(0, Math.min(1 - h, b[1] + dy)); drag.m.box = [x0, y0, x0 + w, y0 + h]; }
  draw(); };
ov.onpointerup = () => { if (!drag) return; const W = ov.width, H = ov.height, d = drag; drag = null;
  if (d.mode === 'new') { const b = [Math.min(d.x0, d.x1) / W, Math.min(d.y0, d.y1) / H, Math.max(d.x0, d.x1) / W, Math.max(d.y0, d.y1) / H];
    if ((b[2] - b[0]) * W > 12 && (b[3] - b[1]) * H > 12) { const p = data[cur], old = p.marks[p.items[sel].slot]; p.marks[p.items[sel].slot] = { box: b, angle: old ? old.angle : 0 };
      const next = p.items.findIndex(it => !p.marks[it.slot]); if (next >= 0) sel = next; } }
  list(); draw(); };
$('save').onclick = async () => { const p = data[cur], W0 = ph.naturalWidth, H0 = ph.naturalHeight, k = Math.min(1, 2048 / Math.max(W0, H0));
  const W = Math.round(W0 * k), H = Math.round(H0 * k), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.drawImage(ph, 0, 0, W, H); const orig = c.toDataURL('image/png'); boxes(g, W, H, true); const guide = c.toDataURL('image/jpeg', 0.9);
  $('msg').textContent = 'Mentés…';
  const r = await fetch('/api/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ file: p.file, orig, guide, marks: Object.fromEntries(Object.entries(p.marks).map(([k, m]) => [k, { box: m.box, angle: m.angle, poly: corners(m, W, H).map(([x, y]) => [x / W, y / H]) }])) }) }).then(r => r.json()).catch(e => ({ error: e.message }));
  if (r.ok) { p.saved = true; $('msg').innerHTML = '✓ Mentve (' + r.marks + ' keret).' + (cur < data.length - 1 ? ' Jöhet a következő fotó fent.' : ' Kész — bezárhatod ezt az oldalt.'); show(cur); $('msg').innerHTML = '✓ Mentve (' + r.marks + ' keret).'; }
  else $('msg').textContent = 'Hiba: ' + r.error; };
</script></html>`;
