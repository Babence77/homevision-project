import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const F = createRequire(import.meta.url)('../festek.js');
const data = JSON.parse(await readFile(new URL('../data/festekek.json', import.meta.url), 'utf8'));

test('P01 a legolcsóbb kombináció lefedi az igényt és nem drágább egyetlen méret többszörösénél', () => {
  for (const line of data.lines) for (const need of [0.4, 3, 7.3, 12, 21.6, 40]) {
    const r = F.cheapest(need, line.sizes);
    assert.ok(r.liters >= need - 1e-9, `${line.id} ${need} l: ${r.liters}`);
    for (const s of line.sizes) assert.ok(r.cost <= Math.ceil(need / s.liters) * s.price, `${line.id} ${need} l drágább, mint ${s.liters} l dobozokból`);
    assert.equal(r.cost, r.cans.reduce((a, c) => a + c.price * c.count, 0));
  }
});
test('P02 ismert eset: Inntaler Premium 9 l → egy 15 l-es vödör (olcsóbb, mint 8 l + 2 l)', () => {
  const line = data.lines.find(l => l.id === 'inntalerpremium');
  const r = F.cheapest(9, line.sizes);
  assert.equal(r.cost, 13990);
  assert.deepEqual(r.cans.map(c => [c.liters, c.count]), [[15, 1]]);
});
test('P03 helyiségterv: falfelület, mennyezet és alapozó', () => {
  const line = data.lines[0];
  const p = F.plan({ L: 4, W: 3.5, H: 2.6, line, primer: data.primer, ceiling: true, usePrimer: true });
  assert.equal(+p.walls.toFixed(2), +(2 * 7.5 * 2.6 - 5).toFixed(2));
  assert.equal(p.ceil, 14);
  assert.ok(p.ceiling.liters >= p.ceiling.need && p.primer.liters >= p.primer.need);
  assert.equal(p.cost, p.wall.cost + p.ceiling.cost + p.primer.cost);
  assert.equal(F.plan({ L: 0, W: 3, H: 2.6, line }), null);
});
test('P04 a ház összevont listája nem drágább a szobánkénti vásárlásnál', () => {
  const rooms = [{ L: 4, W: 3, H: 2.6, color: 'white', line: 'inntalerpremium' }, { L: 3, W: 3, H: 2.6, color: 'white', line: 'inntalerpremium' }, { L: 2, W: 2, H: 2.6, color: 'sage', line: 'platinum', ceiling: true, usePrimer: true }];
  const h = F.house(rooms, data);
  const separate = rooms.reduce((a, r) => a + F.plan({ ...r, line: data.lines.find(l => l.id === r.line), primer: data.primer }).cost, 0);
  assert.ok(h.cost <= separate, `${h.cost} > ${separate}`);
  assert.ok(h.list.some(g => g.key === 'platinum:white') && h.list.some(g => g.key === 'primer'));
});
test('P05 adatminőség: minden kiszerelésnek van OBI cikkszáma, ára és termékoldala; a kiadósság forrása jelölt', () => {
  for (const l of [...data.lines, data.primer]) {
    assert.ok(l.coverage.value > 0 && ['verified', 'estimated'].includes(l.coverage.status));
    if (l.coverage.status === 'verified') assert.match(l.coverage.source, /^https:\/\//);
    for (const s of l.sizes) { assert.match(s.sku, /^\d{7}$/); assert.ok(s.price > 0); assert.ok(s.url.startsWith('https://www.obi.hu/') && s.url.endsWith('/p/' + s.sku)); }
  }
});
