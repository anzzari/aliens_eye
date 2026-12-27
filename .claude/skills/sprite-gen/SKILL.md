---
name: sprite-gen
description: Спрайты для 2D-игр через программу sprite-gen - нарезать лист с фигурами, вырезать фон в прозрачность, собрать атлас с manifest.json, перекрасить, добавить тень и дыхание, сделать бесшовный цикл из видео. Use for 2D sprites, sprite sheets, atlas, chroma key, transparent PNG, walk cycle, sprite animation, recolor, whenever the user mentions спрайты, спрайт-лист, 2D-персонаж, вырезать фон.
---

# sprite-gen

Программа aldegad/sprite-gen, Apache-2.0, https://github.com/aldegad/sprite-gen. Здесь только проверенная инструкция, сам код ставится отдельно.

## Установка

```bash
git clone --depth 1 https://github.com/aldegad/sprite-gen && uv venv sg && uv pip install -p sg/bin/python ./sprite-gen
sg/bin/sprite-gen --help
```
Нужен Python 3.11+. Ставь в отдельную папку, не в игру. `ffmpeg` нужен для видео, `img2webp` для WebP.

## Бесплатно, без ключей (проверено здесь на версии 4.7.0)

```bash
sprite-gen slice-sheet --sheet sheet.png --out-dir cuts --chroma-key magenta --grid 3x2 --prefix run_   # лист → отдельные прозрачные кадры
sprite-gen shadow  --source cuts/run_cell-0.png --out-dir shadow      # тень по силуэту
sprite-gen breathe frames out                                         # дыхание в покое, папка PNG одного размера
```
- `slice-sheet` ставит все фигуры на одну линию ступней и растит их под размер клетки (по умолчанию высота около 645 px). Свой размер: `--cell-width`, `--cell-height`, `--target-height`, `--baseline-y`.
- Имя кадра склеивается с `--prefix` без разделителя, поэтому `_` добавляй сам.
- Фон для листа: чистый пурпурный. Зелёный съест траву и одежду.
- Есть ещё, но здесь не запускалось: `cutout` (фон у одной картинки), `recolor`, `background-tile`, `compose-atlas`, `compose-gif`, `export-aseprite`, `video-frames` → `video-loop`.

## Платно или со входом

`gen`, `gen-set`, `video`, `logo`, `anim` рисуют через чужие сервисы (Codex/ChatGPT, Grok, OpenAI, облако SpriteGen). Нужен вход или ключ пользователя, могут списаться деньги. Сначала назови цену и дождись согласия, потом один дешёвый кадр на пробу, и только потом весь набор. Здесь эта часть не проверялась.

Без ключей кадры можно снять с 3D-модели: поставить её в three.js на ровный пурпурный фон, снять позы и нарезать `slice-sheet`.

## В игре

- Атлас режь по `manifest.json` (`frame_layout`), не по числам в коде.
- Кадр выбирай по прошедшему времени, а не по счётчику кадров экрана.
- Рисуй одну сторону и отражай её; оружие в одной руке при отражении поменяет руку.
