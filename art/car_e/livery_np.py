"""The colour mask of the livery, computed on the unrolled skin: blender -b --python livery_np.py  -> cache/car_e/mask.rgb (4096 x 4096 bytes RGB)
s = way from the middle line over the skin: across the lid, round the shoulder and down the side; on the rear fins the way back up again. A band is two curves s(y)."""
import sys, os, pickle
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import design as D, layout as LY
from design import Tab
N = 4096; S = LY.S; CACHE = os.path.join(HERE, '..', '..', 'cache', 'car_e'); I = pickle.load(open(CACHE + '/body.pickle', 'rb'))
F = np.array([p for p in I['foot'] if p[0] > .30 or p[1] > 0]); o = np.argsort(F[:, 1]); FY, FX = F[o, 1], F[o, 0]
YG = np.linspace(-1.95, 2.0, 4000, dtype=np.float32)
def lut(f):                                          # every curve depends on y alone: one table, looked up
    t = np.asarray(f(YG), np.float32); return lambda y: np.interp(y, YG, t).astype(np.float32)
xfoot = lut(lambda y: np.interp(y, FY, FX)); zfoot = lut(lambda y: D.topz(xfoot(y), y) - .004); X4 = lut(D.X4); Z4 = lut(lambda y: D.topz(D.X4(y), y)); RZ = lut(D.G_ZC); RC = lut(D.G_CROWN); XE = lut(lambda y: np.interp(y, [p[1] for p in D.G_ROOF][::-1], [p[0] for p in D.G_ROOF][::-1]))

# upper and lower edge of the green band and of the red one, from a point at the nose to the tail
G0 = Tab((1.90, .115), (1.40, .315, .2), (.95, .520, .2), (.45, .690, .25), (-.35, .715, .2), (-.95, .600, .3), (-1.85, .470))
G1 = Tab((1.90, .115), (1.40, .420, .2), (.95, .690, .2), (.45, .910, .25), (-.35, 1.015, .3), (-1.10, 1.060, .3), (-1.85, 1.070))
GAP = .020
R0 = lut(lambda y: G1(y) + GAP)
R1 = lut(lambda y: G1(y) + GAP + Tab((1.30, .0), (.60, .030, .3), (-.30, .085, .4), (-1.20, .135, .3), (-1.85, .150))(y) * (y < 1.30))
G0, G1 = lut(G0), lut(G1)


def cover(s, a, b, y):
    """share of a pixel between the curves, with clean soft edges"""
    e = 1e-3; da = (a(y + e) - a(y - e)) / (2 * e); db = (b(y + e) - b(y - e)) / (2 * e); k = 1 / (S * N) ** -1
    return np.clip((s - a(y)) * k / np.sqrt(1 + da * da) + .5, 0, 1) * np.clip((b(y) - s) * k / np.sqrt(1 + db * db) + .5, 0, 1) * (b(y) - a(y) > 1e-4)


def colour(s, y):
    g = cover(s, G0, G1, y) * (y < 1.90); r = cover(s, R0, R1, y); return np.stack([1 - g - r, g, r], -1)


im = np.zeros((N, N, 3), np.float32); im[..., 0] = 1
def chart(u0, u1, v0, v1, fn):
    """fn(u, v) -> rgb for the pixels of a rectangle, v up"""
    i0, i1, j0, j1 = int(u0 * N), int(u1 * N), int((1 - v1) * N), int((1 - v0) * N); u = (np.arange(i0, i1) + .5) / N; v = 1 - (np.arange(j0, j1) + .5) / N
    U, V = np.meshgrid(u, v); im[j0:j1, i0:i1] = np.clip(fn(U, V), 0, 1)


def side(y, z):
    x4, z4 = X4(y), Z4(y); low = z <= np.maximum(z4, zfoot(y)) + .003; s = np.where(low, x4 + np.maximum(z4 - z, 0), np.minimum(xfoot(y), x4) - np.maximum(z - zfoot(y), 0)); return colour(s, y)
W1 = (LY.YMAX - LY.YMIN) * S; H1 = .98 * S
chart(LY.RIGHT[0], LY.RIGHT[0] + W1, LY.RIGHT[1], LY.RIGHT[1] + H1, lambda u, v: side((u - LY.RIGHT[0]) / S + LY.YMIN, (v - LY.RIGHT[1]) / S + LY.Z0))
chart(LY.LEFT[0], LY.LEFT[0] + W1, LY.LEFT[1], LY.LEFT[1] + H1, lambda u, v: side(LY.YMAX - (u - LY.LEFT[0]) / S, (v - LY.LEFT[1]) / S + LY.Z0))


def plan(x, y):
    x = np.abs(x); xf = xfoot(y); zr = RZ(y) - RC(y) * x * x; on = (x < xf - .045) & (y < .30) & (y > -1.625)          # roof and deck carry on from the fins
    return colour(np.where(y <= -1.625, x + .094 * np.clip((X4(y) - x) / (X4(y) - .58), 0, 1), np.where(on, xf - np.maximum(zr - zfoot(y), 0) - np.maximum(XE(y) - x, 0), x)), y)
chart(LY.TOP[0], LY.TOP[0] + W1, LY.TOP[1] - .90 * S, LY.TOP[1] + .90 * S, lambda u, v: plan((LY.TOP[1] - v) / S, (u - LY.TOP[0]) / S + LY.YMIN))
chart(LY.POD[0], LY.POD[0] + .80 * S, LY.POD[1], LY.POD[1] + .56 * S, lambda u, v: plan((u - LY.POD[0]) / S - .40, (v - LY.POD[1]) / S + 1.26))


def tail(x, z):
    """round the corner the red band runs out in a point towards the exhausts"""
    x = np.abs(x); y = np.full_like(x, -1.758); z4 = D.topz(D.X4(-1.758), -1.758); s = D.X4(-1.758) + z4 - z; e = np.clip((x - .335) / .46, 0, 1); mid = R0(-1.758) + .030; w0, w1 = mid - R0(-1.758), R1(-1.758) - mid; k = S * N
    r = np.clip((s - mid + w0 * e) * k + .5, 0, 1) * np.clip((mid + w1 * e - s) * k + .5, 0, 1) * (e > 0); lo = G1(-1.758); g = np.clip((lo - s) * k + .5, 0, 1) * np.clip((x - .335) * k, 0, 1) * np.clip((s - lo + .10 * e) * k + .5, 0, 1); return np.stack([1 - r - g, g, r], -1)
chart(LY.REAR[0], LY.REAR[0] + .72 * S, LY.REAR[1] - .90 * S, LY.REAR[1] + .90 * S, lambda u, v: tail((LY.REAR[1] - v) / S, (u - LY.REAR[0]) / S + LY.Z0))
one = lambda c: (lambda u, v: np.broadcast_to(np.array(c, np.float32), u.shape + (3,)))
chart(LY.WING_T[0] - .004, LY.MIRR[0] - .004, .002, LY.WING_E[1] + .055, one((0, 0, 1))); chart(LY.MIRR[0] - .002, LY.MISC[0] - .010, .002, .160, one((0, 1, 0)))
(im * 255 + .5).astype(np.uint8).tofile(CACHE + '/mask.rgb'); print('mask ok')
