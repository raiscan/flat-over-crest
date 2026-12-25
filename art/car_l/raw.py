"""Unpack out/tex into plain bytes for look.py, so that it can map them instead of loading them: python3 raw.py"""
import os
from PIL import Image
H = os.path.dirname(os.path.abspath(__file__)); S, O = H + '/out/tex/', H + '/work/raw/'; os.makedirs(O, exist_ok=True)
for n in sorted(os.listdir(S)):
    if n.rsplit('.', 1)[-1] in ('png', 'webp', 'jpg') and not n.endswith('_rgh.webp') and (not n.endswith('_nrm.jpg') or n in ('paint_nrm.jpg', 'suit_nrm.jpg')):
        old = [f for f in os.listdir(O) if f.startswith(n + '.')]
        if old and os.path.getmtime(O + old[0]) > os.path.getmtime(S + n): continue
        for f in old: os.remove(O + f)
        im = Image.open(S + n).convert('RGBA').transpose(Image.FLIP_TOP_BOTTOM); open(O + '%s.%dx%d' % (n, *im.size), 'wb').write(im.tobytes())
        if n == 'livery_decals.webp': im = im.reduce(16); open(O + 'lod4.%dx%d' % im.size, 'wb').write(im.tobytes())
