// Весь звук синтезируется на лету: ветер, копыта, дыхание, сердце, голоса, музыка с нарастающей тревогой.
import {clamp,lerp} from './util.js';
export class Audio{
  constructor(){this.on=false;this.v={sfx:.9,music:.6,amb:.8};this.master=1;this.beat=0;this.next=0;this.bar=0;this.heart=0;this.br=0}
  start(){if(this.on){this.c.resume&&this.c.resume().catch(()=>{});return}
    const A=window.AudioContext||window.webkitAudioContext;if(!A)return;let c;try{c=this.c=new A()}catch(e){return}
    const g=(v,to)=>{const n=c.createGain();n.gain.value=v;n.connect(to);return n};
    const lim=c.createDynamicsCompressor();lim.threshold.value=-12;lim.ratio.value=6;lim.connect(c.destination);this.out=g(this.master,lim);
    this.sfx=g(this.v.sfx,this.out);this.mus=g(this.v.music*.55,this.out);this.amb=g(this.v.amb,this.out);
    const N=this.noise=c.createBuffer(1,c.sampleRate*3,c.sampleRate),d=N.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    // горное эхо
    const ir=c.createBuffer(2,c.sampleRate*2.6,c.sampleRate);for(let ch=0;ch<2;ch++){const a=ir.getChannelData(ch);let lp=0;for(let i=0;i<a.length;i++){const t=i/c.sampleRate;lp+=(Math.random()*2-1-lp)*(.5-.13*t);a[i]=lp*Math.exp(-t*2.3)*(t<.09?.1:1)+(Math.abs(t-.31-ch*.03)<.004||Math.abs(t-.62+ch*.04)<.006?lp*2.4:0)}}
    const rv=c.createConvolver();rv.buffer=ir;this.rev=g(.55,rv);rv.connect(this.out);this.mrev=g(.7,rv);
    // ветер: три полосы шума
    this.w=[[180,.7,'lowpass'],[520,1.1,'bandpass'],[1900,2.2,'bandpass']].map(([f,q,t])=>{const s=c.createBufferSource();s.buffer=N;s.loop=true;s.playbackRate.value=.7+Math.random()*.3;const b=c.createBiquadFilter();b.type=t;b.frequency.value=f;b.Q.value=q;const G=g(0,this.amb);s.connect(b);b.connect(G);s.start(0,Math.random()*2);return{b,G,f}});
    // тревожный низкий гул
    this.drone=[55,55.4,82.6].map((f,i)=>{const o=c.createOscillator();o.type=i==2?'triangle':'sawtooth';o.frequency.value=f;const b=c.createBiquadFilter();b.type='lowpass';b.frequency.value=190;const G=g(0,this.mus);o.connect(b);b.connect(G);o.start();return G});
    this.on=true;this.next=c.currentTime+.4}
  vol(k,v){this.v[k]=v;if(this.on)this[{sfx:'sfx',music:'mus',amb:'amb'}[k]].gain.setTargetAtTime(v*(k=='music'?.55:1),this.c.currentTime,.05)}
  mute(m){this.master=m?0:1;if(this.on)this.out.gain.setTargetAtTime(this.master,this.c.currentTime,.08)}
  // --- кирпичики
  n(t,{f=800,q=1,type='bandpass',a=.002,d=.08,v=.3,f2,pan=0,rev=0,rate=1}){const c=this.c,s=c.createBufferSource();s.buffer=this.noise;s.playbackRate.value=rate;const b=c.createBiquadFilter();b.type=type;b.Q.value=q;b.frequency.setValueAtTime(f,t);if(f2)b.frequency.exponentialRampToValueAtTime(f2,t+a+d);this.env(s.connect(b),t,a,d,v,pan,rev);s.start(t,Math.random()*2.5,a+d+.05)}
  o(t,{f=200,f2,type='sine',a=.004,d=.2,v=.3,pan=0,rev=0,bus,vib=0,lp}){const c=this.c,s=c.createOscillator();s.type=type;s.frequency.setValueAtTime(f,t);if(f2)s.frequency.exponentialRampToValueAtTime(f2,t+a+d);if(vib){const l=c.createOscillator(),g=c.createGain();l.frequency.value=vib;g.gain.value=f*.035;l.connect(g);g.connect(s.frequency);l.start(t);l.stop(t+a+d+.1)}let x=s;if(lp){const b=c.createBiquadFilter();b.type='lowpass';b.frequency.value=lp;x=s.connect(b)}this.env(x,t,a,d,v,pan,rev,bus);s.start(t);s.stop(t+a+d+.05)}
  env(x,t,a,d,v,pan,rev,bus){const c=this.c,g=c.createGain();g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(v,.0002),t+a);g.gain.exponentialRampToValueAtTime(.0001,t+a+d);x.connect(g);let o=g;if(c.createStereoPanner){o=c.createStereoPanner();o.pan.value=clamp(pan,-1,1);g.connect(o)}o.connect(bus||this.sfx);if(rev){const r=c.createGain();r.gain.value=rev;o.connect(r);r.connect(bus?this.mrev:this.rev)}}
  // положение источника → громкость и панорама
  at(p){if(!p||!this.lis)return{g:1,pan:0,far:0};const L=this.lis,dx=p.x-L.x,dz=p.z-L.z,d=Math.hypot(dx,dz,(p.y||L.y)-L.y);return{g:1/(1+d*d/130),pan:d<1?0:(dx*L.rx+dz*L.rz)/d*.8,far:clamp(d/90)}}
  step(p,surf,front,cat,k=1){if(!this.on)return;const{g,pan}=this.at(p);const v=g*k*(cat?.16:.5);if(v<.012)return;const t=this.c.currentTime,r=.85+Math.random()*.3;
    if(surf=='snow'){this.n(t,{f:1500*r,q:.7,d:.09,v:v*.45,pan,a:.012});this.n(t+.03,{f:3400*r,q:1.2,d:.06,v:v*.22,pan})}
    else if(surf=='grass')this.n(t,{f:420*r,q:.8,d:.07,v:v*.5,pan,a:.006});
    else{if(!cat){this.o(t,{f:(front?620:520)*r,f2:240,type:'triangle',d:.035,v:v*.35,pan,rev:.10});this.n(t,{f:2500*r,q:2.4,d:.025,v:v*.5,pan,rev:.08})}else this.n(t,{f:500*r,q:.8,d:.05,v:v*.6,pan});
      if(surf=='scree')for(let i=0;i<3;i++)this.n(t+.02+Math.random()*.12,{f:2800+Math.random()*2400,q:5,d:.02,v:v*.28*Math.random(),pan})}}
  play(k,p,x=1){if(!this.on)return;const{g,pan,far}=this.at(p),t=this.c.currentTime,v=g*x;const loud=Math.max(v,k=='whistle'||k=='roar'||k=='rockfall'?.12:0);if(loud<.008)return;
    switch(k){
      case'jump':this.n(t,{f:900,f2:300,q:.7,d:.16,v:.16*v,pan});this.n(t,{f:260,q:.8,d:.08,v:.35*v,pan});break;
      case'land':this.o(t,{f:110,f2:42,d:.16,v:.55*v,pan});this.n(t,{f:700,f2:220,q:.6,d:.18,v:.4*v,pan,rev:.1});break;
      case'whistle':this.n(t,{f:3100,f2:2300,q:9,a:.012,d:.26,v:1.3*loud,pan,rev:.9});this.o(t,{f:2700,f2:1900,type:'triangle',a:.012,d:.24,v:.20*loud,pan,rev:.9});break;
      case'snort':this.n(t,{f:1300,f2:600,q:1.6,a:.01,d:.2,v:.5*v,pan,rev:.3});break;
      case'bleat':this.o(t,{f:290,f2:230,type:'sawtooth',a:.05,d:.55,v:.22*v,pan,vib:11,lp:1500,rev:.35});this.n(t,{f:900,q:2,a:.04,d:.4,v:.07*v,pan});break;
      case'growl':for(let i=0;i<9;i++)this.o(t+i*.075,{f:62+Math.random()*16,type:'sawtooth',a:.012,d:.09,v:.30*v*(1-i/12),pan,lp:480});this.n(t,{f:380,q:.8,a:.15,d:.6,v:.18*v,pan});break;
      case'roar':this.o(t,{f:170,f2:75,type:'sawtooth',a:.06,d:.7,v:.4*loud,pan,vib:27,lp:900,rev:.7});this.n(t,{f:900,f2:320,q:.9,a:.05,d:.7,v:.5*loud,pan,rev:.6});break;
      case'hiss':this.n(t,{f:3600,f2:1700,q:.8,a:.04,d:.45,v:.3*v,pan});break;
      case'hit':this.o(t,{f:150,f2:48,d:.18,v:.8*v,pan});this.n(t,{f:1200,f2:300,q:.7,d:.1,v:.7*v,pan,rev:.2});break;
      case'horn':this.o(t,{f:820,f2:500,type:'square',d:.05,v:.16*v,pan,lp:2600,rev:.35});this.n(t,{f:2100,q:2,d:.04,v:.6*v,pan,rev:.3});this.o(t,{f:120,f2:55,d:.15,v:.6*v,pan});break;
      case'bite':this.n(t,{f:1500,f2:500,q:1.4,d:.06,v:.5*v,pan});this.n(t+.05,{f:700,q:1,d:.09,v:.35*v,pan});break;
      case'swing':this.n(t,{f:600,f2:1500,q:1.2,a:.06,d:.1,v:.16*v,pan});break;
      case'chew':for(let i=0;i<2;i++)this.n(t+i*.10,{f:1100+Math.random()*900,q:1.4,d:.05,v:.12*v,pan});break;
      case'knock':this.n(t,{f:400+Math.random()*500,q:1.5,d:.1,v:.8*v,pan,rev:.5});this.o(t,{f:130+Math.random()*60,f2:60,d:.12,v:.6*v,pan});break;
      case'rockfall':for(let i=0;i<16;i++)this.n(t+Math.random()*2.2,{f:120+Math.random()*420,q:1.1,d:.16+Math.random()*.2,v:.6*loud*Math.random(),pan,rev:.8});break;
      case'fall':this.n(t,{f:300,f2:90,q:.6,d:.5,v:.9*v,pan,rev:.4});this.o(t,{f:95,f2:30,d:.4,v:.9*v,pan});break;
      case'ui':this.o(t,{f:520,f2:390,type:'triangle',d:.06,v:.08});break;
      case'good':[293.7,440,587.3].forEach((f,i)=>this.o(t+i*.11,{f,type:'triangle',a:.02,d:.8,v:.13,rev:.6}));break;
      case'bad':[146.8,138.6,98].forEach((f,i)=>this.o(t+i*.32,{f,type:'sawtooth',a:.06,d:1.3,v:.16,lp:620,rev:.7}));break;
      case'sting':this.o(t,{f:73.4,type:'sawtooth',a:.02,d:1.3,v:.28,lp:700,rev:.4});this.o(t,{f:622,f2:588,type:'sawtooth',a:.03,d:1.1,v:.07,lp:2400,rev:.8});this.o(t,{f:52,f2:35,d:.6,v:.6});break;
    }}
  // s: {lis,wind,storm,speed,threat,pant,hp,night,menu}
  update(dt,s){if(!this.on)return;this.lis=s.lis;const c=this.c,t=c.currentTime,T=(p,v,k=.25)=>p.setTargetAtTime(v,t,k);
    const gu=.72+.28*Math.sin(t*.31)+.22*Math.sin(t*.83+2),sp=clamp(s.speed/15),al=clamp(s.alt||.3);
    T(this.w[0].G.gain,(.20+.45*s.storm)*gu);T(this.w[1].G.gain,(.05+.10*al+.38*s.storm+.20*sp*sp)*gu);T(this.w[2].G.gain,(.008+.10*s.storm+.05*sp*sp)*gu);T(this.w[1].b.frequency,420+260*gu+500*sp+300*s.storm);
    const D=s.threat;this.drone.forEach((g,i)=>T(g.gain,(i<2?.10:.07)*clamp(D*1.3-.12),.8));
    // сердце
    const hr=Math.max(D>.35?D:0,s.hp<35?.7:0);if(hr>0&&(this.heart-=dt)<0){this.heart=lerp(1.0,.42,hr);const v=.45*hr;this.o(t,{f:62,f2:38,d:.11,v});this.o(t+.17*lerp(1,.7,hr),{f:54,f2:34,d:.12,v:v*.75})}
    if(s.pant>.35&&(this.br-=dt)<0){this.br=.36;this.inh=!this.inh;this.n(t,{f:this.inh?1500:950,q:1.1,a:.07,d:.18,v:.075*s.pant})}
    this.music(t,D,s)}
  music(t,D,s){ // разрежённая мелодия в ре-дорийском; при угрозе вступают барабаны и остинато
    if(this.next<t-1)this.next=t+.1;
    while(this.next<t+.25){const N=this.next,b=this.beat++,hot=D>.45,step=hot?lerp(.27,.19,clamp((D-.45)*2)):.62;this.next+=step;const S=[146.8,164.8,174.6,220,246.9,261.6,293.7,329.6,349.2,440];
      if(hot){const i=b%8;if([0,3,6].includes(i))this.o(N,{f:i?92:74,f2:38,a:.003,d:.28,v:i?.38:.62,bus:this.mus,rev:.25});if(i==4||D>.8&&i%2)this.n2(N,.13*D);this.o(N,{f:[73.4,73.4,77.8,73.4,87.3,73.4,77.8,69.3][i],type:'sawtooth',a:.006,d:.15,v:.20,lp:520+D*600,bus:this.mus});if(D>.75&&b%16==0)this.o(N,{f:311,f2:293,type:'sawtooth',a:.4,d:1.8,v:.05,lp:1500,bus:this.mus,rev:.8})}
      else{const i=b%32,q=s.night>.5?.6:1;if(i%16==0){for(const f of i?[110,164.8,261.6]:[73.4,146.8,220])this.o(N,{f,type:'triangle',a:2.6,d:6.5,v:.085,lp:900,bus:this.mus,rev:.7})}
        if(D<.12&&(Math.random()<.24*q&&i%2==0||i==4)){this.mi=clamp((this.mi??5)+(Math.random()*5|0)-2,0,9);const f=S[this.mi]*2;this.o(N,{f:f*1.003,f2:f,type:'triangle',a:.09,d:1.5+Math.random(),v:.085,vib:5,lp:2100,bus:this.mus,rev:1});this.o(N,{f,a:.06,d:1.2,v:.05,bus:this.mus,rev:1})}}}}
  n2(t,v){const c=this.c,s=c.createBufferSource();s.buffer=this.noise;const b=c.createBiquadFilter();b.type='highpass';b.frequency.value=3000;s.connect(b);this.env(b,t,.002,.05,v,0,.2,this.mus);s.start(t,Math.random(),.1)}
}
