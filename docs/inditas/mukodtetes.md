# A DREAMR működtetése (12. szakasz, P05–P06)

**Felelős:** Bence. Ha 2 munkanapnál tovább nem elérhető, előre megnevezett helyettes: ________.
**Csatornák:**
- GitHub-értesítés e-mailben: riasztás, heti és havi jegy;
- projekt-e-mail: a felhasználók bejelentései.

## Ami magától történik (nem kézi emlékeztetőn múlik)
| Mikor | Mi | Hol látod |
|---|---|---|
| naponta 04:00 UTC | árfrissítés (IKEA, JYSK) | „Árak frissítése” munkafolyamat; hibánál a GitHub e-mailt küld |
| óránként | élő oldal figyelése: elérhetőség, kiadás, katalógus, árak frissessége és hibaaránya | hibánál „riasztas” hibajegy és e-mail; helyreálláskor lezárul |
| hétfőnként 07:00 UTC | **heti jelentés**: figyelő, riasztások, árfrissítés és importidő, költség, kézi pontok | „Heti ellenőrzés — <dátum>” hibajegy, „rendszeres” címkével |
| minden hónap 1-jén | **havi adatmintavétel**: minden IKEA/JYSK-tétel élőben; ár, cikkszám, méret, egység, akció | „Havi adatmintavétel” hibajegy; eltérésnél „adathiba” címke; a teljes jelentés a futás mellékletében |

## Heti rutin (kb. 10 perc, hétfőn)
1. Nyisd meg a „Heti ellenőrzés” jegyet, és pipáld ki a kézi pontokat (támogatási levelek, kapcsolók, nyitott riasztás).
2. Az új hibát vedd fel a `docs/kiadas/hibajegyzek.md`-be, súllyal (P0/P1/P2).
3. Zárd le a jegyet.

## Havi rutin (kb. 20 perc)
1. A „Havi adatmintavétel” jegy:
   - kritikus vagy jelentős eltérésnél a katalógus javítása (`data/catalog.json`), vagy a tétel kivezetése;
   - megszűnt termék helyett csere.
2. A hibajegyzék átnézése: P2-k határideje, mi kerüljön a következő kiadásba.
3. A `docs/kovetkezo-feladatok.md` frissítése a valódi használat és a bejelentések alapján.

## Első nap és első hét (P05)
- **Indulás után 1 és 4 órával:**
  - `node tools/monitor.mjs`;
  - a projekt-e-mail átnézése;
  - a GitHub-értesítések.
- **Másnap reggel:** Actions → „Rendszeres ellenőrzés” → Run workflow → `kind = first-day`. A létrejövő jegyet egészítsd ki röviden:
  - hány bejelentés jött;
  - volt-e hiba;
  - kell-e beavatkozás.
- **7. napon:** a hétfői heti jelentés, vagy kézzel `kind = weekly`. Rövid összefoglaló a `reports/szakasz-12.md` végére: rendelkezésre állás, árfrissítés, bejelentések, hibák, döntések.

## Ha baj van (vészhelyzeti lépések)
Mindig a legkisebb beavatkozással kezdj.

| Helyzet | Teendő | Mennyi idő |
|---|---|---|
| Egy funkció hibás (pl. 3D, PDF, megosztás, „Házam”) | GitHubon a `site.json` szerkesztése: `"disabled": ["3d"]` (lehetséges: `3d`, `share`, `pdf`, `house`, `latvany`, `fotok`), és rövid hirdetmény: `"notice": {"hu": "A 3D-nézet javítás alatt áll.", "en": "The 3D view is under repair."}` → Commit | 1–10 perc |
| Egy bolt kifogásolja a termékfotóit | `site.json`: `"disabled": ["fotok"]`. Minden bolti fotó eltűnik, a saját rajzunk marad | 1–10 perc |
| Hibás vagy félrevezető ár egy terméknél | a hirdetmény megadása; a termék javítása a `data/catalog.json`-ban, vagy kivezetése PR-ral; súlyos esetben a teljes kiadás visszaállítása | órák |
| Az új kiadás után bármi elromlott | **visszaállítás:** a beolvasztási PR → „Revert” → beolvasztás (`docs/kiadas/eles.md` → O05) | 10–20 perc |
| Az árfrissítés napok óta hibás | a felület magától „elavult” jelzést ad (48 óra után); ok a munkafolyamat naplójában; ha egy bolt oldala megváltozott → fejlesztői javítás (`tools/store-pages.mjs`) | — |
| Az oldal nem érhető el (GitHub-kiesés) | githubstatus.com; ha tartós: a Release oldal-zip-jét más statikus tárhelyre feltenni (Bence-fiók kell) | — |
| Adat vagy biztonság érintett (P0) | azonnali kikapcsolás vagy visszaállítás, utána teljes újraellenőrzés: tesztek, `tools/journey-check.js`, `tools/final-sample.mjs` | azonnal |

A hirdetményt a hiba megszűnése után töröld (`"notice": null`), a kapcsolót állítsd vissza (`"disabled": []`).
