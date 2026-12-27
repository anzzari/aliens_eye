// Дикие звери в игре: показ, звуки, находки. Поведение — js/wild.js, модели — js/world/beasts.js, список моделей — tools/beasts/list.mjs.
import * as T from '../../vendor/three.module.js';
import {species,load,row,rowEnd} from '../world/beasts.js';import {Wild,BEASTS} from '../wild.js';import {t} from '../lang.js';import {Store} from '../ui.js';
let W=null,M=null,G,busy=false,on=true,seenT=0;const got=new Map(),bad=new Set(),m=new T.Matrix4(),q=new T.Quaternion(),q2=new T.Quaternion(),p=new T.Vector3(),s=new T.Vector3(),Y=new T.Vector3(0,1,0),n=new T.Vector3(),e=new T.Euler();
async function ask(k){if(busy||got.has(k)||bad.has(k))return;busy=true;try{const B=await load(k);got.set(k,B);G.scene.add(B.mesh)}catch(_){bad.add(k)}busy=false}
export const book=()=>{const b=Store('beasts');return Array.isArray(b)?b.filter(k=>BEASTS[k]):[]};
const name=a=>t(a.b.nm[0]),VOX={wolf:['snarl',.8],bear:['growl',.62],lynx:['hiss',1.1],fox:['snarl',1.5],corsac:['snarl',1.6],snowfox:['snarl',1.6],snake:['hiss',1.5],boar:['snort',.7],moose:['snort',.6],yak:['snort',.55],horse:['snort',.8],kulan:['snort',.9]};
const cry=(a,v=.6)=>{const x=VOX[a.k];if(x)G.snd.play(x[0],a.pos,v,x[1]);else if(a.b.vol>=3)G.snd.play('bleat',a.pos,v,.85);else G.snd.play('hiss',a.pos,v*.3,2)};
// где и как лежит тело зверя: этим же положением пользуются стрелы, застрявшие в нём
export function matrix(a,out){const B=got.get(a.k),D=B?B.M:W&&W.M[a.k];if(!D)return out.identity();const C=D.clips,die=a.clip=='die',f=a.dead&&!die?a.fall*a.fall*(3-2*a.fall):0,h=D.h*a.scale;
    // без своей анимации смерти зверь валится на бок
    n.set(a.n.x,a.n.y,a.n.z).normalize();q.setFromUnitVectors(Y,n).multiply(q2.setFromAxisAngle(Y,a.yaw));if(a.roll||f)q.multiply(q2.setFromEuler(e.set(0,0,a.roll+f*1.45*(a.side||1))));
    const lunge=a.lunge>0?Math.sin(a.lunge*Math.PI)*.14:0;if(lunge)q.multiply(q2.setFromEuler(e.set(-lunge,0,0)));
    return out.compose(p.set(a.pos.x,a.pos.y+f*(D.box[1][0]-D.box[0][0])*.42*a.scale+(a.b.up&&a.air>.3&&!C.fly?Math.sin(a.u*50)*.05:0)-(a.dead&&a.deadT>140?(a.deadT-140)*.1*h:0),a.pos.z),q,s.setScalar(a.scale))}
function draw(){const N=new Map();for(const a of W.a){const B=got.get(a.k);if(!B)continue;const i=N.get(a.k)||0;if(i>=16)continue;N.set(a.k,i+1);const C=B.M.clips,die=a.clip=='die',r1=C[a.clip]?(die?rowEnd:row)(B.M,a.clip,a.u):0,r0=a.prev&&C[a.prev]?row(B.M,a.prev,a.pu):r1;
matrix(a,m);B.mesh.setMatrixAt(i,m);B.ia.setXYZW(i,r0,r1,a.mix,0)}
  for(const[k,B]of got){const c=N.get(k)||0;B.mesh.count=c;B.mesh.visible=c>0;if(c){B.mesh.instanceMatrix.needsUpdate=true;B.ia.needsUpdate=true}}}
function heard(){const P=G.player,near=a=>Math.hypot(a.pos.x-P.pos.x,a.pos.z-P.pos.z);const st=G.sim.stats,snd=G.snd;
  for(const v of W.ev.splice(0)){const a=v.a,me=v.by===P||v.q===P;
    if(v.t=='kill'){if(near(a)<70&&!(me&&P.kind=='archer'))cry(a,.8);if(G.set.blood&&near(a)<90)G.fx.blood(a,1,.6);if(me){P.kind=='archer'||snd.play('good');st.prey=(st.prey||0)+1;st.preyXp=(st.preyXp||0)+a.b.xp;if(P.kind=='leopard'){G.ui.toast(['Добыча: {0}',name(a)],3.5,1);if(a.b.vol<=1){P.food=Math.min(100,P.food+a.meat*1.5);st.eaten+=a.meat;a.meat=0}}else G.ui.toast(['Повержен: {0}',name(a)],3.5,1)}}
    else if(v.t=='wound'&&!(me&&P.kind=='archer')){if(me||near(a)<50){snd.play('hit',a.pos,.6);cry(a,.55);G.fx.burst(a.pos.x,a.pos.y+.4,a.pos.z,'scree',.7)}if(me)G.cam.shake(.3)}
    else if(v.t=='pounce'){snd.play('snarl',P.pos,.6);snd.play('bite',a.pos,.7);G.cam.shake(.5)}
    else if(v.t=='ram'){snd.play('horn',a.pos);G.cam.shake(.7);G.fx.burst(a.pos.x,a.pos.y+.5,a.pos.z,'scree',1.4)}
    else if(v.t=='repel'){st.repel=(st.repel||0)+1}
    else if(v.t=='bite'){cry(a,1);snd.play('bite',P.pos,.8);G.cam.shake(.6);if(navigator.vibrate)try{navigator.vibrate(50)}catch(_){}}
    else if(v.t=='attack'){cry(a,1.2);snd.play('sting');G.ui.toast([P.kind=='ibex'&&a.b.vol>3?'{0} нападает! Беги на скалы или бей рогами':'{0} нападает!',name(a)],4,1)}
    else if(v.t=='lost'&&P.kind=='ibex'&&a.b.bold>10&&!W.a.some(o=>!o.dead&&o.st=='hunt'&&o.q===P))G.ui.toast(['{0}: отстал',name(a)],3)}
  // книга зверей: кого игрок уже видел вблизи
  if((seenT-=1)<0){seenT=30;const B=book();for(const a of W.a)if(!B.includes(a.k)&&near(a)<30&&G.sim.hf.visible(P.pos.x,P.pos.y+1.2,P.pos.z,a.pos.x,a.pos.y+.6,a.pos.z)){B.push(a.k);Store('beasts',B);st.beasts=(st.beasts||0)+1;G.ui.toast(['Новый зверь: {0}, {1} из {2}',name(a),B.length,Object.keys(M).length],4);break}}}
// авторы моделей: лицензия CC BY просит назвать их рядом с игрой; ссылки — в assets/beasts/CREDITS.md
const WHO='Quaternius, Nioma van der Steen, Eseyeyo, Tin3D, victory_mirosya, FourthGreen, Tiko, Mateus Schwaab, lexferreira89, warrenblyth, zartattoo13, Kitsuneko, SchrisArt, Roo, Ronie Christopher Pereira, tomkranis, dragonsnap, tiikeri, ChristineDesigns, Lilly!, Alexei Ostapenko, Froggreen',CRED=['Модели зверей (CC BY 4.0 и CC0), уменьшены и перекрашены: ','Animal models (CC BY 4.0 and CC0), reduced and recoloured: ','동물 모델 (CC BY 4.0, CC0), 축소 및 색상 변경: ','Hayvan modelleri (CC BY 4.0 ve CC0), küçültüldü ve yeniden renklendirildi: '].map(x=>x+WHO);
export default{id:'beasts',settings:[['Игра'],['beasts','Дикие звери',1]],defaults:{beasts:true},how:[['Звери',['Барс может добыть любого зверя, а волк, рысь и медведь охотятся на козерога','Удар рогами отгоняет хищника, а на кручу он не полезет',CRED[0]]]],
  rows:[['Звери','Animals','동물','Hayvanlar'],['Барс может добыть любого зверя, а волк, рысь и медведь охотятся на козерога','The leopard can hunt any animal; wolves, lynxes and bears hunt the ibex','표범은 어떤 동물이든 사냥할 수 있고, 늑대와 스라소니와 곰은 아이벡스를 노린다','Pars her hayvanı avlayabilir; kurt, vaşak ve ayı dağ keçisini avlar'],['Удар рогами отгоняет хищника, а на кручу он не полезет','A blow with the horns drives a predator off, and it will not follow you up a cliff','뿔로 받으면 포식자가 물러나고, 벼랑까지는 따라오지 못한다','Boynuz darbesi yırtıcıyı kovar; sarp kayaya da tırmanmaz'],
   CRED,...Object.values(BEASTS).map(b=>b.nm),['Дикие звери','Wild animals','야생 동물','Yabani hayvanlar'],['Добыча: {0}','Prey: {0}','사냥 성공: {0}','Av: {0}'],['Повержен: {0}','Defeated: {0}','쓰러뜨렸다: {0}','Yenildi: {0}'],['{0} нападает!','{0} attacks!','{0} 공격!','{0} saldırıyor!'],['{0} нападает! Беги на скалы или бей рогами','{0} attacks! Run to the rocks or use your horns','{0} 공격! 바위로 달아나거나 뿔로 받아라','{0} saldırıyor! Kayalara kaç ya da boynuzla'],['{0}: отстал','{0}: gave up','{0}: 물러났다','{0}: vazgeçti'],['Новый зверь: {0}, {1} из {2}','New animal: {0}, {1} of {2}','새로운 동물: {0}, {2} 중 {1}','Yeni hayvan: {0}, {1}/{2}']],
  init(g){G=g;species().then(x=>M=x).catch(()=>{})},
  start(g){W=null;for(const B of got.values())B.mesh.count=0},
  leave(){for(const B of got.values())B.mesh.count=0},
  act(g,k){return k=='act'&&W&&on?W.act(g.player):false},
  marks(g){if(!W||!on)return[];const P=g.player,o=[],b=a=>Math.atan2(a.pos.x-P.pos.x,a.pos.z-P.pos.z);const h=W.a.find(a=>!a.dead&&a.st=='hunt'&&a.q===P);if(h)o.push(['danger',b(h)]);if(P.kind=='leopard'){const c=W.carcass(P,120);if(c&&c.meat>8)o.push(['meat',b(c)])}return o},
  update(g,dt){on=g.set.beasts!==false;if(!on||!M){if(W){for(const B of got.values())B.mesh.count=0;W=null}g.sim.wild=null;return}if(g.hold)return;
    if(!W||W.sim!==g.sim){const low=g.set.quality=='low'||window.__g&&__g.q=='low';W=new Wild(g.sim,M,{max:low?12:24,ready:k=>got.has(k),ask,salt:Date.now()%997});W.first=true;g.sim.wild=W;ask('argali')}
    for(let k=Math.min(dt,.25),n=0;k>1e-4&&n<6;n++){const h=Math.min(k,.05);W.step(h);k-=h}heard();draw()}};
export const wild=()=>W;
