// Загрузка с честной полосой прогресса. Картинки идут через fetch → ImageBitmap, поэтому работают и в изолированном окне.
import * as T from '../vendor/three.module.js';import {FILES} from './files.js';
const got={};const total=Object.values(FILES).reduce((a,b)=>a+b,0);let cb=()=>{};export const onProgress=f=>cb=f;
const tick=(u,n)=>{got[u]=n;cb(Math.min(1,Object.values(got).reduce((a,b)=>a+b,0)/total))};
export async function bin(u,tries=3){const E=window.EMBED&&window.EMBED[u];if(E){const s=atob(E),o=new Uint8Array(s.length);for(let i=0;i<s.length;i++)o[i]=s.charCodeAt(i);tick(u,FILES[u]||0);await new Promise(r=>setTimeout(r));return o.buffer} // версия одним файлом
  for(let k=1;;k++)try{const r=await fetch(u);if(!r.ok)throw new Error(r.status+' '+u);if(!r.body||!r.body.getReader){const b=await r.arrayBuffer();tick(u,FILES[u]||0);return b}
    const rd=r.body.getReader(),ch=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;ch.push(value);n+=value.length;tick(u,n)}const o=new Uint8Array(n);let p=0;for(const c of ch){o.set(c,p);p+=c.length}return o.buffer}catch(e){if(k>=tries)throw e;await new Promise(r=>setTimeout(r,600*k))}}
export async function bitmap(u,flip){const b=new Blob([await bin(u)],{type:'image/webp'});try{return await createImageBitmap(b,{imageOrientation:flip?'flipY':'none',premultiplyAlpha:'none',colorSpaceConversion:'none'})}catch(e){
  const s=await createImageBitmap(b),c=document.createElement('canvas');c.width=s.width;c.height=s.height;const x=c.getContext('2d');if(flip){x.translate(0,s.height);x.scale(1,-1)}x.drawImage(s,0,0);return c}}
export async function tex(u,srgb,flip=true){const t=new T.Texture(await bitmap(u,flip));t.flipY=false;t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;if(srgb)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t}
export function pixels(img,n){const c=document.createElement('canvas');c.width=c.height=n;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0,n,n);return{n,data:x.getImageData(0,0,n,n).data}}
