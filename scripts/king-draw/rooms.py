"""五隻 GPT 畫的魔王的場景，用和角色一樣的畫法：毛氈、木刻、浮世繪、厚塗油畫、彩繪玻璃。
用法：python3 scripts/king-draw/rooms.py <輸出資料夾> [id …]"""
from art import *
W,H=1024,1536
yy,xx=np.mgrid[0:H,0:H].astype('f4')
C=lambda h:np.array([int(h[i:i+2],16)/255 for i in (1,3,5)],'f4')
mix=lambda a,b,t:a*(1-t[...,None])+b*t[...,None]
flat=lambda h:np.ones((H,H,3),'f4')*C(h)
def save(a,n):
    out=Path(sys.argv[1])/n;out.mkdir(parents=True,exist_ok=True);Image.fromarray((a[:H,:W]*255).clip(0,255).astype('u1')).save(out/'background.png')
def draw(f,S=1,mode='L'):
    im=Image.new(mode,(H*S,H*S));f(ImageDraw.Draw(im),S);return np.asarray(im.resize((H,H),Image.LANCZOS)).astype('f4')/255
P=lambda p,S:[(float(x)*S,float(y)*S) for x,y in p]
smooth=lambda p,st=4:curve([(x,y,0) for x,y in p],st)[:,:2]
def gargoyle():
    r=np.random.default_rng(2);n=lambda s:noise(r,s,H);cx,cy=512,560
    def rays(d,S):
        for k in range(150):
            a=k/150*6.283+r.normal(0,.012);r0=r.uniform(330,470);r1=r.uniform(900,1500);w=r.uniform(.006,.014)
            q=[(cx+r0*np.cos(a),cy+r0*np.sin(a)),(cx+r1*.6*np.cos(a-w),cy+r1*.6*np.sin(a-w)),(cx+r1*np.cos(a-w*.8),cy+r1*np.sin(a-w*.8)),(cx+r1*np.cos(a+w*.8),cy+r1*np.sin(a+w*.8)),(cx+r1*.6*np.cos(a+w),cy+r1*.6*np.sin(a+w))];d.polygon(P(q,S),fill=255)
    black=draw(rays,2);disc=np.clip((300-np.hypot(xx-cx,yy-cy)+(n(30)-.5)*8)/2,0,1)
    # a city of spires cut in silhouette, with the gouge marks left in
    def town(d,S):
        x=-20
        while x<1060:
            w=r.uniform(50,120);t=r.uniform(850,1010)+abs(x-512)*-.22;d.polygon(P([(x,1700),(x,t),(x+w/2,t-r.uniform(90,210)),(x+w,t),(x+w,1700)],S),fill=255);x+=w*.86
    def cuts(d,S):
        for _ in range(430):
            x,y=r.uniform(0,1024),r.uniform(850,1536);l=r.uniform(24,90);w=r.uniform(2,6);s=r.uniform(-.12,.12);d.polygon(P([(x,y),(x+w,y+l*.4),(x+s*l,y+l),(x-w,y+l*.5)],S),fill=255)
        for _ in range(40):
            x,y=r.uniform(20,1000),r.uniform(930,1300);d.polygon(P([(x,y+34),(x,y+8),(x+8,y-6),(x+16,y+8),(x+16,y+34)],S),fill=255)
    tw=warp(draw(town,2),(n(14)-.5)*5,(n(14)-.5)*5);ct=draw(cuts,2)
    ink=np.maximum(black*(1-disc),tw)*(1-ct*tw)
    p=flat('#b5402c')*(1+(n(2)-.5)*.06)[...,None];p=mix(p,C('#e9dcbd'),disc*.96);ring=np.clip(1-np.abs(np.hypot(xx-cx,yy-cy)-318+(n(40)-.5)*6)/6,0,1);p=mix(p,C('#1d1917'),ring)
    dry=(n(2.2)*.6+n(7)*.4)>.27;p=mix(p,C('#1d1917'),ink*(.93*dry+.07));p=mix(p,C('#1d1917'),np.clip(1-(yy+(n(60)-.5)*70-90)/50,0,1)*(.9*dry+.1));save(p,'gargoyle')
def wave(p,wood,y0,amp,step,cols,flip,seed):
    q=np.random.default_rng(seed);xs=np.arange(-step,1100+step,step);body=[];foam=[];lines=[]
    for x in xs:
        a=amp*q.uniform(.75,1.15);top=[(x,y0),(x+step*.32,y0-a*.45),(x+step*.62,y0-a*.98),(x+step*.92,y0-a*.86),(x+step*1.02,y0-a*.52),(x+step*.86,y0-a*.44)]
        c=smooth(top,3);body.append(list(c)+list(smooth([(x+step*.86,y0-a*.44),(x+step*.80,y0-a*.18),(x+step*1.05,y0+6)],3)));foam.append((c,a));lines+=[smooth([(x+step*(.1+k*.13),y0+20+k*8),(x+step*(.38+k*.10),y0-a*(.28-k*.05)),(x+step*(.66+k*.05),y0-a*(.74-k*.13)),(x+step*(.86+k*.01),y0-a*(.74-k*.12))],3) for k in range(3)]
    F=(lambda a:a[:,W-1::-1] if flip else a)
    def mk(f): m=draw(f,2);return np.pad(m[:,:W][:,::-1],((0,0),(0,H-W))) if flip else m
    B=mk(lambda d,S:([d.polygon(P(b,S),fill=255) for b in body],d.rectangle([-10,y0*S-2,H*S,H*S],fill=255)))
    O=np.clip(grow(B,4)-B,0,1);p=mix(p,C('#17324c'),O);p=mix(p,C(cols[0])*(1+wood[...,None]*.03),B)
    p=mix(p,C(cols[1]),mk(lambda d,S:[d.line(P(l,S),fill=255,width=int(9*S)) for l in lines])*B)
    def claws(d,S,g=0):
        for c,a in foam:
            for i in range(int(len(c)*.42),len(c),max(6,len(c)//13)):
                x,y=c[i];s=a*.085*(1+.5*np.sin(i));d.ellipse(P([(x-s-g,y-s-g),(x+s+g,y+s+g)],S),fill=255)
                for t in (.7,1.5,2.3): d.polygon(P([(x+s*np.cos(t-.4),y+s*np.sin(t-.4)),(x+(s*2.3+g)*np.cos(t+.35),y+(s*2.3+g)*np.sin(t+.35)),(x+s*np.cos(t+.5),y+s*np.sin(t+.5))],S),fill=255)
    p=mix(p,C('#17324c'),mk(lambda d,S:claws(d,S,4)));return mix(p,C('#f4ecd2'),mk(claws))
def kraken():
    r=np.random.default_rng(3);n=lambda s:noise(r,s,H);grain=np.repeat(noise(r,3,H,H)[:1],H,0)
    wood=np.asarray(Image.fromarray(noise(r,60,64,H)).resize((H,H),Image.BICUBIC));wood=np.sin((yy*.10+wood*26+n(500)*18))
    p=flat('#e6d6ae')*(1+(n(2)-.5)*.06+wood*.018)[...,None]
    p=mix(p,C('#25486b'),np.clip((330-yy+wood*5)/330,0,1)**1.1*.96);p=mix(p,C('#d9785a'),np.exp(-((yy-640)/90)**2)*.42)
    # flat bands of cloud with a printed edge
    for y,x0,x1 in ((420,-60,470),(500,560,1100),(570,180,640)):
        m=draw(lambda d,S:[d.rounded_rectangle([a*S,b*S,c*S,(b+34)*S],17*S,fill=255) for a,b,c in ((x0,y,x1),(x0+70,y+26,x1-90))],2);p=mix(p,C('#f0e6c8'),m*.9);e=np.clip(blur(m,1.4)*4*(1-m),0,1);p=mix(p,C('#3a5a76'),e*.45)
    p=wave(p,wood,790,130,215,('#6f97a8','#a9c3c4'),False,4);p=wave(p,wood,930,190,320,('#3f6f91','#8db0bd'),True,7);p=wave(p,wood,1090,170,280,('#27517a','#6f97ad'),False,9);p=wave(p,wood,1290,170,360,('#1f4166','#547f9a'),True,12)
    p*=(1+(n(3)-.5)*.05)[...,None];save(p,'kraken')
def lava():
    r=np.random.default_rng(4);h=768;y,x=np.mgrid[0:h,0:h].astype('f4');n=lambda s:noise(r,s,h)
    # what is being painted: smoke over a burning horizon, black rock, a river of fire
    t=np.clip(y/h,0,1);b=np.ones((h,h,3),'f4')*C('#2f4148');b=mix(b,C('#5d6a63'),np.clip(n(120)*1.6-.5,0,1));b=mix(b,C('#e8a13c'),np.exp(-((y-330)/150)**2)*.96);b=mix(b,C('#fbe08a'),np.exp(-((y-300)/110)**2-((x-256)/170)**2)*.92)
    mt=500-120*np.exp(-((x-60)/85)**2)-150*np.exp(-((x-470)/80)**2)+n(26)*26;b=mix(b,C('#3b2a3f'),np.clip((y-mt)/5,0,1)*np.clip((560-y)/40,0,1));b=mix(b,C('#4a2028'),np.clip((y-520+n(40)*30)/20,0,1))
    river=np.abs(x-(256+90*np.sin(y/60)))-(10+(y-520)*.24);b=mix(b,C('#f0701f'),np.clip(-river/14,0,1)*np.clip((y-520)/10,0,1));b=mix(b,C('#ffd35a'),np.clip((-river-16)/16,0,1)*np.clip((y-530)/10,0,1))
    col=Image.fromarray((b*255).clip(0,255).astype('u1'));px=np.asarray(col);out=Image.new('RGB',(H,H));hm=Image.new('L',(H,H),90);D,E=ImageDraw.Draw(out),ImageDraw.Draw(hm);out.paste(col.resize((H,H)))
    for w,count in ((58,1500),(36,3000),(22,3600)):
        for _ in range(count):
            X,Y=r.uniform(-20,1050),r.uniform(-20,H);c=px[int(np.clip(Y/2,0,h-1)),int(np.clip(X/2,0,h-1))].astype(float);a=(.5*np.sin(X/210)+.5*np.cos(Y/170)) if Y<1000 else 1.25+.5*np.sin(X/120)
            a+=r.normal(0,.22);l=w*r.uniform(1.4,3.2);ca,sa=np.cos(a),np.sin(a);c=c*r.uniform(.84,1.16)+r.normal(0,6,3);base=r.uniform(70,150)
            for k in range(-4,5):
                o=k*w/9;s=l*(1-.03*k*k)*r.uniform(.85,1.1);g=1+r.normal(0,.05);q=[X-s/2*ca-o*sa,Y-s/2*sa+o*ca,X+s/2*ca-o*sa,Y+s/2*sa+o*ca]
                D.line(q,fill=tuple(int(v) for v in np.clip(c*g,0,255)),width=int(w/8)+1);E.line(q,fill=int(np.clip(base+r.normal(0,26)+(40 if abs(k)==4 else 0),0,255)),width=int(w/8)+1)
    hh=blur(np.asarray(hm).astype('f4')/255,1.1);lit=(np.roll(hh,(2,2),(0,1))-np.roll(hh,(-2,-2),(0,1)));p=np.asarray(out).astype('f4')/255
    p=p*(1-1.0*lit)[...,None]+np.clip(-lit-.12,0,1)[...,None]*.5;p*=(1-.35*np.clip((260-yy)/260,0,1))[...,None];save(p,'lava')
def storm():
    r=np.random.default_rng(6);h=768;y,x=np.mgrid[0:h,0:h].astype('f4');cx,cy=256,285;R=np.hypot(x-cx,y-cy);T=np.arctan2(y-cy,x-cx)
    pts=np.stack([r.uniform(-20,540,150),r.uniform(-20,790,150)],1);best=np.full((h,h),1e9,'f4');sec=best.copy();idx=np.zeros((h,h),int)
    for i,(a,b) in enumerate(pts):
        d=np.hypot(x-a,(y-b)*.8);new=d<best;sec=np.where(new,best,np.minimum(sec,d));best=np.where(new,d,best);idx=np.where(new,i,idx)
    lead=np.clip(1-(sec-best-1.6)/1.6,0,1)
    # the rose: rings of panes round a clear middle, like light behind the head
    ring=np.digitize(R,[78,132,190,236]);cnt=np.array([1,12,12,24,1])[ring];f=(T/6.2832+.5)*cnt+(ring%2)*.5;cell=np.floor(f)%cnt;ed=np.minimum(f%1,1-f%1)*6.2832*R/cnt;rl=np.clip(1-(ed-1.8)/1.6,0,1)*(cnt>1)
    for q in (78,132,190,236): rl=np.maximum(rl,np.clip(1-(np.abs(R-q)-(3.4 if q==236 else 2.2))/1.5,0,1))
    rose=R<236;pal=[C(c) for c in ('#f3e3b0','#d9a441','#9fc0c4','#c98a5a','#e8d9a8')];rc=np.zeros((h,h,3),'f4')
    for k in range(5):
        for j in range(24):
            m=(ring==k)&(cell==j)
            if m.any(): c=[C('#fbf0c8'),pal[1] if j%2 else pal[0],pal[2] if j%2 else pal[4],pal[3] if j%3==0 else pal[2] if j%3==1 else pal[1],pal[0]][k];rc[m]=c*r.uniform(.82,1.05)
    dark=[C(c) for c in ('#27424d','#31525a','#1f3440','#4a5a55','#5a4a3a','#22384a')];oc=np.array([dark[r.integers(6)]*r.uniform(.8,1.2) for _ in pts],'f4')[idx]
    p=np.where(rose[...,None],rc,oc);le=np.where(rose,rl,np.maximum(lead,rl))
    tex=1+(noise(r,3,h)-.5)*.20+(noise(r,14,h)-.5)*.26+(noise(r,120,h)-.5)*.3;glow=1.12-.45*np.clip((R-150)/420,0,1);p=p*(tex*glow)[...,None]
    im=lambda a:np.asarray(Image.fromarray((a*255).clip(0,255).astype('u1')).resize((H,H),Image.LANCZOS)).astype('f4')/255
    p,le=im(p),im(le);b=im(np.clip(1-(yy[::2,::2]-1230)/3,0,1)*0+0)
    lit=np.clip(np.roll(blur(le,2),(2,2),(0,1))-blur(le,2),0,1);p=mix(p,C('#14151a'),le);p+=lit[...,None]*.10*le[...,None]
    bloom=np.stack([blur(p[...,k],26) for k in range(3)],2);p=p+bloom*.22;p*=(1-.55*np.clip((120-yy)/120,0,1))[...,None];save(p,'storm')
if __name__=="__main__":
    for id in sys.argv[2:] or ("gargoyle","kraken","lava","storm"): globals()[id]()
