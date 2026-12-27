// СЕРИЯ ВЫСТРЕЛОВ И «РАСКОЛ НЕБА». Правила без графики — проверяются в node (tests/combo.test.mjs). Числа — COMBO в js/config.js, позы и сроки движений — js/moves.js.
//   Combo  — какой выстрел идёт сейчас, что будет следующим, когда вылетает стрела, сколько собрано силы.
//   sight  — куда смотрит перекрестие; pierce — выстрел насквозь: кого задела линия; blast — кого задело у места удара.
import {ARCHERY as A,COMBO as C} from './config.js';import {MOVES,len,stepAt,airAt} from './moves.js';
import {shape,gap,ZERO} from './archery.js';import {clamp,lerp} from './util.js';
export const CHAIN=['shot1','shot2','shot3','shot4','shot5'];
export class Combo{
  constructor(){this.m=null;this.t=0;this.i=-1;this.buf=0;this.sky=0;this.rest=9;this.was=this.wasS=false;this.held=0;this.fired=false;this.cool=0;this.k=0;this.last=null} // k — собранная сила 0..1, cool — сколько ждать «Раскол неба»
  get hold(){return!!this.m&&this.t>=(MOVES[this.m].hold??1e9)&&!this.fired}
  get busy(){return!!this.m&&!(this.fired&&this.t>=(MOVES[this.m].free??MOVES[this.m].next))}
  get heavy(){return this.m=='shot5'||this.m=='sky'}
  get air(){return!!this.m&&airAt(this.m,this.t)}
  get move(){return this.m?stepAt(this.m,this.t):0}
  begin(m,a,ev){const c=C.cost[m];if(a.energy<Math.min(c,8)||m=='sky'&&a.energy<c){ev.push(['tired']);this.buf=this.sky=0;return false}a.energy=Math.max(0,a.energy-c);this.m=m;this.t=0;this.held=0;this.k=0;this.fired=false;this.vi=0;this.rest=0;this.buf=0;this.sky=0;if(m=='sky'){this.i=-1;this.cool=C.skyCool}ev.push(['start',m]);return true}
  stop(ev){if(this.m){ev&&ev.push(['end',this.m]);this.last=this.m}this.m=null;this.held=this.k=0}
  // i: pull — кнопка выстрела, sky — кнопка «Раскола неба», cancel — опустить лук, go — игрок хочет идти, n — сколько стрел, a — чьи силы. События: start, shoot [вид, движение, сила], full, tired, empty, wait, end
  step(dt,i){const ev=[],a=i.a;if(i.pull&&!this.was)this.buf=C.buffer;if(i.sky&&!this.wasS)this.sky=C.buffer;this.was=!!i.pull;this.wasS=!!i.sky;this.cool=Math.max(0,this.cool-dt);
    // приём по своей кнопке (сальто с залпом, «Пять в миг») перебивает всё, кроме прицела до выстрела
    if(i.skill&&(!this.m||this.fired&&!MOVES[this.m].volley||this.fired&&this.t>=MOVES[this.m].next)){if(i.n<=0){ev.push(['empty']);return ev}this.stop(ev);this.i=-1;if(this.begin(i.skill,a,ev))return ev}
    if(this.m){const M=MOVES[this.m],t0=this.t;
      if(i.cancel&&!this.fired){this.stop(ev);this.i=-1;this.buf=this.sky=0;return ev}
      let d=dt;
      if(this.hold&&(this.m=='sky'?i.sky:i.pull)&&this.held<(M.holdMax??C.holdMax)&&a.energy>.5){this.held+=dt;a.energy=Math.max(0,a.energy-C.holdCost*dt);d=0;if(this.held-dt<C.full&&this.held>=C.full)ev.push(['full'])}
      this.t=t0+d;if(!d&&t0>M.hold)this.t=M.hold;
      if(M.charge)this.k=clamp((this.t-M.charge[0])/(M.charge[1]-M.charge[0]))*.7+.3*clamp(this.held/C.full);else this.k=clamp(this.held/C.full);
      // держать начали — время стоит ровно на позе прицела
      if(d&&M.hold!=null&&t0<M.hold&&this.t>=M.hold&&!this.fired&&(this.m=='sky'?i.sky:i.pull))this.t=M.hold;
      if(M.volley){while(this.vi<M.volley.length&&this.t>=M.volley[this.vi]){this.fired=true;ev.push(['shoot',this.m,this.k,this.vi++])}}else if(!this.fired&&this.t>=M.fire){this.fired=true;ev.push(['shoot',this.m,this.k])}
      if(this.fired&&this.t>=M.next&&!this.air){if(this.sky>0&&this.try('sky',i,ev))return ev;if(this.buf>0&&this.try(null,i,ev))return ev}
      if(this.fired&&i.go&&this.t>=(M.free??M.next)&&!this.air||this.t>=len(this.m)){this.stop(ev)}
      this.buf-=dt;this.sky-=dt;return ev}
    this.rest+=dt;if(this.rest>C.gap)this.i=-1;
    if(i.busy){this.buf=this.sky=0;return ev}
    if(this.sky>0&&!this.try('sky',i,ev))this.sky=0;else if(!this.m&&this.buf>0&&!this.try(null,i,ev))this.buf=0;
    this.buf-=dt;this.sky-=dt;return ev}
  try(m,i,ev){if(i.n<=0){ev.push(['empty']);this.buf=this.sky=0;return false}if(m=='sky'&&this.cool>0){ev.push(['wait',Math.ceil(this.cool)]);this.sky=0;return false}
    if(!m&&i.fly)return this.begin('air',i.a,ev); // в воздухе — залп с лёта, серия остаётся на месте
    if(!m){const j=(this.i+1)%CHAIN.length;if(!this.begin(CHAIN[j],i.a,ev))return false;this.i=j;return true}return this.begin(m,i.a,ev)}
}
const at=(o,d,t)=>({x:o.x+d.x*t,y:o.y+d.y*t,z:o.z+d.z*t});
// первая точка земли на луче
export function ground(hf,o,d,far,near=0){let a=near,h=1.2;for(let t=near;t<far;t+=h){h=Math.min(5,1+t*.03);const p=at(o,d,t);if(p.y<=hf.height(p.x,p.z)){let lo=a,hi=t;for(let i=0;i<9;i++){const m=(lo+hi)/2,q=at(o,d,m);q.y<=hf.height(q.x,q.z)?hi=m:lo=m}return hi}a=t}return null}
// куда смотрит перекрестие: зверь рядом с лучом важнее земли за ним
export function sight(fly,by,o,d,near=0,far=C.far){const S=fly.sim,g=ground(S.hf,o,d,far,near),L=g??far,a=at(o,d,near),b=at(o,d,L+1);let best=null,bs=1e9;
  for(const t of fly.targets()){if(t===by||t.gone||t.dead||t.pack===by)continue;const dx=t.pos.x-o.x,dz=t.pos.z-o.z,l=Math.hypot(dx,dz);if(l>L+3||l<near)continue;const G=shape(t,fly.M,fly.look);
    for(const[k,q]of[[1,G.H],[0,G.B]]){const[e,s]=gap(a,b,q[0],q[1]);const soft=q[2]+C.assist*l;if(e<soft){const w=e/soft+(k?-.15:0)+l*.01;if(w<bs){bs=w;best={a:t,head:!!k&&e<q[2]*1.2,p:k&&e<q[2]*1.2?mid(q):mid(G.B),d:l}}}}}
  // никого под перекрестием — берём ближайшего к взгляду: стрела довернёт сама
  const s=best?null:fly.seek(by,at(o,d,near),d)[0];return best||(s?{a:s.a,head:false,p:s.p,d:s.l}:{a:null,p:at(o,d,L),d:L})}
const mid=q=>({x:(q[0].x+q[1].x)/2,y:(q[0].y+q[1].y)/2,z:(q[0].z+q[1].z)/2});
// угол, с которым стрела со скоростью v придёт в точку p (сопротивление воздуха учтено приближённо)
export function lead(o,p,v){const dx=p.x-o.x,dy=p.y-o.y,dz=p.z-o.z,d=Math.max(.5,Math.hypot(dx,dz)),g=A.g*(1+A.drag*.86*d),q=v**4-g*(g*d*d+2*dy*v*v);const e=q>0?Math.atan((v*v-Math.sqrt(q))/(g*d)):Math.atan2(dy,d);return{yaw:Math.atan2(dx,dz),pitch:e-ZERO}}
// где зверь будет, когда стрела долетит: v — скорость выстрела. Дальше двух с половиной секунд не загадываем
export function ahead(o,p,a,v,hf){if(!a||!a.vel)return p;let q=p;for(let i=0;i<3;i++){const t=Math.min(2.4,Math.hypot(q.x-o.x,q.y-o.y,q.z-o.z)/(v*A.pace)*1.03),x=p.x+a.vel.x*t,z=p.z+a.vel.z*t;q={x,z,y:p.y+(hf?hf.height(x,z)-hf.height(p.x,p.z):0)}}return q}
// линия насквозь: все, кто ближе r к ней, по порядку; кончается в земле
export function pierce(fly,by,o,d,far,r){const g=ground(fly.sim.hf,o,d,far,1),L=g??far,b=at(o,d,L),hits=[];for(const t of fly.targets()){if(t===by||t.gone||t.dead||t.pack===by)continue;const x=t.pos.x-o.x,z=t.pos.z-o.z;if(x*x+z*z>(L+4)**2)continue;const G=shape(t,fly.M,fly.look),[e1,s1]=gap(o,b,G.H[0],G.H[1]),[e2,s2]=gap(o,b,G.B[0],G.B[1]);const h=e1<G.H[2]+r*.3,e=Math.min(e1-G.H[2],e2-G.B[2]);if(e<r)hits.push({a:t,head:h,s:h?s1:s2,p:at(o,d,(h?s1:s2)*L)})}
  hits.sort((x,y)=>x.s-y.s);return{end:b,len:L,ground:g!=null,hits}}
export function blast(fly,by,p,r){const L=[];for(const t of fly.targets()){if(t===by||t.gone||t.dead||t.pack===by)continue;const e=Math.hypot(t.pos.x-p.x,t.pos.y+.6-p.y,t.pos.z-p.z);if(e<r)L.push({a:t,k:1-.6*e/r})}return L}
// рана от линии или от удара молнии: d — урон
export function strike(fly,by,a,d,head,o,p){const v={x:a.pos.x-by.pos.x,z:a.pos.z-by.pos.z},l=Math.hypot(v.x,v.z)||1,e=fly.wound({by,o,p,dmg:d*(head?C.head:1)},a,head,0);if(a.vel&&!a.dead){a.vel.x+=v.x/l*C.push;a.vel.z+=v.z/l*C.push}if('stun'in a&&!a.dead)a.stun=Math.max(a.stun||0,C.stun);return e}
