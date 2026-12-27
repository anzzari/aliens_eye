// Звук: только живые записи (js/samples.js) — звери, шаги, лук, ветер, гром и ноты виолончелей, альтов, скрипок, флейты и литавр. Ни одного синтезатора.
// Каждая шина (звуки, природа, музыка) идёт через свой ползунок целиком, вместе с эхом.
import {clamp,lerp,ss} from './util.js';import {Samples} from './samples.js';
// громкость, высота (разброс), эхо, нижняя громкость вдали. Имя события → запись
const K={jump:{s:'tear',v:.6,e:.03},land:{s:'land',v:.75,e:.10},whistle:{s:'whistle',v:.95,e:.55,far:.10},snort:{s:'snort',v:.8,e:.12},bleat:{s:'bleat',v:.62,e:.22},cry:{s:'cry',v:.8,e:.35,far:.05},growl:{s:'growl',v:.8,e:.10},roar:{s:'roar',v:.95,e:.45,far:.08},snarl:{s:'snarl',v:.8,e:.16},hiss:{s:'hiss',v:.7,e:.06},yowl:{s:'yowl',v:.7,e:.75,far:.06},chuff:{s:'chuff',v:.8,e:.10},
  hit:{s:'hit',v:.85,e:.10},horn:{s:'horn',v:.95,e:.45,far:.05},bite:{s:'bite',v:.9,e:.04},swing:{s:'swing',v:.7,e:.02},chew:{s:'chew',v:.55,e:0},tear:{s:'tear',v:.6,e:0},roll:{s:'roll',v:.85,e:.08},knock:{s:'knock',v:.8,e:.40},rockfall:{s:'rockfall',v:.9,e:.1,far:.12},fall:{s:'fall',v:.95,e:.25},marmot:{s:'whistle',v:.55,e:.45,far:.05,r:1.5},wing:{s:'wing',v:.9,e:.10},
  // лук и молния
  draw:{s:'draw',v:.8,e:.03},nock:{s:'nock',v:.8,e:.02},fly:{s:'fly',v:.8,e:.10},loose:{s:'loose',v:.8,e:0,far:.05},looseH:{s:'looseH',v:.9,e:0,far:.10},inEarth:{s:'inEarth',v:1.35,e:.12,far:.04},inWood:{s:'inWood',v:1.3,e:.22,far:.05},inFlesh:{s:'inFlesh',v:1.2,e:.05},inRock:{s:'inRock',v:1.2,e:.40,far:.05},
  slain:{s:'slain',v:1,e:0,far:.35},dieG:{s:'dieG',v:.95,e:.5,far:.25},dieC:{s:'dieC',v:.95,e:.5,far:.25},
  hum:{s:'hum',v:.9,e:0},zap:{s:'zap',v:.8,e:0,far:.10},boom:{s:'boom',v:1,e:0,far:.25},burst:{s:'burst',v:.95,e:0,far:.15},thunder:{s:'thunder',v:.8,e:0,far:.5}};
const MK=.5;
// спокойная музыка: четыре аккорда по два такта, струны щипком перебирают, флейта ведёт короткие фразы, под ними виолончели и альты. [бас, фон, перебор]
const CH={D:[38,[50,57,66],[62,66,69,74]],Bm:[47,[54,59,66],[59,62,66,71]],G:[43,[55,59,66],[59,62,67,71]],A:[45,[57,61,64],[61,64,69,73]],Fm:[42,[54,57,61],[57,61,66,69]],Em:[40,[52,59,64],[59,64,67,71]]},
  TUNES={dawn:[['D','Bm','G','A'],.5,1],pass:[['D','G','Bm','A'],.56,1],brook:[['D','Fm','G','A'],.44,0],dusk:[['G','D','Em','A'],.62,1]}, // мелодии: аккорды, длина доли, ведёт флейта или струна
  PENT=[57,59,62,64,66,69,71,74,76,78,81],ARP=['x..x..x.x..x....','x...x.x...x.x...','x.x...x.x.....x.','x..x....x..x..x.'],RH=[[2,5,6,10],[0,3,4,8,12],[4,6,8,10],[2,4,6,12],[0,6,8]];
export class Audio{
  constructor(){this.on=false;this.v={sfx:.9,music:.5,amb:.8};this.master=1;this.beat=0;this.next=0;this.heart=0;this.br=0;this.smp=new Samples();this.foot=new Map();this.wildT=6;this.loops={}}
  start(){if(this.on){this.c.resume&&this.c.resume().catch(()=>{});return}
    const A=window.AudioContext||window.webkitAudioContext;if(!A)return;let c;try{c=this.c=new A()}catch(e){return}
    const g=(v,to)=>{const n=c.createGain();n.gain.value=v;n.connect(to);return n};
    const lim=c.createDynamicsCompressor();lim.threshold.value=-10;lim.ratio.value=5;lim.attack.value=.004;lim.release.value=.18;lim.connect(c.destination);this.out=g(this.master,lim);
    this.sfx=g(this.v.sfx,this.out);this.mus=g(this.v.music*MK,this.out);this.duckN=g(1,this.out);this.amb=g(this.v.amb,this.duckN);
    const rv=c.createConvolver();rv.connect(this.out);this.rev=g(.55*this.v.sfx,rv);this.mrev=g(.7*this.v.music*MK*2,rv);this.arev=g(.55*this.v.amb,rv); // эхо каждой шины слушается её ползунка
    this.on=true;this.next=c.currentTime+1.4;this.smp.load(c,b=>{rv.buffer=b})}
  vol(k,v){this.v[k]=v;if(!this.on)return;const t=this.c.currentTime,[bus,send,kb,ks]={sfx:['sfx','rev',1,.55],music:['mus','mrev',MK,.7*MK*2],amb:['amb','arev',1,.55]}[k];this[bus].gain.setTargetAtTime(v*kb,t,.05);this[send].gain.setTargetAtTime(v*ks,t,.05);if(k=='music'&&!this.sg)this.restT=0} // двигаешь ползунок музыки — она сразу играет, чтобы было слышно
  setTune(v){this.tune=v;this.sg=null;this.restT=0}
  mute(m){this.master=m?0:1;if(this.on)this.out.gain.setTargetAtTime(this.master,this.c.currentTime,.08)}
  duck(d){if(!this.on)return;const t=this.c.currentTime,g=this.duckN.gain;g.setTargetAtTime(.55,t,.08);g.setTargetAtTime(1,t+d,.35)} // фон тише, пока говорит голос
  // --- кирпичики
  route(x,pan,rev,bus){const c=this.c;let o=x;if(pan&&c.createStereoPanner){o=c.createStereoPanner();o.pan.value=clamp(pan,-1,1);x.connect(o)}o.connect(bus||this.sfx);if(rev){const r=c.createGain();r.gain.value=rev;o.connect(r);r.connect(bus==this.mus?this.mrev:bus==this.amb?this.arev:this.rev)}}
  // живая запись: v — громкость, rate — высота, lp — глухость (расстояние, мягкая лапа)
  smpl(k,{v=1,rate=1,pan=0,lp=0,rev=0,bus,t=0,a=0}={}){const s=this.smp.pick(k);if(!s||v<.004)return null;const c=this.c,q=c.createBufferSource(),g=c.createGain(),T=Math.max(t,c.currentTime);q.buffer=s.b;q.playbackRate.value=rate;g.gain.value=v;if(a){g.gain.setValueAtTime(0,T);g.gain.linearRampToValueAtTime(v,T+a)}
    let x=q;if(lp&&lp<14000){const b=c.createBiquadFilter();b.type='lowpass';b.frequency.value=lp;b.Q.value=.3;x=q.connect(b)}x.connect(g);this.route(g,pan,rev,bus);q.start(T,s.t,s.l);return{g,s:q,l:s.l/rate}}
  // нота живого инструмента: ins — cello, viola, violin, flute, pizz, vpizz, trem, timp; m — высота MIDI, d — сколько тянуть
  note(t,ins,m,{v=.2,d=0,a=0,rel=.35,pan=0,rev=.5,lp=0}={}){const s=this.smp.note(ins,m);if(!s||v<.003)return null;v*=1.4;const c=this.c,q=c.createBufferSource(),g=c.createGain(),T=Math.max(t,c.currentTime),L=s.l/s.r,e=d?Math.min(d,L):L;q.buffer=s.b;q.playbackRate.value=s.r;g.gain.setValueAtTime(a?0:v,T);if(a)g.gain.linearRampToValueAtTime(v,T+Math.min(a,e*.6));if(e<L){g.gain.setTargetAtTime(0,T+e,rel)}
    let x=q;if(lp){const b=c.createBiquadFilter();b.type='lowpass';b.frequency.value=lp;b.Q.value=.3;x=q.connect(b)}x.connect(g);this.route(g,pan,rev,this.mus);q.start(T,s.t,s.l);if(e<L)q.stop(T+e+rel*6);return{g,s:q}}
  // положение источника → громкость, панорама и глухость
  at(p){if(!p||!this.lis)return{g:1,pan:0,far:0,lp:0};const L=this.lis,dx=p.x-L.x,dz=p.z-L.z,d=Math.hypot(dx,dz,(p.y||L.y)-L.y);return{g:1/(1+d*d/150),pan:d<1?0:(dx*L.rx+dz*L.rz)/d*.8*clamp(d/5),far:clamp(d/90),lp:d<10?0:lerp(12000,1300,clamp((d-10)/140)),d}}
  // Шаг. id — зверь: удары копыт, слившиеся в галопе, звучат одним касанием; рядом слышно не больше трёх зверей (см. game.js)
  step(p,surf,front,cat,k=1,id=0,me=false){if(!this.on)return;const t=this.c.currentTime,f=this.foot.get(id)||{t:-1,n:0};if(t-f.t<(cat?.13:.085))return;f.t=t;f.n++;this.foot.set(id,f);if(this.foot.size>40)this.foot.clear();
    const{g,pan,lp,d}=this.at(p);let v=k*(me?1:.55*g)*(front?1:.72)*(.82+Math.random()*.3)*(f.n&1?1:.86);const s=surf=='snow'?'snow':surf=='grass'?'grass':surf=='scree'?'scree':'rock';
    if(cat){v*=s=='snow'?.42:s=='scree'?.36:.26;this.smpl(s=='rock'?'grass':s,{v,rate:.9+Math.random()*.16,pan,lp:s=='snow'?2600:s=='scree'?2400:1500})}
    else this.smpl(s,{v:v*(s=='rock'?.62:s=='scree'?.7:.8),rate:.9+Math.random()*.2,pan,lp:lp||(s=='rock'?3600:s=='scree'?5200:6500),rev:s=='rock'?.05:0})}
  // событие: k — имя из таблицы K, p — место, x — сила, r — высота голоса (козлёнок выше)
  play(k,p,x=1,r=1){if(!this.on)return null;const t=this.c.currentTime;
    switch(k){
      case'ui':return this.smpl('tap',{v:.6,rate:.96+Math.random()*.08});
      case'good':return this.smpl('good',{v:.62});
      case'bad':return this.smpl('bad',{v:.7});
      case'sting':return this.smpl('sting',{v:.6})}
    const q=K[k];if(!q)return null;const{g,pan,lp,far}=this.at(p),v=Math.max(g*x,(q.far||0)*Math.min(x,1));if(v<.006)return null;return this.smpl(q.s,{v:q.v*v,rate:r*(q.r||1)*(.96+Math.random()*.08),pan,lp,rev:q.e*(.5+far)})}
  // непрерывный фон: два сдвинутых слоя одной записи дают ширину
  loop(n,v,k=.8){const L=this.smp.loops[n];if(!L)return;let e=this.loops[n];if(!e){if(v<.004)return;const c=this.c,G=c.createGain();G.gain.value=0;G.connect(this.amb);e=this.loops[n]={G};for(const s of[-1,1]){const q=c.createBufferSource();q.buffer=L.b;q.loop=true;q.loopStart=L.t;q.loopEnd=L.t+L.l;q.playbackRate.value=1+s*.012;let o=q;if(c.createStereoPanner){o=c.createStereoPanner();o.pan.value=s*.65;q.connect(o)}o.connect(G);q.start(0,L.t+(s>0?L.l*.47:0))}}
    e.G.gain.setTargetAtTime(v,this.c.currentTime,k)}
  // s: {lis,wind,storm,speed,threat,pant,hp,night,alt,menu,cat,sea — веса времён года [весна,лето,осень,зима],tree,hour}
  update(dt,s){if(!this.on)return;this.lis=s.lis;const c=this.c,t=c.currentTime;
    const gu=.72+.28*Math.sin(t*.31)+.22*Math.sin(t*.83+2),sp=clamp(s.speed/15),al=clamp(s.alt||.3),S=s.sea||[0,1,0,0],day=1-s.night,calm=1-s.storm,tr=s.tree??.6;
    // ветер: гул держит низ, порывы идут поверх, в скалах и на бегу свистит
    this.loop('low',(.12+.12*al+.75*s.storm+.20*sp*sp)*(.6+.4*gu),.5);this.loop('gust',(.07+.15*al+.80*s.storm+.10*S[3]+.26*sp*sp)*gu*gu,.5);this.loop('whistle',(.015+.12*al*al+.50*s.storm+.10*sp*sp)*gu*gu,.7);
    const h=s.hour??12,noon=ss(8,11,h)*ss(18.5,16,h);
    this.loop('birds',day*calm*tr*(S[0]*.62+S[1]*.40+S[2]*.10)*(.6+.4*Math.sin(t*.07)),1.5);
    this.loop('meadow',noon*calm*(1-al*.7)*(S[1]*.55+S[0]*.28),1.5);
    this.loop('crickets',s.night*calm*(S[1]*.50+S[2]*.16)*(1-al*.6),1.5);this.loop('nightbugs',s.night*calm*S[1]*.38*(1-al*.6),1.5);
    this.loop('leaves',calm*tr*(S[2]*.62+S[1]*.12)*gu,1.2);
    this.wild(dt,s,S,day,calm,tr,al);
    // угроза рядом: виолончели дрожат на низкой ноте, чем ближе, тем громче
    const D=s.threat,dv=clamp(D*1.3-.12);if(dv>.03&&(this.dr=(this.dr||0)-dt)<0){this.dr=3.4;this.note(t,'trem',D>.6?39:38,{v:.34*dv,d:3.6,a:1.1,rel:.9,rev:.4,lp:700+900*D});if(D>.55)this.note(t,'trem',45,{v:.16*dv,d:3.6,a:1.4,rel:.9,rev:.4,lp:900})}
    // сердце и дыхание слышны только когда важны
    const hr=Math.max(D>.35?D:0,s.hp<35?.7:0);if(hr>0&&(this.heart-=dt)<0){this.heart=lerp(1.0,.44,hr);const v=.55*hr;this.smpl('heart',{v});this.smpl('heart',{v:v*.7,rate:.9,t:t+.17*lerp(1,.75,hr)})}
    if(s.pant>.35&&(this.br-=dt)<0){this.br=s.cat?.40:.52;this.smpl(s.cat?'pantC':'pantG',{v:.75*s.pant,rate:.94+Math.random()*.12})}
    this.music(t,D,s)}
  // голоса гор: ворон, орёл, дятел, дрозд, сова — издалека, с эхом, каждый в своё время года и суток
  wild(dt,s,S,day,calm,tr,al){if((this.wildT-=dt)>0||s.menu&&this.wildT>-1)return;this.wildT=7+Math.random()*15;if(calm<.5)return;const h=s.hour??12,L=[['raven',day*(.35+.5*S[3]+.3*S[2])],['eagle',day*(.25+.45*al)*(1-S[3]*.6)],['wood',day*tr*(S[0]*.8+.12)],['thrush',tr*(S[0]*1.2+S[1]*.6)*Math.max(ss(4.5,5.5,h)*ss(9.5,7,h),ss(16,18,h)*ss(20.5,19.5,h))*2],['owl',s.night*tr*.9],['yowl',s.night*(.10+.25*S[3])]];
    let q=L.reduce((a,b)=>a+b[1],0)*Math.random();for(const[k,w]of L)if((q-=w)<0){const d=40+Math.random()*90;this.smpl(k,{v:lerp(.55,.16,d/130),pan:Math.random()*1.6-.8,lp:lerp(7000,2600,d/130),rev:.5,rate:.95+Math.random()*.1,bus:this.amb});break}}
  // новая пьеса: аккорды и фразы флейты — вторая отвечает первой, третья повторяет её выше, четвёртая спускается домой
  song(){const N=Object.keys(TUNES),n=TUNES[this.tune]?this.tune:(this.lastTune=N[(N.indexOf(this.lastTune)+1+(Math.random()*3|0))%4]),[P,bt,fl]=TUNES[n],k=2+(Math.random()*4|0),ph=n=>{const r=RH[Math.random()*RH.length|0];let d=k;return r.map((st,i)=>[st,d=clamp(d+(Math.random()*4|0)-(i?2:1),0,7)])},a=ph(),b=ph();
    return{P,bt,fl,i:0,arp:[0,1,2,3].map(()=>ARP[Math.random()*ARP.length|0]),ph:[a,b.map(([st,d])=>[st,Math.max(0,d-1)]),a.map(([st,d])=>[st,Math.min(7,d+2)]),b.map(([st,d],i,L)=>[st,i==L.length-1?2:Math.max(1,d-i)])]}}
  calm(N,S,q,D){const i=S.i++,pass=i>>6,c=(i>>4)&3,k=i&15,[bass,pad,arp]=CH[S.P[c]],bar=16*S.bt,str=(m,v)=>this.note(N+Math.random()*.018,m>=68?'vpizz':'pizz',m,{v,pan:Math.random()*.4-.2,rev:.5});
    if(k==0){pad.forEach((m,j)=>this.note(N,m>=56?'viola':'cello',m,{v:.105*q,d:bar*.86,a:1.5,rel:.8,pan:j*.35-.35,rev:.5}));this.note(N,'cello',bass,{v:.16*q,d:bar*.8,a:.35,rel:.8,pan:.15,rev:.3})}
    if(S.arp[c][k]=='x'){const n=arp[(k>>1)%arp.length]-(k==0?12:0);str(n,(k==0?.30:.22)*q)}
    if(D<.3&&(pass||c>0))for(const[st,d]of S.ph[c])if(st==k){const L=S.ph[c],nx=L[L.indexOf(L.find(x=>x[0]==st))+1],dur=((nx?nx[0]:16)-st)*S.bt*.95;if(S.fl)this.note(N,'flute',PENT[d]+(q<1?0:12),{v:.17*q,d:Math.min(dur,3.6),a:.07,rel:.18,pan:(d-5)*.05,rev:.6});else this.note(N,'violin',PENT[d],{v:.15*q,d:Math.min(dur,4.5),a:.16,rel:.28,pan:(d-5)*.05,rev:.6})}
    if(i>=127){[50,57,62,66].forEach((m,j)=>this.note(N+8*S.bt+j*.22,'pizz',m,{v:.24,rev:.6}));for(const m of[38,50,62])this.note(N+8*S.bt,m>55?'viola':'cello',m,{v:.12,a:1.2,rev:.6});return true}}
  music(t,D,s){ // спокойная пьеса с долгими паузами, чтобы были слышны горы; при угрозе — литавры и низкие струны щипком
    if(this.next<t-1)this.next=t+.1;
    while(this.next<t+.25){const N=this.next,b=this.beat++,hot=D>.45;this.next+=hot?lerp(.29,.21,clamp((D-.45)*2)):this.sg?this.sg.bt:.5;
      if(hot){this.sg=null;this.restT=N+30;const i=b%8;if(i==0||i==3||i==6&&D>.6)this.note(N,'timp',i?45:38,{v:i?.24:.42,rev:.35});if(D>.8&&(i==5||i==7))this.note(N,'timp',50,{v:.13,rev:.3});if(i%2==0||D>.7)this.note(N,'pizz',[38,38,39,38,42,38,39,37][i],{v:.34,rev:.2,lp:900+D*1500})}
      else if(this.sg){if(this.calm(N,this.sg,s.night>.5?.7:1,D)){this.sg=null;this.restT=N+(s.menu?14:50+Math.random()*60)}}
      else if(N>(this.restT??(s.menu?N+1.5:N+12))&&D<.12)this.sg=this.song();else if(this.restT==null)this.restT=N+(s.menu?1.5:12)}}
}
