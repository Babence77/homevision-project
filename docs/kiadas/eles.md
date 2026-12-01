# Éles környezet — beállítás, kiadás, figyelés, visszaállítás (10. szakasz)

Állapot: 2026. november 29. · Felelős: Bence (döntések, hozzáférések), fejlesztő (beállítás).

## O01 — Domain és név
**Döntés (Bence, 2026-11-29):** a béta a **https://babence77.github.io/homevision-project/** címen indul. Saját domain később lesz, külön döntéssel és kiadással.

**Elérhetőség (DNS, 2026-11-29):** a kézenfekvő nevek **foglaltak**:

| Név | Állapot |
|---|---|
| dreamr.hu | foglalt (névszerver: vhost.hu) |
| dreamr.com | foglalt (GoDaddy) |
| dreamr.app | foglalt |
| dreamr.io | foglalt, domain-piactéren (valószínűleg eladó) |
| dreamrterv.hu, dreamr-terv.hu | DNS szerint nincs bejegyezve → **regisztrátornál ellenőrizendő** |

**Márkanév:** az USA-ban élő „DREAMR” védjegyek vannak, köztük egy mobilalkalmazásokra (9., 35., 36., 45. osztály, 2020) és egy ruházatira. Ez nem jogi vélemény, csak lelet.
- **Előzetes keresés (TMview, 2026-12-01)**
  - **Hatókör:** a „DREAMR” keresés 411 találatából a 300 leghasonlóbb, az EU-s (EUIPO), a magyar (SZTNH) és a nemzetközi (WIPO) bejegyzéseket figyelve. Ez nem jogi vélemény.
  - **Azonos nevű „DREAMR”:** az EU-ban, Magyarországon és a nemzetközi rendszerben **nem találtam**. Élő azonos nevű védjegy csak az USA-ban (9., 35., 36., 45. osztály; illetve ruházat), Kanadában (9., 41. osztály) és Ausztráliában (bútor és textil, benyújtva) van. Az Egyesült Királyságban egy szoftveres „Dreamr” lejárt.
  - **Hasonló élő uniós nevek, értékelendők:**
    - DREAMRY (EUIPO, 9. és 12. osztály);
    - DREAMROOM (EUIPO, 9. és 11. osztály);
    - DreamRig (EUIPO, 9., 35., 42. osztály);
    - Dreamrise (EUIPO, benyújtva, többek között 9., 35., 42. osztály).
  - **Teendő:** a szakértő értékelje, hogy egy lakberendező tervező szolgáltatásnál (9. és 42. osztály) fennáll-e az összetéveszthetőség veszélye. Ha a nevet le akarjuk védeni, ő adja be a bejelentést is. A design és a logó véglegesítése előtt.
- Ha ütközés van, a név a 12. szakasz előtt még olcsón cserélhető: a kódban egy helyen van (`index.html`, `sugo.html`, megosztási kép).

**Hozzáférések:**
- GitHub-repó és Pages: Bence (tulajdonos).
- A Supabase-projekt nem létezik, a fiók ki van kapcsolva.
- Saját domainnél a regisztrátori fiók Bence nevén legyen; a DNS-hez csak ő férjen hozzá.

## O02 — Hosztolás és éles beállítás
**Döntés:** marad a **GitHub Pages**: ingyenes, a meglévő munkafolyamatokkal működik, és a jelenlegi (fiók nélküli) kiadáshoz nem kell szerver.

| Beállítás | Állapot (ellenőrizve: GitHub API, 2026-11-29) |
|---|---|
| Forrás | `main` ág, gyökér (`/`) |
| HTTPS | kikényszerítve (`https_enforced: true`) |
| Útvonalak | minden link relatív (`sugo.html`, `data/…`), így alkönyvtárban és saját domainen is működik; kivétel a `404.html` abszolút `/homevision-project/` linkje |
| 404 | saját `404.html` (vissza a tervezőhöz) |
| Megosztás | a `#c=…` link a böngészőben dolgozódik fel; útvonal-átírás nem kell |
| Supabase-visszatérési URL-ek, engedélyezett domainek | **nem kell**, mert a fiók és az AI ki van kapcsolva. Bekapcsoláskor: `docs/adatkezeles/bekapcsolas.md` (Site URL, Redirect URLs, `ALLOWED_ORIGINS`) |
| Külső források | Google Fonts, jsDelivr (rögzített verziók), boltok képei; a CSP csak ezeket engedi |

**Saját domainre költözéskor** (később):
1. `CNAME` fájl a repóba;
2. DNS: CNAME → `babence77.github.io`;
3. Pages → Custom domain, Enforce HTTPS;
4. a `404.html` linkje → `/`;
5. az `og:url`, az `og:image` és a figyelő alapcíme (`tools/monitor.mjs`) az új címre;
6. a régi github.io cím a GitHub-on automatikusan átirányít.

## O03 — Kiadási folyamat
1. **Fejlesztés:** munkaágon, PR-ral; a PR-t Bence olvasztja be.
2. **Új verzió:**
   ```
   node tools/release.mjs 0.11.0
   ```
   - A kiadásazonosító (`dreamr-vNN`) eggyel nő, és **mindenhol** átíródik: `release.json`, az `index.html` (meta és minden `?v=`), a `catalog.js` és az `app.js`.
   - A `node tools/release.mjs --check` (és a tesztek) ellenőrzik, hogy sehol nem maradt eltérés.
3. **Verziójel és mentés:** beolvasztás után Actions → **„Kiadás”** → Run workflow (csak a `main` ágon).
   - Tesztek, ellenőrzés, majd a `v0.11.0` verziójel és a GitHub Release a mentésekkel (O05).
   - Ugyanaz a verzió kétszer nem adható ki.
4. **Gyorsítótár és kompatibilitás:**
   - A GitHub Pages ~10 percig gyorsítótáraz, ezért frissítés után régi HTML keveredhet új programmal vagy katalógussal.
   - A `catalog.js` minden betöltéskor gyorsítótár nélkül lekéri a `release.json`-t. Összeveti a HTML-lel, saját magával és az `app.js`-sel, és ellenőrzi a katalógus formátumát is (`dreamr-catalog/1`).
   - Eltérésnél **egyszer** újratölti az oldalt, így minden fájl ugyanabból a kiadásból jön. Ugyanarra az eltérésre nem tölt újra még egyszer, tehát ciklus nem lehet.
   - **Kipróbálva:** régi HTML + új kiadás, illetve régi HTML + más `app.js` → egy újratöltés, utána működik.
5. **Adatfájlok:**
   - A `prices.json` naponta frissül, kiadástól függetlenül. Csak bővülhet, a régi program az ismeretlen mezőt figyelmen kívül hagyja (`version ≥ 3`).
   - Ha a katalógus formátuma valaha megváltozik (`dreamr-catalog/2`), az új kiadással együtt kell kiadni. A régi program ilyenkor nem tölt be hibás adatot, hanem újratölt, majd hibát jelez.

## O04 — Figyelés és felelős
**Munkafolyamat:** `.github/workflows/monitor.yml`, óránként, a `tools/monitor.mjs` futtatásával.

| Ellenőrzés | Riaszt, ha |
|---|---|
| Az oldal elérhető | nem 200 a válasz |
| A legutóbbi kiadás fut | az élő `dreamr-build` ≠ a repó `release.json`-ja, és az utolsó commit óta több mint 30 perc telt el |
| `release.json` | nem érhető el, vagy nem egyezik a HTML-lel |
| A katalógus betölthető | nem 200, ismeretlen formátum, vagy 50-nél kevesebb változat (ugyanazzal a kóddal, mint a böngészőben) |
| Az árak frissek | a legutóbbi árfrissítés 36 óránál régebbi |
| Az árfrissítés hibaaránya | egy (nem robotszűrős) boltnál 25% felett van |
| Belépés | **nincs**, mert a fiók ki van kapcsolva; bekapcsoláskor ide kerül |
| Hibaarány a felhasználók böngészőjében | **szándékosan nincs**: nem gyűjtünk mérési adatot (adatkezelési döntés). Hibajelzés: a súgó kapcsolati címén és a béta visszajelzési csatornáján |

**Riasztás:** hibánál a munkafolyamat „riasztas” címkéjű hibajegyet nyit („Riasztás: a DREAMR éles oldalán hiba van”), vagy a nyitotthoz hozzászól. A jegyet a repó tulajdonosához (Bence) rendeli és megemlíti, így a **GitHub akkor is e-mailt küld**, ha a repó nincs figyelve; helyreálláskor a jegyet lezárja. **Próba (2026-12-01): az e-mail megérkezett.** A napi árfrissítés hibájáról a GitHub magától is e-mailt küld.
- **Felelős:** Bence. Ha 24 órán belül nem tud foglalkozni vele, a béta tesztelőit a meghívó szerinti csatornán értesíti.
- **Csatorna:** GitHub-értesítés e-mailben. A GitHub → Settings → Notifications → „Actions” és „Issues” értesítést be kell kapcsolni; ennek ellenőrzése Bence teendője.
- **Napló:** csak nyilvános URL, HTTP-állapot, dátum és darabszám kerül bele. Felhasználói adat nincs; a munkafolyamat csak a beépített `GITHUB_TOKEN`-t használja, titok nincs.
- **Próbariasztás:** Actions → „Éles oldal figyelése” → Run workflow → `simulate = site`. Eredményét lásd a jelentésben.

## O05 — Mentés és visszaállítás
**Mi mentődik:**
- Minden kiadásnál a „Kiadás” munkafolyamat GitHub Release-t készít: `dreamr-<verzió>-oldal.zip` (a teljes repó a kiadás pillanatában), `dreamr-<verzió>-adatok.zip` (katalógus, árak, `release.json`, SQL-beállítások) és SHA-256 ellenőrzőösszeg.
- Ezen felül a teljes történet a git-ben van, és a `prices.json` minden napi állapota is (commitonként).
- **Adatbázis: nincs**, mert a fiók és a felhő ki van kapcsolva. A felhasználók tervei a saját böngészőjükben vannak; a biztonsági mentés gombja ezt fedi le.

**Visszaállítás az előző kiadásra (program):**
1. GitHub → a hibás kiadás beolvasztási PR-ja → **„Revert”** → új PR → beolvasztás. Vagy parancssorból: `git revert -m 1 <beolvasztási commit>`, majd PR.
2. Kb. 1–10 perc múlva a GitHub Pages a korábbi változatot szolgálja ki. A gyorsítótár-ellenőrzés (O03) a már megnyitott oldalakat egy újratöltéssel átállítja.
3. A visszaállítás után `node tools/release.mjs <új patch verzió>`. A kiadásazonosító ne lépjen vissza, mert különben a böngészők régi fájlt tarthatnak meg.

**Csak az adat visszaállítása:**
- **katalógus:** `node scripts/restore-catalog.mjs` (4. szakasz, F06);
- **árak:** egy korábbi `prices.json` a git történetből (`git checkout <commit> -- prices.json`) vagy a Release adat-zip-jéből.

**Adatkompatibilitás:**
- a megosztott linkek és a biztonsági mentések formátuma (`dreamr-plan/2`, `dreamr-house-backup/1`) verziók között azonos;
- a régebbi program az újabb mezőt (pl. `stores`) figyelmen kívül hagyja;
- a régi (v1) mentéseket a program átvezeti.

**Szolgáltatáskiesés:**
- **GitHub Pages:** az oldal nem érhető el, a felhasználók helyi adatai megmaradnak. Teendő: várni, vagy a Release oldal-zip-jét más statikus tárhelyre feltenni, pl. Netlify vagy Cloudflare Pages (Bence-fiók kell).
- **jsDelivr:** a 3D helyett az egyszerű nézet fut, a megosztott link pedig nem tömöríthető.
- **Google Fonts:** rendszerbetűk jelennek meg.
- **Bolti oldal:** az ár „elavult” jelzést kap.

**Kipróbálva (tesztkörnyezet, 2026-11-29):** az előző kiadás (v14, a #10 beolvasztása) külön munkakönyvtárban, helyben kiszolgálva, a mai árakkal fut. Az új változatban készült megosztott linket és biztonsági mentést (2 szoba) hibátlanul betöltötte, ugyanazzal a végösszeggel (106 930 Ft) és boltszűrővel.

## O06 — Nyilvános oldalak és megosztási kép
- **Súgó és kapcsolat:** `sugo.html`. Tartalma: mit tud és mit nem, használat 5 lépésben, mit jelentenek az árak, mentés és megosztás, gyakori kérdések, kapcsolat, angol összefoglaló. A tervező láblécéből és a belépőoldalról is elérhető.
- **Adatkezelés:** az app ablaka, közvetlen linkkel: `./#adatkezeles`.
- **Kapcsolat:** az e-mail cím egyetlen helyen van, a `site.json` → `contactEmail` mezőben. Amíg üres, a súgó „hamarosan” szöveget mutat. **Bence teendője:** projekt-e-mail létrehozása és beírása.
- **Cím, leírás, ikon, közösségi előnézet:**
  - cím: „DREAMR — lakberendező tervező”;
  - leírás és `og:*`, `twitter:card`;
  - `og-image.jpg` (1200 × 630): a valódi tervező alaprajzával, „Béta” felirattal, AI-ígéret nélkül;
  - ikon: SVG.
- **Béta:** „Béta” jelölés a fejlécben. A `noindex, nofollow` mindhárom oldalon van: tervező, súgó, 404. A robots.txt egy alkönyvtáras GitHub Pages oldalon nem hat, ezért a meta tag a megoldás.
- **Nyitás a keresők felé** (12. szakasz döntése): a `<meta name="robots">` törlése a három fájlból, és a teszt (`test/release.test.mjs`) módosítása.
