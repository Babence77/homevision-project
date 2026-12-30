// DREAMR — a Látvány 3D-nézete (Three.js): a szoba és a termékekhez igazított formájú bútorok (butor3d.js + forma.js).
// Ha a böngésző nem tud WebGL-t, vagy a könyvtár nem tölthető be, az app.js a régi dobozos nézetet mutatja (jelenet3d.js).
import * as THREE from 'three';
import { build, slab, blob, gl, material } from './butor3d.js?v=dreamr-v30';
import { frontOf } from './foto-kamera.js?v=dreamr-v30';

const YAW = { down: 0, up: Math.PI, right: Math.PI / 2, left: -Math.PI / 2 };
let S = null;   // { host, cv, key, scene, roots, walls, rot, tilt, opt, raf }

let floorTex = null;
function planks() {
  if (floorTex) return floorTex;
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 8; i++) { const off = rnd() * 512; for (let k = 0; k < 2; k++) { const y = (off + k * 256) % 512, t = 214 + rnd() * 26; for (const yy of [y, y - 512]) { g.fillStyle = `rgb(${t},${t - 20},${t - 48})`; g.fillRect(i * 64, yy, 64, 256); g.fillStyle = 'rgba(90,60,30,.32)'; g.fillRect(i * 64, yy, 64, 1.4); } }
    for (let k = 0; k < 14; k++) { g.fillStyle = `rgba(120,84,46,${0.03 + rnd() * 0.06})`; g.fillRect(i * 64 + rnd() * 62, 0, 1 + rnd() * 1.6, 512); } g.fillStyle = 'rgba(90,60,30,.34)'; g.fillRect(i * 64, 0, 1.4, 512); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return floorTex = t;
}

function make(o) {
  const { env } = gl(), own = [], scene = new THREE.Scene(), { W, D, H } = o.room, roots = [], walls = []; scene.environment = env;
  const size = Math.max(W, D), sun = new THREE.DirectionalLight('#fff4e4', 1.35); sun.position.set(W * 0.2, H * 2.6, D * 0.95); sun.target.position.set(W * 0.55, 0, D * 0.4);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: size * 6 }); sun.shadow.radius = 5; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.6;
  scene.add(sun, sun.target, new THREE.HemisphereLight('#ffffff', '#d8c8b0', 1.35));
  const std = p => { const m = new THREE.MeshStandardMaterial({ roughness: 0.95, ...p }); own.push(m); return m; }, plane = (w, h, m) => { const g = new THREE.PlaneGeometry(w, h); own.push(g); const q = new THREE.Mesh(g, m); q.receiveShadow = true; return q; };
  const ft = planks().clone(); ft.needsUpdate = true; ft.repeat.set(W / 150, D / 150); own.push(ft); const fl = plane(W, D, std({ map: ft, color: '#cdc6bd', roughness: 0.75 })); fl.rotation.x = -Math.PI / 2; fl.position.set(W / 2, 0, D / 2); scene.add(fl);
  slab(own, scene, std({ color: '#d9d2c4' }), W + 12, 8, D + 12, W / 2, -8.2, D / 2, 1);
  // falak: mindig csak a szoba mögötti falak látszanak
  const white = std({ color: '#fbfaf7', roughness: 0.6 }), wm = std({ color: o.wallHex || '#F4F1EA' });
  const wall = (id, len, yaw, x, z, nx, nz) => { const g = new THREE.Group(), p = plane(len, H, wm); p.position.y = H / 2; g.add(p); slab(own, g, white, len, 7, 1.6, 0, 0, 0.8, 0.4); slab(own, g, white, len + 6, 2.4, 6, 0, H - 0.4, -3, 0.3); g.traverse(q => { q.castShadow = false; }); g.rotation.y = yaw; g.position.set(x, 0, z); scene.add(g); walls.push({ id, g, nx, nz, len }); return g; };
  const top = wall('top', W, 0, W / 2, 0, 0, -1); wall('bottom', W, Math.PI, W / 2, D, 0, 1); wall('left', D, Math.PI / 2, 0, D / 2, -1, 0); wall('right', D, -Math.PI / 2, W, D / 2, 1, 0);
  const win = Math.min(180, W * 0.36), wh = Math.min(140, H * 0.5), wy = H * 0.33, sky = new THREE.MeshBasicMaterial({ color: o.sky || '#BFE0F7' }); own.push(sky);
  const pane = plane(win, wh, sky); pane.position.set(0, wy + wh / 2, 0.8); pane.receiveShadow = false; top.add(pane);
  [[win + 10, 5, 0, wy - 5], [win + 10, 5, 0, wy + wh]].forEach(([w, h, x, y]) => slab(own, top, white, w, h, 5, x, y, 2, 0.6)); [-1, 0, 1].forEach(a => slab(own, top, white, a ? 5 : 3.6, wh, 4, a * win / 2, wy, 1.8, 0.6)); slab(own, top, white, win + 18, 2.4, 14, 0, wy - 6, 6, 0.8);
  top.traverse(q => { q.castShadow = false; });
  if (o.door) { const w = walls.find(q => q.id === o.door.wall), dw = o.door.width, dh = Math.min(208, H - 10), dm = std({ color: '#ece6da', roughness: 0.6 }), mid = o.door.offset + dw / 2 - w.len / 2, x = w.id === 'top' || w.id === 'right' ? mid : -mid; slab(own, w.g, dm, dw - 8, dh - 4, 3, x, 0.5, 1.5, 0.5);
    [-1, 1].forEach(a => slab(own, w.g, white, 6, dh, 4, x + a * (dw / 2 - 3), 0, 1.8, 0.6)); slab(own, w.g, white, dw, 6, 4, x, dh - 5, 1.8, 0.6); const met = material(own, 'metal', '#8f9396'); slab(own, w.g, met, 12, 2, 3, x + dw / 2 - 18, 100, 5, 0.9); [0.12, 0.56].forEach(k => slab(own, w.g, std({ color: '#e3dccd', roughness: 0.7 }), dw - 32, dh * 0.34, 1, x, dh * k, 3, 0.4)); }
  const ex = Object.fromEntries((o.extras || []).map(e => [e.kind, e]));
  if (ex.curtain) { const m = material(own, 'fabric', ex.curtain.color); m.side = THREE.DoubleSide; const rodm = material(own, 'metal', '#3a3b3e'), ph = Math.min(H - 12, wy + wh + 14), pw = Math.max(26, win * 0.2); slab(own, top, rodm, win + 2 * pw + 14, 2, 2, 0, ph, 9, 0.9);
    [-1, 1].forEach(a => { const geo = new THREE.PlaneGeometry(pw, ph - 3, 48, 1), q = geo.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, Math.sin((q.getX(i) / pw + 0.5) * Math.PI * 9) * 3.2); geo.computeVertexNormals(); own.push(geo); const mesh = new THREE.Mesh(geo, m); mesh.castShadow = mesh.receiveShadow = true; mesh.position.set(a * (win / 2 + pw * 0.42), (ph - 3) / 2 + 2, 9); top.add(mesh); }); }
  const tvm = std({ color: '#0c0d10', roughness: 0.18, metalness: 0.3 });
  o.items.forEach(p => {
    const front = frontOf(p, o.items, o.room), side = front === 'left' || front === 'right', w = side ? p.d : p.w, d = side ? p.w : p.d, g = build(p, w, d, own), root = new THREE.Group(); root.add(g); g.rotation.y = YAW[front];
    if (o.tv && o.tv.mode === 'stand' && p.instanceId === o.tv.instanceId) { slab(own, g, tvm, o.tv.w, o.tv.w * 0.57, 3.4, 0, p.h + 5, -2, 1); slab(own, g, tvm, 34, 1.4, 18, 0, p.h, -2, 0.6); slab(own, g, tvm, 6, 6, 3, 0, p.h, -2, 0.6); }
    if (p.kind === 'sofa' && ex.cushion) { const m = material(own, 'fabric', ex.cushion.color); [-1, 1].forEach(a => { const c = slab(own, g, m, 42, 40, 13, a * (w / 2 - 36), Math.min(46, p.h * 0.54) + 1, -d / 2 + Math.min(22, d * 0.18) + 23, 6.4); c.rotation.set(-0.3, a * -0.22, a * 0.1); }); }
    if (p.kind === 'coffee' && ex.vase) { const pts = [[0, 0], [4.6, 0], [6, 5], [5.4, 12], [2.6, 17], [3.2, 20]].map(q => new THREE.Vector2(...q)), geo = new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(24), 28), m = std({ color: ex.vase.color, roughness: 0.35, side: THREE.DoubleSide }); own.push(geo); const v = new THREE.Mesh(geo, m); v.castShadow = true; v.position.set(w * 0.14, p.h, 0); g.add(v); }
    if (!p.rug && !p.wall) { const b = blob(own, w, d), hold = new THREE.Group(); hold.rotation.y = g.rotation.y; b.position.y = 1.7; b.material.opacity = 0.3; hold.add(b); root.add(hold); }
    if (p.instanceId === o.sel) { const m = new THREE.MeshBasicMaterial({ color: '#E8B93E' }), f = new THREE.Group(); own.push(m); f.rotation.y = g.rotation.y; [-1, 1].forEach(a => { slab(own, f, m, w + 12, 1.2, 3, 0, 0.9, a * (d / 2 + 5), 0.5); slab(own, f, m, 3, 1.2, d + 12, a * (w / 2 + 5), 0.9, 0, 0.5); }); f.traverse(q => { q.castShadow = false; }); root.add(f); }
    root.position.set(p.cx, p.rug ? 0.2 : p.wall ? 140 : 0, p.cy); root.userData.id = p.instanceId; roots.push(root); scene.add(root);
  });
  if (o.tv && o.tv.mode === 'wall') slab(own, top, tvm, o.tv.w, o.tv.w * 0.57, 4, o.tv.cx - W / 2, o.tv.bottom, 3, 1);
  own.forEach(m => { if (m.isMeshStandardMaterial && !(m.metalness > 0.9)) m.envMapIntensity = 0.42; });
  return { scene, roots, walls, dispose() { own.forEach(x => x.dispose()); sun.shadow.map?.dispose(); } };
}

const cam = new THREE.PerspectiveCamera(27, 1, 20, 9000), V = new THREE.Vector3();
function aim() {
  const { W, D, H } = S.opt.room, a = S.rot * Math.PI / 180, e = Math.min(89.9, 90 - S.tilt) * Math.PI / 180, dir = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
  const flat = Math.sin(e), c = new THREE.Vector3(W / 2, H * 0.36 * (1 - flat * flat * 0.9), D / 2), box = S.host.getBoundingClientRect(); cam.aspect = Math.max(0.3, box.width / Math.max(1, box.height)); cam.updateProjectionMatrix();
  cam.up.set(e > 1.5 ? -Math.sin(a) : 0, e > 1.5 ? 0 : 1, e > 1.5 ? -Math.cos(a) : 0);
  let k = Math.max(W, D) * 2; const pts = []; [0, W].forEach(x => [0, D].forEach(z => { pts.push([x, 0, z]); if (e < 1.5) { const near = (x - W / 2) * dir.x + (z - D / 2) * dir.z; pts.push([x, near > 1 ? Math.min(H, 90) : H, z]); } }));
  for (let i = 0; i < 5; i++) { cam.position.copy(c).addScaledVector(dir, k); cam.lookAt(c); cam.updateMatrixWorld(); let m = 0; pts.forEach(q => { V.set(...q).project(cam); m = Math.max(m, Math.abs(V.x) / 0.95, Math.abs(V.y) / (box.width < 560 ? 0.72 : 0.78)); }); k *= m; }
  cam.position.copy(c).addScaledVector(dir, k); cam.near = Math.max(10, k - 1500); cam.far = k + 2500; cam.updateProjectionMatrix(); cam.lookAt(c); cam.updateMatrixWorld();
  S.view.walls.forEach(w => { const px = w.nx > 0 ? W : 0, pz = w.nz > 0 ? D : 0; w.g.visible = (cam.position.x - px) * w.nx + (cam.position.z - pz) * w.nz < 0; });
}
function paint() {
  if (!S || !S.host.isConnected) return; const b = S.host.getBoundingClientRect(); if (b.width < 20 || b.height < 20) return;
  const r = gl().r, k = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(b.width * k), h = Math.round(b.height * k); aim(); r.setSize(w, h, false); r.render(S.view.scene, cam);
  if (S.cv.width !== w || S.cv.height !== h) { S.cv.width = w; S.cv.height = h; } const g = S.cv.getContext('2d'); g.clearRect(0, 0, w, h); g.drawImage(r.domElement, 0, 0, w, h);
}
function glide(rot, tilt) {
  cancelAnimationFrame(S.raf); const r0 = S.rot, t0 = S.tilt; if (matchMedia('(prefers-reduced-motion:reduce)').matches || (r0 === rot && t0 === tilt)) { S.rot = rot; S.tilt = tilt; paint(); return; }
  const from = performance.now(), me = S, step = now => { if (S !== me) return; const u = Math.min(1, (now - from) / 700), e = 1 - Math.pow(1 - u, 3); S.rot = r0 + (rot - r0) * e; S.tilt = t0 + (tilt - t0) * e; paint(); if (u < 1) S.raf = requestAnimationFrame(step); }; S.raf = requestAnimationFrame(step);
}
function wire(cv) {
  const ray = new THREE.Raycaster(); let d = null;
  const hit = e => { const b = cv.getBoundingClientRect(); aim(); ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam); const h = ray.intersectObjects(S.view.roots, true).find(x => x.object.type === 'Mesh'); let o = h && h.object; while (o && !o.userData.id) o = o.parent; return o ? o.userData.id : null; };
  cv.addEventListener('pointerdown', e => { if (e.button > 0 || d) return; cancelAnimationFrame(S.raf); d = { id: e.pointerId, x: e.clientX, y: e.clientY, rot: S.rot, tilt: S.tilt, moved: false }; });
  cv.addEventListener('pointermove', e => {
    if (!d) { if (e.pointerType === 'mouse') cv.style.cursor = hit(e) ? 'pointer' : 'grab'; return; } if (e.pointerId !== d.id) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y; if (!d.moved && Math.hypot(dx, dy) < 6) return; if (!d.moved) { d.moved = true; cv.setPointerCapture(d.id); cv.style.cursor = 'grabbing'; }
    S.rot = d.rot - dx * 0.35; if (e.pointerType === 'mouse') S.tilt = Math.max(0, Math.min(82, d.tilt - dy * 0.25)); if (!S.busy) { S.busy = true; requestAnimationFrame(() => { if (S) { S.busy = false; paint(); } }); } });
  const end = e => { if (!d || e.pointerId !== d.id) return; const was = d; d = null; cv.style.cursor = 'grab'; if (was.moved) S.opt.onTurn(S.rot, S.tilt); else if (e.type === 'pointerup') { const id = hit(e); if (id) S.opt.onPick(id); } };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
}
// o: { room:{W,D,H}, items, tv, door, sel, wallHex, sky, rot, tilt, extras, label, onPick, onTurn }
export function render(host, o) {
  const key = JSON.stringify([o.room, o.items, o.tv, o.door, o.sel, o.wallHex, o.sky, o.extras]);
  if (!S || S.host !== host || !S.cv.isConnected) { stop(); gl(); host.innerHTML = '<canvas class="j3-cv" role="img"></canvas>'; S = { host, cv: host.firstChild, rot: o.rot, tilt: o.tilt, raf: 0 }; wire(S.cv); S.ro = new ResizeObserver(() => paint()); S.ro.observe(host); }
  S.opt = o; S.cv.setAttribute('aria-label', o.label || '');
  if (S.key !== key) { const v = make(o); S.view?.dispose(); S.view = v; S.key = key; }
  glide(o.rot, o.tilt);
}
export function stop() { if (!S) return; cancelAnimationFrame(S.raf); S.ro?.disconnect(); S.view?.dispose(); S = null; }
window.DRSzoba = { render, stop, snapshot: () => (paint(), S ? S.cv.toDataURL('image/jpeg', 0.9) : null) };
