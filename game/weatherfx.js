// Project: Ashline – efekty pogody i pioruny (v0.16.0). Dokłada się do WEATHER (weather.js); game.js podaje kontekst przez WEATHER.G.
// Burza: co turę ~60% szans, że w wybrany heks uderzy piorun. Heks jest zaznaczony (czerwony/pomarańczowy) przez całą turę gracza
// i trafia na koniec tury (Koniec tury / Enter). Obrażenia obszarowe: środek 26–40, sąsiednie heksy 13–20, ×1,4 przy metalu, pancerz nie pomaga.
// Cel losowany z wagami: Ranger na odkrytym terenie, wrogowie, rekwizyty z metalu, reszta mapy. Pioruny „dekoracyjne" bez obrażeń błyskają w oddali.
// Pozostałe: kałuże z kręgami i rozbryzgami (deszcz), śnieg zalegający na ziemi i rekwizytach + trwałe ślady (śnieg/piasek),
// liście, wiry kurzu (wiatr), płynące pasma mgły. Wszystko rysowane przez R.* (render-gl.js).
'use strict';
(()=>{
const W=WEATHER,S=W.S,vis=W.vis;
const METAL=new Set(['sedan','pickup','generator','tank','floodlight','dish','checkpoint','fence_scrap','metal_case','radio','quonset','barrier','crates_barrels']);
const rnd=(a,b)=>a+Math.random()*(b-a);
function mulberry(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const F={warn:null,strikes:[],sparks:[],smoke:[],scorch:[],puddles:null,patches:null,wet:0,snowAcc:0,T:0,leaves:[],wisps:[],banks:[],lum:1,ambT:5};
for(let i=0;i<46;i++)F.leaves.push({u:Math.random(),v:Math.random(),ph:Math.random()*6.28,sp:Math.random()});
for(let i=0;i<18;i++)F.wisps.push({u:Math.random(),v:Math.random(),sz:rnd(110,230),sp:rnd(.6,1.4)});
for(let i=0;i<11;i++)F.banks.push({u:Math.random(),v:Math.random(),sz:rnd(300,520),sp:rnd(.5,1.2)});
const G=()=>W.G;
const tint=(r,g,b,a)=>[r*a,g*a,b*a,a];
function wpoly(x,y,rx,ry,k,ph,jit){const o=[],Gx=G();for(let i=0;i<k;i++){const a=ph+i/k*Math.PI*2,j=jit?jit[i%jit.length]:1;const[s,t]=Gx.worldScreen(x+Math.cos(a)*rx*j,y+Math.sin(a)*ry*j);o.push(s,t);}return o;}
function onScreen(s,t,V,m){return Math.abs(s-V.cx)*V.z<V.W/2+m&&Math.abs(t-V.cy)*V.z<V.H/2+m;}
const dimK=()=>.35+.65*Math.min(1,F.lum);

// ---------- ground decals: puddles / snow patches (generated lazily once the map exists) ----------
function build(){const Gx=G();if(F.puddles||!Gx||!Gx.cells)return;
 const rn=mulberry(Gx.seed||7),free=[];for(let i=0;i<Gx.cells.length;i++)if(Gx.passable(i)&&Gx.cells[i].occ<0)free.push(i);
 const pick=()=>free[Math.floor(rn()*free.length)];
 F.puddles=[];for(let i=0;i<34&&free.length;i++){const c=Gx.cells[pick()],r=.28+rn()*.34;{const jit=[];for(let k=0;k<8;k++)jit.push(.72+rn()*.5);F.puddles.push({x:c.x+(rn()-.5)*.6,y:c.y+(rn()-.5)*.6,rx:r,ry:r*(.55+rn()*.3),ph:rn()*6,th:rn(),rip:rn(),jit});}}
 F.patches=[];for(let i=0;i<520&&free.length;i++){const c=Gx.cells[pick()],jit=[];for(let k=0;k<9;k++)jit.push(.6+rn()*.8);F.patches.push({x:c.x+(rn()-.5)*.9,y:c.y+(rn()-.5)*.9,r:.16+rn()*.26,th:rn(),jit,ph:rn()*6});}}

// ---------- lightning ----------
function metalCells(){const s=new Set(),Gx=G();for(const o of Gx.objs){if(o.gone||!METAL.has(o.name))continue;for(const c of o.cells)s.add(c);}return s;}
function nearMetal(c,mc){const Gx=G();for(const m of mc)if(Gx.hexDist(c,m)<=1)return true;return false;}
function pickTarget(){const Gx=G(),h=Gx.hero,mc=metalCells(),cand=[];let sum=0;
 const ens=Gx.ENEMIES.filter(e=>e.alive);
 for(let i=0;i<Gx.cells.length;i++){const d=Gx.hexDist(h.c,i);if(d>9)continue;
  let w=1;const open=!Gx.coverNear(i);
  if(d<=1)w+=(open?16:8)*(h.crouch?.7:1);
  for(const e of ens)if(Gx.hexDist(e.c,i)<=1)w+=10;
  if(nearMetal(i,mc))w+=7;
  if(open)w*=1.35;
  cand.push([i,w]);sum+=w;}
 let r=Math.random()*sum;for(const[i,w]of cand){r-=w;if(r<=0)return i;}return cand.length?cand[0][0]:h.c;}
function warn(announce){const Gx=G();if(!Gx||!Gx.hero)return;const c=pickTarget(),cc=Gx.cells[c];
 F.warn={cell:c,x:cc.x,y:cc.y,t:0};
 if(announce){Gx.toast('UWAGA: PIORUN!');Gx.log('Burza: piorun uderzy w zaznaczony heks na koniec tury. Obrażenia obszarowe (większe przy metalu) – odsuń się albo wyprowadź stamtąd wrogów.');}
 if(Gx.hud)Gx.hud();}
function bolt(x,y,opt){opt=opt||{};const Gx=G(),h=Gx.hero;
 const d=Gx.hero?Math.hypot(x-h.fx,y-h.fy):9;
 const pts=[],br=[];
 const jag=(ax,ay,bx,by,disp,lv,out)=>{if(lv===0){out.push([ax,ay,bx,by]);return;}const mx=(ax+bx)/2+rnd(-disp,disp),my=(ay+by)/2+rnd(-disp*.4,disp*.4);jag(ax,ay,mx,my,disp*.55,lv-1,out);jag(mx,my,bx,by,disp*.55,lv-1,out);};
 const main=[];jag(rnd(-140,140),-1150,0,0,110,6,main);
 const branches=[];for(let b=0;b<(opt.decor?2:3);b++){const seg=main[Math.floor(rnd(6,main.length-10))];const out=[];jag(seg[0],seg[1],seg[0]+rnd(-260,260),seg[1]+rnd(180,380),50,4,out);branches.push(out);}
 const st={x,y,t:0,main,branches,decor:!!opt.decor,k:opt.decor?.7:1,hit:false};
 F.strikes.push(st);
 // flash of the whole screen: three pulses, scaled by distance
 S.fl=[0,.07,.16,.24];S.flT=0;S.flK=opt.decor?Math.max(.25,.6-d*.02):1;
 // thunder arrives later the farther the strike is (sound ~ 14 hex/s)
 const Au=Gx.AUD;if(Au&&Au.thunder)Au.thunder(.12+Math.min(2.6,d/5),opt.decor?Math.max(.25,.9-d*.03):1.25,!opt.decor||d<7);
 if(!opt.decor){
  // scorch, sparks, smoke, shockwave
  F.scorch.push({x,y,r:rnd(.42,.55),ph:rnd(0,6),t:0});if(F.scorch.length>14)F.scorch.shift();
  const[s,t]=Gx.worldScreen(x,y);
  for(let i=0;i<34;i++){const a=rnd(0,Math.PI*2),v=rnd(80,300);F.sparks.push({x:s,y:t-6,vx:Math.cos(a)*v,vy:-rnd(120,420),life:rnd(.35,.9),max:.9});}
  for(let i=0;i<16;i++)F.smoke.push({x:s+rnd(-26,26),y:t+rnd(-8,6),vx:rnd(-8,14),vy:-rnd(18,48),age:-i*.05,life:rnd(2.2,3.8),r:rnd(9,16)});
 }
 return st;}
function ambientBolt(){const Gx=G();if(!Gx||!Gx.hero){S.fl=[0,.07,.16,.24];S.flT=0;S.flK=.5;return;}
 const h=Gx.hero;let c=null;for(let k=0;k<8;k++){const i=Math.floor(Math.random()*Gx.cells.length);const d=Gx.hexDist(h.c,i);if(d>=6&&d<=18){c=i;break;}}
 if(c===null)c=Math.floor(Math.random()*Gx.cells.length);const cc=Gx.cells[c];bolt(cc.x,cc.y,{decor:true});}
function hurtAt(cell,dmgC,dmgR,mc,src){const Gx=G(),h=Gx.hero;
 const calc=(c,base)=>Math.round(base*(nearMetal(c,mc)?1.4:1));
 const dh=Gx.hexDist(cell,h.c);
 if(dh<=1&&!Gx.lost)Gx.hurtHero(calc(h.c,dh===0?dmgC:dmgR),dh===0?'bezpośrednie trafienie piorunem':'wyładowanie obok');
 for(const e of Gx.ENEMIES.slice()){if(!e.alive)continue;const d=Gx.hexDist(cell,e.c);if(d>1)continue;Gx.hurtEnemy(e,calc(e.c,d===0?dmgC:dmgR),d===0?'trafiony piorunem':'poraża go wyładowanie');}}
// wołane z endTurn(): rozstrzyga zapowiedziany piorun
function resolve(){if(!F.warn||S.id!=='storm'){F.warn=null;return;}const w=F.warn;F.warn=null;const Gx=G();
 bolt(w.x,w.y,{});const mc=metalCells();
 Gx.log('Piorun uderza w zaznaczony heks!');
 hurtAt(w.cell,rnd(26,40)|0,rnd(13,20)|0,mc);
 if(Gx.hud)Gx.hud();}
function turnStart(){if(S.id!=='storm'){F.warn=null;return;}if(Math.random()<.6)warn(true);else F.warn=null;}
function onSet(id){if(id==='storm'){if(!F.warn)warn(false);}else F.warn=null;}

// ---------- per-frame state ----------
function update(dt){F.T+=dt;build();
 const raining=vis.rain>.2;
 F.wet+=((raining?Math.min(1,vis.rain*1.15):0)-F.wet>0?dt*.1:-dt*.015)*(raining?1:1);F.wet=Math.max(0,Math.min(1,F.wet));
 const snowing=vis.snow>.3,melt=vis.rain>.2?.05:.012;
 F.snowAcc=Math.max(0,Math.min(1,F.snowAcc+(snowing?dt*.035*vis.snow:-dt*melt)));
 F.snow=F.snowAcc;
 if(S.id==='storm'&&!S.fxAmb){S.fxAmb=1;}
 for(const st of F.strikes)st.t+=dt;F.strikes=F.strikes.filter(s=>s.t<.7);
 for(const s of F.sparks){s.life-=dt;s.x+=s.vx*dt;s.y+=s.vy*dt;s.vy+=820*dt;s.vx*=.985;}F.sparks=F.sparks.filter(s=>s.life>0);
 for(const s of F.smoke){s.age+=dt;if(s.age>0){s.x+=(s.vx+S.windV*25)*dt;s.y+=s.vy*dt;s.r+=dt*7;}}F.smoke=F.smoke.filter(s=>s.age<s.life);
 for(const sc of F.scorch)sc.t+=dt;
 if(F.warn)F.warn.t+=dt;
 const wl=Math.max(0,Math.min(1,(vis.wsl-.7)/.8));
 for(const l of F.leaves){l.u+=dt*(.1+S.windV*.28*(.5+l.sp))*wl;l.v+=dt*(Math.sin(F.T*1.3+l.ph)*.03+.03);if(l.u>1.05){l.u=-.05;l.v=Math.random();}if(l.v>1.05)l.v=-.05;}
 for(const w of F.wisps){w.u+=dt*(.04+S.windV*.34)*w.sp*(vis.wsl>.5?1:.15);if(w.u>1.2){w.u=-.2;w.v=Math.random();}}
 for(const b of F.banks){b.u+=dt*.012*b.sp;if(b.u>1.3)b.u=-.3;}
}
function lights(){const out=[],Gx=G();for(const st of F.strikes){if(st.decor||st.t>.6)continue;const a=1-st.t/.6,fl=st.t<.08?1:st.t<.12?.3:.85;const[s,t]=Gx.worldScreen(st.x,st.y);
  out.push({k:'bolt',x:s,y:t,h:60,r:560,c:[.72,.82,1],i:3.4*a*a*fl,g:170*a});}
 return out;}

// ---------- drawing ----------
function ground(R,V){build();if(!F.puddles)return;const Gx=G(),dk=dimK();
 // scorch marks (persist)
 for(const sc of F.scorch){const[s,t]=Gx.worldScreen(sc.x,sc.y);if(!onScreen(s,t,V,120))continue;
  const hot=Math.max(0,1-sc.t/3.5);
  R.fill(wpoly(sc.x,sc.y,sc.r*1.6,sc.r*1.6,14,sc.ph),[.04,.03,.025,.28]);
  R.fill(wpoly(sc.x,sc.y,sc.r,sc.r,12,sc.ph+.3),[.02,.015,.012,.55]);
  R.fill(wpoly(sc.x,sc.y,sc.r*.45,sc.r*.45,10,sc.ph),[.01,.008,.006,.55]);
  if(hot>.02)R.line(wpoly(sc.x,sc.y,sc.r*.85,sc.r*.85,12,sc.ph),2.2,[1,.45,.12,.55*hot],{closed:1});}
 // wet ground: puddles with a bright rim, a sky streak and ripples
 const wet=F.wet;
 if(wet>.03){for(const p of F.puddles){if(p.th>wet*1.05+.05)continue;const g=Math.min(1,(wet*1.05+.05-p.th)*3.5),[s,t]=Gx.worldScreen(p.x,p.y);if(!onScreen(s,t,V,80))continue;
   const rx=p.rx*(.5+.5*g),ry=p.ry*(.5+.5*g);
   const[ps,pt]=[s,t],w=rx*2*66,h=ry*2*66*.62;
   R.rect(R.GLOW,0,0,128,128,ps-w*.8,pt-h*.8,w*1.6,h*1.6,{tint:tint(.05,.06,.08,.34*g),bump:0});                 // wet, darker ground around it
   R.rect(R.GLOW,0,0,128,128,ps-w*.55,pt-h*.55,w*1.1,h*1.1,{tint:tint(.6*dk,.7*dk,.84*dk,.75*g),bump:0});      // water reflecting the grey sky
   R.rect(R.GLOW,0,0,128,128,ps-w*.35,pt-h*.55,w*.5,h*.4,{tint:tint(.9*dk,.95*dk,1*dk,.35*g),bump:0});
   if(vis.rain>.2){const q=(F.T*.8+p.rip*3)%1,q2=(F.T*.8+p.rip*3+.5)%1;for(const k of[q,q2])R.line(wpoly(p.x+Math.sin(p.ph+k)*.1,p.y+Math.cos(p.ph)*.1,p.rx*.55*k,p.ry*.55*k,12,0),1,[.7*dk,.8*dk,.95*dk,(1-k)*.5*g*vis.rain],{closed:1});}}}
 // snow lying on the ground
 const sa=F.snowAcc;
 if(sa>.04){for(const p of F.patches){if(p.th>sa*1.1)continue;const g=Math.min(1,(sa*1.1-p.th)*4),[s,t]=Gx.worldScreen(p.x,p.y);if(!onScreen(s,t,V,80))continue;p.sx=s;p.sy=t;
   const w=p.r*2*95*g,h=w*.5;
   R.rect(R.GLOW,0,0,128,128,p.sx-w*.5,p.sy-h*.5,w,h,{tint:tint(.93*dk,.95*dk,1*dk,.62*g),bump:0});}}
 // forecast of a strike: pulsing hex + ring of neighbours
 if(F.warn&&S.id==='storm'){const w=F.warn,pu=.5+.5*Math.sin(F.T*6);
  R.fill(Gx.cellPts(w.cell,1),[1,.2,.1,.16+.14*pu]);
  R.line(Gx.cellPts(w.cell,1),3,[1,.3,.12,.7+.3*pu],{closed:1});
  for(const n of Gx.nbrs(w.cell)){R.fill(Gx.cellPts(n,.97),[1,.55,.15,.07+.07*pu]);R.line(Gx.cellPts(n,.97),1.6,[1,.6,.2,.4+.25*pu],{closed:1,dash:[7,5]});}}
}
function propFx(R,o,s,by,x0,y0,w,h){const sa=F.snowAcc;if(sa<.12||o.loot||o.k<.6)return;
 const g=Math.min(1,(sa-.12)*2),dk=dimK();
 R.rect(R.GLOW,0,0,128,128,s-w*.3,y0+h*.2-w*.08,w*.6,w*.16,{tint:tint(.94*dk,.96*dk,1*dk,.6*g),bump:0});}
function ellPts2(s,t,rx,ry){const p=[];for(let i=0;i<14;i++){const a=i/14*Math.PI*2;p.push(s+Math.cos(a)*rx,t+Math.sin(a)*ry);}return p;}
function air(R,V){const Gx=G(),z=V.z,toX=u=>(u*V.W-V.W/2)/z+V.cx,toY=u=>(u*V.H-V.H/2)/z+V.cy;
 // fog banks drifting
 const fb=Math.max(0,vis.haze-.25)*.5;
 if(fb>.02)for(const b of F.banks){const sz=b.sz/z,x=toX(b.u),y=toY(b.v);R.rect(R.GLOW,0,0,128,128,x-sz,y-sz*.55,sz*2,sz*1.1,{tint:tint(.8,.82,.84,fb*dimK()),bump:0});}
 // dust wisps (wind, sandstorm)
 const wa=Math.max(0,Math.min(1,(vis.wsl-.5)/1.1))*(.07+vis.sand*.1);
 if(wa>.01)for(const w of F.wisps){const sz=w.sz/z,x=toX(w.u),y=toY(w.v);R.rect(R.GLOW,0,0,128,128,x-sz,y-sz*.28,sz*2,sz*.56,{tint:tint(.78,.64,.44,wa*dimK()),bump:0});}
 // leaves
 const wl=Math.max(0,Math.min(1,(vis.wsl-.7)/.8));
 if(wl>.03){const n=Math.floor(F.leaves.length*wl);for(let i=0;i<n;i++){const l=F.leaves[i],x=toX(l.u),y=toY(l.v),a=F.T*(2.5+l.sp*3)+l.ph;
   R.line([x,y,x+Math.cos(a)*5.5/z,y+Math.sin(a)*2.6/z],2.6,i%3?[.5*dimK(),.38*dimK(),.18*dimK(),.9]:[.62*dimK(),.5*dimK(),.22*dimK(),.9],{nocap:1});}}
 // rain splashes on the ground
 if(vis.rain>.1){const n=Math.floor(60*vis.rain);for(let i=0;i<n;i++){const p=(F.T*1.7+i*.371)%1,seed=(i*0.6180339)%1,x=toX((seed*7.13)%1),y=toY(.18+((i*0.41)%1)*.8),r=(2+p*7)/z;
   R.line(ellPts2(x,y,r*1.4,r*.7),1,[.75,.82,.92,(1-p)*.45*vis.rain],{closed:1});}}
 // lightning bolts: additive glow + white core, flickering
 for(const st of F.strikes){const[gs,gt]=Gx.worldScreen(st.x,st.y);
  const a=st.t<.06?1:st.t<.1?.25:st.t<.2?.95:Math.max(0,1-(st.t-.2)/.4);if(a<=0.01)continue;
  R.blend(true);
  const draw=(segs,wd,al)=>{for(const g of segs)R.line([gs+g[0],gt+g[1],gs+g[2],gt+g[3]],wd,[.55,.7,1,al*a*st.k],{nocap:1});};
  draw(st.main,16,.2);for(const b of st.branches)draw(b,9,.16);
  draw(st.main,6,.5);for(const b of st.branches)draw(b,3,.4);
  for(const g of st.main)R.line([gs+g[0],gt+g[1],gs+g[2],gt+g[3]],2.2,[1,1,1,a*st.k],{nocap:1});
  for(const b of st.branches)for(const g of b)R.line([gs+g[0],gt+g[1],gs+g[2],gt+g[3]],1.3,[1,1,1,.9*a*st.k],{nocap:1});
  if(!st.decor&&st.t<.5){const q=st.t/.5;R.line(wpoly(st.x,st.y,.4+q*3.2,.4+q*3.2,28,0),3,[.7,.82,1,(1-q)*.7],{closed:1});
   R.rect(R.GLOW,0,0,128,128,gs-90,gt-70,180,140,{tint:tint(.8,.88,1,a*.9),bump:0});}
  R.blend(false);}
 // sparks (additive) and smoke
 if(F.sparks.length){R.blend(true);for(const s of F.sparks){const k=Math.max(0,s.life/s.max);R.line([s.x,s.y,s.x-s.vx*.035,s.y-s.vy*.035],2,[1,.55+.4*k,.2+.5*k,k],{nocap:1});}R.blend(false);}
 for(const s of F.smoke){if(s.age<0)continue;const k=s.age/s.life,r=s.r/1,a=.4*(1-k)*(k<.1?k*10:1);R.rect(R.DOT,0,0,16,16,s.x-r,s.y-r*.9,r*2,r*1.8,{tint:tint(.2,.2,.22,a),bump:0});}
 // zigzag icon over the forecast hex
 if(F.warn&&S.id==='storm'){const[s,t]=Gx.worldScreen(F.warn.x,F.warn.y),b=Math.sin(F.T*5)*4,pu=.6+.4*Math.sin(F.T*6);R.blend(true);
  R.line([s-8,t-92+b,s+5,t-72+b,s-4,t-72+b,s+9,t-48+b],7,[1,.55,.1,.35*pu]);R.line([s-8,t-92+b,s+5,t-72+b,s-4,t-72+b,s+9,t-48+b],3,[1,.9,.3,pu]);R.blend(false);}
}
W.fx={update,air,ground,propFx,lights,resolve,turnStart,onSet,ambientBolt,warn,bolt,get state(){return F;},set lum(v){F.lum=v;}};
})();
