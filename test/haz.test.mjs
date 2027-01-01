// A felújító ingatlanosok felületének számítása (felujitas.js) és megosztása (haz.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
const require = createRequire(import.meta.url), F = require('../felujitas.js'), H = require('../haz.js');
const ROOMS = [['nappali', 5, 4], ['konyha', 3, 3], ['furdo', 2, 3], ['wc', 1, 1]].map(([room, w, h]) => ({ room, w, h }));
const deal = o => F.tidy({ vetel: 30e6, elad: 60e6, tipus: 'haz', mod: 'kulcs', butor: true, ...o });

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
  for (const i of F.ALL) { assert.equal(i.ar.length, 3); assert.ok(i.ar[0] <= i.ar[1] && i.ar[1] <= i.ar[2], i.id); assert.ok(i.forras === 'becsles' ? !i.url : /^https?:/.test(i.url), i.id); }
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

const own = o => F.tidy({ vetel: 20e6, elad: 40e6, szint: 'teljes', tart: 0, ...o }), line = (w, id) => w.lines.find(l => l.id === id);
test('saját brigád: ajánlat, tényleges ár és terv sorrendje, tartalék csak a nyitott tételekre', () => {
  const o = [{ h: 'Allegro', p: 50000, sz: 6000, nap: 7 }, { h: 'Bolt', p: 90000 }];
  let w = F.works(own({ it: { zuhany: { p: 100000, o } } }), ROOMS, 2.5); assert.equal(line(w, 'zuhany').total, 100000, 'kiválasztás nélkül a terv számít');
  w = F.works(own({ it: { zuhany: { p: 100000, o, v: 0 } } }), ROOMS, 2.5); assert.equal(line(w, 'zuhany').total, 56000); assert.equal(w.sporol, 44000);
  w = F.works(own({ tart: 10, it: { zuhany: { p: 100000, o, v: 0, t: 60000 } } }), ROOMS, 2.5); assert.equal(line(w, 'zuhany').total, 60000);
  assert.deepEqual(w.teny, { db: 1, terv: 100000, ossz: 60000 }); assert.equal(w.tart, Math.round((w.munka - 60000) * .1));
});
test('fürdő: egy összegben vagy tételenként, soha nem kétszer', () => {
  const a = F.works(own(), ROOMS, 2.5), b = F.works(own({ it: { furdoanyag: { on: true }, zuhany: { on: true } } }), ROOMS, 2.5);
  assert.ok(line(a, 'zuhany').on && !line(a, 'furdoanyag').on); const c = F.works(own({ it: { kad: { on: true } } }), ROOMS, 2.5, null, { furdoanyag: 7e5 }); assert.ok(line(c, 'kad').on && !line(c, 'furdoanyag').on, 'a tételenként kért fürdőt a tanult összeg nem írja felül');
  assert.ok(!line(b, 'zuhany').on && !line(b, 'furdolap').on && line(b, 'furdoanyag').on);
});
test('átalakítás: konyhából hálószoba, a konyha a nappaliba kerül', () => {
  const q = F.quantities([{ room: 'nappali', w: 5, h: 4, konyha: true }, { room: 'haloszoba', w: 3, h: 3, volt: 'konyha' }], 2.5);
  assert.equal(q.konyhagep, 1); assert.equal(q.atallas, 1); assert.equal(F.quantities(ROOMS, 2.5).atallas, 0);
  const h = H.tidy({ rooms: [{ room: 'nappali', w: 5, h: 4, konyha: true, volt: 'nappali' }, { room: 'furdo', w: 2, h: 2, konyha: true, volt: 'xx' }] });
  assert.equal(h.rooms[0].konyha, true); assert.equal(h.rooms[0].volt, null); assert.equal(h.rooms[1].konyha, false); assert.equal(h.rooms[1].volt, null);
});
test('tanult árak: a tényleges ár egységárként megy a következő lakásba, a hibás mentés nem', () => {
  const L = F.learn(F.works(own({ it: { munkadij: { t: 1800000 }, furdoanyag: { on: true, t: 700000 } } }), ROOMS, 2.5), { padloanyag: 9000 });
  assert.deepEqual(L, { munkadij: 50000, furdoanyag: 700000, padloanyag: 9000 });
  const w = F.works(own(), [...ROOMS, { room: 'haloszoba', w: 4, h: 3 }], 2.5, null, L); assert.equal(line(w, 'munkadij').total, 48 * 50000); assert.equal(line(w, 'munkadij').forras, 'tanult'); assert.ok(line(w, 'furdoanyag').on);
  assert.deepEqual(F.prices({ __proto__: { munkadij: 1 }, hamis: 3, lampa: -1, tukor: 'x' }), {});
});
test('Allegro: a keresés a tétel nevével és a mérettel nyílik, ékezettel is', () => {
  assert.equal(F.allegro(F.ALL.find(i => i.id === 'zuhany'), '90x90 cm'), 'https://allegro.hu/kereses?string=zuhanykabin%2090x90%20cm');
  assert.equal(F.allegro(F.ALL.find(i => i.id === 'munkadij')), '');
});
test('megosztás: az ajánlatok, a tényleges árak és az átalakítás sem kerül a linkbe', async () => {
  const h = H.tidy({ d: { it: { zuhany: { t: 7654321, o: [{ h: 'TITKOSBOLT', p: 1234567 }] } } }, rooms: [{ room: 'haloszoba', w: 3, h: 3, volt: 'konyha' }] });
  assert.equal(h.d.it.zuhany.t, 7654321); const { inflateRawSync } = await import('node:zlib'), txt = inflateRawSync(Buffer.from((await H.encode(h, {})).slice(1), 'base64url')).toString();
  assert.ok(!/7654321|1234567|TITKOS|konyha/.test(txt));
});
test('falbontás és központi fűtés: alapból ki, bekapcsolva a radiátor nem számít kétszer', () => {
  for (const mod of ['sajat', 'kulcs']) { const a = F.works(own({ mod }), ROOMS, 2.5), b = F.works(own({ mod, it: { kozpontifutes: { on: true }, falbontas: { on: true, q: 6 }, radiator: { on: true }, futes: { on: true } } }), ROOMS, 2.5);
    assert.ok(!line(a, 'falbontas').on && !line(a, 'kozpontifutes').on); assert.equal(line(b, 'falbontas').total, 64500); assert.ok(!(line(b, 'radiator') || line(b, 'futes')).on && line(b, 'kozpontifutes').on); }
});
