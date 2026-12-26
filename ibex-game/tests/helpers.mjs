import fs from 'node:fs';import {Heightfield} from '../js/world/heightfield.js';
const W=new URL('../assets/world/',import.meta.url);
export function world(){const m=JSON.parse(fs.readFileSync(new URL('world.json',W)));const b=fs.readFileSync(new URL('height.bin',W));return new Heightfield(m,new Uint16Array(b.buffer,b.byteOffset,b.length/2),null)}
