"""The sounds of the red land, calculated with the tools of art/place_savanna/sound.py, no recording:
outback.mp3            wind over sand, cicadas, a raven that complains far away, and now and then a small bell-like bird
outback-boomerang.mp3  one second of something that turns quickly: how loud it is says src/gfx/outback
Run from the root of the checkout: python art/place_outback/sound.py [--check]"""
import importlib.util
import subprocess
import sys
from pathlib import Path

import numpy as np

sys.dont_write_bytecode = True
at = importlib.util.spec_from_file_location('plain_sound', Path(__file__).resolve().parents[1] / 'place_savanna/sound.py')
S = importlib.util.module_from_spec(at)
at.loader.exec_module(S)
OUT, RATE = S.ROOT / 'assets/audio', S.RATE


def ring(seconds, seed):
    """all tools work on a loop this long"""
    S.SECONDS, S.N = seconds, round(RATE * seconds)
    S.F, S.rng = np.fft.rfftfreq(S.N, 1 / RATE), np.random.default_rng(seed)


def caw(length, f0, f1, loud):
    """a raven: a rough reed voice through a throat that opens and closes"""
    t = np.arange(round(length * RATE)) / RATE
    u = t / length
    f = f0 + (f1 - f0) * u ** 1.3 + 9 * np.sin(2 * np.pi * 5.5 * t)
    ph = 2 * np.pi * np.cumsum(f) / RATE
    x = sum(np.sin(k * ph + k * k) * np.exp(-((k * f - 1250) / 620) ** 2) + .5 * np.sin(k * ph + 2 * k) * np.exp(-((k * f - 2350) / 420) ** 2) for k in range(1, 14))
    x *= 1 + .35 * np.sin(2 * np.pi * 71 * t) * np.exp(-3 * u)
    return x * np.minimum(1, u / .06) * np.minimum(1, (1 - u) / .35) ** 1.4 * loud * .3


def raven():
    gap = np.zeros(round(.09 * RATE))
    return np.concatenate([caw(.30, 470, 430, .8), gap, caw(.28, 465, 420, .8), gap, caw(.34, 460, 405, .9), gap, caw(1.15, 455, 285, 1.)])


def bell(pitch):
    t = np.arange(round(.42 * RATE)) / RATE
    return np.sin(2 * np.pi * pitch * t + .6 * np.sin(2 * np.pi * pitch * 2.01 * t) * np.exp(-22 * t)) * np.exp(-9 * t) * np.minimum(1, t / .004)


def bed():
    N = S.N
    out = np.zeros((N, 2))
    gust = S.swell((1, 2, 5), .30, (.9, 3.1, 5.0))
    out += np.stack([S.band(90, 380, -3), S.band(90, 380, -3)], 1) * gust[:, None] * .036
    sand = np.maximum(np.roll(gust, round(.4 * RATE)), .05) ** 1.8 * S.swell((13, 23, 41), .16, (0, 1, 2))
    out += np.stack([S.band(2600, 9000, -4), S.band(2600, 9000, -4)], 1) * sand[:, None] * .011
    # cicadas: three choirs that swell and sink against each other
    for f, at_, g, c, p in ((5150, -.7, .0085, (2, 3), (.2, 1.4)), (5820, .6, .0075, (1, 4), (2.6, .3)), (4460, .0, .0050, (3, 5), (4.1, 2.2))):
        beat = round((118 + f % 13) * S.SECONDS)
        out += S.pan(S.band(f - 170, f + 170, 0, .3) * (.55 + .45 * np.sin(2 * np.pi * np.arange(N) / N * beat)) * S.swell(c, .42, p), at_) * g
    for start, metres, g, at_ in ((2.1, 330, .060, .55), (10.4, 620, .040, -.6)):
        S.add(out, S.far(raven(), metres), start, g, at_)
    for start, f, g, at_ in ((6.6, 2380, .016, -.35), (6.95, 2380, .014, -.35), (7.3, 2010, .015, -.35), (14.9, 2380, .010, .2), (15.25, 2010, .010, .2)):
        S.add(out, S.far(bell(f), 260), start, g, at_)
    x = np.fft.irfft(np.fft.rfft(out, axis=0) * (1 / (1 + (70 / np.maximum(S.F, 1)) ** 4) ** .5)[:, None], N, axis=0)
    return x * min(.080 / np.sqrt((x ** 2).mean()), .88 / np.abs(x).max())


def whirr():
    """two arms, six and a half turns a second: thirteen strokes, each a breath of air"""
    t = np.arange(S.N) / RATE
    stroke = (.5 + .5 * np.sin(2 * np.pi * 13 * t)) ** 2.2
    x = S.band(260, 900, -2) * stroke + .55 * S.band(1200, 3600, -3) * stroke ** 1.6 + .10 * np.sin(2 * np.pi * 208 * t) * stroke
    return np.stack([x, x], 1) * .16 / np.sqrt((x ** 2).mean())


if __name__ == '__main__':
    for name, seconds, seed, make, rate in (('outback', 16.5, 20262, bed, '72k'), ('outback-boomerang', 1.0, 7, whirr, '64k')):
        ring(seconds, seed)
        if '--check' not in sys.argv:
            x = np.clip(make(), -.95, .95)
            print(name, S.numbers(x))
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', '-', '-codec:a', 'libmp3lame', '-b:a', rate, str(OUT / f'{name}.mp3')], input=x.astype('<f4').tobytes(), check=True)
        print(name, (OUT / f'{name}.mp3').stat().st_size // 1024, 'KB')
