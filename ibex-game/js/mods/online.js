// Игра с друзьями: связь сама, экран «В сети», имена над зверями, метки на компасе. Сама связь — js/net/link.js, общий мир — js/net/session.js.
import {stage} from '../screen.js';import * as T from '../../vendor/three.module.js';import {t} from '../lang.js';import {Store} from '../ui.js';import {connect} from '../net/link.js';import {Session} from '../net/session.js';
const v=new T.Vector3(),$=(h,c)=>{const e=document.createElement(h);if(c)e.className=c;return e};
let G,S=null,link=null,busy=null,box,el={},tags=new Map(),btn,chip,pb,status='',lt=0,auto=1.5,fails=0,dead=false,known=new Set(),asked=new Set(),inGame=false,sig='';
let my={},friends={},inv=[],no=new Set(); // my: имя, адрес, свой постоянный номер и группа; inv — кого мы позвали в группу; no — от чьих приглашений отказались
const local=()=>!(window.claude&&window.claude.use),needAddr=()=>local()&&!/^http/.test(location.protocol);
const clean=(s,n)=>String(s||'').replace(/[\p{C}<>]/gu,'').trim().slice(0,n),rid=n=>Math.random().toString(36).slice(2,2+n);
const say=(x)=>{status=x;el.st.textContent=x&&t(x)};
const NO='Общая игра здесь не работает. Так бывает, если игра открыта по общей ссылке или без входа в аккаунт: попроси пригласить тебя по имени.';
const others=()=>S?[...S.peers.values()]:[],up=()=>!!(S&&link&&link.ok&&!link.dead);
const mate=R=>!!my.p&&R.p===my.p,pal=R=>!!R.u&&R.u in friends,nm=R=>R.name||t('Друг');
const calls=()=>others().filter(R=>R.u&&R.p&&R.p!==my.p&&(R.v||[]).includes(my.u)&&!no.has(R.u+R.p)); // кто зовёт нас в свою группу
const keep=()=>{Store('net',my);Store('friends',friends)};
function push(){if(!S)return;inv=inv.filter(u=>!others().some(R=>R.u===u&&mate(R))).slice(-6);S.extra={u:my.u,p:my.p||null,v:inv};S.tS=0}
// Связь поднимается сама, как только открыли игру: кодового слова нет, все, кто на связи, видят друг друга.
async function go(){if(up())return true;if(busy)return busy;say('Ищем связь…');
  busy=(async()=>{try{if(link){link.close();link=null}link=await connect(needAddr()?el.addr.value:'');S=new Session(link,rid(6),'');S.room='';me();push();fails=0;dead=false;known=new Set();asked=new Set();
      S.onEnter=(R,k)=>G.state=='play'&&S.on&&G.ui.toast(['{0} теперь в горах',nm(R)],4);S.onLeave=R=>R.k&&G.state=='play'&&S.on&&G.ui.toast(['{0} больше не в горах',nm(R)],3);
      S.onSeed=()=>G.refood();S.onPlace=()=>{G.cam.yaw=G.player.yaw;G.cam.init=false};list();return true}
    catch(e){link=null;S=null;fails++;dead=!local();say(needAddr()&&!el.addr.value.trim()?'Впиши адрес компьютера, на котором запущен сервер игры.':dead?NO:'Сервер игры не отвечает. Проверь адрес и что он запущен.');badge();return false}finally{busy=null}})();return busy}
function me(){let n=clean(el.name.value,16);if(!n){n=t('Игрок')+' '+(100+Math.random()*900|0);el.name.value=n}if(my.n!==n){my.n=n;keep()}if(S){S.name=n;S.tS=0}return n}
const net=()=>{G.net=S&&S.on&&others().some(R=>R.k)?S:null}; // вместе считается, только когда в горах есть кто-то ещё: одному по-прежнему доступны пауза и сохранение
function badge(){const n=others().length,on=up(),c=on?calls().length:0,w=c?t('Тебя зовут в группу'):on?t(['В сети: {0}',n+1]):t(busy?'Ищем связь…':'В сети');btn.textContent=w;if(pb)pb.textContent=w;
  if(chip){chip.hidden=!on;chip.lastChild.textContent=n?n+1:'';chip.classList.toggle('call',c>0);chip.setAttribute('aria-label',w)}}
const B=(w,f,off)=>{const b=$('button','btn');b.textContent=t(w);b.disabled=!!off;b.onclick=()=>{G.snd.play('ui');f();keep();push();sig='';list()};return b};
function list(){if(link&&link.dead){link.close();link=null;S=null;G.net=null;dead=true;say(NO)}badge();if(!S)return;const L=others();
  for(const R of L){if(pal(R)&&R.name&&friends[R.u]!==R.name){friends[R.u]=R.name;keep()}
    if(!known.has(R.id)){known.add(R.id);if(G.state=='play'&&!R.k)G.ui.toast([pal(R)?'Твой друг {0} в сети':'{0} в сети',nm(R)],3)}}
  for(const i of known)if(!S.peers.has(i))known.delete(i);
  for(const R of calls())if(!asked.has(R.u+R.p)){asked.add(R.u+R.p);if(G.state=='play')G.ui.toast(['{0} зовёт в группу',nm(R)],5)}
  if(inv.some(u=>L.some(R=>R.u===u&&mate(R))))push();
  if(box.hidden)return;if(!link.ok)return say('Связь прервалась, пробуем снова…');say(L.length?'Сейчас в сети:':'Ты в сети. Больше пока никого.');
  const C=calls(),off=Object.keys(friends).filter(u=>!L.some(R=>R.u===u)),g=JSON.stringify([S.name,my.p,inv,C.map(R=>R.id),off,L.map(R=>[R.id,R.name,R.k,R.u,R.p,pal(R)])]);if(g===sig)return;sig=g; // строки пересобираем, только когда что-то изменилось: иначе кнопка пропадает из-под пальца
  const row=(txt,...bs)=>{const i=$('li'),s=$('span');s.textContent=txt;i.append(s,...bs);return i},rank=R=>mate(R)?0:pal(R)?1:2;
  el.li.replaceChildren(...C.map(R=>{const i=row(t(['{0} зовёт в группу',nm(R)]),B('Принять',()=>{my.p=R.p;inv=[]}),B('Нет',()=>no.add(R.u+R.p)));i.className='call';return i}),
    row(S.name+', '+t('это ты')+(my.p?', '+t('в группе'):''),...(my.p?[B('Выйти из группы',()=>{my.p='';inv=[]})]:[])),
    ...L.sort((a,b)=>rank(a)-rank(b)).map(R=>{const i=row([nm(R),t(R.k=='ibex'?'козерог':R.k=='leopard'?'барс':'в меню'),mate(R)&&t('в группе'),pal(R)&&t('друг')].filter(Boolean).join(', '),
      ...(R.u?[pal(R)?B('Убрать из друзей',()=>{delete friends[R.u]}):B('В друзья',()=>{friends[R.u]=nm(R)}),...(mate(R)?[]:[inv.includes(R.u)?B('Позвали',()=>{},1):B('В группу',()=>{if(!my.p)my.p=rid(6);inv.push(R.u)})])]:[]));if(mate(R))i.className='grp';return i}),
    ...off.map(u=>{const i=row(friends[u]+', '+t('друг')+', '+t('не в сети'),B('Убрать из друзей',()=>{delete friends[u]}));i.className='off';return i}))}
function play(k){me();inGame=false;G.play(k)}
function show(){G.snd.start();G.snd.play('ui');if(G.state=='play'){if(G.hold||G.player.dead||!G.pause('net'))return;inGame=true}else{inGame=false;G.ui.show('net')}el.row.hidden=inGame;sig='';
  needAddr()&&!el.addr.value.trim()?say('Впиши адрес компьютера, на котором запущен сервер игры.'):dead&&!local()?say(NO):(fails=0,go());list()}
function back(){if(box.hidden)return;G.snd.play('ui');if(inGame){inGame=false;G.resume()}else G.ui.show('menu')}
function text(){sig='';badge();el.h.textContent=t('В сети');el.x.setAttribute('aria-label',t('Закрыть'));el.how.textContent=t(local()?'Один запускает на компьютере «node server.mjs», остальные открывают адрес, который он покажет. Дальше все видят друг друга сами.':'Кто открыл игру, тот в сети. Выбирай зверя: друзья появятся рядом.');
  el.ln.textContent=t('Как тебя зовут');el.la.textContent=t('Адрес сервера');el.go[0].textContent=t('Выйти козерогом');el.go[1].textContent=t('Выйти барсом');el.st.textContent=status&&t(status);list()}
export default{id:'online',rows:[['В сети','Online','접속 중','Çevrimiçi'],['В сети: {0}','Online: {0}','접속 {0}명','Çevrimiçi: {0}'],['Ищем связь…','Connecting…','연결하는 중…','Bağlanılıyor…'],['Назад','Back','뒤로','Geri'],['{0} м','{0} m','{0} m','{0} m'],['Друг','Friend','친구','Arkadaş'],['Игрок','Player','플레이어','Oyuncu'],['козерог','ibex','아이벡스','dağ keçisi'],['барс','leopard','표범','pars'],['в меню','in the menu','메뉴에 있음','menüde'],['это ты','that is you','나','bu sensin'],
    ['друг','friend','친구','arkadaş'],['в группе','in your group','같은 그룹','grubunda'],['не в сети','offline','접속 안 함','çevrimdışı'],['В друзья','Add friend','친구 추가','Arkadaş ekle'],['Убрать из друзей','Remove friend','친구 삭제','Arkadaşlıktan çıkar'],['В группу','Invite to group','그룹에 초대','Gruba çağır'],['Позвали','Invited','초대함','Çağrıldı'],['Принять','Accept','수락','Kabul et'],['Нет','No','거절','Hayır'],['Выйти из группы','Leave group','그룹 나가기','Gruptan çık'],
    ['Тебя зовут в группу','You are invited to a group','그룹 초대가 왔다','Bir gruba çağrıldın'],['{0} зовёт в группу','{0} invites you to a group','{0} 님이 그룹에 초대했어','{0} seni gruba çağırıyor'],['Твой друг {0} в сети','Your friend {0} is online','친구 {0} 님이 접속했어','Arkadaşın {0} çevrimiçi'],
    ['Кто открыл игру, тот в сети. Выбирай зверя: друзья появятся рядом.','Whoever has the game open is online. Choose an animal: your friends will appear nearby.','게임을 연 사람은 모두 접속 중이다. 동물을 고르면 친구들이 근처에 나타난다.','Oyunu açan herkes çevrimiçi. Hayvanını seç: arkadaşların yakınında belirir.'],
    ['Один запускает на компьютере «node server.mjs», остальные открывают адрес, который он покажет. Дальше все видят друг друга сами.','One of you starts the game on a computer with “node server.mjs”, the others open the address it shows. After that everyone sees each other automatically.','한 사람이 컴퓨터에서 “node server.mjs”로 게임을 켜고, 나머지는 화면에 나온 주소를 연다. 그다음에는 모두가 저절로 서로를 본다.','Biriniz oyunu bilgisayarda “node server.mjs” ile başlatır, diğerleri gösterdiği adresi açar. Sonra herkes birbirini kendiliğinden görür.'],
    ['Как тебя зовут','Your name','이름','Adın'],['Адрес сервера','Server address','서버 주소','Sunucu adresi'],['Выйти козерогом','Go as an ibex','아이벡스로 나가기','Dağ keçisi olarak çık'],['Выйти барсом','Go as a leopard','표범으로 나가기','Pars olarak çık'],
    ['Ты в сети. Больше пока никого.','You are online. Nobody else yet.','접속했다. 아직 다른 사람은 없다.','Çevrimiçisin. Henüz başka kimse yok.'],['Сейчас в сети:','Online now:','지금 접속 중:','Şu an çevrimiçi:'],['Связь прервалась, пробуем снова…','Connection lost, trying again…','연결이 끊겨 다시 시도하는 중…','Bağlantı koptu, yeniden deneniyor…'],
    ['Впиши адрес компьютера, на котором запущен сервер игры.','Enter the address of the computer running the game server.','게임 서버를 켠 컴퓨터의 주소를 적어라.','Oyun sunucusunun çalıştığı bilgisayarın adresini yaz.'],
    ['Общая игра здесь не работает. Так бывает, если игра открыта по общей ссылке или без входа в аккаунт: попроси пригласить тебя по имени.','Playing together does not work here. This happens when the game is opened by a public link or without signing in: ask to be invited by name.','여기서는 함께 플레이할 수 없다. 공개 링크로 열었거나 로그인하지 않았을 때 그렇다. 이름으로 초대해 달라고 부탁하라.','Burada birlikte oynanamıyor. Oyun herkese açık bağlantıyla ya da giriş yapmadan açıldıysa böyle olur: adınla davet edilmeyi iste.'],
    ['Сервер игры не отвечает. Проверь адрес и что он запущен.','The game server is not responding. Check the address and that it is running.','게임 서버가 응답하지 않는다. 주소와 실행 여부를 확인하라.','Oyun sunucusu yanıt vermiyor. Adresi ve çalıştığını kontrol et.'],
    ['{0} в сети','{0} is online','{0} 님이 접속했어','{0} çevrimiçi'],['{0} теперь в горах','{0} joined','{0} 님이 들어왔어','{0} dağlara geldi'],['{0} больше не в горах','{0} left','{0} 님이 떠났어','{0} dağlardan ayrıldı'],
    ['Друзья продолжают играть','Your friends are still playing','친구들은 계속 플레이 중','Arkadaşların oynamaya devam ediyor']],
  init(g){G=g;my=Object.assign({n:'',a:'',u:'',p:''},Store('net'));if(!/^[a-z0-9]{6,12}$/.test(my.u))my.u=rid(8);if(typeof my.p!='string')my.p='';friends=Store('friends')||{};
    btn=$('button');document.getElementById('oSet').before(btn);box=$('section','scr dim');box.id='net';box.hidden=true;const hd=$('header');el.h=$('h2');el.x=$('button');el.x.className='x';el.x.innerHTML='<svg viewBox="0 0 24 24"><path class="ln" d="M5 5l14 14M19 5 5 19"/></svg>';hd.append(el.h);el.how=$('p','how');const f=$('form','fields');
    const field=(k,l,max,val)=>{const L=$('label'),s=$('span'),i=el[k]=$('input');i.type='text';i.maxLength=max;i.value=val||'';i.autocomplete='off';i.spellcheck=false;i.setAttribute('enterkeyhint','done');el[l]=s;L.append(s,i);f.append(L);i.onchange=()=>{if(k=='addr'){my.a=el.addr.value;keep();if(link)link.close();link=null;S=null;g.net=null;dead=false;fails=0;el.li.replaceChildren();sig='';go()}else{me();list()}};return L};
    field('name','ln',16,my.n);field('addr','la',60,my.a).hidden=!needAddr();f.onsubmit=e=>{e.preventDefault();document.activeElement.blur()};
    el.st=$('p');el.st.setAttribute('role','status');el.li=$('ul');const row=el.row=$('div','row');el.go=['ibex','leopard'].map(k=>{const b=$('button','pri');b.onclick=()=>play(k);row.append(b);return b});box.append(el.x,hd,el.st,el.li,f,row,el.how);document.body.append(box);
    chip=$('button');chip.id='bNet';chip.hidden=true;chip.innerHTML='<svg viewBox="0 0 24 24"><path class="ln" d="M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm-6 8c0-3 3-5 6-5s6 2 6 5m1-13.500a3 3 0 0 1 0 5.500m2 3c2 .700 3 2.300 3 5"/></svg><i></i>';chip.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation()});chip.onclick=show;document.querySelector('#hud .top').prepend(chip); // в горах: значок людей и сколько их на связи
    pb=$('button');document.getElementById('pSet').before(pb);pb.onclick=()=>{g.resume();show()};
    btn.onclick=show;el.x.onclick=back;addEventListener('keydown',e=>{if(e.repeat)return;if(e.code=='Escape'&&!box.hidden)back();else if(e.code=='KeyO'&&g.input.on&&!/INPUT/.test(document.activeElement.tagName))show()});text()},
  lang(){box&&text()},
  start(g){if(up()){me();push();S.begin(g.sim)}net()},
  leave(g){for(const e of tags.values())e.remove();tags.clear();if(S)S.end();g.net=null;inGame=false;badge()}, // связь не рвём: в меню мы по-прежнему в сети
  tick(g,dt){if(!S){if(!busy&&!dead&&fails<3&&(!needAddr()||el.addr.value.trim())&&(auto-=dt)<0){auto=20;go()}return} // пока связи нет, пробуем сами: сразу после запуска и ещё пару раз
    S.tick(dt);if(up()&&!S.on&&g.state=='play'&&!g.player.dead)S.begin(g.sim);net();if((lt-=dt)<0){lt=.5;list()}},
  marks(g){if(!g.net||!S||!S.on)return[];const p=g.player.pos,r=[];for(const R of S.peers.values())if(R.a&&!R.a.dead&&(R.k==g.kind||mate(R)))r.push(['friend',Math.atan2(R.a.pos.x-p.x,R.a.pos.z-p.z)]);return r},
  update(g){if(!S||!S.on)return;const c=g.cam.c,P=g.player,use=new Set();for(const R of S.peers.values()){const a=R.a;if(!a||a.dead)continue;const d=Math.hypot(a.pos.x-P.pos.x,a.pos.z-P.pos.z);if(R.k!=g.kind&&d>35&&!mate(R))continue; // чужака издали не выдаём, свою группу видно всегда
      v.set(a.pos.x,a.pos.y+(a.kind=='ibex'?1.75:1.15)*a.scale,a.pos.z);if(!g.sim.hf.visible(c.position.x,c.position.y,c.position.z,v.x,v.y,v.z))continue;v.project(c);if(v.z>1||Math.abs(v.x)>1.02||Math.abs(v.y)>1.02)continue;use.add(R.id);let e=tags.get(R.id);if(!e){e=$('div','nm');document.getElementById('hud').append(e);tags.set(R.id,e)}const n=nm(R)+(d>40?', '+t(['{0} м',Math.round(d/10)*10]):'');if(e.textContent!=n)e.textContent=n;e.classList.toggle('foe',R.k!=g.kind&&!mate(R));e.classList.toggle('grp',mate(R));e.style.transform=`translate(${(v.x*.5+.5)*stage.w}px,${(-v.y*.5+.5)*stage.h}px) translate(-50%,-100%)`}
    for(const[i,e]of tags)if(!use.has(i)){e.remove();tags.delete(i)}}};
