// Проверка: node check.mjs  (рядом нужны @recast-navigation/core и /generators)
import { init } from '@recast-navigation/core';
import { buildNav, createNav } from './nav.mjs';
await init();
// Поле 40×40 м, поперёк стена высотой 6 м с проходом у края z > 14.
const n = 81, step = .5, P = [], I = [];
const y = (x, z) => Math.abs(x) < 1 && z < 14 ? 6 : 0;
for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i * step - 20, z = j * step - 20; P.push(x, y(x, z), z); }
for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; I.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
let bad = 0;
const ok = (c, m) => { console.log(c ? 'ок ' : 'НЕТ', m); if (!c) bad++; };
for (const tile of [0, 32]) {
  const nav = createNav(buildNav(new Float32Array(P), new Uint32Array(I), { tile })), kind = tile ? 'плитками' : 'целиком';
  const way = nav.path({ x: -12, y: 0, z: 0 }, { x: 12, y: 0, z: 0 });
  ok(way.length > 2 && way.some(p => p.z > 13), `${kind}: путь обходит стену, точек ${way.length}`);
  ok(Math.hypot(way.at(-1).x - 12, way.at(-1).z) < .5, `${kind}: путь доходит до цели`);
  const herd = Array.from({ length: 12 }, (_, i) => nav.add({ x: -14 + i % 4 * 1.5, y: 0, z: (i / 4 | 0) * 1.5 }));
  herd.forEach(a => nav.go(a, { x: 12, y: 0, z: 0 }));
  let close = 9, wall = 0;
  for (let t = 0; t < 60 * 25; t++) {
    nav.update(1 / 60);
    const at = herd.map(a => nav.at(a));
    at.forEach((p, i) => { if (Math.abs(p.x) < 1 && p.z < 13.5) wall++; for (let j = 0; j < i; j++) close = Math.min(close, Math.hypot(p.x - at[j].x, p.z - at[j].z)); });
  }
  const there = herd.filter(a => nav.at(a).x > 6).length;
  ok(there === 12, `${kind}: дошли ${there} из 12`);
  ok(!wall, `${kind}: сквозь стену никто не прошёл`);
  ok(close > .5, `${kind}: ближе всего звери сошлись на ${close.toFixed(2)} м при радиусе 0.5`);
  nav.destroy();
}
process.exit(bad ? 1 : 0);
