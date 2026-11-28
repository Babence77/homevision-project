# Fiók, felhőmentés és AI — bekapcsolási feltételek

Az első kiadás ezek **nélkül** indul (2026. november 28-i döntés; `cloud.js`: `DRFeatures = { cloud: false, ai: false }`).
Ez a lista azt rögzíti, mi kell ahhoz, hogy később biztonságosan bekapcsolhatók legyenek. Egy pont sem hagyható ki.

## Most, a kikapcsolt állapot tisztán tartásához (Bence, Supabase-felület)
A felület elrejtése nem elég: amíg a szerveroldal él, azt közvetlenül is el lehet érni.
- [ ] **A Supabase-projekt állapota:** a `cloud.js`-ben szereplő projekt címe (`bawqlphksmkgmwnmbcqi.supabase.co`) **nem létezik** (DNS, 2026-11-28). Ha a projekt még megvan, szüneteltetve vagy más címen, ellenőrizd az alábbiakat. Ha törölve lett, ezzel a résszel nincs teendő.
- [ ] Ha a projekt él:
  - kapcsold ki az új regisztrációt (Authentication → Sign In / Providers → „Allow new users to sign up” ki);
  - a `render` Edge Function-t töröld, vagy töröld a `REPLICATE_API_TOKEN` titkot. Enélkül bárki, akinek fiókja van, közvetlenül generáltathat képet a költségedre.

## Fiók és felhőmentés bekapcsolása (7. szakasz S02–S05)
1. **Projekt:** élő Supabase-projekt; a `cloud.js`-ben a címe és a **publikus** (publishable) kulcsa. Titkos kulcs soha nem kerülhet a kliensbe; ezt a `test/security.test.mjs` őrzi.
2. **Adatbázis:** futtasd a `supabase-setup.sql`-t. Ez többször is futtatható. A szabályai:
   - mindenki csak a saját sorát olvashatja, írhatja és törölheti;
   - a sor gazdája az `auth.uid()`;
   - vendég (anon) semmit nem érhet el;
   - a mentés mérete korlátozott.
3. **Jogosultsági próba (S02 „kész” feltétele):**
   1. Hozz létre két tesztfiókot (A és B) saját e-mail-címekkel.
   2. Futtasd:
      ```
      DREAMR_TEST_A_EMAIL=… DREAMR_TEST_A_PASS=… DREAMR_TEST_B_EMAIL=… DREAMR_TEST_B_PASS=… node tools/rls-check.mjs
      ```
   3. Minden sornak „MEGFELELT”-nek kell lennie. A jelszavakat ne írd a chatbe vagy fájlba, csak a parancssorba.
4. **Belépési módok (S03):** csak az maradjon bekapcsolva, amit vállalsz és kipróbáltál.
   - Javaslat: **e-mail + jelszó**, megerősítő levéllel, és **e-mailes link** (varázslink). A Google-belépés maradjon ki, amíg nincs beállítva.
   - Supabase → Authentication → URL Configuration: a „Site URL” és a „Redirect URLs” csak a `https://babence77.github.io/homevision-project/` legyen.
   - **Saját levélküldő (SMTP)** szükséges. A Supabase beépített levélküldője erősen korlátozott, éles használatra nem alkalmas.
   - **Próbák, amiket valódi postafiókkal kell igazolni:**
     - regisztráció és a megerősítő levél megérkezése;
     - e-mailes link belépés;
     - lejárt link (érthető üzenet);
     - kijelentkezés;
     - újratöltés belépve.
5. **Kód (fejlesztő):**
   - Az `index.html`-be vissza kell tenni a Supabase-könyvtárat **rögzített verzióval** (nem `@2`). A CSP `connect-src` és `script-src` részébe fel kell venni a projekt címét.
   - Állítsd `DRFeatures.cloud = true`-ra.
   - **Több eszköz, ütköző mentés (S04):** a mostani felhőmentés a teljes listát írja felül („az utolsó mentés nyer”). Két eszköz párhuzamos használatakor adat veszhet el. Bekapcsolás előtt ezt meg kell oldani: szobánkénti mentés és időbélyeg, vagy összefésülés törlésjelekkel.
   - **Fióktörlés (S05):** a felhasználó törölhesse a fiókját és a felhőben lévő adatait. Ehhez szerveroldali függvény kell (a fiók törlése a service role kulccsal), a felületen gombbal.
   - Sikertelen felhőmentés: üzenetet ad („a terved ezen az eszközön mentve van”), sikerüzenetet nem. Ez már kész a `cloud.js`-ben.
6. **Tájékoztató:** a `docs/adatkezeles/tajekoztato-tervezet.md` kiegészítése (e-mail, név, belépési napló, Supabase mint adatfeldolgozó, megőrzés, fióktörlés), szakértői jóváhagyással, **a bekapcsolás előtt**.

## AI-látványterv bekapcsolása (8. szakasz I02–I06)
Előfeltétel: a fiók (fent).
1. **Adatút (I02):** a gomb mellett egyértelmű szöveg álljon arról, hogy a 3D-nézet képe a Replicate-hez (USA) kerül, meddig tárolják, és hogyan törölhető. Valódi lakásfotó feltöltése **külön döntés**, ma nincs ilyen funkció.
2. **Jogosultság és keret (I03):**
   - futtasd a `supabase-ai-setup.sql`-t;
   - a `render` függvény már tartalmazza: atomi foglalás, napi limit felhasználónként, havi összesített plafon, képméret-korlát, szűk CORS;
   - Supabase Secrets: `REPLICATE_API_TOKEN`, `ALLOWED_ORIGINS`, `AI_DAILY_LIMIT`, `AI_MONTHLY_TOTAL`;
   - **Próba:** párhuzamos kattintás (pl. 10 egyidejű kérés), ami nem lépheti túl a limitet.
3. **Hiba és várakozás (I04):**
   - a szerver 90 mp-es időkorláttal fut, a sikertelen generálás visszaadja a foglalást, és a szolgáltató hibarészletei nem mennek ki;
   - a felületen még kell: folyamatjelzés, megszakítás gomb, és érthető hibaszöveg a böngésző felugró ablakai (`alert`) helyett.
4. **Látvány és termékadat elválasztása (I05):** az AI-kép felirata „illusztráció”. A méret, a bolti változat, a darabszám és az ajánlat mindig a katalógusból jön; ezt a jelenlegi kód így is kezeli.
5. **Bizonyítás és költség (I06):**
   - Próbák: eltérő szobák, hibás kérés, elért limit, visszavont munkamenet, szolgáltatói kiesés.
   - A költséget a Replicate aktuális árlistájából kell kiszámolni (a FLUX Kontext Pro képenkénti ára). Példa: napi 5 kép/felhasználó mellett egy nagyon aktív felhasználó havi legfeljebb ~150 képet generál. A `AI_MONTHLY_TOTAL` adja a teljes havi plafont.
   - **Bence fogadja el a minőséget és a költségplafont.** Ha nem, AI nélkül maradunk.
