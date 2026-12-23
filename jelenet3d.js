// DREAMR 3D-jelenet a terv szerint: a szoba és a bútorok CSS 3D-dobozokból (padló, két távoli fal ablakkal,
// bútoronként több doboz: ülés, háttámla, karfa, láb, lap…). A méretek a valódi elrendezésből jönnek (layout.js).
(function(root){
  'use strict';
  const dark=(hex,t)=>{ const m=/^#([0-9a-f]{6})$/i.exec(hex||''); if(!m) return hex; const n=parseInt(m[1],16);
    return '#'+[n>>16,(n>>8)&255,n&255].map(v=>Math.round(v*(1-t)).toString(16).padStart(2,'0')).join(''); };
  const light=(hex,t)=>{ const m=/^#([0-9a-f]{6})$/i.exec(hex||''); if(!m) return hex; const n=parseInt(m[1],16);
    return '#'+[n>>16,(n>>8)&255,n&255].map(v=>Math.round(v+(255-v)*t).toString(16).padStart(2,'0')).join(''); };

  // Egy bútor dobozai helyi koordinátákban (x a szélesség, y a mélység; a háttámla a "hátsó" oldalon, y=0).
  // [x, y, w, d, h, z, szín-eltolás]  — szín-eltolás: 0 alapszín, >0 sötétebb, <0 világosabb
  function parts(kind,w,d,H){
    const k=kind||'', P=[];
    const legs=(top,lh,s)=>{ s=s||Math.max(3,Math.min(5,w/20)); [[0,0],[w-s,0],[0,d-s],[w-s,d-s]].forEach(([x,y])=>P.push([x+2,y+2,s,s,lh,0,.35])); };
    if(k==='rug'){ P.push([0,0,w,d,1.5,0,0]); return P; }
    if(k==='sofa'||k==='chair'||k==='ochair'){ const bd=Math.max(14,d*.2), aw=Math.max(10,Math.min(18,w*.09)), sh=Math.round(H*.52);
      P.push([aw,bd,w-2*aw,d-bd,sh,0,0]); P.push([0,0,w,bd,H,0,.12]); P.push([0,bd,aw,d-bd,Math.round(H*.75),0,.12]); P.push([w-aw,bd,aw,d-bd,Math.round(H*.75),0,.12]);
      if(w>120){ P.push([aw+12,bd+6,Math.min(30,w*.14),12,26,sh,-.35]); P.push([w-aw-12-Math.min(30,w*.14),bd+6,Math.min(30,w*.14),12,26,sh,-.35]); }
      return P; }
    if(k==='bed'||k==='kbed'){ const hb=Math.max(6,d*.05), fh=Math.round(Math.max(H,40)*.55);
      P.push([0,0,w,hb,Math.max(95,H+50),0,.2]); P.push([0,hb,w,d-hb,fh,0,.1]); P.push([3,hb+2,w-6,d-hb-6,Math.max(14,H-fh),fh,-.75]);
      const pw=w>120?(w-30)/2:w-20; P.push([10,hb+8,pw,Math.min(40,d*.18),10,H,-.9]); if(w>120) P.push([20+pw,hb+8,pw,Math.min(40,d*.18),10,H,-.9]);
      P.push([3,d*.55,w-6,d*.45-4,4,H,-.2]); return P; }
    if(k==='coffee'||k==='dtable'||k==='desk'||k==='kdesk'||k==='island'){ const th=k==='island'?H:5; if(k==='island'){ P.push([0,0,w,d,H-4,0,.08]); P.push([-2,-2,w+4,d+4,4,H-4,-.2]); return P; }
      P.push([0,0,w,d,th,H-th,0]); legs(H-th,H-th); return P; }
    if(k==='dchair'||k==='barstool'){ const sh=k==='barstool'?H-4:Math.round(H*.5); P.push([0,0,w,d,4,sh-4,0]); legs(sh-4,sh-4,3); if(k==='dchair') P.push([0,0,w,4,H-sh,sh,.1]); return P; }
    if(k==='lamp'){ const s=Math.min(w,d); P.push([w/2-s*.35,d/2-s*.35,s*.7,s*.7,3,0,.5]); P.push([w/2-1.5,d/2-1.5,3,3,H-28,3,.5]); P.push([0,0,w,d,26,H-26,-.4]); return P; }
    if(k==='tv'){ P.push([0,0,w,d,H-6,6,0]); P.push([4,4,6,d-8,6,0,.4]); P.push([w-10,4,6,d-8,6,0,.4]); return P; }
    if(k==='plant'){ const s=Math.min(w,d); P.push([w/2-s*.4,d/2-s*.4,s*.8,s*.8,H*.32,0,'#D9825B']); P.push([0,0,w,d,H*.3,H*.32,'#4F7D4C']); P.push([w*.1,d*.1,w*.8,d*.8,H*.25,H*.6,'#7DB37A']); return P; }
    // szekrények, polcok, komódok: test + lábazat + felső lap
    const plinth=Math.min(8,H*.06); P.push([2,2,w-4,d-4,plinth,0,.35]); P.push([0,0,w,d,H-plinth-2,plinth,0]); P.push([-1,-1,w+2,d+2,2,H-2,-.15]);
    return P;
  }

  // A falhoz legközelebbi oldal lesz a bútor "háta": a helyi dobozokat ehhez forgatjuk.
  function orient(b,room){
    const x=b.box.x, y=b.box.y, w=b.w, d=b.d;
    const ds={top:y,bottom:room.D-(y+d),left:x,right:room.W-(x+w)};
    let side='top', best=Infinity; Object.entries(ds).forEach(([k,v])=>{ if(v<best){ best=v; side=k; } });
    if(best>60) side=w>=d?'top':'left';
    return side;
  }
  function placeParts(kind,b,room,h){
    const side=orient(b,room), x0=b.box.x, y0=b.box.y;
    // a helyi téglalap szélessége mindig a fal menti méret
    const along=side==='top'||side==='bottom'?b.w:b.d, depth=side==='top'||side==='bottom'?b.d:b.w;
    return parts(kind,along,depth,h).map(([x,y,w,d,hh,z,c])=>{
      let X,Y,W,D;
      if(side==='top'){ X=x; Y=y; W=w; D=d; }
      else if(side==='bottom'){ X=along-x-w; Y=depth-y-d; W=w; D=d; }
      else if(side==='left'){ X=y; Y=along-x-w; W=d; D=w; }
      else { X=depth-y-d; Y=x; W=d; D=w; }
      return [x0+X,y0+Y,W,D,hh,z,c];
    });
  }

  function render(host,o){
    const room=o.room, W=room.W, D=room.D, Hc=room.H;
    const box=host.getBoundingClientRect(), avail=Math.max(260,Math.min(box.width||700,900));
    const S=Math.min(avail*0.62/W, 330/D, 1.25);
    const px=v=>(v*S).toFixed(1);
    const rot=o.rot, tilt=o.tilt, a=rot*Math.PI/180, far=(nx,ny)=>nx*Math.sin(a)+ny*Math.cos(a)< -0.02;
    let f='';
    const face=(w,h,bg,t,extra,id)=>{ f+='<div class="j3-face"'+(id?' data-j3="'+id+'"':'')+' style="width:'+w+'px;height:'+h+'px;background:'+bg+';transform:'+t+(extra?';'+extra:'')+'"></div>'; };
    // padló
    face(px(W),px(D),'repeating-linear-gradient(90deg,#E9DCC6 0 34px,#E2D3BA 34px 35px)','translate3d(0px,0px,0px)');
    const wallCol=o.wallHex||'#F4F1EA', Hp=px(Hc);
    const win=Math.min(180,W*.36);
    if(far(0,-1)){ face(px(W),Hp,wallCol,'translate3d(0px,0px,0px) rotateX(90deg)');
      face(px(win),px(Math.min(140,Hc*.5)),o.sky||'#BFE0F7','translate3d('+px((W-win)/2)+'px,0.6px,'+px(Hc*.3)+'px) rotateX(90deg)','outline:'+Math.max(3,6*S).toFixed(1)+'px solid #FFFFFF');
      face(px(win),px(Math.min(40,Hc*.15)),'#7DB37A','translate3d('+px((W-win)/2)+'px,0.8px,'+px(Hc*.3)+'px) rotateX(90deg)','border-radius:60% 60% 0 0'); }
    if(far(0,1)) face(px(W),Hp,dark(wallCol,.04),'translate3d(0px,'+px(D)+'px,0px) rotateX(90deg)');
    if(far(-1,0)) face(Hp,px(D),dark(wallCol,.07),'translate3d(0px,0px,0px) rotateY(-90deg)');
    if(far(1,0)) face(Hp,px(D),dark(wallCol,.05),'translate3d('+px(W)+'px,0px,0px) rotateY(-90deg)');
    // ajtó a falon (ha az a fal látszik)
    const dr=o.door; if(dr){ const dh=Math.min(210,Hc-10), dcol='#E8E2D6';
      if(dr.wall==='top'&&far(0,-1)) face(px(dr.width),px(dh),dcol,'translate3d('+px(dr.offset)+'px,0.7px,0px) rotateX(90deg)','outline:2px solid #C9B99A');
      if(dr.wall==='bottom'&&far(0,1)) face(px(dr.width),px(dh),dcol,'translate3d('+px(dr.offset)+'px,'+(D*S-0.7).toFixed(1)+'px,0px) rotateX(90deg)','outline:2px solid #C9B99A');
      if(dr.wall==='left'&&far(-1,0)) face(px(dh),px(dr.width),dcol,'translate3d(0.7px,'+px(dr.offset)+'px,0px) rotateY(-90deg)','outline:2px solid #C9B99A');
      if(dr.wall==='right'&&far(1,0)) face(px(dh),px(dr.width),dcol,'translate3d('+(W*S-0.7).toFixed(1)+'px,'+px(dr.offset)+'px,0px) rotateY(-90deg)','outline:2px solid #C9B99A'); }
    // bútorok
    o.placed.forEach(b=>{ const col=b.color&&/^#[0-9a-f]{6}$/i.test(b.color)?b.color:'#C9B99A', on=b.instanceId===o.sel, id=b.instanceId;
      const ol=on?(parseInt(col.slice(1),16)>0xB0B0B0?'outline:2px solid #0A1A33':'outline:2px solid #E8B93E'):'';
      const h=Math.max(2,b.h||40), z0=b.wallMounted?110:0;
      placeParts(b.kind,b,room,h).forEach(([x,y,w,d,hh,z,c])=>{
        const cc=typeof c==='string'?c:c>0?dark(col,c):c<0?light(col,-c):col, X=x*S, Y=y*S, Wd=w*S, Dd=d*S, Hh=hh*S, Z=(z+z0)*S;
        face(Wd.toFixed(1),Dd.toFixed(1),cc,'translate3d('+X.toFixed(1)+'px,'+Y.toFixed(1)+'px,'+(Z+Hh).toFixed(1)+'px)',ol,id);
        if(hh<2) return;
        face(Wd.toFixed(1),Hh.toFixed(1),dark(cc,.14),'translate3d('+X.toFixed(1)+'px,'+(Y+Dd).toFixed(1)+'px,'+Z.toFixed(1)+'px) rotateX(90deg)','',id);
        face(Wd.toFixed(1),Hh.toFixed(1),dark(cc,.22),'translate3d('+X.toFixed(1)+'px,'+Y.toFixed(1)+'px,'+Z.toFixed(1)+'px) rotateX(90deg)','',id);
        face(Hh.toFixed(1),Dd.toFixed(1),dark(cc,.3),'translate3d('+X.toFixed(1)+'px,'+Y.toFixed(1)+'px,'+Z.toFixed(1)+'px) rotateY(-90deg)','',id);
        face(Hh.toFixed(1),Dd.toFixed(1),dark(cc,.08),'translate3d('+(X+Wd).toFixed(1)+'px,'+Y.toFixed(1)+'px,'+Z.toFixed(1)+'px) rotateY(-90deg)','',id); }); });
    // TV a falon / az állványon
    if(o.tv){ const tv=o.tv, tw=tv.w, th=Math.round(tw*0.58), z=tv.z;
      face(px(tw),px(th),'#202124','translate3d('+px(tv.x)+'px,'+px(tv.y)+'px,'+px(z)+'px) rotateX(90deg)','border:'+Math.max(1.5,3*S).toFixed(1)+'px solid #0A1A33'); }
    host.innerHTML='<div class="j3-stage"><div class="j3-shadow"></div><div class="j3-cam" style="transform:translateY('+(tilt>0?60:0)+'px) rotateX('+tilt+'deg)"><div class="j3-spin" style="transform:rotateZ('+(o.fromRot!=null?o.fromRot:rot)+'deg)"><div class="j3-breathe"><div class="j3-room" style="left:'+(-W*S/2).toFixed(1)+'px;top:'+(-D*S/2).toFixed(1)+'px;width:'+px(W)+'px;height:'+px(D)+'px">'+f+'</div></div></div></div></div>';
    if(o.fromRot!=null&&o.fromRot!==rot){ const sp=host.querySelector('.j3-spin'); sp.getBoundingClientRect(); requestAnimationFrame(()=>{ sp.style.transform='rotateZ('+rot+'deg)'; }); }
  }
  // A forgatásnál a kamera nem ugrik: a meglévő elemek transformja animálódik
  function update(host,o){ const cam=host.querySelector('.j3-cam'), spin=host.querySelector('.j3-spin');
    if(!cam||!spin){ render(host,o); return; }
    cam.style.transform='translateY('+(o.tilt>0?60:0)+'px) rotateX('+o.tilt+'deg)'; spin.style.transform='rotateZ('+o.rot+'deg)'; }
  root.DRJelenet={render,update,parts};
})(window);
