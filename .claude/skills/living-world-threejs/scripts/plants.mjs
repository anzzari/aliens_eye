// Заросли: диски Пуассона ставят растения без рядов и куч, L-система отращивает дерево по правилам.
import * as THREE from 'three';
// Точки не ближе r друг к другу, но без пустот (Бридсон). r - число или функция (x, z) => расстояние: гуще у воды, реже на скалах.
export function poisson({x0, z0, x1, z1, r, max = 4000, tries = 24, ok = null, rnd = Math.random}) {
  const R = typeof r == 'function' ? r : () => r, P = [], A = []; let m = Infinity; for (let i = 0; i < 64; i++) m = Math.min(m, R(x0 + rnd() * (x1 - x0), z0 + rnd() * (z1 - z0)));
  const c = m / Math.SQRT2, G = new Map(), k = (i, j) => i * 100003 + j, near = (x, z, q) => { const n = Math.ceil(q / c), a = Math.floor((x - x0) / c), b = Math.floor((z - z0) / c); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const p of G.get(k(a + i, b + j)) || []) if (Math.hypot(p.x - x, p.z - z) < Math.min(q, p.r)) return true; return false; };
  const add = (x, z) => { const p = {x, z, r: R(x, z)}, g = k(Math.floor((x - x0) / c), Math.floor((z - z0) / c)); P.push(p); A.push(p); G.has(g) ? G.get(g).push(p) : G.set(g, [p]); };
  add(x0 + rnd() * (x1 - x0), z0 + rnd() * (z1 - z0));
  while (A.length && P.length < max) { const i = rnd() * A.length | 0, p = A[i]; let y = false; for (let t = 0; t < tries; t++) { const a = rnd() * 6.2832, d = p.r * (1 + rnd()), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (x < x0 || z < z0 || x > x1 || z > z1 || near(x, z, R(x, z))) continue; add(x, z); y = true; break; } if (!y) A.splice(i, 1); }
  return ok ? P.filter(p => ok(p.x, p.z)) : P;
}
// L-система: строка переписывается по правилам. Правило - строка или список вариантов, тогда деревья разные.
export function rewrite(axiom, rules, n, rnd = Math.random) { let s = axiom; for (let i = 0; i < n; i++) { let o = ''; for (const c of s) { const r = rules[c]; o += r === undefined ? c : Array.isArray(r) ? r[rnd() * r.length | 0] : r; } s = o; } return s; }
export const TREES = {
  jungle: {axiom: 'FFFFA', rules: {A: ['[&FFB]///[&FFB]////[&FFB]FA', '[&FFB]/////[&FB]FFA', '[&FFFB]//[&FFB]FA'], B: ['[+FB][-FB]FL', '[&FB]/[&FB]L', '[+FL]F[-FB]L']}, n: 5, step: .78, angle: 38, r: .30, thin: .80, droop: .02, leaf: .95},
  bush: {axiom: 'A', rules: {A: ['[&FL]///[&FL]///[&FA]//[&FL]FA', '[&FA]////[&FL]FL']}, n: 5, step: .22, angle: 48, r: .035, thin: .84, droop: -.03, leaf: .5},
};
// Черепаха идёт по строке: F - вперёд, +- & / - повороты, [ ] - ветка, L - пучок листьев. Возвращает {wood, leaves:[{p, n, s}]}
export function grow(spec, rnd = Math.random, sides = 7) {
  const s = rewrite(spec.axiom, spec.rules, spec.n, rnd), P = [], N = [], UV = [], I = [], L = [], q = new THREE.Quaternion(), ax = {'+': [0, 0, 1, 1], '-': [0, 0, 1, -1], '&': [1, 0, 0, 1], '/': [0, 1, 0, 1]}, v = new THREE.Vector3(), a = spec.angle * Math.PI / 180, st = [];
  let t = {p: new THREE.Vector3(), q: new THREE.Quaternion(), r: spec.r, ring: -1, l: 0};
  const ring = t => { const o = P.length / 3; for (let i = 0; i <= sides; i++) { const b = i / sides * 6.2832; v.set(Math.cos(b), 0, Math.sin(b)).applyQuaternion(t.q); const w = t.r * (1 + .12 * Math.sin(b * 3 + t.l * 2)) * (t.l < .1 && spec.r > .1 ? 1.7 : 1); P.push(t.p.x + v.x * w, t.p.y + v.y * w, t.p.z + v.z * w); N.push(v.x, v.y, v.z); UV.push(i / sides * 2, t.l); } return o; };
  for (const c of s) {
    if (c == 'F') { if (t.ring < 0) t.ring = ring(t); const d = spec.step * (.75 + rnd() * .5); q.setFromEuler(new THREE.Euler((rnd() - .5) * .28, rnd() * .6, (rnd() - .5) * .28)); t.q.multiply(q);
      v.set(0, 1, 0).applyQuaternion(t.q); const up = v.clone(); up.y -= spec.droop * (1 / Math.max(t.r, .02)) * .12; q.setFromUnitVectors(v, up.normalize()); t.q.premultiply(q); t.p = t.p.clone().addScaledVector(up, d); t.l += d; t.r *= Math.pow(spec.thin, .62); const o = ring(t); for (let i = 0; i < sides; i++) I.push(t.ring + i, o + i, t.ring + i + 1, t.ring + i + 1, o + i, o + i + 1); t.ring = o;
    } else if (c == '[') st.push({p: t.p.clone(), q: t.q.clone(), r: t.r, l: t.l}); else if (c == ']') { t = st.pop(); t.ring = -1; }
    else if (c == 'L') L.push({p: t.p.clone(), n: v.set(0, 1, 0).applyQuaternion(t.q).clone(), s: spec.leaf * (.7 + rnd() * .6)});
    else if (ax[c]) { const [x, y, z, g] = ax[c]; q.setFromAxisAngle(v.set(x, y, z), c == '/' ? 1.2 + rnd() * .9 : g * a * (.7 + rnd() * .6)); t.q.multiply(q); if (c != '/') { t.r *= .72; t.ring = -1; } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); return {wood: g, leaves: L, text: s};
}
// Пучки листьев: перекрёстные карточки. Нормали смотрят от центра кроны, поэтому крона светится объёмом, а не блестит плоскостями.
export function leafCards(L, {cards = 3, center = null, rnd = Math.random} = {}) {
  const P = [], N = [], UV = [], C = [], I = [], c = center || L.reduce((a, l) => a.add(l.p), new THREE.Vector3()).divideScalar(L.length || 1), e = new THREE.Euler(), q = new THREE.Quaternion(), v = new THREE.Vector3(), n = new THREE.Vector3();
  for (const l of L) for (let k = 0; k < cards; k++) { q.setFromEuler(e.set((rnd() - .5) * 1.5, rnd() * 6.28, (rnd() - .5) * 1.1)); n.copy(l.p).sub(c).normalize().addScaledVector(v.set(0, 1, 0), .5).normalize(); const o = P.length / 3, t = .7 + rnd() * .5; for (const [x, y] of [[-.5, -.15], [.5, -.15], [-.5, .85], [.5, .85]]) { v.set(x, y, 0).multiplyScalar(l.s).applyQuaternion(q).add(l.p); P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); UV.push(x + .5, (y + .15)); C.push(t, t * (.92 + rnd() * .1), t * .9); } I.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['uv', UV, 2], ['color', C, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(I); return g;
}
// Лист рисуется кистью на холсте: жилка, край, оттенки. kind: broad - широкие, fern - перистые
export function leafTexture(kind = 'broad', size = 512, rnd = Math.random) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.translate(size / 2, size * .98); g.scale(size, size);
  const leaf = (x, y, a, l, w, h) => { g.save(); g.translate(x, y); g.rotate(a); const G = g.createLinearGradient(-w, 0, w, 0); G.addColorStop(0, `hsl(${h},34%,${15 + rnd() * 6}%)`); G.addColorStop(.5, `hsl(${h - 6},38%,${27 + rnd() * 7}%)`); G.addColorStop(1, `hsl(${h + 4},34%,${18 + rnd() * 6}%)`); g.fillStyle = G; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-w, -l * .25, -w * .8, -l * .75, 0, -l); g.bezierCurveTo(w * .8, -l * .75, w, -l * .25, 0, 0); g.fill(); g.strokeStyle = `hsla(${h - 14},30%,42%,.7)`; g.lineWidth = .003; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -l * .95); for (let i = 1; i < 6; i++) { const t = -l * i / 6.5; g.moveTo(0, t); g.lineTo(-w * .5, t - l * .1); g.moveTo(0, t); g.lineTo(w * .5, t - l * .1); } g.stroke(); g.restore(); };
  if (kind == 'fern') { for (let i = 0; i < 26; i++) { const t = i / 26, l = .34 * Math.sin(Math.PI * Math.min(1, t * .9 + .13)); for (const s of [-1, 1]) leaf(Math.sin(t * 2) * .05, -t * .92 - .02, s * (1.25 - t * .5), l, .022, 92 + rnd() * 14); } } else for (let i = 0; i < 17; i++) { const a = (rnd() - .5) * 2.7, d = rnd() * .42; leaf(Math.sin(a) * d * .7, -.12 - Math.cos(a) * d - rnd() * .12, a * .9, .24 + rnd() * .14, .055 + rnd() * .03, 84 + rnd() * 26); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export function leafMaterial(map, time = {value: 0}) { // просвечивает на солнце и качается на ветру
  const m = new THREE.MeshStandardMaterial({map, alphaTest: .42, side: THREE.DoubleSide, roughness: .8, envMapIntensity: .6, vertexColors: true});
  m.onBeforeCompile = s => { s.uniforms.uT = time; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      {vec3 w_=(modelMatrix*vec4(position,1.)).xyz;
      #ifdef USE_INSTANCING
        w_=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      #endif
      float g_=.5+.5*sin(uT*.7+w_.x*.13);transformed+=vec3(sin(uT*1.9+w_.x*.7+w_.y),sin(uT*2.7+w_.z)*.4,cos(uT*1.6+w_.z*.8))*.05*g_*uv.y;}`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS>0
        {float b_=pow(max(dot(-normalize(vViewPosition),-directionalLights[0].direction)*-1.,0.),3.);reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*vec3(1.1,1.25,.45)*(.03+.22*b_);}
      #endif`); }; return m;
}
