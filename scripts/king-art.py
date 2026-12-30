"""把魔王原圖縮小、切臉、替蠟封上色，放進 src/assets/kings/<id>/，頭像放進 src/art/avatar/。需要 Pillow 和 numpy。
用法：python3 scripts/king-art.py <原圖資料夾> <id> [<id> …]
原圖資料夾要有 <id>/background.png、boss-smug.png、boss-sweat.png、boss-rage.png 和 seal-blank/seal-*.png。
沒有 box 的魔王（史萊姆），表情是整張圖。還沒畫好的表情會先略過。"""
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
def nib(d):
    poly(d, [(0, 138), (-70, 8), (-46, -98), (46, -98), (70, 8)]); dot(d, 0, -4, 19, 0); poly(d, [(-5, 0), (5, 0), (3, 138), (-3, 138)], 0); poly(d, [(-46, -132), (46, -132), (46, -112), (-46, -112)])

# box: the part of the body picture that differs between faces. head: the square used for the avatar.
KINGS = {
    "slime": dict(head=(327, 494, 927, 1094), wax="#1f9fe6", emblem=moon),
    "worm": dict(box=(296, 48, 952, 544), head=(190, 0, 1000, 810), wax="#5f9f26", emblem=book),
    "mummy": dict(head=(360, 0, 1010, 650), wax="#d99a2b", emblem=receipt),
    "gargoyle": dict(head=(300, 0, 950, 650), wax="#8a6fd6", emblem=quote),
    "ink": dict(box=(524, 204, 764, 396), head=(380, 0, 900, 520), wax="#1c86ee", emblem=nib),
    "vampire": dict(box=(488, 112, 864, 424), head=(400, 0, 930, 530)),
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

def main(root, ids):
    for id in ids:
        king, src, out = KINGS[id], root/id, OUT/id
        scene, smug = Image.open(src/"background.png").convert("RGB"), Image.open(src/"boss-smug.png").convert("RGBA")
        save(scene.resize((860, 1528), Image.LANCZOS), out/"scene.webp", 72)
        save(smug.resize((940, 940), Image.LANCZOS), out/"body.webp", 80)
        save(smug.resize((224, 224), Image.LANCZOS), out/"thumb.webp", 78)
        # The monthly boss gives a frame instead, and a boss that is not finished cannot give anything yet.
        if id != "ink" and (src/"boss-rage.png").exists():
            save(smug.crop(king["head"]).resize((288, 288), Image.LANCZOS), OUT.parent.parent/f"art/avatar/avatar-king-{id}.webp", 78)
        for face in ("sweat", "rage"):
            if not (src/f"boss-{face}.png").exists():
                print(id, face, "還沒有圖"); continue
            image = Image.open(src/f"boss-{face}.png").convert("RGBA")
            if not king.get("box"):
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
