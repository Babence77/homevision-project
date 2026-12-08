# AI-látványterv saját szobafotóból — terv

**Cél:** a felhasználó feltölt egy fotót a szobájáról. Az AI ebbe a fotóba rajzolja be **a tervezőben kiválasztott bútorok hű másolatát**, valósághű méretarányokkal, a szoba szerkezetének megtartásával.
Milliméterpontosság nem cél (az alaprajz a pontos terv), de a méretarányok és a hibátlanság fontos.
**Célközönség az első körben:** ingatlanosok, tesztelésre.

## Döntések (Bence, 2026-12-01)
| Kérdés | Döntés |
|---|---|
| Milyen fotók jönnek? | **mindkettő**: üres és berendezett szoba. Berendezettnél előbb a meglévő bútorok eltávolítása a képről |
| Ki használhatja? | **csak meghívókóddal** (a teszt idejére) |
| Havi költségplafon | **50 $** (szerveroldalon kikényszerítve; felette a funkció aznapra/hónapra leáll) |

## Működés (tervezett)
1. **Böngésző:**
   - a bútorok kiválasztása (meglévő), majd a fotó feltöltése;
   - a kép lekicsinyítése, a helyadatok (EXIF/GPS) törlése;
   - hozzájárulás, és melyik fal látszik a képen.
2. **Szerveroldali szolgáltatás** (a kulcs nem lehet a weboldalban):
   - meghívókód, napi limit és havi plafon ellenőrzése;
   - a szobafotó és **minden kiválasztott bútor bolti fotója referenciaként**, plusz utasítás a valódi méretekkel → több referenciaképes képszerkesztő modell.
2b. **Elhelyezés és szobavédelem** (Bence döntése, 2026-12-05: az 1–2. javaslat):
   - **jelölés:** a felhasználó a fotón minden bútornak keretet rajzol (a padlótól a bútor tetejéig). Ebből elhelyezési vázlat készül (színes, számozott keretek), ezt a modell 2. képként kapja; az ellenőrzés a helyet is nézi;
   - **szobavédelem:** ha minden bútor jelölve van, a kész képen csak a keretekben változhat valami: a modell képéből csak a keretben megváltozott képpontok (bútor, árnyék) kerülnek át, minden más az eredeti fotóé. Javításnál csak az adott termék kerete változhat. Ezzel a fal, díszfal, konyha, lámpák garantáltan változatlanok;
   - ~~3D elhelyezés~~ (2026-12-07 reggel: padló-kalibrálás + valódi méretű 3D dobozok) — **elvetve ugyanazon a napon**: a kalibrálás (4 sarok a fal–padló vonalakon, kamera, mérőrúd) egy átlagos felhasználónak érthetetlen, pontatlan illesztésnél a dobozok torzak lettek („káosz”, „nem egy rejtvényt csinálunk, hanem egy applikációt”);
   - **bútorjelölők** (Bence kérése, 2026-12-07, ez az érvényes): a listában kiválasztod a bútort, és a fotón a padlóra kattintasz, ahol a **közepe** álljon → ott megjelenik egy jelölő a termék képével és számával. Egy nyíl mutatja, merre néz az **eleje**; a nyíl végén lévő fehér pöttyel forgatható, a jelölő húzással mozgatható. Kalibrálás és méretezés nincs: a méretet a modell a termék valódi méretéből adja. A lista szövegesen is kiírja („→ TV-állvány felé néz”), és a modell ugyanezt kapja angolul („the sofa faces the tv unit”), a vázlaton (2. kép) pedig számozott, színes pöttyöket és nyilakat;
   - **automatikus szobavédelem a jelölőkkel**: a modell szabadon generál, a bíráló minden bútort megkeres (keret, `box_2d`) és a jelölő helyéhez is méri; utána a bútorok felismert helyén (tágítva) kívül minden képpont visszaáll az eredeti fotóra. Javításnál a régi és az új hely is változhat (ha a bútor odébb kerül, a régi helyén nem marad másolat), a többi bútor helye nem. A régi (téglalap, ferde, 3D) jelölések továbbra is működnek, a jelölőoldal szaggatott vonallal mutatja őket, és mentéskor jelölőkre cseréli;
   - próbakör: `node tools/ai-jelolo.mjs` (helyi oldal), képfeldolgozás külső csomag nélkül: `tools/ai-kep.mjs`.
3. **Automatikus minőség-ellenőrzés, minden termék egyenként** (Bence kérése, 2026-12-05: inkább tartson tovább, de a termékek részletei ne térjenek el):
   - **szoba:** egy képfelismerő modell (Gemini 3 Pro, a Replicate-en „zero training”) összeveti az eredeti fotóval: fal (szín, díszfal), ajtó, ablak, konyha, lámpák, dísztárgyak, képkivágás, plusz tárgy. Hibánál egy teljes újragenerálás a talált hibák megnevezésével;
   - **termékenként külön hívás:** a kész kép + az adott termék bolti fotója, alkatrészről alkatrészre (lábak, oldallapok, keret, élek, szín, anyag, erezet, darabszám, méret, padlón áll-e). Pontszám 1–5; legalább 4 kell;
   - **célzott javítás:** ami nem felel meg, csak azt a terméket cseréltetjük ki a bolti fotó alapján, a talált eltérések felsorolásával, utána újra ellenőrizzük (termékenként legfeljebb 2-szer);
   - a végén a szobát még egyszer ellenőrizzük; minden lépés és pontszám a naplóban marad.
   - **a javítás csak a termék helyén változtathat** (2026-12-06: jelölés nélkül a javítások az egész képet újrarajzolták, és lépésenként egyre vörösebb, telítettebb lett): a hely a jelölésből, vagy ha nincs, a bíráló által megadott keretből jön; minden lépés veszteségmentes PNG;
   - egy javítás vagy újragenerálás csak akkor marad, ha jobb pontot kap; különben az előző kép marad;
   - **költségplafon** (Bence kérése, 2026-12-06: minél kevesebb generálás): előbb minden termék ellenőrzése (olcsó), aztán a javítás a leggyengébbel kezdve, termékenként 1, fotónként összesen legfeljebb 3 plusz generálás (`--fixes`, `--max-gen`). Egy javítás a többi bútor kereteihez nem nyúlhat, így azokat nem kell újra ellenőrizni. Szobavédelemnél nincs szoba miatti újragenerálás (a kereteken kívül úgysem változhat), csak ha a modell rárajzolta a kereteket. A szőnyeget nem javíttatjuk (a rajta álló bútorok körül illesztési hiba maradna), csak jelezzük;
   - bíráló: Gemini 3 Pro (a Gemini 3 Flash nálunk tartósan HTTP 500, a GPT-5 mini bemeneti hibát adott).
   - Termékleírások: minden termékhez rövid szerkezeti leírás (`supabase/functions/_shared/latvany-leirasok.json`; élesben a bolti fotóból egyszer, automatikusan készül és a katalógusba kerül).
   - Költség (Gemini 3 Pro bírálóval, 6 termékkel): ha minden elsőre jó, kb. 0,40 $ képenként; a plafonnal legrosszabb esetben kb. 1 $.
4. **Eredmény:**
   - az eredeti fotó és a látványterv egymás mellett, „AI-illusztráció” jelöléssel, a valódi terméklistával;
   - letöltés jelöléssel (ingatlanhirdetésben a virtuális berendezést jelölni kell);
   - **a feltöltött fotót a szerver nem tárolja.**

## 1. lépés: próbakör a modellekkel (`tools/ai-bakeoff.mjs`)
**Kérdés:** melyik modell rakja be leghűebben a mi bútorainkat a valódi szobafotókba?

**Jelöltek** (a 2026-os összehasonlítások szerint erre a legerősebbek):
- Google Nano Banana (Pro);
- ByteDance Seedream 5;
- Black Forest Labs FLUX.2.

**Mérés:** 6–8 fotó (üres és berendezett) × 3 modell. Pontozás 1–5 között:
- bútorhűség;
- méretarányok;
- a szoba szerkezete változatlan;
- hibák;
- összhatás.

A nyertest Bence választja.

**Előkészítés (Bence):**
1. **Replicate-fiók:** https://replicate.com → regisztráció → Billing: bankkártya, és **havi költéskorlát (Spending limit) 50 $**. A próbakör várhatóan **5 $ alatt** marad.
2. **API-kulcs:** Account → API tokens → új kulcs. **Ne írd chatbe és ne mentsd fájlba.** Csak a saját PowerShell-ablakodban add meg, futtatás előtt:
   ```powershell
   $env:REPLICATE_API_TOKEN = Read-Host "Replicate kulcs"
   ```
3. **Fotók:** 6–8 szobafotó a `.ai-proba/kepek/` mappába (a gitignore miatt nem kerül a repóba), emberek és személyes tárgyak nélkül. Legyen köztük üres és berendezett szoba, nappali és hálószoba is. Saját fotó, vagy amire engedélyed van.
4. Első futás szárazon: `node tools/ai-bakeoff.mjs` → fotónként létrejön egy `.json`, ebbe kerül a szoba típusa, a stílus, a méret, és hogy berendezett-e.
5. Előnézet a költséggel: ugyanez a parancs a kulccsal. Indítás: `node tools/ai-bakeoff.mjs --run`
6. Eredmény: `.ai-proba/eredmeny/<időpont>/index.html` (pontozólap).

## 2. lépés: a funkció megépítése (a próbakör után)
- **Szerveroldali szolgáltatás:** a meglévő AI-függvény mintájára (atomi keretfoglalás, időkorlát, hibakezelés: `supabase/functions/render`). Ide jön a meghívókód és a nyertes modell. A tárhely (Supabase vagy Cloudflare Workers) a próbakör után dől el; mindkettő ingyenes kerettel indul.
- **Felület:** új lépés a tervezőben, „Látványterv saját fotóból”: feltöltés, folyamatjelző, megszakítás, újragenerálás, összehasonlítás és letöltés.
- **Adatkezelés:**
  - kifejezett hozzájárulás;
  - a fotó törlése a generálás után;
  - a szolgáltató ne tanítson a képpel;
  - a tájékoztató kiegészítése, szakértői átnézéssel;
  - a bolti termékfotók referenciaként való használata a fotóengedélyes kérdés része (3. szakasz, C05).
- **Kapcsolók:** `DRFeatures.ai` csak meghívókóddal; vészkapcsoló a `site.json`-ban.

## Költségbecslés
- **Egy kép:** ~0,03–0,15 $ a modelltől függően. Minőség-ellenőrzéssel és újragenerálással egy kész kép ~0,10–0,40 $.
- **Teszt:** 50 $ ≈ 150–500 kép havonta.
- Az árak 2026. novemberi árlisták alapján tájékoztatók; a valós díj a Replicate számláján látszik.
