// Пещеры и нависающие скалы: поверхность из функции объёма (родственник marching cubes - surface nets: гладче и без таблиц).
import * as THREE from 'three';
// f(x, y, z) < 0 внутри камня. box = [[x0,y0,z0],[x1,y1,z1]], step - размер ячейки.
export function carve(f, box, step = 1) {
  const [lo, hi] = box, n = [0, 1, 2].map(k => Math.ceil((hi[k] - lo[k]) / step) + 1), [X, Y, Z] = n, F = new Float32Array(X * Y * Z), id = new Int32Array(X * Y * Z).fill(-1), P = [], I = [], at = (i, j, k) => (k * Y + j) * X + i;
  for (let k = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) F[at(i, j, k)] = f(lo[0] + i * step, lo[1] + j * step, lo[2] + k * step);
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) { let m = 0; const v = []; for (let c = 0; c < 8; c++) { v[c] = F[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; if (v[c] < 0) m |= 1 << c; } if (!m || m == 255) continue;
    let x = 0, y = 0, z = 0, q = 0; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) { if (a & b) continue; const u = v[a], w = v[a | b]; if (u < 0 == w < 0) continue; const t = u / (u - w); x += (a & 1) + (b == 1 ? t : 0); y += (a >> 1 & 1) + (b == 2 ? t : 0); z += (a >> 2) + (b == 4 ? t : 0); q++; }
    id[at(i, j, k)] = P.length / 3; P.push(lo[0] + (i + x / q) * step, lo[1] + (j + y / q) * step, lo[2] + (k + z / q) * step); }
  const quad = (a, b, c, d, s) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; s ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
  for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) { const o = at(i, j, k), s = F[o] < 0; if (s != F[o + 1] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], s); if (s != F[o + X] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], s); if (s != F[o + X * Y] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], s); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };   // мягко сложить
export const smax = (a, b, k) => -smin(-a, -b, k);                                                                               // мягко вырезать: smax(скала, -ход, k)
export function tunnel(pts, r) { return (x, y, z) => { let m = 1e9; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz))); m = Math.min(m, Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t)); } return m - r; }; }
