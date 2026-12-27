---
name: living-world-threejs
description: Реалистичная природа для игры на three.js без файлов текстур - горы с эрозией, море, закат и дымка, объёмные облака, размытие движения, джунгли, грязь с колеёй, пещеры, лава, пепел. Use for terrain erosion, water waves, atmospheric scattering, volumetric clouds, motion blur, color grading, triplanar rock, L-system trees, Poisson disk scattering, parallax occlusion mapping, marching cubes caves, flow maps, blackbody lava or fluid smoke in a web game, and whenever the user says that the world looks like a toy, plastic or Minecraft and should look real.
---

# Живой мир на three.js

Готовые модули в `scripts/`, один импорт - `three`. Проверены на three.js r188, только `WebGLRenderer` (WebGPU их не примет). Скопируй нужные файлы в проект: `terrain.mjs` берут почти все, `air.mjs` нужен воде и кадру.

| Что нужно | Файл | Главное |
|---|---|---|
| Горы с промоинами | `terrain.mjs` | `erosionNoise`, `erode` (капли воды), `terrainGeometry`, `heightAt` |
| Скала, осыпь, трава, снег | `terrain.mjs` | `mountainMaterial` - слои по высоте и уклону, трипланар, рельеф в нормалях |
| Небо, закат, свет | `air.mjs` | `createAir` → `dome`, `env`, `light`, `set(sun, haze)` |
| Море | `water.mjs` | `createSea` - волны Герстнера, отражения, блики, пена у берега |
| Дымка, облака, размытие, цвет | `finish.mjs` | `createFinish` → `render(scene, camera, time, dt)` вместо `renderer.render` |
| Расстановка растений | `plants.mjs` | `poisson` - без рядов и куч, густота меняется по месту |
| Деревья и кусты | `plants.mjs` | `grow(TREES.jungle)`, `leafCards`, `leafTexture`, `leafMaterial` |
| Грязь с колеёй и лужами | `ground.mjs` | `mudMaterial` - parallax occlusion mapping |
| Пещеры и арки | `caves.mjs` | `carve(f, box, step)`, `tunnel`, `smin`, `smax` |
| Лава | `fire.mjs` | `blackbody(K)`, `lavaMaterial` - поток вдоль `uv.y` |
| Пепел, дым | `fire.mjs` | `createFluid`, `ashPlume` |

## Сборка кадра

```js
const air = createAir(renderer, {sun: new THREE.Vector3(.13, .08, -1), haze: .85});  // низкое солнце = закат
scene.add(air.dome); scene.environment = air.env;
const sun = new THREE.DirectionalLight(air.light, 11); sun.position.copy(air.sun).multiplyScalar(900); scene.add(sun);
const H = new Float32Array(n * n);                  // заполни: erosionNoise(x * .002, z * .002) * высота
erode(H, n, {drops: 50000, cell: size / n});
scene.add(new THREE.Mesh(terrainGeometry(H, n, size), mountainMaterial({snow: 400, grass: 150})));
const sea = createSea({air, heightTex, heightSize: size}); scene.add(sea.mesh);
const finish = createFinish(renderer, {air, w, h});
// каждый кадр
sea.update(renderer, scene, camera, time); finish.render(scene, camera, time, dt);
```

`renderer.toneMapping` оставь выключенным: `finish.mjs` сам делает ACES и перевод в sRGB. `heightTex` - карта высот `RedFormat`, `HalfFloatType`; без неё пены у берега нет.

## Порядок, в котором картинка становится живой

Форма гор → материал → вода → **воздух** → облака → размытие и цвет. Больше всего меняет воздух: одна карта неба красит дымку, воду и отражения, поэтому дальние горы уходят в тот же цвет, что горизонт. Начинай с него, если времени мало.

## Что ломается чаще всего

- **Шипы и плоские листы после размыва.** Капля у обрыва сбрасывает весь грунт в одну клетку. Для этого в `erode` есть `limit`; не поднимай его без нужды.
- **Залив засыпало.** Размыв несёт грунт вниз. Делай дно заметно глубже уровня воды или бери меньше капель.
- **Всё пересвечено.** Солнце и небо яркие по-настоящему. Правь `grade.exposure` (0,45-0,65), а не цвета материалов.
- **Море похоже на пустыню.** Слишком сильная рябь при низком солнце. Уменьшай `power`.
- **Листва бледная.** Темнее `setColorAt` и меньше `environmentIntensity`; туман тоже добавляет белого.
- **Лава белая.** Слишком горячая: 1300-1350 K оранжевая, от 1500 K почти белая.
- **Грязь вдали плоская.** Это `fade`: дальше второго числа выпуклость выключена, чтобы не рябила.

## Скорость

Мерь на устройстве игрока: на видеокарте модули не измерялись, только в программной отрисовке. Тяжелее всего облака, отражение в воде (вторая отрисовка сцены) и размытие. На телефоне начни с `clouds: null`, `mirror: 0`, `samples: 0`. Размыв и `carve` считай один раз при загрузке.

## Границы

- `carve` - это surface nets, родственник marching cubes: глаже и без таблиц. На кромках тоньше ячейки две стенки могут сойтись в одной вершине: для вида не важно, для физики возьми шаг мельче.
- Пепел - плоская жидкость на карточке, не объём. Хорош вдали, облетать его нельзя.
- `leafTexture` рисует лист кистью. Вблизи лучше настоящая модель `.glb`.
- Звери, люди, техника - только `.glb`, см. `CLAUDE.md` проекта. Стая и хищник - в скилле `living-creatures`.

Проверка: `node scripts/check.mjs` (нужен `three` в `node_modules`).
