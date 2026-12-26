// Рисует орнамент интерфейса: завитки рогов, линейки, кольцо, знаки козерога и барса. Запуск: node tools/ornament.mjs
// Всё нарисовано формулами: линия с переменной толщиной, которая закручивается в рог.
import {writeFileSync as W} from 'node:fs';
const f=v=>+v.toFixed(2),out=new URL('../assets/ui/',import.meta.url).pathname;
// линия: начало, направление, длина, кривизна вдоль пути, толщина вдоль пути → контур
function run(x,y,a,len,k,w,n=54){const L=[],R=[],P=[];for(let i=0;i<=n;i++){const t=i/n,q=w(t)/2;P.push([x,y,a]);L.push([x-Math.sin(a)*q,y+Math.cos(a)*q]);R.push([x+Math.sin(a)*q,y-Math.cos(a)*q]);const s=len/n;a+=k(t)*s;x+=Math.cos(a)*s;y+=Math.sin(a)*s}return{d:'M'+L.concat(R.reverse()).map(p=>f(p[0])+' '+f(p[1])).join('L')+'Z',P}}
const spline=(pts,w,n=48)=>{const c=(a,b,d,e,t)=>.5*(2*b+(d-a)*t+(2*a-5*b+4*d-e)*t*t+(3*b-a-3*d+e)*t*t*t),G=i=>pts[Math.max(0,Math.min(pts.length-1,i))],L=[],R=[];const at=t=>{const u=t*(pts.length-1),i=Math.min(pts.length-2,u|0),v=u-i;return[0,1].map(k=>c(G(i-1)[k],G(i)[k],G(i+1)[k],G(i+2)[k],v))};
  for(let i=0;i<=n;i++){const t=i/n,p=at(t),a=at(Math.max(0,t-.01)),b=at(Math.min(1,t+.01)),l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,q=w(t)/2,nx=-(b[1]-a[1])/l,ny=(b[0]-a[0])/l;L.push([p[0]+nx*q,p[1]+ny*q]);R.push([p[0]-nx*q,p[1]-ny*q])}return'M'+L.concat(R.reverse()).map(p=>f(p[0])+' '+f(p[1])).join('L')+'Z'};
const dia=(x,y,r,q=r)=>`M${f(x-r)} ${y}L${x} ${f(y-q)}L${f(x+r)} ${y}L${x} ${f(y+q)}Z`,circ=(x,y,r)=>`M${f(x-r)} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0Z`;
const svg=(w,h,b,c='#e2c47e')=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="${c}">${b}</svg>`;
const mir=(b,x)=>`<g>${b}</g><g transform="translate(${2*x}) scale(-1 1)">${b}</g>`;
const leaf=(w,p=.35)=>t=>w*Math.min(1,t/p)**.7*Math.max(0,(1-t)/(1-p))**.8+.15;
// рог с годовыми кольцами: дуга, завиток, поперечные насечки
function horn(x,y,a,len,k0,k1,w,rings,p=2.2){const h=run(x,y,a,len,t=>k0+(k1-k0)*t**p,t=>w*(1-t)**.75+.35,70);let b=`<path d="${h.d}"/>`;if(rings){let r='';for(let i=1;i<=rings;i++){const q=h.P[Math.round(4+i*(38/rings))],l=w*(1-(4+i*(38/rings))/70)**.75*.62;r+=`M${f(q[0]-Math.sin(q[2])*l)} ${f(q[1]+Math.cos(q[2])*l)}L${f(q[0]+Math.sin(q[2])*l)} ${f(q[1]-Math.cos(q[2])*l)}`}b+=`<path d="${r}" stroke="#0b0d0f" stroke-opacity=".55" stroke-width=".55" fill="none"/>`}return b}
// 1. линейка под заголовок: рога козерога в середине и две тающие линии
{const C=320,half=horn(C+3.2,27,-1.22,62,.018,.36,4.2,8,3)+`<path d="${run(C+9,28.5,.05,46,t=>-.012+.30*t**6,leaf(1.7,.3)).d}"/><path d="M${C+54} 27.75L638 28.45V28.55L${C+54} 29.25Z"/><path d="${dia(C+50,28.5,3,2.2)}"/><path d="${run(C+12,31,.55,20,t=>-.05-.35*t**2,leaf(1.5,.3)).d}"/>`;
 W(out+'rule.svg',svg(640,40,mir(half,C)+`<path d="${dia(C,28,3.4,6)}"/>`));
 // та же линейка, прижатая влево: для заголовков списком
 W(out+'rule-l.svg',svg(420,30,horn(2,24,-1.0,46,.030,.42,3.4,6,3)+`<path d="M24 23.2L418 23.95V24.05L24 24.8Z"/><path d="${dia(40,24,3,2.2)}"/>`))}
// 2. завиток: край компаса, шкалы схватки и выбранной строки меню (curl — он же, зеркально)
{const e=horn(1,14.5,-.12,37,-.02,.55,2.3,0,3)+`<path d="${run(1,16,.30,16,t=>-.03-.42*t**2,leaf(1.4,.3)).d}"/>`;W(out+'end.svg',svg(34,26,e));W(out+'curl.svg',svg(34,26,`<g transform="translate(34) scale(-1 1)">${e}</g>`))}
// 3. кольцо кнопки: тонкая линия с четырьмя насечками
{let b='<radialGradient id="s"><stop offset=".3" stop-color="#0b0f12" stop-opacity=".34"/><stop offset=".86" stop-color="#0b0f12" stop-opacity=".20"/><stop offset="1" stop-color="#0b0f12" stop-opacity=".42"/></radialGradient><circle cx="50" cy="50" r="48.500" fill="url(#s)"/><circle cx="50" cy="50" r="46.500" fill="none" stroke="#efe6d2" stroke-width="1.3" stroke-dasharray="66.2 6.84" stroke-dashoffset="-3.420"/>';for(let i=0;i<4;i++){const a=i*Math.PI/2;b+=`<path transform="rotate(${i*90} 50 50)" d="${dia(96.5,50,2.2,2.2)}" fill="#e2c47e"/>`}b+='<circle cx="50" cy="50" r="42" fill="none" stroke="#efe6d2" stroke-opacity=".28" stroke-width=".8"/>';W(out+'ring.svg',svg(100,100,b))}
// 4. знаки, как на наскальных рисунках
const ibex=()=>{const S=[];S.push(spline([[17,47],[26,41.5],[40,41],[52,40],[58,36]],t=>8.5+5*Math.sin(t*3.0)+2*t));S.push(spline([[55,39],[62,30],[67,23.5]],t=>10-4.6*t));S.push(spline([[64,23],[71,24.5],[77.5,28.5]],t=>7.4-3.6*t));S.push(spline([[72,28],[72.5,32],[71,35.5]],t=>2.4*(1-t)+.3)); // борода
  S.push(spline([[67,20.5],[62,9],[49,3.5],[36,8],[30,18],[33,24]],t=>4.6*(1-t)**.6+.7,64));S.push(spline([[70.5,20.5],[68,8.5],[57,.8],[44,1.5]],t=>3.2*(1-t)**.6+.5,48));S.push(spline([[64,21.5],[59,22.5],[56.5,24.5]],t=>2.8*(1-t)+.4));
  S.push(spline([[20,45],[17,55],[20,63],[17.5,74]],t=>6.5*(1-t)+2.1));S.push(spline([[27,45],[27,56],[31,64],[29.5,74]],t=>6*(1-t)+2.1));S.push(spline([[50,44],[52,56],[50.500,65],[51.5,74]],t=>6*(1-t)+2.1));S.push(spline([[56,42],[60,54],[60,64],[62,74]],t=>6.5*(1-t)+2.1));S.push(spline([[16,44],[12.5,42.5],[11,46]],t=>3*(1-t)+.5));return S};
const leo=()=>{const S=[];const spots=[[31,39,2],[38.5,36.5,1.9],[38,42.5,1.7],[46,39.5,2],[53,37,1.8],[53.5,43,1.6],[25,43.5,1.6],[60.5,40,1.6],[46,45.8,1.3]].map(q=>circ(...q)).join('');
  S.push(spline([[18,46],[28,40],[42,41],[56,40.5],[67,38]],t=>11+4.5*Math.sin(t*3.0)-1*t)+spots);S.push(spline([[62,40],[70,36],[75,33.5]],t=>10.5-1.5*t));S.push(circ(77,32.5,6.2));S.push(spline([[79,34],[84,35.2]],t=>6.4-2.4*t));S.push(circ(73.6,26.6,2.3));S.push(circ(79.6,26.2,2));
  S.push(spline([[17,45],[7,39],[5,26],[14,17],[25,19],[27,27],[20.5,29.5]],t=>5.2-1.2*t+(t>.9?-2*(t-.9)*10:0),70));
  S.push(spline([[20,46],[16,56],[21,64],[17,73.5],[21,74]],t=>8.5*(1-t)+3));S.push(spline([[29,46],[30,57],[35,65],[33,73.5],[37,74]],t=>7.5*(1-t)+3));S.push(spline([[58,44],[57,56],[60,65],[59,73.5],[63,74]],t=>7.5*(1-t)+3));S.push(spline([[65,42],[70,53],[72,64],[74,73.5],[78,74]],t=>8*(1-t)+3));return S};
W(out+'ibex.svg',svg(84,78,ibex().map(d=>`<path d="${d}"/>`).join('')));W(out+'leo.svg',svg(90,78,leo().map(d=>`<path fill-rule="evenodd" d="${d}"/>`).join('')));
