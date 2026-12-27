// Воздух: рассеяние света в атмосфере. Небо считается один раз в карту, её же берут вода, дымка и отражения, поэтому цвета всегда сходятся.
import * as THREE from 'three';
const TRI = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); return g; };
export const VS = 'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
export function pass(fragmentShader, uniforms, defines = {}) {
  const m = new THREE.ShaderMaterial({vertexShader: VS, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false}), s = new THREE.Mesh(TRI(), m), c = new THREE.Camera(); s.frustumCulled = false;
  return {m, u: uniforms, render(r, t) { const o = r.getRenderTarget(); r.setRenderTarget(t); r.render(s, c); r.setRenderTarget(o); }, dispose() { s.geometry.dispose(); m.dispose(); }};
}
export const SKY = `uniform sampler2D tSky;vec2 dir2uv(vec3 d){return vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5);}
  vec3 sky(vec3 d,float lod){return textureLod(tSky,dir2uv(normalize(d)),lod).rgb;}`;
export function createAir(renderer, {sun = new THREE.Vector3(0, .1, -1), haze = 1, w = 512} = {}) {
  const t = new THREE.WebGLRenderTarget(w, w / 2, {type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, wrapS: THREE.RepeatWrapping});
  const p = pass(`varying vec2 vUv;uniform vec3 uS;uniform float uHz;const float R=6360e3,A=6420e3;const vec3 bR=vec3(5.8e-6,13.5e-6,33.1e-6);
    vec2 hit(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c;if(h<0.)return vec2(-1.);h=sqrt(h);return vec2(-b-h,-b+h);}
    void main(){float a=(vUv.x-.5)*6.2831853,e=(vUv.y-.5)*3.14159265;e=max(e,.004);vec3 d=vec3(cos(e)*cos(a),sin(e),cos(e)*sin(a)),o=vec3(0.,R+60.,0.),s=normalize(uS);float bM=2.1e-5*uHz;
      float L=hit(o,d,A).y,st=L/28.,mu=dot(d,s),pR=.0596831*(1.+mu*mu),g=.78,pM=.1193662*(1.-g*g)*(1.+mu*mu)/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5));vec3 sR=vec3(0.),sM=vec3(0.);float oR=0.,oM=0.;
      for(int i=0;i<28;i++){vec3 q=o+d*(float(i)+.5)*st;float h=length(q)-R,hr=exp(-h/8e3)*st,hm=exp(-h/1.2e3)*st;oR+=hr;oM+=hm;float l=hit(q,s,A).y/8.,jr=0.,jm=0.;
        for(int j=0;j<8;j++){float k=max(0.,length(q+s*(float(j)+.5)*l)-R);jr+=exp(-k/8e3)*l;jm+=exp(-k/1.2e3)*l;}
        vec3 T=exp(-(bR*(oR+jr)+bM*1.1*(oM+jm)));T+=exp(-(bR*oR+bM*oM))*.05*smoothstep(-.1,.2,s.y+.1);sR+=T*hr;sM+=T*hm;}
      vec3 c=22.*(sR*bR*pR+sM*bM*pM);gl_FragColor=vec4(min(c,vec3(40.)),1.);}`, {uS: {value: sun.clone()}, uHz: {value: haze}});
  const light = new THREE.Color(), pm = new THREE.PMREMGenerator(renderer); let env = null;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: {tSky: {value: t.texture}, uS: {value: sun.clone()}, uL: {value: light}},
    vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',
    fragmentShader: SKY + 'varying vec3 vD;uniform vec3 uS,uL;void main(){vec3 d=normalize(vD);float m=dot(d,uS);gl_FragColor=vec4(sky(d,0.)+uL*(smoothstep(.99985,.99994,m)*14.+pow(max(m,0.),900.)*.8),1.);}'}));
  dome.frustumCulled = false; dome.renderOrder = -10;
  const api = {tex: t.texture, dome, light, sun: sun.clone().normalize(), env: null,
    set(s, hz = haze) {                                                   // s - направление на солнце
      api.sun.copy(s).normalize(); p.u.uS.value.copy(api.sun); p.u.uHz.value = hz; dome.material.uniforms.uS.value.copy(api.sun); p.render(renderer, t);
      const m = 1 / (Math.max(api.sun.y, 0) + .15 * Math.pow(93.885 - Math.acos(Math.min(1, Math.max(0, api.sun.y))) * 57.3, -1.253)), M = .018 * hz * 1.4; // путь луча в воздухе
      light.setRGB(Math.exp(-m * (.046 + M)), Math.exp(-m * (.108 + M)), Math.exp(-m * (.265 + M)));
      t.texture.mapping = THREE.EquirectangularReflectionMapping; env?.dispose(); env = pm.fromEquirectangular(t.texture); t.texture.mapping = THREE.UVMapping; api.env = env.texture; return api;
    }, dispose() { t.dispose(); p.dispose(); env?.dispose(); pm.dispose(); dome.geometry.dispose(); dome.material.dispose(); }};
  return api.set(sun, haze);
}
