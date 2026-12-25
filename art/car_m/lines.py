"""Write down the outlines the painter needs (door, window frame, wing): blender -b --python lines.py -> lines.json (or, without Blender, tools/plain.py lines.py)"""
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


L = dict(frame=around(lambda y, z: max(body.f_up_front(Vector((0.6, y, z))), 0.87 - z), 0.05, 1.08), door=around(lambda y, z: body._ffd(y, z) if z < 0.98 else z - 0.98, 0.14, 0.57),
         wing_top=[(round(float(y), 4), round(body.xb(float(y)), 4)) for y in np.linspace(0.74, 1.93, 40)], side=[(round(float(y), 4), round(float(D.side_x(y)), 4)) for y in np.linspace(-1.93, 1.95, 60)],
         belt=[(round(float(y), 4), round(float(D.z_sh(y)), 4)) for y in np.linspace(-1.93, 1.95, 60)], roof=[(round(float(y), 4), round(float(D.roof_side(y)), 4)) for y in np.linspace(-1.60, 0.40, 30)], rail=[(round(float(y), 4), round(float(body.RAILZ(y)), 4)) for y in np.linspace(-1.60, 0.40, 30)], arch=[D.YW, D.ZA, D.RA], crease=D.ZC,
         door_y=[body.YD0, body.YD1], quarter=body.RG, swage=[(round(float(y), 4), round(float(D.SW_X(y)), 4)) for y in np.linspace(0.85, 1.80, 12)])
json.dump(L, open(HERE + '/lines.json', 'w'), separators=(',', ':'), default=float); print('lines.json written')
