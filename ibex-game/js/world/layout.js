// Где стоят валуны, ели, берёзы и норы сурков. Детерминировано: у всех одинаковый мир при любом качестве графики.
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
  const top=WORLD.treeLine-20;
  for(let i=0;i<130000&&trees.length<17000;i++){const x=(r()*2-1)*h,z=(r()*2-1)*h,y=hf.base(x,z);if(y>top+r()*50)continue;hf.normal(x,z,4,n);if(n.y<.72)continue;const d=N(x,z)+(top-y)/900;if(d<.47+r()*.20)continue;
    const s=(3.5+r()*r()*11)*(1-.55*ss(top-140,top+40,y));const t={x,z,y:hf.ground(x,z)-.15,s,rot:r()*6.28,r:.05+s*.018};trees.push(t);hf.addTree(t)}
  // лиственные: берёза и рябина на опушках и в долинах, поодиночке и рощами
  const l=rng(seed+21),leafy=[];for(let i=0;i<60000&&leafy.length<5200;i++){const x=(l()*2-1)*h,z=(l()*2-1)*h,y=hf.base(x,z);if(y>top-70+l()*40)continue;hf.normal(x,z,4,n);if(n.y<.76)continue;const d=N(z*.83+40,x*.83-60),f=N(x,z);if(d<.52+l()*.2||f>.62||hf.treeAt(x,z))continue;
    const s=(3.4+l()*l()*6.5)*(1-.4*ss(top-190,top-50,y)),t={x,z,y:hf.ground(x,z)-.12,s,rot:l()*6.28,r:.05+s*.014,k:l()<.30?1:0};leafy.push(t);hf.addTree(t)}
  // норы сурков: ровные луга
  const dens=[];for(let i=0;i<9000&&dens.length<150;i++){const x=(l()*2-1)*h,z=(l()*2-1)*h,s=hf.surface(x,z);if(s.kind!='grass'||s.ny<.86||hf.base(x,z)<90)continue;dens.push({x,z,y:hf.ground(x,z),rot:l()*6.28,s:.9+l()*.25})}
  return{rocks,trees,leafy,dens};
}
