"""喵上王者的背景音樂（V2.54）。整首都由 Claude 編曲，業主 2026-12-31 選了「冒險繪本」當主題曲。
每個畫面都用同一段旋律，換速度、樂器和調性。改曲子就改這裡，再執行：

    apt install fluidsynth fluid-soundfont-gm ffmpeg   # 音色 FluidR3 GM，MIT 授權
    pip install numpy scipy mido
    python scripts/music/build.py [曲名 ...]           # 寫進 public/audio/music/

不加曲名就全部重做。"""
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
def theme():
    P=prog(B_C); s=Song(112,64); V=voicings(P,57,3,False); M=line(B_M,0,92)
    s.add("flute",[x for x in M if x[0]<32],73,-4,.1,.35); s.add("whistle",[x for x in M if x[0]>=32],73,-5,.1,.4); s.add("violin",[(t,d,p-12,v) for t,d,p,v in M if t>=32],48,-9,-.1,.4); s.add("horn",[(t,d,p-12,v-10) for t,d,p,v in third([x for x in M if x[0]>=48],P)],60,-11,-.25,.4)
    s.add("glock",[x for x in M if x[0]%1==0],9,-19,.3,.5)
    s.add("gtr",arp(V,[0,1,2,3,2,1,2,3],.5,72,1.4),25,-10,-.35,.2); s.add("harp",arp(V,[0,1,2,3,4,5,4,3],.5,58,1.5,12),46,-16,.35,.45); s.add("strings",pads(V,60,1.02),48,-14,0,.5)
    s.add("pizz",[(t+k,.5,near(c.bass if k!=2 else c.pcs[2],43),92 if k==0 else 74) for t,d,c in P for k in(0,1.5,2,3)],45,-8,0,.25); s.add("bass",[(t+k,1.4,lo(near(c.bass,38)),86) for t,d,c in P for k in(0,2)],33,-9,0,.05)
    s.add("perc",drum("x.o.x.o.x.o.x.o.",54,16,50)+drum("x.....x.o.......",36,16,80)+drum("....x.......x...",37,16,64),0,-14,.1,.2,drums=True); s.add("snare",[x for x in drum("x..ox.oox..ox.oo",38,16,50) if x[0]>=32]+drum("."*120+"ooxxxxXX",38,16,76),48,-16,.1,.3,drums=True); s.add("cym",[(32,2,49,80),(48,2,49,70)],0,-18,-.1,.4,drums=True)
    return s,dict(room=1.9,bright=7000)
def cat():
    P=prog(B_C); s=Song(74,64); V=voicings(P,57,3,False); M=line(B_M,0,74,0,1.1)
    s.add("box",M,10,-6,.12,.5); s.add("flute",[(t,d,p-12,v) for t,d,p,v in M if t>=32],73,-10,-.15,.5)
    s.add("ngtr",arp(V,[0,1,2,3,2,3,1,2],.5,66,1.8),24,-6,-.2,.3); s.add("bassg",[(t,3.5,near(c.bass,45),80) for t,d,c in P],24,-9,-.1,.25); s.add("bass",[(t,3.2,lo(near(c.bass,38)),70) for t,d,c in P],32,-13,0,.05); s.add("str",pads(V,50,1.03),49,-17,.1,.6)
    return s,dict(room=2.4,bright=5000)
def kingparts(s,P,V): 
    acc=(0,3,6)
    s.add("low",[(t+k*.5,.32,near(c.bass,45)-(12 if k in acc else 0),104 if k in acc else 74) for t,d,c in P for k in range(8)],43,-6,-.2,.2)
    s.add("spicc",[(t+k*.5,.28,V[i][2][[0,1,2,0,1,2,0,1][k]]+(12 if 0 else 0),92 if k in acc else 62) for i,(t,d,c) in enumerate(P) for k in range(8)],48,-10,.25,.3)
    s.add("bass",[(t+k,.9,near(c.bass,36),92) for t,d,c in P for k in(0,1.5,3)],33,-9,0,.05)
def king():
    P=prog(B_Cm); s=Song(150,64); V=voicings(P,60,3,False); M=line(B_Mm,0,100,0,.95); kingparts(s,P,V)
    s.add("mel",[(t,d,p-12,v) for t,d,p,v in M],48,-5,-.1,.35); s.add("melv",[(t,d,p-24,v) for t,d,p,v in M],42,-8,.2,.3)
    s.add("choir",pads(V,70,1.02),52,-13,0,.6); s.add("timp",[(t+k,.5,near(c.root,41),96 if k==0 else 72) for t,d,c in P for k in(0,1.5,3)],47,-8,0,.35); s.add("tick",drum("x.o.x.o.x.o.x.o.",42,16,60),16,-19,.3,.1,drums=True)
    s.add("horn",[(t,d,p-12,108) for t,d,p,v in M],60,-3,-.2,.4,layer="rage"); s.add("trp",M,56,-5,.2,.35,layer="rage"); s.add("trp2",third(M,P),56,-9,.3,.35,layer="rage"); s.add("bone",[(t+k,.4,q-12,108) for t,d,x in V for k in(0,1.5,3) for q in x],57,-9,-.35,.3,layer="rage")
    s.add("kit",drum("X.....x.X..x..x.",36,16,102)+drum("....X.......X...",38,16,104)+drum("x.x.x.x.x.x.x.x.",42,16,70)+drum("X"+"."*127,49,16,108)+drum("."*112+"xxxxxxxxXXXXXXXX",47,16,92),16,1,0,.15,drums=True,layer="rage"); s.add("taiko",drum("X.....X.....X...",41,16,110),48,-6,0,.35,drums=True,layer="rage")
    return s,dict(room=1.9,bright=6000)
# 同一段魔王旋律，換樂器示範（前 8 小節）
def battle():
    """答題時的曲子：旋律只留片段，一句有、一句空，才不會搶走看題目的注意力。"""
    P=prog(B_C); s=Song(126,64); V=voicings(P,59,3,False); M=line(B_M,0,84)
    s.add("mar",[x for x in M if int(x[0]//8)%2==0 and x[0]<32],12,-7,.1,.35); s.add("whis",[(t,d,p-12,v) for t,d,p,v in M if 32<=t<40 or 48<=t<56],73,-10,-.1,.4); s.add("horn",[(t,d,p-12,v) for t,d,p,v in M if 40<=t<48 or t>=56],60,-13,-.25,.45)
    s.add("spic",arp(V,[0,1,2,1,0,1,2,1],.5,82,.45),45,-9,-.3,.3); s.add("cello",[(t+k*.5,.3,near(c.bass,45)+(12 if k in(3,6) else 0),90 if k in(0,3,6) else 64) for t,d,c in P for k in range(int(d*2))],42,-9,.25,.25)
    s.add("gtr",[(t+k,.35,p,78) for t,d,x in V for k in(.5,1.5,2.5,3.5) if k<d for p in x],25,-14,.35,.15); s.add("pad",pads(V,54,1.02),48,-15,0,.5); s.add("bass",[(t+k,.7,lo(near(c.bass,38)),88) for t,d,c in P for k in(0,1.5,3) if k<d],33,-7,0,.05)
    s.add("perc",drum("x.o.x.o.x.o.x.o.",54,16,46)+drum("x.....x.x.......",36,16,90)+drum("....x.......x...",37,16,70),0,-13,.05,.18,drums=True); s.add("snare",[x for x in drum("x..ox.oox..ox.oo",38,16,46) if x[0]>=32]+drum("."*120+"ooxxxxXX",38,16,70),48,-18,.1,.3,drums=True)
    return s,dict(room=1.6,bright=6500)
def brawl():
    """單字亂鬥的 60 秒：最快、最吵鬧的一版。"""
    P=prog(B_C); s=Song(156,64); V=voicings(P,59,3,False); M=line(B_M,0,92,0,.8)
    s.add("xyl",M,13,-7,.1,.25); s.add("fid",[(t,d,p-12,v) for t,d,p,v in M if t>=32],40,-9,-.15,.3); s.add("trp",[(t,d,p-12,v-6) for t,d,p,v in M if t>=48],56,-12,.25,.35)
    s.add("ban",arp(V,[0,2,1,2,3,2,1,2],.5,84,.8),105,-12,-.3,.15); s.add("chop",[(t+k,.25,p,90) for t,d,x in V for k in(1,3) if k<d for p in x],25,-12,.3,.15)
    s.add("bass",[(t+k,.7,lo(near(c.bass if k in(0,1) else c.pcs[2],38)),94) for t,d,c in P for k in range(int(d))],33,-6,0,.05)
    s.add("kit",drum("x.......x.x.....",36,16,96)+drum("....x.......x..o",38,16,88)+drum("x.x.x.x.x.x.x.x.",42,16,60)+drum("X"+"."*127,49,16,80)+drum("."*120+"xxxxXXXX",47,16,84),0,-6,.05,.12,drums=True); s.add("wood",drum("..x..x....x..x.x",76,16,60),0,-19,.3,.2,drums=True)
    return s,dict(room=1.1,bright=7000)
def ink():
    """月王墨水魔導師：管風琴、合唱、大鍵琴都上的完整版。"""
    P=prog(B_Cm); s=Song(140,64); V=voicings(P,60,3,False); M=line(B_Mm,0,100,0,.95); kingparts(s,P,V)
    s.add("mel",[(t,d,p-12,v) for t,d,p,v in M],19,-5,-.05,.45); s.add("melv",[(t,d,p-24,v) for t,d,p,v in M],42,-9,.2,.3); s.add("cel",arp(V,[0,1,2,3,4,5,4,3],.25,70,1.2,12),8,-17,.35,.5); s.add("hps",arp(V,[0,2,1,2],.5,78,.8,0),6,-14,-.35,.3)
    s.add("choir",pads(V,78,1.02),52,-9,0,.6); s.add("timp",[(t+k,.5,near(c.root,41),96 if k==0 else 72) for t,d,c in P for k in(0,1.5,3)],47,-8,0,.4)
    s.add("horn",[(t,d,p-12,108) for t,d,p,v in M],60,-3,-.2,.4,layer="rage"); s.add("trp",M,56,-5,.2,.35,layer="rage"); s.add("trp2",third(M,P),56,-9,.3,.35,layer="rage"); s.add("org",pads(V,96,1.0),19,-8,0,.5,layer="rage"); s.add("bell",[(t,3,near(c.root,62),104) for t,d,c in P[::2]],14,-9,.1,.5,layer="rage")
    s.add("kit",drum("X..x..x.X..x..x.",36,16,102)+drum("....X.......X...",38,16,104)+drum("x.x.x.x.x.x.x.x.",42,16,66)+drum("X"+"."*63,49,16,108)+drum("."*112+"xxxxxxxxXXXXXXXX",47,16,92),16,1,0,.15,drums=True,layer="rage"); s.add("taiko",drum("X.....X.....X...",41,16,110),48,-5,0,.4,drums=True,layer="rage")
    return s,dict(room=2.4,bright=6000)
# 曲名 -> (響度, 有沒有暴走版)
SONGS=dict(theme=(theme,-16),cat=(cat,-17),battle=(battle,-17),brawl=(brawl,-16),king=(king,-17),ink=(ink,-17))
PAD=.25   # 前後各多錄一小段循環，MP3 解碼多出來的空白就不會變成斷點
def save(name,x,out):
    n=int(PAD*SR); x=np.concatenate([x[-n:],x,x[:n]]); wavfile.write(TMP+name+".wav",SR,x.astype(np.float32))
    subprocess.run(["ffmpeg","-v","error","-y","-i",TMP+name+".wav","-c:a","libmp3lame","-b:a","96k","-map_metadata","-1",f"{out}/{name}.mp3"],check=True)
    print(name,"循環",round((len(x)-2*n)/SR,4),"秒",loud(x),"LUFS",os.path.getsize(f"{out}/{name}.mp3")//1024,"KB")
if __name__=="__main__":
    out=os.path.join(os.path.dirname(os.path.abspath(__file__)),"../../public/audio/music"); os.makedirs(out,exist_ok=True)
    for name in sys.argv[1:] or SONGS:
        make,lufs=SONGS[name]; s,o=make(); base=s.mix(("base",),**o); rage=any(v[2]=="rage" for v in s.st.values())
        save(name,finish(base,lufs=lufs)[0],out)
        if rage: save(name+"-rage",finish(s.mix(("base","rage"),**o),lufs=-14.5)[0],out)
