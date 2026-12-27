// Звери из готовых анимированных моделей (tools/beasts/list.mjs). Кадры движений лежат в текстуре: одна строка — один кадр, на сустав три точки (строки матрицы 3×4).
// Весь вид рисуется одним вызовом; у каждого зверя свои два кадра и доля перехода между ними.
import * as T from '../../vendor/three.module.js';
import {bin,tex} from '../assets.js';import {worldify,U} from './atmosphere.js';
const D='assets/beasts/',MAX=16;let index=null,wait=null;
export async function species(){return index||(wait=wait||(async()=>index=JSON.parse(new TextDecoder().decode(await bin(D+'beasts.json'))))())}
const HEAD=`attribute vec4 aBone,aWt,aCol;attribute vec4 iAnim;uniform sampler2D uAn;uniform vec2 uAnS;varying vec4 vB;
vec4 an_(float j,float r,float row){return texture2D(uAn,vec2((j*3.+r+.5)/uAnS.x,(row+.5)/uAnS.y));}
mat4 bone_(float j){vec4 a=mix(an_(j,0.,iAnim.x),an_(j,0.,iAnim.y),iAnim.z),b=mix(an_(j,1.,iAnim.x),an_(j,1.,iAnim.y),iAnim.z),c=mix(an_(j,2.,iAnim.x),an_(j,2.,iAnim.y),iAnim.z);return transpose(mat4(a,b,c,vec4(0.,0.,0.,1.)));}
`,SKIN='mat4 sk_=bone_(aBone.x)*aWt.x;if(aWt.y>0.)sk_+=bone_(aBone.y)*aWt.y;if(aWt.z>0.)sk_+=bone_(aBone.z)*aWt.z;if(aWt.w>0.)sk_+=bone_(aBone.w)*aWt.w;\n';
export async function load(id){const M=(await species())[id];if(!M)throw new Error('нет зверя '+id);const[b,map]=await Promise.all([bin(D+id+'.bin'),tex(D+id+'.webp',true,false)]),o=M.off,nV=M.nV,g=new T.InstancedBufferGeometry();
  const at=(n,A,off,k,s,nz)=>g.setAttribute(n,new T.BufferAttribute(new A(b,off,nV*k),s,nz));
  // координаты хранятся в Int16 на 4 числа, три из них читаются
  g.setAttribute('position',new T.InterleavedBufferAttribute(new T.InterleavedBuffer(new Int16Array(b,o[0],nV*4),4),3,0,true));
  g.setAttribute('normal',new T.InterleavedBufferAttribute(new T.InterleavedBuffer(new Int8Array(b,o[1],nV*4),4),3,0,true));
  at('uv',Uint16Array,o[2],2,2,true);at('aBone',Uint8Array,o[3],4,4,false);at('aWt',Uint8Array,o[4],4,4,true);
  g.setAttribute('aCol',new T.InterleavedBufferAttribute(new T.InterleavedBuffer(new Int16Array(b,o[5],nV*4),4),4,0,false));
  g.setIndex(new T.BufferAttribute(new Uint16Array(b,o[6],M.nI),1));
  const an=new T.DataTexture(new Uint16Array(b,o[7],M.rows*M.nJ*12),M.nJ*3,M.rows,T.RGBAFormat,T.HalfFloatType);an.minFilter=an.magFilter=T.LinearFilter;an.generateMipmaps=false;an.needsUpdate=true;
  map.wrapS=map.wrapT=T.ClampToEdgeWrapping;const col=M.col?M.col.map(c=>new T.Color(c)):null;
  const uni={uAn:{value:an},uAnS:{value:new T.Vector2(M.nJ*3,M.rows)},uC0:{value:col?col[0]:new T.Color(1,1,1)},uC1:{value:col?col[1]:new T.Color(1,1,1)},uC2:{value:col?col[2]:new T.Color(1,1,1)},uCol:{value:col?1:0},uHgt:{value:M.h}};
  const mat=worldify(new T.MeshStandardMaterial({map,alphaTest:.42,roughness:.95,metalness:0,side:T.DoubleSide}),{key:'beast',uniforms:uni,compile:s=>{
    s.vertexShader=HEAD+s.vertexShader.replace('#include <beginnormal_vertex>',SKIN+'vec3 objectNormal=normalize(mat3(sk_)*normal);vB=aCol/8000.;').replace('#include <begin_vertex>','vec3 transformed=(sk_*vec4(position,1.)).xyz;');
    s.fragmentShader='varying vec4 vB;uniform vec3 uC0,uC1,uC2;uniform float uCol,uHgt;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      { vec3 p_=vB.xyz*uHgt;float a_=texture2D(uNoise,p_.zy*1.9+p_.x*.7).r,b_=texture2D(uNoise,vec2(p_.z*1.1+p_.x,p_.y*5.)*3.1).g; // мех: пряди и пятна
      if(uCol>.5){float h_=vB.y+(a_-.5)*.10;vec3 c_=mix(uC2,uC1,smoothstep(.30,.46,h_));c_=mix(c_,uC0,smoothstep(.52,.74,h_));c_=mix(c_,uC0*.8,smoothstep(.20,.04,vB.y));diffuseColor.rgb=c_;}
      diffuseColor.rgb*=(.80+.40*a_)*(.86+.28*b_)*mix(.82,1.06,smoothstep(.15,.65,vB.y)); }`)}});
  const dep=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});dep.onBeforeCompile=s=>{Object.assign(s.uniforms,uni);s.vertexShader=HEAD+s.vertexShader.replace('#include <begin_vertex>',SKIN+'vec3 transformed=(sk_*vec4(position,1.)).xyz;')};dep.customProgramCacheKey=()=>'beastD';
  const mesh=new T.InstancedMesh(g,mat,MAX),ia=new T.InstancedBufferAttribute(new Float32Array(MAX*4),4);ia.setUsage(T.DynamicDrawUsage);g.setAttribute('iAnim',ia);mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.customDepthMaterial=dep;mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.count=0;
  return{id,M,mesh,ia,dispose(){mesh.dispose();g.dispose();mat.dispose();dep.dispose();an.dispose();map.dispose()}}}
// строка текстуры для клипа и доли круга 0..1
export const row=(M,c,u)=>{const C=M.clips[c];return C.r+(((u%1)+1)%1)*C.n};
export const rowEnd=(M,c,u)=>{const C=M.clips[c];return C.r+Math.min(1,Math.max(0,u))*C.n};
