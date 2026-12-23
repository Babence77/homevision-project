// DREAMR — borsodi helyi boltok: méretkiolvasás a bolt leírásából és a felvett termékek adatminősége
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseDims, plausible } from '../tools/helyi-meret.mjs';

test('H01: a boltok méretjelölései helyesen olvasódnak ki (szélesség × mélység × magasság, cm)', () => {
  const eq = (t, cat, w, d, h) => { const r = parseDims(t, cat); assert.ok(r, t); assert.deepEqual([r.w, r.d, r.h], [w, d, h], t); };
  eq('méretek: 100/55/42 cm, anyag: MDF', 'coffee', 100, 55, 42);
  eq('Méretek: mag. × szél. × mély.: 55 × 40 × 40 cm', 'nightstand', 40, 40, 55);
  eq('Méretek: FA-120: ma: 870 x szé: 1280 x mé: 2076 mm', 'bed', 128, 208, 87);
  eq('Méret: hossz/szél/mag: 160(+40) / 88 / 75 cm', 'dtable', 160, 88, 75);
  eq('Méretek: átmérő/mag: 100 (+40) / 75 cm', 'dtable', 100, 100, 75);
  eq('Méretek (SzéxMaxMé): 115x48x55 cm', 'coffee', 115, 55, 48);
  eq('Méretek (ÁtmérőxMa): 80x40 cm', 'coffee', 80, 80, 40);
  eq('ágyneműtartós külső méret: 226x182cm, magasság: 36,5cm', 'bed', 182, 226, 37);
});

test('H02: ülőmagasság / beülőmélység nem keveredik a bútor méretével; címke nélküli számsor kimarad', () => {
  const r = parseDims('külső méret: 240 × 112 cm, ülőmagasság: 45 cm, beülőmélység: 73 cm', 'sofa');
  assert.deepEqual([r.w, r.d, r.h], [240, 112, null]);
  assert.equal(parseDims('Méret: 47 × 110 × 60 cm', 'coffee'), null, 'tengelyjelölés nélkül nem találgatunk');
});

test('H03: más termékfajta és alkatrész nem kerül be (komód az éjjeliszekrények közt, magasító elem, bárszék)', () => {
  assert.equal(plausible('nightstand', { w: 130, d: 41, h: 98 }, 'Free FR 9 komód'), false);
  assert.equal(plausible('wardrobe', { w: 138, d: 55, h: 55 }, 'Garda G2 tolóajtós magasító elem'), false);
  assert.equal(plausible('dchair', { w: 40, d: 35 }, 'Bogi bárszék'), false);
  assert.equal(plausible('barstool', { w: 40, d: 35 }, 'Bogi bárszék'), true);
});

test('H04: minden helyi termék ára, mérete, képe és bolti adata a bolt saját oldaláról igazolt; a bolt adatai megvannak', () => {
  const c = JSON.parse(readFileSync('data/catalog.json', 'utf8'));
  const local = c.products.flatMap(p => p.variants).filter(v => ['juro', 'rutin', 'butornekem'].includes(v.store));
  assert.ok(local.length >= 40, 'legalább 40 helyi termék');
  const host = { juro: 'https://jurobutor.hu/termek/', rutin: 'https://rutinbutor.hu/termek/', butornekem: 'https://butorboltmiskolc.hu/kategoria-nezet/' };
  for (const v of local) {
    assert.ok(v.urls.canonical.startsWith(host[v.store]), v.id);
    assert.equal(v.basePrice.status, 'verified', v.id); assert.ok(v.basePrice.amount > 0, v.id);
    assert.equal(v.dimensions.width.status, 'verified', v.id); assert.equal(v.dimensions.depth.status, 'verified', v.id);
    assert.ok(v.image.url && v.image.license, v.id);
  }
  for (const id of ['juro', 'rutin', 'butornekem']) assert.ok(c.localStores[id] && c.localStores[id].city && c.localStores[id].address, id);
  assert.ok(c.localDirectory.length >= 5 && c.localDirectory.every(o => o.name && o.city));
});
