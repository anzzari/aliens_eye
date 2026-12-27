// Море: волны Герстнера двигают сетку, мелкая рябь - нормали, отражение гор - зеркальная камера, пена у берега и на гребнях.
import * as THREE from 'three'; import {SKY} from './air.mjs'; import {noiseMap} from './terrain.mjs';
export function createSea({air, size = 6000, seg = 420, level = 0, wind = [.8, .6], power = 1, deep = '#06222b', shallow = '#1f6a68', heightTex = null, heightSize = 1, heightRange = [0, 1], mirror = 512} = {}) {
  const g = new THREE.PlaneGeometry(2, 2, seg, seg).rotateX(-Math.PI / 2), p = g.attributes.position; // сетка гуще у камеры
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.max(Math.abs(x), Math.abs(z)), k = r > 0 ? Math.pow(r, 3.2) / r : 0; p.setXYZ(i, x * k * size / 2, 0, z * k * size / 2); }
  const W = [], a0 = Math.atan2(wind[1], wind[0]); for (let i = 0; i < 6; i++) { const a = a0 + Math.sin(i * 2.7) * .75, l = 62 / Math.pow(1.62, i); W.push(new THREE.Vector4(Math.cos(a), Math.sin(a), l, .058 * power * (i > 3 ? .8 : 1))); }
  const rt = mirror ? new THREE.WebGLRenderTarget(mirror, mirror, {type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter}) : null, cam = new THREE.PerspectiveCamera();
  const U = {tSky: {value: air.tex}, tN: {value: noiseMap()}, tH: {value: heightTex}, uHs: {value: new THREE.Vector3(heightSize, ...heightRange)}, tR: {value: rt?.texture}, uM: {value: new THREE.Matrix4()}, uT: {value: 0}, uS: {value: air.sun}, uL: {value: air.light}, uD: {value: new THREE.Color(deep)}, uW: {value: new THREE.Color(shallow)}, W: {value: W}, uLv: {value: level}};
  const m = new THREE.ShaderMaterial({uniforms: U, defines: {...(rt && {MIRROR: 1}), ...(heightTex && {SHORE: 1})},
    vertexShader: `uniform vec4 W[6];uniform float uT;uniform mat4 uM;varying vec3 vP,vN;varying vec4 vR;varying float vC;void main(){vec3 p=(modelMatrix*vec4(position,1.)).xyz;vec2 q=p.xz;vec3 n=vec3(0.,1.,0.);vC=0.;float f=1.-smoothstep(300.,1600.,distance(cameraPosition.xz,q));
      for(int i=0;i<6;i++){float k=6.2831853/W[i].z,a=W[i].w/k*f,w=sqrt(9.8*k),t=dot(W[i].xy,q)*k-w*uT,c=cos(t),s=sin(t);p.xz+=W[i].xy*a*c*.9;p.y+=a*s;n.xz-=W[i].xy*W[i].w*c*f;n.y-=W[i].w*s*.9*f;vC+=W[i].w*s*f;}
      vP=p;vN=normalize(n);vR=uM*vec4(p.x,p.y*.25,p.z,1.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: SKY + `uniform sampler2D tN,tH,tR;uniform vec3 uS,uL,uD,uW,uHs;uniform float uT,uLv;varying vec3 vP,vN;varying vec4 vR;varying float vC;
      vec2 rip(vec2 p,float s,vec2 v){float e=1./256.;vec2 u=p*s+v*uT;float a=texture2D(tN,u).r;return vec2(texture2D(tN,u+vec2(e,0.)).r-a,texture2D(tN,u+vec2(0.,e)).r-a)/e*s;}
      void main(){vec3 V=normalize(cameraPosition-vP);float D=distance(cameraPosition,vP),fd=1./(1.+D*.004);vec2 r=rip(vP.xz,.0137,vec2(.008,.005))*.9+rip(vP.xz,.047,vec2(-.012,.017))*.42+rip(vP.xz,.17,vec2(.03,.02))*.13*fd;
        vec3 n=normalize(vN+vec3(-r.x,0.,-r.y)*.38*mix(.5,1.,fd));if(dot(n,V)<.02)n=normalize(n+V*(.04-dot(n,V)));float F=.02+.98*pow(1.-max(dot(n,V),0.),5.);F=mix(F,F*.72,smoothstep(100.,900.,D));
        vec3 R=reflect(-V,n);R.y=abs(R.y)+.01;vec3 rf=sky(R,2.);
        #ifdef MIRROR
          vec2 uv=vR.xy/vR.w+n.xz*vec2(.16,.24)*(.35+.65*fd);vec4 m=textureLod(tR,clamp(uv,.002,.998),1.2+r.x*0.);rf=mix(rf,m.rgb,m.a);
        #endif
        float dp=40.;
        #ifdef SHORE
          dp=uLv-(texture2D(tH,vP.xz/uHs.x+.5).r*uHs.z+uHs.y);
        #endif
        vec3 am=sky(vec3(0.,1.,0.),6.)*2.2+uL*max(uS.y,.06)*1.6;vec3 body=mix(uW,uD,1.-exp(-max(dp,0.)*.13))*am;
        body+=uW*uL*pow(max(dot(V,-normalize(uS*vec3(1.,.2,1.)+n*.35)),0.),3.)*max(vC*3.+.25,0.)*.55; // свет сквозь гребень
        vec3 H=normalize(V+uS);float a=mix(.06,.17,smoothstep(20.,700.,D)),nh=max(dot(n,H),0.),d=nh*nh*(a*a-1.)+1.;vec3 gl=uL*min(a*a/(3.14159*d*d),260.)*.055*(.02+.98*pow(1.-max(dot(V,H),0.),5.)+.05)*smoothstep(-.02,.03,uS.y);
        float fn=texture2D(tN,vP.xz*.09+uT*.01).g*texture2D(tN,vP.xz*.023-uT*.004).r*2.,fo=smoothstep(.15,.42,vC*fn*1.5);fo=max(fo,smoothstep(3.6,.0,dp+(fn-.5)*4.+sin(uT*.8+dp)*.5)*smoothstep(.25,.65,fn)*.85);
        vec3 c=mix(body,rf,F)+gl;c=mix(c,(sky(vec3(0.,1.,0.),6.)*2.6+uL*.6)*.62,fo*.8);gl_FragColor=vec4(c,1.);}`});
  const mesh = new THREE.Mesh(g, m); mesh.position.y = level; mesh.frustumCulled = false; const pl = new THREE.Plane(), cp = new THREE.Vector4(), q = new THREE.Vector4(), cc = new THREE.Color();
  return {mesh, uniforms: U,
    update(renderer, scene, camera, time) {                                // звать до основного рендера
      U.uT.value = time; mesh.position.x = Math.round(camera.position.x / 4) * 4; mesh.position.z = Math.round(camera.position.z / 4) * 4; if (!rt) return;
      camera.updateMatrixWorld(); const e = camera.position, f = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion), t = e.clone().add(f), up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
      cam.position.set(e.x, 2 * level - e.y, e.z); cam.up.set(-up.x, up.y, -up.z).multiplyScalar(1); cam.up.set(up.x, -up.y, up.z).negate(); cam.lookAt(t.x, 2 * level - t.y, t.z); cam.projectionMatrix.copy(camera.projectionMatrix); cam.updateMatrixWorld();
      U.uM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      pl.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, level - .4, 0)).applyMatrix4(cam.matrixWorldInverse); cp.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const P = cam.projectionMatrix.elements; // всё ниже воды отсекается
      q.set((Math.sign(cp.x) + P[8]) / P[0], (Math.sign(cp.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); cp.multiplyScalar(2 / cp.dot(q)); P[2] = cp.x; P[6] = cp.y; P[10] = cp.z + 1; P[14] = cp.w; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      const o = renderer.getRenderTarget(), bg = scene.background, v = mesh.visible, dv = air.dome.visible, al = renderer.getClearAlpha(); renderer.getClearColor(cc); mesh.visible = air.dome.visible = false; scene.background = null; renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(o); renderer.setClearColor(cc, al); mesh.visible = v; air.dome.visible = dv; scene.background = bg;
    }, dispose() { g.dispose(); m.dispose(); rt?.dispose(); }};
}
