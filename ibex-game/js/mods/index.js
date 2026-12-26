// НОВИНКИ ПОДКЛЮЧАЮТСЯ ЗДЕСЬ. Одна возможность — один файл в этой папке, ядро игры не трогаем.
// Файл отдаёт объект, все поля необязательны:
//   settings: [['ключ','Подпись',вид]]   defaults: {ключ:значение}   rows: [[ru,en,ko,tr]]  (переводы)
//   init(g) — один раз при запуске    start(g) — начало партии    leave(g,погиб) — конец партии    lang() — сменили язык
//   event(g,e) — событие мира          update(g,dt) — каждый кадр игры, кроме паузы    tick(g,dt) — каждый кадр всегда
//   marks(g) — [[значок,угол]] на компас
// g — игра: g.sim, g.player, g.kind, g.state, g.cam, g.ui, g.snd, g.set, g.scene, g.input, g.net, g.hold
import eye from './eye.js';
import voice from './voice.js';
import online from './online.js';
import tips from './tips.js';
export const MODS=[eye,voice,online,tips];
