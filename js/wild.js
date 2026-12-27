// ДИКИЕ ЗВЕРИ. Без графики — проверяется в node. Живут вокруг игрока: появляются вдали, пасутся, пугаются, охотятся друг на друга и на козерога.
// Новый зверь — строка в BEASTS (модель с тем же id лежит в assets/beasts, см. tools/beasts/list.mjs).
import {clamp,damp,dampA,wrapA,rng,ss} from './util.js';import {COMBAT} from './config.js';
// id: названия ×4; k: prey — добыча, pred — хищник, bird — птица; hp; vol — вес в пищевой цепи; run — бег, м/с; n — сколько вместе; alt — высоты; w — как часто; fear — с какого расстояния бежит; meat; dmg — урон укуса; bold — нападает на игрока; xp
export const BEASTS={
 argali:{nm:['Аргали','Argali','아르갈리','Argali'],k:'prey',hp:75,vol:5,run:11.5,n:[3,6],alt:[180,760],w:1.2,fear:46,meat:70,xp:70},
 maral:{nm:['Марал','Maral','마랄사슴','Maral'],k:'prey',hp:110,vol:6,run:12.5,n:[2,4],alt:[60,460],w:1,fear:52,meat:110,xp:90},
 roe:{nm:['Косуля','Roe deer','노루','Karaca'],k:'prey',hp:42,vol:3,run:12,n:[1,3],alt:[60,420],w:1.1,fear:44,meat:36,xp:45},
 moose:{nm:['Лось','Moose','말코손바닥사슴','Sığın'],k:'prey',hp:200,vol:8,run:10.5,n:[1,2],alt:[40,300],w:.5,fear:34,meat:180,xp:150,dmg:18},
 yak:{nm:['Як','Yak','야크','Yak'],k:'prey',hp:230,vol:9,run:8.5,n:[2,5],alt:[200,820],w:.8,fear:26,meat:200,xp:160,dmg:20},
 kulan:{nm:['Кулан','Kulan','쿨란','Kulan'],k:'prey',hp:115,vol:6,run:13.5,n:[3,6],alt:[60,340],w:.8,fear:60,meat:110,xp:95},
 horse:{nm:['Дикая лошадь','Wild horse','야생마','Yabani at'],k:'prey',hp:140,vol:7,run:13.5,n:[2,5],alt:[60,360],w:.7,fear:56,meat:130,xp:110},
 markhor:{nm:['Винторогий козёл','Markhor','마코르염소','Burma boynuzlu keçi'],k:'prey',hp:80,vol:5,run:10.5,n:[2,5],alt:[260,860],w:1,fear:44,meat:70,xp:75},
 urial:{nm:['Уриал','Urial','우리알','Urial'],k:'prey',hp:55,vol:4,run:10.5,n:[3,6],alt:[120,620],w:1,fear:40,meat:50,xp:50},
 boar:{nm:['Кабан','Wild boar','멧돼지','Yaban domuzu'],k:'prey',hp:95,vol:5,run:9.5,n:[2,4],alt:[40,330],w:.8,fear:22,meat:80,xp:85,dmg:16},
 hare:{nm:['Заяц','Hare','산토끼','Tavşan'],k:'prey',hp:10,vol:1,run:13,n:[1,2],alt:[40,900],w:1.3,fear:24,meat:12,xp:25},
 rabbit:{nm:['Кролик','Rabbit','굴토끼','Ada tavşanı'],k:'prey',hp:8,vol:1,run:9.5,n:[2,4],alt:[40,420],w:.9,fear:20,meat:9,xp:18},
 vole:{nm:['Полёвка','Vole','들쥐','Tarla faresi'],k:'prey',hp:3,vol:.2,run:3.4,n:[2,4],alt:[40,800],w:.6,fear:8,meat:3,xp:6},
 hedgehog:{nm:['Ёж','Hedgehog','고슴도치','Kirpi'],k:'prey',hp:12,vol:.5,run:1.6,n:[1,1],alt:[40,380],w:.5,fear:7,meat:5,xp:12},
 raccoon:{nm:['Енот','Raccoon','너구리','Rakun'],k:'prey',hp:24,vol:1.6,run:7.5,n:[1,2],alt:[40,330],w:.6,fear:20,meat:16,xp:25},
 pheasant:{nm:['Фазан','Pheasant','꿩','Sülün'],k:'bird',hp:6,vol:.8,run:6,n:[1,3],alt:[40,420],w:.8,fear:16,meat:9,xp:20,up:7},
 goose:{nm:['Горный гусь','Bar-headed goose','줄기러기','Hint kazı'],k:'bird',hp:10,vol:1,run:7,n:[3,5],alt:[40,520],w:.6,fear:22,meat:14,xp:20,up:9},
 duck:{nm:['Утка','Duck','오리','Ördek'],k:'bird',hp:6,vol:.8,run:6.5,n:[2,5],alt:[40,260],w:.6,fear:17,meat:9,xp:16,up:8},
 lizard:{nm:['Ящерица','Lizard','도마뱀','Kertenkele'],k:'prey',hp:3,vol:.2,run:3.2,n:[1,2],alt:[40,620],w:.4,fear:6,meat:2,xp:6,warm:1},
 snake:{nm:['Змея','Snake','뱀','Yılan'],k:'pred',hp:14,vol:1,run:2.2,n:[1,1],alt:[40,480],w:.4,fear:0,meat:6,xp:25,dmg:9,bold:2.2,warm:1},
 fox:{nm:['Лиса','Fox','여우','Tilki'],k:'pred',hp:30,vol:2,run:10,n:[1,1],alt:[40,640],w:.9,fear:26,meat:16,xp:40,dmg:8},
 corsac:{nm:['Корсак','Corsac fox','코사크여우','Korsak tilkisi'],k:'pred',hp:24,vol:1.6,run:9.5,n:[1,2],alt:[60,420],w:.6,fear:24,meat:13,xp:35,dmg:7},
 snowfox:{nm:['Песец','Arctic fox','북극여우','Kutup tilkisi'],k:'pred',hp:24,vol:1.6,run:9.5,n:[1,2],alt:[480,1200],w:.8,fear:22,meat:13,xp:35,dmg:7},
 wolf:{nm:['Волк','Wolf','늑대','Kurt'],k:'pred',hp:70,vol:5.5,run:11.6,n:[3,5],alt:[60,700],w:.8,fear:0,meat:45,xp:90,dmg:11,bold:42},
 lynx:{nm:['Рысь','Lynx','스라소니','Vaşak'],k:'pred',hp:55,vol:4,run:12.2,n:[1,1],alt:[100,720],w:.7,fear:16,meat:30,xp:80,dmg:12,bold:20},
 bear:{nm:['Медведь','Bear','곰','Ayı'],k:'pred',hp:260,vol:9.5,run:9.6,n:[1,1],alt:[60,600],w:.45,fear:0,meat:170,xp:220,dmg:24,bold:18},
 owl:{nm:['Полярная сова','Snowy owl','흰올빼미','Kar baykuşu'],k:'bird',hp:14,vol:1.4,run:9,n:[1,1],alt:[200,1200],w:.5,fear:30,meat:8,xp:30,fly:1,dmg:20},
 crow:{nm:['Ворон','Raven','까마귀','Kuzgun'],k:'bird',hp:8,vol:.9,run:9,n:[2,4],alt:[40,1200],w:.7,fear:14,meat:5,xp:14,up:6},
};
const D=(a,b)=>Math.hypot(a.pos.x-b.pos.x,a.pos.z-b.pos.z),TAU=Math.PI*2;
export class Wild{
  // M — описание моделей (assets/beasts/beasts.json): длина клипов и скорость, с которой ноги не скользят
  constructor(sim,M,o={}){this.sim=sim;this.M=M;this.a=[];this.max=o.max??22;this.ids=Object.keys(BEASTS).filter(k=>M[k]);this.ready=o.ready||(()=>true);this.ask=o.ask||(()=>{});this.r=rng((sim.seed||1)*53+(o.salt||7));this.t=0;this.nid=1;this.ev=[];this.pk=null}
  emit(t,o){this.ev.push({t,...o})}
  pick(p){const y=this.sim.hf.base(p.x,p.z),win=this.sim.winter||0,sn=this.sim.hf.surface(p.x,p.z).snow>.5,hun=this.a.some(a=>!a.dead&&a.b.k=='pred'&&a.b.vol>1.5);const L=this.ids.filter(k=>{const b=BEASTS[k];return y>b.alt[0]&&y<b.alt[1]&&!(b.warm&&(win>.4||sn||this.sim.night>.5))&&this.a.filter(a=>a.k==k&&!a.dead).length<(b.vol>4?6:4)&&!(b.bold>10&&this.a.some(a=>!a.dead&&BEASTS[a.k].bold>10&&a.k!=k&&b.vol>5))});
    let s=0;const w=L.map(k=>s+=BEASTS[k].w*(this.a.some(a=>a.k==k)?.35:1)*(k=='snowfox'&&sn?2.5:1)*(BEASTS[k].k=='pred'&&BEASTS[k].vol>1.5&&!hun?4:1)),x=this.r()*s;return L[w.findIndex(v=>v>=x)]}
  spawn(k,x,z,n){const b=BEASTS[k],g={k,x,z,t:0,goal:null},L=[];n=n??Math.round(b.n[0]+this.r()*(b.n[1]-b.n[0]));for(let i=0;i<n;i++){const an=this.r()*TAU,q=i?1.5+this.r()*(2+b.vol*.5):0,X=x+Math.cos(an)*q,Z=z+Math.sin(an)*q;
      const s=(i&&i==n-1&&n>2?.66:.9+this.r()*.16),a={id:this.nid++,k,g,b,kind:'beast',pos:{x:X,y:this.sim.hf.height(X,Z),z:Z},vel:{x:0,y:0,z:0},yaw:this.r()*TAU,speed:0,want:0,dir:0,st:'calm',t:this.r()*4,scale:s,s:{size:1,maxHp:b.hp*s,sprint:b.run},hp:b.hp*s,meat:b.meat*s,dead:false,ground:true,held:null,air:0,stun:0,cd:0,aware:0,n:{x:0,y:1,z:0},clip:'',u:this.r(),prev:'',pu:0,mix:1,fall:0,tired:0,food:this.r()*60,rest:0,steer:0,stT:0,roll:0,p:0,bob:0};L.push(a);this.a.push(a)}return L}
  populate(P){if((this.pk-=1)>0||this.a.filter(a=>!a.dead).length>=this.max)return;for(let i=0;i<8;i++){const an=this.r()*TAU,q=this.first?55+this.r()*60:85+this.r()*75,x=P.x+Math.cos(an)*q,z=P.z+Math.sin(an)*q,hf=this.sim.hf;if(Math.abs(x)>hf.half-190||Math.abs(z)>hf.half-190||hf.normal(x,z,3).y<.80)continue;
      if(!this.first&&hf.visible(P.x,P.y+1.4,P.z,x,hf.height(x,z)+1,z)&&q<115)continue;const k=this.pick({x,z});if(!k)return;if(!this.ready(k)){this.ask(k);return}this.spawn(k,x,z);this.pk=this.first?0:2;return}}
  step(dt){const S=this.sim,P=S.player;if(!P)return;this.t+=dt;if((this.pt=(this.pt||0)-dt)<0){this.pt=this.first?.25:1;this.a=this.a.filter(a=>D(a,P)<(a.dead?170:260)&&!(a.dead&&(a.deadT>150||a.meat<=0&&a.deadT>6)));this.populate(P.pos);if(this.a.length>this.max*.7)this.first=false}
    // кого звери боятся: барсы мира и крупные хищники из своих
    if((this.ft=(this.ft||0)-dt)<0){this.ft=.3;this.foes=S.animals.filter(q=>!q.dead&&q.kind!='ibex'&&D(q,P)<300);this.hunters=this.a.filter(q=>!q.dead&&q.b.k=='pred'&&q.b.vol>=1.5)}
    for(const a of this.a){a.dt=dt;a.t-=dt;a.cd-=dt;a.stun-=dt;if(a.dead){a.deadT+=dt;a.speed=damp(a.speed,0,5,dt);a.fall=Math.min(1,a.fall+dt*2.4);this.move(a,dt);this.anim(a,dt);continue}
      if(a.stun>0)a.want=0;else if((a.thT=(a.thT||0)-dt)<0){a.thT=.14+this.r()*.08;a.b.k=='pred'?this.pred(a,P):this.prey(a,P)}
      if(a.want>a.b.run*.6)a.tired+=dt;else a.tired=Math.max(0,a.tired-dt*.6);this.move(a,dt);this.anim(a,dt)}
    this.contact(P,dt)}
  threat(a){let b=1e9,w=null;const see=q=>{const d=D(a,q),hid=q.crouch?(q.speed<.3?.18:.32):q.speed>6?1.15:.75;const lim=a.b.fear*hid*(q.sky?1.3:1);if(d<lim&&d<b&&(hid<.4||d<14||this.sim.hf.visible(a.pos.x,a.pos.y+1,a.pos.z,q.pos.x,q.pos.y+1,q.pos.z))){b=d;w=q}};
    for(const q of this.foes||[])see(q);for(const q of this.hunters||[])if(q!==a&&q.b.vol>a.b.vol*.45&&q.k!=a.k&&(q.st=='hunt'||D(a,q)<a.b.fear*.4))see(q);if(this.sim.player.kind=='ibex'&&a.b.vol<2&&D(a,this.sim.player)<a.b.fear*.35){const d=D(a,this.sim.player);if(d<b){b=d;w=this.sim.player}}return w&&{w,d:b}}
  head(a,x,z){a.dir=Math.atan2(x-a.pos.x,z-a.pos.z)}
  prey(a,P){const T=this.threat(a),r=this.r,g=a.g;
    if(T){a.by=T.w;if(a.st!='flee'){a.st='flee';a.jk=0;a.rest=0;for(const q of this.a)if(q.g===g&&q!==a&&!q.dead&&q.st!='flee'){q.st='flee';q.by=T.w;q.t=3+r()*2;q.thT=r()*.5}}a.t=4+r()*2}
    if(a.st=='flee'){const w=a.by;if(!w||a.t<0&&D(a,w)>a.b.fear*1.2){a.st='calm';a.t=1+r()*3;a.want=0;return}const d=D(a,w),aw=Math.atan2(a.pos.x-w.pos.x,a.pos.z-w.pos.z);
      if(a.b.dmg&&a.b.k=='prey'&&d<3.2&&a.hp<a.s.maxHp*.75&&a.cd<0&&w===P){a.st='turn';a.t=1.1;return} // секач и як разворачиваются
      if((a.jt=(a.jt||0)-.18)<0){a.jt=.6+r()*1.1;a.jk=(r()-.5)*(d<12?1.7:.7)}a.dir=aw+a.jk;a.want=a.b.run*(a.scale<.8?.86:1)*(a.tired>9?.74:1);if(a.b.up&&!a.fl&&d<a.b.fear*.7)a.fl=1;return}
    if(a.st=='turn'){this.head(a,a.by.pos.x,a.by.pos.z);a.want=a.b.run*.7;const d=D(a,a.by);if(d<1.7+a.b.vol*.08&&a.cd<0){a.cd=2.4;this.bite(a,a.by,'horns');a.st='flee';a.t=4}if(a.t<0)a.st='flee',a.t=3;return}
    if(a.b.fly){this.soar(a,P);return}
    if(!g.goal||(g.t-=.16/3)<0){g.goal={x:g.x+(r()-.5)*70,z:g.z+(r()-.5)*70};g.t=8+r()*10}
    if(a.t<0){if(a.st=='calm'&&r()<.55){a.st='walk';a.t=3+r()*5;a.gx=g.goal.x+(r()-.5)*9;a.gz=g.goal.z+(r()-.5)*9}else{a.st='calm';a.t=3+r()*8;a.eat=r()<.6}}
    if(a.st=='walk'){this.head(a,a.gx,a.gz);a.want=this.walk(a);if(Math.hypot(a.gx-a.pos.x,a.gz-a.pos.z)<2)a.t=-1}else a.want=0}
  walk(a){const c=this.M[a.k].clips.walk;return Math.max(.25*Math.sqrt(this.M[a.k].h),(c?c.v:.5)*1.15)*a.scale}
  soar(a,P){a.fl=1;a.orb=(a.orb||a.id)+.16*.35;const c=a.g;a.want=a.b.run*.7;const q=a.q;if(q&&!q.dead&&D(a,q)<60){this.head(a,q.pos.x,q.pos.z);a.dive=D(a,q)<14?1:0;a.want=a.b.run*1.2;if(D(a,q)<1&&a.air<1.4){this.kill(q,a);a.q=null;a.dive=0;a.food=100}return}a.q=null;a.dive=0;if(a.food<40)a.q=this.near(a,55,.8);this.head(a,c.x+Math.cos(a.orb)*32,c.z+Math.sin(a.orb)*32)}
  near(a,R,vol){let b=R,w=null;for(const q of this.a)if(q!==a&&!q.dead&&q.k!=a.k&&q.b.vol<=vol&&q.air<2){const d=D(a,q);if(d<b){b=d;w=q}}return w}
  pred(a,P){const r=this.r,b=a.b;a.food-=.16*.5;const T=b.fear?this.threat(a):null;
    if(T&&a.st!='rest'&&!(b.bold&&T.d>8)){a.st='flee';a.by=T.w;a.t=4}
    if(a.st=='flee'){const w=a.by;if(!w||a.t<0){a.st='calm';a.t=2;return}a.dir=Math.atan2(a.pos.x-w.pos.x,a.pos.z-w.pos.z)+Math.sin(a.t*2)*.3;a.want=b.run;return}
    if(a.st=='eat'){const c=a.q;if(!c||c.meat<=0||a.food>=100){a.st='rest';a.t=14+r()*16;a.q=null;a.want=0;return}if(D(a,c)>1.1+c.b.vol*.09){this.head(a,c.pos.x,c.pos.z);a.want=this.walk(a)*1.4}else{a.want=0;a.eat=true;a.yaw=dampA(a.yaw,Math.atan2(c.pos.x-a.pos.x,c.pos.z-a.pos.z),4,.16);c.meat-=.16*1.6;a.food+=.16*5}return}
    if(a.st=='hunt'){const q=a.q,d=q&&D(a,q),me=q===P;if(!q||q.dead||q.gone||a.t<0||d>90||a.tired>(b.bold>30?22:13)||me&&(P.sky||P.held)){a.st='rest';a.t=9+r()*10;a.want=0;a.q=null;if(me&&!P.dead)this.emit('lost',{a});return}
      const st=me&&this.steep(P)>43&&P.pos.y>a.pos.y+1.5;if(st){a.crag=(a.crag||0)+.16;if(a.crag>3.5){a.t=-1;return}}else a.crag=0; // на кручу за козерогом хищник не лезет
      const pack=this.a.filter(o=>o.g===a.g&&!o.dead).indexOf(a),s=pack>0&&d>7?(pack&1?1:-1)*(.35+.18*pack):0,tt=Math.min(.7,d/18);this.head(a,q.pos.x+(q.vel?.x||0)*tt,q.pos.z+(q.vel?.z||0)*tt);a.dir+=s;a.want=a.k=='wolf'&&d>34?b.run*.6:b.run*(me?.98:b.vol<=2?1.28:1.14);
      const R=1.2+(q.b?q.b.vol*.07:.4)+b.vol*.05;if(d<R&&a.cd<0&&Math.abs(q.pos.y-a.pos.y)<1.8){a.cd=1.5+r()*.6;a.lunge=1;me?this.bite(a,P,'beast'):this.hit(q,b.dmg*(1.8+r()),a)}return}
    // спокойствие: отдых, обход, поиск добычи
    if(b.bold&&a.st!='rest'&&!P.dead&&!P.sky&&(b.bold<5||P.kind!='leopard'||a.k=='bear')){const d=D(a,P),lim=b.bold*(P.kind=='leopard'?.5:1)*(P.crouch?.5:1);if(d<lim&&this.t>(this.truce||0)&&(b.bold<5||a.food<70||d<9)){for(const o of this.a)if(o.g===a.g&&!o.dead){o.st='hunt';o.q=P;o.t=15+r()*5;o.tired=0}this.truce=this.t+(b.bold<5?12:55);this.emit('attack',{a});return}}
    if(a.food<55&&a.st!='rest'){const c=this.a.find(q=>q.dead&&q.meat>4&&q.pos&&D(a,q)<60);if(c){a.st='eat';a.q=c;a.t=60;return}const q=b.vol>=1.4&&this.near(a,b.vol>5?85:55,b.vol*(a.k=='wolf'?1.25:.75));if(q){for(const o of this.a)if(o.g===a.g&&!o.dead){o.st='hunt';o.q=q;o.t=16;o.tired=0}return}}
    const g=a.g;if(!g.goal||(g.t-=.16/3)<0){const near=b.bold>10&&P.kind=='ibex'&&r()<.6?P.pos:a.pos;g.goal={x:near.x+(r()-.5)*(near===a.pos?150:50),z:near.z+(r()-.5)*(near===a.pos?150:50)};g.t=16+r()*14}
    if(a.t<0){a.st=a.st=='walk'?'calm':'walk';a.t=a.st=='walk'?8+r()*9:2+r()*5;a.eat=false}
    if(a.st=='walk'){const i=a.id%5;this.head(a,g.goal.x+Math.sin(i*2.4)*4,g.goal.z+Math.cos(i*2.4)*4);a.want=this.walk(a)*(a.k=='wolf'?1.5:1.1)}else a.want=0}
  steep(q){return Math.acos(clamp(q.n?.y??1,0,1))*57.3}
  bite(a,P,why){const S=this.sim,d=a.b.dmg*a.scale*(S.dmg||1)*(P.kind=='leopard'?.6:1);if(P.net||P.dead)return;P.hurt(d,why);const dx=P.pos.x-a.pos.x,dz=P.pos.z-a.pos.z,l=Math.hypot(dx,dz)||1,k=1+a.b.vol*.35;P.vel.x+=dx/l*k;P.vel.z+=dz/l*k;this.emit('bite',{a,q:P})}
  hit(q,n,by){if(q.dead)return;q.hp-=n;q.stun=Math.max(q.stun,.35);this.emit('wound',{a:q,by});if(q.hp<=0)this.kill(q,by);else if(q.b.k!='pred'||q.b.fear){q.st='flee';q.by=by;q.t=5}else if(by===this.sim.player){q.st='hunt';q.q=by;q.t=12}}
  kill(q,by){q.dead=true;q.hp=0;q.deadT=0;q.want=0;q.fl=0;q.killer=by;q.side=this.r()<.5?-1:1;q.clip='';this.emit('kill',{a:q,by})}
  // движение: поворот, склон, стены, полёт
  move(a,dt){const hf=this.sim.hf,p=a.pos;if(!a.dead){
      if(a.want>.05&&(a.stT-=dt)<0){a.stT=.15+a.id%5*.012;const y0=hf.height(p.x,p.z),L=2+a.want*.35,mx=a.fl?9:a.b.vol<2?1.35:1.15;let b=1e9,s=a.dir;for(const o of[0,.4,-.4,.9,-.9,1.6,-1.6,2.5]){const h=a.dir+o,x=p.x+Math.sin(h)*L,z=p.z+Math.cos(h)*L,g=(hf.height(x,z)-y0)/L;let c=Math.abs(o)+Math.abs(wrapA(h-a.steer))*.15+(g>mx?6+g:Math.max(0,g)*.5)+(-g>mx*1.25?6-g:0);if(Math.abs(x)>hf.half-150||Math.abs(z)>hf.half-150)c+=9;if(c<b){b=c;s=h}}a.steer=s}
      if(a.want>.05){const m=(a.want>a.b.run*.5?4.6:2.4)*dt,d=wrapA(a.steer-a.yaw);const t=clamp(d*(1-Math.exp(-8*dt)),-m,m);a.yaw=wrapA(a.yaw+t);a.roll=damp(a.roll,clamp(-t/Math.max(dt,1e-3)*a.speed*.012,-.35,.35),6,dt)}else a.roll=damp(a.roll,0,5,dt);
      const up=Math.max(0,(a.n.x*-Math.sin(a.yaw)+a.n.z*-Math.cos(a.yaw))/Math.max(.3,a.n.y));a.speed=damp(a.speed,a.stun>0?0:a.want*(a.fl?1:1/(1+up*.8)),a.want>a.speed?2.6:3.6,dt)}
    const vx=Math.sin(a.yaw)*a.speed+(a.kx||0),vz=Math.cos(a.yaw)*a.speed+(a.kz||0);if(a.kx||a.kz){a.kx=damp(a.kx,0,3,dt);a.kz=damp(a.kz,0,3,dt);if(Math.abs(a.kx)+Math.abs(a.kz)<.05)a.kx=a.kz=0}
    p.x+=vx*dt;p.z+=vz*dt;const T=hf.treeAt&&hf.treeAt(p.x,p.z);if(T&&!a.fl){const dx=p.x-T.x,dz=p.z-T.z,d=Math.hypot(dx,dz)||1,m=T.r+.25+a.b.vol*.03;if(d<m){p.x=T.x+dx/d*m;p.z=T.z+dz/d*m}}
    a.vel.x=vx;a.vel.z=vz;const h=hf.height(p.x,p.z);
    // птицы: взлёт и посадка; прыжок убитого в воздухе — падение
    if(a.fl&&!a.dead){const H=a.b.fly?(a.dive?.5:8+3*Math.sin(this.t*.3+a.id)):a.b.up;a.air=damp(a.air,H,a.dive?2.2:1.1,dt);if(!a.b.fly&&a.st!='flee')a.fl=0}else if(a.air>0){a.air=a.dead?Math.max(0,a.air-dt*(4+a.air)):damp(a.air,0,1.4,dt);if(a.air<.05)a.air=0}
    p.y=h+a.air;a.ground=a.air<.1;const e=clamp(a.b.vol*.09,.2,.8),N=hf.normal(p.x,p.z,e,a.nn||(a.nn={}));const k=1-Math.exp(-9*dt),f=a.air>.4?0:1;a.n.x+=(N.x*f-a.n.x)*k;a.n.y+=((f?N.y:1)-a.n.y)*k;a.n.z+=(N.z*f-a.n.z)*k}
  // выбор клипа и ход кадров; доля шага связана со скоростью, чтобы ступни не скользили
  anim(a,dt){const C=this.M[a.k].clips,sc=a.scale;let c,rate;const run=C.run&&(a.speed>(C.walk?C.walk.v*sc*2.6:.05));
    if(a.dead)c=C.die?'die':a.clip||(C.idle?'idle':Object.keys(C)[0]);else if(a.air>.3&&C.fly)c='fly';else if(a.lunge>0&&C.jump)c='jump';else if(a.speed>.12)c=run?'run':C.walk?'walk':'run';else c=a.eat&&C.eat?'eat':C.idle?'idle':C.walk?'walk':'run';
    if(!C[c])c=C.idle?'idle':Object.keys(C)[0];
    a.lunge=Math.max(0,(a.lunge||0)-dt*1.8);if(c!=a.clip){a.prev=a.clip;a.pu=a.u;a.mix=a.prev?0:1;if(!(c=='run'&&a.prev=='walk'||c=='walk'&&a.prev=='run'))a.u=c=='die'?0:this.r();a.clip=c}
    const K=C[c],v=(K.v||this.M[a.k].h*.55)*sc;if(c=='walk'||c=='run'){const lim=c=='run'?1/Math.max(.30,K.d*.55):Math.min(1/K.d*4.5,3.4);rate=Math.min(a.speed/v/K.d,lim);if(a.speed<.12)rate=0}else rate=1/K.d;
    if(a.dead&&c!='die')rate=0;a.rate=rate;if(c=='die')a.u=Math.min(.999,a.u+dt/K.d*.9);else a.u=(a.u+dt*rate)%1;a.mix=Math.min(1,a.mix+dt*5)}
  // ---------- игрок ----------
  // ближайший зверь перед игроком
  front(P,R,cos=.35){const fx=Math.sin(P.yaw),fz=Math.cos(P.yaw);let b=1e9,t=null;for(const q of this.a){if(q.dead)continue;const dx=q.pos.x-P.pos.x,dz=q.pos.z-P.pos.z,d=Math.hypot(dx,dz)||1,e=d-q.b.vol*.06,c=(dx*fx+dz*fz)/d;if(e>R||c<cos&&d>1.2||Math.abs(q.pos.y-P.pos.y)>(R>4?6:2.2))continue;const s=d*(1.7-c);if(s<b){b=s;t=q}}return t&&{q:t,d:D(P,t),s:b}}
  // действие барса: рядом — удар и укус, дальше — бросок. true — действие занято зверем
  act(P){if(P.kind!='leopard'||P.sky||P.grab||P.cd>0||P.stun>0)return false;const c=this.front(P,2.3);if(c){this.maul(P,c.q,1);P.cd=.5;P.attack=1;this.sim.emit('swing',{a:P});return true}
    if(!P.ground||P.energy<COMBAT.leapCost*.5)return false;const f=this.front(P,COMBAT.leapRange,.5);if(!f)return false;const i=this.sim.leapTarget(P);if(i&&D(P,i)*1.1<f.d)return false;this.sim.leap(P,f.q);P.leapB=f.q;return true}
  maul(P,q,k){const n=24*k*(P.pow||1);q.stun=Math.max(q.stun,q.b.vol<3?1.4:.7);const dx=q.pos.x-P.pos.x,dz=q.pos.z-P.pos.z,l=Math.hypot(dx,dz)||1,m=6/(1+q.b.vol*.5);q.kx=(q.kx||0)+dx/l*m;q.kz=(q.kz||0)+dz/l*m;this.hit(q,n,P)}
  contact(P,dt){if(P.dead)return;
    // путь игрока за кадр — отрезок: при редких кадрах бросок не проскочит сквозь зверя
    const lx=this.lx??P.pos.x,lz=this.lz??P.pos.z,sx=P.pos.x-lx,sz=P.pos.z-lz,sl=sx*sx+sz*sz;this.lx=P.pos.x;this.lz=P.pos.z;const near=q=>{const u=sl>0&&sl<100?clamp(((q.pos.x-lx)*sx+(q.pos.z-lz)*sz)/sl):1;return Math.hypot(lx+sx*u-q.pos.x,lz+sz*u-q.pos.z)};
    if(P.kind=='leopard'){const fly=!P.ground||this.flew;this.flew=!P.ground;if(fly&&!P.sky&&(P.leapB||P.reach>0)){for(const q of this.a){if(q.dead)continue;const R=1.25+q.b.vol*.09;if(near(q)<R&&Math.abs(q.pos.y+.4-P.pos.y)<1.9){P.leapB=null;P.reach=0;P.vel.x*=.35;P.vel.z*=.35;P.attack=1;this.emit('pounce',{a:q});this.maul(P,q,2.4);break}}}else if(P.ground)P.leapB=null}
    else if(P.ram&&P.ram.go&&P.ram.t<.46){P.ram.w=P.ram.w||new Set();for(const q of this.a){if(q.dead||P.ram.w.has(q))continue;const f=this.front(P,2.0,.3);if(!f||f.q!==q)continue;P.ram.w.add(q);const pw=(.75+.75*clamp(P.ram.v/COMBAT.ramMax))*(P.pow||1),fx=Math.sin(P.yaw),fz=Math.cos(P.yaw),m=15*pw/(1+q.b.vol*.18);q.kx=fx*m;q.kz=fz*m;q.stun=1.4;P.vel.x*=.3;P.vel.z*=.3;this.emit('ram',{a:q});this.hit(q,COMBAT.ramDamage*pw,P);if(!q.dead&&q.b.k=='pred'){for(const o of this.a)if(o.g===q.g&&!o.dead&&(o===q||this.r()<.5)){o.st='flee';o.by=P;o.t=6}this.emit('repel',{a:q})}}}}
  carcass(P,r){let b=r,w=null;for(const q of this.a)if(q.dead&&q.meat>0){const d=D(P,q)-q.b.vol*.08;if(d<b){b=d;w=q}}return w}
}
