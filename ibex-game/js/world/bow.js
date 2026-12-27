// Лук, тетива и стрела, построенные кодом: плечи — кривая с сечением, которая гнётся от натяжения, наконечник — выдавленный лист с фаской.
// Оси: вверх +Y, вперёд (к цели) −Z, тетива со стороны стрелка. Начало — рукоять.
import * as T from '../../vendor/three.module.js';
import {mergeGeometries} from '../../vendor/BufferGeometryUtils.js';import {worldify} from './atmosphere.js';import {clamp,lerp,ss,rng} from '../util.js';
const V=T.Vector3;
// ---------- фактуры ----------
function canvas(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h,rng(w*7+h));return c}
const tx=(c,srgb,rx=1,ry=1)=>{const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rx,ry);t.anisotropy=8;if(srgb)t.colorSpace=T.SRGBColorSpace;return t};
const streaks=(x,w,h,r,n,a,cols,len=.5)=>{for(let i=0;i<n;i++){const y=r()*h,X=r()*w,l=w*(.08+r()*len);x.strokeStyle=cols[r()*cols.length|0];x.globalAlpha=a*(.4+r()*.6);x.lineWidth=.6+r()*1.8;x.beginPath();x.moveTo(X,y);x.bezierCurveTo(X+l*.3,y+(r()-.5)*5,X+l*.6,y+(r()-.5)*5,X+l,y+(r()-.5)*3);x.stroke()}x.globalAlpha=1};
const wrap=(x,w,h,r,u,du,col)=>{x.fillStyle=col;x.fillRect(u*w,0,du*w,h);for(let X=u*w;X<(u+du)*w;X+=4){x.fillStyle=`rgba(12,8,5,${.35+r()*.25})`;x.fillRect(X,0,1.4,h);x.fillStyle=`rgba(235,215,180,${.08+r()*.10})`;x.fillRect(X+2,0,1.2,h)}};
const grey=c=>canvas(c.width,c.height,(x,w,h)=>{x.filter='grayscale(1) contrast(1.35)';x.drawImage(c,0,0)});
function mats(){
  const wood=canvas(1024,128,(x,w,h,r)=>{const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#6e4526');g.addColorStop(.28,'#7d5230');g.addColorStop(.5,'#a98352');g.addColorStop(.74,'#7a4f2d');g.addColorStop(1,'#6e4526');x.fillStyle=g;x.fillRect(0,0,w,h);streaks(x,w,h,r,420,.32,['#3d2413','#54341c','#bb945e','#8f6438']);
    for(let i=0;i<7;i++){const X=r()*w,y=r()*h;x.globalAlpha=.35;x.fillStyle='#35200f';x.beginPath();x.ellipse(X,y,6+r()*9,2+r()*2,0,0,7);x.fill()}x.globalAlpha=1;wrap(x,w,h,r,.0,.045,'#4c3222');wrap(x,w,h,r,.30,.022,'#6a4a30');wrap(x,w,h,r,.80,.03,'#5d3f29')});
  // древко: ясень со следами ножа, грязь и жир от рук, кольца хозяина у оперения. Слева хвост, справа наконечник
  const shaft=canvas(2048,64,(x,w,h,r)=>{const g=x.createLinearGradient(0,0,w,0);g.addColorStop(0,'#8a6c48');g.addColorStop(.3,'#a88a60');g.addColorStop(.75,'#9f8159');g.addColorStop(1,'#75593a');x.fillStyle=g;x.fillRect(0,0,w,h);streaks(x,w,h,r,520,.34,['#5f4529','#7d6040','#c2a578','#8f7148'],.35);streaks(x,w,h,r,60,.5,['#4b3520'],.7);
    for(let i=0;i<26;i++){x.globalAlpha=.10+r()*.12;x.fillStyle=r()<.5?'#d0b68c':'#5a4228';x.fillRect(r()*w,r()*h,60+r()*240,3+r()*7)} // грани от ножа
    for(let i=0;i<9;i++){const X=r()*w,y=r()*h;x.globalAlpha=.4;x.fillStyle='#432c17';x.beginPath();x.ellipse(X,y,7+r()*10,1.6+r()*1.6,0,0,7);x.fill()}x.globalAlpha=1;
    for(const[u,d,c]of[[.036,.010,'#5b2c20'],[.200,.012,'#5b2c20'],[.216,.004,'#cdbb93'],[.224,.012,'#2f2a26'],[.240,.004,'#cdbb93']]){x.globalAlpha=.82;x.fillStyle=c;x.fillRect(u*w,0,d*w,h);for(let i=0;i<40;i++){x.globalAlpha=.25;x.fillStyle='#a88a60';x.fillRect((u+r()*d)*w,r()*h,1+r()*5,1+r()*2)}}x.globalAlpha=1});
  const horn=canvas(256,64,(x,w,h,r)=>{x.fillStyle='#4a3d30';x.fillRect(0,0,w,h);streaks(x,w,h,r,190,.4,['#241c15','#6d5b45','#8b7658','#33281e'],.8)});
  // сухожилие: жёсткие волокна под клеем
  const sinew=canvas(128,64,(x,w,h,r)=>{x.fillStyle='#b39c73';x.fillRect(0,0,w,h);streaks(x,w,h,r,170,.5,['#7b6442','#d2bf97','#8f7850'],.9)});
  const hide=canvas(256,256,(x,w,h,r)=>{x.fillStyle='#75533a';x.fillRect(0,0,w,h);for(let i=0;i<5200;i++){x.fillStyle=r()<.5?'#4a3120':'#95704f';x.globalAlpha=.10+r()*.22;const s=1+r()*2.6;x.beginPath();x.ellipse(r()*w,r()*h,s,s*.6,r()*3,0,7);x.fill()}x.globalAlpha=1;for(let k=-1;k<8;k++){x.lineWidth=3.4;x.strokeStyle='#352114';x.beginPath();x.moveTo(0,k*36);x.lineTo(w,k*36+36);x.stroke();x.lineWidth=1.6;x.strokeStyle='#8a6545';x.globalAlpha=.5;x.beginPath();x.moveTo(0,k*36+4);x.lineTo(w,k*36+40);x.stroke();x.globalAlpha=1}});
  const cord=canvas(256,16,(x,w,h)=>{x.fillStyle='#b3a585';x.fillRect(0,0,w,h);x.lineWidth=2;for(let X=-16;X<w;X+=7){x.strokeStyle='#6f6248';x.beginPath();x.moveTo(X,h);x.lineTo(X+10,0);x.stroke()}});
  const steel=canvas(128,128,(x,w,h,r)=>{x.fillStyle='#8f9296';x.fillRect(0,0,w,h);streaks(x,w,h,r,240,.35,['#5e6165','#b2b5b8','#74706a']);for(let i=0;i<60;i++){x.globalAlpha=.12+r()*.2;x.fillStyle='#5b4030';x.beginPath();x.arc(r()*w,r()*h,1+r()*4,0,7);x.fill()}x.globalAlpha=1});
  // перо: косые бородки, поперечные полосы, расщеплённый край. u — вдоль пера от хвоста, v — от древка к краю
  const quill=(seed,A,B)=>canvas(512,96,(x,w,h)=>{const r=rng(seed);x.clearRect(0,0,w,h);const slits=[...Array(6)].map(()=>[r(),.35+r()*.5,.006+r()*.012]);for(let i=0;i<1500;i++){const X=i/1500*w*1.16-46,u=clamp((X+20)/w),bar=ss(-.15,.25,Math.sin(X*.082+Math.sin(X*.02)*1.4)+r()*.5-.25),c=k=>Math.round(lerp(A[k],B[k],bar)*(.84+r()*.26));let H=h*(.94+r()*.06);for(const[p,d,q]of slits)if(Math.abs(u-p)<q)H*=d;x.strokeStyle=`rgb(${c(0)},${c(1)},${c(2)})`;x.lineWidth=1.25;x.beginPath();x.moveTo(X,h);x.quadraticCurveTo(X+12,h-H*.55,X+40,h-H);x.stroke()}const g=x.createLinearGradient(0,h,0,h*.55);g.addColorStop(0,'rgba(38,28,20,.55)');g.addColorStop(1,'rgba(38,28,20,0)');x.globalCompositeOperation='source-atop';x.fillStyle=g;x.fillRect(0,0,w,h)});
  const blade=canvas(256,128,(x,w,h,r)=>{ // u — от втулки к острию, v — от ребра к лезвию: у лезвия светлая заточка, у ребра окалина и вмятины молота
    const g=x.createLinearGradient(0,h,0,0);g.addColorStop(0,'#4e4d4c');g.addColorStop(.62,'#686866');g.addColorStop(.74,'#8d8f90');g.addColorStop(1,'#b4b7b8');x.fillStyle=g;x.fillRect(0,0,w,h);for(let i=0;i<90;i++){x.globalAlpha=.10+r()*.16;x.fillStyle=r()<.6?'#33312f':'#8a8580';x.beginPath();x.ellipse(r()*w,h*(.35+r()*.65),3+r()*11,2+r()*7,r()*3,0,7);x.fill()}
    for(let i=0;i<260;i++){const X=r()*w;x.globalAlpha=.16+r()*.2;x.strokeStyle=r()<.5?'#d0d3d4':'#6c6e70';x.lineWidth=.6;x.beginPath();x.moveTo(X,0);x.lineTo(X+(r()-.5)*14,h*.3);x.stroke()}for(let i=0;i<34;i++){x.globalAlpha=.12+r()*.2;x.fillStyle='#593b27';x.beginPath();x.arc(r()*w,h*(.4+r()*.6),1+r()*5,0,7);x.fill()}x.globalAlpha=1});
  const sky=new T.DataTexture(new Uint8Array([...Array(8)].flatMap((_,y)=>[...Array(16)].flatMap(()=>y<4?[74+y*6,70+y*6,64+y*6,255]:[118+y*9,134+y*9,156+y*9,255]))),16,8);sky.mapping=T.EquirectangularReflectionMapping;sky.magFilter=T.LinearFilter;sky.colorSpace=T.SRGBColorSpace;sky.needsUpdate=true; // сталь отражает небо
  const M=(c,o,rx,ry)=>worldify(new T.MeshStandardMaterial({map:tx(c,true,rx,ry),bumpMap:tx(grey(c),false,rx,ry),bumpScale:.6,roughness:.86,metalness:0,...o}),{key:'bow'});
  const Q=c=>worldify(new T.MeshStandardMaterial({map:tx(c,true),bumpMap:tx(grey(c),false),bumpScale:.5,alphaTest:.4,side:T.DoubleSide,roughness:.94,metalness:0}),{key:'bow'});
  return{wood:M(wood,{roughness:.80,color:0xcfc6ba}),shaft:M(shaft,{}),hide:M(hide,{roughness:.92,bumpScale:1.2},2,2),cord:M(cord,{roughness:.94},40,1),steel:M(steel,{metalness:.88,roughness:.38,envMap:sky,envMapIntensity:1.1}),blade:M(blade,{metalness:.90,roughness:.36,envMap:sky,envMapIntensity:.75,bumpScale:.12}),horn:M(horn,{roughness:.62,bumpScale:.3}),sinew:M(sinew,{roughness:.84,bumpScale:1.1}),quill:Q(quill(5,[112,96,76],[52,42,33])),cock:Q(quill(9,[176,160,130],[128,74,52]))}}
let MT=null;const mat=()=>MT||(MT=mats());
// ---------- гибкое сечение вдоль кривой в плоскости YZ ----------
class Strip{
  constructor(n,m,material){const c=new T.CatmullRomCurve3([new V(0,0,0),new V(0,.5,0),new V(0,1,0)]);this.n=n;this.m=m;this.g=new T.TubeGeometry(c,n,.01,m,false);this.mesh=new T.Mesh(this.g,material);this.mesh.frustumCulled=false;this.mesh.receiveShadow=true;this.p=new V();this.t=new V()}
  // at(u,p) — точка, tan(u,t) — направление, w(u) и h(u) — полуширина и полутолщина
  set(at,tan,w,h){const P=this.g.attributes.position,N=this.g.attributes.normal,{n,m,p,t}=this;let i=0;for(let a=0;a<=n;a++){const u=a/n;at(u,p);tan(u,t).normalize();const W=w(u),H=h(u),ny=t.z,nz=-t.y;for(let b=0;b<=m;b++){const q=b/m*Math.PI*2,c=Math.cos(q),s=Math.sin(q),x=c/W,y=s/H,l=Math.hypot(x,y);P.setXYZ(i,p.x+c*W,p.y+ny*s*H,p.z+nz*s*H);N.setXYZ(i,x/l,ny*y/l,nz*y/l);i++}}P.needsUpdate=N.needsUpdate=true}
}
// плечо: покой и полное натяжение; тетива всегда одной длины
const REST=[[.03,0],[.15,.010],[.33,.055],[.49,.125],[.59,.168],[.655,.176],[.70,.160]],FULL=[[.03,0],[.147,.020],[.315,.102],[.448,.208],[.530,.278],[.577,.308],[.607,.308]],HALF=.70;
const pt=(i,d,s)=>new V(0,s*lerp(REST[i][0],FULL[i][0],d),lerp(REST[i][1],FULL[i][1],d));
export const nockAt=d=>{const y=lerp(.70,.607,d),z=lerp(.160,.308,d);return z+Math.sqrt(Math.max(0,HALF*HALF-y*y))}; // где палец держит тетиву
export const REST_Y=.05;
export class BowMesh{
  constructor(){const M=mat();this.root=new T.Group();this.limb=[new Strip(44,12,M.wood),new Strip(44,12,M.wood)];this.str=new Strip(48,6,M.cord);
    const prof=[[.0001,-.092],[.0125,-.090],[.0165,-.078],[.0158,-.05],[.0172,-.02],[.0160,.008],[.0168,.028],[.0128,.040],[.0001,.042]].map(([r,y])=>new T.Vector2(r,y)),sp=new T.SplineCurve(prof).getPoints(40).map(v=>new T.Vector2(Math.max(.0001,v.x),v.y));
    const g=new T.LatheGeometry(sp,24);g.scale(1,1,1.28);this.grip=new T.Mesh(g,M.hide);this.grip.receiveShadow=true;this.root.add(...this.limb.map(l=>l.mesh),this.str.mesh,this.grip);this.d=-1;this.set(0,0)}
  // d — натяжение, v — дрожь тетивы после выстрела
  set(d,v=0){if(Math.abs(d-this.d)<1e-4&&v===this.v)return;this.d=d;this.v=v;const e=d; // плечи и тетива
    this.limb.forEach((L,k)=>{const s=k?-1:1,c=new T.CatmullRomCurve3(REST.map((_,i)=>pt(i,e,s)),false,'centripetal');L.set((u,p)=>c.getPoint(u,p),(u,t)=>c.getTangent(u,t),u=>.0175*(1-.42*ss(.25,.85,u))*(1-.45*ss(.85,1,u)),u=>.0108*(1-.38*ss(.05,.7,u))*(1-.25*ss(.85,1,u)))});
    const A=pt(6,e,1),B=pt(6,e,-1),nz=nockAt(d)+v,N=new V(v*.3,REST_Y*ss(0,.3,d),nz);if(d<.02)N.y=0;
    const r=u=>.0015+.0006*ss(.10,.04,Math.abs(u-.5))-.0008*d*ss(.45,.02,Math.abs(u-.5));this.str.set((u,p)=>{const top=u<.5,k=top?u*2:u*2-1;p.lerpVectors(top?A:N,top?N:B,k);if(v)p.z+=v*(Math.sin(k*Math.PI)*.35)},(u,t)=>u<.5?t.subVectors(N,A):t.subVectors(B,N),r,r);this.nock=N}
}
// ---------- стрела: наконечник в −Z, тетива упирается в начало координат ----------
export const LEN=.80;
const HEAD=.078; // длина клинка наконечника
// тело вращения вдоль стрелы: P — [z от хвоста к острию, радиус]; u по длине, v вокруг
function turn(P,n,z0=0,z1=.735,wob=0){const g=new T.LatheGeometry(new T.SplineCurve(P.map(([z,r])=>new T.Vector2(r,z))).getPoints(P.length>3?48:24).map(v=>new T.Vector2(Math.max(.00005,v.x),v.y)),n),p=g.attributes.position,u=g.attributes.uv;g.rotateX(-Math.PI/2);for(let i=0;i<p.count;i++){const z=-p.getZ(i);u.setXY(i,(z-z0)/(z1-z0),u.getX(i));if(wob){p.setX(i,p.getX(i)+Math.sin(z*7+1)*wob);p.setY(i,p.getY(i)+Math.sin(z*5.2+.4)*wob)}}return g}
// обмотка: сухожилие виток к витку вокруг древка
function winding(z,l,r,n){const P=[];for(let i=0;i<=n*8;i++){const a=i/8*Math.PI*2,e=Math.sin(Math.min(1,i/8,(n*8-i)/8)*Math.PI/2);P.push(new V(Math.cos(a)*(r-.0005+.0005*e),Math.sin(a)*(r-.0005+.0005*e),-(z+l*i/(n*8))))}const g=new T.TubeGeometry(new T.CatmullRomCurve3(P),n*9,l/n*.60,5,false),u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*n*1.5,u.getY(i));return g}
// клинок: ромбовидное сечение с ребром посередине, плечики у втулки, вогнутая заточка к лезвию
function blade(){const nu=30,nv=7,G=[],w=u=>.0128*(u<.28?.40+.60*Math.sin(u/.28*Math.PI/2):Math.pow(1-(u-.28)/.72,.72)*(1+.10*Math.sin((u-.28)/.72*Math.PI))),t=u=>.0030*(1-u*.72);for(const sx of[-1,1])for(const sy of[-1,1]){const P=[],U=[],I=[];for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){const u=i/nu,v=j/nv,W=w(u);P.push(sx*W*v,sy*(t(u)*(1-v)**1.5*(1-ss(.94,1,u))+.00012),-(.722+HEAD*u-.004*v*(1-ss(0,.25,u))));U.push(u,v)}
    for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const a=i*(nv+1)+j,b=a+nv+1;I.push(...(sx*sy>0?[a,a+1,b,b,a+1,b+1]:[a,b,a+1,b,b+1,a+1]))}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();G.push(g)}return mergeGeometries(G)}
// перо идёт по древку винтом, отклоняется и слегка волнится; под ним тонкий стержень
function vane(a0,seed){const r=rng(seed),L=.128,H=.0165,nu=30,nv=6,P=[],U=[],I=[],ph=r()*6,ang=u=>a0+u*.34,rad=.0043;for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){const u=i/nu,v=j/nv,h=H*Math.pow(Math.sin(Math.PI*Math.min(1,.06+u*.62)),.7)*(1-ss(.72,1,u)*.93)*(.55+.45*ss(0,.10,u)),R=rad+h*v,b=ang(u)+v*v*.16+Math.sin(u*9+ph)*.035*v;P.push(Math.cos(b)*R,Math.sin(b)*R,-(.030+L*u+h*v*-.35));U.push(u,.02+v*.96)}
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const a=i*(nv+1)+j,b=a+nv+1;I.push(a,b,a+1,b,b+1,a+1)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();
  const c=new T.CatmullRomCurve3([...Array(9)].map((_,i)=>{const u=i/8,b=ang(u);return new V(Math.cos(b)*rad,Math.sin(b)*rad,-(.028+(L+.004)*u))})),q=new T.TubeGeometry(c,16,.00075,5,false);return{g,q}}
export function arrowParts(){const M=mat(),F=[0,1,2].map(i=>vane(Math.PI/2+i*2.0944,31+i*7)); // первое перо светлое: его ставят наружу от лука
  const prong=s=>{const c=new T.CatmullRomCurve3([[.0002,.016],[.0024,.011],[.0032,.005],[.0031,.001],[.0026,-.002]].map(([y,z])=>new V(0,s*y,-z))),g=new T.TubeGeometry(c,14,.0021,8,false),p=g.attributes.position,o=new V;for(let i=0;i<p.count;i++){const k=(i/9|0)/14;c.getPoint(k,o);const e=1-.45*ss(.7,1,k);p.setXYZ(i,o.x+(p.getX(i)-o.x)*1.45*e,o.y+(p.getY(i)-o.y)*e,p.getZ(i))}return g};
  return[{g:turn([[.012,.0037],[.10,.0040],[.30,.0046],[.52,.0046],[.68,.0041],[.722,.0030],[.735,.0012]],14,0,.735,.00035),m:M.shaft},
    {g:blade(),m:M.blade},{g:turn([[.676,.0047],[.679,.0056],[.690,.0055],[.710,.0047],[.728,.0036],[.748,.0022],[.762,.0004]],14,.676,.762),m:M.steel},
    {g:mergeGeometries([turn([[.006,.0010],[.009,.0038],[.014,.0050],[.021,.0049],[.026,.0040]],12,0,.05),prong(1),prong(-1)]),m:M.horn},
    {g:mergeGeometries([winding(.0245,.011,.0044,7),winding(.153,.012,.0046,8),winding(.663,.014,.0047,9),...F.map(f=>f.q)]),m:M.sinew},
    {g:mergeGeometries([F[1].g,F[2].g]),m:M.quill},{g:F[0].g,m:M.cock}]}
// живое древко: в полёте изгибается волной (узлы на месте), воткнувшись — дрожит хвостом. aFlex: x, y — размах, z — 0 в полёте, 1 воткнулась
function bendy(m){const was=m.onBeforeCompile,key=m.customProgramCacheKey.bind(m);m=m.clone();m.onBeforeCompile=(s,r)=>{was.call(m,s,r);s.vertexShader='attribute vec3 aFlex;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    { float s_=clamp(-transformed.z/${LEN.toFixed(2)},0.,1.);transformed.xy+=aFlex.xy*mix(sin(3.14159*s_)-.63,(1.-s_)*(1.-s_),aFlex.z); }`)};m.customProgramCacheKey=()=>key()+'|flex';return m}
// много стрел одним махом: по одному InstancedMesh на деталь
export class Arrows{
  constructor(parts,max){this.max=max;this.root=new T.Group();this.F=new T.InstancedBufferAttribute(new Float32Array(max*3),3).setUsage(T.DynamicDrawUsage);const own=new Map();this.L=parts.map(({g,m})=>{g=g.clone();g.setAttribute('aFlex',this.F);if(!own.has(m))own.set(m,bendy(m));const q=new T.InstancedMesh(g,own.get(m),max);q.instanceMatrix.setUsage(T.DynamicDrawUsage);q.frustumCulled=false;q.castShadow=q.receiveShadow=true;q.count=0;this.root.add(q);return q});this.q=new T.Quaternion();this.r=new T.Quaternion();this.m=new T.Matrix4();this.s=new V();this.f=new V(0,0,-1);this.b=new V()}
  begin(){this.i=0}
  // p — остриё, d — направление, roll — вращение вокруг оси, deep — насколько ушла в цель, far — расстояние до глаза: вдали стрела толще и чуть длиннее, иначе её не видно; f — изгиб [x, y, вид]
  put(p,d,roll,deep,far,off,f){if(this.i>=this.max)return;this.q.setFromUnitVectors(this.f,d).multiply(this.r.setFromAxisAngle(this.f,roll));const k=clamp(far*.26,1,10),l=clamp(1+(far-5)*.035,1,2.4);this.b.copy(p).addScaledVector(d,deep-LEN*l);this.F.setXYZ(this.i,f?f[0]/k:0,f?f[1]/k:0,f?f[2]:0);if(off)this.b.add(off);this.m.compose(this.b,this.q,this.s.set(k,k,l));for(const q of this.L)q.setMatrixAt(this.i,this.m);this.i++}
  end(){if(this.i)this.F.needsUpdate=true;for(const q of this.L){q.count=this.i;q.visible=this.i>0;if(this.i)q.instanceMatrix.needsUpdate=true}}
}
