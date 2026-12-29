"""What the Mud City is made of: <python with cv2> art/place_medina/sheet.py [walls|things]

walls   assets/props/medina_wall_col.webp and medina_wall_nr.jpg: four squares of a metre-true surface, one above the other, each to be tinted by the wall itself
        0 mud that a hand has smoothed, with straw and hairline cracks; 1 the same, thrown and drawn with the fingers; 2 the bricks under it; 3 bands of relief for the tops of towers
        (red, green = bumps, blue = height, so that plaster breaks away where it is thin)
things  assets/props/medina_col.webp (with holes) and medina_nr.jpg: sixteen squares for doors, cloths, baskets and leaves (blue = roughness, or on what is dyed how much of the dye it takes)
The scans come from art/place_savanna/fetch.py ground <name>; what they are and who made them: SOURCES.md. Everything else is painted here."""
import os
import sys
from multiprocessing import Pool
from pathlib import Path

import cv2
import numpy as np

cv2.setNumThreads(1)
ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / 'cache/ground/raw'
N = 512


def grid(n):
    y, x = np.mgrid[0:n, 0:n].astype(np.float32) / n
    return x, y


def noise(n, power=1.8, lo=1., stretch=(1., 1.), seed=0):
    """clouds that repeat without a seam, 0..1 around .5"""
    r = np.random.default_rng(seed)
    fy, fx = np.fft.fftfreq(n)[:, None] * n * stretch[1], np.fft.fftfreq(n)[None] * n * stretch[0]
    f = np.sqrt(fx * fx + fy * fy)
    f[0, 0] = 1
    a = np.where(f >= lo, f ** -power, 0)
    a[0, 0] = 0
    v = np.fft.ifft2(np.fft.fft2(r.standard_normal((n, n))) * a).real
    return np.clip(.5 + v / v.std() * .17, 0, 1).astype(np.float32)


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    t = np.asarray(t, np.float32)
    t = t[..., None] if t.ndim == 2 else t
    return np.asarray(a, np.float32) * (1 - t) + np.asarray(b, np.float32) * t


def soft(v, r):
    p = int(r * 3) + 2
    return cv2.GaussianBlur(np.pad(v, ((p, p), (p, p)) + ((0, 0),) * (v.ndim - 2), 'wrap'), (0, 0), r)[p:-p, p:-p]


def bumps(h, depth):
    """normal from a height picture that repeats; depth = metres of relief times pixels per metre"""
    b = h * depth
    dx, dy = np.roll(b, -1, 1) - np.roll(b, 1, 1), np.roll(b, -1, 0) - np.roll(b, 1, 0)
    n = np.dstack([-dx / 2, dy / 2, np.ones_like(b)])
    return n / np.linalg.norm(n, axis=2, keepdims=True)


def add(a, b, k=1.):
    """the bumps of b on those of a"""
    n = np.dstack([a[..., 0] + b[..., 0] * k, a[..., 1] + b[..., 1] * k, a[..., 2]])
    return n / np.linalg.norm(n, axis=2, keepdims=True)


def scan(name, n):
    out = {}
    for kind in ('col', 'normal', 'height', 'rough', 'ao'):
        f = next((p for p in (RAW / name).glob(kind + '.*') if p.suffix in ('.jpg', '.png')), None)
        if f is None:
            continue
        im = cv2.imread(str(f), cv2.IMREAD_UNCHANGED)
        im = im.astype(np.float32) / (65535 if im.dtype == np.uint16 else 255)
        if im.ndim == 3:
            im = im[..., 2::-1]
        im = cv2.resize(im, (n, n), interpolation=cv2.INTER_AREA)
        out[kind] = im if kind in ('col', 'normal') else im if im.ndim == 2 else im[..., 0]
    col = out['col'] ** 2.2 * (.30 + .70 * out['ao'])[..., None]
    h = out['height']
    return col, out['normal'] * 2 - 1, (h - h.min()) / max(1e-6, h.max() - h.min()), out['rough']


def neutral(col, keep=.35, mean=.42):
    """the same picture without its own colour, around one grey: the wall it lies on gives the colour"""
    grey = col.mean(2, keepdims=True)
    c = grey + (col / np.maximum(1e-4, col.reshape(-1, 3).mean(0)) * grey.mean() - grey) * keep
    return c * mean / c.mean()


# ---------------------------------------------------------------- walls
W = 1024


def straw(n, many, long, seed):
    """chopped straw in the mud: short light lines in every direction, and the holes where one has fallen out"""
    r = np.random.default_rng(seed)
    big = np.zeros((n * 3, n * 3), np.uint8)
    for _ in range(many):
        x, y, a, l = r.uniform(0, n), r.uniform(0, n), r.normal(0, .7), r.uniform(.3, 1) * long
        for ox in (0, n, 2 * n):
            for oy in (0, n, 2 * n):
                p, q = (x + ox - np.cos(a) * l, y + oy - np.sin(a) * l), (x + ox + np.cos(a) * l, y + oy + np.sin(a) * l)
                cv2.line(big, (int(p[0] * 8), int(p[1] * 8)), (int(q[0] * 8), int(q[1] * 8)), int(r.integers(90, 255)), 1, cv2.LINE_AA, 3)
    return big[n:2 * n, n:2 * n].astype(np.float32) / 255


def cells(n, k, seed, bend=.03):
    """distance to the nearest edge between fields that grew into each other: how mud cracks"""
    r = np.random.default_rng(seed)
    x, y = grid(n)
    x, y = x + (noise(n, 1.7, 5, seed=seed + 1) - .5) * bend, y + (noise(n, 1.7, 5, seed=seed + 2) - .5) * bend
    at = r.uniform(0, 1, (k, 2)).astype(np.float32)
    dx, dy = np.stack([(x - a + .5) % 1 - .5 for a, _ in at]), np.stack([(y - b + .5) % 1 - .5 for _, b in at])
    d = dx * dx + dy * dy
    i, j = np.argsort(d, 0)[:2]
    pick = lambda v, o: np.take_along_axis(v, o[None], 0)[0]
    apart = np.hypot(pick(dx, i) - pick(dx, j), pick(dy, i) - pick(dy, j))
    return (pick(d, j) - pick(d, i)) / (2 * np.maximum(1e-4, apart))


def plaster(name, seed, reach):
    col, n, h, _ = scan(name, W)
    fine = np.clip(straw(W, 5200, 10, seed) + straw(W, 700, 20, seed + 6) * .8, 0, 1)
    lost = np.clip(straw(W, 2200, 8, seed + 5) + step(.80, .86, noise(W, 1.0, 40, seed=seed + 7)) * .8, 0, 1)
    lie, spots = noise(W, 1.9, 2, seed=seed + 1), noise(W, 1.1, 30, seed=seed + 2)
    crack = cells(W, 34, seed + 3)
    open_ = step(.52, .64, noise(W, 1.9, 2, seed=seed + 9))
    line = step(.0014, .0004, crack + (noise(W, 1.2, 12, seed=seed + 8) - .5) * .0016) * open_
    c = neutral(col, .30) * (.93 + .14 * lie)[..., None] * (.86 + .28 * spots)[..., None] * (.93 + .14 * step(.15, .85, h))[..., None]
    c = mix(c, c * [1.42, 1.34, 1.10], fine * .55)
    c = mix(c, c * .55, lost * .7)
    c = mix(c, c * .38, line * .85)
    high = np.clip(.5 + (h - soft(h, 60)) * 1.3 + (lie - .5) * .10 + fine * .05 - lost * .06 - line * .25, 0, 1)
    rough = bumps(soft(fine * .0030 - lost * .0042 - line * .007 + spots * .0040, .6), W / 2.)
    return c, add(n * [reach, reach, 1], rough), high


def bricks(_):
    """sun-dried bricks, laid flat in mud: the joints washed out, the corners gone"""
    col, n, h, _ = scan('clay_block_wall', W)
    lie = noise(W, 1.9, 2, seed=61)
    fine = straw(W, 1400, 8, 62)
    c = neutral(col, .45, .37) * (.84 + .32 * lie)[..., None]
    c = mix(c, c * [1.35, 1.28, 1.06], fine * .4)
    return c, n * [1.15, 1.15, 1], h


def relief(_):
    """Four bands, each a quarter of the square high, that run round a tower below its roof: triangles, lozenges, a net of bricks, and a row of small blind arches. Cut into the wet mud by hand, so no two alike"""
    x, y = grid(W)
    wob = lambda s, k=.0035: (noise(W, 1.6, 6, seed=s) - .5) * 2 * k
    x, y = x + wob(71), y + wob(72)
    h = np.ones((W, W), np.float32)
    band, v = np.floor(y * 4).astype(int) % 4, (y * 4) % 1
    e = lambda d, w=.010: step(-w, w, d)  # inside where d > 0
    # triangles standing on a ledge, two rows, the upper ones upside down
    u = (x * 8) % 1
    low = e(np.minimum(.42 - np.abs(u - .5) - (.48 - v) * .92 * .0 - np.maximum(0, .44 - v) * .95, np.minimum(v - .08, .44 - v)), .02)
    t1 = e(np.minimum((v - .10) * 1.05 - np.abs(u - .5) * 0 - np.abs(u - .5) * 0, 1), .02)
    tri = e(np.minimum(.40 * (v - .10) / .36 - np.abs(u - .5), .46 - v), .025) * step(.09, .11, v)
    tri2 = e(np.minimum(.40 * (.90 - v) / .36 - np.abs(((x * 8 + .5) % 1) - .5), v - .54), .025) * step(.91, .89, v)
    a0 = 1 - .85 * np.clip(tri + tri2, 0, 1)
    # lozenges with a smaller one left standing in each
    u = (x * 6) % 1
    d = np.abs(u - .5) + np.abs(v - .5) * 1.02
    a1 = 1 - .85 * (e(.43 - d, .02) - e(.24 - d, .02) + e(.10 - d, .02))
    # a net of bricks: every other one left out
    col_, row = np.floor(x * 20), np.floor(v * 6.0001)
    fu, fv = (x * 20) % 1, (v * 6) % 1
    hole = ((col_ + row) % 2 == 0) & (row > 0) & (row < 5)
    a2 = 1 - .9 * np.where(hole, e(np.minimum(np.minimum(fu, 1 - fu), np.minimum(fv, 1 - fv) * .8) - .06, .05), 0)
    # blind arches, one beside the other, a smaller one within
    u = np.abs((x * 7) % 1 - .5)
    arch = lambda half, top, foot: e(np.where(v < top, half - np.hypot(u, (top - v) * .57 / 1.), np.minimum(half - u, (foot - v) * 1.)), .022)
    a3 = 1 - .55 * arch(.38, .48, .90) - .40 * arch(.22, .56, .90)
    h = np.choose(band, [a0, a1, a2, a3]).astype(np.float32)
    ledge = np.minimum(v, 1 - v)
    h = np.maximum(h, step(.050, .030, ledge) * 1.16)  # a proud line between them
    h = soft(h, 1.5)
    lie, fine = noise(W, 1.8, 2, seed=75), straw(W, 1800, 8, 76)
    c = np.ones((W, W, 3), np.float32) * .42 * (.80 + .40 * lie)[..., None] * mix(np.ones(3), [.40, .37, .35], np.clip(1 - h, 0, 1) * .95)
    c = mix(c, c * [1.35, 1.28, 1.06], fine * .35)
    return c, bumps(h * .045 + lie * .012 + fine * .002, W / 2.0), np.clip(h * .8, 0, 1)


def wall(i):
    return (lambda: plaster('clay_plaster', 41, 1.8), lambda: plaster('patterned_clay_plaster', 51, 1.9), lambda: bricks(0), lambda: relief(0))[i]()


# ---------------------------------------------------------------- things
X, Y = grid(N)


def grain(seed=1, along=.05):
    return noise(N, 1.1, 7, (along, 1.0), seed=seed)


def flat(v):
    return np.full((N, N), v, np.float32)


def mud():
    col, n, h, _ = scan('clay_plaster', N)
    f = straw(N, 900, 7, 81)
    c = neutral(col, .3) * (.86 + .28 * noise(N, 1.9, 2, seed=82))[..., None]
    return mix(c, c * [1.4, 1.3, 1.1], f * .5), n * [1.2, 1.2, 1], flat(.95), None


def wood():
    """old palm wood and cedar: grey-brown, split along the grain"""
    g, l = grain(3), noise(N, 1.8, 2, (.3, 1.2), seed=4)
    split = step(.24, .17, grain(5, .03)) * step(.4, .6, l)
    c = mix((.105, .066, .040), (.270, .185, .115), np.clip(g * .75 + l * .35 - .05, 0, 1)) * (.86 + .28 * l)[..., None]
    c = mix(c, (.022, .014, .009), split * .9)
    return c, bumps(g * .0045 - split * .007, N / 1.), np.clip(.70 + .2 * g, 0, 1), None


def painted():
    """boards somebody painted long ago, and again on top: the dye takes where paint is left"""
    g, l = grain(13), noise(N, 1.8, 2, (.5, 1.2), seed=14)
    b = (X * 4) % 1
    joint = step(.030, .010, np.minimum(b, 1 - b))
    chip = step(.60, .68, noise(N, 1.45, 5, (.30, 1.), seed=15) * .62 + l * .38 + step(.12, .0, np.minimum(b, 1 - b)) * .06)
    under = mix((.16, .105, .065), (.32, .23, .15), g)
    c = np.ones((N, N, 3), np.float32) * .56 * (.80 + .22 * g + .22 * (l - .5))[..., None]
    c = mix(c, under, chip)
    c = mix(c, (.018, .013, .010), joint)
    return c, bumps(g * .002 - chip * .0022 - joint * .010, N / 1.), np.clip(1 - chip - joint, 0, 1), None


def star(n, u, v, r, turn=0.):
    """how far inside a star with n points one is"""
    a = (np.arctan2(v, u) + turn) % (2 * np.pi / n) - np.pi / n
    d = np.hypot(u, v)
    return r - d * np.cos(np.abs(a) - np.pi / n * .0) * (1 + .62 * np.abs(np.sin(np.abs(a) * n / 2)) ** 1.0)


def carved():
    """A leaf of a carved door, one square as high as the leaf is: a raised frame, three deep fields with a flower of eight, a lozenge net between them. The dye takes everywhere but where hands have worn it; the flowers are picked out in chalk and red"""
    u, v = X * .5, Y  # as wide as it is on the door
    h, chalk, red = flat(1.), flat(0.), flat(0.)
    cx = .25
    for y0, y1, n in ((.040, .330, 8), (.360, .470, 0), (.500, .790, 8), (.820, .960, 0)):
        cy, hw, hh = (y0 + y1) / 2, .200, (y1 - y0) / 2
        ex, ey = hw - np.abs(u - cx), hh - np.abs(v - cy)
        e = np.minimum(ex, ey)
        h = np.where(e > 0, .10 + .90 * step(.006, .0, e), h)
        h = np.where((e > .010) & (e < .020), .85, h)  # a second, thinner frame
        inner = e > .024
        if n:
            q, a = np.hypot(u - cx, v - cy), np.arctan2(v - cy, u - cx)
            R = min(hw, hh) - .030
            petal = .5 + .5 * np.cos(a * n)
            out = q < R * (.52 + .48 * petal)
            vein = np.abs(((a * n / (2 * np.pi)) + .5) % 1 - .5) * q < .0035
            h = np.where(inner & out, .95 - .5 * vein, h)
            chalk = np.where(inner & out & (q > R * .50) & ~vein, .85, chalk)
            red = np.where(inner & out & (q < R * .36), .9, red)
            h = np.where(inner & (np.abs(q - R * .43) < .006), .25, h)
            corner = inner & (np.abs(u - cx) + np.abs(v - cy) > hw + hh - .085)
            h = np.where(corner, .9, h)
            chalk = np.where(corner & (np.abs(u - cx) + np.abs(v - cy) > hw + hh - .066), .6, chalk)
        else:
            net = np.minimum(np.abs(((u + v) * 14) % 1 - .5), np.abs(((u - v) * 14) % 1 - .5))
            h = np.where(inner, np.where(net < .13, .95, .15), h)
            red = np.where(inner & (net > .30), .7, red)
    h = soft(h, 1.1)
    g, l = grain(23), noise(N, 1.8, 2, seed=24)
    worn = np.clip(step(.55, .78, noise(N, 1.5, 4, (.4, 1.), seed=25) * .7 + l * .3) * .9 + step(.90, 1.0, h) * step(.45, .75, l) * .35, 0, 1)
    c = np.ones((N, N, 3), np.float32) * .55 * (.82 + .30 * g)[..., None]
    c = mix(c, np.float32((.62, .56, .44)), chalk)
    c = mix(c, np.float32((.40, .070, .035)), red)
    c = mix(c, mix((.15, .095, .056), (.33, .225, .140), g), worn * .8)
    c = c * (.16 + .84 * step(.0, .9, h))[..., None]
    return c, bumps(h * .020 + g * .0015, N / 1.), np.clip((1 - worn * .8) * (1 - chalk) * (1 - red), 0, 1), None


def lattice():
    """turned wood, joined into a screen: one sees out, nobody sees in"""
    k = 14
    u, v = (X * k) % 1 - .5, (Y * k) % 1 - .5
    knob = step(.0, .05, .33 - np.hypot(u, v))
    arm = np.maximum(step(.0, .04, .10 - np.abs(u)), step(.0, .04, .10 - np.abs(v)))
    on = np.maximum(knob, arm)
    round_ = np.sqrt(np.clip(1 - np.minimum(np.hypot(u, v) / .36, np.minimum(np.abs(u), np.abs(v)) / .13) ** 2, 0, 1))
    g = grain(33)
    c = mix((.016, .011, .009), mix((.115, .062, .034), (.26, .155, .090), np.clip(round_ * .7 + g * .4 - .1, 0, 1)), on)
    return c, bumps(soft((on * (.4 + .6 * round_)).astype(np.float32), .8) * .016, N / 1.), np.clip(.95 - on * .35, 0, 1), None


def metal():
    """beaten copper and brass, dull, with a dark skin in the hollows"""
    d, l = noise(N, 1.3, 9, seed=43), noise(N, 1.9, 2, seed=44)
    c = np.ones((N, N, 3), np.float32) * .62 * (.62 + .5 * d + .3 * (l - .5))[..., None]
    return c, bumps(d * .010, N / 1.), np.clip(.34 + .3 * (1 - d), 0, 1), None


def clay():
    """fired clay, turned on a wheel: fine rings, pale bloom of salt, smoke"""
    rings, l = noise(N, 1.0, 8, (1., .03), seed=53), noise(N, 1.8, 2, seed=54)
    c = mix((.330, .135, .065), (.520, .265, .145), np.clip(rings * .5 + l * .6, 0, 1))
    c = mix(c, (.60, .47, .36), step(.62, .80, noise(N, 1.6, 3, seed=55)) * .5)
    c = mix(c, (.10, .060, .045), step(.70, .86, noise(N, 1.8, 2, seed=56)) * .5)
    return c, bumps(rings * .004, N / 1.), np.clip(.72 + .2 * l, 0, 1), None


def basket():
    k, m = 22, 16
    row = np.floor(Y * k)
    f = (Y * k) % 1
    u = (X * m + .5 * (row % 2)) % 1
    round_ = np.sqrt(np.clip(1 - (2 * f - 1) ** 2, 0, 1)) * (.35 + .65 * np.sin(np.pi * u) ** .5)
    one = np.random.default_rng(63).random((k, m + 1)).astype(np.float32)[row.astype(int) % k, np.floor(X * m + .5 * (row % 2)).astype(int) % (m + 1)]
    fibre = noise(N, 1.0, 20, (1., .10), seed=64)
    c = mix((.090, .055, .026), mix((.36, .245, .115), (.56, .41, .21), one), np.clip(round_ * 1.15, 0, 1)) * (.8 + .4 * fibre)[..., None]
    band = (np.floor(Y * k) % 11 == 5)
    c = np.where(band[..., None], c * [.95, .42, .30], c)
    return c, bumps(soft(round_.astype(np.float32), .7) * .012, N / 1.), flat(.86), None


def weave(k=170):
    a, b = np.sin(X * np.pi * 2 * k), np.sin(Y * np.pi * 2 * k)
    return a, b


def cloth():
    a, b = weave(128)
    l = noise(N, 1.8, 2, seed=73)
    c = np.ones((N, N, 3), np.float32) * .62 * (.88 + .05 * a + .05 * b + .22 * (l - .5))[..., None]
    return c, bumps(noise(N, 2.2, 2, seed=74) * .035 + a * b * .0003, N / 1.), flat(1.), None


def stripes():
    """an awning: broad stripes and a thin one beside each, faded by many summers"""
    a, b = weave(128)
    u = (X * 4) % 1
    broad = step(.0, .012, .5 - u) * step(0, .012, u)
    thin = step(.0, .010, .020 - np.abs(u - .62)) + step(.0, .010, .020 - np.abs(u - .88))
    dye = np.clip(broad + thin, 0, 1)
    l, s = noise(N, 1.8, 2, seed=83), noise(N, 1.5, 3, (.3, 1.), seed=84)
    c = mix(np.float32((.66, .60, .49)), np.float32((.60, .60, .60)), dye) * (.84 + .05 * a + .05 * b + .20 * (l - .5) + .10 * s)[..., None]
    return c, bumps(noise(N, 2.2, 2, seed=85) * .035 + a * b * .0003, N / 1.), dye * (.80 + .3 * (s - .3)), None


def carpet(kind):
    """Knotted, on a grid of 96 by 96 knots: borders, and in the middle lozenges, a ladder of steps or a field of small stars. The colours are its own"""
    k = 96
    i, j = np.floor(X * k), np.floor(Y * k)
    m = np.minimum(np.minimum(i, k - 1 - i), np.minimum(j, k - 1 - j))
    a, b = np.abs(i - (k - 1) / 2), np.abs(j - (k - 1) / 2)
    red, deep, cream, blue, gold, green = (.300, .030, .022), (.110, .012, .016), (.560, .490, .370), (.030, .060, .160), (.460, .235, .040), (.060, .130, .060)
    pal = {0: (red, deep, cream, blue, gold), 1: (blue, deep, cream, red, gold), 2: (cream, (.13, .075, .045), (.13, .075, .045), red, gold)}[kind]
    field = np.zeros((N, N), int)
    if kind == 0:
        d = a / 1.0 + (b % 32 - 16).__abs__() * 1.25
        field = np.where(d < 24, 3, field); field = np.where(d < 19, 2, field); field = np.where(d < 15, 0, field); field = np.where(d < 9, 4, field); field = np.where(d < 5, 1, field)
    elif kind == 1:
        d = np.abs((i % 16) - 7.5) + np.abs((j % 16) - 7.5)
        field = np.where(d < 7, 3, field); field = np.where(d < 4.6, 2, field); field = np.where(d < 2.2, 4, field)
        field = np.where((np.abs((i % 16) - 7.5) > 7) & (np.abs((j % 16) - 7.5) > 7), 2, field)
    else:
        d = np.abs(((i + j) % 24) - 12), np.abs(((i - j) % 24) - 12)
        field = np.where((d[0] < 1.6) | (d[1] < 1.6), 1, field)
        q = np.abs((i + 12) % 24 - 12) + np.abs(j % 24 - 12)
        field = np.where(q < 3, 3, field)
    edge = [(3, 1), (4, 2), (9, 3 if kind != 1 else 0), (10, 2), (12, 1)]
    out = field
    last = 0
    for to, c in edge:
        on = (m >= last) & (m < to)
        out = np.where(on, c, out)
        last = to
    tooth = (m >= 5) & (m < 8) & ((np.floor((i + j) / 3) % 2) == 0)
    out = np.where(tooth, 4 if kind != 2 else 2, out)
    c = np.float32(pal)[out]
    one = np.random.default_rng(90 + kind).random((k, k)).astype(np.float32)[j.astype(int), i.astype(int)]
    line = np.random.default_rng(95 + kind).random(k).astype(np.float32)[j.astype(int)]  # no two baths of dye are the same
    fu, fv = (X * k) % 1 - .5, (Y * k) % 1 - .5
    tuft = np.clip(1 - (fu * fu + fv * fv) * 2.2, 0, 1)
    c = c * (.72 + .30 * one + .28 * line)[..., None] * (.55 + .45 * tuft)[..., None]
    c = mix(c, (.36, .29, .22), step(.60, .85, noise(N, 1.8, 2, seed=97 + kind)) * .35)
    return c, bumps(tuft * .004, N / 1.), flat(.0), None


def frond():
    """The leaf of a date palm, root below: a rib and narrow leaves to both sides, with gaps between them. Alpha = where there is any"""
    x, y = X - .5, 1 - Y
    a = np.abs(x)
    side = x > 0
    r = np.random.default_rng(101)
    out, tone, up = np.zeros((N, N), np.float32), np.zeros((N, N), np.float32), np.zeros((N, N), np.float32)
    many = 46
    for e in (-1, 1):
        for q in range(many):
            t = (q + .5 + r.uniform(-.25, .25)) / many
            root = .04 + .90 * t
            long = .47 * np.sin(np.pi * min(1, .16 + .84 * t)) ** .55 * r.uniform(.86, 1.03) * (1 if t < .85 else 1 - (t - .85) * 2.4)
            rise = r.uniform(.42, .62) + .5 * t
            s = np.clip((x * e) / max(1e-3, long), 0, 1)
            mid = root + long * rise * s - .10 * long * s * s
            wide = .0085 * np.sqrt(np.clip(1 - s, 0, 1)) * (.55 + .45 * np.minimum(1, s * 5))
            on = (x * e > 0) & (x * e < long) & (np.abs(y - mid) < wide)
            tone = np.where(on, r.uniform(.6, 1.2) * (1 - .25 * s), tone)
            up = np.where(on, (y - mid) / np.maximum(1e-4, wide), up)
            out = np.where(on, 1, out)
    rib = a < .0095 * (1.15 - y)
    c = mix((.110, .125, .045), (.235, .235, .100), np.clip(tone - .4, 0, 1)) * (.85 + .25 * np.clip(up, -1, 1))[..., None]
    dry = step(.55, .75, noise(N, 1.7, 2, seed=103))
    c = mix(c, (.36, .285, .150), dry * .45)
    c = np.where(rib[..., None], np.float32((.33, .255, .125)), c)
    out = np.maximum(out, rib.astype(np.float32))
    c = np.where((out > 0)[..., None], c, np.float32((.165, .165, .070)))
    return c, np.dstack([np.where(side, .35, -.35) * out, np.zeros_like(x), np.ones_like(x)]).astype(np.float32), flat(.55), out


def bloom():
    """A twig of the plant that hangs over every garden wall here: paper-thin flowers in threes, and small leaves behind them. The flowers take the dye"""
    r = np.random.default_rng(111)
    c = np.ones((N, N, 3), np.float32) * [.075, .105, .030]
    al, dye, hh = np.zeros((N, N), np.float32), np.zeros((N, N), np.float32), np.zeros((N, N), np.float32)

    def blade(cx, cy, turn, long, wide, col, d, lift):
        nonlocal c, al, dye, hh
        dx, dy = X - cx, Y - cy
        u, v = dx * np.cos(turn) + dy * np.sin(turn), -dx * np.sin(turn) + dy * np.cos(turn)
        s = np.clip(u / long, 0, 1)
        w = wide * np.sin(np.pi * np.clip(s * .88 + .10, 0, 1)) ** .8
        on = (u > 0) & (u < long) & (np.abs(v) < w)
        vein = 1 - .28 * step(.004, .001, np.abs(v)) - .22 * (1 - s)
        c = np.where(on[..., None], np.float32(col) * vein[..., None] * (1 + .35 * v / wide)[..., None], c)
        al, dye, hh = np.where(on, 1, al), np.where(on, d, dye), np.where(on, lift + .3 * (1 - (v / np.maximum(1e-4, w)) ** 2), hh)
    for q in range(230):
        a, d = r.uniform(0, 6.283), np.sqrt(r.random()) * .40
        blade(.5 + d * np.cos(a), .5 + d * np.sin(a), r.uniform(0, 6.283), r.uniform(.055, .085), .024, np.float32((.090, .135, .040)) * r.uniform(.6, 1.35), 0, .1)
    for q in range(34):
        a, d, t = r.uniform(0, 6.283), np.sqrt(r.random()) * .40, r.uniform(0, 6.283)
        k = r.uniform(.70, 1.15)
        for e in range(3):
            blade(.5 + d * np.cos(a), .5 + d * np.sin(a), t + e * 2.094, .062, .034, np.float32((.62, .62, .62)) * k, 1, .5)
        dot = np.hypot(X - .5 - d * np.cos(a), Y - .5 - d * np.sin(a)) < .008
        c = np.where(dot[..., None], np.float32((.80, .74, .50)), c)
        dye = np.where(dot, 0, dye)
    return c, bumps(soft(hh, .8) * .010, N / 1.), dye, al


def goods():
    """The back of a shop in the light of its lamp: shelves with bowls, rolls of cloth and heaps of spice. Alpha is full; the lamp makes it glow"""
    r = np.random.default_rng(121)
    c = np.ones((N, N, 3), np.float32) * [.060, .036, .020]
    dyes = [(.36, .10, .05), (.40, .23, .07), (.09, .14, .26), (.12, .21, .13), (.42, .35, .25), (.30, .07, .07), (.30, .17, .10), (.24, .13, .08)]
    for row in range(4):
        y1 = .235 + row * .245
        x = .03
        while x < .95:
            kind, w = r.integers(3), r.uniform(.045, .085)
            col = np.float32(dyes[r.integers(len(dyes))]) * r.uniform(.7, 1.2)
            u, up = (X - x) / w, (y1 - Y) / w
            in_ = (u > 0) & (u < 1) & (up > 0)
            if kind == 0:  # a bowl or a jar
                h = r.uniform(.6, 1.5)
                half = .5 * np.maximum(0, np.sin(np.pi * np.clip(up / h * .75 + .18, 0, .999))) ** .7
                on = in_ & (up < h) & (np.abs(u - .5) < half)
                shine = .55 + .75 * np.sqrt(np.clip(1 - ((u - .38) / .62) ** 2, 0, 1))
            elif kind == 1:  # rolls of cloth, one on the other
                n = r.integers(3, 6)
                on = in_ & (up < n * .30)
                f = (up / .30) % 1
                shine = .45 + .8 * np.sqrt(np.clip(1 - (2 * f - 1) ** 2, 0, 1))
                pick = np.float32([np.float32(dyes[r.integers(len(dyes))]) for _ in range(8)])
                col = pick[np.clip(np.floor(up / .30), 0, 7).astype(int)]
            else:  # a heap
                on = in_ & (up < .95 - np.abs(u - .5) * 1.7)
                shine = .7 + .4 * (1 - u)
            c = np.where(on[..., None], col * (shine * (.55 + .45 * np.clip(up * 2.2, 0, 1)))[..., None] * (.8 + .4 * noise(N, 1.3, 8, seed=131))[..., None], c)
            x += w * r.uniform(1.0, 1.3)
        board = (Y > y1) & (Y < y1 + .018)
        c = np.where(board[..., None], np.float32((.20, .115, .058)), c)
        under = (Y > y1 + .018) & (Y < y1 + .055)
        c = np.where(under[..., None], c * .45, c)
    warm = .30 + 1.15 * np.exp(-((X - .55) ** 2 + (Y - .22) ** 2) / .16)
    return np.clip(c * warm[..., None] * 1.5, 0, 1), np.dstack([X * 0, X * 0, X * 0 + 1]), flat(.9), None


THINGS = [mud, wood, painted, carved, lattice, metal, clay, basket, cloth, stripes, lambda: carpet(0), lambda: carpet(1), lambda: carpet(2), frond, bloom, goods]


def paint(at):
    kind, i = at
    if kind == 'walls':
        return (*wall(i), None)
    return THINGS[i]()


def save(name, tiles, n, across):
    down = -(-len(tiles) // across)
    sheet, bump = np.zeros((n * down, n * across, 4), np.uint8), np.zeros((n * down, n * across, 3), np.uint8)
    holes = False
    for i, (c, nr, b, a) in enumerate(tiles):
        nr = np.dstack([soft(nr[..., k].astype(np.float32), .5) for k in range(3)])  # what is finer than that only shimmers
        nr = nr / np.linalg.norm(nr, axis=2, keepdims=True)
        y, x = i // across * n, i % across * n
        sheet[y:y + n, x:x + n, :3] = np.round(np.clip(c, 0, 1) ** (1 / 2.2) * 255)
        sheet[y:y + n, x:x + n, 3] = 255 if a is None else np.round(a * 255)
        holes |= a is not None
        bump[y:y + n, x:x + n] = np.round(np.clip(np.dstack([nr[..., 0] * .5 + .5, nr[..., 1] * .5 + .5, b]), 0, 1) * 255)
    out = ROOT / 'assets/props'
    im = sheet[..., [2, 1, 0, 3]] if holes else sheet[..., 2::-1]
    cv2.imwrite(str(out / f'{name}_col.webp'), im, [cv2.IMWRITE_WEBP_QUALITY, 88])
    cv2.imwrite(str(out / f'{name}_nr.jpg'), bump[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 86, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444])
    look = ROOT / 'cache/look'
    look.mkdir(parents=True, exist_ok=True)
    k = 1400 / sheet.shape[1]
    for q, p in (('col', sheet[..., 2::-1]), ('nr', bump[..., ::-1])):
        cv2.imwrite(str(look / f'{name}_{q}.jpg'), cv2.resize(p, None, fx=k, fy=k, interpolation=cv2.INTER_AREA))
    print(name, *(f'{(out / f).stat().st_size // 1024} KB' for f in (f'{name}_col.webp', f'{name}_nr.jpg')), flush=True)


if __name__ == '__main__':
    todo = sys.argv[1:] or ['walls', 'things']
    with Pool(int(os.environ.get('JOBS', 3))) as pool:
        if 'walls' in todo:
            save('medina_wall', pool.map(paint, [('walls', i) for i in range(4)]), W, 1)
        if 'things' in todo:
            save('medina', pool.map(paint, [('things', i) for i in range(16)]), N, 4)
