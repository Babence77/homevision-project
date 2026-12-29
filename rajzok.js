// DREAMR — saját rajz minden termékkategóriához. A termékfotó alatt ez áll: ha nincs fotó, nem tölt be, vagy a
// fotók ki vannak kapcsolva (site.json: "disabled": ["fotok"]), a kártya akkor sem marad üres. A szín a termék nevéből jön.
(function(root,factory){ const api=factory(); if(typeof module==='object'&&module.exports) module.exports=api; else root.DRRajz=api; })(typeof self!=='undefined'?self:this,function(){
  const mix=(hex,to,k)=>{ const m=/^#([0-9a-f]{6})$/i.exec(hex||''); if(!m) return '#9A9993'; const n=parseInt(m[1],16); return '#'+[n>>16,(n>>8)&255,n&255].map(v=>Math.round(v+(to-v)*k).toString(16).padStart(2,'0')).join(''); };
  const W='#B98B5E', K='#24395E';
  const r=(x,y,w,h,f,q,e)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q||0}" fill="${f}"${e||''}/>`;
  const o=(x,y,a,b,f,e)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}"${e||''}/>`;
  const p=(d,f,s,w)=>`<path d="${d}" fill="${f||'none'}"${s?` stroke="${s}" stroke-width="${w||3}" stroke-linecap="round" stroke-linejoin="round"`:''}/>`;
  const legs=(xs,y,h,f)=>xs.map(x=>r(x,y,4,h,f||K,1)).join('');
  // c: a termék színe, d: sötétebb, l: világosabb
  const box=(x,y,w,h,cols,rows,c,d,l)=>{ let s=r(x,y,w,h,c,3); const cw=(w-4*(cols+1))/cols, rh=(h-4*(rows+1))/rows; for(let i=0;i<cols;i++) for(let j=0;j<rows;j++){ const a=x+4+i*(cw+4), b=y+4+j*(rh+4); s+=r(a,b,cw,rh,l,2)+(rows>1&&rh<cw?r(a+cw/2-5,b+3,10,2,d,1):r(cols>1&&i<cols/2?a+cw-4:a+3,b+rh/2-5,2,10,d,1)); } return s; };
  const open=(x,y,w,h,n,c,d,l)=>{ let s=r(x,y,w,h,c,2)+r(x+4,y+4,w-8,h-8,l); const g=(h-4)/n; for(let i=1;i<n;i++) s+=r(x+4,y+i*g,w-8,4,c); return s; };
  const D={
    sofa:(c,d,l)=>r(14,30,92,34,c,9)+r(20,38,26,24,l,5)+r(47,38,26,24,l,5)+r(74,38,26,24,l,5)+r(16,58,88,16,c,6)+r(8,44,14,32,d,7)+r(98,44,14,32,d,7)+legs([18,98],75,8),
    chair:(c,d,l)=>r(36,22,48,44,c,12)+r(42,30,36,30,l,8)+r(34,56,52,16,c,6)+r(28,44,12,30,d,6)+r(80,44,12,30,d,6)+legs([36,80],73,10,W),
    coffee:(c,d)=>o(60,46,44,9,c)+o(60,44,44,8,mix(c,255,.18))+p('M30 50L24 78M90 50L96 78M60 54V80','',d,4),
    tv:(c,d,l)=>r(34,16,52,32,K,3)+r(37,19,46,26,'#BFE0F7',2)+r(56,48,8,4,K)+box(12,54,96,22,3,1,c,d,l)+legs([18,98],76,7),
    rug:(c,d,l)=>p('M26 34H94L112 72H8Z',c)+p('M31 39H89L102 67H18Z','none',l,2.5)+p('M44 46H76L82 60H38Z',l),
    runner:(c,d,l)=>p('M44 16H76L90 84H30Z',c)+p('M48 22H72L84 78H36Z','none',l,2.5),
    bathmat:(c,d,l)=>p('M30 40H90L106 68H14Z',c)+p('M35 45H85L95 63H25Z','none',l,3),
    lamp:(c,d,l)=>o(60,84,16,4,d)+r(58.5,36,3,48,d)+p('M46 12H74L82 38H38Z',l)+p('M46 12H74L82 38H38Z','none',c,2)+o(60,42,18,4,'#F6E3AC',' opacity=".7"'),
    bulb:c=>o(60,42,20,20,'#F6E3AC')+p('M52 40L60 48L68 40','','#E8B93E',2.5)+r(52,61,16,14,'#9FB0C8',3)+p('M52 66H68M52 71H68','',K,1.5),
    bed:(c,d,l)=>r(16,20,88,36,c,8)+r(24,40,32,16,'#fff',5)+r(64,40,32,16,'#fff',5)+r(12,50,96,24,l,6)+r(12,62,96,14,d,4)+legs([18,98],76,7),
    kbed:(c,d,l)=>r(24,30,72,26,c,7)+r(32,42,26,14,'#fff',5)+r(20,52,80,18,l,5)+r(20,62,80,10,d,4)+o(82,49,7,7,'#E8B93E')+legs([24,92],72,9,W),
    mattress:(c,d,l)=>r(12,36,96,32,'#F3F1EA',8)+p('M14 48H106M14 57H106','',d,1.6)+[26,43,60,77,94].map(x=>o(x,41,1.8,1.8,d)).join(''),
    bedbase:(c,d,l)=>r(12,44,96,22,c,4)+[20,33,46,59,72,85].map(x=>r(x,48,9,14,l,2)).join('')+legs([16,100],66,10,W),
    bedding:(c,d,l)=>r(18,48,84,28,c,8)+r(24,36,72,20,l,8)+r(32,24,56,18,'#fff',7)+p('M18 62H102','',d,1.6),
    wardrobe:(c,d,l)=>box(30,8,60,76,2,1,c,d,l)+legs([33,83],84,4), wardsys:(c,d,l)=>open(12,10,34,74,4,c,d,l)+box(46,10,62,74,2,1,c,d,l),
    shoecab:(c,d,l)=>box(32,20,56,62,1,3,c,d,l)+legs([36,80],82,5), nightstand:(c,d,l)=>box(38,34,44,40,1,2,c,d,l)+legs([41,75],74,10),
    sideboard:(c,d,l)=>box(12,38,96,36,3,1,c,d,l)+legs([18,98],74,9), kcabinet:(c,d,l)=>r(16,26,88,6,d,2)+box(18,32,84,46,3,1,c,d,l), bathcab:(c,d,l)=>box(40,10,40,74,1,2,c,d,l),
    island:(c,d,l)=>r(10,28,100,7,W,2)+box(18,35,84,44,3,1,c,d,l), fridge:(c,d,l)=>r(38,8,44,76,c,5)+r(38,34,44,2,d)+r(74,16,3,13,d,1)+r(74,42,3,20,d,1),
    dtable:(c,d)=>r(10,34,100,8,c,3)+p('M22 42L16 82M98 42L104 82','',d,5), desk:(c,d,l)=>r(10,36,100,7,c,2)+box(74,43,30,26,1,2,c,d,l)+legs([16],43,40,d)+legs([98],69,14,d)+r(28,16,34,20,K,2)+r(31,19,28,14,'#BFE0F7',1),
    dchair:(c,d,l)=>r(42,10,36,36,c,8)+r(48,16,24,24,l,5)+r(38,48,44,9,c,4)+p('M42 57L38 86M78 57L82 86','',W,4),
    ochair:(c,d,l)=>r(40,8,40,40,c,9)+r(46,14,28,28,l,6)+r(36,50,48,10,c,5)+r(58,60,4,14,K)+p('M60 74L38 82M60 74L82 82M60 74V84','',K,3.5)+[38,60,82].map(x=>o(x,85,3,3,K)).join(''),
    barstool:(c,d)=>r(42,20,36,10,c,5)+p('M48 30L40 86M72 30L80 86M44 62H76','',d,4), bench:(c,d,l)=>r(14,44,92,11,c,4)+legs([22,94],55,24,W)+r(24,68,72,4,W,1),
    shelf:(c,d,l)=>open(36,8,48,78,5,c,d,l)+r(44,14,4,9,'#4F7D4C')+r(49,12,4,11,'#E8B93E')+r(66,31,10,8,'#D9825B',2)+r(46,46,5,9,K), shelving:(c,d,l)=>open(28,10,64,74,4,c,d,l)+r(36,20,18,10,W,2)+r(60,38,22,10,d,2),
    curtain:(c,d,l)=>r(12,10,96,4,K,2)+p('M18 14H48C46 40 40 62 26 84H18Z',c)+p('M102 14H72C74 40 80 62 94 84H102Z',c)+p('M28 16C28 42 25 64 21 82M38 16C36 40 32 58 26 74M92 16C92 42 95 64 99 82M82 16C84 40 88 58 94 74','',d,1.5),
    cushion:(c,d,l)=>p('M34 26Q60 32 86 26Q80 50 86 76Q60 70 34 76Q40 50 34 26Z',c)+p('M44 36L76 66M76 36L44 66','',l,2), cushionInsert:()=>p('M34 26Q60 32 86 26Q80 50 86 76Q60 70 34 76Q40 50 34 26Z','#F3F1EA','#C9D3DE',2),
    vase:(c,d)=>p('M50 44C38 54 40 80 50 84H70C80 80 82 54 70 44Z',c)+p('M60 44C58 28 52 20 44 14M60 44C62 26 70 20 78 12M60 44V10','','#4F7D4C',2.5)+o(44,14,6,4,'#8DB88A')+o(78,12,6,4,'#8DB88A')+o(60,10,4,6,'#4F7D4C'),
    faucet:()=>p('M46 82V38Q46 22 62 22Q78 22 78 38V44','','#9FB0C8',9)+r(36,78,22,6,'#7E8FA8',2)+r(26,46,18,6,'#7E8FA8',3)+o(78,58,3,5,'#7FB3E0'),
    vanity:(c,d,l)=>r(14,36,92,8,'#fff',3,' stroke="#C9D3DE"')+o(60,37,24,3,'#DCE7EF')+r(57,24,5,12,'#9FB0C8',2)+box(18,44,84,36,2,1,c,d,l), 
    bathmirror:()=>r(34,12,52,66,'#DCEBF7',10,' stroke="#9FB0C8" stroke-width="4"')+p('M46 40L64 22M50 54L74 30','','#fff',4), mirror:c=>o(60,46,26,38,'#DCEBF7',` stroke="${c}" stroke-width="5"`)+p('M48 44L64 26M52 60L74 36','','#fff',4),
    hamper:(c,d,l)=>p('M36 28H84L78 84H42Z',c)+r(33,22,54,8,d,3)+p('M40 44H80M41 58H79M43 71H77','',l,3), coatrack:(c,d)=>r(58,10,4,72,c)+p('M60 82L42 88M60 82L78 88M60 18L42 10M60 18L78 10M60 30L46 24M60 30L74 24','',c,4)+p('M44 26Q34 40 40 60H56V30Z',d),
    storebox:(c,d,l)=>r(26,40,68,40,c,4)+r(22,32,76,11,d,3)+r(48,54,24,10,l,3)
  };
  const svg=(cat,color)=>{ const c=/^#[0-9a-f]{6}$/i.test(color||'')?color:'#9A9993', f=D[cat]||D.storebox; return `<svg class="rj" viewBox="0 0 120 96" aria-hidden="true">${f(c,mix(c,20,.28),mix(c,255,.32))}</svg>`; };
  return {svg,CATEGORIES:Object.keys(D)};
});
