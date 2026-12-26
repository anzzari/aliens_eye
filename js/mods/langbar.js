// Выбор языка прямо в главном меню: четыре названия в углу, нужное подсвечено. Тот же выбор есть в настройках.
import {LANGS} from '../lang.js';
let G,bar;
export default{id:'langbar',
  init(g){G=g;bar=document.createElement('div');bar.id='langs';bar.setAttribute('role','group');for(const k in LANGS){const b=document.createElement('button');b.type='button';b.textContent=LANGS[k];b.lang=k;b.onclick=()=>{g.snd.start();g.snd.play('ui');g.ui.put('lang',k)};bar.append(b)}document.getElementById('menu').append(bar);this.lang()},
  lang(){if(bar)for(const b of bar.children)b.setAttribute('aria-pressed',b.lang==G.ui.set.lang)}};
