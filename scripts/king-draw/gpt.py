"""把 GPT 畫的五隻魔王修成可以放進遊戲的原圖：收掉去背留下的淺色邊、柔化鋸齒、放大到手機上看得清楚臉。
冒汗（boss-sweat-v2.png）和抓狂（boss-rage-v2.png）的邊已經乾淨，只調位置；抓狂照原圖畫滿。
用法：python3 scripts/king-draw/gpt.py <資料夾>（裡面是 <id>/boss-smug-v2.png），結果寫在同一個資料夾，再用 scripts/king-art.py 縮圖。"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
N=1254
# side: how much of the picture to keep, smaller is larger on the phone. lift: gap under the boss.
SIDE=dict(gargoyle=1060,kraken=1040,lava=1090,storm=1040);LIFT=dict(kraken=.16);SWEAT=dict(kraken=1200)
def clean(im):
    """Paint the outer four pixels with the colour further in, then cut one pixel tighter with a soft edge."""
    a=im.getchannel('A');c=np.asarray(im.convert('RGB')).astype('f4');inner=np.asarray(a.filter(ImageFilter.MinFilter(9)))>200
    w=inner.astype('f4');col=c*w[...,None];near=[(y,x) for y in (-1,0,1) for x in (-1,0,1)]
    for _ in range(9):
        sw=sum(np.roll(w,d,(0,1)) for d in near);sc=sum(np.roll(col,d,(0,1)) for d in near);new=(w==0)&(sw>0);col[new]=sc[new]/sw[new][...,None];w[new]=1
    out=Image.fromarray(np.where((w>0)[...,None],col,c).astype('u1')).convert('RGBA')
    out.putalpha(a.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.3)).point(lambda v:max(0,min(255,int((v-60)*1.7)))));return out
def place(im,s,lift):
    im=im.crop(im.getchannel('A').getbbox());sq=Image.new('RGBA',(s,s));sq.paste(im,((s-im.width)//2,int(s*(.965-lift))-im.height));return sq.resize((N,N),Image.LANCZOS)
def fox(d):
    """The fox comes with clean edges. Her other two pictures are cut close and made as large as the calm one."""
    for mood,s in (('sweat',1130),('rage',1106)):
        im=Image.open(d/f'boss-{mood}-v2.png').convert('RGBA');im=im.crop(im.getchannel('A').getbbox());s=max(s,*im.size);sq=Image.new('RGBA',(s,s))
        sq.paste(im,((s-im.width)//2,2 if mood=='rage' else s-im.height));sq.resize((N,N),Image.LANCZOS).save(d/f'boss-{mood}.png')
    Image.open(d/'kitsune-m.png').save(d/'boss-smug.png');Image.open(d/'boss-bg.png').save(d/'background.png')
def main(root):
    if (root/'fox').exists(): fox(root/'fox')
    for id,s in SIDE.items():
        if not (root/id).exists(): continue
        d=root/id;load=lambda mood:Image.open(d/f'boss-{mood}-v2.png').convert('RGBA')
        place(clean(load('smug')),s,LIFT.get(id,0)).save(d/'boss-smug.png');place(load('sweat'),SWEAT.get(id,s),0).save(d/'boss-sweat.png');load('rage').save(d/'boss-rage.png')
if __name__=='__main__': main(Path(sys.argv[1]))
