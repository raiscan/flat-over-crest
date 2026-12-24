"""The spectators. They are built by `people/make.py` inside Blender from the CC0 MakeHuman body and clothes (see SOURCES.md);
this file only starts that build, so that `python art/props/build.py --only crowd` goes on working.

Needs `blender` (5.x), ImageMagick, and the unpacked asset packs under `cache/props/` that SOURCES.md lists.
"""
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LOOKS = 'wet', 'warm', 'snow'


def build(output):
    """picture first, then the three wardrobes side by side; nothing is copied before all of it is there"""
    blender = shutil.which('blender') or os.path.expanduser('~/.local/bin/blender')
    make = [blender, '-b', '--factory-startup', '-P', str(ROOT / 'art/props/people/make.py'), '--']
    with tempfile.TemporaryDirectory(prefix='people-', dir=ROOT / 'cache') as work:
        subprocess.run([*make, work, '--atlas', '--look', ''], check=True)
        jobs = [subprocess.Popen([*make, work, '--look', look]) for look in LOOKS]
        if any([job.wait() for job in jobs]):
            raise SystemExit('the crowd was not built; the old files are still in place')
        subprocess.run(['magick', f'{work}/people.png', '-quality', '82', '-define', 'webp:exact=true', '-define', 'webp:alpha-quality=80', f'{work}/people.webp'], check=True)
        for name in ('people.webp', *(f'crowd-{look}.glb' for look in LOOKS)):
            if not os.path.getsize(f'{work}/{name}'):
                raise SystemExit(f'{name} is empty; the old files are still in place')
        for name in ('people.webp', *(f'crowd-{look}.glb' for look in LOOKS)):
            shutil.copyfile(f'{work}/{name}', Path(output) / name)


def crowd_models(look):
    """`build.py` asks for one wardrobe after the other and writes the files itself; make.py has its own writer and does all at once"""
    build(ROOT / 'assets/props')
    print('crowd: done by art/props/people/make.py')
    sys.exit(0)
