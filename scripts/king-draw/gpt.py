"""把 GPT 畫的五隻魔王修成可以放進遊戲的原圖：收掉去背留下的淺色邊、柔化鋸齒、放大到手機上看得清楚臉。
冒汗和抓狂的圖還沒到之前，先用平時的圖變形、調色頂著；資料夾裡有 boss-sweat-v2.png、boss-rage-v2.png 就用那兩張。
用法：python3 scripts/king-draw/gpt.py <資料夾>（裡面是 <id>/boss-smug-v2.png），結果寫在同一個資料夾，再用 scripts/king-art.py 縮圖。"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter
N=1254
# side: how much of the picture to keep, smaller is larger on the phone. lift: gap under the boss.
SIDE=dict(yeti=1130,gargoyle=1060,kraken=1040,lava=1090,storm=1040);LIFT=dict(kraken=.16);BIG=dict(kraken=900,yeti=1080,lava=1100)
def clean(im):
    """Paint the outer four pixels with the colour further in, then cut one pixel tighter with a soft edge."""
    a=im.getchannel('A');c=np.asarray(im.convert('RGB')).astype('f4');inner=np.asarray(a.filter(ImageFilter.MinFilter(9)))>200
    w=inner.astype('f4');col=c*w[...,None];near=[(y,x) for y in (-1,0,1) for x in (-1,0,1)]
    for _ in range(9):
        sw=sum(np.roll(w,d,(0,1)) for d in near);sc=sum(np.roll(col,d,(0,1)) for d in near);new=(w==0)&(sw>0);col[new]=sc[new]/sw[new][...,None];w[new]=1
    out=Image.fromarray(np.where((w>0)[...,None],col,c).astype('u1')).convert('RGBA')
    out.putalpha(a.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.3)).point(lambda v:max(0,min(255,int((v-60)*1.7)))));return out
def place(im,s,lift,squash=1.0,wide=1.0):
    im=im.crop(im.getchannel('A').getbbox());im=im.resize((round(im.width*wide),round(im.height*squash)),Image.LANCZOS)
    sq=Image.new('RGBA',(s,s));sq.paste(im,((s-im.width)//2,int(s*(.965-lift))-im.height));return sq.resize((N,N),Image.LANCZOS)
def tone(im,sat,con,mul):
    a=im.getchannel('A');c=ImageEnhance.Contrast(ImageEnhance.Color(im.convert('RGB')).enhance(sat)).enhance(con)
    out=Image.fromarray((np.asarray(c)*np.array(mul)).clip(0,255).astype('u1')).convert('RGBA');out.putalpha(a);return out
def main(root):
    for id,s in SIDE.items():
        d=root/id;lift=LIFT.get(id,0);calm=clean(Image.open(d/'boss-smug-v2.png').convert('RGBA'));place(calm,s,lift).save(d/'boss-smug.png')
        for mood,shape,look in (('sweat',(.93,1.03),(.72,.96,(.97,1.0,1.06))),('rage',(1.0,1.0),(1.35,1.12,(1.12,.93,.9)))):
            own=d/f'boss-{mood}-v2.png'
            if own.exists(): place(clean(Image.open(own).convert('RGBA')),s if mood=='sweat' else N,lift).save(d/f'boss-{mood}.png')
            else: place(tone(calm,*look),s if mood=='sweat' else BIG.get(id,1010),lift,*shape).save(d/f'boss-{mood}.png')
if __name__=='__main__': main(Path(sys.argv[1]))
