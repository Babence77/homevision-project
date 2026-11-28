# 9. szakasz — Tesztelés és kiadási jelölt

Állapot: 2026. november 28. · Munkaág: `fejlesztes/9-teszteles`
Vállalt kör: **vendég mód** (a fiók és az AI a 7–8. szakasz döntése szerint nem része az első kiadásnak, így fiókmódot nem kell próbálni).

| Feladat | Állapot | Mi kész / mi hiányzik |
|---|---|---|
| T01 Automatikus ellenőrzések | ✅ Kész | 15 új regressziós teszt (rögzített adat) + 5 élő bolti minta, külön futtatva |
| T02 Teljes felhasználói utak | ✅ Kész | 10 út × 10 ellenőrzés + mentés/visszatöltés és 3D kézi próba; **1 P1 hibát talált, javítva** |
| T03 Böngészők és eszközök | ⏳ Részben | Chromium asztali és telefonemuláció rendben; kódátnézés a régebbi böngészőkre. **Valódi Safari/Firefox/Android/iPhone: Bence** (`docs/kiadas/eszkozproba.md`) |
| T04 Teljesítmény és gyenge hálózat | ✅ Rögzített környezetben · ⏳ valódi mobil | lassú 4G-n **1,6 mp** a használható tervezőig (cél: ≤ 5 mp); a valódi telefonos mérés még hátravan |
| T05 Adatok végső mintavétele | ✅ Kész | 106 tétel élőben (a megkövetelt 30 helyett), köztük mind a 69 kezdőajánlat: **0 kritikus eltérés** |
| T06 Kiadási hibajegyzék | ✅ Kész · ⏳ elfogadás | nyitott P0/P1 nincs; 6 P2 tétel felelőssel és határidővel (`docs/kiadas/hibajegyzek.md`) |

Tesztek: `node --test test/*.test.mjs` → **116/116**; élő minták: `node --test test/live/stores.test.mjs` → **5/5**.

---

## T01 — Automatikus ellenőrzések
`test/regression.test.mjs` (rögzített adatokon, hálózat nélkül, a CI-ben is fut):
- **Árazás:**
  - mind a 36 szoba × stílus kezdőtervét kiszámolja házhozszállításra és bolti átvételre, zóna nélkül és két zónával (216 eset);
  - egység × egységár, egész forint, a végösszeg a részek összege;
  - ismeretlen szállítás nem 0;
  - a robotszűrős bolt ára bizonytalan;
  - a kiegészítő a saját boltja részösszegébe kerül.
- **Adatellenőrzés:** a kiadott árfájl minden katalógustételt lefed és önmagával összhangban van:
  - nincs lejárt akció;
  - az áthúzott ár nagyobb az akciós árnál;
  - a futás összesítője egyezik a tételekkel;
  - csak a Mömax/Möbelix lehet „blocked”.
- **Ajánlási korlátok:**
  - mind a 15 boltszűrő-kombinációban csak engedélyezett bolt kerül a tervbe;
  - minden kötelező tételhez van élő ajánlat;
  - a kezdőterv az alapméretű szobában elfér.
- **Mentésátvezetés:**
  - a mai formátum tisztítás és átvezetés után változatlan (idempotens);
  - a régi, sorszámos (v1) „Házam”-mentés a régi sorrend szerinti bútort adja, és újratöltve nem változik;
  - a sérült mentés nem tölt be véletlen bútort.
- **Korábbi hibák:**
  - darabszám 1–8;
  - többszörös szöveghelyőrző;
  - TDZ;
  - `[hidden]`;
  - JYSK-többszörös csak érvényes oldalról.

  Kipróbáltam, hogy a teszt a régi hibát valóban elkapja: a `filterNote` régi kódjával bukik.
- **Élő minták külön:** `test/live/stores.test.mjs` (IKEA és JYSK oldalak: cikkszám, ár, méret). A CI nem futtatja, hogy egy bolti oldalváltozás ne akassza meg a napi árfrissítést.

## T02 — Teljes felhasználói utak
**Eszköz:** `tools/journey-check.js`. Az oldal nem tölti be; a fejlesztő a konzolból futtatja. Gombokat nyom és mezőket tölt ki, mint egy felhasználó. Minden útnál 10 dolgot vet össze:
- **Alaprajz:** csak bekapcsolt tétel látszik rajta.
- **Végösszeg:** a képernyő, a PDF és a bevásárlólista végösszege azonos.
- **Termékek és árak:** a PDF és a lista ugyanazokat a termékeket és kiegészítőket sorolja, tételenként azonos árral.
- **Linkek:** minden termékhez van https bolti link.
- **PDF:** benne van az alaprajz ugyanannyi bútorral, és a terv linkje.
- **Megosztás:** a megosztott link ugyanazt a tervet nyitja meg.
- **Bolt:** csak engedélyezett bolt terméke szerepel.

**Mátrix** (eredmény: `reports/utak-2026-11-28.json`):
- **Szobák:** mind a 6 szoba.
- **Boltok:** minden bolt / csak JYSK / csak IKEA / IKEA+JYSK / csak a robotszűrős boltok.
- **Átvétel:** házhoz és bolti átvétel, „A” és „B” zóna, valamint zóna nélkül.
- **Speciális esetek:** kis szoba (2,2 × 2,4 m), nagy szoba (6 × 7 m), keretre igazítás (250 000 Ft), JYSK-szék 4-es többszörössel.
- **Kézi próbák:**
  - **mentés és visszatöltés:** mentés a „Házam”-ba, újratöltés (a piszkozat visszaáll), majd más szoba és boltszűrő után „Betöltés”, amely ugyanazt a tervet adja vissza;
  - **3D-nézet** megnyitása.

**Talált hiba (P1, javítva) — H-01:** a megosztott link és a mentés nem vitte a boltszűrőt. „Csak JYSK” tervnél a címzett 316 310 Ft-os, más termékekből álló tervet látott a 116 930 Ft-os helyett. Javítás után **10/10 út hibátlan**.

## T03 — Böngészők és eszközök
- **Chromium 156** (asztali, 1280 px): a teljes T02-mátrix rendben.
- **Telefonemuláció** (375 × 812, érintőeszköz):
  - nincs vízszintes görgetés;
  - a 3D megnyílik;
  - az alaprajz 276 × 227 px;
  - a vezérlők 40–42 px-esek. Ez a WCAG AA-nak megfelel, a 44 px-es ajánlásnak nem (H-08).
- **Kódátnézés régebbi böngészőkre:**
  - a megosztás és a vágólap funkcióellenőrzéssel fut, tartalékkal;
  - a biztonsági mentés letöltése iOS 13+ Safarin is működik;
  - az `inert` nélkül is működik a fókuszcsapda;
  - a 3D importmap nélkül (Safari < 16.4) az egyszerű nézetre vált;
  - a `color-mix()` hiánya csak színárnyalatot érint (H-10).
- **Bence teendője:** a valódi Safari, Firefox, Android és iPhone próba a `docs/kiadas/eszkozproba.md` lap szerint (10 próba eszközönként, kb. 15 perc).
  - Külön figyelendő: érintéses görgetés az alaprajzon (H-07), fájlmentés iPhone-on, 3D.
  - Belépési link nincs, mert a fiók ki van kapcsolva.

## T04 — Teljesítmény és gyenge hálózat
**Rögzített mérési környezet:** `tools/slow-server.mjs` (indítás: `.claude/launch.json` → „dreamr-slow4g”).
- A GitHub Pages-hez hasonlóan tömörít.
- A Lighthouse „lassú 4G” profilját követi: 150 ms késleltetés kérésenként, 1,6 Mbit/s közös sávszélesség.
- **Mérőpont:** `performance.mark('dreamr-ready')`, vagyis az első teljes kirajzolás, amikor a tervező használható.

| Mérés (lassú 4G, asztali CPU) | Előtte | Utána |
|---|---|---|
| A tervező használható | 2,8 mp* | **1,6 mp** |
| Indulási adat (saját fájlok, tömörítve) | ~170 KB + 3D-könyvtár ~290 KB | **~170 KB** (a 3D csak megnyitáskor) |

\* Ez a mérés már a 3D-könyvtár nélkül készült. A kiadott változat ezen felül a ~290 KB-os 3D-könyvtárat is letöltötte, ami lassú 4G-n becslés szerint további ~1,5 mp.

**Javítások:**
- a 3D-könyvtár csak a 3D-gomb közelében vagy kattintásra töltődik (H-03);
- a szkriptek párhuzamosan töltődnek, sorrendtartó `defer`-rel (H-04);
- az `app.js` előre töltődik (`preload`), dupla letöltés nincs (mérve).

A termékfotók eddig is lustán töltődtek (`loading="lazy"`).

**Korlátok, őszintén:**
- A külső betűtípusok (Google Fonts, 181 KB) és a jsDelivr ebben a környezetben nem lassultak. Valós lassú hálózaton a betűk megjelenése késhet, de a felületet nem blokkolják (`display=swap`).
- Asztali processzoron mértem. Egy középkategóriás telefon kb. 4× lassabb, de az indulás processzoridje itt ~25 ms, így ez nem veszélyezteti az 5 mp-es célt.

**Valódi mobilos mérés (hátravan, Bence):**
- PageSpeed Insights, mobil (https://pagespeed.web.dev) a beolvasztás után;
- vagy saját telefonon, Chrome-ban, gyenge mobilnetet használva.

A PageSpeed Insights oldala a fejlesztői böngészőből nem volt megnyitható.

## T05 — Adatok végső mintavétele
**Eszköz:** `tools/final-sample.mjs`, eredmény: `reports/vegso-mintavetel.md` és `.json`.
- **Minta:** minden IKEA- és JYSK-tétel (106). Benne van mind a **69 kezdőajánlat**, amely 240 szoba × stílus × tétel helyet fed le.
- **Tételenként ellenőrizve:**
  - elérhetőség;
  - cikkszám;
  - élő ár ↔ kiadott ár;
  - akció és annak vége;
  - méret (87 tételnél az alapterület, ahol a bolt közli);
  - vásárlási egység (pár, csomag, rendelési többszörös);
  - készlet.

**Eredmény: 0 kritikus, 0 jelentős eltérés.**
- A 7 Mömax/Möbelix tétel robotszűrős; ezeket nem kerüljük meg. A felület „Nem ellenőrzött ár — a bolt oldala automatikusan nem ellenőrizhető” jelzést és „+ ismeretlen tételek” végösszeget mutat (böngészőben ellenőrizve).
- Az 5 megszűnt tétel egyike sem kezdőajánlat.
- Az első futás egy kritikus tétele téves riasztás volt (H-05): az IKEA-oldalon a kapcsolódó izzó rendelési egysége állt. A lámpához az izzó (3 db GU10) a katalógusban helyesen kiegészítőként szerepel.
- **Javítva (H-02):** a lejárt akciós ár eddig frissként maradhatott, ha a napi frissítés kimaradt.

## T06 — Kiadási hibajegyzék
`docs/kiadas/hibajegyzek.md`:
- 5 talált és lezárt tétel: 2 × P1, 2 × P2, 1 eszközhiba;
- nincs nyitott P0/P1;
- 6 nyitott P2, mindegyikhez hatás, kerülőút, felelős és határidő.

**Kiadási jelölt:** ez a PR. Beolvasztás után a `main`. A kiadás nem kódhibán múló feltételei:
- T03 eszközpróba;
- valódi mobilos mérés;
- szakértői tájékoztató;
- a „prototípus” felirat / `noindex` és a fotóengedély döntése.

## Szakasz lezárása
Elfogadva: [ ] · Felelős: __________ · Dátum: __________
Bizonyíték: ez a jelentés, `reports/utak-2026-11-28.json`, `reports/vegso-mintavetel.md`, `docs/kiadas/hibajegyzek.md`, a tesztek és a PR.
