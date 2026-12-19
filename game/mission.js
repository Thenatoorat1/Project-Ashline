// Ashline – warstwa misji: statystyki, panel kolejności tur z wrogami, ekrany zwycięstwa i porażki.
// Ładowany PRZED game.js. Funkcje czytają globalne stany gry (hero, ENEMIES, turn…) dopiero w chwili wywołania.
const STAT={shots:0,hits:0,crits:0,kills:0,taken:0,reloads:0,ow:0,t0:performance.now(),over:false,dismissed:false};
const MISSION={
 G:null, // stan gry – game.js podaje go przez MISSION.G=…
 // panel „kolejność tur”: żywi wrogowie z paskiem HP, aktywny wróg podświetlony
 foesHtml(){const{ENEMIES,ETYPES}=this.G;
  const act=(this.G.eTurn&&this.G.eTurn.cur)||null,L={lookout:'L',gunner:'G',psycho:'P',scavenger:'S'};
  return ENEMIES.map(e=>{const pc=Math.max(0,Math.round(e.hp/e.hpMax*100));
   return `<div class="ts foe${e.alive?'':' dead'}${e===act?' act':''}" title="${ETYPES[e.t].pl}${e.alive?' – '+Math.ceil(e.hp)+'/'+e.hpMax+' HP':' – pokonany'}"><svg><use href="#i-skull"/></svg><em>${L[e.t]||'?'}</em><i><b style="width:${pc}%"></b></i></div>`;}).join('');
 },
 required(){const{ENEMIES,inv,LOOT_TOTAL,sawCheckpoint}=this.G; // [warunek, opis] – wymagane cele misji
  return[[ENEMIES.every(e=>!e.alive),'Wyeliminuj bandytów'],[inv.length>=LOOT_TOTAL,'Przeszukaj teren'],[sawCheckpoint,'Sprawdź punkt kontrolny']];
 },
 // wywoływane z hud(): sprawdza koniec misji
 check(){
  if(STAT.over||!this.G)return;
  if(this.G.lost){STAT.over=true;setTimeout(()=>MISSION.show(false),1500);return;}
  if(this.required().every(r=>r[0])){STAT.over=true;setTimeout(()=>MISSION.show(true),1600);}
 },
 rank(){const{turn,hero,trapHit}=this.G,t=turn,hp=hero.hp;let s=0;s+=t<=6?3:t<=10?2:t<=16?1:0;s+=hp>=70?3:hp>=40?2:hp>0?1:0;s+=trapHit?0:1;s+=STAT.shots?(STAT.hits/STAT.shots>=.6?2:STAT.hits/STAT.shots>=.4?1:0):0;
  return s>=8?'S':s>=6?'A':s>=4?'B':'C';},
 show(win){const{turn,hero,ENEMIES,inv,LOOT_TOTAL}=this.G;
  let o=document.getElementById('endscr');if(o)o.remove();
  o=document.createElement('div');o.id='endscr';o.className=win?'win':'lose';
  const sec=Math.round((performance.now()-STAT.t0)/1000),mm=Math.floor(sec/60),ss=String(sec%60).padStart(2,'0');
  const acc=STAT.shots?Math.round(STAT.hits/STAT.shots*100)+'%':'–';
  const rows=[['Tury',turn],['Wrogowie pokonani',`${STAT.kills}/${ENEMIES.length}`],['Celność',acc+` (${STAT.hits}/${STAT.shots})`],['Otrzymane obrażenia',STAT.taken],['Łup',`${inv.length}/${LOOT_TOTAL}`],['PD',hero.xp],['Czas',`${mm}:${ss}`]];
  const obj=this.required().map(([ok,t])=>`<li class="${ok?'done':'fail'}"><i></i><span>${t}</span></li>`).join('');
  o.innerHTML=`<div class="box"><div class="kick">POSTERUNEK B-14 — SEKTOR 7</div><h1>${win?'MISJA UKOŃCZONA':'PORAŻKA'}</h1>
   <p class="sub">${win?'Posterunek oczyszczony. Pustkowia są odrobinę mniej śmiertelne.':'Ranger padła. Pustkowia nie wybaczają błędów.'}</p>
   ${win?`<div class="rank"><span>OCENA</span><b>${this.rank()}</b></div>`:''}
   <ul class="eo">${obj}</ul><dl>${rows.map(r=>`<dt>${r[0]}</dt><dd>${r[1]}</dd>`).join('')}</dl>
   <div class="bt">${win?'<button id="esCont">KONTYNUUJ EKSPLORACJĘ</button>':''}<button id="esAgain" class="pri">${win?'ZAGRAJ PONOWNIE':'SPRÓBUJ PONOWNIE'}</button></div></div>`;
  document.body.appendChild(o);requestAnimationFrame(()=>o.classList.add('on'));
  document.getElementById('esAgain').onclick=()=>location.reload();
  const c=document.getElementById('esCont');if(c)c.onclick=()=>{o.classList.remove('on');setTimeout(()=>o.remove(),400);STAT.dismissed=true;};
  try{AUD.sfx(win?'loot':'turn');}catch(e){}
 }
};
