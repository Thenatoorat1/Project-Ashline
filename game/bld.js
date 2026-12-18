'use strict';
// Proceduralne, zniszczone bryły kamienic / ratusza / kościołów dla mapy Rynku (placeholdery do czasu sprite'ów AI).
// Każdy moduł to kwadrat fp×fp kafli; sąsiednie moduły tego samego budynku łączą się w jedną elewację
// (okna co 1 kafel, te same kolory), więc budynek o dowolnym obrysie składa się z klocków.
const BLD_PAL=[ // ściana, dach, gzyms
 ['#b79b72','#5a4a42','#d7c39c'],['#a9a38a','#4d4a46','#cfc9ae'],['#b98e84','#58423c','#dcb9ad'],['#8f9a84','#4a4f48','#bcc7ae'],['#c0ae82','#5f4c3a','#e1d2a6'],
 ['#9c8d80','#463f3b','#c5b8aa']];
const BLD_PX_LEVEL=140; // piętro ≈ 3,2 m; Ranger (~1,8 m) ma ~100 px
const BS=BLD_PX_LEVEL/62;
function bldRng(seed){let s=(seed*2654435761)>>>0||1;return()=>((s=(s*1664525+1013904223)>>>0)/4294967296);}
function shade(hex,k){const n=parseInt(hex.slice(1),16);const r=Math.min(255,(n>>16&255)*k),g=Math.min(255,(n>>8&255)*k),b=Math.min(255,(n&255)*k);return`rgb(${r|0},${g|0},${b|0})`;}
// kind: 'kam' | 'ratusz' | 'kosciol'; tower: moduł z wieżą; vi: widok 0..3 (NW,NE,SE,SW)
function genBuilding(fp,lv,pal,variant,kind,tower,vi,TW,TH){
 const A=fp*TH/2, W=fp*TW, cx=W/2;
 let wh=lv*BLD_PX_LEVEL+(kind==='kosciol'?60:0);
 const towerH=tower?(kind==='ratusz'?330:420):0, tb=tower?Math.min(fp,2)*(kind==='ratusz'?.55:.45):0;
 const topPad=14+towerH+(tower?220:0);
 const Hc=Math.ceil(2*A+wh+topPad), cyd=Hc-A;
 const c=document.createElement('canvas');c.width=W;c.height=Hc;const g=c.getContext('2d');
 const P=BLD_PAL[(kind==='ratusz'?4:kind==='kosciol'?1:pal)%BLD_PAL.length];
 const rng=bldRng(fp*1000+lv*100+pal*10+variant+(tower?7:0)+(kind==='ratusz'?333:kind==='kosciol'?555:0));
 const faces=[vi%4,(vi+1)%4];
 // ściana w układzie (u w kaflach 0..fp, v w px 0..wh); L = lewa (SW), R = prawa (SE)
 function wall(side){
  const left=side===0, face=faces[side];
  g.save();
  if(left)g.setTransform(TW/2,TH/2,0,-1,0,cyd);else g.setTransform(TW/2,-TH/2,0,-1,cx,Hc);
  const k=left?.74:.9, wc=shade(P[0],k);
  g.fillStyle=wc;g.fillRect(0,0,fp,wh);
  // zabrudzenie od dołu (popiół) i zacieki od góry
  let gr=g.createLinearGradient(0,0,0,wh);gr.addColorStop(0,'rgba(20,16,12,.55)');gr.addColorStop(.28,'rgba(20,16,12,.06)');gr.addColorStop(.85,'rgba(20,16,12,0)');gr.addColorStop(1,'rgba(20,16,12,.25)');
  g.fillStyle=gr;g.fillRect(0,0,fp,wh);
  const fh=wh/lv;
  // gzymsy
  g.fillStyle=shade(P[2],k*.95);for(let f=1;f<=lv;f++){g.fillRect(0,f*fh-5*BS,fp,5*BS);}
  g.fillStyle=shade(P[2],k*.8);g.fillRect(0,0,fp,7*BS);
  const fr=bldRng(face*977+pal*31+lv*7+(kind==='ratusz'?91:0));
  for(let i=0;i<fp;i++){
   for(let f=0;f<lv;f++){
    const y0=f*fh+(f===0?9:14)*BS;const hh=fh*(f===0?.52:.5);
    const shop=f===0&&kind==='kam'&&fr()<.35;
    const dead=fr()<.28, boarded=!dead&&fr()<.25;
    const w0=shop?.12:.27,w1=shop?.88:.73;
    g.fillStyle=dead?'#0b0907':boarded?shade('#6a5a44',k):'#1a1c20';
    if(kind==='kosciol'&&f>=1){g.beginPath();g.moveTo(.35,y0);g.lineTo(.35,y0+hh*.7);g.quadraticCurveTo(.5,y0+hh*1.25,.65,y0+hh*.7);g.lineTo(.65,y0);g.fill();}
    else g.fillRect(w0,y0,w1-w0,hh);
    // ościeże
    g.strokeStyle=shade(P[2],k*.9);g.lineWidth=.05;
    if(kind!=='kosciol'||f<1){g.strokeRect(w0,y0,w1-w0,hh);}
    if(boarded){g.fillStyle=shade('#4a3b2a',k);for(let b=0;b<3;b++)g.fillRect(w0,y0+hh*(.1+b*.3),w1-w0,hh*.14);}
    else if(!dead&&!shop){g.fillStyle='rgba(120,140,150,.35)';g.fillRect(w0+.02,y0+hh*.5,w1-w0-.04,hh*.45);g.fillStyle=shade(P[2],k*.8);g.fillRect(.49,y0,.03,hh);}
    // zacieki pod oknem
    g.fillStyle='rgba(15,12,10,.22)';g.fillRect(w0+.05,y0-hh*.2,w1-w0-.1,hh*.2);
   }
  }
  // drzwi na parterze (jedne na ścianę)
  const di=Math.floor(fr()*fp);g.fillStyle='#120e0a';g.beginPath();g.moveTo(di+.3,0);g.lineTo(di+.3,fh*.5);g.quadraticCurveTo(di+.5,fh*.68,di+.7,fh*.5);g.lineTo(di+.7,0);g.fill();
  // mech u podstawy
  g.fillStyle='rgba(70,90,40,.35)';for(let i=0;i<fp*3;i++){const mx=rng()*fp;g.fillRect(mx,0,.12+rng()*.2,(4+rng()*10)*BS);}
  // pęknięcia
  g.strokeStyle='rgba(15,12,10,.6)';g.lineWidth=.025;for(let i=0;i<Math.ceil(fp*.9);i++){let x=rng()*fp,y=wh*(.3+rng()*.6);g.beginPath();g.moveTo(x,y);for(let s=0;s<4;s++){x+=(rng()-.5)*.22;y-=fh*(.12+rng()*.18);g.lineTo(x,y);}g.stroke();}
  // wyszczerbiona krawędź góry (ubytki)
  g.globalCompositeOperation='destination-out';g.fillStyle='#000';
  let u=0;while(u<fp){const w=.15+rng()*.5,d=rng()<.45?4+rng()*(fh*.55):0;if(d>0){g.beginPath();g.moveTo(u,wh+1);g.lineTo(u+w*.3,wh-d);g.lineTo(u+w*.7,wh-d*.6);g.lineTo(u+w,wh+1);g.fill();}u+=w;}
  g.globalCompositeOperation='source-over';
  g.restore();}
 // dach (romb nad obrysem)
 function roof(){
  g.save();g.beginPath();g.moveTo(cx,cyd-A-wh);g.lineTo(W,cyd-wh);g.lineTo(cx,Hc-wh);g.lineTo(0,cyd-wh);g.closePath();
  g.fillStyle=shade(P[1],1.05);g.fill();g.clip();
  // dachówka / papa – poziome pasy w izometrii
  g.strokeStyle='rgba(0,0,0,.18)';g.lineWidth=1;for(let i=-fp*2;i<fp*4;i++){const o=i*8;g.beginPath();g.moveTo(0,cyd-wh+o);g.lineTo(W,cyd-wh+o-TH*fp/2*0);g.stroke();}
  // zapadnięty fragment
  const n=rng()<.3?1:0;for(let i=0;i<n;i++){const px=cx+(rng()-.5)*W*.45,py=cyd-wh+(rng()-.5)*A*.7,rx=(.15+rng()*.3)*TW*Math.min(fp,2)/2*.8,ry=rx*.5;
   g.fillStyle='#0d0a08';g.beginPath();g.ellipse(px,py,rx,ry,0,0,7);g.fill();
   g.strokeStyle='rgba(60,45,32,.9)';g.lineWidth=2;for(let b=0;b<3;b++){g.beginPath();g.moveTo(px-rx*.8+b*rx*.8,py-ry);g.lineTo(px-rx*.3+b*rx*.8,py+ry);g.stroke();}}
  g.fillStyle='rgba(40,34,28,.3)';for(let i=0;i<fp*6;i++)g.fillRect(rng()*W,cyd-wh-A+rng()*2*A,2+rng()*5,1+rng()*3);
  g.restore();
  // attyka na krawędziach
  g.strokeStyle=shade(P[2],.85);g.lineWidth=5;g.beginPath();g.moveTo(0,cyd-wh);g.lineTo(cx,Hc-wh);g.lineTo(W,cyd-wh);g.stroke();}
 wall(0);wall(1);roof();
 // wieża (ratusz / kościół): graniastosłup + ostry hełm
 if(tower){
  const tw=tb*TW/2, th=tb*TH/2, ty=cyd-wh+2; // środek podstawy wieży na dachu
  const bh=towerH, tcol=kind==='ratusz'?P[0]:'#9a948a';
  g.fillStyle=shade(tcol,.7);g.beginPath();g.moveTo(cx-tw,ty);g.lineTo(cx,ty+th);g.lineTo(cx,ty+th-bh);g.lineTo(cx-tw,ty-bh);g.closePath();g.fill();
  g.fillStyle=shade(tcol,.92);g.beginPath();g.moveTo(cx+tw,ty);g.lineTo(cx,ty+th);g.lineTo(cx,ty+th-bh);g.lineTo(cx+tw,ty-bh);g.closePath();g.fill();
  // okna wieży + zegar
  g.fillStyle='#14110e';for(const[sx,sgn]of[[-1,1],[1,1]]){for(let r=0;r<2;r++){const yy=ty-bh*(.3+r*.3);g.save();g.translate(cx+sx*tw*.5,yy+th*.5-(sx<0?-0:0));g.fillRect(-7,-24,14,40);g.restore();}}
  g.fillStyle='#d9d1b4';g.beginPath();g.arc(cx+tw*.5,ty-bh*.85+th*.5,20,0,7);g.fill();g.strokeStyle='#201a14';g.lineWidth=2;g.beginPath();g.moveTo(cx+tw*.5,ty-bh*.85+th*.5);g.lineTo(cx+tw*.5+3,ty-bh*.85+th*.5-8);g.moveTo(cx+tw*.5,ty-bh*.85+th*.5);g.lineTo(cx+tw*.5+6,ty-bh*.85+th*.5+2);g.stroke();
  // hełm
  const top=ty-bh-(kind==='ratusz'?190:250), by0=ty-bh;
  g.fillStyle=shade(kind==='ratusz'?'#4d6a5c':'#5c4a40',.78);g.beginPath();g.moveTo(cx-tw*1.05,by0);g.lineTo(cx,by0+th*1.05);g.lineTo(cx,top);g.closePath();g.fill();
  g.fillStyle=shade(kind==='ratusz'?'#4d6a5c':'#5c4a40',.98);g.beginPath();g.moveTo(cx+tw*1.05,by0);g.lineTo(cx,by0+th*1.05);g.lineTo(cx,top);g.closePath();g.fill();
  g.strokeStyle='#2a2420';g.lineWidth=2;g.beginPath();g.moveTo(cx,top);g.lineTo(cx,top-14);g.moveTo(cx-5,top-9);g.lineTo(cx+5,top-9);g.stroke();
 }
 c.naturalWidth=c.width;c.naturalHeight=c.height;c.complete=true;
 return c;
}
