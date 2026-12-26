// Звук: живые записи зверей, шагов и природы (js/samples.js), ветер, эхо гор и редкая музыка — струна, чаша, барабан.
import {clamp,lerp,ss} from './util.js';import {Samples} from './samples.js';
// громкость, высота (разброс), эхо, нижняя громкость вдали. Имя события → запись
const K={jump:{s:'tear',v:.5,e:.03},land:{s:'land',v:.75,e:.10},whistle:{s:'whistle',v:.95,e:.55,far:.10},snort:{s:'snort',v:.8,e:.12},bleat:{s:'bleat',v:.62,e:.22},cry:{s:'cry',v:.8,e:.35,far:.05},growl:{s:'growl',v:.8,e:.10},roar:{s:'roar',v:.95,e:.45,far:.08},snarl:{s:'snarl',v:.8,e:.16},hiss:{s:'hiss',v:.7,e:.06},yowl:{s:'yowl',v:.7,e:.75,far:.06},chuff:{s:'chuff',v:.8,e:.10},
  hit:{s:'hit',v:.85,e:.10},horn:{s:'horn',v:.95,e:.45,far:.05},bite:{s:'bite',v:.9,e:.04},swing:{s:'swing',v:.7,e:.02},chew:{s:'chew',v:.55,e:0},tear:{s:'tear',v:.6,e:0},roll:{s:'roll',v:.85,e:.08},knock:{s:'knock',v:.8,e:.40},rockfall:{s:'rockfall',v:.9,e:.6,far:.12},fall:{s:'fall',v:.95,e:.25},marmot:{s:'whistle',v:.55,e:.45,far:.05,r:1.5}};
export class Audio{
  constructor(){this.on=false;this.v={sfx:.9,music:.6,amb:.8};this.master=1;this.beat=0;this.next=0;this.heart=0;this.br=0;this.smp=new Samples();this.foot=new Map();this.wildT=6;this.loops={}}
  start(){if(this.on){this.c.resume&&this.c.resume().catch(()=>{});return}
    const A=window.AudioContext||window.webkitAudioContext;if(!A)return;let c;try{c=this.c=new A()}catch(e){return}
    const g=(v,to)=>{const n=c.createGain();n.gain.value=v;n.connect(to);return n};
    const lim=c.createDynamicsCompressor();lim.threshold.value=-10;lim.ratio.value=5;lim.attack.value=.004;lim.release.value=.18;lim.connect(c.destination);this.out=g(this.master,lim);
    this.sfx=g(this.v.sfx,this.out);this.mus=g(this.v.music*.55,this.out);this.duckN=g(1,this.out);this.amb=g(this.v.amb,this.duckN);
    const N=this.noise=c.createBuffer(1,c.sampleRate*3,c.sampleRate),d=N.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    // горное эхо: редкие отражения от дальних склонов и мягкий хвост
    const ir=c.createBuffer(2,c.sampleRate*2.8,c.sampleRate);for(let ch=0;ch<2;ch++){const a=ir.getChannelData(ch);let lp=0;for(let i=0;i<a.length;i++){const t=i/c.sampleRate;lp+=(Math.random()*2-1-lp)*(.42-.12*t);a[i]=lp*Math.exp(-t*2.5)*(t<.07?.12:.8);for(const[e,q]of[[.29,2],[.55,1.5],[.93,1]])if(Math.abs(t-e-ch*.035)<.010)a[i]+=lp*q*Math.exp(-t)}}
    const rv=c.createConvolver();rv.buffer=ir;this.rev=g(.55,rv);rv.connect(this.out);this.mrev=g(.7,rv);
    // струна: щипок с затуханием в самой струне (как у комуза)
    {const sr=c.sampleRate,b=this.str=c.createBuffer(1,sr*3.2|0,sr),o=b.getChannelData(0),p=Math.round(sr/146.8),r=new Float32Array(p);let q=0;for(let i=0;i<p;i++){q+=(Math.random()*2-1-q)*.42;r[i]=q}for(let i=0,y=0;i<o.length;i++){const k=i%p,v=r[k];r[k]=(v+r[(k+1)%p])*.5*.9968;y+=(v-y)*.55;o[i]=y*1.6*Math.min(1,(o.length-i)/sr)}}
    // ветер: полосы шума под живой записью
    this.w=[[180,.7,'lowpass'],[520,1.1,'bandpass'],[1900,2.2,'bandpass']].map(([f,q,t])=>{const s=c.createBufferSource();s.buffer=N;s.loop=true;s.playbackRate.value=.7+Math.random()*.3;const b=c.createBiquadFilter();b.type=t;b.frequency.value=f;b.Q.value=q;const G=g(0,this.amb);s.connect(b);b.connect(G);s.start(0,Math.random()*2);return{b,G,f}});
    // тревожный низкий гул
    this.drone=[55,55.4,82.6].map((f,i)=>{const o=c.createOscillator();o.type=i==2?'triangle':'sawtooth';o.frequency.value=f;const b=c.createBiquadFilter();b.type='lowpass';b.frequency.value=170;const G=g(0,this.mus);o.connect(b);b.connect(G);o.start();return G});
    this.on=true;this.next=c.currentTime+1.4;this.smp.load(c)}
  vol(k,v){this.v[k]=v;if(this.on)this[{sfx:'sfx',music:'mus',amb:'amb'}[k]].gain.setTargetAtTime(v*(k=='music'?.55:1),this.c.currentTime,.05)}
  mute(m){this.master=m?0:1;if(this.on)this.out.gain.setTargetAtTime(this.master,this.c.currentTime,.08)}
  duck(d){if(!this.on)return;const t=this.c.currentTime,g=this.duckN.gain;g.setTargetAtTime(.55,t,.08);g.setTargetAtTime(1,t+d,.35)} // фон тише, пока говорит голос
  // --- кирпичики
  o(t,{f=200,f2,type='sine',a=.004,d=.2,v=.3,pan=0,rev=0,bus,lp}){const c=this.c,s=c.createOscillator();s.type=type;s.frequency.setValueAtTime(f,t);if(f2)s.frequency.exponentialRampToValueAtTime(f2,t+a+d);let x=s;if(lp){const b=c.createBiquadFilter();b.type='lowpass';b.frequency.value=lp;x=s.connect(b)}
    const g=c.createGain();g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(v,.0002),t+a);g.gain.exponentialRampToValueAtTime(.0001,t+a+d);x.connect(g);this.route(g,pan,rev,bus);s.start(t);s.stop(t+a+d+.05)}
  route(x,pan,rev,bus){const c=this.c;let o=x;if(pan&&c.createStereoPanner){o=c.createStereoPanner();o.pan.value=clamp(pan,-1,1);x.connect(o)}o.connect(bus||this.sfx);if(rev){const r=c.createGain();r.gain.value=rev;o.connect(r);r.connect(bus&&bus!=this.amb?this.mrev:this.rev)}}
  // живая запись: v — громкость, rate — высота, lp — глухость (расстояние, мягкая лапа)
  smpl(k,{v=1,rate=1,pan=0,lp=0,rev=0,bus,t=0,a=0}={}){const s=this.smp.pick(k);if(!s||v<.004)return null;const c=this.c,q=c.createBufferSource(),g=c.createGain(),T=Math.max(t,c.currentTime);q.buffer=s.b;q.playbackRate.value=rate;g.gain.value=v;if(a){g.gain.setValueAtTime(0,T);g.gain.linearRampToValueAtTime(v,T+a)}
    let x=q;if(lp&&lp<14000){const b=c.createBiquadFilter();b.type='lowpass';b.frequency.value=lp;b.Q.value=.3;x=q.connect(b)}x.connect(g);this.route(g,pan,rev,bus);q.start(T,s.t,s.l);return{g,s:q,l:s.l/rate}}
  pluck(t,f,v,rev=.6,lp=2400){const c=this.c,s=c.createBufferSource(),g=c.createGain(),b=c.createBiquadFilter();s.buffer=this.str;s.playbackRate.value=f/146.8;b.type='lowpass';b.frequency.value=lp;g.gain.value=v;s.connect(b);b.connect(g);this.route(g,Math.random()*.4-.2,rev,this.mus);s.start(t)}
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
      case'ui':return this.smpl('tap',{v:.55,rate:.95+Math.random()*.1});
      case'good':return this.smpl('bowl',{v:.42,rate:1.12,rev:.4});
      case'bad':this.smpl('drum',{v:.8,rate:.7,rev:.5});return this.smpl('gong',{v:.75,rate:.8,rev:.5});
      case'sting':this.smpl('drum',{v:.75,rate:.8,rev:.4});return this.smpl('gong',{v:.30,rate:1.25,rev:.6})}
    const q=K[k];if(!q)return null;const{g,pan,lp,far}=this.at(p),v=Math.max(g*x,(q.far||0)*Math.min(x,1));if(v<.006)return null;return this.smpl(q.s,{v:q.v*v,rate:r*(q.r||1)*(.96+Math.random()*.08),pan,lp,rev:q.e*(.5+far)})}
  // непрерывный фон: два сдвинутых слоя одной записи дают ширину
  loop(n,v,k=.8){const L=this.smp.loops[n];if(!L)return;let e=this.loops[n];if(!e){if(v<.004)return;const c=this.c,G=c.createGain();G.gain.value=0;G.connect(this.amb);e=this.loops[n]={G};for(const s of[-1,1]){const q=c.createBufferSource();q.buffer=L.b;q.loop=true;q.loopStart=L.t;q.loopEnd=L.t+L.l;q.playbackRate.value=1+s*.012;let o=q;if(c.createStereoPanner){o=c.createStereoPanner();o.pan.value=s*.65;q.connect(o)}o.connect(G);q.start(0,L.t+(s>0?L.l*.47:0))}}
    e.G.gain.setTargetAtTime(v,this.c.currentTime,k)}
  // s: {lis,wind,storm,speed,threat,pant,hp,night,alt,menu,cat,sea — веса времён года [весна,лето,осень,зима],tree,hour}
  update(dt,s){if(!this.on)return;this.lis=s.lis;const c=this.c,t=c.currentTime,T=(p,v,k=.25)=>p.setTargetAtTime(v,t,k);
    const gu=.72+.28*Math.sin(t*.31)+.22*Math.sin(t*.83+2),sp=clamp(s.speed/15),al=clamp(s.alt||.3),S=s.sea||[0,1,0,0],day=1-s.night,calm=1-s.storm,tr=s.tree??.6;
    T(this.w[0].G.gain,(.11+.36*s.storm)*gu);T(this.w[1].G.gain,(.022+.05*al+.28*s.storm+.15*sp*sp)*gu);T(this.w[2].G.gain,(.004+.08*s.storm+.04*sp*sp)*gu);T(this.w[1].b.frequency,420+260*gu+500*sp+300*s.storm);
    this.loop('gust',(.10+.22*al+.85*s.storm+.14*S[3])*gu*gu,.6);
    const h=s.hour??12,noon=ss(8,11,h)*ss(18.5,16,h);
    this.loop('birds',day*calm*tr*(S[0]*.62+S[1]*.40+S[2]*.10)*(.6+.4*Math.sin(t*.07)),1.5);
    this.loop('meadow',noon*calm*(1-al*.7)*(S[1]*.55+S[0]*.28),1.5);
    this.loop('crickets',s.night*calm*(S[1]*.50+S[2]*.16)*(1-al*.6),1.5);this.loop('nightbugs',s.night*calm*S[1]*.38*(1-al*.6),1.5);
    this.loop('leaves',calm*tr*(S[2]*.62+S[1]*.12)*gu,1.2);
    this.wild(dt,s,S,day,calm,tr,al);
    const D=s.threat;this.drone.forEach((g,i)=>T(g.gain,(i<2?.10:.07)*clamp(D*1.3-.12),.8));
    // сердце и дыхание слышны только когда важны
    const hr=Math.max(D>.35?D:0,s.hp<35?.7:0);if(hr>0&&(this.heart-=dt)<0){this.heart=lerp(1.0,.44,hr);const v=.55*hr;this.smpl('heart',{v});this.smpl('heart',{v:v*.7,rate:.9,t:t+.17*lerp(1,.75,hr)})}
    if(s.pant>.35&&(this.br-=dt)<0){this.br=s.cat?.40:.52;this.smpl(s.cat?'pantC':'pantG',{v:.75*s.pant,rate:.94+Math.random()*.12})}
    this.music(t,D,s)}
  // голоса гор: ворон, орёл, дятел, дрозд, сова — издалека, с эхом, каждый в своё время года и суток
  wild(dt,s,S,day,calm,tr,al){if((this.wildT-=dt)>0||s.menu&&this.wildT>-1)return;this.wildT=7+Math.random()*15;if(calm<.5)return;const h=s.hour??12,L=[['raven',day*(.35+.5*S[3]+.3*S[2])],['eagle',day*(.25+.45*al)*(1-S[3]*.6)],['wood',day*tr*(S[0]*.8+.12)],['thrush',tr*(S[0]*1.2+S[1]*.6)*Math.max(ss(4.5,5.5,h)*ss(9.5,7,h),ss(16,18,h)*ss(20.5,19.5,h))*2],['owl',s.night*tr*.9],['yowl',s.night*(.10+.25*S[3])]];
    let q=L.reduce((a,b)=>a+b[1],0)*Math.random();for(const[k,w]of L)if((q-=w)<0){const d=40+Math.random()*90;this.smpl(k,{v:lerp(.55,.16,d/130),pan:Math.random()*1.6-.8,lp:lerp(7000,2600,d/130),rev:.5,rate:.95+Math.random()*.1,bus:this.amb});break}}
  music(t,D,s){ // редкая струна в ре-дорийском над тихим фоном; при угрозе — низкие барабаны и глухое остинато
    if(this.next<t-1)this.next=t+.1;
    while(this.next<t+.25){const N=this.next,b=this.beat++,hot=D>.45,step=hot?lerp(.29,.21,clamp((D-.45)*2)):.62;this.next+=step;const S=[73.4,87.3,98,110,130.8,146.8,164.8,196,220,261.6];
      if(hot){const i=b%8;if(i==0||i==3||i==6&&D>.6)this.smpl('drum',{v:i?.42:.72,rate:i?.98:.76,rev:.25,bus:this.mus,t:N});if(D>.8&&(i==5||i==7))this.smpl('drum',{v:.22,rate:1.3,bus:this.mus,t:N});if(i%2==0||D>.7)this.pluck(N,[73.4,73.4,77.8,73.4,87.3,73.4,77.8,69.3][i],.30,.15,420+D*500)}
      else{const i=b%48,q=s.night>.5?.55:1;if(i%24==0)for(const f of i?[110,164.8,220]:[73.4,146.8,220])this.o(N,{f,type:'triangle',a:4.5,d:8.5,v:.050,lp:620,bus:this.mus,rev:.6});
        if(i==30&&Math.random()<.5)this.smpl('bowl',{v:.12,rate:.66,rev:.8,bus:this.mus,t:N});
        if(D<.12){if(i%12==0)this.phr=Math.random()<.62*q?[...'x.xx..x.....'].map((c,j)=>c=='x'&&Math.random()<.8):null;const p=this.phr;if(p&&p[i%12]){this.mi=clamp((this.mi??5)+(Math.random()*5|0)-2,0,9);this.pluck(N+Math.random()*.02,S[this.mi]*(this.mi<3?2:1),.34,.75,1900);if(Math.random()<.18)this.pluck(N+.09,S[Math.min(9,this.mi+2)],.16,.75,1700)}}}}}
}
