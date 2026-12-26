// Кадр: HDR → свечение и лучи → тональная кривая, цвет, виньетка, зерно.
import * as T from '../vendor/three.module.js';
const VS='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Post{
  constructor(r,q){this.r=r;this.q=q;this.sc=new T.Scene();this.cam=new T.Camera();this.quad=new T.Mesh(new T.PlaneGeometry(2,2));this.quad.frustumCulled=false;this.sc.add(this.quad);
    const o={type:T.HalfFloatType,depthBuffer:false};this.mode='auto';this.rt=this.main();this.ldr=new T.WebGLRenderTarget(4,4,{depthBuffer:false});this.b=[0,1,2,3].map(()=>new T.WebGLRenderTarget(4,4,o));this.rays=new T.WebGLRenderTarget(4,4,o);
    const M=(u,f)=>new T.ShaderMaterial({uniforms:u,vertexShader:VS,fragmentShader:'varying vec2 v;'+f,depthTest:false,depthWrite:false});
    this.dn=M({t:{value:null},p:{value:new T.Vector2()},k:{value:0}},`uniform sampler2D t;uniform vec2 p;uniform float k;vec3 g(vec2 o){vec3 c=min(texture2D(t,v+o*p).rgb,vec3(24.));if(k>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.95,2.6,l);}return c;}void main(){gl_FragColor=vec4((g(vec2(0.))*4.+g(vec2(1.,1.))+g(vec2(-1.,1.))+g(vec2(1.,-1.))+g(vec2(-1.,-1.)))/8.,1.);}`);
    this.up=M({t:{value:null},p:{value:new T.Vector2()}},`uniform sampler2D t;uniform vec2 p;void main(){vec3 c=vec3(0.);c+=texture2D(t,v+vec2(-2.,0.)*p).rgb+texture2D(t,v+vec2(2.,0.)*p).rgb+texture2D(t,v+vec2(0.,2.)*p).rgb+texture2D(t,v+vec2(0.,-2.)*p).rgb;c+=2.*(texture2D(t,v+vec2(1.,1.)*p).rgb+texture2D(t,v+vec2(-1.,1.)*p).rgb+texture2D(t,v+vec2(1.,-1.)*p).rgb+texture2D(t,v+vec2(-1.,-1.)*p).rgb);gl_FragColor=vec4(c/12.*.85,1.);}`);this.up.blending=T.AdditiveBlending;this.up.transparent=true;
    this.ry=M({t:{value:null},s:{value:new T.Vector3()}},`uniform sampler2D t;uniform vec3 s;void main(){vec2 d=(s.xy-v)/22.;vec2 p=v+d*fract(sin(dot(v,vec2(127.1,311.7)))*4375.5);vec3 c=vec3(0.);float w=1.;for(int i=0;i<20;i++){c+=min(texture2D(t,p).rgb,vec3(3.))*w;w*=.94;p+=d;}gl_FragColor=vec4(c/20.*s.z,1.);}`);
    this.db=new T.Vector2();
    // FXAA + растяжка до экрана с лёгкой резкостью
    this.fx=M({t:{value:null},p:{value:new T.Vector2()},a:{value:1},s:{value:.2}},`uniform sampler2D t;uniform vec2 p;uniform float a,s;const vec3 L=vec3(.299,.587,.114);
      void main(){vec3 m=texture2D(t,v).rgb;vec3 A=texture2D(t,v+vec2(-.5,-.5)*p).rgb,B=texture2D(t,v+vec2(.5,-.5)*p).rgb,C=texture2D(t,v+vec2(-.5,.5)*p).rgb,D=texture2D(t,v+vec2(.5,.5)*p).rgb;vec3 o=m;
        vec3 N=texture2D(t,v+vec2(0.,1.)*p).rgb,S=texture2D(t,v-vec2(0.,1.)*p).rgb,E=texture2D(t,v+vec2(1.,0.)*p).rgb,W=texture2D(t,v-vec2(1.,0.)*p).rgb;
        if(a>.5){float a0=dot(texture2D(t,v+vec2(-1.,-1.)*p).rgb,L),b0=dot(texture2D(t,v+vec2(1.,-1.)*p).rgb,L),c0=dot(texture2D(t,v+vec2(-1.,1.)*p).rgb,L),d0=dot(texture2D(t,v+vec2(1.,1.)*p).rgb,L),m0=dot(m,L);
          float lo=min(m0,min(min(a0,b0),min(c0,d0))),hi=max(m0,max(max(a0,b0),max(c0,d0)));
          if(hi-lo>max(.035,hi*.11)){vec2 d=vec2(-((a0+b0)-(c0+d0)),(a0+c0)-(b0+d0));float r=max((a0+b0+c0+d0)*.03125,.0078125);d=clamp(d/(min(abs(d.x),abs(d.y))+r),-8.,8.)*p;
            vec3 q=.5*(texture2D(t,v+d*(1./3.-.5)).rgb+texture2D(t,v+d*(2./3.-.5)).rgb),z=q*.5+.25*(texture2D(t,v-d*.5).rgb+texture2D(t,v+d*.5).rgb);float l=dot(z,L);o=l<lo||l>hi?q:z;}}
        vec3 mn=min(m,min(min(N,S),min(E,W))),mx=max(m,max(max(N,S),max(E,W)));o=clamp(o+(o-(N+S+E+W+A+B+C+D)*.125)*s,min(mn,o),max(mx,o));
        gl_FragColor=vec4(o,1.);}`);
    this.fin=M({t:{value:null},b:{value:null},y:{value:null},k:{value:new T.Vector4(.05,1,0,0)},e:{value:.8},s:{value:0},h:{value:new T.Vector4()},w:{value:new T.Vector2(1,1)},g:{value:1}},`uniform sampler2D t,b,y;uniform vec4 k,h;uniform float e,s,g;uniform vec2 w;
      vec3 aces(vec3 c){c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;vec3 a=c*(c+.0245786)-.000090537,d=c*(.983729*c+.4329510)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/d),0.,1.);}
      void main(){vec2 q=v-.5;float r=dot(q,q);vec3 c;
        if(s>.01){c=vec3(0.);float j=fract(sin(dot(v,vec2(12.9,78.2))+k.w)*43758.5);for(int i=0;i<6;i++){float a=(float(i)+j)/6.;c+=texture2D(t,v-q*a*r*s*.34).rgb;}c/=6.;}else c=texture2D(t,v).rgb;
        c+=texture2D(b,v).rgb*k.x+texture2D(y,v).rgb*k.y;
        c*=e;float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.10-h.y*.55);c*=mix(vec3(.96,.99,1.05),vec3(1.05,1.,.94),smoothstep(0.,.8,l));c=aces(c);
        c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
        // трава уходит из ядовитой зелени в тёплую, тени чуть приподняты и холоднее, света теплее
        float gr=max(0.,c.g-max(c.r,c.b));c+=vec3(.34,-.05,.02)*gr;float y1=dot(c,vec3(.299,.587,.114));c+=vec3(.010,.014,.022)*(1.-smoothstep(0.,.35,y1));c=mix(c,c*c*(3.-2.*c),.12);
        float vg=smoothstep(.16,.62,r*(1.+h.y*.8));c*=1.-vg*(.13+h.y*.42);c=mix(c,vec3(.32,.02,.0)*(.35+c),clamp(h.x*smoothstep(.02,.42,r),0.,.85));c=mix(c,vec3(0.),h.z);
        c+=(fract(sin(dot(gl_FragCoord.xy+k.w*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*(.022*g+.004);gl_FragColor=vec4(c,1.);}`);
  }
  // сглаживание: auto — по качеству, off, fxaa — по готовой картинке, msaa — по краям предметов, best — оба
  get samples(){const m=this.mode;return m=='auto'?this.q.msaa:m=='msaa'||m=='best'?Math.min(4,this.r.capabilities.maxSamples||4):0}
  get smooth(){return this.mode=='auto'||this.mode=='fxaa'||this.mode=='best'}
  main(){return new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,samples:this.samples})}
  aa(m){this.mode=m;if(this.rt.samples!=this.samples){const o=this.rt;this.rt=this.main();if(this.W)this.rt.setSize(this.W,this.H);o.dispose()}return this.samples>0}
  size(w,h){const W=Math.max(2,w|0),H=Math.max(2,h|0);if(this.W==W&&this.H==H)return;this.W=W;this.H=H;this.rt.setSize(W,H);this.ldr.setSize(W,H);this.b.forEach((b,i)=>b.setSize(Math.max(2,W>>(i+1+(i>=0))),Math.max(2,H>>(i+2))));this.rays.setSize(Math.max(2,W>>2),Math.max(2,H>>2))}
  go(m,rt){this.quad.material=m;this.r.setRenderTarget(rt);this.r.render(this.sc,this.cam)}
  render(scene,cam,o){const r=this.r,ac=r.autoClear;r.setRenderTarget(this.rt);r.clear();r.render(scene,cam);r.autoClear=false;const f=this.fin.uniforms;
    if(this.q.bloom){let s=this.rt;this.b.forEach((b,i)=>{const u=this.dn.uniforms;u.t.value=s.texture;u.p.value.set(1/s.width,1/s.height);u.k.value=i?0:1;this.go(this.dn,b);s=b});
      if(o.sun.z>.01){this.ry.uniforms.t.value=this.b[0].texture;this.ry.uniforms.s.value.copy(o.sun);this.go(this.ry,this.rays)}
      for(let i=3;i>0;i--){const u=this.up.uniforms;u.t.value=this.b[i].texture;u.p.value.set(1/this.b[i].width,1/this.b[i].height);this.go(this.up,this.b[i-1])}}
    f.t.value=this.rt.texture;f.b.value=this.b[0].texture;f.y.value=this.rays.texture;f.k.value.set(this.q.bloom?.085:0,this.q.bloom&&o.sun.z>.01?.5:0,0,(o.t*7)%97);f.e.value=o.exp;f.s.value=o.blur;f.h.value.set(o.hurt,o.fear,o.fade,0);f.g.value=o.grain;r.getDrawingBufferSize(this.db);const up=this.db.y/this.H;
    if(this.smooth||up>1.05){this.go(this.fin,this.ldr);const x=this.fx.uniforms;x.t.value=this.ldr.texture;x.p.value.set(1/this.W,1/this.H);x.a.value=this.smooth?1:0;x.s.value=up>1.05?Math.min(.55,.22+(up-1)*.3):.14;this.go(this.fx,null)}else this.go(this.fin,null);r.autoClear=ac}
  dispose(){this.rt.dispose();this.ldr.dispose();this.rays.dispose();this.b.forEach(b=>b.dispose())}
}
