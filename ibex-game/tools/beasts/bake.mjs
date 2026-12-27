// Упаковывает звериные модели для игры: node tools/beasts/bake.mjs [звери…] → assets/beasts/.
// Нужны: playwright; локальный сервер (SRV), который отдаёт bake.html, bake.js, папку npm с three и meshoptimizer и папку obj:
// obj/s/<начало номера>.glb — модели Sketchfab, obj/q/<Имя>.glb — модели Quaternius. Сами исходники в репозиторий не кладём.
const SRV=process.env.SRV||'http://127.0.0.1:8123/';import {createRequire} from 'module';import fs from 'fs';import list from './list.mjs';const {chromium}=createRequire('/')('playwright');
const O=new URL('../../assets/beasts/',import.meta.url).pathname;fs.mkdirSync(O,{recursive:true});const only=process.argv.slice(2),idx=O+'beasts.json',all=fs.existsSync(idx)?JSON.parse(fs.readFileSync(idx)):{};
const b=await chromium.launch({args:['--use-angle=swiftshader']});const L=list.filter(s=>!only.length||only.includes(s.id));
await Promise.all([0,1,2].map(async w=>{const p=await b.newPage();p.on('pageerror',e=>console.log('E',e.message));await p.goto(SRV+'bake.html');await p.waitForFunction('window.ok');
 for(let i=w;i<L.length;i+=3){const s=L[i];try{const r=await p.evaluate(s=>bake(s),s);const B=Buffer.from(r.bin,'base64');fs.writeFileSync(O+s.id+'.bin',B);if(r.meta.tex){fs.writeFileSync(O+s.id+'.webp',Buffer.from(r.meta.tex,'base64'));r.meta.tex=1}all[s.id]=r.meta;console.log(s.id,'tris',r.faces,'→',r.meta.nI/3,'j',r.meta.nJ,(B.length/1024|0)+'KB',JSON.stringify(r.meta.box),Object.entries(r.meta.clips).map(([k,c])=>`${k}:${c.d}s v${c.v}`).join(' '),r.meta.info?JSON.stringify(r.meta.info):'');delete r.meta.info;}catch(e){console.log('!!',s.id,e.message.slice(0,300))}}}));
await b.close();const o={};for(const s of list)if(all[s.id])o[s.id]=all[s.id];fs.writeFileSync(idx,JSON.stringify(o));
