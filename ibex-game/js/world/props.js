// Валуны, ели, корм, следы, частицы, снегопад, грифы.
import * as T from '../../vendor/three.module.js';
import {worldify,U,GLSL_SKY,GLSL_TSH} from './atmosphere.js';
import {GLSL_ROCK} from './terrain.js';
import {rng,clamp,ss} from '../util.js';import {big} from '../config.js';import {Flora} from './flora.js';import {Fauna} from './fauna.js';
const M=new T.Matrix4(),Qn=new T.Quaternion(),P=new T.Vector3(),S=new T.Vector3(),Y=new T.Vector3(0,1,0),N=new T.Vector3(),C=new T.Color();
const NOFLIP='vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;float faceDirection=1.;';
function boulder(seed,det=3){
  const g=new T.IcosahedronGeometry(1,det),p=g.attributes.position,r=rng(seed),pl=[...Array(9)].map(()=>[new T.Vector3(r()*2-1,r()*1.6-.5,r()*2-1).normalize(),.74+r()*.22]);
  for(let i=0;i<p.count;i++){P.fromBufferAttribute(p,i);const A=(P.x*P.x+P.z*P.z)**2+1e-6,B=P.y*P.y,s=Math.sqrt((-B+Math.sqrt(B*B+4*A))/(2*A));P.multiplyScalar(s);
    for(const[n,d]of pl){const q=P.dot(n);if(q>d)P.addScaledVector(n,(d-q)*.62)}
    const w=1+.05*Math.sin(P.x*7+seed)*Math.sin(P.z*6+seed*2)+.03*Math.sin(P.y*13+P.x*9);p.setXYZ(i,P.x*w,P.y*w,P.z*w)}
  // общие вершины: гладкие нормали поверх сколов
  const map=new Map(),ix=[],ps=[];for(let i=0;i<p.count;i++){const k=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>v.toFixed(4)).join();if(!map.has(k)){map.set(k,ps.length/3);ps.push(p.getX(i),p.getY(i),p.getZ(i))}ix.push(map.get(k))}
  const o=new T.BufferGeometry();o.setAttribute('position',new T.Float32BufferAttribute(ps,3));o.setIndex(ix);o.computeVertexNormals();return o;
}
function canvasTex(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
// Ель. Атлас: сверху еловая лапа (вид сверху, ось посередине), снизу та же ветвь сбоку со свисающими побегами, слева внизу полоска коры.
function branchTex(W=512){const r=rng(4),S=W/512;return canvasTex(W,W,(c,w,H)=>{
  const needle=(x,y,a,l,k)=>{const v=r(),g=clamp(k*.8+v*.28-.04);c.strokeStyle=`rgb(${19+g*60|0},${38+g*72|0},${29+g*42|0})`;c.lineWidth=(1.5+v*.9)*S;c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);c.stroke()};
  // побег: ось и хвоя под острым углом вперёд; от тёмной старой хвои у основания к светлому приросту на конце. Ось рисуется между двумя слоями хвои, чтобы хвоя её прикрывала
  const shoot=(x,y,a,L,k0,k1,wd)=>{const N=Math.max(3,L/(2.3*S)|0),bx=Math.cos(a),by=Math.sin(a),cv=(r()-.5)*.22;
    for(let pass=0;pass<2;pass++){if(pass){c.strokeStyle='rgb(46,38,29)';c.lineWidth=wd*S*.8;c.beginPath();c.moveTo(x,y);c.lineTo(x+bx*L*.8,y+by*L*.8);c.stroke()}
      for(let i=0;i<N;i++){const t=i/N,px=x+bx*L*t-by*cv*L*t*(1-t),py=y+by*L*t+bx*cv*L*t*(1-t),k=k0+(k1-k0)*t*t;if(pass==0&&r()<.4)continue;
        for(const s of[-1,1]){const ang=a+s*(.42+r()*.6)*(1-.3*t),l=(12+r()*9)*S*(1-.4*t*t);needle(px,py,ang,l,pass?k:k*.5)}}}};
  {const y0=128*S,Lm=496*S,x0=8*S,side=[];for(let x=20*S;x<Lm*.94;x+=(15+r()*9)*S)for(const s of[-1,1]){if(r()<.10)continue;const t=x/Lm;side.push([x,s,(1-t**1.9)*112*S*(.72+r()*.4)*Math.min(1,.28+t*3.4)])}
    for(const[x,s,L]of side){const a=s*(.80+r()*.30);shoot(x,y0,a,L,.18,.92,2.6);
      for(let j=0;j<3;j++){const u=.28+j*.22+r()*.08;if(L>44*S)shoot(x+Math.cos(a)*L*u,y0+Math.sin(a)*L*u,a+(j&1?-1:1)*(.55+r()*.3),L*(.46-.09*j),.30,1,1.8)}}
    shoot(x0,y0,0,Lm,.22,1,4)}
  {const y0=272*S,x0=44*S,Lm=462*S;
    for(let x=x0+6*S;x<x0+Lm*.97;x+=(9+r()*7)*S){const t=(x-x0)/Lm,L=(60+150*Math.sin(Math.min(1,t*1.25)*Math.PI*.62)**.8*(.55+r()*.5))*S*(1-.55*t**3),a=Math.PI/2+(r()-.5)*.5+.25*(t-.3);shoot(x,y0,a,L,.15,.95,2.2);
      for(let j=0;j<2;j++){const u=.25+j*.3+r()*.1;if(L>70*S)shoot(x+Math.cos(a)*L*u,y0+Math.sin(a)*L*u,a+(r()<.5?-1:1)*(.5+r()*.3),L*.36,.3,1,1.6)}}
    for(let x=x0;x<x0+Lm;x+=3.2*S)for(const s of[-1,1])needle(x,y0,s*(.6+r()*.5),(10+r()*8)*S,.55);
    c.strokeStyle='rgb(46,38,29)';c.lineWidth=4*S;c.beginPath();c.moveTo(x0-10*S,y0);c.lineTo(x0+Lm*.9,y0);c.stroke();for(let x=x0;x<x0+Lm;x+=4.5*S)for(const s of[-1,1])needle(x,y0,s*(.5+r()*.5),(9+r()*8)*S,.7)}
  {const x1=30*S,y0=262*S;c.fillStyle='rgb(64,56,49)';c.fillRect(0,y0,x1,H-y0);
    for(let i=0;i<260;i++){const x=r()*x1,y=y0+r()*(H-y0),l=(6+r()*22)*S,v=r();c.strokeStyle=v<.5?`rgba(34,29,25,${.35+r()*.4})`:`rgba(104,95,84,${.25+r()*.35})`;c.lineWidth=(.8+r()*1.6)*S;c.beginPath();c.moveTo(x,y);c.lineTo(x+(r()-.5)*3*S,y+l);c.stroke()}}})}
// Ель высотой 1: узкая крона тянь-шаньской ели. Ветви идут по спирали (ярусов-«тарелок» не видно), у земли свисают и загибаются кончиком вверх, к макушке тянутся вверх.
// У каждой ветви двускатная лапа вдоль хребта и «занавесь» свисающих побегов под ним. nb — число ветвей, seg — звеньев вдоль ветви.
function spruceGeo(nb=110,seg=3){const r=rng(8),p=[],n=[],u=[],c=[],ix=[];let k=0;
  const V=(x,y,z,nx,ny,nz,tu,tv,col)=>{p.push(x,y,z);const l=Math.hypot(nx,ny,nz)||1;n.push(nx/l,ny/l,nz/l);u.push(tu,tv);c.push(col,col,col);return k++};
  {const K=7,RS=[[-.03,.0185],[.12,.0150],[.45,.0092],[.80,.0040],[.985,.0012]];for(let j=0;j<RS.length;j++)for(let i=0;i<=K;i++){const a=i/K*6.2832;V(Math.cos(a)*RS[j][1],RS[j][0],Math.sin(a)*RS[j][1],Math.cos(a),.1,Math.sin(a),.004+.05*(i/K),.03+.44*(j/(RS.length-1)),j?.34:.70)}
    for(let j=0;j<RS.length-1;j++)for(let i=0;i<K;i++){const a=j*(K+1)+i,b=a+K+1;ix.push(a,b,a+1,a+1,b,b+1)}}
  for(let i=0;i<nb;i++){const t=((i+.5)/nb)**.92,y0=.085+t*.895+(r()-.5)*.012,az=i*2.39996+(r()-.5)*.5,dx=Math.cos(az),dz=Math.sin(az),tx=-dz,tz=dx;
    const l=(.172*(1-t)**.80*Math.min(1,.62+t*4.2)+.014)*(.80+r()*.42),dr=-.82+1.45*t**1.15+(r()-.5)*.16,curl=.62*(1-t)**1.2,wd=l*(.42+.12*r()),bright=.86+r()*.28,roll=(r()-.5)*.5,hang=l*(.50+.25*r())*(1-.55*t),tilt=(r()-.5)*.7;
    const sp=[];for(let s=0;s<=seg;s++){const q=s/seg,uu=.02+.98*q;sp.push([l*uu,y0+l*(dr*uu+curl*uu*uu),q])}
    const a0=k;for(const[rr,yy,q]of sp){const w=wd*(.62+.70*Math.sin(Math.min(1,q*1.15)*Math.PI*.6)),sag=w*.50,col=(.46+.54*q**.8)*bright,x=dx*rr,z=dz*rr,tu=.17+.83*q,rl=w*roll;
      V(x-tx*w,yy-sag-rl,z-tz*w,dx*.5-tx*.45,.72,dz*.5-tz*.45,tu,.5,col*.9);V(x,yy,z,dx*.45,.9,dz*.45,tu,.75,col);V(x+tx*w,yy-sag+rl,z+tz*w,dx*.5+tx*.45,.72,dz*.5+tz*.45,tu,1,col*.9)}
    for(let s=0;s<seg;s++){const a=a0+s*3,b=a+3;ix.push(a,b,a+1,a+1,b,b+1,a+1,b+1,a+2,a+2,b+1,b+2)}
    const b0=k,ox=tx*Math.sin(tilt),oz=tz*Math.sin(tilt),sgn=r()<.5?-1:1;for(const[rr,yy,q]of sp){const hg=hang*(.5+.65*Math.sin(Math.min(1,q*1.2)*Math.PI*.62)),col=(.42+.52*q**.8)*bright,x=dx*rr,z=dz*rr,tu=.09+.905*q;
      V(x,yy+hg*.06,z,dx*.75+tx*.3*sgn,.55,dz*.75+tz*.3*sgn,tu,.478,col);V(x+ox*hg+dx*hg*.10,yy-hg,z+oz*hg+dz*hg*.10,dx*.85+tx*.3*sgn,.25,dz*.85+tz*.3*sgn,tu,.022,col*.80)}
    for(let s=0;s<seg;s++){const a=b0+s*2,b=a+2;ix.push(a,b,a+1,a+1,b,b+1)}}
  for(let j=0;j<2;j++){const a=j*1.5708+.4,dx=Math.cos(a),dz=Math.sin(a),a0=k;for(let s=0;s<=2;s++){const q=s/2,y=.93+.085*q,w=.016*(1-.6*q);V(-dx*w,y,-dz*w,-dx*.4,.8,-dz*.4,.55+.45*q,.5,.9);V(0,y,0,0,1,0,.55+.45*q,.75,.95);V(dx*w,y,dz*w,dx*.4,.8,dz*.4,.55+.45*q,1,.9)}
    for(let s=0;s<2;s++){const a=a0+s*3,b=a+3;ix.push(a,b,a+1,a+1,b,b+1,a+1,b+1,a+2,a+2,b+1,b+2)}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(ix);return g}
function tuftGeo(blades,flowers,seed,W=.24){const r=rng(seed),p=[],c=[],ix=[];let k=0;
  for(let b=0;b<blades;b++){const a=r()*6.283,x=(r()-.5)*W,z=(r()-.5)*W,h=.55+r()*.45,l=.12+r()*.34,w=.014+r()*.012,tx=-Math.sin(a)*w,tz=Math.cos(a)*w,dx=Math.cos(a)*l,dz=Math.sin(a)*l,v=.8+r()*.4;
    for(const[t,ww]of[[0,1],[.55,.8],[1,.08]]){const X=x+dx*t*t,Z=z+dz*t*t,H=h*t*(1-.12*t);for(const s of[-1,1]){p.push(X+tx*s*ww,H,Z+tz*s*ww);const g=(.38+.62*t)*v;c.push(g,g,g)}}
    ix.push(k,k+1,k+3,k,k+3,k+2,k+2,k+3,k+5,k+2,k+5,k+4);k+=6}
  for(let f=0;f<flowers;f++){const x=(r()-.5)*.3,z=(r()-.5)*.3,h=.7+r()*.5,R=.045+r()*.03,col=[[2.6,2.3,.5],[2.3,2.2,2.3],[1.1,.7,2.4]][f%3];p.push(x,h+.015,z);c.push(2.4,1.7,.3);for(let i=0;i<6;i++){const a=i/6*6.283;p.push(x+Math.cos(a)*R,h+.02*(i%2),z+Math.sin(a)*R);c.push(...col)}for(let i=0;i<6;i++)ix.push(k,k+1+i,k+1+(i+1)%6);k+=7}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setAttribute('normal',new T.Float32BufferAttribute(p.map((_,i)=>i%3==1?1:0),3));g.setIndex(ix);return g}
class Grid{constructor(a,c=64){this.c=c;this.m=new Map();for(const o of a){const k=Math.floor(o.x/c)+','+Math.floor(o.z/c);(this.m.get(k)||this.m.set(k,[]).get(k)).push(o)}}
  each(x,z,R,f){const c=this.c;for(let i=Math.floor((x-R)/c);i<=Math.floor((x+R)/c);i++)for(let j=Math.floor((z-R)/c);j<=Math.floor((z+R)/c);j++){const L=this.m.get(i+','+j);if(L)for(const o of L){const d=Math.hypot(o.x-x,o.z-z);if(d<R)f(o,d)}}}}
export class Props{
  constructor(hf,lay,ter,ren,q,name){
    this.hf=hf;this.q=q;this.ter=ter;const G=this.group=new T.Group();this.last=new T.Vector3(1e9,0,0);
    // --- валуны
    this.gR=new Grid(lay.rocks);this.gT=new Grid(lay.trees);
    // карта леса: где стоят деревья. По ней земля под пологом темнее и без травы, от рощ ложатся тени, а издали лес виден и там, где сами ели уже не рисуются
    {const n=q.lod>1?2048:1024,f=new Float32Array(n*n),k=n/hf.size;const put=(t,rc)=>{const u=(t.x+hf.half)*k-.5,v=(t.z+hf.half)*k-.5,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,w=Math.PI*rc*rc*k*k*1.7;
        for(const[di,dj,ww]of[[0,0,(1-a)*(1-b)],[1,0,a*(1-b)],[0,1,(1-a)*b],[1,1,a*b]]){const I=i+di,J=j+dj;if(I>=0&&J>=0&&I<n&&J<n)f[J*n+I]+=w*ww}};
      for(const t of lay.trees)put(t,t.s*.19);for(const t of lay.leafy)put(t,t.s*.30);
      const d=new Uint8Array(n*n);for(let i=0;i<n*n;i++)d[i]=255*(1-Math.exp(-f[i]*3));
      const t=this.forest=new T.DataTexture(d,n,n,T.RedFormat,T.UnsignedByteType);t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;ter.uni.uForest.value=t;ter.uni.uTreeR.value=q.treeR}
    const rm=this.rockMat=worldify(new T.MeshStandardMaterial({roughness:.92}),{key:'rock',uniforms:ter.uni,head:GLSL_ROCK+'varying vec3 vNW;uniform sampler2D uMask;',compile:s=>{
      s.vertexShader='varying vec3 vNW;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\nvNW=normalize(mat3(instanceMatrix)*(normal/vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz))));\n#else\nvNW=normal;\n#endif');
      s.fragmentShader='varying vec3 vNW;\n'+s.fragmentShader.replace('varying vec3 vNW;uniform sampler2D uMask','uniform sampler2D uMask').replace('#include <color_fragment>',`vec3 wn=normalize(vNW),tn;vec3 rc=rockCol(vWP*1.6,wn,tn);
        float nz=texture2D(uNoise,vWP.xz/9.).r;rc=mix(rc,rc*vec3(.82,.84,.60)+vec3(.02,.022,.0),smoothstep(.55,.75,nz)*smoothstep(.1,.7,wn.y)*(1.-smoothstep(480.,640.,vWP.y)));  // лишайник
        float sm=texture2D(uMask,vWP.xz/uWorld+.5).b-.5;float sn=smoothstep(-.3,.6,(vWP.y-uSnow+sm*420.-60.)/150.)*smoothstep(.45,.80,wn.y+(nz-.5)*.4);
        rc=mix(rc,vec3(.88,.91,.95),sn);
        #ifdef USE_INSTANCING_COLOR
          rc*=vColor;
        #endif
        diffuseColor.rgb=rc;tn*=1.-sn;`)
        .replace('#include <normal_fragment_begin>','vec3 normal=normalize((viewMatrix*vec4(normalize(wn+(tn-wn*dot(tn,wn))*.9),0.)).xyz);vec3 nonPerturbedNormal=normal;float faceDirection=1.;').replace('#include <aomap_fragment>','reflectedLight.indirectDiffuse*=mix(.55,1.,smoothstep(-.6,.5,wn.y));')}});
    this.bg=[1,2,3].map(s=>boulder(s,q.lod>.8?4:3));
    this.rocks=this.bg.map(g=>{const m=new T.InstancedMesh(g,rm,Math.ceil(q.rocks/2));m.castShadow=q.shadow>0;m.receiveShadow=true;m.frustumCulled=false;m.count=0;m.instanceMatrix.setUsage(T.DynamicDrawUsage);G.add(m);return m});
    this.fall=new T.InstancedMesh(this.bg[1],rm,24);this.fall.count=0;this.fall.frustumCulled=false;this.fall.castShadow=q.shadow>0;G.add(this.fall);
    // --- ели
    const bt=branchTex(q.lod>1?512:384),tg=q.lod>1?spruceGeo(110,3):q.lod>.8?spruceGeo(82,2):spruceGeo(62,2);
    const tc=far=>s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float uTime;varying float vHt;varying vec3 vTi;').replace('#include <begin_vertex>','vec3 transformed=position;float ph_=instanceMatrix[3].x*.7+instanceMatrix[3].z*.4;{float hv_=fract(sin(dot(floor(instanceMatrix[3].xz*3.),vec2(12.9898,78.233)))*43758.5453),hw_=fract(hv_*7.31);vTi=mix(vec3(.90,1.,1.08),vec3(1.12,1.05,.86),hv_)*(.84+.32*hw_);}transformed.xz+=vec2(sin(uTime*1.1+ph_),cos(uTime*.9+ph_))*.012*position.y*position.y*(1.+uFog.w*3.)+sin(uTime*3.+position.y*30.+ph_)*.002*length(position.xz)*8.;vHt=position.y;').replace('varying vec3 vWP;','varying vec3 vWP;uniform vec4 uFog;');
      s.fragmentShader=(far?'#define FARTREE\n':'')+'varying float vHt;varying vec3 vTi;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        diffuseColor.rgb*=vTi*1.08;
        {float sn=smoothstep(uSnow-220.,uSnow-10.,vWP.y+texture2D(uNoise,vWP.xz/40.).r*90.);   // снег лежит подушками сверху лап, свисающая хвоя остаётся тёмной
        #ifdef FARTREE
          float sw=smoothstep(.44,.62,texture2D(uNoise,vec2((vWP.x+vWP.z)*.31,vWP.y*1.7)).r);
        #else
          float top=vMapUv.y>.5?1.-abs(vMapUv.y-.75)*4.:smoothstep(.34,.47,vMapUv.y)*.8,sw=smoothstep(.30,.62,top+(texture2D(uNoise,vWP.xz*.7+vWP.y*.3).r-.5)*.8)*step(.06,vMapUv.x);
          diffuseColor.a=max(diffuseColor.a,sn*smoothstep(.55,.85,sw)*step(.5,vMapUv.y)*smoothstep(1.,.90,vMapUv.x));
        #endif
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.90,.95)*mix(.72,1.,vColor.r),sn*sw*.92);}`).replace('#include <normal_fragment_begin>',NOFLIP)
        .replace('#include <aomap_fragment>','reflectedLight.directDiffuse+=diffuseColor.rgb*uSunCol*tsh_*(.030+.10*pow(max(dot(normalize(vWP-cameraPosition),uSun),0.),4.));')};
    const a2c=q.msaa>0;   // края хвои и листвы сглаживаются вместе с кадром, а не режутся по пикселям
    const tm=worldify(new T.MeshLambertMaterial({map:bt,alphaTest:.42,side:T.DoubleSide,vertexColors:true,alphaToCoverage:a2c}),{key:'spruce',compile:tc(false)});
    this.trees=new T.InstancedMesh(tg,tm,q.ntrees);this.trees.castShadow=q.shadow>0;this.trees.receiveShadow=false;this.trees.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:bt,alphaTest:.42,side:T.DoubleSide});
    // дальние ели: снимок ближней модели на скрещённых плоскостях
    const rt=new T.WebGLRenderTarget(192,384,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,colorSpace:T.NoColorSpace});
    {const s=new T.Scene(),m=new T.Mesh(tg,new T.MeshBasicMaterial({map:bt,alphaTest:.42,side:T.DoubleSide,vertexColors:true}));s.add(m);const c=new T.OrthographicCamera(-.25,.25,1,-.0,-2,2);c.position.z=1;const o=ren.getClearAlpha(),oc=ren.getClearColor(new T.Color());ren.setClearColor(0x16241a,0);ren.setRenderTarget(rt);ren.clear();ren.render(s,c);ren.setRenderTarget(null);ren.setClearColor(oc,o)}
    const fg=new T.BufferGeometry(),fp=[],fn=[],fu=[],fc=[],fi=[];for(let i=0;i<3;i++){const a=i/3*Math.PI,x=Math.cos(a)*.25,z=Math.sin(a)*.25,k=i*4;fp.push(-x,0,-z,x,0,z,x,1,z,-x,1,-z);for(const s of[-1,1,1,-1])fn.push(x*s*4.2,.62,z*s*4.2);fu.push(0,0,1,0,1,1,0,1);fc.push(.7,.7,.7,.7,.7,.7,1.1,1.1,1.1,1.1,1.1,1.1);fi.push(k,k+1,k+2,k,k+2,k+3)}
    for(const[n,a,s]of[['position',fp,3],['normal',fn,3],['uv',fu,2],['color',fc,3]])fg.setAttribute(n,new T.Float32BufferAttribute(a,s));fg.setIndex(fi);
    this.farT=new T.InstancedMesh(fg,worldify(new T.MeshLambertMaterial({map:rt.texture,alphaTest:.30,side:T.DoubleSide,vertexColors:true,alphaToCoverage:a2c}),{key:'farspruce',compile:tc(true)}),q.ftrees);
    for(const m of[this.trees,this.farT]){m.count=0;m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);G.add(m)}
    // --- трава, цветы, кусты, берёзы: js/world/flora.js; сурки и вьюрки: js/world/fauna.js
    this.flora=new Flora(hf,lay,ter,ren,q,name);G.add(this.flora.group);this.fauna=new Fauna(hf,lay);G.add(this.fauna.group);
    // --- сочный корм и солонцы
    const hm=worldify(new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}),{key:'herb',compile:s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float uTime;').replace('#include <begin_vertex>','vec3 transformed=position;transformed.x+=sin(uTime*2.+instanceMatrix[3].x*3.)*.05*position.y*position.y;');s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',NOFLIP).replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=(uSea.x*vec3(.16,.30,.06)+uSea.y*vec3(.15,.25,.06)+uSea.z*vec3(.27,.27,.08)+uSea.w*vec3(.24,.26,.11))*1.25;')}});
    this.herbs=new T.InstancedMesh(tuftGeo(16,4,6),hm,260);this.herbs.count=0;this.herbs.frustumCulled=false;this.herbs.receiveShadow=true;G.add(this.herbs);
    this.saltM=new T.InstancedMesh(this.bg[2],rm,24);this.saltM.count=0;this.saltM.frustumCulled=false;this.saltM.castShadow=q.shadow>0;G.add(this.saltM);
    this.tr=rng(77);this.fx=new Fx(q);this.fx.hf=hf;G.add(this.fx.group);this.birds=new Birds();G.add(this.birds.mesh);
  }
  setFood(sim){this.sim=sim;this.last.set(1e9,0,0);sim.salt.forEach((s,i)=>{for(let k=0;k<3;k++){const a=i*2+k*2.1,R=[.75,.42,.32][k],x=s.x+Math.cos(a)*(k?1.0:0),z=s.z+Math.sin(a)*(k?1.0:0);M.compose(P.set(x,this.hf.ground(x,z)+.05,z),Qn.setFromAxisAngle(Y,a),S.set(R,R*.85,R));this.saltM.setMatrixAt(i*3+k,M);this.saltM.setColorAt(i*3+k,C.setRGB(2.5,2.35,2.2))}});this.saltM.count=sim.salt.length*3;this.saltM.instanceMatrix.needsUpdate=true;if(this.saltM.instanceColor)this.saltM.instanceColor.needsUpdate=true}
  refresh(x,z){
    const q=this.q,R=90+q.rocks*.12,n=[0,0,0],mx=this.rocks[0].instanceMatrix.count;const L=[];
    this.gR.each(x,z,R*2,(o,d)=>{const f=d/(o.r*70+18);if(f<1)L.push([f,o])});L.sort((a,b)=>a[0]-b[0]);
    for(const[f,o]of L){const k=n[o.v]++;if(k>=mx)continue;const s=o.r*(1-ss(.85,1,f)*.9);M.compose(P.set(o.x,o.y,o.z),Qn.setFromAxisAngle(Y,o.rot),S.set(s,o.h*s/o.r,s));this.rocks[o.v].setMatrixAt(k,M)}
    this.rocks.forEach((m,i)=>{m.count=Math.min(n[i],mx);m.instanceMatrix.needsUpdate=true});
    // ели: ближние целиком, дальше — снимки на скрещённых плоскостях. Когда их больше, чем можно рисовать, лес редеет с расстоянием равномерно (у каждой ели свой постоянный номер q), а не обрывается кольцом
    const A=[],na=this.trees.instanceMatrix.count,nb=this.farT.instanceMatrix.count,take=pc=>{A.length=0;this.gT.each(x,z,q.treeR,(o,d)=>{const p=d<75?d*.3:d*(1+2.4*o.q);if(p<pc)A.push([p,o,d])})};
    take(this.pc||1e9);if(A.length<na+nb&&this.pc<1e9)take(1e9);A.sort((a,b)=>a[0]-b[0]);let a=0,b=0;
    this.pc=A.length>na+nb?A[na+nb-1][0]*1.25:1e9;
    for(const[p,o,d]of A){if(a>=na&&b>=nb)break;M.compose(P.set(o.x,o.y,o.z),Qn.setFromAxisAngle(Y,o.rot),S.set(o.s,o.s,o.s));if(a<na&&d<75)this.trees.setMatrixAt(a++,M);else if(b<nb)this.farT.setMatrixAt(b++,M)}
    this.trees.count=a;this.farT.count=b;this.trees.instanceMatrix.needsUpdate=this.farT.instanceMatrix.needsUpdate=true;
  }
  food(x,z){if(!this.sim)return;let n=0;for(const f of this.sim.food){if(n>248)break;if(f.amt<.1||Math.hypot(f.x-x,f.z-z)>70)continue;const r=rng(f.x*13|0);for(let i=0;i<12;i++){const a=r()*6.283,d=Math.sqrt(r())*1.25,px=f.x+Math.cos(a)*d,pz=f.z+Math.sin(a)*d,s=(.34+r()*.22)*(.25+.75*f.amt);M.compose(P.set(px,this.hf.ground(px,pz)-.02,pz),Qn.setFromAxisAngle(Y,a*3),S.set(s,s,s));this.herbs.setMatrixAt(n++,M)}}
    this.herbs.count=n;this.herbs.instanceMatrix.needsUpdate=true}
  update(dt,cam,sim,pl){
    const p=cam.position;if(Math.hypot(p.x-this.last.x,p.z-this.last.z)>5){this.last.copy(p);this.refresh(p.x,p.z)}
    if((this.ft=(this.ft||0)-dt)<0){this.ft=.35;this.food(p.x,p.z)}
    this.flora.update(dt,cam,sim,pl,this.fx.su.uPx.value);this.fauna.update(dt,sim,p);
    let n=0;for(const k of sim.rocksFall){if(n>=24)break;M.compose(P.set(k.x,k.y,k.z),Qn.setFromAxisAngle(N.set(k.v.z,.2,-k.v.x).normalize(),k.spin+k.s),S.set(k.r,k.r*.9,k.r));this.fall.setMatrixAt(n++,M)}this.fall.count=n;this.fall.instanceMatrix.needsUpdate=true;
    this.fx.update(dt,cam,sim);this.birds.update(dt,sim,p);
  }
}
// ---------- частицы и следы ----------
class Fx{
  constructor(q){this.group=new T.Group();const n=this.n=q.shells?420:200;this.p=[...Array(n)].map(()=>({l:0}));this.i=0;
    const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);
    this.a=new T.InstancedBufferAttribute(new Float32Array(n*4),4).setUsage(T.DynamicDrawUsage);this.b=new T.InstancedBufferAttribute(new Float32Array(n*4),4).setUsage(T.DynamicDrawUsage);g.setAttribute('a',this.a);g.setAttribute('b',this.b);
    const sm=new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,vertexShader:`attribute vec4 a,b;varying vec2 q;varying vec4 c;varying vec3 vWP;void main(){q=position.xy;c=b;vWP=a.xyz;vec4 v=viewMatrix*vec4(a.xyz,1.);v.xy+=position.xy*a.w;gl_Position=projectionMatrix*v;}`,
      fragmentShader:`varying vec2 q;varying vec4 c;varying vec3 vWP;${GLSL_SKY}${GLSL_TSH}void main(){float r=length(q);float n=texture2D(uNoise,q*.22+c.xy*3.+vWP.xz*.05).r;float al=c.a*smoothstep(1.,.15,r+(n-.5)*.7);if(al<.01)discard;float bk=pow(max(dot(normalize(vWP-cameraPosition),uSun),0.),5.);vec3 l=uSunCol*terrainShadow(vWP)*(.22+bk*.7)+uZen*.35+uHor*.35;gl_FragColor=vec4(aerial(c.rgb*l,vWP),al);}`});
    this.m=new T.Mesh(g,sm);this.m.frustumCulled=false;this.m.renderOrder=8;this.group.add(this.m);
    // следы
    this.pn=q.shells?320:140;this.pi=0;const pt=canvasTex(128,64,(c)=>{c.clearRect(0,0,128,64);c.fillStyle='#fff';c.filter='blur(1.5px)';for(const s of[-1,1]){c.save();c.translate(32+s*8,32);c.rotate(s*.10);c.beginPath();c.ellipse(0,0,6.5,19,0,0,7);c.fill();c.restore()}c.beginPath();c.ellipse(96,40,14,11,0,0,7);c.fill();for(let i=0;i<4;i++){const a=-2.55+i*.65;c.beginPath();c.ellipse(96+Math.cos(a)*19,38+Math.sin(a)*20,5.5,7.5,a+1.57,0,7);c.fill()}});pt.colorSpace=T.NoColorSpace;
    const pg=new T.PlaneGeometry(1,1);pg.rotateX(-Math.PI/2);this.pa=new T.InstancedBufferAttribute(new Float32Array(this.pn*3),3);pg.setAttribute('k',this.pa);
    this.pm=new T.InstancedMesh(pg,new T.ShaderMaterial({uniforms:{...U,t:{value:pt}},transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,
      vertexShader:'attribute vec3 k;varying vec2 u;varying vec3 q;varying vec3 vWP;void main(){u=uv;q=k;vec4 w=instanceMatrix*vec4(position,1.);vWP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader:`uniform sampler2D t;varying vec2 u;varying vec3 q;varying vec3 vWP;${GLSL_SKY}void main(){float a;vec3 c;if(q.x>2.5){vec2 p=u*2.-1.;float n=texture2D(uNoise,vWP.xz*.9+q.y*.37).r,n2=texture2D(uNoise,vWP.xz*3.1+q.y).r;a=smoothstep(.0,.22,.62+(n-.5)*.9+(n2-.5)*.35-length(p))*.92*q.z*smoothstep(0.,1.2,uTime-q.y+.25);if(a<.01)discard;
          float wet=1.-smoothstep(6.,45.,uTime-q.y);c=mix(vec3(.030,.005,.005),vec3(.085,.007,.007),wet)*(uSunCol*.45+uZen*.5+uHor*.25);gl_FragColor=vec4(aerial(c,vWP),a);return;}
        if(q.x>1.5)a=smoothstep(1.,.0,length(u*2.-1.))*.55;else a=texture2D(t,vec2((u.x+q.x)*.5,u.y)).a;a*=q.z*(q.x>1.5?1.:1.-smoothstep(60.,90.,uTime-q.y));if(a<.01)discard;c=q.x>1.5?vec3(.0):uZen*.30+uHor*.10;gl_FragColor=vec4(aerial(c,vWP),a);}`}),this.pn+16+(this.bn=q.shells?72:36));this.bi=0; // после следов и теней — пятна крови: они не тают, старые сменяются новыми
    this.pa=new T.InstancedBufferAttribute(new Float32Array((this.pn+16+this.bn)*3),3);pg.setAttribute('k',this.pa);M.makeScale(0,0,0);for(let i=0;i<this.pn+16+this.bn;i++)this.pm.setMatrixAt(i,M);this.pm.frustumCulled=false;this.pm.renderOrder=3;this.group.add(this.pm);
    // снегопад
    const sn=this.sn=q.shells?1800:800,ps=new Float32Array(sn*3).map(()=>Math.random());const sg=new T.BufferGeometry();sg.setAttribute('position',new T.BufferAttribute(ps,3));this.su={uK:{value:0},uW:{value:new T.Vector3()},uPx:{value:1}};
    this.snow=new T.Points(sg,new T.ShaderMaterial({uniforms:{...U,...this.su},transparent:true,depthWrite:false,vertexShader:`uniform float uPx;uniform vec3 uW;varying float f;void main(){vec3 B=vec3(26.,16.,26.);vec3 p=position*B+uW+vec3(sin(position.y*40.+uW.y),0.,cos(position.x*40.+uW.y))*.4;p=mod(p-cameraPosition+B*.5,B)-B*.5;f=1.-smoothstep(8.,13.,length(p));vec4 v=viewMatrix*vec4(p+cameraPosition,1.);gl_Position=projectionMatrix*v;gl_PointSize=uPx*(.018+.02*fract(position.x*91.))/max(-v.z,.4);}`,fragmentShader:`uniform vec3 uSunCol,uHor;uniform float uK;varying float f;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(uHor*.8+uSunCol*.18,smoothstep(1.,.3,r)*f*uK);}`}));this.snow.frustumCulled=false;this.snow.renderOrder=9;this.group.add(this.snow);
  }
  puff(x,y,z,o){const p=this.p[this.i=(this.i+1)%this.n];Object.assign(p,{x,y,z,vx:0,vy:.6,vz:0,s:.12,gs:.5,l:.8,L:.8,a:.5,g:1.2,c:[.9,.93,1]},o);p.L=p.l}
  burst(x,y,z,surf,k=1,vx=0,vz=0){const sn=surf=='snow',st=surf=='rock',n=Math.ceil((sn?6:3)*k);const c=sn?[.95,.97,1]:surf=='grass'?[.30,.26,.17]:[.52,.48,.43];
    for(let i=0;i<n;i++){const a=Math.random()*6.28,v=(.3+Math.random()*1.3)*Math.min(k,2);this.puff(x+Math.cos(a)*.08,y+.04,z+Math.sin(a)*.08,{vx:Math.cos(a)*v-vx*.10,vz:Math.sin(a)*v-vz*.10,vy:.4+Math.random()*1.5*Math.min(k,1.8),s:.06+Math.random()*.07,gs:sn?.55:.7,l:.5+Math.random()*.7,a:(sn?.5:st?.14:.26)*Math.min(1,k),g:sn?2.6:1.0,c})}
    if(sn||surf=='scree')for(let i=0;i<n;i++){const a=Math.random()*6.28,v=1+Math.random()*2.5;this.puff(x,y+.05,z,{vx:Math.cos(a)*v*.5+vx*.25,vz:Math.sin(a)*v*.5+vz*.25,vy:1+Math.random()*2.6*Math.min(k,1.6),s:.014+Math.random()*.02,gs:0,l:.7,a:.95,g:9,c:sn?c:[.3,.28,.26]})}}
  print(x,y,z,n,yaw,cat,size,al){const i=this.pi=(this.pi+1)%this.pn;this.dec(i,x,y,z,n,yaw,size,size,cat?1:0,al)}
  dec(i,x,y,z,n,yaw,sx,sz,k,al){Qn.setFromUnitVectors(Y,N.set(n.x,n.y,n.z)).multiply(_q.setFromAxisAngle(Y,yaw));M.compose(P.set(x+n.x*.018,y+n.y*.018,z+n.z*.018),Qn,S.set(sx,1,sz));this.pm.setMatrixAt(i,M);this.pa.setXYZ(i,k,U.uTime.value,al);this.pm.instanceMatrix.needsUpdate=this.pa.needsUpdate=true}
  // кровь: лужа под тушей и брызги вокруг, пока едят; пятна остаются на земле
  blood(a,n=0,k=0){const hf=this.hf,p=a.pos,s=big(a);if(!hf)return;const put=(x,z,sz)=>{const y=hf.height(x,z),nn=hf.normal(x,z,.35),i=this.pn+16+(this.bi=(this.bi+1)%this.bn);this.dec(i,x,y,z,nn,Math.random()*6.283,sz,sz*(.7+Math.random()*.6),3,.75+Math.random()*.25)};
    if(!a.pool||Math.hypot(a.pool.x-p.x,a.pool.z-p.z)>.8){a.pool={x:p.x,z:p.z,n:0}}if(a.pool.n<3){a.pool.n++;put(p.x+(Math.random()-.5)*.3*s,p.z+(Math.random()-.5)*.3*s,(.55+a.pool.n*.28)*s)}
    const m=1+(n>0?1+(Math.random()*2|0):0);for(let i=0;i<m;i++){const t=Math.random()*6.283,d=(.5+Math.random()*1.3)*s;put(p.x+Math.cos(t)*d,p.z+Math.sin(t)*d,.10+Math.random()*.26)}
    for(let i=0;i<(n?4:2);i++){const t=Math.random()*6.283,v=.5+Math.random()*1.4;this.puff(p.x,p.y+.28*s,p.z,{vx:Math.cos(t)*v,vz:Math.sin(t)*v,vy:1.2+Math.random()*1.6,s:.022+Math.random()*.02,gs:0,l:.6,a:.9,g:9,c:[.12,.008,.008]})}}
  blob(j,a,k){if(j>15)return;a?this.dec(this.pn+j,a.pos.x,k.y,a.pos.z,a.n,a.yaw,.95*a.scale,1.75*a.scale,2,k.a):(M.makeScale(0,0,0),this.pm.setMatrixAt(this.pn+j,M))}
  update(dt,cam,sim){let n=0;const w=sim.wind;for(const p of this.p){if(p.l<=0)continue;p.l-=dt;p.vy-=p.g*dt;const d=Math.exp(-dt*(p.gs?1.6:.2));p.vx=p.vx*d+(p.gs?w.x*w.v*.25*dt:0);p.vz=p.vz*d+(p.gs?w.z*w.v*.25*dt:0);p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;const t=1-p.l/p.L;this.a.setXYZW(n,p.x,p.y,p.z,p.s+p.gs*t);this.b.setXYZW(n,p.c[0],p.c[1],p.c[2],p.a*(1-t)*Math.min(1,t*8+.3));n++}
    this.m.geometry.instanceCount=n;this.a.needsUpdate=this.b.needsUpdate=true;this.m.visible=n>0;
    const st=sim.storm,k=Math.max(st*.95,ss(40,300,cam.position.y-U.uSnow.value)*.35,U.uSea.value.w*ss(.40,.75,.5+.5*Math.sin(sim.time*.021+sim.seed))*.6);this.su.uK.value=k;this.snow.visible=k>.02;const v=this.su.uW.value;v.x+=w.x*w.v*(.4+st)*dt;v.z+=w.z*w.v*(.4+st)*dt;v.y-=(1.2+st*2)*dt}
}
const _q=new T.Quaternion();
class Birds{ // бородачи и грифы кружат над стадами, а потом — над добычей
  constructor(){const p=[],ix=[];const v=(...a)=>p.push(...a)/3-1;
    const b=[v(0,0,.62),v(.10,0,.2),v(0,.07,.1),v(-.10,0,.2),v(0,-.08,.1),v(.05,0,-.4),v(-.05,0,-.4),v(.18,0,-.80),v(-.18,0,-.80)];ix.push(0,1,2,0,2,3,0,3,4,0,4,1,1,5,2,2,5,6,2,6,3,1,4,5,3,6,4,4,6,5,5,7,8,5,8,6);
    for(const s of[-1,1]){const a=v(s*.06,.02,.28),c=v(s*.06,.02,-.16),d=v(s*.72,.07,.34),e=v(s*.70,.07,-.18),f=v(s*1.2,.1,.18),g=v(s*1.12,.1,-.20);ix.push(a,c,d,d,c,e,d,e,f,f,e,g);for(let i=0;i<5;i++){const o=.16-i*.08,t=v(s*(1.62-i*.07),.16,.02-i*.13),q=v(s*1.18,.1,o),r=v(s*1.16,.1,o-.055);ix.push(q,r,t)}}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();
    const m=worldify(new T.MeshLambertMaterial({color:0x2a211a,side:T.DoubleSide}),{key:'bird',compile:s=>{s.vertexShader='uniform float uTime;\n'+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=position;{float i=instanceMatrix[3].w;float ph=float(gl_InstanceID)*2.1;float f=max(0.,sin(uTime*.35+ph)-.72)*3.5;transformed.y+=abs(position.x)*abs(position.x)*.34*(sin(uTime*7.+ph)*f+.22);}')}});
    this.mesh=new T.InstancedMesh(g,m,5);this.mesh.frustumCulled=false;this.b=[...Array(5)].map((_,i)=>({a:i*1.3,r:26+i*9,h:55+i*11,x:0,z:0,s:.15+i*.012}))}
  update(dt,sim,p){const c=sim.animals.find(a=>a.dead&&a.kind=='ibex'&&!a.player);this.b.forEach((b,i)=>{b.a+=dt*b.s*(i&1?1:-1);const h=sim.herds[i%Math.max(1,sim.herds.length)],t=c&&i<4?c.pos:h&&h.c||p;if(!b.y){b.x=t.x;b.z=t.z}b.x+=(t.x-b.x)*dt*.06;b.z+=(t.z-b.z)*dt*.06;const x=b.x+Math.cos(b.a)*b.r,z=b.z+Math.sin(b.a)*b.r,g=sim.hf.base(x,z)+(c?.55:1)*b.h;b.y=b.y?b.y+(g-b.y)*dt*.4:g;const d=i&1?1:-1;_q.setFromEuler(E.set(0,-b.a+(d>0?0:Math.PI),d*-.32,'YXZ'));M.compose(P.set(x,b.y,z),_q,S.set(.95,.95,.95));this.mesh.setMatrixAt(i,M)});this.mesh.instanceMatrix.needsUpdate=true}
}
const E=new T.Euler();
