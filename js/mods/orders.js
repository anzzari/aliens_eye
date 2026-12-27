// Приказы стаду и стае: «За мной», «Стойте», «В атаку». Поведение зверей — js/pack.js, числа — PACK в js/config.js.
// Клавиши 1, 2, 3, на геймпаде — крестовина вверх, вниз, вправо, на телефоне — одна кнопка снизу: нажал, и раскрылись три приказа.
import {t} from '../lang.js';import {ACT,ICON} from '../icons.js';
const O=[['follow','За мной','Digit1',12],['stay','Стойте','Digit2',13],['attack','В атаку','Digit3',15]];
let G,box,hub,B=[],pad={},ht=0,shown='',openT=0;
const open=s=>{openT=s;box.classList.toggle('open',s>0)};
function give(m){if(G.state!='play'||G.hold)return;const p=G.player,S=G.sim,cat=p.kind=='leopard';if(p.kind=='archer')return;if(p.dead||p.held)return;const r=S.command(p,m);if(!r)return;G.ordT=2;open(1.3);const v=cat?.98:.96;G.snd.play(cat?{follow:'chuff',stay:'hiss',attack:'snarl'}[m]:{follow:'bleat',stay:'snort',attack:'whistle'}[m],p.pos,cat?(m=='follow'?1:.7):.85,v);if(!cat&&m=='attack')setTimeout(()=>G.snd.play('snort',p.pos,.9,.92),420);let s;
  if(m=='attack')s=!r.foe?(cat?'Рядом нет добычи':'Рядом нет барса'):!r.n?'Ты один':cat?'Стая заходит с боков':'Стадо идёт на барса!';
  else if(!r.n)s=cat?'Стая придёт после первой добычи':'Рядом никого';
  else if(r.joined)s=[cat?'В стае: {0}':'За тобой идут: {0}',r.n];
  else s=m=='stay'?'Ждут на месте':cat?'Стая идёт за тобой':'Стадо идёт за тобой';G.ui.toast(s,2.8,1);draw()}
function draw(){const p=G.player,S=G.sim,m=p.order&&p.order.m,n=S.followers(p).length,near=n>0||S.animals.some(a=>a!==p&&a.kind==p.kind&&!a.dead&&!a.player&&Math.hypot(a.pos.x-p.pos.x,a.pos.z-p.pos.z)<45);box.classList.toggle('none',!near&&openT<=0);
  const k=m+'|'+n+'|'+G.input.mode+p.kind;if(k==shown)return;shown=k;hub.querySelector('path').setAttribute('d',ICON[p.kind=='ibex'?'herd':'pack']);hub.querySelector('em').textContent=n||'';
  B.forEach((b,i)=>{b.classList.toggle('act',m==O[i][0]);b.querySelector('path').setAttribute('d',i==2?ACT[p.kind=='ibex'?'horns':'bite']:ACT[O[i][0]]);b.querySelector('kbd').textContent=G.input.mode=='pad'?'↑↓→'[i]:i+1})}
export default{id:'orders',rows:[['Приказы','Orders','명령','Emirler'],['За мной','Follow me','따라와','Peşimden gel'],['Стойте','Stay','기다려','Bekle'],['В атаку','Attack','공격','Saldır'],
  ['Рядом нет добычи','No prey nearby','근처에 먹잇감이 없어','Yakında av yok'],['Рядом нет барса','No leopard nearby','근처에 표범이 없어','Yakında pars yok'],['Ты один','You are alone','너는 혼자야','Yalnızsın'],
  ['Стая заходит с боков','The pack takes the flanks','패거리가 옆으로 돈다','Sürü yanlara dolanıyor'],['Стадо идёт на барса!','The herd charges!','무리가 돌진한다!','Sürü saldırıyor!'],
  ['Стая придёт после первой добычи','A pack comes after your first kill','첫 사냥 뒤에 동료가 생겨','Sürü ilk avdan sonra gelir'],['Рядом никого','Nobody is near','근처에 아무도 없어','Yakında kimse yok'],
  ['В стае: {0}','In your pack: {0}','패거리: {0}','Süründe: {0}'],['За тобой идут: {0}','Following you: {0}','따르는 수: {0}','Seni izleyen: {0}'],
  ['Ждут на месте','They wait','기다린다','Bekliyorlar'],['Стая идёт за тобой','The pack follows you','패거리가 따라온다','Sürü peşinde'],['Стадо идёт за тобой','The herd follows you','무리가 따라온다','Sürün seni izliyor'],
  ['Стая взяла добычу','Your pack made a kill','패거리가 사냥에 성공했어','Sürün avı aldı'],['Стая потеряла одного','Your pack lost one','패거리가 하나를 잃었어','Sürün birini kaybetti'],
  ['Стадо и стая','Herd and pack','무리와 패거리','Sürü'],['«За мной» зовёт соседей и ведёт их следом','“Follow me” calls your neighbours along','“따라와”는 이웃을 불러 이끈다','“Peşimden gel” komşuları toplar'],
  ['Вместе козероги прогонят барса, а барсы окружат добычу','Together ibex drive a leopard off, and leopards surround prey','함께라면 아이벡스는 표범을 몰아내고 표범은 먹이를 에워싼다','Birlikte keçiler parsı kovar, parslar avı çevirir']],
  how:[['Стадо и стая',['«За мной» зовёт соседей и ведёт их следом','Вместе козероги прогонят барса, а барсы окружат добычу']]],
  init(g){G=g;box=document.createElement('div');box.id='ord';const mk=h=>{const b=document.createElement('button');b.innerHTML=`<svg viewBox="0 0 24 24"><path class="ln"/></svg>`+h;box.append(b);return b},tap=(b,f)=>b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();G.input.wakeT=performance.now();if(!box.classList.contains('hide'))f()});
    hub=mk('<em></em>');hub.className='hub';tap(hub,()=>open(4.5));for(const[m]of O){const b=mk('<span></span><kbd></kbd>');tap(b,()=>give(m));B.push(b)}document.getElementById('hud').append(box);
    addEventListener('keydown',e=>{if(e.repeat||!g.input.on)return;const o=O.find(o=>o[2]==e.code);o&&give(o[0])});this.lang()},
  lang(){if(hub)hub.setAttribute('aria-label',t('Приказы'));B.forEach((b,i)=>b.querySelector('span').textContent=t(O[i][1]))},
  start(){shown='';open(0)},
  tick(g){const p=g.input.on&&navigator.getGamepads&&[...navigator.getGamepads()].find(p=>p&&p.connected);if(!p)return;for(const o of O){const d=p.buttons[o[3]]&&p.buttons[o[3]].pressed;if(d&&!pad[o[3]]){g.input.setMode('pad');give(o[0])}pad[o[3]]=d}},
  update(g,dt){if(openT>0&&(openT-=dt)<=0)open(0);if((ht-=dt)<0){ht=.4;draw()}},
  marks(g){const p=g.player;let far=null,b=26;for(const a of g.sim.followers(p)){const d=Math.hypot(a.pos.x-p.pos.x,a.pos.z-p.pos.z);if(p.kind=='leopard'&&d>b){b=d;far=a}}return far?[['pack',Math.atan2(far.pos.x-p.pos.x,far.pos.z-p.pos.z)]]:[]}};
