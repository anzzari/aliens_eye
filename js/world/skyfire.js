// МОЛНИЯ И СВЕЧЕНИЕ ЛУЧНИЦЫ: светлые ленты, искры, кольца, трещины в земле и каменные осколки. Всё рисуется двумя сетками, цвета приглушённые — бледный иней, без неона.
// Правила выстрелов — js/combo.js. Время эффектов идёт вместе с игрой: пауза и замедление их тоже касаются.
import * as T from '../../vendor/three.module.js';
import {worldify} from './atmosphere.js';import {clamp,lerp,ss,rng} from '../util.js';
const V=T.Vector3,UP=new V(0,1,0),a_=new V,b_=new V,c_=new V,d_=new V,n_=new V;
export const ICE=[.50,.66,.92],PALE=[.86,.93,1.0],WARM=[.95,.80,.58];
class Glow{ // ленты лицом к камере; dark — обычное наложение вместо света
  constructor(max,dark){this.max=max;this.P=new Float32Array(max*12);this.U=new Float32Array(max*12);this.C=new Float32Array(max*16);const g=this.g=new T.BufferGeometry(),I=new Uint32Array(max*6);for(let i=0;i<max;i++)I.set([0,1,2,2,1,3].map(k=>k+i*4),i*6);
    this.at=[['position',this.P,3],['q',this.U,3],['col',this.C,4]].map(([n,a,s])=>{const b=new T.BufferAttribute(a,s).setUsage(T.DynamicDrawUsage);g.setAttribute(n,b);return b});g.setIndex(new T.BufferAttribute(I,1));
    this.mesh=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:dark?T.NormalBlending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-60,
      vertexShader:'attribute vec3 q;attribute vec4 col;varying vec3 u;varying vec4 c;void main(){u=q;c=col;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader:dark?'varying vec3 u;varying vec4 c;void main(){float a=c.a*smoothstep(1.,.35,abs(u.x));if(a<.01)discard;gl_FragColor=vec4(c.rgb,a);}'
        :'varying vec3 u;varying vec4 c;void main(){float r=u.z>.5?length(u.xy):abs(u.x);float s=max(0.,1.-r);float a=u.z>.5?s*s*s*.9+pow(s,9.)*.6:s*s*.55+pow(s,7.)*.75;gl_FragColor=vec4(c.rgb*a*c.a,1.);}'}));
    this.mesh.frustumCulled=false;this.mesh.renderOrder=dark?4:9;this.n=0}
  begin(cam){this.cam=cam;this.n=0}
  end(){this.g.setDrawRange(0,this.n*6);this.mesh.visible=this.n>0;if(this.n)for(const b of this.at){b.clearUpdateRanges();b.addUpdateRange(0,this.n*4*b.itemSize);b.needsUpdate=true}}
  quad(p,u,c,al){if(this.n>=this.max)return;const i=this.n++;this.P.set(p,i*12);this.U.set(u,i*12);for(let k=0;k<4;k++)this.C.set([c[0],c[1],c[2],al[k>>1]??al[0]],i*16+k*4)}
  // отрезок: w1, w2 — полуширина, al — яркость в начале и в конце
  seg(a,b,w1,w2,c,a1,a2=a1,nrm){d_.subVectors(b,a);if(nrm)n_.crossVectors(d_,nrm);else n_.crossVectors(d_,c_.subVectors(this.cam,a));if(n_.lengthSq()<1e-10)return;n_.normalize();const x=n_.x,y=n_.y,z=n_.z;
    this.quad([a.x+x*w1,a.y+y*w1,a.z+z*w1,a.x-x*w1,a.y-y*w1,a.z-z*w1,b.x+x*w2,b.y+y*w2,b.z+z*w2,b.x-x*w2,b.y-y*w2,b.z-z*w2],[1,0,0,-1,0,0,1,1,0,-1,1,0],c,[a1,a2])}
  spot(p,r,c,al,nrm){if(nrm){d_.set(1,0,0).addScaledVector(nrm,-nrm.x).normalize();n_.crossVectors(nrm,d_)}else{c_.subVectors(this.cam,p).normalize();d_.crossVectors(UP,c_).normalize();n_.crossVectors(c_,d_)}const f=(s,t)=>[p.x+(d_.x*s+n_.x*t)*r,p.y+(d_.y*s+n_.y*t)*r,p.z+(d_.z*s+n_.z*t)*r];this.quad([...f(-1,-1),...f(1,-1),...f(-1,1),...f(1,1)],[-1,-1,1,1,-1,1,-1,1,1,1,1,1],c,[al,al])}
  // кольцо поперёк оси; from и to — часть окружности
  ring(p,ax,r,w,c,al,from=0,to=6.2832,n=40){const x=new V().crossVectors(ax,Math.abs(ax.y)>.9?new V(1,0,0):UP).normalize(),y=new V().crossVectors(ax,x),k=Math.max(3,Math.ceil(n*(to-from)/6.2832)),q=(t,o)=>o.copy(p).addScaledVector(x,Math.cos(t)*r).addScaledVector(y,Math.sin(t)*r);const A=new V,B=new V;q(from,A);for(let i=1;i<=k;i++){q(lerp(from,to,i/k),B);this.seg(A,B,w,w,c,al);A.copy(B)}}
  // ломаная молния: h — размах, r — случайные числа, ветви отходят в стороны
  bolt(a,b,h,w,c,al,r,br=.25,n=14,deep=0){const L=a.distanceTo(b),ax=new V().subVectors(b,a).normalize(),x=new V().crossVectors(ax,Math.abs(ax.y)>.9?new V(1,0,0):UP).normalize(),y=new V().crossVectors(ax,x),A=a.clone(),B=new V;let ox=0,oy=0;
    for(let i=1;i<=n;i++){const u=i/n,e=Math.min(1,(1-u)*4);ox=ox*.55+(r()-.5)*h*1.5;oy=oy*.55+(r()-.5)*h*1.5;B.lerpVectors(a,b,u).addScaledVector(x,ox*e).addScaledVector(y,oy*e);this.seg(A,B,w*(1-.35*u),w*(1-.35*(u+1/n)),c,al);if(deep<2&&r()<br){const f=B.clone().addScaledVector(ax,L*(.05+r()*.12)).addScaledVector(x,(r()-.5)*h*5).addScaledVector(y,(r()-.5)*h*5);this.bolt(B.clone(),f,h*.5,w*.55,c,al*.6,r,br*.6,5,deep+1)}A.copy(B)}}
}
// ---- осколки породы: гладкие куски, смятые шумом
function stones(){const geo=(seed)=>{const r=rng(seed),g=new T.IcosahedronGeometry(1,5),P=g.attributes.position,W=[...Array(9)].map(()=>[r()*2-1,r()*2-1,r()*2-1,.7+r()*3.4,r()*6.28,.05+r()*.13]),v=new V;for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).normalize();let k=1;for(const[x,y,z,f,p,m]of W)k+=Math.sin((v.x*x+v.y*y+v.z*z)*f*2+p)*m*(1.4/f+.35);P.setXYZ(i,v.x*k*.62,v.y*k*1.35,v.z*k*.5)}g.computeVertexNormals();return g};
  const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d'),r=rng(77);x.fillStyle='#6f6b65';x.fillRect(0,0,256,256);for(let i=0;i<5200;i++){x.globalAlpha=.08+r()*.22;x.fillStyle=['#4b4945','#8b867d','#5c564d','#a09a8e'][r()*4|0];const s=.6+r()*3.4;x.beginPath();x.ellipse(r()*256,r()*256,s*(1+r()*2),s,r()*3,0,7);x.fill()}x.globalAlpha=1;const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;const b=new T.CanvasTexture(c);b.wrapS=b.wrapT=T.RepeatWrapping;
  const m=worldify(new T.MeshStandardMaterial({map:t,bumpMap:b,bumpScale:1.4,roughness:.9,metalness:0}),{key:'shard'});return[3,11,29].map(s=>{const q=new T.InstancedMesh(geo(s),m,14);q.instanceMatrix.setUsage(T.DynamicDrawUsage);q.castShadow=q.receiveShadow=true;q.frustumCulled=false;q.count=0;q.visible=false;return q})}
export class Skyfire{
  constructor(hf,fx){this.hf=hf;this.fx=fx;this.root=new T.Group();this.lit=new Glow(3600,false);this.dark=new Glow(1400,true);this.st=stones();this.root.add(this.dark.mesh,this.lit.mesh,...this.st);this.L=[];this.t=0;this.seed=1;this.ch=null;this.q=new T.Quaternion;this.m=new T.Matrix4;this.s=new V;this.e=new T.Euler}
  clear(){this.L.length=0;this.ch=null;for(const s of this.st)s.count=0,s.visible=false;this.lit.begin(new V);this.lit.end();this.dark.begin(new V);this.dark.end()}
  add(k,o){this.L.push({k,t:0,seed:this.seed++,...o})}
  // собирается сила: p — остриё, d — направление, k — 0..1, big — «Раскол неба»
  charge(p,d,k,big,feet){if(!this.ch)this.ch={t:0,seed:this.seed++,cr:null};Object.assign(this.ch,{p:p.clone(),d:d.clone(),k,big});if(big&&!this.ch.cr)this.ch.cr=this.crack(feet,d,16)}
  // выстрел или отмена
  release(shot){const c=this.ch;this.ch=null;if(c&&c.cr)this.add('crack',{cr:c.cr,life:shot?5.5:1.2,shot,k0:c.k})}
  crack(o,d,len){const r=rng(this.seed*31+5),hf=this.hf,L=[],S=[],dx=d.x,dz=d.z,l=Math.hypot(dx,dz)||1,X=dx/l,Z=dz/l,put=(x,z)=>new V(x,hf.height(x,z)+.06,z);let y=0;
    const line=(x,z,ang,n,st,w,u0)=>{let A=put(x,z),pw=w*.5;for(let i=0;i<n;i++){ang+=(r()-.5)*1.5;ang*=.72;const c=Math.cos(ang),s=Math.sin(ang),st2=st*(.6+r()*.8);x+=(X*c-Z*s)*st2;z+=(Z*c+X*s)*st2;const B=put(x,z),u=u0+Math.hypot(x-o.x,z-o.z);const j=w*(1-.8*(i+1)/n)*(.35+r()*1.1);L.push({a:A,b:B,w:pw,w2:j,u});pw=j;if(w>.03&&r()<.30)line(x,z,ang+(r()<.5?-1:1)*(.7+r()*.7),4+r()*5|0,st*.75,w*.5,u0);A=B}};
    line(o.x+X*.5,o.z+Z*.5,0,Math.round(len/.34),.34,.075,0);line(o.x+X*.3,o.z+Z*.3,.8,7,.34,.035,0);line(o.x+X*.3,o.z+Z*.3,-.8,7,.34,.035,0);
    for(let i=0;i<26;i++){const u=.8+Math.pow(r(),.8)*(len-2),s=(r()-.5)*(.5+u*.10),x=o.x+X*u-Z*s,z=o.z+Z*u+X*s;S.push({x,z,y:hf.height(x,z),u,s:.05+r()*.13,h:.25+r()*.95,ph:r()*6.28,sp:.6+r()*1.4,rx:r()*3,ry:r()*6,vx:X*(3+r()*6)-Z*s*5,vz:Z*(3+r()*6)+X*s*5,vy:2+r()*4,i:i%3})}
    return{L,S,len}}
  // T — сколько секунд летит острие
  bolt(o,p,heavy,T=.06){this.add('beam',{o:o.clone(),p:p.clone(),d:p.clone().sub(o).normalize(),life:T+(heavy?1.5:.95),heavy,T})}
  strike(p){const y=this.hf.height(p.x,p.z),q=new V(p.x,Math.max(p.y,y+.05),p.z);this.add('strike',{p:q,life:1.7,cr:this.star(q)});const f=this.fx;if(f){const sf=this.hf.surface?this.hf.surface(q.x,q.z).kind:'scree';for(let i=0;i<4;i++)f.burst(q.x+(Math.random()-.5),q.y,q.z+(Math.random()-.5),i&1?'scree':sf,2.6)}}
  star(p){const r=rng(this.seed*17+3),L=[],hf=this.hf;for(let j=0;j<9;j++){let g=j/9*6.283+r()*.5,x=p.x,z=p.z,A=new V(x,hf.height(x,z)+.06,z);const n=4+r()*4|0;for(let i=0;i<n;i++){g+=(r()-.5)*.8;x+=Math.cos(g)*.42;z+=Math.sin(g)*.42;const B=new V(x,hf.height(x,z)+.06,z);L.push({a:A,b:B,w:.06*(1-.8*i/n),u:i*.42});A=B}}return L}
  spark(p,n,v,c=ICE){for(let i=0;i<n;i++){const a=Math.random()*6.283,u=Math.random()*1.8-.3,s=v*(.4+Math.random());this.add('spark',{p:p.clone(),v:new V(Math.cos(a)*s,u*s*.8+v*.3,Math.sin(a)*s),life:.25+Math.random()*.55,c})}if(this.L.length>420)this.L.splice(0,this.L.length-420)}
  ringAt(p,d,r,life=.4,al=.5){this.add('ring',{p:p.clone(),d:d.clone(),r,life,al})}
  // trails: стрелы в полёте [{p,d,v,g}]
  update(dt,cam,trails=[]){this.t+=dt;const G=this.lit,D=this.dark,t=this.t;G.begin(cam);D.begin(cam);const cnt=[0,0,0],tick=Math.floor(t*22);
    const cracks=(L,reach,al,hot)=>{for(const s of L){const g=clamp((reach-s.u)/1.2);if(g<=0)continue;const w2=s.w2??s.w*.85;D.seg(s.a,s.b,s.w*g*1.5,w2*g*1.5,[.03,.028,.026],.85*al,.85*al,UP);if(hot>.01){G.seg(s.a,s.b,s.w*g*.42,w2*g*.42,PALE,.6*hot*g,.6*hot*g,UP);G.seg(s.a,s.b,.05+s.w*g*3,.05+w2*g*3,ICE,.13*hot*g,.13*hot*g,UP)}}};
    const stone=(s,x,y,z,k,rx,ry)=>{const q=this.st[s.i];if(cnt[s.i]>=14)return;this.m.compose(a_.set(x,y,z),this.q.setFromEuler(this.e.set(rx,ry,rx*.6)),this.s.setScalar(s.s*k));q.setMatrixAt(cnt[s.i]++,this.m)};
    const C=this.ch;if(C){C.t+=dt;const k=C.k,r=rng(C.seed),z=C.big?1.35:1,p=C.p;
      // лучи и дуги сходятся к острию
      const n=C.big?16:13;for(let i=0;i<n;i++){const ph=(t*(1.3+r()*1.1)+r())%1,u=r()*2-1,w=r()*6.283,q=Math.sqrt(1-u*u),far=(1.9+r()*1.4)*z,d0=far*(1-ph)**1.5+.05,d1=Math.max(.02,d0-.55*(1-ph)-.08);b_.set(q*Math.cos(w),u*.8,q*Math.sin(w));if(b_.y<-.35)b_.y*=.3;const A=p.clone().addScaledVector(b_,d0),B=p.clone().addScaledVector(b_,d1);G.seg(A,B,.004,.018*z,i%4?ICE:PALE,0,.62*Math.sin(ph*Math.PI)*ss(0,.2,k+.05))}
      for(let i=0;i<4;i++){const s=r()*6.28,ph=(t*(.7+r()*.5)+r())%1,R=(1.35*(1-ph)+.16)*z;G.ring(p.clone().addScaledVector(C.d,(r()-.5)*.5),i&1?C.d:new V(r()-.5,1,r()-.5).normalize(),R,.010,ICE,.42*Math.sin(ph*Math.PI)*k,s+t*3,s+t*3+1.3+r())}
      const pu=.85+.15*Math.sin(t*31);G.spot(p,(.16+.26*k)*z*pu,ICE,.35+.5*k);G.spot(p,(.05+.07*k)*z,PALE,.8+.5*k);G.seg(p.clone().addScaledVector(C.d,-.72),p,.012,.03+.02*k,PALE,.15,.6+.5*k);
      const R=rng(C.seed+tick);for(let i=0;i<(k>.5?3:1);i++){b_.set(R()-.5,R()-.35,R()-.5).normalize();G.bolt(p,p.clone().addScaledVector(b_,(.3+.55*k)*z),.10,.007,PALE,.55*k,R,.3,6)}
      if(C.big&&C.cr){cracks(C.cr.L,k*C.cr.len,1,.35+.75*k*(.8+.2*Math.sin(t*17)));for(const s of C.cr.S){const g=clamp((k*C.cr.len-s.u)/2.5);if(g>0){const e=ss(0,1,g);stone(s,s.x+Math.sin(t*23+s.ph)*.008*k,s.y-.10+s.h*e*(.55+.45*k)+Math.sin(t*2.1+s.ph)*.03,s.z,.35+.65*e,s.rx+t*.35*s.sp,s.ry+t*.5*s.sp)}}}}
    for(const e of this.L){e.t+=dt;const u=e.t/e.life;if(u>=1)continue;
      if(e.k=='spark'){e.v.y-=7*dt;e.v.multiplyScalar(Math.exp(-1.8*dt));e.p.addScaledVector(e.v,dt);const g=this.hf.height(e.p.x,e.p.z)+.02;if(e.p.y<g){e.p.y=g;e.v.y=Math.abs(e.v.y)*.35}G.seg(a_.copy(e.p).addScaledVector(e.v,-.035).clone(),e.p,.003,.011,e.c,0,1.1*(1-u))}
      else if(e.k=='ring')G.ring(e.p,e.d,e.r*(1-(1-u)**3)+.04,.05*(1-u)+.006,ICE,e.al*(1-u)**1.5);
      else if(e.k=='crack'){const f=e.shot?1-ss(.55,1,u):1-u,hot=e.shot?1.3*Math.exp(-e.t*1.1):.5*(1-u),re=e.shot?e.k0*e.cr.len+e.t*60:e.k0*e.cr.len;cracks(e.cr.L,re,f,hot);
        for(const s of e.cr.S){const T0=e.t;let x=s.x,z=s.z,y,y0=s.y-.10+s.h*(.55+.45*e.k0);if(s.u>e.k0*e.cr.len&&!e.shot)continue;if(e.shot){const q=T0-s.u*.006;if(q<0){y=y0}else{x+=s.vx*(1-Math.exp(-q*1.5))/1.5;z+=s.vz*(1-Math.exp(-q*1.5))/1.5;y=y0+s.vy*q-4.9*q*q}}else y=y0-4.9*T0*T0;const g=this.hf.height(x,z)-.02;const hit=y<g;if(hit)y=g;const k=1-ss(.6,1,u),w=hit?(s.w??=T0):T0;stone(s,x,y,z,k,s.rx+w*3*s.sp,s.ry+w*4*s.sp)}}
      else if(e.k=='beam'){const h=e.heavy?1.5:1,go=clamp(e.t/e.T),B=e.o.clone().lerp(e.p,go),L=e.o.distanceTo(e.p),a0=Math.max(0,e.t-e.T),w=Math.exp(-a0*13),A=B.clone().addScaledVector(e.d,-Math.min(L*go,11*h)); // яркий хвост тянется за стрелой, по всему пути гаснут разряды
        G.seg(A,B,.002,.085*h*w+.004,PALE,0,1.3*w);G.seg(A,B,.01,.30*h*w+.008,ICE,0,.62*w);if(go<1)G.spot(B,.34*h,PALE,.8);
        const R=rng(e.seed*99+tick),a=.9*Math.exp(-a0*2.6)*(.6+.4*R());const N=e.heavy?3:2;for(let i=0;i<N;i++)G.bolt(A,B,.20*h+.2*u,.014*h,i?ICE:PALE,a*(i?.7:1),R,.22,16);const D0=e.o.distanceTo(A);if(D0>1)G.bolt(e.o,A,.16*h+.3*u,.008*h,ICE,.34*Math.exp(-e.t*2.4)*(.4+.6*R()),R,.12,Math.min(30,8+D0*.5|0));
        for(let i=0;i<4;i++){const q=clamp((e.t-i*.03)/.55);if(q<=0||q>=1)continue;G.ring(a_.copy(e.o).addScaledVector(e.d,.35+i*(.9+.8*q)*h).clone(),e.d,(.18+(1.5-i*.22)*h*(1-(1-q)**3)),.045*(1-q)+.006,i&1?PALE:ICE,.75*(1-q)**1.6)}
        G.spot(e.o,.7*h*Math.exp(-e.t*9),PALE,.9)}
      else if(e.k=='strike'){const R=rng(e.seed*77+tick),w=Math.exp(-e.t*5),a=Math.exp(-e.t*2.4)*(.55+.45*R()),top=e.p.clone().add(b_.set(2.5*(rng(e.seed)()-.5),24,1));cracks(e.cr,e.t*22,1-ss(.6,1,u),1.2*Math.exp(-e.t*2));
        G.seg(top,e.p,.10+.5*w,.05+.32*w,PALE,.1*w,1.25*w);G.seg(top,e.p,.5+1.1*w,.3+.9*w,ICE,.05*w,.55*w);for(let i=0;i<3;i++)G.bolt(top,e.p,.7,.045-.01*i,i?ICE:PALE,1.1*a*(1-.25*i),R,.3,20);
        const Q=new V;for(let i=0;i<6;i++){const g=R()*6.283,l=(1+R()*2.6)*(1-.4*u),x=e.p.x+Math.cos(g)*l,z=e.p.z+Math.sin(g)*l;Q.set(x,this.hf.height(x,z)+.04+R()*.3,z);G.bolt(e.p,Q,.28,.018,ICE,.9*a,R,.3,7)}
        for(let i=0;i<3;i++){const q=clamp((e.t-i*.07)/.6);if(q>0&&q<1)G.ring(a_.copy(e.p).setY(e.p.y+.12+i*.25).clone(),UP,.3+(4.4-i*.9)*(1-(1-q)**3),.09*(1-q)+.01,ICE,.6*(1-q)**1.5,0,6.2832,56)}
        G.spot(e.p,2.4*w+.3,ICE,.7*w);G.spot(a_.copy(e.p).setY(e.p.y+.06).clone(),3.2,ICE,.40*Math.exp(-e.t*3),UP)}}
    this.L=this.L.filter(e=>e.t<e.life);
    for(const k of trails){if(k.h){ // след в воздухе: начинается за хвостом стрелы, чтобы не закрывать её, и тает за полсекунды; у светящейся ярче
        const H=k.h,g=k.g;for(let i=1;i<H.length;i++){const f0=clamp(1-(k.now-H[i-1].t)/.55),f1=clamp(1-(k.now-H[i].t)/.55),s=(1-f1)*.05;const A=a_.copy(H[i-1]).addScaledVector(k.d,-.84).clone(),B=b_.copy(H[i]).addScaledVector(k.d,-.84).clone();G.seg(A,B,.012+s,.012+s,PALE,.34*f0*f0,.34*f1*f1);if(g){G.seg(A,B,.004+.03*f0,.004+.03*f1,ICE,.42*g*f0*f0,.42*g*f1*f1);G.seg(A,B,.008*f0,.008*f1,PALE,.5*g*f0*f0,.5*g*f1*f1)}}if(g)G.spot(a_.copy(k.p).clone(),.07,ICE,.35*g);continue}
      const l=Math.min(3.4,k.v*.045)*k.g;G.seg(a_.copy(k.p).addScaledVector(k.d,-l-.5).clone(),k.p,.002,.026,ICE,0,.75*k.g);G.seg(a_.copy(k.p).addScaledVector(k.d,-l*.35-.4).clone(),k.p,.001,.009,PALE,0,.9*k.g)}
    this.st.forEach((q,i)=>{q.count=cnt[i];q.visible=cnt[i]>0;if(cnt[i])q.instanceMatrix.needsUpdate=true});G.end();D.end()}
}
