// Процедурная анимация: аллюры, копыта прилипают к скале (IK), шея, хвост, прыжки, падения.
import * as T from '../../vendor/three.module.js';
import {clamp,lerp,ss,damp,dampA,wrapA} from '../util.js';
const V=T.Vector3,Q=T.Quaternion,X=new V(1,0,0),Y=new V(0,1,0);
const v1=new V,v2=new V,v3=new V,v4=new V,v5=new V,v6=new V,v7=new V,q1=new Q,q2=new Q,q3=new Q,q4=new Q,q5=new Q,q6=new Q,e1=new T.Euler();
// фазы ног: [зад.лев, перед.лев, зад.прав, перед.прав], доля опоры
// h — высота выноса копыта (доля длины ноги), f — сгиб в переносе, reach — вылет копыта вперёд/назад от плеча или бедра (доля длины ноги)
const GAITS={walk:{o:[0,.25,.5,.75],d:.64,h:.10,f:.50,reach:.40},trot:{o:[0,.5,.5,0],d:.46,h:.17,f:.75,reach:.44},run:{o:[0,.46,.10,.58],d:.26,h:.30,f:.95,reach:.62}},GN=['walk','trot','run'];
// Мерка с готовых анимаций (tools/beasts/gait.mjs): галоп барана и лошади Quaternius; бег рыси и волка. o — фазы касания, dk — доля опоры зад/перед, up — вынос ноги зад/перед, pk — когда нога выше всего, pitch — качание корпуса и его фаза
const REF={hoof:{o:[0,.35,.12,.53],dk:[1.22,1],up:[1.05,1.12],pk:[.62,.92],pitch:.115,at:.54},cat:{o:[0,.44,.08,.49],dk:[1,1.05],up:[.98,1.12],pk:[.66,.94],pitch:.12,at:.57}};
const TAU=Math.PI*2,cyc=(p,at)=>Math.cos((p-at)*TAU);
// мягкие пределы: сустав подходит к краю плавно, без щелчка
const softMax=(x,m,k)=>{const a=m-k;return x<=a?x:a+k*(1-Math.exp(-(x-a)/k))},softMin=(x,m,k)=>-softMax(-x,-m,k);
// Повадки в покое: длительность, с. Набор действий — по разметке движений зверей в статье Kirin (arXiv 2609.01823)
export const ACTS={ibex:{shake:1.3,rear:2.6,paw:2.8,sniff:3},leopard:{shake:1.3,sit:9,groom:6,stretch:3.2,yawn:2.2,sniff:3}};
export class Rig{
  constructor(model,spec,hf){
    this.m=model;this.s=spec;this.hf=hf;this.cat=spec===undefined?false:!!model.bones.tail7;const R=model.rest;
    this.legs=[['h','L'],['f','L'],['h','R'],['f','R']].map(([k,s],i)=>{
      const f=k=='f',n=f?['fHum','fFore','fMeta','fToe']:['hFem','hTib','hMeta','hToe'];const N=n.map(a=>a+s);
      const toe=R[N[3]],meta=R[N[2]];
      return{f,i,N,b:N.map(a=>model.bones[a]),L:N.map(a=>R[a].len),dir:N.map(a=>R[a].dir),rest:new V(toe.end.x,0,toe.end.z),
        fet:toe.pos.clone().sub(toe.end),md:meta.pos.clone().sub(toe.pos).normalize(),pos:new V,lift:new V,st:true,sw:0,k:0,contact:1,err:new V,tgt:new V,plant:new V,mode:'',ang:0,tip:new V,len:R[N[0]].pos.y,reach:N.reduce((a,b)=>a+R[b].len,0)*.985};
    });
    this.gw=[1,0,0];this.act=null;this.W={shake:0,rear:0,paw:0,sniff:0,sit:0,groom:0,stretch:0,yawn:0};this.yS=null;this.yV=0;this.mov=false;this.st=1;this.phase=Math.random();this.gait='walk';this.duty=.64;this.off=[0,.25,.5,.75];
    this.pitch=this.roll=0;this.hipH=(R.fHumL.pos.y+R.pelvis.pos.y)/2;this.init=false;
    // посадка корпуса по ногам: плечо и бедро держат свою высоту над землёй под лапами, поэтому на склоне ноги не складываются и не вытягиваются
    {const sh=R.fHumL.pos,hp=R.hFemL.pos,fl=this.legs[1].rest,hl=this.legs[0].rest;this.fit={sY:sh.y,hY:hp.y,sZ:sh.z,hZ:hp.z,fX:fl.x,fZ:R.fToeL.pos.z,hX:hl.x,bZ:R.hToeL.pos.z,bL:Math.hypot(sh.z-hp.z,sh.y-hp.y),bA:Math.atan2(sh.y-hp.y,sh.z-hp.z)}}
    this.crouch=0;this.eat=0;this.lookY=0;this.lookP=0;this.air=0;this.dead=0;this.bend=0;this.att=0;this.lie=0;this.bob=0;this.kick=0;this.fw=0;this.tail=[...Array(8)].map(()=>[0,0]);this.t=Math.random()*9;this.steps=[];
    this.headW=new V;this.headQ=new Q;
  }
  // s: {pos,yaw,vel,speed,ground,crouch,eat,look:{yaw,pitch}|null,attack,dead,lie,turn,hurt}
  update(s,dt,cheap){
    const M=this.m,B=M.bones,R=M.rest,g=M.group,hf=this.hf,cat=this.cat;dt=Math.min(dt,.05);this.t+=dt;this.steps.length=0;
    const sp=s.speed,sn=Math.sin(s.yaw),cs=Math.cos(s.yaw),px=s.pos.x,pz=s.pos.z;
    this.crouch=damp(this.crouch,s.crouch?1:0,7,dt);this.eat=damp(this.eat,s.eat?1:0,4,dt);this.air=damp(this.air,s.ground?0:1,s.ground?16:11,dt);this.dead=damp(this.dead,s.dead?1:0,4,dt);
    this.bend=damp(this.bend,clamp((s.turn||0)*.16,-.5,.5),7,dt);this.rch=damp(this.rch||0,s.reach||0,s.reach?22:7,dt);this.flyK=damp(this.flyK||0,s.fly||0,4,dt);
    /* затихает: рывки всё реже и слабее */const ag=s.agony||0,sz=ag>0?Math.max(0,Math.sin(this.t*1.9)+Math.sin(this.t*.83+1.3)-(1.15-ag*.9))*ag:0;this.ag=damp(this.ag||0,Math.min(1,sz*1.6),9,dt);this.att=damp(this.att,s.attack||0,18,dt);this.lie=damp(this.lie,s.lie?1:0,2.2,dt);
    // схватка (js/grapple.js → js/view.js): fg.w — насколько тело подчинено общему вращению пары
    const F=s.fg;this.fw=damp(this.fw||0,F?F.w:0,F?18:6.5,dt);if(this.fw<.004)this.fw=0;this.hold_=damp(this.hold_||0,F?F.hold||0:0,F?10:7,dt);this.flail=damp(this.flail||0,F?F.flail||0:0,8,dt);this.rise_=F?F.lift||0:damp(this.rise_||0,1,7,dt);
    if(F){(this.fq=this.fq||new Q).copy(F.q);this.fy=F.y;this.kick=F.kick||0;if(F.paws)this.paws=F.paws}const fw=this.fw,hd=this.hold_;
    // наклон корпуса по рельефу
    // повадки: каждая плавно входит и выходит, прерывается движением
    const a_=this.act;if(a_&&((a_.t-=dt)<0||sp>.25||!s.ground||s.dead||s.eat||s.crouch||this.att>.2||s.lie))this.act=null;
    const Wt=this.W;for(const k in Wt)Wt[k]=damp(Wt[k],this.act&&this.act.k==k?1:0,this.act?(k=='sit'?3.2:k=='shake'?12:5):7,dt);
    const W=Wt,aP=W.sit*.52+W.groom*.50+W.rear*.92-W.stretch*.30,aL=-W.rear*.27+W.sit*.06+W.groom*.05+W.stretch*.05,shk=W.shake*Math.sin(this.t*34);
    if(this.init&&Math.hypot(px-this.lx_,pz-this.lz_)>3)this.init=false;this.lx_=px;this.lz_=pz; /* перенесли по карте: ноги начинают с нового места */
    const L=.42+Math.min(.30,sp*.02);let pi=0,ro=0;
    if(s.ground){const a=hf.height(px+sn*L,pz+cs*L),b=hf.height(px-sn*L,pz-cs*L),c=hf.height(px+cs*.25,pz-sn*.25),d=hf.height(px-cs*.25,pz+sn*.25);
      this.baseY=(a+b)/2;const f=this.fit,cp=Math.cos(this.pitch),zf=f.fZ*cp,zh=f.bZ*cp,H=(x,z)=>hf.height(px+cs*x+sn*z,pz-sn*x+cs*z);
      const fl=H(f.fX,zf),fr=H(-f.fX,zf),hl=H(f.hX,zh),hr=H(-f.hX,zh),yF=(fl+fr)/2,yH=(hl+hr)/2;this.yF=yF;this.yH=yH;
      pi=clamp(Math.asin(clamp((yF+f.sY-yH-f.hY)/f.bL,-1,1))-f.bA,-.95,.95);pi=lerp(clamp(Math.atan2(a-b,2*L),-.95,.95),pi,.8);
      this.lat=(fl+hl-fr-hr)/2;ro=-clamp(Math.atan2(this.lat,f.fX+f.hX),-.75,.75)*.40; /* спина чуть следует за склоном: ноги с двух сторон остаются похожей длины */let r_=0;for(const z of[-.45,-.2,0,.2,.45]){const h=hf.height(px+sn*z,pz+cs*z)-(this.baseY+(a-b)/2*z/L);if(h>r_)r_=h}this.rise=damp(this.rise||0,Math.min(r_,.30),14,dt)}
    else{this.rise=damp(this.rise||0,0,8,dt);pi=clamp(Math.atan2(s.vel.y,Math.max(3,sp))*.75,-.85,.7)}
    if(!this.init&&s.ground){this.pitch=pi;this.roll=ro}
    this.pitch=damp(this.pitch,pi,s.ground?10:5,dt);this.roll=damp(this.roll,ro+(s.lean||0),9,dt);
    // высота корпуса: фильтр гасит мелкие кочки, но не отстаёт на подъёме и спуске
    if(this.yS===null||!this.init||Math.abs(this.yS-s.pos.y)>.6){this.yS=s.pos.y;this.yV=0}
    {const al=1-Math.exp(-(s.ground?20:60)*dt),y=this.yS+this.yV*dt,e=s.pos.y-y;this.yS=clamp(y+al*e,s.pos.y-.09,s.pos.y+.09);if(dt>0)this.yV+=al*al*.5*e/dt}
    const py=this.yS;
    {const ac=s.ground&&this.init?clamp((sp-(this.sp0??sp))/Math.max(dt,.004),-22,22):0;this.sp0=sp;this.acc=damp(this.acc||0,ac,7,dt);
      const L_=s.land||0;if(L_>(this.l0||0)+.05)this.sv=(this.sv||0)-L_*2.6;this.l0=L_;const k=210,c=17;this.sv=(this.sv||0)+(-k*(this.sx||0)-c*(this.sv||0))*dt;this.sx=clamp((this.sx||0)+this.sv*dt,-this.hipH*.30,.05)}
    // аллюр: веса шага, рыси и галопа перетекают друг в друга, порог смены с запасом, чтобы не дрожало на границе
    const w=this.s.walk,t=this.s.trot,gi=GN.indexOf(this.gait),up=1.52,dn_=1.30;let gn=this.gait;
    if(gi==0&&sp>w*up)gn='trot';else if(gi==1)gn=sp>t*up?'run':sp<w*dn_?'walk':gn;else if(gi==2&&sp<t*dn_)gn='trot';this.gait=gn;
    const gal=ss(t*1.5,this.s.run*1.05,sp),RF=cat?REF.cat:REF.hoof,RO=[0,lerp(.36,RF.o[1],gal),lerp(.34,RF.o[2],gal),lerp(.68,RF.o[3],gal)]; // лёгкий галоп в три темпа → полный карьер
    // круча: кошка лезет прыжками-подтягиваниями — задние толкают вместе, передние вместе цепляют выше; корпус прижат к склону
    const cl=this.cl=damp(this.cl||0,s.ground?ss(.38,.85,this.pitch)*ss(.6,3,sp):0,6,dt);if(cat&&cl>.01){const T_=[0,.50,.05,.45];for(let i=0;i<4;i++)RO[i]=lerp(RO[i],T_[i],cl)}
    const G=GAITS[gn],GO=gn=='run'?RO:G.o,kb=1-Math.exp(-7*dt),gw=this.gw;let S_=0;for(let i=0;i<3;i++){gw[i]+=((GN[i]==gn?1:0)-gw[i])*kb;S_+=gw[i]}
    const mix=k=>(gw[0]*GAITS.walk[k]+gw[1]*GAITS.trot[k]+gw[2]*GAITS.run[k])/S_;
    const u_=gn=='walk'?sp/(w*up):gn=='trot'?(sp-w*dn_)/(t*up-w*dn_):(sp-t*dn_)/(this.s.sprint-t*dn_);
    const stT=lerp(this.s.stride[gn]*(gn=='run'?.56:.70),this.s.stride[gn]*1.08,clamp(u_))*(this.crouch>.5?.8:1);this.st=damp(this.st,stT,7,dt);const st=this.st;
    this.mov=s.ground&&sp>(this.mov?.10:.20);const mov=this.mov;for(let i=0;i<4;i++)this.off[i]+=wrap1(GO[i]-this.off[i])*kb;this.duty=mix('d');
    if(mov)this.phase=(this.phase+sp/st*dt)%1;
    const P_=this.phase,ph=P_*TAU,ra=this.runA=damp(this.runA||0,s.ground?gw[2]/S_*clamp(sp/this.s.run,0,1.1):0,7,dt),mv=this.mv=damp(this.mv||0,mov?1:0,8,dt),tw_=gw[1]/S_;
    // удар рогами: замах (шея назад, вес на задние) → удар (шея вниз, лоб и рога вперёд) → возврат
    if(!cat){if((s.attack||0)>.6&&!(this.a0>.6))this.bt=0;this.a0=s.attack||0;const b=this.bt=(this.bt??9)+dt;this.bW=ss(0,.12,b)*(1-ss(.13,.22,b));this.bH=ss(.14,.24,b)*(1-ss(.34,.72,b))}
    // тело поднимается в фазе полёта, спина собирается перед толчком задних ног и вытягивается после него
    this.bob=mv*(ra*cyc(P_,.88)*(cat?.042+.020*this.cl:.036)+tw_*cyc(P_*2,.92)*.016+gw[0]/S_*cyc(P_*2,.35)*.007)+(1-mv)*Math.sin(this.t*1.5)*.004;
    const flex=ra*cyc(P_,.36)*(cat?.31+.10*this.cl:.11);
    g.position.set(px,py,pz);g.rotation.set(0,s.yaw,0);
    // корпус
    const low=aL+this.crouch*(cat?.17:.12)+this.cl*(cat?.075:.03)+this.lie*(this.hipH-.20)+this.dead*(this.hipH-.17)-(this.sx||0)+ra*(cat?.022:.055)+this.eat*(cat?.13:.05);
    {let c=0;if(s.ground){const f=this.fit,sp_=Math.sin(this.pitch),cp_=Math.cos(this.pitch),cr_=Math.cos(this.roll),oy=(y,z)=>(y-this.hipH)*cp_*cr_+(z+.05)*sp_; // высота сустава над опорной точкой при одном лишь наклоне по рельефу
        const eS=this.yF+f.sY-(py+this.hipH+oy(f.sY,f.sZ)),eH=this.yH+f.hY-(py+this.hipH+oy(f.hY,f.hZ));c=clamp((eS+eH)/2-Math.max(0,Math.abs(eS-eH)/2-.02)*.5-Math.max(0,Math.abs(this.lat||0)/2-f.fX*Math.abs(Math.sin(this.roll))-.02)*.6,-.30,.30)}
      this.gy=damp(this.gy||0,c,14,dt)}const gy=this.gy;
    const rp=ra*cyc(P_,lerp(.66,RF.at,gal))*lerp(.070,RF.pitch,gal),air=this.air;
    e1.set(-this.pitch-aP+rp-clamp(this.acc*.0065,-.10,.09)-this.att*.10*(cat?1:0)-(this.bW||0)*.26+(this.bH||0)*.16+(this.eat*(cat?.16:.30))-hd*(.16+.34*this.rise_),0,-this.roll+this.dead*1.42*(s.side||1)+shk*.10,'YXZ');q1.setFromEuler(e1);
    if(fw)q1.slerp(q5.copy(this.fq).premultiply(q6.setFromAxisAngle(Y,-s.yaw)),fw);
    const pr=R.pelvis.pos,bodyY=lerp(this.hipH-low+this.bob+gy+(this.rise||0)*.8,(this.fy??0)-py,fw);v1.set(0,pr.y-this.hipH,pr.z+.05).applyQuaternion(q1);B.pelvis.position.set(v1.x,bodyY+v1.y,v1.z-.05*(1-fw)+(cat?this.att*.10:(this.bH||0)*.20-(this.bW||0)*.14));const fl=this.flail,ft_=this.t*11;
    const breath=Math.sin(this.t*(1.6+(s.pant||0)*7+(s.agony||0)*5))*.008*(1+(s.pant||0)*1.6+(s.agony||0)*3.5),tug=cat?this.eat*Math.max(0,Math.sin(this.t*1.7))*Math.sin(this.t*9.5)*.09-this.ag*0:-this.ag*(.30+.18*Math.sin(this.t*15)); // барс рвёт мясо рывками головы; умирающий козерог вскидывает голову
    rot(B.pelvis,q1,flex*.9-this.lie*0,-this.bend*.4,0);
    rot(B.spine,null,-flex*1.0+breath+fl*(.16+.16*Math.sin(ft_*.6)),this.bend*.6+fl*.18*Math.sin(ft_*.5+1),shk*-.12);rot(B.chest,null,-flex*.9-breath+air*.10+this.eat*.16+fl*.16*Math.sin(ft_*.6+1.2)+hd*.10,this.bend*.7+fl*.20*Math.sin(ft_*.5),shk*.16);
    // шея и голова
    let ly=0,lp=0;if(s.look){ly=clamp(wrapA(s.look.yaw-s.yaw),-1.75,1.75);lp=clamp(s.look.pitch,-.9,.9)}
    this.lookY=damp(this.lookY,ly,s.lookFast||6,dt);this.lookP=damp(this.lookP,lp,5,dt);
    const E=this.eat,cr=this.crouch*(cat?1:.3);const lick=W.groom*Math.sin(this.t*7),lv=this.pitch*.62+aP*.75+W.sniff*(.85+.06*Math.sin(this.t*11))+W.paw*.75+W.groom*(.55+lick*.10)-W.yawn*.45;               // голова держит горизонт
    const nod=mv*(Math.sin(ph+.5)*.075*ra+Math.sin(ph*2+.5)*.030*(1-gw[2]/S_));
    const chew=E*Math.sin(this.t*9)*.03,A=cat?this.att:0,bW=this.bW||0,bH=this.bH||0;
    const np=(cat?[.10,.02,-.14]:[.0,0,0]),run2=ra*(cat?.34:.30);
    rot(B.neck,null,tug+np[0]+lv*.35+E*(cat?.95:1.40)+cr*.42+run2*.6-air*.12+nod-this.lookP*.25+A*.15-bW*.62+bH*.92+(cat?hd*(.62-.30*this.rise_)+fw*.35:fl*(.10+.34*Math.sin(ft_*.55))),this.lookY*.30+(cat?0:fl*.30*Math.sin(ft_*.45+2)),0);
    rot(B.neck2,null,np[1]+lv*.35+E*(cat?.35:.45)+cr*.15+run2*.3-this.lookP*.25-A*.15-bW*.34+bH*.50+(cat?hd*.34+fw*.25:fl*.22*Math.sin(ft_*.55+.8)),this.lookY*.32,shk*.22);
    rot(B.head,null,np[2]+lv*.3-E*(cat?.35:.85)-cr*.50-run2*.85+air*.05-nod*.6-this.lookP*.45-A*.25+bW*.55+bH*.62+(cat?hd*(-.10+.16*this.kick*Math.sin(this.t*30)):-fl*.18*Math.sin(ft_*.7)),this.lookY*.36+(cat?hd*.14*Math.sin(this.t*13)*(.4+this.kick):0),this.lookY*.12-shk*.45);
    rot(B.jaw,null,this.ag*.45+(cat?this.eat*Math.max(0,Math.sin(this.t*9.5))*.35:0)+W.yawn*.62+Math.max(0,lick)*.12+(s.jaw||0)*.5+Math.max(0,chew)*2.2+(s.pant||0)*.12,0,0);
    const ea=(s.ears||0),tw=Math.max(0,Math.sin(this.t*.9)-.96)*12;for(const k of['L','R']){const z=k=='L'?1:-1;rot(B['ear'+k],null,-(ea*.5),z*(ra*.7-ea*.4)+tw*.4*z+shk*.8,-z*ea*.4)}
    // хвост
    if(cat){const T_=this.tail;const tr=s.turn||0;for(let i=0;i<8;i++){const k=i/7;const a=T_[i];
        const wy=Math.sin(this.t*(s.crouch?2.6:1.1)-i*.55)*(.05+(s.crouch?.05:.03))*(1+i*.12)-tr*(.055+.075*ra+.05*air)*(1-k*.25)+Math.sin(ph-i*.5)*ra*.04;
        const wp=(i==0?-.05:0)+(ra*(i<4?.20:-.10))+air*(i<4?.13:-.05)+Math.sin(ph-i*.6)*ra*.05-this.lie*(i==1?-.5:0)+this.crouch*(i<3?-.02:-.05);
        const n_=Math.max(1,Math.ceil(dt/.02)),h_=dt/n_,K_=130-i*9,C_=13-i*.9;for(let j=0;j<n_;j++){a[2]=(a[2]||0)+(K_*(wy-a[0])-C_*(a[2]||0))*h_;a[0]+=a[2]*h_;a[3]=(a[3]||0)+(K_*(wp-a[1])-C_*(a[3]||0))*h_;a[1]+=a[3]*h_} /* пружина: конец хвоста запаздывает и перехлёстывает */rot(B['tail'+i],null,a[1],a[0],0)}}
    else{rot(B.tail0,null,.3*Math.max(0,Math.sin(this.t*2.3)-.8)*3+(s.alarm||0)*.9,Math.sin(this.t*7)*.12*(s.alarm||0),0)}
    if(cat&&!cheap){g.updateMatrixWorld(true);let up=0;for(const i of[3,5,7]){B['tail'+i].getWorldPosition(v1);up=Math.max(up,(hf.height(v1.x,v1.z)+.07-v1.y)/(.25+i*.1))}this.tU=damp(this.tU||0,clamp(up+(up>0?(this.tU||0):(this.tU||0)*.9),0,1.1),10,dt);if(this.tU>.005){const T_=this.tail;for(let i=0;i<3;i++)rot(B['tail'+i],null,T_[i][1]+this.tU*.4,T_[i][0],0)}}
    // лопатки ходят вместе с передними ногами
    for(const l of this.legs)if(l.f)rot(B['fScap'+(l.i==1?'L':'R')],null,-l.ang*.22,0,0);
    g.updateMatrixWorld(true);
    // ноги
    const qy=q3.setFromAxisAngle(Y,s.yaw).clone(),fx=sp>.05?s.vel.x/sp:sn,fz=sp>.05?s.vel.z/sp:cs,hop=mix('h'),fo=mix('f'),rch=mix('reach')*(cat?1+.12*this.cl:lerp(1,.76,gw[2]/S_));
    for(const l of this.legs){
      const bx=l.rest.x*(1-ra*.25),bz=l.rest.z+(l.f?W.stretch*.15-(W.sit+W.groom)*.06:(W.sit+W.groom)*.13+W.rear*.27);
      const rx=px+cs*bx+sn*bz*Math.cos(this.pitch),rz=pz-sn*bx+cs*bz*Math.cos(this.pitch);
      if(!this.init){l.pos.set(rx,hf.height(rx,rz),rz);l.plant.copy(l.pos);l.err.set(0,0,0);l.mode='stand';l.ang=0}
      let fold=0,toe=0,mode,G_=l.tgt;
      if(s.ground&&!s.dead&&this.lie<.4&&fw<.35){
        if(mov){mode='go';
          // путь копыта относительно корпуса — одна непрерывная кривая: опора едет назад ровно со скоростью земли, перенос подхватывает её без рывка
          const lp=((P_+1-this.off[l.i])%1+1)%1,dk=1+(RF.dk[l.f?1:0]-1)*Math.min(1,ra),A=Math.min(st*this.duty*dk*.5,rch*l.len),D_=2*A/st;let z,y=0;
          if(lp<D_){const p=lp/D_;z=A*(1-2*p);toe=ss(.55,1,p)*.6;if(!l.st)this.steps.push(rx+fx*z,hf.height(rx+fx*z,rz+fz*z),rz+fz*z,l.f?1:0);l.st=true}
          else{l.st=false;const u=(lp-D_)/(1-D_),m=-Math.min(st*(1-D_),A*1.9),u2=u*u,u3=u2*u;
            z=-A*(2*u3-3*u2+1)+m*(u3-2*u2+u)+A*(3*u2-2*u3)+m*(u3-u2);
            const rk=Math.min(1,ra)*gal,a=Math.sin(Math.PI*Math.pow(u,lerp(l.f?.80:.88,RF.pk[l.f?1:0],rk)));y=a*a*hop*l.len*lerp(l.f?1.05:.72,RF.up[l.f?1:0],rk);{const f=Math.sin(Math.PI*Math.pow(u,l.f?.62:.66));fold=f*f*fo}toe=.6*(1-ss(0,.5,u))-.18*Math.sin(Math.PI*ss(.35,1,u))}
          G_.set(rx+fx*z,0,rz+fz*z);G_.y=hf.height(G_.x,G_.z)+y;l.sw=0;
          // касание: копыто запирается в точке на земле и не скользит, пока на него опираются, даже в повороте
          if(l.st&&l.mode==mode){if(!l.lock){l.lock=true;l.plant.copy(l.pos)}
            let ex=l.plant.x-G_.x,ez=l.plant.z-G_.z;const m=Math.hypot(ex,ez),mx=l.len*.24;if(m>mx){ex*=mx/m;ez*=mx/m;l.plant.x=G_.x+ex;l.plant.z=G_.z+ez}
            l.pos.set(l.plant.x,0,l.plant.z);G_.y=hf.height(l.pos.x,l.pos.z);l.err.set(ex,l.err.y,ez)}else l.lock=false
        }else{mode='stand'; // стоит: копыто на месте; переступает, если нога далеко от опоры
          const Pl=l.plant;if(l.mode!='stand'){Pl.copy(l.pos);l.sw=0}
          const d=Math.hypot(Pl.x-rx,Pl.z-rz);
          if(l.sw>0){l.sw=Math.max(0,l.sw-dt*3.6);const u=1-l.sw,e=u*u*u*(u*(u*6-15)+10);Pl.x=lerp(l.lift.x,rx,e);Pl.z=lerp(l.lift.z,rz,e);const a=Math.sin(u*Math.PI);G_.y=a*a*.065;fold=a*a*.6}
          else{G_.y=0;if(d>.11&&!this.legs.some(o=>o!==l&&o.sw>.4)){l.sw=1;l.lift.copy(Pl)}}
          G_.set(Pl.x,hf.height(Pl.x,Pl.z)+G_.y,Pl.z);l.st=true;
          // лапа в воздухе: дыбы, умывание, копание
          if(l.f&&hd>.02&&this.paws){const p=this.paws[l.i==1?0:1];v1.set(p.x,p.y,p.z);const e=ss(0,1,hd);G_.lerp(v1,e);fold=Math.max(fold,e*.35);l.st=e<.3}
          const k=l.f?(W.rear>.02?W.rear:l.i==3?Math.max(W.groom,W.paw):0):0;if(k>.01){l.b[0].getWorldPosition(v1);const c=this.t*7+l.i,g_=W.groom>W.paw&&W.groom>W.rear,pw=W.paw>W.groom&&W.paw>W.rear;
            const fz_=g_?.20+lick*.02:pw?.10+.15*Math.cos(c):.17+.05*Math.sin(this.t*5+l.i*2),fy_=g_?-l.len*.50+lick*.03:pw?-l.len*(.93-.17*Math.max(0,Math.sin(c))):-l.len*.62;
            v1.x+=sn*fz_;v1.z+=cs*fz_;v1.y+=fy_;const h=hf.height(v1.x,v1.z);if(v1.y<h)v1.y=h;const e=ss(0,1,k);G_.lerp(v1,e);fold=Math.max(fold,e*(g_?.9:pw?.45:.8));l.st=e<.3}
        }
      }else{mode='air'; // полёт / лежит / мёртв: поза относительно корпуса
        const up=clamp(s.vel.y/6,-1,1);let lx=bx,ly=0,lz=bz;
        if(s.dead||this.lie>.4){lx=bx*(s.dead?1:1.25);ly=this.dead>.1?this.hipH*.25:.02;lz=bz+(l.f?.22:.16);fold=.7;if(this.ag>.01){const c=this.t*13+l.i*1.9,g=this.ag;lz+=Math.sin(c)*.16*g*(l.f?.6:1);ly+=(.5+.5*Math.cos(c*.7))*.10*g;fold=.7-.4*g*(.5+.5*Math.sin(c))}}
        else if(l.f){lz=bz+lerp(.34,.10,ss(-.6,.9,up));ly=lerp(.10,.34,ss(-.7,.7,up));fold=lerp(.1,1.1,ss(-.7,.6,up))}
        else{lz=bz-lerp(-.14,.30,ss(-.7,.8,up));ly=lerp(.26,.07,ss(-.6,.7,up));fold=lerp(.75,.12,ss(-.7,.7,up));toe=ss(0,.8,up)*.8}
        if(this.flyK>.01&&!s.dead){const f=this.flyK,c=this.t*2.1+l.i;lx=lerp(lx,bx*.8,f);lz=lerp(lz,l.f?bz+.12:bz-.26,f);ly=lerp(ly,(l.f?.24:.20)+Math.sin(c)*.012,f);fold=lerp(fold,l.f?1.0:.22,f);if(!l.f)toe=lerp(toe,.7,f)} // в полёте: передние поджаты, задние вытянуты назад
        if(this.rch>.01&&l.f&&!s.dead){const r=this.rch;lx=lerp(lx,bx*1.25,r);lz=lerp(lz,bz+.40,r);ly=lerp(ly,this.hipH*.80,r);fold=lerp(fold,.04,r)} // лапы выброшены вперёд, когти растопырены
        if(fw>.02){const w=fl,c=ft_+l.i*2.1,K=this.kick; // бьётся ногами; барс обхватывает лапами
          const tx=cat?Math.sign(bx)*(l.f?.21:.15):bx*(1.1+.3*w*Math.sin(c*.7)),ty=cat?(l.f?.10+.03*Math.sin(c):.20):.20+w*.16*Math.cos(c)+(l.f?.06:0),tz=cat?bz+(l.f?.06:.12+.10*K*Math.sin(c)):bz+(l.f?.10:.06)+w*.24*Math.sin(c)+(l.f?0:-K*.26);
          lx=lerp(lx,tx,fw);ly=lerp(ly,ty,fw);lz=lerp(lz,tz,fw);fold=lerp(fold,cat?.7:.55+.35*w*Math.cos(c),fw)}
        v1.set(lx,ly-this.hipH,lz).applyQuaternion(q2.copy(qy).multiply(q1)).add(v2.set(px,py+bodyY,pz));
        if(fw>.02&&!cat&&this.rise_>.35){const h=hf.height(rx,rz);v2.set(rx,h,rz);v1.lerp(v2,ss(.35,.95,this.rise_)*.8*fw)} // поднимается: копыта ищут опору
        if(fw>.02){const h=hf.height(v1.x,v1.z)+.02;if(v1.y<h)v1.y=h}
        if(s.dead||this.lie>.4)v1.y=Math.max(v1.y,hf.height(v1.x,v1.z)+.02);G_.copy(v1);l.st=false;l.sw=0;
      }
      // смена режима (побежал, встал, прыгнул, приземлился): разница со старым положением плавно тает
      if(l.mode!=mode){if(this.init)l.err.copy(l.pos).add(v2.set(s.vel.x*dt,s.ground?0:s.vel.y*dt,s.vel.z*dt)).sub(G_);l.mode=mode}
      {const k=Math.exp(-(s.dead?6:mode=='air'?9:13)*dt);if(mode=='go'&&l.lock)l.err.y*=k;else{l.err.multiplyScalar(k);if(mode!='go')l.lock=false}}l.pos.copy(G_).add(l.err);
      if(s.ground&&mode!='air'){const h=hf.height(l.pos.x,l.pos.z);if(l.pos.y<h)l.pos.y=h}
      {const r=mode=='go'?80:26;l.fold=damp(l.fold||0,fold,r,dt);l.toe=damp(l.toe||0,toe,r,dt)};l.contact=l.st&&s.ground;
      // подошва ложится по уклону: чем выше нога, тем слабее наклон
      const e_=.07,hx_=(hf.height(l.pos.x+e_,l.pos.z)-hf.height(l.pos.x-e_,l.pos.z))/(2*e_),hz_=(hf.height(l.pos.x,l.pos.z+e_)-hf.height(l.pos.x,l.pos.z-e_))/(2*e_),on=mode=='air'?0:1-.7*clamp(l.fold*1.4);
      {const gf=hx_*sn+hz_*cs,gl=(hx_*cs-hz_*sn)*.4;v1.set(-(gf*sn+gl*cs),1,-(gf*cs-gl*sn)).normalize()}v2.copy(Y).lerp(v1,on*.85).normalize();l.gn=l.gn||new V(0,1,0);l.gn.lerp(v2,1-Math.exp(-18*dt)).normalize();
      this.leg(l,s,qy,q4.setFromUnitVectors(Y,l.gn).multiply(qy));
    }
    this.init=true;
    B.head.getWorldPosition(this.headW);B.head.getWorldQuaternion(this.headQ);
  }
  leg(l,s,qy,qf){
    const par=l.b[0].parent;const S=l.b[0].getWorldPosition(v1),Qr=par.getWorldQuaternion(q2);
    // копыто не уходит дальше, чем пускает сустав: угол и длина ноги ограничены мягко
    const sn=Math.sin(s.yaw),cs=Math.cos(s.yaw),H=v7.copy(l.pos).sub(S),free=s.dead||this.lie>.3||this.fw>.3||l.f&&this.hold_>.4;let hz=H.x*sn+H.z*cs,hx=H.x*cs-H.z*sn,hy=H.y;
    if(!free){let an=Math.atan2(hz,-hy),r=Math.hypot(hz,hy);const F_=l.f?.92:.95,B_=l.f?.80:.74,c=clamp(this.pitch,-.6,.6)*.7;an=softMin(softMax(an,F_-c,.12),-B_-c,.12);r=softMin(softMax(r,l.reach,l.len*.05),l.len*(l.f?.50:.66),l.len*.10);hz=Math.sin(an)*r;hy=-Math.cos(an)*r;hx=clamp(hx,-.22,.22);l.ang=an}else l.ang*=.9;
    H.set(hx*cs+hz*sn,hy,-hx*sn+hz*cs).add(S);{const h=this.hf.height(H.x,H.z);if(H.y<h)H.y=h}
    // щётка (путовый сустав) над копытом
    const th=l.toe*(l.f?.9:.8),cp=Math.cos(th),sp=Math.sin(th);
    const F=v2.set(0,l.fet.y*cp-l.fet.z*sp,l.fet.z*cp+l.fet.y*sp).applyQuaternion(qf);l.tip.copy(F).negate();F.add(H);
    // пясть/плюсна: наклон по линии к плечу/бедру + сгиб в переносе
    const back=v3.copy(S).sub(F);const fz=back.x*sn+back.z*cs;
    let a=Math.atan2(l.md.z,l.md.y)+clamp(Math.atan2(fz-(l.f?.09:.06),Math.max(.15,back.y)),-1.0,1.0)*(l.f?1.0:fz>.06?1.12:.80)+l.fold*(l.f?1.0:.42);
    if(!l.f)a-=this.crouch*.35+this.lie*.8;
    const K=v4.set(l.md.x*.3,Math.cos(a),Math.sin(a)).normalize().applyQuaternion(qy).multiplyScalar(l.L[2]).add(F);
    // двухзвенная кинематика; колено гнётся строго в плоскости ноги, поэтому не выворачивается
    const u=v5.copy(K).sub(S);let d=u.length();const l1=l.L[0],l2=l.L[1],mx=(l1+l2)*.992,mn=Math.abs(l1-l2)*1.15+.35*Math.min(l1,l2);
    u.divideScalar(d||1);d=softMin(softMax(d,mx,mx*.20),mn,mn*.25);K.copy(S).addScaledVector(u,d);
    const ca=clamp((l1*l1+d*d-l2*l2)/(2*l1*d),-1,1),sa=Math.sqrt(1-ca*ca);
    const pole=v6.set(1,0,0).applyQuaternion(Qr).cross(u).multiplyScalar(l.f?1:-1);pole.addScaledVector(v3.set(l.rest.x*.5,0,0).applyQuaternion(Qr),1).addScaledVector(u,-pole.dot(u)).normalize();
    const E=v7.copy(S).addScaledVector(u,ca*l1).addScaledVector(pole,sa*l1);
    const D=[E.clone().sub(S),K.clone().sub(E),F.clone().sub(K),l.tip];
    let pq=Qr.clone();
    for(let i=0;i<4;i++){const rd=v1.copy(l.dir[i]).applyQuaternion(Qr),dd=D[i].normalize();const w=new Q().setFromUnitVectors(rd,dd).multiply(Qr);l.b[i].quaternion.copy(pq.invert()).multiply(w);pq=w}
  }
}
const wrap1=x=>{x-=Math.round(x);return x};
function rot(b,pre,x,y,z){e1.set(x,y,z,'YXZ');b.quaternion.setFromEuler(e1);if(pre)b.quaternion.premultiply(pre)}
