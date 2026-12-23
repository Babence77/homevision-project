// DREAMR — borsodi helyi boltok termékeinek felvétele a katalógusba (WooCommerce nyilvános Store API).
// Futtatás:  node tools/helyi-felvetel.mjs [--dry] [--store juro]
//
// Elvek:
//  - Csak a bolt nyilvános termékadata (a robots.txt-ben nem tiltott /wp-json/wc/store/v1 felület), kíméletes tempóban.
//  - Csak egyszerű (nem változatos) termék, raktáron, forintárral, képpel — és a tervezőhöz kötelező alapterülettel:
//    a méret a bolt saját termékleírásából jön (pl. „méretek: 100/55/42 cm”, „Szélesség: 120 cm”); ahol nem
//    egyértelmű, a termék kimarad (nem találgatunk).
//  - Kategóriánként legfeljebb `perCategory` darab, árszint szerint szétszórva (olcsó → prémium).
//  - Az ár ezután a napi árfrissítőben (update-prices.mjs) a termékoldal JSON-LD ajánlatából frissül.
import { readFile, writeFile } from 'node:fs/promises';

const arg = n => process.argv.includes('--' + n), argv = n => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : null; };
const DRY = arg('dry'), ONLY = argv('store');
const CFG = JSON.parse(await readFile('tools/helyi-boltok.json', 'utf8'));
const catalog = JSON.parse(await readFile('data/catalog.json', 'utf8'));
const TODAY = new Date().toISOString().slice(0, 10);
const UA = { 'User-Agent': 'Mozilla/5.0 (DREAMR katalógus; helyi boltok)' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const slug = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40).replace(/-$/, '');
const text = h => String(h || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|li|div|tr|h\d)>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&#8211;|&ndash;/g, '–').replace(/&#215;|&times;/g, 'x').replace(/[ \t]+/g, ' ');
const decode = s => text(s).replace(/\s+/g, ' ').trim();

import { parseDims, plausible } from './helyi-meret.mjs';
import { ldProducts } from './store-pages.mjs';
const colorOf = (name, t) => { const m = (name + ' ' + t).match(/sz[íi]n\s*:\s*([a-záéíóöőúüű][a-záéíóöőúüű /\-]{2,30})/i); return m ? m[1].split(/\s{2,}|\n/)[0].trim().replace(/\s+(anyag|méret).*$/i, '') : null; };
const materialOf = t => { const m = t.match(/anyag\w*\s*:\s*([^,\n.]{3,60})/i); return m ? m[1].trim() : null; };

async function getText(u) { for (let i = 0; i < 3; i++) { try { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(30000) }); if (r.ok) return await r.text(); if (r.status === 404) return null; } catch {} await sleep(2000 * (i + 1)); } return null; }

// VirtueMart (Bútor Nekem): kategórialista (lapozással) → termékoldal JSON-LD-je (név, kép, leírás, ár).
// Csak árszint szerint szétszórt mintát töltünk le (kategóriánként legfeljebb 4 × perCategory oldal), kíméletes tempóban.
async function vmCandidates(s, paths, cat, skip) {
  const urls = new Set();
  for (const path of paths) {
    const first = new URL(path, s.web).href, html = await getText(first); if (!html) continue;
    const pages = [html];
    const more = [...new Set([...html.matchAll(/href="([^"]*\/results,\d+-\d+\.html)"/g)].map(m => new URL(m[1], s.web).href))];
    for (const u of more.slice(0, 6)) { await sleep(600); const h = await getText(u); if (h) pages.push(h); }
    for (const h of pages) for (const m of h.matchAll(/href="([^"]+)"[^>]*>\s*Termék részletes adatai/g)) urls.add(new URL(m[1], s.web).href);
  }
  const list = [...urls].filter(u => !skip.has(u));
  const want = Math.min(list.length, s.perCategory * 4), sample = [];
  for (let i = 0; i < want; i++) sample.push(list[Math.round(i * (list.length - 1) / Math.max(1, want - 1))]);
  const cands = [];
  for (const u of [...new Set(sample)]) {
    await sleep(600);
    const html = await getText(u); if (!html) continue;
    const ps = ldProducts(html); if (ps.length !== 1) continue;
    const p = ps[0], offer = [].concat(p.offers || [])[0];
    const price = offer && offer.priceCurrency === 'HUF' ? Math.round(+offer.price) : 0;
    const img = [].concat(p.image || [])[0];
    if (!(price > 0) || !img) continue;
    const t = text(p.description || '');
    const name = decode(p.name || '');
    const dims = parseDims(t, cat); if (!dims || !plausible(cat, dims, name)) continue;
    const idm = u.match(/\/(\d+)-[^/]+\.html$/);
    cands.push({ p: { id: idm[1], sku: idm[1], slug: name, name, permalink: u, images: [{ src: img }], vm: true }, price, dims, t });
  }
  return cands;
}

async function getJSON(u) { for (let i = 0; i < 3; i++) { try { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(30000) }); if (r.ok) return { j: await r.json(), total: +r.headers.get('x-wp-totalpages') || 1 }; } catch {} await sleep(2000 * (i + 1)); } throw new Error('nem elérhető: ' + u); }

const have = new Set(catalog.products.flatMap(p => p.variants.map(v => v.id)));
const report = [], usedWc = new Set(), usedUrl = new Set();
for (const [store, s] of Object.entries(CFG.stores)) {
  if (ONLY && store !== ONLY) continue;
  const byCat = {}; for (const [wcCat, cats] of Object.entries(s.categories)) for (const cat of [].concat(cats)) (byCat[cat] ||= []).push(wcCat);
  for (const [cat, wcCats] of Object.entries(byCat)) {
    if (!catalog.categories[cat]) { report.push(`${store} ${cat}: ismeretlen DREAMR-kategória`); continue; }
    let cands = [], seen = new Set();
    if (s.platform === 'virtuemart') cands = await vmCandidates(s, wcCats, cat, usedUrl);
    else for (const wcCat of wcCats) for (let page = 1; page <= 5; page++) {
      const { j, total } = await getJSON(`${s.web}/wp-json/wc/store/v1/products?category=${wcCat}&per_page=100&page=${page}`);
      for (const p of j) {
        if (seen.has(p.id) || usedWc.has(store + ':' + p.id)) continue; seen.add(p.id);
        if (!['simple', 'variable'].includes(p.type) || !p.is_purchasable || p.is_in_stock === false || !p.images?.length) continue;
        const minor = p.prices.currency_minor_unit || 0, price = Math.round(+p.prices.price / 10 ** minor);
        if (p.type === 'variable' && p.prices.price_range && p.prices.price_range.min_amount !== p.prices.price_range.max_amount) continue; // eltérő árú változatok: nem egyértelmű
        if (p.prices.currency_code !== 'HUF' || !(price > 0)) continue;
        const t = text(p.description) + '\n' + text(p.short_description);
        const dims = parseDims(t, cat); if (!dims || !plausible(cat, dims, decode(p.name))) continue;
        cands.push({ p, price, dims, t });
      }
      if (page >= total) break; await sleep(500);
    }
    // árszint szerint szétszórt válogatás
    cands.sort((a, b) => a.price - b.price);
    const n = Math.min(s.perCategory, cands.length), pick = [];
    for (let i = 0; i < n; i++) pick.push(cands[Math.round(i * (cands.length - 1) / Math.max(1, n - 1))]);
    const uniq = [...new Map(pick.filter(Boolean).map(x => [x.p.id, x])).values()];
    report.push(`${store.padEnd(6)} ${cat.padEnd(11)} (wc ${wcCats.join('+')}): ${cands.length} megfelelő → ${uniq.length} felvéve`);
    const pool = catalog.assortment.pools[cat] || (catalog.assortment.pools[cat] = []);
    for (const { p, price, dims, t } of uniq) {
      usedWc.add(store + ':' + p.id); usedUrl.add(p.permalink);
      const name = decode(p.name), base = `${cat}.${store}-${slug(p.slug || name)}`, vid = `${base}.${slug(String(p.sku || p.id))}`;
      if (have.has(vid)) { if (!pool.includes(vid)) pool.push(vid); continue; }
      const url = p.permalink, src = { status: 'verified', source: url, checkedAt: TODAY, note: 'a bolt termékleírása (' + dims.how + ')' };
      const color = colorOf(name, t), material = materialOf(t);
      const variant = {
        id: vid, legacyKeys: [], store, sku: String(p.sku || p.id),
        name: { hu: name }, storeName: { value: name, status: 'verified', source: url, checkedAt: TODAY }, label: { hu: [color, `${dims.w}×${dims.d}${dims.h ? '×' + dims.h : ''} cm`].filter(Boolean).join(', ') },
        urls: { canonical: url, buy: url },
        basePrice: { amount: price, currency: 'HUF', basis: 'salesUnit', status: 'verified', source: url, checkedAt: TODAY },
        dimensions: { unit: 'cm', width: { value: dims.w, ...src }, depth: { value: dims.d, ...src }, height: dims.h ? { value: dims.h, ...src } : { value: null, status: 'missing' }, open: null, wallMounted: { value: cat === 'mirror', status: 'estimated', source: 'DREAMR feltételezés (termékfajta)' } },
        package: { status: 'missing' },
        attributes: { material: material ? { value: material, status: 'verified', source: url, checkedAt: TODAY } : { value: null, status: 'missing' }, color: color ? { value: color, status: 'verified', source: url, checkedAt: TODAY } : { value: null, status: 'missing' }, availability: p.vm ? { value: null, status: 'missing' } : { value: 'InStock', status: 'verified', source: url, checkedAt: TODAY }, offerPeriod: { value: null, status: 'missing' } },
        image: { url: p.images[0].src, status: 'verified', source: url, checkedAt: TODAY, productMatch: true, license: { status: 'unsettled', owner: store, note: 'Bolti termékfotó a bolt saját oldaláról; felhasználási engedély nincs rögzítve (partneri megállapodással rendezhető).' } },
        sale: null, requires: []
      };
      const pid = base;
      catalog.products.push({ id: pid, category: cat, family: name.split(/[ ,]/)[0], name: { hu: name }, variants: [variant] });
      have.add(vid); pool.push(vid);
      console.log(`${vid.padEnd(58)} ${String(price).padStart(7)} Ft  ${dims.w}×${dims.d}×${dims.h ?? '?'}  ${color || ''}`);
    }
  }
}
console.log('\n' + report.join('\n'));
// a boltok nyilvános adatai (név, város, cím, telefon, ármegjegyzés) és a webes árlista nélküli helyi boltok címjegyzéke
catalog.localStores = Object.fromEntries(Object.entries(CFG.stores).map(([id, s]) => [id, { label: s.label, city: s.city, address: s.address, phone: s.phone, web: s.web, priceNote: s.priceNote || null }]));
catalog.localDirectory = CFG.directory;
if (!DRY) { await writeFile('data/catalog.json', JSON.stringify(catalog, null, 1) + '\n'); console.log('\nKatalógus kiírva.'); } else console.log('\n(--dry: semmi nem íródott ki)');
