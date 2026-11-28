// DREAMR — akadálymentesség és hálózati állapot (6. szakasz, U04–U05). Önálló, DOM-szintű segéd:
// az app.js nélkül is működik (pl. ha a katalógus nem töltődik be).
//  • Modális ablakok (.sloverlay, .authov): megnyitáskor a fókusz bekerül, Tab nem lép ki belőle, Esc bezárja,
//    a háttér addig nem érhető el (inert), bezáráskor a fókusz visszatér oda, ahonnan megnyitották.
//  • Hálózat: offline állapotban jól látható sáv, ami azt is megmondja, mi működik tovább.
(function(){
  'use strict';
  const FOCUSABLE='a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])';
  const visible=el=>!!el&&el.style.display!=='none'&&!el.hidden&&el.childElementCount>0;
  const lang=()=>document.documentElement.lang==='en'?'en':'hu';
  const stack=[];   // nyitott ablakok sorrendben: {ov, opener}

  function focusables(ov){ return [...ov.querySelectorAll(FOCUSABLE)].filter(e=>e.offsetParent!==null||e===document.activeElement); }
  function closeBtn(ov){ return ov.querySelector('.slclose,.aclose,[id$="X"],[data-close]'); }
  function setBackground(off){ document.querySelectorAll('body > .nav, body > .wrap, body > #welcomePage, body > #netBanner').forEach(el=>{ el.inert=off; }); }

  function opened(ov){
    if(stack.some(x=>x.ov===ov)) return;
    const opener=document.activeElement&&document.activeElement!==document.body?document.activeElement:null;
    stack.push({ov,opener});
    const box=ov.firstElementChild;
    if(box){ box.setAttribute('role',box.getAttribute('role')||'dialog'); box.setAttribute('aria-modal','true');
      const h=box.querySelector('h2,h3'); if(h){ if(!h.id) h.id='dlg-'+Math.random().toString(36).slice(2,8); box.setAttribute('aria-labelledby',h.id); } }
    setBackground(true);
    // a fókusz a már fókuszált (pl. keresőmező) elemen marad, különben az első vezérlőre kerül
    requestAnimationFrame(()=>{ if(!ov.contains(document.activeElement)){ const f=focusables(ov); (f.find(e=>e.matches('input,select,textarea'))||f[0]||box)?.focus?.(); } });
  }
  function closed(ov){
    const i=stack.findIndex(x=>x.ov===ov); if(i<0) return;
    const [{opener}]=stack.splice(i,1);
    if(!stack.length) setBackground(false);
    if(opener&&opener.isConnected&&!opener.closest('[inert]')) opener.focus();
  }
  function watch(ov){
    new MutationObserver(()=>{ visible(ov)?opened(ov):closed(ov); }).observe(ov,{attributes:true,attributeFilter:['style','hidden'],childList:true});
  }
  document.addEventListener('keydown',e=>{
    const top=stack[stack.length-1]; if(!top||!visible(top.ov)) return;
    if(e.key==='Escape'){ const b=closeBtn(top.ov); if(b){ e.preventDefault(); b.click(); } return; }
    if(e.key!=='Tab') return;
    const f=focusables(top.ov); if(!f.length) return;
    const first=f[0], last=f[f.length-1];
    if(!top.ov.contains(document.activeElement)){ e.preventDefault(); first.focus(); }
    else if(e.shiftKey&&document.activeElement===first){ e.preventDefault(); last.focus(); }
    else if(!e.shiftKey&&document.activeElement===last){ e.preventDefault(); first.focus(); }
  },true);

  // ---- hálózat (U05) ----
  const NET={hu:'Nincs internetkapcsolat. A terved ezen az eszközön megmarad, és tovább szerkesztheted; az árak a legutóbbi betöltés szerintiek. A 3D-nézet, a megosztás és a bolti linkek újra elérhetők lesznek, ha visszajön a kapcsolat.',
    en:'You are offline. Your plan stays on this device and you can keep editing; prices are from the last load. The 3D view, sharing and store links will work again once you are back online.'};
  const BACK={hu:'Újra van internetkapcsolat.',en:'You are back online.'};
  function net(){
    const b=document.getElementById('netBanner'); if(!b) return;
    if(!navigator.onLine){ b.textContent=NET[lang()]; b.dataset.kind='offline'; b.hidden=false; document.body.classList.add('is-offline'); }
    else if(b.dataset.kind==='offline'){ b.textContent=BACK[lang()]; b.dataset.kind='online'; document.body.classList.remove('is-offline'); setTimeout(()=>{ if(b.dataset.kind==='online') b.hidden=true; },3500); }
  }
  window.addEventListener('offline',net); window.addEventListener('online',net);

  function start(){
    document.querySelectorAll('.sloverlay,.authov').forEach(watch);
    net();
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start); else start();
  window.DRA11y={opened,closed,focusables};
})();
