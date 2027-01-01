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
    return {area:r1(area),bontas:r1(area),aljzat:r1(area),villany:r1(area),viz:r1(area),futes:area?1:0,furdo:N(r=>r.room==='furdo'),wc:N(r=>r.room==='wc'),konyha:N(r=>r.room==='konyha'),konyhabutor:N(r=>r.room==='konyha'),
      festes:Math.round(walls+area),melegpadlo:r1(S(r=>!WET.includes(r.room)&&!TILE.includes(r.room))),jarolap:r1(S(r=>TILE.includes(r.room))),ajto:rooms.length,
      ablak:rooms.reduce((n,r)=>n+(WINDOW[r.room]||0),0),szigeteles:Math.round(4*Math.sqrt(foot)*1.1*(hei+.4)*.85),fodem:Math.round(foot),teto:Math.round(foot*1.35),kert:area?1:0};
  }
  // ---- a felhasználó adatai: csak ismert mező és érték ----
  function tidy(d){
    const o=d&&typeof d==='object'?d:{}, f=(v,a,b,x)=>num(v,a,b,x), it={};
    if(o.it&&typeof o.it==='object') ITEMS.forEach(i=>{ const q=o.it[i.id]; if(!q||typeof q!=='object') return; const n={}; if(typeof q.on==='boolean') n.on=q.on; const m=f(q.q,0,5000,null), p=f(q.p,0,1e8,null); if(m!=null) n.q=m; if(p!=null) n.p=p; if(Object.keys(n).length) it[i.id]=n; });
    return {vetel:f(o.vetel,0,1e10,null),elad:f(o.elad,0,1e10,null),keret:f(o.keret,0,1e10,null),cel:f(o.cel,0,1e10,null),tipus:o.tipus==='lakas'?'lakas':'haz',szint:LEVELS.some(l=>l[0]===o.szint)?o.szint:'belso',tier:TIERS.includes(o.tier)?o.tier:'kozep',it,
      egyeb:(Array.isArray(o.egyeb)?o.egyeb:[]).filter(e=>e&&typeof e==='object').slice(0,8).map(e=>({n:typeof e.n==='string'?e.n.replace(/[\u0000-\u001f]/g,' ').slice(0,60):'',p:f(e.p,0,1e9,0)})),
      tart:f(o.tart,0,50,15),illetek:DUTY.includes(o.illetek)?o.illetek:4,ugyved:f(o.ugyved,0,5,1.27),jutalek:f(o.jutalek,0,10,3.81),honap:f(o.honap,0,60,8),havi:f(o.havi,0,1e7,60000),ado:Object.keys(TAX).includes(o.ado)?o.ado:'uzlet',butor:o.butor!==false};
  }
  // ---- a felújítás tételei ----
  function works(d,rooms,hei,tier){
    const q=quantities(rooms,hei), t=TIERS.indexOf(tier||d.tier), k=LEVELS.find(l=>l[0]===d.szint)[3];
    const lines=ITEMS.filter(i=>!(i.haz&&d.tipus==='lakas')).map(i=>{ const u=d.it[i.id]||{}, n=u.q!=null?u.q:q[i.id], p=u.p!=null?u.p:i.ar[t], on=u.on!=null?u.on:i.szint.includes(k)&&n>0;
      return {id:i.id,nev:i.nev,egys:i.egys,q:n,p,on,sajat:u.p!=null,forras:u.p!=null?'sajat':i.forras,url:i.url,total:on?Math.round(n*p):0}; });
    const egyeb=d.egyeb.reduce((n,e)=>n+e.p,0), munka=lines.reduce((n,l)=>n+l.total,0)+egyeb, tart=Math.round(munka*d.tart/100);
    return {lines,egyeb,munka,tart,total:munka+tart,area:q.area,m2:q.area?Math.round((munka-(lines.find(l=>l.id==='konyhabutor')||{total:0}).total)/q.area):0};
  }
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
  function packageTotal(d,w){ const p=d.tipus==='lakas'&&PACKAGE_FLAT[d.szint]||PACKAGE[d.szint], k=(w.lines.find(l=>l.id==='konyhabutor')||{total:0}).total; return {low:Math.round(p[0]*w.area+k),high:Math.round(p[1]*w.area+k),url:p[2]}; }
  function whatIf(d,reno,butor,pack){ return [['Ha 10%-kal olcsóbban tudod csak eladni',profit(d,reno,butor,{elad:(d.elad||0)*.9}).haszon],['Ha 20%-kal drágább lesz a felújítás',profit(d,Math.round(reno*1.2),butor).haszon],['Ha fél évvel később kel el',profit({...d,honap:d.honap+6},reno,butor).haszon]].concat(pack>reno?[['Ha egy fővállalkozó csinálja, csomagáron',profit(d,pack,butor).haszon]]:[]); }
  const api={DATE,ITEMS,TIERS,LEVELS,PACKAGE,TAX,DUTY,num,quantities,tidy,works,profit,maxBuy,goal,packageTotal,whatIf};
  if(typeof module==='object'&&module.exports) module.exports=api; else root.DRFelujit=api;
})(typeof self!=='undefined'?self:this);
