// DREAMR — új IKEA-termékek felvétele a katalógusba egy listából (béta: új helyiségtípusok).
// Futtatás:  node tools/ikea-felvetel.mjs tools/beta-termekek.json
//   → a data/catalog.json-ba felveszi a hiányzó kategóriákat, helyiségeket, termékeket és választékot.
//
// Elv: a név, a méret és az ár az IKEA saját keresőjéből jön (cikkszám alapján), de csak BECSLÉSKÉNT
// („estimated”) kerül be. Igazolttá („verified”) a bolti termékoldalról teszi a
//   DREAMR_ONLY=<azonosító-előtagok> node tools/enrich-catalog.mjs
// futtatás; az élő árat a napi árfrissítő (update-prices.mjs) hozza. Már létező azonosítót nem ír felül.
import { readFile, writeFile } from 'node:fs/promises';

const SPEC = JSON.parse(await readFile(process.argv[2] || 'tools/beta-termekek.json', 'utf8'));
const catalog = JSON.parse(await readFile('data/catalog.json', 'utf8'));
const TODAY = new Date().toISOString().slice(0, 10);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const slug = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const SRC = 'IKEA kereső (cikkszám alapján), ' + TODAY;

async function lookup(itemNo) {
  const r = await fetch(`https://sik.search.blue.cdtapps.com/hu/hu/search-result-page?q=${itemNo}&size=3&types=PRODUCT`, { headers: { 'User-Agent': 'Mozilla/5.0 (DREAMR katalógus)' } });
  if (!r.ok) throw new Error(`IKEA kereső: HTTP ${r.status} (${itemNo})`);
  const j = await r.json();
  const hit = (j.searchResultPage?.products?.main?.items || []).map(x => x.product).find(p => p.itemNo === itemNo.replace(/^s/i, ''));
  if (!hit) throw new Error('Nincs ilyen cikkszám az IKEA keresőben: ' + itemNo);
  return hit;
}

// „64x43x65 cm” → számok; a jelentésük a kategória méretmódjától függ
function measure(text, mode) {
  const nums = (String(text || '').match(/\d+(?:[.,]\d+)?/g) || []).map(x => Math.round(+x.replace(',', '.')));
  const est = v => v == null ? { value: null, status: 'missing' } : { value: v, status: 'estimated', source: SRC };
  let w = null, d = null, h = null;
  if (mode === "none") {}
  else if (mode === 'whd') [w, d, h] = nums.length >= 3 ? nums : nums.length === 2 ? [nums[0], null, nums[1]] : [nums[0], null, null];
  else if (mode === 'wd') [w, d] = nums.length >= 2 ? nums : [nums[0], nums[0]];     // szőnyeg: szélesség × hosszúság
  else if (mode === 'wh') [w, h] = nums.length >= 2 ? [nums[0], nums[nums.length - 1]] : [nums[0], null];   // tükör: szélesség × magasság
  return { w: est(w), d: est(d), h: est(h) };
}

const added = { categories: [], rooms: [], variants: [] };
for (const [id, c] of Object.entries(SPEC.categories || {})) if (!catalog.categories[id]) { catalog.categories[id] = c.def; added.categories.push(id); }
for (const [id, slots] of Object.entries(SPEC.rooms || {})) if (!catalog.rooms[id]) { catalog.rooms[id] = slots; added.rooms.push(id); }
if (SPEC.roomTypes) catalog.roomTypes = SPEC.roomTypes;

const have = new Set(catalog.products.flatMap(p => p.variants.map(v => v.id)));
for (const [cat, c] of Object.entries(SPEC.categories || {})) {
  const pool = catalog.assortment.pools[cat] || (catalog.assortment.pools[cat] = []);
  for (const item of c.items || []) {
    const itemNo = (item.url.match(/-(s?\d{8})\/?$/i) || [])[1];
    if (!itemNo) throw new Error('A címből nem olvasható ki cikkszám: ' + item.url);
    const p = await lookup(itemNo); await sleep(300);
    const family = p.name.replace(/\s*\/\s*/g, ' / ');
    const color = (p.colors || []).map(x => x.name).join('/');
    const label = [color, p.itemMeasureReferenceText].filter(Boolean).join(', ') || p.typeName;
    const vid = item.id || `${cat}.${slug(family)}.${slug(label) || itemNo}`;
    if (have.has(vid)) { if (!pool.includes(vid)) pool.push(vid); continue; }
    const m = measure(p.itemMeasureReferenceText, c.measure || 'whd');
    const wall = item.wall ?? c.wall ?? false;
    const url = p.pipUrl;
    const variant = {
      id: vid, legacyKeys: [], store: 'ikea', sku: p.itemNo,
      name: { hu: `${family} ${p.typeName.charAt(0).toLowerCase() + p.typeName.slice(1)}${label ? ', ' + label : ''}` },
      label: { hu: label || p.typeName },
      urls: { canonical: url, buy: url },
      basePrice: { amount: p.salesPrice?.numeral ?? null, currency: 'HUF', basis: 'salesUnit', status: 'estimated', source: SRC + ' (az élő ár a prices.json-ból jön)' },
      dimensions: { unit: 'cm', width: m.w, depth: m.d, height: m.h, open: null, wallMounted: { value: wall, status: 'estimated', source: 'DREAMR feltételezés (termékfajta)' } },
      package: { status: 'missing' },
      attributes: { material: { value: null, status: 'missing' }, color: color ? { value: color, status: 'estimated', source: SRC } : { value: null, status: 'missing' }, availability: { value: null, status: 'missing' }, offerPeriod: { value: null, status: 'missing' } },
      image: { url: null, status: 'missing' },
      sale: null,
      requires: item.requires || c.requires || []
    };
    const pid = vid.split('.').slice(0, 2).join('.');
    let prod = catalog.products.find(x => x.id === pid);
    if (!prod) { prod = { id: pid, category: cat, family, name: { hu: `${family} ${p.typeName.charAt(0).toLowerCase() + p.typeName.slice(1)}` }, variants: [] }; catalog.products.push(prod); }
    prod.variants.push(variant); have.add(vid); added.variants.push(vid);
    if (!c.def?.accessoryOnly && !pool.includes(vid)) pool.push(vid);
    console.log(`${vid.padEnd(52)} ${String(p.salesPrice?.numeral).padStart(7)} Ft  ${p.itemMeasureReferenceText || ''}`);
  }
}
// stílusonkénti alapajánlat: SPEC.primary[room][style][slot] = változatazonosító
for (const [room, styles] of Object.entries(SPEC.primary || {})) {
  const rs = catalog.assortment.primary.roomStyle[room] || (catalog.assortment.primary.roomStyle[room] = {});
  for (const [style, slots] of Object.entries(styles)) rs[style] = { ...(rs[style] || {}), ...slots };
}
await writeFile('data/catalog.json', JSON.stringify(catalog, null, 1) + '\n');
console.log(`\nÚj kategória: ${added.categories.length}, új helyiség: ${added.rooms.length}, új változat: ${added.variants.length}`);
