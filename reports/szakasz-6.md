# 6. szakasz — Egyszerű és érthető felület

Állapot: 2026. november 28.  ·  Munkaág: `fejlesztes/6-felulet`

| Feladat | Állapot | Mi kész / mi hiányzik |
|---|---|---|
| U01 Végigvezetett első használat | ✅ Kész · ⏳ valódi felhasználói próba | Lépéssáv és útmutató; a TV-kérdés az alaprajzban. A „segítség nélkül eljut” feltételhez valódi új felhasználókkal kell kipróbálni (forgatókönyv lent). |
| U02 Valósághű termékkártyák | ✅ Kész | bolti változat + cikkszám, „Bolti fotó”, kért → megveendő, a szín jelentése |
| U03 Mobil és érintés | ✅ Kész | 360 px és fekvő tájolás görgetés nélkül, 44 px-es célterületek, gombos mozgatás |
| U04 Billentyűzet és olvashatóság | ✅ Kész | gombok, fókusz, modális ablakok, kontraszt, hibajelzés, nem csak színnel jelzett állapot |
| U05 Hibák és üres állapotok | ✅ Kész | betöltési hiba, offline, élő árak hibája, kis szoba, hibás méret, piszkozat |
| U06 PDF és megosztás | ✅ Kész | változat, bolt, mennyiség, feltételek, dátum, linkek; a megosztás megmutatja, mit oszt meg |

Tesztek: `node --test test/*.test.mjs` — **92/92** (7 új felületi teszt: `test/ui.test.mjs`).
Böngészős próba: 360 × 780 (álló), 740 × 360 (fekvő), 1280 × 800 (asztali), magyarul és angolul.

---

## U01 — Végigvezetett első használat
**Kész, ha:** új felhasználó segítség nélkül eljut egy értelmezhető összeállításig.
- A tervező öt lépésre rendeződött, a sorrend a feladat szerint: **1 Szoba** (típus és méret) → **2 Stílus** → **3 Keret** → **4 Összeállítás** → **5 Vásárlás**.
  - A lépéssáv telefonon is a képernyő tetején marad. Jelzi az aktuális lépést, és ✓ jelet tesz a késznek (nem csak színnel).
  - Bármelyik lépésre vissza lehet ugrani.
- **Útmutató kártya:** az aktuális lépés egy mondatban, „Kész, tovább →” gombbal, ami a következő részhez görget, és oda teszi a fókuszt. Elrejthető.
- A lépés magától „kész” lesz, ha a felhasználó használja (méretet ír, stílust választ, keretet állít, a listában cserél).
- **TV-elhelyezés:** eddig a nappali megnyitásakor egy felugró ablak **letiltotta az egész felületet**, mielőtt a felhasználó bármit látott volna.
  - Most az alaprajz fölött kérdez rá („📺 Hol lesz a TV? Állványon / Falra szerelve — később is átállítható”).
  - Csak akkor jelenik meg, ha van TV a tervben.
  - Utána egy gombbal váltható.

## U02 — Valósághű termékkártyák
**Kész, ha:** a felhasználó nem téveszti össze a fotót, a látványtervi színt és a megvehető változatot.

| Mit lát | Hogyan |
|---|---|
| bolti változat | „Bolti változat: ÄPPLARYD 3 személyes kanapé - Lejde világosszürke · cikkszám 305.062.39”; ha a bolti név nincs ellenőrizve, ezt is kiírja |
| fotó | „Bolti fotó” címke a valódi képen; ha a kép nem tölthető be, „Nincs ellenőrzött termékfotó” (a címke eltűnik) |
| mennyiség | mindig: „Kért: 4 → megveendő: 1 csomag (4 db)”; ha kevesebb fér el, külön jelzés |
| szín | „Szín a tervben” + „Csak a terv színe. Megvehető: szürke (bolti adat)” — vagy „a megvehető színt a termékoldalon nézd meg” |
| ár és frissesség | a korábbi „Ár ellenőrizve: …” / „elavult” / „nem ellenőrzött” jelzés |
| bolti link | „Megnézem a boltban →”, a képernyőolvasónak: „… megnyitása a(z) IKEA oldalán (új lapon)” |

## U03 — Mobil és érintés
**Kész, ha:** 360 px szélességnél nincs szükségtelen vízszintes görgetés, és minden fő művelet elérhető.
- **Mérve:** 360 px-en a dokumentum szélessége 360 (nincs vízszintes görgetés); fekvő tájolásban (740×360) 740. A díszítő elemek levágva, nem görgethetők.
- Érintőképernyőn (`pointer:coarse`) a gombok legalább 44 px magasak, a ± és ◀ ▶ gombok 40 px-esek.
- **Érintés nélküli mozgatás:** koppints a bútorra (vagy Enter), és megjelenik a ← ↑ ↓ → (10 cm) és a ↻ (forgatás) gomb. Ugyanaz a szabály érvényes, mint húzásnál (fal, ütközés, ajtó).
- Fekvő, alacsony képernyőn a felső sáv nem ragad, hogy ne vegye el a helyet.

## U04 — Billentyűzet és olvashatóság
**Kész, ha:** a fő út egér nélkül bejárható, a fókusz nem vész el, és az ablakok bezárhatók.
- A szoba- és stílusfülek, a színkártyák, a boltchipek és az árösszehasonlító sorok `div`/`span` helyett **valódi gombok**, `aria-pressed` állapottal és ✓ jellel (nem csak szín).
- **Alaprajz billentyűzettel:** Tab a bútorra; Enter kijelöl; a nyilak 10 cm-rel (Shift-tel 1 cm-rel) mozgatnak; R forgat; Esc elenged. A képernyőolvasó a bútor nevét és a kezelést mondja.
- **Modális ablakok** (új `a11y.js`, minden ablakra):
  - megnyitáskor a fókusz bekerül;
  - Tab nem lép ki, Esc bezár;
  - a háttér addig nem elérhető;
  - bezáráskor a fókusz visszatér a megnyitó gombra.
- **Újrarajzoláskor a fókusz megmarad** ugyanazon a vezérlőn (eddig minden kattintás után elveszett).
- Látható fókuszkeret (`:focus-visible`).
- **Kontraszt:** a világos mód állapotszínei (arany felirat, figyelmeztetés, hiba, siker) 3,95–4,30:1 helyett **5,1–5,3:1** a saját halvány hátterükön. Teszt őrzi.
- **Hibajelzés a méretmezőknél:** `aria-invalid`, piros keret és szöveges üzenet. Hibás bevitelnél a terv nem ürül ki: az utolsó érvényes értékkel számol, és ezt ki is írja.
- Hiba: a `hidden` attribútumot több helyen felülírta egy `display` stílus, így rejtettnek szánt elem látszott. Egy általános szabállyal javítva.

## U05 — Hibák és üres állapotok
**Kész, ha:** nincs végtelen betöltés vagy üres fehér képernyő, és a bevitt adatok megmaradnak.

| Helyzet | Mit lát a felhasználó |
|---|---|
| a katalógus nem töltődik be | „A termékkatalógus nem tölthető be (…)” + **Újrapróbálás** (fókuszban); a „Profil ellenőrzése…” nem marad kint örökre. **Próbálva:** a katalógus elrejtésével. |
| lassú betöltés (20 mp) | ugyanez, „a betöltés a szokásosnál tovább tart” |
| vendég gomb betöltés közben | „A tervező betöltése…”, és betöltés után magától továbblép (eddig a kattintás elveszett) |
| offline | sáv: a terv megmarad és szerkeszthető, az árak a legutóbbiak, a 3D, a megosztás és a linkek visszajönnek; visszakapcsoláskor „Újra van internetkapcsolat” |
| az élő árak nem tölthetők be | az összegzésben üzenet + **Újrapróbálás**; a tételek „nem ellenőrzött” jelzést kapnak |
| hibás / üres méret | mezőnkénti üzenet, a terv az utolsó érvényes mérettel marad |
| nagyon kicsi szoba (< 4 m² vagy < 1,6 m oldal) | figyelmeztetés: méterben adtad-e meg, és hogy a kimaradók okát az alaprajz alatt látja |
| nincs termék a választott boltban | (5. szakasz) üres tétel okkal; a katalóguskeresésben „Nincs találat ezekkel a szűrőkkel” |
| üres bevásárlólista | „Még nincs tétel az összeállításban — kapcsolj be legalább egy bútort” |
| hiányzó kép | „Nincs ellenőrzött termékfotó” |
| elavult ár | (2. szakasz) tételenként és az összegzésben |
| **a bevitt adatok** | a terv minden változáskor **piszkozatként mentődik ezen az eszközön**, és újratöltéskor visszajön („Visszatöltöttük a legutóbbi tervedet… · Új terv kezdése”) |

## U06 — PDF és megosztás
**Kész, ha:** mobilról és asztali gépről is olvasható kimenet készül, és a megosztott terv reprodukálható.
- **Ajánlat (PDF)**, tételenként: termék, **bolti változat**, **cikkszám**, **bolti link** (rövidítve, kattintható), bolt, **kért → megveendő mennyiség**, ár (* ha bizonytalan).
  - Alatta a **költségfeltételek**: teljesítési mód és díjzóna, szállítás boltonként, az árak dátuma, kiegészítők és falfesték becslés, nyitott tételek.
  - **Készítés ideje**, az **árak dátuma**, és **link a terv megnyitásához**.
- **Bevásárlólista** (képernyőn és nyomtatva): boltonként, kipipálható sorokkal, ugyanezekkel az adatokkal.
- **Nyomtatás:** a táblázat sorai nem törnek oldalak közé, a hosszú linkek tördelődnek. Ez A4-en olvasható, akár telefonról, akár gépről készül.
- **Megosztás:** másolás előtt ablak mutatja, **mi kerül bele** (szoba, stílus, méret, falszín; a tételek azonosítóval; elrendezés, forgatás, ajtó, darabszámok, zárolások; keret, összeg és az árak dátuma) és **mi nem** (név, e-mail, fiók, a „Házam” többi szobája).
  - Másolás gombbal, a link kijelölhető mezőben is ott van; telefonon a rendszer megosztó menüje is elérhető.
- **Reprodukálhatóság (böngészős próba):** egyedi állapotot osztottam meg (japandi, 3,6×4,2 m, 450 000 Ft-os keret, jobb oldali ajtó, mozgatott lámpa, zárolt tétel), és új lapon megnyitottam. Az összeg (375 965 Ft), a 9 tétel, minden bútor helye, az ajtó, a stílus, a keret és a zárolás **azonos** volt. ✔

---

## Felhasználói próba (U01 „kész” feltétele) — javasolt forgatókönyv
Az automatikus próbák azt igazolják, hogy minden lépés elérhető. Azt, hogy egy **új** felhasználó segítség nélkül végigmegy-e, csak emberekkel lehet lemérni. Javaslat: **3–5 ember**, aki még nem látta a DREAMR-t, telefonon, segítség nélkül.
1. Feladat: „Tervezd meg a nappalidat 400 000 Ft-ból, és mutasd meg, mit kellene megvenned.”
2. Figyeld és jegyezd fel:
   - eljut-e a bevásárlólistáig;
   - hol akad el, mit kérdez;
   - mennyi ideig tart;
   - érti-e, mit jelent a „Szín a tervben” és a „Kért → megveendő”.
3. Utána kérdezd meg: „Mit gondolsz, mennyibe kerül, és honnan veszed meg?” — ha ezt helyesen elmondja, az összeállítás értelmezhető volt.

Ha valaki elakad, az ott a javítandó pont; ezt beépítem.

### Nyitott pontok
- A 3D-nézetben a mozgatás továbbra is húzással megy. Az érintés nélküli alternatíva az alaprajzon van (gombok, nyilak); a 3D ugyanazt az elrendezést mutatja.
- Az AI-kép és a fiókkezelés néhány hibaüzenete még böngészős felugró ablak (`alert`). Ezek működnek, de nem illeszkednek a felülethez; egy következő körben cserélhetők.
