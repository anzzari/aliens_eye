---
name: unity-mcp
description: Подключить Claude к редактору Unity на своём компьютере через MCP for Unity - сцены, объекты, скрипты C#, проверка консоли, снимки, тесты и сборка. Use when working on a Unity project through MCP, connecting Claude Code to Unity Editor, creating GameObjects, editing C# scripts in Unity, whenever the user mentions Unity MCP, подключить Unity, игра на Unity.
---

# Unity через MCP

CoplayDev/unity-mcp, MIT, https://github.com/CoplayDev/unity-mcp (смотрел версию 10.4.0). **Работает только с открытым редактором Unity** на компьютере пользователя. В облаке не запускалось: Unity здесь нет. Ниже — по README и исходникам.

## Подключение (на компьютере пользователя)

1. Unity 2021.3 LTS или новее, Python 3.10+ и `uv`.
2. Unity → Window → Package Manager → «+» → Add package from git URL. Версию лучше закрепить:
   `https://github.com/CoplayDev/unity-mcp.git?path=/MCPForUnity#v10.4.0`
3. Window → MCP for Unity → Configure All Detected Clients. Перезапустить Claude Code, проверить `/mcp`.

Сервер по умолчанию отправляет обезличенную статистику. Выключить: переменная `DISABLE_TELEMETRY=1`. Скажи об этом пользователю.

## Порядок работы

1. **Сначала читать:** ресурс `mcpforunity://editor/state`, потом `find_gameobjects`, и только потом менять.
2. **После скрипта ждать компиляцию:** `create_script` и `script_apply_edits` запускают её сами. Жди `is_compiling == false`, затем `read_console(types=["error"])`. Пока есть ошибка, новые компоненты не появятся.
3. **Много мелких дел — одним вызовом:** `batch_execute`, до 25 команд. Для зависимых шагов `fail_fast=True`.
4. **Проверять глазами:** `manage_camera(action="screenshot")`.
5. Инструмента нет в списке — он может быть в выключенной группе: `manage_tools(action="list_groups")`, затем `activate`.
6. Перед большой правкой коммит: сцену проще вернуть из git.

Подробный справочник авторов лежит в их репозитории: `unity-mcp-skill/references/`. Их примеры собирают сцены из кубов. Для проектов с правилами из `CLAUDE.md` это только заглушка на время отладки, не вид игры.
