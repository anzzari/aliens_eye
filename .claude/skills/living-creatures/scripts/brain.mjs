// Дерево поведения: зверь каждый кадр спрашивает дерево сверху вниз, что делать.
// Узел - функция (b, dt) => 'ok' | 'no' | 'run'. b - «доска»: сам зверь и всё, что он знает.
export const OK = 'ok', NO = 'no', RUN = 'run';
// Выбор: первая ветка, которая не отказалась. Важное ставь выше.
export const pick = (...k) => (b, dt) => { for (const n of k) { const r = n(b, dt); if (r != NO) return r; } return NO; };
// По порядку: дальше, только если прошлое удалось. Условия проверяются заново каждый кадр.
export const seq = (...k) => (b, dt) => { for (const n of k) { const r = n(b, dt); if (r != OK) return r; } return OK; };
export const when = f => b => f(b) ? OK : NO;
export const act = f => (b, dt) => f(b, dt) || RUN;
export const not = n => (b, dt) => { const r = n(b, dt); return r == OK ? NO : r == NO ? OK : r; };
// Не чаще, чем раз в s секунд
export const cooldown = (s, n) => { const T = new WeakMap(); return (b, dt) => { const t = (T.get(b) ?? 0) - dt; T.set(b, t); if (t > 0) return NO; const r = n(b, dt); if (r == OK) T.set(b, s); return r; }; };
// Держать решение хотя бы s секунд, чтобы зверь не дёргался между двумя делами
export const commit = (s, n) => { const T = new WeakMap(); return (b, dt) => { const t = T.get(b) ?? 0, r = n(b, dt); if (r == RUN) { T.set(b, s); return RUN; } if (t > 0) { T.set(b, t - dt); return RUN; } return r; }; };

// Чувства: видит в угол обзора, слышит вблизи. blocked(a, b) - заслоняет ли скала.
export function senses(me, foe, {see = 40, angle = 110, hear = 10, blocked = () => false} = {}) {
  const dx = foe.x - me.x, dz = foe.z - me.z, d = Math.hypot(dx, dz);
  if (d < hear * (foe.noise ?? 1)) return {d, how: 'слух'};
  if (d > see * (foe.visible ?? 1)) return null;
  let a = Math.atan2(dx, dz) - me.yaw; a = Math.atan2(Math.sin(a), Math.cos(a));
  return Math.abs(a) < angle * Math.PI / 360 && !blocked(me, foe) ? {d, how: 'глаза'} : null;
}

// Готовый хищник: дремлет -> замечает -> крадётся -> бросок -> ищет там, где видел -> бродит.
export function hunterTree({attack = 2.2, rush = 14, lose = 6} = {}) {
  const sees = when(b => b.seen), go = (v, say) => act(b => { b.do = say; b.speed = v; b.aim = say == 'ищет' ? b.last : b.seen ? {x: b.foe.x, z: b.foe.z} : b.aim; return RUN; });
  return pick(
    seq(when(b => b.energy < 8 || b.rest), act(b => { b.rest = b.energy < 45; b.do = 'отдыхает'; b.speed = 0; b.aim = null; })),
    seq(sees, when(b => b.seen.d < attack), cooldown(1.2, b => { b.do = 'бьёт'; b.speed = 0; b.hits = (b.hits || 0) + 1; return OK; })),
    seq(sees, when(b => b.seen.d < rush || b.do == 'бросок'), go(9, 'бросок')),
    seq(sees, go(1.6, 'крадётся')),
    seq(when(b => b.last && b.lost < lose), go(3, 'ищет')),
    act(b => { b.do = 'бродит'; b.speed = 1; b.last = null; if (!b.aim || Math.hypot(b.aim.x - b.x, b.aim.z - b.z) < 1) { const a = (b.rnd || Math.random)() * 6.283; b.aim = {x: b.x + Math.sin(a) * 12, z: b.z + Math.cos(a) * 12}; } })
  );
}
// Один шаг зверя: чувства, решение, поворот и ход. turn - рад/с.
export function think(b, tree, dt, opt = {}) {
  b.seen = senses(b, b.foe, opt); if (b.seen) { b.last = {x: b.foe.x, z: b.foe.z}; b.lost = 0; } else b.lost = (b.lost ?? 99) + dt;
  tree(b, dt);
  if (b.aim && b.speed > 0) {
    let a = Math.atan2(b.aim.x - b.x, b.aim.z - b.z) - b.yaw; a = Math.atan2(Math.sin(a), Math.cos(a));
    const m = (opt.turn ?? 3.5) * dt; b.yaw += Math.max(-m, Math.min(m, a)); const v = b.speed * Math.max(.25, Math.cos(a));
    b.x += Math.sin(b.yaw) * v * dt; b.z += Math.cos(b.yaw) * v * dt;
  }
  b.energy = Math.max(0, Math.min(100, b.energy + (b.do == 'бросок' ? -9 : b.do == 'отдыхает' ? 14 : 2) * dt));
  return b.do;
}
