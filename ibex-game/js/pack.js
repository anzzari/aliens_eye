// Вожак и его звери: стадо козерога, стая барса. Приказы: follow — за мной, stay — стойте, attack — в атаку.
// Методы добавляются к Sim (см. конец файла sim.js). Без графики, проверяется в tests/pack.test.mjs.
import {clamp,wrapA} from './util.js';import {PACK,COMBAT} from './config.js';
const D=(a,b)=>Math.hypot(a.pos.x-b.pos.x,a.pos.z-b.pos.z);
export const packMethods={
  packOf(L){return this.animals.filter(a=>a.pack===L&&!a.dead&&!a.gone)},
  // сколько зверей идёт за вожаком
  followers(L){return L.kind=='leopard'?this.packOf(L):L.herd&&L.herd.boss===L?L.herd.m.filter(a=>a!==L&&!a.dead&&!a.gone):[]},
  spawnPack(L,n=PACK.start){for(let i=0;i<n;i++){const p=this.spot((x,y,z,q)=>q>.7&&Math.hypot(x-L.pos.x,z-L.pos.z)>3,60,L.pos.x,L.pos.z,9),a=this.spawnLeopard(p.x,p.z);Object.assign(a,{pack:L,hired:true,scale:.92-i*.05,state:'patrol',food:75})}},
  // вернёт {n — сколько послушалось, joined — сколько примкнуло, foe — на кого}
  command(L,m){
    if(L.dead||L.held)return null;L.order={m,t:0};
    if(this.guest){this.net.send('order',L,L,[m]);return{n:this.followers(L).length,joined:0,foe:m!='attack'||this.target(L)}}
    let joined=0;
    if(L.kind=='ibex'){const h=L.herd;if(!h)return null;h.boss=L;h.foe=null;h.goal=null;
      if(m!='attack')for(const a of this.near(L,PACK.callRange))if(a.kind=='ibex'&&!a.player&&!a.dead&&a.herd!==h&&!(a.herd&&a.herd.boss)&&h.m.length<PACK.herdMax&&(!a.herd||a.herd.state!='flee')){if(a.herd)a.herd.m=a.herd.m.filter(b=>b!==a);a.herd=h;h.m.push(a);joined++}
      if(m=='attack'){h.foe=this.target(L);if(!h.foe){L.order.m='follow';return{n:0,joined:0,foe:null}}h.state='calm';h.t=0}
      if(joined)this.emit('join',{a:L,n:joined});return{n:this.followers(L).length,joined,foe:h.foe}}
    if(m=='follow'&&(L!==this.player||this.stats.kills>0))for(const a of this.near(L,PACK.leopardCall))if(a.kind=='leopard'&&!a.player&&!a.dead&&!a.pack&&!a.grab&&!this.animals.some(b=>b.pack===a)&&this.packOf(L).length<PACK.leopardMax){a.pack=L;a.state='patrol';a.t=0;joined++;this.emit('join',{a:L,n:1});break}
    const P=this.packOf(L);if(m=='attack'){const q=this.target(L);if(!q){L.order.m='follow';return{n:0,joined,foe:null}}this.sendPack(L,q)}else for(const a of P)if(!a.grab){a.quarry=null;if(a.state=='charge'||a.state=='flank')a.state='patrol'}
    return{n:P.length,joined,foe:L.order.foe}},
  // цель вожака: ближе к направлению взгляда — лучше
  target(L){const cat=L.kind=='leopard',r=cat?PACK.huntRange:PACK.defendRange,yaw=L===this.player&&this.camDir?Math.atan2(this.camDir.x,this.camDir.z):L.camYaw??L.yaw;let b=1e9,q=null;for(const a of this.animals){if(a.dead||a.gone||a.kind==L.kind||a.pack===L)continue;const d=D(a,L);if(d>r)continue;const s=d*(1+Math.abs(wrapA(Math.atan2(a.pos.x-L.pos.x,a.pos.z-L.pos.z)-yaw))*.35);if(s<b){b=s;q=a}}return q},
  mates(a,q){const L=a.pack||a;let n=0;for(const b of this.near(q,4.5))if(b!==a&&b.kind=='leopard'&&!b.dead&&(b.pack||b)===L&&!(b.stun>0))n++;return Math.min(n,2)},
  // каждому — своя жертва из одного стада: молодые и отставшие первыми
  sendPack(L,q){L.order={m:'attack',t:0,foe:q};const taken=new Set(L===this.player||L.player?[q]:[]),C=(q.herd?q.herd.m:[q]).filter(a=>!a.dead&&!a.gone&&!a.held&&!(a.player&&L.player));
    this.packOf(L).forEach((a,i)=>{if(a.grab)return;let b=1e9,v=null;for(const x of C){const s=D(x,a)+x.scale*30+(taken.has(x)?60:0);if(s<b){b=s;v=x}}v=v||q;taken.add(v);a.quarry=v;a.state='flank';a.t=0;a.lie=a.eat=false;a.side=i&1?-1:1;a.energy=Math.max(a.energy,85);a.exhaust=false})},
  // ---------- стадо идёт за вожаком; true — зверь занят приказом ----------
  herdOrder(a,h,dt){const L=h.boss,S=a.s;if(!L||L.dead||L.gone||L.herd!==h||!L.order){h.boss=null;h.foe=null;return false}
    if(h.foe){const F=h.foe;if(F.dead||F.gone||h.foeT>PACK.attackTime||D(F,L)>PACK.defendRange*1.6){h.foe=null;L.order={m:'follow',t:0};return false}
      if(a.scale<.7){if(D(a,F)<30){a.eat=a.lie=false;a.steer(Math.atan2(a.pos.x-F.pos.x,a.pos.z-F.pos.z),S.run);return true}return false}
      a.eat=a.lie=false;a.look=null;const d=D(a,F);a.quarry=F;
      if(d<COMBAT.headbuttRange+.35){a.stop();a.face=Math.atan2(F.pos.x-a.pos.x,F.pos.z-a.pos.z);if(a.cd<0&&Math.abs(wrapA(a.face-a.yaw))<.7){this.headbutt(a);a.cd=2.2}}
      else a.go(F.pos.x+F.vel.x*.3,F.pos.z+F.vel.z*.3,a.exhaust?S.trot:S.sprint*.92);return true}
    a.quarry=null;if(L.order.m=='stay'){if(h.state=='flee')return false;a.look=null;return this.hold(a,dt)}
    if(h.state=='flee'&&!(L.speed>3))return false;
    const i=h.m.indexOf(a),k=(i&1?1:-1)*(.35+(i%5)*.17),r=3+i*.85,an=L.yaw+Math.PI+k,x=L.pos.x+Math.sin(an)*r,z=L.pos.z+Math.cos(an)*r,d=Math.hypot(x-a.pos.x,z-a.pos.z);
    if(L.speed<1.2&&d<8+i*.5)return false; // вожак стоит — стадо пасётся рядом
    a.eat=a.lie=false;a.look=null;a.mode='follow';a.ph=1.5;if(d<1.4&&L.speed<1.2){a.stop();return true}
    a.go(x,z,d>26?(a.exhaust?S.trot*1.5:S.sprint*.9):d>7?Math.max(L.speed*1.2,S.trot):Math.max(L.speed,S.walk));if(a.ground&&a.speed>6&&a.steerC>1.7&&a.r()<dt*2)a.jump();return true},
  hold(a,dt){a.lie=false;a.stop();a.hT=(a.hT||0)-dt;if(a.hT<0){a.hT=3+a.r()*6;a.hE=a.r()<.6}a.eat=!!a.hE&&a.speed<.3;return true},
  // ---------- стая барса; true — зверь занят приказом ----------
  packOrder(a,dt){const L=a.pack,S=a.s;if(!L||L.dead||L.gone){a.pack=null;a.home={x:a.pos.x,z:a.pos.z};a.state='rest';a.rest=20;return false}
    const o=L.order||(L.order={m:'follow',t:0}),dl=D(a,L);a.face=null;
    if(a.state=='charge'){ // дальше ведёт обычный бросок; в погоне стая перехватывает того, кто ближе или кого уже держат
      a.energy=Math.min(100,a.energy+dt*4.5);const q=a.quarry;if(q&&!q.dead&&q.herd&&!((a.reT=(a.reT||0)-dt)>0)){a.reT=.5;let b=1e9,v=q;for(const x of q.herd.m){if(x.dead||x.gone)continue;const s=D(x,a)+x.scale*14-(x===q?5:0)-(x.held&&x.held!==a?14:0);if(s<b){b=s;v=x}}a.quarry=v}
      const v=a.quarry;if(v&&v.held&&v.held!==a&&D(a,v)<3.2){a.stop();a.face=Math.atan2(v.pos.x-a.pos.x,v.pos.z-a.pos.z);a.t=Math.min(a.t,6);if(a.cd<0){a.cd=.9;a.attack=1}return true}
      return false}
    if((a.state=='eat'||a.state=='toeat')&&o.m!='attack'&&dl<70)return false;
    if(a.state=='rest'){a.rest=Math.min(a.rest,7);if((a.rest-=dt)>0&&a.exhaust){a.lie=false;a.stop();return true}a.state='patrol'}
    if(a.state=='flee'){if(a.t>3.5)a.state='patrol';else return false}
    if(a.state=='flank'){const q=a.quarry;if(!q||q.dead||q.gone||D(a,q)>230||a.t>50){a.state='patrol';a.quarry=null;return true}
      // заходит с другой стороны широкой дугой и ждёт, пока вожак не бросится сам; побежавшим режет дорогу
      const c=q.herd&&q.herd.c||q.pos,cx=c.x,cz=c.z,wild=q.herd&&q.herd.state=='flee',d=D(a,q),R=Math.hypot(cx-a.pos.x,cz-a.pos.z),b=Math.atan2(a.pos.x-cx,a.pos.z-cz),off=wrapA(Math.atan2(L.pos.x-cx,L.pos.z-cz)+a.side*1.95-b),there=Math.abs(off)<.35&&R<PACK.ring+8;
      if(wild&&d>=38&&d<130&&!L.grab){a.crouch=false;a.lookAt(q);a.go(q.pos.x+q.vel.x*2.2,q.pos.z+q.vel.z*2.2,a.exhaust?S.trot:S.run*1.2);return true} // ещё далеко — бежит наперерез, бережёт рывок
      if(wild&&d<75||d<20||L.grab||D(L,q)<70&&L.speed>9||there&&o.t>PACK.patience||o.t>PACK.patience*1.8){a.state='charge';a.t=0;a.crouch=false;this.emit('charge',{a,q});return false}
      const n=b+clamp(off,-.45,.45),r=Math.abs(off)>.35?Math.max(PACK.ring,Math.min(R,PACK.ring*1.7)):PACK.ring;a.crouch=R<112&&!wild;a.lookAt(q);if(there){a.stop();a.face=a.look.yaw}else a.go(cx+Math.sin(n)*r,cz+Math.cos(n)*r,a.crouch?S.crouch*2.8:S.run*.85);return true}
    if(L.grab||L.state=='charge'&&L.quarry){const q=L.grab||L.quarry;if(dl<90&&o.m!='stay'&&!(a.after>this.time)){a.after=this.time+20;this.sendPack(L,q);return true}}
    a.quarry=null;a.look=null;a.eat=false;
    if(o.m=='stay'){a.crouch=true;a.lie=a.t>4&&!L.crouch;a.stop();return true}
    a.lie=false;const i=this.packOf(L).indexOf(a),an=L.yaw+Math.PI+(i&1?-1:1)*(.75+(i>>1)*.3),r=3.4+(i>>1)*2,x=L.pos.x+Math.sin(an)*r,z=L.pos.z+Math.cos(an)*r,d=Math.hypot(x-a.pos.x,z-a.pos.z);
    if(dl>PACK.lost){const p=this.spot((x,y,z,n)=>n>.65&&Math.hypot(x-L.pos.x,z-L.pos.z)>28&&!this.hf.visible(L.pos.x,L.pos.y+1.5,L.pos.z,x,y+1,z),80,L.pos.x,L.pos.z,55);if(Math.hypot(p.x-L.pos.x,p.z-L.pos.z)<20){const b=L.yaw+Math.PI+(i&1?-.5:.5);p.x=L.pos.x+Math.sin(b)*48;p.z=L.pos.z+Math.cos(b)*48} // на равнине спрятаться негде: заходит сзади
      a.pos.x=p.x;a.pos.z=p.z;a.pos.y=this.hf.height(p.x,p.z);a.vel.x=a.vel.y=a.vel.z=0;return true} // отстал — догоняет вне поля зрения
    a.crouch=!!L.crouch&&d<14;if(L.speed<.5&&d<5.5&&dl>1.7){a.stop();if(!a.crouch&&a.r()<dt*.15)a.look={yaw:a.yaw+(a.r()*2-1)*1.4,pitch:0};return true}
    a.go(x,z,a.crouch?S.crouch*1.7:d>22?(a.exhaust?S.trot:S.sprint*.85):d>7?Math.max(L.speed*1.2,S.trot):Math.max(L.speed,S.walk));if(a.ground&&a.speed>6&&a.steerC>1.8&&a.r()<dt*1.5)a.jump();return true},
  packTick(dt){for(const h of this.herds)if(h.foe)h.foeT=(h.foeT||0)+dt;else h.foeT=0;for(const L of this.animals)if(L.order){L.order.t+=dt;if(L.kind=='leopard'&&L.order.m=='attack'&&L.order.t>3&&!this.packOf(L).some(a=>a.state=='flank'||a.state=='charge'||a.grab))L.order={m:'follow',t:0}}}
};
