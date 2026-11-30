// DREAMR — 10. szakasz, O04: az éles oldal figyelése (a .github/workflows/monitor.yml óránként futtatja).
// Futtatás:  node tools/monitor.mjs [alap-URL]      → kilépési kód 0 = rendben, 1 = riasztás
//   DREAMR_SIMULATE=site|prices   — szándékos hiba a riasztás kipróbálásához
// Kimenet: emberi összefoglaló a standard kimenetre, és (ha GITHUB_OUTPUT van) a riasztás szövege a munkafolyamatnak.
// Személyes adat és titok nincs benne: csak nyilvános URL-ek, állapotkódok, dátumok és darabszámok.
import { appendFile, readFile } from 'node:fs/promises';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const DR = require('../catalog.js');

const BASE = (process.argv[2] || 'https://babence77.github.io/homevision-project/').replace(/\/?$/, '/');
const SIM = process.env.DREAMR_SIMULATE || '';
const MAX_PRICE_AGE_H = 36;          // a napi árfrissítés 04:00 UTC körül fut; 36 óra = egy kimaradt nap már riaszt
const DEPLOY_GRACE_MIN = 30;         // az utolsó commit (pl. beolvasztás) után ennyi idő kell, mire a GitHub Pages kiszolgálja
const checks = [];
const ok = (name, pass, detail = '') => checks.push({ name, pass: !!pass, detail });

async function get(path, asJson) {
  const url = (SIM === 'site' && path === '' ? BASE + 'nincs-ilyen-oldal/' : BASE + path) + (path.endsWith('.json') ? `?m=${Date.now()}` : '');
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'DREAMR-figyelo' }, signal: AbortSignal.timeout(20000), cache: 'no-store' });
    const body = r.ok ? (asJson ? await r.json() : await r.text()) : null;
    return { status: r.status, body };
  } catch (e) { return { status: 0, body: null, error: e.name === 'TimeoutError' ? 'időtúllépés' : e.message }; }
}

// 1) az oldal elérhető, és a várt kiadást szolgálja ki
const index = await get('', false);
ok('Az oldal elérhető', index.status === 200, `HTTP ${index.status}${index.error ? ' — ' + index.error : ''}`);
const liveBuild = index.body && (index.body.match(/<meta name="dreamr-build" content="([^"]+)">/) || [])[1];
const repoRel = JSON.parse(await readFile('release.json', 'utf8'));
let relAgeMin = Infinity;
try { relAgeMin = (Date.now() / 1000 - +execSync('git log -1 --format=%ct').toString().trim()) / 60; } catch {}
if (index.status === 200) ok('A kiszolgált kiadás a legutóbbi', liveBuild === repoRel.build || relAgeMin < DEPLOY_GRACE_MIN,
  `élő: ${liveBuild || '—'}, repó: ${repoRel.build}${liveBuild !== repoRel.build && relAgeMin < DEPLOY_GRACE_MIN ? ' (friss kiadás, még települhet)' : ''}`);
const rel = await get('release.json', true);
ok('release.json elérhető és egyezik a HTML-lel', rel.status === 200 && rel.body && rel.body.build === liveBuild, `HTTP ${rel.status}, ${rel.body && rel.body.build}`);

// 2) a katalógus betölthető és értelmezhető (ugyanazzal a kóddal, mint a böngészőben)
const cat = await get('data/catalog.json', true), leg = await get('data/legacy-v1.json', true);
let variants = 0, catErr = '';
try { variants = DR.fromJSON(cat.body, leg.body).allItems().length; } catch (e) { catErr = e.message; }
ok('A katalógus betölthető', cat.status === 200 && cat.body && cat.body.format === repoRel.catalogFormat && variants >= 50,
  `HTTP ${cat.status}, formátum ${cat.body && cat.body.format}, ${variants} változat${catErr ? ' — ' + catErr : ''}`);

// 3) az árak frissek, és a napi frissítés egészséges
const prices = await get('prices.json', true);
const p = prices.body;
const ageH = p && p.updated ? (Date.now() - Date.parse(p.updated)) / 36e5 : Infinity;
ok('Az árak frissek', prices.status === 200 && ageH <= (SIM === 'prices' ? -1 : MAX_PRICE_AGE_H), `utolsó frissítés: ${p && p.updated || '—'} (${Number.isFinite(ageH) ? ageH.toFixed(1) + ' órája' : 'ismeretlen'})`);
if (p && p.run) {
  const bad = Object.entries(p.run.stores || {}).filter(([, s]) => !s.expectBlocked && s.failRate > 0.25).map(([k, s]) => `${k}: ${(s.failRate * 100).toFixed(0)}%`);
  ok('Az árfrissítés hibaaránya rendben (≤ 25% boltonként)', p.run.healthy !== false && !bad.length, bad.join(', ') || 'rendben');
}

// Belépés: az első kiadásban a fiók ki van kapcsolva (cloud.js: DRFeatures.cloud = false), így nincs mit figyelni.
const failed = checks.filter(c => !c.pass);
const lines = checks.map(c => `${c.pass ? '✅' : '❌'} ${c.name} — ${c.detail}`);
console.log(`DREAMR figyelő — ${new Date().toISOString()} — ${BASE}${SIM ? ` (PRÓBA: ${SIM})` : ''}\n` + lines.join('\n'));
if (process.env.GITHUB_OUTPUT) {
  const summary = [`Ellenőrizve: ${new Date().toISOString()} · ${BASE}${SIM ? ` · **próbariasztás (${SIM})**` : ''}`, '', ...lines.map(l => '- ' + l)].join('\n');
  await appendFile(process.env.GITHUB_OUTPUT, `failed=${failed.length ? 'true' : 'false'}\nsummary<<EOF_DREAMR\n${summary}\nEOF_DREAMR\n`);
}
process.exit(failed.length ? 1 : 0);
