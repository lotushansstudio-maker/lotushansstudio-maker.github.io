// 竖着的真 3D 收藏柜。底子是电脑版 Demo 2：烘焙灯光、浮雕商品、滑动推动镜头、点一件取出来。
// 手指滑动是唯一的时间轴 t：0 关门，1 开门看全景，2 Kelly，3 Triomphe，4 到 5 Chanel 转一圈，6 Daytona，7 抽屉，8 金粉聚成包
import {WebGLRenderer,Scene,Group,Mesh,Points,PerspectiveCamera,ShaderMaterial,BufferGeometry,PlaneGeometry,BufferAttribute,TextureLoader,WebGLRenderTarget,Vector2,Vector3,Raycaster,NoColorSpace,LinearSRGBColorSpace,LinearFilter,LinearMipmapLinearFilter,DoubleSide,AdditiveBlending,CustomBlending,OneFactor,OneMinusSrcAlphaFactor} from './lib/three.js';
const V=(x,y,z)=>new Vector3(x,z,-y), clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>{ t=clamp(t); return t*t*t*(t*(t*6-15)+10); }, span=(t,a,b)=>ease((t-a)/(b-a)), damp=(a,b,k,dt)=>mix(a,b,1-Math.exp(-k*dt));
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches, END=8.45;

/* 着色器里共用：七个格子的位置、每格的灯、白天从窗外斜照进来的太阳（影子是算出来的，会跟着滑动走） */
const LIGHT=`
uniform float lit[7];uniform float day,side,level,spotI,dim,fog,sunX;uniform vec3 spot,bg;
int cell(vec2 p,out vec4 b){b=vec4(-99.,99.,-99.,99.);if(p.y<2.||p.y>12.95||abs(p.x)>3.36)return -1;
 if(p.x<.35){b.xy=vec2(-3.25,.3);if(p.y<5.3){b.zw=vec2(2.05,5.25);return 0;}if(p.y<9.){b.zw=vec2(5.35,8.95);return 1;}b.zw=vec2(9.05,12.85);return 2;}
 b.xy=vec2(.4,3.25);if(p.y<4.3){b.zw=vec2(2.05,4.25);return 3;}if(p.y<7.3){b.zw=vec2(4.35,7.25);return 4;}if(p.y<9.6){b.zw=vec2(7.35,9.55);return 5;}b.zw=vec2(9.65,12.85);return 6;}
float box(vec2 q,vec4 b,float s){vec2 a=smoothstep(b.xz-s,b.xz+s,q)*(1.-smoothstep(b.yw-s,b.yw+s,q));return a.x*a.y;}
float sun(vec3 p,vec4 b){vec3 l=normalize(vec3(-.42,.62,.8));float d=max(0.,.13-p.z);vec2 q=p.xy+l.xy*d/l.z;float in_=d>.02&&b.x>-90.?box(q,b,.03+d*.035):1.;
 q=p.xy+l.xy*(.13-p.z)/l.z;q.x+=q.y*.3-sunX;q.y-=q.x*.06;vec2 g=vec2(q.x/2.5,q.y/3.7);vec2 f=abs(fract(g)-.5);float s=.012+.012*d;float w=(1.-smoothstep(.455-s,.455+s,f.x))*(1.-smoothstep(.47-s,.47+s,f.y));
 return w*step(0.,g.x)*step(g.x,2.)*in_;}
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 room(vec3 k,vec3 w,vec3 p){vec4 b;int i=cell(p.xy,b);if(p.z>.2){i=-1;b=vec4(-99.);}float on=i<0?1.:lit[i];vec3 d=p-spot;float s=exp(-dot(d,d)*.34)*spotI;
 vec3 n=k*mix(.03,1.,on)*dim*(1.+s*1.05)+k*k*s*.35;float hi=max(n.r,max(n.g,n.b));n*=1.-.3*smoothstep(.5,1.1,hi);
 vec3 a=w*mix(.9,1.,on)*mix(1.,dim,.5)*mix(vec3(.80,.79,.80),vec3(1.12,1.07,1.),sun(p,b))*(1.+s*.12);a=mix(a,bg,clamp((.6-dim)*1.35,0.,.62));
 return mix(mix(n*level,a,day),bg,fog);}`;
const VS=`varying vec2 vUv;varying vec3 vW;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;

export function mount({root,by,Look,Snd,busy}){
const canvas=root.querySelector('canvas'), pin=root.querySelector('.pin'), panel=root.querySelector('.out'), says=[...root.querySelectorAll('.say')].map(e=>({e,a:+e.dataset.at,b:+(e.dataset.to||e.dataset.at)})), rail=root.querySelector('.rail i'), shade=root.querySelector('.shade');
const r=new WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'}); r.outputColorSpace=LinearSRGBColorSpace;
const scene=new Scene(), world=new Group(), camera=new PerspectiveCamera(30,1,.1,90), loader=new TextureLoader(); scene.add(world,camera);
let dpr=Math.min(devicePixelRatio||1,2), W=1, H=1, slow=0;
const rt=new WebGLRenderTarget(2,2,{minFilter:LinearFilter,magFilter:LinearFilter});
const u={time:{value:0},side:{value:1},lit:{value:new Float32Array(7)},day:{value:Look.now==='w'?1:0},level:{value:0},spot:{value:new Vector3(0,7,0)},spotI:{value:0},dim:{value:1},fog:{value:0},sunX:{value:0},bg:{value:new Vector3()},key:{value:new Vector3(-3,14,8)},refl:{value:rt.texture},res:{value:new Vector2(1,1)}};
const NIGHT=new Vector3(.027,.008,.011), DAY=new Vector3(.902,.863,.804);

/* 贴图：先下柜门和当前外观，其余在门后面继续下载 */
const tex=f=>{ let t; const p=new Promise((ok,no)=>{ t=loader.load('film/'+f,ok,undefined,()=>no(Error(f))); }); t.colorSpace=NoColorSpace; t.minFilter=LinearMipmapLinearFilter; t.anisotropy=Math.min(8,r.capabilities.getMaxAnisotropy()); t.ready=p; return t; };
const pairs=[], first=[], rest=[];
const pair=(name,early)=>{ const now=Look.now, a=tex(`${now}_${name}.webp`), q={name,k:{value:a},w:{value:a},have:now}; (early?first:rest).push(a.ready); pairs.push(q); return q; };
let other; const both=()=>other??=Promise.all(pairs.map(q=>{ const l=q.have==='k'?'w':'k', t=tex(`${l}_${q.name}.webp`); return t.ready.then(()=>{ q[l].value=t; r.initTexture(t); }); })).catch(()=>{ other=null; });
const baked=(q,extra='')=>new ShaderMaterial({side:DoubleSide,uniforms:{...u,mk:q.k,mw:q.w},vertexShader:VS,fragmentShader:`uniform sampler2D mk,mw;varying vec2 vUv;varying vec3 vW;${LIGHT}
 void main(){if(vW.y*side<-.002)discard;vec3 c=room(texture2D(mk,vUv).rgb,texture2D(mw,vUv).rgb,vec3(vW.x,vW.y*side,vW.z));gl_FragColor=vec4(c+(hash(gl_FragCoord.xy)-.5)/200.,1.);}`});
const floorM=q=>new ShaderMaterial({uniforms:{...u,mk:q.k,mw:q.w},vertexShader:VS,fragmentShader:`uniform sampler2D mk,mw,refl;uniform vec2 res;varying vec2 vUv;varying vec3 vW;${LIGHT}
 void main(){vec3 c=room(texture2D(mk,vUv).rgb,texture2D(mw,vUv).rgb,vW);vec2 q=gl_FragCoord.xy/res;vec3 l=vec3(0.);float a=hash(gl_FragCoord.xy)*6.283;for(int i=0;i<6;i++){float f=(float(i)+.5)/6.,b=a+float(i)*2.4;l+=texture2D(refl,q+vec2(cos(b),sin(b)*2.2)*sqrt(f)*.008).rgb;}
 l/=6.;gl_FragColor=vec4(mix(c+l*.42*(1.-fog),mix(c,l,.10*(1.-fog)),day),1.);}`});
const trimM=()=>new ShaderMaterial({uniforms:{...u},vertexShader:VS,fragmentShader:`varying vec2 vUv;varying vec3 vW;${LIGHT}
 void main(){if(vW.y*side<-.002)discard;vec3 p=vec3(vW.x,vW.y*side,vW.z);vec4 b;int i=cell(p.xy-vec2(0.,.1),b);float on=i<0?.7:lit[i];float g=pow(.5+.5*sin(p.x*1.1+p.y*.8-cameraPosition.x*.9-cameraPosition.y*.7),4.);vec3 d=p-spot;float s=exp(-dot(d,d)*.3)*spotI;
 vec3 k=vec3(.70,.48,.25)*(.16+.5*on+.6*g*on+s*.5)*mix(dim,1.,.4)*level,w=vec3(.74,.58,.38)*(.8+.42*g);gl_FragColor=vec4(mix(mix(k,w,day),bg,fog),1.);}`});
const decal=(map,w,h,{c=[.93,.72,.46],d=[.42,.10,.13],parent=world}={})=>{ const m=new ShaderMaterial({transparent:true,depthWrite:false,side:DoubleSide,uniforms:{...u,map:{value:map},ck:{value:new Vector3(...c)},cd:{value:new Vector3(...d)},op:{value:1},sweep:{value:-2},off:{value:new Vector2()},rep:{value:new Vector2(1,1)}},vertexShader:VS,fragmentShader:`uniform sampler2D map;uniform vec3 ck,cd;uniform vec2 off,rep;uniform float op,sweep;varying vec2 vUv;varying vec3 vW;${LIGHT}
 void main(){if(vW.y*side<0.)discard;float k=texture2D(map,off+vUv*rep).a;float g=.74+.26*sin(vW.x*1.1+vW.y*1.3+.6);float b=exp(-pow((vW.x+vW.y*.35-sweep)*1.1,2.));vec3 d=vW-spot;float s=exp(-dot(d,d)*.3)*spotI;
 vec3 n=ck*g*(.82+b*.75+s*.35)*level,w=cd*(1.+b*.5+s*.3);gl_FragColor=vec4(mix(mix(n,w,day),bg,fog),k*op);}`}); const o=new Mesh(new PlaneGeometry(w,h),m); parent.add(o); return o; };

/* 商品：照片按浮雕鼓起来；Chanel 是实拍转圈，45 个角度 */
const blend={side:DoubleSide,transparent:true,blending:CustomBlending,blendSrc:OneFactor,blendDst:OneMinusSrcAlphaFactor}, items={};
const relief=(id,h,ratio,{depth=.2,gain=1,gloss=.35}={})=>{ const map=tex(id+'.webp'), nor=tex(id+'-n.webp'); rest.push(map.ready,nor.ready); const g=new PlaneGeometry(h*ratio,h,56,56); g.translate(0,h/2,0);
 const m=new ShaderMaterial({...blend,uniforms:{...u,map:{value:map},nor:{value:nor},depth:{value:depth},gain:{value:gain},gloss:{value:gloss},lift:{value:0}},
  vertexShader:`uniform sampler2D nor;uniform float depth;varying vec2 vUv;varying vec3 vW,vX,vY,vZ;void main(){vUv=uv;vec3 p=position;p.z+=texture2D(nor,uv).b*depth;vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;vX=normalize((modelMatrix*vec4(1.,0.,0.,0.)).xyz);vY=normalize((modelMatrix*vec4(0.,1.,0.,0.)).xyz);vZ=normalize((modelMatrix*vec4(0.,0.,1.,0.)).xyz);gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`uniform sampler2D map,nor;uniform vec3 key;uniform float gain,gloss,lift;varying vec2 vUv;varying vec3 vW,vX,vY,vZ;${LIGHT}
  vec3 tone(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  void main(){vec4 t=texture2D(map,vUv);if(t.a<.02||vW.y*side<-.002)discard;if(side<0.&&t.a<.5)discard;vec2 q=texture2D(nor,vUv).rg*2.-1.;vec3 N=normalize(vX*q.x*1.5+vY*q.y*1.5+vZ),P=vec3(vW.x,vW.y*side,vW.z);if(side<0.)N.y=-N.y;
  vec4 b;int i=cell(P.xy,b);float on=i<0?1.:lit[i];on=mix(mix(on,1.,clamp((P.z-.13)*1.2,0.,1.)),1.,lift);vec3 E=normalize(cameraPosition-P),a=pow(t.rgb,vec3(2.4))*gain,L=normalize(mix(key,cameraPosition+vec3(-2.,2.6,.6),lift)-P),F=normalize(vec3(5.,P.y-3.,7.)-P);float d=max(dot(N,L)*.82+.18,0.),f=max(dot(N,F),0.);
  float s=pow(max(dot(N,normalize(L+E)),0.),42.)*gloss,s2=pow(max(dot(N,normalize(F+E)),0.),26.)*gloss*.6;vec3 kc=vec3(1.,.87,.72),fc=vec3(1.,.6,.5),e=P-spot;float sp=exp(-dot(e,e)*.34)*spotI,m=mix(dim,1.,lift);
  vec3 n=(a*(.1+kc*d*(m+sp*.62)*(1.4+lift*.9)+fc*f*.22*m)+(kc*s*(m+sp)+fc*s2*.4*m)*(.25+a*1.4))*mix(.04,1.,on);
  float su=mix(sun(P,b),.75,lift);vec3 w=a*(.5+.62*d+su*.42)+vec3(1.,.96,.9)*(s*.5+s2*.25)*(.3+a);
  vec3 c=mix(pow(tone(n*mix(level,1.,lift)),vec3(1./2.2)),pow(tone(w),vec3(1./2.2)),day);c=mix(c,bg,max(fog,day*clamp((.6-dim)*1.35,0.,.62))*(1.-lift));float al=side<0.?1.:t.a;gl_FragColor=vec4(c*al,al);}`});
 const o=new Mesh(g,m); o.name=id; o.frustumCulled=false; return o; };
const turnTex=tex('turn.webp'); rest.push(turnTex.ready); const FW=560, FH=490, FN=45;
const turner=(w,flat=0)=>{ const h=w*FH/FW, g=new PlaneGeometry(w,h); g.translate(0,h/2,0); const m=new ShaderMaterial({...blend,uniforms:{...u,map:{value:turnTex},fr:{value:0},op:{value:1},lift:{value:flat}},vertexShader:VS,fragmentShader:`uniform sampler2D map;uniform float fr,op,lift;varying vec2 vUv;varying vec3 vW;${LIGHT}
  void main(){if(vW.y*side<-.002)discard;float f=mod(floor(fr+.5),45.);vec2 q=(vec2(mod(f,7.),6.-floor(f/7.))+clamp(vUv,.003,.997))/7.;vec4 t=texture2D(map,q);if(t.a<.02)discard;if(side<0.&&t.a<.5)discard;
  vec3 P=vec3(vW.x,vW.y*side,vW.z);vec4 b;int i=cell(P.xy,b);float on=mix(i<0?1.:lit[i],1.,lift);vec3 e=P-spot;float sp=exp(-dot(e,e)*.3)*spotI,m=mix(dim,1.,lift);
  vec3 n=pow(t.rgb,vec3(1.06))*(vec3(1.2,1.1,1.)*m*(1.+lift*.45)+sp*.5)*mix(.05,1.,on)*mix(level,1.,lift),w=pow(t.rgb,vec3(1.))*(1.08+.2*sun(P,b)*(1.-lift));vec3 c=mix(mix(n,w,day),bg,max(fog,day*clamp((.6-dim)*1.35,0.,.62))*(1.-lift));float al=(side<0.?1.:t.a)*op;gl_FragColor=vec4(min(c,1.)*al,al);}`});
 const o=new Mesh(g,m); o.frustumCulled=false; return o; };

let drawer, L, R, floor, motes, gold, held, ready=false, open=0;
const put=(m,pos,o={},parent=world)=>{ parent.add(m); m.position.copy(V(...pos)); m.userData={home:m.position.clone(),k:0,parent,rx:0,h:m.geometry.parameters.height,w:m.geometry.parameters.width,...o}; m.rotation.x=m.userData.rx; items[m.name]=m; return m; };
async function build(){
 const d=await fetch('film/geo.json').then(x=>{ if(!x.ok) throw Error('geo'); return x.json(); }), geo={};
 for(const k in d){ const g=new BufferGeometry(); g.setAttribute('position',new BufferAttribute(new Float32Array(d[k].p),3)); g.setAttribute('uv',new BufferAttribute(new Float32Array(d[k].u),2)); g.setIndex(d[k].i); geo[k]=g; }
 const add=(g,m,p=world)=>{ const o=new Mesh(g,m); p.add(o); return o; };
 const seal=tex('seal.png'), dot=tex('dot.png'); first.push(seal.ready,dot.ready);
 const door=(n,s)=>{ const p=new Group(); p.position.set(s*3.4,0,.3); world.add(p); const m=add(geo[n],baked(pair(n,true)),p); m.position.set(-s*3.4,0,-40);
  const face=(map,w,h,x,y)=>{ const q=decal(map,w,h,{parent:p}); q.position.set(x-s*3.4,y,.068); return q; }, q=face(seal,1.5,3,s*.75,7.35); q.material.uniforms.rep.value.set(.5,1); q.material.uniforms.off.value.set(s<0?0:.5,0);
  const e=.022; for(const[w,h,x,y]of[[e,12.1,s*3.1,6.6],[2.75,e,s*1.725,12.65],[2.75,e,s*1.725,.55],[e,3.55,s*.35,10.875],[e,5.05,s*.35,3.075],[e*1.5,13.2,s*.02,6.6]]) face(dot,w,h,x,y); return p; };
 L=door('doorL',-1); R=door('doorR',1);
 await Promise.all(first); // 柜门好了就先给客人看
 add(geo.body,baked(pair('body'))); add(geo.back,baked(pair('back'))); add(geo.trim,trimM()); floor=add(geo.floor,floorM(pair('floor'))); floor.renderOrder=-2;
 drawer=new Group(); world.add(drawer); add(geo.drawer,baked(pair('drawer')),drawer); add(geo.dtrim,trimM(),drawer);
 const l=-1.475, c=1.825;
 put(relief('kelly',2.75,.925,{gain:1.5,gloss:.6}),[l,.42,9.06],{at:2,cell:2}); put(relief('noe',2.6,.989,{depth:.24}),[l,.42,2.06],{cell:0});
 put(relief('lady',2.35,.781,{gain:.85}),[c,.42,9.66],{cell:6}); put(relief('triomphe',1.36,1.555,{gain:1.05}),[c,.42,7.36],{at:3,cell:5});
 put(relief('birkin',1.98,.933,{gain:.68}),[c,.42,2.06],{cell:3}); put(relief('daytona',2.05,.558,{gloss:.6,depth:.14}),[c,.5,4.72],{at:6,cell:4});
 const real=turner(3.75); real.name='real'; put(real,[l,.42,4.45],{at:4.5,cell:1,turn:1});
 for(const[id,h,ra,dx,y]of[['alhambra',1.3,1.033,-.86,-1.36],['serpenti',1.18,.901,.82,-1.42],['bzero',.56,.902,.02,-1.72],['earring',.4,1.015,.06,-.86]]){ const s=decal(tex(id+'.webp'),h*ra,h,{parent:drawer,c:[0,0,0],d:[.12,.01,.015]}); s.material.uniforms.op.value=.45; s.rotation.x=-Math.PI/2; s.position.copy(V(l+dx+.04,y+h/2-.05,1.215)); put(relief(id,h,ra,{gloss:.7,depth:.07,gain:1}),[l+dx,y,1.235],{rx:-1.5,shadow:s,jewel:1},drawer); }
 { const n=60, p=new Float32Array(n*3), s=new Float32Array(n); for(let i=0;i<n;i++){ p[i*3]=(Math.random()-.5)*9; p[i*3+1]=Math.random()*15; p[i*3+2]=Math.random()*7+.5; s[i]=Math.random(); } const g=new BufferGeometry(); g.setAttribute('position',new BufferAttribute(p,3)); g.setAttribute('s',new BufferAttribute(s,1));
  motes=new Points(g,new ShaderMaterial({transparent:true,depthWrite:false,blending:AdditiveBlending,uniforms:{...u,px:{value:1}},vertexShader:`attribute float s;uniform float time,px;varying float a;void main(){vec3 p=position;p.y=mod(p.y+time*(.03+s*.05),15.);p.x+=sin(time*.2+s*40.)*.3;vec4 v=viewMatrix*vec4(p,1.);a=(.25+.75*s)*(.5+.5*sin(time*(.4+s)+s*90.))*smoothstep(1.,3.,-v.z);gl_PointSize=min(px*(.014+.02*s)/-v.z,8.);gl_Position=projectionMatrix*v;}`,fragmentShader:`uniform float level,day,fog;varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.,.78,.5)*smoothstep(.5,0.,d)*a*.5*level*(1.-day*.75)*(1.-fog),1.);}`})); motes.frustumCulled=false; scene.add(motes); }
 await Promise.all(rest);
 /* 金粉：从实拍的包上取点，滑动时从抽屉里升起来，聚成这只包 */
 { const im=turnTex.image, cv=document.createElement('canvas'); cv.width=FW; cv.height=FH; const x=cv.getContext('2d',{willReadFrequently:true}); x.drawImage(im,0,0,FW,FH,0,0,FW,FH); const px=x.getImageData(0,0,FW,FH).data, N=14000, P=new Float32Array(N*3), C=new Float32Array(N*3), S=new Float32Array(N*4); let i=0, guard=0;
  while(i<N&&guard++<9e5){ const a=Math.random()*FW|0, b=Math.random()*FH|0, o=(b*FW+a)*4; if(px[o+3]<215) continue; const lum=(px[o]+px[o+1]+px[o+2])/765; if(Math.random()>.35+lum*2) continue; P[i*3]=a/FW-.5; P[i*3+1]=(1-b/FH)*FH/FW; P[i*3+2]=0; C.set([px[o]/255,px[o+1]/255,px[o+2]/255],i*3); S.set([Math.random(),Math.random(),Math.random(),lum],i*4); i++; }
  const g=new BufferGeometry(); g.setAttribute('position',new BufferAttribute(P,3)); g.setAttribute('c',new BufferAttribute(C,3)); g.setAttribute('s',new BufferAttribute(S,4));
  gold=new Points(g,new ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,uniforms:{...u,p:{value:0},op:{value:1},px:{value:1},size:{value:1}},vertexShader:`attribute vec3 c;attribute vec4 s;uniform float p,time,px,size;varying vec3 vC;varying float vA;varying float vG;
   void main(){float d=s.x*.42,k=clamp((p-d)/(1.-.42),0.,1.);k=k*k*(3.-2.*k);vec3 to=position*size;float an=s.y*6.283+k*3.4+time*.12,ra=(1.-k)*(.18+.5*s.z)*size;vec3 from=vec3(position.x*.9*size,(-.62+s.z*.35)*size,0.);vec3 q=mix(from,to,k);q.x+=cos(an)*ra;q.y+=sin(an)*ra*.42+sin(k*3.1416)*.12*size;q.z+=sin(an)*ra*.5;q.xy+=vec2(sin(time*1.7+s.y*50.),cos(time*1.3+s.z*60.))*.0022*size;
   vG=1.-smoothstep(.8,1.,k)*.55;vC=c;vA=smoothstep(0.,.08,p-d*.5)*(.55+.45*sin(time*2.+s.y*80.));gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);gl_PointSize=px*(1.5+s.z*1.9+(1.-k)*s.y*1.8);}`,
   fragmentShader:`uniform float op,day;varying vec3 vC;varying float vA,vG;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.15,d)*vA*op;vec3 g=mix(vec3(1.,.80,.50),vec3(.58,.36,.12),day);gl_FragColor=vec4(mix(vC*1.3,g,vG),a);}`})); gold.frustumCulled=false; gold.visible=false; camera.add(gold);
  held=turner(1,1); held.visible=false; held.renderOrder=8; held.material.depthTest=false; gold.renderOrder=9; camera.add(held); }
 r.compile(scene,camera); ready=true; root.classList.add('ready');
}

/* 镜头：每一站写明位置、看向哪里、画面至少要装下多宽多高 */
const K=(pos,aim,w,h)=>({pos:V(...pos),aim:V(...aim),w,h});
const KEYS=[K([0,-17,6.6],[0,-.3,6.75],5.1,9.4),K([0,-19,6.6],[0,0,5.75],7.15,15.2),K([.5,-9,10.7],[-1.3,-.4,9.65],3.9,6.8),K([-.6,-7.6,8.7],[1.75,-.4,7.45],3.5,6.2),K([-2.9,-8.4,7.9],[-1.4,-.4,5.9],3.7,6.6),K([.1,-8.4,7.5],[-1.5,-.4,5.9],3.7,6.6),K([.2,-7,5.7],[1.75,-.4,5.0],3.1,5.6),K([-1.35,-3.7,8.3],[-1.46,-1.42,1],3.75,5.4),K([-1.35,-3.6,8.6],[-1.46,-1.42,1.2],3.75,5.4),K([-1.35,-3.6,8.6],[-1.46,-1.42,1.2],3.75,5.4)];
const view={pos:new Vector3(),aim:new Vector3(),vh:10,dist:10}, lag=new Vector2(), tmp=new Vector3(), fwd=new Vector3(), right=new Vector3(), up=new Vector3();
const shoot=t=>{ const i=Math.min(KEYS.length-2,Math.floor(t)), k=span(t-i,.12,.88), a=KEYS[i], b=KEYS[i+1], vh=q=>Math.max(q.h,q.w*H/W); view.pos.lerpVectors(a.pos,b.pos,k); view.aim.lerpVectors(a.aim,b.aim,k); view.vh=mix(vh(a),vh(b),k); };
const aimCamera=q=>{ const d=view.pos.distanceTo(view.aim); view.dist=d; camera.position.copy(view.pos); camera.lookAt(view.aim); camera.translateX(lag.x*d*.05*q); camera.translateY(lag.y*d*.025*q); if(camera.position.y<.3) camera.position.y=.3; camera.lookAt(view.aim); camera.fov=2*Math.atan(view.vh/2/d)*180/Math.PI; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); };

/* 声音：沿用电脑版的五个音 */
const snd={ctx:null,buf:{}}; const wake=async()=>{ if(snd.ctx){ if(snd.ctx.state!=='running') snd.ctx.resume().catch(()=>{}); return; } const C=window.AudioContext||window.webkitAudioContext; if(!C) return; snd.ctx=new C(); const {SOUNDS}=await import('./sounds.js'); for(const n in SOUNDS) snd.buf[n]=snd.ctx.decodeAudioData(Uint8Array.from(atob(SOUNDS[n]),c=>c.charCodeAt(0)).buffer).catch(()=>null); };
for(const e of['pointerup','touchend','keydown']) addEventListener(e,wake,{passive:true,capture:true});
const ring=async n=>{ if(document.hidden||snd.ctx?.state!=='running') return; const at=Date.now(), b=await snd.buf[n]; if(!b||Date.now()-at>300) return; const s=snd.ctx.createBufferSource(), g=snd.ctx.createGain(); g.gain.value=.6; s.buffer=b; s.connect(g).connect(snd.ctx.destination); s.start(); };

/* 手指：滑动时光也跟着手指走；横着拖，取出来的商品会转 */
let at=null, atT=0, grab=null, out=null, outK=0, outY=0, yaw=0, vy=0, pitch=0, t=0, lastT=0, vel=0, swing=0, sv=0, start=0;
const wall=new Mesh(new PlaneGeometry(9,16),new ShaderMaterial({visible:false})), ray=new Raycaster(); wall.position.set(0,7,-.5); wall.updateMatrixWorld();
const local=e=>{ const b=canvas.getBoundingClientRect(); return [e.clientX-b.left,e.clientY-b.top]; }, cast=(x,y,l)=>{ ray.setFromCamera(new Vector2(x/W*2-1,1-y/H*2),camera); return ray.intersectObjects(l,false)[0]; };
const point=e=>{ at=local(e); atT=performance.now(); lag.tx=clamp(at[0]/W*2-1,-1,1); lag.ty=clamp(1-at[1]/H*2,-1,1); };
pin.addEventListener('touchstart',e=>point(e.touches[0]),{passive:true}); pin.addEventListener('touchmove',e=>point(e.touches[0]),{passive:true}); pin.addEventListener('pointermove',e=>{ if(e.pointerType!=='touch') point(e); },{passive:true});
let px=0, py=0, far=0; canvas.addEventListener('pointerdown',e=>{ grab=1; px=e.clientX; py=e.clientY; far=0; if(e.pointerType==='mouse') canvas.setPointerCapture(e.pointerId); });
addEventListener('pointermove',e=>{ if(!grab) return; const dx=e.clientX-px, dy=e.clientY-py; px=e.clientX; py=e.clientY; far+=Math.abs(dx)+Math.abs(dy); if(out||t>7.6||(t>3.6&&t<5.4)){ yaw+=dx*.0085; vy=dx*.42; pitch=clamp(pitch+dy*.003,-.25,.25); } },{passive:true});
const usable=m=>m.userData.jewel?t>6.75&&t<7.45:t>.7&&t<6.5;
const under=(x,y)=>{ const h=cast(x,y,Object.values(items).filter(usable)); if(h) return h.object.name; if(t>.7&&t<6.5){ const f=cast(x,y,[wall]); if(f){ const {x:a,y:b}=f.point; if(b>2&&b<12.9&&Math.abs(a)<3.3) return a<.35?(b<5.3?'noe':b<9?'real':'kelly'):(b<4.3?'birkin':b<7.3?'daytona':b<9.6?'triomphe':'lady'); } } return null; };
addEventListener('pointerup',e=>{ if(!grab) return; grab=null; if(far>9||e.target!==canvas) return; const[x,y]=local(e); if(out){ if(!cast(x,y,[items[out]])) back(); } else if(t<.45) jump(1); else { const id=under(x,y); if(id) take(id); } }); addEventListener('pointercancel',()=>grab=null);
const all=()=>Object.keys(items);
const card=id=>{ const p=by[id]; panel.querySelector('h2').textContent=p.name; panel.querySelector('p').textContent=p.desc; const w=panel.querySelector('.wear'); w.hidden=!p.w; w.href='#try-'+id; panel.querySelector('.more').href='#p-'+id; };
function take(id){ if(!items[id]) return; const from=out; ring('take'); out=id; if(!from) outY=scrollY; yaw=items[id].userData.turn?0:-.5; vy=.5; pitch=0; card(id); panel.classList.add('on'); panel.inert=false; root.classList.add('taken'); }
function back(){ if(!out) return; ring('back'); out=null; yaw=vy=0; panel.classList.remove('on'); panel.inert=true; root.classList.remove('taken'); }
panel.querySelector('.close').onclick=back; panel.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{ const a=all().filter(i=>!!items[i].userData.jewel===!!items[out].userData.jewel); take(a[(a.indexOf(out)+ +b.dataset.step+a.length)%a.length]); });
root.addEventListener('click',e=>{ const b=e.target.closest('[data-take]'); if(b) take(b.dataset.take); const j=e.target.closest('[data-jump]'); if(j) jump(+j.dataset.jump); });
addEventListener('scroll',()=>{ if(out&&Math.abs(scrollY-outY)>H*.14) back(); },{passive:true}); addEventListener('keydown',e=>{ if(out&&e.key==='Escape') back(); });
const range=()=>root.offsetHeight-pin.offsetHeight, progress=()=>clamp(-root.getBoundingClientRect().top/range())*END;
const jump=(v,smooth=!calm)=>scrollTo({top:root.offsetTop+range()*v/END,behavior:smooth?'smooth':'auto'});

/* 每一帧 */
const ORDER=[5,3,0,6,4,2,1]; // 灯亮的先后：从上到下，左右交替
function act(dt){
 const now=u.time.value-start, goal=ready?progress():Math.min(progress(),.12), was=t; t=calm?goal:damp(t,goal,7,dt); if(Math.abs(goal-t)<.0004) t=goal; vel=damp(vel,(t-was)/Math.max(dt,.008),8,dt);
 // 包提手的摆动：滑得快，晃得大
 sv+=(-swing*46-sv*5.5-vel*1.7)*dt; swing=clamp(swing+sv*dt,-.2,.2);
 if(lastT<.16&&t>=.16&&t<1) ring('door'); if(lastT<6.35&&t>=6.35&&t<7) ring('drawer'); if(lastT<7.55&&t>=7.55) Snd.dust?.(1); lastT=t;
 const touched=at&&performance.now()-atT<1600; lag.x=damp(lag.x,touched?lag.tx||0:Math.sin(now*.4)*.35,2.4,dt); lag.y=damp(lag.y,touched?lag.ty||0:0,2.4,dt);
 shoot(t); aimCamera(out?.2:t>6.5?.35:1);
 u.day.value=damp(u.day.value,Look.now==='w'?1:0,calm?99:5,dt); if(Math.abs(u.day.value-(Look.now==='w'?1:0))<.002) u.day.value=Look.now==='w'?1:0;
 u.bg.value.lerpVectors(NIGHT,DAY,u.day.value);
 u.level.value=calm?1:ease(now/1.4); u.sunX.value=-1.3+t*.28+.95*Math.sin(t*2.1)+Math.sin(now*.15)*.18;
 // 门
 const a=mix(calm?.02:.028+.018*Math.sin(now*.9)*ease((now-1.6)/1.5)+.03*ease((now-1.2)/1.6),1.95,span(t,.1,.9))*(ready?1:.35); L.rotation.y=-a; R.rotation.y=a; L.visible=R.visible=t<1.8;
 const sw=mix(-4,9,clamp(((now-.6)%7)/2.8)); for(const g of[L,R]) for(const o of g.children) if(o.material.uniforms.sweep) o.material.uniforms.sweep.value=sw;
 outK=damp(outK,out?1:0,calm?99:4,dt);
 if(ready){
  const near=span(t,1.35,1.9)*(1-span(t,6.4,6.8)), show=span(t,.45,.95);
  let fid=null; for(const id in items){ const d=items[id].userData; if(d.at!=null){ const h=d.turn?.9:.5; if(Math.abs(t-d.at)<h&&t>1.5) fid=id; } }
  for(let i=0;i<7;i++){ const on=mix(.16,1,span(t,.34+ORDER[i]*.075,.5+ORDER[i]*.075)), f=fid&&items[fid].userData.cell===i?1:mix(1,.22,near); u.lit.value[i]=damp(u.lit.value[i],on*f*(1-.1*Math.max(0,Math.sin(now*31+i*9))*(1-span(t,.4+ORDER[i]*.075,.62+ORDER[i]*.075))*(t>.34+ORDER[i]*.075?4:0)),12,dt); }
  // 光：手指碰着屏幕就跟手指，松开后回到这一站的主角
  let to=null; if(touched&&!out){ const h=cast(at[0],at[1],[wall]); if(h) to=h.point.setZ(.3); } if(t>6.6&&t<7.6) to=touched&&!out?tmp.set(-1.46+lag.x*1.3,1.5,1.1-lag.y*1.4):tmp.set(-1.46+Math.sin(now*.8)*.9,1.5,1.2);
  if(!to){ if(fid){ const h=items[fid].userData.home; to=tmp.set(h.x+.3,h.y+1.3,.6); } else to=tmp.set(Math.sin(now*.5)*2.2,6.6+Math.cos(now*.37)*4,.3); }
  u.spot.value.lerp(to,1-Math.exp(-7*dt)); u.spotI.value=1.15*show*(1-outK); u.dim.value=mix(mix(1,mix(.9,.66,span(t,1.2,1.8)),show),.14,outK); u.key.value.set(u.spot.value.x*.5-1.5,u.spot.value.y+4,7);
  const fogT=span(t,7.22,7.62); u.fog.value=fogT;
  drawer.position.z=-1.9*(1-span(t,6.3,6.95));
  camera.getWorldDirection(fwd); right.setFromMatrixColumn(camera.matrixWorld,0); up.setFromMatrixColumn(camera.matrixWorld,1);
  if(!grab){ yaw+=vy*dt; vy*=Math.exp(-2.2*dt); if(!(out&&items[out].userData.turn)&&t<7.6) yaw=damp(yaw,out?Math.sin(now*.6)*.28:0,out?.9:2.5,dt); pitch=damp(pitch,0,1.5,dt); }
  const y0=clamp(yaw,-.8,.8), tan=view.vh/2/view.dist;
  let j=0; for(const id in items){ const m=items[id], d=m.userData; d.k=damp(d.k,out===id?1:0,calm?99:out===id?4:5,dt); if(d.k<.0015&&out!==id) d.k=0; const e=d.k*d.k*(3-2*d.k);
   // 滑到谁，谁就从格子里走出来，边走边转身
   let hx=d.home.x, hy=d.home.y, hz=d.home.z, ry=0, rx=d.rx, rz=0;
   if(d.at!=null){ const q=t-d.at, w=1-clamp((Math.abs(q)-(d.turn?.5:.12))/.42), s=w*w*(3-2*w)*span(t,1.4,1.8); hz+=s*(d.turn?.75:1.0); hy+=s*(d.turn?.55:.05); if(!d.turn){ ry=clamp(-q*1.5,-.62,.62)*s+Math.sin(now*.8)*.05*s; rz=swing*.5*s; } }
   if(d.jewel){ const i=j++, s=span(t,6.72+i*.07,7.08+i*.07), g=1-span(t,7.2,7.55); hz+=drawer.position.z; hy+=s*(.42+.07*Math.sin(now*1.1+i*2))+span(t,7.18,7.6)*(1.1+i*.3); rx=mix(d.rx,-.92,s); ry=Math.sin(now*.7+i*1.7)*.22*s; m.visible=t>6.2||d.k>0; d.shadow.visible=t>6.2&&d.k<.05; d.shadow.material.uniforms.op.value=mix(.5,.2,s)*g; }
   else m.visible=fogT<.99||d.k>0;
   if(m.parent!==world) world.add(m); m.renderOrder=d.k?9:0; m.material.depthTest=e<.12; m.material.uniforms.lift.value=e; m.rotation.order='YXZ';
   if(d.turn) m.material.uniforms.fr.value=((Math.round(mix(span01(t,4.04,4.96)*45+yaw*7,yaw*7,e))%45)+45)%45;
   if(!d.k){ m.position.set(hx,hy,hz); m.rotation.set(rx,ry,rz); m.scale.setScalar(1); continue; }
   const D=2.6, vh=2*D*tan, vw=vh*W/H, fit=Math.min(.42*vh/d.h,(d.turn?1.12:.74)*vw/d.w), ty=vh*.13-d.h*fit/2; tmp.copy(camera.position).addScaledVector(fwd,D).addScaledVector(up,ty); 
   m.position.set(mix(hx,tmp.x,e),mix(hy,tmp.y,e)+Math.sin(e*Math.PI)*.15,mix(hz,tmp.z,e)); m.scale.setScalar(mix(1,fit,e)); const cy=Math.atan2(-fwd.x,-fwd.z), cx=Math.asin(clamp(fwd.y,-1,1)); m.rotation.set(mix(rx,cx+pitch,e),mix(ry,cy+(d.turn?0:y0),e),mix(rz,swing*.6,e)); }
  // 金粉
  const p=clamp((t-7.3)/.72), D=5, vh=2*D*tan, vw=vh*W/H, size=Math.min(vw*1.16,vh*.62), on=t>7.28; gold.visible=on; held.visible=on&&p>.85; if(on){ const f=smooth((p-.86)/.14), hy=-vh*.02-size*FH/FW*.42, gu=gold.material.uniforms; gu.p.value=p; gu.size.value=size; gu.px.value=dpr; gu.op.value=1-f*.86; gold.position.set(0,hy,-D); const top=size*FH/FW*.86, s=(swing*.9+Math.sin(now*1.1)*.02)*f; held.scale.setScalar(size); held.rotation.z=s; held.position.set(Math.sin(s)*top,hy+top-Math.cos(s)*top,-D); held.material.uniforms.op.value=f; held.material.uniforms.fr.value=((Math.round(yaw*7)%45)+45)%45; if(Math.abs(yaw)>.12) gu.op.value*=.0; }
 }
 for(const{e,a:p,b:q}of says){ const d=t<p?t-p:t>q?t-q:0, o=clamp(1-(Math.abs(d)-.16)/.2)*(p===0?ease((now-1)/1):1)*(1-outK); e.style.opacity=o.toFixed(3); e.style.visibility=o>.02?'visible':'hidden'; e.style.transform=`translateY(${(-d*70).toFixed(1)}px)`; e.classList.toggle('live',o>.6); }
 shade.style.transform=`scaleY(${(1-.28*span(t,.5,.9)*(1-span(t,1.1,1.7))*(1-outK)).toFixed(3)})`; if(rail) rail.style.transform=`scaleY(${(t/END).toFixed(4)})`; root.classList.toggle('moved',t>.12);
}
const span01=(t,a,b)=>clamp((t-a)/(b-a)), smooth=x=>{ x=clamp(x); return x*x*(3-2*x); };
function draw(){ if(floor&&t<1.9){ floor.visible=false; if(motes) motes.visible=false; world.scale.y=-1; u.side.value=-1; world.updateMatrixWorld(true); r.setRenderTarget(rt); r.render(scene,camera); r.setRenderTarget(null); world.scale.y=1; u.side.value=1; floor.visible=true; if(motes) motes.visible=true; } r.setClearColor((Math.round(u.bg.value.x*255)<<16)|(Math.round(u.bg.value.y*255)<<8)|Math.round(u.bg.value.z*255),1); r.render(scene,camera); }
const resize=()=>{ const w=canvas.clientWidth, h=canvas.clientHeight; if(!w||!h) return; W=w; H=h; r.setPixelRatio(dpr); r.setSize(w,h,false); const a=Math.round(w*dpr), b=Math.round(h*dpr); rt.setSize(a>>1,b>>1); u.res.value.set(a,b); camera.aspect=w/h; if(motes) motes.material.uniforms.px.value=b*1.7; };
new ResizeObserver(resize).observe(canvas); let seen=true; new IntersectionObserver(e=>seen=e[0].isIntersecting).observe(canvas);
let last=0; const tick=dt=>{ u.time.value+=dt; act(dt); draw(); };
const loop=n=>{ if(!window.HOLD) requestAnimationFrame(loop); const raw=(n-last)/1000; last=n; if(!seen||document.hidden||busy()) return; tick(Math.min(raw,.05)); if(raw<.2&&!window.HOLD){ slow=slow*.96+(raw>.024?.04:0); if(slow>.6&&dpr>1){ dpr=Math.max(1,dpr*.82); slow=0; resize(); } } };
Look.on(()=>both()); 
const done=build().then(()=>{ if(!navigator.connection?.saveData) setTimeout(both,2500); });
Promise.all(first).then(()=>{}); (async()=>{ while(!R) await new Promise(f=>setTimeout(f,16)); await Promise.all(first); resize(); t=lastT=0; requestAnimationFrame(n=>{ last=n; root.classList.add('shown'); loop(n); }); })();
window.F={tick,take,back,jump,get t(){return t},set t(v){t=v},info:()=>r.info.render,get dpr(){return dpr}};
return {done,jump,back,take};
}
