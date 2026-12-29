// DREAMR — a felület szerkezeti tesztjei (6. szakasz, U01–U06). Futtatás: node --test test/*.test.mjs
// Böngésző nélkül ellenőrzi azt, ami később csendben elromolhatna: a lépések sorrendjét, a szövegkulcsokat,
// a kontrasztot és a hibakezelés jelenlétét. (A böngészős próbák leírása: reports/szakasz-6.md.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const HTML = await readFile('index.html', 'utf8');
const APP = await readFile('app.js', 'utf8');
const CSS = await readFile('dreamr.css', 'utf8');
const CATJS = await readFile('catalog.js', 'utf8');

// Az app.js szövegtára (T) DOM nélkül kiértékelve
function texts() {
  const a = APP.indexOf('  const T={'), b = APP.indexOf('  const t=k=>T[state.lang][k];');
  return new Function('state', 'window', 'PRICE_DATE', 'PRICE_DATE_HU', 'PRICE_DATE_EN', APP.slice(a, b) + '; return T;')({ lang: 'hu' }, { DRLayout: { DOOR_DEFAULT: {} } }, '', '', '');
}

test('U01: hat oldal — Bemutató, Tervező, Látvány, Katalógus, Festék, Otthonaim; a Tervező három kérdése sorban, a többi a Finomítom alatt', () => {
  const pages = ['bemutato', 'tervezo', 'latvany', 'katalogus', 'festek', 'otthonaim'];
  const at = pages.map(p => HTML.indexOf(`<section class="pg" id="page${p[0].toUpperCase() + p.slice(1)}" data-page="${p}"`));
  assert.ok(at.every(i => i > 0), 'minden oldal megvan');
  assert.deepEqual([...at].sort((x, y) => x - y), at, 'a dokumentumban is ebben a sorrendben');
  const nav = HTML.slice(HTML.indexOf('class="nav-center pg-links"'), HTML.indexOf('</div>', HTML.indexOf('class="nav-center pg-links"')));
  assert.deepEqual([...nav.matchAll(/data-page="(\w+)"/g)].map(m => m[1]), pages, 'a menü sorrendje');
  const q = ['stepRoom', 'stepSize', 'stepBudget', 'tzMore', 'stepStores', 'stepStyle', 'stepPalette'].map(id => HTML.indexOf(`id="${id}"`));
  assert.ok(q.every(i => i > at[1] && i < at[2]), 'a kérdések a Tervező oldalon');
  assert.deepEqual([...q].sort((x, y) => x - y), q);
  const inPage = (id, p) => { const i = HTML.indexOf(`id="${id}"`), k = pages.indexOf(p); return i > at[k] && (k === pages.length - 1 || i < at[k + 1]); };
  assert.ok(inPage('roomtabs', 'tervezo') && inPage('palettes', 'tervezo'));
  assert.ok(inPage('plan', 'latvany') && inPage('furnitureSection', 'latvany') && inPage('summarySection', 'latvany'));
  assert.ok(inPage('stepPaint', 'festek') && inPage('homesRoot', 'otthonaim') && inPage('katGrid', 'katalogus'));
  assert.match(APP, /const PAGES=\['bemutato','tervezo','latvany','katalogus','festek','otthonaim'\]/);
});
test('U01: a TV-elhelyezés az alaprajzban kérdez rá, nem tiltja le a felületet', () => {
  assert.ok(!HTML.includes('tvPlacementOverlay'), 'nincs felugró, mindent letiltó TV-ablak');
  assert.ok(HTML.indexOf('id="tvChoice"') > HTML.indexOf('id="plan"') - 2000 && HTML.includes('data-tv-placement="stand"') && HTML.includes('data-tv-placement="wall"'));
  assert.ok(!/\.inert\s*=\s*needsChoice/.test(APP));
});

test('U04: minden használt szövegkulcs megvan magyarul és angolul', () => {
  const T = texts();
  const used = new Set([...APP.matchAll(/\bt\('([A-Za-z0-9_]+)'\)/g)].map(m => m[1]));
  [...HTML.matchAll(/data-i18n(?:-ph|-html)?="([^"]+)"/g)].forEach(m => used.add(m[1]));
  const dyn = { guideT_: ['size', 'style', 'budget', 'list', 'shop'], guideP_: ['size', 'style', 'budget', 'list', 'shop'], nudge_: ['m1_0', '1_0', '0_m1', '0_1'],
    step: ['Size', 'Style', 'Budget', 'List', 'Shop'], ex_: ['store', 'link', 'variant', 'size'], why_: ['size', 'height', 'space', 'wall', 'mount'], clear_: ['chair', 'door'],
    katS_: ['rec', 'asc', 'desc'], whyHow_: ['search', 'budget', 'cheap', 'store'], whyBlk_: ['store', 'link', 'variant', 'size', 'unverified', 'fit'], rotWhy_: ['wall', 'overlap', 'door', 'height', 'mount'],
    u_: ['priceStale', 'priceUnverified', 'gone', 'sizeEstimated', 'heightMissing', 'heightEstimated', 'colorUnknown'] };
  Object.entries(dyn).forEach(([p, ks]) => ks.forEach(k => used.add(p + k)));
  for (const L of ['hu', 'en']) {
    const miss = [...used].filter(k => T[L][k] === undefined);
    assert.deepEqual(miss, [], `${L}: hiányzó szövegek`);
  }
  // ugyanaz a {helyőrző} kétszer egy szövegben csak split/join-nal cserélhető — jelezzük, ha új ilyen kerül be
  for (const L of ['hu', 'en']) for (const [k, v] of Object.entries(T[L])) if (typeof v === 'string') {
    const ph = v.match(/\{[a-z]+\}/g) || [], dup = ph.filter((p, i) => ph.indexOf(p) !== i);
    if (dup.length) assert.ok(APP.includes(`t('${k}')`) && APP.includes(`.split('${dup[0]}').join(`), `${L}.${k}: a(z) ${dup[0]} kétszer szerepel`);
  }
});

test('U04: kontraszt — a világos mód állapotszínei legalább 4,5:1 a saját hátterükön', () => {
  // a világos mód értéke: a :root blokkok közül az utolsó definíció (a body.dark blokkok kimaradnak)
  const roots = [...CSS.matchAll(/:root\{([^}]*)\}/g)].map(m => m[1]).join(';');
  const tok = name => { const all = [...roots.matchAll(new RegExp(`--${name}:(#[0-9A-Fa-f]{6})`, 'g'))]; return all.length ? all[all.length - 1][1] : null; };
  const firstRoot = CSS.slice(0, CSS.indexOf('body.dark{'));
  const base = name => (firstRoot.match(new RegExp(`--${name}:(#[0-9A-Fa-f]{6})`)) || [])[1];
  const lum = h => { const c = [0, 2, 4].map(i => parseInt(h.slice(1 + i, 3 + i), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const pairs = [['gold-ink', 'gold-soft'], ['warn', 'warn-soft'], ['bad', 'bad-soft'], ['good', 'good-soft'], ['dream-muted', 'dream-bg'], ['dream-muted', 'dream-surface']];
  for (const [fg, bg] of pairs) {
    const r = ratio(tok(fg), base(bg));
    assert.ok(r >= 4.5, `${fg} / ${bg}: ${r.toFixed(2)}:1`);
  }
});

test('U04: modális ablakok és fókusz — a segéd a katalógus előtt töltődik, Esc és Tab kezelve', async () => {
  assert.ok(HTML.indexOf('<script src="a11y.js') > 0 && HTML.indexOf('<script src="a11y.js') < HTML.indexOf('<script src="catalog.js'));
  const A = await readFile('a11y.js', 'utf8');
  for (const needle of ["e.key==='Escape'", "e.key!=='Tab'", 'aria-modal', '.inert=', 'opener.focus()']) assert.ok(A.includes(needle), needle);
  assert.ok(CSS.includes(':focus-visible'), 'látható fókusz');
  assert.ok(/\[hidden\]\{display:none!important;\}/.test(CSS), 'a rejtett elem rejtve marad');
  // a fülek, színek, boltok gombok, állapotuk nem csak szín
  for (const cls of ['tab room', 'swatch', 'schip']) assert.ok(APP.includes(`<button type="button" class="${cls}`), cls);
  assert.ok((APP.match(/aria-pressed="\$\{/g) || []).length >= 5);
});

test('U05: nincs végtelen betöltés — hiba és lassú betöltés esetén üzenet és újrapróbálás', () => {
  assert.ok(CATJS.includes('setTimeout(()=>showError') && CATJS.includes('location.reload()'), 'időkorlát és újrapróbálás');
  assert.ok(CATJS.includes("auth.innerHTML=''"), 'a „Profil ellenőrzése…” sem marad kint');
  assert.ok(APP.includes("localStorage.setItem(DRAFT_KEY") && APP.includes('draftRestored=true'), 'a bevitt adat megmarad (piszkozat)');
  assert.ok(APP.includes('priceLoadFailed=true'), 'az élő árak hibája jelezve');
  assert.ok(HTML.includes('id="netBanner"') && HTML.includes('id="sizeMsg"'));
});

test('U06: a PDF és a bevásárlólista tartalmazza a változatot, cikkszámot, linket, feltételeket, dátumot', () => {
  const exp = APP.slice(APP.indexOf('  function exportOffer(){'), APP.indexOf("  ['len','wid','hei'].forEach("));
  for (const needle of ["t('variantLbl')", "t('skuLbl')", 'shortUrl(x.url)', 'conditionsHtml(cost)', "t('exMade')", 'PRICE_DATE', 'makeShareLink']) assert.ok(APP.includes(needle) && (exp.includes(needle) || APP.includes(needle)), needle);
  const shop = APP.slice(APP.indexOf('  function printShopping(){'), APP.indexOf("  document.getElementById('shopBtn')"));
  for (const needle of ["t('variantLbl')", 'shortUrl(it.url)', 'qtyText(it)', 'conditionsHtml(cost)', 'PRICE_DATE']) assert.ok(shop.includes(needle), 'bevásárlólista: ' + needle);
  const share = APP.slice(APP.indexOf('  function shareRoom(){'), APP.indexOf('  function shareError(){'));
  for (const needle of ["t('shareNot')", "t('shareItems')", "t('shareLayout')", 'id="shLink"']) assert.ok(share.includes(needle), 'megosztás: ' + needle);
});

// ---- V2 ----
const FOTO = await readFile('fotonezet.js', 'utf8');
test('V2: a terv a saját fotón mindenkinek működik, és a fotó nem hagyja el a gépet', () => {
  for (const id of ['lvFoto', 'lvFotoEmpty', 'lvPhotoFile', 'lvSampleBtn', 'lvTiers']) assert.ok(HTML.includes(`id="${id}"`), id);
  // az egyetlen hálózati kérés a saját mintafotó letöltése
  assert.deepEqual([...FOTO.matchAll(/fetch\(([^)]*)\)/g)].map(m => m[1]), ["'room-before-dreamr.jpg'"]);
  assert.ok(!/XMLHttpRequest|sendBeacon|WebSocket/.test(FOTO));
  assert.ok(FOTO.includes('Méretarányos vázlat') && FOTO.includes('t.stamp'), 'kiírja, hogy vázlat, a letöltött képen is');
});
test('V2: a fotós nézet szövegei magyarul és angolul is megvannak', () => {
  const a = FOTO.indexOf('const TXT = {'), T = new Function(FOTO.slice(a, FOTO.indexOf('const esc =', a)) + '; return TXT;')();
  assert.deepEqual(Object.keys(T.hu).sort(), Object.keys(T.en).sort());
  for (const [, k] of FOTO.matchAll(/\$\{t\.([a-zA-Z]+)\b/g)) assert.ok(T.hu[k] !== undefined, k);
});
test('V2: a képkészítő szerver a katalógus minden boltjának termékfotóját elfogadja', async () => {
  const src = await readFile('supabase/functions/latvany/index.ts', 'utf8'), re = new RegExp(src.match(/IMAGE_HOSTS = \/(.+)\/i;/)[1], 'i');
  const cat = JSON.parse(await readFile('data/catalog.json', 'utf8')), bad = new Set();
  for (const p of cat.products) for (const v of p.variants) if (v.image?.url && !re.test(v.image.url)) bad.add(new URL(v.image.url).host);
  assert.deepEqual([...bad], []);
});

test('V2: boltok árral — a rész megvan a Látványon, csak beférő, ugyanarra való és nem megszűnt terméket kínál', () => {
  for (const id of ['lvBasket', 'lvOffers', 'lvOne', 'lvStFoot', 'lvStOver']) assert.ok(HTML.includes(`id="${id}"`), id);
  const f = APP.slice(APP.indexOf('  function storeOffers(){'), APP.indexOf('  let oneUndo='));
  for (const needle of ['it.allowed', 'isGone(o)', 'itemFit(o,it.id).fits', 'RECO.sameUse(o,it)', 'isVerified(o)']) assert.ok(f.includes(needle), needle);
  assert.ok(APP.includes("t('stUnv')"), 'a nem ellenőrzött ár jelölve van');
});
test('V2: a szövegek nem ígérnek többet, mint amit a számítás tud', () => {
  const T = texts();
  for (const L of ['hu', 'en']) assert.ok(!/pontos árakkal|exact prices|ma ellenőrizve/.test(JSON.stringify(T[L])), L);
  assert.ok(!/pontos árakkal|ma ellenőrizve|naponta ellenőr|holnap már/i.test(HTML));
  assert.ok(!/data-i18n="(tzNowSum|lvSum)"/.test(HTML), 'az összeg felirata attól függ, ismert-e minden szállítási díj');
});

test('V2: minden termékkategóriának van saját rajza, és a fotók egy kapcsolóval levehetők', async () => {
  const { createRequire } = await import('node:module'), R = createRequire(import.meta.url)('../rajzok.js');
  const cat = JSON.parse(await readFile('data/catalog.json', 'utf8'));
  assert.deepEqual([...new Set(cat.products.map(p => p.category))].filter(c => !R.CATEGORIES.includes(c)), []);
  assert.ok(!/[<>"]/.test(R.svg('sofa', '"><script>').match(/fill="([^"]*)"/)[1]), 'hibás szín nem kerül a rajzba');
  assert.ok(CSS.includes('body.off-fotok .th img{display:none;}') && /SWITCHES=\[[^\]]*'fotok'/.test(APP));
});
