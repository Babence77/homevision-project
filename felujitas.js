// DREAMR — felújítás és haszon: egy ház megvétele, felújítása, eladása számokban. (docs/haz.md)
// Tiszta számítás, felület nélkül. Minden ár bruttó, anyaggal és munkadíjjal. Az egységárak kiinduló értékek: a felületen mind átírható.
(function(root){
  'use strict';
  const DATE='2027-01-01', M='https://mete.hu/', HAZ=M+'erd-csaladi-haz-felujitas-arak', LAKAS=M+'lakasfelujitas', TISZTA=M+'tisztasagi-felujitas-arak', FURDO=M+'furdoszoba-felujitas', TETO=M+'tetofelujitas-arak', DRYVIT=M+'dryvit-hoszigeteles-dryvitozas-arak', ENERGIA=M+'energetikai-felujitas-arak', HOANDER='https://hoanderbau.hu/lakasfelujitas-arak/furdoszoba-felujitas', ESTATELYS='https://www.estatelys.com/en/resources/renovation-budget-per-m2-budapest';
  // ar: [takarékos, közepes, prémium] · forras: 'hirdetett' = kivitelező 2026-os, hirdetett ára · 'reszben' = a munkadíj hirdetett, az anyag becslés · 'osszesito' = piaci árösszesítő sávjából · 'becsles'
  // szint: melyik felújításban van alapból benne (t tisztasági, b belső, k teljes körű) · haz: lakásnál nem kell
  const ITEMS=[
    ['bontas','Bontás, sittelszállítás','m²',[12500,13250,14000],'bk','hirdetett',LAKAS],
    ['aljzat','Aljzat és vakolat javítása','m²',[10000,18000,25000],'bk','becsles',''],
    ['villany','Villanyhálózat cseréje','m²',[18000,21000,27000],'bk','reszben',LAKAS],
    ['viz','Víz- és csatornahálózat cseréje','m²',[18000,21000,25000],'bk','reszben',LAKAS],
    ['futes','Fűtés: kazán és radiátorok (prémium: hőszivattyú)','db',[2850000,3000000,5200000],'k','hirdetett',HAZ],
    ['furdo','Fürdőszoba teljes felújítása, szaniterekkel','db',[2100000,2650000,3150000],'bk','hirdetett',FURDO],
    ['wc','Külön WC felújítása','db',[400000,500000,700000],'bk','reszben',HOANDER],
    ['konyha','Konyha burkolása, víz, villany (bútor nélkül)','db',[1850000,1950000,2050000],'bk','hirdetett',LAKAS],
    ['konyhabutor','Konyhabútor pulttal, beépített gépekkel','db',[1000000,1800000,3500000],'bk','osszesito',ESTATELYS],
    ['festes','Falak, mennyezet festése (közepestől teljes glettel)','m²',[2250,5000,7500],'tbk','osszesito',ESTATELYS],
    ['melegpadlo','Laminált vagy SPC-padló (prémium: parketta)','m²',[13500,15000,22000],'tbk','osszesito',ESTATELYS],
    ['jarolap','Járólap a vizes és közlekedő helyiségekben','m²',[20000,24000,32000],'bk','reszben',HOANDER],
    ['ajto','Beltéri ajtók','db',[180000,190000,200000],'bk','hirdetett',TISZTA],
    ['ablak','Ablakok, háromrétegű üveggel','db',[275000,288000,300000],'k','hirdetett',HAZ],
    ['szigeteles','Homlokzati hőszigetelés 15 cm, állvánnyal','m²',[25500,27000,38000],'k','hirdetett',DRYVIT,1],
    ['fodem','Padlásfödém szigetelése','m²',[9600,10000,10500],'k','hirdetett',ENERGIA,1],
    ['teto','Tetőhéjazat cseréje, állvánnyal','m²',[29000,31000,37000],'k','hirdetett',TETO,1],
    ['kert','Kert, kerítés, terasz rendbetétele','db',[500000,1000000,2500000],'k','becsles','',1]
  ].map(a=>({id:a[0],nev:a[1],egys:a[2],ar:a[3],szint:a[4],forras:a[5],url:a[6],haz:!!a[7]}));
  // Saját brigád: a munkadíj egy összegben, az anyag tételenként. ar: bruttó anyagár · keres: ezzel indul a bolti keresés · meret: mit írjon be a méretéről
  const HB='https://hoanderbau.hu/', NOVA='https://www.novafurdo.hu/cikkek/furdoszoba-felujitas-ara';
  const OWN=[
    ['munkadij','Munkadíj, az egész lakásra','m²',[60000,90000,150000],'tbk','becsles',''],
    ['sitt','Konténer, sittelszállítás','db',[80000,150000,250000],'bk','becsles',''],
    ['atallas','Víz, lefolyó, áram az új helyére (átalakításnál)','db',[120000,200000,350000],'tbk','becsles',''],
    ['villanyanyag','Villany anyaga: vezeték, doboz, konnektor','m²',[4500,7700,11000],'bk','osszesito',HB+'lakasfelujitas-arak/villanyszereles','konnektor kapcsoló szett'],
    ['vizanyag','Víz és lefolyó anyaga','m²',[3000,5000,8000],'bk','becsles',''],
    ['furdoanyag','Fürdő anyaga egy összegben','db',[450000,825000,1200000],'','osszesito',HOANDER],
    ['furdolap','Fürdő: csempe, járólap, ragasztó, fuga','m²',[6000,9500,19000],'bk','osszesito',NOVA,'csempe fürdőszoba','pl. 60x120 cm, márványmintás'],
    ['zuhany','Fürdő: zuhanykabin vagy zuhanyfal','db',[60000,110000,250000],'bk','osszesito',NOVA,'zuhanykabin','pl. 90x90 cm, fekete'],
    ['kad','Fürdő: kád','db',[60000,130000,300000],'','becsles','','fürdőkád','pl. 160x75 cm, térben álló'],
    ['mosdo','Fürdő: mosdó szekrénnyel','db',[50000,90000,160000],'bk','becsles','','mosdó szekrénnyel','pl. 80 cm, tölgy'],
    ['tukor','Fürdő: LED-es tükör','db',[20000,40000,80000],'bk','becsles','','led tükör fürdőszoba','pl. 80 cm, kerek'],
    ['wcszett','WC falsík mögötti tartállyal','db',[90000,130000,200000],'bk','becsles','','falba építhető wc szett'],
    ['csap','Fürdő: csaptelepek, zuhanyszett','db',[30000,60000,120000],'bk','becsles','','zuhanyszett csapteleppel','pl. fekete'],
    ['konyhabutorfm','Konyhabútor asztalostól','fm',[150000,210000,300000],'bk','hirdetett','https://www.konyhabutorkeszites.org/konyhabutor-arlista'],
    ['konyhagep','Konyhagépek: főzőlap, sütő, páraelszívó, mosogatógép','db',[250000,400000,700000],'bk','becsles','','beépíthető sütő főzőlap szett'],
    ['padloanyag','Laminált padló alátéttel, szegéllyel','m²',[5000,7500,10500],'tbk','osszesito',M+'erd-laminalt-padlo-lerakas-arak','laminált padló'],
    ['lapanyag','Járólap a konyhába, előszobába, ragasztóval','m²',[6000,9500,19000],'bk','osszesito',NOVA,'járólap','pl. 60x60 cm'],
    ['festekanyag','Festék, glett, alapozó','m²',[800,1500,2500],'tbk','reszben','http://www.kissfestes.hu/szobafestes_arak.html'],
    ['gipszkarton','Gipszkarton falra, álmennyezetre','m²',[3500,5000,7000],'','becsles',''],
    ['tapeta','Tapéta egy falra','db',[12000,25000,50000],'bk','becsles','','vlies tapéta'],
    ['falipanel','Fali panel díszvilágítással','db',[50000,90000,180000],'bk','becsles','','lamella falpanel','pl. dió, 270 cm'],
    ['lampa','Lámpák','db',[10000,20000,40000],'tbk','becsles','','mennyezeti lámpa led','pl. fekete spot'],
    ['beltajto','Beltéri ajtók beépítéssel','db',[95000,140000,250000],'bk','osszesito','https://www.daibau.hu/arak/belteri_ajto_szoba_ajto'],
    ['bejarati','Bejárati ajtó beépítéssel','db',[150000,240000,380000],'k','osszesito','https://szamolas.hu/bejarati-ajto-ara'],
    ['ablakcsere','Ablakok beépítéssel','db',[200000,245000,285000],'k','reszben',HB+'tudastar/ablakcsere-arak-2026-munkadij-anyag-panel-csaladi-haz'],
    ['radiator','Radiátorok szeleppel','db',[63000,85000,108000],'k','reszben','https://frendexapp.com/hu/radiator-csere-ar','lapradiátor','pl. 600x1000 mm'],
    ['vizmelegito','Vízmelegítő (villanybojler)','db',[70000,110000,180000],'','becsles','','villanybojler','pl. 80 liter'],
    ['redony','Redőny, árnyékoló','db',[57000,90000,203000],'','osszesito',HB+'tudastar/ablakcsere-arak-2026-munkadij-anyag-panel-csaladi-haz','redőny ablakra','pl. 120x150 cm'],
    ['klima','Klíma a nappaliba, szereléssel','db',[280000,380000,550000],'k','becsles','']
  ].map(a=>({id:a[0],nev:a[1],egys:a[2],ar:a[3],szint:a[4],forras:a[5],url:a[6],keres:a[7]||'',meret:a[8]||''}));
  // Csak egyes lakásoknál kell, ezért alapból ki van kapcsolva; mindkét számolásban ott van. Az ár anyaggal és munkadíjjal értendő.
  const EXTRA=[
    ['falbontas','Válaszfal bontása, elszállítással','m²',[10000,10750,11500],M+'falbontas-falattores-arak'],
    ['kivaltas','Nyílás teherhordó falba gerendával, statikai tervvel','db',[725000,760000,795000],M+'falbontas-falattores-arak'],
    ['konvektor','Gázkonvektor leszerelése, a gázkiállás megszüntetése','db',[27500,28750,30000],M+'konvektorrol-kozponti-futesre'],
    ['kozpontifutes','Központi fűtés konvektor helyett: kazán, csövek, radiátorok, gázterv','db',[3680000,3850000,4020000],M+'konvektorrol-kozponti-futesre']
  ].map(a=>({id:a[0],nev:a[1],egys:a[2],ar:a[3],szint:'',forras:'hirdetett',url:a[4],keres:'',meret:''}));
  const BATH=['furdolap','zuhany','kad','mosdo','tukor','csap'];   // ezek helyett állhat egyetlen összeg: furdoanyag
  const MODES=[['sajat','Saját brigád, én veszem az anyagot'],['kulcs','Kivitelező, anyaggal együtt']];
  const ALL=ITEMS.concat(OWN,EXTRA);
  // Az Allegro ajánlatkereső API-jához új app nem kap hozzáférést, ezért a keresést nyitjuk meg (docs/haz.md)
  const allegro=(i,m)=>i&&i.keres?'https://allegro.hu/kereses?string='+encodeURIComponent((i.keres+' '+(m||'')).trim()):'';
  const ALLEGRO_FOTO='https://allegro.hu/kereses/kep-alapjan';
  const TIERS=['takarekos','kozep','premium'];
  const LEVELS=[['tisztasagi','Tisztasági','Festés és új padló','t'],['belso','Belső','Vezetékek, fürdő, konyha, burkolat, festés','b'],['teljes','Teljes körű','Belső, plusz tető, szigetelés, ablak, fűtés','k']];
  // Egy kivitelező csomagára ugyanerre, Ft/m² — mérce, hogy a tételes összeg hihető-e (a konyhabútor abban nincs benne)
  const PACKAGE={tisztasagi:[52000,57000,TISZTA],belso:[315000,350000,HAZ],teljes:[440000,480000,HAZ]}, PACKAGE_FLAT={belso:[260000,290000,LAKAS],teljes:[260000,290000,LAKAS]};
  // kulcs: a haszonra eső adó. Forrás: NAV 2. és 9. információs füzet, BDO 2026 (docs/haz.md)
  const TAX={uzlet:{nev:'Magánszemély, eladásra vette',kulcs:.89*.28,mag:'A haszon 89%-a után 15% szja és 13% szocho. Ha valaki eladásra vesz és újít fel, egyetlen háznál is ez lehet érvényes.'},
    sajat:{nev:'Magánszemély, saját célra vette',kulcs:.15,mag:'15% szja a vétel évében és az azt követő évben. A 2. évtől csökken, az 5. évtől nincs adó.'},
    ceg:{nev:'Cég',kulcs:.09,mag:'9% társasági adó. A helyi iparűzési adó és az osztalék adója nincs benne.'}};
  const DUTY=[4,3,2,0];
  const WET=['furdo','wc'], TILE=['konyha','eloszoba','mosokonyha','spajz','tarolo'], WINDOW={nappali:2,konyha:1,etkezo:1,haloszoba:1,gyerek:1,vendeg:1,dolgozo:1,furdo:1};
  const num=(v,a,b,d)=>{ const n=typeof v==='string'?(v.trim()===''?NaN:+(t=>/^\d{1,3}(\.\d{3})+$/.test(t)?t.replace(/\./g,''):t.replace(',','.'))(v.replace(/\s/g,''))):typeof v==='number'?v:NaN; return Number.isFinite(n)&&n>=a&&n<=b?n:d; };
  const r1=n=>Math.round(n*10)/10;

  // Mennyiségek a szobák méretéből. Ami nem mérhető belőlük (tető, homlokzat), az egyszintes, négyzetes háznak vett becslés.
  function quantities(rooms,hei){
    const S=f=>rooms.filter(f).reduce((n,r)=>n+r.w*r.h,0), N=f=>rooms.filter(f).length, area=S(()=>true), foot=area*1.15;
    const walls=rooms.filter(r=>!WET.includes(r.room)).reduce((n,r)=>n+2*(r.w+r.h)*hei*.88,0);   // 12% ajtó, ablak
    // amerikai konyha: a nappaliban vagy az étkezőben van a konyha is · volt: mi van most ott, amiből a szoba lesz
    const kony=N(r=>r.room==='konyha'||r.konyha), bath=S(r=>r.room==='furdo'), moved=rooms.some(r=>r.volt&&r.volt!==r.room&&(r.volt==='konyha'||r.room==='konyha'||WET.includes(r.room)));
    const tiles=rooms.filter(r=>r.room==='furdo').reduce((n,r)=>n+2*(r.w+r.h)*hei*.9,0);
    const own={falbontas:10,kivaltas:1,konvektor:N(r=>['nappali','haloszoba','gyerek','vendeg','dolgozo','konyha'].includes(r.room)),kozpontifutes:1,munkadij:r1(area),sitt:area?1:0,atallas:moved?1:0,villanyanyag:r1(area),vizanyag:r1(area),furdoanyag:N(r=>r.room==='furdo'),furdolap:Math.round((tiles+bath)*1.1),zuhany:N(r=>r.room==='furdo'),kad:N(r=>r.room==='furdo'),vizmelegito:area?1:0,redony:rooms.reduce((n,r)=>n+(WINDOW[r.room]||0),0),mosdo:N(r=>r.room==='furdo'),tukor:N(r=>r.room==='furdo'),
      wcszett:N(r=>r.room==='wc')||Math.min(1,N(r=>r.room==='furdo')),csap:N(r=>r.room==='furdo'),konyhabutorfm:kony*3,konyhagep:kony,padloanyag:r1(S(r=>!WET.includes(r.room)&&!TILE.includes(r.room))*1.1),lapanyag:r1(S(r=>TILE.includes(r.room))*1.1),festekanyag:Math.round(walls+area),gipszkarton:r1(area),
      tapeta:N(r=>['nappali','haloszoba','gyerek','vendeg'].includes(r.room)),falipanel:Math.min(1,N(r=>r.room==='nappali')),lampa:rooms.length,beltajto:rooms.length,bejarati:area?1:0,ablakcsere:rooms.reduce((n,r)=>n+(WINDOW[r.room]||0),0),radiator:N(r=>WINDOW[r.room]),klima:Math.min(1,N(r=>r.room==='nappali'))};
    return {...own,area:r1(area),bontas:r1(area),aljzat:r1(area),villany:r1(area),viz:r1(area),futes:area?1:0,furdo:N(r=>r.room==='furdo'),wc:N(r=>r.room==='wc'),konyha:kony,konyhabutor:kony,
      festes:Math.round(walls+area),melegpadlo:r1(S(r=>!WET.includes(r.room)&&!TILE.includes(r.room))),jarolap:r1(S(r=>TILE.includes(r.room))),ajto:rooms.length,
      ablak:rooms.reduce((n,r)=>n+(WINDOW[r.room]||0),0),szigeteles:Math.round(4*Math.sqrt(foot)*1.1*(hei+.4)*.85),fodem:Math.round(foot),teto:Math.round(foot*1.35),kert:area?1:0};
  }
  // ---- a felhasználó adatai: csak ismert mező és érték ----
  function tidy(d){
    const o=d&&typeof d==='object'?d:{}, f=(v,a,b,x)=>num(v,a,b,x), it={};
    const txt=(v,m)=>typeof v==='string'?v.replace(/[\u0000-\u001f]/g,' ').slice(0,m):'';
    if(o.it&&typeof o.it==='object') ALL.forEach(i=>{ const q=o.it[i.id]; if(!q||typeof q!=='object') return; const n={}; if(typeof q.on==='boolean') n.on=q.on;
      const m=f(q.q,0,5000,null), p=f(q.p,0,1e8,null), t=f(q.t,0,1e9,null); if(m!=null) n.q=m; if(p!=null) n.p=p; if(t!=null) n.t=t; if(txt(q.m,40)) n.m=txt(q.m,40);
      if(Array.isArray(q.o)){ n.o=q.o.filter(e=>e&&typeof e==='object').slice(0,6).map(e=>({h:txt(e.h,40),p:f(e.p,0,1e8,null),sz:f(e.sz,0,1e7,0),nap:f(e.nap,0,365,null)})); if(!n.o.length) delete n.o; else if(Number.isInteger(q.v)&&n.o[q.v]&&n.o[q.v].p!=null) n.v=q.v; }
      if(Object.keys(n).length) it[i.id]=n; });
    return {vetel:f(o.vetel,0,1e10,null),elad:f(o.elad,0,1e10,null),keret:f(o.keret,0,1e10,null),cel:f(o.cel,0,1e10,null),tipus:o.tipus==='haz'?'haz':'lakas',mod:o.mod==='kulcs'?'kulcs':'sajat',szint:LEVELS.some(l=>l[0]===o.szint)?o.szint:'belso',tier:TIERS.includes(o.tier)?o.tier:'kozep',it,
      egyeb:(Array.isArray(o.egyeb)?o.egyeb:[]).filter(e=>e&&typeof e==='object').slice(0,8).map(e=>({n:typeof e.n==='string'?e.n.replace(/[\u0000-\u001f]/g,' ').slice(0,60):'',p:f(e.p,0,1e9,0)})),
      tart:f(o.tart,0,50,15),illetek:DUTY.includes(o.illetek)?o.illetek:4,ugyved:f(o.ugyved,0,5,1.27),jutalek:f(o.jutalek,0,10,3.81),honap:f(o.honap,0,60,8),havi:f(o.havi,0,1e7,60000),ado:Object.keys(TAX).includes(o.ado)?o.ado:'uzlet',butor:o.butor===true};
  }
  // ---- a felújítás tételei ----
  // lista: a felhasználó korábbi felújításaiból tanult egységárak. Sorrend: tényleges ár > kiválasztott ajánlat > beírt ár > tanult ár > kiinduló ár
  function works(d,rooms,hei,tier,lista){
    const q=quantities(rooms,hei), t=TIERS.indexOf(tier||d.tier), k=LEVELS.find(l=>l[0]===d.szint)[3], L=lista||{}, own=d.mod==='sajat';
    const lump=own&&((d.it.furdoanyag||{}).on!=null?d.it.furdoanyag.on:L.furdoanyag!=null&&k!=='t'&&!BATH.some(i=>(d.it[i]||{}).on));
    const src=own?OWN.concat(EXTRA,ITEMS.filter(i=>i.haz)):ITEMS.concat(EXTRA), kozponti=(d.it.kozpontifutes||{}).on===true;
    const lines=src.filter(i=>!(i.haz&&d.tipus==='lakas')).map(i=>{ const u=d.it[i.id]||{}, n=u.q!=null?u.q:q[i.id], known=L[i.id]!=null&&!(i.id==='munkadij'&&k==='t');
      const p=u.p!=null?u.p:known?L[i.id]:i.ar[t]*(i.id==='munkadij'&&k==='t'?.25:1);   // tisztasági felújításnál a munka töredéke kell
      const on=i.id==='furdoanyag'?lump:lump&&BATH.includes(i.id)||kozponti&&['radiator','futes'].includes(i.id)?false:u.on!=null?u.on:i.szint.includes(k)&&n>0, of=(u.o||[])[u.v], terv=on?Math.round(n*p):0;
      const ajanlat=on&&of&&of.p!=null?Math.round(n*of.p+of.sz):null, teny=on&&u.t!=null?u.t:null;
      return {id:i.id,nev:i.nev,egys:i.egys,q:n,p,on,keres:i.keres||'',meret:i.meret||'',url:i.url,sajat:u.p!=null,forras:u.p!=null?'sajat':known?'tanult':i.forras,terv,ajanlat,teny,total:teny!=null?teny:ajanlat!=null?ajanlat:terv}; });
    const sum=(f,g)=>lines.filter(f).reduce((n,l)=>n+g(l),0), egyeb=d.egyeb.reduce((n,e)=>n+e.p,0), munka=sum(()=>true,l=>l.total)+egyeb;
    // tartalék csak arra kell, aminek még nem ismert a végösszege
    const nyitott=munka-sum(l=>l.teny!=null,l=>l.teny), tart=Math.round(nyitott*d.tart/100), kesz=l=>l.teny!=null;
    return {lines,egyeb,munka,tart,total:munka+tart,area:q.area,butor:sum(l=>['konyhabutor','konyhabutorfm','konyhagep'].includes(l.id),l=>l.total),
      sporol:sum(l=>l.ajanlat!=null,l=>l.terv-l.ajanlat),teny:{db:lines.filter(kesz).length,terv:sum(kesz,l=>l.terv),ossz:sum(kesz,l=>l.teny)}};
  }
  // Egy lakás beírt és tényleges áraiból egységár a következőhöz
  function learn(w,lista){ const o={...lista}; w.lines.forEach(l=>{ if(l.on&&l.q>0&&(l.teny!=null||l.sajat)) o[l.id]=Math.round((l.teny!=null?l.teny:l.terv)/l.q); }); return prices(o); }
  const prices=o=>{ const n={}; if(o&&typeof o==='object') ALL.forEach(i=>{ const v=Object.prototype.hasOwnProperty.call(o,i.id)?num(o[i.id],0,1e8,null):null; if(v!=null) n[i.id]=v; }); return n; };
  // ---- a haszon ----
  // Az adó alapjából magánszemélynél kimarad a bútor és a havi kiadás: óvatos számolás, a könyvelő adhat jobbat.
  function profit(d,reno,butor,over){
    const x={vetel:d.vetel||0,elad:d.elad||0,...over}, b=d.butor?butor||0:0, P=n=>Math.round(n/100);
    const ill=P(x.vetel*d.illetek), ugy=P(x.vetel*d.ugyved), jut=P(x.elad*d.jutalek), papir=100000, havi=Math.round(d.honap*d.havi);
    const ktg=x.vetel+ill+ugy+reno+b+havi+jut+papir, lev=ktg-(d.ado==='ceg'?0:b+havi), alap=Math.max(0,x.elad-lev), ado=Math.round(alap*TAX[d.ado].kulcs);
    return {vetel:x.vetel,illetek:ill,ugyved:ugy,reno,butor:b,havi,jutalek:jut,papir,ado,elad:x.elad,befektet:x.vetel+ill+ugy+reno+b+havi,koltseg:ktg+ado,haszon:x.elad-ktg-ado};
  }
  // Legfeljebb mennyit adj a házért, hogy megmaradjon a cél? A haszon a vételárral szigorúan csökken, ezért felezéssel pontos.
  function maxBuy(d,reno,butor,cel){ const at=v=>profit(d,reno,butor,{vetel:v}).haszon; if(!d.elad||at(0)<cel) return null; let a=0,b=d.elad; for(let i=0;i<60;i++){ const c=(a+b)/2; if(at(c)>=cel) a=c; else b=c; } return Math.floor(a/10000)*10000; }
  const goal=d=>d.cel!=null?d.cel:Math.round((d.elad||0)*.1/10000)*10000;
  // Ugyanez egy fővállalkozó csomagárán (a sáv közepe), a konyhabútorral együtt
  function packageTotal(d,w){ const p=d.tipus==='lakas'&&PACKAGE_FLAT[d.szint]||PACKAGE[d.szint], k=w.butor; return {low:Math.round(p[0]*w.area+k),high:Math.round(p[1]*w.area+k),url:p[2]}; }
  function whatIf(d,reno,butor,pack){ return [['Ha 10%-kal olcsóbban tudod csak eladni',profit(d,reno,butor,{elad:(d.elad||0)*.9}).haszon],['Ha 20%-kal drágább lesz a felújítás',profit(d,Math.round(reno*1.2),butor).haszon],['Ha fél évvel később kel el',profit({...d,honap:d.honap+6},reno,butor).haszon]].concat(pack>reno?[['Ha egy fővállalkozó csinálja, csomagáron',profit(d,pack,butor).haszon]]:[]); }
  const api={DATE,ITEMS,OWN,ALL,BATH,MODES,ALLEGRO_FOTO,allegro,learn,prices,TIERS,LEVELS,PACKAGE,TAX,DUTY,num,quantities,tidy,works,profit,maxBuy,goal,packageTotal,whatIf};
  if(typeof module==='object'&&module.exports) module.exports=api; else root.DRFelujit=api;
})(typeof self!=='undefined'?self:this);
