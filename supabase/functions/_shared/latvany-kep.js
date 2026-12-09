// DREAMR — AI-látvány: szobavédelem és átméretezés, FÜGGŐSÉG NÉLKÜL (képformátum: { w, h, px: RGB Uint8Array }).
// Közös modul: a próbakör (tools/ai-kep.mjs) és a böngészős „Látványterv saját fotóból” (latvany.js) is ezt használja,
// így az elfogadott szobavédelem (2026-12-08) változatlanul kerül éles használatba. NE módosítsd kérés nélkül.

// ---------- átméretezés (bilineáris; kicsinyítésnél előtte dobozszűrő, hogy ne legyen recés) ----------
export function resize(img, W, H) {
  let src = img;
  while (src.w >= W * 2 && src.h >= H * 2) src = half(src);
  const { w, h, px } = src, out = new Uint8Array(W * H * 3), sx = w / W, sy = h / H;
  for (let y = 0; y < H; y++) {
    const fy = Math.min(h - 1, Math.max(0, (y + 0.5) * sy - 0.5)), y0 = Math.floor(fy), y1 = Math.min(h - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < W; x++) {
      const fx = Math.min(w - 1, Math.max(0, (x + 0.5) * sx - 0.5)), x0 = Math.floor(fx), x1 = Math.min(w - 1, x0 + 1), tx = fx - x0;
      for (let c = 0; c < 3; c++) {
        const a = px[(y0 * w + x0) * 3 + c], b = px[(y0 * w + x1) * 3 + c], d = px[(y1 * w + x0) * 3 + c], e = px[(y1 * w + x1) * 3 + c];
        out[(y * W + x) * 3 + c] = Math.round((a * (1 - tx) + b * tx) * (1 - ty) + (d * (1 - tx) + e * tx) * ty);
      }
    }
  }
  return { w: W, h: H, px: out };
}
function half({ w, h, px }) {
  const W = w >> 1, H = h >> 1, out = new Uint8Array(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) {
    const i = ((2 * y) * w + 2 * x) * 3 + c;
    out[(y * W + x) * 3 + c] = (px[i] + px[i + 3] + px[i + w * 3] + px[i + w * 3 + 3] + 2) >> 2;
  }
  return { w: W, h: H, px: out };
}

// ---------- szobavédelem ----------
// base: az alap (eredeti fotó, vagy javításnál az előző kész kép), gen: a modell képe (bármilyen méretben),
// zones: [[x0,y0,x1,y1], ...] a kép arányában — csak ezeken belül változhat a kép.
// Vissza: { img, outsideChanged, aspectOk, keptShare }
//   outsideChanged: a kereteken KÍVÜLI terület hányada, ahol a modell érdemben változtatott (pl. átfestett fal, elmozdult kamera)
// keret → sokszög; pont a sokszögben; pont távolsága a sokszög széleitől (mind a kép arányában, 0–1)
export const polyOf = z => Array.isArray(z) ? [[z[0], z[1]], [z[2], z[1]], [z[2], z[3]], [z[0], z[3]]] : z.poly;
const bboxOf = P => [Math.min(...P.map(p => p[0])), Math.min(...P.map(p => p[1])), Math.max(...P.map(p => p[0])), Math.max(...P.map(p => p[1]))];
export function inPoly(P, x, y) { let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; }
  return c; }
function distPoly(P, x, y) { let d = Infinity;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, ay] = P[j], [bx, by] = P[i], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)) : 0; d = Math.min(d, Math.hypot(x - ax - t * dx, y - ay - t * dy)); }
  return d; }
export function protectRoom(base, gen, zones, opts = {}) {
  const aspectOk = Math.abs(Math.log((gen.w / gen.h) / (base.w / base.h))) < 0.03;
  // a modell képe általában nagyobb felbontású, mint a fotó: a bútorok élessége ne vesszen el → a NAGYOBB méreten illesztünk
  //   (2026-12-08: a 1792 px-es képet 844 px-re kicsinyítettük, a bútorok elmosódtak)
  if (aspectOk && gen.w > base.w) base = resize(base, gen.w, gen.h);
  const { w, h } = base;
  const g = resize(gen, w, h);
  // a különbségtérkép kicsinyített rácson (zajtűrőbb és gyors): kb. 384 px széles
  const S = Math.max(1, Math.round(w / 384)), gw = Math.ceil(w / S), gh = Math.ceil(h / S);
  const diff = new Float32Array(gw * gh);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    let sum = 0, n = 0;
    for (let yy = y * S; yy < Math.min(h, (y + 1) * S); yy++) for (let xx = x * S; xx < Math.min(w, (x + 1) * S); xx++) {
      const i = (yy * w + xx) * 3; sum += Math.abs(base.px[i] - g.px[i]) + Math.abs(base.px[i + 1] - g.px[i + 1]) + Math.abs(base.px[i + 2] - g.px[i + 2]); n++;
    }
    diff[y * gw + x] = sum / n / 3;
  }
  // a keretek (kicsit nagyobbra véve, lefelé többel — ott vannak a lábak és az árnyék).
  // Egy keret lehet [x0, y0, x1, y1] vagy { poly: [[x, y], ...] } (elforgatott keret).
  const pad = opts.pad ?? 0.025, down = opts.down ?? 0.04;
  const Z = zones.map(polyOf), X = (opts.exclude || []).map(polyOf);
  const zoneMask = new Uint8Array(gw * gh);
  for (const P of Z) { const [bx0, by0, bx1, by1] = bboxOf(P);
    const x0 = Math.max(0, Math.floor((bx0 - pad) * gw)), x1 = Math.min(gw, Math.ceil((bx1 + pad) * gw));
    const y0 = Math.max(0, Math.floor((by0 - pad) * gh)), y1 = Math.min(gh, Math.ceil((by1 + down) * gh));
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const u = (x + 0.5) / gw, v = (y + 0.5) / gh;
      if (inPoly(P, u, v) || inPoly(P, u, v - down) || distPoly(P, u, v) <= pad) zoneMask[y * gw + x] = 1; }
  }
  // opts.exclude: más bútorok keretei — oda nem nyúlhat. Az átfedésben alapból a saját, pontos kerete az erősebb;
  // opts.excludeWins: a kizárt keret az erősebb (szőnyeg: a rajta álló bútorokhoz semmiképp nem nyúlhat)
  for (const P of X) { const [bx0, by0, bx1, by1] = bboxOf(P);
    for (let y = Math.max(0, Math.floor(by0 * gh)); y < Math.min(gh, Math.ceil(by1 * gh)); y++) for (let x = Math.max(0, Math.floor(bx0 * gw)); x < Math.min(gw, Math.ceil(bx1 * gw)); x++) {
      const u = (x + 0.5) / gw, v = (y + 0.5) / gh;
      if (inPoly(P, u, v) && (opts.excludeWins || !Z.some(o => inPoly(o, u, v)))) zoneMask[y * gw + x] = 0; } }
  const T_LO = opts.lo ?? 10, T_HI = opts.hi ?? 28;
  let outside = 0, outsideCh = 0;
  const m = new Float32Array(gw * gh);
  for (let k = 0; k < gw * gh; k++) {
    const d = diff[k], soft = d <= T_LO ? 0 : d >= T_HI ? 1 : (d - T_LO) / (T_HI - T_LO);
    if (zoneMask[k]) m[k] = soft; else { outside++; if (d >= T_HI) outsideCh++; }
  }
  // lyukak kitöltése a kereteken belül: ami a keret szélétől nem érhető el „változatlan” képponton át, az a bútor belseje
  // (pl. fehér tálaló fehér fal előtt: a belseje alig változik, de a körvonala igen)
  const reach = new Uint8Array(gw * gh), stack = [];
  for (let k = 0; k < gw * gh; k++) if (zoneMask[k] && m[k] < 0.5) {
    const x = k % gw, y = (k / gw) | 0;
    const edge = x === 0 || y === 0 || x === gw - 1 || y === gh - 1 || !zoneMask[k - 1] || !zoneMask[k + 1] || !zoneMask[k - gw] || !zoneMask[k + gw];
    if (edge) { reach[k] = 1; stack.push(k); }
  }
  while (stack.length) { const k = stack.pop(), x = k % gw;
    for (const n of [x > 0 ? k - 1 : -1, x < gw - 1 ? k + 1 : -1, k - gw, k + gw]) if (n >= 0 && n < gw * gh && !reach[n] && zoneMask[n] && m[n] < 0.5) { reach[n] = 1; stack.push(n); } }
  for (let k = 0; k < gw * gh; k++) if (zoneMask[k] && !reach[k]) m[k] = Math.max(m[k], 1);
  // tágítás (2 rácspont) és lágyítás (3×3 átlag kétszer), hogy ne legyen éles határ
  let a = dilate(m, gw, gh, 2); a = blur(a, gw, gh); a = blur(a, gw, gh);
  for (let k = 0; k < gw * gh; k++) if (!zoneMask[k]) a[k] = Math.min(a[k], 0);   // a kereten kívül soha
  a = blur(a, gw, gh);
  // összeillesztés teljes felbontásban (a maszk bilineárisan nagyítva)
  const out = new Uint8Array(w * h * 3); let kept = 0;
  for (let y = 0; y < h; y++) {
    const fy = Math.min(gh - 1, Math.max(0, (y + 0.5) / S - 0.5)), y0 = Math.floor(fy), y1 = Math.min(gh - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = Math.min(gw - 1, Math.max(0, (x + 0.5) / S - 0.5)), x0 = Math.floor(fx), x1 = Math.min(gw - 1, x0 + 1), tx = fx - x0;
      const al = (a[y0 * gw + x0] * (1 - tx) + a[y0 * gw + x1] * tx) * (1 - ty) + (a[y1 * gw + x0] * (1 - tx) + a[y1 * gw + x1] * tx) * ty;
      if (al > 0.5) kept++;
      const i = (y * w + x) * 3;
      for (let c = 0; c < 3; c++) out[i + c] = Math.round(base.px[i + c] * (1 - al) + g.px[i + c] * al);
    }
  }
  return { img: { w, h, px: out }, outsideChanged: outside ? outsideCh / outside : 0, aspectOk, keptShare: kept / (w * h) };
}
function dilate(m, w, h, r) {
  const o = new Float32Array(m.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h && m[Y * w + X] > v) v = m[Y * w + X]; }
    o[y * w + x] = v; }
  return o;
}
function blur(m, w, h) {
  const o = new Float32Array(m.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h) { s += m[Y * w + X]; n++; } }
    o[y * w + x] = s / n; }
  return o;
}
