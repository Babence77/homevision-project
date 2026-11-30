# 11. szakasz — Meghívásos próba felhasználókkal

Állapot: 2026. november 29. · **előkészítve, a lebonyolítás Bence és a tesztelő feladata**
Előfeltétel: 9. szakasz ✅ (beolvasztva), 10. szakasz ✅ (PR, beolvasztás után).

| Feladat | Állapot | Anyag / mi hiányzik |
|---|---|---|
| V01 Próbacsapat | 📝 Anyag kész · ⏳ Bence | `docs/beta/tesztterv.md`: cél, csapatösszetétel, csatorna; `docs/beta/meghivo.md`: meghívó, tájékoztató, hozzájárulás. A meghívottak listáját Bence hagyja jóvá, és nem a repóban tárolja |
| V02 Valós feladat | 📝 Anyag kész · ⏳ lebonyolítás | `docs/beta/feladatlap.md`: nappali, saját vagy megadott méret és keret, csere, bevásárlólista, mentés; a megfigyelő nem vezet |
| V03 Elakadások | 📝 Anyag kész · ⏳ lebonyolítás | `docs/beta/megfigyelesi-lap.md`: minden elakadás képernyővel és lépéssel; felvétel csak hozzájárulással |
| V04 Érthetőség és bizalom | 📝 Anyag kész · ⏳ lebonyolítás | `docs/beta/kerdoiv.md`: 9 kérdés pontozási kulccsal; cél ≥ 80% |
| V05 Béta hibái | ⏳ a próba után | súlyozás és újraellenőrzés: `tesztterv.md`; nyilvántartás: `docs/kiadas/hibajegyzek.md`; eszközök: tesztek, `tools/journey-check.js`, `tools/final-sample.mjs` |
| V06 Befagyasztás | ⏳ a javítások után | folyamat: `tesztterv.md` → „Befagyasztás”; ötletek: `docs/beta/otletek.md`; verzió: `tools/release.mjs` + „Kiadás” munkafolyamat |

## A béta előtt még szükséges
- A 10. szakasz PR-jának beolvasztása, majd a próbariasztás és az első verziójel (`reports/szakasz-10.md` → Nyitott teendők).
- Projekt-e-mail a visszajelzéshez (`site.json`).
- A 9. szakasz eszközpróbája (`docs/kiadas/eszkozproba.md`). A béta eszközei ezt részben pótolják, de az iPhone-os 3D-, fájlmentés- és érintéspróbát érdemes előtte magadnak is elvégezned.
- Javaslat: a meghívó és a tájékoztató szakértői átnézése az adatkezelési tájékoztatóval együtt (7. szakasz, S05).

## Végső tesztjegyzőkönyv (a próba után töltendő ki)
- Résztvevők: __ fő (ismerte: __, nem ismerte: __) · eszközök: __
- Segítség nélkül végigjutott: __% (cél ≥ 80%) · érti a költség korlátait: __% (cél ≥ 80%)
- Adatvesztés: __ · félreértett ár/mennyiség: __ · P0: __ · P1: __ (javítva és visszatesztelve: __)
- Befagyasztott jelölt: verzió ____ · katalógus ____ · funkciókapcsolók `cloud: false, ai: false`

Elfogadva: [ ] · Felelős: __________ · Dátum: __________
