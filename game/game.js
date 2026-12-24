{
'use strict';
const VERSION='0.17.0';window.ASH_VER=VERSION;
// Ślady gracza: znikają po przebyciu tylu pól (jednostek świata; hex ≈ 1) od ich powstania
let TRAIL_LEN=11;
const MAPNAME=new URLSearchParams(location.search).get('map');
// map=rynek: Rynek w Nowym Sączu zbudowany z danych OpenStreetMap (tools/osm_to_map.py -> maps/rynek.json)
const RM=MAPNAME==='rynek'?(()=>{const x=new XMLHttpRequest();x.open('GET','maps/rynek.json?v='+VERSION,false);x.send();return JSON.parse(x.responseText);})():null;
const N=RM?RM.N:34, TW=96, TH=48;
// ---------- hex grid ----------
// Flat-top hexes laid on the ground plane, aligned to the screen in the default view
// (world rotated 45° → u,v axes). One hex has the same area as one old square tile.
const SQ=Math.SQRT1_2, HS=Math.sqrt(2/(3*Math.sqrt(3))), R3=Math.sqrt(3);
const HDIR=[[1,0],[1,-1],[0,-1],[-1,0],[-1,1],[0,1]];
const hexWorld=(q,r)=>{const u=HS*1.5*q,v=HS*R3*(r+q/2);return[(u+v)*SQ,(v-u)*SQ];};
function worldHex(x,y){const u=(x-y)*SQ,v=(x+y)*SQ;const qf=u/(1.5*HS),rf=v/(R3*HS)-qf/2,sf=-qf-rf;
 let q=Math.round(qf),r=Math.round(rf),s=Math.round(sf);const dq=Math.abs(q-qf),dr=Math.abs(r-rf),ds=Math.abs(s-sf);
 if(dq>dr&&dq>ds)q=-r-s;else if(dr>ds)r=-q-s;return[q,r];}
const HCORN=[0,1,2,3,4,5].map(i=>{const a=i*Math.PI/3,u=HS*Math.cos(a),v=HS*Math.sin(a);return[(u+v)*SQ,(v-u)*SQ];});
const cells=[], cellIx=new Map(); const ck=(q,r)=>q*4096+r;
{const lim=Math.ceil(N/(1.5*HS))+2;
 for(let q=-lim;q<=lim;q++)for(let r=-2*lim;r<=2*lim;r++){const[x,y]=hexWorld(q,r);
  if(x<0.3||y<0.3||x>N-0.3||y>N-0.3)continue;cellIx.set(ck(q,r),cells.length);cells.push({q,r,x,y,occ:-1,g:0});}}
const cellAt=(q,r)=>{const i=cellIx.get(ck(q,r));return i===undefined?-1:i;};
const cellAtWorld=(x,y)=>cellAt(...worldHex(x,y));
// neighbour across each hex edge (edge e runs from corner e to corner e+1)
for(const c of cells)c.edge=[0,1,2,3,4,5].map(e=>{const mx=(HCORN[e][0]+HCORN[(e+1)%6][0]),my=(HCORN[e][1]+HCORN[(e+1)%6][1]);return cellAtWorld(c.x+mx,c.y+my);});
function nbrs(i){const c=cells[i],o=[];for(const[dq,dr]of HDIR){const j=cellAt(c.q+dq,c.r+dr);if(j>=0)o.push(j);}return o;}
function hexDist(a,b){const A=cells[a],B=cells[b];const dq=A.q-B.q,dr=A.r-B.r;return(Math.abs(dq)+Math.abs(dr)+Math.abs(dq+dr))/2;}
const cv=document.getElementById('c');
// WebGL2 renderer (render-gl.js); a 2D context is only used off-screen to build ground chunks, silhouettes and labels
const R=window.AshGL&&window.AshGL(cv);
const ctx=document.createElement('canvas').getContext('2d');
const QS=new URLSearchParams(location.search);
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
 crystal_map:{fp:1,k:0.7,block:1,loot:1,light:'crystal',pl:'Kryształ owinięty w mapę'},
 lantern:{fp:1,k:0.32,block:1,loot:1,light:'lamp',pl:'Lampa naftowa'},
 toolkit:{fp:1,k:0.6,block:1,loot:1,pl:'Skrzynka z narzędziami'},
};
// cover strength: 2 = high (blocks the body), 1 = medium (partial)
for(const k of ['sedan','pickup','checkpoint','crates_barrels','sandbags','concrete_fence','tank','ruin_wall'])P[k].cover=2;
const DIRS=['NW','NE','SE','SW'];
const LOOTTXT={wood_crate:'Konserwy ×3',metal_case:'Amunicja 7.62 ×20',loot_chest:'Części elektroniczne',backpack:'Bandaże ×2',radio:'Radio polowe',crystal_map:'Kryształ z mapą Nowego Sącza',lantern:'Lampa naftowa',toolkit:'Narzędzia'};

// ---------- map ----------
const ground=[]; // type per tile: 0 dirt 1 asphalt 2 gravel 3 grass 4 ash
for(let y=0;y<N;y++)ground.push(new Array(N).fill(0));
let seed=1337; const rnd=()=>((seed=(seed*16807)%2147483647)/2147483647);
function vnoise(x,y,s){const h=(i,j)=>{let n=i*374761393+j*668265263;n=(n^(n>>13))*1274126177;return ((n^(n>>16))>>>0)/4294967295};
 const fx=x/s,fy=y/s,ix=Math.floor(fx),iy=Math.floor(fy),tx=fx-ix,ty=fy-iy,sm=t=>t*t*(3-2*t);
 const a=h(ix,iy),b=h(ix+1,iy),c=h(ix,iy+1),d=h(ix+1,iy+1);return a+(b-a)*sm(tx)+(c-a)*sm(ty)+(a-b-c+d)*sm(tx)*sm(ty)}
if(RM){for(let y=0;y<N;y++)for(let x=0;x<N;x++){let g=+RM.ground[y][x];const n=vnoise(x,y,3);if(g===0&&n>.62)g=4;else if(g===2&&n<.22)g=0;ground[y][x]=g;}}
else for(let y=0;y<N;y++)for(let x=0;x<N;x++){
 const n=vnoise(x,y,5)*.7+vnoise(x+50,y,2)*.3;
 ground[y][x]= n>0.66?3:(n<0.3?2:0);
 if(Math.hypot(x-14,y-9)<5.5+vnoise(x,y,2)*2) ground[y][x]=4;           // ash around the bunker
 if(x>=19&&x<=31&&y>=3&&y<=12&&n<0.6) ground[y][x]=2;                     // gravel camp yard
 if(y>=15&&y<=16) ground[y][x]=1;                                         // main road
 if(x>=9&&x<=10&&y>16) ground[y][x]=1;                                    // side road
}
for(const c of cells)c.g=ground[Math.min(N-1,Math.floor(c.y))][Math.min(N-1,Math.floor(c.x))];
const objs=[];
// a prop keeps its square footprint in world units; it occupies the hexes whose centres lie inside it
function propCells(x,y,fp){
 if(fp===1){const i=cellAtWorld(x+.5,y+.5);return i>=0?[i]:[];}
 const m=0.08,o=[];for(let i=0;i<cells.length;i++){const c=cells[i];if(c.x>x+m&&c.x<x+fp-m&&c.y>y+m&&c.y<y+fp-m)o.push(i);}
 if(!o.length){const i=cellAtWorld(x+fp/2,y+fp/2);if(i>=0)o.push(i);}return o;}
function place(name,x,y,dir=0,force=true){
 const p=P[name]; if(!p) {console.warn('no prop',name);return false}
 const cs=propCells(x,y,p.fp);
 if(!cs.length||cs.some(i=>cells[i].occ>=0)){if(force)console.warn('overlap',name,x,y);return false}
 const o={name,x,y,dir,...p,cells:cs}; 
 if(p.fp===1){o.cx=cells[cs[0]].x;o.cy=cells[cs[0]].y;}else{o.cx=x+p.fp/2;o.cy=y+p.fp/2;}
 objs.push(o); const id=objs.length-1;
 if(p.block||p.loot||p.trap) for(const i of cs)cells[i].occ=id;
 return true;
}
const occAt=i=>i>=0?cells[i].occ:-1;
// --- Rynek: budynki z OSM jako moduły + rekwizyty z maps/rynek.json ---
const BLDKEYS=[];
if(RM){
 RM.buildings.forEach((b,bi)=>{for(const[x,y,fp,tw]of b.mods){const nm=`bld_${b.kind}_f${fp}_l${b.lv}_p${bi%6}_v${(x*7+y*3)%2}${tw?'_t':''}`;
  if(!P[nm]){P[nm]={fp,k:1,bk:1,block:1,pl:b.kind==='ratusz'?'Ratusz (Urząd Miasta)':b.kind==='kosciol'?'Kościół':'Kamienica',bld:{fp,lv:b.lv,pal:bi%6,v:(x*7+y*3)%2,kind:b.kind,tower:!!tw}};BLDKEYS.push(nm);}
  place(nm,x,y,0,false);}});
 for(const p of RM.props)place(p.n,p.x,p.y,p.d,false);
} else {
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
place('radio',19,9,2);place('crystal_map',9,24,3);place('lantern',24,11,0);place('toolkit',29,24,0);place('loot_chest',5,29,1);
// nature: edges + random
seed=4242;
for(let t=0;t<260;t++){
 const x=Math.floor(rnd()*N),y=Math.floor(rnd()*N);
 const edge=Math.min(x,y,N-1-x,N-1-y);
 if(ground[y][x]===1) continue;
 if(x>=11&&x<=13&&y>=17&&y<=19) continue; // keep the start area clear
 const r=rnd(); if(edge>4&&r<0.75) continue;
 const kind= r<0.35?'tree':(r<0.7?'bush'+Math.floor(rnd()*3):'rocks');
 place(kind,x,y,Math.floor(rnd()*4),false);
}
}
const START=RM?cellAtWorld(RM.start[0]+.5,RM.start[1]+.5):cellAtWorld(12.5,18.5);
const hero={med:0,xp:0,wdir:'SE',dist:0,poly:[],pi:0,c:START,fx:cells[START].x,fy:cells[START].y,path:[],face:1,pose:'idle',crouch:false,aim:false,weapon:'rifle',ammo:{rifle:6,pistol:10,shotgun:4},res:{rifle:12,pistol:20,shotgun:8},ow:false,shoot:null,hp:100,ap:12,apMax:12,bob:0,moving:false};
// ---------- portal między mapami ----------
// Demo B-14 <-> Rynek w Nowym Sączu. Wejście na heks portalu przenosi na drugą mapę (przeładowanie strony z ?map=).
const PORTAL=(()=>{const tx=RM?RM.start[0]-4:21, ty=RM?RM.start[1]-4:21;let best=-1,bd=1e9;
 for(let i=0;i<cells.length;i++){const c=cells[i];if(c.occ>=0||i===START||RM&&c.g===3)continue;const d=Math.hypot(c.x-tx,c.y-ty);if(d<bd){bd=d;best=i;}}
 return best<0?null:{c:best,to:RM?null:'rynek',lock:RM?null:'crystal_map',name:RM?'Portal: Posterunek B-14':'Portal: Rynek, Nowy Sącz'};})();
let portalGo=false,portalWas=null,portalMsg=false;
// portal do Rynku działa dopiero, gdy gracz ma w plecaku kryształ owinięty w mapę Nowego Sącza
const portalOpen=()=>!PORTAL||!PORTAL.lock||INV.count(PORTAL.lock)>0;
function checkPortal(){if(!PORTAL||portalGo)return;
 if(hero.c!==PORTAL.c){portalMsg=false;return;}
 if(!portalOpen()){if(!portalMsg){portalMsg=true;AUD.sfx('click');toast('PORTAL ZAMKNIĘTY');log('Portal jest nieaktywny. Brakuje klucza: niebieskiego kryształu owiniętego w mapę Nowego Sącza – poszukaj go na posterunku.');}return;}
 portalGo=true;INV.save();AUD.sfx('turn');toast(PORTAL.name.replace('Portal: ','PRZENOSZENIE: '));log('Wchodzisz w portal…');
 $('title')||0;document.body.style.transition='opacity .6s';document.body.style.opacity=0;
 setTimeout(()=>{location.href=location.pathname+(PORTAL.to?'?map='+PORTAL.to:'');},650);}
function drawPortal(){if(!PORTAL)return;const c=cells[PORTAL.c],[s,t]=worldScreen(c.x,c.y),op=portalOpen(),k=op?.5+.5*Math.sin(T*2.4):.15+.1*Math.sin(T*1.3);
 if(portalWas===false&&op){toast('PORTAL AKTYWNY');log('Kryształ rezonuje – portal do Rynku w Nowym Sączu jest otwarty.');AUD.sfx('turn');}portalWas=op;
 R.blend(true);const B={bump:0};
 // pierścień na ziemi
 for(let r=0;r<3;r++){const Rr=TW*(.62-r*.12)*(1+.05*Math.sin(T*3+r)),a=(.55-r*.12)*(op?1:.4);R.line(ellPts(s,t,Rr,Rr*.5,40),3-r*.7+1,[(r?90:150)/255*a,(r?200:230)/255*a,a,1],{closed:1});}
 R.rect(R.GLOW,0,0,128,128,s-TW*.7,t-TW*.35,TW*1.4,TW*.7,{...B,tint:[.47*(.35+.2*k)*2,.82*(.35+.2*k)*2,(.35+.2*k)*2,1]});
 // słup światła
 if(op){const ca=.4+.2*k;R.rect(R.GLOW,0,0,128,128,s-TW*.34,t-190,TW*.68,200,{...B,tint:[.51*ca,.84*ca,ca,1]});}
 // iskry
 for(let i=0;i<(op?9:0);i++){const ph=(T*.5+i/9)%1,x=s+Math.sin(i*7.3+T)*TW*.28,y=t-ph*150,r=2+ph*2;R.rect(R.DOT,0,0,16,16,x-r,y-r,r*2,r*2,{...B,tint:[.75,.92,1,1]});}
 R.blend(false);}
let turn=1, inv=[], showGrid=false, showCov=true, showAsh=true, pendingLoot=-1, trapHit=false, sawCheckpoint=false;
if(cells[START].occ>=0)console.warn('start blocked');

// ---------- assets ----------
const IM={}; let toLoad=0, loaded=0;
function load(key,src){toLoad++;const i=new Image();i.onload=()=>{loaded++;};i.onerror=()=>{loaded++;console.warn('img fail',src)};i.src=src+'?v='+VERSION;IM[key]=i;}
const usedProps=[...new Set(objs.map(o=>o.name))];
for(const n of usedProps){ if(n.startsWith('bld_')){const b=P[n].bld;for(let vi=0;vi<4;vi++)IM[n+'_'+DIRS[vi]]=genBuilding(b.fp,b.lv,b.pal,b.v,b.kind,b.tower,vi,TW,TH);} else if(n.startsWith('bush')) load(n+'_NW',`assets/props/${n}_NW.webp`); else for(const d of DIRS) load(n+'_'+d,`assets/props/${n}_${d}.webp`);}
for(const n of ['idle','walk','aim','crouch','ready']) load('r_'+n,`assets/ranger_${n}.webp`);
const STAND_FRAME=2;
const WDIRS=['E','SE','S','SW','W','NW','N','NE']; // screen directions, clockwise from screen-right
for(const d of WDIRS) load('w_'+d,`assets/ranger/walk_${d}.webp`);
for(const d of WDIRS) load('c_'+d,`assets/ranger/crouch_${d}.webp`);
for(const [w,st] of [['rifle','stand'],['rifle','crouch'],['pistol','stand'],['pistol','crouch'],['shotgun','stand']])for(const d of WDIRS)load('s_'+w+'_'+st+'_'+d,`assets/ranger/shoot_${w}_${st}_${d}.webp`);
for(const t of ['lookout','gunner','psycho','scavenger']) for(const d of WDIRS) load('e_'+t+'_'+d,`assets/enemies/${t}_${d}.webp`);
// chód wrogów: paski n klatek na kierunek (tools/walk.py); hk = mnożnik wysokości względem ETYPES.h
const WALKM={lookout:{n:8,fw:282,fh:300,hk:1.017},gunner:{n:7,fw:354,fh:300,hk:1.02},psycho:{n:7,fw:319,fh:300,hk:1},scavenger:{n:8,fw:311,fh:300,hk:1}};
for(const t in WALKM) for(const d of WDIRS) load('w_'+t+'_'+d,`assets/enemies/${t}_walk_${d}.webp`);
// animacje wrogów i Rangera (tools/anim.py): paski klatek na kierunek, meta {fw,fh,n,ay} w assets/enemies/anims.js
const ANIMS=window.ENEMY_ANIMS||{};
for(const k in ANIMS)for(const d of WDIRS){const i=new Image();i.src=`assets/${k.startsWith('ranger')?'ranger':'enemies'}/${k}_${d}.webp?v=${VERSION}`;IM['a_'+k+'_'+d]=i;} // doczytują się w tle (nie blokują startu); do tego czasu zwykły sprite
for(const n of ['dirt','asphalt','gravel','grass','ash']) load('t_'+n,`assets/tex_${n}.jpg`); // seamless tiles generated from the battle-screen concept
for(let i=0;i<4;i++) load('pd_'+i,`assets/puddle_${i}.png`);

// ---------- camera / rotation ----------
let rot=0, cam={x:0,y:0,z:1}, W=0,H=0,DPR=1;
function rotC(x,y){ // continuous world -> rotated
 switch(rot){case 0:return[x,y];case 1:return[N-y,x];case 2:return[N-x,N-y];default:return[y,N-x];}}
function unrotC(rx,ry){switch(rot){case 0:return[rx,ry];case 1:return[ry,N-rx];case 2:return[N-rx,N-ry];default:return[N-ry,rx];}}
const iso=(rx,ry)=>[(rx-ry)*TW/2,(rx+ry)*TH/2];
function worldScreen(x,y){const[r1,r2]=rotC(x,y);return iso(r1,r2);}
function screenToCell(sx,sy){ // screen px -> hex cell index (or -1)
 const wx=(sx-W/2)/cam.z+cam.x, wy=(sy-H/2)/cam.z+cam.y;
 const rx=(wx/(TW/2)+wy/(TH/2))/2, ry=(wy/(TH/2)-wx/(TW/2))/2;
 const [x,y]=unrotC(rx,ry); return cellAtWorld(x,y);
}
// RS = render scale; lowered automatically when frames get slow (see loop), DPR is the effective device-px ratio
let RS=1;
function resize(){if(COVL&&COVL[1])setTimeout(buildCoverLabels);DPR=Math.min(window.devicePixelRatio||1,2)*RS;W=innerWidth;H=innerHeight;cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR);cv.style.width=W+'px';cv.style.height=H+'px';}
addEventListener('resize',resize);resize();
function centerOn(x,y){const[s,t]=worldScreen(x,y);cam.x=s;cam.y=t;}

// ---------- ground render ----------
// Soft terrain masks + decals are cached per rotation at half resolution (they are blurry gradients anyway);
// the textures themselves are sampled every time straight into a device-resolution canvas,
// so the terrain stays as sharp as the sprites at any zoom.
const GOX=N*TW/2+TW*5, GOY=TH*5, GW=N*TW+TW*10, GH=N*TH+TH*10, MS=0.5;
const TEXN=['dirt','asphalt','gravel','grass','ash'], LAYERS=[3,2,4,1];
let masks=[], deco=null, PAT={};
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
seed=77; const specks=[];for(let i=0;i<1400;i++)specks.push([rnd()*N,rnd()*N,rnd(),1+rnd()*2.2,0.7+rnd()*1.2,rnd()]);
// rain puddles with a sky reflection (concept look): only on open dirt/asphalt hexes, never on the start hex
seed=515; const puddles=[];
for(let t=0;t<400&&puddles.length<16;t++){const i=Math.floor(rnd()*cells.length),c=cells[i];
 if(c.occ>=0||i===START||(c.g!==0&&c.g!==1))continue;
 if(puddles.some(p=>Math.hypot(p[0]-c.x,p[1]-c.y)<3.2))continue;
 puddles.push([c.x+(rnd()-.5)*.5,c.y+(rnd()-.5)*.5,Math.floor(rnd()*4),TW*(0.85+rnd()*0.9),rnd()<.5]);}
function buildGround(){
 // textures are pre-shrunk with nearest-neighbour sampling: this keeps the rough, grainy look of v0.1.0 on every GPU/browser
 for(const n of TEXN){const im=IM['t_'+n],w=Math.round(im.naturalWidth*0.6),h=Math.round(im.naturalHeight*0.32);
  const c=mk(w,h),x=c.getContext('2d');x.imageSmoothingEnabled=false;x.drawImage(im,0,0,w,h);PAT[n]=ctx.createPattern(c,'repeat');}
 const mw=Math.ceil(GW*MS),mh=Math.ceil(GH*MS);
 masks=LAYERS.map(t=>{
  const M=mk(mw,mh),m=M.getContext('2d');m.setTransform(MS,0,0,MS,0,0);
  for(const c of cells){ if(c.g!==t) continue;
   const[s,u]=worldScreen(c.x,c.y);
   m.save();m.translate(GOX+s,GOY+u);m.scale(1,0.5);
   const R=TW*(t===1?0.62:1.05);const gr=m.createRadialGradient(0,0,R*0.15,0,0,R);
   gr.addColorStop(0,'rgba(0,0,0,1)');gr.addColorStop(t===1?0.55:0.4,'rgba(0,0,0,.85)');gr.addColorStop(1,'rgba(0,0,0,0)');
   m.fillStyle=gr;m.beginPath();m.arc(0,0,R,0,7);m.fill();m.restore();}
  return M;});
 deco=mk(mw,mh);const g=deco.getContext('2d');g.setTransform(MS,0,0,MS,0,0);
 // scorch marks
 seed=99;
 for(let i=0;i<70;i++){const x=rnd()*N,y=rnd()*N;const[s,t]=worldScreen(x,y);
  g.save();g.translate(GOX+s,GOY+t);g.scale(1,.5);const R=10+rnd()*40;const gr=g.createRadialGradient(0,0,0,0,0,R);
  gr.addColorStop(0,`rgba(20,16,12,${.18+rnd()*.25})`);gr.addColorStop(1,'rgba(20,16,12,0)');g.fillStyle=gr;g.beginPath();g.arc(0,0,R,0,7);g.fill();g.restore();}
 // fog outside the playable area
 const poly=(c,m)=>{const pts=[[-m,-m],[N+m,-m],[N+m,N+m],[-m,N+m]].map(([x,y])=>{const[s,t]=worldScreen(x,y);return[GOX+s,GOY+t]});c.moveTo(...pts[0]);for(let i=1;i<4;i++)c.lineTo(...pts[i]);c.closePath();};
 for(let k=0;k<10;k++){g.beginPath();g.rect(0,0,GW,GH);poly(g,0.2+k*0.35);g.fillStyle='rgba(16,13,11,.16)';g.fill('evenodd');}
 g.beginPath();g.rect(-GW,-GH,GW*3,GH*3);poly(g,3.8);g.fillStyle='#100d0b';g.fill('evenodd');
 clearChunks(); buildBase();
}
// ---------- sun & cast shadows ----------
// The sun is fixed in the world, so shadows turn together with the map when the camera rotates.
// Shadows are the sprite's own silhouette, sheared along the sun direction (long, soft – rendered from a low-res
// silhouette). Static props are baked once into the ground chunks; only loot and the Ranger are drawn every frame.
const SUN={wx:0.2,wy:1,len:2.1,alpha:.5};
{const l=Math.hypot(SUN.wx,SUN.wy);SUN.wx/=l;SUN.wy/=l;}
function sunVec(){const a=SUN.wx,b=SUN.wy;const[dx,dy]=rot===0?[a,b]:rot===1?[-b,a]:rot===2?[-a,-b]:[b,-a];
 return[(dx-dy)/Math.SQRT2,(dx+dy)/2/Math.SQRT2];}
const SIL=new Map(), SILSC=0.3, SILP=3;
function sil(img){let s=SIL.get(img);if(s)return s;
 const w=Math.max(1,Math.round(img.naturalWidth*SILSC)),h=Math.max(1,Math.round(img.naturalHeight*SILSC));
 const c=mk(w+SILP*2,h+SILP*2),g=c.getContext('2d');
 try{g.filter='blur(1.2px)';}catch(e){}
 g.drawImage(img,SILP,SILP,w,h);g.filter='none';g.globalCompositeOperation='source-in';g.fillStyle='#0b0806';g.fillRect(0,0,c.width,c.height);
 s=c;SIL.set(img,s);return s;}
// draw the shadow of image region (sx,sy,sw,sh) shown at screen rect (x0,y0,w,h) with ground pivot (px,py)
function castShadow(g,img,sx,sy,sw,sh,x0,y0,w,h,px,py,U){
 const S=sil(img),f=w/sw,p=SILP/SILSC*f;
 g.save();g.transform(1,0,-SUN.len*U[0],-SUN.len*U[1],px,py);
 g.drawImage(S,sx*SILSC,sy*SILSC,sw*SILSC+SILP*2,sh*SILSC+SILP*2,x0-px-p,y0-py-p,w+2*p,h+2*p);
 g.restore();}
function propRect(o){
 const bush=o.name.startsWith('bush');const img=IM[o.name+'_'+(bush?'NW':DIRS[(o.dir+rot)%4])];
 if(!img||!img.complete||!img.naturalWidth)return null;
 const c=rotC(o.cx,o.cy);const[s,t]=iso(c[0],c[1]);
 const w=o.fp*TW*o.k,h=w*img.naturalHeight/img.naturalWidth,by=t+o.fp*TH/2*(o.bk||0.82);
 return{img,s,t,by,x0:s-w/2,y0:by-h,w,h};}
function propShadow(g,o,U){const r=propRect(o);if(!r)return;
 castShadow(g,r.img,0,0,r.img.naturalWidth,r.img.naturalHeight,r.x0,r.y0,r.w,r.h,r.s,(r.t+r.by)/2,U);}
// baked part: every static prop whose shadow can reach the rect
function bakeShadows(l,LCv,T,x0,y0,vw,vh){
 const U=sunVec();l.globalCompositeOperation='source-over';l.setTransform(1,0,0,1,0,0);l.clearRect(0,0,LCv.width,LCv.height);l.setTransform(...T);
 let any=false;
 for(const o of objs){if(o.trap||o.gone)continue;const r=propRect(o);if(!r)continue;
  const ext=r.h*SUN.len+20, bx0=Math.min(r.x0,r.x0+U[0]*ext)-20, bx1=Math.max(r.x0+r.w,r.x0+r.w+U[0]*ext)+20, by0=Math.min(r.y0,r.y0+U[1]*ext)-20, by1=Math.max(r.by,r.by+U[1]*ext)+20;
  if(bx1<x0||bx0>x0+vw||by1<y0||by0>y0+vh)continue;
  castShadow(l,r.img,0,0,r.img.naturalWidth,r.img.naturalHeight,r.x0,r.y0,r.w,r.h,r.s,(r.t+r.by)/2,U);any=true;}
 return any;}
function dropShadowChunks(o){const r=propRect(o);if(!r)return;const U=sunVec(),ext=r.h*SUN.len+40;
 const bx0=Math.min(r.x0,r.x0+U[0]*ext)-40,bx1=Math.max(r.x0+r.w,r.x0+r.w+U[0]*ext)+40,by0=Math.min(r.y0,r.y0+U[1]*ext)-40,by1=Math.max(r.by,r.by+U[1]*ext)+40;
 for(const k of[...chunks.keys()]){const[L,ix,iy]=k.split(',').map(Number),S=CH/L,x0=-GOX+ix*S,y0=-GOY+iy*S;if(x0>bx1||x0+S<bx0||y0>by1||y0+S<by0)continue;freeChunk(chunks.get(k));chunks.delete(k);}}
// Ground is composed into world-space chunks (CH×CH px) at a resolution level matched to zoom×DPR,
// kept in a small LRU cache. Panning/following only blits cached chunks; new chunks are rendered a few per frame.
// A low-res full-map composite (BASE) fills any chunk that is not ready yet.
const CH=512, CHUNK_MAX=56, CHUNK_BUDGET=3;
const chunks=new Map(); let BASE=null;
const CL=mk(CH,CH), cl=CL.getContext('2d');
function composeGround(v,l,LCv,L,x0,y0,vw,vh,so){ // so = 2D context receiving the sun-shadow mask (lit separately in WebGL) // draws terrain of world rect into context v (transform world→px with scale L)
 const T=[L,0,0,L,-x0*L,-y0*L];
 v.setTransform(...T); v.imageSmoothingEnabled=true; v.imageSmoothingQuality='low'; l.imageSmoothingQuality='low'; // default quality = v0.1.0's grainy minified texture
 v.fillStyle=PAT.dirt; v.fillRect(x0,y0,vw,vh);
 LAYERS.forEach((t,i)=>{
  l.globalCompositeOperation='source-over'; l.setTransform(1,0,0,1,0,0); l.clearRect(0,0,LCv.width,LCv.height);
  l.setTransform(...T); l.fillStyle=PAT[TEXN[t]]; l.fillRect(x0,y0,vw,vh);
  l.globalCompositeOperation='destination-in'; l.imageSmoothingEnabled=true; l.drawImage(masks[i],-GOX,-GOY,GW,GH);
  v.setTransform(1,0,0,1,0,0); v.drawImage(LCv,0,0); v.setTransform(...T);
 });
 v.save();v.strokeStyle='rgba(200,180,120,.35)';v.lineWidth=3;v.setLineDash([22,26]);v.beginPath();
 if(!RM){const A=worldScreen(0,16),B=worldScreen(N,16);v.moveTo(A[0],A[1]);v.lineTo(B[0],B[1]);}v.stroke();v.restore();
 for(const[x,y,c,rw,rh,a]of specks){const[s,t]=worldScreen(x,y);if(s<x0-4||s>x0+vw+4||t<y0-4||t>y0+vh+4)continue;
  v.fillStyle=c<.5?`rgba(30,26,22,${.3+a*.4})`:`rgba(190,178,160,${.15+a*.25})`;v.beginPath();v.ellipse(s,t,rw,rh,0,0,7);v.fill();}
 for(const[x,y,k,w,fl]of puddles){const im=IM['pd_'+k];if(!im||!im.naturalWidth)continue;const h=w*im.naturalHeight/im.naturalWidth*0.5;
  const[s,t]=worldScreen(x,y);if(s+w<x0||s-w>x0+vw||t+h<y0||t-h>y0+vh)continue;
  v.save();v.translate(s,t);if(fl)v.scale(-1,1);v.globalAlpha=.92;v.drawImage(im,-w/2,-h/2,w,h);v.restore();}
 v.drawImage(deco,-GOX,-GOY,GW,GH);
 const any=bakeShadows(l,LCv,T,x0,y0,vw,vh);
 if(any&&so){so.setTransform(1,0,0,1,0,0);so.clearRect(0,0,so.canvas.width,so.canvas.height);so.imageSmoothingEnabled=true;so.drawImage(LCv,0,0,LCv.width,LCv.height,0,0,so.canvas.width,so.canvas.height);}
 return any;
}
// a chunk = {c: terrain colour canvas, s: half-res sun-shadow mask or null}; both become GL textures on first draw
function freeChunk(k){if(!k)return;R.free(k.c);if(k.s)R.free(k.s);}
function clearChunks(){for(const k of chunks.values())freeChunk(k);chunks.clear();}
function buildBase(){if(BASE)freeChunk(BASE);const L=0.5;const c=mk(Math.ceil(GW*L),Math.ceil(GH*L));const l=mk(c.width,c.height),s=mk(c.width>>1,c.height>>1);
 const any=composeGround(c.getContext('2d'),l.getContext('2d'),l,L,-GOX,-GOY,GW,GH,s.getContext('2d'));BASE={c,s:any?s:null};}
function renderChunk(L,ix,iy){const S=CH/L, x0=-GOX+ix*S, y0=-GOY+iy*S;
 const c=mk(CH,CH),v=c.getContext('2d');v.fillStyle='#100d0b';v.fillRect(0,0,CH,CH);
 const s=mk(CH>>1,CH>>1);const any=composeGround(v,cl,CL,L,x0,y0,S,S,s.getContext('2d'));return{c,s:any?s:null};}
function drawGround(){
 // terrain is composed at 1 px per world unit, exactly like v0.1.0: the minified texture keeps its rough, grainy look
 const L=1, S=CH/L;
 const x0=cam.x-W/2/cam.z, y0=cam.y-H/2/cam.z, x1=x0+W/cam.z, y1=y0+H/cam.z;
 const ix0=Math.max(0,Math.floor((x0+GOX)/S)), iy0=Math.max(0,Math.floor((y0+GOY)/S));
 const ix1=Math.min(Math.ceil(GW/S)-1,Math.floor((x1+GOX)/S)), iy1=Math.min(Math.ceil(GH/S)-1,Math.floor((y1+GOY)/S));
 let budget=CHUNK_BUDGET, missing=false; const todo=[];
 for(let iy=iy0;iy<=iy1;iy++)for(let ix=ix0;ix<=ix1;ix++){const k=L+','+ix+','+iy;let c=chunks.get(k);
  if(c){chunks.delete(k);chunks.set(k,c);}else if(budget>0){budget--;c=renderChunk(L,ix,iy);chunks.set(k,c);}else missing=true;
  todo.push([c,ix,iy]);}
 while(chunks.size>CHUNK_MAX){const k=chunks.keys().next().value;freeChunk(chunks.get(k));chunks.delete(k);}
 if(missing||todo.some(t=>!t[0]))R.ground(BASE.c,BASE.s,-GOX,-GOY,GW,GH);
 for(const[c,ix,iy]of todo)if(c)R.ground(c.c,c.s,-GOX+ix*S,-GOY+iy*S,S,S);
}

// ---------- pathfinding (hex A*) ----------
function passable(i){if(i<0)return false;if(ENCELL.has(i))return false;const o=cells[i].occ;return o<0||!!objs[o].trap;}
const ENCELL=new Set();
function findPath(s,t){
 if(!passable(t)||s===t)return null;
 const g=new Map([[s,0]]),f=new Map([[s,hexDist(s,t)]]),from=new Map(),closed=new Set();const open=[s];
 // tie-breaker: among equally short hex paths prefer the one hugging the straight line start→target
 const S0=cells[s],T0=cells[t],lx=T0.x-S0.x,ly=T0.y-S0.y,ll=Math.hypot(lx,ly)||1;
 const off=n=>Math.abs((cells[n].x-S0.x)*ly-(cells[n].y-S0.y)*lx)/ll*0.01;
 while(open.length){
  let bi=0;for(let i=1;i<open.length;i++) if(f.get(open[i])<f.get(open[bi]))bi=i;
  const c=open.splice(bi,1)[0];
  if(c===t){const p=[c];let k=c;while(from.has(k)){k=from.get(k);p.unshift(k);}p.shift();return p;}
  closed.add(c);
  for(const n of nbrs(c)){ if(!passable(n)||closed.has(n))continue;
   const ng=g.get(c)+1;
   if(!g.has(n)||ng<g.get(n)){g.set(n,ng);f.set(n,ng+hexDist(n,t)+off(n));from.set(n,c);if(!open.includes(n))open.push(n);}
  }
 }
 return null;
}

// ---------- wrogowie (Raider Lookout / Gunner / Psycho) ----------
// Grafika: 8 kierunków na typ (assets/enemies/<typ>_<DIR>.webp, tools/enemies.py). Kierunek zapisany w świecie (ang),
// więc po obrocie kamery sprite sam się przestawia. Tura wroga: po 'Zakończ turę' każdy żywy wróg po kolei idzie i strzela.
const ETYPES={
 lookout:{pl:'Raider Lookout',hp:42,ap:6,range:10,dmg:[9,15],shots:1,gun:'rifle',keep:7,h:112,atk:null},
 gunner:{pl:'Raider Gunner',hp:58,ap:5,range:7,dmg:[5,8],shots:3,gun:'rifle',keep:5,h:108,atk:'shoot'},
 scavenger:{pl:'Raider Scavenger',hp:44,ap:6,range:7,dmg:[10,16],shots:1,gun:'hex',keep:5,h:114,atk:'cast'},
 psycho:{pl:'Raider Psycho',hp:48,ap:7,range:3,dmg:[10,15],shots:1,gun:'shotgun',keep:1,h:118,atk:'gun',melee:{dmg:[16,24]}},
};
const ENEMIES=[], FX=[];
let eTurn=null, lost=false;
function freeNear(x,y){let best=-1,bd=1e9;for(let i=0;i<cells.length;i++){if(!passable(i)||cells[i].occ>=0)continue;const d=Math.hypot(cells[i].x-x,cells[i].y-y);if(d<bd){bd=d;best=i;}}return best;}
function spawnEnemy(t,x,y){const T=ETYPES[t],c=freeNear(x,y);if(c<0)return;
 const e={t,c,fx:cells[c].x,fy:cells[c].y,hp:T.hp,hpMax:T.hp,ang:Math.atan2(hero.fy-cells[c].y,hero.fx-cells[c].x),alive:true,moving:false,poly:[],pi:0,dist:0,flash:0,dieT:0,fall:Math.random()<.5?1:-1,alert:false,ph:Math.random()*6.28};
 const el=document.createElement('div');el.className='etag';
 el.innerHTML=`<div class="en">${T.pl}</div><div class="eb"><i></i></div><div class="ev">HP <b>${T.hp}/${T.hp}</b></div>`;
 $('tag').parentNode.appendChild(el);e.el=el;e.elB=el.querySelector('i');e.elV=el.querySelector('b');e.elT='';
 ENCELL.add(c);ENEMIES.push(e);return e;}
if(!RM){spawnEnemy('lookout',23.2,8.6);spawnEnemy('gunner',15.4,10.6);spawnEnemy('psycho',17.4,14.4);spawnEnemy('scavenger',20.6,16.2);}
function eHud(e){const st=(e.blind>0?'RANNY W RĘKĘ ':'')+(e.slow>0?'KULEJE':'');if(e.elS!==st){e.elS=st;e.el.dataset.st=st;}e.elB.style.width=Math.max(0,e.hp/e.hpMax*100)+'%';e.elV.textContent=Math.max(0,Math.ceil(e.hp))+'/'+e.hpMax;}
function eDir(e){const a=worldScreen(e.fx,e.fy),b=worldScreen(e.fx+Math.cos(e.ang),e.fy+Math.sin(e.ang));
 const ang=Math.atan2((b[1]-a[1])*2,b[0]-a[0]);return WDIRS[((Math.round(ang/(Math.PI/4))%8)+8)%8];}
// animacja wroga: śmierć > trafienie > strzał/cios; zwraca {k,fr} albo null (wtedy zwykły sprite / chód)
function eAnim(e){const t=e.t;
 if(!e.alive){const k=t+'_death',A=ANIMS[k];return A?{k,fr:Math.min(A.n-1,Math.floor(e.dieT/.13))}:null;}
 if(e.hitT>0&&ANIMS[t+'_hit']){const k=t+'_hit',n=ANIMS[k].n;return{k,fr:Math.min(n-1,Math.floor((.45-e.hitT)/.45*n))};}
 if(e.atk&&ETYPES[t].atk){const kind=e.atk.kind||ETYPES[t].atk,k=t+'_'+kind+(kind==='melee'?'_stand':'_'+e.atk.mode),A=ANIMS[k];if(!A)return null;
  let fr=0;if(kind==='melee')fr=Math.min(A.n-1,Math.floor(e.atk.t/.16));else fr=e.atk.fire<.09?1:e.atk.fire<.22?2:0;
  return{k,fr:Math.min(A.n-1,fr)};}
 return null;}
function eFrame(e){const dir=eDir(e),wm=WALKM[e.t],an=eAnim(e),AA=an&&ANIMS[an.k],aimg=AA&&IM['a_'+an.k+'_'+dir];
 if(aimg&&aimg.naturalWidth){const gs=ETYPES[e.t].h/400,sw=aimg.naturalWidth/AA.n,c=rotC(e.fx,e.fy),[s,t]=iso(c[0],c[1]),w=AA.fw*gs,h=AA.fh*gs;
  return{img:aimg,sx:an.fr*sw,sw,sh:aimg.naturalHeight,s,t,w,h,bob:0,x0:s-w/2,y0:t+6-AA.ay*gs};}
 wimg=wm&&e.alive&&e.moving&&IM['w_'+e.t+'_'+dir];
 let img=IM['e_'+e.t+'_'+dir],sx=0,sw,sh,h=ETYPES[e.t].h;
 if(wimg&&wimg.naturalWidth){img=wimg;sw=wm.fw*wimg.naturalWidth/(wm.fw*wm.n);sx=Math.floor(e.dist/.2)%wm.n*sw;sh=wimg.naturalHeight;h=h*wm.hk*(wimg.naturalHeight/wm.fh);}
 if(!img||!img.naturalWidth)return null;
 if(sw===undefined){sw=img.naturalWidth;sh=img.naturalHeight;}
 const c=rotC(e.fx,e.fy),[s,t]=iso(c[0],c[1]),w=h*sw/sh;
 const bob=!e.alive?0:e.moving?(img===wimg?0:Math.abs(Math.sin(e.dist*5))*3):Math.sin(T*1.5+e.ph)*.6;
 return{img,sx,sw,sh,s,t,w,h,bob,x0:s-w/2,y0:t+6-h-bob};}
function eCorners(f,a){const px=f.s,py=f.t+6,co=Math.cos(a),si=Math.sin(a);
 const P=(x,y)=>{x-=px;y-=py;return[x*co-y*si+px,x*si+y*co+py];};
 return[...P(f.x0,f.y0),...P(f.x0+f.w,f.y0),...P(f.x0+f.w,f.y0+f.h),...P(f.x0,f.y0+f.h)];}
const eSeen=e=>WEATHER.seen(hexDist(hero.c,e.c)); // mgła / pył: wróg dalej niż zasięg widzenia znika
function drawEnemy(e){const f=eFrame(e);if(!f)return;const sn=eSeen(e);if(sn<.02)return;
 let rot=0,tint=null;
 if(!e.alive){rot=ANIMS[e.t+'_death']?0:Math.min(1,e.dieT/.45)*Math.PI/2*e.fall;tint=[.55,.5,.5,1];}
 else{R.fill(ellPts(f.s,f.t+2,TW*.2,TH*.15,20),[.04,.03,.024,.32*sn]);R.line(ellPts(f.s,f.t+3,TW*.27,TH*.2,28),1.4,[.9,.28,.18,.55*sn],{closed:1}); // hostile marker ring
  if(e.flash>0)tint=[1.9,.75,.7,1];}
 R.quad(f.img,f.sx,0,f.sw,f.sh,eCorners(f,rot),{foot:[f.s,f.t+6],lit:1,bump:.6,a:sn,tint:tint||[1.12,1.06,1.04,1]});}
function enemyShadow(e,U){const f=eFrame(e);if(!f||eSeen(e)<.5)return;castShadowGL(f.img,f.sx,0,f.sw,f.sh,f.x0,f.y0,f.w,f.h,f.s,f.t+4,U);}
function enemyAtScreen(wx,wy){let best=null,bd=-1e9;

 for(const e of ENEMIES){if(!e.alive||eSeen(e)<.5)continue;const f=eFrame(e);if(!f)continue;
  const hh=ETYPES[e.t].h,iw=IM['e_'+e.t+'_S'],hw=iw&&iw.naturalWidth?iw.naturalWidth/iw.naturalHeight*hh:hh*.6;
  if(wx>=f.s-hw*.32&&wx<=f.s+hw*.32&&wy>=f.t+6-hh&&wy<=f.t+8){const d=f.t;if(d>bd){bd=d;best=e;}}}
 return best;}
const clampN=(v,a,b)=>Math.max(a,Math.min(b,v));
const rndI=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
function enemyCover(e){let best=0;for(const n of nbrs(e.c)){const o=cells[n].occ;if(o<0)continue;const ob=objs[o];if(!ob.cover||ob.gone)continue;best=Math.max(best,ob.cover===2?50:25);}return best;}
const MAG={rifle:6,pistol:10,shotgun:4};
const WPN={rifle:{pl:'Karabin snajperski',ap:5,range:10,dmg:[20,32],snd:'rifle',fall:3.5},pistol:{pl:'Pistolet',ap:3,range:6,dmg:[11,17],snd:'pistol',fall:3},shotgun:{pl:'Strzelba',ap:5,range:4,dmg:[26,40],snd:'shotgun',fall:9}};
const WORDER=['rifle','pistol','shotgun'];
// pogoda zmienia zasięg strzału (broń gracza i wrogów dystansowych; walka wręcz bez zmian) – getter, więc działa wszędzie, także w ekwipunku
for(const o of[...Object.values(WPN),...Object.values(ETYPES).filter(t=>t.range>1)]){const b=o.range;delete o.range;o.base=b;Object.defineProperty(o,'range',{get(){return Math.max(2,this.base+WEATHER.rng);},enumerable:true});}
function cycleWeapon(){if(hero.moving||eTurn)return;const ws=INV.weapons();if(!ws.length){toast('BRAK BRONI');return;}if(ws.length===1&&!hero.unarmed){toast('TYLKO '+WPN[ws[0]].pl.toUpperCase());return;}hero.unarmed=false;hero.weapon=ws[(ws.indexOf(hero.weapon)+1)%ws.length];const W=WPN[hero.weapon];toast(W.pl.toUpperCase());log(`Broń: ${W.pl} (${W.ap} AP, zasięg ${W.range}, obrażenia ${W.dmg[0]}–${W.dmg[1]}, amunicja ${INV.ammoCount(hero.weapon)}).`);AUD.sfx('click');hud();}
function chanceToHit(d,cov,fall){return clampN(Math.round(92-(fall||3.5)*Math.max(0,d-1)-cov*.7-WEATHER.accPen(d)),10,95);}
function heroDirTo(tx,ty){const a=worldScreen(hero.fx,hero.fy),b=worldScreen(tx,ty);const ang=Math.atan2((b[1]-a[1])*2,b[0]-a[0]);return WDIRS[((Math.round(ang/(Math.PI/4))%8)+8)%8];}
function tracer(ax,ay,bx,by,hit,hex){FX.push({a:[ax,ay],b:[bx,by],t:hex?.3:.16,hit,hex});}
function alertAll(){for(const e of ENEMIES)if(e.alive&&hexDist(e.c,hero.c)<=22)e.alert=true;}
function killEnemy(e){e.alive=false;e.dieT=0;STAT.kills++;ENCELL.delete(e.c);e.el.style.display='none';AUD.voice('death');gainXp(40);dropLoot(e);
 const left=ENEMIES.filter(x=>x.alive).length;log(`${ETYPES[e.t].pl} nie żyje.`);
 if(!left){toast('WSZYSCY WROGOWIE POKONANI');log('Posterunek oczyszczony z bandytów.');}hud();}
// piorun (weatherfx.js): obrażenia nie uwzględniają pancerza
function lightningHero(d,why){if(lost||d<=0)return;hero.hp=Math.max(0,hero.hp-d);STAT.taken+=d;hero.hitT=.45;AUD.hit('flesh');AUD.voice('pain');
 toast(`PIORUN −${d} HP`);log(`Piorun: ${why} – −${d} HP.`);hud();
 if(hero.hp<=0){lost=true;hero.deadT=0;toast('PORAŻKA');log('Ranger padła rażona piorunem. Odśwież stronę (F5), by spróbować ponownie.');AUD.voice('death');}}
function lightningEnemy(e,d,why){if(!e.alive||d<=0)return;e.hp-=d;e.flash=.25;if(e.hp>0)e.hitT=.45;AUD.hit('flesh');if(e.hp>0)AUD.voice('pain');
 log(`Piorun: ${ETYPES[e.t].pl} ${why} (−${d} HP).`);eHud(e);if(e.hp<=0)killEnemy(e);}
const PNAME={head:'głowa',torso:'tułów',arms:'ręce',legs:'nogi'};
function dropLoot(e){const r=Math.random();const ws=['rifle','pistol','shotgun'],w=ws[rndI(0,2)],n=w==='pistol'?rndI(4,8):rndI(2,5);
 if(r<.75){hero.res[w]+=n;log(`Z ${ETYPES[e.t].pl} zdobywasz amunicję: ${WPN[w].pl} +${n}.`);}
 if(Math.random()<.35){hero.med++;log('Znajdujesz bandaż.');}}
function playerShoot(e,ow,part){part=part||{id:'torso',mod:0,dmg:1,crit:.1};
 if(!e.alive||lost||(!ow&&(eTurn||hero.moving)))return false;
 if(hero.unarmed){if(!ow){toast('BRAK BRONI');log('Nie masz broni w ekwipunku (I).');}return false;}
 const w=hero.weapon,W=WPN[w],d=hexDist(hero.c,e.c);
 if(d>W.range){if(!ow){toast('ZA DALEKO');log(`Cel poza zasięgiem (${W.range} heksów, ${W.pl}).`);}return false;}
 if(hero.ammo[w]<=0){if(!ow){toast('PUSTY MAGAZYNEK');log(`${W.pl}: brak amunicji w magazynku – przeładuj (R, 2 AP).`);}return false;}
 if(!ow){if(hero.ap<W.ap){toast('ZA MAŁO AP');log(`${W.pl}: strzał kosztuje ${W.ap} AP.`);return false;}hero.ap-=W.ap;}
 hero.ammo[w]--;STAT.shots++;
 const a=worldScreen(hero.fx,hero.fy),b=worldScreen(e.fx,e.fy);hero.face=b[0]>=a[0]?1:-1;
 hero.wdir=heroDirTo(e.fx,e.fy);hero.shoot={t:0,w,st:(hero.crouch||coverNear(hero.c))?'crouch':'stand',dir:hero.wdir};
 hero.aim=true;hero.aimT=1.1;alertAll();
 const ch=clampN(chanceToHit(d,enemyCover(e),W.fall)+part.mod-(ow?10:0),5,95),hit=Math.random()*100<ch;
 AUD.shot(W.snd);tracer(hero.fx,hero.fy,e.fx,e.fy,hit);
 setTimeout(()=>{
  if(hit&&e.alive){STAT.hits++;let dmg=Math.max(1,Math.round(rndI(W.dmg[0],W.dmg[1])*part.dmg));const crit=Math.random()<part.crit;if(crit){dmg=Math.round(dmg*1.5);STAT.crits++;}
   e.hp-=dmg;e.flash=.25;if(e.hp>0)e.hitT=.45;if(e.hp>0){if(part.id==='arms'){e.blind=2;log(`${ETYPES[e.t].pl} ranny w rękę – celuje gorzej.`);}if(part.id==='legs'){e.slow=2;log(`${ETYPES[e.t].pl} ranny w nogę – porusza się wolniej.`);}}AUD.hit('flesh');if(e.hp>0)AUD.voice('pain');
   toast((ow?'CZUJNOŚĆ! ':'')+(crit?'KRYT! ':'')+'−'+dmg+' HP');log(`${ow?'Czujność: t':'T'}rafiasz: ${ETYPES[e.t].pl} (${PNAME[part.id]||'tułów'}) −${dmg} HP${crit?' (trafienie krytyczne)':''}.`);eHud(e);if(e.hp<=0)killEnemy(e);}
  else if(!hit){AUD.hit('metal');toast(ow?'CZUJNOŚĆ: PUDŁO':'PUDŁO');log(`Pudło (${ch}% szans).`);}
  hud();},140);
 hud();return true;}
function reload(){
 if(eTurn||lost||hero.moving)return;const w=hero.weapon,W=WPN[w];
 if(hero.ammo[w]>=MAG[w]){toast('MAGAZYNEK PEŁNY');return;}
 if(hero.res[w]<=0){toast('BRAK AMUNICJI');log(`${W.pl}: nie masz zapasowej amunicji – szukaj jej przy pokonanych wrogach.`);return;}
 if(hero.ap<2){toast('ZA MAŁO AP');log('Przeładowanie kosztuje 2 AP.');return;}
 hero.ap-=2;const n=Math.min(MAG[w]-hero.ammo[w],hero.res[w]);hero.ammo[w]+=n;hero.res[w]-=n;STAT.reloads++;
 AUD.reload(w==='pistol'?'pistol':'rifle');toast('PRZEŁADOWANO');log(`${W.pl}: przeładowano (+${n}, zapas ${hero.res[w]}).`);hud();}
function overwatch(){
 if(eTurn||lost||hero.moving)return;const w=hero.weapon,W=WPN[w];
 if(hero.ow){hero.ow=false;toast('CZUJNOŚĆ WYŁĄCZONA');hud();return;}
 if(hero.ap<W.ap){toast('ZA MAŁO AP');log(`Czujność wymaga ${W.ap} AP (jeden strzał na turę wroga).`);return;}
 if(hero.ammo[w]<=0){toast('PUSTY MAGAZYNEK');return;}
 hero.ow=true;hero.aim=false;toast('CZUJNOŚĆ');log(`Czujność: ${W.pl} strzeli w pierwszego wroga w zasięgu ${W.range} (−10% szansy). Pozostałe AP przepadną po zakończeniu tury.`);hud();}
function owTrigger(e){if(!hero.ow||!e.alive||lost)return;const W=WPN[hero.weapon];if(hexDist(hero.c,e.c)>W.range)return;
 hero.ow=false;STAT.ow++;playerShoot(e,true);}
function chaikin(p){const q=[p[0]];for(let i=0;i<p.length-1;i++){const[a,b]=p[i],[c,d]=p[i+1];if(i>0)q.push([a*.75+c*.25,b*.75+d*.25]);if(i<p.length-2)q.push([a*.25+c*.75,b*.25+d*.75]);}q.push(p[p.length-1]);return q;}
function startEnemyTurn(){eTurn={q:ENEMIES.filter(e=>e.alive),i:0,wait:.3,cur:null,act:0};toast('TURA WROGA');log('Tura wroga…');hud();}
function endEnemyTurn(){if(lost)return;WEATHER.onTurn();for(const e of ENEMIES){if(e.blind>0)e.blind--;if(e.slow>0)e.slow--;}turn++;hero.ap=hero.apMax;hero.ow=false;log(`Tura ${turn}. AP odnowione.`);toast('TURA '+turn);hud();}
function enemyDecide(e,E){
 const T0=ETYPES[e.t],T={...T0,ap:Math.max(1,Math.floor((e.slow>0?Math.max(1,T0.ap-3):T0.ap)/WEATHER.mv+1e-9))};
 if(!e.alert&&hexDist(e.c,hero.c)>WEATHER.alertR()){E.cur=null;E.wait=.05;return;}
 e.alert=true;
 ENCELL.delete(e.c);
 const par=new Map([[e.c,-1]]),dd=new Map([[e.c,0]]),q=[e.c];
 while(q.length){const c=q.shift();if(dd.get(c)>=T.ap)continue;
  for(const n of nbrs(c)){if(par.has(n)||n===hero.c||!passable(n)||cells[n].occ>=0)continue;par.set(n,c);dd.set(n,dd.get(c)+1);q.push(n);}}
 let best=e.c,bs=1e9;
 for(const[c,d]of par){const dh=hexDist(c,hero.c);let s=Math.abs(dh-T.keep)*10+d*.6;
  if(T.range>1){let cv=0;for(const n of nbrs(c)){const o=cells[n].occ;if(o>=0&&objs[o].cover&&!objs[o].gone)cv=Math.max(cv,objs[o].cover);}s-=cv*2.5;if(dh>T.range)s+=25;}
  if(s<bs){bs=s;best=c;}}
 const path=[];for(let c=best;c!==e.c&&c>=0;c=par.get(c))path.unshift(c);
 e.c=best;ENCELL.add(best);
 if(path.length){const pts=[[e.fx,e.fy],...path.map(i=>[cells[i].x,cells[i].y])];e.poly=(pts.length>2?chaikin(pts):pts).slice(1);e.pi=0;e.moving=true;}
 else enemyAct(e,E);}
function walkEnemy(e,E,dt){
 const sp=2.9*dt;let left=sp;
 while(left>0&&e.pi<e.poly.length){const[tx,ty]=e.poly[e.pi],dx=tx-e.fx,dy=ty-e.fy,d=Math.hypot(dx,dy);
  if(d<1e-6){e.pi++;continue;}
  e.ang=Math.atan2(dy,dx);
  if(d<=left){e.fx=tx;e.fy=ty;left-=d;e.pi++;}else{e.fx+=dx/d*left;e.fy+=dy/d*left;left=0;}}
 e.dist+=sp-left;AUD.stepDist(sp-left,false);
 if(e.pi>=e.poly.length){e.moving=false;e.fx=cells[e.c].x;e.fy=cells[e.c].y;enemyAct(e,E);}}
function enemyAct(e,E){
 const T=ETYPES[e.t],d=hexDist(e.c,hero.c);
 e.ang=Math.atan2(hero.fy-e.fy,hero.fx-e.fx);
 E.act=.5;
 owTrigger(e);
 if(d>T.range)return;
 const M=!!T.melee&&d<=1,G=M?null:T.gun,DM=M?T.melee.dmg:T.dmg,mel=M||T.range===1;
 e.atk={kind:M?'melee':T.atk,mode:enemyCover(e)>0?'crouch':'stand',t:0,fire:9,life:.7+T.shots*.22+.25};
 const cv=coverAt(hero.c),pct=cv?cv.pct:0;
 const shoot=(k)=>{if(lost||!e.alive)return;
  const ch=clampN(Math.round((mel?88:80)-3*Math.max(0,d-1)-pct*(mel?.4:.65)-(e.blind>0?25:0)-(mel?0:WEATHER.accPen(d))),5,92),hit=Math.random()*100<ch;
  e.ang=Math.atan2(hero.fy-e.fy,hero.fx-e.fx);if(e.atk)e.atk.fire=0;
  if(G){AUD.shot(G);tracer(e.fx,e.fy,hero.fx,hero.fy,hit,G==='hex');}else{AUD.voice('yell');AUD.hit('metal');}
  if(hit){const dmg=Math.max(1,Math.round(rndI(DM[0],DM[1])*(1-INV.armor())));hero.hp=Math.max(0,hero.hp-dmg);STAT.taken+=dmg;hero.hitT=.45;hero.wdir=heroDirTo(e.fx,e.fy);AUD.hit('flesh');if(k===0||!G)AUD.voice('pain');
   toast(`−${dmg} HP (${T.pl})`);log(`${T.pl} trafia: −${dmg} HP.`);hud();
   if(hero.hp<=0){lost=true;hero.deadT=0;toast('PORAŻKA');log('Ranger padła. Odśwież stronę (F5), by spróbować ponownie.');AUD.voice('death');}}
  else log(`${T.pl} pudłuje.`);};
 for(let k=0;k<T.shots;k++)setTimeout(()=>shoot(k),k*220+120);
 E.act=.7+T.shots*.22;
 alertAll();}
function stepEnemies(dt){
 for(const e of ENEMIES){if(e.flash>0)e.flash-=dt;if(e.hitT>0)e.hitT-=dt;if(e.atk){e.atk.t+=dt;e.atk.fire+=dt;if(e.atk.t>e.atk.life)e.atk=null;}if(!e.alive)e.dieT+=dt;}
 if(hero.hitT>0)hero.hitT-=dt;if(lost&&hero.deadT!=null)hero.deadT+=dt;
 if(hero.aimT>0){hero.aimT-=dt;if(hero.aimT<=0&&sel!=='aim')hero.aim=false;}
 for(let i=FX.length-1;i>=0;i--){FX[i].t-=dt;if(FX[i].t<=0)FX.splice(i,1);}
 const E=eTurn;if(!E)return;
 if(E.cur){const e=E.cur;if(e.moving){walkEnemy(e,E,dt);return;}
  if(E.act>0){E.act-=dt;return;}E.cur=null;E.wait=.25;return;}
 E.wait-=dt;if(E.wait>0)return;
 if(E.i>=E.q.length){eTurn=null;endEnemyTurn();return;}
 const e=E.q[E.i++];if(!e.alive)return;E.cur=e;enemyDecide(e,E);}
function drawFX(){for(const f of FX){const a=worldScreen(f.a[0],f.a[1]),b=worldScreen(f.b[0],f.b[1]);
  const al=Math.min(1,f.t/.1);const c1=f.hex?[.85,.5,1,al]:[1,.85,.45,al],c2=f.hex?[.6,.2,1,al*.35]:[1,.6,.2,al*.25];R.line([a[0],a[1]-58,b[0],b[1]-54],f.hex?3:2.2,c1);R.line([a[0],a[1]-58,b[0],b[1]-54],f.hex?9:5,c2);}}
const stepMul=()=>(hero.crouch?1.5:1)*WEATHER.mv;
function pathCost(p){return Math.ceil(p.length*stepMul());}
// all hexes reachable with the AP left (BFS on the hex graph)
let reach=new Map();
let reachKey='';
function calcReach(){const k=hero.c+','+hero.ap+','+hero.crouch+','+inv.length+','+WEATHER.id;if(k===reachKey)return;reachKey=k;reach=new Map([[hero.c,0]]);const q=[hero.c];const maxS=Math.floor(hero.ap/stepMul()+1e-9);
 while(q.length){const c=q.shift(),d=reach.get(c);if(d>=maxS)continue;for(const n of nbrs(c)){if(reach.has(n)||!passable(n))continue;reach.set(n,d+1);q.push(n);}}
 // cover props that can be reached this turn (nearest 8 get a label)
 const cand=new Map();for(const[c,d]of reach)for(const n of nbrs(c)){const o=cells[n].occ;if(o<0)continue;const ob=objs[o];if(!ob.cover||ob.gone)continue;if(!cand.has(ob)||cand.get(ob)>d)cand.set(ob,d);}
 coverShow=new Set([...cand].sort((a,b)=>a[1]-b[1]).slice(0,4).map(e=>e[0]));}
let heroOcc=[], coverShow=new Set(), rangePath=null, rangeKey='';

// ---------- HUD ----------
// DOM is only touched when a value really changes (set() compares with the last value) – hovering never rebuilds the HUD.
const _last=new Map();
function set(id,v,prop='innerHTML'){const k=id+prop;if(_last.get(k)===v)return;_last.set(k,v);const e=$(id);if(prop==='style.width')e.style.width=v;else e[prop]=v;}
function log(t){const d=document.createElement('div');d.textContent='› '+t;$('log').prepend(d);while($('log').children.length>6)$('log').lastChild.remove();}
let toastT=0;function toast(t){const e=$('toast');e.textContent=t;e.style.opacity=1;clearTimeout(toastT);toastT=setTimeout(()=>e.style.opacity=0,1400);}
let preview=0;
const segs=(n,full,pre=0)=>{let h='';for(let i=0;i<n;i++)h+=`<b class="${i<full-pre?'f':(i<full?'p':'')}"></b>`;return h;};
const LOOT_TOTAL=objs.filter(o=>o.loot).length;
const CHECKPOINT=RM?(()=>{const o=objs.find(o=>o.name.startsWith('bld_ratusz'));return o||null;})():objs.find(o=>o.name==='checkpoint');
// ---- skills (bottom bar) ----
const SK=[
 {id:'aim',ico:'aim',nm:'STRZAŁ CELOWANY',txt:'Kliknij wroga w zasięgu 10 heksów: precyzyjny strzał (5 AP). Szansa zależy od dystansu i osłony celu.',cost:'AP 5'},
 {id:'move',ico:'run',nm:'RUCH',txt:'Kliknij heks w zielonym zasięgu, by tam pójść.',cost:'1 AP / HEKS'},
 {id:'crouch',ico:'crouch',nm:'KUCNIJ',txt:'Ruch kosztuje ×1,5 AP, za to osłona daje +25%.',cost:'0 AP'},
 {id:'gren',ico:'grenade',nm:'GRANAT',txt:'Rzut granatem odłamkowym – wkrótce.',cost:'AP 4',mock:1},
 {id:'med',ico:'med',nm:'APTECZKA',txt:'Opatrz rany: +25 HP. Zużywa bandaż (znajdziesz je w łupie).',cost:'AP 2'},
 {id:'bino',ico:'bino',nm:'LORNETKA',txt:'Oddal widok i rozejrzyj się po okolicy. Kliknij ponownie, by wrócić.',cost:'0 AP'},
];
let sel='move', skHover=-1, bino=null;
{let h='';SK.forEach((k,i)=>{h+=`<button class="sk${k.mock?' mock':''}" data-i="${i}" title="${k.nm} (${i+1})"><span class="bx"><svg><use href="#i-${k.ico}"/></svg>${k.id==='med'?'<span class="ct" id="medN"></span>':''}</span><span class="nk">${i+1}</span></button>`;});
 $('sbar').innerHTML=h;
 for(const b of $('sbar').children){const i=+b.dataset.i;b.onclick=()=>useSkill(i);b.onmouseenter=()=>{skHover=i;hud();};b.onmouseleave=()=>{skHover=-1;hud();};}}
function useSkill(i){const k=SK[i];
 if(k.mock){toast('WKRÓTCE');log(`${k.nm}: jeszcze niedostępne.`);return;}
 if(k.id==='aim'){sel=sel==='aim'?'move':'aim';hero.aim=sel==='aim';}
 else if(k.id==='move'){sel='move';hero.aim=false;}
 else if(k.id==='crouch'){AUD.sfx('crouch');hero.crouch=!hero.crouch;log(hero.crouch?'Kucasz: ruch ×1,5 AP, osłona +25%.':'Wstajesz.');}
 else if(k.id==='med'){
  if(hero.med<1){toast('BRAK BANDAŻY');log('Nie masz bandaży – poszukaj porzuconego plecaka.');}
  else if(hero.hp>=100){toast('PEŁNE HP');}
  else if(hero.ap<2){toast('ZA MAŁO AP');}
  else{hero.ap-=2;hero.med--;const d=Math.min(25,100-hero.hp);hero.hp+=d;toast('+'+d+' HP');log(`Opatrunek: +${d} HP (−2 AP).`);}}
 else if(k.id==='bino'){if(bino){cam.z=bino.z;centerOn(hero.fx,hero.fy);bino=null;}else{bino={z:cam.z};cam.z=.4;centerOn(N/2,N/2);}}
 hud();}
// ---- objectives ----
function objectives(){
 const n=inv.length, all=n>=LOOT_TOTAL;
 const L=[[all?'done':'',RM?`Przeszukaj Rynek`:`Przeszukaj posterunek`,`${n}/${LOOT_TOTAL}`],[sawCheckpoint?'done':'',RM?'Zbadaj ratusz (Urząd Miasta)':'Sprawdź punkt kontrolny na drodze',''],
  ...(!RM?[[INV.count('crystal_map')>0||portalGo?'done':'','Znajdź niebieski kryształ w mapie Nowego Sącza','Portal do Rynku',0]]:[]),
  [trapHit?'fail':(all?'done':''),'(Opcjonalne) Omiń wszystkie sidła','',1]];
 if(ENEMIES.length){const k=ENEMIES.filter(e=>!e.alive).length;L.unshift([k===ENEMIES.length?'done':'','Wyeliminuj bandytów',`${k}/${ENEMIES.length}`]);}
 return L.map(([c,t,p,o])=>`<li class="${c}${o?' opt':''}"><i></i><span>${t}</span>${p?`<em>${p}</em>`:''}</li>`).join('');}
function gainXp(v){const l0=1+Math.floor(hero.xp/100);hero.xp+=v;const l1=1+Math.floor(hero.xp/100);if(l1>l0){toast('AWANS – POZIOM '+l1);log(`Awans na poziom ${l1}!`);}}
function checkCheckpoint(){if(!sawCheckpoint&&CHECKPOINT&&CHECKPOINT.cells.some(i=>hexDist(hero.c,i)<=2)){sawCheckpoint=true;gainXp(30);toast(RM?'CEL: RATUSZ':'CEL: PUNKT KONTROLNY');log(RM?'Ratusz zbadany – wnętrze zawalone, ale ktoś tu niedawno palił ognisko.':'Punkt kontrolny sprawdzony – pusto. Ktoś tu był niedawno.');}}
function hud(){
 if(!hero.moving)calcReach();
 const hp=hero.hp, ap=hero.ap;
 set('hpv',`${hp} / 100`);set('apv',`${ap} / ${hero.apMax}`);
 set('hpSeg',segs(10,Math.ceil(hp/10)));set('apSeg',segs(hero.apMax,ap,preview));
 set('tagHp',segs(10,Math.ceil(hp/10)));set('tagHpv',`${hp}/100`);set('tagApv',`${ap}/${hero.apMax}`+(hero.ow?' ◉':''));
 set('ppHp',hp+'%','style.width');set('tsHp',hp+'%','style.width');
 set('lvl','Poz. '+(1+Math.floor(hero.xp/100)));set('xpb',(hero.xp%100)+'%','style.width');
 set('turnTab','TURA '+turn);set('wx',WEATHER.html());$('wx').title=WEATHER.tip();$('wx').dataset.w=WEATHER.id;set('wxTxt',WEATHER.type.pl);
 set('objList',objectives());{const li=$('objList').children;let d=0;for(const x of li)if(x.classList.contains('done'))d++;set('objN',d+'/'+li.length);}
 set('foes',MISSION.foesHtml());$('tsMe').classList.toggle('dim',!!eTurn);
 {const w=hero.weapon;set('ammoV',`${hero.ammo[w]}/${MAG[w]} +${hero.res[w]}`);set('ammoSeg',segs(MAG[w],hero.ammo[w]));
  set('reloadN',`${hero.ammo[w]}/${MAG[w]}`);$('bOw').classList.toggle('on',hero.ow);$('bRel').classList.toggle('na',hero.ammo[w]>=MAG[w]||hero.res[w]<=0);}
 MISSION.check();
 set('invN',`${inv.length}/${LOOT_TOTAL}`);
 let ih='';for(let i=0;i<LOOT_TOTAL;i++){const n=inv[i];ih+=n?`<div class="it" title="${LOOTTXT[n]||n}"><img src="assets/props/${n}_NW.webp?v=${VERSION}" alt=""></div>`:'<div class="it e"></div>';}set('items',ih);
 // skill bar
 const on={aim:sel==='aim',move:sel==='move',crouch:hero.crouch,bino:!!bino};
 for(const b of $('sbar').children){const k=SK[+b.dataset.i];b.classList.toggle('on',!!on[k.id]);if(k.id==='med')b.classList.toggle('na',hero.med<1);}
 set('medN',hero.med?'×'+hero.med:'');
 const k=SK[skHover>=0?skHover:SK.findIndex(s=>s.id===sel)];
 set('sdName',k.nm);set('sdTxt',k.txt);set('sdCost',k.cost);$('sdIco').firstElementChild.setAttribute('href','#i-'+k.ico);
 $('oGrid').checked=showGrid;
}
// best cover next to a hex: {o, lv(1|2), pct}
function coverAt(c){let best=null;for(const n of nbrs(c)){const o=cells[n].occ;if(o<0)continue;const ob=objs[o];if(!ob.cover||ob.gone)continue;if(!best||ob.cover>best.lv)best={o:ob,lv:ob.cover};}
 if(best)best.pct=Math.min(75,(best.lv===2?50:25)+(hero.crouch?25:0));return best;}
const coverNear=c=>{const b=coverAt(c);return b&&b.o;};
const nextTo=(c,o)=>o.cells.some(i=>hexDist(c,i)<=1);

// ---- hex hint next to the hovered hex ----
const ICO=n=>`<svg><use href="#i-${n}"/></svg>`;
let tipAt=null;
function setTip(){
 const e=$('htip'); let h='';
 if(hoverEn&&hoverEn.alive){const d=hexDist(hero.c,hoverEn.c),ch=chanceToHit(d,enemyCover(hoverEn)),far=d>WPN[hero.weapon].range,low=hero.ap<WPN[hero.weapon].ap;
  h=`<div class="b${far||low?' bad':''}">${far?'ZA DALEKO':low?'ZA MAŁO AP':'STRZAŁ'}<span class="n">${WPN[hero.weapon].ap} AP</span></div><div class="b s"><small>${ETYPES[hoverEn.t].pl} · szansa ${ch}%</small></div>`;
  set('htip',h);e.style.display='flex';tipAt=[hoverEn.fx,hoverEn.fy];return;}
 const o=hoverObj>=0?objs[hoverObj]:null;
 if(o&&o.loot)h+=`<div class="b">${ICO('bag')}${o.opened?'OTWÓRZ':'PRZESZUKAJ'}<span class="n">${o.opened?'0':'1'} AP</span></div><div class="b s"><small>${o.pl}</small></div>`;
 else if(o)h+=`<div class="b s"><small>${o.pl}</small>${o.cover?`<small style="color:var(--yel)">· osłona ${o.cover===2?'wysoka':'średnia'}</small>`:''}</div>`;
 if(hoverPath&&!(o&&o.loot)){const c=pathCost(hoverPath),bad=c>hero.ap;h=`<div class="b${bad?' bad':''}">${bad?'ZA MAŁO AP':'RUCH'}<span class="n">${c} AP</span></div>`+h;}
 if(hover!==null&&hoverPath){const cv=coverAt(hover);if(cv)h+=`<div class="b s ${cv.lv===2?'hi':'md'}">${ICO('shield')}OSŁONA (${cv.pct}%)</div>`;}
 set('htip',h);e.style.display=h?'flex':'none';
 tipAt=h?(hover!==null?[cells[hover].x,cells[hover].y]:null):null;
 if(h&&!tipAt&&o)tipAt=[o.cx,o.cy];
}

// ---------- input ----------
let hover=null, hoverPath=null, hoverPoly=null, hoverObj=-1, hoverEn=null;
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
const up=e=>{ptrs.delete(e.pointerId);if(e.pointerType!=='mouse')setTimeout(()=>{if(!hoverPath){hoverObj=-1;setTip();}},1200);if(ptrs.size<2)pinch=null;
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
 hoverEn=enemyAtScreen(wx,wy);
 if(hoverEn&&!eTurn&&!lost){hover=null;hoverPath=null;hoverPoly=null;preview=0;setTip();hud();return;}
 let h=screenToCell(sx,sy);
 if(hoverObj>=0&&objs[hoverObj].loot){const o=objs[hoverObj];if(nextTo(hero.c,o))h=hero.c;else{const t=adjFree(o);if(t>=0)h=t;}}
 if(h<0){hover=null;hoverPath=null;hoverPoly=null;preview=0;setTip();hud();return;}
 hover=h;
 hoverPath=(hero.moving)?null:findPath(hero.c,h);if(hoverPath&&!hoverPath.length)hoverPath=null;
 hoverPoly=hoverPath?smoothPath(hoverPath):null;
 preview=hoverPath?Math.min(hero.ap,pathCost(hoverPath)):0;setTip();hud();
}
function adjFree(o){let best=-1,bd=1e9;for(const c of o.cells)for(const n of nbrs(c)){if(!passable(n))continue;const p=findPath(hero.c,n);const d=n===hero.c?0:(p?p.length:1e6)+hexDist(n,hero.c)*1e-3;if(d<bd){bd=d;best=n;}}return best;}
function click(){
 if(hero.moving||eTurn||lost)return;
 if(TARGETING.on&&!hoverEn){TARGETING.close();return;}
 if(hoverEn){TARGETING.open(hoverEn);return;}
 if(hoverObj>=0&&objs[hoverObj].loot){const o=objs[hoverObj];
  if(nextTo(hero.c,o)){pickup(hoverObj);return;}
  pendingLoot=hoverObj;}
 else pendingLoot=-1;
 if(hover===null||!hoverPath||!hoverPath.length){if(hover!==null&&!passable(hover))log('Tam nie przejdziesz.');return;}
 const cost=pathCost(hoverPath);
 if(cost>hero.ap){toast('ZA MAŁO AP');log(`Ruch kosztuje ${cost} AP, masz ${hero.ap}. Zakończ turę.`);pendingLoot=-1;return;}
 hero.ap-=cost;hero.path=hoverPath.slice();startWalk();hero.moving=true;hero.aim=false;if(sel==='aim')sel='move';hoverPath=null;hoverPoly=null;preview=0;setTip();hud();
}
function pickup(i){const o=objs[i];
 if(!o.opened){
  if(hero.ap<1){toast('ZA MAŁO AP');return;}
  AUD.sfx('loot');hero.ap-=1;o.opened=true;inv.push(o.name);gainXp(20);log(`Przeszukujesz: ${o.pl} (−1 AP)`);
  if(inv.length===LOOT_TOTAL)setTimeout(()=>{toast('TEREN PRZESZUKANY');log('Cały łup zebrany.');},900);}
 INV.openContainer(o,()=>{dropShadowChunks(o);o.gone=true;for(const c of o.cells)cells[c].occ=-1;toast('KONTENER PUSTY');});
 hoverObj=-1;setTip();hud();
}
function endTurn(){if(eTurn||lost||hero.moving)return;if(hero.ow)hero.ap=0;WEATHER.fx.resolve();if(lost)return;AUD.sfx('turn');if(ENEMIES.some(e=>e.alive))startEnemyTurn();else endEnemyTurn();}
function rotate(d){const cx=hero.fx,cy=hero.fy;rot=(rot+d+4)%4;buildGround();centerOn(cx,cy);hoverPath=null;hoverPoly=null;setTip();}
function setCrouch(v){hero.crouch=v;hud();}
addEventListener('keydown',e=>{
 const k=e.key.toLowerCase();
 if(k==='q')rotate(-1);else if(k==='e')rotate(1);
 else if(k==='c')useSkill(2);
 else if(k==='f')useSkill(0);
 else if(k>='1'&&k<='6')useSkill(+k-1);
 else if(k==='escape'){TARGETING.close();$('menu').classList.remove('on');$('bSet').classList.remove('on');}
 else if(k==='g'){showGrid=!showGrid;hud();}
 else if(k===' '){centerOn(hero.fx,hero.fy);e.preventDefault();}
 else if(k==='enter'){if(TARGETING.on)TARGETING.confirm();else endTurn();}
 else if(k==='x')cycleWeapon();
 else if(k==='r')reload();
 else if(k==='v')overwatch();
 else if(k==='t'){setEnv(envI+1);toast(ENVS[envI].pl);}
 else if(k==='n')WEATHER.cycle();
 else if(k==='l'){lightOn=!lightOn;$('oLit').checked=lightOn;localStorage.setItem('ash_lit',lightOn?1:0);toast(lightOn?'ŚWIATŁO DYNAMICZNE':'BEZ OŚWIETLENIA');}
 const s=30/cam.z; if(k==='arrowleft'||k==='a')cam.x-=s; if(k==='arrowright'||k==='d')cam.x+=s; if(k==='arrowup'||k==='w')cam.y-=s; if(k==='arrowdown'||k==='s')cam.y+=s;
});
$('bRotL').onclick=()=>rotate(-1);$('bRotR').onclick=()=>rotate(1);
$('bSet').onclick=()=>{$('menu').classList.toggle('on');$('bSet').classList.toggle('on');};
$('oGrid').onchange=e=>{showGrid=e.target.checked;};$('oCov').onchange=e=>{showCov=e.target.checked;};$('oAsh').onchange=e=>{showAsh=e.target.checked;};
$('verTxt').textContent='DEMO v'+VERSION+(R&&R.HDR?' · WEBGL2 HDR':' · WEBGL2');
// ---- audio: unlock on first gesture, mixer in settings menu, UI click sound ----
for(const ev of ['pointerdown','keydown'])addEventListener(ev,()=>AUD.unlock(),{once:false,passive:true});
document.addEventListener('pointerdown',e=>{if(e.target.closest&&e.target.closest('button'))AUD.sfx('click');},true);
for(const ch of ['master','music','sfx','amb']){const el=$('v_'+ch);el.value=Math.round(AUD.state[ch]*100);el.oninput=()=>AUD.setVol(ch,el.value/100);}
$('oMute').checked=AUD.state.mute;$('oMute').onchange=e=>AUD.setMute(e.target.checked);
$('bCenter').onclick=()=>centerOn(hero.fx,hero.fy);
$('bEnd').onclick=endTurn;$('bRel').onclick=reload;$('bOw').onclick=overwatch;

// ---------- particles (falling ash) ----------
const ash=[];for(let i=0;i<120;i++)ash.push({x:Math.random(),y:Math.random(),s:.3+Math.random()*1.2,v:.008+Math.random()*.02,w:Math.random()*6});

// ---------- overlay helpers ----------
var COVL={};
function buildCoverLabels(){ // small "shield + OSŁONA (WYSOKA)" tags, rendered once at device resolution
 for(const lv of[1,2]){const txt=lv===2?'OSŁONA (WYSOKA)':'OSŁONA (ŚREDNIA)';const d=DPR,fs=12;
  const m=mk(1,1).getContext('2d');m.font=`500 ${fs}px Oswald,sans-serif`;const tw=Math.ceil(m.measureText(txt).width);
  const w=tw+34,h=22,c=mk(w*d,h*d),g=c.getContext('2d');g.scale(d,d);
  g.fillStyle='rgba(20,18,16,.9)';g.fillRect(0,0,w,h);g.strokeStyle='#6a6158';g.lineWidth=1;g.strokeRect(.5,.5,w-1,h-1);
  g.fillStyle=lv===2?'#a7e06a':'#e8b53a';g.fillRect(0,0,2,h);
  g.save();g.translate(8,4);g.scale(14/24,14/24);g.fill(new Path2D('M12 1.5l8.5 3.2v6.1c0 5.3-3.6 9.9-8.5 11.7C7.1 20.7 3.5 16.1 3.5 10.8V4.7z'));g.restore();
  g.font=`500 ${fs}px Oswald,sans-serif`;g.fillStyle='#ece4d4';g.textBaseline='middle';g.fillText(txt,26,h/2+1);
  COVL[lv]={c,w,h};}}
let _tagT='',_tipT='',tagXY=[-1e4,-1e4];
function placeUI(){ // DOM overlays that follow the map: name tag over the Ranger, hint next to the hovered hex
 const tag=$('tag');const[s,t]=worldScreen(hero.fx,hero.fy);
 const x=Math.round((s-cam.x)*cam.z+W/2), y=Math.round((t-cam.y)*cam.z+H/2-(hero.crouch?84:122)*cam.z-8);
 tagXY=[x,y];const tt=`translate3d(${x}px,${y}px,0) translate(-50%,-100%)`;if(tt!==_tagT){tag.style.transform=tt;_tagT=tt;}
 for(const e of ENEMIES){if(!e.alive)continue;const[s,t]=worldScreen(e.fx,e.fy),f=ETYPES[e.t].h;
  const x=Math.round((s-cam.x)*cam.z+W/2),y=Math.round((t-cam.y)*cam.z+H/2-(f+12)*cam.z-8-26*cam.z),v=`translate3d(${x}px,${y}px,0) translate(-50%,-100%)`;
  if(e.elT!==v){e.el.style.transform=v;e.elT=v;}const vis=x>350&&x<W-20&&y>30&&!(x>930&&y<230)&&y<H-120?1:0;if(e.elD!==vis){e.el.style.display=vis?'block':'none';e.elD=vis;}eHud(e);}
 if(tipAt){const[a,b]=worldScreen(tipAt[0],tipAt[1]);const tx=Math.round((a-cam.x)*cam.z+W/2+34*cam.z+10),ty=Math.round((b-cam.y)*cam.z+H/2-22);
  const v=`translate3d(${tx}px,${ty}px,0) translate(0,-50%)`;if(v!==_tipT){$('htip').style.transform=v;_tipT=v;}}
}
// ---------- frame ----------
let last=performance.now(), T=0;
// smooth the hex-centre path (Chaikin, 2 passes) so the walk doesn't zig-zag between hex centres
function smoothPath(path){let p=[[hero.fx,hero.fy],...path.map(i=>[cells[i].x,cells[i].y])];
 for(let k=0;k<2&&p.length>2;k++){const q=[p[0]];for(let i=0;i<p.length-1;i++){const[a,b]=p[i],[c,d]=p[i+1];if(i>0)q.push([a*.75+c*.25,b*.75+d*.25]);if(i<p.length-2)q.push([a*.25+c*.75,b*.25+d*.75]);}q.push(p[p.length-1]);p=q;}
 return p;}
function startWalk(){hero.poly=smoothPath(hero.path).slice(1);hero.pi=0;}
function aheadPoint(L){let x=hero.fx,y=hero.fy;for(let i=hero.pi;i<hero.poly.length;i++){const[px,py]=hero.poly[i];const d=Math.hypot(px-x,py-y);if(d>=L)return[x+(px-x)/d*L,y+(py-y)/d*L];L-=d;x=px;y=py;}return[x,y];}
// ---------- footprints ----------
// Prints live in world coords (fixed to the ground, correct under camera rotation) and fade with the distance
// the Ranger has walked since they were made (hero.dist), not with time.
const PRINTS=[];let printD=0,printSide=1;
function addPrint(x,y,ang,small){const k=small?.7:1.35,c=Math.cos(ang),s=Math.sin(ang),px=-s,py=c;
 const off=.085*k*printSide;PRINTS.push({x:x+px*off,y:y+py*off,c,s,k,d:hero.dist});printSide=-printSide;}
function stepPrints(x0,y0){const dx=hero.fx-x0,dy=hero.fy-y0;if(dx*dx+dy*dy<1e-8)return;const ang=Math.atan2(dy,dx),stride=hero.crouch?.34:.52;
 if(printD===0)printD=hero.dist;
 while(hero.dist-printD>=stride){printD+=stride;addPrint(hero.fx,hero.fy,ang,hero.crouch);}
 while(PRINTS.length&&hero.dist-PRINTS[0].d>=TRAIL_LEN)PRINTS.shift();}
const SOLE=[],HEEL=[];for(let i=0;i<10;i++){const a=i/10*Math.PI*2;SOLE.push([.04+Math.cos(a)*.115,Math.sin(a)*.062*(1+.25*Math.cos(a))]);HEEL.push([-.115+Math.cos(a)*.045,Math.sin(a)*.04]);}
function printPts(p,sh){const o=[];for(const[u,v]of sh){const lx=u*p.k,ly=v*p.k,wx=p.x+lx*p.c-ly*p.s,wy=p.y+lx*p.s+ly*p.c,[a,b]=worldScreen(wx,wy);o.push(a,b);}return o;}
function drawPrints(){const sn=WEATHER.fx.state.snowAcc,sd=WEATHER.vis.sand,wt=WEATHER.fx.state.wet;
 TRAIL_LEN=11*(1+sn*3+(WEATHER.id==='sand'?1.2:0))*(1-.35*wt); // w śniegu i piasku ślady zostają dłużej, w błocie rozmywa je deszcz
 const col=sn>.15?[.46,.5,.58]:[.1,.07,.045],ba=sn>.15?.65:.85;
 for(const p of PRINTS){const f=1-(hero.dist-p.d)/TRAIL_LEN;if(f<=0)continue;const a=ba*f*f*(3-2*f);
 R.fill(printPts(p,SOLE),[col[0],col[1],col[2],a]);R.fill(printPts(p,HEEL),[col[0],col[1],col[2],a]);}}
function step(dt){
 T+=dt;
 stepEnemies(dt);if(hero.shoot){hero.shoot.t+=dt;if(hero.shoot.t>.7)hero.shoot=null;}
 if(hero.moving){
  // follow the smoothed polyline; hex cells are tracked as we pass through them
  const sp=(hero.crouch?2.0:3.3)*dt; let left=sp;const px0=hero.fx,py0=hero.fy;
  while(left>0&&hero.pi<hero.poly.length){const[tx,ty]=hero.poly[hero.pi];const dx=tx-hero.fx,dy=ty-hero.fy,d=Math.hypot(dx,dy);
   if(d<=left){hero.fx=tx;hero.fy=ty;left-=d;hero.pi++;}else{hero.fx+=dx/d*left;hero.fy+=dy/d*left;left=0;}}
  hero.dist+=sp-left;stepPrints(px0,py0);AUD.stepDist(sp-left,hero.crouch);
  // enter cells along the way (path order), traps stop the walk
  while(hero.path.length){const nc=hero.path[0];if(Math.hypot(cells[nc].x-hero.fx,cells[nc].y-hero.fy)>0.55&&hero.pi<hero.poly.length)break;
   hero.c=nc;hero.path.shift();
   const o=cells[nc].occ; if(o>=0&&objs[o].trap&&!objs[o].sprung){objs[o].sprung=true;hero.hp=Math.max(1,hero.hp-15);hero.path=[];hero.poly=[[cells[nc].x,cells[nc].y]];hero.pi=0;AUD.hit('flesh');AUD.voice('pain');toast('SIDŁA! −15 HP');log('Wdepnęłaś w sidła. −15 HP.');trapHit=true;hud();}
   checkCheckpoint();checkPortal();}
  // facing: heading towards a point ~0.9 units ahead on the polyline, with hysteresis so the 8-way sprite doesn't flicker
  const ah=aheadPoint(1.4); const a=worldScreen(hero.fx,hero.fy),bb=worldScreen(ah[0],ah[1]); const sdx=bb[0]-a[0], sdy=(bb[1]-a[1])*2;
  if(Math.hypot(sdx,sdy)>2){ if(Math.abs(sdx)>0.01)hero.face=sdx>0?1:-1;
   const ang=Math.atan2(sdy,sdx), cur=WDIRS.indexOf(hero.wdir)*Math.PI/4; let diff=Math.abs(((ang-cur)%(2*Math.PI)+3*Math.PI)%(2*Math.PI)-Math.PI);
   if(diff>Math.PI/8+0.17)hero.wdir=WDIRS[((Math.round(ang/(Math.PI/4))%8)+8)%8];}
  if(hero.pi>=hero.poly.length){hero.moving=false;hero.c=hero.path.length?hero.path[hero.path.length-1]:hero.c;hero.path=[];
    hero.fx=cells[hero.c].x;hero.fy=cells[hero.c].y;
    if(pendingLoot>=0){const i=pendingLoot;pendingLoot=-1;const o=objs[i];if(nextTo(hero.c,o))pickup(i);}
    hud();const c=coverAt(hero.c); if(c)log(`Osłona: ${c.o.pl} – ${c.pct}%.`);}
  hero.bob+=dt*(hero.crouch?8:11);
  // camera follow softly
  const[sx,sy]=worldScreen(hero.fx,hero.fy);cam.x+=(sx-cam.x)*Math.min(1,dt*2.5);cam.y+=(sy-cam.y)*Math.min(1,dt*2.5);
 }
 AUD.update(dt,hero.fx,hero.fy,objs);WEATHER.update(dt);
 for(const p of ash){p.y+=p.v*dt*6;p.x+=Math.sin(T*.6+p.w)*0.0006+WEATHER.windV*dt*.03;if(p.x>1)p.x=0;if(p.y>1){p.y=0;p.x=Math.random();}}
}
// hex outline around a world point, projected through the current camera rotation
// ---------- lighting ----------
// Day presets: ambient + sun colour for the WebGL lighting, plus fog / bloom / grade for the post pass.
const ENVS=[
 {pl:'ZŁOTA GODZINA',hl:.22,amb:[.6,.57,.55],sun:[.4,.31,.21],pts:1,fog:.2,fogC:[.42,.36,.3],bloom:.6,bloomThr:.72,gradA:[1,.745,.45],gradB:[.157,.118,.137],gradK:1,vig:.7,shK:.88},
 {pl:'DZIEŃ',hl:.1,amb:[.64,.63,.61],sun:[.4,.38,.34],pts:.45,fog:.1,fogC:[.5,.47,.42],bloom:.35,bloomThr:.8,gradA:[1,.85,.65],gradB:[.2,.18,.2],gradK:.55,vig:.6,shK:.86},
 {pl:'ZMIERZCH',hl:.5,amb:[.34,.32,.4],sun:[.4,.22,.13],pts:1.35,fog:.2,fogC:[.24,.19,.23],bloom:.8,bloomThr:.6,gradA:[1,.6,.36],gradB:[.09,.08,.14],gradK:1,vig:.75,shK:.9},
 {pl:'NOC',hl:.95,amb:[.2,.23,.35],sun:[.12,.16,.28],pts:1.7,fog:.18,fogC:[.09,.1,.15],bloom:.95,bloomThr:.5,gradA:[.45,.52,.7],gradB:[.04,.045,.08],gradK:.4,vig:.72,shK:.8},
];
let envI=+(localStorage.getItem('ash_env')||0)%ENVS.length, fxOn=localStorage.getItem('ash_fx')!=='0', lightOn=localStorage.getItem('ash_lit')!=='0';
function curEnv(){const e=Object.assign({},ENVS[envI]);
 // direction towards the sun in light space (x right, y towards camera ×2, z up): opposite of where shadows fall
 const U=sunVec();let hx=-U[0],hy=-U[1]*2;const l=Math.hypot(hx,hy)||1;const el=Math.atan(1/SUN.len);
 e.sunD=[hx/l*Math.cos(el),hy/l*Math.cos(el),Math.sin(el)];
 if(!lightOn){e.amb=[1,1,1];e.sun=[0,0,0];e.pts=0;}
 return WEATHER.env(e);}
// local lights: campfire, oil lamp, floodlights from props + the lit trailer window (world position, height in px)
const LDEF={fire:{c:[1,.52,.2],i:1.7,r:360,h:16,g:84},lamp:{c:[1,.7,.36],i:1.15,r:170,h:20,g:34},flood:{c:[.86,.92,1],i:1.25,r:380,h:0,g:44},window:{c:[1,.7,.38],i:.95,r:220,h:30,g:46},portal:{c:[.45,.8,1],i:1.2,r:300,h:26,g:0},crystal:{c:[.45,.8,1],i:.85,r:180,h:14,g:30},hero:{c:[1,.86,.66],i:1,r:210,h:46,g:0}};
const EXTRA_LIGHTS=RM?[]:[{k:'window',x:26.3,y:6.1}];
function sceneLights(e){const L=[];
 if(e.hl>0){const d=LDEF.hero,[s,t]=worldScreen(hero.fx,hero.fy);L.push({k:'hero',x:s,y:t,h:d.h,r:d.r,c:d.c,i:d.i*e.hl,g:0});} // soft fill so the Ranger never sinks into the dark
 const add=(k,x,y,h,f=1)=>{const d=LDEF[k];const[s,t]=worldScreen(x,y);L.push({k,x:s,y:t,h:h||d.h,r:d.r*(f>1?1:1),c:d.c,i:d.i*e.pts*f,g:d.g*f});};
 for(const o of objs){if(!o.light||o.gone)continue;
  if(o.light==='fire'){const f=.82+.12*Math.sin(T*13)*Math.sin(T*7.3)+.06*Math.sin(T*23.7);add('fire',o.cx,o.cy,0,f);}
  else if(o.light==='crystal'){add('crystal',o.cx,o.cy,0,.9+.1*Math.sin(T*3));}
  else if(o.light==='lamp'){add('lamp',o.cx,o.cy,0,.93+.07*Math.sin(T*9+o.x));}
  else{const r=propRect(o);add('flood',o.cx,o.cy,r?r.h*.78:70);}}
 for(const l of EXTRA_LIGHTS)add(l.k,l.x,l.y);
 for(const l of WEATHER.fx.lights())L.unshift(l);
 if(PORTAL){const pc=cells[PORTAL.c];add('portal',pc.x,pc.y,0,portalOpen()?.85+.15*Math.sin(T*2.4):.2);}
 return L;}

// ---------- overlays (WebGL vector lines) ----------
const C=(h,a=1)=>[parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255,a];
function hexPts(x,y,grow=1){const p=[];for(const[dx,dy]of HCORN){const[s,t]=worldScreen(x+dx*grow,y+dy*grow);p.push(s,t);}return p;}
const cellPts=(i,grow)=>hexPts(cells[i].x,cells[i].y,grow);
function ellPts(s,t,rx,ry,k=36){const p=[];for(let i=0;i<k;i++){const a=i/k*Math.PI*2;p.push(s+Math.cos(a)*rx,t+Math.sin(a)*ry);}return p;}
// chain loose edge segments [ax,ay,bx,by] into polylines (so semi-transparent strokes don't double up at corners)
function chain(segs){const key=(x,y)=>Math.round(x*4)+','+Math.round(y*4);const at=new Map(),used=new Uint8Array(segs.length),out=[];
 segs.forEach((g,i)=>{for(const k of[key(g[0],g[1]),key(g[2],g[3])]){if(!at.has(k))at.set(k,[]);at.get(k).push(i);}});
 for(let i=0;i<segs.length;i++){if(used[i])continue;used[i]=1;const p=[segs[i][0],segs[i][1],segs[i][2],segs[i][3]];
  for(let dir=0;dir<2;dir++){for(;;){const ex=dir?p[0]:p[p.length-2],ey=dir?p[1]:p[p.length-1];const nx=(at.get(key(ex,ey))||[]).find(j=>!used[j]);if(nx===undefined)break;used[nx]=1;
    const g=segs[nx];const fw=key(g[0],g[1])===key(ex,ey);const qx=fw?g[2]:g[0],qy=fw?g[3]:g[1];if(dir)p.unshift(qx,qy);else p.push(qx,qy);}}
  const closed=p.length>6&&key(p[0],p[1])===key(p[p.length-2],p[p.length-1]);if(closed)p.length-=2;out.push({p,closed});}
 return out;}
let rangeLines=null;

let fpsT=0,fpsN=0,fps=0,slowT=0,cpuMs=0;
function draw(){
 const env=curEnv(), lights=lightOn?sceneLights(env):[];
 R.begin({cam:[cam.x,cam.y],z:cam.z,view:[W,H],dpr:DPR,T},env,lights);
 drawGround();
 // live shadow: only the Ranger (props and loot are baked into the ground chunks)
 heroShadow(sunVec());
 {const U=sunVec();for(const e of ENEMIES)if(e.alive)enemyShadow(e,U);}
 // grid
 if(showGrid){for(let i=0;i<cells.length;i++){if(!passable(i))continue;R.line(cellPts(i,.97),1,[.88,.84,.76,.2],{closed:1});}}
 drawPrints();WEATHER.fx.ground(R,{W,H,z:cam.z,cx:cam.x,cy:cam.y});
 // AP range: every hex reachable this turn – green outline like the concept (soft glow band + dashed line)
 if(!hero.moving&&reach.size>1){
  const rk=reachKey+'|'+rot;if(rk!==rangeKey){rangeKey=rk;const segs=[];
   for(const i of reach.keys()){const c=cells[i];for(let e=0;e<6;e++){if(reach.has(c.edge[e]))continue;
    const[a,b]=HCORN[e],[d,f]=HCORN[(e+1)%6];const A=worldScreen(c.x+a,c.y+b),B=worldScreen(c.x+d,c.y+f);segs.push([A[0],A[1],B[0],B[1]]);}}
   rangeLines=chain(segs);}
  for(const l of rangeLines)R.line(l.p,5,[.118,.196,.059,.5],{closed:l.closed});
  for(const l of rangeLines)R.line(l.p,2,[.647,.922,.412,.95],{closed:l.closed,dash:[9,5]});}
 // planned path: dashed yellow line along the smoothed route + target hex marker
 if(!hero.moving&&hoverPath&&hoverPoly){
  const ok=pathCost(hoverPath)<=hero.ap, col=ok?C('#f2c23a'):C('#e2503a');
  const pp=[];for(const[x,y]of hoverPoly){const[s,t]=worldScreen(x,y);pp.push(s,t);}
  R.line(pp,5.5,[0,0,0,.5]);R.line(pp,3,col,{dash:[11,8],offset:-T*28,nocap:1});
  const li=hoverPath[hoverPath.length-1],c=cells[li];
  const hx=cellPts(li,.92);R.fill(hx,ok?[.95,.76,.23,.22]:[.89,.31,.23,.22]);R.line(hx,1.6,col,{closed:1});
  // corner brackets
  const g=1.08+.04*Math.sin(T*4);
  for(let i=0;i<6;i++){const P0=worldScreen(c.x+HCORN[i][0]*g,c.y+HCORN[i][1]*g);
   for(const j of[(i+1)%6,(i+5)%6]){const P1=worldScreen(c.x+HCORN[j][0]*g,c.y+HCORN[j][1]*g);R.line([P0[0],P0[1],P0[0]+(P1[0]-P0[0])*.22,P0[1]+(P1[1]-P0[1])*.22],2.4,col);}}
  // crosshair
  const[s,t]=worldScreen(c.x,c.y);R.line(ellPts(s,t,9,4.5,24),1.6,col,{closed:1});R.line([s-16,t,s+16,t],1.6,col);R.line([s,t-8,s,t+8],1.6,col);
 } else if(hover!==null&&!hero.moving){R.line(cellPts(hover,.95),1.5,[.94,.86,.75,.35],{closed:1});}
 drawPortal();
 // hero base ring
 {const p=hexPts(hero.fx,hero.fy,.88);R.fill(p,[.5,.75,.28,.12]);R.line(p,2.2,[.647,.922,.412,.9],{closed:1});}
 // sprites, depth-sorted
 const list=[];
 for(const o of objs){if(o.gone)continue;const c=rotC(o.cx,o.cy);o._depth=c[0]+c[1]-(o.trap?50:0);list.push(o);}
 list.sort((a,b)=>a._depth-b._depth);
 // The Ranger is placed by footprint, not by centre depth: after every nearby prop she stands in front of
 // (big props like cars span several hexes, their centre depth is misleading). Props drawn after her that overlap
 // her sprite mean she is hidden – then an x-ray silhouette is drawn on top so she never disappears.
 const HF=heroFrame(), hc=rotC(hero.fx,hero.fy); let at=0; heroOcc=[];
 if(HF){const hb=[HF.x0+HF.w*.2,HF.y0+HF.h*.1,HF.x0+HF.w*.8,HF.y0+HF.h];
  const ov=r=>r&&r.x0<hb[2]&&r.x0+r.w>hb[0]&&r.y0<hb[3]&&r.by>hb[1];
  for(let i=0;i<list.length;i++){const o=list[i];if(o.trap||Math.abs(o.cx-hero.fx)+Math.abs(o.cy-hero.fy)>o.fp*2+4)continue;
   const r=propRect(o);if(!ov(r))continue;
   const A=rotC(o.x,o.y),B=rotC(o.x+o.fp,o.y+o.fp),rx1=o.fp===1?rotC(o.cx,o.cy)[0]+.5:Math.max(A[0],B[0]),ry1=o.fp===1?rotC(o.cx,o.cy)[1]+.5:Math.max(A[1],B[1]);
   if(hc[0]>=rx1-.02||hc[1]>=ry1-.02)at=i+1;else heroOcc.push(o);}
  heroOcc=heroOcc.filter(o=>list.indexOf(o)>=at);}
 list.splice(at,0,{hero:1});
 for(const e of ENEMIES){const c=rotC(e.fx,e.fy),d=c[0]+c[1]-(e.alive?0:.6);let i=0;while(i<list.length&&!(list[i]._depth!==undefined&&list[i]._depth>d))i++;list.splice(i,0,{en:e,_depth:d});}
 const covL=[], occ=new Set(heroOcc);
 for(const o of list){
  if(o.en){drawEnemy(o.en);continue;}
  if(o.hero){drawHero();continue;}
  const vi=o.name.startsWith('bush')?0:(o.dir+rot)%4; const key=o.name+'_'+(o.name.startsWith('bush')?'NW':DIRS[vi]); const img=IM[key];
  if(!img||!img.complete||!img.naturalWidth)continue;
  const c=rotC(o.cx,o.cy);const[s,t]=iso(c[0],c[1]);
  const w=o.fp*TW*o.k, h=w*img.naturalHeight/img.naturalWidth;
  const by=t+o.fp*TH/2*(o.bk||0.82); const x0=s-w/2,y0=by-h;
  if(occ.has(o))R.stencil(1);
  R.rect(img,0,0,img.naturalWidth,img.naturalHeight,x0,y0,w,h,{foot:[s,by],lit:1});
  if(occ.has(o))R.stencil(0);
  o._img=img;o._bb=[x0,y0,x0+w,by];WEATHER.fx.propFx(R,o,s,by,x0,y0,w,h);
  if(o.loot&&!o.gone){const pulse=.5+.5*Math.sin(T*3+o.x);R.line(ellPts(s,t,TW*.42,TH*.42),2,[.91,.63,.29,.35+.35*pulse],{closed:1});}
  if(o.cover&&coverShow.has(o))covL.push([o,s,by]);
 }
 if(heroOcc.length)heroXray();
 // cover edges (yellow/black hazard stripes) for the hero's hex and the hovered hex
 if(!hero.moving){const hz=[hero.c];if(hover!==null&&hoverPath)hz.push(hover);
  for(const ci of hz){const c=cells[ci];for(let e=0;e<6;e++){const n=c.edge[e];if(n<0)continue;const o=cells[n].occ;if(o<0||!objs[o].cover||objs[o].gone)continue;
   const[a,b]=HCORN[e],[d,f]=HCORN[(e+1)%6];const A=worldScreen(c.x+a*.9,c.y+b*.9),B=worldScreen(c.x+d*.9,c.y+f*.9);
   R.line([A[0],A[1],B[0],B[1]],6,[1,1,1,.9],{pattern:1,nocap:1});}}}
 // light sources glow (additive → feeds the bloom)
 if(lightOn){R.blend(true);
  for(const l of lights){const g=l.g,k=env.pts>.6?1:.6;R.rect(R.GLOW,0,0,128,128,l.x-g,l.y-l.h-g*.75,g*2,g*1.5,{tint:[l.c[0]*.55*k*Math.min(1.4,l.i),l.c[1]*.55*k*Math.min(1.4,l.i),l.c[2]*.55*k*Math.min(1.4,l.i),1],bump:0});}
  R.blend(false);}
 // falling ash (screen space)
 if(showAsh){const z=cam.z;for(const p of ash){const x=(p.x*W-W/2)/z+cam.x,y=(p.y*H-H/2)/z+cam.y,r=p.s*1.4/z;R.rect(R.DOT,0,0,16,16,x-r,y-r,r*2,r*2,{tint:[.84,.8,.75,.55],bump:0});}}
 WEATHER.draw(R,{W,H,z:cam.z,cx:cam.x,cy:cam.y});
 drawFX();
 R.post(fxOn);
 // cover labels (pre-rendered bitmaps, fixed screen size) – after post so they stay crisp and unshaded
 if(showCov&&!hero.moving)for(const[o,s,t]of covL){const L=COVL[o.cover];const x=(s-cam.x)*cam.z+W/2,y=(t-cam.y)*cam.z+H/2-14;
  if(x<-100||y<-40||x>W+100||y>H+40)continue;
  if(Math.abs(x-tagXY[0])<L.w/2+105&&y>tagXY[1]-70&&y<tagXY[1]+L.h+6)continue;
  const sx=Math.round(x-L.w/2),sy=Math.round(y-L.h);R.rect(L.c,0,0,L.c.width,L.c.height,(sx-W/2)/cam.z+cam.x,(sy-H/2)/cam.z+cam.y,L.w/cam.z,L.h/cam.z,{bump:0});}
 R.end();
}
const SHOOT_HS=114,SHOOT_HC=84;
const SHOOT_VEC=d=>{const a=WDIRS.indexOf(d)*Math.PI/4;return[Math.cos(a),Math.sin(a)/2];};
function heroFrame(){ // what the Ranger shows this frame: {img,sx,sy,sw,sh,x0,y0,w,h,s,t,flip,rotA}
 const c=rotC(hero.fx,hero.fy);const[s,t]=iso(c[0],c[1]);
 {const dead=lost&&hero.deadT!=null,k=dead?'ranger_death':(hero.hitT>0&&!hero.crouch&&!hero.moving&&!hero.shoot&&!coverNear(hero.c)?'ranger_hit':null),A=k&&ANIMS[k],im=A&&IM['a_'+k+'_'+hero.wdir];
  if(im&&im.naturalWidth){const gs=SHOOT_HS/400,sw=im.naturalWidth/A.n,fr=dead?Math.min(A.n-1,Math.floor(hero.deadT/.14)):Math.min(A.n-1,Math.floor((.45-hero.hitT)/.45*A.n)),w=A.fw*gs,h=A.fh*gs;
   return{img:im,sx:fr*sw,sy:0,sw,sh:im.naturalHeight,x0:s-w/2,y0:t+6-A.ay*gs,w,h,s,t,flip:1,rotA:0};}}
 const sh=hero.shoot&&IM['s_'+(hero.shoot.w==='shotgun'&&hero.shoot.st==='crouch'?'rifle':hero.shoot.w)+'_'+hero.shoot.st+'_'+hero.shoot.dir]; // no kneeling shotgun sheet yet: kneeling uses the rifle pose
 if(sh&&sh.naturalWidth){ // firing pose, 8 directions; recoil kicks the figure back along the aim direction
  const H=hero.shoot.st==='crouch'?SHOOT_HC:SHOOT_HS,k=H/sh.naturalHeight,w=sh.naturalWidth*k,h=H,tt=hero.shoot.t,kick=tt<.12?tt/.12:Math.max(0,1-(tt-.12)/.3),ua=SHOOT_VEC(hero.shoot.dir);
  return{img:sh,sx:0,sy:0,sw:sh.naturalWidth,sh:sh.naturalHeight,x0:s-w/2-ua[0]*kick*4,y0:t+6-h-ua[1]*kick*2,w,h,s,t,flip:1,rotA:0,gun:true};}
 const cimg=IM['c_'+hero.wdir];
 {const A=ANIMS.ranger_crouchwalk,im=A&&IM['a_ranger_crouchwalk_'+hero.wdir];
  if(hero.crouch&&im&&im.naturalWidth){ // nowy chód w kucaniu (tools/anim.py, 8 klatek); w miejscu = klatka 1
   const gs=SHOOT_HS/400,sw=im.naturalWidth/A.n,fr=hero.moving?Math.floor(hero.dist/0.17)%A.n:0,w=A.fw*gs,h=A.fh*gs;
   return{img:im,sx:fr*sw,sy:0,sw,sh:im.naturalHeight,x0:s-w/2,y0:t+6-A.ay*gs,w,h,s,t,flip:1,rotA:0};}}
 if(hero.crouch&&cimg&&cimg.naturalWidth){ // crouch walk, 8 directions × 8 frames; crouched and still = first frame of the strip
  const fw=cimg.naturalWidth/8, fh=cimg.naturalHeight, fr=hero.moving?Math.floor(hero.dist/0.17)%8:0, k=78/fh;
  return{img:cimg,sx:fr*fw,sy:0,sw:fw,sh:fh,x0:s-fw*k/2,y0:t+6-fh*k,w:fw*k,h:fh*k,s,t,flip:1,rotA:0};}
 const wimg=IM['w_'+hero.wdir];
 const still=!hero.moving&&!hero.aim&&!hero.crouch&&!coverNear(hero.c);
 if((hero.moving&&!hero.crouch||still)&&wimg&&wimg.naturalWidth){ // 8-direction walk cycle, 8 frames per strip; standing = passing frame
  const fw=wimg.naturalWidth/8, fh=wimg.naturalHeight, fr=hero.moving?Math.floor(hero.dist/0.21)%8:STAND_FRAME, k=112/fh;
  return{img:wimg,sx:fr*fw,sy:0,sw:fw,sh:fh,x0:s-fw*k/2,y0:t+6-fh*k,w:fw*k,h:fh*k,s,t,flip:1,rotA:0};}
 const pose=hero.moving?(hero.crouch?'crouch':'walk'):(hero.aim?'aim':(hero.crouch?'crouch':(coverNear(hero.c)?'ready':'idle')));
 const img=IM['r_'+pose]; if(!img||!img.naturalWidth)return null;
 const scale=0.40; const w=img.naturalWidth*scale,h=img.naturalHeight*scale;
 const bob=hero.moving?Math.abs(Math.sin(hero.bob))*3:Math.sin(T*1.6)*0.6;
 return{img,sx:0,sy:0,sw:img.naturalWidth,sh:img.naturalHeight,x0:s-w/2,y0:t+6-h-bob,w,h,s,t,flip:hero.face,rotA:hero.moving?Math.sin(hero.bob)*0.03:0};}
// shadow of an image region as a sheared, blurred silhouette (WebGL quad); mx = mirror the result around x=mx
function castShadowGL(img,sx,sy,sw,sh,x0,y0,w,h,px,py,U,mx){
 const S=sil(img),f=w/sw,p=SILP/SILSC*f,c=-SUN.len*U[0],d=-SUN.len*U[1];
 const X0=x0-px-p,Y0=y0-py-p,X1=X0+w+2*p,Y1=Y0+h+2*p;
 const P=(X,Y)=>{let x=X+c*Y+px;if(mx!==undefined)x=2*mx-x;return[x,d*Y+py];};
 const a=P(X0,Y0),b=P(X1,Y0),e=P(X1,Y1),g=P(X0,Y1);
 R.quad(S,sx*SILSC,sy*SILSC,sw*SILSC+SILP*2,sh*SILSC+SILP*2,[...a,...b,...e,...g],{mode:2,tint:[.043,.031,.024,SUN.alpha],bump:0});}
function heroShadow(U){const f=heroFrame();if(!f)return;
 if(f.flip<0)castShadowGL(f.img,f.sx,f.sy,f.sw,f.sh,f.x0-f.s,f.y0,f.w,f.h,0,f.t+4,[-U[0],U[1]],f.s/2); // mirrored pose
 else castShadowGL(f.img,f.sx,f.sy,f.sw,f.sh,f.x0,f.y0,f.w,f.h,f.s,f.t+4,U);}
// corners of the hero frame, with the mirror / sway of the old single-facing poses
function heroCorners(f){const px=f.s,py=f.t+6,co=Math.cos(f.rotA),si=Math.sin(f.rotA);
 const P=(x,y)=>{x-=px;y-=py;let rx=x*co-y*si,ry=x*si+y*co;rx*=f.flip;return[rx+px,ry+py];};
 return[...P(f.x0,f.y0),...P(f.x0+f.w,f.y0),...P(f.x0+f.w,f.y0+f.h),...P(f.x0,f.y0+f.h)];}
function heroXray(){ // hidden behind a prop: warm ghost of the Ranger, only where the occluding props cover her (stencil)
 const f=heroFrame();if(!f)return;R.stencil(2);R.quad(f.img,f.sx,f.sy,f.sw,f.sh,heroCorners(f),{mode:1,a:.62,bump:0});R.stencil(0);}
function drawHero(){
 const f=heroFrame();if(!f)return;
 R.fill(ellPts(f.s,f.t+2,TW*.2,TH*.15,20),[.04,.03,.024,.32]); // contact shadow
 R.quad(f.img,f.sx,f.sy,f.sw,f.sh,heroCorners(f),{foot:[f.s,f.t+6],lit:1,bump:.6});
 if(f.gun&&hero.shoot&&hero.shoot.t<.09){ // muzzle flash at the gun tip
  const u=SHOOT_VEC(hero.shoot.dir),L=hero.shoot.w==='pistol'?30:hero.shoot.w==='shotgun'?40:52,hh=hero.shoot.st==='crouch'?.64:.72,q=1-hero.shoot.t/.09,sz=(hero.shoot.w==='shotgun'?15:11)*q+4;
  const gx=f.s+u[0]*L*(Math.abs(u[0])+Math.abs(u[1])>0?1:0),gy=f.t+6-f.h*hh+u[1]*L;
  R.fill(ellPts(gx,gy,sz*1.5,sz,14),[1,.78,.35,.55*q]);R.fill(ellPts(gx,gy,sz*.7,sz*.5,12),[1,.97,.8,.9*q]);}
}
function loop(now){const dt=Math.min(.05,(now-last)/1000),raw=now-last;last=now;
 const t0=performance.now();try{step(dt);draw();placeUI();}catch(e){console.error(e);}cpuMs=cpuMs*.95+(performance.now()-t0)*.05;
 // frame-time watchdog: if the game runs below ~40 fps for 2 s, render at a lower resolution (min 0.5× device px)
 fpsN++;fpsT+=raw;if(fpsT>=1000){fps=Math.round(fpsN*1000/fpsT);fpsN=0;fpsT=0;$('fpsTxt').textContent=fps+' FPS · '+Math.round(DPR*100)/100+'×';
  if(!QS.has('noauto')){if(fps<40&&RS>.55){slowT++;if(slowT>=2){RS=Math.max(.5,RS*.8);slowT=0;resize();}}else slowT=0;}}
 requestAnimationFrame(loop);}

// ---------- lighting options ----------
function setEnv(i){envI=i%ENVS.length;localStorage.setItem('ash_env',envI);$('envTxt').textContent=ENVS[envI].pl;}
$('bEnv').onclick=()=>setEnv(envI+1);setEnv(envI);
$('bWx').onclick=()=>WEATHER.cycle();$('wx').onclick=()=>{if(matchMedia('(max-width:760px)').matches)$('wx').classList.toggle('open');else WEATHER.cycle();};$('obj').onclick=()=>{if(matchMedia('(max-width:760px)').matches)$('obj').classList.toggle('open');};
// pogoda: ?weather=clear|rain|storm|fog|sand|snow|wind wymusza i blokuje losowe zmiany; bez parametru losuje (zależnie od mapy)
$('oLit').checked=lightOn;$('oLit').onchange=e=>{lightOn=e.target.checked;localStorage.setItem('ash_lit',lightOn?1:0);};
$('oFx').checked=fxOn;$('oFx').onchange=e=>{fxOn=e.target.checked;localStorage.setItem('ash_fx',fxOn?1:0);};

// ---------- boot ----------
function ready(){return loaded>=toLoad;}
TARGETING.G={clampN,chanceToHit,hexDist,enemyCover,WPN,ETYPES,AUD,toast,log,playerShoot,get hero(){return hero},get eTurn(){return eTurn},get lost(){return lost}};
INV.init({hero,WPN,toast,log,hud,AUD,ENEMIES:()=>ENEMIES,eTurn:()=>eTurn,lost:()=>lost});
MISSION.G={get hero(){return hero},get ENEMIES(){return ENEMIES},ETYPES,get eTurn(){return eTurn},get lost(){return lost},get turn(){return turn},get inv(){return inv},LOOT_TOTAL,get sawCheckpoint(){return sawCheckpoint},get trapHit(){return trapHit}};
WEATHER.G={toast,log,AUD,hud,worldScreen,cells,objs,hexDist,nbrs,passable,coverNear,cellPts:(i,g)=>cellPts(i,g),seed:RM?11:7,get hero(){return hero},get ENEMIES(){return ENEMIES},get lost(){return lost},hurtHero:lightningHero,hurtEnemy:lightningEnemy};WEATHER.S.map=RM?'rynek':'base';{const q=new URLSearchParams(location.search).get('weather');if(q&&WEATHER.TYPES[q]){WEATHER.S.fixed=true;WEATHER.set(q,{silent:true});}else WEATHER.randomize();}
window.__a={WEATHER,get PORTAL(){return PORTAL},pickup,INV,TARGETING,reload,overwatch,endTurn,killEnemy,playerShoot,STAT,get turn(){return turn},get lost(){return lost},set lost(v){lost=v},hud,get eTurn(){return eTurn},get sawCheckpoint(){return sawCheckpoint},set sawCheckpoint(v){sawCheckpoint=v},LOOT_TOTAL,ENEMIES,get occ(){return heroOcc.map(o=>o.name)},setEnv:i=>setEnv(i),rotate,get fps(){return fps},get cpuMs(){return cpuMs},get calls(){return R.drawCalls},useSkill,setHover,click,get hoverPath(){return hoverPath},cam,hero,objs,cells,findPath,hexDist,nbrs,get rot(){return rot},get inv(){return inv},scr:(x,y)=>{const[s,t]=worldScreen(x,y);return[(s-cam.x)*cam.z+W/2,(t-cam.y)*cam.z+H/2]}};
const startBtn=$('start');startBtn.textContent='ŁADOWANIE…';
if(!R){startBtn.textContent='BRAK WEBGL2';startBtn.disabled=true;$('title').querySelector('.help').textContent='Ta przeglądarka nie obsługuje WebGL2 – uruchom grę w aktualnym Chrome, Edge, Firefoksie lub Safari.';throw new Error('WebGL2 unavailable');}
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();setTimeout(()=>location.reload(),300);});
if(RM){document.querySelector('#obj .mt').innerHTML='RYNEK <span>— NOWY SĄCZ</span>';const v=$('ver');if(v)v.innerHTML+='<br><small>Plan: © współtwórcy OpenStreetMap (ODbL)</small>';const at=document.createElement('div');at.style.cssText='position:fixed;right:8px;bottom:4px;font:10px sans-serif;color:#b9ad98;opacity:.6;z-index:5;pointer-events:none';at.textContent='© współtwórcy OpenStreetMap (ODbL)';document.body.appendChild(at);}
window.__ash={get hero(){return hero;},PRINTS,PORTAL,cells,worldScreen,cam,centerOn,get W(){return W;},get H(){return H;}}; // podgląd do testów
const wait=setInterval(()=>{startBtn.textContent=ready()?'START':`ŁADOWANIE ${loaded}/${toLoad}`;if(ready()){clearInterval(wait);buildGround();buildCoverLabels();centerOn(hero.fx,hero.fy);cam.z=Math.min(1.1,Math.max(.6,W/1100));hud();requestAnimationFrame(loop);}},100);
startBtn.onclick=()=>{if(!ready())return;$('tag').style.display='block';$('title').style.opacity=0;setTimeout(()=>$('title').remove(),600);log(RM?'Rynek, Nowy Sącz. Plan miasta z OpenStreetMap, reszta to wyobraźnia.':'Posterunek B-14. Przeszukaj teren i zbierz łup.');log('Kliknij heks, by iść. Zielona linia = zasięg AP w tej turze.');};
}
