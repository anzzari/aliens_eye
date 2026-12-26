// Валуны, ели, трава, корм, следы, частицы, снегопад, грифы.
import * as T from '../../vendor/three.module.js';
import {worldify,U,GLSL_SKY,GLSL_TSH} from './atmosphere.js';
import {GLSL_ROCK} from './terrain.js';
import {rng,clamp,ss} from '../util.js';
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
function branchTex(){const r=rng(4);return canvasTex(256,256,(c,w,h)=>{
  const needle=(x,y,a,l)=>{const v=r();c.strokeStyle=`rgb(${22+v*34|0},${44+v*42|0},${24+v*20|0})`;c.lineWidth=1.5;c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);c.stroke()};
  const twig=(x,y,a,L)=>{c.strokeStyle='#3d2f22';c.lineWidth=2;c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a)*L,y+Math.sin(a)*L);c.stroke();for(let t=0;t<L;t+=1.5)for(const s of[-1,1,-.5,.5])needle(x+Math.cos(a)*t,y+Math.sin(a)*t,a+s*(.75+r()*.35),9+r()*6)};
  twig(6,128,0,238);for(let x=18;x<225;x+=11)for(const s of[-1,1]){const L=(1-(x/256)**1.6)*108*(.75+r()*.35)*Math.min(1,.35+x/70);twig(x,128,s*(.80+r()*.25),L)}})}
function spruceGeo(){const r=rng(8),p=[],n=[],u=[],c=[],ix=[];let k=0;
  const q=(a,b,cc,d,nn,uv,col)=>{for(const v of[a,b,cc,d])p.push(...v);for(let i=0;i<4;i++){n.push(...nn[i]);c.push(col,col,col)}u.push(...uv);ix.push(k,k+1,k+2,k,k+2,k+3);k+=4};
  for(let i=0;i<6;i++){const a=i/6*6.283,b=(i+1)/6*6.283,R=.017;q([Math.cos(a)*R,-.03,Math.sin(a)*R],[Math.cos(b)*R,-.03,Math.sin(b)*R],[0,.9,0],[0,.9,0],[a,b,b,a].map(t=>[Math.cos(t),0,Math.sin(t)]),[.02,.49,.02,.51,.05,.51,.05,.49],.75)}
  const W=19;for(let w=0;w<W;w++){const t=w/(W-1),y=.10+t*.86,L=(.235*(1-t)**.82+.022)*(.85+r()*.3),m=t>.85?4:6,o=r()*6;
    for(let i=0;i<m;i++){const a=o+i/m*6.283+r()*.35,dx=Math.cos(a),dz=Math.sin(a),l=L*(.8+r()*.35),dr=-.10-.30*(1-t)+t*.55,wd=l*.52,tx=-dz,tz=dx,x1=dx*l,z1=dz*l,y1=y+l*dr,xm=x1*.5,zm=z1*.5,ym=y+l*dr*.30;
      const no=[dx*.6,.75,dz*.6],ni=[dx*.2,.9,dz*.2],sg=wd*.28;
      for(const s of[1,-1]){ // полотно ветви с «провисом» по краям
        q([0,y,0],[xm,ym,zm],[xm+tx*wd*s,ym-sg,zm+tz*wd*s],[tx*wd*s*.7,y-sg,tz*wd*s*.7],[ni,no,no,ni],[0,.5,.5,.5,.5,.5+.5*s,0,.5+.5*s],.55+.35*t);
        q([xm,ym,zm],[x1,y1,z1],[x1+tx*wd*s,y1-sg,z1+tz*wd*s],[xm+tx*wd*s,ym-sg,zm+tz*wd*s],[no,no,no,no],[.5,.5,1,.5,1,.5+.5*s,.5,.5+.5*s],.95)}}}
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
  constructor(hf,lay,ter,ren,q){
    this.hf=hf;this.q=q;this.ter=ter;const G=this.group=new T.Group();this.last=new T.Vector3(1e9,0,0);
    // --- валуны
    this.gR=new Grid(lay.rocks);this.gT=new Grid(lay.trees);
    const rm=this.rockMat=worldify(new T.MeshStandardMaterial({roughness:.92}),{key:'rock',uniforms:ter.uni,head:GLSL_ROCK+'varying vec3 vNW;uniform float uSnow;uniform sampler2D uMask;',compile:s=>{
      s.vertexShader='varying vec3 vNW;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\nvNW=normalize(mat3(instanceMatrix)*(normal/vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz))));\n#else\nvNW=normal;\n#endif');
      s.fragmentShader='varying vec3 vNW;\n'+s.fragmentShader.replace('varying vec3 vNW;uniform float uSnow','uniform float uSnow').replace('#include <color_fragment>',`vec3 wn=normalize(vNW),tn;vec3 rc=rockCol(vWP*1.6,wn,tn);
        float nz=texture2D(uNoise,vWP.xz/9.).r;rc=mix(rc,rc*vec3(.82,.84,.60)+vec3(.02,.022,.0),smoothstep(.55,.75,nz)*smoothstep(.1,.7,wn.y)*(1.-smoothstep(380.,520.,vWP.y)));  // лишайник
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
    const bt=branchTex(),tg=spruceGeo();
    const tc=(s)=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float uTime;varying float vHt;').replace('#include <begin_vertex>','vec3 transformed=position;float ph_=instanceMatrix[3].x*.7+instanceMatrix[3].z*.4;transformed.xz+=vec2(sin(uTime*1.1+ph_),cos(uTime*.9+ph_))*.012*position.y*position.y*(1.+uFog.w*3.)+sin(uTime*3.+position.y*30.+ph_)*.002*length(position.xz)*8.;vHt=position.y;').replace('varying vec3 vWP;','varying vec3 vWP;uniform vec4 uFog;');
      s.fragmentShader='varying float vHt;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        {float sn=smoothstep(180.,390.,vWP.y+texture2D(uNoise,vWP.xz/40.).r*90.);float up=texture2D(uNoise,vWP.xy*.9+vWP.z*.7).r;diffuseColor.rgb=mix(diffuseColor.rgb*1.15,vec3(.86,.90,.95),sn*smoothstep(.42,.62,up)*.85);}`).replace('#include <normal_fragment_begin>',NOFLIP)
        .replace('#include <aomap_fragment>','reflectedLight.directDiffuse+=diffuseColor.rgb*uSunCol*tsh_*.10*pow(max(dot(normalize(vWP-cameraPosition),uSun),0.),4.);')};
    const tm=worldify(new T.MeshLambertMaterial({map:bt,alphaTest:.42,side:T.DoubleSide,vertexColors:true}),{key:'spruce',compile:tc});
    this.trees=new T.InstancedMesh(tg,tm,Math.min(140,q.trees));this.trees.castShadow=q.shadow>0;this.trees.receiveShadow=false;this.trees.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:bt,alphaTest:.42,side:T.DoubleSide});
    // дальние ели: снимок ближней модели на скрещённых плоскостях
    const rt=new T.WebGLRenderTarget(192,384,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,colorSpace:T.NoColorSpace});
    {const s=new T.Scene(),m=new T.Mesh(tg,new T.MeshBasicMaterial({map:bt,alphaTest:.42,side:T.DoubleSide,vertexColors:true}));s.add(m);const c=new T.OrthographicCamera(-.25,.25,1,-.0,-2,2);c.position.z=1;const o=ren.getClearAlpha(),oc=ren.getClearColor(new T.Color());ren.setClearColor(0x16241a,0);ren.setRenderTarget(rt);ren.clear();ren.render(s,c);ren.setRenderTarget(null);ren.setClearColor(oc,o)}
    const fg=new T.BufferGeometry(),fp=[],fn=[],fu=[],fc=[],fi=[];for(let i=0;i<3;i++){const a=i/3*Math.PI,x=Math.cos(a)*.25,z=Math.sin(a)*.25,k=i*4;fp.push(-x,0,-z,x,0,z,x,1,z,-x,1,-z);for(const s of[-1,1,1,-1])fn.push(x*s*1.6,.75,z*s*1.6);fu.push(0,0,1,0,1,1,0,1);fc.push(.7,.7,.7,.7,.7,.7,1.1,1.1,1.1,1.1,1.1,1.1);fi.push(k,k+1,k+2,k,k+2,k+3)}
    for(const[n,a,s]of[['position',fp,3],['normal',fn,3],['uv',fu,2],['color',fc,3]])fg.setAttribute(n,new T.Float32BufferAttribute(a,s));fg.setIndex(fi);
    this.farT=new T.InstancedMesh(fg,worldify(new T.MeshLambertMaterial({map:rt.texture,alphaTest:.30,side:T.DoubleSide,vertexColors:true}),{key:'farspruce',compile:tc}),q.trees*3);
    for(const m of[this.trees,this.farT]){m.count=0;m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);G.add(m)}
    // --- трава на GPU: плитка вокруг камеры
    if(q.grass){const b=tuftGeo(q.grass>5000?11:9,0,3,.62),g=new T.InstancedBufferGeometry();for(const k in b.attributes)g.setAttribute(k,b.attributes[k]);g.setIndex(b.index);const r=rng(2),a=new Float32Array(q.grass*4);for(let i=0;i<q.grass;i++)a.set([r(),r(),.6+r()*.7,r()],i*4);g.setAttribute('aG',new T.InstancedBufferAttribute(a,4));g.instanceCount=q.grass;
      this.uR={value:clamp(Math.sqrt(q.grass)*.24,11,26)};this.uP={value:new T.Vector3()};
      const m=worldify(new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}),{key:'grass',uniforms:{...ter.uni,uR:this.uR,uP:this.uP},compile:s=>{
        s.vertexShader='attribute vec4 aG;uniform sampler2D uN,uMask;uniform float uR,uSnow,uWorld,uTime;uniform vec3 uP;uniform vec4 uFog;varying vec3 vGt;\n'+ter.VH+s.vertexShader.replace('#include <begin_vertex>',`
          vec2 w_=aG.xy*2.*uR;w_=uCam.xz+mod(w_-uCam.xz+uR,2.*uR)-uR;float h_=GH(w_);vec2 wu_=w_/uWorld+.5;vec4 nm_=textureLod(uN,wu_,0.);vec3 n_;n_.xz=nm_.rg*2.-1.;n_.y=sqrt(max(1.-dot(n_.xz,n_.xz),.0));
          float m_=textureLod(uMask,wu_,0.).b-.5;float gr_=smoothstep(.70,.83,n_.y+m_*.16)*(1.-smoothstep(430.,640.,h_+m_*260.));float sn_=smoothstep(-.5,.5,(h_-uSnow+m_*420.-n_.z*70.)/150.);
          gr_*=1.-smoothstep(.25,.6,sn_);float e_=1.-smoothstep(.72,1.,distance(w_,uCam.xz)/uR);float s_=aG.z*smoothstep(.25+aG.w*.4,.75+aG.w*.25,gr_)*e_*.29;
          float a_=aG.w*6.283;vec3 l_=position*vec3(s_*1.5,s_,s_*1.5);l_.xz=mat2(cos(a_),sin(a_),-sin(a_),cos(a_))*l_.xz;
          float wn_=sin(uTime*1.7+w_.x*.35+w_.y*.2)+.5*sin(uTime*4.3+w_.x*1.3);l_.xz+=vec2(.8,.6)*wn_*.10*position.y*position.y*s_*(1.+uFog.w*4.);
          vec2 pd_=w_-uP.xz;float pl_=length(pd_);l_.xz+=pd_/max(pl_,.1)*(1.-smoothstep(.1,.75,pl_))*.22*position.y;l_.y*=1.-.65*(1.-smoothstep(.1,.6,pl_));
          vec3 transformed=vec3(w_.x,h_-.03,w_.y)+l_;vGt=mix(vec3(.13,.17,.055),vec3(.33,.28,.11),clamp(m_+.35+aG.w*.45+h_/1400.,0.,1.));vNormal=normalize((viewMatrix*vec4(n_+vec3(0.,.4,0.),0.)).xyz);`);
        s.fragmentShader='varying vec3 vGt;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=vGt*1.15;').replace('#include <normal_fragment_begin>',NOFLIP).replace('#include <aomap_fragment>','reflectedLight.directDiffuse+=diffuseColor.rgb*uSunCol*tsh_*.22*pow(max(dot(normalize(vWP-cameraPosition),uSun),0.),3.);')}});
      this.grass=new T.Mesh(g,m);this.grass.frustumCulled=false;this.grass.receiveShadow=true;G.add(this.grass)}
    // --- сочный корм и солонцы
    const hm=worldify(new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}),{key:'herb',compile:s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float uTime;').replace('#include <begin_vertex>','vec3 transformed=position;transformed.x+=sin(uTime*2.+instanceMatrix[3].x*3.)*.05*position.y*position.y;');s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',NOFLIP).replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=vec3(.16,.25,.07)*1.25;')}});
    this.herbs=new T.InstancedMesh(tuftGeo(16,4,6),hm,260);this.herbs.count=0;this.herbs.frustumCulled=false;this.herbs.receiveShadow=true;G.add(this.herbs);
    this.saltM=new T.InstancedMesh(this.bg[2],rm,24);this.saltM.count=0;this.saltM.frustumCulled=false;this.saltM.castShadow=q.shadow>0;G.add(this.saltM);
    this.tr=rng(77);this.fx=new Fx(q);G.add(this.fx.group);this.birds=new Birds();G.add(this.birds.mesh);
  }
  setFood(sim){this.sim=sim;this.last.set(1e9,0,0);sim.salt.forEach((s,i)=>{for(let k=0;k<3;k++){const a=i*2+k*2.1,R=[.75,.42,.32][k],x=s.x+Math.cos(a)*(k?1.0:0),z=s.z+Math.sin(a)*(k?1.0:0);M.compose(P.set(x,this.hf.ground(x,z)+.05,z),Qn.setFromAxisAngle(Y,a),S.set(R,R*.85,R));this.saltM.setMatrixAt(i*3+k,M);this.saltM.setColorAt(i*3+k,C.setRGB(2.5,2.35,2.2))}});this.saltM.count=sim.salt.length*3;this.saltM.instanceMatrix.needsUpdate=true;if(this.saltM.instanceColor)this.saltM.instanceColor.needsUpdate=true}
  refresh(x,z){
    const q=this.q,R=90+q.rocks*.12,n=[0,0,0],mx=this.rocks[0].instanceMatrix.count;const L=[];
    this.gR.each(x,z,R*2,(o,d)=>{const f=d/(o.r*70+18);if(f<1)L.push([f,o])});L.sort((a,b)=>a[0]-b[0]);
    for(const[f,o]of L){const k=n[o.v]++;if(k>=mx)continue;const s=o.r*(1-ss(.85,1,f)*.9);M.compose(P.set(o.x,o.y,o.z),Qn.setFromAxisAngle(Y,o.rot),S.set(s,o.h*s/o.r,s));this.rocks[o.v].setMatrixAt(k,M)}
    this.rocks.forEach((m,i)=>{m.count=Math.min(n[i],mx);m.instanceMatrix.needsUpdate=true});
    const A=[];this.gT.each(x,z,700,(o,d)=>A.push([d,o]));A.sort((a,b)=>a[0]-b[0]);let a=0,b=0;const na=this.trees.instanceMatrix.count,nb=this.farT.instanceMatrix.count;
    for(const[d,o]of A){M.compose(P.set(o.x,o.y,o.z),Qn.setFromAxisAngle(Y,o.rot),S.set(o.s,o.s,o.s));if(a<na&&d<75)this.trees.setMatrixAt(a++,M);else if(b<nb)this.farT.setMatrixAt(b++,M)}
    this.trees.count=a;this.farT.count=b;this.trees.instanceMatrix.needsUpdate=this.farT.instanceMatrix.needsUpdate=true;
  }
  food(x,z){if(!this.sim)return;let n=0;for(const f of this.sim.food){if(n>248)break;if(f.amt<.1||Math.hypot(f.x-x,f.z-z)>70)continue;const r=rng(f.x*13|0);for(let i=0;i<12;i++){const a=r()*6.283,d=Math.sqrt(r())*1.25,px=f.x+Math.cos(a)*d,pz=f.z+Math.sin(a)*d,s=(.34+r()*.22)*(.25+.75*f.amt);M.compose(P.set(px,this.hf.ground(px,pz)-.02,pz),Qn.setFromAxisAngle(Y,a*3),S.set(s,s,s));this.herbs.setMatrixAt(n++,M)}}
    this.herbs.count=n;this.herbs.instanceMatrix.needsUpdate=true}
  update(dt,cam,sim,pl){
    const p=cam.position;if(Math.hypot(p.x-this.last.x,p.z-this.last.z)>5){this.last.copy(p);this.refresh(p.x,p.z)}
    if((this.ft=(this.ft||0)-dt)<0){this.ft=.35;this.food(p.x,p.z)}
    if(this.uP&&pl)this.uP.value.copy(pl.pos);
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
      fragmentShader:`uniform sampler2D t;varying vec2 u;varying vec3 q;varying vec3 vWP;${GLSL_SKY}void main(){float a;if(q.x>1.5)a=smoothstep(1.,.0,length(u*2.-1.))*.55;else a=texture2D(t,vec2((u.x+q.x)*.5,u.y)).a;a*=q.z*(q.x>1.5?1.:1.-smoothstep(60.,90.,uTime-q.y));if(a<.01)discard;vec3 c=q.x>1.5?vec3(.0):uZen*.30+uHor*.10;gl_FragColor=vec4(aerial(c,vWP),a);}`}),this.pn+16);
    this.pa=new T.InstancedBufferAttribute(new Float32Array((this.pn+16)*3),3);pg.setAttribute('k',this.pa);M.makeScale(0,0,0);for(let i=0;i<this.pn+16;i++)this.pm.setMatrixAt(i,M);this.pm.frustumCulled=false;this.pm.renderOrder=3;this.group.add(this.pm);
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
  blob(j,a,k){if(j>15)return;a?this.dec(this.pn+j,a.pos.x,k.y,a.pos.z,a.n,a.yaw,.95*a.scale,1.75*a.scale,2,k.a):(M.makeScale(0,0,0),this.pm.setMatrixAt(this.pn+j,M))}
  update(dt,cam,sim){let n=0;const w=sim.wind;for(const p of this.p){if(p.l<=0)continue;p.l-=dt;p.vy-=p.g*dt;const d=Math.exp(-dt*(p.gs?1.6:.2));p.vx=p.vx*d+(p.gs?w.x*w.v*.25*dt:0);p.vz=p.vz*d+(p.gs?w.z*w.v*.25*dt:0);p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;const t=1-p.l/p.L;this.a.setXYZW(n,p.x,p.y,p.z,p.s+p.gs*t);this.b.setXYZW(n,p.c[0],p.c[1],p.c[2],p.a*(1-t)*Math.min(1,t*8+.3));n++}
    this.m.geometry.instanceCount=n;this.a.needsUpdate=this.b.needsUpdate=true;this.m.visible=n>0;
    const st=sim.storm,k=Math.max(st*.95,ss(520,760,cam.position.y)*.35);this.su.uK.value=k;this.snow.visible=k>.02;const v=this.su.uW.value;v.x+=w.x*w.v*(.4+st)*dt;v.z+=w.z*w.v*(.4+st)*dt;v.y-=(1.2+st*2)*dt}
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
