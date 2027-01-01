# Felület felújító ingatlanosoknak

Kinek: aki megvesz egy házat, felújítja és eladja. Négy képernyő: **Ház → Felújítás → Berendezés → Haszon**, a végén adatlap a vevőnek.

## Bekapcsolás
- `index.html` → `<meta name="dreamr-mod" content="teljes">`. `teljes`: a hatoldalas tervező (ez az alap). `haz`: ez a felület. `proba`: ugyanez, kikapcsolt linkkel és nyomtatással (a privát próbalinkhez).
- Kipróbálás átállítás nélkül: `?mod=haz`. A megosztott adatlap (`#h=…`) mindig ebben nyílik.

## Fájlok
- `mod.js`: melyik felület induljon. `haz.js`, `haz.css`: a felület. `felujitas.js`: a számítás (felújítás, haszon), felület nélkül. Az ajánlás, az elrendezés, a bútorárak és a 3D az `app.js` meglévő motorja.

## Honnan jönnek a számok
- **Felújítás:** `felujitas.js` → `ITEMS`. Minden tételnél látszik, hogy egy kivitelező hirdetett ára, részben becslés vagy becslés. 2027-01-01-i állapot, kézzel frissítendő. A tételes összeg jóval kisebb a fővállalkozói csomagárnál (`PACKAGE`), ezért a felület mindkettőt kiírja.
- **Mennyiség:** a szobák méretéből. A tető, a homlokzat és a padlás egyszintes, négyzetes házra becsült.
- **Adó:** `TAX`. Üzletszerű eladás: a haszon 89%-a után 15% szja és 13% szocho ([NAV 2. füzet](https://nav.gov.hu/pfile/file?path=/ugyfeliranytu/nezzen-utana/inf_fuz/rejtett/Informacios-fuzetek---Aktualis/02_Az-onallo-tevekenysegbol-szarmazo-jovedelem-es-adozasa)). Egyszeri eladás: 15% ([NAV](https://nav.gov.hu/Elethelyzetek-adozasa/vagyonugyek/Ingatlan-adasvetel)). Illeték: 4%, ingatlanforgalmazónak 3 vagy 2% ([BDO](https://www.bdo.hu/hu-hu/aktualitasok-blog/blog/ingatlan-es-vagyonszerzes-adozasa-2026-illetekmentesseg-es-az-ingatlaneladas-szja-ja)). Jutalék: 3% + áfa ([RealStart](https://realstart.hu/utmutato/ingatlanos-jutalek)).
- **Becsült alapérték, átírható:** 15% tartalék, 8 hónap, havi 60 000 Ft kiadás, 100 000 Ft eladási papírokra (ez nem átírható), 10% cél-haszon.

## Amit nem tud
- Nem mondja meg, mennyiért adható el a ház: az eladási árat a felhasználó írja be.
- Nem számol áfával, iparűzési adóval, osztalékadóval, hitel törlesztésével.
- A 3D vázlat, nem fotó. Az alaprajz nem építészeti terv.
- Nincs fiók: a ház a böngészőben marad, egyszerre egy ház.

## Megosztás
Az adatlap linkje a szobákat és a bútorokat viszi. A vételár, a felújítás és a haszon nem kerül bele (`test/haz.test.mjs` őrzi).
