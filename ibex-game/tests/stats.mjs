// Наблюдение за миром: node tests/stats.mjs [ibex|leopard] [минуты]
import {world} from './helpers.mjs';import {Sim} from '../js/sim.js';import {layout} from '../js/world/layout.js';
const hf=world(),t0=performance.now(),l=layout(hf);console.log('камней',l.rocks.length,'елей',l.trees.length,(performance.now()-t0|0)+'мс');
const kind=process.argv[2]||'ibex',min=+process.argv[3]||10,c={};let ms=0;
for(const seed of[1,2,3]){const s=new Sim(hf,{seed,hour:8}),p=s.populate(kind);const n0=s.animals.length;const t=performance.now();for(let i=0;i<60*60*min;i++){s.step(1/60);if(p.hp<90)p.hp=90;p.food=80;for(const e of s.events.splice(0)){if(e.t=='hurt')e.t='hurt '+e.a.kind+(e.a.player?'* ':' ')+e.why;if(e.t=='dead')e.t='dead '+e.a.kind+' '+e.why;c[e.t]=(c[e.t]||0)+1}}ms+=performance.now()-t;console.log(seed,'было',n0,'стало',s.animals.filter(a=>!a.dead).length)}
console.log(c,'мс на шаг',(ms/(3*3600*min)).toFixed(3));
