// DREAMR — AI-látványterv próbakör („bake-off”): melyik modell rakja be leghűebben a kiválasztott bútorokat egy szobafotóba?
//
// Előkészítés:
//   1. Tedd a szobafotókat ide: .ai-proba/kepek/  (jpg/png/webp, egyenként legfeljebb ~8 MB; emberek és személyes tárgyak nélkül)
//      Ez a mappa a .gitignore-ban van — a fotók SOHA nem kerülnek a repóba.
//   2. Futtasd szárazon (pénzbe nem kerül):  node tools/ai-bakeoff.mjs
//      → minden fotóhoz létrehoz egy azonos nevű .json-t (szoba, stílus, méret, berendezett-e) — ezt töltsd ki.
//   3. A Replicate API-kulcs CSAK a saját terminálodban, környezeti változóként (nem fájlba, nem chatbe):
//        PowerShell:  $env:REPLICATE_API_TOKEN = Read-Host "Replicate kulcs"
//   4. Éles futás:  node tools/ai-bakeoff.mjs --run [--models nano,seedream,flux] [--max 30] [--photos 02,04]
//      → .ai-proba/eredmeny/<időpont>/index.html : eredeti fotó + modellenként a kép, pontozólappal.
//
// Biztonság és költség: a futás előtt kiírja a tervezett hívások számát és a becsült költséget; --max fölött nem indul.
// A feltöltött szobafotókat a futás végén törli a Replicate-ről. A kulcsot sehol nem írja ki.
import { readdir, readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname, basename } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const DR = require('../catalog.js'), R = require('../recommendations.js');

const args = process.argv.slice(2);
const RUN = args.includes('--run');
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const MAX = +opt('--max', 30);
const ONLY = opt('--photos', '').split(',').map(x => x.trim()).filter(Boolean);
const WANT = opt('--models', 'nano,seedream,flux').split(',').map(s => s.trim());
const TOKEN = process.env.REPLICATE_API_TOKEN || '';
const DIR = '.ai-proba/kepek', OUT_ROOT = '.ai-proba/eredmeny';
const API = 'https://api.replicate.com/v1';
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Jelöltek: az első létező modellt használjuk a családból (a Replicate-en a nevek változhatnak).
// Becsült ár / kép (USD, 2026. novemberi árlisták alapján — tájékoztató; a valós díj a Replicate számláján).
const FAMILIES = {
  nano: { label: 'Google Nano Banana', candidates: [['google/nano-banana-pro', 0.15], ['google/nano-banana-2', 0.05], ['google/nano-banana', 0.04]] },
  seedream: { label: 'ByteDance Seedream', candidates: [['bytedance/seedream-5', 0.09], ['bytedance/seedream-4.5', 0.05], ['bytedance/seedream-4', 0.04]] },
  flux: { label: 'Black Forest Labs FLUX', candidates: [['black-forest-labs/flux-2-pro', 0.08], ['black-forest-labs/flux-2-flex', 0.08], ['black-forest-labs/flux-2-dev', 0.04]] }
};
const MAX_PRODUCTS = 6;   // 1 szobafotó + legfeljebb 6 bútor referenciaképe

// ---------- terv: ugyanazzal az ajánlóval, mint a tervező ----------
const RAW = JSON.parse(await readFile('data/catalog.json', 'utf8'));
const PRICES = JSON.parse(await readFile('prices.json', 'utf8'));
const CAT = DR.fromJSON(RAW, JSON.parse(await readFile('data/legacy-v1.json', 'utf8')));
const STORES = [...new Set(CAT.allItems().map(i => i.store))];
const STYLES = { modern: 'modern', skandinav: 'Scandinavian', minimalista: 'minimalist', japandi: 'Japandi', luxus: 'luxury', ipari: 'industrial' };
const ROOMS_EN = { nappali: 'living room', haloszoba: 'bedroom', etkezo: 'dining room', konyha: 'kitchen', dolgozo: 'home office', gyerek: "children's room" };
const DESC = JSON.parse(await readFile('tools/ai-leirasok.json', 'utf8'));
// a nagyobb referenciakép részletgazdagabb (JYSK: medium 600 px → large 1024 px)
const bigImage = u => String(u).replace('/getimage/wd3.medium/', '/getimage/wd3.large/');
const check = vid => PRICES.items[vid] || null;
function planFor(cfg) {
  const items = [];
  for (const slot of CAT.slotsFor(cfg.room, cfg.style)) {
    // "only": ha a fotón már megvan a berendezés egy része (pl. kész konyha), csak a felsorolt tételek kerülnek a képre
    if (Array.isArray(cfg.only) && !cfg.only.includes(slot.id)) continue;
    const r = R.recommend(slot, { stores: new Set(STORES), category: RAW.categories[slot.category],
      verified: o => { const c = check(o.vid); return !!(c && c.checkedAt && c.status !== 'gone'); }, fits: () => true });
    if (r.idx < 0) continue;
    const o = slot.options[r.idx], v = o.variant, D = v.dimensions;
    if (!v.image || !v.image.url || v.image.status !== 'verified') continue;           // csak ellenőrzött termékfotóval
    const plan = RAW.categories[slot.category] && RAW.categories[slot.category].plan;
    if (!plan && slot.category !== 'lamp') continue;                                   // díszek (párna, váza) most kimaradnak
    const cl = RAW.categories[slot.category].label || {};
    const qty = Math.max(1, RAW.categories[slot.category].planQty || 1);      // a tervező alapértéke (pl. 4 étkezőszék, 2 éjjeliszekrény)
    items.push({ slot: slot.id, name: v.name.hu, qty, kind: (cl.en || slot.category).toLowerCase(), store: o.store, image: bigImage(v.image.url), desc: DESC[o.vid] || '',
      w: D.width && D.width.value, d: D.depth && D.depth.value, h: D.height && D.height.status === 'verified' ? D.height.value : null,
      area: (D.width && D.width.value || 0) * (D.depth && D.depth.value || 0) });
  }
  return items.sort((a, b) => b.area - a.area).slice(0, MAX_PRODUCTS);
}
function promptFor(cfg, items) {
  const room = ROOMS_EN[cfg.room] || 'room', style = STYLES[cfg.style] || cfg.style;
  const list = items.map((it, i) => `image ${i + 2}: ${it.qty > 1 ? it.qty + ' × identical ' : ''}${it.kind} (${it.name}${it.desc ? ': ' + it.desc : ''}) — ${it.w} × ${it.d}${it.h ? ' × ' + it.h : ''} cm (width × depth${it.h ? ' × height' : ''})`).join('; ');
  return [
    `Edit image 1, a photo of a real ${room}.`,
    'Keep the room exactly as it is: same walls, windows, doors, radiators, floor, ceiling, light direction, camera position, perspective and image framing.',
    cfg.furnished ? 'First remove all existing furniture, rugs, decor and clutter from the room, then furnish it.'
      : Array.isArray(cfg.only) ? 'Everything already in the photo stays exactly as it is; only add the pieces listed below.' : 'Furnish the empty room.',
    `Use ONLY the furniture shown in the reference images, in a ${style} style, and reproduce each piece faithfully: the same shape, proportions, colour, material, fabric, legs and details as in its reference image.`,
    'Copy the construction of each piece exactly as in its reference image: the type and shape of the legs or base, side panels, frame, stretchers and edges, and the wood tone and grain. Do not simplify or replace them with generic parts.',
    `Reference furniture with real sizes: ${list}.`,
    `The room is ${cfg.len} m × ${cfg.wid} m with a ${cfg.hei} m ceiling (a standard door is about 205 cm high). Keep every piece at its real-world size relative to the room.`,
    `Arrange the pieces as a practical, realistic ${room}; keep doors and walkways clear.`,
    'Every piece stands on the floor in its own place: never put one piece of furniture on top of another (a TV unit stands on the floor against a wall, never on a sofa).',
    'The result must look like the same photograph taken from the same spot with the same lens: do not move the camera, do not redraw or restyle the room, the walls, the kitchen or the floor; only add the listed furniture.',
    'Keep every wall exactly as it is in the photo, including its colour, texture and any dark or patterned accent wall; never repaint a wall. Keep the existing decorations, plants, light fittings and switches. Keep the same framing: what is at the edges of the photo stays at the edges, do not zoom out or extend the picture.',
    'Do not add any other furniture, plants, artwork, people, text or watermark. Photorealistic interior photograph.',
    cfg.note ? String(cfg.note).slice(0, 400) : ''
  ].filter(Boolean).join(' ');
}

// ---------- Replicate ----------
const H = () => ({ Authorization: `Bearer ${TOKEN}` });
async function api(path, init = {}) {
  const r = await fetch(API + path, { ...init, headers: { ...H(), ...(init.headers || {}) } });
  const text = await r.text(); let body = null; try { body = JSON.parse(text); } catch { body = text; }
  if (!r.ok) throw new Error(`${init.method || 'GET'} ${path}: HTTP ${r.status} ${typeof body === 'object' ? (body.detail || body.title || '') : String(body).slice(0, 200)}`);
  return body;
}
async function resolveModel(fam) {
  for (const [id, price] of FAMILIES[fam].candidates) {
    try {
      const m = await api(`/models/${id}`);
      const schemas = (m.latest_version && m.latest_version.openapi_schema && m.latest_version.openapi_schema.components.schemas) || {};
      // A Cog-sémákban a felsorolások (pl. aspect_ratio értékei) gyakran hivatkozásként jönnek: {"allOf":[{"$ref":"#/components/schemas/aspect_ratio"}]}.
      // Feloldjuk őket, különben a képarány-beállítás csendben kimarad (a Nano Banana így négyzetes képet adott).
      const deref = p => { const r = p && ((p.allOf && p.allOf[0] && p.allOf[0].$ref) || p.$ref); if (!r) return p;
        const tgt = schemas[String(r).split('/').pop()]; return tgt ? { ...tgt, ...p, enum: p.enum || tgt.enum } : p; };
      const props = Object.fromEntries(Object.entries((schemas.Input && schemas.Input.properties) || {}).map(([k, p]) => [k, deref(p)]));
      const imgField = Object.entries(props).find(([k, p]) => p.type === 'array' && /image/i.test(k));
      if (!imgField) { console.log(`  ${id}: nincs több referenciaképes bemenete — kihagyva`); continue; }
      return { fam, id, price, props, imgField: imgField[0], maxImages: imgField[1].maxItems || null };
    } catch (e) { console.log(`  ${id}: ${e.message.includes('404') ? 'nem létezik' : e.message}`); }
  }
  return null;
}
const enumHas = (p, v) => p && Array.isArray(p.enum) && p.enum.includes(v);
// A fotó képaránya (JPEG SOF vagy PNG IHDR alapján) — a modell ugyanilyen arányú képet adjon, ne vágja négyzetesre
function imageSize(buf) {
  if (buf[0] === 0x89 && buf.toString('latin1', 1, 4) === 'PNG') return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
  let i = 2;
  while (i + 9 < buf.length && buf[i] === 0xFF) { const m = buf[i + 1], len = buf.readUInt16BE(i + 2);
    if (m >= 0xC0 && m <= 0xC3) return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) }; i += 2 + len; }
  return null;
}
// a modell által elfogadott „W:H” értékek közül a fotóhoz legközelebbi; ha nincs ilyen lista, a „match_input_image”
function aspectFor(P, size) {
  const p = P.aspect_ratio; if (!p || !Array.isArray(p.enum) || !size) return null;
  const want = size.w / size.h;
  const opts = p.enum.filter(v => /^\d+:\d+$/.test(v)).map(v => { const [a, b] = v.split(':').map(Number); return { v, d: Math.abs(Math.log((a / b) / want)) }; }).sort((x, y) => x.d - y.d);
  if (opts.length) return opts[0].v;
  return enumHas(p, 'match_input_image') ? 'match_input_image' : null;
}
function inputFor(model, prompt, images, size) {
  const P = model.props, input = { prompt, [model.imgField]: model.maxImages ? images.slice(0, model.maxImages) : images };
  const ar = aspectFor(P, size); if (ar) input.aspect_ratio = ar;
  if (enumHas(P.resolution, '2K')) input.resolution = '2K';
  if (enumHas(P.size, '2K')) input.size = '2K';
  if (enumHas(P.output_format, 'jpg')) input.output_format = 'jpg';
  if (P.safety_tolerance && typeof P.safety_tolerance.maximum === 'number') input.safety_tolerance = Math.min(2, P.safety_tolerance.maximum);
  return input;
}
// Adatvédelem: a JPEG metaadat-szegmenseinek (APP1: EXIF/GPS, XMP; APP13: IPTC) eltávolítása feltöltés előtt.
// Ha az EXIF szerint a kép elforgatva tárolódik (Orientation ≠ 1), figyelmeztetünk (a törlés után elfordulhat).
function stripJpegMeta(buf) {
  if (buf[0] !== 0xFF || buf[1] !== 0xD8) return { buf, removed: 0 };
  const parts = [buf.subarray(0, 2)]; let i = 2, removed = 0, rotated = false;
  while (i + 4 <= buf.length && buf[i] === 0xFF) {
    const m = buf[i + 1]; if (m === 0xDA || m === 0xD9) break;
    const len = buf.readUInt16BE(i + 2), seg = buf.subarray(i, i + 2 + len);
    if (m === 0xE1 || m === 0xED) {
      removed++;
      if (m === 0xE1 && seg.subarray(4, 8).toString() === 'Exif') {   // Orientation (0x0112) keresése az IFD0-ban
        const t = seg.subarray(10), le = t.toString('latin1', 0, 2) === 'II', r16 = o => le ? t.readUInt16LE(o) : t.readUInt16BE(o), r32 = o => le ? t.readUInt32LE(o) : t.readUInt32BE(o);
        try { const ifd = r32(4), n = r16(ifd); for (let k = 0; k < n; k++) { const e = ifd + 2 + k * 12; if (r16(e) === 0x0112 && r16(e + 8) !== 1) rotated = true; } } catch {}
      }
    } else parts.push(seg);
    i += 2 + len;
  }
  parts.push(buf.subarray(i));
  return { buf: Buffer.concat(parts), removed, rotated };
}
async function uploadFile(path) {
  let buf = await readFile(path); const ext = extname(path).slice(1).toLowerCase();
  if (ext === 'jpg' || ext === 'jpeg') { const s = stripJpegMeta(buf); buf = s.buf;
    if (s.removed) console.log(`  ${basename(path)}: metaadat (EXIF/GPS) eltávolítva feltöltés előtt${s.rotated ? ' — FIGYELEM: a kép elforgatva tárolt, az eredmény elfordulhat; mentsd el egyenesen' : ''}`); }
  const fd = new FormData(); fd.append('content', new Blob([buf], { type: ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg' }), basename(path).replace(/[^a-z0-9._-]/gi, '_'));
  const f = await api('/files', { method: 'POST', body: fd });
  return { id: f.id, url: f.urls && f.urls.get };
}
async function predict(model, input) {
  let p = await api(`/models/${model.id}/predictions`, { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'wait=60' }, body: JSON.stringify({ input }) });
  const t0 = Date.now();
  while (['starting', 'processing'].includes(p.status) && Date.now() - t0 < 300000) { await sleep(3000); p = await api(`/predictions/${p.id}`); }
  if (p.status !== 'succeeded') throw new Error(`${p.status}: ${String(p.error || '').slice(0, 300)}`);
  const url = Array.isArray(p.output) ? p.output[0] : p.output;
  return { url, seconds: Math.round((Date.now() - t0) / 1000), predictTime: p.metrics && p.metrics.predict_time };
}

// ---------- főprogram ----------
if (!existsSync(DIR)) await mkdir(DIR, { recursive: true });
const photos = (await readdir(DIR)).filter(f => /\.(jpe?g|png|webp)$/i.test(f)).filter(f => !ONLY.length || ONLY.some(p => f.startsWith(p))).sort();
if (!photos.length) { console.log(`Nincs fotó a ${DIR} mappában. Tedd ide a szobafotókat, majd futtasd újra.`); process.exit(0); }
const cases = [];
for (const f of photos) {
  const jf = join(DIR, f.replace(/\.[^.]+$/, '.json'));
  if (!existsSync(jf)) {
    await writeFile(jf, JSON.stringify({ room: 'nappali', style: 'skandinav', len: 4.2, wid: 3.6, hei: 2.7, furnished: false,
      _help: 'room: nappali|haloszoba|etkezo|konyha|dolgozo|gyerek · style: modern|skandinav|minimalista|japandi|luxus|ipari · méretek méterben · furnished: van-e már bútor a fotón' }, null, 1) + '\n');
    console.log(`Létrehozva: ${jf} — töltsd ki (szoba, stílus, méret, berendezett-e).`);
  }
  const cfg = JSON.parse(await readFile(jf, 'utf8'));
  const size = (await stat(join(DIR, f))).size;
  if (size > 8e6) { console.log(`Kihagyva (túl nagy, ${(size / 1e6).toFixed(1)} MB): ${f}`); continue; }
  const items = planFor(cfg);
  cases.push({ file: f, cfg, items, prompt: promptFor(cfg, items) });
}
console.log(`\nFotók: ${cases.length}`);
for (const c of cases) console.log(`- ${c.file}: ${c.cfg.room}/${c.cfg.style}, ${c.cfg.len}×${c.cfg.wid} m, ${c.cfg.furnished ? 'BERENDEZETT' : 'üres'} → ${c.items.map(i => i.name).join(' · ')}`);

if (args.includes('--prompts')) for (const c of cases) console.log(`\n[${c.file}]\n${c.prompt}`);
if (!TOKEN) { console.log('\nSzáraz futás: nincs REPLICATE_API_TOKEN. (Éles futáshoz lásd a fájl elején.)' + (args.includes('--prompts') ? '' : '\nMinta-utasítás (mind: --prompts):\n' + (cases[0] ? cases[0].prompt : ''))); process.exit(0); }
console.log('\nModellek feloldása…');
const models = [];
for (const fam of WANT) { if (!FAMILIES[fam]) continue; const m = await resolveModel(fam); if (m) { models.push(m); console.log(`  ${FAMILIES[fam].label}: ${m.id} (képbemenet: ${m.imgField}${m.maxImages ? ', max ' + m.maxImages : ''}, ~${m.price} $/kép)`); } }
if (!models.length) { console.log('\nEgyetlen modell sem érhető el (hibás kulcs vagy hálózati hiba — lásd fent). Nem indul el, semmi nem került pénzbe.'); process.exit(1); }
const calls = cases.length * models.length, est = cases.length * models.reduce((a, m) => a + m.price, 0);
console.log(`\nTervezett hívások: ${calls} · becsült költség: ~${est.toFixed(2)} $ (tájékoztató)`);
if (!RUN) { console.log('Ez csak előnézet. Indítás: node tools/ai-bakeoff.mjs --run'); process.exit(0); }
if (calls > MAX) { console.log(`Több hívás (${calls}), mint a --max (${MAX}). Nem indul.`); process.exit(1); }

const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19), OUT = join(OUT_ROOT, stamp);
await mkdir(OUT, { recursive: true });
const results = [], uploaded = [];
try {
  for (const c of cases) {
    const up = await uploadFile(join(DIR, c.file)); uploaded.push(up.id);
    await writeFile(join(OUT, c.file), await readFile(join(DIR, c.file)));
    const images = [up.url, ...c.items.map(i => i.image)];
    for (const m of models) {
      process.stdout.write(`${c.file} × ${m.id} … `);
      const row = { file: c.file, model: m.id, family: m.fam, prompt: c.prompt, items: c.items };
      try {
        const size = imageSize(await readFile(join(DIR, c.file))), inp = inputFor(m, c.prompt, images, size);
        if (inp.aspect_ratio) process.stdout.write(`[arány ${inp.aspect_ratio}${size ? `, fotó ${size.w}×${size.h}` : ''}] `);
        const r = await predict(m, inp);
        const img = await fetch(r.url); const out = `${c.file.replace(/\.[^.]+$/, '')}__${m.fam}.jpg`;
        await writeFile(join(OUT, out), Buffer.from(await img.arrayBuffer()));
        Object.assign(row, { output: out, seconds: r.seconds, predictTime: r.predictTime }); console.log(`kész (${r.seconds} mp)`);
      } catch (e) { row.error = e.message; console.log('HIBA: ' + e.message); }
      results.push(row);
      await writeFile(join(OUT, 'results.json'), JSON.stringify({ at: stamp, models: models.map(m => m.id), results }, null, 1));
    }
  }
} finally {
  for (const id of uploaded) { try { await api(`/files/${id}`, { method: 'DELETE' }); } catch (e) { console.log(`Figyelem: a feltöltött fotó (${id}) törlése nem sikerült: ${e.message}`); } }
  if (uploaded.length) console.log(`A feltöltött szobafotók törölve a Replicate-ről (${uploaded.length}).`);
}

// összehasonlító oldal pontozólappal (helyi fájl; a pontszámok a böngészőben maradnak)
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const CRIT = ['Bútorhűség (a választott termékek)', 'Méretarányok', 'A szoba szerkezete változatlan', 'Hibák (torzulás, plusz tárgy) — 5 = nincs', 'Összhatás'];
const html = `<!doctype html><html lang="hu"><meta charset="utf-8"><title>AI-látvány próbakör ${stamp}</title>
<style>body{font:14px/1.5 system-ui,sans-serif;margin:16px;background:#faf7f1;color:#1c1915}h2{margin-top:36px}.row{display:grid;grid-template-columns:repeat(${models.length + 1},1fr);gap:10px}
figure{margin:0;background:#fff;border:1px solid #e5ddcf;border-radius:10px;padding:8px}img{width:100%;border-radius:6px;cursor:zoom-in}figcaption{font-weight:600;margin:4px 0}
.refs img{width:72px;height:72px;object-fit:contain;background:#fff;border:1px solid #eee;margin:2px}table{border-collapse:collapse;margin-top:6px}td,th{border:1px solid #e5ddcf;padding:3px 6px;font-size:12px}select{font-size:12px}.err{color:#9c4430}</style>
<h1>AI-látvány próbakör — ${stamp}</h1><p>Pontozás 1–5 (5 a legjobb). A pontszámok ebben a böngészőben maradnak; a végén töltsd ki a szakaszjelentés táblázatát.</p>
${[...new Set(results.map(r => r.file))].map(file => { const rs = results.filter(r => r.file === file), c = cases.find(x => x.file === file);
  return `<h2>${esc(file)} — ${esc(c.cfg.room)}/${esc(c.cfg.style)}, ${c.cfg.len}×${c.cfg.wid} m, ${c.cfg.furnished ? 'berendezett' : 'üres'}</h2>
<div class="refs">${c.items.map(i => `<img src="${esc(i.image)}" title="${esc(i.name)} (${i.w}×${i.d} cm)" referrerpolicy="no-referrer">`).join('')}</div>
<div class="row"><figure><figcaption>Eredeti</figcaption><img src="${esc(file)}" onclick="open(this.src)"></figure>${rs.map(r => `<figure><figcaption>${esc(r.model)}${r.seconds ? ` · ${r.seconds} mp` : ''}</figcaption>${r.output ? `<img src="${esc(r.output)}" onclick="open(this.src)">` : `<p class="err">${esc(r.error)}</p>`}
<table>${CRIT.map((k, i) => `<tr><td>${esc(k)}</td><td><select data-k="${esc(file + '|' + r.model + '|' + i)}"><option></option>${[1, 2, 3, 4, 5].map(n => `<option>${n}</option>`).join('')}</select></td></tr>`).join('')}</table></figure>`).join('')}</div>`; }).join('')}
<script>document.querySelectorAll('select[data-k]').forEach(s=>{const k='ai-proba:'+s.dataset.k;try{s.value=localStorage.getItem(k)||''}catch(e){} s.onchange=()=>{try{localStorage.setItem(k,s.value)}catch(e){}}});</script></html>`;
// „Pontszámok másolása” gomb: a kitöltött pontszámok szövegként a vágólapra (a chatbe illeszthető)
const EXPORT = '<p><button id="exp" style="padding:8px 14px;font-weight:700;border-radius:8px;border:1px solid #7d5e32;background:#fff;cursor:pointer">📋 Pontszámok másolása</button> <span id="expMsg"></span></p><textarea id="expOut" style="width:100%;height:160px;display:none"></textarea>'
  + '<script>document.getElementById("exp").onclick=async()=>{const crit=["Bútorhűség","Arányok","Szoba változatlan","Hibák","Összhatás"],rows={};'
  + 'document.querySelectorAll("select[data-k]").forEach(s=>{const p=s.dataset.k.split("|");const k=p[0]+" | "+p[1];(rows[k]=rows[k]||[])[+p[2]]=s.value||"-";});'
  + 'const txt=Object.entries(rows).map(([k,v])=>k+": "+crit.map((c,i)=>c+" "+(v[i]||"-")).join(", ")).join("\\n");const o=document.getElementById("expOut");o.value=txt;o.style.display="block";'
  + 'try{await navigator.clipboard.writeText(txt);document.getElementById("expMsg").textContent="Vágólapra másolva — illeszd be a chatbe.";}catch(e){o.select();document.getElementById("expMsg").textContent="Jelöld ki a lenti szöveget (Ctrl+A, Ctrl+C), és illeszd be a chatbe.";}};</script>';
await writeFile(join(OUT, 'index.html'), html.replace('</html>', EXPORT + '</html>'));
console.log(`\nKész: ${join(OUT, 'index.html')}  (${results.filter(r => r.output).length}/${results.length} kép)`);
