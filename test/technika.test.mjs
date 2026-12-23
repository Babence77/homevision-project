// DREAMR — Technika réteg (technika.js): ütközések, javaslatok, villanyszerelő-lista, bemenet szűrése.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const T = createRequire(import.meta.url)('../technika.js');

const room = { W: 500, D: 400 };
const door = { wall: 'bottom', offset: 40, width: 80 }; // zsanér 40 cm-nél, kilincs 120 cm-nél
const box = (x, y, w, d) => ({ x, y, w, d });
const placed = [
  { kind: 'sofa', productId: 'sofa', h: 80, box: box(138, 300, 224, 90) },
  { kind: 'tv', productId: 'tv', h: 50, box: box(190, 10, 120, 40) },
  { kind: 'armchair', productId: 'armchair', h: 95, box: box(400, 292, 85, 96) },
  { kind: 'rug', productId: 'rug', rug: true, h: 2, box: box(100, 150, 300, 200) }];
const items = [
  { id: 't1', k: 'konnektor', wall: 'bottom', pos: 250, h: 30 },
  { id: 't2', k: 'kapcsolo', wall: 'bottom', pos: 20, h: 105 },
  { id: 't3', k: 'klima', wall: 'bottom', pos: 250, h: 220 },
  { id: 't4', k: 'radiator', wall: 'top', pos: 250, h: 15 }];

test('TE01 figyelmeztetések: kanapé takarja a konnektort, zsanér oldali kapcsoló, klíma az ülőhelyre, radiátor elé tolt bútor', () => {
  const w = T.analyze({ room, door, placed, items });
  const codes = Object.fromEntries(w.map(x => [x.id, x.code]));
  assert.equal(codes.t1, 'covered');
  assert.equal(codes.t2, 'hinge');
  assert.equal(codes.t3, 'klima');
  assert.equal(codes.t4, 'radiator');
});
test('TE02 a TV mögötti aljzat rendben van, az ajtónyílásba tett elem hiba, a szőnyeg nem takar', () => {
  const w = T.analyze({ room, door, placed, items: [
    { id: 'a', k: 'antenna', wall: 'top', pos: 250, h: 30 },
    { id: 'b', k: 'konnektor', wall: 'bottom', pos: 80, h: 30 },
    { id: 'c', k: 'konnektor', wall: 'left', pos: 200, h: 30 }] });
  assert.equal(w.find(x => x.id === 'a').code, 'behindTv');
  assert.equal(w.find(x => x.id === 'b').level, 'bad');
  assert.ok(!w.some(x => x.id === 'c'), 'üres fal, a szőnyeg nem számít');
});
test('TE03 javaslatok: TV mögé konnektor és aljzat, kanapé végére konnektor, kapcsoló a kilincs oldalára, klíma másik falra', () => {
  const s = T.suggest({ room, door, placed, items });
  const codes = s.map(x => x.code).sort();
  assert.deepEqual(codes, ['acMove', 'sofaSocket', 'switchMove', 'tvAntenna', 'tvSocket']);
  const sw = s.find(x => x.code === 'switchMove');
  assert.equal(sw.wall, 'bottom'); assert.equal(sw.pos, 135); assert.equal(sw.move, 't2');
  assert.notEqual(s.find(x => x.code === 'acMove').wall, 'bottom');
  assert.ok(s.every(x => !(x.wall === 'bottom' && x.pos > 30 && x.pos < 130)), 'semmi az ajtó elé');
});
test('TE04 mindet elfogadva elfogynak a javaslatok; a takart konnektor és a TV-állvány mögötti radiátor marad figyelmeztetés', () => {
  let list = items.slice(), n = 0;
  for (let i = 0; i < 5; i++) { const s = T.suggest({ room, door, placed, items: list }); if (!s.length) break; s.forEach(x => { list = T.accept(list, x, 'n' + (++n)); }); }
  assert.equal(T.suggest({ room, door, placed, items: list }).length, 0);
  const w = T.analyze({ room, door, placed, items: list }).filter(x => x.level !== 'ok');
  assert.deepEqual(w.map(x => x.code).sort(), ['covered', 'radiator']);
  const moved = list.find(x => x.id === 't2');
  assert.equal(moved.st, 'athelyez'); assert.deepEqual(moved.from, { wall: 'bottom', pos: 20, h: 105 });
  const wl = T.workList(list);
  assert.equal(wl.length, list.length);
  assert.ok(wl.filter(x => x.todo === 'uj').length >= 3);
});
test('TE05 bemenet szűrése: ismeretlen fajta, rossz fal, értelmetlen szám kiesik; az id biztonságos', () => {
  const s = T.sanitize([
    { id: '<script>', k: 'konnektor', wall: 'top', pos: 100, h: 30 },
    { id: 'x', k: 'robbanoszer', wall: 'top', pos: 1, h: 1 },
    { id: 'y', k: 'klima', wall: 'plafon', pos: 1, h: 1 },
    { id: 'z', k: 'radiator', wall: 'left', pos: 'abc', h: 15 },
    { id: 'ok-1', k: 'kapcsolo', wall: 'bottom', pos: 135.4, h: 105, st: 'athelyez', from: { wall: 'bottom', pos: 20, h: 105 } }]);
  assert.equal(s.length, 2);
  assert.equal(s[0].id, 't1'); assert.equal(s[0].st, 'meglevo');
  assert.deepEqual(s[1], { id: 'ok-1', k: 'kapcsolo', wall: 'bottom', pos: 135, h: 105, st: 'athelyez', from: { wall: 'bottom', pos: 20, h: 105 } });
  assert.deepEqual(T.sanitize('nem lista'), []);
});
