"""整個遊戲的音效。每個聲音由好幾層疊成：真實錄音（撞擊、紙、玻璃、水、貓……）、自己合成的低音、真實樂器彈的旋律。

用法：python3 scripts/sound/make.py <錄音資料夾> [名稱 …] [--wav <資料夾>]
寫進 src/assets/sfx/<名稱>.mp3。錄音是這三個 npm 套件解開後的資料夾，聲音全部是 CC0：
  game-sound-effects@0.2.6、@fastmotion/sfx@0.7.0、media-cut-workbench-sounds-sfx@0.1.0
樂器音色是 FluidR3_GM（MIT，Frank Wen）；Ubuntu 裝 fluidsynth、fluid-soundfont-gm。另外要 numpy、scipy、ffmpeg。
時間對齊畫面：輕打 .06 秒打到、被打 .2 秒打到、破封 .62 秒落下、倒地 .93 秒落地。"""
import subprocess, sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
import tools
from tools import air, band, band_of, beep, bubble, fade, high, library, loudness, master, mix, pebble, rec, ring, room, sat, scatter, shard, SR, sweep, swing, T, thump

OUT = Path(__file__).resolve().parents[2] / "src/assets/sfx"
SOUNDS = {}  # 名稱：(做法, 響度)
def sound(name, loud=-9.):
    def add(make): SOUNDS[name] = (make, loud); return make
    return add
GLOCK, BOX, VIBES, MARIMBA, XYLO, TUBULAR, HARP, PIZZ, STRINGS, TIMPANI, TRUMPET, HORN, BRASS, KALIMBA, CELESTA, BASS, CHOIR = 9, 10, 11, 12, 13, 14, 46, 45, 48, 47, 56, 60, 61, 108, 8, 32, 52
def chord(at, program, pitches, length, force): return [(at, program, p, length, force) for p in pitches]
def run(at, step, program, pitches, length, force): return [(at + i * step, program, p, length, force) for i, p in enumerate(pitches)]

# ---------- 打擊（魔王對決、單字亂鬥）
def light(k):
    return room(mix(.7, (0, swing(.07, 1500, 7000), .3, (-.4, .4, 0)[k]), (.055, rec(f"impactPunch_medium_00{k}"), 1.), (.055, rec("impact-medium-hard", (1, .92, 1.1)[k]), .55),
        (.055, rec(("slap-1", "wood_chop-2", "wood_chop-4")[k]), .5), (.055, thump((210, 190, 230)[k], 72, .09), .6)), .16, .1)
def heavy(k):
    return room(mix(1., (0, swing(.07, 700, 4600), .4), (.055, rec(f"impactPunch_heavy_00{k}"), 1.), (.055, rec("impact-heavy-hard", (1, .9)[k]), .8), (.055, rec(("ground_slam-1", "ground_slam-3")[k]), .7),
        (.055, thump(180, 56, .17), .7), *scatter(9, .1, .45, pebble, .2)), .28, .17)
for k in range(3): SOUNDS[f"hit{k + 1}"] = (lambda k=k: light(k), -9.)
for k in range(2): SOUNDS[f"heavy{k + 1}"] = (lambda k=k: heavy(k), -7.5)

@sound("seal", -10)
def _(): return room(mix(.8, (0, rec("wood_chop-2"), .7), (0, rec("ice-4"), .8), (.004, rec("impactPlank_medium_000"), .6), (.03, rec("impactGlass_light_001"), .4, -.4), (.07, rec("impactGlass_light_003", 1.2), .35, .4), *scatter(16, .04, .4, shard, .12), *scatter(12, .03, .35, pebble, .2)), .2, .15)
@sound("slash", -6.5)
def _():
    return room(mix(1.8, (.04, rec("drawKnife2"), .3, .2), (.1, swing(.3, 380, 8000, .84, .2), .8), (.34, rec("knifeSlice2", .85), .55, -.2), (.34, ring([1180, 1893, 2741, 3310, 4627], 1., .26, [.5, .9, .8, .6, .4]), .07, .3),
        (.615, rec("impactPunch_heavy_001"), 1.), (.615, rec("impact-deep-hard"), .8), (.615, rec("ground_slam-2"), .8), (.62, rec("impact-heavy-hard", .85), .7), (.615, thump(170, 48, .3, .8), .7), (.64, rec("ice-2", d=.9), .3), *scatter(20, .68, 1.3, pebble, .22)), .5, .22)
@sound("maul", -8.5)
def _():
    return room(mix(1.1, (0, swing(.2, 220, 2300, .88, .24), .6), (0, rec("roar-4", .85, d=.4), .3), (.195, rec("impactPunch_heavy_004", .92), 1.), (.195, rec("impact-heavy-hard", .85), .7), (.2, rec("slap-1", .8), .4), (.2, rec("paper-3", 1.3, start=.1, d=.22), .3, .3), (.195, thump(140, 46, .2), .6)), .28, .15, 3800)
@sound("smash", -7)
def _():
    return room(mix(1.7, (0, swing(.2, 130, 1700, .88, .26), .8), (0, rec("roar-4", .7, d=.5), .4), (.195, rec("impactPunch_heavy_002", .85), 1.), (.195, rec("cinematic-slam-big", 1.15, d=1.1), .6), (.195, rec("ground_slam-1", .85), .9), (.2, rec("impact-heavy-hard", .75), .8), (.195, thump(130, 42, .32, .8), .7), *scatter(26, .28, 1.1, pebble, .28)), .5, .22, 4500)
@sound("roar", -8)
def _(): return room(mix(1.9, (0, rec("roar-2", 1.25, start=.25, d=1.3, dull=2400), .9), (.05, rec("roar-1", .9, d=1.3, dull=2400), .6, .2), (.1, rec("roar-5", .7), .5, -.3), (0, rec("cinematic-drum-big", d=1.), .35)), .6, .2, 4200)
@sound("topple", -8)
def _():
    return room(mix(2.3, (0, rec("creak2", .8, d=.5), .35, -.3), (.25, rec("creak1", .7, d=.4), .25, .3), (.4, swing(.5, 1000, 200, .8, .4), .5), (.93, rec("impact-deep-hard", .85), 1.), (.93, rec("ground_slam-1", .8), .9), (.93, rec("doorClose_4", .8), .6), (.94, rec("cinematic-slam-big", d=1.), .5), (.93, thump(120, 40, .35, .8), .7), *scatter(28, 1., 1.7, pebble, .28)), .55, .22, 4500)
# 連擊往上爬的音。三個起點，中間的音高用播放速度調，才不會變細。
for k, pitch in enumerate((72, 84, 96)):
    SOUNDS[f"note{k + 1}"] = (lambda p=pitch: room(band_of([(0, MARIMBA, p, .3, 110), (0, VIBES, p, .3, 70), (0, GLOCK, p, .3, 52)], .5)[:int(.62 * SR)], .25, .1), -13.)
@sound("blast", -9)
def _():
    top = band_of(run(0, .045, HARP, (72, 76, 79, 84, 88), .5, 105) + run(0, .045, GLOCK, (84, 88, 91, 96, 100), .5, 80) + chord(.2, BRASS, (60, 67, 72), .22, 80), .5)
    return room(mix(1.3, (0, rec("celebration-popper", d=.5), .7), (0, rec("impactPunch_heavy_003"), .8), (0, thump(200, 60, .15), .5), (.02, top, .75)), .4, .16)
@sound("hurt", -10)
def _(): return room(mix(.6, (0, rec("impactPunch_medium_002", .85), 1.), (0, rec("impact-light-soft", .8), .7), (0, thump(150, 55, .14), .6), (.02, rec("notification-failure-knock", .8), .35)), .16, .1, 3000)
@sound("finale", -7)
def _():
    top = band_of(run(.18, .07, HARP, (60, 64, 67, 72, 76, 79, 84), .9, 110) + run(.18, .07, GLOCK, (72, 76, 79, 84, 88, 91, 96), .9, 85) + chord(.62, BRASS, (55, 60, 64, 67, 72), .7, 105) + [(.62, TIMPANI, 36, .8, 115), (.62, "drum", 49, 1., 100)], 1.)
    return room(mix(2.4, (0, rec("impactPunch_heavy_000"), 1.), (0, rec("cinematic-slam-big", d=.9), .6), (0, rec("ground_slam-2"), .8), (0, thump(180, 44, .3, .8), .7), (0, top, .8)), .6, .18)
for name, key, loud in (("kick", 36, -15), ("snare", 38, -14), ("hat", 42, -20), ("clap", 39, -15)):
    SOUNDS[name] = (lambda key=key: band_of([(0, "drum", key, .1, 118)], .25)[:int(.28 * SR)], loud)
SOUNDS["bass"] = (lambda: band_of([(0, 38, 43, .2, 110)], .12), -19.)

# ---------- 每隻魔王自己的聲音：打你、被你打、倒下
@sound("printer", -10)
def _(): return room(mix(1.7, *[(.2 + i * .05, rec(f"typewriter-{i % 4 + 1}", R(.95, 1.1), d=.1), .6, -.3 + i * .06) for i in range(10)], (.2, rec("112-receipt", d=.55), .4), (.72, rec("money-register", d=.4), .35), (1.08, rec("paper-2", 1.1), .8)), .15, .1)
@sound("stamp", -9)
def _(): return room(mix(.6, (.03, swing(.05, 500, 2000), .2), (.08, rec("impactWood_medium_001"), 1.), (.08, rec("bookPlace1"), .8), (.08, thump(180, 70, .08), .5), (.2, rec("foley-paper-touch"), .3)), .15, .12, 4000)
@sound("shredder", -11)
def _():
    t = T(1.15); motor = band(sat(sum(np.sin(2 * np.pi * f * t) for f in (98, 196.7, 295, 402)), 3), 90, 2600)
    return room(mix(1.5, (.08, fade(motor, .08, .3), .25), (.1, rec("163-paper-tear", 1.1, d=1.05), .7), *[(.1 + i * .035, rec("scissors-1", R(.9, 1.3), d=.06), .3 * (1 - i / 40), R(-.5, .5)) for i in range(29)]), .15, .1)
@sound("crash", -10)
def _(): return room(mix(1.2, (.2, rec("digital-denied", 1.1, d=.12), .7), (.38, rec("digital-denied", 1.1, d=.12), .7), (.56, rec("digital-denied", .8, d=.35), .8), (.56, rec("impactPunch_medium_001"), .8), (.56, thump(150, 50, .14), .5), (.58, rec("digital-corrupt", d=.35), .3)), .14, .1)
@sound("glitch", -9.5)
def _(): return room(mix(.6, (.055, rec("impactPunch_medium_003"), 1.), (.055, thump(220, 75, .08), .5), (.07, rec("digital-glitch-clear"), .6, .3), (.17, rec("digital-glitch-subtle", 1.3), .5, -.4), (.055, rec("impact-medium-hard"), .5)), .12, .08)
@sound("powerOff", -10)
def _(): return room(mix(1.4, (.1, rec("digital-power-down"), .9), (.1, rec("digital-static", d=.3), .4), (.1, rec("impactPunch_medium_000"), .7), (.12, sweep(1800, 40, .16, .8, .35), .25), (.75, rec("mechanical-switch-heavy"), .5)), .3, .15)
@sound("chalk", -11)
def _():
    taps = [(.2 + i * .07, rec("impactWood_light_000", 1.7 + i * .1), .7, -.4 + i * .4) for i in range(3)]
    strokes = [(.44 + i * .09, rec("scratch_004", 1.2 + i * .12, d=.08), .55, -.4 + i * .25) for i in range(4)]
    cross = [(at, rec(name, rate), gain) for at, gain, rate in ((.8, .8, .9), (.93, .9, .8)) for name in ("scratch_004",)]
    return room(mix(1.4, *taps, *strokes, *cross, (.8, rec("impactWood_medium_002"), .7), (.93, rec("impactWood_medium_000"), .8)), .3, .18)
@sound("eraser", -11)
def _(): return room(mix(.8, (.055, rec("impactPunch_medium_004"), .9), (.055, thump(190, 75, .07), .5), (.09, rec("foley-fabric-slide", 1.7), .7, -.4), (.23, rec("foley-fabric-slide", 1.9, back=True), .7, .4), (.36, rec("foley-fabric-slide", 1.6), .6)), .15, .1, 3500)
@sound("bell", -10)
def _(): return room(band_of([(.1, TUBULAR, 76, .6, 110), (.42, TUBULAR, 72, .6, 110), (.74, TUBULAR, 74, .6, 110), (1.06, TUBULAR, 67, 1.4, 115)], .5), .7, .16)
@sound("inkCut", -8.5)
def _(): return room(mix(1.4, (.1, swing(.18, 600, 9000, .85, .2), .7), (.24, rec("knifeSlice", .9, start=.12), .8), (.245, rec("impactPunch_medium_002"), .8), (.25, thump(190, 60, .12), .5), (.34, rec("squish-3", .7), .6, -.4), (.44, rec("squish-4", .7), .5, .4), (.5, rec("splash-1", .8, d=.4), .6), (.52, rec("impactSoft_heavy_001"), .5)), .32, .18)
@sound("drip", -10)
def _(): return room(mix(.8, (.055, rec("impactPunch_medium_001"), .9), (.055, thump(210, 74, .08), .5), (.07, rec("splash-4"), .6), (.15, bubble(480, 1350, .08), .5, -.3), (.25, bubble(360, 900, .09), .35, .3)), .4, .2)
@sound("sliced", -8)
def _(): return room(mix(2., (0, swing(.15, 900, 12000, .8), .5), (.08, rec("knifeSlice2"), 1.), (.09, rec("drawKnife3"), .4), (.09, ring([2093, 3322, 4978, 6890], 1., .36, [1, .7, .5, .3]), .16), (.55, rec("cloth1", .9), .3), (.84, rec("impactPunch_heavy_003", .85), 1.), (.84, rec("doorClose_4", .85), .5), (1., rec("impactPunch_heavy_000", .8), .7, .3), (.84, thump(120, 46, .25, .6), .5)), .5, .2)
@sound("omikuji", -9.5)
def _(): return room(mix(1.4, *[(.08 + i * .08, swing(.11, 300, 1800, .6), .4, p) for i, p in enumerate((.5, -.5, .4))], (.1, rec("foley-fabric-slide", .8), .5), *[(.3 + i * .035, ring([2637, 3951, 5588], .1, .05, [1, .6, .4]), .16, -.4 + i * .2) for i in range(5)], (.46, rec("paper-2", 1.1), .6), (.7, rec("impactWood_heavy_003", .95), 1.), (.7, rec("impactPunch_medium_001", .9), .8), (.7, thump(160, 50, .16, .4), .6)), .4, .17)
@sound("tuft", -10)
def _(): return room(mix(.6, (.055, rec("impactPunch_medium_002", .95), 1.), (.055, thump(190, 74, .08), .5), (.06, rec("foley-fabric-slide", 1.5), .5), *[(.1 + i * .04, ring([2637, 3951], .07, .05, [1, .5]), .14, -.3 + i * .3) for i in range(3)]), .16, .12)
@sound("vanish", -9.5)
def _(): return room(mix(2., (.05, rec("impactPunch_heavy_001", .9), .7), (.05, thump(135, 46, .22, .5), .5), (.2, swing(.4, 400, 2400, .5), .5), (.66, rec("appear-poof", .8), 1.), (.66, rec("impactSoft_heavy_002", .8), .8), (.66, thump(110, 44, .2, .4), .5), *[(.9 + i * .07, ring([2093 * 2 ** (-i / 12), 3136 * 2 ** (-i / 12)], .22, .1, [1, .5]), .2, .5 - i * .14) for i in range(8)]), .55, .2)
@sound("redPen", -9)
def _(): return room(mix(1.3, (.17, rec("168-pencil-write", 1.3), .7, -.2), (.42, rec("scratch_004", .9, d=.13), .7, -.4), (.58, rec("scratch_004", .8, d=.13), .8, .4), (.81, rec("impactWood_medium_002", .9), 1.), (.81, rec("bookPlace2"), .8), (.81, thump(170, 62, .12), .6)), .2, .14)
@sound("chisel", -9)
def _(): return room(mix(.8, (.055, rec("hammer-1"), .8), (.055, rec("hammer-4", .9), .5), (.055, rec("impactMining_001"), .7), (.055, thump(220, 80, .08), .5), *scatter(16, .09, .45, pebble, .35)), .32, .17)
@sound("stone", -8)
def _(): return room(mix(2.1, (.05, rec("mechanical-slider-heavy", .6, d=.45), .5), (.49, rec("impactMining_000", .85), 1.), (.49, rec("impact-deep-hard", .8), .9), (.49, rec("ground_slam-3", .8), .8), (.49, thump(120, 42, .3, .7), .6), (.52, rec("ice-1", .8, start=.2, d=.9), .4), *scatter(34, .56, 1.6, pebble, .35)), .7, .24, 4500)
@sound("wave", -9.5)
def _(): return room(mix(1.9, (.02, rec("ocean_wave-2", .95, d=1.6), .9, -.2), (.4, rec("splash-3", start=.9, d=.9), .7, .3), (.45, rec("impactSoft_heavy_002"), .6), (.45, thump(120, 45, .2, .5), .4)), .4, .16)
@sound("plop", -10)
def _(): return room(mix(.7, (.055, rec("impactPunch_medium_003"), .8), (.06, rec("props-splash"), .9), (.075, bubble(210, 820, .09), .4), (.17, bubble(380, 1180, .07), .25, .3)), .2, .14)
@sound("sink", -10)
def _(): return room(mix(2.1, (.05, rec("splash-3", start=.95, d=.9), .9), (.06, rec("impactPunch_heavy_004", .85), .8), (.06, thump(130, 45, .25, .6), .5), (.4, rec("bubbles-1", start=.4, d=1.4), .7), (.3, sweep(260, 70, .5, 1.2, .5), .2)), .5, .2, 4500)
@sound("paint", -9.5)
def _(): return room(mix(1.2, *[part for i, (at, p) in enumerate(((.18, -.5), (.36, .5), (.54, 0))) for part in ((at - .05, swing(.06, 500, 2600), .2, p), (at, rec(("squish-1", "squish-3", "squish-5")[i], .7), .8, p), (at, rec("splash-1", .8 - i * .06, d=.25), .5, p), (at, rec(f"impactPunch_medium_00{i}", .95), .7, p))]), .16, .12, 5000)
@sound("squish", -10)
def _(): return room(mix(.6, (.055, rec("squish-4", .8), .9), (.055, rec("impactPunch_medium_004"), .9), (.055, thump(190, 72, .08), .4)), .12, .09)
@sound("sold", -9)
def _():
    knock = mix(.4, (0, rec("impactWood_medium_002", 1.1), 1.), (0, rec("impactWood_heavy_003"), .7), (0, rec("hammer-1", .8), .5))
    return room(mix(2.3, (.1, knock, .9), (.4, knock, 1.), (.6, rec("celebration-applause-small", d=1.6), .35), (.62, band_of(chord(0, HARP, (72, 76, 79, 84), .8, 100) + chord(0, GLOCK, (84, 91), .8, 70), .8), .4)), .5, .18)
def glass(at, n, big): return [(at, rec("impactGlass_heavy_001"), .8), (at, rec("dishes-2"), .5, -.3), (at + .02, rec("ice-2", 1.2, d=.9), .5), (at + .03, rec("dishes-3", 1.1), .4, .3), *scatter(n, at + .01, at + big, shard, .24, 1.7)]
@sound("smashGlass", -8.5)
def _(): return room(mix(1.5, (.2, rec("impactPunch_heavy_001"), .8), (.2, thump(190, 60, .12), .5), *glass(.2, 34, .75)), .32, .17, 9000)
@sound("crack", -9.5)
def _(): return room(mix(.7, (.055, rec("impactGlass_medium_000"), .9), (.055, rec("impactPunch_medium_000"), .7), (.055, rec("ice-4", 1.2, d=.4), .5), *scatter(9, .08, .35, shard, .2)), .22, .13, 9000)
@sound("shatter", -8)
def _(): return room(mix(2.1, (.1, rec("ice-4", 1.3, d=.2), .4), (.28, rec("impact-deep-hard"), .9), (.28, rec("impactPunch_heavy_002"), .8), (.28, thump(150, 48, .25, .6), .5), *glass(.28, 64, 1.4), (.55, rec("dishes-4"), .35, .5), (.75, rec("dishes-3", .9), .3, -.5)), .55, .2, 9500)

@sound("snore", -9.5)
def _(): return room(mix(1.3, (.0, rec("snore-3", 1.1, start=4.2, d=.5), .45), (.37, swing(.09, 300, 1600), .25), (.42, rec("squish-5", .6), .9), (.42, rec("impactSoft_heavy_002", .9), .8), (.42, thump(150, 48, .2, .5), .5), (.58, rec("splash-4", .8), .4, .3), (.66, rec("move-spring", .8, d=.4), .25)), .2, .13, 5000)
@sound("boing", -10)
def _(): return room(mix(.7, (.055, rec("impactPunch_medium_003"), .8), (.055, rec("squish-4", 1.1), .6), (.06, rec("spring-1", R(.95, 1.1), d=.5), .5), (.055, thump(200, 76, .08), .4)), .14, .1)
@sound("alarm", -10)
def _(): return room(mix(1.9, *[(.1 + i * .055, ring([2093, 3136, 4699], .12, .05, [1, .6, .3]), .3, -.3 + (i % 2) * .6) for i in range(14)], (.1, rec("alarm-1", d=.6), .25), (.9, rec("impactWood_medium_001"), .9), (.92, rec("squish-3", .7), .7), (1.0, rec("bubbles-4", start=1.4, d=.7), .4)), .3, .16)
@sound("dictionary", -9.5)
def _(): return room(mix(1.2, *[(.08 + i * .06, rec("bookFlip3", R(.9, 1.2)), .6, -.4 + i * .25) for i in range(4)], (.33, rec("bookPlace1", .9), 1.), (.33, rec("impactPunch_medium_001"), .8), (.33, thump(170, 58, .12), .6), (.7, rec("scratch_004", .9, d=.16), .7)), .2, .13)
@sound("paperTear", -10)
def _(): return room(mix(.6, (.055, rec("impactPunch_medium_002"), .9), (.055, thump(200, 76, .08), .5), (.06, rec("163-paper-tear", 1.4, d=.32), .8)), .14, .1)
@sound("bookShut", -8.5)
def _(): return room(mix(1.9, (.12, rec("page_turn-5", .9), .6, -.3), (.42, rec("page_turn-2", .8), .8), (1.0, rec("bookClose", .8), 1.), (1.0, rec("doorClose_4", .9), .5), (1.0, rec("impactPunch_heavy_001", .85), .8), (1.0, thump(130, 46, .22, .5), .6)), .45, .18)
@sound("contract", -9)
def _(): return room(mix(1.3, (.12, rec("foley-paper-slide", .9), .8, -.2), (.3, rec("impactPunch_medium_000"), .5), (.66, rec("impactWood_heavy_003", .9), .9), (.66, rec("bookPlace2", .8), .9), (.66, thump(160, 52, .16, .4), .6), (.7, rec("squish-1", .8), .35)), .35, .17)
@sound("voided", -9)
def _(): return room(mix(.7, (.055, rec("impactWood_medium_002", .95), .9), (.055, rec("impactPunch_medium_001"), .8), (.055, thump(190, 70, .09), .5), (.2, rec("paper-2", 1.1), .5)), .2, .13)
@sound("ash", -9.5)
def _(): return room(mix(2.1, (.05, rec("impactPunch_heavy_002", .9), .8), (.05, thump(130, 44, .25, .5), .5), (.12, rec("campfire-3", 1.4, d=1.5), 1.), (.1, swing(.7, 300, 3500, .5), .5), (.9, rec("paper-3", .8), .4)), .45, .18, 7000)
@sound("spill", -9)
def _(): return room(mix(1.4, (.14, swing(.08, 400, 2600), .25), (.2, rec("splash-1", .7), .9), (.2, rec("impactSoft_heavy_001"), .8), (.2, thump(150, 46, .18, .4), .6), (.32, rec("splash-5", .7), .5, .4), (.5, bubble(300, 900, .09), .35, -.4), (.68, bubble(420, 1200, .08), .3, .4)), .5, .2, 6000)
@sound("scribble", -10)
def _(): return room(mix(.6, (.055, rec("impactPunch_medium_004"), .9), (.055, thump(200, 74, .08), .5), (.08, rec("scratch_004", 1.1, d=.12), .7, -.2), (.2, rec("scratch_004", 1.3, back=True, d=.12), .6, .3)), .3, .16)
@sound("drained", -9.5)
def _(): return room(mix(2.1, (.05, rec("impactPunch_heavy_003", .85), .8), (.05, thump(125, 42, .28, .6), .6), (.2, rec("bubbles-1", .8, start=2.6, d=1.5), .8), (.25, sweep(420, 60, 1.1, .8, .5), .25), (1.45, bubble(260, 1100, .12), .5), (1.62, rec("splash-4", .8), .4)), .7, .22, 5000)

# ---------- 答題、獎勵、介面
@sound("correct", -12)
def _(): return room(band_of([(0, MARIMBA, 76, .15, 95), (0, GLOCK, 76, .2, 70), (.075, MARIMBA, 83, .3, 105), (.075, GLOCK, 83, .4, 84), (.075, CELESTA, 95, .3, 50)], .5)[:int(.75 * SR)], .3, .12)
for level, tune in ((3, (79, 84)), (5, (79, 84, 88)), (10, (79, 84, 88, 91))):  # 連對 3、5、10 題，接在答對聲後面
    SOUNDS[f"streak{level}"] = (lambda tune=tune: room(band_of(run(0, .065, HARP, tune, .4, 100) + run(0, .065, GLOCK, tune, .5, 78) + run(0, .065, BOX, tune, .4, 70), .6), .35, .14), -13.)
@sound("wrong", -14)
def _(): return room(mix(.7, (0, band_of([(0, PIZZ, 51, .2, 105), (.1, PIZZ, 46, .4, 105), (0, MARIMBA, 51, .2, 70), (.1, MARIMBA, 46, .3, 70)], .3), 1.), (0, rec("impact-light-soft", .7), .5)), .2, .1, 3000)
@sound("tick", -18)
def _(): return mix(.12, (0, rec("impactWood_light_002", 1.5, d=.09), 1.), (0, rec("click-tap-firm"), .4))
@sound("tap", -21)
def _(): return mix(.1, (0, rec("foley-wood-touch", 1.5, d=.07), .8), (0, rec("click-tap-soft"), .7))
@sound("press", -16)
def _(): return room(mix(.35, (0, rec("mechanical-switch-heavy"), .7), (0, rec("foley-wood-touch"), .7), (.012, band_of([(0, MARIMBA, 67, .1, 95), (.03, MARIMBA, 72, .15, 85)], .12), .5)), .1, .08)
@sound("nav", -20)
def _(): return mix(.2, (0, rec("click-rocker-soft"), .7), (0, band_of([(0, KALIMBA, 72, .08, 85), (.03, KALIMBA, 79, .1, 75)], .06), .6))
@sound("toggle", -19)
def _(): return mix(.15, (0, rec("click-toggle-medium"), 1.), (.02, rec("impactGeneric_light_002", 1.3), .4))
@sound("open", -19)
def _(): return mix(.3, (0, rec("018-ui-swipe"), .6), (.03, rec("notification-message-out-soft", .8, d=.15), .4))
@sound("close", -20)
def _(): return mix(.25, (0, rec("018-ui-swipe", 1.1, back=True), .5), (.09, rec("foley-wood-touch", 1.1), .7))
@sound("next", -18)
def _(): return mix(.35, (0, rec("foley-card-slide", 1.4), .8), (.09, band_of([(0, KALIMBA, 76, .1, 90)], .1), .5))
@sound("flip", -16)
def _(): return mix(.35, (0, rec("bookFlip3"), .7), (.07, rec("foley-card-touch"), .8), (.07, rec("foley-paper-touch"), .5))
@sound("equip", -14)
def _(): return room(mix(.9, (0, rec("clothBelt2", 1.2, d=.3), .5), (.1, rec("metalLatch"), .8), (.13, band_of(run(0, .03, HARP, (72, 79, 84), .3, 95) + [(.06, GLOCK, 91, .3, 60)], .4), .6)), .25, .12)
@sound("battle", -10)
def _():
    hall = band_of([(0, TIMPANI, 43, .12, 105), (.12, TIMPANI, 43, .12, 110), (.24, TIMPANI, 36, .8, 125), (.24, "drum", 49, .8, 90)] + chord(.24, BRASS, (55, 62, 67), .35, 112) + chord(.24, HORN, (43, 50), .5, 105), .7)
    return room(mix(1.5, (0, hall, 1.), (.02, rec("drawKnife1"), .3, .3), (.24, rec("impact-deep-firm"), .5)), .4, .14)
@sound("reveal", -12)
def _(): return room(band_of(run(0, .05, HARP, (60, 64, 67, 72, 76, 79, 84), .8, 95) + chord(.36, STRINGS, (60, 67, 76), .5, 80) + chord(.36, GLOCK, (84, 91), .8, 75), .9), .4, .15)
@sound("achievement", -12)
def _(): return room(band_of([(0, GLOCK, 81, .2, 85), (0, HARP, 81, .2, 90), (.09, GLOCK, 86, .6, 95), (.09, HARP, 86, .6, 100), (.09, HARP, 78, .6, 80), (.09, BOX, 93, .5, 70)], .8), .35, .14)
@sound("chest", -12)
def _(): return room(mix(1.4, (0, rec("props-box-open", 1.2, d=.4), .4), (0, rec("handleCoins", d=.5), .35, .2), (.06, band_of(run(0, .08, HARP, (72, 76, 79, 84), .5, 105) + run(0, .08, MARIMBA, (72, 76, 79, 84), .3, 85) + [(.24, GLOCK, 96, .6, 80)], .7), .8)), .3, .12)
@sound("shake", -13)
def _(): return room(mix(.6, *[(at, rec(name, rate), gain, p) for at, name, rate, gain, p in ((0, "impactWood_medium_003", 1.1, .8, -.3), (.05, "chain-4", 1., .35, .3), (.13, "impactWood_medium_000", 1.25, .9, .3), (.17, "handleCoins2", 1., .5, -.2), (.27, "impactWood_medium_001", 1.15, .7, 0))]), .15, .1)
def spark(k):
    """寶物越稀有，音越高、層越多；傳說有人聲和銅管。"""
    tune = ((76, 81), (76, 81, 85), (76, 81, 85, 88), (69, 76, 81, 85, 88, 93))[k]
    notes = run(0, .06, HARP, tune, .7, 95) + run(0, .06, GLOCK, [p + 12 for p in tune], .7, 72 + 4 * k)
    if k > 1: notes += chord(.12, STRINGS, (69, 76, 81), .7, 70)
    if k > 2: notes += chord(.3, CHOIR, (69, 73, 76), .9, 95) + chord(.3, BRASS, (57, 64, 69), .5, 95) + [(.3, TIMPANI, 45, .8, 105)]
    return room(mix(1. + .35 * k, (0, band_of(notes, .8), 1.), (.02, rec("144-sparkle"), .12 + .07 * k)), .4, .16)
for k in range(4): SOUNDS[f"spark{k + 1}"] = (lambda k=k: spark(k), -13. + k)
@sound("burst", -10)
def _(): return room(mix(1.2, (0, rec("mechanical-lock-heavy", 1.4, d=.12), .5), (.05, rec("impact-deep-firm", 1.1), .8), (.05, rec("appear-burst"), .7), (.05, thump(190, 65, .14), .5), (.07, rec("celebration-popper", d=.4), .4), (.08, rec("144-sparkle"), .25)), .35, .16)
@sound("victory", -9)
def _():
    lead = [(0, TRUMPET, 67, .1, 110), (.12, TRUMPET, 67, .1, 105), (.24, TRUMPET, 72, .22, 115), (.48, TRUMPET, 76, .2, 115), (.7, TRUMPET, 79, 1., 122)]
    return room(band_of(lead + chord(.24, BRASS, (60, 64), .2, 90) + chord(.48, BRASS, (60, 67), .2, 95) + chord(.7, BRASS, (60, 64, 67, 72), 1., 105) + chord(.7, STRINGS, (48, 55, 64), 1., 90) + run(.7, .045, HARP, (72, 76, 79, 84, 88, 91), .8, 95)
        + [(.24, TIMPANI, 48, .2, 100), (.48, TIMPANI, 43, .2, 105), (.7, TIMPANI, 48, 1., 122), (.7, "drum", 49, 1., 100), (.7, GLOCK, 96, .9, 80)], .9), .5, .14)
@sound("defeat", -13)
def _(): return room(band_of([(0, HORN, 60, .24, 85), (0, PIZZ, 48, .3, 90), (.26, HORN, 58, .24, 80), (.26, PIZZ, 46, .3, 85), (.52, HORN, 55, .8, 78), (.52, PIZZ, 43, .5, 85), *chord(.52, STRINGS, (43, 51, 55), .8, 62)], .8), .45, .16)
@sound("rankUp", -8.5)
def _():
    return room(mix(2.6, (0, band_of(run(0, .1, TRUMPET, (67, 72, 76), .1, 112) + chord(.3, TRUMPET, (79,), .28, 118) + chord(.6, TRUMPET, (84,), 1.1, 122) + chord(.3, BRASS, (65, 69, 72), .28, 100) + chord(.6, BRASS, (60, 64, 67, 72), 1.1, 110) + chord(.6, STRINGS, (48, 55, 64, 72), 1.1, 95) + chord(.6, CHOIR, (60, 67), 1., 80)
        + run(.6, .04, HARP, (72, 76, 79, 84, 88, 91, 96), 1., 100) + run(.6, .08, GLOCK, (84, 91, 96), .9, 82) + [(.3, TIMPANI, 41, .25, 108), (.6, TIMPANI, 48, 1., 125), (.6, "drum", 49, 1., 110)], .9), 1.), (.6, rec("celebration-popper", d=.5), .3), (.6, rec("impact-deep-firm"), .3)), .5, .14)
@sound("prize", -9)
def _():
    return room(mix(2.4, (0, band_of(run(0, .09, MARIMBA, (67, 71, 74), .1, 105) + run(0, .09, HARP, (67, 71, 74), .3, 105) + chord(.3, BRASS, (60, 64, 67, 72), .8, 104) + chord(.3, STRINGS, (48, 60, 67), .9, 85) + run(.3, .05, HARP, (72, 76, 79, 84, 88, 91, 96), .9, 104) + run(.4, .09, GLOCK, (88, 91, 96, 100), .8, 82) + [(.3, TIMPANI, 48, .9, 115), (.3, "drum", 49, .9, 85)], .9), 1.), (.3, rec("celebration-confetti", d=1.2), .25)), .45, .15)
@sound("buy", -13)
def _(): return room(mix(1.1, (0, rec("handleCoins2"), .6), (.03, rec("money-register", d=.75), .8), (.1, band_of([(0, GLOCK, 88, .4, 85), (.07, GLOCK, 95, .5, 90)], .4), .4)), .2, .1)
@sound("wish", -14)
def _(): return room(band_of([(at, p, n, .8, v) for at, n in ((0, 76), (.1, 81), (.2, 86), (.34, 93)) for p, v in ((BOX, 95), (CELESTA, 70))] + chord(.1, STRINGS, (69, 74), .8, 45), .9), .5, .2)
@sound("dress", -14)
def _(): return room(mix(1.2, (0, rec("cloth2"), .6), (.12, rec("cloth4", 1.1), .5, .3), (.12, band_of(run(0, .035, HARP, (72, 74, 76, 79, 81, 84, 88), .4, 92) + [(.24, GLOCK, 100, .5, 62)], .5), .6), (.3, rec("145-sparkle"), .2)), .3, .14)
# 兩隻真的貓：一聲細細的、一聲低一點。
SOUNDS["meow1"] = (lambda: room(mix(1., (0, rec("cat-1", .94, low=700), 1.)), .15, .07), -15.)
SOUNDS["meow2"] = (lambda: room(mix(1.2, (0, rec("cat-2", 1.12, low=380), 1.)), .15, .07), -15.)
@sound("purr", -20)
def _():
    """呼嚕：一秒 26 下的低鳴，吸氣、吐氣各一段。"""
    t = T(2.1); rate = 26 + 1.5 * np.sin(2 * np.pi * .5 * t); beat = np.cumsum(rate) / SR % 1; pulse = np.exp(-beat / .22) * np.clip(beat / .04, 0, 1)
    body = band(tools.R.standard_normal(len(t)), 90, 420) + .5 * band(tools.R.standard_normal(len(t)), 420, 1300) + .12 * band(tools.R.standard_normal(len(t)), 1300, 3500)
    breath = np.sin(np.pi * np.clip(t / 1., 0, 1)) ** .5 + .75 * np.sin(np.pi * np.clip((t - 1.05) / 1.05, 0, 1)) ** .5
    return mix(2.2, (0, fade(body * pulse * breath, .05, .15), 1.))

def R(lo, hi): return tools.R.uniform(lo, hi)
def build(job):
    name, folder = job
    tools.seed(name)
    make, loud = SOUNDS[name]
    x = master(make(), loud)
    if folder: subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", f"{folder}/{name}.wav"], input=x.astype("f4").tobytes(), check=True)
    out = OUT / f"{name}.mp3"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-map_metadata", "-1", "-c:a", "libmp3lame", "-b:a", "72k", str(out)], input=x.astype("f4").tobytes(), check=True)
    return f"{name:11} {len(x) / SR:5.2f} 秒  最大聲在 {np.abs(x).max(1).argmax() / SR:.3f}  手機響度 {loudness(x):6.1f}（要 {loud:.1f}）  峰值 {np.abs(x).max():.2f}  {out.stat().st_size / 1024:4.1f} KB"
if __name__ == "__main__":
    args = sys.argv[1:]
    folder = args.pop(args.index("--wav") + 1) if "--wav" in args else None
    source, *names = [a for a in args if a != "--wav"]
    library(source)
    OUT.mkdir(parents=True, exist_ok=True)
    with Pool(4) as pool: print("\n".join(pool.imap(build, [(n, folder) for n in names or SOUNDS])))
