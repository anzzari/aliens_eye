// Кадр целиком: дымка по расстоянию, объёмные облака, размытие движения, ACES и цвет. Берёт цвет и глубину одного рендера.
import * as THREE from 'three'; import {pass, SKY} from './air.mjs';
function cloudTex(N = 48) { // бесшовный 3D-шум: клубы (ячейки) + мелкая рвань
  const d = new Uint8Array(N * N * N * 2), pts = c => { const a = []; let s = c * 977 + 13; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < c * c * c; i++) a.push(r(), r(), r()); return a; };
  const w = (P, c, x, y, z) => { let m = 9; const X = Math.floor(x * c), Y = Math.floor(y * c), Z = Math.floor(z * c); for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const o = (((Z + k + c) % c) * c * c + ((Y + j + c) % c) * c + (X + i + c) % c) * 3, a = X + i + P[o] - x * c, b = Y + j + P[o + 1] - y * c, e = Z + k + P[o + 2] - z * c; m = Math.min(m, a * a + b * b + e * e); } return 1 - Math.min(1, Math.sqrt(m)); };
  const A = pts(4), B = pts(8), C = pts(14); let o = 0; for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const q = [(x + .5) / N, (y + .5) / N, (z + .5) / N], b = w(B, 8, ...q), c = w(C, 14, ...q); d[o++] = (w(A, 4, ...q) * .6 + b * .27 + c * .13) * 255; d[o++] = (b * .55 + c * .45) * 255; }
  const t = new THREE.Data3DTexture(d, N, N, N); t.format = THREE.RGFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
export function createFinish(renderer, {air, w, h, samples = 4, clouds = {low: 230, high: 420, cover: .5, dense: .028, scale: 900}, fog = {density: .00042, fall: .006, base: 0}, blur = .5, grade = {}} = {}) {
  const T = (o = {}) => new THREE.WebGLRenderTarget(w, h, {type: THREE.HalfFloatType, depthBuffer: false, ...o}), main = T({depthBuffer: true, samples, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType)}), mid = T(), G = {lift: [.004, .007, .014], gain: [1.03, 1, .955], sat: 1.04, contrast: 1.06, vignette: .26, grain: .014, exposure: 1, ...grade};
  const C = {tC: {value: main.texture}, tD: {value: main.depthTexture}, uI: {value: new THREE.Matrix4()}, uE: {value: new THREE.Vector3()}}, V3 = a => ({value: new THREE.Vector3(...a)});
  const POS = `uniform sampler2D tC;uniform highp sampler2D tD;uniform mat4 uI;uniform vec3 uE;varying vec2 vUv;vec3 wpos(float z){vec4 p=uI*vec4(vec3(vUv,z)*2.-1.,1.);return p.xyz/p.w;}`;
  const fogP = pass(SKY + POS + `uniform highp sampler3D t3;uniform vec3 uS,uL,uF;uniform vec4 uC,uC2;uniform float uT;
    float den(vec3 p,bool fine){float h=(p.y-uC.x)/(uC.y-uC.x);if(h<0.||h>1.)return 0.;vec3 q=(p+vec3(uT*9.,0.,uT*4.))/uC2.x;float n=textureLod(t3,q,0.).r,m=textureLod(t3,q*.23+.37,0.).r;float d=(n*.62+m*.62)-(1.02-uC.z*.62)-.22*abs(h-.32);if(fine&&d>0.)d-=.13*textureLod(t3,q*4.1,0.).g*(1.-d);return clamp(d*4.,0.,1.);}
    float hg(float m,float g){return (1.-g*g)/(12.566*pow(1.+g*g-2.*g*m,1.5));}
    void main(){float z=texture2D(tD,vUv).r;vec3 c=texture2D(tC,vUv).rgb,p=wpos(z),d=p-uE;float L=z>.99999?1e5:length(d);d=normalize(wpos(.5)-uE);float mu=dot(d,uS);
      if(uC.w>0.){float a=(uC.x-uE.y)/d.y,b=(uC.y-uE.y)/d.y;if(a>b){float t=a;a=b;b=t;}if(uE.y>uC.x&&uE.y<uC.y)a=0.;a=max(a,0.);b=min(min(b,L),6500.);
        if(b>a){float N=52.,st=(b-a)/N;st=min(st,46.);float t=a+st*fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5),Tr=1.;vec3 S=vec3(0.),am=sky(vec3(0.,1.,0.),5.)*1.5+sky(vec3(d.x,.12,d.z),4.)*.5;float ph=mix(hg(mu,.72),hg(mu,-.2),.35)*5.+.24,ta=0.,wa=1e-4;
          for(int i=0;i<52;i++){if(t>b||Tr<.02)break;vec3 q=uE+d*t;float s=den(q,true);if(s>.003){s*=uC.w;float o=0.;for(int j=1;j<5;j++)o+=den(q+uS*float(j*j)*9.,false)*uC.w*float(2*j-1)*9.;
              float hh=(q.y-uC.x)/(uC.y-uC.x);vec3 l=uL*3.4*ph*(exp(-o)+.28*exp(-o*.22))*(1.-.55*exp(-s*60.))+am*(.45+.55*hh);float k=1.-exp(-s*st);S+=l*k*Tr;ta+=t*k*Tr;wa+=k*Tr;Tr*=1.-k;}t+=st;}
          float f=1.-exp(-ta/wa*uF.x*.45);S=mix(S,sky(vec3(d.x,max(d.y,.02),d.z),3.)*(1.-Tr),f);c=c*Tr+S;}}
      if(z<.99999){float k=uF.y,h0=uE.y-uF.z,b=exp(-h0*k)*(abs(d.y)>1e-4?(1.-exp(-L*d.y*k))/(d.y*k):L)*uF.x;vec3 f=1.-exp(-b*vec3(.86,1.,1.22));vec3 a=sky(vec3(d.x,max(d.y,.0)+.035,d.z),3.2);c=mix(c,a,f);c+=uL*pow(max(mu,0.),14.)*f*.28;}
      gl_FragColor=vec4(c,1.);}`, {...C, tSky: {value: air.tex}, t3: {value: cloudTex()}, uS: {value: air.sun}, uL: {value: air.light}, uF: V3([fog.density, fog.fall, fog.base]), uC: {value: new THREE.Vector4(clouds?.low ?? 0, clouds?.high ?? 1, clouds?.cover ?? 0, clouds?.dense ?? 0)}, uC2: {value: new THREE.Vector4(clouds?.scale ?? 1)}, uT: {value: 0}});
  const out = pass(POS + `uniform sampler2D tA;uniform mat4 uP;uniform float uB,uT;uniform vec3 uLi,uGa;uniform vec4 uG,uG2;
    vec3 aces(vec3 x){x=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*x,0.,1.);}
    void main(){vec3 c=texture2D(tA,vUv).rgb;if(uB>0.){float z=texture2D(tD,vUv).r;vec4 q=uP*vec4(wpos(z),1.);vec2 v=(vUv-(q.xy/q.w*.5+.5))*uB;float l=length(v);v*=min(1.,.045/max(l,1e-5));float j=fract(sin(dot(gl_FragCoord.xy,vec2(39.3,11.1)))*9753.1)-.5;
        if(l>.0008){c=vec3(0.);for(int i=0;i<12;i++)c+=texture2D(tA,vUv+v*((float(i)+.5+j)/12.-.5)).rgb;c/=12.;}}
      c=aces(c*uG2.x*1.6);c=pow(c,vec3(1./2.2));c=c*uGa+uLi*(1.-c);float g=dot(c,vec3(.3,.59,.11));c=mix(vec3(g),c,uG.x);c=mix(vec3(.45),c,uG.y);vec2 u=vUv-.5;c*=1.-uG.z*smoothstep(.15,.75,dot(u,u)*1.7);c+=(fract(sin(dot(gl_FragCoord.xy+uT,vec2(12.98,78.2)))*43758.5)-.5)*uG.w;gl_FragColor=vec4(c,1.);}`,
    {...C, tA: {value: mid.texture}, uP: {value: new THREE.Matrix4()}, uB: {value: 0}, uT: {value: 0}, uLi: V3(G.lift), uGa: V3(G.gain), uG: {value: new THREE.Vector4(G.sat, G.contrast, G.vignette, G.grain)}, uG2: {value: new THREE.Vector4(G.exposure)}});
  const prev = new THREE.Matrix4(), now = new THREE.Matrix4(); let first = true;
  return {main, fog: fogP, out, blur,
    render(scene, camera, time, dt = 1 / 60, target = null) {
      renderer.setRenderTarget(main); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(target); C.uI.value.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse); C.uE.value.setFromMatrixPosition(camera.matrixWorld);
      now.copy(camera.projectionMatrix).multiply(camera.matrixWorldInverse); if (first) { prev.copy(now); first = false; } fogP.u.uT.value = time; fogP.render(renderer, mid);
      out.u.uP.value.copy(prev); out.u.uB.value = this.blur * Math.min(3, 1 / 60 / Math.max(dt, 1e-3)); out.u.uT.value = time * 60 % 1000; out.render(renderer, target); prev.copy(now);
    }, setSize(a, b) { main.setSize(a, b); mid.setSize(a, b); }, dispose() { main.dispose(); mid.dispose(); fogP.dispose(); out.dispose(); }};
}
