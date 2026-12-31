"""喵上王者的背景音樂（V2.54）。整首都由 Claude 編曲，業主 2026-12-31 選了「冒險繪本」當主題曲，
又嫌第一版太單薄，選了這個大編制版。每個畫面都用同一段旋律，換速度、樂器和調性。改曲子就改這裡，再執行：

    apt install fluidsynth fluid-soundfont-gm musescore-general-soundfont-lossless ffmpeg   # 音色都是 MIT 授權
    pip install numpy scipy mido
    python scripts/music/build.py [曲名 ...]           # 寫進 public/audio/music/

不加曲名就全部重做，約半小時。"""
import sys, os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
def pads(vo,v=60,leg=1.0): return [(t,d*leg,p,v) for t,d,x in vo for p in x]
def arp(vo,order,step=.5,v=70,leg=.9,up=0):
    out=[]
    for t,d,x in vo:
        for i in range(int(d/step)): 
            k=order[i%len(order)]; out.append((t+i*step,step*leg,x[k%len(x)]+12*(k//len(x))+up,v+(8 if i%4==0 else 0)))
    return out
B_C="D | A/C# | Bm7 | F#m | G | D/F# | Em7 | A | Bm | G | D | A | Bm | G | A | D"
B_M="""A5/1.5 F#5/.5 D5/1 F#5/1 | A5/1.5 E5/.5 C#5/1 E5/1 | B5/1.5 F#5/.5 D5/1 B5/1 | A5/3 C#5/.5 F#5/.5
G5/1 B5/1 D6/1.5 B5/.5 | A5/1 F#5/1 D5/2 | E5/1 G5/1 B5/1 G5/1 | A5/3 r/1
D6/1 C#6/.5 B5/.5 F#5/2 | B5/1 A5/.5 G5/.5 D5/2 | F#5/.5 G5/.5 A5/1 D6/1 A5/1 | C#6/3 r/1
D6/1 C#6/.5 D6/.5 F#6/2 | D6/1 B5/.5 D6/.5 G6/2 | E6/1 C#6/1 A5/1 C#6/1 | D6/3 r/1"""
B_Cm="Dm | A/C# | Bb | F | Gm | Dm/F | Em7b5 | A | Bb | Gm | Dm | A | Bb | Gm | A | Dm"
B_Mm="""A5/1.5 F5/.5 D5/1 F5/1 | A5/1.5 E5/.5 C#5/1 E5/1 | Bb5/1.5 F5/.5 D5/1 Bb5/1 | A5/3 C5/.5 F5/.5
G5/1 Bb5/1 D6/1.5 Bb5/.5 | A5/1 F5/1 D5/2 | E5/1 G5/1 Bb5/1 G5/1 | A5/3 r/1
D6/1 C6/.5 Bb5/.5 F5/2 | Bb5/1 A5/.5 G5/.5 D5/2 | F5/.5 G5/.5 A5/1 D6/1 A5/1 | C#6/3 r/1
D6/1 C6/.5 D6/.5 F6/2 | D6/1 Bb5/.5 D6/.5 G6/2 | E6/1 C#6/1 A5/1 C#6/1 | D6/3 r/1"""
def lo(r,m=33): return r+12*(r<m)
def third(M,P):  # 旋律下方配一個和弦音
    out=[]
    for t,d,p,v in M:
        c=next(x for a,b,x in P if a<=t%64<a+b); q=[p-k for k in range(3,10) if (p-k)%12 in c.pcs]
        if q: out.append((t,d,q[0],v-14))
    return out
SC=[0,2,4,5,7,9,11]
HM=[0,2,3,5,7,8,11]
def run(to,end,n=7,key=2,v=84,step=.25/2,scale=SC):
    """往上跑的音階，最後落到 to"""
    sc=[p for p in range(24,110) if (p-key)%12 in scale]; j=min(range(len(sc)),key=lambda i:abs(sc[i]-midi(to)))
    return [(end-(k+1)*step,step*1.1,sc[j-k-1],v-k*4) for k in range(n)]
CT="""F#4/2 D4/2 | E4/2 C#4/2 | D4/2 F#4/2 | C#4/3 A3/1 | B3/2 D4/2 | F#4/2 A4/2 | G4/2 E4/2 | C#4/1 D4/1 E4/1 G4/1
F#4/3 D4/1 | D4/2 G4/2 | A4/2 F#4/2 | E4/1 F#4/1 G4/1 E4/1 | F#4/2 B4/2 | B4/1 A4/1 G4/2 | E4/2 G4/2 | F#4/1 A4/1 D5/2"""
CTm="""F4/2 D4/2 | E4/2 C#4/2 | D4/2 F4/2 | C4/3 A3/1 | Bb3/2 D4/2 | F4/2 A4/2 | G4/2 E4/2 | C#4/1 D4/1 E4/1 G4/1
F4/3 D4/1 | D4/2 G4/2 | A4/2 F4/2 | E4/1 F4/1 G4/1 E4/1 | F4/2 Bb4/2 | Bb4/1.5 A4/.5 G4/2 | E4/2 G4/2 | F4/1 A4/1 D5/2"""
def sh(n,by): return [(t+by,d,p,v) for t,d,p,v in n]
def tr(n,k,dv=0): return [(t,d,p+k,v+dv) for t,d,p,v in n]
def seg(n,a,b): return [x for x in n if a<=x[0]<b]
def tune(chords,melody,counter,center,times=2,v=92,leg=1.03):
    """16 小節的和弦、和聲排法、旋律、對旋律、三度，重複 times 遍"""
    P=prog(" | ".join([chords]*times)); two=lambda text,v: [x for k in range(times) for x in sh(line(text.replace("\n"," | "),0,v,0,leg),64*k)]
    M=two(melody,v); return P,voicings(P,center,3,False),M,two(counter,v-8),third(M,P)
def theme():
    """第一遍木管帶旋律，慢慢加厚；第二遍弦樂和銅管齊奏。"""
    s=Song(110,128); P,V,M,C,H=tune(B_C,B_M,CT,59)
    full=seg(M,64,128)
    # 主旋律：第一遍木管帶，第二遍弦樂和銅管齊奏
    s.lay("fl",seg(M,0,32)+seg(M,96,128),73,-6,.15,.15,2,rev=.4); s.lay("ob",seg(M,0,32),68,-12,-.1,.1,2,rev=.4); s.lay("cl",tr(seg(H,0,32),0),71,-13,.25,.1,2,rev=.4)
    s.lay("v1",seg(M,32,128),48,-3.5,-.35,.3,4,early=.03,rev=.35); s.lay("v1b",seg(M,32,128),40,-13,-.3,.3,2,rev=.4,early=.02); s.lay("v1o",tr(seg(M,32,64)+full,-12),48,-7,-.2,.3,2,early=.03,rev=.35); s.lay("v2",seg(H,32,128),49,-8,-.1,.35,2,early=.03,rev=.35)
    s.lay("tp",tr(full,-12,8)+seg(tr(H,-12),96,128),56,-9,.25,.2,2,rev=.4); s.lay("hn",tr(seg(C,32,64)+seg(C,64,128),0,6),60,-7,-.25,.25,4,rev=.5)
    s.lay("vc",tr(C,-12,4),42,-8,.35,.2,2,early=.02,rev=.35,hp=80); s.lay("glk",seg([x for x in M if x[0]%1==0],32,128),9,-21,.3,.1,1,"m",rev=.6); s.lay("cel",seg(M,0,32),8,-19,.2,.1,1,"m",rev=.6)
    # 跑句
    R=[x for b,to in((16,"G5"),(32,"D6"),(48,"D6"),(64,"A5"),(80,"G5"),(96,"D6"),(112,"D6"),(127.99,"A5")) for x in run(to,b)]
    s.lay("runw",R,73,-13,.2,.2,2,rev=.45,hum=.004); s.lay("runs",[x for x in R if x[0]>30],48,-13,-.3,.3,2,rev=.4,hum=.004,early=.03); s.lay("runh",[(t,.8,p,v) for t,d,p,v in R],46,-14,.4,.1,2,rev=.5,hum=.003)
    # 和聲與節奏
    s.lay("pad",pads(V,64,1.04)+[(t,d*1.04,near(c.bass,48),62) for t,d,c in P],48,-9,0,.6,4,rev=.45,early=.04,dyn=[(0,-5),(30,-3),(34,0),(62,0),(66,1),(128,1)]); s.lay("choir",[(t,d*1.03,p+(12 if p<58 else 0),70) for t,d,x in V if t>=64 for p in x],52,-13,0,.6,2,rev=.6)
    s.lay("spic",seg(arp(V,[0,2,1,2,0,2,1,2],.5,84,.4,0),32,128),48,-12,.2,.4,2,rev=.3,early=.01); s.lay("harp",arp(V,[0,1,2,3,4,5,4,3],.5,62,1.5,12),46,-14,.4,.15,2,rev=.45)
    st=[(t+k+j*.012,l,p,v) for t,d,x in V for k,l,v in((0,.9,86),(1,.45,70),(1.5,.45,78),(2.5,.45,74),(3,.45,82),(3.5,.4,68)) if k<d for j,p in enumerate(sorted(x+[x[0]+12]))]
    s.lay("gtL",st,25,-12,-.75,.1,2,rev=.12,det=5); s.lay("gtR",st,25,-12,.75,.1,2,"fm",rev=.12,det=5); s.lay("pno",[(t+k,1.6,p,74) for t,d,x in V for k in(0,2) if k<d for p in x+[x[0]+12]],0,-14,-.1,.2,2,rev=.3)
    s.lay("tb",[(t+k,l,p-12,96) for t,d,x in V if t>=64 for k,l in((0,1.4),(1.5,.4),(2,1.8)) if k<d for p in x],57,-12,.3,.25,2,rev=.4,hp=90)
    bs=[(t+k,l,lo(near(c.bass if k!=3.5 else c.pcs[2],38)),v) for t,d,c in P for k,l,v in((0,1.4,100),(1.5,.45,84),(2,1.3,94),(3.5,.45,82)) if k<d]
    s.lay("bg",seg(bs,16,128),33,-4,0,0,1,"m",rev=.03,hp=35); s.lay("cb",[(t,d*1.02,lo(near(c.bass,38)),84) for t,d,c in P],43,-7,.2,.1,2,rev=.2,hp=35,early=.03); s.lay("pz",[(t+k,.5,near(c.bass,43),90) for t,d,c in P for k in(0,2) if k<d],45,-10,.1,.2,2,rev=.3)
    # 打擊
    K=seg(drum("X.....x.x.......",36,32,92),32,128); S=seg(drum("....X..g.g..X..g",38,32,88),32,128); Hh=seg(drum("x.o.x.o.x.o.x.oo",42,32,58),32,128)
    s.lay("kick",K,16,-5,0,0,1,"m",rev=.05,hp=32,drums=True); s.lay("sn",S,8,-8,.05,.05,2,rev=.25,drums=True); s.lay("hh",Hh,0,-15,.3,.05,1,"m",rev=.1,drums=True)
    fill=[(b-1+i*.25,.2,n,96+i*6) for b in(32,64,96,128) for i,n in enumerate((50,47,45,41))]; s.lay("tom",[x for x in fill],8,-9,0,.3,2,rev=.3,drums=True,hp=60)
    s.lay("cr",[(b,3,49,100) for b in(32,64,96)]+[(b,3,57,86) for b in(48,80,112)],8,-10,-.2,.3,2,rev=.4,drums=True,hp=300); s.lay("tam",drum("x.o.x.o.x.o.x.o.",54,32,56),0,-16,-.35,.1,1,"m",rev=.25,drums=True); s.lay("tri",[(t,1,81,64) for t in range(0,32,4)],0,-24,.4,0,1,"m",rev=.5,drums=True)
    s.lay("timp",[(t,.9,near(c.root,41),98) for t,d,c in P if t>=32 and t%4==0]+[(b-2+i*.125,.14,45,54+i*3.4) for b in(32,64,96) for i in range(16)],47,-9,.1,.1,2,rev=.4,hp=40)
    sw=[(b-2+i*.0625,.1,49,int(14+i*1.9)) for b in(32,64,96) for i in range(32)]; s.lay("swell",sw,48,-14,.1,.4,1,"m",rev=.5,drums=True,hp=400,hum=.004)
    return s,dict(rt=2.3)
def cat():
    """溫柔慢版：音樂盒帶旋律，後半加長笛和弦樂。"""
    s=Song(74,64); P,V,M,C,H=tune(B_C,B_M,CT,57,1,74,1.1)
    s.lay("box",M,10,-6,.12,.15,2,rev=.5); s.lay("cel",tr(M,-12),8,-13,-.1,.2,2,rev=.5); s.lay("fl",tr(seg(M,32,64),-12),73,-8,-.15,.15,2,rev=.5); s.lay("cl",tr(seg(H,32,64),-12),71,-12,.25,.15,2,rev=.5)
    ng=arp(V,[0,1,2,3,2,3,1,2],.5,66,1.8); s.lay("gL",ng,24,-8,-.6,.1,2,rev=.25); s.lay("gR",arp(V,[2,0,1,2,3,1,2,0],.5,58,1.8),24,-10,.6,.1,2,"fm",rev=.25); s.lay("harp",arp(V,[0,2,4,5],1,54,1.8,12),46,-16,.4,.15,2,rev=.55)
    s.lay("pno",[(t+k,1.9,p,56) for t,d,x in V for k in(0,2) if k<d for p in x],0,-15,-.1,.25,2,rev=.4,lp=3500)
    s.lay("pad",pads(V,54,1.05)+[(t,d*1.05,near(c.bass,48),56) for t,d,c in P],49,-11,0,.6,4,rev=.5,early=.05,dyn=[(0,-4),(28,-3),(34,0),(64,0)]); s.lay("ooh",pads([x for x in V if x[0]>=32],56,1.04),53,-18,0,.5,2,rev=.6)
    s.lay("vc",seg(C,32,64),42,-12,.3,.2,2,rev=.45,early=.03,hp=80); s.lay("hn",seg(C,0,32),60,-19,-.3,.2,2,rev=.6)
    s.lay("bg",[(t+k,l,lo(near(c.bass,38)),v) for t,d,c in P for k,l,v in((0,2.3,80),(2.5,1.3,62))],32,-6,0,0,1,"m",rev=.06,hp=35); s.lay("cb",[(t,d*1.02,lo(near(c.bass,38)),60) for t,d,c in P],43,-13,.15,.1,2,rev=.3,hp=35,early=.04)
    s.lay("shk",drum("x.o.x.o.x.o.x.o.",70,16,44),0,-22,.3,.1,1,"m",rev=.25,drums=True); s.lay("tri",[(t,1,81,54) for t in range(0,64,8)],0,-25,-.4,0,1,"m",rev=.6,drums=True); s.lay("brs",seg(drum("....x.......x...",38,16,54),32,64),40,-21,0,.1,1,"m",rev=.3,drums=True)
    return s,dict(rt=2.6)
def battle():
    """答題時的曲子：旋律只留片段，一句有、一句空，才不會搶走看題目的注意力。第二遍換弦樂和法國號。"""
    s=Song(126,128); P,V,M,C,H=tune(B_C,B_M,CT,59,2,84,1.0); on=lambda *w: [x for a,b in w for x in seg(M,a,b)]
    s.lay("mar",on((0,8),(16,24)),12,-7,.1,.2,2,rev=.4); s.lay("pzm",on((0,8),(16,24),(80,88)),45,-10,-.1,.25,2,rev=.4); s.lay("fl",tr(on((32,40),(48,56)),-12),73,-10,-.1,.15,2,rev=.45)
    s.lay("hn",tr(on((40,48),(56,64),(104,112),(120,128)),-12),60,-10,-.25,.25,4,rev=.5); s.lay("v1",tr(on((64,72),(80,88),(96,104),(112,120)),-12),48,-7,-.3,.3,4,rev=.4,early=.03); s.lay("v2",tr([x for a in(64,80,96,112) for x in seg(H,a,a+8)],-12),49,-12,-.1,.35,2,rev=.4,early=.03)
    s.lay("cc",seg(C,72,80)+seg(C,88,96)+seg(C,104,112)+seg(C,8,16)+seg(C,24,32),42,-12,.35,.2,2,rev=.4,hp=80,early=.02)
    s.lay("spic",arp(V,[0,1,2,1,0,1,2,1],.5,82,.42),48,-10,-.25,.4,4,rev=.3,early=.01); s.lay("pz",arp(V,[0,2,1,2],.5,74,.45,12),45,-15,.35,.2,2,rev=.35)
    s.lay("low",[(t+k*.5,.32,near(c.bass,45)+(12 if k in(3,6) else 0),92 if k in(0,3,6) else 64) for t,d,c in P for k in range(int(d*2))],42,-8,.25,.2,2,rev=.25,hp=70,early=.01)
    ch=[(t+k+j*.008,.38,p,78 if k%2 else 62) for t,d,x in V for k in(.5,1.5,2.5,3.5) if k<d for j,p in enumerate(x)]; s.lay("gL",ch,25,-14,-.75,.1,2,rev=.12,det=5); s.lay("gR",ch,25,-14,.75,.1,2,"fm",rev=.12,det=5)
    s.lay("pad",pads(V,58,1.04)+[(t,d*1.04,near(c.bass,48),58) for t,d,c in P],48,-11,0,.6,4,rev=.45,early=.04,dyn=[(0,-4),(30,-3),(34,-1),(62,-1),(66,0),(128,0)]); s.lay("choir",pads([x for x in V if x[0]>=96],60,1.03),52,-17,0,.6,2,rev=.6)
    s.lay("bg",[(t+k,.75,lo(near(c.bass,38)),90) for t,d,c in P for k in(0,1.5,3) if k<d],33,-4,0,0,1,"m",rev=.03,hp=35); s.lay("cb",[(t,d,lo(near(c.bass,38)),76) for t,d,c in P],43,-9,.2,.1,2,rev=.2,hp=35,early=.03)
    s.lay("kick",drum("X.....x.x.......",36,32,86),16,-6,0,0,1,"m",rev=.05,hp=32,drums=True); s.lay("sn",seg(drum("....x.......x..g",38,32,72),32,128),8,-13,.05,.05,2,rev=.25,drums=True); s.lay("rim",drum("....x.......x...",37,8,70),0,-15,.1,.1,1,"m",rev=.25,drums=True); s.lay("tam",drum("x.o.x.o.x.o.x.o.",54,32,48),0,-17,.35,.1,1,"m",rev=.2,drums=True); s.lay("hh",seg(drum("x.o.x.o.x.o.x.o.",42,32,50),64,128),0,-18,-.3,.05,1,"m",rev=.1,drums=True)
    s.lay("timp",[(t,.9,near(c.root,41),88) for t,d,c in P if t>=32 and t%8==0]+[(b-2+i*.125,.14,45,48+i*3) for b in(64,128) for i in range(16)],47,-11,.1,.1,2,rev=.4,hp=40); s.lay("cr",[(b,3,49,84) for b in(0,32,64,96)],8,-14,-.2,.3,2,rev=.4,drums=True,hp=300)
    return s,dict(rt=1.9)
def brawl():
    """單字亂鬥的 60 秒：最快、最吵鬧的一版。"""
    s=Song(156,64); P,V,M,C,H=tune(B_C,B_M,CT,59,1,94,.85)
    s.lay("xyl",M,13,-8,.15,.15,2,rev=.3); s.lay("mar",tr(M,-12),12,-12,-.15,.2,2,rev=.3); s.lay("v1",M,48,-6,-.3,.3,4,rev=.35,early=.02); s.lay("fid",tr(seg(M,32,64),-12),40,-9,-.2,.25,2,rev=.35)
    s.lay("tp",tr(seg(M,32,64),-12,8),56,-8,.25,.2,2,rev=.4); s.lay("tp2",tr(seg(H,32,64),-12),56,-13,.35,.2,2,rev=.4); s.lay("hn",tr(C,0,6),60,-9,-.25,.25,4,rev=.45); s.lay("run",[x for b,to in((16,"G5"),(32,"D6"),(48,"D6"),(63.99,"A5")) for x in run(to,b,7,2,88,.25)],73,-11,.2,.2,2,rev=.4,hum=.004)
    s.lay("ban",arp(V,[0,2,1,2,3,2,1,2],.5,84,.8),105,-12,-.4,.15,2,rev=.15); ch=[(t+k,.28,p,90) for t,d,x in V for k in(1,3) if k<d for p in x]; s.lay("gL",ch,25,-12,-.75,.1,2,rev=.12,det=5); s.lay("gR",ch,25,-12,.75,.1,2,"fm",rev=.12,det=5)
    s.lay("spic",arp(V,[0,1,2,1],.5,84,.4),48,-12,.25,.4,2,rev=.3,early=.01); s.lay("tb",[(t+k,l,p-12,98) for t,d,x in V for k,l in((0,.45),(1.5,.4),(3,.45)) if k<d for p in x],57,-10,.3,.25,2,rev=.35,hp=90); s.lay("pad",pads(V,62,1.03),48,-14,0,.6,4,rev=.4,early=.03)
    s.lay("bg",[(t+k,.7,lo(near(c.bass if k in(0,1) else c.pcs[2],38)),96) for t,d,c in P for k in range(int(d))],33,-4,0,0,1,"m",rev=.03,hp=35); s.lay("tuba",[(t+k,.5,lo(near(c.bass if k==0 else c.pcs[2],38)),92) for t,d,c in P for k in(0,2) if k<d],58,-10,-.1,.1,2,rev=.2,hp=40)
    s.lay("kick",drum("X.......X.x.....",36,16,98),16,-4,0,0,1,"m",rev=.05,hp=32,drums=True); s.lay("sn",drum("....X..g....X..o",38,16,92)+drum("."*120+"xxxxXXXX",38,16,84),8,-7,.05,.05,2,rev=.2,drums=True); s.lay("hh",drum("x.x.x.x.x.x.x.xx",42,16,62),0,-14,.3,.05,1,"m",rev=.1,drums=True); s.lay("wood",drum("..x..x....x..x.x",76,16,60),0,-19,-.35,.1,1,"m",rev=.2,drums=True)
    s.lay("tom",[(b-1+i*.25,.2,n,100+i*6) for b in(16,32,48,64) for i,n in enumerate((50,47,45,41))],8,-9,0,.3,2,rev=.3,drums=True,hp=60); s.lay("cr",[(b,2,49,100) for b in(0,16,32,48)],8,-11,-.2,.3,2,rev=.35,drums=True,hp=300)
    return s,dict(rt=1.5)
def kingbase(s,P,V,C):
    """魔王曲共用的底：低音弦樂、斷奏、定音鼓、太鼓、合唱，暴走時加銅管全開和鼓組。"""
    acc=(0,3,6)
    low=[(t+k*.5,.34,near(c.bass,45)-(12 if k in acc else 0),106 if k in acc else 76) for t,d,c in P for k in range(8)]; s.lay("low",low,43,-7,-.2,.2,2,rev=.25,hp=36); s.lay("lowc",tr(low,12),42,-9,.25,.25,2,rev=.25,hp=70)
    s.lay("spic",[(t+k*.5,.3,V[i][2][[0,1,2,0,1,2,0,1][k]],94 if k in acc else 64) for i,(t,d,c) in enumerate(P) for k in range(8)],48,-9,.2,.4,4,rev=.3,early=.01)
    s.lay("bg",[(t+k,.9,near(c.bass,36),94) for t,d,c in P for k in(0,1.5,3)],33,-6,0,0,1,"m",rev=.04,hp=32); s.lay("pad",pads(V,70,1.04)+[(t,d*1.04,near(c.bass,48),66) for t,d,c in P],48,-12,0,.6,4,rev=.45,early=.04)
    s.lay("hnc",tr(C,0,8),60,-8,-.25,.25,4,rev=.5); s.lay("timp",[(t+k,.5,near(c.root,41),98 if k==0 else 74) for t,d,c in P for k in(0,1.5,3)],47,-8,.05,.1,2,rev=.35,hp=36); s.lay("tk",drum("X.........x.x...",41,16,96),48,-9,0,.3,2,rev=.4,drums=True,hp=36); s.lay("tick",drum("x.o.x.o.x.o.x.o.",42,16,58),0,-20,.3,.1,1,"m",rev=.15,drums=True)
    s.lay("cr",[(b,3,49,96) for b in(0,32)],8,-12,-.2,.3,2,rev=.45,drums=True,hp=300); s.lay("sw",[(62+i*.0625,.1,49,int(14+i*1.9)) for i in range(32)],48,-14,.1,.4,1,"m",rev=.5,drums=True,hp=400,hum=.004)
def kingrage(s,P,V,M,H,q=0):   # q：銅管主旋律小聲幾 dB，讓魔王自己的樂器出頭
    R=dict(layer="rage"); acc=[(t+k,.42,q-12,112) for t,d,x in V for k in(0,1.5,3) for q in x]
    s.lay("rh",tr(M,-12,16),60,-3-q,-.25,.3,4,rev=.4,**R); s.lay("rt",tr(M,0,16),56,-5-q,.2,.2,2,rev=.4,**R); s.lay("rt2",tr(H,0,16),56,-9-q,.35,.2,2,rev=.4,**R); s.lay("rb",acc,57,-6,.35,.3,4,rev=.35,hp=80,**R); s.lay("rv",tr(M,0,10),48,-6-q,-.35,.3,4,rev=.35,early=.02,**R)
    pw=[(t+k,l,q,104) for t,d,c in P for k,l in((0,1.3),(1.5,1.3),(3,.9)) for q in(near(c.bass,43),near(c.bass,43)+12)]; s.lay("eL",pw,30,-11,-.8,.05,2,rev=.12,det=6,lp=4500,**R); s.lay("eR",pw,30,-11,.8,.05,2,"fm",rev=.12,det=6,lp=4500,**R)
    s.lay("rk",drum("X..x..x.X..x..x.",36,16,104),16,-3,0,0,1,"m",rev=.05,hp=32,drums=True,**R); s.lay("rs",drum("....X.......X..o",38,16,106)+drum("."*112+"xxxxxxxxXXXXXXXX",38,16,86),16,-4,.05,.05,2,rev=.25,drums=True,**R); s.lay("rhh",drum("x.x.x.x.x.x.x.x.",42,16,68),16,-14,.3,.05,1,"m",rev=.1,drums=True,**R)
    s.lay("rcr",[(b,3,49,108) for b in range(0,64,8)],16,-10,-.2,.35,2,rev=.4,drums=True,hp=300,**R); s.lay("rtk",drum("X.....X.....X...",41,16,112),48,-6,0,.3,2,rev=.4,drums=True,hp=36,**R); s.lay("rtm",[(b-2+i*.25,.2,n,102+i*3) for b in(16,32,48,64) for i,n in enumerate((50,50,48,47,45,43,41,41))],16,-9,0,.35,2,rev=.3,drums=True,hp=60,**R)
def king():
    s=Song(150,64); P,V,M,C,H=tune(B_Cm,B_Mm,CTm,60,1,100,.98); kingbase(s,P,V,C)
    s.lay("mel",tr(M,-12),48,-3.5,-.25,.3,4,rev=.35,early=.02); s.lay("melv",tr(M,-24),42,-7,.3,.25,2,rev=.3,early=.02,hp=70); s.lay("mel8",seg(M,32,64),48,-8,-.35,.25,2,rev=.4,early=.02); s.lay("bn",tr(seg(M,0,32),-24),70,-13,.1,.2,2,rev=.35)
    s.lay("choir",pads(V,76,1.03),52,-11,0,.6,2,rev=.6); s.lay("tb",tr(seg(H,32,64),-12,6),57,-11,.3,.25,2,rev=.45)
    kingrage(s,P,V,M,H); return s,dict(rt=2.2)
def ink():
    """月王墨水魔導師：管風琴、合唱、大鍵琴都上的完整版。"""
    s=Song(140,64); P,V,M,C,H=tune(B_Cm,B_Mm,CTm,60,1,100,.98); kingbase(s,P,V,C)
    s.lay("org",tr(M,-12),19,-4,-.05,.25,2,rev=.5); s.lay("orp",tr(M,-24)+[(t,d,near(c.bass,43),90) for t,d,c in P],19,-10,.1,.3,2,rev=.5,hp=50); s.lay("mel",tr(seg(M,32,64),-12),48,-6,-.3,.3,4,rev=.4,early=.02); s.lay("melv",tr(M,-24),42,-9,.3,.25,2,rev=.35,early=.02,hp=70)
    s.lay("hps",arp(V,[0,2,1,2],.5,80,.8),6,-13,-.45,.15,2,rev=.35); s.lay("cel",arp(V,[0,1,2,3,4,5,4,3],.25,70,1.2,12),8,-17,.4,.15,2,rev=.55); s.lay("choir",pads(V,82,1.03)+[(t,d*1.03,x[0]-12,78) for t,d,x in V],52,-8,0,.6,4,rev=.65); s.lay("bell",[(t,3.5,near(c.root,62),90) for t,d,c in P if t%16==0],14,-14,.15,.1,2,rev=.7)
    kingrage(s,P,V,M,H); s.lay("rorg",pads(V,98,1.02),19,-9,0,.5,2,rev=.5,layer="rage"); s.lay("rbell",[(t,3,near(c.root,62),106) for t,d,c in P[::2]],14,-10,.1,.15,2,rev=.6,layer="rage"); return s,dict(rt=2.7)
# ---- 每隻魔王自己的曲子：同一段旋律，換主奏、節奏、速度和調 ----
def boss(bpm,key,skip="",swing=0):
    s=Song(bpm,64,swing,key,skip); P,V,M,C,H=tune(B_Cm,B_Mm,CTm,60,1,100,.98); kingbase(s,P,V,C); kingrage(s,P,V,M,H,4); return s,P,V,M,C,H
R=dict(layer="rage")
def grace(M,by=1,v=-14): return [(t-.13,.13,p+by,x+v) for t,d,p,x in M if d>=1 and t>0]   # 主音前的裝飾音
def trem(M,step=.25,v=-8): return [(t+i*step,step*.95,p,x+(v if i else 0)) for t,d,p,x in M for i in range(max(1,int(d/step+.3)))]   # 撥弦的輪音
def slime():
    """貪睡史萊姆：低音號和低音管踮著腳走，撥弦、木琴，人畜無害；醒來才整團炸開。"""
    s,P,V,M,C,H=boss(118,-2,"low lowc spic tick tk eL eR hnc bg",.1)
    s.lay("tub",tr(M,-24),58,-5,-.1,.15,2,rev=.3,hp=45); s.lay("bn",tr(M,-12),70,-6,.2,.2,2,rev=.35); s.lay("cl",tr(seg(M,32,64),0),71,-10,-.25,.2,2,rev=.4); s.lay("pz",arp(V,[0,2,1,2],.5,82,.4),45,-7,.3,.3,4,rev=.3); s.lay("pzb",[(t+k,.45,near(c.bass if k!=2 else c.pcs[2],40),96) for t,d,c in P for k in(0,2) if k<d],45,-6,-.2,.2,2,rev=.3,hp=60)
    s.lay("mar",[(t+k,.3,p+12,82) for t,d,x in V for k in(1,3) if k<d for p in x],12,-10,.4,.2,2,rev=.3); s.lay("bub",[(t+k,.2,near(c.root,86)+o,70) for t,d,c in P for k,o in((2.5,0),(3,7),(3.5,12))],13,-19,-.4,.2,1,"m",rev=.5); s.lay("shk",drum("..x...x...x...x.",70,16,56),0,-20,.3,.1,1,"m",rev=.2,drums=True)
    s.lay("rxy",M,13,-10,.3,.2,2,rev=.3,**R); s.lay("rtu",[(t+k,.8,near(c.bass,36),108) for t,d,c in P for k in range(int(d))],58,-5,0,.2,2,rev=.2,hp=36,**R); return s,dict(rt=1.7)
def worm():
    """拼字書蟲：大鍵琴翻書、木魚打字、豎笛碎念，急急忙忙。"""
    s,P,V,M,C,H=boss(144,1,"low tk hnc tick")
    s.lay("hps",M,6,-5,.1,.25,2,rev=.3); s.lay("hp2",tr(M,-12),6,-10,-.2,.25,2,rev=.3); s.lay("cl",tr(seg(M,32,64),-12),71,-8,-.3,.2,2,rev=.4); s.lay("bn",tr(C,-12),70,-9,.35,.2,2,rev=.35); s.lay("pz",arp(V,[0,1,2,1],.5,84,.4),45,-8,.25,.3,4,rev=.3); s.lay("cel",arp(V,[0,2,4,5,4,2,1,2],.25,64,1,12),8,-19,.4,.15,2,rev=.5)
    s.lay("typ",drum("x.xxx.x.xx.xx.x.",76,16,66),0,-16,-.35,.1,2,rev=.15,drums=True); s.lay("typ2",drum("....x.......x..x",77,16,80),0,-15,.35,.1,2,rev=.15,drums=True); s.lay("ding",[(t+3.5,.5,81,80) for t in range(4,64,8)],0,-20,.3,0,1,"m",rev=.4,drums=True)
    s.lay("rhp",arp(V,[0,1,2,3,4,3,2,1],.25,92,.9,12),6,-12,-.4,.2,2,rev=.3,**R); s.lay("rxy",M,13,-11,.3,.2,2,rev=.3,**R); return s,dict(rt=1.7)
def mummy():
    """發票木乃伊：雙簧管加裝飾音、豎琴、手鼓和鈴鼓，沙漠隊伍慢慢走。"""
    s,P,V,M,C,H=boss(122,-3,"spic tick tk",0)
    M2=tr(M+grace(M),-12); s.lay("ob",M2,68,-5,.1,.15,2,rev=.4); s.lay("sh",seg(M2,32,64),111,-13,-.2,.15,2,rev=.4); s.lay("fl",seg(M+grace(M),32,64),73,-11,-.3,.2,2,rev=.45); s.lay("uni",tr(M,-24),48,-8,.2,.35,4,rev=.4,early=.03)
    s.lay("hrp",arp(V,[0,1,2,3,4,3,2,1],.5,80,1.2),46,-9,-.4,.2,2,rev=.4); s.lay("oud",[(t+k,.5,near(c.bass if k in(0,3) else c.pcs[2],50),94 if k in(0,3) else 74) for t,d,c in P for k in(0,1,1.5,2.5,3) if k<d],24,-8,.4,.15,2,rev=.2)
    s.lay("dum",drum("X.....x.X.......",64,16,104),0,-8,-.15,.1,2,rev=.25,drums=True); s.lay("tek",drum("..x.x..x..x.x.xx",62,16,78),0,-11,.25,.1,2,rev=.25,drums=True); s.lay("tam",drum("x.xxx.xxx.xxx.xx",54,16,56),0,-17,.4,.1,1,"m",rev=.25,drums=True); s.lay("fc",[(t+k,.5,53,60) for t in range(0,64,4) for k in(1,3)],0,-25,-.4,.1,1,"m",rev=.4,drums=True)
    s.lay("rsh",M+grace(M),111,-11,.1,.2,2,rev=.35,**R); s.lay("rtek",drum("x.xxx.xxx.xxx.xx",62,16,96),0,-10,-.3,.2,2,rev=.2,drums=True,**R); return s,dict(rt=2.1)
def fox():
    """九尾妖狐：古箏輪音和獨奏提琴，溫柔又危險；暴走時三味線狂掃。"""
    s,P,V,M,C,H=boss(130,2,"low lowc tick spic rt2")
    s.lay("kt",trem(seg(M,0,32),.5)+seg(M,32,64),107,-4,.15,.2,2,rev=.4); s.lay("kt2",tr(M,-12),107,-9,-.2,.2,2,rev=.4); s.lay("er",tr(M+grace(M,-1),-12),40,-7,-.15,.12,2,rev=.5,early=.03,det=10); s.lay("shk",tr(seg(M,32,64),0),77,-11,.25,.15,2,rev=.55); s.lay("vs",tr(seg(H,32,64),-12),48,-9,0,.4,4,rev=.45,early=.03)
    s.lay("ka",arp(V,[0,1,2,3,4,5,4,2],.5,72,1.6),107,-12,.4,.2,2,rev=.45); s.lay("hrp",[(b-1+i*.125,.9,near(c.root,62)+[0,3,7,12,15,19,24,27][i],62) for b,c in((t,c) for t,d,c in P if t%8==0 and t>0) for i in range(8)],46,-14,.4,.15,2,rev=.5); s.lay("pzb",[(t+k,.7,near(c.bass,43),92) for t,d,c in P for k in(0,1.5,3)],45,-8,0,.2,2,rev=.3,hp=60)
    s.lay("bel",[(t,2,near(c.root,86),58) for t,d,c in P[::2]],112,-21,-.3,.2,1,"m",rev=.7); s.lay("ooh",pads(V,64,1.04),53,-14,0,.5,2,rev=.65)
    s.lay("rsm",trem(tr(M,-12),.25),106,-7,-.3,.25,2,rev=.25,**R); s.lay("rka",arp(V,[0,2,1,3,2,4,3,5],.25,90,.9),107,-12,.4,.2,2,rev=.3,**R); return s,dict(rt=2.6)
def hydra():
    """報表九頭蛇：八位元電子音配弦樂，九顆頭輪流搶話。"""
    s,P,V,M,C,H=boss(156,0,"tk hnc lowc bg")
    s.lay("sq",tr(M,-12),80,-5,.1,.2,2,rev=.2,det=9); s.lay("sw2",tr(seg(M,32,64),0),81,-12,-.2,.4,3,rev=.25,det=12); s.lay("sqh",tr(seg(H,32,64),-12),80,-12,.35,.2,2,rev=.2); s.lay("chip",arp(V,[0,1,2,3,2,1,0,2],.25,76,.6,12),80,-16,-.4,.25,2,rev=.2,lp=6000); s.lay("chip2",arp(V,[2,0,3,1],.5,80,.4,0),81,-15,.4,.25,2,rev=.2,lp=5000)
    s.lay("sb",[(t+k*.5,.42,near(c.bass,36)+(12 if k%2 else 0),98) for t,d,c in P for k in range(int(d*2))],38,-5,0,.1,2,rev=.03,hp=32); s.lay("vc2",tr(C,-12),48,-9,.25,.35,4,rev=.4,early=.03); s.lay("ek",drum("X...x...X...x...",36,16,98),25,-6,0,0,1,"m",rev=.05,hp=32,drums=True); s.lay("es",drum("....x.......x..o",40,16,84),25,-12,.05,.1,1,"m",rev=.2,drums=True)
    s.lay("rsq",M,80,-9,.3,.3,2,rev=.2,det=12,**R); s.lay("rch",arp(V,[0,1,2,3,4,5,4,3],.25,96,.7,12),81,-14,-.4,.3,2,rev=.2,lp=7000,**R); return s,dict(rt=1.5)
def gargoyle():
    """文法石像鬼：鐘聲、低音合唱、長號，石頭一樣重。"""
    s,P,V,M,C,H=boss(116,-4,"tick spic bg")
    s.lay("tb",tr(M,-24),57,-4,.2,.25,4,rev=.45,hp=60); s.lay("bhn",tr(M,-12),60,-6,-.25,.25,4,rev=.5); s.lay("mel",tr(seg(M,32,64),-12),48,-7,-.1,.35,4,rev=.4,early=.03); s.lay("men",[(t,d*1.03,p-12,88) for t,d,x in V for p in x]+[(t,d*1.03,near(c.bass,48),88) for t,d,c in P],52,-6,0,.6,4,rev=.65)
    s.lay("bell",[(t,3.8,near(c.root,60),100) for t,d,c in P if t%8==0],14,-8,.15,.15,2,rev=.7); s.lay("org",[(t,d*1.02,near(c.bass,43),80) for t,d,c in P]+pads(V,60,1.02),19,-13,0,.4,2,rev=.6,hp=40); s.lay("anv",drum("........x.......",67,16,58),0,-20,.35,.1,1,"m",rev=.5,drums=True); s.lay("stp",drum("X.......X.......",36,16,112),48,-7,0,.2,2,rev=.5,hp=32,drums=True); s.lay("mar",drum("....x..ox...x.oo",38,16,60),48,-16,-.2,.2,2,rev=.4,drums=True)
    s.lay("rbl",[(t,2,near(c.root,60),110) for t,d,c in P],14,-9,.1,.2,2,rev=.6,**R); s.lay("rmen",[(t,d*1.03,p,100) for t,d,x in V for p in x],52,-8,0,.6,2,rev=.6,**R); return s,dict(rt=2.9)
def shade():
    """月影刺客：尺八、三味線、太鼓和木魚，快、輕、突然一刀。"""
    s,P,V,M,C,H=boss(162,0,"low hnc tick timp cr")
    s.lay("ku",tr(seg(M,0,32),-12)+tr(seg(grace(M,-2),0,32),-12),77,-4,.1,.15,2,rev=.6); s.lay("ku2",seg(M,32,64),77,-7,-.15,.2,2,rev=.55); s.lay("mel",tr(seg(M,32,64),-12),48,-8,-.3,.3,4,rev=.35,early=.02)
    s.lay("sm",[(t+k*.5,.4,near(c.bass if k in(0,3,6) else c.pcs[(k%2)+1],57),100 if k in(0,3,6) else 74) for t,d,c in P for k in range(8)],106,-6,-.4,.2,2,rev=.2); s.lay("pz",arp(V,[0,2,1,2],.5,76,.35,12),45,-12,.4,.2,2,rev=.35)
    s.lay("tkb",drum("X.....X...X.....",41,16,108),48,-6,0,.3,2,rev=.45,hp=32,drums=True); s.lay("tkh",drum("..xx..x.xx..x.xx",48,16,72),48,-13,.3,.2,2,rev=.35,drums=True); s.lay("wd",drum("x..x..x...x.x...",76,16,74),0,-15,.35,.1,2,rev=.35,drums=True); s.lay("cut",[(b,1.5,49,92) for b in(0,16,32,48)],48,-13,-.3,.2,2,rev=.5,hp=700,drums=True)
    s.lay("rsm",trem(tr(M,-12),.25),106,-7,-.35,.2,2,rev=.2,**R); s.lay("rku",M,77,-8,.25,.2,2,rev=.4,**R); s.lay("rtkh",drum("xxxxXxxxxxxxXxxx",48,16,96),48,-11,.3,.3,2,rev=.3,drums=True,**R); return s,dict(rt=2.2)
def vampire():
    """合約吸血鬼：手風琴和提琴的探戈，優雅地請你簽名。"""
    s,P,V,M,C,H=boss(126,-2,"low spic tick tk hnc timp")
    s.lay("acc",tr(M,-12),21,-4,.15,.2,2,rev=.3); s.lay("bnd",tr(H,-12),23,-11,.35,.2,2,rev=.3); s.lay("vln",M,40,-6,-.2,.15,3,rev=.45,early=.02,det=9); s.lay("vlv",tr(seg(M,32,64),-12),48,-8,-.3,.3,4,rev=.4,early=.03); s.lay("cel",tr(C,-12,6),42,-7,.3,.2,3,rev=.4,hp=70,early=.02)
    tg=((0,104),(1.5,92),(2,86),(3,96)); s.lay("pno",[(t+k,.4,p,v) for t,d,x in V for k,v in tg if k<d for p in x+[x[0]-12]],0,-8,-.1,.3,2,rev=.25); s.lay("ach",[(t+k,.35,p,v-16) for t,d,x in V for k,v in tg if k<d for p in x],21,-14,.4,.2,2,rev=.25); s.lay("cbs",[(t+k,.7,near(c.bass if k!=2 else c.pcs[2],38),v) for t,d,c in P for k,v in tg if k<d],43,-4,0,.15,2,rev=.2,hp=36)
    s.lay("snr",drum("x.....x.x...x.oo",38,16,58),48,-15,.2,.15,2,rev=.35,drums=True); s.lay("cst",drum("x..xx...x..xx.x.",85,16,62),0,-19,-.4,.1,1,"m",rev=.3,drums=True); s.lay("sld",[(b-.5+i*.0625,.08,midi("A4")+i,70+i*4) for b in(16,32,48,64) for i in range(8)],40,-14,-.2,.2,2,rev=.4)
    s.lay("rac",trem(M,.5),21,-8,.3,.25,2,rev=.3,**R); s.lay("rvl",tr(M,0),40,-9,-.35,.2,2,rev=.35,**R); return s,dict(rt=1.9)
def ghost():
    """考場幽靈：音樂盒、顫音弦樂，時鐘一直滴答。"""
    s,P,V,M,C,H=boss(134,1,"low lowc spic tick tk hnc timp bg")
    s.lay("bx",M,10,-4,.15,.2,2,rev=.6); s.lay("cel",tr(M,-12),8,-9,-.2,.2,2,rev=.6); s.lay("wh",tr(seg(M,32,64),-12),78,-9,0,.3,2,rev=.7,det=16); s.lay("ooh",pads(V,78,1.04)+[(t,d,p,70) for t,d,p,v in tr(C,0)],53,-7,0,.6,4,rev=.7,det=12); s.lay("trm",pads(V,72,1.03),44,-8,.1,.5,4,rev=.5)
    s.lay("clk",[(t,.2,76 if t%2==0 else 77,84) for t in range(64)],0,-10,.25,.1,2,rev=.4,drums=True); s.lay("gls",arp(V,[0,2,4,5,4,2,3,1],.5,58,1.6,12),11,-14,-.4,.2,2,rev=.6); s.lay("cbs",[(t+k,1.5,near(c.bass,38),84) for t,d,c in P for k in(0,2.5)],45,-6,0,.2,2,rev=.4,hp=36); s.lay("cbl",[(t,d*1.02,near(c.bass,38),76) for t,d,c in P],43,-8,-.1,.15,2,rev=.3,hp=36,early=.03); s.lay("hb",drum("X..x............",36,16,84),48,-10,0,.1,2,rev=.4,hp=32,drums=True); s.lay("bl",[(t,3.5,near(c.root,62),70) for t,d,c in P if t%16==0],14,-15,.3,.1,2,rev=.8)
    s.lay("rbx",trem(M,.25),10,-10,.3,.25,2,rev=.4,**R); s.lay("rclk",drum("x.x.x.x.x.x.x.x.",76,16,100),0,-12,-.3,.1,2,rev=.25,drums=True,**R); s.lay("rcho",pads(V,100,1.03),52,-7,0,.6,4,rev=.6,**R); return s,dict(rt=3.0)
def kraken():
    """深淵海妖：海浪、低音合唱、三味線和太鼓，像從海底唱上來。"""
    s,P,V,M,C,H=boss(126,-5,"tick spic bg")
    s.lay("cho",tr(M,-12),52,-3,0,.5,4,rev=.65); s.lay("sm",tr(M+grace(M,-1),-12),106,-7,.25,.2,2,rev=.3); s.lay("vcs",tr(M,-24),42,-7,-.25,.3,3,rev=.4,early=.03,hp=60); s.lay("ku",seg(M,32,64),77,-11,-.3,.15,2,rev=.6); s.lay("bas",[(t,d*1.03,p-12,84) for t,d,x in V for p in x],52,-10,0,.6,2,rev=.65)
    s.lay("hrp",arp(V,[0,1,2,3,4,5,4,3],.5,72,1.6),46,-11,.4,.2,2,rev=.5); s.lay("tba",[(t+k,l,near(c.bass,36),98) for t,d,c in P for k,l in((0,1.4),(1.5,1.3),(3,.9))],58,-5,0,.2,2,rev=.3,hp=34); s.lay("tkb",drum("X.....x...X.x...",41,16,104),48,-6,0,.3,2,rev=.5,hp=32,drums=True); s.lay("sea",[(t,7.5,60,90) for t in(0,8,16,24,32,40,48,56)],122,-17,0,.6,2,rev=.3,hp=200)
    s.lay("rsm",trem(tr(M,-12),.25),106,-9,.3,.2,2,rev=.2,**R); s.lay("rcho",M,52,-6,0,.6,4,rev=.6,**R); return s,dict(rt=2.8)
def lava():
    """熔岩巨像：低音銅管、電吉他和鐵砧，每一步都震。"""
    s,P,V,M,C,H=boss(112,-7,"tick spic")
    s.lay("tb",tr(M,-12),57,-4,.2,.3,4,rev=.4,hp=60); s.lay("tba",tr(M,-24),58,-5,-.15,.25,2,rev=.35,hp=40); s.lay("mel",tr(seg(M,32,64),0),48,-8,-.2,.35,4,rev=.4,early=.03); s.lay("men",[(t,d*1.03,p-12,86) for t,d,x in V for p in x],52,-8,0,.6,4,rev=.6)
    gt=[(t+k,l,q,98) for t,d,c in P for k,l in((0,.9),(1,.4),(1.5,1.3),(3,.4),(3.5,.4)) for q in(near(c.bass,43),near(c.bass,43)+12)]; s.lay("gL",gt,30,-13,-.8,.05,2,rev=.12,det=6,lp=3500); s.lay("gR",gt,30,-13,.8,.05,2,"fm",rev=.12,det=6,lp=3500)
    s.lay("stp",drum("X...x...X...x.x.",36,16,112),48,-5,0,.25,2,rev=.45,hp=30,drums=True); s.lay("tkb",drum("X.......X.....xx",41,16,110),48,-5,0,.3,2,rev=.45,hp=32,drums=True); s.lay("anv",drum("....x.......x...",67,16,80),0,-17,.3,.1,2,rev=.4,drums=True); s.lay("sn",drum("....x.......x...",38,16,84),16,-11,.05,.1,2,rev=.35,drums=True)
    s.lay("rtb",tr(M,-24),57,-5,.1,.3,4,rev=.35,hp=50,**R); s.lay("ranv",drum("x...X...x...X...",67,16,104),0,-15,-.3,.1,2,rev=.35,drums=True,**R); return s,dict(rt=2.4)
def storm():
    """雷霆龍王：小號、合唱、飛快的弦樂和滾雷，最壯闊的週王。"""
    s,P,V,M,C,H=boss(160,-1,"tick")
    s.lay("tp",tr(M,-12),56,-4,.2,.2,3,rev=.45); s.lay("mel",M,48,-5,-.3,.3,4,rev=.4,early=.02); s.lay("tb",tr(seg(H,32,64),-12),57,-10,.35,.2,2,rev=.4); s.lay("cho",pads(V,88,1.03)+[(t,d*1.03,x[0]+12,84) for t,d,x in V],52,-7,0,.6,4,rev=.6)
    s.lay("str16",arp(V,[0,1,2,3,4,3,2,1],.25,86,.8,0),48,-11,.35,.35,4,rev=.3,early=.01,hum=.006); s.lay("run",[x for b,to in((16,"D6"),(32,"D6"),(48,"D6"),(63.99,"A5")) for x in run(to,b,14,2,96,.125,HM)],48,-9,-.3,.3,2,rev=.35,hum=.004); s.lay("runw",[x for b,to in((16,"D6"),(32,"D6"),(48,"D6"),(63.99,"A5")) for x in run(to,b,14,2,92,.125,HM)],73,-12,.3,.2,2,rev=.4,hum=.004)
    s.lay("thu",[(b-1.5+i*.125,.12,35,int(40+i*6)) for b in(16,32,48,64) for i in range(12)]+[(b,2,35,120) for b in(0,16,32,48)],48,-6,0,.4,2,rev=.7,hp=30,drums=True); s.lay("mar",drum("x.ooxx.ox.ooxxxx",38,16,64),48,-14,.15,.2,2,rev=.35,drums=True); s.lay("bell",[(t,3,near(c.root,62),92) for t,d,c in P if t%8==0],14,-12,.1,.2,2,rev=.6)
    s.lay("rch",M,52,-6,0,.6,4,rev=.55,**R); s.lay("rtp",tr(M,-12,14),56,-5,-.2,.2,3,rev=.35,**R); return s,dict(rt=2.4)
BOSSES="slime worm mummy fox hydra gargoyle shade vampire ghost kraken lava storm".split()
# 曲名 -> (做法, 響度)。有 rage 層的曲子會多一個暴走版
SONGS=dict(theme=(theme,-14.5),cat=(cat,-17),battle=(battle,-17),brawl=(brawl,-15.5),king=(king,-17),ink=(ink,-17),**{n:(globals()[n],-17) for n in BOSSES})
PAD=.25   # 前後各多錄一小段循環，MP3 解碼多出來的空白就不會變成斷點
def save(name,x,out):
    n=int(PAD*SR); x=np.concatenate([x[-n:],x,x[:n]]); wavfile.write(TMP+name+".wav",SR,x.astype(np.float32))
    subprocess.run(["ffmpeg","-v","error","-y","-i",TMP+name+".wav","-c:a","libmp3lame","-b:a","128k","-map_metadata","-1",f"{out}/{name}.mp3"],check=True)
    print(name,"循環",round((len(x)-2*n)/SR,4),"秒",loud(x),"LUFS 峰值",abs(x).max().round(2),os.path.getsize(f"{out}/{name}.mp3")//1024,"KB",flush=True)
if __name__=="__main__":
    out=os.environ.get("OUT") or os.path.join(os.path.dirname(os.path.abspath(__file__)),"../../public/audio/music"); os.makedirs(out,exist_ok=True)
    for name in sys.argv[1:] or SONGS:
        make,lufs=SONGS[name]; s,o=make(); s.cook(); save(name,master(hall(s,**o),lufs),out)
        if any(v[2]=="rage" for v in s.st.values()): save(name+"-rage",master(hall(s,("base","rage"),**o),-14.5),out)
        if os.environ.get("LEVELS"):   # 哪些聲部最突出，單位 dB
            sos=butter(2,[250,5000],"band",fs=SR,output="sos"); h=s.beats//2
            for a in(0,h): print(" ",a,sorted(((round(20*np.log10(np.sqrt((sosfilt(sos,v[0][int(s.sec(a)*SR):int(s.sec(a+h)*SR)],axis=0)**2).mean())+1e-9),1),k) for k,v in s.st.items()),reverse=True)[:14])
