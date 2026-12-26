// Небесный барс: полёт игрока-барса. Подмешивается к миру; на земле зверь живёт по обычной физике (js/animals/body.js).
import {SKY,WORLD} from './config.js';import {clamp,damp,wrapA} from './util.js';
export const skyMethods={
  canFly(a){return a.kind=='leopard'&&a.player&&!a.dead&&!a.grab&&!a.held&&!a.fg&&!a.spin&&!(a.stun>0)},
  // взлёт: крылья раскрываются, зверь отрывается от земли
  takeoff(a){if(a.sky||!this.canFly(a))return false;if(a.energy<SKY.minEnergy){this.emit('nowings',{a});return false}
    a.sky=true;a.fly={up:0,mag:0,yaw:a.yaw,pitch:0,soar:false,dashT:0,dive:null,land:false,t:0,flap:0};a.eat=a.crouch=a.lie=false;a.ground=false;a.vel.y=Math.max(a.vel.y,5.5);a.pos.y+=.25;a.airT=0;a.n.x=a.n.z=0;a.n.y=1;a.slide=0;
    this.emit('wings',{a,on:true});return true},
  // крылья сложены: дальше обычная физика (с высоты — падение)
  fold(a){if(!a.sky)return;a.sky=false;a.fly=null;a.lean=0;this.emit('wings',{a,on:false})},
  settle(a){if(a.sky&&a.fly){a.fly.land=true;a.fly.soar=false;a.fly.dive=null}},
  dash(a){const F=a.fly;if(!a.sky||!F||F.dashT>0||a.energy<SKY.dashCost)return false;F.dashT=.7;F.soar=false;a.energy-=SKY.dashCost;this.emit('dash',{a});return true},
  soar(a){const F=a.fly;if(!a.sky||!F)return false;F.soar=!F.soar;F.land=false;return F.soar},
  // пике: падает на ближайшего козерога перед собой и хватает лапами; без цели — просто вниз по взгляду
  dive(a){const F=a.fly;if(!a.sky||!F||F.dive)return false;let b=1e9,t=null;const s=Math.sin(F.yaw),c=Math.cos(F.yaw);
    for(const q of this.animals){if(q.kind!='ibex'||q.dead||q.held)continue;const dx=q.pos.x-a.pos.x,dz=q.pos.z-a.pos.z,d=Math.hypot(dx,dz),dy=a.pos.y-q.pos.y;if(d>SKY.diveRange||dy<-2||(dx*s+dz*c)/(d||1)<.35&&d>6)continue;const v=d+dy*.4;if(v<b){b=v;t=q}}
    F.dive={q:t,t:0};F.soar=false;F.land=false;a.reach=3;this.emit('dive',{a,q:t});return true},
  flyStep(a,dt){
    const F=a.fly,p=a.pos,v=a.vel,hf=a.hf,S=a.s;F.t+=dt;a.jumpBuf=0;a.land=Math.max(0,a.land-dt*3.2);
    if((a.surfT-=dt)<=0){a.surf=hf.surface(p.x,p.z);a.surfT=.2}
    const h=hf.height(p.x,p.z),alt=p.y-h,tired=a.energy<=.5;if(tired)F.land=true;
    // куда лететь: вперёд — по взгляду (вместе с наклоном камеры), вбок — по горизонту, кнопки «выше» и «ниже» добавляют высоту
    const cy=Math.cos(F.pitch),sy=Math.sin(F.pitch);let tx=0,ty=0,tz=0,sp=SKY.fly*(F.soar?.8:1);
    if(F.mag>0){tx=a.want.x*sp*F.mag;tz=a.want.z*sp*F.mag;const f=Math.max(0,a.want.x*Math.sin(F.yaw)+a.want.z*Math.cos(F.yaw));tx*=1-f*(1-cy);tz*=1-f*(1-cy);ty=sy*sp*F.mag*f}
    ty+=F.up*SKY.climb;
    if(F.soar){ty=Math.max(ty,-SKY.sink)+0;if(!F.up)ty=-SKY.sink+this.lift(a)} // парение: медленно снижается, на наветренном склоне ветер поднимает
    if(F.dashT>0){F.dashT-=dt;const d=SKY.dash;tx=Math.sin(F.yaw)*cy*d;tz=Math.cos(F.yaw)*cy*d;ty=sy*d+F.up*SKY.climb}
    if(F.dive){const D=F.dive,q=D.q;D.t+=dt;a.reach=Math.max(a.reach||0,.3);
      if(q&&!q.dead&&!q.held){const dx=q.pos.x+q.vel.x*.25-p.x,dy=q.pos.y+.5-p.y,dz=q.pos.z+q.vel.z*.25-p.z,d=Math.hypot(dx,dy,dz)||1,s=SKY.dash*1.15;tx=dx/d*s;ty=dy/d*s;tz=dz/d*s;if(this.pawHit(a))return}
      else{const s=SKY.dash;tx=Math.sin(F.yaw)*cy*s;tz=Math.cos(F.yaw)*cy*s;ty=Math.min(sy*s,-s*.55)}
      if(D.t>(q?4.5:1.1)||alt<1.2&&!q){F.dive=null;a.reach=0}}
    if(F.land){const k=clamp(alt/6,.25,1);tx*=.45;tz*=.45;ty=-SKY.climb*1.1*k}
    else if(!F.dive&&alt<2.4)ty+=(2.4-alt)*2.2; /* над самой землёй держит зазор, чтобы крылья не цепляли склон */
    if(alt>SKY.ceiling)ty=Math.min(ty,-2);
    const ah=F.dive||F.dashT>0?4.5:2.6,av=F.dive?5:3.2;v.x=damp(v.x,tx,ah,dt);v.z=damp(v.z,tz,ah,dt);v.y=damp(v.y,ty,av,dt);
    p.x+=v.x*dt;p.y+=v.y*dt;p.z+=v.z*dt;a.bound();
    const h2=hf.height(p.x,p.z);
    if(p.y<=h2+.12){ // земля: садится, если шёл на посадку или пикировал; иначе скользит над склоном
      if(F.land||F.dive||v.y<-3.5&&F.up<0){p.y=h2;const vn=Math.max(0,-v.y);v.y=0;const hs=Math.hypot(v.x,v.z),mx=S.run;if(hs>mx){v.x*=mx/hs;v.z*=mx/hs}a.ground=true;a.vyS=0;a.land=clamp(vn/14);a.surf=hf.surface(p.x,p.z);hf.normal(p.x,p.z,.45,a.n);a.reach=0;this.fold(a);a.events.push({t:'land',v:Math.min(vn,6)});return}
      p.y=h2+.12;v.y=Math.max(v.y,1.5)}
    // курс и крен
    const hs=Math.hypot(v.x,v.z);a.speed=hs;a.ground=false;a.airT+=dt;const yaw=hs>1.5?Math.atan2(v.x,v.z):F.yaw,d=wrapA(yaw-a.yaw),t=clamp(d*(1-Math.exp(-6*dt)),-SKY.turn*dt,SKY.turn*dt);a.yaw=wrapA(a.yaw+t);a.turn=damp(a.turn,t/dt,6,dt);a.lean=damp(a.lean,clamp(-a.turn*.32,-.6,.6),5,dt);
    // силы: взмахи тратят, парение возвращает
    const work=F.soar?SKY.soar:SKY.cost*(.55+.45*clamp(hs/SKY.fly)+Math.max(0,v.y)/SKY.climb*.6);a.energy=clamp(a.energy-work*dt,0,S.maxEnergy);a.exhaust=a.energy<=.5;
    F.flap=F.soar?0:F.land?1.25:.75+.5*clamp(Math.max(0,v.y)/SKY.climb+(F.dashT>0?.6:0)+(hs<3?.35:0));
    a.food=clamp(a.food-S.hungerPerMin/60*1.6*dt,0,100);a.noise=.25;
  },
  // восходящий поток: ветер, набегающий на склон, несёт вверх
  lift(a){const n=this.hf.normal(a.pos.x,a.pos.z,6),w=this.wind,up=-(n.x*w.x+n.z*w.z);return clamp(up*3.2,0,2.4)*clamp(1-(a.pos.y-this.hf.height(a.pos.x,a.pos.z))/90)},
};
