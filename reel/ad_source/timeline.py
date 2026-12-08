import json,re
B="/tmp/claude-0/s/107152397287/scratchpad/ad/build/"
lines=json.load(open(B+"lines.json"));durs=json.load(open(B+"durs.json"))
gaps=[0.6,0.6,0.7,1.4,0.6,1.0,0.6,0.7,0.8];starts=[];c=1.2
for i,d in enumerate(durs):
    starts.append(round(c,3));c+=d+(gaps[i] if i<len(gaps) else 0)
words=[]
for li,(t,d,s) in enumerate(zip(lines,durs,starts)):
    ws=t.split();wt=[len(re.sub(r'\W','',w))+2.2 for w in ws]
    pz=[1.8 if w[-1] in ',:' else (3.0 if w[-1] in '.?' else 0) for w in ws]
    tot=sum(wt)+sum(pz[:-1]);u=d-0.08;cc=s+0.03
    for w,a,p in zip(ws,wt,pz):
        dd=u*a/tot;words.append(dict(w=w,s=round(cc,3),e=round(cc+dd,3),line=li));cc+=dd+u*p/tot
chunks=[];cur=[]
for i,w in enumerate(words):
    if cur and (w['line']!=words[cur[-1]]['line'] or len(cur)>=3):chunks.append(cur);cur=[]
    cur.append(i)
    if w['w'][-1] in '.,:?':chunks.append(cur);cur=[]
if cur:chunks.append(cur)
out=[]
for ch in chunks:
    if out and len(ch)==1 and words[ch[0]]['line']==words[out[-1][-1]]['line'] and len(out[-1])<=3 and words[out[-1][-1]]['w'][-1] not in '.,:?':out[-1]+=ch
    else:out.append(ch)
json.dump(dict(lines=lines,starts=starts,durs=durs,words=words,chunks=out),open(B+"timeline.json","w"))
print(starts, round(starts[-1]+durs[-1],2))
for i,w in enumerate(words):print(i,w['w'],w['s'],end=' | ')
