# 12. szakasz — A nyilvános indulás végrehajtása

Állapot: 2026. november 30. · Munkaág: `fejlesztes/12-indulas` · Kiadás: **0.12.0 (dreamr-v16)**
**Mód:** a fejlesztői rész kész; a döntések, a jóváhagyás és a tényleges nyitás Bence teendője (`docs/bence-teendok.md`). A nyilvános indulás a 11. szakasz (béta) lezárása után következik.

| Feladat | Állapot | Mi kész / mi hiányzik |
|---|---|---|
| P01 Indulási döntés | ✅ Előkészítve · ⏳ Bence jóváhagyása | ellenőrzőlap a kötelező feltételekkel, a vállalt támogatással és az első napi felelőssel (`docs/inditas/ellenorzolap.md`); gépi ellenőrzés: `node tools/launch-check.mjs` |
| P02 Kiadás előtti pillanatkép | ✅ Eszközök kész · ⏳ első verziójel | a „Kiadás” munkafolyamat menti a kiadást és az adatokat; a visszaállítás kipróbálva (10. szakasz); kulcs vagy titok nem kell; a hozzáférések a lapon |
| P03 Élesítés és gyors ellenőrzés | ✅ Főpróba élesben · ⏳ az indulás napján | `node tools/release.mjs --channel public` nyit egy paranccsal; az éles próba eljárása és eszköze kész, az élő oldalon lefuttatva (lent) |
| P04 Nyilvános kommunikáció | ✅ Vázlatok kész · ⏳ kiküldés az éles próba után | `docs/inditas/kommunikacio.md`: mit mondhatunk és mit nem, 3 csatornaszöveg, ellenőrzés kiküldés előtt |
| P05 Első napi és első heti figyelés | ✅ Kész | óránkénti figyelő; „first-day” és heti jelentés gombnyomásra vagy ütemezve; **távoli vészkapcsolók és hirdetmény** a `site.json`-ban; vészhelyzeti lépések |
| P06 Átadás a rendszeres működésnek | ✅ Kész | heti jelentés (hétfő) és havi adatmintavétel (1-jén) automatikusan, hibajegyként; következő feladatok listája |

Tesztek: `node --test test/*.test.mjs` → **121/121**.

---

## Újdonságok
- **Távoli vészkapcsolók és hirdetmény (P05).** A `site.json` GitHubon szerkeszthető, új kiadás nélkül 1–10 perc alatt él.
  - `"disabled": ["3d" | "share" | "pdf" | "house"]` elrejti a hibás funkciót.
  - `"notice": {"hu": …, "en": …}` rövid sávot jelenít meg a tervező tetején.
  - Biztonság: csak ismert kapcsolót fogad el; a hirdetmény sima szöveg, HTML-t nem értelmez. Ha a fájl hibás vagy nem érhető el, minden bekapcsolva marad.
  - **Kipróbálva:** 3D és PDF kikapcsolva (a lista „Nyomtatás / PDF” gombja is eltűnik); a hirdetmény magyarul és angolul megjelenik; HTML-kísérlet szövegként jelenik meg; hibás JSON esetén minden működik.
- **Csatorna (P03).** `node tools/release.mjs --channel public|beta` leveszi vagy visszateszi a keresőtiltást. A 404 mindig rejtett. A `--check` és a teszt őrzi, hogy a csatorna és az oldalak egyezzenek. Oda-vissza kipróbálva.
- **Indulási ellenőrzés (P01/P02).** A `tools/launch-check.mjs` gépi pontjai:
  - tesztek;
  - kiadás-ellenőrzés;
  - nyitott P0/P1;
  - élő oldal;
  - a figyelő futása és a próbariasztás;
  - kapcsolók alapállásban;
  - verziójel és mentés;
  - csatorna;
  - kapcsolati e-mail.

  Eredmény: `reports/inditas-ellenorzes.md`.
- **Állapotjelentés (P05).** A `tools/status-report.mjs [napok]` összegzi: élő állapot, figyelőfutások és rendelkezésre állás, riasztások, napi árfrissítések importidővel, költség, kézi pontok.
- **Rendszeres ellenőrzés (P06).** `.github/workflows/routine.yml`:
  - hétfőnként heti jelentés;
  - minden hónap 1-jén adatmintavétel a teljes IKEA/JYSK-kínálaton, a jelentés mellékletként;
  - kézzel `first-day`.

  Az eltérés „adathiba” címkét kap; nem „riasztas”, mert azt a figyelő helyreálláskor magától lezárná.

## Főpróba az élő oldalon (P03), 2026-11-30
Helyi adatok nélkül, mint egy új látogató (a fejlesztői böngészőben törölt tárral):

| Próba | Eredmény |
|---|---|
| `tools/monitor.mjs`: elérhetőség, kiadás (v15), `release.json`, katalógus (118 változat), árak (13 órásak), hibaarány | ✅ mind |
| Útpróba az éles címen (`tools/journey-check.js`, 10 út × 10 ellenőrzés) | ✅ 10/10 |
| Telefonnézet (375 × 812, érintés): nincs vízszintes görgetés, 3D megnyílik, mentés („✓ Mentve ezen az eszközön”), bevásárlólista 11 tétel, PDF 11 sor és 12 https link | ✅ |
| Újratöltés után a mentés és a piszkozat megvan | ✅ |
| Súgó (200), saját 404 („Ez az oldal nem található”), megosztási kép (200, image/jpeg) | ✅ |
| Keresőtiltás él (béta), a 3D-könyvtár nem töltődik előre | ✅ |
| Árimport ideje (az elmúlt 7 nap) | 128–194 mp naponta; mind rendben (IKEA 85/89, JYSK 21/22, a megszűntek és a robotszűrős boltok nélkül) |

**Nem tudtam élesben elvégezni:** valódi privát ablak (helyette törölt tárral), valódi telefon mobilneten, és hideg betöltési idő (a böngésző gyorsítótárból töltött). Ezek az indulás napi próba részei (ellenőrzőlap, 3. pont).

## Első 24 óra és 7 nap jelentése
*Az indulás után töltendő ki (`docs/inditas/mukodtetes.md` → Első nap és első hét).*
- **24 óra:** ______
- **7 nap:** ______

## Szakasz lezárása
Elfogadva: [ ] · Felelős: __________ · Dátum: __________
