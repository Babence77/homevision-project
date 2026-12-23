// DREAMR — boltszintű értékesítési adatok: szállítás és festékbecslés (2. szakasz, B04)
// Minden adat a bolt saját oldaláról származik; forrás és ellenőrzési dátum mellette.
// A termékeket az URL-jük azonosítja (az app.js P_(...) soraiban szereplő link).
// Böngészőben: window.DRSales · Node-ban (tesztek): require('./sales-data.js')
(function(root,factory){ const api=factory(); if(typeof module==='object'&&module.exports) module.exports=api; else root.DRSales=api; })(typeof self!=='undefined'?self:this,function(){
  const CHECKED='2026-11-12';

  // A termékszintű értékesítési adatok (kiszerelés, rendelési szabály — B01/B02) és a szükséges kiegészítők (B03)
  // a 3. szakasz óta a data/catalog.json változatain vannak (sale, requires). Itt a boltszintű adatok maradnak.

  // ---- B04: szállítási és átvételi díjak boltonként ----
  // type: 'free' (ismert 0), 'table' (ismert díjtábla), 'from' (csak alsó határ ismert), 'unknown' (ismeretlen — sosem 0).
  const SHIPPING={
    ikea:{
      delivery:{type:'table',minOrder:2000,service:{hu:'teherszállítás az első zárható ajtóig, 10 munkanapon belül',en:'truck delivery to the first lockable door, within 10 working days'},
        // [felső határ (kizárólagos), díj] — „Rendelési érték < 100 000 Ft …”
        zones:{A:[[100000,8490],[200000,10490],[350000,13490],[500000,15490],[Infinity,20490]],
               B:[[100000,7490],[200000,9490],[350000,12490],[500000,14490],[Infinity,18490]]},
        source:'https://www.ikea.com/hu/hu/customer-service/services/delivery/',checked:CHECKED},
      pickup:{type:'from',min:15,note:{hu:'Kattints és Vedd át: 15 Ft-tól (IKEA Family, legalább 22 500 Ft-os rendelésnél); tagság és átvételi hely szerint több',en:'Click & Collect: from 15 Ft (IKEA Family, orders from 22 500 Ft); more depending on membership and pickup point'},
        source:'https://www.ikea.com/hu/hu/customer-service/services/click-collect/',checked:CHECKED}
    },
    jysk:{
      delivery:{type:'unknown',note:{hu:'A JYSK a házhozszállítás díját súly, térfogat és cím alapján a kosárban számolja',en:'JYSK calculates delivery by weight, volume and address at checkout'},source:'https://jysk.hu/aszf#5',checked:CHECKED},
      pickup:{type:'free',note:{hu:'Click & Collect áruházi átvétel: ingyenes',en:'Click & Collect in store: free'},source:'https://jysk.hu/aszf#5',checked:CHECKED}
    },
    momax:{delivery:{type:'unknown',note:{hu:'A bolt oldala nem ellenőrizhető automatikusan',en:'The store page cannot be checked automatically'}},pickup:{type:'unknown',note:{hu:'A bolt oldala nem ellenőrizhető automatikusan',en:'The store page cannot be checked automatically'}}},
    // Borsodi helyi boltok (forrás: a bolt saját oldala, 2026-12-23)
    juro:{delivery:{type:'unknown',note:{hu:'A Juro a szállítást a miskolci bemutatóteremben egyezteti',en:'Juro arranges delivery in its Miskolc showroom'},source:'https://jurobutor.hu/',checked:'2026-12-23'},pickup:{type:'unknown',note:{hu:'Átvétel a miskolci bemutatóteremben, a bolttal egyeztetve',en:'Pickup at the Miskolc showroom, by arrangement'},source:'https://jurobutor.hu/',checked:'2026-12-23'}},
    rutin:{delivery:{type:'unknown',note:{hu:'200 000 Ft felett ingyenes Borsodban, Hevesben és Szabolcsban (behordás nélkül); alatta a bolt díjtáblája szerint',en:'Free over 200 000 Ft in Borsod, Heves and Szabolcs (no carry-in); below that per the store fee table'},source:'https://rutinbutor.hu/szallitas/',checked:'2026-12-23'},pickup:{type:'unknown',note:{hu:'Átvétel a kazincbarcikai raktáráruházban, a bolttal egyeztetve',en:'Pickup at the Kazincbarcika warehouse store, by arrangement'},source:'https://rutinbutor.hu/szallitas/',checked:'2026-12-23'}},
    butornekem:{delivery:{type:'unknown',note:{hu:'A szállítást a miskolci bolttal kell egyeztetni',en:'Delivery is arranged with the Miskolc store'},source:'https://butorboltmiskolc.hu/',checked:'2026-12-23'},pickup:{type:'unknown',note:{hu:'Átvétel a miskolci üzletben (Üteg u. 1.), a bolttal egyeztetve',en:'Pickup at the Miskolc store (Üteg u. 1.), by arrangement'},source:'https://butorboltmiskolc.hu/',checked:'2026-12-23'}},
    mobelix:{delivery:{type:'unknown',note:{hu:'A bolt oldala nem ellenőrizhető automatikusan',en:'The store page cannot be checked automatically'}},pickup:{type:'unknown',note:{hu:'A bolt oldala nem ellenőrizhető automatikusan',en:'The store page cannot be checked automatically'}}}
  };

  // ---- B03: falfesték — külön becslés. Az ár NINCS ellenőrizve (a Héra/OBI oldalak az árat programból töltik). ----
  const PAINT={name:'Héra Prémium beltéri falfesték',canLiters:5,price:7490,coverage:9,coats:2,openingsM2:5,verified:false,source:null,checked:null};

  return {CHECKED,SHIPPING,PAINT};
});
