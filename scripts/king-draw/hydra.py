from art import *
G=128;PAL=['#08190f','#1d6b3c','#4cc65f','#d9ffa6','#ff5a48']   # the last one only for errors
A=-np.ones((G,G),int)
yy,xx=np.mgrid[0:G,0:G]
def mask(p):
    im=Image.new('L',(G*8,G*8));ImageDraw.Draw(im).polygon([(x*8,y*8) for x,y in p],fill=255)
    return np.asarray(im.resize((G,G),Image.BOX))>127
def oval(cx,cy,rx,ry): return ((xx+.5-cx)/rx)**2+((yy+.5-cy)/ry)**2<=1
def sh(m,dy,dx):
    o=np.zeros_like(m);H,W=m.shape
    o[max(0,dy):H+min(0,dy),max(0,dx):W+min(0,dx)]=m[max(0,-dy):H+min(0,-dy),max(0,-dx):W+min(0,-dx)];return o
def solid(m,base=2,light=(-1,-1),dark=2,out=True,tone=None):
    """Fill a shape, light it from the upper left, and give it a one-pixel dark edge."""
    if out:
        o=m|sh(m,1,0)|sh(m,-1,0)|sh(m,0,1)|sh(m,0,-1);A[o]=0
    A[m]=base
    inner=lambda k:m&~(sh(m,-k,0)&sh(m,0,-k)&sh(m,-k,-k))
    if dark:
        A[inner(dark)]=max(1,base-1);d=inner(dark+1)&((xx+yy)%2==0);A[d]=max(1,base-1)
    if light: A[m&~(sh(m,1,0)&sh(m,0,1))]=min(3,base+1)
    if tone: tone(m)
def px(pts,c):
    for x,y in pts:
        if 0<=x<G and 0<=y<G: A[y,x]=c
def art(rows,x,y,flip=False,key={'#':0,'a':1,'b':2,'c':3}):
    for j,r in enumerate(rows):
        for i,ch in enumerate(r[::-1] if flip else r):
            if ch in key: px([(x+i,y+j)],key[ch])
def neck(p,w0,w1):
    c=curve([(x,y,0) for x,y in p],.5);t=np.linspace(0,1,len(c));w=w0+(w1-w0)*t
    q=np.column_stack([c[:,:2],w*2]);q[:,2]=w;m=mask(ribbon(q))
    def cells(mm):
        # scales are spreadsheet cells: a dark rule every few pixels, a pale belly
        d=((xx[None]+.5-c[::3,0,None,None])**2+(yy[None]+.5-c[::3,1,None,None])**2);k=d.argmin(0)
        n=normals(c)[::3];cc=c[::3];side=(xx+.5-cc[k,0])*n[k,0]+(yy+.5-cc[k,1])*n[k,1]
        A[mm&((k*1.5)%5<1.5)&(A>1)]=1
    solid(m,2,(-1,-1),2,True,cells)
def head(cx,cy,s,left,mood):
    """A snake's head in profile. s is its half-height; mood sets the eye and mouth."""
    f=-1 if left else 1;X=lambda v:cx+f*v*s;Y=lambda v:cy+v*s
    P=lambda p:[(X(a),Y(b)) for a,b in p]
    jaw=dict(shut=.0,grin=.0,roar=.62,bark=.34,yawn=.7).get(mood[1],0)
    if jaw:
        solid(mask(P([(-.7,.3),(1.6,.55+jaw),(1.75,.85+jaw),(.6,1.05+jaw),(-.7,.95)])),2)
        m=mask(P([(-.1,.3),(1.7,.35),(1.55,.62+jaw),(.1,.75)]));A[m]=0
    crest=mask(P([(-1.2,-.1),(-1.9,-1.1),(-1.0,-.75),(-1.0,-1.5),(-.2,-.8)]));solid(crest,1,None,0)
    solid(mask(P([(-1.1,.2),(-1.0,-.7),(-.3,-1.0),(.5,-.75),(1.2,-.35),(1.95,-.1),(2.05,.35),(1.7,.62),(.4,.7),(-.6,.85)])),2)
    ex,ey=int(round(X(.25))),int(round(Y(-.28)));k=lambda a,b:(ex+f*a,ey+b)
    e=mood[0]
    if e=='angry': px([k(-1,-1),k(0,0),k(1,0),k(2,1)],0);px([k(-1,0),k(-1,1),k(0,1),k(1,1)],3);px([k(0,1)],0)
    if e=='wide': [px([k(a,b)],3) for a in range(-1,2) for b in range(-1,2)];px([k(0,0)],0);px([k(a,-2) for a in(-1,0,1)]+[k(a,2) for a in(-1,0,1)]+[k(2,b) for b in(-1,0,1)]+[k(-2,b) for b in(-1,0,1)],0)
    if e=='sleep': px([k(-1,0),k(0,1),k(1,1),k(2,0)],0)
    if e=='flat': px([k(a,-1) for a in range(-1,3)],0);px([k(a,0) for a in range(-1,3)],3);px([k(1,0)],0)
    if e=='dizzy': px([k(-1,-1),k(1,-1),k(0,0),k(-1,1),k(1,1)],0)
    if e=='happy': px([k(-1,1),k(0,0),k(1,0),k(2,1)],0)
    nx,ny=int(round(X(1.7))),int(round(Y(.02)));px([(nx,ny)],0)
    if not jaw:
        y=int(round(Y(.38)));xs=[int(round(X(v))) for v in (.35,1.9)];r=range(min(xs),max(xs)+1);px([(x,y) for x in r],0)
        if mood[1]=='grin': px([(x,y+1) for x in list(r)[::2]],3);px([(int(round(X(.3))),y-1)],0)
        if mood[1]=='tongue':
            t=int(round(X(2.1)));px([(t,y),(t+f,y),(t+2*f,y+1),(t+3*f,y),(t+3*f,y+2)],3)
    else:
        for v in (.5,.95,1.45): x=int(round(X(v)));y=int(round(Y(.62)));px([(x,y),(x,y+1)],3)
        for v in (.7,1.2): x=int(round(X(v)));px([(x,int(round(Y(.55+jaw))))],3)
def boss(bx,by,worried=False):
    def B(p): return [(bx-x,by+y) for x,y in p]
    for p in ([(-10,-2),(-23,-13),(-12,-11)],[(-6,-7),(-14,-19),(-2,-12)],[(-11,5),(-23,3),(-11,11)]): solid(mask(B(p)),1,(-1,-1),0)
    solid(mask(B([(-9,6),(17,10),(22,13),(20,16),(6,17),(-8,14)])),2)
    solid(mask(B([(-12,8),(-13,-4),(-6,-11),(5,-11),(13,-5),(23,-2),(26,3),(24,8),(4,9),(-6,12)])),2)
    solid(mask(B([(-4,-11),(4,-12),(15,-4),(11,-2),(2,-6)])),1,(-1,-1),0)
    px([(bx-x,by+9) for x in range(-3,24)],0);px([(bx+4,by+8),(bx+5,by+7)],0)
    for x in (6,11,16,21): px([(bx-x,by+10),(bx-x-1,by+10),(bx-x,by+11)],3);px([(bx-x-1,by+11)],0)
    px([(bx-23,by+1),(bx-22,by+1),(bx-22,by)],0)
    if worried:
        solid(oval(bx-5,by-2,5.5,5.5),3,None,0);px([(bx-6,by-2),(bx-5,by-2),(bx-6,by-1),(bx-5,by-1)],0)
        px([(bx-x,by-9+(x+1)//4) for x in range(13,-1,-1)],0);px([(bx-x,by+8+(x//2)%2) for x in range(0,23)],0);return
    # one level eye under the brow
    for y,r in ((-3,range(1,11)),(-2,range(1,11)),(-1,range(2,10)),(0,range(3,8))): px([(bx-x,by+y) for x in r],3)
    px([(bx-x,by-4) for x in range(-1,13)]+[(bx-x,by+1) for x in range(3,8)]+[(bx-11,by-2),(bx-11,by-3),(bx-10,by-1),(bx-9,by)],0)
    px([(bx-7,by-3),(bx-7,by-2),(bx-7,by-1),(bx-8,by-3),(bx-8,by-2),(bx-8,by-1),(bx-7,by),(bx-6,by-2)],0)
    px([(bx-x,by+3) for x in (-4,-1,2)]+[(bx-x,by+5) for x in (-6,-3,0)],1)
def report(bars=(4,7,6,10,9,14,17)):
    # feet, then the report that is its body
    for x in (42,81):
        solid(mask([(x-7,122),(x-5,113),(x+6,113),(x+8,122)]),2);px([(x-4,121),(x-4,120),(x,121),(x,120),(x+4,121),(x+4,120)],3)
    for k,(dx,dy) in enumerate([(5,3),(2.5,1.5),(0,0)]):
        solid(mask([(33+dx,90+dy),(95+dx,90+dy),(97+dx,116+dy),(31+dx,116+dy)]),3,None,0)
        if k<2: A[mask([(33+dx,90+dy),(95+dx,90+dy),(97+dx,116+dy),(31+dx,116+dy)])]=2 if k else 1
    px([(35,y) for y in range(93,115,4)]+[(92,y) for y in range(93,115,4)],0)
    for i,h in enumerate(bars):
        x=41+i*4;A[113-h:113,x:x+3]=1;A[113-h:113,x]=2
    px([(x,113) for x in range(39,69)]+[(39,y) for y in range(96,114)],0)
    for j,y in enumerate(range(97,114,4)):
        px([(x,y) for x in range(72,89-(j*5)%7)],1)
def clip():
    # binder clip holding all nine together
    solid(mask([(41,80),(89,80),(94,93),(36,93)]),1,(-1,-1),2);px([(x,82) for x in range(44,87)],2)
    for x0,s in ((52,1),(78,1)):
        for (x,y) in [(x0-5,79),(x0-5,78),(x0-5,77),(x0-4,76),(x0-4,75),(x0-3,74),(x0-2,73),(x0-1,73),(x0,73),(x0+1,73),(x0+2,73),(x0+3,74),(x0+4,75),(x0+4,76),(x0+5,77),(x0+5,78),(x0+5,79)]: px([(x,y),(x,y+1)],3);px([(x+(1 if x>=x0 else -1),y)],0)
        px([(x0-1,72),(x0,72),(x0+1,72),(x0-1,75),(x0,75),(x0+1,75)],0)
def screen():
    global A
    A=-np.ones((G,G),int)
def shown():
    Q=1254//G;o=np.zeros((1254,1254,4),'u1');im=np.zeros((G,G,4),'u1')
    for i,c in enumerate(PAL): im[A==i]=[int(c[k:k+2],16) for k in (1,3,5)]+[255]
    # a thin glow of bare phosphor so the dark edge survives a dark room
    m=A>=0;r=(sh(m,1,0)|sh(m,-1,0)|sh(m,0,1)|sh(m,0,-1))&~m;im[r]=[47,140,72,255]
    big=np.kron(im,np.ones((Q,Q,1),'u1'));k=(1254-G*Q)//2;o[k:k+G*Q,k:k+G*Q]=big
    P=Pic();P.c=o[...,:3].astype('f4')/255;P.a=o[...,3].astype('f4')/255;return P
def smug():
    """Nine necks out of one binder clip, and the numbers only go up."""
    screen()
    # tail curling out behind, ending in an arrow like a chart that only goes up
    neck([(84,112),(100,117),(113,111),(116,99),(111,91)],8,4)
    solid(mask([(111,83),(118,92),(113.5,92),(112,95),(108,95),(108,92),(104,92)]),3,None,0)
    # eight necks behind, in chart order, the tall ones first
    N8=[((52,84),(47,66),(37,56),(34,38),5.2,('angry','bark'),1),((78,84),(84,62),(98,52),(99,34),5.2,('flat','shut'),0),
     ((49,84),(40,74),(24,70),(18,54),5,('wide','shut'),1),((82,84),(94,72),(108,68),(111,54),5,('angry','roar'),0),
     ((56,84),(52,74),(43,70),(39,60),4.6,('sleep','tongue'),1),((74,84),(79,74),(88,70),(91,60),4.6,('dizzy','tongue'),0),
     ((46,86),(36,86),(20,88),(12,76),4.6,('happy','grin'),1),((86,86),(96,84),(107,84),(113,75),4.4,('flat','grin'),0)]
    for a,b,c,d,s,mood,l in N8:
        neck([a,b,c,(d[0]+(1.5 if l else -1.5),d[1]+3)],8,6);head(d[0],d[1],s,bool(l),mood)
    # the ninth, the one that signs the report
    neck([(65,86),(69,68),(61,52),(66,36),(68,26)],15,13)
    boss(62,21);report();clip();return shown()
def bead(x,y):
    solid(mask([(x+.5,y-4),(x+3.4,y+1),(x+2.4,y+4),(x-1.4,y+4),(x-2.4,y+1)]),3,None,0);px([(x+1,y+2),(x+1,y+3)],2)
def sweat():
    """Sales are down. Every head has seen the chart."""
    screen();neck([(84,112),(101,117),(114,112),(118,104)],8,4);solid(mask([(118,122),(111,112),(115.5,112),(115.5,108),(120.5,108),(120.5,112),(125,112)]),3,None,0)
    for a,b,c,d,s,mood,l in [((52,86),(46,76),(38,72),(30,62),5.2,('wide','bark'),1),((78,86),(86,76),(94,72),(101,62),5.2,('wide','bark'),0),
     ((49,86),(38,82),(26,84),(15,79),5,('wide','shut'),1),((82,86),(94,82),(104,84),(114,79),5,('dizzy','yawn'),0),
     ((56,86),(52,82),(47,80),(43,75),4.6,('wide','tongue'),1),((74,86),(78,82),(84,80),(88,75),4.6,('wide','shut'),0),
     ((46,88),(36,93),(28,97),(18,95),4.8,('wide','tongue'),1),((86,88),(98,92),(106,95),(113,93),4.4,('wide','bark'),0)]:
        neck([a,b,c,(d[0]+(1.5 if l else -1.5),d[1]+3)],8,6);head(d[0],d[1],s,bool(l),mood)
    neck([(65,88),(70,76),(61,66),(68,52)],15,13);boss(62,46,True);report((17,14,15,10,8,5,2));clip()
    for x,y in [(24,40),(92,34),(106,50),(84,22)]: bead(x,y)
    return shown()
def rage():
    """#REF! The big one comes through the glass; the rest follow, a few rows out of place."""
    screen();r=np.random.default_rng(9)
    for a,b,c,d,s,mood,l in [((92,60),(84,30),(60,16),(38,10),7,('angry','roar'),1),((100,60),(110,30),(104,14),(98,9),7,('angry','roar'),0),
     ((104,70),(122,56),(120,42),(112,36),7,('angry','bark'),0),((90,90),(60,124),(40,122),(26,116),7.5,('angry','roar'),1),((100,80),(124,92),(122,80),(114,74),7,('angry','yawn'),0),((96,96),(118,122),(116,112),(110,108),7.5,('angry','roar'),0)]:
        neck([a,b,c,(d[0]+(2 if l else -2),d[1]+4)],15,10);head(d[0],d[1],s,bool(l),mood)
    neck([(118,126),(112,100),(104,82),(88,66)],46,44)
    for p in ([(92,40),(124,14),(96,26)],[(96,52),(127,40),(100,62)],[(80,32),(104,4),(76,22)]): solid(mask(p),1,(-1,-1),2)
    # lower jaw, throat, upper skull
    solid(mask([(96,62),(94,92),(70,108),(44,114),(22,112),(16,106),(24,100),(50,94),(74,80)]),2,(-1,-1),4)
    m=mask([(20,62),(60,60),(92,60),(88,84),(70,94),(44,101),(24,103),(40,84)]);A[m]=0;A[m&(yy>70)&(xx+yy>146)&((xx+yy)%2==0)]=1
    # the forked tongue is a trend line, in the red
    tl=[(80,84),(64,88),(56,80),(46,88),(36,78),(22,86)]
    for (x0,y0),(x1,y1) in zip(tl,tl[1:]):
        for t in np.linspace(0,1,40): x,y=int(x0+(x1-x0)*t),int(y0+(y1-y0)*t);px([(x,y),(x+1,y),(x,y+1),(x+1,y+1),(x,y+2)],4)
    px([(x,y) for x in range(15,24) for y in range(80,93) if abs(y-86.5)<=(x-15)*.75],4)
    solid(mask([(100,62),(104,40),(92,24),(72,20),(54,28),(40,38),(20,43),(11,50),(12,60),(20,66),(46,66),(74,68)]),2,(-1,-1),4)
    solid(mask([(100,30),(74,18),(50,28),(42,36),(62,34),(82,38)]),1,(-1,-1),0)
    for x,h in ((17,9),(26,14),(36,9),(46,12),(56,8),(66,10)): solid(mask([(x-4,64),(x+4,64),(x-1,64+h)]),3,None,0)
    for x,y,h in ((28,103,10),(38,102,14),(48,99,9),(58,96,11),(68,92,8)): solid(mask([(x-4,y+1),(x+4,y),(x-1,y-h)]),3,None,0)
    solid(mask([(56,40),(84,46),(82,54),(68,56),(58,50)]),4,None,0);A[mask([(66,43),(71,44),(71,55),(66,54)])]=0;px([(67,46),(67,47),(68,46)],3)
    solid(mask([(48,33),(88,41),(88,46),(52,40)]),0,None,0);solid(oval(18,52,2.6,1.8),0,None,0)
    for x,y in ((30,56),(36,59),(44,57),(52,60),(60,62)): px([(x,y),(x+1,y)],1)
    # the picture itself is corrupted
    for y,h,d in ((12,3,6),(24,2,-9),(72,2,-7),(90,4,8),(109,2,-6),(119,3,7)): A[y:y+h]=np.roll(A[y:y+h],d,1)
    for _ in range(16):
        x,y=r.integers(4,116),r.integers(4,120);w=r.integers(2,9)
        if 40<x<92 and 26<y<60: continue
        A[y:y+r.integers(1,3),x:x+w]=r.choice([0,3,4,1])
    return shown()
if __name__=="__main__": run("hydra",globals())
