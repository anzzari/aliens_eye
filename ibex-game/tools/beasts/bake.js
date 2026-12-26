import * as T from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';import {MeshoptSimplifier} from 'meshoptimizer';
const L=new GLTFLoader();L.setMeshoptDecoder(MeshoptDecoder);const FPS=20,M4=T.Matrix4,V=T.Vector3;
const b64=b=>{let s='';const u=new Uint8Array(b);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
window.bake=async S=>{await MeshoptSimplifier.ready;const url=S.src.startsWith('q/')?`/obj/${S.src}.glb`:`/obj/s/${S.src}.glb`,g=await L.loadAsync(url),root=g.scene;root.updateMatrixWorld(true);
  let info=null;const ms=[];root.traverse(o=>{if(!o.isMesh)return;for(let p=o;p;p=p.parent)if(!p.visible)return;if(!o.isSkinnedMesh){const b=new T.Box3().setFromObject(o),z=b.getSize(new V());if(S.skinOnly!==false&&(/plane|ground|cylinder|circle|floor/i.test(o.name+o.parent?.name)||Math.min(z.x,z.y,z.z)<1e-6))return}ms.push(o)});
  // атлас текстур
  const mats=[...new Set(ms.map(m=>Array.isArray(m.material)?m.material[0]:m.material))],imgs=mats.map(m=>m.map?.image||null),n=mats.length,tx=imgs.filter(Boolean).length,k=Math.ceil(Math.sqrt(n)),N=tx==0?64:tx==1&&n==1?512:512,c=document.createElement('canvas');c.width=c.height=N;const x=c.getContext('2d',{willReadFrequently:true}),cell=N/k;
  mats.forEach((m,i)=>{const X=(i%k)*cell,Y=(i/k|0)*cell,cl=(m.color||new T.Color(1,1,1)).clone();const cut=imgs[i]&&(m.transparent||m.alphaTest>0);x.fillStyle='#'+cl.getHexString();if(!cut)x.fillRect(X,Y,cell,cell);if(imgs[i]){x.save();x.beginPath();x.rect(X,Y,cell,cell);x.clip();x.drawImage(imgs[i],X,Y,cell,cell);if(!cut&&(cl.r<.98||cl.g<.98||cl.b<.98)){x.globalCompositeOperation='multiply';x.fillRect(X,Y,cell,cell)}x.restore()}});
  if(S.lum){const d=x.getImageData(0,0,N,N),q=d.data,cs=S.lum.map(c=>{const m=new T.Color(c);return[m.r,m.g,m.b].map(v=>T.Color.prototype?v:v)}),H=S.lum.map(h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)));for(let i=0;i<q.length;i+=4){const l=(q[i]*.3+q[i+1]*.59+q[i+2]*.11)/255*(H.length-1),k=Math.min(H.length-2,l|0),f=l-k;for(let c=0;c<3;c++)q[i+c]=H[k][c]+(H[k+1][c]-H[k][c])*f}x.putImageData(d,0,0)}
  // вершины и суставы одним списком
  const J=[],jm=new Map(),P=[],UV=[],SI=[],SW=[],IX=[];const joint=(key,f)=>{if(!jm.has(key)){jm.set(key,J.length);J.push(f)}return jm.get(key)};
  for(const m of ms){const G=m.geometry,A=G.attributes,n0=P.length/3,mi=mats.indexOf(Array.isArray(m.material)?m.material[0]:m.material),X=(mi%k)/k,Y=(mi/k|0)/k,v=new V(),uv=new T.Vector2(),fx=mats[mi].map;if(fx)fx.updateMatrix();
    for(let i=0;i<A.position.count;i++){v.fromBufferAttribute(A.position,i);P.push(v.x,v.y,v.z);if(A.uv&&fx){uv.fromBufferAttribute(A.uv,i).applyMatrix3(fx.matrix);let u=uv.x,w=uv.y;u-=Math.floor(u);w-=Math.floor(w);const e=.002;UV.push(X+Math.min(1-e,Math.max(e,u))/k,Y+Math.min(1-e,Math.max(e,w))/k)}else UV.push(X+.5/k,Y+.5/k);
      if(m.isSkinnedMesh){const w=[];for(let j=0;j<4;j++){const a=A.skinWeight.getComponent(i,j),b=A.skinIndex.getComponent(i,j);if(a>.01)w.push([a,b])}w.sort((a,b)=>b[0]-a[0]);w.length=Math.min(w.length,4);if(!w.length)w.push([1,0]);const s=w.reduce((a,b)=>a+b[0],0);for(let j=0;j<4;j++){const q=w[j];SW.push(q?q[0]/s:0);SI.push(q?joint(m.uuid+':'+q[1],()=>new M4().multiplyMatrices(m.skeleton.bones[q[1]].matrixWorld,m.skeleton.boneInverses[q[1]]).multiply(m.bindMatrix)):0)}}
      else{SW.push(1,0,0,0);SI.push(joint(m.uuid,()=>m.matrixWorld.clone()),0,0,0)}}
    const id=G.index;if(id)for(let i=0;i<id.count;i++)IX.push(id.getX(i)+n0);else for(let i=0;i<A.position.count;i++)IX.push(i+n0)}
  const nv=P.length/3,mx=new T.AnimationMixer(root);
  const pose=(mats_)=>{const o=new Float32Array(nv*3);for(let i=0;i<nv;i++){let a=0,b=0,c_=0;const px=P[i*3],py=P[i*3+1],pz=P[i*3+2];for(let j=0;j<4;j++){const w=SW[i*4+j];if(!w)continue;const e=mats_[SI[i*4+j]].elements;a+=w*(e[0]*px+e[4]*py+e[8]*pz+e[12]);b+=w*(e[1]*px+e[5]*py+e[9]*pz+e[13]);c_+=w*(e[2]*px+e[6]*py+e[10]*pz+e[14])}o[i*3]=a;o[i*3+1]=b;o[i*3+2]=c_}return o};
  // снимаем клипы
  const clips={};for(const[name,[ci,t0=0,t1]]of Object.entries(S.clips)){const a=typeof ci=='number'?g.animations[ci]:g.animations.find(q=>q.name==ci)||g.animations.find(q=>q.name.includes(ci));if(!a)throw new Error(S.id+' нет клипа '+ci+': '+g.animations.map(q=>q.name));
    mx.stopAllAction();const ac=mx.clipAction(a);ac.reset().play();const T1=Math.min(t1||a.duration,a.duration-.001),dur=T1-t0,nf=Math.max(4,Math.min(name=='idle'?30:48,Math.round(dur*FPS))),F=[];for(let f=0;f<=nf;f++){mx.setTime(t0+dur*f/nf);root.updateMatrixWorld(true);F.push(J.map(fn=>fn()))}clips[name]={dur,nf,F}}
  const nodes=[];root.traverse(o=>nodes.push(o));
  // приводим к метрам: нос по +z, ноги на y=0
  const ref=clips.walk||clips.run||clips.idle||clips.fly,rp=pose(ref.F[0]),b=new T.Box3();const v=new V();for(let i=0;i<nv;i++)b.expandByPoint(v.set(rp[i*3],rp[i*3+1],rp[i*3+2]));const z=b.getSize(new V()),long=z.x>z.z;
  const yaw=(long?Math.PI/2:0)+((S.yaw||0)+(S.flip||0))*Math.PI/180,sc=S.h/z.y;const R=new M4().makeRotationY(yaw).multiply(new M4().makeScale(sc,sc,sc));
  for(const nm in clips){const C=clips[nm],cen=[],mn=[];for(const F of C.F){for(let i=0;i<F.length;i++)F[i]=R.clone().multiply(F[i]);const p=pose(F);let lo=1e9,X=0,Z=0;for(let i=0;i<nv;i++){lo=Math.min(lo,p[i*3+1]);X+=p[i*3]/nv;Z+=p[i*3+2]/nv}cen.push([X,Z]);mn.push(lo)}
    const s=[...mn].sort((a,b)=>a-b)[mn.length>>2],e=cen[cen.length-1],d=[e[0]-cen[0][0],e[1]-cen[0][1]],av=[0,0];cen.forEach(([a,b],f)=>{av[0]+=(a-d[0]*f/C.nf)/cen.length;av[1]+=(b-d[1]*f/C.nf)/cen.length});const travel=Math.hypot(...d);C.root=travel/C.dur;
    C.F.forEach((F,f)=>{const u=f/C.nf,t=new M4().makeTranslation(-av[0]-(nm!='die'?d[0]*u:0),nm=='fly'?-cen.length*0-mn[f]*0-s:-s,-av[1]-(nm!='die'?d[1]*u:0));for(let i=0;i<F.length;i++)F[i]=t.clone().multiply(F[i])});
    C.P=C.F.map(pose);
    if(nm!='idle'&&nm!='die'&&nm!='eat'&&nm!='fly'){ // скорость по опорным ногам: чем ниже точка, тем вернее она стоит
      C.sp=stance(C)}}
  function stance(C){const r0=C.P[0],sp=[];for(let i=0;i<nv;i++){let lo=1e9;for(const p of C.P)lo=Math.min(lo,p[i*3+1]);if(lo>S.h*.03)continue;let hi=-1e9;for(const p of C.P)hi=Math.max(hi,p[i*3+1]);if(hi-lo<S.h*.012)continue;for(let f=0;f<C.nf;f++){const a=C.P[f],b=C.P[f+1];if(a[i*3+1]<lo+(hi-lo)*.2&&b[i*3+1]<lo+(hi-lo)*.2)sp.push(-(b[i*3+2]-a[i*3+2])/(C.dur/C.nf))}}sp.sort((x,y)=>x-y);const m=sp.length?sp[sp.length>>1]:0;if(Math.abs(m)>.12*S.h||S.fix)return m; /* ступня видна плохо — считаем по размаху и числу шагов */ let k=-1,b=0;for(let i=0;i<nv;i++){if(r0[i*3+1]>S.h*.05)continue;let a=1e9,c=-1e9;for(const p of C.P){a=Math.min(a,p[i*3+2]);c=Math.max(c,p[i*3+2])}if(c-a>b){b=c-a;k=i}}if(k<0||b<S.h*.05)return 0;const z=C.P.map(p=>p[k*3+2]),md=(Math.max(...z)+Math.min(...z))/2;let n=0;for(let f=0;f<C.nf;f++)if(z[f]<md&&z[f+1]>=md)n++;return Math.max(1,n)*b/(.6*C.dur)*(m<-.03?-1:1)}
  if(!S.flip&&!S.fix&&(clips.walk||clips.run)&&(clips.walk||clips.run).sp<-.05)return bake({...S,flip:180});
  // чего не хватает — собираем из ходьбы автора: стойка (средняя поза) и галоп (ноги сдвинуты по фазам, размах больше)
  if(clips.walk&&(!clips.run&&S.gallop!==0||!clips.idle)){const W=clips.walk,[ci,t0=0]=S.clips.walk,a=typeof ci=='number'?g.animations[ci]:g.animations.find(q=>q.name==ci)||g.animations.find(q=>q.name.includes(ci));
    // ступни по четырём углам
    const rp=W.P[0],bx=new T.Box3();for(let i=0;i<nv;i++)bx.expandByPoint(v.set(rp[i*3],rp[i*3+1],rp[i*3+2]));let zc=0,n=0;const low=[];for(let i=0;i<nv;i++){let lo=1e9;for(const p of W.P)lo=Math.min(lo,p[i*3+1]);if(lo<S.h*.03){low.push(i);zc+=rp[i*3+2];n++}}zc/=n;
    {let a0=1e9,a1=-1e9;for(const i of low){a0=Math.min(a0,rp[i*3+2]);a1=Math.max(a1,rp[i*3+2])}zc=(a0+a1)/2}
    const Q=[[],[],[],[]];for(const i of low)Q[(rp[i*3+2]>zc?2:0)+(rp[i*3]>0?0:1)].push(i);
    const track=Q.map(L=>W.P.map(p=>L.reduce((s,i)=>s+p[i*3+2],0)/(L.length||1)));
    // период шага: где путь ступни повторяется
    let per=W.nf,best=-1e9;const tr=track[0],m0=tr.reduce((a,b)=>a+b)/tr.length;const amp0=tr.reduce((a,b)=>a+(b-m0)**2,0)/tr.length;for(let L=Math.max(4,Math.round(.3*W.nf/W.dur));L<W.nf*.7;L++){let e=0,c=0;for(let k=0;k<4;k++)for(let f=0;f+L<=W.nf;f++){e+=(track[k][f]-track[k][f+L])**2;c++}e/=c;if(e<amp0*.16){best=L;break}}if(best>0){let e0=1e9;for(let L=best;L<Math.min(W.nf*.8,best*1.35);L++){let e=0,c=0;for(let k=0;k<4;k++)for(let f=0;f+L<=W.nf;f++){e+=(track[k][f]-track[k][f+L])**2;c++}e/=c;if(e<e0){e0=e;per=L}}}
    const PD=per/W.nf*W.dur,ph=track.map(t=>{let b=-1e9,k=0;for(let f=0;f<per;f++)if(t[f]>b){b=t[f];k=f}return k/per});
    // корень каждой ноги: поднимаемся по костям, пока не встретим чужую ступню
    const bones=J.map((_,j)=>[...jm.keys()][j]),dom=Q.map(L=>{const c={};for(const i of L)c[SI[i*4]]=(c[SI[i*4]]||0)+1;const k=Object.entries(c).sort((a,b)=>b[1]-a[1])[0];if(!k)return null;const[id,bi]=bones[k[0]].split(':');const m=ms.find(m=>m.uuid==id);return m.isSkinnedMesh?m.skeleton.bones[+bi]:m});
    const has=(o,b)=>{for(let p=b;p;p=p.parent)if(p===o)return true;return false},rootOf=dom.map((b,i)=>{if(!b)return null;let o=b;while(o.parent&&!dom.some((c,j)=>j!=i&&c&&has(o.parent,c))&&o.parent!==root)o=o.parent;return o});
    const legOf=new Map();rootOf.forEach((r,i)=>r&&r.traverse(o=>legOf.set(o,i)));info={per:PD,ph:ph.map(x=>+x.toFixed(2)),roots:rootOf.map(r=>r&&r.name)};
    mx.stopAllAction();mx.clipAction(a).reset().play();const NS=24,rec=[];for(let k=0;k<NS;k++){mx.setTime(t0+PD*k/NS);rec.push(nodes.map(o=>[o.position.clone(),o.quaternion.clone(),o.scale.clone()]))}
    const mean=nodes.map((o,i)=>{const p=new V(),q=new T.Quaternion(0,0,0,0),r=rec[0][i][1];for(const R_ of rec){p.add(R_[i][0]);const e=R_[i][1],s=e.dot(r)<0?-1:1;q.x+=e.x*s;q.y+=e.y*s;q.z+=e.z*s;q.w+=e.w*s}return[p.multiplyScalar(1/NS),q.normalize()]});
    const at=(i,u)=>{u=((u%1)+1)%1*NS;const a=rec[u|0][i],b=rec[((u|0)+1)%NS][i],k=u%1;return[a[0].clone().lerp(b[0],k),a[1].clone().slerp(b[1],k)]};
    const boost=(m,q,k)=>{const d=m.clone().invert().multiply(q);if(d.w<0){d.x*=-1;d.y*=-1;d.z*=-1;d.w*=-1}const an=2*Math.acos(Math.min(1,d.w)),s=Math.sin(an/2);if(s<1e-5)return m.clone();const ax=new V(d.x/s,d.y/s,d.z/s);return m.clone().multiply(new T.Quaternion().setFromAxisAngle(ax,Math.min(an*k,2.4)))};
    const shot=(fn)=>{nodes.forEach((o,i)=>{const[p,q]=fn(o,i);o.position.copy(p);o.quaternion.copy(q)});root.updateMatrixWorld(true);return J.map(fn=>R.clone().multiply(fn()))};
    const ground=(F,extra)=>{const p=pose(F);let lo=1e9,X=0,Z=0;for(let i=0;i<nv;i++){lo=Math.min(lo,p[i*3+1]);X+=p[i*3]/nv;Z+=p[i*3+2]/nv}return[lo,X,Z]};
    const mk=(name,nf,dur,fn,post)=>{const F=[];for(let f=0;f<=nf;f++)F.push(shot(fn(f/nf)));let g0=1e9,X=0,Z=0;for(const q of F){const[l,x,z]=ground(q);g0=Math.min(g0,l);X+=x/F.length;Z+=z/F.length}F.forEach((q,f)=>{const m=post(f/nf).multiply(new M4().makeTranslation(-X,-g0,-Z));for(let i=0;i<q.length;i++)q[i]=m.clone().multiply(q[i])});const C={dur,nf,F,root:0};C.P=F.map(pose);clips[name]=C;return C};
    if(!clips.idle)mk('idle',8,3.2,u=>(o,i)=>{const a=at(i,.15*Math.sin(u*6.283)+.5),b=mean[i];return legOf.has(o)?b:[b[0],boost(b[1],a[1],.5)]},()=>new M4());
    if(!clips.run&&S.gallop!==0){const tg=[0,.12,.50,.60],K=S.gallop||1.45,D=S.runT||.30+.16*Math.sqrt(S.h);const hY=S.h*.55;
      const C=mk('run',16,D,u=>(o,i)=>{const l=legOf.get(o);if(l==null){const a=at(i,u);return[mean[i][0],boost(mean[i][1],a[1],.8)]}const a=at(i,u-tg[l]+ph[l]);return[a[0],boost(mean[i][1],a[1],K)]},u=>{const p=.10*Math.sin((u+.02)*6.283);return new M4().makeTranslation(0,hY+S.h*.045*(1+Math.sin((u-.25)*6.283)),0).multiply(new M4().makeRotationX(p)).multiply(new M4().makeTranslation(0,-hY,0))});
      let am=0;for(const L of Q){if(!L.length)continue;const z=C.P.map(p=>L.reduce((s,i)=>s+p[i*3+2],0)/L.length);am+=(Math.max(...z)-Math.min(...z))/4}C.sp=am/(.34*D)}
  }
  // упрощаем и сшиваем; покой вершин переводим в метры через позу первого кадра, матрицы — относительно неё
  const rest=ref.P[0],key=new Map(),rm=new Uint32Array(nv),keep=[];for(let i=0;i<nv;i++){const q=[rest[i*3],rest[i*3+1],rest[i*3+2]].map(a=>Math.round(a/S.h*4000)).join()+'|'+Math.round(UV[i*2]*1000)+','+Math.round(UV[i*2+1]*1000)+'|'+SI[i*4]+','+SI[i*4+1]+','+Math.round(SW[i*4]*20);if(!key.has(q)){key.set(q,keep.length);keep.push(i)}rm[i]=key.get(q)}
  let idx=new Uint32Array(IX.length);for(let i=0;i<IX.length;i++)idx[i]=rm[IX[i]];{const o=[];for(let i=0;i<idx.length;i+=3)if(idx[i]!=idx[i+1]&&idx[i+1]!=idx[i+2]&&idx[i]!=idx[i+2])o.push(idx[i],idx[i+1],idx[i+2]);idx=new Uint32Array(o)}
  const kp=new Float32Array(keep.length*3);keep.forEach((i,n)=>{for(let a=0;a<3;a++)kp[n*3+a]=rest[i*3+a]});const MAXT=S.tris||2600;if(idx.length/3>MAXT)idx=MeshoptSimplifier.simplify(idx,kp,3,MAXT*3,.05)[0];
  const used=new Map(),K=[];for(let i=0;i<idx.length;i++){if(!used.has(idx[i])){used.set(idx[i],K.length);K.push(keep[idx[i]])}idx[i]=used.get(idx[i])}
  // нормали гладкие: одинаковые точки складываются
  const nr=new Map(),kk=i=>[rest[i*3],rest[i*3+1],rest[i*3+2]].map(a=>Math.round(a/S.h*2000)).join(),a=new V(),b_=new V(),c_=new V(),e1=new V(),e2=new V();for(let i=0;i<idx.length;i+=3){const t=[K[idx[i]],K[idx[i+1]],K[idx[i+2]]];a.fromArray(rest,t[0]*3);b_.fromArray(rest,t[1]*3);c_.fromArray(rest,t[2]*3);e1.subVectors(b_,a);e2.subVectors(c_,a);const nn=e1.cross(e2);for(const j of t){const q=kk(j);nr.has(q)?nr.get(q).add(nn):nr.set(q,nn.clone())}}
  // исходные координаты вершин масштабируем в метры
  const nJ=J.length,nV=K.length;const js=J.map((_,j)=>{let r=1e-9;return r});let ext=0;for(const i of K)for(let q=0;q<3;q++)ext=Math.max(ext,Math.abs(P[i*3+q]));const sU=1/ext,iS=new M4().makeScale(ext,ext,ext);
  const pos=new Int16Array(nV*4),nor=new Int8Array(nV*4),uv=new Uint16Array(nV*2),si=new Uint8Array(nV*4),sw=new Uint8Array(nV*4),ob=new Int16Array(nV*4);let y1=S.h;
  K.forEach((i,n)=>{for(let q=0;q<3;q++)pos[n*4+q]=Math.round(P[i*3+q]*sU*32767);const w=nr.get(kk(i)).clone().normalize();
    // нормаль хранится в покое сустава: снимаем поворот первого кадра
    const e=new M4();e.elements.fill(0);for(let j=0;j<4;j++)if(SW[i*4+j])ref.F[0][SI[i*4+j]].elements.forEach((v,q)=>e.elements[q]+=v*SW[i*4+j]);const m3=new T.Matrix3().setFromMatrix4(e).transpose();w.applyMatrix3(m3).normalize();for(let q=0;q<3;q++)nor[n*4+q]=Math.round(w.getComponent(q)*127);
    uv[n*2]=Math.round(Math.min(1,Math.max(0,UV[i*2]))*65535);uv[n*2+1]=Math.round(Math.min(1,Math.max(0,UV[i*2+1]))*65535);let s=0;for(let j=0;j<4;j++){si[n*4+j]=SI[i*4+j];const q=Math.round(SW[i*4+j]*255);sw[n*4+j]=q;s+=q}sw[n*4]+=255-s;
    ob[n*4]=Math.round(rest[i*3]/S.h*8000);ob[n*4+1]=Math.round(rest[i*3+1]/S.h*8000);ob[n*4+2]=Math.round(rest[i*3+2]/S.h*8000)}); // место вершины на теле, для окраски и шеи
  let rows=0;const meta={id:S.id,h:S.h,nV,nI:idx.length,nJ,clips:{}};for(const nm in clips){const C=clips[nm];meta.clips[nm]={r:rows,n:C.nf,d:+C.dur.toFixed(3),v:+(C.sp||0).toFixed(3),root:+C.root.toFixed(2)};rows+=C.nf+1}meta.rows=rows;meta.info=info;
  const an=new Uint16Array(rows*nJ*12);let o=0;for(const nm in clips)for(const F of clips[nm].F)for(let j=0;j<nJ;j++){const e=F[j].clone().multiply(iS).elements;for(let r=0;r<3;r++)for(let q=0;q<4;q++)an[o++]=T.DataUtils.toHalfFloat(e[r+q*4])}
  const bb=new T.Box3();for(const i of K)bb.expandByPoint(v.fromArray(rest,i*3));meta.box=[bb.min.toArray(),bb.max.toArray()].map(q=>q.map(a=>+a.toFixed(3)));meta.col=S.col||null;
  const parts=[pos,nor,uv,si,sw,ob,new Uint16Array(idx),an];meta.off=[];let len=0;for(const p of parts){len=(len+3)&~3;meta.off.push(len);len+=p.byteLength}const out=new Uint8Array(len);parts.forEach((p,i)=>out.set(new Uint8Array(p.buffer),meta.off[i]));
  // текстура
  {const o=document.createElement('canvas');const NN=tx?(S.tex||256):64;o.width=o.height=NN;const q=o.getContext('2d');q.imageSmoothingQuality='high';q.drawImage(c,0,0,NN,NN);meta.tex=o.toDataURL('image/webp',.86).split(',')[1]}
  return{meta,bin:b64(out.buffer),faces:IX.length/3}};
window.ok=1;
