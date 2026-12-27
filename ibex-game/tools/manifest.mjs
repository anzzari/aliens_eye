// node tools/manifest.mjs — обновляет js/files.js (размеры для полосы загрузки). Запускать после замены файлов в assets/.
import fs from 'node:fs';const o={};for(const d of['world','tex','animals'])for(const f of fs.readdirSync(`assets/${d}`).sort())o[`assets/${d}/${f}`]=fs.statSync(`assets/${d}/${f}`).size;
fs.writeFileSync('js/files.js','// создано tools/manifest.mjs\nexport const FILES='+JSON.stringify(o,null,1)+';\n');console.log(Object.values(o).reduce((a,b)=>a+b)/1e6,'МБ');
