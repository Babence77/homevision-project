// HomeVision AI — felhő-mentés és bejelentkezés (Supabase)
// Ugyanaz a minta, mint a viewer3d.js-nél: külön modul, window.HVCloud hídon
// keresztül beszél az app.js-sel. Ha nincs kitöltve a konfig, a modul alszik,
// és az app pontosan úgy működik, mint eddig (csak localStorage).

// ⬇️ IDE kell a Supabase projekt két adata (Project Settings → API):
const SUPABASE_URL = 'https://bawqlphksmkgmwnmbcqi.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_oyzo5ne7tJxXUfRIeMQKsA_u1IRtL6W'; // publikus kulcs (a biztonságot az RLS adja)
const GOOGLE_LOGIN = false; // true-ra állítani, ha a Supabase-ben már be van állítva a Google provider

// 7–8. szakasz döntése (2026-11-28): az ELSŐ kiadás fiók, felhőmentés és AI-látványterv nélkül indul.
// Kikapcsolt állapotban a modul semmit nem tölt be és semmit nem küld a Supabase-nek; a „Házam” helyben ment.
// Bekapcsolás előtt: docs/adatkezeles/bekapcsolas.md (jogosultsági próba, levelek, tájékoztató, a supabase-js
// rögzített verziójú betöltése az index.html-ben).
window.DRFeatures = Object.freeze({ cloud: false, ai: false });
// „Látványterv saját fotóból” (latvany.js): fiók nélkül, MEGHÍVÓKÓDDAL működik, a saját szerveroldali függvényén át (supabase/functions/latvany).
// A gomb csak meghívókóddal jelenik meg; vészkapcsoló: site.json "disabled": ["latvany"]. Bekapcsolás: docs/ai-latvany/bekapcsolas.md.
window.DRLatvanyEndpoint = SUPABASE_URL + '/functions/v1/latvany';

(function(){
  if (!window.DRFeatures.cloud) return;                                                     // kikapcsolva: alvó mód
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || typeof supabase === 'undefined') return; // konfig nélkül: alvó mód

  const client = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY,{
    auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}
  });
  let user = null;
  let saveTimer = null;

  // --- Bejelentkezés e-mailes "varázslinkkel" (nem kell jelszó!) ---
  async function signIn(email) {
    const { error } = await client.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: location.origin + location.pathname }
    });
    return error ? error.message : null; // null = siker, e-mail elküldve
  }
  async function signOut() {
    clearTimeout(saveTimer);
    const {error}=await client.auth.signOut();
    if(error) throw error;
  }

  // --- Google-belépés (OAuth): a böngésző átmegy a Google-höz, majd visszajön ---
  async function signInGoogle() {
    const { error } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: location.origin + location.pathname }
    });
    return error ? error.message : null;
  }
  // --- Regisztráció / belépés jelszóval; a név a profil része (user_metadata) ---
  async function signUp(email, password, name) {
    const { data, error } = await client.auth.signUp({
      email, password,
      options: { data: { full_name: name }, emailRedirectTo: location.origin + location.pathname }
    });
    if (error) return { error: error.message };
    return { needsConfirm: !data.session }; // true = e-mailben meg kell erősíteni
  }
  async function signInPassword(email, password) {
    const { error } = await client.auth.signInWithPassword({ email, password });
    return error ? error.message : null;
  }

  // --- Felhő-műveletek: a teljes "Házam" lista egyetlen JSON-ként ---
  async function fetchHouse() {
    const { data, error } = await client.from('houses').select('data').maybeSingle();
    if (error) throw error;
    if (!data) return null; // null = még nincs felhő-mentése
    // C06: a rekordok verziózottak (format: 'dreamr-room/2'); a régi, verzió nélküli rekordok a betöltéskor
    // (app.js loadRoom → DRCatalog.migratePlan) vezetődnek át. Értelmezhetetlen tartalom nem töri el az appot.
    return Array.isArray(data.data) ? data.data.filter(r => r && typeof r === 'object' && r.config) : [];
  }
  async function pushHouse(houseArr) {
    if (!user) return;
    const {error}=await client.from('houses').upsert({
      user_id: user.id, data: houseArr, updated_at: new Date().toISOString()
    });
    if(error) throw error;
  }
  // Rövid késleltetéssel mentünk, hogy gyors kattintgatásnál ne menjen
  // minden egyes változásról külön kérés (ezt hívják "debounce"-nak).
  function scheduleSave(houseArr) {
    if (!user) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => pushHouse(houseArr)
      .then(() => { if (window.HVCloud.onSaved) window.HVCloud.onSaved('cloud'); })
      .catch(e => reportError(new Error('A felhőmentés nem sikerült — a terved ezen az eszközön mentve van. (' + (e.message || e) + ')'))), 800);
  }

  // --- AI-látványterv: a szerveroldali Edge Function hívása ---
  // A Replicate-kulcs a szerveren van; innen csak a bejelentkezett
  // felhasználó tokenjével lehet kérni (ezt a szerver ellenőrzi is).
  async function aiRender(image, prompt) {
    const { data: { session } } = await client.auth.getSession();
    if (!session) return { error: 'auth' };
    try {
      const res = await fetch(SUPABASE_URL + '/functions/v1/render', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY,
          Authorization: 'Bearer ' + session.access_token },
        body: JSON.stringify({ image, prompt })
      });
      return await res.json();
    } catch (e) { return { error: 'network' }; }
  }

  // --- Bejelentkezés-figyelés: az app.js-t a callbackeken át értesítjük ---
  function reportError(error){
    console.error('DREAMR cloud:',error);
    if(window.HVCloud.onError) window.HVCloud.onError(error);
  }
  client.auth.onAuthStateChange((_event, session) => {
    user = session ? session.user : null;
    const currentUser=user;
    // Supabase calls this while holding its auth lock; cloud queries must run afterwards.
    setTimeout(()=>{
      if(window.HVCloud.onAuthChange) Promise.resolve(window.HVCloud.onAuthChange(currentUser)).catch(reportError);
    },0);
  });

  window.HVCloud = {
    enabled: true, google: GOOGLE_LOGIN,
    signIn, signOut, signInGoogle, signUp, signInPassword, fetchHouse, pushHouse, scheduleSave, aiRender,
    getUser: () => user,
    onAuthChange: null // az app.js állítja be
  };
  window.HVCloud.ready=client.auth.getSession().then(({data,error})=>{
    if(error) throw error;
    user=data.session?data.session.user:null;
    return user;
  });
})();
if (!window.HVCloud) window.HVCloud = { enabled: false };
