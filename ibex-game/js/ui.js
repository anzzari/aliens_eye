// Меню, настройки, показатели. Тексты и список настроек — здесь.
import {clamp,wrapA} from './util.js';import {t as tr,setLang,guess,addRows,LANGS} from './lang.js';import {MODS} from './mods/index.js';import {ICON,ACT} from './icons.js';
const $=s=>document.getElementById(s);
export const DEF={quality:'auto',rs:'auto',aa:'auto',fs:true,dyn:true,fps:false,sfx:.9,music:.6,amb:.8,sens:1,look:'stick',invert:false,fov:62,shake:1,season:'auto',ctl:'fade',follow:true,lefty:false,diff:'normal',vib:true,lang:null};
const FORM=[['Графика'],['quality','Качество',{auto:'Авто',low:'Низкое',medium:'Среднее',high:'Высокое',ultra:'Ультра'}],['rs','Разрешение',{auto:'Как у экрана',480:'480p',720:'720p',1080:'1080p (Full HD)',1440:'1440p (2K)',2160:'2160p (4K)'}],['aa','Сглаживание',{auto:'Авто',off:'Выключено',fxaa:'Быстрое (FXAA)',msaa:'Чёткое (MSAA)',best:'Лучшее (MSAA и FXAA)'}],['fs','На весь экран',1],['dyn','Плавность важнее',1],['fps','Частота кадров',1],
 ['Звук'],['sfx','Звуки',[0,1,.05]],['amb','Ветер и природа',[0,1,.05]],['music','Музыка',[0,1,.05]],
 ['Управление'],['look','Обзор справа',{stick:'Джойстик',swipe:'Свайп'}],['sens','Скорость камеры',[.3,2.2,.05]],['invert','Обзор наоборот',1],['follow','Камера за спиной',1],['ctl','Кнопки на экране',{fade:'Гаснут сами',soft:'Прозрачные',on:'Всегда видны'}],['lefty','Для левшей',1],['vib','Вибрация',1],
 ['Игра'],['lang','Язык',LANGS],['season','Время года',{auto:'Сменяются сами',spring:'Весна',summer:'Лето',autumn:'Осень',winter:'Зима'}],['diff','Опасность',{calm:'Спокойно',normal:'Как в природе',wild:'Без пощады'}],['fov','Угол обзора',[50,85,1]],['shake','Тряска камеры',[0,1.5,.1]]];
for(const m of MODS){Object.assign(DEF,m.defaults);if(m.rows)addRows(m.rows);let sec=0;for(const r of m.settings||[]){if(r.length==1){sec=FORM.findIndex(q=>q.length==1&&q[0]==r[0]);if(sec<0){FORM.push(r);sec=FORM.length-1}continue}let i=sec+1;while(FORM[i]&&FORM[i].length>1)i++;FORM.splice(i,0,r)}}
const store=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem('ibex.'+k));localStorage.setItem('ibex.'+k,JSON.stringify(v))}catch(e){return null}};
export const Store=store;
export class UI{
  constructor(){for(const e of document.querySelectorAll('[data-ic]'))e.setAttribute('d',ACT[e.dataset.ic]);this.tab={};this.set={...DEF,...store('set')};if(!LANGS[this.set.lang])this.set.lang=guess();this.lang();this.tq=[];this.tt=0}
  lang(){setLang(this.set.lang);this.form();this.how();if(this.kind)this.mode(this.kind);for(const m of MODS)m.lang&&m.lang();this.onLang&&this.onLang()}
  // экран с вкладками: заголовок — вкладка, под ним своя страница
  tabs(id,box,P){const nav=$(id).querySelector('.tabs'),go=i=>{this.tab[id]=i;P.forEach(([,p],n)=>{p.hidden=n!=i;nav.children[n].setAttribute('aria-selected',n==i)});box.scrollTop=0};
    nav.replaceChildren(...P.map(([h],n)=>{const b=document.createElement('button');b.type='button';b.setAttribute('role','tab');b.textContent=tr(h);b.onclick=()=>{go(n);this.onTab&&this.onTab()};return b}));box.replaceChildren(...P.map(p=>p[1]));go(Math.min(this.tab[id]||0,P.length-1))}
  form(){const P=[];for(const[k,l,t]of FORM){if(!l){const s=document.createElement('section');P.push([k,s]);continue}P[P.length-1][1].append(this.field(k,l,t))}this.tabs('settings',$('sf'),P)}
  field(k,l,t){const w=document.createElement('label');w.className='f';const s=document.createElement('span');s.textContent=tr(l);w.append(s);let i;const fill=()=>i.style.setProperty('--p',(i.value-i.min)/(i.max-i.min)*100+'%');
    if(t===1){i=document.createElement('input');i.type='checkbox';i.checked=this.set[k];i.onchange=()=>this.put(k,i.checked)}
    else if(Array.isArray(t)){i=document.createElement('input');i.type='range';[i.min,i.max,i.step]=t;i.value=this.set[k];const o=document.createElement('output'),sh=()=>o.textContent=k=='fov'?i.value+'°':Math.round(i.value*100)+'%';sh();fill();i.oninput=()=>{sh();fill();this.put(k,+i.value)};i.id='s-'+k;w.append(i,o);return w}
    else{i=document.createElement('select');for(const v of Object.keys(t).sort((a,b)=>(b=='auto')-(a=='auto')))i.add(new Option(k=='lang'?t[v]:tr(t[v]),v));i.value=this.set[k];i.onchange=()=>this.put(k,i.value);
      // ‹ значение ›: стрелки перебирают варианты, по самому слову открывается список
      const S=document.createElement('div');S.className='step';const ar=(d,p,l)=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',tr(l));b.innerHTML=`<svg viewBox="0 0 24 24"><path class="ln" d="${p}"/></svg>`;b.onclick=e=>{e.preventDefault();i.selectedIndex=(i.selectedIndex+d+i.length)%i.length;this.put(k,i.value)};return b};
      S.append(ar(-1,'M15 5 8 12l7 7','Назад'),i,ar(1,'m9 5 7 7-7 7','Вперёд'));i.id='s-'+k;w.append(S);return w}
    i.id='s-'+k;w.append(i);return w}
  put(k,v){this.set[k]=v;store('set',this.set);if(k=='lang')this.lang();this.onSet&&this.onSet(k,v)}
  how(){const L=(...a)=>a.map(x=>{const p=document.createElement('p');p.textContent=tr(x);return p}),K=(c,a)=>{const d=document.createElement('div');d.className='keys-g '+c;d.append(...a.map(([k,x])=>{const r=document.createElement('p');r.innerHTML=ACT[k]?`<svg viewBox="0 0 24 24"><path class="ln" d="${ACT[k]}"/></svg>`:`<kbd>${tr(k)}</kbd>`;r.append(tr(x));return r}));return d};
    const T=[['Управление',[K('for-touch',[['jump','Прыжок'],['run','Рывок'],['horns','Рога'],['bite','Укус'],['whistle','Свист'],['stalk','Красться'],['eat','Есть'],['map','Карта']]),K('for-keys',[['Пробел','Прыжок'],['Shift','Рывок'],['F','Удар'],['Q','Свист, красться'],['E','Есть'],['M','Карта'],['V','Камера'],['1 2 3','Приказы']]),...L('Слева бег, справа обзор','Дальше отклонишь — быстрее бежишь','Геймпад тоже работает')]],
      ['Козерог',L('На крутых скалах барс тебя не достанет','Увидел барса — смотри на него и свисти','Рога отбрасывают барса','Солонцы возвращают силы')],
      ['Снежный барс',L('Подходи против ветра, пригнувшись','Замирай, когда козероги поднимают головы','Бросайся сверху и в упор')],
      ['Берегись',L('Глаз сверху покраснел — тебя заметили','Поймали или поймал — жми быстро-быстро','С обрыва прыгай на склон, а не на ровное','Грохот сверху — уходи вбок','Каждая ночь приносит новое время года','Зимой трава под снегом: ешь дольше')],...MODS.flatMap(m=>m.how||[]).map(([h,p])=>[h,L(...p)])];
    T[0][1].slice(2,4).forEach(e=>e.classList.add('for-touch'));T[0][1][4].classList.add('for-keys');this.tabs('how',$('ht'),T.map(([h,a])=>{const s=document.createElement('section');s.append(...a);return[h,s]}))}
  show(id){for(const s of document.querySelectorAll('.scr'))s.hidden=s.id!=id;$('hud').hidden=!!id;if(id){$(id).scrollTop=0;const l=$(id).lastElementChild;if(l)l.scrollTop=0}}
  toast(t,d=3.4,now){t=tr(t);if(this.cur==t||this.tq.some(q=>q[0]==t))return;if(now){this.tq.length=0;this.tt=0}this.tq.push([t,d])}
  mode(kind){this.kind=kind;const i=kind=='ibex';$('tAct').textContent=tr(i?'Рога':'Укус');$('tAlt').textContent=tr(i?'Свист':'Красться');$('iAct').setAttribute('d',i?ACT.horns:ACT.bite);$('iAlt').setAttribute('d',i?ACT.whistle:ACT.stalk)}
  tick(dt){if((this.tt-=dt)<0){const n=this.tq.shift(),e=$('toast');if(n){e.textContent=n[0];this.cur=n[0];this.tt=n[1];e.classList.add('on')}else if(this.cur){this.cur=null;e.classList.remove('on')}}}
  // текст показывается на время, когда меняется его ключ: key — что именно изменилось
  flash(id,key,sec,hold){const e=$(id),F=this.fl||(this.fl={}),q=F[id]||(F[id]={});if(q.k!==key){q.k=key;q.t=sec}e.classList.toggle('on',(q.t-=.066)>0||!!hold)}
  // s: {hp,en,food,yaw,marks:[[вид,угол,текст]],threat:{a,v},grab,goal,when,hour,wake,idle,teach,eat,run,alt}
  hud(s){const Z=this.bz||(this.bz={}),B=(id,v,rest)=>{const e=$(id),b=e.closest('.bar'),q=Z[id]||(Z[id]={v,t:3});e.style.transform=`scaleX(${clamp(v)})`;if(Math.abs(v-q.v)>.02){q.v=v;q.t=3}q.t-=.066;const busy=q.t>0||s.wake||v<.4;b.classList.toggle('low',v<.25);b.classList.toggle('full',rest&&v>.985&&!s.wake&&q.t<=0);b.classList.toggle('idle',!busy)};B('hp',s.hp,1);B('en',s.en,1);B('fo',s.food,0);
    const T=(id,t)=>{t=tr(t);const e=$(id);if(e.textContent!=t)e.textContent=t};T('goal',s.goal);this.flash('goal',$('goal').textContent,6,s.alt);
    // кнопки: гаснут, если их не трогать, и возвращаются по касанию или при опасности
    const hide=s.ctl=='fade'&&s.idle>4&&!s.wake&&!s.teach,held=!!s.grab;this.quiet=hide;$('hud').classList.toggle('quiet',hide);$('btns').classList.toggle('hide',hide);$('btns').hidden=held;$('padhint').classList.toggle('hide',hide||held);document.body.classList.toggle('teach',!!s.teach);document.body.classList.toggle('fight',held);document.body.classList.toggle('ctl-on',s.ctl=='on');
    const O=$('ord');if(O){O.hidden=held;O.classList.toggle('hide',hide&&!(s.ordT>0))}
    // компас: буквы уступают место значкам, а под главной целью — расстояние
    const m=$('marks'),W=m.clientWidth/2||100,X=s.marks.map(([k,a])=>{const d=-wrapA(a-s.yaw);return ICON[k]?clamp(d/1.1,-.76,.76)*W:d/1.1*W});s.marks.forEach(([k,a,dist,hot],i)=>{let e=m.children[i];if(!e){e=document.createElement('span');m.append(e)}if(e.k!=tr(k)){e.k=tr(k);if(ICON[k])e.innerHTML=`<svg viewBox="0 0 24 24"><path class="ln" d="${ICON[k]}"/></svg><u></u>`;else e.textContent=tr(k)}
      if(ICON[k]){const c=hot||k=='danger'?'var(--rose)':k=='track'||k=='pack'?'var(--gold)':k=='salt'||k=='friend'?'var(--ice)':'';if(e.c!==c)e.style.color=e.c=c;const n=dist?tr(['{0} м',dist]):'';if(e.lastChild.textContent!=n)e.lastChild.textContent=n}else if(e.c)e.style.color=e.c='';
      const top=j=>s.marks[j][0]=='danger'?3:s.marks[j][0]=='track'?2:ICON[s.marks[j][0]]?1:0,lost=X.some((x,j)=>j!=i&&Math.abs(x-X[i])<19&&(top(j)>top(i)||top(j)==top(i)&&j<i));e.style.transform=`translateX(${X[i]}px)`;e.style.visibility=lost||!ICON[k]&&Math.abs(X[i])>W?'hidden':''});while(m.children.length>s.marks.length)m.lastChild.remove();
    const A=$('arc');A.style.opacity=s.threat?clamp(s.threat.v):0;if(s.threat)A.style.transform=`rotate(${-wrapA(s.threat.a-s.yaw)}rad)`;
    const G=s.grab;$('grab').hidden=!G;for(const e of document.querySelectorAll('.tapr'))e.hidden=!G;if(G){const me=clamp(G.a),it=clamp(G.b),I=G.k=='ibex';$('ga').style.transform=`scaleX(${I?me:it})`;$('gb').style.transform=`scaleX(${I?it:me})`;T('grt',G.h);T('gk',G.key);
      if(this.gn!=G.n){this.gn=G.n;for(const e of[...document.querySelectorAll('.tapr'),$('gk')])e.animate&&e.animate([{scale:.86,filter:'brightness(1.6)'},{scale:1,filter:'none'}],{duration:150})}}
    const e=$('bEat');e.hidden=!s.eat;if(s.eat)T('tEat',s.eat);$('bRun').classList.toggle('act',!!s.run);$('bAlt').classList.toggle('act',!!s.alt)}
}
