// Мелкие звери и птицы: сурки у нор и стайка вьюрков. Сурок первым замечает хищника и свистит — это слышит и козерог, и его враг.
import * as T from '../../vendor/three.module.js';
import {worldify,U} from './atmosphere.js';import {rng,clamp,ss,damp,dampA,wrapA} from '../util.js';
const M=new T.Matrix4(),R=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(),P=new T.Vector3(),S=new T.Vector3();
// тело из мягких шаров, сшитых в одну поверхность: [x,y,z, радиусы, цвет]. Ось z — вперёд, начало — у задних лап
function blobs(L,hair=.012){const p=[],n=[],c=[],ix=[];let k=0;const r=rng(7);
  for(const[x,y,z,a,b,d,col,rx=0]of L){const g=new T.IcosahedronGeometry(1,2),q=g.attributes.position;E.set(rx,0,0);R.makeRotationFromEuler(E);for(let i=0;i<q.count;i++){P.fromBufferAttribute(q,i);S.set(P.x/a,P.y/b,P.z/d).normalize().transformDirection(R);const h=1+hair*8*(Math.sin(P.x*23+P.y*31)*Math.sin(P.z*29)*.5);P.set(P.x*a*h,P.y*b*h,P.z*d*h).applyMatrix4(R);const u=clamp(.62+.5*S.y);p.push(P.x+x,P.y+y,P.z+z);n.push(S.x,S.y,S.z);const v=u*(.86+r()*.28);c.push(col[0]*v,col[1]*v,col[2]*v);ix.push(k++)}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(ix);return g}
const FUR=[.40,.27,.14],BEL=[.52,.34,.17],DRK=[.12,.085,.06],FACE=[.26,.18,.11];
const marmotGeo=()=>blobs([[0,.125,.05,.105,.105,.15,FUR],[0,.120,.19,.092,.098,.13,FUR],[0,.085,.12,.080,.070,.15,BEL],[0,.165,.315,.062,.060,.082,FUR],[0,.148,.385,.036,.032,.040,FACE],[0,.160,.418,.013,.010,.010,DRK],[.042,.186,.352,.008,.009,.010,DRK],[-.042,.186,.352,.008,.009,.010,DRK],[.050,.205,.285,.016,.018,.010,FACE],[-.050,.205,.285,.016,.018,.010,FACE],[.062,.050,.235,.024,.055,.026,FUR],[-.062,.050,.235,.024,.055,.026,FUR],[.066,.010,.255,.020,.012,.034,DRK],[-.066,.010,.255,.020,.012,.034,DRK],[.075,.055,.0,.042,.060,.058,FUR],[-.075,.055,.0,.042,.060,.058,FUR],[.080,.010,.030,.022,.013,.046,DRK],[-.080,.010,.030,.022,.013,.046,DRK],[0,.080,-.14,.034,.028,.085,FUR,.35],[0,.055,-.215,.030,.024,.050,DRK,.35]]);
function finchGeo(){const p=[],c=[],ix=[];const body=blobs([[0,0,0,.034,.032,.062,[.42,.36,.30]],[0,.018,.058,.024,.024,.028,[.34,.29,.25]],[0,.016,.088,.006,.006,.012,[.12,.10,.08]],[0,.002,-.082,.016,.006,.042,[.20,.17,.15]]],.004);
  const q=body.attributes;for(let i=0;i<q.position.count;i++){p.push(q.position.getX(i),q.position.getY(i),q.position.getZ(i));c.push(q.color.getX(i),q.color.getY(i),q.color.getZ(i));ix.push(i)}let k=p.length/3;
  for(const s of[-1,1]){const v=[[.02,.03],[.02,-.04],[.085,.035],[.085,-.045],[.165,-.01]];v.forEach(([x,z],i)=>{p.push(x*s,.012,z);const a=i>1?[.90,.88,.84]:[.36,.30,.25];c.push(...(i==4?[.12,.1,.1]:a))});ix.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4);k+=5}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(ix);g.computeVertexNormals();return g}
export class Fauna{
  constructor(hf,lay){this.hf=hf;this.dens=lay.dens;this.group=new T.Group();this.r=rng(41);this.a=[];this.pt=0;this.alarm=0;
    this.mm=new T.InstancedMesh(marmotGeo(),worldify(new T.MeshLambertMaterial({vertexColors:true}),{key:'marmot'}),10);this.mm.castShadow=true;this.mm.receiveShadow=true;
    this.fm=new T.InstancedMesh(finchGeo(),worldify(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),{key:'finch',compile:s=>{s.vertexShader='uniform float uTime;\n'+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=position;{float ph=float(gl_InstanceID)*1.7,fl=instanceMatrix[1].w;float x=max(abs(position.x)-.018,0.)*step(.034,abs(position.x));float b=smoothstep(-.35,.25,sin(uTime*7.+ph));transformed.y+=x*sin(uTime*46.+ph)*1.35*b*fl;transformed.x*=mix(.30,1.,mix(.25,1.,b)*fl*step(.034,abs(position.x))+1.-step(.034,abs(position.x)));}').replace('w_=instanceMatrix*w_;','mat4 im_=instanceMatrix;im_[1].w=0.;w_=im_*w_;').replace('#include <project_vertex>','mat4 im2_=instanceMatrix;im2_[1].w=0.;vec4 mvPosition=modelViewMatrix*(im2_*vec4(transformed,1.));gl_Position=projectionMatrix*mvPosition;')}}),14);
    for(const m of[this.mm,this.fm]){m.count=0;m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);this.group.add(m)}
    this.fl=null}
  update(dt,sim,cam){this.marmots(dt,sim,cam);this.finches(dt,sim,cam)}
  marmots(dt,sim,cam){const w=U.uSea.value,hf=this.hf,on=w.w<.5&&sim.night<.35&&sim.storm<.5; // зимой спят, ночью и в буран сидят в норах
    if((this.pt-=dt)<0){this.pt=1.2;this.a=this.a.filter(m=>Math.hypot(m.d.x-cam.x,m.d.z-cam.z)<150);for(const d of this.dens){if(this.a.length>=10)break;const q=Math.hypot(d.x-cam.x,d.z-cam.z);if(q<120&&q>22&&!this.a.some(m=>m.d===d)){const n=2+(this.r()*2|0);for(let i=0;i<n&&this.a.length<10;i++)this.a.push({d,x:d.x,z:d.z,yaw:this.r()*6,up:0,out:0,t:this.r()*4,st:'hide',tx:d.x,tz:d.z,v:0,s:d.s*(i?.82:1),ph:this.r()*9})}}
      this.foe=sim.animals.filter(a=>!a.dead&&Math.hypot(a.pos.x-cam.x,a.pos.z-cam.z)<190)}
    this.alarm-=dt;let n=0;
    for(const m of this.a){m.t-=dt;let near=1e9,who=null;for(const a of this.foe||[]){const lim=a.kind=='leopard'?(a.crouch?.55:1):2.6,q=Math.hypot(a.pos.x-m.x,a.pos.z-m.z)*lim;if(q<near){near=q;who=a}}
      const danger=near<34;if(m.st!='hide'&&m.st!='flee'&&(danger||!on)){if(danger&&this.alarm<0&&who.kind=='leopard'){this.alarm=9;sim.emit('marmot',{x:m.x,y:hf.height(m.x,m.z)+.4,z:m.z,by:who})}m.st='flee';m.t=.15+this.r()*.5}
      if(m.st=='hide'){m.out=damp(m.out,0,9,dt);if(m.t<0&&on&&near>60){m.st='watch';m.t=3+this.r()*5;m.x=m.d.x;m.z=m.d.z}else if(m.t<0)m.t=3+this.r()*8}
      else{m.out=damp(m.out,1,6,dt);if(m.st=='flee'){if(m.t<0){m.tx=m.d.x;m.tz=m.d.z;m.v=3.6;if(Math.hypot(m.tx-m.x,m.tz-m.z)<.25){m.st='hide';m.t=16+this.r()*20;m.v=0}}}
        else if(m.t<0){if(m.st=='watch'){m.st='graze';m.t=5+this.r()*8;const a=this.r()*6.283,q=1.2+this.r()*4;m.tx=m.d.x+Math.cos(a)*q;m.tz=m.d.z+Math.sin(a)*q}else{m.st='watch';m.t=3+this.r()*7}}
        if(m.st=='graze')m.v=.55;if(m.st=='watch')m.v=0}
      const dx=m.tx-m.x,dz=m.tz-m.z,l=Math.hypot(dx,dz);let mv=0;if(m.v&&l>.12){m.yaw=dampA(m.yaw,Math.atan2(dx,dz),8,dt);mv=Math.min(l,m.v*dt);m.x+=dx/l*mv;m.z+=dz/l*mv}
      m.up=damp(m.up,m.st=='watch'?1:0,m.st=='watch'?5:9,dt);if(m.out<.02)continue;const g=hf.height(m.x,m.z),hop=mv>0?Math.abs(Math.sin((m.ph+=dt*(m.v>1?17:7))))*(m.v>1?.05:.012):Math.sin(sim.time*2+m.ph)*.002,s=m.s*1.18;
      hf.normal(m.x,m.z,.3,P);const pt=-1.22*m.up+(m.st=='graze'&&!mv?.10+Math.sin(sim.time*6+m.ph)*.05:0)*(1-m.up)-Math.asin(clamp(P.x*Math.sin(m.yaw)+P.z*Math.cos(m.yaw),-.6,.6))*-1*(1-m.up),y2=m.yaw+(m.up>.5?Math.sin(sim.time*.5+m.ph)*.7:0);
      Q.setFromEuler(E.set(pt,y2,0,'YXZ'));M.compose(P.set(m.x,g+hop+.06*m.up*s-(1-m.out)*.5,m.z),Q,S.set(s,s,s));this.mm.setMatrixAt(n++,M)}
    this.mm.count=n;this.mm.instanceMatrix.needsUpdate=true}
  finches(dt,sim,cam){const hf=this.hf,r=this.r,N=14;let F=this.fl;
    const spot=(x,z,R0,R1)=>{for(let i=0;i<14;i++){const a=r()*6.283,q=R0+r()*(R1-R0),X=x+Math.cos(a)*q,Z=z+Math.sin(a)*q;if(Math.abs(X)<hf.half-60&&Math.abs(Z)<hf.half-60&&hf.normal(X,Z,2,P).y>.72)return[X,Z]}return[x+R0,z]};
    if(!F||Math.hypot(F.x-cam.x,F.z-cam.z)>170){const[x,z]=spot(cam.x,cam.z,28,60);F=this.fl={x,z,st:'sit',t:8+r()*10,b:[...Array(N)].map(()=>({ox:(r()-.5)*7,oz:(r()-.5)*7,x:0,y:0,z:0,yaw:r()*6,d:r()*.9,ph:r()*9,k:0}))};for(const b of F.b){b.x=x+b.ox;b.z=z+b.oz;b.y=hf.height(b.x,b.z)}}
    if(sim.night>.4||sim.storm>.6){this.fm.count=0;return}F.t-=dt;
    if(F.st=='sit'){const near=Math.min(...(this.foe||[]).map(a=>Math.hypot(a.pos.x-F.x,a.pos.z-F.z)-(a.speed>3?5:0)),99);if(near<9||F.t<0){F.st='fly';F.f=0;F.sx=F.x;F.sz=F.z;[F.x,F.z]=spot(F.x,F.z,35,75);F.T=Math.hypot(F.x-F.sx,F.z-F.sz)/9.5;for(const b of F.b){b.ax=b.x;b.az=b.z;b.ay=b.y;b.ox=(r()-.5)*8;b.oz=(r()-.5)*8;b.h=5+r()*4}}}
    let n=0;if(F.st=='fly'){F.f+=dt/F.T;if(F.f>1.28){F.st='sit';F.t=12+r()*22}}
    for(const b of F.b){let fl=0,rol=0;if(F.st=='fly'){const t=clamp((F.f-b.d*.22)),e=ss(0,1,t)*.35+t*.65,tx=F.x+b.ox,tz=F.z+b.oz,ty=hf.height(tx,tz);const ox=b.x,oz=b.z,s1=Math.sin(sim.time*1.6+b.ph)*3.2*Math.sin(t*Math.PI);b.x=b.ax+(tx-b.ax)*e+Math.cos(b.ph)*s1;b.z=b.az+(tz-b.az)*e+Math.sin(b.ph)*s1;const arc=Math.sin(Math.PI*Math.min(1,t))**.8*b.h;b.y=Math.max(hf.base(b.x,b.z)+.3*(t<1?1:0),b.ay+(ty-b.ay)*t)+arc+Math.sin(sim.time*7+b.ph)*.18*(arc>1?1:0);if(t>=1)b.y=ty;if(dt>0&&t>0&&t<1){const vx=b.x-ox,vz=b.z-oz;if(vx*vx+vz*vz>1e-7){const y=Math.atan2(vx,vz);rol=clamp(wrapA(y-b.yaw)*-6,-.8,.8);b.yaw=dampA(b.yaw,y,9,dt)}fl=1}}
      else if((b.k-=dt)<0){b.k=.25+r()*1.6;b.yaw+=(r()-.5)*1.6;const q=.07+r()*.12;b.x+=Math.sin(b.yaw)*q;b.z+=Math.cos(b.yaw)*q;b.y=hf.height(b.x,b.z)}
      const s=1.35;Q.setFromEuler(E.set(fl?0:-.25+(b.k<.12?.6:0),b.yaw,rol,'YXZ'));M.compose(P.set(b.x,b.y+(fl?0:.045),b.z),Q,S.set(s,s,s));M.elements[7]=fl;this.fm.setMatrixAt(n++,M)}
    this.fm.count=n;this.fm.instanceMatrix.needsUpdate=true}
}
