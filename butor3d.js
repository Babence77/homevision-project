// DREAMR — a bútorok 3D-formája (Three.js). A 3D-nézet (szoba3d.js) és a fotós nézet (fotonezet.js) is ezt használja.
// Hogy melyik termék milyen formát kap, a forma.js mondja meg; itt csak a rajzolás van. Méretek centiméterben.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// ---------- anyagok ----------
const texCache = {};
export function texture(kind) {   // apró, ismétlődő felületi minta: szövet vagy faerezet (szürke, a termék színe szorozza)
  if (texCache[kind]) return texCache[kind];
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), id = g.createImageData(256, 256);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const wave = Array.from({ length: 6 }, () => [rnd() * 6.28, 1 + Math.floor(rnd() * 3)]);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    let v;
    if (kind === 'wood') { const u = x / 256 * 6.2832, d = wave.reduce((a, [p, k]) => a + Math.sin(u * k + p) * 0.22, 0); v = 236 + 4 * Math.sin((y + d) / 256 * 6.2832 * 5) + 2.6 * Math.sin((y + d * 2) / 256 * 6.2832 * 23) + 2.4 * Math.sin((y + d) / 256 * 6.2832 * 61) + rnd() * 7; }
    else v = 218 + ((x >> 1) % 2 ^ (y >> 1) % 2 ? 14 : -10) + rnd() * 26;
    const i = (y * 256 + x) * 4; id.data[i] = id.data[i + 1] = id.data[i + 2] = Math.max(0, Math.min(255, v)); id.data[i + 3] = 255;
  }
  g.putImageData(id, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return texCache[kind] = t;
}
const mix = (hex, k) => { const c = new THREE.Color(hex); return k >= 0 ? c.lerp(new THREE.Color('#ffffff'), k) : c.lerp(new THREE.Color('#14100c'), -k); };
export function material(own, type, color, shade = 0) {
  const m = new THREE.MeshStandardMaterial({ color: mix(color, shade), roughness: type === 'metal' ? 0.35 : type === 'wood' ? 0.55 : type === 'lacquer' ? 0.42 : 0.95, metalness: type === 'metal' ? 0.7 : 0 });
  if (type === 'fabric' || type === 'wood') m.map = texture(type === 'fabric' ? 'fabric' : 'wood');
  own.push(m); return m;
}
// Doboz a megadott mérettel; a minta léptéke centiméterhez igazodik, hogy ne nyúljon meg
export function slab(own, g, mat, w, h, d, x, y, z, r = 0.8) {
  const rr = Math.min(r, w / 2.01, h / 2.01, d / 2.01), geo = new RoundedBoxGeometry(w, h, d, rr > 2 ? 4 : 2, rr);
  if (mat.map) { const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv, k = mat.map === texCache.wood ? 1 / 70 : 1 / 26;
    for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)), X = p.getX(i) + x, Y = p.getY(i), Z = p.getZ(i);
      if (ay >= ax && ay >= az) uv.setXY(i, X * k, Z * k); else if (ax >= az) uv.setXY(i, Z * k, Y * k); else uv.setXY(i, X * k, Y * k); } }
  own.push(geo); const m = new THREE.Mesh(geo, mat); m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; g.add(m); return m;
}
export function rod(own, g, mat, r1, r2, h, x, y, z, open = false) {
  const geo = new THREE.CylinderGeometry(r1, r2, h, 28, 1, open); own.push(geo); const m = new THREE.Mesh(geo, mat); m.position.set(x, y + h / 2, z); m.castShadow = true; m.receiveShadow = !open; g.add(m); return m;
}

// ---------- bútorok ----------
// Cső két pont között (ferde láb, kar)
function strut(own, g, mat, r1, r2, a, b, n = 14) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), geo = new THREE.CylinderGeometry(r2, r1, A.distanceTo(B), n); own.push(geo);
  const m = new THREE.Mesh(geo, mat); m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); m.castShadow = m.receiveShadow = true; g.add(m); return m;
}
function tube(own, g, mat, r, pts, closed = false) {
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed, 'catmullrom', 0.25), 48, r, 10, closed); own.push(geo);
  const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); return m;
}
function ball(own, g, mat, r, x, y, z) { const geo = new THREE.SphereGeometry(r, 20, 14); own.push(geo); const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; }
// Lekerekített, függőlegesen kihúzott alaprajz (kör, ovális, íves háttámla)
function prism(own, g, mat, shape, h, y, bev = 0.8) {
  const geo = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.2, h - 2 * bev), bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelSegments: 3, curveSegments: 40 }); geo.rotateX(-Math.PI / 2); own.push(geo);
  if (mat.map) { const uv = geo.attributes.uv, k = mat.map === texCache.wood ? 1 / 70 : 1 / 26; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * k, uv.getY(i) * k); }
  const m = new THREE.Mesh(geo, mat); m.position.y = y + bev; m.castShadow = m.receiveShadow = true; g.add(m); return m;
}
const ellipse = (a, b) => { const s = new THREE.Shape(); s.absellipse(0, 0, a, b, 0, Math.PI * 2); return s; };
// Íves (hordó alakú) háttámla-alaprajz: kívül a, b féltengely, t vastag; elöl nyitott
function arc(a, b, t, open) {
  const s = new THREE.Shape(), n = 40, from = -Math.PI / 2 + open, to = 1.5 * Math.PI - open;
  for (let i = 0; i <= n; i++) { const u = from + (to - from) * i / n; s[i ? 'lineTo' : 'moveTo'](Math.cos(u) * a, Math.sin(u) * b); }
  for (let i = n; i >= 0; i--) { const u = from + (to - from) * i / n; s.lineTo(Math.cos(u) * (a - t), Math.sin(u) * (b - t)); }
  s.closePath(); return s;
}
// Kagylóhéj: prof = [[z, y]…] az ülés elejétől a háttámla tetejéig, wid(u) a félszélesség, curl(u) a szélek felhajlása, th a vastagság
function shell(own, g, mat, prof, wid, curl, th, x = 0) {
  const c = new THREE.SplineCurve(prof.map(p => new THREE.Vector2(...p))), n = 40, m = 24, pos = [], uv = [], idx = [];
  for (const side of [1, -1]) for (let i = 0; i <= n; i++) { const u = i / n, p = c.getPoint(u), t = c.getTangent(u), nz = -t.y, ny = t.x, k = Math.sign(ny * 1 + nz * 0.6) || 1, W = wid(u), C = curl(u);   // normál: felfelé / előre
    for (let j = 0; j <= m; j++) { const v = Math.sin((j / m - 0.5) * Math.PI), e = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(v), 6)), 0.5) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * u - 1), 14)), 0.5), off = C * Math.pow(Math.abs(v), 2.4) + side * th / 2 * e; pos.push(x + v * W, p.y + k * ny * off, p.x + k * nz * off); uv.push(v * W / 26, u * 3); } }
  const row = m + 1, half = (n + 1) * row; for (let s = 0; s < 2; s++) for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = s * half + i * row + j, b = a + 1, d = a + row, e = d + 1; idx.push(a, d, b, b, d, e); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals(); own.push(geo);
  mat.side = THREE.DoubleSide; mat.shadowSide = THREE.DoubleSide; const q = new THREE.Mesh(geo, mat); q.castShadow = q.receiveShadow = true; g.add(q); return q;
}
const capped = (W, top = 0.16, bot = 0.1) => u => W * Math.min(1, u > 1 - top ? 0.55 + 0.45 * Math.sqrt(Math.max(0, 1 - ((u - 1 + top) / top) ** 2)) : 1) * (u < bot ? 0.72 + 0.28 * Math.sqrt(Math.max(0, 1 - ((bot - u) / bot) ** 2)) : 1);
// Oldalnézeti (z, y) körvonal T vastagon, az x hely körül
function profil(own, g, mat, pts, T, x, r = 2) {
  const s = new THREE.Shape(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0)), true, 'catmullrom', 0.35).getPoints(60).map(p => new THREE.Vector2(p.x, p.y)));
  const geo = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.2, T - 2 * r), bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelOffset: -r, bevelSegments: 4, curveSegments: 40 }); geo.rotateY(-Math.PI / 2); own.push(geo);
  if (mat.map) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 26, uv.getY(i) / 26); }
  const m = new THREE.Mesh(geo, mat); m.position.x = x + (T - 2 * r) / 2; m.castShadow = m.receiveShadow = true; g.add(m); return m;
}
const HEX = /^#[0-9a-f]{6}$/i;

// p: az elrendezés egy bútora { kind, h, hKnown, color, forma }. Helyi tengelyek: x szélesség, z mélység, eleje +z, y=0 a padló.
export function build(p, w, d, own) {
  const g = new THREE.Group(), o = p.forma || { cat: p.kind }, kind = o.cat || p.kind, raw = HEX.test(p.color || '') ? p.color : '#9a9993', color = new THREE.Color(raw).getHSL({}).l > 0.94 ? '#ecebe7' : raw, h = Math.max(1.5, p.h || 60);
  const M = (type, hex, s = 0) => material(own, type, hex, s), S = (m, W, H, D, x, y, z, r) => slab(own, g, m, W, H, D, x, y, z, r);
  const soft = (hex, s = 0) => { const m = M(o.bor ? 'lacquer' : 'fabric', hex, s); if (o.bor) m.roughness = 0.5; return m; };
  const panel = (hex, fa, s = 0) => M(fa ? 'wood' : 'lacquer', hex, s);
  // a felhasználó által átszínezett bútor teste már nem fa
  const testfa = o.testfa && raw === o.test, body = (s = 0) => panel(color, testfa, s), lum = new THREE.Color(color).getHSL({}).l, black = () => M('metal', '#2a2a2c');
  const F = { M, S, soft, panel, body, black, lum, g, o, w, d, h, own, color, kind, testfa, hKnown: p.hKnown };
  if (kind === 'rug' || kind === 'runner' || kind === 'bathmat') rug(F);
  else if (kind === 'sofa' || kind === 'chair') seatBig(F);
  else if (kind === 'bed' || kind === 'kbed') bed(F);
  else if (['coffee', 'dtable', 'desk', 'kdesk'].includes(kind)) o.r ? grid(F) : table(F);
  else if (['dchair', 'barstool', 'ochair'].includes(kind)) chair(F);
  else if (kind === 'lamp') lamp(F);
  else if (kind === 'island') island(F);
  else if (o.r && !['bench'].includes(kind)) grid(F);
  else cabinet(F);
  return g;
}
const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
function rug({ S, M, o, w, d, color }) {
  const m = M('fabric', color); if (o.szott && m.map) { m.map = m.map.clone(); m.map.repeat.set(0.45, 0.45); m.map.needsUpdate = true; }
  S(m, w, o.bolyhos ? 2.4 : 1.2, d, 0, 0, 0, o.bolyhos ? 1.1 : 0.5);
  if (!o.bolyhos) { const e = M('fabric', color, -0.22); [-1, 1].forEach(a => { S(e, w, 1.35, 2.2, 0, 0, a * (d / 2 - 1.1), 0.4); S(e, 2.2, 1.35, d, a * (w / 2 - 1.1), 0, 0, 0.4); }); }
}
// ---- kanapé, fotel ----
function seatBig(F) {
  const { S, M, soft, g, own, o, w, d, h, color, kind, body, black, panel } = F, base = soft(color, -0.06), cu = soft(color, 0.05), sofa = kind === 'sofa';
  const lm = M(o.lab === 'fem' ? 'metal' : 'wood', HEX.test(o.labszin || '') ? o.labszin : '#7a5536');
  const feet = (H, x, z, r = 2.2) => corners.forEach(([a, b]) => strut(own, g, lm, o.lab === 'fem' ? 1 : r * 0.65, o.lab === 'fem' ? 1 : r, [a * (w / 2 - x + 1.5), 0, b * (d / 2 - z + 1.5)], [a * (w / 2 - x), H + 1, b * (d / 2 - z)]));
  const pillows = (n, seat, H) => { for (let i = 0; i < n; i++) { const a = n === 1 ? -0.6 : i ? 1 : -1, z = Math.min(42, Math.max(30, H + 4)), q = S(soft(color, 0.09), z, z, 14, a * Math.max(10, w / 2 - z / 2 - (sofa ? 20 : 26)), seat, -d * 0.12, 6.8); q.rotation.set(-0.32, a * -0.3, a * 0.12); } };
  if (o.tipus === 'hajlitott') {   // rétegragasztott, rugózó váz, egybefüggő hosszú párna
    const sx = w / 2 - 3.2, sh = new THREE.Shape(); sh.moveTo(-1.3, -2.8); sh.lineTo(1.3, -2.8); sh.lineTo(1.3, 2.8); sh.lineTo(-1.3, 2.8); sh.closePath();
    [-1, 1].forEach(a => { const c = new THREE.CatmullRomCurve3([[-d * 0.42, 1.8], [d * 0.32, 1.8], [d * 0.44, h * 0.1], [d * 0.42, h * 0.4], [d * 0.3, h * 0.53], [-d * 0.18, h * 0.5], [-d * 0.3, h * 0.44]].map(([z, y]) => new THREE.Vector3(a * sx, y, z)), false, 'catmullrom', 0.3);
      const geo = new THREE.ExtrudeGeometry(sh, { steps: 60, bevelEnabled: false, extrudePath: c }); own.push(geo); const m = new THREE.Mesh(geo, lm); m.castShadow = m.receiveShadow = true; g.add(m); });
    strut(own, g, lm, 1.6, 1.6, [-sx, 2.4, -d * 0.4], [sx, 2.4, -d * 0.4]); strut(own, g, lm, 1.4, 1.4, [-sx, h * 0.33, d * 0.36], [sx, h * 0.33, d * 0.36]);
    const W = w / 2 - 7; shell(own, g, cu, [[d * 0.42, h * 0.37], [d * 0.36, h * 0.41], [d * 0.12, h * 0.38], [-d * 0.12, h * 0.37], [-d * 0.24, h * 0.5], [-d * 0.33, h * 0.75], [-d * 0.4, h * 0.97]], capped(W, 0.1, 0.06), () => 0, 9);
    const st = soft(color, -0.14); [[-d * 0.215, h * 0.56], [-d * 0.29, h * 0.73], [-d * 0.33, h * 0.86], [d * 0.14, h * 0.425]].forEach(([z, y]) => { const q = rod(own, g, st, 0.6, 0.6, 2 * W - 2, 0, 0, 0); q.rotation.z = Math.PI / 2; q.position.set(0, y, z + (y > h * 0.5 ? 1.2 : 0)); }); return;
  }
  if (o.tipus === 'fules') {   // füles fotel: magas, íves háttámla, körbefutó „fülekkel”, gömbölyű karfával
    const leg = 15, seat = 43, arm = Math.max(12, w * 0.15), T = 9, zb = -d / 2; feet(leg, 10, 12);
    S(base, w - 10, seat - leg - 8, d - 16, 0, leg, 2, 4); S(cu, w - 2 * arm + 2, 14, d * 0.66, 0, seat - 9, d * 0.1, 6);
    shell(own, g, cu, [[zb + d * 0.3, seat - 6], [zb + d * 0.26, seat + 12], [zb + d * 0.18, h * 0.72], [zb + d * 0.1, h - 3]], capped(w / 2 - T, 0.16, 0.01), u => 6 * u, 12);
    [-1, 1].forEach(a => { const x = a * (w / 2 - T / 2 - 1);
      profil(own, g, base, [[zb + 14, leg], [zb + 3, seat], [zb + 1, h * 0.72], [zb + 3, h - 1], [zb + d * 0.2, h - 1], [zb + d * 0.4, h * 0.88], [zb + d * 0.42, h * 0.72], [zb + d * 0.4, 62], [zb + d * 0.36, 50], [zb + d * 0.34, leg]], T, x, 3.6);
      S(base, arm - 2, 57 - leg, d * 0.62, a * (w / 2 - arm / 2 - 0.5), leg, d * 0.13, 5); const r = rod(own, g, base, arm * 0.56, arm * 0.56, d * 0.6, 0, 0, 0); r.rotation.x = Math.PI / 2; r.position.set(a * (w / 2 - arm / 2 - 0.5), 57, d * 0.14); });
    S(base, w - 16, h * 0.62, 8, 0, leg + 6, zb + 7, 4); return;
  }
  if (o.tipus === 'gombolyu') {   // gömbölyű ülés, külön lebegő háttámla
    const thin = o.vekony, seat = 41, st = thin ? 11 : 24; prism(own, g, cu, ellipse(w / 2 - 3, d * 0.4), st, seat - st, thin ? 4.5 : 9).position.z = d * 0.08;
    const lg = [[-0.3, 0.3], [0.3, 0.3], [-0.3, -0.14], [0.3, -0.14]]; lg.forEach(([a, b]) => strut(own, g, lm, thin ? 1.3 : 3.4, thin ? 1.3 : 3.6, [a * w * 1.1, 0, d * (b + 0.06)], [a * w, seat - st + 3, d * (b + 0.04)]));
    if (thin) { shell(own, g, cu, [[-d * 0.3, seat + 3], [-d * 0.36, seat + 16], [-d * 0.45, h - 1]], u => (w / 2 - 6) * Math.sqrt(Math.max(0.06, 1 - (2 * u - 1) ** 2 * 0.94)), u => 5, 10); [-1, 1].forEach(a => strut(own, g, lm, 1.2, 1.2, [a * 14, seat - 6, -d * 0.24], [a * 14, seat + 12, -d * 0.37])); }
    else { const m = prism(own, g, cu, arc(w / 2 - 1, d / 2 - 1, 15, 1.75), h - seat - 5, seat + 4, 6); m.position.z = 2; [-1, 1].forEach(a => strut(own, g, lm, 3, 3, [a * w * 0.26, seat - 12, -d * 0.33], [a * w * 0.26, seat + 8, -d * 0.36])); } return;
  }
  if (o.tipus === 'fonott') {   // rattanváz
    const m = body(), sy = 40, x = w / 2 - 3, z = d / 2 - 4; corners.forEach(([a, b]) => strut(own, g, m, 2, 2, [a * x, 0, b * z], [a * x, b < 0 ? h : 62, b * z - (b < 0 ? 3 : 0)])); S(m, w - 4, 5, d - 6, 0, sy - 5, 0, 2);
    [-1, 1].forEach(a => { strut(own, g, m, 2, 2, [a * x, 62, z], [a * x, 66, -z]); for (let i = 1; i < 6; i++) strut(own, g, m, 0.8, 0.8, [a * x, sy, z - 2 * z * i / 6], [a * x, 63 + i * 0.6, z - 2 * z * i / 6]); }); [h, h * 0.72, sy + 6].forEach(y => strut(own, g, m, 2, 2, [-x, y, -z - 2], [x, y, -z - 2])); for (let i = 1; i < 8; i++) strut(own, g, m, 0.8, 0.8, [-x + 2 * x * i / 8, sy, -z], [-x + 2 * x * i / 8, h, -z - 3]); return;
  }
  if (o.tipus === 'legyezo') {   // art deco: legyezőszerű, bordás háttámla, arany láb
    const leg = 18, n = sofa ? 15 : 9, a0 = w / 2 - 6, b0 = d / 2 - 6, seat = 43; feet(leg, w * (sofa ? 0.1 : 0.2), d * 0.24, 1.6);
    if (sofa) S(base, w * 0.84, 14, d * 0.74, 0, leg, 2, 6); else prism(own, g, base, ellipse(w * 0.36, d * 0.36), 14, leg, 5);
    if (sofa) S(cu, w * 0.82, 14, d * 0.7, 0, seat - 13, 4, 6); else prism(own, g, cu, ellipse(w * 0.37, d * 0.38), 14, seat - 13, 5).position.z = 4;
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, u = Math.PI * (1.12 * t - 0.06), cx = Math.cos(u), sz = Math.sin(u), hh = (h - leg - 6) * (0.62 + 0.38 * Math.pow(Math.max(0, sz), sofa ? 0.5 : 0.8)), pw = sofa ? w * 0.082 : w * 0.235;
      const q = S(cu, pw, hh, 9, 0, 0, 0, 4.4), hold = new THREE.Group(); g.remove(q); q.position.y = hh / 2; hold.add(q); hold.position.set(cx * a0 * (sofa ? 0.96 : 0.86), leg + 5, -sz * b0 * 0.86 + 2); hold.rotation.order = 'YXZ'; hold.rotation.y = Math.atan2(-cx * (sofa ? 0.5 : 1), sz + 0.05); hold.rotation.x = sofa ? -0.08 : -0.17; g.add(hold); } return;
  }
  if (o.tipus === 'fekvo') {   // heverő: hosszú fekvőfelület, az egyik végén megemelt fejrésszel
    feet(12, 10, 10, 2.4); S(base, w, 20, d, 0, 12, 0, 3); S(cu, w * 0.76, 12, d - 2, w * 0.12, 31, 0, 5); const q = S(soft(color, -0.1), w * 0.3, 12, d - 2, -w * 0.36, 37, 0, 5); q.rotation.z = -0.42; S(base, w * 0.2, 16, d - 4, -w * 0.4, 30, 0, 5); return;
  }
  if (o.tipus === 'kagylo') {   // hordó alakú: a háttámla és a karfa egy ívben fut körbe
    const leg = o.lab === 'korong' ? 4 : o.lab === 'fem' ? 14 : 11, t = Math.min(19, w * 0.15), H = h - leg; if (o.lab === 'korong') rod(own, g, black(), w * 0.3, w * 0.3, 4, 0, 0, 0); else feet(leg, w * 0.2, d * 0.22, 2);
    if (sofa) { S(base, w - 6, 22, d - 8, 0, leg, 1, 8); const n = Math.max(5, Math.round(w / 18)), pw = (w - 8) / n; for (let i = 0; i < n; i++) S(cu, pw + 1.2, H - 6, 13, -w / 2 + 4 + pw * (i + 0.5), leg + 4, -d / 2 + 9, 6); [-1, 1].forEach(a => { for (let i = 0; i < 3; i++) S(cu, 11, H * (0.86 - i * 0.12), d * 0.29, a * (w / 2 - 6), leg + 4, -d / 2 + d * (0.22 + i * 0.26), 5.4); }); S(cu, w - 26, 14, d - 22, 0, leg + 17, 6, 6); return; }
    prism(own, g, base, ellipse(w / 2 - 2, d / 2 - 2), 20, leg, 3);
    // a palást hátul magas, elöl a karfánál lágyan lefut
    const m = prism(own, g, base, arc(w / 2 - 2, d / 2 - 2, t, 0.62), H - 4, leg + 4, 2.4), q = m.geometry.attributes.position;
    for (let i = 0; i < q.count; i++) { const f = Math.atan2(q.getZ(i) / d, Math.abs(q.getX(i)) / w), u = Math.max(0, Math.min(1, (f + 0.75) / 1.5)); q.setY(i, q.getY(i) * (1 - 0.42 * u * u * (3 - 2 * u))); }
    m.geometry.computeVertexNormals(); prism(own, g, cu, ellipse(w / 2 - t - 2.5, d / 2 - t * 0.6 - 3), 15, leg + 17, 4).position.z = t * 0.35; pillows(o.diszp || 0, 40, h - 44); return;
  }
  if (o.tipus === 'hevero') {
    const H = Math.min(h, 85), leg = 9, seat = 42; feet(leg, 9, 9); S(base, w, seat - leg - 13, d - 2, 0, leg, 0, 3); S(cu, w - 2, 15, d - 4, 0, seat - 14, 0, 6);
    S(base, w - 4, H - seat + 6, 15, 0, seat - 6, -d / 2 + 9, 7); const rl = rod(own, g, cu, 9, 9, d - 20, 0, 0, 0); rl.rotation.x = Math.PI / 2; rl.position.set(-w / 2 + 13, seat + 9, 6); return;
  }
  function armless() {   // kattanós kanapé: végigfutó ülés és hát, tűzött mezőkkel
    const leg = o.lab === 'fem' ? 15 : 5, seat = 42, n = o.ules, m = o.tuzott || o.patch ? 2 : 1, P = o.patch ? o.patch.map(c => soft(c)) : [cu]; feet(leg, 16, 14, 2.6); const W = o.arm === 'also' ? w - 30 : w;
    S(base, W, 12, d - 8, 0, leg, 0, 4); const cell = (i, j, y, z, H, tilt) => { const cw = W / (n * m), q = S(P[(i * 2 + j) % P.length], cw - 0.5, H, 12, -W / 2 + cw * (i + 0.5), y, z, 4.6); q.rotation.x = tilt; };
    for (let i = 0; i < n * m; i++) { const dd = (d - 22) / m; for (let j = 0; j < m; j++) { const cw = W / (n * m); S(P[(i + j * 2) % P.length], cw - 0.5, seat - leg - 10, dd - 0.4, -W / 2 + cw * (i + 0.5), leg + 10, -d / 2 + 20 + dd * (j + 0.5), 4.6); const H = (h - seat + 6) / m; cell(i, j, seat - 4 + H * j, -d / 2 + 15 - j * 5, H - 0.4, -0.2); } }
    if (o.arm === 'also') [-1, 1].forEach(a => { const q = S(base, 15, 14, d * 0.6, a * (w / 2 - 8), seat - 4, d * 0.06, 6); q.rotation.z = a * 0.12; }); pillows(o.diszp || 0, seat, h - seat);
  }
  // párnás: külön ülő- és hátpárnák, a karfa formája a terméké
  if (o.arm === 'nincs' || o.arm === 'also') { armless(); return; }
  const skirt = o.lab === 'szoknya', low = o.lab === 'alacsony', leg = skirt ? 1 : low ? 4 : o.lab === 'fem' ? 15 : 13, seat = Math.min(46, h * 0.54), big = o.magas ? 0.66 : 0.74;
  const arm = { doboz: Math.max(16, Math.min(28, w * 0.1)), gomb: Math.max(16, Math.min(24, w * 0.1)), parna: Math.max(18, Math.min(30, w * 0.12)), vekony: sofa ? Math.max(8, Math.min(13, w * 0.055)) : Math.max(8, Math.min(12, w * 0.12)) }[o.arm] || 12, back = Math.max(12, Math.min(22, d * 0.18));
  const armH = Math.min(h * big, o.arm === 'vekony' ? 62 : 60) - leg;
  if (low) corners.forEach(([a, b]) => S(lm, 7, leg + 0.5, 7, a * (w / 2 - 9), 0, b * (d / 2 - 9), 0.6)); else if (!skirt) feet(leg, 10, 10);
  const r = o.arm === 'parna' ? 9 : o.arm === 'doboz' ? 4 : 5;
  S(base, w - 2 * arm + 4, seat - leg - 12, d - 5, 0, leg, 0.5, 2.5); S(base, w - (o.arm === 'gomb' ? arm : 2), h - leg - (o.magas ? 2 : 9), back, 0, leg, -d / 2 + back / 2, 6);
  [-1, 1].forEach(a => { const x = a * (w / 2 - arm / 2);
    if (o.arm === 'gomb') { S(base, arm * 0.72, armH - arm * 0.3, d - 4, a * (w / 2 - arm * 0.44), leg, 0, 3); const c = rod(own, g, base, arm / 2, arm / 2, d - 5, 0, 0, 0); c.rotation.x = Math.PI / 2; c.position.set(x, leg + armH - arm * 0.4, 0); }
    else S(base, arm, armH, d - 3, x, leg, 0, r); });
  if (skirt) S(soft(color, -0.12), w - 3, 14, d - 3, 0, 0.6, 0, 1.5);
  const n = o.ules || 1, bh = Math.max(20, h - seat + 1), ct = o.arm === 'parna' ? 20 : 16, nb = o.hatp || n;
  for (let i = 0; i < n; i++) { const iw = (w - 2 * arm) / n; S(cu, iw - 0.8, ct, d - back - 1, -w / 2 + arm + iw * (i + 0.5), seat - ct + 2, back / 2 + 0.5, Math.min(7, ct * 0.42)); }
  pillows(o.diszp || 0, seat + 1, bh);
  for (let i = 0; i < nb; i++) { const iw = (w - 2 * arm) / nb, x = -w / 2 + arm + iw * (i + 0.5); if (o.tuzott) { for (let c = 0; c < 2; c++) for (let j = 0; j < 2; j++) { const q = S(cu, iw / 2 - 0.4, bh / 2, 14, x + (c - 0.5) * iw / 2, seat + j * bh / 2, -d / 2 + back + 6 - j * 3, 5); q.rotation.x = -0.17; } continue; }
    const b = S(cu, iw - 1.6, bh, 17, x, seat, -d / 2 + back + 6, 8); b.rotation.x = -0.17; if (o.magas) { const k = S(cu, iw - 4, 16, 13, x, h - 17, -d / 2 + back + 1, 6); k.rotation.x = -0.17; } }
}
// ---- ágy: a magasság a fejtámláé (a matrac teteje 45–55 cm) ----
function bed(F) {
  const { S, M, soft, body, own, g, o, w, d, h, color, testfa, hKnown, panel, black } = F, sheet = M('fabric', '#f3f0ea'), cover = M('fabric', F.lum > 0.72 || testfa ? '#b9b3a7' : color, 0.18), one = o.keskeny || w < 125;
  const uph = o.fej === 'karpit', post = o.fej === 'lec' || o.fej === 'vizszintes', slim = o.karcsu, lgm = slim ? M(o.labfa ? 'wood' : 'metal', HEX.test(o.labszin || '') ? o.labszin : '#2a2a2c') : null, hb = o.fej === 'nincs' ? 0 : Math.max(o.fejh || 0, hKnown ? h : 0, 62), mt = 20;
  if (o.fej === 'kura') {   // baldachinos gyerekágy: alacsony fekhely, négy oszlop, felső keret
    const m = body(), wh = M('lacquer', '#eeebe5'), H = Math.max(h, 110); corners.forEach(([a, b]) => S(m, 5, H, 5, a * (w / 2 - 2.5), 0, b * (d / 2 - 2.5), 0.8)); [-1, 1].forEach(a => { S(m, 3, 5, d - 9, a * (w / 2 - 2.5), H - 6, 0, 0.7); S(m, w - 9, 5, 3, 0, H - 6, a * (d / 2 - 2.5), 0.7); S(wh, 2, 30, d - 10, a * (w / 2 - 2.5), 3, 0, 0.5); S(wh, w - 10, 30, 2, 0, 3, a * (d / 2 - 2.5), 0.5); S(m, 3, 4, d - 10, a * (w / 2 - 2.5), 33, 0, 0.6); });
    S(sheet, w - 11, 14, d - 11, 0, 24, 0, 5); S(cover, w - 10, 6, d * 0.58, 0, 34, d * 0.16, 2.6); S(sheet, w - 34, 10, 34, 0, 37, -d / 2 + 30, 4.6); return;
  }
  if (o.fej === 'emelt') {   // magasított gyerekágy: négy oszlop, deszkaoldal, alul hely
    const m = body(), wh = M('lacquer', '#efece6'), H = Math.max(h, 105), y = H - 42; corners.forEach(([a, b]) => S(m, 6, H, 6, a * (w / 2 - 3), 0, b * (d / 2 - 3), 0.8));
    [-1, 1].forEach(a => { S(wh, 2, 36, d - 12, a * (w / 2 - 3), y, 0, 0.5); S(wh, w - 12, 36, 2, 0, y, a * (d / 2 - 3), 0.5); S(m, 4, 5, d - 10, a * (w / 2 - 3), 8, 0, 0.6); }); S(sheet, w - 12, 14, d - 12, 0, y + 6, 0, 5); S(cover, w - 11, 6, d * 0.6, 0, y + 17, d * 0.14, 2.6); S(sheet, w - 32, 10, 34, 0, y + 19, -d / 2 + 30, 4.6);
    const x = w / 2 + 0.5; for (let i = 0; i < 4; i++) S(m, 3, 3, 34, x - 3, 14 + i * (y - 6) / 4, d * 0.28, 0.8); return;
  }
  const rail = slim ? 15 : uph ? 30 : 24, foot = slim ? 21 : o.fiok || o.tolofront ? 3 : uph ? 8 : 10, frame = uph ? s => soft(color, s) : body, y0 = foot, top = rail + foot - 6;
  if (slim) corners.forEach(([a, b]) => strut(own, g, lgm, o.labfa ? 1.6 : 1.4, o.labfa ? 2.8 : 1.4, [a * (w / 2 - 6), 0, b * (d / 2 - 8)], [a * (w / 2 - 7), foot + 2, b * (d / 2 - 9)])); else corners.forEach(([a, b]) => S(post ? body(-0.05) : uph ? F.black() : body(-0.08), post ? 7 : 6, post ? (b < 0 ? hb : top + 10) : foot + 2, post ? 7 : 6, a * (w / 2 - (post ? 3.5 : 6)), 0, b * (d / 2 - (post ? 3.5 : 7)), 0.8));
  [-1, 1].forEach(a => S(frame(0), uph ? 7 : 3, rail, d - (post ? 12 : 4), a * (w / 2 - (uph ? 3.5 : 1.5)), y0, 0, uph ? 3 : 0.7)); S(frame(0), w - (post ? 12 : 0), rail, uph ? 7 : 3, 0, y0, d / 2 - (uph ? 3.5 : 3), uph ? 3 : 0.7);
  if (o.labfej) { if (post) { [0.42, 0.78].forEach(k => S(frame(0), w - 8, 8, 3, 0, o.labfej * k, d / 2 - 2.5, 0.8)); [-1, 1].forEach(a => S(frame(-0.04), 7, o.labfej, 6, a * (w / 2 - 3.5), 0, d / 2 - 3, 0.8)); } else S(frame(0.02), w, o.labfej, 4, 0, 0, d / 2 - 1.5, 0.9); }
  if (o.tolofront) { const q = panel(o.tolofront, true); S(q, 2, rail - 4, d * 0.46, w / 2 + 0.6, y0 + 2, d * 0.02, 0.5); }
  if (hb && o.fej === 'vizszintes') { for (let i = 0; i < 3; i++) S(frame(i % 2 ? -0.03 : 0.02), w - 10, (hb - top - 12) / 3 - 4, 2.4, 0, top + 8 + i * (hb - top - 10) / 3, -d / 2 + 3.5, 0.8); }
  else if (hb && uph && (o.sima || o.gombos || o.tuzott)) { S(frame(-0.03), w, hb - (slim ? foot : 2), 10, 0, slim ? foot : 2, -d / 2 + 5, o.gombos ? 4.9 : 4.4); const dk = soft(color, -0.2);
    if (o.gombos) for (let j = 0; j < 2; j++) for (let i = 0; i < 7; i++) ball(own, g, dk, 1.5, -w / 2 + w * (i + 0.5) / 7, hb - 12 - j * 18, -d / 2 + 10); if (o.tuzott) { const nx = Math.round(w / 30), ny = 2, cw = (w - 4) / nx, ch = (hb - top - 10) / ny; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) S(frame(0.06), cw - 0.4, ch - 0.4, 6, -w / 2 + 2 + cw * (i + 0.5), top + 8 + ch * j, -d / 2 + 11, 2.8); } }
  else if (hb) { if (uph) { S(frame(-0.05), w, hb - 2, 10, 0, 2, -d / 2 + 5, 4.5); const n = one ? 2 : 4, pw = (w - 6) / n; for (let i = 0; i < n; i++) S(frame(0.06), pw - 0.6, hb - top - 14, 5, -w / 2 + 3 + pw * (i + 0.5), top + 11, -d / 2 + 11, 2.4); }
    else if (post) { S(frame(0), w - 10, 9, 3.4, 0, hb - 11, -d / 2 + 3.5, 1); S(frame(0), w - 10, 7, 3, 0, top + 6, -d / 2 + 3.5, 0.8); const n = Math.round(w / 13); for (let i = 0; i < n; i++) S(frame(-0.04), 5, hb - top - 22, 1.8, -w / 2 + 8 + (w - 16) * (i + 0.5) / n, top + 12, -d / 2 + 3.5, 0.6); }
    else S(frame(0), w, hb, 4.5, 0, 0, -d / 2 + 2.25, 0.9); }
  if (o.fiok) for (let i = 0; i < o.fiok; i++) { const L = (d - 24) / o.fiok; S(frame(0.06), 2, rail - 5, L - 2, w / 2 + 0.2, y0 + 2, -d / 2 + 12 + L * (i + 0.5), 0.5); S(F.black(), 1.6, 1.2, 14, w / 2 + 1.6, y0 + rail * 0.62, -d / 2 + 12 + L * (i + 0.5), 0.4); }
  const z0 = -d / 2 + (uph ? 13 : 7), ml = d / 2 - (uph ? 7 : 4) - z0, zc = z0 + ml / 2, mw = w - (uph ? 14 : 7); S(sheet, mw, mt, ml, 0, top - 4, zc, 6);
  const mtop = top - 4 + mt; S(cover, mw + 3, 9, ml * 0.62, 0, mtop - 4, d / 2 - ml * 0.31 - 2, 4); S(sheet, mw + 2, 9.6, 22, 0, mtop - 4, d / 2 - ml * 0.62 - 8, 4.2);
  const n = one ? 1 : 2, pw = Math.min(72, mw / n - 8); for (let i = 0; i < n; i++) { const q = S(sheet, pw, 15, 44, n === 1 ? 0 : (i ? 1 : -1) * mw / 4, mtop - 1, z0 + 26, 7); q.rotation.x = 0.24; }
}
// ---- asztalok ----
function table(F) {
  const { S, M, body, own, g, o, w, d, h, color, kind, panel } = F, desk = kind === 'desk' || kind === 'kdesk', T = o.felepitmeny ? Math.min(75, h * 0.72) : h, t = o.t || 3, round = !!(o.kor || o.ovalis), lab = o.lab || 'negy';
  const metal = ['fem', 'keret', 'tulipan', 'emelo', 'negyfem', 'cso'].includes(lab) && !o.labfa, lc = HEX.test(o.labszin || '') ? o.labszin : color, lm = metal ? M(o.csalad === 'docksta' ? 'lacquer' : 'metal', lc) : HEX.test(o.labszin || '') ? panel(lc, o.labfa) : body(-0.08), v = o.labv || 5;
  let top = body(); if (o.uveg) { top = new THREE.MeshPhysicalMaterial({ color: '#cfe3e4', roughness: 0.06, metalness: 0, transparent: true, opacity: 0.42 }); own.push(top); }
  const plate = (m, W, D, H, y) => round ? prism(own, g, m, ellipse(W / 2 - 0.7, D / 2 - 0.7), H, y, 0.7) : S(m, W, H, D, 0, y, 0, o.uveg ? 0.6 : 0.9);
  const tt = o.uveg ? 1.2 : t; plate(top, w, d, tt, T - tt); const H = T - tt, R = Math.min(w, d) / 2;
  const cross = (y, r) => { const kx = w * 0.3, kz = d * 0.3; strut(own, g, lm, r, r, [-kx, y, -kz], [kx, y, kz]); strut(own, g, lm, r, r, [kx, y, -kz], [-kx, y, kz]); };
  const shelfM = () => o.polcszin ? panel(o.polcszin, o.polcfa) : o.uveg ? top : body(-0.06), foot = () => o.labt ? M(/^#b9/.test(o.labt) ? 'metal' : 'lacquer', o.labt) : lm;
  if (lab === 'polcos') { // kerek asztal alsó, kerek polccal és három-négy lábbal
    const n = o.labfa ? 4 : 3, k = o.also === 'gyuru' ? 4 : n; for (let i = 0; i < k; i++) { const a = i / k * 6.2832 + 0.6, x = Math.cos(a) * (R - 3), z = Math.sin(a) * (R - 3); if (o.labfa) { const q = S(lm, 5, H, 3, x, 0, z, 1); q.rotation.y = -a + Math.PI / 2; } else rod(own, g, lm, 1.2, 1.2, H, x, 0, z); }
    if (o.also === 'gyuru') { const geo = new THREE.TorusGeometry(R - 3, 1.2, 10, 60); own.push(geo); const m = new THREE.Mesh(geo, lm); m.rotation.x = Math.PI / 2; m.position.y = 1.4; m.castShadow = true; g.add(m); } else prism(own, g, body(-0.05), ellipse(R - 4, R - 4), o.also === 'dob' ? H * 0.36 : 2.4, o.also === 'dob' ? H * 0.12 : H * 0.12, 0.8); }
  else if (lab === 'negyfem') { corners.forEach(([a, b]) => { const x = a * (round ? w * 0.33 : w / 2 - 4), z = b * (round ? d * 0.33 : d / 2 - 4); rod(own, g, lm, desk ? 1.7 : 1.3, desk ? 1.7 : 1.3, H, x, 0, z); }); if (o.kereszt) cross(H * 0.24, 1); if (round) { const geo = new THREE.TorusGeometry(R - 1.4, 1.5, 10, 60); own.push(geo); const m = new THREE.Mesh(geo, lm); m.rotation.x = Math.PI / 2; m.position.y = H; g.add(m); }
    if (o.xhat) { const x = w / 2 - 5, z = -d / 2 + 4; strut(own, g, lm, 0.7, 0.7, [-x, 6, z], [x, H - 4, z]); strut(own, g, lm, 0.7, 0.7, [x, 6, z], [-x, H - 4, z]); S(lm, w - 8, 2.4, 2, 0, H - 3, z, 0.4); } }
  else if (lab === 'cso') { corners.forEach(([a, b]) => { const k = o.ovalis ? 0.3 : 0.5, x = a * (w * k - (o.ovalis ? 0 : 7)), z = b * (d * k - (o.ovalis ? 0 : 7)); rod(own, g, lm, 2.6, 2.6, H, x, 0, z); }); if (o.ovalis) prism(own, g, shelfM(), ellipse(w * 0.36, d * 0.33), 2.4, H * 0.32, 0.6); else S(shelfM(), w - 16, 1.8, d - 12, 0, H * 0.45, 0, 0.5); }
  else if (lab === 'fagerenda') { corners.forEach(([a, b]) => S(lm, 9, H - 6, 5, a * (w / 2 - 8), 0, b * (d / 2 - 11), 0.7)); [-1, 1].forEach(a => { S(lm, 8, 5, d - 26, a * (w / 2 - 8), H - 11, 0, 0.6); [-1, 1].forEach(b => rod(own, g, M('metal', '#b9bcc0'), 1.4, 1.4, 6, a * (w / 2 - 8), H - 6, b * (d / 2 - 11))); }); S(top, w - 24, 1, d - 22, 0, H * 0.4, 0, 0.4); }
  else if (lab === 'terpesz') [-1, 1].forEach(a => { [-1, 1].forEach(b => strut(own, g, lm, 2.6, 2.6, [a * (w / 2 - 16), 0, b * (d / 2 - 4)], [a * (w / 2 - 16), H, b * (d * 0.2)], 4)); S(lm, 7, 2, d * 0.5, a * (w / 2 - 16), H - 2, 0, 0.4); });
  else if (lab === 'ferde') { corners.forEach(([a, b]) => strut(own, g, lm, o.labfa ? 1.9 : 1.4, o.labfa ? 3 : 1.6, [a * (w / 2 - 4), 0, b * (d / 2 - 5)], [a * (w / 2 - (desk ? 13 : 20)), H, b * (d / 2 - 14)])); if (o.kereszt) cross(H * 0.6, 1.8); else S(lm, w - 34, 3, 3, 0, H - 3, 0, 0.5); }
  else if (lab === 'doboz') { corners.forEach(([a, b]) => S(lm, 2.4, H, 2.4, a * (w / 2 - 1.6), 0, b * (d / 2 - 1.6), 0.4)); [-1, 1].forEach(a => { S(lm, w - 3, 2.4, 2.4, 0, 0, a * (d / 2 - 1.6), 0.4); S(lm, 2.4, 2.4, d - 3, a * (w / 2 - 1.6), 0, 0, 0.4); }); }
  else if (lab === 'tomb') { [-1, 1].forEach(a => { S(lm, w * 0.34, H, 9, a * w * 0.2, 0, a * d * 0.16, 0.8); S(lm, 9, H, d * 0.3, a * w * 0.08, 0, -a * d * 0.12, 0.8); }); S(M('lacquer', '#2a2a2b'), 2, t + 0.4, d + 0.4, -w * 0.1, T - t, 0, 0.2); }
  else if (lab === 'hurok') { [-1, 1].forEach(a => { const x = a * (w / 2 - (desk ? 3 : 20)); [-1, 1].forEach(b => S(lm, v, H, desk ? v : 5, x, 0, b * (d / 2 - 4), 0.6)); S(lm, v, desk ? v : 4, d - 8, x, 0, 0, 0.6); S(lm, v, 4, d - 8, x, H - 4, 0, 0.6); }); }
  else if (lab === 'csillag') { const rx = round ? R * 0.72 : w * 0.3, rz = round ? R * 0.72 : d * 0.4; for (let i = 0; i < 4; i++) { const a = i / 4 * 6.2832 + 0.78, c = Math.cos(a) * 1.414, s2 = Math.sin(a) * 1.414; strut(own, g, lm, 2.3, 2.3, [c * rx * 0.8, 0, s2 * rz * 0.8], [-c * rx * 0.62, H, -s2 * rz * 0.62]); } }
  else if (lab === 'oszlop') { const [cx, cz] = o.ov || [0.17, 0.17], W2 = w * cx, D2 = d * cz, bw = o.dupla ? w * 0.62 : Math.max(w * 0.42, W2 + 14); S(foot(), bw, 3, d * 0.62, 0, 0, 0, 0.8);
    if (o.dupla) [-1, 1].forEach(a => S(lm, 9, H - 3, d * 0.26, a * w * 0.17, 3, 0, 0.6)); else if (o.negyes) corners.forEach(([a, b]) => S(lm, 7, H - 3, 7, a * w * 0.1, 3, b * d * 0.1, 0.5)); else { S(lm, W2, H - 3, D2, 0, 3, 0, 0.7); if (o.csikos) { const k = panel(o.csikos, false); [0.3, 0.55, 0.8].forEach(q => S(k, W2 + 0.4, 2, D2 + 0.4, 0, H * q, 0, 0.2)); } } S(lm, w * 0.5, 4, d * 0.4, 0, H - 4, 0, 0.6); }
  else if (lab === 'ivelt') { S(body(-0.04), w * 0.52, 5, d * 0.6, 0, 0, 0, 1); [-1, 1].forEach(a => { const n = 14; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, x = a * (w * 0.08 + w * 0.14 * (2 * u - 1) ** 2); S(body(-0.05), 7, (H - 5) / n + 0.4, d * 0.42, x, 5 + (H - 5) * i / n, 0, 0.3); } }); S(body(-0.04), w * 0.56, 4, d * 0.5, 0, H - 4, 0, 0.8); }
  else if (lab === 'szekreny') { S(body(-0.05), w * 0.2, H, d * 0.92, -w * 0.14, 0, 0, 0.6); [-1, 1].forEach(b => S(body(-0.08), 5, H, 5, w * 0.28, 0, b * (d * 0.36), 0.6)); S(body(-0.08), 4, 6, d * 0.7, w * 0.28, 2, 0, 0.6); S(body(-0.08), 4, 6, d * 0.7, w * 0.28, H - 7, 0, 0.6); }
  else if (lab === 'tulipan') { if (o.ovalis || w / d > 1.35) [-1, 1].forEach(a => { rod(own, g, lm, 3.4, 3.4, H, a * w * 0.22, 0, 0); S(lm, 7, 2, d * 0.72, a * w * 0.22, 0, 0, 0.9); });
    else { const pts = [[R * 0.6, 0], [R * 0.58, 1.4], [R * 0.3, 3.5], [5, 9], [3.6, H * 0.4], [3.8, H * 0.75], [8, H - 3], [R * 0.34, H]].map(q => new THREE.Vector2(...q)), geo = new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(36), 40); own.push(geo); lm.side = THREE.DoubleSide; const m = new THREE.Mesh(geo, lm); m.castShadow = m.receiveShadow = true; g.add(m); } }
  else if (lab === 'dob') prism(own, g, body(-0.05), ellipse(w * 0.3, d * 0.3), H, 0, 0.8);
  else if (lab === 'lamella') { const n = 26; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, s = S(lm, 5, H, 1.8, Math.cos(a) * w * 0.36, 0, Math.sin(a) * d * 0.36, 0.7); s.rotation.y = -a + Math.PI / 2; } }
  else if (lab === 'bak') { [-1, 1].forEach(a => { S(lm, 6, H - 4, 8, a * (w / 2 - 24), 4, -d * 0.2, 1); S(lm, 6, H - 4, 8, a * (w / 2 - 24), 4, d * 0.2, 1); S(lm, 7, 5, d * 0.8, a * (w / 2 - 24), 0, 0, 1.2); S(lm, 6, 5, d * 0.7, a * (w / 2 - 24), H - 5, 0, 1); }); S(lm, w - 48, 6, 4, 0, H * 0.3, 0, 0.8); }
  else if (lab === 'emelo') { [-1, 1].forEach(a => { S(lm, 7, 3, d * 0.86, a * (w / 2 - 14), 0, 0, 1); S(lm, 8, H * 0.6, 5, a * (w / 2 - 14), 3, 0, 0.6); S(M('metal', lc, 0.12), 5.4, H - 3, 3.4, a * (w / 2 - 14), 3, 0, 0.5); }); S(lm, w - 30, 5, 3, 0, H - 9, 0, 0.6); }
  else if (lab === 'lap') { [-1, 1].forEach(a => S(HEX.test(o.labszin || '') && desk ? lm : body(-0.05), t, H, d - 3, a * (w / 2 - t / 2 - 0.4), 0, 0, 0.5)); if (desk) S(body(-0.12), w - 2 * t - 1, H * 0.45, 1.8, 0, H * 0.55, -d / 2 + 5, 0.4); else { S(body(-0.08), w - 2 * t - 1, 2.4, d - 6, 0, H * 0.32, 0, 0.5); } }
  else if (lab === 'keret') { const y = 6, r = 1.1; if (round) { const ring = (rr, yy) => { const geo = new THREE.TorusGeometry(rr, r, 10, 60); own.push(geo); const m = new THREE.Mesh(geo, lm); m.rotation.x = Math.PI / 2; m.position.y = yy; m.castShadow = true; g.add(m); }; ring(R - 1.6, H - 1); ring(R * 0.8, r); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832; strut(own, g, lm, r, r, [Math.cos(a) * R * 0.8, r, Math.sin(a) * R * 0.8], [Math.cos(a) * (R - 1.6), H - 1, Math.sin(a) * (R - 1.6)]); } }
    else { corners.forEach(([a, b]) => S(lm, o.labfa ? 5 : 2.4, H, o.labfa ? 5 : 2.4, a * (w / 2 - 4), 0, b * (d / 2 - 4), 0.4)); S(o.labfa ? lm : top, w - 10, o.labfa ? 2.4 : 1, d - 10, 0, H * 0.3, 0, 0.4); } }
  else { // négy láb: fa kissé dőlt, fém karcsú; kerek asztalnál beljebb
    const inx = round ? w * 0.2 : v / 2 + 2, inz = round ? d * 0.2 : v / 2 + 2, sp = round || (o.labfa && kind === 'coffee');
    corners.forEach(([a, b]) => { const x = a * (w / 2 - inx), z = b * (d / 2 - inz); if (sp) strut(own, g, lm, v * 0.3, v * 0.48, [x + a * (round ? w * 0.07 : 0), 0, z + b * (round ? d * 0.07 : 0)], [x - a * 2, H, z - b * 2]); else S(lm, v, H, v, x, 0, z, 0.6); });
    if (!round && !o.uveg && lab !== 'fem') { const ap = kind === 'coffee' ? 4 : 7; [-1, 1].forEach(b => { S(lm, w - 2 * v - 4, ap, 2, 0, H - ap, b * (d / 2 - v / 2 - 2), 0.4); S(lm, 2, ap, d - 2 * v - 4, b * (w / 2 - v / 2 - 2), H - ap, 0, 0.4); }); }
    if (!round && lab === 'fem') [-1, 1].forEach(a => { S(lm, v, 3, d - 2 * v - 4, a * (w / 2 - v / 2 - 2), H - 3, 0, 0.4); if (kind !== 'dtable') S(lm, v, 2.4, d - 2 * v - 4, a * (w / 2 - v / 2 - 2), 0, 0, 0.4); }); if (o.uveg && !round) S(top, w - 12, 1, d - 12, 0, H * 0.4, 0, 0.4);
    if (o.kereszt) cross(H * 0.3, 1.8); if (o.drot) { cross(H * 0.62, 0.5); cross(H * 0.8, 0.5); }
    if (o.polc) { const y = H * (o.polcy || 0.28); if (round) prism(own, g, body(-0.05), ellipse(w * 0.33, d * 0.33), 2, y, 0.6); else S(body(-0.05), w - 2 * v, 2.2, d - 2 * v, 0, y, 0, 0.5); } }
  if (desk && o.fiok) { const n = o.fiok, cw = Math.min(40, w * 0.32), fh = Math.min(H - 10, 58), x = w / 2 - cw / 2 - t - 1, fr = body(0.06); S(body(-0.05), cw, fh, d - 8, x, H - fh, -1, 0.5); for (let i = 0; i < n; i++) { const q = fh / n; S(fr, cw - 1, q - 1, 1.8, x, H - fh + q * i + 0.5, d / 2 - 4.4, 0.4); S(F.black(), 11, 1.1, 1.5, x, H - fh + q * (i + 0.72), d / 2 - 3, 0.4); } }
  if (o.lapfiok) { const n = o.lapfiok, W = n === 1 ? w * 0.42 : w - 10, x0 = n === 1 ? w / 2 - W / 2 - 4 : 0, m = o.lapfiokszin ? panel(o.lapfiokszin, false) : body(0.05); S(body(-0.06), w - 6, 11, d - 6, 0, H - 11, -1, 0.5); for (let i = 0; i < n; i++) { const x = x0 - W / 2 + W / n * (i + 0.5); S(m, W / n - 1, 9.6, 1.8, x, H - 10.4, d / 2 - 3.4, 0.4); if (lab !== 'hurok') S(F.black(), 9, 1, 1.5, x, H - 5, d / 2 - 2, 0.4); } }
  if (o.kihuzhato) { S(body(0.03), w - 14, 1.8, d * 0.7, 0, H - 14, d * 0.18, 0.4); S(body(-0.05), w - 2 * t, 2, d * 0.5, 0, 12, -d * 0.12, 0.4); }
  if (o.tomb) { const cw = w * (o.tombw || 0.3), up = !!o.tombfel, H2 = up ? H * 0.5 : H, x = (o.tomb === 'bal' ? -1 : 1) * (w / 2 - cw / 2 - (o.labszin ? t : t) - 0.5), ho = new THREE.Group(); ho.position.set(x, up ? H - H2 : 0, -1); g.add(ho);
    const hex = HEX.test(o.tombszin || '') ? o.tombszin : color; grid({ ...F, g: ho, S: (m, W, H3, D, a, b, c, r) => slab(own, ho, m, W, H3, D, a, b, c, r), w: cw, d: d - 6, h: H2, color: hex, body: k => panel(hex, o.tombszin ? hex !== '#505155' && hex !== '#efece6' : F.testfa, k), o: { r: o.tombr, front2: o.tombfront2, labak: 'nincs', fogo: 'fem' } }); }
  if (o.torony) { const tw = w * 0.24, th = h > T + 10 ? h : T + 50, x = -(w / 2 - tw / 2); [-1, 1].forEach(a => S(body(-0.03), 2, th - T, 24, x + a * (tw / 2 - 1), T, -d / 2 + 12, 0.4)); [0.5, 1].forEach(k => S(body(), tw, 2, 24, x, T + (th - T) * k - 2, -d / 2 + 12, 0.4)); S(body(-0.1), tw, th - T, 0.8, x, T, -d / 2 + 0.5, 0.2); }
  if (o.felepitmeny && h > T + 14 && !o.torony) { const D = Math.min(26, d * 0.42), y = T, U = h - T; [-1, 0.1, 1].forEach(a => S(body(-0.04), 2.2, U, D, a * (w / 2 - 1.2), y, -d / 2 + D / 2, 0.4)); S(body(), w, 2.2, D, 0, h - 2.2, -d / 2 + D / 2, 0.4); if (U > 44) S(body(), w - 3, 2, D, 0, y + U * 0.52, -d / 2 + D / 2, 0.4); S(body(-0.14), w - 2, U, 0.8, 0, y, -d / 2 + 0.5, 0.2); }
}
// ---- székek ----
function chair(F) {
  const { S, M, soft, body, own, g, o, w, d, h, color, kind } = F, dark = F.black();
  if (kind === 'ochair') {
    const sh = 46, H = Math.max(h, 88), sw = Math.min(w * 0.82, 52), sd = Math.min(d * 0.8, 50), mesh = o.halo ? M('fabric', color, o.biztos === 'foto' && F.lum < 0.35 ? -0.25 : 0) : soft(color), st = soft(color);
    if (o.tipus === 'szanko') [-1, 1].forEach(a => tube(own, g, M('metal', HEX.test(o.vazszin || '') ? o.vazszin : '#b9bcc0'), 1.2, [[a * (w / 2 - 6), 60, -d * 0.2], [a * (w / 2 - 5), 62, d * 0.24], [a * (w / 2 - 5), 40, d * 0.34], [a * (w / 2 - 5), 3, d * 0.36], [a * (w / 2 - 5), 1.4, d * 0.2], [a * (w / 2 - 5), 1.4, -d * 0.4]]));
    else { const R = Math.min(w, d) * 0.46, dark = o.talpszin ? M('metal', o.talpszin) : F.black(); rod(own, g, dark, 2.6, 2.6, sh - 10, 0, 7, 0); rod(own, g, dark, 4.4, 5.2, 8, 0, 5, 0); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.2832 + 0.3, x = Math.cos(a) * R, z = Math.sin(a) * R; strut(own, g, dark, 1.5, 2.6, [x, 6.5, z], [0, 9.5, 0]); ball(own, g, dark, 2.8, x, 2.8, z); } S(dark, 22, 4, 22, 0, sh - 7, 0, 1.4); }
    const seatM = HEX.test(o.ulesszin || '') && o.biztos === 'foto' && o.ulesszin !== color ? soft(o.ulesszin) : st; shell(own, g, seatM, [[sd * 0.5, sh - 5], [sd * 0.42, sh + 1], [0, sh + 1], [-sd * 0.42, sh + 3]], capped(sw / 2, 0.14, 0.2), () => 2, 8);
    const top = o.magas ? H - 17 : H, y0 = sh + (o.magashat ? 4 : 9), zt = -d * 0.4, z0 = -d * 0.29, bw = sw * 0.47; shell(own, g, mesh, [[z0 + 1, y0], [z0 - 1, y0 + (top - y0) * 0.35], [zt + 2, y0 + (top - y0) * 0.75], [zt, top]], o.hatforma === 'kerek' ? u => bw * Math.pow(Math.max(0.02, 1 - Math.pow(Math.abs(2 * u - 1), 3.2)), 0.45) : capped(bw, 0.14, 0.12), () => 5, o.halo ? 2.6 : 7);
    if (o.hatforma === 'bordas') { const k = soft(color, -0.16); for (let i = 1; i < 8; i++) { const u = i / 8, q = rod(own, g, k, 0.6, 0.6, bw * 1.8, 0, 0, 0); q.rotation.z = Math.PI / 2; q.position.set(0, y0 + (top - y0) * u, z0 + (zt - z0) * u + 4.4); } }
    strut(own, g, dark, 2, 2, [0, sh - 5, -sd * 0.3], [0, sh + 20, -d * 0.36]);
    if (o.magas || o.fejp) { const q = S(st, sw * 0.62, 13, 6, 0, H - 13, zt + (o.fejp ? 5 : 0), 2.9); q.rotation.x = -0.1; if (o.magas) strut(own, g, dark, 1.3, 1.3, [0, top - 8, zt], [0, H - 8, zt - 1]); }
    if (o.kar && o.tipus !== 'szanko') [-1, 1].forEach(a => { const dark = o.karszin ? M('lacquer', o.karszin) : F.black(); const x = a * (sw / 2 + 3.5); strut(own, g, dark, 1.4, 1.4, [a * sw * 0.36, sh - 4, 0], [x, sh + 2, 0]); strut(own, g, dark, 1.4, 1.4, [x, sh + 1, 0], [x, sh + 20, 0]); S(dark, 6, 3, 26, x, sh + 20, 1, 1.4); }); return;
  }
  if (o.tipus === 'gaz') {   // gázliftes bárszék krómtalppal
    const cr = M('metal', '#c3c6ca'), y = 66; rod(own, g, cr, w * 0.46, w * 0.5, 2.4, 0, 0, 0); rod(own, g, cr, 2.6, 2.6, y - 4, 0, 2, 0); const geo = new THREE.TorusGeometry(w * 0.26, 1.1, 10, 40); own.push(geo); const m = new THREE.Mesh(geo, cr); m.rotation.x = Math.PI / 2; m.position.set(0, 27, w * 0.18); g.add(m);
    shell(own, g, soft(color), [[d * 0.46, y - 1], [d * 0.38, y + 3], [0, y + 2], [-d * 0.36, y + 5], [-d * 0.45, y + 16], [-d * 0.48, y + 33]], capped(w / 2 - (o.kar ? 4 : 0), 0.2, 0.14), () => 3, 7); if (o.kar) [-1, 1].forEach(a => tube(own, g, cr, 1.2, [[a * (w / 2 - 5), y, d * 0.14], [a * (w / 2 - 1.5), y + 18, d * 0.2], [a * (w / 2 - 1.5), y + 21, -d * 0.1], [a * (w / 2 - 6), y + 22, -d * 0.42]])); return;
  }
  const bar = kind === 'barstool', sh = bar ? (o.hat ? Math.min(65, h * 0.72) : Math.min(h, 72) - 1) : 46, V = HEX.test(o.vaz || '') ? o.vaz : color, wood = !['fem', 'szanko'].includes(o.lab), lm = M(wood ? (o.vazfa ? 'wood' : 'lacquer') : 'metal', o.vaz === o.test ? color : /^#f[a-f0-9]f[a-f0-9]f/i.test(V) ? '#ecebe7' : V);
  const metal = !wood || ['femszek', 'kerekszek'].includes(o.tipus), L = metal ? 1.1 : o.tipus === 'hej' ? 1.35 : 1.7, stool = o.tipus === 'kerekszek', ix = stool ? Math.min(15, w / 2 - 4) : w / 2 - 4, iz = stool ? Math.min(15, d / 2 - 5) : d / 2 - 5, back = o.hat !== false && !(bar && !o.hat);
  const leg = (a, b, y) => strut(own, g, lm, L * (metal ? 1 : 0.8), L * (metal ? 1 : 1.25), [a * (ix + 1.5), 0, b * (iz + 2)], [a * (ix - (o.tipus === 'hej' ? 7 : 2.5)), y, b * (iz - (o.tipus === 'hej' ? 8 : 3))]);
  if (o.csavar) {   // csavaros, állítható fémszék: szétálló lapos lábak
    for (let i = 0; i < 4; i++) { const a = i / 4 * 6.2832 + 0.78; strut(own, g, lm, 1.8, 1.8, [Math.cos(a) * w * 0.44, 0, Math.sin(a) * d * 0.44], [Math.cos(a) * 5, sh * 0.72, Math.sin(a) * 5], 4); } [0.24, 0.42].forEach(k => { const q = w * 0.44 * (1 - k * 1.25) * 0.72; corners.forEach(([a, b]) => a === b ? strut(own, g, lm, 1.2, 1.2, [a * q, sh * k, b * q], [-a * q, sh * k, b * q]) : strut(own, g, lm, 1.2, 1.2, [a * q, sh * k, b * q], [a * q, sh * k, -b * q])); }); rod(own, g, lm, 6, 7, 5, 0, sh * 0.68, 0); rod(own, g, lm, 2.2, 2.2, sh * 0.3, 0, sh * 0.7, 0); prism(own, g, body(), ellipse(15, 15), 4, sh - 3, 1); return;
  }
  if (o.lab === 'szanko') [-1, 1].forEach(a => tube(own, g, lm, 1.2, [[a * (ix - 2), sh - 4, -iz * 0.7], [a * (ix - 1), sh - 4, iz], [a * ix, 20, iz + 2], [a * ix, 1.4, iz], [a * ix, 1.4, -iz - 1]]));
  else corners.forEach(([a, b]) => leg(a, b, sh - (o.tipus === 'hej' ? 4 : 0))); if (bar) { const y = 24, k = 0.35; [[-1, 1, 1, 1], [-1, -1, 1, -1], [-1, -1, -1, 1], [1, -1, 1, 1]].forEach(([a, b, c, e]) => strut(own, g, lm, 1, 1, [a * (ix + 1.5 - 4 * k), y, b * (iz + 2 - 5 * k)], [c * (ix + 1.5 - 4 * k), y, e * (iz + 2 - 5 * k)])); }
  const T = h - 1;
  if (o.tipus === 'hej') {   // egybeszabott héjülés, igény szerint karfás vagy steppelt
    const m = soft(color), T2 = h - 1, W = w / 2 - 0.5, k = o.kar ? 17 : o.steppelt ? 8 : 6, bump = o.kar ? u => k * Math.exp(-(((u - 0.52) / 0.25) ** 2)) : u => 2 + k * Math.exp(-(((u - 0.5) / 0.22) ** 2));
    shell(own, g, m, [[d * 0.42, sh - 3], [d * 0.34, sh + 1], [d * 0.05, sh], [-d * 0.2, sh + 2], [-d * 0.33, sh + 12], [-d * 0.4, sh + 26], [-d * 0.46, T2]], u => W * (u > 0.62 && !o.kar ? 1 - (u - 0.62) * 0.18 : 1) * capped(1, 0.2, 0.12)(u), bump, o.bor && !o.steppelt ? 3.4 : 6);
    if (o.steppelt || o.ives) { const s = soft(color, -0.16); for (let i = -2; i <= 2; i++) tube(own, g, s, 0.35, [[i * W * 0.3, sh + 13, -d * 0.33 + 3.6 + Math.abs(i) * 0.9], [i * W * 0.29, sh + 26, -d * 0.4 + 3.7 + Math.abs(i) * 0.6], [i * W * 0.26, T2 - 5, -d * 0.45 + 3.2]]); } return;
  }
  if (o.tipus === 'teljes') { S(soft(color), w - 1, 9, d - 8, 0, sh - 6, 3, 3.8); const b = S(soft(color, 0.02), w - 1, T - sh + 8, 6.5, 0, sh - 7, -d / 2 + 7, 3); b.rotation.x = -0.09; return; }
  if (o.tipus === 'muanyag' && o.nyilt) { const m = M('lacquer', color); shell(own, g, m, [[d * 0.44, sh - 2], [d * 0.3, sh], [-d * 0.2, sh - 1], [-d * 0.38, sh + 2]], capped(w / 2 - 2, 0.2, 0.2), () => 2, 2.4); tube(own, g, m, 1.7, [[-w * 0.4, sh, -d * 0.3], [-w * 0.42, sh + 14, -d * 0.36], [-w * 0.34, T - 3, -d * 0.42], [0, T, -d * 0.45], [w * 0.34, T - 3, -d * 0.42], [w * 0.42, sh + 14, -d * 0.36], [w * 0.4, sh, -d * 0.3]]); shell(own, g, m, [[-d * 0.4, T - 14], [-d * 0.43, T - 7], [-d * 0.45, T]], u => w * (0.4 - 0.08 * u), () => 4, 2); return; }
  if (o.tipus === 'karpitos') {   // kárpitozott ülés és enyhén íves háttámla
    S(soft(color), w - 1, 8, d - 9, 0, sh - 5, 3, 3.8); if (back) { const H = T - sh - 4, m = soft(color, 0.04), b = S(m, w - 2, H, 5.5, 0, sh + 3, -d / 2 + 6, 2.7); b.rotation.x = -0.13; if (H > 28) { const s = soft(color, -0.14); [0.33, 0.66].forEach(k => { const q = S(s, w - 8, 0.7, 0.8, 0, sh + 3 + H * k, -d / 2 + 6 + 2.9 - (k - 0.5) * H * 0.13, 0.3); q.rotation.x = -0.13; }); } } return;
  }
  if (o.tipus === 'muanyag') { const m = M('lacquer', color); S(m, w - 3, 3, d - 8, 0, sh - 2, 2, 1.4); const s = arc(w / 2 - 1.5, d / 2 - 3, 2, 1.25); prism(own, g, m, s, T - sh - 4, sh + 5, 0.6); [-1, 1].forEach(a => S(m, 3, 10, 5, a * (w * 0.32), sh - 1, -d / 2 + 6, 1)); return; }
  if (o.tipus === 'kerekszek') { prism(own, g, body(), ellipse(Math.min(16, w / 2 - 3), Math.min(16, d / 2 - 3)), 4, sh - 3, 1); return; }
  // fa vagy fém szék: ülőlap, két hátsó oszlop, köztük léc vagy pálca
  const us = HEX.test(o.ulesszin || '') && o.ulesszin !== o.vaz ? soft(o.ulesszin) : o.bor ? soft(color) : lm; S(us, w - 1, us === lm ? 2.6 : 5, d - 6, 0, sh - 2, 2, us === lm ? 1.1 : 2.3);
  if (us !== lm) S(lm, w - 3, 5, d - 9, 0, sh - 7, 2, 0.6); if (!back) return;
  [-1, 1].forEach(a => strut(own, g, lm, L * 1.15, L, [a * (ix - 1), sh, -iz + 1], [a * (ix - 1), T, -iz - 3.5]));
  const y1 = sh + 4, rail = (y, H) => { const q = S(lm, 2 * ix - 1, H, metal ? 1.6 : 2, 0, y, -iz - 3.5 * (y + H / 2 - sh) / (T - sh) + 1, 0.8); q.rotation.x = -0.09; };
  if (o.hat === 'ket') { rail(T - 9, 9); rail(y1 + (T - y1) * 0.36, 6); return; }
  if (['szeles', 'betet', 'x'].includes(o.hat)) { rail(T - 8, 8); if (o.hat !== 'szeles') rail(sh + 6, 4); const ti = q => { q.rotation.x = -0.09; }, Hh = T - sh - 16; if (o.hat === 'szeles') for (let i = -1; i <= 1; i++) ti(S(lm, 6, T - sh - 6, 1.6, i * ix * 0.52, sh, -iz - 1, 0.6)); else if (o.hat === 'betet') { ti(S(us === lm ? soft(o.ulesszin || color) : us, ix * 1.15, Hh, 3.4, 0, sh + 9, -iz - 1.4, 1.6)); [-1, 1].forEach(a => ti(S(lm, 2, Hh, 1.8, a * ix * 0.68, sh + 9, -iz - 1.6, 0.6))); } else [-1, 1].forEach(a => strut(own, g, lm, 1.3, 1.3, [a * (ix - 2), sh + 9, -iz], [-a * (ix - 2), T - 7, -iz - 3])); return; }
  if (o.hat === 'palca') { rail(T - 7, 7); const n = 6; for (let i = 0; i < n; i++) { const x = -ix + 5 + (2 * ix - 10) * i / (n - 1); strut(own, g, lm, 0.75, 0.75, [x, sh, -iz + 1], [x, T - 5, -iz - 3]); } }
  else if (bar || metal) rail(T - 13, 12); else { const H = (T - y1 - 6) / 3; rail(T - 8, 8); rail(y1 + H * 1.45, 5); rail(y1 + H * 0.4, 5); }
}
// ---- állólámpák ----
function lamp(F) {
  const { M, own, g, o, w, d, h, S } = F, m = M('metal', HEX.test(o.fem || '') ? o.fem : '#303134'), R = Math.min(w, d) / 2;
  if (HEX.test(o.fem || '') && new THREE.Color(o.fem).getHSL({}).l > 0.85) { m.metalness = 0; m.roughness = 0.5; }
  const shade = (r1, r2, H, x, y, z) => { const s = new THREE.MeshStandardMaterial({ color: '#f8efdc', emissive: '#ffd9a0', emissiveIntensity: 0.35, side: THREE.DoubleSide, roughness: 0.9 }); own.push(s); return rod(own, g, s, r1, r2, H, x, y, z, true); };
  if (o.tipus === 'harom') { const wd = M('wood', o.faszin), top = h - 34, r = R * 0.85; for (let i = 0; i < 3; i++) { const a = i / 3 * 6.2832 + 0.5; strut(own, g, wd, 1.1, 1.7, [Math.cos(a) * r, 0, Math.sin(a) * r], [Math.cos(a) * 3, top + 2, Math.sin(a) * 3]); } rod(own, g, m, 1, 1, 12, 0, top, 0); shade(R * 0.66, R * 0.86, 30, 0, h - 30, 0); return; }
  if (o.tipus === 'iv') { if (o.kup) rod(own, g, m, 3, R * 0.6, 34, 0, 0, -R * 0.2); else rod(own, g, m, R * 0.7, R * 0.74, 3, 0, 0, -R * 0.2); tube(own, g, m, 1.1, [[0, 2, -R * 0.2], [0, h * 0.5, -R * 0.35], [0, h * 0.86, -R * 0.1], [0, h - 2, R * 0.35], [0, h * 0.93, R * 0.85], [0, h * 0.86, R * 0.92]]); if (o.ernyoszin) rod(own, g, M('metal', o.ernyoszin), 3.4, R * 0.6, 15, 0, h * 0.86 - 13, R * 0.92); else shade(5, R * 0.62, 15, 0, h * 0.86 - 13, R * 0.92); return; }
  if (o.xtalp) [0, 1].forEach(i => { const q = S(m, R * 1.9, 1.4, 3, 0, 0, 0, 0.5); q.rotation.y = 0.78 + i * 1.571; }); else if (o.henger) S(m, R * 0.9, 3, R * 0.9, 0, 0, 0, 0.6); else rod(own, g, m, R * 0.82, R * 0.86, 2.2, 0, 0, 0);
  if (o.tipus === 'spot') { rod(own, g, m, 1, 1, h - 6, 0, 2, 0); const n = o.spot || 1; for (let i = 0; i < n; i++) { const a = n === 1 ? Math.PI / 2 : i / n * 6.2832 + 0.4, y = h - 8 - (n > 1 ? i * 15 : 0), x = Math.cos(a) * R * 0.55, z = Math.sin(a) * R * 0.55; strut(own, g, m, 0.8, 0.8, [0, y, 0], [x, y + 2, z]); strut(own, g, m, 5.6, 3, [x * 1.7, y - 9, z * 1.7], [x * 0.95, y + 5, z * 0.95], 24);
      const b = new THREE.MeshStandardMaterial({ color: '#fff3d8', emissive: '#ffd9a0', emissiveIntensity: 0.8 }); own.push(b); ball(own, g, b, 4, x * 1.62, y - 7, z * 1.62); } return; }
  const H = Math.min(32, h * 0.2); rod(own, g, m, 1, 1, h - H * 0.5, 0, 1, 0); o.henger ? shade(R * 0.96, R * 0.96, H * 0.8, 0, h - H, 0) : shade(R * 0.7, R * 0.98, H, 0, h - H, 0);
}
function island(F) {
  const { S, M, body, g, own, o, w, d, h } = F;
  if (o.tipus === 'kocsi') { const m = M('lacquer', F.color); corners.forEach(([a, b]) => { strut(own, g, m, 1, 1, [a * (w / 2 - 2), 5, b * (d / 2 - 3)], [a * (w / 2 - 2), h - 3, b * (d / 2 - 3)]); ball(own, g, F.black(), 2.6, a * (w / 2 - 3), 2.6, b * (d / 2 - 4)); });
    [10, h * 0.45, h - 16].forEach(y => { S(m, w - 3, 1, d - 5, 0, y, 0, 0.4); [-1, 1].forEach(a => { S(m, w - 3, 9, 0.9, 0, y, a * (d / 2 - 3), 0.4); S(m, 0.9, 9, d - 5, a * (w / 2 - 2), y, 0, 0.4); }); }); return; }
  const cart = o.tipus === 'fakocsi', fr = body(-0.03), top = M('wood', o.lapszin || '#b78a58'), v = cart ? 4.5 : 6; S(top, w, 4, d, 0, h - 4, 0, 1); corners.forEach(([a, b]) => S(fr, v, h - 4, v, a * (w / 2 - v / 2 - 1.5), 0, b * (d / 2 - v / 2 - 1.5), 0.6));
  [-1, 1].forEach(b => { S(fr, w - 2 * v, cart ? 17 : 8, 2, 0, h - (cart ? 21 : 12), b * (d / 2 - 3), 0.5); S(fr, 2, cart ? 17 : 8, d - 2 * v, b * (w / 2 - 3), h - (cart ? 21 : 12), 0, 0.5); });
  [0.16, 0.48].forEach(k => S(cart ? fr : top, w - 6, 2.4, d - 6, 0, h * k, 0, 0.6)); if (cart) [-1, 1].forEach(a => { S(body(0.05), w / 2 - 8, 14, 1.4, a * (w / 4 - 1.5), h - 19.5, d / 2 - 1.4, 0.5); S(F.black(), 9, 1.1, 1.4, a * (w / 4 - 1.5), h - 12, d / 2, 0.4); });
}
// ---- szekrények, polcok, komódok ----
const HUES = ['#8a5a44', '#d8cdb9', '#3f5468', '#7d8b74', '#c79a5b', '#5b5b60'];
function books(F, x, y, n, H, tilt = 0) { for (let i = 0; i < n; i++) { const q = F.S(F.M('lacquer', HUES[(i * 5 + Math.round(y)) % 6]), 2.8, Math.min(H, 19 + (i * 5) % 6), Math.min(16, F.d - 6), x + (i - n / 2) * 3.1, y, 0, 0.3); if (tilt) q.rotation.z = tilt; } }
// Rács szerinti szekrény (forma-foto.js: r): oszlopok, bennük alulról felfelé a cellák
function grid(F) {
  const { S, M, body, panel, g, own, o, w, d, color } = F, t = 2.2, h0 = o.maxh ? Math.min(F.h, o.maxh) : F.h, basin = F.kind === 'vanity', up = o.lebeg || 0, light = F.lum > 0.72;
  const leg = o.labak === 'nincs' ? 0 : o.labmag || 5, y0 = up + leg, topH = basin ? 8 : 0, H = h0 - leg - topH, f1 = HEX.test(o.front || '') ? s => panel(o.front, o.frontfa, s) : body, f2 = HEX.test(o.front2 || '') ? s => panel(o.front2, false, s) : f1, lm = HEX.test(o.labszin || '') ? M(o.labak === 'rud' || o.labak === 'szan' ? 'metal' : 'lacquer', o.labszin) : body(-0.08);
  if (leg) { if (o.labak === 'kup') corners.forEach(([a, b]) => strut(own, g, lm, 1.3, 2.4, [a * (w / 2 - 3), 0, b * (d / 2 - 3)], [a * (w / 2 - 5.5), leg + 0.5, b * (d / 2 - 5)])); else if (o.labak === 'rud') corners.forEach(([a, b]) => rod(own, g, lm, 1.1, 1.1, leg + 0.5, a * (w / 2 - 3), 0, b * (d / 2 - 3.5)));
    else if (o.labak === 'kocka') corners.forEach(([a, b]) => S(lm, 7, leg + 0.5, 7, a * (w / 2 - 3.8), 0, b * (d / 2 - 3.8), 0.6)); else if (o.labak === 'szan') [-1, 1].forEach(a => { S(lm, 2, 2, d - 6, a * (w / 2 - 12), 0, 0, 0.4); [-1, 1].forEach(b => S(lm, 2, leg, 2, a * (w / 2 - 12), 0, b * (d / 2 - 4), 0.4)); }); else S(o.labszin ? panel(o.labszin, true) : body(-0.14), w - 3, leg, d - 5, 0, 0, -1, 0.3); }
  const side = HEX.test(o.kulso || '') ? panel(o.kulso, false) : body(), lid = HEX.test(o.lapszin || '') ? panel(o.lapszin, o.lapfa) : HEX.test(o.kulso || '') ? side : body(light ? 0.04 : 0.03), inner = HEX.test(o.hatlap || '') ? panel(o.hatlap, true) : body(-0.12);
  [-1, 1].forEach(a => S(side, t, H, d - 1.6, a * (w / 2 - t / 2), y0, -0.8, 0.4)); S(lid, w + (o.lapszin ? 1 : 0), o.lapszin ? 3 : t, d + (o.lapszin ? 0.6 : -0.4), 0, y0 + H - t, 0, 0.5); S(body(-0.04), w - 1, t, d - 1.8, 0, y0, -0.8, 0.3); S(inner, w - 2, H - 1, 0.9, 0, y0, -d / 2 + 0.7, 0.2);
  const z = d / 2 - 1, tall = H > 100, hz = o.fogo || 'rud', hm = hz === 'nincs' ? null : hz === 'fem' ? M('metal', '#c3c6ca') : hz === 'arany' ? M('metal', '#c4a052') : F.black(), gap = body(-0.62);
  const pull = (x, y, ver, len) => { if (!hm) return; if (hz === 'gomb') ball(own, g, light ? M('metal', '#8d8a84') : hm, 1.3, x, y, d / 2 + 1.1); else S(hm, ver ? 1.1 : len, ver ? len : 1.1, 1.8, x, y - (ver ? len / 2 : 0), d / 2 + 0.6, 0.5); };
  const face = (x, y, W, HH, m, mk) => { const A = W - 1.1, B = HH - 1.1;
    if (o.halo && !mk.nohalo) { const fr = M('metal', color, 0.05), me = M('metal', color, 0.2); me.transparent = true; me.opacity = 0.55; S(me, A - 3, B - 3, 0.6, x, y + 2, z, 0.2); [-1, 1].forEach(a => { S(fr, 2.4, B, 1.9, x + a * (A / 2 - 1.2), y + 0.35, z, 0.4); S(fr, A, 2.4, 1.9, x, a < 0 ? y + 0.35 : y + HH - 2.8, z, 0.4); }); return; }
    S(m(0.03), A, B, 1.9, x, y + 0.35, z, 0.45); if (o.keretes && A > 12 && B > 12) { S(m(-0.07), A - 9, B - 9, 0.5, x, y + 4.8, z + 0.85, 0.2); S(m(0.05), A - 11, B - 11, 0.5, x, y + 5.8, z + 1, 0.2); }
    if (o.bordas || (o.bordas2 && m === f2)) { const n = Math.max(4, Math.round(A / 3.4)); for (let i = 0; i < n; i++) S(m(i % 2 ? 0.02 : 0.08), A / n * 0.62, B - 1, 1.2, x - A / 2 + A / n * (i + 0.5), y + 0.8, z + 1.1, 0.5); }
    if (o.korok) { const q = rod(own, g, m(0.14), Math.min(A, B) * 0.42, Math.min(A, B) * 0.42, 0.6, 0, 0, 0); q.rotation.x = Math.PI / 2; q.position.set(x, y + HH / 2, z + 1.1); } };
  const cols = o.r.split('|').map(c => { const [a, b] = c.split(':'); return { w: +a, cells: b.split('.').map(q => ({ k: q[0], h: +q.slice(1) })) }; }), sw = cols.reduce((a, c) => a + c.w, 0), iw = w - 0.4; let x0 = -iw / 2;
  cols.forEach((c, i) => { const W = iw * c.w / sw, x = x0 + W / 2, sum = c.cells.reduce((a, q) => a + q.h, 0), base = y0 + 0.4, FH = H - (o.lapszin ? 3.4 : 2.4), hinge = i < cols.length / 2 && cols.length > 1 ? 1 : cols.length === 1 ? 1 : -1; let y = base; if (i) S(body(-0.03), t, H - 2, d - 2.4, x0, y0 + 1, -1.2, 0.3);
    c.cells.forEach((q, j) => { const HH = FH * q.h / sum, K = q.k.toLowerCase(), m = q.k !== K ? f2 : f1; if (j) S(body(-0.02), W - 1, 1.8, d - 3, x, y - 0.9, -1.4, 0.3); const back = () => S(gap, W - 1.6, HH - 1.4, 0.5, x, y + 0.7, z - 1.3, 0.1);
      if (K === 'a') { if (!o.halo) back(); face(x, y, W, HH, m, {}); pull(x + hinge * (W / 2 - 4.5), y + HH * (tall ? 0.52 : 0.68) + (tall ? 9 : 5), true, tall ? 18 : 10); }
      else if (K === 'b') { back(); [-1, 1].forEach(s => { face(x + s * W / 4, y, W / 2, HH, m, {}); pull(x + s * 4, y + HH * 0.68 + 5, true, tall && HH > 60 ? 16 : 10); }); }
      else if (K === 'f' || K === 'k') { back(); face(x, y, W, HH, m, {}); pull(x, y + HH - Math.min(K === 'k' ? 6 : 99, HH * 0.4), false, Math.min(16, W * 0.34)); }
      else if (K === 'g') { back(); [-1, 1].forEach(s => { face(x + s * W / 4, y, W / 2, HH, m, {}); pull(x + s * W / 4, y + HH / 2, false, 8); }); }
      else if (K === 't') { const mi = new THREE.MeshStandardMaterial({ color: '#dfe7ea', roughness: 0.05, metalness: 0.95 }); own.push(mi); back(); face(x, y, W, HH, m, {}); S(mi, W - 7, HH - 7, 0.6, x, y + 3.5, z + 1.1, 0.2); }
      else if (K === 'u') { const gl2 = new THREE.MeshPhysicalMaterial({ color: '#d6e6ea', roughness: 0.05, transparent: true, opacity: 0.28 }); own.push(gl2); S(gl2, W - 4, HH - 3, 0.8, x, y + 1.5, z, 0.2); const fr = m(0.03); [-1, 1].forEach(a => { S(fr, 4, HH - 0.7, 2, x + a * (W / 2 - 2.4), y + 0.35, z, 0.4); S(fr, W - 0.7, 4, 2, x, a < 0 ? y + 0.35 : y + HH - 4.35, z, 0.4); }); if (o.racsos) { S(fr, 1.6, HH - 4, 1.6, x, y + 2, z, 0.3); for (let k = 1; k < 4; k++) S(fr, W - 5, 1.6, 1.6, x, y + HH * k / 4, z, 0.3); } const n = Math.max(1, Math.round(HH / 34)); for (let k = 1; k < n; k++) S(body(), W - 3, 1.6, d - 5, x, y + HH * k / n, -1.4, 0.3); pull(x + hinge * (W / 2 - 2.4), y + HH / 2 + 5, true, 10); }
      y += HH; }); x0 += W; });
  if (basin) { const cer = M('lacquer', '#fbfbf9'), y = y0 + H; cer.roughness = 0.12; const bw = o.tal ? Math.min(w * 0.56, 50) : w + 0.6, bd = o.tal ? d * 0.72 : d + 0.4; [-1, 1].forEach(a => { S(cer, bw, 7, 3, 0, y, a * (bd / 2 - 1.5), 1.2); S(cer, 3, 7, bd, a * (bw / 2 - 1.5), y, 0, 1.2); }); S(cer, bw - 2, 2.4, bd - 2, 0, y, 0, 0.5); if (!o.tal) S(cer, bw - 2, 6.6, 9, 0, y, -bd / 2 + 6, 1);
    const st = M('metal', '#c3c7ca'), zf = o.tal ? -bd / 2 - 1 : -bd / 2 + 6; tube(own, g, st, 1.2, [[0, y + 2, zf], [0, y + 19, zf], [0, y + 21, zf + 5], [0, y + 18, zf + 12]]); }
  if (o.kozep) { const W = iw * cols[1].w / sw; S(body(), W, 2.4, d, 0, y0 + H * 0.56, 0, 0.4); }
}
function cabinet(F) {
  const { S, M, body, panel, g, own, o, w, d, h, kind, color, testfa } = F, t = o.t || 2.2, knob = F.black(), light = F.lum > 0.72, front = HEX.test(o.front || '') ? panel(o.front, o.frontfa) : body(light ? 0.05 : 0.06);
  const glass = () => { const m = new THREE.MeshPhysicalMaterial({ color: '#d6e6ea', roughness: 0.05, transparent: true, opacity: 0.28 }); own.push(m); return m; }, mirror = () => { const m = new THREE.MeshStandardMaterial({ color: '#dfe7ea', roughness: 0.05, metalness: 0.95 }); own.push(m); return m; };
  if (kind === 'fridge') { const m = M('lacquer', color); m.roughness = 0.35; const c = h * 0.36; S(m, w, h - 3, d - 4, 0, 3, -2, 1); S(F.black(), w - 4, 3, d - 8, 0, 0, -2, 0.3); S(M('lacquer', color, 0.05), w - 0.4, c - 4, 4, 0, 3.4, d / 2 - 2.4, 1.6); S(M('lacquer', color, 0.05), w - 0.4, h - c - 1, 4, 0, c + 0.4, d / 2 - 2.4, 1.6); const st = M('metal', '#b9bcc0'); S(st, 1.8, 26, 3, -w / 2 + 5, c + 6, d / 2 + 0.6, 0.8); S(st, 1.8, 20, 3, -w / 2 + 5, c - 27, d / 2 + 0.6, 0.8); return; }
  if (o.tipus === 'fuggo') { const m = body(), t = 3, H = h - 3; [-1, 1].forEach(a => S(m, t, H, d, a * (w / 2 - t / 2), 3, 0, 0.4)); S(m, w, t, d, 0, h - t, 0, 0.4); S(m, w - 1, t, d, 0, 3, 0, 0.4); S(body(-0.2), w - 6, 3, d - 6, 0, 0, 0, 0.3); S(panel(o.front, false), w * 0.52, H * 0.42, d - 2, -w * 0.12, h - t - H * 0.42, 0.6, 0.5); return; }
  if (o.tipus === 'fonottasztal') { const m = body(), R = Math.min(w, d) / 2; for (let i = 0; i < 4; i++) { const a = i / 4 * 6.2832 + 0.78; rod(own, g, m, 1.5, 1.5, h - 2, Math.cos(a) * (R - 5), 0, Math.sin(a) * (R - 5)); } prism(own, g, M('fabric', color), ellipse(R - 1, R - 1), 7, h - 8, 1.6); prism(own, g, M('fabric', color, -0.08), ellipse(R - 6, R - 6), 13, h * 0.2, 1.6); return; }
  if (o.tipus === 'faag') { const m = body(), n = o.dupla ? 7 : 4, H = (h - 8) / n; S(m, w * 0.6, 3, d, 0, 0, 0, 0.5); for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, y = 4 + H * i, L = w * 0.62; [0, 1].forEach(k => { const q = S(m, L, 2, d - 1, 0, 0, 0, 0.4); q.position.set(k ? -s * w * 0.12 : s * w * 0.12, y + H * 0.52 + k * 1.5, 0); q.rotation.z = (k ? -1 : 1) * s * 0.72; }); books(F, s * w * 0.16, y + H * 0.42, 4, H * 0.55, s * 0.72); } return; }
  if (o.tipus === 'kigyo') { const n = 5, H = h / n, W = w * 0.72, wh = M('lacquer', '#efece6'); for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, x = s * (w - W) / 2, y = H * i; S(body(), W, 2.2, d, x, y, 0, 0.4); S(body(), W, 2.2, d, x, y + H - 2.2, 0, 0.4); S(body(-0.05), 2.2, H, d, x + s * (W / 2 - 1.1), y, 0, 0.4); S(wh, 2.2, H, d, x - s * (W / 2 - 14), y, 0, 0.4); books(F, x + s * 6, y + 2.4, 4, H - 6); } return; }
  if (o.tipus === 'eltolt') { const m = body(), n = 5, t = 2.4; [-1, 1].forEach(a => S(m, t, h, d, a * (w / 2 - t / 2), 0, 0, 0.4)); for (let i = 0; i <= n; i++) S(m, w - 1, t, d, 0, (h - t) * i / n, 0, 0.4); for (let i = 0; i < n; i++) [0.34, 0.68].forEach(k => S(body(-0.04), t, h / n, d - 1, -w / 2 + w * (k + (i % 2 ? 0.06 : -0.06)), (h - t) * i / n, 0, 0.3)); return; }
  if (o.tipus === 'letrapad') { const fr = panel(o.labszin, false); [-1, 1].forEach(a => { [-1, 1].forEach(b => strut(own, g, fr, 2, 2, [a * (w / 2 - 6), 0, b * (d / 2 - 2)], [a * (w / 2 - 6), h - 3, b * (d / 2 - 9)], 4)); }); [[0.2, 0], [0.55, 4], [1, 2]].forEach(([k, q]) => S(body(), w - q, 3, d - 8 + (k < 0.5 ? 5 : 0), 0, h * k - 3, 0, 0.7)); return; }
  if (o.tipus === 'hordo') { prism(own, g, M('fabric', color), ellipse(w / 2 - 2, d / 2 - 2), h - 5, 1, 1.4); prism(own, g, M('fabric', color, 0.1), ellipse(w / 2 - 0.8, d / 2 - 0.8), 4, h - 4, 0.8); const e = M('fabric', color, -0.25); for (let i = 1; i < 6; i++) { const geo = new THREE.TorusGeometry(1, 0.012, 6, 48); own.push(geo); const m = new THREE.Mesh(geo, e); m.scale.set(w / 2 - 0.3, d / 2 - 0.3, 30); m.rotation.x = Math.PI / 2; m.position.y = i * h / 6.4; g.add(m); } return; }
  if (kind === 'bench' && o.r) { grid(F); return; }
  if (kind === 'bench') { const pol = o.tipus === 'padpolc', m = body(); S(m, w, pol ? 2.6 : 4, d, 0, h - 4, 0, 1); if (pol) { corners.forEach(([a, b]) => S(m, 4, h - 4, 4, a * (w / 2 - 4), 0, b * (d / 2 - 4), 0.7)); [0.2, 0.52].forEach(k => { for (let i = 0; i < 5; i++) strut(own, g, o.polcszin ? m : knob, 0.8, 0.8, [-w / 2 + 4, h * k, -d / 2 + 5 + (d - 10) * i / 4], [w / 2 - 4, h * k, -d / 2 + 5 + (d - 10) * i / 4]); }); } else { [-1, 1].forEach(a => S(m, 3, h - 4, d - 2, a * (w / 2 - 1.5), 0, 0, 0.6)); [0.08, 0.48].forEach(k => S(body(-0.07), w - 6, 2.2, d - 3, 0, h * k, 0, 0.5)); } return; }
  if (o.tipus === 'femkeret') { const m = F.black(), wd = panel(o.masodik || color, true); corners.forEach(([a, b]) => S(m, 2.6, h, 2.6, a * (w / 2 - 1.3), 0, b * (d / 2 - 1.3), 0.3)); S(wd, w, 3, d, 0, h - 3, 0, 0.6); S(m, w - 3, 2, d - 2, 0, 8, 0, 0.3); S(m, w * 0.36, h - 18, d - 4, w * 0.3, 11, 0, 0.5); S(M('metal', '#3a3b3e'), w * 0.35, h - 20, 1.4, w * 0.3, 12, d / 2 - 1, 0.4); S(m, w * 0.6, 1.6, d - 4, -w * 0.18, h * 0.52, 0, 0.3); return; }
  // nyitott rendszerek
  if (o.nyitott && o.nyitott !== 'uveg' && o.nyitott !== 'fiokos') {
    const back = HEX.test(o.hatlap || '') ? panel(o.hatlap, true) : body(-0.12), sh = body();
    if (o.nyitott === 'gardrob') { const n = Math.max(1, Math.round(w / 62)), cw = w / n, met = M('metal', '#c9ccd0'); if (!o.mod) for (let i = 0; i <= n; i++) S(met, 2, h, 2.4, -w / 2 + 1 + (w - 2) * i / n, 0, -d / 2 + 1.4, 0.4);
      
      if (o.mod) { const k = o.mod.length, cw = w / k, H = Math.min(h, 215), fr = HEX.test(o.front || '') ? panel(o.front, false) : body(0.04); for (let i = 0; i <= k; i++) S(met, 2, H, 2.4, -w / 2 + 1 + (w - 2) * i / k, 0, -d / 2 + 1.4, 0.4);
        o.mod.forEach((q, c) => { const x = -w / 2 + cw * (c + 0.5), p = q.polc || 0, f = q.fiok || 0, y1 = 14 + f * 17; for (let i = 0; i < f; i++) { S(fr, cw - 5, 14, d - 6, x, 14 + i * 17, 0, 0.6); } if (f) S(sh, cw - 1, 2, d - 3, x, y1 + 1, 1, 0.5); for (let i = 0; i < p; i++) { const y = f ? H - 8 - i * (H - y1 - 20) / Math.max(2, p) : H - 8 - i * (H - 30) / Math.max(1, p - (q.rud ? 0 : 1)); S(sh, cw - 1, 2, d - 3, x, y, 1, 0.5); }
          if (q.rud) { strut(own, g, met, 1.2, 1.2, [x - cw / 2, H - 16, 1], [x + cw / 2, H - 16, 1]); ['#8d9aa8', '#d9cfc0', '#5f6f63'].forEach((z, j) => S(M('fabric', z), 3.4, 78 - j * 6, d * 0.62, x - cw * 0.2 + j * cw * 0.18, H - 96 + j * 6, 1, 1.6)); } }); return; }
      for (let c = 0; c < n; c++) { const x = -w / 2 + cw * (c + 0.5); S(sh, cw - 1, 2, d - 3, x, h - 12, 1, 0.5); if (c % 2 === 0) { strut(own, g, met, 1.2, 1.2, [x - cw / 2, h - 19, 1], [x + cw / 2, h - 19, 1]); ['#8d9aa8', '#d9cfc0', '#5f6f63', '#b7836b'].forEach((q, k) => S(M('fabric', q), 3.4, 72 - k * 6, d * 0.62, x - cw * 0.26 + k * cw * 0.15, h - 95 + k * 6, 1, 1.6)); S(sh, cw - 1, 2, d - 3, x, h * 0.3, 1, 0.5); S(front, cw - 2, 17, d - 5, x, h * 0.3 - 18, 0, 0.6); } else for (let k = 0; k < 4; k++) S(sh, cw - 1, 2, d - 3, x, h * (0.12 + k * 0.2), 1, 0.5); } return; }
    if (o.nyitott === 'polc') { const m = o.vazszin ? panel(o.vazszin, false) : o.testfa ? body() : F.lum < 0.3 ? F.black() : body(); corners.forEach(([a, b]) => S(m, 2.6, h, 2.6, a * (w / 2 - 1.3), 0, b * (d / 2 - 1.3), 0.4)); const n = o.sor || 3; for (let i = 0; i < n; i++) if (o.lecpolc) { for (let k = 0; k < 5; k++) S(body(k % 2 ? -0.03 : 0.02), w - 3, 1.6, (d - 5) / 5 - 1, 0, 8 + i * (h - 11) / Math.max(1, n - 1), -d / 2 + 3 + (d - 6) * (k + 0.5) / 5, 0.4); } else S(i === n - 1 ? body(0.04) : body(-0.05), w - 2, 1.8, d - 1, 0, n === 1 ? h - 2 : 6 + i * (h - 8) / (n - 1), 0, 0.4); return; }
    const rc = o.racs, frame = o.femvaz || o.fakeret, cols = rc ? rc[0] : w > 100 ? 2 : 1, rows = rc ? rc[1] : o.sor ? o.sor - 1 : Math.max(1, Math.round(h / 37)), tt = rc ? o.t || 4 : t, fm = o.femvaz ? M('metal', color) : sh; if (o.femvaz && light) { fm.metalness = 0; }
    if (frame) { corners.forEach(([a, b]) => S(fm, o.femvaz ? 2.6 : 4, h, o.femvaz ? 2.6 : 3, a * (w / 2 - 2), 0, b * (d / 2 - 1.5), 0.5)); if (!o.femvaz) [0.1, 0.5, 0.9].forEach(k => [-1, 1].forEach(a => S(fm, 1.8, 4, d - 4, a * (w / 2 - 2), h * k, 0, 0.4))); }
    else { for (let c = 0; c <= cols; c++) S(sh, tt, h, d, -w / 2 + tt / 2 + (w - tt) * c / cols, 0, 0, 0.4); S(back, w - 2, h - 2, 0.8, 0, 1, -d / 2 + 0.6, 0.2); }
    if (o.xhat) { const x = w / 2 - 3, z = -d / 2 + 1; strut(own, g, knob, 0.35, 0.35, [-x, h * 0.4, z], [x, h * 0.78, z]); strut(own, g, knob, 0.35, 0.35, [x, h * 0.4, z], [-x, h * 0.78, z]); }
    const y0 = frame ? 10 : h > 60 ? 6 : 0; for (let i = 0; i <= rows; i++) S(sh, w - (frame ? 1 : 2 * tt - 0.4), tt, d - (frame ? 0.5 : 0.6), 0, y0 + (h - y0 - tt) * i / rows, 0, 0.4);
    if (!frame && y0) S(back, w - 2 * tt, y0, 1.6, 0, 0, d / 2 - 3, 0.3);
    if (h > 60 && kind === 'shelf') { const hues = ['#8a5a44', '#d8cdb9', '#3f5468', '#7d8b74', '#c79a5b', '#5b5b60']; let k = 3; for (let i = 0; i < rows; i++) for (let c = 0; c < cols; c++) { k = (k * 7 + 5) % 31; if (k % 3 === 0) continue; const cw = (w - tt * 2) / cols, x0 = -w / 2 + tt + cw * c + 3, y = y0 + (h - y0 - tt) * i / rows + tt, room = (h - y0 - tt) / rows - tt; let x = x0; const n = 3 + k % 4; for (let b = 0; b < n && x < x0 + cw - 12; b++) { const bw = 2.4 + (k * (b + 1)) % 3, bh = Math.min(room - 3, 19 + (k * (b + 2)) % 8); if (bh < 8) break; S(M('lacquer', hues[(k + b) % 6]), bw, bh, Math.min(17, d - 6), x + bw / 2, y, -1, 0.3); x += bw + 0.3; } } }
    return;
  }
  // zárt korpusz: láb, test, fiókok, ajtók
  const tall = h > 110, legs = o.labmag != null ? o.labmag : kind === 'tv' ? (h > 44 ? 12 : 4) : ['sideboard', 'nightstand', 'kcabinet'].includes(kind) && h > 44 ? 12 : kind === 'vanity' ? Math.max(0, h - 62) * 0.5 + 8 : kind === 'shoecab' ? 5 : 6, H = h - legs - (o.kagylo ? 5 : 0), wallish = kind === 'kcabinet' && h < 70;
  const foot = wallish ? 0 : legs; if (foot > 8) corners.forEach(([a, b]) => strut(own, g, HEX.test(o.labszin || '') ? M('metal', o.labszin) : testfa ? body(-0.1) : light && kind !== 'vanity' ? M('wood', '#b78a58') : knob, 1.3, 2, [a * (w / 2 - 5), 0, b * (d / 2 - 5)], [a * (w / 2 - 7), foot + 0.5, b * (d / 2 - 7)])); else if (foot) S(body(-0.25), w - 3, foot, d - 6, 0, 0, -1.5, 0.3);
  const y0 = foot, z = d / 2 - 1.1, hb = wallish ? h : H, inner = body(-0.1), open = o.niche || o.nyitott === 'uveg' || o.nyitottoszlop || o.uvegajto;
  if (open) { [-1, 1].forEach(a => S(body(), t, hb, d - 1.5, a * (w / 2 - t / 2), y0, -0.75, 0.4)); S(body(), w, t, d, 0, y0 + hb - t, 0, 0.5); S(body(), w - 1, t, d - 1.5, 0, y0, -0.75, 0.4); S(inner, w - 2, hb - 1, 0.9, 0, y0, -d / 2 + 0.8, 0.2); } else { S(body(), w, hb - 1.8, d - 2.4, 0, y0, -1.2, 0.5); if (!tall) S(body(0.03), w + 0.6, 1.8, d + 0.2, 0, y0 + hb - 1.8, 0, 0.6); else S(body(), w, 1.8, d - 1, 0, y0 + hb - 1.8, -0.5, 0.5); }
  if (!open) S(body(-0.45), w - 1.4, hb - 3, 0.8, 0, y0 + 0.6, d / 2 - 2.1, 0.2);   // sötét fuga az ajtók és fiókok között
  const y1 = y0 + 0.6, FH = hb - 3, pull = (x, y, ver, len) => S(knob, ver ? 1.1 : len, ver ? len : 1.1, 1.8, x, y, d / 2 + 0.7, 0.5);
  const door = (x, y, W, HH, side, mat) => { S(mat || front, W - 0.7, HH - 0.7, 1.9, x, y + 0.35, z, 0.45); if (mat && mat.transparent) { const f = body(0.02); [-1, 1].forEach(a => { S(f, 3.4, HH - 0.7, 2.1, x + a * (W / 2 - 2), y + 0.35, z, 0.4); S(f, W - 1, 3.4, 2.1, x, a < 0 ? y + 0.35 : y + HH - 3.7, z, 0.4); }); } if (side) pull(x + side * (W / 2 - 4.5), y + HH / 2 - (tall ? 9 : 5), true, tall ? 18 : 10); };
  const drawer = (x, y, W, HH) => { S(front, W - 0.7, HH - 0.7, 1.9, x, y + 0.35, z, 0.45); pull(x, y + HH - Math.min(7, HH * 0.35), false, Math.min(14, W * 0.32)); };
  if (kind === 'tv') { const n = o.ajto || 2, dr = o.fiok || 0;
    if (o.niche) { const cw = w * 0.31; [-1, 1].forEach(a => { S(body(), t, FH, d - 3, a * (w / 2 - cw), y1, -1, 0.3); door(a * (w / 2 - cw / 2), y1, cw, FH, -a); }); S(body(), w - 2 * cw, 1.8, d - 4, 0, y1 + FH * 0.5, -1, 0.4); }
    else { const c = n + (dr ? 1 : 0), cw = w / c; let k = 0; for (let i = 0; i < n; i++) { if (dr && i === Math.floor(n / 2)) { for (let j = 0; j < dr; j++) drawer(-w / 2 + cw * (k + 0.5), y1 + FH * j / dr, cw, FH / dr); k++; } door(-w / 2 + cw * (k + 0.5), y1, cw, FH, o.csalad === 'besta' ? 0 : i < n / 2 ? 1 : -1); k++; } } return; }
  if (kind === 'shoecab') { const r = o.sor || 2, c = w > 75 ? 2 : 1, n = c === 2 && r > 3 ? Math.ceil(r / 2) : r; for (let j = 0; j < n; j++) for (let i = 0; i < c; i++) { S(front, w / c - 0.8, FH / n - 0.8, 2, -w / 2 + w / c * (i + 0.5), y1 + FH * j / n + 0.4, z, 0.6); pull(-w / 2 + w / c * (i + 0.5), y1 + FH * (j + 1) / n - 5, false, 9); } return; }
  if (kind === 'nightstand') { const f = o.fiok || 1; if (o.ajto) { const q = FH * 0.34; door(0, y1, w, FH - q, 1); drawer(0, y1 + FH - q, w, q); } else for (let i = 0; i < f; i++) drawer(0, y1 + FH * i / f, w, FH / f); return; }
  if (kind === 'vanity') { const c = w > 90 ? 2 : 1; if (o.ajto && !o.fiok) for (let i = 0; i < o.ajto; i++) door(-w / 2 + w / o.ajto * (i + 0.5), y1, w / o.ajto, FH, i % 2 ? -1 : 1); else for (let j = 0; j < 2; j++) for (let i = 0; i < c; i++) drawer(-w / 2 + w / c * (i + 0.5), y1 + FH * j / 2, w / c, FH / 2);
    const cer = M('lacquer', '#fbfbf9'); cer.roughness = 0.12; S(cer, w + 1, 5, d + 0.5, 0, y0 + hb, 0, 1.6); prism(own, g, M('lacquer', '#d9dcdc'), ellipse(Math.min(w * 0.36, 24), d * 0.3), 0.8, y0 + hb + 4.6, 0.2); const st = M('metal', '#c3c7ca'); tube(own, g, st, 1.2, [[0, y0 + hb + 4, -d / 2 + 6], [0, y0 + hb + 17, -d / 2 + 6], [0, y0 + hb + 19, -d / 2 + 11], [0, y0 + hb + 16, -d / 2 + 17]]); return; }
  if (o.nyitott === 'fiokos' || o.nyitott === 'uveg' || o.uvegajto) { const low = o.nyitott === 'fiokos' ? FH * 0.34 : 0, up = FH - low, r = Math.max(2, Math.round(up / 36)); if (low) { for (let i = 0; i < 2; i++) drawer(0, y1 + low * i / 2, w, low / 2); }
    for (let i = low ? 1 : 1; i < r; i++) S(body(), w - 2 * t, 1.8, d - 4, 0, y1 + low + up * i / r, -1, 0.3); if (!o.uvegajto) { S(inner, w - 2 * t, up, 1, 0, y1 + low, z - 1.4, 0.2); return; } const n = w > 55 ? 2 : 1; for (let i = 0; i < n; i++) door(-w / 2 + w / n * (i + 0.5), y1 + low, w / n, up, i % 2 ? -1 : 1, glass()); return; }
  const dr = o.fiok && kind === 'wardrobe' ? Math.min(44, FH * 0.22) : 0, n = o.ajto || Math.max(1, Math.round(w / (tall ? 48 : 45))), side = o.nyitottoszlop ? w * 0.2 : 0, W = w - side;
  if (dr) { const c = Math.max(2, Math.round(w / 95)); for (let j = 0; j < 2; j++) for (let i = 0; i < c; i++) drawer(-w / 2 + w / c * (i + 0.5), y1 + dr * j / 2, w / c, dr / 2); }
  if (side) { S(body(), t, FH - dr, d - 3, w / 2 - side, y1 + dr, -1, 0.3); for (let i = 1; i < 5; i++) S(body(), side - t, 1.8, d - 4, w / 2 - side / 2, y1 + dr + (FH - dr) * i / 5, -1, 0.3); }
  if (kind === 'sideboard') { const q = FH * 0.27, c = w > 125 ? 3 : 2; for (let i = 0; i < c; i++) { drawer(-w / 2 + w / c * (i + 0.5), y1 + FH - q, w / c, q); door(-w / 2 + w / c * (i + 0.5), y1, w / c, FH - q, i % 2 ? -1 : 1); } return; }
  for (let i = 0; i < n; i++) { const cw = W / n, x = -w / 2 + cw * (i + 0.5), mat = o.tukor && (n < 3 || i === Math.floor(n / 2)) ? mirror() : o.halo ? M('metal', color, 0.12) : null;
    if (o.tolo) { S(mat || front, cw + 1.5, FH - dr - 1, 1.8, x, y1 + dr + 0.4, z + (i % 2 ? 1.2 : -0.9), 0.4); const f = M('metal', '#b9bcc0'); [-1, 1].forEach(a => S(f, 1.6, FH - dr - 1, 2.2, x + a * (cw / 2 - 0.1), y1 + dr + 0.4, z + (i % 2 ? 1.3 : -0.8), 0.3)); } else door(x, y1 + dr, cw, FH - dr, n === 1 ? 1 : i === n - 1 && n % 2 ? -1 : i % 2 ? -1 : 1, mat); }
}
let blobTex = null;
export function blob(own, w, d) {   // puha érintkezési árnyék a bútor alatt
  if (!blobTex) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.filter = 'blur(11px)'; g.fillStyle = '#000'; g.fillRect(24, 24, 80, 80); g.filter = 'none'; blobTex = new THREE.CanvasTexture(c); }
  const geo = new THREE.PlaneGeometry(w * 1.55, d * 1.55), m = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity: 0.42, depthWrite: false, color: '#1c130a' }); own.push(geo, m);
  const p = new THREE.Mesh(geo, m); p.rotation.x = -Math.PI / 2; return p;
}

// ---------- közös WebGL-környezet ----------
let shared = null;   // egyetlen WebGL-környezet: a képernyő és a letöltött képek is ezt használják
export function gl() {
  if (shared) return shared;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.setPixelRatio(1); r.setClearColor(0, 0);
  const pm = new THREE.PMREMGenerator(r), env = pm.fromScene(new RoomEnvironment(r), 0.04).texture; pm.dispose();
  return shared = { r, env };
}
