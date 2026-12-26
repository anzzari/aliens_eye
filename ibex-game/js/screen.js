// Экран: игра всегда горизонтальная. Телефон держат вертикально — картинка повёрнута; окно узкое — кадр 16:9 по центру. Здесь же полный экран.
export const stage={w:innerWidth,h:innerHeight,rot:false,x:0,y:0};
const coarse=matchMedia('(pointer:coarse)'),root=document.documentElement,subs=[];
export function measure(){
  const a=document.activeElement;if(coarse.matches&&a&&a.tagName=='INPUT'&&/text|search/.test(a.type)&&stage.w)return stage; // клавиатура открыта — размеры не трогаем
  const w=innerWidth,h=innerHeight,S=stage;S.x=S.y=0;S.rot=coarse.matches&&h>w;
  if(S.rot){S.w=h;S.h=w}else if(h>w*.9){S.w=w;S.h=Math.min(h,Math.max(Math.round(w*9/16),340));S.y=Math.round((h-S.h)/2)}else{S.w=w;S.h=h}
  const c=root.style;c.setProperty('--sw',S.w+'px');c.setProperty('--sh',S.h+'px');c.setProperty('--sy',S.y+'px');root.classList.toggle('rot',S.rot);return S}
// точка касания → координаты игрового кадра
export const at=e=>stage.rot?{x:e.clientY,y:innerWidth-e.clientX}:{x:e.clientX-stage.x,y:e.clientY-stage.y};
export const onStage=f=>subs.push(f);
const upd=()=>{measure();for(const f of subs)f()};
addEventListener('resize',upd);addEventListener('orientationchange',()=>setTimeout(upd,250));addEventListener('focusout',()=>setTimeout(upd,250));
export const isFull=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);
export const canFull=()=>!!(root.requestFullscreen||root.webkitRequestFullscreen)&&(document.fullscreenEnabled??document.webkitFullscreenEnabled??true);
// вызывать только из нажатия: иначе браузер откажет
export function full(on=true){try{
  if(!on){const x=document.exitFullscreen||document.webkitExitFullscreen;const r=x&&x.call(document);r&&r.catch&&r.catch(()=>{});return}
  if(isFull())return;const p=root.requestFullscreen||root.webkitRequestFullscreen;if(!p)return;const r=p.call(root,{navigationUI:'hide'});
  const lock=()=>{try{const o=screen.orientation&&screen.orientation.lock&&screen.orientation.lock('landscape');o&&o.catch&&o.catch(()=>{})}catch(_){}};r&&r.then?r.then(lock).catch(()=>{}):lock()}catch(e){}}
function buttons(){const f=isFull();for(const b of document.querySelectorAll('[data-full]')){b.hidden=!canFull();b.setAttribute('aria-pressed',f);b.querySelector('path').setAttribute('d',f?'M9 4v5H4m11-5v5h5M9 20v-5H4m11 5v-5h5':'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5')}}
for(const n of['fullscreenchange','webkitfullscreenchange'])document.addEventListener(n,()=>{buttons();upd()});
export function initScreen(){measure();for(const b of document.querySelectorAll('[data-full]'))b.addEventListener('click',()=>full(!isFull()));buttons()}
measure();
