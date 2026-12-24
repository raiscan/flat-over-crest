"""The background of the volcanic island, made from numbers: the mountain rumbles far away, wind, steam hisses, the crust of the lava ticks and cracks.

Everything is laid on a circle of 6.6 seconds (noise shaped in its own spectrum, single sounds wrapped round the end), so the loop has no seam to hide.
Run from the project's root: python art/lava/bed.py <empty folder> ; it writes assets/audio/lava.mp3 and prints what the beds of the other places measure beside it.
"""
from pathlib import Path
import subprocess
import sys

import numpy as np

RATE, N = 48000, 316800
OUT, rng = Path('assets/audio'), np.random.default_rng(1973)
FREQ, T = np.fft.rfftfreq(N, 1 / RATE), np.arange(N) / RATE


def noise(low, high, tilt=0., soft=.35):
    """noise between two frequencies, `tilt` in powers of the frequency; it repeats after N samples"""
    f = np.maximum(FREQ, 1)
    gain = f ** tilt / (1 + (low / f) ** (2 / soft)) / (1 + (f / high) ** (2 / soft))
    gain[0] = 0
    x = np.fft.irfft(gain * np.exp(2j * np.pi * rng.random(len(FREQ))) * np.sqrt(rng.exponential(1, len(FREQ))), N)
    return x / np.sqrt((x ** 2).mean())


def swell(turns, depth):
    """a slow coming and going round 1; `turns` = the fastest movement in the loop"""
    k = np.arange(1, turns + 1)
    x = (np.sin(2 * np.pi * (k[:, None] * T[None] / T.size * RATE + rng.random(turns)[:, None])) / np.sqrt(k)[:, None]).sum(axis=0)
    return np.exp(depth * x / x.std())


def wide(make, together):
    """two ears: what both hear, and what each hears alone"""
    both = make()
    return np.stack([both * together + make() * (1 - together ** 2) ** .5 for _ in range(2)])


def put(out, at, sound, side):
    i = (int(at * RATE) + np.arange(len(sound))) % N
    pan = (side + 1) * np.pi / 4
    out[0, i] += sound * np.cos(pan)
    out[1, i] += sound * np.sin(pan)


def crackle():
    """the crust breaks: many small dry sounds, no single one that one would know again the next time round"""
    out = np.zeros((2, N))
    for _ in range(210):  # splinters
        n = int(RATE * rng.uniform(.004, .022))
        t, f = np.arange(n) / RATE, rng.uniform(1300, 5200)
        s = (np.sin(2 * np.pi * f * t + rng.random() * 6) * .6 + rng.normal(size=n) * .5) * np.exp(-t * rng.uniform(260, 800)) * np.minimum(1, t * 9000)
        put(out, rng.random() * N / RATE, s * rng.lognormal(-1.5, .55), rng.uniform(-.8, .8))
    for _ in range(46):  # cooling glass rings a little
        n = int(RATE * .11)
        t, f = np.arange(n) / RATE, rng.uniform(2600, 6400)
        s = sum(np.sin(2 * np.pi * f * m * t) / m for m in (1, 1.51, 2.34)) * np.exp(-t * rng.uniform(45, 110)) * np.minimum(1, t * 3000)
        put(out, rng.random() * N / RATE, s * rng.lognormal(-3.1, .4), rng.uniform(-.9, .9))
    for _ in range(26):  # thick bubbles
        n = int(RATE * rng.uniform(.09, .2))
        t = np.arange(n) / RATE
        f = rng.uniform(85, 190) * (1 + 1.1 * (t * RATE / n) ** 2)
        s = np.sin(2 * np.pi * np.cumsum(f) / RATE) * np.sin(np.pi * t * RATE / n) ** 1.4
        put(out, rng.random() * N / RATE, s * rng.lognormal(-1.2, .3), rng.uniform(-.6, .6))
    return out


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).T.astype(np.float64)


def measure(name, x):
    """loudness, how even it is, the jump at the seam against the usual step, and how much lies in each band"""
    n = x.shape[1]
    step = np.abs(np.diff(x, axis=1)).mean()
    seam = np.abs(x[:, 0] - x[:, -1]).mean() / step
    half = np.sqrt([(np.roll(x, RATE // 4, axis=1)[:, i:i + RATE // 2] ** 2).mean() for i in range(0, n - RATE // 2, RATE // 2)])
    p, f = (np.abs(np.fft.rfft(x, axis=1)) ** 2).sum(axis=0), np.fft.rfftfreq(n, 1 / RATE)
    bands = [p[(f >= a) & (f < b)].sum() / p.sum() for a, b in ((0, 120), (120, 400), (400, 1500), (1500, 5000), (5000, 24000))]
    print(f"{name:6} {n / RATE:5.2f} s  rms {np.sqrt((x ** 2).mean()):.3f}  peak {np.abs(x).max():.2f}  quietest/loudest half second {half.min() / half.max():.2f}  seam {seam:4.1f}  bands " + ' '.join(f'{b:.2f}' for b in bands))


if __name__ == '__main__':
    scratch = Path(sys.argv[1])
    mix = (wide(lambda: noise(48, 210, -.6), .8) * swell(5, .30) * .78       # the mountain, far away
           + wide(lambda: noise(170, 620, -.4), .45) * swell(4, .28) * .66     # what the hills make of it, and the wind
           + wide(lambda: noise(700, 2300, -.5), .2) * swell(6, .38) * .30     # wind over stones
           + wide(lambda: noise(3000, 9500, -.3), .1) * swell(7, .30) * .115   # steam
           + crackle() * 1.05)
    mix *= min(.12 / np.sqrt((mix ** 2).mean()), .88 / np.abs(mix).max())
    wav = scratch / 'lava.f32'
    wav.write_bytes(mix.T.astype('<f4').tobytes())
    target = scratch / 'lava.mp3'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', str(wav), '-codec:a', 'libmp3lame', '-b:a', '80k', str(target)], check=True)
    (OUT / 'lava.mp3').write_bytes(target.read_bytes())
    for name in ('glen', 'jarvi', 'col', 'terra', 'fjell', 'lava'):
        measure(name, decode(OUT / f'{name}.mp3'))
    measure('source', mix)
