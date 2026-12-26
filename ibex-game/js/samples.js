// Живые записи: дубли лежат подряд в fx.mp3 и voice.mp3, места и длины — в sound.json (собирает tools/build_sound.py).
import {bin} from './assets.js';
const P='assets/sound/';
export class Samples{
  constructor(){this.m=new Map();this.loops={};this.last={};this.ready=false}
  async load(c){if(this.busy)return;this.busy=true;try{
      const J=this.J=JSON.parse(new TextDecoder().decode(await bin(P+'sound.json'))),dec=async n=>c.decodeAudioData(await bin(P+n+'.mp3'));
      await Promise.all(['voice','fx'].map(async n=>{const b=await dec(n),d=b.getChannelData(0),N=Math.min(d.length,b.sampleRate*.24|0);let m=0,k=0;for(let i=0;i<N;i++){const v=Math.abs(d[i]);if(v>m){m=v;k=i}} // метка на 0,1 с: декодеры добавляют разную тишину в начало
        const off=m>.2?k/b.sampleRate-.1:0;for(const[q,L]of Object.entries(J[n]))this.m.set(q,{b,L:L.map(([t,l])=>[Math.max(0,t+off),l])})}));this.ready=true;
      for(const n of J.amb)this.loops[n]={b:await dec('amb_'+n),t:J[n][0],l:J[n][1]}}catch(e){this.busy=false}}
  // случайный дубль, но не тот же, что в прошлый раз
  pick(k){const s=this.m.get(k);if(!s)return null;let i=Math.random()*s.L.length|0;if(i==this.last[k]&&s.L.length>1)i=(i+1)%s.L.length;this.last[k]=i;return{b:s.b,t:s.L[i][0],l:s.L[i][1]}}
}
