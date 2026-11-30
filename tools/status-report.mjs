// DREAMR — 12. szakasz, P05/P06: állapotjelentés egy időszakra (első nap, első hét, heti ellenőrzés).
// Futtatás:  node tools/status-report.mjs [napok=7] [kimenet.md]
// Adatforrás: a git-történet (napi árfrissítések), a GitHub (figyelő futásai, riasztás-hibajegyek; a `gh` eszközzel)
// és az élő oldal pillanatnyi állapota (tools/monitor.mjs). Személyes adat nincs benne.
import { writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';

const days = Math.max(1, +(process.argv[2] || 7)), out = process.argv[3] || null;
const since = new Date(Date.now() - days * 864e5), sinceIso = since.toISOString();
const run = (cmd, args) => { const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: 180000, maxBuffer: 64e6 }); return { ok: r.status === 0, out: r.stdout || '', err: r.stderr || '', missing: !!(r.error && r.error.code === 'ENOENT') }; };
const L = [];
L.push(`# DREAMR állapotjelentés — az elmúlt ${days} nap`, '', `Időszak: ${sinceIso.slice(0, 16).replace('T', ' ')} – ${new Date().toISOString().slice(0, 16).replace('T', ' ')} (UTC)`, '');

// 1) Élő oldal most
const mon = run('node', ['tools/monitor.mjs']);
L.push('## Élő oldal most', '', ...mon.out.split('\n').filter(l => /^[✅❌]/.test(l)).map(l => '- ' + l), '');

// 2) Figyelő futásai
const ghRuns = run('gh', ['run', 'list', '--workflow', 'monitor.yml', '--limit', '500', '--created', `>=${sinceIso.slice(0, 10)}`, '--json', 'conclusion,event,createdAt']);
if (ghRuns.missing || !ghRuns.ok) L.push('## Figyelő', '', '- nem lekérdezhető (gh nem érhető el vagy nincs jogosultság)', '');
else { const rs = JSON.parse(ghRuns.out || '[]').filter(r => r.event === 'schedule' && Date.parse(r.createdAt) >= since);
  const ok = rs.filter(r => r.conclusion === 'success').length, bad = rs.filter(r => r.conclusion && r.conclusion !== 'success');
  L.push('## Figyelő (óránként)', '', `- Futások: ${rs.length} · sikeres: ${ok} · hibás: ${bad.length}${rs.length ? ` · rendelkezésre állás a mérések szerint: ${(100 * ok / rs.length).toFixed(1)}%` : ''}`,
    ...bad.slice(0, 10).map(r => `  - ${r.createdAt} → ${r.conclusion}`), ''); }

// 3) Riasztások
const iss = run('gh', ['issue', 'list', '--label', 'riasztas', '--state', 'all', '--limit', '100', '--json', 'number,title,state,createdAt,closedAt']);
if (!iss.missing && iss.ok) { const is = JSON.parse(iss.out || '[]').filter(i => Date.parse(i.createdAt) >= since || i.state === 'OPEN');
  L.push('## Riasztások', '', is.length ? is.map(i => `- #${i.number} ${i.state === 'OPEN' ? '**NYITOTT**' : 'lezárva ' + (i.closedAt || '').slice(0, 16)} — nyitva: ${i.createdAt.slice(0, 16)}`).join('\n') : '- nem volt', ''); }

// 4) Árfrissítés (a git-történetből: minden napi commit prices.json-ja)
const log = run('git', ['log', `--since=${sinceIso}`, '--format=%H %cI', '--', 'prices.json']);
const commits = log.out.trim() ? log.out.trim().split('\n').map(l => l.split(' ')) : [];
L.push('## Árfrissítés', '', `- Frissítések az időszakban: ${commits.length} (napi 1 a várt)`);
for (const [sha, at] of commits.slice(0, 31)) {
  const show = run('git', ['show', `${sha}:prices.json`]); let p = null; try { p = JSON.parse(show.out); } catch {}
  if (!p || !p.run) { L.push(`  - ${at.slice(0, 10)}: nem értelmezhető`); continue; }
  const st = Object.entries(p.run.stores || {}).map(([k, s]) => `${k} ${s.ok}/${s.total}`).join(', ');
  const dur = p.run.startedAt && p.run.finishedAt ? Math.round((Date.parse(p.run.finishedAt) - Date.parse(p.run.startedAt)) / 1000) : null;
  L.push(`  - ${at.slice(0, 10)}: ${p.run.healthy === false ? '❌ hibás' : '✅ rendben'} · ${st}${dur != null ? ` · importidő ${dur} mp` : ''}`);
}
L.push('');

// 5) Költség és támogatás (nem gépi adat)
L.push('## Költség', '', '- Fizetős szolgáltatás nincs: GitHub Pages és Actions (nyilvános repó, ingyenes keret). Az AI és a fiók ki van kapcsolva, így AI-költség nem keletkezhet.', '',
  '## Kézi pontok (a felelős tölti ki)', '', '- [ ] Támogatási bejelentések (projekt e-mail) átnézve — darab: __, ebből hiba: __ (felvéve a hibajegyzékbe)',
  '- [ ] A vészkapcsolók és a hirdetmény állapota szándékos (`site.json`)', '- [ ] Nyitott riasztás nincs, vagy van felelőse', '- [ ] Döntés: kell-e beavatkozás (kikapcsolás, visszaállítás — `docs/inditas/mukodtetes.md`)', '');
const text = L.join('\n');
if (out) await writeFile(out, text + '\n'); else console.log(text);
