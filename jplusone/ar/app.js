// 金粉聚成一只实拍的包，出现在手上。包的画面来自绕拍视频的 90 帧，大小按手推算。
import * as T from './lib/three.js';
import {tracker} from './hand.js';
const $=i=>document.getElementById(i), body=document.body, stage=$('stage'), video=$('video'), photo=$('photo'), canvas=$('gl'), cap=$('cap'), capx=cap.getContext('2d');
const wechat=/MicroMessenger/i.test(navigator.userAgent), touch=matchMedia('(pointer:coarse)').matches, calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const M=await (await fetch('spin.json')).json(), CM={w:19.7};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), mod=(a,n)=>((a%n)+n)%n, tip=t=>{ if($('tip').textContent!==(t||'')) $('tip').textContent=t||''; };
const st={mode:'show',len:18,mirror:false,facing:null,kind:'web',a:0,va:0,turn:0,hold:'grip'};

/* ---------- 转圈画面：先载一部分，再补全 ---------- */
const img=u=>new Promise((ok,no)=>{ const i=new Image(); i.decoding='async'; i.onload=()=>ok(i); i.onerror=()=>no(Error(u)); i.src=u; });
const spin=Array(M.n), rank=i=>i%8?i%4?i%2?3:2:1:0, order=[...Array(M.n).keys()].sort((a,b)=>rank(a)-rank(b));
async function pull(list){ let k=0; await Promise.all(Array.from({length:6},async()=>{ while(k<list.length){ const i=list[k++]; try{ spin[i]=await img(`spin/${String(i).padStart(3,'0')}.webp`); }catch(e){ console.warn(e); } } })); }
function near(a){ const i=Math.round(a); for(let d=0;d<M.n;d++) for(const s of[1,-1]){ const j=mod(i+d*s,M.n); if(spin[j]) return j; } return 0; }

/* ---------- 画面：正交相机，单位就是屏幕像素，y 向下 ---------- */
const gl=new T.WebGLRenderer({canvas,alpha:true,antialias:true,premultipliedAlpha:true}); gl.setClearColor(0,0);
const scene=new T.Scene(), cam=new T.OrthographicCamera(0,1,0,1,-100,100);
const tex=new T.Texture(); tex.colorSpace=T.NoColorSpace; tex.minFilter=tex.magFilter=T.LinearFilter; tex.generateMipmaps=false; tex.premultiplyAlpha=false;
const seen_=new T.Texture(), U={tex:{value:tex},G:{value:0},R:{value:0},D:{value:1},L:{value:0},t:{value:0},S:{value:.4},q:{value:1},A:{value:new T.Vector2()},B:{value:new T.Vector2()},C:{value:new T.Vector2()},hit:{value:new T.Vector4(0,0,-1,0)},amb:{value:new T.Color(1,1,1)},rot:{value:0},piv:{value:new T.Vector2()},
  cv:{value:null},cbox:{value:new T.Vector4(0,0,1,1)},pt:{value:Array.from({length:22},()=>new T.Vector2(-9999,-9999))},rad:{value:0},arm:{value:0},skin:{value:new T.Color(.45,.31,.24)},slum:{value:.5}};
seen_.colorSpace=T.NoColorSpace; seen_.minFilter=seen_.magFilter=T.LinearFilter; seen_.generateMipmaps=false; U.cv.value=seen_;
const size=`vec2(${M.w}.,${M.h}.)`, org=`vec2(${M.cx}.,${M.cy}.)`;
const common=`uniform sampler2D tex;uniform float G,R,D,L,t,S,q;uniform vec2 A,B,C,piv;uniform float rot;
vec2 turn(vec2 v){float c=cos(rot),s=sin(rot);v-=piv;return piv+vec2(v.x*c-v.y*s,v.x*s+v.y*c);}
uniform vec4 hit;uniform vec3 amb;
float hs(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
// 照片显现的先后：从包底往上，边缘带随机的颗粒；被点到的地方先散开
float gate(vec2 p){float h=clamp((640.-p.y)/520.,0.,1.);float d=distance(p,hit.xy);
  return .58*h+.42*hs(floor(p/4.))+hit.w*(1.-smoothstep(hit.z*.55,hit.z,d))*1.6;}
vec3 gold(float l){return l<.5?mix(vec3(.36,.20,.07),vec3(.86,.62,.29),l*2.):mix(vec3(.86,.62,.29),vec3(1.,.94,.74),l*2.-1.);}`;
// 手挡在包前面：关键点附近的核心区一定是手，往外一圈看颜色像不像皮肤，这样边缘跟着真的手指走
const HAND=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17],[0,9],[0,13]];
const hand=`uniform sampler2D cv;uniform vec4 cbox;uniform vec2 pt[22];uniform float rad,arm,slum;uniform vec3 skin;
float seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a,e=p-a;return length(e-d*clamp(dot(e,d)/max(dot(d,d),1.),0.,1.));}
float covered(vec2 s){if(rad<=0.)return 0.;float d=1e5;${HAND.map(([i,j])=>`d=min(d,seg(s,pt[${i}],pt[${j}]));`).join('')}
  float f=arm>.01?seg(s,pt[0],pt[21]):1e5;if(d>rad*2.2&&f>rad*4.6)return 0.;
  vec3 c=texture2D(cv,(s-cbox.xy)/cbox.zw).rgb;float l=c.r+c.g+c.b;vec3 n=c/max(l,.05);float like=(1.-smoothstep(.045,.085,distance(n,skin)))*smoothstep(.22,.38,l/3./slum);
  float core=1.-smoothstep(rad*.62,rad*.85,d);float edge=(1.-smoothstep(rad*1.7,rad*2.2,d))*like;
  float fore=(1.-smoothstep(rad*3.6,rad*4.6,f))*like*arm;return max(max(core,edge),fore);}`;
const bagMat=new T.ShaderMaterial({side:2,transparent:true,depthTest:false,depthWrite:false,uniforms:U,
  vertexShader:`varying vec2 p,w;${common}
  void main(){p=vec2(uv.x,1.-uv.y)*${size};w=turn(A+(p-${org})*S);gl_Position=projectionMatrix*vec4(w,0.,1.);}`,
  fragmentShader:`varying vec2 p,w;${common}${hand}
  float al(vec2 o){vec2 u=(p+o)/${size};return smoothstep(.62,.9,texture2D(tex,vec2(u.x,1.-u.y)).a);}
  void main(){vec4 c=texture2D(tex,vec2(p.x,${M.h}.-p.y)/${size});float g=gate(p),e=R*1.1-g;float on=step(0.,e);
    float body=smoothstep(.62,.9,c.a);float rim=(1.-smoothstep(0.,.07,e))*on*step(R,.985)+hit.w*(1.-smoothstep(0.,.12,e))*on*.8;
    vec3 col=c.rgb*amb;col=mix(col,gold(.75),clamp(rim,0.,1.)*body);float a=mix(c.a,body,0.)*on;a=mix(a,c.a*smoothstep(0.,1.,R),1.-body);
    // 先勾出轮廓的一圈金线
    float k=1.3/S;float m=min(min(al(vec2(k,0.)),al(vec2(-k,0.))),min(al(vec2(0.,k)),al(vec2(0.,-k))));float M_=max(max(al(vec2(k,0.)),al(vec2(-k,0.))),max(al(vec2(0.,k)),al(vec2(0.,-k))));
    float ang=fract(atan(p.x-${M.cx}.,p.y-380.)/6.2832+.5);float line=(M_-m)*smoothstep(0.,.04,L*1.05-abs(ang-.5)*2.*1.)*(1.-smoothstep(.55,1.,R))*(1.-D*.85);
    col=mix(col,gold(.55+.45*sin(ang*60.+t*3.)*.5+.2),line);a=max(a,line);a*=1.-covered(w);
    gl_FragColor=vec4(col*a,a);}`,blending:5,blendSrc:201,blendDst:205,premultipliedAlpha:true});
const quad=new T.Mesh(new T.PlaneGeometry(1,1),bagMat); quad.frustumCulled=false; quad.renderOrder=1; scene.add(quad);
{ const nx=touch?168:196, ny=touch?142:166, N=nx*ny, uv=new Float32Array(N*3), r=new Float32Array(N*4);
  for(let i=0;i<N;i++){ uv[i*3]=((i%nx)+Math.random())/nx*M.w; uv[i*3+1]=(Math.floor(i/nx)+Math.random())/ny*700; for(let k=0;k<4;k++) r[i*4+k]=Math.random(); }
  const g=new T.BufferGeometry(); g.setAttribute('position',new T.BufferAttribute(uv,3)); g.setAttribute('r',new T.BufferAttribute(r,4));
  const dots=new T.Points(g,new T.ShaderMaterial({side:2,transparent:true,depthTest:false,depthWrite:false,uniforms:U,
    vertexShader:`attribute vec4 r;varying vec4 v;varying vec2 w;varying float in_;${common}
    void main(){vec2 p=position.xy;vec4 c=texture2D(tex,vec2(p.x,${M.h}.-p.y)/${size});float inside=step(.8,c.a);
      float h=clamp((640.-p.y)/520.,0.,1.);float k=clamp((G*1.3-(h*.45+r.x*.5))/.35,0.,1.);k=1.-pow(1.-k,3.);
      // 手动的时候，有的金粉跟得紧，有的拖在后面
      vec2 at=mix(A,mix(B,C,clamp(r.y*2.-1.,0.,1.)),clamp(r.y*2.,0.,1.)*max(D,1.-k));
      float an=r.z*6.283+t*(.5+r.w)*(r.x>.5?1.:-1.);float loose=max(1.-k,D*(.25+.75*r.w*r.w));
      vec2 fly=vec2(cos(an),sin(an*1.3)*.8)*(26.+190.*r.w*r.w)*loose;fly.y+=-60.*(1.-k)*r.y+D*22.*sin(t*2.+r.x*9.);
      float g=gate(p),e=R*1.1-g;vec2 away=normalize(p-hit.xy+.01);float hot=hit.w*(1.-smoothstep(hit.z*.55,hit.z,distance(p,hit.xy)));
      fly+=away*hot*(30.+120.*r.w)*sin(min(hit.w,1.)*3.1416);
      vec2 s=turn(at+(p-${org}+fly)*S);w=s;in_=1.-loose;gl_Position=projectionMatrix*vec4(s,2.,1.);
      float lum=dot(c.rgb,vec3(.3,.59,.11));lum=smoothstep(.04,.42,lum);float tw=pow(.5+.5*sin(t*(1.5+3.*r.y)+r.z*40.),6.);
      float cover=smoothstep(-.02,.05,e);float stay=step(.985,r.x)*tw;            // 照片出来以后只留零星几点闪光
      v.a=inside*smoothstep(0.,.35,G*1.6-r.x*.4)*mix(.94,.75,loose)*(1.-cover*(1.-stay*.9));
      v.a*=mix(1.,step(r.w,.62),clamp(loose,0.,1.));v.rgb=gold(clamp(lum*.9+.08+tw*.35+.25*loose,0.,1.));
      float px=${(M.w/nx).toFixed(2)}*S;gl_PointSize=q*max(1.3,px*mix(1.15,.55+.8*r.z,loose)+tw*.8);}`,
    fragmentShader:`varying vec4 v;varying vec2 w;varying float in_;${common}${hand}void main(){float d=length(gl_PointCoord-.5);float a=v.a*smoothstep(.5,.32,d);a*=1.-covered(w)*in_;if(a<.01)discard;gl_FragColor=vec4(v.rgb*a,a);}`,
    premultipliedAlpha:true,blending:5,blendSrc:201,blendDst:205}));
  dots.frustumCulled=false; dots.renderOrder=2; scene.add(dots); }
/* 把手的位置交给画面，决定哪里要被手挡住 */
function setHand(p,on){ U.rad.value=on?.95*p.cm*box.s*st.len/18:0; if(!on) return; p.pts.forEach((q,i)=>U.pt.value[i].set(...toScreen(q)));
  const w=U.pt.value[0], m=toScreen(p.palm), dx=w.x-m[0], dy=w.y-m[1], l=Math.hypot(dx,dy)||1, far=24*p.cm*box.s; U.pt.value[21].set(w.x+dx/l*far,w.y+dy/l*far);
  U.arm.value+=((p.near>.012?1:0)-U.arm.value)*(st.mode==='photo'?1:.12); const f=st.mirror&&st.mode==='cam'; U.cbox.value.set(f?box.x+box.w*box.s:box.x,box.y,(f?-1:1)*box.w*box.s,box.h*box.s); }

/* ---------- 手部识别 ---------- */
let finder, finding, make, stamp=0, times=[], tried=false; const bar=$('load');
async function pace(ms){ if(tried) return; times.push(ms); if(times.length<30) return; tried=true; const avg=times.slice(10).reduce((s,x)=>s+x,0)/20; window.__g.pace=avg; if(avg<38||finder.kind==='CPU') return;
  try{ const other=await make('CPU'); let b=0; for(let i=0;i<8;i++){ const t=performance.now(); other.detectForVideo(cap,i*33+1); if(i>2) b+=performance.now()-t; } if(b/5<avg*.8){ finder=other; other.kind='CPU'; stamp=300; } else other.close(); }catch(e){ console.warn(e); } }
// 识别文件先压缩再下载，太旧的浏览器才下载原文件
const zip='DecompressionStream' in self;
async function grab(small,full,add){ const url=zip?small:full, r=await fetch(url); if(!r.ok) throw Object.assign(Error(url+' '+r.status),{name:'ModelError'}); const rd=r.body.getReader(), out=[]; for(;;){ const{done,value}=await rd.read(); if(done)break; out.push(value); add(value.length); } const b=new Uint8Array(out.reduce((n,c)=>n+c.length,0)); let o=0; for(const c of out){b.set(c,o);o+=c.length} return zip?new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()):b; }
function getFinder(quiet){ if(!quiet&&!finder) bar.className='on'; return finding??=(async()=>{
  let got=0; const add=n=>{ got+=n; const p=Math.min(1,got/(zip?9636193:21613031)); bar.firstElementChild.style.width=p*100+'%'; bar.lastElementChild.textContent=`正在准备 ${Math.round(p*100)}%`; };
  try{ const base=new URL('lib/',document.baseURI).href, [{HandLandmarker},model,wasm]=await Promise.all([import('./lib/vision.js'),grab('lib/hand.bin','lib/hand.wasm',add),grab('lib/vision.bin','lib/vision_wasm_internal.wasm',add)]);
    const files={wasmLoaderPath:base+'vision_wasm_internal.js',wasmBinaryPath:URL.createObjectURL(new Blob([wasm],{type:'application/wasm'}))};
    make=d=>HandLandmarker.createFromOptions(files,{baseOptions:{modelAssetBuffer:model.slice(),delegate:d},runningMode:'VIDEO',numHands:1,minHandDetectionConfidence:.5,minTrackingConfidence:.5});
    try{ finder=await make('GPU'); }catch(e){ console.warn(e); finder=await make('CPU'); finder.kind='CPU'; } return finder;
  }catch(e){ finding=null; throw e; } finally{ bar.className=''; } })(); }

/* ---------- 摄像头、照片 ---------- */
let stream, pose=null, seen=-9, lastT=-1, last=null; const track=tracker();
const HINT=()=>st.hold==='grip'?'像提包一样握起手，放进画面上半部分':'手掌摊开，放进画面，像托着包一样'; 
function setMode(m){ st.mode=m; body.dataset.mode=m; body.classList.remove('more'); $('tune').setAttribute('aria-expanded',false); pose=null; seen=-9; box.z=zoomTo=1; track.reset(); U.R.value=U.L.value=0; U.G.value=.0; U.D.value=1; st.a=near(0); st.va=st.turn=0; hold=st.hold; sway.a=sway.v=0; if(m!=='cam') stop(); tip(''); }
function stop(){ stream?.getTracks().forEach(t=>t.stop()); stream=null; video.srcObject=null; }
async function openCam(facing){
  if(!navigator.mediaDevices?.getUserMedia) throw Object.assign(Error(),{name:'NotFoundError'});
  const get=v=>navigator.mediaDevices.getUserMedia({audio:false,video:{width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30},...v}});
  stop(); stream=await get({facingMode:facing}); let kind='web'; const f=stream.getVideoTracks()[0].getSettings().facingMode;
  if(f==='user'&&touch) kind='front';
  if(f==='environment'){ kind='main'; const wide=(await navigator.mediaDevices.enumerateDevices()).find(d=>d.kind==='videoinput'&&/ultra|超广角/i.test(d.label)&&!/front|前/i.test(d.label));
    if(wide){ stop(); try{ stream=await get({deviceId:{exact:wide.deviceId}}); kind='wide'; }catch(e){ stream=await get({facingMode:facing}); } } }
  st.kind=kind; st.facing=facing; st.mirror=f!=='environment'; body.classList.toggle('one',!f); video.srcObject=stream; await video.play(); }
$('cam').onclick=async()=>{ Snd.boot(); Snd.tap();
  try{ await openCam(touch?'environment':'user'); setMode('cam'); await getFinder(); tip(HINT()); }
  catch(e){ console.warn(e); stop(); setMode('show'); tip(wechat&&e.name!=='ModelError'?'微信里打不开摄像头。点右上角，选“在浏览器打开”，或点“用照片试”。':e.name==='NotAllowedError'?'这里用不了摄像头。请在浏览器里允许，或点“用照片试”。':e.name==='ModelError'?'没有加载成功，请刷新再试。':e.name==='NotFoundError'?'没有找到摄像头，可以点“用照片试”。':'没有打开成功，请刷新后再试。'); } };
$('flip').onclick=async()=>{ try{ await openCam(st.facing==='user'?'environment':'user'); setMode('cam'); tip(HINT()); }catch(e){ tip('这台设备没有另一个镜头'); } };
$('back').onclick=()=>{ Snd.tap(); setMode('show'); };
$('file').onchange=async e=>{ const f=e.target.files[0]; e.target.value=''; if(!f)return; Snd.boot();
  try{ seen_.dispose(); photo.src=URL.createObjectURL(f); await photo.decode(); setMode('photo'); await getFinder(); sizeTo(photo.naturalWidth,photo.naturalHeight);
    await finder.setOptions({runningMode:'IMAGE'}); const r=look(photo); await finder.setOptions({runningMode:'VIDEO'}); lastT=-1;
    if(!r.landmarks.length){ tip('没认出手。换一张整只手都清楚的照片。'); return; }
    mist(photo); last=r; again(); seen=1e9; light(photo,1); skin(photo,1); feed(photo); tip('左右拖动，把包转一圈'); setTimeout(()=>st.mode==='photo'&&tip(''),4000);
  }catch(err){ console.warn(err); tip(err.name==='ModelError'?'没有加载成功，请刷新再试。':'这张照片打不开，请换一张 JPG 或 PNG。'); } };
// 照片里手太小时认不出，就分块放大再找
function look(im){ let r=finder.detect(im); if(r.landmarks.length) return r; const w=im.naturalWidth,h=im.naturalHeight,c=document.createElement('canvas'),x=c.getContext('2d');
  for(const z of[.7,.5]) for(const fy of[.5,0,1]) for(const fx of[.5,0,1]){ const s=Math.min(Math.max(w,h)*z,w,h)*1, ox=(w-s)*fx, oy=(h-s)*fy; c.width=c.height=640; x.drawImage(im,ox,oy,s,s,0,0,640,640); r=finder.detect(c); if(r.landmarks.length){ r.landmarks[0].forEach(p=>{ p.x=(ox+p.x*s)/w; p.y=(oy+p.y*s)/h; }); return r; } }
  return r; }
function again(){ if(!last?.landmarks.length)return; track.reset(); pose=track.solve(last,box.w,box.h,st.len,0); }

/* 让包的明暗和画面接近 */
const mini=document.createElement('canvas').getContext('2d',{willReadFrequently:true}); mini.canvas.width=16; mini.canvas.height=9;
function light(src,k){ mini.drawImage(src,0,0,16,9); const d=mini.getImageData(0,0,16,9).data, s=[0,0,0]; for(let i=0;i<d.length;i++) if(i%4<3) s[i%4]+=d[i]; const m=(s[0]+s[1]+s[2])/3||1, l=clamp(.72+m/144/255*.75,.72,1.18); U.amb.value.lerp(new T.Color(...s.map(c=>l*(.65+.35*c/m))),k); }
const dab=document.createElement('canvas').getContext('2d',{willReadFrequently:true}); dab.canvas.width=72; dab.canvas.height=72;
function skin(src,k){ if(!pose) return; dab.drawImage(src,0,0,72,72); const d=dab.getImageData(0,0,72,72).data, L=[]; for(const i of[0,5,9,13,17,6,10,14,18]){ const [x,y]=pose.pts[i], o=(clamp(Math.round(y/box.h*72),0,71)*72+clamp(Math.round(x/box.w*72),0,71))*4; const s=d[o]+d[o+1]+d[o+2]; if(s>60) L.push([d[o]/s,d[o+1]/s,d[o+2]/s,s/765]); } if(L.length<3) return;
  const mid=j=>L.map(v=>v[j]).sort((a,b)=>a-b)[L.length>>1]; U.skin.value.lerp(new T.Color(mid(0),mid(1),mid(2)),k); U.slum.value+=(mid(3)-U.slum.value)*k; }
function feed(src){ seen_.image=src; seen_.needsUpdate=true; }

/* 手和画面一起缩放，比例不变。包放不下就整体拉远，四周用虚化的画面补上 */
const box={w:16,h:9,x:0,y:0,s:1,z:1,p:0,r:0}, haze=$('haze').getContext('2d'); let zoomTo=1, panTo=0, riseTo=0;
const mist=src=>haze.drawImage(src,0,0,24,40);
function sizeTo(w,h){ box.w=w; box.h=h; }
function layout(dt){ const W=innerWidth,H=innerHeight,{w,h}=box, base=st.mode==='photo'?Math.min(W/w,H/h):Math.max(W/w,H/h);
  if(pose){ const need=pose.cm*base*22.5, z=clamp(Math.min(W*.94/need,(H-210)/(pose.cm*base*23)),.42,1); if(Math.abs(z-zoomTo)>.05||z===1) zoomTo=z; }
  box.z+=(zoomTo-box.z)*(st.mode==='photo'||calm?1:Math.min(1,dt*4)); box.s=base*box.z; 
  // 手靠边时画面横移一点，让整只包留在屏幕里
  if(pose&&st.mode==='cam'){ const px=(hold==='grip'?pose.grip:pose.palm)[0], cx=(W-w*box.s)/2+(st.mirror?w-px:px)*box.s, half=pose.cm*box.s*10.8, to=clamp(cx<half?half-cx:cx>W-half?W-half-cx:0,-W*.28,W*.28); if(Math.abs(to-panTo)>W*.04||!to) panTo=to; } else panTo=0;
  box.p+=(panTo-box.p)*Math.min(1,dt*4); box.x=(W-w*box.s)/2+box.p; 
  // 提着时包垂在手下面，画面往上让一让，包底才不会出屏
  if(pose&&hold==='grip'&&st.mode==='cam'){ const low=(H-h*box.s)/2+pose.grip[1]*box.s+pose.cm*box.s*18.5, to=clamp(H-150-low,-H*.24,0); if(Math.abs(to-riseTo)>H*.03||!to) riseTo=to; } else riseTo=0;
  box.r+=(riseTo-box.r)*Math.min(1,dt*4); box.y=(H-h*box.s)/2+box.r;
  const el=st.mode==='cam'?cap:photo, k=w*box.s; el.style.cssText=`width:${k}px;height:${h*box.s}px;left:${box.x}px;top:${box.y}px;${st.mirror&&st.mode==='cam'?`transform:translateX(${k}px) scaleX(-1)`:''}`; el.classList.toggle('soft',box.z<.985||box.r<-4); el.classList.toggle('side',Math.abs(box.p)>4&&w*box.s<W+2*Math.abs(box.p)); }
const toScreen=([x,y])=>[st.mirror&&st.mode==='cam'?box.x+(box.w-x)*box.s:box.x+x*box.s,box.y+y*box.s];

/* ---------- 手势：拖动转包，点一下散开再合上 ---------- */
let drag=null, rubv=0;
canvas.addEventListener('pointerdown',e=>{ Snd.boot(); canvas.setPointerCapture(e.pointerId); drag={x:e.clientX,t:e.timeStamp,m:0}; st.va=st.turn=0; });
canvas.addEventListener('pointermove',e=>{ if(!drag)return; const dx=e.clientX-drag.x, dt=Math.max(1,e.timeStamp-drag.t)/1000, per=-M.n/(Math.min(innerWidth,720)*1.1); drag={x:e.clientX,t:e.timeStamp,m:drag.m+Math.abs(dx)}; st.a+=dx*per; st.va=st.va*.6+dx*per/dt*.4; rubv=Math.max(rubv,Math.min(1,Math.abs(dx)/30)); });
canvas.addEventListener('pointerup',e=>{ if(drag&&drag.m<6){ st.va=0; const s=U.S.value, A=U.A.value; hitT=0; U.hit.value.set((e.clientX-A.x)/s+M.cx,(e.clientY-A.y)/s+M.cy,150,0); Snd.dust(.5); } drag=null; });
canvas.addEventListener('pointercancel',()=>drag=null);
canvas.addEventListener('keydown',e=>{ const s={ArrowLeft:1,ArrowRight:-1}[e.key]; if(s){ st.a+=s*2; e.preventDefault(); } });
$('round').onclick=()=>{ Snd.tap(); st.va=0; st.turn=M.n; };

/* ---------- 每一帧 ---------- */
let t0=0, tv=0, n=0, hitT=9, hold=null, spd=0, shown=-1, wasFull=false, tw=0; const pv=[0,0];
const sway={a:0,v:0,x:0,vx:0,pv:0};
const ease=(v,to,r)=>v+(to-v)*Math.min(1,r);
function frame(ms){
  const t=ms/1000, dt=Math.min(.05,Math.max(.001,t-t0)); t0=t; n++; const W=innerWidth,H=innerHeight,q=Math.min(devicePixelRatio||1,2), A=U.A.value,B=U.B.value,C=U.C.value;
  if(canvas.width!==Math.round(W*q)||canvas.height!==Math.round(H*q)){ gl.setSize(Math.round(W*q),Math.round(H*q),false); cam.right=W; cam.bottom=H; cam.updateProjectionMatrix(); U.q.value=q; }
  let at=null, s=0, grip=false, on=false, piv=null;
  if(st.mode==='show'){ s=Math.min(W*.86/22,(H-330)/19.5,24)/M.ppc; at=[W/2,H*.5+8.2*s*M.ppc]; on=true; U.amb.value.setRGB(1.08,1.05,1.02); }
  else{
    if(st.mode==='cam'&&video.videoWidth){ sizeTo(video.videoWidth,video.videoHeight);
      if(video.currentTime!==lastT){ lastT=video.currentTime; const m=Math.min(1,960/Math.max(box.w,box.h)), cw=Math.round(box.w*m), ch=Math.round(box.h*m); if(cap.width!==cw||cap.height!==ch){ cap.width=cw; cap.height=ch; seen_.dispose(); } capx.drawImage(video,0,0,cw,ch); if(hold==='grip') feed(cap); if(n%4===0) mist(cap); if(n%8===0) light(cap,.25);
        if(finder){ const t1=performance.now(), r=finder.detectForVideo(cap,stamp=Math.max(ms,stamp+1)); pace(performance.now()-t1);
          if(r.landmarks.length){ if(t-seen>.6) track.reset(); const p=track.solve(r,box.w,box.h,st.len,t); if(p){ const fresh=!pose||t-seen>.6; if(fresh) tip(''); pose=p; seen=t; if(fresh||n%8===0) skin(cap,fresh?1:.3); } } } }
      if(finder&&t-seen>1.6) tip(HINT()); }
    layout(dt); on=!!pose&&t-seen<.5;
    if(pose){ hold=st.hold; grip=hold==='grip'; s=pose.cm*box.s/M.ppc; const i=shown<0?0:shown, [hx,hy]=M.top[i];
      if(grip){ const g=toScreen(pose.grip); at=[g[0]-(hx-M.cx)*s,g[1]-(hy+22-M.cy)*s]; piv=g; } else { const p=toScreen(pose.palm); at=[p[0],p[1]+1.5*s*M.ppc]; } }
    else { s=Math.min(W*.7/22,20)/M.ppc; at=[W/2,H*.62]; }
  }
  // 位置和速度：快动时散成金粉，停下来再聚拢
  if(!A.x&&!A.y||st.mode==='show'||st.mode==='photo'){ A.set(...at); if(!B.x||st.mode!=='cam'){ B.copy(A); C.copy(A); } pv[0]=at[0]; pv[1]=at[1]; spd=0; tv=t; }
  else { const cm=s*M.ppc, v=Math.hypot(at[0]-pv[0],at[1]-pv[1])/cm/Math.max(.008,t-tv); pv[0]=at[0]; pv[1]=at[1]; tv=t; spd=ease(spd,Math.min(v,120),dt*(v>spd?14:6)); A.x=ease(A.x,at[0],dt*(on?30:3)); A.y=ease(A.y,at[1],dt*(on?30:3)); B.lerp(A,Math.min(1,dt*9)); C.lerp(A,Math.min(1,dt*4)); }
  // 提着的时候，包像钟摆一样跟着手晃
  if(piv&&st.mode==='cam'&&!calm){ const cm=s*M.ppc, vx=(piv[0]-sway.x)/cm/dt; sway.x=piv[0]; sway.vx=ease(sway.vx,clamp(vx,-90,90),dt*10); const push=(sway.vx-sway.pv)/dt; sway.pv=sway.vx; sway.v+=(-46*sway.a-3.4*sway.v+clamp(push,-900,900)/16)*dt; sway.a=clamp(sway.a+sway.v*dt,-.42,.42); U.piv.value.set(...piv); }
  else { sway.a*=.9; sway.v=0; if(piv) U.piv.value.set(...piv); }
  U.rot.value=sway.a;
  U.S.value=U.S.value&&st.mode==='cam'?ease(U.S.value,s,dt*8):s;
  const wait=st.mode==='cam'&&!on, fast=wait?1:clamp((spd-(grip?26:11))/(grip?30:20),0,1), ready=spin[0]||shown>=0;
  const go=(u,to,up,down)=>{ const d=to-u.value; u.value+=clamp(d,-dt/down,dt/up); if(calm&&!wait) u.value=to; };
  if(ready){ go(U.G,wait?(finder?.42:0):1,1.5,.7); go(U.D,fast,.18,.7); go(U.L,on&&fast<.4?1:0,.9,.3); go(U.R,on&&U.G.value>.86&&U.D.value<.3?1:0,1.3,.35); }
  const full=U.R.value>=1; if(full&&!wasFull&&st.mode!=='show') Snd.drop(); if(!full&&wasFull&&fast>.3) Snd.dust(.7); wasFull=full;
  hitT+=dt; U.hit.value.w=hitT<1.5?hitT<.18?hitT/.18:1-(hitT-.18)/1.32:0; U.t.value=t%1000;
  // 转动
  if(!drag){ if(st.turn>0){ const d=Math.min(st.turn,dt*M.n/5); st.a+=d; st.turn-=d; } st.a+=st.va*dt; st.va*=Math.exp(-dt*3); if(st.mode==='show'&&!calm&&full&&Math.abs(st.va)<2) st.a+=dt*5; }
  const f=near(st.a); if(spin[f]&&f!==shown){ shown=f; tex.image=spin[f]; tex.needsUpdate=true; }
  setHand(pose,grip&&!!pose&&st.mode!=='show');
  // 宽度标线，只在正面时出现
  const d=Math.abs(mod(f+45,90)-45), w=CM.w*U.S.value*M.ppc, show=full&&d<5&&st.mode!=='show'; const el=$('dim'); el.style.opacity=show?ease(+el.style.opacity||0,1,dt*6):0; el.style.width=w+'px'; el.style.transform=`translate(${A.x-w/2}px,${A.y+1.6*U.S.value*M.ppc}px)`;
  rubv*=.86; Snd.rub(rubv*.6); if(shown>=0) gl.render(scene,cam); requestAnimationFrame(frame);
}

/* ---------- 控件 ---------- */
const showLen=()=>{ $('len').textContent=st.len+' 厘米'; if(st.mode==='photo') again(); };
$('less').onclick=()=>{ st.len=Math.max(14,st.len-.5); showLen(); }; $('more').onclick=()=>{ st.len=Math.min(23,st.len+.5); showLen(); };
const setHold=h=>{ st.hold=hold=h; document.querySelectorAll('[data-hold]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.hold===h)); };
$('holds').onclick=e=>{ const b=e.target.closest('button'); if(!b||b.dataset.hold===st.hold) return; Snd.tap(); setHold(b.dataset.hold); U.R.value=0; U.G.value=.3; U.L.value=0; if(st.mode==='cam'&&performance.now()/1000-seen>1.6) tip(HINT()); }; setHold('grip');
$('tune').onclick=()=>{ Snd.tap(); const o=body.classList.toggle('more'); $('tune').setAttribute('aria-expanded',o); tip(o?'量手腕到中指尖的长度，填在下面更准':''); };
$('mute').onclick=()=>{ Snd.boot(); $('mute').textContent=Snd.toggle()?'声音 开':'声音 关'; };
$('snap').onclick=()=>{ Snd.tap(); const c=document.createElement('canvas'), x=c.getContext('2d'), k=canvas.width/innerWidth; c.width=canvas.width; c.height=canvas.height; gl.render(scene,cam);
  x.filter='blur(30px)'; x.drawImage($('haze'),-40,-40,c.width+80,c.height+80); x.filter='none'; x.save(); if(st.mode==='cam'&&st.mirror){ x.translate(c.width,0); x.scale(-1,1); } x.drawImage(st.mode==='cam'?cap:photo,box.x*k,box.y*k,box.w*box.s*k,box.h*box.s*k); x.restore(); x.drawImage(canvas,0,0); $('shot').querySelector('img').src=c.toDataURL('image/jpeg',.92); $('shot').showModal(); };
$('shot').querySelector('button').onclick=()=>$('shot').close();
showLen(); window.__g={st,U,box,M,get pose(){return pose},get hold(){return hold},get spd(){return spd}};
requestAnimationFrame(frame); await pull(order.slice(0,1)); await pull(order.slice(1)); window.__g.all=true;
if(!navigator.connection?.saveData) setTimeout(()=>getFinder(true).catch(()=>{}),400); // 先悄悄备好识别
