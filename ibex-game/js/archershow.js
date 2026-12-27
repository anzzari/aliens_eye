// ЛУЧНИЦА ВИДОМ СО СПИНЫ: соединяет правила (js/combo.js), позы (js/moves.js), кости (js/world/archerbody.js) и молнию (js/world/skyfire.js). Подключается из js/mods/archer.js, когда есть archer.glb со скелетом из tools/models/archer.mjs.
import * as T from '../vendor/three.module.js';
import {COMBO as C} from './config.js';import {Combo,sight,lead,ahead,pierce,blast,strike} from './combo.js';import {Body} from './world/archerbody.js';import {Skyfire,ICE,PALE} from './world/skyfire.js';import {BowMesh,LEN} from './world/bow.js';
import {ZERO} from './archery.js';import {MOVES,sample,gait,stride,mix,copy,POSE} from './moves.js';import {clamp,lerp,damp,dampA,ss,wrapA} from './util.js';
const V=T.Vector3,D=Math.PI/180,w180=x=>((x+180)%360+360)%360-180;
// обороты после сальто и вращения приводим к обычному виду, иначе тело раскручивалось бы назад
const tidy=p=>{p=copy(p);p.flip=w180(p.flip);p.spin=w180(p.spin);p.bow=p.bow.map(w180);return p};
export class Show{
  // M — модель (js/models.js), arrow — детали стрелы, o: sound(имя, место, громкость, высота), fly — стрелы
  constructor(g,M,parts,o){this.g=g;this.M=M;this.o=o;this.c=new Combo;this.root=M.root;const S=M.scene,k=S.scale.x;this.k=k;S.scale.setScalar(1);S.position.set(0,0,0);this.y0=S.position.y;this.tum=new T.Group;this.tum.scale.setScalar(k);this.root.add(this.tum);this.tum.add(S);
    this.body=new Body(S);this.bow=new BowMesh;this.bow.root.traverse(m=>{if(m.isMesh)m.castShadow=true});this.arr=new T.Group;for(const{g:q,m}of parts){const a=new T.Mesh(q,m);a.castShadow=true;a.frustumCulled=false;this.arr.add(a)}this.tum.add(this.bow.root,this.arr);
    this.sway={value:new V};S.traverse(m=>{if(!m.isMesh)return;const n=m.material.name;if(n=='Helmet'){m.material.envMap=this.sky();m.material.envMapIntensity=.9}if(n!='Tasset'&&n!='Pauldron')return;this.cloth(m,n=='Tasset'?1:.38)});
    this.fx=new Skyfire(g.sim.hf,g.fx);this.reset()}
  sky(){const t=new T.DataTexture(new Uint8Array([...Array(8)].flatMap((_,y)=>[...Array(16)].flatMap(()=>y<4?[70+y*6,67+y*6,62+y*6,255]:[112+y*9,126+y*9,146+y*9,255]))),16,8);t.mapping=T.EquirectangularReflectionMapping;t.magFilter=T.LinearFilter;t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t}
  // подол и мех качаются: сильнее всего у нижнего края
  cloth(m,a){const G=m.geometry,P=G.attributes.position;G.computeBoundingBox();const lo=G.boundingBox.min.y,h=G.boundingBox.max.y-lo,A=new Float32Array(P.count);for(let i=0;i<P.count;i++)A[i]=a*ss(.72,0,(P.getY(i)-lo)/h);G.setAttribute('aSway',new T.BufferAttribute(A,1));const t=m.material,was=t.onBeforeCompile,key=t.customProgramCacheKey.bind(t),u=this.sway;
    t.onBeforeCompile=(s,r)=>{was.call(t,s,r);s.uniforms.uSway=u;s.vertexShader='attribute float aSway;uniform vec3 uSway;\n'+s.vertexShader.replace('#include <skinning_vertex>','#include <skinning_vertex>\ntransformed+=uSway*aSway;')};t.customProgramCacheKey=()=>key()+'|sway';t.needsUpdate=true}
  reset(){const P=this.g.player;this.c.stop();this.c=new Combo;this.ph=0;this.t=0;this.yaw=P.yaw;this.out=null;this.from=null;this.snap=null;this.mixT=0;this.air=0;this.gr=1;this.crouch=0;this.pitch=0;this.vy=0;this.aim=null;this.late=[];this.darts=[];this.humS=null;this.pv=new V;this.py=0;this.vib=9;this.dead=0;this.fx.clear();if(this.fx.root.parent!==this.g.scene)this.g.scene.add(this.fx.root)}
  remove(){this.fx.clear();this.fx.root.removeFromParent();this.root.removeFromParent()}
  // сюда смотрит перекрестие
  look(fly){const c=this.g.cam,o=c.c.position,d=c.dir(new V);return this.aim=sight(fly,this.g.player,o,d,c.d+.4)}
  // шаг правил: i — ввод игры. Возвращает, сколько стрел ушло
  steer(i,dt,fly,n){const g=this.g,P=g.player,c=this.c,W=P.want,ic=g.input,sky=!!(ic.k.KeyR||ic.hold.paw||ic.gb&&ic.gb[5]);let used=0;if(c.m)P.energy=Math.min(P.energy,this.en); // пока идёт выстрел, силы не возвращаются
    for(const[k,x,y]of c.step(dt,{pull:i.fire,sky,cancel:this.cancel,go:i.mag>.2,busy:P.eat||!P.ground&&!c.m||P.held,n,a:P})){
      if(k=='start'){this.from=tidy(this.out||POSE);this.vib=9;this.o.say(k,x);if(x=='sky')this.humS=this.o.sound('hum',null,.8);else if(x=='shot5')this.humS=this.o.sound('hum',null,.5,1.12);if(x=='shot4')g.snd.play('jump',P.pos,.6)}
      else if(k=='shoot'){this.shoot(x,y,fly);used++}
      else if(k=='end'){if(this.humS){this.o.fade(this.humS);this.humS=null}this.leave();if(this.fx.ch)this.fx.release(false)}
      else this.o.say(k,x)}
    this.cancel=false;if(c.m){const v=c.move,s=v?1:0;P.crouch=false;if(!c.fired||c.busy){const f=g.cam.yaw+(v<0?Math.PI:0);W.x=Math.sin(f);W.z=Math.cos(f);W.speed=Math.abs(v)*s;if(!v){P.vel.x*=Math.exp(-9*dt);P.vel.z*=Math.exp(-9*dt)}else if(P.ground){const q=1-Math.exp(-16*dt);P.vel.x=lerp(P.vel.x,W.x*W.speed,q);P.vel.z=lerp(P.vel.z,W.z*W.speed,q)}}}
    this.en=P.energy;return used}
  leave(){this.snap=tidy(this.out||POSE);this.mixT=1}
  tipWorld(o=new V){return o.copy(this.body.tip).applyMatrix4(this.tum.matrixWorld)}
  shoot(m,k,fly){const g=this.g,P=g.player,S=this.look(fly),o=this.tipWorld(new V),f=this.fx,p=new V(S.p.x,S.p.y,S.p.z),st=g.sim.stats;st.shots=(st.shots||0)+1;P.noise=Math.max(P.noise||0,.35);this.vib=0;const d=p.clone().sub(o);if(d.length()<1.2)d.set(Math.sin(g.cam.yaw),0,Math.cos(g.cam.yaw));d.normalize();
    if(!this.c.heavy){const v=C.speed[m]*(1+.18*k),a=lead(o,ahead(o,p,S.a,v,g.sim.hf),v),q=fly.shoot(P,{x:o.x-d.x*.1,y:o.y-d.y*.1,z:o.z-d.z*.1},a.yaw,a.pitch,1),e=a.pitch+ZERO,c=Math.cos(e);q.v={x:Math.sin(a.yaw)*c*v,y:Math.sin(e)*v,z:Math.cos(a.yaw)*c*v};fly.face(q);q.dmg=C.dmg[m]*(1+C.more*k);q.glow=.7+.5*k;f.ringAt(o,d,.34+.3*k,.32,.45);f.spark(o,5,2.2);this.o.sound('loose',null,.85+.25*k);this.o.sound('fly',null,.7+.3*k);g.cam.shake(.13+.1*k);return}
    const big=m=='sky',R=pierce(fly,P,o,d,C.range,C.wide*(big?1.9:1)),end=new V(R.end.x,R.end.y,R.end.z),dm=C.dmg[m]*(1+C.more*k);f.release(true);const sec=R.len/C.bolt;f.bolt(o,end,big,sec);this.darts.push({o:o.clone(),p:end,d,t:0,T:sec,ground:R.ground});f.spark(o,26,5,PALE);if(this.humS){this.o.fade(this.humS);this.humS=null}this.o.sound('looseH',null,1,big?.92:1);this.o.sound('zap',null,.75,big?.9:1);this.o.sound('fly',null,1,.8);g.cam.shake(big?1:.8);g.slowmo&&g.slowmo(big?.30:.22);this.o.buzz([30,30,60]);
    for(const h of R.hits){this.late.push({t:.01+h.s*sec,h,dm})}if(R.ground)this.late.push({t:sec,end,big})}
  // догоняющие события выстрела: раны вдоль линии и удар молнии
  tardy(dt,fly){const P=this.g.player,ev=[];this.late=this.late.filter(x=>{if((x.t-=dt)>0)return true;if(x.h){const h=x.h,p=h.p;if(!h.a.dead&&!h.a.gone){ev.push(strike(fly,P,h.a,x.dm,h.head,{...P.pos},p));this.fx.spark(new V(p.x,p.y,p.z),14,4)}}
      else{const p=x.end,s=this.g.sim;if(x.big){this.fx.strike(p);this.o.sound('boom',p,2.2);this.o.sound('zap',p,1.8,.9);this.o.sound('thunder',p,1);this.g.cam.shake(.7*clamp(1.4-p.distanceTo(this.g.cam.c.position)/90));this.fx.spark(p,40,8,PALE);for(const b of blast(fly,P,p,C.boom))ev.push(strike(fly,P,b.a,C.boomDmg*b.k,false,{...P.pos},{x:b.a.pos.x,y:b.a.pos.y+.6,z:b.a.pos.z}))}else{this.fx.spark(p,22,5);this.fx.ringAt(p.clone().setY(p.y+.1),new V(0,1,0),2,.5,.5);this.g.fx.burst(p.x,p.y,p.z,s.hf.surface(p.x,p.z).kind,2.6);this.o.sound('burst',p,1.5)}fly.spook(p,P)}return false});
    this.darts=this.darts.filter(q=>{if((q.t+=dt)<q.T)return true;if(q.ground)fly.leave(P,q.p,q.d);return false});return ev}
  update(dt,on){const g=this.g,P=g.player,c=this.c,hf=g.sim.hf,B=this.body,cam=g.cam;this.root.visible=on;if(this.root.parent!==g.scene)g.scene.add(this.root);this.t+=dt;
    const vx=P.vel.x,vz=P.vel.z,v=c.m?0:Math.hypot(vx,vz);this.ph+=v*dt/stride(v);this.crouch=damp(this.crouch,P.crouch?1:0,8,dt);this.air=damp(this.air,P.ground||c.m?0:1,P.ground?14:9,dt);
    const face=c.m||P.dead?(P.dead?this.yaw:cam.yaw):v>.45?Math.atan2(vx,vz):this.yaw;this.yaw=dampA(this.yaw,face,c.m?22:9,dt);
    let p;if(P.dead){if(!this.dead){this.dead=1e-3;this.from=tidy(this.out||POSE);if(this.fx.ch)this.fx.release(false)}this.dead+=dt;p=sample('die',this.dead,this.from)}
    else{const b=gait({ph:this.ph,t:this.t,k:v,crouch:this.crouch,air:this.air,vy:P.vel.y});b.n[1]+=clamp(wrapA(cam.yaw-this.yaw)/D,-62,62)*.7;b.n[0]+=clamp(-cam.pitch/D,-25,30)*.4;
      if(c.m){p=sample(c.m,c.t,this.from);if(c.hold&&c.m!='sky'){const q=c.held;p.h[1]-=.03*ss(0,1.1,q);p.s[0]+=Math.sin(q*34)*.25*ss(.5,2,q)}}
      else{p=b;if(this.mixT>0){this.mixT=Math.max(0,this.mixT-dt/.30);p=mix(b,this.snap,ss(0,1,this.mixT))}}}
    this.out=p;this.vib+=dt;const lift=p.y;P.up=lift>.01||this.py>.01?lift*.5:0;this.py=lift;
    const flat=p.y<.04&&Math.abs(w180(p.flip))<8&&(P.ground||c.m);this.gr=damp(this.gr,flat?1:0,14,dt);const sn=Math.sin(this.yaw),cs=Math.cos(this.yaw),gk=this.gr,base=P.pos.y,k=this.k,gnd=gk>.02?(x,z)=>{x*=k;z*=k;return clamp((hf.height(P.pos.x+x*cs+z*sn,P.pos.z-x*sn+z*cs)-base)/k,-.45,.45)*gk}:null;
    if(c.m){const o=this.tipWorld(new V),fl=this.o.fly();if(fl&&!c.fired)this.look(fl);const q=this.aim?this.aim.p:null;const e=q?Math.atan2(q.y-o.y,Math.max(1.5,Math.hypot(q.x-o.x,q.z-o.z))):cam.pitch;this.pitch=damp(this.pitch,clamp(e,-.95,.95),16,dt)}else this.pitch=damp(this.pitch,0,6,dt);
    B.apply(p,{pitch:this.pitch,ground:gnd});const vib=this.vib<.6?Math.sin(this.vib*150)*.014*Math.exp(-this.vib*9):0;this.bow.set(clamp(p.d*p.str),vib);this.bow.root.position.copy(B.grip);this.bow.root.quaternion.copy(B.gripQ);this.arr.visible=p.arr>.5&&this.o.left()>0;this.arr.position.copy(B.nock);this.arr.quaternion.copy(B.gripQ);
    const Q=this.tum.quaternion.setFromEuler(new T.Euler(p.flip*D,p.spin*D,0,'YXZ')),h=new V(p.h[0],p.h[1]*B.hip,p.h[2]);this.tum.position.copy(h).sub(h.clone().applyQuaternion(Q)).multiplyScalar(k);this.tum.position.y+=p.y+.018*k;this.root.position.set(P.pos.x,base,P.pos.z);this.root.rotation.y=this.yaw;this.root.updateMatrixWorld(true);
    // ткань: ветер, скорость и рывки тела
    const wd=g.sim.wind,hip=new V().copy(this.root.position);hip.y+=p.y+h.y;const mv=hip.clone().sub(this.pv).divideScalar(Math.max(dt,1e-3));if(mv.length()>30)mv.set(0,0,0);this.pv.copy(hip);const gu=.6+.4*Math.sin(this.t*2.3)+.25*Math.sin(this.t*5.1),rx=mv.x-wd.x*wd.v*.35*gu,rz=mv.z-wd.z*wd.v*.35*gu,sp=(p.spin-(this.ps||0))/Math.max(dt,1e-3);this.ps=p.spin;
    this.sway.value.copy(B.cloth(rx*cs-rz*sn+clamp(sp*.004,-3,3),mv.y,rx*sn+rz*cs,Math.min(dt,.05))).multiplyScalar(1.6);
    // сила у острия
    const M=c.m&&MOVES[c.m];if(M&&M.charge&&!c.fired&&c.t>=M.charge[0]){const o=c.m=='sky'&&p.aim<.5?new V().copy(B.at('RightHand')).applyMatrix4(this.tum.matrixWorld).addScaledVector(cam.dir(new V),.16):this.tipWorld(new V),d=c.m=='sky'?new V(Math.sin(cam.yaw),0,Math.cos(cam.yaw)):this.dir();this.fx.charge(o,d,c.m=='sky'&&c.t>M.charge[1]?1:c.k,c.m=='sky',{x:P.pos.x,z:P.pos.z});if(Math.random()<dt*9)cam.shake(.05+.10*c.k)}
    const g2=c.m&&!c.fired?p.glow:0;const tr=[];if(g2>.05&&this.arr.visible&&!(M&&M.charge)){const o=this.tipWorld(new V);tr.push({p:o,d:this.dir(),v:14,g:g2*.8})}for(const q of this.o.fly().a)if(q.st=='fly'){(q.h=q.h||[]).push({x:q.p.x,y:q.p.y,z:q.p.z,t:this.t});while(q.h.length>2&&this.t-q.h[0].t>.55)q.h.shift();tr.push({p:q.p,d:q.d,h:q.h,v:Math.hypot(q.v.x,q.v.y,q.v.z),g:q.glow||0,now:this.t})}
    this.fx.update(dt,cam.c.position,tr);
    // камера: на зарядке ближе, в прыжке дальше
    cam.zoom=damp(cam.zoom,c.hold?10:M&&M.charge&&!c.fired?6*c.k:c.air?-5:0,c.fired?9:5,dt)}
  dir(){return new V(0,0,1).copy(this.body.fwd).transformDirection(this.tum.matrixWorld)}
}

