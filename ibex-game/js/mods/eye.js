// «Глаз»: закрыт — тебя не видят, приоткрывается — ищут, распахнут — заметили. Плюс знаки над зверями, которые смотрят на тебя.
// Когда что-то меняется к худшему, глаз на миг раскрывается крупно, потом уменьшается, уходит под компас и остаётся там полупрозрачным.
import {stage} from '../screen.js';import {clamp,damp} from '../util.js';import {t,lang} from '../lang.js';import * as T from '../../vendor/three.module.js';
const v=new T.Vector3();let el,lid,ball,open=0,marks=[],last=-1,blink=3,shown=0,cool=0,big=0,met=false;
const word=['Скрыт','Тебя ищут','Замечен!','Насторожились'];
// насколько тебя видят: 0..1 и кто именно
export function awareness(g){const s=g.sim,p=g.player;let v=0;const who=[];
  if(g.kind=='ibex'){for(const L of s.animals)if(L.kind=='leopard'&&!L.dead){const d=Math.hypot(L.pos.x-p.pos.x,L.pos.z-p.pos.z);let k=0;if(L.grab===p||L.state=='charge'&&L.quarry===p)k=1;else if(L.state=='stalk'&&L.quarry===p)k=clamp(.78-d/330,.22,.72);if(k>0){who.push([L,k,k>=1||d<26||s.playerSees(L,d)]);v=Math.max(v,k)}}}
  else{for(const h of s.herds){if(!h.c||Math.hypot(h.c.x-p.pos.x,h.c.z-p.pos.z)>330)continue;for(const a of h.m)if(!a.dead&&!a.gone){const w=a.aware.get(p.id)||0,k=h.state=='flee'&&h.threat===p?1:h.state=='alert'&&h.threat===p?Math.max(.5,Math.min(.8,w)):Math.min(.7,w*.8);if(k>.15){who.push([a,k,true]);v=Math.max(v,k)}}}
    for(const L of s.animals)if(L.state=='rival'&&!L.dead){who.push([L,1,true]);v=1}}
  return{v,who}}
export default{id:'eye',defaults:{eye:true},settings:[['Игра'],['eye','Глаз и знаки',1]],
  rows:[['Скрыт','Hidden','숨음','Gizli'],['Тебя ищут','Being hunted','누군가 노리는 중','Aranıyorsun'],['Замечен!','Spotted!','들켰다!','Fark edildin!'],['Насторожились','They are wary','경계 중','Tedirginler'],['Глаз и знаки','Eye and signs','눈과 표시','Göz ve işaretler']],
  init(g){el=document.createElement('div');el.id='eye';el.innerHTML='<svg viewBox="-50 -30 100 60"><defs><clipPath id="ec"><path id="ep"/></clipPath></defs><g clip-path="url(#ec)"><rect x="-50" y="-30" width="100" height="60" class="w"/><g id="eb"><circle r="15.500" class="i"/><ellipse class="p" rx="3.600" ry="12"/></g></g><path id="el"/></svg>';el.setAttribute('role','img');document.getElementById('hud').append(el);lid=[el.querySelector('#ep'),el.querySelector('#el')];ball=el.querySelector('#eb');
    for(let i=0;i<6;i++){const m=document.createElement('div');m.className='mk';m.innerHTML='<svg viewBox="0 0 24 24"><path d="M12 3v11m0 5v.5" /></svg>';document.getElementById('hud').append(m);marks.push(m)}},
  start(){open=shown=big=0;last=-1;met=false;el.classList.remove('big')},
  update(g,dt){const on=g.set.eye&&!g.player.dead;el.hidden=!on||!!(g.player.held||g.player.grab);if(!on){marks.forEach(m=>m.hidden=true);return}
    const{v:a,who}=awareness(g);g.aware=a;blink-=dt;const bl=blink<0?1:0;if(blink<-.12)blink=2.5+Math.random()*4;
    open=damp(open,bl&&a<.9?0:a,a>open?9:3.5,dt);if(a>.12)met=true;const act=a>.05||g.kind=='leopard'&&g.player.crouch;shown=damp(shown,(big-=dt)>0?1:act?.62:met?.34:0,big>0?14:3,dt);el.style.opacity=shown.toFixed(2);el.classList.toggle('big',big>0);const H=el.parentNode.classList;H.toggle('eyed',shown>.05);H.toggle('eyeb',big>0);
    const d=`M-46 0Q0 ${17-open*63} 46 0Q0 ${19+open*16} -46 0Z`;lid[0].setAttribute('d',d);lid[1].setAttribute('d',d);
    const w0=who.sort((x,y)=>y[1]-x[1])[0];let lx=0;if(w0){const b=Math.atan2(w0[0].pos.x-g.player.pos.x,w0[0].pos.z-g.player.pos.z)-g.cam.yaw;lx=-Math.sin(b)*14}ball.setAttribute('transform',`translate(${lx.toFixed(1)} 0) scale(${a>=.95?.86:1})`);
    const s=a>=.95?2:a>.12?(g.kind=='ibex'?1:3):0;if(s!=last){if(s&&(s==2||last<=0)&&cool<=0)big=s==2?.95:.75;last=s;el.dataset.s=s;el.setAttribute('aria-label',t(word[s]));if(s==2&&cool<=0){cool=6;g.snd.play('sting')}}cool-=dt;
    // знаки над головами тех, кто смотрит
    let i=0;const c=g.cam.c;for(const[o,k,known]of who){if(i>=6)break;if(!known)continue;v.set(o.pos.x,o.pos.y+(o.kind=='ibex'?1.9:1.25)*o.scale,o.pos.z).project(c);if(v.z>1||Math.abs(v.x)>1.05||Math.abs(v.y)>1.05)continue;const X=(v.x*.5+.5)*stage.w,Y=(-v.y*.5+.5)*stage.h;if(Y<112&&Math.abs(X-stage.w/2)<stage.w*.2)continue;const m=marks[i++];m.hidden=false;m.style.transform=`translate(${X}px,${Y}px) scale(${.7+k*.4})`;m.classList.toggle('hot',k>=.95)}for(;i<6;i++)marks[i].hidden=true}};
