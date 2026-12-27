import * as THREE from 'three'; import {createHitFeel, createTrail} from './hit.mjs';
let bad = 0; const ok = (c, t) => { console.log(c ? 'ок ' : 'ПЛОХО', t); if (!c) bad++; };
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), foe = new THREE.Group(), m = new THREE.MeshStandardMaterial({emissive: '#010203'}); foe.add(new THREE.Mesh(new THREE.BufferGeometry(), m)); foe.position.set(1, 0, 2); scene.add(foe);
const names = []; const H = createHitFeel({scene, camera, sound: n => names.push(n)}), dt = 1 / 60, p0 = foe.position.clone(), c0 = camera.position.clone(), e0 = m.emissive.clone();
H.hit({target: foe, point: new THREE.Vector3(1, 1, 2), dir: new THREE.Vector3(0, 0, 1), power: 1, kind: 'metal'});
let lost = 0, back = 0, cam = 0, lit = 0, clean = true, stopT = 0;
for (let i = 0; i < 90; i++) { const g = H.time(dt); lost += dt - g; if (g < dt * .1) stopT += dt; H.before(); back = Math.max(back, foe.position.z - p0.z); cam = Math.max(cam, camera.position.distanceTo(c0)); lit = Math.max(lit, m.emissive.r); H.after(); clean &&= foe.position.equals(p0) && camera.position.equals(c0); }
ok(stopT > .08 && stopT < .15, `мир замер на ${(stopT * 1000).toFixed(0)} мс`); ok(back > .05, `тело отлетает на ${(back * 100).toFixed(0)} см`); ok(cam > .02 && cam < .3, `камера толкнулась на ${(cam * 100).toFixed(0)} см`); ok(lit > .3 && lit <= 1, `вспышка ${lit.toFixed(2)}, не белее белого`);
ok(clean, 'после кадра тело и камера на своих местах'); ok(m.emissive.equals(e0), 'цвет материала вернулся'); for (let i = 0; i < 60; i++) H.time(dt); ok(!H.busy, 'всё погасло само'); ok(names[0] == 'metal', 'звук позван');
H.scale = 0; H.hit({target: foe, point: p0, dir: new THREE.Vector3(1, 0, 0)}); H.time(dt); H.before(); ok(camera.position.equals(c0), 'тряска 0 в настройках: камера стоит'); H.after();
const t = createTrail({scene}); for (let i = 0; i < 30; i++) { t.push(new THREE.Vector3(i, 0, 0), new THREE.Vector3(i, 1, 0)); t.update(dt); } ok(t.mesh.geometry.drawRange.count > 0 && t.mesh.geometry.drawRange.count < 60, 'след короткий и сам тает'); globalThis.process?.exit?.(bad ? 1 : 0);
