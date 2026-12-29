# Bence teendői — összesített lista (1–12. szakasz)

Állapot: 2026. november 30. Ami még nyitott és csak te tudod elintézni, szakaszok szerint csoportosítva. Pipáld ki, ha kész.

## A. Gyorsan, kattintással (≈ 30 perc)
- [ ] **Beolvasztás:** a 12. szakasz PR-ja.
- [x] **Próbariasztás** (10. szakasz, O04) — 2026-12-01: a #15-ös jegyről megjött az e-mail, a lezáró futás lezárta. Az első próbánál (#14) nem jött levél, mert a repó nincs figyelve (Watch); azóta a riasztás hozzárendeli és megemlíti a tulajdonost.
- [x] **Értesítések:** az e-mail megérkezik. A repó figyelése (Watch → All Activity) 2026-12-01 óta be van kapcsolva.
- [x] **Első verziójel** (O03/O05) — 2026-12-01: `v0.12.0` kész. A GitHub Releases-ben ott az oldal, az adatok és az ellenőrzőösszeg; letöltve és ellenőrizve ép. Ez a visszaállítási pont a további fejlesztések előtt.
- [ ] **Biztonság:** a GitHub-fiókon legyen kétlépcsős azonosítás, a helyreállító kódokat mentsd el (P02).
- [ ] **Helyettes** megnevezése arra az esetre, ha 2 munkanapnál tovább nem vagy elérhető (`docs/inditas/mukodtetes.md`).

## B. Létrehozni vagy beállítani
- [ ] **Projekt-e-mail** létrehozása, majd beírása a `site.json` `contactEmail` mezőjébe. Szerkeszthető a GitHubon is, utána 1–10 perc múlva él.
- [ ] **Vállalt támogatás:** válaszidő, csatorna (`docs/inditas/ellenorzolap.md`, F10).
- [ ] Ha a régi Supabase-projekt mégis megvan valahol: kapcsold ki a regisztrációt, és töröld az AI-kulcsot (`docs/adatkezeles/bekapcsolas.md` eleje). A DNS szerint nem létezik, valószínűleg nincs teendő.

## C. Próbák valódi eszközzel és emberekkel
- [ ] **Eszközpróba** (9. szakasz, T03): Safari, Firefox, Android, iPhone (`docs/kiadas/eszkozproba.md`). Külön figyeld:
  - görgetés az alaprajzon;
  - fájlmentés iPhone-on;
  - 3D.
- [ ] **Mobilos sebességmérés** (T04): https://pagespeed.web.dev → mobil. Cél: legfeljebb 5 mp a használható felületig.
- [ ] **Meghívásos béta** (11. szakasz): `docs/beta/`. Meghívók, 10–15 tesztelő, feladat, kérdőív, 7 nap; az eredmény a `reports/szakasz-11.md`-be.

## D. Szakértő és jog
- [ ] **Adatkezelési tájékoztató** jóváhagyása (7. szakasz, S05): `docs/adatkezeles/tajekoztato-tervezet.md`, 6 kérdéssel. Ide tartozik a Google Fonts kérdése is, és a béta meghívójának átnézése.
- [~] **Védjegy- és névkeresés** (10. szakasz, O01)
  - **Előzetes keresés kész (2026-12-01):** az EU-ban, Magyarországon és a nemzetközi rendszerben nincs azonos nevű „DREAMR”. Hasonló uniós nevek vannak (DREAMRY, DREAMROOM, DreamRig, Dreamrise), részletek: `docs/kiadas/eles.md` → O01.
  - **Hátra van:** a szakértő értékelése (összetéveszthetőség), és ha kell, a bejelentés. A design és a logó előtt.
- [ ] **Termékfotók felhasználása** (3. szakasz, C05): engedélykérés vagy elhagyás. A 0.24.0 óta a fotók minden listában és a Katalógusban látszanak, a boltok szerveréről töltve; engedély egyik bolttól sincs. **Bence döntése (2026-12-29):** bolti fotó, ahol van, rajz csak ott, ahol nincs. Az engedélykérés nyitva marad. Kikapcsolás: `site.json` → `"disabled": ["fotok"]`.

## E. Korábbi nyitott üzleti döntések (1–5. szakasz)
- [ ] A festék (Héra) árforrása.
- [ ] A hiányzó kiegészítő-hivatkozások.
- [ ] Mömax/Möbelix partnerség (ellenőrzött árak, feed).
- [ ] A 48 órás ár-frissességi határ megerősítése.
- [ ] A bizonyítéklap jóváhagyása.
- [ ] Az ajánlási tételszerepek (kötelező/opcionális) és a minimális darabszámok jóváhagyása.

## F. Az indulás napján (12. szakasz)
- [ ] **Ellenőrzőlap:** minden kötelező pont, és a `node tools/launch-check.mjs` hibátlan (`docs/inditas/ellenorzolap.md`).
- [ ] **Időpont és első napi felelős** kijelölése.
- [ ] **Jóváhagyás:** a konkrét verzió élesítése (aláírás az ellenőrzőlapon).
- [ ] **Nyitás:** a fejlesztő elkészíti a `--channel public` PR-t, te beolvasztod, majd jön az éles próba privát ablakból és telefonról.
- [ ] **Kommunikáció** csak a sikeres éles próba után (`docs/inditas/kommunikacio.md`).
- [ ] **Másnap:** „Rendszeres ellenőrzés” → `first-day`; a 7. napon rövid összefoglaló.

## G. Elfogadások
- [ ] Az 1–12. szakasz jelentéseinek „Elfogadva” sora (`reports/szakasz-*.md`) és a hibajegyzék elfogadása.

## Ami ezután jön (közösen)
A teljes program átnézése, esetleg új funkciók, a design és a logó, majd a saját kép beküldése külön funkcióként (`docs/kovetkezo-feladatok.md`).
