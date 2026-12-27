// НОВИНКИ ПОДКЛЮЧАЮТСЯ ЗДЕСЬ. Одна возможность — один файл в этой папке, ядро игры не трогаем.
// Файл отдаёт объект, все поля необязательны:
//   settings: [['ключ','Подпись',вид]]   defaults: {ключ:значение}   rows: [[ru,en,ko,tr]]  (переводы)
//   init(g) — один раз при запуске    start(g) — начало партии    leave(g,погиб) — конец партии    lang() — сменили язык
//   event(g,e) — событие мира          update(g,dt) — каждый кадр игры, кроме паузы    tick(g,dt) — каждый кадр всегда
//   act(g,'act') — нажата кнопка действия ('act', 'alt', 'cam', 'fly'); вернул true — модуль сделал всё сам
//   steer(g,i,dt) — после разбора управления: i — что нажато (i.fire — держат «огонь»), можно поправить g.player.want
//   how: [['Заголовок',['абзац',…]]] — раздел в «Как играть»
//   marks(g) — [[значок,угол]] на компас
// g — игра: g.sim, g.player, g.kind, g.state, g.cam, g.ui, g.snd, g.set, g.scene, g.input, g.net, g.hold, g.peak; g.pause('экран') и g.resume() — открыть свой экран поверх игры
import eye from './eye.js';
import voice from './voice.js';
import online from './online.js';
import tips from './tips.js';
import orders from './orders.js';
import goals from './goals.js';
import journal from './journal.js';
import travel from './travel.js';
import levels from './levels.js';
import beasts from './beasts.js';
import archer from './archer.js';
import langbar from './langbar.js';
import skillbar from './skillbar.js';
export const MODS=[eye,voice,online,tips,orders,goals,journal,travel,levels,beasts,archer,langbar,skillbar];
