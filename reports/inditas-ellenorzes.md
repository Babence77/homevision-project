# Indulási ellenőrzés — gépi pontok (12. szakasz, P01/P02)

Futtatva: 2026-11-30T17:39:16.923Z · kiadás: **0.12.0 (dreamr-v16)** · csatorna: **beta**

| Terület | Pont | Állapot | Részletek |
|---|---|---|---|
| Minőség | Automatikus tesztek | ✅ | 121 sikeres, 0 hibás |
| Minőség | Kiadás-ellenőrzés (egy kiadásazonosító mindenhol) | ✅ | Kiadás-ellenőrzés: rendben — 0.12.0 (dreamr-v16) |
| Minőség | Nincs nyitott P0/P1 hiba (hibajegyzék) | ✅ | a hibajegyzék szerint |
| Éles környezet | Élő oldal: elérhetőség, kiadás, katalógus, árak | ✅ | ✅  ✅  ✅  ✅  ✅  ✅  |
| Éles környezet | A figyelő fut (óránként) | ❌ | még nem futott ütemezetten |
| Éles környezet | Próbariasztás lefutott (O04) | ⏳ | Bence: Actions → „Éles oldal figyelése” → simulate = site, majd none |
| Éles környezet | Vészkapcsolók alapállásban | ✅ | kikapcsolva: —; hirdetmény: nincs |
| Pillanatkép | Kiadás és mentés: v0.12.0 | ⏳ | nincs még — Bence: Actions → „Kiadás” → Run workflow |
| Pillanatkép | Visszaállítási eljárás leírva és kipróbálva | ✅ | docs/kiadas/eles.md → O05 (próba: 2026-11-29) |
| Nyilvánosság | Csatorna | ⏳ | béta — az indulás napján: node tools/release.mjs --channel public, PR, beolvasztás |
| Nyilvánosság | Kapcsolati e-mail a súgóban | ⏳ | Bence: site.json → contactEmail |

Jelölés: ✅ teljesül · ❌ nem teljesül (javítandó) · ⏳ Bence teendője · — nem ellenőrizhető ezen a gépen.
A döntéseket és a kézi próbákat a `docs/inditas/ellenorzolap.md` tartalmazza; az indulás csak akkor mehet, ha ott is minden kötelező pont ki van pipálva.
