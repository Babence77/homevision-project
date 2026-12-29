// DREAMR — 10. szakasz (O03): kiadás és gyorsítótár. Futtatás: node --test test/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { check } from '../tools/release.mjs';

test('O03: minden hivatkozás ugyanazt a kiadást mutatja (HTML, program, katalógus, release.json)', async () => {
  const { rel, errors } = await check();
  assert.deepEqual(errors, []);
  assert.match(rel.build, /^dreamr-v\d+$/);
});

test('O03: régi HTML + új program vagy katalógus → egyszeri újratöltés, nem végtelen ciklus', async () => {
  const cat = await readFile('catalog.js', 'utf8'), app = await readFile('app.js', 'utf8');
  assert.match(cat, /fetch\('release\.json',\{cache:'no-store'\}\)/, 'az élő kiadást gyorsítótár nélkül kérdezi');
  assert.match(cat, /if\(done===why\) \{ console\.warn/, 'ugyanarra az eltérésre csak egyszer tölt újra');
  assert.ok(!/sessionStorage\.removeItem\(RELOAD_KEY\)/.test(cat), 'a jelzőt nem törli (különben ciklus lehetne)');
  assert.match(cat, /cat\.format!==CATALOG_FORMAT/, 'ismeretlen katalógusformátumot nem tölt be csendben');
  assert.match(app.split('\n').slice(0, 3).join('\n'), /DRCatalog\.staleBuild\('dreamr-v\d+'\)\) throw/, 'az app.js az első soraiban ellenőriz');
});

test('O06: a béta alatt egyik nyilvános oldal sincs nyitva a keresőknek; leírás, megosztási kép, súgólink megvan', async () => {
  // 12. szakasz: béta csatornán rejtve, nyilvánoson indexelhető; a 404 mindig rejtett (a --check is őrzi)
  const channel = JSON.parse(await readFile('release.json', 'utf8')).channel;
  for (const f of ['index.html', 'sugo.html']) assert.equal(/<meta name="robots" content="noindex, nofollow">/.test(await readFile(f, 'utf8')), channel === 'beta', f);
  assert.match(await readFile('404.html', 'utf8'), /<meta name="robots" content="noindex, nofollow">/);
  const html = await readFile('index.html', 'utf8');
  for (const p of ['og:title', 'og:description', 'og:image', 'og:url']) assert.match(html, new RegExp(`<meta property="${p}" content="[^"]+">`), p);
  assert.match(html, /<meta name="description" content="[^"]{50,}">/);
  assert.match(html, /<link rel="icon" href="data:image\/svg\+xml/);
  assert.match(html, /href="sugo\.html"/);
  const og = await readFile('og-image.jpg');
  assert.equal(og[0], 0xFF); assert.ok(og.length < 300000, 'a megosztási kép kicsi');
});

test('O06: a bemutató csak elérhető funkciót ígér (nincs AI, fiók vagy felhő; Mömax/Möbelix ára nem „ellenőrzött”)', async () => {
  const help = await readFile('sugo.html', 'utf8'), html = await readFile('index.html', 'utf8');
  assert.match(help, /Nem tud \(még\):<\/b> fiók és felhőmentés, AI-látványterv/);
  assert.match(help, /Mömax és Möbelix:<\/b>[^<]*<b>„nem ellenőrzött”<\/b>/);
  assert.ok(!/AI|mesterséges intelligencia/i.test(html.replace(/<!--[\s\S]*?-->/g, '').match(/<meta[^>]+(description|og:)[^>]+>/g).join(' ')), 'a leírás nem ígér AI-t');
  // az elérhetőség egy helyen (site.json), csak érvényes e-mail jelenik meg, máskülönben semleges szöveg
  const site = JSON.parse(await readFile('site.json', 'utf8'));
  assert.ok(site.contactEmail === '' || /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(site.contactEmail));
  assert.match(await readFile('sugo.js', 'utf8'), /a\.href = 'mailto:' \+ email; a\.textContent = email;/);
});

test('P05: a vészkapcsolók és a hirdetmény biztonságosak — csak ismert kapcsoló, sima szöveg, hiba esetén minden bekapcsolva', async () => {
  const app = await readFile('app.js', 'utf8'), css = await readFile('dreamr.css', 'utf8');
  const site = JSON.parse(await readFile('site.json', 'utf8'));
  assert.ok(Array.isArray(site.disabled), 'site.json: disabled lista');
  assert.match(app, /const SWITCHES=\['3d','share','pdf','house','latvany','fotok'\];/);
  assert.match(app, /off=Array\.isArray\(site\.disabled\)\?site\.disabled\.filter\(x=>SWITCHES\.includes\(x\)\):\[\]/, 'ismeretlen kapcsoló kimarad');
  assert.match(app, /el\.textContent=txt;/, 'a hirdetmény sima szöveg (nem HTML)');
  assert.match(app, /fetch\('site\.json',\{cache:'no-store'\}\)\.then\(r=>r\.ok\?r\.json\(\):null\)\.catch\(\(\)=>null\)/, 'hibás/elérhetetlen fájl → nincs kikapcsolás');
  assert.match(app, /var siteNotice=null;/, 'TDZ ellen var');
  for (const sel of ['body.off-3d #view3dBtn', 'body.off-share #shareBtn', 'body.off-pdf #exportBtn', 'body.off-pdf #slPrint', 'body.off-house #houseBtn']) assert.ok(css.includes(sel), sel);
});

// 2026-12-09: a Látványterv szerverhívását a CSP blokkolta („Nem sikerült elérni a szervert”) — a connect-src-ben benne kell lennie
test('Látványterv: a CSP engedi a szerveroldali függvény hívását', async () => {
  const { readFile } = await import('node:fs/promises');
  const html = await readFile('index.html', 'utf8'), cloud = await readFile('cloud.js', 'utf8');
  const base = cloud.match(/SUPABASE_URL = '([^']+)'/)[1];
  const csp = html.match(/connect-src ([^;"]+)/)[1].split(/\s+/);
  assert.ok(csp.includes(base + '/functions/v1/latvany'), 'connect-src: ' + csp.join(' '));
});
