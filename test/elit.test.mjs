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

test('E10 16 paletta: egyedi azonosító, 60–30–10, létező falszín, illik / kilóg szavak', () => {
  const walls = ['white', 'greige', 'grey', 'sage', 'blue', 'sand', 'terra', 'char', 'cream', 'travertine'];
  assert.equal(E.PALETTES.length, 16);
  assert.equal(new Set(E.PALETTES.map(p => p.id)).size, 16);
  for (const p of E.PALETTES) {
    assert.match(p.id, /^[a-z]{2,12}$/);
    assert.deepEqual(p.parts.map(x => x.w), [60, 30, 10], p.id);
    assert.ok(walls.includes(p.wall), p.id + ' fal: ' + p.wall);
    assert.ok(p.prefer.length >= 5 && p.avoid.length >= 4, p.id);
    assert.ok(!p.prefer.some(w => p.avoid.includes(w)), p.id + ': ugyanaz a szó nem lehet „illik” és „kilóg” is');
    assert.ok(p.name[0] && p.name[1] && p.inspo[0] && p.inspo[1]);
  }
});
test('E11 saját összeállítás: 9 × 5 árnyalat, a családok szavai illenek, semmi nem „kilóg”; idegen szín elutasítva', () => {
  assert.equal(E.FAMILIES.length, 9);
  assert.equal(E.FAMILIES.flatMap(f => f.shades).length, 45);
  assert.equal(E.custom({ wall: '#ff0000', main: '#4F7D4C', accent: '#E8B93E' }), null);
  const p = E.setCustom({ wall: '#FAF4EA', main: '#4F7D4C', accent: '#E8B93E' });
  assert.equal(E.byId('sajat'), p);
  assert.ok(p.prefer.includes('zöld') && p.prefer.includes('arany') && p.prefer.includes('bézs'));
  assert.equal(E.tone({ name: 'Zöld bársony fotel' }, 'sajat'), 1);
  assert.equal(E.tone({ name: 'Piros szék' }, 'sajat'), 0.5);
  const w = E.nearestWall('#E4EDE0', [{ id: 'white', hex: '#f4f3ef' }, { id: 'sage', hex: '#b9c4b1' }, { id: 'char', hex: '#6b7178' }]);
  assert.equal(w.id, 'white');
  assert.equal(E.nearestWall('#6B4A32', [{ id: 'white', hex: '#f4f3ef' }, { id: 'char', hex: '#6b7178' }]).id, 'char');
  E.setCustom(null);
  assert.equal(E.byId('sajat'), null);
});
