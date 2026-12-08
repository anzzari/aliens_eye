import json, re
B="/tmp/claude-0/s/107152397287/scratchpad/reel/build/"
lines=[
 "Claude Skills, explained in fifteen seconds.",
 "A skill is a folder: instructions, scripts, and resources.",
 "Claude scans only a short description of each skill.",
 "When a task matches, it loads the full skill on demand.",
 "Teach Claude once. Get expert results, every time.",
]
durs=[2.437291666666667, 3.1650416666666668, 2.554375, 2.955, 3.014]
starts=[0.25,2.82,6.12,8.84,11.92]
words=[]
for li,(t,d,s) in enumerate(zip(lines,durs,starts)):
    ws=t.split()
    # weight: chars + pause after punctuation
    wt=[len(re.sub(r'\W','',w))+2.2 for w in ws]
    pz=[1.8 if w[-1] in ',:' else (2.5 if w[-1]=='.' else 0) for w in ws]
    tot=sum(wt)+sum(pz[:-1]); usable=d-0.08
    c=s+0.03
    for w,a,p in zip(ws,wt,pz):
        dur=usable*a/tot
        words.append(dict(w=w,s=round(c,3),e=round(c+dur,3),line=li))
        c+=dur+usable*p/tot
# chunk into subtitle groups (max 3 words, break at punctuation)
chunks=[];cur=[]
for w in words:
    if cur and (w['line']!=cur[-1]['line'] or len(cur)>=3): chunks.append(cur);cur=[]
    cur.append(w)
    if w['w'][-1] in '.,:': chunks.append(cur);cur=[]
if cur: chunks.append(cur)
json.dump(dict(lines=lines,starts=starts,durs=durs,words=words,chunks=[[words.index(x) for x in c] for c in chunks]),open(B+"timeline.json","w"),indent=1)
for c in chunks: print(round(c[0]['s'],2), ' '.join(x['w'] for x in c))
