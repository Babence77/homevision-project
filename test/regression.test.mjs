// DREAMR — 9. szakasz, T01: célzott regressziós tesztek az üzleti szabályokra és a korábbi hibákra.
// Futtatás: node --test test/*.test.mjs  (rögzített adatokon, hálózat nélkül)
// Az élő bolti minták KÜLÖN futnak: node --test test/live/  (lásd test/live/stores.live.mjs)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const DR = require('../catalog.js'), R = require('../recommendations.js'), P = require('../pricing.js'), S = require('../sales-data.js'), LY = require('../layout.js');

const json = async f => JSON.parse(await readFile(f, 'utf8'));
const RAW = await json('data/catalog.json'), LEGACY = await json('data/legacy-v1.json'), PRICES = await json('prices.json');
const APP = await readFile('app.js', 'utf8');
const C = DR.fromJSON(RAW, LEGACY);
const ROOMS = Object.keys(RAW.rooms), STYLES = ['modern', 'skandinav', 'minimalista', 'japandi', 'luxus', 'ipari'];
const STORES = [...new Set(C.allItems().map(i => i.store))];
const PLAN_OPTS = { styles: STYLES, colors: ['white', 'sage', 'sand', 'terracotta', 'navy', 'charcoal', 'blush', 'olive'] };
const clone = o => JSON.parse(JSON.stringify(o));

// A tervező árbetöltésének és ajánlásának tükre (app.js: applyLivePrices, recoCtx, saleFor, costInput).
const check = vid => PRICES.items[vid] || null;
const gone = o => check(o.vid)?.status === 'gone';
const verified = o => { const c = check(o.vid); return !!(c && c.checkedAt && c.status !== 'gone'); };
const priced = o => { const c = check(o.vid); return c && c.price ? { ...o, price: c.price, check: c } : { ...o, check: c }; };
const saleFor = o => { const base = o.variant?.sale || { unit: 'db', pack: 1 }, live = o.check;
  if (o.store !== 'jysk' || !live || live.status !== 'ok' || !('deliveryMultiple' in live)) return base;
  const modes = { ...(base.modes || {}) }; if (live.deliveryMultiple) modes.delivery = { multiple: live.deliveryMultiple }; else delete modes.delivery;
  return { ...base, modes }; };
const uncertain = o => !verified(o);
const refInfo = id => { const p = C.variant(id); if (!p) return null; const q = priced(p);
  return { name: q.name, store: q.store, url: q.url, unitPrice: gone(q) ? null : q.price, sale: saleFor(q), uncertain: uncertain(q) }; };
function starterPlan(room, style, stores = STORES) {
  const items = [];
  for (const slot of C.slotsFor(room, style)) {
    const r = R.recommend(slot, { stores: new Set(stores), category: RAW.categories[slot.category], verified: o => !gone(o) && verified(o), fits: () => true });
    if (r.idx >= 0) items.push({ slot, o: priced(slot.options[r.idx]) });
  }
  return items;
}
const costOf = (items, mode, zone) => P.compute({ mode, zone, shipping: S.SHIPPING, refInfo, priceDate: PRICES.date, paint: { cost: 12345 },
  lines: items.map(({ slot, o }) => ({ id: slot.id, key: o.key, name: o.name, store: o.store, url: o.url, unitPrice: o.price,
    requested: Math.max(1, RAW.categories[slot.id]?.planQty || 1), sale: saleFor(o), requires: o.variant?.requires || [], uncertain: uncertain(o) })) });

// ---------- Árazás: minden kezdőterv, minden teljesítési mód és zóna ----------
test('T01 árazás: minden szoba × stílus kezdőterve egész forintra, ellentmondás nélkül számolódik', () => {
  let plans = 0;
  for (const room of ROOMS) for (const style of STYLES) for (const mode of ['delivery', 'pickup']) for (const zone of [null, 'A', 'B']) {
    const items = starterPlan(room, style), cost = costOf(items, mode, zone), T = cost.totals, where = `${room}/${style}/${mode}/${zone}`;
    plans++;
    assert.ok(items.length > 0, where);
    for (const l of cost.lines) {
      assert.ok(Number.isInteger(l.units) && l.units >= 1, `${where} ${l.id}: egység`);
      if (l.total != null) assert.equal(l.total, l.units * l.unitPrice, `${where} ${l.id}: egység × egységár`);
      assert.ok(l.pieces >= l.requested, `${where} ${l.id}: legalább a kért darab`);
    }
    assert.equal(T.products, cost.lines.reduce((a, l) => a + (l.total || 0), 0), where);
    assert.equal(T.known, T.products + T.accessories + T.paint + T.shipping, `${where}: a végösszeg a részek összege`);
    for (const v of Object.values(T)) if (typeof v === 'number') assert.ok(Number.isInteger(v) && v >= 0, `${where}: egész, nem negatív`);
    // ismeretlen szállítás soha nem 0 és nem tűnik el: jelölve marad
    for (const s of cost.stores) if (!s.shipping.known) assert.ok(cost.unknown.shipping.some(u => u.store === s.store) && T.hasUnknown, `${where}: ${s.store} szállítás`);
    // a kezdőajánlatban nincs megszűnt tétel, a robotszűrős bolt ára bizonytalanként jelölt
    for (const { o, slot } of items) {
      assert.ok(!gone(o), `${where}/${slot.id}: megszűnt tétel kezdőajánlatként`);
      if (check(o.vid)?.status === 'blocked') assert.ok(cost.lines.find(l => l.id === slot.id).uncertain, `${where}/${slot.id}: robotszűrős ár bizonytalan`);
    }
  }
  assert.equal(plans, ROOMS.length * STYLES.length * 6);
});

test('T01 árazás: a kiegészítő a hozzá tartozó bolt részösszegébe és a szállítási díj alapjába kerül', () => {
  const items = starterPlan('haloszoba', 'modern'), cost = costOf(items, 'delivery', 'A');
  for (const s of cost.stores) {
    const own = cost.lines.filter(l => l.store === s.store && l.total != null).reduce((a, l) => a + l.total, 0);
    const acc = cost.accessories.filter(a => a.known && a.ref.store === s.store).reduce((a, x) => a + x.total, 0);
    assert.equal(s.subtotal, own + acc, s.store);
  }
});

// ---------- Kiadott adatok ----------
test('T01 adatellenőrzés: a kiadott árfájl minden katalógustételt lefed, és önmagával összhangban van', () => {
  assert.ok(PRICES.version >= 4 && /^\d{4}-\d{2}-\d{2}$/.test(PRICES.date));
  const nonFeed = RAW.products.filter(p => !p.source?.feed).flatMap(p => p.variants);
  for (const v of nonFeed) assert.ok(PRICES.items[v.id], `${v.id}: hiányzik az árfájlból`);
  for (const [id, it] of Object.entries(PRICES.items)) {
    assert.ok(C.variant(id), `${id}: az árfájlban van, a katalógusban nincs`);
    if (it.status === 'ok') {
      assert.ok(Number.isInteger(it.price) && it.price > 0, `${id}: ár`);
      assert.ok(Date.parse(it.checkedAt) <= Date.parse(PRICES.updated) + 1000, `${id}: ellenőrzési idő az árfájl után`);
      if (it.listPrice != null) assert.ok(it.listPrice > it.price, `${id}: az áthúzott ár nagyobb az akciósnál`);
      if (it.saleUntil) assert.ok(it.saleUntil >= PRICES.date, `${id}: lejárt akció (${it.saleUntil}) az árfájlban`);
    }
    if (it.status === 'blocked') assert.ok(['momax', 'mobelix'].includes(C.variant(id).store), `${id}: csak a robotszűrős boltok lehetnek „blocked”`);
  }
  // a futás összesítője egyezik a tételekkel
  for (const [store, s] of Object.entries(PRICES.run.stores)) {
    const mine = Object.entries(PRICES.items).filter(([id]) => C.variant(id)?.store === store);
    assert.equal(s.total, mine.length, store); assert.equal(s.ok, mine.filter(([, i]) => i.status === 'ok').length, store);
  }
});

test('T01 adatellenőrzés: minden választékbeli tétel létezik, és minden szoba kötelező tételéhez van élő ajánlat', () => {
  for (const [pool, vids] of Object.entries(RAW.assortment.pools)) for (const vid of vids) assert.ok(C.variant(vid), `${pool}: ${vid}`);
  for (const room of ROOMS) for (const style of STYLES) for (const slot of C.slotsFor(room, style).filter(s => s.role === 'required')) {
    const r = R.recommend(slot, { stores: new Set(STORES), category: RAW.categories[slot.category], verified: o => !gone(o) && verified(o), fits: () => true });
    assert.ok(r.idx >= 0 && !gone(slot.options[r.idx]), `${room}/${style}/${slot.id}: nincs élő kötelező ajánlat`);
  }
});

// ---------- Ajánlási korlátok ----------
test('T01 ajánlás: minden boltszűrő-kombinációban csak engedélyezett bolt kerül a tervbe', () => {
  const subsets = [];
  for (let m = 1; m < 1 << STORES.length; m++) subsets.push(STORES.filter((_, i) => m & (1 << i)));
  for (const stores of subsets) for (const room of ROOMS) for (const style of ['modern', 'japandi']) {
    for (const { o, slot } of starterPlan(room, style, stores)) assert.ok(stores.includes(o.store), `${stores}/${room}/${style}/${slot.id}: ${o.store}`);
  }
});

test('T01 ajánlás: a kezdőterv az alapméretű (4 × 5 m) szobában elfér — kötelező tétel nem esik ki', () => {
  const ROOM = LY.roomBox(4, 5, 2.7);
  for (const room of ROOMS) for (const style of STYLES) {
    const fit = (o, slot) => { const cat = RAW.categories[slot.category]; if (!cat?.plan) return true; const rug = cat.plan === 'rug', h = o.variant?.dimensions?.height;
      return LY.fitsRoom({ w: rug ? Math.max(o.w, o.d) : o.w, d: rug ? Math.min(o.w, o.d) : o.d, h: h?.status === 'verified' ? h.value : 0, wallMounted: !!o.variant?.dimensions?.wallMounted?.value }, ROOM).fits; };
    for (const slot of C.slotsFor(room, style).filter(s => s.role === 'required')) {
      const r = R.recommend(slot, { stores: new Set(STORES), category: RAW.categories[slot.category], verified: o => !gone(o) && verified(o), fits: o => fit(o, slot) });
      assert.ok(r.idx >= 0 && fit(slot.options[r.idx], slot), `${room}/${style}/${slot.id}`);
    }
  }
});

// ---------- Mentésátvezetés ----------
const v2Plan = () => {
  const sel = {}; for (const { slot, o } of starterPlan('nappali', 'skandinav')) sel[`nappali:skandinav:${slot.id}`] = o.vid;
  const items = starterPlan('nappali', 'skandinav'), cost = costOf(items, 'delivery', 'B');
  return { format: 'dreamr-plan/2', room: 'nappali', style: 'skandinav', len: 4.2, wid: 3.6, hei: 2.65, color: 'sage', budget: 750000, tvPlacement: 'wall',
    fulfillment: 'delivery', zone: 'B', stores: ['ikea', 'jysk'], quantity: { chair: 2 }, itemColors: { sofa: '#334455' }, sel, off: ['vase'], locked: ['nappali:skandinav:sofa'],
    pos: { 'nappali:skandinav:sofa': { x: 120, y: 30 } }, rot: { 'nappali:skandinav:sofa': 90 }, door: { wall: 'left', offset: 50, width: 90 },
    replaced: {}, picked: { 'nappali:skandinav:sofa': { how: 'user', from: null, at: '2026-11-28T10:00:00Z' } }, snap: P.snapshot(cost) };
};

test('T01 mentésátvezetés: a mai formátumú terv a tisztításon és az átvezetésen változatlanul megy át', () => {
  const plan = v2Plan(), s1 = C.sanitizePlan(plan, PLAN_OPTS), s2 = C.sanitizePlan(clone(s1), PLAN_OPTS);
  assert.deepEqual(s2, s1, 'a tisztítás idempotens');
  for (const k of ['room', 'style', 'len', 'wid', 'hei', 'color', 'budget', 'tvPlacement', 'fulfillment', 'zone', 'stores', 'quantity', 'itemColors', 'sel', 'off', 'locked', 'pos', 'rot', 'door', 'picked'])
    assert.deepEqual(s1[k], plan[k], `${k} elveszett vagy megváltozott`);
  assert.deepEqual(s1.snap.lines, plan.snap.lines, 'az árpillanatkép sorai megmaradnak (a díffhez kellenek)');
  const m = C.migratePlan(s1);
  assert.equal(m.migrated, false); assert.deepEqual(m.notes, []); assert.deepEqual(m.config.sel, plan.sel);
  // megosztott link: a pillanatkép URL nélkül utazik — az id alapján is visszaáll
  const short = { ...plan, snap: { ...plan.snap, lines: plan.snap.lines.map(({ url, ...l }) => l) } };
  assert.equal(C.sanitizePlan(short, PLAN_OPTS).snap.lines.length, plan.snap.lines.length);
});

test('T01 mentésátvezetés: régi (v1, sorszámos) „Házam”-mentés betöltve ugyanazt a bútort adja, mint a régi sorrend', () => {
  const rec = { room: 'haloszoba', style: 'japandi', len: 3.5, wid: 3, hei: 2.6, color: 'sand', budget: 500000, sel: { 'haloszoba:japandi:bed': 1, 'haloszoba:japandi:nightstand': 0 } };
  const m = C.migratePlan(C.sanitizePlan(rec, PLAN_OPTS));
  assert.equal(m.migrated, true); assert.deepEqual(m.notes, []);
  assert.equal(m.config.sel['haloszoba:japandi:bed'], C.legacyVariant('haloszoba', 'japandi', 'bed', { index: 1 }));
  for (const s of RAW.rooms.haloszoba) assert.ok(C.variant(m.config.sel[`haloszoba:japandi:${s.slot}`]), `${s.slot}: kitöltve a mentéskori alapértelmezéssel`);
  // a v2-re átvezetett terv újra betöltve már nem változik
  const again = C.migratePlan(C.sanitizePlan(m.config, PLAN_OPTS));
  assert.equal(again.migrated, false); assert.deepEqual(again.config.sel, m.config.sel);
});

test('T01 mentésátvezetés: sérült vagy idegen mentés nem töri el a betöltést, és nem tölt be véletlen bútort', () => {
  assert.throws(() => C.sanitizePlan({ room: 'garazs', style: 'modern' }, PLAN_OPTS));
  assert.throws(() => C.sanitizePlan(null, PLAN_OPTS));
  const s = C.sanitizePlan({ room: 'nappali', style: 'modern', len: 'x', budget: -5, sel: { 'nappali:modern:sofa': 'nincs.ilyen.termek', 'nappali:modern:chair': 9999 } }, PLAN_OPTS);
  assert.equal(s.len, 4); assert.equal(s.budget, 600000);
  assert.deepEqual(s.sel, {}, 'ismeretlen azonosító és értelmetlen sorszám nem marad');
  // ha egy mentett termék azóta eltűnt a katalógusból, a felhasználó üzenetet kap, nem csendes cserét
  const m = C.migratePlan({ format: 'dreamr-plan/2', room: 'nappali', style: 'modern', sel: { 'nappali:modern:sofa': 'sofa.regi.megszunt' } });
  assert.deepEqual(m.notes.map(n => n.code), ['missing']);
});

// ---------- Korábbi hibák (mindegyikhez a szakasz, ahol javítottuk) ----------
test('T01 korábbi hibák: a darabszám 1–8 közé kerül (6–7. szakasz), a nem #rrggbb szín elvész', () => {
  const s = C.sanitizePlan({ room: 'nappali', style: 'modern', quantity: { chair: 99, sofa: 0, lamp: 2.6 }, itemColors: { sofa: 'red', chair: '#AbCdEf' } }, PLAN_OPTS);
  assert.deepEqual(s.quantity, { chair: 8, sofa: 1, lamp: 3 }); assert.deepEqual(s.itemColors, { chair: '#AbCdEf' });
});

test('T01 korábbi hibák: a többször előforduló szöveghelyőrző mindenhol kicserélődik (5. szakasz, filterNote)', () => {
  // egyszerű .replace() csak az első előfordulást cseréli — a {all}/{n} helyőrzős szövegeknél split/join kell
  const multi = new Map([...APP.matchAll(/(\w+):'([^']*?(\{[a-z]+\})[^']*?\3[^']*)'/g)].map(m => [m[1], m[3]]));
  assert.ok(multi.has('filterNote'), 'a teszt megtalálja a többszörös helyőrzős szövegeket');
  for (const [key, ph] of multi) {
    const uses = APP.split(`t('${key}')`).slice(1).map(after => after.slice(0, 160));
    assert.ok(uses.length > 0, `${key}: használat`);
    for (const u of uses) {
      assert.ok(!u.includes(`.replace('${ph}'`), `${key}: a(z) ${ph} többször szerepel, de csak egyszer cserélődik`);
      assert.ok(u.includes(`.split('${ph}')`), `${key}: a(z) ${ph} split/join-nal cserélendő`);
    }
  }
});

test('T01 korábbi hibák: az árbetöltés hibajelzője nem „let/const” (6. szakasz, TDZ), a [hidden] mindig rejt', async () => {
  assert.match(APP, /var priceLoadFailed/);
  assert.match(await readFile('dreamr.css', 'utf8'), /\[hidden\]\{display:none!important;?\}/);
});

test('T01 korábbi hibák: a JYSK házhozszállítási többszöröse az élő adatból jön, de csak érvényes oldalról', () => {
  const j = C.allItems().find(i => i.vid === 'dchair.jonstrup.szurke-tolgy');
  assert.equal(saleFor({ ...j, check: { status: 'ok', deliveryMultiple: 2 } }).modes.delivery.multiple, 2);
  assert.equal(saleFor({ ...j, check: { status: 'ok', deliveryMultiple: null } }).modes?.delivery, undefined);
  assert.equal(saleFor({ ...j, check: { status: 'gone', deliveryMultiple: 2 } }).modes.delivery.multiple, 4, 'megszűnt oldal adata nem írja felül');
  // ugyanez a szabály az appban
  assert.match(APP, /if\(p\.store!=='jysk'\|\|!live\|\|live\.status!=='ok'\|\|!\('deliveryMultiple' in live\)\) return base;/);
});

test('T05: lejárt akciós ár nem „friss” — bizonytalanként, saját felirattal jelenik meg', () => {
  assert.match(APP, /if\(c\.listPrice&&c\.saleUntil&&c\.saleUntil<todayYMD\(\)\) return \{kind:'stale',c,saleExpired:true\};/);
  assert.match(APP, /s\.saleExpired\?t\('pcSaleExpired'\)/);
  // a „stale” bizonytalan: a végösszeg mellett „*” és a nyitott tételek között jelenik meg
  assert.match(APP, /const isUncertain=it=>\['stale','unverified','gone'\]\.includes\(priceState\(it\)\.kind\);/);
});

test('T02 megosztás: a boltszűrő a tervvel utazik, ismeretlen bolt nem kerülhet bele; régi link = minden bolt', () => {
  assert.deepEqual(C.sanitizePlan({ room: 'nappali', style: 'modern', stores: ['jysk', '<script>', 'momax'] }, PLAN_OPTS).stores, ['jysk', 'momax'].filter(s => STORES.includes(s)).sort((a, b) => STORES.indexOf(a) - STORES.indexOf(b)));
  assert.equal(C.sanitizePlan({ room: 'nappali', style: 'modern', stores: ['nincs'] }, PLAN_OPTS).stores, undefined);
  assert.equal(C.sanitizePlan({ room: 'nappali', style: 'modern' }, PLAN_OPTS).stores, undefined);
  assert.match(APP, /stores:STORES\.filter\(s=>state\.stores\.has\(s\)\)/, 'a mentés és a megosztás tartalmazza');
  assert.match(APP, /state\.stores=new Set\(c\.stores&&c\.stores\.length\?/, 'a betöltés alkalmazza');
});
