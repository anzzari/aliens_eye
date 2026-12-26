// Где стоят валуны и ели. Детерминировано: у всех одинаковый мир при любом качестве графики.
import {rng,ss} from '../util.js';import {WORLD} from '../config.js';
export function layout(hf,seed=5){
  const r=rng(seed),rocks=[],trees=[],C=25,h=hf.half-20,n={};
  for(let z=-h;z<h;z+=C)for(let x=-h;x<h;x+=C){
    let X=x+r()*C,Z=z+r()*C;hf.normal(X,Z,5,n);const k=r();
    if(n.y>.60&&n.y<.95&&k<.42){const m=1+(r()*r()*5|0),b=.45+r()*r()*2.6;
      for(let i=0;i<m;i++){const R=i?b*(.25+r()*.45):b,a=X+(i?(r()-.5)*b*5:0),c=Z+(i?(r()-.5)*b*5:0);const q={x:a,z:c,y:hf.ground(a,c)-R*.34,r:R,h:R*(.62+r()*.45),rot:r()*6.28,v:r()*3|0};rocks.push(q);if(R>.3)hf.addRock(q)}}
  }
  // ельники в нижнем поясе, пятнами, к верхней границе леса редеют и мельчают
  const g=rng(seed+9),L=[...Array(65*65)].map(()=>g()),N=(x,z)=>{const u=(x/2/h+.5)*63.9,v=(z/2/h+.5)*63.9,i=u|0,j=v|0,a=u-i,b=v-j;return(L[j*65+i]*(1-a)+L[j*65+i+1]*a)*(1-b)+(L[j*65+65+i]*(1-a)+L[j*65+66+i]*a)*b};
  const top=WORLD.snowLine-60;
  for(let i=0;i<130000&&trees.length<14000;i++){const x=(r()*2-1)*h,z=(r()*2-1)*h,y=hf.base(x,z);if(y>top+r()*50)continue;hf.normal(x,z,4,n);if(n.y<.72)continue;const d=N(x,z)+(top-y)/900;if(d<.50+r()*.22)continue;
    const s=(3.5+r()*r()*11)*(1-.55*ss(top-140,top+40,y));const t={x,z,y:hf.ground(x,z)-.15,s,rot:r()*6.28,r:.05+s*.018};trees.push(t);hf.addTree(t)}
  return{rocks,trees};
}
