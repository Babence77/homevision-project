# Adatkezelési tájékoztató — TERVEZET (szakértői ellenőrzésre)

> **Ez tervezet, nem végleges jogi szöveg.** A 7. szakasz S05 feladata szerint szakértőnek (adatvédelmi jogász / tanácsadó) kell ellenőriznie.
> A `[…]` jelölésű részeket Bence tölti ki. A tervezet a **jelenlegi** működést írja le (fiók, felhőmentés és AI nélkül), a tényeket a `docs/adatkezeles/adatut.md` leltár adja.

## Kérdések a szakértőnek
1. Ki az adatkezelő egy még nem bejegyzett, magánszemély által üzemeltetett oldalon, és milyen elérhetőséget kell megadni? (`[név]`, `[kapcsolattartási e-mail]`)
2. A **helyi tárban** (localStorage) tárolt, a működéshez szükséges adatokhoz (piszkozat, mentett szobák, beállítások) kell-e hozzájárulás, vagy elég a tájékoztatás? (A DREAMR nem használ sütit, mérést, hirdetést.)
3. A **Google Fonts** külső betöltése (IP-cím továbbítása a Google-nek) elfogadható-e, vagy töltsük a betűket saját tárhelyről? (Műszakilag egyszerű; javaslatom a saját tárhely.)
4. A **GitHub Pages** mint tárhely-szolgáltató szerepe (adatfeldolgozó?), és a harmadik országba (USA) irányuló továbbítás.
5. A termékfotók a boltok szerveréről töltődnek be (hivatkozó cím nélkül). Kell-e erről külön tájékoztatás?
6. Szükség van-e külön „Impresszum”-ra vagy kapcsolat-oldalra a prototípus szakaszban?

---

## Adatkezelési tájékoztató — DREAMR lakberendező tervező

**Adatkezelő:** `[név]` · **Kapcsolat:** `[e-mail-cím]` · **Hatály:** `[dátum]`

### 1. Röviden
A DREAMR fiók nélkül használható. A terveid a saját eszközödön, a böngésződ helyi tárában maradnak. Nem mérjük a látogatást, nem használunk hirdetési sütit, és nem küldünk képet mesterséges intelligencia szolgáltatónak.

### 2. Milyen adat, hol, meddig
- **A böngésződben (a te eszközödön):**
  - a „Házam”-ba mentett szobák és a legutóbbi terved piszkozata;
  - az útmutató állapota és a beállításaid (téma, szállítási mód, díjzóna).

  Ezeket nem kapjuk meg. Addig maradnak, amíg nem törlöd őket: az oldal alján az „Adatkezelés és helyi adatok” → „Helyi adataim törlése” gombbal, vagy a böngésződ beállításaiban.
- **Megosztott link:** ha megosztod a terved, az a link része lesz, a `#` utáni szakaszban. Ezt a részt a böngésző nem küldi el a szervernek. A link tartalmazza:
  - a szobát, a méreteket, a választott termékeket és az elrendezést;
  - a keretet.

  A neved és az e-mail-címed nincs benne. Aki megkapja a linket, látja a tervet.
- **Biztonsági mentés:** a „Házam” ablakból letöltheted a mentett szobáidat egy fájlba. Ez a fájl a te gépeden van.

### 3. Külső szolgáltatók
Az oldal betöltésekor az alábbi szolgáltatók technikai adatot kapnak: IP-címet és böngészőadatokat.
- **GitHub Pages** (GitHub, Inc., USA): a weboldal tárhelye;
- **Google Fonts** (Google): a betűtípusok — `[a szakértő döntése szerint törlendő, ha saját tárhelyre költöznek]`;
- **jsDelivr:** programkönyvtárak a 3D-nézethez és a megosztáshoz;
- **IKEA, JYSK, Mömax, Möbelix:** a termékfotók megjelenítésekor (hivatkozó cím nélkül), és ha a bolt oldalára kattintasz. Onnan a bolt saját adatkezelése érvényes.

### 4. A jogaid
`[a szakértő által megadott jogalap, jogok (hozzáférés, törlés, tiltakozás), panasz: Nemzeti Adatvédelmi és Információszabadság Hatóság (NAIH) — elérhetőség]`

Mivel a terveidet nem tároljuk, a törlést magad végezheted el az oldalon („Helyi adataim törlése”).

### 5. Változások
Ha a DREAMR később fiókot, felhőmentést vagy AI-látványtervet kínál, ezt a tájékoztatót előbb frissítjük. Ezek a funkciók addig nem kapcsolnak be.
