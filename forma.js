// DREAMR — milyen formájú a termék? A 3D és a fotós nézet ebből rajzol (butor3d.js).
// Tiszta függvény, DOM nélkül: böngészőben window.DRForma, Node-ban require('./forma.js').
// Elsődleges forrás: a termékfotó alapján kézzel írt leírás (forma-foto.js). Ahol nincs: a termék neve, kategóriája, mérete és anyaga a katalógusból; az ismert IKEA-családoknál (CSALAD) a típus általánosan
// ismert felépítése. (docs/v2.md, „3D-formák”).
(function(root,factory){ const api=factory(typeof module==='object'&&module.exports?require('./forma-foto.js'):root.DRFormaFoto); if(typeof module==='object'&&module.exports) module.exports=api; else root.DRForma=api; })(typeof self!=='undefined'?self:this,function(FOTO){
  'use strict';
  // [minta, szín, anyag] — a hosszabb, pontosabb név előbb áll
  const SZIN=[
    [/sötét ?szürke|antracit|grafit/,'#4b4d50'],[/szürkésbarna|taupe/,'#8f8377'],[/világos ?szürke/,'#c3c4c2'],[/szürke/,'#8b8d8a'],
    [/wenge/,'#4a3427','fa'],[/sötét ?barna/,'#4a3427'],[/sötét dió|gesztenye|samoa king/,'#553a2a','fa'],[/dió/,'#7a5536','fa'],[/sötét tölgy|kőris sötét/,'#5f4632','fa'],
    [/artisan tölgy|wotan tölgy|arany tölgy|tölgy craft arany|tölgy grandson|tölgy lefkas/,'#b78a58','fa'],[/sonoma tölgy|tölgy sonoma|sonoma/,'#cdb18d','fa'],[/világos tölgy/,'#d3b78f','fa'],[/tölgy/,'#bf976a','fa'],
    [/fenyő|andersen|nyír/,'#dcc194','fa'],[/bükk/,'#d2a878','fa'],[/bambusz/,'#c9a36b','fa'],[/kőris/,'#d8c4a2','fa'],[/természetes fa|masszív fa/,'#cda677','fa'],
    [/fehér márvány|márvány hatású/,'#e7e4df','ko'],[/fekete márvány/,'#37383b','ko'],
    [/fekete/,'#303134'],[/törtfehér/,'#ece6da'],[/fehér/,'#efece6'],
    [/mélybézs/,'#b39a77'],[/világosbézs/,'#dccfb8'],[/bézs|homok|kasmír|capp?uccino/,'#cdb99a'],
    [/smaragd/,'#2f6b57'],[/zöld/,'#64765b'],[/kék/,'#536b82'],[/bordó/,'#6f2b35'],[/piros/,'#a63a36'],[/öregrózsaszín|rózsaszín/,'#cf9f9b'],[/sárga-barna/,'#b0803c'],[/sárgaréz|arany/,'#c4a052','fem'],
    [/króm|ezüst|rozsdamentes|acél/,'#b9bcc0','fem'],[/barna/,'#7b5a3e'],[/természetes|natúr/,'#cda677','fa'],[/üveg/,'#cfe0e2','uveg']
  ];
  const low=s=>String(s==null?'':s).toLowerCase();
  // A névben talált színek, sorrendben
  function szinek(name){
    let s=low(name).replace(/üvegajtós|fenyő ágyráccsal/g,' '); const out=[];
    for(const [re,hex,m] of SZIN){ let g; while((g=re.exec(s))){ out.push({at:g.index,hex,m:m||null}); s=s.slice(0,g.index)+' '.repeat(g[0].length)+s.slice(g.index+g[0].length); } }
    return out.sort((a,b)=>a.at-b.at).filter((c,i,l)=>l.findIndex(x=>x.hex===c.hex)===i).map(({hex,m})=>({hex,m}));
  }
  // IKEA-családok jellegzetes felépítése
  const CSALAD={
    ektorp:{arm:'gomb',lab:'szoknya'},viskafors:{arm:'doboz',lab:'fa',labszin:'#dcc194'},applaryd:{arm:'vekony',lab:'fem'},'stockholm 2025':{arm:'parna',lab:'fa'},
    strandmon:{tipus:'fules',lab:'fa'},poang:{tipus:'hajlitott'},veinge:{arm:'vekony'},
    lack:{t:5,labv:5,polc:true},torsjo:{kor:true,uveg:true,lab:'keret'},borgeby:{kor:true,lab:'lamella',fa:true},kragsta:{kor:true,lab:'negy'},frotorp:{kor:true,lab:'dob'},
    docksta:{kor:true,lab:'tulipan'},norrmjole:{kor:true,lab:'tulipan'},lisabo:{kor:true,lab:'negy'},morbylanga:{lab:'bak',t:5},
    raskog:{tipus:'kocsi'},forhoja:{tipus:'fakocsi'},vadholma:{tipus:'sziget',nyitott:true},tornviken:{tipus:'sziget',nyitott:true},
    stig:{tipus:'femszek'},dalfred:{tipus:'kerekszek'},franklin:{tipus:'femszek',hat:true},bergmund:{tipus:'karpitos',lab:'fa'},
    markus:{magas:true,kar:true},millberget:{magas:false,kar:true},
    malm:{fej:'lap',fejh:100},slattum:{fej:'karpit',fejh:80},vihals:{fej:'lap'},kleppstad:{fej:'karpit'},kura:{fej:'emelt'},
    besta:{lab:0,ajto:2},fjallbo:{tipus:'femkeret'},tonstad:{lab:10,ajto:3},malta:{},hemdrup:{lab:12},
    kallax:{racs:[2,2],t:4},billy:{},brimnes:{},ivar:{fakeret:true},hejne:{fakeret:true},albert:{fakeret:true},
    kullen:{fiok:2},tolkning:{tipus:'hordo'},micke:{fiok:3},lagkapten:{lab:'negy'},pahl:{lab:'emelo'},
    lauters:{tipus:'harom'},nymane:{tipus:'spot',spot:3},barlast:{tipus:'spot',spot:1},vagsallat:{tipus:'iv'},hansson:{tipus:'spot',spot:1},
    pinntorp:{hat:'palca'},tjusig:{tipus:'padpolc'},trones:{oszlop:1},lohals:{szott:true}
  };
  const ekezet=s=>low(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  function csalad(name){ const n=ekezet(name); let k=''; for(const f in CSALAD) if((n===f||n.startsWith(f+' ')||n.startsWith(f+'/'))&&f.length>k.length) k=f; return k?{nev:k,...CSALAD[k]}:{nev:null}; }
  const szam=(s,re)=>{ const m=re.exec(s); return m?+m[1]:null; };

  const TABLAS=['coffee','dtable','desk','kdesk'], SZEK=['dchair','barstool','ochair'];
  function of(it){
    const cat=it.category||it.id, name=low(it.name), a=((it.variant||{}).attributes||{}).material, anyag=low(a&&a.value||it.material), F=csalad(it.name), w=+it.w||0, d=+it.d||0, h=+it.h||0;
    const cs=szinek(it.name), all=name+' '+anyag, has=re=>re.test(all), nm=re=>re.test(name);
    const fa=cs.find(c=>c.m==='fa'), fem=cs.find(c=>c.m==='fem'), ko=cs.find(c=>c.m==='ko'), sima=cs.find(c=>!c.m), elso=cs.find(c=>c.m!=='uveg')||null, masik=cs.filter(c=>c.m!=='uveg'&&c!==elso)[0]||null;
    const o={cat,csalad:F.nev,biztos:F.nev?'csalad':'nev',test:elso?elso.hex:null,testfa:!!(elso&&elso.m==='fa'),masodik:masik?masik.hex:null,masodikfa:!!(masik&&masik.m==='fa')};
    const femes=/fém|acél|króm|vas/.test(anyag)||nm(/króm|fém/);
    if(cat==='sofa'||cat==='chair'){
      const art=nm(/art-deco/), magas=h>=98;
      o.tipus=F.tipus||(nm(/pihentető/)?'hajlitott':nm(/füles/)?'fules':nm(/heverő/)&&cat==='sofa'?'hevero':(art||nm(/klub/)||(cat==='chair'&&h>0&&h<=80&&w<=78))?'kagylo':'parnas');
      o.arm=F.arm||(cat==='sofa'?(w>=215?'doboz':'vekony'):'vekony'); o.magas=magas; o.bor=has(/bőr/);
      const l=art?{hex:'#c4a052',m:'fem'}:fa&&sima?fa:fem; o.lab=F.lab||(l?(l.m==='fem'?'fem':'fa'):cat==='sofa'&&w>=215?'alacsony':'fa'); o.labszin=F.labszin||(l?l.hex:o.lab==='fem'?'#303134':'#7a5536');
      o.test=(sima||(!fa&&elso)||{}).hex||null; o.testfa=false; o.ules=cat==='sofa'?(w>190?3:w>130?2:1):1;
      if(o.tipus==='hajlitott') o.labszin=fa?fa.hex:'#dcc194';
    } else if(cat==='bed'||cat==='kbed'){
      const karpit=has(/kárpit|textilbőr|szövet/)||(!cs.length&&it.store==='juro')||(!anyag&&nm(/bézs|szürke/)&&!fa), lec=nm(/fenyőfa|masszív|country|farmer/);
      o.fej=F.fej||(h>0&&h<50?'nincs':karpit?'karpit':lec?'lec':'lap'); o.fejh=h>50?h:F.fejh||(o.fej==='nincs'?0:cat==='kbed'?75:92);
      if(F.fej==='karpit'&&h>50) o.fejh=h; if(lec&&!elso){ o.test='#d3ab78'; o.testfa=true; }
      o.fiok=nm(/tárolós|pótágy/)?2:0; o.keskeny=w<125; o.bor=has(/bőr/);
    } else if(TABLAS.includes(cat)){
      const iroda=cat==='desk'||cat==='kdesk';
      o.kor=F.kor||(!iroda&&nm(/kerek|átmérő|átm\d/))||false; o.ovalis=nm(/ovális/);
      o.uveg=F.uveg||(!iroda&&(cs.some(c=>c.m==='uveg')||/^üveg|acél\/üveg/.test(anyag)));
      o.lab=F.lab||(o.kor&&femes?'tulipan':femes?'fem':cat==='coffee'&&(o.uveg||fem)?'keret':iroda&&!nm(/lagkapten/)?'lap':cat==='coffee'&&!fa&&/laminált/.test(anyag)?'lap':'negy');
      if(cat==='coffee'&&!F.lab&&!femes&&!o.uveg&&!o.kor&&w>=95&&!F.nev&&o.lab==='negy') o.polc=true;
      if(F.polc) o.polc=true; o.t=F.t||(ko?2:femes?2.6:3.4); o.labv=F.labv||(femes?3:5.5);
      o.labszin=o.uveg&&fem?fem.hex:masik?masik.hex:fem?fem.hex:femes&&!F.nev?'#303134':null; o.labfa=!!(masik&&masik.m==='fa');
      if(iroda){ o.fiok=F.fiok||szam(name,/(\d) ?fiók/)||(o.lab==='lap'?3:0); o.felepitmeny=h>=95||nm(/felépítmény/); }
    } else if(SZEK.includes(cat)){
      const tomor=/^(tömör|fa\/)/.test(anyag);
      if(cat==='ochair'){ o.tipus=nm(/skid/)?'szanko':'gorgos'; o.magas=F.magas!=null?F.magas:h>=108; o.kar=F.kar||nm(/karfá|skid/)||h>=108; o.halo=has(/háló/); }
      else { o.tipus=F.tipus||(cat==='barstool'?'faszek':nm(/rakásolható/)||/^műanyag/.test(anyag)?'muanyag':(/szövet|bőr|velvet|poliészter|habszivacs/.test(all)&&!tomor)||(cs.length>1&&!tomor)?'karpitos':'faszek');
        o.hat=F.hat!=null?F.hat:cat==='dchair'?(h>=100?'magas':'lec'):h>84; o.lab=F.lab||(fa?'fa':femes?'fem':'fa'); }
      // „szín: váz/ülés” a tömör fa székeknél, „ülés/láb” a kárpitosoknál
      const vaz=fa||(tomor?elso:masik), ul=tomor?masik:cs.find(c=>c!==vaz&&c.m!=='uveg'); o.vaz=vaz?vaz.hex:o.lab==='fem'?'#303134':elso?elso.hex:'#a57c50'; o.vazfa=!!(vaz?vaz.m==='fa':!elso); o.ulesszin=(ul||elso||{}).hex||null; if(cat!=='ochair'&&!tomor&&ul) o.test=ul.hex; o.bor=has(/bőr/);
    } else if(cat==='lamp'){ o.tipus=F.tipus||'ernyos'; o.spot=F.spot||1; o.fem=(fem||(!fa&&elso)||{hex:'#303134'}).hex; o.faszin=fa?fa.hex:'#d8c4a2';
    } else if(cat==='rug'||cat==='runner'||cat==='bathmat'){ o.szott=!!F.szott||/természetes rost/.test(anyag); o.bolyhos=nm(/rövid szálú|fürdő|toalett/)||cat==='bathmat';
    } else if(cat==='island'){ o.tipus=F.tipus||'sziget'; o.lapszin=fa?fa.hex:'#b78a58'; if(sima) { o.test=sima.hex; o.testfa=false; }
    } else {
      // szekrényfélék: ajtó, fiók, polc, tükör, láb
      const kod=/(\d)d(?:(\d)s)?(?![a-z])/.exec(name), polcos=nm(/polcos|könyvespolc|polc\b/), sor=szam(name,/(\d)[ -]?(?:soros|részes|tárolóval|lenyílós)/);
      o.ajto=szam(name,/(\d)[ -]?ajtó/)||(kod?+kod[1]:null)||F.ajto||null; o.fiok=szam(name,/(\d) ?fiók/)||(kod&&kod[2]?+kod[2]:null)||(F.fiok||null);
      if(!o.fiok&&/(\d)s$/.test(name)) o.fiok=+/(\d)s$/.exec(name)[1];
      o.tolo=nm(/toló/); o.tukor=nm(/tükrös/)||/tükör/.test(anyag); o.uvegajto=nm(/üvegajtós/)||F.nev==='havsta'&&cat==='kcabinet'; o.racs=F.racs||null; o.t=F.t||2.2; o.fakeret=!!F.fakeret; o.halo=nm(/háló/);
      o.tipus=F.tipus||null;
      if(cat==='shelf') o.nyitott=o.uvegajto?'uveg':nm(/fiókos/)?'fiokos':'teljes';
      if(cat==='shelving'){ o.nyitott='teljes'; o.femvaz=/fém/.test(anyag)&&!F.fakeret||F.nev===null&&/bror|hyllis|boaxel/.test(ekezet(name)); }
      if(cat==='wardsys') o.nyitott='gardrob';
      if(cat==='shoecab'){ o.sor=sor||(h>110?3:2); o.nyitott=nm(/cipőtartó,|cipőpolc|bambusz/)?'polc':null; }
      if(cat==='nightstand'&&!o.fiok&&o.tipus!=='hordo'){ if(nm(/ajtós/)) { o.fiok=1; o.ajto=1; } else o.fiok=h>0&&h<45?1:2; }
      if(cat==='nightstand'&&nm(/ajtós fiókos/)){ o.fiok=1; o.ajto=1; }
      if(cat==='vanity') { if(nm(/fiókok/)) o.fiok=2; else o.ajto=w>70?2:1; o.kagylo=true; }
      if(cat==='tv'&&!o.ajto&&!o.fiok){ o.ajto=2; o.niche=true; } if(cat==='tv'&&F.lab!=null) o.labmag=F.lab;
      if(cat==='wardrobe'&&!o.ajto) o.ajto=o.tolo?(w>190?3:2):Math.max(1,Math.round(w/50));
      if(cat==='wardrobe') { o.fiok=nm(/fiókok/)?2:o.fiok; o.nyitottoszlop=nm(/nyitott polc/); }
      o.labszin=masik&&masik.hex==='#303134'?masik.hex:null; o.front=masik&&!o.tukor&&!o.labszin?masik.hex:null; o.frontfa=!!(masik&&masik.m==='fa');
      if(!elso&&nm(/country|farmer|free|fenyő/)){ o.test='#d3ab78'; o.testfa=true; }
    }
    if(!o.test&&cat!=='lamp'){ // nincs szín a névben: a kategória szokásos színe, nem a termék adata
      o.szinbecsult=true; const farostos=!['sofa','chair','bed','ochair','rug','runner','bathmat','fridge','vanity'].includes(cat); o.test=cat==='fridge'||cat==='vanity'?'#e6e5e1':cat.includes('rug')||cat==='runner'||cat==='bathmat'?'#c6b28f':farostos?'#bf976a':'#9a9993'; o.testfa=farostos; if(o.fakeret||o.fej==='emelt') o.test='#dcc194'; }
    // ha a termék fotója alapján van leírásunk, az az irányadó
    const id=it.vid||(it.variant||{}).id, foto=FOTO&&id&&FOTO[id]; if(foto){ Object.assign(o,foto); o.biztos='foto'; if(foto.test) o.szinbecsult=false; }
    return o;
  }
  return {of,szinek,csalad,CSALADOK:Object.keys(CSALAD)};
});
