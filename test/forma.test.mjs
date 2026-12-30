// 3D-formák (forma.js): minden rajzolható termék kap formát, és a jellegzetes darabok a sajátjukat kapják.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const F = createRequire(import.meta.url)('../forma.js');
const cat = JSON.parse(await readFile('data/catalog.json', 'utf8'));
const all = cat.products.flatMap(p => p.variants.map(v => ({ category: p.category, name: v.name.hu, store: v.store, variant: v, w: v.dimensions.width.value, d: v.dimensions.depth.value, h: v.dimensions.height?.value })));
const by = re => { const x = all.find(v => re.test(v.name)); assert.ok(x, String(re)); return F.of(x); };

test('minden alaprajzi termék érvényes formát és színt kap', () => {
  const plan = all.filter(x => cat.categories[x.category]?.plan); assert.ok(plan.length > 200);
  for (const x of plan) { const f = F.of(x); assert.ok(f && f.cat, x.name); assert.ok(['csalad', 'nev'].includes(f.biztos), x.name); assert.match(f.test || f.fem || '', /^#[0-9a-f]{6}$/i, x.name); }
});
test('a jellegzetes bútorok a saját formájukat kapják, nem egy általánosat', () => {
  assert.equal(by(/STRANDMON/).tipus, 'fules'); assert.equal(by(/POÄNG/).tipus, 'hajlitott'); assert.equal(by(/EKTORP/).lab, 'szoknya');
  assert.equal(by(/DOCKSTA/).lab, 'tulipan'); assert.ok(by(/DOCKSTA/).kor); assert.equal(by(/KURA/).fej, 'emelt'); assert.deepEqual(by(/KALLAX/).racs, [2, 2]);
  assert.equal(by(/PINNTORP/).hat, 'palca'); assert.ok(by(/KLEPPSTAD tolóajtós/).tolo);
});
test('a két szobanézet ugyanazt a bútorrajzolót használja', async () => {
  for (const f of ['szoba3d.js', 'fotonezet.js']) assert.match(await readFile(f, 'utf8'), /from '\.\/butor3d\.js\?v=dreamr-v\d+'/, f);
});
