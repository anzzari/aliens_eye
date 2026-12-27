// Свет, небо, облака, дымка. Общий GLSL подмешивается во все материалы через worldify().
import * as T from '../../vendor/three.module.js';
import {lerp,clamp,ss} from '../util.js';import {WORLD} from '../config.js';
const C=h=>new T.Color(h);const WARM=C('#e2c39a'),COLD=C('#b4cbe8');
// ключи по высоте солнца (sin): цвета подобраны под альпийский свет — холодные тени, тёплое низкое солнце
const KEYS=[
  {e:-.30,zen:C('#0c1730'),hor:C('#24344e'),sun:C('#a9bfe0'),si:1.15,amb:C('#5f7cab'),ai:1.55,gnd:C('#3c4a66'),fog:C('#22324a')},
  {e:-.15,zen:C('#101c38'),hor:C('#2f3a58'),sun:C('#a9bfe0'),si:.85,amb:C('#5c74a4'),ai:1.50,gnd:C('#3a4460'),fog:C('#2a3550')},   // луна уже голубая, а не рыжая от заката
  {e:-.06,zen:C('#16243f'),hor:C('#6b5a63'),sun:C('#c86a42'),si:.22,amb:C('#7c7ea8'),ai:2.70,gnd:C('#4a4654'),fog:C('#46485a')},   // сумерки: света мало, но небо ещё светит
  {e:.06, zen:C('#2c5088'),hor:C('#f0b078'),sun:C('#ff9a4a'),si:3.1,amb:C('#7c8aa8'),ai:1.15,gnd:C('#6e5f52'),fog:C('#b99c8c')},
  {e:.24, zen:C('#2460ab'),hor:C('#c9d6e2'),sun:C('#ffd3a0'),si:5.2,amb:C('#8ea2c2'),ai:1.30,gnd:C('#80796a'),fog:C('#a5b7cc')},
  {e:.70, zen:C('#1c58a8'),hor:C('#a9c8e4'),sun:C('#fff0da'),si:6.2,amb:C('#98b0d4'),ai:1.40,gnd:C('#8c8672'),fog:C('#9fb9d6')},
];
export const U={ // общие юниформы
  uTime:{value:0},uSun:{value:new T.Vector3(0,1,0)},uSunCol:{value:C('#fff')},uZen:{value:C('#246')},uHor:{value:C('#abc')},
  uFogCol:{value:C('#abc')},uFog:{value:new T.Vector4(.00009,.0009,140,0)}, // плотность, плотность низины, высота спада, буран 0..1
  uCloud:{value:.45},uNoise:{value:null},uTSh:{value:null},uWorld:{value:3072},uNight:{value:0},uSea:{value:new T.Vector4(0,1,0,0)},uSnow:{value:WORLD.snow[1]}, // время года: веса [весна, лето, осень, зима] и высота снега
};
export const GLSL_SKY=/*glsl*/`
uniform vec3 uSun,uSunCol,uZen,uHor,uFogCol;uniform vec4 uFog,uSea;uniform float uSnow;uniform float uTime,uCloud,uNight;uniform sampler2D uNoise;
vec3 skyBase(vec3 d){
  float h=max(d.y,0.);float m=pow(1.-h,3.2);
  vec3 c=mix(uZen,uHor,m);float s=max(dot(d,uSun),0.);
  float low=1.-smoothstep(.0,.35,uSun.y);
  c+=uSunCol*(pow(s,6.)*.05*(.3+low)+pow(s,48.)*.10+pow(s,600.)*.35)*(1.-.75*uFog.w);
  return mix(c,uFogCol*1.05,uFog.w*.9);
}
vec3 aerial(vec3 col,vec3 wp){
  vec3 v=wp-cameraPosition;float d=length(v);vec3 r=v/max(d,1e-3);
  float H=uFog.z,ry=abs(r.y)<1e-4?1e-4:r.y;
  float valley=uFog.y*exp(-max(cameraPosition.y-60.,0.)/H)*(1.-exp(-clamp(d*ry/H,-20.,20.)))/(ry/H);
  float od=uFog.x*d+max(valley,0.)+uFog.w*d*.017;
  vec3 ex=exp(-od*vec3(.82,1.,1.28));               // синее рассеивается сильнее — даль голубеет
  float s=max(dot(r,uSun),0.);
  vec3 ins=mix(uFogCol,uHor,.45)+uSunCol*(pow(s,5.)*.075+pow(s,40.)*.08)*(1.-.8*uFog.w);
  return col*ex+ins*(1.-ex);
}`;
export const GLSL_TSH=/*glsl*/`
uniform sampler2D uTSh;uniform float uWorld;
float terrainShadow(vec3 p){
  vec2 t=p.xz/uWorld+.5;if(t.x<0.||t.y<0.||t.x>1.||t.y>1.)return 1.;
  vec2 s=texture2D(uTSh,t).rg;float top=s.r*255.*8.+s.g*8.;                 // высота, ниже которой тень
  float cl=1.-uCloud*.75*smoothstep(.50,.66,texture2D(uNoise,(p.xz+uSun.xz/max(uSun.y,.15)*(900.-p.y))/5200.+uTime*.0012).r);
  return smoothstep(-7.,5.,p.y-top)*cl;
}`;
// свет, отражённый от освещённых склонов: приходит со стороны, противоположной солнцу, тёплый. Без него тень — ровная синяя заливка
const BOUNCE=/*glsl*/`
#if defined( RE_IndirectDiffuse )
  { vec3 wN_=inverseTransformDirection(geometryNormal,viewMatrix);float bl_=length(uSun.xz);vec3 bd_=normalize(vec3(-uSun.x,.40*bl_+.05,-uSun.z));
    irradiance+=uSunCol*vec3(1.,.90,.72)*(.012+.050*bl_*max(dot(wN_,bd_),0.)+.018*max(-wN_.y,0.))*(1.-.7*uFog.w); }
#endif
`;
export function worldify(m,o={}){
  m.fog=false;const prev=o.compile;
  m.onBeforeCompile=(s,r)=>{
    Object.assign(s.uniforms,U,o.uniforms||{});
    s.vertexShader='varying vec3 vWP;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      { vec4 w_=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        w_=instanceMatrix*w_;
      #endif
      vWP=(modelMatrix*w_).xyz; }`);
    let f=s.fragmentShader.replace('void main() {','varying vec3 vWP;\n'+GLSL_SKY+GLSL_TSH+(o.head||'')+'\nvoid main() {');
    const lb=T.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );','getDirectionalLightInfo( directionalLight, directLight );directLight.color*=tsh_;'+(o.direct||''));
    f=f.replace('#include <lights_fragment_begin>','float tsh_=terrainShadow(vWP);\n'+lb+BOUNCE)
       .replace('#include <fog_fragment>','gl_FragColor.rgb=aerial(gl_FragColor.rgb,vWP);');
    s.fragmentShader=f;prev&&prev(s,r);
  };
  m.customProgramCacheKey=()=>(o.key||'w')+(o.variant||'');return m;
}
export class Atmosphere{
  constructor(scene){
    this.scene=scene;this.hour=8;this.storm=0;this.stormTarget=0;this.cloud=.4;
    this.sun=new T.DirectionalLight(0xffffff,4);this.sun.castShadow=true;scene.add(this.sun,this.sun.target);
    this.hemi=new T.HemisphereLight(0xffffff,0x888888,1);scene.add(this.hemi);
    U.uNoise.value=noiseTex();
    const m=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,depthTest:true,uniforms:U,
      vertexShader:`varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
      fragmentShader:`varying vec3 vD;${GLSL_SKY}
      float fb(vec2 p){float t=uTime*.0016;vec2 w=texture2D(uNoise,p*.31+t*.4).rg-.5;
        return texture2D(uNoise,p*.23+w*.10+t).r*.56+texture2D(uNoise,p*.71+w*.2+t*1.6).g*.27+texture2D(uNoise,p*2.3+t*2.4).r*.17;}
      void main(){vec3 d=normalize(vD);vec3 c=skyBase(d);
        float s=max(dot(d,uSun),0.);
        c+=uSunCol*smoothstep(.99975,.99988,s)*14.*(1.-uFog.w)*(1.-uNight*.86);
        if(uNight>.02&&d.y>0.){vec3 q=d*170.;vec3 i=floor(q),f=fract(q)-.5;float r=fract(sin(dot(i,vec3(12.9,78.2,37.7)))*43758.5);
          c+=vec3(.8,.9,1.)*smoothstep(.22,.0,length(f))*step(.9965,r)*uNight*1.1*smoothstep(0.,.25,d.y);}
        if(d.y>.005){vec2 p=d.xz/(d.y+.09);float n=fb(p),cv=mix(.60,.36,uCloud);float a=smoothstep(cv,cv+.20,n);
          float n2=fb(p+uSun.xz*.10);float lit=clamp(.62+(n-n2)*5.5,.12,1.5);
          vec3 cc=mix(uHor*.62+uFogCol*.2,uSunCol*.20+uHor*.62,clamp(lit,0.,1.))+uSunCol*pow(s,9.)*.30*(1.-a*.6)*max(lit,.3);
          c=mix(c,cc,a*.93*smoothstep(.0,.16,d.y)*(1.-uFog.w));}
        gl_FragColor=vec4(c,1.);}`});
    this.dome=new T.Mesh(new T.SphereGeometry(10,32,24),m);this.dome.frustumCulled=false;this.dome.renderOrder=5;scene.add(this.dome);
  }
  get isNight(){return this.elev<-.02}
  update(dt,cam,focus){
    U.uTime.value+=dt;
    this.storm=lerp(this.storm,this.stormTarget,1-Math.exp(-dt*.12));
    const a=(this.hour-6)/24*Math.PI*2,e=Math.sin(a)*(.88-.26*U.uSea.value.w-.10*U.uSea.value.z),az=a*.92+.55;
    this.elev=e;const night=ss(.02,-.14,e);
    // ночью светит луна с другой стороны
    const dir=U.uSun.value;
    if(e>-.07){const c=Math.sqrt(1-e*e);dir.set(Math.cos(az)*c,Math.max(e,.012),Math.sin(az)*c).normalize()}
    else dir.set(-Math.cos(az)*.6,.62,-Math.sin(az)*.6).normalize();
    let i=0;while(i<KEYS.length-2&&e>KEYS[i+1].e)i++;
    const A=KEYS[i],B=KEYS[i+1],t=clamp((e-A.e)/(B.e-A.e)),st=this.storm;
    const mix=(k,o)=>o.copy(A[k]).lerp(B[k],t);
    mix('zen',U.uZen.value);mix('hor',U.uHor.value);mix('fog',U.uFogCol.value);
    // осенью дымка теплее, зимой воздух прозрачный и синий
    {const s=U.uSea.value,F=U.uFogCol.value,H=U.uHor.value,d=clamp(e*4);H.lerp(WARM,s.z*.20*d);F.lerp(WARM,s.z*.22*d);H.lerp(COLD,s.w*.22*d);F.lerp(COLD,s.w*.20*d)}
    let si=lerp(A.si,B.si,t)*(1-.86*st);if(e<-.055)si*=ss(-.055,-.13,e);
    mix('sun',U.uSunCol.value).multiplyScalar(si);this.sun.color.copy(U.uSunCol.value);this.sun.intensity=1;
    mix('amb',this.hemi.color);mix('gnd',this.hemi.groundColor);{const h=this.hemi.color,l=h.r*.3+h.g*.5+h.b*.2,k=.45*(this.shade||0);h.r+=(l-h.r)*k;h.g+=(l-h.g)*k;h.b+=(l-h.b)*k}this.hemi.intensity=lerp(A.ai,B.ai,t)*(1.30+.42*ss(.02,.2,e))*(1+.15*st);   // днём солнце в 4–5 раз сильнее неба: тени глубже и не синие
    U.uNight.value=night;U.uCloud.value=lerp(this.cloud,1,st);
    const morn=Math.exp(-(((this.hour-6.8)/2.4)**2));
    U.uFog.value.set(.000085+.00006*this.cloud,.00050+.0016*morn,95+45*this.cloud,st*.92);
    if(focus){const s=this.sun;s.target.position.copy(focus);s.position.copy(focus).addScaledVector(dir,90)}
    this.dome.position.set(0,0,0);
  }
}
function noiseTex(){
  const N=256,d=new Uint8Array(N*N*4),g=[4,8,16,32,64];
  for(let ch=0;ch<2;ch++){const f=new Float32Array(N*N);let a=.5;
    for(const s of g){const l=new Float32Array(s*s).map(()=>Math.random());
      for(let j=0;j<N;j++)for(let i=0;i<N;i++){const u=i/N*s,v=j/N*s,x=u|0,y=v|0,X=(u-x)**2*(3-2*(u-x)),Y=(v-y)**2*(3-2*(v-y)),q=(p,r)=>l[(r%s)*s+p%s];
        f[j*N+i]+=a*((q(x,y)*(1-X)+q(x+1,y)*X)*(1-Y)+(q(x,y+1)*(1-X)+q(x+1,y+1)*X)*Y)}
      a*=.55}
    let mn=9,mx=0;for(const v of f){mn=Math.min(mn,v);mx=Math.max(mx,v)}
    for(let i=0;i<N*N;i++)d[i*4+ch]=(f[i]-mn)/(mx-mn)*255}
  for(let i=0;i<N*N;i++){d[i*4+2]=Math.random()*255;d[i*4+3]=255}
  const t=new T.DataTexture(d,N,N);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
