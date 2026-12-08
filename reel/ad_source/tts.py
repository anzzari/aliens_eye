import soundfile as sf, json, numpy as np
from kokoro_onnx import Kokoro
V="/tmp/claude-0/s/107152397287/scratchpad/reel/voice/";B="/tmp/claude-0/s/107152397287/scratchpad/ad/build/"
k=Kokoro(V+"kokoro-v1.0.onnx",V+"voices-v1.0.bin")
lines=json.load(open(B+"lines.json"))
out=[]
for i,t in enumerate(lines):
    s,sr=k.create(t,voice="am_michael",speed=1.08,lang="en-us")
    a=np.abs(s);idx=np.where(a>0.01)[0];s=s[max(idx[0]-200,0):idx[-1]+1200]
    sf.write(B+f"vo{i}.wav",s,sr);out.append(round(len(s)/sr,3))
json.dump(out,open(B+"durs.json","w"));print(out,sum(out))
