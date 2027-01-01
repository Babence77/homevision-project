// DREAMR — V2: a terv bútorai a saját fotón, a böngészőben. Nincs szerver, nincs költség, a fotó nem hagyja el a gépet.
// 1. Fotó (vagy mintafotó) → 2. a szemközti fal négy sarka → 3. a bútorok valódi méretben a padlón, húzhatók; kép letöltése.
// A kamera számolása: foto-kamera.js. A bútorok helye, mérete, ára az app.js tervéből jön (window.DRFoto.mount → api.scene()).
// Ami itt látszik, méretarányos vázlat a termék méretével és színével — nem a termék fotója. Ezt a felület és a letöltött kép is kiírja.
import * as THREE from 'three';
import { build, slab, blob, gl } from './butor3d.js?v=dreamr-v34';
import { calibrate, project, toFloor, viewMatrix, fovY, wallFrame, bestWall, frontOf } from './foto-kamera.js?v=dreamr-v34';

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
    note: 'Méretarányos vázlat: a méret és a szín a termékhez, a forma a termék típusához igazodik.', local: 'A fotód a gépeden marad, nem töltjük fel.',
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
    note: 'To-scale sketch: size and colour follow the product, the shape follows its type.', local: 'Your photo stays on your device. We do not upload it.',
    stamp: 'To-scale visualization', title: 'What does it cost to live here?', foot: 'Real store products · furniture and paint', seen: n => `${n} visible`, ship: 'delivery included', noShip: 'part of the delivery is not included', prices: 'Prices', noGl: 'This browser cannot draw 3D, so the photo view does not work here.',
    photoErr: 'This photo could not be opened. Try a JPG or PNG image.', saveErr: 'The image could not be created. Please try again.', stage: 'Photo of your room with the furniture', none: 'not possible', keys: 'Arrow keys work too'
  }
};
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MAX = 1920;

// ---------- jelenet ----------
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
    const g = build(p, side ? p.d : p.w, side ? p.w : p.d, own);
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
