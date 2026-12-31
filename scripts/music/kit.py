"""作曲與混音工具：音符寫成文字，每個聲部用兩套音色（FluidR3、MuseScore General，都是 MIT 授權）疊好幾層。"""
import re, subprocess, os, numpy as np, mido
from concurrent.futures import ThreadPoolExecutor
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, sosfiltfilt, fftconvolve
SR=44100; SF=dict(f="/usr/share/sounds/sf2/FluidR3_GM.sf2",m="/usr/share/sounds/sf2/MuseScore_General_Full.sf2"); TMP=__import__("tempfile").mkdtemp()+"/"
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
def drum(pat,note,bars,v=90,step=.25,beats=4,t=0):
    """'x...o...' x 重 o 輕 X 最重"""
    out=[];pat=pat.replace(" ","");n=len(pat)
    for i in range(int(bars*beats/step)):
        c=pat[i%n]
        if c!=".": out.append((t+i*step,.2,note,{"X":min(127,v+22),"x":v,"o":int(v*.62),"g":int(v*.38)}[c]))
    return out
class Song:
    def __init__(s,bpm,beats,swing=0,key=0,skip=""): s.key=key;s.skip=skip.split();s.bpm=bpm;s.beats=beats;s.swing=swing;s.spb=60/bpm;s.L=int(round(beats*s.spb*SR));s.st={};s.jobs=[];s.rng=np.random.default_rng(7)
    def sec(s,b):
        f=b%1
        if s.swing: f=f*(.5+s.swing)/.5 if f<=.5 else (.5+s.swing)+(f-.5)*(.5-s.swing)/.5
        return (int(b//1)+f)*s.spb
    def lay(s,name,notes,prog,gain=0,pan=0,w=.35,n=2,fonts="mf",rev=.25,det=7,hum=.012,early=0,dyn=None,hp=130,lp=0,drums=False,layer="base",cc=None):
        """n 層：不同音色、微微走音、時間錯開，左右攤開 w。key 是整首升降幾個半音，skip 是不要的聲部"""
        if name in s.skip: return
        if not drums: notes=[(t,d,p+s.key,v) for t,d,p,v in notes]
        s.jobs.append((name,list(notes),prog,gain,pan,w,n,fonts,rev,det,hum,early,dyn,hp,lp,drums,layer,cc,int(s.rng.integers(1<<30))))
    def one(s,job):
        name,notes,prog,gain,pan,w,n,fonts,rev,det,hum,early,dyn,hp,lp,drums,layer,cc,seed=job; r=np.random.default_rng(seed); tot=np.zeros((s.L+SR*5,2))
        for i in range(n):
            ch=9 if drums else 0; mf=mido.MidiFile(ticks_per_beat=960);tr=mido.MidiTrack();mf.tracks.append(tr);ev=[]
            c=0 if n==1 else (i/(n-1)*2-1)
            for t,d,p,v in notes:
                a=max(0,s.sec(t%s.beats)-early+r.normal(0,hum)+(i*.004)); b=a+max(.04,s.sec(t+d)-s.sec(t)); v=int(np.clip(v+r.normal(0,5),1,127))
                ev+=[(a,1,mido.Message("note_on",channel=ch,note=int(p),velocity=v)),(b,0,mido.Message("note_off",channel=ch,note=int(p)))]
            for k,x in (cc or {}).items(): tr.append(mido.Message("control_change",channel=ch,control=k,value=x))
            tr.append(mido.Message("program_change",channel=ch,program=prog))
            if not drums: tr.append(mido.Message("pitchwheel",channel=ch,pitch=int(c*det/200*8191)))
            last=0
            for a,_,m in sorted(ev,key=lambda e:(e[0],e[1])): tk=int(a*1920);m.time=tk-last;last=tk;tr.append(m)
            f=f"{TMP}{name}_{i}"; mf.save(f+".mid"); sf=SF[fonts[i%len(fonts)]]
            subprocess.run(["fluidsynth","-ni","-q","-r",str(SR),"-g","0.6","-R","0","-C","0","-o","synth.dynamic-sample-loading=1","-O","s16","-T","wav","-F",f+".wav",sf,f+".mid"],check=True,capture_output=True)
            x=wavfile.read(f+".wav")[1].astype(float)/32768; os.remove(f+".wav"); x=x[:len(tot)]; e=np.sqrt((x**2).mean())+1e-9; p=pan+c*w
            tot[:len(x)]+=x/e*np.array([min(1,1-p),min(1,1+p)])
        if dyn:
            t=np.arange(len(tot))/SR; tot*=(10**(np.interp(t,[s.sec(b) for b,_ in dyn],[g for _,g in dyn])/20))[:,None]
        return name,tot,gain,rev,layer,hp,lp
    def cook(s):
        with ThreadPoolExecutor(4) as ex:
            for name,x,gain,rev,layer,hp,lp in ex.map(s.one,s.jobs): s.put(name,x,gain,0,rev,layer,hp,lp)
    def put(s,name,x,gain=0,pan=0,rev=.2,layer="base",hp=0,lp=0,duck=0,norm=True):
        if x.ndim==1: x=np.stack([x,x],1)
        if hp: x=sosfilt(butter(2,hp,"high",fs=SR,output="sos"),x,axis=0)
        if lp: x=sosfilt(butter(2,lp,"low",fs=SR,output="sos"),x,axis=0)
        if norm:  # 每軌先拉到一樣響，gain 就是真正的相對音量
            fr=x[:len(x)//2205*2205].reshape(-1,2205,2); e=np.sqrt((fr**2).mean((1,2))); e=e[e>e.max()*.1]; x=x*(.1/np.sqrt((e**2).mean()))
        g=10**(gain/20); x=x*g*np.array([min(1,1-pan),min(1,1+pan)]); s.st[name]=(x,rev,layer,duck)
def hall(s,layers=("base",),rt=2.3,wet=1.0):
    T=s.L+SR*5; dry=np.zeros((T,2)); snd=np.zeros((T,2))
    for x,rev,layer,_ in s.st.values():
        if layer in layers: x=x[:T]; dry[:len(x)]+=x; snd[:len(x)]+=x*rev
    r=np.random.default_rng(4); n=int(rt*SR); t=np.arange(n)/SR; ir=np.zeros((n,2))
    for lo_,hi,k in((180,900,1.0),(900,3500,.8),(3500,9000,.45)):   # 高音先散掉，像真的大廳
        ir+=sosfilt(butter(2,[lo_,hi],"band",fs=SR,output="sos"),r.normal(size=(n,2)),axis=0)*np.exp(-t*6.9/(rt*k))[:,None]
    ir[:int(.022*SR)]=0
    for k in range(9):   # 早期反射：左右不同時間
        for c in(0,1): ir[int((.007+.006*k+.003*r.random())*SR),c]+=6*(.8**k)*r.choice([-1,1])
    ir/=np.sqrt((ir**2).sum(0)); w=np.stack([fftconvolve(snd[:,c],ir[:,c])[:T] for c in(0,1)],1)
    out=dry+w*wet; loop=out[:s.L].copy(); loop[:T-s.L]+=out[s.L:]; return loop
def master(x,lufs):
    n=len(x); y=np.concatenate([x[-SR*2:],x,x[:SR*2]]); f=lambda k,ft,ty:sosfiltfilt(butter(k,ft,ty,fs=SR,output="sos"),y,axis=0)
    y=f(2,34,"high"); y=y+.6*f(1,3500,"high")+.5*f(1,7000,"high")+.25*sosfiltfilt(butter(1,[90,220],"band",fs=SR,output="sos"),y,axis=0)-.18*sosfiltfilt(butter(1,[280,520],"band",fs=SR,output="sos"),y,axis=0)
    y/=np.sqrt((y**2).mean())/.12; y=.75*y+.25*np.tanh(y*3)/2.2      # 併聯飽和：小聲的細節浮上來
    e=np.sqrt(sosfiltfilt(butter(1,5,"low",fs=SR,output="sos"),(y**2).mean(1)).clip(1e-9)); y*=(np.where(e>.11,(e/.11)**(-.45),1))[:,None]
    for _ in range(2): y*=10**((lufs-loud(y[SR*2:-SR*2]))/20); y=np.where(abs(y)>.7,np.sign(y)*(.7+.28*np.tanh((abs(y)-.7)/.28)),y)
    return y[SR*2:SR*2+n]
def loud(x):
    wavfile.write(TMP+"l.wav",SR,x.astype(np.float32)); r=subprocess.run(["ffmpeg","-hide_banner","-i",TMP+"l.wav","-af","ebur128","-f","null","-"],capture_output=True,text=True).stderr
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS",r)[-1])
