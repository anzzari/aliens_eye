---
name: voxel-tools-godot
description: Изменяемый мир в Godot 4 с Voxel Tools (godot_voxel) - копать, взрывать, пещеры и туннели, бесконечный мир, подгрузка по мере движения. Use for diggable or destructible terrain, caves or voxel worlds in Godot, or when the user mentions Voxel Tools or godot_voxel. Only for Godot, not for three.js.
---

# Voxel Tools для Godot 4

Zylann/godot_voxel. По документации проекта; в этом репозитории не запускалось.

**Только Godot.** К игре на three.js не подключить. Если проект браузерный, скажи об этом сразу.

## Нужны ли воксели

Сами авторы советуют сначала проверить:
- Мир просто большой или случайный - карта высот быстрее и проще (скилл `terrain3d-godot`).
- Пещеры есть, но игрок их не копает - обычные 3D-модели поверх рельефа.
- Игрок копает, взрывает, строит - воксели.

Гладкий вид даёт `VoxelLodTerrain` с Transvoxel. Кубики - `VoxelTerrain` с `VoxelMesherBlocky`. Если в проекте запрещён вид «майнкрафта», бери только гладкий.

## Установка

- **GDExtension**: обычный Godot 4.4.1 или новее, папку `addons/zylann.voxel` в проект. Экспорт обычными шаблонами. Моложе и хуже проверен, нет FastNoise2.
- **Модуль**: готовая сборка Godot с Voxel Tools со страницы выпусков. Проверен дольше, но для экспорта нужны свои шаблоны.

Начинай с GDExtension. Обе версии в одном проекте конфликтуют.

## Гладкий мир с пещерами

1. Узел `VoxelLodTerrain`.
2. Generator → `VoxelGeneratorNoise`, Channel → `SDF`, задать `noise`.
3. Mesher → `VoxelMesherTransvoxel`.
4. `Camera3D`, под ней `VoxelViewer`: вокруг него подгружается мир.
5. Свет и `WorldEnvironment`, иначе в игре будет серо.

Не видно рельефа в редакторе - Terrain → Re-generate.

## Копать

```gdscript
var tool := terrain.get_voxel_tool()
tool.channel = VoxelBuffer.CHANNEL_SDF
tool.mode = VoxelTool.MODE_REMOVE
tool.do_sphere(point, 3.0)
```

Перед использованием сверь имена с документацией своей версии. Менять можно только подгруженные места. Чтобы ямы сохранялись, нужен `stream`.

## Платформы

Windows, Linux, macOS, iOS, Android. В Web потоки работают не во всех браузерах.

Документация лежит в репозитории, папка `doc/source`.
