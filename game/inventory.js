'use strict';
// Project: Ashline – ekwipunek (v0.10.0). Okno otwierane klawiszem I / przyciskiem, siatka plecaka (przeciągnij, R obraca),
// sloty postaci, okno łupu z kontenerów. Zależności od gry wstrzykuje INV.init(...) na końcu game.js.
(function(){
const $=id=>document.getElementById(id);
// ---------- ikony (SVG, brudny post-apo; viewBox = proporcje przedmiotu) ----------
const C={m:'#8a8478',d:'#3a362f',dd:'#211f1b',w:'#7a5a3a',w2:'#5a4028',o:'#6b7048',o2:'#4d5233',r:'#a4562e',b:'#c29a45',g:'#5f7a4a',k:'#b8b0a0',red:'#9a3a2a'};
const S=(vb,body)=>`<svg viewBox="0 0 ${vb}" preserveAspectRatio="xMidYMid meet">${body}</svg>`;
const ICO={
 rifle:S('200 80',`<path d="M4 38l40-6 22 4 4 14-28 8-20 6z" fill="${C.w}"/><path d="M62 30h92v10H62z" fill="${C.dd}"/><path d="M66 32h80v3H66z" fill="${C.m}"/><path d="M150 33h46v5h-46z" fill="${C.d}"/><rect x="192" y="31" width="6" height="9" fill="${C.m}"/><rect x="80" y="16" width="52" height="11" rx="4" fill="${C.d}"/><rect x="84" y="19" width="12" height="5" fill="#5b7a8a"/><rect x="118" y="19" width="12" height="5" fill="#5b7a8a"/><path d="M96 40h20v20l-6 4h-10z" fill="${C.dd}"/><path d="M62 40h36v6H62z" fill="${C.w2}"/>`),
 shotgun:S('200 80',`<path d="M4 36l46-8 22 4 4 14-30 8-22 4z" fill="${C.w}"/><path d="M70 28h120v8H70z" fill="${C.dd}"/><path d="M70 37h120v7H70z" fill="${C.d}"/><path d="M72 29h114v2H72z" fill="${C.m}"/><path d="M110 44h46v9h-46z" fill="${C.w2}"/><path d="M70 36h30v14H70z" fill="${C.d}"/><rect x="186" y="24" width="5" height="6" fill="${C.b}"/>`),
 pistol:S('90 70',`<path d="M10 20h66v16H10z" fill="${C.dd}"/><path d="M12 22h60v4H12z" fill="${C.m}"/><path d="M44 36h24v8H44z" fill="${C.d}"/><path d="M12 36l26 0 8 6 -8 24H22z" fill="${C.w}" transform="translate(6 0)"/><path d="M28 38c4 0 6 2 6 6" stroke="${C.m}" stroke-width="3" fill="none"/><rect x="72" y="22" width="5" height="6" fill="${C.m}"/>`),
 knife:S('40 90',`<path d="M20 4c8 12 10 34 8 52H14c-2-18 0-40 6-52z" fill="${C.k}"/><path d="M20 4c-4 14-6 34-6 52h4c0-18 0-38 2-52z" fill="#e0d9c8" opacity=".6"/><rect x="8" y="55" width="24" height="6" rx="2" fill="${C.dd}"/><rect x="14" y="61" width="12" height="26" rx="3" fill="${C.w2}"/><path d="M14 68h12M14 75h12" stroke="${C.dd}" stroke-width="2"/>`),
 ammo_762:S('60 60',`<rect x="6" y="14" width="48" height="36" rx="3" fill="${C.o2}"/><rect x="6" y="14" width="48" height="8" fill="${C.o}"/>${[14,24,34,44].map(x=>`<path d="M${x-3} 40l3-16 3 16z" fill="${C.b}"/><rect x="${x-3}" y="40" width="6" height="8" fill="#a0782f"/>`).join('')}<text x="30" y="21" font-size="8" text-anchor="middle" fill="#d8cfae" font-family="monospace">7.62</text>`),
 ammo_9mm:S('60 60',`<rect x="8" y="18" width="44" height="30" rx="3" fill="${C.d}"/><rect x="8" y="18" width="44" height="7" fill="#5a5448"/>${[16,26,36,46].map(x=>`<path d="M${x-3} 38l1.5-8h3l1.5 8z" fill="${C.b}"/><rect x="${x-3}" y="38" width="6" height="7" fill="#b78a3a"/>`).join('')}<text x="30" y="24" font-size="8" text-anchor="middle" fill="#d8cfae" font-family="monospace">9mm</text>`),
 ammo_shell:S('60 60',`<rect x="6" y="16" width="48" height="34" rx="3" fill="#5a2a22"/><rect x="6" y="16" width="48" height="7" fill="#7a3a2c"/>${[15,28,41].map(x=>`<rect x="${x-5}" y="28" width="10" height="16" rx="2" fill="${C.red}"/><rect x="${x-5}" y="40" width="10" height="5" fill="${C.b}"/>`).join('')}<text x="30" y="22" font-size="8" text-anchor="middle" fill="#e6cdb8" font-family="monospace">12/70</text>`),
 bandage:S('60 60',`<ellipse cx="30" cy="34" rx="20" ry="14" fill="#cfc6ae"/><ellipse cx="30" cy="30" rx="20" ry="14" fill="#e6dfc8"/><ellipse cx="30" cy="30" rx="8" ry="5" fill="#8a8470"/><path d="M12 26c8 8 28 8 36 0" stroke="#b9b095" fill="none" stroke-width="1.5"/><rect x="27" y="14" width="6" height="14" fill="${C.red}" opacity=".85"/><rect x="23" y="18" width="14" height="6" fill="${C.red}" opacity=".85"/>`),
 canned:S('60 60',`<rect x="14" y="14" width="32" height="38" rx="3" fill="#8a7a50"/><rect x="14" y="14" width="32" height="6" fill="${C.k}"/><rect x="14" y="46" width="32" height="6" fill="${C.k}"/><rect x="18" y="24" width="24" height="18" fill="#a4562e"/><path d="M22 33h16" stroke="#e6cdb8" stroke-width="3"/><ellipse cx="30" cy="14" rx="16" ry="3" fill="#a9a293"/>`),
 parts:S('120 60',`<rect x="6" y="8" width="108" height="44" rx="3" fill="#2f5a3a"/><path d="M14 20h30l8 8h30M14 40h24l10-8h40" stroke="#c29a45" stroke-width="2" fill="none"/><rect x="62" y="14" width="22" height="16" fill="${C.dd}"/><rect x="26" y="26" width="14" height="10" fill="${C.d}"/><circle cx="100" cy="18" r="6" fill="${C.b}"/><circle cx="100" cy="40" r="5" fill="${C.m}"/><rect x="88" y="26" width="10" height="16" rx="2" fill="${C.r}"/>`),
 radio:S('100 100',`<rect x="12" y="30" width="76" height="58" rx="4" fill="${C.o2}"/><rect x="12" y="30" width="76" height="8" fill="${C.o}"/><path d="M74 30L86 4" stroke="${C.m}" stroke-width="3"/><circle cx="34" cy="62" r="14" fill="${C.dd}"/><circle cx="34" cy="62" r="9" fill="${C.d}"/><path d="M34 62l6-6" stroke="${C.b}" stroke-width="2"/><rect x="54" y="48" width="26" height="12" fill="#506a4a"/><circle cx="60" cy="74" r="4" fill="${C.red}"/><circle cx="74" cy="74" r="4" fill="${C.m}"/><path d="M16 84h68" stroke="${C.dd}" stroke-width="2"/>`),
 lamp:S('50 100',`<path d="M12 12h26l-4 8H16z" fill="${C.d}"/><path d="M25 2c-6 0-8 6-4 10h8c4-4 2-10-4-10z" fill="none" stroke="${C.m}" stroke-width="2"/><rect x="14" y="20" width="22" height="46" rx="3" fill="#9ab4a0" opacity=".55"/><path d="M25 62c-8-6-3-14 0-22 3 8 8 16 0 22z" fill="${C.b}"/><path d="M25 60c-4-3-2-8 0-12 2 5 4 9 0 12z" fill="#f3d27a"/><rect x="10" y="66" width="30" height="14" rx="2" fill="${C.r}"/><rect x="8" y="80" width="34" height="6" fill="${C.d}"/>`),
 toolkit:S('100 100',`<rect x="10" y="34" width="80" height="54" rx="4" fill="${C.red}"/><rect x="10" y="34" width="80" height="12" fill="#b94c38"/><path d="M34 34V22h32v12" stroke="${C.dd}" stroke-width="5" fill="none"/><rect x="40" y="52" width="20" height="10" rx="2" fill="${C.b}"/><path d="M14 68h72" stroke="${C.dd}" stroke-width="2"/><circle cx="18" cy="40" r="2" fill="${C.k}"/><circle cx="82" cy="40" r="2" fill="${C.k}"/>`),
 bino:S('60 60',`<rect x="8" y="22" width="18" height="30" rx="5" fill="${C.d}"/><rect x="34" y="22" width="18" height="30" rx="5" fill="${C.d}"/><rect x="24" y="30" width="12" height="10" fill="${C.dd}"/><rect x="10" y="12" width="14" height="14" rx="2" fill="${C.dd}"/><rect x="36" y="12" width="14" height="14" rx="2" fill="${C.dd}"/><circle cx="17" cy="50" r="5" fill="#5b7a8a"/><circle cx="43" cy="50" r="5" fill="#5b7a8a"/>`),
 vest:S('100 100',`<path d="M26 10l14 8h20l14-8 12 16-6 14v50H20V40l-6-14z" fill="${C.o2}"/><path d="M40 18l10 14 10-14" fill="${C.dd}"/><rect x="24" y="52" width="24" height="18" rx="2" fill="${C.d}"/><rect x="52" y="52" width="24" height="18" rx="2" fill="${C.d}"/><path d="M50 32v58" stroke="${C.dd}" stroke-width="2"/><rect x="28" y="76" width="44" height="8" fill="${C.o}"/><path d="M30 12v14M70 12v14" stroke="${C.dd}" stroke-width="4"/>`),
 jacket:S('100 100',`<path d="M30 10l20 10 20-10 18 12 8 40-12 4-4-22v46H20V44l-4 22-12-4 8-40z" fill="${C.w}"/><path d="M50 20v70" stroke="${C.w2}" stroke-width="3"/><path d="M30 10l20 10 20-10" fill="none" stroke="${C.w2}" stroke-width="4"/><rect x="24" y="58" width="20" height="14" fill="${C.w2}"/><rect x="56" y="58" width="20" height="14" fill="${C.w2}"/><circle cx="50" cy="40" r="2" fill="${C.b}"/><circle cx="50" cy="56" r="2" fill="${C.b}"/>`),
 pack_small:S('80 80',`<path d="M16 24c0-10 10-16 24-16s24 6 24 16v50H16z" fill="${C.w}"/><rect x="22" y="44" width="36" height="22" rx="3" fill="${C.w2}"/><path d="M30 8v-4h20v4" stroke="${C.dd}" stroke-width="3" fill="none"/><rect x="36" y="36" width="8" height="10" fill="${C.b}"/><path d="M16 60h-6v-20h6M64 60h6v-20h-6" stroke="${C.dd}" stroke-width="4" fill="none"/>`),
 pack_army:S('100 100',`<path d="M18 28c0-14 14-22 32-22s32 8 32 22v64H18z" fill="${C.o}"/><path d="M18 40h64M18 58h64M18 76h64" stroke="${C.o2}" stroke-width="3"/><rect x="26" y="46" width="22" height="22" rx="2" fill="${C.o2}"/><rect x="52" y="46" width="22" height="22" rx="2" fill="${C.o2}"/><path d="M30 6V0h40v6" stroke="${C.dd}" stroke-width="4" fill="none"/><rect x="44" y="30" width="12" height="8" fill="${C.d}"/><path d="M18 84h-8V50h8M82 84h8V50h-8" stroke="${C.dd}" stroke-width="5" fill="none"/>`),
 pack_mtn:S('100 120',`<path d="M24 34c0-18 12-28 26-28s26 10 26 28v80H24z" fill="${C.red}"/><path d="M24 34c0-14 8-24 26-24" fill="none" stroke="#6a2a1e" stroke-width="3"/><path d="M24 52h52M24 74h52M24 96h52" stroke="#6a2a1e" stroke-width="3"/><rect x="30" y="58" width="18" height="30" rx="2" fill="#7a3224"/><rect x="52" y="58" width="18" height="30" rx="2" fill="#7a3224"/><path d="M14 46h10v52H14zM76 46h10v52H76z" fill="${C.d}"/><rect x="42" y="20" width="16" height="10" fill="${C.d}"/><path d="M20 112h60" stroke="${C.dd}" stroke-width="4"/>`),
};
// ---------- definicje przedmiotów ----------
// w,h = pola w siatce; kg = waga; slot = gdzie można założyć; stack = max w jednym polu
const IT={
 rifle:{n:'Karabin snajperski',c:'Broń długa',w:5,h:2,kg:4.5,slot:'gun',weapon:'rifle',d:'Dalekosiężny karabin z lunetą. Najlepszy zasięg, ciężki odrzut.'},
 shotgun:{n:'Strzelba',c:'Broń długa',w:5,h:2,kg:3.4,slot:'gun',weapon:'shotgun',d:'Dwururka z obciętą kolbą. Niszczy z bliska, daleko bezużyteczna.'},
 pistol:{n:'Pistolet',c:'Broń boczna',w:2,h:2,kg:1,slot:'pistol',weapon:'pistol',d:'Zużyty 9 mm. Tani w AP, słaby w obrażeniach.'},
 knife:{n:'Nóż bojowy',c:'Broń biała',w:1,h:2,kg:.4,slot:'melee',d:'Ostrze z rączką owiniętą izolacją. Walka wręcz – wkrótce.'},
 ammo_762:{n:'Amunicja 7.62',c:'Amunicja',w:1,h:1,kg:.03,stack:40,ammo:'rifle',d:'Nabój do karabinu snajperskiego. zapas do przeładowania (R).'},
 ammo_9mm:{n:'Amunicja 9 mm',c:'Amunicja',w:1,h:1,kg:.02,stack:60,ammo:'pistol',d:'Nabój do pistoletu. zapas do przeładowania (R).'},
 ammo_shell:{n:'Naboje 12/70',c:'Amunicja',w:1,h:1,kg:.05,stack:24,ammo:'shotgun',d:'Śrutowe naboje do strzelby. zapas do przeładowania (R).'},
 bandage:{n:'Bandaż',c:'Medyczne',w:1,h:1,kg:.1,stack:5,use:{hp:25,ap:2},d:'Zatrzymuje krwawienie. Leczy 25 HP (2 AP).'},
 canned:{n:'Konserwa',c:'Jedzenie',w:1,h:1,kg:.4,stack:6,use:{hp:10,ap:1},d:'Fasola w sosie. Leczy 10 HP (1 AP).'},
 parts:{n:'Części elektroniczne',c:'Materiały',w:2,h:1,kg:.3,d:'Płytki i kable. Przydadzą się u mechanika.'},
 radio:{n:'Radio polowe',c:'Sprzęt',w:2,h:2,kg:3,slot:'gadget',d:'Wojskowa radiostacja. Szumi, ale działa.'},
 lamp:{n:'Lampa naftowa',c:'Sprzęt',w:1,h:2,kg:.8,slot:'gadget',d:'Oświetla otoczenie postaci.'},
 toolkit:{n:'Skrzynka z narzędziami',c:'Sprzęt',w:2,h:2,kg:5,d:'Klucze, szczypce, taśma. Ciężka.'},
 bino:{n:'Lornetka',c:'Sprzęt',w:1,h:1,kg:.6,slot:'gadget',d:'Odległe obserwacje.'},
 vest:{n:'Kamizelka kuloodporna',c:'Pancerz',w:3,h:3,kg:5,slot:'armor',armor:.3,d:'Płyty balistyczne w płóciennej kamizelce. −30% obrażeń.'},
 jacket:{n:'Skórzana kurtka',c:'Pancerz',w:3,h:3,kg:2,slot:'armor',armor:.12,d:'Gruba, wytarta. −12% obrażeń.'},
 pack_small:{n:'Mały plecak',c:'Plecak',w:3,h:3,kg:.8,slot:'pack',pack:{w:8,h:4,kg:25},d:'Pojemność 8×4, udźwig 25 kg.'},
 pack_army:{n:'Plecak wojskowy',c:'Plecak',w:3,h:3,kg:1.6,slot:'pack',pack:{w:10,h:6,kg:35},d:'Pojemność 10×6, udźwig 35 kg.'},
 pack_mtn:{n:'Plecak górski',c:'Plecak',w:3,h:4,kg:2.2,slot:'pack',pack:{w:12,h:8,kg:50},d:'Pojemność 12×8, udźwig 50 kg.'},
};
const SLOTS=[ // klucz, etykieta, akceptowany typ, rozmiar w polach
 ['gunA','BROŃ GŁÓWNA','gun',5,2],['gunB','BROŃ ZAPASOWA','gun',5,2],
 ['armor','PANCERZ','armor',3,3],['pack','PLECAK','pack',3,3],
 ['pistol','PISTOLET','pistol',2,2],['melee','BROŃ BIAŁA','melee',2,2],['g1','GADŻET','gadget',2,2],['g2','GADŻET','gadget',2,2]];
const LOOT={wood_crate:[['canned',3],['ammo_shell',8]],metal_case:[['ammo_762',20]],loot_chest:[['parts',2],['ammo_9mm',12],['vest',1]],backpack:[['bandage',2],['pack_army',1]],radio:[['radio',1],['parts',1]],lantern:[['lamp',1]],toolkit:[['toolkit',1],['parts',1]]};
let G=null,CELL=40;
// ---------- stan ----------
const st={open:false,pack:null,eq:{},cont:null,drag:null,sel:null};
const dim=(id,r)=>r?[IT[id].h,IT[id].w]:[IT[id].w,IT[id].h];
function mkGrid(w,h,items){return {w,h,items:items||[]};}
function fits(g,id,x,y,r,skip){const [w,h]=dim(id,r);if(x<0||y<0||x+w>g.w||y+h>g.h)return false;
 for(const o of g.items){if(o===skip)continue;const [ow,oh]=dim(o.id,o.r);if(x<o.x+ow&&o.x<x+w&&y<o.y+oh&&o.y<y+h)return false;}return true;}
function findSpot(g,id,skip){for(let r=0;r<2;r++)for(let y=0;y<g.h;y++)for(let x=0;x<g.w;x++)if(fits(g,id,x,y,r,skip))return [x,y,r];return null;}
function kgOf(items){return items.reduce((s,o)=>s+IT[o.id].kg*o.q,0);}
function packDef(){const e=st.eq.pack;return e?IT[e.id].pack:{w:6,h:3,kg:15};}
function loadKg(){let k=kgOf(st.pack.items);for(const s in st.eq)if(st.eq[s])k+=IT[st.eq[s].id].kg;return k;}
// dodaje do siatki (stakuje, potem szuka miejsca); zwraca ile nie weszło
function addTo(g,id,q,limitKg){const d=IT[id];
 if(d.stack)for(const o of g.items)if(o.id===id&&o.q<d.stack&&q>0){const t=Math.min(q,d.stack-o.q);o.q+=t;q-=t;}
 while(q>0){const sp=findSpot(g,id);if(!sp)break;const t=Math.min(q,d.stack||1);g.items.push({id,q:t,x:sp[0],y:sp[1],r:sp[2]});q-=t;}
 return q;}
function addBag(id,q){ // do plecaka, z limitem udźwigu
 const d=IT[id],room=Math.max(0,Math.floor((packDef().kg-loadKg()+1e-6)/d.kg));const t=Math.min(q,room);if(t<=0)return q;return q-t+addTo(st.pack,id,t);}
function count(id){let n=0;for(const o of st.pack.items)if(o.id===id)n+=o.q;return n;}
function take(id,q){for(const o of [...st.pack.items]){if(o.id!==id||q<=0)continue;const t=Math.min(q,o.q);o.q-=t;q-=t;if(o.q<=0)st.pack.items.splice(st.pack.items.indexOf(o),1);}return q;}
// ---------- zasady slotów ----------
const slotKind=k=>SLOTS.find(s=>s[0]===k)[2];
const okSlot=(k,id)=>IT[id].slot===slotKind(k);
function apCost(id){if(!G||!G.ENEMIES().some(e=>e.alive))return 0;const s=IT[id].slot;return s==='armor'?3:s==='pack'?2:1;}
function busy(){return G&&(G.eTurn()||G.hero.moving);}
function pay(ap){if(!ap)return true;if(G.hero.ap<ap){G.toast('ZA MAŁO AP');G.log(`Zmiana ekwipunku kosztuje ${ap} AP, masz ${G.hero.ap}.`);return false;}G.hero.ap-=ap;G.hud();return true;}
function relayout(items,w,h,extra){ // przepakowanie plecaka po zmianie rozmiaru; null = się nie mieści
 const g=mkGrid(w,h);const all=items.concat(extra||[]).sort((a,b)=>IT[b.id].w*IT[b.id].h-IT[a.id].w*IT[a.id].h);
 for(const o of all){const sp=findSpot(g,o.id);if(!sp)return null;g.items.push({id:o.id,q:o.q,x:sp[0],y:sp[1],r:sp[2]});}return g;}
// zakłada przedmiot z siatki/innego slotu do slotu k; src = {g,it} albo {slot}
function equip(k,id,src){
 if(!okSlot(k,id)){G.toast('NIE PASUJE DO SLOTU');return false;}
 const old=st.eq[k];const ap=apCost(id);
 if(k==='pack'){const p=IT[id].pack,items=st.pack.items.filter(o=>!src||o!==src.it);const ex=old?[{id:old.id,q:1}]:[];
  const ng=relayout(items,p.w,p.h,ex);if(!ng){G.toast('RZECZY SIĘ NIE MIESZCZĄ');return false;}
  if(!pay(ap))return false;if(src&&src.g)src.g.items.splice(src.g.items.indexOf(src.it),1);st.pack=ng;st.eq.pack={id,q:1};afterChange();return true;}
 // zdejmowane miejsce: stary przedmiot wraca tam, skąd przyszło (jeśli zmieści się) albo do plecaka
 if(src&&src.g){const it=src.it;src.g.items.splice(src.g.items.indexOf(it),1);
  if(old){const spot=fits(src.g,old.id,it.x,it.y,it.r)?[it.x,it.y,it.r]:findSpot(src.g,old.id);
   if(!spot){src.g.items.push(it);G.toast('BRAK MIEJSCA NA STARY PRZEDMIOT');return false;}
   if(!pay(ap)){src.g.items.push(it);return false;}
   src.g.items.push({id:old.id,q:1,x:spot[0],y:spot[1],r:spot[2]});}
  else if(!pay(ap)){src.g.items.push(it);return false;}
  if(it.q>1){it.q--;src.g.items.push(it);}}
 else if(src&&src.slot){if(!okSlot(src.slot,old?old.id:id)&&old){return false;}if(!pay(ap))return false;st.eq[src.slot]=old||null;}
 st.eq[k]={id,q:1};afterChange();return true;}
function unequip(k){const e=st.eq[k];if(!e)return false;if(k==='pack'){G.toast('NAJPIERW ZDEJMIJ PLECAK PRZEDMIOTAMI – PODMIEŃ GO INNYM');return false;}
 if(busy()){G.toast('NIE TERAZ');return false;}
 const sp=findSpot(st.pack,e.id);if(!sp){G.toast('PLECAK PEŁNY');return false;}
 if(loadKg()>packDef().kg+.001&&false)return false;
 if(!pay(apCost(e.id)))return false;st.pack.items.push({id:e.id,q:1,x:sp[0],y:sp[1],r:sp[2]});st.eq[k]=null;afterChange();return true;}
function afterChange(){syncWeapon();render();G&&G.hud();}
// ---------- broń ----------
function weapons(){const out=[];for(const k of ['gunA','gunB','pistol']){const e=st.eq[k];if(e&&IT[e.id].weapon&&!out.includes(IT[e.id].weapon))out.push(IT[e.id].weapon);}return out;}
function syncWeapon(){if(!G)return;const w=weapons();if(!w.length){G.hero.unarmed=true;return;}G.hero.unarmed=false;if(!w.includes(G.hero.weapon))G.hero.weapon=w[0];}
function ammoFor(w){const id=Object.keys(IT).find(i=>IT[i].ammo===w);return id;}
function ammoCount(w){return count(ammoFor(w));}
function ammoUse(w){const id=ammoFor(w);if(count(id)<1)return false;take(id,1);if(st.open)render();return true;}
function armor(){const e=st.eq.armor;return e?IT[e.id].armor:0;}
// ---------- łup ----------
function makeLoot(name){const t=LOOT[name]||[['parts',1]];const g=mkGrid(5,4);for(const [id,q] of t)addTo(g,id,q);return g;}
function openContainer(o,onEmpty){if(!o.cont)o.cont=makeLoot(o.name);st.cont={o,onEmpty,title:o.pl||'Kontener'};st.open=true;show();render();}
function checkEmpty(){const c=st.cont;if(c&&!c.o.cont.items.length){const f=c.onEmpty;st.cont=null;f&&f();}}
// ---------- UI ----------
function iconEl(id,r){const d=document.createElement('div');d.className='ic';d.innerHTML=ICO[id]||'';if(r)d.classList.add('rot');return d;}
function itemBox(g,it,gridEl){const [w,h]=dim(it.id,it.r),b=document.createElement('div');b.className='itm';
 b.style.cssText=`left:${it.x*CELL}px;top:${it.y*CELL}px;width:${w*CELL}px;height:${h*CELL}px`;
 const ic=iconEl(it.id,it.r);if(it.r){ic.style.width=h*CELL+'px';ic.style.height=w*CELL+'px';}b.appendChild(ic);
 if(it.q>1){const q=document.createElement('span');q.className='q';q.textContent=it.q;b.appendChild(q);}
 if(st.sel===it)b.classList.add('sel');
 b.addEventListener('pointerdown',e=>startDrag(e,{g,it}));b.addEventListener('dblclick',()=>quick(g,it));
 b.addEventListener('contextmenu',e=>{e.preventDefault();quick(g,it);});
 b.addEventListener('pointerenter',()=>tip(it.id,it.q));b.addEventListener('pointerleave',()=>tip(null));return b;}
function gridPane(g,el){el.innerHTML='';el.style.width=g.w*CELL+'px';el.style.height=g.h*CELL+'px';el._g=g;for(const it of g.items)el.appendChild(itemBox(g,it,el));}
function slotEl(k,label,w,h){const s=document.createElement('div');s.className='slot s-'+k;s.dataset.slot=k;s.style.width=w*CELL+'px';s.style.height=h*CELL+'px';
 const l=document.createElement('span');l.className='sl';l.textContent=label;s.appendChild(l);const e=st.eq[k];
 if(e){const ic=iconEl(e.id);s.appendChild(ic);s.classList.add('full');
  if(IT[e.id].weapon&&G&&G.hero.weapon===IT[e.id].weapon&&!G.hero.unarmed)s.classList.add('act');
  s.addEventListener('pointerdown',ev=>startDrag(ev,{slot:k,it:{id:e.id,q:1,r:0}}));s.addEventListener('dblclick',()=>unequip(k));
  s.addEventListener('contextmenu',ev=>{ev.preventDefault();unequip(k);});
  s.addEventListener('pointerenter',()=>tip(e.id,1));s.addEventListener('pointerleave',()=>tip(null));}
 return s;}
function render(){if(!st.open||!$('iv'))return;
 CELL=innerWidth<720?30:innerWidth<1100?36:42;$('iv').style.setProperty('--c',CELL+'px');
 gridPane(st.pack,$('ivBag'));
 const p=packDef(),kg=loadKg();$('ivKg').textContent=`${kg.toFixed(1)} / ${p.kg} kg`;$('ivKg').classList.toggle('over',kg>p.kg);
 for(const s of SLOTS){const host=$('ivHero').querySelector('[data-host="'+s[0]+'"]');host.innerHTML='';host.appendChild(slotEl(s[0],s[1],s[3],s[4]));}
 const hero=G.hero;$('ivHp').textContent=`HP ${hero.hp}/100`;$('ivAp').textContent=`AP ${hero.ap}/${hero.apMax}`;$('ivArm').textContent=`Pancerz −${Math.round(armor()*100)}%`;
 const w=weapons(),cur=hero.unarmed?'—':G.WPN[hero.weapon].pl;$('ivWpn').textContent=`W ręku: ${cur}`;
 $('ivAmmo').textContent=`Zapas: 7.62 ×${count('ammo_762')} · 9 mm ×${count('ammo_9mm')} · 12/70 ×${count('ammo_shell')}`;
 const cp=$('ivCont');cp.hidden=!st.cont;if(st.cont){$('ivContT').textContent=st.cont.title.toUpperCase();gridPane(st.cont.o.cont,$('ivContG'));}
 $('ivUse').disabled=!(st.sel&&IT[st.sel.id].use);$('ivDrop').disabled=!st.sel;
 const sg=$('iv').querySelector('.sl-sel');}
function tip(id,q){const t=$('ivTip');if(!id){t.classList.remove('on');return;}const d=IT[id];let ex='';
 if(d.weapon){const W=G.WPN[d.weapon];ex=`<p class="m">Obrażenia ${W.dmg[0]}–${W.dmg[1]} · zasięg ${W.range} · strzał ${W.ap} AP<br>Amunicja: ${count(ammoFor(d.weapon))} szt.</p>`;}
 if(d.slot)ex+=`<p class="m dim">Dwuklik: ${st.eq&&Object.values(st.eq).some(e=>e&&e.id===id)?'zdejmij':'załóż'}${d.slot==='gun'||d.slot==='pistol'||d.slot==='gadget'?' (1 AP w walce)':d.slot==='armor'?' (3 AP w walce)':d.slot==='pack'?' (2 AP w walce)':''}</p>`;
 if(d.use)ex+=`<p class="m dim">Dwuklik: użyj (${d.use.ap} AP)</p>`;
 t.innerHTML=`<b>${d.n}</b>${q>1?' ×'+q:''}<span class="c">${d.c} · ${d.w}×${d.h} · ${(d.kg*(q||1)).toFixed(2).replace(/\.?0+$/,'')} kg</span><p>${d.d}</p>${ex}`;t.classList.add('on');place(t);}
const ptr={x:0,y:0};function place(t){const w=t.offsetWidth,h=t.offsetHeight;let x=ptr.x+16,y=ptr.y+16;if(x+w>innerWidth-6)x=ptr.x-w-12;if(y+h>innerHeight-6)y=Math.max(6,ptr.y-h-12);t.style.left=Math.max(6,x)+'px';t.style.top=y+'px';}
addEventListener('pointermove',e=>{ptr.x=e.clientX;ptr.y=e.clientY;const t=$('ivTip');if(t&&t.classList.contains('on'))place(t);if(st.drag)moveDrag(e);},true);
// ---------- przeciąganie ----------
function startDrag(e,src){if(e.button!==0||busy())return;e.preventDefault();tip(null);
 st.sel=src.it;st.drag={src,it:src.it,r:src.it.r|0,pid:e.pointerId,moved:false,x0:e.clientX,y0:e.clientY};
 for(const b of document.querySelectorAll('#iv .itm'))b.classList.toggle('sel',b===e.currentTarget);$('ivUse').disabled=!(IT[src.it.id].use&&src.g===st.pack);$('ivDrop').disabled=!src.g;}
function ghost(){const d=st.drag;if(!d.el){const [w,h]=dim(d.it.id,d.r),b=document.createElement('div');b.className='ghost';b.appendChild(iconEl(d.it.id,d.r));$('iv').appendChild(b);d.el=b;}
 const [w,h]=dim(d.it.id,d.r);d.el.style.width=w*CELL+'px';d.el.style.height=h*CELL+'px';const ic=d.el.firstChild;ic.classList.toggle('rot',!!d.r);
 if(d.r){ic.style.width=h*CELL+'px';ic.style.height=w*CELL+'px';}else{ic.style.width='100%';ic.style.height='100%';}}
function target(d){ // co jest pod kursorem
 const [w,h]=dim(d.it.id,d.r);const cx=ptr.x,cy=ptr.y;
 for(const el of document.elementsFromPoint(cx,cy)){
  if(el.dataset&&el.dataset.slot){return {slot:el.dataset.slot};}
  if(el._g||(el.id&&el._g)){}
  const gr=el.closest&&el.closest('.grid');if(gr&&gr._g){const r=gr.getBoundingClientRect();
   const x=Math.round((cx-r.left)/CELL-w/2),y=Math.round((cy-r.top)/CELL-h/2);return {g:gr._g,x:Math.max(0,Math.min(gr._g.w-w,x)),y:Math.max(0,Math.min(gr._g.h-h,y))};}}
 return null;}
function moveDrag(e){const d=st.drag;if(!d)return;if(!d.moved&&Math.hypot(e.clientX-d.x0,e.clientY-d.y0)<4)return;d.moved=true;ghost();
 const [w,h]=dim(d.it.id,d.r);d.el.style.left=e.clientX-w*CELL/2+'px';d.el.style.top=e.clientY-h*CELL/2+'px';
 for(const s of document.querySelectorAll('#iv .slot'))s.classList.remove('ok','bad');
 const t=target(d);if(t&&t.slot)document.querySelector('#iv [data-slot="'+t.slot+'"]').classList.add(okSlot(t.slot,d.it.id)?'ok':'bad');}
addEventListener('pointerup',e=>{const d=st.drag;if(!d)return;st.drag=null;if(d.el)d.el.remove();
 for(const s of document.querySelectorAll('#iv .slot'))s.classList.remove('ok','bad');
 if(!d.moved)return;
 const t=target(d),src=d.src;
 if(!t){ // poza panelami = wyrzuć
  if(src.slot){if(!unequipDrop(src.slot))render();return;}dropItem(src.g,src.it);return;}
 if(t.slot){if(src.slot===t.slot){render();return;}if(src.slot){ // slot -> slot (np. gadżet / broń)
   if(okSlot(t.slot,d.it.id)){const a=st.eq[src.slot],b=st.eq[t.slot];if(pay(apCost(a.id))){st.eq[t.slot]=a;st.eq[src.slot]=b&&okSlot(src.slot,b.id)?b:(b&&addBag(b.id,1)?null:b);afterChange();return;}}render();return;}
  equip(t.slot,d.it.id,src);render();return;}
 // do siatki
 const g=t.g;
 if(src.slot){ // ze slotu do siatki: zdejmij
  if(busy()||src.slot==='pack'){render();return;}if(!fits(g,d.it.id,t.x,t.y,d.r)){G.toast('NIE MIEŚCI SIĘ');render();return;}
  if(!pay(apCost(d.it.id))){render();return;}g.items.push({id:d.it.id,q:1,x:t.x,y:t.y,r:d.r});st.eq[src.slot]=null;afterChange();return;}
 const same=src.g===g;
 if(!same){ // między plecakiem a kontenerem
  const dest=g===st.pack;if(dest){const k=IT[d.it.id].kg*d.it.q;if(loadKg()+k>packDef().kg+.001){G.toast('ZA CIĘŻKO');render();return;}}}
 if(fits(g,d.it.id,t.x,t.y,d.r,src.it)){src.g.items.splice(src.g.items.indexOf(src.it),1);src.it.x=t.x;src.it.y=t.y;src.it.r=d.r;
  if(!same&&IT[d.it.id].stack){const rest=addTo(g,d.it.id,src.it.q);if(rest){src.it.q=rest;src.g.items.push(src.it);}}else g.items.push(src.it);}
 else{ // spróbuj stackowania na tym samym typie
  const o=g.items.find(o=>o!==src.it&&o.id===d.it.id&&IT[o.id].stack&&o.q<IT[o.id].stack&&t.x>=o.x&&t.x<o.x+dim(o.id,o.r)[0]&&t.y>=o.y&&t.y<o.y+dim(o.id,o.r)[1]);
  if(o){const m=Math.min(IT[o.id].stack-o.q,src.it.q);o.q+=m;src.it.q-=m;if(src.it.q<=0)src.g.items.splice(src.g.items.indexOf(src.it),1);}
  else G.toast('TU SIĘ NIE MIEŚCI');}
 sound('loot');render();checkEmpty();},true);
function unequipDrop(k){const e=st.eq[k];if(!e||k==='pack'||busy())return false;if(!pay(apCost(e.id)))return false;st.eq[k]=null;G.log(`Wyrzucasz: ${IT[e.id].n}.`);afterChange();return true;}
function dropItem(g,it){if(busy())return;g.items.splice(g.items.indexOf(it),1);st.sel=null;G.log(`Wyrzucasz: ${IT[it.id].n}${it.q>1?' ×'+it.q:''}.`);render();checkEmpty();}
addEventListener('keydown',e=>{if(!st.open)return;const k=e.key.toLowerCase();
 if(st.drag&&k==='r'){const d=st.drag;d.r^=1;if(d.moved)ghost();e.stopImmediatePropagation();return;}
 if(k==='i'||k==='escape'){toggle(false);e.stopImmediatePropagation();e.preventDefault();return;}
 if(k==='delete'&&st.sel&&st.pack.items.includes(st.sel)){dropItem(st.pack,st.sel);}
 e.stopImmediatePropagation();},true);
// ---------- akcje ----------
function sound(n){try{G.AUD.sfx(n);}catch(_){}}
function quick(g,it){if(busy()){G.toast('NIE TERAZ');return;}const d=IT[it.id];
 if(st.cont&&g===st.cont.o.cont){ // z kontenera do plecaka
  const kgOk=Math.min(it.q,Math.floor((packDef().kg-loadKg()+1e-6)/d.kg));if(kgOk<1){G.toast('ZA CIĘŻKO');return;}
  const t=Math.min(it.q,kgOk),rest=addTo(st.pack,it.id,t);const moved=t-rest;if(moved<=0){G.toast('PLECAK PEŁNY');return;}
  it.q-=moved;if(it.q<=0)g.items.splice(g.items.indexOf(it),1);sound('loot');render();checkEmpty();return;}
 if(d.use){useItem(it);return;}
 if(d.slot){const k=d.slot==='gun'?(!st.eq.gunA?'gunA':!st.eq.gunB?'gunB':'gunA'):d.slot==='gadget'?(!st.eq.g1?'g1':!st.eq.g2?'g2':'g1'):d.slot;
  if(equip(k,it.id,{g,it}))sound('click');}}
function useItem(it){const d=IT[it.id];if(!d.use)return;if(busy()){G.toast('NIE TERAZ');return;}const hero=G.hero;
 if(d.use.hp&&hero.hp>=100){G.toast('PEŁNE HP');return;}if(!pay(G.ENEMIES().some(e=>e.alive)?d.use.ap:0))return;
 const h=Math.min(d.use.hp,100-hero.hp);hero.hp+=h;it.q--;if(it.q<=0){st.pack.items.splice(st.pack.items.indexOf(it),1);if(st.sel===it)st.sel=null;}
 G.toast('+'+h+' HP');G.log(`${d.n}: +${h} HP.`);sound('loot');render();G.hud();}
// ---------- otwieranie ----------
function toggle(v){const want=v===undefined?!st.open:v;if(want&&G&&(G.lost()||(G.eTurn()&&false)))return;st.open=want;if(want){show();render();}else{hide();}}
function show(){$('iv').hidden=false;document.body.classList.add('ivOpen');sound('click');}
function hide(){$('iv').hidden=true;st.cont=null;st.drag=null;st.open=false;document.body.classList.remove('ivOpen');const t=$('ivTip');t&&t.classList.remove('on');}
function build(){const iv=document.createElement('section');iv.id='iv';iv.hidden=true;iv.setAttribute('aria-label','Ekwipunek');
 iv.innerHTML=`<div class="ivw">
  <div class="pn ivp" id="ivBagP"><div class="ph"><h3>PLECAK</h3><span id="ivKg"></span></div><div class="grid" id="ivBag"></div>
   <div class="bb"><button id="ivUse">UŻYJ</button><button id="ivDrop">WYRZUĆ</button></div></div>
  <div class="pn ivp" id="ivHeroP"><div class="ph"><h3>RANGER Z PUSTKOWI</h3><span id="ivHp"></span></div>
   <div id="ivHero"><div class="r r1"><i data-host="gunA"></i><i data-host="gunB"></i></div>
    <div class="r r2"><i data-host="armor"></i><div class="fig"><img src="assets/ranger_portrait.webp" alt=""></div><i data-host="pack"></i></div>
    <div class="r r3"><i data-host="pistol"></i><i data-host="melee"></i><i data-host="g1"></i><i data-host="g2"></i></div></div>
   <div class="stt"><span id="ivAp"></span><span id="ivArm"></span><span id="ivWpn"></span></div><div class="stt"><span id="ivAmmo"></span></div></div>
  <div class="pn ivp" id="ivCont" hidden><div class="ph"><h3 id="ivContT">KONTENER</h3><button id="ivAll" class="sm">WEŹ WSZYSTKO</button></div><div class="grid" id="ivContG"></div></div>
 </div>
 <div class="ivb"><button id="ivClose"><kbd>I</kbd> ZAMKNIJ</button><span>Przeciągnij przedmiot (R obraca) · dwuklik: użyj / załóż / zdejmij / weź · poza oknem: wyrzuć</span></div>
 <div id="ivTip"></div>`;document.body.appendChild(iv);
 $('ivClose').onclick=()=>toggle(false);
 $('ivUse').onclick=()=>{if(st.sel&&st.pack.items.includes(st.sel))useItem(st.sel);};
 $('ivDrop').onclick=()=>{if(st.sel){const g=st.pack.items.includes(st.sel)?st.pack:st.cont&&st.cont.o.cont.items.includes(st.sel)?st.cont.o.cont:null;if(g)dropItem(g,st.sel);}};
 $('ivAll').onclick=()=>{if(!st.cont)return;for(const it of [...st.cont.o.cont.items]){const d=IT[it.id],t=Math.min(it.q,Math.floor((packDef().kg-loadKg()+1e-6)/d.kg));if(t<1)continue;const r=addTo(st.pack,it.id,t),m=t-r;it.q-=m;if(it.q<=0)st.cont.o.cont.items.splice(st.cont.o.cont.items.indexOf(it),1);}
  sound('loot');render();checkEmpty();if(st.cont&&st.cont.o.cont.items.length)G.toast('NIE WSZYSTKO SIĘ ZMIEŚCIŁO');};
 iv.addEventListener('pointerdown',e=>{if(e.target===iv||e.target.classList.contains('ivw')){if(!st.drag)toggle(false);}});}
// ---------- API ----------
const API={get open(){return st.open;},toggle,weapons,ammoCount,ammoUse,armor,openContainer,count,
 get armed(){return !(G&&G.hero.unarmed);},
 save(){try{sessionStorage.ash_inv=JSON.stringify({pack:st.pack,eq:st.eq});}catch(_){}},
 init(g){G=g;build();
  let s=null;try{s=JSON.parse(sessionStorage.ash_inv||'null');sessionStorage.removeItem('ash_inv');}catch(_){}
  if(s&&s.pack&&s.eq){st.pack=s.pack;st.eq=s.eq;}else{
   st.eq={gunA:{id:'rifle',q:1},gunB:{id:'shotgun',q:1},pistol:{id:'pistol',q:1},melee:{id:'knife',q:1},armor:null,pack:{id:'pack_small',q:1},g1:{id:'bino',q:1},g2:null};
   st.pack=mkGrid(8,4);const R0=G.hero.res;addTo(st.pack,'ammo_762',R0.rifle);addTo(st.pack,'ammo_9mm',R0.pistol);addTo(st.pack,'ammo_shell',R0.shotgun);addTo(st.pack,'bandage',1);addTo(st.pack,'canned',1);}
  syncWeapon();
  // hero.med = liczba bandaży w plecaku (umiejętność APTECZKA zużywa je z ekwipunku)
  Object.defineProperty(G.hero,'med',{get(){return count('bandage');},set(v){const n=count('bandage');if(v>n)addBag('bandage',v-n);else take('bandage',n-v);if(st.open)render();},configurable:true});
  // zapas amunicji (hero.res) = naboje w plecaku; magazynek (hero.ammo) zostaje w broni
  for(const w of ['rifle','pistol','shotgun'])Object.defineProperty(G.hero.res,w,{get(){return count(ammoFor(w));},set(v){const id=ammoFor(w),n=count(id);if(v>n)addBag(id,v-n);else take(id,n-v);if(st.open)render();},configurable:true,enumerable:true});
  $('bInv')&&($('bInv').onclick=()=>toggle());
  addEventListener('keydown',e=>{if(e.key.toLowerCase()==='i'&&!st.open&&!e.repeat&&!e.ctrlKey&&!e.metaKey){toggle(true);e.preventDefault();}});
  const mini=$('inv');if(mini){mini.style.cursor='pointer';mini.title='Otwórz ekwipunek (I)';mini.addEventListener('click',()=>toggle(true));}
  addEventListener('resize',()=>render());}};
window.INV=API;
})();
