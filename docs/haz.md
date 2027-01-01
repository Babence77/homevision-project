# Felület felújító ingatlanosoknak

Kinek: aki megvesz egy házat, felújítja és eladja. Négy képernyő: **Lakás → Felújítás és beszerzés → Berendezés (kihagyható) → Haszon**, a végén adatlap a vevőnek.

## Bekapcsolás
- `index.html` → `<meta name="dreamr-mod" content="teljes">`. `teljes`: a hatoldalas tervező (ez az alap). `haz`: ez a felület. `proba`: ugyanez, kikapcsolt linkkel és nyomtatással (a privát próbalinkhez).
- Kipróbálás átállítás nélkül: `?mod=haz`. A megosztott adatlap (`#h=…`) mindig ebben nyílik.

## Fájlok
- `mod.js`: melyik felület induljon. `haz.js`, `haz.css`: a felület. `felujitas.js`: a számítás (felújítás, haszon), felület nélkül. Az ajánlás, az elrendezés, a bútorárak és a 3D az `app.js` meglévő motorja.

## Honnan jönnek a számok
- **Felújítás:** `felujitas.js` → `ITEMS`. Minden tételnél látszik, hogy egy kivitelező hirdetett ára, részben becslés vagy becslés. 2027-01-01-i állapot, kézzel frissítendő. A tételes összeg jóval kisebb a fővállalkozói csomagárnál (`PACKAGE`), ezért a felület mindkettőt kiírja.
- **Két számolás:** `sajat` (alap): a munkadíj egy összeg, az anyag tételenként (`OWN`). `kulcs`: kivitelezői ár anyaggal (`ITEMS`). Az `OWN` alapárai 2027-01-01-én gyűjtött piaci anyagárak vagy jelölt becslések; a munkadíj becslés, lakásonként többszörös az eltérés.
- **Ritkább munkák (`EXTRA`):** falbontás, teherhordó fal kiváltása, konvektor leszerelése, központi fűtés. Alapból kikapcsolva; a falbontás 10 m²-e csak kiinduló érték. A központi fűtésben a radiátor is benne van, ezért bekapcsolva a külön radiátor- és fűtéstétel kimarad.
- **Melyik ár számít egy tételnél:** tényleges ár, utána a kiválasztott ajánlat (szállítással), a beírt ár, a korábbi felújításból tanult ár, végül a kiinduló ár. Tartalék csak arra jár, aminek nincs tényleges ára.
- **Tanult árak:** a tényleges és a beírt árakból egységár lesz (`learn`), a következő lakás ezzel indul. A böngészőben marad (`dreamr-haz-arak-v1`).
- **Allegro:** keresőlink és kézzel beírt ár. Az ajánlatkereső API-hoz (`GET /offers/listing`) új app nem kap hozzáférést ([14335](https://github.com/allegro/allegro-api/issues/14335)).
- **Átalakítás:** szobánként megadható, mi van ott most. Ha a konyha vagy a fürdő új helyre kerül, bekerül a víz, a lefolyó és az áram átvitele. A falbontást külön kell bekapcsolni.
- **Mennyiség:** a szobák méretéből. A tető, a homlokzat és a padlás egyszintes, négyzetes házra becsült.
- **Adó:** `TAX`. Üzletszerű eladás: a haszon 89%-a után 15% szja és 13% szocho ([NAV 2. füzet](https://nav.gov.hu/pfile/file?path=/ugyfeliranytu/nezzen-utana/inf_fuz/rejtett/Informacios-fuzetek---Aktualis/02_Az-onallo-tevekenysegbol-szarmazo-jovedelem-es-adozasa)). Egyszeri eladás: 15% ([NAV](https://nav.gov.hu/Elethelyzetek-adozasa/vagyonugyek/Ingatlan-adasvetel)). Illeték: 4%, ingatlanforgalmazónak 3 vagy 2% ([BDO](https://www.bdo.hu/hu-hu/aktualitasok-blog/blog/ingatlan-es-vagyonszerzes-adozasa-2026-illetekmentesseg-es-az-ingatlaneladas-szja-ja)). Jutalék: 3% + áfa ([RealStart](https://realstart.hu/utmutato/ingatlanos-jutalek)).
- **Becsült alapérték, átírható:** 15% tartalék, 8 hónap, havi 60 000 Ft kiadás, 100 000 Ft eladási papírokra (ez nem átírható), 10% cél-haszon.

## Amit nem tud
- Nem mondja meg, mennyiért adható el a ház: az eladási árat a felhasználó írja be.
- Nem számol áfával, iparűzési adóval, osztalékadóval, hitel törlesztésével.
- A 3D vázlat, nem fotó. Az alaprajz nem építészeti terv.
- Nincs fiók: a lakások a böngészőben maradnak (legfeljebb 12).
- Az egybenyitott konyha bútora nincs a 3D-rajzon.

## Megosztás
Az adatlap linkje a szobákat és a bútorokat viszi. A vételár, a felújítás, az ajánlatok, az átalakítás és a haszon nem kerül bele (`test/haz.test.mjs` őrzi).
