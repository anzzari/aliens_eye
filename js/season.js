// Времена года: игра начинается летом, каждая ночь приносит следующее время года (длина — WORLD.seasonDays).
// Снег спускается и отступает, трава желтеет, берёзы роняют лист. Всё, что зависит от сезона, берёт веса w = [весна, лето, осень, зима].
import {ss} from './util.js';import {WORLD} from './config.js';
export const SEASONS=['spring','summer','autumn','winter'],SEASON_RU=['весна','лето','осень','зима'];
const D=1/WORLD.seasonDays;
export function season(day,hour,fix='auto',out={w:[0,1,0,0],i:1,snow:0}){
  const w=out.w,k=SEASONS.indexOf(fix);w.fill(0);
  if(k>=0){w[k]=1;out.i=k}else phase((day-1+hour/24)*D+WORLD.seasonStart,out);
  out.snow=w.reduce((a,v,i)=>a+v*WORLD.snow[i],0);return out}
// q — место в году: 0 — первый день весны, 1 — лета, 2 — осени, 3 — зимы. Четверть сезона до и после границы — переход
export function phase(q,out){q=((q%4)+4)%4;const i=q|0,f=q-i,w=out.w;w.fill(0);const n=.5*ss(.75,1,f),p=.5*(1-ss(0,.25,f));w[i]=1-n-p;w[(i+1)%4]+=n;w[(i+3)%4]+=p;out.i=i;
  out.snow=w.reduce((a,v,j)=>a+v*WORLD.snow[j],0);return out}
