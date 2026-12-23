// DREAMR — méret kiolvasása a helyi boltok termékleírásából (tools/helyi-felvetel.mjs használja; tesztelhető).
// Méret a bolt leírásából. Csak címkézett vagy a bolt saját egységes formátuma szerinti adat — különben null.
// cat: a DREAMR-kategória (ágynál a rövidebb oldal a szélesség, kanapénál a hosszabb).
const AXIS = l => { l = l.toLowerCase().replace(/\.$/, '');
  if (/^(sz|sz[ée]|sz[ée]l|sz[ée]less[ée]g|hossz|hossz[úu]s[áa]g|h)$/.test(l)) return 'w';
  if (/^(m[ée]|m[ée]ly|m[ée]lys[ée]g)$/.test(l)) return 'd';
  if (/^(ma|mag|magass[áa]g|m|v)$/.test(l)) return 'h';
  if (/^(átm|átm[ée]r[őo])$/.test(l)) return 'dia';
  return null; };
export function parseDims(t, cat = '') {
  t = t.replace(/(\d),(\d)/g, '$1.$2').replace(/\u00d7|\*/g, 'x');
  const N = '(\\d{2,4}(?:\\.\\d+)?)(?:\\s*\\(\\+\\d+\\))?';
  const cm = (v, unit) => v == null ? null : Math.round(unit === 'mm' ? v / 10 : v);
  const fin = (o, how) => { if (o.dia && !o.w) { o.w = o.d = o.dia; }
    if (!(o.w > 0 && o.d > 0)) return null;
    if (o.w > 400 || o.d > 400 || o.w < 15 || o.d < 15) return null;
    return { w: o.w, d: o.d, h: o.h || null, how }; };
  let m;
  // Juro: „méretek: 100/55/42 cm” (szélesség/mélység/magasság)
  m = t.match(/m[ée]ret(?:ek)?\s*:?\s*(\d{2,3}(?:\.\d)?)\s*\/\s*(\d{2,3}(?:\.\d)?)\s*\/\s*(\d{2,3}(?:\.\d)?)\s*cm/i);
  if (m) return fin({ w: Math.round(+m[1]), d: Math.round(+m[2]), h: Math.round(+m[3]) }, 'méretek: sz/mé/ma');
  // fejléc, majd számok: „mag. × szél. × mély.: 55 × 40 × 40 cm”, „hossz/szél/mag: 160(+40) / 88 / 75 cm”, „átmérő/mag: 100 / 75 cm”
  m = t.match(new RegExp('([a-záéíóöőúü]{1,10}\\.?(?:\\s*[x/]\\s*[a-záéíóöőúü]{1,10}\\.?){1,2})\\s*:\\s*' + N + '(?:\\s*[x/]\\s*' + N + ')?(?:\\s*[x/]\\s*' + N + ')?\\s*(mm|cm)', 'i'));
  if (m) { const keys = m[1].split(/\s*[x/]\s*/).map(AXIS), vals = [m[2], m[3], m[4]], o = {};
    const hasLen = /hossz/i.test(m[1]); if (hasLen) keys.forEach((k, i) => { if (k === 'w' && !/hossz/i.test(m[1].split(/\s*[x/]\s*/)[i])) keys[i] = 'd'; });
    if (keys.every(Boolean)) { keys.forEach((k, i) => { if (vals[i] != null) o[k] = cm(+vals[i], m[5].toLowerCase()); });
      const r = fin(o, 'fejléces méret'); if (r) return r; } }
  // váltakozó: „ma: 870 x szé: 1280 x mé: 2076 mm”
  m = t.match(new RegExp('([a-záéíóöőúü]{1,10})\\.?\\s*:\\s*' + N + '\\s*x\\s*([a-záéíóöőúü]{1,10})\\.?\\s*:\\s*' + N + '(?:\\s*x\\s*([a-záéíóöőúü]{1,10})\\.?\\s*:\\s*' + N + ')?\\s*(mm|cm)', 'i'));
  if (m) { const o = {}, u = m[7].toLowerCase(); [[m[1], m[2]], [m[3], m[4]], [m[5], m[6]]].forEach(([k, v]) => { const a = k && AXIS(k); if (a && v) o[a] = cm(+v, u); });
    const r = fin(o, 'címkézett méret'); if (r) return r; }
  // összevont betűjel zárójelben: „Méretek (SzéxMaxMé): 115x48x55 cm”, „(ÁtmérőxMa): 80x40 cm”
  m = t.match(new RegExp('\\(\\s*([a-záéíóöőúü]{1,8}(?:\\s*x\\s*[a-záéíóöőúü]{1,8}){1,2})\\s*\\)\\s*:?\\s*' + N + '\\s*x\\s*' + N + '(?:\\s*x\\s*' + N + ')?\\s*(mm|cm)', 'i'));
  if (m) { const keys = m[1].split(/\s*x\s*/i).map(AXIS), vals = [m[2], m[3], m[4]], o = {};
    if (keys.every(Boolean)) { keys.forEach((k, i) => { if (vals[i] != null) o[k] = cm(+vals[i], m[5].toLowerCase()); });
      const r = fin(o, 'zárójeles betűjel'); if (r) return r; } }
  // címkézett külön sorok: Szélesség / Mélység / Magasság
  const lab = re => { const x = t.match(re); return x ? Math.round(+x[1]) : null; };
  const W0 = '(?<![a-záéíóöőúü])(?<!ülés |ülő |támla |fej |láb )';
  const w = lab(new RegExp(W0 + 'sz[ée]less[ée]g\\w*\\s*[:\\-]?\\s*(\\d{2,3}(?:\\.\\d)?)\\s*cm', 'i')), d = lab(new RegExp(W0 + 'm[ée]lys[ée]g\\w*\\s*[:\\-]?\\s*(\\d{2,3}(?:\\.\\d)?)\\s*cm', 'i')), h = lab(new RegExp(W0 + 'magass[áa]g\\w*\\s*[:\\-]?\\s*(\\d{2,3}(?:\\.\\d)?)\\s*cm', 'i'));
  if (w && d) return fin({ w, d, h }, 'címkézett');
  // Juro kárpitos/ágy: „külső méret: 240 × 112 cm” (+ „magasság: 36,5cm”)
  m = t.match(/k[üu]ls[őo]\s+m[ée]ret\s*:\s*(\d{2,3}(?:\.\d)?)\s*x\s*(\d{2,3}(?:\.\d)?)\s*cm/i);
  if (m) { const a = Math.round(+m[1]), b = Math.round(+m[2]); const big = Math.max(a, b), small = Math.min(a, b);
    return fin(cat === 'bed' ? { w: small, d: big, h } : { w: big, d: small, h }, 'külső méret'); }
  return null;
}

// Kategóriánkénti józansági határ (cm): ami ezen kívül esik, az valószínűleg alkatrész vagy más termékfajta.
const LIMITS = { sofa: [140, 60], chair: [55, 55], coffee: [40, 35], tv: [80, 25], nightstand: [25, 25], dtable: [60, 60], dchair: [35, 35], shoecab: [40, 18], bed: [80, 180], wardrobe: [50, 35], desk: [80, 45], ochair: [40, 40], barstool: [28, 28], shelf: [40, 20], sideboard: [80, 30], mirror: [20, 2] };
// Név szerinti szűrő kategóriánként: a bolt kategóriájában más termékfajta is lehet (pl. komód az éjjeliszekrények közt).
const NAME = { nightstand: /éjjeli/i, tv: /tv/i, shelf: /polc|könyv|térelválasztó/i, wardrobe: /gardrób|szekrény/i, chair: /fotel/i, bed: /ágy(?!nemű)/i, sofa: /kanapé|heverő|szófa/i, dchair: /^(?!.*bárszék).*szék/i, barstool: /bárszék/i, ochair: /szék/i, desk: /asztal/i, dtable: /asztal/i, coffee: /dohányzó|kávé|asztal/i, shoecab: /cipő/i, mirror: /^(?!.*előszobafal).*tükör/i };
// Ennél alacsonyabb magasság az adott fajtánál valószínűleg ülésmagasság vagy elírás → a magasságot nem vesszük át.
const MIN_H = { sofa: 60, chair: 60, dchair: 70, ochair: 80, dtable: 65, desk: 65, nightstand: 30, wardrobe: 120, bed: 25 };
const MAX_H = { tv: 100, nightstand: 90, coffee: 75, dtable: 90 };
export function plausible(cat, d, name = '') {
  if (/elem\b|alkatrész|magasító|alátét|kiegészítő|laptoptartó|lebegőpolc|matrac|fejtámla|ágyrács$|garnitúra|komód/i.test(name) && !(cat === 'tv' && /tv/i.test(name) && !/garnitúra/i.test(name))) return false;
  if (NAME[cat] && !NAME[cat].test(name)) return false;
  if (MAX_H[cat] && d.h && d.h > MAX_H[cat]) return false;
  if (MIN_H[cat] && d.h && d.h < MIN_H[cat]) d.h = null;
  const L = LIMITS[cat]; if (!L) return true;
  return d.w >= L[0] && d.d >= L[1];
}
