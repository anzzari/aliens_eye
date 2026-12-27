// Одна страница со всем внутри: dist/ibex-game.html открывается двойным щелчком на любом компьютере, без интернета и установки.
// npm i --no-save esbuild && node tools/build_single.mjs
import fs from 'node:fs';import path from 'node:path';import {build} from 'esbuild';import {ok} from './beasts/list.mjs';
const R=path.resolve(import.meta.dirname,'..'),rd=f=>fs.readFileSync(path.join(R,f));
const js=(await build({entryPoints:[path.join(R,'js/game.js')],bundle:true,format:'iife',minify:true,write:false,charset:'utf8',target:'es2022'})).outputFiles[0].text.replace(/<\/script/g,'<\\/script');
let css=rd('css/game.css').toString().replace(/url\(\.\.\/([^)]+)\)/g,(_,u)=>`url(data:${{woff2:'font/woff2',svg:'image/svg+xml',webp:'image/webp'}[u.split('.').pop()]};base64,${rd(u).toString('base64')})`);
const em={};for(const d of['world','tex','animals','beasts','models','ui','sound','voice/ru','voice/en','voice/ko','voice/tr'])for(const f of fs.readdirSync(path.join(R,'assets',d)))if(fs.statSync(path.join(R,'assets',d,f)).isFile()&&(d!='models'||f.endsWith('.glb'))&&(d!='beasts'||ok(f)&&!f.endsWith('.md')))em[`assets/${d}/${f}`]=rd(`assets/${d}/${f}`).toString('base64');
let h=rd('index.html').toString().replace(/<link rel="stylesheet"[^>]*>/,()=>`<style>${css}</style>`).replace(/<script type="module"[^>]*><\/script>/,()=>`<script>window.EMBED=${JSON.stringify(em)}</script><script>${js}</script>`);
fs.mkdirSync(path.join(R,'dist'),{recursive:true});fs.writeFileSync(path.join(R,'dist/ibex-game.html'),h);console.log('dist/ibex-game.html',(h.length/1e6).toFixed(1),'МБ');
