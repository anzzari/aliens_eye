// Физика зверя на рельефе: бег, лазание, скольжение, прыжок, приземление. Без графики — тестируется в node.
import {SPECIES,WORLD} from '../config.js';
import {clamp,lerp,damp,wrapA,DEG} from '../util.js';
export class Body{
  constructor(kind,hf,x,z,yaw=0){
    this.kind=kind;this.s=SPECIES[kind];this.hf=hf;this.pos={x,y:hf.height(x,z),z};this.vel={x:0,y:0,z:0};this.yaw=yaw;this.turn=0;
    this.ground=true;this.n={x:0,y:1,z:0};this.speed=0;this.hp=this.s.maxHp;this.energy=this.s.maxEnergy;this.food=80;this.dead=false;
    this.want={x:0,z:0,speed:0};this.crouch=false;this.jumpBuf=0;this.coyote=0;this.slide=0;this.land=0;this.surf={kind:'rock',snow:0,ny:1};this.surfT=0;this.events=[];this.lean=0;this.airT=0;this.boost=1;this.noise=0;this.exhaust=false;
  }
  get slope(){return Math.acos(clamp(this.n.y,-1,1))/DEG}
  hold(){return this.s.hold+(this.surf.snow>.5?this.s.snowGrip:0)-(this.wet||0)*5+(this.claw?this.s.claw:0)}
  jump(){this.jumpBuf=.18}
  hurt(d,why){if(this.dead)return;this.hp-=d;this.events.push({t:'hurt',d,why});if(this.hp<=0){this.hp=0;this.dead=true;this.why=why;this.events.push({t:'die',why})}}
  step(dt){
    const S=this.s,hf=this.hf,p=this.pos,v=this.vel,g=WORLD.gravity;
    if((this.surfT-=dt)<=0){this.surf=hf.surface(p.x,p.z);this.surfT=.12}
    this.jumpBuf-=dt;this.land=Math.max(0,this.land-dt*3.2);const e=.45;hf.normal(p.x,p.z,e,this.n);
    let W=this.dead?0:this.want.speed;let wx=this.want.x,wz=this.want.z;const wl=Math.hypot(wx,wz);if(wl>1e-4){wx/=wl;wz/=wl}else W=0;
    this.claw=!!this.s.claw&&W>this.s.walk&&this.energy>6&&!this.exhaust&&this.slope>this.s.hold-8;const n=this.n,sl=this.slope,hold=this.hold();
    if(this.ground){
      this.coyote=.12;this.airT=0;
      // уклон по ходу: в гору тяжелее, вниз легче
      const grade=-(n.x*wx+n.z*wz)/Math.max(n.y,.05);                          // tan угла вдоль движения
      const up=clamp(grade,0,3),dn=clamp(-grade,0,1.5);
      let k=1/(1+up*S.climb*.95)*(1+Math.min(dn,.6)*.12);if(this.surf.snow>.5)k*=this.kind=='ibex'?.88:.95;
      let tgt=W*k*this.boost;
      const steep=clamp((sl-hold)/9);
      this.slide=damp(this.slide,steep,steep>this.slide?5:9,dt);
      // отвесную стену в лоб не взять — вектор уходит вдоль неё
      if(sl>hold-6&&up>0){const ux=-n.x,uz=-n.z,ul=Math.hypot(ux,uz)||1,d=Math.max(0,(wx*ux+wz*uz)/ul),c=d*clamp((sl-hold+6)/8);wx-=ux/ul*c;wz-=uz/ul*c}
      const ac=S.accel*(this.limp||1)*(1-this.slide*(W>0?.8:1))*(this.surf.snow>.5?.72:1);
      const tx=wx*tgt,tz=wz*tgt,dx=tx-v.x,dz=tz-v.z,dl=Math.hypot(dx,dz),m=Math.min(dl,ac*dt*(W>0?1:1.25));if(dl>1e-5){v.x+=dx/dl*m;v.z+=dz/dl*m}
      if(this.slide>.02){const a=g*n.y*.95*this.slide;v.x+=n.x*a*dt;v.z+=n.z*a*dt;const f=Math.exp(-.55*dt);v.x*=f;v.z*=f}
      const ox=p.x,oy=p.y,oz=p.z;p.x+=v.x*dt;p.z+=v.z*dt;this.bound();
      let h=hf.height(p.x,p.z);
      // стена прямо по курсу: слишком резкий подъём за кадр
      const rise=h-oy,run=Math.hypot(p.x-ox,p.z-oz);
      if(run>1e-4&&rise>.05&&rise/run>Math.tan(Math.min(80,hold+13)*DEG)){p.x=lerp(ox,p.x,.12);p.z=lerp(oz,p.z,.12);v.x*=.7;v.z*=.7;h=hf.height(p.x,p.z)}
      const vy=(h-oy)/dt;
      // край обрыва: земля уходит из-под ног быстрее падения
      const bal=oy+this.vyS*dt-.5*g*dt*dt;
      if(h<oy-.02&&bal-h>.10+.0*run&&-vy>Math.max(3.2,Math.hypot(v.x,v.z)*1.15+1.5)&&this.slide<.3){this.ground=false;v.y=clamp(this.vyS,-3,4);p.y=Math.max(bal,h)}
      else{p.y=h;this.vyS=damp(this.vyS,clamp(vy,-14,9),16,dt)}
      if(this.jumpBuf>0&&!this.dead)this.leap(wx,wz,W);
    }else{
      this.airT+=dt;this.coyote-=dt;v.y-=g*dt;const ac=4.2;
      if(W>0){const f=v.x*wx+v.z*wz;if(f<Math.max(5,W*.8)){v.x+=wx*ac*dt;v.z+=wz*ac*dt}}
      if(this.jumpBuf>0&&this.coyote>0&&!this.dead)this.leap(wx,wz,W);
      p.x+=v.x*dt;p.z+=v.z*dt;p.y+=v.y*dt;this.bound();
      const h=hf.height(p.x,p.z);
      if(p.y<=h){
        hf.normal(p.x,p.z,e,n);const vn=-(v.x*n.x+v.y*n.y+v.z*n.z);p.y=h;
        // касательная скорость сохраняется — приземление на склон гасит удар
        v.x+=n.x*vn;v.z+=n.z*vn;v.y=0;const hs=Math.hypot(v.x,v.z),mx=S.sprint*1.35;if(hs>mx){v.x*=mx/hs;v.z*=mx/hs}
        this.ground=true;this.vyS=-(n.x*v.x+n.z*v.z)/Math.max(n.y,.2);this.land=clamp(vn/14);this.surf=hf.surface(p.x,p.z);
        this.events.push({t:'land',v:vn});
        if(vn>S.safeLand*(this.surf.snow>.5?1.18:1))this.hurt(clamp((vn-S.safeLand)/(S.lethalLand-S.safeLand))*105,'fall');
      }
    }
    // курс
    const hs=Math.hypot(v.x,v.z);this.speed=this.ground?hs:hs;
    let yaw=this.yaw;if(!this.dead){if(W>0&&!this.strafe)yaw=Math.atan2(wx,wz);else if(this.face!=null)yaw=this.face}
    const d=wrapA(yaw-this.yaw),mr=S.turn*(this.ground?1:.45)*(hs>S.run?.72:1)*dt,t=clamp(d*(1-Math.exp(-9*dt)),-mr,mr);
    this.yaw=wrapA(this.yaw+t);this.turn=damp(this.turn,t/dt,8,dt);this.lean=damp(this.lean,clamp(-this.turn*hs*.007,-.28,.28),6,dt);
    // силы
    const sprint=hs>S.run*1.04&&this.ground,climb=this.ground&&sl>38&&hs>.6;
    if(!this.dead){
      let e_=0;if(sprint)e_-=S.sprintCost;else if(hs>S.trot*1.3)e_-=1.1;else e_+=S.regen*(this.food>5?1:.35)*(hs<.3?1.35:.8);if(climb)e_-=S.climbCost;if(this.claw&&climb)e_-=S.clawCost;
      this.energy=clamp(this.energy+e_*dt,0,S.maxEnergy);if(this.energy<=.5)this.exhaust=true;if(this.energy>22)this.exhaust=false;
      const k=(sprint?2.4:hs>S.trot?1.5:.8);this.food=clamp(this.food-S.hungerPerMin/60*k*dt,0,100);
      if(this.food<=0){this.hungerT=(this.hungerT||0)+dt;if(this.hungerT>4){this.hungerT=0;this.hurt(2,'hunger')}}
      else if(this.food>45&&this.hp<S.maxHp&&hs<S.trot)this.hp=Math.min(S.maxHp,this.hp+.55*dt);
    }
    this.noise=this.dead?0:(hs/S.sprint)*(this.surf.kind=='scree'?1.25:this.surf.kind=='snow'?.55:.9)*(this.crouch?.35:1)+(this.land>.3?.5:0);
  }
  leap(wx,wz,W){
    const S=this.s,v=this.vel,n=this.n;this.jumpBuf=0;this.coyote=0;
    const c=S.jumpCost;const tired=this.energy<c?.62:1;this.energy=Math.max(0,this.energy-c);
    const hs=Math.hypot(v.x,v.z),st=clamp((this.slope-35)/35);
    if(W>0){const t=Math.max(hs,S.jumpFwd*(.55+.45*clamp(W/S.run)))*1.04;v.x=lerp(v.x,wx*t,.8);v.z=lerp(v.z,wz*t,.8)}
    // с крутой стены отталкивается от неё
    v.x+=n.x*st*2.2;v.z+=n.z*st*2.2;v.y=(S.jumpUp+clamp(this.vyS,-1,4)*.45)*tired;
    this.ground=false;this.airT=0;this.pos.y+=.04;this.slide=0;this.events.push({t:'jump'});
  }
  bound(){const b=this.hf.half-WORLD.border*.35,p=this.pos,v=this.vel;for(const k of['x','z'])if(Math.abs(p[k])>b){p[k]=Math.sign(p[k])*b;v[k]=0}
    const T=this.hf.treeAt&&this.hf.treeAt(p.x,p.z);if(T&&p.y<T.y+3){const dx=p.x-T.x,dz=p.z-T.z,d=Math.hypot(dx,dz)||1,m=T.r+.3;if(d<m){p.x=T.x+dx/d*m;p.z=T.z+dz/d*m}}}
}
Body.prototype.vyS=0;
