// DREAMR — katalógus-betöltő és -index (3. szakasz, C01–C02)
// A termékadat a data/catalog.json-ban él; az app és az árfrissítő ezt használja (nem JavaScript-sorokat).
// Böngészőben: window.DRCatalog — betölti a katalógust és a régi sorrend-táblát, majd elindítja az appot.
// Node-ban (tesztek, eszközök): require('./catalog.js').fromJSON(catalog, legacy)
(function(root,factory){ const api=factory(); if(typeof module==='object'&&module.exports) module.exports=api; else root.DRCatalog=api; })(typeof self!=='undefined'?self:this,function(){

  function fromJSON(catalog,legacy){
    const variants=new Map(), byUrl=new Map(), byLegacy=new Map(), products=new Map();
    for(const p of catalog.products){
      products.set(p.id,p);
      for(const v of p.variants){
        if(variants.has(v.id)) throw new Error('Ismétlődő változatazonosító: '+v.id);
        const item=toItem(p,v);
        variants.set(v.id,item);
        [v.urls.canonical,v.urls.buy,...(v.urls.previous||[]).map(x=>x.url)].forEach(u=>{ if(u&&!byUrl.has(u)) byUrl.set(u,item); });
        (v.legacyKeys||[]).forEach(k=>{ (byLegacy.get(k)||byLegacy.set(k,[]).get(k)).push(item); });
      }
    }
    // Választék ellenőrzése: minden hivatkozott azonosító létezzen
    const missing=[];
    Object.values(catalog.assortment.pools).flat().forEach(id=>{ if(!variants.has(id)) missing.push(id); });
    const prim=catalog.assortment.primary;
    Object.values(prim.roomStyle).forEach(st=>Object.values(st).forEach(sl=>Object.values(sl).forEach(id=>{ if(!variants.has(id)) missing.push(id); })));
    Object.values(prim.style).forEach(sl=>Object.values(sl).forEach(id=>{ if(!variants.has(id)) missing.push(id); }));
    if(missing.length) throw new Error('A választékban ismeretlen azonosító: '+[...new Set(missing)].join(', '));

    // Egy szoba tételei a választott stílusban — az alapajánlat elöl, utána a kategória sorrendje.
    function slotsFor(room,style){
      return (catalog.rooms[room]||[]).map(s=>{
        let ids=(catalog.assortment.pools[s.pool]||[]).slice();
        const primary=s.primary==='roomStyle'?prim.roomStyle[room]?.[style]?.[s.slot]:s.primary==='style'?prim.style[style]?.[s.slot]:null;
        if(primary) ids=[primary,...ids.filter(x=>x!==primary)];
        if(s.limit) ids=ids.slice(0,s.limit);
        // 5. szakasz: role = a szoba fő funkciója (required) vagy opcionális; primaryVid = a stílus alapajánlata (rangsoroláshoz)
        return {id:s.slot,category:s.pool,role:s.role||'optional',primaryVid:primary||null,options:ids.map(id=>variants.get(id))};
      });
    }
    // Régi (v1) mentés fordítása: sorszám vagy régi kulcs → változatazonosító
    function legacyVariant(room,style,slot,{index,key}={}){
      if(!legacy) return null;
      const order=legacy.order[`${room}:${style}:${slot}`];
      if(key!=null&&order){ const hit=order.find(id=>(variants.get(id)?.variant.legacyKeys||[]).includes(key)); if(hit) return hit; }
      if(index!=null&&order&&order[index]) return order[index];
      return null;
    }
    // C06: mentett / megosztott terv átvezetése a jelenlegi formátumra (dreamr-plan/2: state.sel = változatazonosító).
    // v1: state.sel sorszám (+ 1. szakasz óta selKeys régi kulcs) → azonosító a rögzített régi sorrendből.
    // A már nem létező termék nem cserélődik csendben: megjegyzés készül róla a helyreállítási üzenethez.
    function migratePlan(c){
      const isV2=c.format==='dreamr-plan/2', sel={}, notes=[];
      for(const [k,val] of Object.entries(c.sel||{})){
        const [room,style,slot]=k.split(':');
        if(typeof val==='string'){ if(variants.has(val)) sel[k]=val; else notes.push({key:k,slot,code:'missing',was:val}); continue; }
        if(typeof val==='number'){
          const vid=legacyVariant(room,style,slot,{key:c.selKeys&&c.selKeys[k],index:val});
          if(vid&&variants.has(vid)) sel[k]=vid; else notes.push({key:k,slot,code:'unmapped',was:val});
        }
      }
      // v1: a mentés szobájában a nem rögzített tétel a mentéskori alapértelmezés (0. sorszám) volt
      if(!isV2&&c.room&&c.style) for(const s of (catalog.rooms[c.room]||[])){
        const k=`${c.room}:${c.style}:${s.slot}`;
        if(sel[k]==null&&!notes.some(n=>n.key===k)){ const vid=legacyVariant(c.room,c.style,s.slot,{key:c.selKeys&&c.selKeys[k],index:0}); if(vid) sel[k]=vid; }
      }
      const {selKeys,...rest}=c;
      return {config:{...rest,format:'dreamr-plan/2',sel},notes,migrated:!isV2};
    }
    // S06: kívülről érkező terv (megosztott link, helyi vagy felhős mentés, fájl) tisztítása — csak ismert mező,
    // ismert érték és ésszerű tartomány marad; minden szöveg sima szöveg, minden szín #rrggbb, minden link https.
    // Így egy rosszindulatú link sem juthat HTML-be, stílusba vagy URL-be. opts: {styles:[...], colors:[...]}
    // Festék fül: a pontos falméretek is a terv részei (megosztott linkből is jöhetnek), ezért szigorúan szűrjük.
  function sanitizePaint(p){
    const n=(v,a,b)=>{ const x=+v; return Number.isFinite(x)&&x>=a&&x<=b?Math.round(x*10)/10:null; };
    const KINDS=['ablak','ajto','beepitett','kiugras'];
    const walls=Array.isArray(p.walls)?p.walls.slice(0,8).map(w=>w&&typeof w==='object'?{len:n(w.len,1,3000)??0,h:n(w.h,1,800)??0,
      ops:Array.isArray(w.ops)?w.ops.slice(0,12).filter(o=>o&&KINDS.includes(o.k)).map(o=>({k:o.k,w:n(o.w,0,3000)??0,h:n(o.h,0,800)??0,d:n(o.d,0,200)??0})):[]}:null).filter(Boolean):null;
    return {line:typeof p.line==='string'&&/^[a-z]{2,20}$/.test(p.line)?p.line:null,ceiling:p.ceiling===true,primer:p.primer!==false,
      exact:p.exact===true&&!!(walls&&walls.length),walls:walls&&walls.length?walls:null,
      surface:['sima','uj','durva'].includes(p.surface)?p.surface:'sima',
      win:n(p.win,0,20)??1,door:n(p.door,0,20)??1,
      wm:Array.isArray(p.wm)?p.wm.slice(0,8).map(m=>['main','accent','off'].includes(m)?m:'main'):null,
      accent:typeof p.accent==='string'&&/^[a-z0-9_-]{1,30}$/.test(p.accent)?p.accent:null};
  }
  function sanitizePlan(c,opts={}){
      const obj=v=>v&&typeof v==='object'&&!Array.isArray(v), num=(v,a,b,d)=>{ const n=+v; return Number.isFinite(n)&&n>=a&&n<=b?n:d; };
      const str=(v,max=200)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]/g,'').slice(0,max):'';
      const own=o=>obj(o)?Object.keys(o).filter(k=>k!=='__proto__'&&k!=='constructor'&&k!=='prototype'):[];
      const rooms=Object.keys(catalog.rooms), cats=Object.keys(catalog.categories), styles=opts.styles||[], colors=opts.colors||[];
      if(!obj(c)) throw new Error('a terv nem objektum');
      const room=rooms.includes(c.room)?c.room:null, style=styles.length?(styles.includes(c.style)?c.style:null):(typeof c.style==='string'&&/^[a-z]{2,20}$/.test(c.style)?c.style:null);
      if(!room||!style) throw new Error('ismeretlen szoba vagy stílus');
      const KEY=/^[a-z]{2,20}:[a-z]{2,20}:[a-z~0-9]{2,30}$/, HEX=/^#[0-9a-fA-F]{6}$/, https=u=>typeof u==='string'&&/^https:\/\/[^\s"'<>]+$/.test(u)?u.slice(0,600):null;
      const out={format:c.format==='dreamr-plan/2'?'dreamr-plan/2':(typeof c.format==='string'?str(c.format,30):undefined),room,style,
        len:num(c.len,1,30,4),wid:num(c.wid,1,30,5),hei:num(c.hei,2,6,2.7),
        color:(colors.length?colors.concat('none').includes(c.color):/^[a-z]{2,12}$/.test(String(c.color)))?c.color:'white',
        budget:Math.round(num(c.budget,0,100000000,600000)), palette:typeof c.palette==='string'&&/^[a-z]{2,12}$/.test(c.palette)?c.palette:null,
        customPal:obj(c.customPal)&&['wall','main','accent'].every(k=>/^#[0-9a-fA-F]{6}$/.test(c.customPal[k]))?{wall:c.customPal.wall,main:c.customPal.main,accent:c.customPal.accent}:null,
        paint:c.paint&&typeof c.paint==='object'?sanitizePaint(c.paint):null,
        tvPlacement:c.tvPlacement==='wall'||c.tvPlacement==='stand'?c.tvPlacement:null,
        fulfillment:c.fulfillment==='pickup'?'pickup':'delivery', zone:c.zone==='A'||c.zone==='B'?c.zone:null};
      out.quantity={}; own(c.quantity).forEach(k=>{ const n=+c.quantity[k]; if(cats.includes(k)&&Number.isFinite(n)) out.quantity[k]=Math.min(8,Math.max(1,Math.round(n))); });
      out.itemColors={}; own(c.itemColors).forEach(k=>{ if(cats.includes(k)&&HEX.test(c.itemColors[k])) out.itemColors[k]=c.itemColors[k]; });
      // választás: v2-ben azonosító, v1-ben sorszám (a migratePlan fordítja) — más nem
      out.sel={}; own(c.sel).forEach(k=>{ const v=c.sel[k]; if(KEY.test(k)&&((typeof v==='string'&&variants.has(v))||(Number.isInteger(v)&&v>=0&&v<1000))) out.sel[k]=v; });
      if(obj(c.selKeys)){ out.selKeys={}; own(c.selKeys).forEach(k=>{ if(KEY.test(k)&&typeof c.selKeys[k]==='string') out.selKeys[k]=str(c.selKeys[k],120); }); }
      // T02: a boltszűrő is a terv része — nélküle a megosztott link a címzettnél más termékeket és végösszeget adna
      const storeIds=[...new Set([...variants.values()].map(v=>v.store))];
      if(Array.isArray(c.stores)){ const st=storeIds.filter(s=>c.stores.includes(s)); if(st.length) out.stores=st; }
      out.off=(Array.isArray(c.off)?c.off:[]).filter(x=>cats.includes(x)).slice(0,60);
      out.locked=(Array.isArray(c.locked)?c.locked:[]).filter(x=>typeof x==='string'&&KEY.test(x)).slice(0,200);
      out.pos={}; own(c.pos).slice(0,400).forEach(k=>{ const p=c.pos[k]; if(KEY.test(k)&&obj(p)) { const x=num(p.x,-100,5000,null), y=num(p.y,-100,5000,null); if(x!=null&&y!=null) out.pos[k]={x,y}; } });
      out.rot={}; own(c.rot).slice(0,400).forEach(k=>{ const r=c.rot[k]; if(KEY.test(k)&&[0,90,180,270].includes(r)) out.rot[k]=r; });
      const d=obj(c.door)?c.door:{}; out.door={wall:['bottom','top','left','right'].includes(d.wall)?d.wall:'bottom',offset:num(d.offset,0,5000,40),width:num(d.width,60,120,80)};
      // Technika réteg (konnektor, kapcsoló…): a technika.js szűri — böngészőben előtte töltődik, Node-ban betöltjük
      { const TE=(typeof self!=='undefined'&&self.DRTech)||(typeof require==='function'?require('./technika.js'):null); out.tech=TE?TE.sanitize(c.tech):[]; }
      const pick=o=>obj(o)?{vid:typeof o.vid==='string'&&variants.has(o.vid)?o.vid:null,key:str(o.key,120),name:str(o.name),store:str(o.store,30),price:num(o.price,0,1e8,null),url:https(o.url)}:null;
      out.replaced={}; own(c.replaced).forEach(k=>{ const r=c.replaced[k]; if(KEY.test(k)&&obj(r)&&obj(r.from)&&obj(r.to)) out.replaced[k]={from:pick(r.from),to:pick(r.to),reason:r.reason==='gone'?'gone':'other',at:str(r.at,40)}; });
      out.picked={}; own(c.picked).forEach(k=>{ const p=c.picked[k]; if(KEY.test(k)&&obj(p)&&['user','search','budget','cheap'].includes(p.how)) out.picked[k]={how:p.how,from:typeof p.from==='string'&&variants.has(p.from)?p.from:null,at:str(p.at,40)}; });
      // amit a kerethez igazítás változtatott (magasabb keretnél ebből áll vissza)
      { const a=obj(c.auto)?c.auto:{}, vid=v=>typeof v==='string'&&variants.has(v)?v:null, q=n=>Number.isFinite(n)?Math.min(8,Math.max(1,Math.round(n))):null; out.auto={sel:{},off:[],qty:{}};
        own(obj(a.sel)?a.sel:null).forEach(k=>{ const x=a.sel[k]; if(KEY.test(k)&&obj(x)&&vid(x.to)) out.auto.sel[k]={to:x.to,from:vid(x.from),how:['user','search','cheap'].includes(x.how)?x.how:null}; });
        out.auto.off=(Array.isArray(a.off)?a.off:[]).filter(x=>cats.includes(x)).slice(0,60);
        own(obj(a.qty)?a.qty:null).forEach(k=>{ const x=a.qty[k]; if(cats.includes(k)&&obj(x)&&q(x.to)) out.auto.qty[k]={to:q(x.to),from:q(x.from)}; }); }
      if(obj(c.snap)){ const s=c.snap; out.snap={at:str(s.at,40),priceDate:str(s.priceDate,20),mode:s.mode==='pickup'?'pickup':'delivery',zone:s.zone==='A'||s.zone==='B'?s.zone:null,known:num(s.known,0,1e9,0),
        lines:(Array.isArray(s.lines)?s.lines:[]).slice(0,100).filter(obj).map(l=>({id:cats.includes(l.id)?l.id:null,url:https(l.url),units:num(l.units,0,1000,0),unitPrice:num(l.unitPrice,0,1e8,null),total:num(l.total,0,1e9,null)})).filter(l=>l.id)}; }
      return out;
    }
    return {
      raw:catalog, legacy, migratePlan, sanitizePlan,
      categories:catalog.categories, rooms:catalog.rooms, roomTypes:catalog.roomTypes||{}, localStores:catalog.localStores||{}, localDirectory:catalog.localDirectory||[],
      variant:id=>variants.get(id)||null, product:id=>products.get(id)||null,
      byUrl:url=>byUrl.get(url)||null, byLegacyKey:key=>byLegacy.get(key)||[],
      allItems:()=>[...variants.values()],
      slotsFor, legacyVariant
    };
  }

  // Az app által használt lapos tételobjektum (a régi P_(...) mezőivel kompatibilis), hivatkozással a teljes változatra.
  function toItem(p,v){
    return {vid:v.id,productId:p.id,category:p.category,key:(v.legacyKeys||[])[0]||v.id,
      name:v.name.hu,store:v.store,price:v.basePrice.amount,w:v.dimensions.width.value,d:v.dimensions.depth.value,
      url:v.urls.buy,canonical:v.urls.canonical,sku:v.sku||null,variant:v,product:p};
  }

  // Böngésző: betöltés, majd az app indítása
  let readyResolve,readyReject; const ready=typeof Promise!=='undefined'?new Promise((res,rej)=>{readyResolve=res;readyReject=rej;}):null;
  // O03: kiadásazonosító — a tools/release.mjs írja át; a HTML <meta name="dreamr-build"> és a release.json is ezt hordozza.
  // A GitHub Pages ~10 percig gyorsítótáraz: frissítés után régi HTML kerülhet új programmal vagy katalógussal egy oldalra.
  // Eltérésnél EGYSZER újratöltjük az oldalt (így minden fájl ugyanabból a kiadásból jön); ha az sem segít, betöltünk, de jelezzük.
  const BUILD='dreamr-v30', CATALOG_FORMAT='dreamr-catalog/1';
  const api={fromJSON,toItem,ready,current:null,BUILD,CATALOG_FORMAT};
  if(typeof document!=='undefined'&&typeof fetch!=='undefined'){
    const me=document.currentScript, v=me&&me.src.split('?v=')[1]?('?v='+me.src.split('?v=')[1]):'';
    const htmlBuild=(document.querySelector('meta[name="dreamr-build"]')||{}).content||null;
    const RELOAD_KEY='dreamr-reload';
    // true = az oldal újratöltődik, a hívó álljon meg
    const reloadOnce=(why)=>{ let done=null; try{ done=sessionStorage.getItem(RELOAD_KEY); }catch(e){}
      if(done===why) { console.warn('DREAMR: kiadáseltérés újratöltés után is:',why); return false; }
      try{ sessionStorage.setItem(RELOAD_KEY,why); }catch(e){ return false; }
      location.reload(); return true; };
    // az app.js első sora hívja: a saját kiadásazonosítója egyezik-e a HTML-ével
    api.staleBuild=(appBuild)=>!!htmlBuild&&appBuild!==htmlBuild&&reloadOnce('app:'+appBuild+'/'+htmlBuild);
    // U05: nincs végtelen betöltés — 20 mp után vagy hibánál érthető üzenet és „Újrapróbálás”.
    // Amíg az app nem indult el, a „Folytatás vendégként” gomb is ezt az üzenetet mutatja (nem némul el).
    const en=()=>document.documentElement.lang==='en';
    const MSG={load:['A tervező betöltése…','Loading the planner…'],
      fail:['A termékkatalógus nem tölthető be','The product catalogue could not be loaded'],
      offline:['Nincs internetkapcsolat — csatlakozz, majd próbáld újra.','You are offline — connect and try again.'],
      slow:['A betöltés a szokásosnál tovább tart.','Loading is taking longer than usual.'],
      retry:['Újrapróbálás','Try again']};
    const m=k=>MSG[k][en()?1:0];
    let started=false;
    const showError=(err)=>{
      const box=document.getElementById('welcomeStatus'); if(!box||started) return;
      // a „Profil ellenőrzése…” sem marad végtelenül kint: a belépés is a betöltött apptól függ
      const auth=document.getElementById('welcomeAuth'); if(auth) auth.innerHTML='';
      box.innerHTML='';
      const p=document.createElement('p'); p.className='load-error';
      p.textContent=(navigator.onLine===false?m('offline'):m('fail')+(err?` (${err.message||err}).`:'. ')+' ');
      const b=document.createElement('button'); b.type='button'; b.className='welcome-guest'; b.textContent=m('retry'); b.onclick=()=>location.reload();
      box.append(p,b); b.focus();
    };
    const guest=document.getElementById('guestBtn');
    let pendingGuest=false;
    const waitGuest=()=>{ if(!started){ pendingGuest=true; const box=document.getElementById('welcomeStatus'); if(box&&!box.querySelector('.load-error')) box.textContent=m('load'); } };
    if(guest) guest.addEventListener('click',waitGuest);
    const slow=setTimeout(()=>showError(new Error(m('slow'))),20000);
    const get=(url)=>fetch(url,{cache:'no-cache'});
    Promise.all([get('data/catalog.json'+v).then(r=>{ if(!r.ok) throw new Error('data/catalog.json: HTTP '+r.status); return r.json(); }),
                 get('data/legacy-v1.json'+v).then(r=>r.ok?r.json():null).catch(()=>null),
                 fetch('release.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null)])
      .then(([cat,leg,rel])=>{
        // O03: a HTML, ez a fájl és a kiszolgált kiadás ugyanaz-e; a katalógus formátuma ismert-e
        const live=rel&&typeof rel.build==='string'?rel.build:null;
        if(htmlBuild&&((BUILD!==htmlBuild)||(live&&live!==htmlBuild))&&reloadOnce('html:'+htmlBuild+'/'+BUILD+'/'+live)) return;
        if(!cat||cat.format!==CATALOG_FORMAT){ if(reloadOnce('format:'+(cat&&cat.format))) return; throw new Error('ismeretlen katalógusformátum: '+(cat&&cat.format)); }
        api.current=fromJSON(cat,leg); readyResolve(api.current);
        const s=document.createElement('script'); s.src='app.js'+v;
        s.onload=()=>{ started=true; clearTimeout(slow); if(guest) guest.removeEventListener('click',waitGuest);
          // ha betöltés közben már a vendég gombra kattintott, most továbbengedjük
          if(pendingGuest&&guest){ const box=document.getElementById('welcomeStatus'); if(box) box.textContent=''; setTimeout(()=>guest.click(),0); } };
        s.onerror=()=>{ clearTimeout(slow); showError(new Error('app.js')); };
        document.body.appendChild(s); })
      .catch(err=>{ console.error('DREAMR katalógus:',err); readyReject(err); clearTimeout(slow); showError(err); });
  }
  return api;
});
