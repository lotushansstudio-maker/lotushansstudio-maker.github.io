// 嘉一奢品手机网站：同一套内容，两种外观（k 黑，w 白）
// 咨询方式：wa 是 WhatsApp 号码（只写数字，带国家码），wx 是微信号。留空就不指定
const CONTACT=window.CONTACT||{wa:'',wx:''};
const $=i=>document.getElementById(i), all=q=>[...document.querySelectorAll(q)];
const P=[ // w：大约的宽度（厘米），只给包用。new：新近入藏
 {id:'hobo',name:'Chanel 粗链手袋',desc:'黑色菱格皮，复古金色粗链',t:'包袋',w:23,back:'cut/hobo-b.webp',shots:5,palm:1,new:1},
 {id:'moon',name:'Chanel 半月包',desc:'深灰色荔枝纹皮，银色链条',t:'包袋',w:26,shots:4,palm:1,new:1},
 {id:'kelly',name:'Hermès Kelly',desc:'黑色牛皮，金色扣',t:'包袋',w:28,handle:1},
 {id:'daytona',name:'Rolex Daytona',desc:'白色表盘，钢表带',t:'腕表'},
 {id:'birkin',name:'Hermès Birkin',desc:'白色鳄鱼皮',t:'包袋',w:25,handle:1},
 {id:'c1112f',name:'Chanel 11.12 口盖包',desc:'黑色菱格皮，金色链条',t:'包袋',w:25.5},
 {id:'alhambra',name:'Van Cleef Alhambra',desc:'五花手链，黑玛瑙',t:'首饰'},
 {id:'triomphe',name:'Celine Triomphe',desc:'酒红色牛皮，金色扣',t:'包袋',w:18.5,new:1},
 {id:'lady',name:'Dior Lady Dior',desc:'浅色藤格纹，黑色提手',t:'包袋',w:17,handle:1},
 {id:'nautilus',name:'Patek Philippe Nautilus',desc:'蓝色表盘，钢表带',t:'腕表',new:1},
 {id:'noe',name:'Louis Vuitton Noé',desc:'老花水桶包',t:'包袋',w:27,handle:1},
 {id:'serpenti',name:'Bulgari Serpenti',desc:'金色蛇形手镯，镶钻',t:'首饰',new:1},
 {id:'saddle',name:'Dior Saddle',desc:'黑色牛皮',t:'包袋',w:25,handle:1},
 {id:'kellyw',name:'Hermès Kelly',desc:'白色鳄鱼皮',t:'包袋',w:28,handle:1},
 {id:'c255',name:'Chanel 2.55 口盖包',desc:'黑色菱格皮，金色链扣',t:'包袋',w:25.5},
 {id:'tank',name:'Cartier Tank',desc:'金色表壳镶钻，黑色表带',t:'腕表'},
 {id:'panther',name:'Cartier Panthère',desc:'金色猎豹手镯',t:'首饰'},
 {id:'grey',name:'Celine Triomphe',desc:'浅灰色牛皮，金色扣',t:'包袋',w:18.5},
 {id:'sub',name:'Rolex Submariner',desc:'黑色表盘，钢表带',t:'腕表'},
 {id:'clara',name:'Celine Boston',desc:'老花圆筒包，棕色皮',t:'包袋',w:20,handle:1},
 {id:'love',name:'Cartier Love',desc:'黄金手镯',t:'首饰'},
 {id:'tote',name:'Dior Book Tote',desc:'深蓝色提花布',t:'包袋',w:36,handle:1},
 {id:'santos',name:'Cartier Santos',desc:'钢表带',t:'腕表'},
 {id:'mop',name:'Van Cleef Alhambra',desc:'五花手链，白贝母',t:'首饰'},
 {id:'gmt',name:'Rolex GMT-Master II',desc:'黑色表盘，蓝红表圈',t:'腕表'},
 {id:'bzero',name:'Bulgari B.zero1',desc:'黄金戒指',t:'首饰'},
 {id:'earring',name:'Van Cleef Alhambra 耳环',desc:'白贝母',t:'首饰'},
 {id:'birkinb',name:'Hermès Birkin',desc:'黑色鳄鱼皮，银色扣镶钻',t:'包袋',w:25,handle:1},
 {id:'kelly25',name:'Hermès Kelly',desc:'黑色鳄鱼皮，金色扣',t:'包袋',w:25,handle:1},
 {id:'ladyb',name:'Dior Lady Dior',desc:'黑色藤格纹，金色吊饰',t:'包袋',w:17,handle:1},
 {id:'triob',name:'Celine Triomphe',desc:'黑色亮面牛皮',t:'包袋',w:18.5},
 {id:'ap',name:'Audemars Piguet Royal Oak',desc:'蓝色表盘，钢表带',t:'腕表'},
 {id:'cala',name:'Patek Philippe Calatrava',desc:'黑色表盘，黑色皮表带',t:'腕表'},
 {id:'aqua',name:'Patek Philippe Aquanaut',desc:'黑色表盘，黑色胶表带',t:'腕表'},
 {id:'dj',name:'Rolex Datejust',desc:'蓝色表盘，钢表带',t:'腕表'},
 {id:'santosg',name:'Cartier Santos',desc:'金色和钢拼色表带',t:'腕表'},
 {id:'vcad',name:'Van Cleef Alhambra',desc:'五花手链，黄金镶钻',t:'首饰'},
 {id:'viper',name:'Bulgari Serpenti Viper',desc:'黄金手镯，镶钻',t:'首饰'},
 {id:'vring',name:'Bulgari Serpenti Viper 戒指',desc:'黄金，镶钻',t:'首饰'},
 {id:'bz3',name:'Bulgari B.zero1',desc:'黄金戒指，三环',t:'首饰'},
 {id:'clou',name:'Cartier Juste un Clou',desc:'黄金钉子手镯',t:'首饰'},
 {id:'hw',name:'Tiffany HardWear',desc:'黄金链条手链',t:'首饰'},
 {id:'real',name:'Chanel 迷你口盖包',desc:'黑色菱格皮，金色链条',t:'包袋',w:19.7,real:1,handle:1} ];
for(const p of P) p.src??=`cut/${p.id}.webp`;
const by=Object.fromEntries(P.map(p=>[p.id,p]));

function dress(look){ for(const el of all('.scene')) el.querySelector('.bg').src=`img/${el.dataset.s}-${look}.webp`;
  const b=$('look'); b.setAttribute('aria-label',look==='k'?'换成白色版':'换成黑色版'); document.querySelector('meta[name=theme-color]').content=look==='k'?'#070203':'#e6dccd'; }
Look.on(dress); dress(Look.now); $('look').onclick=()=>{ Snd.boot(); Snd.tap(); Look.flip(); };

/* 三维收藏柜。手机不支持时，下面的内容照常能看 */
let film; const tabs=all('#cabs button'), mark=i=>tabs.forEach((b,j)=>b.setAttribute('aria-pressed',i===j)); tabs.forEach((b,i)=>b.onclick=()=>{ Snd.tap(); film?.go(i); film?.down(1); mark(i); }); mark(0);
import('./film.js?v=1230b').then(m=>{ film=m.mount({root:$('film'),Look,Snd,busy:()=>!$('ar').hidden||$('home').hidden||!!document.querySelector('dialog[open]'),turned:mark,chose:(k,id,i,n)=>{ const e=document.querySelector(`[data-one=${k}]`), p=by[id]; if(k==='w'){ e.children[1].textContent=p.name; e.children[2].textContent='左右划，或者点小的，换主表'; } else { e.children[0].textContent=p.name; e.children[1].textContent=p.desc; e.children[2].textContent=`左右划，换一件  ${i} / ${n}`; } },pick:id=>{ window.__pick=id; tapped=true; location.hash='#p-'+id; }}); return film.done; }).catch(e=>{ console.error(e); $('film').classList.add('none'); });

/* 寄售和典藏志 */
let way='寄售'; for(const b of all('[data-way]')) b.onclick=()=>{ way=b.dataset.way; $('sell-d').querySelector('h2').textContent=way; pop('sell-d'); };
$('sellform').onsubmit=e=>{ e.preventDefault(); $('sell-d').close(); say(`你好，我想${way}一件：${$('model').value.trim()}。照片我接着发给你。`); };
const READS=[['一只包的五金，怎么看新旧','macro',`<p>五金是一只包最诚实的地方。皮面可以保养，金属上的划痕和磨损很难抹掉。</p><h3>先看经常碰的位置</h3><p>转扣、锁头底部和底钉最容易留下痕迹。细小的划痕属于正常使用，露出底层金属就要在成色里写明。</p><h3>再看边缘和刻印</h3><p>边角是否圆滑，刻印是否清楚、深浅是否均匀。打磨过度的五金，边缘会变钝，刻印会变浅。</p>`],['稀有皮在家怎么养护','skin',`<p>鳄鱼皮这类稀有皮怕水、怕晒，也怕太干。</p><h3>用完擦一擦</h3><p>用干净的软布顺着鳞片方向轻擦。沾到水马上吸干，不要用力搓，也不要用吹风机。</p><h3>收起来要透气</h3><p>里面塞上无酸纸保持形状，套防尘袋，放在阴凉通风的地方。</p>`],['一件珠宝，几段人生','drawer',`<p>珠宝很少只陪一个人。它可能是一份礼物，一次纪念，后来又被交到另一个人手里。</p><h3>留下能留下的</h3><p>证书、盒子、购买单据，都能帮下一位主人认识它。找不到也没关系，如实写明就好。</p>`]];
document.querySelector('.arts').append(...READS.map(([t,p,h])=>{ const b=document.createElement('button'), d=document.createElement('div'), i=new Image(), s=document.createElement('b'); b.type='button'; i.loading='lazy'; i.src=`film/p-${p}.jpg`; i.alt=''; s.textContent=t; d.append(i); b.append(d,s); b.onclick=()=>{ $('read-d').querySelector('h2').textContent=t; $('read-d').querySelector('div').innerHTML=h; pop('read-d'); }; return b; }));
/* 首页只放 4 件新近入藏；全部藏品是单独一页，先放 12 件，点“看更多”再加 */
let kind='全部', many=12; const pic=p=>{ const a=document.createElement('a'); a.className='card'; a.href='#p-'+p.id; a.dataset.t=p.t; const d=document.createElement('div'), i=new Image(), b=document.createElement('b'), s=document.createElement('span'); d.className='pic'; i.loading='lazy'; i.src=p.src; i.alt=''; d.append(i); b.textContent=p.name; s.textContent=p.desc; a.append(d,b,s); return a; };
const list=()=>{ const l=P.filter(p=>kind==='全部'||p.t===kind||(kind==='新近入藏'&&p.new)); $('grid').replaceChildren(...l.slice(0,many).map(pic)); $('more-items').hidden=l.length<=many; all('.chips button').forEach(b=>b.setAttribute('aria-pressed',b.textContent===kind)); };
document.querySelector('.chips').append(...['全部','新近入藏','包袋','腕表','首饰'].map(k=>{ const b=document.createElement('button'); b.type='button'; b.textContent=k; b.onclick=()=>{ Snd.tap(); kind=k; many=12; list(); }; return b; })); list();
$('more-items').onclick=()=>{ Snd.tap(); many+=12; list(); };
/* 全部手表：和柜子里一样的摇表器。自动上链的慢慢转，方向一只一个 */
const AUTO=['daytona','sub','ap','nautilus','dj','gmt','aqua']; { const l=P.filter(p=>p.t==='腕表'), k=p=>AUTO.indexOf(p.id)<0?9:AUTO.indexOf(p.id); $('winders').append(...l.sort((a,b)=>k(a)-k(b)).map((p,i)=>{ const a=pic(p), d=a.firstChild, w=document.createElement('i'); a.classList.add('wind'); w.append(d.firstChild); d.append(w); if(k(p)<9){ a.classList.add('auto'); w.style.animationDuration=[39,33,42,36,31,38,34][k(p)]+'s'; w.style.animationDelay=-i*7.3+'s'; if(i%2) w.style.animationDirection='reverse'; } return a; })); }
$('few').append(...['hobo','nautilus','serpenti'].map(i=>pic(by[i])));

/* 试包：打开一只包的档案时才下载，首页不下 */
let ar, arP; const load=()=>arP??=import('./ar.js').then(m=>ar=m).catch(e=>{ arP=null; throw e; });
const early=()=>{ if(!navigator.connection?.saveData) load().then(m=>m.warm()).catch(()=>{}); };
const bags=['real','hobo','moon','kelly','lady','triomphe','noe'].map(i=>by[i]);
$('swap').append(...bags.map(p=>{ const b=document.createElement('button'), i=new Image(); b.type='button'; b.dataset.id=p.id; b.setAttribute('aria-label','换成 '+p.name+' '+p.desc); i.src=p.src; i.alt=''; b.append(i); b.onclick=()=>{ Snd.tap(); wear(p); ar.pick(p); }; return b; }));
let item=null; const wear=p=>{ item=p; all('#swap button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.id===p.id)); };

/* 地址：#p-kelly 是商品，#try-kelly 是试包，#all 是全部，#journal 是典藏志。手机的返回键可以用 */
const from={}; let shown='home', tapped=false; document.documentElement.dataset.page=shown;
function go(){ const h=location.hash.slice(1), m=h.match(/^(p|try)-(\w+)$/), p=m&&by[m[2]], link=tapped; tapped=false;
  all('dialog[open]').forEach(d=>d.close());
  if(p?.w&&m[1]==='try'){ $('ar').hidden=false; document.documentElement.style.overflow='hidden'; wear(p); load().then(a=>{ if(location.hash.slice(1)===h) a.open(p); }).catch(()=>{ $('tip').textContent='没有加载成功，请检查网络再试。'; }); return; }
  if(!$('ar').hidden){ ar?.close(); $('ar').hidden=true; document.documentElement.style.overflow=''; }
  const page=p?'p-'+p.id:h==='journal'||h==='all'||h==='watches'?h:'home'; if(page===shown){ item=p||null; return settle(page,link,h,true); }
  from[shown]=scrollY;
  // 从列表走进档案：同一张图连着变过去。浏览器不支持就直接换页
  window.__pick&&setTimeout(()=>window.__pick=null); const same=id=>all('main:not([hidden]) .card').find(a=>a.hash==='#p-'+id)?.querySelector('img'), was=item, pk=window.__pick, a=p&&(pk===p.id?ghost(pk):same(p.id)), turn=()=>{ if(a) a.style.viewTransitionName=''; if(pk) a?.remove(); draw(p,page); settle(page,link,h,false); const b=p?(a&&$('p-img')):was&&same(was.id); $('p-img').style.viewTransitionName=''; if(b){ b.style.viewTransitionName='piece'; mark=b; } shown=page; };
  let mark; if(!document.startViewTransition||calm||first){ first=false; turn(); if(mark) mark.style.viewTransitionName=''; return; }
  if(a) a.style.viewTransitionName='piece'; else if(was) $('p-img').style.viewTransitionName='piece';
  const v=document.startViewTransition(turn); v.ready.catch(()=>{}); v.finished.catch(()=>{}).finally(()=>{ if(mark) mark.style.viewTransitionName=''; $('p-img').style.viewTransitionName=''; }); }
// 柜子里的商品是三维的，切换前在原位放一张同样的图，让它接着变过去
const ghost=id=>{ const q=film?.rect(id); if(!q) return null; const i=new Image(); i.src='film/i/'+id+'.webp'; i.alt=''; i.style.cssText=`position:fixed;z-index:5;left:${q.x}px;top:${q.y}px;width:${q.w}px;height:${q.h}px;pointer-events:none`; $('film').append(i); return i; };
let first=true; const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
function draw(p,page){ document.documentElement.dataset.page=page; for(const i of['home','all','watches','journal']) $(i).hidden=page!==i; $('item').hidden=$('bar').hidden=!p; item=p||null; if(!p) return;
  $('p-img').src=$('p-ref').src=p.src; $('p-img').alt=p.name; $('p-name').textContent=p.name; $('p-desc').textContent=p.desc; $('item').dataset.t=p.t;
  // 每类只突出一个功能：包可以拎在手上，腕表和首饰可以放大
  $('try').hidden=!p.w; $('closer').hidden=!!p.w; $('try').href='#try-'+p.id; if(p.w) setTimeout(early,900);
  $('p-file').replaceChildren(...[['尺寸',p.real?'宽 19.7、高 14.5、厚 8 厘米':p.w?`宽约 ${p.w} 厘米，待核对`:'待补'],['品相','待补'],['真伪核验','待补']].flatMap(([k,v])=>{ const a=document.createElement('dt'), b=document.createElement('dd'); a.textContent=k; b.textContent=v; return [a,b]; }));
  { const i=P.indexOf(p), l=[...P.slice(i+1),...P.slice(0,i)].filter(q=>q.t===p.t&&!q.real); $('p-more').querySelector('.grid').replaceChildren(...l.slice(0,2).map(pic)); }
  $('p-shots').hidden=!p.shots; $('p-shots').querySelector('div').replaceChildren(...Array.from({length:p.shots||0},(_,i)=>{ const m=new Image(); m.loading='lazy'; m.src=`shots/${p.id}${i}.webp`; m.alt=`${p.name} 实拍第 ${i+1} 张`; return m; })); }
function settle(page,link,h,stay){ if(page==='home'){ const el=link&&h&&h!=='home'&&$(h); if(h==='home'&&link) scrollTo({top:0,behavior:stay?'smooth':'auto'}); else if(el) el.scrollIntoView({behavior:stay?'smooth':'auto'}); else if(!stay) scrollTo(0,from.home||0); } else if(!stay) scrollTo(0,link||page!=='all'&&page!=='watches'?0:from[page]||0); }
addEventListener('hashchange',()=>{ window.__moved=true; go(); }); tapped=true;
document.addEventListener('click',e=>{ const a=e.target.closest('a[href^="#"]'); if(!a) return; Snd.boot(); Snd.tap(); tapped=true; const d=a.closest('dialog'); if(d) d.close(); if(a.getAttribute('href')===location.hash){ go(); } });

/* 弹层 */
const pop=d=>{ Snd.boot(); Snd.tap(); $(d).showModal(); };
$('menu').onclick=()=>pop('menu-d'); all('[data-x]').forEach(b=>b.onclick=()=>{ Snd.tap(); b.closest('dialog').close(); });
all('dialog').forEach(d=>d.addEventListener('click',e=>{ if(e.target===d) d.close(); }));
const link=t=>`https://wa.me/${CONTACT.wa}?text=${encodeURIComponent(t)}`;
const say=t=>{ $('ask-t').textContent=t; $('ask-n').textContent=''; $('wa').href=link(t); pop('ask-d'); }, ask=()=>say(item?`你好，我想咨询这件：${item.name}，${item.desc}。还在吗？`:'你好，我想咨询嘉一的藏品。');
$('ask').onclick=$('ar-ask').onclick=ask; $('end-ask').onclick=()=>{ item=null; ask(); }; $('menu-ask').onclick=()=>{ $('menu-d').close(); ask(); };
// 微信不能从网页直接打开某个人的对话，所以复制文字和微信号，让客人去微信粘贴
$('wx').onclick=async()=>{ Snd.tap(); let ok=true; try{ await navigator.clipboard.writeText($('ask-t').textContent); }catch(e){ ok=false; } $('ask-n').textContent=(ok?'文字复制好了，打开微信粘贴就能发。':'请长按上面的文字复制，再去微信粘贴。')+(CONTACT.wx?`微信号：${CONTACT.wx}`:''); };
$('zoom').onclick=$('closer').onclick=()=>{ $('zoom-d').querySelector('img').src=item.src; pop('zoom-d'); const d=$('zoom-d').firstElementChild; d.scrollTo((d.scrollWidth-d.clientWidth)/2,120); };
go();
