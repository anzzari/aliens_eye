---
name: effekseer
description: Готовые эффекты частиц Effekseer (.efk, .efkefc) поверх three.js - взрывы, магия, удары, огонь, дым, искры, следы. Use when a web game should play Effekseer effects, when the user brings .efk/.efkefc/.efkpkg files, or asks for rich spells, explosions or combat hit effects that are drawn in an editor rather than coded.
---

# Effekseer в браузере

Effekseer - бесплатный редактор эффектов (MIT, effekseer/Effekseer). Эффект рисуют в редакторе на компьютере, а игра его проигрывает. Код проверен с three.js r188 и средой 1.62.5.

## Когда брать, а когда нет

- Брать, если есть готовые `.efk`/`.efkefc` или пользователь сам будет рисовать эффекты в редакторе. Создать такой файл кодом отсюда нельзя.
- Для простых искр, пыли, снега хватает своих частиц в three.js: это на 1,3 МБ легче.
- Только `WebGLRenderer`. Для `WebGPURenderer` нужна другая среда (effekseer/EffekseerForWeb).

## Подключение

1. Среда: `effekseer.min.js` и `effekseer.wasm`.
   - Свежая (1.80.8): архив EffekseerForWebGL из раздела Download в README effekseer/EffekseerForWebGL. С ней этот код ещё не проверен.
   - Через npm: `@zaniar/effekseer-webgl-wasm` 1.62.5. Пакет не от авторов Effekseer; эффекты из более нового редактора он может не открыть.
2. Положи оба файла и LICENSE в `vendor/`, `<script src="vendor/effekseer.min.js"></script>` до модулей игры. Появится глобальный `effekseer`.
3. Эффекты кладут вместе с их папками `Texture`, `Model`, `Sound`: пути внутри файла относительные.

## Готовый код

`scripts/effects.mjs`:

```js
const fx = await createEffects(renderer, 'vendor/effekseer.wasm');
fx.attach(scene);                                  // один раз
await fx.load('hit', 'assets/fx/hit.efk');
fx.play('hit', { x, y, z }, { scale: .6 });        // в момент удара
fx.update(dt);                                     // каждый кадр до renderer.render
```

## Что ломается чаще всего

- **Эффекта не видно при постобработке.** Официальный пример зовёт `context.draw()` после `renderer.render()`. Если кадр идёт в цель с `samples > 0`, three.js к этому времени её уже свёл, и эффект теряется. Поэтому `effects.mjs` рисует из `onAfterRender` последнего объекта сцены.
- **Сломалась картинка после эффекта.** Effekseer меняет состояние WebGL. Нужен `renderer.resetState()`, а за ним `setRenderTarget(прежняя цель)`: сброс забывает и её.
- **Вечная загрузка.** При 404 на сам файл `loadEffect` молчит. `fx.load` сначала проверяет ответ сервера.
- **Время в кадрах.** `update` ждёт число кадров по 1/60 с, а не секунды.
- **Цвет.** В цель HalfFloat эффект пишет без тонмаппинга, вместе со сценой пройдёт ACES и станет бледнее. Яркость подбирай в игре, а не в редакторе.
- **Чужие эффекты.** У образцов и наборов своя лицензия, проверь её до публикации.
