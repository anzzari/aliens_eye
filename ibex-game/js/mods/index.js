// НОВИНКИ ПОДКЛЮЧАЮТСЯ ЗДЕСЬ. Одна возможность — один файл в этой папке, ядро игры не трогаем.
// Файл отдаёт объект, все поля необязательны:
//   settings: [['ключ','Подпись',вид]]   defaults: {ключ:значение}   rows: [[ru,en,ko,tr]]  (переводы)
//   init(g)  start(g)  event(g,e)  update(g,dt)
// g — игра: g.sim, g.player, g.kind, g.state, g.cam, g.ui, g.snd, g.set, g.scene, g.input
import eye from './eye.js';
import voice from './voice.js';
export const MODS=[eye,voice];
