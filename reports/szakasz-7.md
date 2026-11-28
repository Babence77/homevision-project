# 7. szakasz — Adatvédelem, fiókok és biztonság

Állapot: 2026. november 28.  ·  Munkaág: `fejlesztes/7-adatvedelem`
**Döntés (Bence, 2026-11-28):** az első kiadás **fiók és felhőmentés nélkül** indul. A felhős kód megmarad, kikapcsolva és biztonsági javításokkal; a bekapcsolás feltételei a `docs/adatkezeles/bekapcsolas.md`-ben vannak.

| Feladat | Állapot | Mi kész / mi hiányzik |
|---|---|---|
| S01 Adatok és szolgáltatók leltára | ✅ Kész | `docs/adatkezeles/adatut.md` — méréssel és teszttel egyeztetve; a link nem hordoz személyes adatot |
| S02 Supabase-jogosultságok | ✅ Szabályok és próbaeszköz kész · ⏳ két fiókos próba bekapcsoláskor | SQL megerősítve; `tools/rls-check.mjs`. A projekt címe jelenleg **nem létezik**, élő próba most nem futtatható |
| S03 Belépés és helyreállítás | ✅ Kész (a kikapcsolt ág) | A belépés tisztán kikapcsolva: nincs űrlap, nincs Supabase-kérés. A levélpróbák bekapcsoláskor esedékesek |
| S04 Mentés és adatvesztés | ✅ Kész (helyi mentés) · ⏳ több eszköz bekapcsoláskor | Mentés-visszajelzés, biztonsági mentés fájlba és vissza, piszkozat. A felhős „utolsó nyer” ütközést bekapcsolás előtt meg kell oldani |
| S05 Adatkezelési felület | ✅ Felület kész · ⏳ szakértői ellenőrzés | „Adatkezelés és helyi adatok” ablak, törlés gomb; tájékoztató-tervezet kérdésekkel a szakértőnek |
| S06 Webes biztonság | ✅ Kész | XSS-rések javítva, tisztító szűrő, csak `https` link, CSP, feed-szűrés, szigorúbb AI-függvény |

Tesztek: `node --test test/*.test.mjs` — **101/101** (9 új biztonsági teszt: `test/security.test.mjs`).

---

## Fontos lelet: a Supabase-projekt nem létezik
A `cloud.js`-ben szereplő projekt címe (`bawqlphksmkgmwnmbcqi.supabase.co`) a DNS szerint **nem létező tartomány**, miközben a supabase.com elérhető. A projekt valószínűleg törölve lett.
Ezért **az élő oldalon a belépés és a felhőmentés eddig is hibára futott**. A felhő kikapcsolása ezt is rendbe teszi: a belépőoldalon már nincs nem működő űrlap.

## S01 — Leltár
- Adat csak a felhasználó böngészőjében van: mentett szobák, piszkozat, beállítások. Nincs mérés, analitika, hibagyűjtő és süti.
- Szolgáltatók: GitHub Pages, Google Fonts, jsDelivr, és a boltok a termékfotóknál (hivatkozó cím nélkül). **Mérve:** a betöltött hosztok listájával; Supabase felé nem megy kérés.
- **A megosztott link nem hordoz rejtett személyes adatot:**
  - a terv a `#` utáni részben utazik, ezt a böngésző nem küldi el a szervernek;
  - a mezőlista rögzített: név, e-mail és szobanév nincs benne;
  - az árpillanatkép linkek nélkül megy;
  - teszt őrzi.
- Egy korábbi bejelentkezés tokenje (`sb-…-auth-token`) a felhasználó böngészőjében maradhatott. A törlés gomb ezt is eltávolítja.

## S02 — Jogosultságok
- `supabase-setup.sql` (többször futtatható):
  - mindenki csak a saját sorát **olvashatja, szúrhatja be, módosíthatja és törölheti** (eddig törlés nem volt);
  - a módosításnál is van `with check`;
  - a sor gazdája alapértelmezésben `auth.uid()`;
  - `force row level security`, a vendég (anon) minden jogát visszavontam;
  - a mentés mérete korlátozott.
- Hiba: a régi SQL-fájl első sora sérült volt („Sikerü-- …”), így futtatva szintaktikai hibát adott volna. Javítva.
- A kliensben csak a publikus kulcs van, ezt teszt őrzi. Az adatbázis nem bízik a kliens által küldött azonosítóban.
- `tools/rls-check.mjs`:
  - vendégpróba: olvasás és írási kísérlet;
  - két fiókos próba (a „B” fiók nem olvassa, nem módosítja és nem törli az „A” fiók mentését, és nem hozhat létre sort „A” nevében), a végén takarít.
  - **Most nem futtatható**, mert a projekt nem létezik; ezt az eszköz érthetően jelzi.

## S03 — Belépés
- `cloud.js`: `DRFeatures = { cloud: false, ai: false }`. Kikapcsolva a modul semmit nem tölt be (a Supabase-könyvtár sem töltődik le) és semmit nem küld.
- A belépőoldalon ez áll: „Fiók nélkül használható: a terveid ezen az eszközön maradnak, linkkel megoszthatók, és biztonsági mentésként letölthetők.” A fiók gomb rejtett.
- A szerveroldal még élhet. Ha a projekt megvan, a teendők (regisztráció tiltása, AI-függvény vagy -kulcs törlése) a `bekapcsolas.md` elején vannak.

## S04 — Mentés
- A „Házam” mindig mutatja, hol és sikerült-e a mentés: „✓ Mentve ezen az eszközön (15:38)”. Hibánál (privát mód, megtelt tárhely) **nincs sikerüzenet**, helyette figyelmeztetés és a biztonsági mentés felajánlása.
- **Biztonsági mentés letöltése / visszatöltése fájlból.** A visszatöltött fájl nem megbízható bemenet: tisztítva töltődik be, az ismétlődő és a hibás rekord kimarad, a darabszámot kiírja.
- A terv piszkozata (6. szakasz) újratöltés után is megmarad.
- A felhőmentés (bekapcsoláskor) hibánál üzenetet ad: „A felhőmentés nem sikerült — a terved ezen az eszközön mentve van”.
- **Nyitott, bekapcsolás előtt kötelező:** több eszköz és ütköző mentés. A felhő most „az utolsó mentés nyer” elven írja felül a listát.
- **Próba (böngésző):** mentés → „✓ Mentve”; letöltés → `dreamr-hazam-2026-11-28.json`; rosszindulatú fájl visszatöltése → 1 szoba betöltve, 1 hibás kihagyva.

## S05 — Adatkezelési felület
- „Adatkezelés és helyi adatok” a lábléc és a belépőoldal alján. Tartalma:
  - mi van az eszközön;
  - mi van a megosztott linkben;
  - kik a külső szolgáltatók;
  - mit nem csinálunk;
  - **„Helyi adataim törlése”** megerősítéssel. Törli a DREAMR összes adatát ebből a böngészőből, a régi bejelentkezési tokent is. **Próbálva:** utána 0 DREAMR-adat maradt.
- Nincs olyan mérés, ami engedély nélkül indulhatna, mert mérés egyáltalán nincs.
- `docs/adatkezeles/tajekoztato-tervezet.md`: a tájékoztató tervezete **6 konkrét kérdéssel a szakértőnek**: adatkezelő személye, a helyi tár és a hozzájárulás, Google Fonts, GitHub Pages, termékfotók, impresszum.
- **Szakértő kell:** a „Kész, ha” feltétel szerint a felület, a beállítások és a tájékoztató egyezését szakértőnek kell igazolnia.

## S06 — Webes biztonság
**Talált rések (mind javítva, teszt őrzi):**
1. **XSS a megosztott linken át:** a látványszín (`itemColors`) nyersen került egy attribútumba (`value="…"`) és az SVG-be. Egy rosszindulatú link kódot futtathatott volna annál, aki megnyitja.
2. **XSS a mentett szobákon át:** a szoba stíluscímkéje, mérete és összege nyersen került a „Házam” listába. Fájlból vagy felhőből érkező rekordnál ez rés.
3. **Nyers terméknév** a terméklistában, a színválasztó feliratában, a „Házam” nyomtatásában és az összegzés nyitott tételeinél.
4. **`javascript:` link** átjuthatott volna (az `escapeHtml` ezt nem szűri).

**Javítások:**
- **Tisztító szűrő** (`DRCatalog.sanitizePlan`): minden kívülről jövő terv (link, helyi mentés, fájl, felhő) ezen megy át.
  - Csak ismert mező és érték marad; a számok tartományba kerülnek.
  - A szín csak `#rrggbb`, a link csak `https` lehet.
  - A prototípus-szennyezés kizárva. A túl hosszú link nem dolgozódik fel.
- `safeUrl`: minden külső linkre és képre. `escapeHtml`: minden külső szövegre.
- **Feed:** HTML-jelölést vagy szkriptet tartalmazó terméknév karanténba kerül.
- **CSP** (tartalombiztonsági szabály):
  - kód csak a saját oldalról és a jsDelivr-ről jöhet;
  - nincs inline szkript (az importmap hash-sel engedélyezett, a két `onclick` eseménykezelőbe került);
  - `object-src 'none'`, `base-uri 'self'`.

  **Próbálva:** a 3D, a betűk és a képek működnek, nincs konzolhiba.
- **AI-függvény** (kikapcsolva, de élesíthető állapotban):
  - **atomi keretfoglalás:** eddig két egyidejű kattintással megkerülhető volt a napi limit;
  - havi összesített plafon;
  - szűk CORS (eddig `*` volt);
  - a szolgáltató hibarészletei nem mennek ki;
  - időkorlát; a sikertelen kérés nem fogyaszt keretet.
- **Függőségek:** three.js 0.160.0 és lz-string 1.5.0, rögzített verziók. A nem rögzített `@supabase/supabase-js@2` betöltése megszűnt. Nincs `package.json`, így npm-függőség sincs. **Javaslat:** a GitHubon a Dependabot riasztások bekapcsolása.

**Próba (böngésző):** rosszindulatú link (szín, méret, ajtó, csere-előzmény, pillanatkép, kihagyott tételek), majd rosszindulatú „Házam”-fájl. **Nem futott kód és nem került be idegen elem**, a terv rendben betöltődött.

---

### Nyitott akadályok
- **Szakértő:** a tájékoztató és a felület ellenőrzése (S05 lezárásához).
- **Fiók bekapcsolásakor** (nem az első kiadás része):
  - élő projekt;
  - két fiókos jogosultsági próba;
  - levélpróbák saját SMTP-vel;
  - több eszközös ütközés kezelése;
  - fióktörlés.
- **Bence, most:** ha a Supabase-projekt még megvan valahol, a `bekapcsolas.md` elején lévő két pont: a regisztráció tiltása és az AI-kulcs törlése.
