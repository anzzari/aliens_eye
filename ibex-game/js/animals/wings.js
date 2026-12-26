// Четыре крыла небесного барса. Перья нарисованы кодом, взмах и складывание считает шейдер.
import * as T from '../../vendor/three.module.js';
import {worldify} from '../world/atmosphere.js';
const TAU=Math.PI*2,DEG=Math.PI/180,lerp=(a,b,t)=>a+(b-a)*t,ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
let tex;
// одно крыло на холсте: слева корень, справа конец; сверху передняя кромка с костью, вниз идут маховые перья
function featherTex(){
  if(tex)return tex;const W=1024,H=512,cv=document.createElement('canvas');cv.width=W;cv.height=H;const c=cv.getContext('2d');
  const feather=(x,y,ang,len,w,stops,spot)=>{c.save();c.translate(x,y);c.rotate(ang);const g=c.createLinearGradient(0,0,len,0);stops.forEach(([t,k])=>g.addColorStop(t,k));
    c.beginPath();c.moveTo(0,0);c.bezierCurveTo(len*.22,-w,len*.80,-w*.95,len,0);c.bezierCurveTo(len*.80,w*.70,len*.22,w*.80,0,0);c.fillStyle=g;c.fill();c.strokeStyle='rgba(48,70,128,.42)';c.lineWidth=1.4;c.stroke();
    c.strokeStyle='rgba(70,100,165,.15)';c.lineWidth=1;for(let i=1;i<16;i++){const t=i/16,px=len*t,ww=w*Math.sin(Math.PI*Math.min(1,t*1.12))*.86;c.beginPath();c.moveTo(px,0);c.lineTo(px+len*.045,-ww);c.moveTo(px,0);c.lineTo(px+len*.045,ww*.8);c.stroke()}
    c.beginPath();c.moveTo(0,0);c.lineTo(len*.96,0);c.strokeStyle='rgba(255,255,255,.8)';c.lineWidth=1.7;c.stroke();
    if(spot){c.strokeStyle='rgba(58,66,98,.55)';c.lineWidth=3.2;c.beginPath();c.ellipse(len*.62,0,len*.10,w*.42,0,.5,5.6);c.stroke()} // дымчатое кольцо, как пятна на шкуре барса
    c.restore()};
  const A=[.035*W,.17*H],Wr=[.44*W,.12*H],Hd=[.66*W,.17*H],P=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t)];
  const fly=[[0,'#f6f9ff'],[.55,'#c6dbfb'],[.86,'#7da4ec'],[.965,'#5f86dd'],[1,'#ffdf9a']],cov=[[0,'#ffffff'],[.7,'#e3eeff'],[1,'#a9c6f6']],down=[[0,'#ffffff'],[1,'#eef4ff']];
  const row=(k,w,st,spot)=>{for(let i=10;i>=0;i--){const t=i/10,[x,y]=P(A,Wr,t);feather(x,y,lerp(93,72,t)*DEG,H*lerp(.66,.73,t)*k,w,st,spot&&i%2==0)}
    for(let i=0;i<=10;i++){const t=i/10,[x,y]=P(Wr,Hd,t);feather(x,y,lerp(68,9,t**1.15)*DEG,lerp(H*.74,W*.335,t)*k,w*.94,st,spot&&i%2==1)}};
  row(.80,58,[[0,'#cfe0fb'],[1,'#8fb0ee']]);row(1,40,fly);row(.46,31,cov,true);row(.24,25,down); // нижний слой закрывает щели между маховыми перьями
  // кость и пух вдоль передней кромки
  c.lineCap='round';c.lineJoin='round';for(const[w,k]of[[30,'rgba(240,246,255,.95)'],[17,'#ffffff']]){c.strokeStyle=k;c.lineWidth=w;c.beginPath();c.moveTo(A[0]-12,A[1]+4);c.lineTo(Wr[0],Wr[1]);c.lineTo(Hd[0]+8,Hd[1]+2);c.stroke()}
  c.strokeStyle='rgba(255,214,140,.85)';c.lineWidth=2.4;c.beginPath();c.moveTo(A[0],A[1]-11);c.lineTo(Wr[0],Wr[1]-12);c.lineTo(Hd[0]+10,Hd[1]-7);c.stroke(); // тонкая золотая кромка
  tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;tex.wrapS=tex.wrapT=T.ClampToEdgeWrapping;return tex}
// [кость, место на ней, длина, ширина, стреловидность назад, наклон, сдвиг фазы взмаха, размах взмаха]
const SET=[['chest',[.075,.115,.10],1.50,.74,.16,.16,0,1],['spine',[.065,.10,.10],1.02,.54,.70,-.30,-1.05,.72]];
export class Wings{
  constructor(model){this.model=model;this.w=[];this.ph=0;this.fold=1;this.amp=0;this.tips=[new T.Vector3(),new T.Vector3()];this.mats=[];
    for(const[bone,at,L,C,sweep,tilt,lag,gain]of SET){const B=model.bones[bone];if(!B)continue;
      const g=new T.PlaneGeometry(1,1,22,7),p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++){const a=u.getX(i),b=u.getY(i);p.setXYZ(i,a*L,0,(b-.85)*C)}g.computeBoundingSphere();
      const U={uFlap:{value:new T.Vector4()},uFold:{value:1}},m=worldify(new T.MeshStandardMaterial({map:featherTex(),alphaTest:.3,side:T.DoubleSide,roughness:.72,metalness:0}),{key:'wing',uniforms:U,head:'uniform float uFoldF;',
        compile:s=>{s.uniforms.uFoldF=U.uFold;
          s.vertexShader='uniform vec4 uFlap;uniform float uFold,uTime;\n'+s.vertexShader.replace('#include <beginnormal_vertex>','float u_=uv.x,a_=uFlap.x*(.40+.60*u_)+uFlap.y*u_*u_,i_=uFlap.w*(1.-.45*u_);vec3 objectNormal=vec3(-sin(a_)*cos(i_),cos(a_)*cos(i_),-sin(i_));')
            .replace('#include <begin_vertex>',`vec3 p_=position;float x0_=p_.x;p_.y=p_.z*sin(i_);p_.z*=cos(i_); // крыло наклонено: задняя кромка ниже передней, сзади видна вся его плоскость
              p_.y+=sin(a_)*x0_+uFlap.z*(1.-uv.y)*.20*u_+sin(uTime*7.+u_*11.+uv.y*6.)*.010*u_*(1.-uv.y); // взмах: корень ведёт, конец запаздывает, задняя кромка отгибается, перья дрожат на ветру
              p_.x=cos(a_)*x0_;float f_=uFold;p_.z-=p_.x*f_*.80;p_.y+=p_.x*f_*.10-f_*.03;p_.x*=1.-.66*f_;
              vec3 transformed=p_;`);
          s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','totalEmissiveRadiance+=diffuseColor.rgb*(.26+.50*uNight)*(1.-uFoldF);')}});
      for(const sd of[1,-1]){const o=new T.Mesh(g,m);o.position.set(at[0]*sd,at[1],at[2]);o.rotation.set(0,sd*sweep,sd*tilt,'ZYX');o.scale.x=sd;o.frustumCulled=false;o.castShadow=false;o.receiveShadow=false;o.renderOrder=1;B.add(o);this.w.push({o,U,L,lag,gain,sd,front:bone=='chest'})}
      this.mats.push(m)}
    this.show(false)}
  show(v){for(const w of this.w)w.o.visible=v;this.on=v}
  // a — зверь: a.sky — летит, a.fly.flap — как сильно машет, a.fly.soar — парит
  update(dt,a){const F=a.sky&&a.fly,k=1-Math.exp(-dt*(F?4.5:3.2));this.fold+=((F?0:1)-this.fold)*k;if(!F&&this.fold>.985){if(this.on)this.show(false);return}if(!this.on)this.show(true);
    const want=F?(F.soar?.05:.30+.36*F.flap):.0;this.amp+=(want-this.amp)*(1-Math.exp(-dt*5));this.ph=(this.ph+dt*TAU*(F?(F.soar?.35:1.05+1.5*F.flap):1))%TAU;
    const open=1-this.fold,soar=F&&F.soar,dih=soar?.26:.16;this.inc=(this.inc??.9)+((soar?.42:F&&F.dive?.25:.80)-(this.inc??.9))*(1-Math.exp(-dt*3));
    for(const w of this.w){const p=this.ph+w.lag,A=this.amp*w.gain*open;w.U.uFlap.value.set(dih*open+Math.sin(p)*A,Math.sin(p-1.15)*A*1.15,Math.cos(p)*A*2.2,this.inc*(w.front?1:.8));w.U.uFold.value=this.fold;w.o.scale.set(w.sd*(.25+.75*open),.25+.75*open,.25+.75*open);
      if(w.front){const a_=dih+Math.sin(p)*A*.9;this.tips[w.sd>0?0:1].set(Math.cos(a_)*w.L*.96,Math.sin(a_)*w.L*.96,-.12);w.o.localToWorld(this.tips[w.sd>0?0:1].multiplyScalar(1))}}}
  dispose(){for(const w of this.w)w.o.removeFromParent();if(this.w[0])for(const g of new Set(this.w.map(w=>w.o.geometry)))g.dispose();for(const m of this.mats)m.dispose()}
}
