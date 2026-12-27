// Связь зверя из симуляции с его моделью: уровни детализации, анимация, звук и следы шагов.
import * as T from '../vendor/three.module.js';
import {AnimalModel} from './animals/model.js';import {Rig,ACTS} from './animals/rig.js';import {SPECIES,big} from './config.js';import {Wings} from './animals/wings.js';import {rng} from './util.js';
const Y=new T.Vector3(0,1,0),K=new T.Vector3(),Z=new T.Vector3(0,0,1),qa=new T.Quaternion(),qb=new T.Quaternion();
// позы схватки из общего состояния пары: пока катятся — тела вращаются вместе, потом жертва на боку, барс у шеи
function pose(o,a,k){const F=a.fg,s=a.spin;o.paws=null;o.hold=o.flail=o.kick=o.lift=0;
  if(!F){o.w=1;K.set(s.kx,0,s.kz);o.q.setFromAxisAngle(K,s.ang).multiply(qa.setFromAxisAngle(Y,a.yaw));o.y=(a.pos.y+(a.ground?.34:.42))/k;o.flail=.6;return o}
  const cat=a===F.a,c=cat?F.ac:F.qc;o.y=c.y/k;o.kick=cat?F.surge||0:F.kick;o.lift=F.lift;K.set(F.kx,0,F.kz);const roll=qa.setFromAxisAngle(K,F.ang).multiply(qb.setFromAxisAngle(Y,F.yaw));
  if(cat){o.w=1-F.pb;o.hold=F.pb;o.q.copy(roll);const sc=big(F.q),fx=Math.sin(F.yaw),fz=Math.cos(F.yaw),q=F.qc,h=(.17+.05*F.lift)*sc;o.paws=[.34,.08].map(d=>({x:(q.x+fx*d*sc-F.sx*.02)/k,y:(q.y+h)/k,z:(q.z+fz*d*sc-F.sz*.02)/k}));if(Math.sin(F.ayaw-F.yaw)<0)o.paws.reverse()}
  else{const j=Math.sin(F.T*17)*.05+F.kick*.16*Math.sin(F.T*31),up=1.36-1.12*F.lift**1.3;o.w=1;qb.setFromAxisAngle(Y,F.yaw+j*.6).multiply(new T.Quaternion().setFromAxisAngle(Z,(up+j)*F.side));o.q.copy(roll).slerp(qb,F.pb);o.flail=F.ph=='roll'?.7:.45+.55*F.kick;o.lift=F.lift*F.pb}
  return o}
const EYE={ibex:new T.Vector3(0,.085,.105),leopard:new T.Vector3(0,.08,.10)};
class View{
  constructor(kind,asset,hf,q){this.kind=kind;this.hold=new T.Object3D();this.model=new AnimalModel(asset,q.shells);this.hold.add(this.model.group);this.k=1;const s=this;
    this.hf={height:(x,z)=>hf.height(x*s.k,z*s.k)/s.k};this.rig=new Rig(this.model,SPECIES[kind],this.hf);this.p={pos:new T.Vector3(),vel:new T.Vector3()};this.fgp={q:new T.Quaternion()};this.eye=new T.Vector3();this.steps=[]}
  bind(a){this.a=a;this.k=big(a);this.rig.init=false;this.rig.act=null;this.idle=0;this.rig.dead=this.rig.lie=this.rig.eat=0;const r=rng(a.id*31),v=.88+r()*.2;if(!a.player)this.model.tint.value.setRGB(v*(1+r()*.05),v,v*(.94+r()*.05));else this.model.tint.value.setRGB(1,1,1)}
  update(dt){const a=this.a,k=this.k=big(a),p=this.p;p.pos.set(a.pos.x/k,a.pos.y/k,a.pos.z/k);p.vel.set(a.vel.x/k,a.vel.y/k,a.vel.z/k);p.speed=a.speed/k;p.yaw=a.yaw;p.ground=a.ground;p.crouch=a.crouch||a.slide>.5;p.eat=a.eat||(a.grab?0:0);p.look=a.dead?null:a.look;p.lookFast=a.player?14:0;p.attack=a.attack;p.dead=a.dead;p.lie=a.lie;p.turn=a.turn;p.lean=a.lean+(a.shake>0?Math.sin(performance.now()*.035)*.10*a.shake:0);a.shake=Math.max(0,(a.shake||0)-dt*2.5);p.land=a.land;p.pant=a.pant;p.jaw=a.fg&&a.kind=='leopard'?.55-.25*(a.fg.surge||0):a.jaw;p.side=a.side||1;p.fg=(a.fg||a.spin)&&!a.dead?pose(this.fgp,a,k):null;this.model.flow.value+=((a.ground?Math.min(1,a.speed/15):Math.min(1,Math.hypot(a.vel.x,a.vel.y,a.vel.z)/15))-this.model.flow.value)*Math.min(1,dt*5);{const M=this.model,g=M.gore.value,cat=a.kind=='leopard';M.sky.value+=((a.sky?1:0)-M.sky.value)*Math.min(1,dt*2.2);if(cat){g.set(0,.655,.675,View.blood?(a.gore||0):0);M.goreR.value=.085}else{g.set(0,.74,.02,View.blood?(a.gore||0)*.9+(a.dead&&a.why=='leopard'?.25:0):0);M.goreR.value=.20+.10*(a.gore||0)}if(this.wings||a.sky)(this.wings||(this.wings=new Wings(M))).update(dt,a)}
    p.agony=a.agony||0;p.reach=a.reach>0?1:0;p.fly=a.sky?1:0;p.soar=a.sky&&a.fly?(a.fly.soar?1:0):0;p.ears=a.kind=='leopard'?(a.state=='rival'||a.grab?1:a.crouch?.5:0):0;p.alarm=a.alarm;
    // спокойный зверь не стоит столбом: отряхивается, садится, умывается, встаёт на дыбы
    const calm=!a.spin&&a.ground&&!a.dead&&!a.eat&&!a.lie&&!a.crouch&&!a.grab&&!a.held&&!(a.alarm>.2)&&a.speed<.15&&!(a.attack>.1)&&!['flee','charge','stalk','rival','alert'].includes(a.state)&&a.slide<.1;
    if(!calm)this.idle=0;else if(!this.rig.act&&(this.idle=(this.idle||0)+dt)>(this.wait??=a.player?7:4+Math.random()*14)){const A=ACTS[this.kind],n=Object.keys(A).filter(k=>k!=this.lastAct&&!(k=='rear'&&a.scale<.7)),k=n[Math.random()*n.length|0];this.rig.act={k,t:A[k]*(.8+Math.random()*.5)};this.lastAct=k;this.idle=0;this.wait=(a.player?9:6)+Math.random()*14}
    if(!calm&&this.rig.act&&(a.dead||a.held||a.alarm>.2))this.rig.act=null;
    this.hold.scale.setScalar(1);this.hold.updateMatrixWorld(true);this.rig.update(p,dt);
    this.eye.copy(EYE[this.kind]).applyQuaternion(this.rig.headQ).add(this.rig.headW).multiplyScalar(k);this.steps.length=0;for(let i=0;i<this.rig.steps.length;i+=4)this.steps.push(this.rig.steps[i]*k,this.rig.steps[i+1]*k,this.rig.steps[i+2]*k,this.rig.steps[i+3]);
    this.hold.scale.setScalar(k);this.hold.updateMatrixWorld(true)}
  dispose(){this.wings&&this.wings.dispose();this.model.dispose();this.hold.removeFromParent()}
}
View.blood=true; // настройка «Кровь»
export {View};
export class Herdview{
  constructor(scene,assets,hf,q){Object.assign(this,{scene,assets,hf,q});this.m=new Map();this.free={ibex:[],leopard:[]};this.f=0}
  get(a){return this.m.get(a)}
  drop(a,v){v.hold.visible=false;this.free[v.kind].push(v);this.m.delete(a)}
  update(dt,sim,cam){this.f++;const c=cam.position,near=[];
    for(const[a,v]of this.m)if(a.gone||!sim.animals.includes(a))this.drop(a,v);
    for(const a of sim.animals){if(a.kind=='archer')continue;const d=Math.hypot(a.pos.x-c.x,a.pos.y-c.y,a.pos.z-c.z);let v=this.m.get(a);
      if(d>(v?380:340)&&!a.player){if(v)this.drop(a,v);continue}
      if(!v){v=this.free[a.kind].pop();if(!v){v=new View(a.kind,this.assets[a.kind],this.hf,this.q);v.model.smooth(!!this.aa);this.scene.add(v.hold)}v.bind(a);v.hold.visible=true;this.m.set(a,v)}
      near.push([a.player?0:d,a,v])}
    near.sort((x,y)=>x[0]-y[0]);const S=this.q.shells,lo=S?1:.6;let full=0;
    near.forEach(([d,a,v],i)=>{const D=d/lo/Math.max(.8,Math.min(1.3,this.q.lod));const l=D<34&&i<9?0:1;const sh=l?0:!S?0:a.player||D<9&&full<3?(full++,S):D<20?Math.max(4,S>>1):Math.max(3,S>>2);v.model.setLod(l,sh);
      const ev=d>230?3:d>120?2:1;v.acc=(v.acc||0)+dt;if((this.f+i)%ev==0){v.update(Math.min(v.acc,.05));v.acc=0}else v.steps.length=0});
    this.near=near}
  smooth(b){this.aa=b;for(const v of[...this.m.values(),...this.free.ibex,...this.free.leopard])v.model.smooth(b)}
  dispose(){for(const v of this.m.values())v.dispose();for(const k in this.free)this.free[k].forEach(v=>v.dispose());this.m.clear()}
}
