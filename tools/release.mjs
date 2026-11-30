// DREAMR — 10. szakasz, O03: reprodukálható kiadás, egyetlen kiadásazonosítóval.
//
//   node tools/release.mjs --check          → ellenőrzi, hogy minden hivatkozás ugyanazt a kiadást mutatja (a tesztek is futtatják)
//   node tools/release.mjs 0.11.0           → új verzió: a build-szám eggyel nő, és mindenhol átíródik
//
// A kiadásazonosító (pl. dreamr-v15) itt szerepel, és mindig együtt változik:
//   release.json · index.html (<meta name="dreamr-build"> és minden ?v=) · catalog.js (BUILD) · app.js (staleBuild, 3D-modul ?v=)
// A böngésző ezek alapján ismeri fel, ha frissítés után régi HTML keveredne új programmal vagy katalógussal (catalog.js).
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const FILES = ['index.html', 'catalog.js', 'app.js'];
const read = async f => (await readFile(f, 'utf8'));
export async function check() {
  const rel = JSON.parse(await read('release.json'));
  const errors = [];
  if (!/^\d+\.\d+\.\d+$/.test(rel.version)) errors.push(`release.json: hibás verzió: ${rel.version}`);
  if (!/^dreamr-v\d+$/.test(rel.build)) errors.push(`release.json: hibás build: ${rel.build}`);
  for (const f of FILES) {
    const txt = await read(f);
    const found = [...new Set(txt.match(/dreamr-v\d+/g) || [])];
    if (!found.length) errors.push(`${f}: nincs kiadásazonosító`);
    for (const b of found) if (b !== rel.build) errors.push(`${f}: ${b} ≠ ${rel.build}`);
  }
  const html = await read('index.html');
  if (!html.includes(`<meta name="dreamr-build" content="${rel.build}">`)) errors.push('index.html: hiányzik a dreamr-build meta');
  for (const m of html.matchAll(/(?:src|href)="((?!https?:)[^"#]+\.(?:js|css))(\?v=[^"]*)?"/g)) if (!m[2]) errors.push(`index.html: verzió nélküli helyi fájl: ${m[1]}`);
  const cat = JSON.parse(await read('data/catalog.json'));
  if (cat.format !== rel.catalogFormat) errors.push(`data/catalog.json formátuma ${cat.format} ≠ ${rel.catalogFormat}`);
  if (!(await read('catalog.js')).includes(`CATALOG_FORMAT='${rel.catalogFormat}'`)) errors.push('catalog.js: más katalógusformátumot vár');
  return { rel, errors };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arg = process.argv[2];
  if (arg === '--check' || !arg) {
    const { rel, errors } = await check();
    if (errors.length) { console.error('Kiadás-ellenőrzés: HIBA\n- ' + errors.join('\n- ')); process.exit(1); }
    console.log(`Kiadás-ellenőrzés: rendben — ${rel.version} (${rel.build})`);
  } else {
    if (!/^\d+\.\d+\.\d+$/.test(arg)) { console.error('Használat: node tools/release.mjs <verzió, pl. 0.11.0> | --check'); process.exit(1); }
    const rel = JSON.parse(await read('release.json'));
    const next = 'dreamr-v' + (+rel.build.replace('dreamr-v', '') + 1);
    for (const f of FILES) {
      const txt = await read(f);
      await writeFile(f, txt.replace(/dreamr-v\d+/g, next));
    }
    await writeFile('release.json', JSON.stringify({ ...rel, version: arg, build: next }, null, 1) + '\n');
    const { errors } = await check();
    if (errors.length) { console.error('- ' + errors.join('\n- ')); process.exit(1); }
    console.log(`Új kiadás: ${arg} (${next}). Következő lépés: tesztek, commit, PR; beolvasztás után a „Kiadás” munkafolyamat (verziójel + mentés).`);
  }
}
