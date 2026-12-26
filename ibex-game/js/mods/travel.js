// Перенос по карте: к другу, в выбранную землю, на свою метку или в любую точку. Кнопки рисует журнал (js/mods/journal.js), здесь — сам перенос.
import {t} from '../lang.js';import {WORLD} from '../config.js';import {ZONES,E} from './tips.js';
const WAIT=6; // секунд между переносами
let cd=0,veil=null,vt=0;
export const lands=()=>ZONES.map((z,i)=>({x:z[0]*E*1.45,z:z[1]*E*1.45,h:z[2][0],i:'land'+i}));
// ровное место рядом с точкой: по кругам наружу, первое, где склон положе 30°
export function safe(hf,x,z,r0=0){const lim=hf.half-WORLD.border-30,c=v=>Math.max(-lim,Math.min(lim,v));x=c(x);z=c(z);let best=null,bs=-1;
  for(let r=r0;r<=160;r+=r?14:8)for(let i=0,n=r?10:1;i<n;i++){const a=i/n*6.283+r*.37,px=c(x+Math.sin(a)*r),pz=c(z+Math.cos(a)*r),ny=hf.normal(px,pz,2).y;if(ny>.87)return{x:px,z:pz,y:hf.height(px,pz)};if(ny>bs){bs=ny;best={x:px,z:pz,y:hf.height(px,pz)}}}
  return best}
export const ready=g=>{const p=g.player;return cd<=0&&!(p.dead||p.held||p.grab||p.fg||p.sky||g.hold)};
export const wait=()=>Math.ceil(Math.max(0,cd));
function put(a,s,yaw){a.pos.x=s.x;a.pos.z=s.z;a.pos.y=s.y;a.vel.x=a.vel.y=a.vel.z=0;a.speed=0;a.ground=true;a.slide=0;a.airT=0;if(a.want)a.want.speed=0;if(yaw!=null)a.yaw=yaw;a.goal=null;a.steerT=0}
// Переносит игрока и тех, кто идёт за ним: стадо или стая не остаются одни на другом конце гор.
export function warp(g,x,z,near){const p=g.player,hf=g.sim.hf;if(!ready(g)){g.ui.toast(p.sky?'Сначала приземлись':cd>0?['Перенос будет готов через {0} с',wait()]:'Сейчас не перенестись',2.6,1);return false}
  const s=safe(hf,x,z,near?4:0);if(!s)return false;const mates=g.sim.followers(p).filter(a=>!a.net&&!a.dead&&!a.held&&!a.grab&&!a.fg);
  put(p,s,near?Math.atan2(x-s.x,z-s.z):null);mates.forEach((a,i)=>{const an=i*2.4,q=safe(hf,s.x+Math.sin(an)*(4+i*.7),s.z+Math.cos(an)*(4+i*.7));if(q){put(a,q)}});
  if(p.herd){p.herd.goal=null;p.herd.c={x:s.x,z:s.z}}g.cam.yaw=p.yaw;g.cam.init=false;cd=WAIT;g.snd.play('good');flash();
  const zn=ZONES.find(q=>q[0]==(s.x<-E?-1:s.x>E?1:0)&&q[1]==(s.z<-E?-1:s.z>E?1:0));g.ui.toast(near?'Ты рядом с другом':['Ты в земле: {0}',t(zn[2][0])],3,1);return true}
function flash(){if(!veil){veil=document.createElement('div');veil.id='warp';document.body.append(veil)}vt=.7;veil.style.opacity=1;veil.hidden=false}
export default{id:'travel',rows:[['Перенестись','Travel here','이동하기','Buraya git'],['К другу','To friend','친구에게','Arkadaşa'],['Земли','Lands','땅','Diyarlar'],['Земля','Land','땅','Diyar'],['Ты в земле: {0}','You are in {0}','{0}에 도착했다','{0} diyarındasın'],['Ты рядом с другом','You are next to your friend','친구 곁에 도착했다','Arkadaşının yanındasın'],
    ['Сначала приземлись','Land first','먼저 착지하라','Önce yere in'],['Сейчас не перенестись','You cannot travel right now','지금은 이동할 수 없다','Şu an gidemezsin'],['Перенос будет готов через {0} с','Travel is ready in {0} s','{0}초 뒤에 이동할 수 있다','Yolculuk {0} sn sonra hazır'],
    ['Перенесись сюда: дорога займёт мгновение. Стадо или стая пойдут с тобой.','Travel here in an instant. Your herd or pack comes with you.','순식간에 이곳으로 이동한다. 무리도 함께 온다.','Buraya bir anda git. Sürün de seninle gelir.'],['Друга сейчас нет в горах','Your friend is not in the mountains right now','친구가 지금 산에 없다','Arkadaşın şu an dağlarda değil'],['Куда перенестись','Where to travel','어디로 갈까','Nereye gidelim']],
  start(){cd=0},
  tick(g,dt){if(vt>0){vt-=dt;veil.style.opacity=Math.max(0,vt/.7);if(vt<=0)veil.hidden=true}if(cd>0)cd-=dt}};
