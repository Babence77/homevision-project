// DREAMR — AI-látványterv próbakör („bake-off”): melyik modell rakja be leghűebben a kiválasztott bútorokat egy szobafotóba?
//
// Előkészítés:
//   1. Tedd a szobafotókat ide: .ai-proba/kepek/  (jpg/png/webp, egyenként legfeljebb ~8 MB; emberek és személyes tárgyak nélkül)
//      Ez a mappa a .gitignore-ban van — a fotók SOHA nem kerülnek a repóba.
//   2. Futtasd szárazon (pénzbe nem kerül):  node tools/ai-bakeoff.mjs
//      → minden fotóhoz létrehoz egy azonos nevű .json-t (szoba, stílus, méret, berendezett-e) — ezt töltsd ki.
//   3. A Replicate API-kulcs CSAK a saját terminálodban, környezeti változóként (nem fájlba, nem chatbe):
//        PowerShell:  $env:REPLICATE_API_TOKEN = Read-Host "Replicate kulcs"
//   3b. (ajánlott) Elhelyezés megjelölése:  node tools/ai-jelolo.mjs  → a böngészőben a bútorokat jelölőkkel teszed a padlóra
//      (hol álljon a közepe, merre nézzen az eleje). A modell ezt elhelyezési vázlatként és szövegesen is megkapja.
//      Ilyenkor AUTOMATIKUS a szobavédelem: a bíráló megkeresi a képen a bútorokat, és ezeken a helyeken kívül minden képpont
//      visszaáll az eredeti fotóra (tools/ai-kep.mjs) — a falak, a konyha, az ablak nem változhat meg.
//   4. Éles futás:  node tools/ai-bakeoff.mjs --run [--models nano,seedream,flux] [--max 30] [--photos 02,04] [--fixes 2] [--no-check]
//      → .ai-proba/eredmeny/<időpont>/index.html : eredeti fotó + modellenként a kép, pontozólappal.
//
// Biztonság és költség: a futás előtt kiírja a tervezett hívások számát és a becsült költséget; --max fölött nem indul.
// A feltöltött szobafotókat a futás végén törli a Replicate-ről. A kulcsot sehol nem írja ki.
import { readdir, readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname, basename } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

const args = process.argv.slice(2);
const RUN = args.includes('--run');
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const MAX = +opt('--max', 30);
const CHECK = !args.includes('--no-check');           // termékenkénti ellenőrzés + javítás (alapból BE)
const FIXES = CHECK ? Math.max(0, +opt('--fixes', 1)) : 0;   // termékenként legfeljebb ennyi javítás
const MAX_GEN = CHECK ? Math.max(0, +opt('--max-gen', 3)) : 0;   // költségplafon: az alapkép után fotónként legfeljebb ennyi generálás (újra + javítások)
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
import { planFor, promptFor, markOf, whereTxt, zoneOfMark, pinsOf, pinTxt, facing, edgeOf } from './ai-terv.mjs';
import { decodePng, encodePng, isPng, protectRoom } from './ai-kep.mjs';

// ---------- Replicate ----------
const H = () => ({ Authorization: `Bearer ${TOKEN}` });
// 429 (túl sok kérés): a Replicate 5 $ egyenleg alatt percenként csak 6 indítást enged (egyszerre 1-et) — kivárjuk és újrapróbáljuk.
async function api(path, init = {}) {
  let r;
  for (let k = 0; ; k++) {
    r = await fetch(API + path, { ...init, headers: { ...H(), ...(init.headers || {}) } });
    if (r.status !== 429 || k >= 8) break;
    const t = await r.text(), sec = +((t.match(/resets in ~?(d+)/) || [])[1] || 10) + 2 + k * 3;
    console.log(`    (a Replicate lassít: túl sok kérés — várok ${sec} mp-et${/less than $5/.test(t) ? '; 5 $ feletti egyenlegnél ez megszűnik' : ''})`);
    await sleep(sec * 1000);
  }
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
function inputFor(model, prompt, images, size, png = false) {
  const P = model.props, input = { prompt, [model.imgField]: model.maxImages ? images.slice(0, model.maxImages) : images };
  const ar = aspectFor(P, size); if (ar) input.aspect_ratio = ar;
  if (enumHas(P.resolution, '2K')) input.resolution = '2K';
  if (enumHas(P.size, '2K')) input.size = '2K';
  if (png && enumHas(P.output_format, 'png')) input.output_format = 'png';          // szobavédelemhez veszteségmentes kép kell
  else if (enumHas(P.output_format, 'jpg')) input.output_format = 'jpg';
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
  return uploadBuffer(buf, basename(path), ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg');
}
async function uploadBuffer(buf, name, type) {
  const fd = new FormData(); fd.append('content', new Blob([buf], { type }), String(name).replace(/[^a-z0-9._-]/gi, '_'));
  const f = await api('/files', { method: 'POST', body: fd });
  return { id: f.id, url: f.urls && f.urls.get };
}
async function predict(model, input) {
  let p = await api(`/models/${model.id}/predictions`, { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'wait=60' }, body: JSON.stringify({ input }) });
  const t0 = Date.now();
  while (['starting', 'processing'].includes(p.status) && Date.now() - t0 < 300000) { await sleep(3000); p = await api(`/predictions/${p.id}`); }
  if (p.status !== 'succeeded') throw new Error(`${p.status}: ${String(p.error || '').slice(0, 300)}`);
  const url = Array.isArray(p.output) ? p.output[0] : p.output;
  return { url, output: p.output, seconds: Math.round((Date.now() - t0) / 1000), predictTime: p.metrics && p.metrics.predict_time };
}

// ---------- minőség-ellenőrzés: minden termék EGYENKÉNT, utána célzott javítás ----------
// Egy képfelismerő modell (bíráló) a kész képet termékenként összeveti a bolti fotóval (alkatrészről alkatrészre),
// és külön a szobát is az eredeti fotóval. Ami nem felel meg, azt egyenként javíttatjuk (csak azt a terméket cseréljük),
// majd újra ellenőrizzük. Lassabb és kicsit drágább, de a hibás részletek így nem maradnak a képen.
const JUDGE = { id: 'google/gemini-3-pro', price: 0.03 };   // elsődleges bíráló (a becsléshez); a Replicate szerint nem tanít a bemenettel
const PASS = 4;                                                // 5 = megkülönböztethetetlen, 4 = ugyanaz a termék apró eltérésekkel
// A bíráló hívása újrapróbálással és tartalék modellekkel. 2026-12-05: a gemini-3-flash nálunk minden próbára HTTP 500-at adott
// (linkkel és beágyazott képpel is), ezért sorban: Gemini 3 Flash → GPT-5 mini → Gemini 3 Pro. Ami beválik, annál maradunk.
// inline: a képeket nem linkként, hanem a kérésbe ágyazva (data URI) küldjük — ha a modell a linkeket nem tudta letölteni.
// 2026-12-06: a 2. valódi futásban a GPT-5 mini "User Input Error"-t adott, a Gemini 3 Pro bevált → az lett az első.
const JUDGE_TRIES = [
  { id: 'google/gemini-3-pro', field: 'images', opts: { thinking_level: 'high' } },
  { id: 'google/gemini-3-pro', field: 'images', opts: {}, inline: true },
  { id: 'google/gemini-3-flash', field: 'images', opts: { thinking_level: 'high', max_output_tokens: 8000 } }
];
const JUDGE_WAIT = +(process.env.AI_JUDGE_WAIT_MS || 4000);
async function inlineImage(url) {
  const r = await fetch(url, url.startsWith(API) ? { headers: H() } : {});
  if (!r.ok) throw new Error(`kép letöltése (${r.status}): ${url.slice(0, 80)}`);
  const type = (r.headers.get('content-type') || 'image/jpeg').split(';')[0];
  return `data:${type};base64,${Buffer.from(await r.arrayBuffer()).toString('base64')}`;
}
let judgeFrom = 0, judgeSaid = -1;   // ami egyszer bevált, a következő ellenőrzések rögtön azzal kezdenek
async function judge(prompt, images) {
  let last = '';
  for (let i = judgeFrom; i < JUDGE_TRIES.length; i++) {
    const t = JUDGE_TRIES[i];
    try {
      const imgs = t.inline ? await Promise.all(images.map(inlineImage)) : images;
      const r = await predict({ id: t.id }, { prompt, [t.field]: imgs, ...t.opts });
      const txt = Array.isArray(r.output) ? r.output.join('') : String(r.output || '');
      const m = txt.match(/\{[\s\S]*\}/);
      const v = JSON.parse(m ? m[0] : txt);
      judgeFrom = i; if (judgeSaid !== i) { judgeSaid = i; console.log(`    (ellenőrző modell: ${t.id}${t.inline ? ', beágyazott képekkel' : ''})`); }
      return v;
    } catch (e) { last = e.message; console.log(`    (ellenőrzés, ${i + 1}. próba — ${t.id}${t.inline ? ', beágyazva' : ''} — sikertelen: ${String(last).slice(0, 110)})`); await sleep(JUDGE_WAIT * (1 + (i % 2))); }
  }
  const err = new Error('Az ellenőrző modell nem válaszolt: ' + last); err.judge = true; throw err;
}
const sizeTxt = it => `${it.w} × ${it.d}${it.h ? ' × ' + it.h : ''} cm`;
function itemCheckPrompt(it, mark, pins) {
  return [
    'You are a strict quality inspector for furniture visualisations.',
    `Image 1 is an AI-edited photo of a room. Image 2 is the official product photo of: ${it.kind} (${it.name})${it.desc ? ' — ' + it.desc : ''}.`,
    `Expected in image 1: exactly ${it.qty} of this product, real size ${sizeTxt(it)} (width × depth${it.h ? ' × height' : ''}); a standard door is about 205 cm high.`,
    mark ? `It should stand in the area ${whereTxt(mark)}; report it as a difference if it is clearly elsewhere.` : '',
    pins ? `${it.qty > 1 ? 'The copies should stand' : 'It should stand'} on the floor centred at about ${pinTxt(pins)} of image 1; report it as a difference if it is clearly elsewhere (more than about 10% of the image away).` : '',
    'Find this product in image 1 and compare it with image 2 part by part: overall shape; legs, base and side panels; frame and stretchers; top, seat and back shape; edges and corners; drawers, doors, handles and knobs; colour; material, wood tone and grain, fabric texture; proportions and size relative to the room.',
    'COUNT every countable part in both images (spotlight heads, lamp arms, legs, shelves, compartments, drawers, doors, cushions, buttons) and report every count that differs, e.g. "4 spotlight heads instead of 3" — a wrong count means score 3 or lower.',
    pins && pins.some(edgeOf) ? `It is meant to stand at the ${pins.map(edgeOf).find(Boolean)} edge of the photo and to be partly cut off by the image frame — that is correct, not a difference; only judge the visible part. Also check that it stands on the floor (not on another piece of furniture) and is not melted or distorted.` : 'Also check that it stands on the floor (not on another piece of furniture) and is not cut off, melted or distorted.',
    'Reply with JSON only: {"found": true|false, "count": n, "box_2d": [ymin, xmin, ymax, xmax], "score": 1-5, "differences": ["short, concrete difference", ...]}. box_2d = the smallest box around all copies of this product in image 1 (including legs), normalised to 0-1000; null if not found.',
    'Score 5 = indistinguishable from the product; 4 = clearly the same product, only tiny rendering differences; 3 or lower = a visibly different design, wrong part, wrong colour or material, wrong count or wrong place.'
  ].filter(Boolean).join(' ');
}
function roomCheckPrompt(items) {
  return [
    'You are a strict quality inspector for furniture visualisations.',
    'Image 1 is the original photo of a real room. Image 2 is the same photo after furniture was added.',
    `The furniture that was meant to be added: ${items.map(it => `${it.qty > 1 ? it.qty + ' × ' : ''}${it.kind}`).join(', ')}.`,
    'Ignore the added furniture, its shadows and reflections, how well it is rendered, and the parts of the room it naturally covers (other checks judge the furniture). List everything else that changed: walls (colour, texture, accent walls), doors, windows, radiators, floor, ceiling, kitchen units, appliances, light fittings, switches, existing decorations and plants, camera position, framing, zoom, perspective. Also list every object that is neither in the original photo nor in the list above, and any drawn boxes, lines, numbers, labels or text, and any visible seams or blurry patches.',
    'Reply with JSON only: {"score": 1-5, "changes": ["short, concrete change", ...]}. Score 5 = nothing changed except the added furniture; 4 = only negligible changes; 3 or lower = a visible change to the room, an extra object, drawn marks or a visible seam.'
  ].join(' ');
}
function fixPrompt(it, diffs, mark, missing = false, pinNote = '') {
  return [
    `Image 1 is a photo of a furnished room. Image 2 is the official product photo of a ${it.kind} (${it.name})${it.desc ? ': ' + it.desc : ''}.`,
    mark ? `Image 3 is a placement guide: the ${it.kind} belongs inside box ${it.no} (${it.color}), that is ${whereTxt(mark)}. Never draw boxes, lines, numbers or labels in the result.` : '',
    pinNote,
    missing ? `The ${it.kind} is missing from image 1: add ${it.qty > 1 ? `${it.qty} identical copies` : 'an exact copy'} of the product in image 2, ${mark ? 'standing on the floor inside its box' : pinNote ? 'standing on the floor at its marker' : 'standing on the floor against a free wall where it fits naturally, without blocking doors, appliances or walkways'}, at its real size of ${sizeTxt(it)}.`
      : `Replace ${it.qty > 1 ? `all ${it.qty} of the ${it.kind}s` : `only the ${it.kind}`} in image 1 with an exact copy of the product in image 2, ${mark ? 'standing on the floor inside its box' : pinNote ? 'standing on the floor at its marker' : 'in the same position'}, at its real size of ${sizeTxt(it)}.`,
    diffs && diffs.length ? `Fix these differences from the product: ${diffs.slice(0, 6).join('; ')}.` : '',
    'Copy its construction exactly: legs or base, side panels, frame, stretchers, edges, colour, material, wood tone and grain.',
    'Keep everything else in image 1 exactly unchanged: the same camera, framing, walls, floor, all other furniture, lighting and shadows. Photorealistic interior photograph.'
  ].filter(Boolean).join(' ');
}
// a bíráló kerete (0–1), kicsit tágítva (árnyék, lábak); hiányzó terméknél (nincs keret) a javítás nincs korlátozva
const boxFrom = v => { if (!v) return null; const g = v.box_2d; if (Array.isArray(g) && g.length === 4 && g.every(Number.isFinite)) { const k = Math.max(...g) > 1.5 ? 1000 : 1; return [g[1] / k, g[0] / k, g[3] / k, g[2] / k]; } return v.box || null; };
const boxOf = b => { if (!Array.isArray(b) || b.length !== 4 || !b.every(Number.isFinite)) return null;
  const [x0, y0, x1, y1] = b.map(Number); if (!(x1 > x0 && y1 > y0 && x0 >= -0.05 && y0 >= -0.05 && x1 <= 1.05 && y1 <= 1.05)) return null;
  return [Math.max(0, x0 - 0.04), Math.max(0, y0 - 0.04), Math.min(1, x1 + 0.04), Math.min(1, y1 + 0.06)]; };
const itemOk = (it, v) => v && v.found !== false && (+v.score || 0) >= PASS && (v.count == null || +v.count === it.qty);

// Egy fotó × modell teljes menete: generálás → (szobavédelem) → szoba-ellenőrzés → termékenkénti ellenőrzés → célzott javítások.
// Szobavédelem (ai-kep.mjs: protectRoom) — a kész képen csak a bútorok helyén változhat valami, minden más az eredeti fotóé:
//   c.protect: régi, keretes jelölés (minden bútornak van kerete) → a keretek előre ismertek, generáláskor rögtön alkalmazzuk;
//   c.auto:    jelölők (ai-jelolo.mjs) → a bíráló megkeresi a képen a bútorokat, és UTÓLAG ezeken a helyeken kívül állítunk vissza.
async function generateChecked(m, c, upUrl, guideUrl, size, saveAs, log) {
  const images = [upUrl, ...(guideUrl ? [guideUrl] : []), ...c.items.map(i => i.image)];
  let cur = null, curImg = null, step = 0, spent = 0, ext = 'jpg';
  const png = buf => { try { return isPng(buf) ? decodePng(buf) : null; } catch (e) { console.log(`    (a PNG nem olvasható: ${e.message} — védelem nélkül megy tovább)`); return null; } };
  const nn = () => String(step).padStart(2, '0');
  let extra = 0;   // az alapkép utáni generálások száma (MAX_GEN)
  // védett kép: base-ből indul, a zones-ban a gen képe; elmentjük, feltöltjük, és ez lesz az aktuális kép
  const protect = async (base, img, zones, opts, label, entry) => {
    const p = protectRoom(base, img, zones, opts || {});
    if (!p.aspectOk) { entry.notes = ['a modell képének aránya eltér a fotóétól — szobavédelem kihagyva']; console.log(`    ${label}: FIGYELEM — eltérő képarány, szobavédelem kihagyva`); return false; }
    const outBuf = encodePng(p.img), name = `${saveAs}__${nn()}-${label}-vedett.png`;
    await writeFile(join(OUT, name), outBuf);
    const upd = await uploadBuffer(outBuf, name, 'image/png'); uploaded.push(upd.id);
    entry.protected = name; entry.notes = [`szobavédelem: a bútorok helyén kívül a modell a kép ${(p.outsideChanged * 100).toFixed(0)}%-át változtatta volna meg — ezt visszaállítottuk`];
    console.log(`    ${label}: szobavédelem — a bútorokon kívüli változás ${(p.outsideChanged * 100).toFixed(0)}% → visszaállítva`);
    cur = upd.url; curImg = p.img; ext = 'png'; return true;
  };
  // gen: a modell képe; zones + base: azonnali védelem (régi keretes jelölés); különben a nyers kép lesz az aktuális
  const gen = async (prompt, imgs, label, zones, base, exclude, excludeWins = false) => {
    if (label !== 'alap') extra++;
    const r = await predict(m, inputFor(m, prompt, imgs, size, true)); spent += m.price;
    const buf = Buffer.from(await (await fetch(r.url)).arrayBuffer());
    const raw = `${saveAs}__${String(++step).padStart(2, '0')}-${label}.${isPng(buf) ? 'png' : 'jpg'}`;
    await writeFile(join(OUT, raw), buf);
    const entry = { step: label, image: raw, seconds: r.seconds }; log.push(entry);
    const genImg = png(buf);
    console.log(`    ${label}: kész (${r.seconds} mp)`);
    cur = r.url; curImg = genImg; ext = isPng(buf) ? 'png' : 'jpg';
    if (zones && base && genImg) await protect(base, genImg, zones, { exclude, excludeWins }, label, entry);
    else if (zones) console.log(`    ${label}: FIGYELEM — a modell nem PNG-t adott, szobavédelem kihagyva`);
    return genImg;
  };
  const checkRoom = async () => { const v = await judge(roomCheckPrompt(c.items), [upUrl, cur]); spent += JUDGE.price;
    log.push({ step: 'szoba-ellenőrzés', score: v.score, notes: v.changes || v.raw }); console.log(`    szoba: ${v.score}/5${(v.changes || []).length ? ' — ' + v.changes.join('; ') : ''}`); return v; };
  const checkItem = async it => { const v = await judge(itemCheckPrompt(it, c.protect ? markOf(c.cfg, it) : null, c.auto ? pinsOf(c.cfg, it) : null), [cur, it.image]); spent += JUDGE.price;
    log.push({ step: `ellenőrzés: ${it.name}`, score: v.score, count: v.count, found: v.found, notes: v.differences || v.raw });
    console.log(`    ${it.name}: ${v.score}/5${v.count != null ? `, ${v.count} db` : ''}${(v.differences || []).length ? ' — ' + v.differences.join('; ') : ''}`); return v; };
  const checkAll = async () => { for (const it of c.items) it.final = await checkItem(it); };
  const allZones = c.protect ? c.items.map(it => zoneOfMark(c.cfg, it)) : null;
  const foundBox0 = it => { const b = it.final && it.final.found !== false ? boxFrom(it.final) : null; return Array.isArray(b) && b.length === 4 && b.every(Number.isFinite) ? b.map(v => Math.max(0, Math.min(1, v))) : null; };
  const foundBox = it => it.final && it.final.found !== false ? boxOf(boxFrom(it.final)) : null;
  // automatikus védelem: a bútorok felismert helye (tágítva) maradhat a modell képéből, minden más az eredeti fotóé
  const autoProtect = async label => {
    const z = c.items.map(foundBox).filter(Boolean), entry = { step: `szobavédelem (${label})` }; log.push(entry);
    if (!z.length || !curImg || !c.origImg) { entry.notes = ['a bútorok helye nem ismert — szobavédelem kihagyva']; console.log('    (a bútorok helye nem ismert — szobavédelem kihagyva)'); return; }
    await protect(c.origImg, curImg, z, {}, label, entry);
  };
  const save = async () => { const final = `${saveAs}.${ext}`; await writeFile(join(OUT, final), curImg ? encodePng(curImg) : Buffer.from(await (await fetch(cur)).arrayBuffer())); return final; };
  const worse = (a, b) => (+a.score || 0) < (+b.score || 0) || ((+a.score || 0) === (+b.score || 0) && (a.changes || []).length >= (b.changes || []).length);
  const drawnBoxes = room => (room.changes || []).some(t => /(box|boxes|frame lines?|outline|labels?|text|lines?)/i.test(String(t)) && !/circle|dot|marker/i.test(String(t)));
  const drawnCircles = room => (room.changes || []).some(t => /(circles?|dots?|markers?|numbered|numbers?)/i.test(String(t)));
  const drawnMarks = room => (room.changes || []).some(t => /\b(box|boxes|frame lines?|outline|label|number|text|lines?|markers?|dots?|arrows?|circles?)\b/i.test(String(t)));

  c.items.forEach(it => { delete it.final; });
  await gen(c.prompt, images, 'alap', allZones, c.origImg);
  try {
  // 1) a szoba (és jelölőknél előbb a bútorok, mert a védelemhez kell a helyük). Szobavédelemnél a bútorokon kívül úgysem változhat
  //    semmi, ezért ott csak akkor generálunk újra, ha a modell rárajzolta a jelöléseket; védelem nélkül a talált szobahibák megnevezésével.
  const retry = room => c.prompt + ` The previous attempt wrongly changed the room: ${(room.changes || []).slice(0, 6).join('; ')}. Do not repeat these mistakes.`;
  let room;
  if (c.auto) {
    await checkAll(); await autoProtect('alap'); room = await checkRoom();
    // jelölőknél: újragenerálás csak keretek/feliratok miatt — a számozott karikák NEM hibák (a felhasználó kéri őket a képre,
    //   2026-12-08); ha a modell nem rajzolta rá, az eredményoldal rakja rá a felismert bútorhelyekre
    if ((+room.score || 0) < PASS && extra < MAX_GEN && drawnBoxes(room)) {
      const prev = { cur, curImg, ext, room, finals: c.items.map(it => it.final) };
      await gen(retry(room), images, 'ujra', null, null);
      await checkAll(); await autoProtect('ujra'); room = await checkRoom();
      if (worse(room, prev.room)) { ({ cur, curImg, ext, room } = prev); c.items.forEach((it, i) => { it.final = prev.finals[i]; });
        log.push({ step: 'újragenerálás elvetve', notes: ['nem lett jobb az első változatnál — az első marad'] }); console.log('    az újragenerálás nem lett jobb — az első változat marad'); }
    }
  } else {
    room = await checkRoom();
    if ((+room.score || 0) < PASS && extra < MAX_GEN && (!c.protect || drawnMarks(room))) {
      const prev = { cur, curImg, ext, room };
      await gen(retry(room), images, 'ujra', allZones, c.origImg);
      room = await checkRoom();
      if (worse(room, prev.room)) { ({ cur, curImg, ext, room } = prev);
        log.push({ step: 'újragenerálás elvetve', notes: ['nem lett jobb az első változatnál — az első marad'] }); console.log('    az újragenerálás nem lett jobb — az első változat marad'); }
    }
    // 2) minden termék ellenőrzése (olcsó)
    await checkAll();
  }
  // 3) javítások a LEGGYENGÉBBEL kezdve, amíg a plafon (MAX_GEN) engedi. A javítás csak a termék helyén változtathat
  //    (régi keret, különben a bíráló kerete — jelölőknél a régi ÉS az új helye), és a többi bútor helyéhez nem nyúlhat.
  const zoneOf = it => (c.protect ? zoneOfMark(c.cfg, it) : null) || foundBox(it);
  const isRug = it => /rug|carpet/i.test(it.kind);
  // a szőnyeget nem javíttatjuk: a rajta álló bútorok helyéhez nem nyúlhat, így körülöttük a régi szőnyeg csíkja maradna
  //   (próbán kimérve) — a hibáját csak jelezzük
  for (const it of c.items) if (isRug(it) && !itemOk(it, it.final)) { log.push({ step: `nem javítjuk: ${it.name}`, notes: ['szőnyeg: a javítás a rajta álló bútorok körül illesztési hibát hagyna — csak jelezzük'] }); console.log(`    ${it.name}: csak jelzem, nem javítom (szőnyeg)`); }
  const todo = c.items.filter(it => !isRug(it) && !itemOk(it, it.final)).sort((a, b) => (+a.final.score || 0) - (+b.final.score || 0));
  for (const it of todo) {
    for (let k = 0; k < FIXES && !itemOk(it, it.final); k++) {
      if (extra >= MAX_GEN) { log.push({ step: `javítás kihagyva: ${it.name}`, notes: [`elérte a generálási plafont (${MAX_GEN})`] }); console.log(`    ${it.name}: nem javítom — elérte a plafont (${MAX_GEN} plusz generálás)`); break; }
      const mk = c.protect ? markOf(c.cfg, it) : null, v = it.final, pins = c.auto ? pinsOf(c.cfg, it) : null;
      const fc = pins ? facing(c.cfg, c.items, it) : '';
      const eg = pins ? pins.map(edgeOf).find(Boolean) : null;
      const pinNote = pins && guideUrl ? `Image 3 is the placement guide: marker ${it.no} (${it.color}) shows where the centre of the ${it.kind} stands on the floor${fc ? `, and ${fc}` : ''}.${eg ? ` It stands at the ${eg} edge of the photo and is partly cut off by the frame — keep it there, do not move it into the picture.` : ''} Never draw markers, dots, arrows, numbers or labels in the result.` : '';
      const zone = zoneOf(it);
      // más bútorok helye: a szőnyegnél mind (ami rajta áll), a többinél a szőnyegen kívüliek
      const exclude = c.items.filter(o => o !== it && (isRug(it) || !isRug(o))).map(zoneOf).filter(Boolean);
      const prev = { cur, curImg, ext, v }, label = `javitas-${it.slot}`;
      const missing = v.found === false || +v.count === 0, imgs = [cur, it.image, ...((mk || pinNote) && guideUrl ? [guideUrl] : [])];
      if (c.auto) {
        // nyers javítás → a bíráló megkeresi az új helyét → az előző képre csak a régi és az új helyét illesztjük vissza
        const rawImg = await gen(fixPrompt(it, v.differences, null, missing, pinNote), imgs, label, null, null);
        it.final = await checkItem(it);
        const zones = [zone, foundBox(it)].filter(Boolean), entry = { step: `illesztés: ${it.name}` }; log.push(entry);
        if (rawImg && prev.curImg && zones.length) await protect(prev.curImg, rawImg, zones, { exclude }, `${label}-illesztve`, entry);
        else console.log('    (FIGYELEM: ennél a javításnál nincs hely-keret — az egész kép változhatott)');
      } else {
        await gen(fixPrompt(it, v.differences, mk, missing), imgs, label, zone && curImg ? [zone] : null, curImg, exclude, isRug(it));
        if (!zone || !prev.curImg) console.log('    (FIGYELEM: ennél a javításnál nincs hely-keret — az egész kép változhatott)');
        it.final = await checkItem(it);
      }
      if (!itemOk(it, it.final) && (+it.final.score || 0) <= (+v.score || 0)) {      // nem lett jobb → az előző kép marad
        ({ cur, curImg, ext } = prev); it.final = v;
        log.push({ step: `javítás elvetve: ${it.name}`, notes: ['nem lett jobb — az előző kép marad'] }); console.log('    a javítás nem lett jobb — az előző kép marad');
      }
    }
  }
  // 4) a javítások után a szoba még egyszer
  const roomFinal = await checkRoom();
  return { output: await save(), spent, protected: !!(c.protect || c.auto), roomScore: roomFinal.score, circles: drawnCircles(roomFinal), itemScores: c.items.map(it => ({ name: it.name, no: it.no, hex: it.hex, box: foundBox0(it), score: it.final && it.final.score, ok: itemOk(it, it.final) })) };
  } catch (e) {
    // ha az ellenőrzés nem érhető el, a már elkészült kép akkor is megmarad (ellenőrizetlenként jelölve)
    if (!cur) throw e;
    log.push({ step: e.judge ? 'ellenőrzés megszakadt' : 'megszakadt', notes: [e.message] }); console.log('    ' + e.message + ' — a kép ellenőrzés nélkül megmarad.');
    return { output: await save(), spent, protected: !!(c.protect || c.auto), unchecked: true, roomScore: '?', itemScores: c.items.map(it => ({ name: it.name, score: it.final ? it.final.score : '?', ok: !!it.final && itemOk(it, it.final) })) };
  }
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
  // jelölés (tools/ai-jelolo.mjs): a keretek a .json-ban, a vázlat és a helyesen forgatott, metaadat nélküli fotó a jeloles/ mappában
  const jb = join(DIR, 'jeloles', f.replace(/\.[^.]+$/, '')), guidePath = jb + '.guide.jpg', origPath = jb + '.orig.png';
  const shaped = items.filter(it => markOf(cfg, it)).length, pinned = items.filter(it => pinsOf(cfg, it)).length, marked = shaped + pinned;
  const hasGuide = marked > 0 && existsSync(guidePath) && existsSync(origPath);
  const protect = hasGuide && shaped === items.length;   // régi keretek: előre védett, de csak ha MINDEN bútornak van kerete
  const auto = hasGuide && pinned > 0 && !protect;        // jelölők: utólagos, automatikus szobavédelem a felismert bútorhelyekkel
  cases.push({ file: f, cfg, items, marked, protect, auto, guidePath: hasGuide ? guidePath : null, origPath: hasGuide ? origPath : null, prompt: promptFor(cfg, items, hasGuide) });
}
console.log(`\nFotók: ${cases.length}`);
for (const c of cases) console.log(`- ${c.file}: ${c.cfg.room}/${c.cfg.style}, ${c.cfg.len}×${c.cfg.wid} m, ${c.cfg.furnished ? 'BERENDEZETT' : 'üres'} → ${c.items.map(i => i.name).join(' · ')}\n    jelölés: ${c.guidePath ? `${c.marked}/${c.items.length} bútor megjelölve` : 'nincs (az AI választ helyet)'} · szobavédelem: ${c.protect ? 'BE (keretek)' : c.auto ? 'automatikus (a felismert bútorokon kívül minden az eredeti fotóé)' : 'KI' + (c.guidePath ? '' : ' — jelöld meg a bútorokat: node tools/ai-jelolo.mjs')}`);

// a kép szélére tett jelölő: a bútor szándékosan részben kilóg a képből — az utasítás ezt külön kimondja (ai-terv.mjs: edgeTxt)
{ const edge = [];
  for (const c of cases) if (c.auto) for (const it of c.items) { const e = (pinsOf(c.cfg, it) || []).map(edgeOf).find(Boolean); if (e && !/rug|carpet/i.test(it.kind)) edge.push(`${it.name} (${e === 'left' ? 'bal' : e === 'right' ? 'jobb' : 'alsó'} szélen)`); }
  if (edge.length) console.log(`    a kép szélén, részben kilógva: ${edge.join(', ')} — a modell ezt külön utasításként kapja`); }

{ const jd = join(DIR, 'jeloles'), done = existsSync(jd) ? (await readdir(jd)).filter(f => f.endsWith('.guide.jpg')).map(f => f.replace('.guide.jpg', '')) : [];
  const off = done.filter(b => !cases.some(c => c.file.startsWith(b + '.')));
  if (cases.some(c => !c.guidePath) && off.length) console.log(`
FIGYELEM: a jelölőoldalon ezeket a fotókat jelölted meg: ${off.join(', ')} — most viszont nem ezek futnak. Ha azokat akarod: --photos ${off.map(b => b.slice(0, 2)).join(',')}`); }
if (args.includes('--prompts')) for (const c of cases) console.log(`\n[${c.file}]\n${c.prompt}`);
if (!TOKEN) { console.log('\nSzáraz futás: nincs REPLICATE_API_TOKEN. (Éles futáshoz lásd a fájl elején.)' + (args.includes('--prompts') ? '' : '\nMinta-utasítás (mind: --prompts):\n' + (cases[0] ? cases[0].prompt : ''))); process.exit(0); }
console.log('\nModellek feloldása…');
const models = [];
for (const fam of WANT) { if (!FAMILIES[fam]) continue; const m = await resolveModel(fam); if (m) { models.push(m); console.log(`  ${FAMILIES[fam].label}: ${m.id} (képbemenet: ${m.imgField}${m.maxImages ? ', max ' + m.maxImages : ''}, ~${m.price} $/kép)`); } }
if (!models.length) { console.log('\nEgyetlen modell sem érhető el (hibás kulcs vagy hálózati hiba — lásd fent). Nem indul el, semmi nem került pénzbe.'); process.exit(1); }
const calls = cases.length * models.length, est = cases.length * models.reduce((a, m) => a + m.price, 0);
console.log(`\nTervezett hívások: ${calls} · becsült költség: ~${est.toFixed(2)} $ (tájékoztató)`);
if (CHECK) {
  try { await api(`/models/${JUDGE.id}`); console.log(`Ellenőrző modell: ${JUDGE.id} (minden termék egyenként; javítás a leggyengébbel kezdve, termékenként legfeljebb ${FIXES}, fotónként összesen legfeljebb ${MAX_GEN} plusz generálás)`); }
  catch (e) { console.log(`Az ellenőrző modell (${JUDGE.id}) nem érhető el: ${e.message}. Futtasd --no-check kapcsolóval, vagy szólj.`); process.exit(1); }
  const best = cases.reduce((a, c) => a + models.reduce((b, m) => b + m.price + JUDGE.price * (2 + c.items.length), 0), 0);
  const worst = cases.reduce((a, c) => a + models.reduce((b, m) => b + m.price * (1 + MAX_GEN) + JUDGE.price * (3 + c.items.length * (c.auto ? 2 : 1) + MAX_GEN), 0), 0);
  console.log(`Az ellenőrzéssel: ha minden elsőre jó, ~${best.toFixed(2)} $; legrosszabb esetben legfeljebb ~${worst.toFixed(2)} $`);
}
if (!RUN) { console.log('Ez csak előnézet. Indítás: node tools/ai-bakeoff.mjs --run'); process.exit(0); }
if (calls > MAX) { console.log(`Több hívás (${calls}), mint a --max (${MAX}). Nem indul.`); process.exit(1); }

const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19), OUT = join(OUT_ROOT, stamp);
await mkdir(OUT, { recursive: true });
const results = [], uploaded = [];
try {
  for (const c of cases) {
    const up = await uploadFile(c.origPath || join(DIR, c.file)); uploaded.push(up.id);
    let guideUrl = null;
    if (c.guidePath) { const g = await uploadFile(c.guidePath); uploaded.push(g.id); guideUrl = g.url; }
    if (c.protect || c.auto) c.origImg = decodePng(await readFile(c.origPath));
    await writeFile(join(OUT, c.file), await readFile(join(DIR, c.file)));
    const images = [up.url, ...(guideUrl ? [guideUrl] : []), ...c.items.map(i => i.image)];
    for (const m of models) {
      process.stdout.write(`${c.file} × ${m.id} … `);
      const row = { file: c.file, model: m.id, family: m.fam, prompt: c.prompt, items: c.items };
      try {
        const size = imageSize(await readFile(c.origPath || join(DIR, c.file))), inp = inputFor(m, c.prompt, images, size);
        if (inp.aspect_ratio) process.stdout.write(`[arány ${inp.aspect_ratio}${size ? `, fotó ${size.w}×${size.h}` : ''}] `);
        if (CHECK) {
          console.log('');
          const log = []; row.qa = log;
          const g = await generateChecked(m, c, up.url, guideUrl, size, `${c.file.replace(/\.[^.]+$/, '')}__${m.fam}`, log);
          Object.assign(row, g);
          console.log(`  végeredmény: szoba ${g.roomScore}/5 · ${g.itemScores.map(x => `${x.ok ? 'OK' : x.score === '?' ? 'NINCS ELLENŐRIZVE' : 'HIBÁS'} ${x.name} ${x.score}/5`).join(' · ')} · ~${g.spent.toFixed(2)} $`);
          results.push(row); await writeFile(join(OUT, 'results.json'), JSON.stringify({ at: stamp, models: models.map(m => m.id), results }, null, 1));
          continue;
        }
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
.refs img{width:72px;height:72px;object-fit:contain;background:#fff;border:1px solid #eee;margin:2px}table{border-collapse:collapse;margin-top:6px}td,th{border:1px solid #e5ddcf;padding:3px 6px;font-size:12px}select{font-size:12px}.err{color:#9c4430}
.pic{position:relative}.mk{position:absolute;transform:translate(-50%,-50%);min-width:26px;height:26px;border-radius:13px;color:#fff;font:800 14px/22px system-ui;text-align:center;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.5);pointer-events:none}.nomk .mk{display:none}
.leg{font-size:12px;margin:6px 0}.leg b{display:inline-block;min-width:18px;height:18px;border-radius:9px;color:#fff;text-align:center;font-size:11px;line-height:18px;margin-right:4px}</style>
<h1>AI-látvány próbakör — ${stamp}</h1><label><input type="checkbox" checked onchange="document.body.classList.toggle('nomk', !this.checked)"> Számozott jelölők a képeken</label><p>Pontozás 1–5 (5 a legjobb). A pontszámok ebben a böngészőben maradnak; a végén töltsd ki a szakaszjelentés táblázatát.</p>
${[...new Set(results.map(r => r.file))].map(file => { const rs = results.filter(r => r.file === file), c = cases.find(x => x.file === file);
  return `<h2>${esc(file)} — ${esc(c.cfg.room)}/${esc(c.cfg.style)}, ${c.cfg.len}×${c.cfg.wid} m, ${c.cfg.furnished ? 'berendezett' : 'üres'}</h2>
<div class="refs">${c.items.map(i => `<img src="${esc(i.image)}" title="${esc(i.name)} (${i.w}×${i.d} cm)" referrerpolicy="no-referrer">`).join('')}</div>
<div class="row"><figure><figcaption>Eredeti</figcaption><img src="${esc(file)}" onclick="open(this.src)"></figure>${rs.map(r => `<figure><figcaption>${esc(r.model)}${r.seconds ? ` · ${r.seconds} mp` : ''}</figcaption>${r.output ? `<div class="pic"><img src="${esc(r.output)}" onclick="open(this.src)">${r.circles ? '' : (r.itemScores || []).filter(x => x.box && x.no).map(x => `<span class="mk" title="${esc(x.name)}" style="left:${((x.box[0] + x.box[2]) * 50).toFixed(1)}%;top:${((x.box[1] + x.box[3]) * 50).toFixed(1)}%;background:${esc(x.hex)}">${esc(x.no)}</span>`).join('')}</div>${(r.itemScores || []).some(x => x.no) ? `<p class="leg">${r.circles ? '<small>(a számozott karikákat a modell rajzolta a képre)</small><br>' : ''}${r.itemScores.filter(x => x.no).map(x => `<b style="background:${esc(x.hex)}">${esc(x.no)}</b> ${esc(x.name)}`).join('<br>')}</p>` : ''}` : `<p class="err">${esc(r.error)}</p>`}
${r.qa ? `<details open><summary>Ellenőrzés: szoba ${esc(r.roomScore)}/5 · ${(r.itemScores || []).map(x => `${x.ok ? '✓' : '✗'} ${esc(x.name)} ${esc(x.score)}/5`).join(' · ')}</summary><ol>${r.qa.map(q => `<li><b>${esc(q.step)}</b>${q.score != null ? ` — ${esc(q.score)}/5` : ''}${q.image ? ` <a href="${esc(q.image)}" target="_blank">kép</a>` : ''}${q.notes && q.notes.length ? `<br><small>${esc([].concat(q.notes).join('; '))}</small>` : ''}</li>`).join('')}</ol></details>` : ''}<table>${CRIT.map((k, i) => `<tr><td>${esc(k)}</td><td><select data-k="${esc(file + '|' + r.model + '|' + i)}"><option></option>${[1, 2, 3, 4, 5].map(n => `<option>${n}</option>`).join('')}</select></td></tr>`).join('')}</table></figure>`).join('')}</div>`; }).join('')}
<script>document.querySelectorAll('select[data-k]').forEach(s=>{const k='ai-proba:'+s.dataset.k;try{s.value=localStorage.getItem(k)||''}catch(e){} s.onchange=()=>{try{localStorage.setItem(k,s.value)}catch(e){}}});</script></html>`;
// „Pontszámok másolása” gomb: a kitöltött pontszámok szövegként a vágólapra (a chatbe illeszthető)
const EXPORT = '<p><button id="exp" style="padding:8px 14px;font-weight:700;border-radius:8px;border:1px solid #7d5e32;background:#fff;cursor:pointer">📋 Pontszámok másolása</button> <span id="expMsg"></span></p><textarea id="expOut" style="width:100%;height:160px;display:none"></textarea>'
  + '<script>document.getElementById("exp").onclick=async()=>{const crit=["Bútorhűség","Arányok","Szoba változatlan","Hibák","Összhatás"],rows={};'
  + 'document.querySelectorAll("select[data-k]").forEach(s=>{const p=s.dataset.k.split("|");const k=p[0]+" | "+p[1];(rows[k]=rows[k]||[])[+p[2]]=s.value||"-";});'
  + 'const txt=Object.entries(rows).map(([k,v])=>k+": "+crit.map((c,i)=>c+" "+(v[i]||"-")).join(", ")).join("\\n");const o=document.getElementById("expOut");o.value=txt;o.style.display="block";'
  + 'try{await navigator.clipboard.writeText(txt);document.getElementById("expMsg").textContent="Vágólapra másolva — illeszd be a chatbe.";}catch(e){o.select();document.getElementById("expMsg").textContent="Jelöld ki a lenti szöveget (Ctrl+A, Ctrl+C), és illeszd be a chatbe.";}};</script>';
await writeFile(join(OUT, 'index.html'), html.replace('</html>', EXPORT + '</html>'));
console.log(`\nKész: ${join(OUT, 'index.html')}  (${results.filter(r => r.output).length}/${results.length} kép)`);
