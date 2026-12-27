// ПАНЕЛЬ УМЕНИЙ: у каждого героя свои картинки приёмов. На компьютере — ряд внизу экрана с клавишами, на телефоне — те же картинки на кнопках под пальцем.
// Картинки лежат одним листом assets/ui/skills.webp (6×6 клеток): номер клетки — второе число в строке приёма; пятое число 1 — картинка только на кнопке под пальцем, без места в ряду. Новый герой — новая строка в SETS, ядро игры не трогаем.
import {bitmap} from '../assets.js';import {t} from '../lang.js';import {COMBO as C} from '../config.js';import {archery,air} from './archer.js';
const COLS=6,ROWS=6,$=s=>document.getElementById(s);
// кнопка игры, клетка картинки, название, клавиша
export const SETS={
  archer:{who:24,s:[['bAct',0,'Выстрел','F'],['bJump',1,'Тройной прыжок','Пробел'],['bPaw',2,'Раскол неба','R'],['bFly',3,'Сальто с залпом','G'],['bRain',4,'Пять в миг','T'],['bRun',31,'Рывок','Shift',1],['bAlt',30,'Красться','Q',1]],eye:['bAct','bJump']},
  leopard:{who:25,s:[['bAct',6,'Укус','F'],['bPaw',7,'Лапы','R'],['bAlt',8,'Красться','Q'],['bJump',9,'Прыжок','Пробел'],['bFly',10,'Крылья','G'],['bRun',11,'Рывок','Shift']]},
  ibex:{who:26,s:[['bAct',12,'Рога','F'],['bAlt',13,'Свист','Q'],['bJump',14,'Прыжок','Пробел'],['bRun',15,'Рывок','Shift']]},
  dragon:{who:27,s:[['bAct',18,'Пламя','F'],['bAlt',19,'Вдох зимы','Q'],['bRun',20,'Молния','Shift'],['bPaw',21,'Схватить','R'],['bFly',22,'Выше бури','G'],['bJump',23,'Чешуя','Пробел']]}};
const cell=i=>`${i%COLS/(COLS-1)*100}% ${(i/COLS|0)/(ROWS-1)*100}%`;
let G,bar,who,L=[],kind='',T=0,url='',ask=null;
const load=()=>ask||(ask=bitmap('assets/ui/skills.webp',false).then(b=>{const c=document.createElement('canvas');c.width=b.width;c.height=b.height;c.getContext('2d').drawImage(b,0,0);url=c.toDataURL('image/jpeg',.86);document.documentElement.style.setProperty('--skills',`url(${url})`);document.body.classList.add('skl')}).catch(()=>{}));
function build(k){kind=k;const S=SETS[k];for(const q of document.querySelectorAll('#btns .pic')){q.classList.remove('pic');q.style.removeProperty('--at')}bar.replaceChildren();L=[];bar.hidden=!S;if(!S)return;
  who=document.createElement('i');who.className='who';who.style.setProperty('--at',cell(S.who));bar.append(who);
  for(const[id,pic,name,key,only]of S.s){const b=$(id);if(!b)continue;b.classList.add('pic');b.style.setProperty('--at',cell(pic));let n=b.querySelector('em');if(!n){n=document.createElement('em');b.append(n)}n.textContent='';
    const e=document.createElement('button');e.type='button';e.className='sl';e.style.setProperty('--at',cell(pic));e.innerHTML='<i></i><u></u><em></em><kbd></kbd><span></span>';e.lastChild.textContent=t(name);e.children[3].textContent=t(key);e.setAttribute('aria-label',t(name));
    const a=b.dataset.act;e.addEventListener('pointerdown',v=>{v.preventDefault();v.stopPropagation();const I=G.input;I.hold[a]=true;I.ev.push(a);I.wakeT=performance.now()});for(const x of['pointerup','pointercancel','pointerleave'])e.addEventListener(x,()=>{G.input.hold[a]=false});
    if(!only)bar.append(e);L.push({id,b,e,n,name,key,only})}}
// сколько осталось ждать, 0..1, и число на значке
function state(id){if(kind!='archer')return[0,''];const A=archery(),s=A.show,n=A.bow?A.bow.n:'';if(id=='bAct')return[0,n];if(id=='bJump')return[0,'◆'.repeat(Math.max(0,air().left))];if(!s)return[0,''];
  if(id=='bPaw')return[s.c.cool/C.skyCool,''];if(id=='bFly'&&!A.horse)return[s.cd.back/C.cool.back,''];if(id=='bRain')return[s.cd.rain/C.cool.rain,''];return[0,'']}
export default{id:'skillbar',
  rows:[['Выстрел','Shot','발사','Atış'],['Тройной прыжок','Triple jump','삼단 점프','Üçlü sıçrama'],['Раскол неба','Skyshatter','하늘 가르기','Gök Yaran'],['Сальто с залпом','Backflip volley','공중제비 연사','Taklalı yaylım'],['Пять в миг','Five at once','한순간 다섯 발','Bir anda beş'],
    ['Пламя','Flame','화염','Alev'],['Вдох зимы','Breath of winter','겨울의 숨결','Kış soluğu'],['Схватить','Seize','붙잡기','Kap'],['Выше бури','Above the storm','폭풍 위로','Fırtınanın üstü'],['Чешуя','Scales','비늘','Pullar'],['Пробел','Space','스페이스','Boşluk']],
  init(g){G=g;bar=document.createElement('div');bar.id='sk';bar.hidden=true;$('hud').append(bar)},
  lang(){if(kind)build(kind)},
  start(g){load();build(g.kind);T=0},
  leave(){bar.hidden=true},
  update(g,dt){if((T-=dt)>0||!SETS[kind])return;T=.08;const sky=document.body.classList.contains('sky'),ar=kind!='archer'||air().third,eye=SETS[kind].eye;
    for(const s of L){const[cd,n]=state(s.id),off=s.only||s.b.hidden||sky||!ar&&!eye.includes(s.id);s.e.hidden=off;if(off)continue;const k=Math.max(0,Math.min(1,cd||0));if(s.cd!==k){s.cd=k;s.e.style.setProperty('--cd',k);s.b.style.setProperty('--cd',k);s.e.classList.toggle('wait',k>0);s.b.classList.toggle('wait',k>0)}
      if(s.nn!==n){s.nn=n;s.e.children[2].textContent=n;s.n.textContent=n}s.e.classList.toggle('on',s.b.classList.contains('on')||s.b.classList.contains('act')||!!g.input.hold[s.b.dataset.act])}}};
