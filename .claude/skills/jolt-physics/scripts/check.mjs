// Проверка: node check.mjs  (рядом нужен установленный jolt-physics)
import initJolt from 'jolt-physics';
import { createWorld } from './jolt-world.mjs';
const Jolt = await initJolt();
const free = () => Jolt.JoltInterface.prototype.sGetFreeMemory();
const n = 64, h = (x, z) => Math.sin(x * .2) * 2 + z * .1;
const H = new Float32Array(n * n);
for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) H[z * n + x] = h(x, z);
function run() {
  const w = createWorld(Jolt), ground = w.terrain(H, n, 1);
  const box = w.box([.5, .5, .5], [39, 14, 20]), ball = w.ball(.5, [30, 14, 40]);
  for (let i = 0; i < 90; i++) w.update(1 / 60);
  const out = [box, ball].map(b => { const p = b.GetPosition(); return [p.GetX(), p.GetY(), p.GetZ()]; });
  for (const b of [box, ball, ground]) w.remove(b);
  w.destroy();
  return out;
}
const first = run(), before = free();
run(); run();
let bad = 0;
const ok = (c, m) => { console.log(c ? 'ок ' : 'НЕТ', m); if (!c) bad++; };
for (const [i, p] of first.entries()) {
  const gap = p[1] - h(p[0], p[2]);
  ok(gap > .2 && gap < 1.2, `тело ${i} лежит на рельефе, зазор ${gap.toFixed(2)} м`);
}
ok(before - free() === 0, `память не течёт: ${before - free()} байт за два мира`);
process.exit(bad ? 1 : 0);
