// Походка: лапы стоят на земле, не скользят, не уходят за спину и сквозь корпус.
// Предел поворота сустава: 1 рад за кадр на ровном, 1.7 на буграх (на рывке барс пробегает 28 см за кадр при ноге 43 см). V=1 — показать числа.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import * as T from '../vendor/three.module.js';import {Rig,ACTS} from '../js/animals/rig.js';import {SPECIES} from '../js/config.js';
function model(kind){const meta=JSON.parse(fs.readFileSync(new URL(`../assets/animals/${kind}.json`,import.meta.url))),m={bones:{},rest:{},group:new T.Group()},L=[];
  for(const b of meta.bones){const o=new T.Bone();o.name=b.name;const p=b.parent<0?[0,0,0]:meta.bones[b.parent].pos;o.position.set(...b.pos.map((v,i)=>v-p[i]));const d=new T.Vector3(...b.end.map((v,i)=>v-b.pos[i]));m.rest[b.name]={pos:new T.Vector3(...b.pos),end:new T.Vector3(...b.end),len:d.length(),dir:d.clone().normalize(),lp:o.position.clone()};L.push(o);m.bones[b.name]=o;(b.parent<0?m.group:L[b.parent]).add(o)}
  m.group.updateMatrixWorld(true);return m}
// .06 — сустав всё ещё внутри корпуса: спина выше кости таза и груди примерно на 10 см (с версии 1.5 корпус толще).
// t:3 — самая невыгодная фаза дыхания: со случайной фазой проверка то проходила, то нет (барс на полном беге по холмам даёт .052).
const flat=()=>0,hills=(x,z)=>z*.3+.18*Math.sin(z*1.1)+.15*Math.sin(x*1.3+z*.5);
function run(kind,h,sec,f,ph0=0){const m=model(kind),S=SPECIES[kind],r=Object.assign(new Rig(m,S,{height:h}),{phase:ph0,t:3}),s={pos:new T.Vector3(),vel:new T.Vector3(),yaw:0,speed:0,ground:true},dt=1/60,a=new T.Vector3,b=new T.Vector3,q=new T.Quaternion,o={above:-9,sink:0,slip:0,turn:0,pass:-9},P={},K={};
  for(let i=0;i<sec*60;i++){const c=f(i*dt,S);s.yaw=c.yaw||0;s.turn=c.turn||0;s.speed=c.v;s.vel.set(Math.sin(s.yaw)*c.v,0,Math.cos(s.yaw)*c.v);s.pos.addScaledVector(s.vel,dt);s.pos.y=h(s.pos.x,s.pos.z);r.update(s,dt);if(i<30)continue;m.group.updateMatrixWorld(true);
    const up=new T.Vector3(0,1,0).applyEuler(new T.Euler(-r.pitch,s.yaw,0,'YXZ')),B={f:m.bones.chest.getWorldPosition(new T.Vector3),h:m.bones.pelvis.getWorldPosition(new T.Vector3)};
    for(const l of r.legs){for(const n of l.b.slice(1)){n.getWorldPosition(a);assert.ok(Number.isFinite(a.x+a.y+a.z));o.above=Math.max(o.above,a.sub(l.f?B.f:B.h).dot(up))}
      l.b[3].getWorldPosition(a);a.add(new T.Vector3().copy(l.dir[3]).multiplyScalar(l.L[3]).applyQuaternion(l.b[3].getWorldQuaternion(q)));o.sink=Math.max(o.sink,h(a.x,a.z)-a.y);
      const p=P[l.i];if(p&&p.lock&&l.lock)o.slip=Math.max(o.slip,Math.hypot(a.x-p.x,a.z-p.z)/(c.v*dt));P[l.i]={x:a.x,z:a.z,lock:l.lock};
      for(const n of l.b){const w=K[n.name];if(w)o.turn=Math.max(o.turn,w.angleTo(n.quaternion));K[n.name]=n.quaternion.clone()}}}
  return o}
for(const kind of['ibex','leopard']){
  for(const g of['walk','trot','run','sprint'])test(`${kind}: ${g} — ноги под корпусом и на земле`,()=>{for(const h of[flat,hills])for(const ph of[0,.3,.7]){const o=run(kind,h,4,(t,S)=>({v:S[g]}),ph);
    assert.ok(o.above<.06,`сустав выше спины на ${o.above.toFixed(3)} м`);assert.ok(o.sink<.06,`лапа в земле на ${o.sink.toFixed(3)} м`);if(h==flat)assert.ok(o.slip<.45,`опора скользит: ${o.slip.toFixed(2)} скорости бега`);process.env.V&&console.log(kind,g,h==flat?'flat':'hills',ph,o.turn.toFixed(2),o.above.toFixed(3),o.sink.toFixed(3),o.slip.toFixed(2));assert.ok(o.turn<(h==flat?1:1.7),`рывок сустава ${o.turn.toFixed(2)} рад за кадр`)}});
  test(`${kind}: разгон, повороты, остановка — без рывков`,()=>{const o=run(kind,flat,8,(t,S)=>({v:S.sprint*Math.max(.001,Math.min(1,t/1.5,(6.5-t)/1.2)),yaw:Math.sin(t)*1.2,turn:Math.cos(t)*1.2}));assert.ok(o.above<.06,o.above);assert.ok(o.turn<1.3,o.turn)});
}
for(const kind of['ibex','leopard'])test(`${kind}: повадки входят и выходят плавно, лапы не в земле`,()=>{const m=model(kind),r=new Rig(m,SPECIES[kind],{height:flat}),s={pos:new T.Vector3(),vel:new T.Vector3(),yaw:0,speed:0,ground:true},q=new T.Quaternion,a=new T.Vector3,K={};
  for(const k of Object.keys(ACTS[kind])){r.act={k,t:2};for(let i=0;i<220;i++){r.update(s,1/60);m.group.updateMatrixWorld(true);for(const l of r.legs){l.b[3].getWorldPosition(a);a.add(new T.Vector3().copy(l.dir[3]).multiplyScalar(l.L[3]).applyQuaternion(l.b[3].getWorldQuaternion(q)));assert.ok(a.y>-.05,`${k}: лапа в земле ${a.y.toFixed(3)}`)}
    for(const n in m.bones){const o=m.bones[n].quaternion;assert.ok(Number.isFinite(o.x));if(K[n]&&k!='shake')assert.ok(K[n].angleTo(o)<.6,`${k}: рывок ${n} ${K[n].angleTo(o).toFixed(2)}`);K[n]=o.clone()}}}});
