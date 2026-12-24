"""The last word: takes the banks as the game gets them, cuts them up as the game does and hears every piece, and some calls of random stages joined from pieces.
It listens after another pair of calls than make.py did when it chose, so its count is an honest one; do not choose takes by it.

    cache/audio/codriver-venv/bin/python art/audio/codriver/check.py [--voice orus]
"""
import argparse, json, random, subprocess

import numpy as np

import make, words
from ears import RATE, level, plain
from radio import loudness

p = argparse.ArgumentParser(); p.add_argument('--voice', default=make.VOICE); studio = make.Studio(p.parse_args().voice); studio.choice = make.Choice(studio.takes, studio.before)
AUDIO = make.ROOT / 'assets/audio'; sheet = json.loads((AUDIO / 'codriver.json').read_text()); banks = {}
for name in sheet:
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(AUDIO / f'{name}.mp3'), '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
    banks[name] = np.roll(x, int(0.1 * RATE) - int(np.abs(x[:RATE // 4]).argmax()))
said = lambda bank, key: banks[bank][int(sheet[bank][key][0] * RATE):int(sum(sheet[bank][key]) * RATE)]
pieces = {}
for bank, keys in sheet.items():
    for key in keys:
        if key not in ('switchon', 'switchoff', 'line'): pieces.setdefault(key, (bank, key))
keys = list(pieces); clips = [said(*pieces[k]) for k in keys]; heard, ok = studio.right(clips, keys, 'radio', number=2)
print(f'{sum(ok)} of {len(keys)} pieces are right, word for word')
for k, h, q in zip(keys, heard, ok):
    if not q: print('  ', words.phrase(k), '->', h[-60:])
loud = np.array([loudness(x) for x in clips]); print(f'loudness {np.median(loud):.1f} dB, all within {np.abs(loud - np.median(loud)).max():.1f} dB; highest peak {max(np.abs(x).max() for x in clips):.2f}')
edge = [max(level(x)[0], level(x[-240:])[0]) / np.percentile(level(x), 95) for x in clips]; print('loudest cut edge (10 ms, against the voice):', [(keys[i], round(float(edge[i]), 2)) for i in np.argsort(edge)[::-1][:5]])
short = [(len(x) / RATE / make.limit(k, studio.before), k) for k, x in zip(keys, clips) if k not in words.LINES]; print(f'time against the first voice: middle {np.median([a for a, _ in short]):.2f}, most {max(short)[0]:.2f} ({max(short)[1]})')
calls = [k for k in json.loads((make.HERE / 'random.json').read_text())['heard']]; random.Random(5).shuffle(calls); have = frozenset(tuple(k.split('+')) for b in ('voice-random', 'voice-common') for k in sheet[b]); joined = [c for c in calls if len(words.split(tuple(c.split('+')), have)) > 1][:60]
def glue(call):
    out = []
    for i, p in enumerate(words.split(tuple(call.split('+')), have)): k = '+'.join(p); out += ([np.zeros(int((0.04 if k[0].isdigit() else 0.02) * RATE))] if i else []) + [said('voice-random' if k in sheet['voice-random'] else 'voice-common', k)]
    return np.concatenate(out)
heard, ok = studio.right([glue(c) for c in joined], joined, 'radio', number=2); print(f'{sum(ok)} of {len(joined)} joined calls of random stages are right')
for k, h, q in zip(joined, heard, ok):
    if not q: print('  ', words.phrase(k), '->', h[-70:])
