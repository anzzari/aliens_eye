// Связь между игроками. Два способа с одинаковым видом: комната страницы на claude.ai и собственный сервер (server.mjs).
import {PROTO} from './session.js';
const now=()=>performance.now();
class Room{ // «комната» страницы: слышны все, у кого она сейчас открыта. Состояние до 4 КБ, лишнее платформа отбросит сама
  constructor(room){this.room=room;this.peers=new Map();this.rate=110;this.ok=true;
    this.off=room.onPeers(c=>{const P=new Map();for(const p of c.peers){if(p.sameTab||p.kind!='viewer')continue;const d=p.presence,o=this.peers.get(p.peer);if(d&&d.g===PROTO)P.set(p.peer,o&&o.d===d?o:{d,n:o?o.n+1:1,at:now()})}this.peers=P},()=>{this.ok=false;this.dead=true;this.peers=new Map()})} /* dead: платформа отказала насовсем (вошли по общей ссылке или без аккаунта) — повторять бесполезно */
  send(o){o.b=this.b=((this.b||0)+1)%1e6;this.room.presence(o).catch(()=>{})} // b меняется всегда: так видно, что игрок на связи
  close(){this.off();this.room.presence({g:null,k:null,a:null,w:null,e:null}).catch(()=>{})}}
class Sock{
  constructor(url){this.url=url;this.peers=new Map();this.rate=80;this.ok=false;this.open()}
  open(){if(this.end)return;const s=this.s=new WebSocket(this.url);this.ready=new Promise((y,n)=>{s.onopen=()=>{this.ok=true;y(this)};s.onerror=()=>n(new Error('ws'))});this.ready.catch(()=>{});
    s.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(_){return}if(m.x){this.peers.delete(m.x);return}if(!m.f||!m.d)return;const o=this.peers.get(m.f);this.peers.set(m.f,{d:m.d,n:o?o.n+1:1,at:now()})};
    s.onclose=()=>{this.ok=false;this.peers.clear();if(!this.end)setTimeout(()=>this.open(),2000)}}
  send(o){const s=this.s;if(s.readyState==1&&s.bufferedAmount<60000)s.send(JSON.stringify(o))}
  close(){this.end=true;this.s.close()}}
const timeout=(p,ms)=>Promise.race([p,new Promise((_,n)=>setTimeout(()=>n(new Error('timeout')),ms))]);
export async function connect(addr){
  if(window.claude&&window.claude.use){const r=await timeout(window.claude.use('room'),65000);if(r)return new Room(r);throw new Error('room')}
  let url;if(addr){addr=addr.trim().replace(/^(https?|wss?):\/\//,'').replace(/\/.*$/,'');if(!/^[\w.\-[\]:]+$/.test(addr))throw new Error('addr');url=(location.protocol=='https:'?'wss://':'ws://')+addr+(/:\d+$/.test(addr)||location.protocol=='https:'?'':':8080')+'/ws'}
  else if(/^http/.test(location.protocol))url=location.origin.replace(/^http/,'ws')+'/ws';else throw new Error('addr');
  const s=new Sock(url);try{await timeout(s.ready,7000)}catch(e){s.close();throw e}return s}
