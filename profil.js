// DREAMR — személyre szabott indulás: pár kérdés (ki lakik ott, milyen hangulat, mi a fontos),
// amiből a stílus, a színkombináció (elit.js) és a festék (festek.js / data/festekek.json) előre kiválasztódik.
// Tiszta függvények: böngészőben window.DRProfil, Node-ban require('./profil.js'). Személyes adatot nem kér és nem tárol.
(function(root,factory){ const api=factory(); if(typeof module==='object'&&module.exports) module.exports=api; else root.DRProfil=api; })(typeof self!=='undefined'?self:this,function(){
  const Q=[
    {id:'who',q:{hu:'Ki fog ott lakni?',en:'Who will live there?'},opts:[
      {id:'egyedul',l:{hu:'Egyedül',en:'Just me'},i:'🧍'},
      {id:'par',l:{hu:'Pár',en:'A couple'},i:'👫'},
      {id:'csalad',l:{hu:'Család gyerekkel',en:'Family with kids'},i:'👨‍👩‍👧'},
      {id:'eladas',l:{hu:'Eladásra / kiadásra készül',en:'For sale / rent'},i:'🔑'}]},
    {id:'pet',q:{hu:'Lesz háziállat?',en:'Any pets?'},opts:[
      {id:'nem',l:{hu:'Nincs',en:'No'},i:'—'},
      {id:'igen',l:{hu:'Igen',en:'Yes'},i:'🐾'}]},
    {id:'mood',q:{hu:'Milyen hangulatot szeretnél?',en:'What mood do you want?'},opts:[
      {id:'dubaj',l:{hu:'Meleg, homokos luxus',en:'Warm sandy luxury'},i:'🏜️'},
      {id:'beverly',l:{hu:'Hollywoodi greige elegancia',en:'Hollywood greige elegance'},i:'🌴'},
      {id:'ejfel',l:{hu:'Sötét, drámai elegancia',en:'Dark, dramatic elegance'},i:'🌙'},
      {id:'galeria',l:{hu:'Világos, nyugodt galéria',en:'Bright, calm gallery'},i:'🤍'},
      {id:'riviera',l:{hu:'Napfényes, mediterrán',en:'Sunny Mediterranean'},i:'⛵'},
      {id:'terra',l:{hu:'Földszínek, természetes',en:'Earthy and natural'},i:'🌿'}]},
    {id:'prio',q:{hu:'Mi a legfontosabb?',en:'What matters most?'},opts:[
      {id:'ar',l:{hu:'Kedvező ár',en:'A good price'},i:'💰'},
      {id:'tartos',l:{hu:'Tartósság, könnyű tisztítás',en:'Durability, easy cleaning'},i:'🧽'},
      {id:'premium',l:{hu:'Prémium megjelenés',en:'A premium look'},i:'✨'}]}];
  // hangulat → színkombináció és alapstílus (a paletták az elit.js-ben)
  const MOOD={dubaj:{palette:'dubaj',style:'luxus'},beverly:{palette:'beverly',style:'luxus'},ejfel:{palette:'ejfel',style:'modern'},
    galeria:{palette:'galeria',style:'minimalista'},riviera:{palette:'riviera',style:'skandinav'},terra:{palette:'terra',style:'japandi'}};
  const R={ // indoklások (a felület ezeket mutatja: miért ezt választottuk)
    mood:{hu:'a választott hangulathoz illő színkombináció',en:'a colour scheme matching your mood'},
    cheapStyle:{hu:'kedvező ár → a luxus helyett modern stílus (ugyanaz a színvilág, kisebb költség)',en:'good price → modern instead of luxury style (same colours, lower cost)'},
    sale:{hu:'eladás/kiadás → időtálló, semleges összkép, ami jól fotózható',en:'sale/rent → timeless, neutral look that photographs well'},
    stain:{hu:'gyerek vagy háziállat → foltálló, lemosható falfesték',en:'kids or pets → stain-resistant, washable wall paint'},
    cheapPaint:{hu:'kedvező ár → jó ár-érték arányú festék',en:'good price → value-for-money paint'},
    premPaint:{hu:'prémium → extra fedőképes, egyrétegű festék',en:'premium → extra-hiding one-coat paint'}};
  function suggest(a){
    a=a||{}; const m=MOOD[a.mood]||MOOD.galeria, why=[R.mood];
    let style=m.style, paint='platinum';
    if(a.prio==='ar'&&style==='luxus'){ style='modern'; why.push(R.cheapStyle); }
    if(a.who==='eladas'){ if(style==='luxus'&&a.prio!=='premium') style='modern'; why.push(R.sale); }
    if(a.who==='csalad'||a.pet==='igen'||a.prio==='tartos'){ paint='easycare'; why.push(R.stain); }
    else if(a.prio==='ar'){ paint='inntalerpremium'; why.push(R.cheapPaint); }
    else if(a.prio==='premium'){ why.push(R.premPaint); }
    return {style,palette:m.palette,paint,why};
  }
  const complete=a=>!!a&&Q.every(q=>q.opts.some(o=>o.id===a[q.id]));
  return {QUESTIONS:Q,suggest,complete};
});
