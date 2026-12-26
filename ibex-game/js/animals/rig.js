// Процедурная анимация: аллюры, копыта прилипают к скале (IK), шея, хвост, прыжки, падения.
import * as T from '../../vendor/three.module.js';
import {clamp,lerp,ss,damp,dampA,wrapA} from '../util.js';
const V=T.Vector3,Q=T.Quaternion,X=new V(1,0,0),Y=new V(0,1,0);
const v1=new V,v2=new V,v3=new V,v4=new V,v5=new V,v6=new V,v7=new V,q1=new Q,q2=new Q,q3=new Q,e1=new T.Euler();
// фазы ног: [зад.лев, перед.лев, зад.прав, перед.прав], доля опоры
const GAITS={walk:{o:[0,.25,.5,.75],d:.64},trot:{o:[0,.5,.5,0],d:.46},run:{o:[0,.46,.10,.58],d:.30}};
export class Rig{
  constructor(model,spec,hf){
    this.m=model;this.s=spec;this.hf=hf;this.cat=spec===undefined?false:!!model.bones.tail7;const R=model.rest;
    this.legs=[['h','L'],['f','L'],['h','R'],['f','R']].map(([k,s],i)=>{
      const f=k=='f',n=f?['fHum','fFore','fMeta','fToe']:['hFem','hTib','hMeta','hToe'];const N=n.map(a=>a+s);
      const toe=R[N[3]],meta=R[N[2]];
      return{f,i,N,b:N.map(a=>model.bones[a]),L:N.map(a=>R[a].len),dir:N.map(a=>R[a].dir),rest:new V(toe.end.x,0,toe.end.z),
        fet:toe.pos.clone().sub(toe.end),md:meta.pos.clone().sub(toe.pos).normalize(),pos:new V,lift:new V,st:true,sw:0,k:0,contact:1};
    });
    this.phase=Math.random();this.gait='walk';this.duty=.64;this.off=[0,.25,.5,.75];
    this.pitch=this.roll=0;this.hipH=(R.fHumL.pos.y+R.pelvis.pos.y)/2;this.init=false;
    this.crouch=0;this.eat=0;this.lookY=0;this.lookP=0;this.air=0;this.dead=0;this.bend=0;this.att=0;this.lie=0;this.bob=0;this.tail=[...Array(8)].map(()=>[0,0]);this.t=Math.random()*9;this.steps=[];
    this.headW=new V;this.headQ=new Q;
  }
  // s: {pos,yaw,vel,speed,ground,crouch,eat,look:{yaw,pitch}|null,attack,dead,lie,turn,hurt}
  update(s,dt,cheap){
    const M=this.m,B=M.bones,R=M.rest,g=M.group,hf=this.hf,cat=this.cat;dt=Math.min(dt,.05);this.t+=dt;this.steps.length=0;
    const sp=s.speed,sn=Math.sin(s.yaw),cs=Math.cos(s.yaw),px=s.pos.x,pz=s.pos.z;
    this.crouch=damp(this.crouch,s.crouch?1:0,7,dt);this.eat=damp(this.eat,s.eat?1:0,4,dt);this.air=damp(this.air,s.ground?0:1,s.ground?16:11,dt);this.dead=damp(this.dead,s.dead?1:0,4,dt);
    this.bend=damp(this.bend,clamp((s.turn||0)*.16,-.5,.5),7,dt);this.att=damp(this.att,s.attack||0,18,dt);this.lie=damp(this.lie,s.lie?1:0,2.2,dt);
    // наклон корпуса по рельефу
    const L=.42;let pi=0,ro=0;
    if(s.ground){const a=hf.height(px+sn*L,pz+cs*L),b=hf.height(px-sn*L,pz-cs*L),c=hf.height(px+cs*.25,pz-sn*.25),d=hf.height(px-cs*.25,pz+sn*.25);
      pi=clamp(Math.atan2(a-b,2*L),-.95,.95);ro=clamp(Math.atan2(c-d,.5),-.6,.6)*.55;this.baseY=(a+b)/2}
    else{pi=clamp(Math.atan2(s.vel.y,Math.max(3,sp))*.75,-.85,.7)}
    this.pitch=damp(this.pitch,pi,s.ground?13:5,dt);this.roll=damp(this.roll,ro+(s.lean||0),9,dt);
    // аллюр
    const w=this.s.walk,t=this.s.trot;const gn=sp<w*1.45?'walk':sp<t*1.45?'trot':'run';const G=GAITS[gn];this.gait=gn;
    const st=lerp(this.s.stride[gn]*.72,this.s.stride[gn]*1.18,clamp(sp/(gn=='walk'?w*1.45:gn=='trot'?t*1.45:this.s.sprint)))*(this.crouch>.5?.8:1);
    const mov=sp>.12&&s.ground;const kb=1-Math.exp(-6*dt);for(let i=0;i<4;i++)this.off[i]+=wrap1(G.o[i]-this.off[i])*kb;this.duty=lerp(this.duty,G.d,kb);
    if(mov)this.phase=(this.phase+sp/st*dt)%1;
    const ph=this.phase*Math.PI*2,run=gn=='run'?clamp(sp/this.s.run):0;this.runA=damp(this.runA||0,s.ground?run:0,6,dt);const ra=this.runA;
    this.bob=damp(this.bob,mov?(gn=='run'?Math.sin(ph-.6)*.075*ra:Math.sin(ph*2)*(gn=='trot'?.020:.009)):Math.sin(this.t*1.5)*.004,22,dt);
    const flex=ra*Math.cos(ph-.4)*(cat?.30:.16);
    g.position.set(px,s.pos.y,pz);g.rotation.set(0,s.yaw,0);
    // корпус
    const low=this.crouch*(cat?.17:.12)+this.lie*(this.hipH-.20)+this.dead*(this.hipH-.17)+Math.min(.10,Math.abs(this.pitch)*.13)+(s.land||0)*.22+this.eat*(cat?.13:.05);
    const gy=s.ground?clamp((this.baseY-s.pos.y)*.5,-.12,.12):0;
    const rp=ra*Math.sin(ph+.9)*.10,air=this.air;
    e1.set(-this.pitch+rp-air*0-this.att*.10+(this.eat*(cat?.16:.30)),0,-this.roll+this.dead*1.42,'YXZ');q1.setFromEuler(e1);
    const pr=R.pelvis.pos;v1.set(0,pr.y-this.hipH,pr.z+.05).applyQuaternion(q1);B.pelvis.position.set(v1.x,this.hipH-low+this.bob+gy+v1.y,v1.z-.05+this.att*.10);
    const breath=Math.sin(this.t*(1.6+(s.pant||0)*7))*.008*(1+(s.pant||0)*1.6);
    rot(B.pelvis,q1,flex*.9-this.lie*0,-this.bend*.4,0);
    rot(B.spine,null,-flex*1.0+breath,this.bend*.6,0);rot(B.chest,null,-flex*.9-breath+air*.10+this.eat*.16,this.bend*.7,0);
    // шея и голова
    let ly=0,lp=0;if(s.look){ly=clamp(wrapA(s.look.yaw-s.yaw),-1.75,1.75);lp=clamp(s.look.pitch,-.9,.9)}
    this.lookY=damp(this.lookY,ly,s.lookFast||6,dt);this.lookP=damp(this.lookP,lp,5,dt);
    const E=this.eat,cr=this.crouch*(cat?1:.3);const lv=this.pitch*.62;               // голова держит горизонт
    const nod=mov?Math.sin(ph*(gn=='run'?1:2)+.5)*(gn=='run'?.10*ra:.035):0;
    const chew=E*Math.sin(this.t*9)*.03,A=this.att;
    const np=(cat?[.10,.02,-.14]:[.0,0,0]),run2=ra*(cat?.34:.30);
    rot(B.neck,null,np[0]+lv*.35+E*(cat?.95:1.40)+cr*.42+run2*.6-air*.12+nod-this.lookP*.25+A*(cat?.15:.75)+this.lie*.0,this.lookY*.30,0);
    rot(B.neck2,null,np[1]+lv*.35+E*(cat?.35:.45)+cr*.15+run2*.3-this.lookP*.25+A*(cat?-.15:.35),this.lookY*.32,0);
    rot(B.head,null,np[2]+lv*.3-E*(cat?.35:.85)-cr*.50-run2*.85+air*.05-nod*.6-this.lookP*.45+A*(cat?-.25:.45),this.lookY*.36,this.lookY*.12);
    rot(B.jaw,null,(s.jaw||0)*.5+Math.max(0,chew)*2.2+(s.pant||0)*.12,0,0);
    const ea=(s.ears||0),tw=Math.max(0,Math.sin(this.t*.9)-.96)*12;for(const k of['L','R']){const z=k=='L'?1:-1;rot(B['ear'+k],null,-(ea*.5),z*(ra*.7-ea*.4)+tw*.4*z,-z*ea*.4)}
    // хвост
    if(cat){const T_=this.tail;const tr=s.turn||0;for(let i=0;i<8;i++){const k=i/7;const a=T_[i];
        const wy=Math.sin(this.t*(s.crouch?2.6:1.1)-i*.55)*(.05+(s.crouch?.05:.03))*(1+i*.12)-tr*.055*(1-ra*.3)+Math.sin(ph-i*.5)*ra*.04;
        const wp=(i==0?-.05:0)+(ra*(i<4?.20:-.10))+air*(i<4?.13:-.05)+Math.sin(ph-i*.6)*ra*.05-this.lie*(i==1?-.5:0)+this.crouch*(i<3?-.02:-.05);
        a[0]=damp(a[0],wy,9-i*.7,dt);a[1]=damp(a[1],wp,8-i*.6,dt);rot(B['tail'+i],null,a[1],a[0],0)}}
    else{rot(B.tail0,null,.3*Math.max(0,Math.sin(this.t*2.3)-.8)*3+(s.alarm||0)*.9,Math.sin(this.t*7)*.12*(s.alarm||0),0)}
    g.updateMatrixWorld(true);
    // ноги
    const T0=st/Math.max(sp,.3),qy=q3.setFromAxisAngle(Y,s.yaw).clone();
    for(const l of this.legs){
      const bx=l.rest.x*(1-ra*.25),bz=l.rest.z;
      const rx=px+cs*bx+sn*bz*Math.cos(this.pitch),rz=pz-sn*bx+cs*bz*Math.cos(this.pitch);
      if(!this.init){l.pos.set(rx,hf.height(rx,rz),rz)}
      let fold=0,toe=0;
      const lp_=((this.phase+1-this.off[l.i])%1+1)%1; // 0..duty — опора
      if(s.ground&&!s.dead&&this.lie<.4){
        if(mov){
          if(lp_<this.duty){if(!l.st){l.st=true;l.pos.set(rx+s.vel.x*T0*this.duty*.5,0,rz+s.vel.z*T0*this.duty*.5);l.pos.y=hf.height(l.pos.x,l.pos.z);this.steps.push(l.pos.x,l.pos.y,l.pos.z,l.f?1:0)}
            const p=lp_/this.duty;toe=ss(.65,1,p)*.7}
          else{if(l.st){l.st=false;l.lift.copy(l.pos)}
            const u=(lp_-this.duty)/(1-this.duty),e=ss(0,1,u),rem=(1-u)*(1-this.duty)*T0;
            const tx=rx+s.vel.x*(rem*1+T0*this.duty*.5),tz=rz+s.vel.z*(rem+T0*this.duty*.5);
            // цель в мировых координатах уже учитывает, куда уйдёт корпус
            l.pos.x=lerp(l.lift.x,tx,e);l.pos.z=lerp(l.lift.z,tz,e);
            const h=hf.height(l.pos.x,l.pos.z),y=lerp(l.lift.y,h,e);const arc=Math.sin(u*Math.PI);
            l.pos.y=Math.max(h,y)+arc*(gn=='walk'?.07:gn=='trot'?.12:.20)*(l.f?1.1:.9);fold=arc*(gn=='walk'?.65:gn=='trot'?.9:1.15);toe=(1-u)*.8-u*.2}
          l.sw=0;
        }else{ // стоит: переступает, если нога далеко от опоры
          const d=Math.hypot(l.pos.x-rx,l.pos.z-rz);
          if(l.sw>0){l.sw=Math.max(0,l.sw-dt*4.5);const u=1-l.sw,e=ss(0,1,u);l.pos.x=lerp(l.lift.x,rx,e);l.pos.z=lerp(l.lift.z,rz,e);const a=Math.sin(u*Math.PI);l.pos.y=hf.height(l.pos.x,l.pos.z)+a*.07;fold=a*.7}
          else if((d>.13||l.pos.y>hf.height(l.pos.x,l.pos.z)+.05)&&!this.legs.some(o=>o!==l&&o.sw>.35)){l.sw=1;l.lift.copy(l.pos)}
          else l.pos.y=hf.height(l.pos.x,l.pos.z);
          l.st=true;
        }
        // страховка от растянутых ног
        const mx=(l.L[0]+l.L[1]+l.L[2])*1.05;const dx=l.pos.x-rx,dz=l.pos.z-rz,dd=Math.hypot(dx,dz);if(dd>mx){l.pos.x=rx+dx/dd*mx;l.pos.z=rz+dz/dd*mx;l.pos.y=hf.height(l.pos.x,l.pos.z)}
        l.air=null;
      }else{ // полёт / лежит / мёртв: поза относительно корпуса
        const up=clamp(s.vel.y/6,-1,1);let lx=bx,ly=0,lz=bz;
        if(s.dead||this.lie>.4){lx=bx*(s.dead?1:1.25);ly=this.dead>.1?this.hipH*.25:.02;lz=bz+(l.f?.22:.16);fold=.7}
        else if(l.f){lz=bz+lerp(.42,.10,ss(-.3,.9,up));ly=lerp(.10,.40,ss(-.6,.6,up));fold=lerp(.1,1.35,ss(-.5,.5,up))}
        else{lz=bz-lerp(-.18,.50,ss(-.5,.7,up));ly=lerp(.28,.02,ss(-.4,.6,up));fold=lerp(.85,.15,ss(-.5,.6,up));toe=ss(0,.8,up)}
        v1.set(lx,ly-this.hipH,lz).applyQuaternion(q2.copy(qy).multiply(q1)).add(v2.set(px,s.pos.y+this.hipH-low,pz));
        if(s.dead||this.lie>.4)v1.y=Math.max(v1.y,hf.height(v1.x,v1.z)+.02);
        const kk=1-Math.exp(-(s.dead?6:15)*dt);l.air?l.air.lerp(v3.copy(v1).sub(v2),kk):l.air=l.pos.clone().sub(v2);l.pos.copy(l.air).add(v2);l.st=false;l.lift.copy(l.pos);l.sw=0;
      }
      l.fold=damp(l.fold||0,fold,25,dt);l.toe=damp(l.toe||0,toe,25,dt);l.contact=l.st&&s.ground;
      this.leg(l,s,qy);
    }
    this.init=true;
    B.head.getWorldPosition(this.headW);B.head.getWorldQuaternion(this.headQ);
  }
  leg(l,s,qy){
    const par=l.b[0].parent;const S=l.b[0].getWorldPosition(v1),Qr=par.getWorldQuaternion(q2);
    // щётка (путовый сустав) над копытом
    const cp=Math.cos(l.toe*(l.f?.9:.8)),sp=Math.sin(l.toe*(l.f?.9:.8));
    const F=v2.set(0,l.fet.y*cp-l.fet.z*0*sp+Math.abs(l.fet.z)*sp,l.fet.z*cp+l.fet.y*sp).applyQuaternion(qy);F.x+=l.pos.x;F.y+=l.pos.y;F.z+=l.pos.z;
    // пясть/плюсна: наклон по линии к плечу/бедру + сгиб в переносе
    const back=v3.copy(S).sub(F);const fz=back.x*Math.sin(s.yaw)+back.z*Math.cos(s.yaw);
    let a=Math.atan2(l.md.z,l.md.y)+clamp(Math.atan2(fz-(l.f?.09:.06),Math.max(.15,back.y)),-1.0,1.1)*(l.f?.75:.85)+l.fold*(l.f?1.0:.62);
    if(!l.f)a-=this.crouch*.35+this.lie*.8;
    const K=v4.set(l.md.x*.3,Math.cos(a),Math.sin(a)).normalize().applyQuaternion(qy).multiplyScalar(l.L[2]).add(F);
    // двухзвенная кинематика
    const u=v5.copy(K).sub(S);let d=u.length();const l1=l.L[0],l2=l.L[1],mx=(l1+l2)*.992,mn=Math.abs(l1-l2)*1.15+.01;
    u.divideScalar(d||1);if(d>mx){K.copy(S).addScaledVector(u,mx);d=mx}else if(d<mn){d=mn;K.copy(S).addScaledVector(u,mn)}
    const ca=clamp((l1*l1+d*d-l2*l2)/(2*l1*d),-1,1),sa=Math.sqrt(1-ca*ca);
    const pole=v6.set(l.rest.x*.5,0,l.f?-1:1).applyQuaternion(Qr);pole.addScaledVector(u,-pole.dot(u)).normalize();
    const E=v7.copy(S).addScaledVector(u,ca*l1).addScaledVector(pole,sa*l1);
    // если нога не дотянулась — щётка едет вслед за суставом
    const D=[E.clone().sub(S),K.clone().sub(E),F.clone().sub(K).normalize()];
    const F2=K.clone().addScaledVector(D[2],l.L[2]);
    const toeD=v3.set(l.pos.x,l.pos.y,l.pos.z).sub(F2);if(toeD.lengthSq()<1e-5||toeD.length()>l.L[3]*2.2)toeD.set(0,-.7,.7).applyQuaternion(qy);D.push(toeD.clone());
    let pq=Qr.clone();
    for(let i=0;i<4;i++){const rd=v1.copy(l.dir[i]).applyQuaternion(Qr),dd=D[i].normalize();const w=new Q().setFromUnitVectors(rd,dd).multiply(Qr);l.b[i].quaternion.copy(pq.invert()).multiply(w);pq=w}
  }
}
const wrap1=x=>{x-=Math.round(x);return x};
function rot(b,pre,x,y,z){e1.set(x,y,z,'YXZ');b.quaternion.setFromEuler(e1);if(pre)b.quaternion.premultiply(pre)}
