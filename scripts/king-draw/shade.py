from art import *
rng=np.random.default_rng(7)
def brush(pts,dry=.35,bristles=170,load=1.0,seed=1):
    """One loaded brush pulled along pts: solid at first, splitting into bristles as it dries."""
    r=np.random.default_rng(seed);c=curve(pts,1.5);nrm=normals(c);S=2
    im=Image.new('L',(N*S,N*S));d=ImageDraw.Draw(im);L=len(c);t=np.linspace(0,1,L)
    base=np.sort(r.uniform(-.5,.5,bristles));maxw=c[:,2].max()
    for b in base:
        ink=load*r.uniform(.55,1.35)*(1-.35*abs(b)*2);wob=np.interp(np.linspace(0,1,L),np.linspace(0,1,14),r.normal(0,.012,14))
        off=(b+wob)*c[:,2];p=(c[:,:2]+nrm*off[:,None])*S
        gate=np.interp(t,np.linspace(0,1,40),r.random(40))
        on=(ink-dry*2.2*t**1.5)>gate*.75
        end=int(L*min(1,1.04-abs(r.normal(0,.13))));on[end:]=False
        w=max(1,int(maxw/bristles*S*r.uniform(1.1,2.6)))
        idx=np.flatnonzero(np.diff(np.r_[0,on.astype(int),0]))
        for a,e in idx.reshape(-1,2):
            if e-a>3: d.line([tuple(q) for q in p[a:e]],fill=255,width=w,joint='curve')
    return np.asarray(im.resize((N,N),Image.LANCZOS)).astype('f4')/255
def blob(pts,edge=7,seed=3,S=2):
    r=np.random.default_rng(seed);m=poly(curve([(x,y,0) for x,y in pts+pts[:1]])[:,:2])
    return warp(m,(fbm(r,60)-.5)*edge*4+(noise(r,6)-.5)*edge*.6,(fbm(r,60)-.5)*edge*4+(noise(r,6)-.5)*edge*.6)
CREAM=np.array([.945,.915,.84],'f4')
RED,BLACK='#c5261c','#1a1819'
grain=lambda:(noise(rng,1.6)*.08-.04)[...,None]
def circle(x,y,rx,ry=None): return poly([(x+rx*np.cos(a),y+(ry or rx)*np.sin(a)) for a in np.linspace(0,6.283,50)])
def splash(spots,size=2.2):
    im=Image.new('L',(N*2,N*2));d=ImageDraw.Draw(im)
    for cx,cy,s,n in spots:
        for _ in range(n):
            a=rng.uniform(0,6.28);r=abs(rng.normal(0,s));q=max(1.0,rng.gamma(1.3,size));x,y=cx+np.cos(a)*r*1.3,cy+np.sin(a)*r*.7
            d.ellipse([(x-q)*2,(y-q*.85)*2,(x+q)*2,(y+q*.85)*2],fill=255)
    return np.asarray(im.resize((N,N),Image.LANCZOS)).astype('f4')/255
def crescent(P,pts,seed=31,line=.30):
    """The moon blade: bare paper with an inked spine."""
    o=curve(pts);m=poly(ribbon(o));n=normals(o);sp=np.column_stack([o[:,:2]-n*(o[:,2:3]*.36),np.maximum(3,o[:,2]*line)])
    P.lay(CREAM+grain(),blur(grow(m,6),1.5));P.lay(np.array([.97,.95,.89],'f4')+grain(),m)
    P.lay('#a9a297',m*blur(np.roll(m<.5,(0,26),(0,1)).astype('f4'),12)*.75)
    P.lay(BLACK,brush([tuple(p) for p in sp[::max(1,len(sp)//9)]],dry=.3,bristles=40,load=1.2,seed=seed)*m)
    edge=m-np.minimum(m,1-blur(grow(1-m,2),1));P.lay(BLACK,edge*.85*(noise(rng,30)>.28))
def settle(P,ink,extra):
    """Dry paper round the ink, so it reads on a dark screen, then the ink with washes inside the black."""
    core=blur(ink,14);h=blur(grow((ink>.35).astype('f4')*(core>.18),7),3);h=warp(h,(noise(rng,24)-.5)*14,(noise(rng,24)-.5)*14)
    P.lay(CREAM+grain(),h);g=(.075+.13*np.clip((fbm(rng,150)-.45)*3,0,1)*(core>.9))[...,None];P.lay(np.array([1,.96,.98],'f4')*g,ink)
def clasp(P,x,y,r):
    m=circle(x,y,r)*(1-circle(x+r*.46,y-r*.29,r*.82));m=warp(m,(noise(rng,10)-.5)*5,(noise(rng,10)-.5)*5)*(.72+.28*(noise(rng,3)>.22));P.lay(RED,m)
def smug():
    """He stands on one toe with the blade up. One eye under the hat."""
    rng=np.random.default_rng(7)
    ink=np.zeros((N,N),'f4')
    def add(m): ink[:]=np.maximum(ink,m)
    # cloak: great strokes from the shoulder, down the back and out to the right
    cloak=[
     brush([(520,430,150),(640,520,300),(740,680,380),(870,840,330),(1010,930,210),(1130,930,60)],dry=.30,bristles=330,load=1.2,seed=2),
     brush([(520,470,170),(580,640,300),(640,810,320),(740,960,240),(860,1050,140),(960,1085,30)],dry=.30,bristles=300,load=1.2,seed=5),
     brush([(560,410,70),(720,450,130),(880,560,140),(1030,640,90),(1150,630,20)],dry=.46,bristles=130,load=1.0,seed=9),
    ]
    for m in cloak: add(m)
    # body and the near fold of the cloak, falling to a point
    body=blob([(430,400),(560,380),(680,430),(700,600),(700,780),(660,920),(590,960),(540,900),(470,800),(420,650),(395,500)],3,11);add(body)
    add(brush([(440,420,90),(400,560,150),(420,730,170),(500,880,120),(560,985,30)],dry=.2,bristles=150,load=1.3,seed=15))
    # one slim leg on its toe
    add(brush([(610,900,120),(588,985,74),(572,1060,40),(572,1112,30),(552,1150,30)],dry=.03,bristles=90,load=1.7,seed=12))
    add(brush([(566,1130,34),(530,1156,24),(482,1168,6)],dry=.03,bristles=40,load=1.7,seed=13))
    # neck and face in shadow
    add(blob([(395,300),(660,300),(665,390),(600,460),(480,460),(410,390)],3,21))
    # scarf
    add(brush([(560,425,100),(720,385,92),(870,330,70),(1010,330,46),(1140,250,8)],dry=.34,bristles=110,load=1.1,seed=24))
    add(brush([(580,440,70),(740,440,60),(900,410,40),(1050,430,8)],dry=.4,bristles=70,load=1.05,seed=25))
    # wide sleeve and the fist
    add(brush([(500,470,120),(420,540,150),(335,590,130),(282,610,96)],dry=.12,bristles=150,load=1.4,seed=26))
    add(blob([(222,548),(262,538),(296,560),(300,606),(270,632),(232,622),(212,588)],2,27))
    # the hat: one wet sweep each side of the point
    hat=blob([(180,330),(330,235),(470,130),(548,72),(625,128),(760,225),(905,318),(780,352),(545,372),(310,356)],3,51)
    hatS=np.maximum.reduce([brush([(548,80,14),(470,150,90),(350,250,120),(190,328,34)],dry=.16,bristles=130,load=1.3,seed=52),
     brush([(548,80,14),(630,150,90),(760,245,120),(912,316,34)],dry=.2,bristles=130,load=1.25,seed=53)])
    # the moon blade: long crescent, bare paper with an ink spine
    o=curve([(262,650,12),(196,560,34),(128,440,66),(100,300,80),(150,170,60),(262,72,4)])
    blade=poly(ribbon(o))
    nb=normals(o);spine=np.column_stack([o[:,:2]-nb*(o[:,2:3]*.36),np.maximum(3,o[:,2]*.30)])
    spineM=brush([tuple(p) for p in spine[::max(1,len(spine)//9)]],dry=.3,bristles=40,load=1.2,seed=31)
    hilt=brush([(250,570,36),(284,660,30),(312,750,24),(330,810,8)],dry=.05,bristles=36,load=1.6,seed=33)
    guard=brush([(176,560,20),(240,530,28),(310,500,12)],dry=.1,bristles=30,load=1.5,seed=34)
    # splashes
    sp=Image.new('L',(N*2,N*2));d=ImageDraw.Draw(sp)
    for cx,cy,s,n in [(1080,900,85,60),(930,1040,75,40),(1090,300,55,20),(480,1140,60,26),(330,90,36,10)]:
        for _ in range(n):
            a=rng.uniform(0,6.28);r=abs(rng.normal(0,s));q=max(1.0,rng.gamma(1.3,2.2));x,y=cx+np.cos(a)*r*1.3,cy+np.sin(a)*r*.7
            if 70<x<1184 and 70<y<1184: d.ellipse([(x-q)*2,(y-q*.85)*2,(x+q)*2,(y+q*.85)*2],fill=255)
    add(np.asarray(sp.resize((N,N),Image.LANCZOS)).astype('f4')/255)
    ink=np.maximum(ink,np.maximum(hilt,guard))
    ink=warp(ink,(noise(rng,14)-.5)*2.2,(noise(rng,14)-.5)*2.2);hat=warp(hat,(noise(rng,20)-.5)*7,(noise(rng,20)-.5)*7);ink=np.maximum(ink,hat*.999)
    # tone: washes inside the black, darker pools at the edges
    tone=fbm(rng,150);core=blur(ink,14)
    P=Pic()
    wash=blur(np.maximum(cloak[0],cloak[2]),16)*(.35+.5*fbm(rng,90))
    cream=np.array([.945,.915,.84],'f4');grain=(noise(rng,1.6)*.08-.04)[...,None]
    halo=blur(grow((ink>.35).astype('f4')*(core>.18),7),3);halo=warp(halo,(noise(rng,24)-.5)*14,(noise(rng,24)-.5)*14)
    P.lay(cream+grain,halo)
    P.lay(cream+grain,blur(grow(blade,6),1.5));P.lay('#77716a',wash*.55*P.a)
    P.lay(np.array([.97,.95,.89],'f4')+grain,blade)
    P.lay('#a9a297',blade*blur(np.roll(blade<.5,(0,26),(0,1)).astype('f4'),12)*.75)
    P.lay('#1a1819',spineM*blade)
    edge=blade-np.minimum(blade,1-blur(grow(1-blade,2),1));P.lay('#1a1819',(edge*.85*(noise(rng,30)>.28)))
    g=(.075+.13*np.clip((tone-.45)*3,0,1)*(core>.9))[...,None]
    P.lay(np.array([1,.96,.98],'f4')*g,ink)
    # the hat is a grey wash with the strokes left showing; its rim is a line of bare paper
    P.lay('#8f8982',hat*(.62+.3*fbm(rng,70)));P.lay('#191718',hatS*hat*.93)
    for k,(x,e) in enumerate([(-250,.5),(-150,.7),(-50,.8),(70,.8),(190,.6),(290,.5)]):
        P.lay('#191718',brush([(548+x*.12,120,6),(548+x*.5,215,26),(548+x,352,40)],dry=.42,bristles=26,load=1.0,seed=60+k)*hat*e)
    rim=brush([(186,336,5),(330,366,11),(545,384,13),(770,362,11),(900,324,4)],dry=.32,bristles=14,load=1.2,seed=41);P.lay(cream,rim*.95)
    for q,al in [([(545,560,4),(560,680,10),(590,800,8),(610,900,2)],.6),([(640,520,5),(720,660,11),(820,800,9),(950,890,3)],.62),([(430,520,3),(425,640,8),(470,780,7),(530,890,2)],.5),([(600,470,3),(760,560,8),(900,620,3)],.5)]:
        P.lay(cream,brush(q,dry=.5,bristles=9,load=.95,seed=int(q[0][0]))*al)
    eye=poly(curve([(418,398,0),(452,402,0),(500,412,0),(528,428,0),(490,440,0),(446,430,0),(418,398,0)])[:,:2])
    glow=blur(eye,16);P.lay('#c5261c',glow*.5*(P.a>.5))
    P.lay('#f7efdd',eye);P.lay('#c5261c',poly([(474+15*np.cos(a),420+18*np.sin(a)) for a in np.linspace(0,6.28,40)])*eye)
    P.lay('#1a1819',poly([(474+4*np.cos(a),420+15*np.sin(a)) for a in np.linspace(0,6.28,40)])*eye)
    # red moon clasp: a seal pressed in cinnabar
    def disc(x,y,r): return poly([(x+r*np.cos(a),y+r*np.sin(a)) for a in np.linspace(0,6.28,60)])
    moon=disc(520,540,56)*(1-disc(546,524,46));moon=warp(moon,(noise(rng,10)-.5)*5,(noise(rng,10)-.5)*5)*(.72+.28*(noise(rng,3)>.22))
    P.lay('#c5261c',moon);return P
def sweat():
    """He pulls the hat down and folds up small. The blade is on the ground."""
    P=Pic();ink=np.zeros((N,N),'f4')
    for m in [brush([(520,640,210),(660,720,330),(800,860,320),(930,1000,200),(1050,1060,50)],dry=.3,bristles=300,load=1.2,seed=2),
              brush([(500,650,200),(420,780,280),(380,920,260),(330,1050,150),(230,1100,30)],dry=.28,bristles=260,load=1.2,seed=5),
              brush([(560,660,220),(570,820,380),(600,980,420),(620,1105,300)],dry=.18,bristles=320,load=1.35,seed=8),
              blob([(420,600),(760,600),(820,760),(850,930),(800,1090),(600,1130),(420,1090),(350,930),(370,760)],3,11),
              brush([(820,1110,40),(900,1135,30),(980,1128,8)],dry=.1,bristles=40,load=1.5,seed=13),
              brush([(760,690,70),(860,690,60),(950,740,46),(1010,840,34),(1020,930,8)],dry=.3,bristles=90,load=1.1,seed=24)]: ink=np.maximum(ink,m)
    # both hands up, holding the brim
    for q,s in [([(420,860,110),(330,790,100),(290,700,80),(300,620,62)],26),([(760,860,110),(850,780,100),(880,690,80),(865,610,60)],27)]: ink=np.maximum(ink,brush(q,dry=.06,bristles=100,load=1.5,seed=s))
    hat=blob([(150,560),(300,480),(440,385),(560,300),(612,345),(740,440),(900,545),(1010,622),(850,640),(580,628),(320,610)],3,51)
    hatS=np.maximum.reduce([brush([(568,312,14),(480,400,90),(330,500,120),(165,560,34)],dry=.16,bristles=130,load=1.3,seed=52),brush([(568,312,14),(690,430,90),(850,540,120),(1005,620,34)],dry=.2,bristles=130,load=1.25,seed=53)])
    ink=np.maximum(ink,splash([(1000,1090,70,34),(250,1110,60,26)]));ink=warp(ink,(noise(rng,14)-.5)*2.2,(noise(rng,14)-.5)*2.2);hat=warp(hat,(noise(rng,20)-.5)*7,(noise(rng,20)-.5)*7)
    fists=np.maximum(blob([(258,560),(330,556),(346,612),(318,650),(262,642),(244,600)],2,27),blob([(828,560),(902,566),(914,612),(884,650),(830,640),(816,600)],2,28))
    crescent(P,[(90,1150,10),(230,1172,38),(390,1168,56),(520,1130,44),(600,1070,4)])
    settle(P,np.maximum(ink,hat*.999),[]);P.lay('#8f8982',hat*(.62+.3*fbm(rng,70)));P.lay('#191718',hatS*hat*.93)
    P.lay(CREAM,brush([(160,566,5),(320,616,11),(580,638,13),(850,650,11),(1004,630,4)],dry=.32,bristles=14,load=1.2,seed=41)*.95)
    P.lay('#141214',fists)
    for x in (270,292,314): P.lay(CREAM,brush([(x,570,4),(x+2,606,5)],dry=.3,bristles=6,seed=x)*.7)
    for x in (842,864,886): P.lay(CREAM,brush([(x,574,4),(x-2,610,5)],dry=.3,bristles=6,seed=x)*.7)
    e=circle(500,716,62,50)*(1-poly([(400,600),(640,600),(640,672),(400,682)]));P.lay('#f7efdd',e);P.lay(RED,circle(484,716,17,18)*e);P.lay(BLACK,circle(484,716,6,7)*e)
    P.lay(CREAM,brush([(430,780,3),(500,794,7),(566,776,3)],dry=.4,bristles=8,seed=77)*.5)
    clasp(P,600,850,50)
    for x,y,r in [(690,730,20),(1010,470,24),(150,440,20)]:
        d=poly(curve([(x,y-r*1.9,0),(x+r*.95,y+r*.2,0),(x,y+r,0),(x-r*.95,y+r*.2,0),(x,y-r*1.9,0)])[:,:2]);P.lay(CREAM,blur(grow(d,4),1));P.lay('#6d8792',d*(.7+.3*fbm(rng,16)));P.lay(CREAM,circle(x-r*.3,y+r*.1,r*.18,r*.35))
    return P
def rage():
    """The whole inkstone goes over: six arms, six blades, one mouth."""
    P=Pic();ink=np.zeros((N,N),'f4');cx,cy=627,560;r=np.random.default_rng(15)
    ink=np.maximum(ink,blob([(627,120),(860,190),(1010,400),(1030,650),(930,900),(1000,1254),(260,1254),(330,900),(225,650),(240,400),(400,190)],14,3))
    for k,a in enumerate(np.linspace(0,6.283,23)[:-1]):
        a+=r.normal(0,.08);l=r.uniform(560,800);w=r.uniform(90,210);q=[(cx+np.cos(a+t*.25)*l*u,cy+np.sin(a+t*.25)*l*u*1.05,w*v) for t,u,v in [(0,.35,1),(.35,.6,.95),(.8,.85,.6),(1.2,1.06,.12)]]
        ink=np.maximum(ink,brush(q,dry=r.uniform(.22,.42),bristles=int(w),load=1.2,seed=100+k))
    ink=np.maximum(ink,splash([(200,200,150,70),(1060,220,150,70),(130,900,120,50),(1130,900,120,50),(627,70,200,40)],4))
    arms=[[(420,470),(280,360),(200,260)],[(380,640),(230,620),(130,560)],[(420,830),(280,900),(180,890)],[(834,470),(974,360),(1054,260)],[(874,640),(1024,620),(1124,560)],[(834,830),(974,900),(1074,890)]]
    for k,p in enumerate(arms): ink=np.maximum(ink,brush([(x,y,w) for (x,y),w in zip(p,(130,100,64))],dry=.04,bristles=110,load=1.6,seed=200+k))
    ink=warp(ink,(noise(rng,14)-.5)*3,(noise(rng,14)-.5)*3);settle(P,ink,[])
    for k,b in enumerate([[(214,300,12),(140,215,50),(150,95,74),(262,18,8)],[(146,600,12),(48,520,46),(18,400,66),(70,290,6)],[(196,930,12),(80,960,50),(10,1060,66),(20,1180,6)]]):
        for m in (0,1):
            q=[(N-x if m else x,y,w) for x,y,w in b];q=q if not m else [(x,y,w) for x,y,w in q]
            crescent(P,q,300+k*2+m)
            x,y=arms[k+3*m][2];P.lay('#141214',circle(x,y,42,40))
    # the hat, split in two and thrown aside
    for sg,a in ((-1,.0),(1,.0)):
        p=[(cx+sg*x,y) for x,y in [(26,150),(60,30),(120,60),(260,150),(420,262),(250,272),(90,236),(66,196)]]
        h=blob(p,3,51+sg);P.lay(CREAM,blur(grow(h,6),2));P.lay('#8f8982',h*(.65+.3*fbm(rng,70)))
        P.lay('#191718',np.maximum(brush([(cx+sg*70,45,20),(cx+sg*170,110,80),(cx+sg*300,195,90),(cx+sg*415,258,20)],dry=.2,bristles=110,load=1.25,seed=61+sg),brush([(cx+sg*70,140,20),(cx+sg*150,210,46),(cx+sg*260,255,30)],dry=.45,bristles=50,seed=71+sg))*h*.93)
    # two eyes torn open, a mouth down to the throat
    for sg in (-1,1):
        e=blob([(cx+sg*x,y) for x,y in [(62,470),(130,400),(270,330),(300,352),(262,452),(160,498)]],3,81+sg);P.lay(RED,blur(e,26)*.75);P.lay('#f7efdd',e);P.lay(RED,circle(cx+sg*170,428,40,44)*e);P.lay(BLACK,circle(cx+sg*168,430,11,36)*e)
        P.lay('#0e0d0e',brush([(cx+sg*40,450,20),(cx+sg*130,370,46),(cx+sg*320,285,24)],dry=.08,bristles=50,load=1.6,seed=91+sg))
    mo=blob([(330,560),(480,600),(627,585),(780,600),(925,555),(900,760),(780,930),(627,985),(470,930),(355,760)],4,95)
    P.lay(CREAM,blur(grow(mo,7),2)*(noise(rng,20)>.3)*.8);P.lay('#8d1610',mo);P.lay('#2a0705',blur(circle(627,790,190,140),30)*mo);P.lay(RED,brush([(480,930,60),(560,870,120),(690,860,130),(790,930,60)],dry=.3,bristles=100,seed=96)*mo)
    for k,t in enumerate(np.linspace(-1,1,9)):
        x=cx+t*265;h=(120-60*abs(t))*(1.15 if k%2 else .85);y=572+20*np.cos(t*3.2)-t*0
        P.lay('#f4ecda',poly([(x-34,y-14),(x+34,y-14),(x+r.uniform(-9,9),y+h)])*blur(mo,1.5));
    for k,t in enumerate(np.linspace(-.8,.8,7)):
        x=cx+t*250;h=(110-55*abs(t))*(1.1 if k%2 else .8);y=988-170*abs(t)**1.8
        P.lay('#f4ecda',poly([(x-32,y+18),(x+32,y+18),(x+r.uniform(-9,9),y-h)])*blur(mo,1.5))
    clasp(P,627,1085,64)
    return P
if __name__=="__main__": run("shade",globals())
