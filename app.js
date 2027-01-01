  // O03: ha ez a program más kiadásból jön, mint a HTML (gyorsítótár frissítés után), egyszer újratöltjük az oldalt
  if(DRCatalog.staleBuild&&DRCatalog.staleBuild('dreamr-v34')) throw new Error('DREAMR: új kiadás — az oldal újratöltődik');
  // ---- KATALÓGUS (3. szakasz, C01) ----
  // A termékadat a data/catalog.json-ban él (séma: schemas/product.schema.json). A catalog.js tölti be,
  // és csak utána indítja ezt a fájlt. Termék felvétele vagy módosítása nem igényli az app logikájának módosítását.
  const CAT=DRCatalog.current;
  // Egyszerű ház-felület (haz.js, docs/haz.md): ugyanez a motor, másik képernyő. A hatoldalas felület ilyenkor nem rajzol.
  const HAZ=window.DRHaz&&window.DRHaz.on?window.DRHaz:null;
  const META={}; Object.entries(CAT.categories).forEach(([id,c])=>META[id]={cat:c.label.hu,icon:c.icon,floor:c.floor,plan:c.plan});
  let PRICE_DATE='2026-08-29'; // az árellenőrzés dátuma — a prices.json betöltése automatikusan frissíti
  let PRICE_DATE_HU='2026. augusztus 29-i', PRICE_DATE_EN='29 August 2026';
  // Egy szoba tételei a választott stílusban (alapajánlat elöl) — a szobák felépítése is a katalógusban van.
  // R06: a teljes katalógusból (keresésből) választott, azonos kategóriájú termék is a tétel opciója lesz.
  const getSlotsFor=(room,style)=>CAT.slotsFor(room,style).map(slot=>{
    const v=state.sel[room+':'+style+':'+slot.id];
    if(v&&!slot.options.some(o=>o.vid===v)){ const o=CAT.variant(v); if(o&&o.category===slot.category) return {...slot,options:[...slot.options,o]}; }
    return slot;
  });
  // 5. szakasz: ajánlómotor (szűrés → rangsor → kerethez igazítás → indoklás → keresés) és közös elhelyezőmotor (2D + 3D)
  const RECO=window.DRReco, LY=window.DRLayout;
  function getSlots(){ return getSlotsFor(state.room,state.style); }

  const STYLES=[{id:'modern',label:'Modern'},{id:'skandinav',label:'Skandináv'},{id:'minimalista',label:'Minimalista'},{id:'japandi',label:'Japandi'},{id:'luxus',label:'Luxus'},{id:'ipari',label:'Ipari'}];
  // Béta: a helyiségtípusok (név, ikon, csoport) a katalógusból jönnek — új helyiség felvétele csak adatmódosítás.
  const ROOM_TYPES=CAT.roomTypes||{};
  const ROOMS=Object.keys(CAT.rooms).sort((a,b)=>{ const k=Object.keys(ROOM_TYPES); return (k.indexOf(a)+1||99)-(k.indexOf(b)+1||99); }).map(id=>({id,label:ROOM_TYPES[id]?.label?.hu||id,icon:ROOM_TYPES[id]?.icon||'',group:ROOM_TYPES[id]?.group||'living'}));
  const PAINT={name:"Héra Prémium",can:5,price:7490,coverage:9};
  const COATS=2, OPENINGS=5;
  const COLORS=[
    {id:'white',name:"Tiszta fehér",hex:"#f4f3ef"},{id:'greige',name:"Meleg greige",hex:"#ddd5c7"},
    {id:'grey',name:"Világosszürke",hex:"#cfd4d8"},{id:'sage',name:"Zsályazöld",hex:"#b9c4b1"},
    {id:'blue',name:"Ködkék",hex:"#b6c6d0"},{id:'sand',name:"Homok bézs",hex:"#e6d8bd"},
    {id:'terra',name:"Terrakotta",hex:"#cf9077"},{id:'char',name:"Antracit",hex:"#6b7178"},
    {id:'cream',name:"Krémfehér",hex:"#efe8dc"},{id:'travertine',name:"Travertin",hex:"#dccdb4"}
  ];
  const STORE_LABEL={ikea:'IKEA',jysk:'JYSK',momax:'MÖMAX',mobelix:'MÖBELIX',kondela:'KONDELA',bonami:'BONAMI',juro:'JURO · MISKOLC',rutin:'RUTIN · BARCIKA',butornekem:'BÚTOR NEKEM · MISKOLC'};
  const escapeHtml=value=>String(value==null?'':value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  // S06: külső (bolti, feedből jövő, mentett) link csak https lehet — javascript:, data: és társai nem
  const safeUrl=u=>typeof u==='string'&&/^https:\/\/[^\s"'<>]+$/i.test(u)?u:'#';
  const HEX6=/^#[0-9a-fA-F]{6}$/;
  // 7–8. szakasz: az első kiadás fiók, felhőmentés és AI nélkül indul (cloud.js: DRFeatures)
  const FEATURES=window.DRFeatures||{cloud:false,ai:false};
  function productPhoto(it){
    // C05: a kép a katalógusból jön (a termék saját bolti oldaláról, elérhetőség-ellenőrzéssel); hiányzó vagy elérhetetlen kép helyett érthető jelzés
    const im=it.variant&&it.variant.image, image=im&&im.url&&(im.status==='verified'||im.status==='unchecked')&&safeUrl(im.url)!=='#'?im.url:null, label=t('imgMissing');
    return `<figure class="product-photo">${image?`<img src="${escapeHtml(image)}" alt="${escapeHtml(t('photoAlt').replace('{name}',it.name))}" loading="lazy" decoding="async" referrerpolicy="no-referrer">`:''}<span class="photo-fallback" ${image?'hidden':''}><small>${label}</small></span><span class="photo-store-logo ${it.store}">${STORE_LABEL[it.store]||String(it.store).toUpperCase()}</span>${image?`<figcaption class="photo-src">${t('photoStore')}</figcaption>`:''}</figure>`;
  }
  // Kép a bútor mellé: alatta mindig a saját rajzunk (rajzok.js), rajta a bolti fotó, ha van és betöltött.
  const photoUrl=o=>{ const im=o&&o.variant&&o.variant.image; return im&&im.url&&(im.status==='verified'||im.status==='unchecked')&&safeUrl(im.url)!=='#'?im.url:null; };
  const photoSeen=new Map();   // url → betöltött-e; újrarajzoláskor nem villan, a hibásat nem kéri újra
  const thumb=(o,cls)=>{ const u=photoUrl(o), st=u?photoSeen.get(u):false;
    return `<span class="th ${cls||''}${st?' has-photo':''}">${window.DRRajz?window.DRRajz.svg(o.category||o.id,finishFor(o)):''}${u&&st!==false?`<img src="${safeUrl(u)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`:''}</span>`; };
  const onPhoto=ok=>e=>{ const i=e.target, box=i&&i.tagName==='IMG'&&i.parentNode; if(!box||!box.classList||!box.classList.contains('th')) return;
    photoSeen.set(i.getAttribute('src'),ok); box.classList.toggle('has-photo',ok); if(!ok) i.remove(); };
  document.addEventListener('load',onPhoto(true),true); document.addEventListener('error',onPhoto(false),true);
  // 4. szakasz: a boltok listája a katalógusból jön — új partner felvételéhez nem kell kódot módosítani
  const STORES=(()=>{ const known=['ikea','jysk','momax','mobelix'], inUse=new Set(CAT.allItems().map(i=>i.store)); return [...known.filter(s=>inUse.has(s)),...[...inUse].filter(s=>!known.includes(s)).sort()]; })();
  const storeShort=s=>(STORE_LABEL[s]||String(s||'').toUpperCase()).split(' · ')[0];
  const storeBadge=s=>`<span class="store ${s}">${STORE_LABEL[s]||s.toUpperCase()}</span>`;
  const state={room:'nappali', style:'modern', palette:null, paint:{line:'platinum',ceiling:false,primer:true,exact:false,walls:null,surface:'sima',win:1,door:1}, layer:'butor', tech:[], techTool:null, techSel:null, palTab:'ajanlott', palSlot:'wall', customPal:null, off:new Set(), layoutOmit:new Set(), layoutQty:{}, quantity:{}, itemColors:{}, tvPlacement:null, color:'white', budget:600000, sel:{}, replaced:{}, fulfillment:'delivery', zone:null, compareSnap:null, pos:{}, openCmp:new Set(), lang:'hu', stores:new Set(STORES), search:'', house:[],
    // 5. szakasz: zárolt tételek, az ajtó helye, forgatás, kijelölt alaprajzi elem, a választások eredete (visszavonáshoz), a keret-igazítás naplója
    locked:new Set(), door:{...window.DRLayout.DOOR_DEFAULT}, rot:{}, selBlock:null, picked:{}, auto:{sel:{},off:[],qty:{}}, budgetLog:null};
  const fmt=n=>n.toLocaleString(state.lang==='hu'?'hu-HU':'en-US');
  let guestMode=true;   // nincs belépőkapu: a Bemutató nyílik meg, belépni a fiók gombbal lehet

  // ---- I18N ----
  const T={
    hu:{precisionNote:'A szélesség és mélység katalógusadat; a magasság és szín részben becsült. Az ajtó-, ablak- és közlekedési helyigény nincs ellenőrizve. Az AI-kép illusztráció, nem méretezett terv.',layoutBlocked:'Ide nem helyezhető a bútor: fal vagy másik bútor akadályozza.',layoutOmitted:'Nincs szabad hely: {items}. Ezek nem szerepelnek az összegben.',transitionCaption:'A térből otthon lesz.',navPlanner:'Tervező',navFurniture:'Bútorok',navSummary:'Összegzés',startPlanning:'Kezdj tervezni',heroKicker:'AI lakberendezés · valódi termékek',heroProof:'✓ Valós árak · ✓ 3D nézet · ✓ PDF-ajánlat',heroBefore:'Előtte',heroAfter:'DREAMR terv',heroCompare:'Előtte–utána összehasonlítás',heroDemo:'Illusztráció · nem a jelenlegi szobaterv',plannerIntroTitle:'Építsd fel a szobád.',plannerIntroText:'Először a teret állítjuk be, utána jöhetnek a bútorok, a színek és a büdzsé.',try:'Próbáld ki',kicker:'Interaktív tervező · valódi árak',planner:'tervező',
      sub:'Töltsd ki a szobád adatait, válassz stílust, és építsd fel az otthonod valódi bútorokból. <strong>Árak, alternatívák és vásárlási lista</strong> egy helyen.',
      b1:'14 helyiségtípus',b2:'6 stílus',b3:'4 bolt',b4:'méretre szabva',b5:'büdzsére',b6:'PDF-ajánlat',
      selRoom:'Szobatípus',selStyle:'Stílus',sizeH:'Szoba mérete',sizeP:'A két oldal hossza és a belmagasság (méterben).',
      len:'Hossz (m)',wid:'Szélesség (m)',hei:'Belmagasság (m)',pSmall:'Kicsi · 2,5×3',pMed:'Közepes · 4×5',pLarge:'Nagy · 5×6',
      planH:'Alaprajz (felülnézet)',planP:'Húzd át a bútorokat! A be nem férő, kikapcsolt darabok nem látszanak.',
      reset:'↺ Elrendezés visszaállítása',exportBtn:'Ajánlat (PDF)',planHint:'Fogd meg és húzd a bútort.',
      legFurn:'Bútor',legRug:'Szőnyeg',legWall:'Falszín',
      pmH:"Méretek",pmBadgeEst:"Becslés · ±10–15%",pmBadgeExact:"Pontos, a te méreteidből",pmEstToggle:"Nincs pontos méretem",pmEstHint:"Pipáld be, ha nem tudod lemérni. Ekkor becsléssel számolunk, és ezt jelezzük is.",pmEstNote:"Becslés: a szoba méretéből és szabványos nyílásméretekből számolunk (ablak 120 × 140 cm, ajtó 90 × 210 cm). A ráhagyást 5%-kal megemeljük. Pontos eredményhez mérd le a falakat.",pmExactNote:"Mérőszalaggal vagy lézerrel, centiben. A fal hosszát a padló mentén mérd, sarokból sarokba; a magasságot a padlótól a plafonig. Minden ablakot, ajtót, beépített bútort és csempét add hozzá: ezeket levonjuk, a kávát és a kiugrásokat hozzáadjuk.",pmWin:"Ablakok",pmDoor:"Ajtók",pmWall:"{n}. fal",pmLen:"Hossz (cm)",pmHei:"Magasság (cm)",pmOpW:"Szélesség",pmOpH:"Magasság",pmKava:"Káva mélysége",pmPillar:"Kiugrás mélysége",pmRemove:"{x} törlése",pmCalc:"Számítás",pmK_ablak:"Ablak",pmK_ajto:"Ajtó",pmK_beepitett:"Beépített bútor / csempe",pmK_kiugras:"Kiugrás / pillér",pmReset:"Visszaállítás a szoba méreteire",pmSurface:"A fal állapota",pmS_sima:"Sima, festett fal",pmS_uj:"Új glett / gipszkarton",pmS_durva:"Durva vakolat",pmSH_sima:"+10% ráhagyás",pmSH_uj:"+15%, alapozó kell",pmSH_durva:"+20%, jobban fogy",pmFormula:"Számolás: {a} m² × {c} réteg ÷ {v} m²/l × {k} (ráhagyás) = {l} falfesték.",pmHow:"Hogyan számolunk? (5 lépés)",pmSteps:"<li><b>Fal = hossz × magasság</b>, falanként külön. Például 4,20 m × 2,60 m = 10,92 m².</li><li><b>Levonjuk, amit nem festünk:</b> ablak, ajtó, beépített bútor, csempe (szélesség × magasság).</li><li><b>Hozzáadjuk, amit sokan elfelejtenek:</b> a kávát, vagyis a nyílás körüli falrész két oldalát és tetejét: (2 × magasság + szélesség) × mélység; a pillér két oldalát: 2 × mélység × magasság.</li><li><b>Liter = felület × rétegek ÷ kiadósság.</b> A kiadósság a gyártói adatlapról jön; ha tartományt ad meg, a kisebbik számmal számolunk.</li><li><b>Ráhagyás a fal állapota szerint:</b> sima falnál +10%, új glettnél vagy gipszkartonnál +15%, durva vakolatnál +20%. Végül a legolcsóbb kiszerelés-kombinációt ajánljuk.</li>",pmHonest:"Őszintén: a megadott méretekből a számolás pontos. A tényleges fogyás a falon is múlik (mennyire szív, hogyan hordják fel), ezért a kisebbik kiadóssággal és ráhagyással számolunk. Így a festék biztosan elég, és csak kevés marad.",layerFurn:"Bútorok",layerTech:"Technika",layerAria:"Alaprajz rétege",tk_konnektor:"Konnektor",tk_kapcsolo:"Kapcsoló",tk_antenna:"TV/net aljzat",tk_radiator:"Radiátor",tk_klima:"Klíma",techIntro:"Jelöld be, ami már a falon van: válassz elemet, majd koppints a fal mentén a + jelre. Szólunk, ha bútor takarja, vagy rossz helyen van — és javaslunk is.",techPick:"Válassz elemet, aztán koppints a falon a + jelre.",techPlacing:"Most: {x} — koppints a fal mentén egy + jelre.",techCancel:"Mégse",techSel:"Kiválasztva",techMoveL:"10 cm-rel balra / feljebb a fal mentén",techMoveR:"10 cm-rel jobbra / lejjebb a fal mentén",techDown:"5 cm-rel lejjebb",techUp:"5 cm-rel feljebb",techDel:"Törlés",techHeight:"magasság {h} cm",st_meglevo:"Meglévő",st_uj:"Új kiállás",st_athelyez:"Áthelyezés",techStatus:"Teendő",techWarnH:"Figyelmeztetések",techSuggH:"Javaslatok",techAccept:"Elfogadom",techAcceptAll:"Mindet elfogadom",techNone:"Nincs figyelmeztetés.",techNoSugg:"Nincs több javaslat.",tw_door:"{x}: az ajtónyílásba esik.",tw_covered:"{x}: eltakarja a(z) {by}. Hosszabbító kellene, vagy tedd máshova.",tw_coveredSwitch:"{x}: a(z) {by} eltakarja, nem érhető el.",tw_hinge:"{x}: a zsanér oldalán van — sötétben a kilincs felőli oldalon keresed.",tw_radiator:"{x}: a(z) {by} 25 cm-en belül áll előtte, rosszabbul fűt.",tw_klima:"{x}: közvetlenül a(z) {by} felé fúj.",tw_behindTv:"{x}: a TV mögött, jó helyen.",ts_tvSocket:"Konnektor a TV mögé",ts_tvAntenna:"TV/net aljzat a TV mögé",ts_sofaSocket:"Konnektor a kanapé végéhez (állólámpa, töltő)",ts_bedSocket:"Konnektor az ágy mellé",ts_deskSocket:"Konnektor az íróasztal fölé",ts_switchAdd:"Kapcsoló a kilincs oldalára",ts_switchMove:"A kapcsoló áthelyezése a kilincs oldalára",ts_acMove:"A klíma áthelyezése olyan falra, ahol nem ülőhelyre fúj",w_top:"Felső fal",w_bottom:"Alsó fal",w_left:"Bal fal",w_right:"Jobb fal",wp_top:"{p} cm a bal saroktól",wp_bottom:"{p} cm a bal saroktól",wp_left:"{p} cm a felső saroktól",wp_right:"{p} cm a felső saroktól",elH:"Villanyszerelő-lista",elP:"Falanként, a saroktól mért hellyel és magassággal. Kinyomtatva vagy PDF-ben odaadhatod a szakembernek.",elCols:["#","Fal","Elem","Hely","Magasság","Teendő"],elFrom:"régi hely: {w}, {p}",elPrint:"Nyomtatás / PDF",elEmpty:"Még nincs bejelölt elem.",elNote:"A magasságok ajánlott értékek. A szerelést villanyszerelő végezze; klímát és gázos fűtést csak jogosult szakember szerelhet be. Falbontás előtt kérdezd meg, hol futnak a vezetékek.",paintH:'Festék — szín, liter, doboz',paintP:'Válassz színt és festéket — kiszámoljuk, hány liter kell, és melyik doboz-kombináció a legolcsóbb.',paintVerified:'gyártói adat',paintEstimated:'óvatos becslés',paintCeil:'Mennyezet festése (fehér)',paintPrimer:'Mélyalapozó (a gyártó előírja)',paintCeilShort:'mennyezet',paintWalls:'Falak',paintNeed:'kell',paintCoats:'réteg',paintCeilRow:'Mennyezet — fehér',paintPrimerRow:'Mélyalapozó',paintSrcVerified:'Kiadósság a gyártó műszaki adatlapja szerint: {v}.',paintSrcEst:'A kiadósság becslés (a gyártó nem ad meg számot) — inkább több, mint kevés.',paintTint:'Színes kikeverésnél az ár eltérhet.',paintObi:'Árak: OBI, {d}.',housePaintH:'Festéklista a teljes házra',housePaintP:'Szobák összevonva, színenként — a maradékok miatt gyakran olcsóbb, mint szobánként venni.',houseSaveHint:'Mentsd el a szobákat, és itt összeáll a ház festéklistája.',paintNone:'Nincs kiválasztva',paintLabelNone:'Falfesték',
      paintNet:'Falfelület (2 réteg, ajtó/ablak levonva)',paintLiters:'Festékigény (9 m²/liter)',paintCans:'Szükséges kiszerelés',paintCost:'Festékköltség',cans:'× 5 L doboz',
      budgetH:'Büdzsé',budgetP:'Állítsd be a keretet — jelezzük, belefér-e, és egy kattintással hozzáigazítjuk.',budgetField:'Keret (Ft)',autofit:'Igazítás a kerethez',
      searchPh:'Keresés a bútorok közt…',storesLabel:'Boltok:',cheapAll:'⤓ Legolcsóbb mindenhol',
      listLabel:'Bútorlista',listH:'Az összeállítás elemei',on:'bekapcsolva',fit:'befér',
      sumLabel:'Becsült összköltség',brkFurn:'Bútorok',brkPaint:'Falfesték',budgetWord:'Keret:',
      within:'✓ Belefér a keretbe — marad ',within2:' Ft.',fitState:'Belefér',overState:'Túllépve',over1:'Túllépve ',over2:' Ft-tal — nyomd meg az „Igazítás a kerethez" gombot, vagy válts olcsóbb alternatívára.',
      fillLabel:'Mennyire tölti ki a szobát',floorPct:'A padló ~',floorPct2:'%-a bútor',
      fillAiry:'Levegős',fillComfy:'Kényelmes',fillTight:'Kicsit zsúfolt',fillCrowd:'Túl zsúfolt',
      note:'Az árak <strong>'+PRICE_DATE_HU+'</strong> tájékoztató árak. A pontos árat a termék oldalán ellenőrizd.',exportFull:'Ajánlat letöltése (PDF)',
      buy:'Megnézem a boltban →',cheapest:'✓ ez a legolcsóbb',cheaperPre:'legolcsóbb: ',prices:'Árak',cmpSel:'kiválasztva',cmpCheap:'legolcsóbb',nofit:'Nem fér be',
      tips:'<strong>Tippek:</strong> a ◀ ▶ nyilakkal válts a valódi alternatívák között (a „legolcsóbb" jelzés segít); az alaprajzon <strong>húzd</strong> a bútorokat a helyükre; a méret, festék és büdzsé mind automatikusan követi a választásod; végül a <strong>Ajánlat</strong> gombbal PDF-et menthetsz az ügyfélnek.',
      footL:'© 2026 DREAMR — Lakberendező tervező',footR:'Árak: ikea.com/hu, jysk.hu · '+PRICE_DATE,
      exTitle:'Berendezési ajánlat — DREAMR',exStyle:'stílus',exWall:'falszín',exNone:'nincs',exDate:'dátum',exCat:'Kategória',exProd:'Termék',exStore:'Bolt',exPrice:'Ár',exFurn:'Bútorok',exPaint:'Falfesték',exTotal:'Végösszeg',exNote:'Az árak tájékoztató jellegűek ('+PRICE_DATE+'), a boltok oldalán ellenőrizhetők. Készült a DREAMR tervezővel.',
      noneItem:'Nincs festés',belm:'belmagasság',shoppingBtn:'Bevásárlólista',slTitle:'Bevásárlólista — bolt szerint',slItems:'tétel',slTotal:'Végösszeg',slOpen:'Megnézem →',slPrint:'Nyomtatás / PDF',slClose:'Bezárás',view3d:'3D nézet',d3Title:'3D nézet',d3Hint:'Húzd a bútort a mozgatáshoz · az üres részt a forgatáshoz · görgő = nagyítás',d3NoLib:'A 3D nézethez internet szükséges.',houseBtn:'Házam',saveRoomBtn:'Mentés a házamba',houseTitle:'A házam — mentett szobák',houseEmpty:'Még nincs mentett szoba. Állíts össze egy szobát, és mentsd el a szobatípus nevével!',load:'Betöltés',del:'Törlés',houseTotal:'Teljes ház összesen',houseShop:'Teljes ház – bevásárlólista',shareBtn:'Megosztás linkkel',shareCopied:'✓ Link a vágólapon!',shareFail:'Másold ki a linket:',
      accSignIn:'Add meg az e-mail címed — belépő linket küldünk:',accSent:'Elküldve! Nyisd meg az e-mailben kapott linket.',accSignedIn:'Bejelentkezve:',accSignOut:'Kijelentkezés',accSynced:'A Házam mentések mostantól a fiókodba is mentődnek.',accUpload:'Van {n} helyi mentésed. Feltöltsük a fiókodba?',
      aiBtn:'AI látványterv',authWelcome:'Üdvözöljük',authSub:'Jelentkezzen be a mentett szobáihoz',authCreate:'Fiók létrehozása',authCreateSub:'Mentse el terveit, bármely eszközön',authGoogle:'Folytatás Google-lel',authOr:'vagy',authName:'Név',authEmail:'E-mail cím',authPass:'Jelszó',authSignIn:'Belépés',authSignUp:'Regisztráció',authNew:'Még nincs fiókja?',authHave:'Már van fiókja?',authMagic:'Belépés jelszó nélkül, e-mailes linkkel',authFill:'Kérjük, töltse ki az e-mailt és a jelszót.',authShort:'A jelszó legalább 6 karakter legyen.',authConfirm:'Megerősítő e-mailt küldtünk — nyissa meg a levélben lévő linket.',aiWorking:'⏳ Készül… (kb. fél perc)',aiLogin:'Az AI-látványtervhez jelentkezz be a gombbal!',aiLimit:'Mára elfogyott az AI-képkereted (5 kép/nap). Holnap újra próbálhatod!',aiErr:'Hiba történt a kép készítése közben. Próbáld újra!',aiLeft:'Hátralévő képek ma:'},
    en:{precisionNote:'Width and depth use catalog data; height and colour are partly estimated. Door, window and circulation clearances are not checked. The AI image is an illustration, not a dimensioned plan.',layoutBlocked:'Cannot place furniture here: a wall or another item blocks it.',layoutOmitted:'No free space: {items}. These items are excluded from the total.',transitionCaption:'Turning your space into a home.',navPlanner:'Planner',navFurniture:'Furniture',navSummary:'Summary',startPlanning:'Start planning',heroKicker:'AI interior design · real products',heroProof:'✓ Real prices · ✓ 3D view · ✓ PDF offer',heroBefore:'Before',heroAfter:'DREAMR design',heroCompare:'Before and after comparison',heroDemo:'Illustration · not your current room design',plannerIntroTitle:'Build your room.',plannerIntroText:'Start with the space, then choose the furniture, colours and budget.',try:'Try it',kicker:'Interactive planner · real prices',planner:'planner',
      sub:'Enter your room details, choose a style, and build your home with real furniture. <strong>Prices, alternatives and a shopping list</strong> in one place.',
      b1:'14 room types',b2:'6 styles',b3:'4 stores',b4:'fits your room',b5:'fits your budget',b6:'PDF offer',
      selRoom:'Room type',selStyle:'Style',sizeH:'Room size',sizeP:'Length of the two sides and the ceiling height (in metres).',
      len:'Length (m)',wid:'Width (m)',hei:'Ceiling (m)',pSmall:'Small · 2.5×3',pMed:'Medium · 4×5',pLarge:'Large · 5×6',
      planH:'Floor plan (top view)',planP:'Drag the furniture! Items that don’t fit or are off are hidden.',
      reset:'↺ Reset layout',exportBtn:'Offer (PDF)',planHint:'Grab and drag the furniture.',
      legFurn:'Furniture',legRug:'Rug',legWall:'Wall colour',
      pmH:"Measurements",pmBadgeEst:"Estimate · ±10–15%",pmBadgeExact:"Exact, from your measurements",pmEstToggle:"I don’t have exact measurements",pmEstHint:"Tick this if you can’t measure. We then estimate, and say so.",pmEstNote:"Estimate: we use the room size and standard openings (window 120 × 140 cm, door 90 × 210 cm), with 5% extra margin. Measure the walls for an exact result.",pmExactNote:"Use a tape or laser, in centimetres. Measure wall length along the floor, corner to corner; height from floor to ceiling. Add every window, door, built-in unit and tiled area: we subtract them and add reveals and pillars.",pmWin:"Windows",pmDoor:"Doors",pmWall:"Wall {n}",pmLen:"Length (cm)",pmHei:"Height (cm)",pmOpW:"Width",pmOpH:"Height",pmKava:"Reveal depth",pmPillar:"Pillar depth",pmRemove:"Remove {x}",pmCalc:"Calculation",pmK_ablak:"Window",pmK_ajto:"Door",pmK_beepitett:"Built-in / tiles",pmK_kiugras:"Pillar / recess",pmReset:"Reset to room size",pmSurface:"Wall condition",pmS_sima:"Smooth, painted",pmS_uj:"New plaster / drywall",pmS_durva:"Rough render",pmSH_sima:"+10% margin",pmSH_uj:"+15%, primer needed",pmSH_durva:"+20%, uses more",pmFormula:"Calculation: {a} m² × {c} coats ÷ {v} m²/l × {k} (margin) = {l} wall paint.",pmHow:"How we calculate (5 steps)",pmSteps:"<li><b>Wall = length × height</b>, wall by wall. E.g. 4.20 m × 2.60 m = 10.92 m².</li><li><b>We subtract what is not painted:</b> windows, doors, built-ins, tiles (width × height).</li><li><b>We add what people forget:</b> reveals, the two sides and top around an opening: (2 × height + width) × depth; pillars: 2 × depth × height.</li><li><b>Litres = area × coats ÷ coverage.</b> Coverage comes from the maker’s data sheet; if it gives a range, we use the lower value.</li><li><b>Margin by wall condition:</b> smooth +10%, new plaster or drywall +15%, rough render +20%. Then we suggest the cheapest can combination.</li>",pmHonest:"Honestly: from your measurements the maths is exact. Real use also depends on the wall (absorbency, application), so we use the lower coverage and a margin. You will have enough paint, with little left over.",layerFurn:"Furniture",layerTech:"Services",layerAria:"Plan layer",tk_konnektor:"Socket",tk_kapcsolo:"Switch",tk_antenna:"TV/data point",tk_radiator:"Radiator",tk_klima:"Air con",techIntro:"Mark what is already on the walls: pick an item, then tap a + along a wall. We warn you if furniture covers it or it sits badly — and suggest fixes.",techPick:"Pick an item, then tap a + on a wall.",techPlacing:"Now placing: {x} — tap a + along a wall.",techCancel:"Cancel",techSel:"Selected",techMoveL:"10 cm left / up along the wall",techMoveR:"10 cm right / down along the wall",techDown:"5 cm lower",techUp:"5 cm higher",techDel:"Delete",techHeight:"height {h} cm",st_meglevo:"Existing",st_uj:"New point",st_athelyez:"Move",techStatus:"To do",techWarnH:"Warnings",techSuggH:"Suggestions",techAccept:"Accept",techAcceptAll:"Accept all",techNone:"No warnings.",techNoSugg:"No more suggestions.",tw_door:"{x}: falls in the door opening.",tw_covered:"{x}: covered by the {by}. You would need an extension lead — or move it.",tw_coveredSwitch:"{x}: covered by the {by}, out of reach.",tw_hinge:"{x}: on the hinge side — in the dark you reach for the handle side.",tw_radiator:"{x}: the {by} stands within 25 cm in front, it heats worse.",tw_klima:"{x}: blows straight at the {by}.",tw_behindTv:"{x}: behind the TV, a good spot.",ts_tvSocket:"Socket behind the TV",ts_tvAntenna:"TV/data point behind the TV",ts_sofaSocket:"Socket at the sofa end (lamp, charger)",ts_bedSocket:"Socket by the bed",ts_deskSocket:"Socket above the desk",ts_switchAdd:"Switch on the handle side",ts_switchMove:"Move the switch to the handle side",ts_acMove:"Move the air con to a wall where it does not blow at seating",w_top:"Top wall",w_bottom:"Bottom wall",w_left:"Left wall",w_right:"Right wall",wp_top:"{p} cm from the left corner",wp_bottom:"{p} cm from the left corner",wp_left:"{p} cm from the top corner",wp_right:"{p} cm from the top corner",elH:"Electrician’s list",elP:"Wall by wall, with position from the corner and height. Print it or save as PDF for the tradesperson.",elCols:["#","Wall","Item","Position","Height","To do"],elFrom:"old spot: {w}, {p}",elPrint:"Print / PDF",elEmpty:"Nothing marked yet.",elNote:"Heights are suggestions. Wiring must be done by an electrician; air con and gas heating only by a licensed installer. Ask where cables run before drilling.",paintH:'Paint — colour, litres, cans',paintP:'Pick a colour and a paint — we calculate the litres and the cheapest can combination.',paintVerified:'maker data',paintEstimated:'cautious estimate',paintCeil:'Paint the ceiling (white)',paintPrimer:'Primer (required by the maker)',paintCeilShort:'ceiling',paintWalls:'Walls',paintNeed:'needed',paintCoats:'coats',paintCeilRow:'Ceiling — white',paintPrimerRow:'Primer',paintSrcVerified:'Coverage per the maker\'s datasheet: {v}.',paintSrcEst:'Coverage is an estimate (no maker figure) — rather more than too little.',paintTint:'Tinted colours may cost differently.',paintObi:'Prices: OBI, {d}.',housePaintH:'Paint list for the whole house',housePaintP:'Rooms merged per colour — leftovers often make it cheaper than buying per room.',houseSaveHint:'Save your rooms and the house paint list builds up here.',paintNone:'Not selected',paintLabelNone:'Wall paint',
      paintNet:'Wall area (2 coats, minus door/window)',paintLiters:'Paint needed (9 m²/litre)',paintCans:'Cans required',paintCost:'Paint cost',cans:'× 5 L can',
      budgetH:'Budget',budgetP:'Set your budget — we show if it fits, and adjust it in one click.',budgetField:'Budget (Ft)',autofit:'Fit to budget',
      searchPh:'Search the furniture…',storesLabel:'Stores:',cheapAll:'⤓ Cheapest everywhere',
      listLabel:'Furniture list',listH:'Your selection',on:'on',fit:'fit',
      sumLabel:'Estimated total',brkFurn:'Furniture',brkPaint:'Wall paint',budgetWord:'Budget:',
      within:'✓ Within budget — ',within2:' Ft left.',fitState:'Fits',overState:'Over',over1:'Over by ',over2:' Ft — press “Fit to budget”, or switch to a cheaper alternative.',
      fillLabel:'How full the room is',floorPct:'~',floorPct2:'% of the floor is furniture',
      fillAiry:'Airy',fillComfy:'Comfortable',fillTight:'A bit tight',fillCrowd:'Too crowded',
      note:'Prices are indicative, as of <strong>'+PRICE_DATE_EN+'</strong>. Check the exact price on the product page.',exportFull:'Download offer (PDF)',
      buy:'View in store →',cheapest:'✓ cheapest',cheaperPre:'cheapest: ',prices:'Prices',cmpSel:'selected',cmpCheap:'cheapest',nofit:'Doesn’t fit',
      tips:'<strong>Tips:</strong> use the ◀ ▶ arrows to switch between real alternatives (the “cheapest” tag helps); <strong>drag</strong> the furniture on the plan; size, paint and budget all update automatically; finally use the <strong>Offer</strong> button to save a PDF for your client.',
      footL:'© 2026 DREAMR — Interior planner',footR:'Prices: ikea.com/hu, jysk.hu · '+PRICE_DATE,
      exTitle:'Furnishing offer — DREAMR',exStyle:'style',exWall:'wall',exNone:'none',exDate:'date',exCat:'Category',exProd:'Product',exStore:'Store',exPrice:'Price',exFurn:'Furniture',exPaint:'Wall paint',exTotal:'Total',exNote:'Prices are indicative ('+PRICE_DATE+'), verify on the store pages. Made with the DREAMR planner.',
      noneItem:'No paint',belm:'ceiling',shoppingBtn:'Shopping list',slTitle:'Shopping list — by store',slItems:'items',slTotal:'Total',slOpen:'Open →',slPrint:'Print / PDF',slClose:'Close',view3d:'3D view',d3Title:'3D view',d3Hint:'Drag furniture to move · drag empty space to rotate · scroll = zoom',d3NoLib:'The 3D view needs an internet connection.',houseBtn:'My house',saveRoomBtn:'Save to my house',houseTitle:'My house — saved rooms',houseEmpty:'No saved rooms yet. Design a room and save it under its room-type name!',load:'Load',del:'Delete',houseTotal:'Whole house total',houseShop:'Whole-house shopping list',shareBtn:'Share link',shareCopied:'✓ Link copied!',shareFail:'Copy this link:',
      accSignIn:'Enter your email — we will send a sign-in link:',accSent:'Sent! Open the link in the email.',accSignedIn:'Signed in:',accSignOut:'Sign out',accSynced:'Your saved rooms now sync to your account.',accUpload:'You have {n} local saves. Upload them to your account?',
      aiBtn:'AI visualization',authWelcome:'Welcome',authSub:'Sign in to your saved rooms',authCreate:'Create account',authCreateSub:'Keep your designs, on any device',authGoogle:'Continue with Google',authOr:'or',authName:'Name',authEmail:'Email address',authPass:'Password',authSignIn:'Sign in',authSignUp:'Sign up',authNew:'No account yet?',authHave:'Already have an account?',authMagic:'Sign in without a password, via email link',authFill:'Please enter your email and password.',authShort:'Password must be at least 6 characters.',authConfirm:'We sent a confirmation email — open the link inside.',aiWorking:'⏳ Rendering… (about 30s)',aiLogin:'Sign in with the button to use AI visualization!',aiLimit:'You used up today\'s AI quota (5 images/day). Try again tomorrow!',aiErr:'Something went wrong while rendering. Please try again!',aiLeft:'Images left today:'},
  };
  Object.assign(T.hu,{
    welcomeEyebrow:'A TÉR A TIÉD. AZ ÁLOM IS.',welcomeTitle:'Álmodd meg. Lakd meg.',
    welcomeSubtitle:'Valódi bútorok. Személyes terek. Egy új kezdet.',welcomePromise:'Amit megálmodsz, meg is veheted.',sloganA:'Amit megálmodsz,',sloganB:'meg is veheted.',
    guestContinue:'Folytatás vendégként →',sessionLoading:'Profil ellenőrzése…',
    authBusy:'Egy pillanat…',authRemember:'Ezen a böngészőn bejelentkezve maradsz, amíg ki nem jelentkezel.',
    authEmailRequired:'Add meg az e-mail-címed.',authNetwork:'A kapcsolat megszakadt. Próbáld újra.',
    authDelivery:'A belépőlink kérését fogadtuk. Nézd meg a Spam mappát is. Ha nem érkezik levél, a levélküldés beállítását kell ellenőrizni.',
    authUnavailable:'A bejelentkezés nem elérhető. Vendégként tovább tervezhetsz.'
  });
  Object.assign(T.en,{
    welcomeEyebrow:'YOUR SPACE. YOUR DREAM.',welcomeTitle:'Dream it. Live it.',
    welcomeSubtitle:'Real furniture. Personal spaces. A fresh beginning.',welcomePromise:'What you dream up, you can actually buy.',sloganA:'What you dream up,',sloganB:'you can actually buy.',
    guestContinue:'Continue as a guest →',sessionLoading:'Checking your profile…',
    authBusy:'One moment…',authRemember:'You stay signed in on this browser until you sign out.',
    authEmailRequired:'Enter your email address.',authNetwork:'Connection failed. Please try again.',
    authDelivery:'Your sign-in link request was accepted. Check Spam too. If no email arrives, the email delivery settings need checking.',
    authUnavailable:'Sign-in is unavailable. You can continue as a guest.'
  });
  // Az új design ikon nélküli, letisztult feliratokat használ (emoji helyett).
  Object.assign(T.hu,{
    b1:'14 helyiségtípus',b2:'6 stílus',b3:'4 bolt',b4:'Méretre szabva',b5:'Büdzsére',b6:'PDF-ajánlat',
    reset:'Elrendezés visszaállítása',exportBtn:'Ajánlat (PDF)',autofit:'Igazítás a kerethez',cheapAll:'Legolcsóbb mindenhol',
    exportFull:'Ajánlat letöltése (PDF)',prices:'Árak',shoppingBtn:'Bevásárlólista',slPrint:'Nyomtatás / PDF',view3d:'3D nézet',
    lvTiersH:"Mennyiből <em>lakható?</em>",lvTiersP:"Ugyanaz a szoba három keretből, valódi bolti termékekkel, festékkel és ismert szállítással. Válassz egyet: az alaprajz, a 3D és a fotód is átvált rá.",lvtCount:"{n} tétel",lvtOpen:"a szállítás egy része pontosítandó",lvtLeft:"Kimarad: {x}",lvtAll:"Minden bútor benne van",lvtPick:"Ezt nézem",lvtOn:"✓ Ezt látod most",lvtNo:"Ennyiből nem rakható össze, {x} Ft hiányzik.",lvpSample:"Kipróbálom mintafotón",lvPhotoFail:"A fotós nézet nem töltődött be. Ellenőrizd az internetkapcsolatot, és próbáld újra.",pgIntro:"Bemutató",pgPlanner:"Tervező",pgView:"Látvány",pgPaint:"Festék",pgHomes:"Otthonaim",navSave:"Terv mentése",navSaved:"✓ Elmentve az Otthonaimba",tod_reggel:"Jó reggelt!",tod_nappal:"Szép napot!",tod_este:"Szép estét!",tod_ejjel:"Jó éjt, álmodj szépet.",bmEyebrow:"LAKBERENDEZÉS, AMI MEG IS VEHETŐ",bmTitle:"Mennyiből lesz<br><em>lakható?</em>",bmLead:"Add meg a szobát és a keretet. Megmutatjuk, milyen bútor fér bele, melyik boltban, mennyiért.",bmStart:"Kezdjük el →",bmHow:"Nézd meg, hogyan",bmShowH:"Egy kép szép. Egy bevásárlólista <em>hasznos</em>.",bmTag1:"Valódi termék · pontos méret",bmTag1s:"Bolti ár, rendszeresen ellenőrizve",bmTag2:"A szoba összesen",bmC1:"Beszerzi",bmC1p:"Csak létező termékek, valódi boltokból, linkkel.",bmC2:"Beáraz",bmC2p:"A teljes szoba ára egyben, boltonként lebontva. Az árakat rendszeresen ellenőrizzük a bolt oldalán, és kiírjuk, ha valamit nem tudunk.",bmC3:"Kiszámol",bmC3p:"Pontos méretek az alaprajzon, festék literre, a legolcsóbb vödör-kombinációval.",bmFiveH:"Hat oldal. <em>Egy út.</em>",bmFiveP:"Minden funkció a saját oldalán. Lapozáskor a madarak veled repülnek tovább.",bmR1:"Mit kapsz, és miért éri meg — ez az oldal.",bmR2:"Helyiség, méret, keret: három kérdés.",bmR3:"Alaprajz, 3D, és a saját szobád fotója berendezve.",bmR4:"Falanként kiszámolva, literre és kiszerelésre pontosan.",bmR5:"Mentett szobák, egész házak, bevásárlólista és PDF.",bmRealE:"VALÓDI BOLTOK · VALÓDI ÁRAK",bmRealH:"Amit megálmodsz, <em>meg is veheted.</em>",bmRealP:"A DREAMR nem kitalált bútorokkal dolgozik. Minden darab egy valódi bolt valódi terméke, valódi árral.",bmP1:"Valódi boltok",bmP2:"Rendszeresen ellenőrzött árak",bmP3:"Pontos méretek",bmP4:"Festék literre",bmP5:"Egy lista, egy összeg",bmNightH:"Napok helyett <em>percek.</em>",bmNightP:"Nem kell tíz bolt oldalát böngészned, méricskélned és számolnod. Kapsz egy tervet, ami elfér, ami megvehető, és aminek tudod az árát.",bmNightBtn:"Tervezzük meg az első szobát",tzEyebrow:"02 · TERVEZŐ",tzTitle:"Mesélj a <em>szobádról.</em>",tzLead:"Három kérdés, és összerakjuk belőle a szobát — valódi bútorokkal, ami elfér, és belefér a keretbe.",tzC1:"Helyiség",tzC2:"Méret",tzC3:"Stílus",tzC4:"Színvilág",tzC5:"Keret",tzQ1:"Melyik helyiség?",tzQ2:"Mekkora?",tzQ3:"Milyen hangulat?",tzQ4:"Színvilág",tzQ5:"Mennyit szánsz rá?",tzPalNote:"A falszín a festéklistába is bekerül, literre számolva. A bútorok közül azokat ajánljuk előre, amelyek illenek a színekhez.",tzAreaTxt:"Alapterület: {a} · falfelület festéshez: {w}",tzNow:"A SZOBÁD MOST",tzNowSum:"Összesen, szállítással",tzToView:"Mutasd a szobát → Látvány",tzLater:"Minden lépés később is módosítható.",tzMore:"és még {n} tétel",tzEmpty:"Még nincs kiválasztott bútor.",tzUnder:"A keretből még {x} marad.",tzOver:"{x}-tal a keret fölött — a Keretnél igazíthatsz.",lvEyebrow:"03 · LÁTVÁNY",lvTitle:"Nézd meg,<br><em>mielőtt megveszed.</em>",lvLead:"Ugyanaz a szoba háromféleképpen: alaprajzon, hogy minden elfér-e; 3D-ben, hogy milyen érzés benne lenni; és a saját fotódon, hogy milyen lesz nálad.",lvM1:"Alaprajz",lvM2:"3D",lvCeil:"belmagasság",lvCount:"{n} tétel, mind valódi bolti termék",fsEyebrow:"05 · FESTÉK",fsTitle:"Pontosan annyi festék,<br><em>amennyi kell.</em>",fsLead:"Falanként kiszámoljuk a festendő felületet — ablak és ajtó nélkül —, aztán megmondjuk, melyik kiszerelésből mennyit vegyél, hogy ne maradjon fölösleg.",otEyebrow:"06 · OTTHONAIM",otTitle:"Minden otthonod,<br><em>egy helyen.</em>",otLead:"Szobánként a terv, a festék, a technika és a bevásárlólista, és hogy hol tartasz. Bármikor folytathatod.",fsWallsH:"A szoba falai, kiterítve",fsColorsH:"Színek",fsWorkH:"Festék és munka",fsNeed:"ENNYI KELL",fsList:"Bevásárlólista megnyitása",fsHowK:"ÍGY SZÁMOLUNK",fsHowH:"Hogyan lesz pontos?",fsHonestK:"ŐSZINTÉN",fsWallsEst:"Becslés: a falak a szoba méretéből, ablak és ajtó nélkül számolva.",fsWallsOff:"Nincs festés kiválasztva.",lvM3:"Fotóból",lvLegDoor:"ajtó nyílása",lvLegClear:"használati sáv (szék, ajtó, fiók)",lvLegShort:"kevés a hely",lvCeil:"Belmagasság",lv3dTip:"Húzd körbe<br><b>a forgatáshoz</b>",lvpNow:"Most",lvpPlan:"Látványterv",lvpUpH:"Töltsd fel a szobád fotóját",lvpUpP:"JPG vagy PNG, telefonról is. A fotód a gépeden marad, nem töltjük fel.",lvpUpBtn:"Fotó kiválasztása",lvpTipsH:"Így lesz a legszebb",lvpTips:"<li>Nappali fénynél, lámpák nélkül</li><li>Hátrálj ki az ajtóig, tartsd vízszintesen</li><li>Látsszon a szemközti fal mind a négy sarka és a padló</li><li>Pakold el, amit nem akarsz a képen</li>",lvpNote:"Méretarányos vázlat: a bútorok mérete a termékhez igazodik, a formájuk és a színük a bolti fotó alapján készült egyszerűsített rajz, ahol nincs fotónk, ott a típust követi. A pontos méretet az alaprajz, az árat a lista adja: ugyanazokkal a bútorokkal.",lvSum:"A szoba összesen, szállítással",lvMore:"Költség részletei, szállítás, letöltések",lvViewsH:"Melyik nézet <em>mire jó?</em>",lvV1H:"Alaprajz",lvV1P:"Felülről, centire pontosan. Itt látod, hogy minden elfér-e, kinyílik-e az ajtó, és marad-e kényelmes hely a járáshoz.",lvV2H:"3D",lvV2P:"Körbejárhatod a szobát. A magasságok, az arányok és a színek együtt adják meg, milyen érzés lesz benne lenni.",lvV3H:"Fotóból",lvV3P:"A saját szobád fotóján mutatjuk meg a tervet. Így a legkönnyebb dönteni, és megmutatni a családnak.",lvSaveH:"Tetszik? <em>Mentsd el.</em>",lvSaveP:"Az Otthonaimban együtt marad a terv, a 3D, a fotó és a bevásárlólista. Bármikor folytathatod.",lvSaveBtn:"Mentés az Otthonaimba →",lvHint_plan:"Felülről, centire pontosan: elfér-e minden, kinyílik-e az ajtó, marad-e hely a járáshoz.",lvHint_3d:"Forgasd körbe a szobát: így látod a magasságokat, az arányokat és a színeket együtt.",lvHint_photo:"A saját szobád fotóján mutatjuk meg ugyanezt a tervet, ugyanezekkel a bútorokkal.",lvTip_butor:"Koppints egy bútorra, majd a kártyáján lévő nyilakkal tologasd vagy forgasd el.",lvTip_tech:"Jelöld be, mi van már a falon. A javaslatokat jobb oldalt fogadhatod el.",lvSelK:"KIVÁLASZTVA",lvSize:"Méret",lvWhere:"Helye",lvOk:"Elfér, ajánlott hely",lvOkMoved:"Elfér, egyéni hely",lvStep:"Egy lépés 10 cm. A 3D nézet is követi.",lvTurn:"⟳ Forgatás 90°",lvOrig:"Eredeti hely",lvShop:"Megnézem a boltban →",lvAlong:"{w} mentén",lvCenter:"a szoba belsejében",lvCustom:"egyéni hely",lvNotPlan:"Kiegészítő, nem kerül az alaprajzra",lvOffNote:"Kihagyva a szobából",lvSwap:"Másik termék",lvDetails:"Részletek",lvInclude:"Benne van a szobában",lvEmpty:"Nincs bútor a szobában.",lvUp:"Fel 10 cm",lvDown:"Le 10 cm",lvLeft:"Balra 10 cm",lvRight:"Jobbra 10 cm",lvCeilDown:"Belmagasság csökkentése 5 cm-rel",lvCeilUp:"Belmagasság növelése 5 cm-rel",lvNoPrice:"ár a boltban",tzExact:"Vagy írd be a pontos keretet (Ft)",tzStoresH:"Melyik boltokból válogassunk?",bud_takarekos:"Takarékos",bud_kozep:"Kiegyensúlyozott",bud_premium:"Prémium",budh_takarekos:"a legjobb ár-érték",budh_kozep:"tartós darabok",budh_premium:"különleges anyagok",budn_takarekos:"A legolcsóbb, de méretre pontos darabok.",budn_kozep:"Ár és minőség egyensúlyban.",budn_premium:"Prémium anyagok, ha belefér.",sth_modern:"tiszta vonalak",sth_skandinav:"világos, barátságos",sth_minimalista:"kevés, de jó",sth_japandi:"nyugodt, fa, természet",sth_luxus:"márvány, arany",sth_ipari:"fém, beton, fa",hmHome:"Otthonom",hmHomeMeta:"{n} szoba",hmTap:"Koppints egy szobára",hmLegPlan:"tervezés",hmLegShop:"bevásárlás",hmLegDone:"kész",hmLegSel:"kiválasztva",hmFactFurn:"Bútor",hmFactPaint:"Festék",hmFactTech:"Technika",hmBoughtTxt:"{a} / {b} megvéve",hmTechN:"{n} jel",hmGoPlan:"Terv",hmGo3d:"3D és alaprajz",hmGoPaint:"Festék",hmShopK:"BEVÁSÁRLÓLISTA · {x}",hmRoomsH:"Szobák, <em>sorban.</em>",hmDocsH:"Minden papír, <em>egy kattintásra.</em>",hmDocsP:"Vidd magaddal a boltba, küldd el a szakembernek, vagy mutasd meg a családnak.",hmDoc1:"Bevásárlólista",hmDoc1s:"boltonként csoportosítva, linkekkel",hmDoc2:"Festéklista",hmDoc2s:"az egész házra, literre és kiszerelésre",hmDoc3:"Villanyszerelő-lista",hmDoc3s:"a kiválasztott szobához, helyekkel és magasságokkal",hmDoc4:"Ajánlat",hmDoc4s:"a kiválasztott szoba, árakkal és linkekkel",hmNoItems:"Ebben a szobában még nincs kiválasztott bútor. Kezdd a Tervezőben.",fsTap:"Koppints egy falra: fő szín → kiemelő szín → nem festem.",fsM_main:"fő szín",fsM_accent:"kiemelő szín",fsM_off:"nem festem",fsAccentK:"KIEMELŐ SZÍN",fsAccentRow:"Kiemelő fal",fsWallAria:"{n}. fal: {m}. Koppints a váltáshoz.",lvRot:"Forgasd körbe",lvRotL:"Forgatás balra",lvRotR:"Forgatás jobbra",tsK:"KIVÁLASZTOTT ELEM",tsWall:"Fal",tsWhere:"Hely",tsAlong:"Fal mentén",tsHeight:"Magasság",tsStep:"10 cm",tsOk:"Rendben",tsOkSub:"Semmi nem takarja, jó helyen van.",tsTip:"Koppints egy jelre az alaprajzon. Újat fent a „+” gombokkal tehetsz fel: utána koppints a falon arra a helyre, ahol van.",tsWarnK:"FIGYELMEZTETÉSEK · {n}",tsSuggK:"JAVASLATOK · {n}",tsAccAll:"Mindet elfogadom",tsNoSugg:"Nincs új javaslat. A villanyszerelő-lista lent kész.",tsNoWarn:"Minden rendben: semmi nincs eltakarva vagy rossz helyen.",tsPrintK:"NYOMTATHATÓ",tsPdf:"Letöltés PDF-ben",tsAddAria:"Elem hozzáadása",hmNewHome:"+ Új otthon",hmNewHomeAsk:"Mi legyen az új otthon neve?",hmNewHomeDef:"Otthon {n}",hmHomeEmpty:"Ebben az otthonban még nincs mentett szoba. Tervezz meg egy szobát, és mentsd el ide a „Terv mentése” gombbal.",hmShareFam:"Megosztás a családdal",hmDelHome:"Otthon törlése",hmDelHomeAsk:"Törlöd ezt az otthont? A benne mentett szobák is törlődnek.",j3Sarok:"Sarokból",j3Szembol:"Szemből",j3Felulrol:"Felülről",j3Tip:"Koppints egy bútorra<br><b>a részleteiért</b>",hmEmptyK:"MÉG ÜRES",hmEmptyH:"Az első szoba",hmEmptyBtn:"Kezdjük a Tervezőben →",hmTapEmpty:"Ments el egy szobát, és itt megjelenik",fsBMain:"Fő szín",fsBAcc:"Kiemelő",fsBCeil:"Plafon",fsLiter:"liter",lvLegWin:"ablak",lvLegGrid:"rács: 50 cm",lvLegShort:"ütközés, kevés a hely",hmShareShort:"Megosztás",houseBtn:"Otthonaim",saveRoomBtn:"Mentés az Otthonaimba",houseTitle:"Otthonaim",navHomes:"Otthonaim",homesLead:"Minden mentett szobád egy helyen: hol tartasz, mi van már megvéve, és mi van még hátra. Pipáld ki, amit megvettél.",homesEmpty:"Még nincs mentett szoba. Állíts össze egy szobát a tervezőben, és mentsd el az Otthonaimba.",hmReady:"Az egész otthon",hmReadyS:"kész",hmCost:"Költség",hmCostS:"megvéve {a} · hátravan {b}",hmFurn:"Tételek",hmFurnS:"megvéve az összesből",hmPaint:"Festék",hmPaintS:"az egész otthonra",hmStage0:"Tervezés",hmStage1:"Bevásárlás",hmStage2:"Kész",hmRooms:"Szobák",hmList:"Bevásárlólista",hmNoItems:"Ebben a szobában nincs tétel.",hmBoughtAria:"{x} — megvettem",hmItems:"{a} / {b} tétel",houseShop:'Teljes ház – bevásárlólista',shareBtn:'Megosztás linkkel',latvanyBtn:'Látványterv saját fotóból',aiBtn:'AI látványterv',
    heroProof:'Valós árak · 3D nézet · PDF-ajánlat',
    enterKicker:'ÜDVÖZLÜNK OTTHON',enterTitle:'Berendezzük',enterTitleAlt:'az álmodat.',signInTab:'Belépés',signUpTab:'Regisztráció',bagLabel:'Bevásárlólista',localTag:'Helyi bolt',localBtn:'Helyi boltok',localTitle:'Helyi boltok Borsodban',localLead:'Kazincbarcikai és miskolci üzletek. A webshoppal rendelkezők termékei a tervezőben is választhatók (a bolt saját oldaláról, naponta ellenőrzött árral); a többiek elérhetősége itt van — érdemes felhívni vagy benézni.',localInApp:'Termékei a tervezőben',localNoPrices:'Még nincs a tervezőben — érdeklődj a boltban',localPhone:'Tel.',localWeb:'Weboldal',localKinds:'Kínálat',localSrc:'forrás',localDetail:'Helyi bolt — {city}',imgMissing:'Nincs ellenőrzött termékfotó',vizColor:'Látványszín',vizColorTitle:'Csak a terv és a 3D nézet színe — nem bolti változat',vizColorNote:'Szemléltető szín; a bolti termék színe: {c}',vizColorNoteNone:'Szemléltető szín; a bolti szín nincs ellenőrizve',details:'Részletek',detailLead:'Minden adat mellett látszik, honnan származik: bolti adat (az ellenőrzés napjával), DREAMR becslés (szemléltető) vagy hiányzik.',detailFoot:'A bolti adatok a termék saját oldaláról származnak.',srcStore:'Bolti adat',srcEstimate:'Becslés (szemléltető)',srcMissing:'Nincs adat',dStoreName:'Bolti név',dSku:'Cikkszám',dPrice:'Ár',dWidth:'Szélesség',dDepth:'Mélység',dHeight:'Magasság',dOpen:'Kinyitva',dClosed:'összecsukva',dWall:'Falra szerelhető',dPackage:'Csomagolás',dMaterial:'Anyag',dColor:'Szín',dCategory:'Kategória',dStock:'Készlet',dOffer:'Ajánlati időszak',dSale:'Kiszerelés',dImage:'Termékkép',yes:'igen',no:'nem',offerUntil:'akciós, {d}-ig',lic_own:'saját kép',lic_licensed:'licencelt',lic_permitted:'engedéllyel használt',lic_unsettled:'bolti fotó — felhasználási engedély nincs rendezve',restoreTitle:'A mentett terv helyreállítása',restoreMissing:'A mentett „{what}” termék már nem érhető el a katalógusban — helyette az alapajánlat látszik.',restoreBroken:'A megosztott link sérült vagy hiányos, ezért nem nyitható meg. Az alapértelmezett terv látszik — kérd el újra a linket.',
    pcChecked:'Ár ellenőrizve:',pcStale:'Elavult ár — utoljára ellenőrizve:',pcUnverified:'Nem ellenőrzött ár — még nem sikerült igazolni a boltban',
    pcBlocked:'Nem ellenőrzött ár — a bolt oldala automatikusan nem ellenőrizhető',pcSale:'akciós, {until}-ig (eredetileg {price} Ft)',pcStoreOnly:'csak áruházban',
    pcUncertainTitle:'Bizonytalan ár: ellenőrizd a bolt oldalán',pcUncertainSum:'Ebből bizonytalan ár ({n} tétel)',
    pcExportNote:'* Bizonytalan ár (elavult vagy nem ellenőrzött) — vásárlás előtt ellenőrizd a bolt oldalán.',
    goneTitle:'Megszűnt termék.',goneText:'A bolt már nem árulja; az ára nem ellenőrizhető.',goneSuggest:'Ellenőrzött csere:',goneReplace:'Csere erre',
    replacedNote:'Lecserélve: {from} helyett (megszűnt termék, {when}).',
    modeDelivery:'Házhozszállítás',modePickup:'Bolti átvétel',zoneLabel:'Szállítási cím (IKEA díjzóna)',zoneUnknown:'Még nem tudom',zoneA:'Budapest (1007–1299)',zoneB:'Vidék (2000–9999)',
    brkFurn:'Termékek',brkAcc:'Kiegészítők (becslés)',brkPaint:'Falfesték (becslés)',grandPlusUnknown:'+ ismeretlen tételek — lásd lent',
    buyQty:'Vásárlandó: {units} {u}',pieces:'db',buyExtra:'{n} többletdarab',whyPack:'a bolt {n} darabos egységben ({u}) árulja',
    whyDeliveryMultiple:'házhozszállításnál csak {n} többszörösében rendelhető',whyMultiple:'csak {n} többszörösében rendelhető',whyMin:'legalább {n} egység rendelhető',
    whyPickupAlt:'Bolti átvételnél elég {n}.',accMissing:'Nem tartozék:',accSeparate:'(külön számolva)',accUnknown:'nincs benne az árban, a boltban pontosítandó',
    costNoPrice:'nincs ár',shipFree:'ingyenes',shipUnknown:'ismeretlen',shipByZone:'(címtől függ)',shipFrom:'{n} Ft-tól',shipBelowMin:'csak {n} Ft felett',
    openTitle:'Nincs benne / a boltban pontosítandó',openPrice:'{name}: nincs ellenőrzött ár',openShipping:'szállítási díj',
    openExtra:'{name}: {n} többletdarab a rendelési szabály miatt',openPaint:'Falfesték: becslés, az ár nem ellenőrzött',
    priceChange:'Mentéskor: {from} Ft → most: {to} Ft ({delta} Ft)',priceChangeItems:'Mentés óta változott ár ({delta} Ft):',exPlanned:'tervezve',exAcc:'Kiegészítő',exQty:'Mennyiség',exShipping:'Szállítás / átvétel'
  });
  Object.assign(T.en,{
    b1:'14 room types',b2:'6 styles',b3:'4 stores',b4:'Fits your room',b5:'Fits your budget',b6:'PDF offer',
    reset:'Reset layout',exportBtn:'Offer (PDF)',autofit:'Fit to budget',cheapAll:'Cheapest everywhere',
    exportFull:'Download offer (PDF)',prices:'Prices',shoppingBtn:'Shopping list',slPrint:'Print / PDF',view3d:'3D view',
    lvTiersH:"What does it cost <em>to live here?</em>",lvTiersP:"The same room on three budgets, with real store products, paint and known delivery. Pick one: the plan, the 3D view and your photo switch to it.",lvtCount:"{n} items",lvtOpen:"part of the delivery to be confirmed",lvtLeft:"Left out: {x}",lvtAll:"All furniture included",lvtPick:"Show this",lvtOn:"✓ You are viewing this",lvtNo:"Not possible on this budget, {x} Ft short.",lvpSample:"Try a sample photo",lvPhotoFail:"The photo view did not load. Check your connection and try again.",pgIntro:"Intro",pgPlanner:"Planner",pgView:"View",pgPaint:"Paint",pgHomes:"My homes",navSave:"Save plan",navSaved:"✓ Saved to My homes",tod_reggel:"Good morning!",tod_nappal:"Have a nice day!",tod_este:"Good evening!",tod_ejjel:"Good night, sweet dreams.",bmEyebrow:"INTERIOR DESIGN YOU CAN ACTUALLY BUY",bmTitle:"What does it cost<br><em>to live here?</em>",bmLead:"Give us the room and the budget. We show what furniture fits, in which store, at what price.",bmStart:"Let’s start →",bmHow:"See how",bmShowH:"A picture is nice. A shopping list is <em>useful</em>.",bmTag1:"Real product · exact size",bmTag1s:"Store price, checked regularly",bmTag2:"Room total",bmC1:"Sources",bmC1p:"Only real products, from real stores, with links.",bmC2:"Prices",bmC2p:"The whole room in one price, broken down by store. We check prices regularly on the store site, and we say so when we do not know something.",bmC3:"Calculates",bmC3p:"Exact sizes on the floor plan, paint in litres, with the cheapest can combination.",bmFiveH:"Six pages. <em>One path.</em>",bmFiveP:"Every feature on its own page. The birds fly along as you go.",bmR1:"What you get and why it is worth it — this page.",bmR2:"Room, size, budget: three questions.",bmR3:"Floor plan, 3D, and your own room photo furnished.",bmR4:"Wall by wall, exact to the litre and the can.",bmR5:"Saved rooms, whole homes, shopping list and PDF.",bmRealE:"REAL STORES · REAL PRICES",bmRealH:"What you dream of, <em>you can buy.</em>",bmRealP:"DREAMR does not use made-up furniture. Every piece is a real product of a real store, at a real price.",bmP1:"Real stores",bmP2:"Regularly checked prices",bmP3:"Exact sizes",bmP4:"Paint in litres",bmP5:"One list, one total",bmNightH:"Minutes, <em>not days.</em>",bmNightP:"No need to browse ten store sites, measure and calculate. You get a plan that fits, that you can buy, and whose price you know.",bmNightBtn:"Let’s design the first room",tzEyebrow:"02 · PLANNER",tzTitle:"Tell us about <em>your room.</em>",tzLead:"Three questions, and we put the room together — with real furniture that fits the room and the budget.",tzC1:"Room",tzC2:"Size",tzC3:"Style",tzC4:"Palette",tzC5:"Budget",tzQ1:"Which room?",tzQ2:"How big?",tzQ3:"What mood?",tzQ4:"Palette",tzQ5:"How much to spend?",tzPalNote:"The wall colour goes onto the paint list, in litres. We suggest furniture that matches the colours first.",tzAreaTxt:"Floor area: {a} · wall area to paint: {w}",tzNow:"YOUR ROOM NOW",tzNowSum:"Total, with delivery",tzToView:"Show me the room → View",tzLater:"Every step can be changed later.",tzMore:"and {n} more items",tzEmpty:"No furniture selected yet.",tzUnder:"{x} left in the budget.",tzOver:"{x} over budget — adjust it under Budget.",lvEyebrow:"03 · VIEW",lvTitle:"See it<br><em>before you buy.</em>",lvLead:"The same room three ways: on the floor plan, to see that everything fits; in 3D, to feel what it is like; and in your own photo, to see it at your place.",lvM1:"Floor plan",lvM2:"3D",lvCeil:"ceiling",lvCount:"{n} items, all real store products",fsEyebrow:"05 · PAINT",fsTitle:"Exactly as much paint<br><em>as you need.</em>",fsLead:"We work out the paintable area wall by wall — without windows and doors — then tell you which can sizes to buy so nothing is wasted.",otEyebrow:"06 · MY HOMES",otTitle:"All your homes,<br><em>in one place.</em>",otLead:"Per room: the plan, paint, electrics and shopping list, and how far along you are. Continue any time.",fsWallsH:"The walls, unfolded",fsColorsH:"Colours",fsWorkH:"Paint and work",fsNeed:"YOU NEED",fsList:"Open shopping list",fsHowK:"HOW WE CALCULATE",fsHowH:"How is it exact?",fsHonestK:"HONESTLY",fsWallsEst:"Estimate: walls from the room size, windows and doors subtracted in total.",fsWallsOff:"No paint selected.",lvM3:"From photo",lvLegDoor:"door swing",lvLegClear:"use zone (chair, door, drawer)",lvLegShort:"too little space",lvCeil:"Ceiling",lv3dTip:"Drag around<br><b>to rotate</b>",lvpNow:"Now",lvpPlan:"Visual",lvpUpH:"Upload a photo of your room",lvpUpP:"JPG or PNG, from your phone too. Your photo stays on your device, we do not upload it.",lvpUpBtn:"Choose photo",lvpTipsH:"For the best result",lvpTips:"<li>Daylight, lamps off</li><li>Step back to the door, hold it level</li><li>Show all four corners of the facing wall and the floor</li><li>Tidy away what you don’t want in the shot</li>",lvpNote:"A to-scale sketch: sizes follow the product; shapes and colours are a simplified drawing based on the store photo, or on the product type where we have no photo. Exact sizes come from the plan, prices from the list: with the same furniture.",lvSum:"Room total, with delivery",lvMore:"Cost details, delivery, downloads",lvViewsH:"Which view <em>is for what?</em>",lvV1H:"Floor plan",lvV1P:"From above, to the centimetre. See if everything fits, the door opens and there is room to walk.",lvV2H:"3D",lvV2P:"Walk around the room. Heights, proportions and colours together show how it will feel.",lvV3H:"From photo",lvV3P:"We show the plan on a photo of your own room. The easiest way to decide and to show the family.",lvSaveH:"Like it? <em>Save it.</em>",lvSaveP:"My homes keeps the plan, the 3D, the photo and the shopping list together. Continue any time.",lvSaveBtn:"Save to My homes →",lvHint_plan:"From above, to the centimetre: does everything fit, does the door open, is there room to walk.",lvHint_3d:"Turn the room around: heights, proportions and colours together.",lvHint_photo:"We show the same plan, with the same furniture, on a photo of your own room.",lvTip_butor:"Tap a piece of furniture, then move or turn it with the arrows on its card.",lvTip_tech:"Mark what is already on the walls. Accept suggestions on the right.",lvSelK:"SELECTED",lvSize:"Size",lvWhere:"Position",lvOk:"Fits, suggested spot",lvOkMoved:"Fits, your own spot",lvStep:"One step is 10 cm. The 3D view follows.",lvTurn:"⟳ Turn 90°",lvOrig:"Original spot",lvShop:"See in store →",lvAlong:"along the {w}",lvCenter:"inside the room",lvCustom:"your own spot",lvNotPlan:"Accessory, not drawn on the plan",lvOffNote:"Left out of the room",lvSwap:"Other product",lvDetails:"Details",lvInclude:"In the room",lvEmpty:"No furniture in the room.",lvUp:"Up 10 cm",lvDown:"Down 10 cm",lvLeft:"Left 10 cm",lvRight:"Right 10 cm",lvCeilDown:"Lower the ceiling by 5 cm",lvCeilUp:"Raise the ceiling by 5 cm",lvNoPrice:"price in store",tzExact:"Or type your exact budget (Ft)",tzStoresH:"Which stores should we pick from?",bud_takarekos:"Thrifty",bud_kozep:"Balanced",bud_premium:"Premium",budh_takarekos:"best value",budh_kozep:"lasting pieces",budh_premium:"special materials",budn_takarekos:"The cheapest pieces that still fit exactly.",budn_kozep:"Price and quality in balance.",budn_premium:"Premium materials, if they fit.",sth_modern:"clean lines",sth_skandinav:"light, friendly",sth_minimalista:"less, but good",sth_japandi:"calm, wood, nature",sth_luxus:"marble, gold",sth_ipari:"metal, concrete, wood",hmHome:"My home",hmHomeMeta:"{n} rooms",hmTap:"Tap a room",hmLegPlan:"planning",hmLegShop:"shopping",hmLegDone:"done",hmLegSel:"selected",hmFactFurn:"Furniture",hmFactPaint:"Paint",hmFactTech:"Services",hmBoughtTxt:"{a} / {b} bought",hmTechN:"{n} marks",hmGoPlan:"Plan",hmGo3d:"3D and floor plan",hmGoPaint:"Paint",hmShopK:"SHOPPING LIST · {x}",hmRoomsH:"Rooms, <em>in order.</em>",hmDocsH:"Every paper, <em>one click away.</em>",hmDocsP:"Take it to the store, send it to the tradesperson, or show the family.",hmDoc1:"Shopping list",hmDoc1s:"grouped by store, with links",hmDoc2:"Paint list",hmDoc2s:"for the whole house, in litres and cans",hmDoc3:"Electrician’s list",hmDoc3s:"for the selected room, with positions and heights",hmDoc4:"Offer",hmDoc4s:"the selected room, with prices and links",hmNoItems:"No furniture chosen in this room yet. Start in the Planner.",fsTap:"Tap a wall: main colour → accent colour → not painted.",fsM_main:"main colour",fsM_accent:"accent colour",fsM_off:"not painted",fsAccentK:"ACCENT COLOUR",fsAccentRow:"Accent wall",fsWallAria:"Wall {n}: {m}. Tap to change.",lvRot:"Turn it around",lvRotL:"Rotate left",lvRotR:"Rotate right",tsK:"SELECTED ITEM",tsWall:"Wall",tsWhere:"Position",tsAlong:"Along the wall",tsHeight:"Height",tsStep:"10 cm",tsOk:"All good",tsOkSub:"Nothing covers it, it is in a good place.",tsTip:"Tap a mark on the plan. Add a new one with the “+” buttons above, then tap the spot on the wall where it is.",tsWarnK:"WARNINGS · {n}",tsSuggK:"SUGGESTIONS · {n}",tsAccAll:"Accept all",tsNoSugg:"No new suggestions. The electrician’s list below is ready.",tsNoWarn:"All good: nothing is covered or misplaced.",tsPrintK:"PRINTABLE",tsPdf:"Download as PDF",tsAddAria:"Add item",hmNewHome:"+ New home",hmNewHomeAsk:"What should the new home be called?",hmNewHomeDef:"Home {n}",hmHomeEmpty:"No saved rooms in this home yet. Plan a room and save it here with “Save plan”.",hmShareFam:"Share with family",hmDelHome:"Delete home",hmDelHomeAsk:"Delete this home? The rooms saved in it are deleted too.",j3Sarok:"From the corner",j3Szembol:"From the front",j3Felulrol:"From above",j3Tip:"Tap a piece<br><b>for its details</b>",hmEmptyK:"STILL EMPTY",hmEmptyH:"Your first room",hmEmptyBtn:"Start in the Planner →",hmTapEmpty:"Save a room and it appears here",fsBMain:"Main colour",fsBAcc:"Accent",fsBCeil:"Ceiling",fsLiter:"litres",lvLegWin:"window",lvLegGrid:"grid: 50 cm",lvLegShort:"collision, too little space",hmShareShort:"Share",houseBtn:"My homes",saveRoomBtn:"Save to My homes",houseTitle:"My homes",navHomes:"My homes",homesLead:"All your saved rooms in one place: progress, what you have bought and what is left. Tick what you bought.",homesEmpty:"No saved rooms yet. Design a room in the planner and save it to My homes.",hmReady:"Whole home",hmReadyS:"done",hmCost:"Cost",hmCostS:"bought {a} · left {b}",hmFurn:"Items",hmFurnS:"bought of all",hmPaint:"Paint",hmPaintS:"for the whole home",hmStage0:"Planning",hmStage1:"Shopping",hmStage2:"Done",hmRooms:"Rooms",hmList:"Shopping list",hmNoItems:"No items in this room.",hmBoughtAria:"{x} — bought",hmItems:"{a} / {b} items",houseShop:'Whole-house shopping list',shareBtn:'Share link',latvanyBtn:'Visualize in your own photo',aiBtn:'AI visualization',
    heroProof:'Real prices · 3D view · PDF offer',
    enterKicker:'WELCOME HOME',enterTitle:'Let’s furnish',enterTitleAlt:'your dream.',signInTab:'Sign in',signUpTab:'Sign up',bagLabel:'Shopping list',localTag:'Local store',localBtn:'Local stores',localTitle:'Local stores in Borsod',localLead:'Shops in Kazincbarcika and Miskolc. Products of those with a webshop can be picked in the planner (from the store’s own site, price checked daily); for the others, contact details are here.',localInApp:'Products in the planner',localNoPrices:'Not in the planner yet — ask in store',localPhone:'Phone',localWeb:'Website',localKinds:'Range',localSrc:'source',localDetail:'Local store — {city}',imgMissing:'No verified product photo',vizColor:'Visual colour',vizColorTitle:'Only the colour in the plan and 3D view — not a store variant',vizColorNote:'Illustrative colour; the store product is: {c}',vizColorNoteNone:'Illustrative colour; store colour not verified',details:'Details',detailLead:'Each field shows its origin: store data (with check date), DREAMR estimate (illustrative) or missing.',detailFoot:'Store data comes from the product’s own page.',srcStore:'Store data',srcEstimate:'Estimate (illustrative)',srcMissing:'No data',dStoreName:'Store name',dSku:'Article no.',dPrice:'Price',dWidth:'Width',dDepth:'Depth',dHeight:'Height',dOpen:'Extended',dClosed:'closed',dWall:'Wall-mounted',dPackage:'Package',dMaterial:'Material',dColor:'Colour',dCategory:'Category',dStock:'Stock',dOffer:'Offer period',dSale:'Sales unit',dImage:'Product image',yes:'yes',no:'no',offerUntil:'on sale until {d}',lic_own:'own image',lic_licensed:'licensed',lic_permitted:'used with permission',lic_unsettled:'store photo — usage permission not settled',restoreTitle:'Restoring the saved plan',restoreMissing:'The saved “{what}” product is no longer in the catalogue — the default is shown instead.',restoreBroken:'The shared link is damaged or incomplete and cannot be opened. The default plan is shown — ask for the link again.',
    pcChecked:'Price checked:',pcStale:'Outdated price — last checked:',pcUnverified:'Unverified price — not yet confirmed at the store',
    pcBlocked:'Unverified price — the store page cannot be checked automatically',pcSale:'on sale until {until} (was {price} Ft)',pcStoreOnly:'in-store only',
    pcUncertainTitle:'Uncertain price: check it on the store page',pcUncertainSum:'Of which uncertain ({n} items)',
    pcExportNote:'* Uncertain price (outdated or unverified) — check it on the store page before buying.',
    goneTitle:'Discontinued product.',goneText:'The store no longer sells it; its price cannot be verified.',goneSuggest:'Verified replacement:',goneReplace:'Replace',
    replacedNote:'Replaced: was {from} (discontinued, {when}).',
    modeDelivery:'Home delivery',modePickup:'Store pickup',zoneLabel:'Delivery address (IKEA fee zone)',zoneUnknown:'Not sure yet',zoneA:'Budapest (1007–1299)',zoneB:'Rest of Hungary (2000–9999)',
    brkFurn:'Products',brkAcc:'Accessories (estimate)',brkPaint:'Wall paint (estimate)',grandPlusUnknown:'+ unknown items — see below',
    buyQty:'To buy: {units} {u}',pieces:'pcs',buyExtra:'{n} extra',whyPack:'the store sells it in units of {n} ({u})',
    whyDeliveryMultiple:'for home delivery it can only be ordered in multiples of {n}',whyMultiple:'can only be ordered in multiples of {n}',whyMin:'minimum order is {n} units',
    whyPickupAlt:'For store pickup {n} is enough.',accMissing:'Not included:',accSeparate:'(counted separately)',accUnknown:'not in the price, to be confirmed in store',
    costNoPrice:'no price',shipFree:'free',shipUnknown:'unknown',shipByZone:'(depends on address)',shipFrom:'from {n} Ft',shipBelowMin:'only above {n} Ft',
    openTitle:'Not included / to be confirmed in store',openPrice:'{name}: no verified price',openShipping:'delivery fee',
    openExtra:'{name}: {n} extra due to the ordering rule',openPaint:'Wall paint: estimate, price not verified',
    priceChange:'When saved: {from} Ft → now: {to} Ft ({delta} Ft)',priceChangeItems:'Prices changed since saving ({delta} Ft):',exPlanned:'planned',exAcc:'Accessory',exQty:'Quantity',exShipping:'Delivery / pickup'
  });
  // ---- 5. szakasz szövegei (ajánlás, keret, elhelyezés, keresés) ----
  Object.assign(T.hu,{
    precisionNote:'Ellenőrizve: falak (6 cm), bútorok átfedése, az ajtó nyitási területe, a belmagasság (ahol a magasság ismert) és a falra szerelés. Csak jelezve: szék kihúzása, szekrény- és fióknyitás (szaggatott sáv). Nincs ellenőrizve: ablak, radiátor, konnektor, közlekedési útvonal a szobán át. Az AI-kép illusztráció, nem méretezett terv.',
    planHint:'Húzd a bútort; koppints rá, majd ↻ a forgatáshoz.',
    rotOnly:'csak elforgatva fér el',rotOnlyTitle:'Ebben a szobában csak 90°-kal elforgatva fér el — az alaprajz így helyezi el.',
    nofitHeight:'Túl magas',nofitSpace:'Nincs szabad hely',roleRequired:'fő funkció',roleRequiredTitle:'A szoba fő funkciója — a kerethez igazítás nem hagyja el, legfeljebb olcsóbb változatra cseréli.',
    roleLocked:'zárolt',lockTitle:'Zárolva a kerethez igazítás és a „Legolcsóbb mindenhol” nem változtat rajta.',locked:'Zárolva',lock:'Zárolás',
    cheapestOf:'✓ legolcsóbb a {n} vizsgált közül',cheaperPreOf:'a {n} vizsgált közül a legolcsóbb: ',
    ex_store:'nem választott boltból',ex_link:'megszűnt / hibás link',ex_variant:'nem ebbe a kategóriába való',ex_size:'hiányzó méret',
    missingInStores:'Nincs megfelelő termék a választott boltokban ({stores}) — ez a tétel most üres, más bolt nem tölti ki.',missingWhy:'Kizárva:',
    missingRequired:'A szoba fő funkciójához tartozik: kapcsolj be másik boltot, vagy keress a teljes katalógusban.',
    filterNote:'A szűrés csak a listát szűkíti ({shown} / {all} látszik) — az összeg, az alaprajz és a 3D mind a {all} tételt tartalmazza.',searchCatalogFor:'Keresés a teljes katalógusban: „{q}”',
    layoutOmittedHead:'Nem került az alaprajzra:',layoutOmittedTail:'Ezek nem szerepelnek az összegben.',
    why_size:'semmilyen állásban nem fér el',why_height:'magasabb a belmagasságnál',why_space:'nincs szabad hely (bútor vagy ajtónyitás)',why_wall:'nem fér a falak közé',why_mount:'nincs szabad falfelület',
    clearHead:'Kevés a használati hely:',clear_chair:'{what} kihúzásához {need} cm kell, itt {have} cm van',clear_door:'{what} nyitásához {need} cm kell, itt {have} cm van',
    rotateSel:'↻ {what} forgatása 90°-kal',rotateHint:'↻ Forgatás (koppints egy bútorra)',rotateBlocked:'Elforgatva itt nem fér el: {why}. Húzd szabadabb helyre, és próbáld újra.',rotWhy_wall:'nem fér a falak közé',rotWhy_overlap:'másik bútorba ütközne',rotWhy_door:'az ajtó nyitási területébe lógna',rotWhy_height:'magasabb a belmagasságnál',rotWhy_mount:'nincs mellette fal',
    blockWall:'Ide nem helyezhető: kilógna a falon túlra. Visszaállt az eredeti helyére.',blockOverlap:'Ide nem helyezhető: másik bútorba ütközne. Visszaállt az eredeti helyére.',
    blockDoor:'Ide nem helyezhető: az ajtó nyitási területe. Visszaállt az eredeti helyére.',blockHeight:'Ide nem helyezhető: magasabb a belmagasságnál.',blockMount:'Falra szerelt elem: csak fal mellé tehető. Visszaállt az eredeti helyére.',
    logCheapTitle:'„Legolcsóbb mindenhol” — cserék:',logOkTitle:'Igazítva a kerethez (−{saving} Ft):',logFailTitle:'A keret a szoba fő funkciójának megtartásával nem érhető el — a legolcsóbb megfelelő összeállítás is {over} Ft-tal túllépi.',
    logFailWhy:'Ami nem hagyható el:',logNotApplied:'Nem változtattam semmit. A legkisebb elérhető összeg {total} Ft lenne az alábbi lépésekkel:',logApply:'Mégis a legolcsóbb ({total} Ft)',logSetTitle:'A keretbe belefér — végösszeg: {total} Ft',logRestored:'Az új keretbe belefér, ezért visszakerültek a korábban lecserélt vagy elhagyott darabok.',logNothing:'Már belefér a keretbe — nem kellett változtatni.',logNoMove:'Nincs olyan megfelelő, ellenőrzött árú csere, ami csökkentené az összeget.',
    logSwap:'{cat}: {from} → {to}',logQty:'{cat}: {from} → {to} db',logDrop:'{cat} elhagyva ({name})',logUndone:'visszavonva',undo:'Visszavonás',undoAll:'Mind visszavonása',
    whyTitle:'Miért ez a termék?',whyHow_search:'A teljes katalógusból választottad.',whyHow_budget:'A kerethez igazítás cserélte olcsóbbra.',whyHow_cheap:'A „Legolcsóbb mindenhol” cserélte.',
    whyBefore:'Előtte: {name}.',whyUser:'Te választottad.',whySaved:'A mentett terv választása.',
    whyPrimary:'A {style} {room} alapajánlata (stílus szerint válogatva).',
    whyAlt:'Az alapajánlat ({name}) helyett:',whyBlk_store:'a boltja ({store}) nincs kiválasztva;',whyBlk_link:'megszűnt vagy hibás a linkje;',whyBlk_variant:'nem ebbe a kategóriába való;',
    whyBlk_palette:'nem illik a választott színkombinációba;',palH:'Színkombináció',palP:"16 kipróbált színkombináció, vagy a saját színeid. A falszínt és a termékek árnyalatát is ehhez igazítjuk.",palTabRec:"Ajánlott · 16",palTabOwn:"Saját összeállítás",palSlot_wall:"Fal",palSlot_main:"Fő szín",palSlot_accent:"Kiemelés",palOwnP:"Válaszd ki, melyik helyre választasz (Fal, Fő szín, Kiemelés), aztán koppints egy árnyalatra. 9 színcsalád, mindegyikből 5 árnyalat.",palOwnWall:"Falfesték: a festéklistában a legközelebbi kapható szín — {x}.",palOwnUse:"Ezt használom",palOwnOn:"✓ Ez a színvilág aktív",palShade:"{f}, {n}. árnyalat",palOff:'Nincs (csak a stílus)',eliteH:'Prémium összhang',eliteNone:'Ehhez a helyiséghez nincs tervezői szabály.',whyBlk_size:'hiányzik a mérete;',whyBlk_unverified:'az ára nem ellenőrzött;',whyBlk_fit:'nem fér be a szobába;',whyAltRule:'ezért a hozzá legközelebbi árszintű, megfelelő termék került előre.',
    whyExamined:'Vizsgált kör: {n} megfelelő termék.',whyExcluded:'Kizárva: {list}.',whyUnsure:'Bizonytalan adat:',
    u_priceStale:'az ár elavult',u_priceUnverified:'az ár nincs ellenőrizve',u_gone:'a termék megszűnt',u_sizeEstimated:'a méret becsült',u_heightMissing:'a magasság hiányzik',u_heightEstimated:'a magasság becsült',u_colorUnknown:'a szín nincs megadva',
    catSearchBtn:'Teljes katalógus',catSearchTitle:'Keresés a teljes katalógusban',catSearchLead:'Minden termék a választott boltokból, ami megfelelő (él a linkje, megvan a mérete). Ha a szobában van ilyen tétel, egy kattintással beteheted.',
    catSearchPh:'Terméknév, pl. „ektorp” vagy „kanapé”',csCat:'Kategória',csAllCats:'Minden kategória',csOther:'Más szobák',csMaxW:'Max. szélesség',csMaxD:'Max. mélység',csMinP:'Min. ár',csMaxP:'Max. ár',
    csCount:'{n} találat',csFirst:'(az első {n} látszik)',csNotRoom:'nem ebbe a szobába való',csLocked:'zárolt tétel',csPick:'Csere: {cat}',csNone:'Nincs találat ezekkel a szűrőkkel.',
    doorLabel:'Ajtó:',doorBottom:'alsó fal',doorTop:'felső fal',doorLeft:'bal fal',doorRight:'jobb fal',doorFrom:'cm-től',doorWidthL:'szélesség (cm)'
  });
  Object.assign(T.en,{
    precisionNote:'Checked: walls (6 cm), overlapping furniture, the door swing area, ceiling height (where the height is known) and wall mounting. Only flagged: pulling out chairs, opening cabinets and drawers (dashed band). Not checked: windows, radiators, sockets, walkways through the room. The AI image is an illustration, not a scaled plan.',
    planHint:'Drag a piece; tap it, then ↻ to rotate.',
    rotOnly:'fits only rotated',rotOnlyTitle:'In this room it only fits rotated by 90° — the plan places it that way.',
    nofitHeight:'Too tall',nofitSpace:'No free space',roleRequired:'core item',roleRequiredTitle:'The room’s core function — budget fitting never removes it, at most swaps it for a cheaper variant.',
    roleLocked:'locked',lockTitle:'When locked, budget fitting and “Cheapest everywhere” leave it unchanged.',locked:'Locked',lock:'Lock',
    cheapestOf:'✓ cheapest of the {n} examined',cheaperPreOf:'cheapest of the {n} examined: ',
    ex_store:'from an unselected store',ex_link:'discontinued / broken link',ex_variant:'wrong category',ex_size:'missing size',
    missingInStores:'No suitable product in the selected stores ({stores}) — this item is empty now; no other store fills it.',missingWhy:'Excluded:',
    missingRequired:'It is part of the room’s core function: enable another store or search the full catalogue.',
    filterNote:'Filtering only narrows the list ({shown} / {all} shown) — the total, the plan and 3D include all {all} items.',searchCatalogFor:'Search the full catalogue: “{q}”',
    layoutOmittedHead:'Not placed on the plan:',layoutOmittedTail:'These are not in the total.',
    why_size:'does not fit in any orientation',why_height:'taller than the ceiling',why_space:'no free space (furniture or door swing)',why_wall:'does not fit between the walls',why_mount:'no free wall space',
    clearHead:'Little room for use:',clear_chair:'{what} needs {need} cm to pull out, {have} cm here',clear_door:'{what} needs {need} cm to open, {have} cm here',
    rotateSel:'↻ Rotate {what} by 90°',rotateHint:'↻ Rotate (tap a piece first)',rotateBlocked:'Does not fit here when rotated: {why}. Drag it to a freer spot and try again.',rotWhy_wall:'it does not fit between the walls',rotWhy_overlap:'it would hit other furniture',rotWhy_door:'it would reach into the door swing',rotWhy_height:'taller than the ceiling',rotWhy_mount:'no wall next to it',
    blockWall:'Cannot go here: it would cross the wall. Moved back.',blockOverlap:'Cannot go here: it would hit other furniture. Moved back.',
    blockDoor:'Cannot go here: door swing area. Moved back.',blockHeight:'Cannot go here: taller than the ceiling.',blockMount:'Wall-mounted item: it must sit against a wall. Moved back.',
    logCheapTitle:'“Cheapest everywhere” — swaps:',logOkTitle:'Fitted to the budget (−{saving} Ft):',logFailTitle:'The budget cannot be met while keeping the room’s core function — even the cheapest suitable set is {over} Ft over.',
    logFailWhy:'What cannot be removed:',logNotApplied:'Nothing was changed. The lowest reachable total would be {total} Ft with these steps:',logApply:'Apply the cheapest anyway ({total} Ft)',logSetTitle:'Fits the budget — total: {total} Ft',logRestored:'The new budget has room, so the pieces swapped or removed earlier are back.',logNothing:'Already within budget — nothing to change.',logNoMove:'No suitable, price-verified swap would lower the total.',
    logSwap:'{cat}: {from} → {to}',logQty:'{cat}: {from} → {to} pcs',logDrop:'{cat} removed ({name})',logUndone:'undone',undo:'Undo',undoAll:'Undo all',
    whyTitle:'Why this product?',whyHow_search:'You picked it from the full catalogue.',whyHow_budget:'Budget fitting swapped it for a cheaper one.',whyHow_cheap:'“Cheapest everywhere” swapped it.',
    whyBefore:'Before: {name}.',whyUser:'You chose it.',whySaved:'Chosen in the saved plan.',
    whyPrimary:'The default pick for a {style} {room} (curated by style).',
    whyAlt:'Instead of the default ({name}):',whyBlk_store:'its store ({store}) is not selected;',whyBlk_link:'it is discontinued or its link is broken;',whyBlk_variant:'it is in another category;',
    whyBlk_palette:'it does not fit the chosen colour palette;',palH:'Colour palette',palP:"16 tried-and-tested palettes, or your own colours. We match the wall colour and the product tones to it.",palTabRec:"Suggested · 16",palTabOwn:"My own palette",palSlot_wall:"Walls",palSlot_main:"Main colour",palSlot_accent:"Accent",palOwnP:"Choose a slot (Walls, Main colour, Accent), then tap a shade. 9 colour families, 5 shades each.",palOwnWall:"Wall paint: the closest colour on our paint list — {x}.",palOwnUse:"Use this",palOwnOn:"✓ This palette is active",palShade:"{f}, shade {n}",palOff:'None (style only)',eliteH:'Premium harmony',eliteNone:'No design rules apply to this room.',whyBlk_size:'its size is missing;',whyBlk_unverified:'its price is not verified;',whyBlk_fit:'it does not fit the room;',whyAltRule:'so the closest suitable product by price level comes first.',
    whyExamined:'Examined: {n} suitable products.',whyExcluded:'Excluded: {list}.',whyUnsure:'Uncertain data:',
    u_priceStale:'outdated price',u_priceUnverified:'price not verified',u_gone:'discontinued',u_sizeEstimated:'estimated size',u_heightMissing:'height missing',u_heightEstimated:'estimated height',u_colorUnknown:'colour not given',
    catSearchBtn:'Full catalogue',catSearchTitle:'Search the full catalogue',catSearchLead:'Every suitable product from the selected stores (live link, known size). If the room has a matching item, swap it in with one click.',
    catSearchPh:'Product name, e.g. “ektorp” or “sofa”',csCat:'Category',csAllCats:'All categories',csOther:'Other rooms',csMaxW:'Max. width',csMaxD:'Max. depth',csMinP:'Min. price',csMaxP:'Max. price',
    csCount:'{n} results',csFirst:'(first {n} shown)',csNotRoom:'not for this room',csLocked:'locked item',csPick:'Swap: {cat}',csNone:'No results with these filters.',
    doorLabel:'Door:',doorBottom:'bottom wall',doorTop:'top wall',doorLeft:'left wall',doorRight:'right wall',doorFrom:'cm from corner',doorWidthL:'width (cm)'
  });
  // ---- 6. szakasz szövegei (végigvezetés, kártyák, mobil, billentyűzet, hibák, PDF és megosztás) ----
  Object.assign(T.hu,{
    plannerIntroText:'Öt lépés: a szoba mérete, a stílus, a keret, az összeállítás, végül a vásárlási lista. Bármikor visszaléphetsz.',
    sizeH:'Szoba és méret',sizeP:'Válaszd ki a szobát, és add meg a két oldal hosszát és a belmagasságot (méterben).',styleP:'A stílus határozza meg az alapajánlatot; minden tétel később cserélhető.',budgetH:'Keret',
    stepSize:'Szoba',stepStyle:'Stílus',stepBudget:'Keret',stepPaint:'Festék',stepList:'Összeállítás',stepShop:'Vásárlás',stepDone:'kész',
    guideT_size:'Add meg a szobát',guideP_size:'Válaszd ki a szoba típusát, és írd be a méreteket — vagy kattints egy mintára (Kicsi, Közepes, Nagy).',
    guideT_style:'Válassz stílust',guideP_style:'A stílus szerint állítjuk össze az alapajánlatot valódi bolti termékekből.',
    guideT_budget:'Állítsd be a keretet',guideP_budget:'Add meg, mennyit költenél. Ha túllépi, az „Igazítás a kerethez” olcsóbb változatokat keres — a szoba fő bútorát nem hagyja el.',
    profH:'Tervezzük meg személyre szabva',profP:'4 gyors kérdés — utána előre kiválasztjuk a stílust, a színkombinációt és a festéket. Bármit átállíthatsz később.',profGo:'Mutasd a tervem',profSkip:'Kihagyom',profCta:'Személyre szabás — 4 kérdés',profRedo:'Kérdések újra',profWhy:'A válaszaid alapján:',profPrivacy:'A válaszok csak ezen az eszközön maradnak.',guideT_paint:'Válassz festéket',guideP_paint:'Négy valódi OBI-festék közül választhatsz — kiszámoljuk a litert és a legolcsóbb dobozokat, kérésre mennyezettel és alapozóval.',guideT_list:'Nézd át az összeállítást',guideP_list:'Minden tételnél látod a bolti változatot, a méretet, az árat és hogy mennyit kell venni. A ◀ ▶ nyilakkal cserélhetsz, a jelölőnégyzettel kihagyhatsz.',
    guideT_shop:'Vásárlási lista',guideP_shop:'Boltonként összegyűjtjük, mit kell megvenni, linkekkel. Innen kinyomtathatod vagy PDF-be mentheted.',
    guideNext:'Kész, tovább →',guideFinish:'Bevásárlólista megnyitása',guideHide:'Útmutató elrejtése',guideAllDone:'✓ Minden lépés kész — bármelyik lépéshez visszatérhetsz a fenti sávból.',
    draftRestored:'Visszatöltöttük a legutóbbi tervedet erről az eszközről.',draftReset:'Új terv kezdése',draftResetConfirm:'Biztosan új tervet kezdesz? A jelenlegi, nem mentett terv törlődik erről az eszközről (a „Házam”-ba mentett szobák megmaradnak).',
    sizeEmpty:'{f}: add meg a méretet. Addig az utolsó érvényes értékkel ({last}) számolunk.',sizeRange:'{f}: {a} és {b} között adj meg értéket (méterben). Addig az utolsó érvényes értékkel ({last}) számolunk.',
    sizeSmall:'Nagyon kicsi szoba ({a} m²). Ellenőrizd, hogy méterben adtad-e meg; sok bútor nem fog elférni — a kimaradók okát az alaprajz alatt látod.',
    tvChoiceTitle:'Hol lesz a TV?',tvChoiceText:'Az alaprajz, a 3D és az AI-kép is ehhez igazodik — később is átállítható.',tvStand:'Állványon / polcon',tvWall:'Falra szerelve',
    tvBtnStand:'TV: állványon (váltás)',tvBtnWall:'TV: falon (váltás)',tvBtnLabel:'TV elhelyezése — kattintásra vált az állvány és a fal között',
    blockKeys:'Enter: kijelölés, nyilak: mozgatás 10 cm-rel (Shift: 1 cm), R: forgatás, Esc: elengedés',
    nudge_m1_0:'Kijelölt bútor balra 10 cm',nudge_1_0:'Kijelölt bútor jobbra 10 cm',nudge_0_m1:'Kijelölt bútor fel 10 cm',nudge_0_1:'Kijelölt bútor le 10 cm',
    planHint:'Húzd a bútort, vagy koppints rá és használd a ←↑↓→ és ↻ gombokat.',lastStore:'Legalább egy boltnak kiválasztva kell maradnia.',
    photoAlt:'Bolti termékfotó: {name}',photoStore:'Bolti fotó',variantLbl:'Bolti változat:',skuLbl:'cikkszám',variantUnchecked:'a bolti név nincs ellenőrizve',
    qtySimple:'Kért: {req} → megveendő: {units} {u}',qtyReq:'Kért: {req}',buyQty:'megveendő: {units} {u}',qtyPlaced:'Csak {p} fér el a {r} kért darabból — a költségben az elhelyezett darabok szerepelnek.',
    vizColor:'Szín a tervben',vizColorTitle:'Csak az alaprajz és a 3D színe — nem változtatja meg, mit veszel meg',
    vizColorNote:'Csak a terv színe. Megvehető: {c} (bolti adat).',vizColorNoteNone:'Csak a terv színe. A megvehető színt a termékoldalon nézd meg.',
    buyAria:'{name} megnyitása a(z) {store} oldalán (új lapon)',prevAlt:'Előző alternatíva: {cat}',nextAlt:'Következő alternatíva: {cat}',includeAria:'Benne legyen az összeállításban — {name}',
    exConditions:'Költségfeltételek',exMode:'Teljesítés',exPriceBasis:'Árak: a {date}-i ellenőrzés szerint, tájékoztató jelleggel — a vásárlás előtt a bolt oldalán ellenőrizd.',
    exMade:'Készült',exDate:'árak dátuma',exPlanLink:'A terv megnyitása a DREAMR-ben:',exPlanLinkText:'megosztott terv (link)',
    slLead:'Boltonként, a megveendő mennyiséggel · {mode} · árak: {date}. A linkek a termék bolti oldalát nyitják.',slEmpty:'Még nincs tétel az összeállításban — kapcsolj be legalább egy bútort a listában.',
    shareTitle:'Megosztás linkkel',shareLead:'A link ezt a szobatervet nyitja meg, pontosan így:',shareItems:'{n} tétel termékazonosítóval',shareLayout:'az elrendezés (helyek, forgatás, ajtó), a darabszámok, a zárolások és a látványszínek',
    shareBudget:'keret: {b} Ft · összeg a megosztáskor: {total} Ft (árak: {date}; a címzettnél jelezzük, ha azóta változott)',
    shareNot:'Nem kerül bele: a neved, az e-mail-címed, a fiókod és a „Házam” többi szobája.',shareLinkLbl:'Link',shareCopy:'Link másolása',shareNative:'Megosztás…',
    shareCopied:'✓ A link a vágólapon.',shareFail:'A másolás nem sikerült — a link ki van jelölve, másold ki kézzel (Ctrl+C / hosszú érintés).',
    shareOffline:'A megosztáshoz szükséges könyvtár nem töltődött be (nincs internet?). Csatlakozz, majd töltsd újra az oldalt — a terved addig is megmarad ezen az eszközön.',
    priceLoadFail:'Az élő árak most nem tölthetők be — a katalógus árait mutatjuk, „nem ellenőrzött” jelöléssel.',priceRetry:'Újrapróbálás'
  });
  Object.assign(T.en,{
    plannerIntroText:'Five steps: room size, style, budget, the set of furniture, then the shopping list. You can go back any time.',
    sizeH:'Room and size',sizeP:'Pick the room, then enter the two side lengths and the ceiling height (in metres).',styleP:'The style sets the default picks; every item can be swapped later.',budgetH:'Budget',
    stepSize:'Room',stepStyle:'Style',stepBudget:'Budget',stepPaint:'Paint',stepList:'Furniture',stepShop:'Shopping',stepDone:'done',
    guideT_size:'Set up the room',guideP_size:'Choose the room type and enter the size — or click a preset (Small, Medium, Large).',
    guideT_style:'Choose a style',guideP_style:'We build the default set from real store products in this style.',
    guideT_budget:'Set your budget',guideP_budget:'Enter how much you would spend. If you are over, “Fit to budget” looks for cheaper variants — it never drops the room’s core piece.',
    profH:'Let\'s personalise your design',profP:'4 quick questions — then we preselect the style, colour scheme and paint. You can change anything later.',profGo:'Show my design',profSkip:'Skip',profCta:'Personalise — 4 questions',profRedo:'Retake questions',profWhy:'Based on your answers:',profPrivacy:'Your answers stay on this device.',guideT_paint:'Choose your paint',guideP_paint:'Pick one of four real OBI paints — we calculate the litres and the cheapest cans, with ceiling and primer if you want.',guideT_list:'Review the furniture',guideP_list:'Each item shows the store variant, size, price and how much to buy. Swap with ◀ ▶, leave out with the checkbox.',
    guideT_shop:'Shopping list',guideP_shop:'Everything to buy, grouped by store, with links. Print it or save it as PDF.',
    guideNext:'Done, next →',guideFinish:'Open the shopping list',guideHide:'Hide the guide',guideAllDone:'✓ All steps done — jump back to any step from the bar above.',
    draftRestored:'We restored your last plan on this device.',draftReset:'Start a new plan',draftResetConfirm:'Start a new plan? The current unsaved plan will be removed from this device (rooms saved in “My home” stay).',
    sizeEmpty:'{f}: enter a size. Until then we use the last valid value ({last}).',sizeRange:'{f}: enter a value between {a} and {b} (metres). Until then we use the last valid value ({last}).',
    sizeSmall:'Very small room ({a} m²). Check that you entered metres; many pieces will not fit — see why under the plan.',
    tvChoiceTitle:'Where will the TV go?',tvChoiceText:'The plan, 3D view and AI image follow this — you can change it later.',tvStand:'On a stand / shelf',tvWall:'Wall mounted',
    tvBtnStand:'TV: on stand (switch)',tvBtnWall:'TV: on wall (switch)',tvBtnLabel:'TV placement — click to switch between stand and wall',
    blockKeys:'Enter: select, arrows: move 10 cm (Shift: 1 cm), R: rotate, Esc: release',
    nudge_m1_0:'Move selected piece left 10 cm',nudge_1_0:'Move selected piece right 10 cm',nudge_0_m1:'Move selected piece up 10 cm',nudge_0_1:'Move selected piece down 10 cm',
    planHint:'Drag a piece, or tap it and use the ←↑↓→ and ↻ buttons.',lastStore:'At least one store must stay selected.',
    photoAlt:'Store product photo: {name}',photoStore:'Store photo',variantLbl:'Store variant:',skuLbl:'item no.',variantUnchecked:'store name not verified',
    qtySimple:'Wanted: {req} → to buy: {units} {u}',qtyReq:'Wanted: {req}',buyQty:'to buy: {units} {u}',qtyPlaced:'Only {p} of the {r} wanted fit — the cost counts the placed pieces.',
    vizColor:'Colour in the plan',vizColorTitle:'Only the colour in the plan and 3D view — it does not change what you buy',
    vizColorNote:'Plan colour only. You can buy: {c} (store data).',vizColorNoteNone:'Plan colour only. Check the available colour on the product page.',
    buyAria:'Open {name} on the {store} site (new tab)',prevAlt:'Previous alternative: {cat}',nextAlt:'Next alternative: {cat}',includeAria:'Include in the set — {name}',
    exConditions:'Cost conditions',exMode:'Fulfilment',exPriceBasis:'Prices as checked on {date}, indicative — check them on the store site before buying.',
    exMade:'Created',exDate:'prices as of',exPlanLink:'Open the plan in DREAMR:',exPlanLinkText:'shared plan (link)',
    slLead:'By store, with the quantity to buy · {mode} · prices: {date}. Links open the product’s store page.',slEmpty:'Nothing in the set yet — switch on at least one piece in the list.',
    shareTitle:'Share with a link',shareLead:'The link opens this room plan exactly like this:',shareItems:'{n} items with product IDs',shareLayout:'the layout (positions, rotation, door), quantities, locks and plan colours',
    shareBudget:'budget: {b} Ft · total when shared: {total} Ft (prices: {date}; the recipient sees if they changed since)',
    shareNot:'Not included: your name, e-mail, account or the other rooms in “My home”.',shareLinkLbl:'Link',shareCopy:'Copy link',shareNative:'Share…',
    shareCopied:'✓ Link copied.',shareFail:'Copying failed — the link is selected, copy it manually (Ctrl+C / long press).',
    shareOffline:'The library needed for sharing did not load (offline?). Connect and reload the page — your plan stays on this device meanwhile.',
    priceLoadFail:'Live prices could not be loaded — showing catalogue prices marked “not verified”.',priceRetry:'Try again'
  });
  // ---- 7–8. szakasz szövegei (adatkezelés, mentés; I01: az AI nem része az első kiadásnak) ----
  Object.assign(T.hu,{
    heroKicker:'Lakberendezés · valódi termékek',tvChoiceText:'Az alaprajz és a 3D is ehhez igazodik — később is átállítható.',
    precisionNote:'Ellenőrizve: falak (6 cm), bútorok átfedése, az ajtó nyitási területe, a belmagasság (ahol a magasság ismert) és a falra szerelés. Csak jelezve: szék kihúzása, szekrény- és fióknyitás (szaggatott sáv). Nincs ellenőrizve: ablak, radiátor, konnektor, közlekedési útvonal a szobán át.',
    authUnavailable:'Fiók nélkül használható: a terveid ezen az eszközön maradnak, linkkel megoszthatók, és biztonsági mentésként letölthetők.',
    houseNameAria:'A szoba neve',houseLocalNote:'A mentett szobák ebben a böngészőben, ezen az eszközön vannak. Másik eszközre biztonsági mentéssel (fájl) vagy megosztott linkkel viheted át.',
    saveOkLocal:'✓ Mentve ezen az eszközön ({t}).',saveFailLocal:'A mentés ezen az eszközön nem sikerült (pl. privát böngészés vagy megtelt tárhely). Töltsd le biztonsági mentésként, mielőtt bezárod az oldalt.',
    backupExport:'⤓ Biztonsági mentés letöltése',backupImport:'⤒ Visszatöltés fájlból',backupImported:'Visszatöltve: {n} szoba ({skip} már megvolt vagy hibás volt).',backupBad:'Ez a fájl nem DREAMR-mentés, vagy sérült.',backupTooBig:'A fájl túl nagy (legfeljebb 5 MB).',
    footPrivacy:'Adatkezelés és helyi adatok',
    privTitle:'Adatkezelés és helyi adatok',privLead:'Röviden, hogyan működik most a DREAMR: nincs fiók, nincs mérés, a terveid nálad maradnak.',
    privLocalH:'Ezen az eszközön',privLocal:'A böngésző helyi tárában: a „Házam” mentett szobái, a legutóbbi terv piszkozata, az útmutató állapota és a beállítások (téma, szállítási mód, díjzóna). Ezek nem kerülnek szerverre.',
    privShareH:'Megosztott link',privShare:'A terv a link # utáni részében utazik — ezt a böngésző nem küldi el a szervernek. Benne van a szoba, a méret, a választott termékek, az elrendezés és a keret; neved, e-mail-címed nincs benne. Aki megkapja a linket, látja a tervet.',
    privThirdH:'Külső szolgáltatók (az oldal betöltésekor technikai adatot, pl. IP-címet kapnak)',
    privGh:'GitHub Pages — a weboldal kiszolgálása.',privFonts:'Google Fonts — a betűtípusok.',privCdn:'jsDelivr — a 3D-nézet és a link-tömörítés programkönyvtárai.',privStores:'IKEA, JYSK, Mömax, Möbelix — a termékfotók megjelenítésekor (hivatkozó cím nélkül), és ha a bolt oldalára kattintasz.',
    privNoneH:'Amit nem csinálunk',privNone:'Nincs fiók, nincs látogatottság-mérés, nincs hirdetési süti, és nem küldünk képet AI-szolgáltatónak.',
    privDeleteH:'Törlés',privDelete:'Egy kattintással törölheted a DREAMR összes adatát ebből a böngészőből ({n} tétel). Előtte érdemes biztonsági mentést letölteni a „Házam” ablakban.',
    privDeleteBtn:'Helyi adataim törlése',privDeleteConfirm:'Biztosan törlöd a DREAMR összes adatát ebből a böngészőből? A mentett szobák is törlődnek, és ez nem vonható vissza.'
  });
  Object.assign(T.en,{
    heroKicker:'Interior design · real products',tvChoiceText:'The plan and 3D view follow this — you can change it later.',
    precisionNote:'Checked: walls (6 cm), overlapping furniture, the door swing area, ceiling height (where the height is known) and wall mounting. Only flagged: pulling out chairs, opening cabinets and drawers (dashed band). Not checked: windows, radiators, sockets, walkways through the room.',
    authUnavailable:'No account needed: your plans stay on this device, can be shared by link and downloaded as a backup.',
    houseNameAria:'Room name',houseLocalNote:'Saved rooms live in this browser on this device. Move them to another device with a backup file or a share link.',
    saveOkLocal:'✓ Saved on this device ({t}).',saveFailLocal:'Saving on this device failed (e.g. private browsing or storage full). Download a backup before you close the page.',
    backupExport:'⤓ Download backup',backupImport:'⤒ Restore from file',backupImported:'Restored: {n} rooms ({skip} already present or invalid).',backupBad:'This file is not a DREAMR backup, or it is damaged.',backupTooBig:'The file is too large (5 MB max).',
    footPrivacy:'Privacy and local data',
    privTitle:'Privacy and local data',privLead:'In short, how DREAMR works now: no account, no tracking, your plans stay with you.',
    privLocalH:'On this device',privLocal:'In the browser’s local storage: rooms saved in “My home”, the draft of your last plan, the guide progress and settings (theme, delivery mode, fee zone). None of this is sent to a server.',
    privShareH:'Share link',privShare:'The plan travels in the part of the link after # — browsers do not send it to the server. It holds the room, size, chosen products, layout and budget; no name or e-mail. Anyone with the link can see the plan.',
    privThirdH:'Third parties (they receive technical data such as your IP address when the page loads)',
    privGh:'GitHub Pages — hosts the website.',privFonts:'Google Fonts — the typefaces.',privCdn:'jsDelivr — libraries for the 3D view and link compression.',privStores:'IKEA, JYSK, Mömax, Möbelix — when product photos are shown (without referrer) and when you click through to the store.',
    privNoneH:'What we do not do',privNone:'No account, no visitor tracking, no advertising cookies, and no images are sent to an AI provider.',
    privDeleteH:'Delete',privDelete:'Delete all DREAMR data from this browser with one click ({n} entries). Download a backup in “My home” first if you want to keep your rooms.',
    privDeleteBtn:'Delete my local data',privDeleteConfirm:'Delete all DREAMR data from this browser? Saved rooms are deleted too, and this cannot be undone.'
  });
  // ---- 9. szakasz szövegei (T05: lejárt akció) ----
  Object.assign(T.hu,{pcSaleExpired:'Az akció {until} után lejárt — az ár változhatott, a boltban ellenőrizd. Utoljára ellenőrizve:'});
  Object.assign(T.en,{pcSaleExpired:'The sale ended after {until} — the price may have changed, verify at the store. Last checked:'});
  // ---- 10. szakasz szövegei (O06: béta, súgó; a bemutató csak elérhető funkciót ígér) ----
  Object.assign(T.hu,{heroProof:'IKEA- és JYSK-árak naponta ellenőrizve · 3D nézet · PDF-ajánlat',footHelp:'Súgó és kapcsolat',betaTag:'Béta'});
  Object.assign(T.en,{heroProof:'IKEA and JYSK prices checked daily · 3D view · PDF offer',footHelp:'Help and contact',betaTag:'Beta'});
  // ---- V2, 2. kör: boltok árral, három kérdés, igaz szövegek ----
  Object.assign(T.hu,{j3Wait:'A 3D-szoba betöltése…',j3Label:'A berendezett szoba 3D-ben. A bútorokat a jobb oldali listából is kiválaszthatod.',pgCat:'Katalógus',bmRCat:'Minden termék képpel, bolttal és árral, keresővel.',katEyebrow:'04 · KATALÓGUS',katTitle:'Minden bútor, <br><em>egy helyen.</em>',katLead:'{n} termék {s} boltból. Keress, szűrj, és egy gombbal tedd be a szobádba.',
    katAll:'Mind',katFor:'A szobádba való:',katMore:'Még {n} termék',katFit:'Csak ami befér a szobámba',katSort:'Sorrend',katS_rec:'Ajánlott',katS_asc:'Legolcsóbb elöl',katS_desc:'Legdrágább elöl',katFilters:'Boltok, méret, ár',katPut:'Beteszem a szobába',katIn:'✓ A tervben van',katNoFit:'Nem fér be a szobádba',katDone:'{x} bekerült a tervbe. A szoba most {a} Ft.',katView:'Megnézem a szobában →',katUndo:'Visszavonom',katClear:'Szűrők törlése',katIncl:'Összes a katalógusban →',
    katNote:'A fotók a boltok saját termékfotói, az ő oldalukról töltődnek be. Ahol nincs fotó, ott a saját rajzunk áll, az csak jelzés. A Tervezőben kikapcsolt boltok itt sem látszanak.',stH:'Melyik boltban <em>mennyi?</em>',stP:'Minden tételnél látod a boltot és az árat, mellette azt, mennyiért kapsz ugyanarra valót a többi boltban. Koppints, és kicseréljük a tervben.',
    stPaint:'a falakra, literre számolva',stBasket:'{n} tétel',stShip:'szállítás: {x}',stFrom:'{n} másik bolt, {x} Ft-tól',stNone:'Ebben a tételben nincs másik megfelelő bolt.',stCur:'ez van a tervben',stPick:'Erre cserélem',stLess:'{x} Ft-tal olcsóbb',stMore:'{x} Ft-tal drágább',stSame:'ugyanannyi',stUndo:'Vissza az előzőre',stSee:'Megnézem',stUnv:'nem ellenőrzött ár',stOver:'Az új összeg {a} Ft, ez {x} Ft-tal több a keretednél.',
    stFoot:'A láncok többnyire saját bútort árulnak, ezért nem ugyanazt a darabot, hanem ugyanarra való, a szobádba beférő terméket hasonlítunk össze. Árak napja: {d}',
    stOneH:'Mennyi lenne egyetlen boltból?',stOneP:'Minden tételből az adott bolt legolcsóbb, ide illő darabja, szállítás, festék és külön kapható kiegészítők nélkül. Amit a bolt nem árul, azt kiírjuk, és a tervben a mostani darab marad.',stOneN:'{a} / {b} tétel',stOneMiss:'Nincs: {x}',stOneAll:'Minden tétel megvan',stOnePick:'Ebből a boltból kérem',stMix:'Legolcsóbb összeállítás',stMixS:'{n} boltból',stOneUndo:'↺ Vissza az előző tervhez',
    tzMoreRooms:'Mind a {n} helyiség',tzMoreH:'Finomítom',tzMoreS:'Stílus, színek, boltok. Nem kötelező.',tzLessRooms:'Kevesebb helyiség',sumShip:'Összesen, szállítással',sumPart:'Összesen, a szállítás egy része nélkül',bmShip:', szállítással',bmPart:', a szállítás egy része nélkül',tzBarS:'{s} bolt',whyHow_store:'A boltok összehasonlításánál választottad.',tzBarN:'{n} tétel, {s} bolt',tzBarGo:'Megnézem →',lvTechBtn:'Konnektorok, klíma, csövek (haladó)',pcWord:'ár'});
  Object.assign(T.en,{j3Wait:'Loading the 3D room…',j3Label:'The furnished room in 3D. You can also select furniture from the list.',pgCat:'Catalogue',bmRCat:'Every product with picture, store and price, with search.',katEyebrow:'04 · CATALOGUE',katTitle:'All furniture, <br><em>in one place.</em>',katLead:'{n} products from {s} stores. Search, filter, and add to your room with one tap.',
    katAll:'All',katFor:'For your room:',katMore:'{n} more products',katFit:'Only what fits my room',katSort:'Order',katS_rec:'Recommended',katS_asc:'Cheapest first',katS_desc:'Most expensive first',katFilters:'Stores, size, price',katPut:'Add to the room',katIn:'✓ In your plan',katNoFit:'Does not fit your room',katDone:'{x} is in your plan. The room is now {a} Ft.',katView:'See it in the room →',katUndo:'Undo',katClear:'Clear filters',katIncl:'See all in the catalogue →',
    katNote:'Photos are the stores’ own product photos, loaded from their sites. Where there is no photo we show our own drawing, as a sign only. Stores switched off in the Planner are hidden here too.',stH:'Which store, <em>what price?</em>',stP:'For every item you see the store and the price, and what a similar piece costs in the other stores. Tap to swap it in the plan.',
    stPaint:'for the walls, by the litre',stBasket:'{n} items',stShip:'delivery: {x}',stFrom:'{n} more stores, from {x} Ft',stNone:'No other suitable store for this item.',stCur:'in your plan',stPick:'Swap to this',stLess:'{x} Ft cheaper',stMore:'{x} Ft more',stSame:'same price',stUndo:'Undo the swap',stSee:'View',stUnv:'price not verified',stOver:'The new total is {a} Ft, {x} Ft over your budget.',
    stFoot:'Chains mostly sell their own furniture, so we compare pieces for the same use that fit your room, not the identical product. Price date: {d}',
    stOneH:'What if you buy from one store?',stOneP:'The cheapest suitable piece of that store for every item, without delivery, paint and separately sold accessories. We list what the store does not sell; the plan keeps the current piece for those.',stOneN:'{a} / {b} items',stOneMiss:'Missing: {x}',stOneAll:'Every item available',stOnePick:'Use this store',stMix:'Cheapest mix',stMixS:'from {n} stores',stOneUndo:'↺ Back to the previous plan',
    tzMoreRooms:'All {n} rooms',tzMoreH:'Fine-tune',tzMoreS:'Style, colours, stores. Optional.',tzLessRooms:'Fewer rooms',sumShip:'Total, with delivery',sumPart:'Total, without part of the delivery',bmShip:', with delivery',bmPart:', without part of the delivery',tzBarS:'{s} stores',whyHow_store:'You picked it when comparing stores.',tzBarN:'{n} items, {s} stores',tzBarGo:'Show me →',lvTechBtn:'Sockets, A/C, pipes (advanced)',pcWord:'price'});
  const t=k=>T[state.lang][k];
  const M=window.DRMotion;
  const catName=id=>!META[id]?id:state.lang==='hu'?META[id].cat:(CAT.categories[id].label.en||META[id].cat);
  const ROOM_LABEL=Object.fromEntries(ROOMS.map(r=>{ const t=ROOM_TYPES[r.id]||{}; return [r.id,[t.label?.hu||r.id,t.label?.en||t.label?.hu||r.id]]; }));
  const ROOM_LOWER=Object.fromEntries(ROOMS.map(r=>{ const t=ROOM_TYPES[r.id]||{}; return [r.id,[t.lower?.hu||ROOM_LABEL[r.id][0].toLowerCase(),t.lower?.en||ROOM_LABEL[r.id][1].toLowerCase()]]; }));
  const STYLE_LABEL={modern:['Modern','Modern'],skandinav:['Skandináv','Scandinavian'],minimalista:['Minimalista','Minimalist'],japandi:['Japandi','Japandi'],luxus:['Luxus','Luxury'],ipari:['Ipari','Industrial']};
  const COLOR_EN={cream:'Cream white',travertine:'Travertine',white:'Pure white',greige:'Warm greige',grey:'Light grey',sage:'Sage green',blue:'Misty blue',sand:'Sand beige',terra:'Terracotta',char:'Anthracite'};
  const li=i=>state.lang==='hu'?0:1;
  const keyOf=id=>state.room+':'+state.style+':'+id;

  // ---- HIBÁS TERMÉKEK (A05) ----
  // Megszűnt termék nem lehet választható vagy kezdőajánlat; igazolatlan (pl. robotszűrős bolt) nem lehet kezdőajánlat.
  // A mentett tervekben a sorszám marad a forrás — ezért a listák sorrendje nem változik, csak a választás.
  const isGone=o=>!!(o&&o.check&&o.check.status==='gone');
  const isVerified=o=>['fresh','stale'].includes(priceState(o).kind);
  // Ellenőrzött csere ugyanabból a kategóriából: lehetőleg azonos bolt, a legközelebbi ár.
  function suggestReplacement(slot,fromIdx,allowed){
    const from=slot.options[fromIdx];
    const cands=(allowed||slot.options.map((o,i)=>i)).filter(i=>i!==fromIdx&&RECO.sameUse(slot.options[i],from)&&!isGone(slot.options[i])&&isVerified(slot.options[i]));
    cands.sort((a,b)=>{ const A=slot.options[a],B=slot.options[b];
      return ((A.store!==from.store)-(B.store!==from.store))||(Math.abs(A.price-from.price)-Math.abs(B.price-from.price)); });
    return cands.length?cands[0]:-1;
  }
  // ---- AJÁNLÁS (5. szakasz, R01): előbb szűrés, utána rangsor — recommendations.js ----
  // A boltszűrő soha nem lazul: ha egy tételhez nincs megfelelő termék a választott boltokban, a tétel üres marad
  // (missingSlots), és a lista ezt kiírja — más bolt nem tölti ki.
  const heightOf=o=>{ const h=o&&o.variant&&o.variant.dimensions.height; return h&&h.status==='verified'&&h.value>0?h.value:null; };
  const wallMountedOf=o=>!!(o&&o.variant&&o.variant.dimensions.wallMounted&&o.variant.dimensions.wallMounted.value);
  const roomNow=()=>LY.roomBox(len(),wid(),hei());
  // R03: befér-e (bármelyik 90°-os állásban, ismert magassággal) — ugyanaz a szabály, mint az elhelyezésnél
  function itemFit(o,slotId){
    const cat=CAT.categories[(o&&o.category)||slotId]; if(!cat||!cat.plan) return {fits:true,rotated:false,reason:null};
    const rug=cat.plan==='rug', w=rug?Math.max(o.w,o.d):o.w, d=rug?Math.min(o.w,o.d):o.d;
    return LY.fitsRoom({w,d,h:heightOf(o)||0,wallMounted:wallMountedOf(o)},roomNow());
  }
  // a tétel gondozott termékei: bármelyik stílus alapajánlata ebben a szobában (tartalék, ha a stílusé megszűnt)
  const CURATED={};
  const curatedOf=id=>{ const r=CURATED[state.room]=CURATED[state.room]||{}; if(!r[id]){ r[id]=new Set(); Object.keys(STYLE_LABEL).forEach(st=>CAT.slotsFor(state.room,st).forEach(s=>{ if(s.id===id&&s.primaryVid) r[id].add(s.primaryVid); })); } return r[id]; };
  const recoCtx=slot=>({stores:state.stores,curated:curatedOf(slot.id),category:CAT.categories[slot.category],keepVid:state.sel[keyOf(slot.id)]||null,
    verified:o=>!priceDataLoaded||(!isGone(o)&&isVerified(o)),fits:o=>itemFit(o,slot.id).fits,
    tone:state.palette&&window.DRElit?(o=>window.DRElit.tone(o,state.palette)):null});
  function defaultIdx(slot){ return RECO.recommend(slot,recoCtx(slot)).idx; }
  // C02: a választás termékazonosítóval (változat-id) tárolódik, nem sorszámmal — a sorrend vagy az URL
  // változása így nem cseréli le másik bútorra. state.sel[szoba:stílus:tétel] = változatazonosító.
  const savedIdx=slot=>{ const v=state.sel[keyOf(slot.id)]; if(v==null) return -1; const i=slot.options.findIndex(o=>o.vid===v); return i; };
  // how: honnan jött a választás (user / search / budget / cheap) — R05: visszakövethető és visszavonható
  const setSel=(slotId,idx,how)=>{ const slot=getSlots().find(s=>s.id===slotId), k=keyOf(slotId), cur=selIndex(slotId);
    const from=cur>=0?slot.options[cur].vid:null; state.sel[k]=slot.options[idx].vid;
    if(how&&from!==state.sel[k]) state.picked[k]={how,from,at:new Date().toISOString()}; };
  // A mentett választás csak akkor él, ha átmegy a szűrőn (pl. engedélyezett bolt) — különben az ajánlás, de a mentett
  // érték megmarad: a bolt visszakapcsolásakor visszajön.
  function selIndex(id){
    const slot=getSlots().find(s=>s.id===id), i=savedIdx(slot);
    return i>=0&&allowedIdxs(slot).includes(i)?i:defaultIdx(slot);
  }
  function allowedIdxs(slot){ return RECO.filterSlot(slot,recoCtx(slot)).eligible.map(e=>e.idx); }
  let missingSlots=[];
  function curItems(){
    const out=[]; missingSlots=[];
    getSlots().forEach(slot=>{
      const ctx=recoCtx(slot), rec=RECO.recommend(slot,ctx), allowed=rec.eligible.map(e=>e.idx);
      if(!allowed.length){ missingSlots.push({id:slot.id,role:slot.role,excluded:rec.reason.excluded}); return; }
      const i=savedIdx(slot), sel=i>=0&&allowed.includes(i)?i:rec.idx;
      const o=slot.options[sel], cheap=RECO.cheapest(rec.eligible), min=cheap.o.price, k=keyOf(slot.id);
      out.push({...META[slot.id], id:slot.id, ...o, optCount:allowed.length, optIndex:allowed.indexOf(sel), selFull:sel, minPrice:min, isCheapest:o.price===min,
        options:slot.options, allowed, role:slot.role, locked:state.locked.has(k), reco:rec.reason, recoIdx:rec.idx, picked:i===sel?state.picked[k]||null:null, fit:itemFit(o,slot.id)});
    });
    return out;
  }
  function fits(it){ return it.fit?it.fit.fits:itemFit(it,it.id).fits; }
  // A single conservative finish map feeds both the plan and the 3D models.
  // Unknown product finishes stay neutral instead of pretending to know an exact colour.
  // ---- KÖLTSÉG (2. szakasz) ----
  // Tervezett (kért) darabszám alapértéke kategóriánként — tervezési döntés (pl. 4 étkezőszék, 2 függönylap).
  // A kiszerelés, minimum, többszörös és teljesítési szabály NEM innen jön, hanem a sales-data.js-ből és az élő adatból.
  const qtyFor=id=>Math.max(1,Math.min(8,Math.round(+state.quantity[id]||(CAT.categories[id]&&CAT.categories[id].planQty)||1)));
  const actualQty=it=>it.plan?(state.layoutQty[it.id]??0):qtyFor(it.id);
  // Értékesítési szabály: a sales-data.js adata, a JYSK házhozszállítási többszörösét a napi frissítő felülírja.
  function saleFor(p){
    const base=(p.variant&&p.variant.sale)||{unit:'db',pack:1}, live=p.check;
    // A napi frissítő csak a JYSK-oldalakról olvassa ki a házhozszállítási többszöröst — máshol a sales-data.js az irányadó.
    if(p.store!=='jysk'||!live||live.status!=='ok'||!('deliveryMultiple' in live)) return base;
    const modes={...(base.modes||{})};
    if(live.deliveryMultiple) modes.delivery={multiple:live.deliveryMultiple}; else delete modes.delivery;
    return {...base,modes};
  }
  const refInfo=id=>{ const p=CAT.variant(id); if(!p) return null;
    return {name:p.name,store:p.store,url:p.url,unitPrice:isGone(p)?null:p.price,sale:saleFor(p),uncertain:isUncertain(p)}; };
  const costInput=it=>({id:it.id,key:it.key,name:it.name,store:it.store,url:it.url,unitPrice:it.price,
    requested:qtyFor(it.id),placed:it.plan?(state.layoutQty[it.id]??0):undefined,
    sale:saleFor(it),requires:(it.variant&&it.variant.requires)||[],uncertain:isUncertain(it)});
  // Az EGYETLEN költségszámítás: lista, összegzés, PDF, bevásárlólista, mentés és megosztás is ezt használja (B05).
  // Feltétel: a bútorelrendezés (state.layoutQty) már ki van számolva.
  function currentCost(){
    const L=len(),W=wid(),H=hei(),RL=Math.max(L,W)*100,RS=Math.min(L,W)*100;
    const items=curItems().filter(it=>fits(it)&&!state.off.has(it.id));
    return DRPricing.compute({lines:items.map(costInput),mode:state.fulfillment,zone:state.zone,shipping:DRSales.SHIPPING,
      refInfo,paint:{cost:computePaint(L,W,H).cost},priceDate:PRICE_DATE});
  }
  const costLine=(cost,id)=>cost.lines.find(l=>l.id===id);
  let lastCost=null;
  const UNIT_EN={db:'pc',pár:'pair',csomag:'pack'};
  const unitWord=u=>state.lang==='hu'?(u||'db'):(UNIT_EN[u]||u||'pc');
  const L10N=v=>v&&typeof v==='object'?(v[state.lang]||v.hu):v;
  // Kártya: mennyit kell ténylegesen megvenni és miért, illetve mi nem tartozék (B01–B03).
  function costNotesHtml(l,acc){
    let h='';
    // U02: a kért és a ténylegesen megveendő mennyiség mindig látszik (egyszerű esetben is)
    if(l.units&&!(l.pack>1||l.extra>0)) h+=`<div class="buy-note">${t('qtySimple').replace('{req}',l.requested).replace('{units}',l.units).replace('{u}',unitWord(l.unit))}</div>`;
    if(l.units&&l.placed!=null&&l.placed<l.requested) h+=`<div class="buy-note is-warn">${t('qtyPlaced').replace('{p}',l.placed).replace('{r}',l.requested)}</div>`;
    if(l.units&&(l.pack>1||l.extra>0)){
      const why=l.reasons.map(r=>r.code==='pack'?t('whyPack').replace('{n}',r.pack).replace('{u}',unitWord(r.unit))
        :r.code==='multiple'?(r.mode==='delivery'?t('whyDeliveryMultiple'):t('whyMultiple')).replace('{n}',r.multiple)
        :r.code==='min'?t('whyMin').replace('{n}',r.min):'').filter(Boolean).join('; ');
      let alt='';
      if(l.reasons.some(r=>r.code==='multiple'&&r.mode==='delivery')){ const p=DRPricing.purchase(l.requested,l.sale,'pickup'); alt=' '+t('whyPickupAlt').replace('{n}',p.units); }
      h+=`<div class="buy-note">${t('qtyReq').replace('{req}',l.requested)} → ${t('buyQty').replace('{units}',l.units).replace('{u}',unitWord(l.unit))}${l.pack>1?` (${l.pieces} ${t('pieces')})`:''}`+
        (l.extra>0?` · <b>${t('buyExtra').replace('{n}',l.extra)}</b> — ${why}.${alt}`:'')+`</div>`;
    }
    acc.forEach(a=>{
      const what=`${L10N(a.label)}${a.note?` (${a.note})`:''} × ${a.need}`;
      const accWhy=a.known&&a.extra>0?` · ${t('buyQty').replace('{units}',a.units).replace('{u}',unitWord(a.unit))}${a.pack>1?` (${a.pieces} ${t('pieces')})`:''}: `+
        a.reasons.map(r=>r.code==='pack'?t('whyPack').replace('{n}',r.pack).replace('{u}',unitWord(r.unit)):r.code==='multiple'?(r.mode==='delivery'?t('whyDeliveryMultiple'):t('whyMultiple')).replace('{n}',r.multiple):t('whyMin').replace('{n}',r.min)).join('; '):'';
      h+=a.known?`<div class="acc-note">${t('accMissing')} ${what} — ${escapeHtml(a.ref.name)} ≈ ${fmt(a.total)} Ft ${t('accSeparate')}${accWhy}</div>`
        :`<div class="acc-note is-unknown">${t('accMissing')} ${what} — ${t('accUnknown')}</div>`;
    });
    return h;
  }
  const shipText=s=>s.known?(s.amount?fmt(s.amount)+' Ft':t('shipFree'))
    :s.belowMinimum?t('shipBelowMin').replace('{n}',fmt(s.belowMinimum))
    :s.min!=null&&s.max!=null?fmt(s.min)+'–'+fmt(s.max)+' Ft '+t('shipByZone')
    :s.min!=null?t('shipFrom').replace('{n}',fmt(s.min)):t('shipUnknown');
  // ---- TERMÉKLAP (3. szakasz, C03–C05): mi bolti adat és mi szemléltető becslés ----
  function dimsText(it){
    const d=it.variant&&it.variant.dimensions; if(!d) return `${it.w} × ${it.d} cm`;
    const sure=d.width.status==='verified'&&d.depth.status==='verified';
    // hiányzó méretnél csak az ismert oldalak látszanak, megnevezve
    if(!(d.width.value>0&&d.depth.value>0)){ const hu=state.lang==='hu', p=[[d.width,hu?'szélesség':'width'],[d.depth,hu?'mélység':'depth'],[d.height,hu?'magasság':'height']].filter(x=>x[0]&&x[0].value>0).map(x=>`${x[1]} ${x[0].value} cm`);
      return p.length?p.join(', '):hu?'méret a bolt oldalán':'size on the store page'; }
    return `${sure?'':'≈ '}${d.width.value} × ${d.depth.value}${d.height.value?` × ${d.height.value}`:''} cm`;
  }
  const AVAIL={InStock:['Raktáron','In stock'],InStoreOnly:['Csak áruházban','In store only'],OutOfStock:['Nincs készleten','Out of stock'],LimitedAvailability:['Korlátozottan elérhető','Limited']};
  function statusBadge(f){
    if(!f||f.status==='missing') return `<span class="src-badge is-missing">${t('srcMissing')}</span>`;
    if(f.status==='verified') return `<span class="src-badge is-verified">${t('srcStore')}${f.checkedAt?' · '+fmtDay(String(f.checkedAt).slice(0,10)):''}</span>`;
    return `<span class="src-badge is-estimated">${t('srcEstimate')}</span>`;
  }
  // Borsodi helyi bolt: város, cím, telefon és a bolt saját ármegjegyzése (pl. „tájékoztató ár”)
  function localInfo(store){
    const ls=CAT.localStores&&CAT.localStores[store]; if(!ls) return '';
    const note=ls.priceNote?(ls.priceNote[state.lang]||ls.priceNote.hu):'';
    return `<p class="detail-local"><b>${escapeHtml(t('localDetail').replace('{city}',ls.city))}</b> · ${escapeHtml(ls.label)}, ${escapeHtml(ls.address||'')}${ls.phone?` · ${t('localPhone')} ${escapeHtml(ls.phone)}`:''}${note?`<br><span class="is-unknown">${escapeHtml(note)}</span>`:''}</p>`;
  }
  function openLocalStores(){
    const ls=CAT.localStores||{}, dir=CAT.localDirectory||[];
    const card=(o,inApp)=>`<div class="local-card"><div class="lc-head"><b>${escapeHtml(o.name||o.label)}</b><span class="lc-city">${escapeHtml(o.city)}</span></div>
      <div class="lc-sub">${escapeHtml(o.address||'')}${o.phone?` · ${t('localPhone')} ${escapeHtml(o.phone)}`:''}</div>
      ${o.kind?`<div class="lc-sub">${t('localKinds')}: ${escapeHtml(o.kind.join(', '))}${o.note?' — '+escapeHtml(o.note):''}</div>`:''}
      <div class="lc-tags">${inApp?`<span class="lc-tag on">✓ ${t('localInApp')}</span>`:`<span class="lc-tag">${t('localNoPrices')}</span>`}${o.web?` <a href="${escapeHtml(safeUrl(o.web))}" target="_blank" rel="noopener">${t('localWeb')} ↗</a>`:''}</div></div>`;
    const inAppIds=Object.keys(ls).filter(id=>STORES.includes(id));
    const html=`<div class="slbox detail-box"><div class="slhead"><h3>${t('localTitle')}</h3><button class="slclose" id="lsX" aria-label="${t('slClose')}">✕</button></div>
      <p class="detail-lead">${t('localLead')}</p>
      <div class="local-grid">${inAppIds.map(id=>card({...ls[id],name:ls[id].label},true)).join('')}${dir.map(o=>card(o,false)).join('')}</div>
      <div class="slbtns"><button class="cl" id="lsX2">${t('slClose')}</button></div></div>`;
    const ov=document.getElementById('slOverlay'); ov.innerHTML=html; ov.style.display='flex';
    const close=()=>{ ov.style.display='none'; }; ov.querySelector('#lsX').onclick=close; ov.querySelector('#lsX2').onclick=close; ov.onclick=e=>{ if(e.target===ov) close(); };
  }
  function openDetails(slotId){
    const it=curItems().find(x=>x.id===slotId); if(!it||!it.variant) return;
    const v=it.variant, d=v.dimensions, A=v.attributes, row=(label,value,f)=>`<tr><th>${label}</th><td>${value??'—'}</td><td>${statusBadge(f)}</td></tr>`;
    const cmv=f=>f&&f.value!=null?f.value+' cm':null;
    const pk=v.package&&v.package.parcels?v.package.parcels.map(p=>`${p.count||1} × ${p.width} × ${p.height} × ${p.length} cm, ${String(p.weightKg).replace('.',',')} kg`).join('<br>'):null;
    const ps=priceState(it), priceF=ps.kind==='fresh'||ps.kind==='stale'?{status:'verified',checkedAt:ps.c.checkedAt}:{status:ps.kind==='unverified'?'estimated':'missing'};
    const av=A.availability&&A.availability.value?(AVAIL[A.availability.value]||[A.availability.value,A.availability.value])[li()]:null;
    const off=A.offerPeriod&&A.offerPeriod.value?t('offerUntil').replace('{d}',fmtDay(A.offerPeriod.value.until)):null;
    const lic=v.image&&v.image.license?t('lic_'+v.image.license.status)+(v.image.license.owner?` (${STORE_LABEL[v.image.license.owner]||v.image.license.owner})`:''):null;
    const imgF=v.image&&v.image.status==='verified'?{status:'verified',checkedAt:v.image.checkedAt}:{status:v.image&&v.image.url?'estimated':'missing'};
    const sale=v.sale?`${v.sale.pack>1?v.sale.pack+' db / '+unitWord(v.sale.unit):'1 '+unitWord(v.sale.unit)}${v.sale.modes&&v.sale.modes.delivery?` · ${t('whyDeliveryMultiple').replace('{n}',v.sale.modes.delivery.multiple)}`:''}`:'1 db';
    const html=`<div class="slbox detail-box"><div class="slhead"><h3>${escapeHtml(it.name)}</h3><button class="slclose" id="dX" aria-label="${t('slClose')}">✕</button></div>
      <p class="detail-lead">${t('detailLead')}</p>
      <table class="detail-table"><tbody>
      ${row(t('dStoreName'),v.storeName?escapeHtml(v.storeName.value):null,v.storeName)}
      ${row(t('dSku'),v.sku,v.sku?{status:'verified',checkedAt:v.storeName&&v.storeName.checkedAt}:{status:'missing'})}
      ${row(t('dPrice'),fmt(it.price)+' Ft / '+unitWord((v.sale&&v.sale.unit)||'db'),priceF)}
      ${row(t('dWidth'),cmv(d.width),d.width)}${row(t('dDepth'),cmv(d.depth),d.depth)}${row(t('dHeight'),cmv(d.height),d.height)}
      ${d.open?row(t('dOpen'),cmv(d.open.width)+(d.open.closedWidth?` (${t('dClosed')}: ${cmv(d.open.closedWidth)})`:''),d.open.width):''}
      ${row(t('dWall'),d.wallMounted.value?t('yes'):t('no'),d.wallMounted)}
      ${row(t('dPackage'),pk,v.package)}
      ${row(t('dMaterial'),A.material&&A.material.value?escapeHtml(A.material.value):null,A.material)}
      ${row(t('dColor'),A.color&&A.color.value?escapeHtml(A.color.value):null,A.color)}
      ${row(t('dCategory'),A.storeCategory&&A.storeCategory.value?escapeHtml(A.storeCategory.value):catName(it.id),A.storeCategory)}
      ${row(t('dStock'),av,A.availability)}
      ${row(t('dOffer'),off,A.offerPeriod&&A.offerPeriod.value?A.offerPeriod:{status:'missing'})}
      ${row(t('dSale'),sale,v.sale?{status:'verified',checkedAt:v.sale.checked||null}:{status:'estimated'})}
      ${row(t('dImage'),lic,imgF)}
      </tbody></table>
      ${localInfo(v.store)}
      <p class="detail-foot">${t('detailFoot')} <a href="${escapeHtml(safeUrl(v.urls.canonical))}" target="_blank" rel="noopener">${t('slOpen')}</a></p>
      <div class="slbtns"><button class="cl" id="dX2">${t('slClose')}</button></div></div>`;
    const ov=document.getElementById('slOverlay'); ov.innerHTML=html; ov.style.display='flex';
    const close=()=>{ ov.style.display='none'; }; ov.querySelector('#dX').onclick=close; ov.querySelector('#dX2').onclick=close; ov.onclick=e=>{ if(e.target===ov) close(); };
  }
  // C06: helyreállítási üzenet régi / sérült mentésnél
  function restoreText(n){
    if(n.code==='brokenLink') return t('restoreBroken');
    return t('restoreMissing').replace('{what}',catName(n.slot));
  }
  // Összegzés: mit tartalmaz a becsült végösszeg, és mit kell a boltban pontosítani (B04).
  function renderCostSummary(cost){
    const T=cost.totals, el=id=>document.getElementById(id);
    el('furnTotal').textContent=fmt(T.products)+' Ft';
    el('paintTotal').textContent=T.paint?'≈ '+fmt(T.paint)+' Ft':'—';
    el('accRow').hidden=!cost.accessories.length;
    el('accTotal').textContent=T.accessories?'≈ '+fmt(T.accessories)+' Ft':t('shipUnknown');
    el('shipRows').innerHTML=cost.stores.filter(s=>s.subtotal||cost.lines.some(l=>l.store===s.store&&l.units)).map(s=>
      `<div class="brk ship-row"><span>${STORE_LABEL[s.store]} · ${cost.mode==='pickup'?t('modePickup'):t('modeDelivery')}</span><span class="${s.shipping.known?'':'is-unknown'}">${shipText(s.shipping)}</span></div>`).join('');
    document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===cost.mode));
    el('fulfillSeg').dataset.mode=cost.mode;
    el('zoneRow').hidden=cost.mode!=='delivery'||!cost.stores.some(s=>s.store==='ikea');
    el('zoneSel').value=state.zone||'';
    el('grandNote').textContent=T.hasUnknown?t('grandPlusUnknown'):'';
    const u=cost.unknown, items=[];
    u.prices.forEach(p=>items.push(t('openPrice').replace('{name}',escapeHtml(p.name))));
    u.accessories.forEach(a=>items.push(`${L10N(a.label)}${a.note?` (${a.note})`:''} × ${a.need} — ${escapeHtml(a.forName)}`));
    u.shipping.forEach(s=>items.push(`${STORE_LABEL[s.store]}: ${t('openShipping')} (${shipText(s)})`));
    cost.extras.forEach(x=>items.push(t('openExtra').replace('{name}',escapeHtml(x.name)).replace('{n}',x.extra)));
    if(T.paint) items.push(t('openPaint'));
    el('costOpen').hidden=!items.length;
    el('costOpenList').innerHTML=items.map(x=>`<li>${x}</li>`).join('');
    // Mentett / megosztott terv: a mentéskori árpillanatképhez képest látszik a változás (B05)
    el('restoreNote').hidden=!restoreNotes.length;
    if(restoreNotes.length) el('restoreNote').innerHTML=`<b>${t('restoreTitle')}</b><ul>${restoreNotes.map(n=>`<li>${restoreText(n)}</li>`).join('')}</ul>`;
    // Csak valódi egységár-változást jelzünk; a teljes összeget csak azonos teljesítési mód és zóna mellett vetjük össze
    // (különben a különbség a mód váltásából jönne, nem az árból).
    const d=state.compareSnap?DRPricing.diff(state.compareSnap,cost):null;
    el('priceChange').hidden=!d||!d.changed.length;
    if(d&&d.changed.length){
      const sameBasis=state.compareSnap.mode===cost.mode&&(state.compareSnap.zone||null)===(cost.zone||null);
      const pd=d.changed.reduce((a,c)=>a+(c.to-c.from)*c.units,0), sign=n=>(n>0?'+':'')+fmt(n);
      el('priceChange').innerHTML=t('priceChangeItems').replace('{delta}',sign(pd))
        +`<ul>${d.changed.map(c=>`<li>${escapeHtml(c.name)}: ${fmt(c.from)} → ${fmt(c.to)} Ft</li>`).join('')}</ul>`
        +(sameBasis?`<div>${t('priceChange').replace('{from}',fmt(d.from)).replace('{to}',fmt(d.to)).replace('{delta}',sign(d.delta))}</div>`:'');
    }
  }
  // ---- ÁR-FRISSESSÉG (A04) ----
  // Minden termék saját ellenőrzési idővel rendelkezik (prices.json v2 → items[url].checkedAt).
  // Egy napi import nem teszi „maivá” a kimaradt terméket: az ő ára a saját utolsó sikeres idejét mutatja.
  const FRESH_HOURS=48; // kezdeti frissességi határ; partnerenként pontosítandó
  let priceDataLoaded=false;
  function priceState(it){
    const c=it.check;
    if(!priceDataLoaded) return {kind:'loading'};
    if(c&&c.status==='gone') return {kind:'gone',c};
    if(!c||!c.checkedAt) return {kind:'unverified',c,blocked:!!(c&&c.status==='blocked')};
    // T05: ha a mentett akciós ár érvényessége lejárt (pl. kimaradt a napi frissítés), az ár nem tekinthető frissnek
    if(c.listPrice&&c.saleUntil&&c.saleUntil<todayYMD()) return {kind:'stale',c,saleExpired:true};
    const age=(Date.now()-Date.parse(c.checkedAt))/36e5;
    return {kind:age>FRESH_HOURS?'stale':'fresh',c,failedSince:c.status!=='ok'};
  }
  function todayYMD(){ const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
  const isUncertain=it=>['stale','unverified','gone'].includes(priceState(it).kind);
  const fmtWhen=iso=>new Date(iso).toLocaleString(state.lang==='hu'?'hu-HU':'en-GB',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
  const fmtDay=ymd=>new Date(ymd+'T12:00:00Z').toLocaleDateString(state.lang==='hu'?'hu-HU':'en-GB',{month:'short',day:'numeric'}).replace(/\.$/,'');
  // A05: megszűnt termék jelzése ellenőrzött csereajánlattal, és a korábbi csere története.
  function recordReplacement(id,fromO,toO,reason){
    const pick=o=>({vid:o.vid,key:o.key,name:o.name,store:o.store,price:o.price,url:o.url});
    state.replaced[keyOf(id)]={from:pick(fromO),to:pick(toO),reason,at:new Date().toISOString()};
  }
  function replaceNoteHtml(it){
    let h='';
    if(isGone(it)){
      const slot=getSlots().find(s=>s.id===it.id), to=suggestReplacement(slot,it.selFull,allowedIdxs(slot)), o=to>=0?slot.options[to]:null;
      h+=`<div class="gone-note" role="alert"><b>${t('goneTitle')}</b> ${t('goneText')}`+
        (o?`<span class="gone-suggest">${t('goneSuggest')} <b>${escapeHtml(o.name)}</b> · ${fmt(o.price)} Ft</span><button type="button" class="replace-btn" data-id="${it.id}" data-to="${to}">${t('goneReplace')}</button>`:'')+`</div>`;
    }
    const rec=state.replaced[keyOf(it.id)];
    if(rec&&rec.to&&(rec.to.vid?rec.to.vid===it.vid:rec.to.key===it.key)) h+=`<div class="replace-history">${t('replacedNote').replace('{from}',escapeHtml(rec.from.name)).replace('{when}',fmtDay(rec.at.slice(0,10)))}</div>`;
    return h;
  }
  // ---- R05: miért ez a termék? — eredet, a vizsgált kör, mi változott a keret miatt, mi bizonytalan ----
  function whyHtml(it){
    const r=it.reco||{}, p=it.picked, parts=[], room=ROOM_LOWER[state.room][li()], style=STYLE_LABEL[state.style][li()].toLowerCase();
    const nameOf=vid=>{ const o=vid&&CAT.variant(vid); return o?escapeHtml(o.name):'—'; };
    let head;
    if(p&&p.how!=='user'){
      head=t('whyHow_'+p.how)+(p.from?` ${t('whyBefore').replace('{name}',nameOf(p.from))}`:'');
      head+=` <button type="button" class="linkbtn why-undo" data-undo-pick="${it.id}">${t('undo')}</button>`;
    } else if(p&&p.how==='user') head=t('whyUser');
    else if(it.selFull!==it.recoIdx) head=t('whySaved');
    else if(r.code==='primary') head=t('whyPrimary').replace('{style}',style).replace('{room}',room);
    else {
      const b=(r.primaryBlocked||[])[0], what=r.primaryName?escapeHtml(r.primaryName):'';
      head=t('whyAlt').replace('{name}',what)+' '+(b==='store'?t('whyBlk_store').replace('{store}',STORE_LABEL[r.primaryStore]||r.primaryStore):b?t('whyBlk_'+b):'')+' '+t('whyAltRule');
    }
    parts.push(head);
    const exN=Object.values(r.excluded||{}).reduce((a,n)=>a+n,0);
    parts.push(t('whyExamined').replace('{n}',r.examined||it.optCount)+(exN?' '+t('whyExcluded').replace('{list}',Object.entries(r.excluded).map(([k,n])=>`${n} ${t('ex_'+k)}`).join(', ')):''));
    const u=RECO.uncertainties(it,priceState(it).kind);
    if(u.length) parts.push(`<span class="why-unsure">${t('whyUnsure')} ${u.map(x=>t('u_'+x)).join(', ')}.</span>`);
    return `<details class="why"><summary>${t('whyTitle')}</summary><ul>${parts.map(x=>`<li>${x}</li>`).join('')}</ul></details>`;
  }
  function priceNoteHtml(it){
    const s=priceState(it),c=s.c||{};
    const sale=c.listPrice&&c.saleUntil&&s.kind==='fresh'?` · <span class="price-sale">${t('pcSale').replace('{price}',fmt(c.listPrice)).replace('{until}',fmtDay(c.saleUntil))}</span>`:'';
    const store=c.availability==='InStoreOnly'?` · ${t('pcStoreOnly')}`:'';
    if(s.kind==='fresh') return `<div class="price-check is-fresh">${t('pcChecked')} ${fmtWhen(c.checkedAt)}${sale}${store}</div>`;
    if(s.kind==='stale') return `<div class="price-check is-stale" role="note">${s.saleExpired?t('pcSaleExpired').replace('{until}',fmtDay(c.saleUntil)):t('pcStale')} ${fmtWhen(c.checkedAt)}</div>`;
    if(s.kind==='unverified') return `<div class="price-check is-unverified" role="note">${s.blocked?t('pcBlocked'):t('pcUnverified')}</div>`;
    return '';
  }
  function finishFor(it){
    if(it && HEX6.test(state.itemColors[it.id]||'')) return state.itemColors[it.id];   // S06: csak #rrggbb kerülhet stílusba/attribútumba
    const f=formaOf(it); return f&&HEX6.test(f.test||f.fem||'')?(f.test||f.fem):'#9a9993';
  }
  // a termék formája és színei (forma.js) — a 3D, a fotós nézet, az alaprajz és a rajzok közös forrása
  const formaCache=new Map();
  function formaOf(it){ if(!it||!window.DRForma) return null; const k=(it.vid||'')+'|'+(it.category||it.id)+'|'+it.name; if(!formaCache.has(k)) formaCache.set(k,window.DRForma.of({category:it.category||it.id,name:it.name,store:it.store,w:it.w,d:it.d,h:heightOf(it),variant:it.variant})); return formaCache.get(k); }
  function finishForKind(kind,items){ const it=(items||[]).find(x=>x.id===kind); return it?finishFor(it):(kind==='rug'?'#c6b28f':'#9a9993'); }
  // U04–U05: a mérethiba nem üríti ki a tervet — az utolsó érvényes érték marad, a mező mellett üzenet áll.
  const DIM_LIMIT={len:[1,30],wid:[1,30],hei:[2,6]}, lastDims={len:4,wid:5,hei:2.7};
  function dimRead(id){ const raw=String(document.getElementById(id).value).replace(',','.').trim(), v=parseFloat(raw), [a,b]=DIM_LIMIT[id];
    return {v,ok:raw!==''&&Number.isFinite(v)&&v>=a&&v<=b,empty:raw===''}; }
  function dimVal(id){ const r=dimRead(id); if(r.ok) lastDims[id]=r.v; return lastDims[id]; }
  const len=()=>dimVal('len');
  const wid=()=>dimVal('wid');
  const hei=()=>dimVal('hei');
  function sizeCheck(){
    const msgs=[], box=document.getElementById('sizeMsg'); let warn=false;
    ['len','wid','hei'].forEach(id=>{ const r=dimRead(id), el=document.getElementById(id), [a,b]=DIM_LIMIT[id];
      el.setAttribute('aria-invalid',String(!r.ok));
      if(!r.ok) msgs.push(t(r.empty?'sizeEmpty':'sizeRange').replace('{f}',t(id).replace(/\s*\(m\)/,'')).replace('{a}',String(a).replace('.',',')).replace('{b}',b).replace('{last}',String(lastDims[id]).replace('.',','))); });
    const L=len(),W=wid();
    if(!msgs.length&&(L*W<4||Math.min(L,W)<1.6)){ warn=true; msgs.push(t('sizeSmall').replace('{a}',(L*W).toLocaleString(state.lang==='hu'?'hu-HU':'en-GB',{maximumFractionDigits:1}))); }
    box.hidden=!msgs.length; box.textContent=msgs.join(' '); box.classList.toggle('is-warn',warn);
  }

  // A festék fül: valódi OBI-festékcsaládok, gyártói kiadósság, a legolcsóbb doboz-kombináció (festek.js).
  let PAINTS=null;
  fetch('data/festekek.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null).then(d=>{ if(d&&Array.isArray(d.lines)&&d.lines.length){ PAINTS=d; render(); } }).catch(()=>{});
  const paintLine=()=>PAINTS&&(PAINTS.lines.find(l=>l.id===state.paint.line)||PAINTS.lines[0]);
  const canStr=p=>p.cans.map(c=>`${c.count} × ${String(c.liters).replace('.',state.lang==='hu'?',':'.')} l`).join(' + ');
  const litStr=x=>x.toLocaleString(state.lang==='hu'?'hu-HU':'en-GB',{maximumFractionDigits:1})+' l';
  function buildPaintLines(){
    const el=document.getElementById('paintLines'); if(!el) return;
    if(!PAINTS){ el.innerHTML=''; return; }
    const cur=paintLine(), L=len(),W=wid(),H=hei();
    el.innerHTML=PAINTS.lines.map(l=>{ const pa=paintArea(L,W,H), p=window.DRFestek.plan({L,W,H,line:l,primer:PAINTS.primer,ceiling:state.paint.ceiling,usePrimer:state.paint.primer,net:pa.net,extra:pa.extra}); const sel=l.id===cur.id;
      return `<button type="button" class="pline${sel?' sel':''}" data-l="${l.id}" aria-pressed="${sel}"><span class="pl-tier">${l.tier[state.lang]||l.tier.hu}</span><b>${escapeHtml(l.name.split(',')[0])}</b><span class="pl-note">${escapeHtml(l.note[state.lang]||l.note.hu)}</span><span class="pl-meta">${l.coverage.value} m²/l · ${l.coverage.status==='verified'?t('paintVerified'):t('paintEstimated')}</span>${p?`<span class="pl-price">${fmt(p.cost)} Ft</span>`:''}</button>`; }).join('')
      +`<div class="paint-opts"><label><input type="checkbox" id="paintCeil" ${state.paint.ceiling?'checked':''}> ${t('paintCeil')}</label><label><input type="checkbox" id="paintPrimer" ${state.paint.primer?'checked':''}> ${t('paintPrimer')}</label></div>`;
    el.querySelectorAll('.pline').forEach(b=>b.addEventListener('click',()=>{ state.paint.line=b.dataset.l; markStep('paint'); render(); }));
    el.querySelector('#paintCeil').addEventListener('change',e=>{ state.paint.ceiling=e.target.checked; markStep('paint'); render(); });
    el.querySelector('#paintPrimer').addEventListener('change',e=>{ state.paint.primer=e.target.checked; markStep('paint'); render(); });
  }
  // Méretek: pontos (falanként, nyílásokkal) vagy becslés (ablak- / ajtószámból). festek.js számol, itt csak a felület.
  const PM_KINDS=['ablak','ajto','beepitett','kiugras'], PM_DEF={ablak:[120,140,20],ajto:[90,210,0],beepitett:[100,150,0],kiugras:[40,0,30]};
  const pmNum=x=>x.toLocaleString(state.lang==='hu'?'hu-HU':'en-GB',{minimumFractionDigits:2,maximumFractionDigits:2});
  const pmInit=(L,W,H)=>[L,W,L,W].map(x=>({len:Math.round(x*100),h:Math.round(H*100),ops:[]}));
  // a kiemelő fal a ház festéklistájában külön tételként (a saját színével)
  const withAccent=r=>r.accentNet>0&&r.accent?[r,{...r,color:r.accent,net:r.accentNet,ceiling:false,usePrimer:false}]:[r];
  function paintArea(L,W,H,p){ p=p||state.paint; const F=window.DRFestek, est=!(p.exact&&Array.isArray(p.walls)&&p.walls.length);
    const all=est?F.estimateWalls({L,W,H,win:p.win??1,door:p.door??1}):F.exactWalls(p.walls).net;
    const lens=est?[L,W,L,W]:p.walls.map(w=>+w.len||0), nets=est?lens.map(x=>all*x/((2*(L+W))||1)):F.exactWalls(p.walls).walls.map(w=>w.net);
    const wm=Array.isArray(p.wm)?p.wm:[], mode=i=>wm[i]||'main', acc=p.accent&&COLORS.some(c=>c.id===p.accent)?p.accent:null;
    let net=0,accentNet=0; nets.forEach((n,i)=>{ const m=mode(i); if(m==='off') return; if(m==='accent'&&acc) accentNet+=n; else net+=n; });
    return {net,accentNet,accent:acc,nets,extra:F.extraFor(p.surface||'sima',est),estimate:est}; }
  function buildPaintMeasure(){
    const el=document.getElementById('paintMeasure'); if(!el) return;
    if(!window.DRFestek||state.color==='none'){ el.innerHTML=''; return; }
    const F=window.DRFestek, p=state.paint, L=len(),W=wid(),H=hei(), est=!(p.exact&&Array.isArray(p.walls)&&p.walls.length);
    const act=document.activeElement, key=act&&el.contains(act)?act.dataset.key:null;
    const surf=['sima','uj','durva'].map(s=>{ const on=(p.surface||'sima')===s; return `<button type="button" class="pm-surf${on?' sel':''}" data-surf="${s}" aria-pressed="${on}"><b>${t('pmS_'+s)}</b><span>${t('pmSH_'+s)}</span></button>`; }).join('');
    let body='';
    if(est){
      const cnt=(k,lab)=>`<span class="pm-count"><span>${lab}: <b>${p[k]??1}</b></span><button type="button" class="minibtn" data-cnt="${k}" data-d="-1" aria-label="${lab} −">−</button><button type="button" class="minibtn" data-cnt="${k}" data-d="1" aria-label="${lab} +">+</button></span>`;
      const net=F.estimateWalls({L,W,H,win:p.win??1,door:p.door??1});
      body=`<p class="pm-note is-est">${t('pmEstNote')}</p><div class="pm-counts">${cnt('win',t('pmWin'))}${cnt('door',t('pmDoor'))}</div>
        <p class="pm-calc"><b>${t('pmCalc')}:</b> 2 × (${pmNum(L)} + ${pmNum(W)}) × ${pmNum(H)} = ${pmNum(2*(L+W)*H)} m² − ${p.win??1} × 1,68 m² − ${p.door??1} × 1,89 m² → ${pmNum(net)} m²</p>`;
    } else {
      const r=F.exactWalls(p.walls);
      body=`<p class="pm-note">${t('pmExactNote')}</p>`+p.walls.map((w,i)=>{ const rw=r.walls[i];
        const parts=[`${pmNum(w.len/100)} × ${pmNum(w.h/100)} = ${pmNum(rw.gross)} m²`].concat(rw.ops.map(o=>{ const nm=t('pmK_'+o.k).toLowerCase();
          if(o.k==='kiugras') return `+ ${nm} 2×${pmNum(o.d/100)}×${pmNum(o.h/100)} = ${pmNum(o.add)} m²`;
          return `− ${nm} ${pmNum(o.w/100)}×${pmNum(o.h/100)} = ${pmNum(o.sub)} m²`+(o.add?` + ${state.lang==='hu'?'káva':'reveal'} (2×${pmNum(o.h/100)}+${pmNum(o.w/100)})×${pmNum(o.d/100)} = ${pmNum(o.add)} m²`:''); }));
        const ops=rw.ops.map((o,j)=>{ const lab=t('pmK_'+o.k), dl=o.k==='kiugras'?t('pmPillar'):(o.k==='beepitett'?'':t('pmKava'));
          const f=(fk,label,vis=true)=>`<label class="pm-f"${vis?'':' style="visibility:hidden"'}>${label}<input type="number" inputmode="decimal" min="0" step="1" value="${o[fk]}" data-w="${i}" data-o="${j}" data-f="${fk}" data-key="o${i}-${j}-${fk}"></label>`;
          return `<div class="pm-op"><div class="pm-op-name"><b>${lab}</b><span class="${o.add>o.sub?'pm-plus':'pm-minus'}">${o.sub?'− '+pmNum(o.sub)+' m²':''}${o.sub&&o.add?' · ':''}${o.add?'+ '+pmNum(o.add)+' m²':''}</span></div>${f('w',t('pmOpW'),o.k!=='kiugras')}${f('h',t('pmOpH'))}${f('d',dl||'—',!!dl)}<button type="button" class="pm-del" data-del="${i}-${j}" aria-label="${escapeHtml(t('pmRemove').replace('{x}',lab))}">✕</button></div>`; }).join('');
        return `<fieldset class="pm-wall"><legend>${t('pmWall').replace('{n}',i+1)}</legend><span class="pm-net">${pmNum(rw.net)} m²</span>
          <div class="pm-dims"><label class="pm-f">${t('pmLen')}<input type="number" inputmode="decimal" min="1" step="1" value="${w.len}" data-w="${i}" data-f="len" data-key="w${i}-len"></label><label class="pm-f">${t('pmHei')}<input type="number" inputmode="decimal" min="1" step="1" value="${w.h}" data-w="${i}" data-f="h" data-key="w${i}-h"></label></div>
          ${ops}<div class="pm-adds">${PM_KINDS.map(k=>`<button type="button" class="minibtn" data-add="${i}" data-k="${k}">+ ${t('pmK_'+k)}</button>`).join('')}</div>
          <p class="pm-calc"><b>${t('pmCalc')}:</b> ${parts.join('  ')}  →  ${pmNum(rw.net)} m²</p></fieldset>`; }).join('')+`<button type="button" class="minibtn" id="pmReset">${t('pmReset')}</button>`;
    }
    el.innerHTML=`<div class="pm-head"><h4>${t('pmH')}</h4><span class="pm-badge${est?' is-est':''}">${est?t('pmBadgeEst'):t('pmBadgeExact')}</span></div>
      <label class="pm-toggle${est?' on':''}"><input type="checkbox" id="pmEst" ${est?'checked':''}><span><b>${t('pmEstToggle')}</b><small>${t('pmEstHint')}</small></span></label>
      ${body}<div class="pm-surfs" role="group" aria-label="${t('pmSurface')}"><span class="pm-sl">${t('pmSurface')}</span>${surf}</div>
      <details class="pm-how"><summary>${t('pmHow')}</summary><ol>${t('pmSteps')}</ol><p>${t('pmHonest')}</p></details>`;
    const go=()=>{ markStep('paint'); render(); };
    el.querySelector('#pmEst').addEventListener('change',e=>{ const on=!e.target.checked; state.paint.exact=on; if(on&&!(Array.isArray(state.paint.walls)&&state.paint.walls.length)) state.paint.walls=pmInit(L,W,H); go(); });
    el.querySelectorAll('[data-surf]').forEach(b=>b.addEventListener('click',()=>{ state.paint.surface=b.dataset.surf; if(b.dataset.surf==='uj') state.paint.primer=true; go(); }));
    el.querySelectorAll('[data-cnt]').forEach(b=>b.addEventListener('click',()=>{ const k=b.dataset.cnt; state.paint[k]=Math.max(0,Math.min(20,(state.paint[k]??1)+(+b.dataset.d))); go(); }));
    el.querySelectorAll('input[data-w]').forEach(inp=>inp.addEventListener('change',()=>{ const v=parseFloat(String(inp.value).replace(',','.')); if(!Number.isFinite(v)||v<0){ inp.setAttribute('aria-invalid','true'); return; }
      const w=state.paint.walls[+inp.dataset.w]; if(inp.dataset.o!=null) w.ops[+inp.dataset.o][inp.dataset.f]=Math.min(v,3000); else w[inp.dataset.f]=Math.min(Math.max(v,1),3000); setTimeout(go,0); }));
    el.querySelectorAll('[data-add]').forEach(b=>b.addEventListener('click',()=>{ const w=state.paint.walls[+b.dataset.add], k=b.dataset.k, d=PM_DEF[k]; w.ops.push({k,w:d[0],h:k==='kiugras'?w.h:d[1],d:d[2]}); go(); }));
    el.querySelectorAll('[data-del]').forEach(b=>b.addEventListener('click',()=>{ const [i,j]=b.dataset.del.split('-').map(Number); state.paint.walls[i].ops.splice(j,1); go(); }));
    const rs=el.querySelector('#pmReset'); if(rs) rs.addEventListener('click',()=>{ state.paint.walls=pmInit(L,W,H); go(); });
    if(key){ const f=el.querySelector(`[data-key="${key}"]`); if(f) f.focus(); }
  }
  function computePaint(L,W,H){
    if(state.color==='none'||L<=0||W<=0||H<=0) return {cost:0,html:`<div class="row"><span>${t('paintLabelNone')}</span><b>${t('paintNone')}</b></div>`};
    if(!PAINTS){ // tartalék, amíg a festékadat betölt (vagy ha nem érhető el)
      const net=Math.max(2*(L+W)*H-OPENINGS,0), liters=net*COATS/PAINT.coverage, cans=Math.max(1,Math.ceil(liters/PAINT.can)), cost=cans*PAINT.price;
      return {cost,html:`<div class="row"><span>${t('paintNet')}</span><b>${net.toFixed(1)} m²</b></div><div class="row"><span>${t('paintCost')}</span><b>${fmt(cost)} Ft</b></div>`};
    }
    const line=paintLine(), pa=paintArea(L,W,H), p=window.DRFestek.plan({L,W,H,line,primer:PAINTS.primer,ceiling:state.paint.ceiling,usePrimer:state.paint.primer,net:pa.net,extra:pa.extra});
    if(pa.accentNet>0&&p.primer){ const pp=window.DRFestek.plan({L,W,H,line,primer:PAINTS.primer,ceiling:state.paint.ceiling,usePrimer:true,net:pa.net+pa.accentNet,extra:pa.extra}); if(pp&&pp.primer){ p.cost+=pp.primer.cost-p.primer.cost; p.primer=pp.primer; } } // az alapozó a kiemelő falra is kell
    const colorName=(()=>{ const c=COLORS.find(x=>x.id===state.color); return c?(state.lang==='hu'?c.name:(COLOR_EN[c.id]||c.name)):''; })();
    const obi=x=>x.cans.map(c=>`<a href="${escapeHtml(safeUrl(c.url))}" target="_blank" rel="noopener">${String(c.liters).replace('.',',')} l · ${fmt(c.price)} Ft</a>`).join(' ');
    const row=(label,part,sub)=>`<div class="prow"><div><b>${label}</b><span>${sub}</span><span class="plinks">${obi(part)}</span></div><div class="pr"><b>${canStr(part)}</b><span>${fmt(part.cost)} Ft</span></div></div>`;
    let html=`<div class="row"><span>${t('paintNet')} <span class="pm-badge${pa.estimate?' is-est':''}">${pa.estimate?t('pmBadgeEst'):t('pmBadgeExact')}</span></span><b>${(p.walls+(pa.accentNet||0)).toFixed(1)} m²${p.ceil?` + ${p.ceil.toFixed(1)} m² ${t('paintCeilShort')}`:''}</b></div>`;
    html+=row(`${t('paintWalls')} — ${escapeHtml(colorName)}`,p.wall,`${litStr(p.wall.need)} ${t('paintNeed')} (${p.coats} ${t('paintCoats')}, ${p.coverage} m²/l)`);
    if(p.ceiling) html+=row(t('paintCeilRow'),p.ceiling,`${litStr(p.ceiling.need)} ${t('paintNeed')}`);
    if(p.primer) html+=row(t('paintPrimerRow'),p.primer,`${litStr(p.primer.need)} ${t('paintNeed')} — ${escapeHtml(PAINTS.primer.name)}`);
    let pcost=p.cost;
    if(pa.accentNet>0){ const pA=window.DRFestek.plan({L,W,H,line,primer:PAINTS.primer,ceiling:false,usePrimer:false,net:pa.accentNet,extra:pa.extra}); if(pA){ const an=(()=>{ const c=COLORS.find(x=>x.id===pa.accent); return c?(state.lang==='hu'?c.name:(COLOR_EN[c.id]||c.name)):''; })();
      html+=row(`${t('fsAccentRow')} — ${escapeHtml(an)}`,pA.wall,`${litStr(pA.wall.need)} ${t('paintNeed')} (${pA.walls.toFixed(1)} m²)`); pcost+=pA.wall.cost; } }
    html+=`<div class="row ptotal"><span>${t('paintCost')}</span><b>${fmt(pcost)} Ft</b></div>`;
    html+=`<p class="pnote pm-formula">${t('pmFormula').replace('{a}',pmNum(p.walls)).replace('{c}',p.coats).replace('{v}',p.coverage).replace('{k}',pmNum(1+p.extra)).replace('{l}',litStr(p.wall.need))}</p>`;
    html+=`<p class="pnote">${line.coverage.status==='verified'?t('paintSrcVerified').replace('{v}',line.coverage.note):t('paintSrcEst')} ${t('paintTint')} ${t('paintObi').replace('{d}',PAINTS.checked||'')}</p>`;
    return {cost:pcost,html,plan:p,line};
  }
  function computeCosts(){
    const L=len(),W=wid(),H=hei(),RL=Math.max(L,W)*100,RS=Math.min(L,W)*100;
    const resolved=placements3D(L,W,drawnList());
    const placed=new Set(resolved.map(b=>b.productId));
    state.layoutQty={};
    resolved.forEach(b=>state.layoutQty[b.productId]=(state.layoutQty[b.productId]||0)+1);
    state.layoutOmit=new Set(drawnList().filter(it=>placed.has(it.id)===false).map(it=>it.id));
    const c=currentCost(); return {furnTotal:c.totals.products,paintTotal:c.totals.paint,grand:c.totals.known};
  }
  // ---- KERETHEZ IGAZÍTÁS (5. szakasz, R02) ----
  // Kötelező (a szoba fő funkciója, katalógusadat) / opcionális / zárolt tételek. Sorrend: olcsóbb megfelelő változat →
  // darabszám → opcionális tétel elhagyása. Kötelező és zárolt tétel nem esik ki; ha nincs megoldás, kiírjuk.
  // Minden változtatás naplózva és egyenként visszavonható (R05).
  const minQtyOf=id=>{ const c=CAT.categories[id]||{}; return c.minQty??c.planQty??1; };
  function withPlan(plan,fn){
    // Egy feltételezett összeállítás kiértékelése a valódi költség- és elrendezésszámítással, utána minden visszaáll.
    const keep={sel:{...state.sel},off:new Set(state.off),quantity:{...state.quantity},layoutQty:{...state.layoutQty},layoutOmit:new Set(state.layoutOmit)};
    try{
      getSlots().forEach(slot=>{ const i=plan.sel[slot.id]; if(i!=null&&slot.options[i]) state.sel[keyOf(slot.id)]=slot.options[i].vid; });
      state.off=new Set(plan.off);
      Object.entries(plan.qty).forEach(([id,n])=>{ if(n!==qtyFor(id)) state.quantity[id]=n; });
      return fn();
    } finally { Object.assign(state,keep); }
  }
  function evaluatePlan(plan){
    return withPlan(plan,()=>{ const c=computeCosts(), placed={};
      curItems().forEach(it=>{ if(!fits(it)||state.off.has(it.id)) return; placed[it.id]=it.plan?(state.layoutQty[it.id]||0):qtyFor(it.id); });
      return {total:c.grand,placed}; });
  }
  // A keret oda-vissza működik: minden igazítás előtt visszaáll, amit egy korábbi igazítás változtatott (state.auto),
  // és onnan számol újra. Amihez a felhasználó közben hozzányúlt vagy zárolt, az marad.
  const emptyAuto=()=>({sel:{},off:[],qty:{}});
  function revertAuto(){
    const a=state.auto; let n=0;
    Object.entries(a.sel).forEach(([k,x])=>{ if(state.sel[k]!==x.to||state.locked.has(k)) return; if(x.from) state.sel[k]=x.from; else delete state.sel[k]; if(x.how) state.picked[k]={how:x.how,from:null,at:new Date().toISOString()}; else delete state.picked[k]; n++; });
    a.off.forEach(id=>{ if(state.off.delete(id)) n++; });
    Object.entries(a.qty).forEach(([id,x])=>{ if(state.quantity[id]!==x.to) return; if(x.from!=null) state.quantity[id]=x.from; else delete state.quantity[id]; n++; });
    state.auto=emptyAuto(); return n;
  }
  const premiumIdx=(it,slot)=>{ const vid=slot.primaryVid, i=it.options.findIndex(o=>o.vid===vid), o=it.options[i];
    return i>=0&&it.allowed.includes(i)&&!isGone(o)&&isVerified(o)&&itemFit(o,it.id).fits&&RECO.sameUse(o,it.options[it.selFull])?i:-1; };
  const premiumSlots=()=>new Map(getSlotsFor(state.room,'luxus').map(s=>[s.id,s]));
  // A keresés maga: nem ír a tervbe (revertAuto után hívandó)
  function planFor(budget,premium){
    const items=curItems(), lux=premiumSlots();
    const slots=items.map(it=>({id:it.id,role:it.role,locked:it.locked,on:fits(it)&&!state.off.has(it.id),sel:it.selFull,options:it.options,
      picked:!!(it.picked&&['user','search','store'].includes(it.picked.how)),
      // csere csak megfelelő (R01), ellenőrzött árú, a szobába beférő és ugyanarra való termékre
      candidates:it.allowed.filter(i=>{ const o=it.options[i]; return !isGone(o)&&isVerified(o)&&itemFit(o,it.id).fits&&RECO.sameUse(o,it.options[it.selFull]); }),
      qty:qtyFor(it.id),minQty:minQtyOf(it.id),qtyLocked:state.quantity[it.id]!=null}));
    const r=RECO.fitBudget({slots,budget,evaluate:evaluatePlan});
    let changes=r.changes, total=r.total;
    if(r.ok&&premium){
      const upgrades=Object.fromEntries(items.map(it=>[it.id,lux.has(it.id)?premiumIdx(it,lux.get(it.id)):-1]));
      const up=RECO.upgradeWithin({slots,plan:r.plan,budget,evaluate:evaluatePlan,upgrades}); total=up.total;
      slots.forEach(s=>{ const to=up.plan.sel[s.id]; if(to===r.plan.sel[s.id]) return;
        changes=changes.filter(c=>!(c.type==='swap'&&c.slot===s.id)); if(to!==s.sel) changes.push({type:'swap',slot:s.id,role:s.role,from:s.sel,to,fromName:s.options[s.sel].name,toName:s.options[to].name}); });
    }
    return {r,slots,total,changes:changes.map(c=>({...c,slotName:catName(c.slot)}))};
  }
  function autoFit(o){
    const before={sel:{...state.sel},off:[...state.off],quantity:{...state.quantity},picked:{...state.picked},auto:JSON.parse(JSON.stringify(state.auto))};
    const restored=revertAuto(), {r,slots,total,changes}=planFor(state.budget,!!(o&&o.premium===true));
    // Ha a fő funkció megtartásával nincs megoldás, magától nem változtat semmit: kimondja, és felajánlja a legolcsóbbat.
    if(r.ok) applyChanges(changes,slots,'budget');
    state.budgetLog={kind:'budget',at:new Date().toISOString(),before,restored,ok:r.ok,applied:r.ok,over:r.over,total,startTotal:r.startTotal,budget:state.budget,blockers:r.blockers,changes,slots};
    render();
  }
  // ---- V2: MENNYIBŐL LAKHATÓ? — ugyanaz a szoba három keretből, a terv megváltoztatása nélkül ----
  // Mindhárom szint ugyanazzal a számítással készül, mint a „keret” gombjai: amit itt látsz, azt kapod, ha kiválasztod.
  // a képre kerülő három tétel: ami a szobában a legfeltűnőbb, nem ami a legdrágább
  const SHOTS=['sofa','bed','kbed','dtable','desk','wardrobe','vanity','shoecab','chair','coffee','dchair','nightstand','ochair','shelf','rug','tv'];
  let tierCache={key:null,val:null};
  const tierKey=()=>JSON.stringify([state.lang,state.room,state.style,len(),wid(),hei(),state.sel,[...state.off].sort(),state.quantity,[...state.locked].sort(),[...(state.stores||[])].sort(),state.palette,state.customPal,state.paint,state.color,state.door,state.tvPlacement,state.pos,state.rot,state.itemColors,state.fulfillment,state.zone,state.auto,PRICE_DATE]);
  function sceneNow(){ const lay=runLayout(len(),wid(),drawnList()); return {room:lay.room,items:placements3D(len(),wid(),drawnList()),tv:tvScreen(lay.placed),extras:curItems().filter(it=>!it.plan&&fits(it)&&!state.off.has(it.id)).map(it=>it.id),total:lastCost?fmt(lastCost.totals.known||0)+' Ft':''}; }
  function tierPlans(){
    const key=tierKey(); if(tierCache.key===key) return tierCache.val;
    const keep={sel:state.sel,off:state.off,quantity:state.quantity,picked:state.picked,auto:state.auto,layoutQty:state.layoutQty,layoutOmit:state.layoutOmit};
    const fresh=()=>Object.assign(state,{sel:{...keep.sel},off:new Set(keep.off),quantity:{...keep.quantity},picked:{...keep.picked},auto:JSON.parse(JSON.stringify(keep.auto))});
    const out=[];
    try{
      const budgets=budTiers();
      Object.keys(budgets).forEach(id=>{ fresh(); revertAuto();
        const {r,slots,changes}=planFor(budgets[id],id==='premium');
        if(!r.ok){ out.push({id,budget:budgets[id],ok:false,over:r.over}); return; }
        applyChanges(changes,slots,'budget'); computeCosts();
        const cost=currentCost(), items=curItems(), lines=cost.lines.filter(l=>l.units), left=items.filter(it=>it.plan&&(state.off.has(it.id)||!fits(it))&&!keep.off.has(it.id)).map(it=>catName(it.id));
        out.push({id,budget:budgets[id],ok:true,total:cost.totals.known||0,unknown:!!cost.totals.hasUnknown,count:lines.length,left,
          top:lines.slice().sort((a,b)=>(b.total||0)-(a.total||0)).slice(0,3).map(l=>{ const it=items.find(x=>x.id===l.id)||{}; return {cat:catName(l.id),name:it.name||'',store:storeShort(l.store),total:l.total}; }),
          shots:SHOTS.map(id=>lines.find(l=>l.id===id&&l.total!=null)).filter(Boolean).slice(0,3).map(l=>({cat:catName(l.id),store:storeShort(l.store),total:fmt(l.total)+' Ft'})),stores:new Set(lines.map(l=>l.store)).size,
          scene:{...sceneNow(),total:fmt(cost.totals.known||0)+' Ft'}}); });
    } finally { Object.assign(state,keep); }
    tierCache={key,val:out}; return out;
  }
  function pickTier(id,budget){
    state.budget=budget; const n=document.getElementById('budgetNum'), rg=document.getElementById('budgetRange'); if(n) n.value=budget; if(rg) rg.value=budget;
    markStep('budget'); autoFit({premium:id==='premium'});
  }
  let tierTm=null;
  function renderTiers(){
    const box=document.getElementById('lvTiers'); if(!box||curPage()!=='latvany') return;
    clearTimeout(tierTm); tierTm=setTimeout(()=>{
      const ts=tierPlans(), sum=lastCost?lastCost.totals.known||0:0, fid=document.activeElement&&document.activeElement.dataset?document.activeElement.dataset.tier:null;
      box.innerHTML=ts.map(x=>{ const on=x.ok&&Math.round(sum)===Math.round(x.total);
        return '<button type="button" class="lvt'+(on?' sel':'')+'" data-tier="'+x.id+'" data-b="'+x.budget+'" aria-pressed="'+on+'"'+(x.ok?'':' disabled')+'><span class="lvt-n">'+t('bud_'+x.id)+'</span>'
          +(x.ok?'<b class="lvt-t">'+fmt(x.total)+' Ft'+'</b><span class="lvt-c">'+t('lvtCount').replace('{n}',x.count)+' · '+t('tzBarS').replace('{s}',x.stores)+(x.unknown?' · '+t('lvtOpen'):'')+'</span><span class="lvt-l">'+x.top.map(p=>'<span><span>'+escapeHtml(p.cat)+' <small>'+escapeHtml(p.store)+'</small></span><i>'+(p.total!=null?fmt(p.total)+' Ft':'—')+'</i></span>').join('')+'</span>'
            +'<span class="lvt-o">'+(x.left.length?t('lvtLeft').replace('{x}',escapeHtml(x.left.join(', '))):t('lvtAll'))+'</span><span class="lvt-g">'+(on?t('lvtOn'):t('lvtPick'))+'</span>'
            :'<span class="lvt-o">'+t('lvtNo').replace('{x}',fmt(x.over))+'</span>')+'</button>'; }).join('');
      box.querySelectorAll('[data-tier]').forEach(b=>b.addEventListener('click',()=>pickTier(b.dataset.tier,+b.dataset.b)));
      if(fid) box.querySelector('[data-tier="'+fid+'"]')?.focus({preventScroll:true});
    },60);
  }
  // ---- V2: BOLTOK ÁRRAL — melyik boltban mennyi, tételenként és egy boltból összesen ----
  // A láncok többnyire saját bútort árulnak: nem ugyanazt a darabot, hanem ugyanarra való, beférő terméket hasonlítunk.
  const offerPrice=(o,n)=>o.price>0?DRPricing.purchase(n,saleFor(o),state.fulfillment).units*Math.round(o.price):null;
  function storeOffers(){
    return curItems().filter(it=>fits(it)&&!state.off.has(it.id)).map(it=>{
      const ln=lastCost&&lastCost.lines.find(l=>l.id===it.id), n=ln?(ln.placed!=null?ln.placed:ln.requested):qtyFor(it.id); if(!n) return null;
      const best={};
      it.allowed.forEach(i=>{ const o=it.options[i]; if(isGone(o)||!itemFit(o,it.id).fits||!RECO.sameUse(o,it)) return;
        const total=offerPrice(o,n); if(total==null) return;
        const x={idx:i,o,store:o.store,total,ok:isVerified(o)}, b=best[o.store];
        if(!b||(x.ok&&!b.ok)||(x.ok===b.ok&&x.total<b.total)) best[o.store]=x; });
      const all=Object.values(best).sort((a,b)=>a.total-b.total);
      return {it,n,total:ln?ln.total:offerPrice(it,n),all,others:all.filter(x=>x.store!==it.store)};
    }).filter(Boolean);
  }
  // Egy tétel összes cserélhető darabja (megfelelő, ellenőrzött árú, beférő), ár szerint — a ház-felület cserelistája
  function offersFor(id){
    const it=curItems().find(x=>x.id===id); if(!it) return []; const ln=lastCost&&lastCost.lines.find(l=>l.id===id), n=ln?(ln.placed!=null?ln.placed:ln.requested):qtyFor(id);
    return it.allowed.filter(i=>{ const o=it.options[i]; return o.vid!==it.vid&&!isGone(o)&&isVerified(o)&&itemFit(o,id).fits&&RECO.sameUse(o,it); }).map(idx=>({idx,o:it.options[idx],total:offerPrice(it.options[idx],n||1)})).filter(x=>x.total!=null).sort((a,b)=>a.total-b.total);
  }
  let oneUndo=null, stOpen=null;
  const planSig=()=>JSON.stringify([state.room,state.style,state.sel]);
  // Egy bolt (vagy a legolcsóbb összeállítás) átvétele a tervbe; egy gombbal visszavonható.
  function pickStore(rows){
    const before={sel:{...state.sel},picked:{...state.picked},auto:JSON.parse(JSON.stringify(state.auto))};
    rows.forEach(r=>{ if(r.x.o.vid===r.it.vid) return; setSel(r.it.id,r.x.idx,'store'); delete state.auto.sel[keyOf(r.it.id)]; });
    state.budgetLog=null; oneUndo={before,sig:planSig()}; render();
  }
  function renderStores(){
    const box=document.getElementById('lvOffers'); if(!box||curPage()!=='latvany'||!lastCost) return;
    const cost=lastCost, rows=storeOffers(), lines=cost.lines.filter(l=>l.units), ft=x=>fmt(x)+' Ft', esc=escapeHtml;
    const fk=document.activeElement&&document.activeElement.dataset?document.activeElement.dataset.sk:null;
    if(oneUndo&&oneUndo.sig!==planSig()) oneUndo=null;
    document.getElementById('lvBasket').innerHTML=cost.stores.map(s=>({s,n:lines.filter(l=>l.store===s.store).length})).filter(x=>x.n).sort((a,b)=>b.s.subtotal-a.s.subtotal).map(({s,n})=>
      '<li class="st-b">'+storeBadge(s.store)+'<b>'+ft(s.subtotal)+'</b><small>'+t('stBasket').replace('{n}',n)+' · '+(cost.mode==='pickup'?t('modePickup')+': ':t('stShip').replace('{x}',''))+esc(shipText(s.shipping))+'</small></li>').join('')
      +(cost.totals.paint?'<li class="st-b is-paint"><span class="store">'+t('pgPaint')+'</span><b>'+ft(cost.totals.paint)+'</b><small>'+t('stPaint')+'</small></li>':'');
    const over=document.getElementById('lvStOver'), sum=cost.totals.known||0, bud=+state.budget||0; over.hidden=!(bud&&sum>bud); over.textContent=over.hidden?'':t('stOver').replace('{a}',fmt(sum)).replace('{x}',fmt(sum-bud));
    if(!rows.some(r=>r.it.id===stOpen)&&stOpen!=='') stOpen=(rows.find(r=>r.others.length)||rows[0]||{it:{}}).it.id;
    const link=o=>safeUrl(o.url)!=='#'?'<a class="st-go" href="'+esc(safeUrl(o.url))+'" target="_blank" rel="noopener" aria-label="'+esc(t('stSee')+': '+o.name)+'">'+t('stSee')+' ↗</a>':'';
    box.innerHTML=rows.map(({it,total,others})=>{
      const p=state.picked[keyOf(it.id)], back=p&&p.how==='store'&&p.from, id=esc(it.id);
      const row=(o,store,tot,diff,ok,btn,cur)=>'<li'+(cur?' class="cur"':'')+'>'+thumb(o,'th-m')+'<span class="st-n">'+storeBadge(store)+'<span>'+esc(o.name)+'</span></span><span class="st-p"><b>'+(tot!=null?ft(tot):t('lvNoPrice'))+'</b><small>'+diff+(ok?'':' · '+t('stUnv'))+'</small></span><span class="st-a">'+link(o)+btn+'</span></li>';
      const d=x=>total==null?'':x<total?t('stLess').replace('{x}',fmt(total-x)):x>total?t('stMore').replace('{x}',fmt(x-total)):t('stSame');
      return '<details class="st-i" data-it="'+id+'"'+(it.id===stOpen?' open':'')+'><summary data-sk="s-'+id+'">'+thumb(it,'th-s')+'<span class="st-c">'+esc(catName(it.id))+'<small>'+(others.length?t('stFrom').replace('{n}',others.length).replace('{x}',fmt(others[0].total)):t('stNone'))+'</small></span>'+storeBadge(it.store)+'<b>'+(total!=null?ft(total):t('lvNoPrice'))+'</b></summary><ul>'
        +row(it,it.store,total,t('stCur'),isVerified(it),back?'<button type="button" class="minibtn" data-st-undo="'+id+'" data-sk="u-'+id+'">'+t('stUndo')+'</button>':'',true)
        +others.map(x=>row(x.o,x.store,x.total,d(x.total),x.ok,'<button type="button" class="minibtn" data-st-it="'+id+'" data-st-i="'+x.idx+'" data-sk="u-'+id+'" aria-label="'+esc(t('stPick')+': '+x.o.name)+'">'+t('stPick')+'</button>',false)).join('')+'<li class="st-all"><button type="button" class="linkbtn" data-kat="'+esc(it.category)+'">'+esc(catName(it.id))+': '+t('katIncl')+'</button></li></ul></details>'; }).join('');
    // egyetlen boltból
    const per=STORES.map(s=>{ const got=rows.map(r=>({it:r.it,x:r.all.find(x=>x.store===s&&x.ok)})); return {s,got:got.filter(g=>g.x),miss:got.filter(g=>!g.x).map(g=>catName(g.it.id))}; }).filter(x=>x.got.length>1).sort((a,b)=>b.got.length-a.got.length);
    const mix=rows.map(r=>({it:r.it,x:r.all.find(x=>x.ok)})).filter(g=>g.x), tot=g=>g.reduce((n,r)=>n+r.x.total,0);
    const card=(k,head,got,note)=>{ const on=got.every(g=>g.x.o.vid===g.it.vid); return '<li class="st-o'+(k==='mix'?' is-mix':'')+'"><span class="st-oh">'+head+'</span><b>'+ft(tot(got))+'</b><small>'+t('stOneN').replace('{a}',got.length).replace('{b}',rows.length)+' · '+esc(note)+'</small>'+(on?'<span class="st-on">✓ '+t('stCur')+'</span>':'<button type="button" class="minibtn" data-st-one="'+k+'" data-sk="o-'+k+'">'+t(k==='mix'?'stPick':'stOnePick')+'</button>')+'</li>'; };
    const one=document.getElementById('lvOne');
    one.innerHTML=(oneUndo?'<p><button type="button" class="linkbtn" id="stOneBack" data-sk="back">'+t('stOneUndo')+'</button></p>':'')+'<ul class="st-ones">'+(mix.length?card('mix','<strong>'+t('stMix')+'</strong>',mix,t('stMixS').replace('{n}',new Set(mix.map(g=>g.x.store)).size)):'')
      +per.map(x=>card(x.s,storeBadge(x.s),x.got,x.miss.length?t('stOneMiss').replace('{x}',x.miss.join(', ')):t('stOneAll'))).join('')+'</ul>';
    document.getElementById('lvStFoot').textContent=t('stFoot').replace('{d}',state.lang==='hu'?String(PRICE_DATE_HU).replace(/-[ie]n?$/,'.'):PRICE_DATE_EN);
    box.querySelectorAll('details').forEach(e=>e.addEventListener('toggle',()=>{ if(e.open) stOpen=e.dataset.it; else if(stOpen===e.dataset.it) stOpen=''; }));
    box.querySelectorAll('[data-kat]').forEach(b=>b.addEventListener('click',()=>openCatalogSearch('',b.dataset.kat)));
    box.querySelectorAll('[data-st-it]').forEach(b=>b.addEventListener('click',()=>{ const id=b.dataset.stIt; stOpen=id; setSel(id,+b.dataset.stI,'store'); delete state.auto.sel[keyOf(id)]; render(); }));
    box.querySelectorAll('[data-st-undo]').forEach(b=>b.addEventListener('click',()=>{ const k=keyOf(b.dataset.stUndo), p=state.picked[k]; if(!p) return; stOpen=b.dataset.stUndo; state.sel[k]=p.from; delete state.picked[k]; render(); }));
    one.querySelectorAll('[data-st-one]').forEach(b=>b.addEventListener('click',()=>pickStore(b.dataset.stOne==='mix'?mix:per.find(x=>x.s===b.dataset.stOne).got)));
    one.querySelector('#stOneBack')?.addEventListener('click',()=>{ Object.assign(state,oneUndo.before); oneUndo=null; render(); });
    if(fk) document.querySelector('.lv-stores [data-sk="'+CSS.escape(fk)+'"]')?.focus({preventScroll:true});
  }
  // ---- V2: a terv a saját fotón (fotonezet.js) — a böngészőben készül, a fotó nem hagyja el a gépet ----
  let fotoLib=null;
  const fotoApi={lang:()=>state.lang,scene:sceneNow,name:catName,canMove:(id,x,y)=>canPlace(id,x,y),onMove:p=>commitPlacement(p),
    onPick:id=>{ state.selBlock=id; render(); }, onEmpty:()=>fotoShow(false), onError:x=>fotoErr(x),
    tiers:()=>tierPlans().map(x=>({name:t('bud_'+x.id),total:x.ok?fmt(x.total)+' Ft':null,count:x.ok?t('lvtCount').replace('{n}',x.count):'',scene:x.scene||null,shots:x.shots||[]})),
    info:()=>({open:tierPlans().some(x=>x.unknown),room:ROOM_LABEL[state.room][li()]+' · '+STYLE_LABEL[state.style][li()]+' · '+String(len()).replace('.',state.lang==='hu'?',':'.')+' × '+String(wid()).replace('.',state.lang==='hu'?',':'.')+' m',prices:state.lang==='hu'?String(PRICE_DATE_HU).replace(/-[ie]n?$/,'.'):PRICE_DATE_EN})};
  function fotoErr(x){ const na=document.getElementById('lvPhotoNA'); if(na){ na.textContent=x; na.hidden=!x; } }
  function fotoShow(on){ const h=document.getElementById('lvFoto'), e=document.getElementById('lvFotoEmpty'); if(h) h.hidden=!on; if(e) e.hidden=on; }
  async function fotoStart(run){
    fotoErr(''); const btns=[document.getElementById('lvPhotoBtn'),document.getElementById('lvSampleBtn')]; btns.forEach(b=>{ if(b) b.disabled=true; });
    try{ if(!fotoLib) fotoLib=import('./fotonezet.js?v=dreamr-v34').catch(e=>{ fotoLib=null; throw e; });
      await fotoLib; if(!window.DRFoto.mount(document.getElementById('lvFoto'),fotoApi)) return;
      if(await run(window.DRFoto)) fotoShow(true); }
    catch(e){ console.error('DREAMR fotó:',e); fotoErr(t('lvPhotoFail')); }
    finally{ btns.forEach(b=>{ if(b) b.disabled=false; }); }
  }
  function applyChanges(changes,slots,how){
    changes.forEach(c=>{ const s=slots.find(x=>x.id===c.slot), k=keyOf(c.slot);
      if(c.type==='swap'){ c.fromVid=s.options[c.from].vid; c.toVid=s.options[c.to].vid; if(how==='budget') state.auto.sel[k]={to:c.toVid,from:state.sel[k]||null,how:state.picked[k]&&state.picked[k].how!=='budget'?state.picked[k].how:null}; state.sel[k]=c.toVid; state.picked[k]={how,from:c.fromVid,at:new Date().toISOString()}; }
      else if(c.type==='qty'){ c.wasSet=state.quantity[c.slot]!=null; if(how==='budget') state.auto.qty[c.slot]={to:c.to,from:c.wasSet?state.quantity[c.slot]:null}; state.quantity[c.slot]=c.to; }
      else if(c.type==='drop'){ state.off.add(c.slot); if(how==='budget'&&!state.auto.off.includes(c.slot)) state.auto.off.push(c.slot); } });
  }
  function undoChange(i){
    const log=state.budgetLog, c=log&&log.changes[i]; if(!c||c.undone) return;
    const k=keyOf(c.slot);
    if(c.type==='swap'){ state.sel[k]=c.fromVid; delete state.picked[k]; }
    else if(c.type==='qty'){ if(c.wasSet) state.quantity[c.slot]=c.from; else delete state.quantity[c.slot]; }
    else if(c.type==='drop') state.off.delete(c.slot);
    c.undone=true; render();
  }
  function undoAll(){
    const log=state.budgetLog; if(!log) return;
    state.sel=log.before.sel; state.off=new Set(log.before.off); state.quantity=log.before.quantity; state.picked=log.before.picked; if(log.before.auto) state.auto=log.before.auto;
    state.budgetLog=null; render();
  }
  // Egy tétel választásának visszavonása (keresésből, keret-igazításból vagy „legolcsóbb mindenhol”-ból jött csere)
  function undoPick(id){
    const k=keyOf(id), p=state.picked[k]; if(!p) return;
    if(p.from) state.sel[k]=p.from; else delete state.sel[k];
    delete state.picked[k];
    if(state.budgetLog) state.budgetLog.changes.forEach(c=>{ if(c.slot===id&&c.type==='swap') c.undone=true; });
    render();
  }
  function budgetLogHtml(){
    const log=state.budgetLog; if(!log) return '';
    const head=log.kind==='cheap'?t('logCheapTitle'):log.ok&&(log.total>=log.startTotal)?t('logSetTitle').replace('{total}',fmt(log.total)):log.ok?t('logOkTitle').replace('{saving}',fmt(Math.max(0,log.startTotal-log.total))):t('logFailTitle').replace('{over}',fmt(log.over));
    const pending=log.kind==='budget'&&!log.applied;
    const rows=log.changes.map((c,i)=>{
      const txt=c.type==='swap'?t('logSwap').replace('{cat}',c.slotName).replace('{from}',escapeHtml(c.fromName)).replace('{to}',escapeHtml(c.toName))
        :c.type==='qty'?t('logQty').replace('{cat}',c.slotName).replace('{from}',c.from).replace('{to}',c.to)
        :t('logDrop').replace('{cat}',c.slotName).replace('{name}',escapeHtml(c.name||''));
      return `<li class="${c.undone?'is-undone':''}"><span>${txt}${c.saving?` <b>−${fmt(c.saving)} Ft</b>`:''}</span>${pending?'':c.undone?`<em>${t('logUndone')}</em>`:`<button type="button" class="minibtn log-undo" data-undo="${i}">${t('undo')}</button>`}</li>`; }).join('');
    const why=!log.ok&&log.kind!=='cheap'?`<p class="log-why">${t('logFailWhy')} ${log.blockers.map(b=>`<b>${catName(b.slot)}</b> (${b.locked?t('roleLocked'):t('roleRequired')}${b.name?': '+escapeHtml(b.name):''})`).join(', ')}.</p>`:'';
    const none=!log.changes.length?`<p class="log-why">${log.ok?(log.restored?t('logRestored'):t('logNothing')):t('logNoMove')}</p>`:'';
    const offer=pending&&log.changes.length?`<p class="log-why">${t('logNotApplied').replace('{total}',fmt(log.total))}</p><button type="button" class="replace-btn" id="logApply">${t('logApply').replace('{total}',fmt(log.total))}</button>`:'';
    return `<div class="budget-log${log.ok||log.kind==='cheap'?'':' is-fail'}" role="status"><div class="log-head"><b>${head}</b>${log.changes.length&&!pending?`<button type="button" class="minibtn" id="logUndoAll">${t('undoAll')}</button>`:''}<button type="button" class="minibtn" id="logClose" aria-label="${t('slClose')}">✕</button></div>${why}${none}${offer}${rows?`<ul${pending?' class="is-pending"':''}>${rows}</ul>`:''}</div>`;
  }

  // A bútor felirata a terv szerint: név és méret egy fehér címkén (kis bútornál csak a név, nagyon kicsinél semmi)
  function planTag(w,h,tag){
    if(w<46||h<48) return '';
    const fs=Math.max(13,Math.min(20,w/9)), two=h>=fs*3.4&&w>=90, nm=String(tag.name).length*fs*.56>w-12?String(tag.name).slice(0,Math.max(3,Math.floor((w-12)/(fs*.56))-1))+'…':tag.name;
    const tw=Math.min(w-8,Math.max(String(nm).length,two?String(tag.dims).length:0)*fs*.58+16), th=two?fs*2.5:fs*1.6;
    return `<g class="plan-tag" pointer-events="none"><rect x="${(w-tw)/2}" y="${(h-th)/2}" width="${tw}" height="${th}" rx="${th/2>12?12:th/2}"/><text x="${w/2}" y="${two?h/2-fs*.55:h/2}" font-size="${fs}" text-anchor="middle" dominant-baseline="central" font-weight="700">${escapeHtml(nm)}</text>${two?`<text x="${w/2}" y="${h/2+fs*.7}" font-size="${fs*.8}" text-anchor="middle" dominant-baseline="central" class="plan-tag-d">${escapeHtml(tag.dims)}</text>`:''}</g>`;
  }
  const PLAN_P=64;
  const isPhone=()=>!!(window.matchMedia&&window.matchMedia('(max-width:720px)').matches);
  function drawBlock(P,x,y,w,h,fill,stroke,icon,dragId,i,cls,label,tag){
    // U04: a mozgatható bútor billentyűzettel is elérhető (Tab), a képernyőolvasó a nevét és a kezelést mondja
    const dattr=dragId?` data-drag="${dragId}" data-x="${P+x}" data-y="${P+y}" style="cursor:grab" tabindex="0" role="button" aria-pressed="${state.selBlock===dragId}" aria-label="${escapeHtml((label||'')+' — '+t('blockKeys'))}"`:'';
    // A belső .pb csoport animálható (beesés), a külső transform marad a pozícióé.
    const dark=(()=>{ const m=/^#([0-9a-f]{6})$/i.exec(fill||''); if(!m) return false; const n=parseInt(m[1],16), r=n>>16, g=(n>>8)&255, bl=n&255; return (r*299+g*587+bl*114)/1000<140; })();
    const ink=dark?'#FFFFFF':'#0A1A33', small=w<46||h<46, rug=stroke==='#a08a5b';
    // telefonon a rajz kb. felére kicsinyül: csak a név látszik, nagyobb betűvel (a méret a kijelölt bútor kártyáján van)
    if(tag&&isPhone()) tag={name:tag.name};
    const fs=tag&&isPhone()?Math.max(12,Math.min(24,h*.45,w*1.6/Math.max(4,tag.name.length))):Math.max(11,Math.min(15,Math.min(w,h)/5.2));
    const rx=rug?18:Math.min(12,w/4,h/4);
    const cut=tag&&isPhone()&&!small&&h>=50&&tag.name.length>9&&/^(.{4,}?)(asztal|szekrény|állvány|lámpa|polc|szék|tükör|rendszer| table| cabinet)$/i.exec(tag.name);
    const f2=cut?Math.min(22,h*.32,w*1.55/Math.max(cut[1].length+1,cut[2].length)):0;
    const txt=cut?'<text x="'+(w/2)+'" text-anchor="middle" font-weight="700" font-size="'+f2.toFixed(1)+'" fill="'+ink+'" class="pl-name"><tspan x="'+(w/2)+'" y="'+(h/2-f2*.2).toFixed(1)+'">'+escapeHtml(cut[1]+(cut[2][0]===' '?'':'-'))+'</tspan><tspan x="'+(w/2)+'" y="'+(h/2+f2*.85).toFixed(1)+'">'+escapeHtml(cut[2].trim())+'</tspan></text>':tag&&!small?'<text x="'+(w/2)+'" y="'+(h/2-(tag.dims?fs*0.15:-fs*0.35))+'" font-size="'+fs.toFixed(1)+'" font-weight="700" text-anchor="middle" fill="'+ink+'" class="pl-name">'+escapeHtml(tag.name.length>16?tag.name.slice(0,15)+'…':tag.name)+'</text>'+(tag.dims?'<text x="'+(w/2)+'" y="'+(h/2+fs*1.05)+'" font-size="'+(fs*0.78).toFixed(1)+'" font-weight="500" text-anchor="middle" fill="'+ink+'" opacity=".8">'+escapeHtml(tag.dims)+' cm</text>':''):'';
    const lab=!tag&&icon&&String(icon).length>3?'<text x="'+(w/2)+'" y="'+(h+16)+'" font-size="13" font-weight="600" text-anchor="middle" class="pl-out">'+escapeHtml(icon)+'</text>':'';
    return `<g transform="translate(${P+x},${P+y})"${dattr}${cls?` class="${cls}"`:''}><g class="pb${rug?' is-rug':''}" style="--i:${i||0}"><rect class="pl-shadow" x="0" y="3" width="${w}" height="${h}" rx="${rx}"/><rect class="pl-box" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>${txt}${lab}</g></g>`;
  }
  // R04: ajtó (zsanér, ajtólap, nyitási ív) a választott falon; a nyitási négyzet tiltott terület
  function doorSvg(P,door,wallHex){
    const {wall,offset:o,width:w,zone}=door, R=roomNow(), Wd=R.W, Dp=R.D;
    const pts=wall==='bottom'?[[o,Dp],[o+w,Dp],[o,Dp-w]]:wall==='top'?[[o,0],[o+w,0],[o,w]]:wall==='left'?[[0,o],[0,o+w],[w,o]]:[[Wd,o],[Wd,o+w],[Wd-w,o]];
    const [h,c,op]=pts.map(p=>[P+p[0],P+p[1]]), sweep=((c[0]-h[0])*(op[1]-h[1])-(c[1]-h[1])*(op[0]-h[0]))>0?1:0;
    const gap=wall==='bottom'||wall==='top'?`<rect x="${P+o}" y="${(wall==='top'?P:P+Dp)-6}" width="${w}" height="12" fill="${wallHex}"/>`:`<rect x="${(wall==='left'?P:P+Wd)-6}" y="${P+o}" width="12" height="${w}" fill="${wallHex}"/>`;
    return `<rect x="${P+zone.x}" y="${P+zone.y}" width="${zone.w}" height="${zone.d}" class="plan-door-zone"/>${gap}`+
      `<path d="M ${h[0]} ${h[1]} L ${op[0]} ${op[1]} M ${c[0]} ${c[1]} A ${w} ${w} 0 0 ${sweep} ${op[0]} ${op[1]}" fill="none" class="plan-door" stroke-width="3" stroke-dasharray="6 6"/>`;
  }
  function buildPlan(L,W,drawn,wallHex,prevWallHex){
    const roomW=Math.max(L,W)*100,roomH=Math.min(L,W)*100,P=PLAN_P,vw=roomW+2*P,vh=roomH+2*P+26;
    const lay=runLayout(L,W,drawn);
    let blocks='',zones='',n=0;
    // Ugyanazok a cm-koordináták hajtják az alaprajzot és a 3D-jelenetet (layout.js).
    lay.placed.forEach(b=>{
      const it=drawn.find(x=>x.id===b.productId)||drawn.find(x=>x.plan===b.kind);
      const icon='', tag={name:catName(b.productId||b.kind),dims:Math.round(b.w)+' × '+Math.round(b.d)};
      const color=it?finishFor(it):finishForKind(b.kind,drawn), isRug=!!b.rug;
      blocks+=drawBlock(P,b.box.x,b.box.y,b.w,b.d,color,isRug?'#a08a5b':'#3a352d',icon,b.instanceId,n++,[state.selBlock===b.instanceId?'is-selected':'',b.wall?'is-wall':''].filter(Boolean).join(' '),catName(b.productId)+(/~\d+$/.test(b.instanceId)?' '+b.instanceId.split('~')[1]:''),tag);
      // R04: használati sáv (szék kihúzása, ajtó/fiók nyitása) — piros, ha kevés a hely
      if(b.clear){ const z=b.clear.zone; zones+=`<rect x="${P+z.x}" y="${P+z.y}" width="${z.w}" height="${z.d}" class="plan-clear${b.clear.have<b.clear.need?' is-short':''}"/>`; }
    });
    const screen=tvScreen(lay.placed);
    if(screen) blocks+=drawBlock(P,screen.cx-screen.w/2,screen.cy-screen.d/2,screen.w,screen.d,String.fromCharCode(35)+'202124',String.fromCharCode(35)+'202124',state.tvPlacement==='wall'?(state.lang==='hu'?'TV: falon':'TV: wall'):(state.lang==='hu'?'TV: bútoron':'TV: stand'),null,n++);
    // Falszínváltáskor az új szín körhullámként terül szét a régi fölött.
    const under='';
    const door=lay.door, win=(()=>{ const w=Math.min(180,Math.round(roomW*0.36)); let x=(roomW-w)/2; if(door&&door.wall==='top'&&x<door.offset+door.width+20&&x+w>door.offset-20) x=door.offset>roomW/2?20:roomW-w-20; return {x,w}; })();
    const pill=(cx,cy,txt,rot)=>'<g'+(rot?' transform="rotate(-90 '+cx+' '+cy+')"':'')+'><rect x="'+(cx-30)+'" y="'+(cy-11)+'" width="60" height="22" rx="11" class="pl-pill"/><text x="'+cx+'" y="'+(cy+5)+'" text-anchor="middle" font-size="13" font-weight="600" class="pl-dimt">'+txt+'</text></g>';
    const dims='<g class="pl-dims"><line x1="'+P+'" y1="'+(P-34)+'" x2="'+(P+roomW)+'" y2="'+(P-34)+'"/><line x1="'+P+'" y1="'+(P-41)+'" x2="'+P+'" y2="'+(P-27)+'"/><line x1="'+(P+roomW)+'" y1="'+(P-41)+'" x2="'+(P+roomW)+'" y2="'+(P-27)+'"/>'
      +'<line x1="'+(P-34)+'" y1="'+P+'" x2="'+(P-34)+'" y2="'+(P+roomH)+'"/><line x1="'+(P-41)+'" y1="'+P+'" x2="'+(P-27)+'" y2="'+P+'"/><line x1="'+(P-41)+'" y1="'+(P+roomH)+'" x2="'+(P-27)+'" y2="'+(P+roomH)+'"/></g>'
      +pill(P+roomW/2,P-34,Math.round(roomW)+' cm')+pill(P-34,P+roomH/2,Math.round(roomH)+' cm',true);
    const winSvg=(door&&door.wall==='top'&&roomW<door.width+120)?'':'<rect x="'+(P+win.x)+'" y="'+(P-6)+'" width="'+win.w+'" height="12" fill="#FFFFFF" stroke="#0A1A33" stroke-width="1.5"/><line x1="'+(P+win.x)+'" y1="'+P+'" x2="'+(P+win.x+win.w)+'" y2="'+P+'" stroke="#7FB3E0" stroke-width="3"/><text x="'+(P+win.x+win.w/2)+'" y="'+(P-14)+'" text-anchor="middle" font-size="11" fill="#2E6FB0" class="pl-wintext">'+(state.lang==='hu'?'ablak':'window')+'</text>';
    const scale='<g class="pl-scale"><line x1="'+(P+roomW-50)+'" y1="'+(P+roomH+34)+'" x2="'+(P+roomW)+'" y2="'+(P+roomH+34)+'" stroke-width="3"/><text x="'+(P+roomW-58)+'" y="'+(P+roomH+38)+'" text-anchor="end" font-size="11">50 cm</text></g>';
    return `<svg class="plan${state.layer==='tech'?' is-tech':''}" viewBox="0 0 ${vw} ${vh}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">
      <defs><pattern id="plRacs" width="50" height="50" patternUnits="userSpaceOnUse" x="${P}" y="${P}"><path d="M50 0 H0 V50" fill="none" stroke="#E6DFD2" stroke-width="1"/></pattern></defs>
      ${under}<rect x="${P}" y="${P}" width="${roomW}" height="${roomH}" fill="#FFFFFF" class="plan-floor${prevWallHex?' wall-reveal':''}"/><rect x="${P}" y="${P}" width="${roomW}" height="${roomH}" fill="url(#plRacs)" pointer-events="none"/>
      <rect x="${P}" y="${P}" width="${roomW}" height="${roomH}" fill="none" class="plan-wall" stroke-width="12" stroke-linecap="square"/>
      ${winSvg}${doorSvg(P,lay.door,'#FFFFFF')}${dims}${scale}
      ${zones}${blocks}${state.layer==='tech'?techSvg(P,lay):''}
    </svg>`;
  }
  // ---- Technika réteg (technika.js): konnektor, kapcsoló, aljzat, radiátor, klíma a falakon ----
  const TECH=()=>window.DRTech;
  const techRoom=()=>({W:Math.max(len(),wid())*100,D:Math.min(len(),wid())*100});
  const techName=it=>t('tk_'+it.k);
  const techSeqId=()=>{ let n=state.tech.length+1; while(state.tech.some(x=>x.id==='t'+n)) n++; return 't'+n; };
  function techState(lay){
    const T=TECH(); if(!T) return {warns:[],sugg:[]};
    const room=lay?lay.room:techRoom(), args={room:{W:room.W,D:room.D},door:lay?lay.door:LY.door(room,state.door),placed:lay?lay.placed:runLayout(len(),wid(),drawnList()).placed,items:state.tech,tvWall:state.tvPlacement==='wall'};
    return {warns:T.analyze(args),sugg:T.suggest(args)};
  }
  const TICON={konnektor:'<circle r="5.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="-2.4" r="1.3" fill="currentColor"/><circle cx="2.4" r="1.3" fill="currentColor"/>',
    kapcsolo:'<rect x="-5" y="-6" width="10" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><line x1="0" y1="-3" x2="0" y2="3" stroke="currentColor" stroke-width="2"/>',
    antenna:'<path d="M-5 5 L0 -5 L5 5 M-3 1 H3" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>'};
  function techSvg(P,lay){
    const T=TECH(); if(!T) return '';
    const R=lay.room, {warns,sugg}=techState(lay), lvl=id=>{ const w=warns.filter(x=>x.id===id&&x.level!=='ok'); return w.some(x=>x.level==='bad')?'bad':w.length?'warn':'ok'; };
    const at=(wall,pos,inset)=>{ const p=T.point(R,wall,pos); const dx=wall==='left'?inset:wall==='right'?-inset:0, dy=wall==='top'?inset:wall==='bottom'?-inset:0; return [P+p.x+dx,P+p.y+dy]; };
    const horiz=w=>w==='top'||w==='bottom';
    const mark=(it,cls,attr,label)=>{ const def=T.DEF[it.k];
      if(it.k==='radiator'||it.k==='klima'){ const [cx,cy]=at(it.wall,it.pos,it.k==='klima'?14:10), L=def.w, th=it.k==='klima'?16:12;
        const r=horiz(it.wall)?{x:cx-L/2,y:cy-th/2,w:L,h:th}:{x:cx-th/2,y:cy-L/2,w:th,h:L};
        return `<g class="tm tm-bar tm-${it.k} ${cls}" ${attr} tabindex="0" role="button" aria-label="${escapeHtml(label)}"><rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="5"/>${it.k==='radiator'?Array.from({length:7},(_,i)=>horiz(it.wall)?`<line x1="${r.x+8+i*(L-16)/6}" y1="${r.y+2}" x2="${r.x+8+i*(L-16)/6}" y2="${r.y+r.h-2}"/>`:`<line x1="${r.x+2}" y1="${r.y+8+i*(L-16)/6}" x2="${r.x+r.w-2}" y2="${r.y+8+i*(L-16)/6}"/>`).join(''):`<text x="${r.x+r.w/2}" y="${r.y+r.h/2}" text-anchor="middle" dominant-baseline="central" font-size="11" font-weight="700">AC</text>`}</g>`; }
      const [cx,cy]=at(it.wall,it.pos,13);
      return `<g class="tm tm-pt ${cls}" ${attr} transform="translate(${cx},${cy})" tabindex="0" role="button" aria-label="${escapeHtml(label)}"><circle r="12"/><g class="tm-ico" transform="scale(1.15)">${TICON[it.k]||''}</g></g>`; };
    let s='';
    // + helyek a falak mentén 30 cm-enként (az ajtónyílás kimarad), ha van kiválasztott eszköz
    if(state.techTool){ const d=lay.door;
      ['top','right','bottom','left'].forEach(w=>{ const Lw=T.wallLen(R,w); for(let p=30;p<=Lw-30;p+=30){ if(d&&d.wall===w&&p>d.offset-12&&p<d.offset+d.width+12) continue;
        const [x,y]=at(w,p,13); s+=`<g class="tslot" data-slot="${w}:${p}" tabindex="0" role="button" aria-label="${escapeHtml(t('tk_'+state.techTool)+' — '+t('w_'+w)+', '+t('wp_'+w).replace('{p}',p))}"><circle cx="${x}" cy="${y}" r="8"/><path d="M${x-4} ${y} H${x+4} M${x} ${y-4} V${y+4}"/></g>`; } }); }
    sugg.forEach((g,i)=>{ s+=mark(g,'is-ghost',`data-sugg="${i}"`,t('ts_'+g.code)+' — '+t('techAccept')); });
    state.tech.forEach(it=>{ s+=mark(it,`is-${lvl(it.id)}${state.techSel===it.id?' is-sel':''}`,`data-tech="${escapeHtml(it.id)}"`,techName(it)+', '+t('w_'+it.wall)+', '+t('techHeight').replace('{h}',it.h)); });
    return `<g class="techlayer">${s}</g>`;
  }
  function techWarnText(w){
    const it=state.tech.find(x=>x.id===w.id), x=it?techName(it):'', by=w.by?catName(w.by).toLowerCase():'';
    const key=w.code==='covered'&&it&&it.k==='kapcsolo'?'tw_coveredSwitch':'tw_'+w.code;
    return t(key).replace('{x}',x).replace('{by}',by||'bútor');
  }
  function techPlaceText(it){ return t('wp_'+it.wall).replace('{p}',Math.round(it.pos)); }
  function buildTechPanel(){
    const el=document.getElementById('techPanel'); if(!el) return;
    const toolsEl=document.getElementById('lvTechTools'), listEl=document.getElementById('lvTechList'), roots=[el,toolsEl,listEl].filter(Boolean);
    const QA=s=>roots.flatMap(r=>[...r.querySelectorAll(s)]), Q1=s=>QA(s)[0]||null;
    const off=state.layer!=='tech'||!TECH(); roots.forEach(r=>{ r.hidden=off; if(off) r.innerHTML=''; }); if(off) return;
    const T=TECH();
    const {warns,sugg}=techState(), sel=state.tech.find(x=>x.id===state.techSel);
    const tools=T.KINDS.map(k=>`<button type="button" class="minibtn tt${state.techTool===k?' sel':''}" data-tool="${k}" aria-pressed="${state.techTool===k}">+ ${t('tk_'+k)}</button>`).join('');
    const tw=sel?warns.filter(w=>w.id===sel.id&&w.level!=='ok'):[], tOk=!tw.length;
    const selHtml=sel?'<div class="lv-sel ts-sel"><p class="lv-k">'+t('tsK')+'</p><div class="lv-sel-h"><h3>'+techName(sel)+'</h3><select id="techSt" aria-label="'+t('techStatus')+'">'+T.STATUS.map(s=>'<option value="'+s+'"'+((sel.st||'meglevo')===s?' selected':'')+'>'+t('st_'+s)+'</option>').join('')+'</select></div>'
      +'<div class="lv-facts"><div><span>'+t('tsWall')+'</span><b>'+t('w_'+sel.wall)+'</b></div><div><span>'+t('tsWhere')+'</span><b>'+techPlaceText(sel)+'</b></div></div>'
      +'<p class="lv-status is-'+(tOk?'ok':'bad')+'"><b>'+(tOk?t('tsOk'):escapeHtml(techWarnText(tw[0])))+'</b>'+(tOk?'<small>'+t('tsOkSub')+'</small>':'')+'</p>'
      +'<div class="ts-rows"><div class="ts-row"><span>'+t('tsAlong')+'</span><button type="button" data-tmove="-10" aria-label="'+t('techMoveL')+'">←</button><button type="button" data-tmove="10" aria-label="'+t('techMoveR')+'">→</button><small>'+t('tsStep')+'</small></div>'
      +'<div class="ts-row"><span>'+t('tsHeight')+'</span><button type="button" data-th="-5" aria-label="'+t('techDown')+'">↓</button><button type="button" data-th="5" aria-label="'+t('techUp')+'">↑</button><small>'+sel.h+' cm</small></div></div>'
      +'<button type="button" class="ts-del" id="techDel">'+t('techDel')+'</button></div>'
      :'<div class="lv-sel ts-sel"><p class="lv-k">'+t('tsK')+'</p><p class="lv-note">'+t('tsTip')+'</p></div>';
    const shown=warns.filter(w=>w.level!=='ok');
    const warnHtml=`<div class="tp-col"><p class="lv-k">${t('tsWarnK').replace('{n}',shown.length)}</p>${shown.length?shown.map(w=>`<button type="button" class="tp-w is-${w.level}" data-tsel="${escapeHtml(w.id)}">${escapeHtml(techWarnText(w))}</button>`).join(''):`<p class="tp-empty">${t('tsNoWarn')}</p>`}</div>`;
    const suggHtml=`<div class="tp-col"><p class="lv-k">${t('tsSuggK').replace('{n}',sugg.length)}</p>${sugg.length?sugg.map((g,i)=>`<div class="tp-s"><span><b>${t('ts_'+g.code)}</b><small>${t('w_'+g.wall)} · ${techPlaceText(g)} · ${t('techHeight').replace('{h}',g.h)}</small></span><button type="button" class="minibtn" data-acc="${i}">${t('techAccept')}</button></div>`).join('')+`<button type="button" class="minibtn dark" id="techAccAll">${t('techAcceptAll')}</button>`:`<p class="tp-empty">${t('techNoSugg')}</p>`}</div>`;
    const wl=T.workList(state.tech), cols=t('elCols');
    const rows=wl.map((it,i)=>`<tr><td>${i+1}</td><td>${t('w_'+it.wall)}</td><td>${techName(it)}</td><td>${techPlaceText(it)}</td><td>${it.h} cm</td><td><span class="tp-tag is-${it.todo}">${t('st_'+it.todo)}</span>${it.from?`<small> ${escapeHtml(t('elFrom').replace('{w}',t('w_'+it.from.wall)).replace('{p}',techPlaceText(it.from)))}</small>`:''}</td></tr>`).join('');
    const listHtml=`<div class="tp-list"><div class="tp-lh"><div><p class="lv-k">${t('tsPrintK')}</p><h2>${t('elH')}</h2><p>${ROOM_LABEL[state.room][li()]} · ${t('elP')}</p></div>${wl.length?`<button type="button" class="lv-btn-dark" id="techPrint">${t('tsPdf')}</button>`:''}</div>
      ${wl.length?`<div class="tp-scroll"><table class="tp-table" id="techTable"><thead><tr>${cols.map(c=>`<th>${c}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`:`<p class="tp-empty">${t('elEmpty')}</p>`}<p class="tp-note">${t('elNote')}</p></div>`;
    if(toolsEl) toolsEl.innerHTML=tools+(state.techTool?`<button type="button" class="minibtn" id="techCancel">${t('techCancel')}</button>`:'');
    el.innerHTML=`<p class="tp-hint" role="status" aria-live="polite">${state.techTool?t('techPlacing').replace('{x}',t('tk_'+state.techTool)):''}</p>${selHtml}<div class="tp-grid">${warnHtml}${suggHtml}</div>`;
    if(listEl) listEl.innerHTML=listHtml;
    const go=()=>{ render(); };
    QA('[data-tool]').forEach(b=>b.addEventListener('click',()=>{ state.techTool=state.techTool===b.dataset.tool?null:b.dataset.tool; go(); }));
    Q1('#techCancel')?.addEventListener('click',()=>{ state.techTool=null; go(); });
    QA('[data-tmove]').forEach(b=>b.addEventListener('click',()=>{ const it=state.tech.find(x=>x.id===state.techSel); if(!it) return; it.pos=T.clampPos(techRoom(),it.wall,it.pos+(+b.dataset.tmove),T.DEF[it.k].w); go(); Q1(`[data-tmove="${b.dataset.tmove}"]`)?.focus(); }));
    QA('[data-th]').forEach(b=>b.addEventListener('click',()=>{ const it=state.tech.find(x=>x.id===state.techSel); if(!it) return; it.h=Math.max(0,Math.min(Math.round(hei()*100)-5,it.h+(+b.dataset.th))); go(); Q1(`[data-th="${b.dataset.th}"]`)?.focus(); }));
    Q1('#techSt')?.addEventListener('change',e=>{ const it=state.tech.find(x=>x.id===state.techSel); if(it){ it.st=e.target.value; if(it.st!=='athelyez') delete it.from; } go(); });
    Q1('#techDel')?.addEventListener('click',()=>{ state.tech=state.tech.filter(x=>x.id!==state.techSel); state.techSel=null; go(); });
    QA('[data-tsel]').forEach(b=>b.addEventListener('click',()=>{ state.techSel=b.dataset.tsel; go(); }));
    const acc=i=>{ const s=techState().sugg[i]; if(s) state.tech=T.accept(state.tech,s,techSeqId()); };
    QA('[data-acc]').forEach(b=>b.addEventListener('click',()=>{ acc(+b.dataset.acc); go(); }));
    Q1('#techAccAll')?.addEventListener('click',()=>{ for(let n=0;n<6;n++){ const s=techState().sugg; if(!s.length) break; s.forEach(x=>{ state.tech=T.accept(state.tech,x,techSeqId()); }); } go(); });
    Q1('#techPrint')?.addEventListener('click',()=>{ const tb=document.getElementById('techTable'); if(!tb) return;
      document.getElementById('printArea').innerHTML=`<div class="pa-h">${t('elH')}</div><div class="pa-meta">DREAMR · ${ROOM_LABEL[state.room][li()]} · ${len().toLocaleString('hu-HU')} × ${wid().toLocaleString('hu-HU')} m, ${t('hei').replace(/\s*\(m\)/,'')} ${hei().toLocaleString('hu-HU')} m</div>${tb.outerHTML}<p class="pa-meta">${t('elNote')}</p>`; window.print(); });
  }
  function techPlanClick(e){
    if(state.layer!=='tech') return;
    const T=TECH(); if(!T) return;
    const slot=e.target.closest('[data-slot]'), tm=e.target.closest('[data-tech]'), sg=e.target.closest('[data-sugg]');
    if(slot&&state.techTool){ const [wall,pos]=slot.dataset.slot.split(':'), k=state.techTool, id=techSeqId();
      state.tech=state.tech.concat({id,k,wall,pos:+pos,h:T.DEF[k].h,st:'meglevo'}); state.techSel=id; state.techTool=null; render(); return; }
    if(tm){ state.techSel=tm.dataset.tech===state.techSel?null:tm.dataset.tech; render(); return; }
    if(sg){ const s=techState().sugg[+sg.dataset.sugg]; if(s){ state.tech=T.accept(state.tech,s,techSeqId()); render(); } }
  }
  document.getElementById('plan').addEventListener('click',techPlanClick);
  document.getElementById('plan').addEventListener('keydown',e=>{ if(state.layer==='tech'&&(e.key==='Enter'||e.key===' ')&&e.target.closest('[data-slot],[data-tech],[data-sugg]')){ e.preventDefault(); techPlanClick(e); } });
  document.querySelectorAll('[data-layer]').forEach(b=>b.addEventListener('click',()=>{ state.layer=b.dataset.layer; state.techTool=null; if(state.layer==='tech') state.selBlock=null; render(); }));
  function syncLayer(){ document.querySelector('.layer-seg')?.setAttribute('aria-label',t('layerAria')); document.querySelectorAll('[data-layer]').forEach(b=>{ const on=b.dataset.layer===state.layer; b.setAttribute('aria-pressed',String(on)); b.classList.toggle('sel',on); });
    const tech=state.layer==='tech'||state.tech.length>0, seg=document.querySelector('.layer-seg'), tb=document.getElementById('lvTechBtn'); if(seg) seg.hidden=!tech; if(tb) tb.hidden=tech; buildTechPanel(); }

  // R03: minden mozgatás és forgatás ugyanazon a szabályon megy át (layout.js validateMove) — 2D-ben és 3D-ben is.
  let lastBlock=null;
  const blockText=r=>t({wall:'blockWall',overlap:'blockOverlap',door:'blockDoor',height:'blockHeight',mount:'blockMount'}[r]||'layoutBlocked');
  function canPlace(id,cx,cy,rot){
    const lay=runLayout(len(),wid(),drawnList());
    lastBlock=LY.validateMove(lay,id,cx,cy,lay.room,state.door,rot);
    return !lastBlock;
  }
  function freezeLayout(lay){ lay.placed.forEach(b=>{ state.pos[keyOf(b.instanceId)]={x:b.box.x,y:b.box.y}; if(b.rot) state.rot[keyOf(b.instanceId)]=b.rot; }); }
  function commitPlacement(it){
    if(!canPlace(it.instanceId,it.cx,it.cy)) return false;
    const lay=runLayout(len(),wid(),drawnList()), current=lay.placed.find(b=>b.instanceId===it.instanceId);
    if(!current) return false;
    freezeLayout(lay);
    state.pos[keyOf(it.instanceId)]={x:it.cx-current.w/2,y:it.cy-current.d/2};
    render();
    return true;
  }
  // U03–U04: érintés nélküli mozgatás — a kijelölt bútor léptetése (gombok vagy nyilak), ugyanazzal a szabállyal
  function nudgeSelected(dx,dy){
    const id=state.selBlock; if(!id) return;
    const p=runLayout(len(),wid(),drawnList()).placed.find(b=>b.instanceId===id); if(!p) return;
    const status=document.getElementById('layoutStatus');
    if(!commitPlacement({instanceId:id,cx:p.cx+dx,cy:p.cy+dy})){ status.textContent=blockText(lastBlock).replace(/ Visszaállt az eredeti helyére\.| Moved back\./,''); }
    const g=document.querySelector(`svg.plan [data-drag="${CSS.escape(id)}"]`); if(g) g.focus({preventScroll:true});
  }
  function updateNudge(){
    const n=document.getElementById('nudge'); if(!n) return;
    const sel=!!(state.selBlock&&document.querySelector(`svg.plan [data-drag="${CSS.escape(state.selBlock)}"]`));
    n.hidden=!sel;
    n.querySelectorAll('[data-nudge]').forEach(b=>b.setAttribute('aria-label',t('nudge_'+b.dataset.nudge.replace(',','_').replace(/-/g,'m'))));
  }
  document.querySelectorAll('#nudge [data-nudge]').forEach(b=>b.addEventListener('click',()=>{ const [x,y]=b.dataset.nudge.split(',').map(Number); nudgeSelected(x*10,y*10); b.focus(); }));
  // Forgatás 90°-kal a középpont körül; ha így nem fér el, visszaáll és megmondja, miért.
  function rotateSelected(){
    const id=state.selBlock; if(!id) return;
    const lay=runLayout(len(),wid(),drawnList()), p=lay.placed.find(b=>b.instanceId===id);
    const status=document.getElementById('layoutStatus');
    if(!p){ state.selBlock=null; render(); return; }
    const next=LY.norm(p.rot+90), f=LY.footprint(p.baseW,p.baseD,next), R=lay.room;
    // a középpont körül forgat; ha a fal útban van, a falon belülre csúsztatja (a többi szabály ugyanúgy érvényes)
    const cx=Math.max(LY.WALL+f.w/2,Math.min(p.cx,R.W-LY.WALL-f.w/2)), cy=Math.max(LY.WALL+f.d/2,Math.min(p.cy,R.D-LY.WALL-f.d/2));
    if(!canPlace(id,cx,cy,next)){ status.textContent=t('rotateBlocked').replace('{why}',t('rotWhy_'+lastBlock)||''); return; }
    freezeLayout(lay);
    state.rot[keyOf(id)]=next; state.pos[keyOf(id)]={x:cx-f.w/2,y:cy-f.d/2};
    const had=document.activeElement&&document.activeElement.closest&&document.activeElement.closest('svg.plan');
    render();
    if(had){ const g=document.querySelector(`svg.plan [data-drag="${CSS.escape(id)}"]`); if(g) g.focus({preventScroll:true}); }
  }
  function attachDrag(){
    const svg=document.querySelector('svg.plan'); if(!svg) return;
    const vb=svg.viewBox.baseVal, P=PLAN_P;
    let cur=null;
    svg.querySelectorAll('[data-drag]').forEach(g=>{
      g.addEventListener('pointerdown',e=>{
        const rect=svg.getBoundingClientRect(), scale=1/svg.getScreenCTM().a;
        cur={g,id:g.getAttribute('data-drag'),sx:e.clientX,sy:e.clientY,ox:+g.getAttribute('data-x'),oy:+g.getAttribute('data-y'),scale};
        g.setPointerCapture(e.pointerId); g.style.cursor='grabbing'; e.preventDefault();
      });
      g.addEventListener('pointermove',e=>{
        if(!cur||cur.g!==g) return;
        cur.nx=cur.ox+(e.clientX-cur.sx)*cur.scale; cur.ny=cur.oy+(e.clientY-cur.sy)*cur.scale;
        g.setAttribute('transform',`translate(${cur.nx},${cur.ny})`);
      });
      const done=()=>{
        if(!cur) return;
        // apró elmozdulás = koppintás: kijelölés (forgatáshoz)
        const moved=cur.nx!=null&&Math.hypot(cur.nx-cur.ox,cur.ny-cur.oy)>3;
        if(moved){
          const box=g.querySelector('rect'), w=box?+box.getAttribute('width'):0, h=box?+box.getAttribute('height'):0;
          const x=cur.nx-P,y=cur.ny-P;
          if(!commitPlacement({instanceId:cur.id,cx:x+w/2,cy:y+h/2})) cur.blocked=true;
        }
        g.style.cursor='grab'; const c=cur; cur=null;
        if(!moved){ state.selBlock=state.selBlock===c.id?null:c.id; render(); return; }
        render();   // érvénytelen helynél az eredeti hely áll vissza
        if(c.blocked) document.getElementById('layoutStatus').textContent=blockText(lastBlock);
      };
      g.addEventListener('pointerup',done);
      g.addEventListener('keydown',e=>{
        const id=g.getAttribute('data-drag'), step=e.shiftKey?1:10, dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
        if(e.key==='Enter'||e.key===' '){ e.preventDefault(); state.selBlock=state.selBlock===id?null:id; render(); }
        else if(dir){ e.preventDefault(); state.selBlock=id; nudgeSelected(dir[0]*step,dir[1]*step); }
        else if(e.key==='r'||e.key==='R'){ e.preventDefault(); state.selBlock=id; rotateSelected(); }
        else if(e.key==='Escape'&&state.selBlock){ e.preventDefault(); state.selBlock=null; render(); }
      });
      g.addEventListener('pointercancel',()=>{ if(cur) cur.nx=null; done(); render(); });
    });
  }

  let allRooms=false;
  function buildTabs(){
    const rt=document.getElementById('roomtabs');
    // U04: valódi gombok, a kijelölés nem csak színnel (aria-pressed + ✓)
    // Béta: a helyiségek csoportosítva (lakótér · konyha és vizes helyiségek · közlekedő és tároló)
    const RG={living:['Lakótér','Living spaces'],wet:['Konyha és vizes helyiségek','Kitchen & wet rooms'],utility:['Közlekedő és tároló','Hallway & storage']};
    const hint=id=>{ try{ return getSlotsFor(id,state.style).filter(x=>x.role==='required').concat(getSlotsFor(id,state.style)).map(x=>catName(x.id).toLowerCase()).filter((v,i,a)=>a.indexOf(v)===i).slice(0,2).join(', '); }catch(e){ return ''; } };
    const few=['nappali','haloszoba','etkezo','gyerek','dolgozo','eloszoba'], shown=r=>few.includes(r.id)||r.id===state.room;
    const btn=r=>`<button type="button" class="tab room ${state.room===r.id?'sel':''}${shown(r)?'':' is-extra'}" data-r="${r.id}" aria-pressed="${state.room===r.id}">${ROOM_LABEL[r.id][li()]}<span class="tab-h">${escapeHtml(hint(r.id))}</span></button>`;
    rt.innerHTML=Object.keys(RG).map(g=>{ const rs=ROOMS.filter(r=>(RG[r.group]?r.group:'living')===g); return rs.length?`<div class="rgroup"><div class="rglabel">${RG[g][li()]}</div><div class="rgtabs">${rs.map(btn).join('')}</div></div>`:''; }).join('');
    rt.querySelectorAll('.tab').forEach(el=>el.addEventListener('click',()=>{if(state.room===el.dataset.r) return;state.room=el.dataset.r;markStep('size');state.off=new Set();state.selBlock=null;state.budgetLog=null;state.compareSnap=null;restoreNotes=[];render();}));
    rt.classList.toggle('is-all',allRooms);
    const ab=document.getElementById('tzAllRooms'); if(ab){ ab.textContent=t(allRooms?'tzLessRooms':'tzMoreRooms').replace('{n}',ROOMS.length); ab.setAttribute('aria-expanded',String(allRooms)); ab.onclick=()=>{ allRooms=!allRooms; buildTabs(); }; }
    const stb=document.getElementById('styletabs');
    const SW={modern:['#D5DCE6','#4B5563','#E8B93E'],skandinav:['#F2F3F5','#C49A6C','#7FB3E0'],minimalista:['#FFFFFF','#9AA3AF','#0A1A33'],japandi:['#E2CDA6','#6B4A32','#4F7D4C'],luxus:['#1B2A4A','#C9A24B','#F6E3AC'],ipari:['#4B5563','#8C6F4E','#D9825B']};
    stb.innerHTML=STYLES.map(s=>{ const c=SW[s.id]||['#F3F6FA','#D5DCE6','#E8B93E']; return `<button type="button" class="tab style-pick ${state.style===s.id?'sel':''}" data-s="${s.id}" aria-pressed="${state.style===s.id}"><span class="st-strip" aria-hidden="true"><i style="background:${c[0]}"></i><i style="background:${c[1]}"></i><i style="background:${c[2]}"></i></span><span class="st-l">${STYLE_LABEL[s.id][li()]}</span><span class="tab-h">${t('sth_'+s.id)||''}</span></button>`; }).join('');
    stb.querySelectorAll('.tab').forEach(el=>el.addEventListener('click',()=>{markStep('style');if(state.style===el.dataset.s){render();return;}state.style=el.dataset.s;state.off=new Set();state.selBlock=null;state.budgetLog=null;state.compareSnap=null;restoreNotes=[];render();}));
  }
  function applyStatic(){
    document.documentElement.lang=state.lang;
    document.querySelectorAll('[data-i18n]').forEach(e=>{ if(e.id==='welcomeTitle') M.setSplitText(e,t(e.dataset.i18n)); else e.textContent=t(e.dataset.i18n); });
    document.querySelectorAll('[data-i18n-html]').forEach(e=>{e.innerHTML=t(e.dataset.i18nHtml);});
    document.querySelectorAll('[data-i18n-ph]').forEach(e=>{e.placeholder=t(e.dataset.i18nPh);});
    { const e=document.getElementById('plannerWord'); if(e) e.textContent=t('planner'); }
    document.getElementById('langBtn').textContent=state.lang==='hu'?'EN':'HU';
    const hb=document.getElementById('houseBtn'); if(hb) hb.textContent=t('houseBtn')+' ('+state.house.length+')';
  }
  // Béta: elit színkombinációk (elit.js) — a falszínt beállítja, a termékek árnyalatát a rangsor veszi figyelembe
  // Béta: személyre szabott indulás (profil.js) — a válaszokból stílus, színkombináció és festék. Csak helyben tárolva.
  const PROF_KEY='dreamr-profil';
  let profile=null; try{ profile=JSON.parse(localStorage.getItem(PROF_KEY)||'null'); }catch(e){}
  function buildProfilCta(){
    const el=document.getElementById('profilCta'), P=window.DRProfil; if(!el||!P) return;
    const done=profile&&profile.answers&&P.complete(profile.answers), sug=done?P.suggest(profile.answers):null;
    el.innerHTML=`<button type="button" class="minibtn profbtn" id="profOpen">${done?t('profRedo'):t('profCta')}</button>`+(sug?`<p class="profwhy"><b>${t('profWhy')}</b> ${sug.why.map(w=>escapeHtml(w[state.lang]||w.hu)).join(' · ')}</p>`:'');
    el.querySelector('#profOpen').onclick=()=>openProfil();
  }
  function openProfil(){
    const ov=document.getElementById('profilOverlay'), P=window.DRProfil; if(!ov||!P) return;
    const ans={...(profile&&profile.answers||{})}, L=x=>escapeHtml(x[state.lang]||x.hu);
    const draw=()=>{
      ov.innerHTML=`<div class="slbox profbox"><div class="slhead"><h3 id="profilTitle">${t('profH')}</h3><button type="button" class="slclose" id="pX" aria-label="${t('slClose')}">✕</button></div><p class="detail-lead">${t('profP')}</p>`
        +P.QUESTIONS.map((q,qi)=>`<fieldset class="profq"><legend>${qi+1}. ${L(q.q)}</legend><div class="profopts">${q.opts.map(o=>`<button type="button" class="profopt${ans[q.id]===o.id?' sel':''}" data-q="${q.id}" data-o="${o.id}" aria-pressed="${ans[q.id]===o.id}"><span aria-hidden="true">${o.i}</span>${L(o.l)}</button>`).join('')}</div></fieldset>`).join('')
        +`<p class="profpriv">${t('profPrivacy')}</p><div class="slbtns"><button type="button" class="pr" id="pGo" ${P.complete(ans)?'':'disabled'}>${t('profGo')}</button><button type="button" class="cl" id="pSkip">${t('profSkip')}</button></div></div>`;
      ov.querySelectorAll('.profopt').forEach(b=>b.onclick=()=>{ ans[b.dataset.q]=b.dataset.o; draw(); ov.querySelector(`.profopt[data-q="${b.dataset.q}"][data-o="${b.dataset.o}"]`)?.focus(); });
      const close=()=>{ ov.style.display='none'; ov.innerHTML=''; if(!profile){ profile={skipped:true}; try{ localStorage.setItem(PROF_KEY,JSON.stringify(profile)); }catch(e){} } };
      ov.querySelector('#pX').onclick=close; ov.querySelector('#pSkip').onclick=close; ov.onclick=e=>{ if(e.target===ov) close(); };
      ov.querySelector('#pGo').onclick=()=>{ if(!P.complete(ans)) return; applyProfile(ans); ov.style.display='none'; ov.innerHTML='';
        openMore('stepStyle'); document.getElementById('stepStyle')?.scrollIntoView({behavior:M.reduced()?'auto':'smooth',block:'start'}); };
    };
    draw(); ov.style.display='flex'; ov.querySelector('.profopt')?.focus();
  }
  function applyProfile(ans){
    const s=window.DRProfil.suggest(ans), E=window.DRElit;
    profile={answers:ans,at:new Date().toISOString()}; try{ localStorage.setItem(PROF_KEY,JSON.stringify(profile)); }catch(e){}
    if(STYLES.some(x=>x.id===s.style)) state.style=s.style;
    const p=E&&E.byId(s.palette); if(p){ state.palette=p.id; if(COLORS.some(c=>c.id===p.wall)) state.color=p.wall; }
    state.paint={...state.paint,line:s.paint};
    markStep('style'); render(); renderGuide();
  }
  const PAL_DEF={wall:'#FAF4EA',main:'#4F7D4C',accent:'#E8B93E'};
  function useCustomPal(){ const E=window.DRElit; if(!E||!state.customPal) return; const p=E.setCustom(state.customPal); if(!p) return;
    state.palette='sajat'; const w=E.nearestWall(state.customPal.wall,COLORS); if(w) state.color=w.id; }
  function buildPalettes(){
    const el=document.getElementById('palettes'), E=window.DRElit; if(!el||!E) return;
    const tab=state.palTab;
    const tabs=`<div class="pal-tabs" role="group" aria-label="${t('palH')}">${[['ajanlott',t('palTabRec')],['sajat',t('palTabOwn')]].map(([id,l])=>`<button type="button" data-ptab="${id}" aria-pressed="${tab===id}" class="${tab===id?'sel':''}">${l}</button>`).join('')}</div>`;
    let body='';
    if(tab==='ajanlott'){
      const card=p=>{ const on=state.palette===p.id;
        return `<button type="button" class="palcard ${on?'sel':''}" data-p="${p.id}" aria-pressed="${on}"><span class="palstrip" aria-hidden="true">${p.parts.map(x=>`<span style="background:${x.hex};flex:${x.w}"></span>`).join('')}</span><span class="palname">${on?'✓ ':''}${escapeHtml(p.name[li()])}</span><span class="palinspo">${escapeHtml(p.inspo[li()])}</span><span class="palparts">${p.parts.map(x=>`<span><i style="background:${x.hex}"></i>${x.w}% · ${escapeHtml(x.l[li()])}</span>`).join('')}</span></button>`; };
      body=`<div class="palgrid">${E.PALETTES.map(card).join('')}<button type="button" class="palcard off ${state.palette?'':'sel'}" data-p="" aria-pressed="${!state.palette}"><span class="palname">${state.palette?'':'✓ '}${t('palOff')}</span></button></div>`;
    } else {
      const c=state.customPal||PAL_DEF, slot=state.palSlot||'wall', on=state.palette==='sajat', w=E.nearestWall(c.wall,COLORS);
      const slots=['wall','main','accent'].map(s=>`<button type="button" class="pal-slot${slot===s?' sel':''}" data-pslot="${s}" aria-pressed="${slot===s}"><span class="pal-sw" style="background:${c[s]}"></span><span><b>${t('palSlot_'+s)}</b><small>${c[s]}</small></span></button>`).join('');
      const fams=E.FAMILIES.map(f=>`<div class="pal-fam"><span class="pal-fn">${escapeHtml(f.name[li()])}</span><span class="pal-shades">${f.shades.map((h,i)=>{ const sel=c[slot].toUpperCase()===h; return `<button type="button" class="pal-shade${sel?' sel':''}" data-shade="${h}" style="background:${h}" aria-pressed="${sel}" aria-label="${escapeHtml(t('palShade').replace('{f}',f.name[li()]).replace('{n}',i+1))}"></button>`; }).join('')}</span></div>`).join('');
      const cn=w?(state.lang==='hu'?w.name:(COLOR_EN[w.id]||w.name)):'—';
      body=`<p class="pal-ownp">${t('palOwnP')}</p><div class="pal-own"><div><div class="pal-slots">${slots}</div><div class="pal-fams">${fams}</div></div>
        <div class="pal-prev" aria-hidden="true" style="background:${c.wall}"><span class="pp-sofa" style="background:${c.main}"></span><span class="pp-back" style="background:${c.main}"></span><span class="pp-pillow" style="background:${c.accent}"></span><span class="pp-lamp" style="background:${c.accent}"></span><span class="pp-rug"></span></div></div>
        <p class="pal-wallnote">${escapeHtml(t('palOwnWall').replace('{x}',cn))}</p>${on?`<p class="pal-on">${t('palOwnOn')}</p>`:`<button type="button" class="minibtn dark" id="palUse">${t('palOwnUse')}</button>`}`;
    }
    el.innerHTML=tabs+body;
    el.querySelectorAll('[data-ptab]').forEach(b=>b.addEventListener('click',()=>{ state.palTab=b.dataset.ptab; if(b.dataset.ptab==='sajat'&&!state.customPal) state.customPal={...PAL_DEF}; render(); el.querySelector(`[data-ptab="${b.dataset.ptab}"]`)?.focus(); }));
    el.querySelectorAll('.palcard').forEach(b=>b.addEventListener('click',()=>{ const id=b.dataset.p||null; if(state.palette===id) return;
      state.palette=id; const p=E.byId(id); if(p&&COLORS.some(c=>c.id===p.wall)) state.color=p.wall;
      state.budgetLog=null; state.compareSnap=null; render(); }));
    el.querySelectorAll('[data-pslot]').forEach(b=>b.addEventListener('click',()=>{ state.palSlot=b.dataset.pslot; render(); el.querySelector(`[data-pslot="${b.dataset.pslot}"]`)?.focus(); }));
    el.querySelectorAll('[data-shade]').forEach(b=>b.addEventListener('click',()=>{ const s=state.palSlot||'wall'; state.customPal={...(state.customPal||PAL_DEF),[s]:b.dataset.shade};
      if(state.palette==='sajat') useCustomPal(); state.budgetLog=null; render(); el.querySelector(`[data-shade="${b.dataset.shade}"]`)?.focus(); }));
    el.querySelector('#palUse')?.addEventListener('click',()=>{ useCustomPal(); state.budgetLog=null; state.compareSnap=null; render(); });
  }
  function renderElite(list,roomArea,furnArea){
    const el=document.getElementById('eliteCheck'), E=window.DRElit; if(!el||!E) return;
    const items=list.map(it=>({id:it.id,category:(CAT.categories[it.id]?it.id:(it.category||it.id)),name:it.name,w:it.w||0,d:it.d||0,qty:qtyFor(it.id),on:!state.off.has(it.id)&&fits(it),product:it}));
    const res=E.check({room:state.room,palette:state.palette,items,roomArea,furnArea}), sc=E.score(res);
    el.innerHTML=`<div class="meter-top"><span>${t('eliteH')}</span><span class="state">${sc==null?'—':sc+'%'}</span></div>`+
      (res.length?`<ul class="elite">${res.map(r=>`<li class="${r.ok?'ok':'no'}"><b>${r.ok?'✓':'•'} ${escapeHtml(r.label[li()])}</b>${r.ok?'':` — ${escapeHtml(r.tip[li()])}`}</li>`).join('')}</ul>`:`<p class="elite-none">${t('eliteNone')}</p>`);
  }
  function buildPalette(){
    const el=document.getElementById('palette');
    const cls=id=>(state.color===id?'sel':'')+(justPicked===id?' just':'');
    const mark=id=>state.color===id?'<span class="sw-check" aria-hidden="true">✓</span>':'';
    let html=COLORS.map(c=>`<button type="button" class="swatch ${cls(c.id)}" data-c="${c.id}" aria-pressed="${state.color===c.id}"><span class="chip" style="background:${c.hex}">${mark(c.id)}</span>${state.lang==='hu'?c.name:(COLOR_EN[c.id]||c.name)}</button>`).join('');
    html+=`<button type="button" class="swatch none ${cls('none')}" data-c="none" aria-pressed="${state.color==='none'}"><span class="chip">${state.color==='none'?'✓':'∅'}</span>${t('noneItem')}</button>`;
    el.innerHTML=html;
    el.querySelectorAll('.swatch').forEach(s=>s.addEventListener('click',()=>{ if(state.color===s.dataset.c) return; state.color=s.dataset.c; justPicked=s.dataset.c; render(); justPicked=null; }));
  }
  let justPicked=null,lastWall=null,pendingSwap=null,pendingFly=null;
  const wallHex=()=>{const c=COLORS.find(x=>x.id===state.color);return c?c.hex:'#ffffff';};
  function buildStoreChips(){
    const el=document.getElementById('storechips'); if(!el) return;
    el.innerHTML=STORES.map(s=>`<button type="button" class="schip ${state.stores.has(s)?'on':''}" data-s="${s}" aria-pressed="${state.stores.has(s)}"${state.stores.has(s)&&state.stores.size===1?` title="${t('lastStore')}"`:''}>${state.stores.has(s)?'✓ ':''}${STORE_LABEL[s]||s.toUpperCase()}</button>`).join('');
    el.querySelectorAll('.schip').forEach(c=>c.addEventListener('click',()=>{ const s=c.dataset.s; if(state.stores.has(s)){ if(state.stores.size>1) state.stores.delete(s); } else state.stores.add(s); render(); }));
  }

  function renderCore(){
    updateTVUI();
    const L=len(),W=wid(),H=hei(),RL=Math.max(L,W)*100,RS=Math.min(L,W)*100,roomArea=(L*W)*10000;
    state.layoutOmit.clear();
    const list=curItems();
    applyStatic();
    { const e=document.getElementById('styleName'); if(e) e.textContent=STYLE_LABEL[state.style][li()]; }
    { const e=document.getElementById('roomName'); if(e) e.textContent=ROOM_LOWER[state.room][li()]; }
    // R06: a listaszűrő CSAK a megjelenítést szűkíti — az összeg, az alaprajz és a 3D minden tételt tartalmaz.
    const q=RECO.fold((state.search||'').trim());
    let hiddenN=0;

    const listEl=document.getElementById('list'); listEl.innerHTML='';
    let furnArea=0,fitCount=0,onCount=0; const drawn=[];
    list.forEach(it=>{
      const ok=fits(it); if(ok) fitCount++;
      const qty=qtyFor(it.id);
      const on=ok&&!state.off.has(it.id);
      if(on&&it.plan) drawn.push(it);
      if(q && !(RECO.fold(it.name).includes(q) || RECO.fold(catName(it.id)).includes(q))){ hiddenN++; return; }
      const badge=ok?(it.fit.rotated?`<span class="badge-rot" title="${t('rotOnlyTitle')}">${t('rotOnly')}</span>`:'')
        :`<span class="badge-nofit">${it.fit.reason==='height'?t('nofitHeight'):t('nofit')}</span>`;
      const roleTag=it.role==='required'?`<span class="role-tag" title="${t('roleRequiredTitle')}">${t('roleRequired')}</span>`:'';
      const lockBtn=`<button type="button" class="lock-btn${it.locked?' is-on':''}" data-lock="${it.id}" aria-pressed="${it.locked}" title="${t('lockTitle')}">${it.locked?''+t('locked'):''+t('lock')}</button>`;
      let swap='',cmp='';
      if(it.optCount>1){
        // R05: a „legolcsóbb” csak a vizsgált, megfelelő termékek közül értendő
        const cheap=it.isCheapest?`<span class="cheap best">${t('cheapestOf').replace('{n}',it.optCount)}</span>`:`<span class="cheap">${t('cheaperPreOf').replace('{n}',it.optCount)}<b>${fmt(it.minPrice)} Ft</b></span>`;
        swap=`<div class="swap"><button type="button" class="sbtn" data-id="${it.id}" data-dir="-1" aria-label="${escapeHtml(t('prevAlt').replace('{cat}',catName(it.id)))}">◀</button><span class="sidx">${it.optIndex+1} / ${it.optCount}</span><button type="button" class="sbtn" data-id="${it.id}" data-dir="1" aria-label="${escapeHtml(t('nextAlt').replace('{cat}',catName(it.id)))}">▶</button>${cheap}<button type="button" class="cmpbtn" data-cmp="${it.id}" aria-expanded="${state.openCmp.has(it.id)}">${t('prices')} (${it.optCount})</button></div>`;
        if(state.openCmp.has(it.id)){
          const rows=it.allowed.map(idx=>({o:it.options[idx],idx})).sort((a,b)=>a.o.price-b.o.price).map(({o,idx})=>{
            const isCur=idx===it.selFull, isBest=o.price===it.minPrice;
            const tag=isCur?`<span class="ct cur">${t('cmpSel')}</span>`:(isBest?`<span class="ct best">${t('cmpCheap')}</span>`:'');
            return `<button type="button" class="cmprow ${isCur?'cur':''}" data-id="${it.id}" data-idx="${idx}" aria-pressed="${isCur}">${storeBadge(o.store)}<span class="cn">${escapeHtml(o.name)}</span>${tag}<span class="cp">${fmt(o.price)} Ft</span></button>`;
          }).join('');
          cmp=`<div class="compare">${rows}</div>`;
        }
      }
      const el=document.createElement('div'); el.className='item'+(on?'':' off');
      const itemColor=finishFor(it);
      // C05: a színválasztó csak a látványterv színét állítja — nem ígér nem létező bolti változatot
      const colorLabel=t('vizColor'), quantityLabel=state.lang==='hu'?'Darab':'Qty';
      const realColor=it.variant&&it.variant.attributes.color.status==='verified'?it.variant.attributes.color.value:null;
      // U02: a látványszín CSAK a terv és a 3D színe; mellette mindig ott a megvehető (bolti) szín vagy annak hiánya
      const vizNote=it.plan?`<span class="viz-note">${realColor?t('vizColorNote').replace('{c}',escapeHtml(realColor)):t('vizColorNoteNone')}</span>`:'';
      const sn=it.variant&&it.variant.storeName&&it.variant.storeName.value;
      const variantLine=`<div class="variant-line"><span>${t('variantLbl')}</span> <b>${escapeHtml(sn||it.name)}</b>${it.sku?` · ${t('skuLbl')} ${escapeHtml(it.sku)}`:''}${sn?'':` <span class="muted">(${t('variantUnchecked')})</span>`}</div>`;
      // B01: a darabszám minden tételnél állítható (a bútoroknál a szín is); a megvásárolandó mennyiséget a költségszámítás adja.
      const colorCtl=it.plan?`<label class="item-color"><span>${colorLabel}</span><input class="furn-color" type="color" aria-label="${escapeHtml(colorLabel+': '+it.name)}" title="${t('vizColorTitle')}" value="${itemColor}" data-id="${it.id}"></label>${vizNote}`:'';
      const controls=`<div class="item-controls">${colorCtl}<div class="quantity-control"><span>${quantityLabel}</span><button type="button" class="qty-btn" data-id="${it.id}" data-step="-1" aria-label="Kevesebb">−</button><b class="qty-value" data-qty-for="${it.id}">${qty}</b><button type="button" class="qty-btn" data-id="${it.id}" data-step="1" aria-label="Több">+</button></div><button type="button" class="detail-btn" data-detail="${it.id}">${t('details')}</button>${lockBtn}</div>`;
      el.innerHTML=`<input type="checkbox" class="chk" ${on?'checked':''} ${ok?'':'disabled'} data-id="${it.id}" aria-label="${escapeHtml(t('includeAria').replace('{name}',catName(it.id)+': '+it.name))}">${productPhoto(it)}<div class="info"><div class="name">${escapeHtml(it.name)}${roleTag}</div><div class="meta"><span class="dims">${dimsText(it)}</span> · ${catName(it.id)} ${storeBadge(it.store)}${badge}</div>${variantLine}${priceNoteHtml(it)}${replaceNoteHtml(it)}${whyHtml(it)}<div class="cost-notes" data-notes-for="${it.id}"></div>${controls}${swap}${cmp}</div><div class="right"><div class="price${isUncertain(it)?' is-uncertain':''}" data-price-for="${it.id}"${isUncertain(it)?` title="${t('pcUncertainTitle')}"`:''}>—</div><div class="unit-price" data-unit-for="${it.id}"></div><a class="buy" href="${escapeHtml(safeUrl(it.url))}" target="_blank" rel="noopener" aria-label="${escapeHtml(t('buyAria').replace('{name}',it.name).replace('{store}',STORE_LABEL[it.store]||it.store))}">${t('buy')}</a></div>`;
      el.querySelector('.product-photo img')?.addEventListener('error',e=>{
        e.currentTarget.hidden=true;
        el.querySelector('.photo-fallback').hidden=false;
        const cap=el.querySelector('.photo-src'); if(cap) cap.hidden=true;   // a „Bolti fotó” címke csak valódi képnél
        console.warn('DREAMR product image unavailable:',it.url);
      },{once:true});
      listEl.appendChild(el);
    });
    // R01: üresen maradt tétel — a választott boltokban nincs megfelelő termék; más bolt nem tölti ki
    missingSlots.forEach(m=>{
      const ex=Object.entries(m.excluded||{}).map(([k,n])=>`${n} ${t('ex_'+k)}`).join(', ');
      const el=document.createElement('div'); el.className='item is-missing';
      el.innerHTML=`<div class="info"><div class="name">${catName(m.id)}${m.role==='required'?`<span class="role-tag">${t('roleRequired')}</span>`:''}</div><div class="missing-note" role="note">${t('missingInStores').replace('{stores}',[...state.stores].map(s=>STORE_LABEL[s]||s).join(', '))}${ex?` <span class="muted">(${t('missingWhy')} ${ex})</span>`:''}${m.role==='required'?` <b>${t('missingRequired')}</b>`:''}</div></div>`;
      listEl.appendChild(el);
    });
    const fnote=document.getElementById('filterNote');
    if(fnote){ fnote.hidden=!q; if(q) fnote.innerHTML=`${t('filterNote').replace('{shown}',list.length-hiddenN).split('{all}').join(list.length)} <button type="button" class="linkbtn" id="filterToCatalog">${t('searchCatalogFor').replace('{q}',escapeHtml(state.search.trim()))}</button>`; }
    // Az elrendezés (layout.js) dönti el, mi fér el: a költség, az alaprajz és a 3D ugyanezt használja.
    const lay=runLayout(L,W,drawn), resolved=lay.placed, placedKinds=new Set(resolved.map(x=>x.productId));
    state.layoutQty={}; resolved.forEach(x=>state.layoutQty[x.productId]=(state.layoutQty[x.productId]||0)+1);
    const rejected=drawn.filter(it=>!placedKinds.has(it.id));
    state.layoutOmit=new Set(rejected.map(it=>it.id));
    drawn.forEach(it=>{ const actual=state.layoutQty[it.id]||0; const qtyEl=listEl.querySelector(`[data-qty-for="${it.id}"]`); if(qtyEl) qtyEl.textContent=actual+' / '+qtyFor(it.id); });
    rejected.forEach(it=>{ const cb=listEl.querySelector(`.chk[data-id="${it.id}"]`); if(cb){cb.checked=false;cb.disabled=true;cb.closest('.item')?.classList.add('off');const meta=cb.closest('.item')?.querySelector('.meta');meta?.querySelector('.badge-rot')?.remove();if(meta&&!meta.querySelector('.badge-nofit'))meta.insertAdjacentHTML('beforeend',` <span class="badge-nofit">${t('nofitSpace')}</span>`);} });

    const photoRect=el=>(el.closest('.item')?.querySelector('.product-photo')||el).getBoundingClientRect();
    listEl.querySelectorAll('.chk').forEach(c=>c.addEventListener('change',()=>{ state.auto.off=state.auto.off.filter(x=>x!==c.dataset.id); if(c.checked){ state.off.delete(c.dataset.id); pendingFly=photoRect(c); } else state.off.add(c.dataset.id); render(); }));
    listEl.querySelectorAll('.furn-color').forEach(c=>c.addEventListener('change',()=>{state.itemColors[c.dataset.id]=c.value;syncFurnitureViews();}));
    labelFurnitureControls(listEl);
    listEl.querySelectorAll('.qty-btn').forEach(b=>b.addEventListener('click',()=>{const id=b.dataset.id,before=qtyFor(id);state.quantity[id]=Math.max(1,Math.min(8,before+(+b.dataset.step)));if(state.quantity[id]>before) M.flyTo(photoRect(b),document.getElementById('navBagBtn'));syncFurnitureViews();}));
    listEl.querySelectorAll('.sbtn').forEach(b=>b.addEventListener('click',()=>{ const id=b.dataset.id,dir=+b.dataset.dir; const slot=getSlots().find(s=>s.id===id); const allowed=allowedIdxs(slot); const cur=selIndex(id); let pos=allowed.indexOf(cur); if(pos<0) pos=0; const next=allowed[(pos+dir+allowed.length)%allowed.length];
      if(isGone(slot.options[cur])&&next!==cur) recordReplacement(id,slot.options[cur],slot.options[next],'gone');
      setSel(id,next,'user'); pendingSwap={id,dir}; render(); }));
    listEl.querySelectorAll('.replace-btn').forEach(b=>b.addEventListener('click',()=>{ const id=b.dataset.id,to=+b.dataset.to; const slot=getSlots().find(s=>s.id===id);
      recordReplacement(id,slot.options[selIndex(id)],slot.options[to],'gone'); setSel(id,to,'user'); pendingSwap={id,dir:1}; render(); }));
    listEl.querySelectorAll('.lock-btn').forEach(b=>b.addEventListener('click',()=>{ const k=keyOf(b.dataset.lock); state.locked.has(k)?state.locked.delete(k):state.locked.add(k); render(); }));
    listEl.querySelectorAll('.why-undo').forEach(b=>b.addEventListener('click',()=>undoPick(b.dataset.undoPick)));
    document.getElementById('filterToCatalog')?.addEventListener('click',()=>openCatalogSearch(state.search.trim()));
    if(pendingSwap){ M.swapIn(listEl.querySelector(`.chk[data-id="${pendingSwap.id}"]`)?.closest('.item'),pendingSwap.dir); pendingSwap=null; }
    listEl.querySelectorAll('.detail-btn').forEach(b=>b.addEventListener('click',()=>openDetails(b.dataset.detail)));
    listEl.querySelectorAll('.cmpbtn').forEach(b=>b.addEventListener('click',()=>{ const id=b.dataset.cmp; state.openCmp.has(id)?state.openCmp.delete(id):state.openCmp.add(id); render(); }));
    listEl.querySelectorAll('.cmprow').forEach(r=>r.addEventListener('click',()=>{ const id=r.dataset.id,to=+r.dataset.idx,slot=getSlots().find(s=>s.id===id),cur=selIndex(id);
      if(isGone(slot.options[cur])&&to!==cur) recordReplacement(id,slot.options[cur],slot.options[to],'gone');
      setSel(id,to,'user'); render(); }));

    // B05: egyetlen költségszámítás — a lista, az összegzés és minden más felület ebből dolgozik.
    const cost=currentCost(); lastCost=cost;
    onCount=cost.lines.reduce((a,l)=>a+l.requested,0);
    resolved.forEach(it=>{if(!it.rug) furnArea+=it.w*it.d;});
    list.forEach(it=>{
      // kikapcsolt / be nem férő tétel: ugyanazzal a számítással, csak a végösszegen kívül
      const l=costLine(cost,it.id)||DRPricing.line(costInput(it),cost.mode);
      const pe=listEl.querySelector(`[data-price-for="${it.id}"]`); if(pe) pe.textContent=l.total!=null?fmt(l.total)+' Ft':t('costNoPrice');
      const ue=listEl.querySelector(`[data-unit-for="${it.id}"]`); if(ue) ue.textContent=l.units>1&&l.unitPrice!=null?fmt(l.unitPrice)+' Ft / '+unitWord(l.unit):'';
      const ne=listEl.querySelector(`[data-notes-for="${it.id}"]`); if(ne) ne.innerHTML=costNotesHtml(l,cost.accessories.filter(a=>a.for===it.id));
      ne?.closest('.item')?.classList.toggle('is-partial',cost.accessories.some(a=>a.for===it.id));
    });
    // R03–R04: ami nem fért el (okkal), és ahol kevés a használati hely — jól látható, nem csendes
    const name=id=>catName(String(id).split('~')[0]);
    const lines=[];
    if(lay.unplaced.length){ const g={}; lay.unplaced.forEach(u=>{ const k=u.productId+'|'+u.reason; g[k]=g[k]||{id:u.productId,reason:u.reason,n:0}; g[k].n++; });
      lines.push(`<b>${t('layoutOmittedHead')}</b> `+Object.values(g).map(x=>`${catName(x.id)}${x.n>1?' ×'+x.n:''} — ${t('why_'+x.reason)}${list.find(it=>it.id===x.id&&it.role==='required')?` <b class="core-miss">(${t('roleRequired')}!)</b>`:''}`).join('; ')+'. '+t('layoutOmittedTail')); }
    if(lay.warnings.length) lines.push(`<span class="warn-clear"><b>${t('clearHead')}</b> `+lay.warnings.map(w=>t('clear_'+(w.kind in {dchair:1,barstool:1,ochair:1}?'chair':'door')).replace('{what}',name(w.instanceId)).replace('{have}',w.have).replace('{need}',w.need)).join('; ')+'.</span>');
    document.getElementById('layoutStatus').innerHTML=lines.join('<br>');
    const rb=document.getElementById('rotateBtn'); if(rb){ const sel=resolved.find(p=>p.instanceId===state.selBlock); if(!sel) state.selBlock=null; rb.disabled=!sel; rb.textContent=sel?t('rotateSel').replace('{what}',name(sel.instanceId)):t('rotateHint'); }
    syncDoorControls();
    const bl=document.getElementById('budgetLog'); if(bl){ bl.innerHTML=budgetLogHtml();
      bl.querySelectorAll('.log-undo').forEach(b=>b.addEventListener('click',()=>undoChange(+b.dataset.undo)));
      bl.querySelector('#logUndoAll')?.addEventListener('click',undoAll);
      bl.querySelector('#logApply')?.addEventListener('click',()=>{ const log=state.budgetLog; applyChanges(log.changes,log.slots,'budget'); log.applied=true; render(); }); bl.querySelector('#logClose')?.addEventListener('click',()=>{ state.budgetLog=null; render(); }); }
    const paint=computePaint(L,W,H), paintTotal=paint.cost;
    document.getElementById('paintcalc').innerHTML=paint.html; buildPaintLines(); buildPaintMeasure();
    const wall=wallHex(),planEl=document.getElementById('plan');
    planEl.innerHTML=buildPlan(L,W,drawn,wall,lastWall&&lastWall!==wall&&!M.reduced()?lastWall:null);
    lastWall=wall;
    if(!document.body.classList.contains('welcome-mode')) M.markNewBlocks(planEl);
    attachDrag(); syncLayer();
    document.getElementById('wallDot').style.background=wall;
    buildPalette(); buildPalettes(); buildProfilCta(); buildTabs(); buildStoreChips();

    const grand=cost.totals.known;
    M.countTo(document.getElementById('grand'),grand,fmt);
    renderCostSummary(cost);
    M.budgetRing(document.getElementById('budgetRing'),state.budget>0?grand/state.budget:0);
    const bagCount=document.getElementById('navBagCount');
    if(bagCount.textContent!==String(onCount)){ bagCount.textContent=onCount; M.bump(bagCount); }
    document.getElementById('navBagBtn').setAttribute('aria-label',t('bagLabel')+' ('+onCount+')');
    if(pendingFly){ M.flyTo(pendingFly,document.getElementById('navBagBtn')); pendingFly=null; }
    // A04: a végösszegből mennyi a bizonytalan (elavult / nem ellenőrzött / megszűnt) tétel
    let unsure=0,unsureN=0;
    cost.lines.forEach(l=>{ if(!l.units||!l.uncertain||l.total==null) return; unsure+=l.total; unsureN++; });
    const ur=document.getElementById('uncertainRow'); ur.hidden=!unsureN;
    if(unsureN){ document.getElementById('uncertainLabel').textContent=t('pcUncertainSum').replace('{n}',unsureN); document.getElementById('uncertainTotal').textContent='≈ '+fmt(unsure)+' Ft'; }
    document.getElementById('countPill').textContent=onCount+' '+t('on')+' · '+fitCount+'/'+list.length+' '+t('fit');

    const budget=state.budget,within=grand<=budget;
    document.getElementById('autofit').hidden=within||!(budget>0);   // a figyelmeztetés erre a gombra hivatkozik
    document.getElementById('budgetVal').textContent=fmt(budget)+' Ft';
    const bS=document.getElementById('budgetState'),bB=document.getElementById('budgetBar'),bH=document.getElementById('budgetHint');
    bB.style.width=Math.min(budget>0?grand/budget:1,1)*100+'%';
    if(within){bS.textContent=t('fitState');bS.style.background='var(--good-soft)';bS.style.color='var(--good)';bB.style.background='var(--good)';bH.style.color='var(--good)';bH.textContent=t('within')+fmt(budget-grand)+t('within2');}
    else{bS.textContent=t('overState');bS.style.background='var(--bad-soft)';bS.style.color='var(--bad)';bB.style.background='var(--bad)';bH.style.color='var(--bad)';bH.textContent=t('over1')+fmt(grand-budget)+t('over2');}

    const pct=Math.round((roomArea>0?furnArea/roomArea:0)*100);
    let label,col,soft;
    if(pct<30){label=t('fillAiry');col='var(--good)';soft='var(--good-soft)';}
    else if(pct<45){label=t('fillComfy');col='var(--good)';soft='var(--good-soft)';}
    else if(pct<60){label=t('fillTight');col='var(--warn)';soft='var(--warn-soft)';}
    else{label=t('fillCrowd');col='var(--bad)';soft='var(--bad-soft)';}
    document.getElementById('fillPct').textContent=t('floorPct')+pct+t('floorPct2');
    const fs=document.getElementById('fillState'); fs.textContent=label; fs.style.background=soft; fs.style.color=col;
    const fb=document.getElementById('fillBar'); fb.style.width=Math.min(pct,100)+'%'; fb.style.background=col;
    renderElite(list,roomArea,furnArea);
  }

  // U04: újrarajzoláskor a fókusz ugyanarra a vezérlőre kerül vissza (id vagy data-* attribútumok alapján)
  function focusKey(){
    const el=document.activeElement; if(!el||el===document.body||!el.closest('.wrap,.nav')) return null;
    if(el.id) return '#'+CSS.escape(el.id);
    const data=[...el.attributes].filter(a=>a.name.startsWith('data-')&&!['data-x','data-y'].includes(a.name)).map(a=>`[${a.name}="${CSS.escape(a.value)}"]`).join('');
    return data?el.tagName.toLowerCase()+data:null;
  }
  let draftRestored=false, draftTimer=null;
  function render(){
    if(HAZ){ HAZ.render(); return; }
    const fk=focusKey();
    renderCore(); renderPages();
    sizeCheck(); renderGuide(); updateNudge(); if(typeof priceLoadNote==='function') priceLoadNote();
    // T04: mérési pont — az első teljes kirajzolás (a tervező használható); a böngésző teljesítménymérője olvassa
    if(!render.marked){ render.marked=true; try{ performance.mark('dreamr-ready'); }catch(e){} }
    if(typeof renderSiteNotice==='function') renderSiteNotice();   // nyelvváltáskor is a megfelelő nyelvű hirdetmény
    if(fk&&(!document.activeElement||document.activeElement===document.body||!document.activeElement.isConnected)){ const el=document.querySelector(fk); if(el) el.focus({preventScroll:true}); }
    // U05: piszkozat mentése (a bevitt adatok újratöltés után is megmaradnak)
    if(!document.body.classList.contains('welcome-mode')&&!window.__dreamrWiping){ clearTimeout(draftTimer); draftTimer=setTimeout(()=>{ if(window.__dreamrWiping) return; try{ localStorage.setItem(DRAFT_KEY,JSON.stringify(currentConfig())); }catch(e){} },400); }
  }

  // ---- Hat oldal (Bemutató · Tervező · Látvány · Katalógus · Festék · Otthonaim): #/oldal címmel, egyszerre egy látszik ----
  const PAGES=['bemutato','tervezo','latvany','katalogus','festek','otthonaim'];
  function curPage(){ const m=location.hash.match(/^#\/([a-z]+)/); if(m&&PAGES.includes(m[1])) return m[1]; if(/^#c=/.test(location.hash)) return 'latvany'; return document.body.dataset.page||'bemutato'; }
  function go(p){ if(location.hash!=='#/'+p) location.hash='#/'+p; else showPage(p,true); }
  function showPage(p,moved){
    if(!PAGES.includes(p)) p='bemutato';
    document.body.dataset.page=p; navMode(p);
    if(p!=='latvany'&&lvMode==='3d') setLvMode('plan');
    document.querySelectorAll('section.pg').forEach(s=>{ s.hidden=s.dataset.page!==p; });
    document.querySelectorAll('.pg-links a').forEach(a=>{ const on=a.dataset.page===p; a.classList.toggle('sel',on); if(on) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current'); });
    window.scrollTo(0,0);
    if(p==='otthonaim') openHouse(); else render();
    if(moved){ const h=document.querySelector('section.pg[data-page="'+p+'"] h1'); if(h){ h.setAttribute('tabindex','-1'); h.focus({preventScroll:true}); } }
  }
  window.addEventListener('hashchange',()=>{ const m=location.hash.match(/^#\/([a-z]+)/); if(m&&PAGES.includes(m[1])&&!document.body.classList.contains('welcome-mode')) showPage(m[1],true); });
  // oldalon belüli ugrás (pl. a Tervező kérdés-gombjai): görgetés, a cím nem változik
  document.querySelectorAll('section.pg a[href^="#"]:not([href^="#/"])').forEach(a=>a.addEventListener('click',e=>{ const el=document.getElementById(a.getAttribute('href').slice(1)); if(!el) return; e.preventDefault(); openMore(el.id);
    el.scrollIntoView({behavior:M.reduced()?'auto':'smooth',block:'start'}); setTimeout(()=>el.querySelector('button,input,select')?.focus({preventScroll:true}),M.reduced()?0:450); }));
  function savedFlash(ok){ const b=document.getElementById('navSave'); if(!b) return; b.textContent=ok?t('navSaved'):t('saveFailLocal'); b.classList.toggle('is-done',ok); clearTimeout(savedFlash.tm); savedFlash.tm=setTimeout(()=>{ b.classList.remove('is-done'); navMode(curPage()); },2400); }
  // a menü gombja oldalanként a terv szerint: Bemutató — nincs; Otthonaim — Megosztás a családdal; máshol Terv mentése
  function navMode(p){ const b=document.getElementById('navSave'); if(!b||b.classList.contains('is-done')) return; b.hidden=p==='bemutato'; b.textContent=p==='otthonaim'?t(window.matchMedia&&window.matchMedia('(max-width:720px)').matches?'hmShareShort':'hmShareFam'):t('navSave'); }
  document.getElementById('navSave')?.addEventListener('click',()=>{ if(curPage()!=='otthonaim'){ saveRoom(); return; }
    const r=state.house.find(x=>x.id===houseSel)||state.house.find(x=>homeOf(x)===homes.cur); if(!r){ go('tervezo'); return; } loadRoom({...r,noNav:true}); shareRoom(); });
  // napszak: reggel / nappal / este / éjjel — az ég, a nap és a köszönés ehhez igazodik
  function setTod(){ const h=new Date().getHours(), n=h>=5&&h<10?'reggel':h>=10&&h<17?'nappal':h>=17&&h<21?'este':'ejjel'; document.body.dataset.tod=n; const g=document.getElementById('bmGreet'); if(g) g.textContent=t('tod_'+n); }
  setTod(); setInterval(setTod,10*60*1000);
  // Látvány: egy színpad, három nézet (alaprajz · 3D · fotóból) — a terv szerint egy helyen, nem felugró ablakban
  var lvMode='plan', lvPick=null;
  // ---- 3D a terv szerint (jelenet3d.js): sarokból / szemből / felülről, forgatás 45 fokonként ----
  const J3_VIEWS={sarok:[-35,58],szembol:[0,68],felulrol:[0,0]};
  let j3={view:'sarok',rot:-35,tilt:null}, j3Lib=null, j3Ok=null;
  const j3Sky=()=>{ const hr=new Date().getHours(); return hr>=21||hr<5?'#1B2A4A':hr<10?'#DCEBF7':hr<17?'#BFE0F7':'#F4C9A8'; };
  function renderJ3(fromRot){
    const host=document.getElementById('lv3dHost'); if(!host||lvMode!=='3d') return;
    document.querySelectorAll('[data-j3view]').forEach(b=>{ const on=b.dataset.j3view===j3.view; b.classList.toggle('sel',on); b.setAttribute('aria-pressed',String(on)); });
    if(!j3Lib) j3Lib=import('./szoba3d.js?v=dreamr-v34').then(()=>{ j3Ok=true; }).catch(e=>{ console.warn('DREAMR 3D:',e); j3Ok=false; }).then(()=>renderJ3());
    if(j3Ok===null){ if(!host.firstChild) host.innerHTML='<p class="j3-wait" role="status">'+t('j3Wait')+'</p>'; return; }
    if(j3Ok) try{
      const drawn=drawnList(), items=placements3D(len(),wid(),drawn), lay=runLayout(len(),wid(),drawn), ids={curtain:1,cushion:1,vase:1};
      const extras=curItems().filter(it=>ids[it.category]&&!state.off.has(it.id)).map(it=>({kind:it.category,color:finishFor(it)}));
      window.DRSzoba.render(host,{room:lay.room,items,tv:tvScreen(lay.placed),door:lay.door,sel:state.selBlock,wallHex:wallHex(),sky:j3Sky(),extras,rot:j3.rot,tilt:j3.tilt??J3_VIEWS[j3.view][1],label:t('j3Label'),
        onPick:id=>{ state.selBlock=id; render(); },onTurn:(r,ti)=>{ j3.rot=r; j3.tilt=ti; }}); return;
    }catch(e){ console.warn('DREAMR 3D:',e); j3Ok=false; host.innerHTML=''; }
    if(!window.DRJelenet) return;   // tartalék: WebGL nélkül a dobozos nézet
    const L=len(),W=wid(), lay=runLayout(L,W,drawnList()), placed=lay.placed.map(p=>({...p,color:finishFor(drawnList().find(x=>x.id===p.productId))}));
    const scr=tvScreen(lay.placed), RW=Math.max(L,W)*100;
    const tv=scr?{x:scr.cx-scr.w/2,y:scr.mode==='wall'?1:scr.cy-1,w:scr.w,z:scr.mode==='wall'?scr.bottom:scr.bottom+4}:null;
    window.DRJelenet.render(host,{room:{W:RW,D:Math.min(L,W)*100,H:hei()*100},placed,sel:state.selBlock,door:lay.door,wallHex:wallHex(),sky:j3Sky(),rot:j3.rot,tilt:J3_VIEWS[j3.view][1],tv,fromRot});
  }
  document.getElementById('lv3dHost')?.addEventListener('click',e=>{ const f=e.target.closest('[data-j3]'); if(!f) return; state.selBlock=f.dataset.j3; render(); });
  document.querySelectorAll('[data-j3view]').forEach(b=>b.addEventListener('click',()=>{ const from=j3.rot; j3.view=b.dataset.j3view; j3.tilt=null; j3.rot=J3_VIEWS[j3.view][0]; renderJ3(from); }));
  function setLvMode(m){
    lvMode=m;
    document.querySelectorAll('[data-lvmode]').forEach(b=>{ const on=b.dataset.lvmode===m; b.classList.toggle('sel',on); b.setAttribute('aria-selected',String(on)); });
    document.querySelectorAll('#pageLatvany [data-pane]').forEach(p=>{ p.hidden=p.dataset.pane!==m; });
    const h=document.getElementById('lvHint'); if(h) h.textContent=t('lvHint_'+m);
    const ov=document.getElementById('d3Overlay'), host=document.getElementById('lv3dHost');
    if(ov&&ov.classList.contains('is-inline')){ close3D(); ov.classList.remove('is-inline'); document.body.appendChild(ov); }
    if(m==='3d') renderJ3();
    if(m==='photo'&&window.DRFoto&&window.DRFoto.active()) window.DRFoto.refresh();
    renderLv();
  }
  document.querySelectorAll('[data-lvmode]').forEach(b=>b.addEventListener('click',()=>setLvMode(b.dataset.lvmode)));
  document.getElementById('lvPhotoBtn')?.addEventListener('click',()=>document.getElementById('lvPhotoFile')?.click());
  document.getElementById('lvPhotoFile')?.addEventListener('change',e=>{ const f=e.target.files[0]; e.target.value=''; if(f) fotoStart(F=>F.open(f)); });
  document.getElementById('lvSampleBtn')?.addEventListener('click',()=>fotoStart(F=>F.sample()));
  document.getElementById('lvSaveBtn')?.addEventListener('click',saveRoom);
  const ceilStep=d=>{ const el=document.getElementById('hei'); if(!el) return; const v=Math.round((hei()+d)*100)/100; el.value=String(Math.max(2,Math.min(6,v))); el.dispatchEvent(new Event('input',{bubbles:true})); };
  document.getElementById('lvCeilDown')?.addEventListener('click',()=>ceilStep(-0.05));
  document.getElementById('lvRotL')?.addEventListener('click',()=>{ const from=j3.rot; j3.rot-=45; renderJ3(from); });
  document.getElementById('lvRotR')?.addEventListener('click',()=>{ const from=j3.rot; j3.rot+=45; renderJ3(from); });
  document.getElementById('lvCeilUp')?.addEventListener('click',()=>ceilStep(0.05));
  // jobb oszlop: KIVÁLASZTVA kártya + bútorlista árral + a szoba összesen
  function renderLv(){
    const box=document.getElementById('lvFurn'); if(!box||!lastCost) return;
    const tech=state.layer==='tech'&&lvMode==='plan'; box.hidden=tech;
    const hn=document.getElementById('lvHint'); if(hn) hn.textContent=t('lvHint_'+lvMode);
    const tip=document.getElementById('lvTip'); if(tip) tip.textContent=t('lvTip_'+(state.layer==='tech'?'tech':'butor'));
    const cv=document.getElementById('lvCeilVal'); if(cv) cv.textContent=Math.round(hei()*100)+' cm';
    const tot=document.getElementById('lvTotal'); if(tot) tot.textContent=fmt(lastCost.totals.known||0)+' Ft';
    if(tech) return;
    const L=len(),W=wid(), items=curItems(), lay=runLayout(L,W,drawnList()), R=lay.room;
    const lineOf=id=>lastCost.lines.find(l=>l.id===id);
    const placedOf=id=>lay.placed.filter(p=>p.productId===id);
    const probOf=id=>{ const u=lay.unplaced.find(x=>x.productId===id); if(u) return t('why_'+u.reason);
      const w=lay.warnings.find(x=>String(x.instanceId).split('~')[0]===id); if(w) return t('clear_'+(w.kind in {dchair:1,barstool:1,ochair:1}?'chair':'door')).replace('{what}',catName(id)).replace('{have}',w.have).replace('{need}',w.need); return ''; };
    const selP=state.selBlock?lay.placed.find(p=>p.instanceId===state.selBlock):null;
    let cur=selP?selP.productId:lvPick; if(!items.some(it=>it.id===cur)) cur=(items.find(it=>it.plan)||items[0]||{}).id;
    const colorOf=it=>it.plan?finishFor(it):'#E3E7EE';
    const dims=it=>[it.w,it.d,it.h].filter(x=>x).map(x=>Math.round(x)).join(' × ')+(it.w?' cm':'');
    const where=(it,p)=>{ if(!it.plan) return t('lvNotPlan'); if(!p) return '—'; if(state.pos[keyOf(p.instanceId)]) return t('lvCustom');
      const b=p.box, d={top:b.y,left:b.x,right:R.W-(b.x+p.w),bottom:R.D-(b.y+p.d)}, k=Object.keys(d).sort((x,y)=>d[x]-d[y])[0];
      return d[k]<=25?t('lvAlong').replace('{w}',t('w_'+k).toLowerCase()):t('lvCenter'); };
    const it=items.find(x=>x.id===cur), sel=document.getElementById('lvSel');
    if(sel){ if(!it){ sel.innerHTML='<p class="tz-note">'+t('lvEmpty')+'</p>'; }
      else { const ps=placedOf(it.id), p=selP&&selP.productId===it.id?selP:ps[0], ln=lineOf(it.id), on=!state.off.has(it.id), prob=on?probOf(it.id):'';
        const st=!on?{c:'is-off',x:t('lvOffNote')}:prob?{c:'is-bad',x:prob}:{c:'is-ok',x:p&&state.pos[keyOf(p.instanceId)]?t('lvOkMoved'):t('lvOk')};
        const canMove=!!p&&on;
        sel.innerHTML=thumb(it,'th-l')+'<p class="lv-k">'+t('lvSelK')+'</p><div class="lv-sel-h"><span class="lv-sw" style="background:'+colorOf(it)+'"></span><h2>'+escapeHtml(catName(it.id))+'</h2></div>'
          +'<div class="lv-facts"><div><span>'+t('lvSize')+'</span><b>'+escapeHtml(dims(it))+'</b></div><div><span>'+t('lvWhere')+'</span><b>'+escapeHtml(where(it,p))+'</b></div></div>'
          +'<p class="lv-note">'+storeBadge(it.store)+' '+escapeHtml(it.name)+'</p>'
          +'<div class="lv-status '+st.c+'"><i></i>'+escapeHtml(st.x)+'</div>'
          +(canMove?'<div class="lv-move"><div class="lv-pad" role="group" aria-label="'+t('lvStep')+'"><span></span><button type="button" data-mv="0,-1" aria-label="'+t('lvUp')+'">↑</button><span></span><button type="button" data-mv="-1,0" aria-label="'+t('lvLeft')+'">←</button><button type="button" data-mv="0,1" aria-label="'+t('lvDown')+'">↓</button><button type="button" data-mv="1,0" aria-label="'+t('lvRight')+'">→</button></div><div class="lv-acts"><button type="button" class="lv-turn" id="lvTurn">'+t('lvTurn')+'</button><button type="button" class="lv-orig" id="lvOrig">'+t('lvOrig')+'</button></div></div><p class="lv-small">'+t('lvStep')+'</p>':'')
          +'<div class="lv-more-row">'+(it.optCount>1?'<span class="lv-swap"><button type="button" data-swp="-1" aria-label="'+t('lvSwap')+' ←">◀</button><span>'+t('lvSwap')+' '+(it.optIndex+1)+' / '+it.optCount+'</span><button type="button" data-swp="1" aria-label="'+t('lvSwap')+' →">▶</button></span>':'')
          +'<label class="lv-inc"><input type="checkbox" id="lvInc" '+(on?'checked':'')+'> '+t('lvInclude')+'</label><button type="button" class="linkbtn" id="lvDet">'+t('lvDetails')+'</button></div>'
          +'<div class="lv-price"><span>'+(ln&&ln.total!=null?fmt(ln.total)+' Ft':t('lvNoPrice'))+'</span>'+(safeUrl(it.url)!=='#'?'<a href="'+escapeHtml(safeUrl(it.url))+'" target="_blank" rel="noopener">'+t('lvShop')+'</a>':'')+'</div>';
        const pick=()=>{ if(p&&state.selBlock!==p.instanceId){ state.selBlock=p.instanceId; } };
        sel.querySelectorAll('[data-mv]').forEach(b=>b.addEventListener('click',()=>{ pick(); const [x,y]=b.dataset.mv.split(',').map(Number); nudgeSelected(x*10,y*10); }));
        sel.querySelector('#lvTurn')?.addEventListener('click',()=>{ pick(); rotateSelected(); });
        sel.querySelector('#lvOrig')?.addEventListener('click',()=>{ ps.forEach(q=>{ delete state.pos[keyOf(q.instanceId)]; delete state.rot[keyOf(q.instanceId)]; }); render(); });
        sel.querySelectorAll('[data-swp]').forEach(b=>b.addEventListener('click',()=>{ document.querySelector('#list .sbtn[data-id="'+CSS.escape(it.id)+'"][data-dir="'+b.dataset.swp+'"]')?.click(); }));
        sel.querySelector('#lvInc')?.addEventListener('change',e=>{ state.auto.off=state.auto.off.filter(x=>x!==it.id); if(e.target.checked) state.off.delete(it.id); else state.off.add(it.id); render(); });
        sel.querySelector('#lvDet')?.addEventListener('click',()=>{ document.querySelector('#list .detail-btn[data-detail="'+CSS.escape(it.id)+'"]')?.click(); });
      } }
    const list=document.getElementById('lvList');
    if(list){ list.innerHTML=items.map(x=>{ const ln=lineOf(x.id), on=!state.off.has(x.id), prob=on&&x.plan?probOf(x.id):'';
        return '<button type="button" class="lv-it'+(x.id===cur?' sel':'')+(on?'':' off')+'" data-pick="'+escapeHtml(x.id)+'" aria-pressed="'+(x.id===cur)+'">'+thumb(x,'th-s')+'<span class="lv-rn">'+escapeHtml(catName(x.id))+'<small>'+escapeHtml([storeShort(x.store),dims(x)].filter(Boolean).join(' · '))+'</small></span><i class="lv-dot'+(!x.plan||!on?'':prob?' bad':' ok')+'"></i><span class="lv-rp">'+(on?(ln&&ln.total!=null?fmt(ln.total)+' Ft':'—'):'—')+'</span></button>'; }).join('');
      list.querySelectorAll('[data-pick]').forEach(b=>b.addEventListener('click',()=>{ const id=b.dataset.pick; lvPick=id; const p=placedOf(id)[0]; state.selBlock=p?p.instanceId:null; render(); })); }
  }
  function renderPages(){
    const cost=lastCost; if(!cost) return;
    const L=len(),W=wid(),H=hei(), E=window.DRElit, pal=E&&state.palette?E.byId(state.palette):null;
    const main=pal?pal.parts[1].hex:'#24395E', accent=pal?pal.parts[2].hex:'#E8B93E';
    const mi=document.getElementById('tzMini'); if(mi){ mi.style.setProperty('--tz-main',main); mi.style.setProperty('--tz-accent',accent); }
    const sc=document.getElementById('tzScene'); if(sc){ sc.style.setProperty('--tz-wall',wallHex()); sc.style.setProperty('--tz-main',main); sc.style.setProperty('--tz-accent',accent); }
    const lb=document.getElementById('tzLabel'); if(lb) lb.textContent=ROOM_LABEL[state.room][li()]+' · '+STYLE_LABEL[state.style][li()];
    const fu=document.getElementById('tzFurn'); if(fu) fu.innerHTML=tzFurnSvg(state.room,main,accent);
    const ar=document.getElementById('tzArea'); if(ar){ const wallM2=2*(L+W)*H; ar.innerHTML=t('tzAreaTxt').replace('{a}','<b>'+(L*W).toFixed(1).replace('.',state.lang==='hu'?',':'.')+' m²</b>').replace('{w}','<b>'+wallM2.toFixed(1).replace('.',state.lang==='hu'?',':'.')+' m²</b>'); }
    const items=curItems(), lines=cost.lines.filter(l=>l.units);
    const nl=document.getElementById('tzNowList'); if(nl) nl.innerHTML=lines.length?lines.slice(0,7).map(l=>{ const it=items.find(x=>x.id===l.id)||{}; const dims=it.w&&it.d?it.w+' × '+it.d+' cm':'';
      return '<div class="tz-now-row">'+thumb(it,'th-s')+'<span>'+escapeHtml(catName(l.id))+'<small>'+escapeHtml([storeShort(l.store),dims].filter(Boolean).join(' · '))+'</small></span><span>'+(l.total!=null?fmt(l.total)+' Ft':t('costNoPrice'))+'</span></div>'; }).join('')+(lines.length>7?'<p class="tz-now-more">'+t('tzMore').replace('{n}',lines.length-7)+'</p>':''):'<p class="tz-now-more">'+t('tzEmpty')+'</p>';
    const grand=cost.totals.known||0, tt=document.getElementById('tzNowTotal'); if(tt) tt.textContent=fmt(grand)+' Ft';
    const nn=document.getElementById('tzNowNote'); if(nn){ const b=+state.budget||0; nn.textContent=!b?'':grand<=b?t('tzUnder').replace('{x}',fmt(b-grand)+' Ft'):t('tzOver').replace('{x}',fmt(grand-b)+' Ft'); }
    const bt=document.getElementById('bmTotal'); if(bt) bt.textContent=fmt(grand)+' Ft'+t(cost.totals.hasUnknown?'bmPart':'bmShip');
    // amíg a szállítás egy része ismeretlen, a felirat sem ígér teljes árat
    document.querySelectorAll('[data-sumlabel]').forEach(e=>{ e.textContent=t(cost.totals.hasUnknown?'sumPart':'sumShip'); });
    const nSt=new Set(lines.map(l=>l.store)).size, set=(id,x)=>{ const e=document.getElementById(id); if(e) e.textContent=x; };
    set('tzBarSum',fmt(grand)+' Ft'); set('tzBarN',t('tzBarN').replace('{n}',lines.length).replace('{s}',nSt));
    set('tzMoreNow',[STYLE_LABEL[state.style][li()],pal?pal.name[li()]:'',t('tzBarS').replace('{s}',state.stores.size)].filter(Boolean).join(' · '));
    navMode(curPage()); renderJ3(); renderWalls(L,W,H); renderLv(); renderTiers(); renderStores(); renderCatalog(); if(lvMode==='photo'&&window.DRFoto&&window.DRFoto.active()){ if(renderPages.lang!==state.lang) window.DRFoto.relabel(); else window.DRFoto.refresh(); } renderPages.lang=state.lang; renderBud(); renderMini(L,W);
    const lm=document.getElementById('lvMeta'); if(lm) lm.innerHTML=escapeHtml(ROOM_LABEL[state.room][li()]+' · '+STYLE_LABEL[state.style][li()]+' · '+String(L).replace('.',',')+' × '+String(W).replace('.',',')+' m · '+t('lvCeil')+' '+String(H).replace('.',',')+' m')+'<br><b>'+t('lvCount').replace('{n}',lines.length)+'</b>';
  }
  // Festék oldal: a szoba négy fala kiterítve — a valódi méretekből (pontos mérésnél falanként, nyílásokkal)
  // A három szint a valóban összeállítható szobából számol (festékkel): legolcsóbb megfelelő darabok / a kettő között /
  // a gondozott prémium darabok. A darabszám a katalógusé vagy a felhasználóé — nem az, amit az igazítás csökkentett.
  function budTiers(){
    let lo=0,hi=0; const lux=premiumSlots(), paint=computePaint(len(),wid(),hei()).cost||0;
    const qty=id=>{ const a=state.auto.qty[id]; if(!a||state.quantity[id]!==a.to) return qtyFor(id); const keep=state.quantity; state.quantity={...keep}; if(a.from!=null) state.quantity[id]=a.from; else delete state.quantity[id]; try{ return qtyFor(id); } finally{ state.quantity=keep; } };
    getSlots().forEach(sl=>{ const base=sl.options[defaultIdx(sl)]; if(!base) return;
      const ps=allowedIdxs(sl).map(i=>sl.options[i]).filter(o=>o.price>0&&!isGone(o)&&isVerified(o)&&itemFit(o,sl.id).fits&&RECO.sameUse(o,base)); if(!ps.length) return;
      const pv=lux.get(sl.id)&&lux.get(sl.id).primaryVid, p=ps.find(o=>o.vid===pv), q=qty(sl.id);
      lo+=Math.min(...ps.map(o=>o.price))*q; hi+=Math.max(base.price,p?p.price:0)*q; });
    const r=x=>Math.max(10000,Math.ceil(x/10000)*10000), a=r(lo*1.1+paint), c=Math.max(r(hi*1.1+paint),a+20000); return {takarekos:a,kozep:r((a+c)/2),premium:c};
  }
  function renderBud(){
    const box=document.getElementById('budTiers'); if(!box) return;
    const tiers=budTiers(), cur=Object.keys(tiers).find(k=>tiers[k]===+state.budget)||'';
    box.innerHTML=Object.keys(tiers).map(k=>'<button type="button" class="tab bud'+(k===cur?' sel':'')+'" data-bud="'+k+'" aria-pressed="'+(k===cur)+'">'+t('bud_'+k)+'<span class="tab-h">'+t('budh_'+k)+'</span><span class="tab-v">'+fmt(tiers[k])+' Ft</span></button>').join('');
    box.querySelectorAll('[data-bud]').forEach(b=>b.addEventListener('click',()=>pickTier(b.dataset.bud,budTiers()[b.dataset.bud])));
    const nn=document.getElementById('tzBudNote'); if(nn) nn.textContent=cur?t('budn_'+cur):'';
  }
  function tzFurnSvg(room,main,acc){
    const lt=(hex,t)=>{ const m=/^#([0-9a-f]{6})$/i.exec(hex||''); if(!m) return hex; const n=parseInt(m[1],16); return '#'+[n>>16,(n>>8)&255,n&255].map(v=>Math.round(v+(255-v)*t).toString(16).padStart(2,'0')).join(''); };
    const ml=lt(main,.18), wood='#B98B5E', dk='#0A1A33', white='#FFFFFF';
    const R=(x,y,w,h,f,r,extra)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+(r||0)+'" fill="'+f+'"'+(extra||'')+'/>';
    const S={
      sofa:()=>R(45,84,210,50,main,14)+R(57,52,186,36,ml,12)+R(120,58,28,22,acc,7)+R(158,60,26,20,lt(acc,.3),7)+R(60,134,8,16,dk,2)+R(232,134,8,16,dk,2),
      bed:()=>R(40,40,24,110,wood,6)+R(40,92,230,40,main,8)+R(46,78,222,20,white,8)+R(64,64,56,20,ml,8)+R(126,64,56,20,ml,8)+R(190,84,78,18,acc,6)+R(48,132,8,18,dk,2)+R(258,132,8,18,dk,2),
      kbed:()=>R(70,60,18,90,wood,6)+R(70,98,160,34,main,8)+R(76,86,152,16,white,8)+R(90,72,44,18,acc,8)+R(222,98,10,52,wood,4)+'<circle cx="252" cy="134" r="14" fill="'+lt(acc,.2)+'"/><circle cx="252" cy="134" r="5" fill="'+white+'"/>',
      desk:()=>R(70,74,170,10,wood,3)+R(78,84,8,66,dk,2)+R(224,84,8,66,dk,2)+R(150,84,74,30,ml,4)+R(120,38,58,36,dk,4)+R(124,42,50,28,'#BFE0F7',2)+R(144,74,10,4,dk,1)+R(90,96,44,8,main,4)+R(108,104,8,46,dk,2)+R(92,62,40,36,main,8),
      dining:()=>R(80,80,140,10,wood,3)+R(90,90,8,60,wood,2)+R(202,90,8,60,wood,2)+R(36,70,34,10,main,4)+R(36,40,8,40,main,3)+R(40,80,6,70,dk,2)+R(62,80,6,70,dk,2)+R(230,70,34,10,main,4)+R(256,40,8,40,main,3)+R(232,80,6,70,dk,2)+R(254,80,6,70,dk,2)+'<circle cx="150" cy="70" r="10" fill="'+acc+'"/>',
      kitchen:()=>R(30,70,240,80,main,6)+R(26,62,248,10,ml,3)+R(40,82,66,58,ml,4)+R(117,82,66,58,ml,4)+R(194,82,66,58,ml,4)+R(70,108,8,3,dk,1)+R(146,108,8,3,dk,1)+R(222,108,8,3,dk,1)+R(140,36,30,26,acc,6)+R(60,10,80,28,lt(main,.35),4),
      bath:()=>R(80,90,140,60,main,8)+R(74,80,152,12,white,6)+'<ellipse cx="150" cy="86" rx="40" ry="5" fill="#DCE7EF"/>'+R(146,64,8,18,'#9FB0C8',3)+R(104,2,92,62,'#DCEBF7',30,' stroke="'+white+'" stroke-width="5"')+R(96,104,46,36,ml,4)+R(158,104,46,36,ml,4)+R(232,40,12,90,acc,4),
      wc:()=>'<path d="M120 150 L128 96 H172 L180 150 Z" fill="'+white+'" stroke="#C9D3DE" stroke-width="2"/>'+R(116,60,68,40,white,8,' stroke="#C9D3DE" stroke-width="2"')+'<ellipse cx="150" cy="96" rx="34" ry="8" fill="'+white+'" stroke="#C9D3DE" stroke-width="2"/>'+R(214,60,40,90,main,6)+R(56,30,40,70,acc,4),
      laundry:()=>R(70,60,80,90,white,8,' stroke="#C9D3DE" stroke-width="2"')+'<circle cx="110" cy="108" r="26" fill="#DCEBF7" stroke="#9FB0C8" stroke-width="4"/>'+R(78,66,30,8,main,3)+R(170,40,90,8,wood,2)+R(176,48,8,102,dk,2)+R(246,48,8,102,dk,2)+R(186,20,24,20,acc,4)+R(216,24,22,16,ml,4)+R(180,96,70,8,wood,2),
      hall:()=>R(60,100,140,12,wood,3)+R(66,112,8,38,dk,2)+R(186,112,8,38,dk,2)+R(70,118,120,26,main,4)+R(60,20,150,8,wood,2)+'<path d="M90 28 v14 M130 28 v14 M170 28 v14" stroke="'+dk+'" stroke-width="3"/>'+R(80,42,22,40,acc,8)+R(160,42,20,34,ml,8)+R(226,30,40,120,lt(main,.1),6),
      wardrobe:()=>R(40,20,220,130,main,8)+R(48,28,100,114,ml,4)+R(152,28,100,114,ml,4)+R(140,74,4,18,dk,2)+R(156,74,4,18,dk,2)+R(270,40,20,110,acc,4),
      shelves:()=>R(50,20,200,6,wood,2)+R(50,64,200,6,wood,2)+R(50,108,200,6,wood,2)+R(50,144,200,6,wood,2)+R(46,14,6,136,dk,2)+R(248,14,6,136,dk,2)+R(64,34,30,30,acc,4)+R(100,40,24,24,main,4)+R(160,30,40,34,ml,4)+R(70,80,46,28,main,4)+R(130,84,20,24,acc,4)+R(170,76,60,32,ml,4)+R(60,118,60,26,ml,4)+R(140,122,40,22,acc,4)
    };
    const map={nappali:'sofa',haloszoba:'bed',vendeg:'bed',gyerek:'kbed',dolgozo:'desk',etkezo:'dining',konyha:'kitchen',furdo:'bath',wc:'wc',mosokonyha:'laundry',eloszoba:'hall',gardrob:'wardrobe',spajz:'shelves',tarolo:'shelves'};
    return (S[map[room]]||S.sofa)();
  }
  function renderMini(L,W){
    const sv=document.getElementById('tzMini'); if(!sv) return;
    const a=Math.max(L,W), b=Math.min(L,W), w=188, h=Math.max(70,Math.min(160,188*b/a)), y=16+(160-h)/2;
    sv.innerHTML='<rect x="16" y="'+y+'" width="'+w+'" height="'+h+'" rx="6" fill="#F7F5F0" stroke="#0A1A33" stroke-width="3"/><rect x="70" y="'+(y-6)+'" width="70" height="10" fill="#BFE0F7"/><rect x="30" y="'+(y+h-48)+'" width="96" height="36" rx="10" fill="var(--tz-main,#24395E)"/><rect x="58" y="'+(y+h-82)+'" width="40" height="24" rx="6" fill="var(--tz-accent,#E8B93E)"/><rect x="160" y="'+(y+14)+'" width="30" height="'+Math.max(30,h-40)+'" rx="4" fill="#CFE7CD"/><text x="110" y="'+Math.min(188,y+h+14)+'" text-anchor="middle" font-size="12" font-family="Space Grotesk" fill="#334363">'+String(a).replace('.',state.lang==='hu'?',':'.')+' m</text>';
  }
  function renderBuckets(L,W,H){
    const el=document.getElementById('fsBuckets'), pg=document.getElementById('pageFestek'); if(!el) return;
    const accId=state.paint.accent&&COLORS.some(c=>c.id===state.paint.accent)?state.paint.accent:'char', accHex=(COLORS.find(c=>c.id===accId)||{}).hex||'#6b7178';
    if(pg){ pg.style.setProperty('--fs-main',state.color==='none'?'#F4F3EF':wallHex()); pg.style.setProperty('--fs-acc',accHex); }
    if(state.color==='none'||!PAINTS||!window.DRFestek){ el.innerHTML=''; return; }
    const line=paintLine(), pa=paintArea(L,W,H), F=window.DRFestek, num=x=>x.toFixed(1).replace('.',state.lang==='hu'?',':'.');
    const B=[], add=(label,hex,need,area,cans)=>{ const cap=cans.reduce((s,c)=>s+c.liters*(c.n||c.count||1),0)||need; B.push({label,hex,need,area,level:Math.max(8,Math.min(100,need/cap*100))}); };
    const p=F.plan({L,W,H,line,primer:PAINTS.primer,ceiling:state.paint.ceiling,usePrimer:false,net:pa.net,extra:pa.extra});
    if(p){ add(t('fsBMain'),wallHex(),p.wall.need,p.walls,p.wall.cans||[]); if(p.ceiling) add(t('fsBCeil'),'#FFFFFF',p.ceiling.need,p.ceil,p.ceiling.cans||[]); }
    if(pa.accentNet>0){ const q=F.plan({L,W,H,line,primer:PAINTS.primer,ceiling:false,usePrimer:false,net:pa.accentNet,extra:pa.extra}); if(q) add(t('fsBAcc'),accHex,q.wall.need,pa.accentNet,q.wall.cans||[]); }
    el.innerHTML=B.map(b=>'<div class="fs-bucket"><div class="fs-can"><div class="dd-fill" style="height:'+b.level.toFixed(0)+'%;background:'+b.hex+'"><svg class="dd-wave" viewBox="0 0 160 12" width="160" height="12"><path d="M0 12 Q20 0 40 6 T80 6 T120 6 T160 6 V12Z" fill="'+b.hex+'"/></svg></div></div><p class="fs-bl"><b>'+num(b.need)+'</b><span>'+t('fsLiter')+'</span></p><p class="fs-bs">'+escapeHtml(b.label)+' · '+num(b.area)+' m²</p></div>').join('');
  }
  function renderWalls(L,W,H){
    renderBuckets(L,W,H);
    const box=document.getElementById('fsWalls'); if(!box) return;
    const meta=document.getElementById('fsWallsMeta'); if(meta) meta.textContent=ROOM_LABEL[state.room][li()]+' · '+String(L).replace('.',state.lang==='hu'?',':'.')+' × '+String(W).replace('.',state.lang==='hu'?',':'.')+' m';
    if(state.color==='none'||!window.DRFestek){ box.innerHTML='<p class="tz-note">'+t('fsWallsOff')+'</p>'; return; }
    const F=window.DRFestek, p=state.paint, exact=!!(p.exact&&Array.isArray(p.walls)&&p.walls.length);
    const walls=exact?p.walls.map(w=>({len:w.len/100,h:w.h/100,ops:w.ops||[]})):[L,W,L,W].map(x=>({len:x,h:H,ops:[]}));
    const r=exact?F.exactWalls(p.walls).walls:null, tot=walls.reduce((s,w)=>s+w.len,0)||1, hex=wallHex();
    const num=x=>x.toFixed(2).replace('.',state.lang==='hu'?',':'.');
    const wm=Array.isArray(p.wm)?p.wm:[], acc=p.accent&&COLORS.some(c=>c.id===p.accent)?p.accent:'char', accHex=(COLORS.find(c=>c.id===acc)||{}).hex||'#6b7178';
    box.innerHTML='<p class="fs-tap">'+t('fsTap')+'</p><div class="fs-strip">'+walls.map((w,i)=>{ const m2=exact?r[i].net:w.len*w.h, md=wm[i]||'main', face=md==='off'?'repeating-linear-gradient(45deg,#F7F5F0 0 8px,#ECE7DC 8px 16px)':md==='accent'?accHex:hex;
      const ops=w.ops.filter(o=>o.k==='ablak'||o.k==='ajto').map((o,k)=>{ const wp=Math.min(90,o.w/100/w.len*100), hp=Math.min(100,o.h/100/w.h*100);
        return '<i class="fs-op fs-'+o.k+'" style="width:'+wp.toFixed(1)+'%;height:'+hp.toFixed(1)+'%;left:'+(o.k==='ajto'?62:Math.max(4,20+k*8))+'%;'+(o.k==='ajto'?'bottom:0':'top:18%')+'"></i>'; }).join('');
      return '<button type="button" class="fs-wall is-'+md+'" data-wall="'+i+'" aria-label="'+escapeHtml(t('fsWallAria').replace('{n}',i+1).replace('{m}',t('fsM_'+md)))+'" style="flex:'+w.len.toFixed(2)+' 1 0"><span class="fs-face" style="background:'+face+'">'+ops+'</span><b>'+t('pmWall').replace('{n}',i+1)+'</b><span>'+num(w.len)+' m · '+num(m2)+' m²</span><em>'+t('fsM_'+md)+'</em></button>'; }).join('')+'</div>'
      +'<div class="fs-acc"><span class="fs-acc-k">'+t('fsAccentK')+'</span>'+COLORS.filter(c=>c.id!==state.color).map(c=>'<button type="button" class="fs-accsw'+(c.id===acc?' sel':'')+'" data-acc="'+c.id+'" aria-pressed="'+(c.id===acc)+'" aria-label="'+escapeHtml(state.lang==='hu'?c.name:(COLOR_EN[c.id]||c.name))+'" style="background:'+c.hex+'"></button>').join('')+'</div>'
      +(exact?'':'<p class="tz-note">'+t('fsWallsEst')+'</p>');
    box.querySelectorAll('[data-wall]').forEach(b=>b.onclick=()=>{ const i=+b.dataset.wall, n=walls.length, cur=(Array.isArray(state.paint.wm)?state.paint.wm:[]).slice(0,n); while(cur.length<n) cur.push('main'); cur[i]={main:'accent',accent:'off',off:'main'}[cur[i]]; state.paint={...state.paint,wm:cur,accent:state.paint.accent||acc}; render(); requestAnimationFrame(()=>document.querySelector('#fsWalls [data-wall="'+i+'"]')?.focus()); });
    box.querySelectorAll('[data-acc]').forEach(b=>b.onclick=()=>{ state.paint={...state.paint,accent:b.dataset.acc}; render(); requestAnimationFrame(()=>document.querySelector('#fsWalls [data-acc="'+b.dataset.acc+'"]')?.focus()); });
  }
  // ---- U01: végigvezetés (szoba → stílus → keret → összeállítás → vásárlás) ----
  // a Tervező lenyitható részében lévő lépéshez előbb kinyitjuk
  function openMore(id){ const d=document.getElementById(id)?.closest('details'); if(d) d.open=true; }
  const STEPS=['size','style','budget','paint','list','shop'], STEP_TARGET={size:'stepSize',style:'stepStyle',budget:'stepBudget',paint:'stepPaint',list:'furnitureSection',shop:'summarySection'};
  let guide={done:{},hidden:false};
  try{ guide={done:{},hidden:false,...JSON.parse(localStorage.getItem('dreamr-guide')||'{}')}; }catch(e){}
  const saveGuide=()=>{ try{ localStorage.setItem('dreamr-guide',JSON.stringify(guide)); }catch(e){} };
  function markStep(k){ if(!guide.done[k]){ guide.done[k]=true; saveGuide(); } }
  function renderGuide(){
    const cur=STEPS.find(k=>!guide.done[k]);
    document.querySelectorAll('#steps [data-step]').forEach(a=>{ const k=a.dataset.step, done=!!guide.done[k];
      a.classList.toggle('is-done',done); a.classList.toggle('is-current',k===cur);
      if(k===cur) a.setAttribute('aria-current','step'); else a.removeAttribute('aria-current');
      a.querySelector('.sn').textContent=done?'✓':String(STEPS.indexOf(k)+1);
      a.setAttribute('aria-label',(STEPS.indexOf(k)+1)+'. '+t('step'+k[0].toUpperCase()+k.slice(1))+(done?' — '+t('stepDone'):'')); });
    const g=document.getElementById('stepGuide');
    const restored=draftRestored?`<p class="draft-note">${t('draftRestored')} <button type="button" class="linkbtn" id="draftReset">${t('draftReset')}</button></p>`:'';
    g.innerHTML=restored;   // az öt oldal maga a végigvezetés (Tervező → Látvány → Festék → Otthonaim)
    g.querySelector('#guideNext')?.addEventListener('click',()=>{ markStep(cur); const nx=STEPS.find(k=>!guide.done[k]);
      if(cur==='shop'){ openShopping(); renderGuide(); return; }
      renderGuide(); if(nx){ openMore(STEP_TARGET[nx]); const el=document.getElementById(STEP_TARGET[nx]); el?.scrollIntoView({behavior:M.reduced()?'auto':'smooth',block:'start'}); setTimeout(()=>{ const f=el?.querySelector('button,input,select,a[href]'); f?.focus({preventScroll:true}); },M.reduced()?0:450); } });
    g.querySelector('#guideHide')?.addEventListener('click',()=>{ guide.hidden=true; saveGuide(); renderGuide(); document.getElementById('steps')?.focus?.(); });
    g.querySelector('#draftReset')?.addEventListener('click',()=>{ if(!confirm(t('draftResetConfirm'))) return; try{ localStorage.removeItem(DRAFT_KEY); }catch(e){} location.hash=''; location.reload(); });
  }
  document.querySelectorAll('#steps [data-step]').forEach(a=>a.addEventListener('click',e=>{ const el=document.getElementById(STEP_TARGET[a.dataset.step]); if(!el) return; e.preventDefault(); openMore(el.id);
    el.scrollIntoView({behavior:M.reduced()?'auto':'smooth',block:'start'}); setTimeout(()=>el.querySelector('button,input,select,a[href]')?.focus({preventScroll:true}),M.reduced()?0:450); }));
  // Egy közös tételsor a PDF-hez, a bevásárlólistához és a megosztás összefoglalójához (ugyanabból a számításból).
  function offerLines(cost){
    const items=curItems();
    return cost.lines.filter(l=>l.units).map(l=>{ const o=items.find(x=>x.id===l.id)||{}, v=o.variant||{};
      return {id:l.id,cat:catName(l.id),name:l.name,variant:(v.storeName&&v.storeName.value)||l.name,sku:o.sku||null,store:l.store,url:l.url,
        requested:l.requested,units:l.units,unit:l.unit,pieces:l.pieces,pack:l.pack,extra:l.extra,total:l.total,uncertain:!!(l.uncertain||l.total==null),icon:(META[l.id]||{}).icon||''}; });
  }
  const qtyText=x=>`${x.units} ${unitWord(x.unit)}${x.pack>1?` (${x.pieces} ${t('pieces')})`:''}${x.requested!==x.units*(x.pack||1)&&x.requested!=null?` — ${t('exPlanned')} ${x.requested}`:''}`;
  const shortUrl=u=>{ try{ const x=new URL(u); return x.host.replace(/^www\./,'')+x.pathname.replace(/\/$/,'').slice(0,48)+(x.pathname.length>48?'…':''); }catch(e){ return u; } };
  function conditionsHtml(cost){
    const T=cost.totals, ship=cost.stores.filter(s=>cost.lines.some(l=>l.store===s.store&&l.units)).map(s=>`${STORE_LABEL[s.store]||s.store}: ${shipText(s.shipping)}`);
    const zone=cost.mode==='delivery'?(state.zone?t(state.zone==='A'?'zoneA':'zoneB'):t('zoneUnknown')):null;
    const open=[...cost.unknown.prices.map(p=>t('openPrice').replace('{name}',p.name)),...cost.unknown.accessories.map(a=>`${L10N(a.label)} — ${a.forName}`),
      ...cost.unknown.shipping.map(s=>`${STORE_LABEL[s.store]}: ${t('openShipping')}`),...cost.extras.map(x=>t('openExtra').replace('{name}',x.name).replace('{n}',x.extra))];
    return `<div class="pa-cond"><b>${t('exConditions')}</b><ul>
      <li>${t('exMode')}: ${cost.mode==='pickup'?t('modePickup'):t('modeDelivery')}${zone?' · '+t('zoneLabel')+': '+zone:''}</li>
      <li>${t('exShipping')}: ${ship.join(' · ')||'—'}</li>
      <li>${t('exPriceBasis').replace('{date}',PRICE_DATE)}</li>
      ${T.accessories?`<li>${t('brkAcc')}: ≈ ${fmt(T.accessories)} Ft</li>`:''}
      ${T.paint?`<li>${t('openPaint')}</li>`:''}
      ${open.length?`<li><b>${t('openTitle')}:</b> ${open.map(escapeHtml).join(' · ')}</li>`:''}
    </ul></div>`;
  }
  function printMeta(){
    const now=new Date().toLocaleString(state.lang==='hu'?'hu-HU':'en-GB',{year:'numeric',month:'long',day:'numeric',hour:'2-digit',minute:'2-digit'});
    let link=''; try{ if(typeof LZString!=='undefined') link=makeShareLink(); }catch(e){}
    return {now,link};
  }
  const fmtM=n=>Number(n).toLocaleString(state.lang==='hu'?'hu-HU':'en-GB',{maximumFractionDigits:2});
  function exportOffer(){
    markStep('shop');
    const L=len(),W=wid(),H=hei();
    const styleLabel=STYLE_LABEL[state.style][li()], roomLabel=ROOM_LABEL[state.room][li()];
    const colorName=state.color==='none'?t('exNone'):(state.lang==='hu'?(COLORS.find(c=>c.id===state.color)||{}).name:(COLOR_EN[state.color]||''));
    // B05: ugyanaz a számítás, mint a képernyőn (currentCost) — tételenként a megvásárolandó egységgel
    const cost=lastCost||currentCost(), lines=offerLines(cost), {now,link}=printMeta(); let unsure=0;
    let rows=lines.map(x=>{ const mark=x.uncertain?(unsure++,' *'):'';
      return `<tr><td>${escapeHtml(x.cat)}</td><td><b>${escapeHtml(x.name)}</b><div class="pa-sub">${t('variantLbl')} ${escapeHtml(x.variant)}${x.sku?` · ${t('skuLbl')} ${escapeHtml(x.sku)}`:''}</div><div class="pa-sub"><a href="${escapeHtml(safeUrl(x.url))}">${escapeHtml(shortUrl(x.url))}</a></div></td><td>${STORE_LABEL[x.store]||String(x.store).toUpperCase()}</td><td class="r">${qtyText(x)}</td><td class="r">${x.total!=null?fmt(x.total)+' Ft':t('costNoPrice')}${mark}</td></tr>`; }).join('');
    cost.accessories.forEach(a=>{ rows+=`<tr><td>${t('exAcc')}</td><td>${L10N(a.label)}${a.note?` (${a.note})`:''}${a.known?' — '+escapeHtml(a.ref.name)+`<div class="pa-sub"><a href="${escapeHtml(safeUrl(a.ref.url))}">${escapeHtml(shortUrl(a.ref.url))}</a></div>`:''}</td><td>${a.known?STORE_LABEL[a.ref.store]:'—'}</td><td class="r">${a.known?a.units+' '+unitWord(a.unit):a.need}</td><td class="r">${a.known?'≈ '+fmt(a.total)+' Ft':t('shipUnknown')}</td></tr>`; });
    const T=cost.totals;
    const svg=document.querySelector('#plan svg') ? document.querySelector('#plan').innerHTML : '';
    document.getElementById('printArea').innerHTML=
      `<div class="pa-h">${t('exTitle')}</div>
       <div class="pa-meta">${roomLabel} · ${styleLabel} ${t('exStyle')} · ${fmtM(L)} × ${fmtM(W)} m (${t('belm')} ${fmtM(H)} m) · ${t('exWall')}: ${colorName}<br>${t('exMade')}: ${now} · ${t('exDate')}: ${PRICE_DATE}</div>
       <div class="pa-plan">${svg}</div>
       <table><thead><tr><th>${t('exCat')}</th><th>${t('exProd')}</th><th>${t('exStore')}</th><th class="r">${t('exQty')}</th><th class="r">${t('exPrice')}</th></tr></thead><tbody>${rows}</tbody></table>
       <div class="pa-tot">${t('exFurn')}: <b>${fmt(T.products)} Ft</b>${T.accessories?` &nbsp;·&nbsp; ${t('brkAcc')}: <b>≈ ${fmt(T.accessories)} Ft</b>`:''} &nbsp;·&nbsp; ${t('exPaint')}: <b>≈ ${fmt(T.paint)} Ft</b><br><span class="g">${t('exTotal')}: ${fmt(T.known)} Ft${T.hasUnknown?' '+t('grandPlusUnknown'):''}</span></div>
       ${conditionsHtml(cost)}
       ${link?`<div class="pa-meta pa-link">${t('exPlanLink')} <a href="${escapeHtml(link)}">${t('exPlanLinkText')}</a></div>`:''}
       <div class="pa-meta" style="margin-top:14px;">${unsure?t('pcExportNote')+'<br>':''}${t('exNote')}</div>`;
    window.print();
  }

  ['len','wid','hei'].forEach(id=>document.getElementById(id).addEventListener('input',render));
  document.querySelectorAll('.preset').forEach(b=>{ if(b.id==='autofit') return; b.addEventListener('click',()=>{document.getElementById('len').value=b.dataset.l;document.getElementById('wid').value=b.dataset.w;render();}); });
  const bRange=document.getElementById('budgetRange'),bNum=document.getElementById('budgetNum');
  bRange.addEventListener('input',()=>{state.budget=+bRange.value;bNum.value=bRange.value;render();});
  bNum.addEventListener('input',()=>{state.budget=+bNum.value||0; if(state.budgetLog&&state.budgetLog.kind==='budget') state.budgetLog=null; bRange.value=Math.min(Math.max(state.budget,+bRange.min),+bRange.max);render();});
  bNum.addEventListener('change',()=>{ if(state.budget>0) autoFit(); });
  document.getElementById('autofit').addEventListener('click',()=>autoFit());
  // U01: a lépés magától „kész”, ha a felhasználó használja (méret, keret, lista)
  document.getElementById('stepSize').addEventListener('change',()=>markStep('size'));
  document.querySelectorAll('#stepSize .preset').forEach(b=>b.addEventListener('click',()=>{ markStep('size'); renderGuide(); }));
  document.getElementById('stepBudget').addEventListener('change',()=>{ markStep('budget'); renderGuide(); });
  document.getElementById('autofit').addEventListener('click',()=>{ markStep('budget'); renderGuide(); });
  document.getElementById('list').addEventListener('click',e=>{ if(e.target.closest('button,input,a,summary')&&!guide.done.list){ markStep('list'); renderGuide(); } });
  document.getElementById('resetLayout').addEventListener('click',()=>{ const pre=state.room+':'+state.style+':'; [state.pos,state.rot].forEach(o=>Object.keys(o).forEach(k=>{ if(k.startsWith(pre)) delete o[k]; })); state.selBlock=null; render(); });
  document.getElementById('exportBtn').addEventListener('click',exportOffer);
  document.getElementById('exportBtn2').addEventListener('click',exportOffer);

  function shoppingGroups(){
    // B05: a bevásárlólista a megvásárolandó egységeket mutatja (nem a tervezett darabot), kiegészítőkkel és szállítással.
    const cost=lastCost||currentCost(), g={};
    offerLines(cost).forEach(x=>{ (g[x.store]=g[x.store]||[]).push({...x,price:x.total||0,unknown:x.total==null}); });
    cost.accessories.filter(a=>a.known).forEach(a=>{ (g[a.ref.store]=g[a.ref.store]||[]).push({icon:'+',url:a.ref.url,name:a.ref.name,cat:L10N(a.label),variant:a.ref.name,sku:null,units:a.units,unit:a.unit,pack:a.pack,pieces:a.pieces,requested:null,price:a.total,acc:true}); });
    const order=[...STORES,...Object.keys(g).filter(s=>!STORES.includes(s))];
    return {groups:order.filter(s=>g[s]).map(s=>({store:s,items:g[s],sub:g[s].reduce((a,x)=>a+x.price,0),shipping:(cost.stores.find(x=>x.store===s)||{}).shipping})), grand:cost.totals.known, cost};
  }
  function openShopping(){
    markStep('shop');
    const {groups,grand,cost}=shoppingGroups();
    let html=`<div class="slbox"><div class="slhead"><h3>${t('slTitle')}</h3><button type="button" class="slclose" id="slX" aria-label="${t('slClose')}">✕</button></div><p class="detail-lead">${t('slLead').replace('{date}',PRICE_DATE).replace('{mode}',cost.mode==='pickup'?t('modePickup'):t('modeDelivery'))}</p>`;
    if(!groups.length) html+=`<p class="empty-state">${t('slEmpty')}</p>`;
    groups.forEach(gr=>{
      html+=`<div class="slstore"><div class="sst"><span>${storeBadge(gr.store)} <span class="muted" style="font-size:12.5px;">${gr.items.length} ${t('slItems')}</span></span><span class="sub">${fmt(gr.sub)} Ft</span></div>`;
      gr.items.forEach(it=>{ html+=`<div class="slitem"><span class="in"><b>${escapeHtml(it.name)}</b><small>${it.acc?escapeHtml(it.cat)+' · ':''}${t('variantLbl')} ${escapeHtml(it.variant)}${it.sku?' · '+t('skuLbl')+' '+escapeHtml(it.sku):''} · ${qtyText(it)}</small></span><span class="ip">${it.unknown?t('costNoPrice'):fmt(it.price)+' Ft'}${it.uncertain&&!it.unknown?' *':''}</span><a href="${escapeHtml(safeUrl(it.url))}" target="_blank" rel="noopener" aria-label="${escapeHtml(t('buyAria').replace('{name}',it.name).replace('{store}',STORE_LABEL[gr.store]||gr.store))}">${t('slOpen')}</a></div>`; });
      if(gr.shipping) html+=`<div class="slitem sl-ship"><span class="in">${cost.mode==='pickup'?t('modePickup'):t('modeDelivery')}</span><span class="ip">${shipText(gr.shipping)}</span><span></span></div>`;
      html+=`</div>`;
    });
    html+=`<div class="slgrand"><span>${t('slTotal')}</span><span>${fmt(grand)} Ft${cost.totals.hasUnknown?' '+t('grandPlusUnknown'):''}</span></div>${cost.lines.some(l=>l.uncertain)?`<p class="muted" style="font-size:12px;">${t('pcExportNote')}</p>`:''}<div class="slbtns"><button type="button" class="pr" id="slPrint">${t('slPrint')}</button><button type="button" class="cl" id="slX2">${t('slClose')}</button></div></div>`;
    const ov=document.getElementById('slOverlay'); ov.innerHTML=html; ov.style.display='flex';
    document.getElementById('slX').onclick=closeShopping;
    document.getElementById('slX2').onclick=closeShopping;
    document.getElementById('slPrint').onclick=printShopping;
    ov.onclick=e=>{ if(e.target===ov) closeShopping(); };
  }
  function closeShopping(){ document.getElementById('slOverlay').style.display='none'; }
  function printShopping(){
    const {groups,grand,cost}=shoppingGroups(), {now,link}=printMeta();
    let rows='';
    groups.forEach(gr=>{ rows+=`<tr><td colspan="3" class="pa-store">${STORE_LABEL[gr.store]||gr.store} — ${fmt(gr.sub)} Ft${gr.shipping?' · '+(cost.mode==='pickup'?t('modePickup'):t('modeDelivery'))+': '+shipText(gr.shipping):''}</td></tr>`;
      gr.items.forEach(it=>{ rows+=`<tr><td><span class="pa-box" aria-hidden="true">☐</span> <b>${escapeHtml(it.name)}</b><div class="pa-sub">${t('variantLbl')} ${escapeHtml(it.variant)}${it.sku?' · '+t('skuLbl')+' '+escapeHtml(it.sku):''}</div><div class="pa-sub"><a href="${escapeHtml(safeUrl(it.url))}">${escapeHtml(shortUrl(it.url))}</a></div></td><td class="r">${qtyText(it)}</td><td class="r">${it.unknown?t('costNoPrice'):fmt(it.price)+' Ft'}${it.uncertain&&!it.unknown?' *':''}</td></tr>`; }); });
    document.getElementById('printArea').innerHTML=`<div class="pa-h">${t('slTitle')}</div><div class="pa-meta">DREAMR · ${ROOM_LABEL[state.room][li()]} · ${t('exMade')}: ${now} · ${t('exDate')}: ${PRICE_DATE}</div><table><thead><tr><th>${t('exProd')}</th><th class="r">${t('exQty')}</th><th class="r">${t('exPrice')}</th></tr></thead><tbody>${rows}</tbody></table><div class="pa-tot"><span class="g">${t('slTotal')}: ${fmt(grand)} Ft${cost.totals.hasUnknown?' '+t('grandPlusUnknown'):''}</span></div>${conditionsHtml(cost)}${link?`<div class="pa-meta pa-link">${t('exPlanLink')} <a href="${escapeHtml(link)}">${t('exPlanLinkText')}</a></div>`:''}`;
    window.print();
  }
  document.getElementById('shopBtn').addEventListener('click',openShopping);

  // ---- 3D NÉZET ----
  function drawnList(){
    const L=len(),W=wid(),RL=Math.max(L,W)*100,RS=Math.min(L,W)*100; const arr=[];
    curItems().forEach(it=>{ const ok=fits(it), on=ok&&!state.off.has(it.id); if(on&&it.plan) arr.push(it); });
    return arr;
  }
  function tvScreen(items){
    if(state.room!=='nappali') return null;
    if(!state.tvPlacement) return null;
    const W=Math.max(len(),wid())*100,H=hei()*100;
    if(state.tvPlacement==='wall') return {cx:W/2,cy:4,w:Math.min(118,W-12),d:5,h:Math.min(68,H/3),bottom:H*0.48,mode:'wall'};
    const stand=items.find(it=>it.productId==='tv');
    if(!stand) return null;
    return {instanceId:stand.instanceId,cx:stand.cx,cy:stand.cy,w:Math.min(118,stand.w),d:5,h:Math.min(68,H-stand.h-6),bottom:stand.h,mode:'stand'};
  }
  // R03: az elrendezés a közös layout.js-ből jön; a 2D-alaprajz, a 3D-nézet, a költség (elhelyezett darabszám)
  // és minden mozgatás ugyanezt az eredményt használja. Gyorsítótár: azonos bemenetre nem számol újra.
  let layoutCache={key:null,val:null};
  function layoutItems(drawn){
    return drawn.map(it=>({id:it.id,plan:it.plan,w:it.w,d:it.d,h:heightOf(it),hKnown:heightOf(it)!=null,wallMounted:wallMountedOf(it),qty:qtyFor(it.id)}));
  }
  function runLayout(L,W,drawn){
    const room=LY.roomBox(L,W,hei()), items=layoutItems(drawn), pre=state.room+':'+state.style+':';
    const pick=o=>Object.fromEntries(Object.entries(o).filter(([k])=>k.startsWith(pre)));
    const key=JSON.stringify([state.room,room,state.door,items,pick(state.pos),pick(state.rot)]);
    if(layoutCache.key===key) return layoutCache.val;
    const r=LY.place({roomType:state.room,room,door:state.door,items,pos:id=>state.pos[keyOf(id)]||null,rot:id=>state.rot[keyOf(id)]??null});
    r.room=room;
    layoutCache={key,val:r};
    return r;
  }
  // a színt a hívás pillanatában adjuk (a szín változása nem érinti az elrendezést)
  function placements3D(L,W,drawn){ return runLayout(L,W,drawn).placed.map(p=>{ const it=drawn.find(x=>x.id===p.productId); return {...p,color:finishFor(it),forma:formaOf(it)}; }); }
  let R3={};
  function close3D(){ if(R3.stop)R3.stop(); if(R3.dom&&R3.onwheel)R3.dom.removeEventListener('wheel',R3.onwheel); R3={}; document.getElementById('d3Overlay').style.display='none'; }
  function labelFurnitureControls(host){
    host.querySelectorAll('.qty-btn').forEach(b=>{
      const less=+b.dataset.step<0,q=qtyFor(b.dataset.id);
      b.disabled=less?q<=1:q>=8;
      b.setAttribute('aria-label',(state.lang==='hu'?(less?'Kevesebb: ':'Több: '):(less?'Fewer: ':'More: '))+catName(b.dataset.id));
    });
    host.querySelectorAll('.three-d-color').forEach(el=>el.setAttribute('aria-label',catName(el.dataset.id)+(state.lang==='hu'?' színe':' colour')));
  }
  function syncFurnitureViews(){
    render();
    if(document.getElementById('d3Overlay').style.display==='flex'){build3DFurnitureControls();refresh3DScene();}
  }
  function build3DFurnitureControls(){
    const host=document.getElementById('threeDFurnitureControls'); if(!host) return;
    const items=curItems().filter(it=>it.plan);
    host.innerHTML=`<div class="three-d-controls-title">${state.lang==='hu'?'Bútorok színe és darabszáma':'Furniture colour and quantity'}</div>`+
      items.map(it=>{const qty=actualQty(it)+' / '+qtyFor(it.id);return `<div class="three-d-control"><span class="three-d-name">${catName(it.id)}</span><input type="color" class="three-d-color" aria-label="${catName(it.id)} színe" data-id="${it.id}" value="${finishFor(it)}"><button type="button" class="qty-btn three-d-qty" data-id="${it.id}" data-step="-1">−</button><b>${qty}</b><button type="button" class="qty-btn three-d-qty" data-id="${it.id}" data-step="1">+</button></div>`;}).join('');
    labelFurnitureControls(host);
    host.querySelectorAll('.three-d-color').forEach(input=>input.addEventListener('change',()=>{state.itemColors[input.dataset.id]=input.value;syncFurnitureViews();}));
    host.querySelectorAll('.three-d-qty').forEach(button=>button.addEventListener('click',()=>{const id=button.dataset.id;state.quantity[id]=Math.max(1,Math.min(8,qtyFor(id)+(+button.dataset.step)));syncFurnitureViews();}));
  }
  function refresh3DScene(){
    const cont=document.getElementById('d3canvas'); if(!cont) return;
    const view=window.HV3D?.getView?.();
    if(R3.stop) R3.stop();
    cont.querySelectorAll('canvas').forEach(canvas=>canvas.remove());
    R3={}; init3D(view);
  }
  function tvInstruction(){
    const screen=tvScreen(placements3D(len(),wid(),drawnList()));
    if(!screen) return 'No television is present. Do not add a screen or TV stand.';
    return screen.mode==='wall'?'The television is attached to the wall. Do not put a television on a cabinet.':'The television rests directly on the placed TV cabinet. Keep it on that cabinet; do not mount it on the wall.';
  }
  function open3D(){
    const ov=document.getElementById('d3Overlay');
    ov.innerHTML=`<div class="slbox" style="max-width:760px;"><div class="slhead"><h3>${t('d3Title')}</h3><button class="slclose" id="d3X">✕</button></div><div id="d3canvas" style="width:100%;height:440px;border-radius:14px;overflow:hidden;background:${document.body.classList.contains('dark')?'#12151b':'#eef1f5'};touch-action:none;"></div><div style="font-size:12.5px;color:var(--muted);margin-top:10px;">${t('d3Hint')}</div><div id="threeDFurnitureControls"></div><div id="d3MoveStatus" role="status" aria-live="polite"></div><div id="aiResult"></div><div class="slbtns">${(FEATURES.ai&&window.HVCloud&&window.HVCloud.enabled)?`<button class="pr" id="aiBtn">${t('aiBtn')}</button>`:''}<button class="cl" id="d3X2">${t('slClose')}</button></div></div>`;
    ov.style.display='flex';
    document.getElementById('d3X').onclick=close3D; document.getElementById('d3X2').onclick=close3D;
    ov.onclick=e=>{ if(e.target===ov) close3D(); };
    build3DFurnitureControls();
    const ab=document.getElementById('aiBtn');
    if(ab) ab.onclick=async()=>{
      if(!window.HVCloud.getUser()){ alert(t('aiLogin')); return; }
      if(!window.HV3D||!window.HV3D.snapshot){ alert(t('d3NoLib')); return; }
      ab.disabled=true; ab.textContent=t('aiWorking');
      try{
        // A 3D nézet aktuális képe + angol prompt a beállításokból
        await window.HV3D.ready; if(!ab.isConnected) return;
        const img=window.HV3D.snapshot();
        const prompt=`Turn this 3D room render into a photorealistic interior design photograph of a ${STYLE_LABEL[state.style][1]} style ${ROOM_LABEL[state.room][1].toLowerCase()}. Keep the exact same camera angle, room shape, wall and floor layout, and keep every piece of furniture in exactly the same position, size and proportion. Do not add, remove, move or resize any object. Walls colour ${wallHex()}. ${tvInstruction()} Furniture finishes and all instance counts must match the source. Realistic materials, soft natural daylight, sharp details, high quality.`;
        const res=await window.HVCloud.aiRender(img,prompt);
        if(res&&res.url&&safeUrl(res.url)!=='#'){
          document.getElementById('aiResult').innerHTML=`<img src="${escapeHtml(res.url)}" style="width:100%;border-radius:14px;margin-top:12px;" alt="AI render">`+(res.remaining!=null?`<div style="font-size:12px;color:var(--muted);margin-top:6px;">${t('aiLeft')} ${res.remaining}</div>`:'');
        }
        else if(res&&res.error==='limit') alert(t('aiLimit'));
        else if(res&&res.error==='auth') alert(t('aiLogin'));
        else alert(t('aiErr')+(res&&res.error?' ['+res.error+(res.detail?': '+String(res.detail).slice(0,300):'')+']':''));
      }catch(e){ alert(t('aiErr')+' ['+e+']'); }
      ab.disabled=false; ab.textContent=t('aiBtn');
    };
    init3D();
    const container=document.getElementById('d3canvas');
    container.style.position='relative';
    const transition=document.createElement('div');
    transition.className='dreamr-transition';
    const preview=document.querySelector('svg.plan').cloneNode(true);
    preview.querySelectorAll('[data-drag]').forEach(g=>g.removeAttribute('data-drag'));
    transition.innerHTML='<div class="transition-plan"></div><div class="transition-brand">DREAM<span>R</span></div><div class="transition-caption"></div><div class="transition-progress"><i></i></div>';
    transition.querySelector('.transition-plan').appendChild(preview);
    transition.querySelector('.transition-caption').textContent=t('transitionCaption');
    container.appendChild(transition);
    if(ab) ab.disabled=true;
    const ready=window.HV3D ? window.HV3D.ready : Promise.resolve();
    Promise.all([ready,new Promise(resolve=>setTimeout(resolve,720))]).then(()=>{
      transition.classList.add('is-leaving');setTimeout(()=>transition.remove(),520);
      if(ab) ab.disabled=false;
    });
  }
  function init3D(view){
    const cont=document.getElementById('d3canvas');
    // Ha a Three.js modul betöltött (viewer3d.js), a valódi 3D nézetet használjuk.
    // Ha nem (pl. nincs internet), automatikusan a régi, beépített canvas-nézet fut.
    if(window.HV3D){
      const L=len(),Wd=wid(),Hh=hei();
      const dispose=window.HV3D.mount(cont,{ view, roomW:Math.max(L,Wd), roomD:Math.min(L,Wd), roomH:Hh,
        wallColor:wallHex(), floorColor:'#cbb48d', items:placements3D(L,Wd,drawnList()), tvScreen:tvScreen(placements3D(L,Wd,drawnList())), onMove:commitPlacement, canMove:(id,cx,cy)=>canPlace(id,cx,cy), onBlocked:()=>{ const m=blockText(lastBlock); document.getElementById('layoutStatus').textContent=m; document.getElementById('d3MoveStatus').textContent=m; } });
      R3={stop:dispose};
      return;
    }
    const Wc=cont.clientWidth||700, Hc=cont.clientHeight||440, dpr=Math.min(window.devicePixelRatio||1,2);
    const cv=document.createElement('canvas'); cv.width=Wc*dpr; cv.height=Hc*dpr; cv.style.width='100%'; cv.style.height='100%'; cv.style.cursor='grab'; cont.appendChild(cv);
    const ctx=cv.getContext('2d'); ctx.scale(dpr,dpr);
    const L=len(),Wd=wid(),Hh=hei(); const RW=Math.max(L,Wd), RD=Math.min(L,Wd);
    const wallHexV=wallHex();
    const boxes=[];
    placements3D(L,Wd,drawnList()).forEach(b=>{ const X=(b.cx-(RW*100)/2)/100, Z=(b.cy-(RD*100)/2)/100, w=b.w/100, d=b.d/100, h=Math.max(b.h,2)/100;
      boxes.push({min:[X-w/2,0,Z-d/2],max:[X+w/2,h,Z+d/2],color:b.color}); });
    const target=[0,Hh*0.35,0];
    let theta=Math.PI*0.72, phi=Math.PI*0.36, radius=Math.max(RW,RD)*1.7+2.5;
    const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
    const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    const nrm=a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l];};
    const shade=(hex,f)=>{ hex=hex.replace('#',''); let r=parseInt(hex.slice(0,2),16),g=parseInt(hex.slice(2,4),16),b=parseInt(hex.slice(4,6),16); return 'rgb('+Math.min(255,r*f|0)+','+Math.min(255,g*f|0)+','+Math.min(255,b*f|0)+')'; };
    function draw(){
      const cam=[target[0]+radius*Math.sin(phi)*Math.cos(theta),target[1]+radius*Math.cos(phi),target[2]+radius*Math.sin(phi)*Math.sin(theta)];
      const fwd=nrm(sub(target,cam)), right=nrm(cross(fwd,[0,1,0])), up=cross(right,fwd), foc=Hc*1.05;
      const proj=p=>{ const r=sub(p,cam), cz=dot(r,fwd); if(cz<=0.05)return null; return [Wc/2+foc*dot(r,right)/cz, Hc/2-foc*dot(r,up)/cz, cz]; };
      const faces=[];
      const quad=(A,B,C,D,color,cull,n)=>{ if(cull){ const c=[(A[0]+C[0])/2,(A[1]+C[1])/2,(A[2]+C[2])/2]; if(dot(n,sub(cam,c))<=0)return; } const q=[proj(A),proj(B),proj(C),proj(D)]; if(q.some(x=>!x))return; faces.push({pts:q,depth:(q[0][2]+q[1][2]+q[2][2]+q[3][2])/4,fill:color}); };
      quad([-RW/2,0,-RD/2],[RW/2,0,-RD/2],[RW/2,0,RD/2],[-RW/2,0,RD/2],shade('#cbb48d',1.0),false,null); // padló
      if(cam[2]>-RD/2) quad([-RW/2,0,-RD/2],[RW/2,0,-RD/2],[RW/2,Hh,-RD/2],[-RW/2,Hh,-RD/2],shade(wallHexV,0.9),false,null);
      if(cam[2]< RD/2) quad([-RW/2,0,RD/2],[RW/2,0,RD/2],[RW/2,Hh,RD/2],[-RW/2,Hh,RD/2],shade(wallHexV,1.0),false,null);
      if(cam[0]>-RW/2) quad([-RW/2,0,-RD/2],[-RW/2,0,RD/2],[-RW/2,Hh,RD/2],[-RW/2,Hh,-RD/2],shade(wallHexV,0.85),false,null);
      if(cam[0]< RW/2) quad([RW/2,0,-RD/2],[RW/2,0,RD/2],[RW/2,Hh,RD/2],[RW/2,Hh,-RD/2],shade(wallHexV,0.95),false,null);
      boxes.forEach(bx=>{ const a=bx.min,b=bx.max,C=bx.color;
        const c0=[a[0],a[1],a[2]],c1=[b[0],a[1],a[2]],c2=[b[0],a[1],b[2]],c3=[a[0],a[1],b[2]],c4=[a[0],b[1],a[2]],c5=[b[0],b[1],a[2]],c6=[b[0],b[1],b[2]],c7=[a[0],b[1],b[2]];
        quad(c4,c5,c6,c7,shade(C,1.18),true,[0,1,0]); quad(c3,c2,c6,c7,shade(C,0.95),true,[0,0,1]); quad(c0,c1,c5,c4,shade(C,0.8),true,[0,0,-1]); quad(c1,c2,c6,c5,shade(C,0.9),true,[1,0,0]); quad(c0,c3,c7,c4,shade(C,0.72),true,[-1,0,0]); });
      faces.sort((A,B)=>B.depth-A.depth);
      ctx.clearRect(0,0,Wc,Hc);
      faces.forEach(f=>{ ctx.beginPath(); ctx.moveTo(f.pts[0][0],f.pts[0][1]); for(let i=1;i<4;i++)ctx.lineTo(f.pts[i][0],f.pts[i][1]); ctx.closePath(); ctx.fillStyle=f.fill; ctx.fill(); ctx.strokeStyle='rgba(0,0,0,.08)'; ctx.lineWidth=0.6; ctx.stroke(); });
    }
    let drag=false,px=0,py=0;
    cv.addEventListener('pointerdown',e=>{drag=true;px=e.clientX;py=e.clientY;cv.setPointerCapture(e.pointerId);cv.style.cursor='grabbing';});
    cv.addEventListener('pointermove',e=>{ if(!drag)return; theta-=(e.clientX-px)*0.01; phi=Math.max(0.12,Math.min(1.45,phi-(e.clientY-py)*0.01)); px=e.clientX;py=e.clientY; draw(); });
    cv.addEventListener('pointerup',()=>{drag=false;cv.style.cursor='grab';}); cv.addEventListener('pointercancel',()=>{drag=false;});
    cv.addEventListener('wheel',e=>{ e.preventDefault(); radius=Math.max(1.6,Math.min(45,radius+e.deltaY*0.01)); draw(); },{passive:false});
    R3={stop:()=>{}}; draw();
  }
  // T04: a 3D-könyvtár (three.js, ~290 KB tömörítve) csak a 3D-nézethez kell — nem a kezdőoldal betöltésekor
  // töltődik, hanem amikor a felhasználó a gomb felé indul (rámutatás, fókusz, érintés) vagy rákattint.
  // Ha nem tölthető be (pl. nincs internet), a beépített egyszerű 3D-nézet fut.
  let lib3D=null;
  function load3D(){
    if(window.HV3D) return Promise.resolve(true);
    if(!lib3D) lib3D=import('./viewer3d.js?v=dreamr-v34').then(()=>!!window.HV3D).catch(e=>{ console.warn('DREAMR 3D:',e); lib3D=null; return false; });
    return lib3D;
  }
  const v3b=document.getElementById('view3dBtn');
  ['pointerenter','focus','touchstart'].forEach(ev=>v3b.addEventListener(ev,()=>{ load3D(); },{once:true,passive:true}));
  v3b.addEventListener('click',()=>{ if(v3b.getAttribute('aria-busy')==='true') return; v3b.setAttribute('aria-busy','true');
    load3D().then(()=>{ v3b.removeAttribute('aria-busy'); open3D(); }); });

  // ---- HÁZAM (mentett szobák) ----
  const LSKEY='homevision_house_v1';
  // S06: a mentett szobák (helyi tár, fájl, felhő) nem megbízható bemenet — minden mező típusellenőrzött, a terv a
  // DRCatalog.sanitizePlan szűrőjén megy át; az értelmezhetetlen rekord kimarad (nem töri el az appot).
  const PLAN_OPTS={styles:STYLES.map(s=>s.id),colors:COLORS.map(c=>c.id)};
  // Több otthon: a lista helyben (nevek), minden mentett szoba a home mezőjével tartozik valahová
  const HOMES_KEY='dreamr-homes';
  let homes={list:[{id:'h1',name:''}],cur:'h1'};
  try{ const s=JSON.parse(localStorage.getItem(HOMES_KEY)||'null'); if(s&&Array.isArray(s.list)&&s.list.length){ const list=s.list.slice(0,20).filter(x=>x&&/^h[0-9a-z]{1,20}$/.test(x.id)).map(x=>({id:x.id,name:typeof x.name==='string'?x.name.replace(/[\u0000-\u001f]/g,'').slice(0,60):''})); if(list.length) homes={list,cur:list.some(x=>x.id===s.cur)?s.cur:list[0].id}; } }catch(e){}
  const saveHomes=()=>{ try{ localStorage.setItem(HOMES_KEY,JSON.stringify(homes)); }catch(e){} };
  const homeOf=r=>homes.list.some(x=>x.id===r.home)?r.home:homes.list[0].id;
  const homeName=hm=>hm.name||t('hmHome')+(homes.list.indexOf(hm)>0?' '+(homes.list.indexOf(hm)+1):'');
  function sanitizeHouseRecord(r){
    if(!r||typeof r!=='object'||!r.config) return null;
    let config; try{ config=CAT.sanitizePlan(r.config,PLAN_OPTS); }catch(e){ return null; }
    const str=(v,m=120)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]/g,'').slice(0,m):'';
    const num=v=>Number.isFinite(+v)?+v:0;
    let snap=null; try{ snap=r.priceSnap?CAT.sanitizePlan({room:config.room,style:config.style,snap:r.priceSnap},PLAN_OPTS).snap||null:null; }catch(e){}
    return {format:'dreamr-room/2',id:/^[a-z0-9]{3,40}$/i.test(r.id)?r.id:'h'+Date.now()+Math.random().toString(36).slice(2,6),
      name:str(r.name,80)||ROOM_LABEL[config.room][0],roomId:config.room,styleLabel:str(r.styleLabel,40),sizeStr:str(r.sizeStr,40),
      total:num(r.total),hasUnknown:!!r.hasUnknown,priceSnap:snap,config,
      items:(Array.isArray(r.items)?r.items:[]).slice(0,200).filter(x=>x&&typeof x==='object').map(x=>({cat:str(x.cat,60),name:str(x.name,200),store:str(x.store,30),price:num(x.price),quantity:num(x.quantity),color:HEX6.test(x.color||'')?x.color:undefined,url:safeUrl(x.url)})),
      home:typeof r.home==='string'&&/^h[0-9a-z]{1,20}$/.test(r.home)?r.home:undefined,
      bought:[...new Set((Array.isArray(r.bought)?r.bought:[]).filter(i=>Number.isInteger(i)&&i>=0&&i<Math.min(200,Array.isArray(r.items)?r.items.length:0)))]};
  }
  function loadHouse(){ try{ const s=localStorage.getItem(LSKEY); if(s){ const arr=JSON.parse(s); state.house=(Array.isArray(arr)?arr:[]).map(sanitizeHouseRecord).filter(Boolean); } }catch(e){ console.warn('DREAMR Házam:',e); } }
  // S04: a mentés eredménye mindig látszik — sikertelen mentés nem kap sikerüzenetet
  let houseSaveState={ok:true,where:'local',at:null,error:null};
  function saveHouse(){
    try{ localStorage.setItem(LSKEY, JSON.stringify(state.house)); houseSaveState={ok:true,where:'local',at:new Date(),error:null}; }
    catch(e){ houseSaveState={ok:false,where:'none',at:null,error:e&&e.name||'error'}; console.error('DREAMR mentés:',e); }
    if(FEATURES.cloud&&window.HVCloud&&window.HVCloud.enabled) window.HVCloud.scheduleSave(state.house);
    return houseSaveState.ok;
  }
  function currentSnapshot(){
    // B05: a mentés ugyanabból a számításból készül, és árpillanatképet is őriz (mikor, mennyi, milyen egységárral).
    const L=len(),W=wid(),H=hei(), cost=lastCost||currentCost(), items=[];
    cost.lines.filter(l=>l.units).forEach(l=>{ const it=curItems().find(x=>x.id===l.id)||{};
      items.push({cat:catName(l.id),name:l.name+' × '+l.units+' '+unitWord(l.unit),store:l.store,price:l.total||0,quantity:l.units,color:finishFor(it),url:l.url}); });
    cost.accessories.filter(a=>a.known).forEach(a=>items.push({cat:L10N(a.label),name:a.ref.name+' × '+a.units+' '+unitWord(a.unit),store:a.ref.store,price:a.total,quantity:a.units,url:a.ref.url}));
    return {items,furn:cost.totals.products,paint:cost.totals.paint,grand:cost.totals.known,hasUnknown:cost.totals.hasUnknown,priceSnap:DRPricing.snapshot(cost),L,W,H};
  }
  function saveRoom(){
    const snap=currentSnapshot(), label=ROOM_LABEL[state.room][li()];
    const n=state.house.filter(r=>r.roomId===state.room).length, name=label+(n>0?(' '+(n+1)):'');
    // C06: verziózott rekord (helyi és felhős mentés egyaránt); a config maga dreamr-plan/2
    state.house.push({ format:'dreamr-room/2', id:'h'+Date.now()+Math.random().toString(36).slice(2,6), name, roomId:state.room, styleLabel:STYLE_LABEL[state.style][li()], sizeStr:snap.L+'×'+snap.W+' m', total:snap.grand, hasUnknown:snap.hasUnknown, items:snap.items, bought:[], priceSnap:snap.priceSnap, home:homes.cur,
      config:currentConfig() });
    const ok=saveHouse(); if(curPage()==='otthonaim') openHouse(); else { render(); savedFlash(ok); }
  }
  // C06: a mentett / megosztott terv betöltéskor a jelenlegi formátumra vezetődik át (DRCatalog.migratePlan).
  // A régi sorszámok a rögzített régi sorrendből azonosítóra fordulnak; ami már nem létezik, arról üzenet szól.
  let restoreNotes=[];
  function migrateConfig(c){
    const m=CAT.migratePlan(c);
    // azonosító, ami létezik, de ebben a szobában már nem választható → szintén jelezzük
    getSlotsFor(m.config.room,m.config.style).forEach(slot=>{ const k=m.config.room+":"+m.config.style+":"+slot.id, v=m.config.sel[k];
      // R06: a keresésből választott, azonos kategóriájú termék is érvényes választás
      if(v&&!slot.options.some(o=>o.vid===v)&&!(CAT.variant(v)&&CAT.variant(v).category===slot.category)){ m.notes.push({key:k,slot:slot.id,code:"notInRoom",was:v}); delete m.config.sel[k]; } });
    return m;
  }
  function loadRoom(r){
    // S06: a terv (link, mentés) előbb a tisztítón megy át — ismeretlen mező és érték nem jut tovább
    let c; try{ c=CAT.sanitizePlan(r.config,PLAN_OPTS); }catch(e){ console.warn('DREAMR terv:',e); restoreNotes=[{code:'brokenLink'}]; render(); return false; }
    r={...r,priceSnap:r.priceSnap?(()=>{ try{ return CAT.sanitizePlan({room:c.room,style:c.style,snap:r.priceSnap},PLAN_OPTS).snap; }catch(e){ return null; } })():null}; document.getElementById('len').value=c.len; document.getElementById('wid').value=c.wid; document.getElementById('hei').value=c.hei; state.room=c.room; state.style=c.style; state.color=c.color; state.palette=c.palette||null; state.customPal=c.customPal||null; if(window.DRElit) window.DRElit.setCustom(state.customPal); if(state.palette==='sajat'&&!(window.DRElit&&window.DRElit.byId('sajat'))) state.palette=null; state.palTab=state.palette==='sajat'?'sajat':'ajanlott'; state.paint={line:"platinum",ceiling:false,primer:true,...(c.paint||{})}; if(!state.paint.line) state.paint.line="platinum"; state.budget=c.budget; state.tvPlacement=c.tvPlacement==='wall'?'wall':'stand'; state.quantity=JSON.parse(JSON.stringify(c.quantity||{})); state.itemColors=JSON.parse(JSON.stringify(c.itemColors||{})); document.getElementById('budgetNum').value=c.budget; document.getElementById('budgetRange').value=Math.min(Math.max(c.budget,100000),1200000); const mig=migrateConfig(c); restoreNotes=mig.notes; state.sel=JSON.parse(JSON.stringify(mig.config.sel)); state.replaced=JSON.parse(JSON.stringify(c.replaced||{})); if(c.fulfillment==='pickup'||c.fulfillment==='delivery') state.fulfillment=c.fulfillment; state.zone=c.zone==='A'||c.zone==='B'?c.zone:state.zone; state.compareSnap=r.priceSnap||c.snap||null; state.off=new Set(c.off||[]); state.stores=new Set(c.stores&&c.stores.length?c.stores.filter(s=>STORES.includes(s)):STORES); if(!state.stores.size) state.stores=new Set(STORES); state.pos=JSON.parse(JSON.stringify(c.pos||{}));
    // 5. szakasz (opcionális mezők — régebbi mentésben hiányoznak, akkor alapérték)
    state.rot=JSON.parse(JSON.stringify(c.rot||{})); state.locked=new Set(c.locked||[]); state.door={...LY.DOOR_DEFAULT,...(c.door||{})}; state.tech=window.DRTech?window.DRTech.sanitize(c.tech):[]; state.techSel=null; state.techTool=null; state.picked=JSON.parse(JSON.stringify(c.picked||{})); state.auto=JSON.parse(JSON.stringify(c.auto||emptyAuto())); state.budgetLog=null; state.selBlock=null;
    closeHouse(); render(); if(curPage()==='otthonaim'&&!r.noNav) go('tervezo'); }
  function closeHouse(){ document.getElementById('houseOverlay').style.display='none'; }
  function printHouseShopping(){
    const g={}; let grand=0; const order=STORES;
    state.house.forEach(r=>r.items.forEach(it=>{ grand+=it.price; (g[it.store]=g[it.store]||[]).push(it); }));
    let rows=''; order.filter(s=>g[s]).forEach(s=>{ const sub=g[s].reduce((a,x)=>a+x.price,0); rows+=`<tr><td colspan="2" style="padding-top:14px;font-weight:800;border-bottom:none;">${STORE_LABEL[s]} — ${fmt(sub)} Ft</td></tr>`; g[s].forEach(it=>{ rows+=`<tr><td>${escapeHtml(it.name)}</td><td class="r">${fmt(+it.price||0)} Ft</td></tr>`; }); });
    document.getElementById('printArea').innerHTML=`<div class="pa-h">${t('houseTitle')} — ${t('slTitle')}</div><div class="pa-meta">DREAMR · ${PRICE_DATE}</div><table><tbody>${rows}</tbody></table><div class="pa-tot"><span class="g">${t('slTotal')}: ${fmt(grand)} Ft</span></div>`;
    window.print();
  }
  // A teljes ház festéklistája a mentett szobákból (festek.js house): festékcsaládonként és színenként összevonva.
  function housePaintHtml(){
    if(!PAINTS||!window.DRFestek) return '';
    const rooms=state.house.map(r=>r.config).filter(c=>c&&c.color&&c.color!=='none').flatMap(c=>withAccent({L:+c.len,W:+c.wid,H:+c.hei,color:c.color,line:(c.paint&&c.paint.line)||'platinum',ceiling:!!(c.paint&&c.paint.ceiling),usePrimer:!c.paint||c.paint.primer!==false,...(c.paint?paintArea(+c.len,+c.wid,+c.hei,c.paint):{})}));
    if(!rooms.length) return `<div class="housepaint"><h4>${t('housePaintH')}</h4><p>${t('houseSaveHint')}</p></div>`;
    const h=window.DRFestek.house(rooms,PAINTS), cname=id=>{ const c=COLORS.find(x=>x.id===id); return c?(state.lang==='hu'?c.name:(COLOR_EN[c.id]||c.name)):id; };
    const rows=h.list.map(g=>{ const label=g.key==='primer'?escapeHtml(PAINTS.primer.name):`${escapeHtml(g.line.name.split(',')[0])} — ${escapeHtml(cname(g.label))}`;
      return `<div class="row"><span>${label}<small> · ${litStr(g.need)} ${t('paintNeed')}</small></span><b>${canStr(g)} · ${fmt(g.cost)} Ft</b></div>`; }).join('');
    return `<div class="housepaint"><h4>${t('housePaintH')}</h4><p>${t('housePaintP')}</p>${rows}<div class="row ptotal"><span>${t('paintCost')}</span><b>${fmt(h.cost)} Ft</b></div></div>`;
  }
  let houseSel=null;
  function openHouse(){
    if(curPage()!=='otthonaim'){ go('otthonaim'); return; }
    const ov=document.getElementById('homesRoot'), H=state.house.filter(r=>homeOf(r)===homes.cur), curHome=homes.list.find(x=>x.id===homes.cur)||homes.list[0];
    if(!H.some(r=>r.id===houseSel)) houseSel=H.length?H[0].id:null;
    const st=houseSaveState, saveMsg=!st.ok?`<p class="save-state is-error" role="alert">${t('saveFailLocal')}</p>`
      :st.at?`<p class="save-state" role="status">${t('saveOkLocal').replace('{t}',st.at.toLocaleTimeString(state.lang==='hu'?'hu-HU':'en-GB',{hour:'2-digit',minute:'2-digit'}))}</p>`:'';
    const prog=r=>{ const n=r.items.length, d=r.bought.length; return {n,d,pct:n?Math.round(d/n*100):0}; };
    const stage=p=>p>=100?['hmStage2','is-done']:p>0?['hmStage1','is-shop']:['hmStage0','is-plan'];
    let body='';
    const stCol={'is-plan':'#EEF6FC','is-shop':'#FBF3DE','is-done':'#EEF6EC'};
    // a ház rajza: két szint, a szobák szélessége az alapterületük arányában
    const top=H.slice(0,Math.ceil(H.length/2)), bot=H.slice(Math.ceil(H.length/2));
    const row=(rs,y,h)=>{ const A=rs.reduce((s,x)=>s+Math.max(4,(+x.config?.len||3)*(+x.config?.wid||3)),0); let x=83;
      return rs.map(x0=>{ const w=(434-3*(rs.length-1))*Math.max(4,(+x0.config?.len||3)*(+x0.config?.wid||3))/A, pp=prog(x0), [,sc]=stage(pp.pct), on=x0.id===houseSel, out='<button type="button" class="hm-room'+(on?' sel':'')+'" data-hsel="'+escapeHtml(x0.id)+'" aria-pressed="'+on+'" aria-label="'+escapeHtml((x0.name||'')+', '+pp.pct+'%')+'" style="left:'+(x/6).toFixed(2)+'%;top:'+(y/4.7).toFixed(2)+'%;width:'+(w/6).toFixed(2)+'%;height:'+(h/4.7).toFixed(2)+'%;background:'+stCol[sc]+'"><span class="hm-rn">'+escapeHtml(x0.name||'')+'</span><span class="hm-rb"><span class="hm-bar"><span style="width:'+pp.pct+'%"></span></span><b>'+pp.pct+'%</b></span></button>'; x+=w+3; return out; }).join(''); };
    const house='<div class="hm-house"><div class="hm-hh"><h2>'+escapeHtml(homeName(curHome))+'</h2><span>'+t('hmTap')+'</span></div><div class="hm-draw"><svg aria-hidden="true" viewBox="0 0 600 470"><circle class="dz-twinkle" cx="530" cy="40" r="26" fill="#F6E3AC" opacity=".9"/><rect x="420" y="36" width="34" height="70" fill="#36507A"/><rect x="414" y="30" width="46" height="10" rx="3" fill="#24395E"/><circle class="hm-smoke" cx="437" cy="22" r="9" fill="#FFFFFF"/><circle class="hm-smoke" cx="437" cy="22" r="9" fill="#FFFFFF" style="animation-delay:-2s"/><circle class="hm-smoke" cx="437" cy="22" r="9" fill="#FFFFFF" style="animation-delay:-4s"/><path d="M60 160 L300 40 L540 160 Z" fill="#24395E"/><path d="M60 160 L300 40 L540 160" fill="none" stroke="#0A1A33" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/><circle cx="300" cy="108" r="22" fill="#BFE0F7" stroke="#FFFFFF" stroke-width="6"/><line x1="300" y1="86" x2="300" y2="130" stroke="#FFFFFF" stroke-width="3"/><line x1="278" y1="108" x2="322" y2="108" stroke="#FFFFFF" stroke-width="3"/><rect x="80" y="160" width="440" height="300" fill="#FFFFFF" stroke="#0A1A33" stroke-width="6"/>'+(bot.length?'<line x1="80" y1="306" x2="520" y2="306" stroke="#0A1A33" stroke-width="6"/>':'')+'<rect x="0" y="456" width="600" height="14" rx="7" fill="#7DB37A"/><g class="hm-sway" style="transform-origin:540px 460px"><path d="M540 460 C536 420 548 380 540 330" fill="none" stroke="#4F7D4C" stroke-width="3"/><ellipse cx="530" cy="420" rx="11" ry="5" fill="#7DB37A" transform="rotate(-30 530 420)"/><ellipse cx="550" cy="390" rx="11" ry="5" fill="#5E9A5B" transform="rotate(30 550 390)"/><ellipse cx="534" cy="360" rx="11" ry="5" fill="#8DB88A" transform="rotate(-30 534 360)"/><circle cx="541" cy="326" r="6" fill="#F2A7B5"/></g><g class="hm-sway" style="transform-origin:40px 460px"><path d="M40 460 C30 430 34 410 26 380 M40 460 C50 430 46 404 56 384" fill="none" stroke="#4F7D4C" stroke-width="3"/><circle cx="26" cy="376" r="9" fill="#F6C97A"/><circle cx="56" cy="380" r="9" fill="#F2A7B5"/></g></svg>'
      +(bot.length?row(top,163,140)+row(bot,309,148):row(top,163,294))+'</div><div class="hm-leg"><span><i style="background:#EEF6FC"></i>'+t('hmLegPlan')+'</span><span><i style="background:#FBF3DE"></i>'+t('hmLegShop')+'</span><span><i style="background:#EEF6EC"></i>'+t('hmLegDone')+'</span><span><i class="is-sel"></i>'+t('hmLegSel')+'</span></div></div>';
    if(!H.length) body='<div class="hm-top">'+house.replace(t('hmTap'),t('hmTapEmpty'))+'<aside class="hm-side"><div class="hm-selcard hm-emptycard"><p class="hm-k">'+t('hmEmptyK')+'</p><h3>'+t('hmEmptyH')+'</h3><p class="hm-empty">'+(state.house.length?t('hmHomeEmpty'):t('homesEmpty'))+'</p><button type="button" class="lv-btn-dark" data-gotz>'+t('hmEmptyBtn')+'</button></div></aside></div>';
    else {
      const all=H.reduce((a,r)=>a+r.items.length,0), done=H.reduce((a,r)=>a+r.bought.length,0), pct=all?Math.round(done/all*100):0;
      const grand=H.reduce((a,r)=>a+(+r.total||0),0), paid=H.reduce((a,r)=>a+r.bought.reduce((s,i)=>s+(+(r.items[i]||{}).price||0),0),0);
      let liters=null; if(PAINTS&&window.DRFestek){ const rooms=H.map(r=>r.config).filter(c=>c&&c.color&&c.color!=='none').flatMap(c=>withAccent({L:+c.len,W:+c.wid,H:+c.hei,color:c.color,line:(c.paint&&c.paint.line)||'platinum',ceiling:!!(c.paint&&c.paint.ceiling),usePrimer:false,...(c.paint?paintArea(+c.len,+c.wid,+c.hei,c.paint):{})}));
        if(rooms.length) liters=window.DRFestek.house(rooms,PAINTS).list.reduce((s,g)=>s+g.need,0); }
      const tiles=`<div class="hm-tiles">
        <div class="hm-tile is-dark"><span class="hm-tl">${t('hmReady')}</span><b>${pct}%</b><span>${t('hmReadyS')}</span><div class="hm-bar"><span style="width:${pct}%"></span></div></div>
        <div class="hm-tile is-gold"><span class="hm-tl">${t('hmCost')}</span><b>${fmt(grand)} Ft</b><span>${t('hmCostS').replace('{a}',fmt(paid)+' Ft').replace('{b}',fmt(Math.max(0,grand-paid))+' Ft')}</span></div>
        <div class="hm-tile is-green"><span class="hm-tl">${t('hmFurn')}</span><b>${done} / ${all}</b><span>${t('hmFurnS')}</span></div>
        <div class="hm-tile is-sky"><span class="hm-tl">${t('hmPaint')}</span><b>${liters!=null?litStr(liters):'—'}</b><span>${t('hmPaintS')}</span></div></div>`;
      const cards=H.map(r=>{ const p=prog(r), [sk,sc]=stage(p.pct), on=r.id===houseSel;
        return `<button type="button" class="hm-card${on?' sel':''}" data-hsel="${escapeHtml(r.id)}" aria-pressed="${on}"><span class="hm-ch"><b>${escapeHtml(r.name||'')}</b><span class="hm-chip ${sc}">${t(sk)}</span></span>
          <span class="hm-bar"><span style="width:${p.pct}%"></span></span><span class="hm-meta"><span>${ROOM_LABEL[r.roomId]?ROOM_LABEL[r.roomId][li()]:escapeHtml(r.roomId)} · ${escapeHtml(r.sizeStr)} · ${t('hmItems').replace('{a}',p.d).replace('{b}',p.n)}</span><span>${fmt(+r.total||0)} Ft</span></span></button>`; }).join('');
      const r=H.find(x=>x.id===houseSel), p=prog(r), C=2*Math.PI*40;
      const list=r.items.length?r.items.map((it,i)=>{ const d=r.bought.includes(i);
        return `<button type="button" class="hm-item${d?' is-done':''}" role="checkbox" aria-checked="${d}" data-buy="${i}" aria-label="${escapeHtml(t('hmBoughtAria').replace('{x}',it.name))}"><span class="hm-box" aria-hidden="true">${d?'✓':''}</span><span class="hm-in"><b>${escapeHtml(it.name)}</b><small>${escapeHtml(it.cat||'')}${it.store?' · '+escapeHtml(STORE_LABEL[it.store]||it.store):''}</small></span><span class="hm-pr">${fmt(+it.price||0)} Ft</span></button>`; }).join(''):`<p class="hm-empty">${t('hmNoItems')}</p>`;
      const roomL=r=>{ const c=r.config||{}; let l=null; if(PAINTS&&window.DRFestek&&c.color&&c.color!=='none'){ try{ l=window.DRFestek.house(withAccent({L:+c.len,W:+c.wid,H:+c.hei,color:c.color,line:(c.paint&&c.paint.line)||'platinum',ceiling:!!(c.paint&&c.paint.ceiling),usePrimer:false,...(c.paint?paintArea(+c.len,+c.wid,+c.hei,c.paint):{})}),PAINTS).list.reduce((s,g)=>s+g.need,0); }catch(e){} } return l; };
      const [sk]=stage(p.pct), lit=roomL(r), techN=Array.isArray(r.config&&r.config.tech)?r.config.tech.length:0;
      const detail='<aside class="hm-side"><div class="hm-selcard"><div class="hm-dh"><svg viewBox="0 0 100 100" width="84" height="84" role="img" aria-label="'+p.pct+'%"><circle cx="50" cy="50" r="40" fill="none" stroke="var(--soft)" stroke-width="10"/><circle cx="50" cy="50" r="40" fill="none" stroke="'+(p.pct>=100?'var(--green)':'var(--gold)')+'" stroke-width="10" stroke-linecap="round" stroke-dasharray="'+(C*p.pct/100).toFixed(1)+' '+C.toFixed(1)+'" transform="rotate(-90 50 50)"/><text x="50" y="57" text-anchor="middle" font-size="24" fill="currentColor" font-family="Instrument Serif, serif">'+p.pct+'%</text></svg>'
        +'<div class="hm-dn"><p class="hm-k">'+t(sk).toUpperCase()+'</p><input class="hname" data-id="'+escapeHtml(r.id)+'" value="'+escapeHtml(r.name||'')+'" aria-label="'+escapeHtml(t('houseNameAria'))+'"><span>'+(ROOM_LABEL[r.roomId]?ROOM_LABEL[r.roomId][li()]:escapeHtml(r.roomId))+' · '+escapeHtml(r.styleLabel)+' · '+escapeHtml(r.sizeStr)+'</span></div></div>'
        +'<div class="hm-facts"><div><span>'+t('hmFactFurn')+'</span><b>'+t('hmBoughtTxt').replace('{a}',p.d).replace('{b}',p.n)+'</b></div><div><span>'+t('hmFactPaint')+'</span><b>'+(lit!=null?litStr(lit):'—')+'</b></div><div><span>'+t('hmFactTech')+'</span><b>'+t('hmTechN').replace('{n}',techN)+'</b></div></div>'
        +'<div class="hm-go"><button type="button" class="pr" data-go="tervezo" data-load="'+escapeHtml(r.id)+'">'+t('hmGoPlan')+'</button><button type="button" data-go="latvany" data-load="'+escapeHtml(r.id)+'">'+t('hmGo3d')+'</button><button type="button" data-go="festek" data-load="'+escapeHtml(r.id)+'">'+t('hmGoPaint')+'</button></div>'
        +'<button type="button" class="hm-del" data-del="'+escapeHtml(r.id)+'">'+t('del')+'</button></div>'
        +'<div class="hm-shop"><p class="hm-k">'+escapeHtml(t('hmShopK').replace('{x}',(r.name||'').toUpperCase()))+'</p><div class="hm-list">'+(r.items.length?list:'<p class="hm-empty">'+t('hmNoItems')+'</p>')+'</div></div></aside>';
      const docs='<section class="hm-docs"><div class="hm-docs-box"><div><h2>'+t('hmDocsH')+'</h2><p>'+t('hmDocsP')+'</p></div><div class="hm-docs-list">'
        +[['1','hShop2'],['2','hPaintDoc'],['3','hTechDoc'],['4','hOfferDoc']].map(([n,id])=>'<button type="button" class="hm-doc" id="'+id+'"><span class="hm-pdf">PDF</span><span class="hm-dt"><b>'+t('hmDoc'+n)+'</b><small>'+t('hmDoc'+n+'s')+'</small></span><span aria-hidden="true">↓</span></button>').join('')+'</div></div></section>';
      body=''+'<div class="hm-top">'+house+detail+'</div>'+tiles+'<section class="hm-rooms"><h2 class="hm-h2">'+t('hmRoomsH')+'</h2><div class="hm-cards">'+cards+'</div></section>'+housePaintHtml()+docs;
    }
    const HICO='<svg aria-hidden="true" viewBox="0 0 40 40" width="40" height="40"><path d="M6 19 L20 7 L34 19" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/><rect x="10" y="18" width="20" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="2.6"/><rect x="17" y="24" width="6" height="10" fill="#E8B93E"/></svg>';
    const homesBar='<div class="hm-homes">'+homes.list.map(hm=>{ const on=hm.id===homes.cur, n=state.house.filter(r=>homeOf(r)===hm.id).length; return '<button type="button" class="hm-homebtn'+(on?' sel':'')+'" data-home="'+hm.id+'" aria-pressed="'+on+'">'+HICO+'<span><b>'+escapeHtml(homeName(hm))+'</b><small>'+t('hmHomeMeta').replace('{n}',n)+'</small></span></button>'; }).join('')+'<button type="button" class="hm-newhome" id="hNewHome">'+t('hmNewHome')+'</button>'+(homes.list.length>1?'<button type="button" class="hm-delhome" id="hDelHome">'+t('hmDelHome')+'</button>':'')+'</div>';
    let html=`<div class="homes-box homes-page">${saveMsg}<p class="detail-lead">${t('houseLocalNote')}</p>${homesBar}${body}`;
    html+=`<div class="slbtns"><button type="button" class="pr" id="hSave">${t('saveRoomBtn')}</button>${H.length?`<button type="button" class="cl" id="hShop">${t('houseShop')}</button>`:''}</div>
      <div class="backup-row"><button type="button" class="linkbtn" id="hExport" ${H.length?'':'disabled'}>${t('backupExport')}</button><label class="linkbtn" tabindex="0" role="button" id="hImportLbl">${t('backupImport')}<input type="file" id="hImport" accept="application/json,.json" hidden></label><span id="hMsg" role="status" aria-live="polite"></span></div></div>`;
    const focusKey=document.activeElement&&ov.contains(document.activeElement)?(document.activeElement.dataset.buy!=null?'[data-buy="'+document.activeElement.dataset.buy+'"]':document.activeElement.dataset.hsel?'[data-hsel="'+CSS.escape(document.activeElement.dataset.hsel)+'"]':null):null;
    ov.innerHTML=html;
    ov.querySelector('#hSave').onclick=saveRoom; const sh=ov.querySelector('#hShop'); if(sh) sh.onclick=printHouseShopping;
    ov.querySelectorAll('[data-hsel]').forEach(b=>b.onclick=()=>{ houseSel=b.dataset.hsel; openHouse(); });
    ov.querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>{ const r=H.find(x=>x.id===houseSel); if(!r) return; const i=+b.dataset.buy; r.bought=r.bought.includes(i)?r.bought.filter(x=>x!==i):r.bought.concat(i); saveHouse(); openHouse(); });
    ov.querySelectorAll('[data-load]').forEach(b=>b.onclick=()=>{ const r=H.find(x=>x.id===b.dataset.load); if(!r) return; loadRoom(r); if(b.dataset.go&&b.dataset.go!=='tervezo') go(b.dataset.go); });
    const d1=ov.querySelector('#hShop2'); if(d1) d1.onclick=printHouseShopping;
    const d2=ov.querySelector('#hPaintDoc'); if(d2) d2.onclick=()=>{ const pa=document.getElementById('printArea'); pa.innerHTML='<div class="pa-h">'+t('housePaintH')+'</div><div class="pa-meta">DREAMR · '+new Date().toLocaleDateString(state.lang==='hu'?'hu-HU':'en-GB')+'</div>'+housePaintHtml(); window.print(); };
    const d3=ov.querySelector('#hTechDoc'); if(d3) d3.onclick=()=>{ const r=H.find(x=>x.id===houseSel); if(!r) return; loadRoom(r); state.layer='tech'; go('latvany'); render(); setTimeout(()=>document.getElementById('techPrint')?.click(),60); };
    const d4=ov.querySelector('#hOfferDoc'); if(d4) d4.onclick=()=>{ const r=H.find(x=>x.id===houseSel); if(!r) return; loadRoom(r); go('latvany'); setTimeout(()=>document.getElementById('exportBtn')?.click(),60); };
    ov.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{ state.house=state.house.filter(x=>x.id!==b.dataset.del); saveHouse(); openHouse(); });
    ov.querySelectorAll('.hname').forEach(inp=>inp.onchange=()=>{ const r=state.house.find(x=>x.id===inp.dataset.id); if(r){ r.name=inp.value.slice(0,80); saveHouse(); openHouse(); } });
    ov.querySelectorAll('[data-gotz]').forEach(b=>b.onclick=()=>go('tervezo'));
    ov.querySelectorAll('[data-home]').forEach(b=>b.onclick=()=>{ homes.cur=b.dataset.home; houseSel=null; saveHomes(); openHouse(); });
    ov.querySelector('#hNewHome').onclick=()=>{ const def=t('hmNewHomeDef').replace('{n}',homes.list.length+1), nm=prompt(t('hmNewHomeAsk'),def); if(nm===null) return; const id='h'+Date.now().toString(36); homes.list.push({id,name:(nm.trim()||def).slice(0,60)}); homes.cur=id; houseSel=null; saveHomes(); openHouse(); };
    const dh=ov.querySelector('#hDelHome'); if(dh) dh.onclick=()=>{ if(!confirm(t('hmDelHomeAsk'))) return; const id=homes.cur; state.house=state.house.filter(r=>homeOf(r)!==id); homes.list=homes.list.filter(x=>x.id!==id); homes.cur=homes.list[0].id; houseSel=null; saveHomes(); saveHouse(); openHouse(); };
    ov.querySelector('#hExport').onclick=exportBackup;
    const imp=ov.querySelector('#hImport'), lbl=ov.querySelector('#hImportLbl');
    lbl.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); imp.click(); } });
    imp.onchange=()=>{ if(imp.files&&imp.files[0]) importBackup(imp.files[0]); };
    if(focusKey){ const f=ov.querySelector(focusKey); if(f) f.focus(); }
    const hb=document.getElementById('houseBtn'); if(hb) hb.textContent=t('houseBtn')+' ('+state.house.length+')';
  }
  
  // S04: biztonsági mentés — fiók nélkül ez a módja, hogy a terv másik eszközre vagy böngészőre átkerüljön
  function exportBackup(){
    const data={format:'dreamr-house-backup/1',exportedAt:new Date().toISOString(),rooms:state.house};
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,1)],{type:'application/json'}));
    const a=document.createElement('a'); a.href=url; a.download='dreamr-hazam-'+new Date().toISOString().slice(0,10)+'.json';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  function importBackup(file){
    const msg=m=>{ const e=document.getElementById('hMsg'); if(e) e.textContent=m; };
    if(file.size>5*1024*1024){ msg(t('backupTooBig')); return; }
    file.text().then(txt=>{
      const d=JSON.parse(txt);   // S06: a fájl nem megbízható — csak a tisztított rekordok kerülnek be
      if(!d||d.format!=='dreamr-house-backup/1'||!Array.isArray(d.rooms)) throw new Error('format');
      const ids=new Set(state.house.map(r=>r.id)), clean=d.rooms.slice(0,200).map(sanitizeHouseRecord).filter(Boolean), add=clean.filter(r=>!ids.has(r.id));
      state.house.push(...add); const ok=saveHouse(); openHouse();
      msg(t('backupImported').replace('{n}',add.length).replace('{skip}',d.rooms.length-add.length)+(ok?'':' '+t('saveFailLocal')));
    }).catch(()=>msg(t('backupBad')));
  }
  document.getElementById('saveRoomBtn').addEventListener('click',saveRoom);
  // ---- S05: „Adatkezelés és helyi adatok” — mi marad az eszközön, ki mit kap, és a törlés ----
  const LOCAL_KEYS=k=>/^(dreamr|homevision)/.test(k)||/^sb-[a-z0-9]+-auth-token/.test(k);
  function openPrivacy(){
    let keys=[]; try{ keys=Object.keys(localStorage).filter(LOCAL_KEYS); }catch(e){}
    const ov=document.getElementById('slOverlay');
    ov.innerHTML=`<div class="slbox privacy-box"><div class="slhead"><h3>${t('privTitle')}</h3><button type="button" class="slclose" id="pvX" aria-label="${t('slClose')}">✕</button></div>
      <p class="detail-lead">${t('privLead')}</p>
      <h4>${t('privLocalH')}</h4><p>${t('privLocal')}</p>
      <h4>${t('privShareH')}</h4><p>${t('privShare')}</p>
      <h4>${t('privThirdH')}</h4><ul>${['privGh','privFonts','privCdn','privStores'].map(k=>`<li>${t(k)}</li>`).join('')}</ul>
      <h4>${t('privNoneH')}</h4><p>${t('privNone')}</p>
      <h4>${t('privDeleteH')}</h4><p>${t('privDelete').replace('{n}',keys.length)}</p>
      <div class="slbtns"><button type="button" class="pr danger" id="pvDel" ${keys.length?'':'disabled'}>${t('privDeleteBtn')}</button><button type="button" class="cl" id="pvX2">${t('slClose')}</button></div>
      <p class="muted" id="pvMsg" role="status" aria-live="polite"></p></div>`;
    ov.style.display='flex';
    const close=()=>{ ov.style.display='none'; }; ov.querySelector('#pvX').onclick=close; ov.querySelector('#pvX2').onclick=close; ov.onclick=e=>{ if(e.target===ov) close(); };
    ov.querySelector('#pvDel').onclick=()=>{
      if(!confirm(t('privDeleteConfirm'))) return;
      clearTimeout(draftTimer); window.__dreamrWiping=true;
      try{ Object.keys(localStorage).filter(LOCAL_KEYS).forEach(k=>localStorage.removeItem(k)); }catch(e){}
      location.hash=''; location.reload();
    };
  }
  document.querySelectorAll('[data-open="privacy"]').forEach(b=>b.addEventListener('click',openPrivacy));
  document.querySelectorAll('[data-goto]').forEach(b=>b.addEventListener('click',()=>go('tervezo')));
  document.getElementById('houseBtn').addEventListener('click',()=>go('otthonaim'));

  // ---- MEGOSZTHATÓ LINK (a szoba állapota a URL #c= részébe kódolva) ----
  function currentConfig(){
    // Egy formátum mentéshez és megosztáshoz; a cserék története (A05) is benne van.
    // C06: verziózott formátum (dreamr-plan/2) — minden tétel változatazonosítóval rögzítve.
    const sel=JSON.parse(JSON.stringify(state.sel));
    getSlots().forEach(slot=>{ const i=selIndex(slot.id); if(i>=0) sel[keyOf(slot.id)]=slot.options[i].vid; });
    return {format:'dreamr-plan/2',room:state.room,style:state.style,palette:state.palette,customPal:state.customPal?{...state.customPal}:null,paint:{...state.paint},len:len(),wid:wid(),hei:hei(),color:state.color,budget:state.budget,tvPlacement:state.tvPlacement,
      fulfillment:state.fulfillment,zone:state.zone,stores:STORES.filter(s=>state.stores.has(s)),
      quantity:{...state.quantity},itemColors:{...state.itemColors},sel,replaced:JSON.parse(JSON.stringify(state.replaced)),off:[...state.off],pos:JSON.parse(JSON.stringify(state.pos)),
      rot:JSON.parse(JSON.stringify(state.rot)),locked:[...state.locked],door:{...state.door},tech:JSON.parse(JSON.stringify(state.tech)),picked:JSON.parse(JSON.stringify(state.picked)),auto:JSON.parse(JSON.stringify(state.auto))};
  }
  function makeShareLink(){
    // A megosztott terv a konfigurációt és egy rövid árpillanatképet visz (URL nélkül, tétel-azonosítóval),
    // így a címzettnél is látszik, ha azóta változott az ár (B05).
    const snap=DRPricing.snapshot(lastCost||currentCost()); snap.lines=snap.lines.map(({url,...l})=>l);
    const encoded=LZString.compressToEncodedURIComponent(JSON.stringify({...currentConfig(),snap}));
    return location.origin+location.pathname+'#c='+encoded;
  }
  function shareRoom(){
    if(typeof LZString==='undefined'){ shareError(); return; } // a tömörítő könyvtár nem töltött be (nincs net)
    const link=makeShareLink(), cost=lastCost||currentCost(), lines=offerLines(cost), L=len(), W=wid();
    const colorName=state.color==='none'?t('exNone'):(state.lang==='hu'?(COLORS.find(c=>c.id===state.color)||{}).name:(COLOR_EN[state.color]||''));
    const ov=document.getElementById('slOverlay');
    ov.innerHTML=`<div class="slbox share-box"><div class="slhead"><h3>${t('shareTitle')}</h3><button type="button" class="slclose" id="shX" aria-label="${t('slClose')}">✕</button></div>
      <p class="detail-lead">${t('shareLead')}</p>
      <ul class="share-what">
        <li>${ROOM_LABEL[state.room][li()]} · ${STYLE_LABEL[state.style][li()]} · ${fmtM(L)} × ${fmtM(W)} m · ${t('exWall')}: ${colorName}</li>
        <li>${t('shareItems').replace('{n}',lines.length)}: ${lines.slice(0,6).map(x=>escapeHtml(x.cat)).join(', ')}${lines.length>6?'…':''}</li>
        <li>${t('shareLayout')}</li>
        <li>${t('shareBudget').replace('{b}',fmt(state.budget)).replace('{total}',fmt(cost.totals.known)).replace('{date}',PRICE_DATE)}</li>
      </ul>
      <p class="share-not">${t('shareNot')}</p>
      <label class="share-link"><span>${t('shareLinkLbl')}</span><input id="shLink" type="text" readonly value="${escapeHtml(link)}"></label>
      <div class="slbtns"><button type="button" class="pr" id="shCopy">${t('shareCopy')}</button>${navigator.share?`<button type="button" class="cl" id="shNative">${t('shareNative')}</button>`:''}<button type="button" class="cl" id="shX2">${t('slClose')}</button></div>
      <p class="muted" id="shMsg" role="status" aria-live="polite"></p></div>`;
    ov.style.display='flex';
    const close=()=>{ ov.style.display='none'; }, msg=m=>{ ov.querySelector('#shMsg').textContent=m; };
    ov.querySelector('#shX').onclick=close; ov.querySelector('#shX2').onclick=close; ov.onclick=e=>{ if(e.target===ov) close(); };
    const input=ov.querySelector('#shLink'); input.addEventListener('focus',()=>input.select());
    ov.querySelector('#shCopy').onclick=()=>{
      const fallback=()=>{ input.focus(); input.select(); msg(t('shareFail')); };
      if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(()=>msg(t('shareCopied')),fallback); else fallback(); };
    ov.querySelector('#shNative')?.addEventListener('click',()=>navigator.share({title:'DREAMR — '+ROOM_LABEL[state.room][li()],url:link}).catch(()=>{}));
  }
  function shareError(){
    const ov=document.getElementById('slOverlay');
    ov.innerHTML=`<div class="slbox"><div class="slhead"><h3>${t('shareTitle')}</h3><button type="button" class="slclose" id="shX" aria-label="${t('slClose')}">✕</button></div><p class="empty-state">${t('shareOffline')}</p><div class="slbtns"><button type="button" class="cl" id="shX2">${t('slClose')}</button></div></div>`;
    ov.style.display='flex'; const close=()=>{ ov.style.display='none'; }; ov.querySelector('#shX').onclick=close; ov.querySelector('#shX2').onclick=close;
  }
  function loadFromHash(){
    const m=location.hash.match(/^#c=(.+)$/); if(!m||typeof LZString==='undefined') return;
    try{
      // S06: túl hosszú vagy túl nagyra kibomló link nem dolgozódik fel
      if(m[1].length>20000) throw new Error('túl hosszú link');
      const txt=LZString.decompressFromEncodedURIComponent(m[1]); if(!txt||txt.length>200000) throw new Error('értelmezhetetlen link');
      const c=JSON.parse(txt);
      if(c&&c.room&&c.style) loadRoom({config:c,noNav:true}); // a meglévő betöltő újrahasznosítva
      else throw new Error('hiányos terv');
    }catch(e){ console.warn('DREAMR megosztott link:',e); restoreNotes=[{code:'brokenLink'}]; } // C06: érthető üzenet, az app alaphelyzetből indul
  }
  const heroCompare=document.getElementById('heroCompare');
  if(heroCompare) heroCompare.addEventListener('input',()=>{
    document.querySelector('.dreamr-hero-visual').style.setProperty('--compare-position',heroCompare.value+'%');
  });

  document.getElementById('shareBtn').addEventListener('click',shareRoom);
  // Látványterv saját fotóból (latvany.js): a terv bútorai — ugyanazok a szabályok, mint a próbakörben (tools/ai-terv.mjs: planFor):
  //   csak alaprajzon megjelenő bútor (+ lámpa), ellenőrzött termékfotóval; a sorrendet és a 6-os korlátot a latvany.js adja.
  function latvanyInput(){
    const items=curItems().filter(it=>fits(it)&&!state.off.has(it.id)).filter(it=>{
      const c=CAT.categories[it.id], img=it.variant&&it.variant.image;
      return c&&(c.plan||it.id==='lamp')&&img&&img.url&&img.status==='verified'&&it.w&&it.d;
    }).map(it=>{ const D=it.variant.dimensions||{}, c=CAT.categories[it.id];
      return {slot:it.id,vid:it.vid,name:it.name,cat:catName(it.id),kind:String((c.label&&c.label.en)||it.id).toLowerCase(),qty:qtyFor(it.id),
        w:it.w,d:it.d,h:D.height&&D.height.status==='verified'?D.height.value:null,image:it.variant.image.url,price:it.price}; });
    return {lang:state.lang,room:state.room,style:state.style,len:len(),wid:wid(),hei:hei(),items};
  }
  const lvBtn=document.getElementById('latvanyBtn');
  const lvShow=()=>{ if(lvBtn) lvBtn.hidden=!(window.DRLatvany&&window.DRLatvany.available()); };
  if(lvBtn){ lvBtn.addEventListener('click',()=>{ if(window.DRLatvany) window.DRLatvany.open(latvanyInput()); });
    lvShow(); document.addEventListener('dreamr-latvany-ready',lvShow); }

  // Felhasználói belépéskor (űrlap vagy vendég) a belépőből átmeneti animáció vezet a tervezőbe.
  let celebrateFrom=null,entering=false;
  function enterPlanner(){
    if(entering) return;
    const origin=celebrateFrom; celebrateFrom=null;
    if(origin&&document.body.classList.contains('welcome-mode')){
      entering=true;
      const submit=document.getElementById('aGo');
      if(origin.button===submit) M.buttonDone(submit);
      const r=origin.button.getBoundingClientRect();
      setTimeout(()=>M.playEnter({
        origin:{x:r.left+r.width/2,y:r.top+r.height/2},
        kicker:t('enterKicker'),title:t('enterTitle'),titleAlt:t('enterTitleAlt'),
        onSwap:()=>{ entering=false; showPlanner(); window.scrollTo(0,0); }
      }),origin.button===submit&&!M.reduced()?650:0);
      return;
    }
    showPlanner();
  }
  function showPlanner(){
    document.body.classList.remove('welcome-mode');
    document.getElementById('authOverlay').style.display='none';
    document.getElementById('authOverlay').innerHTML='';
    showPage(/^#\/[a-z]/.test(location.hash)||/^#c=/.test(location.hash)?curPage():(draftRestored?'tervezo':'bemutato'));
    if(!M.reduced()){ document.body.classList.add('dr-intro'); setTimeout(()=>document.body.classList.remove('dr-intro'),2400); }
  }
  function showWelcome(){ close3D(); if(window.HVCloud&&window.HVCloud.enabled&&window.HVCloud.showWelcomeAuth) window.HVCloud.showWelcomeAuth(); }
  // ---- FIÓK + FELHŐ-MENTÉS (Supabase, lásd cloud.js) ----
  // Ha a cloud.js nincs konfigurálva, a gomb rejtve marad, minden megy localStorage-ból.
  if(window.HVCloud&&window.HVCloud.enabled){
    const accBtn=document.getElementById('accountBtn');
    accBtn.style.display='';
    accBtn.addEventListener('click',async()=>{
      const u=window.HVCloud.getUser();
      if(!u){ openAuth(); }
      else{
        const nm=(u.user_metadata&&(u.user_metadata.full_name||u.user_metadata.name))||'';
        if(confirm(t('accSignedIn')+' '+(nm?nm+' · ':'')+u.email+'\n\n'+t('accSignOut')+'?')){
          try{await window.HVCloud.signOut();}catch(error){window.HVCloud.onError(error);}
        }
      }
    });
    // Minimal, luxus stílusú belépő ablak: Google, jelszó+regisztráció, vagy e-mailes link
    function openAuth(embedded=false){
      const ov=document.getElementById(embedded?'welcomeAuth':'authOverlay'); let mode='in',prevMode='in';
      const draw=()=>{
        const reg=mode==='up';
        // A váltó kijelölése az előző állásból csúszik át az újba.
        ov.innerHTML=`<div class="authbox${reg?' is-reg':''}">${embedded?'':'<button class="aclose" id="aX" type="button" aria-label="Close">✕</button>'}
          <div class="abrand">DREAMR</div>
          <div class="aseg" data-mode="${prevMode}" role="group"><span class="aseg-ind"></span><button type="button" data-m="in" aria-pressed="${!reg}">${t('signInTab')}</button><button type="button" data-m="up" aria-pressed="${reg}">${t('signUpTab')}</button></div>
          <h2>${reg?t('authCreate'):t('authWelcome')}</h2>
          <div class="asub">${reg?t('authCreateSub'):t('authSub')}</div>
          ${window.HVCloud.google?`<button class="agoogle" id="aG">`:`<button class="agoogle" id="aG" style="display:none">`}<svg width="16" height="16" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.8 6.1C12.3 13.5 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z"/><path fill="#FBBC05" d="M10.4 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.9-4.7l-7.8-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.8-6.1z"/><path fill="#34A853" d="M24 48c6.2 0 11.4-2 15.2-5.6l-7.4-5.7c-2 1.4-4.7 2.3-7.8 2.3-6.3 0-11.7-4-13.6-9.8l-7.8 6.1C6.5 42.6 14.6 48 24 48z"/></svg>${t('authGoogle')}</button>
          ${window.HVCloud.google?`<div class="aor">${t('authOr')}</div>`:''}
          <form id="authForm">
          ${reg?`<input id="aName" type="text" aria-label="${t('authName')}" placeholder="${t('authName')}" autocomplete="name">`:''}
          <input id="aMail" type="email" name="email" aria-label="${t('authEmail')}" placeholder="${t('authEmail')}" autocomplete="username" required>
          <input id="aPass" type="password" name="password" aria-label="${t('authPass')}" placeholder="${t('authPass')}" autocomplete="${reg?'new-password':'current-password'}" required>
          <button class="asubmit dr-shine dr-ripple" id="aGo" type="submit"><span class="asubmit-label">${reg?t('authSignUp'):t('authSignIn')}</span></button>
          </form>
          <p class="auth-remember">${t('authRemember')}</p>
          <div class="amsg" id="aMsg" role="status" aria-live="polite"></div>
          ${reg?'':`<button type="button" class="amagic" id="aMagic">${t('authMagic')}</button>`}
          <div class="aswitch">${reg?t('authHave'):t('authNew')} <button type="button" id="aSw">${reg?t('authSignIn'):t('authSignUp')}</button></div></div>`;
        if(!embedded) ov.style.display='flex';
        const msg=(m,ok)=>{ const e=document.getElementById('aMsg'); e.textContent=m||''; e.className='amsg'+(ok?' ok':''); };
        const close=()=>{
          if(embedded){enterPlanner();return;}
          ov.style.display='none';ov.innerHTML='';
          document.getElementById('accountBtn').focus();
        };
        const x=document.getElementById('aX');
        if(x) x.onclick=close;
        if(!embedded) ov.onclick=e=>{ if(e.target===ov) close(); };
        const switchTo=m=>{ if(m===mode) return; prevMode=mode; mode=m; draw(); };
        document.getElementById('aSw').onclick=()=>switchTo(reg?'in':'up');
        ov.querySelectorAll('.aseg button').forEach(b=>b.onclick=()=>switchTo(b.dataset.m));
        const seg=ov.querySelector('.aseg'); requestAnimationFrame(()=>{ seg.dataset.mode=mode; prevMode=mode; });
        const run=async(action,useSubmit)=>{
          const buttons=[...ov.querySelectorAll('button')],submit=document.getElementById('aGo');
          buttons.forEach(b=>b.disabled=true);msg('');
          if(useSubmit){ M.buttonBusy(submit,true); celebrateFrom={button:submit}; }
          try{await action();}catch(error){console.error('DREAMR sign-in:',error);if(ov.querySelector('#aMsg')) msg(error.message||t('authNetwork'));}
          finally{
            buttons.forEach(b=>b.disabled=false);M.buttonBusy(submit,false);
            // Ha nem történt belépés (hiba vagy megerősítésre vár), nincs ünneplés.
            if(!entering) celebrateFrom=null;
          }
        };
        document.getElementById('aG').onclick=()=>run(async()=>{ const err=await window.HVCloud.signInGoogle(); if(err) msg(err); });
        document.getElementById('authForm').onsubmit=e=>{
          e.preventDefault();
          return run(async()=>{
          const email=document.getElementById('aMail').value.trim(), pass=document.getElementById('aPass').value;
          if(!email||!pass){ msg(t('authFill')); return; }
          if(reg){
            if(pass.length<6){ msg(t('authShort')); return; }
            const r=await window.HVCloud.signUp(email,pass,document.getElementById('aName').value.trim());
            if(r.error) msg(r.error); else if(r.needsConfirm) msg(t('authConfirm'),true); else close();
          } else {
            const err=await window.HVCloud.signInPassword(email,pass);
            if(err) msg(err); else close();
          }
          },true);
        };
        const mg=document.getElementById('aMagic');
        if(mg) mg.onclick=()=>run(async()=>{
          const input=document.getElementById('aMail'),email=input.value.trim();
          if(!email){msg(t('authEmailRequired'));return;}
          if(!input.reportValidity()) return;
          const err=await window.HVCloud.signIn(email); if(err) msg(err); else msg(t('authDelivery'),true);
        });
      };
      draw();
    }
    // Bejelentkezéskor: felhő és helyi mentések összefésülése
    let lastUserId;
    window.HVCloud.onError=error=>{
      const text=(state.lang==='hu'?'Fiók / felhő hiba: ':'Account / cloud error: ')+(error.message||t('authNetwork'));
      document.getElementById('layoutStatus').textContent=text;
    };
    window.HVCloud.showWelcomeAuth=()=>openAuth(false);
    window.HVCloud.onAuthChange=async(u)=>{
      const name=u?.user_metadata?.full_name||u?.user_metadata?.name||'';
      accBtn.classList.toggle('is-signed',!!u);
      accBtn.title=u?(t('accSignedIn')+' '+(name?name+' · ':'')+u.email):t('authSignIn');
      const id=u?u.id:null;
      if(id===lastUserId) return;
      const previous=lastUserId;lastUserId=id;
      if(u) enterPlanner();
      else if(previous){showWelcome();}
      if(!u) return;
      const cloud=await window.HVCloud.fetchHouse();
      if(window.HVCloud.getUser()?.id!==u.id) return;
      if(cloud===null&&state.house.length){
        // Még nincs felhő-mentés, de van helyi: felajánljuk a feltöltést
        if(confirm(t('accUpload').replace('{n}',state.house.length))) await window.HVCloud.pushHouse(state.house);
      } else if(cloud&&cloud.length){
        // Összefésülés id szerint: ami csak helyben van, megmarad — semmi sem vész el
        const ids=new Set(cloud.map(r=>r.id));
        state.house=[...cloud,...state.house.filter(r=>!ids.has(r.id))];
        saveHouse();
        const hb=document.getElementById('houseBtn'); if(hb) hb.textContent=t('houseBtn')+' ('+state.house.length+')';
      }
    };
    window.HVCloud.ready.then(u=>{
      const notification=window.HVCloud.onAuthChange(u);
      return notification;
    }).catch(error=>{
      window.HVCloud.onError(error);
    });
  }else{
    /* felhő nélkül minden ezen az eszközön marad */
  }

  function updateTVUI(){
    const tvOn=state.room==='nappali'&&curItems().some(it=>it.id==='tv'&&!state.off.has(it.id));
    const box=document.getElementById('tvChoice');
    box.hidden=!(tvOn&&!state.tvPlacement);
    const btn=document.getElementById('tvPlacementBtn');
    btn.hidden=!(state.room==='nappali'&&state.tvPlacement);
    btn.textContent=t(state.tvPlacement==='wall'?'tvBtnWall':'tvBtnStand');
    btn.setAttribute('aria-label',t('tvBtnLabel'));
  }
  document.querySelectorAll('[data-tv-placement]').forEach(b=>b.addEventListener('click',()=>{ state.tvPlacement=b.dataset.tvPlacement; render(); document.getElementById('tvPlacementBtn').focus(); }));
  // a beállított TV-elhelyezés egy kattintással átváltható
  document.getElementById('tvPlacementBtn').addEventListener('click',()=>{ state.tvPlacement=state.tvPlacement==='wall'?'stand':'wall'; render(); });
  loadHouse();
  // U05: a legutóbbi (nem mentett) terv visszatöltése, ha nincs megosztott link — a bevitt adat nem vész el
  const DRAFT_KEY='dreamr-draft';
  if(!HAZ&&!/^#c=/.test(location.hash)){ try{ const d=JSON.parse(localStorage.getItem(DRAFT_KEY)||'null'); if(d&&d.room&&d.style){ loadRoom({config:d,noNav:true}); draftRestored=true; } }catch(e){ console.warn('DREAMR piszkozat:',e); } }
  loadFromHash();
  // O06: a súgóoldal közvetlen linkje az adatkezelési ablakra (sugo.html → ./#adatkezeles)
  if(location.hash==='#adatkezeles') setTimeout(openPrivacy,0);
  // P05: távoli vészkapcsolók és hirdetmény — a site.json-ban, kódmódosítás és új kiadás nélkül állítható
  // (GitHubon a fájl szerkesztése → 1–10 perc múlva él). Hiba esetén egy funkció kikapcsolható:
  //   "disabled": ["3d" | "share" | "pdf" | "house" | "latvany"], és rövid hirdetmény adható: "notice": {"hu": "…", "en": "…"}.
  // Ha a fájl nem tölthető be, minden marad bekapcsolva (a kapcsoló nem okozhat kiesést).
  const SWITCHES=['3d','share','pdf','house','latvany','fotok'];
  var siteNotice=null;   // var: a render() ennél a sornál korábban is lefut (TDZ elkerülése)
  function renderSiteNotice(){ const el=document.getElementById('siteNotice'); if(!el) return;
    const txt=siteNotice&&typeof siteNotice==='object'?String(siteNotice[state.lang]||siteNotice.hu||'').slice(0,300):'';
    el.textContent=txt; el.hidden=!txt; }
  fetch('site.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null).then(site=>{
    if(!site||typeof site!=='object') return;
    const off=Array.isArray(site.disabled)?site.disabled.filter(x=>SWITCHES.includes(x)):[];
    SWITCHES.forEach(k=>document.body.classList.toggle('off-'+k,off.includes(k)));
    if(off.length) console.info('DREAMR: kikapcsolt funkciók (site.json):',off.join(', '));
    siteNotice=site.notice||null; renderSiteNotice();
  });
  // Világos (krém-arany) az alap, a sötét luxus a sötét mód; a választás megmarad ezen a böngészőn.
  const MOON='<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>';
  const SUN='<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></svg>';
  function applyTheme(dark){
    document.body.classList.toggle('dark',dark);
    const b=document.getElementById('themeBtn'); b.innerHTML=dark?SUN:MOON; b.setAttribute('aria-label',dark?'Világos mód':'Sötét mód');
  }
  try{ applyTheme(localStorage.getItem('dreamr-theme')==='dark'); }catch(e){ applyTheme(false); }
  document.getElementById('themeBtn').addEventListener('click',()=>{
    const dark=!document.body.classList.contains('dark');
    applyTheme(dark);
    try{ localStorage.setItem('dreamr-theme',dark?'dark':'light'); }catch(e){}
  });
  document.getElementById('navBagBtn').addEventListener('click',openShopping);
  document.getElementById('fsListBtn')?.addEventListener('click',openShopping);
  // B02/B04: teljesítési mód és IKEA díjzóna — a választás megmarad ezen a böngészőn
  try{ const m=localStorage.getItem('dreamr-fulfillment'); if(m==='pickup'||m==='delivery') state.fulfillment=m; const z=localStorage.getItem('dreamr-zone'); if(z==='A'||z==='B') state.zone=z; }catch(e){}
  document.querySelectorAll('#fulfillSeg [data-mode]').forEach(b=>b.addEventListener('click',()=>{
    state.fulfillment=b.dataset.mode; try{ localStorage.setItem('dreamr-fulfillment',state.fulfillment); }catch(e){} render(); }));
  document.getElementById('zoneSel').addEventListener('change',e=>{
    state.zone=e.target.value||null; try{ localStorage.setItem('dreamr-zone',state.zone||''); }catch(err){} render(); });
  // Mozgás: belépő aranypor, előtte/utána söprés, billenő kártyák, söpörhető alternatívák, beúszó blokkok.
  M.dust(document.getElementById('welcomeDust'),14);
  M.autoSweep(document.querySelector('.dreamr-hero-visual'),document.getElementById('heroCompare'));
  M.gyroParallax(document.querySelector('.dreamr-hero-visual'));
  M.tiltWithin(document.getElementById('list'),'.item');
  M.swipeWithin(document.getElementById('list'),(item,dir)=>item?.querySelector(`.sbtn[data-dir="${dir}"]`)?.click());
  M.watchPlanIntro(document.getElementById('plan'));
  M.revealOnScroll('.planner-intro,.selectors,.wrap>.cardbox,.grid .cardbox,.list-head,.summary,.disclaimer');
  document.getElementById('langBtn').addEventListener('click',()=>{ state.lang=state.lang==='hu'?'en':'hu'; render(); });
  document.getElementById('searchBox').addEventListener('input',e=>{ state.search=e.target.value; render(); });
  // „Legolcsóbb mindenhol”: csak a megfelelő (R01), lehetőleg ellenőrzött árú, beférő termékek közül; zárolt tétel marad.
  // Minden csere naplózva és visszavonható (R05).
  document.getElementById('localStoresBtn').addEventListener('click',openLocalStores);
  document.getElementById('cheapAll').addEventListener('click',()=>{
    const before={sel:{...state.sel},off:[...state.off],quantity:{...state.quantity},picked:{...state.picked},auto:JSON.parse(JSON.stringify(state.auto))}, changes=[], slots=[];
    curItems().forEach(it=>{ if(it.locked) return;
      const ok=it.allowed.filter(i=>itemFit(it.options[i],it.id).fits&&RECO.sameUse(it.options[i],it.options[it.selFull])), ver=ok.filter(i=>!isGone(it.options[i])&&isVerified(it.options[i])), pool=ver.length?ver:ok;
      if(!pool.length) return;
      const best=pool.reduce((b,i)=>it.options[i].price<it.options[b].price?i:b, pool[0]), cur=it.selFull;
      if(best===cur||it.options[best].price>=it.options[cur].price) return;
      if(isGone(it.options[cur])) recordReplacement(it.id,it.options[cur],it.options[best],'gone');
      slots.push({id:it.id,options:it.options});
      changes.push({type:'swap',slot:it.id,role:it.role,from:cur,to:best,fromName:it.options[cur].name,toName:it.options[best].name,saving:it.options[cur].price-it.options[best].price,slotName:catName(it.id)});
    });
    applyChanges(changes,slots,'cheap');
    state.budgetLog={kind:'cheap',at:new Date().toISOString(),before,ok:true,over:0,changes,blockers:[]};
    render();
  });
  // ---- R06 + V2: KATALÓGUS — minden megfelelő termék saját oldalon, képpel, bolttal, árral ----
  const KAT={q:'',category:'',maxW:'',maxD:'',minPrice:'',maxPrice:'',stores:null,sort:'rec',fit:false,show:24,msg:null};
  function openCatalogSearch(q,category){ if(q!=null) KAT.q=q; if(category!=null) KAT.category=category; KAT.show=24; KAT.msg=null; if(q!=null||category!=null) KAT.stores=null; const e=document.getElementById('katQ'); if(e) e.value=KAT.q; go('katalogus'); }
  // Ajánlott sorrend: kategóriánként felváltva, elöl az, ami a mostani szobába való
  function katMix(list,first){ const by=new Map(); list.forEach(o=>{ if(!by.has(o.category)) by.set(o.category,[]); by.get(o.category).push(o); });
    const keys=[...first.filter(c=>by.has(c)),...[...by.keys()].filter(c=>!first.includes(c))], room=keys.filter(c=>first.includes(c)), rest=keys.filter(c=>!first.includes(c)), out=[];
    [room,rest].forEach(g=>{ for(let n=0,any=true;any;n++){ any=false; g.forEach(c=>{ const o=by.get(c)[n]; if(o){ out.push(o); any=true; } }); } }); return out; }
  function renderCatalog(){
    const box=document.getElementById('katGrid'); if(!box||curPage()!=='katalogus') return;
    const allowed=STORES.filter(s=>state.stores.has(s)), esc=escapeHtml, slots=getSlots(), cur=curItems(), slotCats=[...new Set(slots.map(s=>s.category))];
    if(!KAT.stores||[...KAT.stores].some(s=>!state.stores.has(s))) KAT.stores=new Set(allowed);
    const find=f=>RECO.search(CAT.allItems(),{q:KAT.q,stores:KAT.stores,category:'',maxW:+KAT.maxW||0,maxD:+KAT.maxD||0,minPrice:+KAT.minPrice||0,maxPrice:+KAT.maxPrice||0,...f},{categories:CAT.categories,categoryLabel:c=>catName(c)}).filter(o=>!KAT.fit||itemFit(o,o.category).fits);
    const base=find({}), n={}; base.forEach(o=>{ n[o.category]=(n[o.category]||0)+1; });
    let hits=KAT.category?base.filter(o=>o.category===KAT.category):base;
    if(KAT.sort==='asc'||KAT.sort==='desc') hits=hits.slice().sort((x,y)=>KAT.sort==='asc'?x.price-y.price:y.price-x.price); else if(!KAT.category&&!RECO.fold(KAT.q).trim()) hits=katMix(hits,slotCats);
    const every=RECO.search(CAT.allItems(),{stores:new Set(allowed)},{categories:CAT.categories}), set=(id,x)=>{ const e=document.getElementById(id); if(e) e.innerHTML=x; };
    set('katLead',esc(t('katLead').replace('{n}',every.length).replace('{s}',new Set(every.map(o=>o.store)).size)));
    const fk=document.activeElement&&document.activeElement.dataset?document.activeElement.dataset.sk:null;
    const chip=(c,label,count)=>'<button type="button" class="kat-c'+(KAT.category===c?' sel':'')+'" data-kc="'+esc(c)+'" data-sk="kc-'+esc(c)+'" aria-pressed="'+(KAT.category===c)+'">'+(c&&window.DRRajz?window.DRRajz.svg(c,'#8DB88A'):'')+'<span>'+esc(label)+'</span><small>'+count+'</small></button>';
    const extra=KAT.category&&!slotCats.includes(KAT.category)?[KAT.category]:[];
    set('katCats',chip('',t('katAll'),base.length)+[...extra,...slotCats].filter(c=>n[c]||c===KAT.category).map(c=>chip(c,catName(c),n[c]||0)).join(''));
    const other=[...new Set(CAT.allItems().map(o=>o.category))].filter(c=>!CAT.categories[c].accessoryOnly).sort((x,y)=>catName(x).localeCompare(catName(y),state.lang));
    set('katCat','<option value="">'+t('csAllCats')+'</option>'+other.map(c=>'<option value="'+esc(c)+'"'+(c===KAT.category?' selected':'')+'>'+esc(catName(c))+' ('+(n[c]||0)+')</option>').join(''));
    set('katSort',['rec','asc','desc'].map(k=>'<option value="'+k+'"'+(k===KAT.sort?' selected':'')+'>'+t('katS_'+k)+'</option>').join(''));
    set('katStores',allowed.map(s=>'<button type="button" class="schip '+(KAT.stores.has(s)?'on':'')+'" data-ks="'+s+'" data-sk="ks-'+s+'" aria-pressed="'+KAT.stores.has(s)+'">'+(KAT.stores.has(s)?'✓ ':'')+esc(storeShort(s))+'</button>').join(''));
    const dirty=KAT.q||KAT.category||KAT.maxW||KAT.maxD||KAT.minPrice||KAT.maxPrice||KAT.fit||KAT.stores.size<allowed.length;
    set('katInfo','<b>'+t('csCount').replace('{n}',hits.length)+'</b>'+(dirty?' <button type="button" class="linkbtn" id="katClear" data-sk="clear">'+t('katClear')+'</button>':''));
    const m=document.getElementById('katMsg'); m.hidden=!KAT.msg; m.innerHTML=KAT.msg?'<span>'+esc(t('katDone').replace('{x}',KAT.msg.name).replace('{a}',fmt(lastCost?lastCost.totals.known||0:0)))+'</span><button type="button" class="linkbtn" id="katUndo">'+t('katUndo')+'</button><a href="#/latvany">'+t('katView')+'</a>':'';
    box.innerHTML=hits.slice(0,KAT.show).map(o=>{
      const slot=slots.find(s=>s.category===o.category&&s.options.some(x=>x.vid===o.vid)), idx=slot?slot.options.findIndex(x=>x.vid===o.vid):-1, it=slot&&cur.find(x=>x.id===slot.id), on=it&&!state.off.has(it.id), fit=itemFit(o,o.category).fits, u=safeUrl(o.url);
      const act=!slot||!allowedIdxs(slot).includes(idx)?'<span class="kat-na">'+t('csNotRoom')+'</span>':it&&it.vid===o.vid&&on&&fit?'<span class="kat-in">'+t('katIn')+'</span>':!fit?'<span class="kat-na">'+t('katNoFit')+'</span>':it&&it.locked?'<span class="kat-na">'+t('csLocked')+'</span>'
        :'<button type="button" class="minibtn" data-kp="'+esc(o.vid)+'" data-slot="'+esc(slot.id)+'" data-sk="kp-'+esc(o.vid)+'" aria-label="'+esc((on?t('stPick'):t('katPut'))+': '+o.name)+'">'+(on?t('stPick'):t('katPut'))+'</button>';
      return '<li class="kat-k">'+thumb(o,'th-k')+'<div class="kat-b"><p class="kat-t">'+storeBadge(o.store)+'<span>'+esc(catName(o.category))+'</span></p><h3>'+esc(o.name)+'</h3><p class="kat-d">'+esc(dimsText(o))+'</p><p class="kat-p"><b>'+fmt(o.price)+' Ft</b>'+(isVerified(o)?'':'<small>'+t('stUnv')+'</small>')+'</p><div class="kat-a">'+act+(u!=='#'?'<a class="st-go" href="'+esc(u)+'" target="_blank" rel="noopener" aria-label="'+esc(t('stSee')+': '+o.name)+'">'+t('stSee')+' ↗</a>':'')+'</div></div></li>'; }).join('')||'<li class="kat-none">'+t('csNone')+'</li>';
    const more=document.getElementById('katMore'); more.hidden=hits.length<=KAT.show; more.textContent=t('katMore').replace('{n}',hits.length-KAT.show);
    if(fk) document.querySelector('#pageKatalogus [data-sk="'+CSS.escape(fk)+'"]')?.focus({preventScroll:true});
  }
  { const pg=document.getElementById('pageKatalogus'), again=()=>{ KAT.show=24; renderCatalog(); };
    [['katQ','q'],['katW','maxW'],['katD','maxD'],['katP0','minPrice'],['katP1','maxPrice']].forEach(([id,k])=>document.getElementById(id).addEventListener('input',e=>{ KAT[k]=e.target.value; again(); }));
    document.getElementById('katCat').addEventListener('change',e=>{ KAT.category=e.target.value; again(); });
    document.getElementById('katSort').addEventListener('change',e=>{ KAT.sort=e.target.value; again(); });
    document.getElementById('katFit').addEventListener('change',e=>{ KAT.fit=e.target.checked; again(); });
    document.getElementById('katMore').addEventListener('click',()=>{ const n=KAT.show; KAT.show+=24; renderCatalog(); document.querySelectorAll('#katGrid .kat-k')[n]?.querySelector('button,a')?.focus({preventScroll:true}); });
    pg.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return;
      if(b.dataset.kc!=null){ KAT.category=b.dataset.kc; again(); }
      else if(b.dataset.ks){ const s=b.dataset.ks; if(KAT.stores.has(s)){ if(KAT.stores.size===state.stores.size) KAT.stores=new Set([s]); else if(KAT.stores.size>1) KAT.stores.delete(s); else KAT.stores=null; } else KAT.stores.add(s); again(); }
      else if(b.id==='katClear'){ Object.assign(KAT,{q:'',category:'',maxW:'',maxD:'',minPrice:'',maxPrice:'',stores:null,fit:false}); ['katQ','katW','katD','katP0','katP1'].forEach(id=>{ document.getElementById(id).value=''; }); document.getElementById('katFit').checked=false; again(); document.getElementById('katQ').focus({preventScroll:true}); }
      else if(b.id==='katUndo'&&KAT.msg){ const x=KAT.msg.before; KAT.msg=null; Object.assign(state,{sel:x.sel,picked:x.picked,off:x.off,auto:x.auto}); render(); }
      else if(b.dataset.kp){ const id=b.dataset.slot, slot=getSlots().find(s=>s.id===id), i=slot?slot.options.findIndex(o=>o.vid===b.dataset.kp):-1; if(i<0) return;
        const before={sel:{...state.sel},picked:{...state.picked},off:new Set(state.off),auto:JSON.parse(JSON.stringify(state.auto))};
        setSel(id,i,'search'); delete state.auto.sel[keyOf(id)]; state.auto.off=state.auto.off.filter(x=>x!==id); state.off.delete(id); KAT.msg={name:slot.options[i].name,before}; render(); document.getElementById('katUndo')?.focus({preventScroll:true}); } });
  }
  document.getElementById('catalogSearchBtn')?.addEventListener('click',()=>openCatalogSearch());
  // ---- R04: ajtó helye ----
  function syncDoorControls(){
    const d=LY.door(roomNow(),state.door), w=document.getElementById('doorWall'), o=document.getElementById('doorOffset'), s=document.getElementById('doorWidth');
    if(!w) return;
    w.value=d.wall; if(document.activeElement!==o) o.value=Math.round(d.offset); if(document.activeElement!==s) s.value=d.width;
    o.max=Math.round((d.wall==='left'||d.wall==='right'?roomNow().D:roomNow().W)-d.width);
  }
  ['doorWall','doorOffset','doorWidth'].forEach(id=>document.getElementById(id)?.addEventListener(id==='doorWall'?'change':'input',()=>{
    state.door={wall:document.getElementById('doorWall').value,offset:+document.getElementById('doorOffset').value||0,width:+document.getElementById('doorWidth').value||80};
    render(); }));
  document.getElementById('rotateBtn')?.addEventListener('click',rotateSelected);

  render();

  // ---- ÉLŐ ÁRAK (prices.json — naponta frissíti a GitHub Actions robot) ----
  const HU_MONTHS=['január','február','március','április','május','június','július','augusztus','szeptember','október','november','december'];
  const EN_MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
  function refreshDateTexts(){
    // A T-beli szövegek betöltéskor épülnek — új dátumnál újraírjuk őket
    T.hu.note='Utolsó árfrissítés: <strong>'+PRICE_DATE_HU+'</strong>. Az árak tájékoztató jellegűek; az egyes termékek ellenőrzési ideje a terméklistában látható.';
    T.en.note='Last price update: <strong>'+PRICE_DATE_EN+'</strong>. Prices are indicative; each product shows when its price was last checked.';
    T.hu.footR='Árak: ikea.com/hu, jysk.hu · '+PRICE_DATE;
    T.en.footR='Prices: ikea.com/hu, jysk.hu · '+PRICE_DATE;
    T.hu.exNote='Az árak tájékoztató jellegűek ('+PRICE_DATE+'), a boltok oldalán ellenőrizhetők. Készült a DREAMR tervezővel.';
    T.en.exNote='Prices are indicative ('+PRICE_DATE+'), verify on the store pages. Made with the DREAMR planner.';
  }
  function applyLivePrices(data){
    priceDataLoaded=true;
    if(!data||!data.prices){ render(); return; } // nincs árfájl: minden ár „nem ellenőrzött”
    // v3 óta minden ár EGY megvásárolható egység ára. A régebbi (v1/v2) fájlban a többdarabos tételek ára
    // szorzott volt — azt nem használjuk egységárként, így ilyenkor minden ár „nem ellenőrzött” marad.
    if(!(data.version>=3)){ console.warn('DREAMR: elavult prices.json formátum (v'+(data.version||1)+'), az árak nem ellenőrzöttként jelennek meg.'); render(); return; }
    // Minden terméklistán végigmegyünk; az URL a termék egyedi azonosítója.
    // v2: tételenkénti ellenőrzési adatok; v1: csak ár → az akkori futás idejével ellenőrzöttnek tekintjük.
    // v4: tételek változatazonosító szerint (C02); v3: URL szerint — a katalógus a régi URL-eket is ismeri.
    const byUrl={}; if(!(data.version>=4)) Object.entries(data.items||{}).forEach(([u,info])=>{ const it=CAT.byUrl(u); if(it) byUrl[it.vid]=info; });
    CAT.allItems().forEach(p=>{
      let info=(data.version>=4?data.items[p.vid]:byUrl[p.vid])||null;
      // 4. szakasz: a bolti feedből érkező termék ára és ellenőrzési ideje magából a feedből jön; a feedből eltűnt tétel megszűnt
      if(!info&&p.variant&&p.product&&p.product.source&&p.product.source.feed){ const bp=p.variant.basePrice;
        info=p.variant.missingSince?{price:null,checkedAt:null,status:'gone'}:{price:bp.amount,checkedAt:bp.checkedAt?bp.checkedAt+'T06:00:00Z':null,status:bp.status==='verified'?'ok':'parse_error'}; }
      p.check=info;
      if(info&&info.price) p.price=info.price;
    });
    if(data.date&&/^\d{4}-\d{2}-\d{2}$/.test(data.date)){
      const [y,mo,d]=data.date.split('-').map(Number);
      PRICE_DATE=data.date;
      PRICE_DATE_HU=y+'. '+HU_MONTHS[mo-1]+' '+d+'-i';
      PRICE_DATE_EN=d+' '+EN_MONTHS[mo-1]+' '+y;
      refreshDateTexts();
    }
    render(); // friss árakkal, dátummal és ellenőrzési állapottal újrarajzolás
  }
  // Ha nincs prices.json vagy nem tölthető be, a beépített árak maradnak — de „nem ellenőrzött” jelzéssel.
  // U05: ha az élő árak nem tölthetők be, érthető üzenet és újrapróbálás — nem csendes
  var priceLoadFailed=false; // var: a korábbi render() hívások is olvashatják (nincs TDZ-hiba)
  function loadPrices(){
    return fetch('prices.json',{cache:'no-cache'}).then(r=>{ if(!r.ok) throw new Error('HTTP '+r.status); return r.json(); })
      .then(d=>{ priceLoadFailed=false; applyLivePrices(d); }).catch(()=>{ priceLoadFailed=true; applyLivePrices(null); });
  }
  function priceLoadNote(){
    const el=document.getElementById('priceLoadNote'); if(!el) return;
    el.hidden=!priceLoadFailed;
    if(priceLoadFailed){ el.innerHTML=`${t('priceLoadFail')} <button type="button" class="linkbtn" id="priceRetry">${t('priceRetry')}</button>`; el.querySelector('#priceRetry').onclick=()=>{ el.textContent='…'; loadPrices(); }; }
  }
  loadPrices();
  if(!HAZ) showPlanner();
  else HAZ.start({
    styles:STYLES,fmt,catName,thumb,dims:dimsText,store:storeShort,url:o=>safeUrl(o.url),ship:shipText,date:()=>PRICE_DATE,roomLabel:id=>ROOM_LABEL[id][0],
    dark:hex=>{ const n=parseInt(String(hex||'#ffffff').slice(1),16); return ((n>>16)*299+((n>>8)&255)*587+(n&255)*114)/1000<140; },
    stamp:()=>PRICE_DATE+'|'+priceDataLoaded+'|'+!!PAINTS,
    load:c=>{ state.stores=new Set(STORES); if(loadRoom({config:c,noNav:true})===false) throw new Error('a szoba terve nem tölthető be: '+c.room+', '+c.style); }, config:currentConfig, pick:id=>pickTier(id,budTiers()[id]),
    // egy szoba eredménye: tételek a közös házköltséghez, elrendezés, 3D-jelenet
    result:()=>{ computeCosts(); const cost=lastCost=currentCost(), lay=runLayout(len(),wid(),drawnList()), items=curItems(), ex={curtain:1,cushion:1,vase:1}, on=it=>fits(it)&&!state.off.has(it.id);
      const placed=placements3D(len(),wid(),drawnList()), missed=[...new Set([...lay.unplaced.map(u=>u.productId),...items.filter(it=>it.plan&&!fits(it)).map(it=>it.id)])];
      return {ok:!(state.budgetLog&&!state.budgetLog.ok),cost,paint:cost.totals.paint,inputs:items.filter(on).map(costInput),lines:offerLines(cost),room:lay.room,door:lay.door,placed,unplaced:missed.map(id=>({id})),
        scene:{room:lay.room,items:placed,tv:tvScreen(lay.placed),door:lay.door,wallHex:state.color==='none'?'#F4F1EA':wallHex(),sky:'#BFE0F7',extras:items.filter(it=>ex[it.category]&&on(it)).map(it=>({kind:it.category,color:finishFor(it)}))}}; },
    total:(lines,paint)=>DRPricing.compute({lines,mode:state.fulfillment,zone:state.zone,shipping:DRSales.SHIPPING,refInfo,paint:{cost:paint},priceDate:PRICE_DATE}),
    items:()=>curItems(), price:(o,it)=>{ const l=lastCost&&lastCost.lines.find(x=>x.id===it.id); return l&&l.total!=null?l.total:0; },
    offers:offersFor,
    swap:(id,i)=>{ setSel(id,i,'user'); delete state.auto.sel[keyOf(id)]; }, off:(id,on)=>{ state.auto.off=state.auto.off.filter(x=>x!==id); if(on) state.off.add(id); else state.off.delete(id); },
    select:id=>{ state.selBlock=id; }, selected:()=>state.selBlock, turn:rotateSelected, door:d=>{ state.door={...d}; },
    plan:()=>buildPlan(len(),wid(),drawnList(),wallHex()), drag:attachDrag, load3d:()=>import('./szoba3d.js?v=dreamr-v34')
  });

