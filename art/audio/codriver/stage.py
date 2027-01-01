"""One more stage for a co-driver who is already in the game: asks only for the calls nobody has said yet, takes the others from the recordings there are, and makes one bank. No other file changes.

    cache/audio/codriver-venv/bin/python art/audio/codriver/stage.py rory noel-1 [--takes 4] [--ask] [--join] [--again right2+overcrest+40]

The stage has to stand in calls.json (tools/calls.ts), or is `random`: then the welcomes to the circuits and the Dust Run go to the end of that bank, and nothing else in it changes. Works in cache/audio/codriver/out; then check.py and place.py as always.
"""
import argparse, json, re, subprocess

import numpy as np

import make, words
from ears import RATE
from make import CACHE, OUT, Studio, append, pack, sounds
from radio import loudness
from speak import allowed, used
from voices import LOUD, VOICES, kind

EXTRA = {'noel': ' It is Christmas Eve, it snows, and fairy lights hang in the trees: a little more warmth and a smile in the voice, but every call is as quick and as clear as ever.'}


def main():
    p = argparse.ArgumentParser(description=__doc__.split('\n')[0]); p.add_argument('voice', choices=VOICES); p.add_argument('stage'); p.add_argument('--takes', type=int, default=4); p.add_argument('--rounds', type=int, default=2); p.add_argument('--ask', action='store_true', help='only record the first takes, listen later: that is waiting, not work'); p.add_argument('--join', action='store_true', help='asks for nothing: a call that nobody has said is put together from well understood pieces of others'); p.add_argument('--again', nargs='*', default=[], help='calls of this stage whose takes are all no good: they are thrown away, and he says them anew'); a = p.parse_args(); money = used()
    studio = Studio(a.voice); studio.voice.extra = EXTRA.get(a.stage.split('-')[0], ''); sheet = json.loads((OUT / a.voice / 'codriver.json').read_text()); studio.keys = keys = [k for k in dict.fromkeys(words.AWAY if a.stage == 'random' else words.fixed()[a.stage]) if k not in sheet['voice-common']]
    for k in a.again: assert k in keys, k; print('  thrown away:', k, len(studio.takes.all.pop(k, [])), 'takes')
    need = {k: a.takes for k in keys if not studio.takes.all.get(k) and not a.join}; say = studio.voice.phrase; print(f'{a.voice} {a.stage}: {len(keys)} pieces beside the common ones, new: {[say(k) for k in need]}; {allowed():.2f} dollars allowed', flush=True)
    if allowed() < 0.005 * len(need): raise SystemExit('not enough money for this stage')
    for turn in range(a.rounds):
        if need:
            if allowed() < 0.02: print('  that is enough money'); break
            studio.takes.ask(need, (150 if a.again else 100) + turn)
        if a.ask: print(f'  recorded; spent {used() - money:.3f}'); return
        studio.takes.measure(); got, without = studio.best(); need = {k: 3 for k in without}
        if not without or a.join: break
    for k in without: print(f'  right {studio.votes[k]:.0%}:', say(k), '|', studio.wrong.get(k, [])[:3])
    if (poor := [k for k in without if kind(k) not in ('word', 'line') and studio.votes[k] < 0.5]):       # the shorter calls and words inside them that this voice has said well elsewhere
        inside = {'+'.join(c[a:b]) for k in poor for c in [k.split('+')] for a in range(len(c)) for b in range(a + 1, len(c) + 1)} & {k for k, ts in studio.takes.all.items() if ts}
        studio.keys = list(dict.fromkeys([*keys, *inside])); got, _ = studio.best()
    good = sounds(studio, got)
    if (gone := [k for k in keys if k not in good]): raise SystemExit(f'nobody says {gone}')
    bank = f'voice-{a.stage}'; print(f'  packed: %.0f s, %d bytes' % (append if a.stage == 'random' else pack)(bank, {k: good[k] for k in keys}, sheet, OUT / a.voice)); (OUT / a.voice / 'codriver.json').write_text(json.dumps(sheet, separators=(',', ':'), ensure_ascii=False) + '\n')

    # as loud as the other stages? the plan says how much louder a hairpin is than an easy call
    def level_(name):
        x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-threads', '1', '-i', str(OUT / a.voice / f'{name}.mp3'), '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32); x = np.roll(x, int(0.1 * RATE) - int(np.abs(x[:RATE // 4]).argmax()))
        return [loudness(x[int(at * RATE):int((at + s) * RATE)].astype(float)) - LOUD.get(kind(k), 0) for k, (at, s) in sheet[name].items()]
    here = level_(bank); others = [q for b in sheet if re.search('-[12]$', b) and b != bank for q in level_(b)]; print(f'  an easy call in this bank: {np.median(here):.1f} dB ({min(here):.1f} to {max(here):.1f}); in the other stages {np.median(others):.1f} dB ({min(others):.1f} to {max(others):.1f})')
    print('  longest:', ', '.join(f'{s:.2f} s {say(k)}' for k, (_, s) in sorted(sheet[bank].items(), key=lambda q: -q[1][1])[:3]), f'; spent {used() - money:.3f}')


if __name__ == '__main__': main()
