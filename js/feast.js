// Добыча: предсмертные минуты, делёж туши, кровь, захват лапами. Подмешивается к миру так же, как стая и схватка.
import {FEAST,big} from './config.js';
const D=(a,b)=>Math.hypot(a.pos.x-b.pos.x,a.pos.z-b.pos.z),TAU=Math.PI*2;
export const feastMethods={
  // убитый барсом козерог ещё полминуты-минуту бьётся и затихает
  fall(a,why){if(a.kind!='ibex'||why!='leopard')return;a.agony0=a.agonyT=FEAST.agony[0]+a.r()*(FEAST.agony[1]-FEAST.agony[0]);a.agony=1;a.cryT=.5;a.bleedT=.2},
  feastTick(dt){
    for(const a of this.animals){
      if(a.kind=='leopard'){a.pawCd=(a.pawCd||0)-dt;if(a.reach>0)a.reach-=dt;
        if(a.dead)continue;const meal=a.eat&&(a.player?a.meal:a.state=='eat'&&a.carc);
        if(meal&&!meal.gone&&meal.meat>0){a.gore=Math.min(1,(a.gore||0)+dt*.16);meal.eaters=(meal.eaters||0)+1}else if(a.gore>0)a.gore=Math.max(0,a.gore-dt/150); // кровь на морде сходит не сразу
        if(!a.eat)a.meal=null;continue}
      if(!a.dead)continue;
      if(a.agonyT>0){a.agonyT-=dt;const k=a.agony=Math.max(0,a.agonyT/a.agony0);
        if((a.cryT-=dt)<0&&k>0){a.cryT=1.8+a.r()*2.6+(1-k)*4.5;this.emit('agony',{a,k})}
        if(a.agonyT<=0){a.agony=0;this.emit('still',{a})}}
      const n=a.eatersNow=a.eaters||0;a.eaters=0;
      if(n){a.gore=Math.min(1,(a.gore||0)+dt*.07*n)}
      if((n||a.agony>0)&&(a.bleedT-=dt*(n||.35))<0){a.bleedT=.9+a.r()*.9;this.emit('blood',{a,n,k:a.agony||0})}
    }
  },
  // место у туши: едоки садятся кругом, не друг на друге
  seat(a,c){const A=a.seatA??Math.atan2(a.pos.x-c.pos.x,a.pos.z-c.pos.z),R=.95*big(c)+.30*big(a);return{x:c.pos.x+Math.sin(A)*R,z:c.pos.z+Math.cos(A)*R}},
  // игрок начал есть: стая подходит и ест рядом, голодные чужаки тоже садятся к туше и не дерутся
  share(a,c){if(this.guest||(c.shareT||0)>this.time)return;c.shareT=this.time+2.5;const base=Math.atan2(a.pos.x-c.pos.x,a.pos.z-c.pos.z),L=[];
    for(const q of this.animals){if(q===a||q.kind!='leopard'||q.dead||q.player||q.net||q.grab||q.spin||q.stun>0)continue;const mate=q.pack===a||a.pack&&(q.pack===a.pack||q===a.pack),d=D(q,a);
      if(mate?d<FEAST.callPack&&q.scale>.5:d<FEAST.callStranger&&q.food<FEAST.guestHunger&&q.state!='charge'&&q.state!='stalk')L.push([d,q,mate])}
    L.sort((x,y)=>x[0]-y[0]);L.length=Math.min(L.length,FEAST.seats);
    L.forEach(([d,q,mate],i)=>{q.seatA=base+(i+1)*TAU/(L.length+1);q.feastT=this.time+FEAST.linger;if(!mate)q.truce=this.time+FEAST.truce;
      if(q.carc!==c||q.state!='eat'&&q.state!='toeat'){q.carc=c;q.state='toeat';q.t=0;q.lie=q.eat=q.crouch=false;q.look=null;q.quarry=null;if(!q.called){q.called=1;this.emit('feast',{a:q,c,mate})}}})},
  // ---------- захват лапами: в прыжке барс выбрасывает передние лапы и цепляет добычу издали ----------
  paw(a){if(a.kind!='leopard'||a.dead||a.grab||a.held||a.pawCd>0||a.stun>0||a.fg)return false;
    a.pawCd=FEAST.pawCd;a.reach=FEAST.pawTime;a.energy=Math.max(0,a.energy-FEAST.pawCost);a.eat=false;
    if(a.ground&&!a.sky){const s=Math.sin(a.yaw),c=Math.cos(a.yaw),v=Math.max(a.speed*1.05,FEAST.pawLunge);a.vel.x=s*v;a.vel.z=c*v;a.vel.y=3.3;a.ground=false;a.pos.y+=.04;a.airT=0;a.coyote=0;a.events.push({t:'jump'})}
    this.emit('paw',{a});return true},
  pawHit(a){if(!(a.reach>0)||a.grab||a.dead)return false;const R=FEAST.pawReach*(a.sky?1.25:1),s=Math.sin(a.yaw),c=Math.cos(a.yaw);let b=1e9,t=null;
    for(const q of this.near(a,R)){if(q.kind!='ibex'||q.dead||q.held)continue;const dx=q.pos.x-a.pos.x,dz=q.pos.z-a.pos.z,d=Math.hypot(dx,dz);if(d>1.1&&(dx*s+dz*c)/d<.15)continue;if(Math.abs(q.pos.y+.4-a.pos.y)>(a.sky?3:2.2))continue;if(d<b){b=d;t=q}}
    if(!t)return false;a.reach=0;return this.seize(a,t,true)},
};
