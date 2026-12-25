"""Which of the two vans is being made: `--van errand` or `--van dripper` on the command line (after `--` in Blender), else FOC_VAN, else the ice-cream van."""
import os, sys


def _which():
    if '--van' in sys.argv:
        i = sys.argv.index('--van'); v = sys.argv[i + 1]; del sys.argv[i:i + 2]; os.environ['FOC_VAN'] = v
    return os.environ.get('FOC_VAN', 'dripper')


VAN = _which(); assert VAN in ('errand', 'dripper'), VAN
DR = VAN == 'dripper'
COMMON = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(COMMON)
OUT = os.path.join(ROOT, 'out', VAN) + '/'; WORK = os.path.join(ROOT, 'work', VAN) + '/'
os.makedirs(OUT, exist_ok=True); os.makedirs(WORK, exist_ok=True)
for _p in (os.path.join(ROOT, '..', 'cockpit'), os.path.join(ROOT, VAN), COMMON):
    if _p in sys.path: sys.path.remove(_p)
    sys.path.insert(0, _p)
WORKS = dict(errand=('#eceeea', '#2a2d31', '#d9482b'), dripper=('#fff0d8', '#ee8fab', '#78cbbb'))[VAN]
