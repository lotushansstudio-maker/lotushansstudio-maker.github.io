// 柜子以下的三处动效，都由手指下滑的距离控制，停手就停。近看：镜头推近五金、走线、皮面；委托：空格子的灯亮起来；结尾：柜门合上
const $=q=>document.querySelector(q), clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), mix=(a,b,t)=>a+(b-a)*t, ease=t=>{ t=clamp(t); return t*t*(3-2*t); };
const near=$('#near'), bag=$('.bag'), lines=[...document.querySelectorAll('.tx>div')], sell=$('#sell'), niche=$('.niche'), about=$('#about'), pin3=$('.pin3'), end=$('.end'), home=$('#home');
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
// 每一站：看包上的哪一点（0 到 1），放多大（1 等于图片原大）
const wide=()=>Math.min(innerWidth,460)*.8/1026, STOPS=[[.5,.5,0],[.5,.665,.98],[.17,.565,1.02],[.79,.27,1.12],[.5,.5,0]];
const dress=l=>{ const [a,b]=niche.children; a.src=`film/${l}_niche0.webp`; b.src=`film/${l}_niche1.webp`; }; Look.on(dress); dress(Look.now);
const run=el=>{ const b=el.getBoundingClientRect(); return clamp(-b.top/Math.max(1,b.height-innerHeight)); };
function paint(){ if(home.hidden) return;
 let b=near.getBoundingClientRect(); if(b.top<innerHeight&&b.bottom>0){
  const p=calm?0:run(near)*4.35-.12, i=clamp(Math.floor(p),0,3), f=ease((p-i-.42)/.58), A=STOPS[i], B=STOPS[i+1], w=wide(), z=q=>q[2]||w, s=Math.exp(mix(Math.log(z(A)),Math.log(z(B)),f)), x=mix(A[0],B[0],f), y=mix(A[1],B[1],f);
  bag.style.transform=`scale(${s.toFixed(4)}) translate(${((.5-x)*1026).toFixed(1)}px,${((.5-y)*666).toFixed(1)}px)`; bag.style.setProperty('--glint',(100-((p*.62+.1)%1)*100).toFixed(1)+'%');
  lines.forEach((e,j)=>{ const d=p-j, o=j===0?clamp(1-(d-.42)/.2):j===4?clamp((d+.22)/.2):clamp((d+.2)/.2)*clamp(1-(d-.45)/.18); e.style.opacity=o.toFixed(3); e.style.transform=`translateY(${(clamp(-d,-1,1)*18*(1-o)).toFixed(1)}px)`; }); }
 b=niche.getBoundingClientRect(); if(b.top<innerHeight&&b.bottom>0) niche.style.setProperty('--p',calm?1:ease((innerHeight*.72-b.top)/(innerHeight*.62)).toFixed(3));
 b=about.getBoundingClientRect(); if(b.top<innerHeight&&b.bottom>0){ const p=calm?1:run(about), a=mix(63,0,ease((p-.3)/.5)), e=ease((p-.82)/.14); pin3.style.setProperty('--l',-a+'deg'); pin3.style.setProperty('--r',a+'deg'); pin3.style.setProperty('--e',e.toFixed(3)); end.style.pointerEvents=e>.6?'auto':'none'; $('.story').style.opacity=clamp(1-(p-.45)/.2).toFixed(3); }
}
let want=false; const ask=()=>{ if(!want){ want=true; requestAnimationFrame(()=>{ want=false; paint(); }); } };
addEventListener('scroll',ask,{passive:true}); addEventListener('resize',ask); new MutationObserver(ask).observe(home,{attributes:true}); paint();
