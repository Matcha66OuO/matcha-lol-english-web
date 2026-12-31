"""GPT 畫的五隻魔王，攻擊特效用的圖：毛氈雪球、紅筆圈叉、浮世繪大浪、三筆厚顏料、彩繪玻璃碎片。
用法：python3 scripts/king-draw/gags.py [id …]（直接寫進 src/assets/kings/<id>/blow.webp）"""
import sys
from pathlib import Path
from art import *
import rooms as R
OUT=Path(__file__).resolve().parents[2]/"src/assets/kings"
def out(rgb,a,id,size,box=None,q=80):
    im=Image.fromarray((np.dstack([rgb,a])*255).clip(0,255).round().astype('u1'),'RGBA');im=im.crop(box) if box else im
    im.resize(size,Image.LANCZOS).save(OUT/id/"blow.webp","WEBP",quality=q,method=6,alpha_quality=80)
yy,xx=np.mgrid[0:N,0:N].astype('f4')
def yeti():
    n=360;r=np.random.default_rng(4);y,x=yy[:n,:n],xx[:n,:n];im=Image.new('L',(n*2,n*2));d=ImageDraw.Draw(im)
    for _ in range(2600):
        a,b=r.uniform(0,6.28,2);q=r.uniform(0,150)**1.0;l=r.uniform(16,44);px,py=360+q*2*np.cos(a),360+q*2*np.sin(a);d.line([px,py,px+l*np.cos(b),py+l*np.sin(b)],fill=int(r.integers(70,255)),width=2)
    fib=blur(np.asarray(im.resize((n,n),Image.LANCZOS)).astype('f4')/255,.6);rad=np.hypot(x-180,y-180);edge=150+(noise(r,20,n)-.5)*16+(noise(r,5,n)-.5)*9
    a=np.clip((edge-rad)/2.5,0,1);lit=1-.34*np.clip(((x-180)*.5+(y-180)*.86+60)/210,0,1)-.12*np.clip((rad-110)/40,0,1);c=np.array([.97,.975,.96])*(lit*(.9+.16*fib))[...,None];c[...,2]+=.05*(1-lit)
    out(c.astype('f4'),a,'yeti',(220,220))
def gargoyle():
    r=np.random.default_rng(5);t=np.linspace(-2.2,4.6,60);ring=[(630+470*np.cos(k)*(1+.012*i/10),600+330*np.sin(k)*(1+.004*i),34+34*np.sin(i/60*3.14)) for i,k in enumerate(t)]
    a=np.maximum(poly(ribbon(curve(ring))),np.maximum(poly(ribbon(curve([(250,250,20),(600,560,74),(1010,960,14)]))),poly(ribbon(curve([(1010,240,16),(650,590,70),(240,980,12)])))))
    a=warp(a,(noise(r,12)-.5)*12,(noise(r,12)-.5)*12);cut=(noise(r,2.4)*.55+noise(r,9)*.45)>.33;lines=np.zeros((N,N),'f4')
    im=Image.new('L',(N,N));d=ImageDraw.Draw(im)
    for _ in range(320):
        px,py=r.uniform(80,1180,2);l=r.uniform(20,80);d.line([px,py,px+l,py+l*r.uniform(.6,1.1)],fill=255,width=int(r.integers(2,5)))
    a=a*(.94*cut+.06)*(1-np.asarray(im).astype('f4')/255*.9);dark=np.roll(a,(9,7),(0,1))
    P=Pic();P.lay('#1d1917',dark);P.lay('#e33a22',a);out(P.c,P.a,'gargoyle',(720,620),(60,120,1200,1100))
def kraken():
    H=R.H;wood=np.zeros((H,H),'f4');res=[]
    for bg in (0.,1.): p=R.wave(np.full((H,H,3),bg,'f4'),wood,880,330,560,('#6f97a8','#a9c3c4'),False,5);p=R.wave(p,wood,1010,370,640,('#3f6f91','#8db0bd'),True,7);res.append(R.wave(p,wood,1180,300,470,('#27517a','#6f97ad'),False,9))
    a=1-(res[1]-res[0]).mean(2).clip(0,1);rgb=res[0]/np.maximum(a,1e-3)[...,None];out(rgb,a,'kraken',(860,860),(0,460,1024,1484))
def lava():
    r=np.random.default_rng(6);P=Pic();h=np.zeros((N,N),'f4')
    for y0,y1,w,cols in ((300,210,300,('#d8431b','#ff7a22','#8c1f1c')),(620,700,320,('#f08a1c','#ffd04a','#d8431b')),(1010,900,290,('#5b2440','#a32a2a','#ff6a1f'))):
        for k in range(120):
            o=(k/119-.5)*w;s=r.uniform(-60,40)-abs(o)*.25;x0,x1=70+r.uniform(0,70)+abs(o)*.3,1190+s;c=[(x0,y0+o,0),(420,y0+(y1-y0)*.2+o+18*np.sin(k/9),0),(830,y0+(y1-y0)*.75+o-14*np.sin(k/7),0),(x1,y1+o,0)]
            m=Image.new('L',(N,N));ImageDraw.Draw(m).line([tuple(q[:2]) for q in curve(c,14)],fill=255,width=int(r.integers(4,9)));m=np.asarray(m).astype('f4')/255
            t=r.random();col=np.array([int(cols[0 if t<.5 else 1 if t<.8 else 2][i:i+2],16)/255 for i in (1,3,5)])*r.uniform(.86,1.12);on=m>.5;P.c[on]=col.clip(0,1);P.a[on]=1;h[on]=r.uniform(.2,.9)
    h=blur(h,1.5);lit=np.roll(h,(2,2),(0,1))-np.roll(h,(-2,-2),(0,1));P.c=(P.c*(1-.55*lit)[...,None]+np.clip(-lit-.12,0,1)[...,None]*.45).clip(0,1);out(P.c,blur(P.a,.8),'lava',(800,800),q=76)
def storm():
    r=np.random.default_rng(9);P=Pic();cols=['#f3e3b0','#d9a441','#8fc0c9','#3b57c9','#8a4fd0','#e8d9a8','#5fb3d6']
    for ring,(q,m,s) in enumerate(((170,7,125),(330,12,140),(478,17,146))):
        for k in range(m):
            t=(k+r.uniform(-.25,.25))/m*6.283;cx,cy=627+q*np.cos(t),627+q*np.sin(t);b=r.uniform(0,6.28);pts=[(cx+s*r.uniform(.45,1)*np.cos(b+j*6.283/4+r.uniform(-.4,.4)),cy+s*r.uniform(.45,1)*np.sin(b+j*6.283/4+r.uniform(-.4,.4))) for j in range(4)]
            a=poly(pts);inn=1-grow(1-a,7);P.lay('#14151a',a);pick=cols[r.integers(7)];col=np.array([int(pick[i:i+2],16)/255 for i in (1,3,5)],'f4');g=col*(.72+.5*noise(r,60)+.18*noise(r,5))[...,None];shine=np.clip(1-np.abs((xx-cx)+(yy-cy)*.6)/16,0,1)*.45;P.lay((g+shine[...,None]).clip(0,1),inn*.96)
    out(P.c,P.a,'storm',(820,820))
if __name__=="__main__":
    for id in sys.argv[1:] or ("yeti","gargoyle","kraken","lava","storm"): globals()[id]()
