// 从手部关键点算出包该出现在哪里、画多大。坐标：米，x 向右，y 向上，z 朝向镜头。
const CHAIN=[[0,9],[9,10],[10,11],[11,12]], TAU=Math.PI*2;
class Euro{ // One Euro 滤波：慢时稳，快时跟得上
  constructor(cut,beta){this.c=cut;this.b=beta;this.x=null;this.d=0}
  f(v,dt){ if(this.x===null||!dt){this.x=v;return v} const a=c=>{const r=TAU*c*dt;return r/(r+1)}; this.d+=((v-this.x)/dt-this.d)*a(1); this.x+=(v-this.x)*a(this.c+this.b*Math.abs(this.d)); return this.x }
}
export function tracker(){
  let P2,Z,t0,len,fist;
  const reset=()=>{ P2=Array.from({length:42},()=>new Euro(1.8,.03)); Z=new Euro(.7,.05); t0=null; len=null; fist=null; };
  reset();
  // 返回画面像素坐标的关键点，以及手掌处每厘米多少像素
  function solve(r,W,H,handCm,t){
    const w=(r.worldLandmarks||[])[0], q=r.landmarks[0]; if(!w||!q) return null;
    const dt=t0===null?0:Math.max(.005,Math.min(.1,t-t0)); t0=t;
    let L=0; for(const[a,b]of CHAIN) L+=Math.hypot(w[a].x-w[b].x,w[a].y-w[b].y,w[a].z-w[b].z);
    len=len===null?L:len+(L-len)*.06; const k=handCm/100/len, P=w.map(p=>[p.x*k,-p.y*k,-p.z*k]);
    // 画面里的手有多大，除以真实的手有多大，就是每厘米多少像素
    const px=(a,b)=>Math.hypot((q[a].x-q[b].x)*W,(q[a].y-q[b].y)*H), mid=f=>P.reduce((s,p,i)=>s+f(p,i),0)/21, X=i=>q[i].x*W, Y=i=>q[i].y*H;
    const mx=mid((p,i)=>X(i)),my=mid((p,i)=>Y(i)),ax=mid(p=>p[0]),ay=mid(p=>p[1]);
    let cm=Math.sqrt(mid((p,i)=>(X(i)-mx)**2+(Y(i)-my)**2)/Math.max(1e-6,mid(p=>(p[0]-ax)**2+(p[1]-ay)**2)))/100;
    const pts=q.map((p,i)=>[P2[i*2].f(p.x*W,dt),P2[i*2+1].f(p.y*H,dt)]), mean=a=>[0,1].map(c=>a.reduce((s,i)=>s+pts[i][c],0)/a.length);
    // 手指弯起来就是提着，摊开就是托着
    const d=(a,b)=>Math.hypot(P[a][0]-P[b][0],P[a][1]-P[b][1],P[a][2]-P[b][2]); let c=0; for(const m of[5,9,13,17]) c+=d(m+3,0)/d(m,0)/4;
    fist=fist===null?c:fist+(c-fist)*Math.min(1,dt*6); 
    // 握拳时手指蜷着，改用掌宽和掌长来量，更可靠
    const b=handCm/18, flat=Math.max(px(5,17)/6.4,px(0,9)/9.3)/b, w1=Math.max(0,Math.min(1,(1.45-fist)/.25)); cm=Z.f(cm+(Math.max(cm,flat)-cm)*w1,dt);
    return {pts,cm,open:fist,palm:mean([0,0,5,9,13,17]),grip:mean([6,7,8,10,11,12,14,15,16,18,19,20]),near:P[0][2]-(P[9][2]+P[13][2]+P[10][2]+P[14][2])/4};
  }
  return {solve,reset};
}
