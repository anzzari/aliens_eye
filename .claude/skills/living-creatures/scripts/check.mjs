import * as THREE from 'three';
import {createFlock} from './flock.mjs'; import {hunterTree, think} from './brain.mjs'; import {springChain} from './spring-bones.mjs';
let bad = 0; const ok = (c, t) => { console.log(c ? 'ок ' : 'ПЛОХО', t); if (!c) bad++; };
let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
{ // стая
  const f = createFlock({count: 300, spread: 60, rnd}), nb = () => { let m = 1e9, v = [0, 0, 0]; for (let i = 0; i < f.count; i++) { for (let k = 0; k < 3; k++) v[k] += f.V[i * 3 + k] / Math.hypot(f.V[i * 3], f.V[i * 3 + 1], f.V[i * 3 + 2]) / f.count; for (let j = 0; j < i; j++) m = Math.min(m, Math.hypot(f.P[i * 3] - f.P[j * 3], f.P[i * 3 + 1] - f.P[j * 3 + 1], f.P[i * 3 + 2] - f.P[j * 3 + 2])); } return [m, Math.hypot(...v)]; };
  const o0 = nb()[1]; f.goal = [400, 60, 0]; for (let i = 0; i < 900; i++) f.update(1 / 60); const [m, o] = nb();
  ok(o > .8 && o > o0, `стая летит в одну сторону: ${o0.toFixed(2)} -> ${o.toFixed(2)}`); ok(m > .25, `не слипаются, ближайшие ${m.toFixed(2)} м`);
  const c = [0, 1, 2].map(k => { let q = 0; for (let i = 0; i < f.count; i++) q += f.P[i * 3 + k] / f.count; return q; }); f.goal = c; f.threats = [{pos: c, r: 25}];
  for (let i = 0; i < 120; i++) f.update(1 / 60); let ins = 0; for (let i = 0; i < f.count; i++) if (Math.hypot(...[0, 1, 2].map(k => f.P[i * 3 + k] - c[k])) < 8) ins++; ok(ins < 15, `от хищника разлетелись, рядом осталось ${ins}`);
  const t = performance.now(), g = createFlock({count: 1000, spread: 90, rnd}); for (let i = 0; i < 30; i++) g.update(1 / 60); console.log('    1000 птиц:', ((performance.now() - t) / 30).toFixed(1), 'мс на кадр');
}
{ // хищник
  const foe = {x: 0, z: 34, noise: .3}, b = {x: 0, z: 0, yaw: 0, energy: 100, foe, rnd}, T = hunterTree(), log = []; const run = (t, f) => { for (let i = 0; i < t * 60; i++) { f && f(i / 60); const d = think(b, T, 1 / 60); if (log.at(-1) != d) log.push(d); } };
  run(24); ok(log.join(' ').startsWith('крадётся бросок'), 'порядок: ' + log.join(' > ')); ok(b.hits > 1, 'достал и бьёт раз: ' + b.hits);
  foe.x = b.x + 90; foe.z = b.z; const n = log.length; run(12); ok(log.slice(n - 1).includes('ищет') && log.at(-1) == 'бродит', 'потерял из виду: ' + log.slice(n).join(' > '));
  const c = {x: 0, z: 0, yaw: Math.PI, energy: 100, foe: {x: 0, z: 30}, rnd}; think(c, T, 1 / 60); ok(!c.seen, 'спиной не видит');
}
{ // хвост
  const root = new THREE.Object3D(), ch = []; let p = root; for (let i = 0; i < 6; i++) { const b = new THREE.Bone(); b.position.set(0, 0, i ? -.2 : 0); p.add(b); ch.push(b); p = b; }
  const S = springChain(ch, {end: new THREE.Vector3(0, 0, -.2), gravity: 0}), tip = () => { root.updateMatrixWorld(true); return new THREE.Vector3(0, 0, -.2).applyMatrix4(ch[5].matrixWorld).sub(root.position); };
  for (let i = 0; i < 60; i++) S.update(1 / 60); const r = tip(); let lag = 0;
  for (let i = 0; i < 30; i++) { root.position.x += 5 / 60; S.update(1 / 60); lag = Math.min(lag, tip().x); } ok(lag < -.15, `при рывке вбок кончик отстаёт на ${(-lag).toFixed(2)} м`);
  for (let i = 0; i < 400; i++) S.update(1 / 60); ok(tip().distanceTo(r) < .02, 'потом возвращается на место'); ok(Math.abs(ch.reduce((l, b, i) => i ? l + b.getWorldPosition(new THREE.Vector3()).distanceTo(ch[i - 1].getWorldPosition(new THREE.Vector3())) : l, 0) - 1) < 1e-3, 'хвост не растягивается');
}
globalThis.process?.exit?.(bad ? 1 : 0);
