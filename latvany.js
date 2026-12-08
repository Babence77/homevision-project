// DREAMR — Látványterv saját fotóból (böngészős rész).
// Menete (design: claude.ai „DREAMR — Látványterv saját fotóból”):
//   1. Fotó: a szoba fotója → lekicsinyítés (max. 2048 px), az újrakódolás a helyadatokat (EXIF/GPS) is eldobja; hozzájárulás.
//   2. Bútorhelyek: számozott, színes jelölő a padlón minden bútornak, nyíllal az eleje felé (ugyanaz a jelölés, mint a próbakörben).
//   3. Készül: szerver (supabase/functions/latvany) → generálás, majd a bútorok megkeresése; itt: szobavédelem
//      (a bútorokon kívül minden képpont az eredeti fotóé).
//   4. Kész: a kép a számozott karikákkal (kikapcsolhatók), jelmagyarázat árakkal, letöltés.
// Az utasítás, a vázlat rajza és a szobavédelem a próbakörben elfogadott közös modulokból jön (supabase/functions/_shared).
// Bekapcsolás: meghívókóddal (?meghivo=KOD), vészkapcsoló: site.json "disabled": ["latvany"]. Helyi próba pénz nélkül:
//   http://localhost:5173/?latvany=demo  (a szerver helyett egy utánzat fut, semmi nem megy ki a gépről).
import { protectRoom } from './supabase/functions/_shared/latvany-kep.js';
import { boxFrom, boxOf, COLORS, noFront, edgeOf } from './supabase/functions/_shared/latvany-prompt.js';
import { drawGuide, defaultDir } from './supabase/functions/_shared/latvany-guide.js';

const qs = new URLSearchParams(location.search);
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
const DEMO = LOCAL && qs.get('latvany') === 'demo';
const KEY = 'dreamr-meghivo';
try {
  const code = qs.get('meghivo');
  if (code && /^[A-Za-z0-9_-]{4,64}$/.test(code)) {
    localStorage.setItem(KEY, code);
    qs.delete('meghivo'); history.replaceState(null, '', location.pathname + (qs.toString() ? '?' + qs : '') + location.hash);   // a kód ne maradjon a címsorban
  }
} catch (e) {}
const invite = () => { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } };
const endpoint = () => window.DRLatvanyEndpoint || '';
const available = () => !document.body.classList.contains('off-latvany') && (DEMO || (!!invite() && !!endpoint()));

const TXT = {
  hu: {
    tag: 'BÉTA · MEGHÍVÓVAL', tagDemo: 'HELYI PRÓBA · NINCS KÖLTSÉG', steps: ['Fotó', 'Bútorhelyek', 'Készül', 'Kész'], close: 'Bezárás',
    k: ['1. LÉPÉS · FOTÓ', '2. LÉPÉS · BÚTORHELYEK', '3. LÉPÉS · KÉSZÜL', 'KÉSZ'],
    h: ['Látványterv a saját szobádból', 'Mutasd meg, hova kerüljenek', 'Berendezzük a szobád', 'Így nézne ki nálad'],
    lead: ['Tölts fel egy fotót a szobádról: az AI ebbe rajzolja be a tervezőben kiválasztott bútorokat, a szoba többi része érintetlen marad.',
      'Kattints a padlóra minden bútornál, sorban. A nyíl mutatja, merre néz a bútor eleje: a végén lévő pöttyel forgathatod. A számozott jelölők a kész képen is megmaradnak.',
      'Az AI a jelölőkre teszi a bútorokat, megkeresi őket a képen, végül a bútorokon kívül mindent visszaállítunk az eredeti fotóra.',
      'A számok a jobb oldali lista termékeire utalnak. Kikapcsolhatod őket, ha jelölő nélküli képet szeretnél.'],
    drop: 'Húzd ide a szobád fotóját', dropSub: 'JPG vagy PNG, fekvő tájolás ajánlott · a helyadatokat a böngésződ eldobja feltöltés előtt', pick: 'Fotó kiválasztása',
    items: 'A terved bútorai', itemsSub: n => `Ezt a ${n} terméket rajzolja be az AI, valós méretben. A falak, ablakok és a meglévő tárgyak változatlanok maradnak.`,
    consent: 'Hozzájárulok, hogy a fotót a látványterv elkészítéséhez feldolgozzák. A fotó csak a generálás idejére kerül fel, utána törlődik; a szolgáltató nem tanít vele.',
    noItems: 'Ebben a szobában nincs olyan bútor, amelynek ellenőrzött termékfotója van. Válassz bútorokat a tervezőben, és próbáld újra.',
    pins: 'Bútorhelyek', placed: (a, b) => `${a} / ${b} megjelölve`, next: 'Következő — kattints a fotón', wait: 'Vár', done: '✓ Megjelölve',
    more: (a, b) => `${a} / ${b} jelölve — kattints a következőhöz`, move: 'Áthelyezés',
    edge: '↔ a kép szélén: részben kilóg a képből (szándékosan így lesz)', hint: n => `Kattints a padlóra, ahova a <b>${n}</b> kerüljön`,
    help: 'Húzd a jelölőt a mozgatáshoz, a nyíl végén lévő pöttyel forgasd. Billentyűzettel: nyilak = mozgatás, R = forgatás, Delete = törlés.',
    restart: 'Új fotó', go: 'Látványterv készítése', left: n => `Még ${n} jelölő`,
    face: { tv: 'a TV felé néz', cam: 'a kamera felé néz', back: 'háttal a kamerának, befelé néz', right: 'jobbra néz', left: 'balra néz', to: n => `${n} felé néz` },
    gen: 'Készül a látványterv', genSub: 'Kb. 1–2 perc. Ne zárd be ezt az ablakot.',
    stages: ['Fotó és vázlat feltöltése', 'Bútorok berajzolása a jelölőkre', 'Bútorok megkeresése a képen', 'Szobavédelem: minden más az eredeti fotóé'],
    cancel: 'Megszakítás', cancelNote: 'A már elindult generálás díja a megszakítással nem jár vissza.',
    onImg: 'A képen', marks: 'Számok', total: 'Összesen', newPhoto: 'Új fotó', edit: 'Jelölők módosítása', dl: 'Kép letöltése', orig: 'Eredeti (nyomva tartva)',
    notFound: 'nem találtuk meg a képen', aiNote: 'AI-val készült látványkép: a bútorok helye és aránya közelítő, a pontos terv az alaprajz.',
    remaining: n => `Ma még ${n} látványterv`, noProtect: 'A bútorok helyét nem sikerült megállapítani, ezért a szobavédelem most elmaradt — a kép a modell eredetije.',
    err: { invite: 'A meghívókód érvénytelen. Kérj új meghívót.', limit: 'Mára elfogyott a keret. Holnap újra próbálhatod!', budget: 'A havi tesztkeret elfogyott. Hamarosan újraindul.',
      disabled: 'A funkció most ki van kapcsolva.', timeout: 'A generálás túl sokáig tartott. Próbáld újra.', pins: 'Minden bútornak kell jelölő.',
      consent: 'Előbb jelöld be a hozzájárulást a jobb oldalon.', net: 'Nem sikerült elérni a szervert. Ellenőrizd az internetkapcsolatot.', photo: 'Ezt a fotót nem sikerült megnyitni. Próbálj egy JPG vagy PNG képet.', gen: 'Hiba történt a kép készítése közben. Próbáld újra.' }
  },
  en: {
    tag: 'BETA · INVITE ONLY', tagDemo: 'LOCAL TEST · NO COST', steps: ['Photo', 'Placement', 'Rendering', 'Done'], close: 'Close',
    k: ['STEP 1 · PHOTO', 'STEP 2 · PLACEMENT', 'STEP 3 · RENDERING', 'DONE'],
    h: ['A visualization of your own room', 'Show where things go', 'Furnishing your room', 'Here is how it would look'],
    lead: ['Upload a photo of your room: the AI draws the furniture you picked into it and leaves the rest of the room untouched.',
      'Click the floor for each piece, in order. The arrow shows which way the front faces: turn it with the dot at its end. The numbered markers stay on the finished image.',
      'The AI places the furniture on the markers, finds each piece in the image, then everything outside the furniture is restored from your photo.',
      'The numbers refer to the products on the right. Switch them off for an image without markers.'],
    drop: 'Drop a photo of your room here', dropSub: 'JPG or PNG, landscape recommended · your browser removes location data before upload', pick: 'Choose photo',
    items: 'Furniture in your plan', itemsSub: n => `The AI draws these ${n} products at their real size. Walls, windows and existing objects stay unchanged.`,
    consent: 'I agree that the photo is processed to create the visualization. It is uploaded only for the rendering and deleted afterwards; the provider does not train on it.',
    noItems: 'This room has no furniture with a verified product photo. Pick furniture in the planner and try again.',
    pins: 'Placement', placed: (a, b) => `${a} / ${b} placed`, next: 'Next — click the photo', wait: 'Waiting', done: '✓ Placed',
    more: (a, b) => `${a} / ${b} placed — click for the next one`, move: 'Move',
    edge: '↔ at the edge: partly outside the photo (on purpose)', hint: n => `Click the floor where the <b>${n}</b> should go`,
    help: 'Drag a marker to move it, turn it with the dot at the end of the arrow. Keyboard: arrows = move, R = turn, Delete = remove.',
    restart: 'New photo', go: 'Create visualization', left: n => `${n} more marker${n > 1 ? 's' : ''}`,
    face: { tv: 'faces the TV', cam: 'faces the camera', back: 'faces away from the camera', right: 'faces right', left: 'faces left', to: n => `faces the ${n}` },
    gen: 'Creating your visualization', genSub: 'About 1–2 minutes. Please keep this window open.',
    stages: ['Uploading photo and guide', 'Drawing the furniture on the markers', 'Finding the furniture in the image', 'Room protection: everything else from your photo'],
    cancel: 'Cancel', cancelNote: 'A rendering that has already started is still charged after cancelling.',
    onImg: 'In the image', marks: 'Numbers', total: 'Total', newPhoto: 'New photo', edit: 'Edit markers', dl: 'Download image', orig: 'Original (hold)',
    notFound: 'not found in the image', aiNote: 'AI visualization: furniture positions and proportions are approximate; the floor plan is the exact plan.',
    remaining: n => `${n} visualization${n === 1 ? '' : 's'} left today`, noProtect: 'The furniture could not be located, so room protection was skipped — this is the model\'s original image.',
    err: { invite: 'The invite code is not valid. Ask for a new invite.', limit: 'Today\'s quota is used up. Try again tomorrow!', budget: 'The monthly test budget is used up. It will restart soon.',
      disabled: 'This feature is switched off right now.', timeout: 'Rendering took too long. Please try again.', pins: 'Every piece needs a marker.',
      consent: 'Please tick the consent box on the right first.', net: 'Could not reach the server. Check your connection.', photo: 'This photo could not be opened. Try a JPG or PNG image.', gen: 'Something went wrong while rendering. Please try again.' }
  }
};

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const bigImage = u => String(u).replace('/getimage/wd3.medium/', '/getimage/wd3.large/');   // ugyanaz, mint a próbakörben
const isRug = it => /rug|carpet/i.test(it.kind);
let S = null;   // a megnyitott ablak állapota

// ---------- megnyitás ----------
function open(input) {
  if (S) return;
  const T = TXT[input.lang] || TXT.hu;
  // a próbakör sorrendje: legnagyobb alapterület elöl, legfeljebb 6 termék; a szín és a szám a sorrendből
  const items = input.items.slice().sort((a, b) => b.w * b.d - a.w * a.d).slice(0, 6)
    .map((it, i) => ({ ...it, image: bigImage(it.image), no: i + 1, color: COLORS[i % COLORS.length][0], hex: COLORS[i % COLORS.length][1], noFront: noFront(it) }));
  S = { T, input, items, step: 0, pins: {}, sel: 0, photo: null, result: null, err: '', consent: false, marks: true, busy: null, stage: 0, remaining: null, lastFocus: document.activeElement };
  const ov = document.createElement('div'); ov.className = 'lv-ov'; ov.id = 'lvOverlay';
  ov.innerHTML = '<div class="lv-box" role="dialog" aria-modal="true" aria-labelledby="lvTitle"></div>';
  document.body.appendChild(ov); document.body.style.overflow = 'hidden';
  ov.addEventListener('click', e => { if (e.target === ov && S.step !== 2) close(); });
  ov.addEventListener('keydown', onKey);
  render(); ov.querySelector('.lv-x')?.focus();
}
function close() {
  if (!S) return;
  if (S.busy) S.busy.abort();
  if (S.result) URL.revokeObjectURL(S.result.url);
  const back = S.lastFocus; document.getElementById('lvOverlay')?.remove(); document.body.style.overflow = ''; S = null;
  back?.focus?.();
}
const pinsOf = it => S.pins[it.slot] || [];
const current = () => { const cur = S.items[S.sel]; if (cur && pinsOf(cur).length < cur.qty) return cur; return S.items.find(it => pinsOf(it).length < it.qty) || null; };
const placedCount = () => S.items.reduce((a, it) => a + Math.min(it.qty, pinsOf(it).length), 0);
const needCount = () => S.items.reduce((a, it) => a + it.qty, 0);

// ---------- megjelenítés ----------
function render() {
  const T = S.T, box = document.querySelector('#lvOverlay .lv-box'); if (!box) return;
  const steps = T.steps.map((l, i) => `<li class="${i === S.step ? 'on' : i < S.step ? 'done' : ''}"${i === S.step ? ' aria-current="step"' : ''}><b>${i < S.step ? '✓' : i + 1}</b><span>${l}</span></li>`).join('');
  box.innerHTML = `<div class="lv-head"><span class="lv-tag">${DEMO ? T.tagDemo : T.tag}</span><ol class="lv-steps" aria-label="${T.steps.join(', ')}">${steps}</ol>
    <button class="lv-x" type="button" aria-label="${T.close}">✕</button></div>
    <div class="lv-main"><section class="lv-left"><div><div class="lv-kicker">${T.k[S.step]}</div><h2 class="lv-h" id="lvTitle">${T.h[S.step]}</h2><p class="lv-lead">${T.lead[S.step]}</p></div>
    ${left()}</section><aside class="lv-right">${right()}</aside></div>`;
  box.querySelector('.lv-x').onclick = close;
  wire(box);
}
function left() {
  const T = S.T;
  if (S.step === 0) return `<label class="lv-drop" id="lvDrop"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="color:var(--gold-ink)"><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/><path d="M12 4v11"/><path d="m7 9 5-5 5 5"/></svg>
    <h3>${T.drop}</h3><p>${T.dropSub}</p><span class="lv-btn pr dr-shine" style="flex:none;display:inline-grid;place-items:center">${T.pick}</span>
    <input type="file" id="lvFile" accept="image/jpeg,image/png,image/webp" class="lv-sr"></label>${S.err ? `<p class="lv-err" role="alert">${esc(S.err)}</p>` : ''}`;
  const p = S.photo, src = S.step === 3 && S.result ? S.result.url : p.url;
  return `<div class="lv-stage${S.step === 1 && current() ? ' place' : ''}${S.marks ? '' : ' lv-nomk'}" id="lvStage" style="aspect-ratio:${p.w}/${p.h};width:min(100%,calc(72vh * ${(p.w / p.h).toFixed(4)}));align-self:center"><img id="lvImg" src="${src}" alt=""><div class="lv-over" id="lvOver">${overlay()}</div></div>`
    + (S.step === 3 && S.result && !S.result.protectedOk ? `<p class="lv-muted">${T.noProtect}</p>` : '');
}
function overlay() {
  const T = S.T, p = S.photo;
  let over = '';
  if (S.step === 1) {
    S.items.forEach((it, k) => pinsOf(it).forEach((q, j) => {
      if (!it.noFront) {
        const a = q.dir * Math.PI / 180, L = 9;   // a nyíl hossza a kép szélességének %-ában (a vázlaton is ilyen arányú)
        const ex = q.x * 100 + Math.cos(a) * L, ey = q.y * 100 + Math.sin(a) * L * p.w / p.h;
        over += `<span class="lv-arrow" style="left:${q.x * 100}%;top:${q.y * 100}%;width:${L}%;background:${it.hex};transform:rotate(${q.dir}deg)"></span>`
          + `<span class="lv-rot" data-rot="${k}:${j}" style="left:${ex}%;top:${ey}%;background:${it.hex}" title="${esc(it.cat)}"></span>`;
      }
      over += `<button type="button" class="lv-pin${k === S.sel ? ' sel' : ''}" data-pin="${k}:${j}" style="left:${q.x * 100}%;top:${q.y * 100}%;background:${it.hex}" aria-label="${esc(it.cat)} ${it.no}${it.qty > 1 ? ' (' + (j + 1) + ')' : ''}">${it.no}</button>`;
    }));
    const cur = current();
    if (cur) over += `<div class="lv-hint" aria-hidden="true"><i style="background:${cur.hex}">${cur.no}</i><span>${T.hint(esc(cur.cat))}</span></div>`;
  }
  if (S.step === 2) over += '<div class="lv-sweep"></div>';
  if (S.step === 3 && S.result) S.result.circles.forEach(c => { over += `<span class="lv-mk" style="left:${c.x * 100}%;top:${c.y * 100}%;background:${c.hex}" title="${esc(c.name)}">${c.no}</span>`; });
  return over;
}
function facingTxt(it, q) {
  const F = S.T.face, a = q.dir * Math.PI / 180, d = [Math.cos(a), Math.sin(a)], asp = S.photo.w / S.photo.h; let best = null;
  const weak = o => /coffee|side table|dining chair/i.test(o.kind);
  S.items.forEach(o => { if (o === it || isRug(o)) return; pinsOf(o).forEach(p => { const v = [(p.x - q.x) * asp, p.y - q.y], L = Math.hypot(v[0], v[1]); if (L < 0.02) return;
    const ang = Math.acos(Math.max(-1, Math.min(1, (v[0] * d[0] + v[1] * d[1]) / L))) * 180 / Math.PI, sc = ang + (weak(o) ? 30 : 0);
    if (ang < 35 && (!best || sc < best.sc)) best = { o, sc }; }); });
  if (best) return '→ ' + F.to(best.o.cat);
  const s = Math.sin(a), c = Math.cos(a); return '→ ' + (s > 0.7 ? F.cam : s < -0.7 ? F.back : c > 0 ? F.right : F.left);
}
function right() {
  const T = S.T, fmt = n => Number(n || 0).toLocaleString(S.input.lang === 'hu' ? 'hu-HU' : 'en-US') + ' Ft';
  if (S.step === 0) {
    if (!S.items.length) return `<div class="lv-card"><h3>${T.items}</h3><p class="lv-err">${T.noItems}</p></div>`;
    return `<div class="lv-card"><h3>${T.items}</h3><p class="lv-muted">${T.itemsSub(S.items.length)}</p>
      ${S.items.map(it => `<div class="row"><span class="lv-dot" style="background:${it.hex}">${it.no}</span><span style="flex:1">${esc(it.name)}${it.qty > 1 ? ' × ' + it.qty : ''}</span><span class="lv-muted">${it.w}×${it.d} cm</span></div>`).join('')}
      <label class="lv-check" style="border-top:1px solid var(--dream-line);padding-top:12px"><input type="checkbox" id="lvConsent"${S.consent ? ' checked' : ''}> ${T.consent}</label></div>`;
  }
  if (S.step === 1) {
    const n = placedCount(), all = needCount(), cur = current();
    return `<div class="lv-card"><div class="row" style="justify-content:space-between"><h3>${T.pins}</h3><span class="lv-muted">${T.placed(n, all)}</span></div>
      <div class="lv-bar"><span style="width:${Math.round(n / all * 100)}%"></span></div>
      ${S.items.map((it, k) => { const ps = pinsOf(it), full = ps.length >= it.qty;
        const edge = full && !isRug(it) && (it.w || 0) >= 80 && ps.some(z => edgeOf(z) === 'left' || edgeOf(z) === 'right');
        const st = full ? `<span class="ok">${T.done}</span>${it.noFront ? '' : '<small>' + esc(facingTxt(it, ps[0])) + '</small>'}${edge ? '<small>' + T.edge + '</small>' : ''}`
          : ps.length ? T.more(ps.length, it.qty) : it === cur ? T.next : T.wait;
        return `<button type="button" class="lv-item${it === cur || (k === S.sel && full) ? ' cur' : ''}" data-item="${k}"><span class="lv-dot" style="background:${it.hex}">${it.no}</span><span style="flex:1;line-height:1.3">${esc(it.name)}${it.qty > 1 ? ' × ' + it.qty : ''}<small>${st}</small></span>${ps.length ? `<span class="lv-muted" data-move="${k}">${T.move}</span>` : ''}</button>`; }).join('')}
      <p class="lv-muted">${T.help}</p>${S.err ? `<p class="lv-err" role="alert">${esc(S.err)}</p>` : ''}
      <div class="lv-btns"><button type="button" class="lv-btn" id="lvRestart">${T.restart}</button><button type="button" class="lv-btn pr${n === all ? ' dr-shine' : ''}" id="lvGo"${n === all ? '' : ' disabled'}>${n === all ? T.go : T.left(all - n)}</button></div></div>`;
  }
  if (S.step === 2) return `<div class="lv-card" aria-live="polite"><h3>${T.gen}</h3><p class="lv-muted">${T.genSub}</p><ol class="lv-stage-list">
      ${T.stages.map((l, i) => `<li class="${i < S.stage ? 'done' : i === S.stage ? 'on' : ''}"><b>${i < S.stage ? '✓' : i + 1}</b>${l}</li>`).join('')}</ol>
      <p class="lv-muted">${T.cancelNote}</p><div class="lv-btns"><button type="button" class="lv-btn" id="lvCancel">${T.cancel}</button></div></div>`;
  const r = S.result, sum = S.items.reduce((a, it) => a + (it.price || 0) * it.qty, 0);
  return `<div class="lv-card lv-legend"><div class="row" style="justify-content:space-between"><h3>${T.onImg}</h3>
      <label class="lv-check" style="align-items:center"><input type="checkbox" id="lvMarks"${S.marks ? ' checked' : ''}> ${T.marks}</label></div>
      ${S.items.map(it => `<div class="row"><span class="lv-dot" style="background:${it.hex}">${it.no}</span><span>${esc(it.name)}${it.qty > 1 ? ' × ' + it.qty : ''}${r.missing.includes(it.slot) ? `<small class="lv-muted" style="display:block">${T.notFound}</small>` : ''}</span><b>${it.price ? fmt(it.price * it.qty) : ''}</b></div>`).join('')}
      ${sum ? `<div class="lv-total"><span class="lv-muted">${T.total}</span><b>${fmt(sum)}</b></div>` : ''}
      <div class="lv-btns"><button type="button" class="lv-btn pr dr-shine" id="lvDl">${T.dl}</button></div>
      <div class="lv-btns"><button type="button" class="lv-btn" id="lvOrig">${T.orig}</button><button type="button" class="lv-btn" id="lvEdit">${T.edit}</button><button type="button" class="lv-btn" id="lvNew">${T.newPhoto}</button></div>
      <p class="lv-muted">${T.aiNote}${S.remaining != null ? ' ' + T.remaining(S.remaining) + '.' : ''}</p></div>`;
}

// ---------- események ----------
function wire(box) {
  const $ = id => box.querySelector('#' + id);
  if (S.step === 0) {
    const drop = $('lvDrop'), file = $('lvFile'), consent = $('lvConsent');
    if (consent) consent.onchange = () => { S.consent = consent.checked; };
    const take = f => { if (!f) return; if (!S.items.length) return; if (!S.consent) { S.err = S.T.err.consent; render(); return; } loadPhoto(f); };
    file.onchange = () => take(file.files[0]);
    drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
    drop.ondragleave = () => drop.classList.remove('over');
    drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); take(e.dataTransfer.files[0]); };
  }
  if (S.step === 1) {
    const stage = $('lvStage');
    stage.addEventListener('pointerdown', onStageDown);
    box.querySelectorAll('[data-item]').forEach(b => b.onclick = e => {
      const k = +b.dataset.item;
      if (e.target.closest('[data-move]')) { delete S.pins[S.items[k].slot]; }
      S.sel = k; S.err = ''; render();
    });
    $('lvRestart').onclick = () => { S.step = 0; S.photo = null; S.pins = {}; S.err = ''; render(); };
    $('lvGo').onclick = () => run();
  }
  if (S.step === 2) $('lvCancel').onclick = () => { S.busy?.abort(); };
  if (S.step === 3) {
    $('lvMarks').onchange = e => { S.marks = e.target.checked; document.getElementById('lvStage').classList.toggle('lv-nomk', !S.marks); };
    $('lvDl').onclick = download;
    $('lvEdit').onclick = () => { S.step = 1; render(); };
    $('lvNew').onclick = () => { S.step = 0; S.photo = null; S.pins = {}; S.result = null; render(); };
    const o = $('lvOrig'), img = document.getElementById('lvImg'), stage = document.getElementById('lvStage');
    const show = on => { img.src = on ? S.photo.url : S.result.url; stage.classList.toggle('lv-nomk', on || !S.marks); };
    o.onpointerdown = () => show(true); o.onpointerup = o.onpointerleave = o.onblur = () => show(false);
    o.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); show(true); } }; o.onkeyup = () => show(false);
  }
}
function stagePoint(e) { const r = document.getElementById('lvStage').getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)), r]; }
function onStageDown(e) {
  if (e.button > 0) return;
  const pinEl = e.target.closest('[data-pin]'), rotEl = e.target.closest('[data-rot]'), stage = e.currentTarget;
  if (rotEl || pinEl) {
    e.preventDefault();
    const [k, j] = (rotEl || pinEl).dataset[rotEl ? 'rot' : 'pin'].split(':').map(Number), it = S.items[k], q = pinsOf(it)[j];
    S.sel = k; let moved = false; const x0 = e.clientX, y0 = e.clientY;
    stage.setPointerCapture(e.pointerId);
    const mv = ev => {
      if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 3) moved = true; if (!moved) return;
      const [x, y, r] = stagePoint(ev);
      if (rotEl) q.dir = Math.round(Math.atan2((y - q.y) * r.height, (x - q.x) * r.width) * 180 / Math.PI);
      else { q.x = Math.round(x * 1000) / 1000; q.y = Math.round(y * 1000) / 1000; }
      document.getElementById('lvOver').innerHTML = overlay();
    };
    const up = () => { stage.removeEventListener('pointermove', mv); stage.removeEventListener('pointerup', up); stage.removeEventListener('pointercancel', up); render();
      document.querySelector(`[data-pin="${k}:${j}"]`)?.focus({ preventScroll: true }); };
    stage.addEventListener('pointermove', mv); stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
    return;
  }
  const it = current(); if (!it) return;
  const [x, y] = stagePoint(e), ps = S.pins[it.slot] = pinsOf(it).slice();
  // több darabnál (pl. székek) az előzővel egy irányba; különben a kézenfekvő párja felé
  ps.push({ x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000, dir: ps.length ? ps[ps.length - 1].dir : defaultDir(it, x, y, S.items, pinsOf, S.photo.w / S.photo.h) });
  S.sel = S.items.indexOf(it); S.err = '';
  if (ps.length >= it.qty) { const nx = current(); if (nx) S.sel = S.items.indexOf(nx); }
  render();
}
function onKey(e) {
  if (!S) return;
  if (e.key === 'Escape') { if (S.step !== 2) { e.preventDefault(); close(); } return; }
  if (e.key === 'Tab') {   // a fókusz az ablakon belül marad
    const f = [...document.querySelectorAll('#lvOverlay button:not([disabled]), #lvOverlay input, #lvOverlay [tabindex="0"]')].filter(x => x.offsetParent);
    if (!f.length) return; const a = f[0], z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    return;
  }
  const pinEl = e.target.closest?.('[data-pin]'); if (S.step !== 1 || !pinEl) return;
  const [k, j] = pinEl.dataset.pin.split(':').map(Number), it = S.items[k], q = pinsOf(it)[j], st = e.shiftKey ? 0.05 : 0.01;
  const mv = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[e.key];
  if (mv) { q.x = Math.max(0, Math.min(1, q.x + mv[0])); q.y = Math.max(0, Math.min(1, q.y + mv[1])); }
  else if (e.key === 'r' || e.key === 'R') q.dir = ((q.dir + (e.shiftKey ? -15 : 15) + 540) % 360) - 180;
  else if (e.key === 'Delete' || e.key === 'Backspace') { S.pins[it.slot] = pinsOf(it).filter((_, i) => i !== j); S.sel = k; }
  else return;
  e.preventDefault(); render();
  document.querySelector(`[data-pin="${k}:${Math.min(j, pinsOf(it).length - 1)}"]`)?.focus({ preventScroll: true });
}

// ---------- fotó ----------
async function loadPhoto(f) {
  try {
    if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size > 30e6) throw new Error('type');
    const bmp = await createImageBitmap(f, { imageOrientation: 'from-image' });
    const k = Math.min(1, 2048 / Math.max(bmp.width, bmp.height)), W = Math.round(bmp.width * k), H = Math.round(bmp.height * k);
    const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(bmp, 0, 0, W, H); bmp.close?.();
    // az újrakódolt kép nem visz magával metaadatot (EXIF/GPS)
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92));
    S.photo = { canvas: c, w: W, h: H, url: URL.createObjectURL(blob) };
    S.step = 1; S.pins = {}; S.sel = 0; S.err = ''; render();
  } catch (e) { S.err = S.T.err.photo; render(); }
}

// ---------- generálás ----------
async function api(body, signal, raw = false) {
  if (DEMO) return demoApi(body, signal);
  let r;
  try { r = await fetch(endpoint(), { method: 'POST', signal, headers: { 'Content-Type': 'application/json', 'x-dreamr-invite': invite() }, body: JSON.stringify(body) }); }
  catch (e) { if (e.name === 'AbortError') throw e; throw Object.assign(new Error('net'), { code: 'net' }); }
  if (raw && r.ok) return r.blob();
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw Object.assign(new Error(j.error || 'gen'), { code: j.error || 'gen' });
  return j;
}
const toDataUrl = (c, q) => c.toDataURL('image/jpeg', q);
const rgbOf = c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, px = new Uint8Array(c.width * c.height * 3);
  for (let i = 0, j = 0; i < d.length; i += 4, j += 3) { px[j] = d[i]; px[j + 1] = d[i + 1]; px[j + 2] = d[i + 2]; } return { w: c.width, h: c.height, px }; };
const canvasOf = img => { const c = document.createElement('canvas'); c.width = img.w; c.height = img.h; const g = c.getContext('2d'), id = g.createImageData(img.w, img.h);
  for (let i = 0, j = 0; j < img.px.length; i += 4, j += 3) { id.data[i] = img.px[j]; id.data[i + 1] = img.px[j + 1]; id.data[i + 2] = img.px[j + 2]; id.data[i + 3] = 255; } g.putImageData(id, 0, 0); return c; };
const nextFrame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));

async function run() {
  const T = S.T, ctl = new AbortController(); S.busy = ctl; S.step = 2; S.stage = 0; S.err = ''; render();
  const setStage = n => { if (!S) return; S.stage = n; render(); };
  try {
    const p = S.photo, g = document.createElement('canvas'); g.width = p.w; g.height = p.h;
    const gc = g.getContext('2d'); gc.drawImage(p.canvas, 0, 0);
    drawGuide(gc, p.w, p.h, S.items, pinsOf);
    const base = { cfg: { room: S.input.room, style: S.input.style, len: S.input.len, wid: S.input.wid, hei: S.input.hei },
      items: S.items.map(it => ({ slot: it.slot, vid: it.vid, name: it.name, kind: it.kind, qty: it.qty, w: it.w, d: it.d, h: it.h, image: it.image })),
      marks: Object.fromEntries(S.items.map(it => [it.slot, { pins: pinsOf(it).map(q => ({ x: q.x, y: q.y, dir: q.dir })) }])) };
    setTimeout(() => S && S.busy === ctl && S.stage === 0 && setStage(1), 2500);
    const r = await api({ ...base, action: 'render', photo: toDataUrl(p.canvas, 0.92), guide: toDataUrl(g, 0.9), w: p.w, h: p.h }, ctl.signal);
    if (r.remaining != null) S.remaining = r.remaining;
    setStage(2);
    const loc = await api({ ...base, action: 'locate', url: r.url, exp: r.exp, ticket: r.ticket }, ctl.signal);
    const blob = r.demoBlob || await api({ action: 'image', url: r.url, ...base }, ctl.signal, true);
    setStage(3); await nextFrame();
    const bmp = await createImageBitmap(blob), gcv = document.createElement('canvas'); gcv.width = bmp.width; gcv.height = bmp.height; gcv.getContext('2d').drawImage(bmp, 0, 0);
    // szobavédelem: ugyanaz, mint a próbakörben (c.auto) — a felismert bútorok helye (tágítva) a modell képéből, minden más az eredeti fotóé
    const bySlot = Object.fromEntries((loc.found || []).map(v => [v.slot, v]));
    const zones = S.items.map(it => { const v = bySlot[it.slot]; return v && v.found !== false ? boxOf(boxFrom(v)) : null; }).filter(Boolean);
    let out = gcv, protectedOk = false;
    if (zones.length) { const pr = protectRoom(rgbOf(p.canvas), rgbOf(gcv), zones, {}); if (pr.aspectOk) { out = canvasOf(pr.img); protectedOk = true; } }
    // számozott karikák a felismert bútorok közepén (ugyanígy, mint a próbakör eredményoldalán)
    const circles = [], missing = [];
    S.items.forEach(it => { const v = bySlot[it.slot], b = v && v.found !== false ? boxFrom(v) : null;
      if (Array.isArray(b) && b.length === 4 && b.every(Number.isFinite)) { const c = b.map(z => Math.max(0, Math.min(1, z))); circles.push({ no: it.no, hex: it.hex, name: it.name, x: (c[0] + c[2]) / 2, y: (c[1] + c[3]) / 2 }); }
      else missing.push(it.slot); });
    const png = await new Promise(res => out.toBlob(res, 'image/png'));
    if (!S || S.busy !== ctl) return;
    if (S.result) URL.revokeObjectURL(S.result.url);
    S.result = { url: URL.createObjectURL(png), canvas: out, circles, missing, protectedOk };
    S.busy = null; S.step = 3; render();
    if (!reduced()) document.getElementById('lvStage')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (e) {
    if (!S) return;
    S.busy = null; S.step = 1;
    S.err = e.name === 'AbortError' ? '' : T.err[e.code] || T.err.gen;
    render();
  }
}
// letöltés: a kép a karikákkal együtt (ha be vannak kapcsolva)
function download() {
  const src = S.result.canvas, c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
  const g = c.getContext('2d'); g.drawImage(src, 0, 0);
  if (S.marks) { const R = Math.max(14, Math.round(c.width / 60));
    S.result.circles.forEach(m => { const x = m.x * c.width, y = m.y * c.height;
      g.beginPath(); g.arc(x, y, R, 0, 7); g.fillStyle = m.hex; g.fill(); g.lineWidth = Math.max(3, R / 5); g.strokeStyle = '#fff'; g.stroke();
      g.font = '800 ' + Math.round(R * 1.1) + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(String(m.no), x, y + 1); }); }
  c.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'dreamr-latvanyterv.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, 'image/png');
}

// ---------- helyi próba (?latvany=demo, csak localhoston): a szerver utánzata, semmi nem megy ki a gépről ----------
async function demoApi(body, signal) {
  const wait = ms => new Promise((res, rej) => { const t = setTimeout(res, ms); signal?.addEventListener('abort', () => { clearTimeout(t); rej(Object.assign(new Error('abort'), { name: 'AbortError' })); }); });
  if (body.action === 'render') {
    await wait(2500);
    // „generált kép”: a fotó 1,5-szeres méretben, a jelölőkön egyszerű bútortömbökkel, és kicsit átszínezve mindenhol (a szobavédelem ezt állítja vissza)
    const p = S.photo, c = document.createElement('canvas'); c.width = Math.round(p.w * 1.5); c.height = Math.round(p.h * 1.5);
    const g = c.getContext('2d'); g.filter = 'hue-rotate(25deg) saturate(1.3)'; g.drawImage(p.canvas, 0, 0, c.width, c.height); g.filter = 'none';
    S.items.forEach(it => pinsOf(it).forEach(q => { const bw = Math.min(0.3, it.w / 900) * c.width, bh = Math.min(0.25, it.d / 700) * c.height;
      g.fillStyle = isRug(it) ? 'rgba(233,225,211,.9)' : it.hex; g.globalAlpha = isRug(it) ? 1 : 0.75; g.fillRect(q.x * c.width - bw / 2, q.y * c.height - bh / 2, bw, bh); g.globalAlpha = 1; }));
    const demoBlob = await new Promise(r => c.toBlob(r, 'image/png'));
    return { url: 'demo', exp: Date.now() + 1e6, ticket: 'demo', remaining: 4, demoBlob };
  }
  if (body.action === 'locate') {
    await wait(1500);
    return { found: S.items.map(it => { const ps = pinsOf(it); const xs = ps.map(q => q.x), ys = ps.map(q => q.y), bw = Math.min(0.3, it.w / 900) / 2, bh = Math.min(0.25, it.d / 700) / 2;
      return { slot: it.slot, found: true, score: 4, box_2d: [Math.min(...ys) - bh, Math.min(...xs) - bw, Math.max(...ys) + bh, Math.max(...xs) + bw].map((v, i) => Math.round(Math.max(0, Math.min(1, v)) * 1000)) }; }) };
  }
  throw new Error('demo');
}

window.DRLatvany = { available, open, demo: DEMO };
document.dispatchEvent(new CustomEvent('dreamr-latvany-ready'));
