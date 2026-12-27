// ТЕЛО ЛУЧНИЦЫ: превращает позу из чисел (js/moves.js) в повороты костей — руки и ноги достают до цели сами (обратная кинематика), лук и стрела лежат в руках.
// Нужен скелет, где в ровной стойке у всех костей нулевой поворот и лицо смотрит в +Z: такой делает tools/models/archer.mjs.
import * as T from '../../vendor/three.module.js';
import {clamp,lerp,ss} from '../util.js';import {nockAt,REST_Y,LEN} from './bow.js';import {POSE,copy} from '../moves.js';
const V=T.Vector3,Q=T.Quaternion,D=Math.PI/180,UP=new V(0,1,0),X=new V(1,0,0),Z=new V(0,0,1);
const eu=(p,y,r,o=new Q)=>o.setFromEuler(new T.Euler(p*D,y*D,r*D,'YXZ'));
// поворот, который переводит пару направлений (a главное, b примерное) в пару (c, d)
const m1=new T.Matrix4(),m2=new T.Matrix4(),fr=(a,b,m)=>{const x=a.clone().normalize(),z=new V().crossVectors(x,b).normalize(),y=new V().crossVectors(z,x);return m.makeBasis(x,y,z)};
const turn=(a,b,c,d)=>new Q().setFromRotationMatrix(fr(c,d,m2).multiply(fr(a,b,m1).transpose()));
const twistOf=(q,ax)=>{const d=q.x*ax.x+q.y*ax.y+q.z*ax.z,t=new Q(ax.x*d,ax.y*d,ax.z*d,q.w);return t.lengthSq()<1e-8?new Q:t.normalize()};
export const SIDES=['Left','Right'];
export class Body{
  // scene — сцена из .glb; кости ищем по именам Hips, Spine, LeftArm…
  constructor(scene){this.scene=scene;const B=this.B={};scene.traverse(o=>{if(o.name&&!o.isMesh&&!B[o.name])B[o.name]=o});this.off={};this.par={};this.W={};this.P={};
    for(const n in B){const p=B[n].parent;this.off[n]=B[n].position.clone();this.par[n]=p&&B[p.name]===p?p.name:null}
    this.rest={};const pos=n=>{if(!n)return new V;if(this.rest[n])return this.rest[n];return this.rest[n]=pos(this.par[n]).clone().add(this.off[n])};for(const n in B)pos(n);
    this.order=[];const go=n=>{if(this.order.includes(n))return;this.par[n]&&go(this.par[n]);this.order.push(n)};for(const n in B)go(n);
    const R=this.rest;this.hand={};for(const s of SIDES){const f=R[s+'HandMiddle1'].clone().sub(R[s+'Hand']).normalize(),a=R[s+'HandIndex1'].clone().sub(R[s+'HandPinky1']).normalize();a.addScaledVector(f,-a.dot(f)).normalize();const n=s=='Left'?new V().crossVectors(f,a):new V().crossVectors(a,f);this.hand[s]={f,a,n}}
    this.ankle=R.LeftFoot.y;this.hip=R.Hips.y;this.grip=new V;this.gripQ=new Q;this.nock=new V;this.tip=new V;this.sway=new V;this.sv=new V;this.last=null;this.reach=R.LeftArm.distanceTo(R.LeftForeArm)+R.LeftForeArm.distanceTo(R.LeftHand)}
  static fits(scene){let n=0;scene.traverse(o=>{if(['Hips','Spine2','LeftForeArm','RightLeg','LeftHandMiddle1'].includes(o.name))n++});return n>=5}
  w(n){if(!n)return new Q;return this.W[n]||(this.W[n]=this.w(this.par[n]).clone())}
  at(n){if(!n)return new V;return this.P[n]||(this.P[n]=this.off[n].clone().applyQuaternion(this.w(this.par[n])).add(this.at(this.par[n])))}
  put(n,q){this.W[n]=q;return this}
  // две кости до цели; pole — куда торчит локоть или колено
  ik(a,b,c,to,pole,rp){const A=this.at(a),R=this.rest,l1=R[a].distanceTo(R[b]),l2=R[b].distanceTo(R[c]),d=to.clone().sub(A);let L=d.length();const mx=(l1+l2)*.998;if(L>mx){d.multiplyScalar(mx/L);L=mx}L=Math.max(L,Math.abs(l1-l2)+.02);d.normalize();
    const p=pole.clone().addScaledVector(d,-pole.dot(d));if(p.lengthSq()<1e-5)p.set(0,0,1).addScaledVector(d,-d.z);p.normalize();const x=(l1*l1-l2*l2+L*L)/(2*L),h=Math.sqrt(Math.max(0,l1*l1-x*x)),u=d.clone().multiplyScalar(x).addScaledVector(p,h),v=d.clone().multiplyScalar(L).sub(u);
    this.put(a,turn(R[b].clone().sub(R[a]),rp,u,p));this.put(b,turn(R[c].clone().sub(R[b]),rp,v,p))}
  // скрутка: рука поворачивается не вся в плече и запястье, а понемногу вдоль длины
  roll(a,b,t1,t2,up){const ax=this.rest[b].clone().sub(this.rest[a]).normalize();if(up){const p=this.w(this.par[a]),l=p.clone().invert().multiply(this.w(a)),t=twistOf(l,ax),k=q=>new Q().slerp(t.clone().invert(),q);this.B[t1]&&this.put(t1,this.w(a).clone().multiply(k(.85)));this.B[t2]&&this.put(t2,this.w(a).clone().multiply(k(.40)))}
    else{const t=twistOf(this.w(a).clone().invert().multiply(this.w(b)),ax);this.B[t1]&&this.put(t1,this.w(a).clone().multiply(new Q().slerp(t,.30)));this.B[t2]&&this.put(t2,this.w(a).clone().multiply(new Q().slerp(t,.70)))}}
  fingers(s,c,th){const H=this.hand[s],ax=H.a.clone().negate(),sg=s=='Left'?1:-1;for(const f of['Index','Middle','Ring','Pinky'])for(let i=1;i<4;i++){const n=s+'Hand'+f+i;if(!this.B[n])continue;const k=(i==1?.75:i==2?1.1:.7)*c*(f=='Index'?.92:1);this.put(n,this.w(this.par[n]).clone().multiply(new Q().setFromAxisAngle(ax,sg*k*88*D)))}
    for(let i=1;i<4;i++){const n=s+'HandThumb'+i;if(this.B[n])this.put(n,this.w(this.par[n]).clone().multiply(new Q().setFromAxisAngle(H.f,sg*-(i==1?22:0)*th*D)).multiply(new Q().setFromAxisAngle(ax,sg*(i==1?18:30)*th*D)))}}
  // p — поза; o: pitch — наклон прицела, ground(x,z) — высота земли под точкой относительно ног (или null в воздухе), vel — скорость тела в его осях, dt
  apply(p,o={}){this.W={};this.P={};const R=this.rest,B=this.B,sc=p.sc||0;
    const hq=eu(...p.hr);let hy=p.h[1]*this.hip;const G=o.ground;let gl=0,gr=0;if(G){gl=G(p.fl[0],p.fl[2]);gr=G(p.fr[0],p.fr[2]);hy+=clamp(Math.min(gl,gr),-.35,.35)*.9}
    this.P.Hips=new V(p.h[0],hy,p.h[2]);B.Hips.position.copy(this.P.Hips).sub(this.at(this.par.Hips));this.put('Hips',hq);if(B.Pelvis)this.put('Pelvis',hq.clone());
    const air=p.aim*clamp(o.pitch||0,-.9,.9),sp=(k)=>{const e=eu(p.s[0]*k,p.s[1]*k,p.s[2]*k);return e};let c=hq.clone();
    // прицел вверх и вниз наклоняет корпус вокруг оси поперёк выстрела
    for(const[n,k]of[['Spine',.2],['Spine1',.35],['Spine2',.45]]){c=c.clone().multiply(sp(k));if(air)c.premultiply(new Q().setFromAxisAngle(X,-air*.62*k));this.put(n,c)}
    const chest=this.w('Spine2'),hd=eu(p.n[0],p.n[1],p.n[2]);if(air)hd.premultiply(new Q().setFromAxisAngle(X,-air*.8));for(const[n,k]of[['Neck',.35],['Neck1',.6],['Head',1]])this.put(n,chest.clone().slerp(hd,k));
    // ---- руки
    const F=new V(0,Math.sin(o.pitch||0),Math.cos(o.pitch||0)),aim=p.aim,S={};
    for(const s of SIDES){const h=s=='Left'?p.hl:p.hrp;S[s]=new V(h[0],h[1],h[2]).applyQuaternion(chest).add(this.at('Spine2'))}
    const rise=(s,to)=>{const n=s+'Shoulder',a=this.at(n),rest=R[s+'Arm'].clone().sub(R[s+'Shoulder']).normalize(),v=to.clone().sub(a).applyQuaternion(chest.clone().invert()).normalize(),q=new Q().slerp(new Q().setFromUnitVectors(rest,v),.20);this.put(n,chest.clone().multiply(q))};
    // лук: в покое — по углам позы, в прицеле — по линии выстрела
    const bq=eu(p.bow[0],p.bow[1],p.bow[2]),aq=new Q().setFromUnitVectors(Z,F).multiply(new Q().setFromAxisAngle(Z,(p.cant||0)*D)),gq=bq.slerp(aq,aim),gf=Z.clone().applyQuaternion(gq),gu=UP.clone().applyQuaternion(gq),gn=new V().crossVectors(gf,gu);
    const sh=chest.clone().multiply(new Q()),L0=this.at('LeftShoulder').clone().add(R.LeftArm.clone().sub(R.LeftShoulder).applyQuaternion(chest)),side=new V().crossVectors(UP,F).normalize(),upA=new V().crossVectors(F,side);
    const G1=L0.clone().addScaledVector(F,this.reach*.965+.085).addScaledVector(side,p.ao[0]).addScaledVector(upA,p.ao[1]),grip=S.Left.clone().lerp(G1,aim);
    const wl=grip.clone().addScaledVector(gf,-.085).addScaledVector(gn,-.028);rise('Left',wl);const pole=(v,k)=>new V(v[0],v[1],v[2]).applyQuaternion(chest).normalize();
    const pl=pole(p.el).lerp(new V(.55,-.8,0),aim);this.ik('LeftArm','LeftForeArm','LeftHand',wl,pl,new V(0,-.25,-1));const HL=this.hand.Left,HR=this.hand.Right;this.put('LeftHand',turn(HL.f,HL.a,gf,gu));this.P={...this.P};delete this.P.LeftHand;
    // рука могла не дотянуться — лук остаётся в ладони
    const wr=this.at('LeftHand');this.grip.copy(wr).addScaledVector(gf,.085).addScaledVector(gn,.028);this.gripQ.copy(gq).multiply(new Q().setFromAxisAngle(UP,Math.PI));
    this.nock.set(0,REST_Y*ss(0,.3,p.d),nockAt(p.d)).applyQuaternion(this.gripQ).add(this.grip);this.tip.copy(gf).multiplyScalar(LEN).add(this.nock);this.fwd=gf;
    const rw=this.nock.clone().addScaledVector(gf,-.118).addScaledVector(gn,.012),free=S.Right,wR=free.clone().lerp(rw,p.str);rise('Right',wR);this.ik('RightArm','RightForeArm','RightHand',wR,pole(p.er).lerp(new V(-.95,.42,-.3),p.str*aim),new V(0,-.25,-1));
    const rel=this.w('RightForeArm').clone(),hook=turn(HR.f,HR.a,gf,gu),open=p.hq?turn(HR.f,HR.a,new V(...p.hq.slice(0,3)),new V(...p.hq.slice(3))):rel;this.put('RightHand',rel.slerp(open,p.hw||0).slerp(hook,p.str));
    for(const s of SIDES){this.roll(s+'Arm',s+'ForeArm',s+'ArmTwist1',s+'ArmTwist2',true);this.roll(s+'ForeArm',s+'Hand',s+'ForeArmTwist1',s+'ForeArmTwist2',false)}
    this.fingers('Left',.88,1);this.fingers('Right',lerp(p.fist??.35,.72,p.str),.5);
    // ---- ноги
    for(const s of SIDES){const f=s=='Left'?p.fl:p.fr,g=s=='Left'?gl:gr,y=f[3],q=eu(f[4]||0,y,0),t=new V(f[0],0,f[2]);if(G&&f[1]<.12){const nx=G(f[0]+Math.sin(y*D)*.14,f[2]+Math.cos(y*D)*.14)-g;q.premultiply(new Q().setFromAxisAngle(X.clone().applyAxisAngle(UP,y*D),-Math.atan2(clamp(nx,-.12,.12),.14)*(1-f[1]/.12)))}
      // носок опущен — стопа стоит на носке, пятка выше
      const a=(f[4]||0)*D,heel=a>0?Math.sin(a)*.145:-Math.sin(a)*.05;t.y=this.ankle+f[1]+heel+g;const k=s=='Left'?p.kl:p.kr,yk=(k||0)+lerp(y,p.hr[1],.35);this.ik(s+'UpLeg',s+'Leg',s+'Foot',t,new V(Math.sin(yk*D),.12,Math.cos(yk*D)),new V(0,0,1));
      this.put(s+'Foot',q);if(B[s+'ToeBase'])this.put(s+'ToeBase',q.clone().multiply(new Q().setFromAxisAngle(X,-clamp(a*.75,0,.9))));this.roll(s+'UpLeg',s+'Leg',s+'UpLegTwist1',s+'UpLegTwist2',true)}
    for(const n of this.order){const b=B[n];if(this.W[n])b.quaternion.copy(this.w(this.par[n])).invert().multiply(this.W[n])}
    return this}
  // подол и мех догоняют тело
  cloth(vx,vy,vz,dt){const t=new V(clamp(-vx*.028,-.16,.16),clamp(-vy*.022,-.05,.14),clamp(-vz*.028,-.20,.20)),n=Math.max(1,Math.ceil(dt*90)),h=dt/n;for(let i=0;i<n;i++){this.sv.addScaledVector(t.clone().sub(this.sway),95*h).multiplyScalar(Math.exp(-7*h));this.sway.addScaledVector(this.sv,h)}return this.sway}
}
