// DREAMR — V2: a szobafotó kamerája (foto-kamera.js). Ismert kamerával vetítjük a falat, és visszaszámoljuk.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calibrate, project, toFloor, wallFrame, frontOf, bestWall } from '../foto-kamera.js';

// kamera: hely (cm), elfordulás és lebillentés (fok), fókusz a hosszabb oldal arányában
function camera({ pos, yaw, pitch, f, w, h }) {
  const a = yaw * Math.PI / 180, b = pitch * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
  // R = Rx(pitch)·Ry(yaw), sorfolytonos
  const R = [ca, 0, sa, sb * sa, cb, -sb * ca, -cb * sa, sb, cb * ca];
  const t = [0, 1, 2].map(i => -(R[i * 3] * pos[0] + R[i * 3 + 1] * pos[1] + R[i * 3 + 2] * pos[2]));
  return { R, t, f: f * Math.max(w, h), w, h, pos };
}
const corners = (c, W, H) => ({ tl: project(c, [0, H, 0]), tr: project(c, [W, H, 0]), bl: project(c, [0, 0, 0]), br: project(c, [W, 0, 0]) });
const FLOOR = [[60, 0, 80], [250, 0, 150], [420, 0, 60], [250, 0, 260]];
const worst = (a, b, long) => Math.max(...FLOOR.map(P => { const p = project(a, P), q = project(b, P); return Math.hypot(p[0] - q[0], p[1] - q[1]) / long; }));

test('sarokból készült fotó: a látószög is kiolvasható, a padló a helyén van', () => {
  for (const [yaw, x] of [[28, 60], [-32, 440], [18, 120]]) for (const f of [0.55, 0.75, 0.95]) {
    const c = camera({ pos: [x, 150, 480], yaw, pitch: 8, f, w: 1600, h: 1200 });
    const k = calibrate({ corners: corners(c, 500, 270), wallW: 500, wallH: 270, w: 1600, h: 1200 });
    assert.ok(k && k.ok, `yaw ${yaw}, f ${f}`);
    assert.ok(k.err < 0.004, 'sarokhiba ' + k.err);
    assert.ok(worst(k, c, 1600) < 0.03, `yaw ${yaw}, f ${f}: ${worst(k, c, 1600)}`);
  }
});
test('szemből készült fotó: a sarkok pontosak, a csúszkával megadott látószög érvényesül', () => {
  const c = camera({ pos: [250, 145, 520], yaw: 0, pitch: 0, f: 0.6, w: 1600, h: 1200 }), cs = corners(c, 500, 270);
  const auto = calibrate({ corners: cs, wallW: 500, wallH: 270, w: 1600, h: 1200 });
  assert.ok(auto.ok && auto.err < 0.004);
  const set = calibrate({ corners: cs, wallW: 500, wallH: 270, w: 1600, h: 1200, depth: 0.8 });
  assert.ok(Math.abs(set.f / 1600 - 0.6) < 0.01, 'f ' + set.f / 1600);
  assert.ok(worst(set, c, 1600) < 0.01);
});
test('álló telefonfotó és hibás belmagasság: a szélesség adja a léptéket, az eltérést jelzi', () => {
  const c = camera({ pos: [200, 150, 520], yaw: 12, pitch: 6, f: 0.75, w: 1200, h: 1600 }), cs = corners(c, 400, 300);
  const k = calibrate({ corners: cs, wallW: 400, wallH: 260, w: 1200, h: 1600, depth: 1 });
  assert.ok(k.ok); assert.ok(k.heightOff > 0.08, 'eltérés ' + k.heightOff);
  assert.ok(worst(k, c, 1600) < 0.03, String(worst(k, c, 1600)));
});
test('értelmetlen sarkok: null, nem hibás kép', () => {
  const bad = { tl: [100, 100], tr: [90, 110], bl: [100, 400], br: [500, 400] };
  assert.equal(calibrate({ corners: { ...bad, tr: [100, 100] }, wallW: 400, wallH: 270, w: 800, h: 600 }), null);
  assert.equal(calibrate({ corners: { tl: [500, 100], tr: [100, 100], bl: [500, 400], br: [100, 400] }, wallW: 400, wallH: 270, w: 800, h: 600 }), null);
});
test('kattintás → padló: a vetítés fordítottja; a horizont fölött nincs padló', () => {
  const c = camera({ pos: [250, 150, 520], yaw: 10, pitch: 5, f: 0.75, w: 1600, h: 1200 });
  for (const P of FLOOR) { const [X, Z] = toFloor(c, project(c, P)); assert.ok(Math.hypot(X - P[0], Z - P[2]) < 0.01); }
  assert.equal(toFloor(c, [800, 10]), null);
});
test('alaprajz ↔ fotó: minden falnál oda-vissza ugyanaz, tükrözés nélkül', () => {
  const room = { W: 500, D: 400 };
  for (const w of ['top', 'bottom', 'left', 'right']) {
    const fr = wallFrame(w, room), [X, Z] = fr.to(120, 90), [x, y] = fr.from(X, Z);
    assert.deepEqual([x, y], [120, 90], w);
    assert.ok(X >= 0 && X <= fr.width && Z >= 0 && Z <= fr.depth, w);
    // a körüljárás iránya nem fordul meg (különben a szoba tükörképe jelenne meg)
    const o = fr.to(0, 0), a = fr.to(1, 0), b = fr.to(0, 1), det = (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    assert.equal(det, 1, w);
  }
});
test('a bútor eleje és a legjobb nézet: kanapé háttal a falnak, szék az asztal felé', () => {
  const room = { W: 500, D: 400 };
  const sofa = { kind: 'sofa', cx: 250, cy: 350, w: 207, d: 85, baseW: 207, baseD: 85, rot: 0, h: 80 };
  assert.equal(frontOf(sofa, [sofa], room), 'up'); assert.equal(bestWall([sofa], room), 'bottom');
  const table = { kind: 'dtable', cx: 250, cy: 200, w: 140, d: 80 }, chair = { kind: 'dchair', cx: 220, cy: 130, w: 45, d: 50 };
  assert.equal(frontOf(chair, [table, chair], room), 'down');
});
