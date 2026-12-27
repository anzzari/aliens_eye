// СТРЕЛЬБА ИЗ ЛУКА. Без графики — проверяется в node (tests/archery.test.mjs). Числа — ARCHERY в js/config.js.
//   Bow    — руки и лук: натяжение, удержание, отмена, новая стрела, колчан.
//   Flight — стрелы в мире: тяжесть, сопротивление воздуха и ветер, попадания, рикошет от камня, подбор.
import {ARCHERY as C,big} from './config.js';
import {clamp,lerp,damp,ss} from './util.js';
export class Bow{
  constructor(n=C.quiver){this.n=n;this.d=0;this.st=n>0?'ready':'empty';this.t=0;this.held=0;this.lock=false;this.after=9;this.carveT=0} // d — натяжение 0..1, held — сколько держим полным, after — сколько прошло после выстрела
  // i: pull — палец на тетиве, cancel — снять стрелу, a — чьи силы тратим. Возвращает события [вид, сила]
  step(dt,i){const ev=[],a=i.a;this.after+=dt;if(!i.pull)this.lock=false;
    if(this.n<C.spare&&(this.carveT+=dt)>C.carve){this.carveT=0;this.n++;ev.push(['carve'])}
    if(this.st=='empty'){if(this.n>0){this.st='nock';this.t=C.nock}else if(i.pull&&!this.lock){this.lock=true;ev.push(['empty'])}return ev}
    if(this.st=='nock'){this.d=damp(this.d,0,30,dt);if((this.t-=dt)<=0){this.st='ready';this.d=0;ev.push(['nocked'])}return ev}
    if(this.st=='ready'){this.held=0;if(this.d>0)this.d=Math.max(0,this.d-dt/C.letDown);if(i.pull&&!this.lock&&!i.busy){if(a.energy<8){this.lock=true;ev.push(['tired']);return ev}this.st='draw';ev.push(['draw'])}else return ev}
    // тянем: сначала легко, к концу туже
    if(i.cancel||i.busy){this.st='ready';this.lock=true;ev.push(['down']);return ev}
    if(!i.pull){const p=this.d;this.st='ready';if(p<C.minDraw){ev.push(['down']);return ev}
      this.n--;this.d=0;this.after=0;this.held=0;this.st=this.n>0?'nock':'empty';this.t=C.nock;ev.push(['shoot',p]);return ev}
    const was=this.d;this.d=Math.min(1,this.d+dt/C.draw*(1.35-.7*this.d));if(this.d>=1){if(was<1)ev.push(['full']);this.held+=dt}
    a.energy=Math.max(0,a.energy-(this.d<1?C.drawCost:C.holdCost)*dt);
    if(a.energy<=.5){this.st='ready';this.lock=true;ev.push(['tired'])}
    return ev}
  // насколько водит прицел, в радианах: ровно сразу после натяжения, хуже — от усталости, ходьбы и долгого удержания
  wobble(a){return this.d*(a.crouch?.55:1)*(.0008+.0030*(1-a.energy/a.s.maxEnergy)**2+.0060*ss(C.steady,C.steady+3.5,this.held)+.0035*clamp(a.speed/3))}
}
export const power=d=>lerp(C.v0,C.v1,clamp((d-C.minDraw)/(1-C.minDraw))**.9);
// угол поправки: при полном выстреле стрела приходит в перекрестие на расстоянии zero
export const ZERO=.5*Math.asin(Math.min(1,C.g*C.zero/C.v1**2));
export const damage=(v,head)=>C.dmg*(v/C.v1)**1.7*(head?C.head:1);
// ближайшие точки двух отрезков: [расстояние, доля пути стрелы]
export function gap(p,q,a,b){const ux=q.x-p.x,uy=q.y-p.y,uz=q.z-p.z,vx=b.x-a.x,vy=b.y-a.y,vz=b.z-a.z,wx=p.x-a.x,wy=p.y-a.y,wz=p.z-a.z,A=ux*ux+uy*uy+uz*uz||1e-9,B=ux*vx+uy*vy+uz*vz,E=vx*vx+vy*vy+vz*vz||1e-9,D=ux*wx+uy*wy+uz*wz,F=vx*wx+vy*wy+vz*wz,Q=A*E-B*B;
  let s=Q>1e-9?clamp((B*F-E*D)/Q):0,t=(B*s+F)/E;if(t<0){t=0;s=clamp(-D/A)}else if(t>1){t=1;s=clamp((B-D)/A)}
  return[Math.hypot(wx+ux*s-vx*t,wy+uy*s-vy*t,wz+uz*s-vz*t),s]}
// куда можно попасть: туловище и голова как отрезки с толщиной. M — размеры моделей диких зверей, look — точное место головы, если зверь нарисован
export function shape(a,M,look){const s=Math.sin(a.yaw),c=Math.cos(a.yaw),P=a.pos,low=a.dead||a.lie,at=(z,y)=>({x:P.x+s*z,y:P.y+y,z:P.z+c*z});let B,H;
  if(a.kind=='beast'){const m=M[a.k],k=a.scale,z0=m.box[0][2]*k,z1=m.box[1][2]*k,L=z1-z0,h=m.h*k,r=Math.max(.10,Math.min((m.box[1][0]-m.box[0][0])*k*.42,h*.24)),y=low?r*.8:h*.56;
    B=[at(z0+L*.24,y),at(z1-L*.30,y),r];H=[at(z1-L*.22,low?r:a.eat?h*.36:h*.70),at(z1-L*.05,low?r:a.eat?h*.16:h*.84),Math.max(.075,h*.10)]}
  else{const k=big(a),cat=a.kind=='leopard',y=(low?.2:cat?(a.crouch?.36:.50):.68)*k;B=[at(-.40*k,y),at(.34*k,y),(cat?.17:.21)*k];
    const h=look&&look(a);H=h?[{x:lerp(h.x,at(.34*k,y).x,.45),y:lerp(h.y,y,.35),z:lerp(h.z,at(.34*k,y).z,.45)},h,.125*k]:[at(.42*k,low?y:a.eat?.5*k:(cat?.62:.92)*k),at(.60*k,low?y:a.eat?.15*k:(cat?.70:1.10)*k),.12*k]}
  return{B,H}}
export class Flight{
  constructor(sim,o={}){this.sim=sim;this.M=o.M||{};this.look=o.look;this.a=[];this.max=o.max||40}
  shoot(by,o,yaw,pitch,p){const v=power(p),e=pitch+ZERO,c=Math.cos(e),k={by,st:'fly',p:{...o},v:{x:Math.sin(yaw)*c*v+by.vel.x,y:Math.sin(e)*v,z:Math.cos(yaw)*c*v+by.vel.z},d:{x:0,y:0,z:1},o:{...o},t:0,roll:0,skip:0};this.face(k);this.a.push(k);if(by.player)this.aim(k,{x:Math.sin(yaw)*Math.cos(pitch),y:Math.sin(pitch),z:Math.cos(yaw)*Math.cos(pitch)});
    if(this.a.length>this.max){const i=this.a.findIndex(q=>q.st!='fly');this.a.splice(i<0?0:i,1)}return k}
  face(k){const v=k.v,l=Math.hypot(v.x,v.y,v.z)||1;k.d={x:v.x/l,y:v.y/l,z:v.z/l};return l}
  targets(){const S=this.sim,W=S.wild;return W?[...S.animals,...W.a]:S.animals}
  step(dt){const ev=[],S=this.sim,W=S.wind,wv=W.v,all=this.a.some(k=>k.st=='fly')?this.targets():null;
    for(const k of this.a){k.t+=dt;if(k.st!='fly')continue;const n=Math.max(1,Math.ceil(dt*90)),h=dt*C.pace/n;k.roll+=dt*11;
      for(let i=0;i<n&&k.st=='fly';i++){const v=k.v;if(!this.guide(k,dt/n,h)){const rx=v.x-W.x*wv,rz=v.z-W.z*wv,r=C.drag*Math.hypot(rx,v.y,rz);v.x-=rx*r*h;v.y-=(v.y*r+C.g)*h;v.z-=rz*r*h}
        const q={x:k.p.x+v.x*h,y:k.p.y+v.y*h,z:k.p.z+v.z*h};this.hit(k,q,all,ev)}
      if(k.t>30)k.st='lost'}
    this.a=this.a.filter(k=>k.st!='lost'&&!(k.st=='in'&&(k.a.gone||!this.live(k.a))));return ev}
  // кого может взять стрела: живые звери впереди, которых не закрывает склон. o — откуда, d — куда смотрит (единичный вектор). Лучший — первым
  seek(by,o,d,skip,wide){const S=C.seek,hf=this.sim.hf,L=[];for(const a of this.targets()){if(a===by||a===skip||a.dead||a.gone||a.pack===by||a.hp<=0)continue;const x=a.pos.x-o.x,z=a.pos.z-o.z;if(x*x+z*z>(wide?S.near*1.6:S.far)**2)continue;const q=this.core(a),y=q.y-o.y,l=Math.hypot(x,y,z)||1e-3,w=Math.acos(clamp(((q.x-o.x)*d.x+y*d.y+(q.z-o.z)*d.z)/l,-1,1)),m=wide||lerp(S.wide,S.tight,ss(S.near,S.far,l));if(w>m+.6/l)continue;
      let see=true;for(let i=1;i<8&&see;i++){const t=i/8;see=o.y+y*t>hf.height(o.x+(q.x-o.x)*t,o.z+(q.z-o.z)*t)-.25}if(see)L.push({a,w:w/m+l/S.near*.35,l,p:q})}
    return L.sort((p,q)=>p.w-q.w)}
  core(a){const G=shape(a,this.M,this.look),k=G.B;return{x:(k[0].x+k[1].x)/2,y:(k[0].y+k[1].y)/2,z:(k[0].z+k[1].z)/2}}
  // цель выбирается ещё на тетиве, по взгляду: смотрел в голову — придёт в голову
  aim(k,d){const L=this.seek(k.by,k.p,d);if(!L.length)return;const{a,l}=L[0],p=k.p,G=shape(a,this.M,this.look),o={x:p.x+d.x*l*1.2,y:p.y+d.y*l*1.2,z:p.z+d.z*l*1.2};k.aim=a;k.top=gap(p,o,G.H[0],G.H[1])[0]<G.H[2]*1.2&&gap(p,o,G.B[0],G.B[1])[0]>G.B[2]*.8}
  // доворот к зверю: чем ближе, тем круче; скорость не теряется. true — стрела ведома, тяжесть и ветер ей не мешают
  guide(k,dt,h){if(k.bounce||!k.by.player)return false;if(k.free>0){k.free-=dt;return false}let a=k.aim;if(!a||a.dead||a.gone||!this.live(a)){k.aim=null;if((k.sk=(k.sk||0)-dt)>0)return false;k.sk=.04;const l=Math.hypot(k.v.x,k.v.y,k.v.z)||1,L=this.seek(k.by,k.p,{x:k.v.x/l,y:k.v.y/l,z:k.v.z/l},k.skip);if(!L.length)return false;a=k.aim=L[0].a}
    const v=k.v,s=Math.hypot(v.x,v.y,v.z)||1,G=shape(a,this.M,this.look),c=k.top?{x:(G.H[0].x+G.H[1].x)/2,y:(G.H[0].y+G.H[1].y)/2,z:(G.H[0].z+G.H[1].z)/2}:this.core(a);let x=c.x-k.p.x,y=c.y-k.p.y,z=c.z-k.p.z,l=Math.hypot(x,y,z)||1e-3;const t=Math.min(1.2,l/(s*C.pace)),V=a.vel;if(V){x+=(V.x||0)*t;z+=(V.z||0)*t;l=Math.hypot(x,y,z)||1e-3}
    const w=Math.acos(clamp((v.x*x+v.y*y+v.z*z)/(s*l),-1,1)),m=(C.seek.turn*(k.turn||1)+C.seek.close/l)*h/C.pace,u=w<1e-4?1:Math.min(1,m/w);x=v.x/s*(1-u)+x/l*u;y=v.y/s*(1-u)+y/l*u;z=v.z/s*(1-u)+z/l*u;l=Math.hypot(x,y,z)||1;v.x=x/l*s;v.y=y/l*s;v.z=z/l*s;return true}
  live(a){const S=this.sim;return a.kind=='beast'?!!S.wild&&S.wild.a.includes(a):S.animals.includes(a)}
  hit(k,q,all,ev){const S=this.sim,hf=S.hf,p=k.p,len=Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z);let b=2,A=null,head=false;
    for(const a of all){if(a===k.by||a.gone||a===k.skip)continue;const dx=a.pos.x-p.x,dz=a.pos.z-p.z,R=len+3.4;if(dx*dx+dz*dz>R*R||Math.abs(a.pos.y-p.y)>R+2)continue;
      const G=shape(a,this.M,this.look),[d1,s1]=gap(p,q,G.H[0],G.H[1]),[d2,s2]=gap(p,q,G.B[0],G.B[1]);if(d1<G.H[2]+.03&&s1<=b){b=s1;A=a;head=true}else if(d2<G.B[2]+.03&&s2<b){b=s2;A=a;head=false}}
    // ствол
    const T=hf.treeAt&&hf.treeAt(q.x,q.z);let wood=false;if(T&&q.y<T.y+T.s*.86){const ux=q.x-p.x,uz=q.z-p.z,l=ux*ux+uz*uz||1e-9,s=clamp(((T.x-p.x)*ux+(T.z-p.z)*uz)/l),r=T.r*(1-.8*clamp((q.y-T.y)/T.s))*(k.aim?C.seek.trunk:1)+.02;if(Math.hypot(p.x+ux*s-T.x,p.z+uz*s-T.z)<r&&s<b){b=Math.max(0,s-r/Math.sqrt(l));A=null;wood=true}}
    // земля
    const g=hf.height(q.x,q.z);if(q.y<=g){let lo=0,hi=1;for(let i=0;i<7;i++){const m=(lo+hi)/2;if(p.y+(q.y-p.y)*m<=hf.height(p.x+(q.x-p.x)*m,p.z+(q.z-p.z)*m))hi=m;else lo=m}if(hi<b){b=hi;A=null;wood=false;const n=hf.normal(q.x,q.z,.4),v=k.v,vn=v.x*n.x+v.y*n.y+v.z*n.z,sp=this.face(k),sf=hf.surface(q.x,q.z);
        p.x+=(q.x-p.x)*b;p.y+=(q.y-p.y)*b;p.z+=(q.z-p.z)*b;
        // скользящий удар о камень — стрела отскакивает один раз
        if(sf.kind=='rock'&&!k.bounce&&-vn/sp<.42&&sp>14){k.bounce=1;const e=.42;v.x=(v.x-n.x*vn*1.5)*e;v.y=(v.y-n.y*vn*1.5)*e;v.z=(v.z-n.z*vn*1.5)*e;p.y+=.03;this.face(k);ev.push({t:'skip',k,p:{...p}});return}
        k.st='set';k.t=0;k.surf=sf.kind;k.deep=sf.kind=='rock'?.03:.09;k.speed=sp;ev.push({t:'ground',k,p:{...p},surf:sf.kind,v:sp});this.spook(p,k.by);return}}
    p.x+=(q.x-p.x)*Math.min(1,b);p.y+=(q.y-p.y)*Math.min(1,b);p.z+=(q.z-p.z)*Math.min(1,b);if(b>1){this.face(k);return}
    const sp=this.face(k);if(wood){k.st='set';k.t=0;k.surf='wood';k.deep=.07;ev.push({t:'wood',k,p:{...p},v:sp});this.spook(p,k.by);return}
    k.st='in';k.t=0;k.a=A;k.head=head;k.deep=.16+.12*clamp(sp/C.v1);const s=Math.sin(A.yaw),c=Math.cos(A.yaw),x=p.x-A.pos.x,z=p.z-A.pos.z,D=k.d;k.l={x:x*c-z*s,y:p.y-A.pos.y,z:x*s+z*c};k.ld={x:D.x*c-D.z*s,y:D.y,z:D.x*s+D.z*c}; // место раны в осях зверя
    if(A.dead){ev.push({t:'body',k,a:A,p:{...p}});return}
    ev.push(this.wound(k,A,head,sp))}
  wound(k,A,head,sp){const S=this.sim,by=k.by,dist=Math.hypot(k.o.x-k.p.x,k.o.z-k.p.z),d=Math.max((k.dmg??damage(sp,head))*(by.pow||1),C.kill&&by.player?A.hp+1:0);
    if(A.kind=='beast'){S.wild.hit(A,d,by)}
    else{A.killer=by;A.hurt(d,'arrow');A.eat=A.lie=false;if(A.herd)S.scare(A.herd,by);else if(A.kind=='leopard'&&!A.dead&&!A.held&&!A.grab){A.state='flee';A.t=0;A.crouch=false;A.look=null;A.rest=20}}
    const dead=A.dead||A.hp<=0,T=S.stats;T.hitA=(T.hitA||0)+1;if(head)T.heads=(T.heads||0)+1;T.far=Math.max(T.far||0,dist);return{t:'hit',k,a:A,head,d,dead,dist,p:{...k.p}}}
  // стрела, которая прошла насквозь и осталась в земле
  leave(by,p,d,deep=.12){const k={by,st:'set',p:{x:p.x,y:p.y,z:p.z},v:{x:0,y:0,z:0},d:{x:d.x,y:d.y,z:d.z},o:{...p},t:0,roll:Math.random()*6,skip:0,deep,surf:'scree'};this.a.push(k);if(this.a.length>this.max){const i=this.a.findIndex(q=>q.st!='fly');this.a.splice(i<0?0:i,1)}return k}
  // стрела воткнулась рядом со стадом
  spook(p,by){const S=this.sim;for(const h of S.herds){let b=1e9;for(const a of h.m)if(!a.dead&&!a.gone)b=Math.min(b,Math.hypot(a.pos.x-p.x,a.pos.z-p.z));if(b<C.scare)S.scare(h,by);else if(b<C.alert&&h.state=='calm'){h.state='alert';h.t=0;h.dur=5;h.threat=by}}}
  // куда смотрит и где торчит стрела сейчас (в звере она движется вместе с ним)
  place(k,o){if(k.st=='in'){const a=k.a,s=Math.sin(a.yaw),c=Math.cos(a.yaw),l=k.l,d=k.ld;o.p.set(a.pos.x+l.x*c+l.z*s,a.pos.y+l.y,a.pos.z-l.x*s+l.z*c);o.d.set(d.x*c+d.z*s,d.y,-d.x*s+d.z*c)}else{o.p.set(k.p.x,k.p.y,k.p.z);o.d.set(k.d.x,k.d.y,k.d.z)}return o}
  // подобрать стрелы рядом: сколько поднял
  pick(P,room){let n=0;if(P.dead)return 0;this.a=this.a.filter(k=>{if(n>=room||k.st=='fly'||k.t<.6||k.st=='in'&&!k.a.dead)return true;const p=k.st=='in'?k.a.pos:k.p,r=C.pick+(k.st=='in'?.6:0);if(Math.hypot(p.x-P.pos.x,p.z-P.pos.z)<r&&Math.abs(p.y-P.pos.y)<2.4){n++;return false}return true});return n}
}
