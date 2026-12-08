import soundfile as sf, json, numpy as np
from kokoro_onnx import Kokoro
V="/tmp/claude-0/s/107152397287/scratchpad/reel/voice/"
B="/tmp/claude-0/s/107152397287/scratchpad/reel/build/"
k=Kokoro(V+"kokoro-v1.0.onnx",V+"voices-v1.0.bin")
lines=[
 "Claude Skills, explained in fifteen seconds.",
 "A skill is a folder: instructions, scripts, and resources.",
 "Claude scans only a short description of each skill.",
 "When a task matches, it loads the full skill on demand.",
 "Teach Claude once. Get expert results, every time.",
]
out=[]
for i,t in enumerate(lines):
    s,sr=k.create(t,voice="am_michael",speed=1.2,lang="en-us")
    # trim silence
    a=np.abs(s); idx=np.where(a>0.01)[0]; s=s[max(idx[0]-200,0):idx[-1]+1200]
    sf.write(B+f"vo{i}.wav",s,sr); out.append(len(s)/sr)
print(json.dumps(out), sr)
