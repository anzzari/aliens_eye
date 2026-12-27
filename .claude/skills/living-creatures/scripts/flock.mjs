// Стая (boids): каждый смотрит только на соседей. Три силы: не врезайся, лети в ту же сторону, держись вместе.
// Без графики: считает числа, рисуй чем угодно. Соседи ищутся по ячейкам, поэтому 1000 птиц идут без тормозов.
export function createFlock({count = 200, center = [0, 60, 0], spread = 20, near = 6, apart = 2.2, speed = [7, 14],
  force = 14, w = {apart: 1.9, align: 1.0, together: .8, goal: .5, flee: 5}, floor = null, rnd = Math.random} = {}) {
  const P = new Float32Array(count * 3), V = new Float32Array(count * 3), A = new Float32Array(count * 3), grid = new Map();
  for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) {
    P[i * 3 + k] = center[k] + (rnd() - .5) * spread; V[i * 3 + k] = (rnd() - .5) * (k == 1 ? 2 : 10);
  }
  const key = (x, y, z) => x * 73856093 ^ y * 19349663 ^ z * 83492791;
  const cell = v => Math.floor(v / near);
  return {
    count, P, V, goal: [...center], threats: [],                       // threats: [{pos:[x,y,z], r}] - от них разлетаются
    update(dt) {
      dt = Math.min(dt, .05); grid.clear();
      for (let i = 0; i < count; i++) {
        const k = key(cell(P[i * 3]), cell(P[i * 3 + 1]), cell(P[i * 3 + 2])); let g = grid.get(k); g || grid.set(k, g = []); g.push(i);
      }
      for (let i = 0; i < count; i++) {
        const a = i * 3, x = P[a], y = P[a + 1], z = P[a + 2], cx = cell(x), cy = cell(y), cz = cell(z);
        let n = 0, sx = 0, sy = 0, sz = 0, vx = 0, vy = 0, vz = 0, mx = 0, my = 0, mz = 0;
        for (let X = -1; X < 2; X++) for (let Y = -1; Y < 2; Y++) for (let Z = -1; Z < 2; Z++) {
          const g = grid.get(key(cx + X, cy + Y, cz + Z)); if (!g) continue;
          for (const j of g) {
            if (j == i || n > 24) continue; const b = j * 3, dx = x - P[b], dy = y - P[b + 1], dz = z - P[b + 2], d = Math.hypot(dx, dy, dz);
            if (d > near || d < 1e-6) continue; n++;
            if (d < apart) { const q = (apart - d) / apart / d; sx += dx * q; sy += dy * q; sz += dz * q; }
            vx += V[b]; vy += V[b + 1]; vz += V[b + 2]; mx += P[b]; my += P[b + 1]; mz += P[b + 2];
          }
        }
        let ax = sx * w.apart * force, ay = sy * w.apart * force, az = sz * w.apart * force;
        if (n) {
          ax += (vx / n - V[a]) * w.align + (mx / n - x) * w.together; ay += (vy / n - V[a + 1]) * w.align + (my / n - y) * w.together;
          az += (vz / n - V[a + 2]) * w.align + (mz / n - z) * w.together;
        }
        const g = this.goal, gx = g[0] - x, gy = g[1] - y, gz = g[2] - z, gd = Math.hypot(gx, gy, gz) || 1;
        ax += gx / gd * w.goal * force * .5; ay += gy / gd * w.goal * force * .5; az += gz / gd * w.goal * force * .5;
        for (const t of this.threats) {
          const dx = x - t.pos[0], dy = y - t.pos[1], dz = z - t.pos[2], d = Math.hypot(dx, dy, dz) || 1e-3;
          if (d < t.r) { const q = (1 - d / t.r) * w.flee * force / d; ax += dx * q; ay += dy * q; az += dz * q; }
        }
        if (floor) { const h = floor(x, z) + 3; if (y < h) ay += (h - y) * force; }
        A[a] = ax; A[a + 1] = ay; A[a + 2] = az;
      }
      for (let i = 0; i < count; i++) {
        const a = i * 3; for (let k = 0; k < 3; k++) V[a + k] += A[a + k] * dt;
        const s = Math.hypot(V[a], V[a + 1], V[a + 2]) || 1, q = Math.min(Math.max(s, speed[0]), speed[1]) / s;
        for (let k = 0; k < 3; k++) { V[a + k] *= q; P[a + k] += V[a + k] * dt; }
      }
    }
  };
}
