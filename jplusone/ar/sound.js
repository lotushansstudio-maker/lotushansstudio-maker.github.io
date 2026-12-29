// 很轻的音效，全部由程序合成：皮革摩擦、金属锁扣、放东西
const Snd=(()=>{ let c,out,on=true,noise,rub;
  const boot=()=>{ if(c)return c.resume(); c=new (window.AudioContext||webkitAudioContext)(); out=c.createGain(); out.gain.value=.55; out.connect(c.destination);
    noise=c.createBuffer(1,c.sampleRate*2,c.sampleRate); const d=noise.getChannelData(0); let b=0; for(let i=0;i<d.length;i++){ b=.86*b+.14*(Math.random()*2-1); d[i]=b*2.4; }
    const s=c.createBufferSource(), f=c.createBiquadFilter(); s.buffer=noise; s.loop=true; f.type='bandpass'; f.frequency.value=900; f.Q.value=.6; rub=c.createGain(); rub.gain.value=0; s.connect(f).connect(rub).connect(out); s.start(); };
  const ping=(f,t,g,d)=>{ const o=c.createOscillator(), a=c.createGain(); o.frequency.value=f; a.gain.setValueAtTime(0,t); a.gain.linearRampToValueAtTime(g,t+.002); a.gain.exponentialRampToValueAtTime(.0001,t+d); o.connect(a).connect(out); o.start(t); o.stop(t+d+.02); };
  const puff=(f,t,g,d,q=.7)=>{ const s=c.createBufferSource(), l=c.createBiquadFilter(), a=c.createGain(); s.buffer=noise; l.type='bandpass'; l.frequency.value=f; l.Q.value=q; a.gain.setValueAtTime(0,t); a.gain.linearRampToValueAtTime(g,t+d*.15); a.gain.exponentialRampToValueAtTime(.0001,t+d); s.connect(l).connect(a).connect(out); s.start(t,Math.random()); s.stop(t+d+.02); };
  const run=f=>(...a)=>{ if(!c||!on)return; f(c.currentTime+.005,...a); };
  return { boot, toggle(){ on=!on; if(c) out.gain.setTargetAtTime(on?.55:0,c.currentTime,.03); return on; },
    lock:run(t=>{ puff(3200,t,.10,.03,2); ping(2350,t,.05,.09); ping(3710,t,.025,.07); puff(2600,t+.12,.16,.04,2); ping(1980,t+.12,.07,.12); ping(4120,t+.12,.02,.08); }),
    shut:run(t=>{ puff(420,t,.35,.13); puff(2600,t+.03,.08,.03,2); ping(2100,t+.03,.03,.08); }),
    drop:run(t=>{ puff(300,t,.38,.15); puff(1100,t,.10,.09); }), no:run(t=>{ puff(520,t,.20,.07); puff(460,t+.09,.16,.07); }), tap:run(t=>puff(1500,t,.09,.035,1.2)),
    // 金粉散开或聚拢：很轻的沙声加几点细碎的高音
    dust:run((t,g=1)=>{ puff(5200,t,.05*g,.5,.8); for(let i=0;i<5;i++) ping(2600+Math.random()*2600,t+.04+Math.random()*.35,.012*g,.16); }),
    rub(v){ if(c) rub.gain.setTargetAtTime(on?Math.min(.13,v*.13):0,c.currentTime,.05); } };
})();
