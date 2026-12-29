// DREAMR — V2: a fényképezőgép helyzete egy szobafotóból. Tiszta számolás, DOM és függőség nélkül (Node-ban is tesztelt).
//
// A felhasználó a szemközti fal négy sarkát jelöli meg a fotón. A fal valódi mérete (szélesség × belmagasság) a tervből ismert,
// ebből visszaszámolható, honnan és milyen látószöggel készült a kép — így a bútorok valódi méretükben kerülnek a padlóra.
//
// Szoba-koordináták (cm): X a szemközti fal mentén balról jobbra, Y felfelé, Z a faltól a kamera felé. Origó: a fal bal alsó sarka.
// Kép-koordináták: képpont, bal felső sarokból.
//
// Ismeretlenek: forgatás (3), eltolás (3), fókusz (1), belmagasság (1). A négy sarok 8 egyenlet; szemből készült fotónál a fókusz
// nem olvasható ki a sarkokból, ezért egy szokásos telefonkamera a kiindulás, és a „Mélység” csúszkával igazítható.

const F0 = 0.75;                        // telefonok fő kamerája: fókusz ≈ a hosszabb képoldal 0,75-szöröse
const rotM = ([a, b, c]) => {           // forgatásvektor → mátrix (Rodrigues)
  const th = Math.hypot(a, b, c); if (th < 1e-12) return [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const x = a / th, y = b / th, z = c / th, s = Math.sin(th), C = 1 - Math.cos(th), k = Math.cos(th);
  return [k + x * x * C, x * y * C - z * s, x * z * C + y * s, y * x * C + z * s, k + y * y * C, y * z * C - x * s, z * x * C - y * s, z * y * C + x * s, k + z * z * C];
};
const camPt = (R, t, [X, Y, Z]) => [R[0] * X + R[1] * Y + R[2] * Z + t[0], R[3] * X + R[4] * Y + R[5] * Z + t[1], R[6] * X + R[7] * Y + R[8] * Z + t[2]];

// Lineáris egyenletrendszer (Gauss, főelem-kiválasztással)
function solve(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) {
    let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
    if (Math.abs(M[p][i]) < 1e-14) return null;
    [M[i], M[p]] = [M[p], M[i]];
    for (let r = 0; r < n; r++) if (r !== i) { const k = M[r][i] / M[i][i]; if (k) for (let c = i; c <= n; c++) M[r][c] -= k * M[i][c]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}

// corners: { tl, tr, bl, br } képpontban; wallW, wallH: a szemközti fal mérete cm-ben; w, h: a fotó mérete képpontban
// depth: a „Mélység” csúszka (1 = szokásos telefonkamera); null = a sarkokból becsült látószög
export function calibrate({ corners, wallW, wallH, w, h, depth = null }) {
  const pts = [[corners.bl, 0, 0], [corners.br, 1, 0], [corners.tl, 0, 1], [corners.tr, 1, 1]];
  const long = Math.max(w, h), f0 = F0 * long * (depth || 1);
  // a négy sarok ép, körbejárható négyszög legyen (különben nincs értelmes kamera)
  const q = [corners.tl, corners.tr, corners.br, corners.bl], turn = q.map((p, i) => { const a = q[(i + 1) % 4], b = q[(i + 2) % 4]; return (a[0] - p[0]) * (b[1] - a[1]) - (a[1] - p[1]) * (b[0] - a[0]); });
  if (!turn.every(v => v > long * long * 1e-4)) return null;
  const wpx = (Math.hypot(corners.br[0] - corners.bl[0], corners.br[1] - corners.bl[1]) + Math.hypot(corners.tr[0] - corners.tl[0], corners.tr[1] - corners.tl[1])) / 2;
  const mx = pts.reduce((a, p) => a + p[0][0], 0) / 4 - w / 2, my = h / 2 - pts.reduce((a, p) => a + p[0][1], 0) / 4;
  const z0 = f0 * wallW / wpx;
  const wF = depth ? 50 : 0.04, wH = 0.6;   // a fókusz előzetes értékének súlya: kézi csúszkánál rögzít, különben csak bizonytalanságnál dönt
  const residual = p => {
    const R = rotM(p), t = [p[3] * wallW, p[4] * wallW, p[5] * wallW], f = Math.exp(p[6]) * long, H = wallH * Math.exp(p[7]), out = [];
    for (const [[u, v], x, y] of pts) {
      const c = camPt(R, t, [x * wallW, y * H, 0]), d = Math.max(1e-3, -c[2]);
      out.push((f * c[0] / d - (u - w / 2)) / long * 100, (f * c[1] / d - (h / 2 - v)) / long * 100);
    }
    out.push(wF * Math.log(Math.exp(p[6]) * long / f0) * 1, wH * p[7]);
    return out;
  };
  const cost = r => r.reduce((a, v) => a + v * v, 0);
  let best = null;
  // több kiindulás: balról, szemből és jobbról fotózott fal
  for (const yaw of [0, 0.5, -0.5]) {
    const R0 = rotM([0, yaw, 0]), c0 = [mx * z0 / f0, my * z0 / f0, -z0], m = camPt(R0, [0, 0, 0], [wallW / 2, wallH / 2, 0]);
    let p = [0, yaw, 0, (c0[0] - m[0]) / wallW, (c0[1] - m[1]) / wallW, (c0[2] - m[2]) / wallW, Math.log(f0 / long), 0], r = residual(p), e = cost(r), lam = 1e-2;
    for (let it = 0; it < 120; it++) {
      const J = p.map((_, k) => { const q2 = p.slice(), s = 1e-6; q2[k] += s; return residual(q2).map((v, i) => (v - r[i]) / s); });
      const A = J.map((a, i) => J.map((b, j) => a.reduce((s, v, k) => s + v * b[k], 0) + (i === j ? lam : 0))), g = J.map(a => -a.reduce((s, v, k) => s + v * r[k], 0));
      const d = solve(A, g); if (!d) { lam *= 10; continue; }
      const p2 = p.map((v, i) => v + d[i]), r2 = residual(p2), e2 = cost(r2);
      if (Number.isFinite(e2) && e2 < e) { const small = e - e2 < 1e-12; p = p2; r = r2; e = e2; lam = Math.max(1e-9, lam / 5); if (small) break; } else { lam *= 4; if (lam > 1e8) break; }
    }
    if (!best || e < best.e) best = { p, e, r };
  }
  const p = best.p, f = Math.exp(p[6]) * long, R = rotM(p), t = [p[3] * wallW, p[4] * wallW, p[5] * wallW];
  const err = Math.sqrt(best.r.slice(0, 8).reduce((a, v) => a + v * v, 0) / 4) / 100;   // átlagos sarokhiba a hosszabb képoldal arányában
  // a kamera helye a szobában: −Rᵀ·t
  const pos = [-(R[0] * t[0] + R[3] * t[1] + R[6] * t[2]), -(R[1] * t[0] + R[4] * t[1] + R[7] * t[2]), -(R[2] * t[0] + R[5] * t[1] + R[8] * t[2])];
  const wallHSeen = wallH * Math.exp(p[7]);
  return { R, t, f, w, h, pos, err, wallH: wallHSeen, heightOff: wallHSeen / wallH - 1, depth: f / (F0 * long), ok: err < 0.03 && pos[2] > 20 && pos[1] > 0 && Number.isFinite(f) };
}

// Szobapont (cm) → képpont; null, ha a kamera mögött van
export function project(cam, P) {
  const c = camPt(cam.R, cam.t, P); if (c[2] > -5) return null;
  return [cam.w / 2 + cam.f * c[0] / -c[2], cam.h / 2 - cam.f * c[1] / -c[2]];
}
// Képpont → padlópont (cm, [X, Z]); null, ha a pont a horizont fölött van
export function toFloor(cam, [u, v]) {
  const { R, f, w, h, pos } = cam, d = [(u - w / 2) / f, (h / 2 - v) / f, -1];
  const dir = [R[0] * d[0] + R[3] * d[1] + R[6] * d[2], R[1] * d[0] + R[4] * d[1] + R[7] * d[2], R[2] * d[0] + R[5] * d[1] + R[8] * d[2]];
  if (dir[1] > -1e-4) return null;
  const k = -pos[1] / dir[1]; return [pos[0] + k * dir[0], pos[2] + k * dir[2]];
}
// Three.js kameramátrix (oszlopfolytonos), a szoba → kamera transzformáció
export const viewMatrix = ({ R, t }) => [R[0], R[3], R[6], 0, R[1], R[4], R[7], 0, R[2], R[5], R[8], 0, t[0], t[1], t[2], 1];
export const fovY = cam => 2 * Math.atan(cam.h / 2 / cam.f) * 180 / Math.PI;

// ---- alaprajz ↔ fotó ----
// Az alaprajz x jobbra, y lefelé nő (cm); wall: melyik fal van szemben a fotón. Vissza: a fal szélessége, a szoba mélysége és az átváltás.
export function wallFrame(wall, room) {
  const { W, D } = room;
  if (wall === 'bottom') return { width: W, depth: D, to: (x, y) => [W - x, D - y], from: (X, Z) => [W - X, D - Z] };
  if (wall === 'left') return { width: D, depth: W, to: (x, y) => [D - y, x], from: (X, Z) => [Z, D - X] };
  if (wall === 'right') return { width: D, depth: W, to: (x, y) => [y, W - x], from: (X, Z) => [W - Z, X] };
  return { width: W, depth: D, to: (x, y) => [x, y], from: (X, Z) => [X, Z] };
}
// Melyik fal mögötti nézet mutatja legjobban a szobát: ahol a legnagyobb bútor háttal áll
export function bestWall(items, room) {
  const main = items.filter(i => !i.rug && !['coffee', 'dtable', 'island', 'lamp'].includes(i.kind)).sort((a, b) => b.w * b.d * (b.h || 60) - a.w * a.d * (a.h || 60))[0];
  if (!main) return 'top';
  const f = frontOf(main, items, room); return { down: 'top', up: 'bottom', right: 'left', left: 'right' }[f];
}
// Merre néz a bútor eleje az alaprajzon: 'up' | 'down' | 'left' | 'right'
const PARTNER = { dchair: 'dtable', barstool: 'island', ochair: 'desk' };
export function frontOf(p, items, room) {
  const mate = PARTNER[p.kind] && items.find(q => q.kind === PARTNER[p.kind]);
  if (mate) { const dx = mate.cx - p.cx, dy = mate.cy - p.cy; return Math.abs(dx) / (mate.w + p.w) > Math.abs(dy) / (mate.d + p.d) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); }
  const gap = { down: p.cy - p.d / 2, up: room.D - p.cy - p.d / 2, right: p.cx - p.w / 2, left: room.W - p.cx - p.w / 2 };   // kulcs: az eleje iránya, ha ehhez a falhoz háttal áll
  const bw = p.baseW || p.w, bd = p.baseD || p.d, long = Math.max(bw, bd) / Math.min(bw, bd) > 1.3;
  let keys = Object.keys(gap);
  if (long) keys = ((p.rot || 0) % 180 === 0) ? ['down', 'up'] : ['right', 'left'];
  return keys.sort((a, b) => gap[a] - gap[b])[0];
}
