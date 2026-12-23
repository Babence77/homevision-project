// DREAMR — festékszámítás (a festék fül motorja). Tiszta függvények, böngészőben és node-ban is futnak.
// Elv: a felület a falakból (ajtó/ablak levonva) és opcionálisan a mennyezetből áll; a literigény a gyártói
// kiadósságból (m²/l/réteg) jön; a dobozokat a legolcsóbb, a szükséges mennyiséget lefedő kombinációban adjuk meg.
(function(root,factory){ const api=factory(); if(typeof module==='object'&&module.exports) module.exports=api; else root.DRFestek=api; })(typeof self!=='undefined'?self:this,function(){
  const OPENINGS=5; // m² — egy átlagos ajtó + ablak

  // A legolcsóbb doboz-kombináció, amely legalább `liters` litert ad. Tied esetén a kevesebb maradék, majd a kevesebb doboz nyer.
  function cheapest(liters,sizes){
    const ok=(sizes||[]).filter(s=>s&&s.liters>0&&s.price>0);
    if(!(liters>0)||!ok.length) return {cans:[],liters:0,cost:0};
    const STEP=0.5, need=Math.ceil(liters/STEP-1e-9), maxL=Math.max(...ok.map(s=>Math.round(s.liters/STEP)));
    const N=need+maxL, best=new Array(N+1).fill(null); best[0]={cost:0,n:0,pick:null,prev:-1};
    for(let v=0;v<=N;v++){ const b=best[v]; if(!b) continue;
      ok.forEach((s,i)=>{ const w=v+Math.round(s.liters/STEP); if(w>N) return; const c=b.cost+s.price, cur=best[w];
        if(!cur||c<cur.cost||(c===cur.cost&&b.n+1<cur.n)) best[w]={cost:c,n:b.n+1,pick:i,prev:v}; }); }
    let at=-1; for(let v=need;v<=N;v++){ const b=best[v]; if(b&&(at<0||b.cost<best[at].cost||(b.cost===best[at].cost&&v<at))) at=v; }
    const count={}; for(let v=at;v>0;v=best[v].prev){ const i=best[v].pick; count[i]=(count[i]||0)+1; }
    const cans=Object.keys(count).map(i=>({...ok[i],count:count[i]})).sort((a,b)=>b.liters-a.liters);
    return {cans,liters:cans.reduce((a,c)=>a+c.liters*c.count,0),cost:best[at].cost};
  }
  const wallArea=(L,W,H,openings=OPENINGS)=>Math.max(2*(L+W)*H-openings,0);

  // ---- Pontos mérés (Festék fül, „Méretek”) ----
  // Nyílásfajták: ablak és ajtó (levonjuk, a kávát — a nyílás körüli falrészt — hozzáadjuk), beépített bútor / csempe
  // (levonjuk), kiugrás / pillér (két oldalát hozzáadjuk). Minden méret cm-ben jön, m²-ben számolunk.
  const OP_KINDS=['ablak','ajto','beepitett','kiugras'];
  // Becsléshez szabványos nyílásméretek (m): ablak 120 × 140, ajtó 90 × 210.
  const STD={ablak:[1.2,1.4],ajto:[0.9,2.1]};
  // Ráhagyás a fal állapota szerint; becslésnél +5%, mert a méretek bizonytalanok.
  const SURFACES={sima:0.10,uj:0.15,durva:0.20}, ESTIMATE_EXTRA=0.05;
  const num=v=>{ const x=+v; return Number.isFinite(x)&&x>0?x:0; };
  function opEffect(o){
    const w=num(o&&o.w)/100,h=num(o&&o.h)/100,d=num(o&&o.d)/100, k=o&&o.k;
    if(k==='kiugras') return {sub:0,add:2*d*h};
    if(k==='ablak'||k==='ajto') return {sub:w*h,add:(2*h+w)*d};
    if(k==='beepitett') return {sub:w*h,add:0};
    return {sub:0,add:0};
  }
  // walls: [{len,h,ops:[{k,w,h,d}]}] (cm). Visszaad: falankénti bruttó és nettó, összesen.
  function exactWalls(walls){
    const list=(walls||[]).map(w=>{ const gross=num(w.len)*num(w.h)/1e4; let sub=0,add=0;
      const ops=(w.ops||[]).filter(o=>OP_KINDS.includes(o.k)).map(o=>{ const e=opEffect(o); sub+=e.sub; add+=e.add; return {...o,...e}; });
      return {gross,sub,add,ops,net:Math.max(gross-sub+add,0)}; });
    return {walls:list,net:list.reduce((a,w)=>a+w.net,0)};
  }
  // Becslés: a szoba méretéből és a megadott ablak- / ajtószámból, szabványos méretekkel.
  function estimateWalls({L,W,H,win=1,door=1}){
    const open=Math.max(0,win|0)*STD.ablak[0]*STD.ablak[1]+Math.max(0,door|0)*STD.ajto[0]*STD.ajto[1];
    return Math.max(2*(L+W)*H-open,0);
  }
  const extraFor=(surface,estimate)=>(SURFACES[surface]??SURFACES.sima)+(estimate?ESTIMATE_EXTRA:0);

  // Egy helyiség festékterve. line: a festékcsalád (data/festekek.json lines[]), primer: az alapozó.
  function plan({L,W,H,line,primer,ceiling=false,usePrimer=false,openings=OPENINGS,net=null,extra=0}){
    if(!line||!(L>0&&W>0&&H>0)) return null;
    const coats=line.coats||2, cov=line.coverage.value;
    // net: ha megvan a pontos (vagy becsült) falfelület, azzal számolunk; extra: ráhagyás (0,1 = +10%)
    const walls=net!=null&&net>=0?net:wallArea(L,W,H,openings), ceil=ceiling?L*W:0, k=1+(extra>0?extra:0);
    const wallL=walls*coats/cov*k, ceilL=ceil*coats/cov*k;
    const wall=cheapest(wallL,line.sizes), ceil2=ceiling?cheapest(ceilL,line.sizes):null;
    const prim=usePrimer&&primer?(()=>{ const l=(walls+ceil)/primer.coverage.value*k; return {need:l,...cheapest(l,primer.sizes)}; })():null;
    return {walls,ceil,coats,coverage:cov,extra:k-1,estimated:line.coverage.status!=='verified',
      wall:{need:wallL,...wall}, ceiling:ceil2&&{need:ceilL,...ceil2}, primer:prim,
      cost:wall.cost+(ceil2?ceil2.cost:0)+(prim?prim.cost:0)};
  }
  // A teljes ház festéklistája: festékcsaládonként és színenként összevonva, újra optimalizált dobozokkal
  // (két szoba maradéka együtt sokszor egy dobozzal kevesebb).
  function house(rooms,data){
    const groups={}, add=(key,label,line,need,sizes)=>{ const g=groups[key]||(groups[key]={key,label,line,need:0,sizes}); g.need+=need; };
    rooms.forEach(r=>{ const line=data.lines.find(l=>l.id===r.line)||data.lines[0]; const p=plan({...r,line,primer:data.primer}); if(!p) return;
      add(line.id+':'+r.color,r.color,line,p.wall.need,line.sizes);
      if(p.ceiling) add(line.id+':white',  'white',line,p.ceiling.need,line.sizes);
      if(p.primer) add('primer','primer',null,p.primer.need,data.primer.sizes); });
    const list=Object.values(groups).map(g=>({...g,...cheapest(g.need,g.sizes)}));
    return {list,cost:list.reduce((a,g)=>a+g.cost,0)};
  }
  return {OPENINGS,OP_KINDS,STD,SURFACES,ESTIMATE_EXTRA,cheapest,wallArea,opEffect,exactWalls,estimateWalls,extraFor,plan,house};
});
