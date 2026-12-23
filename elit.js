// DREAMR — „elit” színkombinációk és prémium összhang ellenőrzés (béta)
// Tiszta függvények, DOM nélkül: böngészőben window.DRElit, Node-ban require('./elit.js').
//
// Forrás: dubaji és Beverly Hills-i luxusotthonok tervezői elvei (docs/stilus/elit-tervezes.md):
//  • visszafogott, meleg semleges alap, 60–30–10 arány (alap · másodlagos · hangsúly),
//  • kevés szín, sok textúra (tónus a tónuson), természetes anyagok (travertin, világos tölgy, len, juta),
//  • egyetlen visszafogott hangsúly (sárgaréz, fekete, ködkék vagy terrakotta),
//  • arányok: elég nagy szőnyeg, szimmetria, levegős tér, rétegzett fények.
(function(root,factory){ const api=factory(); if(typeof module==='object'&&module.exports) module.exports=api; else root.DRElit=api; })(typeof self!=='undefined'?self:this,function(){

  // prefer: a palettába illő árnyalat / anyag szavai a termék nevében, címkéjében, színében
  // avoid:  ami kilóg a palettából (a hangsúlyszín a „prefer” része, ha a paletta használja)
  const PALETTES=[
    { id:'dubaj', name:['Dubaj · sivatagi luxus','Dubai · desert luxe'], wall:'cream',
      inspo:['Meleg fehér falak, krémes kő, világos tölgy és visszafogott sárgaréz — tiszta, napfényes nyugalom.','Warm white walls, creamy stone, pale oak and soft brass — clean, sunlit calm.'],
      parts:[{hex:'#efe8dc',w:60,l:['Krémfehér fal','Cream walls']},{hex:'#d6c4a6',w:30,l:['Homok, travertin, világos tölgy','Sand, travertine, pale oak']},{hex:'#b08d57',w:10,l:['Sárgaréz / arany','Brass / gold']}],
      prefer:['fehér','törtfehér','krém','bézs','homok','tölgy','natúr','nyír','juta','rattan','arany','sárgaréz','vászon','világos'],
      avoid:['fekete','antracit','sötét','kék','zöld','piros','sárga','narancs','türkiz','többszínű','mintás','virág'] },
    { id:'ejfel', name:['Dubaj · éjféli márvány','Dubai · midnight marble'], wall:'char',
      inspo:['Szén, acélszürke és sötét kő, egyetlen deszaturált kék hangsúllyal — drámai, mégis csendes.','Charcoal, steel grey and dark stone with one desaturated blue accent — dramatic yet quiet.'],
      parts:[{hex:'#6b7178',w:60,l:['Antracit fal','Charcoal walls']},{hex:'#9aa0a6',w:30,l:['Acélszürke, sötét kő','Steel grey, dark stone']},{hex:'#7d93a6',w:10,l:['Ködkék','Muted blue']}],
      prefer:['szürke','sötétszürke','antracit','fekete','króm','ezüst','kék','acél','márvány'],
      avoid:['sárga','narancs','piros','rózsaszín','türkiz','zöld','többszínű','virág','rattan','fenyő'] },
    { id:'beverly', name:['Beverly Hills · meleg minimal','Beverly Hills · warm minimal'], wall:'greige',
      inspo:['Greige és törtfehér alap, travertin és világos tölgy, vékony fekete keretek — időtlen, nem divatos.','Greige and off-white base, travertine and pale oak, thin black frames — timeless, not trendy.'],
      parts:[{hex:'#ddd5c7',w:60,l:['Meleg greige fal','Warm greige walls']},{hex:'#cdb99a',w:30,l:['Travertin, világos tölgy, len','Travertine, pale oak, linen']},{hex:'#2b2b2b',w:10,l:['Fekete részletek','Black details']}],
      prefer:['fehér','törtfehér','bézs','greige','tölgy','natúr','fekete','vászon','homok','világos'],
      avoid:['kék','zöld','piros','sárga','narancs','türkiz','arany','többszínű','virág','mintás'] },
    { id:'galeria', name:['Galéria · monokróm','Gallery · monochrome'], wall:'white',
      inspo:['Fehér, szürke és fekete, a textúrák játékával — a „csendes luxus” legtisztább formája.','White, grey and black, playing with texture — quiet luxury at its purest.'],
      parts:[{hex:'#f4f3ef',w:60,l:['Tiszta fehér fal','Pure white walls']},{hex:'#b9bcbf',w:30,l:['Világos- és középszürke','Light and mid grey']},{hex:'#1f1f1f',w:10,l:['Mély fekete','Deep black']}],
      prefer:['fehér','szürke','fekete','króm','ezüst','antracit'],
      avoid:['bézs','barna','sárga','narancs','piros','zöld','kék','türkiz','rattan','juta','fenyő','többszínű','virág','arany'] },
    { id:'riviera', name:['Riviéra · világos part','Riviera · coastal light'], wall:'white',
      inspo:['Fehér falak, homok és natúr anyagok, egy csepp ködkék — Malibu és a Côte d’Azur könnyedsége.','White walls, sand and natural fibres, a touch of mist blue — the ease of Malibu and the Côte d’Azur.'],
      parts:[{hex:'#f4f3ef',w:60,l:['Fehér fal','White walls']},{hex:'#e6d8bd',w:30,l:['Homok, juta, nyír','Sand, jute, birch']},{hex:'#9fb4c2',w:10,l:['Ködkék','Mist blue']}],
      prefer:['fehér','bézs','homok','natúr','nyír','juta','rattan','kék','vászon','világos'],
      avoid:['fekete','antracit','sötét','piros','narancs','sárga','türkiz','többszínű','virág'] },
    { id:'terra', name:['Mediterrán · terrakotta','Mediterranean · terracotta'], wall:'travertine',
      inspo:['Travertinszínű falak, dió- és tölgytónusok, egyetlen égetett terrakotta hangsúly — napmeleg elegancia.','Travertine walls, walnut and oak tones, one burnt terracotta accent — sun-warmed elegance.'],
      parts:[{hex:'#dccdb4',w:60,l:['Travertin fal','Travertine walls']},{hex:'#a7845f',w:30,l:['Dió, tölgy, len','Walnut, oak, linen']},{hex:'#c0714f',w:10,l:['Terrakotta','Terracotta']}],
      prefer:['bézs','barna','tölgy','dió','natúr','terrakotta','juta','rattan','vászon','homok'],
      avoid:['kék','zöld','türkiz','fekete','antracit','króm','ezüst','többszínű','virág'] }
,
    { id:'hegyi', name:["Hegyi reggel","Mountain morning"], wall:'white',
      inspo:["Tört fehér alap, friss zöld és tiszta kék — mint egy reggeli kilátás a hegyekből.","Off-white base, fresh green and clear blue — like a morning mountain view."],
      parts:[{hex:'#F4F1EA',w:60,l:["Tört fehér fal","Off-white walls"]},{hex:'#7DB37A',w:30,l:["Friss zöld, natúr fa","Fresh green, natural wood"]},{hex:'#2E6FB0',w:10,l:["Tiszta kék","Clear blue"]}],
      prefer:['fehér','törtfehér','zöld','kék','natúr','nyír','tölgy','vászon','világos'],
      avoid:['fekete','antracit','piros','narancs','arany','többszínű','virág'] },
    { id:'ejkek', name:["Éjkék és arany","Midnight blue & gold"], wall:'white',
      inspo:["Világos fal, mély éjkék textil és egy kevés arany — elegáns, esti hangulat.","Light walls, deep midnight-blue textiles and a little gold — elegant evening mood."],
      parts:[{hex:'#E6ECF5',w:60,l:["Halvány kékesfehér fal","Pale blue-white walls"]},{hex:'#1B2A4A',w:30,l:["Éjkék textil, bársony","Midnight-blue textiles, velvet"]},{hex:'#E8B93E',w:10,l:["Arany, sárgaréz","Gold, brass"]}],
      prefer:['kék','sötétkék','fehér','arany','sárgaréz','bársony','szürke'],
      avoid:['narancs','piros','rózsaszín','türkiz','rattan','fenyő','többszínű','virág'] },
    { id:'zsalya', name:["Zsálya és púder","Sage & powder"], wall:'sage',
      inspo:["Zsályazöld fal, natúr fa és egy csepp púderrózsaszín — nyugodt, lágy tér.","Sage walls, natural wood and a hint of powder pink — calm and soft."],
      parts:[{hex:'#E4EDE0',w:60,l:["Zsályazöld fal","Sage walls"]},{hex:'#6E9B6B',w:30,l:["Zsálya, natúr fa, len","Sage, natural wood, linen"]},{hex:'#F2A7B5',w:10,l:["Púderrózsaszín","Powder pink"]}],
      prefer:['zöld','zsálya','natúr','tölgy','nyír','vászon','fehér','rózsaszín','bézs'],
      avoid:['fekete','antracit','piros','narancs','kék','többszínű'] },
    { id:'levendula', name:["Levendula","Lavender"], wall:'white',
      inspo:["Fehér alap, levendulalila párnák és függöny, egy kis arany — Provence finoman.","White base, lavender cushions and curtains, a little gold — Provence, gently."],
      parts:[{hex:'#F1EEF6',w:60,l:["Halvány lila-fehér fal","Pale lilac-white walls"]},{hex:'#8E7CB8',w:30,l:["Levendula textil","Lavender textiles"]},{hex:'#E8B93E',w:10,l:["Arany részletek","Gold details"]}],
      prefer:['lila','levendula','fehér','szürke','arany','vászon','világos'],
      avoid:['narancs','piros','zöld','barna','fekete','többszínű'] },
    { id:'tenger', name:["Tengerpart","Seaside"], wall:'white',
      inspo:["Fehér falak, tengerkék és homokszín, natúr szálak — friss, nyári könnyedség.","White walls, sea blue and sand, natural fibres — fresh summer ease."],
      parts:[{hex:'#EAF4F6',w:60,l:["Fehér fal","White walls"]},{hex:'#2F7F8C',w:30,l:["Tengerkék, türkiz","Sea blue, teal"]},{hex:'#F2C9A0',w:10,l:["Homok, barack","Sand, peach"]}],
      prefer:['fehér','kék','türkiz','homok','juta','rattan','natúr','nyír','vászon'],
      avoid:['fekete','antracit','piros','lila','arany','többszínű'] },
    { id:'dio', name:["Dió és bézs","Walnut & beige"], wall:'sand',
      inspo:["Bézs falak, sötét diófa és bőr, egy kevés arany — meleg, klubszerű elegancia.","Beige walls, dark walnut and leather, a little gold — warm club-like elegance."],
      parts:[{hex:'#EFE6D8',w:60,l:["Bézs fal","Beige walls"]},{hex:'#6B4A32',w:30,l:["Dió, bőr, barna","Walnut, leather, brown"]},{hex:'#C9A24B',w:10,l:["Arany okker","Gold ochre"]}],
      prefer:['bézs','barna','dió','bőr','tölgy','natúr','arany','homok','krém'],
      avoid:['kék','zöld','türkiz','lila','rózsaszín','króm','többszínű'] },
    { id:'grafit', name:["Grafit és réz","Graphite & copper"], wall:'grey',
      inspo:["Világosszürke fal, grafit bútor és egy réz-narancs hangsúly — modern, városi.","Light grey walls, graphite furniture and one copper accent — modern and urban."],
      parts:[{hex:'#ECEDEF',w:60,l:["Világosszürke fal","Light grey walls"]},{hex:'#3B4048',w:30,l:["Grafit, antracit","Graphite, charcoal"]},{hex:'#D9825B',w:10,l:["Réz, égetett narancs","Copper, burnt orange"]}],
      prefer:['szürke','antracit','grafit','fekete','fém','narancs','réz','beton'],
      avoid:['rózsaszín','lila','türkiz','rattan','virág','többszínű'] },
    { id:'oliva', name:["Olíva és vaj","Olive & butter"], wall:'cream',
      inspo:["Krémfehér fal, olívazöld kárpit és vajsárga — vidéki, mégis letisztult.","Cream walls, olive upholstery and butter yellow — rustic yet clean."],
      parts:[{hex:'#EEF0E2',w:60,l:["Krémfehér fal","Cream walls"]},{hex:'#7A8450',w:30,l:["Olívazöld, natúr fa","Olive green, natural wood"]},{hex:'#E9D7A8',w:10,l:["Vajsárga","Butter yellow"]}],
      prefer:['zöld','oliva','krém','bézs','natúr','tölgy','juta','sárga','vászon'],
      avoid:['kék','lila','rózsaszín','fekete','króm','többszínű'] },
    { id:'pudder', name:["Púder és kék","Powder & blue"], wall:'white',
      inspo:["Púderrózsaszín és fehér, egy hideg kék hangsúllyal — gyengéd, de nem édes.","Powder pink and white with a cool blue accent — gentle, not sugary."],
      parts:[{hex:'#F8ECEC',w:60,l:["Púderfehér fal","Powder-white walls"]},{hex:'#D7A1A6',w:30,l:["Púderrózsaszín textil","Powder-pink textiles"]},{hex:'#5E7A8C',w:10,l:["Ködkék","Mist blue"]}],
      prefer:['rózsaszín','púder','fehér','kék','szürke','vászon','világos'],
      avoid:['narancs','sárga','zöld','barna','fekete','többszínű'] },
    { id:'erdo', name:["Erdő","Forest"], wall:'sage',
      inspo:["Zsályás fal, mély erdőzöld kárpit és meleg fa — mint egy erdei ház.","Sage walls, deep forest-green upholstery and warm wood — like a cabin in the woods."],
      parts:[{hex:'#E9EFE9',w:60,l:["Halvány zsálya fal","Pale sage walls"]},{hex:'#2F5D46',w:30,l:["Erdőzöld, sötét fa","Forest green, dark wood"]},{hex:'#D8B27A',w:10,l:["Meleg tölgy, karamell","Warm oak, caramel"]}],
      prefer:['zöld','sötétzöld','tölgy','dió','barna','natúr','bőr','juta'],
      avoid:['rózsaszín','lila','kék','türkiz','króm','többszínű'] }
  ];
  // Saját összeállítás: 9 színcsalád × 5 árnyalat. A kiválasztott árnyalatok családja adja az „illik” szavakat;
  // saját palettánál semmit nem minősítünk „kilógónak” (nem tudjuk, mit szeretnél kerülni).
  const FAMILIES=[
    {id:'feher',name:['Fehér és szürke','White & grey'],shades:['#FFFFFF','#F2F3F5','#D5DCE6','#9AA3AF','#4B5563'],words:['fehér','szürke','ezüst','króm','antracit']},
    {id:'bezs',name:['Bézs és homok','Beige & sand'],shades:['#FAF4EA','#F1E4CC','#E2CDA6','#C9A97A','#A6845A'],words:['bézs','homok','krém','natúr','juta','vászon']},
    {id:'barna',name:['Barna és fa','Brown & wood'],shades:['#E8D5C0','#C49A6C','#8C6F4E','#6B4A32','#432E20'],words:['barna','tölgy','dió','natúr','rattan','bőr']},
    {id:'zold',name:['Zöld','Green'],shades:['#E4EDE0','#B7D3B2','#7DB37A','#4F7D4C','#2F5D46'],words:['zöld','zsálya','oliva']},
    {id:'kek',name:['Kék','Blue'],shades:['#EAF4FB','#BFE0F7','#7FB3E0','#2E6FB0','#1D4C80'],words:['kék','türkiz']},
    {id:'ejkek',name:['Éjkék','Midnight blue'],shades:['#D6DEEA','#8FA2C0','#36507A','#1B2A4A','#0A1A33'],words:['kék','sötétkék']},
    {id:'rozsa',name:['Rózsa és korall','Rose & coral'],shades:['#FBE9EA','#F2A7B5','#E9846F','#C0704A','#8E3B3B'],words:['rózsaszín','korall','terrakotta','piros']},
    {id:'sarga',name:['Sárga és arany','Yellow & gold'],shades:['#FBF3DE','#F6E3AC','#E8B93E','#C9A24B','#8A6A1F'],words:['sárga','arany','sárgaréz','mustár']},
    {id:'lila',name:['Lila','Purple'],shades:['#F1EEF6','#D4CBE6','#A99BD0','#8E7CB8','#5B4B8A'],words:['lila','levendula']}];
  const famOf=hex=>FAMILIES.find(f=>f.shades.includes(String(hex||'').toUpperCase()))||null;
  const HEX=/^#[0-9a-fA-F]{6}$/;
  let CUSTOM=null;
  // c: {wall, main, accent} hex színek (csak a családok árnyalatai fogadhatók el)
  function custom(c){
    if(!c||![c.wall,c.main,c.accent].every(h=>HEX.test(h||'')&&famOf(h))) return null;
    const fam=[c.wall,c.main,c.accent].map(famOf), words=[...new Set(fam.flatMap(f=>f.words))];
    return {id:'sajat',custom:true,name:['Saját összeállítás','My own palette'],wall:null,
      inspo:['A te színeid: '+fam.map(f=>f.name[0].toLowerCase()).join(', ')+'.','Your colours: '+fam.map(f=>f.name[1].toLowerCase()).join(', ')+'.'],
      parts:[{hex:c.wall.toUpperCase(),w:60,l:['Fal','Walls']},{hex:c.main.toUpperCase(),w:30,l:['Fő szín','Main colour']},{hex:c.accent.toUpperCase(),w:10,l:['Kiemelés','Accent']}],
      prefer:words,avoid:[]};
  }
  function setCustom(c){ CUSTOM=custom(c); return CUSTOM; }
  // A legközelebbi kapható falszín (a festéklistában szereplő színek közül), egyszerű RGB-távolsággal.
  function nearestWall(hex,colors){
    const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)); if(!HEX.test(hex||'')||!Array.isArray(colors)||!colors.length) return null;
    const [r,g,b]=rgb(hex); let best=null,bd=Infinity;
    colors.forEach(c=>{ if(!HEX.test(c.hex||'')) return; const [x,y,z]=rgb(c.hex), d=(r-x)**2+(g-y)**2+(b-z)**2; if(d<bd){ bd=d; best=c; } });
    return best;
  }
  const byId=id=>id==='sajat'?CUSTOM:(PALETTES.find(p=>p.id===id)||null);
  const norm=s=>String(s||'').toLowerCase();

  // Mennyire illik egy termék a palettába: 1 = illik, 0.5 = semleges / ismeretlen, 0 = kilóg.
  // A termék színe (bolti adat), neve és változatcímkéje alapján.
  function tone(o,paletteId){
    const p=byId(paletteId); if(!p||!o) return 0.5;
    const v=o.variant||{}, txt=norm([v.attributes&&v.attributes.color&&v.attributes.color.value,o.name,v.label&&v.label.hu,v.name&&v.name.hu].filter(Boolean).join(' '));
    if(p.avoid.some(w=>txt.includes(w))) return 0;
    if(p.prefer.some(w=>txt.includes(w))) return 1;
    return 0.5;
  }

  // Prémium összhang: tervezői szabályok a jelenlegi összeállításra.
  // in: {room, palette, items:[{id, category, plan, w, d, qty, on, product}], roomArea (cm²), furnArea (cm²)}
  // out: [{id, ok, tip:[hu,en], label:[hu,en]}] — csak a helyiségre értelmezhető szabályok.
  function check(inp){
    const out=[], on=(inp.items||[]).filter(i=>i.on), find=c=>on.find(i=>i.category===c||i.id===c);
    const add=(id,ok,label,tip)=>out.push({id,ok:!!ok,label,tip});
    // 1) szőnyeg arányban a kanapéval / ággyal (a kanapé legalább első lábai a szőnyegen)
    const sofa=find('sofa'), bed=find('bed')||find('kbed'), rug=find('rug');
    if((sofa||bed)&&inp.room!=='konyha'){
      const anchor=sofa||bed, rw=rug?Math.max(rug.w,rug.d):0;
      add('rug',rug&&rw>=anchor.w+20,['Elég nagy szőnyeg','Rug in proportion'],
        rug?['A szőnyeg legyen legalább 20 cm-rel szélesebb, mint a '+(sofa?'kanapé':'ágy')+' — a túl kicsi szőnyeg „úszik”, olcsóbb hatást kelt.','Make the rug at least 20 cm wider than the '+(sofa?'sofa':'bed')+' — an undersized rug floats and looks cheaper.']
           :['Tegyél be szőnyeget: összefogja a bútorcsoportot, és textúrát ad.','Add a rug: it anchors the furniture group and adds texture.']);
    }
    // 2) szimmetria: franciaágy mellé két éjjeliszekrény
    if(bed&&bed.w>=140){ const ns=find('nightstand');
      add('symmetry',ns&&ns.qty>=2,['Szimmetria','Symmetry'],['Franciaágy mellé két egyforma éjjeliszekrény — a szimmetria a luxusotthonok alapja.','Two matching nightstands beside a double bed — symmetry is the backbone of luxury homes.']); }
    // 3) rétegzett fények (lakóterekben)
    if(['nappali','haloszoba','vendeg','dolgozo','etkezo','gyerek'].includes(inp.room))
      add('light',!!find('lamp'),['Rétegzett fények','Layered lighting'],['A mennyezeti fény mellé kell egy alacsonyabb, meleg fényforrás (állólámpa) — este ettől lesz „szállodai” a hangulat.','Add a lower, warm light source (floor lamp) besides the ceiling light — that creates the hotel-like evening mood.']);
    // 4) levegő: a bútor a padló legfeljebb ~45%-a
    if(inp.roomArea>0){ const pct=Math.round(inp.furnArea/inp.roomArea*100);
      add('air',pct<=45,['Levegős tér','Room to breathe'],['A prémium hatás a szabad padlótól jön: '+pct+'% most a bútor — kevesebb, de nagyobb, jobb darab.','Premium comes from open floor: furniture covers '+pct+'% now — fewer, larger, better pieces.']); }
    // 5) színösszhang a választott palettával
    if(inp.palette&&byId(inp.palette)){
      const scored=on.filter(i=>i.product).map(i=>tone(i.product,inp.palette)), good=scored.filter(s=>s>=0.5).length;
      const bad=on.filter(i=>i.product&&tone(i.product,inp.palette)===0).map(i=>i.name).filter(Boolean);
      add('palette',scored.length&&!bad.length,['Színösszhang','Colour harmony'],
        bad.length?['Kilóg a színvilágból: '+bad.slice(0,3).join(', ')+'. Cseréld a ◀ ▶ nyilakkal egy palettába illőre.','Out of palette: '+bad.slice(0,3).join(', ')+'. Swap it with the ◀ ▶ arrows.']
                  :['Minden tétel a(z) „'+byId(inp.palette).name[0]+'” színvilágba illik ('+good+'/'+scored.length+').','Every item fits the “'+byId(inp.palette).name[1]+'” palette ('+good+'/'+scored.length+').']);
    }
    return out;
  }
  const score=list=>list.length?Math.round(list.filter(x=>x.ok).length/list.length*100):null;

  return {PALETTES,FAMILIES,famOf,custom,setCustom,nearestWall,byId,tone,check,score};
});
