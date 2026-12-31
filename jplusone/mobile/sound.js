// 音效：全部是短的真实录音，没有背景音。客人点过一次屏幕后才会响（浏览器的规定），菜单里可以关
const Snd=(()=>{ let c,out,on=true,want=0; const buf={}, turn={}, subs=[]; try{ on=localStorage.getItem('sound')!=='off'; }catch(e){}
  const boot=()=>{ if(c){ if(c.state!=='running') c.resume().catch(()=>{}); return; } const C=window.AudioContext||window.webkitAudioContext; if(!C) return; c=new C(); out=c.createGain(); out.gain.value=on?1:0; out.connect(c.destination); c.onstatechange=late;
    for(const n in SFX) buf[n]=c.decodeAudioData(Uint8Array.from(atob(SFX[n]),x=>x.charCodeAt(0)).buffer).catch(()=>null); };
  // 第一次推门时手还没松开，浏览器不让响；松手后门还在开，就补上这一声
  const late=()=>{ if(c.state==='running'&&Date.now()-want<1600){ want=0; play('door'); } };
  for(const e of['pointerup','touchend','keydown']) addEventListener(e,boot,{passive:true,capture:true});
  const play=async(n,wait=0,v=1)=>{ if(!on||document.hidden||c?.state!=='running') return; const at=Date.now(), b=await buf[n]; if(!b||Date.now()-at>300) return; const s=c.createBufferSource(), g=c.createGain(); g.gain.value=v; s.buffer=b; s.connect(g).connect(out); s.start(c.currentTime+wait); (Snd.log??=[]).push(n); };
  // 同一类声音轮着用，不会每次一模一样
  const next=(k,n)=>{ turn[k]=(turn[k]||0)%n+1; return k+turn[k]; }, none=()=>{};
  return { boot, play, door(){ if(c?.state==='running') play('door'); else want=Date.now(); }, stop:n=>play('stop'+n), bag:()=>play(next('bag',2),.08), jew:()=>play(next('jew',3)), watch:()=>play(next('watch',2)), take:()=>play('take'), drop:()=>play('bag1'),
    get on(){ return on; }, watchOn(f){ subs.push(f); f(on); }, toggle(){ on=!on; try{ localStorage.setItem('sound',on?'on':'off'); }catch(e){} if(c) out.gain.setTargetAtTime(on?1:0,c.currentTime,.02); subs.forEach(f=>f(on)); if(on) play('take'); return on; },
    tap:none, dust:none, rub:none }; })();
