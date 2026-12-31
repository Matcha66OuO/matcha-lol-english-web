"""攻擊特效用的圖：月影刺客的一刀、考場幽靈的大叉和板擦。用法：python3 scripts/king-draw/blows.py（直接寫進 src/assets/kings）"""
import sys
from pathlib import Path
OUT=str(Path(__file__).resolve().parents[2]/"src/assets/kings")+"/"
from art import *
import shade as K, ghost as C
def out(P,f,size,box=None):
    im=Image.fromarray((np.dstack([P.c,P.a])*255).clip(0,255).round().astype('u1'),'RGBA')
    if box: im=im.crop(box)
    im.resize(size,Image.LANCZOS).save(OUT+f,"WEBP",quality=80,method=6,alpha_quality=80)
# one cut from the upper right to the lower left, and what it throws
P=Pic();r=np.random.default_rng(2)
ink=K.brush([(1230,60,40),(960,330,210),(640,650,300),(300,960,230),(20,1210,30)],dry=.30,bristles=330,load=1.15,seed=5)
ink=np.maximum(ink,K.brush([(1200,190,14),(900,520,80),(600,820,96),(330,1120,20)],dry=.42,bristles=100,seed=6))
ink=np.maximum(ink,K.splash([(330,900,190,80),(880,420,190,70),(200,1100,110,40),(620,640,330,90)],7))
ink=warp(ink,(noise(K.rng,14)-.5)*3,(noise(K.rng,14)-.5)*3);P.lay('#efe6d2',blur(grow(ink,4),2)*.55);P.lay('#121113',ink);out(P,"shade/blow.webp",(760,760))
# a cross nobody can argue with
P=Pic();x=[[(170,190),(520,560),(1090,1080)],[(1080,150),(700,560),(150,1100)]]
P.lay(C.board,blur(C.chalk(x,86,1.1,3,16),5)*.5);P.lay('#d9708c',C.chalk(x,46,.5,3,18)*.7);P.lay(C.K,C.chalk(x,24,.62,7,42));P.lay('#f3f1e8',C.chalk([[(150,170),(190,150)],[(1100,130),(1130,170)]],20,1,2,5))
for cx,cy,s in ((600,560,150),(260,300,70),(960,900,80)): P.under(np.array([.95,.94,.9],'f4'),np.clip(1.1-np.hypot(*(np.mgrid[0:N,0:N][::-1]-np.array([cx,cy])[:,None,None]))/(s*2.4),0,1)*(noise(C.rng,3)>.45)*.5)
out(P,"ghost/blow.webp",(640,640))
# the board eraser: a wooden back on worn felt
P=Pic();top=[(210,470),(900,380),(1060,500),(370,600)];side=[(210,470),(370,600),(380,700),(215,565)];front=[(370,600),(1060,500),(1068,600),(380,700)];fl=[(215,565),(380,700),(1068,600),(1062,700),(385,810),(222,660)]
for q,c,h in ((fl,'#4a5a60','#c7d3d6'),(side,'#7a4f2a',C.Y),(front,'#8c5c30',C.Y),(top,'#a87443',C.Y)):
    m=poly(q);P.lay(C.board,blur(grow(m,8),2));P.lay(c,m);P.lay(h,C.hatch(m,-.15 if q is not fl else 1.4,18,12,.45)*.55);P.lay(C.W,C.chalk(C.pg(q),13,1,2,5))
out(P,"ghost/eraser.webp",(300,170),(180,360,1100,881))
