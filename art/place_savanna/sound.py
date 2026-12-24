"""The plain at sunrise as a loop: wind through dry grass, crickets, a few doves far off. All of it is calculated, no recording.
Everything is laid round a ring (noise from a spectrum, voices that wrap), so the last sample leads into the first by itself.
Run from the root of the checkout: python art/place_savanna/sound.py [--check]"""
import subprocess
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'assets/audio/savanna.mp3'
RATE, SECONDS = 48000, 6.6
N = round(RATE * SECONDS)
F = np.fft.rfftfreq(N, 1 / RATE)
rng = np.random.default_rng(20261)


def band(lo, hi, slope=0., soft=.5):
    """noise with a period of exactly one loop; slope in dB per octave"""
    spec = rng.normal(size=len(F)) + 1j * rng.normal(size=len(F))
    f = np.maximum(F, 1)
    gain = (f / lo) ** (slope / 6.02) / (1 + (lo / f) ** (4 / soft)) ** .5 / (1 + (f / hi) ** (4 / soft)) ** .5
    x = np.fft.irfft(spec * gain, N)
    return x / x.std()


def swell(cycles, depth, phase):
    """a slow rise and fall that comes round with the loop"""
    t = np.arange(N) / N * 2 * np.pi
    return 1 + depth * sum(np.sin(c * t + p) / (i + 1) ** .5 for i, (c, p) in enumerate(zip(cycles, phase)))


def pan(x, at):
    a = (at + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)], 1)


def add(out, voice, start, gain, at):
    i = (np.arange(len(voice)) + round(start * RATE)) % N
    out[i] += pan(voice, at) * gain


def far(x, metres):
    """distance takes the high notes first; a little of the plain comes back"""
    n = len(x) + round(.35 * RATE)
    f = np.fft.rfftfreq(n, 1 / RATE)
    y = np.fft.irfft(np.fft.rfft(x, n) * np.exp(-(f / 1000) ** 1.4 * metres / 900), n)
    for delay, g in ((.043, .16), (.091, .11), (.17, .07)):
        k = round(delay * RATE)
        y[k:] += y[:-k] * g
    return y


def dove(pitch):
    """three notes, the middle one long and rolled: the voice every morning on these plains begins with"""
    parts = []
    for length, f0, f1, roll, loud in ((.17, .93, 1., 0, .55), (.40, 1.06, .97, 1, 1.), (.25, .96, .90, 0, .62)):
        t = np.arange(round(length * RATE)) / RATE
        u = t / length
        f = pitch * (f0 + (f1 - f0) * u + .012 * np.sin(2 * np.pi * 5 * t))
        ph = 2 * np.pi * np.cumsum(f) / RATE
        x = np.sin(ph) + .10 * np.sin(2 * ph + .4) + .03 * np.sin(3 * ph)
        env = np.minimum(1, u / .16) ** 1.5 * np.minimum(1, (1 - u) / .28) ** 1.5
        x *= env * loud * (1 - roll * .42 * (.5 - .5 * np.cos(2 * np.pi * 27 * t)))
        parts += [x, np.zeros(round(.065 * RATE))]
    return np.concatenate(parts)


def chirp(pitch, pulses, rate):
    """one cricket: a short row of pulses"""
    out = np.zeros(round((pulses / rate + .02) * RATE))
    n = round(.62 / rate * RATE)
    t = np.arange(n) / RATE
    tick = np.sin(2 * np.pi * pitch * t * (1 - .004 * t / t[-1])) * np.hanning(n)
    for k in range(pulses):
        i = round(k / rate * RATE)
        out[i:i + n] += tick * (.6 + .4 * min(1, k / 1.5))
    return out


def lark(at):
    """a few thin falling notes, very far away"""
    out = np.zeros(round(.62 * RATE))
    for k, (f, s) in enumerate(((3150, 0), (2720, .13), (2950, .24), (2380, .37), (2200, .47))):
        t = np.arange(round(.085 * RATE)) / RATE
        u = t / t[-1]
        x = np.sin(2 * np.pi * np.cumsum(f * at * (1 + .05 * np.sin(np.pi * u) - .07 * u)) / RATE) * np.sin(np.pi * u) ** 1.3
        i = round(s * RATE)
        out[i:i + len(x)] += x
    return out


def bed():
    out = np.zeros((N, 2))
    # wind: a low breath, and the hiss of dry blades that follows it a moment later
    gust = swell((1, 2, 3), .26, (.3, 2.1, 4.4))
    out += np.stack([band(120, 420, -3), band(120, 420, -3)], 1) * gust[:, None] * .034
    hiss = np.roll(gust, round(.22 * RATE)) ** 1.6
    rustle = swell((11, 17, 29, 43), .20, rng.uniform(0, 6.28, 4))
    out += np.stack([band(1500, 6200, -2), band(1500, 6200, -2)], 1) * (hiss * rustle)[:, None] * .021
    # a carpet of crickets: many small ones without rhythm of their own, three nearer ones with one
    for f, at, g in ((4350, -.6, .0070), (4720, .5, .0062), (5380, .05, .0040)):
        whirr = .5 + .5 * np.sin(2 * np.pi * np.arange(N) / N * round(33 * SECONDS + f % 7))
        out += pan(band(f - 60, f + 60, 0, .25) * whirr * swell((2, 3), .18, rng.uniform(0, 6.28, 2)), at) * g
    for f, pulses, rate, every, at, g in ((4080, 3, 46, 11, -.75, .030), (4510, 4, 52, 9, .7, .022), (3860, 2, 40, 14, .15, .014)):
        for k in range(every):
            add(out, far(chirp(f, pulses, rate), 90), (k + rng.uniform(-.07, .07)) * SECONDS / every, g * rng.uniform(.75, 1.), at)
    # doves answer each other a long way off; quiet, for the loop comes round every few seconds
    a, b = far(dove(545), 260), far(dove(498), 420)
    for start, voice, g, at in ((.55, a, .040, -.55), (1.72, a, .036, -.55), (3.72, b, .024, .62), (4.86, b, .021, .62)):
        add(out, voice, start, g, at)
    add(out, far(lark(1.), 300), 2.96, .017, .25)
    add(out, far(lark(1.07), 420), 5.95, .012, -.2)
    return out


def numbers(x):
    jump = np.abs(x[0] - x[-1]).max()
    usual = np.abs(np.diff(x, axis=0)).max()
    rms = 20 * np.log10(np.sqrt((x ** 2).mean()))
    parts = [20 * np.log10(np.sqrt((x[i:i + N // 6] ** 2).mean())) for i in range(0, N - N // 6 + 1, N // 6)]
    return f'rms {rms:.1f} dB, peak {20 * np.log10(np.abs(x).max()):.1f} dB, step over the seam {jump:.4f} (largest step inside {usual:.4f}), sixths {" ".join(f"{p:.1f}" for p in parts)}'


if __name__ == '__main__':
    if '--check' not in sys.argv:
        x = bed()
        spec = np.fft.rfft(x, axis=0)
        x = np.fft.irfft(spec * (1 / (1 + (75 / np.maximum(F, 1)) ** 4) ** .5)[:, None], N, axis=0)
        x *= min(.084 / np.sqrt((x ** 2).mean()), .88 / np.abs(x).max())     # as loud to the ear as col and glen: about -18 LUFS
        print('made ', numbers(x))
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', '-', '-codec:a', 'libmp3lame', '-b:a', '80k', str(OUT)],
                       input=x.astype('<f4').tobytes(), check=True)
    for file in ('savanna', 'terra', 'jarvi'):
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(OUT.with_name(f'{file}.mp3')), '-f', 'f32le', '-ac', '2', '-ar', str(RATE), '-'], capture_output=True, check=True).stdout
        y = np.frombuffer(raw, '<f4').reshape(-1, 2).astype(float)
        N = len(y)
        print(f'{file:8}', OUT.with_name(f'{file}.mp3').stat().st_size // 1024, 'KB', f'{len(y) / RATE:.3f} s', numbers(y))
