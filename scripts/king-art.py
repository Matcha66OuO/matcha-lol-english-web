"""把魔王原圖縮小、切臉、替蠟封上色，放進 src/assets/kings/<id>/，頭像放進 src/art/avatar/。需要 Pillow 和 numpy。
用法：python3 scripts/king-art.py <原圖資料夾> <id> [<id> …]
原圖資料夾要有 <id>/background.png、boss-smug.png、boss-sweat.png、boss-rage.png 和 seal-blank/seal-*.png。
石像鬼、海妖、熔岩巨像、雷霆龍王的原圖是 GPT 畫的，先用 scripts/king-draw/gpt.py 修邊，場景由 rooms.py 畫。九尾妖狐也是，邊已經乾淨，gpt.py 只調大小。
表情只換 box 裡的臉；whole 列的表情（例如史萊姆抓狂）是整張圖。
木乃伊、九頭蛇、月影刺客、考場幽靈的原圖由 scripts/king-draw/ 畫出來。"""
import math, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parent.parent / "src/assets/kings"
SEAL = (252, 102, 992, 1134)      # same crop for every seal
CX, CY, S = 625, 452, 3           # middle of the wax disc; emblems are drawn S times larger

def dot(d, x, y, r, v=255): d.ellipse([S*(x-r), S*(y-r), S*(x+r), S*(y+r)], fill=v)
def poly(d, pts, v=255): d.polygon([(S*x, S*y) for x, y in pts], fill=v)
def star(d, x, y, r): poly(d, [(x+(r if i % 2 == 0 else r*.36)*math.sin(i*math.pi/4), y-(r if i % 2 == 0 else r*.36)*math.cos(i*math.pi/4)) for i in range(8)])
def moon(d):
    dot(d, -8, 8, 112); dot(d, 42, -26, 98, 0); star(d, 58, -34, 48)
def book(d):
    poly(d, [(-112, -62), (-6, -40), (-6, 82), (-112, 60)]); poly(d, [(112, -62), (6, -40), (6, 82), (112, 60)])
    for y in (-22, 8, 38): poly(d, [(-94, y-4), (-24, y+11), (-24, y+18), (-94, y+3)], 0); poly(d, [(94, y-4), (24, y+11), (24, y+18), (94, y+3)], 0)
def receipt(d):
    poly(d, [(-66, -112), (66, -112), (66, 100), (44, 78), (22, 100), (0, 78), (-22, 100), (-44, 78), (-66, 100)])
    for y, w in ((-80, 44), (-46, 44), (-12, 26), (22, 44)): poly(d, [(-44, y), (w, y), (w, y+12), (-44, y+12)], 0)
def quote(d):
    for x in (-56, 56): dot(d, x, -8, 44); poly(d, [(x+44, -12), (x+40, 40), (x-22, 88), (x-30, 74), (x+4, 24)])
def fox(d):                        # her mask: two ears, a pointed chin, slanted eyes
    poly(d, [(-96, -118), (-34, -62), (34, -62), (96, -118), (104, -4), (58, 62), (0, 118), (-58, 62), (-104, -4)])
    for x in (-1, 1): poly(d, [(x*80, -84), (x*50, -50), (x*84, -36)], 0); poly(d, [(x*72, -14), (x*20, 20), (x*52, 24)], 0)
    poly(d, [(-13, 74), (13, 74), (0, 92)], 0); poly(d, [(-9, -60), (9, -60), (0, -18)], 0)
def bars(d):
    for x, top in ((-92, 30), (-30, -18), (32, -66)): poly(d, [(x, top), (x+44, top), (x+44, 92), (x, 92)])
    poly(d, [(-100, -8), (-14, -72), (4, -56), (52, -104), (40, -116), (114, -122), (104, -50), (92, -64), (4, 20-44), (-14, -40), (-92, 16)])
def crescent(d):
    dot(d, -6, 0, 114); dot(d, 40, -22, 96, 0)
def clock(d):
    dot(d, 0, 0, 112); dot(d, 0, 0, 88, 0); poly(d, [(-9, -66), (9, -66), (9, 6), (-9, 6)]); poly(d, [(-4, -8), (52, 28), (42, 44), (-9, 9)]); dot(d, 0, 0, 14)
def anchor(d):
    dot(d, 0, -92, 30); dot(d, 0, -92, 14, 0); poly(d, [(-11, -66), (11, -66), (11, 100), (-11, 100)]); poly(d, [(-54, -44), (54, -44), (54, -24), (-54, -24)])
    dot(d, 0, 12, 102); dot(d, 0, 0, 84, 0); poly(d, [(-120, -100), (120, -100), (120, 22), (-120, 22)], 0)
    dot(d, 0, -92, 30); dot(d, 0, -92, 14, 0); poly(d, [(-11, -66), (11, -66), (11, 106), (-11, 106)]); poly(d, [(-54, -44), (54, -44), (54, -24), (-54, -24)])
    for x in (-1, 1): poly(d, [(x*118, 34), (x*94, -14), (x*66, 30)])
def key(d):
    dot(d, 0, -62, 54); dot(d, 0, -62, 26, 0); poly(d, [(-12, -12), (12, -12), (12, 116), (-12, 116)]); poly(d, [(12, 50), (52, 50), (52, 70), (12, 70)]); poly(d, [(12, 88), (62, 88), (62, 112), (12, 112)])
def bolt(d):
    poly(d, [(34, -126), (-66, 16), (-10, 16), (-36, 124), (70, -28), (12, -28)])
def nib(d):
    poly(d, [(0, 138), (-70, 8), (-46, -98), (46, -98), (70, 8)]); dot(d, 0, -4, 19, 0); poly(d, [(-5, 0), (5, 0), (3, 138), (-3, 138)], 0); poly(d, [(-46, -132), (46, -132), (46, -112), (-46, -112)])

# box: the part of the body picture that differs between faces. head: the square used for the avatar.
KINGS = {
    "slime": dict(box=(468, 724, 740, 864), whole=("rage",), head=(327, 494, 927, 1094), wax="#1f9fe6", emblem=moon),
    "worm": dict(box=(496, 144, 872, 340), whole=("rage",), head=(300, 0, 960, 660), wax="#a32f35", emblem=book),
    "mummy": dict(whole=("sweat", "rage"), head=(250, 20, 880, 650), wax="#d99a2b", emblem=receipt),
    "fox": dict(whole=("sweat", "rage"), head=(410, 5, 800, 395), wax="#c2409c", emblem=fox),
    "hydra": dict(whole=("sweat", "rage"), head=(360, 40, 860, 540), wax="#2f8f62", emblem=bars),
    "gargoyle": dict(whole=("sweat", "rage"), head=(440, 40, 1000, 600), wax="#8a6fd6", emblem=quote),
    "shade": dict(whole=("sweat", "rage"), head=(190, 60, 910, 780), wax="#a8322a", emblem=crescent),
    "ghost": dict(whole=("sweat", "rage"), head=(260, 60, 960, 760), wax="#5f62d8", emblem=clock),
    "kraken": dict(whole=("sweat", "rage"), head=(360, 430, 800, 870), wax="#e0503c", emblem=anchor),
    "lava": dict(whole=("sweat", "rage"), head=(440, 50, 880, 490), wax="#e8641c", emblem=key),
    "storm": dict(whole=("sweat", "rage"), head=(420, 10, 960, 550), wax="#9a3fe0", emblem=bolt),
    "ink": dict(box=(524, 204, 764, 396), whole=("rage",), head=(380, 0, 900, 520), wax="#1c86ee", emblem=nib),
    "vampire": dict(box=(488, 112, 864, 424), whole=("rage",), head=(400, 0, 930, 530)),
}

def save(image, path, quality):
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, "WEBP", quality=quality, method=6, alpha_quality=85)

def wax(source, color, emblem):
    seal = source.convert("RGBA")
    mask = Image.new("L", (300*S, 300*S), 0)
    pen = ImageDraw.Draw(mask)
    class Shifted:                 # emblems are drawn around (0, 0)
        def ellipse(self, b, fill): pen.ellipse([v+150*S for v in b], fill=fill)
        def polygon(self, p, fill): pen.polygon([(x+150*S, y+150*S) for x, y in p], fill=fill)
    emblem(Shifted())
    mask = mask.resize((300, 300), Image.LANCZOS)
    full = Image.new("L", seal.size, 0); full.paste(mask, (CX-150, CY-150))
    m = np.asarray(full.filter(ImageFilter.GaussianBlur(1)), float)/255
    edge = np.roll(m, (7, 7), (0, 1))
    light, dark = np.clip(m-edge, 0, 1), np.clip(edge-m, 0, 1)
    a = np.asarray(seal, float)
    lum = np.clip((a[..., :3].mean(2)/255-.42)/.55, 0, 1)
    yy, xx = np.mgrid[:lum.shape[0], :lum.shape[1]]
    disc = np.clip((206-np.hypot(xx-CX, yy-CY))/6, 0, 1)
    lum = np.clip(lum**1.5*(1-.45*disc)*(1-.5*dark), 0, 1)
    def tint(color, t, mid=.6):    # black, the colour itself, then white
        c = np.array([int(color[i:i+2], 16) for i in (1, 3, 5)], float)
        t = t[..., None]
        return np.where(t < mid, c*.14+c*.86*t/mid, c+(255-c)*np.clip((t-mid)/(1-mid), 0, 1)**1.5)
    gold = tint("#f4b93a", np.clip(lum*1.5+.45*light, 0, 1))
    rgb = tint(color, lum)*(1-m[..., None])+gold*m[..., None]
    return Image.fromarray(np.dstack([rgb, a[..., 3]]).clip(0, 255).astype("uint8"), "RGBA")

def soften(image, reach=44):
    """A cape that runs out of the picture ends in a straight cut. Fade it out where it touches a side or the bottom."""
    a = np.asarray(image, float).copy()
    h, w = a.shape[:2]
    sides = ((a[:, :4], np.arange(w)[None, :]), (a[:, -4:], np.arange(w)[None, ::-1]), (a[-4:], np.arange(h)[::-1, None]))
    ramp = np.minimum.reduce(np.broadcast_arrays(np.full((h, w), reach), *(far for edge, far in sides if edge[..., 3].max() > 40)))
    a[..., 3] *= np.clip(ramp/reach, 0, 1)
    return Image.fromarray(a.astype("uint8"), "RGBA")

def main(root, ids):
    for id in ids:
        king, src, out = KINGS[id], root/id, OUT/id
        scene, smug = Image.open(src/"background.png").convert("RGB"), Image.open(src/"boss-smug.png").convert("RGBA")
        save(scene.resize((860, 1528), Image.LANCZOS), out/"scene.webp", 72)
        smug = soften(smug)
        save(smug.resize((940, 940), Image.LANCZOS), out/"body.webp", 80)
        save(smug.resize((224, 224), Image.LANCZOS), out/"thumb.webp", 78)
        if id != "ink":            # the monthly boss gives a frame instead
            save(smug.crop(king["head"]).resize((288, 288), Image.LANCZOS), OUT.parent.parent/f"art/avatar/avatar-king-{id}.webp", 78)
        for face in ("sweat", "rage"):
            image = soften(Image.open(src/f"boss-{face}.png").convert("RGBA"))
            if face in king.get("whole", ()):
                save(image.resize((940, 940), Image.LANCZOS), out/f"{face}.webp", 80); continue
            x0, y0, x1, y1 = king["box"]
            differs = np.abs(np.asarray(image, int)-np.asarray(smug, int)).max(2) > 24
            differs[y0:y1, x0:x1] = False
            assert not differs.any(), f"{id} {face}: {differs.sum()} pixels differ outside the face box"
            save(image.crop(king["box"]).resize((round((x1-x0)*.75), round((y1-y0)*.75)), Image.LANCZOS), out/f"{face}.webp", 84)
        for stage in ("intact", "cracked", "shattered"):
            own = src/f"seal-{stage}.png"
            seal = Image.open(own) if own.exists() else wax(Image.open(root/f"seal-blank/seal-{stage}.png"), king["wax"], king["emblem"])
            save(seal.crop(SEAL).resize((222, 310), Image.LANCZOS), out/f"seal-{stage}.webp", 84)
        print(id, sum(f.stat().st_size for f in out.iterdir())//1024, "KB")

if __name__ == "__main__":
    main(Path(sys.argv[1]), sys.argv[2:])
