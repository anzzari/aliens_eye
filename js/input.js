// Управление: сенсор (плавающие джойстики + кнопки), клавиатура с мышью, геймпад.
import {clamp} from './util.js';import {at,stage} from './screen.js';
export class Input{
  constructor(el,set){this.el=el;this.set=set;this.mx=0;this.my=0;this.dx=0;this.dy=0;this.k={};this.hold={};this.ev=[];this.on=false;this.touch=matchMedia('(pointer:coarse)').matches;this.mode=this.touch?'touch':'kb';this.L=null;this.R=null;this.lookT=9;this.wakeT=0;this.quiet=false; // wakeT — когда в последний раз трогали кнопки, quiet — кнопки сейчас погасли
    const q=s=>document.querySelector(s);this.sl=q('#stickL');this.sr=q('#stickR');
    el.addEventListener('pointerdown',e=>this.down(e));addEventListener('pointermove',e=>this.move(e));for(const t of['pointerup','pointercancel'])addEventListener(t,e=>this.up(e));
    // удержание левой кнопки: тетива лука. Правая при зажатой левой — отмена (отдельного pointerdown браузер тогда не присылает)
    addEventListener('mousedown',e=>{if(!this.on||e.target!=el)return;if(e.button==0&&(this.lock||this.drag))this.hold.fire=true;if(e.button==2&&e.buttons&1)this.ev.push('alt')});addEventListener('mouseup',e=>{if(e.button==0)this.hold.fire=false});
    el.addEventListener('contextmenu',e=>e.preventDefault());document.addEventListener('touchmove',e=>{if(this.on&&e.cancelable)e.preventDefault()},{passive:false});
    document.querySelectorAll('[data-act]').forEach(b=>{const a=b.dataset.act;b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();try{b.setPointerCapture(e.pointerId)}catch(_){}const act=a!='pause'&&a!='cam';
      // погасшая кнопка: короткое касание — действие, а если палец повёл, то это обзор
      if(act&&this.quiet&&a!='eat'){this.B={id:e.pointerId,...at(e),a,b,d:0,t:performance.now()};return}
      if(act)this.wakeT=performance.now();b.classList.add('on');this.hold[a]=true;this.ev.push(a);if(act)this.B={id:e.pointerId,...at(e)}});
      for(const t of['pointerup','pointercancel','lostpointercapture'])b.addEventListener(t,()=>{b.classList.remove('on');this.hold[a]=false})});
    const map={Space:'jump',KeyE:'eat',KeyF:'act',KeyQ:'alt',KeyC:'alt',KeyV:'cam',Escape:'pause',KeyP:'pause',KeyR:'paw',KeyG:'fly',KeyT:'rain'};
    addEventListener('keydown',e=>{if(e.target.tagName=='INPUT'&&e.code!='Escape')return;this.k[e.code]=1;if(this.on&&['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Tab'].includes(e.code))e.preventDefault();if(e.repeat)return;if(map[e.code])this.ev.push(map[e.code]);this.setMode('kb')});
    addEventListener('keyup',e=>{this.k[e.code]=0});addEventListener('blur',()=>this.reset());
    document.addEventListener('pointerlockchange',()=>{const l=document.pointerLockElement==el;if(this.lock&&!l&&this.on)this.ev.push('pause');this.lock=l});
  }
  setMode(m){if(m!=this.mode){this.mode=m;document.body.classList.toggle('touch',m=='touch');this.onMode&&this.onMode(m)}}
  press(B){this.wakeT=performance.now();this.ev.push(B.a);B.b.classList.add('on');this.hold[B.a]=true;B.a=null}
  reset(){this.k={};this.hold={};this.L=this.R=null;this.dx=this.dy=0;this.sl.classList.remove('on');this.sr.classList.remove('on');document.querySelectorAll('[data-act].on').forEach(b=>b.classList.remove('on'))}
  enable(v){this.on=v;this.reset();this.ev.length=0;if(!v&&document.pointerLockElement)document.exitPointerLock()}
  lockMouse(){try{const p=this.el.requestPointerLock();p&&p.catch&&p.catch(()=>{})}catch(e){}}
  down(e){if(!this.on)return;
    if(e.pointerType=='mouse'){this.setMode('kb');if(!this.lock)this.lockMouse();if(this.lock||this.drag){this.ev.push(e.button==2?'alt':'act')}this.drag=at(e);return}
    this.setMode('touch');e.preventDefault();const c=at(e),left=(c.x<stage.w*.46)!=!!this.set.lefty,o={id:e.pointerId,x0:c.x,y0:c.y,x:c.x,y:c.y,t:performance.now()};
    if(this.fight&&left)this.ev.push('tap'); // в схватке можно стучать обеими руками
    if(left&&!this.L){this.L=o;this.show(this.sl,o)}else if(!left){if(!this.R){this.R=o;if(this.set.look!='swipe')this.show(this.sr,o)}this.ev.push('tap')}}
  show(s,o){s.style.transform=`translate(${o.x0}px,${o.y0}px)`;s.classList.add('on');s.firstElementChild.style.transform=''}
  move(e){if(!this.on)return;const S=this.set.sens,c=at(e);
    if(e.pointerType=='mouse'){if(this.lock){this.dx+=e.movementX*.0024*S;this.dy+=e.movementY*.0024*S;this.lookT=0}else if(this.drag&&e.buttons){this.dx+=(c.x-this.drag.x)*.005*S;this.dy+=(c.y-this.drag.y)*.005*S;this.drag=c;this.lookT=0}return}
    const L=this.L,R=this.R;
    if(this.B&&e.pointerId==this.B.id){const B=this.B;if(B.a&&(B.d+=Math.hypot(c.x-B.x,c.y-B.y))>12)B.a=null;this.dx+=(c.x-B.x)*.0062*S;this.dy+=(c.y-B.y)*.0050*S;if(Math.hypot(c.x-B.x,c.y-B.y)>1)this.lookT=0;B.x=c.x;B.y=c.y}   // камеру можно вести, не отпуская кнопку
    if(L&&e.pointerId==L.id){L.x=c.x;L.y=c.y;const m=62;let dx=L.x-L.x0,dy=L.y-L.y0,d=Math.hypot(dx,dy);if(d>m*1.35){const k=(d-m*1.35)/d;L.x0+=dx*k;L.y0+=dy*k;dx=L.x-L.x0;dy=L.y-L.y0;d=m*1.35;this.sl.style.transform=`translate(${L.x0}px,${L.y0}px)`}const q=Math.min(1,m/Math.max(d,1));this.sl.firstElementChild.style.transform=`translate(${dx*q}px,${dy*q}px)`}
    if(R&&e.pointerId==R.id){const dx=c.x-R.x,dy=c.y-R.y;R.x=c.x;R.y=c.y;const k=this.set.look=='stick'?.0036:.0062;this.dx+=dx*k*S;this.dy+=dy*k*.82*S;this.lookT=0;const X=R.x-R.x0,Y=R.y-R.y0,d=Math.hypot(X,Y),q=Math.min(1,56/Math.max(d,1));this.sr.firstElementChild.style.transform=`translate(${X*q}px,${Y*q}px)`}}
  up(e){if(this.L&&e.pointerId==this.L.id){this.L=null;this.sl.classList.remove('on')}if(this.R&&e.pointerId==this.R.id){if(performance.now()-this.R.t<260&&Math.hypot(this.R.x-this.R.x0,this.R.y-this.R.y0)<12)this.wakeT=performance.now();this.R=null;this.sr.classList.remove('on')}if(this.B&&e.pointerId==this.B.id){const B=this.B;if(B.a){this.press(B);const q=B.b;setTimeout(()=>{q.classList.remove('on');this.hold[q.dataset.act]=false},90)}this.B=null}if(e.pointerType=='mouse')this.drag=null}
  poll(dt){const k=this.k;let x=(k.KeyD||k.ArrowRight?1:0)-(k.KeyA||k.ArrowLeft?1:0),y=(k.KeyW||k.ArrowUp?1:0)-(k.KeyS||k.ArrowDown?1:0),mag=Math.hypot(x,y);if(mag>1){x/=mag;y/=mag;mag=1}let run=!!(k.ShiftLeft||k.ShiftRight)||!!this.hold.run;if(this.mode=='kb'&&mag)mag=k.AltLeft?.25:.72;this.lookT+=dt;if(this.B&&this.B.a&&performance.now()-this.B.t>170)this.press(this.B);
    if(this.L){const dx=this.L.x-this.L.x0,dy=this.L.y-this.L.y0,d=Math.hypot(dx,dy),m=clamp((d-7)/55);if(d>7){x=dx/d;y=-dy/d;mag=m}else mag=0}
    if(this.R&&this.set.look=='stick'){const X=this.R.x-this.R.x0,Y=this.R.y-this.R.y0,f=v=>Math.sign(v)*clamp((Math.abs(v)-16)/48)**1.6;const a=f(X),b=f(Y);if(a||b){this.dx+=a*3.0*dt*this.set.sens;this.dy+=b*1.7*dt*this.set.sens;this.lookT=0}}
    const g=navigator.getGamepads&&[...navigator.getGamepads()].find(p=>p&&p.connected&&p.axes.length>=4);
    if(g){const a=g.axes,d=Math.hypot(a[0],a[1]);if(d>.16){this.setMode('pad');x=a[0]/d;y=-a[1]/d;mag=clamp((d-.16)/.8)}const r=v=>Math.abs(v)>.14?Math.sign(v)*((Math.abs(v)-.14)/.86)**1.7:0;const rx=r(a[2]),ry=r(a[3]);if(rx||ry){this.dx+=rx*3.4*dt*this.set.sens;this.dy+=ry*2.1*dt*this.set.sens;this.lookT=0}
      const B={0:'jump',1:'alt',2:'act',3:'eat',4:'cam',5:'paw',9:'pause',14:'fly'};this.gb=this.gb||{};for(const i in B){const p=g.buttons[i]&&g.buttons[i].pressed;if(p&&!this.gb[i]){this.ev.push(B[i]);this.setMode('pad')}this.gb[i]=p}const rt=g.buttons[7]&&g.buttons[7].value>.3;this.pf=!!(this.bow&&rt);run=run||rt&&!this.bow||(g.buttons[10]&&g.buttons[10].pressed)}
    const G_=this.gb||{},o={x:mag?x:0,y:mag?y:0,mag,run,up:!!(k.Space||this.hold.jump||G_[0]),fire:!!(k.KeyF||this.hold.fire||this.hold.act||G_[2]||this.pf),down:!!(k.KeyQ||k.KeyC||k.ControlLeft||this.hold.alt||G_[1]),dx:this.dx,dy:this.dy*(this.set.invert?-1:1),ev:this.ev.splice(0)};this.dx=this.dy=0;return o}
}
