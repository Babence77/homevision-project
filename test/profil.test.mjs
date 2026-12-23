import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url);
const P = req('../profil.js'), E = req('../elit.js');
const STYLES = ['modern', 'skandinav', 'minimalista', 'japandi', 'luxus', 'ipari'];
const paints = JSON.parse(req('node:fs').readFileSync(new URL('../data/festekek.json', import.meta.url), 'utf8')).lines.map(l => l.id);

test('Q01 minden válaszkombináció létező stílust, színkombinációt és festéket ad', () => {
  const [who, pet, mood, prio] = P.QUESTIONS.map(q => q.opts.map(o => o.id));
  for (const w of who) for (const p of pet) for (const m of mood) for (const r of prio) {
    const s = P.suggest({ who: w, pet: p, mood: m, prio: r });
    assert.ok(STYLES.includes(s.style) && E.byId(s.palette) && paints.includes(s.paint), JSON.stringify(s));
    assert.ok(s.why.length >= 1 && s.why.every(x => x.hu && x.en));
  }
});
test('Q02 gyerek vagy háziállat → foltálló festék; kedvező ár → nincs luxus stílus', () => {
  assert.equal(P.suggest({ who: 'csalad', pet: 'nem', mood: 'dubaj', prio: 'premium' }).paint, 'easycare');
  assert.equal(P.suggest({ who: 'egyedul', pet: 'igen', mood: 'terra', prio: 'ar' }).paint, 'easycare');
  assert.equal(P.suggest({ who: 'par', pet: 'nem', mood: 'dubaj', prio: 'ar' }).style, 'modern');
  assert.equal(P.suggest({ who: 'par', pet: 'nem', mood: 'dubaj', prio: 'premium' }).style, 'luxus');
});
test('Q03 hiányos válasz nem teljes; minden kérdésnek két nyelvű szövege van', () => {
  assert.equal(P.complete({ who: 'par' }), false);
  assert.equal(P.complete({ who: 'par', pet: 'nem', mood: 'terra', prio: 'ar' }), true);
  for (const q of P.QUESTIONS) { assert.ok(q.q.hu && q.q.en); for (const o of q.opts) assert.ok(o.l.hu && o.l.en); }
});
