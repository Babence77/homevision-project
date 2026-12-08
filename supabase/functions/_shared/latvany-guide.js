// DREAMR — AI-látvány: az elhelyezési vázlat (a modell 2. képe) rajzolása és a jelölők kezdő iránya. FÜGGŐSÉG NÉLKÜL, böngészőben fut.
// A rajz pontosan az, amivel a próbakörben az elfogadott eredmény készült (tools/ai-jelolo.mjs „Mentés” gombja, 2026-12-08):
//   színes, számozott pötty a bútor közepén, nyíl az eleje felé, rövid angol felirat a nyíllal ellentétes oldalon.
// Ha itt változtatsz, a tools/ai-jelolo.mjs rajzát is igazítsd (és fordítva) — a kettőnek egyeznie kell.

// a vázlat színei (a sorrend = a bútorlista sorrendje); ugyanaz, mint a latvany-prompt.js COLORS-a
export { COLORS } from './latvany-prompt.js';

export function drawArrow(c, x, y, dir, L, col, lw) {
  const a = dir * Math.PI / 180, ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L, hl = lw * 3.5;
  c.lineCap = 'round';
  [['#fff', lw + 4], [col, lw]].forEach(s => { c.strokeStyle = s[0]; c.lineWidth = s[1]; c.beginPath(); c.moveTo(x, y); c.lineTo(ex - Math.cos(a) * hl * 0.6, ey - Math.sin(a) * hl * 0.6); c.stroke(); });
  c.beginPath(); c.moveTo(ex, ey); c.lineTo(ex - hl * Math.cos(a - 0.45), ey - hl * Math.sin(a - 0.45)); c.lineTo(ex - hl * Math.cos(a + 0.45), ey - hl * Math.sin(a + 0.45)); c.closePath();
  c.fillStyle = col; c.strokeStyle = '#fff'; c.lineWidth = 2; c.fill(); c.stroke();
}

// g: a vászon 2D-környezete, amelyre a fotó már W×H méretben rá van rajzolva.
// items: [{ no, kind, hex, noFront }], pinsOf(it) → [{ x, y, dir }] (0–1, fok)
export function drawGuide(g, W, H, items, pinsOf) {
  const R = Math.max(14, Math.round(W / 70)), fs = Math.round(R * 1.15);
  items.forEach(it => {
    const ps = pinsOf(it); if (!ps || !ps.length) return;
    ps.forEach((q, j) => {
      const x = q.x * W, y = q.y * H;
      if (!it.noFront) drawArrow(g, x, y, q.dir, R * 4.2, it.hex, Math.max(4, R / 3.5));
      g.beginPath(); g.arc(x, y, R, 0, 7); g.fillStyle = it.hex; g.fill(); g.lineWidth = Math.max(3, R / 5); g.strokeStyle = '#fff'; g.stroke();
      g.font = '800 ' + fs + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(String(it.no), x, y + 1);
      // a felirat a nyíllal ellentétes oldalra kerül (ne takarja a nyilat); elejük nélküli bútornál a pötty alá
      if (j === 0) {
        const lab = it.kind, tw = g.measureText(lab).width + fs * 0.7, th = fs * 1.35;
        let a = it.noFront ? Math.PI / 2 : q.dir * Math.PI / 180 + Math.PI; const ca = Math.cos(a), sa = Math.sin(a);
        const dd = R + 6 + Math.abs(ca) * tw / 2 + Math.abs(sa) * th / 2; if (it.noFront) a = Math.PI / 2;
        const lx = Math.max(0, Math.min(W - tw, x + ca * dd - tw / 2)), ly = Math.max(0, Math.min(H - th, y + sa * dd - th / 2));
        g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(lx, ly, tw, th); g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(lab, lx + fs * 0.35, ly + fs * 0.7);
      }
    });
  });
}

// új jelölő kezdő iránya: a kézenfekvő párja felé (kanapé/fotel → TV, TV → kanapé, étkezőszék → asztal), különben a kamera felé (90°)
// aspect: a fotó szélessége / magassága (a szög a kép képpontjaiban értendő)
export function defaultDir(it, x, y, items, pinsOf, aspect) {
  const want = /sofa|armchair|^chair|lounge/i.test(it.kind) ? /tv/i : /tv/i.test(it.kind) ? /sofa/i : /dining chair/i.test(it.kind) ? /dining table|^table/i : /desk chair|office chair/i.test(it.kind) ? /desk/i : null;
  let t = null; if (want) items.forEach(o => { const q = pinsOf(o); if (!t && q && q.length && want.test(o.kind)) t = q[0]; });
  return t ? Math.round(Math.atan2((t.y - y), (t.x - x) * aspect) * 180 / Math.PI) : 90;
}
