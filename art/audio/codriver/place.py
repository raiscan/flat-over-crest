"""Puts a finished co-driver into the game, all of its files in one go: a game that is being played or built meets either the old set or the new one.

    cache/audio/codriver-venv/bin/python art/audio/codriver/place.py rory
"""
import json, re, shutil, subprocess, sys, time

import words
from make import CACHE, HERE, OUT, ROOT

name = sys.argv[1]; made = OUT / name; sheet = json.loads((made / 'codriver.json').read_text()); banks = {'voice-common', 'voice-random', *(f'voice-{s}' for s in words.fixed())}; there = {f.stem for f in made.glob('*.mp3')}
if banks - set(sheet) or set(sheet) - there or 'hello' not in there: sys.exit(f'not complete: {sorted((banks | set(sheet) | {"hello"}) - there)} {sorted(banks - set(sheet))}')
if (missing := [k for k in [*words.COMMON, 'switchon', 'switchoff', 'line'] if k not in sheet['voice-common']]): sys.exit(f'not complete: {missing}')
to = ROOT / 'assets/audio/voices' / name; new = to.with_name('.' + name); to.parent.mkdir(parents=True, exist_ok=True); shutil.rmtree(new, ignore_errors=True); new.mkdir()
for f in [made / 'codriver.json', *(made / f'{b}.mp3' for b in [*sheet, 'hello'])]: shutil.copyfile(f, new / f.name)
if to.exists(): subprocess.run(['mv', '--exchange', '-T', str(new), str(to)], check=True); shutil.rmtree(new)
else: new.rename(to)

# seconds by which the calls have to begin sooner than those of the very first voice: as test/audio measures it
whole = [s for bank, slices in sheet.items() if re.search('-[12]$', bank) for _, s in slices.values()]; early = sum(whole) / len(whole) - 1.51 + max(0.0, sheet['voice-common']['switchon'][1] - 0.032)
right, of = json.loads((CACHE / f'check-{name}.json').read_text()); size = lambda some: sum(f.stat().st_size for f in some) / 1e6; banks = [f for f in to.glob('voice-*.mp3') if f.stem != 'voice-words']; more = f", {len(sheet['voice-words'])} menu words {size([to / 'voice-words.mp3']):.2f} MB" if 'voice-words' in sheet else ''
with open(HERE / 'DONE.txt', 'a') as f: f.write(f'{name}: {time.strftime("%d %B %H:%M UTC", time.gmtime())}, early {early:.2f}, {right} of {of} clips understood at one hearing, calls {size(banks):.2f} MB, hello {size([to / "hello.mp3"]) * 1000:.0f} kB{more}\n')
print(f'{name} is in the game, early {early:.2f}: {len(sheet) + 1} sounds, {sum(f.stat().st_size for f in to.iterdir()) / 1e6:.2f} MB')
