from art import *
rng=np.random.default_rng(11)
tooth=np.clip(.5+ (noise(rng,2.2)-.5)*1.5+(noise(rng,5)-.5)*.7+(noise(rng,40)-.5)*.35,0,1)
def ss(x,a,b): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def raw(lines,S=2):
    im=Image.new('L',(N*S,N*S));d=ImageDraw.Draw(im)
    for c,w in lines:
        p=[(x*S,y*S) for x,y in c];d.line(p,fill=255,width=int(w*S),joint='curve')
        for x,y in (p[0],p[-1]): d.ellipse([x-w*S/2,y-w*S/2,x+w*S/2,y+w*S/2],fill=255)
    return np.asarray(im.resize((N,N),Image.LANCZOS)).astype('f4')/255
def hand(pts,j=5,r=rng):
    """The same line, drawn by an unsteady hand."""
    c=curve([(x,y,0) for x,y in pts],3)[:,:2];n=max(4,len(c)//22);t=np.linspace(0,1,len(c));k=np.linspace(0,1,n)
    return c+np.stack([np.interp(t,k,r.normal(0,j/2,n)),np.interp(t,k,r.normal(0,j/2,n))],1)
def chalk(paths,w=13,press=.75,passes=2,j=5):
    m=raw([(hand(p,j),w*rng.uniform(.8,1.1)) for p in paths for _ in range(passes)])
    return ss(blur(m,1.4)*(.5+press)-tooth*.72,.0,.34)
def hatch(mask,ang=-.9,gap=17,w=11,press=.45,j=7):
    L=[];ca,sa=np.cos(ang),np.sin(ang)
    for o in np.arange(-N,N,gap):
        o+=rng.normal(0,3);c=np.array([N/2,N/2])+np.array([-sa,ca])*o;a=c-np.array([ca,sa])*N;b=c+np.array([ca,sa])*N
        t=np.linspace(0,1,60)[:,None];q=a+(b-a)*t+np.array([-sa,ca])*np.interp(t,np.linspace(0,1,15),rng.normal(0,j,15));L.append((q,w*rng.uniform(.6,1.2)))
    return ss(raw(L)*(.5+press)-tooth*.8,0,.4)*mask
def shape(pts): return poly(hand(pts+pts[:1],3))
def line(p): return np.linspace(p[0],p[1],8).tolist()
W,Y,K,G,B2='#f3f1e8','#f6d978','#f29bb2','#9fd8c4','#9cc9ee'
dust=fbm(rng,120)
board=np.array([.16,.21,.215],'f4')+((dust-.5)*.12+(noise(rng,2)-.5)*.05)[...,None]
def pg(p,**k): return [line((p[i],p[(i+1)%len(p)])) for i in range(len(p))]
def smug():
    """Drawn by whoever sat at the back. He peeks at your paper."""
    P=Pic()
    # a big lopsided head running down into a tail
    body=[(330,420),(350,290),(480,215),(660,205),(830,270),(900,410),(880,560),(790,680),(750,800),(790,930),(850,1040),(810,1130),(700,1150),(640,1090),(690,1060),(730,1075),(700,1000),(610,900),(540,780),(430,680),(350,560)]
    B=shape(body)
    cap=[(250,190),(600,82),(985,170),(655,318)]
    C=poly([tuple(x) for x in cap]);band=poly([(395,232),(850,226),(845,330),(640,372),(420,335)])
    paper=[(905,600),(1135,560),(1172,880),(945,925)];PA=poly(paper)
    clockc=(205,690);ck=lambda r,s=1.0:[(clockc[0]+r*np.cos(a),clockc[1]+r*s*np.sin(a)) for a in np.linspace(0,6.283,13)]
    CK=poly(hand(ck(118),3))
    solid=np.maximum.reduce([B,C,band,PA,CK])
    # the board shows through: dusty slate, so every line reads
    P.lay(board,blur(grow(solid,9),2.5))
    smear=blur(B,10)*(.16+.30*fbm(rng,70));P.lay(W,smear*B)
    P.lay(W,hatch(B,-.95,18,13,.42)*.62);P.lay(W,hatch(B*blur(shape([(520,240),(860,260),(900,420),(860,600),(760,700),(700,560),(720,380)]),30),.5,20,10,.3)*.35)
    # a swipe of the eraser across the belly
    er=brushy=poly(ribbon(curve([(420,770,74),(620,745,84),(850,790,60)])));P.lay(board,blur(er,6)*B*.55*(.6+.4*(noise(rng,30))))
    P.lay(W,chalk([body+body[:1]],17,.95,3,7))
    # cap
    P.lay('#26333a',np.maximum(C,band)*.75);P.lay(W,hatch(band,1.45,14,9,.4)*.55);P.lay(G,hatch(C,.32,17,12,.5)*.8)
    P.lay(W,chalk(pg(cap)+[[(395,238),(405,290),(425,338)],[(425,338),(640,384),(842,328)],[(842,328),(850,290),(852,232)]],15,.95,2,5))
    P.lay(Y,chalk([[(615,195),(780,214),(930,196),(972,250),(966,330)]],11,.95,2,4)+chalk([[(966,330),(940+i*14,372+abs(i-2)*-4,),(926+i*19,420+(i%2)*14)] for i in range(5)],9,.9,2,3))
    P.lay(Y,chalk([[(607,190),(625,196),(612,204)]],16,1,2,2))
    # sly eyes sliding toward the paper: flat lids, big whites
    def lidded(cx,cy,rx,ry,tilt):
        a=np.linspace(0,3.1416,12);p=[(cx+rx*np.cos(t),cy+ry*np.sin(t)+tilt*np.cos(t)) for t in a];return p
    for cx,cy,rx,ry,t,px in [(500,455,88,74,16,40),(735,440,98,86,-22,50)]:
        p=lidded(cx,cy,rx,ry,t);m=poly(hand(p+p[:1],2));P.lay('#20292c',grow(m,4));P.lay(W,m*(.86+.14*ss(tooth,.1,.6)))
        pu=poly([(cx+px+27*np.cos(a),cy+25+31*np.sin(a)) for a in np.linspace(0,6.283,24)]);P.lay('#151c1f',pu*m*(.9+.1*tooth));P.lay(W,poly([(cx+px+9+8*np.cos(a),cy+15+9*np.sin(a)) for a in np.linspace(0,6.283,16)])*m)
        P.lay('#151c1f',chalk([p],7,1,1,2));P.lay(W,chalk([[p[0],(cx,cy-3),p[-1]]],21,1.05,3,5))
    P.lay(W,chalk([[(395,385),(490,362),(588,402)],[(650,372),(740,318),(850,330)]],19,1.05,3,6))
    # bags under the eyes, cheeks, a crooked little mouth with one tooth
    P.lay('#1b2427',chalk([[(440,548),(500,560),(560,545)],[(690,548),(745,560),(805,540)]],8,.7,1,3)*.8)
    for x,y in [(408,570),(842,552)]:
        P.lay(K,chalk([[(x-44,y+14),(x-26,y-18),(x-14,y+18),(x+4,y-20),(x+16,y+18),(x+34,y-16),(x+42,y+10)]],11,.85,2,3))
    mo=[(545,618),(600,640),(665,632),(722,596)];P.lay('#141b1e',chalk([mo],24,1.1,2,3));P.lay(W,chalk([[(545,618),(600,642),(665,634),(722,594),(738,574)]],9,1,2,3))
    P.lay(W,poly([(640,634),(672,630),(660,664)]))
    # thin arms
    arm=lambda p,w=13:(P.lay('#26333a',blur(raw([(curve([(x,y,0) for x,y in p])[:,:2],w+12)]),1)),P.lay(W,chalk([p],w,1,2,5)))
    arm([(420,690),(380,790),(300,800),(262,770)]);arm([(790,690),(850,770),(905,760),(930,740)])
    # clock, late as ever
    P.lay('#2b2a22',CK);P.lay(Y,hatch(CK,.8,17,11,.45)*.6);P.lay(Y,chalk([ck(118)+[ck(118)[1]]],17,1,3,6))
    P.lay(W,chalk([[(clockc[0]+92*np.cos(a),clockc[1]+92*np.sin(a)),(clockc[0]+76*np.cos(a),clockc[1]+76*np.sin(a))] for a in np.arange(12)*np.pi/6],8,1,1,1))
    P.lay(W,chalk([[clockc,(clockc[0]-22,clockc[1]-66)],[clockc,(clockc[0]+52,clockc[1]+20)]],12,1.1,2,2));P.lay(K,chalk([[(205,690),(209,692),(204,694)]],18,1.1,2,1))
    P.lay(Y,chalk([[(120,590),(98,560),(118,534),(150,552),(162,574)],[(248,572),(262,546),(296,540),(312,566),(294,594)],[(128,796),(108,832)],[(284,796),(306,830)]],13,1,2,4))
    fing=lambda pts:(P.lay('#26333a',raw([(np.array(q),19) for q in pts])),P.lay(W,chalk(pts,11,1.05,2,2)))
    fing([[(262,770),(262,735),(290,712)],[(262,770),(236,752),(262,728)],[(262,770),(226,776),(214,752)],[(262,770),(250,806),(228,812)]])
    # the answer sheet
    P.lay('#2a3438',PA);P.lay(W,PA*.13);P.lay(W,chalk(pg(paper),13,1,2,5))
    ux,uy=np.array([.985,-.17]),np.array([.115,.993])
    for r in range(5):
        o=np.array([935,640])+uy*(r*54);P.lay(W,chalk([[tuple(o-ux*4),tuple(o+ux*34)]],9,.9,1,2))
        for k in range(3):
            q=o+ux*(80+k*48);pts=[tuple(q+14*np.array([np.cos(a),np.sin(a)])) for a in np.linspace(0,6.6,10)]
            if k==[1,0,2,1,0][r]: P.lay(W,poly(pts)*.95)
            P.lay(W,chalk([pts],6,.95,1,1.5))
    P.lay(K,chalk([[(905,630),(1010,730),(1150,850)],[(1130,610),(1040,730),(930,880)]],17,.95,2,8)*.95)
    fing([[(930,740),(962,722),(990,730)],[(930,740),(966,745),(996,760)],[(930,740),(960,768),(984,786)],[(930,740),(916,700),(934,682)]])
    # he floats: three little strokes, and chalk dust
    P.lay(W,chalk([[(560,1120),(520,1150),(470,1148)],[(930,1075),(975,1100),(1020,1088)],[(500,1010),(470,1030),(436,1026)]],10,.7,1,4)*.8)
    halo=blur(grow(solid,14),12)*(noise(rng,3)>.72)*.35
    P.under(np.array([.95,.94,.9],'f4'),halo)
    return P
def eye(P,cx,cy,rx,ry,px=0,py=0,pr=12,ring=W):
    p=[(cx+rx*np.cos(t),cy+ry*np.sin(t)) for t in np.linspace(0,6.283,14)];m=poly(hand(p,2));P.lay('#20292c',grow(m,4));P.lay(ring,m*(.86+.14*ss(tooth,.1,.6)))
    P.lay('#151c1f',poly([(cx+px+pr*np.cos(a),cy+py+pr*np.sin(a)) for a in np.linspace(0,6.283,24)])*m*(.9+.1*tooth));P.lay('#151c1f',chalk([p],7,1,1,2))
def mortar(P,cap,band,tass):
    C=poly([tuple(x) for x in cap]);bd=poly(band);P.lay(board,blur(grow(np.maximum(C,bd),8),2));P.lay('#26333a',np.maximum(C,bd)*.75)
    P.lay(W,hatch(bd,1.45,14,9,.4)*.55);P.lay(G,hatch(C,.32,17,12,.5)*.8);P.lay(W,chalk(pg(cap)+[line((band[i],band[i+1])) for i in range(len(band)-1)],15,.95,2,5));P.lay(Y,chalk(tass,11,.95,2,4))
def slate(P,solid): P.lay(board,blur(grow(solid,9),2.5))
def sheet(P,q,rows=4,cross=True):
    PA=poly(q);slate(P,PA);P.lay('#2a3438',PA);P.lay(W,PA*.16);P.lay(W,chalk(pg(q),13,1,2,5));a,b,c,d=[np.array(v,'f4') for v in q]
    at=lambda u,v:a+(b-a)*u+(d-a)*v
    for r in range(rows):
        v=(r+.8)/(rows+.6);P.lay(W,chalk([[tuple(at(.06,v)),tuple(at(.2,v))]],9,.9,1,2))
        for k in range(4):
            o=at(.34+k*.17,v);pts=[tuple(o+15*np.array([np.cos(t),np.sin(t)])) for t in np.linspace(0,6.6,10)]
            if k==[1,3,0,2,1][r]: P.lay(W,poly(pts)*.95)
            P.lay(W,chalk([pts],6,.95,1,1.5))
    if cross: P.lay(K,chalk([[tuple(at(.04,.08)),tuple(at(.5,.55)),tuple(at(.97,.95))],[tuple(at(.95,.05)),tuple(at(.5,.5)),tuple(at(.05,.97))]],17,.95,2,8)*.95)
def fingers(P,pts,w=11): P.lay('#26333a',raw([(np.array(q),w+8) for q in pts]));P.lay(W,chalk(pts,w,1.05,2,2))
def sweat():
    """Caught. He hides behind the paper he was marking, half rubbed out already."""
    P=Pic();body=[(400,470),(420,360),(520,300),(660,290),(790,340),(850,460),(835,600),(770,720),(720,840),(745,930),(700,1010),(740,1090),(670,1150),(560,1140),(520,1080),(570,1060),(590,1000),(550,930),(575,850),(500,730),(425,610)]
    B=shape(body);slate(P,B);P.lay(W,blur(B,10)*(.16+.30*fbm(rng,70))*B);P.lay(W,hatch(B,-.95,18,13,.42)*.62)
    for p,h,b in ([(430,880,70),(620,860,90),(850,900,66)],9,.8),([(470,1010,40),(640,1020,56),(800,1000,36)],7,.6): P.lay(board,blur(poly(ribbon(curve(p))),h)*B*b)
    P.lay(W,chalk([body+body[:1]],16,.95,3,8)*(1-.75*blur(poly(ribbon(curve([(400,890,90),(640,870,100),(880,900,80)]))),8)))
    mortar(P,[(330,330),(610,140),(985,205),(740,395)],[(455,352),(470,430),(700,470),(850,395),(860,322)],[[(650,265),(800,300),(930,330),(940,420),(925,500)]]+[[(925,500),(900+i*16,545),(890+i*19,590+(i%2)*12)] for i in range(4)])
    eye(P,540,560,80,86,4,14,14);eye(P,735,552,74,82,-6,14,13)
    P.lay(W,chalk([[(455,452),(520,432),(590,462)],[(690,458),(760,424),(822,446)]],15,1,2,5))
    sheet(P,[(430,665),(860,640),(885,900),(455,925)],4)
    fingers(P,[[(425,790),(462,762),(488,770)],[(425,790),(465,790),(495,802)],[(425,790),(462,818),(488,834)]]);fingers(P,[[(888,760),(850,735),(822,742)],[(888,760),(848,762),(818,774)],[(888,760),(852,790),(826,806)]])
    P.lay(W,chalk([[(440,690),(385,740),(425,790)],[(815,650),(930,690),(888,760)]],13,1,2,5))
    # the clock has hit the floor
    c=(255,1010);ring=[(c[0]+92*np.cos(a),c[1]+88*np.sin(a)) for a in np.linspace(0,6.283,13)];CK=poly(hand(ring,3));slate(P,CK);P.lay(Y,hatch(CK,.8,17,11,.45)*.6);P.lay(Y,chalk([ring+[ring[1]],[(178,945),(150,915),(182,890),(212,918)],[(318,945),(350,918),(318,892),(290,918)]],15,1,2,5))
    P.lay(W,chalk([[c,(c[0]+16,c[1]+56)],[c,(c[0]-46,c[1]+22)]],11,1.1,2,2));P.lay(W,chalk([[(300,930),(270,975),(312,1000),(280,1052),(312,1090)]],8,1,1,4))
    for x,y,r in [(330,540,26),(960,640,28),(1010,500,20),(350,400,18)]:
        d=[(x,y-r*1.8),(x+r*.9,y+r*.2),(x,y+r),(x-r*.9,y+r*.2),(x,y-r*1.8)];m=poly(curve([(a,b,0) for a,b in d])[:,:2]);P.lay(board,blur(grow(m,8),2));P.lay(B2,m*.45*tooth);P.lay(B2,chalk([d],9,1,2,2))
    P.lay(W,chalk([[(330,760),(300,790),(335,820),(305,850)],[(960,820),(1000,850),(965,880),(1000,910)]],9,.8,1,4)*.8)
    return P
def rage():
    """Every mark on the board at once, with a hole in the middle that eats chalk."""
    P=Pic();r=np.random.default_rng(4);body=[(150,620),(120,380),(250,190),(470,120),(780,110),(1010,190),(1130,390),(1110,640),(1060,860),(1130,1080),(1090,1254),(160,1254),(120,1080),(200,860)]
    B=shape(body);slate(P,B);P.lay('#1b2326',B*.7);P.lay(W,hatch(B,-.8,19,15,.42,12)*.5);P.lay(W,hatch(B,.7,27,15,.4,14)*.42);P.lay(K,hatch(B,.1,46,15,.4,20)*.5)
    mad=[]
    for k in range(13):
        a=np.linspace(0,6.283*r.uniform(1.4,2.6),30);cx,cy=r.uniform(220,1030),r.uniform(220,1180);R=np.linspace(r.uniform(20,50),r.uniform(110,210),30);mad.append([(cx+q*np.cos(t)*1.15,cy+q*np.sin(t)) for q,t in zip(R,a)])
    P.lay(W,chalk(mad,10,.55,1,10)*.6*blur(B,6))
    P.lay(W,chalk([body[:11]+[(1080,1240)],[(170,1240),(120,1080),(200,860),(150,620)]],24,1.05,4,20))
    P.lay(W,chalk([[(150+x,y),(150+x-r.uniform(60,120),y+r.uniform(-90,30))] for x,y in [(0,600),(-20,430),(60,280)]]+[[(1110-x,y),(1110-x+r.uniform(60,110),y+r.uniform(-90,30))] for x,y in [(0,600),(-10,430),(60,280)]],17,1,2,9))
    # the hole
    cx,cy=627,800;R=lambda t:1+.05*np.sin(5*t)+.04*np.sin(9*t+1);hole=[(cx+345*R(t)*np.cos(t),cy+265*R(t)*np.sin(t)) for t in np.linspace(0,6.283,40)];H=poly(hand(hole,6));P.lay('#0b0f10',H)
    a=np.linspace(0,6.283*4.2,150);sp=[(cx+320*(1-u)**.9*np.cos(t),cy+240*(1-u)**.9*np.sin(t)) for u,t in zip(np.linspace(0,.97,150),a)]
    P.lay(W,chalk([hole],22,1.05,4,14));P.lay('#0b0f10',poly([(cx+(x-cx)*.97,cy+(y-cy)*.97) for x,y in hole])*.6)
    P.lay(W,(raw([(np.array(sp),9)])>.4)*ss(.75-tooth*.9,0,.4)*.42*H)
    for k,t in enumerate(np.linspace(0,6.283,23)[:-1]):
        l=r.uniform(135,185) if k%2 else r.uniform(85,120);d=np.array([np.cos(t),np.sin(t)]);n=np.array([-d[1],d[0]]);b=np.array([cx,cy])+d*np.array([345,265])*R(t)*1.0;tip=b-d*l
        T=poly(hand([tuple(b+n*33),tuple(tip),tuple(b-n*33)],3));P.lay('#0b0f10',grow(T,4)*H);P.lay(W,T*(.72+.28*ss(tooth,.1,.7)));P.lay('#151c1f',chalk([[tuple(b+n*30),tuple(tip),tuple(b-n*30)]],6,.9,1,3))
    # eyes: scratched out and drawn again
    for x,sg in ((400,1),(855,-1)):
        p=[(x-128,392-60*sg),(x-40,452-26*sg),(x+60,470+14*sg),(x+128,420+72*sg),(x+80,520),(x-10,548),(x-100,508)];p=[(x-125,400-56*sg),(x,432),(x+125,400+56*sg),(x+92,512+14*sg),(x,548),(x-92,512-14*sg)]
        m=poly(hand(p+p[:1],3));P.lay('#0f1517',grow(m,12));P.lay(Y,m*(.8+.2*ss(tooth,.1,.7)))
        P.lay(K,chalk([[(x+q*np.cos(t),484+q*np.sin(t)) for q,t in zip(np.linspace(4,46,40),np.linspace(0,6.283*3,40))]],9,1,1,3)*m);P.lay('#10181a',poly([(x+13*np.cos(t),486+17*np.sin(t)) for t in np.linspace(0,6.283,20)])*m)
        P.lay(W,chalk([[(x-150,372-74*sg),(x,398),(x+150,372+74*sg)]],34,1.15,4,9))
    # cap in the air, clock sprung
    mortar(P,[(300,190),(560,28),(930,96),(690,272)],[(440,222),(462,290),(680,336),(830,256),(836,186)],[[(615,140),(790,190),(960,120),(1060,40),(1150,60)]]+[[(1150,60),(1180,40+i*18),(1215,30+i*26)] for i in range(4)])
    c=(150,190);ring=[(c[0]+106*np.cos(t),c[1]+104*np.sin(t)) for t in np.linspace(0,6.283,13)];CK=poly(hand(ring,4));slate(P,CK);P.lay(Y,hatch(CK,.8,17,11,.45)*.6);P.lay(Y,chalk([ring+[ring[1]]],17,1,3,6));P.lay(W,chalk([[(110,110),(165,165),(120,205),(180,275)]],9,1,2,4))
    P.lay(W,chalk([[(c[0]+10+t*13+22*np.sin(t*1.9),c[1]+6-t*9+22*np.cos(t*1.9)) for t in np.linspace(0,14,60)]],8,1,1,2));P.lay(K,chalk([[(335,60),(395,10)],[(318,96),(372,120)]],14,1,2,3))
    # claws over the edge of the card
    for sg in (-1,1):
        x=627+sg*470;P.lay('#1b2326',blur(poly([(x-120,1254),(x-110,1010),(x,960),(x+110,1010),(x+120,1254)]),4)*.9)
        q=[]
        for k in range(4):
            o=x+sg*(-105+k*70)*1;q+= [[(o-24,1230),(o-30,1080),(o-6,940+abs(k-1.4)*26),(o+24,1080),(o+26,1230)]]
        for v in q: m=poly(hand(v,2));P.lay('#26333a',grow(m,5));P.lay(W,hatch(m,1.4,13,10,.5)*.8);P.lay(W,chalk([v],14,1.05,2,4))
    return P
if __name__=="__main__": run("ghost",globals())
