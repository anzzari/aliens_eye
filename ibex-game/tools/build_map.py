# Рисует старинную карту мира по настоящему рельефу: assets/ui/map.webp
# python3 tools/build_map.py   (нужны numpy, scipy, pillow и node)
import json,subprocess,os,math
import numpy as np
from scipy import ndimage as nd
from PIL import Image,ImageDraw,ImageFilter
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));N=2048;SS=2
m=json.load(open(R+'/assets/world/world.json'));H=np.fromfile(R+'/assets/world/height.bin','<u2').reshape(m['n'],m['n'])*(m['max']-m['min'])/65535.+m['min']
H=nd.zoom(H,N/m['n'],order=1)[:N,:N]
js="import{world}from'%s/tests/helpers.mjs';import{layout}from'%s/js/world/layout.js';const l=layout(world());console.log(JSON.stringify(l.trees.map(t=>[t.x|0,t.z|0,+t.s.toFixed(1)])))"%(R,R)
trees=json.loads(subprocess.check_output(['node','--input-type=module','-e',js]))
rng=np.random.default_rng(4);cell=m['size']/N
def noise(s,seed):
    g=np.random.default_rng(seed).normal(size=(N,N));g=nd.gaussian_filter(g,s,mode='wrap');return g/g.std()
gz,gx=np.gradient(nd.gaussian_filter(H,2.2),cell);sl=np.hypot(gx,gz);ny=1/np.sqrt(1+sl**2)
light=((-gx)*-.62+(-gz)*-.62+.5)*ny                      # свет с северо-запада
hi=nd.gaussian_filter(H,10);shade=np.clip((light-.44)*1.1,-1,1)
def mix(a,b,k):return a*(1-k[...,None])+np.array(b)*k[...,None]
def st(a,b,x):
    x=np.clip((x-a)/(b-a),0,1);return x*x*(3-2*x)
img=np.ones((N,N,3))*np.array([163,142,108.])
soft=nd.gaussian_filter(sl,8)
img=mix(img,[112,113,72],(1-st(.35,.8,soft))*(1-st(150,420,hi))*.75*np.clip(.72+.25*noise(40,1),0,1))   # луга
img=mix(img,[84,96,60],(1-st(60,150,hi))*(1-st(.1,.35,soft))*.7)                                      # сырые низины
img=mix(img,[136,104,70],st(.6,1.3,soft)*.55)                                                             # скалы
img=mix(img,[203,192,168],st(380,560,hi)*(1-st(.8,1.6,soft)*.6)*.8)                                      # снег
img*=1+shade[...,None]*.42
img*=1+(noise(1.1,2)*.028+noise(6,3)*.03+noise(90,5)*.06)[...,None]                                        # бумага
for k in range(5):                                                                                        # сгибы
    c=int(N*(k+1)/6);w=np.exp(-((np.arange(N)-c)/3.)**2)
    img*=1-(w[:,None]*.10)[...,None] if k%2 else 1-(w[None,:]*.10)[...,None]
S=N*SS;ink=Image.new('L',(S,S),0);d=ImageDraw.Draw(ink)
px=lambda x:(x/m['size']+.5)*S
smp=lambda A,x,y:A[min(N-1,max(0,int(y))),min(N-1,max(0,int(x)))]
# штриховка по склону: чем круче и темнее сторона, тем гуще
pts=rng.random((150000,2))*N
for x,y in pts:
    s=smp(sl,x,y)
    if s<.55:continue
    dark=-smp(shade,x,y);p=st(.55,1.7,s)*(.25+.75*st(-.25,.5,dark))
    if rng.random()>p:continue
    L=(4+rng.random()*9)*(.7+min(s,2)*.35);X,Y=x,y;P=[(X*SS,Y*SS)]
    for _ in range(4):
        a,b=smp(gx,X,Y),smp(gz,X,Y);q=math.hypot(a,b) or 1;X-=a/q*L/4;Y-=b/q*L/4;P.append((X*SS,Y*SS))
    d.line(P,fill=int(70+120*p),width=1 if dark<.1 else 2)
# горизонтали
for lv in range(80,1280,70):
    e=nd.gaussian_filter(H,4)>lv;c=e^nd.binary_erosion(e);
    yy,xx=np.nonzero(c&(sl<1.1))
    for x,y in zip(xx[::1],yy[::1]):
        if (x+y)//7%3:d.point([(x*SS,y*SS),(x*SS+1,y*SS)],fill=80)
# значки гор на вершинах
top=nd.maximum_filter(nd.gaussian_filter(H,5),75);pk=[(H[y,x],x,y) for y,x in zip(*np.nonzero((nd.gaussian_filter(H,5)==top)&(H>330)))];pk.sort(key=lambda q:q[2])
paint=Image.fromarray(np.clip(img,0,255).astype('uint8')).resize((S,S),Image.LANCZOS);dp=ImageDraw.Draw(paint)
for h,x,y in pk:
    h=float(h)
    k=(20+42*st(330,1000,h))*SS;x*=SS;y*=SS;j=lambda a:(rng.random()-.5)*a*k
    A=(x+j(.1),y-k*.95);B=(x-k*.85,y+k*.28);C=(x+k*.9,y+k*.30);M=(x+k*.12+j(.1),y-k*.28);E=(x-k*.05,y+k*.3);l1=(x-k*.38+j(.1),y-k*.30);r1=(x+k*.42+j(.1),y-k*.26)
    dp.polygon([B,l1,A,M,E],fill=(196,178,142));dp.polygon([A,r1,C,E,M],fill=(118,94,66));
    if h>520:dp.polygon([A,(x-k*.2,y-k*.55),(x-k*.04,y-k*.42),M,(x+k*.22,y-k*.5)],fill=(226,217,196))
    for q in([B,l1,A,r1,C],[A,M,E]):d.line(q,fill=235,width=3)
    for i in range(9):
        t=.12+i*.1;a=(A[0]+(C[0]-A[0])*t,A[1]+(C[1]-A[1])*t);d.line([a,(a[0]-k*.10*(1+t),a[1]+k*.30*(1-t*.4))],fill=190,width=2)
# ели
trees.sort(key=lambda t:t[1]);used=np.zeros((N//13+1,N//13+1),bool)
for x,z,s in trees:
    X,Y=px(x),px(z);c=(int(Y/SS/13),int(X/SS/13))
    if used[c]:continue
    used[c]=1;q=(5.5+s*.42)*SS*.8
    dp.polygon([(X,Y-q*1.5),(X-q*.55,Y+q*.3),(X+q*.55,Y+q*.3)],fill=(66,74,42));dp.polygon([(X,Y-q*1.5),(X-q*.55,Y+q*.3),(X,Y+q*.3)],fill=(98,102,58));d.line([(X,Y-q*1.5),(X-q*.55,Y+q*.3),(X+q*.55,Y+q*.3),(X,Y-q*1.5)],fill=200,width=2)
base=np.asarray(paint.resize((N,N),Image.LANCZOS),float);k=np.asarray(ink.resize((N,N),Image.LANCZOS),float)/255
k=k*np.clip(.9+.12*noise(3,8),.5,1);out=base*(1-k[...,None])+np.array([38,25,15.])*k[...,None]
# край листа темнеет и обугливается
u=np.abs(np.linspace(-1,1,N));ed=np.maximum(u[:,None],u[None,:])+noise(26,9)*.012;out=mix(out,[24,15,9],st(.80,1.0,ed));out*=.93
os.makedirs(R+'/assets/ui',exist_ok=True);Image.fromarray(np.clip(out,0,255).astype('uint8')).save(R+'/assets/ui/map.webp',quality=80,method=6)
print('assets/ui/map.webp',os.path.getsize(R+'/assets/ui/map.webp')//1024,'КБ, вершин',len(pk))
