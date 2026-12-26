// Загрузка зверя: кожа + слои меха (shell fur) на общем скелете.
import * as T from '../../vendor/three.module.js';
import {worldify} from '../world/atmosphere.js';
let strand;
function strandTex(){
  if(strand)return strand;const N=256,C=56,d=new Uint8Array(N*N*4),w=N/C,h=new Float32Array(N*N),id=new Float32Array(N*N);
  for(let j=0;j<C;j++)for(let i=0;i<C;i++){const x=(i+.15+Math.random()*.7)*w,y=(j+.15+Math.random()*.7)*w,H=.45+.55*Math.random(),R=w*(.5+.22*Math.random()),q=Math.random();
    for(let b=-4;b<=4;b++)for(let a=-4;a<=4;a++){const X=Math.round(x)+a,Y=Math.round(y)+b,r=Math.hypot(X-x,Y-y)/R,v=H*(1-r*r);const o=((Y+N)%N)*N+(X+N)%N;if(v>h[o]){h[o]=v;id[o]=q}}}
  for(let i=0;i<N*N;i++){d[i*4]=h[i]*255;d[i*4+1]=id[i]*255;d[i*4+3]=255}
  strand=new T.DataTexture(d,N,N);strand.wrapS=strand.wrapT=T.RepeatWrapping;strand.magFilter=T.LinearFilter;strand.minFilter=T.LinearMipmapLinearFilter;strand.generateMipmaps=true;strand.anisotropy=8;strand.needsUpdate=true;return strand;
}
export async function loadAnimal(name,base,fetchBin,loadTex){
  const [meta,bin]=await Promise.all([fetchBin(`${base}${name}.json`).then(b=>JSON.parse(new TextDecoder().decode(b))),fetchBin(`${base}${name}.bin`)]);
  const lods=await Promise.all(meta.lods.map(async(L,l)=>{
    const n=L.verts,g=new T.BufferGeometry(),F=(o,c)=>new Float32Array(bin,o,n*c),U=(o,c)=>new Uint8Array(bin,o,n*c),I=o=>new Int8Array(bin,o,n*4);
    const A={position:new T.BufferAttribute(F(L.pos,3),3),normal:new T.BufferAttribute(I(L.nor),4,true),uv:new T.BufferAttribute(F(L.uv,2),2),
      skinIndex:new T.BufferAttribute(U(L.si,4),4),skinWeight:new T.BufferAttribute(U(L.sw,4),4,true),aFur:new T.BufferAttribute(U(L.fur,4),4,true),aComb:new T.BufferAttribute(I(L.comb),4,true)};
    // three ждёт нормали из 3 компонент
    const nn=new Float32Array(n*3),s=new Int8Array(bin,L.nor,n*4);for(let i=0;i<n;i++)for(let k=0;k<3;k++)nn[i*3+k]=s[i*4+k]/127;A.normal=new T.BufferAttribute(nn,3);
    for(const k in A)g.setAttribute(k,A[k]);
    const ix=new T.BufferAttribute(L.i32?new Uint32Array(bin,L.idx,L.tris*3):new Uint16Array(bin,L.idx,L.tris*3),1);g.setIndex(ix);
    const map=await loadTex(`${base}${name}${l}.webp`,true);map.flipY=false;map.wrapS=map.wrapT=T.ClampToEdgeWrapping;map.anisotropy=8;
    return{g,A,ix,map,furTris:L.furTris};
  }));
  return{meta,lods,name};
}
const furLight=`directLight.color*=1.;`;
export class AnimalModel{
  constructor(asset,shells=12){
    this.asset=asset;this.group=new T.Group();this.bones={};this.rest={};const list=[];
    for(const b of asset.meta.bones){const o=new T.Bone();o.name=b.name;const p=b.parent<0?[0,0,0]:asset.meta.bones[b.parent].pos;o.position.set(b.pos[0]-p[0],b.pos[1]-p[1],b.pos[2]-p[2]);
      this.rest[b.name]={pos:new T.Vector3(...b.pos),end:new T.Vector3(...b.end),dir:new T.Vector3(b.end[0]-b.pos[0],b.end[1]-b.pos[1],b.end[2]-b.pos[2]),len:Math.hypot(...b.end.map((e,i)=>e-b.pos[i])),lp:o.position.clone()};
      this.rest[b.name].dir.normalize();list.push(o);this.bones[b.name]=o;(b.parent<0?this.group:list[b.parent]).add(o)}
    this.group.updateMatrixWorld(true);this.skel=new T.Skeleton(list);
    this.tint={value:new T.Color(1,1,1)};this.hide={value:0};this.flow={value:0};this.sky={value:0};this.gore={value:new T.Vector4(0,0,0,0)};this.goreR={value:.1}; // sky: облик небесного барса; gore: кровь на морде или на туше (место в позе покоя и сила) // flow: шерсть прижимает встречным ветром на бегу и в полёте // hide: прячем голову/шею в виде от первого лица
    this.lods=asset.lods.map((L,l)=>{
      const mat=worldify(new T.MeshStandardMaterial({map:L.map,roughness:1}),{key:'skin',uniforms:{uTint:this.tint,uFurOn:{value:shells>0&&l==0?1:0},uSky:this.sky,uGore:this.gore,uGoreR:this.goreR},
        head:'varying vec2 vFur;varying vec3 vRest;uniform vec3 uTint;uniform float uFurOn,uSky,uGoreR;uniform vec4 uGore;',compile:s=>{
          s.vertexShader='attribute vec4 aFur;varying vec2 vFur;varying vec3 vRest;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFur=aFur.xy;vRest=position;');
          s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
              {float l_=dot(diffuseColor.rgb,vec3(.3,.5,.2)),sp_=(1.-smoothstep(.07,.20,l_))*uSky; // небесный облик: ледяная шерсть, пятна светятся золотом
              diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.91,1.)*(.34+l_*1.05),uSky);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.58,.13),sp_*.9);totalEmissiveRadiance+=vec3(1.,.55,.12)*sp_*.42+vec3(.10,.20,.42)*uSky*.22;}
              {float g_=uGore.w*(1.-smoothstep(uGoreR*.30,uGoreR,distance(vRest,uGore.xyz)+(sin(vRest.x*61.)*sin(vRest.y*53.+vRest.z*47.))*uGoreR*.22));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.012,.012),g_*.92);}
              diffuseColor.rgb*=uTint*mix(1.,.62,step(.03,vFur.x)*uFurOn);`).replace('#include <roughnessmap_fragment>','float roughnessFactor=max(vFur.y,.06);')
            .replace('#include <aomap_fragment>','{float g_=1.-smoothstep(.1,.3,vFur.y);vec3 V_=normalize(cameraPosition-vWP);reflectedLight.indirectSpecular+=g_*mix(uHor,uZen,.4)*.10;}');
        }});
      const m=new T.SkinnedMesh(L.g,mat);m.bind(this.skel,new T.Matrix4());m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;this.group.add(m);
      let fur=null;
      if(shells>0&&l==0){
        const g=new T.InstancedBufferGeometry();for(const k in L.A)g.setAttribute(k,L.A[k]);
        const ix=new T.BufferAttribute(L.ix.array.subarray(0,L.furTris*3),1);g.setIndex(ix);
        const a=new Float32Array(shells);for(let i=0;i<shells;i++)a[i]=(i+1)/shells;g.setAttribute('aShell',new T.InstancedBufferAttribute(a,1));g.instanceCount=shells;
        const fm=worldify(new T.MeshStandardMaterial({map:L.map,roughness:1}),{key:'fur',uniforms:{uTint:this.tint,tStr:{value:strandTex()},uFlow:this.flow,uSky:this.sky,uGore:this.gore,uGoreR:this.goreR},
          head:'varying float vSh;varying float vLen;varying vec3 vRest;uniform vec3 uTint;uniform sampler2D tStr;uniform float uSky,uGoreR;uniform vec4 uGore;',
          compile:s=>{
            s.vertexShader='attribute float aShell;attribute vec4 aFur,aComb;varying float vSh;varying float vLen;varying vec3 vRest;uniform float uTime,uFlow;uniform vec4 uFog;\n'+s.vertexShader.replace('#include <begin_vertex>',`
              vSh=aShell;vLen=aFur.x;vRest=position;float L_=aFur.x*.08;
              // ветер: по шерсти бегут волны, порывами сильнее, в буран ещё сильнее; на бегу шерсть прижата назад
              float g_=.5+.5*sin(uTime*.8+position.z*2.3+position.y*1.7),w_=(sin(uTime*2.3+position.z*9.+position.y*5.)*.6+sin(uTime*5.1+position.z*23.+position.x*17.)*.4)*(.10+.24*g_+.5*uFog.w);
              vec3 sd_=cross(normal,aComb.xyz);
              vec3 transformed=position+(normal*(1.-.35*aShell-.3*uFlow*aShell)+aComb.xyz*aShell*(.95+.55*uFlow+abs(w_)*.4)+sd_*w_*aShell)*L_*aShell;`);
            s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
              vec4 st=texture2D(tStr,vMapUv*26.);float th=pow(vSh,1.2)*.90+.02;
              #ifdef ALPHA_TO_COVERAGE
              float e_=fwidth(st.r)*.6+.015,a_=smoothstep(th-e_,th+e_,st.r);if(a_<.03||vLen<.02)discard;diffuseColor.a=a_;
              #else
              if(st.r<th||vLen<.02)discard;
              #endif

              {float l_=dot(diffuseColor.rgb,vec3(.3,.5,.2)),sp_=(1.-smoothstep(.07,.20,l_))*uSky; // небесный облик: ледяная шерсть, пятна светятся золотом
              diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.91,1.)*(.34+l_*1.05),uSky);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.58,.13),sp_*.9);totalEmissiveRadiance+=vec3(1.,.55,.12)*sp_*.42+vec3(.10,.20,.42)*uSky*.22;}
              {float g_=uGore.w*(1.-smoothstep(uGoreR*.30,uGoreR,distance(vRest,uGore.xyz)+(sin(vRest.x*61.)*sin(vRest.y*53.+vRest.z*47.))*uGoreR*.22));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.012,.012),g_*.92);}
              diffuseColor.rgb*=uTint*mix(.50,1.16,smoothstep(0.,.85,vSh))*(.84+.32*st.g);`)
              .replace('#include <aomap_fragment>',`{vec3 V_=normalize(cameraPosition-vWP);float bk=pow(max(dot(-V_,uSun),0.),3.);float rm=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),2.5);
                reflectedLight.directDiffuse+=diffuseColor.rgb*uSunCol*tsh_*(bk*rm*.55+.05)*vSh;reflectedLight.indirectDiffuse*=mix(.55,1.1,vSh);reflectedLight.directSpecular*=.25;}`);
          }});
        fur=new T.SkinnedMesh(g,fm);fur.bind(this.skel,new T.Matrix4());fur.frustumCulled=false;fur.receiveShadow=true;fur.castShadow=false;this.group.add(fur);
      }
      return{m,fur};
    });
    this.shells=shells;this.setLod(0,shells);
  }
  setLod(l,shells=this.shells){this.lods.forEach((o,i)=>{o.m.visible=i==l;if(o.fur){o.fur.visible=i==l&&shells>0;o.fur.geometry.instanceCount=Math.max(1,shells|0);
    if(shells>0&&o.sh!==shells){o.sh=shells;const a=o.fur.geometry.attributes.aShell;for(let k=0;k<shells;k++)a.array[k]=(k+1)/shells;a.needsUpdate=true}}});this.lod=l}
  smooth(v){for(const o of this.lods)if(o.fur&&o.fur.material.alphaToCoverage!=v){o.fur.material.alphaToCoverage=v;o.fur.material.needsUpdate=true}}
  dispose(){this.lods.forEach(o=>{o.m.material.dispose();o.fur&&(o.fur.material.dispose(),o.fur.geometry.dispose())});this.group.removeFromParent()}
}
