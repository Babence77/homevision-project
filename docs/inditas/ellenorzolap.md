# Indulási ellenőrzőlap (12. szakasz, P01–P03)

Az indulás csak akkor mehet, ha **minden kötelező pont** ki van pipálva. A gépi pontokat a `node tools/launch-check.mjs` ellenőrzi (eredmény: `reports/inditas-ellenorzes.md`). Ezen a lapon a döntések és a kézi pontok vannak.

## 1. Feltételek (P01)
| # | Kötelező? | Pont | Hol / bizonyíték | ✔ |
|---|---|---|---|---|
| F1 | igen | A gépi ellenőrzés hibátlan (❌ nincs) | `node tools/launch-check.mjs` | [ ] |
| F2 | igen | A béta lezárva: ≥ 80% segítség nélkül végigjutott, és érti a költséget; nincs nyitott P0; a béta P1-ei javítva és visszatesztelve | `reports/szakasz-11.md` | [ ] |
| F3 | igen | Eszközpróba: Chrome/Edge, Firefox, Safari, Android, iPhone — nincs blokkoló hiba | `docs/kiadas/eszkozproba.md` | [ ] |
| F4 | igen | Az adatkezelési tájékoztatót szakértő jóváhagyta, a felület egyezik vele | `docs/adatkezeles/tajekoztato-tervezet.md` (7. szakasz, S05) | [ ] |
| F5 | igen | Védjegy- és névhasználat ellenőrizve (SZTNH, EUIPO), a név marad vagy cserélve | `docs/kiadas/eles.md` → O01 | [ ] |
| F6 | igen | Termékfotók: a felhasználás rendezve (engedély vagy elhagyás) | korábbi nyitott döntés (3. szakasz, C05) | [ ] |
| F7 | igen | Kapcsolati e-mail él, és figyeli valaki | `site.json` → `contactEmail` | [ ] |
| F8 | igen | Próbariasztás megérkezett e-mailben, és a jegy lezárult | Actions → „Éles oldal figyelése” | [ ] |
| F9 | igen | A nyitott P2 hibák elfogadva (hatás, felelős, határidő) | `docs/kiadas/hibajegyzek.md` | [ ] |
| F10 | igen | **Vállalt támogatás** rögzítve: válaszidő (javaslat: 2 munkanap), csatorna (e-mail), támogatott eszközök (`eszkozproba.md`) | ez a lap, lent | [ ] |

**Vállalt támogatás:** válasz ___ munkanapon belül · csatorna: projekt e-mail · támogatott böngészők: `docs/kiadas/eszkozproba.md` szerint · a DREAMR béta, garancia nélkül; a vásárlás a boltnál történik.

## 2. Pillanatkép az indulás előtt (P02)
| # | Pont | ✔ |
|---|---|---|
| S1 | Az induló változat verziójele és mentése megvan: Actions → „Kiadás” → `v<verzió>` (oldal-zip, adat-zip, SHA-256) | [ ] |
| S2 | A visszaállítás menete átolvasva: `docs/kiadas/eles.md` → O05, és a vészhelyzeti lépések: `docs/inditas/mukodtetes.md` | [ ] |
| S3 | Hozzáférések: GitHub-fiók kétlépcsős azonosítással, **helyreállító kódok elmentve**; ha van domain, a regisztrátori fiók is. Kulcs vagy titok a működéshez **nem kell** (a fiók és az AI ki van kapcsolva) | [ ] |
| S4 | Keretek: fizetős szolgáltatás nincs (GitHub Pages és Actions ingyenes, nyilvános repó) — nincs túlléphető költségkeret | [ ] |
| S5 | **Időpont:** olyan nap, amikor a felelős az indulás után legalább 4 órát és másnap reggel elérhető (nem péntek este) | [ ] |
| S6 | **Első nap felelőse:** ________ (elérhető: ____ – ____) | [ ] |

## 3. Élesítés és gyors ellenőrzés (P03)
1. Munkaág: `node tools/release.mjs <verzió>` (ha új verzió kell), majd `node tools/release.mjs --channel public`. Tesztek, PR, **Bence jóváhagyja és beolvasztja**.
2. 1–10 perc múlva: `node tools/monitor.mjs`, minden pont legyen ✅.
3. **Privát böngészőablakban** (asztali gépen) és **telefonon** (mobilnet, nem Wi-Fi) a fő út:
   - [ ] betöltés ≤ 5 mp a használható tervezőig;
   - [ ] szoba, stílus, keret, csere, alaprajz;
   - [ ] bevásárlólista, a linkek a bolt oldalára visznek;
   - [ ] PDF / nyomtatás;
   - [ ] mentés („Házam”), újratöltés után is megvan;
   - [ ] megosztott link másik eszközön ugyanazt mutatja;
   - [ ] súgó, adatkezelés, 404.
   - Gyorsabban: a böngésző konzoljában `await import('./tools/journey-check.js').then(()=>DRJourney.run())` → 10/10 út.
4. Az árimport ideje és állapota: a heti jelentésben (`importidő`), vagy `node tools/status-report.mjs 1`.
5. Csak a sikeres éles próba után: kommunikáció (`docs/inditas/kommunikacio.md`), és az első napi jelentés (Actions → „Rendszeres ellenőrzés” → `first-day`, másnap).

## Jóváhagyás
A(z) **v______** verzió nyilvános élesítését jóváhagyom; a kötelező feltételek teljesültek.
Bence · Dátum: __________ · Időpont: __________
