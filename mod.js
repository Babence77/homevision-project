// DREAMR — melyik felület induljon? A <head>-ben, várakozás nélkül fut, hogy a másik felület ne villanjon be.
//   „haz”    → a felújító ingatlanosok felülete (haz.js)
//   „teljes” → a hatoldalas tervező (app.js)
// Alapértelmezés: index.html <meta name="dreamr-mod">. Kipróbálás: ?mod=haz vagy ?mod=teljes. A megosztott adatlap (#h=…) mindig ház-felület.
(function(){
  'use strict';
  const meta=(document.querySelector('meta[name="dreamr-mod"]')||{}).content||'teljes', q=/[?&]mod=(haz|teljes)(?:&|$)/.exec(location.search);
  const haz=/^#h=/.test(location.hash)||(q?q[1]==='haz':meta==='haz'||meta==='proba');
  if(haz) document.documentElement.classList.add('haz');
})();
