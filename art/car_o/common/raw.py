"""Unpack out/tex into plain bytes for look.py, so that it can map them instead of loading them: python3 common/raw.py --van dripper"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import van
from PIL import Image
S, O = van.OUT + 'tex/', van.WORK + 'raw/'; os.makedirs(O, exist_ok=True)
HALF = '--half' in sys.argv                                                   # less memory for the previews while others need the computer
for n in sorted(os.listdir(S)):
    if n.rsplit('.', 1)[-1] in ('png', 'webp', 'jpg') and not n.endswith('_rgh.webp') and (not n.endswith('_nrm.jpg') or n == 'paint_nrm.jpg'):
        old = [f for f in os.listdir(O) if f.startswith(n + '.')]
        if old and os.path.getmtime(O + old[0]) > os.path.getmtime(S + n): continue
        for f in old: os.remove(O + f)
        im = Image.open(S + n).convert('RGBA').transpose(Image.FLIP_TOP_BOTTOM); im = im.reduce(2) if HALF and im.width == 4096 else im; open(O + '%s.%dx%d' % (n, *im.size), 'wb').write(im.tobytes())
        if n == 'livery_decals.webp': im = im.reduce(8 if HALF else 16); open(O + 'lod4.%dx%d' % im.size, 'wb').write(im.tobytes())
