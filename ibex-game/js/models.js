// ГОТОВЫЕ МОДЕЛИ .glb. Положи файл в assets/models/ под именем из SLOTS — игра сама его найдёт. Нет файла — load() вернёт null, и игра идёт дальше без него.
// Требования к каждому файлу (оси, кости, анимации) — assets/models/README.md
import * as T from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/GLTFLoader.js';import {MeshoptDecoder} from '../vendor/meshopt_decoder.module.js';import {worldify} from './world/atmosphere.js';
// h — рост в метрах (модель подгоняется под него); len — длина по самой длинной стороне; bones — нужные кости; clips — движения и имена, под которыми их ищем
export const SLOTS={
  archer:{h:1.78,bones:['Hips','Spine','Head','LeftHand','RightHand'],clips:{idle:/idle|stand/i,walk:/walk/i,run:/run|jog|sprint/i,draw:/draw|aim/i,release:/release|shoot|fire/i,die:/die|death/i}},
  archer_arms:{bones:['BowSocket'],clips:{idle:/idle/i,draw:/draw|aim/i,nock:/nock|reload/i}},
  horse:{h:1.62,bones:['Hips','Head'],clips:{idle:/idle|stand/i,walk:/walk/i,run:/gallop|run|canter/i}},
  bow:{len:1.36,bones:[],clips:{draw:/draw|bend|pull/i}},
  arrow:{len:.80,bones:[],clips:{}},
};
const DIR='assets/models/',got=new Map();
const un64=s=>{const b=atob(s),o=new Uint8Array(b.length);for(let i=0;i<b.length;i++)o[i]=b.charCodeAt(i);return o.buffer};
const glb=b=>b&&b.byteLength>20&&new DataView(b).getUint32(0,true)==0x46546C67; // «glTF»
async function bytes(n){const u=DIR+n+'.glb',E=window.EMBED;if(E)return E[u]?un64(E[u]):null; /* версия одним файлом */
  try{const r=await fetch(u);if(r.ok){const b=await r.arrayBuffer();if(glb(b))return b}}catch(_){}
  if(!/claude/.test(location.hostname))return null;try{const r=await fetch(u+'.txt');if(r.ok){const b=un64((await r.text()).trim());if(glb(b))return b}}catch(_){}return null}
const bare=s=>s.replace(/^mixamorig:?|^.*[:|]/i,'').replace(/[._\s-]/g,'').toLowerCase();
export class Model{
  constructor(name,gltf){const S=this.slot=SLOTS[name],R=this.scene=gltf.scene;this.name=name;this.root=new T.Group();this.root.add(R);this.mixer=new T.AnimationMixer(R);this.act={};this.cur=null;this.bones={};this.missing=[];
    R.updateMatrixWorld(true);const B=new T.Box3().setFromObject(R,true),z=B.getSize(new T.Vector3());const k=S.h?S.h/(z.y||1):S.len?S.len/(Math.max(z.x,z.y,z.z)||1):1;R.scale.multiplyScalar(k);if(S.h)R.position.y-=B.min.y*k;
    R.traverse(o=>{if(o.isBone||o.isObject3D&&o.name)for(const b of S.bones)if(!this.bones[b]&&bare(o.name)==b.toLowerCase())this.bones[b]=o;
      if(o.isMesh){o.castShadow=o.receiveShadow=true;if(o.isSkinnedMesh)o.frustumCulled=false;for(const m of[].concat(o.material)){if(m.userData.w)continue;m.userData.w=1;m.flatShading=false;if(m.map)m.map.anisotropy=8;if(m.isMeshStandardMaterial)worldify(m,{key:'glb'})}}});
    for(const b of S.bones)if(!this.bones[b])this.missing.push('кость '+b);
    this.bones_=name=='archer'&&!gltf.animations.length&&!!R.getObjectByName('LeftHandMiddle1'); // скелет из tools/models/archer.mjs: движения считает код (js/moves.js)
    for(const c in S.clips){const a=gltf.animations.find(a=>S.clips[c].test(a.name));if(a)this.act[c]=this.mixer.clipAction(a);else if(!this.bones_)this.missing.push('анимация '+c)}
    if(this.missing.length)console.warn(DIR+name+'.glb: нет частей — '+this.missing.join(', '))}
  play(c,fade=.22,once=false,speed=1){const a=this.act[c]||this.act.idle;if(!a)return null;a.timeScale=speed;if(a===this.cur)return a;a.reset();a.setLoop(once?T.LoopOnce:T.LoopRepeat,once?1:Infinity);a.clampWhenFinished=once;a.enabled=true;a.setEffectiveWeight(1).play();if(this.cur)a.crossFadeFrom(this.cur,fade,false);this.cur=a;return a}
  // ставит движение на долю 0..1 (натяжение лука)
  pose(c,u){const a=this.act[c];if(!a)return false;if(this.cur!==a){this.mixer.stopAllAction();a.reset().play();this.cur=a}a.paused=true;a.time=Math.min(.999,Math.max(0,u))*a.getClip().duration;return true}
  update(dt){this.mixer.update(dt)}
  // сетки, запечённые на место: для стрел, которых в мире много
  parts(){const L=[];this.root.updateMatrixWorld(true);const inv=this.root.matrixWorld.clone().invert(),m=new T.Matrix4();this.scene.traverse(o=>{if(o.isMesh&&!o.isSkinnedMesh)L.push({g:o.geometry.clone().applyMatrix4(m.multiplyMatrices(inv,o.matrixWorld)),m:o.material})});return L}
}
export async function load(name){if(!SLOTS[name])throw new Error('нет такой модели: '+name);if(!got.has(name))got.set(name,(async()=>{const b=await bytes(name);if(!b)return null;try{return new Model(name,await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b,DIR))}catch(e){console.warn(DIR+name+'.glb не открылся: '+e.message);return null}})());return got.get(name)}
export const loadAll=async()=>Object.fromEntries(await Promise.all(Object.keys(SLOTS).map(async n=>[n,await load(n)])));
