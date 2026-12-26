// Меню, настройки, показатели. Тексты и список настроек — здесь.
import {clamp,wrapA} from './util.js';import {t as tr,setLang,guess,addRows,LANGS} from './lang.js';import {MODS} from './mods/index.js';import {ICON} from './icons.js';
const $=s=>document.getElementById(s);
export const DEF={quality:'auto',rs:'auto',aa:'auto',fs:true,dyn:true,fps:false,sfx:.9,music:.6,amb:.8,sens:1,look:'stick',invert:false,fov:62,shake:1,follow:true,lefty:false,diff:'normal',vib:true,lang:null};
const FORM=[['Графика'],['quality','Качество',{auto:'Авто',low:'Низкое',medium:'Среднее',high:'Высокое',ultra:'Ультра'}],['rs','Разрешение',{auto:'Как у экрана',480:'480p',720:'720p',1080:'1080p (Full HD)',1440:'1440p (2K)',2160:'2160p (4K)'}],['aa','Сглаживание',{auto:'Авто',off:'Выключено',fxaa:'Быстрое (FXAA)',msaa:'Чёткое (MSAA)',best:'Лучшее (MSAA и FXAA)'}],['fs','Открывать игру на весь экран',1],['dyn','Подстраивать разрешение ради плавности',1],['fps','Показывать частоту кадров',1],
 ['Звук'],['sfx','Звуки',[0,1,.05]],['amb','Ветер и природа',[0,1,.05]],['music','Музыка',[0,1,.05]],
 ['Управление'],['look','Обзор справа',{stick:'Джойстик',swipe:'Свайп'}],['sens','Скорость камеры',[.3,2.2,.05]],['invert','Перевернуть обзор по вертикали',1],['follow','Камера сама встаёт за спину',1],['lefty','Для левшей: поменять стороны',1],['vib','Вибрация',1],
 ['Игра'],['lang','Язык',LANGS],['diff','Опасность',{calm:'Спокойно',normal:'Как в природе',wild:'Без пощады'}],['fov','Угол обзора',[50,85,1]],['shake','Тряска камеры',[0,1.5,.1]]];
for(const m of MODS){Object.assign(DEF,m.defaults);if(m.rows)addRows(m.rows);let sec=0;for(const r of m.settings||[]){if(r.length==1){sec=FORM.findIndex(q=>q.length==1&&q[0]==r[0]);if(sec<0){FORM.push(r);sec=FORM.length-1}continue}let i=sec+1;while(FORM[i]&&FORM[i].length>1)i++;FORM.splice(i,0,r)}}
const store=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem('ibex.'+k));localStorage.setItem('ibex.'+k,JSON.stringify(v))}catch(e){return null}};
export const Store=store;
export class UI{
  constructor(){this.set={...DEF,...store('set')};if(!LANGS[this.set.lang])this.set.lang=guess();this.lang();this.tq=[];this.tt=0}
  lang(){setLang(this.set.lang);this.form();this.how();if(this.kind)this.mode(this.kind);for(const m of MODS)m.lang&&m.lang();this.onLang&&this.onLang()}
  form(){const f=$('sf');f.replaceChildren(...FORM.map(([k,l,t])=>{if(!l){const h=document.createElement('h3');h.textContent=tr(k);return h}const w=document.createElement('label');w.className='f';const s=document.createElement('span');s.textContent=tr(l);w.append(s);let i;
    if(t===1){i=document.createElement('input');i.type='checkbox';i.checked=this.set[k];i.onchange=()=>this.put(k,i.checked)}
    else if(Array.isArray(t)){i=document.createElement('input');i.type='range';[i.min,i.max,i.step]=t;i.value=this.set[k];const o=document.createElement('output'),sh=()=>o.textContent=k=='fov'?i.value+'°':Math.round(i.value*100)+'%';sh();i.oninput=()=>{sh();this.put(k,+i.value)};i.id='s-'+k;w.append(i,o);return w}
    else{i=document.createElement('select');for(const v of Object.keys(t).sort((a,b)=>(b=='auto')-(a=='auto')))i.add(new Option(k=='lang'?t[v]:tr(t[v]),v));i.value=this.set[k];i.onchange=()=>this.put(k,i.value)}
    i.id='s-'+k;w.append(i);return w}))}
  put(k,v){this.set[k]=v;store('set',this.set);if(k=='lang')this.lang();this.onSet&&this.onSet(k,v)}
  how(){const kb='Клавиатура: WASD — бег, мышь — обзор, Shift — рывок, пробел — прыжок, F или левая кнопка — удар, E — есть, Q — свист или скрадывание, V — камера, Esc — пауза. Геймпад тоже работает.';
    const T=[['Телефон','Левый большой палец в любом месте слева — джойстик бега: чем дальше отклонил, тем быстрее. Правый палец справа — обзор. Камеру можно вести, не отпуская кнопку. Удобнее держать телефон горизонтально.'],['Компьютер',kb],
      ['Козерог','Копыта держат на склоне до 60 градусов: барсу там трудно, это твоё спасение. Рывок и прыжки тратят энергию, трава и отдых возвращают её.|Свист поднимает стадо. Если смотришь прямо на барса в засаде, он понимает, что раскрыт, и часто уходит.|Схватили — жми «Вырваться» как можно чаще. Удар рогами отбрасывает барса.|Солонцы дают силу. Их семь, найди все. На самой высокой вершине тоже стоит побывать.'],
      ['Снежный барс','Стадо видит, слышит и чует. Подходи против ветра, пригнувшись, замирай, когда козероги поднимают головы. Нападай сверху и в упор: рывка хватает на несколько секунд.|Прыгни на добычу и держи, кусая. Взрослый самец может отбиться рогами. Поешь у добычи, пока она не остыла.|На чужом участке хозяин может встретить тебя рыком.'],
      ['Берегись','Глаз сверху показывает, видят ли тебя. Закрыт — ты в безопасности, приоткрыт — кто-то ищет, распахнут и красный — тебя заметили.|Высокий обрыв калечит даже козерога: приземляйся на склон, он гасит удар. Слышишь грохот сверху — камнепад, уходи вбок. В буран почти ничего не видно, но и тебя тоже.'],...MODS.flatMap(m=>m.how||[]).map(([h,p])=>[h,p.join('|')])];
    $('ht').replaceChildren(...T.map(([h,p])=>{const s=document.createElement('section'),b=document.createElement('h3');b.textContent=tr(h);s.append(b,...p.split('|').map(x=>{const q=document.createElement('p');q.textContent=tr(x);return q}));return s}))}
  show(id){for(const s of document.querySelectorAll('.scr'))s.hidden=s.id!=id;$('hud').hidden=!!id;if(id){$(id).scrollTop=0}}
  toast(t,d=4.2,now){t=tr(t);if(this.cur==t||this.tq.some(q=>q[0]==t))return;if(now){this.tq.length=0;this.tt=0}this.tq.push([t,d])}
  mode(kind){this.kind=kind;const i=kind=='ibex';$('tAct').textContent=tr(i?'Рога':'Укус');$('tAlt').textContent=tr(i?'Свист':'Красться');$('iAct').setAttribute('d',i?'M8 21c-5-6-4-15 5-17 4 0 6 3 5 6m-4 11c-3-5-3-10 2-13':'M4 5c1 6 3 9 8 9s7-3 8-9M8 11v5m4-3v6m4-8v5');$('iAlt').setAttribute('d',i?'M4 14c3 0 4-4 8-4m3-4c3 3 3 9 0 12m3-15c5 5 5 13 0 18':'M3 17h18M5 17c0-4 3-6 7-6 3 0 4-2 6-2 1 0 2 1 2 3v5');$('stealth').hidden=true}
  tick(dt){if((this.tt-=dt)<0){const n=this.tq.shift(),e=$('toast');if(n){e.textContent=n[0];this.cur=n[0];this.tt=n[1];e.classList.add('on')}else if(this.cur){this.cur=null;e.classList.remove('on')}}}
  // s: {hp,en,food,yaw,marks:[[вид,угол,текст]],threat:{a,v},grab,goal,when,stealth,eat,run,alt}
  hud(s){const B=(id,v)=>{const e=$(id);e.style.transform=`scaleX(${clamp(v)})`;e.closest('.bar')&&e.closest('.bar').classList.toggle('low',v<.25)};B('hp',s.hp);B('en',s.en);B('fo',s.food);if(s.stealth!=null)$('sv').style.transform=`scaleX(${clamp(s.stealth)})`;
    const T=(id,t)=>{t=tr(t);const e=$(id);if(e.textContent!=t)e.textContent=t};T('goal',s.goal);T('when',s.when);
    const m=$('marks'),W=m.clientWidth/2||100;s.marks.forEach(([k,a],i)=>{let e=m.children[i];if(!e){e=document.createElement('span');m.append(e)}if(e.k!=tr(k)){e.k=tr(k);if(ICON[k]){e.innerHTML=`<svg viewBox="0 0 24 24"><path class="ln" d="${ICON[k]}"/></svg>`;e.style.color=k=='danger'?'var(--rose)':k=='food'||k=='meat'?'var(--moss)':k=='salt'||k=='friend'?'var(--ice)':k=='track'||k=='pack'?'var(--gold)':''}else{e.textContent=tr(k);e.style.color=''}}
      const d=-wrapA(a-s.yaw);e.style.transform=`translateX(${ICON[k]?clamp(d/1.1,-.86,.86)*W:d/1.1*W}px)`;e.style.visibility=!ICON[k]&&Math.abs(d)>1.3?'hidden':''});while(m.children.length>s.marks.length)m.lastChild.remove();
    const A=$('arc');A.style.opacity=s.threat?clamp(s.threat.v):0;if(s.threat)A.style.transform=`rotate(${-wrapA(s.threat.a-s.yaw)}rad)`;
    $('grab').hidden=!s.grab;if(s.grab){$('gr').style.transform=`scaleX(${clamp(s.grab.v)})`;$('grab').firstElementChild.textContent=tr(s.grab.t);T('grt',s.grab.h)}
    const e=$('bEat');e.hidden=!s.eat;if(s.eat)T('tEat',s.eat);$('bRun').classList.toggle('act',!!s.run);$('bAlt').classList.toggle('act',!!s.alt)}
}
