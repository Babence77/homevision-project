// DREAMR — adatvédelmi és biztonsági tesztek (7. szakasz S01–S06, 8. szakasz I01). Futtatás: node --test test/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { processFeed } from '../scripts/import-lib.mjs';
const require = createRequire(import.meta.url);
const DR = require('../catalog.js');

const RAW = JSON.parse(await readFile('data/catalog.json', 'utf8'));
const CAT = DR.fromJSON(RAW, JSON.parse(await readFile('data/legacy-v1.json', 'utf8')));
const APP = await readFile('app.js', 'utf8'), HTML = await readFile('index.html', 'utf8'), CLOUD = await readFile('cloud.js', 'utf8');
const OPTS = { styles: ['modern', 'skandinav', 'minimalista', 'japandi', 'luxus', 'ipari'], colors: ['white', 'greige', 'grey', 'sage', 'blue', 'sand', 'terra', 'char'] };
const VID = CAT.slotsFor('nappali', 'modern')[0].options[0].vid;

test('S06: rosszindulatú megosztott terv — a tisztító csak ismert mezőt és értéket enged tovább', () => {
  const evil = {
    format: 'dreamr-plan/2', room: 'nappali', style: 'modern', len: '4"><script>', wid: 1e9, hei: -1, color: '"><img src=x onerror=alert(1)>', budget: 'x',
    itemColors: { sofa: '"><svg onload=alert(1)>', chair: '#12ab9f', __proto__: { polluted: true } },
    sel: { 'nappali:modern:sofa': VID, 'nappali:modern:chair': 'nincs.ilyen.termek', '<b>:x:y': VID },
    quantity: { sofa: 99, nincs: 3 }, off: ['sofa', '<img>'], locked: ['nappali:modern:sofa', 'javascript:alert(1)'],
    pos: { 'nappali:modern:sofa': { x: 10, y: '20' }, 'nappali:modern:lamp': { x: 'alert(1)', y: 0 } }, rot: { 'nappali:modern:tv': 45, 'nappali:modern:coffee': 90 },
    door: { wall: 'roof', offset: 'x', width: 999 }, tvPlacement: '<script>', zone: 'Z',
    replaced: { 'nappali:modern:sofa': { from: { name: '<img src=x onerror=1>', url: 'javascript:alert(1)' }, to: { name: 'ok', url: 'https://www.ikea.com/x' } } },
    picked: { 'nappali:modern:sofa': { how: 'search', from: 'nincs' }, 'nappali:modern:chair': { how: 'evil' } },
    snap: { known: 1, lines: [{ id: 'sofa', url: 'javascript:x', unitPrice: 5 }, { id: '<x>', unitPrice: 1 }] },
    extra: '<script>alert(1)</script>', name: 'Kiss Péter', email: 'valaki@example.com'
  };
  const c = DR.fromJSON(RAW, null).sanitizePlan(evil, OPTS);
  assert.equal(c.len, 4); assert.equal(c.wid, 5); assert.equal(c.hei, 2.7); assert.equal(c.color, 'white'); assert.equal(c.budget, 600000);
  assert.deepEqual(c.itemColors, { chair: '#12ab9f' });
  assert.equal({}.polluted, undefined, 'nincs prototípus-szennyezés');
  assert.deepEqual(Object.keys(c.sel), ['nappali:modern:sofa']);
  assert.deepEqual(c.quantity, { sofa: 8 }); assert.deepEqual(c.off, ['sofa']); assert.deepEqual(c.locked, ['nappali:modern:sofa']);
  assert.deepEqual(c.pos, { 'nappali:modern:sofa': { x: 10, y: 20 } }); assert.deepEqual(c.rot, { 'nappali:modern:coffee': 90 });
  assert.deepEqual(c.door, { wall: 'bottom', offset: 40, width: 80 }); assert.equal(c.tvPlacement, null); assert.equal(c.zone, null);
  assert.equal(c.replaced['nappali:modern:sofa'].from.url, null, 'javascript: link kiesik');
  assert.deepEqual(c.picked, { 'nappali:modern:sofa': { how: 'search', from: null, at: '' } });
  assert.deepEqual(c.snap.lines.map(l => [l.id, l.url]), [['sofa', null]]);
  for (const k of ['extra', 'name', 'email']) assert.ok(!(k in c), k + ' nem jut tovább');
  assert.throws(() => DR.fromJSON(RAW, null).sanitizePlan({ room: '<x>', style: 'modern' }, OPTS));
  assert.throws(() => DR.fromJSON(RAW, null).sanitizePlan('nem objektum', OPTS));
});

test('S01: a megosztott link nem hordoz személyes adatot (a konfiguráció mezői rögzítettek)', () => {
  const fn = APP.slice(APP.indexOf('  function currentConfig(){'), APP.indexOf('  function makeShareLink(){'));
  const keys = [...fn.matchAll(/\b([a-zA-Z]+):/g)].map(m => m[1]);
  const allowed = new Set(['format', 'room', 'style', 'palette', 'paint', 'len', 'wid', 'hei', 'color', 'budget', 'tvPlacement', 'fulfillment', 'zone', 'stores', 'quantity', 'itemColors', 'sel', 'replaced', 'off', 'pos', 'rot', 'locked', 'door', 'picked', 'tech', 'customPal', 'auto']); // auto: a kerethez igazítás visszaállítási adatai (termékazonosítók, darabszám); tech: konnektor/kapcsoló falpozíciók (technika.js sanitize), személyes adat nélkül
  assert.deepEqual(keys.filter(k => !allowed.has(k)), [], 'csak ismert tervmező');
  assert.ok(!/name|email|user/i.test(keys.join(',')));
  const share = APP.slice(APP.indexOf('  function makeShareLink(){'), APP.indexOf('  function shareRoom(){'));
  assert.ok(share.includes("snap.lines=snap.lines.map(({url,...l})=>l)"), 'a pillanatkép linkek nélkül');
  assert.ok(share.includes("'#c='"), 'a terv a # utáni részben (nem megy a szerverre)');
});

test('S06: a feedből érkező HTML/szkript a névben karanténba kerül', async () => {
  const xml = (await readFile('test/fixtures/feeds/minta-heureka.xml', 'utf8')).replace('MINTA Lido 3 személyes kanapé, szürke', 'Lido &lt;img src=x onerror=alert(1)&gt; kanapé');
  const cfg = JSON.parse(await readFile('test/fixtures/feeds/minta.config.json', 'utf8')).feeds.minta;
  const r = processFeed(xml, cfg, RAW, '2026-11-28T06:00:00.000Z');
  const q = r.quarantine.find(x => x.itemId === 'MINTA-1001');
  assert.ok(q && q.reasons.some(x => /HTML-jelölés/.test(x)), JSON.stringify(r.quarantine.map(x => x.reasons)));
});

test('S06: a katalógus szövegei és linkjei biztonságosak', () => {
  for (const it of CAT.allItems()) {
    assert.ok(!/[<>]/.test(it.name), it.vid + ': jelölés a névben');
    assert.match(it.url, /^https:\/\//, it.vid);
    if (it.variant.image && it.variant.image.url) assert.match(it.variant.image.url, /^https:\/\//, it.vid + ' kép');
  }
});

test('S06: a felület nem szúr be nyers külső szöveget vagy ellenőrizetlen linket', () => {
  assert.equal((APP.match(/\$\{(it|o|l|x|r|p|a\.ref)\.(name|styleLabel|sizeStr|url|forName)\}/g) || []).length, 0, 'nyers név/link a sablonban');
  const hrefs = [...APP.matchAll(/(href|src)="\$\{([^}]*)\}"/g)].map(m => m[2]);
  for (const h of hrefs) assert.ok(/safeUrl\(|^escapeHtml\(link\)$|^escapeHtml\(image\)$|^escapeHtml\(res\.url\)$/.test(h), 'link ellenőrzés nélkül: ' + h);
  assert.ok(/const safeUrl=u=>typeof u==='string'&&\/\^https:/.test(APP));
  assert.ok(APP.includes("if(it && HEX6.test(state.itemColors[it.id]||''))"), 'a szín csak #rrggbb lehet');
  assert.ok(APP.includes('CAT.sanitizePlan(r.config,PLAN_OPTS)'), 'betöltés tisztítással');
  assert.ok(APP.includes('m[1].length>20000'), 'a megosztott link mérete korlátozott');
});

test('S06: tartalombiztonsági szabály (CSP) — nincs inline szkript, az importmap hash-sel engedélyezett', () => {
  const csp = HTML.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
  const script = csp.split(';').map(s => s.trim()).find(s => s.startsWith('script-src'));
  assert.ok(!script.includes('unsafe-inline') && !script.includes('unsafe-eval'));
  assert.ok(csp.includes("object-src 'none'") && csp.includes("base-uri 'self'"));
  const map = HTML.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1];
  assert.ok(script.includes("'sha256-" + createHash('sha256').update(map).digest('base64') + "'"), 'az importmap hash-e egyezik');
  assert.ok(!/<script(?![^>]*\bsrc=)(?![^>]*type="importmap")[^>]*>/.test(HTML), 'nincs más inline szkript');
  assert.ok(!/\son[a-z]+="/.test(HTML), 'nincs inline eseménykezelő');
});

test('S03/I01: az első kiadás fiók, felhő és AI nélkül — nincs működést ígérő gomb vagy állítás', () => {
  assert.match(CLOUD, /window\.DRFeatures = Object\.freeze\(\{ cloud: false, ai: false \}\)/);
  assert.ok(CLOUD.includes('if (!window.DRFeatures.cloud) return;'));
  assert.ok(!HTML.includes('supabase-js'), 'a Supabase-könyvtár sem töltődik be');
  assert.ok(APP.includes('(FEATURES.ai&&window.HVCloud&&window.HVCloud.enabled)?`<button class="pr" id="aiBtn"'), 'az AI-gomb csak bekapcsolt AI-nál');
  assert.ok(!/\bAI\b/.test(HTML.replace(/<!--[\s\S]*?-->/g, '')), 'az oldal szövegében nincs AI-ígéret');
  const tail = APP.slice(APP.indexOf('  // ---- 7–8. szakasz szövegei'), APP.indexOf('  const t=k=>T[state.lang][k];'));
  for (const k of ['heroKicker', 'precisionNote', 'tvChoiceText']) for (const L of ['hu', 'en']) assert.ok(tail.includes(k + ':'), k);
  assert.ok(!/AI/.test(tail.match(/heroKicker:'[^']*'/g).join('') + tail.match(/tvChoiceText:'[^']*'/g).join('') + tail.match(/precisionNote:'[^']*'/g).join('')));
});

test('S02: adatbázis-szabályok — saját sor, kliens-azonosítóban nem bízik, vendég semmit; AI-keret atomi', async () => {
  const sql = await readFile('supabase-setup.sql', 'utf8'), ai = await readFile('supabase-ai-setup.sql', 'utf8');
  assert.ok(sql.startsWith('--'), 'a fájl első sora nem sérült');
  for (const p of ['for select to authenticated using (auth.uid() = user_id)', 'for insert to authenticated with check (auth.uid() = user_id)',
    'for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)', 'for delete to authenticated using (auth.uid() = user_id)',
    'revoke all on public.houses from anon', 'force row level security', 'default auth.uid()']) assert.ok(sql.includes(p), p);
  assert.ok(ai.includes('on conflict (user_id, day) do update set count = ai_renders.count + 1') && ai.includes('where ai_renders.count < p_daily'), 'atomi foglalás');
  assert.ok(ai.includes('revoke all on function public.reserve_ai_render'));
  const fn = await readFile('supabase/functions/render/index.ts', 'utf8');
  assert.ok(!fn.includes('"Access-Control-Allow-Origin": "*"'), 'CORS nem nyitott mindenkinek');
  assert.ok(fn.includes('reserve_ai_render') && fn.includes('release_ai_render'));
  assert.ok(!/detail:/.test(fn), 'a szolgáltató hibarészlete nem megy ki');
});

test('S01/S06: nincs titkos kulcs a kliensoldali fájlokban', async () => {
  const files = (await readdir('.')).filter(f => /\.(js|html|mjs|json)$/.test(f));
  for (const f of files) {
    const s = await readFile(f, 'utf8');
    assert.ok(!/service_role|sb_secret_|REPLICATE_API_TOKEN\s*=\s*['"]r8_/.test(s.replace(/\/\/.*$/gm, '')), f);
  }
  assert.match(CLOUD, /SUPABASE_ANON_KEY = 'sb_publishable_/);
});
