// A felújító ingatlanosok felületének számítása (felujitas.js) és megosztása (haz.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
const require = createRequire(import.meta.url), F = require('../felujitas.js'), H = require('../haz.js');
const ROOMS = [['nappali', 5, 4], ['konyha', 3, 3], ['furdo', 2, 3], ['wc', 1, 1]].map(([room, w, h]) => ({ room, w, h }));
const deal = o => F.tidy({ vetel: 30e6, elad: 60e6, ...o });

test('mennyiségek: a szobák méretéből', () => {
  const q = F.quantities(ROOMS, 2.5);
  assert.equal(q.area, 36); assert.equal(q.melegpadlo, 20); assert.equal(q.jarolap, 9);
  assert.equal(q.furdo, 1); assert.equal(q.wc, 1); assert.equal(q.ajto, 4); assert.equal(q.ablak, 4);
  assert.equal(q.festes, Math.round(2 * (9 + 6) * 2.5 * .88 + 36));
});
test('felújítás: az összeg a bekapcsolt tételek, a saját tétel és a tartalék összege; a beírt ár felülír', () => {
  const w = F.works(deal({ it: { furdo: { p: 1e6 }, teto: { on: false } }, egyeb: [{ n: 'kémény', p: 400000 }], tart: 10 }), ROOMS, 2.5);
  assert.equal(w.munka, w.lines.filter(l => l.on).reduce((n, l) => n + Math.round(l.q * l.p), 0) + 400000);
  assert.equal(w.total, w.munka + w.tart); assert.equal(w.lines.find(l => l.id === 'furdo').total, 1e6);
  const t = k => F.works(deal({ szint: k }), ROOMS, 2.5).total;
  assert.ok(t('tisztasagi') < t('belso') && t('belso') < t('teljes'));
  assert.ok(!F.works(deal({ tipus: 'lakas', szint: 'teljes' }), ROOMS, 2.5).lines.some(l => l.id === 'teto'), 'lakásnál nincs tető');
});
test('haszon: kézzel számolt példa, üzletszerű eladás', () => {
  const d = deal({ ugyved: 1, jutalek: 0, honap: 10, havi: 50000 }), p = F.profit(d, 10e6, 2e6);
  // vétel 30M + illeték 1,2M + ügyvéd 0,3M + felújítás 10M + papírok 0,1M = 41,6M vonható le; adó: 18,4M × 89% × 28%
  assert.equal(p.ado, Math.round(18.4e6 * .89 * .28)); assert.equal(p.haszon, 60e6 - 41.6e6 - 2e6 - 5e5 - p.ado);
  assert.equal(F.profit({ ...d, butor: false }, 10e6, 2e6).haszon, p.haszon + 2e6);
  assert.equal(F.profit({ ...d, ado: 'ceg' }, 10e6, 2e6).ado, Math.round((18.4e6 - 2.5e6) * .09));
  const loss = F.profit({ ...d, elad: 20e6 }, 10e6, 2e6); assert.equal(loss.ado, 0); assert.ok(loss.haszon < 0);
});
test('legfeljebb ennyit adj érte: ezen az áron megvan a cél, tízezerrel feljebb már nincs', () => {
  for (const ado of Object.keys(F.TAX)) { const d = deal({ ado }), m = F.maxBuy(d, 12e6, 2e6, 5e6);
    assert.ok(F.profit(d, 12e6, 2e6, { vetel: m }).haszon >= 5e6); assert.ok(F.profit(d, 12e6, 2e6, { vetel: m + 20000 }).haszon < 5e6); }
  assert.equal(F.maxBuy(deal({ elad: 10e6 }), 12e6, 0, 0), null);
});
test('bevitel: magyar számok, hibás adat nem jut tovább', () => {
  assert.equal(F.num('32,5', 0, 1e9, null), 32.5); assert.equal(F.num('3 000 000', 0, 1e9, null), 3e6); assert.equal(F.num('3.000.000', 0, 1e9, null), 3e6);
  assert.equal(F.num('3.5', 0, 1e9, null), 3.5); assert.equal(F.num('abc', 0, 1e9, null), null); assert.equal(F.num('-5', 0, 1e9, null), null);
  const d = F.tidy({ vetel: 'x', ado: '__proto__', szint: 'zz', it: { bontas: { q: -1, p: 5 }, hamis: { p: 1 } }, egyeb: 'nem tömb' });
  assert.equal(d.vetel, null); assert.equal(d.ado, 'uzlet'); assert.equal(d.szint, 'belso'); assert.deepEqual(d.it, { bontas: { p: 5 } }); assert.deepEqual(d.egyeb, []);
});
test('minden egységárnak van forrása, vagy becslésnek van jelölve', () => {
  for (const i of F.ITEMS) { assert.equal(i.ar.length, 3); assert.ok(i.ar[0] <= i.ar[1] && i.ar[1] <= i.ar[2], i.id); assert.ok(i.forras === 'becsles' ? !i.url : /^https:/.test(i.url), i.id); }
});
test('megosztás: a vevőnek küldött linkben nincs vételár, felújítási költség és haszon', async () => {
  const h = H.tidy({ name: 'Próba', d: { vetel: 31234567, elad: 61234567, cel: 7654321 }, rooms: ROOMS }), s = await H.encode(h, { total: 1, date: '2027-01-01' });
  const { inflateRawSync } = await import('node:zlib'), txt = inflateRawSync(Buffer.from(s.slice(1), 'base64url')).toString();
  assert.ok(!/31234567|61234567|7654321|"d":/.test(txt)); const o = await H.decode(s);
  assert.equal(o.house.rooms.length, 4); assert.equal(o.house.name, 'Próba'); assert.equal(o.house.d.vetel, null);
  await assert.rejects(H.decode('1abc')); await assert.rejects(H.decode('<x>'));
});
test('a nyilvános oldal alapból a teljes felület marad', async () => {
  assert.match(await readFile('index.html', 'utf8'), /<meta name="dreamr-mod" content="teljes">/);
});
test('hiányzó stílusnál az alapérték jön, nem „undefined” (ettől minden szoba nappali lett)', () => { assert.equal(H.tidy({}).style, 'modern'); assert.equal(H.tidy({ style: 5 }).style, 'modern'); });
