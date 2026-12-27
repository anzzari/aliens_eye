// УРОВНИ И ПОРУЧЕНИЯ. У козерога и у барса свой уровень (1–100), он хранится между играми.
// Опыт идёт за всё, что зверь делает в горах; каждый уровень даёт очко развития — его вкладывают в одно из пяти качеств.
// Поручения — три небольших дела на выбор судьбы: выполнил одно, на его место приходит другое.
// Числа: need() — сколько опыта на уровень, XP — за что сколько дают, STATS — что даёт очко, TASKS — поручения.
import {t} from '../lang.js';import {Store} from '../ui.js';import {SPECIES} from '../config.js';import {find} from './goals.js';
const $=(h,c,x)=>{const e=document.createElement(h);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
export const MAX=100,CAP=30;
export const need=n=>100+40*n+4*n*n;                         // опыта с уровня n до n+1
export function levelOf(xp){let n=1;xp=Math.max(0,+xp||0);while(n<MAX&&xp>=need(n)){xp-=need(n);n++}return{n,xp:n<MAX?Math.floor(xp):0,need:n<MAX?need(n):0}}
export const gain=(base,L)=>Math.round(base*(1+.07*(L-1))); // чем выше уровень, тем больше опыта приносит то же дело
// за что дают опыт: за единицу счётчика
export const XP={eaten:.25,salt:50,dist:.1,escapes:70,day:120,lands:60,summit:200,kills:150,pack:60,drive:60,hits:30,paw:40,duo:80,preyXp:1,repel:25,beasts:20,hitA:6,heads:25};
// [ключ, название ×4, что даёт ×4, на сколько процентов одно очко]
export const STATS=[
 ['pow',['Сила','Strength','힘','Güç'],['Удар и укус сильнее на {0}%','Blows and bites are {0}% stronger','들이받기와 물기가 {0}% 강해진다','Darbe ve ısırık %{0} daha güçlü'],2],
 ['spd',['Скорость','Speed','속도','Hız'],['Бег и рывок быстрее на {0}%','Running and sprinting are {0}% faster','달리기와 질주가 {0}% 빨라진다','Koşu ve atılma %{0} daha hızlı'],.7],
 ['sta',['Выносливость','Stamina','지구력','Dayanıklılık'],['Запас сил больше на {0}%','{0}% more energy','기력이 {0}% 늘어난다','Güç deposu %{0} daha büyük'],2],
 ['vit',['Живучесть','Vitality','생명력','Canlılık'],['Здоровья больше на {0}%','{0}% more health','체력이 {0}% 늘어난다','Sağlık %{0} daha fazla'],3],
 ['stl',['Скрытность','Stealth','은신','Gizlilik'],['Тебя замечают на {0}% ближе','You are noticed from {0}% closer','{0}% 더 가까이 와야 들킨다','Seni %{0} daha yakından fark ederler'],1.2]];
const RANKS={ibex:[['Козлёнок','Kid','새끼 염소','Oğlak'],['Скалолаз','Climber','암벽 타는 자','Kaya tırmanıcısı'],['Страж стада','Herd guard','무리의 파수꾼','Sürü bekçisi'],['Вожак','Leader','우두머리','Önder'],['Хозяин круч','Lord of the steeps','벼랑의 주인','Yarların efendisi'],['Дух гор','Spirit of the mountains','산의 정령','Dağların ruhu']],
  leopard:[['Котёнок','Cub','새끼 표범','Yavru'],['Следопыт','Tracker','추적자','İz sürücü'],['Охотник','Hunter','사냥꾼','Avcı'],['Тень скал','Shadow of the rocks','바위의 그림자','Kayaların gölgesi'],['Хозяин гор','Lord of the mountains','산의 주인','Dağların efendisi'],['Дух снегов','Spirit of the snows','눈의 정령','Karların ruhu']],
  archer:[['Подмастерье','Apprentice','견습생','Çırak'],['Стрелок','Marksman','사수','Nişancı'],['Лесной охотник','Woodland hunter','숲의 사냥꾼','Orman avcısı'],['Верная рука','Steady hand','흔들림 없는 손','Şaşmaz el'],['Мастер лука','Master of the bow','활의 달인','Yay ustası'],['Легенда гор','Legend of the mountains','산의 전설','Dağların efsanesi']]};
export const rank=(k,n)=>RANKS[k][Math.min(5,Math.floor(n/20))][0];
// [id, кому, название ×4, счётчик, сколько нужно (уровень), опыт за всё поручение]
const cnt=(a,L)=>a+Math.floor(L/25);
export const TASKS=[
 ['graze','ibex',['Наешься травы','Eat your fill of grass','풀을 배불리 뜯어라','Otla karnını doyur'],'eaten',L=>160,90],
 ['salt','ibex',['Найди солонцов: {0}','Find salt licks: {0}','소금 바위 찾기: {0}','Tuz kayası bul: {0}'],'salt',L=>cnt(1,L),70],
 ['butt','ibex',['Ударь барса рогами: {0}','Hit a leopard with your horns: {0}','표범을 뿔로 들이받기: {0}','Parsı boynuzla: {0}'],'hits',L=>cnt(1,L),110],
 ['esc','ibex',['Уйди от барса: {0}','Escape a leopard: {0}','표범에게서 벗어나기: {0}','Parstan kurtul: {0}'],'escapes',L=>cnt(1,L),90],
 ['herd','ibex',['Веди за собой стадо: {0}','Lead a herd of {0}','무리 이끌기: {0}마리','Ardında sürü götür: {0}'],'herd',L=>Math.min(12,4+Math.floor(L/12)),130],
 ['jump','ibex',['Сделай прыжков: {0}','Make jumps: {0}','점프하기: {0}','Zıpla: {0}'],'jumps',L=>30,60],
 ['hunt','leopard',['Поймай козерогов: {0}','Catch ibex: {0}','아이벡스 잡기: {0}','Dağ keçisi yakala: {0}'],'kills',L=>cnt(1,L),180],
 ['paw','leopard',['Схвати добычу лапами: {0}','Seize prey with your paws: {0}','앞발로 먹잇감 잡기: {0}','Avı pençeyle kap: {0}'],'paw',L=>cnt(1,L),130],
 ['meat','leopard',['Наешься мяса','Eat your fill of meat','고기를 배불리 먹어라','Etle karnını doyur'],'eaten',L=>110,90],
 ['pack','leopard',['Добудь со стаей: {0}','Hunt with your pack: {0}','패거리와 사냥하기: {0}','Sürünle avlan: {0}'],'pack',L=>1,160],
 ['duo','leopard',['Поохоться вместе с другом: {0}','Hunt together with a friend: {0}','친구와 함께 사냥하기: {0}','Arkadaşınla avlan: {0}'],'duo',L=>cnt(1,L),220],
 ['wild','leopard',['Добудь других зверей: {0}','Catch other animals: {0}','다른 동물 사냥하기: {0}','Başka hayvanlar avla: {0}'],'prey',L=>cnt(2,L),130],
 ['repel','ibex',['Отбей хищников рогами: {0}','Drive off predators with your horns: {0}','뿔로 포식자 물리치기: {0}','Yırtıcıları boynuzla kov: {0}'],'repel',L=>cnt(1,L),130],
 ['book','all',['Повстречай новых зверей: {0}','Meet new animals: {0}','새로운 동물 만나기: {0}','Yeni hayvanlarla karşılaş: {0}'],'beasts',L=>2,90],
 ['shoot','archer',['Попади стрелой: {0}','Land arrow hits: {0}','화살 맞히기: {0}','Okla isabet: {0}'],'hitA',L=>cnt(5,L),100],
 ['headshot','archer',['Попади в голову: {0}','Hit the head: {0}','머리 맞히기: {0}','Kafadan vur: {0}'],'heads',L=>cnt(1,L),150],
 ['trophy','archer',['Добудь зверя: {0}','Bring down game: {0}','짐승 사냥: {0}','Av indir: {0}'],'prey',L=>cnt(2,L),130],
 ['walk','all',['Пройди {0} м','Travel {0} m','{0} m 이동하기','{0} m yol al'],'dist',L=>1500+Math.floor(L/10)*500,80],
 ['dawn','all',['Доживи до рассвета','Live until dawn','새벽까지 살아남아라','Şafağa kadar yaşa'],'day',L=>1,150],
 ['land','all',['Побывай в новых землях: {0}','Visit new lands: {0}','새로운 땅 가 보기: {0}','Yeni diyarlar gez: {0}'],'lands',L=>2,120],
 ['high','all',['Поднимись на высочайшую вершину','Climb the highest summit','가장 높은 봉우리에 올라라','En yüksek zirveye tırman'],'summit',L=>1,220]];
const ZERO=()=>({pow:0,spd:0,sta:0,vit:0,stl:0});
let G,D={},box,el={},hudB,pb,prev=null,ev={hits:0,paw:0,duo:0},ct=0,flash=0;
export const char=k=>{const c=D[k]||(D[k]={});c.x=Math.max(0,+c.x||0);c.s=Object.assign(ZERO(),c.s);for(const q in c.s)c.s[q]=Math.max(0,Math.min(CAP,c.s[q]|0));if(!Array.isArray(c.q))c.q=[];return c};
export const points=c=>Math.max(0,levelOf(c.x).n-1-Object.values(c.s).reduce((a,b)=>a+b,0));
const keep=()=>Store('lvl',D);
// что уровень и качества меняют в самом звере: игра читает числа породы из a.s, поэтому игроку даём свою копию
export function build(kind,c){const b=SPECIES[kind],L=levelOf(c.x).n,v=c.s,s={...b};s.maxHp=Math.round(b.maxHp*(1+.03*v.vit+.004*(L-1)));s.maxEnergy=Math.round(b.maxEnergy*(1+.02*v.sta));s.regen=b.regen*(1+.02*v.sta);
  for(const k of['trot','run','sprint'])s[k]=b[k]*(1+.007*v.spd);return{s,pow:(1+.02*v.pow)*(1+.003*(L-1)),stealth:1-.012*v.stl}}
function apply(g){const p=g.player;if(!p)return;const o=build(g.kind,char(g.kind)),r=p.hp/p.s.maxHp;p.s=o.s;p.pow=o.pow;p.stealth=o.stealth;p.hp=Math.min(o.s.maxHp,Math.max(p.hp,r>=.999?o.s.maxHp:p.hp));p.energy=Math.min(p.energy,o.s.maxEnergy)}
export function add(g,base){if(!(base>0))return 0;const c=char(g.kind),a=levelOf(c.x).n,x=gain(base,a);c.x+=x;const b=levelOf(c.x).n;flash=1.6;
  if(b>a){apply(g);g.snd.play('good');g.ui.toast(['Новый уровень: {0}',b],4.5,1);if(navigator.vibrate)try{navigator.vibrate([40,60,40])}catch(_){}}keep();return x}
// поручения
const tpl=id=>TASKS.find(q=>q[0]==id);
function fill(g){const c=char(g.kind),L=levelOf(c.x).n;c.q=c.q.filter(q=>tpl(q.id)&&(tpl(q.id)[1]=='all'||tpl(q.id)[1]==g.kind));let n=0;
  while(c.q.length<3&&n++<40){const ok=TASKS.filter(q=>(q[1]=='all'||q[1]==g.kind)&&(q[0]!='duo'||g.net)&&q[0]!=c.last&&!c.q.some(o=>o.id==q[0]));if(!ok.length)break;const q=ok[Math.random()*ok.length|0];c.q.push({id:q[0],n:0,need:q[4](L)})}}
const label=q=>{const T=tpl(q.id);return t([T[2][0],q.need])};
function snap(g){const s=g.sim.stats;return{eaten:s.eaten||0,salt:s.salt||0,dist:s.dist||0,escapes:s.escapes||0,day:g.sim.day,lands:(s.lands||[]).length,jumps:s.jumps||0,summit:s.summit||0,kills:s.kills||0,pack:s.pack||0,drive:s.drive||0,goals:(s.goals||[]).length,preyXp:s.preyXp||0,prey:s.prey||0,repel:s.repel||0,beasts:s.beasts||0,hitA:s.hitA||0,heads:s.heads||0,hits:ev.hits,paw:ev.paw,duo:ev.duo}}
function poll(g){const cur=snap(g),c=char(g.kind),d={};let x=0;for(const k in cur){d[k]=Math.max(0,cur[k]-prev[k]);if(XP[k])x+=d[k]*XP[k]}
  if(d.goals)for(const id of(g.sim.stats.goals||[]).slice(-d.goals)){const q=find(id);if(q)x+=q[7]}
  if(d.kills&&g.net&&[...g.net.peers.values()].some(R=>R.a&&!R.a.dead&&Math.hypot(R.a.pos.x-g.player.pos.x,R.a.pos.z-g.player.pos.z)<90)){ev.duo+=d.kills;d.duo=(d.duo||0)+d.kills;cur.duo=ev.duo;x+=d.kills*XP.duo}
  prev=cur;d.herd=g.sim.followers(g.player).length;c.acc=(c.acc||0)+x;if(c.acc>=1){const w=Math.floor(c.acc);c.acc-=w;add(g,w)}
  let ch=false;for(const q of c.q.slice()){const T=tpl(q.id);if(!T)continue;const k=T[3],was=q.n;q.n=k=='herd'?Math.max(q.n,d.herd):q.n+(d[k]||0);if(q.n!=was)ch=true;
    if(q.n>=q.need){c.q=c.q.filter(o=>o!==q);c.last=q.id;const w=add(g,T[5]*(1+.25*(q.need>1&&k!='eaten'&&k!='dist'&&k!='jumps'&&k!='herd'?q.need-1:0)));g.ui.toast(['Поручение выполнено: {0}',t([T[2][0],q.need])],4.5);fill(g);ch=true}}
  if(ch){keep();if(!box.hidden)paint()}}
// ---------- экран ----------
function hud(){const c=char(G.kind),L=levelOf(c.x);hudB.firstChild.textContent=L.n;hudB.lastChild.firstChild.style.transform=`scaleX(${L.need?L.xp/L.need:1})`;hudB.classList.toggle('pt',points(c)>0);hudB.classList.toggle('on',flash>0);hudB.setAttribute('aria-label',t(['Уровень {0}',L.n]))}
function paint(){const k=G.kind,c=char(k),L=levelOf(c.x),P=points(c),b=build(k,c);el.h.textContent=t('Развитие');el.x.setAttribute('aria-label',t('Закрыть'));
  el.who.textContent=t(SPECIES[k].title)+', '+t(['Уровень {0}',L.n])+', '+t(rank(k,L.n));el.xb.style.transform=`scaleX(${L.need?L.xp/L.need:1})`;el.xt.textContent=L.need?t(['Опыт: {0} из {1}',L.xp,L.need]):t('Высший уровень');
  el.pt.textContent=t(['Очки развития: {0}',P]);el.pt.classList.toggle('pri',P>0);
  el.st.replaceChildren(...STATS.map(([key,nm,ds,per])=>{const v=c.s[key],li=$('li'),tx=$('span'),a=$('b','',t(nm[0])+' '+v),d=$('small','',t([ds[0],Math.round(v*per*10)/10]));tx.append(a,d);const bt=$('button','btn');bt.textContent='+';bt.setAttribute('aria-label',t('Прибавить')+': '+t(nm[0]));bt.disabled=!P||v>=CAP;
    bt.onclick=()=>{if(!points(c)||c.s[key]>=CAP)return;c.s[key]++;keep();G.snd.play('ui');if(G.state=='play')apply(G);paint();hud()};li.append(tx,bt);return li}));
  el.th.textContent=t('Поручения');el.tk.replaceChildren(...c.q.map(q=>{const T=tpl(q.id),li=$('li'),tx=$('span'),big=T[3]=='eaten'||T[3]=='dist';tx.append($('b','',label(q)),$('small','',(big?Math.floor(Math.min(1,q.n/q.need)*100)+'%':Math.min(q.need,Math.floor(q.n))+' / '+q.need)+', '+t(['Награда: {0} опыта',gain(T[5]*(1+.25*(q.need>1&&!big&&T[3]!='jumps'&&T[3]!='herd'?q.need-1:0)),L.n)])));
    const bar=$('i'),f=$('b');f.style.transform=`scaleX(${Math.min(1,q.n/q.need)})`;bar.append(f);li.append(tx,bar);return li}));
  el.how.textContent=t('Опыт идёт за охоту, еду, дорогу, цели и поручения. Каждый уровень даёт очко развития.');void b}
function show(){if(G.state!='play'||G.hold||G.player.dead||!G.pause('lvl'))return;G.snd.play('ui');fill(G);paint()}
function back(){if(box.hidden)return;G.snd.play('ui');G.resume()}
export default{id:'levels',rows:[['Развитие','Growth','성장','Gelişim'],['Уровень {0}','Level {0}','레벨 {0}','Seviye {0}'],['Опыт: {0} из {1}','Experience: {0} of {1}','경험치: {0} / {1}','Deneyim: {0} / {1}'],['Очки развития: {0}','Growth points: {0}','성장 포인트: {0}','Gelişim puanı: {0}'],['Высший уровень','Highest level','최고 레벨','En yüksek seviye'],
    ['Новый уровень: {0}','New level: {0}','새 레벨: {0}','Yeni seviye: {0}'],['Поручения','Tasks','임무','Görevler'],['Поручение выполнено: {0}','Task complete: {0}','임무 완료: {0}','Görev tamam: {0}'],['Награда: {0} опыта','Reward: {0} experience','보상: 경험치 {0}','Ödül: {0} deneyim'],['Прибавить','Add a point','올리기','Artır'],
    ['Опыт идёт за охоту, еду, дорогу, цели и поручения. Каждый уровень даёт очко развития.','Experience comes from hunting, eating, travelling, goals and tasks. Every level gives one growth point.','사냥, 먹이, 이동, 목표, 임무로 경험치를 얻는다. 레벨이 오를 때마다 성장 포인트 하나를 받는다.','Deneyim avdan, yemekten, yoldan, hedeflerden ve görevlerden gelir. Her seviye bir gelişim puanı verir.'],
    ...STATS.flatMap(q=>[q[1],q[2]]),...Object.values(RANKS).flat(),...TASKS.map(q=>q[2])],
  init(g){G=g;D=Store('lvl')||{};box=$('section','scr dim');box.id='lvl';box.hidden=true;const hd=$('header');el.h=$('h2');el.x=$('button','x');el.x.innerHTML='<svg viewBox="0 0 24 24"><path class="ln" d="M5 5l14 14M19 5 5 19"/></svg>';hd.append(el.h);
    el.who=$('p','who');const xr=$('div','xr'),xi=$('i');el.xb=$('b');xi.append(el.xb);el.xt=$('small');xr.append(xi,el.xt);el.pt=$('p','pt');el.st=$('ul','st');el.th=$('h3');el.tk=$('ul','tk');el.how=$('p','how');box.append(el.x,hd,el.who,xr,el.pt,el.st,el.th,el.tk,el.how);document.body.append(box);el.x.onclick=back;
    hudB=$('button','bar xp');hudB.id='lv';hudB.append($('em'),$('i'));hudB.lastChild.append($('b'));hudB.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation()});hudB.onclick=show;document.getElementById('goal').before(hudB);
    pb=$('button');document.getElementById('pSet').before(pb);pb.onclick=()=>{g.resume();show()};pb.textContent=t('Развитие');
    addEventListener('keydown',e=>{if(e.repeat)return;if(e.code=='Escape'&&!box.hidden)back();else if(e.code=='KeyL'&&g.input.on&&!/INPUT/.test(document.activeElement.tagName))show()})},
  lang(){if(!box)return;pb.textContent=t('Развитие');if(!box.hidden)paint();if(G.sim&&G.player&&G.state=='play')hud()},
  start(g){ev={hits:0,paw:0,duo:0};prev=snap(g);ct=1;fill(g);apply(g);keep();hud()},
  event(g,e){const P=g.player;if(e.t=='hit'&&e.by===P&&e.a.kind=='leopard'&&g.kind=='ibex')ev.hits++;if(e.t=='grab'&&e.a===P&&e.paw)ev.paw++;
    if(e.t=='dead'&&e.a.kind=='ibex'&&g.kind=='leopard'&&e.killer&&e.killer!==P&&e.killer.net&&Math.hypot(e.a.pos.x-P.pos.x,e.a.pos.z-P.pos.z)<70)ev.duo++}, // друг добыл козерога рядом с тобой — охота общая
  update(g,dt){if(flash>0){flash-=dt;if(flash<=0)hud()}if((ct-=dt)>0||g.hold||!prev)return;ct=.5;poll(g);hud()}};
