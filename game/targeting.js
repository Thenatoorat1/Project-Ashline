// Ashline – celowanie w części ciała (jak w Ostatnim Peronie): klik w wroga otwiera panel, wybierasz część, zatwierdzasz strzał.
// Ładowany PRZED game.js; stan gry podaje game.js przez TARGETING.G.
const PARTS=[
 {id:'head',pl:'Głowa',h:.9,mod:-22,dmg:2.0,crit:.3,fx:'Krytyk: ×2 obrażeń, 30% na kolejny ×1,5'},
 {id:'torso',pl:'Tułów',h:.6,mod:0,dmg:1.0,crit:.1,fx:'Najpewniejszy cel'},
 {id:'arms',pl:'Ręce',h:.62,mod:-12,dmg:.7,crit:.05,fx:'Wróg celuje gorzej: −25% szansy na 2 tury'},
 {id:'legs',pl:'Nogi',h:.25,mod:-8,dmg:.7,crit:.05,fx:'Wróg wolniejszy: −3 ruchu na 2 tury'},
];
const TARGETING={
 G:null,on:null,sel:'torso',
 chance(e,p){const g=this.G;return g.clampN(g.chanceToHit(g.hexDist(g.hero.c,e.c),g.enemyCover(e),g.WPN[g.hero.weapon].fall)+p.mod,5,95);},
 open(e){const g=this.G;if(!e.alive||g.eTurn||g.lost||g.hero.moving)return;
  const w=g.hero.weapon,W=g.WPN[w],d=g.hexDist(g.hero.c,e.c);
  if(d>W.range){g.toast('ZA DALEKO');g.log(`Cel poza zasięgiem (${W.range} heksów, ${W.pl}).`);return;}
  if(g.hero.ammo[w]<=0){g.toast('PUSTY MAGAZYNEK');g.log(`${W.pl}: brak amunicji w magazynku – przeładuj (R, 2 AP).`);return;}
  if(g.hero.ap<W.ap){g.toast('ZA MAŁO AP');g.log(`${W.pl}: strzał kosztuje ${W.ap} AP.`);return;}
  this.on=e;this.render();document.getElementById('aimP').classList.add('on');g.AUD.sfx('click');},
 close(){this.on=null;const p=document.getElementById('aimP');if(p)p.classList.remove('on');},
 pick(id){this.sel=id;this.render();},
 confirm(){const e=this.on;if(!e)return;const p=PARTS.find(x=>x.id===this.sel)||PARTS[1];this.close();this.G.playerShoot(e,false,p);},
 render(){const g=this.G,e=this.on,W=g.WPN[g.hero.weapon],T=g.ETYPES[e.t];
  document.getElementById('aimT').textContent='CEL: '+T.pl.toUpperCase();
  document.getElementById('aimS').textContent=`HP ${Math.ceil(e.hp)}/${e.hpMax} · dystans ${g.hexDist(g.hero.c,e.c)} · ${W.pl}`;
  const hs={head:[36,4,16,16],torso:[28,22,32,36],arms:[10,24,16,32],legs:[28,60,32,34]};
  const rows=PARTS.map(p=>{const c=this.chance(e,p),lo=Math.round(W.dmg[0]*p.dmg),hi=Math.round(W.dmg[1]*p.dmg);
   return `<button class="ap${p.id===this.sel?' sel':''}" data-p="${p.id}"><span class="pn2">${p.pl}</span><b>${c}%</b><small>${lo}–${hi} obr. · ${p.fx}</small></button>`;}).join('');
  const sv=`<svg viewBox="0 0 80 100" class="sil"><g>${[['head','<circle cx="40" cy="12" r="9"/>'],['torso','<rect x="28" y="23" width="24" height="34" rx="4"/>'],['arms','<rect x="14" y="25" width="11" height="32" rx="4"/><rect x="55" y="25" width="11" height="32" rx="4"/>'],['legs','<rect x="28" y="60" width="11" height="36" rx="4"/><rect x="41" y="60" width="11" height="36" rx="4"/>']].map(([id,sh])=>`<g class="hp${id===this.sel?' sel':''}" data-p="${id}">${sh}<text x="${{head:40,torso:40,arms:19.5,legs:40}[id]}" y="${{head:15,torso:44,arms:44,legs:82}[id]}" text-anchor="middle">${this.chance(e,PARTS.find(x=>x.id===id))}</text></g>`).join('')}</g></svg>`;
  document.getElementById('aimB').innerHTML=`<div class="sv">${sv}</div><div class="rw">${rows}</div>`;
  document.getElementById('aimGo').innerHTML=`ODDAJ STRZAŁ <em>${W.ap} AP</em>`;
  for(const b of document.querySelectorAll('#aimB [data-p]'))b.onclick=()=>this.pick(b.dataset.p);}
};
document.getElementById('aimNo').onclick=()=>TARGETING.close();
document.getElementById('aimGo').onclick=()=>TARGETING.confirm();
