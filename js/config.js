// ВСЕ настройки баланса в одном месте. Меняй числа — игра меняется, код трогать не нужно.
export const VERSION='1.11.0';
// Адрес игры в интернете, где все, кто её открыл, видят друг друга. Страница claude.ai показывает на него ссылку. Пусто — ссылки нет.
export const PLAY_URL='https://anzzari.github.io/aliens_eye/';
export const WORLD={
  dayMinutes:14,          // длина игровых суток в реальных минутах
  startHour:8.6, menu:{x:-1124,z:417,cam:-.47,hour:7.4}, // место для меню: солнечный склон с видом, cam — откуда смотрит камера
  border:120,             // ширина приграничной полосы, м
  snow:[470,720,540,130],  // высота сплошного снега: весна, лето, осень, зима
  snowBase:400, treeLine:390, // по этой высоте расставлены корм и лес: они одни и те же круглый год
  seasonDays:1, seasonStart:1, // сколько суток длится время года; с какого начинать: 0 весна, 1 лето, 2 осень, 3 зима
  gravity:12.5,
  herds:8, herdSize:[5,8], leopards:5, vultures:5,
  foodPatches:520, saltLicks:7,
};
export const SPECIES={
  ibex:{
    title:'Козерог', walk:1.7, trot:4.2, run:10.5, sprint:14.5, accel:16, turn:5.2,
    hold:62,              // градусы: на каком склоне ещё держит копыто
    snowGrip:-9, climb:.62,
    jumpUp:7.0, jumpFwd:4.6, safeLand:14, lethalLand:27,
    maxHp:100, maxEnergy:100, sprintCost:6.5, climbCost:1.6, jumpCost:7, regen:9, hungerPerMin:7,
    radius:.48, eye:1.38, mass:90, size:1.17,   // size — во сколько раз зверь крупнее своей лепки: на скорость и прыжки не влияет
    see:210, seeFov:300, hear:1, smell:1,
    stride:{walk:1.1,trot:2.0,run:4.1},
  },
  leopard:{
    title:'Снежный барс', walk:1.5, trot:3.8, run:9.5, sprint:17.0, accel:21, turn:5.8, crouch:1.25,
    hold:58, snowGrip:3, climb:.46,
    claw:11, clawCost:5,   // цепляется когтями: на сколько градусов круче держит, когда лезет изо всех сил, и сколько сил на это уходит в секунду
    jumpUp:7.4, jumpFwd:6.2, safeLand:15, lethalLand:30,
    maxHp:120, maxEnergy:100, sprintCost:10, climbCost:1.6, jumpCost:9, regen:7.5, hungerPerMin:5.5,
    radius:.44, eye:.90, mass:45, size:1.25,
    see:260, seeFov:220, hear:1.3, smell:.7,
    stride:{walk:.95,trot:1.65,run:4.7},
  },
  archer:{ // человек с луком: медленнее зверей и хуже лазает, зато достаёт издали
    title:'Лучник', walk:1.6, trot:3.2, run:4.9, sprint:7.2, accel:13, turn:9, crouch:1.3,
    hold:46, snowGrip:-3, climb:.75,
    jumpUp:4.9, jumpFwd:3.2, safeLand:10.5, lethalLand:21,
    maxHp:100, maxEnergy:100, sprintCost:7, climbCost:2, jumpCost:8, regen:9, hungerPerMin:4,
    radius:.34, eye:1.66, mass:78, size:1,
    see:300, seeFov:200, hear:1, smell:.2,
    stride:{walk:.75,trot:1.1,run:1.6},
  },
};
export const FEAST={ // добыча: делёж туши и захват лапами
  agony:[32,55],         // сколько секунд пойманный козерог ещё бьётся и затихает
  callPack:120, callStranger:70, guestHunger:78, seats:5, // с какого расстояния к туше идут свои и чужие, сколько мест у туши
  linger:22, truce:90,   // сколько секунд гость ест вместе с игроком и сколько потом не задирается
  pawReach:2.9, pawTime:.55, pawCd:1.5, pawCost:7, pawLunge:7.5, pawHold:3.5, pawDamage:.45, // захват лапами: дальше укуса, держит крепче, ранит слабее
};
export const ARCHERY={ // лук: натяжение, полёт стрелы, урон
  draw:.95, minDraw:.28, letDown:.32, nock:.85, // секунды: полное натяжение, снятие стрелы без выстрела, новая стрела; minDraw — доля, с которой лук уже стреляет
  v0:17, v1:64,           // скорость стрелы, м/с: едва натянул и до конца
  pace:.37,               // ход времени стрелы: дуга, ветер и удар те же, но летит она настолько медленнее, чтобы полёт было видно (полный выстрел — 24 м/с)
  g:9.81, drag:.0022,     // тяжесть и сопротивление воздуха: ветер сносит стрелу через него
  zero:18,                // на этом расстоянии полный выстрел приходит точно в перекрестие
  dmg:62, head:2.4,       // урон полного выстрела в тело; во сколько раз больнее в голову
  drawCost:7, holdCost:19, // сил в секунду: пока тянешь и пока держишь (силы при этом понемногу возвращаются сами)
  steady:1.6,             // сколько секунд рука держит ровно, потом лук начинает водить
  walk:1.9, zoom:15,      // скорость шага с натянутым луком; на сколько градусов сужается обзор
  quiver:24, pick:1.7, spare:6, carve:18, // стрел в колчане; с какого расстояния подбирает; если стрел мало, вырезает новую за столько секунд — до spare штук
  scare:9, alert:42,      // стрела рядом: на каком расстоянии стадо срывается и настораживается
};
export const COMBO={ // серия выстрелов и «Раскол неба» в виде со спины
  cost:{shot1:3,shot2:4,shot3:5,shot4:8,shot5:14,sky:34}, // сколько сил уходит на каждое движение
  dmg:{shot1:30,shot2:36,shot3:42,shot4:50,shot5:110,sky:135}, head:2, // урон в тело; в голову — во столько раз больнее
  speed:{shot1:62,shot2:68,shot3:72,shot4:74}, // скорость стрелы, м/с (видимая — в ARCHERY.pace раз меньше)
  bolt:58,                // видимая скорость тяжёлой стрелы, м/с: рана и молния приходят вместе с ней
  buffer:.34, gap:1.15,   // насколько раньше можно нажать; через сколько секунд покоя серия начинается заново
  holdMax:3, full:1.1, holdCost:9, more:.6, // держать прицел: предел, полный заряд, силы в секунду, прибавка урона за полный заряд
  skyCool:7, range:120, wide:.75, boom:5, boomDmg:80, // «Раскол неба»: пауза, длина и ширина линии, радиус и урон удара молнии
  far:160, assist:.012,   // дальность прицела; насколько он притягивается к зверю
  push:5, stun:1.4,
};
export const SKY={ // небесный барс: облик игрока-барса в полёте
  size:1.3,              // во сколько раз он крупнее обычного
  fly:15, dash:27, climb:8, turn:2.4,   // скорость полёта и рывка, набор высоты, поворот
  ceiling:260,           // выше этой высоты над землёй крылья не несут
  cost:2.2, dashCost:12, soar:-2.6,     // расход сил в секунду: полёт, рывок; парение их возвращает
  minEnergy:18,          // меньше — не взлететь
  sink:1.1, diveRange:70, // парение: снижение в секунду; с какого расстояния пике находит добычу
};
export const big=a=>a.scale*(a.s.size||1)*(a.sky?SKY.size:1); // видимый размер зверя: возраст × порода × облик небесного барса
export const COMBAT={
  biteRange:1.9, pounceDamage:26, biteDps:15, grabStruggle:12, // сколько нажатий, чтобы вырваться: чем быстрее, тем меньше барс успеет перехватить
  grabDecay:1.9, grabNpc:6.5, biteTap:2.8,         // сила уходит, если не жать; запас сил у зверей; урон укуса игрока-барса
  leapRange:13, leapSpeed:19, leapCost:14, leapCd:2.2, // бросок игрока-барса: с какого расстояния достаёт добычу, скорость полёта, цена в силах, пауза
  stalkSee:[.11,.22],   // во сколько раз хуже видно крадущегося барса: замер и ползёт
  ramDamage:34, ramKick:9.5, ramLunge:8.5, ramMax:15, ramSeek:7, ramWind:.15, ramCost:8, ramCd:.95, // удар рогами игрока: урон, отброс, рывок, наводка, замах, цена, пауза
  headbutt:22, headbuttRange:2.1, headbuttCd:1.1, rockDamage:34,
};
export const AI={
  // дистанция бегства стада растёт, когда хищник идёт прямо и быстро, и падает, когда он крадётся
  flightRun:58, flightWalk:34, flightStalk:8,
  startleCalm:[.8,1.5], startleAlert:[.1,.35], // секунды испуга перед бегством: внезапность — козырь барса
  alertSeconds:[4,10], scanEvery:[7,16],
  restAfterFail:45,       // сколько секунд барс приходит в себя, если козёл игрока вырвался
  quietMax:80,            // сколько секунд тишины терпит «режиссёр», прежде чем привести барса к игроку
  leopardStalk:170, leopardCharge:21, leopardChaseMax:9, leopardRest:[25,55],
};
export const PACK={ // стадо и стая под твоим началом
  herdMax:18, callRange:45,        // сколько козерогов может идти за тобой и с какого расстояния слышат зов
  start:2, leopardMax:4, leopardCall:28,
  huntRange:190, defendRange:75,   // на каком расстоянии можно указать цель
  attackTime:18, patience:16, ring:30,      // сколько длится общая атака; сколько стая ждёт твоего броска
  lost:170,
};
export const QUALITY={
  low:   {scale:.72, dprMax:1.5, shells:0,  lod:.62, shadow:0,    grass:0,    trees:260, bloom:0, msaa:0, rocks:260, tri:0, tshadow:384},
  medium:{scale:.90, dprMax:1.75,shells:10, lod:.85, shadow:1024, grass:2600, trees:520, bloom:1, msaa:2, rocks:520, tri:1, tshadow:512},
  high:  {scale:1.0, dprMax:2,   shells:20, lod:1.25,shadow:2048, grass:6000, trees:900, bloom:1, msaa:4, rocks:900, tri:1, tshadow:768},
  ultra: {scale:1.0, dprMax:3,   shells:30, lod:1.8, shadow:3072, grass:11000,trees:1400,bloom:1, msaa:4, rocks:1300,tri:1, tshadow:1024},
};
