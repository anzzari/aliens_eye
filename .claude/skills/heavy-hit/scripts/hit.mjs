// Тяжёлый удар: слои поверх готовой атаки. Каждый слой включается отдельно, движение героя не меняется.
//   const H = createHitFeel({scene, camera, sound: (имя, точка, сила) => ...});
//   кадр: const dt = H.time(realDt);  игра.шаг(dt);  H.before();  renderer.render(...);  H.after();
//   удар: H.hit({target: модель, point, dir, power: 0..1, kind: 'flesh' | 'stone' | 'metal'});
import * as THREE from 'three';
const v = new THREE.Vector3(), u = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
const LOOK = {
  flesh: {spark: [1.5, .62, .28], n: 26, dust: [.42, .36, .30], flash: [.95, .80, .66]},
  stone: {spark: [2.2, 1.25, .55], n: 46, dust: [.46, .44, .42], flash: [.85, .84, .80]},
  metal: {spark: [4.2, 2.5, 1.0], n: 80, dust: [.30, .30, .32], flash: [.95, .90, .80]},
};
export function createHitFeel({scene, camera, sound = null, light = .6, max = 260, layers = {}} = {}) {
  const on = {stop: true, react: true, flash: true, shake: true, sparks: true, dust: true, ...layers};
  // --- искры: вытянутые вдоль скорости полоски, один вызов на все
  const sg = new THREE.InstancedBufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0], 3)); sg.setIndex([0, 1, 2, 2, 1, 3]);
  const at = (g, n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
  const sP = at(sg, 'iP', 3), sV = at(sg, 'iV', 3), sC = at(sg, 'iC', 4); sg.instanceCount = 0;
  const sm = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 iP,iV;attribute vec4 iC;varying vec4 vC;varying vec2 vU;void main(){vC=iC;vU=vec2(position.x,position.y);
      vec4 a=viewMatrix*vec4(iP,1.),b=viewMatrix*vec4(iP-iV*.022,1.);vec2 d=normalize(a.xy/-a.z-b.xy/-b.z+1e-5),n=vec2(-d.y,d.x);vec4 p=mix(b,a,position.x);
      p.xy+=n*position.y*.0065*(.35+.65*position.x);gl_Position=projectionMatrix*p;}`,
    fragmentShader: `varying vec4 vC;varying vec2 vU;void main(){float k=(1.-vU.y*vU.y)*vU.x*vU.x;gl_FragColor=vec4(vC.rgb*k*vC.a,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  const sparks = new THREE.Mesh(sg, sm); sparks.frustumCulled = false; sparks.renderOrder = 20; scene.add(sparks);
  // --- пыль и пар: мягкие клубы с шумом
  const dg = new THREE.InstancedBufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); dg.setIndex([0, 1, 2, 2, 1, 3]);
  const dP = at(dg, 'iP', 4), dC = at(dg, 'iC', 4), dS = at(dg, 'iS', 1); dg.instanceCount = 0;
  const dm = new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {uL: {value: light}},
    vertexShader: `attribute vec4 iP,iC;attribute float iS;varying vec4 vC;varying vec2 vU;varying float vS;void main(){vC=iC;vU=position.xy;vS=iS;vec4 p=viewMatrix*vec4(iP.xyz,1.);p.xy+=position.xy*iP.w;gl_Position=projectionMatrix*p;}`,
    fragmentShader: `uniform float uL;varying vec4 vC;varying vec2 vU;varying float vS;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      void main(){vec2 p=vU*1.7+vS*17.;float f=n(p)*.5+n(p*2.1)*.3+n(p*4.3)*.2,r=length(vU);float a=smoothstep(1.,.1,r+(f-.5)*.9)*vC.a;if(a<.004)discard;gl_FragColor=vec4(vC.rgb*uL*(.75+.5*f),a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  const dust = new THREE.Mesh(dg, dm); dust.frustumCulled = false; dust.renderOrder = 19; scene.add(dust);
  const S = [], C = [], react = new Map(), glow = new Map(); let stop = 0, slow = 0, trauma = 0, T = 0, saved = null;
  const kick = new THREE.Vector3(), kv = new THREE.Vector3(), rnd = (a, b) => a + Math.random() * (b - a);
  const mats = o => { const m = new Set(); o.traverse(x => x.material && (Array.isArray(x.material) ? x.material : [x.material]).forEach(k => k.emissive && m.add(k))); return m; };
  const api = {
    on, light: dm.uniforms.uL,                        // light.value: яркость дня, чтобы пыль не светилась ночью
    scale: 1,                                     // scale: настройка «тряска» 0..1 из меню
    hit({target, point, dir, power = .6, kind = 'flesh'}) {
      const L = LOOK[kind] || LOOK.flesh, d = u.copy(dir).normalize().clone(), p = Math.min(1, Math.max(0, power));
      if (on.stop) { stop = Math.max(stop, .035 + .075 * p); slow = .10 * p; }                       // 1. время замирает на миг
      if (on.react && target) react.set(target, {t: 0, p, d, w: rnd(-1, 1)});                          // 2. тело отдаёт назад
      if (on.flash && target) { let g = glow.get(target); g || glow.set(target, g = {m: [...mats(target)].map(m => ({m, c: m.emissive.clone(), i: m.emissiveIntensity}))}); g.t = 0; g.p = p; g.k = L.flash; } // 3. вспышка
      if (on.shake) { trauma = Math.min(1, trauma + .35 + .5 * p); kv.addScaledVector(d, 1.9 * p); }  // 4. камера: толчок по удару + дрожь
      if (on.sparks) for (let i = 0, n = L.n * (.5 + p); i < n && S.length < max; i++) {               // 5. искры веером вперёд
        v.set(rnd(-1, 1), rnd(-.5, 1.1), rnd(-1, 1)).multiplyScalar(.75).add(d).normalize().multiplyScalar(rnd(2.5, 11) * (.6 + .6 * p));
        S.push({p: point.clone(), v: v.clone(), t: 0, l: rnd(.12, .5), c: L.spark, b: rnd(.5, 1.3)});
      }
      if (on.dust) for (let i = 0, n = 7 + 12 * p; i < n && C.length < max; i++) {                     // 6. пыль или шерсть
        v.set(rnd(-1, 1), rnd(-.2, .9), rnd(-1, 1)).multiplyScalar(1.1).addScaledVector(d, 1.6);
        C.push({p: point.clone().addScaledVector(v, .06), v: v.clone(), t: 0, l: rnd(.5, 1.2), r: rnd(.07, .16), g: rnd(.35, .8), c: L.dust, s: Math.random(), a: rnd(.18, .42) * (.5 + p * .5)});
      }
      sound?.(kind, point, p);
    },
    // Сколько времени отдать игре. Сами эффекты живут по настоящим часам, поэтому тряска не замирает вместе с миром.
    time(dt) {
      dt = Math.min(dt, .05); T += dt; let k = 1;
      if (stop > 0) { stop -= dt; k = .04; } else if (slow > 0) { slow -= dt; k = .45; }
      trauma = Math.max(0, trauma - dt * 2.1); kv.addScaledVector(kick, -260 * dt).multiplyScalar(Math.exp(-17 * dt)); kick.addScaledVector(kv, dt);
      for (const [o, r] of react) if ((r.t += dt * (stop > 0 ? .25 : 1)) > .7) react.delete(o);
      for (const [o, g] of glow) if ((g.t += dt) > .16) { for (const m of g.m) { m.m.emissive.copy(m.c); m.m.emissiveIntensity = m.i; } glow.delete(o); }
      let n = 0; const w = dt * (stop > 0 ? .3 : 1);
      for (let i = S.length; i--;) { const s = S[i]; if ((s.t += w) > s.l) { S.splice(i, 1); continue; } s.v.y -= 9.8 * w; s.v.multiplyScalar(Math.exp(-2.2 * w)); s.p.addScaledVector(s.v, w); }
      for (const s of S) { const a = 1 - s.t / s.l; sP.setXYZ(n, s.p.x, s.p.y, s.p.z); sV.setXYZ(n, s.v.x, s.v.y, s.v.z); sC.setXYZW(n, s.c[0], s.c[1] * (.35 + .65 * a), s.c[2] * a, a * s.b); n++; } // остывая, искра краснеет
      sg.instanceCount = n; sP.needsUpdate = sV.needsUpdate = sC.needsUpdate = true; n = 0;
      for (let i = C.length; i--;) { const c = C[i]; if ((c.t += w) > c.l) { C.splice(i, 1); continue; } c.v.multiplyScalar(Math.exp(-3.2 * w)); c.p.addScaledVector(c.v, w); }
      for (const c of C) { const a = c.t / c.l; dP.setXYZW(n, c.p.x, c.p.y, c.p.z, c.r + c.g * Math.sqrt(a)); dC.setXYZW(n, ...c.c, c.a * (1 - a) * Math.min(1, a * 12)); dS.setX(n, c.s); n++; }
      dg.instanceCount = n; dP.needsUpdate = dC.needsUpdate = dS.needsUpdate = true;
      return dt * k;
    },
    before() {                                        // поверх позы кадра, после игры и до рендера
      for (const [o, r] of react) {
        const a = Math.exp(-r.t * 7.5) * Math.sin(Math.min(r.t * 26, 1.571) + Math.max(0, r.t - .06) * 13) * r.p;   // рывок и пружина назад
        r.pos = o.position.clone(); r.q = o.quaternion.clone(); u.set(r.d.z, 0, -r.d.x).normalize();
        o.position.addScaledVector(r.d, a * .16); o.quaternion.premultiply(q.setFromAxisAngle(u, a * .30)).premultiply(q.setFromAxisAngle(v.set(0, 1, 0), a * .22 * r.w));
      }
      for (const [, g] of glow) { const a = Math.max(0, 1 - g.t / .13) ** 1.5 * (.22 + .36 * g.p); for (const m of g.m) { m.m.emissive.setRGB(g.k[0] * a, g.k[1] * a, g.k[2] * a); m.m.emissiveIntensity = 1; } }
      saved = {p: camera.position.clone(), q: camera.quaternion.clone()}; const s = trauma * trauma * api.scale, f = (a, b) => Math.sin(T * a + b) * .6 + Math.sin(T * a * 1.73 + b * 2.1) * .4;
      camera.position.addScaledVector(kick, api.scale); camera.quaternion.multiply(q.setFromEuler(e.set(f(47, 1) * s * .022, f(53, 4) * s * .022, f(41, 7) * s * .035))); camera.updateMatrixWorld();
    },
    after() {                                         // вернуть всё, как было: игра не заметит
      for (const [o, r] of react) if (r.pos) { o.position.copy(r.pos); o.quaternion.copy(r.q); }
      if (saved) { camera.position.copy(saved.p); camera.quaternion.copy(saved.q); camera.updateMatrixWorld(); saved = null; }
    },
    get busy() { return S.length + C.length + react.size + glow.size + trauma > 0; },
    dispose() { scene.remove(sparks, dust); sg.dispose(); sm.dispose(); dg.dispose(); dm.dispose(); },
  };
  return api;
}
// След клинка, когтей или рогов: лента по пути двух точек (основание и остриё) за последние доли секунды.
export function createTrail({scene, life = .14, color = [1.5, 1.35, 1.15], max = 48}) {
  const g = new THREE.BufferGeometry(), P = new THREE.BufferAttribute(new Float32Array(max * 6), 3), A = new THREE.BufferAttribute(new Float32Array(max * 4), 2), I = [];
  for (let i = 0; i < max - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  P.setUsage(THREE.DynamicDrawUsage); A.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', P); g.setAttribute('aT', A); g.setIndex(I);
  const m = new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: {uC: {value: new THREE.Color(...color)}},
    vertexShader: 'attribute vec2 aT;varying vec2 vT;void main(){vT=aT;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 uC;varying vec2 vT;void main(){float a=pow(1.-vT.x,1.6)*smoothstep(0.,.7,vT.y)*smoothstep(1.02,.9,vT.y);gl_FragColor=vec4(uC*a*.8,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 18; scene.add(mesh); let L = [];
  return {
    mesh, push(base, tip) { L.unshift({b: base.clone(), e: tip.clone(), t: 0}); if (L.length > max) L.pop(); },
    update(dt) { for (const s of L) s.t += dt; L = L.filter(s => s.t < life); L.forEach((s, i) => { P.setXYZ(i * 2, s.b.x, s.b.y, s.b.z); P.setXYZ(i * 2 + 1, s.e.x, s.e.y, s.e.z); A.setXY(i * 2, s.t / life, 0); A.setXY(i * 2 + 1, s.t / life, 1); }); g.setDrawRange(0, Math.max(0, L.length - 1) * 6); P.needsUpdate = A.needsUpdate = true; },
    dispose() { scene.remove(mesh); g.dispose(); m.dispose(); },
  };
}
