// Project: Ashline – WebGL2 renderer
// One scene pass (ground chunks, overlays, lit sprites, light glows, ash) into an off-screen buffer,
// then post-processing: bloom, drifting dust/fog lit by the local lights, warm sun grade, vignette, grain.
// Sprites and ground are lit per pixel: ambient + warm sun (ground: blocked by the baked sun shadows)
// + up to 16 point lights (campfire, lamps, floodlights, trailer window). Sprite normals are derived
// on the fly from the texture's luminance (a cheap "normal map" from the painted art).
'use strict';
window.AshGL=function(cv){
const gl=cv.getContext('webgl2',{antialias:false,alpha:false,depth:false,stencil:false,premultipliedAlpha:true,preserveDrawingBuffer:false,powerPreference:'high-performance'});
if(!gl)return null;
const HDR=!!gl.getExtension('EXT_color_buffer_float');
gl.getExtension('OES_texture_float_linear');
const MAXL=16;

// ---------- shaders ----------
const HEAD='#version 300 es\nprecision highp float;\n';
const VS_WORLD=HEAD+`
in vec2 aPos;in vec2 aUV;in vec2 aFoot;in vec4 aP;in vec4 aCol;
uniform vec2 uCam;uniform float uZ;uniform vec2 uView;
out vec2 vUV;out vec2 vPos;out vec2 vFoot;out vec4 vP;out vec4 vCol;
void main(){vec2 s=(aPos-uCam)*uZ+uView*.5;gl_Position=vec4(s.x/uView.x*2.-1.,1.-s.y/uView.y*2.,0.,1.);
 vUV=aUV;vPos=aPos;vFoot=aFoot;vP=aP;vCol=aCol;}`;
// lights live in a "flat" space: (screen x, 2·screen y on the ground, height in px); y grows towards the camera
const LIGHT=`
uniform int uLN;uniform vec4 uLP[${MAXL}];uniform vec4 uLC[${MAXL}];
uniform vec3 uAmb;uniform vec3 uSunC;uniform vec3 uSunD;
float wrapd(vec3 N,vec3 L,float w){return clamp((dot(N,L)+w)/(1.+w),0.,1.);}
vec3 points(vec3 P,vec3 N,float w){vec3 s=vec3(0.);
 for(int i=0;i<${MAXL};i++){if(i>=uLN)break;vec3 d=uLP[i].xyz-P;float r=length(d);
  float a=clamp(1.-r/uLP[i].w,0.,1.);if(a<=0.)continue;a*=a;s+=uLC[i].rgb*a*wrapd(N,d/max(r,1.),w);}
 return s;}`;
const FS_SPRITE=HEAD+LIGHT+`
in vec2 vUV;in vec2 vPos;in vec2 vFoot;in vec4 vP;in vec4 vCol;
uniform sampler2D uTex;uniform vec2 uTexel;uniform float uCut;
out vec4 o;
float lum(vec2 uv){vec4 c=texture(uTex,uv);return dot(c.rgb,vec3(.3,.55,.15))+c.a*.25;}
void main(){
 vec4 c=texture(uTex,vUV);
 if(c.a<uCut)discard;
 int mode=int(vP.z+.5);
 if(mode==2){float a=c.a*vCol.a;o=vec4(vCol.rgb*a,a);return;}           // flat silhouette (shadows)
 c*=vCol;
 if(vP.y>.5){
  float h=max(vFoot.y-vPos.y,0.);
  vec3 P=vec3(vPos.x,vFoot.y*2.,h);
  // pseudo normal from the painted shading: brighter = raised
  vec2 t=uTexel*1.5;float gx=lum(vUV+vec2(t.x,0.))-lum(vUV-vec2(t.x,0.)),gy=lum(vUV+vec2(0.,t.y))-lum(vUV-vec2(0.,t.y));
  vec3 N0=vec3(0.,.8,.6),X=vec3(1.,0.,0.),Td=vec3(0.,.6,-.8);
  vec3 N=normalize(N0-vP.w*(gx*X+gy*Td)*2.2);
  float ao=mix(.78,1.,clamp(h/26.,0.,1.));
  vec3 L=uAmb*ao+uSunC*mix(.5,1.08,wrapd(N,uSunD,.6))+points(P,N,.35);
  // characters (bump<.9): minimum fill light + a thin sun rim so they separate from the terrain
  float ch=step(vP.w,.9);
  L=mix(L,max(L,vec3(.46)+uAmb*.35),ch);
  c.rgb*=L;
  float rim=c.a*(1.-texture(uTex,vUV+vec2(uSunD.x,uSunD.y)*uTexel*3.).a);
  c.rgb+=ch*rim*uSunC*.9*c.a;
 }
 if(mode==1){c.rgb=mix(c.rgb,vec3(.94,.63,.31)*c.a,.42);}               // x-ray ghost
 o=c*vP.x;}`;
const FS_GROUND=HEAD+LIGHT+`
in vec2 vUV;in vec2 vPos;in vec2 vFoot;in vec4 vP;in vec4 vCol;
uniform sampler2D uTex;uniform sampler2D uSh;uniform float uShK;uniform int uHasSh;
out vec4 o;
void main(){vec4 c=texture(uTex,vUV);float sh=uHasSh==1?texture(uSh,vUV).a:0.;
 vec3 P=vec3(vPos.x,vPos.y*2.,0.),N=vec3(0.,0.,1.);
 vec3 L=uAmb+uSunC*wrapd(N,uSunD,.6)*1.35*(1.-sh*uShK)+points(P,N,.15);
 o=vec4(c.rgb*L,1.);}`;
const VS_VEC=HEAD+`
in vec2 aPos;in vec4 aCol;in vec4 aD;in vec2 aDash;
uniform vec2 uCam;uniform float uZ;uniform vec2 uView;
out vec4 vCol;out vec4 vD;out vec2 vDash;
void main(){vec2 s=(aPos-uCam)*uZ+uView*.5;gl_Position=vec4(s.x/uView.x*2.-1.,1.-s.y/uView.y*2.,0.,1.);vCol=aCol;vD=aD;vDash=aDash;}`;
const FS_VEC=HEAD+`
in vec4 vCol;in vec4 vD;in vec2 vDash;uniform float uDpr;out vec4 o;
void main(){float a=clamp(vD.z-abs(vD.y)+.5,0.,1.);
 if(vDash.x>0.&&mod(vD.x,vDash.x+vDash.y)>vDash.x)discard;
 vec4 c=vCol;
 if(vD.w>.5){float s=mod((gl_FragCoord.x+gl_FragCoord.y)/uDpr,16.);c=vec4(s<8.?vec3(.94,.75,.23):vec3(.086,.075,.06),vCol.a);}
 o=vec4(c.rgb*c.a*a,c.a*a);}`;
const VS_FULL=HEAD+`in vec2 aPos;out vec2 vUV;void main(){vUV=aPos*.5+.5;gl_Position=vec4(aPos,0.,1.);}`;
const FS_BRIGHT=HEAD+`in vec2 vUV;uniform sampler2D uTex;uniform vec2 uTexel;uniform float uThr;out vec4 o;
void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 d=vec2(i==1||i==3?1.:-1.,i>1?1.:-1.)*uTexel;c+=texture(uTex,vUV+d).rgb;}c*=.25;
 float l=max(c.r,max(c.g,c.b));float k=max(l-uThr,0.);k=k*k/(k+.25);o=vec4(c*(k/max(l,1e-4)),1.);}`;
const FS_BLUR=HEAD+`in vec2 vUV;uniform sampler2D uTex;uniform vec2 uDir;out vec4 o;
void main(){vec3 c=texture(uTex,vUV).rgb*.2270;
 c+=(texture(uTex,vUV+uDir*1.3846).rgb+texture(uTex,vUV-uDir*1.3846).rgb)*.3162;
 c+=(texture(uTex,vUV+uDir*3.2308).rgb+texture(uTex,vUV-uDir*3.2308).rgb)*.0703;o=vec4(c,1.);}`;
const FS_POST=HEAD+`in vec2 vUV;
uniform sampler2D uScene;uniform sampler2D uBloom;uniform vec2 uView;uniform vec2 uCam;uniform float uZ;uniform float uT;
uniform float uBloomK;uniform float uFog;uniform vec3 uFogC;uniform float uFx;uniform vec3 uGradA;uniform vec3 uGradB;uniform float uGradK;uniform float uVig;uniform float uHaze;uniform vec3 uHazeC;uniform float uFlash;
uniform int uLN;uniform vec4 uLP[${MAXL}];uniform vec4 uLC[${MAXL}];
out vec4 o;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.55+vn(p*2.07+3.1)*.28+vn(p*4.13+7.7)*.17;}
void main(){
 vec3 c=texture(uScene,vUV).rgb;
 // weather: uniform haze (thicker towards the top = far away) + lightning flash
 c=mix(c,uHazeC,clamp(uHaze*(.6+.4*vUV.y),0.,.92));c=mix(c,vec3(.82,.88,1.),uFlash*(.1+.34*vUV.y));
 vec2 css=vec2(vUV.x,1.-vUV.y)*uView;
 if(uFx>.5){
  c+=texture(uBloom,vUV).rgb*uBloomK;
  // drifting dust / low fog, anchored to the world so it pans with the map
  vec2 w=(css-uView*.5)/uZ+uCam;vec2 f=vec2(w.x,w.y*2.);
  float n=fbm(f*.0021+vec2(uT*.018,uT*.007))*.75+fbm(f*.0063-vec2(uT*.03,-uT*.012))*.25;
  float dens=uFog*smoothstep(.25,.85,n)*(.55+.45*(1.-vUV.y));
  vec3 sc=vec3(0.);
  for(int i=0;i<${MAXL};i++){if(i>=uLN)break;float d=length(uLP[i].xy-f);sc+=uLC[i].rgb*exp(-d/(uLP[i].w*.55))*.9;}
  c=mix(c,uFogC+sc*.6,dens)+sc*(.05+dens*.35);
 }
 // tone: neutral below .8, soft shoulder above (keeps the painted art as it is)
 vec3 e=max(c-.8,0.);c=min(c,.8)+.2*(1.-exp(-e/.2));
 // warm sun from the top-right, cooler shade bottom-left
 float g=clamp(dot(vec2(1.-vUV.x,1.-vUV.y)*uView,normalize(uView))/length(uView),0.,1.);
 vec3 grad=g<.45?mix(uGradA,vec3(.78,.59,.39),g/.45):mix(vec3(.78,.59,.39),uGradB,(g-.45)/.55);
 float ga=g<.45?mix(.2,.05,g/.45):mix(.05,.2,(g-.45)/.55);c=mix(c,grad,ga*uGradK);
 // vignette
 float m=min(uView.x,uView.y),M=max(uView.x,uView.y);float r=length(css-uView*.5);
 c=mix(c,vec3(.03,.024,.02),smoothstep(m*.35,M*.75,r)*uVig);
 if(uFx>.5)c+=(hash(css+fract(uT)*91.)-.5)*.022;
 o=vec4(c,1.);}`;

function sh(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s)+'\n'+src);return s;}
function prog(vs,fs,attrs){const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,vs));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs));
 attrs.forEach((a,i)=>gl.bindAttribLocation(p,i,a[0]));gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
 const u={};const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);
 for(let i=0;i<n;i++){const info=gl.getActiveUniform(p,i);const nm=info.name.replace(/\[0\]$/,'');u[nm]=gl.getUniformLocation(p,info.name);}
 const stride=attrs.reduce((s,a)=>s+a[1],0);
 const vao=gl.createVertexArray(),vbo=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
 let off=0;attrs.forEach((a,i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,a[1],gl.FLOAT,false,stride*4,off*4);off+=a[1];});
 gl.bindVertexArray(null);
 return{p,u,stride,vao,vbo};}
const WA=[['aPos',2],['aUV',2],['aFoot',2],['aP',4],['aCol',4]];
const PS=prog(VS_WORLD,FS_SPRITE,WA), PG=prog(VS_WORLD,FS_GROUND,WA);
const PV=prog(VS_VEC,FS_VEC,[['aPos',2],['aCol',4],['aD',4],['aDash',2]]);
const FA=[['aPos',2]];
const PB=prog(VS_FULL,FS_BRIGHT,FA), PBL=prog(VS_FULL,FS_BLUR,FA), PP=prog(VS_FULL,FS_POST,FA);
// full-screen triangle
for(const q of[PB,PBL,PP]){gl.bindBuffer(gl.ARRAY_BUFFER,q.vbo);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);}

// ---------- textures ----------
const TEX=new Map();
function texOf(src,opt){let t=TEX.get(src);if(t)return t;
 const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);
 gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
 const mip=!(opt&&opt.nomip);
 if(mip)gl.generateMipmap(gl.TEXTURE_2D);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 t={tex,w:src.naturalWidth||src.width,h:src.naturalHeight||src.height};TEX.set(src,t);return t;}
function free(src){const t=TEX.get(src);if(t){gl.deleteTexture(t.tex);TEX.delete(src);}}
// generated helper textures
function canvasTex(sz,fn){const c=document.createElement('canvas');c.width=c.height=sz;fn(c.getContext('2d'),sz);return c;}
const GLOW=canvasTex(128,(g,s)=>{const r=g.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.18,'rgba(255,255,255,.55)');r.addColorStop(.5,'rgba(255,255,255,.12)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,s,s);});
const DOT=canvasTex(16,(g,s)=>{const r=g.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.6,'rgba(255,255,255,.8)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,s,s);});

// ---------- render targets ----------
let RW=0,RH=0,scene=null,bA=null,bB=null,BW=0,BH=0;
function target(w,h,stencil){const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
 if(HDR)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,w,h,0,gl.RGBA,gl.HALF_FLOAT,null);else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
 let rb=null;if(stencil){rb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,rb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH24_STENCIL8,w,h);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_STENCIL_ATTACHMENT,gl.RENDERBUFFER,rb);}
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);return{tex,fb,rb,w,h};}
function dropT(t){if(!t)return;gl.deleteTexture(t.tex);gl.deleteFramebuffer(t.fb);if(t.rb)gl.deleteRenderbuffer(t.rb);}
function size(w,h){if(w===RW&&h===RH)return;RW=w;RH=h;dropT(scene);dropT(bA);dropT(bB);
 scene=target(w,h,true);BW=Math.max(1,w>>2);BH=Math.max(1,h>>2);bA=target(BW,BH);bB=target(BW,BH);}

// ---------- batching ----------
let buf=new Float32Array(14*4096),n=0,cur=null,curTex=null,curSh=null,curKind=0; // kind: 1 sprite,2 ground,3 vector
let V={cam:[0,0],z:1,view:[1,1],dpr:1,T:0}, env=null, lightsU={n:0,p:new Float32Array(MAXL*4),c:new Float32Array(MAXL*4)};
let blendAdd=false, stencilMode=0, cut=0.02, drawCalls=0;
function grow(k){if(n+k>buf.length){const b=new Float32Array(Math.max(buf.length*2,n+k));b.set(buf.subarray(0,n));buf=b;}}
function common(P){gl.uniform2f(P.u.uCam,V.cam[0],V.cam[1]);gl.uniform1f(P.u.uZ,V.z);gl.uniform2f(P.u.uView,V.view[0],V.view[1]);}
function lightUniforms(P){gl.uniform1i(P.u.uLN,lightsU.n);gl.uniform4fv(P.u.uLP,lightsU.p);gl.uniform4fv(P.u.uLC,lightsU.c);
 if(P.u.uAmb){gl.uniform3fv(P.u.uAmb,env.amb);gl.uniform3fv(P.u.uSunC,env.sun);gl.uniform3fv(P.u.uSunD,env.sunD);}}
function use(P){if(cur===P)return;cur=P;gl.useProgram(P.p);gl.bindVertexArray(P.vao);common(P);
 if(P===PS||P===PG)lightUniforms(P);if(P===PV)gl.uniform1f(P.u.uDpr,V.dpr);}
function flush(){if(!n||!cur){n=0;return;}
 if(curKind!==3){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,curTex.tex);gl.uniform1i(cur.u.uTex,0);}
 if(curKind===1){gl.uniform2f(cur.u.uTexel,1/curTex.w,1/curTex.h);gl.uniform1f(cur.u.uCut,cut);}
 if(curKind===2){gl.uniform1i(cur.u.uHasSh,curSh?1:0);gl.uniform1f(cur.u.uShK,env.shK);if(curSh){gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,curSh.tex);gl.uniform1i(cur.u.uSh,1);}}
 gl.bindBuffer(gl.ARRAY_BUFFER,cur.vbo);gl.bufferData(gl.ARRAY_BUFFER,buf.subarray(0,n),gl.STREAM_DRAW);
 gl.drawArrays(gl.TRIANGLES,0,n/cur.stride);drawCalls++;n=0;}
function want(kind,P,tex,shT){if(kind!==curKind||P!==cur||tex!==curTex||shT!==curSh){flush();use(P);curKind=kind;curTex=tex;curSh=shT;}}
function blend(add){if(add===blendAdd)return;flush();blendAdd=add;gl.blendFunc(gl.ONE,add?gl.ONE:gl.ONE_MINUS_SRC_ALPHA);}
// stencil: 0 off, 1 write (marks opaque pixels of what is drawn), 2 draw only on marked pixels
function stencil(m,c){if(m===stencilMode&&(c===undefined||c===cut))return;flush();stencilMode=m;
 if(m===0){gl.disable(gl.STENCIL_TEST);cut=.02;}
 else if(m===1){gl.enable(gl.STENCIL_TEST);gl.stencilFunc(gl.ALWAYS,1,255);gl.stencilOp(gl.KEEP,gl.KEEP,gl.REPLACE);cut=c===undefined?.3:c;}
 else{gl.enable(gl.STENCIL_TEST);gl.stencilFunc(gl.EQUAL,1,255);gl.stencilOp(gl.KEEP,gl.KEEP,gl.KEEP);cut=.02;}}
// textured quad: corners p = [x0,y0, x1,y1, x2,y2, x3,y3] (TL,TR,BR,BL, world px), uv rect in source px
function quad(src,sx,sy,sw,sh,p,o){const t=texOf(src,o&&o.tex);want(1,PS,t,null);grow(6*14);
 const u0=sx/t.w,v0=sy/t.h,u1=(sx+sw)/t.w,v1=(sy+sh)/t.h;
 const fx=o&&o.foot?o.foot[0]:0,fy=o&&o.foot?o.foot[1]:0,a=o&&o.a!==undefined?o.a:1,lit=o&&o.lit?1:0,mode=o&&o.mode||0,bump=o&&o.bump!==undefined?o.bump:1;
 const tc=o&&o.tint||null,r=tc?tc[0]:1,g=tc?tc[1]:1,b=tc?tc[2]:1,ta=tc?tc[3]:1;
 const U=[u0,u1,u1,u0],W=[v0,v0,v1,v1];
 for(const k of[0,1,2,0,2,3]){buf[n++]=p[k*2];buf[n++]=p[k*2+1];buf[n++]=U[k];buf[n++]=W[k];buf[n++]=fx;buf[n++]=fy;
  buf[n++]=a;buf[n++]=lit;buf[n++]=mode;buf[n++]=bump;buf[n++]=r;buf[n++]=g;buf[n++]=b;buf[n++]=ta;}}
function rect(src,sx,sy,sw,sh,x,y,w,h,o){quad(src,sx,sy,sw,sh,[x,y,x+w,y,x+w,y+h,x,y+h],o);}
function ground(src,shSrc,x,y,w,h){const t=texOf(src),s=shSrc?texOf(shSrc,{nomip:1}):null;want(2,PG,t,s);grow(6*14);
 const p=[x,y,x+w,y,x+w,y+h,x,y+h],U=[0,1,1,0],W=[0,0,1,1];
 for(const k of[0,1,2,0,2,3]){buf[n++]=p[k*2];buf[n++]=p[k*2+1];buf[n++]=U[k];buf[n++]=W[k];for(let j=0;j<10;j++)buf[n++]=0;}}
// ---------- vector overlays (anti-aliased lines with dashes, fills) ----------
function vtx(x,y,c,along,across,half,pat,dash){buf[n++]=x;buf[n++]=y;buf[n++]=c[0];buf[n++]=c[1];buf[n++]=c[2];buf[n++]=c[3];
 buf[n++]=along;buf[n++]=across;buf[n++]=half;buf[n++]=pat;buf[n++]=dash?dash[0]:0;buf[n++]=dash?dash[1]:0;}
// pts: flat array [x,y,...] in world px; width & dash in CSS px; o={closed,dash,offset,pattern}
function line(pts,width,col,o){const m=pts.length/2;if(m<2)return;want(3,PV,null,null);
 const closed=o&&o.closed,dash=o&&o.dash,pat=o&&o.pattern?1:0;
 const z=V.z,hw=width/2/z+1/(z*V.dpr),hd=width/2*V.dpr+1,cap=!closed&&!(o&&o.nocap);
 const N=[],L=[0];let acc=(o&&o.offset)||0;
 const segs=closed?m:m-1;
 for(let i=0;i<segs;i++){const a=i*2,b=((i+1)%m)*2;const dx=pts[b]-pts[a],dy=pts[b+1]-pts[a+1],l=Math.hypot(dx,dy)||1e-6;N.push([-dy/l,dx/l,dx/l,dy/l,l]);}
 grow(segs*6*12);
 let px=0,py=0,pa=0;
 const off=(i)=>{ // offset vector at point i
  const s0=closed?N[(i-1+segs)%segs]:N[i-1],s1=closed?N[i%segs]:N[i];
  if(!s0)return[s1[0]*hw,s1[1]*hw];if(!s1)return[s0[0]*hw,s0[1]*hw];
  let mx=s0[0]+s1[0],my=s0[1]+s1[1];const ml=Math.hypot(mx,my);if(ml<1e-4)return[s1[0]*hw,s1[1]*hw];mx/=ml;my/=ml;
  const d=Math.max(.5,mx*s1[0]+my*s1[1]);return[mx*hw/d,my*hw/d];};
 for(let i=0;i<segs;i++){const a=i*2,b=((i+1)%m)*2,S=N[i];
  let ax=pts[a],ay=pts[a+1],bx=pts[b],by=pts[b+1];let la=acc,lb=acc+S[4]*z;
  if(cap&&i===0){ax-=S[2]*hw;ay-=S[3]*hw;la-=hw*z;}
  if(cap&&i===segs-1){bx+=S[2]*hw;by+=S[3]*hw;lb+=hw*z;}
  const oa=off(i),ob=off(closed?(i+1)%m:i+1);
  vtx(ax+oa[0],ay+oa[1],col,la,hd,hd-1,pat,dash);vtx(bx+ob[0],by+ob[1],col,lb,hd,hd-1,pat,dash);vtx(bx-ob[0],by-ob[1],col,lb,-hd,hd-1,pat,dash);
  vtx(ax+oa[0],ay+oa[1],col,la,hd,hd-1,pat,dash);vtx(bx-ob[0],by-ob[1],col,lb,-hd,hd-1,pat,dash);vtx(ax-oa[0],ay-oa[1],col,la,-hd,hd-1,pat,dash);
  acc+=S[4]*z;}}
function fill(pts,col){const m=pts.length/2;if(m<3)return;want(3,PV,null,null);grow((m-2)*3*12);
 for(let i=1;i<m-1;i++)for(const k of[0,i,i+1])vtx(pts[k*2],pts[k*2+1],col,0,0,1e4,0,null);}

// ---------- frame ----------
function begin(v,e,lights){V=v;env=e;cur=null;curKind=0;n=0;drawCalls=0;
 const w=cv.width,h=cv.height;size(w,h);
 lightsU.n=Math.min(MAXL,lights.length);lightsU.p.fill(0);lightsU.c.fill(0);
 lights.slice(0,MAXL).forEach((l,i)=>{lightsU.p.set([l.x,l.y*2,l.h,l.r],i*4);lightsU.c.set([l.c[0]*l.i,l.c[1]*l.i,l.c[2]*l.i,0],i*4);});
 gl.bindFramebuffer(gl.FRAMEBUFFER,scene.fb);gl.viewport(0,0,w,h);
 gl.clearColor(.063,.051,.043,1);gl.clearStencil(0);gl.clear(gl.COLOR_BUFFER_BIT|gl.STENCIL_BUFFER_BIT);
 gl.enable(gl.BLEND);blendAdd=false;gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);stencilMode=-1;stencil(0);}
function fullscreen(P){gl.useProgram(P.p);gl.bindVertexArray(P.vao);gl.drawArrays(gl.TRIANGLES,0,3);drawCalls++;}
function post(fx){flush();stencil(0);cur=null;curKind=0;gl.disable(gl.BLEND);
 if(fx){
  gl.bindFramebuffer(gl.FRAMEBUFFER,bA.fb);gl.viewport(0,0,BW,BH);
  gl.useProgram(PB.p);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,scene.tex);gl.uniform1i(PB.u.uTex,0);
  gl.uniform2f(PB.u.uTexel,1/RW,1/RH);gl.uniform1f(PB.u.uThr,env.bloomThr);fullscreen(PB);
  gl.useProgram(PBL.p);gl.uniform1i(PBL.u.uTex,0);
  for(let k=0;k<2;k++){
   gl.bindFramebuffer(gl.FRAMEBUFFER,bB.fb);gl.bindTexture(gl.TEXTURE_2D,bA.tex);gl.uniform2f(PBL.u.uDir,(1+k)/BW,0);fullscreen(PBL);
   gl.bindFramebuffer(gl.FRAMEBUFFER,bA.fb);gl.bindTexture(gl.TEXTURE_2D,bB.tex);gl.uniform2f(PBL.u.uDir,0,(1+k)/BH);fullscreen(PBL);}
 }
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,cv.width,cv.height);
 gl.useProgram(PP.p);const u=PP.u;
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,scene.tex);gl.uniform1i(u.uScene,0);
 gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,bA.tex);gl.uniform1i(u.uBloom,1);gl.activeTexture(gl.TEXTURE0);
 gl.uniform2f(u.uView,V.view[0],V.view[1]);gl.uniform2f(u.uCam,V.cam[0],V.cam[1]);gl.uniform1f(u.uZ,V.z);gl.uniform1f(u.uT,V.T);
 gl.uniform1f(u.uBloomK,env.bloom);gl.uniform1f(u.uFog,env.fog);gl.uniform3fv(u.uFogC,env.fogC);gl.uniform1f(u.uFx,fx?1:0);
 gl.uniform3fv(u.uGradA,env.gradA);gl.uniform3fv(u.uGradB,env.gradB);gl.uniform1f(u.uGradK,env.gradK);gl.uniform1f(u.uVig,env.vig);gl.uniform1f(u.uHaze,env.haze||0);gl.uniform3fv(u.uHazeC,env.hazeC||[.5,.5,.5]);gl.uniform1f(u.uFlash,env.flash||0);
 gl.uniform1i(u.uLN,lightsU.n);gl.uniform4fv(u.uLP,lightsU.p);gl.uniform4fv(u.uLC,lightsU.c);
 fullscreen(PP);
 gl.enable(gl.BLEND);blendAdd=false;gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);}
function end(){flush();}
return{gl,HDR,quad,rect,ground,line,fill,blend,stencil,begin,post,end,flush,free,texOf,GLOW,DOT,get drawCalls(){return drawCalls;}};
};
