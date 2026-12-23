// DREAMR — Technika réteg (konnektor, kapcsoló, TV/net aljzat, radiátor, klíma) az alaprajzon.
// Tiszta függvények, DOM nélkül: böngészőben window.DRTech, Node-ban require('./technika.js').
//
// Koordináták: a szoba W (vízszintes, a hosszabb oldal) × D cm, mint a layout.js-ben. Egy elem egy falon ül:
//   wall: 'top' | 'bottom' | 'left' | 'right', pos: az elem közepe a fal elejétől cm-ben (felső és alsó falon a bal
//   saroktól, bal és jobb falon a felső saroktól), h: magasság a padlótól cm-ben.
// Az ajtó (layout.js door) zsanérja az offset oldalon, a kilincse az offset+width oldalon van — így rajzolja az alaprajz is.
(function(root,factory){ const api=factory(); if(typeof module==='object'&&module.exports) module.exports=api; else root.DRTech=api; })(typeof self!=='undefined'?self:this,function(){

  const KINDS=['konnektor','kapcsolo','antenna','radiator','klima'];
  // Ajánlott magasság (cm) és szélesség a fal mentén (cm). A magasság tervezési javaslat, nem szabvány.
  const DEF={konnektor:{h:30,w:8},kapcsolo:{h:105,w:8},antenna:{h:30,w:8},radiator:{h:15,w:100},klima:{h:220,w:90}};
  const STATUS=['meglevo','uj','athelyez'];
  const NEAR_WALL=15, RAD_GAP=25, AC_REACH=120, SOCKET_REACH=70, TV_REACH=60, SWITCH_REACH=60;
  const SEATS=['sofa','armchair','bed','kbed','ochair'];
  const TV_KINDS=['tv'];

  const wallLen=(room,wall)=>wall==='left'||wall==='right'?room.D:room.W;
  const clampPos=(room,wall,pos,w=8)=>Math.max(w/2+2,Math.min(wallLen(room,wall)-w/2-2,Math.round(pos)));
  // A fal adott pontja a szoba koordinátáiban.
  function point(room,wall,pos){
    return wall==='top'?{x:pos,y:0}:wall==='bottom'?{x:pos,y:room.D}:wall==='left'?{x:0,y:pos}:{x:room.W,y:pos};
  }
  // Egy bútor doboza melyik fal mentén áll (NEAR_WALL-on belül), és milyen szakaszt takar a falon.
  function wallSpan(box,room,wall,reach=NEAR_WALL){
    const b=box;
    if(wall==='top'&&b.y<=reach) return [b.x,b.x+b.w];
    if(wall==='bottom'&&room.D-(b.y+b.d)<=reach) return [b.x,b.x+b.w];
    if(wall==='left'&&b.x<=reach) return [b.y,b.y+b.d];
    if(wall==='right'&&room.W-(b.x+b.w)<=reach) return [b.y,b.y+b.d];
    return null;
  }
  // A bútor legközelebbi fala.
  function nearestWall(box,room){
    const d={top:box.y,bottom:room.D-(box.y+box.d),left:box.x,right:room.W-(box.x+box.w)};
    return Object.keys(d).sort((a,b)=>d[a]-d[b])[0];
  }
  const along=(box,wall)=>wall==='top'||wall==='bottom'?[box.x,box.x+box.w]:[box.y,box.y+box.d];
  const hits=(span,a,b)=>span&&span[0]<b&&a<span[1];
  // Az ajtónyílás szakasza a falán, és a zsanér / kilincs pozíciója.
  const doorInfo=d=>d?{wall:d.wall,a:d.offset,b:d.offset+d.width,hinge:d.offset,latch:d.offset+d.width}:null;

  // Figyelmeztetések: [{id, level:'warn'|'bad', code, by?}]. A felület fordítja le a kódot szöveggé.
  function analyze({room,door,placed=[],items=[]}){
    const out=[], dr=doorInfo(door), solid=placed.filter(p=>!p.rug);
    items.forEach(it=>{
      const def=DEF[it.k]; if(!def) return;
      const a=it.pos-(it.w||def.w)/2, b=it.pos+(it.w||def.w)/2;
      if(dr&&dr.wall===it.wall&&a<dr.b&&dr.a<b){ out.push({id:it.id,level:'bad',code:'door'}); return; }
      if(it.k==='konnektor'||it.k==='antenna'||it.k==='kapcsolo'){
        const cover=solid.find(p=>hits(wallSpan(p.box,room,it.wall),a,b)&&(p.h||0)>it.h-5);
        if(cover){
          if(TV_KINDS.includes(cover.kind)&&it.k!=='kapcsolo') out.push({id:it.id,level:'ok',code:'behindTv',by:cover.productId||cover.kind});
          else out.push({id:it.id,level:it.k==='kapcsolo'?'bad':'warn',code:'covered',by:cover.productId||cover.kind});
        }
      }
      if(it.k==='kapcsolo'&&dr&&dr.wall===it.wall&&it.pos<dr.a&&dr.a-it.pos<=SWITCH_REACH) out.push({id:it.id,level:'warn',code:'hinge'});
      if(it.k==='radiator'){
        const blk=solid.find(p=>hits(wallSpan(p.box,room,it.wall,RAD_GAP),a,b));
        if(blk) out.push({id:it.id,level:'warn',code:'radiator',by:blk.productId||blk.kind});
      }
      if(it.k==='klima'){
        const seat=solid.find(p=>SEATS.includes(p.kind)&&hits(wallSpan(p.box,room,it.wall,AC_REACH),a-30,b+30));
        if(seat) out.push({id:it.id,level:'warn',code:'klima',by:seat.productId||seat.kind});
      }
    });
    return out;
  }

  // Javaslatok: [{key, k, wall, pos, h, code, move?:id}] — a felület kirajzolja és egy koppintással elfogadható.
  function suggest({room,door,placed=[],items=[],tvWall=false}){
    const out=[], dr=doorInfo(door), solid=placed.filter(p=>!p.rug);
    const has=(k,wall,pos,reach)=>items.some(it=>it.k===k&&it.wall===wall&&Math.abs(it.pos-pos)<=reach);
    const inDoor=(wall,pos)=>dr&&dr.wall===wall&&pos>dr.a-10&&pos<dr.b+10;
    const add=(s)=>{ s.pos=clampPos(room,s.wall,s.pos,DEF[s.k].w); if(inDoor(s.wall,s.pos)) return;
      if(out.some(o=>o.k===s.k&&o.wall===s.wall&&Math.abs(o.pos-s.pos)<SOCKET_REACH)) return; out.push(s); };
    // 1) TV mögé: konnektor és TV/net aljzat
    solid.filter(p=>TV_KINDS.includes(p.kind)).forEach(p=>{
      const w=nearestWall(p.box,room), [s,e]=along(p.box,w), c=(s+e)/2, h=tvWall?115:30;
      if(!has('konnektor',w,c,TV_REACH)) add({key:'tv-k-'+w,k:'konnektor',wall:w,pos:c+15,h,code:'tvSocket'});
      if(!has('antenna',w,c,TV_REACH)) add({key:'tv-a-'+w,k:'antenna',wall:w,pos:c-15,h,code:'tvAntenna'});
    });
    // 2) Ülőbútor / ágy végénél konnektor (állólámpa, telefontöltő)
    solid.filter(p=>p.kind==='sofa'||p.kind==='bed').forEach(p=>{
      const w=nearestWall(p.box,room), [s,e]=along(p.box,w);
      if(p.kind==='bed'){ [s-20,e+20].forEach((pos,i)=>{ if(!has('konnektor',w,pos,SOCKET_REACH)) add({key:'bed-'+i,k:'konnektor',wall:w,pos,h:30,code:'bedSocket'}); }); return; }
      if(!has('konnektor',w,s-15,SOCKET_REACH)&&!has('konnektor',w,e+15,SOCKET_REACH)){ const pos=[s-15,e+15].find(p=>p>10&&p<wallLen(room,w)-10&&!inDoor(w,p)); if(pos!=null) add({key:'sofa',k:'konnektor',wall:w,pos,h:30,code:'sofaSocket'}); }
    });
    // 3) Íróasztal: konnektor az asztal fölött
    solid.filter(p=>p.kind==='desk').forEach(p=>{ const w=nearestWall(p.box,room), [s,e]=along(p.box,w), c=(s+e)/2;
      if(!has('konnektor',w,c,80)) add({key:'desk',k:'konnektor',wall:w,pos:c,h:90,code:'deskSocket'}); });
    // 4) Kapcsoló a kilincs oldalán (ha nincs ott, vagy rossz oldalon van)
    if(dr){
      const latchPos=dr.latch+15, wrong=items.find(it=>it.k==='kapcsolo'&&it.wall===dr.wall&&it.pos<dr.a&&dr.a-it.pos<=SWITCH_REACH);
      const good=items.some(it=>it.k==='kapcsolo'&&it.wall===dr.wall&&it.pos>=dr.b&&it.pos-dr.b<=SWITCH_REACH);
      if(!good&&latchPos<wallLen(room,dr.wall)-6) add({key:'switch',k:'kapcsolo',wall:dr.wall,pos:latchPos,h:105,code:wrong?'switchMove':'switchAdd',move:wrong?wrong.id:undefined});
    }
    // 5) Klíma, ami ülőhelyre fúj: másik fal, ahol nincs ülőbútor előtte
    const warns=analyze({room,door,placed,items});
    items.filter(it=>it.k==='klima'&&warns.some(w=>w.id===it.id&&w.code==='klima')).forEach(it=>{
      const free=['top','right','bottom','left'].filter(w=>w!==it.wall).find(w=>{ const c=wallLen(room,w)/2;
        return !solid.some(p=>SEATS.includes(p.kind)&&hits(wallSpan(p.box,room,w,AC_REACH),c-75,c+75))&&!inDoor(w,c); });
      if(free) add({key:'ac-'+it.id,k:'klima',wall:free,pos:wallLen(room,free)/2,h:220,code:'acMove',move:it.id});
    });
    return out;
  }

  // Elfogadott javaslat: új elem, vagy a meglévő áthelyezése (a régi helyet megjegyezzük a villanyszerelőnek).
  function accept(items,s,newId){
    if(s.move){ return items.map(it=>it.id===s.move?{...it,wall:s.wall,pos:s.pos,h:s.h,st:'athelyez',from:it.from||{wall:it.wall,pos:it.pos,h:it.h}}:it); }
    return items.concat({id:newId,k:s.k,wall:s.wall,pos:s.pos,h:s.h,st:'uj'});
  }

  // Villanyszerelő-lista: falanként, a faltól mért hellyel és magassággal.
  function workList(items){
    const order={top:0,right:1,bottom:2,left:3};
    return items.slice().sort((a,b)=>order[a.wall]-order[b.wall]||a.pos-b.pos).map(it=>({...it,todo:it.st||'meglevo'}));
  }

  // Bemeneti adat szűrése (mentett vagy megosztott tervből).
  function sanitize(list){
    if(!Array.isArray(list)) return [];
    const n=(v,a,b)=>{ const x=+v; return Number.isFinite(x)&&x>=a&&x<=b?Math.round(x):null; };
    const W=['top','bottom','left','right'];
    return list.slice(0,60).filter(it=>it&&KINDS.includes(it.k)&&W.includes(it.wall)&&n(it.pos,0,3000)!=null&&n(it.h,0,600)!=null).map((it,i)=>{
      const o={id:typeof it.id==='string'&&/^[a-z0-9-]{1,20}$/.test(it.id)?it.id:'t'+(i+1),k:it.k,wall:it.wall,pos:n(it.pos,0,3000),h:n(it.h,0,600),st:STATUS.includes(it.st)?it.st:'meglevo'};
      if(it.from&&W.includes(it.from.wall)&&n(it.from.pos,0,3000)!=null&&n(it.from.h,0,600)!=null) o.from={wall:it.from.wall,pos:n(it.from.pos,0,3000),h:n(it.from.h,0,600)};
      return o; });
  }

  return {KINDS,DEF,STATUS,wallLen,clampPos,point,nearestWall,analyze,suggest,accept,workList,sanitize};
});
