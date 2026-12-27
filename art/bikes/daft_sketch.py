"""Three quick outlines for the big one, before it was built (daft.py). Kept because somebody will ask what else was tried. python3 daft_sketch.py: loaf, flats, luton"""
from daftkit import *


def loaf():
    """a: a delivery van like a loaf of bread, blown up to four metres"""
    b = Bike('daft-loaf'); wheels_(b, 2.05, .98); under(b, 2.05, 1.05)
    f = lambda x, y, z: meet(box(x, y, z - 2.45, 1.25, 3.35, 1.45, .55), -(z - 1.08), .06); arch = lambda x, y, z: np.minimum(np.hypot(y - 2.05, z - .80) - .92, np.hypot(y + 2.05, z - .80) - .92); F = lambda x, y, z: carve(f(x, y, z), np.maximum(arch(x, y, z), .55 - x), .05)
    win = lambda x, y, z: np.maximum(poly(x, z, rrect(.98, .42, .16) + np.array((0, 3.05)), 0) if False else poly(x, z, [(p, q + 3.02) for p, q in rrect(1.00, .40, .16)]), 2.9 - y); side = lambda x, y, z: np.maximum(poly(y, z, [(p + 2.45, q + 3.02) for p, q in rrect(.42, .38, .12)]), .9 - x)
    b.skin('body/paint', F, (-3.4, 3.4, 1.3, 1.0, 3.95), .032, marks=[('glass', win, None), ('glass', side, None), ('paint2', lambda x, y, z: z - 1.75 - .0 * y, None)], lines=[(lambda x, y, z: poly(y, z, [(p + 2.42, q + 2.35) for p, q in rrect(.52, 1.15, .14)]), lambda x, y, z: x > 1, .012), (lambda x, y, z: poly(y, z, [(p - .35, q + 2.35) for p, q in rrect(.95, 1.10, .08)]), lambda x, y, z: x > 1, .012), (lambda x, y, z: np.abs(x) - .008, lambda x, y, z: (y > 3) & (z > 2.62) & (z < 3.45), .012)]); faces(b, 3.33, 1.45); stacks(b, -2.4, 3.95, 1.05); wing(b, -3.0, 3.88, 4.35); driver(b, .55, 2.35, 2.62); b.save()


def flats():
    """b: a block of flats, short and more than five metres high"""
    b = Bike('daft-flats'); wheels_(b, 1.60, .95); under(b, 1.60, 1.05)
    f = lambda x, y, z: meet(box(x, y, z - 3.20, 1.22, 2.35, 2.15, .10), -(z - 1.08), .05); arch = lambda x, y, z: np.minimum(np.hypot(y - 1.60, z - .80) - .92, np.hypot(y + 1.60, z - .80) - .92); F = lambda x, y, z: carve(f(x, y, z), np.maximum(arch(x, y, z), .55 - x), .05); W_ = []
    for zc in (2.45, 3.45): W_ += [('glass', (lambda x, y, z, zc=zc, yc=yc: np.maximum(poly(y, z, [(p + yc, q + zc) for p, q in rrect(.36, .30, .03)]), 1 - x)), None) for yc in (-1.45, -.35, .75)] + [('glass', (lambda x, y, z, zc=zc: np.maximum(poly(x, z, [(p + .58, q + zc) for p, q in rrect(.36, .30, .03)]), 2.2 - y)), None)]
    W_ += [('glass', lambda x, y, z: np.maximum(poly(x, z, [(p, q + 4.72) for p, q in rrect(1.02, .32, .08)]), 2.2 - y), None), ('glass', lambda x, y, z: np.maximum(poly(y, z, [(p + 1.75, q + 4.72) for p, q in rrect(.42, .32, .08)]), 1 - x), None)]
    b.skin('body/paint', F, (-2.4, 2.4, 1.3, 1.0, 5.4), .034, marks=[*W_, ('paint2', lambda x, y, z: np.minimum(np.abs(z - 1.90), np.abs(z - 2.95)) - .05, None)]); faces(b, 2.35, 1.40); b.two('body/white', *[slab(rrect(.42, .025, .01), .10, frame((1.24, y, z - .33), (0, 1, 0), (0, 0, 1)), .01) for z in (2.45, 3.45) for y in (-1.45, -.35, .75)])
    for z in (2.0, 3.0): b.add('body/black', *[bar([(-1.0, 2.35, z), (-1.0, 2.80, z), (1.0, 2.80, z), (1.0, 2.35, z)], .025, .03)], *[bar([(-1.0, 2.35, z + .42), (-1.0, 2.80, z + .42), (1.0, 2.80, z + .42), (1.0, 2.35, z + .42)], .022, .03)], *[rod((x, 2.80, z), (x, 2.80, z + .42), .012, 6) for x in np.linspace(-1, 1, 14)]); b.add('body/paint2', block((0, 2.58, z), (1.0, .24, .04), .01))
    stacks(b, -1.7, 5.35, 1.0); wing(b, -2.0, 5.35, 5.75); driver(b, .55, 1.55, 4.28); b.save()


def luton():
    """c: a removal van, its box reaching out over the cab"""
    b = Bike('daft-luton'); wheels_(b, 2.05, .98); under(b, 2.05, 1.05); luton_body(b, True); stacks(b, .62, 4.35, 1.36); wing(b, -3.1, 4.30, 4.80); driver(b, .55, 2.30, 2.12); b.save()


if __name__ == '__main__': loaf(); flats(); luton()
