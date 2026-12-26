// Связь между игроками. Три способа с одинаковым видом: комната страницы на claude.ai, собственный сервер (server.mjs) и общая сеть.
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
// Общая сеть: когда своего сервера нет, игроков сводят открытые узлы обмена сообщениями (MQTT поверх WebSocket).
// Все, кто открыл игру, пишут в одну тему и читают её. Узлов два сразу: если один недоступен, второй держит связь.
// Свои узлы можно задать в адресе страницы: ?hub=wss://узел:порт/путь (несколько через запятую).
const HUBS=['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt'];
const enc=new TextEncoder(),dec=new TextDecoder();
const str=s=>{const b=enc.encode(s);return[b.length>>8,b.length&255,...b]};
export function pkt(type,body){const h=[type];let x=body.length;do{const d=x%128;x=(x-d)/128;h.push(x?d|128:d)}while(x);const u=new Uint8Array(h.length+body.length);u.set(h);u.set(body,h.length);return u}
// разбор потока: пакет может прийти по частям или несколько сразу; возвращает остаток, который ещё не дочитан
export function feed(buf,chunk,on){let b=chunk;if(buf.length){b=new Uint8Array(buf.length+chunk.length);b.set(buf);b.set(chunk,buf.length)}
  for(;;){if(b.length<2)return b;let n=0,m=1,i=1,d;do{if(i>=b.length)return b;if(i>4)return new Uint8Array(0);d=b[i++];n+=(d&127)*m;m*=128}while(d&128);if(b.length<i+n)return b;on(b[0],b.subarray(i,i+n));b=b.subarray(i+n)}}
class Wire{ // связь с одним узлом
  constructor(url,topic,id,on,up){this.url=url;this.id=id;this.on=on;this.up=up;this.ok=false;this.head=new Uint8Array(str(topic));this.topic=topic;this.open()}
  open(){if(this.end)return;let s;try{s=this.s=new WebSocket(this.url,'mqtt')}catch(e){return}s.binaryType='arraybuffer';this.buf=new Uint8Array(0);
    s.onopen=()=>s.send(pkt(0x10,[...str('MQTT'),4,6,0,40,...str('ib'+this.id+Math.random().toString(36).slice(2,8)),...str(this.topic),...str(JSON.stringify({x:this.id}))])); /* 6: чистая связь и «завещание» — узел сам скажет остальным, что мы пропали */
    s.onmessage=e=>{if(!(e.data instanceof ArrayBuffer))return;this.buf=feed(this.buf,new Uint8Array(e.data),(h,p)=>{const k=h>>4;
      if(k==2){if(p[1])return s.close();s.send(pkt(0x82,[0,1,...this.head,0]));this.ok=true;clearInterval(this.ping);this.ping=setInterval(()=>s.readyState==1&&s.send(new Uint8Array([0xC0,0])),15000);this.up()}
      else if(k==3&&p.length>2){const t=(p[0]<<8|p[1])+2+(h&6?2:0);if(p.length>t&&p.length-t<20000)this.on(dec.decode(p.subarray(t)))}})};
    s.onclose=()=>{this.ok=false;clearInterval(this.ping);if(!this.end)setTimeout(()=>this.open(),3000)};s.onerror=()=>{}}
  pub(text){const s=this.s;if(!this.ok||!s||s.readyState!=1||s.bufferedAmount>60000)return;const p=enc.encode(text),b=new Uint8Array(this.head.length+p.length);b.set(this.head);b.set(p,this.head.length);s.send(pkt(0x30,b))}
  close(){this.end=true;clearInterval(this.ping);try{this.s.close()}catch(e){}}}
class Hub{
  constructor(urls){this.peers=new Map();this.rate=120;this.id=Math.random().toString(36).slice(2,10);this.q=0;this.seen=new Map();this.hub=true;
    this.ready=new Promise(y=>{this.w=urls.map(u=>new Wire(u,'ibexbars/'+PROTO+'/all',this.id,m=>this.got(m),()=>y(this)))})}
  get ok(){return this.w.some(w=>w.ok)}
  got(text){let m;try{m=JSON.parse(text)}catch(_){return}if(!m||typeof m!='object')return;if(typeof m.x=='string'){if(m.x!==this.id){this.peers.delete(m.x);this.seen.delete(m.x)}return}
    if(typeof m.f!='string'||m.f===this.id||m.f.length>12||!m.d||typeof m.d!='object'||typeof m.q!='number')return;const l=this.seen.get(m.f);if(l!=null&&m.q<=l&&l-m.q<5000)return; /* то же сообщение пришло через второй узел */
    const o=this.peers.get(m.f);if(!o&&this.peers.size>=64)return;this.seen.set(m.f,m.q);this.peers.set(m.f,{d:m.d,n:o?o.n+1:1,at:now()})}
  send(o){const t=now();for(const[i,p]of this.peers)if(t-p.at>15000){this.peers.delete(i);this.seen.delete(i)}const s=JSON.stringify({f:this.id,q:++this.q,d:o});for(const w of this.w)w.pub(s)}
  close(){const s=JSON.stringify({x:this.id});for(const w of this.w){w.pub(s);w.close()}}}
export async function connect(addr){
  if(window.claude&&window.claude.use){const r=await timeout(window.claude.use('room'),65000);if(r)return new Room(r);throw new Error('room')}
  let url;if(addr){addr=addr.trim().replace(/^(https?|wss?):\/\//,'').replace(/\/.*$/,'');if(!/^[\w.\-[\]:]+$/.test(addr))throw new Error('addr');url=(location.protocol=='https:'?'wss://':'ws://')+addr+(/:\d+$/.test(addr)||location.protocol=='https:'?'':':8080')+'/ws'}
  else if(/^http/.test(location.protocol))url=location.origin.replace(/^http/,'ws')+'/ws';
  if(url){const s=new Sock(url);try{await timeout(s.ready,addr?7000:3000);return s}catch(e){s.close();if(addr)throw e}} // свой сервер (server.mjs) — первым; нет его — идём в общую сеть
  const own=(new URLSearchParams(location.search).get('hub')||'').split(',').map(x=>x.trim()).filter(x=>/^wss?:\/\/[\w.\-[\]:]+(\/[\w.\-\/]*)?$/.test(x)),h=new Hub(own.length?own.slice(0,3):HUBS);
  try{await timeout(h.ready,10000)}catch(e){h.close();throw e}return h}

