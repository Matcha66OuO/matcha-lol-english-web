"""音效工具：讀錄音、自己合成的低音和碎裂聲、真實樂器（fluidsynth）、最後統一音量。make.py 用它把每個聲音疊起來。"""
import os, struct, subprocess, tempfile
from pathlib import Path
import numpy as np
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt
SR = 44100
FONT = "/usr/share/sounds/sf2/FluidR3_GM.sf2"
LIB = {}
R = np.random.default_rng(1)

def seed(name):
    global R
    R = np.random.default_rng(sum((i + 1) * ord(c) for i, c in enumerate(name)))

def library(folder):
    """每個錄音用檔名叫（不含副檔名）。"""
    for path in sorted(Path(folder).rglob("*")):
        if path.suffix in (".mp3", ".flac", ".wav", ".ogg"): LIB.setdefault(path.stem, path)

def T(d): return np.arange(int(d * SR)) / SR
def seconds(x): return len(x) / SR

def band(x, lo, hi, order=2):
    hi = min(hi, 20000)
    if lo <= 30: return sosfilt(butter(order, hi, "low", fs=SR, output="sos"), x, axis=0)
    return sosfilt(butter(order, [lo, hi], "band", fs=SR, output="sos"), x, axis=0)
def high(x, hz, order=2): return sosfilt(butter(order, hz, "high", fs=SR, output="sos"), x, axis=0)
def sat(x, k=2.): return np.tanh(k * x) / np.tanh(k)
def fade(x, a=.001, z=.01):
    n, m = max(1, int(a * SR)), max(1, int(z * SR))
    x = x.copy()
    x[:n] *= np.linspace(0, 1, n)
    x[-m:] *= np.linspace(1, 0, m)
    return x

def rec(name, rate=1., start=0., d=None, low=0, dull=None, back=False):
    """一段錄音：切到真正開始的地方、音量拉到一樣。rate 大於 1 會變快變高。"""
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(LIB[name]), "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, "f4").astype(float)
    on = int(np.argmax(np.abs(x) > np.abs(x).max() * .06))
    x = x[max(0, on - 40) + int(start * SR):]
    if rate != 1: x = np.interp(np.arange(0, len(x) - 1, rate), np.arange(len(x)), x)
    if d: x = x[:int(d * SR)]
    if low: x = high(x, low)
    if dull: x = band(x, 0, dull)
    if back: x = x[::-1]
    return fade(x / np.abs(x).max(), .0005, min(.03, seconds(x) * .3))

# --- 自己合成的部分
def air(d, bands):
    t = T(d)
    return sum(g * band(R.standard_normal(len(t)), lo, hi) / (.02 + ((hi - lo) / 22050) ** .5) * np.exp(-t / k) for lo, hi, k, g in bands) * .5
def sweep(f0, f1, tau, d, decay):
    t = T(d)
    return fade(np.sin(2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t / tau)) / SR) * np.exp(-t / decay), .0004, .02)
def thump(f0=200, f1=70, length=.12, d=.4):
    """撞擊的低音。上面疊兩個泛音，手機喇叭放不出最低的部分，也聽得到「咚」。"""
    return sat(sweep(f0, f1, .02, d, length) + .6 * sweep(f0 * 2, f1 * 2.1, .018, d, length * .6) + .3 * sweep(f0 * 3.1, f1 * 3.3, .014, d, length * .35), 1.8)
def swing(d, lo, hi, peak=.75, width=.22):
    """揮過去的風聲：越接近越大聲、越亮。"""
    t = T(d); u = t / d; noise = R.standard_normal(len(t)); out = np.zeros(len(t))
    for k in range(6):
        c = lo * (hi / lo) ** (k / 5)
        out += band(noise, c * .72, c * 1.38) * np.exp(-((u * 5.75 - k) / 1.4) ** 2)
    out *= np.exp(-((u - peak) / width) ** 2)
    return fade(out / np.abs(out).max(), .004, .012)
def ring(fs, d, decay, gains=None):
    t = T(d)
    return sum((1 if gains is None else gains[i]) * np.sin(2 * np.pi * f * t + R.uniform(0, 6)) * np.exp(-t / (decay * (fs[0] / f) ** .6)) for i, f in enumerate(fs)) / len(fs) ** .5
def shard():
    return ring(R.uniform(2200, 6800) * np.array([1, 1.52, 2.03, 2.74]), .4, R.uniform(.03, .11), [1, .7, .5, .3])
def pebble():
    return ring(R.uniform(500, 1500) * np.array([1, 1.83, 2.71]), .09, R.uniform(.008, .022)) + air(.09, [(700, 5000, .008, .7)]) * .6
def bubble(f0, f1, d=.09):
    t = T(d)
    return fade(np.sin(2 * np.pi * np.cumsum(f0 * (f1 / f0) ** (t / d)) / SR) * np.exp(-t / (d * .45)), .002, .01)
def beep(hz, d): return fade(sat(np.sin(2 * np.pi * hz * T(d)) * 1.5, 1.5), .003, .012)
def scatter(n, t0, t1, make, gain=1., late=1.6):
    """很多小東西陸續落地，越後面越少、越小聲。"""
    return [(t0 + u * (t1 - t0), make(), gain * (1 - .75 * u) * R.uniform(.4, 1), R.uniform(-.8, .8)) for u in np.sort(R.random(n) ** late)]

# --- 真實樂器
def band_of(notes, tail=1.2):
    """notes：(時間, 樂器編號, 音高, 長度, 力道)；樂器 "drum" 是鼓組。用 fluidsynth 算成聲音。"""
    programs = [p for p in dict.fromkeys(n[1] for n in notes) if p != "drum"]
    channel = {p: i + (i >= 9) for i, p in enumerate(programs)} | {"drum": 9}
    events = [(0, bytes([0xC0 | channel[p], p])) for p in programs]
    for at, p, pitch, length, force in notes:
        events += [(int(at * 1000) + 1, bytes([0x90 | channel[p], pitch, force])), (int((at + length) * 1000) + 1, bytes([0x80 | channel[p], pitch, 0]))]
    def number(v):
        out = [v & 127]
        while v := v >> 7: out.insert(0, v & 127 | 128)
        return bytes(out)
    track, now = b"\x00\xff\x51\x03\x0f\x42\x40", 0
    for at, message in sorted(events, key=lambda e: e[0]): track, now = track + number(at - now) + message, at
    end = int((max(n[0] + n[3] for n in notes) + tail) * 1000)
    track += number(end - now) + b"\xff\x2f\x00"
    with tempfile.TemporaryDirectory() as folder:
        song, wave = os.path.join(folder, "a.mid"), os.path.join(folder, "a.raw")
        Path(song).write_bytes(b"MThd" + struct.pack(">IHHH", 6, 0, 1, 1000) + b"MTrk" + struct.pack(">I", len(track)) + track)
        subprocess.run(["fluidsynth", "-ni", "-q", "-g", "0.6", "-r", str(SR), "-T", "raw", "-O", "s16", "-F", wave, FONT, song], check=True, capture_output=True)
        x = np.fromfile(wave, "<i2").reshape(-1, 2) / 32768
    x = x[:int(end / 1000 * SR)]
    return x / np.abs(x).max()

# --- 疊起來、收尾
def mix(d, *parts):
    """(時間, 聲音, 音量, 左右 -1～1)。"""
    out = np.zeros((int(d * SR), 2))
    for at, x, gain, *pan in parts:
        a = ((pan[0] if pan else 0) + 1) * np.pi / 4
        i = int(at * SR)
        x = x[:max(0, len(out) - i)]
        if x.ndim == 1: x = x[:, None] * np.array([np.cos(a), np.sin(a)]) * 1.414
        out[i:i + len(x)] += x * gain
    return out
def room(x, size=.3, wet=.18, dark=5000):
    t = T(size * 1.6)
    echo = np.stack([band(R.standard_normal(len(t)), 160, dark) * np.exp(-t / (size * .3)) for _ in "lr"], 1)
    echo[:int(.006 * SR)] = 0
    echo /= np.sqrt((echo ** 2).sum(0))
    y = np.stack([fftconvolve(x[:, c], echo[:, c]) for c in (0, 1)], 1) * wet
    y[:len(x)] += x
    return y
def loudness(x):
    """手機喇叭放得出來的部分（350 Hz 以上），最大聲的 0.1 秒，單位 dB。"""
    y, k = high(x.mean(1), 350, 4), SR // 10
    return 20 * np.log10(max(1e-6, max(np.sqrt((y[i:i + k] ** 2).mean()) for i in range(0, max(1, len(y) - k), k // 4))))
def master(x, target):
    """低音收一點、手機聽得到的部分補到夠，再調到指定的響度；太尖的峰值用軟的方式壓住。"""
    x = high(x, 45)
    top, whole = loudness(x), 20 * np.log10(np.abs(x).max())
    x = x - .5 * band(x, 0, 140, 1)
    # 錄音的撞擊幾乎都是低音，手機放不出來：差越多，中高音補越多（最多三倍）。
    x = x + high(x, 420, 1) * float(np.clip((whole - top - 11) / 4, 0, 2))
    loud = np.nonzero(np.abs(x).max(1) > np.abs(x).max() * .005)[0]
    x = x[:min(len(x), loud[-1] + int(.03 * SR))]
    x = x / np.abs(x).max()
    lo, hi = .3, 12.
    for _ in range(14):
        k = (lo * hi) ** .5
        if loudness(.89 * np.tanh(k * x)) < target: lo = k
        else: hi = k
    x = .89 * np.tanh(min(k, 4) * x)
    m = int(.03 * SR)
    x[-m:] *= np.linspace(1, 0, m)[:, None]
    return x
