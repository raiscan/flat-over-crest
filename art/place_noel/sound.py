"""The sound of Christmas night, worked out from nothing but sums: soft wind in snowed-in spruces, two church bells far off, a few sleigh bells;
and for the sleigh in the sky a harness of bells at a trot.
Everything is laid on a ring, so the end runs into the beginning by itself.
    <python with numpy> art/place_noel/sound.py   -> assets/audio/noel.mp3, noel-bells.mp3"""
import subprocess
from pathlib import Path

import numpy as np

RATE, LENGTH, PEAK = 48000, 6.6, .88
N = round(RATE*LENGTH)
rng = np.random.default_rng(2412)
freq = np.fft.rfftfreq(N, 1/RATE)


def hiss(shape):
    """noise with this spectrum; made on the ring, so it has no seam"""
    return np.fft.irfft(shape*np.exp(2j*np.pi*rng.random(len(freq))), N)


def wind():
    broad = 1/np.sqrt(1+(freq/260)**2)*np.exp(-(70/np.maximum(freq, 1))**4)*np.exp(-freq/2600)
    needles = np.exp(-((freq-1500)/900)**2)*.10  # air in needles whispers, broad leaves would rustle
    t = np.arange(N)/N*2*np.pi
    both = hiss(broad)
    out = []
    for side in range(2):
        gust = 1+.38*np.sin(t+side*.7)+.20*np.sin(2*t+1.9-side*.5)+.10*np.sin(3*t+4.1)
        own = hiss(broad)
        far = hiss(needles)
        out.append((both*.65+own*.75)*gust/np.std(both)+far*gust**2/np.std(far)*.13)
    return np.stack(out)


def ring(at, parts, pan):
    """a struck thing: partials (frequency, loudness, seconds until a third is left), wrapped round the end"""
    long = N*3
    t = np.arange(long)/RATE
    wave = np.zeros(long)
    for f, a, d in parts:
        wave += a*np.sin(2*np.pi*f*t+rng.random()*6.28)*np.exp(-t/d)
    wave[:48] *= np.linspace(0, 1, 48)
    wave = np.roll(wave.reshape(3, N).sum(0), round(at*RATE) % N)
    return np.stack([wave*np.cos(pan), wave*np.sin(pan)])


def church(at, prime, loud, pan):
    # what a cast bell sounds: hum, prime, minor third, fifth, octave and the thin ones above
    table = ((.5, .55, 3.4), (1, .50, 2.2), (1.183, .75, 1.7), (1.506, .22, 1.2), (2, 1, 1.1), (2.514, .28, .6), (2.662, .22, .5), (3.011, .30, .45), (4.166, .15, .25))
    return ring(at, [(prime*r*(1+rng.uniform(-.0015, .0015)), a*loud*np.exp(-prime*r/1500), d) for r, a, d in table for _ in range(2)], pan)


def echo(x):
    """a valley: a tail of dark noise, folded in on the ring"""
    t = np.arange(N)/RATE
    out = []
    for side in x:
        tail = rng.standard_normal(N)*np.exp(-t/.75)
        tail = np.fft.rfft(tail)/(1+(freq/1100)**2)
        tail /= np.sqrt(np.mean(np.abs(tail)**2))
        out.append(np.fft.irfft(np.fft.rfft(side)*(.35+.9*tail), N))
    return np.stack(out)


bed = wind()
bed /= np.std(bed)
bells = sum(church(at, prime, loud, pan) for at, prime, loud, pan in ((.35, 392, 1, .95), (2.05, 311, .9, 1.05), (3.68, 392, .92, .95), (5.31, 311, .96, 1.05)))
bells = echo(bells)
bells /= np.std(bells)
jingle = np.zeros((2, N))
for beat in (0.9, 1.32, 1.75, 4.2, 4.61, 5.04):  # a sleigh somewhere in the wood: the pony takes a few steps, stands, walks on
    for _ in range(9):
        f = rng.uniform(3900, 8200)
        jingle += ring(beat+abs(rng.normal(0, .035)), [(f, rng.uniform(.3, 1), rng.uniform(.05, .13)), (f*1.51, rng.uniform(.1, .5), .05)], rng.uniform(.35, .75))
jingle = np.fft.irfft(np.fft.rfft(jingle, axis=1)/(1+(freq/6500)**4), N, axis=1)
jingle /= np.std(jingle)
mix = bed+bells*.20+jingle*.085


def harness(seconds, beats):
    """three deer at a trot: every step shakes all the bells of the harness, each bell always with its own note, every second step a little harder"""
    n = round(RATE*seconds)
    out = np.zeros((2, n))
    bells = [(rng.uniform(2300, 5600), rng.uniform(.35, 1), rng.uniform(.25, .85)*np.pi/2) for _ in range(26)]
    long = np.arange(round(RATE*.8))/RATE
    for step in range(beats):
        beat = step*seconds/beats
        for f, loud, pan in bells:
            for knock in range(2):  # the ball in it strikes there and back
                at = beat+.012+abs(rng.normal(0, .022))+knock*rng.uniform(.05, .10)
                hard = loud*(1 if step % 2 == 0 else .66)*(1-.55*knock)*rng.uniform(.6, 1.1)
                wave = sum(a*np.sin(2*np.pi*f*r*long+rng.random()*6.28)*np.exp(-long/d) for r, a, d in ((1, 1, .16), (1.52, .55, .11), (2.21, .30, .07), (2.93, .12, .04)))
                wave[:24] *= np.linspace(0, 1, 24)
                where = (round(at*RATE)+np.arange(len(long))) % n
                out[0, where] += wave*hard*np.cos(pan)
                out[1, where] += wave*hard*np.sin(pan)
    f = np.fft.rfftfreq(n, 1/RATE)
    return np.fft.irfft(np.fft.rfft(out, axis=1)/(1+(f/7000)**4), n, axis=1)


def save(name, x, loud):
    x = x*(loud/np.sqrt(np.mean(x**2)))
    x *= min(1, PEAK/np.abs(x).max())
    target = Path(__file__).resolve().parents[2]/f"assets/audio/{name}.mp3"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "2", "-i", "-", "-codec:a", "libmp3lame", "-b:a", "80k", str(target)], input=x.T.astype("<f4").tobytes(), check=True)
    step = np.abs(np.diff(x, axis=1))
    print(f"{name}: {x.shape[1]/RATE:.2f} s, loudness {np.sqrt(np.mean(x**2)):.3f}, peak {np.abs(x).max():.2f}; step across the seam {np.abs(x[:, 0]-x[:, -1]).max():.4f}, usual step {np.quantile(step, .99):.4f}; {target.stat().st_size//1024} KB")


save("noel", mix, .12)
save("noel-bells", harness(8., 22), .11)
