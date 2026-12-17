{
'use strict';
const VERSION='0.1.0';
const N=34, TW=96, TH=48;
const cv=document.getElementById('c'), ctx=cv.getContext('2d');
const $=id=>document.getElementById(id);

// ---------- prop catalogue ----------
// fp = footprint (tiles), k = sprite width / (fp*TW), block, cover, loot, PL name
const P={
 sedan:{fp:2,k:1.12,block:1,cover:1,pl:'Wrak sedana'},
 pickup:{fp:2,k:1.15,block:1,cover:1,pl:'Wrak pickupa'},
 trailer:{fp:3,k:0.95,block:1,pl:'Przyczepa – posterunek'},
 checkpoint:{fp:3,k:0.95,block:1,cover:1,pl:'Punkt kontrolny'},
 crates_barrels:{fp:2,k:1.05,block:1,cover:1,pl:'Skrzynie i beczki'},
 busstop_a:{fp:2,k:1.12,block:1,pl:'Wiata przystanku'},
 busstop_b:{fp:2,k:1.0,block:1,pl:'Wiata przystanku'},
 sandbags:{fp:2,k:1.08,block:1,cover:1,pl:'Worki z piaskiem'},
 watchtower_a:{fp:2,k:0.95,block:1,pl:'Wieża strażnicza'},
 watchtower_b:{fp:2,k:0.9,block:1,pl:'Wieża strażnicza'},
 fence_scrap:{fp:2,k:1.1,block:1,cover:1,pl:'Płot ze złomu'},
 concrete_fence:{fp:2,k:1.05,block:1,cover:1,pl:'Zapora betonowa'},
 tent:{fp:3,k:0.95,block:1,pl:'Namiot wojskowy'},
 bunker:{fp:4,k:0.9,block:1,pl:'Bunkier B-14'},
 guardhouse:{fp:3,k:0.92,block:1,pl:'Wartownia'},
 quonset:{fp:4,k:0.82,block:1,pl:'Hangar'},
 generator:{fp:2,k:0.95,block:1,cover:1,pl:'Generator'},
 dish:{fp:2,k:0.9,block:1,pl:'Antena satelitarna'},
 tank:{fp:3,k:0.95,block:1,cover:1,pl:'Zbiornik paliwa'},
 barrier:{fp:2,k:1.05,block:1,cover:1,pl:'Szlaban'},
 tarp_crates:{fp:2,k:1.0,block:1,cover:1,pl:'Zapasy pod plandeką'},
 campfire:{fp:1,k:1.15,block:1,light:'fire',pl:'Ognisko'},
 floodlight:{fp:1,k:0.9,block:1,light:'flood',pl:'Reflektor'},
 tree:{fp:1,k:1.25,block:1,pl:'Martwe drzewo'},
 bush0:{fp:1,k:1.1,block:0,pl:'Suche krzaki'},bush1:{fp:1,k:1.1,block:0,pl:'Suche krzaki'},bush2:{fp:1,k:1.1,block:0,pl:'Suche krzaki'},
 rocks:{fp:1,k:1.2,block:1,cover:1,pl:'Skały'},
 ruin_wall:{fp:2,k:0.85,block:1,cover:1,pl:'Ruiny muru'},
 ruin_pillar:{fp:1,k:1.0,block:1,cover:1,pl:'Ruina kolumny'},
 ruin_arch:{fp:2,k:0.85,block:1,pl:'Ruina łuku'},
 stall_a:{fp:2,k:1.05,block:1,pl:'Stragan handlarza'},
 map_table:{fp:1,k:1.05,block:1,pl:'Stół z mapami'},
 trap:{fp:1,k:0.7,block:0,trap:1,pl:'Sidła'},
 // loot
 wood_crate:{fp:1,k:0.72,block:1,loot:1,pl:'Drewniana skrzynia'},
 metal_case:{fp:1,k:0.8,block:1,loot:1,pl:'Skrzynia wojskowa'},
 loot_chest:{fp:1,k:0.85,block:1,loot:1,pl:'Otwarta skrzynia'},
 backpack:{fp:1,k:0.5,block:1,loot:1,pl:'Porzucony plecak'},
 radio:{fp:1,k:0.42,block:1,loot:1,pl:'Radiostacja'},
 lantern:{fp:1,k:0.32,block:1,loot:1,light:'lamp',pl:'Lampa naftowa'},
 toolkit:{fp:1,k:0.6,block:1,loot:1,pl:'Skrzynka z narzędziami'},
};
const DIRS=['NW','NE','SE','SW'];
const LOOTTXT={wood_crate:'Konserwy ×3',metal_case:'Amunicja 7.62 ×20',loot_chest:'Części elektroniczne',backpack:'Bandaże ×2',radio:'Radio polowe',lantern:'Lampa naftowa',toolkit:'Narzędzia'};

// ---------- map ----------
const ground=[]; // type per tile: 0 dirt 1 asphalt 2 gravel 3 grass 4 ash
const occ=[];    // object index or -1
for(let y=0;y<N;y++){ground.push(new Array(N).fill(0));occ.push(new Array(N).fill(-1));}
let seed=1337; const rnd=()=>((seed=(seed*16807)%2147483647)/2147483647);
function vnoise(x,y,s){const h=(i,j)=>{let n=i*374761393+j*668265263;n=(n^(n>>13))*1274126177;return ((n^(n>>16))>>>0)/4294967295};
 const fx=x/s,fy=y/s,ix=Math.floor(fx),iy=Math.floor(fy),tx=fx-ix,ty=fy-iy,sm=t=>t*t*(3-2*t);
 const a=h(ix,iy),b=h(ix+1,iy),c=h(ix,iy+1),d=h(ix+1,iy+1);return a+(b-a)*sm(tx)+(c-a)*sm(ty)+(a-b-c+d)*sm(tx)*sm(ty)}
for(let y=0;y<N;y++)for(let x=0;x<N;x++){
 const n=vnoise(x,y,5)*.7+vnoise(x+50,y,2)*.3;
 ground[y][x]= n>0.66?3:(n<0.3?2:0);
 if(Math.hypot(x-14,y-9)<5.5+vnoise(x,y,2)*2) ground[y][x]=4;           // ash around the bunker
 if(x>=19&&x<=31&&y>=3&&y<=12&&n<0.6) ground[y][x]=2;                     // gravel camp yard
 if(y>=15&&y<=16) ground[y][x]=1;                                         // main road
 if(x>=9&&x<=10&&y>16) ground[y][x]=1;                                    // side road
}
const objs=[];
function place(name,x,y,dir=0,force=true){
 const p=P[name]; if(!p) {console.warn('no prop',name);return false}
 for(let j=0;j<p.fp;j++)for(let i=0;i<p.fp;i++){const X=x+i,Y=y+j; if(X<0||Y<0||X>=N||Y>=N||occ[Y][X]>=0) {if(force)console.warn('overlap',name,x,y);return false}}
 const o={name,x,y,dir,...p}; objs.push(o); const id=objs.length-1;
 if(p.block||p.loot||p.trap) for(let j=0;j<p.fp;j++)for(let i=0;i<p.fp;i++) occ[y+j][x+i]=id;
 return true;
}
// --- outpost B-14 ---
place('bunker',12,7,0);
place('sandbags',10,12,0);place('sandbags',14,12,0);place('sandbags',17,8,1);
place('watchtower_a',9,4,0);place('floodlight',17,11,2);
place('tank',5,8,1);place('dish',16,3,2);
place('concrete_fence',10,1,0);place('concrete_fence',12,1,0);place('concrete_fence',14,1,0);
// road
place('sedan',4,15,0);place('pickup',13,15,1);place('barrier',24,15,0);
place('checkpoint',21,12,0);place('busstop_a',28,17,2);place('busstop_b',5,17,1);
// camp east
place('trailer',24,5,0);place('tent',28,8,3);place('tarp_crates',28,4,1);
place('crates_barrels',20,4,0);place('generator',21,7,1);place('campfire',23,10,0);
place('map_table',26,10,0);place('floodlight',20,10,1);
place('watchtower_b',30,1,0);place('fence_scrap',31,11,0);place('fence_scrap',31,13,1);
// south
place('guardhouse',16,19,0);place('quonset',23,21,0);place('generator',21,23,2);
place('stall_a',27,27,0);place('crates_barrels',13,23,2);place('sandbags',18,23,3);
// ruins south-west
place('ruin_wall',2,24,0);place('ruin_pillar',5,26,0);place('ruin_arch',3,29,1);place('ruin_pillar',6,30,2);place('ruin_wall',7,27,2);
place('trap',15,26,0);place('trap',8,20,0);
// loot
place('wood_crate',11,11,0);place('metal_case',27,12,1);place('backpack',4,27,0);
place('radio',19,9,2);place('lantern',24,11,0);place('toolkit',29,24,0);place('loot_chest',5,29,1);
// nature: edges + random
seed=4242;
for(let t=0;t<260;t++){
 const x=Math.floor(rnd()*N),y=Math.floor(rnd()*N);
 const edge=Math.min(x,y,N-1-x,N-1-y);
 if(ground[y][x]===1) continue;
 const r=rnd(); if(edge>4&&r<0.75) continue;
 const kind= r<0.35?'tree':(r<0.7?'bush'+Math.floor(rnd()*3):'rocks');
 place(kind,x,y,Math.floor(rnd()*4),false);
}
const hero={x:12,y:18,fx:12,fy:18,path:[],face:1,pose:'idle',crouch:false,aim:false,hp:100,ap:12,apMax:12,bob:0,moving:false};
let turn=1, inv=[], showGrid=false, pendingLoot=-1;

// ---------- assets ----------
const IM={}; let toLoad=0, loaded=0;
function load(key,src){toLoad++;const i=new Image();i.onload=()=>{loaded++;};i.onerror=()=>{loaded++;console.warn('img fail',src)};i.src=src;IM[key]=i;}
const usedProps=[...new Set(objs.map(o=>o.name))];
for(const n of usedProps){ if(n.startsWith('bush')) load(n+'_NW',`assets/props/${n}_NW.webp`); else for(const d of DIRS) load(n+'_'+d,`assets/props/${n}_${d}.webp`);}
for(const n of ['idle','walk','aim','crouch','ready']) load('r_'+n,`assets/ranger_${n}.webp`);
for(const n of ['dirt','asphalt','gravel','grass','ash']) load('t_'+n,`assets/tex_${n}.webp`);

// ---------- camera / rotation ----------
let rot=0, cam={x:0,y:0,z:1}, W=0,H=0,DPR=1;
function rotC(x,y){ // continuous world -> rotated
 switch(rot){case 0:return[x,y];case 1:return[N-y,x];case 2:return[N-x,N-y];default:return[y,N-x];}}
function unrotC(rx,ry){switch(rot){case 0:return[rx,ry];case 1:return[ry,N-rx];case 2:return[N-rx,N-ry];default:return[N-ry,rx];}}
const iso=(rx,ry)=>[(rx-ry)*TW/2,(rx+ry)*TH/2];
function tileCenterScreen(x,y){const[r1,r2]=rotC(x+.5,y+.5);return iso(r1,r2);}
function screenToTile(sx,sy){ // screen px -> world tile
 const wx=(sx-W/2)/cam.z+cam.x, wy=(sy-H/2)/cam.z+cam.y;
 const rx=(wx/(TW/2)+wy/(TH/2))/2, ry=(wy/(TH/2)-wx/(TW/2))/2;
 const [x,y]=unrotC(rx,ry); return [Math.floor(x),Math.floor(y)];
}
function resize(){DPR=Math.min(window.devicePixelRatio||1,2);W=innerWidth;H=innerHeight;cv.width=W*DPR;cv.height=H*DPR;cv.style.width=W+'px';cv.style.height=H+'px';}
addEventListener('resize',resize);resize();
function centerOn(x,y){const[s,t]=tileCenterScreen(x,y);cam.x=s;cam.y=t;}

// ---------- ground render (per rotation) ----------
const GC=document.createElement('canvas'); const gctx=GC.getContext('2d');
const GOX=N*TW/2+TW*5, GOY=TH*5; // offset of iso origin inside ground canvas
function buildGround(){
 GC.width=N*TW+TW*10; GC.height=N*TH+TH*10;
 const g=gctx; g.fillStyle='#1a1715'; g.fillRect(0,0,GC.width,GC.height);
 const names=['dirt','asphalt','gravel','grass','ash'];
 const diamond=(c,x,y,grow=1)=>{const[r1,r2]=rotC(x+.5,y+.5);const[s,t]=iso(r1,r2);const hw=TW/2*grow,hh=TH/2*grow;c.moveTo(GOX+s,GOY+t-hh);c.lineTo(GOX+s+hw,GOY+t);c.lineTo(GOX+s,GOY+t+hh);c.lineTo(GOX+s-hw,GOY+t);c.closePath();};
 const pat=(c,n)=>{const p=c.createPattern(IM['t_'+n],'repeat');p.setTransform&&p.setTransform(new DOMMatrix().scale(0.6,0.32));return p;};
 // base: dirt everywhere (beyond the map too)
 g.fillStyle=pat(g,'dirt');g.fillRect(0,0,GC.width,GC.height);
 // soft layers
 for(const t of [3,2,4,1]){
  const L=document.createElement('canvas');L.width=GC.width;L.height=GC.height;const l=L.getContext('2d');
  l.fillStyle=pat(l,names[t]);l.fillRect(0,0,L.width,L.height);
  const M=document.createElement('canvas');M.width=GC.width;M.height=GC.height;const m=M.getContext('2d');
  const soft=t===1?0.62:1.0;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){ if(ground[y][x]!==t) continue;
   const[r1,r2]=rotC(x+.5,y+.5);const[s,u]=iso(r1,r2);
   m.save();m.translate(GOX+s,GOY+u);m.scale(1,0.5);
   const R=TW*soft*(t===1?1:1.05);const gr=m.createRadialGradient(0,0,R*0.15,0,0,R);
   gr.addColorStop(0,'rgba(0,0,0,1)');gr.addColorStop(t===1?0.55:0.4,'rgba(0,0,0,.85)');gr.addColorStop(1,'rgba(0,0,0,0)');
   m.fillStyle=gr;m.beginPath();m.arc(0,0,R,0,7);m.fill();m.restore();}
  l.globalCompositeOperation='destination-in';l.drawImage(M,0,0);
  g.drawImage(L,0,0);
 }
 // road markings (dashes along the main road centre)
 g.save();g.strokeStyle='rgba(200,180,120,.35)';g.lineWidth=3;g.setLineDash([22,26]);g.beginPath();
 {const a=rotC(0,16),b=rotC(N,16);const A=iso(...a),B=iso(...b);g.moveTo(GOX+A[0],GOY+A[1]);g.lineTo(GOX+B[0],GOY+B[1]);}g.stroke();g.restore();
 // scorch marks & debris
 seed=99;
 for(let i=0;i<70;i++){const x=rnd()*N,y=rnd()*N;const[r1,r2]=rotC(x,y);const[s,t]=iso(r1,r2);
  g.save();g.translate(GOX+s,GOY+t);g.scale(1,.5);const R=10+rnd()*40;const gr=g.createRadialGradient(0,0,0,0,0,R);
  gr.addColorStop(0,`rgba(20,16,12,${.18+rnd()*.25})`);gr.addColorStop(1,'rgba(20,16,12,0)');g.fillStyle=gr;g.beginPath();g.arc(0,0,R,0,7);g.fill();g.restore();}
 for(let i=0;i<500;i++){const x=rnd()*N,y=rnd()*N;const[r1,r2]=rotC(x,y);const[s,t]=iso(r1,r2);const v=rnd();
  g.fillStyle=v<.5?`rgba(30,26,22,${.3+rnd()*.4})`:`rgba(190,178,160,${.15+rnd()*.25})`;g.beginPath();g.ellipse(GOX+s,GOY+t,1+rnd()*2.5,0.7+rnd()*1.3,0,0,7);g.fill();}
 // fog outside the playable area
 const poly=(c,m)=>{const pts=[[-m,-m],[N+m,-m],[N+m,N+m],[-m,N+m]].map(([x,y])=>{const[r1,r2]=rotC(x,y);const[s,t]=iso(r1,r2);return[GOX+s,GOY+t]});c.moveTo(...pts[0]);for(let i=1;i<4;i++)c.lineTo(...pts[i]);c.closePath();};
 for(let k=0;k<10;k++){g.beginPath();g.rect(0,0,GC.width,GC.height);poly(g,0.2+k*0.35);g.fillStyle='rgba(16,13,11,.16)';g.fill('evenodd');}
 g.beginPath();g.rect(0,0,GC.width,GC.height);poly(g,3.8);g.fillStyle='#100d0b';g.fill('evenodd');
}

// ---------- pathfinding ----------
function passable(x,y){return x>=0&&y>=0&&x<N&&y<N&&(occ[y][x]<0||(objs[occ[y][x]].trap));}
function findPath(sx,sy,tx,ty){
 if(!passable(tx,ty))return null;
 const key=(x,y)=>y*N+x; const open=[[sx,sy]]; const g=new Map([[key(sx,sy),0]]); const from=new Map(); const f=new Map([[key(sx,sy),0]]);
 const h=(x,y)=>{const dx=Math.abs(x-tx),dy=Math.abs(y-ty);return Math.max(dx,dy)+0.5*Math.min(dx,dy)};
 const closed=new Set();
 while(open.length){
  let bi=0;for(let i=1;i<open.length;i++) if(f.get(key(...open[i]))<f.get(key(...open[bi])))bi=i;
  const [cx,cy]=open.splice(bi,1)[0]; const ck=key(cx,cy);
  if(cx===tx&&cy===ty){const p=[[cx,cy]];let k=ck;while(from.has(k)){k=from.get(k);p.unshift([k%N,Math.floor(k/N)]);}p.shift();return p;}
  closed.add(ck);
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){ if(!dx&&!dy)continue;
   const nx=cx+dx,ny=cy+dy; if(!passable(nx,ny))continue;
   if(dx&&dy&&(!passable(cx+dx,cy)||!passable(cx,cy+dy)))continue; // no corner cutting
   const nk=key(nx,ny); if(closed.has(nk))continue;
   const ng=g.get(ck)+(dx&&dy?1.5:1);
   if(!g.has(nk)||ng<g.get(nk)){g.set(nk,ng);f.set(nk,ng+h(nx,ny));from.set(nk,ck);if(!open.some(o=>o[0]===nx&&o[1]===ny))open.push([nx,ny]);}
  }
 }
 return null;
}
function pathCost(p){let c=0,px=hero.x,py=hero.y;for(const[x,y]of p){c+=(x!==px&&y!==py)?1.5:1;px=x;py=y;}return Math.ceil(c*(hero.crouch?1.5:1));}

// ---------- HUD ----------
function log(t){const d=document.createElement('div');d.textContent='› '+t;$('log').prepend(d);while($('log').children.length>7)$('log').lastChild.remove();}
let toastT=0;function toast(t){const e=$('toast');e.textContent=t;e.style.opacity=1;clearTimeout(toastT);toastT=setTimeout(()=>e.style.opacity=0,1400);}
let preview=0;
function hud(){
 $('hpv').textContent=hero.hp+'/100';$('hpb').style.width=hero.hp+'%';
 $('apv').textContent=hero.ap+'/'+hero.apMax;
 let h='';for(let i=0;i<hero.apMax;i++){const cls=i>=hero.ap?'off':(i>=hero.ap-preview?'pre':'');h+=`<b class="${cls}"></b>`;}$('ap').innerHTML=h;
 $('turn').textContent=`TURA ${turn} · DEMO v${VERSION}`;
 $('bCrouch').classList.toggle('on',hero.crouch);$('bAim').classList.toggle('on',hero.aim);$('bGrid').classList.toggle('on',showGrid);
 const it=$('items'); it.innerHTML='';
 if(!inv.length){it.innerHTML='<span class="empty">pusto – podnieś łup</span>';}
 for(const n of inv){const d=document.createElement('div');d.className='it';d.title=LOOTTXT[n]||n;const im=document.createElement('img');im.src=`assets/props/${n}_NW.webp`;d.appendChild(im);it.appendChild(d);}
}
function coverNear(x,y){for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=N||Y>=N)continue;const o=occ[Y][X];if(o>=0&&objs[o].cover)return objs[o];}return null;}

// ---------- input ----------
let hover=null, hoverPath=null, hoverObj=-1;
const ptrs=new Map(); let drag=null, pinch=null, moved=false;
cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});moved=false;
 if(ptrs.size===1)drag={x:e.clientX,y:e.clientY,cx:cam.x,cy:cam.y};
 if(ptrs.size===2){const[a,b]=[...ptrs.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y),z:cam.z};drag=null;}});
cv.addEventListener('pointermove',e=>{
 if(ptrs.has(e.pointerId))ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pinch&&ptrs.size===2){const[a,b]=[...ptrs.values()];cam.z=Math.max(.35,Math.min(2.2,pinch.z*Math.hypot(a.x-b.x,a.y-b.y)/pinch.d));moved=true;return;}
 if(drag){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>7)moved=true;if(moved){cam.x=drag.cx-dx/cam.z;cam.y=drag.cy-dy/cam.z;}}
 if(e.pointerType==='mouse')setHover(e.clientX,e.clientY);
});
const up=e=>{ptrs.delete(e.pointerId);if(e.pointerType!=='mouse')setTimeout(()=>$('tip').style.display='none',1200);if(ptrs.size<2)pinch=null;
 if(drag&&!moved&&ptrs.size===0){ setHover(e.clientX,e.clientY); click(); }
 if(ptrs.size===0)drag=null;};
cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',e=>{ptrs.delete(e.pointerId);drag=null;pinch=null;});
cv.addEventListener('wheel',e=>{e.preventDefault();cam.z=Math.max(.35,Math.min(2.2,cam.z*Math.exp(-e.deltaY*0.0015)));},{passive:false});
function objAtScreen(sx,sy){ // topmost sprite under cursor (alpha-tested roughly via bbox)
 let best=-1,bd=-1e9;
 for(let i=0;i<objs.length;i++){const o=objs[i];if(o.gone)continue;const b=o._bb;if(!b)continue;
  if(sx>=b[0]&&sx<=b[2]&&sy>=b[1]&&sy<=b[3]&&o._depth>bd&&(o.loot||o.cover||o.light||o.block)){ if(alphaHit(o,sx,sy)){best=i;bd=o._depth;} } }
 return best;
}
const alphaCache={};
function alphaHit(o,sx,sy){const img=o._img;if(!img||!img.complete)return false;const b=o._bb;const u=(sx-b[0])/(b[2]-b[0]),v=(sy-b[1])/(b[3]-b[1]);
 let a=alphaCache[img.src];if(!a){const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;const x=c.getContext('2d');x.drawImage(img,0,0);try{a=alphaCache[img.src]={w:c.width,h:c.height,d:x.getImageData(0,0,c.width,c.height).data};}catch(e){return true}}
 const px=Math.floor(u*a.w),py=Math.floor(v*a.h);return a.d[(py*a.w+px)*4+3]>60;}
function setHover(sx,sy){
 const wx=(sx-W/2)/cam.z+cam.x, wy=(sy-H/2)/cam.z+cam.y;
 hoverObj=objAtScreen(wx,wy);
 let [x,y]=screenToTile(sx,sy);
 const tip=$('tip');
 if(hoverObj>=0){const o=objs[hoverObj];tip.style.display='block';tip.textContent=o.pl+(o.loot?' · kliknij, by podnieść':o.cover?' · osłona':'');tip.style.left=(sx+14)+'px';tip.style.top=(sy+12)+'px';}
 else tip.style.display='none';
 if(hoverObj>=0&&objs[hoverObj].loot){const t=adjFree(objs[hoverObj]);if(t){x=t[0];y=t[1];}}
 if(x<0||y<0||x>=N||y>=N){hover=null;hoverPath=null;preview=0;hud();return;}
 hover=[x,y];
 hoverPath=(hero.moving)?null:findPath(hero.x,hero.y,x,y);if(hoverPath&&!hoverPath.length)hoverPath=null;
 preview=hoverPath?Math.min(hero.ap,pathCost(hoverPath)):0;hud();
}
function adjFree(o){let best=null,bd=1e9;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const X=o.x+dx,Y=o.y+dy;if(!passable(X,Y))continue;const d=Math.hypot(X-hero.x,Y-hero.y);if(d<bd){bd=d;best=[X,Y];}}return best;}
function click(){
 if(hero.moving)return;
 if(hoverObj>=0&&objs[hoverObj].loot){const o=objs[hoverObj];
  if(Math.max(Math.abs(o.x-hero.x),Math.abs(o.y-hero.y))<=1){pickup(hoverObj);return;}
  pendingLoot=hoverObj;}
 else pendingLoot=-1;
 if(!hover||!hoverPath||!hoverPath.length){if(hover&&!passable(...hover))log('Tam nie przejdziesz.');return;}
 const cost=pathCost(hoverPath);
 if(cost>hero.ap){toast('ZA MAŁO AP');log(`Ruch kosztuje ${cost} AP, masz ${hero.ap}. Zakończ turę.`);pendingLoot=-1;return;}
 hero.ap-=cost;hero.path=hoverPath.slice();hero.moving=true;hero.aim=false;hoverPath=null;preview=0;hud();
}
function pickup(i){const o=objs[i];
 if(hero.ap<1){toast('ZA MAŁO AP');return;}
 hero.ap-=1;o.gone=true;for(let j=0;j<o.fp;j++)for(let k=0;k<o.fp;k++)occ[o.y+j][o.x+k]=-1;
 inv.push(o.name);log(`Znaleziono: ${LOOTTXT[o.name]} (−1 AP)`);toast('+ '+LOOTTXT[o.name].toUpperCase());hoverObj=-1;$('tip').style.display='none';hud();
 if(inv.length===7)setTimeout(()=>{toast('TEREN PRZESZUKANY');log('Cały łup zebrany. Demo zaliczone!');},900);
}
function endTurn(){turn++;hero.ap=hero.apMax;log(`Tura ${turn}. AP odnowione.`);toast('TURA '+turn);hud();}
function rotate(d){const cx=hero.fx,cy=hero.fy;rot=(rot+d+4)%4;buildGround();centerOn(cx,cy);hoverPath=null;}
addEventListener('keydown',e=>{
 const k=e.key.toLowerCase();
 if(k==='q')rotate(-1);else if(k==='e')rotate(1);
 else if(k==='c'){hero.crouch=!hero.crouch;hud();}
 else if(k==='f'){hero.aim=!hero.aim;hud();}
 else if(k==='g'){showGrid=!showGrid;hud();}
 else if(k===' '){centerOn(hero.fx,hero.fy);e.preventDefault();}
 else if(k==='enter')endTurn();
 const s=30/cam.z; if(k==='arrowleft'||k==='a')cam.x-=s; if(k==='arrowright'||k==='d')cam.x+=s; if(k==='arrowup'||k==='w')cam.y-=s; if(k==='arrowdown'||k==='s')cam.y+=s;
});
$('bRotL').onclick=()=>rotate(-1);$('bRotR').onclick=()=>rotate(1);
$('bCrouch').onclick=()=>{hero.crouch=!hero.crouch;log(hero.crouch?'Kucasz: ruch ×1.5 AP, lepsza osłona.':'Wstajesz.');hud();};
$('bAim').onclick=()=>{hero.aim=!hero.aim;hud();};
$('bGrid').onclick=()=>{showGrid=!showGrid;hud();};
$('bCenter').onclick=()=>centerOn(hero.fx,hero.fy);
$('bEnd').onclick=endTurn;

// ---------- particles (falling ash) ----------
const ash=[];for(let i=0;i<120;i++)ash.push({x:Math.random(),y:Math.random(),s:.3+Math.random()*1.2,v:.008+Math.random()*.02,w:Math.random()*6});

// ---------- frame ----------
let last=performance.now(), T=0;
function step(dt){
 T+=dt;
 if(hero.moving){
  const [tx,ty]=hero.path[0]; const dx=tx-hero.fx, dy=ty-hero.fy; const d=Math.hypot(dx,dy);
  const sp=(hero.crouch?2.0:3.3)*dt;
  // facing by screen direction
  const a=rotC(hero.fx,hero.fy),b=rotC(tx,ty); const sdx=(b[0]-b[1])-(a[0]-a[1]); if(Math.abs(sdx)>0.01)hero.face=sdx>0?1:-1;
  if(d<=sp){hero.fx=tx;hero.fy=ty;hero.x=tx;hero.y=ty;hero.path.shift();
   const o=occ[ty][tx]; if(o>=0&&objs[o].trap&&!objs[o].sprung){objs[o].sprung=true;hero.hp=Math.max(1,hero.hp-15);hero.path=[];toast('SIDŁA! −15 HP');log('Wdepnęłaś w sidła. −15 HP.');hud();}
   if(!hero.path.length){hero.moving=false;
    if(pendingLoot>=0){const i=pendingLoot;pendingLoot=-1;const o=objs[i];if(Math.max(Math.abs(o.x-hero.x),Math.abs(o.y-hero.y))<=1)pickup(i);}
    const c=coverNear(hero.x,hero.y); if(c)log(`Osłona: ${c.pl}${hero.crouch?' (pełna)':' (połowiczna)'}.`);
   }}
  else{hero.fx+=dx/d*sp;hero.fy+=dy/d*sp;}
  hero.bob+=dt*(hero.crouch?8:11);
  // camera follow softly
  const[sx,sy]=tileCenterScreen(hero.fx,hero.fy);cam.x+=(sx-cam.x)*Math.min(1,dt*2.5);cam.y+=(sy-cam.y)*Math.min(1,dt*2.5);
 }
 for(const p of ash){p.y+=p.v*dt*6;p.x+=Math.sin(T*.6+p.w)*0.0006;if(p.y>1){p.y=0;p.x=Math.random();}}
}
function diamondPath(c,x,y,grow=1){const[s,t]=tileCenterScreen(x,y);const hw=TW/2*grow,hh=TH/2*grow;c.beginPath();c.moveTo(s,t-hh);c.lineTo(s+hw,t);c.lineTo(s,t+hh);c.lineTo(s-hw,t);c.closePath();}
function draw(){
 ctx.setTransform(DPR,0,0,DPR,0,0);ctx.fillStyle='#100d0b';ctx.fillRect(0,0,W,H);
 ctx.setTransform(DPR*cam.z,0,0,DPR*cam.z,DPR*(W/2-cam.x*cam.z),DPR*(H/2-cam.y*cam.z));
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
 ctx.drawImage(GC,-GOX,-GOY);
 // grid
 if(showGrid){ctx.strokeStyle='rgba(220,210,190,.12)';ctx.lineWidth=1/cam.z;for(let y=0;y<N;y++)for(let x=0;x<N;x++){if(occ[y][x]>=0&&!objs[occ[y][x]].trap)continue;diamondPath(ctx,x,y,.98);ctx.stroke();}}
 // movement range (when idle)
 if(!hero.moving&&hoverPath){
  let c=0,px=hero.x,py=hero.y;
  for(const[x,y]of hoverPath){c+=((x!==px&&y!==py)?1.5:1)*(hero.crouch?1.5:1);px=x;py=y;
   const ok=Math.ceil(c)<=hero.ap;diamondPath(ctx,x,y,.62);ctx.fillStyle=ok?'rgba(214,88,34,.35)':'rgba(160,40,30,.35)';ctx.fill();}
  const[lx,ly]=hoverPath[hoverPath.length-1];diamondPath(ctx,lx,ly,.95);ctx.strokeStyle=pathCost(hoverPath)<=hero.ap?'#e07a3a':'#b03a2a';ctx.lineWidth=2/cam.z;ctx.stroke();
  const[s,t]=tileCenterScreen(lx,ly);ctx.font=`${14/cam.z}px "Share Tech Mono",monospace`;ctx.textAlign='center';ctx.fillStyle='#f3e6d0';ctx.fillText(pathCost(hoverPath)+' AP',s,t+4/cam.z);
 } else if(hover&&!hero.moving){diamondPath(ctx,hover[0],hover[1],.95);ctx.strokeStyle='rgba(240,220,190,.35)';ctx.lineWidth=1.5/cam.z;ctx.stroke();}
 // hero base ring
 {diamondPath(ctx,hero.fx,hero.fy,.8);ctx.strokeStyle='rgba(143,176,74,.8)';ctx.lineWidth=2/cam.z;ctx.stroke();}
 // sprites, depth-sorted
 const list=[];
 for(const o of objs){if(o.gone)continue;const c=rotC(o.x+o.fp/2,o.y+o.fp/2);o._depth=c[0]+c[1]-(o.trap?50:0);list.push(o);}
 const hc=rotC(hero.fx+.5,hero.fy+.5);list.push({hero:1,_depth:hc[0]+hc[1]+0.05});
 list.sort((a,b)=>a._depth-b._depth);
 const lights=[];
 for(const o of list){
  if(o.hero){drawHero();continue;}
  const vi=o.name.startsWith('bush')?0:(o.dir+rot)%4; const key=o.name+'_'+(o.name.startsWith('bush')?'NW':DIRS[vi]); const img=IM[key];
  if(!img||!img.complete||!img.naturalWidth)continue;
  const c=rotC(o.x+o.fp/2,o.y+o.fp/2);const[s,t]=iso(c[0],c[1]);
  const w=o.fp*TW*o.k, h=w*img.naturalHeight/img.naturalWidth;
  const by=t+o.fp*TH/2*0.82; const x0=s-w/2,y0=by-h;
  ctx.drawImage(img,x0,y0,w,h); o._img=img;o._bb=[x0,y0,x0+w,by];
  if(o.loot&&!o.gone){const pulse=.5+.5*Math.sin(T*3+o.x);ctx.save();ctx.globalAlpha=.35+.35*pulse;ctx.strokeStyle='#e8a04a';ctx.lineWidth=2/cam.z;ctx.beginPath();ctx.ellipse(s,t,TW*.42,TH*.42,0,0,7);ctx.stroke();ctx.restore();}
  if(o.light)lights.push([o.light,s,t-(o.light==='flood'?h*.8:o.light==='lamp'?h*.5:h*.35)]);
 }
 // lights (additive)
 ctx.save();ctx.globalCompositeOperation='lighter';
 for(const[k,s,t]of lights){const f=k==='fire'?.75+.25*Math.sin(T*13)*Math.sin(T*7.3):1;const R=(k==='fire'?170:k==='lamp'?70:150)*f;
  const g=ctx.createRadialGradient(s,t,0,s,t,R);g.addColorStop(0,k==='flood'?'rgba(255,240,200,.22)':'rgba(255,140,50,.30)');g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(s,t,R,R*.7,0,0,7);ctx.fill();}
 ctx.restore();
 // screen-space: haze, ash, vignette
 ctx.setTransform(DPR,0,0,DPR,0,0);
 const hz=ctx.createLinearGradient(0,0,0,H);hz.addColorStop(0,'rgba(120,105,90,.16)');hz.addColorStop(.5,'rgba(0,0,0,0)');hz.addColorStop(1,'rgba(40,30,25,.18)');ctx.fillStyle=hz;ctx.fillRect(0,0,W,H);
 ctx.fillStyle='rgba(215,205,190,.55)';for(const p of ash){ctx.beginPath();ctx.arc(p.x*W,p.y*H,p.s,0,7);ctx.fill();}
 const vg=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*.35,W/2,H/2,Math.max(W,H)*.75);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(8,6,5,.7)');ctx.fillStyle=vg;ctx.fillRect(0,0,W,H);
}
function drawHero(){
 const c=rotC(hero.fx+.5,hero.fy+.5);const[s,t]=iso(c[0],c[1]);
 const pose=hero.moving?(hero.crouch?'crouch':'walk'):(hero.aim?'aim':(hero.crouch?'crouch':(coverNear(hero.x,hero.y)?'ready':'idle')));
 const img=IM['r_'+pose]; if(!img||!img.naturalWidth)return;
 const scale=0.40; const w=img.naturalWidth*scale,h=img.naturalHeight*scale;
 const bob=hero.moving?Math.abs(Math.sin(hero.bob))*3:Math.sin(T*1.6)*0.6;
 // shadow
 ctx.fillStyle='rgba(10,8,6,.45)';ctx.beginPath();ctx.ellipse(s,t+2,TW*.26,TH*.2,0,0,7);ctx.fill();
 ctx.save();ctx.translate(s,t+6);ctx.scale(hero.face,1);
 if(hero.moving){ctx.rotate(Math.sin(hero.bob)*0.03);}
 ctx.drawImage(img,-w/2,-h-bob,w,h);ctx.restore();
}
function loop(now){const dt=Math.min(.05,(now-last)/1000);last=now;try{step(dt);draw();}catch(e){console.error(e);}requestAnimationFrame(loop);}

// ---------- boot ----------
function ready(){return loaded>=toLoad;}
window.__a={cam,hero,objs,get rot(){return rot},get inv(){return inv},scr:(x,y)=>{const[s,t]=tileCenterScreen(x,y);return[(s-cam.x)*cam.z+W/2,(t-cam.y)*cam.z+H/2]}};
const startBtn=$('start');startBtn.textContent='ŁADOWANIE…';
const wait=setInterval(()=>{startBtn.textContent=ready()?'START':`ŁADOWANIE ${loaded}/${toLoad}`;if(ready()){clearInterval(wait);buildGround();centerOn(hero.x,hero.y);cam.z=Math.min(1.1,Math.max(.6,W/1100));hud();requestAnimationFrame(loop);}},100);
startBtn.onclick=()=>{if(!ready())return;$('title').style.opacity=0;setTimeout(()=>$('title').remove(),600);log('Posterunek B-14. Przeszukaj teren i zbierz łup.');log('Tapnij pole, by iść. Pomarańczowe pola = zasięg AP.');};
}
