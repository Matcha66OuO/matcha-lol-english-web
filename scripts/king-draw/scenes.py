"""四隻用程式畫的魔王的場景，和角色用同一種畫法。用法：python3 scripts/king-draw/scenes.py <輸出資料夾>"""
from art import *
W,H=1024,1536
rng=np.random.default_rng(3)
yy,xx=np.mgrid[0:H,0:H].astype('f4')
C=lambda h:np.array([int(h[i:i+2],16)/255 for i in (1,3,5)],'f4')
def mix(a,b,t): return a*(1-t[...,None])+b*t[...,None]
def save(a,n):
    out=Path(sys.argv[1])/n;out.mkdir(parents=True,exist_ok=True);Image.fromarray((a[:H,:W]*255).clip(0,255).astype('u1')).save(out/'background.png')
f=lambda s,o=4:fbm(rng,s,H,o);z=lambda s:noise(rng,s,H)
# rice paper: a pale moon, hills in thinning ink, mist
p=np.ones((H,H,3),'f4')*C('#e8dfca')+((z(2)-.5)*.05+(f(400)-.5)*.09)[...,None]
fib=Image.new('L',(H,H));d=ImageDraw.Draw(fib)
for _ in range(500): x,y=rng.integers(0,H,2);a=rng.uniform(0,6.28);l=rng.uniform(8,34);d.line([x,y,x+l*np.cos(a),y+l*np.sin(a)],fill=90)
p=mix(p,C('#a8987a'),np.asarray(fib).astype('f4')/255*.45)
r=np.hypot(xx-700,yy-330)+(z(60)-.5)*10;moon=np.clip((235-r)/5,0,1);p=mix(p,C('#cf5a45'),moon*(.50+.30*f(120)))
for k,(y0,amp,ink) in enumerate([(640,170,.20),(760,190,.34),(900,150,.55)]):
    g=np.random.default_rng(20+k);X=np.linspace(0,H,9);top=np.interp(np.arange(H),np.arange(0,H,1),np.interp(np.arange(H),X,y0-amp*g.random(9)));top+= (noise(g,70,H,8)[0]-.5)*70+(noise(g,14,H,8)[0]-.5)*14
    dep=yy-top[None];m=np.clip(dep/3,0,1)*np.exp(-np.clip(dep,0,None)/(190+60*k))*(.65+.6*f(90));p=mix(p,C('#25262a'),m.clip(0,1)*ink)
p=mix(p,C('#efe7d5'),np.exp(-((yy-1010)/110)**2)*.7)
p=mix(p,C('#2b2a2c'),np.clip((yy-1080)/420,0,1)**1.2*(.50+.5*f(160)));
top=np.clip(1-(yy+(z(120)-.5)*90+(z(26)-.5)*26-70)/90,0,1)**1.3;p=mix(p,C('#1c1b1d'),top*(.80+.14*f(60)));save(p,'shade')
# the blackboard after a long day: wiped, never clean
p=np.ones((H,H,3),'f4')*C('#24392f')+((z(2)-.5)*.03)[...,None]
sm=np.zeros((H,H),'f4')
for _ in range(16):
    im=Image.new('L',(H,H));x,y=rng.uniform(0,1000),rng.uniform(60,1200);w=rng.uniform(60,120);l=rng.uniform(260,620);a=rng.uniform(-.5,.35)
    ImageDraw.Draw(im).line([x-l/2*np.cos(a),y-l/2*np.sin(a),x+l/2*np.cos(a),y+l/2*np.sin(a)],fill=255,width=int(w));sm=np.maximum(sm,np.asarray(im.filter(ImageFilter.GaussianBlur(16))).astype('f4')/255*rng.uniform(.3,1))
p=mix(p,C('#cfdacb'),sm*.17*(.5+f(30)))
im=Image.new('L',(H,H));d=ImageDraw.Draw(im)
def doodle(pts,w=7): c=curve([(x,y,0) for x,y in pts],3)[:,:2]+rng.normal(0,.7,(len(curve([(x,y,0) for x,y in pts],3)),2));d.line([tuple(q) for q in c],fill=255,width=w,joint='curve')
for j in range(5): doodle([(110,300+j*62),(150,296+j*62)]);[d.ellipse([190+k*62,280+j*62,226+k*62,316+j*62],outline=255,width=6) for k in range(3)]
doodle([(700,250),(780,330),(860,250)]);doodle([(690,430),(930,425)]);doodle([(700,470),(860,474)]);doodle([(690,515),(900,510)])
for k in range(4): doodle([(120+k*26,700),(116+k*26,780)])
doodle([(100,770),(226,706)]);doodle([(760,640),(850,560),(930,650),(840,730),(760,640)])
ln=np.asarray(im).astype('f4')/255*(z(2.4)>.42);p=mix(p,C('#e8efe4'),blur(ln,.8)*.30*(.4+.6*(1-sm)))
p=p*(1-.45*np.clip((np.hypot((xx-512)/900,(yy-560)/1000)-.45)*1.4,0,1))[...,None]
fr=(yy>1180);wood=C('#6b4527')*(.8+.35*noise(rng,9,H,H)[:, :1]*0+.35*np.repeat(z(5)[:,:1],H,1)+.1*z(90))[...,None]
p=np.where(fr[...,None],wood*(.55+.45*np.clip((1500-yy)/300,0,1))[...,None],p);p=np.where((np.abs(yy-1180)<7)[...,None],C('#c99a62')*1.0,p);save(p,'ghost')
# the till at night: bar-code columns, a dotted moon, a heap of bills, all printed on coloured stock
g=np.zeros((H,H),'f4');g+=.10+.28*np.clip((yy-300)/900,0,1)
r=np.hypot(xx-300,yy-330);g=np.where(r<170,.0,np.where(r<330,g*(r-170)/160,g))
k=np.random.default_rng(4)
for x0,x1,top in ((0,190,60),(834,1024,60)):
    x=x0+8
    while x<x1-6:
        b=k.choice([5,9,16,26]);g[top:,int(x):int(min(x1,x+b))]=.96;x+=b+k.choice([6,10,18])
    g[top-26:top,x0:x1]=1;g[top+60:top+66,x0:x1]=0
for j in range(9):
    y=820+j*46;h=120+j*74;zig=(np.abs(((xx/22)%2)-1)*16);m=(yy>y+zig)&(np.abs(xx-512+30*np.sin(j*2))<h);g=np.where(m,.16+.05*(j%3),g);g=np.where(m&(yy<y+zig+7),1,g)
    for x in range(int(512-h+40),int(512+h-60),34):
        if k.random()<.7 and 0<x<1000: g[y+26:y+32,x:x+int(k.uniform(10,26))]=.95
g=np.where(yy>1230,.88,g);g=np.where(yy<150,np.maximum(g,1.02-np.clip((yy-96)/54,0,1)),g)
Q=4;n=H//Q;s=g.reshape(n,Q,n,Q).mean((1,3));B=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16+1/32
on=(s>np.tile(B,(n//4,n//4))*.95).astype('f4');on[:,[61,140,141,201]]*=(k.random((n,1))>.5);dot=np.minimum(1,np.exp(-(((np.mgrid[0:Q,0:Q]-1.5)**2).sum(0))/5.5)*1.25)
pr=np.kron(on,dot).astype('f4');p=np.ones((H,H,3),'f4')*C('#e2a13f')+((z(2)-.5)*.03+(f(300)-.5)*.05)[...,None];p=mix(p,C('#43264f'),pr);save(p,'mummy')
# a green terminal: grid, rolling plot, scan lines
Q=8;w,h=W//Q,H//Q;a=np.zeros((h,w),int);PAL=[C('#07140c'),C('#0d2a18'),C('#14452a'),C('#1d6b3c')]
Y,X=np.mgrid[0:h,0:w];a[(X%16==0)|(Y%16==0)]=1
q=70;pts=[]
for x in range(w): q+=[-1,0,0,1][k.integers(4)]-(.22 if x>50 else 0);pts.append(int(q))
for x,y in enumerate(pts): y=max(18,min(120,y));a[y-1:y+1,x]=3;m=(np.arange(h)>y)&((np.arange(h)+x)%4==0)&(np.arange(h)<150);a[m,x]=np.maximum(a[m,x],1)
for j in range(5):
    for i in range(k.integers(4,9)): x=6+i*7;a[22+j*6:24+j*6,x:x+k.integers(3,6)]=2
a[52:56,6:9]=3;a[150:,:]=np.where((X[150:]+Y[150:])%2==0,1,0);a[149:151,:]=2
p=np.zeros((h,w,3),'f4')
for i,c in enumerate(PAL): p[a==i]=c
p=np.kron(p,np.ones((Q,Q,1),'f4'));p*=np.where(np.arange(H)%Q<2,.72,1)[:,None,None];p*=(1-.5*np.clip((np.hypot((xx[:,:W]-512)/800,(yy[:,:W]-600)/950)-.5)*1.3,0,1))[...,None]
save(p,'hydra')
