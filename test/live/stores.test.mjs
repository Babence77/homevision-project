// DREAMR — 9. szakasz, T01: ÉLŐ bolti minták (hálózatot használ, ezért KÜLÖN fut a rögzített tesztektől).
// Futtatás:  node --test test/live/stores.test.mjs
// A CI rendes tesztje (node --test test/*.test.mjs) ezt nem futtatja: a boltok oldalainak változása
// nem akaszthatja meg a napi árfrissítést. A teljes végső mintavétel: node tools/final-sample.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fetchWithRetry, evaluate, storeDims, ldProducts, STATUS } from '../../tools/store-pages.mjs';

const RAW = JSON.parse(await readFile('data/catalog.json', 'utf8'));
const PRICES = JSON.parse(await readFile('prices.json', 'utf8'));
const V = Object.fromEntries(RAW.products.flatMap(p => p.variants).map(v => [v.id, v]));
const digits = s => String(s ?? '').replace(/\D/g, '');
// Rögzített minta: boltonként a korábbi hibák szempontjából fontos tételek
const SAMPLE = ['bed.kleppstad.feher-bezs-160-200', 'nightstand.brimnes.feher', 'curtain.majgull.szurke-1-par', 'sofa.egense.sotetszurke', 'dchair.jonstrup.szurke-tolgy'];

for (const id of SAMPLE) {
  test(`élő minta: ${id} — azonosítható termék, egyező cikkszám és méret, az ár a kiadott árfájlé vagy változásként jelentve`, { timeout: 90000 }, async t => {
    const v = V[id]; assert.ok(v, 'a tétel a katalógusban van');
    const page = await fetchWithRetry(v.urls.canonical), ev = evaluate(v.store, v.urls.canonical, page);
    if (ev.status === STATUS.NETWORK) return t.skip(`hálózati hiba: ${ev.reason}`);
    assert.ok([STATUS.OK, STATUS.REDIRECT].includes(ev.status), `${ev.status}: ${ev.reason}`);
    assert.equal(digits(ev.sku), digits(v.sku), 'cikkszám');
    const saved = PRICES.items[id];
    if (saved?.price !== ev.price) t.diagnostic(`árváltozás a kiadott adat óta: ${saved?.price} → ${ev.price} Ft (a napi frissítés átveszi)`);
    assert.ok(Number.isInteger(ev.price) && ev.price > 0);
    const ld = ldProducts(page.html).find(p => v.store === 'ikea' ? digits(p.sku) === digits(ev.sku) : String(p.sku) === String(ev.sku)) || {};
    const sd = storeDims(v.store, page, ld);
    if (sd && v.dimensions.height?.status === 'verified' && sd.height != null) assert.ok(Math.abs(sd.height - v.dimensions.height.value) <= 1, 'magasság');
  });
}
