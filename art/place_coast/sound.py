"""
Makes the sound of the coast from nothing but noise and sums of sines: the sea against the rocks, wind over grass, gulls some way off.

    cache/ground/venv/bin/python art/place_coast/sound.py

Writes two files, 48 kHz, stereo, 80 kbit/s. assets/audio/coast.mp3 is the bed, 6.6 s like those of the other places: wind, gulls, the ocean far off.
assets/audio/coast-surf.mp3, 10.4 s, is the breakers alone; the game makes it loud where the road runs close above them (`loud` in src/gfx/sea/place.ts).
Everything is made on a circle (noise in the frequency domain, envelopes and echoes that run on over the end), so the loops have no seam to hide; the
numbers at the end say whether that is true.
"""
from pathlib import Path
import re, subprocess, sys
import numpy as np

RATE = 48000
OUT = Path('assets/audio')
rng = np.random.default_rng(4401)


def circle(seconds):
    """how long the loop is that everything below is laid on"""
    global SECONDS, N, T, HZ
    SECONDS, N = seconds, round(RATE * seconds)
    T, HZ = np.arange(N) / RATE, np.fft.rfftfreq(N, 1 / RATE)


def noise(low, high, tilt=0., steep=2.):
    """a band of noise that repeats without a seam; tilt in dB per octave"""
    f = np.maximum(HZ, 1.)
    shape = 1 / np.sqrt(1 + (low / f) ** (2 * steep * 2)) / np.sqrt(1 + (f / high) ** (2 * steep * 2)) * (f / np.sqrt(low * high)) ** (tilt / 6.02)
    shape[HZ < 18] = 0
    x = np.fft.irfft(shape * np.exp(2j * np.pi * rng.random(len(HZ))) * np.sqrt(-np.log(rng.random(len(HZ)) + 1e-12)), N)
    return x / x.std()


def wide(low, high, tilt=0., steep=2., width=.6):
    m, s = noise(low, high, tilt, steep), noise(low, high, tilt, steep)
    return np.stack([m * (1 - width / 2) + s * width / 2, m * (1 - width / 2) - s * width / 2])


def swell(at, rise, fall, power=1.):
    """an envelope on the circle: up within `rise` seconds, dying away with `fall`"""
    t = (T - at + SECONDS / 2) % SECONDS - SECONDS / 2
    long = (T - at) % SECONDS
    up = np.exp(-(np.minimum(t, 0) / rise) ** 2) * (t < 0)
    down = np.exp(-long / fall) - np.exp(-SECONDS / fall) * (long / SECONDS)
    return np.maximum(up, down * (t >= 0) + (t < 0) * np.exp(-long / fall) * (1 - up)) ** power


def pan(x, where): # -1 left, 1 right
    a = (where + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)])


def wave(at, size, where):
    """one wave: a thud on the rock, the crash, white water that hisses, pebbles drawn back"""
    thud = noise(38, 150, -3) * swell(at, .16, .38) * 1.0
    body = noise(130, 900, -3) * swell(at + .10, .30, .75) * .85
    crash = noise(700, 5200, -2.5) * swell(at + .22, .28, .62) * .60
    hiss = noise(2500, 11000, -1.5) * swell(at + .62, .45, 1.35) * .27
    drag = noise(900, 3600, 0) * swell(at + 2.5, .75, .55) * .10 * (.72 + .28 * np.clip(noise(9, 60), -1, 1))
    near = pan(thud * .9 + body + crash, where) + pan(hiss, -where * .4) + pan(drag, where * .2)
    return near * size


def call(at, notes, pitch, where, size):
    """a gull: a row of falling cries, rough in the throat, with the bright ring its bill gives them"""
    out = np.zeros(N)
    for i, (gap, long, high) in enumerate(notes):
        at += gap
        n = round(long * RATE)
        u = np.arange(n) / n
        f = pitch * high * (.80 + .34 * np.sin(np.pi * np.minimum(1, u * 1.35)) ** .8 - .30 * u ** 2) # up quickly, then falling
        f *= 1 + .012 * np.sin(2 * np.pi * 27 * u * long + i)
        phase = 2 * np.pi * np.cumsum(f) / RATE
        tone = sum(np.sin(phase * h + h * .7) * np.exp(-((f * h - 2350) / 1500) ** 2) * (1 if h < 9 else 0) * (.55 if h == 1 else 1) for h in range(1, 9))
        rough = 1 - .35 * (.5 + .5 * np.sin(2 * np.pi * 63 * u * long)) * np.sin(np.pi * u)
        env = np.sin(np.pi * np.minimum(1, u * 6) / 2) ** 2 * np.minimum(1, (1 - u) * 5) ** 1.5
        np.add.at(out, (round(at * RATE) + np.arange(n)) % N, tone * rough * env)
        at += long
    return pan(out / np.abs(out).max() * size, where)


def far(x, seconds, wet, dull):
    """echoes from the cliffs, folded round the circle, and the air that swallows the highest notes"""
    tail = rng.standard_normal((2, N)) * np.exp(-T / seconds) * (T > .035)
    tail /= np.sqrt((tail ** 2).sum(1, keepdims=True))
    y = x + wet * np.fft.irfft(np.fft.rfft(x) * np.fft.rfft(tail), N)
    return np.fft.irfft(np.fft.rfft(y) / np.sqrt(1 + (HZ / dull) ** 4), N)


def bed():
    slow = 1 + .16 * np.sin(2 * np.pi * T / SECONDS + .6) + .10 * np.sin(4 * np.pi * T / SECONDS + 2.1)
    sea = wide(45, 420, -4.5, 2, .5) * .50 + wide(300, 2400, -4, 1.5, .8) * .26 # the ocean that never stops, far below
    wind = wide(180, 900, -3, 1.5, .9) * .23 * slow + wide(1400, 7000, -5, 1.5, 1.) * .045 * slow ** 2
    waves = wave(1.15, .26, .35) + wave(4.45, .17, -.50) # one hears that there are breakers somewhere
    birds = far(call(2.25, [(0, .36, 1.), (.10, .30, 1.08), (.08, .26, 1.05), (.07, .24, 1.), (.08, .25, .93)], 790, -.55, .20)
                + call(5.35, [(0, .52, .90), (.35, .20, 1.02)], 860, .62, .10), .42, .55, 5200)
    return sea + far(waves, .8, .45, 3800) + wind + birds


def surf():
    slow = 1 + .22 * np.sin(2 * np.pi * T / SECONDS + 2.6)
    boil = wide(120, 1500, -3.5, 1.5, .9) * .20 * slow + wide(1800, 8000, -4, 1.5, 1.) * .060 * slow # the white water between two waves is never still
    waves = wave(.90, .80, .30) + wave(3.70, .46, -.55) + wave(6.10, .98, -.10) + wave(8.55, .55, .60)
    return boil + far(waves, .5, .24, 12000)


def loudness(path):
    text = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-stream_loop', '4', '-i', str(path), '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', text)[-1]), float(re.findall(r'Peak:\s+(-?[\d.]+) dBFS', text)[-1])


def encode(x, path):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', 'pipe:0', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '80k', str(path)], input=x.T.astype('<f4').tobytes(), check=True)


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-f', 'f32le', '-ac', '2', '-ar', str(RATE), 'pipe:1'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, '<f4').reshape(-1, 2)


def make(name, x):
    """as loud as the other beds, its peaks rounded off; false when one would hear it jump"""
    x = x - x.mean(axis=1, keepdims=True)
    x *= .16 / x.std()
    out, trial = OUT / f'{name}.mp3', OUT / f'.{name}.mp3'
    for _ in range(4):
        encode(np.tanh(x * 1.1) / 1.1, trial)
        lufs, peak = loudness(trial)
        x *= 10 ** ((-19. - lufs) / 20)
    trial.replace(out)
    s = decode(out)
    step, usual = np.abs(s[0] - s[-1]).max(), np.quantile(np.abs(np.diff(s, axis=0)), .99)
    level = lambda q: 20 * np.log10(np.sqrt(np.mean(q ** 2)))
    k = RATE // 20
    before, after = level(s[-k:]), level(s[:k])
    print(f'{out}: {len(s) / RATE:.3f} s, {out.stat().st_size} bytes, {lufs} LUFS, peak {peak} dBFS')
    print(f'seam: step {step:.4f}, ordinary steps (99 of 100) up to {usual:.4f}; 50 ms before {before:.1f} dB, after {after:.1f} dB')
    return step <= max(2 * usual, .01) and abs(before - after) <= 4 and peak <= -.6


if __name__ == '__main__':
    good = []
    for name, seconds, sound in (('coast', 6.6, bed), ('coast-surf', 10.4, surf)):
        circle(seconds)
        good.append(make(name, sound()))
    if not all(good):
        sys.exit('one of these loops would be heard to jump')
