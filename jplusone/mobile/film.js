// 真 3D 收藏柜：手指往下滑，镜头一路跟着走。推门，看包柜（左右划，循环），柜子自己的抽屉拉出来是珠宝，镜头探进去一件一件看，再移到旁边那格抽屉，里面是摇表器和手表。灯光和影子在 Blender 里烘焙好，商品按浮雕鼓起来
// t 是走到哪一步（0 关门，1 包柜，2 拉开抽屉，3 探进抽屉看完，4 旁边的手表抽屉），s 是停在第几个柜子（4 个位置放两个柜子各两份，两边才能一直划）
import {WebGLRenderer,Color,Scene,Group,Mesh,Points,PerspectiveCamera,ShaderMaterial,BufferGeometry,PlaneGeometry,BufferAttribute,TextureLoader,WebGLRenderTarget,Vector2,Vector3,Raycaster,NoColorSpace,LinearSRGBColorSpace,LinearFilter,LinearMipmapLinearFilter,DoubleSide,AdditiveBlending,CustomBlending,OneFactor,OneMinusSrcAlphaFactor} from './lib/three.js';
const V=(x,y,z)=>new Vector3(x,z,-y), clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>{ t=clamp(t); return t*t*t*(t*(t*6-15)+10); }, span=(t,a,b)=>ease((t-a)/(b-a)), damp=(a,b,k,dt)=>mix(a,b,1-Math.exp(-k*dt));
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches, P=6.8, N=4, ZD=1.25, DX=1.65, HW=ZD+.36, OUT=7.87, mod=x=>((x%N)+N)%N, near4=(i,x)=>i+N*Math.round((x-i)/N);

/* 每个柜子一盏总灯；第一个柜子开门时从上往下亮 */
const LIGHT=`
uniform float lit[4];uniform float wl[7];uniform vec2 dr[7];uniform float wo,ux,rf,wg;bool inW(vec3 p){return wo>.5&&abs(p.x-ux)<1.45&&p.y>1.29&&p.y<2.1&&p.z<2.95;}uniform float side,level,spotI,rise,day;uniform vec3 spot,bg;
float lamp(vec3 p){if(inW(p)){vec2 q=vec2(p.x-ux,p.z);float v=.2;for(int i=0;i<7;i++){float R=i==3?.95:.44;v=max(v,wl[i]*(1.-smoothstep(R,R*2.3,length(q-dr[i]))));}return v;}if(p.z>.2||p.y>13.1)return 1.;float c=mod(floor(p.x/${P.toFixed(1)}+.5)+.01,4.);float on=lit[int(c)];if(c<.5)on*=smoothstep(0.,1.,rise*2.6-(12.9-p.y)*.147);return on;}
uniform float foc,fx;float fo(vec3 p){vec2 q=abs(vec2(p.x-fx,p.z-1.2))-vec2(.80,.95);float d=length(max(q,0.));return (1.-smoothstep(.0,.50,d))*smoothstep(1.0,1.2,p.y)*(1.-smoothstep(1.86,1.98,p.y));}vec3 dim(vec3 c,vec3 p){float s=fo(p);return mix(c,mix(c*mix(vec3(.06),vec3(.74,.70,.64),day),c*mix(1.15,1.02,day),s),foc);}
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 room(vec3 k,vec3 w,vec3 p){k*=mix(vec3(1.),vec3(.62,.48,.62),smoothstep(.10,.34,k.r-k.g));float on=lamp(p);vec3 d=p-spot;float s=exp(-dot(d,d)*.34)*spotI;
 vec3 n=k*mix(.05,1.,on)*(1.+s*.8)+k*k*s*.3;float hi=max(n.r,max(n.g,n.b));n*=(1.-.3*smoothstep(.5,1.1,hi))*level;
 if(inW(p)){if(w.r-w.g<.09)w=max(w,vec3(.46,.39,.32));}else if(p.z<.2)w=max(w,vec3(.40,.33,.26));else if(w.r-w.g<.09)w=max(w,vec3(.60,.55,.48));vec3 a=mix(bg,w*mix(.86,1.,on)*(1.+s*.1),level);return mix(n,a,day);}`;
const VS=`varying vec2 vUv;varying vec3 vW;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;

// 摇表器一大三小，最后一个是放主表的大表仓：左右，高低，半径，转多快（正负是方向）
const DRUM=[[-0.9007, 6.94, 0.335, 0.17], [0.0, 7.46, 0.335, 0.17], [0.9007, 6.94, 0.335, 0.17], [0, 6.42, 0.64, 0.13], [-0.9007, 5.9, 0.335, 0.17], [0.0, 5.38, 0.335, 0.17], [0.9007, 5.9, 0.335, 0.17]];
const NIGHT=new Vector3(.027,.008,.011), DAY=new Vector3(.902,.863,.804);
export function mount({chose,root,Look,Snd,busy,pick,turned}){
const canvas=root.querySelector('canvas'), shade=root.querySelector('.shade'), pin=root.querySelector('.pin'), says=[...root.querySelectorAll('.say')].map(e=>({e,a:+e.dataset.at}));
const r=new WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'}); r.outputColorSpace=LinearSRGBColorSpace; r.setClearColor(0x070203,1);
const scene=new Scene(), world=new Group(), camera=new PerspectiveCamera(30,1,.1,90), loader=new TextureLoader(); scene.add(world,camera);
let dpr=Math.min(devicePixelRatio||1,2), W=1, H=1, slow=0, foc_=0;
const rt=new WebGLRenderTarget(2,2,{minFilter:LinearFilter,magFilter:LinearFilter});
const u={time:{value:0},side:{value:1},day:{value:0},bg:{value:new Vector3()},lit:{value:new Float32Array(4)},wl:{value:new Float32Array(7)},dr:{value:DRUM.map(d=>new Vector2(d[0],OUT-d[1]))},wg:{value:0},foc:{value:0},fx:{value:0},wo:{value:0},ux:{value:0},rf:{value:1},level:{value:0},rise:{value:0},spot:{value:new Vector3(0,7,0)},spotI:{value:0},key:{value:new Vector3(-3,14,8)},refl:{value:rt.texture},res:{value:new Vector2(1,1)}};
const tex=f=>{ let t; const p=new Promise((ok,no)=>{ t=loader.load('film/'+f+'?v=1231c',ok,undefined,()=>no(Error(f))); }); t.colorSpace=NoColorSpace; t.minFilter=LinearMipmapLinearFilter; t.anisotropy=Math.min(8,r.capabilities.getMaxAnisotropy()); t.ready=p; return t; };
/* 黑白两套贴图：先下当前这一套，全部好了再备另一套。变色的进度由网页的 --day 统一给 */
const pairs=[], wanted=new Set([Look.now]); let dayTo=Look.now==='w'?1:0; u.day.value=dayTo;
const pair=name=>{ const got={}, q={k:{value:null},w:{value:null},load:l=>got[l]??=(()=>{ const t=tex(l+'_'+name+'.webp'), o=l==='k'?'w':'k'; q[l].value=t; q[o].value??=t; return t.ready.then(()=>r.initTexture(t)); })()}; q.ready=Promise.all([...wanted].map(q.load)); pairs.push(q); return q; };
const both=async l=>{ wanted.add(l); await Promise.all(pairs.map(q=>q.load(l))); }; Look.gate=both; Look.on(l=>dayTo=l==='w'?1:0);
// 开场的东西都好了以后，把另一个颜色的图也一张一张备好
const spare=async()=>{ const l=Look.now==='k'?'w':'k'; await new Promise(f=>setTimeout(f,1200)); for(const q of[...pairs]){ await q.load(l); await new Promise(f=>setTimeout(f,60)); } wanted.add(l); };
const page=getComputedStyle(document.documentElement), setDay=first=>{ if(u.day.value===dayTo&&!first) return false; const v=parseFloat(page.getPropertyValue('--day')); u.day.value=isNaN(v)?dayTo:v; const b=u.bg.value.lerpVectors(NIGHT,DAY,u.day.value); r.setClearColor(new Color().setRGB(b.x,b.y,b.z),1); return true; };
const get=f=>fetch('film/'+f+'?v=1231c').then(x=>{ if(!x.ok) throw Error(f); return x.json(); });
const baked=(map,op,tray=0,sha=null)=>new ShaderMaterial({side:DoubleSide,transparent:!!op,uniforms:{...u,mk:map.k,mw:map.w,op:op||{value:1},tray:{value:tray},sha:{value:sha},hs:{value:sha?1:0}},vertexShader:VS,fragmentShader:`uniform sampler2D mk,mw,sha;uniform float op,tray,hs;varying vec2 vUv;varying vec3 vW;${LIGHT}
 void main(){if(side<0.&&vW.y>.002)discard;vec3 N=normalize(cross(dFdx(vW),dFdy(vW)));float b=tray<.5&&abs(N.y)>.8?3.2:0.;vec3 A=texture2D(mk,vUv,b).rgb,B=texture2D(mw,vUv,b).rgb;if(tray>.5&&abs(abs(vW.x-ux-1.65)-1.65)<1.44&&vW.y<${ZD.toFixed(2)}+.52){float l=dot(B,vec3(.4,.4,.2));B=mix(B,B,1.-smoothstep(.06,.16,B.r-B.g));}if(tray>.5){float n=hash(floor(vUv*1900.));A*=.88+.24*n;B*=.985+.03*n;}if(hs>.5&&side>0.&&vW.y>1.9){float lx=vW.x-floor(vW.x/${P.toFixed(1)}+.5)*${P.toFixed(1)},q=0.;vec2 U=vec2((lx+3.4)/6.8,vW.y/13.2);if(vW.z<-1.2)q=texture2D(sha,U).r;else if(N.y>.8&&vW.z<.13)q=texture2D(sha,vec2(U.x,(vW.y-.055+vW.z+1.32)/13.2)).g;A*=1.-.86*q;B*=mix(vec3(1.),vec3(.36,.27,.21),q);}
 vec3 c=room(A,B,vec3(vW.x,vW.y*side,vW.z+tray*.5));gl_FragColor=vec4(dim(c,vW)+(hash(gl_FragCoord.xy)-.5)/200.,op);}`});
const floorM=map=>new ShaderMaterial({uniforms:{...u,mk:map.k,mw:map.w},vertexShader:VS,fragmentShader:`uniform sampler2D mk,mw,refl;uniform vec2 res;varying vec2 vUv;varying vec3 vW;${LIGHT}
 void main(){vec3 c=mix(texture2D(mk,vUv).rgb*level,texture2D(mw,vUv).rgb,day);vec2 q=gl_FragCoord.xy/res;vec3 l=vec3(0.);float a=hash(gl_FragCoord.xy)*6.283;for(int i=0;i<6;i++){float f=(float(i)+.5)/6.,b=a+float(i)*2.4;l+=texture2D(refl,q+vec2(cos(b),sin(b)*2.2)*sqrt(f)*.008).rgb;}l/=6.;gl_FragColor=vec4(mix(c+l*.42*rf,mix(c,l,.1*rf),day),1.);gl_FragColor.rgb=dim(gl_FragColor.rgb,vW);;}`});
const trimM=()=>new ShaderMaterial({uniforms:{...u},vertexShader:VS,fragmentShader:`varying vec2 vUv;varying vec3 vW;${LIGHT}
 void main(){if(side<0.&&vW.y>.002)discard;vec3 p=vec3(vW.x,vW.y*side,vW.z);float on=lamp(inW(p)?p:p-vec3(0.,0.,.4));float g=pow(.5+.5*sin(p.x*1.1+p.y*.8-cameraPosition.x*.9-cameraPosition.y*.7),4.);vec3 d=p-spot;float s=exp(-dot(d,d)*.3)*spotI;gl_FragColor=vec4(mix(vec3(.70,.48,.25)*(.14+.42*on+.5*g*on+s*.4)*level,mix(bg,vec3(.72,.55,.34)*(.8+.42*g),level),day),1.);gl_FragColor.rgb=dim(gl_FragColor.rgb,vW);;}`});
const decal=(map,w,h,parent,op)=>{ const o=new Mesh(new PlaneGeometry(w,h),new ShaderMaterial({transparent:true,depthWrite:false,side:DoubleSide,uniforms:{...u,map:{value:map},op,sweep:{value:-2},off:{value:new Vector2()},rep:{value:new Vector2(1,1)}},vertexShader:VS,fragmentShader:`uniform sampler2D map;uniform vec2 off,rep;uniform float op,sweep;varying vec2 vUv;varying vec3 vW;${LIGHT}
 void main(){if(side<0.&&vW.y>0.)discard;float k=texture2D(map,off+vUv*rep).a;float g=.74+.26*sin(vW.x*1.1+vW.y*1.3+.6);float b=exp(-pow((vW.x+vW.y*.35-sweep)*1.1,2.));vec3 d=vW-spot;float s=exp(-dot(d,d)*.3)*spotI;gl_FragColor=vec4(mix(vec3(.93,.72,.46)*g*(.82+b*.75+s*.35)*level,vec3(.42,.10,.13)*(1.+b*.5+s*.3),day),k*op);gl_FragColor.rgb=dim(gl_FragColor.rgb,vW);;}`})); parent.add(o); return o; };

/* 商品：所有照片走同一套光，gain 把不同来源的明暗拉到一起 */
const blend={side:DoubleSide,transparent:true,blending:CustomBlending,blendSrc:OneFactor,blendDst:OneMinusSrcAlphaFactor}, items={};
const relief=({id,key,h,r:ratio,g:gain=1,s:gloss=.35,d:depth=.2,fine=1,metal=1,ground=.42})=>{ const map=tex('i/'+id+'.webp'), nor=tex('i/'+id+'-n.webp'), g=new PlaneGeometry(h*ratio,h,40,40); g.translate(0,h/2,0);
 const m=new ShaderMaterial({...blend,uniforms:{...u,map:{value:map},nor:{value:nor},depth:{value:depth},gain:{value:gain},gloss:{value:gloss},near:{value:0},fine:{value:fine},metal:{value:metal},ground:{value:ground},...(key?{key:{value:key}}:{})},
  vertexShader:`uniform sampler2D nor;uniform float depth;varying vec2 vUv;varying vec3 vW,vX,vY,vZ;void main(){vUv=uv;vec3 p=position;p.z+=texture2D(nor,uv).b*depth;vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;vX=normalize((modelMatrix*vec4(1.,0.,0.,0.)).xyz);vY=normalize((modelMatrix*vec4(0.,1.,0.,0.)).xyz);vZ=normalize((modelMatrix*vec4(0.,0.,1.,0.)).xyz);gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`uniform sampler2D map,nor;uniform vec3 key;uniform float gain,gloss,near,fine,metal,ground;varying vec2 vUv;varying vec3 vW,vX,vY,vZ;${LIGHT}
  vec3 tone(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  float lum(vec2 q){return dot(texture2D(map,q).rgb,vec3(.3,.59,.11));}
  void main(){vec4 t=texture2D(map,vUv);if(t.a<.02||(side<0.&&vW.y>.002))discard;if(side<0.&&t.a<.5)discard;vec2 q=texture2D(nor,vUv).rg*2.-1.;
  // 照片里的明暗当成细小的高低起伏，皮纹、格子、链条才会跟着光动
  float l0=dot(t.rgb,vec3(.3,.59,.11));vec2 px=1.4/vec2(textureSize(map,0)),bump=vec2(l0-lum(vUv+vec2(px.x,0.)),l0-lum(vUv+vec2(0.,px.y)))*step(.9,t.a);bump=clamp(bump*2.6,-.55,.55)*fine;
  vec3 N=normalize(vX*(q.x*1.5+bump.x)+vY*(q.y*1.5+bump.y)+vZ),P=vec3(vW.x,vW.y*side,vW.z);if(side<0.)N.y=-N.y;
  float on=lamp(inW(P)?P:vec3(P.xy,0.));vec3 E=normalize(cameraPosition-P),a=pow(t.rgb,vec3(2.3))*gain,L=normalize(vec3(key.x+floor(P.x/${P.toFixed(1)}+.5)*${P.toFixed(1)},key.yz)-P),F=normalize(vec3(P.x+5.,P.y-1.,7.)-P);float d=max(dot(N,L)*.82+.18,0.),f=max(dot(N,F),0.);
  float s=pow(max(dot(N,normalize(L+E)),0.),42.)*gloss,s2=pow(max(dot(N,normalize(F+E)),0.),26.)*gloss*.6;vec3 kc=vec3(1.,.88,.74),fc=vec3(1.,.66,.54),e=P-spot;float sp=exp(-dot(e,e)*.34)*spotI+near*.35;
  // 金属：黄金、玫瑰金和亮钢会映出柜子里的明暗条，镜头一动反光就走
  float hi=max(t.r,max(t.g,t.b)),sat=(hi-min(t.r,min(t.g,t.b)))/(hi+.01),gold=smoothstep(.22,.42,sat)*smoothstep(.02,.10,t.g-t.b)*step(t.g,t.r)*smoothstep(.40,.62,hi)*metal;vec3 Rv=reflect(-E,N);float band=smoothstep(.0,.16,abs(fract(Rv.y*1.3+Rv.x*.8+cameraPosition.x*.10+.2)-.5)-.12);
  // 顶灯从上往下弱，脚边压暗，边上映一点柜子的颜色
  float top=mix(.66,1.12,vUv.y)*mix(ground,1.,smoothstep(0.,.07,vUv.y))*mix(1.,.86,ground<1.?smoothstep(.93,1.,vUv.y):0.),fr=pow(1.-clamp(dot(N,E),0.,1.),3.);
  vec3 n=(a*(.10+kc*d*(1.+sp*.55)*1.5*top*(ground<1.?mix(.66,1.28,smoothstep(0.,1.,vUv.y)):1.)+fc*f*.18)*mix(1.,.58+.66*band,gold)+(kc*s*(1.+sp)*(1.+gold*2.)+fc*s2*.4)*(.18+a*1.5)+vec3(.10,.018,.022)*fr*.8)*mix(.04,1.,on);
  vec3 w=a*(mix(gain,1.,.35)/gain)*vec3(1.05,1.,.92)*(.43+.80*d)*top*mix(.8,1.,on)*mix(1.,.94+.42*band,gold)+vec3(1.,.96,.9)*(s*(.6+gold*1.6)+s2*.25)*(.25+a)+vec3(.55,.46,.36)*fr*.22;vec3 c=mix(pow(tone(n*level),vec3(1./2.2)),pow(tone(w),vec3(1./2.2)),day);c+=(hash(gl_FragCoord.xy)-.5)*.012;float al=side<0.?1.:t.a;gl_FragColor=vec4(dim(c,vW)*al,al);}`});
 const o=new Mesh(g,m); o.name=id; o.frustumCulled=false; o.ready=Promise.all([map.ready,nor.ready]); return o; };

/* 立体手表：真的有表壳侧面、下沉的表盘、表冠和绕表枕一圈的表带，转到哪个角度都有厚度 */
const solid=async({id,gain,key})=>{ const map=tex('w/'+id+'.webp'), b=await get('w/'+id+'.json').then(x=>Uint8Array.from(atob(x.d),c=>c.charCodeAt(0)).buffer), [n,ni,ib]=new Uint32Array(b,0,4); let o=16; const take=(T,c,k,norm)=>{ const a=new BufferAttribute(new T(b,o,n*c),c,norm); o+=n*c*T.BYTES_PER_ELEMENT; o=Math.ceil(o/4)*4; return a; };
 const g=new BufferGeometry(); { const q=take(Int16Array,3), p=new Float32Array(n*3); for(let i=0;i<n*3;i++) p[i]=q.array[i]/20000; g.setAttribute('position',new BufferAttribute(p,3)); } g.setAttribute('uv',take(Uint16Array,2,0,true)); g.setAttribute('nr',take(Int8Array,4,0,true)); g.setAttribute('mt',take(Uint8Array,2)); const all=new Uint16Array(b,o,ni); g.setIndex(new BufferAttribute(all.slice(0,ib),1));
 const vs=`attribute vec4 nr;attribute vec2 mt;varying vec2 vUv,vM;varying vec3 vW,vN,vX,vY;void main(){vUv=uv;vM=vec2(mt.x/60.,mt.y/255.);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*nr.xyz);vX=normalize((modelMatrix*vec4(1.,0.,0.,0.)).xyz);vY=normalize((modelMatrix*vec4(0.,1.,0.,0.)).xyz);gl_Position=projectionMatrix*viewMatrix*w;}`,
 ENV=`float box(vec3 R,vec3 c,vec2 s,float e){vec3 x=normalize(cross(vec3(0.,0.,-1.),c)),y=cross(c,x);float k=dot(R,c);if(k<=0.)return 0.;vec2 q=abs(vec2(dot(R,x),dot(R,y))/k)-s;return (1.-smoothstep(-e,e,q.x))*(1.-smoothstep(-e,e,q.y));}
 // 摄影棚：头顶一块大柔光，左边一条长灯，右后一条细灯，其余是暗的
 float env(vec3 R,float e){return .16+.20*(R.y*.5+.5)+1.15*box(R,normalize(vec3(-.25,.92,-.30)),vec2(.55,.32),e)+.85*box(R,normalize(vec3(-.95,.30,.10)),vec2(.16,.9),e)+.70*box(R,normalize(vec3(.85,.45,.35)),vec2(.10,.8),e);}`,
 un={...u,map:{value:map},gain:{value:gain},near:{value:0},key:{value:key}},
 m=new ShaderMaterial({side:DoubleSide,uniforms:un,vertexShader:vs,fragmentShader:`uniform sampler2D map;uniform vec3 key;uniform float gain,near;varying vec2 vUv,vM;varying vec3 vW,vN,vX,vY;${LIGHT}${ENV}
  vec3 tone(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  float lum(vec2 q){return dot(texture2D(map,q).rgb,vec3(.3,.59,.11));}
  void main(){if(side<0.&&vW.y>.002)discard;float wall=step(1.5,vM.x),met=min(vM.x,1.),ao=vM.y;vec3 t=texture2D(map,vUv).rgb;float l0=dot(t,vec3(.3,.59,.11));
  float sat=max(t.r,max(t.g,t.b))-min(t.r,min(t.g,t.b)),st=met*(1.-smoothstep(.10,.22,sat));t=mix(t,mix(vec3(.60,.605,.61),t,.35),wall*st);
  vec2 px=1.2/vec2(textureSize(map,0)),bp=clamp(vec2(l0-lum(vUv+vec2(px.x,0.)),l0-lum(vUv+vec2(0.,px.y)))*1.5,-.32,.32)*(1.-wall);
  vec3 P=vec3(vW.x,vW.y*side,vW.z),E=normalize(cameraPosition-P),N=normalize(vN+vX*bp.x+vY*bp.y);if(side<0.)N.y=-N.y;
  float on=lamp(P);vec3 a=pow(t,vec3(2.2))*gain,L=normalize(key-P+vec3(ux,0.,0.)),H=normalize(L+E),Rr=reflect(-E,N);float d=max(dot(N,L)*.8+.2,0.),fr=pow(1.-clamp(dot(N,E),0.,1.),4.);
  float ev=env(Rr,mix(.16,.10,wall)),s=pow(max(dot(N,H),0.),mix(60.,36.,wall));vec3 e=P-spot;float sp=exp(-dot(e,e)*.34)*spotI+near*.35;
  float hold=mix(.62+.55*d,.24+1.0*ev+.16*d,met*mix(.62,1.,wall));vec3 kc=vec3(1.,.90,.78);
  vec3 n=(pow(a,vec3(1.22))*kc*hold*(1.+sp*.45)*1.12+kc*(s*.35*met+fr*.10*ev)*(.2+a))*ao*mix(.04,1.,on);
  vec3 w=(a*(mix(gain,1.,.35)/gain)*vec3(1.03,1.,.95)*hold*1.04+vec3(1.,.97,.92)*(s*.30*met+fr*.12*ev)*(.25+a))*mix(.55,1.,ao)*mix(.8,1.,on);
  vec3 c=mix(pow(tone(n*level),vec3(1./2.2)),pow(tone(w),vec3(1./2.2)),day);c+=(hash(gl_FragCoord.xy)-.5)*.010;gl_FragColor=vec4(dim(c,vW),1.);}`});
 const w=new Mesh(g,m); w.name=id; w.frustumCulled=false;
 // 表镜：只有反光，转动时一块亮窗从镜面上滑过
 const gg=new BufferGeometry(); for(const k of['position','uv','nr','mt']) gg.setAttribute(k,g.getAttribute(k)); gg.setIndex(new BufferAttribute(all.slice(ib),1));
 const gl=new Mesh(gg,new ShaderMaterial({transparent:true,depthWrite:false,blending:AdditiveBlending,uniforms:un,vertexShader:vs,fragmentShader:`uniform vec3 key;varying vec2 vUv,vM;varying vec3 vW,vN,vX,vY;${LIGHT}${ENV}
  void main(){if(side<0.)discard;vec3 E=normalize(cameraPosition-vW),N=normalize(vN),R=reflect(-E,N);float f=.035+.75*pow(1.-clamp(dot(N,E),0.,1.),4.);gl_FragColor=vec4(vec3(1.,.96,.90)*env(R,.05)*f*lamp(vW)*level*mix(.8,1.1,day),1.);}`})); gl.frustumCulled=false; gl.renderOrder=2; gl.raycast=()=>{}; w.add(gl);
 await map.ready; r.initTexture(map); return w; };

/* 立体包：每只都有黑白两张渲染图，平面放在包的正前沿，比例和位置来自 bags.json */
let bags; const bag=it=>{ const [x0,x1,z0,z1]=bags[it.id], map=pair('b_'+it.id), g=new PlaneGeometry(x1-x0,z1-z0); g.translate((x0+x1)/2,(z0+z1)/2,.34);
 const m=new ShaderMaterial({...blend,uniforms:{...u,mk:map.k,mw:map.w,near:{value:0}},vertexShader:VS,fragmentShader:`uniform sampler2D mk,mw;uniform float near;varying vec2 vUv;varying vec3 vW;${LIGHT}
  void main(){if(side<0.&&vW.y>.002)discard;vec4 A=texture2D(mk,vUv),B=texture2D(mw,vUv);float al=mix(A.a,B.a,day);if(al<.02||(side<0.&&al<.5))discard;vec3 P=vec3(vW.x,vW.y*side,min(vW.z,0.));float on=lamp(P);vec3 e=P-spot;float s=exp(-dot(e,e)*.34)*spotI+near*.4;
  float b=exp(-pow((vUv.x+vUv.y*.4-.7+(cameraPosition.x-vW.x)*.12)*3.2,2.));vec3 k=A.rgb*mix(.04,1.,on)*(1.+s*.35+b*.14)*level,w=mix(bg,B.rgb*mix(.86,1.,on)*(1.+s*.05+b*.03),level),c=mix(k,w,day);if(side<0.)al=1.;gl_FragColor=vec4(dim(c,vW)*al,al);}`});
 const o=new Mesh(g,m); o.name=it.id; o.frustumCulled=false; o.ready=map.ready; o.userData={bag:1,box:[x0,x1,z0,z1]}; return o; };

let L, R, floor, back, motes, ready=false, lay; const fade={value:1}, cabs=[], have=[0,0,0,0];
const geom=d=>{ const g=new BufferGeometry(); g.setAttribute('position',new BufferAttribute(new Float32Array(d.p),3)); g.setAttribute('uv',new BufferAttribute(new Float32Array(d.u),2)); g.setIndex(d.i); return g; };
const add=(g,m,p=world)=>{ const o=new Mesh(g,m); p.add(o); return o; };
async function cabinet(i){ const g=new Group(); g.position.x=i*P; const map=pair(`body${i}`), geo=await get(`geo${i}.json`), all=[]; bags??=await get('bags.json'); await map.ready;
 for(const row of lay[i].rows) for(const it of row.items){ const m=bag(it); m.position.copy(V(it.x,.42,it.z)); m.userData={...m.userData,...it,cab:i,home:m.position.clone(),near:0}; all.push(m); }
 await Promise.all(all.map(m=>m.ready)); const dr=new Group(), dl=new Group(); g.add(dr,dl); { const m=baked(map,null,0), n=trimM(), [a,b0]=split(geo['body'+i],isFront), [c,e0]=split(geo['trim'+i],isFront), [a1,b]=split(b0,isLeft), [c1,e]=split(e0,isLeft); add(geom(a1),m,dl); add(geom(c1),n,dl); add(geom(b),m,g); add(geom(e),n,g); add(geom(a),m,dr); add(geom(c),n,dr); } for(const m of all){ items[m.name]=m; g.add(m); }
 g.visible=false; world.add(g); cabs[i]=g; have[i]=1; fronts[i]=[dr,dl];
 // 同一个柜子再放一份在另一边，左右都能一直划
 const c=g.clone(); for(const o of c.children) if(o.name){ const a=items[o.name], q=a.material.uniforms; a.material.uniforms={}; o.material=a.material.clone(); a.material.uniforms=q; o.material.uniforms={...q,near:{value:0}}; o.userData={...a.userData,cab:i+2,home:a.userData.home.clone()}; o.name+='~'; items[o.name]=o; } world.add(c); fronts[i+2]=[dr,dl].map(o=>c.children[g.children.indexOf(o)]); cabs[i+2]=c; have[i+2]=1; }

// 柜子最下面的两个抽屉面，从柜身里拆出来，才能跟着抽屉往外走
const isFront=(x,y,z)=>y>.36&&y<1.9&&z>.05&&x>.05&&x<3.24, isLeft=(x,y,z)=>isFront(-x,y,z);
const split=(d,f)=>{ const A=[], B=[]; for(let k=0;k<d.i.length;k+=3){ const q=[d.i[k],d.i[k+1],d.i[k+2]]; (q.every(v=>f(d.p[v*3],d.p[v*3+1],d.p[v*3+2]))?A:B).push(...q); } return [{...d,i:A},{...d,i:B}]; };

/* 手表抽屉：一大三小四个摇表器，平放在抽屉里，每个自己转，表跟着表枕走。大的放主表 */
const WATCH=[['daytona',750/1391,.72,4.3],['sub',772/1392,.95,4.4],['ap',941/1600,.85,4.35],['nautilus',749/1232,.8,4.3],['dj',726/1390,.8,4.4],['gmt',772/1386,.95,4.3],['aqua',717/1197,1,4.2]], CM=.079; // CM：柜子里 1 厘米画多大，包、手表、珠宝都用这一把尺
const low=new Group(), winder={g:new Group(),box:new Group(),mod:[],sl:[0,0,0,0,0,0,0],pads:[],w:[],ang:[-.42,.66,-.2,.25,.42,-.7,.5],stop:'',glass:[],sw:{value:-2}}, chest={g:new Group(),box:new Group(),j:[]}, fronts=[]; let haveW=false, haveD=false;
// 珠宝：名字，高，左右，前后，宽高比，亮度
const JEWEL=[["alhambra", 0.5031, -1.091, 0.48, 1.0206, 0.8, 0.33], ["vcad", 0.5032, -0.364, 0.48, 1.0205, 0.55, 0.33], ["mop", 0.5036, 0.364, 0.48, 1.0197, 0.5, 0.33], ["hw", 0.4834, 1.091, 0.48, 1.0133, 0.5, 0.33], ["bzero", 0.2134, -1.164, 1.18, 0.8885, 0.5, 0.25], ["bz3", 0.2196, -0.582, 1.18, 0.8276, 0.5, 0.25], ["love", 0.1453, 0.0, 1.18, 3.2613, 0.34, 0.25], ["earring", 0.1262, 0.582, 1.18, 1.0016, 0.42, 0.25], ["vring", 0.2315, 1.164, 1.18, 0.7848, 0.5, 0.25], ["serpenti", 0.5349, -1.091, 1.88, 0.8862, 0.44, 0.17], ["viper", 0.5328, -0.364, 1.88, 0.8897, 0.5, 0.17], ["clou", 0.3178, 0.364, 1.88, 1.5413, 0.4, 0.17], ["panther", 0.5263, 1.091, 1.88, 0.8706, 0.52, 0.17]];
const warm=l=>Promise.all(l.map(m=>m.ready)).then(()=>{ for(const m of l){ r.initTexture(m.material.uniforms.map.value); r.initTexture(m.material.uniforms.nor.value); } });
const hole=x=>{ const o=new Mesh(new PlaneGeometry(3.14,1.5),new ShaderMaterial({uniforms:{...u},vertexShader:VS,fragmentShader:`uniform float day;void main(){gl_FragColor=vec4(mix(vec3(.012,.002,.004),vec3(.13,.07,.05),day),1.);}`})); o.position.set(x,1.13-ZD,-.06); return o; };
async function buildWinder(){ const map=pair('winder'), pm=pair('pads'), geo=await get('geo_winder.json'), key=new Vector3(-3,15,9); await Promise.all([map.ready,pm.ready]); const g=winder.g, box=winder.box; box.position.x=-DX; box.visible=false; g.rotation.x=-Math.PI/2; g.position.set(0,HW,OUT); { const a=pair('drawer'), d=await get('geo_drawer.json'), q=new Group(); await a.ready; q.position.y=ZD; q.scale.z=1.21; box.add(g,q); add(geom(split(d.drawer,(x,y,z)=>y<.497&&y>-.05&&Math.abs(x)<1.452&&z<2.385)[1]),baked(a,null,1),q); add(geom(split(d.dtrim,(x,y,z)=>y<.497&&y>.05&&Math.abs(x)<1.452&&z<2.39)[1]),trimM(),q); add(new PlaneGeometry(2.92,2.4).rotateX(-Math.PI/2).translate(0,.004,1.2),new ShaderMaterial({uniforms:{...u},vertexShader:VS,fragmentShader:`uniform float day;varying vec3 vW;void main(){gl_FragColor=vec4(mix(vec3(.055,.004,.012),vec3(.17,.03,.04),day),1.);}`}),q); winder.hole=hole(-DX); winder.hole.position.y+=ZD; low.add(winder.hole); }
 add(geom(geo.wbody),baked(map),g); add(geom(geo.wtrim),trimM(),g);
 const d=geo.pads, m=baked(pm), near=v=>{ let b=0,q=9; DRUM.forEach(([a,c],i)=>{ const e=Math.hypot(d.p[v*3]-a,d.p[v*3+1]-c); if(e<q){ q=e; b=i; } }); return b; };
 DRUM.forEach(([x,y,R_],i)=>{ const p=d.p.map((v,k)=>k%3===0?v-x:k%3===1?v-y:v), ix=[]; for(let k=0;k<d.i.length;k+=3) if(near(d.i[k])===i) ix.push(d.i[k],d.i[k+1],d.i[k+2]); if(i===3) for(let k=2;k<p.length;k+=3) p[k]=-.095+(p[k]+.095)*1.82; const o=add(geom({p,u:d.u,i:ix}),m,g); o.position.set(x,y,0); winder.pads.push(o);
  const sh=new Mesh(new PlaneGeometry(1,1),new ShaderMaterial({transparent:true,depthWrite:false,uniforms:{...u},vertexShader:VS,fragmentShader:`uniform float day;varying vec2 vUv;void main(){vec2 q=abs(vUv-.5)*2.;float d=length(max(q-vec2(.42,.62),0.))/.38;gl_FragColor=vec4(vec3(.16,.05,.03)*day,(1.-smoothstep(0.,1.,d))*mix(.7,.45,day));}`})); sh.scale.set(R_*1.30,R_*1.85,1); sh.position.set(x+.01,y-R_*.05,-.243); g.add(sh); o.userData.shade=sh; });
 const made=await Promise.all(WATCH.map(([id,,gain])=>solid({id,gain,key})));
 WATCH.forEach(([id,ratio,gain,cm],i)=>{ const size=cm*CM/ratio, w=made[i]; w.userData={cab:'w',i,size,h:1,r:ratio,near:0,up:0}; winder.w.push(w); w.name=id; items[id]=w; g.add(w);
  const sh=new Mesh(new PlaneGeometry(ratio*1.5,1.24).translate(0,.5,0),new ShaderMaterial({transparent:true,depthWrite:false,uniforms:{...u,fa:{value:1},ds:{value:[.065,.065,.042,-.005,.07,.065,.008][i]},map:{value:tex('i/'+id+'.webp')}},vertexShader:VS,fragmentShader:`uniform sampler2D map;uniform float day,fa,ds;varying vec2 vUv;void main(){vec2 U=(vUv-.5)*vec2(1.5,1.24)+.5;U.y+=ds;float a=0.;for(int i=0;i<12;i++){float t=float(i)*2.4;vec2 q=U+vec2(cos(t)*1.6,sin(t))*sqrt(float(i)+.5)*.013;a+=(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)?texture2D(map,q,3.).a:0.;}gl_FragColor=vec4(mix(vec3(.02,.0,.004),vec3(.14,.05,.03),day),a/12.*mix(.80,.62,day)*fa);}`})); sh.renderOrder=0; w.renderOrder=1; w.userData.sh=sh; g.add(sh); });
 // 表镜上的一道光
 { const m=new ShaderMaterial({transparent:true,depthWrite:false,blending:AdditiveBlending,uniforms:{...u,sw:winder.sw},vertexShader:VS,fragmentShader:`uniform float sw,level,day,gv;uniform float wl[7];varying vec2 vUv;void main(){vec2 q=(vUv-.5)*2.;float d=length(q);if(d>.985)discard;float b=q.x*.86+q.y*.5-sw,l=exp(-b*b*38.)*.55+exp(-(b+.26)*(b+.26)*180.)*.5,e=smoothstep(.80,.985,d)*smoothstep(-.1,.9,dot(normalize(q+1e-4),vec2(-.6,.8)))*.5;gl_FragColor=vec4(vec3(1.,.93,.84)*(l+e)*mix(.17,.30,day)*wl[0]*level*gv,1.);}`}), q=new PlaneGeometry(2,2); for(const [x,y,R_] of DRUM){ const mm=new ShaderMaterial({transparent:true,depthWrite:false,blending:AdditiveBlending,uniforms:{...u,sw:winder.sw,gv:{value:1}},vertexShader:VS,fragmentShader:m.fragmentShader}); const o=new Mesh(q,mm); o.scale.set(R_,R_,1); o.position.set(x,y,.166); o.renderOrder=3; g.add(o); winder.glass.push(o); } }
 haveW=true; }
const jewel=(id,h,ratio)=>{ const map=pair('j_'+id), g=new PlaneGeometry(h*ratio*1.34,h*1.34); g.translate(0,h/2,0);
 const m=new ShaderMaterial({...blend,uniforms:{...u,mk:map.k,mw:map.w,map:{value:tex('i/'+id+'.webp')},near:{value:0}},vertexShader:VS,fragmentShader:`uniform sampler2D mk,mw;uniform float near;varying vec2 vUv;varying vec3 vW;${LIGHT}
  void main(){if(side<0.)discard;vec4 A=texture2D(mk,vUv),B=texture2D(mw,vUv);float al=mix(A.a,B.a,day);if(al<.01)discard;vec3 e=vW-spot;float s=exp(-dot(e,e)*.34)*spotI+near*.4,b=exp(-pow((vUv.x*.9+vUv.y*.5-.7+(cameraPosition.x-vW.x)*.35)*4.,2.)),h=smoothstep(.35,.9,max(A.r,A.g));
  vec3 k=A.rgb*(.80+min(s,.6)*.12+b*h*.16)*level,w=B.rgb*(1.+s*.04+b*h*.07)*level,c=mix(k,w,day);gl_FragColor=vec4(dim(c,vW)*al,al);}`});
 const o=new Mesh(g,m); o.name=id; o.frustumCulled=false; o.ready=map.ready; return o; };
async function buildChest(){ const a=pair('drawer'), geo=await get('geo_drawer.json'), key=new Vector3(-2.5,ZD+13,8); await a.ready; const g=chest.g; g.position.y=ZD; g.visible=false; g.add(chest.box);
 chest.box.position.x=DX; add(geom(geo.drawer),baked(a,null,1),chest.box); add(geom(geo.dtrim),trimM(),chest.box);
 g.add(hole(DX));
 for(const[id,h,x,z,ratio,gain,hh]of JEWEL){ const m=jewel(id,h,ratio); m.name=id; if(0) m.material.fragmentShader=m.material.fragmentShader.replace('gl_FragColor=vec4(dim','{float hi=max(c.r,max(c.g,c.b)),st=smoothstep(.10,.38,(hi-min(c.r,min(c.g,c.b)))/(hi+.001));c=mix(c,mix(c*.97,pow(c,vec3(1.14))*vec3(1.02,.985,.93),st),day);}gl_FragColor=vec4(dim'); m.userData={cab:'d',h,r:ratio,near:0,hh,cell:hh===.25?chest.j.length-4:hh>.3?chest.j.length:chest.j.length-5,home:new Vector3(x,hh+.10,z+h/2)}; chest.j.push(m); items[id]=m; chest.box.add(m); }
 for(const m of chest.j){ const sh=new Mesh(new PlaneGeometry(m.userData.h*m.userData.r*1.4,m.userData.h*1.4).translate(0,m.userData.h/2,0),new ShaderMaterial({transparent:true,depthWrite:false,uniforms:{...u,fa:{value:0},map:m.material.uniforms.map},vertexShader:VS,fragmentShader:`uniform sampler2D map;uniform float fa;varying vec2 vUv;varying vec3 vW;${LIGHT} void main(){vec2 U=(vUv-.5)*1.4+.5;float a=0.,k=0.;for(int i=0;i<7;i++){float t=float(i)*2.4;vec2 o=vec2(cos(t),sin(t))*sqrt(float(i)+.5),q=U+o*.025+vec2(-.012,.012),g=U+o*.008;a+=(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)?texture2D(map,q,3.2).a:0.;k+=(g.x>0.&&g.x<1.&&g.y>0.&&g.y<1.)?texture2D(map,g,2.).a:0.;}gl_FragColor=vec4(mix(vec3(.02,.0,.004),vec3(.17,.09,.05),day),(1.-(1.-a/7.*mix(.70,.48,day))*(1.-k/7.*mix(.75,.55,day)))*fa);}`})); sh.renderOrder=-1; m.userData.sh=sh; chest.box.add(sh); }
 await Promise.all(chest.j.map(m=>m.ready)); haveD=true; }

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
 (async()=>{ world.add(low); low.add(winder.box,chest.g); for(const f of[()=>cabinet(1),buildChest,buildWinder]) await f().catch(e=>console.error(e)); root.classList.add('full'); spare().catch(e=>console.error(e)); })();
}

/* 镜头：先近看柜门，推开后退到能看见整个柜子，两边露出下一个柜子的边 */
const K=(pos,aim,w,h)=>({pos:V(...pos),aim:V(...aim),w,h}), KEYS=[K([0,-17,6.6],[0,-.3,6.75],5.1,9.4),K([0,-19,6.6],[0,0,5.5],7.75,15.9),K([DX,-5.2,9.4],[DX,-1.25,1.2],3.6,7.4),K([DX-.345,-2.88,6.44],[DX-.345,-1.13,.92],2.3,4.4),K([-DX,-3.18,HW+6.6],[-DX,-1.83,HW],2.6,5.2)], LEAVE=[KEYS[3],K([DX-.1,-4.9,9.0],[DX-.1,-1.25,1.2],3.6,7.2),K([-.2,-5.4,9.2],[-.3,-1.35,1.4],4.6,9.0),KEYS[4]];
const view={pos:new Vector3(),aim:new Vector3(),vh:10}, lag=new Vector2();
/* 换机位：走在路上时镜头绕到侧面，到站前转正。每行是 从哪一步开始、最侧的地方、转正的地方、左右角、歪头角、拉近多少 */
const ARC=[[.06,.52,1,-24,-2.2,.16]], RAD=Math.PI/180;
const swing=t=>{ let y=0, r=0, z=0; if(!calm) for(const [a,b,c,q,w,e] of ARC){ const k=t<b?span(t,a,b):1-span(t,b,c); y+=q*k; r+=w*k; z+=e*k; } return [y*RAD,r*RAD,z]; };
// 从珠宝抽屉移到旁边的手表抽屉：先退一点，再平着过去
const bend=(a,b,c,d,k)=>.5*(2*b+(c-a)*k+(2*a-5*b+4*c-d)*k*k+(3*b-a-3*c+d)*k*k*k);
const dive=(DIVE,k,vh)=>{ const q=ease(k)*.35+k*.65, n=DIVE.length-1, x=clamp(q)*n, i=Math.min(n-1,Math.floor(x)), f=x-i, g=j=>DIVE[clamp(j,0,n)], [a,b,c,d]=[g(i-1),g(i),g(i+1),g(i+2)]; for(const o of['pos','aim']) for(const ax of['x','y','z']) view[o][ax]=bend(a[o][ax],b[o][ax],c[o][ax],d[o][ax],f); view.vh=Math.exp(bend(...[a,b,c,d].map(z=>Math.log(vh(z))),f)); };
/* 左右划换一件：首饰是镜头平着移到旁边一件，主表是表枕翻过来换一块。v 走到第几件，to 要去第几件 */
const jew={v:0,ids:Array.from({length:40},(_,i)=>i)}, main={v:0,ids:['daytona','sub','ap','nautilus','dj','gmt','aqua']}, slot=[1,2,4,0,3,5,6], SIZE=[.93,.93,.93,1.64,.93,.93,.93]; // slot：每个表仓里现在是哪块表，中间第 4 格是主表
for(const q of[jew,main]){ q.n=q.ids.length; q.to=q.v; q.cur=-1; q.hint=0; }
const spin=(q,i)=>((i%q.n)+q.n)%q.n, zone=()=>t>1.6&&t<3.15?jew:t>3.85?main:null;
const shoot=t=>{ const i=t<=1?0:Math.min(3,Math.floor(t)), k=i?ease(t-i):span(t,.08,.95), a=KEYS[i], b=KEYS[i+1], vh=q=>Math.max(q.h,q.w*H/W); view.pos.lerpVectors(a.pos,b.pos,k); view.aim.lerpVectors(a.aim,b.aim,k); view.vh=i>=2?Math.exp(mix(Math.log(vh(a)),Math.log(vh(b)),k)):mix(vh(a),vh(b),k); if(i===3) dive(LEAVE,t-3,vh); view.pos.x+=s*P; view.aim.x+=s*P;
 const [yaw,roll,push]=swing(t); view.pos.sub(view.aim).applyAxisAngle(camera.up,yaw).add(view.aim); view.vh*=1-push; const d=view.pos.distanceTo(view.aim); camera.position.copy(view.pos); camera.lookAt(view.aim); const sway=1-.85*span(t,1.3,2); camera.translateX(lag.x*d*.035*sway); camera.translateY(lag.y*d*.02*sway); camera.lookAt(view.aim); camera.rotateZ(roll-(calm?0:9*RAD*Math.sin(Math.PI*clamp((t-3.36)/.58))**2)); camera.fov=2*Math.atan(view.vh/2/d)*180/Math.PI; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); };

/* 声音 */
// 录音和开关都在 sound.js，这里只说什么时候响

/* 手指：上下归页面滚动，左右归换柜子 */
/* 下滑多少，对应走到哪一步。平的地方是停下来看的，斜的地方是镜头在走。单位是屏 */
const ROAD=[[0,0],[.55,1],[1.15,1],[2.2,2],[2.5,2],[3.2,3],[4.05,3],[5.6,4],[6.6,4]], LONG=6.6; root.style.setProperty('--long',LONG);
const road=x=>{ for(let i=1;i<ROAD.length;i++) if(x<ROAD[i][0]){ const [a,b]=ROAD[i-1],[c,d]=ROAD[i]; return mix(b,d,(x-a)/(c-a)); } return 4; }, walked=()=>clamp(-root.getBoundingClientRect().top/pin.clientHeight,0,LONG), at_=i=>ROAD.find(q=>q[1]===i)[0]+.12;
let t=0, lastT=0, s=0, to=0, sv=0, at=null, atT=0, grab=null, start=0, cab=0, hinted=false, hint=0;
const wall=new Mesh(new PlaneGeometry(40,16),new ShaderMaterial({visible:false})), ray=new Raycaster(); wall.position.set(10,7,-.3); wall.updateMatrixWorld();
const local=e=>{ const b=canvas.getBoundingClientRect(); return [e.clientX-b.left,e.clientY-b.top]; }, cast=(x,y,l)=>{ ray.setFromCamera(new Vector2(x/W*2-1,1-y/H*2),camera); return ray.intersectObjects(l,false)[0]; };
const point=e=>{ at=local(e); atT=performance.now(); lag.tx=clamp(at[0]/W*2-1,-1,1); lag.ty=clamp(1-at[1]/H*2,-1,1); };
pin.addEventListener('touchstart',e=>point(e.touches[0]),{passive:true}); pin.addEventListener('touchmove',e=>point(e.touches[0]),{passive:true}); pin.addEventListener('pointermove',e=>{ if(e.pointerType!=='touch') point(e); },{passive:true});
canvas.addEventListener('pointerdown',e=>{ grab={x:e.clientX,y:e.clientY,s,to,far:0,lx:e.clientX,lt:e.timeStamp,v:0}; hinted=true; if(e.pointerType==='mouse') canvas.setPointerCapture(e.pointerId); });
addEventListener('pointermove',e=>{ const g=grab; if(!g) return; const dx=e.clientX-g.x; g.far=Math.max(g.far,Math.abs(dx)+Math.abs(e.clientY-g.y)); const q=t>1.35?zone():null; if(!opened||g.far<6||(t>1.35&&!q)) return; const dtm=Math.max(1,e.timeStamp-g.lt); g.v=mix(g.v,(e.clientX-g.lx)/dtm,.5); g.lx=e.clientX; g.lt=e.timeStamp; g.pan=true; if(q){ if(g.q!==q){ g.q=q; g.v0=q.v; g.x0=e.clientX; q.hint=2; } q.v=g.v0-clamp((e.clientX-g.x0)/(W*(q===jew?.95:.72)),-1,1); return; } if(!g.q) s=g.s-dx/(W*.86); },{passive:true});
const swap=(q,i)=>{ q.to=i; q.hint=2; if(q===jew&&t<2.8) down(3); if(q===main&&t<3.9) down(4); };
// 点下面小的：排到下一个，翻上来当主表
const raise=id=>{ const q=main, now=q.ids[q.cur]; q.ids.splice(q.ids.indexOf(id),1); const c=q.ids.indexOf(now); q.ids.splice(c+1,0,id); q.cur=q.v=c; swap(q,c+1); };
const go=i=>{ to=near4(i,to); }, step=n=>{ to+=n; }, let_=e=>{ const g=grab; grab=null; if(!g||!g.pan) return g; const f=e.timeStamp-g.lt<90?g.v:0; if(g.q){ const d=g.q.v-g.v0; swap(g.q,Math.round(g.v0)+(f<-.2||d>.22?1:f>.2||d<-.22?-1:0)); return g; } to=f<-.25?Math.floor(s)+1:f>.25?Math.ceil(s)-1:Math.round(s); to=clamp(to,g.to-1,g.to+1); return g; };
const lowAt=(x,y)=>{ const mine=t<3.4?chest.j:winder.w.filter(m=>m.visible), h=cast(x,y,mine); if(h) return h.object.name; let best=null, d=1.25; for(const m of mine){ const q=rect(m.name), e=Math.hypot(x-(q.x+q.w/2),y-(q.y+q.h/2))/Math.max(34,Math.max(q.w,q.h)/2); if(e<d){ d=e; best=m.name; } } return best; };
const under=(x,y)=>{ if(t>1.6&&t<3.15||t>3.85) return lowAt(x,y); if(t>1.2) return null; const mine=Object.values(items).filter(m=>m.userData.cab===cab), h=cast(x,y,mine); if(h) return h.object.name; const f=cast(x,y,[wall]); if(!f) return null; const p=f.point, cx=cabs[cab].position.x; if(Math.abs(p.x-cx)>3.4) return p.x>cx?1:-1; if(p.y<2||p.y>12.9) return null; let best=null,d=9; for(const m of mine){ const q=Math.hypot(m.userData.x+cx-p.x,m.userData.home.y+m.userData.h/2-p.y); if(q<d){ d=q; best=m.name; } } return d<2.2?best:null; };
addEventListener('pointerup',e=>{ const g=let_(e); if(!g||g.pan||g.far>9||e.target!==canvas) return; const[x,y]=local(e); if(!opened) return down(1); const id=under(x,y); if(typeof id==='number') return step(id); if(!id) return;
 const m=items[id]; if(m.userData.cab==='w'){ if(winder.stop) return; if(id!==main.ids[main.cur]){ if(Math.abs(main.v-main.to)<.05) raise(id); return; } winder.stop=id; Snd.take(); setTimeout(()=>{ if(winder.stop&&!busy()) pick(id); setTimeout(()=>winder.stop='',900); },calm?0:820); return; } Snd.take(); pick(id.replace('~','')); });
const down=i=>scrollTo({top:root.offsetTop+(i?at_(i):0)*pin.clientHeight,behavior:calm?'auto':'smooth'});
addEventListener('pointercancel',e=>let_(e)); addEventListener('keydown',e=>{ if(busy()||/INPUT|TEXTAREA|BUTTON|^A$/.test(e.target.tagName)) return; const n=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0; if(!opened||!n) return; if(t<=1.35) step(n); else { const q=zone(); if(q) swap(q,q.to+n); } });
let wx=0; pin.addEventListener('wheel',e=>{ if(!opened||(t>1.35&&!zone())) return; if(Math.abs(e.deltaX)<Math.abs(e.deltaY)) return; e.preventDefault(); if(performance.now()-wx<500) return; if(Math.abs(e.deltaX)>12){ wx=performance.now(); const n=Math.sign(e.deltaX), q=t>1.35&&zone(); if(q) swap(q,q.to+n); else step(n); } },{passive:false});
root.addEventListener('click',e=>{ const j=e.target.closest('[data-jump]'); if(j) down(+j.dataset.jump); });
/* 推门：门跟着手走，推过一点就自己开完。开完把门撤掉，往回滑也不会再出现 */
let opened=false, hold=false, went=0;
const done=()=>{ opened=true; for(const g of[L,R]) if(g){ world.remove(g); g.traverse(o=>{ o.geometry?.dispose(); }); } };
const open=()=>{ if(opened) return; if(t<1) t=lastT=1; if(ready) done(); else went=1; };

/* 每一帧 */
/* 抽屉和手表柜 */
function choose(dt,now){ for(const q of[jew,main]){ const here=q===jew?Math.abs(t-3)<.12:t>3.97;
  // 第一次停下来时自己动一点，让客人知道可以左右划
  if(here&&!q.hint) q.hint=1,q.h0=now; let h=0; if(q.hint===1&&!calm){ const k=(now-q.h0-.9)/1.4; h=k>0&&k<1?Math.sin(k*Math.PI)**2*(q===jew?.09:.16):0; if(k>=1) q.hint=2; }
  if(!(grab&&grab.pan&&grab.q===q)){ q.v=calm?q.to:damp(q.v,q.to+h,6.5,dt); if(Math.abs(q.v-q.to-h)<.0005) q.v=q.to+h; const l=Math.floor(q.to/q.n)*q.n; if(l){ q.to-=l; q.v-=l; } }
  const c=spin(q,Math.round(q.v)); if(c!==q.cur){ if(q.cur>=0&&here) q===jew?Snd.jew():Snd.watch(); if(q===main){ const id=WATCH.findIndex(w=>w[0]===q.ids[c]), j=slot.indexOf(id); if(j!==3){ if(j>=0){ slot[j]=slot[3]; winder.ang[j]=winder.ang[3]; } slot[3]=id; winder.ang[3]=0; } } q.cur=c; chose?.(q===jew?'j':'w',q.ids[c],c+1,q.n); } } }
function lower(dt,now){ choose(dt,now);
 const c=Math.round(s), x=c*P, mine=mod(c), pull=(haveD?span(t,1.40,1.95)*(1-span(t,3.42,3.90)):0), wide=(haveW?span(t,3.32,3.86):0), out=winder.box.visible=wide>.0005; u.foc.value=foc_=span(t,2.25,2.92)*(1-span(t,3.06,3.36)); u.fx.value=x+DX+-.36; low.position.x=x; u.ux.value=x-DX; u.wo.value=out?1:0; if(winder.hole) winder.hole.visible=out;
 // 抽屉就是柜子最下面那两格：关着的时候和柜子是同一个面，走近才拉开。右边是珠宝，看完推回去；左边是手表
 chest.g.visible=pull>.0005; chest.box.position.z=2.4*(pull-1); winder.box.position.z=2.9*(wide-1)+.2*wide; for(let i=0;i<N;i++) if(fronts[i]) fronts[i].forEach((o,j)=>o.position.z=i===mine?(j?3.1*wide:2.4*pull):0);
 if(chest.g.visible) for(const m of chest.j){ const d=m.userData; const mid=d.hh===.25, w=mid?.582:.7275, n=mid?5:8, a=((d.cell-jew.v*3+.5)%n+n)%n-.5, down_=!mid&&a>=3.5, hx=(a-(down_?4:0)-(mid?2:1.5))*w, lift=calm?0:.16*Math.sin(Math.PI*Math.min(1,Math.abs(jew.v-Math.round(jew.v))*2))*(.75+.25*Math.sin(d.cell*2.4)), hy=(mid?.25:down_?.17:.33)+.10+lift, hz=(mid?1.22:down_?1.92:.495)+d.h/2, sc=Math.max(.001,clamp((1.46-Math.abs(hx))/.22)); m.scale.setScalar(sc); d.sh.scale.setScalar(sc*(1+lift*.5)); m.position.set(hx,hy+d.near*.10,hz); m.rotation.x=-1.5+d.near*.22; d.sh.position.set(hx+.016+lift*.25,hy-lift-.006,hz+.020+lift*.2); d.sh.rotation.x=-Math.PI/2; d.sh.material.uniforms.fa.value=clamp(lift*7+d.near*.6,0,.8); m.material.uniforms.near.value=d.near*.9; }
 if(!out) return;
 // 灯一盏一盏亮，表盒跟着升上来一点
 const solo=1;
 // 换主表：中间的表枕翻半圈，翻到侧面时换上下一块；被换下来的那块回到它的表仓
 const fr=main.v-Math.round(main.v), flip=-fr*Math.PI, mate=slot.indexOf(WATCH.findIndex(w=>w[0]===main.ids[spin(main,Math.round(main.v)+(fr<0?-1:1))])), turnOf=j=>j===3||(j===mate&&fr)?flip:0, PZ=-.2, up_=f=>.26*Math.sin(Math.abs(f))**2;
 DRUM.forEach((q,j)=>{ const k=t>3.70+.035*j; u.wl.value[j]=damp(u.wl.value[j],k?1:.05,4.2,dt); if(!calm){ if(winder.stop===WATCH[slot[j]][0]) winder.ang[j]=damp(winder.ang[j],Math.round(winder.ang[j]/(Math.PI*2))*Math.PI*2,6,dt); else winder.ang[j]+=q[3]*dt*(.35+.65*u.wl.value[j]); } const o=winder.pads[j]; if(o){ const f=turnOf(j); o.rotation.order='YXZ'; o.rotation.y=f; o.position.x=q[0]-PZ*Math.sin(f); o.position.z=winder.sl[j]+PZ*(1-Math.cos(f))+up_(f); o.userData.shade.scale.x=q[2]*1.3*Math.max(.42,Math.cos(f)); o.userData.shade.position.z=-.243+winder.sl[j]; o.rotation.z=o.userData.shade.rotation.z=-winder.ang[j]; } winder.glass[j].position.z=.166+winder.sl[j]; winder.glass[j].material.uniforms.gv.value=Math.max(0,1-Math.abs(turnOf(j))*5); });
 winder.sw.value=((now*.16)%1.6)*2.6-1.6+lag.x*.25;
 // 点到的那只停下来，转正，往镜头这边走
 winder.w.forEach((m,i)=>{ const k=m.userData, j=slot.indexOf(i); m.visible=j>=0; if(j<0){ k.sh.visible=false; return; } const [px,py]=DRUM[j], z=-.093+winder.sl[j], r=winder.ang[j], f=turnOf(j); k.up=damp(k.up||0,winder.stop===m.name?1:0,4.4,dt); const e=ease(k.up), h=k.size*SIZE[j]*(1+.06*k.near+(j===3?.12:1)*e), cx=mix(px,0,e), cy=mix(py,6.36,e), zp=PZ+winder.sl[j], dx=-Math.sin(r)*h/2, dz=z-zp, y=f+clamp(lag.x*.10,-.1,.1); m.scale.setScalar(h); m.rotation.z=-r; m.rotation.y=y; m.position.set(cx+dx*Math.cos(y)+dz*Math.sin(f),cy-Math.cos(r)*h/2,zp-dx*Math.sin(y)+dz*Math.cos(f)+k.near*.05+e*.6+up_(f)); { const o=k.sh; o.visible=m.visible&&e<.9; o.material.uniforms.fa.value=Math.max(0,1-Math.abs(f)*3.5); o.scale.setScalar(h); o.rotation.copy(m.rotation); const off=.030*h*(1+e*3); o.position.set(m.position.x+off,m.position.y-off,z+.004+e*.6); } m.material.uniforms.near.value=k.near*.8+e*.5; });
}
function act(dt){
 const now=u.time.value-start, goal=road(walked());
 if(!hold){ if(!opened){ if(goal>.16) went=1; const w=went?1:goal; t=calm&&went?1:went?Math.min(1,t+dt*(ready?mix(.30,.62,span(t,0,.35)):t<.12?.3:0)):damp(t,ready?w:Math.min(w,.12),9,dt); if(t>=1&&ready) done(); } else { const g=Math.max(1,goal); t=calm?g:damp(t,g,5.5,dt); if(Math.abs(t-g)<.0004) t=g; } }
 if(lastT<.16&&t>=.16) Snd.door(); if(lastT<1.9&&t>=1.9) Snd.stop(1); if(lastT<3.82&&t>=3.82) Snd.stop(2); lastT=t;
 const was=s; if(!(grab&&grab.pan)){ s=calm?to:damp(s,to+hint,7.5,dt); if(Math.abs(s-to-hint)<.0005) s=to+hint; } if(t<.3||(t>1.35&&grab)) to=Math.round(to); const lap=Math.floor((s+.5)/N)*N; if(lap){ s-=lap; to-=lap; if(grab){ grab.s-=lap; grab.to-=lap; } u.spot.value.x-=lap*P; } sv=damp(sv,(s+lap-was)/Math.max(dt,.008),9,dt);
 const c=mod(Math.round(s)); for(let i=0;i<N;i++) if(cabs[i]) cabs[i].position.x=near4(i,s)*P; wall.position.x=s*P; wall.updateMatrixWorld(); if(c!==cab){ cab=c; Snd.bag(); turned?.(cab%2); }
 // 第一次开门后，柜子自己往旁边挪一点再回来，让客人知道可以左右划
 if(opened&&!hinted&&have[1]&&t<1.05){ hinted=now; } if(typeof hinted==='number'&&!calm){ const q=(now-hinted-.7)/1.5; hint=q>0&&q<1?Math.sin(q*Math.PI)**2*.13:0; if(q>=1) hinted=true; } else hint=0;
 const touched=at&&performance.now()-atT<1600; lag.x=damp(lag.x,touched?lag.tx||0:Math.sin(now*.4)*.35,2.4,dt); lag.y=damp(lag.y,touched?lag.ty||0:0,2.4,dt);
 setDay();
 shoot(t); lower(dt,now); u.level.value=calm?1:ease(now/1.4);
 const a=mix(calm?.02:.028+.018*Math.sin(now*.9)*ease((now-1.6)/1.5)+.03*ease((now-1.2)/1.6),1.95,span(t,.08,.86))*(ready?1:.35); L.rotation.y=-a; R.rotation.y=a; fade.value=1-span(t,.6,.84); L.visible=R.visible=fade.value>.01; for(const g of[L,R]) g.children[0].material.depthWrite=fade.value>.5;
 const sw=mix(-4,9,clamp(((now-.6)%7)/2.8)); for(const g of[L,R]) for(const o of g.children) if(o.material.uniforms.sweep) o.material.uniforms.sweep.value=sw;
 if(ready){
  u.rise.value=span(t,.28,.98);
  for(let i=0;i<4;i++){ const far=Math.abs(near4(i,s)-s), near=1-clamp(far*1.15-.1); u.lit.value[i]=damp(u.lit.value[i],have[i]?mix(.2,1,near*near*(3-2*near)):0,9,dt); if(cabs[i]) { cabs[i].visible=far<1.25&&(i===0||t>.5); } }
  u.rf.value=1-span(t,1.05,1.3); floor.position.x=back.position.x=motes.position.x=s*P;
  let hot=null; if(t>1.3){ hot=grab&&touched?lowAt(at[0],at[1]):null; const w=t>3.4, q=new Vector3(s*P+(w?-DX:DX)+(touched?lag.x*1.4:Math.sin(now*.5)*1.1),ZD+.6,1.2+Math.sin(now*.37)*.8); if(!w&&t>2.6) q.set(s*P+KEYS[3].aim.x+lag.x*.3,ZD+.5,KEYS[3].aim.z); if(t>3.9) q.set(s*P-DX+lag.x*.5,HW+.3,OUT-6.8); u.spot.value.lerp(q,1-Math.exp(-4*dt)); } else if(touched&&t>.9){ const h=cast(at[0],at[1],[wall]); if(h){ u.spot.value.lerp(h.point.setZ(.3),1-Math.exp(-7*dt)); if(grab&&!grab.pan) hot=under(at[0],at[1]); } } else u.spot.value.lerp(new Vector3(s*P+Math.sin(now*.5)*2.2,7.4+Math.cos(now*.37)*4,.3),1-Math.exp(-3*dt));
  u.spotI.value=.8*span(t,.6,.95); u.key.value.set((u.spot.value.x-s*P)*.4-1.5,u.spot.value.y*.4+9,7);
  // 划过去的时候，商品跟着柜子微微侧身；手指按住的那件往前走一点
  for(const id in items){ const m=items[id], d=m.userData; if(d.cab==='w'||d.cab==='d'){ d.near=damp(d.near,hot===id?1:0,d.cab==='d'?5:8,dt); continue; } if(!cabs[d.cab].visible) continue; d.near=damp(d.near,hot===id?1:0,8,dt); m.material.uniforms.near.value=d.near; m.position.set(d.home.x,d.home.y,d.home.z+d.near*.35); m.rotation.y=clamp((s-near4(d.cab,s))*.16+sv*.02,-.14,.14); }
 }
 { const q=pin.style; q.setProperty('--f',foc_.toFixed(3)); q.setProperty('--c',Math.max(foc_,span(t,3.8,4)).toFixed(3)); } shade.style.transform=`scaleY(${(1-.32*span(t,.5,.95)-.42*span(t,2.1,2.4)*(1-span(t,2.6,2.92)+span(t,3.1,3.25)-span(t,3.6,3.95))).toFixed(3)})`;
 for(const{e,a:p}of says){ const d=t-p, o=clamp(1-(Math.abs(d)-.12)/.2)*(p===0?ease(now-1):1); e.style.opacity=o.toFixed(3); e.style.visibility=o>.02?'visible':'hidden'; e.style.transform=`translateY(${(-d*70).toFixed(1)}px)`; e.classList.toggle('live',o>.6); }
}
function draw(){ if(floor&&t<.97){ floor.visible=false; if(motes) motes.visible=false; world.scale.y=-1; u.side.value=-1; world.updateMatrixWorld(true); r.setRenderTarget(rt); r.render(scene,camera); r.setRenderTarget(null); world.scale.y=1; u.side.value=1; floor.visible=true; if(motes) motes.visible=true; } r.render(scene,camera); }
const resize=()=>{ const w=canvas.clientWidth, h=canvas.clientHeight; if(!w||!h) return; W=w; H=h; r.setPixelRatio(dpr); r.setSize(w,h,false); const a=Math.round(w*dpr), b=Math.round(h*dpr); rt.setSize(a>>1,b>>1); u.res.value.set(a,b); camera.aspect=w/h; if(motes) motes.material.uniforms.px.value=b*1.7; };
new ResizeObserver(resize).observe(canvas); let seen=true; new IntersectionObserver(e=>seen=e[0].isIntersecting).observe(canvas);
let last=0; const tick=dt=>{ u.time.value+=dt; act(dt); draw(); };
// 手机跟不上时自动降一点清晰度，保证划得顺
const loop=n=>{ if(!window.HOLD) requestAnimationFrame(loop); const raw=(n-last)/1000; last=n; if(!seen||document.hidden||busy()){ if(setDay()&&seen) draw(); return; } tick(Math.min(raw,.05)); if(raw<.2&&!window.HOLD){ slow=mix(slow,raw,.05); if(slow>.026&&dpr>1.2){ dpr=Math.max(1.2,dpr-.3); slow=.016; resize(); } } };
const show=()=>{ setDay(true); resize(); requestAnimationFrame(n=>{ last=n; root.classList.add('shown'); loop(n); }); };
// 商品在屏幕上的位置，点进档案时图片从这里变过去
const rect=id=>{ const m=items[id]?.userData.cab===cab||!items[id+'~']?items[id]:items[id+'~']; if(!m) return null; const d=m.userData, w=d.h*d.r/2, b=canvas.getBoundingClientRect(), q=(d.box?[[d.box[0],d.box[2]],[d.box[1],d.box[3]]]:[[-w,0],[w,d.h]]).map(([x,y])=>new Vector3(x,y,d.box?.34:.1).applyMatrix4(m.matrixWorld).project(camera)); return {x:b.left+(q[0].x+1)/2*W,y:b.top+(1-q[1].y)/2*H,w:(q[1].x-q[0].x)/2*W,h:(q[1].y-q[0].y)/2*H}; };
const api={jew,main,swap,slot,open,go,rect,tick,down,walked,winder,get opened(){return opened},get t(){return t},set t(v){ t=lastT=v; hold=true; if(v>=1&&!opened) open(); },free(){hold=false},get s(){return s},set s(v){s=to=v;hinted=true},info:()=>r.info.render,items,u,camera,cabs}; window.F=api; api.done=build(); return api; }
