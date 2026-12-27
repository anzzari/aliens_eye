// Поиск пути и толпа. Сначала: await init() из @recast-navigation/core.
import { Crowd, NavMeshQuery } from '@recast-navigation/core';
import { generateSoloNavMesh, generateTiledNavMesh } from '@recast-navigation/generators';

// Размеры зверя в метрах. cs/ch — ячейка сетки: мельче точнее, но дольше строится.
export function buildNav(positions, indices, { radius = .5, height = 1.6, climb = .5, slope = 45, cell = radius / 2, tile = 0 } = {}) {
  const ch = cell / 2;
  const config = {
    cs: cell, ch,
    walkableSlopeAngle: slope,               // градусы, остальное ниже — в ячейках
    walkableHeight: Math.ceil(height / ch),
    walkableClimb: Math.floor(climb / ch),
    walkableRadius: Math.ceil(radius / cell),
  };
  const r = tile ? generateTiledNavMesh(positions, indices, { ...config, tileSize: tile }) : generateSoloNavMesh(positions, indices, config);
  if (!r.success) throw new Error('навигация не построилась: ' + r.error);
  return r.navMesh;
}

export function createNav(navMesh, { maxAgents = 64, maxRadius = 1 } = {}) {
  const query = new NavMeshQuery(navMesh), crowd = new Crowd(navMesh, { maxAgents, maxAgentRadius: maxRadius });
  const STEP = 1 / 60, was = new Map();
  let rest = 0;
  const near = (p, r = 4) => {
    const c = query.findClosestPoint(p, { halfExtents: { x: r, y: r * 2, z: r } });
    return c.success && c.polyRef ? c.point : null;
  };
  return {
    query, crowd, near,
    path(from, to) {                         // [] — дороги нет; последняя точка может не дойти до цели
      const a = near(from), b = near(to);
      if (!a || !b) return [];
      const r = query.computePath(a, b);
      return r.success ? r.path : [];
    },
    add(at, { radius = .5, height = 1.6, speed = 4, accel = 10 } = {}) {
      const p = near(at);
      if (!p) return null;
      const agent = crowd.addAgent(p, { radius, height, maxSpeed: speed, maxAcceleration: accel,
        collisionQueryRange: radius * 12, pathOptimizationRange: radius * 30, separationWeight: 1 });
      was.set(agent, agent.position());
      return agent;
    },
    go(agent, to) { const p = near(to); return !!p && agent.requestMoveTarget(p); },
    remove(agent) { was.delete(agent); crowd.removeAgent(agent); },
    update(dt) {
      rest = Math.min(rest + dt, .1);
      while (rest >= STEP) {
        for (const a of was.keys()) was.set(a, a.position());
        crowd.update(STEP);
        rest -= STEP;
      }
    },
    // Плавное положение для рисования. agent.interpolatedPosition не годится: при dt, равном шагу, он стоит на месте.
    at(agent) {
      const a = was.get(agent), b = agent.position(), t = rest / STEP;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
    },
    destroy() { crowd.destroy(); query.destroy(); navMesh.destroy(); },
  };
}
