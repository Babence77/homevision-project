# Látványterv saját fotóból — bekapcsolás (tesztüzem meghívókóddal)

A funkció kódja kész, de **alapból ki van kapcsolva**: a gomb csak meghívókóddal jelenik meg, a szerveroldali függvény pedig kulcsok nélkül nem költ pénzt.
Az utasítás, a vázlat rajza, a bútorkereső és a szobavédelem ugyanaz, mint a 2026-12-08-án elfogadott próbaköri eredménynél (tag: `ai-latvany-jo-2026-12-08`), közös modulból (`supabase/functions/_shared/`).

## Részei
| Fájl | Mit csinál |
|---|---|
| `latvany.js`, `latvany.css` | a böngészős felület: fotó → bútorhelyek → készül → kész (számozott karikák, letöltés) |
| `supabase/functions/latvany/index.ts` | szerver: meghívókód, atomi keretfoglalás, generálás (Nano Banana Pro), bútorkeresés (Gemini 3 Pro), a fotó törlése |
| `supabase-latvany-setup.sql` | napi keret meghívókódonként + **havi dollárplafon** (alapból 50 $) |
| `supabase/functions/_shared/` | a próbakörrel közös utasítás, vázlatrajz, szobavédelem, termékleírások |

Költség képenként: kb. **0,15 $ generálás + 0,03 $ × bútorok száma** (6 bútornál ~0,33 $). A plafon ezt előre lefoglalja; sikertelen generálásnál visszaadja.

## Bekapcsolás lépései (Bence)
1. **Adatbázis:** Supabase → SQL Editor → a `supabase-latvany-setup.sql` tartalmának lefuttatása.
2. **Titkok** (Supabase → Edge Functions → Secrets; ezek SOHA nem kerülnek a kódba vagy a chatbe):
   - `REPLICATE_API_TOKEN` — a Replicate-kulcs
   - `LATVANY_INVITES` — meghívókódok vesszővel elválasztva (4–64 karakter: betű, szám, `-`, `_`), pl. ingatlanosonként egy
   - `LATVANY_SECRET` — hosszú véletlen szöveg (a jegyek aláírásához)
   - nem kötelező: `LATVANY_DAILY` (alap 5 kép/kód/nap), `LATVANY_MONTHLY_USD` (alap 50), `ALLOWED_ORIGINS`
3. **Telepítés** (a projekt mappájából, a saját gépeden):
   ```
   npx supabase functions deploy latvany --no-verify-jwt
   ```
   A `--no-verify-jwt` azért kell, mert a funkció fiók nélkül, meghívókóddal működik.
4. **Meghívó küldése:** `https://babence77.github.io/homevision-project/?meghivo=KOD` — a kód a böngészőben marad, a címsorból azonnal eltűnik, és megjelenik a „📷 Látványterv saját fotóból” gomb az összesítőben.

## Vészkapcsoló
`site.json` → `"disabled": ["latvany"]` — a gomb 1–10 percen belül mindenkinél eltűnik. A költést teljesen a `REPLICATE_API_TOKEN` titok törlése állítja le.

## Próba pénz nélkül
`http://localhost:5173/?latvany=demo` — a teljes folyamat a gépen fut, a szerver helyett egy utánzattal (semmi nem megy ki).
Mennyi ment el a hónapban: `select month, cents / 100.0 as usd from latvany_month order by month desc;`

## Még hátravan a nyilvános indulás előtt
- adatkezelési tájékoztató kiegészítése (fotó feldolgozása, törlése) — szakértői átnézéssel;
- termékleírás a többi termékhez (most a 01-es és 02-es próbafotó termékeinél van);
- a szobavédelem a böngészőben fut (nagy képnél néhány másodpercig megakaszthatja az oldalt) — később háttérszálra tehető.
