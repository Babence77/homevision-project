# Böngésző- és eszközpróba (9. szakasz, T03) — kitöltendő lap

A fejlesztői gépen csak Chromium (asztali és telefonméretű emuláció) próbálható. A valódi Safari, Firefox, Android és iPhone próbát **valódi eszközön** kell elvégezni. Egy kör kb. 15 perc eszközönként.

**Cím:** https://babence77.github.io/homevision-project/ — a 9. szakasz beolvasztása után (a betöltés gyorsítása és a megosztás javítása csak onnan él).

## Vállalt támogatott kör (javaslat)
| Eszköz | Böngésző | Miért |
|---|---|---|
| Windows / macOS | Chrome, Edge (utolsó 2 főverzió) | a legtöbb asztali látogató |
| Windows / macOS | Firefox (utolsó 2 főverzió) | |
| macOS | Safari 16.4+ | a 3D-nézet importmap-et használ (Safari 16.4-től) |
| Android 10+ | Chrome | |
| iPhone, iOS 16.4+ | Safari | régebbi iOS-en a 3D helyett az egyszerű nézet fut, a többi működik |

## Próbák eszközönként
Jelölés: ✅ rendben · ⚠ kisebb hiba (írd le) · ❌ blokkoló (nem használható)

| # | Próba | Mit figyelj |
|---|---|---|
| 1 | Betöltés, „Folytatás vendégként” | 5 mp-en belül használható; nincs üres vagy szétcsúszott képernyő |
| 2 | Szoba, stílus, méret, keret | a gombok elérhetők, a számmező nem nagyít bele zavaróan (iOS) |
| 3 | **Érintés az alaprajzon** | egy bútor ujjal húzható; **ha az alaprajzon kezded a görgetést, görgethető-e az oldal?** (ismert kockázat, H-07) |
| 4 | Bútor mozgatása a ⬆⬇⬅➡ gombokkal, forgatás | |
| 5 | **3D-nézet** | megnyílik (első alkalommal pár mp töltés), ujjal forgatható, bezárható |
| 6 | Bevásárlólista, „Nyomtatás / PDF” | a PDF-ben ott az alaprajz, a tételek, a linkek |
| 7 | **Megosztás** | „Link másolása” és (telefonon) „Megosztás…”; a link másik eszközön ugyanazt a tervet nyitja |
| 8 | **Fájlmentés**: „Házam” → „Biztonsági mentés letöltése”, majd „Visszatöltés fájlból” | iPhone: a fájl a „Fájlok” appba kerül, onnan visszatölthető |
| 9 | Újratöltés | a terv (piszkozat) megmarad |
| 10 | Sötét mód, angol nyelv | olvasható, nincs magyarul maradt felirat |
| — | Belépési link (e-mail) | **nem része az első kiadásnak** (a fiók ki van kapcsolva) — nincs mit próbálni |

## Eredmény
| Eszköz / böngésző / verzió | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | Megjegyzés | Próbálta, dátum |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Chromium 156 (asztali, Windows 11) | ✅ | ✅ | — | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | automatikus útpróba (`reports/utak-2026-11-28.json`) | fejlesztő, 2026-11-28 |
| Chromium 156, 375 × 812 telefonemuláció | ✅ | ✅ | ⏳ | ✅ | ✅ | — | — | — | ✅ | — | nincs vízszintes görgetés; a valódi érintés nem emulálható | fejlesztő, 2026-11-28 |
| | | | | | | | | | | | | |

A blokkoló (❌) hibát vedd fel a `docs/kiadas/hibajegyzek.md`-be P0 vagy P1 súllyal.
