"""四隻用程式畫的魔王共用的筆刷。需要 Pillow 和 numpy。
用法：python3 scripts/king-draw/<id>.py <輸出資料夾> [smug|sweat|rage …]，再用 scripts/king-art.py 縮圖放進遊戲。"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
N=1254
def noise(rng,scale,n=N,m=None):
    m=m or n; a=rng.random((max(2,int(m/scale)+2),max(2,int(n/scale)+2))).astype('f4')
    return np.asarray(Image.fromarray(a).resize((n,m),Image.BICUBIC)).clip(0,1)
def fbm(rng,scale,n=N,oct=4):
    o=np.zeros((n,n),'f4');t=0
    for i in range(oct):
        w=.5**i;o+=w*noise(rng,max(1,scale/2**i),n);t+=w
    return o/t
def curve(pts,step=2.0):
    """Catmull-Rom through pts [(x,y,w)...], evenly resampled."""
    p=np.array(pts,'f8');p=np.vstack([2*p[0]-p[1],p,2*p[-1]-p[-2]]);out=[]
    for i in range(1,len(p)-2):
        t=np.linspace(0,1,60,endpoint=False)[:,None]
        a,b,c,d=p[i-1],p[i],p[i+1],p[i+2]
        out.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t**2+(-a+3*b-3*c+d)*t**3))
    o=np.vstack(out+[p[-2][None]]);L=np.r_[0,np.cumsum(np.hypot(*np.diff(o[:,:2],axis=0).T))]
    s=np.arange(0,L[-1],step);return np.stack([np.interp(s,L,o[:,k]) for k in range(o.shape[1])],1)
def normals(c):
    d=np.gradient(c[:,:2],axis=0);d/=np.hypot(*d.T)[:,None]+1e-9;return np.stack([-d[:,1],d[:,0]],1)
def ribbon(c):
    n=normals(c);w=c[:,2:3]/2;return np.vstack([c[:,:2]+n*w,(c[:,:2]-n*w)[::-1]])
def poly(p,S=2,blur=0,n=N):
    im=Image.new('L',(n*S,n*S));ImageDraw.Draw(im).polygon([(x*S,y*S) for x,y in p],fill=255)
    im=im.resize((n,n),Image.LANCZOS)
    if blur: im=im.filter(ImageFilter.GaussianBlur(blur))
    return np.asarray(im).astype('f4')/255
def blur(a,r): return np.asarray(Image.fromarray((a*255).clip(0,255).astype('u1')).filter(ImageFilter.GaussianBlur(r))).astype('f4')/255
def grow(a,r):
    im=Image.fromarray((a*255).clip(0,255).astype('u1'))
    while r>0: k=min(r,4);im=im.filter(ImageFilter.MaxFilter(2*k+1));r-=k
    return np.asarray(im).astype('f4')/255
def warp(a,dx,dy):
    y,x=np.mgrid[0:a.shape[0],0:a.shape[1]].astype('f4');x=(x+dx).clip(0,a.shape[1]-1.01);y=(y+dy).clip(0,a.shape[0]-1.01)
    x0=x.astype(int);y0=y.astype(int);fx=x-x0;fy=y-y0
    return (a[y0,x0]*(1-fx)+a[y0,x0+1]*fx)*(1-fy)+(a[y0+1,x0]*(1-fx)+a[y0+1,x0+1]*fx)*fy
class Pic:
    def __init__(s,n=N): s.c=np.zeros((n,n,3),'f4');s.a=np.zeros((n,n),'f4')
    def lay(s,col,al):
        col=np.array([int(col[i:i+2],16)/255 for i in (1,3,5)],'f4') if isinstance(col,str) else col
        al=al.clip(0,1);o=al+s.a*(1-al);k=np.where(o>0,al/np.maximum(o,1e-6),0)[...,None]
        s.c=s.c*(1-k)+col*k;s.a=o
    def under(s,col,al):
        t=Pic(len(s.a));t.lay(col,al);t.lay(s.c,s.a);s.c,s.a=t.c,t.a
    def save(s,f): Image.fromarray((np.dstack([s.c,s.a])*255).clip(0,255).round().astype('u1'),'RGBA').save(f)
def run(id,scope):
    out=Path(sys.argv[1])/id;out.mkdir(parents=True,exist_ok=True)
    for mood in sys.argv[2:] or ("smug","sweat","rage"): scope[mood]().save(out/f"boss-{mood}.png")
