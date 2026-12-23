// Project: Ashline – audio engine (WebAudio + <audio> for music). Starts after the first user gesture.
// Public API: AUD.unlock(), AUD.sfx(name,{vol,rate}), AUD.step(crouch), AUD.shot(kind), AUD.reload(kind), AUD.hit(kind), AUD.voice(kind),
// AUD.update(dt,x,y,objs), AUD.setVol(ch,v), AUD.setMute(b), AUD.music(name), AUD.state
const AUD=(()=>{
 const V=()=>typeof VERSION!=='undefined'?VERSION:'0';
 const B='assets/audio/';
 // sound groups: name -> files (random variant each play), base volume
 const G={
  step:[['step1','step2','step3','step4'],.5],
  shot_rifle:[['rifle1','rifle2'],.9],shot_pistol:[['pistol1','pistol2'],.85],shot_shotgun:[['shotgun1'],1],
  reload_rifle:[['reload_rifle'],.7],reload_pistol:[['reload_pistol'],.7],
  hit_flesh:[['hitflesh1','hitflesh2'],.8],hit_metal:[['hitmetal1','hitmetal2'],.8],
  pain:[['pain1','pain2','pain3'],.8],death:[['death1','death2'],.9],yell:[['yell1','yell2','yell3'],.8],radiovo:[['radiovo1','radiovo2'],.7],
  click:[['click1','click2'],.5],turn:[['turn'],.75],loot:[['loot'],.8],crouch:[['crouch'],.45]
 };
 // looping ambience: file, which objects emit it (or null = global), audible radius in world units, max volume
 const A={wind:{f:'wind',on:null,r:0,v:.5},fire:{f:'fire',on:'campfire',r:9,v:.9},generator:{f:'generator',on:'generator',r:11,v:.8},radio:{f:'radio',on:'radio',r:7,v:.55}};
 const TRACKS=['ambient_wasteland','ambient_tense','ambient_camp'];
 const st={master:.8,music:.5,sfx:.8,amb:.6,mute:false};
 try{Object.assign(st,JSON.parse(localStorage.getItem('ash_audio')||'{}'));}catch(e){}
 let ctx=null,gM,gMus,gSfx,gAmb,ready=false;
 const buf={},loading={};
 const amb={};let ambDecoded=false;
 let mus=null,musIdx=0,musOrder=[],musStart=0;
 let wxWind=1,wxSnd=null,wxL=null,noiseBuf=null; // pogoda: mnożnik pętli wiatru + syntetyczny szum deszczu/piasku

 const save=()=>{try{localStorage.setItem('ash_audio',JSON.stringify(st));}catch(e){}};
 function apply(){if(!ctx)return;const t=ctx.currentTime;gM.gain.setTargetAtTime(st.mute?0:st.master,t,.05);gMus.gain.setTargetAtTime(st.music,t,.05);gSfx.gain.setTargetAtTime(st.sfx,t,.05);gAmb.gain.setTargetAtTime(st.amb,t,.05);}
 function load(n){if(buf[n]||loading[n])return loading[n];
  return loading[n]=fetch(B+'sfx/'+n+'.mp3?v='+V()).then(r=>r.arrayBuffer()).then(a=>new Promise((ok,no)=>ctx.decodeAudioData(a,ok,no))).then(b=>{buf[n]=b;return b;}).catch(e=>{console.warn('audio fail',n,e);});}
 function unlock(){
  if(ctx){if(ctx.state==='suspended')ctx.resume();return;}
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
  ctx=new AC();gM=ctx.createGain();gMus=ctx.createGain();gSfx=ctx.createGain();gAmb=ctx.createGain();
  gMus.connect(gM);gSfx.connect(gM);gAmb.connect(gM);gM.connect(ctx.destination);apply();
  const all=new Set();for(const k in G)G[k][0].forEach(n=>all.add(n));for(const k in A)all.add(A[k].f);
  // ambience first, then the rest
  Promise.all(Object.values(A).map(a=>load(a.f))).then(()=>{startAmb();});
  all.forEach(n=>load(n));
  startMusic();ready=true;wxInit();
 }
 function startAmb(){
  for(const k in A){const b=buf[A[k].f];if(!b||amb[k])continue;const s=ctx.createBufferSource();s.buffer=b;s.loop=true;const g=ctx.createGain();g.gain.value=0;s.connect(g);g.connect(gAmb);s.start(0,Math.random()*b.duration);amb[k]={g,t:0};}
  ambDecoded=true;
 }
 // synthesized 'hex bolt' (no sample needed): rising sine sweep + detuned saw shimmer + noise crackle
 function hexSnd(o){const t=ctx.currentTime,g=ctx.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.5*(o.vol==null?1:o.vol),t+.02);g.gain.exponentialRampToValueAtTime(.001,t+.55);g.connect(gSfx);
  const o1=ctx.createOscillator();o1.type='sine';o1.frequency.setValueAtTime(180,t);o1.frequency.exponentialRampToValueAtTime(1400,t+.18);o1.frequency.exponentialRampToValueAtTime(260,t+.5);o1.connect(g);o1.start(t);o1.stop(t+.6);
  const o2=ctx.createOscillator();o2.type='sawtooth';o2.frequency.setValueAtTime(190,t);o2.frequency.exponentialRampToValueAtTime(1480,t+.18);o2.frequency.exponentialRampToValueAtTime(270,t+.5);o2.detune.value=18;const g2=ctx.createGain();g2.gain.value=.25;o2.connect(g2);g2.connect(g);o2.start(t);o2.stop(t+.6);
  const nb=ctx.createBuffer(1,ctx.sampleRate*.4,ctx.sampleRate),d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,2);
  const ns=ctx.createBufferSource();ns.buffer=nb;const bp=ctx.createBiquadFilter();bp.type='bandpass';bp.frequency.value=3200;bp.Q.value=1.2;const g3=ctx.createGain();g3.gain.value=.35;ns.connect(bp);bp.connect(g3);g3.connect(g);ns.start(t);}
 function sfx(name,o={}){
  if(!ctx||st.mute)return;if(name==='shot_hex')return hexSnd(o);const grp=G[name];if(!grp)return;const files=grp[0];
  const n=files[(Math.random()*files.length)|0];const b=buf[n];if(!b){load(n);return;}
  const s=ctx.createBufferSource();s.buffer=b;s.playbackRate.value=(o.rate||1)*(.95+Math.random()*.1);
  const g=ctx.createGain();g.gain.value=grp[1]*(o.vol==null?1:o.vol);let out=g;
  if(o.pan&&ctx.createStereoPanner){const p=ctx.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,o.pan));g.connect(p);out=p;}
  s.connect(g);out.connect(gSfx);s.start();
 }
 // ---- music: <audio> elements through the music gain, crossfade between tracks ----
 function mkTrack(n){const a=new Audio();a.preload='auto';a.src=B+'music/'+n+'.mp3?v='+V();a.crossOrigin='anonymous';const src=ctx.createMediaElementSource(a);const g=ctx.createGain();g.gain.value=0;src.connect(g);g.connect(gMus);return {a,g,n};}
 function playTrack(n){
  const t=mkTrack(n);const old=mus;mus=t;const now=ctx.currentTime;
  t.g.gain.setValueAtTime(0,now);t.g.gain.linearRampToValueAtTime(1,now+4);
  t.a.play().catch(()=>{});
  if(old){old.g.gain.cancelScheduledValues(now);old.g.gain.setValueAtTime(old.g.gain.value,now);old.g.gain.linearRampToValueAtTime(0,now+4);setTimeout(()=>{old.a.pause();old.a.src='';},4200);}
  t.a.addEventListener('timeupdate',()=>{if(mus===t&&t.a.duration&&t.a.currentTime>t.a.duration-5&&!t.nx){t.nx=1;nextTrack();}});
  t.a.addEventListener('ended',()=>{if(mus===t&&!t.nx){t.nx=1;nextTrack();}});
 }
 function nextTrack(){musIdx=(musIdx+1)%musOrder.length;playTrack(musOrder[musIdx]);}
 function startMusic(){musOrder=TRACKS.slice();musIdx=0;playTrack(musOrder[0]);}
 function music(name){if(!ctx||!TRACKS.includes(name)||(mus&&mus.n===name))return;musOrder=[name,...TRACKS.filter(t=>t!==name)];musIdx=0;playTrack(name);}
 // ---- per-frame: distance-based ambience ----
 let ft=0;
 function update(dt,hx,hy,objs){
  if(!ctx||!ambDecoded)return;ft+=dt;if(ft<.12)return;ft=0;
  const t=ctx.currentTime;
  for(const k in A){const a=amb[k];if(!a)continue;let v=0;
   if(!A[k].on)v=A[k].v*(k==='wind'?wxWind:1);
   else if(objs){let best=1e9;for(const o of objs){if(o.name!==A[k].on||o.gone)continue;const d=Math.hypot((o.cx??o.x)-hx,(o.cy??o.y)-hy);if(d<best)best=d;}
    if(best<A[k].r){const q=1-best/A[k].r;v=A[k].v*q*q;}}
   a.g.gain.setTargetAtTime(v,t,.25);}
 }

 // ---- pogoda: deszcz i piasek to zapętlony szum filtrowany (bez plików), wiatr = pętla wind.mp3 z mnożnikiem; grzmot = syntezowany ----
 function noise(){if(noiseBuf)return noiseBuf;const n=ctx.sampleRate*3,b=ctx.createBuffer(1,n,ctx.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;return noiseBuf=b;}
 function wxLayer(type,f,q,hp){const s=ctx.createBufferSource();s.buffer=noise();s.loop=true;const bp=ctx.createBiquadFilter();bp.type=type;bp.frequency.value=f;bp.Q.value=q;
  const g=ctx.createGain();g.gain.value=0;s.connect(bp);let last=bp;if(hp){const h=ctx.createBiquadFilter();h.type='highpass';h.frequency.value=hp;bp.connect(h);last=h;}last.connect(g);g.connect(gAmb);s.start(0,Math.random()*2);return g;}
 function wxInit(){if(wxL)return;wxL={rain:wxLayer('bandpass',5200,.35,1800),sand:wxLayer('bandpass',1300,.45,300)};
  wxApply();}
 function wxApply(){if(!ctx||!wxL||!wxSnd)return;const t=ctx.currentTime;wxL.rain.gain.setTargetAtTime(wxSnd.rain,t,.8);wxL.sand.gain.setTargetAtTime(wxSnd.sand,t,.8);wxWind=wxSnd.wind;}
 function weather(snd){wxSnd=snd;wxWind=snd.wind;wxApply();}
 function thunder(delay,vol,crack){if(!ctx||st.mute)return;vol=vol==null?1:vol;const t=ctx.currentTime+(delay||0);
  const s=ctx.createBufferSource();s.buffer=noise();s.loop=true;const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.setValueAtTime(900,t);lp.frequency.exponentialRampToValueAtTime(90,t+2.6);
  const g=ctx.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.04);g.gain.exponentialRampToValueAtTime(Math.max(.002,.45*vol),t+.5);g.gain.exponentialRampToValueAtTime(.001,t+3);
  s.connect(lp);lp.connect(g);g.connect(gSfx);s.start(t,Math.random()*2);s.stop(t+3.2);
  if(crack){ // blisko: ostry trzask tuż przed grzmotem
   const c=ctx.createBufferSource();c.buffer=noise();const hp=ctx.createBiquadFilter();hp.type='highpass';hp.frequency.value=1400;const cg=ctx.createGain();
   cg.gain.setValueAtTime(0,t);cg.gain.linearRampToValueAtTime(.9*Math.min(1.3,vol),t+.005);cg.gain.exponentialRampToValueAtTime(.001,t+.35);c.connect(hp);hp.connect(cg);cg.connect(gSfx);c.start(t,Math.random()*2);c.stop(t+.4);}}
 let stepD=0;
 function stepDist(d,crouch){stepD+=d;const L=crouch?1.5:1.15;if(stepD>=L){stepD-=L;sfx('step',{vol:crouch?.5:1,rate:crouch?.9:1});}}
 document.addEventListener('visibilitychange',()=>{if(!ctx)return;if(document.hidden)ctx.suspend();else ctx.resume();});
 return {
  unlock,sfx,update,music,stepDist,weather,thunder,
  shot:k=>sfx('shot_'+k),reload:k=>sfx('reload_'+k),hit:k=>sfx('hit_'+k),voice:k=>sfx(k),
  setVol(ch,v){st[ch]=v;save();apply();},setMute(b){st.mute=b;save();apply();},
  get state(){return st;},get ready(){return ready;},get loaded(){return Object.keys(buf).length;},get ctxState(){return ctx&&ctx.state;},get musicName(){return mus&&mus.n;}
 };
})();
