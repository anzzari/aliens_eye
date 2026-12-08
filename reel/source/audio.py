import numpy as np, json, soundfile as sf
B="/tmp/claude-0/s/107152397287/scratchpad/reel/build/"
SR=48000;DUR=15.0;N=int(SR*DUR);rs=np.random.default_rng(3)
T=lambda d:np.arange(int(SR*d))/SR
def env(n,a,r):  # attack/exp decay
    t=np.arange(n)/SR;e=1-np.exp(-t/max(a,1e-4));return e*np.exp(-t/r)
def lp(x,fc):  # one-pole lowpass (fc can be array)
    fc=np.broadcast_to(fc,x.shape);a=np.exp(-2*np.pi*fc/SR);y=np.zeros_like(x);z=0.
    for i in range(len(x)):z=(1-a[i])*x[i]+a[i]*z;y[i]=z
    return y
def hp(x,fc):return x-lp(x,fc)
def noise(d):return rs.standard_normal(int(SR*d))
def place(buf,x,t,g=1.):
    i=int(t*SR);
    if i<0:x=x[-i:];i=0
    n=min(len(x),len(buf)-i)
    if n>0:buf[i:i+n]+=x[:n]*g
# ---------- SFX
def whoosh():
    d=.5;n=noise(d);t=T(d);fc=300+5000*np.sin(np.pi*t/d)**2;x=lp(n,fc);x=hp(x,150)
    return x*np.sin(np.pi*t/d)**1.5*.9
def impact():
    d=1.4;t=T(d);f=110*np.exp(-t*6)+38;ph=2*np.pi*np.cumsum(f)/SR
    sub=np.sin(ph)*env(len(t),.002,.5)
    cr=lp(noise(d),1800)*env(len(t),.001,.08)*1.5
    tail=lp(noise(d),500)*env(len(t),.01,.6)*.4
    return np.tanh((sub*1.2+cr+tail)*1.4)*.8
def pop():
    d=.15;t=T(d);f=900*np.exp(-t*30)+300;return np.sin(2*np.pi*np.cumsum(f)/SR)*env(len(t),.001,.04)*.6
def click():
    d=.05;return hp(noise(d),2000)*env(int(SR*d),.0005,.008)*.6
def tick():
    d=.08;t=T(d);return np.sin(2*np.pi*2400*t)*env(len(t),.0005,.015)*.35
def key():
    d=.06;t=T(d);x=hp(noise(d),1500)*env(len(t),.0005,.01)+np.sin(2*np.pi*(180+rs.random()*60)*t)*env(len(t),.0005,.012)*.6
    return x*(.4+.2*rs.random())
def blip():
    d=.35;t=T(d);x=sum(np.sin(2*np.pi*f*t)*env(len(t),.002,.12)*(1 if k==0 else .5) for k,f in enumerate([880,1320]))
    return x*.35
def ding():
    d=1.6;t=T(d);x=0
    for f,a in [(1046.5,1),(1568,.6),(2093,.35),(2637,.2)]:x=x+a*np.sin(2*np.pi*f*t)*env(len(t),.002,.45/(a+.3))
    return x*.28
def chime():
    d=2.0;x=np.zeros(int(SR*d));t=T(d)
    for k,f in enumerate([1318.5,1568,1975.5,2637]):
        s=int(k*.06*SR);y=np.sin(2*np.pi*f*t[:len(t)-s])*env(len(t)-s,.002,.6);x[s:]+=y*.22
    return x
def scan():
    d=1.6;t=T(d);f=400+1600*(t/d);x=np.sin(2*np.pi*np.cumsum(f)/SR)*.08+lp(noise(d),f*1.5)*.25
    return x*np.sin(np.pi*t/d)*(.6+.4*np.sin(2*np.pi*6*t))
def swell():
    d=1.0;t=T(d);x=lp(noise(d),200+4000*(t/d)**2)*(t/d)**2
    x+=sum(np.sin(2*np.pi*f*(1+.3*t/d)*t) for f in [220,330,440])*.08*(t/d)
    return x*np.exp(-np.maximum(t-.85,0)*30)*.8
def riser():
    d=1.25;t=T(d);x=lp(noise(d),300+9000*(t/d)**3)*(t/d)**2.5;x+=np.sin(2*np.pi*np.cumsum(200+800*(t/d)**2)/SR)*.15*(t/d)**2
    return x*.7
def stamp():
    d=.5;t=T(d);x=np.sin(2*np.pi*np.cumsum(160*np.exp(-t*15)+60)/SR)*env(len(t),.001,.12)+lp(noise(d),3000)*env(len(t),.0005,.03)
    return np.tanh(x*1.5)*.7
def shimmer():
    d=2.0;t=T(d);x=0
    for f in [2093,2637,3136,3951]:x=x+np.sin(2*np.pi*f*t+rs.random()*6)*(.5+.5*np.sin(2*np.pi*(5+rs.random()*4)*t))
    return x*np.sin(np.pi*t/d)**2*.035
FX=dict(whoosh=whoosh,impact=impact,pop=pop,click=click,tick=tick,key=key,blip=blip,ding=ding,chime=chime,scan=scan,swell=swell,riser=riser,stamp=stamp,shimmer=shimmer)
cues=json.load(open(B+"cues.json"))
sfx=np.zeros(N)
for c in cues:place(sfx,FX[c['type']](),c['t'],c['g'])
# ---------- music: 120 bpm, A minor (Am F C G)
bpm=120;beat=60/bpm;music=np.zeros(N)
def note(m):return 440*2**((m-69)/12)
chords=[[57,60,64],[53,57,60],[48,55,60,64],[55,59,62]]
bars=int(DUR/(4*beat))+1;pad=np.zeros(N);bass=np.zeros(N)
for b in range(bars):
    ch=chords[b%4];t0=b*4*beat;d=4*beat+.3;t=T(d)
    x=sum(sum(((2*((f*k*t)%1)-1)) for k in [1,1.006,0.994]) for f in map(note,ch))/9
    place(pad,x*np.minimum(t/.3,1)*np.minimum((d-t)/.3,1),t0)
    for q in range(8):  # 8th-note bass pulse
        f=note(ch[0]-24);tt=T(beat/2);y=np.tanh(2*np.sin(2*np.pi*f*tt))*env(len(tt),.003,.12)
        place(bass,y,t0+q*beat/2,.5)
pad=lp(pad,np.clip(500+2500*(np.arange(N)/SR/DUR),0,4000))
kick=np.zeros(N);hat=np.zeros(N);snare=np.zeros(N)
def kk():
    t=T(.4);return np.sin(2*np.pi*np.cumsum(50+120*np.exp(-t*35))/SR)*env(len(t),.001,.15)
def hh():
    return hp(noise(.06),7000)*env(int(SR*.06),.0005,.015)
def sn():
    t=T(.3);return (hp(noise(.3),1200)*env(len(t),.001,.07)+np.sin(2*np.pi*190*t)*env(len(t),.001,.05))*.6
nb=int(DUR/beat)
for i in range(nb):
    tb=i*beat
    if tb<2.75 and i%2:continue   # sparse intro
    place(kick,kk(),tb,1)
    place(hat,hh(),tb+beat/2,.35);place(hat,hh(),tb+beat/4*3,.15)
    if i%4 in(1,3) and tb>=2.75:place(snare,sn(),tb,.5)
# sidechain
sc=np.ones(N)
for i in range(nb):
    s=int(i*beat*SR);n=int(.25*SR);sc[s:s+n]=np.minimum(sc[s:s+n],.35+.65*(np.arange(n)/n)**.6)
music=pad*.32*sc+bass*.45*sc+kick*.7+hat*.5+snare*.5
# breakdown before drop + drop energy at scene 5
tt=np.arange(N)/SR;gate=np.where((tt>10.9)&(tt<11.86),.35,1.)*np.where(tt>=11.86,1.25,1.)
music*=gate
music*=np.minimum(tt/.05,1)*np.minimum((DUR-tt)/.6,1)
# ---------- voice
starts=json.load(open(B+"timeline.json"))['starts'];vo=np.zeros(N)
for i,s in enumerate(starts):
    v,_=sf.read(B+f"vo48_{i}.wav");place(vo,v,s)
vo=vo/np.max(np.abs(vo))*.9
# presence: slight compression
vo=np.tanh(vo*1.6)/np.tanh(1.6)
# ducking envelope from voice
ve=np.abs(vo);k=int(.04*SR);ve=np.convolve(ve,np.ones(k)/k,'same');duck=1-.55*np.clip(ve/.15,0,1)
duck=lp(duck,8.)
mix=vo*1.0+music*.30*duck+sfx*.55
mix=np.tanh(mix*1.1)/1.1
mix=mix/np.max(np.abs(mix))*.95
st=np.stack([mix,mix],1)
# tiny stereo width for sfx/music
st[:,0]+= (music*.04*duck)[:];st[:,1]-=(music*.04*duck)[:]
sf.write(B+"mix.wav",st,SR,subtype='PCM_24');print("ok",len(cues),"cues")
