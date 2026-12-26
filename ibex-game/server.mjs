// Сервер игры: раздаёт её и связывает игроков. Без установки пакетов: node server.mjs  (порт: PORT=8080)
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import crypto from 'node:crypto';
const ROOT=import.meta.dirname,PORT=+process.env.PORT||8080,MAX=48,OPEN=new Set(['index.html','css','js','vendor','assets']);
const MIME={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',json:'application/json',webp:'image/webp',mp3:'audio/mpeg',woff2:'font/woff2',svg:'image/svg+xml',txt:'text/plain; charset=utf-8'};
const srv=http.createServer((q,r)=>{let p;try{p=decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/,'')||'index.html'}catch(e){r.writeHead(400).end();return}
  const f=path.join(ROOT,p),rel=path.relative(ROOT,f);if(rel.startsWith('..')||!OPEN.has(rel.split(path.sep)[0])||p.includes('\0')){r.writeHead(404).end();return}
  fs.stat(f,(e,s)=>{if(e||!s.isFile()){r.writeHead(404).end();return}r.writeHead(200,{'content-type':MIME[path.extname(f).slice(1)]||'application/octet-stream','content-length':s.size,'cache-control':'no-cache'});q.method=='HEAD'?r.end():fs.createReadStream(f).pipe(r)})});
const all=new Map();
const frame=s=>{const b=Buffer.from(s),n=b.length,h=n<126?Buffer.from([129,n]):n<65536?Buffer.from([129,126,n>>8,n&255]):(()=>{const x=Buffer.alloc(10);x[0]=129;x[1]=127;x.writeBigUInt64BE(BigInt(n),2);return x})();return Buffer.concat([h,b])};
const tell=(from,s,room)=>{const f=frame(s);for(const[i,c]of all)if(i!=from&&c.room===room&&c.sock.writableLength<4e5)c.sock.write(f)}; // слышат только свои: у кого то же кодовое слово
srv.on('upgrade',(q,sock)=>{const key=q.headers['sec-websocket-key'];if(!key||q.url.split('?')[0]!='/ws'||all.size>=MAX){sock.end('HTTP/1.1 503 Service Unavailable\r\n\r\n');return}
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+crypto.createHash('sha1').update(key+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')+'\r\n\r\n');sock.setNoDelay(true);sock.setTimeout(20000,()=>sock.destroy());
  const id=crypto.randomBytes(4).toString('hex'),me={sock,last:null,n:0,t:Date.now()};all.set(id,me);console.log('вошёл игрок, всего',all.size);
  let buf=Buffer.alloc(0);const gone=()=>{if(all.delete(id)){tell(id,JSON.stringify({x:id}),me.room);console.log('вышел игрок, осталось',all.size)}};
  sock.on('data',d=>{buf=Buffer.concat([buf,d]);for(;;){if(buf.length<2)return;const op=buf[0]&15,masked=buf[1]&128;let n=buf[1]&127,o=2;if(n==126){if(buf.length<4)return;n=buf.readUInt16BE(2);o=4}else if(n==127){sock.destroy();return}
      if(!masked||n>32768){sock.destroy();return}if(buf.length<o+4+n)return;const m=buf.subarray(o,o+4),b=Buffer.from(buf.subarray(o+4,o+4+n));for(let i=0;i<n;i++)b[i]^=m[i&3];buf=buf.subarray(o+4+n);
      if(op==8){sock.end();return}if(op==9){sock.write(Buffer.concat([Buffer.from([138,Math.min(n,125)]),b.subarray(0,125)]));continue}if(op!=1)continue;
      const t=Date.now();if(t-me.t>1000){me.t=t;me.n=0}if(++me.n>40)continue;let j;try{j=JSON.parse(b.toString())}catch(e){continue}if(!j||typeof j!='object')continue;const room=String(j.r||'').slice(0,20);if(room!==me.room){if(me.room!=null)tell(id,JSON.stringify({x:id}),me.room);me.room=room;for(const[i,c]of all)if(i!=id&&c.room===room&&c.last)sock.write(frame(c.last))}
      const s=JSON.stringify({f:id,d:j});if(!me.last||j.w!==undefined||!j.k)me.last=s;tell(id,s,me.room)}});
  sock.on('close',gone);sock.on('error',gone)});
srv.on('error',e=>{console.error(e.code=='EADDRINUSE'?`Порт ${PORT} занят. Запусти так: PORT=8090 node server.mjs`:e.message);process.exit(1)});
srv.listen(PORT,()=>{const ip=Object.values(os.networkInterfaces()).flat().filter(a=>a.family=='IPv4'&&!a.internal).map(a=>`http://${a.address}:${srv.address().port}`);console.log(`Игра: http://localhost:${srv.address().port}\nДрузьям в той же сети Wi-Fi: ${ip.join('  ')||'сеть не найдена'}`)});
