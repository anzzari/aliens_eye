// СХВАТКА. Барс ловит козла — и дальше решают масса, скорость и склон:
//   roll — оба летят и катятся кубарем: общий импульс (45 + 90 кг), трение, вращение от скорости, удары о землю и деревья;
//   pin  — жертва на боку, барс сверху держит за шею. Кто чаще жмёт, тот и перетянет: козёл поднимается с колен или слабеет.
// На крутом склоне лежачих снова тащит вниз. Вырвался — барс отлетает кувырком. Числа — COMBAT в js/config.js.
// Общее состояние пары F хранится у обоих зверей в поле fg; по нему js/view.js строит позы.
import {WORLD,COMBAT,FEAST,big} from './config.js';import {clamp,lerp,damp,dampA,wrapA,ss,rng} from './util.js';
const D=(a,b)=>Math.hypot(a.pos.x-b.pos.x,a.pos.z-b.pos.z),mass=a=>a.s.mass*a.scale**2;
export const need=q=>q.player?COMBAT.grabStruggle:COMBAT.grabNpc;
export const grappleMethods={
  seize(a,q,paw){if(q.held||a.grab||q.dead)return false;if(a.sky&&this.fold)this.fold(a); // paw — зацепил лапами: держит крепче, ранит слабее
    if(q.net)return this.net.grab(a,q);
    const fr=Math.cos(wrapA(Math.atan2(a.pos.x-q.pos.x,a.pos.z-q.pos.z)-q.yaw)); // рога навстречу — шанс отбиться сразу
    if(q.maleish&&!q.player&&fr>.7&&q.r()<(paw?.2:.45)){this.headbutt(q);return false}
    a.grab=q;q.held=a;q.struggle=paw?-FEAST.pawHold:0;a.gT=0;q.eat=q.lie=false;q.killer=a;this.engage(a,q);
    q.hurt(COMBAT.pounceDamage*(paw?FEAST.pawDamage:1)*(a.airT>.1||a.speed>9?1:.6)*(q.player?.6*(this.dmg||1):1),'leopard');this.emit('grab',{a,q,paw:!!paw,v:q.fg?Math.hypot(q.fg.v.x,q.fg.v.z):0});return true},
  // столкновение: скорости складываются по массам, разница скоростей уходит во вращение
  engage(a,q){const ma=mass(a),mq=mass(q),M=ma+mq,m=k=>(a.vel[k]*ma+q.vel[k]*mq)/M,v={x:m('x'),y:(a.ground?0:a.vel.y)*ma/M+(q.ground?0:q.vel.y)*mq/M,z:m('z')};
    let h=Math.hypot(v.x,v.z),dx,dz;if(h<2.8){dx=q.pos.x-a.pos.x;dz=q.pos.z-a.pos.z;const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;v.x=v.x*.4+dx*2.8;v.z=v.z*.4+dz*2.8;h=Math.hypot(v.x,v.z)}dx=v.x/h;dz=v.z/h;
    const rel=Math.hypot(a.vel.x-q.vel.x,a.vel.z-q.vel.z),lx=Math.cos(q.yaw),lz=-Math.sin(q.yaw),left=(a.pos.x-q.pos.x)*lx+(a.pos.z-q.pos.z)*lz;v.y=Math.max(v.y,q.ground?.9+h*.10:v.y);
    const F={a,q,ph:'roll',t:0,T:0,c:{x:lerp(q.pos.x,a.pos.x,ma/M),y:q.pos.y+.62*big(q)+.1,z:lerp(q.pos.z,a.pos.z,ma/M)},v,kx:dz,kz:-dx,ang:0,w:clamp(rel*.5+h*.32,3.4,10),yaw:q.yaw,side:left>0?-1:1,lift:0,kick:0,pb:0,on:0,hit:0,sT:1.4,n:{x:0,y:1,z:0},r:rng((q.id||1)*97+(this.time*60|0)),turns:0};
    a.fg=q.fg=F;a.side=q.side=F.side;a.spin=q.spin=null;return F},
  // каждый шаг мира: пары, которые сцепились
  grapples(dt){for(const q of this.animals){const F=q.fg;if(F&&!(F.q.held===F.a&&!F.q.dead&&!F.a.dead&&!F.a.gone&&!F.q.gone&&(F.a.grab===F.q||F.q.net)))this.release(F);
      const a=q.held;if(!a||q.dead)continue;if(a.dead||a.gone){q.held=null;a.grab=null;continue}
      const f=q.fg&&q.fg.a===a?q.fg:this.engage(a,q);if(a.grab)a.gT=(a.gT||0)+dt;this.wrestle(f,dt);if(q.net){q.shake=1;continue}
      const mates=a.pack||a.order?this.mates(a,q):0,roll=f.ph=='roll'; // сородичи рядом помогают держать
      q.hurt(COMBAT.biteDps*dt*(roll?.45:1)*(1+mates*.7)*(a.player?.5:q.player?.55*(this.dmg||1):1.15),'leopard');if(q.dead)continue;
      const N=need(q);
      if(!q.player){q.struggle+=dt*(1.0+(q.energy/100)*1.1)*(q.scale+.15)*(a.player?1.45:.9)/(1+mates*.8);
        if(a.player&&(f.sT-=dt)<0){f.sT=.9+f.r()*1.2;f.kick=1;q.struggle+=.7;this.emit('buck',{a:q})}} // добыча рвётся рывками
      else{q.struggle=Math.max(0,q.struggle-dt*COMBAT.grabDecay);
        if(!a.player&&!roll&&(f.sT-=dt)<0){f.sT=1.2+f.r()*1.1;f.surge=1;q.struggle=Math.max(0,q.struggle-1.2);this.emit('surge',{a,q})}} // барс перехватывает
      if(q.struggle>=N&&f.T>.55)this.breakFree(q)}
    for(const a of this.animals)if(a.spin&&!a.net){const s=a.spin;s.t+=dt;s.ang+=s.w*dt;if(a.ground){a.limp=.3;s.w=damp(s.w,clamp(a.speed/.36,3.2,12),6,dt);if(s.ang>Math.PI*2*Math.max(1,Math.ceil(s.min))||s.t>2.4){a.spin=null;a.limp=0}}else{a.limp=.3;s.min=(s.ang-.6)/(Math.PI*2)}}},
  release(F){for(const x of[F.a,F.q])if(x.fg===F){x.fg=null;const h=this.hf.height(x.pos.x,x.pos.z);if(!x.net){x.pos.y=Math.max(h,x.pos.y);x.ground=x.pos.y<h+.3;if(x.ground)x.pos.y=h;x.vyS=0}}},
  wrestle(F,dt){const{a,q,c,v,n}=F,hf=this.hf,g=WORLD.gravity;F.t+=dt;F.T+=dt;F.kick=Math.max(0,F.kick-dt*4.5);F.surge=Math.max(0,(F.surge||0)-dt*3);F.hit-=dt;F.lift=damp(F.lift,clamp((q.struggle||0)/need(q)),6,dt);
    const sc=big(q);
    if(q.net){const s=Math.hypot(q.vel.x,q.vel.z);c.x=q.pos.x;c.z=q.pos.z;c.y=q.pos.y+.46;F.v={x:q.vel.x,y:0,z:q.vel.z};if(s>1.4&&F.t<6){F.kx=q.vel.z/s;F.kz=-q.vel.x/s}const roll=F.T<.7||s>1.2;F.w=damp(F.w,s/.46,7,dt);if(F.ph=='roll'&&!roll&&Math.cos(F.ang)>.1)F.ph='pin';if(roll)F.ph='roll';if(F.ph=='roll')F.ang+=Math.max(F.w,3.4)*dt}
    else if(F.ph=='roll'){
      v.y-=g*dt;c.x+=v.x*dt;c.y+=v.y*dt;c.z+=v.z*dt;const b=hf.half-WORLD.border*.35;for(const k of['x','z'])if(Math.abs(c[k])>b){c[k]=Math.sign(c[k])*b;v[k]=0}
      const T=hf.treeAt&&hf.treeAt(c.x,c.z);if(T&&c.y<T.y+3){const dx=c.x-T.x,dz=c.z-T.z,d=Math.hypot(dx,dz)||1,m=T.r+.45;if(d<m){const vn=-(v.x*dx+v.z*dz)/d;c.x=T.x+dx/d*m;c.z=T.z+dz/d*m;if(vn>0){v.x+=dx/d*vn*1.3;v.z+=dz/d*vn*1.3;if(vn>3){this.emit('thump',{a:q,v:vn*1.4,tree:1});q.hurt(vn*.8,'leopard');a.hurt(vn*.6,'fall')}}}}
      const h=hf.height(c.x,c.z),al=Math.abs(Math.cos(F.yaw-Math.atan2(-F.kz,F.kx))),R=(.42+.06*Math.cos(2*F.ang)*(1-al)+.30*al*Math.abs(Math.sin(F.ang)))*lerp(1,sc,.5);F.on=Math.max(0,F.on-dt);
      if(c.y<h+R){hf.normal(c.x,c.z,.6,n);const vn=v.x*n.x+v.y*n.y+v.z*n.z;c.y=h+R;
        if(vn<0){const e=vn<-4?1.24:1;v.x-=n.x*vn*e;v.y-=n.y*vn*e;v.z-=n.z*vn*e;if(vn<-2.4&&F.hit<0){F.hit=.18;this.emit('thump',{a:q,v:-vn})}if(vn<-13){q.hurt((-vn-13)*5,'fall');a.hurt((-vn-13)*4,'fall')}}
        F.on=.12;const s=Math.hypot(v.x,v.y,v.z),mu=(.46+.36*F.t)*g*n.y*dt;if(s>1e-3){const k=Math.max(0,1-mu/s);v.x*=k;v.y*=k;v.z*=k}
        const vh=Math.hypot(v.x,v.z);if(vh>.8){const kx=v.z/vh,kz=-v.x/vh,e=1-Math.exp(-5*dt);F.kx=lerp(F.kx,kx,e);F.kz=lerp(F.kz,kz,e);const l=Math.hypot(F.kx,F.kz)||1;F.kx/=l;F.kz/=l}
        F.w=damp(F.w,clamp(vh/.45,5.2,13),8,dt);
        {const y=Math.atan2(-F.kz,F.kx),t=y+F.side*1.45,e=wrapA(t-F.yaw);F.yaw=wrapA(F.yaw+clamp(e,-2.6*dt,2.6*dt))} // на земле туши разворачивает поперёк хода, дальше катятся боком, как бревно
        if(F.t>.5&&vh<2.1&&F.ang>4.9&&Math.cos(F.ang)>.1){F.ph='pin';F.t=0;F.p0=[c.x,c.y,c.z];this.emit('pin',{a,q})}}
      F.ang+=F.w*dt}
    else{ // прижал к земле
      hf.normal(c.x,c.z,.7,n);const ax=g*n.y*n.x,az=g*n.y*n.z,al=Math.hypot(ax,az),mu=(.86+.1*F.lift)*g*n.y*n.y;let s=Math.hypot(v.x,v.z);
      if(s>.05||al>mu){v.x+=ax*dt;v.z+=az*dt;s=Math.hypot(v.x,v.z);const k=Math.max(0,1-mu*dt/(s||1));v.x*=k;v.z*=k}else v.x=v.z=0;
      c.x+=v.x*dt;c.z+=v.z*dt;if(Math.hypot(v.x,v.z)>3.1){F.ph='roll';F.t=.25;F.ang=0;F.w=4;v.y=.6;this.emit('thump',{a:q,v:4})}
      F.yaw=wrapA(F.yaw+(Math.sin(F.T*6.1)*.35+F.kick*1.1*F.side)*dt);c.y=damp(c.y,hf.height(c.x,c.z)+lerp(.25,.60,ss(.15,1,F.lift))*sc+F.kick*.05,14,dt)}
    F.pb=damp(F.pb,F.ph=='pin'?1:0,F.ph=='pin'?9:16,dt);
    // места зверей: пока катятся — друг над другом вокруг общей точки, потом барс у загривка
    const u=Math.sin(F.ang),uy=Math.cos(F.ang),dx=-F.kz,dz=F.kx,pb=F.pb,qs=-.19*sc,as=.27;
    F.qc={x:c.x+dx*u*qs*(1-pb),y:c.y+uy*qs*(1-pb),z:c.z+dz*u*qs*(1-pb)};
    const fx=Math.sin(F.yaw),fz=Math.cos(F.yaw),sx=-Math.cos(F.yaw)*F.side,sz=Math.sin(F.yaw)*F.side,o=lerp(.60,.50,F.lift)*lerp(1,sc,.6),f=.30*sc;
    F.sx=sx;F.sz=sz;F.ayaw=Math.atan2(-sx+fx*.30,-sz+fz*.30);
    const px=c.x+sx*o+fx*f,pz=c.z+sz*o+fz*f;F.ac={x:lerp(c.x+dx*u*as,px,pb),y:0,z:lerp(c.z+dz*u*as,pz,pb)};F.ac.y=lerp(c.y+uy*as,hf.height(F.ac.x,F.ac.z)+.46,pb);
    const put=(x,p,yaw)=>{const h=hf.height(p.x,p.z);x.pos.x=p.x;x.pos.z=p.z;x.pos.y=F.ph=='pin'?h:Math.max(h,p.y-.5);x.ground=x.pos.y<h+.35;if(x.ground)x.pos.y=h;x.vel.x=F.v.x;x.vel.y=x.ground?0:v.y;x.vel.z=F.v.z;x.speed=Math.hypot(F.v.x,F.v.z);x.want.speed=0;x.yaw=yaw;x.turn=x.lean=0;x.slide=0;x.face=null;hf.normal(p.x,p.z,.45,x.n);if((x.surfT-=dt)<=0){x.surf=hf.surface(p.x,p.z);x.surfT=.12}};
    if(!q.net)put(q,F.qc,F.yaw);else F.yaw=q.yaw;put(a,F.ac,dampA(a.yaw,F.ph=='pin'?F.ayaw:F.yaw,10,dt))},
  // вырвался: задние ноги выталкивают барса, импульс делится по массам
  breakFree(q){const a=q.held;if(!a)return;const F=q.fg;q.held=null;a.grab=null;if(F)this.release(F);this.fling(a,q);const an=Math.atan2(a.pos.x-q.pos.x,a.pos.z-q.pos.z);
    q.vel.x=-Math.sin(an)*4.2;q.vel.z=-Math.cos(an)*4.2;q.energy=Math.max(q.energy,q.player?55:30);q.exhaust=false;q.rush=2.2;this.emit('free',{a:q,by:a});if(q===this.player)this.stats.escapes++},
  fling(a,q){const an=Math.atan2(a.pos.x-q.pos.x,a.pos.z-q.pos.z),dx=Math.sin(an),dz=Math.cos(an);a.vel.x=dx*6.4;a.vel.z=dz*6.4;a.vel.y=3.6;a.pos.y=Math.max(a.pos.y,this.hf.height(a.pos.x,a.pos.z)+.05);a.ground=false;a.airT=0;a.fg=null;a.spin={kx:dz,kz:-dx,ang:0,w:7.5,t:0,min:1};
    a.stun=q.player?2.8:1.6;if(!a.player){a.state='rest';a.t=0;a.rest=q.player?45:12}},
  tap(q){const F=q.fg;if(!q.held)return;q.struggle+=lerp(.85,1.1,clamp(q.energy/60));if(F)F.kick=1;q.shake=.6;this.emit('struggle',{a:q})},
  bite(a){ // действие игрока-барса: держит — вгрызается, свободен — бросается
    if(a.grab){const q=a.grab;if(q.net)this.net.send('bite',q,a);else{q.hurt(COMBAT.biteTap*(a.pow||1),'leopard');q.struggle=Math.max(0,q.struggle-.42)}if(a.fg)a.fg.surge=1;a.attack=.6;this.emit('bite',{a});return true}
    if(a.cd>0||a.stun>0)return false;a.cd=.45;a.attack=1;this.emit('swing',{a});const fx=Math.sin(a.yaw),fz=Math.cos(a.yaw);
    for(const q of this.near(a,2.3)){const dx=q.pos.x-a.pos.x,dz=q.pos.z-a.pos.z,d=Math.hypot(dx,dz)||1;if(q.dead||q.pack===a||(dx*fx+dz*fz)/d<.2||Math.abs(q.pos.y-a.pos.y)>1.6)continue;
      if(q.kind=='ibex')return this.seize(a,q);q.hurt(16*(a.pow||1),'rival');q.stun=.5;if(!q.player){q.state='flee';q.t=0}this.emit('hit',{a:q,by:a});return true}
    if(a.player&&a.ground&&!a.sky&&a.energy>COMBAT.leapCost*.5){const q=this.leapTarget(a);if(q)return this.leap(a,q)}return false},
  // бросок на добычу: с нескольких шагов барс летит по дуге туда, где козерог окажется через мгновение, и хватает его на лету
  leapTarget(a){const fx=Math.sin(a.yaw),fz=Math.cos(a.yaw);let b=1e9,t=null;for(const q of this.near(a,COMBAT.leapRange)){if(q.kind!='ibex'||q.dead||q.held||q.pack===a)continue;
      const dx=q.pos.x-a.pos.x,dz=q.pos.z-a.pos.z,d=Math.hypot(dx,dz)||1,c=(dx*fx+dz*fz)/d;if(c<.45||Math.abs(q.pos.y-a.pos.y)>6)continue;const s=d*(1.7-c);if(s<b){b=s;t=q}}return t},
  leap(a,q){const g=WORLD.gravity,d=Math.hypot(q.pos.x-a.pos.x,q.pos.z-a.pos.z),T=clamp(d/COMBAT.leapSpeed,.34,.8),px=q.pos.x+q.vel.x*T*.9,pz=q.pos.z+q.vel.z*T*.9,py=this.hf.height(px,pz)+.45;
    a.energy=Math.max(0,a.energy-COMBAT.leapCost);a.cd=COMBAT.leapCd;a.yaw=Math.atan2(px-a.pos.x,pz-a.pos.z);a.vel.x=(px-a.pos.x)/T;a.vel.z=(pz-a.pos.z)/T;a.vel.y=clamp((py-a.pos.y)/T+.5*g*T,2.6,12);
    a.ground=false;a.pos.y+=.05;a.airT=0;a.coyote=0;a.slide=0;a.reach=T+.35;a.pawCd=Math.max(a.pawCd||0,.5);a.attack=1;a.roar=.6;a.eat=false;a.leapQ=q;a.events.push({t:'jump'});this.emit('pounce',{a,q});return true},
};
