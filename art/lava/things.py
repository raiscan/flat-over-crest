"""Small things beside the road that only the island has: the yellow posts that show where it runs when the ash falls, and the rope round the geyser.
They are painted from the common sheet (art/props/materials.py). Run from the project's root: python art/lava/things.py ; writes assets/props/lava.glb
"""
from pathlib import Path

import numpy as np

from glb import Mesh, write

WOOD, CLOTH, PAINT, REFLECTOR = 2, 8, 14, 37


def paint(colour, tile):
    """a colour as one sees it on a screen, and what it is made of"""
    c = np.array([int(colour[i:i+2], 16)/255 for i in (0, 2, 4)])
    c = np.where(c <= .04045, c/12.92, ((c+.055)/1.055)**2.4)
    return (*(c*255), tile)


def ring(m, y0, y1, foot, head, tile):
    """walls between two outlines of the same number of corners, clockwise seen from above"""
    n = len(foot)
    for a in range(n):
        b = (a+1) % n
        m.polygon([(foot[a][0], y0[a], foot[a][1]), (foot[b][0], y0[b], foot[b][1]), (head[b][0], y1[b], head[b][1]), (head[a][0], y1[a], head[a][1])], [(0, 1), (1, 1), (1, 0), (0, 0)], paint=tile)


def post(detail):
    """a hollow yellow post, a hand wide, its top cut slanting so that no snow stays on it; a white reflector on both faces"""
    m, yellow, white = Mesh(), paint('e9a90c', PAINT), paint('f4f1e6', REFLECTOR)
    out = [(-.055, -.02), (.055, -.02), (.055, .02), (-.055, .02)] if detail < 2 else [(-.055, -.012), (-.04, -.024), (.04, -.024), (.055, -.012), (.055, .012), (.04, .024), (-.04, .024), (-.055, .012)]
    out = out[::-1]
    top = [1.06+.045*(1 if x > 0 else -1) for x, _ in out]
    ring(m, [-.25]*len(out), top, out, out, yellow)
    m.polygon([(x, t, z) for (x, z), t in zip(out, top)], [(x/.12+.5, z/.05+.5) for x, z in out], paint=yellow)
    for side in (-1, 1):
        z = side*(.0215 if detail < 2 else .0255)
        p = [(-.032, .74, z), (.032, .74, z), (.032, .92, z), (-.032, .92, z)]
        m.polygon(p if side > 0 else p[::-1], [(0, 1), (1, 1), (1, 0), (0, 0)], paint=white)
    return m


def rope(detail, radius=4.3, count=13):
    """knee-high posts with a rope from one to the next, open towards the road (-z)"""
    m, wood, line = Mesh(), paint('8a7a63', WOOD), paint('b9b2a0', CLOTH)
    angles = [np.pi*(-.5+(.12+1.76*i/(count-1))) for i in range(count)]
    at = [np.array([radius*np.cos(a), radius*np.sin(a)]) for a in angles]
    side = 6 if detail == 2 else 4
    outline = [(.035*np.cos(-2*np.pi*k/side), .035*np.sin(-2*np.pi*k/side)) for k in range(side)]
    for x, z in at:
        o = [(x+a, z+b) for a, b in outline]
        ring(m, [-.35]*side, [.56]*side, o, o, wood)
        m.polygon([(a, .56, b) for a, b in o], [(.5, .5)]*side, paint=wood)
    steps = 5 if detail == 2 else 2
    for a, b in zip(at[:-1], at[1:]):
        sag = [.50-.13*(1-(2*k/steps-1)**2) for k in range(steps+1)]
        way = np.array([b[1]-a[1], a[0]-b[0]])/np.linalg.norm(b-a)*.011
        for k in range(steps):
            p, q = a+(b-a)*k/steps, a+(b-a)*(k+1)/steps
            for s in (-1, 1):
                w = way*s
                f = [(p[0]+w[0], sag[k]-.012, p[1]+w[1]), (q[0]+w[0], sag[k+1]-.012, q[1]+w[1]), (q[0]+w[0], sag[k+1]+.012, q[1]+w[1]), (p[0]+w[0], sag[k]+.012, p[1]+w[1])]
                m.polygon(f if s < 0 else f[::-1], [(0, 1), (1, 1), (1, 0), (0, 0)], paint=line)
    return m


if __name__ == '__main__':
    lods, names = [], []
    for name, make in (('stika', post), ('rope', rope)):
        for lod, detail in enumerate((2, 1)):
            lods.append(make(detail))
            names.append(f'{name}/{lod}')
    target = Path('assets/props/lava.glb')
    write(target, lods, names)
    print({n: m.triangles for n, m in zip(names, lods)}, target.stat().st_size//1024, 'KB')
