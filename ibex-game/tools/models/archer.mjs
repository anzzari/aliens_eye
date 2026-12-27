// Готовит assets/models/archer.glb из исходной модели «Archer» (TheJagStudio, CC BY 4.0, https://sketchfab.com/3d-models/archer-9140c51f8fa743faac2e78385aa884b7).
// node tools/models/archer.mjs <исходник.glb> [куда.glb]   Нужны пакеты @gltf-transform/core, functions, extensions, meshoptimizer и sharp: папка с ними — в переменной NPM.
// Что делает: убирает мимику, зубы и лук из модели (лук игра строит сама), ставит скелет в ровную стойку, где у каждой кости нулевой поворот, даёт костям обычные имена, уменьшает картинки и сжимает сетку.
import {createRequire} from 'node:module';const R=createRequire((process.env.NPM||process.cwd())+'/x.js'),get=async n=>import(R.resolve(n));
const {NodeIO}=await get('@gltf-transform/core'),{ALL_EXTENSIONS}=await get('@gltf-transform/extensions'),F=await get('@gltf-transform/functions'),{MeshoptEncoder,MeshoptDecoder,MeshoptSimplifier}=await get('meshoptimizer'),sharp=(await get('sharp')).default;
await MeshoptEncoder.ready;await MeshoptDecoder.ready;await MeshoptSimplifier.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder}),d=await io.read(process.argv[2]),root=d.getRoot(),scene=root.listScenes()[0];
const DROP=/Cornea|Occlusion|Tearline|Teeth|Tongue|^Leater$|^MetalPin$|^Feathers$|^Head$|^INSTA_MAT/;
// [шероховатость, металл, сторона картинки]: ткань, кожа, мех — .78–.96, сталь — металл .88
const MAT={Std_Skin_Head:[.62,0,1024],Std_Skin_Body:[.62,0,512],Std_Skin_Arm:[.62,0,512],Std_Skin_Leg:[.62,0,512],Std_Nails:[.5,0,128],Std_Eyelash:[.9,0,256],Std_Eye_R:[.36,0,256],Std_Eye_L:[.36,0,256],Greave:[.80,0,1024],Helmet:[.42,.88,1024],Pauldron:[.92,0,1024],Tasset:[.88,0,1024],Trouser:[.93,0,1024],Tunic:[.92,0,1024],Vambrace:[.84,0,512]};
const NAME={Hip:'Hips',Pelvis:'Pelvis',Waist:'Spine',Spine01:'Spine1',Spine02:'Spine2',NeckTwist01:'Neck',NeckTwist02:'Neck1',Head:'Head',Clavicle:'Shoulder',Upperarm:'Arm',UpperarmTwist01:'ArmTwist1',UpperarmTwist02:'ArmTwist2',Forearm:'ForeArm',ForearmTwist01:'ForeArmTwist1',ForearmTwist02:'ForeArmTwist2',Hand:'Hand',Thigh:'UpLeg',ThighTwist01:'UpLegTwist1',ThighTwist02:'UpLegTwist2',Calf:'Leg',CalfTwist01:'LegTwist1',CalfTwist02:'LegTwist2',Foot:'Foot',ToeBase:'ToeBase'};
for(let i=1;i<4;i++){NAME['Thumb'+i]='HandThumb'+i;NAME['Index'+i]='HandIndex'+i;NAME['Mid'+i]='HandMiddle'+i;NAME['Ring'+i]='HandRing'+i;NAME['Pinky'+i]='HandPinky'+i}
const name=s=>{const m=s.replace(/_\d+$/,'').replace(/^CC_Base_/,'').match(/^(?:([LR])_)?(.*)$/),n=NAME[m[2]];return n?(m[1]?{L:'Left',R:'Right'}[m[1]]:'')+n:'x_'+m[0]};
for(const a of root.listAnimations())a.dispose();
for(const m of root.listMeshes()){for(const p of m.listPrimitives()){const n=p.getMaterial().getName();if(DROP.test(n)){p.dispose();continue}for(const t of p.listTargets()){p.removeTarget(t)}for(const s of p.listSemantics())if(/^(TANGENT|COLOR_|TEXCOORD_[1-9]|JOINTS_[1-9]|WEIGHTS_[1-9])/.test(s))p.setAttribute(s,null);
    const k=MAT[n];if(!k)throw new Error('неизвестный материал '+n);const t=p.getMaterial();t.setRoughnessFactor(k[0]).setMetallicFactor(k[1]).setMetallicRoughnessTexture(null).setOcclusionTexture(null).setEmissiveTexture(null).setEmissiveFactor([0,0,0]).setDoubleSided(/Pauldron|Tasset|Eyelash|Tunic/.test(n));for(const e of t.listExtensions())t.setExtension(e.extensionName,null);if(t.getAlphaMode()!='OPAQUE')t.setAlphaMode('MASK').setAlphaCutoff(n=='Std_Eyelash'?.25:.42)}
  m.setWeights([]);m.setExtras({});if(!m.listPrimitives().length)m.dispose()}
for(const e of root.listExtensionsUsed())if(/pbrSpecular|clearcoat|specular|ior|unlit/i.test(e.extensionName))e.dispose();
// скелет: место кости берём из обратной матрицы (там стойка с опущенными руками), поворот — ноль
const skin=root.listSkins()[0],J=skin.listJoints(),ib=skin.getInverseBindMatrices(),pos=J.map((_,i)=>{const [a0,a1,a2,,b0,b1,b2,,c0,c1,c2,,x,y,z]=ib.getElement(i,[]),D=a0*(b1*c2-b2*c1)-b0*(a1*c2-a2*c1)+c0*(a1*b2-a2*b1);
  return[(b1*c2-b2*c1)*x-(b0*c2-b2*c0)*y+(b0*c1-b1*c0)*z,-(a1*c2-a2*c1)*x+(a0*c2-a2*c0)*y-(a0*c1-a1*c0)*z,(a1*b2-a2*b1)*x-(a0*b2-a2*b0)*y+(a0*b1-a1*b0)*z].map(v=>-v/D)});
const id=new Map(J.map((j,i)=>[j,i])),parent=J.map(j=>{let p=j.getParentNode();while(p&&!id.has(p))p=p.getParentNode();return p?id.get(p):-1});
const rig=d.createNode('Armature');J.forEach(j=>{const p=j.getParentNode();p&&p.removeChild(j)});
const M=[];J.forEach((j,i)=>{const p=parent[i],o=p<0?[0,0,0]:pos[p];j.setName(p<0?'Root':name(j.getName())).setTranslation(pos[i].map((v,k)=>v-o[k])).setRotation([0,0,0,1]).setScale([1,1,1]);(p<0?rig:J[p]).addChild(j);M.push(1,0,0,0,0,1,0,0,0,0,1,0,-pos[i][0],-pos[i][1],-pos[i][2],1)});
skin.setInverseBindMatrices(d.createAccessor().setType('MAT4').setArray(new Float32Array(M)).setBuffer(root.listBuffers()[0])).setSkeleton(J[parent.indexOf(-1)]);
const meshes=root.listNodes().filter(n=>n.getMesh()).map(n=>({m:n.getMesh(),s:n.getSkin()}));for(const c of scene.listChildren())if(c!==rig)scene.removeChild(c);scene.addChild(rig);
for(const{m,s}of meshes)if(m.listPrimitives().length)rig.addChild(d.createNode(m.listPrimitives()[0].getMaterial().getName()).setMesh(m).setSkin(s));
for(const t of root.listTextures()){const u=root.listMaterials().filter(m=>m.getBaseColorTexture()===t||m.getNormalTexture()===t),m=u.find(m=>MAT[m.getName()]);if(!m)continue;const nm=m.getNormalTexture()===t,k=MAT[m.getName()][2]/(nm&&MAT[m.getName()][2]>512?2:1),b=await sharp(Buffer.from(t.getImage())).resize(k,k,{fit:'inside',withoutEnlargement:true}).webp({quality:nm?84:82,alphaQuality:80}).toBuffer();t.setImage(new Uint8Array(b)).setMimeType('image/webp')}
d.createExtension((await get('@gltf-transform/extensions')).EXTTextureWebP).setRequired(true);
await d.transform(F.prune({keepLeaves:true}),F.dedup(),F.weld(),F.simplify({simplifier:MeshoptSimplifier,ratio:.72,error:.0008}),F.prune({keepLeaves:true}),F.meshopt({encoder:MeshoptEncoder,level:'high'}));
const out=process.argv[3]||'assets/models/archer.glb';await io.write(out,d);let n=0;for(const m of root.listMeshes())for(const p of m.listPrimitives())n+=p.getIndices().getCount()/3;
const fs=await import('node:fs');console.log(out,(fs.statSync(out).size/1e6).toFixed(2)+' МБ',n+' треугольников',J.length+' костей');
