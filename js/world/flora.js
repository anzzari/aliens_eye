// Живой покров: трава, цветы, кусты, берёзы и рябины, бабочки, облетающий лист. Всё меняется со временем года (U.uSea).
// Трава, цветы и кусты живут на видеокарте: плитка вокруг камеры, место и рост считает вершинный шейдер.
import * as T from '../../vendor/three.module.js';
import {worldify,U} from './atmosphere.js';import {GLSL_SEA} from './terrain.js';import {rng,clamp,ss} from '../util.js';
const M=new T.Matrix4(),Q=new T.Quaternion(),P=new T.Vector3(),S=new T.Vector3(),Y=new T.Vector3(0,1,0);
const NOFLIP='vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;float faceDirection=1.;';
const geo=(p,c,ix,n,u)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setAttribute('normal',new T.Float32BufferAttribute(n||p.map((_,i)=>i%3==1?1:0),3));if(u)g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setIndex(ix);return g};
export function tuftGeo(blades,seed,W=.24,k0=1){const r=rng(seed),p=[],c=[],ix=[];let k=0;
  for(let b=0;b<blades;b++){const a=r()*6.283,x=(r()-.5)*W,z=(r()-.5)*W,h=.50+r()*r()*.62,l=(.12+r()*.38)*Math.min(1.5,k0),w=(.012+r()*.012)*k0,tx=-Math.sin(a)*w,tz=Math.cos(a)*w,dx=Math.cos(a)*l,dz=Math.sin(a)*l,v=.8+r()*.4;
    for(const[t,ww]of[[0,.8],[.5,1],[1,.06]]){const X=x+dx*t*t,Z=z+dz*t*t,H=h*t*(1-.14*t);for(const s of[-1,1]){p.push(X+tx*s*ww,H,Z+tz*s*ww);const g=(.30+.70*t)*v;c.push(g,g,g)}}
    ix.push(k,k+1,k+3,k,k+3,k+2,k+2,k+3,k+5,k+2,k+5,k+4);k+=6}
  return geo(p,c,ix)}
// цвет вершины у цветов — роль: 0 стебель, 1 лепесток, 2 сердцевина; второе число — оттенок
function flowerGeo(){const r=rng(31),p=[],c=[],ix=[];let k=0;
  for(let f=0;f<6;f++){const x=(r()-.5)*.55,z=(r()-.5)*.55,h=.55+r()*.45,R=.105+r()*.05,a=r()*6.283,tl=.35,tx=Math.cos(a)*tl,tz=Math.sin(a)*tl,w=.012;
    p.push(x-w,0,z,x+w,0,z,x,h,z);c.push(0,.5,0,0,.5,0,0,1,0);ix.push(k,k+1,k+2);k+=3;
    p.push(x,h+.03,z);c.push(2,1,0);for(let i=0;i<10;i++){const q=i/10*6.283,m=i&1?.55:1,X=Math.cos(q)*R*m,Z=Math.sin(q)*R*m;p.push(x+X,h+(X*tx+Z*tz)+(i&1?0:.012),z+Z);c.push(1,i&1?.72:1,0)}for(let i=0;i<10;i++)ix.push(k,k+1+i,k+1+(i+1)%10);k+=11}
  return geo(p,c,ix)}
function wingGeo(){const p=[],c=[],ix=[];let k=0;for(const s of[-1,1]){const v=[[0,.35],[.9,.95],[1,.35],[.55,0],[.8,-.5],[.35,-.8],[0,-.3]];for(const[x,z]of v){p.push(x*s,0,z);c.push(x,x>.7?.25:1,0)}ix.push(k,k+1,k+2,k,k+2,k+3,k,k+3,k+6,k+3,k+4,k+5,k+3,k+5,k+6);k+=7}return geo(p,c,ix)}
function canvas(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.NoColorSpace;t.anisotropy=4;return t}
// листва: красный — светотень, зелёный — «это лист», синий — номер листа: осенью листья исчезают по одному. Угол — сплошная кора
function leafTex(seed,n,len,wid){const r=rng(seed);return canvas(256,256,(c,W,H)=>{c.fillStyle='rgba(128,255,128,.004)';c.fillRect(0,0,W,H);
  const twig=(x,y,a,l,w)=>{c.strokeStyle='rgb(70,0,0)';c.lineWidth=w;c.beginPath();c.moveTo(x,y);const X=x+Math.cos(a)*l,Z=y+Math.sin(a)*l;c.quadraticCurveTo(x+Math.cos(a-.2)*l*.5,y+Math.sin(a-.2)*l*.5,X,Z);c.stroke();return[X,Z]};
  const leaf=(x,y,a)=>{const l=len*(.7+r()*.6);c.save();c.translate(x,y);c.rotate(a);c.fillStyle=`rgb(${110+r()*145|0},255,${r()*255|0})`;c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(l*.45,-l*wid,l,0);c.quadraticCurveTo(l*.45,l*wid,0,0);c.fill();c.restore()};
  for(let b=0;b<9;b++){const a=-1.57+(b/8-.5)*2.7+(r()-.5)*.2,L=95+r()*32;let x=128,y=246;const[X,Z]=twig(x,y,a,L,2.6);for(let j=0;j<3;j++){const t=.45+j*.27;twig(x+(X-x)*t,y+(Z-y)*t,a+(j&1?-.7:.7),48,1.5)}}
  for(let i=0;i<n;i++){const a=r()*6.283,d=Math.sqrt(r())*106;leaf(128+Math.cos(a)*d,122+Math.sin(a)*d*.98,a+(r()-.5)*2)}
  c.fillStyle='rgb(230,0,0)';c.fillRect(0,232,24,24)})}
function treeGeo(){const r=rng(12),p=[],n=[],u=[],c=[],ix=[];let k=0;const B=[.03,.03];
  const tube=(pts,R,m)=>{const s=k;pts.forEach((q,i)=>{const a0=pts[Math.max(0,i-1)],a1=pts[Math.min(pts.length-1,i+1)];P.set(a1[0]-a0[0],a1[1]-a0[1],a1[2]-a0[2]).normalize();S.set(P.y>.9?1:0,P.y>.9?0:1,0).cross(P).normalize();const w=S.clone().cross(P);for(let j=0;j<m;j++){const a=j/m*6.283,x=S.x*Math.cos(a)+w.x*Math.sin(a),y=S.y*Math.cos(a)+w.y*Math.sin(a),z=S.z*Math.cos(a)+w.z*Math.sin(a),q2=R[i];p.push(q[0]+x*q2,q[1]+y*q2,q[2]+z*q2);n.push(x,y,z);u.push(...B);const s=.55+.45*Math.min(1,q[1]*3);c.push(s,1,1);k++}});
    for(let i=0;i<pts.length-1;i++)for(let j=0;j<m;j++){const a=s+i*m+j,b=s+i*m+(j+1)%m;ix.push(a,b,a+m,b,b+m,a+m)}};
  const bend=t=>[Math.sin(t*2.6)*.022,t,Math.sin(t*2.1+1)*.016];
  tube([-.03,.12,.35,.6,.95].map(bend),[.021,.016,.0125,.0085,.002],7);
  const card=(x,y,z,s)=>{const cy=.62,dx=x,dy=(y-cy)*.7,dz=z,l=Math.hypot(dx,dy,dz)||1,a=r()*6.283,t=(r()-.5)*1.3,ux=Math.cos(a),uz=Math.sin(a),vx=-uz*Math.sin(t),vy=Math.cos(t),vz=ux*Math.sin(t),dp=clamp(l/.22),sh=.52+.48*dp*(.6+.4*clamp((y-.3)/.5));
    for(const[i,j]of[[-1,-1],[1,-1],[1,1],[-1,1]]){p.push(x+(ux*i+vx*j)*s,y+vy*j*s,z+(uz*i+vz*j)*s);n.push(dx/l*.8,.45+dy/l*.5,dz/l*.8);u.push(i*.5+.5,j*.5+.5);c.push(sh*(j>0?1:.86),1,1)}ix.push(k,k+1,k+2,k,k+2,k+3);k+=4};
  for(let b=0;b<13;b++){const t=.26+b/13*.62+r()*.03,a=b*2.4+r()*.5,L=(.20*Math.sin(Math.min(1,(1.02-t)/.55)*1.57)+.05)*(.8+r()*.4),o=bend(t),dx=Math.cos(a),dz=Math.sin(a),e=[o[0]+dx*L,t+L*(.75+r()*.35),o[2]+dz*L],m=[o[0]+dx*L*.55,t+L*.30,o[2]+dz*L*.55];tube([o,m,e],[.0065,.004,.0012],4);
    card(...e,.085+r()*.03);card(m[0]+(r()-.5)*.05,m[1]+.03,m[2]+(r()-.5)*.05,.08+r()*.03);card(e[0]+(r()-.5)*.09,e[1]-.05-r()*.04,e[2]+(r()-.5)*.09,.085+r()*.03);if(b%2)card(e[0]*.7,e[1]+.05,e[2]*.7,.08)}
  card(0,.95,0,.08);card(.03,.87,-.03,.09);return geo(p,c,ix,n,u)}
function bushGeo(){const r=rng(5),p=[],n=[],u=[],c=[],ix=[];let k=0;for(let i=0;i<20;i++){const a=i*2.4,e=Math.asin(.05+.9*(i/20)),R=.30+r()*.16,x=Math.cos(a)*Math.cos(e)*R,y=Math.sin(e)*R*.9+.12,z=Math.sin(a)*Math.cos(e)*R,s=.25+r()*.07,b=r()*6.28,t=(r()-.5)*1.2,ux=Math.cos(b),uz=Math.sin(b),vx=-uz*Math.sin(t),vy=Math.cos(t),vz=ux*Math.sin(t);
    for(const[I,J]of[[-1,-1],[1,-1],[1,1],[-1,1]]){p.push(x+(ux*I+vx*J)*s,Math.max(0,y+vy*J*s),z+(uz*I+vz*J)*s);n.push(x*1.6,.5+y,z*1.6);u.push(I*.5+.5,J*.5+.5);const q=clamp(.35+(y+vy*J*s)*1.1);c.push(q,1,1)}ix.push(k,k+1,k+2,k,k+2,k+3);k+=4}return geo(p,c,ix,n,u)}
class Grid{constructor(a,c=64){this.c=c;this.m=new Map();for(const o of a){const k=Math.floor(o.x/c)+','+Math.floor(o.z/c);(this.m.get(k)||this.m.set(k,[]).get(k)).push(o)}}
  each(x,z,R,f){const c=this.c;for(let i=Math.floor((x-R)/c);i<=Math.floor((x+R)/c);i++)for(let j=Math.floor((z-R)/c);j<=Math.floor((z+R)/c);j++){const L=this.m.get(i+','+j);if(L)for(const o of L){const d=Math.hypot(o.x-x,o.z-z);if(d<R)f(o,d)}}}}
// сколько чего рисовать: [трава ближняя, радиус, трава дальняя, радиус, цветы, кусты, лиственные вблизи, вдали, бабочки, частицы]
const AMT={low:[2200,10,1900,28,300,110,24,420,6,60],medium:[5800,14,5000,40,820,220,48,900,10,110],high:[14500,18,11500,54,1750,380,90,1500,14,170],ultra:[26000,23,21000,70,3000,560,130,2300,18,240]}; // 1.5: травы в полтора раза больше, пучки шире
const PLACE=/*glsl*/`
  vec2 w_=aG.xy*2.*uR;w_=uCam.xz+mod(w_-uCam.xz+uR,2.*uR)-uR;float h_=GH(w_);vec2 wu_=w_/uWorld+.5;vec4 nm_=textureLod(uN,wu_,0.);vec3 n_;n_.xz=nm_.rg*2.-1.;n_.y=sqrt(max(1.-dot(n_.xz,n_.xz),.0));
  float m_=textureLod(uMask,wu_,0.).b-.5;float gr_=smoothstep(.70,.83,n_.y+m_*.16)*(1.-smoothstep(500.,730.,h_+m_*260.));float sn_=smoothstep(-.5,.5,(h_-uSnow+m_*420.-n_.z*70.)/150.);
  float in_=step(max(abs(w_.x),abs(w_.y)),uWorld*.5-8.);gr_*=in_*(1.-.72*textureLod(uForest,wu_,0.).r);float dc_=distance(w_,uCam.xz)/uR;float e_=1.-smoothstep(.72,1.,dc_);float a_=aG.w*6.283;mat2 r_=mat2(cos(a_),sin(a_),-sin(a_),cos(a_));
  float gu_=sin(uTime*.9+w_.x*.11+w_.y*.07)*.6+sin(uTime*1.7+w_.x*.35+w_.y*.2)*.6+.35*sin(uTime*4.3+w_.x*1.3);vec3 l_=position;`;
export class Flora{
  constructor(hf,lay,ter,ren,q,name){const A=AMT[name]||AMT.medium;this.hf=hf;this.group=new T.Group();this.uP={value:new T.Vector3()};this.last=new T.Vector3(1e9,0,0);this.uLose={value:0};this.den=0;
    const shared={...ter.uni,uP:this.uP};ter.uni.uGrassR.value=A[3];
    const layer=(g0,n,R,key,body,frag,opt={})=>{const g=new T.InstancedBufferGeometry();for(const k in g0.attributes)g.setAttribute(k,g0.attributes[k]);g.setIndex(g0.index);const r=rng(key.length*7+3),a=new Float32Array(n*4);for(let i=0;i<n;i++)a.set([r(),r(),.6+r()*.7,r()],i*4);g.setAttribute('aG',new T.InstancedBufferAttribute(a,4));g.instanceCount=n;
      const m=worldify(new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,...opt}),{key,uniforms:{...shared,uR:{value:R}},compile:s=>{
        s.vertexShader='attribute vec4 aG;uniform sampler2D uN,uMask,uNoise,uForest;uniform float uR,uSnow,uWorld,uTime,uNight;uniform vec3 uP;uniform vec4 uFog,uSea;varying vec3 vGt;varying float vK;\n#define NZ(p) textureLod(uNoise,p,0.)\n'+GLSL_SEA+ter.VH+s.vertexShader.replace('#include <begin_vertex>',PLACE+body);
        s.fragmentShader='varying vec3 vGt;varying float vK;\n'+s.fragmentShader.replace('#include <color_fragment>',frag).replace('#include <normal_fragment_begin>',NOFLIP).replace('#include <aomap_fragment>','reflectedLight.directDiffuse+=diffuseColor.rgb*uSunCol*tsh_*.24*pow(max(dot(normalize(vWP-cameraPosition),uSun),0.),3.);')}});
      const M=new T.Mesh(g,m);M.frustumCulled=false;M.receiveShadow=true;this.group.add(M);return M};
    const NRM=k=>`vNormal=normalize((viewMatrix*vec4(n_+vec3(0.,${k},0.),0.)).xyz);`;
    const blade=(hgt,wide,near='1.')=>`
      gr_*=1.-smoothstep(.25,.6,sn_)*.96;float s_=aG.z*smoothstep(.25+aG.w*.4,.75+aG.w*.25,gr_)*e_*${near}*${hgt}*dot(uSea,vec4(.80,1.12,1.,.62));
      l_*=vec3(${wide}*s_,s_,${wide}*s_);l_.xz=r_*l_.xz;l_.xz+=vec2(.8,.6)*gu_*.11*position.y*position.y*s_*(1.+uFog.w*4.);
      vec2 pd_=w_-uP.xz;float pl_=length(pd_);l_.xz+=pd_/max(pl_,.1)*(1.-smoothstep(.1,.75,pl_))*.22*position.y;l_.y*=1.-.65*(1.-smoothstep(.1,.6,pl_));
      vec3 transformed=vec3(w_.x,h_-.03,w_.y)+l_;float hy_=clamp(m_+.30+aG.w*.45+h_/1400.,0.,1.);
      vGt=s_>.001?meadow(w_,hy_)*(.90+.34*fract(aG.w*13.7)):vec3(0.);vGt=mix(vGt,vGt*vec3(1.26,1.08,.76),step(.84,fract(aG.w*29.3))*.50*(1.-uSea.w));${NRM('.4')}`;
    const gf='#include <color_fragment>\ndiffuseColor.rgb*=vGt*1.06*mix(vec3(1.),vec3(1.12,1.07,.84),smoothstep(.72,1.12,vColor.r)*.45);'; // кончики светлее и желтее, у земли темно
    layer(tuftGeo(name=='low'?7:name=='medium'?8:10,3,.62),A[0],A[1],'grass',blade('.36','1.5'),gf);
    layer(tuftGeo(name=='low'?5:7,8,1.5,2.3),A[2],A[3],'grassfar',blade('.48','1.35','smoothstep(.14,.40,dc_)'),gf);
    // цветы: полянами, у каждой свой цвет; вспыхивают весной, к осени редеют
    layer(flowerGeo(),A[4],Math.min(A[1]*1.35,26),'flowers',`
      float pa_=textureLod(uNoise,w_/61.,0.).r,ty_=fract(textureLod(uNoise,w_/143.+.31,0.).g*3.1+aG.w*.22);float am_=dot(uSea,vec4(1.,.8,.13,0.))*smoothstep(.38,.62,pa_);
      float s_=step(aG.w,am_)*aG.z*smoothstep(.45,.8,gr_)*(1.-smoothstep(.1,.3,sn_))*e_*.25;
      l_*=s_*vec3(1.15,1.,1.15);l_.xz=r_*l_.xz;l_.xz+=vec2(.8,.6)*gu_*.09*position.y*position.y*s_*(1.+uFog.w*4.);vec3 transformed=vec3(w_.x,h_-.02,w_.y)+l_;
      vec3 pe_=ty_<.28?vec3(.92,.90,.86):ty_<.50?vec3(.92,.70,.06):ty_<.72?vec3(.17,.20,.72):vec3(.78,.24,.46);
      vGt=color.r<.5?vec3(.10,.19,.04):color.r<1.5?pe_*(.55+.5*color.g):(ty_>.28&&ty_<.5?vec3(.62,.36,.02):vec3(.86,.62,.05));${NRM('.8')}`,'diffuseColor.rgb=vGt;');
    // кусты: можжевельник и рододендрон
    const bt=leafTex(9,210,30,.34);
    layer(bushGeo(),A[5],Math.max(46,A[3]*1.25),'bush',`
      float pa_=textureLod(uNoise,w_/97.+.6,0.).r,ty_=step(.55,fract(aG.w*7.7));float s_=step(aG.w*.55+.30,pa_)*smoothstep(.25,.6,gr_)*(1.-smoothstep(.55,.95,n_.y*0.+dc_))*aG.z*(ty_>.5?1.25:1.0)*(1.-.5*smoothstep(500.,700.,h_));
      l_*=s_*vec3(1.35,.95,1.35);l_.xz=r_*l_.xz;l_.xz+=vec2(.8,.6)*gu_*.012*(1.+uFog.w*3.)*position.y;vec3 transformed=vec3(w_.x,h_-.06,w_.y)+l_;vK=ty_+smoothstep(.2,.9,sn_)*2.;
      vGt=ty_>.5?vec3(.062,.088,.040):uSea.x*vec3(.100,.158,.040)+uSea.y*vec3(.070,.128,.032)+uSea.z*vec3(.215,.088,.040)+uSea.w*vec3(.165,.118,.074);vNormal=normalize((viewMatrix*vec4(vec3(r_*normal.xz,normal.y).xzy+n_*.6,0.)).xyz);`,
      `{float id=diffuseColor.b,lf=diffuseColor.g,ev=mod(floor(vK+.01),2.);if(lf>.4&&ev<.5&&id<dot(uSea,vec4(.2,0.,.12,.8)))discard;
        vec3 q=lf>.4?vGt*(.45+1.1*diffuseColor.r)*(.8+.4*fract(id*7.3)):vec3(.16,.11,.08);if(lf>.4&&ev<.5&&id>.90)q=mix(q,vec3(.80,.20,.42),uSea.x*.9+uSea.y*.5);
        float sw=smoothstep(.5,2.2,vK-ev);q=mix(q,vec3(.86,.90,.95),sw*smoothstep(.35,.7,vColor.r+texture2D(uNoise,vWP.xz*1.7).r*.4-.2));diffuseColor.rgb=q*(.35+.75*vColor.r);}`,{map:bt,alphaTest:.45,alphaToCoverage:q.msaa>0});
    // бабочки: весной и летом, пока светло и тихо
    layer(wingGeo(),A[8],15,'moth',`
      float ph_=aG.w*41.,on_=clamp((uSea.x+uSea.y)*1.2-.1,0.,1.)*(1.-uNight)*(1.-smoothstep(.1,.4,uFog.w));vec2 fl_=vec2(sin(uTime*.61+ph_)+.5*sin(uTime*1.9+ph_*2.),cos(uTime*.47+ph_*1.3)+.5*cos(uTime*1.6+ph_*3.))*1.5;
      float s_=step(.4,gr_)*(1.-smoothstep(.1,.3,sn_))*e_*on_*.036*(.8+aG.z*.4);float fp_=abs(sin(uTime*(9.+4.*sin(uTime*.7+ph_))+ph_))*1.25-.15;l_=vec3(position.x*cos(fp_),abs(position.x)*sin(fp_),position.z)*s_;float hd_=ph_+sin(uTime*.8+ph_)*2.;l_.xz=mat2(cos(hd_),sin(hd_),-sin(hd_),cos(hd_))*l_.xz;
      vec2 q_=w_+fl_;vec3 transformed=vec3(q_.x,GH(q_)+.42+.25*sin(uTime*1.3+ph_)+.12*sin(uTime*5.+ph_),q_.y)+l_;float ty_=fract(ph_);vGt=(ty_<.35?vec3(.92,.90,.84):ty_<.6?vec3(.92,.68,.10):ty_<.8?vec3(.22,.38,.85):vec3(.86,.34,.08))*(.35+.65*color.g);${NRM('1.')}`,'diffuseColor.rgb=vGt;');
    // --- берёзы и рябины
    const lt=leafTex(3,250,21,.36),tg=treeGeo(),uni={uLose:this.uLose};
    const VT=`#include <common>\nuniform float uTime;uniform vec4 uFog;varying vec4 vOp;`,VB=`vec3 transformed=position;float ph_=instanceMatrix[3].x*.7+instanceMatrix[3].z*.4,he_=position.y;transformed.xz+=vec2(sin(uTime*1.2+ph_),cos(uTime*.95+ph_))*.016*he_*he_*(1.+uFog.w*3.);transformed+=vec3(sin(uTime*3.1+he_*31.+ph_),cos(uTime*2.7+position.x*40.),sin(uTime*3.7+position.z*37.))*.0028*smoothstep(.02,.12,length(position.xz))*(1.+uFog.w*2.);vOp=vec4(position,fract(sin(dot(floor(instanceMatrix[3].xz*4.),vec2(12.9898,78.233)))*43758.5453));`;
    const tc=far=>s=>{s.vertexShader=s.vertexShader.replace('#include <common>',VT).replace('#include <begin_vertex>',VB);
      s.fragmentShader='varying vec4 vOp;uniform float uLose;\n'+s.fragmentShader.replace('#include <color_fragment>',`{float sh=diffuseColor.r*vColor.r,lf=smoothstep(.3,.7,diffuseColor.g),id=diffuseColor.b,ro=step(vOp.w,.30),ag=fract(vOp.w*17.3);float ls=clamp(uLose+(ag-.5)*.35*step(.05,uLose)*step(uLose,.9),0.,1.);
          if(lf>.5&&id<ls)discard;
          vec3 b=uSea.x*mix(vec3(.125,.205,.036),vec3(.175,.245,.056),ag)+uSea.y*mix(vec3(.070,.132,.027),vec3(.112,.168,.040),ag)+uSea.z*mix(vec3(.46,.30,.040),vec3(.44,.21,.038),ag)+uSea.w*vec3(.28,.18,.08);
          vec3 r=uSea.x*vec3(.115,.205,.050)+uSea.y*vec3(.068,.140,.036)+uSea.z*mix(vec3(.29,.078,.034),vec3(.37,.158,.040),ag)+uSea.w*vec3(.24,.11,.07);
          vec3 leaf=mix(b,r,ro)*(.42+1.0*sh)*(.82+.36*fract(id*7.3));if(ro>.5&&lf>.5&&id>.955)leaf=mix(leaf,vec3(.80,.07,.03),clamp(uSea.y*.6+uSea.z+uSea.w,0.,1.));
          float k=texture2D(uNoise,vec2(atan(vOp.z,vOp.x)*.11+vOp.y*.7,vOp.y*4.3+vOp.w)).r;vec3 bark=mix(mix(vec3(.80,.78,.72),vec3(.075,.065,.06),smoothstep(.55,.68,k+.22*(1.-smoothstep(.02,.16,vOp.y)))),vec3(.24,.20,.17)*(.7+.6*k),ro);bark=mix(vec3(.17,.12,.10),bark,smoothstep(.45,.8,diffuseColor.r))*(.45+.6*vColor.r);
          vec3 q=mix(bark,leaf,lf);float sn=smoothstep(uSnow-190.,uSnow+10.,vWP.y+texture2D(uNoise,vWP.xz/40.).r*90.);float up=texture2D(uNoise,vWP.xy*.9+vWP.z*.7).r;q=mix(q,vec3(.86,.90,.95),sn*smoothstep(.45,.65,up)*.8);diffuseColor.rgb=q;}`)
        .replace('#include <normal_fragment_begin>',NOFLIP).replace('#include <aomap_fragment>','reflectedLight.directDiffuse+=diffuseColor.rgb*uSunCol*tsh_*.30*pow(max(dot(normalize(vWP-cameraPosition),uSun),0.),3.);')};
    const mat=(map,key,at)=>worldify(new T.MeshLambertMaterial({map,alphaTest:at,side:T.DoubleSide,vertexColors:true,alphaToCoverage:q.msaa>0}),{key,uniforms:uni,compile:tc()});
    this.near=new T.InstancedMesh(tg,mat(lt,'birch',.42),A[6]);this.near.castShadow=q.shadow>0;const dm=this.near.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:lt,alphaTest:.42,side:T.DoubleSide});dm.onBeforeCompile=s=>{s.uniforms.uLose=this.uLose;s.fragmentShader='uniform float uLose;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nif(diffuseColor.g>.5&&diffuseColor.b<uLose)discard;')};
    const rt=this.rt=new T.WebGLRenderTarget(256,384,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,colorSpace:T.NoColorSpace});
    {const s=new T.Scene();s.add(new T.Mesh(tg,new T.MeshBasicMaterial({map:lt,alphaTest:.42,side:T.DoubleSide,vertexColors:true})));const c=new T.OrthographicCamera(-.34,.34,1.02,0,-2,2);c.position.z=1;const o=ren.getClearAlpha(),oc=ren.getClearColor(new T.Color());ren.setClearColor(new T.Color().setRGB(.5,.8,.5,T.LinearSRGBColorSpace),0);ren.setRenderTarget(rt);ren.clear();ren.render(s,c);ren.setRenderTarget(null);ren.setClearColor(oc,o)}
    const fp=[],fn=[],fu=[],fc=[],fi=[];for(let i=0;i<3;i++){const a=i/3*Math.PI,x=Math.cos(a)*.34,z=Math.sin(a)*.34,k=i*4;fp.push(-x,0,-z,x,0,z,x,1.02,z,-x,1.02,-z);for(const s of[-1,1,1,-1])fn.push(x*s*1.4,.7,z*s*1.4);fu.push(0,0,1,0,1,1,0,1);fc.push(.8,1,1,.8,1,1,1.05,1,1,1.05,1,1);fi.push(k,k+1,k+2,k,k+2,k+3)}
    this.far=new T.InstancedMesh(geo(fp,fc,fi,fn,fu),mat(rt.texture,'farbirch',.26),A[7]);
    for(const m of[this.near,this.far]){m.count=0;m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);this.group.add(m)}this.grid=new Grid(lay.leafy);
    // --- листопад, лепестки, летний пух
    const n=A[9],ps=new Float32Array(n*3).map(()=>Math.random()),dg=new T.BufferGeometry();dg.setAttribute('position',new T.BufferAttribute(ps,3));this.du={uK:{value:0},uW:{value:new T.Vector3()},uPx:{value:1}};
    this.drift=new T.Points(dg,new T.ShaderMaterial({uniforms:{...U,...this.du},transparent:true,depthWrite:false,vertexShader:`uniform float uPx,uTime;uniform vec3 uW;uniform vec4 uSea;varying float f;varying vec3 c;varying vec2 k;void main(){vec3 B=vec3(28.,13.,28.);float h=fract(position.x*91.7);vec3 p=position*B+uW*(.7+.6*h);p.xz+=vec2(sin(uTime*(.9+h)+h*40.),cos(uTime*(.7+h)+h*90.))*.7;p=mod(p-cameraPosition+B*.5,B)-B*.5;f=(1.-smoothstep(8.,14.,length(p)));
        c=uSea.z*mix(vec3(.84,.46,.05),vec3(.72,.17,.05),step(.7,h))+uSea.x*vec3(.92,.86,.86)+uSea.y*vec3(.90,.88,.76)+uSea.w*vec3(.5,.35,.2);k=vec2(uTime*(1.5+h*2.)+h*50.,.25+.75*abs(sin(uTime*(2.+h)+h*30.)));vec4 v=viewMatrix*vec4(p+cameraPosition,1.);gl_Position=projectionMatrix*v;gl_PointSize=uPx*(uSea.z*.062+uSea.x*.026+uSea.y*.013+.004)*(.8+.5*h)/max(-v.z,.5);}`,
      fragmentShader:`uniform vec3 uSunCol,uHor,uZen;uniform float uK;varying float f;varying vec3 c;varying vec2 k;void main(){vec2 q=gl_PointCoord*2.-1.;float s=sin(k.x),o=cos(k.x);q=mat2(o,s,-s,o)*q;q.y/=k.y;float r=length(q*vec2(1.,1.7));float a=smoothstep(1.,.75,r)*f*uK;if(a<.02)discard;gl_FragColor=vec4(c*(uSunCol*.26+uZen*.4+uHor*.3),a);}`}));this.drift.frustumCulled=false;this.drift.renderOrder=9;this.group.add(this.drift)}
  refresh(x,z){const A=[],hf=this.hf;let near=0;this.grid.each(x,z,620,(o,d)=>{A.push([d,o]);if(d<45)near++});A.sort((a,b)=>a[0]-b[0]);let a=0,b=0;const na=this.near.instanceMatrix.count,nb=this.far.instanceMatrix.count;this.den=clamp(near/7);
    for(const[d,o]of A){M.compose(P.set(o.x,o.y,o.z),Q.setFromAxisAngle(Y,o.rot),S.set(o.s,o.s,o.s));if(a<na&&d<62)this.near.setMatrixAt(a++,M);else if(b<nb)this.far.setMatrixAt(b++,M);else break}
    this.near.count=a;this.far.count=b;this.near.instanceMatrix.needsUpdate=this.far.instanceMatrix.needsUpdate=true}
  update(dt,cam,sim,pl,px){const p=cam.position,w=U.uSea.value,W=sim.wind;if(pl)this.uP.value.copy(pl.pos);if(Math.hypot(p.x-this.last.x,p.z-this.last.z)>5){this.last.copy(p);this.refresh(p.x,p.z)}
    this.uLose.value=clamp(w.x*.22+w.z*.30+w.w*.97+(w.z*w.w)*.6);
    const k=clamp(Math.max(this.den*(w.z*1.0+w.x*.55),(w.y*.45+w.x*.15)*(1-U.uNight.value)*ss(620,480,p.y)))*(1-.7*sim.storm);this.du.uK.value+=(k-this.du.uK.value)*Math.min(1,dt*.8);this.drift.visible=this.du.uK.value>.02;this.du.uPx.value=px;const v=this.du.uW.value,f=w.z*.9+w.x*.5+w.y*.05+.05;v.x+=W.x*W.v*(.25+sim.storm)*dt;v.z+=W.z*W.v*(.25+sim.storm)*dt;v.y-=f*dt}
}
