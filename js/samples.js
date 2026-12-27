// Живые записи: дубли лежат подряд в fx, voice, big и notes, места и длины — в sound.json (собирает tools/build_sound.py). ir — эхо гор.
import {bin} from './assets.js';
const P='assets/sound/';
export class Samples{
  constructor(){this.m=new Map();this.n=new Map();this.loops={};this.last={};this.ready=false}
  async load(c,echo){if(this.busy)return;this.busy=true;try{
      const J=this.J=JSON.parse(new TextDecoder().decode(await bin(P+'sound.json'))),A=self.OfflineAudioContext||self.webkitOfflineAudioContext,
        dec=async(n,sr)=>{const b=await bin(P+n+'.mp3');if(sr&&A)try{return await new A(1,1,sr).decodeAudioData(b.slice(0))}catch(e){}return c.decodeAudioData(b)}; // ноты, фон и широкие звуки держим на меньшей частоте: телефону нужно вдвое меньше памяти
      const cut=async(n,put,sr)=>{const b=await dec(n,sr),d=b.getChannelData(0),N=Math.min(d.length,b.sampleRate*.24|0);let m=0,k=0;for(let i=0;i<N;i++){const v=Math.abs(d[i]);if(v>m){m=v;k=i}} // метка на 0,1 с: декодеры добавляют разную тишину в начало
        const off=m>.2?k/b.sampleRate-.1:0;for(const[q,L]of Object.entries(J[n]))put(q,{b,L:L.map(([t,l,m])=>[Math.max(0,t+off),l,m])})};
      await Promise.all([...['voice','fx','big'].map(n=>cut(n,(q,o)=>this.m.set(q,o),n=='big'?32000:0)),dec('ir').then(echo)]);this.ready=true;
      await cut('notes',(q,o)=>this.n.set(q,o),24000);
      for(const n of J.amb)this.loops[n]={b:await dec('amb_'+n,24000),t:J[n][0],l:J[n][1]}}catch(e){this.busy=false}}
  // случайный дубль, но не тот же, что в прошлый раз
  pick(k){const s=this.m.get(k);if(!s)return null;let i=Math.random()*s.L.length|0;if(i==this.last[k]&&s.L.length>1)i=(i+1)%s.L.length;this.last[k]=i;return{b:s.b,t:s.L[i][0],l:s.L[i][1]}}
  // запись ноты, ближайшей к нужной: меньше сдвиг — живее звук
  note(k,m){const s=this.n.get(k);if(!s)return null;const q=s.L.reduce((a,b)=>Math.abs(b[2]-m)<Math.abs(a[2]-m)?b:a);return{b:s.b,t:q[0],l:q[1],r:2**((m-q[2])/12)}}
}
