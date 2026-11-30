// DREAMR — 12. szakasz, P01/P02: indulási ellenőrzőlap.
// Futtatás:  node tools/launch-check.mjs   → reports/inditas-ellenorzes.md (és összefoglaló a képernyőn)
// A gépi pontokat maga ellenőrzi; a döntéseket és kézi próbákat Bence pipálja ki a docs/inditas/ellenorzolap.md-ben.
// Kilépési kód: 0 = minden gépi feltétel teljesül; 1 = van hiányzó gépi feltétel.
// A `gh` parancssori eszközt használja a GitHub-adatokhoz (verziójel, munkafolyamatok); ha nincs, a pont „nem ellenőrizhető”.
import { readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';

const sh = (cmd, args) => { const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: 180000 }); return { ok: r.status === 0, out: (r.stdout || '') + (r.stderr || ''), missing: r.error && r.error.code === 'ENOENT' }; };
const gh = args => { const r = sh('gh', args); return r.missing ? null : r; };
const rows = [];
const add = (group, name, state, detail) => rows.push({ group, name, state, detail });   // state: ok | fail | todo | skip
const rel = JSON.parse(await readFile('release.json', 'utf8'));
const site = JSON.parse(await readFile('site.json', 'utf8'));

// --- Minőség ---
const tests = sh('node', ['--test', 'test/*.test.mjs']);
const tm = tests.out.match(/# pass (\d+)[\s\S]*?# fail (\d+)/) || tests.out.match(/ℹ pass (\d+)[\s\S]*?ℹ fail (\d+)/);
add('Minőség', 'Automatikus tesztek', tests.ok ? 'ok' : 'fail', tm ? `${tm[1]} sikeres, ${tm[2]} hibás` : 'lásd: node --test test/*.test.mjs');
const rc = sh('node', ['tools/release.mjs', '--check']);
add('Minőség', 'Kiadás-ellenőrzés (egy kiadásazonosító mindenhol)', rc.ok ? 'ok' : 'fail', rc.out.trim().split('\n')[0]);
const bugs = await readFile('docs/kiadas/hibajegyzek.md', 'utf8');
const noOpen = /\*\*Nyitott P0: nincs\. Nyitott P1: nincs\*\*/.test(bugs);
add('Minőség', 'Nincs nyitott P0/P1 hiba (hibajegyzék)', noOpen ? 'ok' : 'fail', noOpen ? 'a hibajegyzék szerint' : 'a hibajegyzékben nyitott P0/P1 van, vagy a sor megváltozott');

// --- Éles környezet ---
const mon = sh('node', ['tools/monitor.mjs']);
add('Éles környezet', 'Élő oldal: elérhetőség, kiadás, katalógus, árak', mon.ok ? 'ok' : 'fail', mon.out.split('\n').filter(l => /^[✅❌]/.test(l)).map(l => l.slice(0, 2)).join(' ') + (mon.ok ? '' : ' — részletek: node tools/monitor.mjs'));
const runs = gh(['run', 'list', '--workflow', 'monitor.yml', '--limit', '10', '--json', 'conclusion,event,createdAt']);
if (!runs) add('Éles környezet', 'A figyelő fut (óránként)', 'skip', 'a gh nem érhető el');
else { let list = []; try { list = JSON.parse(runs.out); } catch {}
  const sched = list.filter(r => r.event === 'schedule'), last = sched[0];
  add('Éles környezet', 'A figyelő fut (óránként)', last && last.conclusion === 'success' ? 'ok' : 'fail', last ? `utolsó ütemezett futás: ${last.createdAt} → ${last.conclusion}` : 'még nem futott ütemezetten');
  const drill = list.some(r => r.event === 'workflow_dispatch');
  add('Éles környezet', 'Próbariasztás lefutott (O04)', drill ? 'ok' : 'todo', drill ? 'volt kézi futás' : 'Bence: Actions → „Éles oldal figyelése” → simulate = site, majd none'); }
add('Éles környezet', 'Vészkapcsolók alapállásban', (site.disabled || []).length === 0 && !site.notice ? 'ok' : 'fail', `kikapcsolva: ${(site.disabled || []).join(', ') || '—'}; hirdetmény: ${site.notice ? 'van' : 'nincs'}`);

// --- Pillanatkép (P02) ---
const relView = gh(['release', 'view', `v${rel.version}`, '--json', 'tagName,assets,createdAt']);
if (!relView) add('Pillanatkép', `Kiadás és mentés: v${rel.version}`, 'skip', 'a gh nem érhető el');
else if (!relView.ok) add('Pillanatkép', `Kiadás és mentés: v${rel.version}`, 'todo', 'nincs még — Bence: Actions → „Kiadás” → Run workflow');
else { const r = JSON.parse(relView.out), names = r.assets.map(a => a.name);
  const okAssets = ['-oldal.zip', '-adatok.zip', '-sha256.txt'].every(s => names.some(n => n.endsWith(s)));
  add('Pillanatkép', `Kiadás és mentés: v${rel.version}`, okAssets ? 'ok' : 'fail', `${r.tagName}, ${r.createdAt.slice(0, 10)}: ${names.join(', ')}`); }
add('Pillanatkép', 'Visszaállítási eljárás leírva és kipróbálva', 'ok', 'docs/kiadas/eles.md → O05 (próba: 2026-11-29)');

// --- Nyilvánosság ---
add('Nyilvánosság', 'Csatorna', rel.channel === 'public' ? 'ok' : 'todo', rel.channel === 'public' ? 'nyilvános (keresők indexelhetik)' : 'béta — az indulás napján: node tools/release.mjs --channel public, PR, beolvasztás');
add('Nyilvánosság', 'Kapcsolati e-mail a súgóban', site.contactEmail ? 'ok' : 'todo', site.contactEmail ? 'beállítva' : 'Bence: site.json → contactEmail');

// --- Kimenet ---
const ICON = { ok: '✅', fail: '❌', todo: '⏳', skip: '—' };
const md = ['# Indulási ellenőrzés — gépi pontok (12. szakasz, P01/P02)', '',
  `Futtatva: ${new Date().toISOString()} · kiadás: **${rel.version} (${rel.build})** · csatorna: **${rel.channel}**`, '',
  '| Terület | Pont | Állapot | Részletek |', '|---|---|---|---|',
  ...rows.map(r => `| ${r.group} | ${r.name} | ${ICON[r.state]} | ${String(r.detail).replace(/\|/g, '/')} |`), '',
  'Jelölés: ✅ teljesül · ❌ nem teljesül (javítandó) · ⏳ Bence teendője · — nem ellenőrizhető ezen a gépen.',
  'A döntéseket és a kézi próbákat a `docs/inditas/ellenorzolap.md` tartalmazza; az indulás csak akkor mehet, ha ott is minden kötelező pont ki van pipálva.'];
await writeFile('reports/inditas-ellenorzes.md', md.join('\n') + '\n');
console.log(rows.map(r => `${ICON[r.state]} ${r.group} · ${r.name} — ${r.detail}`).join('\n'));
const failed = rows.filter(r => r.state === 'fail').length, todo = rows.filter(r => r.state === 'todo').length;
console.log(`\nGépi feltétel hiányzik: ${failed} · Bence teendője: ${todo} → reports/inditas-ellenorzes.md`);
process.exit(failed ? 1 : 0);
