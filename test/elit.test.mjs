// DREAMR — béta: elit színkombinációk és prémium összhang (elit.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const E = require('../elit.js'), R = require('../recommendations.js'), DR = require('../catalog.js');
const C = DR.fromJSON(JSON.parse(await readFile('data/catalog.json', 'utf8')), JSON.parse(await readFile('data/legacy-v1.json', 'utf8')));
const APP = await readFile('app.js', 'utf8');

test('Elit: minden paletta falszíne létező falszín, a részek aránya 60–30–10', () => {
  for (const p of E.PALETTES) {
    assert.ok(APP.includes(`{id:'${p.id === 'x' ? '' : p.wall}',`), `${p.id}: a(z) ${p.wall} falszín hiányzik az appból`);
    assert.deepEqual(p.parts.map(x => x.w), [60, 30, 10], p.id);
    assert.equal(p.prefer.filter(w => p.avoid.includes(w)).length, 0, `${p.id}: ugyanaz a szó nem lehet előnyben és kerülendő`);
  }
});

test('Elit: a termék árnyalata a palettához mérve (illik / semleges / kilóg)', () => {
  assert.equal(E.tone({ name: 'BISSA cipősszekrény, tölgyfa hatású', variant: {} }, 'dubaj'), 1);
  assert.equal(E.tone({ name: 'NIPÅSEN pad, fekete', variant: {} }, 'dubaj'), 0);
  assert.equal(E.tone({ name: 'ismeretlen termék', variant: {} }, 'dubaj'), 0.5);
  assert.equal(E.tone({ name: 'bármi, fekete', variant: {} }, null), 0.5, 'paletta nélkül semleges');
});

test('Elit: a választott palettába illő termék megelőzi a stílus alapajánlatát, indoklással', () => {
  // keresünk egy tételt, ahol a stílus alapajánlata kilóg a „Dubaj” palettából, de van illő alternatíva
  let slot = null;
  for (const room of Object.keys(C.rooms)) for (const style of ['ipari', 'modern']) for (const s of C.slotsFor(room, style))
    if (!slot && s.primaryVid && E.tone(s.options.find(o => o.vid === s.primaryVid), 'dubaj') === 0 && s.options.some(o => o.store === 'ikea' && E.tone(o, 'dubaj') === 1)) slot = s;
  assert.ok(slot, 'van ilyen tétel a katalógusban');
  const stores = new Set(['ikea', 'jysk', 'momax', 'mobelix']), category = C.categories[slot.category];
  const base = R.recommend(slot, { stores, category });
  assert.equal(slot.options[base.idx].vid, slot.primaryVid);
  const r = R.recommend(slot, { stores, category, tone: o => E.tone(o, 'dubaj') });
  assert.equal(E.tone(slot.options[r.idx], 'dubaj'), 1);
  assert.deepEqual(r.reason.primaryBlocked, ['palette']);
});

test('Elit: prémium összhang — kicsi szőnyeg, egy éjjeliszekrény és túl sok bútor jelezve', () => {
  const res = E.check({ room: 'haloszoba', palette: null, roomArea: 300 * 300, furnArea: 300 * 300 * 0.5,
    items: [{ id: 'bed', category: 'bed', w: 160, d: 200, qty: 1, on: true }, { id: 'rug', category: 'rug', w: 120, d: 170, qty: 1, on: true },
            { id: 'nightstand', category: 'nightstand', w: 40, d: 30, qty: 1, on: true }] });
  const by = Object.fromEntries(res.map(r => [r.id, r.ok]));
  assert.deepEqual(by, { rug: false, symmetry: false, light: false, air: false });
  assert.equal(E.score(res), 0);
  const good = E.check({ room: 'haloszoba', roomArea: 400 * 400, furnArea: 400 * 400 * 0.3,
    items: [{ id: 'bed', category: 'bed', w: 160, d: 200, qty: 1, on: true }, { id: 'rug', category: 'rug', w: 200, d: 300, qty: 1, on: true },
            { id: 'nightstand', category: 'nightstand', w: 40, d: 30, qty: 2, on: true }, { id: 'lamp', category: 'lamp', w: 30, d: 30, qty: 1, on: true }] });
  assert.equal(E.score(good), 100);
});
