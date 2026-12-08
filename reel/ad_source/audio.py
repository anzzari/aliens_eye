import numpy as np, json, soundfile as sf
from scipy.signal import lfilter, butter, sosfilt
B="/tmp/claude-0/s/107152397287/scratchpad/ad/build/"
SR=48000;DUR=60.0;N=int(SR*DUR);rs=np.random.default_rng(9)
SC=json.load(open(B+"sc.json"));cues=json.load(open(B+"cues.json"));tl=json.load(open(B+"timeline.json"))
T=lambda d:np.arange(int(SR*d))/SR
def env(n,a,r):t=np.arange(n)/SR;return (1-np.exp(-t/max(a,1e-4)))*np.exp(-t/r)
def lp(x,fc,o=2):return sosfilt(butter(o,min(fc,SR/2-100)/(SR/2),'low',output='sos'),x)
def hp(x,fc,o=2):return sosfilt(butter(o,fc/(SR/2),'high',output='sos'),x)
def bp(x,lo,hi):return sosfilt(butter(2,[lo/(SR/2),hi/(SR/2)],'band',output='sos'),x)
def lpv(x,fc,blk=512):  # time-varying lowpass (block-wise)
    y=np.zeros_like(x);zi=None
    for i in range(0,len(x),blk):
        f=float(np.clip(fc[i] if np.ndim(fc) else fc,40,SR/2-200));b,a=butter(1,f/(SR/2));
        if zi is None:zi=np.zeros(1)
        y[i:i+blk],zi=lfilter(b,a,x[i:i+blk],zi=zi)
    return y
def noise(d):return rs.standard_normal(int(SR*d))
def place(buf,x,t,g=1.):
    i=int(round(t*SR))
    if i<0:x=x[-i:];i=0
    n=min(len(x),len(buf)-i)
    if n>0:buf[i:i+n]+=x[:n]*g
def sweep(f,d):return 2*np.pi*np.cumsum(f)/SR
# ---------------- SFX
def whoosh(d=.55):t=T(d);x=lpv(noise(d),300+6000*np.sin(np.pi*t/d)**2);return hp(x,150)*np.sin(np.pi*t/d)**1.5*.9
def whoosh_s():return whoosh(.32)*.8
def impact():d=1.6;t=T(d);sub=np.sin(sweep(110*np.exp(-t*6)+38,d))*env(len(t),.002,.55);cr=lp(noise(d),1800)*env(len(t),.001,.08)*1.5;tail=lp(noise(d),500)*env(len(t),.01,.7)*.4;return np.tanh((sub*1.3+cr+tail)*1.4)*.8
def boom():d=2.0;t=T(d);return np.tanh(np.sin(sweep(70*np.exp(-t*3)+30,d))*env(len(t),.003,.8)*1.5)*.8+lp(noise(d),300)*env(len(t),.005,.5)*.3
def slam():d=.7;t=T(d);x=np.sin(sweep(160*np.exp(-t*20)+50,d))*env(len(t),.001,.18)+bp(noise(d),200,4000)*env(len(t),.0005,.06)*1.2;return np.tanh(x*2)*.75
def drop():return impact()*1.1
def pop():d=.15;t=T(d);return np.sin(sweep(900*np.exp(-t*30)+300,d))*env(len(t),.001,.04)*.6
def click():d=.05;return hp(noise(d),2000)*env(int(SR*d),.0005,.008)*.6
def tick():d=.08;t=T(d);return np.sin(2*np.pi*2400*t)*env(len(t),.0005,.015)*.35
def key():d=.06;t=T(d);return (hp(noise(d),1500)*env(len(t),.0005,.01)+np.sin(2*np.pi*(180+rs.random()*60)*t)*env(len(t),.0005,.012)*.6)*(.4+.2*rs.random())
def paper():d=.3;t=T(d);return bp(noise(d),1500,7000)*env(len(t),.005,.06)*(.5+.5*rs.random())
def glitch():
    d=.45;x=np.zeros(int(SR*d))
    for i in range(10):s=int(rs.random()*len(x)*.8);n=int(SR*(.01+rs.random()*.04));t=np.arange(n)/SR;x[s:s+n]+=np.sign(np.sin(2*np.pi*(200+rs.random()*1800)*t))*.3+bp(rs.standard_normal(n),800,6000)*.4
    return x*.7
def chime():
    d=2.0;x=np.zeros(int(SR*d));t=T(d)
    for k,f in enumerate([1046.5,1318.5,1568,2093]):s=int(k*.07*SR);x[s:]+=np.sin(2*np.pi*f*t[:len(t)-s])*env(len(t)-s,.002,.6)*.22
    return x
def ding():d=1.5;t=T(d);return sum(a*np.sin(2*np.pi*f*t)*env(len(t),.002,.45/(a+.3)) for f,a in [(1318.5,1),(1975.5,.5),(2637,.3)])*.28
def coin():d=.6;t=T(d);f=np.where(t<.08,988,1319);return np.sign(np.sin(2*np.pi*np.cumsum(f)/SR))*.12*env(len(t),.001,.18)
def swipe():d=.25;t=T(d);return lpv(noise(d),2000+6000*t/d)*np.sin(np.pi*t/d)*.35
def send():
    d=.35;t=T(d);x=np.sin(sweep(500+1500*t/d,d))*env(len(t),.002,.08)*.35;w=swipe();x[:len(w)]+=w*.5;return x
def riser(d=2.2):t=T(d);x=lpv(noise(d),300+10000*(t/d)**3)*(t/d)**2.5+np.sin(sweep(200+900*(t/d)**2,d))*.15*(t/d)**2;return x*.75
def sparkle():
    d=1.2;x=np.zeros(int(SR*d))
    for i in range(12):s=int(i*.07*SR);n=int(.25*SR);t=T(.25);x[s:s+n]+=np.sin(2*np.pi*(2000+rs.random()*3000)*t)*env(n,.001,.05)*.15
    return x
def down():d=.8;t=T(d);return np.sin(sweep(600*np.exp(-t*3)+120,d))*env(len(t),.01,.3)*.35
def buzz():d=.35;t=T(d);return lp(np.sign(np.sin(2*np.pi*110*t)),1500)*env(len(t),.002,.12)*.4
def confetti():
    d=1.0;x=np.zeros(int(SR*d))
    for i in range(40):s=int(rs.random()*.7*SR);n=int(.03*SR);x[s:s+n]+=bp(rs.standard_normal(n),3000,9000)*env(n,.0005,.006)*.6
    return x
def heart():d=.5;t=T(d);return (np.sin(2*np.pi*880*t)+.5*np.sin(2*np.pi*1320*t))*env(len(t),.003,.12)*.35
def rise():d=1.0;t=T(d);return np.sin(sweep(300+900*t,d))*np.sin(np.pi*t/d)*.15
def notif():d=.6;t=T(d);x=np.sin(2*np.pi*1568*t)*env(len(t),.002,.1);x[int(.1*SR):]+=np.sin(2*np.pi*2093*t[:len(t)-int(.1*SR)])*env(len(t)-int(.1*SR),.002,.15);return x*.3
FX={k:v for k,v in globals().items() if k in 'whoosh whoosh_s impact boom slam drop pop click tick key paper glitch chime ding coin swipe send riser sparkle down buzz confetti heart rise notif'.split()}
sfx=np.zeros(N)
for c in cues:place(sfx,FX[c['type']](),c['t'],c['g'])
# ---------------- MUSIC (120 bpm)
beat=.5;bar=2.0;tt=np.arange(N)/SR
def m2f(m):return 440*2**((m-69)/12)
def pluck(f,d=.6,b=1.):t=T(d);return sum(np.sin(2*np.pi*f*k*t)*env(len(t),.002,(.35 if k==1 else .12/k)*b)/k for k in range(1,6))
def kick():t=T(.45);return np.sin(sweep(48+130*np.exp(-t*30),.45))*env(len(t),.001,.18)*1.1
def clap():
    x=np.zeros(int(.3*SR))
    for o in [0,.012,.024]:n=int(.25*SR);s=int(o*SR);x[s:s+n]+=bp(noise(.25),900,5000)*env(n,.0005,.05)*.5
    return x
def hat(o=False):d=.25 if o else .05;return hp(noise(d),7000)*env(int(SR*d),.0005,.06 if o else .012)
def section(t):
    s=SC
    if t<s[1]:return 'tense'
    if t<s[4]:return 'bright'
    if t<s[5]:return 'build'
    if t<s[6]:return 'gloom'
    return 'full'
bright=[[60,64,67],[55,59,62,67],[57,60,64],[53,57,60,65]]   # C G Am F
gloom=[[57,60,64],[53,57,60],[52,55,59],[57,60,64]]          # Am F Em Am
pad=np.zeros(N);bass=np.zeros(N);arp=np.zeros(N);drums=np.zeros(N);perc=np.zeros(N)
nb=int(DUR/bar)
for b in range(nb):
    t0=b*bar;sec=section(t0+.01)
    ch=(gloom if sec in('tense','gloom') else bright)[b%4]
    d=bar+.25;t=T(d)
    p=sum(sum(2*((m2f(m)*k*t)%1)-1 for k in (1,1.005,.995)) for m in ch)/(3*len(ch))
    p*=np.minimum(t/.25,1)*np.minimum((d-t)/.25,1);place(pad,p,t0,{'tense':.5,'bright':.7,'build':.8,'gloom':.6,'full':1}[sec])
    if sec in('bright','full','build'):
        notes=[ch[0]+12,ch[1]+12,ch[2]+12,ch[1]+12+12*(sec=='full')]
        for q in range(8 if sec!='build' else 16):
            st=t0+q*(bar/(8 if sec!='build' else 16));place(arp,pluck(m2f(notes[q%4]),.5),st,.35 if sec=='bright' else .45)
    if sec in('full','bright','gloom','tense'):
        for q in range(8 if sec=='full' else 4):
            st=t0+q*(bar/(8 if sec=='full' else 4));tb=T(.3);f=m2f(ch[0]-24)
            y=np.tanh(2.5*np.sin(2*np.pi*f*tb)+.6*np.sin(4*np.pi*f*tb))*env(len(tb),.003,.14 if sec=='full' else .25)
            place(bass,y,st,{'full':.55,'bright':.35,'gloom':.4,'tense':.45}[sec])
for i in range(int(DUR/beat)):
    tb=i*beat;sec=section(tb+.01)
    if sec=='tense':
        place(perc,hat(),tb,.25);place(perc,hat(),tb+.25,.15)
        if i%2==0:place(drums,kick(),tb,.6)
    elif sec=='bright':
        if i%2==0:place(drums,kick(),tb,.7)
        else:place(drums,clap(),tb,.45)
        place(perc,hat(),tb+.25,.25)
    elif sec=='build':pass
    elif sec=='gloom':
        if i%4==0:place(drums,kick(),tb,.7)
        if i%4==2:place(drums,clap(),tb,.35)
        place(perc,hat(),tb+.25,.12)
    else:
        if tb<DUR-1.6:
            place(drums,kick(),tb,1)
            if i%2:place(drums,clap(),tb,.6)
            place(perc,hat(),tb+.25,.35);place(perc,hat(True),tb+.25,.08) if i%2 else None;place(perc,hat(),tb+.375,.12)
# snare roll in build
s0,s1=SC[4],SC[5]
n=0;t=s0+1.2
while t<s1-.05:
    place(drums,clap(),t,.15+.4*(t-s0)/(s1-s0));t+=max(.06,.25-.19*(t-s0)/(s1-s0))
# filters: pad brighter in bright/full, darker in gloom/tense
fc=np.select([tt<SC[1],tt<SC[4],tt<SC[5],tt<SC[6]],[600,2200,600+3000*np.clip((tt-SC[4])/(SC[5]-SC[4]),0,1),700],5000).astype(float)
pad=lpv(pad,fc,1024)
# sidechain
sc=np.ones(N)
for i in range(int(DUR/beat)):
    tb=i*beat
    if section(tb+.01) in('full','bright'):s=int(tb*SR);m=int(.28*SR);sc[s:s+m]=np.minimum(sc[s:s+m],.3+.7*(np.arange(m)/m)**.6)
music=pad*.30*sc+bass*.5*sc+arp*.32*sc+drums*.75+perc*.45
# pre-drop silence gap (0.35s before drop) for impact
gate=np.ones(N);g0=int((SC[6]-.4)*SR);g1=int(SC[6]*SR);gate[g0:g1]=np.linspace(1,.1,g1-g0)
music*=gate
# final chord ring out
fin=np.zeros(N);t=T(3.0)
for m in [48,60,64,67,72]:fin_=pluck(m2f(m),3.0,4.)*np.exp(-t*.9);place(fin,fin_,DUR-2.0,.35)
music+=fin
music*=np.minimum(tt/.05,1);music*=np.clip((DUR-tt)/1.2,0,1)**.7
# ---------------- VOICE
vo=np.zeros(N)
for i,s in enumerate(tl['starts']):v,_=sf.read(B+f"vo48_{i}.wav");place(vo,v,s)
vo=vo/np.max(np.abs(vo))*.9;vo=hp(vo,80);vo=np.tanh(vo*1.7)/np.tanh(1.7)
ve=np.abs(vo);k=int(.05*SR);ve=np.convolve(ve,np.ones(k)/k,'same');duck=1-.6*np.clip(ve/.12,0,1);duck=lp(duck,6,1)
mix=vo+music*.34*duck+sfx*.5*(1-.3*(1-duck))
mix=np.tanh(mix*1.05)/1.05;mix=mix/np.max(np.abs(mix))*.95
# stereo: widen music/sfx slightly via Haas on music
d=int(.012*SR);mus=music*.34*duck*.25
L=mix+np.concatenate([np.zeros(d),mus[:-d]])*.5;Rr=mix-np.concatenate([np.zeros(d),mus[:-d]])*.5
st=np.stack([L,Rr],1);st/=np.max(np.abs(st))/.95
sf.write(B+"mix.wav",st,SR,subtype='PCM_24');print("ok",len(cues))
