// ЛУЧНИК: вид от первого лица, лук, стрелы, прицел. Правила стрельбы — js/archery.js, форма лука — js/world/bow.js, числа — ARCHERY и SPECIES.archer в js/config.js.
// Готовые модели (.glb) подхватываются сами из assets/models/ (js/models.js): archer, archer_arms, horse, bow, arrow. Без них — лук из кода и вид только из глаз.
// Управление: держать левую кнопку, F или «Тетива» — тянуть, отпустить — выстрел; правая кнопка, Q или «Красться» — снять стрелу; геймпад — RT или X.
import * as T from '../../vendor/three.module.js';
import {ARCHERY as C} from '../config.js';import {Bow,Flight} from '../archery.js';import {BowMesh,Arrows,arrowParts,nockAt,REST_Y,LEN} from '../world/bow.js';import {loadAll} from '../models.js';
import {matrix as beastMatrix} from './beasts.js';import {ACT} from '../icons.js';import {t} from '../lang.js';import {clamp,lerp,damp,dampA,ss,wrapA} from '../util.js';
const V=T.Vector3,mine=g=>g.kind=='archer';
let G,bow,fly,rig=null,arrows=null,md={},ask=null,goB,hud,ring,cnt,mark,cancel=false,on=false,vib=0,aim=0,lag={x:0,y:0,py:0,pp:0,init:false},time=0,stepD=0,foot=0,markT=0,horse=null,creak=null,shown=-1;
const e=new T.Euler(),v=new V(),off=new V(),o={p:new V(),d:new V()},mA=new T.Matrix4(),mB=new T.Matrix4(),q=new T.Quaternion(),s1=new V();
// ---------- звук: тетива, скрип дерева, удар стрелы — рассчитаны в коде ----------
let bank=null;
function sounds(c){if(bank&&bank.c===c)return bank;const R=c.sampleRate,mk=(sec,f)=>{const b=c.createBuffer(1,sec*R|0,R),d=b.getChannelData(0);f(d,d.length);let m=0;for(const x of d)m=Math.max(m,Math.abs(x));for(let i=0;i<d.length;i++)d[i]/=m||1;return b},N=()=>Math.random()*2-1;
  const twang=mk(.55,(d,n)=>{const L=R/92|0,z=Float32Array.from({length:L},N);let k=0,lp=0;for(let i=0;i<n;i++){const u=i/R,a=z[k],b=z[(k+1)%L];z[k]=(a+b)*.5*.965;k=(k+1)%L;lp+=(N()-lp)*.35;d[i]=a*.8*Math.exp(-u*9)+lp*1.5*Math.exp(-u*38)+Math.sin(6.283*(64*u+1.6*(1-Math.exp(-u*30))))*.9*Math.exp(-u*16)}});
  const crk=mk(1.0,(d,n)=>{let y1=0,y2=0,ph=0;for(let i=0;i<n;i++){const u=i/n;ph+=(16+34*u+9*Math.sin(u*21))/R;let x=0;if(ph>=1){ph-=1;x=.5+Math.random()}const w=6.283*(420+260*u)/R,r=.985,y=x+2*r*Math.cos(w)*y1-r*r*y2;y2=y1;y1=y;d[i]=y*Math.sin(Math.PI*Math.min(1,u*1.15))**.7}});
  const thud=mk(.22,(d,n)=>{let lp=0;for(let i=0;i<n;i++){const u=i/R;lp+=(N()-lp)*.12;d[i]=lp*3*Math.exp(-u*34)+Math.sin(6.283*(150*u-160*u*u))*Math.exp(-u*26)}});
  const tock=mk(.30,(d,n)=>{for(let i=0;i<n;i++){const u=i/R;d[i]=Math.sin(6.283*420*u)*Math.exp(-u*48)+.5*Math.sin(6.283*1130*u)*Math.exp(-u*80)+N()*.5*Math.exp(-u*160)+.35*Math.sin(6.283*(74+6*Math.sin(u*170))*u)*Math.exp(-u*13)}});
  return bank={c,twang,crk,thud,tock}}
function sound(n,p,x=1,r=1){const S=G.snd;if(!S.on)return null;const c=S.c,at=S.at(p),k=at.g*x;if(k<.01)return null;const s=c.createBufferSource(),g=c.createGain();s.buffer=sounds(c)[n];s.playbackRate.value=r*(.96+Math.random()*.08);g.gain.value=k;let y=s;if(at.lp){const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=at.lp;y=s.connect(f)}y.connect(g);S.route(g,at.pan,.12+.3*at.far);s.start();return{s,g}}
const hush=()=>{if(creak){const{s,g}=creak;creak=null;try{g.gain.setTargetAtTime(0,G.snd.c.currentTime,.03);s.stop(G.snd.c.currentTime+.15)}catch(_){}}};
// ---------- лук в руках ----------
function build(){rig=new T.Group();rig.hold=new T.Group();rig.add(rig.hold);const B=md.bow&&md.bow.act.draw?md.bow:null;if(md.bow&&!B)console.warn(`bow.glb: без анимации draw лук не согнётся, оставлен лук из кода`);
  rig.mesh=new BowMesh();rig.hold.add(rig.mesh.root);if(B){rig.glb=B;B.root.rotation.y=Math.PI;rig.hold.add(B.root);rig.mesh.root.visible=false}
  const P=md.arrow?turned(md.arrow):arrowParts();rig.arr=new T.Group();for(const{g,m}of P){const a=new T.Mesh(g,m);a.frustumCulled=false;a.receiveShadow=true;rig.arr.add(a)}rig.hold.add(rig.arr);arrows=new Arrows(P,48);
  if(md.archer_arms){rig.add(md.archer_arms.root);md.archer_arms.root.rotation.y=Math.PI}}
// стрела из файла смотрит вперёд по +Z от хвоста; игре нужно −Z
const turned=M=>M.parts().map(({g,m})=>{g.rotateY(Math.PI);g.computeBoundingBox();g.translate(0,0,-g.boundingBox.max.z);return{g,m}});
const IDLE={p:new V(-.10,-.33,-.74),r:[-.12,-.10,.62]},AIM={p:new V(-.052,-.140,-.86),r:[0,-.012,.30]},RUN={p:new V(-.10,-.47,-.66),r:[-.36,-.16,1.02]};let runK=0,dip=0;
function hands(dt){const c=G.cam,P=G.player,d=bow.d;aim=damp(aim,bow.st=='draw'?1:bow.after<.38?.85:0,bow.st=='draw'?7:5,dt);runK=damp(runK,P.speed>5.6&&bow.st!='draw'?1:0,6,dt);
  if(!lag.init){lag.py=c.yaw;lag.pp=c.pitch;lag.init=true}const k=1/Math.max(dt,1e-3);lag.x=damp(lag.x,clamp(wrapA(c.yaw-lag.py)*k*.018,-.06,.06),9,dt);lag.y=damp(lag.y,clamp((c.pitch-lag.pp)*k*.016,-.05,.05),9,dt);lag.py=c.yaw;lag.pp=c.pitch;
  const H=rig.hold,L=(a,b,r,f)=>lerp(lerp(a,b,runK),r,ss(0,1,aim)),kick=Math.exp(-bow.after*9)*Math.sin(Math.min(1,bow.after*14)*Math.PI)*.05,m=clamp(P.speed/5)*(1-aim*.75),b=c.bob,n=bow.st=='nock'?1-bow.t/C.nock:1;
  dip=damp(dip,bow.st=='nock'&&n>.3&&n<.82?1:0,8,dt);
  H.position.set(L(IDLE.p.x,RUN.p.x,AIM.p.x)+Math.cos(b)*.013*m+lag.x*(1-aim*.5),L(IDLE.p.y,RUN.p.y,AIM.p.y)-Math.abs(Math.sin(b))*.018*m-lag.y-dip*.045+Math.sin(time*1.3)*.0025-P.land*.05,L(IDLE.p.z,RUN.p.z,AIM.p.z)-kick);
  H.rotation.set(L(IDLE.r[0],RUN.r[0],AIM.r[0])+kick*1.4+dip*.10,L(IDLE.r[1],RUN.r[1],AIM.r[1])-lag.x*1.2,L(IDLE.r[2],RUN.r[2],AIM.r[2])+Math.sin(b)*.02*m+dip*.10);
  vib=bow.after<.6?Math.sin(bow.after*150)*.014*Math.exp(-bow.after*9):0;rig.mesh.set(d,vib);if(rig.glb){rig.glb.pose('draw',d);rig.glb.update(0)}
  const u=ss(.28,.80,n),A=rig.arr;A.visible=bow.n>0&&bow.st!='empty'&&n>.28;A.position.set(.0005+.10*(1-u),REST_Y*.96-.34*(1-u),nockAt(d)-.004+.16*(1-u));A.rotation.set(.75*(1-u),-.027-.5*(1-u),0);
  const M=md.archer_arms;if(M){if(bow.st=='nock'&&M.act.nock)M.pose('nock',n);else if(bow.st=='draw'||d>0)M.pose('draw',d);else if(M.act.idle&&M.act.idle.paused!==false)M.play('idle');M.update(dt);const S=M.bones.BowSocket;if(S){rig.updateWorldMatrix(true,true);mA.copy(rig.matrixWorld).invert().multiply(S.matrixWorld).decompose(H.position,H.quaternion,s1)}}}
// ---------- стрелы в мире ----------
// стрела в звере держится за ближайшую кость, в диком звере — за его тело
function pin(k){const a=k.a;fly.place(k,o);mA.lookAt(o.p,s1.copy(o.p).add(o.d),v.set(0,1,0));mA.setPosition(o.p);if(a.kind=='beast')k.m=beastMatrix(a,new T.Matrix4()).invert().multiply(mA);else{const w=G.views.get(a);if(!w)return;let b=1e9;for(const n in w.model.bones){const B=w.model.bones[n];B.getWorldPosition(v);const d=v.distanceToSquared(o.p);if(d<b){b=d;k.bone=B}}k.view=w;k.m=k.bone.matrixWorld.clone().invert().multiply(mA)}}
function where(k){if(k.st=='in'&&k.m){if(k.a.kind=='beast')mB.multiplyMatrices(beastMatrix(k.a,mA),k.m);else if(G.views.get(k.a)===k.view)mB.multiplyMatrices(k.bone.matrixWorld,k.m);else return false;o.p.setFromMatrixPosition(mB);o.d.set(-mB.elements[8],-mB.elements[9],-mB.elements[10]).normalize();return true}fly.place(k,o);return true}
function drawArrows(){const c=G.cam.c.position;arrows.begin();for(const k of fly.a){if(k.st=='in'&&!k.m)pin(k);if(!where(k))continue;let f=null;if(k.st=='fly'&&k.off){const e=Math.exp(-k.t*7);f=off.copy(k.off).multiplyScalar(e)}arrows.put(o.p,o.d,k.roll,k.st=='fly'?0:k.deep,o.p.distanceTo(c),f)}arrows.end()}
function heard(ev){const g=G,P=g.player;for(const x of ev){
    if(x.t=='ground'){sound('thud',x.p,x.surf=='rock'?.5:.8,x.surf=='snow'?.75:x.surf=='rock'?1.7:1);g.fx.burst(x.p.x,x.p.y,x.p.z,x.surf,.8)}
    else if(x.t=='skip'){sound('tock',x.p,.8,2.1);g.fx.burst(x.p.x,x.p.y,x.p.z,'scree',.8)}
    else if(x.t=='wood')sound('tock',x.p,1.1);
    else if(x.t=='body')sound('thud',x.p,.8);
    else if(x.t=='hit'){sound('thud',x.p,1.3,.85);sound('thud',null,.32,x.head?1.9:1.45);if(g.set.blood){g.fx.blood(x.a,2,.5);g.fx.burst(x.p.x,x.p.y,x.p.z,'grass',.3)}if(x.a.kind=='leopard'&&!x.dead)g.snd.play('yowl',x.a.pos,.8);
      markT=x.dead?.75:.42;mark.className=(x.head?'hd ':'')+(x.dead?'kill':'');if(x.dist>45)g.ui.toast([x.head?'В голову, {0} м':'Попадание, {0} м',Math.round(x.dist)],2.4,1);else if(x.head)g.ui.toast('В голову',1.8,1);if(navigator.vibrate&&g.set.vib)try{navigator.vibrate(x.dead?[20,40,30]:18)}catch(_){}}}}
function shoot(p){const g=G,P=g.player,c=g.cam,at=c.mode?c.c.position:v.set(P.pos.x,P.pos.y+P.s.eye+(P.up||0),P.pos.z);const k=fly.shoot(P,at,c.yaw+c.sway.x,c.pitch+c.sway.y,p);
  if(c.mode){rig.arr.updateWorldMatrix(true,false);k.off=new V(0,0,-LEN).applyMatrix4(rig.arr.matrixWorld).sub(at)}hush();sound('twang',null,.55+.45*p,.9+.2*p);g.snd.play('swing',null,.35+.3*p,1.5);c.shake(.10+.08*p);P.noise=Math.max(P.noise||0,.25);const S=g.sim.stats;S.shots=(S.shots||0)+1}
// ---------- конь: только если есть horse.glb ----------
function steed(dt){const M=md.horse,P=G.player,hf=G.sim.hf;if(!M)return;if(M.root.parent!==G.scene)G.scene.add(M.root);M.root.visible=true;
  if(!horse){const a=P.yaw+1.9;horse={on:false,x:P.pos.x+Math.sin(a)*4,z:P.pos.z+Math.cos(a)*4,yaw:P.yaw+.6,v:0,call:false,e:100}}const h=horse;
  if(h.on){h.x=P.pos.x;h.z=P.pos.z;h.v=P.speed;if(P.speed>.4)h.yaw=dampA(h.yaw,Math.atan2(P.vel.x,P.vel.z),6,dt);P.energy=Math.min(P.s.maxEnergy,Math.max(P.energy,h.e)+3*dt);if(P.dead)h.on=false}
  else{const dx=P.pos.x-h.x,dz=P.pos.z-h.z,d=Math.hypot(dx,dz);if(d<3.2)h.call=false;const w=h.call?Math.min(12,d*.9):0;h.v=damp(h.v,w,2.5,dt);if(h.v>.05){h.yaw=dampA(h.yaw,Math.atan2(dx,dz),4,dt);h.x+=Math.sin(h.yaw)*h.v*dt;h.z+=Math.cos(h.yaw)*h.v*dt}}
  h.e=P.energy;P.up=damp(P.up||0,h.on?.98:0,7,dt);const y=h.on?P.pos.y:hf.height(h.x,h.z),n=hf.normal(h.x,h.z,1.1);M.root.position.set(h.x,y,h.z);q.setFromUnitVectors(v.set(0,1,0),s1.set(n.x,n.y,n.z));M.root.quaternion.slerp(q.multiply(new T.Quaternion().setFromAxisAngle(v.set(0,1,0),h.yaw)),1-Math.exp(-10*dt));
  const run=h.v>4.2;M.play(h.v<.25?'idle':run?'run':'walk',.25,false,h.v<.25?1:clamp(h.v/(run?9:1.7),.5,1.8));M.update(dt)}
function mount(){const P=G.player,h=horse;if(!h)return;if(h.on){h.on=false;const a=h.yaw+Math.PI/2;P.pos.x+=Math.sin(a)*1.1;P.pos.z+=Math.cos(a)*1.1;P.pos.y=G.sim.hf.height(P.pos.x,P.pos.z);return}
  if(Math.hypot(h.x-P.pos.x,h.z-P.pos.z)<3.6){h.on=true;h.e=P.energy;P.pos.x=h.x;P.pos.z=h.z;P.pos.y=G.sim.hf.height(h.x,h.z);G.snd.play('snort',P.pos,.6,.8)}else{h.call=true;G.snd.play('whistle',P.pos,.6,1.3)}}
// тело лучника: вид со спины, только если есть archer.glb
function body(dt){const M=md.archer,P=G.player;if(!M)return;if(M.root.parent!==G.scene)G.scene.add(M.root);M.root.visible=!G.cam.mode;if(!M.root.visible)return;M.root.position.set(P.pos.x,P.pos.y+(P.up||0),P.pos.z);M.root.rotation.y=P.yaw;
  if(P.dead)M.play('die',.2,true);else if(bow.st=='draw'&&M.act.draw)M.pose('draw',bow.d);else if(bow.after<.35&&M.act.release)M.play('release',.05,true);else{const s=horse&&horse.on?0:P.speed;M.play(s<.25?'idle':s>3.4?'run':'walk',.2,false,s<.25?1:clamp(s/(s>3.4?5.2:1.6),.6,1.8))}M.update(dt)}
function clear(){on=false;hush();if(hud)hud.hidden=true;if(rig)rig.removeFromParent();for(const n in md)if(md[n])md[n].root.visible=n=='bow'||n=='archer_arms';if(arrows)arrows.root.removeFromParent();if(G.cam){G.cam.zoom=0;G.cam.sway.x=G.cam.sway.y=0}G.input.bow=false;horse=null;const b=document.getElementById('bFly');if(b&&G.kind=='archer')b.hidden=true}
export default{id:'archer',
  rows:[['Стрелы кончились: собери или подожди','Out of arrows: collect some or wait','화살이 떨어졌다. 줍거나 기다려라','Ok bitti: topla ya da bekle'],['Стрел: {0}','Arrows: {0}','화살: {0}','Ok: {0}'],['Вырезал новую стрелу','Carved a new arrow','새 화살을 깎았다','Yeni ok yonttun'],['Нет сил: дай рукам отдохнуть','No strength: rest your arms','힘이 없다. 팔을 쉬게 하라','Gücün yok: kollarını dinlendir'],
    ['В голову','Headshot','머리 명중','Kafadan'],['В голову, {0} м','Headshot, {0} m','머리 명중, {0} m','Kafadan, {0} m'],['Попадание, {0} м','Hit, {0} m','명중, {0} m','İsabet, {0} m'],['Верхом','Ride','타기','Bin'],
    ['Держи левую кнопку мыши или «Тетиву»: чем дольше, тем сильнее выстрел. Отпусти — стрела полетит','Hold the left mouse button or “Draw”: the longer, the stronger. Release to shoot','마우스 왼쪽 버튼이나 “당기기”를 누르고 있어라. 오래 당길수록 세다. 놓으면 화살이 나간다','Sol fare düğmesini ya da “Ger”i basılı tut: ne kadar uzun, o kadar güçlü. Bırakınca ok uçar'],
    ['Правая кнопка или «Красться» снимает стрелу без выстрела','The right button or “Stalk” lowers the bow without shooting','오른쪽 버튼이나 “숨기”를 누르면 쏘지 않고 활을 내린다','Sağ düğme ya da “Sinme” atmadan yayı indirir'],
    ['Стрела падает и её сносит ветер: дальше двадцати метров целься выше','The arrow drops and drifts with the wind: beyond twenty metres aim higher','화살은 떨어지고 바람에 밀린다. 20미터가 넘으면 위를 겨눠라','Ok düşer ve rüzgârla kayar: yirmi metreden sonra yukarı nişan al'],
    ['Подойди к стреле, чтобы забрать её. Попадание в голову больнее вдвое','Walk up to an arrow to take it back. A hit to the head hurts twice as much','화살에 다가가면 다시 줍는다. 머리를 맞히면 두 배로 아프다','Oku geri almak için yanına git. Kafaya isabet iki kat acıtır'],['Лучник пока ходит в горы один, без общей игры','For now the archer goes alone, without online play','궁수는 아직 혼자서만 산에 간다. 온라인은 없다','Okçu şimdilik dağa yalnız çıkar, çevrim içi oyun yok']],
  how:[['Лучник',['Держи левую кнопку мыши или «Тетиву»: чем дольше, тем сильнее выстрел. Отпусти — стрела полетит','Правая кнопка или «Красться» снимает стрелу без выстрела','Стрела падает и её сносит ветер: дальше двадцати метров целься выше','Подойди к стреле, чтобы забрать её. Попадание в голову больнее вдвое','Лучник пока ходит в горы один, без общей игры']]],
  init(g){G=g;goB=document.createElement('button');goB.id='goArcher';goB.append(document.createElement('b'));document.querySelector('#menu .pick').append(goB);goB.onclick=()=>window.__g.play('archer');goB.firstChild.textContent=t('Лучник');
    hud=document.createElement('div');hud.id='bow';hud.hidden=true;hud.innerHTML=`<svg viewBox="-30 -30 60 60"><circle r="1.300" class="dot"/><path id="bwr" d="M-15.600 -9a18 18 0 0 0 0 18M15.600 -9a18 18 0 0 1 0 18" pathLength="100"/><g id="bwm"><path d="M-9-9l5 5M9-9l-5 5M-9 9l5-5M9 9l-5-5"/></g></svg><p><svg viewBox="0 0 24 24"><path d="M4 20 19 5m0 0h-5m5 0v5M4 20l.5-3.500M4 20l3.500-.5"/></svg><b></b></p>`;document.getElementById('hud').append(hud);ring=hud.querySelector('#bwr');mark=hud.querySelector('#bwm');mark={set className(c){this.e.setAttribute('class',c)},e:mark};cnt=hud.querySelector('b')},
  lang(){if(goB)goB.firstChild.textContent=t('Лучник')},
  start(g){clear();if(!mine(g))return;const S=g.sim,P=g.player,n=S.stats.arrows??C.quiver;bow=new Bow(n);P.strafe=true;P.up=0;fly=new Flight(S,{look:a=>{const w=g.views.get(a);return w&&w.eye.y?w.eye:null}});cancel=false;vib=aim=stepD=0;markT=0;lag.init=false;shown=-1;g.input.bow=true;on=true;hud.hidden=false;
    ask=ask||loadAll();ask.then(m=>{md=m;if(!rig)build();const b=document.getElementById('bFly');if(b&&mine(g)&&md.horse){b.hidden=false;document.getElementById('tFly').textContent=t('Верхом');document.getElementById('iFly').setAttribute('d',ACT.horse)}})},
  leave(g,dead){if(!dead||!on)clear();else{hush();hud.hidden=true;g.cam.zoom=0}},
  act(g,k){if(!mine(g))return false;if(k=='act')return true;if(k=='alt'){if(bow&&bow.st=='draw'){cancel=true;return true}return false}if(k=='cam'){if(md.archer){g.cam.mode=g.cam.mode?0:1;g.cam.init=false;g.snd.play('ui')}return true}if(k=='fly'){mount();return true}return false},
  steer(g,i,dt){if(!on||!bow)return;const P=g.player,W=P.want;P.face=g.cam.yaw;P.look=null;
    for(const[k,p]of bow.step(dt,{pull:i.fire,cancel,busy:P.eat,a:P})){if(k=='shoot')shoot(p);else if(k=='draw'){hush();creak=sound('crk',null,.30,1/C.draw)}else if(k=='down'||k=='tired'){hush();if(k=='tired')g.ui.toast('Нет сил: дай рукам отдохнуть',2,1)}else if(k=='empty')g.ui.toast('Стрелы кончились: собери или подожди',3,1);else if(k=='nocked')sound('tock',null,.16,1.5);else if(k=='carve')g.ui.toast('Вырезал новую стрелу',2)}
    cancel=false;const ride=horse&&horse.on;if(ride){W.speed*=2.05;P.crouch=false}if(bow.st=='draw'){W.speed=Math.min(W.speed,ride?8:C.walk*(P.crouch?.7:1))}
    const w=bow.wobble(P);g.cam.sway.x=w*(Math.sin(time*1.7)+.55*Math.sin(time*3.1+1));g.cam.sway.y=w*(Math.sin(time*2.1+2)+.5*Math.sin(time*3.7));g.sim.stats.arrows=bow.n},
  tick(g,dt){if(!on||!rig||g.state!='play')return;time+=dt;const c=g.cam,P=g.player,d=bow.d;c.zoom=damp(c.zoom,d>.12?C.zoom*ss(.1,1,d):0,d>.12?6:9,dt)},
  update(g,dt){if(!on||!bow||g.hold||!rig)return;const P=g.player,c=g.cam.c;fly.M=fly.M.maral?fly.M:g.sim.wild?g.sim.wild.M:{};
    if(c.parent!==g.scene)g.scene.add(c);if(rig.parent!==c)c.add(rig);if(arrows.root.parent!==g.scene)g.scene.add(arrows.root);rig.visible=!!g.cam.mode&&!P.dead;
    hands(dt);heard(fly.step(Math.min(dt,.1)));const n=fly.pick(P,C.quiver-bow.n);if(n){bow.n+=n;g.snd.play('tear',P.pos,.35,1.6)}drawArrows();steed(dt);body(dt);
    // шаги
    if(P.ground&&P.speed>.4&&!(horse&&horse.on)&&(stepD+=P.speed*dt)>(P.speed>4?1.5:.78)){stepD=0;foot^=1;const s=P.surf.kind,r=(foot?1:-1)*.12,x=P.pos.x-Math.cos(P.yaw)*r,z=P.pos.z+Math.sin(P.yaw)*r,y=g.sim.hf.height(x,z);g.snd.step({x,y,z},s,1,true,clamp(.9+P.speed/6,.6,2)*(P.crouch?.35:1),P.id,true);if(P.speed>3.5)g.fx.burst(x,y,z,s,.5,P.vel.x,P.vel.z)}
    const f=bow.st=='draw'?bow.d:0;ring.style.strokeDashoffset=50-50*f;ring.style.opacity=f>0?.35+.6*f:0;hud.classList.toggle('full',f>=1&&bow.held<C.steady);hud.classList.toggle('weak',f>0&&f<C.minDraw);if((markT-=dt)>-.5)mark.e.style.opacity=clamp(markT*4);if(shown!=bow.n){shown=bow.n;cnt.textContent=bow.n;cnt.parentNode.setAttribute('aria-label',t(['Стрел: {0}',bow.n]));hud.classList.toggle('low',bow.n<4)}}};
export const archery=()=>({bow,fly,rig,md,get horse(){return horse}});
