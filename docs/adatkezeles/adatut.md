# DREAMR — adatok és szolgáltatók leltára (7. szakasz, S01)

Állapot: 2026. november 28. · az **első kiadás** működése szerint (fiók, felhőmentés és AI-látványterv **kikapcsolva**, `cloud.js`: `DRFeatures = { cloud: false, ai: false }`).
A leltár a kódból és böngészős méréssel készült: a betöltött erőforrások hosztjai a saját oldal, `fonts.googleapis.com`, `cdn.jsdelivr.net` és a termékfotók boltjai (`www.ikea.com`, `cdn3.jysk.com`, …); a betűfájlok a `fonts.gstatic.com`-ról jönnek (a mérésben a böngésző gyorsítótárából). Supabase felé **nem** megy kérés.

## 1. Milyen adat keletkezik, és hol van

| Adat | Hol tárolódik | Ki fér hozzá | Meddig | Személyes? |
|---|---|---|---|---|
| A „Házam” mentett szobái (szoba, méret, termékazonosítók, elrendezés, keret, a felhasználó által adott szobanév) | a böngésző helyi tárában (`homevision_house_v1`) | csak az adott böngésző | amíg a felhasználó nem törli (gomb: „Helyi adataim törlése”) vagy a böngésző nem üríti | a szobanév szabad szöveg — a felhasználó beírhat bármit |
| A legutóbbi terv piszkozata | helyi tár (`dreamr-draft`) | csak az adott böngésző | felülíródik; törölhető | nem |
| Útmutató állapota, téma, szállítási mód, díjzóna | helyi tár (`dreamr-guide`, `dreamr-theme`, `dreamr-fulfillment`, `dreamr-zone`) | csak az adott böngésző | törölhető | nem |
| Korábbi bejelentkezés tokenje (ha valaki a felhős időszakban belépett) | helyi tár (`sb-…-auth-token`) | csak az adott böngésző | a „Helyi adataim törlése” ezt is törli | igen (fiókazonosító) — a felhő kikapcsolása után már nem használjuk |
| Kiadásváltás jelzője (10. szakasz, O03) | munkamenet-tár (`sessionStorage`: `dreamr-reload`) — csak a kiadásazonosítók, pl. `html:dreamr-v15/…` | csak az adott böngészőlap | a lap bezárásáig | nem |
| Biztonsági mentés fájlja | a felhasználó gépén (letöltés) | aki a fájlt birtokolja | a felhasználó dönt | a szobanév miatt lehet |
| **Megosztott link** | a link `#c=` része — a böngésző nem küldi el a szervernek | aki a linket megkapja | ameddig a link létezik | **nem**: a tartalma rögzített mezőkből áll (szoba, stílus, méret, falszín, keret, darabszám, látványszín, termékazonosítók, elrendezés, ajtó, zárolás, csere-előzmény, árpillanatkép linkek nélkül); név, e-mail, szobanév **nincs** benne — teszt őrzi (`test/security.test.mjs`) |
| PDF / bevásárlólista | a felhasználó nyomtatója / PDF-fájlja | a felhasználó | a felhasználó dönt | nem |
| Mérés, látogatottság, hibanapló | **nincs** (sem analitika, sem hibagyűjtő szolgáltatás; a hibák csak a böngésző konzoljában) | — | — | — |
| Sütik | **nincs** saját süti | — | — | — |

## 2. Külső szolgáltatók (az oldal használatakor technikai adatot kapnak)

| Szolgáltató | Mire kell | Mit kap | Megjegyzés |
|---|---|---|---|
| GitHub Pages (GitHub, Inc.) | a weboldal kiszolgálása | IP-cím, böngészőadatok, kért oldal (a `#` utáni rész **nem**) | a GitHub saját naplózási szabályai szerint |
| Google Fonts (Google) | betűtípusok (Cormorant Garamond, Manrope) | IP-cím, böngészőadatok | **döntés a szakértőnek**: a betűk saját tárhelyről is kiszolgálhatók, így ez a továbbítás megszűnik |
| jsDelivr | a 3D-nézet (three.js 0.160.0) és a link-tömörítés (lz-string 1.5.0) könyvtára | IP-cím, böngészőadatok | rögzített verziók |
| IKEA, JYSK, Mömax, Möbelix | a termékfotók megjelenítése; a bolt oldala kattintásra | IP-cím, böngészőadatok — hivatkozó cím **nélkül** (`referrerpolicy="no-referrer"`) | kattintás után a bolt saját adatkezelése érvényes |
| GitHub Actions | a napi árfrissítés és feedimport (szerveroldali) | nincs felhasználói adat | csak nyilvános termékoldalak |

## 3. Kikapcsolt részek (későbbi kiadás) — bekapcsoláskor ezek is a leltárba kerülnek

| Rész | Adat | Szolgáltató | Állapot |
|---|---|---|---|
| Fiók | e-mail-cím, jelszó-hash, név (profiladat), belépési napló | Supabase (Auth) | kikapcsolva; **a projekt címe jelenleg nem is létezik** (DNS: nem létező tartomány) |
| Felhőmentés | a „Házam” teljes listája JSON-ként | Supabase (Postgres, `houses` tábla, soronkénti jogosultsággal) | kikapcsolva |
| AI-látványterv | a 3D-nézet képe (JPEG) + angol szöveges utasítás; a kész kép linkje | Supabase Edge Function → Replicate (USA, FLUX Kontext Pro) | kikapcsolva (8. szakasz, I01) |
| AI-keret | felhasználó + nap + darabszám | Supabase (`ai_renders`) | kikapcsolva |

## 4. Ellenőrzés: a dokumentált adatút = a tényleges működés
- **Mérve (böngésző):** a betöltött erőforrások hosztjai: a saját oldal, `fonts.googleapis.com`, `cdn.jsdelivr.net`, és görgetéskor a boltok képei (a betűfájlok a `fonts.gstatic.com`-ról, itt gyorsítótárból). `window.supabase` nincs betöltve, `HVCloud.enabled = false`.
- **Teszt:** `test/security.test.mjs`:
  - a megosztott terv mezőlistája rögzített, személyes adat nincs benne;
  - a Supabase-könyvtár nem töltődik be;
  - kliensoldali fájlban nincs titkos kulcs.
- **Tartalombiztonsági szabály (CSP):** az oldal csak a fenti forrásokból tölthet kódot, és csak a saját szerverhez meg a jsDelivr-hez kapcsolódhat. Ha később új szolgáltató kerül be, a CSP is jelezni fogja.
