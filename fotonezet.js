// DREAMR — V2: a terv bútorai a saját fotón, a böngészőben. Nincs szerver, nincs költség, a fotó nem hagyja el a gépet.
// 1. Fotó (vagy mintafotó) → 2. a szemközti fal négy sarka → 3. a bútorok valódi méretben a padlón, húzhatók; kép letöltése.
// A kamera számolása: foto-kamera.js. A bútorok helye, mérete, ára az app.js tervéből jön (window.DRFoto.mount → api.scene()).
// Ami itt látszik, méretarányos vázlat a termék méretével és színével — nem a termék fotója. Ezt a felület és a letöltött kép is kiírja.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { calibrate, project, toFloor, viewMatrix, fovY, wallFrame, bestWall, frontOf } from './foto-kamera.js?v=dreamr-v28';

const TXT = {
  hu: {
    cornersH: 'Jelöld meg a szemközti fal négy sarkát', cornersP: 'Húzd a pöttyöket oda, ahol a fal a padlóval, a mennyezettel és a két oldalfallal találkozik. A rács mutatja a padlót: ha ráfekszik, jó.',
    corner: { tl: 'Bal felső sarok', tr: 'Jobb felső sarok', bl: 'Bal alsó sarok', br: 'Jobb alsó sarok' },
    size: (w, h) => `A fal a terved szerint ${w} × ${h} cm. Ha nem ennyi, a Tervezőben írd át a méretet.`,
    depth: 'Mélység', depthHint: 'Ha a rács oldala nem fut együtt az oldalfalakkal, ezzel igazítsd.', auto: 'Automatikus',
    wall: 'Melyik fal van szemben?', walls: { top: 'ablakos fal az alaprajzon (felső)', bottom: 'alsó fal az alaprajzon', left: 'bal fal az alaprajzon', right: 'jobb fal az alaprajzon' },
    ok: 'Rendben, mutasd a bútorokat', bad: 'Ebből a négy pontból nem jön ki egy fal. Nézd meg, hogy mindegyik a saját sarkában van-e.',
    height: p => `A megjelölt fal ${Math.abs(p)}%-kal ${p > 0 ? 'magasabb' : 'alacsonyabb'}, mint a megadott belmagasság. Ellenőrizd a méretet vagy a felső sarkokat.`,
    newPhoto: 'Új fotó', edit: 'Sarkok igazítása', orig: 'Eredeti (nyomva tartva)', dl: 'Kép letöltése', three: 'Három keret egy képen', busy: 'Készül a kép…',
    drag: 'Húzd a bútorokat a padlón. A szabályok ugyanazok, mint az alaprajzon.', hidden: n => `Nincs a képen: ${n}. A listában és az összegben benne van.`,
    note: 'Méretarányos vázlat: a méret és a szín a termékhez igazodik, a forma nem.', local: 'A fotód a gépeden marad, nem töltjük fel.',
    stamp: 'Méretarányos látványterv', title: 'Mennyiből lakható?', foot: 'Valódi bolti termékek · bútor és festék', seen: n => `${n} látszik`, ship: 'szállítással', noShip: 'a szállítás egy része nincs benne', prices: 'Árak', noGl: 'Ez a böngésző nem tud 3D-t rajzolni, ezért a fotós nézet itt nem működik.',
    photoErr: 'Ezt a fotót nem sikerült megnyitni. Próbálj egy JPG vagy PNG képet.', saveErr: 'A képet nem sikerült elkészíteni. Próbáld újra.', stage: 'A szobád fotója a bútorokkal', none: 'nem rakható össze', keys: 'Nyilakkal is mozgatható'
  },
  en: {
    cornersH: 'Mark the four corners of the facing wall', cornersP: 'Drag the dots to where the wall meets the floor, the ceiling and the two side walls. The grid shows the floor: if it lies flat, you are done.',
    corner: { tl: 'Top left corner', tr: 'Top right corner', bl: 'Bottom left corner', br: 'Bottom right corner' },
    size: (w, h) => `In your plan this wall is ${w} × ${h} cm. If that is wrong, change the size in the Planner.`,
    depth: 'Depth', depthHint: 'If the sides of the grid do not run along the side walls, adjust it here.', auto: 'Automatic',
    wall: 'Which wall are you facing?', walls: { top: 'window wall on the plan (top)', bottom: 'bottom wall on the plan', left: 'left wall on the plan', right: 'right wall on the plan' },
    ok: 'Done, show the furniture', bad: 'These four points do not form a wall. Check that each one sits in its own corner.',
    height: p => `The marked wall is ${Math.abs(p)}% ${p > 0 ? 'taller' : 'lower'} than the ceiling height you entered. Check the size or the top corners.`,
    newPhoto: 'New photo', edit: 'Adjust corners', orig: 'Original (hold)', dl: 'Download image', three: 'Three budgets in one image', busy: 'Creating the image…',
    drag: 'Drag the furniture on the floor. The rules are the same as on the floor plan.', hidden: n => `Not in the photo: ${n}. Still in the list and in the total.`,
    note: 'To-scale sketch: size and colour follow the product, the shape does not.', local: 'Your photo stays on your device. We do not upload it.',
    stamp: 'To-scale visualization', title: 'What does it cost to live here?', foot: 'Real store products · furniture and paint', seen: n => `${n} visible`, ship: 'delivery included', noShip: 'part of the delivery is not included', prices: 'Prices', noGl: 'This browser cannot draw 3D, so the photo view does not work here.',
    photoErr: 'This photo could not be opened. Try a JPG or PNG image.', saveErr: 'The image could not be created. Please try again.', stage: 'Photo of your room with the furniture', none: 'not possible', keys: 'Arrow keys work too'
  }
};
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MAX = 1920;

// ---------- anyagok ----------
const texCache = {};
function texture(kind) {   // apró, ismétlődő felületi minta: szövet vagy faerezet (szürke, a termék színe szorozza)
  if (texCache[kind]) return texCache[kind];
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), id = g.createImageData(256, 256);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const wave = Array.from({ length: 6 }, () => [rnd() * 6.28, 1 + Math.floor(rnd() * 3)]);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    let v;
    if (kind === 'wood') { const u = x / 256 * 6.2832, d = wave.reduce((a, [p, k]) => a + Math.sin(u * k + p) * 0.22, 0); v = 228 + 6 * Math.sin((y + d) / 256 * 6.2832 * 7) + 7 * Math.sin((y + d * 2) / 256 * 6.2832 * 23) + 5 * Math.sin((y + d) / 256 * 6.2832 * 61) + rnd() * 9; }
    else v = 218 + ((x >> 1) % 2 ^ (y >> 1) % 2 ? 14 : -10) + rnd() * 26;
    const i = (y * 256 + x) * 4; id.data[i] = id.data[i + 1] = id.data[i + 2] = Math.max(0, Math.min(255, v)); id.data[i + 3] = 255;
  }
  g.putImageData(id, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return texCache[kind] = t;
}
const mix = (hex, k) => { const c = new THREE.Color(hex); return k >= 0 ? c.lerp(new THREE.Color('#ffffff'), k) : c.lerp(new THREE.Color('#14100c'), -k); };
function material(own, type, color, shade = 0) {
  const m = new THREE.MeshStandardMaterial({ color: mix(color, shade), roughness: type === 'metal' ? 0.35 : type === 'wood' ? 0.55 : type === 'lacquer' ? 0.42 : 0.95, metalness: type === 'metal' ? 0.7 : 0 });
  if (type === 'fabric' || type === 'wood') m.map = texture(type === 'fabric' ? 'fabric' : 'wood');
  own.push(m); return m;
}
// Doboz a megadott mérettel; a minta léptéke centiméterhez igazodik, hogy ne nyúljon meg
function slab(own, g, mat, w, h, d, x, y, z, r = 0.8) {
  const rr = Math.min(r, w / 2.01, h / 2.01, d / 2.01), geo = new RoundedBoxGeometry(w, h, d, rr > 2 ? 4 : 2, rr);
  if (mat.map) { const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv, k = mat.map === texCache.wood ? 1 / 70 : 1 / 26;
    for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)), X = p.getX(i) + x, Y = p.getY(i), Z = p.getZ(i);
      if (ay >= ax && ay >= az) uv.setXY(i, X * k, Z * k); else if (ax >= az) uv.setXY(i, Z * k, Y * k); else uv.setXY(i, X * k, Y * k); } }
  own.push(geo); const m = new THREE.Mesh(geo, mat); m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; g.add(m); return m;
}
function rod(own, g, mat, r1, r2, h, x, y, z, open = false) {
  const geo = new THREE.CylinderGeometry(r1, r2, h, 28, 1, open); own.push(geo); const m = new THREE.Mesh(geo, mat); m.position.set(x, y + h / 2, z); m.castShadow = true; m.receiveShadow = !open; g.add(m); return m;
}

// ---------- bútorok ----------
// Helyi tengelyek: x a szélesség, z a mélység, a bútor eleje +z felé néz, y=0 a padló. Méret: a termék valódi mérete (cm).
function build(kind, w, d, h, color, own) {
  const g = new THREE.Group(), fab = s => material(own, 'fabric', color, s), light = new THREE.Color(color).getHSL({}).l > 0.72;
  const woodish = light ? 'lacquer' : 'wood', body = s => material(own, woodish, color, s), dark = () => material(own, 'metal', '#2a2a2c');
  const S = (m, W, H, D, x, y, z, r) => slab(own, g, m, W, H, D, x, y, z, r);
  const legs = (H, m, s = 4, inset = 3) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => S(m, s, H, s, a * (w / 2 - s / 2 - inset), 0, b * (d / 2 - s / 2 - inset), 0.6));
  if (kind === 'rug') { S(fab(0), w, 1.2, d, 0, 0, 0, 0.5); S(fab(0.16), w - 24, 0.3, d - 24, 0, 1.1, 0, 0.1); return g; }
  if (kind === 'sofa' || kind === 'chair') {
    const arm = Math.max(9, Math.min(20, w * (kind === 'sofa' ? 0.085 : 0.14))), back = Math.max(14, d * 0.2), leg = Math.min(12, h * 0.14), seat = h * 0.52, n = kind === 'sofa' ? (w > 190 ? 3 : w > 130 ? 2 : 1) : 1;
    const base = fab(-0.08), cu = fab(0.05); S(base, w - 2, seat * 0.5, d - 4, 0, leg, 0, 3);
    S(base, w, h - leg - 6, back, 0, leg, -d / 2 + back / 2, 5);
    [-1, 1].forEach(a => S(base, arm, h * 0.74 - leg, d - 3, a * (w / 2 - arm / 2), leg, 0, 5));
    const iw = (w - 2 * arm) / n;
    for (let i = 0; i < n; i++) { const x = -w / 2 + arm + iw * (i + 0.5); S(cu, iw - 1.2, seat * 0.5, d - back - 2, x, leg + seat * 0.42, back / 2, 5);
      const b = S(cu, iw - 2, h * 0.46, 16, x, seat * 0.86 + leg * 0.4, -d / 2 + back + 6, 7); b.rotation.x = -0.14; }
    const lm = material(own, 'wood', '#6b4a2e'); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => rod(own, g, lm, 2.2, 1.5, leg + 1, a * (w / 2 - 9), 0, b * (d / 2 - 9)));
    return g;
  }
  if (kind === 'bed' || kind === 'kbed') {
    const matH = Math.min(24, h * 0.5), fr = Math.max(12, h - matH), sheet = material(own, 'fabric', '#f1eee8'), hb = Math.max(h + 45, 95);
    S(body(0), w, fr, d, 0, 5, 0, 1.5); S(body(-0.05), w, hb, 6, 0, 0, -d / 2 + 3, 2); S(sheet, w - 6, matH, d - 12, 0, fr + 2, 2, 6);
    S(fab(light ? -0.12 : 0.2), w + 1, 7, d * 0.62, 0, fr + matH - 1.5, d * 0.18, 3); S(sheet, w - 2, 7.6, 24, 0, fr + matH - 1.4, -d * 0.12, 3);
    const n = w > 120 ? 2 : 1, pw = Math.min(70, w / n - 10); for (let i = 0; i < n; i++) { const p = S(sheet, pw, 14, 42, n === 1 ? 0 : (i ? 1 : -1) * w / 4, fr + matH, -d / 2 + 34, 6.5); p.rotation.x = -0.28; }
    return g;
  }
  if (['coffee', 'dtable', 'desk', 'kdesk'].includes(kind)) {
    const top = body(0), t = kind === 'coffee' ? 3.5 : 3, lm = light ? body(-0.04) : body(-0.12); S(top, w, t, d, 0, h - t, 0, 1);
    S(lm, w - 14, kind === 'coffee' ? 4 : 7, 2, 0, h - t - (kind === 'coffee' ? 4 : 7), -d / 2 + 6, 0.4); legs(h - t, lm, kind === 'coffee' ? 4.5 : 5.5, 2);
    if (kind === 'coffee' && h > 34) S(lm, w - 10, 2, d - 10, 0, h * 0.28, 0, 0.5);
    return g;
  }
  if (kind === 'dchair' || kind === 'barstool' || kind === 'ochair') {
    const sh = kind === 'barstool' ? Math.min(h, 75) - 5 : Math.min(46, h * 0.52), sm = kind === 'ochair' ? fab(0) : body(0);
    if (kind === 'ochair') { const m = dark(); rod(own, g, m, 2.4, 2.4, sh - 6, 0, 6, 0); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, r = Math.min(w, d) * 0.42, s = slab(own, g, m, r, 3, 4, Math.cos(a) * r / 2, 4, Math.sin(a) * r / 2, 1); s.rotation.y = -a; const c = rod(own, g, m, 2.6, 2.6, 4.5, Math.cos(a) * r, 0, Math.sin(a) * r); c.castShadow = true; }
      S(sm, w * 0.78, 8, d * 0.74, 0, sh, 2, 3.5); const b = S(sm, w * 0.72, h - sh - 14, 6, 0, sh + 12, -d * 0.34, 3); b.rotation.x = -0.1; return g; }
    S(sm, w, 4, d - 4, 0, sh, 2, 1.8); legs(sh, body(-0.12), 3.6, 1.5);
    if (kind === 'dchair') { [-1, 1].forEach(a => S(body(-0.12), 3.4, h - sh, 3.4, a * (w / 2 - 3.4), sh, -d / 2 + 3, 1)); S(sm, w - 5, Math.max(12, (h - sh) * 0.42), 2.6, 0, h - Math.max(12, (h - sh) * 0.42), -d / 2 + 3, 1.2); }
    return g;
  }
  if (kind === 'lamp') {
    const m = dark(), sr = Math.min(w, d) / 2, sh = Math.min(34, h * 0.2), shade = new THREE.MeshStandardMaterial({ color: '#f6ead2', emissive: '#ffdca0', emissiveIntensity: 0.3, side: THREE.DoubleSide, roughness: 0.9 }); own.push(shade);
    rod(own, g, m, sr * 0.72, sr * 0.76, 2, 0, 0, 0); rod(own, g, m, 1, 1, h - sh * 0.5, 0, 1, 0); rod(own, g, shade, sr * 0.74, sr, sh, 0, h - sh, 0, true); return g;
  }
  if (kind === 'island') { S(body(-0.04), w - 6, h - 4, d - 8, 0, 0, 0, 0.8); S(material(own, 'wood', '#a57c50'), w, 4, d, 0, h - 4, 0, 1); return g; }
  // polcos és ajtós szekrények
  const open = ['shelf', 'shelving', 'wardsys'].includes(kind), m = body(0), t = 2.2, foot = ['tv', 'sideboard', 'nightstand', 'bench'].includes(kind) ? Math.min(12, h * 0.2) : 4, H = h - foot;
  if (foot > 5) legs(foot, light ? material(own, 'wood', '#a57c50') : dark(), 3.2, 4); else S(body(-0.2), w - 4, foot, d - 5, 0, 0, -1.5, 0.3);
  if (kind === 'bench') { S(m, w, 5, d, 0, h - 5, 0, 1.5); S(body(-0.08), w - 8, 3, d - 8, 0, foot, 0, 0.6); [-1, 1].forEach(a => S(m, 4, H - 5, d - 2, a * (w / 2 - 2), foot, 0, 0.6)); return g; }
  if (open) {
    [-1, 1].forEach(a => S(m, t, H, d, a * (w / 2 - t / 2), foot, 0, 0.4)); S(body(-0.12), w - 2, H, 1, 0, foot, -d / 2 + 0.6, 0.2);
    const n = Math.max(2, Math.round(H / 36)); for (let i = 0; i <= n; i++) S(m, w - 2 * t, t, d - 1, 0, foot + i * (H - t) / n, 0, 0.3); return g;
  }
  S(m, w, H, d - 2, 0, foot, -1, 0.8);
  const rows = kind === 'nightstand' ? 2 : kind === 'shoecab' ? 3 : ['tv', 'sideboard', 'vanity', 'kcabinet'].includes(kind) && H > 62 ? 2 : 1, cols = kind === 'nightstand' ? 1 : Math.max(1, Math.round(w / (h > 120 ? 50 : 45))), fw = w / cols, fh = H / rows, front = body(light ? 0.04 : 0.07), knob = dark();
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const x = -w / 2 + fw * (c + 0.5), y = foot + r * fh; S(front, fw - 0.8, fh - 0.8, 1.8, x, y + 0.4, d / 2 - 1, 0.4);
    if (H > 110) S(knob, 1.1, 16, 1.6, x + (c % 2 ? -1 : 1) * (fw / 2 - 5), y + fh / 2 - 8, d / 2 + 0.4, 0.4); else S(knob, Math.min(12, fw * 0.3), 1.1, 1.6, x, y + fh - 6, d / 2 + 0.4, 0.4); }
  return g;
}
let blobTex = null;
function blob(own, w, d) {   // puha érintkezési árnyék a bútor alatt
  if (!blobTex) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.filter = 'blur(11px)'; g.fillStyle = '#000'; g.fillRect(24, 24, 80, 80); g.filter = 'none'; blobTex = new THREE.CanvasTexture(c); }
  const geo = new THREE.PlaneGeometry(w * 1.55, d * 1.55), m = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity: 0.42, depthWrite: false, color: '#1c130a' }); own.push(geo, m);
  const p = new THREE.Mesh(geo, m); p.rotation.x = -Math.PI / 2; return p;
}

// ---------- jelenet ----------
let shared = null;   // egyetlen WebGL-környezet: a képernyő és a letöltött képek is ezt használják
function gl() {
  if (shared) return shared;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.setPixelRatio(1); r.setClearColor(0, 0);
  const pm = new THREE.PMREMGenerator(r), env = pm.fromScene(new RoomEnvironment(r), 0.04).texture; pm.dispose();
  return shared = { r, env };
}
const FRONT_WALL = { down: 'top', up: 'bottom', right: 'left', left: 'right' }, OPPOSITE = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };   // melyik falnak háttal áll
const YAW = { down: 0, up: Math.PI, right: Math.PI / 2, left: -Math.PI / 2 };   // az eleje iránya az alaprajzon (y lefelé = +z)
const WALL_YAW = { top: 0, bottom: Math.PI, left: -Math.PI / 2, right: Math.PI / 2 };   // az alaprajz elfordítása, hogy az adott fal legyen szemben
// data: { room, items, tv }; cam: calibrate(); vissza: { canvas-ra rajzolt kép, roots, hidden }
function buildScene(data, cam, wall, exposure) {
  const { env } = gl(), own = [], scene = new THREE.Scene(), fr = wallFrame(wall, data.room), roots = [], hidden = new Set(); scene.environment = env;
  const size = Math.max(fr.width, fr.depth), sun = new THREE.DirectionalLight('#fff3e0', 1.5 * exposure); sun.position.set(fr.width * 0.15, cam.wallH * 1.5, -20); sun.target.position.set(fr.width * 0.55, 0, fr.depth * 0.6);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: size * 5 }); sun.shadow.radius = 7; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.6;
  const fill = new THREE.HemisphereLight('#ffffff', '#b89b78', 0.85 * exposure); scene.add(sun, sun.target, fill);
  const fg = new THREE.PlaneGeometry(size * 4, size * 4), fm = new THREE.ShadowMaterial({ opacity: 0.26, color: '#24170a' }), floor = new THREE.Mesh(fg, fm); own.push(fg, fm); floor.rotation.x = -Math.PI / 2; floor.position.set(fr.width / 2, 0.05, fr.depth / 2); floor.receiveShadow = true; scene.add(floor);
  data.items.forEach(p => {
    const [X, Z] = fr.to(p.cx, p.cy), front = frontOf(p, data.items, data.room), side = front === 'left' || front === 'right';
    // a kamera előtt legyen a bútor legközelebbi pontja is, különben belelógna a lencsébe
    const R = Math.hypot(p.w, p.d) / 2, depth = -(cam.R[6] * X + cam.R[7] * 40 + cam.R[8] * Z + cam.t[2]), px = project(cam, [X, Math.min(p.h || 40, 80) / 2, Z]);
    if (depth - R < 25 || !px || px[0] < -0.03 * cam.w || px[0] > 1.03 * cam.w || px[1] > 1.08 * cam.h || px[1] < 0) { hidden.add(p.productId); return; }
    // a kép alján, háttal álló bútor (pl. TV-állvány a kanapéval szemben) eltakarná a szobát: kimarad a képből, és a felület kiírja
    if (!p.rug && !['dchair', 'ochair', 'barstool'].includes(p.kind) && FRONT_WALL[front] === OPPOSITE[wall] && Z > fr.depth * 0.6) { hidden.add(p.productId); return; }
    const g = build(p.kind, side ? p.d : p.w, side ? p.w : p.d, Math.max(2, p.h || 60), /^#[0-9a-f]{6}$/i.test(p.color || '') ? p.color : '#9a9993', own);
    const root = new THREE.Group(); root.add(g);
    if (p.instanceId === (data.tv && data.tv.instanceId) || (data.tv && data.tv.mode === 'stand' && p.productId === 'tv')) { const tm = new THREE.MeshStandardMaterial({ color: '#0c0d10', roughness: 0.18, metalness: 0.3 }); own.push(tm); slab(own, g, tm, data.tv.w, data.tv.h, 4, 0, p.h + 4, 0, 1); slab(own, g, tm, 24, 4, 16, 0, p.h, 0, 1); }
    // az alaprajz y tengelye itt +z; az oldalra néző bútor és a kiválasztott fal együtt adja az elfordulást
    g.rotation.y = YAW[front] + WALL_YAW[wall];
    root.position.set(X, p.rug ? 0.1 : p.wall ? 140 : 0, Z);
    if (!p.rug && !p.wall) { const b = blob(own, side ? p.d : p.w, side ? p.w : p.d); const hold = new THREE.Group(); hold.rotation.y = g.rotation.y; b.position.y = 1.7; hold.add(b); root.add(hold); }
    root.userData.item = p; roots.push(root); scene.add(root);
  });
  if (data.tv && data.tv.mode === 'wall') { const [X, Z] = fr.to(data.tv.cx, data.tv.cy), tm = new THREE.MeshStandardMaterial({ color: '#0c0d10', roughness: 0.18, metalness: 0.3 }); own.push(tm); if (project(cam, [X, data.tv.bottom, Z])) { const g = new THREE.Group(); slab(own, g, tm, data.tv.w, data.tv.h, 4, 0, 0, 0, 1); g.position.set(X, data.tv.bottom, Z); g.rotation.y = WALL_YAW[wall]; scene.add(g); } }
  own.forEach(m => { if (m.isMeshStandardMaterial) m.envMapIntensity = 0.38 * exposure; });   // a környezeti fény csak finoman tölt, hogy a fehér bútor ne égjen ki
  const camera = new THREE.PerspectiveCamera(fovY(cam), cam.w / cam.h, 8, 6000); camera.matrixAutoUpdate = false; camera.matrixWorldInverse.fromArray(viewMatrix(cam)); camera.matrix.copy(camera.matrixWorldInverse).invert(); camera.matrixWorld.copy(camera.matrix); camera.matrix.decompose(camera.position, camera.quaternion, camera.scale);
  return { scene, camera, roots, hidden: [...hidden, ...(data.extras || [])], frame: fr, dispose() { own.forEach(o => o.dispose()); sun.shadow.map?.dispose(); } };
}
function paint(photo, S, W, H, out) {
  const { r } = gl(); r.setSize(W, H, false); r.render(S.scene, S.camera);
  const c = out || document.createElement('canvas'); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const g = c.getContext('2d'); g.drawImage(photo, 0, 0, W, H); g.drawImage(r.domElement, 0, 0, W, H); return c;
}
// A bútorok fényessége igazodjon a fotóhoz (sötét szobában ne világítsanak)
function photoExposure(c) {
  const s = document.createElement('canvas'); s.width = 48; s.height = 36; const g = s.getContext('2d'); g.drawImage(c, 0, 0, 48, 36); const d = g.getImageData(0, 0, 48, 36).data; let a = 0;
  for (let i = 0; i < d.length; i += 4) a += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255; a /= d.length / 4;
  return Math.max(0.5, Math.min(1.15, 0.45 + a));
}

// ---------- felület ----------
let S = null;   // { host, api, photo:{canvas,w,h}, corners, depth, wall, step, cam, view }
const T = () => TXT[S.api.lang()] || TXT.hu;
const data = () => S.api.scene();
function solveCam() {
  const d = data(), fr = wallFrame(S.wall, d.room), px = k => [S.corners[k][0] * S.photo.w, S.corners[k][1] * S.photo.h];
  const c = calibrate({ corners: { tl: px('tl'), tr: px('tr'), bl: px('bl'), br: px('br') }, wallW: fr.width, wallH: d.room.H, w: S.photo.w, h: S.photo.h, depth: S.depth });
  S.cam = c && c.ok ? c : null; S.key = [S.wall, d.room.W, d.room.D, d.room.H].join(); return S.cam;
}
async function toCanvas(src) {
  const bmp = await createImageBitmap(src, { imageOrientation: 'from-image' }), k = Math.min(1, MAX / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.(); return c;
}
async function open(file, corners) {
  const me = S;
  try {
    if (file.type && !/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type)) throw new Error('type');
    const c = await toCanvas(file); if (S !== me) return false;
    S.photo = { canvas: c, w: c.width, h: c.height }; S.exposure = photoExposure(c); S.depth = null; S.err = '';
    S.wall = bestWall(data().items, data().room); S.corners = corners || { tl: [0.2, 0.12], tr: [0.8, 0.12], bl: [0.2, 0.68], br: [0.8, 0.68] };
    S.step = corners ? 'view' : 'corners'; if (corners && !solveCam()) S.step = 'corners'; draw(); return true;
  } catch (e) { if (S === me) { S.err = T().photoErr; S.api.onError(S.err); } return false; }
}
function clear() { S.view?.dispose(); S.view = null; }
function draw() {
  clear(); const t = T(), ph = S.photo; if (!ph) return;
  const ed = S.step === 'corners', pad = ed ? 'fv-pad' : '';
  S.host.innerHTML = `<div class="fv ${ed ? 'is-corners' : ''}">${ed ? `<div class="fv-head"><h3>${t.cornersH}</h3><p>${t.cornersP}</p></div>` : ''}
    <div class="fv-stage ${pad}" style="--fv-r:${ph.w / ph.h}"><div class="fv-img"><canvas class="fv-cv" role="img" aria-label="${esc(t.stage)}"></canvas>${ed ? `<svg class="fv-grid" aria-hidden="true" viewBox="0 0 ${ph.w} ${ph.h}" preserveAspectRatio="none"></svg>${['tl', 'tr', 'bl', 'br'].map(k => `<button type="button" class="fv-pin" data-c="${k}" aria-label="${t.corner[k]}. ${t.keys}."></button>`).join('')}` : `<button type="button" class="fv-chip fv-orig">${t.orig}</button>`}</div></div>
    <p class="fv-msg" role="status"></p>
    ${ed ? `<div class="fv-row"><label class="fv-f"><span>${t.wall}</span><select class="fv-wall">${Object.entries(t.walls).map(([k, v]) => `<option value="${k}"${k === S.wall ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
      <label class="fv-f"><span>${t.depth} <b class="fv-dv"></b></span><input type="range" class="fv-depth" min="0.5" max="1.7" step="0.02"><small>${t.depthHint}</small></label></div><p class="fv-small fv-size"></p>
      <div class="fv-btns"><button type="button" class="lv-btn-dark fv-ok">${t.ok}</button><button type="button" class="minibtn fv-new">${t.newPhoto}</button></div>`
      : `<div class="fv-btns"><button type="button" class="lv-btn-dark fv-three">${t.three}</button><button type="button" class="minibtn fv-dl">${t.dl}</button><button type="button" class="minibtn fv-edit">${t.edit}</button><button type="button" class="minibtn fv-new">${t.newPhoto}</button></div><p class="fv-small">${t.drag} ${t.note}</p>`}
    <p class="fv-small">${t.local}</p></div>`;
  const $ = s => S.host.querySelector(s);
  $('.fv-new').onclick = () => { clear(); S.photo = null; S.cam = null; S.host.innerHTML = ''; S.api.onEmpty(); };
  const cv = $('.fv-cv'); cv.width = ph.w; cv.height = ph.h;
  if (ed) { cv.getContext('2d').drawImage(ph.canvas, 0, 0); wireCorners($); return; }
  $('.fv-edit').onclick = () => { S.step = 'corners'; draw(); $0('.fv-pin'); };
  $('.fv-dl').onclick = e => save(e.currentTarget, one, 'dreamr-latvanyterv.jpg');
  $('.fv-three').onclick = e => save(e.currentTarget, three, 'dreamr-harom-keret.jpg');
  const o = $('.fv-orig'), raw = on => { if (on) cv.getContext('2d').drawImage(ph.canvas, 0, 0); else if (S.view) paint(ph.canvas, S.view, ph.w, ph.h, cv); };
  o.onpointerdown = () => raw(true); o.onpointerup = o.onpointerleave = o.onblur = o.onpointercancel = () => raw(false); o.oncontextmenu = e => e.preventDefault();
  o.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); raw(true); } }; o.onkeyup = () => raw(false);
  wireDrag(cv); refresh();
}
const $0 = s => S.host.querySelector(s)?.focus({ preventScroll: true });
function gridSvg() {
  const t = T(), d = data(), fr = wallFrame(S.wall, d.room), cam = solveCam(), svg = S.host.querySelector('.fv-grid'), msg = S.host.querySelector('.fv-msg'), P = k => [S.corners[k][0] * S.photo.w, S.corners[k][1] * S.photo.h];
  const line = (a, b, c) => { // a kamera mögé futó vonalat a látható részig vágjuk
    const n = 24, pts = []; for (let i = 0; i <= n; i++) { const p = project(cam, a.map((v, k) => v + (b[k] - v) * i / n)); if (p && Math.abs(p[0]) < 5e4 && Math.abs(p[1]) < 5e4) pts.push(p); }
    return pts.length > 1 ? `<polyline class="${c}" points="${pts.map(p => p.map(v => v.toFixed(1)).join()).join(' ')}"/>` : ''; };
  let h = `<polygon class="w" points="${['tl', 'tr', 'br', 'bl'].map(k => P(k).map(v => v.toFixed(1)).join()).join(' ')}"/>`;
  if (cam) { for (let x = 0; x <= fr.width + 1; x += 50) h += line([Math.min(x, fr.width), 0, 0], [Math.min(x, fr.width), 0, fr.depth], 'g'); for (let z = 0; z <= fr.depth + 1; z += 50) h += line([0, 0, Math.min(z, fr.depth)], [fr.width, 0, Math.min(z, fr.depth)], 'g');
    h += line([0, 0, 0], [0, 0, fr.depth], 's') + line([fr.width, 0, 0], [fr.width, 0, fr.depth], 's'); }
  svg.innerHTML = h; S.host.querySelectorAll('.fv-pin').forEach(b => { b.style.left = S.corners[b.dataset.c][0] * 100 + '%'; b.style.top = S.corners[b.dataset.c][1] * 100 + '%'; });
  const off = cam ? Math.round(cam.heightOff * 100) : 0; msg.className = 'fv-msg' + (cam ? '' : ' is-bad'); msg.textContent = !cam ? t.bad : Math.abs(off) >= 8 ? t.height(off) : '';
  S.host.querySelector('.fv-ok').disabled = !cam; S.host.querySelector('.fv-size').textContent = t.size(Math.round(fr.width), Math.round(d.room.H));
  const dv = S.host.querySelector('.fv-dv'), sl = S.host.querySelector('.fv-depth'); dv.textContent = S.depth ? Math.round(S.depth * 100) + '%' : t.auto; if (!S.depth) sl.value = cam ? cam.depth : 1;
}
function wireCorners($) {
  const img = $('.fv-img');
  S.host.querySelectorAll('.fv-pin').forEach(b => {
    const k = b.dataset.c, set = (x, y) => { S.corners[k] = [Math.max(-0.08, Math.min(1.08, x)), Math.max(-0.08, Math.min(1.08, y))]; gridSvg(); };
    b.onpointerdown = e => { e.preventDefault(); b.focus({ preventScroll: true }); b.setPointerCapture(e.pointerId); const r = img.getBoundingClientRect(), dx = S.corners[k][0] - (e.clientX - r.left) / r.width, dy = S.corners[k][1] - (e.clientY - r.top) / r.height;
      b.onpointermove = m => { const q = img.getBoundingClientRect(); set((m.clientX - q.left) / q.width + dx, (m.clientY - q.top) / q.height + dy); }; };
    b.onpointerup = b.onpointercancel = () => { b.onpointermove = null; };
    b.onkeydown = e => { const s = e.shiftKey ? 0.02 : 0.003, m = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key]; if (m) { e.preventDefault(); set(S.corners[k][0] + m[0], S.corners[k][1] + m[1]); } };
  });
  $('.fv-wall').onchange = e => { S.wall = e.target.value; gridSvg(); };
  $('.fv-depth').oninput = e => { S.depth = +e.target.value; gridSvg(); };
  $('.fv-ok').onclick = () => { if (!solveCam()) return; S.step = 'view'; draw(); S.host.querySelector('.fv-three')?.focus({ preventScroll: true }); };
  gridSvg();
}
function refresh() {   // a terv változott (keret, csere, mozgatás): ugyanaz a fotó, új bútorok
  if (!S || !S.photo || S.dragging) return;
  if (S.step === 'corners') { gridSvg(); return; }
  const d = data(); if (S.key !== [S.wall, d.room.W, d.room.D, d.room.H].join() && !solveCam()) { S.step = 'corners'; draw(); return; }
  clear(); S.view = buildScene(d, S.cam, S.wall, S.exposure); const cv = S.host.querySelector('.fv-cv'); if (!cv) return;
  paint(S.photo.canvas, S.view, S.photo.w, S.photo.h, cv);
  const m = S.host.querySelector('.fv-msg'); m.className = 'fv-msg'; m.textContent = S.view.hidden.length ? T().hidden(S.view.hidden.map(S.api.name).join(', ')) : '';
}
function wireDrag(cv) {
  const ray = new THREE.Raycaster(), at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * S.photo.w, (e.clientY - r.top) / r.height * S.photo.h]; };
  const hit = p => { if (!S.view) return null; ray.setFromCamera(new THREE.Vector2(p[0] / S.photo.w * 2 - 1, 1 - p[1] / S.photo.h * 2), S.view.camera); const all = ray.intersectObjects(S.view.roots, true).map(h => { let o = h.object; while (o.parent !== S.view.scene) o = o.parent; return o; }); return all.find(o => !o.userData.item.rug) || all[0] || null; };
  let g = null;
  cv.addEventListener('pointermove', e => {
    if (!g) { if (e.pointerType === 'mouse') cv.style.cursor = hit(at(e)) ? 'grab' : ''; return; }
    if (e.pointerId !== g.id) return; const f = toFloor(S.cam, at(e)); if (!f) return;
    const [x, y] = S.view.frame.from(f[0] + g.dx, f[1] + g.dz); g.moved = true; g.ok = S.api.canMove(g.item.instanceId, x, y);
    if (g.ok) { g.x = x; g.y = y; const [X, Z] = S.view.frame.to(x, y); g.root.position.x = X; g.root.position.z = Z; if (!g.raf) g.raf = requestAnimationFrame(() => { if (g) g.raf = 0; if (S?.view) paint(S.photo.canvas, S.view, S.photo.w, S.photo.h, cv); }); }
  });
  cv.addEventListener('pointerdown', e => {
    if (e.button > 0 || g) return; const p = at(e), root = hit(p), f = toFloor(S.cam, p); if (!root || !f) return; e.preventDefault();
    g = { id: e.pointerId, root, item: root.userData.item, dx: root.position.x - f[0], dz: root.position.z - f[1], x: null }; S.dragging = true; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing';
  });
  const end = e => { if (!g || e.pointerId !== g.id) return; const d = g; g = null; S.dragging = false; cv.style.cursor = ''; if (d.x != null && e.type === 'pointerup') { if (!S.api.onMove({ ...d.item, cx: d.x, cy: d.y })) refresh(); } else if (d.moved) refresh(); else S.api.onPick(d.item.instanceId); };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  // telefonon a bútoron kezdett húzás mozgatás, máshol az oldal görög
  cv.addEventListener('touchstart', e => { const c = e.changedTouches[0]; if (c && hit(at(c))) e.preventDefault(); }, { passive: false });
}

// ---------- letölthető képek ----------
const FONT = "'Space Grotesk',system-ui,sans-serif", SERIF = "'Instrument Serif',Georgia,serif";
const fit = (g, s, max, size, w, f) => { do { g.font = `${w} ${size}px ${f}`; size -= 1; } while (g.measureText(s).width > max && size > 10); };
const still = d => { const v = buildScene(d, S.cam, S.wall, S.exposure); still.seen = new Set(v.roots.map(r => r.userData.item.productId)).size; try { return paint(S.photo.canvas, v, S.photo.w, S.photo.h); } finally { v.dispose(); } };
async function one() {
  const t = T(), d = data(), im = still(d), bar = Math.round(Math.max(im.width, 900) * 0.085), c = document.createElement('canvas'); c.width = im.width; c.height = im.height + bar; const g = c.getContext('2d');
  g.drawImage(im, 0, 0); g.fillStyle = '#0A1A33'; g.fillRect(0, im.height, c.width, bar); g.fillStyle = '#fff'; g.textBaseline = 'middle'; const y = im.height + bar / 2, m = bar * 0.4;
  g.textAlign = 'left'; fit(g, d.total, c.width * 0.45, bar * 0.52, 400, SERIF); g.fillText(d.total, m, y); g.textAlign = 'right'; g.fillStyle = '#F6E3AC'; const s = `${t.stamp} · DREAMR`; fit(g, s, c.width * 0.45, bar * 0.27, 600, FONT); g.fillText(s, c.width - m, y); return c;
}
async function three() {   // álló kép 1080 × 1920: ugyanaz a szoba három keretből, a három legfeltűnőbb bútor boltjával és árával
  const t = T(), tiers = S.api.tiers(), info = S.api.info(), W = 1080, H = 1920, NAVY = '#0A1A33', GOLD = '#E8B93E', CREAM = '#F6F0E4', c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const put = (s, x, y, max, size, w, f, col, al) => { g.textAlign = al || 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = col; fit(g, s, max, size, w, f); g.fillText(s, x, y); };
  g.fillStyle = NAVY; g.fillRect(0, 0, W, H); put(t.title, W / 2, 142, W - 120, 118, 400, SERIF, CREAM, 'center');
  if ('letterSpacing' in g) g.letterSpacing = '3px'; put(info.room, W / 2, 204, W - 120, 30, 500, FONT, GOLD, 'center'); if ('letterSpacing' in g) g.letterSpacing = '0px';
  const top = 248, ph = 516, gap = 12;
  tiers.forEach((x, i) => {
    const y = top + i * (ph + gap), im = x.scene ? still(x.scene) : S.photo.canvas, seen = still.seen, k = Math.max(W / im.width, ph / im.height), sw = W / k, sh = ph / k;
    // álló fotónál a padló a fontos: a kivágás az alja felé csúszik
    g.drawImage(im, (im.width - sw) / 2, (im.height - sh) * 0.78, sw, sh, 0, y, W, ph);
    const gr = g.createLinearGradient(0, y + ph - 230, 0, y + ph); gr.addColorStop(0, 'rgba(10,26,51,0)'); gr.addColorStop(0.55, 'rgba(10,26,51,.62)'); gr.addColorStop(1, 'rgba(10,26,51,.94)'); g.fillStyle = gr; g.fillRect(0, y + ph - 230, W, 230);
    if ('letterSpacing' in g) g.letterSpacing = '2.5px'; const name = x.name.toLocaleUpperCase(S.api.lang()); g.font = `700 23px ${FONT}`; const nw = g.measureText(name).width; g.fillStyle = NAVY; g.fillRect(0, y + 30, nw + 82, 56); g.fillStyle = GOLD; g.fillRect(0, y + 30, 8, 56); put(name, 46, y + 66, 460, 23, 700, FONT, GOLD); if ('letterSpacing' in g) g.letterSpacing = '0px';
    put(x.total || t.none, 46, y + ph - 34, 540, 104, 400, SERIF, CREAM);
    const ls = x.scene ? x.shots : []; ls.forEach((s, n) => put(`${s.cat} · ${s.store} · ${s.total}`, W - 46, y + ph - 34 - (ls.length - 1 - n) * 38, 450, 26, 500, FONT, CREAM, 'right'));
    if (x.scene) { const s = `${x.count}, ${t.seen(seen)}`; g.font = `600 21px ${FONT}`; const w = g.measureText(s).width; g.fillStyle = 'rgba(10,26,51,.78)'; g.beginPath(); g.roundRect(W - w - 72, y + 30, w + 40, 44, 22); g.fill(); put(s, W - 52, y + 59, 460, 21, 600, FONT, CREAM, 'right'); }
  });
  put(`${t.stamp}. ${t.prices}: ${info.prices}`, 46, H - 50, W - 330, 23, 500, FONT, '#B9C2D0'); put(`${t.foot}, ${info.open ? t.noShip : t.ship}.`, 46, H - 20, W - 330, 23, 500, FONT, '#B9C2D0');
  if ('letterSpacing' in g) g.letterSpacing = '7px'; put('DREAMR', W - 40, H - 32, 260, 40, 400, SERIF, CREAM, 'right'); if ('letterSpacing' in g) g.letterSpacing = '0px'; return c;
}
async function save(btn, make, name) {
  const t = T(), old = btn.textContent; btn.disabled = true; btn.textContent = t.busy; await new Promise(r => setTimeout(r, 30));
  try { await document.fonts?.ready; const c = await make(), b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92)); if (!b) throw new Error('blob'); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
  catch (e) { console.error('DREAMR fotó:', e); const m = S?.host.querySelector('.fv-msg'); if (m) { m.className = 'fv-msg is-bad'; m.textContent = t.saveErr; } }
  btn.disabled = false; btn.textContent = old;
}

// api: { lang(), scene(), tiers(), info(), name(id), canMove(id,x,y), onMove(item), onPick(id), onEmpty(), onError(txt) }
window.DRFoto = {
  mount(host, api) { if (S && S.host === host) { S.api = api; return true; } S = { host, api, step: null, photo: null }; try { gl(); } catch (e) { api.onError((TXT[api.lang()] || TXT.hu).noGl); S = null; return false; } return true; },
  open, refresh, relabel() { if (S?.photo) draw(); }, active: () => !!(S && S.photo),
  sample: async () => open(await fetch('room-before-dreamr.jpg').then(r => { if (!r.ok) throw new Error('http'); return r.blob(); }), { tl: [0.1755, 0.0145], tr: [0.852, 0.0145], bl: [0.1755, 0.6495], br: [0.852, 0.6495] })
};
