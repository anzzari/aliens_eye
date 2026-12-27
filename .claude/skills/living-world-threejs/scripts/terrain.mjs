// Горы: шум с эрозией + размыв каплями, PBR-скала трипланаром. Только числа и материал, без файлов текстур.
import * as THREE from 'three';
const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967295; };
// Шум и его уклон: [значение -1..1, d/dx, d/dy]
export function noised(x, y) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * f * (f * (f * 6 - 15) + 10), v = g * g * g * (g * (g * 6 - 15) + 10), du = 30 * f * f * (f * (f - 2) + 1), dv = 30 * g * g * (g * (g - 2) + 1);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1), k = a - b - c + d;
  return [2 * (a + (b - a) * u + (c - a) * v + k * u * v) - 1, 2 * du * (b - a + k * v), 2 * dv * (c - a + k * u)];
}
// Эрозионный шум: на крутых местах мелкие детали гаснут, поэтому гребни острые, а долины гладкие. Примерно 0..1.
export function erosionNoise(x, y, {octaves = 9, damp = 1.1, ridge = .45, seed = 0} = {}) {
  let s = 0, a = .5, dx = 0, dy = 0; x += seed * 17.3; y -= seed * 9.1;
  for (let i = 0; i < octaves; i++) {
    const n = noised(x, y), r = 1 - Math.abs(n[0]); dx += n[1] * .5; dy += n[2] * .5;
    s += a * ((1 - ridge) * (n[0] * .5 + .5) + ridge * r * r) / (1 + damp * (dx * dx + dy * dy)); a *= .5;
    const t = x; x = 1.6 * x + 1.2 * y; y = -1.2 * t + 1.6 * y;
  }
  return s;
}
// Размыв: каждая капля течёт вниз, срывает грунт на круче и бросает его внизу. H - Float32Array n*n, клетка = cell метров.
export function erode(H, n, {drops = 60000, cell = 4, steps = 48, rate = .28, deposit = .25, capacity = 5, evaporate = .025, inertia = .08, limit = .06, rnd = Math.random} = {}) {
  const S = 1 / cell; for (let i = 0; i < n * n; i++) H[i] *= S;
  for (let d = 0; d < drops; d++) {
    let x = 1 + rnd() * (n - 3), y = 1 + rnd() * (n - 3), vx = 0, vy = 0, w = 1, v = 1, m = 0;
    for (let k = 0; k < steps; k++) {
      const i = x | 0, j = y | 0, f = x - i, g = y - j, o = j * n + i, a = H[o], b = H[o + 1], c = H[o + n], e = H[o + n + 1], gx = (b - a) * (1 - g) + (e - c) * g, gy = (c - a) * (1 - f) + (e - b) * f, h = a * (1 - f) * (1 - g) + b * f * (1 - g) + c * (1 - f) * g + e * f * g;
      vx = vx * inertia - gx * (1 - inertia); vy = vy * inertia - gy * (1 - inertia); const l = Math.hypot(vx, vy); if (l < 1e-5) break; vx /= l; vy /= l;
      const X = x + vx, Y = y + vy; if (X < 1 || Y < 1 || X >= n - 2 || Y >= n - 2) break;
      const I = X | 0, J = Y | 0, F = X - I, G = Y - J, O = J * n + I, h2 = H[O] * (1 - F) * (1 - G) + H[O + 1] * F * (1 - G) + H[O + n] * (1 - F) * G + H[O + n + 1] * F * G, dh = h2 - h, cap = Math.max(-dh, .01) * v * w * capacity;
      let q; if (dh > 0 || m > cap) { q = Math.min(limit, dh > 0 ? Math.min(dh, m) : (m - cap) * deposit); m -= q; } else { q = -Math.min((cap - m) * rate, -dh, limit); m -= q;   /* limit: иначе под обрывом капля роняет всё разом и растут шипы */ }
      H[o] += q * (1 - f) * (1 - g); H[o + 1] += q * f * (1 - g); H[o + n] += q * (1 - f) * g; H[o + n + 1] += q * f * g;
      v = Math.sqrt(Math.max(.01, v * v - dh * 2)); w *= 1 - evaporate; x = X; y = Y;
    }
  }
  for (let i = 0; i < n * n; i++) H[i] *= cell; return H;
}
export function heightAt(H, n, size) { return (x, z) => { const u = Math.min(n - 1.001, Math.max(0, (x / size + .5) * (n - 1))), v = Math.min(n - 1.001, Math.max(0, (z / size + .5) * (n - 1))), i = u | 0, j = v | 0, f = u - i, g = v - j, o = j * n + i; return (H[o] * (1 - f) + H[o + 1] * f) * (1 - g) + (H[o + n] * (1 - f) + H[o + n + 1] * f) * g; }; }
export function terrainGeometry(H, n, size) {
  const g = new THREE.PlaneGeometry(size, size, n - 1, n - 1).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < n * n; i++) p.setY(i, H[i]); g.computeVertexNormals(); return g;
}
// Бесшовная карта шума: R - облачный, G - гребни, B - зерно, A - крупные пятна
let noiseTex; export function noiseMap() {
  if (noiseTex) return noiseTex; const N = 256, d = new Uint8Array(N * N * 4), per = (x, y, p) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), h = (a, b) => hash((a % p + p) % p + p * 7, (b % p + p) % p + p * 13); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let a = 0, b = 0, w = .5; for (let o = 0, p = 4; o < 6; o++, p *= 2, w *= .5) { const q = per(x / N * p, y / N * p, p); a += q * w; b += (1 - Math.abs(per(x / N * p, y / N * p + 31, p) * 2 - 1)) * w; } const o = (y * N + x) * 4; d[o] = a * 255; d[o + 1] = b * 255; d[o + 2] = per(x / 2, y / 2, 128) * 160 + hash(x, y) * 95; d[o + 3] = per(x / N * 4, y / N * 4, 4) * 255; }
  noiseTex = new THREE.DataTexture(d, N, N); noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping; noiseTex.magFilter = THREE.LinearFilter; noiseTex.minFilter = THREE.LinearMipmapLinearFilter; noiseTex.generateMipmaps = true; noiseTex.anisotropy = 8; noiseTex.needsUpdate = true; return noiseTex;
}
// Слои по высоте, уклону и шуму: мокрый камень у воды -> трава -> осыпь -> скала -> снег. Трипланар: на отвесе камень не тянется.
export function mountainMaterial({snow = 380, grass = 190, water = 0, scale = 1, colors = {}} = {}) {
  const C = {rock: '#5d574f', rock2: '#8a8174', scree: '#6d665a', grass: '#4b5230', dry: '#76683f', snow: '#cfd6dd', ...colors}, m = new THREE.MeshStandardMaterial({roughness: .9});
  const U = {tN: {value: noiseMap()}, uH: {value: new THREE.Vector4(snow, grass, water, scale)}}; for (const k in C) U['c_' + k] = {value: new THREE.Color(C[k])};
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.vertexShader = 'varying vec3 vWp,vWn;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=(modelMatrix*vec4(position,1.)).xyz;vWn=normalize(mat3(modelMatrix)*normal);');
    s.fragmentShader = `varying vec3 vWp,vWn;uniform sampler2D tN;uniform vec4 uH;uniform vec3 ${Object.keys(C).map(k => 'c_' + k).join(',')};
      vec4 tri_(vec3 p,vec3 b){return texture2D(tN,p.zy)*b.x+texture2D(tN,p.xz)*b.y+texture2D(tN,p.xy)*b.z;}
      float hgt_(vec3 p,vec3 b){vec4 a=tri_(p*.011*uH.w,b),c=tri_(p*.061*uH.w,b),d=tri_(p*.37*uH.w,b);return a.g*5.+c.g*1.5+c.r*.6+d.g*.22+d.b*.05;}\n` + s.fragmentShader
      .replace('#include <map_fragment>', `vec3 wn=normalize(vWn),bw=pow(abs(wn),vec3(5.));bw/=bw.x+bw.y+bw.z;vec4 n1=tri_(vWp*.004*uH.w,bw),n2=tri_(vWp*.031*uH.w,bw),n3=tri_(vWp*.21*uH.w,bw);
        float far_=smoothstep(900.,120.,distance(cameraPosition,vWp)),up=wn.y+(n2.r-.5)*.22+(n1.r-.5)*.15,h=vWp.y+(n1.r-.5)*150.+(n2.g-.5)*50.;
        float st=texture2D(tN,vec2((vWp.y+n1.r*46.)*.017,n1.a*.3)).r; // пласты породы
        vec3 rk=mix(c_rock,c_rock2,smoothstep(.32,.68,st*.55+n2.g*.45))*(.62+.62*n2.r)*(.80+.40*mix(.5,n3.g,far_));
        float sc=smoothstep(.62,.76,up),gr=smoothstep(.72,.84,up)*smoothstep(uH.y+60.,uH.y-70.,h);
        vec3 col=mix(rk,c_scree*(.7+.6*n3.r),sc*.8);col=mix(col,mix(c_grass,c_dry,smoothstep(.40,.62,n1.a*.5+n2.r*.5))*(.65+.7*n3.r),gr);
        float sn=smoothstep(uH.x-40.,uH.x+70.,h)*smoothstep(.50,.68,up+(h-uH.x)*.0006);col=mix(col,c_snow*(.86+.18*n2.r),sn);
        float wet=smoothstep(uH.z+9.,uH.z+1.,vWp.y+(n2.r-.5)*6.);col*=mix(1.,.42,wet);diffuseColor.rgb=col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.90,.72,sn),.42,wet);')
      .replace('#include <normal_fragment_maps>', `{vec3 q=vWp+vec3(0.);float e=max(.12,distance(cameraPosition,vWp)*.0016),h0=hgt_(q,bw);vec3 g=vec3(hgt_(q+vec3(e,0,0),bw),hgt_(q+vec3(0,e,0),bw),hgt_(q+vec3(0,0,e),bw))-h0;g/=e;g-=wn*dot(g,wn);
        normal=normalize(mat3(viewMatrix)*normalize(wn-g*mix(1.05,.30,max(sn,gr*.7))));}`);
  };
  m.userData.uniforms = U; return m;
}
