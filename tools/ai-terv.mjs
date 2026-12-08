// DREAMR — AI-látvány: a szobafotóhoz tartozó bútorlista (ugyanazzal az ajánlóval, mint a tervező) és a modellnek szóló utasítás.
// Közös modul: a próbakör (ai-bakeoff.mjs) és a jelölő oldal (ai-jelolo.mjs) is ezt használja.
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const DR = require('../catalog.js'), R = require('../recommendations.js');

export const MAX_PRODUCTS = 6;   // 1 szobafotó (+ elhelyezési vázlat) + legfeljebb 6 bútor referenciaképe
const RAW = JSON.parse(await readFile('data/catalog.json', 'utf8'));
const PRICES = JSON.parse(await readFile('prices.json', 'utf8'));
const CAT = DR.fromJSON(RAW, JSON.parse(await readFile('data/legacy-v1.json', 'utf8')));
const STORES = [...new Set(CAT.allItems().map(i => i.store))];
export const STYLES = { modern: 'modern', skandinav: 'Scandinavian', minimalista: 'minimalist', japandi: 'Japandi', luxus: 'luxury', ipari: 'industrial' };
export const ROOMS_EN = { nappali: 'living room', haloszoba: 'bedroom', etkezo: 'dining room', konyha: 'kitchen', dolgozo: 'home office', gyerek: "children's room" };
const DESC = JSON.parse(await readFile('tools/ai-leirasok.json', 'utf8'));
// Az elhelyezési vázlat keretszínei (a sorrend = a bútorlista sorrendje). Angol név a modellnek, hex a rajzhoz.
export const COLORS = [['red', '#e53935'], ['blue', '#1e66f5'], ['green', '#2e9d43'], ['yellow', '#f5c400'], ['magenta', '#d81b9a'], ['cyan', '#00acc1'], ['orange', '#fb8c00']];
// a nagyobb referenciakép részletgazdagabb (JYSK: medium 600 px → large 1024 px)
const bigImage = u => String(u).replace('/getimage/wd3.medium/', '/getimage/wd3.large/');
const check = vid => PRICES.items[vid] || null;

export function planFor(cfg) {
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
    items.push({ slot: slot.id, vid: o.vid, name: v.name.hu, qty, kind: (cl.en || slot.category).toLowerCase(), store: o.store, image: bigImage(v.image.url), desc: DESC[o.vid] || '',
      w: D.width && D.width.value, d: D.depth && D.depth.value, h: D.height && D.height.status === 'verified' ? D.height.value : null,
      area: (D.width && D.width.value || 0) * (D.depth && D.depth.value || 0) });
  }
  return items.sort((a, b) => b.area - a.area).slice(0, MAX_PRODUCTS)
    .map((it, i) => ({ ...it, color: COLORS[i % COLORS.length][0], hex: COLORS[i % COLORS.length][1], no: i + 1 }));
}

// A jelölés (a fotón megrajzolt keret) a fotó .json-jában, a kép arányában (0–1):
//   régi forma:  marks: { <slot>: [x0, y0, x1, y1] }  — tengelyirányú keret
//   új forma:    marks: { <slot>: { box: [x0, y0, x1, y1], angle: fok, poly: [[x, y] ×4] } } — elforgatott keret
//                (box: a keret forgatás előtt, angle: forgatás a közepe körül képpontban, poly: a 4 sarok a forgatás után)
const okBox = b => Array.isArray(b) && b.length === 4 && b.every(v => Number.isFinite(v) && v >= 0 && v <= 1) && b[2] > b[0] && b[3] > b[1];
const rectPoly = b => [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]];
//   3D forma:    marks: { <slot>: { box, poly: [[x, y] ×3–64], d3: { inst: [{ x, y, yaw } …] } } } — a bútor valódi méretű dobozként
//                a padlón (x, y cm-ben a padló-rácson, yaw fokban); poly = a dobozok körvonala a fotón (a szobavédelemnek)
const okPt = p => Array.isArray(p) && p.length === 2 && p.every(v => Number.isFinite(v) && v >= -0.5 && v <= 1.5);
//   JELÖLŐ forma (2026-12-07 óta ez az alap): marks: { <slot>: { pins: [{ x, y, dir } …] } } — x, y: hol áll a bútor közepe a padlón
//                (a kép arányában), dir: merre néz az eleje a képen (fok; 0 = jobbra, 90 = lefelé/a kamera felé, -90 = hátra)
const okPin = p => p && Number.isFinite(+p.x) && Number.isFinite(+p.y) && Number.isFinite(+p.dir) && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1 && Math.abs(p.dir) <= 360;
export function cleanMark(m) {
  if (m && typeof m === 'object' && Array.isArray(m.pins)) return m.pins.length && m.pins.length <= 12 && m.pins.every(okPin) ? { pins: m.pins.map(p => ({ x: +p.x, y: +p.y, dir: +p.dir })) } : null;
  if (okBox(m)) return { box: m.slice(), angle: 0, poly: rectPoly(m) };
  if (m && typeof m === 'object' && m.d3) {
    const inst = m.d3 && Array.isArray(m.d3.inst) ? m.d3.inst : [];
    if (!okBox(m.box) || !Array.isArray(m.poly) || m.poly.length < 3 || m.poly.length > 64 || !m.poly.every(okPt)) return null;
    if (!inst.length || inst.length > 12 || !inst.every(i => i && [i.x, i.y, i.yaw].every(Number.isFinite) && Math.abs(i.x) < 1e5 && Math.abs(i.y) < 1e5 && Math.abs(i.yaw) <= 360)) return null;
    return { box: m.box.slice(), angle: 0, poly: m.poly.map(p => p.slice()), d3: { inst: inst.map(i => ({ x: +i.x, y: +i.y, yaw: +i.yaw })) } };
  }
  if (!m || typeof m !== 'object' || !okBox(m.box) || !Number.isFinite(+m.angle) || Math.abs(+m.angle) > 180) return null;
  const angle = +m.angle;
  if (!angle) return { box: m.box.slice(), angle: 0, poly: rectPoly(m.box) };
  if (!Array.isArray(m.poly) || m.poly.length !== 4 || !m.poly.every(p => Array.isArray(p) && p.length === 2 && p.every(v => Number.isFinite(v) && v >= -0.5 && v <= 1.5))) return null;
  return { box: m.box.slice(), angle, poly: m.poly.map(p => p.slice()) };
}
const anyMark = (cfg, it) => cleanMark(cfg && cfg.marks && cfg.marks[it.slot]);
export const shapeOf = (cfg, it) => { const s = anyMark(cfg, it); return s && !s.pins ? s : null; };     // keret (régi formák)
export const pinsOf = (cfg, it) => { const s = anyMark(cfg, it); return s && s.pins ? s.pins : null; };  // jelölők
const pc = v => Math.round(v * 100);
export const pinTxt = pins => pins.map(p => `${pc(p.x)}% from the left and ${pc(p.y)}% from the top`).join('; ');
// merre néz: ha a nyíl egy másik bútor jelölője felé mutat, azt mondjuk (a modellek ezt követik a legjobban); különben az irányt
// elejük nincs (kerek/szimmetrikus): ezeknél nem mondunk irányt
export const noFront = it => /rug|carpet|coffee|lamp|side table|dining table|^table/i.test(it.kind);
export function facing(cfg, items, it) {
  const ps = pinsOf(cfg, it); if (!ps || noFront(it)) return '';
  const p = ps[0], a = p.dir * Math.PI / 180, d = [Math.cos(a), Math.sin(a)]; let best = null;
  const weak = o => /coffee|side table|dining chair/i.test(o.kind);   // dohányzóasztal, étkezőszék: csak ha más nincs arra
  for (const o of items) { if (o === it || /rug|carpet/i.test(o.kind)) continue; const qs = pinsOf(cfg, o); if (!qs) continue;
    for (const q of qs) { const v = [q.x - p.x, q.y - p.y], L = Math.hypot(...v); if (L < 0.02) continue;
      const ang = Math.acos(Math.max(-1, Math.min(1, (v[0] * d[0] + v[1] * d[1]) / L))) * 180 / Math.PI;
      const sc = ang + (weak(o) ? 30 : 0); if (ang < 35 && (!best || sc < best.sc)) best = { o, ang, sc }; } }
  const who = it.qty > 1 ? `the ${it.kind}s face` : `the ${it.kind} faces`;
  if (best) return `${who} the ${best.o.kind}`;
  const s2 = Math.sin(a), c2 = Math.cos(a);
  return `${who} ${s2 > 0.7 ? 'the camera' : s2 < -0.7 ? 'away from the camera, towards the back of the room' : c2 > 0 ? 'the right side of the photo' : 'the left side of the photo'}`;
}
// a kép szélére tett jelölő: a bútor szándékosan részben kilóg a képből (mint egy valódi fotón) — ezt külön ki kell mondani,
//   különben a modell beljebb húzza, hogy elférjen (2026-12-08: háromszor is középre tette a kanapét)
export const edgeOf = p => p.x < 0.1 ? 'left' : p.x > 0.9 ? 'right' : p.y > 0.95 ? 'bottom' : null;
export const edgeTxt = (cfg, items) => items.filter(it => !/rug|carpet/i.test(it.kind)).map(it => { const e = (pinsOf(cfg, it) || []).map(edgeOf).find(Boolean); return e ? `the ${it.kind} stands at the ${e} edge of the photo and is partly cut off by the frame, exactly as in a real photograph: show only the part that is inside the picture, and never move it towards the middle or shrink it to make it fit` : ''; }).filter(Boolean).join('; ');
export const facingTxt = (cfg, items) => items.filter(it => pinsOf(cfg, it) && !noFront(it)).map(it => facing(cfg, items, it)).filter(Boolean).join('; ');
// a keret befoglaló téglalapja (a képre vágva) — a szöveges helymegadáshoz és az ellenőrzéshez
export const markOf = (cfg, it) => { const s = shapeOf(cfg, it); if (!s) return null;
  const xs = s.poly.map(p => p[0]), ys = s.poly.map(p => p[1]), c = v => Math.max(0, Math.min(1, v));
  const b = [c(Math.min(...xs)), c(Math.min(...ys)), c(Math.max(...xs)), c(Math.max(...ys))]; return b[2] > b[0] && b[3] > b[1] ? b : null; };
// a szobavédelemnek: tengelyirányúnál a téglalap, elforgatottnál a sokszög
export const zoneOfMark = (cfg, it) => { const s = shapeOf(cfg, it); return !s ? null : s.angle || s.d3 ? { poly: s.poly } : s.box; };
// a padló beállítása (jelölőoldal): quad = a padló-rács 4 sarka a fotón (0–1), camH = kameramagasság cm, f = látószög (fókusz / a kép hosszabb oldala; null = automatikus)
export function cleanFloor(fl) {
  if (!fl || !Array.isArray(fl.quad) || fl.quad.length !== 4 || !fl.quad.every(okPt)) return null;
  const camH = +fl.camH, fr = fl.f == null ? null : +fl.f;
  if (!(camH >= 30 && camH <= 400) || (fr != null && !(fr >= 0.1 && fr <= 5))) return null;
  return { quad: fl.quad.map(p => p.slice()), camH, f: fr };
}
const pct = v => Math.round(v * 100);
export const whereTxt = m => `from ${pct(m[0])}% to ${pct(m[2])}% of the image width and from ${pct(m[1])}% to ${pct(m[3])}% of the image height (measured from the top left)`;

// guide: van-e elhelyezési vázlat (akkor az a 2. kép, és a referenciák a 3.-tól jönnek)
export function promptFor(cfg, items, guide = false) {
  const room = ROOMS_EN[cfg.room] || 'room', style = STYLES[cfg.style] || cfg.style, first = guide ? 3 : 2;
  const list = items.map((it, i) => `image ${i + first}: ${it.qty > 1 ? it.qty + ' × identical ' : ''}${it.kind} (${it.name}${it.desc ? ': ' + it.desc : ''}) — ${it.w} × ${it.d}${it.h ? ' × ' + it.h : ''} cm (width × depth${it.h ? ' × height' : ''})`).join('; ');
  const pinned = guide ? items.filter(it => pinsOf(cfg, it)) : [];
  const marked = guide ? items.filter(it => markOf(cfg, it)) : [];
  const is3d = marked.some(it => { const s = shapeOf(cfg, it); return s && s.d3; });
  return [
    `Edit image 1, a photo of a real ${room}.`,
    guide && pinned.length ? `Image 2 is a placement guide: the same photo with numbered, coloured markers. Each marker's dot on the floor is where the centre of that piece stands, and its arrow points the way the FRONT of the piece faces (the seat side of a sofa or chair, the doors and drawers of a cabinet, the screen side of a TV unit). ${pinned.map(it => `Marker ${it.no} (${it.color}) is ${it.qty > 1 ? `the ${it.qty} ${it.kind}s (one marker each)` : `the ${it.kind}`}`).join('; ')}.${facingTxt(cfg, pinned) ? ' Orientation: ' + facingTxt(cfg, pinned) + '.' : ''} ${edgeTxt(cfg, pinned) ? 'At the edges: ' + edgeTxt(cfg, pinned) + '. ' : ''}Stand every piece on the floor centred on its marker, at its real size, facing as described — even where that leaves it partly outside the picture. The markers are only guides — never draw markers, dots, arrows, numbers or labels in the result.${pinned.length < items.length ? ' Pieces without a marker go wherever they fit best.' : ''}`
    : guide && is3d ? `Image 2 is a placement guide: the same photo with coloured, numbered 3D boxes drawn in the room's perspective. Each box shows the real size, the position on the floor and the orientation of one piece; the thick edge with the arrow on the floor is the FRONT of the piece (the seat side of a sofa or chair, the doors and drawers of a cabinet, the screen side of a TV unit). ${marked.map(it => `Box ${it.no} (${it.color}) is ${it.qty > 1 ? `the ${it.qty} ${it.kind}s (one box each)` : `the ${it.kind}`}`).join('; ')}. Place every piece exactly as its box shows: standing on the floor, filling its box, facing the arrow. The boxes are only guides — never draw boxes, lines, arrows, numbers or labels in the result.${marked.length < items.length ? ' Pieces without a box go wherever they fit best.' : ''}`
    : guide ? `Image 2 is a placement guide: the same photo with coloured, numbered boxes drawn on it. ${marked.map(it => `Box ${it.no} (${it.color}) is where ${it.qty > 1 ? `the ${it.qty} ${it.kind}s go` : `the ${it.kind} goes`}`).join('; ')}. Place each of these pieces on the floor inside its box, filling the box at a realistic size. A box drawn at an angle means the piece is turned the same way: its long side runs along the long side of the box. The boxes are only guides — never draw boxes, lines, numbers or labels in the result.${marked.length < items.length ? ' Pieces without a box go wherever they fit best.' : ''}` : '',
    'Keep the room exactly as it is: same walls, windows, doors, radiators, floor, ceiling, light direction, camera position, perspective and image framing.',
    cfg.furnished ? 'First remove all existing furniture, rugs, decor and clutter from the room, then furnish it.'
      : Array.isArray(cfg.only) ? 'Everything already in the photo stays exactly as it is; only add the pieces listed below.' : 'Furnish the empty room.',
    `Use ONLY the furniture shown in the reference images, in a ${style} style, and reproduce each piece faithfully: the same shape, proportions, colour, material, fabric, legs and details as in its reference image.`,
    'Copy the construction of each piece exactly as in its reference image: the type and shape of the legs or base, side panels, frame, stretchers and edges, and the wood tone and grain. Do not simplify or replace them with generic parts.',
    `Reference furniture with real sizes: ${list}.`,
    `The room is ${cfg.len} m × ${cfg.wid} m with a ${cfg.hei} m ceiling (a standard door is about 205 cm high). Keep every piece at its real-world size relative to the room.`,
    guide ? '' : `Arrange the pieces as a practical, realistic ${room}; keep doors and walkways clear.`,
    'Every piece stands on the floor in its own place: never put one piece of furniture on top of another (a TV unit stands on the floor against a wall, never on a sofa).',
    'The result must look like the same photograph taken from the same spot with the same lens: do not move the camera, do not redraw or restyle the room, the walls, the kitchen or the floor; only add the listed furniture.',
    'Keep every wall exactly as it is in the photo, including its colour, texture and any dark or patterned accent wall; never repaint a wall. Keep the existing decorations, plants, light fittings and switches. Keep the same framing: what is at the edges of the photo stays at the edges, do not zoom out or extend the picture.',
    'Do not add any other furniture, plants, artwork, people, text or watermark. Photorealistic interior photograph.',
    cfg.note ? (guide ? `Note (where it describes placement, the ${pinned.length ? 'markers' : 'boxes'} in image 2 take priority): ` : '') + String(cfg.note).slice(0, 400) : ''
  ].filter(Boolean).join(' ');
}
