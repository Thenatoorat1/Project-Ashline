// Project: Ashline – pogoda (v0.15.0)
// Stan pogody + jej wpływ na rozgrywkę + efekty wizualne. Ładowany PRZED game.js; game.js podaje hooki przez WEATHER.G.
// Wpływ na grę (liczby w TYPES):
//   mv   – mnożnik kosztu ruchu (AP) gracza; wrogowie tracą tyle samo zasięgu ruchu (ap/mv)
//   rng  – zmiana zasięgu strzału (heksy) każdej broni gracza i wrogów dystansowych (min. 2)
//   acc  – stała kara do szansy trafienia (dla gracza i wrogów)
//   wind – siła wiatru 0–3: dodatkowa kara −0,9% za każdy heks dystansu powyżej 1 na punkt siły
//   vis  – zasięg widzenia (heksy): wrogowie dalej niż vis giną we mgle/pyle i nie da się ich namierzyć; wrogowie też
//          nie zauważą gracza dalej niż vis
// Wizualia (vis-lerp): deszcz/śnieg/piasek (cząsteczki), mgiełka (haze w shaderze post), przyciemnienie, błyski burzy.
'use strict';
const WEATHER=(()=>{
 const I=(p)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
 const CLOUD='<path d="M7 16a4 4 0 0 1-.4-8A5.5 5.5 0 0 1 17 8.6 3.7 3.7 0 0 1 17 16z"/>';
 const ICO={
  clear:I('<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>'),
  rain:I(CLOUD+'<path d="M8 19l-1 2M12 19l-1 2M16 19l-1 2"/>'),
  storm:I(CLOUD+'<path d="M12 15l-2.5 4h3L11 22"/>'),
  fog:I('<path d="M3 8h14M6 12h15M3 16h12M8 20h11"/>'),
  sand:I('<path d="M3 8h9a3 3 0 1 0-3-3M3 13h14a3 3 0 1 1-3 3M3 18h7"/>'),
  snow:I('<path d="M12 2v20M3.5 7l17 10M3.5 17l17-10M9.5 4L12 6.5 14.5 4M9.5 20L12 17.5 14.5 20"/>'),
  wind:I('<path d="M3 9h11a3 3 0 1 0-3-3M3 15h15a3 3 0 1 1-3 3M3 12h7"/>')
 };
 // vis-targets: rain/snow/sand = gęstość cząsteczek 0–1, haze = jednolita mgiełka, ambK/sunK = przyciemnienie, tint = barwa światła otoczenia,
 // hazeC = kolor mgiełki, snd = poziomy dźwięku (rain/sand = szum, wind = mnożnik pętli wiatru)
 const TYPES={
  clear:{pl:'BEZCHMURNIE',  mv:1,   rng:0, acc:0,  wind:0, vis:99, d:'Czysta, spokojna pogoda. Bez kar.',
   rain:0,snow:0,sand:0,haze:0,ambK:1,sunK:1,tint:[1,1,1],hazeC:[.55,.52,.48],wsl:0,snd:{rain:0,sand:0,wind:1}},
  rain:{pl:'DESZCZ',        mv:1.25,rng:-1,acc:6,  wind:1, vis:12, d:'Błoto i kałuże: ruch kosztuje więcej, mokry celownik, trochę słabszy wiatr.',
   rain:.75,snow:0,sand:0,haze:.16,ambK:.84,sunK:.55,tint:[.92,.97,1.05],hazeC:[.42,.46,.5],wsl:.5,snd:{rain:.34,sand:0,wind:1.2}},
  storm:{pl:'BURZA',        mv:1.25,rng:-2,acc:10, wind:2, vis:10, d:'Ulewa, szkwał i błyskawice: błoto, krótszy zasięg, silny wiatr znosi pociski.',
   rain:1,snow:0,sand:0,haze:.28,ambK:.6,sunK:.28,tint:[.86,.92,1.1],hazeC:[.3,.34,.42],wsl:1,snd:{rain:.55,sand:0,wind:1.9}},
  fog:{pl:'MGŁA',           mv:1,   rng:-3,acc:4,  wind:0, vis:7,  d:'Gęsta mgła: widzisz i strzelasz bliżej, wrogowie też. Skradanie się opłaca się.',
   rain:0,snow:0,sand:0,haze:.62,ambK:.9,sunK:.5,tint:[.98,1,1.03],hazeC:[.6,.61,.62],wsl:0,snd:{rain:0,sand:0,wind:.45}},
  sand:{pl:'BURZA PIASKOWA',mv:1.25,rng:-4,acc:12, wind:3, vis:6,  d:'Pył w oczach i silny wiatr: ruch trudniejszy, bardzo krótki zasięg widzenia i strzału, duży znos pocisków.',
   rain:0,snow:0,sand:1,haze:.56,ambK:.9,sunK:.62,tint:[1.08,.94,.76],hazeC:[.66,.46,.24],wsl:1.6,snd:{rain:0,sand:.5,wind:2.3}},
  snow:{pl:'ŚNIEG',         mv:1.5, rng:-1,acc:5,  wind:1, vis:11, d:'Zaspy i lód: ruch kosztuje o połowę więcej, ciężej o precyzję.',
   rain:0,snow:1,sand:0,haze:.3,ambK:1.04,sunK:.5,tint:[.9,.98,1.12],hazeC:[.68,.72,.78],wsl:.35,snd:{rain:0,sand:0,wind:.8}},
  wind:{pl:'WICHURA',       mv:1,   rng:0, acc:0,  wind:3, vis:99, d:'Silny wiatr znosi pociski: im dalszy cel, tym gorsza celność. Ruch bez zmian.',
   rain:0,snow:0,sand:.22,haze:.04,ambK:.97,sunK:.9,tint:[1,.98,.94],hazeC:[.6,.55,.47],wsl:1.3,snd:{rain:0,sand:.08,wind:2.6}}
 };
 const ORDER=['clear','rain','storm','fog','sand','snow','wind'];
 const WEIGHTS={base:{clear:3,wind:1.5,rain:1.5,fog:1,sand:1,snow:.7,storm:.8},rynek:{clear:2,rain:2,fog:1.5,snow:1.5,storm:1,wind:1,sand:.3}};
 const S={id:'clear',fixed:false,map:'base',flash:0,fl:null,nextBolt:6,time:0,windV:0};
 // wartości wizualne zmierzające do celu (płynne przejście)
 const vis={rain:0,snow:0,sand:0,haze:0,ambK:1,sunK:1,tint:[1,1,1],hazeC:[.55,.52,.48],wsl:0};
 const parts=[];for(let i=0;i<560;i++)parts.push({x:Math.random(),y:Math.random(),s:Math.random(),k:Math.random()});
 const cur=()=>TYPES[S.id];
 const fmt=n=>String(Math.round(n*100)/100).replace('.',',');
 function mods(t){t=t||cur();const a=[];
  if(t.mv!==1)a.push(['RUCH ×'+fmt(t.mv),'bad']);
  if(t.rng)a.push(['ZASIĘG '+(t.rng>0?'+':'−')+Math.abs(t.rng),'bad']);
  if(t.acc)a.push(['CELNOŚĆ −'+t.acc+'%','bad']);
  if(t.wind)a.push(['WIATR −'+fmt(t.wind*.9)+'%/heks','bad']);
  if(t.vis<50)a.push(['WIDOCZNOŚĆ '+t.vis,'bad']);
  return a;}
 function tip(t){t=t||cur();const m=mods(t).map(x=>x[0]).join(' · ');return t.pl+' – '+t.d+(m?'\n'+m:'');}
 function applySound(){const G=W.G;if(G&&G.AUD&&G.AUD.weather){const t=cur();G.AUD.weather(t.snd);}}
 function set(id,o){o=o||{};if(!TYPES[id]||id===S.id&&!o.force)return;
  const old=S.id;S.id=id;S.fl=null;S.nextBolt=3+Math.random()*4;applySound();if(W.fx)W.fx.onSet(id);
  if(!o.silent&&W.G){const t=cur();W.G.toast('POGODA: '+t.pl);W.G.log(`Pogoda: ${t.pl}. ${t.d}`+(mods(t).length?' ('+mods(t).map(x=>x[0]).join(', ')+')':''));}
  if(W.G&&W.G.hud)W.G.hud();return old;}
 function pick(){const w=WEIGHTS[S.map]||WEIGHTS.base;let sum=0;for(const k of ORDER)sum+=w[k]||0;let r=Math.random()*sum;for(const k of ORDER){r-=w[k]||0;if(r<=0)return k;}return 'clear';}
 function randomize(){const o=pick();set(o,{silent:true});}
 // po turze wroga: ~25% szans na zmianę pogody (nigdy na tę samą)
 function onTurn(){if(W.fx)W.fx.turnStart();if(S.fixed||Math.random()>.25)return;let n=pick(),g=0;while(n===S.id&&g++<8)n=pick();if(n!==S.id)set(n);}
 function cycle(){set(ORDER[(ORDER.indexOf(S.id)+1)%ORDER.length]);S.fixed=true;}
 function thunder(){const G=W.G;if(G&&G.AUD&&G.AUD.thunder)G.AUD.thunder(.25+Math.random()*1.3);}
 function lerp(a,b,k){return a+(b-a)*k;}
 function update(dt){
  S.time+=dt;const t=cur(),k=Math.min(1,dt*.7);
  for(const key of ['rain','snow','sand','haze','ambK','sunK','wsl'])vis[key]=lerp(vis[key],t[key],k);
  for(let i=0;i<3;i++){vis.tint[i]=lerp(vis.tint[i],t.tint[i],k);vis.hazeC[i]=lerp(vis.hazeC[i],t.hazeC[i],k);}
  // wiatr: kierunek w prawo, podmuchy
  const gust=.6+.4*Math.sin(S.time*.5)*Math.sin(S.time*.23+1.3);S.windV=(vis.wsl*gust);
  // błyskawice (tylko burza): dwa-trzy impulsy, potem grzmot
  if(S.id==='storm'){S.nextBolt-=dt;if(S.nextBolt<=0){S.nextBolt=4+Math.random()*6;if(W.fx)W.fx.ambientBolt();else{S.fl=[0,.07,.16,.24];S.flT=0;S.flK=1;thunder();}}}
  if(S.fl){S.flT+=dt;const f=S.fl;let v=0;if(S.flT<f[1])v=1;else if(S.flT<f[2])v=.15;else if(S.flT<f[3])v=.75;else if(S.flT<f[3]+.35)v=.75*(1-(S.flT-f[3])/.35);else S.fl=null;S.flash=v*(S.flK||1);}else S.flash=0;
  if(W.fx)W.fx.update(dt);
  for(const p of parts){
   if(vis.snow>.02){p.y+=dt*(.05+p.s*.07);p.x+=dt*(Math.sin(S.time*.9+p.k*6)*.012+S.windV*.012);}
   p.y+=dt*(vis.rain*(.9+p.s*.45));p.x+=dt*(S.windV*(vis.rain>.02?.16:0)+vis.sand*(.5+p.s*.5)*.35);
   if(vis.sand>.02&&vis.rain<.02)p.y+=dt*(p.k-.5)*.04;
   if(p.y>1.05){p.y-=1.1;p.x=Math.random();}if(p.x>1.05)p.x-=1.1;if(p.x<-.05)p.x+=1.1;}
 }
 // zmienia kopię środowiska (ENVS preset) – wołane przez curEnv()
 function env(e){
  const lum=Math.min(1.1,Math.max(.25,(e.amb[0]+e.amb[1]+e.amb[2])/3/.55)),v=vis;if(W.fx)W.fx.lum=lum;
  e.amb=e.amb.map((c,i)=>c*v.ambK*v.tint[i]);
  e.sun=e.sun.map((c,i)=>c*v.sunK*(.6+.4*v.tint[i]));
  e.shK=(e.shK||.88)*Math.min(1,.3+v.sunK*.8);
  e.haze=v.haze;e.hazeC=v.hazeC.map(c=>c*lum);
  e.fog=Math.max(e.fog,v.haze*.45);
  if(S.flash>0){const f=S.flash;e.amb=e.amb.map((c,i)=>c+f*[.55,.6,.85][i]);e.bloom=(e.bloom||0)+f*.5;}
  e.flash=S.flash;
  return e;}
 // cząsteczki (przestrzeń ekranu → świat jak popiół). V={W,H,z,cx,cy}
 function draw(R,V){
  const z=V.z,toX=(u)=>(u*V.W-V.W/2)/z+V.cx,toY=(u)=>(u*V.H-V.H/2)/z+V.cy;
  const wx=S.windV;
  if(vis.rain>.03){const n=Math.floor(parts.length*Math.min(1,vis.rain)*.8),col=[.78,.86,.96,.5+.12*vis.rain],dx=(.9+wx*.7)*14,dy=26;
   for(let i=0;i<n;i++){const p=parts[i],x=toX(p.x),y=toY(p.y),l=(.7+p.s*.6);R.line([x,y,x-dx*l/z,y+dy*l/z*1.15],1.4,col,{nocap:1});}}
  if(vis.snow>.03){const n=Math.floor(parts.length*Math.min(1,vis.snow)*.85);
   for(let i=0;i<n;i++){const p=parts[i],x=toX(p.x),y=toY(p.y),r=(1.9+p.s*2.8)/z;R.rect(R.DOT,0,0,16,16,x-r,y-r,r*2,r*2,{tint:[.95,.97,1,.82],bump:0});}}
  if(vis.sand>.03){const n=Math.floor(parts.length*Math.min(1,vis.sand));
   for(let i=0;i<n;i++){const p=parts[i],x=toX(p.x),y=toY(p.y),l=(14+p.s*34)*(.5+vis.sand*.5)/z;R.line([x,y,x-l,y+l*.12],1.5+p.k*1.2,[.88,.68,.4,.3+.3*p.s],{nocap:1});}}
  if(W.fx)W.fx.air(R,V);
 }
 // ---- gameplay ----
 const accPen=d=>{const t=cur();return t.acc+t.wind*.9*Math.max(0,d-1);};
 const W={
  TYPES,ORDER,ICO,S,vis,G:null,
  get id(){return S.id;},get type(){return cur();},get mv(){return cur().mv;},get rng(){return cur().rng;},get visR(){return cur().vis;},get windV(){return S.windV;},get flash(){return S.flash;},
  accPen,mods,tip,set,cycle,randomize,onTurn,update,env,draw,
  // wróg widoczny dla gracza? alfa 0–1 (płynne zanikanie na krańcu zasięgu widzenia)
  seen(d){const v=cur().vis;return v>=50?1:Math.max(0,Math.min(1,(v+1.2-d)/1.6));},
  alertR(){return Math.min(14,cur().vis);},
  html(){const t=cur(),m=mods(t),w=W.fx&&W.fx.state.warn&&S.id==='storm';return `<i class="wi">${ICO[S.id]}</i><b>${t.pl}</b>`+(m.length?`<small>${m.map(x=>x[0]).join(' · ')}</small>`:'<small>BEZ MODYFIKATORÓW</small>')+(w?'<small class="zz">⚡ PIORUN ZAPOWIEDZIANY – UCIEKAJ Z ZAZNACZONEGO HEKSU</small>':'');}
 };
 return W;
})();
