// Три камеры: сзади, глазами зверя, на загривке (как экшен-камера). Не проходят сквозь скалы.
import * as T from '../vendor/three.module.js';
import {clamp,lerp,damp,dampA,ss,wrapA} from './util.js';import {big} from './config.js';
const V=T.Vector3,a=new V,b=new V,q=new T.Quaternion,e=new T.Euler();
export class Cam{
  constructor(hf,set){this.hf=hf;this.set=set;this.c=new T.PerspectiveCamera(62,1,.06,16000);this.yaw=0;this.pitch=-.14;this.mode=0;this.d=4.6;this.foc=new V;this.pos=new V;this.sh=0;this.t=0;this.roll=0;this.fov=62;this.init=false;this.hp=new V;this.k=0;this.zoom=0;this.sway={x:0,y:0};this.bob=0} // zoom и sway — прицел лучника (js/mods/archer.js)
  look(dx,dy){this.yaw=wrapA(this.yaw-dx);this.pitch=clamp(this.pitch-dy,this.mode?-1.35:-1.2,this.mode?1.2:.85)}
  dir(o=a){return o.set(Math.sin(this.yaw)*Math.cos(this.pitch),Math.sin(this.pitch),Math.cos(this.yaw)*Math.cos(this.pitch))}
  shake(v){this.sh=Math.min(1.2,Math.max(this.sh,v*this.set.shake))}
  // p — зверь, view — его модель, idle — сколько секунд игрок не трогал камеру
  update(dt,p,view,idle){
    const F=p.fg,own=this.mode;this.fk=damp(this.fk||0,F||p.spin?1:0,F?5:2.2,dt);if(this.fk>.25)this.mode=0; // в схватке — всегда вид сбоку, низко и близко
    try{this.move(dt,p,view,idle,F)}finally{this.mode=own}}
  move(dt,p,view,idle,F){
    this.t+=dt;const c=this.c,hf=this.hf,cat=p.kind=='leopard',k=big(p),kd=p.scale*(1+(k/p.scale-1)*.3)*(1+.75*(this.sk=damp(this.sk||0,p.sky?1:0,2.5,dt))); /* камера отходит меньше, чем вырос зверь: на экране он крупнее; в полёте отходит дальше, чтобы были видны крылья */this.sh=Math.max(0,this.sh-dt*1.7);
    const sp=p.speed;const base=this.set.fov+(this.mode?10:0);this.fov=damp(this.fov,base+ss(6,16,sp)*15*(this.set.shake>.02?1:.4)+(p.ground?0:3)+(p.sky?7:0),4,dt);
    // мягко встаёт за спину, если игрок бежит и не крутит камеру; на склоне — подстраивает наклон
    if(F&&idle>.4&&this.set.follow){const w=wrapA(Math.atan2(F.kx,F.kz)-this.yaw),v=Math.abs(w)>1.571?wrapA(w+Math.PI):w;this.yaw=wrapA(this.yaw+v*(1-Math.exp(-1.6*dt)));this.pitch=damp(this.pitch,-.10,2,dt)}
    else if(idle>1.0&&sp>1.5&&this.set.follow){const w=wrapA(p.yaw-this.yaw),r=ss(1,2.4,idle)*ss(1.5,8,sp);if(Math.abs(w)<2.5)this.yaw=wrapA(this.yaw+w*(1-Math.exp(-1.7*r*dt)));const sl=clamp(Math.atan2(p.ground?(p.vyS||0):p.vel.y*.5,Math.max(sp,4)),-.6,.55);this.pitch=damp(this.pitch,-.15+sl*.55,1.3*r,dt)}
    this.mode==0?this.roll=damp(this.roll,clamp(p.turn*sp*-.0022,-.05,.05),4,dt):this.roll=damp(this.roll,clamp(p.lean*.7,-.2,.2),6,dt);
    if(this.mode==0){
      const h=(cat?.72:p.kind=='archer'?1.5+(p.up||0):1.02)*k*(p.crouch?.75:1);F?b.set(F.c.x,F.c.y+.18,F.c.z):b.set(p.pos.x,p.pos.y+h,p.pos.z);if(!this.init||this.foc.distanceTo(b)>12)this.foc.copy(b);
      this.foc.x=damp(this.foc.x,b.x,18,dt);this.foc.z=damp(this.foc.z,b.z,18,dt);this.foc.y=damp(this.foc.y,b.y,p.ground?11:15,dt);
      const want=(cat?3.1:p.kind=='archer'?3.3:3.8)*kd*(p.crouch?.85:1)*lerp(1,.86,this.fk)+ss(8,16,sp)*.9*(1-this.fk);const d=this.dir(a);const side=.42;const rx=-Math.cos(this.yaw),rz=Math.sin(this.yaw);
      let L=want;for(let i=1;i<=9;i++){const t=want*i/9,x=this.foc.x-d.x*t+rx*side*t/want,z=this.foc.z-d.z*t+rz*side*t/want,y=this.foc.y-d.y*t+.30*t/want;if(hf.height(x,z)+.28>y){L=Math.max(.9,want*(i-1)/9);break}}
      this.d=damp(this.d,L,L<this.d?16:3.2,dt);const t=this.d,m=t/want;c.position.set(this.foc.x-d.x*t+rx*side*m,this.foc.y-d.y*t+.30*m,this.foc.z-d.z*t+rz*side*m);
      const g=hf.height(c.position.x,c.position.z)+.26,li=Math.max(0,g-c.position.y);this.li=Math.max(li,damp(this.li||0,li,5,dt));c.position.y+=this.li;
      e.set(this.pitch-.03,this.yaw+Math.PI,this.roll,'YXZ');c.quaternion.setFromEuler(e);
    }else if(p.kind=='archer'){ // глаза человека: рост, шаг, приземление, падение
      const h=p.dead?.28:(p.s.eye+(p.up||0))*(p.crouch?.64:1);this.eh=!this.init?h:damp(this.eh,h,p.dead?3.2:9,dt);if(!this.init)this.ey=p.pos.y;this.ey=p.ground?damp(this.ey,p.pos.y,22,dt):p.pos.y;
      if(p.ground)this.bob+=sp*dt*(p.up?1.1:2.05);const m=clamp(sp/5)*(p.dead?0:1)*(this.set.shake>.02?1:.3),bx=Math.cos(this.bob)*.018*m,by=Math.abs(Math.sin(this.bob))*.034*m-p.land*.16;
      c.position.set(p.pos.x-Math.cos(this.yaw)*bx,this.ey+this.eh+by,p.pos.z+Math.sin(this.yaw)*bx);const g=hf.height(c.position.x,c.position.z)+.15;if(c.position.y<g)c.position.y=g;
      this.dr=damp(this.dr||0,p.dead?1:0,2.6,dt);e.set(this.pitch+this.sway.y+this.dr*.25,this.yaw+Math.PI+this.sway.x,this.roll*.5+this.dr*1.1,'YXZ');c.quaternion.setFromEuler(e);
    }else{
      const R=view&&view.rig;if(R){const B=view.model.bones;
        if(this.mode==1){R.headW&&b.copy(view.eye)}else{B.chest.getWorldPosition(b);const s=Math.sin(p.yaw),z=Math.cos(p.yaw),u=cat?.42:.60,bk=cat?.20:.12;b.x-=s*bk*k;b.z-=z*bk*k;b.y+=u*k}
        const off=a.copy(b).sub(p.pos);if(!this.init||this.lm!=this.mode)this.hp.copy(off);this.hp.lerp(off,1-Math.exp(-dt*(this.mode==1?16:22)));c.position.copy(p.pos).add(this.hp)}
      const bodyP=clamp(R?R.pitch:0,-.8,.8)*(this.mode==2?.35:.18);
      const g=hf.height(c.position.x,c.position.z)+.15;if(c.position.y<g)c.position.y=g;
      e.set(this.pitch+bodyP,this.yaw+Math.PI,this.roll,'YXZ');c.quaternion.setFromEuler(e);
    }
    this.lm=this.mode;this.init=true;
    const s=(this.sh**2*.05+ss(9,16,sp)*.0035*(p.ground?1:.2)*this.set.shake),t=this.t;if(s>1e-4){e.set((Math.sin(t*37)+Math.sin(t*23+1))*s,(Math.sin(t*31+2)+Math.sin(t*19))*s,Math.sin(t*27)*s*.7);c.quaternion.multiply(q.setFromEuler(e))}
    const fv=this.fov-this.zoom;if(Math.abs(c.fov-fv)>.02){c.fov=fv;c.updateProjectionMatrix()}c.updateMatrixWorld();
  }
}
