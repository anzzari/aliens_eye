// Сборка игры: загрузка, главный цикл, управление игроком, события, режимы.
import * as T from '../vendor/three.module.js';
import {WORLD,SPECIES,QUALITY,COMBAT,AI,VERSION,pickQuality} from './config.js';
import {clamp,lerp,damp,ss,wrapA} from './util.js';
import {bin,tex,pixels,onProgress} from './assets.js';
import {Heightfield} from './world/heightfield.js';import {layout} from './world/layout.js';import {Atmosphere,U} from './world/atmosphere.js';import {Terrain} from './world/terrain.js';import {Props} from './world/props.js';
import {loadAnimal} from './animals/model.js';import {Sim,sense} from './sim.js';import {Herdview,View} from './view.js';import {Post} from './post.js';import {Cam} from './camera.js';import {Input} from './input.js';import {Audio} from './audio.js';import {UI,Store} from './ui.js';import {t} from './lang.js';import {stage,initScreen,onStage,full as goFull} from './screen.js';import {season,phase,SEASON_RU} from './season.js';import {need} from './grapple.js';import {MODS} from './mods/index.js';import {current} from './mods/goals.js';
// то, что видят модули из js/mods
export const G={get sim(){return sim},get player(){return sim.player},get kind(){return kind},get state(){return state},get cam(){return cam},get scene(){return scene},get ui(){return ui},get snd(){return snd},get set(){return set},get input(){return input},play:(k)=>play(k),net:null,hold:false,cover:false,news:false,get peak(){return peak},get fx(){return props.fx},get sea(){return sea},pause:id=>pause(id),resume:()=>resume(),get views(){return views},refood(){props.setFood(sim)},menu:()=>menu(),slowmo(s){slow=Math.max(slow,s)}}; // net — общая игра (js/mods/online.js), hold — заставка держит мир на паузе
const $=s=>document.getElementById(s),Q=new URLSearchParams(location.search);
const ui=new UI(),set=ui.set,snd=new Audio();const canvas=$('c');const input=new Input(canvas,set);
const DIFF={calm:{dmg:.55,quiet:1.7},normal:{dmg:1,quiet:1},wild:{dmg:1.6,quiet:.55}};
let ren,scene,atm,hf,lay,A={},ter,props,views,post,cam,sim,q,qname,state='load',kind='ibex',timeScale=1,slow=0,exp=.6,hurt=0,fade=1,res=1,ft=16,ftT=0,eating=false,runLatch=false,crouch=false,flown=0,flapT=0,sparkT=0,hudT=0,chewT=0,saveT=0,overT=0,last=0,peak,hints={},menuA=.6,menuT=0,fpsN=0,fpsT=0,sunScr=new T.Vector3(),tmp=new T.Vector3(),paused=false,taps=0,seaT=0,treeN=.5;const sea={w:[0,1,0,0],i:1,snow:0};
const touchDev=matchMedia('(pointer:coarse)').matches;
function autoQ(){let gpu='';try{const g=ren.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');gpu=String(e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER))}catch(e){}
  return pickQuality({touch:touchDev,mem:navigator.deviceMemory||4,cores:navigator.hardwareConcurrency||4,gpu})}
// ---------- загрузка ----------
async function boot(){
  try{ren=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',stencil:false,alpha:false})}catch(e){return fail('Браузер не дал включить трёхмерную графику (WebGL 2). Попробуй обновить его или открыть игру в другом.')}
  ren.toneMapping=T.NoToneMapping;ren.shadowMap.type=T.PCFShadowMap;ren.info.autoReset=false;
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();save();fail('Телефон освободил видеопамять. Обнови страницу: игра продолжится с сохранения. Если повторяется, выбери качество ниже.')});
  onProgress(p=>$('lp').value=p*.94);
  const J=u=>bin(u).then(b=>JSON.parse(new TextDecoder().decode(b)));
  const W='assets/world/',X='assets/tex/',names=['rock_c','rock_n','scree_c','scree_n','grass_c','grass_n','snow_n'];
  const[meta,hb,fb,mk,ib,lp,...tx]=await Promise.all([J(W+'world.json'),bin(W+'height.bin'),bin(W+'far.bin'),tex(W+'mask.webp',false,false),loadAnimal('ibex','assets/animals/',bin,u=>tex(u,true,false)),loadAnimal('leopard','assets/animals/',bin,u=>tex(u,true,false)),...names.map(n=>tex(X+n+'.webp',n.endsWith('_c')))]);
  $('lt').textContent=t('Расставляем скалы и ели');await tick();
  mk.wrapS=mk.wrapT=T.ClampToEdgeWrapping;A={meta,far:{meta,data:new Uint16Array(fb)},mask:mk,tex:Object.fromEntries(names.map((n,i)=>[n,tx[i]])),ibex:ib,leopard:lp};
  hf=new Heightfield(meta,new Uint16Array(hb),pixels(mk.image,1024));lay=layout(hf);
  let b=0;const E=hf.half-WORLD.border*2;for(let z=-E;z<E;z+=12)for(let x=-E;x<E;x+=12){const h=hf.base(x,z);if(h>b){b=h;peak={x,z,y:h}}}
  await tick();quality(set.quality);cam=new Cam(hf,set);resize();
  for(const k of['sfx','music','amb'])snd.v[k]=set[k];snd.tune=set.tune;View.blood=set.blood;
  newSim('ibex',true);$('lt').textContent=t('Последние тропы');$('lp').value=.97;await tick();
  frame(performance.now());await tick();$('lp').value=1;menu();$('load').classList.add('off');document.body.classList.remove('boot');setTimeout(()=>$('load').hidden=true,800);ren.setAnimationLoop(frame);window.done=1;
}
const tick=()=>new Promise(r=>setTimeout(r,20));
function fail(x){$('load').hidden=false;$('load').classList.remove('off');$('lt').textContent=t(x);$('lp').hidden=true;if(ren)ren.setAnimationLoop(null)}
const kill=o=>o&&o.traverse(m=>{if(m.geometry)m.geometry.dispose();if(m.material)m.material.dispose();if(m.isInstancedMesh)m.dispose()});
function quality(n){ // полная пересборка графики под выбранное качество
  const name=n=='auto'?(Q.get('q')||Store('autoq')||autoQ()):n;if(name==qname)return;qname=name;q=QUALITY[name];
  if(ter){kill(ter.group);kill(props.group);props.forest.dispose();views.dispose();post.dispose();atm.sun.shadow.map&&atm.sun.shadow.map.dispose();ter.shR.dispose();for(const k of['uN','uDN','uFarN'])ter.uni[k].value.dispose();ter.hT.dispose();ter.dT.dispose()}
  scene=new T.Scene();const h=atm?atm.hour:8;atm=new Atmosphere(scene);atm.hour=h;
  ren.shadowMap.enabled=q.shadow>0;const s=atm.sun;s.castShadow=q.shadow>0;if(q.shadow){s.shadow.mapSize.set(q.shadow,q.shadow);const c=s.shadow.camera,r=name=='medium'?22:30;c.left=c.bottom=-r;c.right=c.top=r;c.near=5;c.far=190;s.shadow.bias=-.0006;s.shadow.normalBias=.035;c.updateProjectionMatrix()}
  ter=new Terrain(hf,A.tex,A.mask,A.far,ren,q);scene.add(ter.group);props=new Props(hf,lay,ter,ren,q,name);scene.add(props.group);views=new Herdview(scene,A,hf,q);post=new Post(ren,q);views.smooth(post.aa(set.aa));if(sim)props.setFood(sim);res=1;if(cam){resize();ter.updateShadow(true)}
}
function resize(){const w=stage.w,h=stage.h,fix=+set.rs||0,mx=Math.min(ren.capabilities.maxTextureSize,8192),d=Math.min(fix?Math.max(1,Math.min(devicePixelRatio||1,fix/h)):Math.min(devicePixelRatio||1,q.dprMax),mx/w);ren.setPixelRatio(d);ren.setSize(w,h,false);cam.c.aspect=w/h;cam.c.updateProjectionMatrix();{const k=Math.min(fix?fix/h:d*q.scale*res,mx/w);post.size(w*k,h*k)};const kb=w<h?1.12:1;cam.kf=kb}
onStage(()=>cam&&resize());initScreen();
// время года → снег, цвет лугов и листвы. В меню год проходит перед глазами за полторы минуты
function seasons(dt){if(state=='menu'||state=='load')set.season=='auto'?phase(1.45+(seaT+=dt)/24,sea):season(1,12,set.season,sea);else season(sim.day,sim.hour,set.season,sea);
  U.uSea.value.fromArray(sea.w);U.uSnow.value=sea.snow;hf.snow=sea.snow;sim.winter=sea.w[3]}
// солнце над склоном или за горой: шагаем к солнцу по рельефу. 1 — светло, 0 — глубокая тень
let lit=1,litT=1,litN=0;
function sunlit(p){const d=U.uSun.value,h=Math.hypot(d.x,d.z)||1e-3;if(U.uNight.value>.5)return 1;let m=1;for(let s=14;s<1500;s*=1.22){const g=hf.base(p.x+d.x/h*s,p.z+d.z/h*s),y=p.y+1+d.y/h*s;m=Math.min(m,.5+(y-g)/(s*.07+4));if(m<0)return 0}return clamp(m)}
// голос козлёнка выше, старого самца — ниже
const vo=a=>a.kind=='ibex'?lerp(1.42,.94,ss(.5,1.06,a.scale)):lerp(1.08,.96,ss(.85,1.05,a.scale));
// ---------- партия ----------
function newSim(k,demo,sv){kind=k;sim=new Sim(hf,{seed:sv?sv.seed:demo?56:1+Math.random()*1e6|0,hour:sv?sv.hour:demo?WORLD.menu.hour:WORLD.startHour});const p=sim.populate(k);
  if(sv){Object.assign(p.pos,{x:sv.x,z:sv.z,y:hf.height(sv.x,sv.z)});p.hp=sv.hp;p.energy=sv.energy;p.food=sv.food;sim.day=sv.day;Object.assign(sim.stats,sv.stats);sim.salt.forEach((s,i)=>s.done=!!sv.salt[i]);if(p.herd)p.herd.m.forEach((a,i)=>{if(!a.player){const s=sim.spot((x,y,z,n)=>n>.7,80,sv.x,sv.z,16);a.pos.x=s.x;a.pos.z=s.z;a.pos.y=hf.height(s.x,s.z)}})}
  if(demo){p.player=false;const M=WORLD.menu,ox=M.x-p.pos.x,oz=M.z-p.pos.z;for(const a of p.herd.m){a.pos.x+=ox;a.pos.z+=oz;a.pos.y=hf.height(a.pos.x,a.pos.z)}p.yaw=M.cam-1;seaT=0}
  const D=DIFF[set.diff];sim.dmg=D.dmg;sim.quietK=D.quiet;props.setFood(sim);cam.yaw=p.yaw;cam.pitch=-.14;cam.init=false;cam.mode=0;eating=runLatch=crouch=false;hurt=0;fade=1;timeScale=1;overT=0;hints={};atm.hour=sim.hour;seaT=0;seasons(0);ter.updateShadow(true)}
function play(k,sv){snd.start();snd.play('ui');newSim(k,false,sv);cam.mode=k=='archer'?1:+(Store('cam')||0);cam.zoom=0;ui.mode(k);state='play';paused=false;for(const m of MODS)m.start&&m.start(G);ui.show(null);input.enable(true);if(input.mode=='kb'&&!touchDev&&!G.hold)input.lockMouse();full();
  if(!sv)ui.toast(k=='ibex'?'Держись стада и скал':k=='archer'?'Держи — тянешь тетиву, отпусти — выстрел':'Крадись против ветра',4.5,1);G.net||Store('save',null);runs()}
let teachT=0;const runs=()=>{const n=(Store('runs')||0)+1;Store('runs',n);teachT=n<2?26:0;input.wakeT=performance.now();ui.fl={};ui.bz={};G.ordT=6};
function full(){if(set.fs)goFull()}
function save(){if(G.net||state!='play'||!sim||sim.player.dead)return;const p=sim.player;Store('save',{kind,seed:sim.seed,hour:sim.hour,day:sim.day,x:p.pos.x,z:p.pos.z,hp:p.hp,energy:p.energy,food:p.food,stats:sim.stats,salt:sim.salt.map(s=>s.done)})}
function menu(){save();state='menu';paused=false;for(const m of MODS)m.leave&&m.leave(G);input.enable(false);newSim('ibex',true);ui.show('menu');menuText()}
function menuText(){const s=Store('save'),c=$('cont');c.hidden=!s;if(s)c.textContent=t([s.kind=='ibex'?'Продолжить: козерог, день {0}':s.kind=='archer'?'Продолжить: лучник, день {0}':'Продолжить: барс, день {0}',s.day]);}
function pause(id='pause'){if(state!='play'||paused||overT||G.hold)return false;paused=true;save();input.enable(false);ui.show(id);$('pinfo').textContent=G.net?t('Друзья продолжают играть'):t(['{0}, день {1}, {2}',t(SEASON_RU[sea.i]),sim.day,clock()]);return true}
const clock=()=>{const m=sim.hour%1*60|0;return`${sim.hour|0}:${m<10?'0':''}${m}`};
function resume(){paused=false;G.cover=false;ui.show(null);input.enable(true);last=performance.now();if(input.mode=='kb'&&!touchDev)input.lockMouse()}
const score=()=>{const s=sim.stats;return Math.round(s.time/6+s.dist/40+(kind=='ibex'?s.escapes*60+s.salt*80+s.summit*150:s.kills*120+(kind=='archer'?s.preyXp||0:0))+(s.bonus||0)+(sim.day-1)*100)};
function over(){state='over';for(const m of MODS)m.leave&&m.leave(G,1);input.enable(false);const p=sim.player,s=sim.stats,w=p.why,sc=score(),b=Store('best')||{},rec=sc>(b[kind]||0);if(rec){b[kind]=sc;Store('best',b)}G.net||Store('save',null);
  $('ot').textContent=t(kind=='ibex'?{leopard:'Барс оказался быстрее',fall:'Скала не простила',rock:'Камнепад',hunger:'Зима голодна'}[w]||'Конец пути':{beast:'Зверь оказался быстрее',horns:'Рога оказались крепче',fall:'Прыжок в пустоту',rock:'Камнепад',hunger:'Голод',rival:'Чужая территория'}[w]||'Конец охоты');
  $('ow').textContent=t({leopard:'Беги вверх, на кручу',fall:'Приземляйся на склон',rock:'Грохот сверху — уходи вбок',hunger:'Зелёная полоска — сытость',beast:'Стреляй, пока зверь далеко',horns:'Нападай сбоку или сверху',rival:'Обходи чужих барсов'}[w]||'');
  const L=[[rec?'Счёт, рекорд':'Счёт',sc],['Дней',sim.day],['Километров',(s.dist/1000).toFixed(1)],kind=='ibex'?['Спасений',s.escapes]:['Добыто',s.kills+(kind=='archer'?s.prey||0:0)]];$('os').replaceChildren(...L.map(([a,b])=>{const d=document.createElement('div'),l=document.createElement('dt'),x=document.createElement('dd');l.textContent=t(a);x.textContent=b;d.append(l,x);return d}));ui.show('over')}
// ---------- кнопки меню ----------
let back='menu';const open=(id,b)=>{back=b;snd.start();snd.play('ui');ui.show(id)};
$('goIbex').onclick=()=>play('ibex');$('goLeo').onclick=()=>play('leopard');$('cont').onclick=()=>{const s=Store('save');s&&play(s.kind,s)};$('oSet').onclick=()=>open('settings','menu');$('oHow').onclick=()=>open('how','menu');$('pSet').onclick=()=>open('settings','pause');$('pHow').onclick=()=>open('how','pause');$('sClose').onclick=$('hClose').onclick=()=>{snd.play('ui');ui.show(back)};
$('resume').onclick=resume;$('quit').onclick=()=>menu();$('omenu').onclick=()=>menu();$('again').onclick=()=>play(kind);
addEventListener('keydown',e=>{if(e.code=='Escape'){if(!$('settings').hidden||!$('how').hidden)ui.show(back);else if(paused)resume()}});
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();snd.mute(true)}else{snd.mute(false);snd.on&&snd.start();last=performance.now()}});
ui.onSet=(k,v)=>{if(k=='blood')View.blood=v;if(['sfx','music','amb'].includes(k)){snd.vol(k,v);if(k=='sfx')snd.play('ui')}if(k=='tune')snd.setTune(v);if(k=='quality'){if(v=='auto')Store('autoq',null);quality(v)}if(k=='lefty')document.body.classList.toggle('lefty',v);if(k=='fps')$('fps').hidden=!v;if(k=='aa')views.smooth(post.aa(v));if(k=='rs'||k=='dyn'){if(k=='rs'&&v!='auto'&&set.dyn){ui.put('dyn',false);$('s-dyn').checked=false}if(k=='dyn'&&v&&set.rs!='auto'){ui.put('rs','auto');$('s-rs').value='auto'}res=1;resize()}if(k=='diff'&&sim){sim.dmg=DIFF[v].dmg;sim.quietK=DIFF[v].quiet}};
document.body.classList.toggle('lefty',set.lefty);document.body.classList.toggle('touch',touchDev);$('fps').hidden=!set.fps;input.onMode=()=>{};
const buzz=t=>{if(set.vib&&input.mode=='touch')try{navigator.vibrate&&navigator.vibrate(t)}catch(e){}};
// ---------- игрок ----------
function control(dt){
  const i=input.poll(dt),p=sim.player,S=p.s;cam.look(i.dx,i.dy);sim.camDir={x:Math.sin(cam.yaw),z:Math.cos(cam.yaw)};
  for(const e of i.ev){
    if(e=='pause'){pause();return}
    if((e=='cam'||(e=='fly'||e=='paw')&&kind=='archer')&&MODS.some(m=>m.act&&m.act(G,e)))continue;
    if(e=='cam'){cam.mode=(cam.mode+1)%3;Store('cam',cam.mode);snd.play('ui')}
    if(p.dead)continue;
    if(p.held||p.grab){if(e!='cam'&&(e!='run'||input.mode=='touch')){taps++;if(p.held){sim.tap(p);buzz(12)}else{sim.bite(p);buzz(9)}}continue}
    if(kind=='leopard'&&(e=='fly'||e=='paw')){if(e=='fly'){if(p.sky)sim.settle(p);else if(sim.takeoff(p)){eating=crouch=runLatch=false;if((flown=(flown||0)+1)<4)teachT=Math.max(teachT,9)}}else if(p.sky)sim.soar(p);else if(sim.paw(p))eating=false;continue}
    if(p.sky){if(e=='act')sim.dive(p);if(e=='run')sim.dash(p);continue} // в полёте кнопки значат другое: выше, ниже, рывок, пике, парить
    if(e=='jump')p.jump();if(e=='act'&&!MODS.some(m=>m.act&&m.act(G,e)))kind=='ibex'?sim.ram(p):kind=='leopard'&&sim.bite(p);
    if(e=='alt'&&!MODS.some(m=>m.act&&m.act(G,e))){if(kind=='ibex'){const n=sim.whistle(p);if(n)ui.toast('Барс раскрыт',2.6,1)}else crouch=!crouch}
    if(e=='eat')eating=!eating;if(e=='run')runLatch=!runLatch;
  }
  if(p.dead)return;
  const f=Math.atan2(-i.x,i.y),yaw=cam.yaw+f;let sp=0;
  if(p.sky){const F=p.fly;F.yaw=cam.yaw;F.pitch=clamp(cam.pitch+.14,-1.2,1.2);F.mag=i.mag>0?(input.mode=='kb'?1:Math.min(1,i.mag*1.15)):0;F.up=(i.up?1:0)-(i.down?1:0);p.want.x=Math.sin(yaw);p.want.z=Math.cos(yaw);p.want.speed=0;
    if(i.run&&i.mag>.5&&input.mode!='touch')sim.dash(p);p.look={yaw:cam.yaw,pitch:cam.pitch*.5};p.face=null;p.crouch=crouch=eating=runLatch=false;p.eat=false;if((flapT-=dt*(.9+F.flap))<0&&F.flap>.1){flapT=.62;snd.play('wing',p.pos,.30+.2*F.flap,1.25)}return}                               // вправо на экране = минус по углу
  if(i.mag>0){sp=i.mag<.32?S.walk*(.6+i.mag*1.3):lerp(S.walk,S.run,ss(.30,.95,i.mag));eating=false}else runLatch=false;
  if(i.mag&&i.mag<.45)runLatch=false;const sprint=(input.k.ShiftLeft||input.k.ShiftRight||input.mode=='pad'&&i.run||runLatch)&&i.mag>.45;if(sprint&&!p.exhaust){sp=S.sprint;crouch=false}if(p.exhaust)sp=Math.min(sp,S.trot*1.5);
  if(crouch&&kind!='ibex')sp=Math.min(sp,S.crouch*(1.2+i.mag*.9));p.crouch=crouch&&kind!='ibex';if(kind!='ibex'&&(p.grab||!p.ground))crouch=p.crouch=false;
  p.want.x=Math.sin(yaw);p.want.z=Math.cos(yaw);
  // осторожный шаг не даёт сорваться с края
  if(sp>0&&sp<S.walk*1.6&&p.ground){const h=hf.height(p.pos.x+p.want.x*.9,p.pos.z+p.want.z*.9);if(p.pos.y-h>2.2)sp=0}
  p.want.speed=sp;p.look={yaw:cam.yaw,pitch:cam.pitch*(cam.mode?1:.5)};if(cam.mode==0&&input.lookT>2.5)p.look=null;
  p.face=cam.mode&&!sp&&Math.abs(wrapA(cam.yaw-p.yaw))>.9?cam.yaw:null;
  if(eating){const e=sim.feed(p,dt);if(!e){if(p.speed<.8)eating=false}else if((chewT-=dt)<0){chewT=e.k=='salt'?.62:.42+Math.random()*.14;snd.play(e.k=='meat'?'bite':e.k!='salt'&&Math.random()<.22?'tear':'chew',p.pos,e.k=='meat'?.35:.75)}}else p.eat=false;
  for(const m of MODS)m.steer&&m.steer(G,i,dt);
  sim.playerAuto();
}
// ---------- события симуляции → звук, частицы, подсказки ----------
function events(){const P=sim.player,fx=props.fx,near=p=>Math.hypot(p.x-P.pos.x,p.z-P.pos.z);
  for(const e of sim.events.splice(0)){if(state=='play')for(const m of MODS)m.event&&m.event(G,e);const a=e.a,me=a===P&&state!='menu',po=a?a.pos:e;
    switch(e.t){
      case'jump':if(near(po)<30)snd.play('jump',po,me?.55:.4);fx.burst(po.x,po.y,po.z,a.surf.kind,1.4,a.vel.x,a.vel.z);if(me)sim.stats.jumps++;break;
      case'land':{const v=clamp(e.v/13);snd.play('land',po,.18+v*.8);fx.burst(po.x,po.y,po.z,a.surf.kind,.6+v*2.6,a.vel.x,a.vel.z);if(me){cam.shake(v*.6);if(v>.5)buzz(25)}break}
      case'hurt':if(me){if(e.why=='leopard'||e.why=='rival'){hurt=Math.max(hurt,.45);if(e.d>4){cam.shake(.5);buzz(50)}}else if(e.why!='hunger'){hurt=1;cam.shake(1);snd.play(e.why=='fall'?'fall':'hit',po);buzz(90);if(e.why=='fall')hint('fall','Приземляйся на склон',1)}else hint('hung','Голод отнимает силы')}break;
      case'die':if(e.why!='leopard')snd.play(e.why=='fall'?'fall':'hit',po);break;
      case'dead':if(a===P){overT=.01;slow=1.2;snd.play('bad')}else if(e.killer===P){sim.stats.kills++;kind=='archer'||snd.play('good');ui.toast('Добыча твоя',4,1)}else if(e.killer&&e.killer.pack===P){sim.stats.kills++;sim.stats.pack=(sim.stats.pack||0)+1;snd.play('good');ui.toast('Стая взяла добычу',4,1)}else if(a.pack===P)ui.toast('Стая потеряла одного',4,1);else if(state!='menu'&&a.herd===P.herd&&P.herd)ui.toast('Стадо потеряло одного',3);break;
      case'snort':if(a)snd.play('snort',po,.9,vo(a));break;
      case'alarm':if(a)snd.play('whistle',po,.9,vo(a));if(state!='menu'&&kind=='ibex'&&a.herd===P.herd)hint('alarm','Беги вверх, на скалы!',1);break;
      case'whistle':snd.play('whistle',po,1,vo(a));if(a.attack!=null)a.jaw=.6;break;
      case'charge':if(e.q===P){snd.play('sting');snd.play('snarl',po,1.1,vo(a));slow=.22;cam.shake(.3);buzz(40);hint('chg','Барс атакует!',1)}break;
      case'pounce':snd.play('snarl',po,.55,vo(a));if(e.q===P&&sim.dmg<1.5)slow=.30;break;
      case'giveup':if(e.q===P)ui.toast('Барс отстал',3,1);break;
      // схватка: рык, крик, туши бьются о землю; звук и толчок — по силе удара
      case'grab':{const mine=e.q===P||me;if(e.paw&&me)ui.toast('Схватил лапами',2,1);snd.play('roar',po,mine?1:.8,vo(a));snd.play('hit',po,.8);setTimeout(()=>snd.play('cry',e.q.pos,1,vo(e.q)),180);if(mine){taps=0;cam.shake(.8);slow=.32;buzz([60,40,60])}break}
      case'thump':{const v=clamp(e.v/8),mine=a===P||a.held===P;snd.play(e.tree?'knock':'roll',po,.35+v*.75);if(v>.45)snd.play('hit',po,v*.6);fx.burst(po.x,po.y+.1,po.z,a.surf.kind,1.2+v*2.6,a.vel.x*.6,a.vel.z*.6);if(mine){cam.shake(.25+v*.7);buzz(20+v*50|0)}break}
      case'pin':snd.play('land',po,.6);snd.play('growl',po,.9,vo(a));fx.burst(po.x,po.y,po.z,e.q.surf.kind,1.6);break;
      case'surge':if(e.q===P||me||near(po)<40)snd.play('snarl',po,.5,vo(a));if(e.q===P){cam.shake(.3);buzz(30)}break;
      case'buck':snd.play(Math.random()<.5?'snort':'cry',po,.6,vo(a));fx.burst(po.x,po.y,po.z,a.surf.kind,.9);if(a.held===P)cam.shake(.22);break;
      case'free':snd.play('hit',po,.7);snd.play('hiss',e.by.pos,.9);fx.burst(e.by.pos.x,e.by.pos.y,e.by.pos.z,a.surf.kind,2);if(me){ui.toast('Беги!',2,1);cam.shake(.5)}else if(e.by===P){ui.toast('Добыча вырвалась',2.4,1);cam.shake(.6)}break;
      case'struggle':cam.shake(.10);if(taps%2)snd.play('roll',po,.16);if(taps%7==3)snd.play(taps%14==3?'snort':'bleat',po,.45,vo(a));if(taps%3==0)fx.burst(po.x,po.y,po.z,a.surf.kind,.5);break;
      case'bite':if(taps%2)snd.play('bite',po,.55);if(taps%6==4)snd.play('snarl',po,.4,vo(a));cam.shake(.12);break;
      case'swing':snd.play('swing',po,.8);break;
      // 1.5: добыча затихает, кровь, лапы, крылья
      case'agony':if(near(po)<80){const k=e.k;snd.play(Math.random()<.3?'cry':'bleat',po,.08+.34*k,vo(a)*(.76+.12*k));if(k>.5&&set.blood)fx.burst(po.x,po.y+.2,po.z,a.surf.kind,.5)}break;
      case'still':if(near(po)<50)snd.play('snort',po,.10,vo(a)*.7);break;
      case'blood':if(set.blood&&near(po)<140)fx.blood(a,e.n,e.k);break;
      case'paw':snd.play('swing',po,.75,1.15);if(me)buzz(15);break;
      case'feast':if(e.mate&&near(po)<90)snd.play('growl',po,.3,vo(a));if(e.mate&&state=='play')hint('feast','Стая ест вместе с тобой',1);break;
      case'wings':snd.play('wing',po,e.on?1:.6,e.on?.85:1.05);if(me){cam.shake(.3);buzz(30);if(e.on)hint('sky',input.mode=='touch'?'Лети туда, куда смотришь':'Пробел — выше, Q — ниже, G — сесть',1)}break;
      case'dash':snd.play('swing',po,.8,.62);if(me)cam.shake(.15);break;
      case'dive':snd.play('swing',po,.9,.8);if(me){cam.shake(.25);if(!e.q)ui.toast('Добычи рядом нет',2,1)}break;
      case'nowings':if(me)ui.toast('Мало сил для полёта',2.2,1);break;
      case'hit':snd.play('horn',po);if(a.kind=='leopard')snd.play('yowl',po,.5,1.15);fx.burst(po.x,po.y+.6,po.z,'scree',1);if(e.by===P||me)cam.shake(.6);if(me&&kind=='leopard')hint('horn','Заходи сбоку',1);break;
      case'growl':snd.play('growl',po,1.3,vo(a));if(a.state=='rival'&&kind=='leopard')hint('riv','Чужая земля: уходи или дерись');break;
      case'marmot':snd.play('marmot',e,1);if(state=='play'&&e.by!==P)hint('marm','Сурки свистят: барс рядом',1);else if(state=='play')hint('marl','Сурки выдали тебя',1);break;
      case'knock':snd.play('knock',e,clamp(e.v/9));fx.burst(e.x,e.y,e.z,'scree',.5);break;
      case'rockfall':snd.play('rockfall',e,1.4);if(state=='play')hint('rock','Камнепад! В сторону!',1);break;
      case'storm':atm.stormTarget=1;if(state=='play')hint('storm','Идёт буран');break;
      case'clear':atm.stormTarget=0;break;
      case'regroup':if(state=='play'&&kind=='ibex')hint('regr','Стадо снова вместе');break;
      case'day':if(state=='play'){ui.toast(['День {0}, {1}',e.day,t(SEASON_RU[season(e.day,8,set.season,{w:[0,0,0,0]}).i])],5,1);snd.play('good');save()}break;
      case'salt':snd.play('good');ui.toast(e.n>=WORLD.saltLicks?'Все солонцы найдены':['Солонец {0} из {1}',e.n,WORLD.saltLicks],5,1);break;
    }}
}
function hint(k,x,now){if(hints[k])return;hints[k]=1;x&&ui.toast(x,5,now)}
function tutorial(){const p=sim.player,T_=sim.stats.time,to=input.mode=='touch';
  if(T_>7)hint('move',to?'Слева бег, справа обзор':'WASD — бег, пробел — прыжок');
  if(T_>17)hint('jump',kind=='ibex'?'Лезь на скалы: копыта держат':to?'Крадись: трава тебя скроет':'Q — красться');
  if(T_>30&&!to&&kind!='archer')hint('cam','V — сменить вид');
  if(kind=='ibex'){if(p.food<60)hint('eat',to?'Пора поесть: остановись на траве':'Пора поесть: E на траве');if(sim.pressure>.2&&sim.threat&&sim.threat.state=='stalk')hint('stalk','Осмотрись: барс рядом',1);if(p.held)hint('held','')}
  else if(p.food<45)hint('eat','Пора на охоту');
  if(!sim.stats.summit&&Math.hypot(p.pos.x-peak.x,p.pos.z-peak.z)<32&&p.pos.y>peak.y-14){sim.stats.summit=1;snd.play('good');ui.toast('Вершина!',6,1)}}
// ---------- показатели ----------
const bear=(o)=>Math.atan2(o.x-sim.player.pos.x,o.z-sim.player.pos.z),dist=o=>Math.hypot(o.x-sim.player.pos.x,o.z-sim.player.pos.z);
const best=(L,f=()=>true)=>{let b=1e9,r=null;for(const o of L){if(!f(o))continue;const d=dist(o.pos||o);if(d<b){b=d;r=o}}return r&&{o:r.pos||r,d:b,a:r}};
function hud(){const p=sim.player,m=[['С',Math.PI],['В',Math.PI/2],['Ю',0],['З',-Math.PI/2]];let threat=null,goal='';
  if(kind=='ibex'){const h=p.herd&&best(p.herd.m,a=>!a.player&&!a.dead);if(h&&h.d>18)m.push(['herd',bear(h.o)]);const s=best(sim.salt,s=>!s.done);if(s)m.push(['salt',bear(s.o),s.d]);if(p.food<65){const f=best(sim.food,f=>f.amt>.4);if(f)m.push(['food',bear(f.o)])}
    const T_=sim.threat;if(T_&&sim.pressure>.10){const near=D3(T_);const known=T_.state=='charge'||T_.grab||sim.playerSees(T_,near)||near<22;if(known)m.push(['danger',bear(T_.pos)]);threat={a:bear(T_.pos)+(known?0:Math.sin(sim.time*.7)*.45),v:known?sim.pressure*1.3:(sim.pressure-.12)*.8}}
    if(sim.stats.salt>1&&!sim.stats.summit)m.push(['peak',bear(peak)])}
  else{const h=best(sim.animals,a=>a.kind=='ibex'&&!a.dead);if(h)m.push(['herd',bear(h.o),h.d]);const c=sim.carcass(p,250);if(c)m.push(['meat',bear(c.pos)]);const r=best(sim.animals,a=>a.kind=='leopard'&&!a.player&&!a.dead&&a.pack!==p);if(r&&r.d<60)m.push(['danger',bear(r.o)]);
    const w=h?Math.cos(bear(h.o)-Math.atan2(sim.wind.x,sim.wind.z)):0;if(w>.35&&h.d<160)m.hot=1;if(crouch&&h&&h.d<220)goal=w>.35?'Ветер выдаёт тебя':w<-.35?'Ветер за тебя':'Ветер боковой'}
  for(const x of MODS)if(x.marks)m.push(...x.marks(G));
  // одна главная цель: своя метка, иначе ближний солонец или стадо; под её значком — метры
  const main=m.find(x=>x[0]=='track')||m.find(x=>x[0]==(kind=='ibex'?'salt':'herd'));if(main&&main[2]>14)main[3]=main[0]=='herd'&&m.hot,main[2]=main[2]<100?Math.round(main[2]/5)*5:Math.round(main[2]/10)*10;for(const x of m)if(x!==main||x[2]<=14)x[2]=0;
  const q=current(G);if(!goal&&q&&!p.held)goal=q[4]>1?['{0} {1}/{2}',t(q[2][0]),Math.min(q[4],q[5](G)),q[4]]:q[2][0];
  const e=sim.edible(p);let g=null;
  if(p.held)g={a:p.struggle/need(p),b:1-p.hp/p.s.maxHp};else if(p.grab)g={a:1-p.grab.hp/p.grab.s.maxHp,b:p.grab.net?.3:p.grab.struggle/need(p.grab)};
  if(g){g.k=kind;g.h=p.held?'Вырывайся!':'Держи!';g.key=input.mode=='pad'?'A':'Пробел';g.n=taps}
  ui.hud({hp:p.hp/p.s.maxHp,en:p.energy/p.s.maxEnergy,food:p.food/100,yaw:cam.yaw,ctl:set.ctl,idle:(performance.now()-input.wakeT)/1000,wake:!!g||p.hp<40||p.pant>.8||sim.pressure>.5,teach:teachT>0,ordT:G.ordT||0,marks:m,threat,goal,grab:g,sky:!!p.sky,soar:!!(p.sky&&p.fly.soar),eat:e&&p.speed<2&&!p.held&&!p.sky?(eating?'Хватит':t(e.name).length<9?e.name:'Есть'):null,run:runLatch,alt:crouch})}
// авто-качество: если даже при низком разрешении рывки, спускаемся на ступень и запоминаем это
let lag=0;function stepDown(){lag=0;const n={ultra:'high',high:'medium',medium:'low'}[qname];if(!n)return;Store('autoq',n);quality(n);ft=16;last=performance.now()}
const D3=a=>Math.hypot(a.pos.x-sim.player.pos.x,a.pos.y-sim.player.pos.y,a.pos.z-sim.player.pos.z);
// ---------- кадр ----------
// ровный шаг времени: мелкая дрожь кадров не доходит до движения, накопленная разница возвращается незаметно
let evA=1/60,evE=0;function even(r){if(Math.abs(r-evA)>evA*.6){evA=r;evE=0;return r}evA=lerp(evA,r,.12);evE+=r-evA;const c=evE*.12;evE-=c;return evA+c}
// снижение разрешения не помогло — значит, дело не в нём: возвращаем чёткость и ждём
let hoT=0,ft0=0,dn=0;
function frame(now){
  if(document.hidden)return;let raw=(now-last)/1000;last=now;if(!(raw>0&&raw<1))raw=1/60;const rdt=even(Math.min(raw,.05));
  ft=lerp(ft,raw*1000,.06);fpsN++;if(now-fpsT>500){if(set.fps)$('fps').textContent=`${Math.round(fpsN*1000/(now-fpsT))} к/с, ${post.W}×${post.H}, ${ren.info.render.triangles/1e3|0} тыс. треуг.`;fpsN=0;fpsT=now}
  if(set.dyn&&state!='load'&&(ftT+=rdt)>1.1){ftT=0;const o=res;hoT-=1.1;if(ft>21&&hoT<=0){if(!dn)ft0=ft;res=Math.max(.55,res-.09);if(++dn>=4&&ft>ft0*.94&&ft<36){res=1;dn=0;hoT=40}}else{dn=0;if(ft<18.2&&res<1)res=Math.min(1,res+.04)}if(o!=res)resize();lag=set.quality=='auto'&&!Q.get('q')&&res<=.56&&ft>30&&state=='play'&&!paused?lag+1:0;if(lag>3)stepDown()}
  slow=G.net?0:Math.max(0,slow-rdt);timeScale=damp(timeScale,slow>0?.38:1,slow>0?14:5,rdt);const dt=(paused||G.hold)&&!G.net?0:rdt*timeScale;
  const P=sim.player;
  for(const m of MODS)m.tick&&m.tick(G,rdt);
  if(dt>0){if(state=='play'&&!paused&&!G.hold)control(rdt);else if(state=='play')P.want.speed=0;if(paused&&!G.net)return G.cover?0:draw(now,0,rdt);const n=dt>.022?2:1;for(let i=0;i<n;i++)sim.step(dt/n);events();if(state=='play'){tutorial();saveT+=dt;if(saveT>15){saveT=0;save()}}
    if(overT){overT+=rdt;if(overT>3&&state=='play')over()}}
  draw(now,dt,rdt);
}
const KEYL=[[-.30,.025],[-.18,.020],[-.09,.023],[-.04,.034],[0,.040],[.9,.195]];
function keyL(e){let i=0;while(i<KEYL.length-2&&e>KEYL[i+1][0])i++;const a=KEYL[i],b=KEYL[i+1];return lerp(a[1],b[1],clamp((e-a[0])/(b[0]-a[0])))}
function draw(now,dt,rdt){const P=sim.player,c=cam.c;seasons(rdt);input.fight=state=='play'&&!!(P.held||P.grab);
  views.update(dt,sim,c);const v=views.get(P);
  if(state=='menu'||state=='load'){menuA=WORLD.menu.cam+.2*Math.sin((menuT+=rdt)*.08);const y=P.pos.y+.85,R=c.aspect<1?5.2:4.1,sh=c.aspect<1?0:1.2;cam.fov=c.fov=42;c.updateProjectionMatrix();const cx=P.pos.x+Math.sin(menuA)*R,cz=P.pos.z+Math.cos(menuA)*R;c.position.set(cx,Math.max(y+.35,hf.height(cx,cz)+.55),cz);c.lookAt(P.pos.x-Math.cos(menuA)*sh,y+(c.aspect<1?-.5:-.05),P.pos.z+Math.sin(menuA)*sh);c.updateMatrixWorld()}
  else if(dt>0||!cam.init){if(overT&&kind!='archer'){cam.mode=0;cam.yaw+=rdt*.12}cam.update(rdt,P,v,kind=='archer'?0:input.lookT)}
  if(P.held||P.grab)cam.shake(.045);
  // шаги: звук, пыль, отпечатки
  {const w=P.sky&&views.get(P)?.wings;if(w&&dt>0&&(sparkT-=dt)<0){sparkT=.10;for(const t of w.tips)props.fx.puff(t.x,t.y,t.z,{vx:0,vz:0,vy:-.15,s:.028,gs:.10,l:1.1,a:.45,g:.25,c:[.8,.9,1.25]})}} /* за концами крыльев тянется светлая пыль */
  let nw=0;if(dt>0)for(const[d,a,w]of views.near){if(d>60)break;const s=w.steps,hear=state=='play'&&(a===P||d<34&&nw++<2);for(let i=0;i<s.length;i+=4){const cat=a.kind=='leopard',sf=a.surf.kind,k=clamp(.35+a.speed/13,.3,1.3);if(hear)snd.step({x:s[i],y:s[i+1],z:s[i+2]},sf,s[i+3],cat,k*(a.crouch?.3:1)*a.scale,a.id,a===P);if(d<35){if(a.speed>5)props.fx.burst(s[i],s[i+1],s[i+2],sf,clamp((a.speed-4)/8)*(cat?.8:1),a.vel.x,a.vel.z);if(sf=='snow'||a.surf.snow>.3||sf=='scree'&&i%8==0)props.fx.print(s[i],s[i+1],s[i+2],a.n,a.yaw,cat,(cat?.15:.12)*a.scale,sf=='snow'?.75:.25)}}
    if(d<25&&a.slide>.35&&a.speed>2&&Math.random()<.5)props.fx.burst(a.pos.x,a.pos.y,a.pos.z,a.surf.kind,.9,a.vel.x,a.vel.z)}
  if(!q.shadow||1){let j=0;for(const[d,a]of views.near){if(j>9)break;const g=hf.height(a.pos.x,a.pos.z);props.fx.blob(j++,a,{y:g+.02,a:clamp(1-(a.pos.y-g)/4)*(q.shadow?.38:.75)})}for(;j<16;j++)props.fx.blob(j,null)}
  // свет
  atm.hour=sim.hour;if(sim.stormOn!=null)atm.stormTarget=sim.stormOn?1:0;atm.cloud=.36+.16*Math.sin(sim.time*.011+sim.seed);
  const f=tmp.copy(P.pos).lerp(c.position,.25),tx=q.shadow?60/q.shadow:1;f.set(Math.round(f.x/tx)*tx,Math.round(f.y/tx)*tx,Math.round(f.z/tx)*tx);atm.update(dt,c,f);atm.storm=sim.storm;
  ter.updateShadow();ter.update(c);props.update(dt,c,sim,P);
  props.fx.su.uPx.value=post.H/(2*Math.tan(c.fov*Math.PI/360));
  if((litN=(litN+1)%9)==0)litT=sunlit(P.pos);lit=fade>.98?litT:damp(lit,litT,1.6,rdt);atm.shade=1-lit; // глаз привыкает к тени горы
  // какой яркости ждём от открытого луга в этот час: кадр подстраивается только под отклонения от неё (тень горы, снег, лес)
  G.key=keyL(atm.elev)*lerp(1,.45,sim.storm);
  const e=atm.elev,target=lerp(1.60,1.36,ss(-.02,.30,e))*lerp(1,1.6,ss(-.02,-.12,e))*(1+.12*sim.storm)*(post.mt?1:lerp(2.45,1,lit));const snap=fade>.98;exp=snap?target:damp(exp,target,1.2,rdt);   // под чёрным экраном (вход в игру, выход в меню) яркость берётся сразу, а не подплывает
  const s=sunScr.copy(U.uSun.value).multiplyScalar(5000).add(c.position).project(c);const vis=s.z<1?1-ss(.9,1.5,Math.max(Math.abs(s.x),Math.abs(s.y))):0;s.set(s.x*.5+.5,s.y*.5+.5,vis*(1-sim.storm)*(e>-.02?1:.0));
  hurt=Math.max(0,hurt-rdt*1.3);fade=damp(fade,overT>1.9&&state=='play'?.35:0,overT?1.2:2.2,rdt);const lowhp=state=='play'?ss(35,8,P.hp)*.35*(1+.4*Math.sin(now*.006)):0,pr=state=='play'?sim.pressure:0;
  ren.info.reset();post.render(scene,c,{sun:s,exp,dt:rdt,fast:snap,key:G.key||.5,lo:.5,blur:state=='play'&&q.bloom?ss(9.5,16,P.speed)*.8*(set.shake>.02?1:.2)+(slow>0?.25:0):0,hurt:clamp(hurt*.8+lowhp),fear:clamp((pr-.3)*1.1),fade,t:now*.001,grain:q.bloom?1:.4});
  if(state=='play'&&!paused&&(hudT-=rdt)<0){hudT=.066;teachT-=.066;G.ordT=(G.ordT||0)-.066;hud();input.quiet=ui.quiet}if(state=='play'&&!paused)for(const m of MODS)m.update&&m.update(G,rdt);if(!G.hold)ui.tick(rdt);
  tmp.copy(c.position);snd.update(rdt,{lis:{x:tmp.x,y:tmp.y,z:tmp.z,rx:-Math.cos(cam.yaw),rz:Math.sin(cam.yaw)},storm:sim.storm,speed:state=='play'&&!paused?P.speed:0,threat:paused?0:pr,pant:state=='play'&&!paused?P.pant:0,hp:state=='play'&&!paused&&!P.dead?P.hp:100,night:sim.night,alt:ss(150,900,c.position.y),menu:state!='play',cat:kind=='leopard',sea:sea.w,hour:sim.hour,tree:treeN=damp(treeN,ss(WORLD.treeLine+90,WORLD.treeLine-90,c.position.y),1,rdt)});
}
window.__g={get sim(){return sim},get cam(){return cam},get state(){return state},get res(){return res},get post(){return post},get views(){return views},get q(){return qname},get ren(){return ren},get ter(){return ter},get props(){return props},get sea(){return sea},get hf(){return hf},input,ui,play,frame,snd,VERSION};
for(const m of MODS)m.init&&m.init(G);
ui.onLang=()=>{if(state=='menu')ui.menuText&&ui.menuText()};ui.menuText=menuText;
boot().catch(e=>{console.error(e);fail('Не получилось загрузить горы. Проверь связь и обнови страницу.')});
