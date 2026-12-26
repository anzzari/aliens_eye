"""Генератор мира: горы + эрозия -> assets/world/*.  Запуск: python tools/build_terrain.py [seed]
Нужны: numpy numba scipy pillow. Размер мира и сетки продублированы в js/config.js (WORLD)."""
import sys, os, numpy as np, numba as nb
from scipy import ndimage as ndi
from PIL import Image
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','assets','world')
SEED=int(sys.argv[1]) if len(sys.argv)>1 else 77
SIZE=4608.0; N=2304; FAR=26000.0; FN=768
rng=np.random.default_rng(SEED)
P=np.tile(rng.permutation(256),2).astype(np.int64)
G=np.stack([np.cos(np.arange(256)/256*2*np.pi),np.sin(np.arange(256)/256*2*np.pi)],1)

@nb.njit(fastmath=True)
def noised(x,y):
    # градиентный шум с производными
    xi=np.floor(x);yi=np.floor(y);fx=x-xi;fy=y-yi
    X=int(xi)&255;Y=int(yi)&255
    u=fx*fx*fx*(fx*(fx*6-15)+10);v=fy*fy*fy*(fy*(fy*6-15)+10)
    du=30*fx*fx*(fx*(fx-2)+1);dv=30*fy*fy*(fy*(fy-2)+1)
    ga=G[P[P[X]+Y]];gb=G[P[P[X+1]+Y]];gc=G[P[P[X]+Y+1]];gd=G[P[P[X+1]+Y+1]]
    va=ga[0]*fx+ga[1]*fy;vb=gb[0]*(fx-1)+gb[1]*fy;vc=gc[0]*fx+gc[1]*(fy-1);vd=gd[0]*(fx-1)+gd[1]*(fy-1)
    k=va-vb-vc+vd
    n=va+u*(vb-va)+v*(vc-va)+u*v*k
    dx=ga[0]+u*(gb[0]-ga[0])+v*(gc[0]-ga[0])+u*v*(ga[0]-gb[0]-gc[0]+gd[0])+du*(v*k+vb-va)
    dy=ga[1]+u*(gb[1]-ga[1])+v*(gc[1]-ga[1])+u*v*(ga[1]-gb[1]-gc[1]+gd[1])+dv*(u*k+vc-va)
    return n,dx,dy

@nb.njit(fastmath=True)
def height(x,z):
    # x,z в метрах. Гребневой мультифрактал, где крутые места теряют мелкие октавы (похоже на эрозию)
    wx=x+260*noised(x/800+7.3,z/800)[0]+110*noised(x/310,z/310+3.1)[0]+34*noised(x/110+5.5,z/110)[0]
    wz=z+260*noised(x/800,z/800+19.7)[0]+110*noised(x/310+8.2,z/310)[0]+34*noised(x/110,z/110+2.5)[0]
    # крупная форма: хребты
    f=1/1900.0;a=1.0;s=0.0;w=1.0;ax=0.0;ay=0.0;tot=0.0
    for o in range(9):
        n,dx,dy=noised(wx*f+o*17.17,wz*f+o*9.31)
        r=1-abs(n)*1.75
        if r<0:r=0.0
        r=r*r
        sg=-1.0 if n>0 else 1.0
        ax+=dx*sg*a*0.55;ay+=dy*sg*a*0.55
        s+=a*r*w/(1+0.35*(ax*ax+ay*ay)*(1 if o>1 else 0))
        tot+=a
        w=min(1.0,max(0.12,r*1.5))
        a*=0.47;f*=2.03
        c=0.8*wx-0.6*wz;wz=0.6*wx+0.8*wz;wx=c
    h=s/1.55
    m=noised(x/5200+3.3,z/5200+1.7)[0]
    h=h*(0.95+0.75*m)
    return 900*max(0.0,h)**1.45

@nb.njit(parallel=True)
def grid(n,size):
    H=np.empty((n,n),np.float32)
    for j in nb.prange(n):
        for i in range(n):
            H[j,i]=height((i/(n-1)-0.5)*size,(j/(n-1)-0.5)*size)
    return H

@nb.njit
def droplets(H,cnt,cell,seed,er,cap,rad,deep):
    np.random.seed(seed);n=H.shape[0];B=H.copy();F=np.zeros_like(H);D=np.zeros_like(H)
    for d in range(cnt):
        x=np.random.random()*(n-3)+1;y=np.random.random()*(n-3)+1
        dx=0.0;dy=0.0;v=1.0;w=1.0;s=0.0
        for t in range(90):
            i=int(x);j=int(y);fx=x-i;fy=y-j
            a=H[j,i];b=H[j,i+1];c=H[j+1,i];e=H[j+1,i+1]
            gx=((b-a)*(1-fy)+(e-c)*fy)/cell;gy=((c-a)*(1-fx)+(e-b)*fx)/cell
            h=a*(1-fx)*(1-fy)+b*fx*(1-fy)+c*(1-fx)*fy+e*fx*fy
            dx=dx*0.25-gx*0.75;dy=dy*0.25-gy*0.75
            l=(dx*dx+dy*dy)**0.5
            if l<1e-6:break
            dx/=l;dy/=l;nx=x+dx;ny=y+dy
            if nx<2 or ny<2 or nx>n-4 or ny>n-4:break
            ii=int(nx);jj=int(ny);gx2=nx-ii;gy2=ny-jj
            h2=H[jj,ii]*(1-gx2)*(1-gy2)+H[jj,ii+1]*gx2*(1-gy2)+H[jj+1,ii]*(1-gx2)*gy2+H[jj+1,ii+1]*gx2*gy2
            dh=h2-h
            c_=max(-dh/cell,0.03)*v*w*cap
            F[j,i]+=w
            if s>c_ or dh>0:
                dep=min(dh,s) if dh>0 else (s-c_)*0.25
                s-=dep
                H[j,i]+=dep*(1-fx)*(1-fy);H[j,i+1]+=dep*fx*(1-fy);H[j+1,i]+=dep*(1-fx)*fy;H[j+1,i+1]+=dep*fx*fy
                D[j,i]+=dep
            else:
                q=min((c_-s)*er,-dh)*min(1.0,max(0.0,(-dh/cell-0.12)*1.6))
                q*=max(0.0,1-(B[j,i]-H[j,i])/deep)
                if i<9 or j<9 or i>n-10 or j>n-10:q=0.0
                for oj in range(-rad,rad+1):
                    for oi in range(-rad,rad+1):
                        p=j+oj;r=i+oi
                        if p>0 and r>0 and p<n and r<n:
                            H[p,r]-=q*(1.0/((2*rad+1)**2))
                s+=q
            v=(max(0.01,v*v-dh*0.4))**0.5
            if v>6:v=6.0
            w*=0.985;x=nx;y=ny
    return F,D

def thermal(H,cell,maxs,it):
    # осыпание слишком крутых склонов
    for _ in range(it):
        d=np.zeros_like(H)
        for ax,s in((0,1),(0,-1),(1,1),(1,-1)):
            df=H-np.roll(H,s,ax);ex=np.clip(df-maxs*cell,0,None)*0.12
            d-=ex;d+=np.roll(ex,-s,ax)
        H+=d
    return H

if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True)
    H0=grid(N,SIZE);far=grid(FN,FAR)
    print('raw',H0.min(),H0.mean(),H0.max(),'far',far.max())
    n2=N//2;c2=SIZE/(n2-1)
    h=ndi.zoom(H0,0.5,order=1)[:n2,:n2].astype(np.float32);b=h.copy()
    c4=SIZE/(N//4-1);q4=ndi.zoom(h,0.5,order=1)[:N//4,:N//4].astype(np.float32);b4=q4.copy()
    droplets(q4,int(520000*(N/2048)**2),c4,2,0.5,7.0,1,58.0)
    h+=ndi.zoom(ndi.gaussian_filter(q4-b4,.7),2,order=3).astype(np.float32)
    F,D=droplets(h,int(700000*(N/2048)**2),c2,1,0.3,2.0,1,14.0)
    # скальные полки: частично ступенчатый профиль, наклон пластов
    dH=ndi.zoom(ndi.gaussian_filter(h-b,0.9),2,order=3)
    H=H0+dH
    jj,ii=np.mgrid[0:N,0:N].astype(np.float32);cell=SIZE/(N-1)
    X=(ii*cell-SIZE/2);Z=(jj*cell-SIZE/2)
    gy,gx=np.gradient(ndi.gaussian_filter(H,3),cell);sl=np.hypot(gx,gy)
    def tile(sz,sd):
        r=np.random.default_rng(sd).normal(size=(sz,sz));return r
    big=ndi.zoom(tile(24,5),N/24,order=3)[:N,:N];mid=ndi.zoom(tile(90,6),N/90,order=3)[:N,:N]
    for step,tilt,k,wt in((34.0,.10,.62,1.0),(9.0,-.07,.55,.8)):
        lay=(H+tilt*X+tilt*.6*Z+big*step*.5+mid*step*.16)/step
        fr=lay-np.floor(lay)
        t=np.clip((fr-.22)/(.56),0,1);t=t*t*(3-2*t)
        amt=np.clip((sl-.55)/.6,0,1)*k*wt*np.clip(.6+.5*mid,0,1)
        H=H+(t-fr)*step*amt
    H=thermal(H.astype(np.float32),cell,3.0,6)
    ed=np.minimum.reduce([ii,jj,N-1-ii,N-1-jj])*cell
    f=np.clip(ed/160,0,1);f=f*f*(3-2*f)
    H=H0*(1-f)+H*f
    gy,gx=np.gradient(ndi.gaussian_filter(H,4),cell);sl=np.clip((np.hypot(gx,gy)-.35)/.6,0,1)
    H=H*sl+ndi.gaussian_filter(H,2.6)*(1-sl)
    # озеро/дно долин слегка выравниваем
    lo=np.percentile(H,2);H=np.where(H<lo+14,lo+14-(14*(1-np.exp(-(np.clip(lo+14-H,0,None))/14))),H)
    H=H.astype(np.float32)
    mn=float(H.min());mx=float(H.max());print('final',mn,H.mean(),mx,'slope pct',np.percentile(np.degrees(np.arctan(np.hypot(*np.gradient(H,cell)))),[10,25,50,75,90,99]))
    gy,gx=np.gradient(H,cell);nl=np.sqrt(gx*gx+gy*gy+1)
    # AO: насколько точка ниже окрестностей в нескольких масштабах
    ao=np.ones_like(H)
    for s,k in((3,.10),(9,.045),(27,.018)):ao*=1/(1+k*np.clip(ndi.gaussian_filter(H,s)-H,0,None)*2)
    flow=ndi.zoom(np.log1p(ndi.gaussian_filter(F,.7)),2,order=1);flow=np.clip(flow/np.percentile(flow,99.5),0,1)
    Image.fromarray((np.clip(np.stack([flow,ao,np.clip(.5+big*.2+mid*.12,0,1)],2),0,1)*255).astype(np.uint8)).save(OUT+'/mask.webp',quality=86)
    q=np.round((H-mn)/(mx-mn)*65535).astype(np.uint16)
    q.astype('<u2').tofile(OUT+'/height.bin')
    fm=float(far.min());fx=float(far.max())
    np.round((far-fm)/(fx-fm)*65535).astype('<u2').tofile(OUT+'/far.bin')
    import json;json.dump(dict(size=SIZE,n=N,min=mn,max=mx,farSize=FAR,farN=FN,farMin=fm,farMax=fx,seed=SEED),open(OUT+'/world.json','w'))
    # превью
    L=np.array([.6,.45,-.6]);L/=np.linalg.norm(L)
    sh=np.clip((-gx*L[0]+L[1]-gy*L[2])/nl,0,1)*.85+.15*ao
    Image.fromarray((sh*255).astype(np.uint8)).resize((1024,1024)).save(sys.argv[2] if len(sys.argv)>2 else '/tmp/prev.png')
