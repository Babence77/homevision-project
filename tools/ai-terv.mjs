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
const DESC = JSON.parse(await readFile('supabase/functions/_shared/latvany-leirasok.json', 'utf8'));
import { COLORS } from '../supabase/functions/_shared/latvany-prompt.js';
export * from '../supabase/functions/_shared/latvany-prompt.js';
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
