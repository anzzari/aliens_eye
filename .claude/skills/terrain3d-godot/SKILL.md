---
name: terrain3d-godot
description: Большие ландшафты в Godot 4 с дополнением Terrain3D - лепка гор, покраска земли, посадка травы и деревьев, импорт карты высот. Use for terrain in a Godot project, for moving a heightmap world from a web game to Godot, or when the user mentions Terrain3D. Only for Godot, not for three.js.
---

# Terrain3D для Godot 4

TokisanGames/Terrain3D, MIT. Дополнение на C++ (GDExtension), работает с обычной сборкой Godot. По документации проекта; в этом репозитории не запускалось.

**Только Godot.** К игре на three.js его не подключить. Если проект браузерный, скажи об этом сразу и предложи либо свой рельеф, либо перенос в Godot отдельной работой.

## Что умеет

- От 64×64 м до 65,5×65,5 км, участками разной формы, до 10 уровней детализации.
- До 32 наборов текстур, дыры под пещеры, цвет и влажность кистью.
- Посадка травы, камней и деревьев с уровнями детализации.

## Установка

1. Узнай версию Godot и открой описание выпуска Terrain3D: там указано, какие версии он поддерживает.
2. AssetLib в Godot → `Terrain3D` от TokisanGames, либо архив со страницы выпусков: папку `addons/terrain_3d` скопировать в проект.
3. Включить в Project Settings → Plugins, открыть `demo/Demo.tscn`, запустить F6.
4. В своей сцене добавить узел `Terrain3D` и указать пустую папку в Data Directory.

Обновление: закрыть Godot, удалить `addons/terrain_3d`, положить новую. Поверх старой не копировать.

## Перенос карты высот

Нужен 16- или 32-битный `exr` либо `r16`. Восьмибитный PNG даст ступеньки. Запиши шаг сетки в метрах и наибольшую высоту: их спросит импорт.

## Текстуры

Два файла на набор: `albedo` (RGB цвет, A высота) и `normal` (RGB нормаль OpenGL, A шероховатость). Упаковать можно в меню Terrain3D → Pack Textures.

## Код

```gdscript
var y: float = $Terrain3D.data.get_height(global_position)                 # высота земли под точкой, без физики
var hit: Dictionary = $Terrain3D.get_raycast_result(position, Vector3(0, -500, 0))   # физический луч
```

Столкновения по умолчанию строятся только вокруг камеры. Зверям вдали физический луч землю не найдёт: бери `get_height`. Подробнее: `doc/docs/collision.md`.

## Платформы

- Windows, Linux, macOS - да. Все рендереры, включая Compatibility.
- iOS и Android - работает, но опытно: `max_regions` 64-256, текстуры PNG или TGA, включить ETC2 ASTC.
- Web - очень опытно, на это не рассчитывай.

Документация лежит в репозитории, папка `doc/docs`.
