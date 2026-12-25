"""Write down the outlines the painter needs (door, window frame, wing): blender -b --python lines.py -> lines.json"""
import sys, os, json, math
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np
from mathutils import Vector
import body, design as D


def around(f, cy, cz, n=360):
    out = []
    for k in range(n):
        a = 2 * math.pi * k / n; lo, hi = 0.01, 1.5
        for _ in range(26):
            m = (lo + hi) / 2
            if f(cy + math.cos(a) * m, cz + math.sin(a) * m) < 0: lo = m
            else: hi = m
        out.append((round(cy + math.cos(a) * lo, 4), round(cz + math.sin(a) * lo, 4)))
    return out


L = dict(frame=around(lambda y, z: max(body.f_up_front(Vector((0.6, y, z))), 0.84 - z), 0.0, 1.05), door=around(lambda y, z: body._ffd(y, z) if z < 0.95 else z - 0.95, 0.1, 0.55),
         wing_top=[(round(float(y), 4), round(body.xb(float(y)), 4)) for y in np.linspace(0.65, 1.72, 40)], side=[(round(float(y), 4), round(float(D.side_x(y)), 4)) for y in np.linspace(-1.7, 1.72, 60)],
         belt=[(round(float(y), 4), round(float(D.z_sh(y)), 4)) for y in np.linspace(-1.7, 1.72, 60)], arch=[D.YW, D.ZA, D.RA], dents=[D.DENT, D.DENT2], swage=[(round(float(y), 4), round(float(D.SW_X(y)), 4)) for y in np.linspace(0.75, 1.65, 12)])
json.dump(L, open(HERE + '/lines.json', 'w'), separators=(',', ':')); print('lines.json written')
