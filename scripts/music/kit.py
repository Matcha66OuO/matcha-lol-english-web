"""作曲與混音工具：音符寫成文字，樂器用 FluidR3（MIT 授權）或自己合成。"""
import re, subprocess, os, hashlib, numpy as np, mido
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, sosfiltfilt, fftconvolve
SR=44100; SF="/usr/share/sounds/sf2/FluidR3_GM.sf2"; TMP=__import__("tempfile").mkdtemp()+"/"
rng=np.random.default_rng(7)
PC=dict(C=0,D=2,E=4,F=5,G=7,A=9,B=11)
def pc(s): return (PC[s[0]]+s.count("#")-s[1:].count("b"))%12
def midi(s):
    m=re.match(r"([A-G][#b]*)(-?\d)$",s); return PC[m[1][0]]+m[1].count("#")-m[1][1:].count("b")+12*(int(m[2])+1)
Q={"":[0,4,7],"m":[0,3,7],"6":[0,4,7,9],"m6":[0,3,7,9],"7":[0,4,7,10],"maj7":[0,4,7,11],"m7":[0,3,7,10],"m9":[0,3,7,10,2],"maj9":[0,4,7,11,2],
   "9":[0,4,7,10,2],"13":[0,4,10,2,9],"m7b5":[0,3,6,10],"7b9":[0,4,7,10,1],"7#9":[0,4,10,3],"sus":[0,5,7],"add9":[0,4,7,2],"dim":[0,3,6,9]}
class Ch:
    def __init__(s,name):
        top,_,bass=name.partition("/"); m=re.match(r"([A-G][#b]*)(.*)$",top); s.name=name; s.root=pc(m[1]); s.iv=Q[m[2]]
        s.pcs=[(s.root+i)%12 for i in s.iv]; s.bass=pc(bass) if bass else s.root
def prog(text,beats=4):
    """'Am | F G | ...' -> [(開始, 長度, 和弦)]"""
    out=[];t=0
    for bar in text.split("|"):
        cs=bar.split(); d=beats/len(cs)
        for c in cs: out.append((t,d,Ch(c)));t+=d
    return out
def line(text,t=0,v=88,tr=0,leg=.92):
    """'E5/1 r/.5' -> [(開始, 長度, 音高, 力度)]"""
    out=[]
    for tok in text.replace("|"," ").split():
        n,d=tok.split("/"); d=float(d)
        if n!="r": out.append((t,d*leg,midi(n)+tr,v+(4 if t%2==0 else 0)-(5 if t%1 else 0)))
        t+=d
    return out
def near(p,c):  # 把音名放到最靠近 c 的八度
    return c+((p-c+6)%12)-6
def voicings(pr,center,n=4,rootless=True):
    """照前一個和弦找移動最少的排法"""
    out=[];prev=None
    for t,d,c in pr:
        p=[x for x in c.pcs if not(rootless and x==c.root)] if len(c.pcs)>3 else c.pcs
        p=sorted(set(p)); p=p[:n] if len(p)>n else p; best=None
        for base in range(center-14,center+8):
            v=[];b=base
            for k in range(len(p)):
                cand=[b+((x-b)%12) for x in p if x not in [y%12 for y in v]]; m=min(cand); v.append(m); b=m+1
            while len(v)<n: v.append(v[len(v)-len(p)]+12)
            score=abs(np.mean(v)-center)*(.5 if prev else 2)+(sum(min(abs(a-b) for b in prev) for a in v) if prev else 0)
            if best is None or score<best[0]: best=(score,v)
        prev=best[1]; out.append((t,d,prev))
    return out
def walk(pr,lo=36,v=92,leg=.88):
    """爵士走路低音：根音、和弦音、和弦音、半音靠近下一個根音"""
    out=[];cur=None;N=len(pr)
    for i,(t,d,c) in enumerate(pr):
        r=near(c.bass,cur if cur else lo+5); r+=12*(r<lo)-12*(r>lo+15); nx=near(pr[(i+1)%N][2].bass,r); nx+=12*(nx<lo)-12*(nx>lo+15)
        k=int(d); up=1 if (nx>r or r<lo+4) else -1
        ton=sorted({r+12*o+(x-r)%12 for o in(-1,0,1) for x in c.pcs}); ton=[x for x in ton if lo-2<=x<=lo+17]; j=ton.index(r)
        seq=[r]+[ton[max(0,min(len(ton)-1,j+up*q))] for q in range(1,k)]
        if k>1: seq[-1]=nx+(1 if seq[-2]>=nx else -1) if k>2 or abs(seq[-1]-nx)>4 else seq[-1]
        for q,n in enumerate(seq): out.append((t+q,leg,n,v+(6 if q==0 else 0)-(4 if q%2 else 0)))
        cur=seq[-1]
    return out
def drum(pat,note,bars,v=90,step=.25,beats=4,t=0):
    """'x...o...' x 重 o 輕 X 最重"""
    out=[];pat=pat.replace(" ","");n=len(pat)
    for i in range(int(bars*beats/step)):
        c=pat[i%n]
        if c!=".": out.append((t+i*step,.2,note,{"X":min(127,v+22),"x":v,"o":int(v*.62),"g":int(v*.38)}[c]))
    return out
class Song:
    def __init__(s,bpm,beats,swing=0): s.bpm=bpm;s.beats=beats;s.swing=swing;s.spb=60/bpm;s.L=int(round(beats*s.spb*SR));s.st={}
    def sec(s,b):
        f=b%1
        if s.swing: f=f*(.5+s.swing)/.5 if f<=.5 else (.5+s.swing)+(f-.5)*(.5-s.swing)/.5
        return (int(b//1)+f)*s.spb
    def add(s,name,notes,program,gain=0,pan=0,rev=.2,bank=0,drums=False,hum=.006,layer="base",hp=0,lp=0,duck=0,trem=0,cc=None):
        mf=mido.MidiFile(ticks_per_beat=960);tr=mido.MidiTrack();mf.tracks.append(tr);tr.append(mido.MetaMessage("set_tempo",tempo=500000))
        ch=9 if drums else 0; ev=[]
        for t,d,n,v in notes:
            a=max(0,s.sec(t%s.beats)+rng.normal(0,hum)); b=a+max(.03,s.sec(t+d)-s.sec(t)); v=int(np.clip(v+rng.normal(0,4 if hum else 0),1,127))
            ev+=[(a,1,mido.Message("note_on",channel=ch,note=int(n),velocity=v)),(b,0,mido.Message("note_off",channel=ch,note=int(n)))]
        for k,v in (cc or {}).items(): tr.append(mido.Message("control_change",channel=ch,control=k,value=v))
        tr.append(mido.Message("program_change",channel=ch,program=program)); last=0
        for a,_,m in sorted(ev,key=lambda e:(e[0],e[1])):
            tk=int(a*1920);m.time=tk-last;last=tk;tr.append(m)
        f=TMP+hashlib.md5(name.encode()).hexdigest()[:8]; mf.save(f+".mid")
        subprocess.run(["fluidsynth","-ni","-q","-r",str(SR),"-g","0.7","-R","0","-C","0","-O","s16","-T","wav","-F",f+".wav",SF,f+".mid"],check=True,capture_output=True)
        _,x=wavfile.read(f+".wav"); x=x.astype(np.float64)/32768; s.put(name,x,gain,pan,rev,layer,hp,lp,duck,norm=True)
    def put(s,name,x,gain=0,pan=0,rev=.2,layer="base",hp=0,lp=0,duck=0,norm=True):
        if x.ndim==1: x=np.stack([x,x],1)
        if hp: x=sosfilt(butter(2,hp,"high",fs=SR,output="sos"),x,axis=0)
        if lp: x=sosfilt(butter(2,lp,"low",fs=SR,output="sos"),x,axis=0)
        if norm:  # 每軌先拉到一樣響，gain 就是真正的相對音量
            fr=x[:len(x)//2205*2205].reshape(-1,2205,2); e=np.sqrt((fr**2).mean((1,2))); e=e[e>e.max()*.1]; x=x*(.1/np.sqrt((e**2).mean()))
        g=10**(gain/20); x=x*g*np.array([min(1,1-pan),min(1,1+pan)]); s.st[name]=(x,rev,layer,duck)
    def mix(s,layers=("base",),pump=None,room=1.6,bright=6500,glue=True):
        T=s.L+SR*5; dry=np.zeros((T,2)); wet=np.zeros((T,2)); env=np.ones(T)
        if pump:
            for b in pump:
                i=int(s.sec(b)*SR); n=int(.24*SR); env[i:i+n]=np.minimum(env[i:i+n],np.linspace(0,1,n)**.7)
        for x,rev,layer,duck in s.st.values():
            if layer not in layers: continue
            x=x[:T]; y=np.zeros((T,2)); y[:len(x)]=x
            if duck: y*= (1-duck+duck*env)[:,None]
            dry+=y; wet+=y*rev
        n=int(room*SR); r=np.random.default_rng(3); ir=r.normal(size=(n,2))*np.exp(-np.arange(n)/SR*6.9/room)[:,None]
        pre=int(.018*SR); ir[:pre]=0; ir=sosfilt(butter(2,[220,bright],"band",fs=SR,output="sos"),ir,axis=0); ir/=np.sqrt((ir**2).sum(0))
        wet=np.stack([fftconvolve(wet[:,c],ir[:,c])[:T] for c in(0,1)],1)
        out=dry+wet; loop=out[:s.L].copy(); tail=out[s.L:]; loop[:len(tail)]+=tail[:s.L]   # 尾音接回開頭，循環沒有斷點
        return loop
def finish(x,drive=1.0,lufs=-16,ref=None):
    """低頻收掉、輕壓縮、限幅。整段當成循環處理，避免接縫。"""
    n=len(x); y=np.concatenate([x,x,x]); y=sosfiltfilt(butter(2,38,"high",fs=SR,output="sos"),y,axis=0)
    y=y+.75*sosfiltfilt(butter(1,2600,"high",fs=SR,output="sos"),y,axis=0)-.22*sosfiltfilt(butter(1,110,"low",fs=SR,output="sos"),y,axis=0)  # 手機喇叭：高音亮一點，低音收一點
    e=np.sqrt(sosfiltfilt(butter(1,6,"low",fs=SR,output="sos"),(y**2).mean(1)).clip(1e-9)); th=np.sqrt((y**2).mean())*1.1
    y*=(np.where(e>th,(e/th)**(-.4),1))[:,None]; y=y[n:2*n]
    k=10**((lufs-loud(y))/20) if ref is None else ref; y=y*k; y=np.tanh(y*1.05)/1.05 if drive else y
    return y,k
def loud(x):
    wavfile.write(TMP+"l.wav",SR,x.astype(np.float32)); r=subprocess.run(["ffmpeg","-hide_banner","-i",TMP+"l.wav","-af","ebur128","-f","null","-"],capture_output=True,text=True).stderr
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS",r)[-1])
# ---- 自己合成的電子音色 ----
def osc(f,n,cut0,cut1,tc,det=(0,),shape="saw",res=0):
    t=np.arange(n)/SR; fc=cut1+(cut0-cut1)*np.exp(-t/tc); y=np.zeros((n,2)); 
    for i,c in enumerate(det):
        ff=f*2**(c/1200); ph=rng.random()*6.28*(len(det)>1); o=np.zeros(n)
        for k in range(1,int(min(9000,max(cut0,cut1)*2.2)/ff)+1):
            if shape=="sq" and k%2==0: continue
            r=k*ff/fc; o+=np.sin(2*np.pi*k*ff*t+ph*k)/k/np.sqrt(1+r**4)*(1+res*np.exp(-((r-1)*4)**2))
        p=0 if len(det)==1 else (i/(len(det)-1)*2-1)*.7; y+=o[:,None]*np.array([min(1,1-p),min(1,1+p)])
    return y/len(det)**.5
def synth(song,notes,cut0=4000,cut1=900,tc=.12,det=(0,),shape="saw",a=.004,rel=.08,dec=0,res=0,vib=0):
    out=np.zeros((song.L+SR*5,2));cache={}
    for t,d,n,v in notes:
        ln=int((song.sec(t+d)-song.sec(t)+rel)*SR);key=(n,ln)
        if key not in cache:
            y=osc(440*2**((n-69)/12),ln,cut0,cut1,tc,det,shape,res); e=np.minimum(1,np.arange(ln)/SR/a); r=int(rel*SR); e[-r:]*=np.linspace(1,0,r)**1.5
            if dec: e*=np.exp(-np.arange(ln)/SR/dec)
            cache[key]=y*e[:,None]
        i=int(song.sec(t)*SR); y=cache[key]*(v/100)**1.4; j=min(len(out),i+ln); out[i:j]+=y[:j-i]
    return out
def hits(song,notes,kind):
    out=np.zeros(song.L+SR*5);r=np.random.default_rng(5)
    def mk(n):
        t=np.arange(n)/SR; return t
    if kind=="kick": t=mk(int(.32*SR)); f=48+130*np.exp(-t/.022); s=np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t/.11)+.25*r.normal(size=len(t))*np.exp(-t/.003); s=np.tanh(s*1.8)
    if kind=="snare": t=mk(int(.26*SR)); s=.55*np.sin(2*np.pi*(185+60*np.exp(-t/.01))*t)*np.exp(-t/.06)+sosfilt(butter(2,1500,"high",fs=SR,output="sos"),r.normal(size=len(t)))*np.exp(-t/.075)*.6
    if kind=="clap": t=mk(int(.25*SR)); e=sum(np.where(t>=d,np.exp(-(t-d)/(.008 if d<.03 else .07)),0) for d in(0,.011,.022,.033)); s=sosfilt(butter(2,[900,5200],"band",fs=SR,output="sos"),r.normal(size=len(t)))*e
    if kind=="hat": t=mk(int(.07*SR)); s=sosfilt(butter(4,7000,"high",fs=SR,output="sos"),r.normal(size=len(t)))*np.exp(-t/.016)
    if kind=="open": t=mk(int(.28*SR)); s=sosfilt(butter(4,6000,"high",fs=SR,output="sos"),r.normal(size=len(t)))*np.exp(-t/.09)
    if kind=="crash": t=mk(int(1.8*SR)); s=sosfilt(butter(2,3500,"high",fs=SR,output="sos"),r.normal(size=len(t)))*np.exp(-t/.5)
    for tt,d,n,v in notes:
        i=int(song.sec(tt)*SR);j=min(len(out),i+len(s));out[i:j]+=s[:j-i]*(v/100)**1.5
    return out
