"""Лепка животных: SDF-мышцы на скелете -> сетка, веса костей, UV, раскраска. -> assets/animals/{ibex,leopard}.{json,bin,webp}
Запуск: python tools/build_animals.py [ibex|leopard]   Нужны: numpy numba scipy scikit-image xatlas fast-simplification pillow"""
import sys,os,json,numpy as np,numba as nb,xatlas,fast_simplification as fs
from skimage.measure import marching_cubes
from scipy.spatial import cKDTree
from scipy import ndimage as ndi
from PIL import Image
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','assets','animals')
V=lambda *a:np.array(a,float)
def lerp(a,b,t):return a+(b-a)*t
def ss(a,b,x):
    t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)

# ---------------- скелеты (x>0 — левая сторона, правая зеркалится). +z вперёд, y вверх, метры ----------------
def stocky(J,E,P,body,neck,tail,limb,out):
    """Плотнее и шире: корпус (радиус, ширина), шея, хвост, ноги (радиус) и разнос ног в стороны, м. Голова не меняется — на неё завязана раскраска морды."""
    L=lambda b:b[0] in'fh' and b!='head';Q=[]
    for b,a,bb,ra,rb,sx,k in P:
        a=a.copy();bb=bb.copy()
        if b in('chest','spine','pelvis'):ra*=body[0];rb*=body[0];sx=min(1.06,sx*body[1])
        elif b in('neck','neck2'):ra*=neck;rb*=neck;sx=min(1.05,sx*(1+(neck-1)*.8))
        elif b.startswith('tail'):ra*=tail;rb*=tail
        elif L(b):a[0]+=out;bb[0]+=out;ra*=limb;rb*=limb
        Q.append((b,a,bb,ra,rb,sx,k))
    for k in J:
        if L(k):J[k]=J[k]+V(out,0,0)
    for k in E:
        if L(k):E[k]=E[k]+V(out,0,0)
    return J,E,Q
def ibex():
    J=dict(pelvis=V(0,.85,-.40),spine=V(0,.87,-.12),chest=V(0,.85,.18),neck=V(0,.89,.40),neck2=V(0,1.05,.53),head=V(0,1.20,.62),jaw=V(0,1.165,.645),
     ear=V(.055,1.245,.61),tail0=V(0,.90,-.60),tail1=V(0,.86,-.67),
     fScap=V(.075,.90,.30),fHum=V(.115,.67,.40),fFore=V(.12,.52,.26),fMeta=V(.105,.29,.295),fToe=V(.105,.095,.285),
     hFem=V(.085,.79,-.44),hTib=V(.125,.56,-.30),hMeta=V(.10,.365,-.545),hToe=V(.10,.095,-.505))
    E=dict(fToe=V(.105,.0,.335),hToe=V(.10,.0,-.455),head=V(0,1.06,.86),tail1=V(0,.79,-.70),ear=V(.155,1.265,.55),jaw=V(0,1.03,.82))
    P=[] # кость, a, b, ra, rb, сплющивание x, сплющивание y', k
    def c(bone,a,b,ra,rb,sx=1,k=.05):P.append((bone,a,b,ra,rb,sx,k))
    # корпус: глубокая грудь, подтянутый живот, мощная шея
    c('chest',V(0,.74,.30),V(0,.72,.06),.185,.20,.80,.06);c('chest',V(0,.86,.33),V(0,.86,.05),.115,.135,.72,.06)
    c('spine',V(0,.735,.06),V(0,.76,-.18),.20,.175,.86,.07);c('spine',V(0,.87,.02),V(0,.86,-.2),.12,.115,.8,.06)
    c('pelvis',V(0,.79,-.2),V(0,.80,-.42),.165,.155,.86,.07);c('pelvis',V(0,.85,-.40),V(0,.84,-.55),.115,.085,.9,.06)
    c('chest',V(0,.70,.40),V(0,.78,.42),.115,.12,.85,.06)
    c('neck',V(0,.82,.36),V(0,1.0,.50),.150,.108,.72,.06);c('neck2',V(0,1.0,.49),V(0,1.165,.60),.105,.078,.76,.05)
    c('neck',V(0,.74,.42),V(0,.95,.545),.09,.075,.72,.05)
    # голова: лоб, морда, губы, скулы, надбровья
    c('head',V(0,1.205,.625),V(0,1.165,.69),.074,.066,.86,.035);c('head',V(0,1.165,.69),V(0,1.095,.80),.060,.040,.80,.03)
    c('head',V(0,1.095,.80),V(0,1.068,.838),.040,.031,.98,.02);c('head',V(.017,1.077,.852),V(.015,1.070,.857),.017,.015,1,.014)
    c('head',V(.042,1.150,.678),V(.030,1.115,.74),.032,.022,.8,.03);c('head',V(.036,1.213,.672),V(.047,1.192,.692),.022,.019,1,.018)
    c('jaw',V(0,1.125,.665),V(0,1.045,.795),.044,.025,.80,.026);c('jaw',V(0,1.045,.795),V(0,1.036,.822),.024,.018,1.1,.016)
    c('jaw',V(0,1.035,.79),V(0,.985,.785),.022,.017,.8,.016);c('jaw',V(0,.985,.785),V(0,.925,.775),.018,.006,.8,.01) # борода
    c('ear',V(.06,1.245,.61),V(.115,1.268,.578),.018,.026,1,.014);c('ear',V(.115,1.268,.578),V(.165,1.262,.548),.026,.006,1,.01)
    c('tail0',V(0,.90,-.57),V(0,.85,-.67),.045,.032,1,.03);c('tail1',V(0,.85,-.67),V(0,.79,-.70),.032,.012,1,.02)
    # передняя нога
    c('fScap',V(.075,.86,.28),V(.10,.68,.38),.075,.078,.62,.05);c('fHum',V(.105,.68,.385),V(.105,.53,.27),.078,.058,.75,.045)
    c('fFore',V(.115,.55,.265),V(.108,.40,.285),.052,.034,.85,.03);c('fFore',V(.108,.40,.285),V(.105,.295,.297),.033,.029,.95,.018)
    c('fMeta',V(.105,.30,.300),V(.105,.265,.297),.0315,.026,.95,.014);c('fMeta',V(.105,.265,.294),V(.105,.105,.285),.0235,.0235,.9,.014)
    c('fToe',V(.105,.10,.283),V(.105,.05,.305),.027,.025,1,.012)
    # задняя нога
    c('hFem',V(.07,.76,-.44),V(.105,.59,-.33),.13,.088,.66,.06);c('hFem',V(.075,.78,-.52),V(.095,.62,-.43),.09,.062,.70,.05)
    c('hTib',V(.115,.60,-.33),V(.108,.47,-.44),.075,.043,.70,.04);c('hTib',V(.108,.47,-.44),V(.10,.38,-.54),.041,.029,.8,.025)
    c('hMeta',V(.10,.385,-.553),V(.10,.33,-.545),.032,.027,.85,.016);c('hMeta',V(.10,.33,-.542),V(.10,.105,-.507),.025,.024,.9,.014)
    c('hToe',V(.10,.10,-.507),V(.10,.05,-.485),.027,.025,1,.012)
    # копыта: два пальца
    for t,x,z in(('fToe',.105,.32),('hToe',.10,-.47)):
        for d in(-.0145,.0145):c(t,V(x+d,.030,z-.026),V(x+d*1.1,.0155,z+.020),.0265,.0150,.62,.004)
    J,E,P=stocky(J,E,P,(1.07,1.10),1.08,1.1,1.14,.014) # козерог: грудь шире, ноги крепче
    return J,E,P,.0062
def leopard():
    J=dict(pelvis=V(0,.565,-.34),spine=V(0,.575,-.10),chest=V(0,.555,.16),neck=V(0,.58,.33),neck2=V(0,.645,.43),head=V(0,.70,.51),jaw=V(0,.668,.535),
     ear=V(.058,.765,.515),
     fScap=V(.07,.62,.24),fHum=V(.10,.43,.34),fFore=V(.105,.30,.20),fMeta=V(.10,.105,.235),fToe=V(.10,.035,.275),
     hFem=V(.08,.53,-.38),hTib=V(.115,.345,-.235),hMeta=V(.10,.19,-.455),hToe=V(.10,.035,-.405))
    E=dict(fToe=V(.10,.0,.345),hToe=V(.10,.0,-.335),head=V(0,.665,.71),ear=V(.09,.83,.50),jaw=V(0,.632,.67))
    T=[V(0,.565,-.45),V(0,.545,-.56),V(0,.48,-.655),V(0,.395,-.735),V(0,.315,-.825),V(0,.265,-.935),V(0,.255,-1.055),V(0,.28,-1.17),V(0,.325,-1.275)]
    for i in range(8):J[f'tail{i}']=T[i]
    E['tail7']=T[8];P=[]
    def c(bone,a,b,ra,rb,sx=1,k=.05):P.append((bone,a,b,ra,rb,sx,k))
    c('chest',V(0,.485,.24),V(0,.475,.02),.142,.148,.84,.05);c('chest',V(0,.565,.26),V(0,.56,.02),.090,.098,.8,.05)
    c('spine',V(0,.475,.02),V(0,.50,-.17),.148,.128,.88,.06);c('spine',V(0,.565,0),V(0,.57,-.2),.095,.092,.85,.05)
    c('pelvis',V(0,.505,-.17),V(0,.51,-.33),.130,.128,.88,.06);c('pelvis',V(0,.555,-.32),V(0,.535,-.43),.094,.068,.95,.05)
    c('neck',V(0,.54,.27),V(0,.615,.40),.122,.103,.86,.05);c('neck2',V(0,.61,.385),V(0,.685,.485),.102,.088,.9,.045)
    # голова: круглый купол, короткая широкая морда, подушечки усов, подбородок
    c('head',V(0,.708,.505),V(0,.707,.57),.082,.073,1.06,.04);c('head',V(.036,.690,.565),V(.034,.682,.60),.050,.040,1,.03)
    c('head',V(0,.705,.60),V(0,.688,.694),.046,.029,.92,.026);c('head',V(.0215,.664,.668),V(.019,.660,.702),.0315,.0275,1,.014)
    c('head',V(0,.692,.708),V(0,.684,.720),.0175,.0135,1.35,.009);c('head',V(.036,.735,.598),V(.047,.722,.606),.017,.015,1,.016)
    c('jaw',V(0,.655,.56),V(0,.634,.665),.050,.027,1.08,.022);c('jaw',V(0,.634,.665),V(0,.633,.692),.0265,.0215,1.1,.012)
    c('ear',V(.058,.765,.52),V(.071,.795,.512),.030,.027,1,.016);c('ear',V(.071,.795,.512),V(.078,.818,.507),.026,.013,1,.012)
    R=[.044,.040,.040,.041,.043,.044,.044,.042,.026]
    for i in range(8):c(f'tail{i}',T[i],T[i+1],R[i],R[i+1],1,.02)
    c('fScap',V(.065,.585,.23),V(.090,.45,.32),.070,.076,.66,.045);c('fHum',V(.095,.45,.325),V(.10,.315,.215),.076,.058,.78,.045)
    c('fFore',V(.105,.33,.21),V(.102,.22,.222),.057,.043,.85,.03);c('fFore',V(.102,.22,.222),V(.10,.11,.235),.043,.037,.95,.02)
    c('fMeta',V(.10,.115,.237),V(.10,.055,.262),.038,.037,1.02,.018);c('fToe',V(.10,.045,.27),V(.10,.035,.315),.041,.036,1.2,.016)
    for d,z in((-.034,.327),(-.0125,.343),(.0125,.343),(.034,.327)):c('fToe',V(.10+d,.0235,z-.03),V(.10+d*1.08,.019,z),.0215,.019,1,.008)
    c('hFem',V(.065,.51,-.37),V(.10,.375,-.265),.108,.076,.70,.055);c('hFem',V(.07,.49,-.42),V(.09,.375,-.335),.075,.055,.75,.045)
    c('hTib',V(.11,.375,-.255),V(.103,.27,-.365),.066,.044,.76,.035);c('hTib',V(.103,.27,-.365),V(.10,.195,-.45),.042,.033,.85,.022)
    c('hMeta',V(.10,.195,-.458),V(.10,.055,-.418),.034,.036,.98,.018);c('hToe',V(.10,.045,-.41),V(.10,.034,-.365),.039,.035,1.2,.016)
    for d,z in((-.032,-.353),(-.012,-.337),(.012,-.337),(.032,-.353)):c('hToe',V(.10+d,.0225,z-.03),V(.10+d*1.08,.018,z),.0205,.018,1,.008)
    J,E,P=stocky(J,E,P,(1.13,1.17),1.12,1.38,1.17,.028) # барс: корпус бочонком, толстые лапы врозь, пушистый хвост
    return J,E,P,.0056

@nb.njit(parallel=True,fastmath=True)
def field(xs,ys,zs,A,B,R,sx,K):
    n=len(R);F=np.empty((len(xs),len(ys),len(zs)),np.float32)
    for i in nb.prange(len(xs)):
        for j in range(len(ys)):
            for k in range(len(zs)):
                F[i,j,k]=sdf(abs(xs[i]),ys[j],zs[k],A,B,R,sx,K)
    return F
@nb.njit(fastmath=True)
def prim(x,y,z,a,b,r0,r1,s):
    # капсула переменного радиуса, сплющенная по x относительно своей оси
    dx=b[0]-a[0];dy=b[1]-a[1];dz=b[2]-a[2];L=dx*dx+dy*dy+dz*dz+1e-12
    t=((x-a[0])*dx+(y-a[1])*dy+(z-a[2])*dz)/L
    t=0. if t<0 else(1. if t>1 else t)
    px=(x-a[0]-dx*t)/s;py=y-a[1]-dy*t;pz=z-a[2]-dz*t
    return ((px*px+py*py+pz*pz)**.5-(r0+(r1-r0)*t))*min(1.,s)
@nb.njit(fastmath=True)
def sdf(x,y,z,A,B,R,sx,K):
    d=1e9
    for i in range(len(R)):
        e=prim(x,y,z,A[i],B[i],R[i,0],R[i,1],sx[i])
        # средние детали дублируем зеркально, чтобы не было шва по x=0
        k=K[i];h=max(k-abs(d-e),0.)/k
        d=min(d,e)-h*h*k*.25
    return d

def tube(curve,rad,seg,ribs=None,flat=1.):
    n=len(curve);v=[];f=[]
    up=V(1,0,0)
    for i,p in enumerate(curve):
        t=curve[min(i+1,n-1)]-curve[max(i-1,0)];t/=np.linalg.norm(t)
        s=up-t*up.dot(t);s/=np.linalg.norm(s);w=np.cross(t,s)
        for a in range(seg):
            th=a/seg*2*np.pi;c,q=np.cos(th),np.sin(th)
            r=rad[i]*(1+(ribs[i] if ribs is not None else 0)*max(0,-q)**.7*.9)
            pr=(abs(c)**3.2+abs(q)**3.2)**(-1/3.2)*.93
            v.append(p+(s*c*flat+w*q)*r*pr)
    for i in range(n-1):
        for a in range(seg):
            A,B=i*seg+a,i*seg+(a+1)%seg;C,D=A+seg,B+seg;f+=[(A,B,D),(A,D,C)]
    v.append(curve[-1]+(curve[-1]-curve[-2])*.4);k=len(v)-1
    for a in range(seg):f.append(((n-1)*seg+a,(n-1)*seg+(a+1)%seg,k))
    return np.array(v),np.array(f)
def ball(c,r,n=14):
    v=[];f=[]
    for i in range(n+1):
        for j in range(n*2):
            a=i/n*np.pi;b=j/n*np.pi;v.append(c+r*V(np.sin(a)*np.cos(b),np.sin(a)*np.sin(b),np.cos(a)))
    for i in range(n):
        for j in range(n*2):
            A=i*2*n+j;B=i*2*n+(j+1)%(2*n);f+=[(A,A+2*n,B+2*n),(A,B+2*n,B)]
    return np.array(v),np.array(f)
def normals(v,f):
    n=np.zeros_like(v);fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])
    for i in range(3):np.add.at(n,f[:,i],fn)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
def noise3(p,s,seed):
    r=np.random.default_rng(seed).random((32,32,32)).astype(np.float32)
    q=(p/s)%32;return ndi.map_coordinates(r,q.T,order=1,mode='grid-wrap')
def fbm(p,s,seed):return .57*noise3(p,s,seed)+.29*noise3(p,s/2.1,seed+1)+.14*noise3(p,s/4.3,seed+2)

def build(name):
    J,E,P,vox=globals()[name]()
    order=[k for k in J if k[0] not in'fh' or k=='head']
    sided=['ear']+[k for k in J if k[0]in'fh' and k!='head']
    bones=[k for k in order if k!='ear'];par=dict(spine='pelvis',chest='spine',neck='chest',neck2='neck',head='neck2',jaw='head',ear='head',tail0='pelvis',
      fScap='chest',fHum='fScap',fFore='fHum',fMeta='fFore',fToe='fMeta',hFem='pelvis',hTib='hFem',hMeta='hTib',hToe='hMeta')
    for i in range(1,8):par[f'tail{i}']=f'tail{i-1}'
    B=[];idx={}
    def add(n,p,pos,end):
        idx[n]=len(B);B.append(dict(name=n,parent=idx.get(p,-1),pos=[round(float(q),5) for q in pos],end=[round(float(q),5) for q in end]))
    nxt=dict(pelvis='spine',spine='chest',chest='neck',neck='neck2',neck2='head',fScap='fHum',fHum='fFore',fFore='fMeta',fMeta='fToe',hFem='hTib',hTib='hMeta',hMeta='hToe')
    for i in range(8):nxt[f'tail{i}']=f'tail{i+1}'
    en=lambda k:E[k] if k in E else J[nxt[k]]
    for k in bones:add(k,par.get(k),J[k],en(k))
    for sd,sg in(('L',1),('R',-1)):
        for k in sided:
            p=par[k];p=p if p in('head','chest','pelvis') else p+sd
            add(k+sd,p,J[k]*V(sg,1,1),en(k)*V(sg,1,1))
    A=np.array([p[1] for p in P]);BB=np.array([p[2] for p in P]);R=np.array([[p[3],p[4]] for p in P]);sx=np.array([p[5] for p in P],float);K=np.array([p[6] for p in P])
    lo=np.minimum(A,BB).min(0)-.24;hi=np.maximum(A,BB).max(0)+.24;lo[0]=-hi[0];lo[1]=-.03
    ax=[np.arange(lo[i],hi[i],vox) for i in range(3)]
    F=field(*ax,A,BB,R,sx,K)
    v,f,_,_=marching_cubes(F,0);f=f[:,::-1]
    v=v*vox+lo
    if normals(v,f)[v[:,1].argmax()][1]<0:f=f[:,::-1]
    print(name,'mc',len(v),len(f))
    c0,r0,dr=(V(.03,1.180,.700),.0180,V(.88,.18,.40)) if name=='ibex' else (V(.031,.717,.600),.0172,V(.38,.10,.92))
    dr=dr/np.linalg.norm(dr);q=c0.copy()
    while sdf(q[0],q[1],q[2],A,BB,R,sx,K)<(-.0092 if name=='leopard' else -.0078):q=q+dr*.0005
    EYE[name]=(q,r0);print('eye',q)
    def simp(n):
        q,g=fs.simplify(v.astype(np.float32),f.astype(np.int32),target_count=n,agg=3);return q.astype(float),g
    def assemble(tri,lod):
        q,g=simp(tri);parts=[(q,g,'skin')]
        eye=EYE[name]
        for s in(1,-1):
            e,h=ball(eye[0]*V(s,1,1),eye[1],10 if lod==0 else 5);parts.append((e,h,'eyeL' if s>0 else'eyeR'))
        if name=='ibex':
            n=(120,34)[lod];t=np.linspace(0,1,n)
            # рога: саблевидная дуга назад, 85 см, с годовыми валиками
            for s in(1,-1):
                th=lerp(np.radians(68),np.radians(-52),t**.92);ds=.86/(n-1)
                y=1.235+np.cumsum(np.sin(th))*ds-ds;z=.650+np.cumsum(-np.cos(th)*np.where(th>1.2,.85,1))*ds
                x=.030+.115*t**1.15
                cv=np.stack([x*s,y,z],1);rd=.0335*(1-t)**.62+.004
                rb=.30*np.clip(np.sin(t**.88*2*np.pi*17),0,1)**1.4*ss(0,.03,t)*ss(.96,.72,t)
                h,g2=tube(cv,rd,(14,7)[lod],rb,.80)
                if normals(h,g2)[5]@(h[5]-cv[0])<0:g2=g2[:,::-1]
                parts.append((h,g2,'horn'))
        return parts
    def weights(q,kind):
        W=np.zeros((len(q),len(B)))
        if kind!='skin':W[:,idx['head']]=1;return W
        ab=q.copy();ab[:,0]=np.abs(ab[:,0])
        for p in P:
            a,b=p[1],p[2];d=b-a;t=np.clip(((ab-a)@d)/(d@d),0,1);w=ab-a-t[:,None]*d;w[:,0]/=p[5]
            e=np.linalg.norm(w,axis=1)-(p[3]+(p[4]-p[3])*t)
            sig=.012+.10*min(p[3],p[4])
            val=np.exp(-np.maximum(e,0)/sig)
            n=p[0]
            if n in idx:W[:,idx[n]]=np.maximum(W[:,idx[n]],val)
            else:
                sm=ss(-.02,.02,q[:,0])
                W[:,idx[n+'L']]=np.maximum(W[:,idx[n+'L']],val*sm);W[:,idx[n+'R']]=np.maximum(W[:,idx[n+'R']],val*(1-sm))
        # мягкие переходы вдоль позвоночника
        for a,b in(('pelvis','spine'),('spine','chest'),('chest','neck'),('neck','neck2'),('neck2','head')):
            j=J[b];ax_=(J[b]-J[a]);ax_/=np.linalg.norm(ax_)
            t=ss(-.09,.09,(ab-j)@ax_);s=W[:,idx[a]]+W[:,idx[b]];m=(W[:,idx[a]]>.05)|(W[:,idx[b]]>.05)
            near=np.exp(-(((ab-j)@ax_)/.14)**2)*m
            W[:,idx[a]]=lerp(W[:,idx[a]],s*(1-t),near);W[:,idx[b]]=lerp(W[:,idx[b]],s*t,near)
        return W
    meta=dict(name=name,bones=B,lods=[]);blob=b''
    def put(a):
        nonlocal blob
        while len(blob)%4:blob+=b'\0'
        o=len(blob);blob+=a.tobytes();return o
    tex=None
    for lod,tri in enumerate((15000,2600)):
        parts=assemble(tri,lod);vs=[];fsa=[];kinds=[];Ws=[];o=0
        for q,g,k in parts:
            vs.append(q);fsa.append(g+o);kinds+=[k]*len(q);Ws.append(weights(q,k));o+=len(q)
        v0=np.concatenate(vs);f0=np.concatenate(fsa);W=np.concatenate(Ws);kinds=np.array(kinds);n0=normals(v0,f0)
        sk=kinds=='skin'
        # нормали кожи берём из SDF — ровнее, чем у упрощённой сетки
        vv=v0[sk];e=.004;g3=np.stack([[sdf(abs(p[0]+(e if a==0 else 0)),p[1]+(e if a==1 else 0),p[2]+(e if a==2 else 0),A,BB,R,sx,K)-sdf(abs(p[0]-(e if a==0 else 0)),p[1]-(e if a==1 else 0),p[2]-(e if a==2 else 0),A,BB,R,sx,K) for p in vv] for a in range(3)],1)
        g3/=np.maximum(np.linalg.norm(g3,axis=1,keepdims=True),1e-9);n0[sk]=g3
        at=xatlas.Atlas();va=v0*np.where(np.char.startswith(kinds.astype(str),'eye'),3.2,1.)[:,None];at.add_mesh(va.astype(np.float32),f0.astype(np.uint32),n0.astype(np.float32))
        co=xatlas.ChartOptions();co.max_cost=6;po=xatlas.PackOptions();po.resolution=2048 if lod==0 else 512;po.padding=8 if lod==0 else 3;po.bilinear=True
        at.generate(co,po);mp,fi,uv=at[0]
        v1=v0[mp];n1=n0[mp];W1=W[mp];k1=kinds[mp]
        if lod==0:
            if name=='ibex':col,paint=ibex_paint(J)
            else:col,paint=leo_paint(J,v0,f0,sk,n0)
        fur=col(v1,n1,k1,W1,idx)[1]
        rough=np.where(k1=='skin',1,np.where(k1=='horn',.62,.06))
        comb=np.zeros_like(v1)
        for b in range(len(B)):
            d=np.array(B[b]['end'])-np.array(B[b]['pos']);nm=B[b]['name']
            if nm in('spine','chest','neck','neck2','pelvis'):d=-d
            if nm=='pelvis':d=V(0,-.3,-1)
            if nm in('head','jaw'):d=-d+V(0,-.1,0)
            comb+=W1[:,b:b+1]*d/np.linalg.norm(d)
        comb+=V(0,-.35,0);comb-=n1*np.sum(comb*n1,1,keepdims=True);comb/=np.maximum(np.linalg.norm(comb,axis=1,keepdims=True),1e-6)
        top=np.argsort(-W1,axis=1)[:,:4];tw=np.take_along_axis(W1,top,1);tw/=tw.sum(1,keepdims=True)
        tw=np.round(tw*255).astype(int);tw[:,0]+=255-tw.sum(1)
        # мех только на коже
        sf=(k1[fi]=='skin').all(1)&(fur[fi].max(1)>.0025);fi=np.concatenate([fi[sf],fi[~sf]])
        L=dict(verts=len(v1),tris=len(fi),furTris=int(sf.sum()))
        L['pos']=put(v1.astype('<f4'));L['nor']=put(np.concatenate([np.round(n1*127),np.zeros((len(v1),1))],1).astype(np.int8))
        L['uv']=put(uv.astype('<f4'));L['si']=put(top.astype(np.uint8));L['sw']=put(tw.astype(np.uint8))
        L['fur']=put(np.stack([fur/.08*255,rough*255,0*fur,0*fur],1).clip(0,255).astype(np.uint8))
        L['comb']=put(np.concatenate([np.round(comb*127),np.zeros((len(v1),1))],1).astype(np.int8));L['idx']=put(fi.astype('<u2') if len(v1)<65536 else fi.astype('<u4'));L['i32']=bool(len(v1)>=65536)
        S=2048 if lod==0 else 256
        # запекание раскраски по 3D-позиции каждого текселя
        img=np.zeros((S,S,3));mask=np.zeros((S,S),bool)
        T=uv[fi]*S;pp=[];px=[];tn=[];tk=[];tw_=[]
        for t in range(len(fi)):
            a,b,c=T[t];x0,y0=np.floor(T[t].min(0)).astype(int);x1,y1=np.ceil(T[t].max(0)).astype(int)
            X,Y=np.meshgrid(np.arange(max(x0,0),min(x1+1,S)),np.arange(max(y0,0),min(y1+1,S)));X=X.ravel();Y=Y.ravel()
            de=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
            if abs(de)<1e-9 or not len(X):continue
            qx,qy=X+.5,Y+.5
            w1=((qx-a[0])*(c[1]-a[1])-(c[0]-a[0])*(qy-a[1]))/de;w2=((b[0]-a[0])*(qy-a[1])-(qx-a[0])*(b[1]-a[1]))/de;w0=1-w1-w2
            m=(w0>-.02)&(w1>-.02)&(w2>-.02)
            if not m.any():continue
            bc=np.stack([w0,w1,w2],1)[m];px.append(np.stack([Y[m],X[m]],1));tr=fi[t]
            pp.append(bc@v1[tr]);tn.append(bc@n1[tr]);tk.append(np.full(m.sum(),k1[tr[0]]));tw_.append(bc@W1[tr])
        px=np.concatenate(px);cc=col(np.concatenate(pp),np.concatenate(tn),np.concatenate(tk),np.concatenate(tw_),idx)[0]
        img[px[:,0],px[:,1]]=cc;mask[px[:,0],px[:,1]]=True
        ind=ndi.distance_transform_edt(~mask,return_indices=True)[1];img=img[ind[0],ind[1]]
        Image.fromarray((np.clip(img,0,1)*255).astype(np.uint8)).save(f'{OUT}/{name}{lod}.webp',quality=92)
        meta['lods'].append(L);print(name,'lod',lod,L['verts'],L['tris'])
    open(f'{OUT}/{name}.bin','wb').write(blob);json.dump(meta,open(f'{OUT}/{name}.json','w'))

EYE={}
def eye_col(p,c,iris,pupil,rim,ring=.62):
    d=p-c;d/=np.linalg.norm(d,axis=1,keepdims=True);return d
def ibex_paint(J):
    def col(p,n,k,W,idx):
        N=len(p);a=np.abs(p[:,0]);y,z=p[:,1],p[:,2]
        base=np.tile(V(.60,.515,.425),(N,1));dark=V(.17,.135,.11);pale=V(.78,.72,.63);warm=V(.60,.475,.36)
        w=lambda *b:sum(W[:,idx[q]] for q in idx if any(q==i or q==i+'L' or q==i+'R' for i in b))
        body=w('pelvis','spine','chest');neck=w('neck','neck2');head=w('head','jaw','ear')
        nz=fbm(p,.05,3)[:,None];nf=fbm(p*V(1,1,.35),.012,9)[:,None]
        c=base*(0.80+.42*nz)
        c=lerp(c,base*V(.78,.76,.75),(neck*ss(1.05,.8,y))[:,None])
        c=lerp(c,pale*(.9+.2*nz),(body*ss(-.25,-.8,n[:,1])*.85)[:,None])           # светлое брюхо
        c=lerp(c,dark*1.4,(body*ss(.035,.012,a)*ss(.5,.9,n[:,1])*.75)[:,None])       # ремень по спине
        c=lerp(c,dark*1.7,(body*np.exp(-((y-.655-.02*np.sin(z*9))/.035)**2)*ss(.08,.14,a)*.5)[:,None]) # тёмная полоса бока
        c=lerp(c,dark*1.3,(w('chest','neck')*ss(.36,.47,z)*ss(.86,.70,y)*.8)[:,None])
        leg=w('fFore','fMeta','fToe','hTib','hMeta','hToe');up=w('fHum','hFem','fScap')
        c=lerp(c,base*.82*(.8+.4*nz),up[:,None]*.6)
        c=lerp(c,dark*(.9+.6*nz),(leg*ss(.58,.42,y)*(.55+.45*ss(-.5,.6,n[:,2])))[:,None])
        c=lerp(c,pale,(leg*ss(-.45,-.95,n[:,2])*ss(.36,.30,y)*.75)[:,None])          # светлый тыл пясти
        for yy in(.285,.335):c=lerp(c,pale*.95,(leg*np.exp(-((y-yy)/.022)**2)*ss(-.1,-.7,n[:,2])*.6)[:,None])
        c=lerp(c,warm*(.72+.4*nz),(head*.75)[:,None])
        c=lerp(c,dark*1.7,(head*ss(.72,.80,z)*.5*ss(.3,.9,n[:,1]))[:,None]);c=lerp(c,pale*.85,(head*np.exp(-(((z-.835)/.018)**2+((y-1.05)/.02)**2))*.7)[:,None])
        c=lerp(c,dark*.8,(np.exp(-(((a-.016)/.0075)**2+((y-1.078)/.007)**2))*ss(.855,.865,z))[:,None]) # ноздри
        c=lerp(c,dark*1.1,(w('jaw')*ss(1.03,.99,y))[:,None])
        c=lerp(c,dark,(head*np.exp(-(np.linalg.norm(np.stack([a,y,z],1)-EYE['ibex'][0],axis=1)/.0235)**6)*.92)[:,None])
        c=lerp(c,pale*.8,(w('ear')*ss(.2,.8,n[:,2])*.6)[:,None])
        c=lerp(c,dark*1.2,(w('tail0','tail1')*.8)[:,None])
        hoof=((y<.052)&(leg>.5));c=np.where(hoof[:,None],V(.055,.05,.046)*(.8+.6*nz),c)
        c=c*(.86+.28*nf)
        fur=.027*body+.038*neck+.007*head+.006*leg+.020*up+.034*w('tail0','tail1')+.016*w('spine')
        fur+=.028*body*ss(-.2,-.9,n[:,1])+w('jaw')*ss(1.04,.99,y)*.04+.012*w('neck2')*ss(0,-1,n[:,2])*0
        fur=np.where(hoof|((np.exp(-(((z-.862)/.014)**2+((y-1.072)/.018)**2))>.6)&(a<.035)),0,fur)
        fur=np.where(np.linalg.norm(np.stack([a,y,z],1)-EYE['ibex'][0],axis=1)<.0265,0,fur);h=k=='horn'
        if h.any():
            q=p[h];r=np.hypot(q[:,1]-1.235,q[:,2]-.65);g=fbm(q,.018,5)[:,None]
            ring=.5+.5*np.sin(r*150);c[h]=lerp(V(.36,.30,.235),V(.55,.475,.38),g)*(0.72+.4*ring[:,None]*.6);fur[h]=0
        for s,nm in((1,'eyeL'),(-1,'eyeR')):
            e=k==nm
            if e.any():
                d=p[e]-EYE['ibex'][0]*V(s,1,1);d/=np.linalg.norm(d,axis=1,keepdims=True)
                f=V(.90*s,.12,.42);f/=np.linalg.norm(f);t=np.cross(V(0,1,0),f);t/=np.linalg.norm(t);b=np.cross(f,t)
                u,v,q=d@t,d@b,d@f
                ir=lerp(V(.62,.38,.12),V(.36,.20,.06),ss(.2,.62,np.hypot(u,v))[:,None])*(.8+.4*noise3(np.stack([np.arctan2(v,u)*3,u*0,v*0],1),.3,4)[:,None])
                pu=(np.abs(u)<.42)&(np.abs(v)<.13)|((np.abs(u)-.36)**2+v**2<.16**2)
                cc=np.where((np.hypot(u,v)<.66)[:,None],ir,V(.05,.035,.025));cc=np.where((pu&(q>0))[:,None],V(.008,.008,.01),cc);cc=np.where((v>.50)[:,None],V(.10,.07,.05),cc);cc[q<0]=V(.05,.035,.03);c[e]=cc;fur[e]=0
        return c,fur
    return col,None
def leo_paint(J,v0,f0,sk,n0):
    rng=np.random.default_rng(7)
    f=f0[sk[f0].all(1)];ar=np.linalg.norm(np.cross(v0[f[:,1]]-v0[f[:,0]],v0[f[:,2]]-v0[f[:,0]]),axis=1)
    pk=rng.choice(len(f),60000,p=ar/ar.sum());b=rng.dirichlet((1,1,1),60000);C=(b[:,:,None]*v0[f[pk]]).sum(1)
    def spac(p):
        y,z=p[:,1],p[:,2];hd=(z>.50)&(y>.6);leg=y<.30;t=z<-.47;low=y<.13;nk=(z>.36)&~hd
        s=np.full(len(p),.082);s[leg]=.050;s[low]=.032;s[nk]=.048;s[hd]=.0215;s[t]=.075;return s
    sp=spac(C);keep=[];ks=[];tree=None
    G={}
    for p,s in zip(C,sp):
        c=tuple((p/.09).astype(int));ok=True
        for i in(-1,0,1):
            for j in(-1,0,1):
                for l in(-1,0,1):
                    for q,sq in G.get((c[0]+i,c[1]+j,c[2]+l),()):
                        if np.sum((p-q)**2)<((s+sq)*.5)**2:ok=False;break
                    if not ok:break
                if not ok:break
            if not ok:break
        if ok:G.setdefault(c,[]).append((p,s));keep.append(p);ks.append(s)
    keep=np.array(keep);ks=np.array(ks);kd=cKDTree(keep);an=rng.random((len(keep),4));print('пятен',len(keep))
    def col(p,n,k,W,idx):
        w=lambda *b:sum(W[:,idx[q]] for q in idx if any(q==i or q==i+'L' or q==i+'R' for i in b) or (b==('tail',) and q.startswith('tail')))
        a=np.abs(p[:,0]);y,z=p[:,1],p[:,2];nz=fbm(p,.05,3)[:,None];nf=fbm(p*V(1,1,.4),.009,9)[:,None]
        body=w('pelvis','spine','chest');neck=w('neck','neck2');head=w('head','jaw','ear');tail=w('tail');leg=w('fFore','fMeta','fToe','hTib','hMeta','hToe')
        base=lerp(V(.60,.565,.515),V(.70,.655,.585),nz);white=V(.86,.845,.81);dk=V(.085,.075,.07)
        c=lerp(base,base*V(.86,.85,.86),(ss(.3,.95,n[:,1])*body)[:,None])
        c=lerp(c,white,((body+neck)*ss(-.1,-.75,n[:,1]))[:,None]);c=lerp(c,white,(leg*.35+leg*.4*ss(.0,-.7,n[:,1]))[:,None])
        c=lerp(c,white,(head*ss(.672,.640,y)*.95)[:,None]);c=lerp(c,white,(head*np.exp(-(((a-.022)/.022)**2+((y-.660)/.016)**2))*ss(.62,.66,z))[:,None])
        c=lerp(c,white,(head*np.exp(-(((a-.040)/.016)**2+((y-.744)/.008)**2))*ss(.55,.6,z)*.75)[:,None])
        d0=p+(np.stack([noise3(p,.018,20+i) for i in range(3)],1)-.5)*np.minimum(.03,spac(p)*.36)[:,None]
        d,i=kd.query(d0,k=2);s=ks[i[:,0]];r=d[:,0]/s
        ros=ss(.055,.075,s);gap=noise3(p,.028,31)
        R0=.27+.13*an[i[:,0],0];ring=np.exp(-((r-R0)/.105)**2)*ss(.25,.48,gap+.12)*1.15
        spot=ss(.42,.24,r+.1*(an[i[:,0],1]-.5))
        m=np.clip(ring*ros+spot*(1-ros),0,1)
        fill=ss(.30,.1,r)*ros
        c=lerp(c,c*V(.80,.77,.74),fill[:,None]*.8)
        fade=1-.85*((body+neck)*ss(-.35,-.85,n[:,1]));face=head*(ss(.625,.60,z)*1.0+0*z);bl=body+neck+leg*.8+tail+face
        c=lerp(c,dk*(1+.8*nz),(np.clip(m*bl*fade,0,1)*.90)[:,None])
        c=lerp(c,dk*1.4,(w('tail7')*.75)[:,None])
        # морда: нос, слёзные дорожки, линия рта, уши
        c=lerp(c,V(.36,.255,.235),(head*np.exp(-((a/.0155)**4+((y-.690)/.0105)**4))*ss(.708,.718,z))[:,None])
        c=lerp(c,dk,(head*np.exp(-(((a-.0105)/.0038)**2+((y-.684)/.0045)**2))*ss(.706,.716,z))[:,None])
        c=lerp(c,dk,(np.exp(-((a/.0022)**2))*head*ss(.678,.672,y)*ss(.648,.652,y)*ss(.69,.70,z)*.8)[:,None])
        ml=.6475-.012*ss(.0,.045,a)+.006*ss(.03,.05,a);c=lerp(c,dk*1.2,(head*np.exp(-((y-ml)/.0028)**2)*ss(.625,.65,z)*ss(.055,.045,a)*.85)[:,None])
        for q in range(4):
            yy=.669-.0055*q;c=lerp(c,dk*1.6,(head*np.exp(-((y-yy)/.0016)**2)*(np.sin(a*560+q*2)>.35)*ss(.012,.018,a)*ss(.045,.036,a)*ss(.665,.675,z)*.8)[:,None])
        ey=np.stack([a,y,z],1)-EYE['leopard'][0];c=lerp(c,dk*.9,(head*np.exp(-(np.hypot(np.hypot(ey[:,0],ey[:,1]*1.3),ey[:,2]*.7)/.0205)**6)*.95)[:,None])
        c=lerp(c,dk*1.3,(head*np.exp(-(((a-.024-.25*(.70-y))/.0035)**2))*ss(.712,.704,y)*ss(.678,.69,y)*ss(.6,.63,z)*.7)[:,None])
        er=w('ear');c=lerp(c,dk*1.3,(er*ss(-.05,-.5,n[:,2])*.85)[:,None]);c=lerp(c,white*.93,(er*ss(.1,.6,n[:,2])*.8)[:,None])
        c=lerp(c,V(.20,.16,.15),((y<.012)&(leg>.4)).astype(float)[:,None]*.8)
        c=c*(.88+.24*nf)
        fur=.030*body+.034*neck+.056*tail+.009*head+.013*leg+.022*w('fScap','fHum','hFem')-.001*er
        fur+=.034*body*ss(-.2,-.9,n[:,1])+.022*head*(1-er)*ss(.60,.54,z)*ss(.74,.68,y);fur=np.where((np.exp(-((a/.017)**4+((y-.690)/.0125)**4))>.5)&(z>.706)&(head>.5),0,fur)
        fur=np.where(np.linalg.norm(np.stack([a,y,z],1)-EYE['leopard'][0],axis=1)<.0245,0,fur)
        for s_,nm in((1,'eyeL'),(-1,'eyeR')):
            e=k==nm
            if e.any():
                d=p[e]-EYE['leopard'][0]*V(s_,1,1);d/=np.linalg.norm(d,axis=1,keepdims=True)
                f_=V(.30*s_,.03,.95);f_/=np.linalg.norm(f_);t=np.cross(V(0,1,0),f_);t/=np.linalg.norm(t);b_=np.cross(f_,t)
                rr=np.hypot(d@t,d@b_);ang=np.arctan2(d@b_,d@t)
                ir=lerp(V(.62,.66,.50),V(.34,.42,.36),ss(.2,.7,rr)[:,None])*(.8+.4*noise3(np.stack([ang*4,rr*0,rr*0],1),.3,4)[:,None])
                cc=np.where((rr<.74)[:,None],ir,V(.03,.025,.025));cc=np.where((rr<.30)[:,None],V(.006,.006,.008),cc);cc=np.where(((d@b_)>.36+.25*(d@t)*s_)[:,None],V(.06,.05,.045),cc);cc[(d@f_)<0]=V(.03,.025,.025);c[e]=cc;fur[e]=0
        return c,fur
    return col,None
if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True)
    for n in(sys.argv[1:] or['ibex','leopard']):build(n)
