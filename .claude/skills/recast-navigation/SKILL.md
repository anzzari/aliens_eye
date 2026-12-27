---
name: recast-navigation
description: Поиск пути и движение толпы для зверей, врагов и NPC в игре на three.js через Recast/Detour (recast-navigation, WASM) - навигационная сетка по рельефу, обход скал и стен, стадо или стая без столкновений. Use for navmesh, pathfinding, AI movement, crowds, herds, enemies chasing the player, or when animals or NPCs get stuck, walk through walls or bump into each other, even if Recast is not named.
---

# Recast Navigation в браузере

Пакеты `@recast-navigation/core` и `@recast-navigation/generators` (MIT), обёртка над recastnavigation/recastnavigation. Примеры проверены на 0.44.0.

## Когда брать, а когда нет

- Брать: есть стены, ущелья, постройки, узкие проходы, и звери должны их обходить.
- На открытом рельефе хватает проверки уклона впереди и отталкивания от соседей. Сетка для большой карты - это время загрузки и память.
- Для летающих и для лазанья по отвесу не годится: сетка описывает только то, по чему ходят.

## Подключение

- `npm i @recast-navigation/core @recast-navigation/generators`, для показа сетки ещё `@recast-navigation/three`.
- Без сборщика: положи в `vendor/` файлы `dist/index.mjs` из core и generators и `recast-navigation.wasm-compat.js` из `@recast-navigation/wasm` (около 1 МБ), имена пакетов свяжи через import map.
- Перед любым вызовом один раз `await init()`.

## Готовый код

`scripts/nav.mjs`: `buildNav(positions, indices, { radius, height, climb, slope, tile })` строит сетку, `createNav(navMesh)` даёт `path`, `add`, `go`, `update(dt)`, `at(agent)`, `remove`, `destroy`. `scripts/check.mjs` проверяет обход стены и стадо из 12 зверей: `node check.mjs`.

## Что ломается чаще всего

- **Единицы.** В настройках генератора `walkableHeight`, `walkableClimb`, `walkableRadius` заданы в ячейках, а не в метрах. `buildNav` переводит сам. `walkableSlopeAngle` - в градусах.
- **Плавное положение.** `agent.interpolatedPosition` в 0.44.0 не сдвигается, когда прошедшее время равно шагу. Бери `nav.at(agent)`.
- **Высота.** Сетка грубее рельефа и лежит чуть выше. По x и z веди зверя от агента, а y бери из своей карты высот, иначе ноги повиснут.
- **Порядок вершин.** Треугольники должны смотреть вверх (против часовой стрелки сверху), иначе пол станет потолком и сетка выйдет пустой.
- **Цель вне сетки.** `path` вернёт `[]`, если рядом нет сетки. Если цель отрезана, путь кончится в ближайшей доступной точке: сравни его конец с целью.
- **Радиус.** Сетка построена под один радиус. Для козы и медведя нужны разные сетки или размер по крупному.
- **Большая карта.** Задай `tile` (например, 32) и строй в Web Worker по упрощённому рельефу, а не по видимой сетке. Временные преграды - `threeToTileCache` из пакета three.
- **Кто главный.** Агент сам двигает зверя. Если зверем движет своя логика, бери только `path` и иди по его точкам.

## Показать сетку

`import { NavMeshHelper } from '@recast-navigation/three'; scene.add(new NavMeshHelper(navMesh))`. Включи, когда зверь застревает: обычно сразу видно дыру.
