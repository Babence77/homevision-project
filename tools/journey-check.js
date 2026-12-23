// DREAMR — 9. szakasz, T02: teljes felhasználói utak böngészőben (fejlesztői próbaszkript, az oldal NEM tölti be).
// Használat: a megnyitott tervezőben (vendégként) a fejlesztői konzolban:
//   await import('/tools/journey-check.js').then(()=>DRJourney.run())   ← vagy <script src> beszúrással
// A szkript a felhasználó útját járja: gombokra kattint és mezőket tölt ki, majd összeveti
// az alaprajzot, a listát, a végösszeget, a bevásárlólistát, a PDF-et és a megosztott linket.
(function(){
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
  const num=s=>{ const d=String(s||'').replace(/[^\d]/g,''); return d?+d:null; };
  const click=el=>{ if(!el) throw new Error('nincs elem'); el.click(); };
  async function setInput(id,v){ const el=document.getElementById(id); el.value=v; el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); }
  async function apply(sc){
    click($(`#roomtabs [data-r="${sc.room}"]`)); await sleep(150);
    click($(`#styletabs [data-s="${sc.style}"]`)); await sleep(150);
    await setInput('len',sc.len); await setInput('wid',sc.wid); if(sc.hei) await setInput('hei',sc.hei);
    for(const b of $$('#storechips [data-s]')){ const want=sc.stores.includes(b.dataset.s), on=b.getAttribute('aria-pressed')==='true'; if(want!==on){ b.click(); await sleep(120); } }
    click($(`#fulfillSeg [data-mode="${sc.mode}"]`)); await sleep(120);
    const z=$('#zoneSel'); if(z){ z.value=sc.zone||''; z.dispatchEvent(new Event('change',{bubbles:true})); }
    if(sc.budget){ await setInput('budgetNum',sc.budget); }
    if(sc.autofit){ click($('#autofit')); }
    await sleep(500);
  }
  function screen(){
    const planIds=$$('#plan [data-drag]').map(g=>g.dataset.drag).sort(), planKinds=[...new Set(planIds.map(id=>id.split('~')[0]))].sort();
    const checked=$$('#list .item .chk').filter(c=>c.checked).map(c=>c.dataset.id).sort();
    return {planIds,planKinds,checked,grand:+$('#grand').dataset.v,hasUnknownMark:/\+/.test($('#grandNote')?.textContent||'')};
  }
  async function shopping(){
    click($('#shopBtn')); await sleep(250);
    const ov=$('#slOverlay');
    const items=[...ov.querySelectorAll('.slitem:not(.sl-ship)')].map(r=>({name:r.querySelector('b')?.textContent.trim(),price:num(r.querySelector('.ip')?.textContent),unknown:/nincs|no price|ár nélkül/i.test(r.querySelector('.ip')?.textContent||''),link:r.querySelector('a')?.href||null,acc:/·/.test(r.querySelector('small')?.textContent||'')&&!/Változat|Variant/.test((r.querySelector('small')?.textContent||'').split('·')[0])}));
    const subs=[...ov.querySelectorAll('.slstore .sst .sub')].map(s=>num(s.textContent));
    const ship=[...ov.querySelectorAll('.sl-ship .ip')].map(s=>s.textContent.trim());
    const grand=num(ov.querySelector('.slgrand span:last-child')?.textContent);
    click($('#slX')); await sleep(150);
    return {items,subs,ship,grand};
  }
  async function pdf(){
    const orig=window.print; window.print=()=>{}; try{ click($('#exportBtn')); await sleep(250); } finally{ window.print=orig; }
    const pa=$('#printArea');
    const rows=[...pa.querySelectorAll('tbody tr')].map(tr=>{ const td=tr.querySelectorAll('td'); return {cat:td[0]?.textContent.trim(),bold:!!td[1]?.querySelector('b'),name:(td[1]?.querySelector('b')||td[1])?.textContent.trim(),price:num(td[4]?.textContent),link:td[1]?.querySelector('a')?.href||null}; });
    const total=num(pa.querySelector('.pa-tot .g')?.textContent);
    const planSvg=pa.querySelectorAll('.pa-plan [data-drag]').length;
    const link=pa.querySelector('.pa-link a')?.href||null;
    return {rows,total,planSvg,link};
  }
  async function shareLink(){
    click($('#shareBtn')); await sleep(300);
    const inp=$$('input').find(i=>/#c=/.test(i.value||''));
    const link=inp?inp.value:null;
    const close=$$('.sloverlay button, .authov button').find(b=>/✕|Bezár|Close/.test(b.textContent)&&b.offsetParent); if(close) close.click(); else document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    await sleep(150);
    return link;
  }
  async function openInFrame(link){
    const f=document.createElement('iframe'); f.style.cssText='position:fixed;left:-3000px;top:0;width:1280px;height:900px;'; f.src=link; document.body.appendChild(f);
    const t0=Date.now(); let d=null;
    while(Date.now()-t0<25000){ await sleep(300); try{ d=f.contentDocument; const g=d&&d.getElementById('grand'); if(g&&g.dataset.v&&d.querySelector('#plan [data-drag]')) break; const gb=d&&d.getElementById('guestBtn'); if(gb&&gb.offsetParent) gb.click(); }catch(e){} }
    await sleep(800);
    const out={grand:d?+d.getElementById('grand')?.dataset.v:null,planIds:d?[...d.querySelectorAll('#plan [data-drag]')].map(g=>g.dataset.drag).sort():[],
      checked:d?[...d.querySelectorAll('#list .item .chk')].filter(c=>c.checked).map(c=>c.dataset.id).sort():[],room:d?.querySelector('#roomtabs [aria-pressed="true"]')?.dataset.r,style:d?.querySelector('#styletabs [aria-pressed="true"]')?.dataset.s};
    f.remove(); return out;
  }
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  async function one(sc){
    await apply(sc);
    const s=screen(), sh=await shopping(), p=await pdf(), link=await shareLink(), back=link?await openInFrame(link):null;
    const prodRows=p.rows.filter(r=>r.bold), accRows=p.rows.filter(r=>!r.bold&&r.link), listProd=sh.items.filter(i=>prodRows.some(r=>r.name===i.name)), listAcc=sh.items.filter(i=>!prodRows.some(r=>r.name===i.name));
    const checks=[];
    const ok=(name,cond,detail)=>checks.push({name,ok:!!cond,detail:cond?undefined:detail});
    ok('az alaprajz csak bekapcsolt tételt mutat',s.planKinds.every(id=>s.checked.includes(id)),{plan:s.planKinds,checked:s.checked});
    ok('a PDF végösszege = a képernyő végösszege',p.total===s.grand,{pdf:p.total,screen:s.grand});
    ok('a bevásárlólista végösszege = a képernyő végösszege',sh.grand===s.grand,{list:sh.grand,screen:s.grand});
    ok('a PDF és a bevásárlólista ugyanazokat a termékeket és kiegészítőket sorolja',listProd.length===prodRows.length&&listAcc.length===accRows.length&&accRows.every(r=>listAcc.some(i=>r.name.includes(i.name))),{pdf:prodRows.map(r=>r.name),pdfAcc:accRows.map(r=>r.name),list:sh.items.map(i=>i.name)});
    ok('tételenként ugyanaz az ár a PDF-ben és a listán',prodRows.every(r=>{ const i=listProd.find(x=>x.name===r.name); return i&&(i.unknown?r.price==null:i.price===r.price); }),prodRows.map(r=>[r.name,r.price,(listProd.find(x=>x.name===r.name)||{}).price]));
    ok('minden termékhez van https bolti link (PDF és lista)',prodRows.every(r=>/^https:/.test(r.link))&&sh.items.every(i=>/^https:/.test(i.link||'')),null);
    ok('a PDF-ben ott az alaprajz, ugyanannyi bútorral',p.planSvg===s.planIds.length,{pdf:p.planSvg,screen:s.planIds.length});
    ok('a PDF tartalmazza a terv linkjét',!!p.link&&/#c=/.test(p.link),null);
    ok('a megosztott link ugyanazt a tervet nyitja meg (szoba, stílus, tételek, alaprajz, végösszeg)',back&&back.room===sc.room&&back.style===sc.style&&same(back.checked,s.checked)&&same(back.planIds,s.planIds)&&back.grand===s.grand,{back,screen:s});
    ok('a tervben csak engedélyezett bolt terméke van',sh.items.every(i=>sc.stores.some(st=>(i.link||'').includes({ikea:'ikea.com',jysk:'jysk.hu',momax:'moemax.hu',mobelix:'moebelix.hu',juro:'jurobutor.hu',rutin:'rutinbutor.hu',butornekem:'butorboltmiskolc.hu'}[st]))),sh.items.map(i=>i.link));
    return {scenario:sc,screen:{grand:s.grand,items:s.checked.length,plan:s.planIds.length},checks,passed:checks.every(c=>c.ok)};
  }
  const ALL=['ikea','jysk','momax','mobelix'];
  const MATRIX=[
    {id:'J01',room:'nappali',style:'modern',len:4,wid:5,stores:ALL,mode:'delivery',zone:''},
    {id:'J02',room:'haloszoba',style:'skandinav',len:3.5,wid:3,stores:ALL,mode:'delivery',zone:'A'},
    {id:'J03',room:'etkezo',style:'japandi',len:4,wid:3.5,stores:['jysk'],mode:'delivery',zone:'B'},
    {id:'J04',room:'konyha',style:'ipari',len:3,wid:2.6,stores:['ikea'],mode:'pickup',zone:''},
    {id:'J05',room:'dolgozo',style:'minimalista',len:3,wid:2.8,stores:['ikea','jysk'],mode:'pickup',zone:''},
    {id:'J06',room:'gyerek',style:'luxus',len:3.2,wid:3,stores:ALL,mode:'delivery',zone:'A'},
    {id:'J07',room:'nappali',style:'luxus',len:2.2,wid:2.4,stores:ALL,mode:'delivery',zone:'A'},          // kis szoba: nem minden fér el
    {id:'J08',room:'nappali',style:'skandinav',len:6,wid:7,stores:['momax','mobelix'],mode:'delivery',zone:''}, // robotszűrős boltok: bizonytalan árak
    {id:'J09',room:'haloszoba',style:'modern',len:4,wid:4,stores:ALL,mode:'delivery',zone:'B',budget:250000,autofit:true}, // keretre igazítás
    {id:'J10',room:'etkezo',style:'skandinav',len:5,wid:4,stores:ALL,mode:'delivery',zone:'A'}             // JYSK-szék 4-es többszörös
  ];
  async function run(list=MATRIX){
    const out=[]; for(const sc of list){ try{ out.push(await one(sc)); }catch(e){ out.push({scenario:sc,error:String(e&&e.message||e),passed:false}); } }
    window.__journey=out; return out.map(r=>({id:r.scenario.id,passed:r.passed,grand:r.screen&&r.screen.grand,items:r.screen&&r.screen.items,failed:(r.checks||[]).filter(c=>!c.ok).map(c=>c.name+' '+JSON.stringify(c.detail).slice(0,300)),error:r.error}));
  }
  window.DRJourney={run,one,MATRIX};
})();
