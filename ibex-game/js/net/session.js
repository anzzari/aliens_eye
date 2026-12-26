// Общий мир для нескольких игроков. Каждый сам считает своего зверя; один из игроков («ведущий») считает стада, барсов, время и погоду.
// Ушёл ведущий — его место занимает следующий, мир продолжается. За урон отвечает тот, кому принадлежит жертва.
// Здесь нет ни графики, ни сети: на входе link {peers:Map(ключ→{d,n,at}), send(состояние)}. Проверяется в tests/net.test.mjs.
import {Animal} from '../sim.js';import {clamp,damp,dampA,wrapA,rng} from '../util.js';
const ST=['graze','rest','patrol','stalk','charge','flee','toeat','eat','rival','dead','flank'],HS=['calm','alert','flee'];
const r1=v=>Math.round(v*10)/10,r2=v=>Math.round(v*100)/100,num=v=>typeof v=='number'&&Number.isFinite(v),D=(a,b)=>Math.hypot(a.pos.x-b.pos.x,a.pos.z-b.pos.z);
export const PROTO='ib1',MAXP=8;
export class Session{
  constructor(link,id,name=''){Object.assign(this,{link,id,name,room:'',peers:new Map(),on:false,seq:0,ring:[],since:0,tag:Math.random().toString(36).slice(2,5),wn:0,tS:0,tW:0,placed:false,sim:null,host:null,last:0,clock:()=>performance.now()})}
  // ---------- вход и выход ----------
  begin(sim){this.sim=sim;sim.net=this;sim.guest=false;this.since=Date.now();this.on=true;this.placed=false;this.newcomer=true;this.t0=this.clock();this.wSeen=null;for(const R of this.peers.values()){R.a=null;R.n=-1}this.tS=this.tW=0}
  end(){if(!this.on)return;const S=this.sim;for(const a of S.animals.slice())if(a.human)this.drop(a);if(S.guest)this.promote();S.net=null;this.on=false;this.sim=null;this.host=null;this.tS=0;for(const R of this.peers.values())R.a=null}
  get count(){let n=this.on?1:0;for(const R of this.peers.values())if(R.k)n++;return n}
  uid(a){return a?a===this.sim.player?this.id:a.uid||(a.uid=this.tag+a.id.toString(36)):0}
  by(u){if(!u)return null;if(u===this.id)return this.sim.player;for(const a of this.sim.animals)if(a.uid===u||!a.net&&this.uid(a)===u)return a;return null}
  // ---------- раз в кадр ----------
  tick(dt){const now=this.clock();
    if(this.on&&this.last&&now-this.last>2500)this.since=Date.now();this.last=now; // долго спали (свернули игру) — уступаем роль ведущего
    const seen=new Set(),out=[];for(const L of this.link.peers.values()){const d=L.d;if(!d||d.g!==PROTO||(d.r||'')!==this.room||typeof d.i!='string'||d.i.length>12||d.i===this.id)continue;let R=this.peers.get(d.i);if(!R){if(this.peers.size>=MAXP-1)continue;R={id:d.i,seq:null,n:-1,at:now};this.peers.set(d.i,R);this.onJoin&&this.onJoin(R)}
      seen.add(d.i);if(R.n!==L.n){R.n=L.n;R.at=L.at;R.d=d;R.name=String(d.n||'').slice(0,16);R.u=typeof d.u=='string'?d.u.slice(0,12):'';R.p=typeof d.p=='string'?d.p.slice(0,12):'';R.v=Array.isArray(d.v)?d.v.slice(0,6).filter(x=>typeof x=='string'):[];const k=d.k==='ibex'||d.k==='leopard'?d.k:'';if(k!=R.k&&R.a){out.push(R.a);R.a=null}if(k&&!R.k&&this.onEnter)this.onEnter(R,k);R.k=k;R.s=num(d.s)?d.s:Infinity;R.fresh=true}}
    for(const[i,R]of this.peers)if(!seen.has(i)||now-R.at>9000){if(R.a)out.push(R.a);this.peers.delete(i);this.onLeave&&this.onLeave(R)}
    if(this.on){this.role(now);out.forEach(a=>this.body(a));this.apply(now);this.holds(dt)}
    this.publish(now)}
  role(now){let h=null,s=this.since;for(const R of this.peers.values())if(R.k&&now-R.at<3500&&(R.s<s||R.s===s&&R.id<(h?h.id:this.id))){s=R.s;h=R}
    this.host=h;const S=this.sim;if(h&&!S.guest)this.demote();else if(!h&&S.guest)this.promote()}
  demote(){const S=this.sim,p=S.player;S.guest=true;this.wSeen=null;for(const a of S.animals)if(!a.net&&a!==p){a.gone=true;if(a.held)a.held.grab=null;if(a.grab)a.grab.held=null}S.animals=S.animals.filter(a=>a===p||a.net);S.herds=[];S.rocksFall=[];if(p.kind=='ibex')this.join(p,{id:-1,m:[],state:'calm',threat:null,t:0,goal:null,calmT:0,c:{x:p.pos.x,z:p.pos.z}});this.placed=!this.newcomer}
  promote(){const S=this.sim;S.guest=false;S.weatherT=120;for(const a of S.animals)if(a.net&&!a.human){delete a.net;delete a.hurt;a.goal=null;a.heldBy=0;if(!a.dead){if(a.held&&a.held.net)a.held=null;if(a.kind=='leopard'&&a.state!='rest'){a.state='patrol';a.home=a.home||{x:a.pos.x,z:a.pos.z}}if(a.kind=='ibex')a.state='graze'}a.t=0;a.home=a.home||{x:a.pos.x,z:a.pos.z};a.rest=a.rest||10}
    if(!S.herds.some(h=>h.id>=0))for(let i=0;i<3;i++){const g=S.spot((x,y,z,n)=>n>.8&&y>170&&y<520,900);S.spawnHerd(g.x,g.z,6)}
    if(!S.animals.some(a=>a.kind=='leopard'&&!a.human&&!a.dead)){const g=S.spot((x,y,z,n)=>n>.6&&y>280,900);S.spawnLeopard(g.x,g.z)}
    if(S.player.kind=='leopard'&&!S.player.dead&&!S.packOf(S.player).length)S.spawnPack(S.player);
    for(const R of this.peers.values())if(R.a&&R.k=='leopard'&&!R.a.dead&&!S.packOf(R.a).length)S.spawnPack(R.a);
    this.newcomer=false;this.placed=true}
  // ---------- приём ----------
  apply(now){const S=this.sim;for(const R of this.peers.values()){
      if(!R.fresh)continue;R.fresh=false;const d=R.d;if(!R.k)continue;
      const A=d.a;if(!Array.isArray(A)||A.length<11||!A.every(num))continue;
      if(!R.a||R.a.gone){R.a=new Animal(S,R.k,A[0],A[2],{player:true,human:true,uid:R.id});this.wire(R.a);S.animals.push(R.a);if(R.k=='leopard'&&!S.guest)S.spawnPack(R.a)}
      const a=R.a;a.name=R.name;this.put(a,A[0],A[1],A[2],A[3],A[4],A[5],A[6],A[7],R.at);a.hp=clamp(A[8],0,200);a.camYaw=A[9];a.heldBy=d.h;
      if(R.k=='ibex'){const h=S.herds.find(h=>h.id===A[10]);if(h&&a.herd!==h)this.join(a,h);else if(!a.herd)this.join(a,S.herds[0]||{id:-2,m:[],state:'calm',threat:null,t:0,goal:null,calmT:0,c:{x:A[0],z:A[2]}})}
      if(R===this.host&&d.w&&d.w.o!==this.wSeen){this.wSeen=d.w.o;this.world(d.w,now)}
      this.kill(a,A[7]&16,d.c,d.y);
      if(Array.isArray(d.e)){let m=R.seq??-1;for(const e of d.e)if(Array.isArray(e)&&num(e[0])){if(R.seq!=null&&e[0]>R.seq)this.event(e,a);m=Math.max(m,e[0])}R.seq=m}else if(R.seq==null)R.seq=0}
    for(const a of S.animals)if(a.net){const h=this.by(a.heldBy);if(h)a.held=h;else if(a.held&&!(a.held.grab===a&&!a.held.net))a.held=null}
    if(S.guest&&!this.placed&&this.wSeen!=null&&(S.herds.some(h=>h.lead)||now-this.t0>4000)){this.placed=true;this.newcomer=false;this.place()}}
  event(e,from){const S=this.sim,[,k,to,src]=e;if(k=='order'){if(!S.guest&&['follow','stay','attack'].includes(e[4]))S.command(from,e[4]);return}if(k=='whistle'){if(S.guest)S.emit('whistle',{a:from});else{from.cd=0;S.whistle(from)}return}
    const q=this.by(to),a=this.by(src);if(!q||!a||q.net||!a.net||q.dead)return;const d=D(a,q);
    if(k=='seize'&&q.kind=='ibex'&&a.kind=='leopard'&&!q.held&&d<9)S.seize(a,q);
    else if(k=='bite'&&q.held===a){q.hurt(3,'leopard');q.struggle=Math.max(0,q.struggle-.45);if(q.fg)q.fg.surge=1}
    else if(k=='hurt'&&d<9&&num(e[4]))q.hurt(clamp(e[4],0,25),'rival'),S.emit('hit',{a:q,by:a});
    else if(k=='horns'&&q.kind=='leopard'&&d<9&&num(e[4])&&num(e[5])&&num(e[6])){q.hurt(clamp(e[4],0,45),'horns');q.vel.x+=clamp(e[5],-9,9);q.vel.z+=clamp(e[6],-9,9);q.vel.y=3.2;q.ground=false;q.stun=1.6;if(q.grab){q.grab.held=null;q.grab=null}if(!q.player){q.state='flee';q.t=0;q.rest=30}S.emit('hit',{a:q,by:a})}}
  world(w,now){const S=this.sim,P=S.player,H=w.q;if(!Array.isArray(H)||!H.every(num)||!Array.isArray(w.m)||!Array.isArray(w.h))return;
    if(S.seed!==H[0])this.reseed(H[0]);if(Math.abs(S.hour-H[1])>.04)S.hour=clamp(H[1],0,23.999);if(S.day!==H[2]){if(this.placed&&H[2]>S.day)S.emit('day',{day:H[2]});S.day=H[2]}S.windA=H[3];if(!!H[4]!==!!S.stormOn){S.stormOn=!!H[4];S.emit(S.stormOn?'storm':'clear')}if(Math.abs(S.storm-H[5])>.15)S.storm=clamp(H[5]);
    for(const x of w.h.slice(0,16)){if(!Array.isArray(x)||!num(x[0]))continue;const[i,s,th]=x;let h=S.herds.find(h=>h.id===i);if(!h){h={id:i,m:[],state:'calm',threat:null,t:0,goal:null,calmT:0,c:null};S.herds.push(h)}const st=HS[s]||'calm';if(st!=h.state){const o=h.state;h.state=st;h.t=0;const a=h.m.find(a=>!a.dead&&a!==P);if(a&&this.placed)st=='flee'?S.emit('alarm',{a}):st=='alert'&&o=='calm'?S.emit('snort',{a}):st=='calm'&&h===P.herd&&S.emit('regroup')}h.threat=this.by(th)}
    for(const m of w.m.slice(0,90)){if(!Array.isArray(m)||typeof m[0]!='string'||!m.slice(1,14).every(num))continue;const[u,k,sc,x,y,z,yaw,vx,vz,fl,st,hi,aw,hp,who,q]=m;let a=S.animals.find(a=>a.uid===u);if(a&&!a.net)continue;
      if(!a){if(S.animals.length>110)break;a=new Animal(S,k?'leopard':'ibex',x,z,{uid:u,scale:clamp(sc,.4,1.2),yaw});a.maleish=a.scale>.9;this.wire(a);a.dead=!!(fl&16);if(a.dead)a.state='dead';S.animals.push(a)}
      a.seen=now;this.put(a,x,y,z,yaw,vx,0,vz,fl,now);a.hp=hp;const h=S.herds.find(h=>h.id===hi);if(h&&a.herd!==h)this.join(a,h);
      if(fl&16)this.kill(a,1,who,'leopard');else{if(k)a.pack=fl&128?this.by(who):null;else a.heldBy=who;const s=ST[st]||'rest',Q=this.by(q);if(s!=a.state){const o=a.state;a.state=s;a.t=0;if(Q===P&&this.placed&&!P.dead){if(s=='charge')S.emit('charge',{a,q:P});else if(s=='stalk')S.emit('stalk',{a,q:P});else if(o=='charge'&&s=='rest'&&!P.held){S.emit('giveup',{a,q:P});S.stats.escapes++}}else if(s=='rival'&&D(a,P)<40)S.emit('growl',{a})}a.quarry=Q;
        if(!k&&P.kind=='leopard')a.aware.set(P.id,this.closest(a)===P?aw/9*1.3:0)}}
    for(const a of S.animals)if(a.net&&!a.human&&now-a.seen>4500)this.drop(a);
    for(const h of S.herds){h.m=h.m.filter(a=>!a.gone&&S.animals.includes(a));const L=h.m.filter(a=>!a.dead);if(L.length){h.c={x:0,z:0};for(const a of L){h.c.x+=a.pos.x/L.length;h.c.z+=a.pos.z/L.length}}h.lead=L.find(a=>a!==P)}}
  reseed(seed){const S=this.sim;S.seed=seed;S.r=rng(seed*31+7);S.r();S.r();S.placeFood();this.onSeed&&this.onSeed()}
  place(){ // новичок появляется рядом с друзьями
    const S=this.sim,P=S.player,ok=(x,y,z,n)=>n>.78,H=S.animals.filter(a=>a.human&&!a.dead),f=H.find(a=>a.kind==P.kind);let c,r=13,min=3;
    if(f)c=f.pos;else if(P.kind=='ibex'){const h=S.herds.filter(h=>h.lead&&h.id>=0).sort((a,b)=>(a.state=='flee')-(b.state=='flee'))[0];c=h&&h.c}else{c=(H[0]||S.animals.find(a=>a.kind=='ibex'&&!a.dead)||P).pos;r=230;min=150}
    if(c){const g=S.spot((x,y,z,n)=>ok(x,y,z,n)&&Math.hypot(x-c.x,z-c.z)>min,900,c.x,c.z,r);P.pos.x=g.x;P.pos.z=g.z;P.pos.y=S.hf.height(g.x,g.z);P.vel.x=P.vel.y=P.vel.z=0;P.ground=true}
    if(P.kind=='ibex'){let b=1e9,h=f&&f.herd&&f.herd.id>=0?f.herd:null;if(!h)for(const q of S.herds)if(q.id>=0&&q.c){const d=Math.hypot(q.c.x-P.pos.x,q.c.z-P.pos.z);if(d<b){b=d;h=q}}if(h)this.join(P,h)}
    this.onPlace&&this.onPlace()}
  // ---------- чужие звери ----------
  wire(a){a.net={x:a.pos.x,y:a.pos.y,z:a.pos.z,yaw:a.yaw,vx:0,vy:0,vz:0,fl:1,at:this.clock()};a.seen=this.clock();a.hurt=(d,why)=>{if(why=='rival'&&d>1)this.send('hurt',a,this.sim.player,[r1(d)])}}
  put(a,x,y,z,yaw,vx,vy,vz,fl,at){const b=this.sim.hf.half,N=a.net;N.x=clamp(x,-b,b);N.y=clamp(y,-200,3000);N.z=clamp(z,-b,b);N.yaw=yaw;N.vx=clamp(vx,-30,30);N.vy=clamp(vy,-40,40);N.vz=clamp(vz,-30,30);if(fl&32&&!(N.fl&32))a.attack=1;if(fl&64)a.roar=.3;N.fl=fl;N.at=at}
  puppet(a,dt){const N=a.net,S=this.sim,hf=S.hf,p=a.pos,t=clamp((this.clock()-N.at)/1000,0,.4),G=!!(N.fl&1);
    const x=N.x+N.vx*t,z=N.z+N.vz*t,far=Math.hypot(x-p.x,z-p.z)>9;if(far){p.x=x;p.z=z}else{p.x=damp(p.x,x,13,dt);p.z=damp(p.z,z,13,dt)}
    const h=hf.height(p.x,p.z);if(G){p.y=h;if(!a.ground){a.land=.5;a.events.push({t:'land',v:6})}}else{const y=Math.max(h,N.y+N.vy*t);p.y=a.ground||far?Math.max(h,y):damp(p.y,y,16,dt);if(a.ground&&!a.dead)a.events.push({t:'jump'})}
    a.ground=G;a.vel.x=damp(a.vel.x,N.vx,12,dt);a.vel.z=damp(a.vel.z,N.vz,12,dt);a.vel.y=G?0:N.vy;a.speed=Math.hypot(a.vel.x,a.vel.z);
    const y0=a.yaw;a.yaw=wrapA(dampA(a.yaw,N.yaw,12,dt));a.turn=damp(a.turn,wrapA(a.yaw-y0)/Math.max(dt,.001),6,dt);a.lean=damp(a.lean,clamp(-a.turn*a.speed*.007,-.28,.28),6,dt);a.land=Math.max(0,a.land-dt*3.2);
    hf.normal(p.x,p.z,.45,a.n);if((a.surfT-=dt)<=0){a.surf=hf.surface(p.x,p.z);a.surfT=.15}
    a.crouch=!!(N.fl&2);a.eat=!!(N.fl&4);a.lie=!!(N.fl&8);a.sky=!!(N.fl&256);if(!a.sky)a.fly=null;else if(!a.fly)a.fly={flap:.9,soar:false}; /* небесный барс другого игрока: крылья видны и у него */a.noise=a.dead?0:a.speed/a.s.sprint*(a.crouch?.35:.9);a.shake=a.held?1:a.shake;
    if(a.human){a.look=a.dead?null:{yaw:a.camYaw||a.yaw,pitch:0};const P=S.player;if(a.kind=='leopard'&&P.kind=='ibex'&&!a.dead&&!a.grab){ // живой игрок-барс: чутьё предупреждает, но не выдаёт точное место
      const d=D(a,P),s=P.dead?'patrol':d<48&&a.speed>11?'charge':d<95&&(a.crouch||a.speed>.6)?'stalk':d<95&&a.state=='stalk'?'stalk':'patrol';a.quarry=s=='patrol'?null:P;if(s!=a.state){a.state=s;if(s=='charge'&&!(a.chT>S.time)){a.chT=S.time+12;S.emit('charge',{a,q:P})}}}}
    else a.look=a.alarm||a.herd&&a.herd.state=='alert'&&a.herd.threat?(a.lookAt(a.herd.threat),a.look):null;
    if(a.kind=='ibex')a.alarm=a.herd&&a.herd.state=='alert'?1:0}
  kill(a,dead,who,why){if(!dead||a.dead)return;const S=this.sim,k=this.by(who);a.dead=true;a.hp=0;a.state='dead';a.eat=a.lie=false;a.deadT=0;S.fall(a,why);if(a.held){a.held.grab=null;a.held=null}a.heldBy=0;S.emit('dead',{a,killer:k,why:typeof why=='string'?why.slice(0,12):''})}
  // друг ушёл или начал заново: погибший козёл остаётся в горах добычей, живой зверь исчезает
  body(a){if(this.on&&!this.sim.guest&&a.dead&&a.kind=='ibex'){a.player=a.human=false;a.name='';delete a.net;delete a.hurt;a.uid=this.tag+a.id.toString(36)}else this.drop(a)}
  drop(a){const S=this.sim;if(!S)return;a.gone=true;for(const b of S.animals)if(b.pack===a){b.pack=null;if(b.hired&&!S.guest)b.gone=true}S.animals=S.animals.filter(b=>!b.gone||b===a);if(a.held){a.held.grab=null;a.held=null}if(a.grab){a.grab.held=null;a.grab=null}if(a.herd)a.herd.m=a.herd.m.filter(b=>b!==a);S.animals=S.animals.filter(b=>b!==a)}
  join(a,h){if(a.herd)a.herd.m=a.herd.m.filter(b=>b!==a);a.herd=h;if(!h.m.includes(a))h.m.push(a)}
  closest(a){const S=this.sim;let b=1e9,r=null;for(const L of S.animals)if(L.kind=='leopard'&&(L.human||L===S.player)&&!L.dead){const d=D(a,L);if(d<b){b=d;r=L}}return r}
  // наш зверь держит чужую жертву: ждём подтверждения от её хозяина
  grab(a,q){if(a.grab||q.held||q.dead)return false;a.grab=q;q.held=a;a.gT=a.gw=0;a.gok=false;this.send('seize',q,a);this.sim.emit('grab',{a,q});return true}
  holds(dt){const S=this.sim;for(const a of S.animals){const q=a.grab;if(!q||a.net||!q.net||q.dead)continue;a.gw+=dt;if(q.heldBy&&q.heldBy===this.uid(a))a.gok=true;else if(a.gok||a.gw>1.6){const ok=a.gok;a.grab=null;a.gok=false;if(q.held===a)q.held=null;if(ok){S.fling(a,q);S.emit('free',{a:q,by:a})}if(!a.player){a.state='rest';a.t=0;a.rest=ok?45:6}}}}
  send(k,to,src,x=[]){this.ring.push([this.clock(),[++this.seq,k,this.uid(to),this.uid(src),...x]]);this.tS=0}
  // ---------- отправка ----------
  publish(now){if(now<this.tS)return;const R=this.link.rate||90;this.tS=now+(this.on?(this.peers.size?R:600):1500); /* в горах один — шлём редко: только чтобы нас видели в сети */const o={g:PROTO,i:this.id,n:this.name,r:this.room,k:'',w:null,e:[]};if(this.extra)Object.assign(o,this.extra); /* extra — что добавляет экран «В сети»: постоянный номер игрока u, группа p, приглашения v */
    if(this.on){const p=this.sim.player;this.ring=this.ring.filter(([t])=>now-t<2600).slice(-8);o.k=p.kind;o.s=this.since;o.a=[r2(p.pos.x),r2(p.pos.y),r2(p.pos.z),r2(p.yaw),r1(p.vel.x),r1(p.ground?0:p.vel.y),r1(p.vel.z),this.flags(p),Math.round(p.hp),r2(p.look?p.look.yaw:p.yaw),p.herd?p.herd.id:-1];o.h=p.held?this.uid(p.held):0;o.c=p.dead&&p.killer?this.uid(p.killer):0;if(p.dead)o.y=p.why;o.e=this.ring.map(r=>r[1]);
      if(this.sim.guest)o.w=null;else if(this.peers.size&&now>=this.tW){this.tW=now+Math.max(200,R*2);o.w=this.pack()}else delete o.w}
    this.link.send(o)}
  flags(a){return(a.ground?1:0)|(a.crouch?2:0)|(a.eat?4:0)|(a.lie?8:0)|(a.dead?16:0)|(a.attack>.3?32:0)|(a.roar>0?64:0)|(a.pack&&!a.dead?128:0)|(a.sky?256:0)}
  // снимок мира порциями: одно сообщение не больше 4 КБ, ближние к игрокам звери — в каждом, дальние — по очереди
  pack(){const S=this.sim,H=[S.player,...S.animals.filter(a=>a.human)],near=[],far=[];for(const a of S.animals){if(a===S.player||a.human||a.net)continue;(H.some(h=>D(h,a)<260)?near:far).push(a)}
    const m=[];let size=0;const row=a=>{const c=a.kind=='ibex'&&!a.dead?this.closest(a):null;return[this.uid(a),a.kind=='leopard'?1:0,r2(a.scale),r1(a.pos.x),r1(a.pos.y),r1(a.pos.z),r2(a.yaw),r1(a.vel.x),r1(a.vel.z),this.flags(a),Math.max(0,ST.indexOf(a.state)),a.herd?a.herd.id:-1,c?Math.round(clamp((a.aware.get(c.id)||0)/1.3)*9):0,Math.round(a.hp),a.dead?this.uid(a.killer):a.pack?this.uid(a.pack):a.held?this.uid(a.held):0,a.quarry&&!a.quarry.gone?this.uid(a.quarry):0]};
    const add=a=>{const r=row(a),n=JSON.stringify(r).length+1;if(size+n>2300)return false;size+=n;m.push(r);return true};
    this.nq=this.nq||0;this.fq=this.fq||0;for(let i=0;i<near.length;i++)if(!add(near[(this.nq+i)%near.length])){this.nq=(this.nq+i)%near.length;break}
    for(let i=0,n=Math.min(8,far.length);i<n;i++)if(!add(far[this.fq%far.length]))break;else this.fq++;
    return{o:this.tag+(++this.wn),q:[S.seed,r2(S.hour),S.day,r2(S.windA),S.stormOn?1:0,r2(S.storm)],h:S.herds.slice(0,12).map(h=>[h.id,Math.max(0,HS.indexOf(h.state)),this.uid(h.threat)]),m}}
}
