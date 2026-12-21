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
  ];
  const byId=id=>PALETTES.find(p=>p.id===id)||null;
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

  return {PALETTES,byId,tone,check,score};
});
