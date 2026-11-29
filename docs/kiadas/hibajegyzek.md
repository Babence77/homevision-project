# Kiadási hibajegyzék (9. szakasz, T06)

Állapot: 2026. november 28. · kiadási jelölt: a `fejlesztes/9-teszteles` ág (PR) — beolvasztás után ez a `main`.

**Súlyok**
- **P0** — adatvesztés, téves ár/termék a vásárlásnál, biztonsági rés, használhatatlan fő funkció. Kiadás előtt javítandó.
- **P1** — a vállalt körben a felhasználót félrevezeti vagy jelentősen akadályozza. Kiadás előtt javítandó, vagy kifejezett döntéssel P2-re sorolható.
- **P2** — kisebb hiba vagy korlát, elfogadható kerülőúttal. Hatás, felelős, kerülőút és határidő kell hozzá.

## Ebben a szakaszban talált és javított hibák

| # | Súly | Hiba | Hol derült ki | Javítás | Bizonyíték |
|---|---|---|---|---|---|
| H-01 | **P1** | A megosztott link nem vitte a **boltszűrőt**. Pl. „csak JYSK” tervnél a címzett az összes bolt termékeit és más végösszeget látott (116 930 Ft helyett 316 310 Ft). A „Házam”-mentés ugyanígy. | T02 útpróba (J03, J08) | A boltszűrő a terv része: mentés, megosztás, betöltés; a tisztító csak ismert boltot enged. Régi link = minden bolt (mint eddig). | `reports/utak-2026-11-28.json` (10/10), `test/regression.test.mjs` |
| H-02 | **P1** | **Lejárt akció** frissként jelenhetett meg, ha a napi árfrissítés kimaradt (az akció vége nem számított). | T05 átnézés | A lejárt akciós ár „elavult” és bizonytalan; felirat: „Az akció … után lejárt — az ár változhatott”. Végösszegnél „*” és nyitott tétel. | `test/regression.test.mjs` (T05) |
| H-03 | P2 | A **3D-könyvtár** (three.js, ~290 KB tömörítve) minden betöltéskor letöltődött, akkor is, ha a 3D-t senki nem nyitja meg. | T04 mérés | Csak a 3D-gomb közelében / kattintásra töltődik. | `reports/szakasz-9.md` T04 |
| H-04 | P2 | A szkriptek **egymás után** töltődtek le (lassú hálózaton +1,2 mp). | T04 mérés | `defer` (a sorrend megmarad) + az `app.js` előtöltése. | lassú 4G: 2,8 mp → 1,6 mp |
| H-05 | — | A mintavevő téves riasztása (NYMÅNE: a kapcsolódó izzó rendelési egységét a lámpáénak olvasta). Nem adat- és nem felülethiba. | T05 | A mintavevő csak a fő termék szövegét nézi. | `reports/vegso-mintavetel.md` |

**Nyitott P0: nincs. Nyitott P1: nincs** a kód- és adathibák között. A kiadáshoz szükséges, de nem fejlesztői teendőket (eszközpróba, szakértő) lent, a „Kiadási feltételek” alatt soroltam fel.

## Nyitott P2 tételek (elfogadásra)

| # | Hiba / korlát | Hatás | Kerülőút | Felelős | Határidő |
|---|---|---|---|---|---|
| H-06 | **Mömax és Möbelix** árai nem ellenőrizhetők (robotszűrő; nem kerüljük meg). | 7 tétel ára „nem ellenőrzött”; a felület így jelöli, a végösszeg „+ ismeretlen”. | A felhasználó a bolt oldalán ellenőrzi (link a tételnél). Végleges megoldás: partneri feed (4. szakasz). | Bence (partnerkapcsolat) | partnerkeresés indulásakor |
| H-07 | **Érintés az alaprajzon:** az alaprajz (`touch-action:none`) a húzáshoz elnyeli az érintést; telefonon az alaprajzon kezdett görgetés nem görgeti az oldalt. | Telefonon az alaprajz 276 × 227 px; körülötte lehet görgetni. Valódi eszközön még nem igazolt. | Görgetés az alaprajz mellett. Ha a próba zavarónak találja: csak a bútorok kapjanak `touch-action:none`-t, ez P1 lesz. | Bence (T03 próba) → fejlesztő | az eszközpróbán |
| H-08 | **Érintési célterületek:** 375 px-en 62 vezérlő kisebb 44 px-nél (jellemzően 40–42 px, a jelölőnégyzet 20 px). A 6. szakasz jelentése 44 px-et írt; a mérés szerint ez nem mindenhol teljesül. | A WCAG 2.2 AA szintet (24 px) teljesíti, a 44 px-es ajánlást nem. | — | fejlesztő | 10. szakasz |
| H-09 | **5 megszűnt termék** a katalógusban (VISKAFORS, VEJEN, MALM, NORDVIKEN, KULLEN). | Nem kerülnek ajánlásba; régi mentett tervben „megszűnt” jelzéssel és csereajánlattal látszanak. | — (helyesen kezelt) | fejlesztő | katalógus-karbantartáskor |
| H-10 | Régebbi böngészőkben (Safari < 16.2, Firefox < 113) a `color-mix()` színkeverés nem működik; Safari < 16.4-en a 3D helyett az egyszerű nézet fut. | Kisebb színeltérés; egyszerűbb 3D. | — | — | elfogadva (a vállalt kör felett) |
| H-11 | A betűtípusok a **Google Fonts**-ról jönnek (181 KB, külső szolgáltató). | Az indulási adat fele; adatvédelmi kérdés (szakértői kérdéslista 3. pont). | — | szakértő → fejlesztő | a szakértői válasz után |

## Kiadási feltételek, amelyek nem kódhibák
- [ ] **T03 eszközpróba** valódi Safari, Firefox, Android és iPhone eszközön: `docs/kiadas/eszkozproba.md`. Blokkoló hiba → P0/P1 ide.
- [ ] **T04 valódi mobilos mérés** (PageSpeed Insights mobil vagy saját telefon): `reports/szakasz-9.md` → T04.
- [ ] **Szakértő:** adatkezelési tájékoztató (7. szakasz, S05).
- [ ] **Döntés:** „prototípus” felirat és `noindex` — a korábbi döntés szerint „hamarosan”.
- [ ] **Döntés:** bolti termékfotók felhasználási engedélye (korábbi nyitott döntés).

## Elfogadás
Ellenőrizte: __________ · Dátum: __________ · A P2 tételeket elfogadom: [ ]
