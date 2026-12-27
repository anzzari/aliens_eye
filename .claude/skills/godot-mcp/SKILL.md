---
name: godot-mcp
description: Подключить Claude к Godot 4 на своём компьютере через godot-mcp - запускать проект, читать ошибки, создавать сцены и узлы. Use when working on a Godot project with an MCP server, connecting Claude Code to Godot, running a Godot project and reading its debug output, whenever the user mentions Godot MCP, подключить Godot, запустить проект Godot.
---

# Godot через MCP

Сервер Coding-Solo/godot-mcp, MIT, https://github.com/Coding-Solo/godot-mcp. **Работает только там, где установлен Godot,** то есть на компьютере пользователя. В облачной сессии здесь он не запускался: Godot в ней нет. Ниже — по исходникам и README.

## Подключение (на компьютере пользователя)

Нужны Godot 4 и Node.js 18+.
```bash
claude mcp add godot -e GODOT_PATH="/путь/к/godot" -- npx @coding-solo/godot-mcp
```
`GODOT_PATH` нужен, если Godot не находится сам. Затем перезапустить Claude Code и проверить `/mcp`.

## Что умеет

| Задача | Инструмент |
|---|---|
| Открыть редактор, узнать версию | `launch_editor`, `get_godot_version` |
| Найти проекты, прочитать проект | `list_projects`, `get_project_info` |
| Запустить, прочитать вывод, остановить | `run_project` → `get_debug_output` → `stop_project` |
| Сцены и узлы | `create_scene`, `add_node`, `load_sprite`, `save_scene` |
| Сетки для GridMap, UID (4.4+) | `export_mesh_library`, `get_uid`, `update_project_uids` |

## Порядок работы

1. `get_project_info`, затем код `.gd` и `.tscn` правь обычными инструментами: это текст.
2. `run_project`, подождать, `get_debug_output`, исправить первую ошибку, `stop_project`. Повторить.
3. Инструментов для снимка экрана нет. Снимок и видео без редактора: `engine-guide/godot.md`, запись `--write-movie`.
4. Перед созданием сцен закоммить проект: отмены у инструментов нет.

Ландшафт и воксели для Godot: скиллы `terrain3d-godot`, `voxel-tools-godot`. Общие ловушки движка: `engine-guide`.
