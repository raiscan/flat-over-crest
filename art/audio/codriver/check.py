"""The last word: takes the banks as the game gets them, cuts them up as the game does and hears every piece once, and some calls of random stages joined from pieces.
It listens after another call than make.py did when it chose, so its count is an honest one; do not choose takes by it.

    cache/audio/codriver-venv/bin/python art/audio/codriver/check.py rory
"""
import argparse, json, random, re, subprocess

import numpy as np

import make, words
from ears import RATE, level
from make import CACHE, HERE, OUT, ROOT, VOICES, Choice, Studio, kind, limit
from radio import loudness
from speak import left, used

p = argparse.ArgumentParser(); p.add_argument('voice', choices=VOICES); name = p.parse_args().voice; studio = Studio(name); studio.choice = Choice(studio.takes, studio.before); v = studio.voice; money = used()
folder = OUT / name; sheet = json.loads((folder / 'codriver.json').read_text()); sheet.pop('voice-words', None); banks = {}; size = sum(f.stat().st_size for f in folder.glob('voice-*.mp3') if f.stem != 'voice-words')
for bank in sheet:
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-threads', '1', '-i', str(folder / f'{bank}.mp3'), '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32); banks[bank] = np.roll(x, int(0.1 * RATE) - int(np.abs(x[:RATE // 4]).argmax()))
said = lambda bank, key: banks[bank][int(sheet[bank][key][0] * RATE):int(sum(sheet[bank][key]) * RATE)].astype(float)


def facts(text):
    """left, right, hairpin and all the numbers in a string from plain()"""
    return re.findall(r'left|right|vasen|oikee|hairpin|neula|\d+', text)


def report(what, clips, keys):
    wrong = 0; said_before = studio.lead(2)[1]; got = studio.right(clips, keys, number=2); exact, same = sum(e for _, e, _ in got), sum(m for _, _, m in got); print(f'{what}: {exact} of {len(keys)} word for word, {same} in their meaning')
    if (rude := [v.phrase(k) for k, (h, _, _) in zip(keys, got) if make.RUDE.search(h)]): print('   RUDE:', rude)
    for k, (h, _, m) in zip(keys, got):
        if not m:
            a, b = facts(v.meaning(h))[len(facts(v.meaning(said_before))):], facts(v.meaning(v.phrase(k))); other = any(q not in b for q in a); wrong += other; print('   ' + ('XX ' if other else '!! ' if a != b else '   ') + v.phrase(k), '->', h[-46:])
    print(f'   heard as another number or direction: {wrong}'); return same


pieces = {}
for bank, keys in sheet.items():
    for key in keys:
        if key not in ('switchon', 'switchoff', 'line'): pieces.setdefault(key, (bank, key))
keys = list(pieces); clips = [said(*pieces[k]) for k in keys]; missing = [k for k in studio.keys if k not in pieces]; print(f'{name}: {len(keys)} pieces, {sum(s for b in sheet.values() for _, s in b.values()):.0f} s, {size / 1e6:.2f} MB; missing {missing}')
same = report('pieces (XX = heard as another number or direction, !! = a number or direction not understood)', clips, keys); (CACHE / f'check-{name}.json').write_text(json.dumps([same, len(keys)]))
loud = np.array([loudness(x) - make.LEVEL - make.LOUD.get(kind(k), 0) for k, x in zip(keys, clips)]); print(f'loudness within {np.abs(loud - np.median(loud)).max():.1f} dB of the plan; highest peak {max(np.abs(x).max() for x in clips):.2f}')
edge = [max(level(x)[0], level(x[-240:])[0]) / np.percentile(level(x), 95) for x in clips]; print('loudest cut edges:', [(keys[i], round(float(edge[i]), 2)) for i in np.argsort(edge)[::-1][:4]])
times = sorted(((len(x) / RATE, len(x) / RATE / limit(k, studio.before), k) for k, x in zip(keys, clips) if k not in words.LINES), reverse=True); print(f'time against the very first voice: middle {np.median([b for _, b, _ in times]):.2f}, most {max(b for _, b, _ in times):.2f}; longest:', ', '.join(f'{a:.1f} s {v.phrase(k)}' for a, _, k in times[:4]))
now = {k: q[1] for b in json.loads((ROOT / 'assets/audio/codriver.json').read_text()).values() for k, q in b.items()} if (ROOT / 'assets/audio/codriver.json').exists() else {}
more = [a - now[k] for a, _, k in times if k in now]
if more: print(f'longer than the voice of 24 December: middle {np.median(more):.2f} s, nine of ten under {np.percentile(more, 90):.2f} s, most {max(more):.2f} s')
calls = list(json.loads((HERE / 'random.json').read_text())['heard']); random.Random(5).shuffle(calls); have = frozenset(tuple(k.split('+')) for b in ('voice-random', 'voice-common') for k in sheet[b]); joined = [c for c in calls if len(words.split(tuple(c.split('+')), have)) > 1][:50]
def glue(call):
    out = []
    for i, q in enumerate(words.split(tuple(call.split('+')), have)): k = '+'.join(q); out += ([np.zeros(int((0.04 if k[0].isdigit() else 0.02) * RATE))] if i else []) + [said('voice-random' if k in sheet['voice-random'] else 'voice-common', k)]
    return np.concatenate(out)
report('joined calls of random stages', [glue(c) for c in joined], joined); print(f'spent {used() - money:.2f}, left {left():.2f}')
