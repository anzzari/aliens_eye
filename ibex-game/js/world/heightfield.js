// Рельеф без графики: высоты, нормали, тип поверхности. Используется физикой, ИИ и тестами.
import {clamp,ss,rng} from '../util.js';
import {WORLD} from '../config.js';
export const DN=256, DSIZE=96; // тайл мелкого рельефа
export class Heightfield{
  constructor(meta,h16,mask){
    this.snow=WORLD.snowBase; // где сейчас лежит снег: меняется со временем года
    this.meta=meta;this.size=meta.size;this.half=meta.size/2;const n=this.n=meta.n;this.cell=meta.size/(n-1);
    const d=this.data=new Float32Array(n*n*2),k=(meta.max-meta.min)/65535;
    for(let i=0;i<n*n;i++)d[i*2]=meta.min+h16[i]*k;
    // второй канал — сила мелкого рельефа: камень «рваный», луга и снег гладкие
    const c=this.cell;
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const a=Math.max(0,i-2),b=Math.min(n-1,i+2),e=Math.max(0,j-2),f=Math.min(n-1,j+2);
      const gx=(d[(j*n+b)*2]-d[(j*n+a)*2])/((b-a)*c),gz=(d[(f*n+i)*2]-d[(e*n+i)*2])/((f-e)*c);
      const s=Math.hypot(gx,gz),ed=Math.min(i,j,n-1-i,n-1-j);
      d[(j*n+i)*2+1]=(.10+1.15*ss(.45,1.3,s))*clamp((ed-2)/40);
    }
    this.mask=mask;          // {n,data RGBA} или null
    this.detail=makeDetail();
    this.trees=new Map();this.rocks=new Map();    // сетка валунов, на которые можно запрыгнуть
  }
  base(x,z,ch=0){
    const n=this.n,u=clamp((x+this.half)/this.cell,0,n-1.001),v=clamp((z+this.half)/this.cell,0,n-1.001);
    const i=u|0,j=v|0,fx=u-i,fy=v-j,d=this.data,o=(j*n+i)*2+ch,p=o+n*2;
    return(d[o]*(1-fx)+d[o+2]*fx)*(1-fy)+(d[p]*(1-fx)+d[p+2]*fx)*fy;
  }
  det(x,z){
    let u=x/DSIZE*DN,v=z/DSIZE*DN;const i=Math.floor(u),j=Math.floor(v),fx=u-i,fy=v-j,m=DN-1,d=this.detail;
    const a=i&m,b=i+1&m,c=(j&m)*DN,e=(j+1&m)*DN;
    return(d[c+a]*(1-fx)+d[c+b]*fx)*(1-fy)+(d[e+a]*(1-fx)+d[e+b]*fx)*fy;
  }
  ground(x,z){return this.base(x,z)+this.det(x,z)*this.base(x,z,1)}
  height(x,z){
    let h=this.ground(x,z);
    const L=this.rocks.get(Math.floor(x/8)+','+Math.floor(z/8));
    if(L)for(const r of L){const dx=(x-r.x)/r.r,dz=(z-r.z)/r.r,q=dx*dx+dz*dz;if(q<1){const y=r.y+r.h*Math.sqrt(1-q*q);if(y>h)h=y}}
    return h;
  }
  addRock(r){for(let i=Math.floor((r.x-r.r)/8);i<=Math.floor((r.x+r.r)/8);i++)for(let j=Math.floor((r.z-r.r)/8);j<=Math.floor((r.z+r.r)/8);j++){const k=i+','+j;(this.rocks.get(k)||this.rocks.set(k,[]).get(k)).push(r)}}
  addTree(t){const k=Math.floor(t.x/6)+','+Math.floor(t.z/6);(this.trees.get(k)||this.trees.set(k,[]).get(k)).push(t)}
  treeAt(x,z){const i=Math.floor(x/6),j=Math.floor(z/6);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const L=this.trees.get((i+a)+','+(j+b));if(L)for(const t of L)if((t.x-x)**2+(t.z-z)**2<.8)return t}return null}
  // нормаль, усреднённая на шаге e
  normal(x,z,e=.7,out={}){
    const a=(this.height(x-e,z)-this.height(x+e,z))/(2*e),b=(this.height(x,z-e)-this.height(x,z+e))/(2*e),l=Math.hypot(a,1,b);
    out.x=a/l;out.y=1/l;out.z=b/l;return out;
  }
  maskAt(x,z,c){
    if(!this.mask)return .5;const n=this.mask.n,i=clamp(Math.round((x+this.half)/this.size*(n-1)),0,n-1),j=clamp(Math.round((z+this.half)/this.size*(n-1)),0,n-1);
    return this.mask.data[(j*n+i)*4+c]/255;
  }
  // те же формулы, что в шейдере ландшафта (GLSL_SURF)
  surface(x,z){
    const y=this.ground(x,z),n=this.normal(x,z,1.6,_n),m=this.maskAt(x,z,2);
    const snow=ss(-.5,.5,(y-this.snow+(m-.5)*420-n.z*70)/150)*ss(.50,.68,n.y+(m-.5)*.12);
    const grass=ss(.70,.83,n.y+(m-.5)*.16)*(1-ss(500,730,y+(m-.5)*260));
    const kind=snow>.5?'snow':n.y<.66?'rock':grass>.5?'grass':'scree';
    return{kind,snow,grass,ny:n.y};
  }
  visible(ax,ay,az,bx,by,bz){
    const d=Math.hypot(bx-ax,bz-az),s=Math.max(3,Math.min(28,d/5|0));
    for(let i=1;i<s;i++){const t=i/s;if(this.base(ax+(bx-ax)*t,az+(bz-az)*t)>ay+(by-ay)*t+.25)return false}
    return true;
  }
}
const _n={};
function makeDetail(){
  const N=DN,out=new Float32Array(N*N),r=rng(99);
  // бесшовный гребневой шум: периоды 12, 6, 3 м (меньше шаг сетки уже не покажет)
  let amp=1;
  for(const g of[8,16,32]){
    const l=new Float32Array(g*g).map(()=>r());
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){
      const u=i/N*g,v=j/N*g,a=u|0,b=v|0,fx=u-a,fy=v-b,X=fx*fx*(3-2*fx),Y=fy*fy*(3-2*fy),q=(p,s)=>l[(s%g)*g+p%g];
      const n=(q(a,b)*(1-X)+q(a+1,b)*X)*(1-Y)+(q(a,b+1)*(1-X)+q(a+1,b+1)*X)*Y;
      out[j*N+i]+=amp*(.62-Math.abs(n-.5)*2.5);
    }
    amp*=.5;
  }
  return out;
}
