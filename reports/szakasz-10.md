# 10. szakasz — Az éles környezet előkészítése

Állapot: 2026. november 29. · Munkaág: `fejlesztes/10-eles` · Kiadás: **0.10.0 (dreamr-v15)**
**Döntések (Bence, 2026-11-29):**
- a béta a github.io címen indul, saját domain később;
- a béta alatt keresők elől rejtve;
- kapcsolat: új projekt-e-mail (addig helyőrző);
- riasztás GitHub-értesítéssel.

| Feladat | Állapot | Mi kész / mi hiányzik |
|---|---|---|
| O01 Domain és név | ✅ Döntés megvan · ⏳ védjegykeresés | a dreamr.hu/.com/.app/.io foglalt; az USA-ban élő „DREAMR” védjegy alkalmazásokra is; HU/EU védjegykeresés Bence (szakértő) |
| O02 Hosztolás és éles konfiguráció | ✅ Kész | GitHub Pages, HTTPS kikényszerítve, relatív útvonalak, saját 404; Supabase és engedélyezett domainek nem kellenek (a fiók ki van kapcsolva) |
| O03 Kiadási folyamat | ✅ Kész | egy kiadásazonosító mindenhol; a böngésző a vegyes kiadást egy újratöltéssel rendezi (kipróbálva); „Kiadás” munkafolyamat verziójellel |
| O04 Megfigyelés és felelős | ✅ Beállítva · ⏳ próbariasztás a beolvasztás után | óránkénti figyelő, hibajegy és e-mail Bence-nek; a próba futtatása csak a `main`-en lehetséges |
| O05 Mentés és visszaállítás | ✅ Kész | kiadásonkénti Release-mentés; visszaállítás leírva és **tesztkörnyezetben végrehajtva** |
| O06 Nyilvános oldalak és megosztási kép | ✅ Kész · ⏳ kapcsolati e-mail | súgó és kapcsolat, béta jelölés, noindex, leírás, megosztási kép, pontosított bemutatószöveg |

Tesztek: `node --test test/*.test.mjs` → **120/120** helyben és a GitHubon is (4 új: `test/release.test.mjs`). Útpróba: **10/10**.
Részletes leírás: `docs/kiadas/eles.md`.

---

## O01 — Domain és név
- **Foglalt (DNS, 2026-11-29):**
  - `dreamr.hu` (vhost.hu);
  - `dreamr.com`;
  - `dreamr.app`;
  - `dreamr.io` (domain-piactéren, valószínűleg eladó).
- **DNS szerint nincs bejegyezve:** `dreamrterv.hu`, `dreamr-terv.hu`. Ezt a regisztrátornál kell ellenőrizni.
- **Védjegy:** az USA-ban élő „DREAMR” védjegy van mobilalkalmazásokra (9., 35., 36., 45. osztály) és ruházatra. Ez nem jogi vélemény. **A nyilvános indulás vagy domainvásárlás előtt magyar (SZTNH) és uniós (EUIPO) keresés kell.** A név most még olcsón cserélhető.

## O02 — Hosztolás
- A GitHub Pages beállítása az API szerint:
  - `main` / gyökér;
  - `https_enforced: true`.
- Minden útvonal relatív. Új `404.html`.
- A saját domainre költözés 6 lépése a leírásban van.

## O03 — Kiadás és gyorsítótár
**A probléma:** a GitHub Pages ~10 percig gyorsítótáraz. Frissítés után régi HTML kerülhet új programmal vagy katalógussal egy oldalra; ilyenkor a program például nem létező elemre hivatkozik.

**Megoldás:**
- `release.json` és `tools/release.mjs`: egy kiadásazonosító (`dreamr-v15`) mindenhol, egy paranccsal léptethető. A `--check` és a teszt őrzi.
- A `catalog.js` gyorsítótár nélkül lekéri az élő `release.json`-t, és összeveti a HTML-lel, saját magával, az `app.js`-sel és a katalógus formátumával.
- Eltérésnél egyszer újratölt; ugyanarra az eltérésre másodszor nem tölt újra, így ciklus nem lehet.

**Kipróbálva (böngésző):**
1. Szimulált élő kiadás (`dreamr-v16`) régi HTML-lel: egy újratöltés, utána betölt.
2. Eltérő `app.js` (`v99`): egy újratöltés, utána az app elindul.
3. Normál betöltés: nincs újratöltés.

**„Kiadás” munkafolyamat** (kézzel, `main`): tesztek → ellenőrzés → `v<verzió>` verziójel → GitHub Release a mentésekkel.

## O04 — Figyelés
`.github/workflows/monitor.yml` és `tools/monitor.mjs`, óránként:
- az oldal elérhető;
- a legutóbbi kiadás fut;
- a `release.json` egyezik;
- a katalógus betölthető (a böngésző kódjával);
- az árak 36 órán belüliek;
- az árfrissítés hibaaránya ≤ 25%.

**Hibánál:** „riasztas” hibajegy, erről a GitHub e-mailt küld; helyreálláskor a jegy lezárul. Ha maga a figyelő omlik össze, az is riasztás.
- **Belépésfigyelés:** nincs, mert a fiók ki van kapcsolva.
- **Böngészős hibagyűjtés:** szándékosan nincs (adatkezelési döntés).
- **Napló:** csak nyilvános URL, állapotkód és dátum.

**Próba:**
- Helyben az élő oldalon: elérhetőség, katalógus és árak ✅. A `release.json` még ❌, mert csak a beolvasztás után lesz élesben; ez a várt állapot.
- Szimulált kiesés (`DREAMR_SIMULATE=site`): ❌ és 1-es kilépési kód.
- **A GitHubon a próbariasztás csak a beolvasztás után indítható:** a GitHub kézi indítást csak a `main` ágon lévő munkafolyamatra enged. Teendő lent.

## O05 — Mentés és visszaállítás
- **Mentés:** kiadásonként `…-oldal.zip` (teljes repó), `…-adatok.zip` (katalógus, árak, beállítások, SQL) és SHA-256 a GitHub Release-ben. A git-történet és a napi árak commitonként.
- **Adatbázis nincs.** A felhasználói tervek a böngészőben vannak, biztonsági mentés gombbal.
- **Visszaállítás:** a beolvasztási PR „Revert” gombja, majd új patch verzió. Csak adatnál: `scripts/restore-catalog.mjs`, vagy a `prices.json` a történetből.
- **Kipróbálva:**
  1. Az előző kiadás (v14) külön munkakönyvtárból, helyi kiszolgálóval, a mai árakkal fut.
  2. Az új változatban készült **megosztott link** (csak JYSK-os hálószoba, 106 930 Ft) és **biztonsági mentés** (2 szoba) betöltve: azonos szoba, végösszeg és boltszűrő, konzolhiba nélkül.

## O06 — Nyilvános oldalak
- **`sugo.html`:** mit tud és mit nem (fiók, AI, ablakok nincsenek), 5 lépés, mit jelentenek az árak (Mömax/Möbelix: „nem ellenőrzött”), mentés és megosztás, gyakori kérdések, kapcsolat (a `site.json`-ból), független-projekt nyilatkozat, angol összefoglaló. A tervező láblécéből és a belépőoldalról is elérhető. Mobilon (375 px) nincs vízszintes görgetés.
- **Adatkezelés:** közvetlen link (`./#adatkezeles`) megnyitja az ablakot. Kipróbálva.
- **Béta:** a „Béta” jelölés a fejlécben; `noindex, nofollow` mindhárom oldalon.
- **Fejléc:** leírás, `og:*`, `twitter:card`.
- **`og-image.jpg`** (1200 × 630, 51 KB): a tervező valódi alaprajzával készült, AI-kép és illusztráció nélkül.
- **Pontosított ígéret:**
  - „✓ Valós árak” helyett „IKEA- és JYSK-árak naponta ellenőrizve”;
  - a README elején az aktuális állapot áll, a régi napló elavultként jelölve.

## Nyitott teendők (Bence)
1. **Beolvasztás után: próbariasztás.** Actions → „Éles oldal figyelése” → Run workflow → `simulate = site`. Ellenőrizd, hogy megjött-e az e-mail a hibajegyről. Utána indítsd el `simulate = none`-nal is: ez lezárja a jegyet.
2. **GitHub-értesítések:** Settings → Notifications → az „Actions” és „Issues” e-mail legyen bekapcsolva.
3. **Első verziójel:** beolvasztás után Actions → „Kiadás” → Run workflow (`v0.10.0`).
4. **Projekt-e-mail:** létrehozás, majd beírás a `site.json` `contactEmail` mezőjébe.
5. **Védjegykeresés** (SZTNH / EUIPO) a nyilvános indulás előtt.

## Szakasz lezárása
Elfogadva: [ ] · Felelős: __________ · Dátum: __________
