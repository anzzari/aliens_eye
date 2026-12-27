---
name: living-creatures
description: Живое поведение зверей в игре на three.js - стая птиц или рыб (boids), хищник, который крадётся, бросается и ищет потерянный след (behavior tree), хвост, уши и гривы, которые мягко догоняют тело (spring bones). Use for flocking, herds, predator or enemy AI, behavior trees, senses, tail, ear, mane or cloth-like bone physics, and whenever animals look stiff, robotic, or move all alike.
---

# Живые звери

Три независимых модуля в `scripts/`. `flock.mjs` и `brain.mjs` не зависят ни от чего, `spring-bones.mjs` берёт `three`.

## Стая

```js
const flock = createFlock({count: 200, center: [0, 60, 0], speed: [7, 14]});
flock.goal = [x, y, z]; flock.threats = [{pos: [hx, hy, hz], r: 12}];  // стая тянется к цели и рассыпается от угрозы
flock.update(dt);                                                       // flock.P и flock.V: по три числа на птицу
```

Рисуй через `InstancedMesh`, поворот бери из скорости. Взмахи сдвинь по фазе у каждой птицы, иначе стая машет строем. Проверь, куда смотрит модель: у некоторых клюв по +X, а не по +Z.

## Хищник

```js
const tree = hunterTree({attack: 2.2, rush: 14, lose: 6}), beast = {x: 0, z: 0, yaw: 0, energy: 80, speed: 0, foe: player};
const doing = think(beast, tree, dt, {see: 40, angle: 110, hear: 10, blocked});   // каждый кадр: решает и двигает beast
```

`doing` - что зверь делает сейчас (отдыхает, крадётся, бросок, бьёт, ищет, бродит): по нему выбирай анимацию. `foe.visible` и `foe.noise` (1 - обычно) прячут жертву в траве. Своё дерево собирай из `pick` (первое удачное), `seq` (всё по порядку), `when`, `act`, `not`, `cooldown`, `commit`. `commit` держит решение несколько мгновений: без него зверь дёргается между двумя целями.

## Хвост, уши, грива

```js
const tail = springChain([tail1, tail2, tail3], {stiff: 60, drag: .12, gravity: 4});
mixer.update(dt); tail.update(dt);                         // только после анимации
```

Цепочка - кости от корня к кончику. После переноса зверя на новое место вызывай `reset()`, иначе хвост хлестнёт через всю карту.

## Правила

- Модели только `.glb` со скелетом. Нет модели - назови пользователю файл и нужные кости.
- В готовой игре добавляй поверх, не переписывая её логику: например, пружины на хвост или новую ветку в дерево.

Проверка: `node scripts/check.mjs`. Стая проверена и на картинке. Хвост и хищник - только числами: первым делом посмотри на них в игре.
