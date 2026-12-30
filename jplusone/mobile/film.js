// 真 3D 收藏柜：手指一推或点一下，柜门自己开完就撤掉；四个柜子首尾相接，左右都能一直划。灯光和影子在 Blender 里烘焙好，商品按浮雕鼓起来
// t 是推门的进度（0 关，1 开），s 是停在第几个柜子（一直往右会从 3 接回 0）
import {WebGLRenderer,Color,Scene,Group,Mesh,Points,PerspectiveCamera,ShaderMaterial,BufferGeometry,PlaneGeometry,BufferAttribute,TextureLoader,WebGLRenderTarget,Vector2,Vector3,Raycaster,NoColorSpace,LinearSRGBColorSpace,LinearFilter,LinearMipmapLinearFilter,DoubleSide,AdditiveBlending,CustomBlending,OneFactor,OneMinusSrcAlphaFactor} from './lib/three.js';
const V=(x,y,z)=>new Vector3(x,z,-y), clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>{ t=clamp(t); return t*t*t*(t*(t*6-15)+10); }, span=(t,a,b)=>ease((t-a)/(b-a)), damp=(a,b,k,dt)=>mix(a,b,1-Math.exp(-k*dt));
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches, P=6.8, N=4, mod=x=>((x%N)+N)%N, near4=(i,x)=>i+N*Math.round((x-i)/N);

/* 每个柜子一盏总灯；第一个柜子开门时从上往下亮 */
const LIGHT=`
uniform float lit[4];uniform float side,level,spotI,rise,day;uniform vec3 spot,bg;
float lamp(vec3 p){if(p.z>.2||p.y>13.1)return 1.;float c=mod(floor(p.x/${P.toFixed(1)}+.5)+.01,4.);float on=lit[int(c)];if(c<.5)on*=smoothstep(0.,1.,rise*2.6-(12.9-p.y)*.147);return on;}
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 room(vec3 k,vec3 w,vec3 p){k*=mix(vec3(1.),vec3(.62,.48,.62),smoothstep(.10,.34,k.r-k.g));float on=lamp(p);vec3 d=p-spot;float s=exp(-dot(d,d)*.34)*spotI;
 vec3 n=k*mix(.05,1.,on)*(1.+s*.8)+k*k*s*.3;float hi=max(n.r,max(n.g,n.b));n*=(1.-.3*smoothstep(.5,1.1,hi))*level;
 w=max(w,vec3(.40,.33,.26));vec3 a=mix(bg,w*mix(.86,1.,on)*(1.+s*.1),level);return mix(n,a,day);}`;
const VS=`varying vec2 vUv;varying vec3 vW;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;

const NIGHT=new Vector3(.027,.008,.011), DAY=new Vector3(.902,.863,.804);
export function mount({root,Look,Snd,busy,pick,turned}){
const canvas=root.querySelector('canvas'), shade=root.querySelector('.shade'), pin=root.querySelector('.pin'), says=[...root.querySelectorAll('.say')].map(e=>({e,a:+e.dataset.at}));
const r=new WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'}); r.outputColorSpace=LinearSRGBColorSpace; r.setClearColor(0x070203,1);
const scene=new Scene(), world=new Group(), camera=new PerspectiveCamera(30,1,.1,90), loader=new TextureLoader(); scene.add(world,camera);
let dpr=Math.min(devicePixelRatio||1,2), W=1, H=1, slow=0;
const rt=new WebGLRenderTarget(2,2,{minFilter:LinearFilter,magFilter:LinearFilter});
const u={time:{value:0},side:{value:1},day:{value:0},bg:{value:new Vector3()},lit:{value:new Float32Array(4)},level:{value:0},rise:{value:0},spot:{value:new Vector3(0,7,0)},spotI:{value:0},key:{value:new Vector3(-3,14,8)},refl:{value:rt.texture},res:{value:new Vector2(1,1)}};
const tex=f=>{ let t; const p=new Promise((ok,no)=>{ t=loader.load('film/'+f,ok,undefined,()=>no(Error(f))); }); t.colorSpace=NoColorSpace; t.minFilter=LinearMipmapLinearFilter; t.anisotropy=Math.min(8,r.capabilities.getMaxAnisotropy()); t.ready=p; return t; };
/* 黑白两套贴图：只下当前这一套，换颜色时再下另一套，下好了才慢慢变过去 */
const pairs=[], wanted=new Set([Look.now]); let dayTo=Look.now==='w'?1:0; u.day.value=dayTo;
const pair=name=>{ const got={}, q={k:{value:null},w:{value:null},load:l=>got[l]??=(()=>{ const t=tex(l+'_'+name+'.webp'), o=l==='k'?'w':'k'; q[l].value=t; q[o].value??=t; return t.ready.then(()=>r.initTexture(t)); })()}; q.ready=Promise.all([...wanted].map(q.load)); pairs.push(q); return q; };
Look.on(l=>{ wanted.add(l); Promise.all(pairs.map(q=>q.load(l))).then(()=>{ if(Look.now===l) dayTo=l==='w'?1:0; }).catch(e=>console.error(e)); });
const get=f=>fetch('film/'+f).then(x=>{ if(!x.ok) throw Error(f); return x.json(); });
const baked=(map,op)=>new ShaderMaterial({side:DoubleSide,transparent:!!op,uniforms:{...u,mk:map.k,mw:map.w,op:op||{value:1}},vertexShader:VS,fragmentShader:`uniform sampler2D mk,mw;uniform float op;varying vec2 vUv;varying vec3 vW;${LIGHT}
 void main(){if(vW.y*side<-.002)discard;vec3 c=room(texture2D(mk,vUv).rgb,texture2D(mw,vUv).rgb,vec3(vW.x,vW.y*side,vW.z));gl_FragColor=vec4(c+(hash(gl_FragCoord.xy)-.5)/200.,op);}`});
const floorM=map=>new ShaderMaterial({uniforms:{...u,mk:map.k,mw:map.w},vertexShader:VS,fragmentShader:`uniform sampler2D mk,mw,refl;uniform vec2 res;varying vec2 vUv;varying vec3 vW;${LIGHT}
 void main(){vec3 c=mix(texture2D(mk,vUv).rgb*level,texture2D(mw,vUv).rgb,day);vec2 q=gl_FragCoord.xy/res;vec3 l=vec3(0.);float a=hash(gl_FragCoord.xy)*6.283;for(int i=0;i<6;i++){float f=(float(i)+.5)/6.,b=a+float(i)*2.4;l+=texture2D(refl,q+vec2(cos(b),sin(b)*2.2)*sqrt(f)*.008).rgb;}l/=6.;gl_FragColor=vec4(mix(c+l*.42,mix(c,l,.1),day),1.);}`});
const trimM=()=>new ShaderMaterial({uniforms:{...u},vertexShader:VS,fragmentShader:`varying vec2 vUv;varying vec3 vW;${LIGHT}
 void main(){if(vW.y*side<-.002)discard;vec3 p=vec3(vW.x,vW.y*side,vW.z);float on=lamp(p-vec3(0.,0.,.4));float g=pow(.5+.5*sin(p.x*1.1+p.y*.8-cameraPosition.x*.9-cameraPosition.y*.7),4.);vec3 d=p-spot;float s=exp(-dot(d,d)*.3)*spotI;gl_FragColor=vec4(mix(vec3(.70,.48,.25)*(.14+.42*on+.5*g*on+s*.4)*level,mix(bg,vec3(.72,.55,.34)*(.8+.42*g),level),day),1.);}`});
const decal=(map,w,h,parent,op)=>{ const o=new Mesh(new PlaneGeometry(w,h),new ShaderMaterial({transparent:true,depthWrite:false,side:DoubleSide,uniforms:{...u,map:{value:map},op,sweep:{value:-2},off:{value:new Vector2()},rep:{value:new Vector2(1,1)}},vertexShader:VS,fragmentShader:`uniform sampler2D map;uniform vec2 off,rep;uniform float op,sweep;varying vec2 vUv;varying vec3 vW;${LIGHT}
 void main(){if(vW.y*side<0.)discard;float k=texture2D(map,off+vUv*rep).a;float g=.74+.26*sin(vW.x*1.1+vW.y*1.3+.6);float b=exp(-pow((vW.x+vW.y*.35-sweep)*1.1,2.));vec3 d=vW-spot;float s=exp(-dot(d,d)*.3)*spotI;gl_FragColor=vec4(mix(vec3(.93,.72,.46)*g*(.82+b*.75+s*.35)*level,vec3(.42,.10,.13)*(1.+b*.5+s*.3),day),k*op);}`})); parent.add(o); return o; };

/* 商品：所有照片走同一套光，gain 把不同来源的明暗拉到一起 */
const blend={side:DoubleSide,transparent:true,blending:CustomBlending,blendSrc:OneFactor,blendDst:OneMinusSrcAlphaFactor}, items={};
const relief=({id,h,r:ratio,g:gain=1,s:gloss=.35,d:depth=.2})=>{ const map=tex('i/'+id+'.webp'), nor=tex('i/'+id+'-n.webp'), g=new PlaneGeometry(h*ratio,h,40,40); g.translate(0,h/2,0);
 const m=new ShaderMaterial({...blend,uniforms:{...u,map:{value:map},nor:{value:nor},depth:{value:depth},gain:{value:gain},gloss:{value:gloss},near:{value:0}},
  vertexShader:`uniform sampler2D nor;uniform float depth;varying vec2 vUv;varying vec3 vW,vX,vY,vZ;void main(){vUv=uv;vec3 p=position;p.z+=texture2D(nor,uv).b*depth;vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;vX=normalize((modelMatrix*vec4(1.,0.,0.,0.)).xyz);vY=normalize((modelMatrix*vec4(0.,1.,0.,0.)).xyz);vZ=normalize((modelMatrix*vec4(0.,0.,1.,0.)).xyz);gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`uniform sampler2D map,nor;uniform vec3 key;uniform float gain,gloss,near;varying vec2 vUv;varying vec3 vW,vX,vY,vZ;${LIGHT}
  vec3 tone(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  void main(){vec4 t=texture2D(map,vUv);if(t.a<.02||vW.y*side<-.002)discard;if(side<0.&&t.a<.5)discard;vec2 q=texture2D(nor,vUv).rg*2.-1.;vec3 N=normalize(vX*q.x*1.5+vY*q.y*1.5+vZ),P=vec3(vW.x,vW.y*side,vW.z);if(side<0.)N.y=-N.y;
  float on=lamp(vec3(P.xy,0.));vec3 E=normalize(cameraPosition-P),a=pow(t.rgb,vec3(2.3))*gain,L=normalize(vec3(key.x+floor(P.x/${P.toFixed(1)}+.5)*${P.toFixed(1)},key.yz)-P),F=normalize(vec3(P.x+5.,P.y-1.,7.)-P);float d=max(dot(N,L)*.82+.18,0.),f=max(dot(N,F),0.);
  float s=pow(max(dot(N,normalize(L+E)),0.),42.)*gloss,s2=pow(max(dot(N,normalize(F+E)),0.),26.)*gloss*.6;vec3 kc=vec3(1.,.88,.74),fc=vec3(1.,.66,.54),e=P-spot;float sp=exp(-dot(e,e)*.34)*spotI+near*.35;
  // 顶灯从上往下弱，脚边压一点暗，和柜子里的光对上
  float top=mix(.74,1.1,vUv.y)*mix(.72,1.,smoothstep(0.,.09,vUv.y));
  vec3 n=(a*(.12+kc*d*(1.+sp*.55)*1.45*top+fc*f*.2)+(kc*s*(1.+sp)+fc*s2*.4)*(.22+a*1.3))*mix(.04,1.,on);
  vec3 w=a*(mix(gain,1.,.35)/gain)*vec3(1.06,1.,.9)*(.62+.72*d)*top*mix(.8,1.,on)+vec3(1.,.96,.9)*(s*.5+s2*.25)*(.3+a);vec3 c=mix(pow(tone(n*level),vec3(1./2.2)),pow(tone(w),vec3(1./2.2)),day);float al=side<0.?1.:t.a;gl_FragColor=vec4(c*al,al);}`});
 const o=new Mesh(g,m); o.name=id; o.frustumCulled=false; o.ready=Promise.all([map.ready,nor.ready]); return o; };

let L, R, floor, back, motes, ready=false, lay; const fade={value:1}, cabs=[], have=[0,0,0,0];
const geom=d=>{ const g=new BufferGeometry(); g.setAttribute('position',new BufferAttribute(new Float32Array(d.p),3)); g.setAttribute('uv',new BufferAttribute(new Float32Array(d.u),2)); g.setIndex(d.i); return g; };
const add=(g,m,p=world)=>{ const o=new Mesh(g,m); p.add(o); return o; };
async function cabinet(i){ const g=new Group(); g.position.x=i*P; const map=pair(`body${i}`), geo=await get(`geo${i}.json`), all=[]; await map.ready;
 for(const row of lay[i].rows) for(const it of row.items){ const m=relief(it); m.position.copy(V(it.x,.42,it.z)); m.userData={...it,cab:i,home:m.position.clone(),near:0}; all.push(m); }
 await Promise.all(all.map(m=>m.ready)); add(geom(geo['body'+i]),baked(map),g); add(geom(geo['trim'+i]),trimM(),g); for(const m of all){ items[m.name]=m; g.add(m); r.initTexture(m.material.uniforms.map.value); r.initTexture(m.material.uniforms.nor.value); }
 g.visible=false; world.add(g); cabs[i]=g; have[i]=1; }
async function build(){
 const seal=tex('seal.png'), dot=tex('dot.png'), dl=pair('doorL'), dr=pair('doorR'), [geo]=await Promise.all([get('geo.json'),get('lay.json').then(x=>lay=x),seal.ready,dot.ready,dl.ready,dr.ready]);
 const door=(n,s,map)=>{ const p=new Group(); p.position.set(s*3.4,0,.3); world.add(p); const m=add(geom(geo[n]),baked(map,fade),p); m.position.set(-s*3.4,0,-40);
  const face=(map,w,h,x,y)=>{ const q=decal(map,w,h,p,fade); q.position.set(x-s*3.4,y,.068); return q; }, q=face(seal,1.5,3,s*.75,7.35); q.material.uniforms.rep.value.set(.5,1); q.material.uniforms.off.value.set(s<0?0:.5,0);
  const e=.022; for(const[w,h,x,y]of[[e,12.1,s*3.1,6.6],[2.75,e,s*1.725,12.65],[2.75,e,s*1.725,.55],[e,3.55,s*.35,10.875],[e,5.05,s*.35,3.075],[e*1.5,13.2,s*.02,6.6]]) face(dot,w,h,x,y); return p; };
 L=door('doorL',-1,dl); R=door('doorR',1,dr); show(); // 柜门好了就先给客人看
 const fl=pair('floor'), bk=pair('back'); await Promise.all([fl.ready,bk.ready,cabinet(0)]);
 back=add(geom(geo.back),baked(bk)); floor=add(geom(geo.floor),floorM(fl)); floor.renderOrder=-2;
 { const n=50, p=new Float32Array(n*3), q=new Float32Array(n); for(let i=0;i<n;i++){ p[i*3]=(Math.random()-.5)*9; p[i*3+1]=Math.random()*15; p[i*3+2]=Math.random()*7+.5; q[i]=Math.random(); } const g=new BufferGeometry(); g.setAttribute('position',new BufferAttribute(p,3)); g.setAttribute('s',new BufferAttribute(q,1));
  motes=new Points(g,new ShaderMaterial({transparent:true,depthWrite:false,blending:AdditiveBlending,uniforms:{...u,px:{value:1}},vertexShader:`attribute float s;uniform float time,px;varying float a;void main(){vec3 p=position;p.y=mod(p.y+time*(.03+s*.05),15.);p.x+=sin(time*.2+s*40.)*.3;vec4 v=modelViewMatrix*vec4(p,1.);a=(.25+.75*s)*(.5+.5*sin(time*(.4+s)+s*90.))*smoothstep(1.,3.,-v.z);gl_PointSize=min(px*(.014+.02*s)/-v.z,8.);gl_Position=projectionMatrix*v;}`,fragmentShader:`uniform float level,day;varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.,.78,.5)*smoothstep(.5,0.,d)*a*.4*level*(1.-day),1.);}`})); motes.frustumCulled=false; scene.add(motes); resize(); }
 r.compile(scene,camera); ready=true; root.classList.add('ready');
 (async()=>{ for(const i of[1,3,2]) await cabinet(i).catch(()=>cabinet(i)).catch(e=>console.error(e)); root.classList.add('full'); })();
}

/* 镜头：先近看柜门，推开后退到能看见整个柜子，两边露出下一个柜子的边 */
const K=(pos,aim,w,h)=>({pos:V(...pos),aim:V(...aim),w,h}), KEYS=[K([0,-17,6.6],[0,-.3,6.75],5.1,9.4),K([0,-19,6.6],[0,0,5.5],7.75,15.9)];
const view={pos:new Vector3(),aim:new Vector3(),vh:10}, lag=new Vector2();
const shoot=t=>{ const k=span(t,.08,.95), [a,b]=KEYS, vh=q=>Math.max(q.h,q.w*H/W); view.pos.lerpVectors(a.pos,b.pos,k); view.aim.lerpVectors(a.aim,b.aim,k); view.vh=mix(vh(a),vh(b),k); view.pos.x+=s*P; view.aim.x+=s*P;
 const d=view.pos.distanceTo(view.aim); camera.position.copy(view.pos); camera.lookAt(view.aim); camera.translateX(lag.x*d*.035); camera.translateY(lag.y*d*.02); camera.lookAt(view.aim); camera.fov=2*Math.atan(view.vh/2/d)*180/Math.PI; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); };

/* 声音 */
const snd={ctx:null,buf:{}}; const wake=async()=>{ if(snd.ctx){ if(snd.ctx.state!=='running') snd.ctx.resume().catch(()=>{}); return; } const C=window.AudioContext||window.webkitAudioContext; if(!C) return; snd.ctx=new C(); const {SOUNDS}=await import('./sounds.js'); for(const n in SOUNDS) snd.buf[n]=snd.ctx.decodeAudioData(Uint8Array.from(atob(SOUNDS[n]),c=>c.charCodeAt(0)).buffer).catch(()=>null); };
for(const e of['pointerup','touchend','keydown']) addEventListener(e,wake,{passive:true,capture:true});
const ring=async(n,v=.6)=>{ if(document.hidden||snd.ctx?.state!=='running') return; const at=Date.now(), b=await snd.buf[n]; if(!b||Date.now()-at>300) return; const s=snd.ctx.createBufferSource(), g=snd.ctx.createGain(); g.gain.value=v; s.buffer=b; s.connect(g).connect(snd.ctx.destination); s.start(); };

/* 手指：上下归页面滚动，左右归换柜子 */
let t=0, lastT=0, s=0, to=0, sv=0, at=null, atT=0, grab=null, start=0, cab=0, hinted=false, hint=0;
const wall=new Mesh(new PlaneGeometry(40,16),new ShaderMaterial({visible:false})), ray=new Raycaster(); wall.position.set(10,7,-.3); wall.updateMatrixWorld();
const local=e=>{ const b=canvas.getBoundingClientRect(); return [e.clientX-b.left,e.clientY-b.top]; }, cast=(x,y,l)=>{ ray.setFromCamera(new Vector2(x/W*2-1,1-y/H*2),camera); return ray.intersectObjects(l,false)[0]; };
const point=e=>{ at=local(e); atT=performance.now(); lag.tx=clamp(at[0]/W*2-1,-1,1); lag.ty=clamp(1-at[1]/H*2,-1,1); };
pin.addEventListener('touchstart',e=>point(e.touches[0]),{passive:true}); pin.addEventListener('touchmove',e=>point(e.touches[0]),{passive:true}); pin.addEventListener('pointermove',e=>{ if(e.pointerType!=='touch') point(e); },{passive:true});
canvas.addEventListener('pointerdown',e=>{ grab={x:e.clientX,y:e.clientY,s,to,far:0,lx:e.clientX,lt:e.timeStamp,v:0}; hinted=true; if(e.pointerType==='mouse') canvas.setPointerCapture(e.pointerId); });
addEventListener('pointermove',e=>{ const g=grab; if(!g) return; const dx=e.clientX-g.x; g.far=Math.max(g.far,Math.abs(dx)+Math.abs(e.clientY-g.y)); if(!opened){ if(!opening) drag=clamp((g.far-4)/H*.8,0,.34); return; } if(g.far<6) return; const dtm=Math.max(1,e.timeStamp-g.lt); g.v=mix(g.v,(e.clientX-g.lx)/dtm,.5); g.lx=e.clientX; g.lt=e.timeStamp; g.pan=true; s=g.s-dx/(W*.86); },{passive:true});
const go=i=>{ to=near4(i,to); }, step=n=>{ to+=n; }, let_=e=>{ const g=grab; grab=null; if(g&&!opened){ if(drag>.05) open(); drag=0; } if(!g||!g.pan) return g; const f=e.timeStamp-g.lt<90?g.v:0; to=f<-.25?Math.floor(s)+1:f>.25?Math.ceil(s)-1:Math.round(s); to=clamp(to,g.to-1,g.to+1); return g; };
const under=(x,y)=>{ const mine=Object.values(items).filter(m=>m.userData.cab===cab), h=cast(x,y,mine); if(h) return h.object.name; const f=cast(x,y,[wall]); if(!f) return null; const p=f.point, cx=cabs[cab].position.x; if(Math.abs(p.x-cx)>3.4) return p.x>cx?1:-1; if(p.y<2||p.y>12.9) return null; let best=null,d=9; for(const m of mine){ const q=Math.hypot(m.userData.x+cx-p.x,m.userData.home.y+m.userData.h/2-p.y); if(q<d){ d=q; best=m.name; } } return d<2.2?best:null; };
addEventListener('pointerup',e=>{ const g=let_(e); if(!g||g.pan||g.far>9||e.target!==canvas) return; const[x,y]=local(e); if(!opened) return open(); const id=under(x,y); if(typeof id==='number') step(id); else if(id){ ring('take'); pick(id); } });
addEventListener('pointercancel',e=>let_(e)); addEventListener('keydown',e=>{ if(busy()||/INPUT|TEXTAREA|BUTTON|^A$/.test(e.target.tagName)) return; if(!opened){ if(['ArrowDown','PageDown',' ','Enter'].includes(e.key)) open(); return; } if(e.key==='ArrowRight') step(1); if(e.key==='ArrowLeft') step(-1); });
let wx=0; pin.addEventListener('wheel',e=>{ if(!opened){ e.preventDefault(); if(Math.abs(e.deltaY)+Math.abs(e.deltaX)>4) open(); return; } if(Math.abs(e.deltaX)<Math.abs(e.deltaY)) return; e.preventDefault(); if(performance.now()-wx<500) return; if(Math.abs(e.deltaX)>12){ wx=performance.now(); step(Math.sign(e.deltaX)); } },{passive:false});
root.addEventListener('click',e=>{ const j=e.target.closest('[data-jump]'); if(j) open(); });
/* 推门：手指推到一点就自己开完。开完把门撤掉，页面才能往下滑，往回滑也不会再出现门 */
const html=document.documentElement; let opened=false, opening=false, drag=0, hold=false;
const done=()=>{ opened=true; t=lastT=1; html.classList.remove('locked'); for(const g of[L,R]) if(g){ world.remove(g); g.traverse(o=>{ o.geometry?.dispose(); }); } };
const open=now=>{ if(opened) return; opening=true; if(now||calm){ t=lastT=1; html.classList.remove('locked'); if(ready) done(); } }; html.classList.add('locked');

/* 每一帧 */
function act(dt){
 const now=u.time.value-start; if(!opened&&!hold){ if(opening&&ready) t=Math.min(1,t+dt/2.5); else t=damp(t,opening?.12:Math.min(drag,ready?1:.12),9,dt); if(t>=1&&ready) done(); }
 if(lastT<.16&&t>=.16) ring('door'); lastT=t;
 const was=s; if(!(grab&&grab.pan)){ s=calm?to:damp(s,to+hint,7.5,dt); if(Math.abs(s-to-hint)<.0005) s=to+hint; } if(t<.3) to=0; const lap=Math.floor((s+.5)/N)*N; if(lap){ s-=lap; to-=lap; if(grab){ grab.s-=lap; grab.to-=lap; } u.spot.value.x-=lap*P; } sv=damp(sv,(s+lap-was)/Math.max(dt,.008),9,dt);
 const c=mod(Math.round(s)); for(let i=0;i<N;i++) if(cabs[i]) cabs[i].position.x=near4(i,s)*P; wall.position.x=s*P; wall.updateMatrixWorld(); if(c!==cab){ cab=c; ring('back',.3); turned?.(cab); }
 // 第一次开门后，柜子自己往旁边挪一点再回来，让客人知道可以左右划
 if(opened&&!hinted&&have[1]){ hinted=now; } if(typeof hinted==='number'&&!calm){ const q=(now-hinted-.7)/1.5; hint=q>0&&q<1?Math.sin(q*Math.PI)**2*.13:0; if(q>=1) hinted=true; } else hint=0;
 const touched=at&&performance.now()-atT<1600; lag.x=damp(lag.x,touched?lag.tx||0:Math.sin(now*.4)*.35,2.4,dt); lag.y=damp(lag.y,touched?lag.ty||0:0,2.4,dt);
 u.day.value=damp(u.day.value,dayTo,calm?99:5,dt); if(Math.abs(u.day.value-dayTo)<.002) u.day.value=dayTo; { const b=u.bg.value.lerpVectors(NIGHT,DAY,u.day.value); r.setClearColor(new Color().setRGB(b.x,b.y,b.z),1); }
 shoot(t); u.level.value=calm?1:ease(now/1.4);
 const a=mix(calm?.02:.028+.018*Math.sin(now*.9)*ease((now-1.6)/1.5)+.03*ease((now-1.2)/1.6),1.95,span(t,.08,.86))*(ready?1:.35); L.rotation.y=-a; R.rotation.y=a; fade.value=1-span(t,.6,.84); L.visible=R.visible=fade.value>.01; for(const g of[L,R]) g.children[0].material.depthWrite=fade.value>.5;
 const sw=mix(-4,9,clamp(((now-.6)%7)/2.8)); for(const g of[L,R]) for(const o of g.children) if(o.material.uniforms.sweep) o.material.uniforms.sweep.value=sw;
 if(ready){
  u.rise.value=span(t,.28,.98);
  for(let i=0;i<4;i++){ const far=Math.abs(near4(i,s)-s), near=1-clamp(far*1.15-.1); u.lit.value[i]=damp(u.lit.value[i],have[i]?mix(.2,1,near*near*(3-2*near)):0,9,dt); if(cabs[i]) cabs[i].visible=far<1.25&&(i===0||t>.5); }
  floor.position.x=back.position.x=motes.position.x=s*P;
  let hot=null; if(touched&&t>.9){ const h=cast(at[0],at[1],[wall]); if(h){ u.spot.value.lerp(h.point.setZ(.3),1-Math.exp(-7*dt)); if(grab&&!grab.pan) hot=under(at[0],at[1]); } } else u.spot.value.lerp(new Vector3(s*P+Math.sin(now*.5)*2.2,7.4+Math.cos(now*.37)*4,.3),1-Math.exp(-3*dt));
  u.spotI.value=.8*span(t,.6,.95); u.key.value.set((u.spot.value.x-s*P)*.4-1.5,u.spot.value.y*.4+9,7);
  // 划过去的时候，商品跟着柜子微微侧身；手指按住的那件往前走一点
  for(const id in items){ const m=items[id], d=m.userData; if(!cabs[d.cab].visible) continue; d.near=damp(d.near,hot===id?1:0,8,dt); m.material.uniforms.near.value=d.near; m.position.set(d.home.x,d.home.y,d.home.z+d.near*.35); m.rotation.y=clamp((s-near4(d.cab,s))*.5+sv*.05,-.45,.45)+Math.sin(now*.6+d.x*2+d.z)*.018; }
 }
 shade.style.transform=`scaleY(${(1-.32*span(t,.5,.95)).toFixed(3)})`;
 for(const{e,a:p}of says){ const d=t-p, o=clamp(1-(Math.abs(d)-.12)/.2)*(p===0?ease(now-1):1); e.style.opacity=o.toFixed(3); e.style.visibility=o>.02?'visible':'hidden'; e.style.transform=`translateY(${(-d*70).toFixed(1)}px)`; e.classList.toggle('live',o>.6); }
}
function draw(){ if(floor&&t<.97){ floor.visible=false; if(motes) motes.visible=false; world.scale.y=-1; u.side.value=-1; world.updateMatrixWorld(true); r.setRenderTarget(rt); r.render(scene,camera); r.setRenderTarget(null); world.scale.y=1; u.side.value=1; floor.visible=true; if(motes) motes.visible=true; } r.render(scene,camera); }
const resize=()=>{ const w=canvas.clientWidth, h=canvas.clientHeight; if(!w||!h) return; W=w; H=h; r.setPixelRatio(dpr); r.setSize(w,h,false); const a=Math.round(w*dpr), b=Math.round(h*dpr); rt.setSize(a>>1,b>>1); u.res.value.set(a,b); camera.aspect=w/h; if(motes) motes.material.uniforms.px.value=b*1.7; };
new ResizeObserver(resize).observe(canvas); let seen=true; new IntersectionObserver(e=>seen=e[0].isIntersecting).observe(canvas);
let last=0; const tick=dt=>{ u.time.value+=dt; act(dt); draw(); };
// 手机跟不上时自动降一点清晰度，保证划得顺
const loop=n=>{ if(!window.HOLD) requestAnimationFrame(loop); const raw=(n-last)/1000; last=n; if(!seen||document.hidden||busy()) return; tick(Math.min(raw,.05)); if(raw<.2&&!window.HOLD){ slow=mix(slow,raw,.05); if(slow>.026&&dpr>1.2){ dpr=Math.max(1.2,dpr-.3); slow=.016; resize(); } } };
const show=()=>{ resize(); requestAnimationFrame(n=>{ last=n; root.classList.add('shown'); loop(n); }); };
// 商品在屏幕上的位置，点进档案时图片从这里变过去
const rect=id=>{ const m=items[id]; if(!m) return null; const d=m.userData, w=d.h*d.r/2, b=canvas.getBoundingClientRect(), q=[[-w,0],[w,d.h]].map(([x,y])=>new Vector3(x,y,.1).applyMatrix4(m.matrixWorld).project(camera)); return {x:b.left+(q[0].x+1)/2*W,y:b.top+(1-q[1].y)/2*H,w:(q[1].x-q[0].x)/2*W,h:(q[1].y-q[0].y)/2*H}; };
const api={open,go,rect,tick,get opened(){return opened},get t(){return t},set t(v){t=lastT=v;if(v>=1) open(true);else hold=true},get s(){return s},set s(v){s=to=v;hinted=true},info:()=>r.info.render,items}; window.F=api; api.done=build(); return api; }
