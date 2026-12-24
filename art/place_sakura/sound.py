"""
What one hears in Hanamori when the engine is quiet: a brook below the road, a light wind in the bamboo, tits, and once in each round a bush warbler
across the valley. Everything is made here from sines and noise; every part is periodic over the length of the loop, so there is no seam to hide.

    python3 art/place_sakura/sound.py        writes assets/audio/sakura.mp3 and sakura-bell.mp3 and prints its numbers next to those of the other places
"""
import subprocess
from pathlib import Path

import numpy as np

RATE, LONG, RMS, PEAK = 48000, 6.72, 0.12, 0.88
N = round(RATE * LONG)
t = np.arange(N) / RATE
rng = np.random.default_rng(41)


def write(name, x, rate):
    x = np.asarray(x, np.float32)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', str(1 if x.ndim == 1 else 2), '-i', '-', '-codec:a', 'libmp3lame', '-b:a', rate, f'assets/audio/{name}.mp3'], input=x.tobytes(), check=True)


def read(name):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'assets/audio/{name}.mp3', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-'], stdout=subprocess.PIPE, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2)


def noise(shape):
    """noise with the given strength at each frequency; it repeats after N samples"""
    f = np.fft.rfftfreq(N, 1 / RATE)
    spectrum = shape(np.maximum(f, 1.0)) * np.exp(2j * np.pi * rng.random(len(f)))
    x = np.fft.irfft(spectrum, N)
    return x / np.sqrt(np.mean(x ** 2))


def band(lo, hi, tilt=0.0, soft=0.35):
    """between lo and hi, falling by `tilt` per octave (as a power of the frequency)"""
    s = lambda f, c: 1 / (1 + np.exp(-(np.log2(f / c)) / soft * 2))
    return lambda f: s(f, lo) * (1 - s(f, hi)) * (f / lo) ** -tilt


def breath(*parts):
    """slow swelling, 0..1: whole numbers of swings per round"""
    x = sum(a * np.sin(2 * np.pi * (k * t / LONG + p)) for k, a, p in parts)
    return (x - x.min()) / (x.max() - x.min())


def put(out, sound, at, left, right):
    i = (round(at * RATE) + np.arange(len(sound))) % N
    np.add.at(out[:, 0], i, sound * left)
    np.add.at(out[:, 1], i, sound * right)


def whistle(points, vibrato=0.0):
    """points = (seconds, hertz, strength); the voice slides from one to the next"""
    p = np.array(points)
    q = np.arange(round(p[-1, 0] * RATE)) / RATE
    smooth = lambda y: np.interp(q, p[:, 0], y)
    f = np.exp(smooth(np.log(p[:, 1]))) * (1 + vibrato * np.sin(2 * np.pi * 23 * q))
    a = np.convolve(smooth(p[:, 2]), np.ones(192) / 192, 'same')
    phase = 2 * np.pi * np.cumsum(f) / RATE
    return a * (np.sin(phase) + 0.05 * np.sin(2 * phase))


def valley(dry, seconds, wet, dull):
    """the hillside answers: thousands of weak echoes, wrapped round like everything else"""
    out = dry * (1 - wet * 0.4)
    for c in (0, 1):
        tail = rng.standard_normal(N) * np.exp(-6.9 * t / seconds) * np.minimum(1, t / 0.035)
        f = np.fft.rfftfreq(N, 1 / RATE)
        T = np.fft.rfft(tail) / (1 + (f / dull) ** 2)
        e = np.fft.irfft(np.fft.rfft(dry[:, c] * 0.7 + dry[:, 1 - c] * 0.3) * T, N)
        out[:, c] += wet * e / np.sqrt(np.sum(tail ** 2))
    return out


def bell():
    """The bronze bell of the shrine, struck with a beam: a low hum that beats slowly, dying away for as long as the round lasts."""
    long = 9.6
    q = np.arange(round(RATE * long)) / RATE
    x = np.zeros((len(q), 2))
    for f, a, life in ((86, 0.9, 7.5), (171, 1.0, 5.2), (238, 0.42, 3.4), (304, 0.55, 2.6), (412, 0.35, 1.8), (549, 0.26, 1.2), (705, 0.20, 0.8), (903, 0.14, 0.5), (1210, 0.08, 0.3)):
        for c in (0, 1):  # no bell is perfectly round: every tone is two that lie close together, and they beat
            p = rng.random() * 6.28
            x[:, c] += a * np.exp(-q / life * 2.2) * (np.sin(2 * np.pi * f * q + p) + 0.7 * np.sin(2 * np.pi * (f + 0.42 + f * 0.0011) * q + p * 2))
    thud = np.convolve(rng.standard_normal(len(q)), np.ones(90) / 90, 'same') * np.exp(-q / 0.03) * 9
    x = (x + thud[:, None]) * np.minimum(1, q / 0.004)[:, None] * np.clip((long - q) / 1.2, 0, 1)[:, None]
    mono = x.mean(axis=1)
    mono *= min(RMS / np.sqrt(np.mean(mono ** 2)), PEAK / np.abs(mono).max())
    write('sakura-bell', mono, '64k')


def main():
    out = np.zeros((N, 2))
    # wind: the same gust on both sides, but not the same leaves
    gust = 0.35 + 0.65 * breath((1, 1.0, 0.1), (2, 0.6, 0.45), (5, 0.25, 0.7))
    for c in (0, 1):
        out[:, c] += 0.55 * gust * noise(band(110, 700, 0.9)) + 0.20 * gust ** 2 * noise(band(1800, 7500, 0.5))
    # the brook: a soft rush, and bubbles that ring for a few hundredths of a second
    rush = noise(band(420, 3400, 0.75))
    for c in (0, 1):
        out[:, c] += 0.30 * (0.8 * rush + 0.6 * noise(band(420, 5200, 0.7)))
    water = np.zeros((N, 2))
    for _ in range(620):
        f, d = 380 * 2 ** (rng.random() * 2.3), rng.uniform(0.012, 0.045)
        q = np.arange(round(d * 5 * RATE)) / RATE
        side = rng.uniform(0.15, 0.85)
        put(water, np.sin(2 * np.pi * f * (q + 1.6 * q ** 2)) * np.exp(-q / d) * np.minimum(1, q / 0.002) * rng.random() ** 2.2 * (500 / f) ** 0.3, rng.random() * LONG, 1 - side, side)
    out += 0.62 * water
    # birds
    birds = np.zeros((N, 2))
    warbler = whistle([(0, 1290, 0), (0.10, 1300, 0.18), (0.55, 1310, 0.55), (0.92, 1318, 0.95), (0.98, 1318, 0), (1.03, 1750, 0), (1.05, 1800, 0.9), (1.10, 2350, 1), (1.16, 2080, 0.7), (1.18, 2080, 0), (1.205, 3300, 0), (1.22, 3500, 0.95), (1.285, 4150, 1), (1.30, 4100, 0.1), (1.33, 2600, 0.8), (1.42, 2050, 0.95), (1.55, 1820, 0.5), (1.62, 1780, 0)])
    put(birds, warbler, 1.35, 0.72, 0.46)
    tit = lambda f: whistle([(0, f * 1.02, 0), (0.012, f * 1.05, 0.9), (0.055, f * 0.97, 0.7), (0.075, f * 0.95, 0), (0.105, f * 0.74, 0), (0.115, f * 0.76, 0.8), (0.19, f * 0.73, 0.6), (0.215, f * 0.72, 0)])
    for k in range(4):
        put(birds, tit(5750) * (0.30 + 0.05 * k), 4.15 + 0.27 * k, 0.25, 0.8)
    for k in range(3):
        put(birds, tit(6300) * 0.14, 5.75 + 0.24 * k, 0.8, 0.3)
    for k, f in enumerate((4300, 4700, 4150, 4900, 4500, 5100, 4200)):  # a white-eye, all in one breath
        put(birds, whistle([(0, f, 0), (0.03, f * 1.12, 0.22), (0.075, f * 0.92, 0.18), (0.10, f, 0)]), 3.05 + 0.115 * k, 0.5, 0.6)
    out += 1.15 * valley(birds, 1.5, 0.65, 3200)
    f = np.fft.rfftfreq(N, 1 / RATE)
    out = np.fft.irfft(np.fft.rfft(out, axis=0) * (1 / np.sqrt(1 + (75 / np.maximum(f, 1)) ** 4))[:, None], N, axis=0)
    out *= min(RMS / np.sqrt(np.mean(out ** 2)), PEAK / np.abs(out).max())
    write('sakura', out, '80k')
    bell()
    jump, usual = np.abs(out[0] - out[-1]).max(), np.abs(np.diff(out, axis=0)).max()
    print(f'step over the seam {jump:.4f}, biggest step anywhere {usual:.4f}')
    for name in ('sakura', 'sakura-bell', 'col', 'glen', 'jarvi', 'terra'):
        data = read(name)
        print(f'{name:8s} {len(data) / RATE:.2f} s, rms {np.sqrt(np.mean(data ** 2)):.3f}, peak {np.abs(data).max():.2f}, {Path(f"assets/audio/{name}.mp3").stat().st_size // 1024} KB')


if __name__ == '__main__':
    main()
