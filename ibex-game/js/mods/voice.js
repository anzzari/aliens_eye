// Голос предупреждает об опасности на языке игры. Файлы: assets/voice/<язык>/<id>.mp3, фразы — tools/build_voice.py.
import {bin} from '../assets.js';import {lang} from '../lang.js';import {awareness} from './eye.js';
const buf=new Map(),cd={};let busy=0,cur=null,st={};
// id: [важность, пауза до повтора в секундах]
const RULE={grab:[9,6],charge:[8,9],seen:[7,14],rocks:[7,8],near:[6,28],alarm:[5,20],rival:[5,40],wary:[4,25],hurt:[4,45],gone:[3,20],kill:[3,5],storm:[2,30],hungry:[2,90],night:[1,200]};
async function load(g,id){const u=`assets/voice/${lang()}/${id}.mp3`;if(!buf.has(u))buf.set(u,bin(u,1).then(b=>g.snd.c.decodeAudioData(b)).catch(()=>null));return buf.get(u)}
export async function say(g,id){if(!g.set.voice||!g.snd.on||g.state!='play')return;const now=performance.now()/1000,[p,w]=RULE[id];if((cd[id]||0)>now||cur&&busy>now&&cur.p>=p)return;cd[id]=now+w;const token={p};if(cur&&cur.stop)cur.stop();cur=token;busy=now+3;const b=await load(g,id);if(!b||cur!==token)return;
  const c=g.snd.c,s=c.createBufferSource(),v=c.createGain();s.buffer=b;v.gain.value=g.set.voice*1.25;s.connect(v);v.connect(g.snd.out);const r=c.createGain();r.gain.value=.12;v.connect(r);r.connect(g.snd.rev);s.start();busy=performance.now()/1000+b.duration+.4;token.stop=()=>{try{v.gain.setTargetAtTime(0,c.currentTime,.03);s.stop(c.currentTime+.15)}catch(e){}};
  g.snd.duck&&g.snd.duck(b.duration);g.said=id}
export default{id:'voice',defaults:{voice:.9},settings:[['Звук'],['voice','Голос-предупреждение',[0,1,.05]]],rows:[['Голос-предупреждение','Warning voice','경고 음성','Uyarı sesi']],
  start(g){st={night:g.sim.night>.4,quiet:0};for(const k in cd)delete cd[k];if(g.snd.on)for(const id in RULE)setTimeout(()=>g.snd.on&&load(g,id),1500)},
  event(g,e){const P=g.player,ib=g.kind=='ibex';if(P.dead)return;switch(e.t){
    case'charge':if(e.q===P)say(g,'charge');break;case'grab':if(e.q===P)say(g,'grab');break;case'rockfall':say(g,'rocks');break;case'storm':say(g,'storm');break;
    case'alarm':if(ib&&e.a.herd===P.herd)say(g,'alarm');break;case'giveup':if(e.q===P)say(g,'gone');break;case'dead':if(e.killer===P)say(g,'kill');break;case'growl':if(!ib&&e.a.state=='rival')say(g,'rival');break}},
  update(g){const P=g.player;if(P.dead)return;const a=awareness(g).v,ib=g.kind=='ibex';
    if(ib){if(a>.42&&a<.95&&!(st.a>.42))say(g,'near')}else{if(a>=.95&&!(st.a>=.95))say(g,'seen');else if(a>.45&&!(st.a>.45))say(g,'wary')}st.a=a;
    if(P.hp<32&&!st.low)say(g,'hurt');st.low=P.hp<32;if(P.food<28&&!st.hun)say(g,'hungry');st.hun=P.food<30;const n=g.sim.night>.4;if(n&&!st.night)say(g,'night');st.night=n}};
