// DREAMR — a festék fül árainak frissítése az OBI termékoldaláról (data/festekek.json).
// Futtatás: node tools/festek-arak.mjs   (a napi árfrissítés része)
// Elv: csak a termékoldal saját cikkszámához tartozó árat fogadjuk el; hibánál a régi ár marad, és jelöljük.
import { readFile, writeFile } from 'node:fs/promises';
import { fetchWithRetry } from './store-pages.mjs';

const F = 'data/festekek.json';
const data = JSON.parse(await readFile(F, 'utf8'));
const now = new Date().toISOString();
let ok = 0, bad = 0, changed = 0;
export const obiPrice = (html, sku) => {
  const ids = (html.match(/var products = '([^']*)'/) || [])[1], costs = (html.match(/var productCosts = '([^']*)'/) || [])[1];
  if (!ids || !costs) return null;
  const i = ids.split(';').indexOf(String(sku)); if (i < 0) return null;
  const p = Math.round(+costs.split(';')[i]); return Number.isFinite(p) && p > 0 ? p : null;
};
for (const s of [...data.lines.flatMap(l => l.sizes), ...data.primer.sizes]) {
  const page = await fetchWithRetry(s.url);
  const price = page.status === 200 ? obiPrice(page.html, s.sku) : null;
  if (price) { if (price !== s.price) { console.log(`VÁLTOZÁS ${s.sku}: ${s.price} -> ${price}`); changed++; } s.price = price; s.status = 'ok'; s.checkedAt = now; ok++; }
  else { s.status = 'failed'; s.lastAttempt = now; s.reason = page.status === 200 ? 'nincs ár a termékoldalon' : `HTTP ${page.status || page.error}`; bad++; }
  await new Promise(r => setTimeout(r, 400));
}
data.checked = now.slice(0, 10);
await writeFile(F, JSON.stringify(data, null, 1) + '\n');
console.log(`Festékárak: ${ok} rendben, ${bad} sikertelen, ${changed} változott`);
if (bad > (ok + bad) * 0.3) process.exit(2);
