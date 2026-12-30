// 嘉一奢品手机网站：同一套内容，两种外观（k 黑，w 白）
const $=i=>document.getElementById(i), all=q=>[...document.querySelectorAll(q)];
const P=[ // w：大约的宽度（厘米），只给包用
 {id:'real',name:'Chanel 迷你口盖包',desc:'黑色菱格皮，金色链条',t:'包袋',w:19.7,real:1,handle:1},
 {id:'hobo',name:'Chanel 粗链手袋',desc:'黑色菱格皮，复古金色粗链',t:'包袋',w:23,back:'cut/hobo-b.webp',shots:5,palm:1},
 {id:'moon',name:'Chanel 半月包',desc:'深灰色荔枝纹皮，银色链条',t:'包袋',w:30,shots:4,palm:1},
 {id:'kelly',name:'Hermès Kelly',desc:'黑色牛皮，金色扣',t:'包袋',w:28,handle:1},
 {id:'lady',name:'Dior Lady Dior',desc:'白色藤格纹，黑色提手',t:'包袋',w:17,handle:1},
 {id:'triomphe',name:'Celine Triomphe',desc:'酒红色牛皮，金色扣',t:'包袋',w:22.5},
 {id:'noe',name:'Louis Vuitton Noé',desc:'老花水桶包',t:'包袋',w:27,handle:1},
 {id:'saddle',name:'Dior Saddle',desc:'黑色牛皮',t:'包袋',w:25,handle:1},
 {id:'sub',name:'Rolex Submariner',desc:'黑色表盘，钢表带',t:'腕表'},
 {id:'grey',name:'Celine Triomphe',desc:'浅灰色牛皮，金色扣',t:'包袋',w:22.5},
 {id:'c255',name:'Chanel 口盖包',desc:'黑色菱格皮，金色链扣',t:'包袋',w:25.5},
 {id:'serpenti',name:'Bulgari Serpenti',desc:'金色蛇形手镯',t:'首饰'},
 {id:'tank',name:'Cartier Tank',desc:'金色表壳，黑色表带',t:'腕表'},
 {id:'clara',name:'Celine Boston',desc:'老花圆筒包，棕色皮',t:'包袋',w:20,handle:1},
 {id:'panther',name:'Cartier Panthère',desc:'金色猎豹手镯',t:'首饰'},
 {id:'santos',name:'Cartier Santos',desc:'钢表带',t:'腕表'},
 {id:'birkin',name:'Hermès Birkin',desc:'白色鳄鱼皮',t:'包袋',w:30,handle:1},
 {id:'tote',name:'Dior Book Tote',desc:'深蓝色提花布',t:'包袋',w:36,handle:1},
 {id:'daytona',name:'Rolex Daytona',desc:'白色表盘，钢表带',t:'腕表'},
 {id:'alhambra',name:'Van Cleef Alhambra',desc:'五花手链，黑玛瑙',t:'首饰',src:'film/alhambra.webp'},
 {id:'bzero',name:'Bulgari B.zero1',desc:'黄金戒指',t:'首饰',src:'film/bzero.webp'},
 {id:'earring',name:'Van Cleef Alhambra 耳环',desc:'白贝母',t:'首饰',src:'film/earring.webp'},
 {id:'gmt',name:'Rolex GMT-Master II',desc:'黑色表盘，钢表带',t:'腕表'} ];
for(const p of P) p.src??=`cut/${p.id}.webp`;
const by=Object.fromEntries(P.map(p=>[p.id,p]));

function dress(look){
  for(const el of all('.scene')) el.querySelector('.bg').src=`img/${el.dataset.s}-${look}.webp`;
  const b=$('look'); b.textContent=look==='k'?'浅色':'深色'; b.setAttribute('aria-label',look==='k'?'换成浅色外观':'换成深色外观');
  document.querySelector('meta[name=theme-color]')?.remove(); const m=document.createElement('meta'); m.name='theme-color'; m.content=look==='k'?'#070203':'#e6dccd'; document.head.append(m); }
Look.on(dress); dress(Look.now);
$('look').onclick=()=>{ Snd.boot(); Snd.tap(); Look.flip(); };

/* 灯：滑到哪一屏，哪一屏亮起来 */
const io=new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting) e.target.classList.add('on'); }),{threshold:.18}); all('.scene').forEach(e=>io.observe(e));

/* 三维收藏柜。手机不支持时，下面的内容照常能看 */
let film; const filmed=import('./film.js').then(m=>{ film=m.mount({root:$('film'),by,Look,Snd,busy:()=>!$('ar').hidden||$('home').hidden||!!document.querySelector('dialog[open]')}); return film.done; }).then(()=>{ if(location.hash==='#cab') film.jump(1); }).catch(e=>{ console.error(e); $('film').classList.add('none'); });

/* 今日到货：横着滑，滑到中间的那件灯最亮，两边的转开 */
{ const f=$('fresh'); f.append(...['hobo','moon','saddle','c255','grey','sub','clara','tank','tote','panther'].map(i=>by[i]).map(p=>{ const a=document.createElement('a'), d=document.createElement('div'), i=new Image(), b=document.createElement('b'), s=document.createElement('span'); a.href='#p-'+p.id; i.src=p.src; i.alt=''; i.loading='lazy'; if(p.t!=='包袋') i.style.maxHeight='62%'; d.append(i); b.textContent=p.name; s.textContent=p.desc; a.append(d,b,s); return a; }));
  let q=0; const lay=()=>{ q=0; const m=f.scrollLeft+f.clientWidth/2; for(const a of f.children){ const k=Math.max(-1.4,Math.min(1.4,(a.offsetLeft+a.offsetWidth/2-m)/a.offsetWidth)); a.style.setProperty('--k',k.toFixed(3)); a.style.setProperty('--n',Math.max(0,1-Math.abs(k)).toFixed(3)); } }; f.addEventListener('scroll',()=>{ q||=requestAnimationFrame(lay); },{passive:true}); new ResizeObserver(lay).observe(f); lay();
  const io=new IntersectionObserver(([e])=>{ if(!e.isIntersecting) return; io.disconnect(); f.classList.add('in'); f.scrollTo({left:f.children[0].offsetLeft-(f.clientWidth-f.children[0].offsetWidth)/2,behavior:'smooth'}); },{threshold:.5}); io.observe(f); }

/* 放大镜：先自己走一段给客人看，手指按上去就跟手指 */
{ const l=$('loupe'), g=l.querySelector('i'), Z=2.4; let x=.3,y=.4,tx=.3,ty=.4,on=0,hand=false; const step=()=>{ const w=l.clientWidth,h=l.clientHeight,s=g.offsetWidth; x+=(tx-x)*.2; y+=(ty-y)*.2; g.style.transform=`translate(${x*w-s/2}px,${y*h-s/2}px)`; g.style.backgroundSize=`${l.firstElementChild.offsetWidth*Z}px ${h*Z}px`; g.style.backgroundPosition=`${-(x*w*Z-s/2)}px ${-(y*h*Z-s/2)}px`; if(Math.abs(tx-x)+Math.abs(ty-y)>.0008) requestAnimationFrame(step); else on=0; }, go=()=>{ if(!on){ on=1; requestAnimationFrame(step); } };
  const move=e=>{ const b=l.getBoundingClientRect(); hand=true; tx=Math.max(.05,Math.min(.95,(e.clientX-b.left)/b.width)); ty=Math.max(.05,Math.min(.95,(e.clientY-b.top-(e.pointerType==='touch'?64:0))/b.height)); go(); }; l.addEventListener('pointerdown',move); l.addEventListener('pointermove',move); new ResizeObserver(go).observe(l);
  addEventListener('scroll',()=>{ if(hand||$('home').hidden) return; const b=l.getBoundingClientRect(), k=1-(b.top+b.height/2)/innerHeight; if(k<-.2||k>1.2) return; tx=.2+.6*k; ty=.42+.14*Math.sin(k*5); go(); },{passive:true}); }

/* 寄售和典藏志 */
$('sellform').onsubmit=e=>{ e.preventDefault(); say(`你好，我想评估一件：${$('model').value.trim()}。处理方式：${document.querySelector('[name=way]:checked').value}。照片我另外发给你。`); };
const READS=[['一只包的五金，怎么看新旧','macro',`<p>五金是一只包最诚实的地方。皮面可以保养，金属上的划痕和磨损很难抹掉。</p><h3>先看经常碰的位置</h3><p>转扣、锁头底部和底钉最容易留下痕迹。细小的划痕属于正常使用，露出底层金属就要在成色里写明。</p><h3>再看边缘和刻印</h3><p>边角是否圆滑，刻印是否清楚、深浅是否均匀。打磨过度的五金，边缘会变钝，刻印会变浅。</p>`],['稀有皮在家怎么养护','skin',`<p>鳄鱼皮这类稀有皮怕水、怕晒，也怕太干。</p><h3>用完擦一擦</h3><p>用干净的软布顺着鳞片方向轻擦。沾到水马上吸干，不要用力搓，也不要用吹风机。</p><h3>收起来要透气</h3><p>里面塞上无酸纸保持形状，套防尘袋，放在阴凉通风的地方。</p>`],['一件珠宝，几段人生','drawer',`<p>珠宝很少只陪一个人。它可能是一份礼物，一次纪念，后来又被交到另一个人手里。</p><h3>留下能留下的</h3><p>证书、盒子、购买单据，都能帮下一位主人认识它。找不到也没关系，如实写明就好。</p>`]];
document.querySelector('.arts').append(...READS.map(([t,p,h])=>{ const b=document.createElement('button'), d=document.createElement('div'), i=new Image(), s=document.createElement('b'); b.type='button'; i.loading='lazy'; i.src=`film/p-${p}.jpg`; i.alt=''; s.textContent=t; d.append(i); b.append(d,s); b.onclick=()=>{ $('read-d').querySelector('h2').textContent=t; $('read-d').querySelector('div').innerHTML=h; pop('read-d'); }; return b; }));
{ const pics=all('.arts img'); addEventListener('scroll',()=>{ if($('home').hidden) return; for(const i of pics){ const b=i.parentNode.getBoundingClientRect(); if(b.bottom>0&&b.top<innerHeight) i.style.transform=`translateY(${((b.top+b.height/2)/innerHeight-.5)*-14}%)`; } },{passive:true}); }

/* 全部商品 */
let kind='全部'; const pic=p=>{ const a=document.createElement('a'); a.className='card'; a.href='#p-'+p.id; const d=document.createElement('div'), i=new Image(), b=document.createElement('b'), s=document.createElement('span'); d.className='pic'; i.loading='lazy'; i.src=p.src; i.alt=''; if(p.t!=='包袋') i.style.maxHeight='66%'; d.append(i); b.textContent=p.name; s.textContent=p.desc; a.append(d,b,s); return a; };
const list=()=>{ document.querySelector('.grid').replaceChildren(...P.filter(p=>kind==='全部'||p.t===kind).map(pic)); all('.chips button').forEach(b=>b.setAttribute('aria-pressed',b.textContent===kind)); };
document.querySelector('.chips').append(...['全部','包袋','腕表','首饰'].map(k=>{ const b=document.createElement('button'); b.type='button'; b.textContent=k; b.onclick=()=>{ Snd.tap(); kind=k; list(); }; return b; })); list();

/* 试包：进网站后先悄悄下载，点进商品时已经差不多了 */
let ar, arP; const load=()=>arP??=import('./ar.js').then(m=>ar=m).catch(e=>{ arP=null; throw e; });
const early=()=>{ if(!navigator.connection?.saveData) load().then(m=>m.warm()).catch(()=>{}); };
// 先让三维柜子下载完，再下识别文件，免得抢网速
filmed.finally(()=>setTimeout(early,800));
const bags=P.filter(p=>p.w).slice(0,7);
$('swap').append(...bags.map(p=>{ const b=document.createElement('button'), i=new Image(); b.type='button'; b.dataset.id=p.id; b.setAttribute('aria-label','换成 '+p.name+' '+p.desc); i.src=p.src; i.alt=''; b.append(i); b.onclick=()=>{ Snd.tap(); wear(p); ar.pick(p); }; return b; }));
let item=null; const wear=p=>{ item=p; all('#swap button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.id===p.id)); };

/* 地址：#p-kelly 是商品，#try-kelly 是试包，#all 是全部。手机的返回键可以用 */
let from=0, shown='home', tapped=false;
function go(){ const h=location.hash.slice(1), m=h.match(/^(p|try)-(\w+)$/), p=m&&by[m[2]], link=tapped; tapped=false;
  all('dialog[open]').forEach(d=>d.close());
  if(p?.w&&m[1]==='try'){ $('ar').hidden=false; document.documentElement.style.overflow='hidden'; wear(p); load().then(a=>{ if(location.hash.slice(1)===h) a.open(p); }).catch(()=>{ $('tip').textContent='没有加载成功，请检查网络再试。'; }); return; }
  if(!$('ar').hidden){ ar?.close(); $('ar').hidden=true; document.documentElement.style.overflow=''; }
  const page=p?'p-'+p.id:h==='all'?'all':'home'; if(shown==='home'&&page!=='home') from=scrollY;
  $('home').hidden=page!=='home'; $('all').hidden=page!=='all'; $('item').hidden=!p; $('try').hidden=!p?.w; item=p||null;
  if(p){ $('p-img').src=$('p-ref').src=p.src; $('p-img').alt=p.name; $('p-name').textContent=p.name; $('p-desc').textContent=p.desc; $('try').href='#try-'+p.id; $('zoom').style.height=p.t==='包袋'?'':'30%'; if(p.w) early();
    $('p-size').textContent=(p.real?'宽 19.7、高 14.5、厚 8 厘米。':p.w?`宽约 ${p.w} 厘米${p.shots?"，估算，等实物测量":""}。`:'尺寸待补。')+'成色以实拍照片和鉴定说明为准。';
    $('p-shots').hidden=!p.shots; $('p-shots').querySelector('div').replaceChildren(...Array.from({length:p.shots||0},(_,i)=>{ const m=new Image(); m.loading='lazy'; m.src=`shots/${p.id}${i}.webp`; m.alt=`${p.name} 实拍第 ${i+1} 张`; return m; })); }
  if(page==='home'){ const el=link&&h&&$(h); if(h==='cab'&&link) film?.jump(1); else if(el&&h!=='home') el.scrollIntoView({behavior:shown==='home'?'smooth':'auto'}); else if(shown!=='home') scrollTo(0,from); } else if(shown!==page) scrollTo(0,0);
  shown=page; }
addEventListener('hashchange',()=>{ window.__moved=true; go(); }); tapped=true; go();
document.addEventListener('click',e=>{ const a=e.target.closest('a[href^="#"]'); if(!a) return; Snd.boot(); Snd.tap(); tapped=true; const d=a.closest('dialog'); if(d) d.close(); if(a.getAttribute('href')===location.hash){ if(location.hash==='#cab') return film?.jump(1); const el=$(location.hash.slice(1)); el?.scrollIntoView({behavior:'smooth'}); } });

/* 弹层 */
const pop=d=>{ Snd.boot(); Snd.tap(); $(d).showModal(); };
$('menu').onclick=()=>pop('menu-d'); all('[data-x]').forEach(b=>b.onclick=()=>{ Snd.tap(); b.closest('dialog').close(); });
all('dialog').forEach(d=>d.addEventListener('click',e=>{ if(e.target===d) d.close(); }));
const say=t=>{ $('ask-t').textContent=t; $('copy').textContent='复制这段话'; pop('ask-d'); }, ask=()=>say(item?`你好，我想咨询这件：${item.name}，${item.desc}。还在吗？`:'你好，我想咨询嘉一的商品。');
$('ask').onclick=$('ar-ask').onclick=ask;
$('copy').onclick=async()=>{ Snd.tap(); try{ await navigator.clipboard.writeText($('ask-t').textContent); $('copy').textContent='复制好了'; }catch(e){ $('copy').textContent='请长按文字复制'; } };
$('zoom').onclick=()=>{ $('zoom-d').querySelector('img').src=item.src; pop('zoom-d'); const d=$('zoom-d').firstElementChild; d.scrollTo((d.scrollWidth-d.clientWidth)/2,120); };
