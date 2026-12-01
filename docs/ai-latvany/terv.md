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
3. **Automatikus minőség-ellenőrzés:**
   - egy második AI-hívás összeveti a képet a referenciákkal: minden bútor rajta van-e, hasonlít-e, változatlan-e a szoba, nincs-e plusz tárgy vagy torzulás;
   - hibánál legfeljebb 2 újragenerálás.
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
