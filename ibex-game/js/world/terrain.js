// Отрисовка гор: CDLOD-сетка, нормали и солнечные тени считаются на GPU.
import * as T from '../../vendor/three.module.js';
import {worldify,U} from './atmosphere.js';
import {DN,DSIZE} from './heightfield.js';

const SEG=32;let LEAF=24; // самый мелкий участок сетки, м: мир делится ровно на 128 таких
// цвет луга по временам года; h — выше и суше. Один и тот же для земли и для травинок
export const GLSL_SEA=/*glsl*/`
#ifndef NZ
#define NZ(p) texture2D(uNoise,p)
#endif
vec3 grassTint(float h){return uSea.x*mix(vec3(.118,.200,.046),vec3(.215,.262,.078),h)+uSea.y*mix(vec3(.066,.132,.034),vec3(.150,.196,.060),h)+uSea.z*mix(vec3(.222,.190,.082),vec3(.325,.250,.120),h)+uSea.w*mix(vec3(.300,.235,.115),vec3(.370,.285,.155),h);}
// луг пятнами: сочные тёмные низинки, выгоревшие соломенные бугры. Один расчёт для земли и для травинок, поэтому они сходятся по цвету
vec3 meadow(vec2 p,float h){vec2 a=NZ(p/173.).rg,b=NZ(p/47.+.37).rg;
  float dry=smoothstep(.46,.70,a.r*.62+b.g*.38+(h-.5)*.22),lush=smoothstep(.50,.72,a.g*.58+b.r*.42-(h-.5)*.18)*(1.-dry);
  vec3 t=grassTint(clamp(h+(b.r-.5)*.5,0.,1.));
  t=mix(t,t*vec3(1.30,1.08,.78)+vec3(.014,.008,0.),dry*.62*(1.-.45*uSea.z-.6*uSea.w));
  t=mix(t,t*vec3(.60,.76,.72),lush*.75);
  return t*(.84+.32*NZ(p/611.+.11).r);}`;
export const GLSL_ROCK=/*glsl*/`
uniform sampler2D tRock,tRockN;
vec3 rockCol(vec3 p,vec3 n,out vec3 nn){
  vec3 w=pow(abs(n),vec3(5.));w/=w.x+w.y+w.z;vec3 c=vec3(0.),g=vec3(0.);
  vec2 dx,dy,q;const float S=.155;
  if(w.x>.03){q=vec2(p.z,p.y)*S;c+=w.x*texture2D(tRock,q).rgb;vec2 t=texture2D(tRockN,q).rg*2.-1.;g+=w.x*vec3(0.,t.y,t.x);}
  if(w.z>.03){q=vec2(p.x,p.y)*S+.37;c+=w.z*texture2D(tRock,q).rgb;vec2 t=texture2D(tRockN,q).rg*2.-1.;g+=w.z*vec3(t.x,t.y,0.);}
  if(w.y>.03){q=vec2(p.x,p.z)*S+.71;c+=w.y*texture2D(tRock,q).rgb;vec2 t=texture2D(tRockN,q).rg*2.-1.;g+=w.y*vec3(t.x,0.,-t.y);}
  // крупный масштаб ломает повторы, видимые издалека
  vec2 L=abs(n.x)>abs(n.z)?p.zy:p.xy;vec3 b=texture2D(tRock,L*.019).rgb*.55+texture2D(tRock,L*.0047+.3).rgb*.5;
  c*=mix(vec3(1.),b*4.4,.55)*vec3(1.52,1.43,1.30);nn=g;return c;
}`;
export class Terrain{
  constructor(hf,tex,maskTex,far,renderer,q){
    this.hf=hf;this.q=q;this.renderer=renderer;
    const R=renderer,n=hf.n;
    LEAF=hf.size/128;const hT=new T.DataTexture(hf.data,n,n,T.RGFormat,T.FloatType);hT.internalFormat='RG32F';hT.needsUpdate=true;
    const dT=new T.DataTexture(hf.detail,DN,DN,T.RedFormat,T.FloatType);dT.internalFormat='R32F';dT.wrapS=dT.wrapT=T.RepeatWrapping;dT.needsUpdate=true;
    this.hT=hT;this.dT=dT;
    // карта нормалей мира (RG), сила мелкого рельефа (B)
    const mk=(w,h,o)=>new T.WebGLRenderTarget(w,h,{depthBuffer:false,...o});
    const nR=mk(n,n,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter});
    this.pass(nR,{h:{value:hT},n:{value:n},c:{value:hf.cell}},`uniform sampler2D h;uniform float n,c;varying vec2 vUv;
      float H(ivec2 p){return texelFetch(h,clamp(p,ivec2(0),ivec2(int(n)-1)),0).r;}
      void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec2 g=vec2(H(p+ivec2(1,0))-H(p-ivec2(1,0)),H(p+ivec2(0,1))-H(p-ivec2(0,1)))/(2.*c);
      vec3 k=normalize(vec3(-g.x,1.,-g.y));gl_FragColor=vec4(k.x*.5+.5,k.z*.5+.5,texelFetch(h,p,0).g/1.3,1.);}`);
    const dR=mk(DN,DN,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping});
    this.pass(dR,{h:{value:dT}},`uniform sampler2D h;void main(){ivec2 p=ivec2(gl_FragCoord.xy);
      #define D(a,b) texelFetch(h,ivec2((p.x+a)&${DN-1},(p.y+b)&${DN-1}),0).r
      vec2 g=vec2(D(1,0)-D(-1,0),D(0,1)-D(0,-1))/${(2*DSIZE/DN).toFixed(4)};gl_FragColor=vec4(g*.25+.5,D(0,0)*.4+.5,1.);}`);
    nR.texture.anisotropy=8;
    this.shR=mk(q.tshadow,q.tshadow,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,type:T.HalfFloatType});U.uTSh.value=this.shR.texture;U.uWorld.value=hf.size;this.lastSun=new T.Vector3();
    this.uni={uH:{value:hT},uD:{value:dT},uN:{value:nR.texture},uDN:{value:dR.texture},uMask:{value:maskTex},
      tRock:{value:tex.rock_c},tRockN:{value:tex.rock_n},tScree:{value:tex.scree_c},tScreeN:{value:tex.scree_n},tGrass:{value:tex.grass_c},tGrassN:{value:tex.grass_n},tSnowN:{value:tex.snow_n},
      uCam:{value:new T.Vector3()},uSnow:U.uSnow,uFar:{value:0},uGrassR:{value:40},uFarN:{value:null},uForest:{value:null},uTreeR:{value:700},uShN:{value:q.shadow>0?1:0}};
    const VH=`uniform sampler2D uH,uD;uniform vec3 uCam;
      vec2 HB(vec2 p){vec2 u=clamp((p+${hf.half.toFixed(1)})/${hf.cell},vec2(0.),vec2(${n-1}.001-.002));ivec2 i=ivec2(u);vec2 f=u-vec2(i);ivec2 m=ivec2(${n-1});
        vec2 a=texelFetch(uH,i,0).rg,b=texelFetch(uH,min(i+ivec2(1,0),m),0).rg,c=texelFetch(uH,min(i+ivec2(0,1),m),0).rg,d=texelFetch(uH,min(i+1,m),0).rg;return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
      float DB(vec2 p){vec2 u=p*${(DN/DSIZE).toFixed(6)};ivec2 i=ivec2(floor(u));vec2 f=u-vec2(i);
        #define D(a,b) texelFetch(uD,ivec2((i.x+a)&${DN-1},(i.y+b)&${DN-1}),0).r
        return mix(mix(D(0,0),D(1,0),f.x),mix(D(0,1),D(1,1),f.x),f.y);}
      float GH(vec2 p){vec2 h=HB(p);return h.x+DB(p)*h.y;}`;this.VH=VH;
    const frag=/*glsl*/`
      uniform sampler2D uN,uDN,uMask,uFarN,uForest,tScree,tScreeN,tGrass,tGrassN,tSnowN;uniform float uFar,uGrassR,uTreeR,uShN;${GLSL_SEA}${GLSL_ROCK}
      float sp_=0.,fsh_=1.;`;
    const surf=/*glsl*/`
      vec3 wn,tn=vec3(0.);float dist=length(vWP-cameraPosition);vec3 mk;float amp=0.;
      #ifdef FARMESH
        vec2 fu=vWP.xz/FARMESH+.5;vec4 fn=texture2D(uFarN,fu);
        wn.xz=fn.rg*2.-1.;wn.y=sqrt(max(1.-dot(wn.xz,wn.xz),.0004));
        vec2 fj=(texture2D(uNoise,vWP.xz/310.).rg-.5)+(texture2D(uNoise,vWP.xz/83.+.3).rg-.5)*.6;   // мелкие гребни и кулуары поверх карты
        wn=normalize(vec3(wn.x+fj.x*.55*(1.-wn.y*.5),wn.y,wn.z+fj.y*.55*(1.-wn.y*.5)));
        mk=vec3(.3,mix(.55,1.,fn.b),texture2D(uNoise,vWP.xz/2100.).r*.55+texture2D(uNoise,vWP.xz/600.).g*.45);float fo=0.;
      #else
        vec2 wu=vWP.xz/uWorld+.5;vec4 nm=texture2D(uN,wu);amp=nm.b*1.3;
        wn.xz=nm.rg*2.-1.;wn.y=sqrt(max(1.-dot(wn.xz,wn.xz),.0004));
        vec2 dg=(texture2D(uDN,vWP.xz/${DSIZE}.).rg-.5)*4.*amp;
        wn=normalize(vec3(wn.x/wn.y-dg.x,1.,wn.z/wn.y-dg.y));mk=texture2D(uMask,wu).rgb;
        float fo=texture2D(uForest,wu).r;   // карта леса: тень рощи ложится на землю со стороны, противоположной солнцу
        {vec2 so=uSun.xz/max(uSun.y,.2)*(5.5/uWorld);float fs=texture2D(uForest,wu+so*1.5,1.5).r;fsh_=1.-.66*fs*mix(1.,smoothstep(22.,50.,dist),uShN);}   // вблизи тень деревьев даёт карта теней солнца, если она включена
      #endif
      float m=mk.b-.5;
      vec2 fine=texture2D(uNoise,vWP.xz/23.).rg-.5;fine+=(texture2D(uNoise,vWP.xz/170.+vWP.y*.004).rg-.5)*.8*min(dist/500.,1.);float mm=m+fine.x*.35;
      float fd0=1./(1.+dist*.01);
      float snow=smoothstep(-.5,.5,(vWP.y-uSnow+mm*420.-wn.z*70.)/150.)*smoothstep(.50,.68,wn.y+mm*.12+fine.y*.12);
      float grass=smoothstep(.70,.83,wn.y+mm*.16)*(1.-smoothstep(500.,730.,vWP.y+mm*260.));
      float scree=smoothstep(.60,.76,wn.y+fine.y*.12);
      vec3 rn;vec3 col=rockCol(vWP,wn,rn);tn=rn*1.15;float rough=.9;
      // пласты и потёки
      float band=texture2D(uNoise,vec2(vWP.y*.013+m*.4,(vWP.x+vWP.z)*.0006)).r;
      col*=mix(vec3(.78,.79,.85),vec3(1.12,1.03,.90),band);col*=1.-.38*mk.r*(1.-scree);
      if(scree<.999){   // только там, где видна скала: на лугу эти три выборки не нужны
        col*=.86+.28*texture2D(uNoise,vec2(vWP.y*.071+fine.x*.3,(vWP.x-vWP.z)*.0021)).g;                 // тонкие слои породы
        float steep=1.-smoothstep(.34,.62,wn.y);
        col*=1.-.32*steep*smoothstep(.54,.78,texture2D(uNoise,vec2((vWP.x+vWP.z*.7)*.045,vWP.y*.0035)).r);  // тёмные потёки воды сверху вниз
        col=mix(col,col*vec3(1.17,.98,.77),.55*smoothstep(.52,.74,texture2D(uNoise,vWP.xz/260.+.5).g));}     // охристые участки
      if(scree>.01){vec2 q=vWP.xz*.21;vec3 s=texture2D(tScree,q).rgb*mix(vec3(1.02,1.0,.98),vec3(1.34,1.26,1.14),band);vec2 t=texture2D(tScreeN,q).rg*2.-1.;
        col=mix(col,s,scree);tn=mix(tn,vec3(t.x,0.,-t.y),scree);}
      if(grass>.01){vec2 q=vWP.xz*.13;vec3 g=texture2D(tGrass,q).rgb;float hy=clamp(mm+.5+vWP.y/900.,0.,1.);vec3 gt=meadow(vWP.xz,hy);float lg=dot(g,vec3(.3,.55,.15));g=mix(g*gt*4.6,gt*(.28+lg*4.4),.72); // земля того же цвета, что травинки над ней
        g*=mix(1.,.62,(1.-smoothstep(uGrassR*.45,uGrassR*.95,dist))*smoothstep(.3,.8,grass));   // под ближней травой земля в тени стеблей
        vec2 t=texture2D(tGrassN,q).rg*2.-1.;col=mix(col,g*.92,grass);tn=mix(tn,vec3(t.x,0.,-t.y)*.9,grass);}
      if(fo>.01)col=mix(col,vec3(.115,.088,.055)*(.7+.6*texture2D(uNoise,vWP.xz/3.1).g),fo*smoothstep(.2,.7,grass)*.58);   // под пологом хвойный опад вместо травы
      if(snow>.005){float lum=dot(col,vec3(.33));float wd_=min(dist/1800.,1.)*.22;float cover=smoothstep(.30-wd_,.62+wd_,snow+(.47-lum)*.5+fine.x*.25+(texture2D(uNoise,vWP.xz/5.3).r-.5)*.30*fd0);
        vec2 q=vWP.xz*.09;vec2 t=(texture2D(tSnowN,q).rg*2.-1.)*.55+(texture2D(tSnowN,vWP.xz*.41).rg*2.-1.)*.35;
        vec2 wd=texture2D(uNoise,vec2(vWP.x*.11+vWP.z*.02,vWP.z*.018)).rg-.5;       // заструги от ветра
        vec3 sc=mix(vec3(.66,.72,.82),vec3(.80,.82,.85),.5+wd.x);
        col=mix(col,sc,cover);tn=mix(tn,vec3(t.x+wd.x*.35,0.,-t.y),cover);rough=mix(rough,.62,cover);sp_=cover;}
      if(fo>.01)col=mix(col,mix(vec3(.026,.045,.026),vec3(.55,.60,.66),sp_*.45)*(.75+.5*texture2D(uNoise,vWP.xz/7.).r),fo*smoothstep(uTreeR*.50,uTreeR*.95,dist)*.88);   // издали лес виден и там, где сами ели уже не рисуются
      float fd=1./(1.+dist*.006);
      vec3 N_=normalize(wn+(tn-wn*dot(tn,wn))*mix(.35,1.,fd));
      float ao=mix(1.,mk.g,.85)*mix(1.,clamp(.72+.5*texture2D(uDN,vWP.xz/${DSIZE}.).b,.6,1.),min(amp,1.))*(1.-.30*fo);
      diffuseColor.rgb=col;`;
    const patch=(far)=>s=>{
      s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',surf)
        .replace('#include <roughnessmap_fragment>','float roughnessFactor=rough;')
        .replace('#include <normal_fragment_begin>','vec3 normal=normalize((viewMatrix*vec4(N_,0.)).xyz);vec3 nonPerturbedNormal=normal;float faceDirection=1.;')
        .replace('#include <normal_fragment_maps>','')
        .replace('#include <aomap_fragment>',`reflectedLight.indirectDiffuse*=ao;
          { // искры и просвечивание снега
            vec3 V_=normalize(cameraPosition-vWP);float bk=max(dot(-V_,uSun),0.);
            reflectedLight.directDiffuse+=sp_*uSunCol*tsh_*vec3(.35,.5,.75)*.045*(1.-max(dot(N_,uSun),0.));
            if(sp_>.5&&dist<45.){vec3 r3=texture2D(uNoise,vWP.xz*3.1).rgb;float g=fract(r3.b*7.+dot(V_,vec3(13.1,7.7,17.3)));
              reflectedLight.directSpecular+=uSunCol*tsh_*step(.992,g)*step(.55,r3.b)*max(dot(N_,uSun),0.)*1.6*(1.-dist/45.);} }`);
      if(far)s.vertexShader='attribute vec3 nw;varying vec3 vNW;\n'+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=position;vNW=nw;'),s.fragmentShader='varying vec3 vNW;\n'+s.fragmentShader;
      else s.vertexShader='attribute vec4 aP;\n'+VH+s.vertexShader.replace('#include <begin_vertex>',`
        vec2 g_=position.xz;vec2 wp_=aP.xy+g_*aP.z;float hh_=GH(wp_);
        float d_=distance(uCam,vec3(wp_.x,hh_,wp_.y));float mo_=clamp((d_/aP.w-.62)/.33,0.,1.);
        vec2 od_=fract(g_*${SEG/2}.)*${(2/SEG).toFixed(6)};g_-=od_*mo_;wp_=aP.xy+g_*aP.z;
        vec3 transformed=vec3(wp_.x,GH(wp_)-position.y*aP.z*.06,wp_.y);`)
        .replace('#include <beginnormal_vertex>','vec3 objectNormal=vec3(0.,1.,0.);');
    };
    this.mat=worldify(new T.MeshStandardMaterial({roughness:.9,metalness:0}),{key:'terrain',uniforms:this.uni,head:frag,direct:'directLight.color*=fsh_;',compile:patch(false)});
    // сетка участка + юбка против щелей
    const pos=[],idx=[],w=SEG+1;
    for(let j=0;j<=SEG;j++)for(let i=0;i<=SEG;i++)pos.push(i/SEG,0,j/SEG);
    for(let j=0;j<SEG;j++)for(let i=0;i<SEG;i++){const a=j*w+i;idx.push(a,a+w,a+1,a+1,a+w,a+w+1)}
    const ring=[];for(let i=0;i<SEG;i++)ring.push(i);for(let j=0;j<SEG;j++)ring.push(j*w+SEG);for(let i=SEG;i>0;i--)ring.push(SEG*w+i);for(let j=SEG;j>0;j--)ring.push(j*w);
    const s0=pos.length/3;for(const r of ring)pos.push(pos[r*3],1,pos[r*3+2]);
    ring.forEach((r,k)=>{const k2=(k+1)%ring.length;idx.push(r,ring[k2],s0+k,ring[k2],s0+k2,s0+k)});
    const g=this.geo=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(pos.map((_,i)=>i%3==1?1:0),3));g.setIndex(idx);
    this.inst=new T.InstancedBufferAttribute(new Float32Array(1024*4),4);this.inst.setUsage(T.DynamicDrawUsage);g.setAttribute('aP',this.inst);
    this.mesh=new T.Mesh(g,this.mat);this.mesh.frustumCulled=false;this.mesh.receiveShadow=true;
    this.buildBounds();
    // дальние хребты
    this.far=this.buildFar(far,frag,patch);
    this.group=new T.Group();this.group.add(this.mesh,this.far);
    this.fr=new T.Frustum();this.pm=new T.Matrix4();this.box=new T.Box3();
  }
  pass(rt,uniforms,frag){
    const m=new T.ShaderMaterial({uniforms,vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:frag,depthTest:false,depthWrite:false});
    const s=new T.Scene(),q=new T.Mesh(new T.PlaneGeometry(2,2),m);q.frustumCulled=false;s.add(q);
    const r=this.renderer,o=r.getRenderTarget();r.setRenderTarget(rt);r.render(s,new T.Camera());r.setRenderTarget(o);m.dispose();
  }
  buildBounds(){ // минимум/максимум высот по дереву
    const hf=this.hf,L=this.levels=[];let c=hf.size/LEAF|0,mn=new Float32Array(c*c).fill(1e9),mx=new Float32Array(c*c).fill(-1e9);
    for(let j=0;j<hf.n;j++)for(let i=0;i<hf.n;i++){const k=Math.min(c-1,j*c/(hf.n-1)|0)*c+Math.min(c-1,i*c/(hf.n-1)|0),h=hf.data[(j*hf.n+i)*2];if(h<mn[k])mn[k]=h;if(h>mx[k])mx[k]=h}
    L.push({c,mn,mx});
    while(c>1){const d=c/2,a=new Float32Array(d*d),b=new Float32Array(d*d);for(let j=0;j<d;j++)for(let i=0;i<d;i++){const q=[0,1,c,c+1].map(o=>j*2*c+i*2+o);a[j*d+i]=Math.min(...q.map(k=>mn[k]));b[j*d+i]=Math.max(...q.map(k=>mx[k]))}c=d;mn=a;mx=b;L.push({c,mn,mx})}
  }
  buildFar({meta,data},frag,patch){
    const n=meta.farN,S=meta.farSize,k=(meta.farMax-meta.farMin)/65535,st=this.q.lod>1?2:3,m=(n-1)/st+1|0,hf=this.hf,p=new Float32Array(m*m*3),nw=new Float32Array(m*m*3),ix=[];
    const H=(i,j)=>meta.farMin+data[Math.min(n-1,Math.max(0,j))*n+Math.min(n-1,Math.max(0,i))]*k,c=S/(n-1);
    // нормаль и вогнутость дальних гор в каждой точке карты: свет ложится по настоящим гребням, а не по граням редкой сетки
    {const d=new Uint8Array(n*n*4);for(let j=0;j<n;j++)for(let i=0;i<n;i++){const o=(j*n+i)*4,h=H(i,j),gx=(H(i+1,j)-H(i-1,j))/(2*c),gz=(H(i,j+1)-H(i,j-1))/(2*c),l=Math.hypot(gx,1,gz),lap=(H(i+2,j)+H(i-2,j)+H(i,j+2)+H(i,j-2))/4-h;
        d[o]=(-gx/l*.5+.5)*255;d[o+1]=(-gz/l*.5+.5)*255;d[o+2]=Math.max(0,Math.min(1,.75-lap/36))*255;d[o+3]=255}
      const t=this.farN=new T.DataTexture(d,n,n);t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;this.uni.uFarN.value=t}
    for(let j=0;j<m;j++)for(let i=0;i<m;i++){const o=(j*m+i)*3,a=i*st,b=j*st;p[o]=a*c-S/2;p[o+2]=b*c-S/2;p[o+1]=H(a,b);
      const gx=(H(a+1,b)-H(a-1,b))/(2*c),gz=(H(a,b+1)-H(a,b-1))/(2*c),l=Math.hypot(gx,1,gz);nw[o]=-gx/l;nw[o+1]=1/l;nw[o+2]=-gz/l;
      const e=Math.max(Math.abs(p[o]),Math.abs(p[o+2]));if(e<hf.half+1)p[o+1]=-400}
    // сшивка: ряд вершин вокруг мира притягиваем к его краю
    for(let j=0;j<m;j++)for(let i=0;i<m;i++){const o=(j*m+i)*3,e=Math.max(Math.abs(p[o]),Math.abs(p[o+2]));if(e>=hf.half+1&&e<hf.half+c*st+2){const x=Math.max(-hf.half,Math.min(hf.half,p[o])),z=Math.max(-hf.half,Math.min(hf.half,p[o+2]));p[o]=x;p[o+2]=z;p[o+1]=hf.base(x,z)-1.5}}
    for(let j=0;j<m-1;j++)for(let i=0;i<m-1;i++){const a=j*m+i,q=[a,a+1,a+m,a+m+1];if(q.some(v=>p[v*3+1]<-300))continue;ix.push(a,a+m,a+1,a+1,a+m,a+m+1)}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(nw,3));g.setAttribute('nw',new T.BufferAttribute(nw,3));g.setIndex(ix);
    const mt=worldify(new T.MeshStandardMaterial({roughness:.9}),{key:'far',uniforms:this.uni,head:frag,compile:patch(true)});mt.defines={...mt.defines,FARMESH:S.toFixed(1)};
    const M=new T.Mesh(g,mt);M.frustumCulled=false;return M;
  }
  updateShadow(force){ // тень гор: луч к солнцу по карте высот
    const s=U.uSun.value;if(!force&&s.dot(this.lastSun)>.99996)return;this.lastSun.copy(s);
    if(!this.shMat){const hf=this.hf;
      this.shMat=new T.ShaderMaterial({uniforms:{h:{value:this.hT},s:{value:s}},depthTest:false,depthWrite:false,vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader:`uniform sampler2D h;uniform vec3 s;varying vec2 vUv;void main(){float sl=s.y/max(length(s.xz),1e-3);vec2 d=normalize(s.xz)/${hf.size.toFixed(1)};
        float top=0.,t=3.;for(int i=0;i<110;i++){vec2 q=vUv+d*t;if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)break;float H=texelFetch(h,ivec2(q*${hf.n-1}.),0).r;top=max(top,H-t*sl);t+=2.5+t*.035;}
        top/=8.;gl_FragColor=vec4(floor(top)/255.,fract(top),0.,1.);gl_FragColor=vec4(top/255.,0.,0.,1.);}`});
      this.shScene=new T.Scene();const q=new T.Mesh(new T.PlaneGeometry(2,2),this.shMat);q.frustumCulled=false;this.shScene.add(q);this.shCam=new T.Camera()}
    const r=this.renderer,o=r.getRenderTarget();r.setRenderTarget(this.shR);r.render(this.shScene,this.shCam);r.setRenderTarget(o);
  }
  update(cam){
    this.uni.uCam.value.copy(cam.position);this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    let n=0;const a=this.inst.array,h=this.hf.half,p=cam.position,L=this.levels,k=52*this.q.lod,b=this.box;
    const go=(l,i,j)=>{
      const v=L[l],s=LEAF*2**l,x=i*s-h,z=j*s-h,o=j*v.c+i;b.min.set(x,v.mn[o]-3,z);b.max.set(x+s,v.mx[o]+3,z+s);
      if(!this.fr.intersectsBox(b))return;
      const d=b.distanceToPoint(p);
      if(l>0&&d<k*2**(l-1)*1.0){for(const[q,r]of[[0,0],[1,0],[0,1],[1,1]])go(l-1,i*2+q,j*2+r);return}
      if(n<1024){a.set([x,z,s,k*2**l],n*4);n++}
    };
    go(L.length-1,0,0);this.geo.instanceCount=n;this.inst.clearUpdateRanges();this.inst.addUpdateRange(0,n*4);this.inst.needsUpdate=true;this.count=n;
  }
}
