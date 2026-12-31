from art import *
rng=np.random.default_rng(5);S=2
def feed():
    """A fresh sheet: what to print, where there is paper, and what comes out in red."""
    global ink,al,hot,D,A,R,HEAD
    ink,al,hot=(Image.new('L',(N*S,N*S),0) for _ in range(3));D,A,R=map(ImageDraw.Draw,(ink,al,hot));HEAD=None
feed()
P2=lambda p:[((HEAD[0]+(float(x)-565)*HEAD[2])*S,(HEAD[1]+(float(y)-540)*HEAD[3])*S) if HEAD else (float(x)*S,float(y)*S) for x,y in p]
def fill(p,g): D.polygon(P2(p),fill=int(g*255))
def both(p,g): fill(p,g);A.polygon(P2(p),fill=255)
def strip(pts,w,kind='text',edge=.5,teeth='',shadow=14,seed=None,line=8,shade=None,back=0):
    """A length of till roll laid along pts, printed, with its shadow on what is underneath."""
    r=np.random.default_rng(seed if seed is not None else rng.integers(1e9))
    c=curve([(x,y,w) for x,y in pts],3);n=normals(c);L=len(c);u=np.linspace(0,1,L)
    at=lambda i,v:c[min(L-1,max(0,int(i))),:2]+n[min(L-1,max(0,int(i)))]*v*w/2
    def out(k):
        top=[at(i,-1) for i in range(L)];bot=[at(i,1) for i in range(L)][::-1];t=[]
        if 'e' in teeth:
            q=c[-1,:2]-c[-4,:2];q=q/np.hypot(*q)*13;m=max(4,int(w/16));t=[at(L-1,-1+2*(j+.5)/m)+(q if 1 else 0) if h else at(L-1,-1+2*j/m) for j in range(m) for h in (0,1)]
        return top+t+bot
    o=np.array(out(0))
    if shadow: fill(o+np.array([shadow*.4,shadow]),.5)
    A.polygon(P2(o),fill=255);fill(o,back)
    for i in range(0,L-1,2):
        e=abs(u[i]-.5)*2;g=back+edge*max(0,(e-.55)/.45)**1.4 if shade is None else shade(u[i])
        if g>.03: fill([at(i,-1),at(i+3,-1),at(i+3,1),at(i,1)],min(1,g))
    quad=lambda a,b,v0,v1,g=1:fill([at(a,v0),at((a+b)/2,v0),at(b,v0),at(b,v1),at((a+b)/2,v1),at(a,v1)],g)
    if kind=='bar':
        i=L*.12
        while i<L*.88: b=r.choice([1.4,2.2,3.6,5]);quad(i,i+b,-.62,.62);i+=b+r.choice([1.6,2.6,4])
    elif kind=='stripe':
        for i in np.arange(0,L,16): quad(i,i+8,-1,1)
    elif kind=='text':
        for v in ([-.45,.1,.55] if w>70 else [-.3,.35]):
            i=L*r.uniform(.08,.2)
            while i<L*.86:
                b=r.uniform(4,13);quad(i,i+b,v-.09,v+.09,.95);i+=b+3.5
                if r.random()<.12: i+=16
    elif kind=='dash':
        for i in np.arange(4,L-6,9): quad(i,i+5,-.06,.06)
    elif kind=='sum':
        for i in np.arange(L*.06,L*.92,15):
            quad(i,i+4,-.72,-.72+r.uniform(.4,.8));quad(i,i+4,.38,.72)
    D.line(P2(np.vstack([o,o[:1]])),fill=255,width=int(line*S),joint='curve')
    return at,L
def ell(cx,cy,rx,ry,g,a=0,f=both,line=0):
    t=np.linspace(0,6.283,60);x=rx*np.cos(t);y=ry*np.sin(t);p=np.stack([cx+x*np.cos(a)-y*np.sin(a),cy+x*np.sin(a)+y*np.cos(a)],1);f(p,g)
    if line: D.line(P2(np.vstack([p,p[:2]])),fill=255,width=int(line*S),joint='curve')
    return p
def roll(cx,cy,r,d):
    side=np.vstack([ell(cx+d,cy-18,r*.62,r,0,0,lambda p,g:None)[:0],[(cx,cy-r),(cx+d,cy-18-r)],[(cx+d+r*.62*np.cos(t),cy-18+r*np.sin(t)) for t in np.linspace(-1.57,1.57,20)],[(cx,cy+r)]])
    fill(side+np.array([6,20]),.66);both(side,0)
    for t in np.linspace(-.9,.95,9): D.line(P2([(cx+20,cy+r*t),(cx+d+r*.62*np.sqrt(1-t*t)-8,cy-18+r*t)]),fill=int(60+90*max(0,t)),width=4)
    for k in range(7): fill([(cx+70+k*13,cy-r*.45),(cx+74+k*13+(k%3)*2,cy-r*.45),(cx+74+k*13+(k%3)*2,cy+r*.1),(cx+70+k*13,cy+r*.1)],1)
    D.line(P2(np.vstack([side,side[:1]])),fill=255,width=11,joint='curve')
    ell(cx,cy,r*.62,r,0,line=5)
    for q in (.86,.74,.62,.5): ell(cx,cy,r*.62*q,r*q,0,line=2.6)
    ell(cx,cy,r*.23,r*.36,1,line=3)
def tired():
    for x,s in ((518,-1),(616,1)):
        ell(x,346,43,42,0,0,fill);fill([(x-46,300),(x+46,300),(x+45,342+5*s),(x-45,342-5*s)],1)
        ell(x+9,362,14,16,1,0,fill);D.line(P2([(x-44,340-5*s),(x+44,340+5*s)]),fill=255,width=16)
        D.line(P2([(x-40,322-5*s),(x,314),(x+40,322+5*s)]),fill=0,width=5)
def flat():
    # flat mouth: a row of tear holes
    for i in range(9): fill([(518+i*11.5,456),(525+i*11.5,456),(525+i*11.5,463),(518+i*11.5,463)],1)
    D.line(P2([(512,459),(624,461)]),fill=255,width=9)
CURL=[(566,196),(560,140),(576,92),(622,72),(652,96),(640,130),(612,128)]
def head(at,eyes=tired,mouth=flat,curl=CURL):
    global HEAD
    HEAD=at
    L_=[(470,150),(400,230),(366,340),(330,450),(302,560),(420,590),(470,480),(480,330)];R_=[(660,150),(735,225),(775,340),(815,450),(850,555),(725,590),(672,480),(660,330)]
    for side,sg in ((L_,-1),(R_,1)):
        p=curve([(x,y,0) for x,y in side+side[:1]])[:,:2];fill(p+np.array([4,18]),.62);both(p,0)
        m=Image.new('L',ink.size,0);ImageDraw.Draw(m).polygon(P2(p),fill=255);st=Image.new('L',ink.size,0);q=ImageDraw.Draw(st)
        y=150;r=np.random.default_rng(8)
        while y<610:
            b=r.choice([5,9,15,20]);q.polygon(P2([(565,y-30),(565+sg*330,y+66),(565+sg*330,y+66+b*1.15),(565,y-30+b)]),fill=255);y+=b+r.choice([7,10,14])
        ink.paste(st,(0,0),m);D.line(P2(np.vstack([p,p[:2]])),fill=255,width=16,joint='curve')
    # crown bands
    hd=curve([(x,y,0) for x,y in [(462,300),(470,190),(520,128),(568,112),(622,126),(664,190),(672,300),(655,430),(610,500),(560,515),(510,500),(478,420),(462,300)]])[:,:2]
    fill(hd+np.array([0,16]),.7);both(hd,1)
    strip([(462,206),(520,176),(610,172),(672,200)],96,'stripe',.3,'',0,50)
    strip([(456,262),(520,248),(610,250),(678,266)],52,'dash',.4,'',10,51)
    strip([(474,470),(530,480),(600,484),(660,462)],72,'text',.55,'',0,52)
    strip([(500,520),(545,532),(600,528),(630,510)],46,'',.5,'',8,53)
    strip([(466,428),(520,418),(600,430),(668,412)],54,'',.4,'',10,54)
    # the face: tired eyes in the dark between two turns of paper
    both([(464,280),(672,280),(668,410),(474,414)],1)
    eyes()
    strip([(455,276),(520,282),(570,274),(620,284),(682,274)],34,'dash',.4,'',10,55)
    mouth()
    # the cobra on the brow is a curl of paper
    strip(curl,40,'dash',0,'',0,56)
    HEAD=None
def printed():
    """Print it: a 3 px head, ordered dots, worn pins and a ribbon of weak heat."""
    g=np.asarray(ink.resize((N,N),Image.LANCZOS)).astype('f4')/255;a=np.asarray(al.resize((N,N),Image.LANCZOS)).astype('f4')/255
    Q=3;n=N//Q+1;pad=np.zeros((n*Q,n*Q),'f4');pad[:N,:N]=g;s=pad.reshape(n,Q,n,Q).mean((1,3))
    yy=np.arange(n)[:,None];xx=np.arange(n)[None]
    heat=1-.42*np.clip((fbm(rng,60,n)-.60)*5,0,1)-.30*np.exp(-((yy-n*.7-3*np.sin(xx/40))/3.5)**2)-.2*np.exp(-((yy-n*.42)/1.6)**2)
    s=s*heat;B=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16+1/32
    bay=np.tile(B,(n//4+1,n//4+1))[:n,:n];on=(s>bay*.92+.04).astype('f4')
    for x in (76,262,264,330,372): on[:,x]*=(rng.random(n)>.62)
    on*=rng.random((n,n))>.012
    dot=np.minimum(1,np.exp(-(((np.mgrid[0:Q,0:Q]-1)**2).sum(0))/3.2)*1.35)
    pr=np.kron(on,np.ones((Q,Q),'f4'))*np.tile(dot,(n,n));pr=blur(pr[:N,:N],.8)*1.12
    P=Pic();rim=blur(grow(a,5),1)
    paper=np.array([.957,.953,.93],'f4')+((noise(rng,2)-.5)*.03+(fbm(rng,200)-.5)*.05)[...,None]
    P.lay(paper,rim)
    gy,gx=np.mgrid[0:N,0:N];t=(np.clip((fbm(rng,260)-.42)*4,0,1)*np.clip((np.hypot(gx-565,(gy-370)*1.1)-190)/120,0,1))[...,None];black=np.array([.10,.10,.14],'f4');violet=np.array([.33,.25,.50],'f4')
    P.lay(black*(1-t)+violet*t,pr*np.clip(a*1.4,0,1))
    r=np.asarray(hot.resize((N,N),Image.LANCZOS)).astype('f4')/255;P.lay('#d2202c',pr*np.clip(a*1.4,0,1)*(r>.5));return P
def smug():
    """One endless bill, wound into a king who would rather be asleep."""
    feed()
    # the tail of paper he has let run out across the floor
    strip([(560,1120),(700,1150),(860,1120),(960,1040),(1080,1040),(1130,1110)],84,'text',0,'e',0,1)
    strip([(520,1130),(400,1165),(270,1130),(190,1150),(120,1120)],70,'sum',0,'e',0,2)
    # far arm hanging down, holding the end of a very long bill
    strip([(700,560),(800,650),(850,770),(835,870)],72,'dash',.0,'',0,3,shade=lambda u:.38)
    strip([(850,860),(842,930),(870,1000),(835,1060)],118,'sum',0,'e',10,4)
    for q in [[(812,850),(800,885),(806,915)],[(835,860),(832,900),(836,930)],[(858,856),(864,894),(862,922)]]: strip(q,21,'',0,'',4,line=4)
    # the body: one bill, wound round and round, leaning away
    cen=curve([(585,520,330),(600,640,300),(588,760,250),(560,880,215),(545,1000,185),(560,1120,170)],4)
    both(ribbon(cen),1)
    kinds=['text','bar','sum','text','dash','text','bar','text','sum','text','dash']
    for k,i in enumerate(np.linspace(len(cen)-8,14,10)):
        x,y,w=cen[int(i)];s=1 if k%2 else -1;t=30*s if k%3 else 14*s;h=w/2+12
        strip([(x-h,y+t),(x-h*.4,y+t*.5+16),(x+h*.35,y-t*.45+17),(x+h,y-t)],82,kinds[k],.38,'',16,20+k)
    # shoulders and the headdress behind the face
    strip([(400,560),(500,520),(640,512),(770,548)],96,'text',.6,'',16,40)
    head((565,566,1.28,1.12))
    # the roll under the near arm
    strip([(250,850),(262,930),(222,1010),(262,1080)],150,'text',0,'e',0,60,shade=lambda u:.5*max(0,.35-u))
    roll(262,770,118,160)
    strip([(425,570),(330,610),(268,672),(290,730)],86,'text',.25,'',14,61)
    strip([(290,690),(352,740),(420,772),(470,776)],74,'bar',.3,'',14,62)
    for k,q in enumerate([[(440,752),(486,738),(512,752)],[(450,776),(500,770),(524,786)],[(446,800),(490,802),(512,820)]]): strip(q,25,'',0,'',6,line=4)
    return printed()
def wide():
    for x in (512,618):
        ell(x,348,49,56,0,0,fill,6);ell(x+2,354,10,12,1,0,fill)
        D.line(P2([(x-34,300),(x,288),(x+34,300)]),fill=0,width=8)
def wobble():
    t=np.linspace(0,1,40);D.line(P2(np.stack([506+t*122,459+8*np.sin(t*22)],1)),fill=255,width=17,joint='curve')
def drop(x,y,r):
    p=curve([(x,y-r*1.9,0),(x+r*.95,y+r*.2,0),(x,y+r,0),(x-r*.95,y+r*.2,0),(x,y-r*1.9,0)])[:,:2];both(p,0);fill([(x-r*.5,y+r*.1),(x+r*.5,y+r*.1),(x+r*.3,y+r*.7),(x-r*.3,y+r*.7)],.5);D.line(P2(np.vstack([p,p[:2]])),fill=255,width=11,joint='curve')
def sweat():
    """Paper jam. He folds up, drops the roll and holds his cheeks."""
    feed()
    strip([(980,1090),(860,1120),(760,1150),(640,1140),(520,1165),(380,1150),(270,1165),(130,1130)],84,'text',0,'e',0,1)
    cen=curve([(585,700,360),(612,800,340),(560,900,330),(604,1000,320),(570,1110,330)],4);both(ribbon(cen),1)
    for k,i in enumerate(np.linspace(len(cen)-8,14,8)):
        x,y,w=cen[int(i)];t=(34 if k%2 else -34);h=w/2+16
        strip([(x-h,y+t),(x-h*.4,y+t*.5+14),(x+h*.35,y-t*.45+14),(x+h,y-t)],62,['text','bar','dash','sum'][k%4],.38,'',16,70+k)
    roll(960,960,96,120)
    head((575,690,1.22,1.05),wide,wobble,[(566,196),(556,150),(590,112),(640,122),(676,160),(700,205)])
    # hands to the cheeks
    for sg,sd in ((-1,80),(1,81)):
        X=lambda v:575+sg*v
        strip([(X(180),850),(X(262),820),(X(258),730),(X(196),665)],74,'bar' if sg<0 else 'text',.25,'',12,sd)
        for q in ([(200,680),(176,618),(166,560)],[(176,690),(140,640),(124,592)],[(160,706),(116,676),(96,640)]): strip([(X(a),b) for a,b in q],25,'',0,'',5,line=5)
    for x,y,r in [(236,420,26),(930,330,28),(1010,520,22),(170,640,20)]: drop(x,y,r)
    return printed()
def rage():
    """The roll lets go all at once, in red. There was never anyone inside."""
    feed();r=np.random.default_rng(6);cx,cy=627,560
    for k,a in enumerate(np.linspace(0,6.283,15)[:-1]):
        a+=r.normal(0,.1);l=r.uniform(600,720);b=r.choice([-1,1])*r.uniform(.25,.5)
        strip([(cx+np.cos(a)*200,cy+np.sin(a)*200),(cx+np.cos(a+b*.6)*l*.55,cy+np.sin(a+b*.6)*l*.55),(cx+np.cos(a+b*.3)*l*.8,cy+np.sin(a+b*.3)*l*.85),(cx+np.cos(a+b*.9)*l,cy+np.sin(a+b*.9)*l)],r.uniform(96,132),r.choice(['text','bar','sum','bar']),0,'e',18,90+k,line=9)
    # the headdress opens like a cobra's hood
    for sg in (-1,1):
        p=curve([(cx+sg*x,y,0) for x,y in [(20,30),(240,40),(450,150),(570,390),(545,680),(400,900),(220,980),(190,400),(20,40)]])[:,:2];fill(p+np.array([6,22]),.6);both(p,0)
        m=Image.new('L',ink.size,0);ImageDraw.Draw(m).polygon(P2(p),fill=255);st=Image.new('L',ink.size,0);q=ImageDraw.Draw(st);rr=np.random.default_rng(8);y=-120
        while y<1000: b=int(rr.choice([9,16,26,36]));q.polygon(P2([(cx,y),(cx+sg*620,y+270),(cx+sg*620,y+270+b*1.3),(cx,y+b)]),fill=255);y+=b+int(rr.choice([12,18,24]))
        ink.paste(st,(0,0),m);D.line(P2(np.vstack([p,p[:2]])),fill=255,width=20,joint='curve')
    v=curve([(x,y,0) for x,y in [(627,110),(800,150),(890,330),(900,560),(860,860),(760,1040),(627,1090),(494,1040),(394,860),(354,560),(364,330),(454,150),(627,110)]])[:,:2];both(v,1)
    strip([(420,170),(520,120),(627,104),(734,120),(834,170)],92,'stripe',0,'',0,120);strip([(380,258),(500,226),(627,218),(754,226),(874,258)],62,'dash',0,'',12,121)
    for sg in (-1,1):
        e=[(cx+sg*x,y) for x,y in [(34,452),(110,380),(236,312),(250,400),(206,478),(110,510)]];fill(e,0);R.polygon(P2(e),fill=255);q=curve([(x,y,0) for x,y in e+e[:1]])[:,:2]
        fill(q,.0);ell(cx+sg*140,424,38,42,.99,0,fill);R.ellipse([v*S for v in (cx+sg*140-60,364,cx+sg*140+60,484)],fill=255);ell(cx+sg*140,424,10,34,0,0,fill)
    # torn bills for teeth
    mo=curve([(x,y,0) for x,y in [(380,600),(500,628),(627,618),(754,628),(874,600),(880,780),(780,960),(627,1010),(474,960),(374,780),(380,600)]])[:,:2];fill(mo,.97);R.polygon(P2(mo),fill=255)
    fill(curve([(x,y,0) for x,y in [(430,760),(627,720),(824,760),(770,900),(627,950),(484,900),(430,760)]])[:,:2],1)
    for y0,sg,n,h in ((618,1,7,230),(1030,-1,6,215)):
        for k in range(n):
            t=(k+.5)/n*2-1;x=cx+t*(236 if sg>0 else 190);w=74;z=y0+(18*np.cos(t*3) if sg>0 else -150*abs(t)**2);l=h*(1-.35*abs(t))*(1 if k%2 else .72)
            p=[(x-w/2,z-20*sg),(x+w/2,z-20*sg),(x+w/2,z+sg*l*.6),(x+w/4,z+sg*l),(x,z+sg*l*.66),(x-w/4,z+sg*l),(x-w/2,z+sg*l*.6)];both(p,0);R.polygon(P2(p),fill=0)
            for j in range(3): fill([(x-w*.3,z+sg*(12+j*20)),(x+w*r.uniform(.05,.3),z+sg*(12+j*20)),(x+w*.1,z+sg*(18+j*20)),(x-w*.3,z+sg*(18+j*20))],1)
            D.line(P2(p+p[:1]),fill=255,width=14,joint='curve')
    strip([(330,580),(480,616),(627,602),(774,616),(924,580)],46,'sum',0,'',14,130)
    strip([(300,1010),(440,1030),(560,1100),(620,1180),(700,1254)],120,'bar',0,'',18,131);strip([(960,1000),(830,1040),(730,1110),(600,1190),(420,1240)],120,'text',0,'e',18,132)
    return printed()
if __name__=="__main__": run("mummy",globals())
