// Живой мир без графики: чувства, стадо, охота, схватки, корм, погода, опасности.
import {Body} from './animals/body.js';
import {WORLD,SPECIES,COMBAT,AI} from './config.js';
const FEAST_RATE=2.6; // игрок ест тушу дольше: рядом успевает собраться стая
import {packMethods} from './pack.js';import {grappleMethods} from './grapple.js';import {feastMethods} from './feast.js';import {skyMethods} from './sky.js';
import {clamp,lerp,ss,wrapA,rng,range,DEG} from './util.js';
const D=(a,b)=>Math.hypot(a.pos.x-b.pos.x,a.pos.z-b.pos.z);
const D3=(a,b)=>Math.hypot(a.pos.x-b.pos.x,a.pos.y-b.pos.y,a.pos.z-b.pos.z);
const HEADINGS=[0,.35,-.35,.75,-.75,1.25,-1.25,1.9,-1.9];
export class Animal extends Body{
  constructor(sim,kind,x,z,o={}){
    super(kind,sim.hf,x,z,o.yaw||0);Object.assign(this,{sim,id:sim.nid++,player:false,state:kind=='ibex'?'graze':'patrol',t:0,aware:new Map(),look:null,eat:false,lie:false,attack:0,jaw:0,alarm:0,pant:0,ears:0,stun:0,grab:null,held:null,scale:1,cd:0,goal:null,steerT:0,steerA:0,meat:kind=='ibex'?100:0},o);
    this.r=rng(this.id*7919+sim.seed);
  }
  go(x,z,speed){const a=Math.atan2(x-this.pos.x,z-this.pos.z);this.steer(a,speed)}
  // выбирает проходимое направление рядом с желаемым — обходит стены и пропасти
  steer(a,speed){
    if((this.steerT-=this.dt)<=0){this.steerT=.16+this.r()*.08;
      const hf=this.hf,p=this.pos,s=this.s,L=speed>s.trot*1.3?6.5:3.2;let best=1e9,ba=a;const lim=Math.tan((s.hold-4)*DEG),y0=hf.height(p.x,p.z);
      for(const o of HEADINGS){const h=a+o*(this.id&1?1:-1),sx=Math.sin(h),cz=Math.cos(h);const y1=hf.height(p.x+sx*L*.4,p.z+cz*L*.4),y2=hf.height(p.x+sx*L,p.z+cz*L);
        const g1=(y1-y0)/(L*.4),g2=(y2-y1)/(L*.6),up=Math.max(g1,g2,0),dn=Math.max(-g1,-g2,0);
        let c=Math.abs(o)*1.0+Math.abs(wrapA(h-this.steerA))*.18+(up>lim?9+up:up*.30)+(dn>lim*(this.kind=='ibex'?1.25:.95)?7+dn:dn*.12);
        if(Math.abs(p.x+sx*L)>hf.half-WORLD.border||Math.abs(p.z+cz*L)>hf.half-WORLD.border)c+=12;
        for(const q of this.sim.near(this,3))if(q!==this.quarry&&!q.dead){const dx=q.pos.x-p.x,dz=q.pos.z-p.z,d=Math.hypot(dx,dz)||1;if((dx*sx+dz*cz)/d>.6)c+=1.4*(1-d/3)}
        if(c<best){best=c;ba=h}}
      this.steerA=ba;this.steerC=best}
    this.want.x=Math.sin(this.steerA);this.want.z=Math.cos(this.steerA);this.want.speed=speed;
  }
  stop(){this.want.speed=0}
  lookAt(o){const dx=o.pos.x-this.pos.x,dz=o.pos.z-this.pos.z,dy=o.pos.y+.6-this.pos.y-this.s.eye;this.look={yaw:Math.atan2(dx,dz),pitch:Math.atan2(dy,Math.hypot(dx,dz))}}
}
// Насколько ясно prey чувствует pred: 0 — никак, 1+ — мгновенно
export function sense(sim,a,b){
  const d=D3(a,b);if(d>320)return 0;let s=0;const S=a.s;
  const yaw=a.look?a.look.yaw:a.yaw,ang=Math.abs(wrapA(Math.atan2(b.pos.x-a.pos.x,b.pos.z-a.pos.z)-yaw))/DEG*2;
  const spd=b.speed||0,mov=.22+ss(.4,7,spd)*1.0;
  if(ang<S.seeFov&&!(a.eat&&!a.look&&ang>200)){
    let rg=S.see*(b.crouch?(spd<.2?COMBAT.stalkSee[0]:COMBAT.stalkSee[1]):.45+.55*ss(.2,5,spd));rg*=(1-.62*sim.night-.6*sim.storm)*(b.stealth||1);if(a.eat)rg*=.55;if(ang<90)rg*=1.15;
    if(d<rg&&sim.hf.visible(a.pos.x,a.pos.y+S.eye*(a.eat?.5:1),a.pos.z,b.pos.x,b.pos.y+(b.crouch?.4:.75),b.pos.z))s+=(1-d/rg)*1.5*mov+.12*(1-d/rg)}
  s+=Math.max(0,(b.noise||0)*62*S.hear*(1-.45*sim.storm)-d)/62;                       // слух
  const wx=(a.pos.x-b.pos.x)/(d||1),wz=(a.pos.z-b.pos.z)/(d||1),up=wx*sim.wind.x+wz*sim.wind.z;      // запах несёт по ветру
  if(up>.35)s+=Math.max(0,1-d/(95*S.smell))*(up-.35)*.75;
  return s;
}
export class Sim{
  constructor(hf,o={}){
    this.hf=hf;this.seed=o.seed||1;this.r=rng(this.seed*31+7);this.nid=1;this.animals=[];this.herds=[];this.events=[];this.hour=o.hour??WORLD.startHour;this.day=1;this.time=0;
    this.storm=0;this.night=0;this.wind={x:.8,z:.6,v:4};this.windA=this.r()*6;this.weatherT=150+this.r()*120;this.stormOn=false;this.rockT=70;this.rocksFall=[];this.player=null;this.pressure=0;
    this.stats={eaten:0,jumps:0,escapes:0,kills:0,salt:0,dist:0,summit:0,time:0};
    this.placeFood();
  }
  emit(t,o={}){this.events.push({t,...o})}
  near(a,r){return this.animals.filter(b=>b!==a&&D(a,b)<r)}
  spot(test,tries=400,cx=0,cz=0,rad=null){const R=rad??this.hf.half-WORLD.border-60;for(let i=0;i<tries;i++){const x=clamp(cx+(this.r()*2-1)*R,-this.hf.half+170,this.hf.half-170),z=clamp(cz+(this.r()*2-1)*R,-this.hf.half+170,this.hf.half-170);const y=this.hf.base(x,z),n=this.hf.normal(x,z,2);if(test(x,y,z,n.y))return{x,y,z}}return{x:cx,z:cz,y:this.hf.base(cx,cz)}}
  placeFood(){
    this.food=[];this.salt=[];
    this.hf.snow=WORLD.snowBase; // одинаково у всех, кто играет вместе, в любое время года
    for(let i=0;i<WORLD.foodPatches;i++){const hi=this.r()<.3;const p=this.spot((x,y,z,n)=>hi?y>330&&y<760&&n>.72:n>.80&&this.hf.surface(x,z).kind=='grass',60);this.food.push({x:p.x,z:p.z,y:this.hf.ground(p.x,p.z),amt:1,rich:hi?1.5:1})}
    for(let i=0;i<WORLD.saltLicks;i++){const p=this.spot((x,y,z,n)=>y>260&&y<800&&n>.62&&n<.88&&this.salt.every(s=>Math.hypot(s.x-x,s.z-z)>420),900);this.salt.push({x:p.x,z:p.z,y:this.hf.ground(p.x,p.z),done:false})}
  }
  spawnHerd(cx,cz,n,rad=20){const h={id:this.herds.length,m:[],state:'calm',threat:null,t:0,goal:null,calmT:0};this.herds.push(h);
    for(let i=0;i<n;i++){const p=this.spot((x,y,z,q)=>q>.74,80,cx,cz,rad);const a=new Animal(this,'ibex',p.x,p.z,{herd:h,yaw:this.r()*6,scale:i==0?1.06:i<n*.45?.80+this.r()*.1:i>n-2?.58:.92+this.r()*.12});a.maleish=a.scale>.9;h.m.push(a);this.animals.push(a)}return h}
  spawnLeopard(x,z){const a=new Animal(this,'leopard',x,z,{yaw:this.r()*6,rest:range(this.r,[5,30]),home:{x,z}});this.animals.push(a);return a}
  populate(kind){
    const st=this.spot((x,y,z,n)=>n>.88&&y>180&&y<430&&Math.abs(x)<this.hf.half*.6&&Math.abs(z)<this.hf.half*.6&&this.hf.surface(x,z).kind=='grass',4000);
    const pl=this.player=new Animal(this,kind,st.x,st.z,{player:true});this.animals.push(pl);
    if(kind=='ibex'){const h=this.spawnHerd(st.x+10,st.z+10,6,16);pl.herd=h;h.m.push(pl)}
    for(let i=0;i<WORLD.herds;i++){const p=this.spot((x,y,z,n)=>n>.8&&y>170&&y<520&&Math.hypot(x-st.x,z-st.z)>(kind!='ibex'&&i==0?110:260)&&Math.hypot(x-st.x,z-st.z)<(kind!='ibex'&&i==0?260:2600),2000);this.spawnHerd(p.x,p.z,Math.round(range(this.r,WORLD.herdSize)))}
    for(let i=0;i<WORLD.leopards;i++){const p=this.spot((x,y,z,n)=>n>.6&&y>280&&Math.hypot(x-st.x,z-st.z)>(kind=='ibex'&&i==0?230:450)&&Math.hypot(x-st.x,z-st.z)<(kind=='ibex'&&i==0?380:2600),2000);this.spawnLeopard(p.x,p.z)}
    if(kind=='leopard')this.spawnPack(pl);
    else{const w=this.animals.filter(a=>a.kind=='leopard');if(w.length>3){this.spawnPack(w[w.length-1],1);w[w.length-1].duo=true}} // где-то в горах ходит пара барсов
    return pl;
  }
  step(dt){
    this.time+=dt;this.stats.time+=dt;this.hour+=dt*24/(WORLD.dayMinutes*60);if(this.hour>=24){this.hour-=24;this.day++;if(!this.guest){this.emit('day',{day:this.day});this.newDay()}}
    const e=Math.sin((this.hour-6)/12*Math.PI)*.88;this.night=ss(.03,-.12,e);
    // ветер и погода
    this.windA+=Math.sin(this.time*.013)*.012*dt;this.wind.v=lerp(3.5,13,this.storm)*(1+.25*Math.sin(this.time*.7));this.wind.x=Math.cos(this.windA);this.wind.z=Math.sin(this.windA);
    if(!this.guest&&(this.weatherT-=dt)<=0){this.stormOn=!this.stormOn;this.weatherT=this.stormOn?55+this.r()*50:170+this.r()*200;this.emit(this.stormOn?'storm':'clear')}
    this.storm=lerp(this.storm,this.stormOn?1:0,1-Math.exp(-dt*.11));
    if(!this.guest)for(const h of this.herds)this.herdThink(h,dt);
    for(const a of this.animals){a.dt=dt;a.t+=dt;a.cd-=dt;a.attack=Math.max(0,a.attack-dt*3.6);a.jaw=lerp(a.jaw,a.grab||a.roar>0?1:0,1-Math.exp(-dt*9));a.roar=(a.roar||0)-dt;a.stun-=dt;a.pant=lerp(a.pant,a.energy<35||a.speed>a.s.run*.9?1:0,1-Math.exp(-dt*.8));
      if(a.net){this.net.puppet(a,dt);for(const v of a.events.splice(0))this.events.push({...v,a});if(a.dead)a.deadT=(a.deadT||0)+dt;continue} // зверь другого игрока или ведущего
      if(!a.dead&&!a.player){if(a.held||a.stun>0)a.stop();else a.kind=='ibex'?this.ibex(a,dt):this.leo(a,dt)}
      if(a.fg&&!a.dead){this.stats.dist+=a===this.player?a.speed*dt:0;for(const v of a.events.splice(0)){if(v.t=='die')this.onDeath(a,v.why);this.events.push({...v,a})}continue} // сцепились: движением пары управляет js/grapple.js
      if(a.ram)this.ramStep(a,dt);
      if(a.rush>0)a.rush-=dt;a.boost=a.rush>0?1.14:1;
      if(a.eat){a.stop()}
      const x=a.pos.x,z=a.pos.z;
      const far=this.player&&!a.player&&D(a,this.player)>260;
      if(!far||(a.skip=!a.skip)){a.wet=this.storm*.8;a.sky?this.flyStep(a,dt):a.step(far?dt*2:dt)}
      if(a===this.player)this.stats.dist+=Math.hypot(a.pos.x-x,a.pos.z-z);
      for(const v of a.events.splice(0)){if(v.t=='die')this.onDeath(a,v.why);this.events.push({...v,a})}
      if(a.dead)a.deadT=(a.deadT||0)+dt;
    }
    if(!this.guest)this.packTick(dt);this.grapples(dt);this.feastTick(dt);this.rockfall(dt);this.danger(dt);
    for(const f of this.food)if(f.amt<1)f.amt=Math.min(1,f.amt+dt/(260+340*(this.winter||0)));
    if(this.animals.some(a=>a.dead&&a.deadT>240&&!a.player&&!a.net))this.animals=this.animals.filter(a=>!(a.dead&&a.deadT>240&&!a.player&&!a.net&&(a.gone=true)));
  }
  onDeath(a,why){a.lie=a.eat=false;a.state='dead';this.fall(a,why);if(a.sky)this.fold(a);if(a.held){a.held.grab=null;a.held=null}if(a.grab){a.grab.held=null;a.grab=null}if(a.herd)this.scare(a.herd,a.killer||a,1);this.emit('dead',{a,why,killer:a.killer})}
  newDay(){ // стада восполняются вдали от игрока
    const p=this.player;for(const h of this.herds){h.m=h.m.filter(a=>!a.dead&&!a.gone);const q=h.m.find(a=>!a.player);if(h.m.length<4&&(!q||D(q,p)>150)){const c=q||{pos:this.spot((x,y,z,n)=>n>.8&&y>170&&y<520&&Math.hypot(x-p.pos.x,z-p.pos.z)>250,800)};for(let i=0;i<3;i++){const s=this.spot((x,y,z,n)=>n>.74,60,c.pos?c.pos.x:c.x,c.pos?c.pos.z:c.z,18);const a=new Animal(this,'ibex',s.x,s.z,{herd:h,scale:.75+this.r()*.35});h.m.push(a);this.animals.push(a)}}}
  }
  // ---------- СТАДО ----------
  scare(h,who,k=1){if(this.guest)return;if(h.state!='flee'){const S=h.state=='calm'?AI.startleCalm:AI.startleAlert;for(const a of h.m)a.startle=range(this.r,S);h.state='flee';h.t=0;h.goal=null;this.emit('alarm',{a:h.m.find(a=>!a.dead&&!a.player)||h.m[0]})}h.threat=who;h.calmT=0}
  herdThink(h,dt){
    h.t+=dt;const al=h.m.filter(a=>!a.dead&&!a.gone);if(!al.length)return;h.c={x:0,z:0};for(const a of al){h.c.x+=a.pos.x/al.length;h.c.z+=a.pos.z/al.length}
    const npc=al.filter(a=>!a.player);h.lead=npc.find(a=>!a.held);if(!h.lead)return;
    if((h.tk=(h.tk||0)-dt)<=0){h.tk=.25;let top=0,who=null;
      for(const L of this.animals)if(L.kind!='ibex'&&!L.dead&&Math.hypot(L.pos.x-h.c.x,L.pos.z-h.c.z)<330){
        for(const a of npc){const s=sense(this,a,L);let w=a.aware.get(L.id)||0;w=clamp(w+(s>.02?s*.62:-.045)*.25*2,0,1.3);a.aware.set(L.id,w);if(w>top){top=w;who=L}
          // дистанция бегства: быстрый и прямой подход пугает сильнее
          if(w>.45){const d=D(a,L),cl=L.speed>5?AI.flightRun:L.crouch?AI.flightStalk:AI.flightWalk;const dir=Math.abs(wrapA(Math.atan2(a.pos.x-L.pos.x,a.pos.z-L.pos.z)-L.yaw))<.7?1.2:.75;if(d<cl*dir||(w>=1.2&&d<cl*1.5)){this.scare(h,L)}}}}
      if(h.state=='calm'&&top>.38){h.state='alert';h.t=0;h.threat=who;h.dur=range(this.r,AI.alertSeconds);this.emit('snort',{a:h.lead})}
      if(h.state=='alert'){if(top>.38)h.threat=who||h.threat;if(h.t>h.dur&&top<.3)h.state='calm';else if(h.t>h.dur*2.2&&h.threat&&!h.threat.player&&D(h.lead,h.threat)>120)h.state='calm'}
      if(h.state=='flee'){const T=h.threat,d=T&&!T.dead?Math.hypot(T.pos.x-h.c.x,T.pos.z-h.c.z):999;h.calmT=d>130?h.calmT+.25:0;if(h.calmT>7||h.t>45&&d>80){h.state='alert';h.t=0;h.dur=7;h.goal=null;for(const a of npc)a.aware.clear();if(al.some(a=>a.player))this.emit('regroup')}}
    }
    if(h.state=='flee'&&(!h.goal||h.t>h.goalT))this.pickEscape(h);
    if(h.state=='calm'&&(!h.goal||h.t>h.goalT)){ // переход на новое пастбище; ночью — выше, на скалы
      const hi=this.night>.5;const p=this.spot((x,y,z,n)=>hi?n>.6&&n<.85&&y>this.hf.base(h.c.x,h.c.z)+15:n>.80&&y>140&&y<560,60,h.c.x,h.c.z,90);h.goal=p;h.goalT=h.t+35+this.r()*50}
  }
  pickEscape(h){ // «спасительный рельеф»: вверх и на кручу, где барсу труднее
    const T=h.threat||{pos:h.c},ax=h.c.x-T.pos.x,az=h.c.z-T.pos.z,al=Math.hypot(ax,az)||1,y0=this.hf.base(h.c.x,h.c.z);let b=-1e9,g=null;
    for(let i=0;i<34;i++){const a=this.r()*6.283,d=55+this.r()*95,x=h.c.x+Math.sin(a)*d,z=h.c.z+Math.cos(a)*d;if(Math.abs(x)>this.hf.half-190||Math.abs(z)>this.hf.half-190)continue;const y=this.hf.base(x,z),n=this.hf.normal(x,z,3).y,st=Math.acos(n)/DEG;
      const s=(Math.sin(a)*ax+Math.cos(a)*az)/al*70+clamp(y-y0,-30,60)*.75-Math.abs(st-50)*.9;if(s>b){b=s;g={x,z,y}}}
    h.goal=g||{x:h.c.x+ax,z:h.c.z+az};h.goalT=h.t+8;
  }
  ibex(a,dt){
    const h=a.herd,S=a.s,T=h.threat;if(!h.goal)h.goal={x:a.pos.x,z:a.pos.z};a.crouch=false;a.alarm=h.state=='alert'?1:0;a.ears=h.state=='alert'?.0:.1;const kid=a.scale<.65;
    if(h.boss&&this.herdOrder(a,h,dt))return;
    if(h.state=='flee'&&T){
      if(a.startle>0){a.startle-=dt;a.eat=a.lie=false;a.stop();a.lookAt(T);return} // мгновение испуга перед рывком
      a.eat=a.lie=false;a.look=null;const d=D(a,T);const run=a.exhaust?S.trot*1.6:d<38?S.sprint:S.run;
      let gx=h.goal.x+Math.sin(a.id*2.4)*7,gz=h.goal.z+Math.cos(a.id*2.4)*7;const gd=Math.hypot(gx-a.pos.x,gz-a.pos.z);
      if(d<16&&T.kind=='leopard'){ // резкие зигзаги перед самым броском
        const aw=Math.atan2(a.pos.x-T.pos.x,a.pos.z-T.pos.z);if(!(a.jt>0)){a.jt=.7+a.r()*.7;a.jd=(a.r()<.5?-1:1)*(.5+a.r()*.5)}a.jt-=dt;a.steer(aw+a.jd,S.sprint);if(d<5.5&&a.ground&&a.r()<dt*2.6)a.jump()}
      else if(gd>5)a.go(gx,gz,run*(kid?.94:1));
      else{a.stop();a.lookAt(T);a.face=a.look.yaw}
      if(a.ground&&a.speed>6&&a.steerC>1.7&&a.r()<dt*2.4)a.jump();
      // взрослый самец, загнанный в угол, бьёт рогами
      if(a.maleish&&T.kind=='leopard'&&d<COMBAT.headbuttRange+.3&&a.speed<2.5&&a.cd<0)this.headbutt(a);
      return}
    if(h.state=='alert'&&T){a.eat=a.lie=false;a.stop();a.lookAt(T);if(a.t>1.2)a.face=a.look.yaw;
      if(T.player&&a.r()<dt*.05)this.emit('snort',{a});return}
    // спокойно: пасётся, время от времени поднимает голову и осматривается; кто-то всегда на страже
    a.face=null;a.ph=(a.ph??a.r()*9)-dt;const lead=a===h.lead,gd=Math.hypot(h.goal.x-a.pos.x,h.goal.z-a.pos.z),cd=Math.hypot(h.c.x-a.pos.x,h.c.z-a.pos.z);
    if(a.ph<=0){const r=a.r();const m=a.mode;
      if(cd>17||gd>32&&r<.55){a.mode='move';a.ph=3+a.r()*6;const o=a.id*2.1,q=5+a.r()*9;a.goal={x:h.goal.x+Math.sin(o)*q,z:h.goal.z+Math.cos(o)*q}}
      else if(m!='scan'&&r<.42){a.mode='scan';a.ph=1.8+a.r()*3.2;a.scanY=a.yaw+(a.r()*2-1)*2.2}
      else if(this.night>.6&&r<.8||r>.965){a.mode='lie';a.ph=14+a.r()*20}
      else{a.mode='graze';a.ph=range(a.r,AI.scanEvery)}}
    a.lie=a.mode=='lie';a.eat=a.mode=='graze'&&a.speed<.3;
    if(a.mode=='move'){a.look=null;const g=a.goal;Math.hypot(g.x-a.pos.x,g.z-a.pos.z)>2.5?a.go(g.x,g.z,cd>30?S.trot:S.walk):(a.ph=0)}
    else{a.stop();if(a.mode=='scan'){a.look={yaw:a.scanY+Math.sin(a.t*.8)*.5,pitch:.05}}else a.look=null}
    if(kid&&a.mode!='lie'&&a.ground&&a.r()<dt*.05)a.jump();
  }
  headbutt(a){a.attack=1;a.cd=COMBAT.headbuttCd;this.emit('swing',{a});const fx=Math.sin(a.yaw),fz=Math.cos(a.yaw);let hit=false;
    for(const b of this.near(a,COMBAT.headbuttRange))if(b.kind=='leopard'&&!b.dead){const dx=b.pos.x-a.pos.x,dz=b.pos.z-a.pos.z,d=Math.hypot(dx,dz)||1;if((dx*fx+dz*fz)/d<.35)continue;
      const pw=(.7+.6*clamp(a.speed/a.s.run))*a.scale*(a.pow||1);if(b.net){this.net.send('horns',b,a,[Math.round(COMBAT.headbutt*pw),dx/d*6*pw,dz/d*6*pw]);if(b.grab){b.grab.held=null;b.grab=null}hit=true;this.emit('hit',{a:b,by:a});if(a===this.player)this.stats.escapes++;continue}
      b.hurt(COMBAT.headbutt*pw,'horns');b.vel.x+=dx/d*6*pw;b.vel.z+=dz/d*6*pw;b.vel.y=3.2;b.ground=false;b.stun=1.6;if(b.grab){b.grab.held=null;b.grab=null}if(!b.player){b.state='flee';b.t=0;b.rest=25+a.r()*20}hit=true;this.emit('hit',{a:b,by:a});if(a===this.player)this.stats.escapes++}
    return hit}
  // удар игрока: замах, рывок вперёд, рога бьют в конце рывка; кто под рогами — отлетает. Числа — COMBAT.ram*
  ram(a){if(a.cd>0||a.dead||a.held||a.stun>0)return false;a.attack=1;a.cd=COMBAT.ramCd;a.eat=false;a.energy=Math.max(0,a.energy-COMBAT.ramCost);let b=COMBAT.ramSeek,t=null;const fx=Math.sin(a.yaw),fz=Math.cos(a.yaw);
    for(const q of this.near(a,b)){if(q.kind!='leopard'||q.dead||q.sky)continue;const dx=q.pos.x-a.pos.x,dz=q.pos.z-a.pos.z,d=Math.hypot(dx,dz)||1;if((dx*fx+dz*fz)/d>.3&&d<b){b=d;t=q}}
    a.ram={t:0,q:t,go:false,hit:new Set()};this.emit('swing',{a});return true}
  ramStep(a,dt){const R=a.ram;if(!R)return;R.t+=dt;if(a.dead||a.held||R.t>.62){a.ram=null;return}
    if(R.q&&!R.q.dead&&R.t<.3)a.yaw=a.face=Math.atan2(R.q.pos.x-a.pos.x,R.q.pos.z-a.pos.z);
    if(R.t<COMBAT.ramWind)return;const fx=Math.sin(a.yaw),fz=Math.cos(a.yaw);
    if(!R.go){R.go=true;a.face=null;R.v=Math.min(COMBAT.ramMax,Math.max(COMBAT.ramLunge,a.speed+3.5))}
    if(a.ground&&!R.hit.size&&R.t<.40){a.vel.x=fx*R.v;a.vel.z=fz*R.v}
    if(R.t>.46)return;const pw=(.75+.75*clamp(R.v/COMBAT.ramMax))*a.scale*(a.pow||1);
    for(const b of this.near(a,COMBAT.headbuttRange+.25)){if(b.kind!='leopard'||b.dead||R.hit.has(b))continue;const dx=b.pos.x-a.pos.x,dz=b.pos.z-a.pos.z,d=Math.hypot(dx,dz)||1;if((dx*fx+dz*fz)/d<.3||Math.abs(b.pos.y-a.pos.y)>2)continue;
      R.hit.add(b);const n=COMBAT.ramDamage*pw,K=COMBAT.ramKick*pw;a.vel.x*=.25;a.vel.z*=.25;this.stats.escapes+=a===this.player?1:0;
      if(b.net){this.net.send('horns',b,a,[Math.round(n),fx*K,fz*K]);if(b.grab){b.grab.held=null;b.grab=null}}
      else{b.hurt(n,'horns');b.vel.x+=fx*K;b.vel.z+=fz*K;b.vel.y=4.6;b.ground=false;b.stun=2.2;b.spin={kx:fz,kz:-fx,ang:0,w:8,t:0,min:1};if(b.grab){b.grab.held=null;b.grab=null}if(!b.player){b.state='flee';b.t=0;b.rest=30+a.r()*25}}
      this.emit('hit',{a:b,by:a,ram:1})}}
  // ---------- БАРС ----------
  leo(a,dt){
    const S=a.s;a.face=null;let pl=this.player;if(this.net){let b=1e9;for(const q of this.animals)if(q.player&&q.kind=='leopard'&&!q.dead){const d=D(a,q);if(d<b){b=d;pl=q}}}
    const set=(s)=>{if(a.state!=s){a.state=s;a.t=0;a.lie=a.eat=a.crouch=false;a.look=null;a.steerT=0}};
    if(a.grab||a.spin)return;
    if(a.pack&&this.packOrder(a,dt))return;
    // боится другого барса-игрока вплотную, бережёт добычу
    if(pl&&pl.kind!='ibex'&&!pl.dead&&!a.pack&&!(a.truce>this.time)){const d=D(a,pl);if(d<26&&a.state!='flee'&&a.state!='rival'){set('rival');this.emit('growl',{a})}}
    switch(a.state){
      case'rest':a.lie=a.t>1.5;a.stop();if(a.r()<dt*.12)a.look={yaw:a.yaw+(a.r()*2-1)*1.6,pitch:-.12};if((a.rest-=dt)<0||a.food<25&&a.t>8)set('patrol');break;
      case'patrol':{ // обходит участок по гребням, высматривая сверху
        if(!a.goal||Math.hypot(a.goal.x-a.pos.x,a.goal.z-a.pos.z)<8||a.t>50){a.t=0;let b=-1e9;const near=this.pickQuarryHerd(a);
          for(let i=0;i<14;i++){const g=a.r()*6.283,d=50+a.r()*110,x=a.pos.x+Math.sin(g)*d,z=a.pos.z+Math.cos(g)*d;if(Math.abs(x)>this.hf.half-190||Math.abs(z)>this.hf.half-190)continue;let s=this.hf.base(x,z)*.12-Math.hypot(x-a.home.x,z-a.home.z)*.02;if(near)s-=Math.abs(Math.hypot(x-near.pos.x,z-near.pos.z)-75)*.28;if(s>b){b=s;a.goal={x,z}}}if(!a.goal)a.goal=a.home}
        a.go(a.goal.x,a.goal.z,S.walk*1.15);
        if((a.sc=(a.sc||0)-dt)<0){a.sc=.6;const q=this.pickQuarry(a);if(q){a.quarry=q;set('stalk');a.sp=null;this.emit('stalk',{a,q})}
          else{const c=this.carcass(a,120);if(c&&a.food<75){a.carc=c;set('toeat')}}}
        break}
      case'stalk':{const q=a.quarry;if(!q||q.dead||q.gone||D(a,q)>300||a.t>90){a.quarry=null;set('patrol');break}
        const d=D(a,q),seen=q.player?this.playerSees(a,d,q):(q.aware.get(a.id)||0);const looking=q.player?seen>.5:(q.look!=null||q.herd.state=='alert');
        if(!a.sp||a.spT<this.time){a.spT=this.time+5;a.sp=this.ambush(a,q)}
        // замирает, когда жертва поднимает голову; движется, когда она пасётся
        const freeze=looking&&d<95&&d>AI.leopardCharge*.8;a.crouch=d<115;
        const flee=!q.player&&q.herd.state=='flee';
        if(d<AI.leopardCharge*(a.pos.y>q.pos.y+3?1.35:1)||(flee&&d<42)||(q.player&&d<34&&(seen>.8||q.speed>6))){if(a.energy>40){set('charge');this.emit('charge',{a,q});break}}
        if(flee){a.quarry=null;set('patrol');a.rest=8;break}
        a.lookAt(q);
        if(freeze&&!(a.t%9>7)){a.stop();a.face=a.look.yaw}
        else{const g=d>38&&a.sp?a.sp:q.pos,gd=Math.hypot(g.x-a.pos.x,g.z-a.pos.z);a.go(gd>5?g.x:q.pos.x,gd>5?g.z:q.pos.z,d>115?S.trot*.9:S.crouch*(d>60?1.7:1.25))}
        break}
      case'charge':{const q=a.quarry;if(!q||q.dead||q.gone){set('patrol');break}
        const d=D(a,q);const tt=clamp(d/16,0,.9);const px=q.pos.x+q.vel.x*tt,pz=q.pos.z+q.vel.z*tt;a.look=null;a.go(px,pz,S.sprint);if(d<9)a.steerT=Math.min(a.steerT,.04);
        const dy=Math.abs(q.pos.y-a.pos.y);
        if(a.pack&&a.ground&&d<9&&d>3&&a.cd<0&&a.speed>7&&dy<4&&!q.held){this.leap(a,q);a.energy+=COMBAT.leapCost*.7;break} /* стая бросается по дуге, как вожак */
        if(a.ground&&d<6.2&&d>2.4&&a.cd<0&&a.speed>7&&dy<4){a.cd=1.3;a.jump();a.reach=.6;a.roar=.6;this.emit('pounce',{a,q})}
        if(d<COMBAT.biteRange*.85&&dy<1.5&&!q.held&&a.stun<0)this.seize(a,q);
        if(a.t>AI.leopardChaseMax*(a.pack?1.7:1)||a.exhaust||d>(a.pack?120:62)){this.emit('giveup',{a,q});if(q===this.player)this.stats.escapes++;a.rest=range(a.r,AI.leopardRest);set('rest')}
        break}
      case'flee':{let T=pl,b=1e9;for(const q of this.near(a,18))if(q.quarry===a){const d=D(a,q);if(d<b){b=d;T=q}}a.steer(Math.atan2(a.pos.x-T.pos.x,a.pos.z-T.pos.z),S.run);if(a.t>7)set('rest');break}
      case'toeat':{const c=a.carc;if(!c||c.gone||c.meat<=0){set('patrol');break}const g=this.seat(a,c),d=Math.hypot(g.x-a.pos.x,g.z-a.pos.z);if(d>.55&&a.t<25)a.go(g.x,g.z,d>9?S.run:d>3?S.trot:S.walk);else set('eat');break} // садится на своё место у туши
      case'eat':{const c=a.carc;if(!c||c.gone||c.meat<=0||a.food>=98&&!(a.feastT>this.time)){a.eat=false;a.rest=40;a.called=0;a.seatA=null;set('rest');break}a.eat=true;a.stop();a.face=Math.atan2(c.pos.x-a.pos.x,c.pos.z-a.pos.z);c.meat-=dt*1.1;a.food=Math.min(100,a.food+dt*2.6);break}
      case'rival':{const d=D(a,pl);a.lookAt(pl);a.crouch=true;a.stop();a.face=a.look.yaw;if(a.r()<dt*.35){a.roar=.8;this.emit('growl',{a})}
        if(d<2.1&&a.cd<0){a.cd=1.5;a.attack=1;pl.hurt(9,'rival');this.emit('hit',{a:pl,by:a})}
        if(a.t>7||a.hp<60||d>34)set('flee');break}
    }
  }
  pickQuarryHerd(a){let b=1e9,r=null;for(const h of this.herds){const m=h.lead;if(!m)continue;const d=D(a,m)-(h.m.includes(this.player)?160:0);if(d<b){b=d;r=m}}return r}
  pickQuarry(a){ // выбирает отбившихся, молодых и слабых; сытый не охотится
    if(a.food>88&&!(this.player&&this.player.kind=='ibex'&&this.pressure<.2))return null;let b=.0,r=null;
    for(const q of this.animals)if(q.kind=='ibex'&&!q.dead){const d=D(a,q);if(d>AI.leopardStalk)continue;const s=sense(this,a,q);if(s<.03&&d>40)continue;
      const lone=q.herd?clamp(Math.hypot(q.pos.x-q.herd.c?.x||0,q.pos.z-q.herd.c?.z||0)/30):1;let v=1-d/AI.leopardStalk+(q.scale<.65?.5:0)+lone*.45+(1-q.hp/100)*.6-(q.maleish?.15:0)+(q.player?.55:0);if(v>b){b=v;r=q}}
    return r}
  ambush(a,q){let b=-1e9,g=null;for(let i=0;i<20;i++){const t=a.r()*6.283,d=16+a.r()*16,x=q.pos.x+Math.sin(t)*d,z=q.pos.z+Math.cos(t)*d,y=this.hf.base(x,z);
      const vis=this.hf.visible(q.pos.x,q.pos.y+1,q.pos.z,x,y+.4,z),dw=(Math.sin(t)*this.wind.x+Math.cos(t)*this.wind.z);  // dw>0 — с подветренной стороны, запах уносит
      const s=(vis?0:22)+clamp(y-q.pos.y,-8,14)*1.6+dw*13-Math.hypot(x-a.pos.x,z-a.pos.z)*.10;if(s>b){b=s;g={x,z}}}return g}
  playerSees(a,d,p=this.player){const v=p===this.player?this.camDir:{x:Math.sin(p.camYaw||p.yaw),z:Math.cos(p.camYaw||p.yaw)};if(!v)return 0;const dx=a.pos.x-p.pos.x,dz=a.pos.z-p.pos.z,l=Math.hypot(dx,dz)||1;return(dx*v.x+dz*v.z)/l>.72&&this.hf.visible(p.pos.x,p.pos.y+1.3,p.pos.z,a.pos.x,a.pos.y+.5,a.pos.z)?1:0}
  carcass(a,r){let b=r,q=null;for(const c of this.animals)if(c.dead&&c.kind=='ibex'&&c.meat>0&&c!==a){const d=D(a,c);if(d<b){b=d;q=c}}return q}
  // ---------- СХВАТКА: js/grapple.js ----------
  whistle(a){ // тревожный свист: стадо срывается, а обнаруженный барс часто бросает затею
    if(a.cd>0)return;a.cd=2.5;this.emit('whistle',{a});if(this.net&&a===this.player)this.net.send('whistle',a,a);let sp=0;for(const L of this.animals)if(L.kind=='leopard'&&!L.dead){const d=D(a,L);if(d<120&&L.state=='stalk'&&(this.playerSees(L,d,a)||d<30)){sp++;if(this.r()<.65){L.state='rest';L.t=0;L.rest=18+this.r()*20;L.quarry=null}}if(d<150&&a.herd&&(L.state=='stalk'||L.state=='charge'))this.scare(a.herd,L)}
    if(a.herd&&a.herd.state=='calm'){a.herd.state='alert';a.herd.t=0;a.herd.dur=5;a.herd.threat=a.herd.threat||a}return sp}
  playerAuto(){const a=this.player;if(a.kind!='leopard'||a.grab||a.dead||a.ground||a.stun>0)return;if(this.pawHit(a))return; // касание в прыжке — захват; выброшенные лапы достают дальше
    for(const q of this.near(a,1.75))if(q.kind=='ibex'&&!q.dead&&Math.abs(q.pos.y+.4-a.pos.y)<1.5){this.seize(a,q);return}}
  // ---------- еда игрока ----------
  edible(a){
    if(a.kind!='ibex'){const c=this.carcass(a,2.4)||this.wild&&a===this.player&&this.wild.carcass(a,2.2);return c?{k:'meat',o:c,name:'Мясо'}:null}
    for(const s of this.salt)if(!s.done&&Math.hypot(s.x-a.pos.x,s.z-a.pos.z)<2.6)return{k:'salt',o:s,name:'Солонец'};
    for(const f of this.food)if(f.amt>.12&&Math.hypot(f.x-a.pos.x,f.z-a.pos.z)<2.4)return{k:'herb',o:f,name:'Сочные травы'};
    if(a.surf.grass>.45&&a.food<97)return{k:'grass',name:'Трава',dig:a.surf.snow>.5};return null}
  feed(a,dt){const e=this.edible(a);if(!e||a.speed>.8||!a.ground||a.held){a.eat=false;return null}a.eat=true;const f0=a.food;
    if(e.k=='grass'){a.food=Math.min(100,a.food+(e.dig?1.6:3.4)*dt); // зимой траву приходится откапывать копытом
     a.hp=Math.min(a.s.maxHp,a.hp+.8*dt)}
    if(e.k=='herb'){e.o.amt-=dt*.16;a.food=Math.min(100,a.food+11*e.o.rich*dt);a.hp=Math.min(a.s.maxHp,a.hp+5*dt);a.energy=Math.min(100,a.energy+9*dt)}
    if(e.k=='meat'){a.meal=e.o;if(a.kind=='leopard')this.share(a,e.o);e.o.meat-=dt*FEAST_RATE;a.food=Math.min(100,a.food+5*dt);a.hp=Math.min(a.s.maxHp,a.hp+6*dt);a.face=Math.atan2(e.o.pos.x-a.pos.x,e.o.pos.z-a.pos.z)}
    if(e.k=='salt'){a.saltT=(a.saltT||0)+dt;a.energy=100;if(a.saltT>2.6){a.saltT=0;e.o.done=true;this.stats.salt++;this.emit('salt',{o:e.o,n:this.stats.salt})}}
    this.stats.eaten+=a.food-f0;return e}
  // ---------- камнепад ----------
  rockfall(dt){const p=this.player,hf=this.hf;if(!p)return;
    if((this.rockT-=dt)<=0){this.rockT=55+this.r()*80;if(!p.dead)this.dropRocks(p)}
    for(const k of this.rocksFall){k.life-=dt;k.v.y-=WORLD.gravity*dt;k.x+=k.v.x*dt;k.y+=k.v.y*dt;k.z+=k.v.z*dt;const h=hf.ground(k.x,k.z)+k.r*.8;k.spin+=Math.hypot(k.v.x,k.v.z)*dt/k.r;
      if(k.y<h){const n=hf.normal(k.x,k.z,1),vn=k.v.x*n.x+k.v.y*n.y+k.v.z*n.z;k.y=h;if(vn<0){const b=1.38;k.v.x=(k.v.x-n.x*vn*b)*.93;k.v.y=(k.v.y-n.y*vn*b)*.93;k.v.z=(k.v.z-n.z*vn*b)*.93;if(vn<-2.5)this.emit('knock',{x:k.x,y:k.y,z:k.z,v:-vn})}if(Math.hypot(k.v.x,k.v.y,k.v.z)<.8)k.life=Math.min(k.life,1.5)}
      for(const a of this.animals)if(!a.dead&&!(k.hit&&k.hit.has(a.id))&&Math.hypot(a.pos.x-k.x,a.pos.y+.5-k.y,a.pos.z-k.z)<k.r+.5){const v=Math.hypot(k.v.x,k.v.y,k.v.z);if(v>4){(k.hit=k.hit||new Set).add(a.id);a.hurt(COMBAT.rockDamage*clamp(v/14)*clamp(k.r/.5,.5,1.4),'rock');a.vel.x+=k.v.x*.4;a.vel.z+=k.v.z*.4;this.emit('hit',{a})}}}
    this.rocksFall=this.rocksFall.filter(k=>k.life>0)}
  dropRocks(p){const hf=this.hf;let b=null,bh=12;for(let i=0;i<16;i++){const t=i/16*6.283,x=p.pos.x+Math.sin(t)*34,z=p.pos.z+Math.cos(t)*34,h=hf.base(x,z)-p.pos.y;if(h>bh){bh=h;b={x,z}}}if(!b)return false;
    const n=3+(this.r()*4|0);for(let i=0;i<n;i++){const x=b.x+(this.r()-.5)*9,z=b.z+(this.r()-.5)*9,dx=p.pos.x-x,dz=p.pos.z-z,d=Math.hypot(dx,dz);this.rocksFall.push({x,z,y:hf.ground(x,z)+1+this.r()*3,r:.28+this.r()*.42,v:{x:dx/d*(5+this.r()*4),y:0,z:dz/d*(5+this.r()*4)},spin:0,life:11,s:this.r()*6})}
    this.emit('rockfall',{x:b.x,z:b.z});return true}
  // ---------- напряжение: 0 спокойно … 1 смертельно ----------
  danger(dt){let p=this.player;if(!p)return;let d=0,w=null;
    if(p.kind=='ibex'){for(const L of this.animals)if(L.kind=='leopard'&&!L.dead){const q=D3(L,p);let v=0;if(L.grab===p)v=1;else if(L.state=='charge'&&L.quarry===p)v=clamp(1.15-q/70,.55,1);else if(L.state=='stalk'&&L.quarry===p)v=clamp(.75-q/210,.12,.6);else if(L.state!='rest'&&q<90)v=.22*(1-q/90);if(v>d){d=v;w=L}}}
    else for(const q of this.animals)if(q.kind=='ibex'&&!q.dead){const s=D(q,p);if(q.herd.state=='flee'&&s<60||p.grab)d=Math.max(d,.8);else if(p.crouch&&s<90)d=Math.max(d,.4*(1-s/90)+.12)}
    // режиссёр: если долго тихо, ближайший барс находит дорогу к игроку (незаметно, из-за гребня)
    const me=p;if(this.net&&!this.guest){const L=this.animals.filter(a=>a.player&&a.kind=='ibex'&&!a.dead);if(L.length)p=L[Math.floor(this.time/60)%L.length]}
    if(!this.guest&&p.kind=='ibex'&&!p.dead){this.quiet=d>.12?0:(this.quiet||0)+dt;if(this.quiet>AI.quietMax*(this.quietK||1)){this.quiet=AI.quietMax*.45;let b=1e9,L=null;for(const a of this.animals)if(a.kind=='leopard'&&!a.dead&&!a.grab&&a.state!='charge'){const q=D(a,p);if(q<b){b=q;L=a}}
      if(L){if(b>230){const g=this.spot((x,y,z,n)=>{const q=Math.hypot(x-p.pos.x,z-p.pos.z);return q>120&&n>.6&&!this.hf.visible(p.pos.x,p.pos.y+1.5,p.pos.z,x,y+1,z)},300,p.pos.x,p.pos.z,200);if(Math.hypot(g.x-p.pos.x,g.z-p.pos.z)>110){L.pos.x=g.x;L.pos.z=g.z;L.pos.y=this.hf.height(g.x,g.z);L.vel.x=L.vel.z=0;L.moved=true}}
        L.food=Math.min(L.food,55);L.energy=100;L.state='stalk';L.t=0;L.quarry=p;L.sp=null;L.lie=L.eat=false}}}
    if(me.hp<30)d=Math.max(d,.35);this.threat=w;this.pressure=lerp(this.pressure,d,1-Math.exp(-dt*(d>this.pressure?2.6:.5)))}
}
Object.assign(Sim.prototype,packMethods,grappleMethods,feastMethods,skyMethods); // вожак и стая — js/pack.js
