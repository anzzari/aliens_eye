// Лава и пепел. Цвет - по температуре (излучение чёрного тела), течение - карта потока, пепел - настоящая жидкость на сетке.
import * as THREE from 'three'; import {noiseMap} from './terrain.mjs';
// Кельвины -> линейный RGB (по Планку, три длины волны), яркость растёт как у настоящего металла. 1300 K = 1.
export function blackbody(K) { const p = [611e-9, 549e-9, 464e-9].map(l => 1 / (l ** 5 * (Math.exp(.014388 / (l * K)) - 1))), n = 1 / (611e-9 ** 5 * (Math.exp(.014388 / (611e-9 * 1300)) - 1)); return p.map(v => v / n); }
// Меш с uv: v (uv.y) растёт вниз по течению. flow - скорость, hot/cold - температуры середины и корки.
export function lavaMaterial({hot = 1480, cold = 780, flow = .05, scale = [2, 8], glow = 1, time = {value: 0}} = {}) {
  return new THREE.ShaderMaterial({uniforms: {tN: {value: noiseMap()}, uT: time, uL: {value: new THREE.Vector4(hot, cold, flow, glow)}, uS: {value: new THREE.Vector2(...scale)}},
    vertexShader: 'varying vec2 vU;varying vec3 vN,vP;void main(){vU=uv;vP=(modelMatrix*vec4(position,1.)).xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
    fragmentShader: `varying vec2 vU;varying vec3 vN,vP;uniform sampler2D tN;uniform float uT;uniform vec4 uL;uniform vec2 uS;
      vec3 heat(float K){vec3 l=vec3(.611,.549,.464);return (exp(14.388/(.611*1.3))-1.)*pow(vec3(.611)/l,vec3(5.))/(exp(14.388/(l*K*.001))-1.);}
      float crust(vec2 u){float a=texture2D(tN,u*.31).g,b=texture2D(tN,u*.93+.3).g,c=texture2D(tN,u*2.7).r;return a*.55+b*.30+c*.15;}
      void main(){vec2 u=vU*uS*.25;float e=abs(vU.x-.5)*2.;vec2 w=(texture2D(tN,u*.5).ra-.5)*.5;vec2 v=vec2(w.x*.35,-(1.-.85*e*e))*uL.z; // поток: в середине быстрее, у берега стоит
        float a=fract(uT*.25),b=fract(uT*.25+.5);float ca=crust(u+w*.3+v*a*4.),cb=crust(u+w*.3+v*b*4.+.37);float c=mix(ca,cb,abs(a*2.-1.)); // два такта сменяют друг друга: рисунок течёт и не рвётся
        float k=smoothstep(.50,.80,c)*1.05+pow(max(0.,1.-e*1.2),2.)*.22*smoothstep(.35,.6,c)-.30*smoothstep(.6,1.,e);k=max(k,.75*smoothstep(.93,1.,c+.12*pow(1.-e,2.)));float K=mix(uL.y,uL.x,clamp(k,0.,1.));
        vec3 rock=vec3(.018,.016,.016)*(.5+1.6*c)*(.4+.6*max(vN.y,0.));gl_FragColor=vec4(rock+min(heat(K),vec3(12.))*uL.w,1.);}`});
}
// Устойчивая жидкость (Стэм): скорость + плотность на сетке n*n. Пепел тяжелее воздуха - катится вниз, горячий - всплывает.
export function createFluid(n = 96, {swirl = 6, iters = 18} = {}) {
  const S = (n + 2) * (n + 2), A = () => new Float32Array(S), ix = (i, j) => i + (n + 2) * j; let u = A(), v = A(), d = A(), h = A(), u0 = A(), v0 = A(), t0 = A(); const p = A(), q = A(), solid = new Uint8Array(S);
  const adv = (o, s, dt) => { for (let j = 1; j <= n; j++) for (let i = 1; i <= n; i++) { const k = ix(i, j); if (solid[k]) { o[k] = 0; continue; } let x = i - dt * n * u0[k], y = j - dt * n * v0[k]; x = Math.max(.5, Math.min(n + .5, x)); y = Math.max(.5, Math.min(n + .5, y)); const a = x | 0, b = y | 0, f = x - a, g = y - b; o[k] = (1 - f) * ((1 - g) * s[ix(a, b)] + g * s[ix(a, b + 1)]) + f * ((1 - g) * s[ix(a + 1, b)] + g * s[ix(a + 1, b + 1)]); } };
  const wall = () => { for (let k = 0; k < S; k++) if (solid[k]) u[k] = v[k] = 0; for (let i = 0; i < n + 2; i++) { u[ix(0, i)] = u[ix(n + 1, i)] = v[ix(i, 0)] = v[ix(i, n + 1)] = 0; } };
  const project = () => { wall(); let r = 0; for (let j = 1; j <= n; j++) for (let i = 1; i <= n; i++) { const k = ix(i, j); q[k] = -.5 * (u[k + 1] - u[k - 1] + v[k + n + 2] - v[k - n - 2]) / n; p[k] *= .8; } const w = 1.7; for (let t = 0; t < iters; t++) for (let j = 1; j <= n; j++) for (let i = 1; i <= n; i++) { const k = ix(i, j); if (!solid[k]) p[k] += w * ((q[k] + p[k - 1] + p[k + 1] + p[k - n - 2] + p[k + n + 2]) / 4 - p[k]); } for (let j = 1; j <= n; j++) for (let i = 1; i <= n; i++) { const k = ix(i, j); u[k] -= .5 * n * (p[k + 1] - p[k - 1]); v[k] -= .5 * n * (p[k + n + 2] - p[k - n - 2]); } wall(); };
  return {n, solid, ix, get density() { return d; }, get heat() { return h; }, get u() { return u; }, get v() { return v; },
    add(x, y, r, dens, hot, vx, vy) { const X = x * n, Y = y * n, R = r * n; for (let j = Math.max(1, Y - R | 0); j <= Math.min(n, Y + R + 1); j++) for (let i = Math.max(1, X - R | 0); i <= Math.min(n, X + R + 1); i++) { const w = Math.exp(-((i - X) ** 2 + (j - Y) ** 2) / (R * R) * 2.5), k = ix(i, j); if (solid[k]) continue; d[k] = Math.min(3, d[k] + dens * w); h[k] += hot * w; u[k] += (vx - u[k]) * w * .5; v[k] += (vy - v[k]) * w * .5; } },
    step(dt, {weight = .5, lift = 1.1, fade = .12, cool = .7} = {}) {
      for (let k = 0; k < S; k++) if (!solid[k]) v[k] += dt * (h[k] * lift - d[k] * weight);
      for (let j = 2; j < n; j++) for (let i = 2; i < n; i++) { const c = (a, b) => { const k = ix(a, b); return (v[k + 1] - v[k - 1] - u[k + n + 2] + u[k - n - 2]) * .5; }, w = c(i, j), gx = Math.abs(c(i + 1, j)) - Math.abs(c(i - 1, j)), gy = Math.abs(c(i, j + 1)) - Math.abs(c(i, j - 1)), l = Math.hypot(gx, gy) + 1e-5, k = ix(i, j); u0[k] = gy / l * w; v0[k] = -gx / l * w; } for (let j = 2; j < n; j++) for (let i = 2; i < n; i++) { const k = ix(i, j); u[k] += u0[k] * dt * swirl; v[k] += v0[k] * dt * swirl; } // завихрения
      project(); [u, u0] = [u0, u]; [v, v0] = [v0, v]; adv(u, u0, dt); adv(v, v0, dt); project(); u0.set(u); v0.set(v); t0.set(d); adv(d, t0, dt); t0.set(h); adv(h, t0, dt); const a = Math.exp(-fade * dt), b = Math.exp(-cool * dt); for (let k = 0; k < S; k++) { d[k] *= a; h[k] *= b; } },
    divergence() { let m = 0; for (let j = 2; j < n; j++) for (let i = 2; i < n; i++) { const k = ix(i, j); m += Math.abs(u[k + 1] - u[k - 1] + v[k + n + 2] - v[k - n - 2]) * .5; } return m / (n * n); }};
}
// Клубы пепла на карточке: плотность из жидкости, объём - свет по уклону плотности, внутри жар.
export function ashPlume(fluid, {light = new THREE.Vector3(-.5, .7, .4), color = [.30, .28, .27], bright = 1} = {}) {
  const N = fluid.n + 2, D = new Float32Array(N * N * 2), t = new THREE.DataTexture(D, N, N, THREE.RGFormat, THREE.FloatType), H = new Uint16Array(N * N * 2); t.image.data = H; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter;
  const m = new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: {tD: {value: t}, tN: {value: noiseMap()}, uL: {value: light.clone().normalize()}, uC: {value: new THREE.Color().setRGB(...color)}, uB: {value: bright}, uT: {value: 0}}, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 vU;uniform sampler2D tD,tN;uniform vec3 uL,uC;uniform float uB,uT;float f(vec2 u){float d=texture2D(tD,u).r;vec2 q=u*3.+vec2(0.,-uT*.02);float n=texture2D(tN,q).g*.6+texture2D(tN,q*2.7).g*.4;return d*(.35+1.25*n);}
      void main(){float d=f(vU),e=.008;vec3 n=normalize(vec3(f(vU-vec2(e,0.))-f(vU+vec2(e,0.)),f(vU-vec2(0.,e))-f(vU+vec2(0.,e)),.24+.10*d));float a=1.-exp(-d*3.4);a*=smoothstep(0.,.06,vU.x)*smoothstep(1.,.94,vU.x)*smoothstep(1.,.9,vU.y);float l=.28+.85*max(dot(n,uL),0.);
        float h=texture2D(tD,vU).g;vec3 c=uC*l*uB+vec3(1.6,.42,.08)*smoothstep(.10,.9,h)*exp(-d*1.6)*1.1;gl_FragColor=vec4(c,a);}`});
  return {material: m, update(time) { const d = fluid.density, h = fluid.heat; for (let i = 0; i < N * N; i++) { H[i * 2] = THREE.DataUtils.toHalfFloat(d[i]); H[i * 2 + 1] = THREE.DataUtils.toHalfFloat(h[i]); } t.needsUpdate = true; m.uniforms.uT.value = time; }};
}
