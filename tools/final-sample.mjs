// DREAMR — 9. szakasz, T05: az adatok végső mintavétele az élő bolti oldalakról.
// Futtatás:  node tools/final-sample.mjs   →  reports/vegso-mintavetel.md és .json
//
// A minta: MINDEN IKEA- és JYSK-tétel (ez több, mint a megkövetelt 30), köztük minden kezdőajánlat
// (szoba × stílus × tétel, alapméretű szobában, minden bolttal). A Mömax/Möbelix oldalai robotszűrősek;
// ezeket nem kerüljük meg, hanem „nem ellenőrizhető” állapotban rögzítjük.
// Tételenként ellenőrizzük:
//   - elérhető-e a termékoldal (megszűnt / átirányít)
//   - azonosító: az oldal cikkszáma = a katalógus cikkszáma
//   - ár: az élő ár = a kiadott prices.json ára
//   - akció: van-e lejárt vagy jövőbeli akció, és egyezik-e a lejárati dátum
//   - méret: a bolt által közölt méret = a katalógus „verified” mérete
//   - vásárlási egység: kiszerelés (pár, csomag) és házhozszállítási többszörös
//   - készlet: az oldal elérhetőségi jelzése
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fetchWithRetry, evaluate, ldProducts, storeDims, pageText, STATUS } from './store-pages.mjs';
const require = createRequire(import.meta.url);
const DR = require('../catalog.js'), R = require('../recommendations.js'), LY = require('../layout.js');

const json = async f => JSON.parse(await readFile(f, 'utf8'));
const RAW = await json('data/catalog.json'), LEGACY = await json('data/legacy-v1.json'), PRICES = await json('prices.json');
const CAT = DR.fromJSON(RAW, LEGACY);
const NOW = new Date(), TODAY = NOW.toISOString().slice(0, 10);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const digits = s => String(s ?? '').replace(/\D/g, '');
const STYLES = ['modern', 'skandinav', 'minimalista', 'japandi', 'luxus', 'ipari'];
const STORES = [...new Set(CAT.allItems().map(i => i.store))];

// --- 1) Kezdőajánlatok: ugyanazzal a szabállyal, mint a tervező (app.js: recoCtx) ---
const checkOf = vid => PRICES.items[vid] || null;
const isGone = o => checkOf(o.vid)?.status === 'gone';
const isVerified = o => { const c = checkOf(o.vid); return !!(c && c.checkedAt && c.status !== 'gone'); };
const ROOM = LY.roomBox(4, 5, 2.7);   // a tervező alapmérete (app.js: lastDims)
const fits = (o, slot) => {
  const cat = RAW.categories[o.category || slot.category]; if (!cat || !cat.plan) return true;
  const rug = cat.plan === 'rug', h = o.variant?.dimensions?.height;
  return LY.fitsRoom({ w: rug ? Math.max(o.w, o.d) : o.w, d: rug ? Math.min(o.w, o.d) : o.d,
    h: h && h.status === 'verified' ? h.value : 0, wallMounted: !!o.variant?.dimensions?.wallMounted?.value }, ROOM).fits;
};
const starters = new Map();   // vid → ["nappali/modern/sofa", …]
for (const room of Object.keys(RAW.rooms)) for (const style of STYLES) for (const slot of CAT.slotsFor(room, style)) {
  const r = R.recommend(slot, { stores: new Set(STORES), category: RAW.categories[slot.category], keepVid: null,
    verified: o => !isGone(o) && isVerified(o), fits: o => fits(o, slot) });
  if (r.idx < 0) continue;
  const vid = slot.options[r.idx].vid;
  (starters.get(vid) || starters.set(vid, []).get(vid)).push(`${room}/${style}/${slot.id}`);
}

// --- 2) Élő ellenőrzés ---
const variants = RAW.products.flatMap(p => p.variants.map(v => ({ ...v, category: p.category })));
const results = [];
for (const v of variants) {
  const url = v.urls.canonical, saved = checkOf(v.id) || {}, starter = starters.get(v.id) || [];
  const row = { id: v.id, name: v.name.hu, store: v.store, url, starter, findings: [], live: {} };
  results.push(row);
  if (v.store !== 'ikea' && v.store !== 'jysk') {
    row.status = 'blocked';
    row.findings.push({ level: 'info', what: 'robotszűrő — élőben nem ellenőrizhető; a felület „nem ellenőrzött” árként jelzi' });
    if (saved.price) row.findings.push({ level: 'critical', what: `ellenőrzött árként szerepel (${saved.price} Ft), pedig nem ellenőrizhető` });
    continue;
  }
  const page = await fetchWithRetry(url), ev = evaluate(v.store, url, page, NOW);
  row.status = ev.status;
  row.live = { sku: ev.sku, price: ev.price, listPrice: ev.listPrice ?? null, saleUntil: ev.saleUntil ?? null, availability: ev.availability ?? null };
  if (ev.status === STATUS.GONE) {
    row.findings.push({ level: saved.status === 'gone' ? 'info' : 'critical', what: `megszűnt (${ev.reason})${saved.status === 'gone' ? ' — a kiadott adatban is megszűntként szerepel, a felület jelzi' : ' — a kiadott adat még élőnek hiszi'}` });
    if (starter.length) row.findings.push({ level: 'critical', what: `kezdőajánlat, pedig megszűnt: ${starter.join(', ')}` });
    await sleep(350); continue;
  }
  if (ev.status !== STATUS.OK && ev.status !== STATUS.REDIRECT) {
    row.findings.push({ level: 'major', what: `nem értékelhető: ${ev.status} (${ev.reason})` });
    await sleep(350); continue;
  }
  if (ev.status === STATUS.REDIRECT) row.findings.push({ level: ev.identityConfirmed ? 'minor' : 'major', what: ev.reason });

  // azonosító
  if (v.sku && digits(v.sku) !== digits(ev.sku)) row.findings.push({ level: 'critical', what: `cikkszám-eltérés: katalógus ${v.sku} ↔ oldal ${ev.sku}` });
  // ár
  if (saved.status === 'gone') row.findings.push({ level: 'major', what: 'a kiadott adat megszűntnek jelöli, de az oldal él' });
  if (saved.price == null) row.findings.push({ level: 'minor', what: `a kiadott adatban nincs ellenőrzött ár (élő: ${ev.price} Ft)` });
  else if (saved.price !== ev.price) row.findings.push({ level: 'critical', what: `árváltozás a kiadott adat óta: ${saved.price} → ${ev.price} Ft (a napi frissítés átveszi)`, priceChanged: true });
  // akció
  if (ev.listPrice && ev.saleUntil && ev.saleUntil < TODAY) row.findings.push({ level: 'critical', what: `lejárt akció az oldalon: ${ev.saleUntil}` });
  if ((saved.saleUntil || null) !== (ev.saleUntil || null)) row.findings.push({ level: saved.price === ev.price ? 'minor' : 'major', what: `akció vége eltér: kiadott ${saved.saleUntil || '—'} ↔ élő ${ev.saleUntil || '—'}` });
  if (saved.saleUntil && saved.saleUntil < TODAY) row.findings.push({ level: 'critical', what: `a kiadott adatban lejárt akciós ár (${saved.saleUntil})` });
  // készlet
  if (ev.availability && saved.availability && ev.availability !== saved.availability) row.findings.push({ level: 'minor', what: `készletjelzés változott: ${saved.availability} → ${ev.availability}` });
  if (ev.availability && /OutOfStock|Discontinued/i.test(ev.availability)) row.findings.push({ level: 'minor', what: `az oldal szerint nincs készleten (${ev.availability})` });
  // méret
  const ld = ldProducts(page.html).find(p => v.store === 'ikea' ? digits(p.sku) === digits(ev.sku) : String(p.sku) === String(ev.sku)) || {};
  const sd = storeDims(v.store, page, ld), D = v.dimensions;
  row.live.dims = sd;
  const same = (a, b) => a != null && b != null && Math.abs(a - b) <= 1;
  if (sd) {
    const W = sd.diameter ?? sd.width, L = sd.diameter ?? (sd.depth ?? sd.length);
    const cw = D.width?.value, cd = D.depth?.value;
    const footprintVerified = D.width?.status === 'verified' && D.depth?.status === 'verified';
    if (footprintVerified && W != null && L != null && !((same(cw, W) && same(cd, L)) || (same(cw, L) && same(cd, W))))
      row.findings.push({ level: 'critical', what: `alapterület-eltérés: katalógus ${cw}×${cd} ↔ bolt ${W}×${L} cm` });
    if (D.height?.status === 'verified' && sd.height != null && !same(D.height.value, sd.height))
      row.findings.push({ level: 'critical', what: `magasság-eltérés: katalógus ${D.height.value} ↔ bolt ${sd.height} cm` });
  } else if (D.width?.status === 'verified') row.findings.push({ level: 'minor', what: 'a bolti méret most nem olvasható ki automatikusan (a katalógusban igazolt)' });
  // vásárlási egység
  // az „Egészítsd ki ezzel” (kapcsolódó termék) rész már más termék adata — csak a fő termék szövegét nézzük
  const txt = pageText(page.html).split(/Egészítsd ki ezzel/)[0];
  const unit = v.sale || { unit: 'db', pack: 1 };
  if (v.store === 'jysk') {
    const m = txt.match(/Házhozszállítás kiválasztásakor ezt a terméket\s*(\d+)\s*többszörösében/i), live = m ? +m[1] : null, cat = unit.modes?.delivery?.multiple ?? null;
    row.live.deliveryMultiple = live;
    if (live !== cat) row.findings.push({ level: 'critical', what: `házhozszállítási többszörös eltér: katalógus ${cat ?? '—'} ↔ oldal ${live ?? '—'}` });
  } else {
    const m = txt.match(/Online rendelési egység:\s*(\d+)\s*db/i), live = m ? +m[1] : null, cat = unit.modes?.delivery?.multiple ?? null;
    row.live.deliveryMultiple = live;
    if ((live ?? 1) !== (cat ?? 1)) row.findings.push({ level: 'critical', what: `online rendelési egység eltér: katalógus ${cat ?? 1} ↔ oldal ${live ?? 1}` });
    const pair = /\b1 pár\b|függönypár/i.test(ev.pageName || '') || /Függönypár|1 pár/.test(txt.slice(0, 4000));
    if (pair && unit.unit !== 'pár') row.findings.push({ level: 'critical', what: 'az oldal szerint párban árusítják, a katalógus nem így kezeli' });
  }
  await sleep(350);
}

// --- 3) Összesítés ---
const lvl = ['critical', 'major', 'minor', 'info'];
const count = l => results.reduce((a, r) => a + r.findings.filter(f => f.level === l).length, 0);
const checked = results.filter(r => r.status === STATUS.OK || r.status === STATUS.REDIRECT);
const startersChecked = results.filter(r => r.starter.length);
const out = { checkedAt: NOW.toISOString(), pricesDate: PRICES.updated, total: results.length, liveChecked: checked.length,
  starters: { distinct: starters.size, slots: [...starters.values()].reduce((a, s) => a + s.length, 0) },
  counts: Object.fromEntries(lvl.map(l => [l, count(l)])), results };
await writeFile('reports/vegso-mintavetel.json', JSON.stringify(out, null, 1) + '\n');

const LBL = { critical: 'Kritikus', major: 'Jelentős', minor: 'Kisebb', info: 'Tájékoztató' };
const md = [];
md.push('# Végső adatmintavétel (T05)', '');
md.push(`Ellenőrizve: ${NOW.toISOString()} · a kiadott árfájl ideje: ${PRICES.updated}  `);
md.push(`Tételek: **${results.length}** · élőben ellenőrizve: **${checked.length}** (IKEA, JYSK) · robotszűrős: ${results.filter(r => r.status === 'blocked').length} (Mömax, Möbelix) · megszűnt: ${results.filter(r => r.status === STATUS.GONE).length}  `);
md.push(`Kezdőajánlatok: **${starters.size}** különböző tétel, ${out.starters.slots} szoba×stílus×tétel helyen — mind a mintában.`, '');
md.push('| Szint | Darab |', '|---|---|', ...lvl.map(l => `| ${LBL[l]} | ${out.counts[l]} |`), '');
md.push('Szintek: **kritikus** = ár-, azonosító-, méret- vagy egységeltérés, ill. megszűnt kezdőajánlat; **jelentős** = kézi ellenőrzést igényel; **kisebb** = jelzés, nem téves adat.', '');
for (const l of lvl) {
  const rows = results.flatMap(r => r.findings.filter(f => f.level === l).map(f => ({ r, f })));
  if (!rows.length) continue;
  md.push(`## ${LBL[l]}`, '', '| Tétel | Bolt | Kezdőajánlat | Megállapítás |', '|---|---|---|---|');
  rows.forEach(({ r, f }) => md.push(`| ${r.name} (\`${r.id}\`) | ${r.store} | ${r.starter.length ? 'igen (' + r.starter.length + ')' : '—'} | ${f.what.replace(/\|/g, '/')} |`));
  md.push('');
}
md.push('## Minden tétel', '', '| Tétel | Bolt | Állapot | Élő ár | Kiadott ár | Cikkszám | Kezdő |', '|---|---|---|---|---|---|---|');
results.forEach(r => md.push(`| ${r.name} | ${r.store} | ${r.status} | ${r.live.price ?? '—'} | ${PRICES.items[r.id]?.price ?? '—'} | ${r.live.sku ?? '—'} | ${r.starter.length || ''} |`));
await writeFile('reports/vegso-mintavetel.md', md.join('\n') + '\n');
console.log(`Kész: ${results.length} tétel, élőben ${checked.length}; kezdőajánlat ${starters.size}.`, out.counts);
