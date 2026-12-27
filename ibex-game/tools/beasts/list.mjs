// Звери из готовых анимированных моделей. src — начало номера модели (Sketchfab, лицензия CC BY) или q/Имя (Quaternius, CC0).
// h — высота с рогами, м. clips: [клип, с, по] в секундах. yaw — поворот модели носом вперёд. col — окраска голой модели: [спина, бок, живот], lum — перекраска по яркости: от тёмного к светлому.
const L=[
 {id:'argali',src:'d02aca35',h:1.35,clips:{walk:[0]}},
 {id:'maral',src:'7d988ce6',h:2.2,clips:{walk:[0]},col:['#5a3a22','#6d4629','#a58560']},
 {id:'roe',src:'b1282c04',h:1.05,clips:{walk:['Walk'],eat:['Eat',2,6],die:['Die']}},
 {id:'moose',src:'ad0d58f8',h:2.3,clips:{walk:[0]}},
 {id:'yak',src:'q/Cow',h:1.7,clips:{walk:['Walk'],run:['Run'],idle:['Idle'],die:['Death']},lum:['#0e0b0a','#1a1310','#241a15','#30241c']},
 {id:'kulan',src:'q/Horse',h:1.45,clips:{walk:['Walk'],run:['Run'],idle:['Idle'],die:['Death']},lum:['#33261c','#a07a50','#d8bd92','#efe2c8']},
 {id:'horse',src:'6b16309d',h:1.5,clips:{walk:[0]}},
 {id:'markhor',src:'1c2d6b04',h:1.45,clips:{walk:[2,0,1.4],run:[1],idle:[0]}},
 {id:'urial',src:'q/Sheep',h:1.0,clips:{walk:['Walk'],run:['Run'],idle:['Idle'],die:['Death']},lum:['#1d1510','#4a3524','#6d4f35','#8b6a48']},
 {id:'boar',src:'q/Pig',h:.95,clips:{walk:['Walk'],run:['Run'],idle:['Idle'],die:['Death']},lum:['#120e0c','#2a211b','#463a30','#5a4c40']},
 {id:'hare',src:'e7213589',h:.42,clips:{run:[0]}},
 {id:'rabbit',src:'caba07ca',h:.34,clips:{run:['Walk'],idle:['Idle']}},
 {id:'vole',src:'978e0656',h:.11,clips:{walk:['Walk'],run:['Run'],idle:['Iddle'],eat:['Eat']}},
 {id:'hedgehog',gallop:0,src:'b44087a3',h:.20,clips:{walk:[0]}},
 {id:'pheasant',gallop:0,src:'f6d88870',h:.62,clips:{walk:[0,0,4],idle:[0,0,5]}},
 {id:'goose',gallop:0,src:'e491afcb',h:.8,clips:{walk:[0]}},
 {id:'duck',gallop:0,src:'b78442de',h:.4,clips:{walk:['walk'],idle:['idle']}},
 {id:'raccoon',src:'0a8a29e4',h:.5,clips:{run:[0]},col:['#3a3631','#625b52','#2c2824']},
 {id:'wolf',src:'5d555064',h:.95,clips:{walk:['Wolf_Walk'],run:['Wolf_Run'],creep:['Wolf_creep'],idle:['Wolf_Idle',0,4]}},
 {id:'fox',gallop:0,src:'2e2fc883',h:.55,clips:{walk:['walk_cycle']}},
 {id:'corsac',src:'371dea88',h:.48,clips:{walk:[0,7.5,9.5],run:[0,12,14],idle:[0,0,3]},lum:['#2a211a','#a58a66','#c9b28c','#efe7d8']},
 {id:'snowfox',src:'d3ea521c',h:.45,clips:{run:[0]},col:['#dfe4ea','#eef1f4','#f7f9fb']},
 {id:'lynx',src:'aff67673',h:.78,clips:{walk:['metarig|walk'],run:['metarig|run'],idle:['metarig|idle'],eat:['metarig|eating'],jump:['metarig|jump']}},
 {id:'bear',src:'ffd55e32',h:1.35,clips:{walk:[0]},col:['#3a2617','#4a311d','#2e1d11']},
 {id:'snake',gallop:0,src:'75578506',h:.075,clips:{walk:[0,0,3.3]}},
 {id:'owl',src:'745c1055',h:.5,clips:{fly:[0]}},
 {id:'crow',src:'d5a9b0df',h:.38,clips:{idle:[0,0,5],fly:[0,7.6,9.6]}},
 {id:'lizard',gallop:0,src:'2405fa5c',h:.10,clips:{walk:['WALK'],idle:['idle']}},
];
export default L;
export const ok=f=>!/\.(bin|webp)$/.test(f)||L.some(q=>f.startsWith(q.id+'.')); // файлы зверей из списка
