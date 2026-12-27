"""A small scoring stage. Times in seconds, pan from -1 to 1, middle C is 60."""
import json
from pathlib import Path
import re
import subprocess

import numpy as np
from scipy import ndimage, signal
import soundfile as sf

RATE = 48000
TAU = 2 * np.pi
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def clock(seconds):
    return np.arange(round(seconds * RATE)) / RATE


def rms(x):
    return np.sqrt(np.mean(x*x) + 1e-18)


def db(x):
    return 20 * np.log10(np.maximum(1e-9, x))


def peak(x):
    return x / max(1e-9, np.max(abs(x)))


def tone(x, freq, kind='low', order=2):
    return signal.sosfilt(signal.butter(order, freq, btype=kind, fs=RATE, output='sos'), x, axis=0)


def edge(t, attack, release):
    # Rounded corners even for the very short blows of the hammer.
    return np.sin(np.minimum(1, np.minimum(t/attack, (t[-1]-t)/release)) * TAU/4)**2


def place(out, at, x, gain, pan):
    start = round(at * RATE)
    a, b = max(0, start), min(len(out), start+len(x))
    if b <= a:
        return
    y = x[a-start:b-start] * gain
    out[a:b, 0] += y * np.sqrt(1-pan)
    out[a:b, 1] += y * np.sqrt(1+pan)


def room(rng, length):
    """Reflection from the bench, boards on the wall, then a dark, diffuse tail."""
    t = clock(length)
    noise = rng.standard_normal(len(t))
    direct = tone(noise, 6200) * np.exp(-12*t/length)
    late = tone(noise, 2100) * np.exp(-7*t/length)
    impulse = tone((direct + 1.4*late) * edge(t, .09, .05), 145, 'high')
    impulse /= np.linalg.norm(impulse)
    for ms, gain in [(18, .36), (28, -.28), (39, .26), (61, -.19), (80, .17)]:
        impulse[round((ms + rng.uniform(-3, 3)) * RATE/1000)] += gain
    return impulse.astype('f')


def meter(x):
    result = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-threads', '1', '-f', 'f32le',
                             '-ar', str(RATE), '-ac', '2', '-i', '-', '-af', 'ebur128=peak=true:framelog=verbose',
                             '-f', 'null', '-'], input=x.astype('<f4', copy=False).tobytes(), check=True, stderr=subprocess.PIPE)
    report = result.stderr.decode().split('Summary:')[-1]
    return tuple(float(re.search(key + r':\s+([-0-9.]+)', report)[1]) for key in ('I', 'Peak'))


def write_wav(path, x):
    if not np.max(np.abs(x)) < 1:
        raise ValueError(f'Clipped stem {path}')
    # Round to the nearest count so a quiet room isn't stuck one count below zero.
    sf.write(path, np.rint(x*8388608) / 8388608, RATE, subtype='PCM_24')


def encode(wav, mp3, rate=128):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-codec:a', 'libmp3lame',
                    '-b:a', f'{rate}k', '-map_metadata', '-1', mp3], check=True)


class Stage:
    def __init__(self, seconds):
        self.seconds = seconds
        self.rng = np.random.default_rng(197811)
        self.tracks = {part: np.zeros((round(seconds*RATE), 2), 'f')
                       for part in ('engines', 'tune', 'drums', 'body', 'machinery')}
        self.strokes = []
        self.tuning = []

    def add(self, part, at, x, gain, pan=0):
        place(self.tracks[part], at, x, gain, pan)

    def stroke(self, at, car, note, length, gain, pan, load=.9, slide=1, run=None):
        request = dict(car=car, hz=hz(note) if note else 0, samples=round(length*RATE), load=load)
        request['from'] = slide
        if run:
            request['run'] = [(t, hz(p), gas) for t, p, gas in run]
        self.strokes.append((request, at, gain, pan))

    def garage(self):
        pcm = subprocess.check_output(['bun', HERE / 'garage.ts'], input=json.dumps([s[0] for s in self.strokes]).encode())
        first = pcm.index(b'\n')
        self.horns = json.loads(pcm[:first])
        track = np.frombuffer(pcm, '<f4', offset=first+1)
        for request, at, gain, pan in self.strokes:
            n = request['samples']
            x, track = track[:n], track[n:]
            t = np.arange(n) / RATE
            f, car = request['hz'], request['car']
            if not f:
                self.add('drums', at, peak(x * edge(t, .0004, .02)), gain, pan)
                continue
            bass = car == 'bull'
            x = tone(x, [32, 830 if bass else 2850], 'band')
            # Add the pressure from the preceding firings, one period apart. The tuned partials
            # agree, the loud half orders from the two banks fall back behind the note.
            if car != 'bock':
                taps = 8 if bass else 4
                y = x.copy()
                for k in range(1, taps):
                    delay = round(k*RATE/f)
                    y[delay:] += x[:-delay]
                x = .25*x + .75*y/taps
            if t[-1] > .30 and 'run' not in request and request['from'] > .84:
                self.check_pitch(car, f, x[int(.12*RATE):])
            x = x / rms(x)
            if bass:
                # Reinforce the long note, with four adjacent firing harmonics for
                # speakers that lose the fundamental. Follow the phase of the car.
                phase = TAU*t*f + np.angle(np.dot(x, np.exp(-1j*TAU*t*f)))
                x = .75*x + .93*np.cos(phase)
                first = int(np.ceil(310/f))
                for n, weight in enumerate((.195, .17, .14, .1), first):
                    x += weight*np.cos(n*phase)
            bow = edge(t, .026 if bass else .012, min(.14, t[-1]*.37))
            x *= bow * (.75 + .36*np.exp(-t*8))
            self.add('engines', at, x, gain, pan)
        assert not len(track)

    def check_pitch(self, car, f, x):
        # Follow the first partial around the intended pitch with a padded, interpolated FFT.
        n = 1 << (len(x)*8-1).bit_length()
        spec = abs(np.fft.rfft(x*np.hanning(len(x)), n))
        a, b = round(.88*f*n/RATE), round(1.12*f*n/RATE)
        k = a + np.argmax(spec[a:b+1])
        left, centre, right = np.log(spec[k-1:k+2])
        dest = k + .5*(left-right)/(left+right-2*centre)
        self.tuning.append((car, f, 1200*np.log2(dest*RATE/n/f)))

    def space(self):
        rng = np.random.default_rng(204)
        for part, wet, length in [('engines', .17, 1.38), ('tune', .36, 2.48), ('drums', .32, 1.84),
                                  ('body', .47, 2.68), ('machinery', .205, .86)]:
            x = self.tracks[part]
            dry = x.mean(axis=1)
            # Keep round-off in the FFT out of the silence before the first sound.
            first = np.argmax(dry != 0)
            # Draw the room in for the letters, let it out once for the sheep.
            # The last pull of the cord is close enough to touch.
            if part == 'machinery':
                wet *= np.interp(np.arange(len(x))/RATE, [87, 88, 90, 91, 92.4, 93], [1, 0, 0, 1, 1, 0]).astype('f')
            for side in range(2):
                ir = room(rng, length)
                reflections = wet * signal.oaconvolve(ir, dry)[:len(x)]
                x[first:, side] += reflections[first:]
            if part != 'machinery':
                end = min(len(x), 88*RATE)
                fade = int(RATE*.44)
                x[end-fade:end] *= np.linspace(1, 0, fade)[:, None]
                x[end:] = 0

    def print_mix(self, out, name, stems=True):
        out.mkdir(parents=True, exist_ok=True)
        for car in sorted(set(c for c, _, _ in self.tuning)):
            e = np.abs([v for c, _, v in self.tuning if c == car])
            print(car, len(e), 'strokes, absolute cents median/p95/max', np.round(np.percentile(e, [50, 95, 100]), 2))
        self.space()
        x = sum(self.tracks.values())
        level, _ = meter(x)
        # One gain for both channels and all five stems. Catch only the tops of slams.
        scale = 10**((-16-level)/20)
        width = int(RATE*.006)
        top = np.max(np.abs(x), axis=1)
        ceiling = ndimage.maximum_filter1d(top, width*4)
        limit = np.minimum(1, .75/np.maximum(1e-6, ceiling*scale))
        gain = scale * ndimage.uniform_filter1d(limit, width*3)
        x *= gain[:, None]
        level, tp = meter(x)
        print(name, level, 'LUFS', tp, 'dBTP, peak reduction', round(-db(limit.min()), 1), 'dB')
        if tp >= -1 or abs(level+16) > .6:
            raise ValueError('Check mix levels')
        for part, track in self.tracks.items():
            track *= gain[:, None]
            mid = track.mean(axis=1)
            band = tone(mid, [320, 4200], 'band')
            print(part, 'RMS, mono loss, small speaker RMS (dB)', np.round([db(rms(track)), db(rms(mid)/rms(track)), db(rms(band))], 1))
            if stems:
                write_wav(out / (part+'.wav'), track)
        write_wav(out / (name+'.wav'), x)
        return x
