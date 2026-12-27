"""CC0-текстуры Poly Haven (1k jpg) -> assets/tex/*.webp.  python tools/build_textures.py <папка со скачанными jpg>"""
from PIL import Image
import numpy as np,os,glob,sys
from scipy import ndimage as ndi
T=sys.argv[1]+'/';O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','assets','tex','')
def fetch(): # докачать недостающее
    import json,subprocess
    os.makedirs(T,exist_ok=True)
    get=lambda u,o=None:subprocess.run(['curl','-sf','-A','ibex-game',u]+(['-o',o] if o else []),capture_output=True,check=True).stdout
    for a,maps in dict(marble_cliff_01=('Diffuse','nor_gl'),gray_rocks=('Diffuse','nor_gl'),aerial_grass_rock=('Diffuse','nor_gl'),snow_02=('nor_gl',)).items():
        d=json.loads(get('https://api.polyhaven.com/files/'+a))
        for m in maps:
            u=d[m]['1k']['jpg']['url'];o=T+a+('_diff' if m=='Diffuse' else '_nor')+'.jpg'
            if not os.path.exists(o):get(u,o)
fetch()
def L(n):return np.asarray(Image.open(sorted(glob.glob(T+n+'*'))[0]).convert('RGB')).astype(np.float32)/255
def flat(a,amt=1): # убираем крупные пятна, чтобы повторы не бросались в глаза
    m=ndi.gaussian_filter(a,(90,90,0),mode='wrap');return np.clip(a+(a.mean((0,1))-m)*amt,0,1)
def sat(a,s,tint=(1,1,1)):
    g=a@np.array([.3,.6,.1]);return np.clip((g[...,None]+(a-g[...,None])*s)*np.array(tint),0,1)
def sv(a,n,q=88):Image.fromarray((a*255).astype(np.uint8)).save(O+n+'.webp',quality=q);print(n,os.path.getsize(O+n+'.webp')//1024,'KB')
sv(sat(flat(L('marble_cliff_01_diff')),.28,(.98,1,1.03))*.80,'rock_c');sv(L('marble_cliff_01_nor'),'rock_n',90)
sv(sat(flat(L('gray_rocks_diff')),.6),'scree_c');sv(L('gray_rocks_nor'),'scree_n',90)
sv(sat(flat(L('aerial_grass_rock_diff'),.7),.62,(1.12,1.0,.80)),'grass_c');sv(L('aerial_grass_rock_nor'),'grass_n',90)
sv(L('snow_02_nor'),'snow_n',90)
