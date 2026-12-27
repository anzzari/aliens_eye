// Лук, тетива и стрела, построенные кодом: плечи — кривая с сечением, которая гнётся от натяжения, наконечник — выдавленный лист с фаской.
// Оси: вверх +Y, вперёд (к цели) −Z, тетива со стороны стрелка. Начало — рукоять.
import * as T from '../../vendor/three.module.js';
import {worldify} from './atmosphere.js';import {clamp,lerp,ss,rng} from '../util.js';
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
  const shaft=canvas(1024,32,(x,w,h,r)=>{x.fillStyle='#a98a60';x.fillRect(0,0,w,h);streaks(x,w,h,r,260,.35,['#6d5234','#8a6b44','#c4a77a']);wrap(x,w,h,r,.03,.018,'#5a2f22');wrap(x,w,h,r,.172,.02,'#5a2f22');wrap(x,w,h,r,.925,.05,'#4d3a28')});
  const hide=canvas(256,256,(x,w,h,r)=>{x.fillStyle='#75533a';x.fillRect(0,0,w,h);for(let i=0;i<5200;i++){x.fillStyle=r()<.5?'#4a3120':'#95704f';x.globalAlpha=.10+r()*.22;const s=1+r()*2.6;x.beginPath();x.ellipse(r()*w,r()*h,s,s*.6,r()*3,0,7);x.fill()}x.globalAlpha=1;for(let k=-1;k<8;k++){x.lineWidth=3.4;x.strokeStyle='#352114';x.beginPath();x.moveTo(0,k*36);x.lineTo(w,k*36+36);x.stroke();x.lineWidth=1.6;x.strokeStyle='#8a6545';x.globalAlpha=.5;x.beginPath();x.moveTo(0,k*36+4);x.lineTo(w,k*36+40);x.stroke();x.globalAlpha=1}});
  const cord=canvas(256,16,(x,w,h)=>{x.fillStyle='#b3a585';x.fillRect(0,0,w,h);x.lineWidth=2;for(let X=-16;X<w;X+=7){x.strokeStyle='#6f6248';x.beginPath();x.moveTo(X,h);x.lineTo(X+10,0);x.stroke()}});
  const steel=canvas(128,128,(x,w,h,r)=>{x.fillStyle='#8f9296';x.fillRect(0,0,w,h);streaks(x,w,h,r,240,.35,['#5e6165','#b2b5b8','#74706a']);for(let i=0;i<60;i++){x.globalAlpha=.12+r()*.2;x.fillStyle='#5b4030';x.beginPath();x.arc(r()*w,r()*h,1+r()*4,0,7);x.fill()}x.globalAlpha=1});
  // перо: стержень и бородки, край рваный
  const quill=canvas(256,64,(x,w,h,r)=>{x.clearRect(0,0,w,h);for(let i=0;i<620;i++){const X=i/620*w*1.12-20,k=clamp((X+20)/w),H=h*(.95-.72*(1-k)**1.6)*(.93+r()*.07);const c=.5+.5*Math.sin(X*.09+r()*.5);x.strokeStyle=c>.55?`rgb(${150+r()*24|0},${138+r()*20|0},${116+r()*18|0})`:`rgb(${84+r()*20|0},${70+r()*16|0},${54+r()*12|0})`;x.lineWidth=1.3;x.beginPath();x.moveTo(X,h);x.quadraticCurveTo(X+6,h-H*.6,X+17,h-H);x.stroke()}x.fillStyle='#d8cba8';x.fillRect(0,h-4,w,4)});
  const sky=new T.DataTexture(new Uint8Array([...Array(8)].flatMap((_,y)=>[...Array(16)].flatMap(()=>y<4?[74+y*6,70+y*6,64+y*6,255]:[118+y*9,134+y*9,156+y*9,255]))),16,8);sky.mapping=T.EquirectangularReflectionMapping;sky.magFilter=T.LinearFilter;sky.colorSpace=T.SRGBColorSpace;sky.needsUpdate=true; // сталь отражает небо
  const M=(c,o,rx,ry)=>worldify(new T.MeshStandardMaterial({map:tx(c,true,rx,ry),bumpMap:tx(grey(c),false,rx,ry),bumpScale:.6,roughness:.86,metalness:0,...o}),{key:'bow'});
  return{wood:M(wood,{roughness:.80,color:0xcfc6ba}),shaft:M(shaft,{}),hide:M(hide,{roughness:.92,bumpScale:1.2},2,2),cord:M(cord,{roughness:.94},40,1),steel:M(steel,{metalness:.88,roughness:.38,envMap:sky,envMapIntensity:1.1}),quill:worldify(new T.MeshStandardMaterial({map:tx(quill,true),alphaTest:.35,side:T.DoubleSide,roughness:.93,metalness:0}),{key:'bow'})}}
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
export function arrowParts(){const M=mat(),c=new T.CatmullRomCurve3([new V(0,0,0),new V(0,0,-.25),new V(0,0,-.5),new V(0,0,-.735)]),sh=new T.TubeGeometry(c,24,.0042,8,false);
  const s=new T.Shape();s.moveTo(0,.072);s.bezierCurveTo(.005,.052,.0125,.030,.0118,.014);s.bezierCurveTo(.011,.006,.005,.001,.0032,-.004);s.lineTo(-.0032,-.004);s.bezierCurveTo(-.005,.001,-.011,.006,-.0118,.014);s.bezierCurveTo(-.0125,.030,-.005,.052,0,.072);
  const hd=new T.ExtrudeGeometry(s,{depth:.0008,bevelEnabled:true,bevelThickness:.0016,bevelSize:.0022,bevelSegments:3,curveSegments:14});hd.translate(0,0,-.0004);hd.rotateX(-Math.PI/2);hd.translate(0,0,-.726);
  const so=new T.LatheGeometry([[.0001,.0],[.0052,.001],[.0056,.008],[.0050,.03],[.0030,.052],[.0001,.056]].map(([r,y])=>new T.Vector2(r,y)),12);so.rotateX(-Math.PI/2);so.translate(0,0,-.700);
  const nk=new T.LatheGeometry([[.0001,-.002],[.0040,-.001],[.0050,.006],[.0046,.016],[.0040,.022]].map(([r,y])=>new T.Vector2(r,y)),10);nk.rotateX(-Math.PI/2);
  const fs=new T.Shape();fs.moveTo(0,0);fs.lineTo(.105,0);fs.bezierCurveTo(.085,.008,.045,.021,.012,.021);fs.bezierCurveTo(.004,.021,0,.014,0,0);const F=[];for(let i=0;i<3;i++){const g=new T.ShapeGeometry(fs,12),P=g.attributes.position,U=g.attributes.uv;for(let k=0;k<P.count;k++){const x=P.getX(k),y=P.getY(k);U.setXY(k,1-x/.105,y/.021*.96+.02);P.setZ(k,Math.sin(y*90)*.0016)}g.computeVertexNormals();g.rotateY(Math.PI/2);g.translate(0,.0036,-.026);g.rotateZ(i*2.0944+.52);F.push({g,m:M.quill})}
  return[{g:sh,m:M.shaft},{g:hd,m:M.steel},{g:so,m:M.steel},{g:nk,m:M.hide},...F]}
// много стрел одним махом: по одному InstancedMesh на деталь
export class Arrows{
  constructor(parts,max){this.max=max;this.root=new T.Group();this.L=parts.map(({g,m})=>{const q=new T.InstancedMesh(g,m,max);q.instanceMatrix.setUsage(T.DynamicDrawUsage);q.frustumCulled=false;q.castShadow=q.receiveShadow=true;q.count=0;this.root.add(q);return q});this.q=new T.Quaternion();this.r=new T.Quaternion();this.m=new T.Matrix4();this.s=new V();this.f=new V(0,0,-1);this.b=new V()}
  begin(){this.i=0}
  // p — остриё, d — направление, roll — вращение вокруг оси, deep — насколько ушла в цель, far — расстояние до глаза: вдали стрела толще, иначе её не видно
  put(p,d,roll,deep,far,off){if(this.i>=this.max)return;this.q.setFromUnitVectors(this.f,d).multiply(this.r.setFromAxisAngle(this.f,roll));const k=clamp(far*.10,1,6);this.b.copy(p).addScaledVector(d,deep-LEN);if(off)this.b.add(off);this.m.compose(this.b,this.q,this.s.set(k,k,1));for(const q of this.L)q.setMatrixAt(this.i,this.m);this.i++}
  end(){for(const q of this.L){q.count=this.i;q.visible=this.i>0;if(this.i)q.instanceMatrix.needsUpdate=true}}
}
