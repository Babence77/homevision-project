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

// A jelölés (a fotón megrajzolt keret) a fotó .json-jában: marks: { <slot>: [x0, y0, x1, y1] } — a kép arányában (0–1).
export const markOf = (cfg, it) => { const m = cfg && cfg.marks && cfg.marks[it.slot]; return Array.isArray(m) && m.length === 4 && m.every(Number.isFinite) && m[2] > m[0] && m[3] > m[1] ? m : null; };
const pct = v => Math.round(v * 100);
export const whereTxt = m => `from ${pct(m[0])}% to ${pct(m[2])}% of the image width and from ${pct(m[1])}% to ${pct(m[3])}% of the image height (measured from the top left)`;

// guide: van-e elhelyezési vázlat (akkor az a 2. kép, és a referenciák a 3.-tól jönnek)
export function promptFor(cfg, items, guide = false) {
  const room = ROOMS_EN[cfg.room] || 'room', style = STYLES[cfg.style] || cfg.style, first = guide ? 3 : 2;
  const list = items.map((it, i) => `image ${i + first}: ${it.qty > 1 ? it.qty + ' × identical ' : ''}${it.kind} (${it.name}${it.desc ? ': ' + it.desc : ''}) — ${it.w} × ${it.d}${it.h ? ' × ' + it.h : ''} cm (width × depth${it.h ? ' × height' : ''})`).join('; ');
  const marked = guide ? items.filter(it => markOf(cfg, it)) : [];
  return [
    `Edit image 1, a photo of a real ${room}.`,
    guide ? `Image 2 is a placement guide: the same photo with coloured, numbered boxes drawn on it. ${marked.map(it => `Box ${it.no} (${it.color}) is where ${it.qty > 1 ? `the ${it.qty} ${it.kind}s go` : `the ${it.kind} goes`}`).join('; ')}. Place each of these pieces on the floor inside its box, filling the box at a realistic size; the boxes are only guides — never draw boxes, lines, numbers or labels in the result.${marked.length < items.length ? ' Pieces without a box go wherever they fit best.' : ''}` : '',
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
    cfg.note ? (guide ? 'Note (where it describes placement, the boxes in image 2 take priority): ' : '') + String(cfg.note).slice(0, 400) : ''
  ].filter(Boolean).join(' ');
}
