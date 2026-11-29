# Meghívásos béta — tesztterv (11. szakasz)

**Felelős:** Bence (meghívás, lebonyolítás) és egy tesztelő/megfigyelő. **Időtartam:** 3–5 munkanap előkészítés és lebonyolítás, majd legalább 7 nap megfigyelés.
**Előfeltétel:** a 9. és 10. szakasz beolvasztva. A béta címe: https://babence77.github.io/homevision-project/ (keresők elől rejtve).

## A próba célja (V01)
Kiderüljön, hogy egy új felhasználó **segítség nélkül** megtervez-e egy nappalit, és érti-e:
- mit jelent a végösszeg;
- mit kell ténylegesen megvennie;
- mit mutat a 3D;
- mennyire friss az ár.

**Siker:**
- legalább **80%** segítség nélkül végigjut (szoba → bútorok → bevásárlólista);
- a költség korlátait legalább **80%** jól magyarázza el (kérdőív 1–4. kérdés);
- nincs adatvesztés és nincs hibásan értett ár, amely vásárlási hibához vezetne.

## Próbacsapat (V01)
**10–15 fő**, a meghívásokat **Bence hagyja jóvá**. Lehetőleg így oszoljanak meg:

| Szempont | Cél |
|---|---|
| Ismeri a projektet | legfeljebb 1/3; **legalább 5 fő ne ismerje** |
| Eszköz | ≥ 4 Android-telefon, ≥ 3 iPhone, ≥ 3 számítógép (ebből ≥ 1 Mac/Safari vagy Firefox) |
| Lakás | kis (< 40 m²), közepes és nagy lakás; ≥ 2 albérlő vagy vásárlás előtt álló |
| Digitális jártasság | ≥ 3 fő ritkán vásárol online |
| Életkor | 20 és 65 év között vegyesen |

A névsort **ne** a repóban tárold. A megfigyelési lapokon csak sorszám (T01, T02, …) szerepeljen.

## Visszajelzési csatorna (V01)
- **Elsődleges:** a projekt e-mail címe. Ha elkészült, írd be a `site.json` `contactEmail` mezőjébe; a súgóban is ez jelenik meg.
- **Megfigyelt alkalom:** személyesen vagy videóhívásban, a megfigyelési lappal (`megfigyelesi-lap.md`).
- A hibákat Bence vezeti a `docs/kiadas/hibajegyzek.md`-be, sorszámmal és képernyővel. Személyes adat nem kerül bele.

## Menet
1. **Meghívó és tájékoztató** kiküldése (`meghivo.md`), a hozzájárulás rögzítése.
2. **Feladat** (V02, `feladatlap.md`): a tesztelő **maga** végzi. A megfigyelő nem mutat, nem kattint, csak akkor segít, ha a tesztelő kéri; minden segítséget rögzít.
3. **Megfigyelés** (V03): minden elakadást a lap rögzít, a képernyő és a feladatlépés megnevezésével.
4. **Kérdőív** (V04, `kerdoiv.md`) közvetlenül a feladat után.
5. **7 nap szabad használat:** a tesztelők visszatérhetnek, és jelezhetik, ha valami elveszett vagy megváltozott. A figyelő (O04) közben óránként fut.
6. **Értékelés és javítás** (V05), majd **befagyasztás** (V06).

## Hibák sorolása (V05)
A súlyok a `docs/kiadas/hibajegyzek.md` szerint:

| Súly | Mikor | Teendő |
|---|---|---|
| **P0** | adatvesztés, hibás ár vagy termék a vásárlásnál, biztonsági vagy jogosultsági hiba | **azonnal** javítani, majd **teljes újraellenőrzés**: tesztek, útpróba (`tools/journey-check.js`), mintavétel (`tools/final-sample.mjs`) |
| **P1** | a felhasználót félrevezeti vagy jelentősen akadályozza; a feladat-befejezést ronthatja | a befagyasztás előtt javítani és visszatesztelni |
| **P2** | kisebb, kerülőúttal | hatás, felelős, határidő; mehet a következő körbe |

**Sorrend:** hatás × gyakoriság. Ha egy hibát 3 vagy több tesztelő tapasztal, legalább P1. A **téves értelmezés is hiba** (V04): ha a kérdőívre 3 vagy több ember rosszul válaszol, a felület szövege javítandó.

## Befagyasztás (V06)
Feltétel: nincs nyitott P0, a vállalt P1-ek javítva és visszatesztelve.
1. A jelölt kiválasztása:
   - verzió: `node tools/release.mjs 0.11.0` (vagy a választott verziószám);
   - katalógus: a `data/catalog.json` aktuális állapota;
   - funkciókapcsolók (`cloud.js` → `DRFeatures`): `cloud: false`, `ai: false`.
2. Beolvasztás után „Kiadás” munkafolyamat: verziójel és mentés.
3. **Végső tesztjegyzőkönyv:** `reports/szakasz-11.md`, benne:
   - a tesztek és az útpróba eredménye;
   - a mintavétel;
   - az eszközpróba lapja;
   - a béta számai.
4. **Befagyasztás után** a `main` ágra csak „induláshoz szükséges” javítás kerülhet: a PR címe `[javítás]`, és hivatkozik a hibajegyzék sorszámára. Minden más ötlet a `docs/beta/otletek.md`-be kerül a következő kiadáshoz, így semmi nem tolódik be észrevétlenül.
