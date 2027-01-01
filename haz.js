// DREAMR — felület felújító ingatlanosoknak: 1. Lakás · 2. Felújítás és beszerzés · 3. Berendezés (kihagyható) · 4. Haszon, és adatlap a vevőnek. (docs/haz.md)
// Nem új számítás: az app.js motorját használja (ajánlás, elhelyezés, költség, 3D); itt csak a felület, a ház adatai és a megosztás van.
// Az app.js a végén indítja: DRHaz.start(api). Az app.js render()-je ebben a módban a DRHaz.render()-t hívja.
(function(root){
  'use strict';
  const F=typeof module==='object'&&module.exports?require('./felujitas.js'):root.DRFelujit;
  const KEY='dreamr-haz-v1', KEY_TOBBI='dreamr-haz-tobbi-v1', KEY_AR='dreamr-haz-arak-v1', MAX_HAZ=12, MAX_ROOMS=16, LINK_MAX=24000, TXT_MAX=250000;
  const TIERS=[['takarekos','Takarékos','A legolcsóbb megfelelő darabok'],['kozep','Kiegyensúlyozott','A kettő között'],['premium','Prémium','Válogatott, drágább darabok']];
  const STEPS=[['haz','Lakás'],['felujitas','Felújítás'],['berendezes','Berendezés'],['haszon','Haszon'],['adatlap','Adatlap']];
  const ROOMS=['nappali','konyha','etkezo','haloszoba','gyerek','vendeg','dolgozo','furdo','wc','eloszoba','gardrob','mosokonyha','spajz','tarolo'];
  const SIZE={nappali:[5,4],konyha:[3.5,3],etkezo:[3.5,3.2],haloszoba:[4,3.5],gyerek:[3.5,3],vendeg:[3.5,3],dolgozo:[3,2.8],furdo:[2.6,2.2],wc:[1.6,1.2],eloszoba:[3,1.8],gardrob:[2.5,2],mosokonyha:[2.5,2],spajz:[2,1.5],tarolo:[2.5,2]};
  const KITCHEN=['nappali','etkezo'];   // ezekben lehet egybenyitott konyha
  const num=(v,a,b,d)=>{ const n=typeof v==='string'?parseFloat(v.replace(',','.')):+v; return Number.isFinite(n)&&n>=a&&n<=b?Math.round(n*100)/100:d; };
  const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const clean=(v,m)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,m):'';
  const dec=n=>String(n).replace('.',','), m2=n=>dec(Math.round(n*10)/10)+' m²';
  const uid=()=>'r'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);

  // ---- a ház adatai: csak ismert mező és érték jut tovább (mentés, link) ----
  // c: a szoba terve (dreamr-plan/2) — a betöltéskor a katalógus sanitizePlan-je ellenőrzi
  function tidy(h){
    const o=h&&typeof h==='object'?h:{}, xy=v=>v==null?null:num(v,-500,500,null);
    return {v:1,name:clean(o.name,60),zone:o.zone==='A'?'A':'B',hei:num(o.hei,2,6,2.7),style:typeof o.style==='string'&&/^[a-z]{2,20}$/.test(o.style)?o.style:'modern',paint:o.paint===true,sample:!!o.sample,d:F.tidy(o.d),
      tier:TIERS.some(t=>t[0]===o.tier)?o.tier:null,
      rooms:(Array.isArray(o.rooms)?o.rooms:[]).filter(r=>r&&typeof r==='object'&&ROOMS.includes(r.room)).slice(0,MAX_ROOMS).map(r=>{ const x=xy(r.x), y=xy(r.y);
        return {id:/^r[a-z0-9]{2,24}$/.test(r.id)?r.id:uid(),room:r.room,w:num(r.w,1,30,SIZE[r.room][0]),h:num(r.h,1,30,SIZE[r.room][1]),volt:ROOMS.includes(r.volt)&&r.volt!==r.room?r.volt:null,konyha:r.konyha===true&&KITCHEN.includes(r.room),x:x!=null&&y!=null?x:null,y:x!=null&&y!=null?y:null,c:r.c&&typeof r.c==='object'&&!Array.isArray(r.c)?r.c:null}; })};
  }
  // A linkbe csak az kerül, ami a vevőre tartozik: a vételár, a felújítás és a haszon (h.d) SOHA.
  // A szobából csak az kell, ami a szoba újrarajzolásához kell (előzmény, keretnapló nem)
  function slim(c){ const pre=c.room+':'+c.style+':', own=o=>Object.fromEntries(Object.entries(o||{}).filter(([k])=>k.startsWith(pre)));
    return {format:c.format,room:c.room,style:c.style,len:c.len,wid:c.wid,hei:c.hei,color:c.color,budget:c.budget,tvPlacement:c.tvPlacement,zone:c.zone,quantity:c.quantity,sel:own(c.sel),off:c.off,pos:own(c.pos),rot:own(c.rot),door:c.door}; }
  const b64=u8=>{ let s=''; u8.forEach(b=>{ s+=String.fromCharCode(b); }); return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); };
  const unb64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  async function pipe(u8,stream,max){ const rd=new Blob([u8]).stream().pipeThrough(stream).getReader(), parts=[]; let n=0;
    for(;;){ const {done,value}=await rd.read(); if(done) break; n+=value.length; if(max&&n>max){ rd.cancel(); throw new Error('túl nagy'); } parts.push(value); }
    const out=new Uint8Array(n); let at=0; parts.forEach(p=>{ out.set(p,at); at+=p.length; }); return out; }
  async function encode(h,snap){
    const txt=JSON.stringify({...h,d:undefined,rooms:h.rooms.map(r=>({...r,volt:undefined,konyha:undefined,c:r.c?slim(r.c):null})),snap}), raw=new TextEncoder().encode(txt);
    return typeof CompressionStream==='undefined'?'0'+b64(raw):'1'+b64(await pipe(raw,new CompressionStream('deflate-raw')));
  }
  async function decode(s){
    if(typeof s!=='string'||s.length>LINK_MAX||!/^[01][A-Za-z0-9_-]+$/.test(s)) throw new Error('hibás link');
    let u=unb64(s.slice(1)); if(s[0]==='1') u=await pipe(u,new DecompressionStream('deflate-raw'),TXT_MAX);
    if(u.length>TXT_MAX) throw new Error('túl nagy');
    const o=JSON.parse(new TextDecoder().decode(u)), h=tidy(o); if(!h.rooms.length) throw new Error('üres ház');
    const q=o.snap&&typeof o.snap==='object'?o.snap:{}; return {house:h,snap:{total:num(q.total,0,1e9,null),date:/^\d{4}-\d{2}-\d{2}$/.test(q.date)?q.date:null}};
  }
  // ---- alaprajz-rajz: a szobák a valódi helyükön (ha az alaprajzról jelölték ki), cm-ben ----
  // A motor a hosszabb oldalt fekteti vízszintesre; álló szobánál negyed fordulattal forgatjuk vissza.
  const turned=r=>r.h>r.w;
  const turnBox=(b,D)=>({x:D-b.y-b.d,y:b.x,w:b.d,d:b.w});
  function seam(door,R){ const {wall,offset:o,width:w}=door; return wall==='bottom'?{x:o,y:R.D,w,d:0}:wall==='top'?{x:o,y:0,w,d:0}:wall==='left'?{x:0,y:o,w:0,d:w}:{x:R.W,y:o,w:0,d:w}; }

  const api={KEY,tidy,slim,encode,decode,turnBox,seam,on:false,start,render:()=>{}};
  if(typeof module==='object'&&module.exports){ module.exports=api; return; }
  root.DRHaz=api; api.on=document.documentElement.classList.contains('haz');

  let A, H, TOBBI=[], LISTA={}, openW=null, atalakit=false, torol=false, el, step='haz', sel=null, item=null, view='3d', open=null, busy=false, shared=null, job=0, msg='', trace=null, oldPrice=null, dirty=new Set(), stamp='';
  const CUR={}, ALT={};          // CUR[szoba]: a mostani terv eredménye · ALT[keret][szoba]: ugyanez a másik keretből
  const proba=()=>(document.querySelector('meta[name="dreamr-mod"]')||{}).content==='proba';
  const ft=n=>A.fmt(Math.round(n))+' Ft', $=s=>el.querySelector(s), room=id=>H.rooms.find(r=>r.id===id);
  const save=()=>{ if(shared) return; try{ localStorage.setItem(KEY,JSON.stringify(H)); localStorage.setItem(KEY_TOBBI,JSON.stringify(TOBBI)); localStorage.setItem(KEY_AR,JSON.stringify(LISTA)); }catch(e){ msg='Ezen az eszközön most nem tudjuk elmenteni a házat. Ne zárd be az oldalt.'; } };
  function nameOf(r){ const same=H.rooms.filter(x=>x.room===r.room), n=same.indexOf(r)+1; return A.roomLabel(r.room)+(r.konyha?' konyhával':'')+(same.length>1?' '+n:''); }

  // ---- számítás: szobánként betöltjük a tervet a motorba, és elkérjük az eredményt ----
  const config=r=>({...(r.c||{}),format:'dreamr-plan/2',room:r.room,style:H.style,len:r.w,wid:r.h,hei:H.hei,zone:H.zone,color:H.paint?'white':'none',tvPlacement:'stand',fulfillment:'delivery',budget:(r.c&&r.c.budget)||600000});
  function load(r){ busy=true; try{ A.load(config(r)); } finally{ busy=false; } }
  function measure(){ const x=A.result(); return {...x,c:A.config()}; }
  function evalRoom(r,tier){ load(r); if(tier){ busy=true; try{ A.pick(tier); } finally{ busy=false; } } return measure(); }
  const houseCost=list=>A.total(list.flatMap((x,i)=>x.inputs.map(l=>({...l,id:i+'|'+l.id}))),list.reduce((n,x)=>n+x.paint,0));
  const tick=()=>new Promise(r=>setTimeout(r,0));
  // Először a mostani terv (ez kell a képernyőre), utána a másik két keret ára.
  async function compute(){
    const my=++job, v=A.stamp(); if(v!==stamp){ stamp=v; H.rooms.forEach(r=>dirty.add(r.id)); }
    if(!H.rooms.length||step==='haz'||(!H.d.butor&&step!=='berendezes'&&step!=='adatlap')){ paint(); return; }   // bútor nélkül a berendezést ki sem számoljuk
    if(!H.tier&&!shared){ H.tier='kozep'; H.rooms.forEach(r=>{ dirty.add(r.id); }); }
    for(const r of H.rooms){ if(CUR[r.id]&&!dirty.has(r.id)) continue;
      if(!Object.keys(CUR).length) paint();
      await tick(); if(my!==job) return;
      const fresh=!r.c&&!shared; CUR[r.id]=evalRoom(r,fresh?H.tier:null); if(fresh) r.c=CUR[r.id].c; if(CUR[sel]) focusRoom();
      TIERS.forEach(([t])=>{ if(ALT[t]) delete ALT[t][r.id]; }); dirty.delete(r.id); }
    Object.keys(CUR).forEach(id=>{ if(!room(id)){ delete CUR[id]; TIERS.forEach(([t])=>{ if(ALT[t]) delete ALT[t][id]; }); } });
    save(); focusRoom(); paint();
    if(shared||step!=='berendezes') return;
    for(const [t] of TIERS){ if(t===H.tier) continue; ALT[t]=ALT[t]||{};
      for(const r of H.rooms){ if(ALT[t][r.id]) continue; await tick(); if(my!==job) return; ALT[t][r.id]=evalRoom(r,t); focusRoom(); } }   // a motor mindig a képernyőn lévő szobán álljon, mert közben kattinthatnak
    tierCards();
  }
  function focusRoom(){ if(!room(sel)) sel=(H.rooms[0]||{}).id||null; const r=room(sel); if(r){ load(r); A.select(item); A.result(); } }
  function setTier(t){ if(t===H.tier) return; job++; H.tier=t;
    H.rooms.forEach(r=>{ const x=(ALT[t]||{})[r.id]||evalRoom(r,t); CUR[r.id]=x; r.c=x.c; TIERS.forEach(([k])=>{ if(ALT[k]) delete ALT[k][r.id]; }); });
    open=null; compute(); }
  // a motor render()-je: a rajzon mozgatott / forgatott bútor, vagy megérkezett élő ár
  function render(){ if(busy||!H||!A) return;
    if(A.stamp()!==stamp){ compute(); return; }
    if(step!=='berendezes'||shared) return;
    const r=room(sel); if(!r) return; item=A.selected(); keep(r); }
  function keep(r){ CUR[r.id]=measure(); r.c=CUR[r.id].c; TIERS.forEach(([k])=>{ if(ALT[k]&&k!==H.tier) delete ALT[k][r.id]; }); save(); paint(); later(); }
  let tm=null; const later=()=>{ clearTimeout(tm); tm=setTimeout(compute,700); };

  // ---- rajzok ----
  function planSvg(rooms,o){
    o=o||{}; const pad=26, at=r=>o.single?{x:0,y:0}:{x:r.x*100,y:r.y*100}, x0=Math.min(...rooms.map(r=>at(r).x)), y0=Math.min(...rooms.map(r=>at(r).y));
    const x1=Math.max(...rooms.map(r=>at(r).x+r.w*100)), y1=Math.max(...rooms.map(r=>at(r).y+r.h*100)), W=x1-x0+2*pad, Hh=y1-y0+2*pad;
    const one=r=>{ const c=CUR[r.id]; if(!c) return ''; const t=turned(r), D=c.room.D, p=at(r), X=p.x-x0+pad, Y=p.y-y0+pad, f=b=>{ const q=t?turnBox(b,D):b; return {x:q.x+X,y:q.y+Y,w:q.w,d:q.d}; };
      const items=c.placed.slice().sort((a,b)=>(b.rug?1:0)-(a.rug?1:0)).map(q=>{ const b=f(q.box), nm=A.catName(q.productId), fs=Math.min(o.single?17:22,b.w*1.7/nm.length,b.d*.5);
        return '<rect x="'+b.x.toFixed(1)+'" y="'+b.y.toFixed(1)+'" width="'+b.w.toFixed(1)+'" height="'+b.d.toFixed(1)+'" rx="'+Math.min(8,b.w/5,b.d/5).toFixed(1)+'" fill="'+esc(q.color)+'"'+(q.rug?' fill-opacity=".35"':'')+' stroke="#0A1A33" stroke-opacity=".35" stroke-width="1.5"/>'
          +(fs>=10&&!q.rug?'<text x="'+(b.x+b.w/2).toFixed(1)+'" y="'+(b.y+b.d/2+fs*.35).toFixed(1)+'" font-size="'+fs.toFixed(1)+'" text-anchor="middle" fill="'+(A.dark(q.color)?'#fff':'#0A1A33')+'">'+esc(nm)+'</text>':''); }).join('');
      const d=f(seam(c.door,c.room)), lab=o.single?'':'<text x="'+(X+r.w*50)+'" y="'+(Y+28)+'" font-size="24" font-weight="700" text-anchor="middle" fill="#0A1A33" stroke="#fff" stroke-width="6" paint-order="stroke">'+esc(nameOf(r))+'</text>';
      return '<rect x="'+X+'" y="'+Y+'" width="'+r.w*100+'" height="'+r.h*100+'" fill="#fff" stroke="#0A1A33" stroke-width="9"/>'+items+'<line x1="'+d.x+'" y1="'+d.y+'" x2="'+(d.x+d.w)+'" y2="'+(d.y+d.d)+'" stroke="#fff" stroke-width="11"/><line x1="'+d.x+'" y1="'+d.y+'" x2="'+(d.x+d.w)+'" y2="'+(d.y+d.d)+'" stroke="#9FB0C8" stroke-width="3" stroke-dasharray="8 6"/>'+lab; };
    return '<svg class="hz-plan" viewBox="0 0 '+W.toFixed(0)+' '+Hh.toFixed(0)+'" role="img" aria-label="'+(o.single?esc(nameOf(rooms[0]))+' alaprajza':'Alaprajz bútorokkal')+'">'+rooms.map(one).join('')+'</svg>';
  }
  const onPlan=()=>H.rooms.length>1&&H.rooms.every(r=>r.x!=null);
  let lib=null, libOk=null, rot=-35;
  const need3d=()=>lib||(lib=A.load3d().then(()=>{ libOk=true; },e=>{ console.warn('DREAMR 3D:',e); libOk=false; }));
  function scene(host,r,turn){ if(libOk===false) return false; try{ root.DRSzoba.render(host,{...CUR[r.id].scene,sel:turn?item:null,rot:turn?rot:-35,tilt:58,label:nameOf(r)+' 3D-ben',onPick:id=>{ item=item===id?null:id; A.select(item); paint(); show(id); },onTurn:x=>{ rot=x; }}); return true; }catch(e){ console.warn('DREAMR 3D:',e); libOk=false; return false; } }
  // Kép az adatlapra: rejtett vásznon, fehér háttérrel
  const SHOT={};
  async function shots(){ await need3d(); if(!libOk) return; const my=job, box=document.createElement('div'); box.className='hz-cam'; document.body.appendChild(box);
    try{ for(const r of H.rooms){ const k=JSON.stringify(CUR[r.id].scene), im=()=>el.querySelectorAll('[data-shot="'+r.id+'"]');
      if(!SHOT[r.id]||SHOT[r.id].k!==k){ await tick(); if(my!==job||step!=='adatlap') return; if(!scene(box,r,false)) return;
        const cv=box.querySelector('canvas'), o=document.createElement('canvas'), g=o.getContext('2d'); o.width=cv.width; o.height=cv.height; g.fillStyle='#F3F6FA'; g.fillRect(0,0,o.width,o.height); g.drawImage(cv,0,0); SHOT[r.id]={k,u:o.toDataURL('image/jpeg',.88)}; }
      im().forEach(i=>{ i.src=SHOT[r.id].u; i.closest('figure').hidden=false; }); } }
    finally{ if(libOk) root.DRSzoba.stop(); box.remove(); } }

  // ---- 1. Szobák ----
  const roomOpts=v=>ROOMS.map(k=>'<option value="'+k+'"'+(k===v?' selected':'')+'>'+esc(A.roomLabel(k))+'</option>').join('');
  function pageRooms(){
    const area=H.rooms.reduce((n,r)=>n+r.w*r.h,0);
    const d=H.d, lak=d.tipus==='lakas', conv=atalakit||H.rooms.some(r=>r.volt);
    return '<h1 tabindex="-1">Megéri megvenni?</h1><p class="hz-lead">Írd be, mennyiért vennéd meg, mennyiért adnád el, és milyen szobák lesznek benne. Ebből kijön a felújítás és a haszon. Bútor nélkül is működik.</p>'
      +(TOBBI.length||H.rooms.length?'<div class="hz-opts"><label>Ezt nézem<select id="hzMasik"><option value="">'+esc(H.name||'Névtelen '+(lak?'lakás':'ház'))+'</option>'+TOBBI.map((h,i)=>'<option value="'+i+'">'+esc(h.name||'Névtelen, '+h.rooms.length+' helyiség')+'</option>').join('')+'</select></label><button type="button" class="hz-btn" data-do="uj"'+(TOBBI.length>=MAX_HAZ-1||!H.rooms.length?' disabled':'')+'>+ Új lakás</button></div>':'')
      +'<div class="hz-money">'+mInput('vetel','Vételár',d.vetel,'pl. 20')+mInput('elad','Felújítva ennyiért adnám el',d.elad,'pl. 38')+mInput('keret','Ennyi pénzem van rá (nem kötelező)',d.keret,'')+'<label>Mi ez?<select id="d-tipus" data-d="tipus"><option value="lakas"'+(lak?' selected':'')+'>Lakás</option><option value="haz"'+(lak?'':' selected')+'>Családi ház</option></select></label></div>'
      +'<h2>Szobák, ahogy a felújítás után lesznek</h2><p class="hz-lead">Írd be a méreteket, vagy jelöld ki a szobákat az alaprajz képén.</p>'
      +(trace?traceHtml():'<div class="hz-row"><button type="button" class="hz-btn" data-do="plan">Alaprajz feltöltése képként</button><input type="file" id="hzFile" accept="image/png,image/jpeg,image/webp" hidden>'+(H.rooms.length?'':'<button type="button" class="hz-btn" data-do="sample">Kipróbálom egy mintalakáson</button>')+'</div>')
      +(H.rooms.length?'<label class="hz-chk hz-conv"><input type="checkbox" id="hzConv"'+(conv?' checked':'')+'> Átalakítom: lesz szoba, ami most más (például konyhából hálószoba)</label><ul class="hz-rooms'+(conv?' is-conv':'')+'">'+H.rooms.map(r=>'<li><label>'+(conv?'Ez lesz':'Helyiség')+'<select data-f="room" data-r="'+r.id+'" id="f-room-'+r.id+'">'+roomOpts(r.room)+'</select></label>'
        +(conv?'<label>Most ez<select data-f="volt" data-r="'+r.id+'" id="f-volt-'+r.id+'"><option value="">ugyanez</option>'+roomOpts(r.volt)+'</select></label>':'')
        +'<label>Szélesség (m)<input data-f="w" data-r="'+r.id+'" id="f-w-'+r.id+'" inputmode="decimal" value="'+dec(r.w)+'"></label><label>Hosszúság (m)<input data-f="h" data-r="'+r.id+'" id="f-h-'+r.id+'" inputmode="decimal" value="'+dec(r.h)+'"></label><button type="button" class="hz-x" data-do="del" data-r="'+r.id+'" aria-label="'+esc(nameOf(r))+' törlése">✕</button>'
        +(KITCHEN.includes(r.room)?'<label class="hz-chk hz-amk"><input type="checkbox" data-f="konyha" data-r="'+r.id+'" id="f-konyha-'+r.id+'"'+(r.konyha?' checked':'')+'> A konyha is itt lesz, egybenyitva</label>':'')+'</li>').join('')+'</ul>'
        +(F.quantities(H.rooms,H.hei).atallas?'<p class="hz-note">A konyha vagy a fürdő új helyre kerül, ezért a felújításba bekerült a víz, a lefolyó és az áram átvitele. A falbontást és a konvektor leszerelését a felújítás listájának alján kapcsolhatod be. Előtte kérdezz statikust, illetve gázszerelőt.</p>':''):'')
      +'<h2>'+(H.rooms.length?'Még egy szoba':'Koppints arra, ami van')+'</h2><div class="hz-chips">'+ROOMS.map(k=>'<button type="button" data-do="add" data-k="'+k+'">+ '+esc(A.roomLabel(k))+'</button>').join('')+'</div>'
      +(H.rooms.length?'<h2>A lakásról</h2><div class="hz-about"><label>A neve<input id="hzName" data-h="name" maxlength="60" value="'+esc(H.name)+'" placeholder="Például: Fő utcai lakás"></label><label>Belmagasság (m)<input id="hzHei" data-h="hei" inputmode="decimal" value="'+dec(H.hei)+'"></label><label>Hová kell szállítani?<select id="hzZone" data-h="zone"><option value="B"'+(H.zone==='B'?' selected':'')+'>Vidékre</option><option value="A"'+(H.zone==='A'?' selected':'')+'>Budapestre</option></select></label></div><div class="hz-row"><button type="button" class="hz-btn" data-do="torol">'+(torol?'Biztosan törlöd? Koppints még egyszer':'Lakás törlése')+'</button></div>':'')
      +bar(H.rooms.length?H.rooms.length+' helyiség · '+m2(area):'',H.rooms.length?'Jöhet a felújítás':'','felujitas');
  }
  // Alaprajz-kép: téglalap húzása szobánként; az első szoba beírt mérete adja a léptéket. A kép a böngészőben marad.
  function traceHtml(){ const d=trace.draft, s=trace.scale;
    return '<section class="hz-trace"><p><b>'+(d?'Melyik szoba ez?':trace.n?'Húzz téglalapot a következő szobára.':'Húzz egy téglalapot az egyik szobára, faltól falig.')+'</b> '+(trace.n||d?'':'Ennek a méretét beírod, a többit már magunktól számoljuk.')+'</p><div class="hz-img" id="hzImg"><img src="'+trace.url+'" alt="A feltöltött alaprajz">'
      +'<svg viewBox="0 0 '+trace.W+' '+trace.H+'" aria-hidden="true">'+H.rooms.filter(r=>r.x!=null&&s).map(r=>'<rect class="ok" x="'+r.x/s+'" y="'+r.y/s+'" width="'+r.w/s+'" height="'+r.h/s+'"/><text x="'+(r.x+r.w/2)/s+'" y="'+(r.y+r.h/2)/s+'" font-size="'+trace.W/38+'" text-anchor="middle">'+esc(nameOf(r))+'</text>').join('')+'<rect id="hzDraft" '+(d?'x="'+d.x+'" y="'+d.y+'" width="'+d.w+'" height="'+d.h+'"':'width="0" height="0"')+'/></svg></div>'
      +(d?'<div class="hz-about"><label>Helyiség<select id="tRoom">'+roomOpts(d.room)+'</select></label><label>Vízszintes mérete (m)<input id="tW" inputmode="decimal" value="'+(d.mw?dec(d.mw):'')+'" placeholder="pl. 4,2"></label><label>Függőleges mérete (m)<input id="tH" inputmode="decimal" value="'+(d.mh?dec(d.mh):'')+'"'+(s?'':' placeholder="magától kitöltjük"')+'></label></div><div class="hz-row"><button type="button" class="hz-btn is-main" data-do="tadd">Hozzáadom</button><button type="button" class="hz-btn" data-do="tno">Újra kijelölöm</button></div>':'<div class="hz-row"><button type="button" class="hz-btn" data-do="tend">'+(trace.n?'Kész, minden szoba megvan':'Mégsem')+'</button></div>')+'</section>'; }
  async function openPlan(f){ if(!f) return; if(!/^image\/(png|jpeg|webp)$/.test(f.type)){ msg='Ezt a fájlt nem tudjuk megnyitni. Készíts az alaprajzról fotót vagy képernyőképet (JPG, PNG), és azt töltsd fel.'; paint(); return; }
    const url=URL.createObjectURL(f), im=new Image(); im.onload=()=>{ H.rooms.forEach(r=>{ r.x=r.y=null; }); trace={url,W:im.naturalWidth,H:im.naturalHeight,scale:null,n:0,draft:null}; msg=''; paint(); }; im.onerror=()=>{ URL.revokeObjectURL(url); msg='A képet nem sikerült megnyitni. Próbáld másik fájllal.'; paint(); }; im.src=url; }
  function wireTrace(){ const box=$('#hzImg'); if(!box||trace.draft) return; const svg=box.querySelector('svg'), rc=$('#hzDraft'); let a=null;
    const pt=e=>{ const b=svg.getBoundingClientRect(); return [Math.max(0,Math.min(trace.W,(e.clientX-b.left)/b.width*trace.W)),Math.max(0,Math.min(trace.H,(e.clientY-b.top)/b.height*trace.H))]; };
    // a már kijelölt szobák falához illeszt
    const snap=(v,ax)=>{ const s=trace.scale; if(!s) return v; const t=trace.W/60; let best=v, bd=t; H.rooms.filter(r=>r.x!=null).forEach(r=>(ax?[r.y,r.y+r.h]:[r.x,r.x+r.w]).forEach(q=>{ const g=Math.abs(q/s-v); if(g<bd){ bd=g; best=q/s; } })); return best; };
    const box4=(p,q)=>({x:Math.min(p[0],q[0]),y:Math.min(p[1],q[1]),w:Math.abs(p[0]-q[0]),h:Math.abs(p[1]-q[1])}), at=e=>{ const p=pt(e); return [snap(p[0],0),snap(p[1],1)]; };
    svg.addEventListener('pointerdown',e=>{ if(a) return; a=at(e); svg.setPointerCapture(e.pointerId); e.preventDefault(); });
    svg.addEventListener('pointermove',e=>{ if(!a) return; const b=box4(a,at(e)); ['x','y'].forEach(k=>rc.setAttribute(k,b[k])); rc.setAttribute('width',b.w); rc.setAttribute('height',b.h); });
    svg.addEventListener('pointercancel',()=>{ a=null; rc.setAttribute('width',0); });
    svg.addEventListener('pointerup',e=>{ if(!a) return; const b=box4(a,at(e)); a=null; if(b.w<trace.W/50||b.h<trace.H/50){ rc.setAttribute('width',0); return; }
      const s=trace.scale, used=new Set(H.rooms.map(r=>r.room)); trace.draft={...b,room:ROOMS.find(k=>!used.has(k))||'haloszoba',mw:s?Math.round(b.w*s*100)/100:null,mh:s?Math.round(b.h*s*100)/100:null}; paint(); setTimeout(()=>$('#tRoom')?.focus({preventScroll:true}),0); });
  }
  function traceAdd(){ const d=trace.draft, w=num($('#tW').value,1,30,null), h=num($('#tH').value,1,30,null); d.room=$('#tRoom').value;
    if(w==null||h==null){ msg='Írd be a szoba méretét méterben, 1 és 30 között.'; paint(); return; }
    if(H.rooms.length>=MAX_ROOMS){ msg='Legfeljebb '+MAX_ROOMS+' helyiség adható meg.'; paint(); return; }
    if(!trace.scale){ trace.scale=w/d.w; H.rooms=[]; }   // az alaprajzról jelölt szobák a kézzel felvettek helyére lépnek
    H.rooms.push({id:uid(),room:d.room,w,h,x:Math.round(d.x*trace.scale*100)/100,y:Math.round(d.y*trace.scale*100)/100,c:null}); H.sample=false; trace.n++; trace.draft=null; msg=''; save(); paint(); }
  const SAMPLE=[['nappali',0,0,5,4.2,'bottom',380,{konyha:true}],['haloszoba',5.1,0,3,4.2,'bottom',60,{volt:'konyha'}],['eloszoba',0,4.3,8.1,1.3,'left',20],['haloszoba',0,5.7,4.2,3.4,'top',300],['furdo',4.3,5.7,2.2,3.4,'top',60],['gardrob',6.6,5.7,1.5,3.4,'top',30]];
  const sample=()=>tidy({name:'Mintalakás',sample:true,hei:2.6,d:{vetel:26e6,elad:49e6,szint:'teljes'},rooms:SAMPLE.map(([k,x,y,w,h,,,o])=>({room:k,x,y,w,h,c:null,...o}))});

  // ---- 2. Berendezés ----
  const list=()=>H.rooms.map(r=>CUR[r.id]).filter(Boolean), ready=()=>H.rooms.every(r=>CUR[r.id]);
  function tierHtml(){ return TIERS.map(([t,n,d])=>{ const on=t===H.tier, L=on?list():H.rooms.map(r=>(ALT[t]||{})[r.id]).filter(Boolean), ok=L.length===H.rooms.length, c=ok?houseCost(L):null, bad=ok&&L.some(x=>!x.ok);
    return '<button type="button" class="hz-tier'+(on?' sel':'')+'" data-do="tier" data-k="'+t+'" aria-pressed="'+on+'"'+(ok?'':' disabled')+'><span>'+n+'</span><b>'+(c?ft(c.totals.known):'számolunk…')+'</b><small>'+(bad?'Van szoba, ami ennyiből nem jön ki':c&&on&&!shared?'Ezt látod lent':d)+'</small></button>'; }).join(''); }
  function tierCards(){ const b=$('#hzTiers'); if(!b) return; const f=document.activeElement&&b.contains(document.activeElement)?document.activeElement.dataset.k:null; b.innerHTML=tierHtml(); if(f) b.querySelector('[data-k="'+f+'"]')?.focus({preventScroll:true}); }
  const waiting='<p class="hz-wait" role="status">Berendezzük a lakást…</p>';
  function pageFurnish(){
    const r=room(sel), c=r&&CUR[r.id]; if(!ready()||!c) return '<h1 tabindex="-1">Mennyiből lakható?</h1>'+waiting;
    const all=houseCost(list()), lines=c.cost.lines.filter(l=>l.units), lost=c.unplaced;
    const row=it=>{ const l=lines.find(x=>x.id===it.id), on=open===it.id, hit=item&&String(item).split('~')[0]===it.id;
      return '<li class="'+(on?'is-open ':'')+(hit?'is-hit':'')+'" id="it-'+it.id+'"><button type="button" class="hz-it" data-do="open" data-k="'+it.id+'" aria-expanded="'+on+'">'+A.thumb(it,'th-s')+'<span><b>'+esc(A.catName(it.id))+(l&&l.units>1?' × '+l.units:'')+'</b><small>'+esc(A.store(it.store)+' · '+it.name)+'</small></span><i>'+(l&&l.total!=null?ft(l.total):'ár nincs')+'</i></button>'+(on?swapHtml(it):'')+'</li>'; };
    const off=A.items(true).filter(it=>!lines.some(l=>l.id===it.id)&&!lost.some(u=>u.id===it.id));
    return '<h1 tabindex="-1">Mennyiből lakható?</h1><p class="hz-lead">Az egész lakás ára bútorral'+(H.paint?', falfestékkel':'')+' és ismert szállítással. Válassz keretet, utána bármit kicserélhetsz.</p><div class="hz-tiers" id="hzTiers" role="group" aria-label="Keret">'+tierHtml()+'</div>'
      +'<div class="hz-opts"><label>Stílus <select id="hzStyle" data-h="style">'+A.styles.map(s=>'<option value="'+s.id+'"'+(s.id===H.style?' selected':'')+'>'+esc(s.label)+'</option>').join('')+'</select></label><label class="hz-chk"><input type="checkbox" id="d-butor" data-d="butor"'+(H.d.butor?' checked':'')+'> Megveszem a bútort (számoljon bele a haszonba)</label></div>'
      +'<div class="hz-tabs" role="group" aria-label="Szobák">'+H.rooms.map(x=>'<button type="button" data-do="room" data-k="'+x.id+'" aria-pressed="'+(x.id===sel)+'"'+(x.id===sel?' class="sel"':'')+'>'+esc(nameOf(x))+'</button>').join('')+'</div>'
      +'<div class="hz-two"><section class="hz-view" aria-label="'+esc(nameOf(r))+'"><div class="hz-seg" role="group" aria-label="Nézet"><button type="button" data-do="view" data-k="3d" aria-pressed="'+(view==='3d')+'">3D</button><button type="button" data-do="view" data-k="rajz" aria-pressed="'+(view==='rajz')+'">Alaprajz</button></div>'
      +(view==='3d'?'<div class="hz-3d" id="hz3d"><p class="j3-wait" role="status">A 3D-kép készül…</p></div><p class="hz-hint">Húzással körbeforgatod. Koppints egy bútorra, és a listában megmutatjuk.</p>'
        :'<div class="hz-draw" id="hzDraw">'+A.plan()+'</div><div class="hz-row"><button type="button" class="hz-btn" data-do="turn"'+(item?'':' disabled')+'>Bútor elforgatása</button><button type="button" class="hz-btn" data-do="door">Ajtó a következő falra</button><label class="hz-doorpos">Ajtó helye a falon<input type="range" id="hzDoor" min="0" max="'+Math.max(0,doorMax(c))+'" step="5" value="'+Math.round(c.door.offset)+'"></label></div><p class="hz-hint">A bútorokat húzással teheted arrébb. Az ablak helye jelképes.</p>')
      +(r.konyha?'<p class="hz-hint">A konyhabútor nincs a rajzon. Hagyj neki helyet az egyik fal mellett.</p>':'')+'</section><section class="hz-list"><h2>'+esc(nameOf(r))+' <span>'+ft(c.cost.totals.products+c.cost.totals.accessories+c.paint)+'</span></h2><ul>'+A.items().filter(it=>lines.some(l=>l.id===it.id)).map(row).join('')+'</ul>'
      +(c.paint?'<p class="hz-note">Ebből falfesték: '+ft(c.paint)+'</p>':'')+(lost.length?'<p class="hz-note is-warn">Nem fért el: '+lost.map(u=>esc(A.catName(u.id))).join(', ')+'. Az árban nincs benne.</p>':'')
      +(off.length?'<p class="hz-note">Kimaradt: '+off.map(it=>'<button type="button" class="linkbtn" data-do="back" data-k="'+it.id+'">'+esc(A.catName(it.id))+' +</button>').join(' ')+'</p>':'')+'</section></div>'
      +bar(left(all.totals.known)+openShip(all),'Mennyi a haszon?','haszon');
  }
  const openShip=c=>{ const s=c.unknown.shipping.map(x=>A.store(x.store)); return s.length?'<small>+ szállítás innen: '+esc(s.join(', '))+'</small>':''; };
  const doorMax=c=>(c.door.wall==='left'||c.door.wall==='right'?c.room.D:c.room.W)-c.door.width;
  function swapHtml(it){ const now=A.price(it,it), os=A.offers(it.id);
    return '<div class="hz-swap"><p>'+esc(A.dims(it))+(A.url(it)!=='#'?' · <a href="'+esc(A.url(it))+'" target="_blank" rel="noopener">Megnézem a boltban ↗</a>':'')+'</p><button type="button" class="hz-btn" data-do="off" data-k="'+it.id+'">Nem kell a szobába</button>'
      +(os.length?'<h3>Csere erre</h3><ul>'+os.map(o=>{ const d=o.total-now; return '<li>'+A.thumb(o.o,'th-m')+'<span><b>'+esc(o.o.name)+'</b><small>'+esc(A.store(o.o.store)+' · '+A.dims(o.o))+'</small><small>'+ft(o.total)+' ('+(d===0?'ugyanennyi':d<0?A.fmt(-d)+' Ft-tal olcsóbb':A.fmt(d)+' Ft-tal drágább')+')</small></span><button type="button" class="hz-btn" data-do="swap" data-k="'+it.id+'" data-i="'+o.idx+'" aria-label="'+esc(o.o.name)+': ezt kérem">Ezt kérem</button></li>'; }).join('')+'</ul>':'<p>Most nincs másik ellenőrzött árú darab, ami ide beférne.</p>')+'</div>'; }
  const show=id=>{ if(!id) return; const n=document.getElementById('it-'+String(id).split('~')[0]); if(n&&root.matchMedia('(min-width:901px)').matches) n.scrollIntoView({block:'nearest'}); };

  // ---- 2. Felújítás ----
  const M=n=>dec(Math.round(n/1e5)/10).replace('-','−')+' M Ft', mIn=n=>n==null?'':dec(Math.round(n/1e4)/100);
  const mInput=(k,l,v,ph)=>'<label>'+l+'<span class="hz-unit"><input id="d-'+k+'" data-d="'+k+'" data-m="1" inputmode="decimal" autocomplete="off" value="'+mIn(v)+'" placeholder="'+ph+'"><em>millió Ft</em></span></label>';
  const nInput=(k,l,v,u)=>'<label>'+l+'<span class="hz-unit"><input id="d-'+k+'" data-d="'+k+'" inputmode="decimal" autocomplete="off" value="'+(u==='Ft'?A.fmt(v):dec(v))+'"><em>'+u+'</em></span></label>';
  const reno=()=>F.works(H.d,H.rooms,H.hei,null,LISTA), furn=()=>ready()?houseCost(list()).totals.known:null;
  const calc=()=>{ const w=reno(), b=furn(); return {w,b,p:H.d.vetel!=null&&H.d.elad!=null&&(b!=null||!H.d.butor)?F.profit(H.d,w.total,b||0):null}; };
  function left(extra){ const c=calc(); return c.p?'<b class="'+(c.p.haszon<0?'neg':'')+'">'+M(c.p.haszon)+'</b> '+(c.p.haszon<0?'veszteség':'marad neked')+(H.d.butor?'':'<small>bútor nélkül</small>'):extra!=null?'<b>'+M(extra)+'</b>':''; }
  const SRC={hirdetett:'egy kivitelező 2026-os hirdetett ára',osszesito:'piaci összesítő, 2026',reszben:'részben hirdetett ár, részben becslés',becsles:'becslés, írd át',sajat:'a te árad',tanult:'a korábbi felújításod ára'};
  // Egy tétel beszerzése: keresés az Allegrón, kézzel beírt ajánlatok, és a végén a tényleges ár
  function buyHtml(l){ const u=H.d.it[l.id]||{}, os=u.o||[], url=F.allegro(l,u.m), good=os.filter(o=>o.p!=null).map(o=>l.q*o.p+(o.sz||0)), min=good.length>1?Math.min(...good):null;
    return '<div class="hz-buy">'
      +(url?'<div class="hz-find">'+(l.meret?'<label>Méret, szín<input id="b-m-'+l.id+'" data-w="m" data-k="'+l.id+'" maxlength="40" value="'+esc(u.m||'')+'" placeholder="'+esc(l.meret)+'"></label>':'')+'<a class="hz-btn is-main" href="'+esc(url)+'" target="_blank" rel="noopener">Keresés az Allegrón ↗</a><a class="hz-btn" href="'+F.ALLEGRO_FOTO+'" target="_blank" rel="noopener">Keresés mintafotóval ↗</a></div>':'')
      +(os.length?'<ul>'+os.map((o,i)=>{ const all=o.p!=null?Math.round(l.q*o.p+(o.sz||0)):null, d=all!=null?all-l.terv:null, id=l.id+'-'+i, at=' data-k="'+l.id+'" data-i="'+i+'"', on=u.v===i;
        return '<li class="'+(on?'is-on':'')+'"><label>Hol?<input id="o-h-'+id+'" data-o="h"'+at+' maxlength="40" value="'+esc(o.h)+'" placeholder="pl. Allegro"></label><label>Ár (Ft/'+l.egys+')<input id="o-p-'+id+'" data-o="p"'+at+' inputmode="numeric" value="'+(o.p==null?'':A.fmt(o.p))+'"></label><label>Szállítás (Ft)<input id="o-sz-'+id+'" data-o="sz"'+at+' inputmode="numeric" value="'+(o.sz?A.fmt(o.sz):'')+'" placeholder="0"></label><label>Hány nap?<input id="o-nap-'+id+'" data-o="nap"'+at+' inputmode="numeric" value="'+(o.nap==null?'':o.nap)+'"></label>'
          +'<p>'+(all==null?'Írd be az árát.':'<b>'+ft(all)+'</b> '+(d<0?A.fmt(-d)+' Ft-tal a terv alatt':d>0?A.fmt(d)+' Ft-tal a terv felett':'pont a terv')+(min===l.q*o.p+(o.sz||0)?' · <b>a legolcsóbb</b>':''))+'</p><div><button type="button" class="hz-btn" data-do="pick"'+at+' aria-pressed="'+on+'"'+(all==null?' disabled':'')+'>'+(on?'✓ Ezzel számolunk':'Ezzel számoljunk')+'</button><button type="button" class="hz-x" data-do="delo"'+at+' aria-label="Ajánlat törlése">✕</button></div></li>'; }).join('')+'</ul>':'')
      +'<div class="hz-find"><button type="button" class="hz-btn" data-do="addo" data-k="'+l.id+'"'+(os.length>5?' disabled':'')+'>+ '+(url?'Talált ár beírása':'Ajánlat beírása')+'</button><label>Végül ennyi lett összesen (Ft)<input id="w-t-'+l.id+'" data-w="t" data-k="'+l.id+'" inputmode="numeric" value="'+(u.t==null?'':A.fmt(u.t))+'" placeholder="ha már kifizetted"></label></div></div>'; }
  function pageWorks(){
    const d=H.d, w=reno(), pk=F.packageTotal(d,w), own=d.mod==='sajat', T=w.teny;
    const card=([k,n,t])=>{ const x=F.works({...d,szint:k},H.rooms,H.hei,null,LISTA), on=k===d.szint; return '<button type="button" class="hz-tier'+(on?' sel':'')+'" data-do="level" data-k="'+k+'" aria-pressed="'+on+'"><span>'+n+'</span><b>'+M(x.total)+'</b><small>'+(k==='teljes'&&d.tipus==='lakas'?'Belső, plusz ablak, bejárati ajtó, fűtés':t)+'</small></button>'; };
    const src=l=>l.teny!=null?'tényleges ár, a terv '+ft(l.terv)+' volt':l.ajanlat!=null?esc((d.it[l.id].o[d.it[l.id].v].h||'ajánlat'))+' ára, a terv '+ft(l.terv)+' volt':l.url&&l.forras!=='sajat'&&l.forras!=='tanult'?'<a href="'+l.url+'" target="_blank" rel="noopener">'+SRC[l.forras]+'</a>':SRC[l.forras];
    const row=l=>'<li class="'+(l.on?'':'is-off')+(openW===l.id?' is-open':'')+'"><label class="hz-chk"><input type="checkbox" id="w-on-'+l.id+'" data-w="on" data-k="'+l.id+'"'+(l.on?' checked':'')+'><span>'+esc(l.nev)+'<small>'+src(l)+'</small></span></label>'
      +(l.on?'<div class="hz-calc"><input id="w-q-'+l.id+'" data-w="q" data-k="'+l.id+'" inputmode="decimal" aria-label="'+esc(l.nev)+': mennyiség" value="'+dec(l.q)+'"><em>'+l.egys+' ×</em><input id="w-p-'+l.id+'" data-w="p" data-k="'+l.id+'" inputmode="numeric" aria-label="'+esc(l.nev)+': ár egységenként" value="'+A.fmt(Math.round(l.p))+'"><em>Ft</em></div><i>'+ft(l.total)+'</i><button type="button" class="hz-more" data-do="buy" data-k="'+l.id+'" aria-expanded="'+(openW===l.id)+'">'+(l.keres?'Hol olcsóbb?':'Ajánlatok')+(openW===l.id?' ▴':' ▾')+'</button>'+(openW===l.id?buyHtml(l):''):'')+'</li>';
    const on=w.lines.filter(l=>l.on), off=w.lines.filter(l=>!l.on);
    return '<h1 tabindex="-1">Mennyi a felújítás?</h1><p class="hz-lead">Válaszd ki, mennyire kell hozzányúlni. Minden tételt átírhatsz, és mindegyiknél megnézheted, hol kapod olcsóbban.</p>'
      +'<div class="hz-opts"><div class="hz-seg" role="group" aria-label="Ki csinálja?">'+F.MODES.map(([k,n])=>'<button type="button" data-do="mod" data-k="'+k+'" aria-pressed="'+(k===d.mod)+'">'+n+'</button>').join('')+'</div></div>'
      +'<div class="hz-tiers" role="group" aria-label="A felújítás mértéke">'+F.LEVELS.map(card).join('')+'</div>'
      +'<div class="hz-opts"><span class="hz-lab">Minőség</span><div class="hz-seg" role="group" aria-label="Minőség">'+TIERS.map(([k,n])=>'<button type="button" data-do="wtier" data-k="'+k+'" aria-pressed="'+(k===d.tier)+'">'+n+'</button>').join('')+'</div></div>'
      +'<p class="hz-total"><span>Felújítás összesen</span><b>'+ft(w.total)+'</b></p>'
      +(w.sporol?'<p class="hz-note">A kiválasztott ajánlatok '+(w.sporol>0?'<b>'+ft(w.sporol)+'-tal olcsóbbak</b>':'<b>'+ft(-w.sporol)+'-tal drágábbak</b>')+' a tervnél.</p>':'')
      +(T.db?'<div class="hz-msg"><b>Terv és valóság:</b> '+T.db+' tételnél van tényleges ár. A terv ezekre '+M(T.terv)+' volt, végül '+M(T.ossz)+' lett'+(T.ossz?' (a terv '+Math.round(Math.abs(T.terv-T.ossz)/T.ossz*100)+'%-kal '+(T.terv>=T.ossz?'több':'kevesebb')+')':'')+'.<div class="hz-row"><button type="button" class="hz-btn" data-do="learn">A következő lakásnál ezekkel az árakkal számoljon</button></div></div>':'')
      +'<ul class="hz-works">'+on.map(row).join('')+d.egyeb.map((e,i)=>'<li><input class="hz-free" id="e-n-'+i+'" data-e="n" data-i="'+i+'" maxlength="60" aria-label="Saját tétel neve" placeholder="Mi ez? Például: kémény" value="'+esc(e.n)+'"><div class="hz-calc"><input id="e-p-'+i+'" data-e="p" data-i="'+i+'" inputmode="numeric" aria-label="Saját tétel ára" value="'+A.fmt(e.p)+'"><em>Ft</em></div><button type="button" class="hz-x" data-do="delx" data-k="'+i+'" aria-label="Saját tétel törlése">✕</button></li>').join('')
      +'<li><span class="hz-res">Tartalék arra, ami bontáskor derül ki</span><div class="hz-calc"><input id="d-tart" data-d="tart" inputmode="decimal" aria-label="Tartalék százaléka" value="'+dec(d.tart)+'"><em>%</em></div><i>'+ft(w.tart)+'</i></li></ul>'
      +'<div class="hz-row"><button type="button" class="hz-btn" data-do="addx"'+(d.egyeb.length>7?' disabled':'')+'>+ Saját tétel</button>'+(Object.keys(LISTA).length?'<button type="button" class="hz-btn" data-do="forget">Tanult árak törlése ('+Object.keys(LISTA).length+')</button>':'')+'</div>'
      +(w.area&&pk.low>w.total?'<p class="hz-msg">'+(own?'Ez a saját brigádod ára. ':'Ez akkor igaz, ha te szervezed a szakikat. ')+'Egy fővállalkozó hirdetett csomagárán ugyanekkora ingatlanra <b>'+M(pk.low)+' és '+M(pk.high)+'</b> között lenne (<a href="'+pk.url+'" target="_blank" rel="noopener">mete.hu</a>).</p>':'')
      +(off.length?'<h2>Ami most nincs benne</h2><ul class="hz-works">'+off.map(row).join('')+'</ul>':'')
      +'<section class="hz-next"><h2>Be is rendezed eladás előtt?</h2><p class="hz-lead">Kihagyhatod. Ha kéred, letisztult, nem drága bútorokkal rendezzük be, valódi bolti árakkal.</p><button type="button" class="hz-btn" data-do="furn">'+(d.butor?'Megnézem a berendezést':'Igen, berendezem')+'</button></section>'
      +'<p class="hz-note">Az árak bruttók. A mennyiségek a szobák méretéből jönnek'+(d.tipus==='haz'?'; a tető, a homlokzat és a padlás egyszintes házra becsült':'')+'. '+(own?'A munkadíj lakásonként nagyon szór: ezt az egy számot írd át először a sajátodra.':'Az árakban benne van az anyag és a munkadíj.')+' Az Allegro nem ad árakat más appoknak, ezért a talált árat neked kell beírnod. Külföldi eladónál nézd meg a szállítást, a garanciát és hogy kapsz-e számlát.</p>'
      +bar(left(w.total),'Mennyi a haszon?','haszon');
  }
  // ---- 4. Haszon ----
  function pageProfit(){
    const d=H.d, c=calc(), w=c.w, p=c.p, tax=F.TAX[d.ado];
    if(d.vetel==null||d.elad==null) return '<h1 tabindex="-1">Mennyi marad neked?</h1><p class="hz-lead">Ehhez kell a vételár és az eladási ár.</p><div class="hz-money">'+mInput('vetel','Vételár',d.vetel,'pl. 32')+mInput('elad','Tervezett eladási ár',d.elad,'pl. 65')+'</div>';
    if(!p) return '<h1 tabindex="-1">Mennyi marad neked?</h1>'+waiting;
    const b=c.b||0, cel=F.goal(d), max=F.maxBuy(d,w.total,b,cel), pk=F.packageTotal(d,w), pack=Math.round((pk.low+pk.high)/2), top=Math.max(p.elad,p.koltseg), bad=p.haszon<0, low=!bad&&p.haszon<cel;
    const rows=[['Vételár',p.vetel],['Illeték, ügyvéd',p.illetek+p.ugyved],['Felújítás, tartalékkal',p.reno],['Bútor',p.butor],['Havi kiadások az eladásig',p.havi],['Jutalék, eladási papírok',p.jutalek+p.papir],['Adó a haszonra',p.ado]].filter(x=>x[1]>0);
    const warn=[];
    if(bad) warn.push('<b>Ezzel a vételárral veszítesz rajta.</b> '+(max!=null?'':'Ennyiért eladva ingyen sem érné meg ekkora felújítással.'));
    else if(low) warn.push('<b>Marad haszon, de kevesebb, mint amennyit szeretnél</b> ('+M(cel)+').');
    if(d.keret!=null&&p.befektet>d.keret) warn.push('<b>Nem elég a pénzed.</b> Az eladásig '+M(p.befektet)+' kell, ez '+M(p.befektet-d.keret)+' hiány.');
    return '<article class="hz-profit"><h1 tabindex="-1">'+(bad?'Ennyit buknál rajta':'Ennyi marad neked')+'</h1>'+(H.sample?'<p class="hz-lead">Kitalált mintalakás, kitalált árakkal.</p>':'')
      +'<div class="hz-heads"><div class="'+(bad?'is-bad':low?'is-low':'is-ok')+'"><small>'+(bad?'Veszteség':'Haszon adózás után')+'</small><b>'+M(Math.abs(p.haszon))+'</b><small>'+(p.befektet?dec(Math.round(p.haszon/p.befektet*1000)/10).replace('-','−')+'% a befektetett '+M(p.befektet)+' után, '+dec(d.honap)+' hónap alatt':'')+'</small></div>'
      +'<div><small>Legfeljebb ennyit adj érte</small><b>'+(max!=null?M(max):'nem éri meg')+'</b><small>hogy '+M(cel)+' maradjon neked</small></div></div>'
      +warn.map(x=>'<p class="hz-msg" role="status">'+x+'</p>').join('')
      +'<section><h2>Hová megy a '+M(p.elad)+'</h2><ul class="hz-flow">'+rows.map(([n,v])=>'<li><span>'+n+'</span><u><s style="width:'+(v/top*100).toFixed(1)+'%"></s></u><i>'+M(v)+'</i></li>').join('')+'<li class="'+(bad?'bad':'ok')+'"><span>'+(bad?'Veszteség':'Neked marad')+'</span><u><s style="width:'+(Math.abs(p.haszon)/top*100).toFixed(1)+'%"></s></u><i>'+M(p.haszon)+'</i></li></ul></section>'
      +'<section><h2>Mi van, ha rosszabbul alakul?</h2><ul class="hz-if">'+F.whatIf(d,w.total,b,pack).map(([n,v])=>'<li><span>'+n+'</span><i class="'+(v<0?'neg':'')+'">'+M(v)+'</i></li>').join('')+'</ul></section>'
      +'<section class="hz-set"><h2>Amivel számoltunk</h2><div class="hz-money">'+mInput('vetel','Vételár',d.vetel,'')+mInput('elad','Tervezett eladási ár',d.elad,'')+mInput('cel','Ennyit szeretnék keresni',cel,'')
      +'<label>Ki adja el?<select id="d-ado" data-d="ado">'+Object.entries(F.TAX).map(([k,t])=>'<option value="'+k+'"'+(k===d.ado?' selected':'')+'>'+t.nev+'</option>').join('')+'</select></label>'
      +'<label>Illeték<select id="d-illetek" data-d="illetek">'+[[4,'4% (általános)'],[3,'3% (ingatlanforgalmazó cég)'],[2,'2% (cég, 2 éven belül továbbadja)'],[0,'Nincs']].map(([k,t])=>'<option value="'+k+'"'+(k===d.illetek?' selected':'')+'>'+t+'</option>').join('')+'</select></label>'
      +nInput('jutalek','Ingatlanos jutaléka (ha te adod el: 0)',d.jutalek,'%')+nInput('ugyved','Ügyvéd a vételnél',d.ugyved,'%')+nInput('honap','Vételtől eladásig',d.honap,'hónap')+nInput('havi','Havi kiadás (rezsi, hitelkamat)',d.havi,'Ft')+'</div>'
      +'<label class="hz-chk"><input type="checkbox" id="d-butor" data-d="butor"'+(d.butor?' checked':'')+'> A bútort is megveszem'+(c.b!=null?' ('+M(c.b)+')':'')+'</label>'
      +'<p class="hz-note">'+tax.mag+' Csak a számlával igazolt költség vonható le. Magánszemélynél a bútort és a havi kiadást nem vontuk le. Az adót könyvelővel nézesd meg.</p></section>'
      +'<div class="hz-row hz-acts"><button type="button" class="hz-btn is-main" data-do="go" data-k="adatlap">Adatlap a vevőnek</button><button type="button" class="hz-btn" data-do="print"'+(proba()?' disabled':'')+'>Saját összesítő nyomtatása</button></div></article>';
  }
  // ---- Adatlap a vevőnek ----
  function pageSheet(){
    if(!ready()) return '<h1 tabindex="-1">Adatlap</h1>'+waiting;
    const c=houseCost(list()), T=c.totals, area=H.rooms.reduce((n,r)=>n+r.w*r.h,0), main=H.rooms.slice().sort((a,b)=>(b.room==='nappali')-(a.room==='nappali')||b.w*b.h-a.w*a.h)[0], title=H.name||'Berendezett otthon';
    const shop={}; H.rooms.forEach(r=>CUR[r.id].lines.forEach(l=>{ const k=l.store+'|'+l.url, g=shop[l.store]=shop[l.store]||{}, x=g[k]=g[k]||{...l,units:0,total:0,in:[]}; x.units+=l.units; x.total=l.total==null||x.total==null?null:x.total+l.total; x.in.push(nameOf(r)); }));
    c.accessories.filter(a=>a.known).forEach(a=>{ const g=shop[a.ref.store]=shop[a.ref.store]||{}, k='acc|'+a.ref.url, x=g[k]=g[k]||{name:a.ref.name,url:a.ref.url,units:0,total:0,in:['kiegészítő']}; x.units+=a.units; x.total+=a.total; });
    const pic=(r,cls)=>'<figure class="'+cls+'" hidden><img data-shot="'+r.id+'" alt="'+esc(nameOf(r))+' berendezve, 3D látványterv"><figcaption>Látványterv, nem fotó</figcaption></figure>';
    const diff=oldPrice&&oldPrice.total!=null&&Math.abs(oldPrice.total-T.known)>=1?'<p class="hz-note">A megosztáskor ('+esc(oldPrice.date||'')+') '+ft(oldPrice.total)+' volt. Azóta változtak a bolti árak.</p>':'';
    return '<article class="hz-sheet">'+(shared?'':'<div class="hz-row hz-acts"><button type="button" class="hz-btn is-main" data-do="link"'+(proba()?' disabled':'')+'>Link másolása</button><button type="button" class="hz-btn" data-do="print"'+(proba()?' disabled':'')+'>Nyomtatás, PDF</button></div>'+(proba()?'<p class="hz-note">Ezen a próbaoldalon a megosztás és a nyomtatás ki van kapcsolva. A nyilvános oldalon fog működni.</p>':''))
      +'<header><div><h1 tabindex="-1">'+esc(title)+'</h1><p class="hz-lead">'+H.rooms.length+' helyiség · '+m2(area)+(H.sample?' · kitalált mintalakás':'')+'</p></div><p class="hz-sum"><small>Így berendezve</small><b>'+ft(T.known)+'</b>'+openShip(c)+'</p></header>'+diff
      +pic(main,'hz-hero')+(onPlan()?'<section><h2>Alaprajz</h2>'+planSvg(H.rooms)+'</section>':'')
      +'<section><h2>Szobák</h2><div class="hz-cards">'+H.rooms.map(r=>{ const x=CUR[r.id], n=x.lines.length; return '<div class="hz-card"><h3>'+esc(nameOf(r))+' <small>'+dec(r.w)+' × '+dec(r.h)+' m</small></h3>'+pic(r,'')+planSvg([r],{single:true})+'<p><b>'+ft(x.cost.totals.products+x.cost.totals.accessories+x.paint)+'</b> · '+n+' tétel</p></div>'; }).join('')+'</div></section>'
      +'<section><h2>Bevásárlólista</h2>'+c.stores.map(s=>{ const g=Object.values(shop[s.store]||{}); return '<div class="hz-shop"><h3>'+esc(A.store(s.store))+' <span>'+ft(s.subtotal)+'</span></h3><ul>'+g.map(x=>'<li><span><a href="'+esc(A.url(x))+'" target="_blank" rel="noopener">'+esc(x.name)+'</a><small>'+x.units+' '+esc(x.unit||'db')+' · '+esc([...new Set(x.in)].join(', '))+(x.uncertain?' · az ár nem ellenőrzött':'')+'</small></span><i>'+(x.total!=null?ft(x.total):'ár nincs')+'</i></li>').join('')+'<li><span>Szállítás</span><i>'+esc(A.ship(s.shipping))+'</i></li></ul></div>'; }).join('')
      +(T.paint?'<div class="hz-shop"><h3>Falfesték <span>'+ft(T.paint)+'</span></h3></div>':'')+'<p class="hz-total"><span>Összesen</span><b>'+ft(T.known)+'</b></p></section>'
      +'<footer><p>Az árak '+esc(A.date())+' állapot szerintiek és tájékoztató jellegűek. A látványterv egyszerűsített rajz; a képeken látható bútor csak akkor jár az ingatlanhoz, ha a szerződés ezt rögzíti. Az ablakok helye a képeken jelképes, az alaprajz nem építészeti terv.</p><p>Készült a DREAMR tervezővel.</p></footer></article>'
      +(shared?'':bar('A vételár és a haszon nincs rajta.','Vissza a haszonhoz','haszon'));
  }
  const bar=(txt,btn,to)=>btn?'<div class="hz-bar"><span>'+txt+'</span><button type="button" class="hz-btn is-main" data-do="go" data-k="'+to+'">'+btn+'</button></div>':'';
  async function copyLink(){ const c=houseCost(list()), link=location.origin+location.pathname+'#h='+await encode(H,{total:c.totals.known,date:A.date()});
    if(link.length>LINK_MAX) msg='Ez a ház túl nagy egyetlen linkhez. Kevesebb szobával próbáld.';
    else try{ await navigator.clipboard.writeText(link); msg='A linket a vágólapra másoltuk. Akinek elküldöd, az adatlapot látja, módosítani nem tudja.'; }catch(e){ msg=''; paint(); const i=document.createElement('input'); i.readOnly=true; i.value=link; i.setAttribute('aria-label','Megosztó link'); i.className='hz-copy'; $('.hz-acts').after(i); i.focus(); i.select(); return; }
    paint(); }

  // ---- keret, események ----
  const status=document.getElementById('layoutStatus');
  // Beírás után kattintva a mező előbb szól, hogy változott: ha ekkor rajzolnánk újra, eltűnne az egér alól a gomb, és a kattintás elveszne.
  // Ezért lenyomott gombnál (és Tabnál, amíg a fókusz átér) megvárjuk a végét.
  let down=false, hold=false, queued=false;
  const flush=()=>{ if(queued&&!down&&!hold) paint(); };
  function paint(){
    if(down||hold){ queued=true; return; } queued=false;
    const f=document.activeElement, fid=f&&el.contains(f)?(f.id?'#'+CSS.escape(f.id):f.dataset.do?'[data-do="'+f.dataset.do+'"]'+(f.dataset.k?'[data-k="'+CSS.escape(f.dataset.k)+'"]':''):f.dataset.drag?'[data-drag="'+CSS.escape(f.dataset.drag)+'"]':null):null;
    const all=fid&&f.tagName==='INPUT'&&f.value&&f.type!=='checkbox'&&f.type!=='range'&&f.selectionStart===0&&f.selectionEnd===f.value.length;   // Tab után a beírt szám felülírja a régit, ne elé kerüljön
    if(root.DRSzoba&&!(step==='berendezes'&&view==='3d')) root.DRSzoba.stop();
    const live=step==='berendezes'&&view==='3d'?$('#hz3d'):null;   // a 3D-vászon újrarajzoláskor megmarad, nem villan
    const at=STEPS.findIndex(s=>s[0]===step);
    $('#hzSteps').innerHTML=shared?'':STEPS.slice(0,4).map(([k,n],i)=>'<li><button type="button" data-do="go" data-k="'+k+'"'+(i===at?' class="sel" aria-current="step"':'')+(i&&!H.rooms.length?' disabled':'')+'><b>'+(i+1)+'</b> '+n+'</button></li>').join('');
    $('#hzMain').innerHTML=(({haz:pageRooms,felujitas:pageWorks,berendezes:pageFurnish,haszon:pageProfit,adatlap:pageSheet})[step]()); $('#hzMsg').textContent=msg; $('#hzMsg').hidden=!msg;
    const host=$('#hz3d');
    if(host){ if(live&&live.querySelector('canvas')) host.replaceWith(live); if(libOk===null) need3d().then(()=>{ if($('#hz3d')) paint(); });
      else if(!scene($('#hz3d'),room(sel),true)) $('#hz3d').outerHTML='<div class="hz-draw">'+planSvg([room(sel)],{single:true})+'</div><p class="hz-note">Ezen az eszközön a 3D-kép nem jelenik meg, ezért az alaprajzot mutatjuk.</p>'; }
    if($('#hzDraw')){ A.drag(); if(status){ status.textContent=''; $('#hzDraw').after(status); } }
    if(trace&&step==='haz') wireTrace();
    if(step==='adatlap'&&ready()) shots();
    if(fid){ const n=el.querySelector(fid); n?.focus({preventScroll:true}); if(all&&n?.select) n.select(); }
  }
  function go(s,quiet){ if(!STEPS.some(x=>x[0]===s)||(s!=='haz'&&!H.rooms.length)) s='haz'; const was=step; step=s; if(s!=='haz'&&trace) endTrace(); msg=''; if(!quiet&&location.hash!=='#'+s) location.hash=s; if(was!==s||quiet) root.scrollTo(0,0); compute(); if(!quiet) $('h1')?.focus({preventScroll:true}); }
  function endTrace(){ URL.revokeObjectURL(trace.url); trace=null; }
  // szintváltáskor a kézi ki- és bekapcsolás elölről indul, a beírt ár és mennyiség megmarad
  const ITEMS_ON=()=>Object.values(H.d.it).forEach(u=>{ delete u.on; });
  const fresh=h=>{ job++; H=h; Object.keys(CUR).forEach(k=>delete CUR[k]); Object.keys(ALT).forEach(k=>delete ALT[k]); dirty.clear(); H.rooms.forEach(r=>dirty.add(r.id)); sel=item=open=openW=null; torol=atalakit=false; oldPrice=null; msg=''; save(); go('haz'); };
  const reset=r=>{ delete CUR[r.id]; dirty.add(r.id); };
  const act={
    go:b=>go(b.dataset.k), plan:()=>$('#hzFile').click(), link:copyLink, print:()=>root.print(),
    sample:()=>{ H=sample(); openW=null; H.rooms.forEach((r,i)=>{ const [,,,,,wall,offset]=SAMPLE[i]; r.door={wall,offset,width:80}; }); H.rooms.forEach(r=>{ const c=config(r); c.door=r.door; delete r.door; load({...r,c}); busy=true; try{ A.pick('kozep'); } finally{ busy=false; } CUR[r.id]=measure(); r.c=CUR[r.id].c; }); H.tier='kozep'; stamp=A.stamp(); save(); go('felujitas'); },
    add:b=>{ if(H.rooms.length>=MAX_ROOMS){ msg='Legfeljebb '+MAX_ROOMS+' helyiség adható meg.'; paint(); return; } const k=b.dataset.k, r={id:uid(),room:k,w:SIZE[k][0],h:SIZE[k][1],x:null,y:null,c:null}; H.rooms.push(r); msg=''; save(); paint(); const i=document.getElementById('f-w-'+r.id); i.focus(); i.select(); },
    del:b=>{ H.rooms=H.rooms.filter(r=>r.id!==b.dataset.r); if(!H.rooms.length){ H=tidy({d:H.d,name:H.name}); } save(); paint(); },
    tadd:traceAdd, tno:()=>{ trace.draft=null; msg=''; paint(); }, tend:()=>{ endTrace(); msg=''; paint(); },
    uj:()=>{ TOBBI.unshift(H); fresh(tidy({d:{mod:H.d.mod,tier:H.d.tier,ado:H.d.ado,illetek:H.d.illetek,jutalek:H.d.jutalek,ugyved:H.d.ugyved}})); },
    torol:()=>{ if(!torol){ torol=true; paint(); return; } fresh(TOBBI.shift()||tidy({})); },
    mod:b=>{ H.d.mod=b.dataset.k; openW=null; save(); paint(); }, furn:()=>{ H.d.butor=true; save(); go('berendezes'); },
    buy:b=>{ openW=openW===b.dataset.k?null:b.dataset.k; paint(); },
    addo:b=>{ const u=H.d.it[b.dataset.k]=H.d.it[b.dataset.k]||{}; (u.o=u.o||[]).push({h:u.o.length||!F.ALL.find(i=>i.id===b.dataset.k).keres?'':'Allegro',p:null,sz:0,nap:null}); save(); paint(); document.getElementById('o-p-'+b.dataset.k+'-'+(u.o.length-1)).focus(); },
    delo:b=>{ const u=H.d.it[b.dataset.k], i=+b.dataset.i; u.o.splice(i,1); if(u.v===i) delete u.v; else if(u.v>i) u.v--; if(!u.o.length) delete u.o; save(); paint(); },
    pick:b=>{ const u=H.d.it[b.dataset.k], i=+b.dataset.i; if(u.v===i) delete u.v; else u.v=i; save(); paint(); },
    learn:()=>{ LISTA=F.learn(reno(),LISTA); msg='Megjegyeztük. Az új lakásoknál '+Object.keys(LISTA).length+' tételnél a te áraiddal számolunk.'; save(); paint(); root.scrollTo(0,0); }, forget:()=>{ LISTA={}; msg='Töröltük a tanult árakat.'; save(); paint(); },
    level:b=>{ H.d.szint=b.dataset.k; ITEMS_ON(); save(); paint(); }, wtier:b=>{ H.d.tier=b.dataset.k; save(); paint(); },
    addx:()=>{ H.d.egyeb.push({n:'',p:0}); save(); paint(); document.getElementById('e-n-'+(H.d.egyeb.length-1)).focus(); }, delx:b=>{ H.d.egyeb.splice(+b.dataset.k,1); save(); paint(); },
    tier:b=>setTier(b.dataset.k), room:b=>{ sel=b.dataset.k; item=null; open=null; rot=-35; focusRoom(); paint(); }, view:b=>{ view=b.dataset.k; paint(); },
    open:b=>{ const id=b.dataset.k; open=open===id?null:id; const p=CUR[sel].placed.find(x=>x.productId===id); item=open&&p?p.instanceId:null; A.select(item); paint(); },
    swap:b=>{ busy=true; try{ A.swap(b.dataset.k,+b.dataset.i); } finally{ busy=false; } open=null; keep(room(sel)); el.querySelector('[data-do="open"][data-k="'+b.dataset.k+'"]')?.focus({preventScroll:true}); },
    off:b=>{ A.off(b.dataset.k,true); open=null; item=null; A.select(null); keep(room(sel)); }, back:b=>{ A.off(b.dataset.k,false); keep(room(sel)); },
    turn:()=>A.turn(), door:()=>{ const c=CUR[sel], o=['bottom','right','top','left'], w=o[(o.indexOf(c.door.wall)+1)%4]; A.door({...c.door,wall:w,offset:40}); keep(room(sel)); }
  };
  function change(e){ const t=e.target, v=t.value;
    if(t.id==='hzFile'){ openPlan(t.files[0]); return; }
    if(t.id==='hzDoor'){ A.door({...CUR[sel].door,offset:+v}); keep(room(sel)); return; }
    const D=H.d, bad=m=>{ msg=m; paint(); };
    if(t.id==='hzMasik'){ if(v!==''){ const h=TOBBI[+v]; TOBBI.splice(+v,1); if(H.rooms.length) TOBBI.unshift(H); fresh(h); } return; }
    if(t.id==='hzConv'){ atalakit=t.checked; if(!atalakit) H.rooms.forEach(r=>{ r.volt=null; }); save(); paint(); return; }
    if(t.dataset.o){ const x=D.it[t.dataset.k].o[+t.dataset.i], k=t.dataset.o; if(k==='h') x.h=clean(v,40); else { const n=v.trim()?F.num(v,0,k==='nap'?365:k==='sz'?1e7:1e8,null):undefined; if(n===null){ bad('Ezt számként írd be.'); return; } x[k]=n===undefined?(k==='sz'?0:null):n; if(k==='p'&&x.p==null&&D.it[t.dataset.k].v===+t.dataset.i) delete D.it[t.dataset.k].v; } msg=''; save(); paint(); return; }
    if(t.dataset.d){ const k=t.dataset.d; let n;
      if(k==='butor') n=t.checked; else if(k==='tipus'||k==='ado') n=v; else if(k==='illetek') n=+v;
      else if(!v.trim()) n=null; else { n=F.num(v,0,1e10,null); if(n!=null&&t.dataset.m&&n<1e5) n=Math.round(n*1e6); if(n==null){ bad('Ezt számként írd be, például: 32,5'); return; } }
      const x=F.tidy({...D,[k]:n}); if(n!=null&&x[k]!==n){ bad('Ez az érték túl nagy vagy túl kicsi.'); return; } H.d=x; if(k==='vetel'||k==='elad') H.sample=false; msg=''; save(); if(k==='butor') compute(); else paint(); return; }
    if(t.dataset.w){ const k=t.dataset.k, u=D.it[k]=D.it[k]||{}, f=t.dataset.w; if(f==='on'){ u.on=t.checked; if(t.checked&&F.BATH.includes(k)) (D.it.furdoanyag=D.it.furdoanyag||{}).on=false;   // tételenként vagy egy összegben
        if(!t.checked&&openW===k) openW=null; } else if(f==='m') u.m=clean(v,40); else { const n=v.trim()?F.num(v,0,f==='q'?5000:f==='t'?1e9:1e8,null):undefined; if(n===null){ bad('Ezt számként írd be.'); return; } if(n===undefined) delete u[f]; else u[f]=n; } msg=''; save(); paint(); return; }
    if(t.dataset.e){ const x=D.egyeb[+t.dataset.i]; if(t.dataset.e==='n') x.n=clean(v,60); else x.p=F.num(v,0,1e9,0); save(); paint(); return; }
    if(t.dataset.f){ const r=room(t.dataset.r), f=t.dataset.f; if(f==='room'){ if(r.room===v) return; r.room=v; r.c=null; if(r.volt===v) r.volt=null; if(!KITCHEN.includes(v)) r.konyha=false; reset(r); }
      else if(f==='volt') r.volt=v&&v!==r.room?v:null; else if(f==='konyha') r.konyha=t.checked;
      else { const n=num(v,1,30,null); if(n==null){ msg='A méret 1 és 30 méter között lehet.'; paint(); return; } if(n===r[f]) return; r[f]=n; if(r.c) r.c={...r.c,pos:{},rot:{}}; reset(r); H.sample=false; }
      msg=''; save(); paint(); return; }
    if(t.dataset.h){ const k=t.dataset.h; if(k==='name'){ H.name=clean(v,60); save(); return; }
      if(k==='hei'){ const n=num(v,2,6,null); if(n==null){ msg='A belmagasság 2 és 6 méter között lehet.'; paint(); return; } H.hei=n; msg=''; } else if(k==='paint') H.paint=t.checked; else H[k]=v;
      // stílusváltáskor a szobák újra berendeződnek; az ajtó helye megmarad
      H.rooms.forEach(r=>{ if(k==='style'&&r.c){ const d=r.c.door; load({...r,c:{door:d}}); busy=true; try{ A.pick(H.tier||'kozep'); } finally{ busy=false; } CUR[r.id]=measure(); r.c=CUR[r.id].c; TIERS.forEach(([x])=>{ if(ALT[x]) delete ALT[x][r.id]; }); } else reset(r); });
      open=null; item=null; save(); if(step==='haz') paint(); else compute(); } }
  async function start(x){
    A=x; el=document.createElement('div'); el.id='haz'; el.innerHTML='<header class="hz-top"><span class="brand-word">DREAM<span class="brand-r">R</span></span><nav aria-label="Lépések"><ol id="hzSteps"></ol></nav></header><main><p id="hzMsg" class="hz-msg" role="status" aria-live="polite" hidden></p><div id="hzMain"></div></main>';
    document.body.prepend(el); document.body.classList.remove('dark');
    let bad=''; const m=/^#h=(.+)$/.exec(location.hash);
    if(m) try{ const d=await decode(m[1]); H=d.house; oldPrice=d.snap; shared=true; step='adatlap'; }catch(e){ console.warn('DREAMR megosztott ház:',e); bad='Ez a link hibás vagy hiányos. Kérd el újra attól, aki küldte.'; }
    if(!H){ let s=null; try{ s=JSON.parse(localStorage.getItem(KEY)||'null'); }catch(e){} H=tidy(s); const get=k=>{ try{ return JSON.parse(localStorage.getItem(k)||'null'); }catch(e){ return null; } };
      TOBBI=(Array.isArray(get(KEY_TOBBI))?get(KEY_TOBBI):[]).slice(0,MAX_HAZ-1).map(tidy).filter(h=>h.rooms.length); LISTA=F.prices(get(KEY_AR));
      const kezdo=Array.isArray(root.DRKezdo)?root.DRKezdo:[]; if(kezdo.length&&!get(KEY+'-kezdo')){ const k=kezdo.map(tidy); if(H.rooms.length) TOBBI=k.concat(TOBBI).slice(0,MAX_HAZ-1); else [H,...TOBBI]=k.concat(TOBBI); try{ localStorage.setItem(KEY+'-kezdo','1'); }catch(e){} save(); } }   // előre betett lakások (csak privát próbában)
    el.addEventListener('pointerdown',()=>{ down=true; },true);
    ['pointerup','pointercancel'].forEach(k=>root.addEventListener(k,()=>setTimeout(()=>{ down=false; flush(); },0),true));
    el.addEventListener('click',()=>{ down=false; },true);
    el.addEventListener('click',e=>{ const b=e.target.closest('[data-do]'); if(b&&!b.disabled) act[b.dataset.do](b); });
    el.addEventListener('change',e=>{ hold=true; try{ change(e); } finally{ hold=false; } setTimeout(flush,0); });
    el.addEventListener('input',e=>{ if(e.target.id==='tW'&&!trace.scale){ const w=num(e.target.value,1,30,null), d=trace.draft; $('#tH').value=w?dec(Math.round(w*d.h/d.w*100)/100):''; } });
    root.addEventListener('hashchange',()=>{ if(/^#h=/.test(location.hash)){ location.reload(); return; } const s=location.hash.slice(1); if(!shared&&s!==step&&STEPS.some(y=>y[0]===s)) go(s,true); });
    if(!shared) go(STEPS.some(y=>y[0]===location.hash.slice(1))?location.hash.slice(1):'haz',true); else compute();
    if(bad){ msg=bad; paint(); }
  }
  api.start=start; api.render=render;
})(typeof self!=='undefined'?self:this);
