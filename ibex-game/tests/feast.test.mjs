// 1.5: добыча затихает, стая ест вместе, захват лапами, полёт небесного барса.
import test from 'node:test';import assert from 'node:assert/strict';import {world} from './helpers.mjs';
import {Sim,Animal} from '../js/sim.js';import {FEAST,SKY,big} from '../js/config.js';
const hf=world();
// барс-игрок со стаей и козерог прямо перед ним
function scene(dist=1.5){const s=new Sim(hf,{seed:7,hour:11});const P=s.populate('leopard');const q=s.animals.filter(a=>a.kind=='ibex').sort((a,b)=>Math.hypot(a.pos.x-P.pos.x,a.pos.z-P.pos.z)-Math.hypot(b.pos.x-P.pos.x,b.pos.z-P.pos.z))[0];
  q.pos.x=P.pos.x+Math.sin(P.yaw)*dist;q.pos.z=P.pos.z+Math.cos(P.yaw)*dist;q.pos.y=hf.height(q.pos.x,q.pos.z);q.maleish=false;return{s,P,q}}
const run=(s,sec,f)=>{for(let i=0;i<sec*60;i++){f&&f();s.step(1/60)}};
const fine=a=>['x','y','z'].every(k=>Number.isFinite(a.pos[k])&&Number.isFinite(a.vel[k]))&&Number.isFinite(a.yaw);
test('убитый барсом козерог затихает от получаса до минуты, крики всё тише',()=>{const{s,P,q}=scene();q.killer=P;q.hurt(999,'leopard');run(s,.1);assert.ok(q.dead&&q.agony0>=FEAST.agony[0]&&q.agony0<=FEAST.agony[1]);
  const k=[];run(s,q.agony0+1,()=>{for(const e of s.events.splice(0))if(e.t=='agony')k.push(e.k)});assert.ok(k.length>=5,'кричит несколько раз: '+k.length);assert.ok(k[0]>k[k.length-1],'затихает');assert.equal(q.agony,0)});
test('упавший со скалы не бьётся',()=>{const{s,q}=scene();q.hurt(999,'fall');run(s,.1);assert.ok(q.dead&&!q.agonyT)});
test('игрок ест — стая садится к туше и ест рядом, каждый на своём месте',()=>{const{s,P,q}=scene();q.killer=P;q.hurt(999,'leopard');run(s,.2);const mates=s.animals.filter(a=>a.pack===P);assert.ok(mates.length>0);
  let blood=0;run(s,14,()=>{s.feed(P,1/60);for(const e of s.events.splice(0))if(e.t=='blood')blood++});const eat=mates.filter(a=>a.state=='eat'&&a.eat);assert.ok(eat.length>0,'стая ест: '+mates.map(a=>a.state));
  for(const a of eat)assert.ok(Math.hypot(a.pos.x-q.pos.x,a.pos.z-q.pos.z)<2.6);if(eat.length>1)assert.ok(Math.hypot(eat[0].pos.x-eat[1].pos.x,eat[0].pos.z-eat[1].pos.z)>.5,'не друг на друге');
  assert.ok(blood>3,'кровь: '+blood);assert.ok(q.gore>0&&P.gore>0);assert.ok(q.meat>20&&q.meat<100,'туши хватает надолго: '+q.meat)});
test('лапы достают дальше укуса и держат крепче',()=>{const{s,P,q}=scene(4.2);q.herd.state='calm';assert.ok(s.paw(P));assert.ok(!P.ground,'бросок');let t=0;while(t<1&&!P.grab){s.step(1/60);s.playerAuto();t+=1/60}
  assert.equal(P.grab,q);assert.ok(q.struggle<0,'вырваться труднее');assert.ok(q.hp>60,'лапы ранят слабее укуса');assert.ok(!s.paw(P),'пока держит — второй раз нельзя')});
test('лапы мимо: без добычи рядом барс просто прыгает',()=>{const{s,P,q}=scene(30);assert.ok(s.paw(P));run(s,1.2,()=>s.playerAuto());assert.ok(!P.grab&&P.ground&&fine(P))});
test('небесный барс: взлёт, набор высоты, парение возвращает силы, посадка без урона',()=>{const{s,P}=scene(60);const H=()=>P.pos.y-hf.height(P.pos.x,P.pos.z);assert.ok(s.takeoff(P));assert.ok(P.sky&&big(P)>P.scale*P.s.size*1.2,'в небе он крупнее');
  const F=P.fly;F.yaw=P.yaw;run(s,3,()=>{F.up=1});assert.ok(H()>12,'высота '+H());P.want.x=Math.sin(P.yaw);P.want.z=Math.cos(P.yaw);F.up=0;run(s,3,()=>{F.mag=1});assert.ok(P.speed>SKY.fly*.8);
  const e=P.energy;assert.ok(e<100);assert.ok(s.soar(P));run(s,4);assert.ok(P.energy>e,'парение возвращает силы');s.soar(P);const hp=P.hp;s.settle(P);let t=0;while(t<40&&P.sky){run(s,.1);t+=.1}
  assert.ok(!P.sky&&P.ground&&fine(P));assert.equal(P.hp,hp)});
test('кончились силы — крылья сами несут к земле, взлететь без сил нельзя',()=>{const{s,P}=scene(60);s.takeoff(P);const F=P.fly;run(s,2,()=>{F.up=1});P.energy=3;const hp=P.hp;let t=0;while(t<60&&P.sky){F.up=1;run(s,.1);t+=.1}assert.ok(!P.sky&&P.ground);assert.equal(P.hp,hp);P.energy=5;assert.ok(!s.takeoff(P))});
test('пике с высоты хватает добычу лапами, крылья складываются',()=>{const{s,P,q}=scene(28);q.herd.state='calm';s.takeoff(P);const F=P.fly;F.yaw=P.yaw;run(s,1.6,()=>{F.up=1});F.up=0;assert.ok(s.dive(P));assert.equal(F.dive.q,q);let t=0;while(t<5&&!P.grab&&P.sky){run(s,.05);t+=.05}
  assert.equal(P.grab,q);assert.ok(!P.sky);assert.ok(fine(P)&&fine(q))});
test('козерог летать не умеет',()=>{const s=new Sim(hf,{seed:3,hour:11});const P=s.populate('ibex');assert.ok(!s.takeoff(P));assert.ok(!s.paw(P))});
