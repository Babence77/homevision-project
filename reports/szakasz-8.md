# 8. szakasz — Döntés az AI-látványterv indulásáról

Állapot: 2026. november 28.  ·  Munkaág: `fejlesztes/7-adatvedelem` (a 7. szakasszal együtt)

| Feladat | Állapot |
|---|---|
| I01 Indul vagy később készül el | ✅ **Döntés: később készül el** (Bence, 2026-11-28). Kikapcsolva; a felületen nincs AI-t ígérő gomb vagy állítás |
| I02 Adatút és képbeküldés | ⏸ Későbbi kiadás |
| I03 Jogosultság és költséglimit | ⏸ Későbbi kiadás — a szerveroldali alapok már elkészültek (lásd lent) |
| I04 Hiba és várakozás | ⏸ Későbbi kiadás — a szerveroldali időkorlát kész |
| I05 Látvány és termékadat elválasztása | ⏸ Későbbi kiadás |
| I06 Bekapcsolási feltételek bizonyítása | ⏸ Későbbi kiadás |

Az I02–I06 „későbbi kiadás” állapotú, **nem akadályozza az indulást**. A többi funkció nem függ az AI-tól.

## I01 — Mi változott
- `cloud.js`: `DRFeatures.ai = false`. Az „AI látványterv” gomb csak bekapcsolt AI és bekapcsolt fiók mellett jelenhetne meg, így most **nincs a felületen**.
- AI-t ígérő szövegek kivezetve:
  - az oldal címe: „DREAMR — lakberendező tervező”;
  - a fő felirat: „Lakberendezés · valódi termékek”;
  - a pontossági megjegyzés és a TV-kérdés szövege.

  Teszt őrzi, hogy az oldal szövegében ne maradjon AI-ígéret.
- Az adatkezelési ablak kimondja: „nem küldünk képet AI-szolgáltatónak”.
- A 3D-nézet, az alaprajz, a PDF és a megosztás AI nélkül teljes értékű.

## Amit a későbbi bekapcsoláshoz már előkészítettem
A 7. szakasz biztonsági munkájának része, mert a szerveroldali függvény a kikapcsolt felület mellett is hívható lehet, ha telepítve van.
- **Atomi keretfoglalás** (`reserve_ai_render`): párhuzamos kattintással nem kerülhető meg. Eddig két egyidejű kérés mindkettő átment a napi limiten.
- Havi összesített **költségplafon** (`AI_MONTHLY_TOTAL`), napi limit felhasználónként (`AI_DAILY_LIMIT`).
- A bemenet ellenőrzése a foglalás előtt: a hibás kérés nem fogyaszt keretet. A sikertelen generálás visszaadja a foglalást.
- 90 mp-es időkorlát; a szolgáltató hibarészletei nem mennek ki; a CORS csak a DREAMR oldaláról enged; kulcs nélkül a függvény „kikapcsolt” választ ad.
- A bekapcsolás lépései: `docs/adatkezeles/bekapcsolas.md` → „AI-látványterv bekapcsolása”.

## Teendő most (Bence)
Ha a Supabase-projekt még létezik valahol, a `render` függvényt töröld, vagy töröld a `REPLICATE_API_TOKEN` titkot. Amíg ez él, bárki, akinek fiókja van, közvetlenül is generáltathat képet a költségedre. A `cloud.js`-ben szereplő projektcím jelenleg nem létezik, ezért valószínűleg nincs teendő.

## Szakasz lezárása
Elfogadva: [ ] · Felelős: __________ · Dátum: __________
Bizonyíték: ez a jelentés, `test/security.test.mjs` (I01-teszt), a PR.
