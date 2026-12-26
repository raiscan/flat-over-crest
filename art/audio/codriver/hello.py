"""Three to five seconds in which a co-driver says who is speaking, for the page where one flicks through the voices: hello.mp3, over the same radio, with the line opening and shutting.

    cache/audio/codriver-venv/bin/python art/audio/codriver/hello.py rory [--takes 4]
"""
import argparse, subprocess
from concurrent.futures import ThreadPoolExecutor
from difflib import SequenceMatcher

import numpy as np
import soundfile as sf

from ears import RATE, Ears, bare, measure, tighten
from frail import onair
from make import CACHE, LEVEL, OUT, RADIO
from radio import loudness, openline, opening, squelch
from speak import left, speak, used
from voices import HELLO, VOICES, Voice

p = argparse.ArgumentParser(); p.add_argument('voice', choices=VOICES); p.add_argument('--takes', type=int, default=4); a = p.parse_args(); v = Voice(a.voice); money = used(); how, text = HELLO[a.voice]; ears = Ears(CACHE / f'heard-{a.voice}.json', 'fi' if v.finnish else 'en')


def overair(x):
    """one message, as the game would send it"""
    first, last, line = opening(RADIO), squelch(RADIO), openline(2.0, RADIO) * 0.5; talk = onair(x, v, RADIO, LEVEL, True); y = np.zeros(len(first) + len(talk) + len(last) - int(0.016 * RATE)); at = 0
    for q, over in ((first, 0.012), (talk, 0.004), (last, 0)): y[at:at + len(q)] += q; at += len(q) - int(over * RATE)
    n = len(y) - len(last); y[:n] += np.resize(line, n); return y


with ThreadPoolExecutor(8) as pool: takes = [bare(tighten(sf.read(q)[0], *((0.16, 0.26) if v.finnish else (0.14,)))) for q in pool.map(lambda n: speak(v.model, voice=v.voice, take=8000 + n, **v.alone(how, text)), range(a.takes))]
made = [overair(x) for x in takes]; heard = ears.hear([np.pad(y, (n, 4800)) for y in made for n in (2400, 4800, 7200)]); want = v.plain(text); marks = []
for i, x in enumerate(takes): h = heard[i * 3:i * 3 + 3]; m = measure(x); marks.append((sum(v.meaning(q) == v.meaning(text) for q in h), round(sum(SequenceMatcher(None, v.meaning(q), v.meaning(text), False).ratio() for q in h) / 3, 2), 0 if len(made[i]) < 5.4 * RATE else -1, m['melody'])); print(f"  take {i + 1}: right {marks[i][0]} of 3, {len(made[i]) / RATE:.1f} s, melody {m['melody']:.1f} |", h[0])
best = max(range(len(takes)), key=lambda i: marks[i]); to = OUT / a.voice; to.mkdir(parents=True, exist_ok=True); wav = CACHE / f'hello-{a.voice}.wav'; sf.write(wav, made[best].astype(np.float32), RATE, subtype='FLOAT')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(wav), '-ac', '1', '-codec:a', 'libmp3lame', '-b:a', '64k', '-map_metadata', '-1', '-fflags', '+bitexact', str(to / 'hello.mp3')], check=True); wav.unlink()
print(f'{a.voice}: take {best + 1}, {len(made[best]) / RATE:.1f} s, {loudness(made[best]):.1f} dB, {(to / "hello.mp3").stat().st_size / 1000:.0f} kB; spent {used() - money:.3f}, left {left():.2f}')
