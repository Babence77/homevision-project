// DREAMR — Supabase jogosultsági próba (7. szakasz, S02)
//
//   Vendég (anon) próba — fiók nélkül, bármikor futtatható:
//     node tools/rls-check.mjs
//   Két tesztfiókos próba — a felhő bekapcsolása előtt KÖTELEZŐ (a fiókokat te hozod létre; a jelszó csak
//   környezeti változóban, sosem a kódban vagy a chatben):
//     DREAMR_TEST_A_EMAIL=... DREAMR_TEST_A_PASS=... DREAMR_TEST_B_EMAIL=... DREAMR_TEST_B_PASS=... node tools/rls-check.mjs
//
// Elvárás: vendég semmit nem olvas és nem ír; „B” nem látja, nem írja felül, nem törli „A” mentését, és nem tud
// „A” nevében sort létrehozni; „A” a saját sorát kezeli. A próba a végén törli a saját próbasorait.
import { readFile } from 'node:fs/promises';

const src = await readFile(new URL('../cloud.js', import.meta.url), 'utf8');
const URL_ = src.match(/SUPABASE_URL\s*=\s*'([^']+)'/)[1], KEY = src.match(/SUPABASE_ANON_KEY\s*=\s*'([^']+)'/)[1];
if (/service_role|sb_secret_/.test(KEY)) { console.error('HIBA: a kliens kulcsa titkos kulcsnak tűnik!'); process.exit(2); }

// a projekt elérhetősége (törölt vagy szüneteltetett projektnél a cím nem oldható fel)
try { await fetch(`${URL_}/auth/v1/health`, { headers: { apikey: KEY } }); }
catch (e) { console.error(`A Supabase-projekt nem érhető el (${URL_}): ${e.cause?.code || e.message}.\nA próba csak élő projekten futtatható — a felhő bekapcsolása előtt hozd létre / indítsd újra a projektet, és frissítsd a cloud.js adatait.`); process.exit(3); }

const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'MEGFELELT ' : 'HIBA      '} ${name}${detail ? ' — ' + detail : ''}`); };
const rest = (path, { token, method = 'GET', body, prefer } = {}) => fetch(`${URL_}/rest/v1/${path}`, {
  method, headers: { apikey: KEY, Authorization: 'Bearer ' + (token || KEY), 'Content-Type': 'application/json', ...(prefer ? { Prefer: prefer } : {}) },
  body: body ? JSON.stringify(body) : undefined }).then(async r => ({ status: r.status, data: await r.json().catch(() => null) }));
const rows = r => Array.isArray(r.data) ? r.data.length : 0;

// ---- vendég ----
for (const table of ['houses', 'ai_renders']) {
  const r = await rest(`${table}?select=*&limit=5`);
  check(`vendég nem olvas: ${table}`, rows(r) === 0, `HTTP ${r.status}, ${rows(r)} sor`);
}
{
  const r = await rest('houses', { method: 'POST', body: { data: [{ probe: 'anon' }] }, prefer: 'return=representation' });
  check('vendég nem ír: houses', r.status >= 400, `HTTP ${r.status}`);
}

// ---- két tesztfiók ----
const env = process.env, A = [env.DREAMR_TEST_A_EMAIL, env.DREAMR_TEST_A_PASS], B = [env.DREAMR_TEST_B_EMAIL, env.DREAMR_TEST_B_PASS];
if (A.every(Boolean) && B.every(Boolean)) {
  const login = async ([email, password]) => {
    const r = await fetch(`${URL_}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
    const d = await r.json(); if (!d.access_token) throw new Error('belépés sikertelen: ' + (d.error_description || d.msg || r.status));
    return { token: d.access_token, id: d.user.id };
  };
  const a = await login(A), b = await login(B), marker = 'rls-probe-' + Date.now();
  const up = await rest('houses', { token: a.token, method: 'POST', body: { user_id: a.id, data: [{ marker }] }, prefer: 'resolution=merge-duplicates,return=representation' });
  check('A menti a saját sorát', up.status < 300, `HTTP ${up.status}`);
  const bRead = await rest(`houses?select=user_id,data&user_id=eq.${a.id}`, { token: b.token });
  check('B nem olvassa A mentését', rows(bRead) === 0, `${rows(bRead)} sor`);
  const bUpd = await rest(`houses?user_id=eq.${a.id}`, { token: b.token, method: 'PATCH', body: { data: [{ hacked: true }] }, prefer: 'return=representation' });
  check('B nem módosítja A mentését', rows(bUpd) === 0, `HTTP ${bUpd.status}, ${rows(bUpd)} sor`);
  const bIns = await rest('houses', { token: b.token, method: 'POST', body: { user_id: a.id, data: [] }, prefer: 'resolution=merge-duplicates,return=representation' });
  check('B nem hoz létre / ír felül sort A nevében', bIns.status >= 400, `HTTP ${bIns.status}`);
  const bDel = await rest(`houses?user_id=eq.${a.id}`, { token: b.token, method: 'DELETE', prefer: 'return=representation' });
  check('B nem törli A mentését', rows(bDel) === 0, `HTTP ${bDel.status}, ${rows(bDel)} sor`);
  const aRead = await rest(`houses?select=data&user_id=eq.${a.id}`, { token: a.token });
  check('A mentése érintetlen', rows(aRead) === 1 && JSON.stringify(aRead.data[0].data).includes(marker));
  const aAi = await rest('ai_renders?select=*', { token: a.token });
  check('bejelentkezve sem olvasható az AI-keret táblája', rows(aAi) === 0, `HTTP ${aAi.status}`);
  const aDel = await rest(`houses?user_id=eq.${a.id}`, { token: a.token, method: 'DELETE', prefer: 'return=representation' });
  check('A törölheti a saját sorát (takarítás)', rows(aDel) === 1, `HTTP ${aDel.status}`);
} else console.log('\n(A két tesztfiókos próba kimaradt: nincs megadva a DREAMR_TEST_A_* / DREAMR_TEST_B_* környezeti változó.)');

const bad = results.filter(r => !r.ok);
console.log(`\n${results.length - bad.length}/${results.length} megfelelt.`);
process.exit(bad.length ? 1 : 0);
