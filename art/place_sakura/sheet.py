"""What the things of Hanamori are made of, sixteen squares on one sheet: <venv python> art/place_sakura/sheet.py <folder with the scans>

Writes assets/props/sakura_col.webp and sakura_nr.jpg (bumps in red and green; blue = roughness, and on the lit squares where the light is).
Tiled roof, lacquer, steel, paper, cloth, rope, bark and the front of the drinks machine are painted here, the rest comes from photographed ground."""
import os
import sys
from multiprocessing import Pool
from pathlib import Path

import cv2
import numpy as np

cv2.setNumThreads(1)
ROOT, N = Path(__file__).resolve().parents[2], 512
rng = np.random.default_rng(41)
Y, X = np.mgrid[0:N, 0:N].astype(np.float32) / N


def noise(power=1.8, lo=1., stretch=(1., 1.), seed=0):
    """clouds that repeat without a seam, 0..1 around .5"""
    r = np.random.default_rng(seed)
    fy, fx = np.fft.fftfreq(N)[:, None] * N * stretch[1], np.fft.fftfreq(N)[None] * N * stretch[0]
    f = np.sqrt(fx * fx + fy * fy)
    f[0, 0] = 1
    a = np.where(f >= lo, f ** -power, 0)
    a[0, 0] = 0
    v = np.fft.ifft2(np.fft.fft2(r.standard_normal((N, N))) * a).real
    return np.clip(.5 + v / v.std() * .17, 0, 1).astype(np.float32)


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    t = np.asarray(t, np.float32)
    t = t[..., None] if t.ndim == 2 else t
    return np.asarray(a, np.float32) * (1 - t) + np.asarray(b, np.float32) * t


def soft(v, r):
    """a blur that runs on over the edge, as the picture does when it repeats"""
    return cv2.GaussianBlur(np.pad(v, 8, 'wrap'), (0, 0), r)[8:-8, 8:-8]


def bumps(h, depth):
    """normal from a height picture that repeats; depth = metres of relief times pixels per metre"""
    b = h * depth
    dx, dy = np.roll(b, -1, 1) - np.roll(b, 1, 1), np.roll(b, -1, 0) - np.roll(b, 1, 0)
    n = np.dstack([-dx / 2, dy / 2, np.ones_like(b)])
    return n / np.linalg.norm(n, axis=2, keepdims=True)


def linear(im):
    return (im.astype(np.float32) / 255) ** 2.2


def scan(folder, name):
    out = {}
    for f in (Path(folder) / name).iterdir():
        kind = f.stem
        if kind in ('col', 'normal', 'rough', 'height', 'ao'):
            im = cv2.imread(str(f), cv2.IMREAD_UNCHANGED)
            if im.dtype == np.uint16:
                im = (im / 257).astype(np.uint8)
            if im.ndim == 3:
                im = im[..., 2::-1]
            im = cv2.resize(im, (N, N), interpolation=cv2.INTER_AREA)
            out[kind] = im
    col = linear(out['col'])
    if 'ao' in out:
        ao = out['ao'] if out['ao'].ndim == 2 else out['ao'][..., 0]
        col *= (.35 + .65 * ao.astype(np.float32) / 255)[..., None]
    n = out['normal'].astype(np.float32) / 127.5 - 1
    r = out['rough'] if out['rough'].ndim == 2 else out['rough'][..., 0]
    return col, n, r.astype(np.float32) / 255


def toned(col, mean, keep=1.):
    """the same picture with another average; keep < 1 calms its colours"""
    grey = col.mean(2, keepdims=True)
    col = grey + (col - grey) * keep
    return col * (np.asarray(mean, np.float32) / np.maximum(1e-4, col.reshape(-1, 3).mean(0)))


# ---------------------------------------------------------------- one square after the other: colour (linear), normal, roughness or light
def tile(_):
    """Fired clay, silver grey: six rows of hollow tiles across, seven courses down, every tile a little different."""
    cols, rows = 6, 7
    u, v = X * cols, Y * rows
    c, r = np.floor(u).astype(int), np.floor(v).astype(int)
    fu, fv = u - c, v - r
    # an S across: a hollow, then the roll that covers the joint
    roll = np.where(fu > .66, np.sqrt(np.maximum(0, 1 - ((fu - .83) / .17) ** 2)), 0)
    hollow = 1 - np.sin(np.clip(fu / .66, 0, 1) * np.pi)
    h = np.maximum(roll * .055, hollow * .022 + .004)
    h = h + (fv * .022 - .011)  # each lies on the one below
    lip = step(.93, 1., fv)
    h = h - lip * .012
    one = rng.random((rows, cols))[r % rows, c % cols].astype(np.float32)
    two = rng.random((rows, cols))[r % rows, c % cols].astype(np.float32)
    spots, wide = noise(1.3, 6, seed=3), noise(2.0, 2, seed=4)
    base = mix((.120, .126, .135), (.200, .206, .212), one * .65 + spots * .35)
    base = mix(base, (.25, .22, .18), (two > .9) * .35)
    col = base * (1 - .62 * step(.05, .0, fv))[..., None] * (1 - .55 * step(.10, .0, np.abs(fu - .655)))[..., None] * (.80 + .4 * spots)[..., None]
    lichen = step(.66, .74, noise(1.5, 9, seed=5)) * step(.45, .6, wide)
    col = mix(col, (.33, .35, .27), lichen * .75)
    moss = step(.60, .72, wide * .6 + noise(1.4, 5, seed=6) * .4) * step(.35, .02, np.minimum(fv, np.abs(fu - .655) * 2.5))
    col = mix(col, (.045, .070, .018), moss * .8)
    return col, bumps(h + spots * .002, N / 1.6), np.clip(.46 + .22 * spots + .3 * lichen + .3 * moss, 0, 1)


def plaster(folder):
    col, n, r = scan(folder, 'worn_mossy_plasterwall')
    grey = col.mean(2) / col.mean()
    stain = noise(1.9, 1.5, (2.2, .5), seed=8)
    c = mix((.80, .775, .72), (.60, .57, .50), np.clip((1.05 - grey) * 1.3 + (stain - .55) * 1.4, 0, 1)) * (.92 + .16 * noise(1.2, 8, seed=9))[..., None]
    return c, n * [.35, .35, 1], np.clip(r * .3 + .62, 0, 1)


def board(folder):
    """boards charred against rot and worm: nearly black, brown where the weather got through"""
    col, n, r = scan(folder, 'wooden_rough_planks')
    g = col.mean(2) / col.mean()
    c = mix((.030, .024, .020), (.115, .080, .056), np.clip(g * .55 + (noise(1.8, 2, (1.5, .4), seed=11) - .5) * .9, 0, 1))
    return c, n * [.45, .45, 1], np.clip(r * .4 + .48, 0, 1)


def wood(folder):
    col, n, r = scan(folder, 'moss_wood')
    c = toned(col, (.30, .215, .145), .22)
    grain = noise(1.2, 7, (1.0, .06), seed=13)
    return c * (.72 + .56 * grain)[..., None], n, np.clip(r * .4 + .45, 0, 1)


def red(folder):
    """Vermilion on cedar: years of sun and rain, fine cracks along the grain, bare wood in a few places."""
    _, n, _ = scan(folder, 'moss_wood')
    grain, cloud = noise(1.1, 9, (1.0, .05), seed=15), noise(1.9, 1.5, seed=16)
    c = mix((.470, .062, .026), (.590, .115, .045), cloud) * (.86 + .28 * grain)[..., None]
    crack = step(.30, .22, grain) * step(.35, .6, cloud)
    c = mix(c, (.10, .035, .022), crack * .7)
    bare = step(.76, .84, cloud * .55 + noise(1.3, 6, (1., .3), seed=17) * .45)
    c = mix(c, (.30, .20, .13), bare * .85)
    return c, n * [.30, .30, 1] + np.dstack([(grain - .5) * .10, np.zeros_like(grain), np.zeros_like(grain)]), np.clip(.40 + .12 * grain + .4 * bare + .2 * crack, 0, 1)


def granite(folder):
    _, n, _ = scan(folder, 'concrete_moss')
    s = rng.random((N, N)).astype(np.float32)
    s = soft(s, .9)
    s = (s - s.mean()) / s.std()
    cloud, fine = noise(1.8, 2, seed=19), noise(1.3, 7, seed=20)
    c = mix((.30, .295, .28), (.44, .43, .405), np.clip(.5 + s * .22, 0, 1)) * (.76 + .48 * cloud)[..., None]
    white = step(.63, .69, noise(1.45, 8, seed=21)) * step(.40, .56, cloud)
    c = mix(c, (.55, .57, .50), white * .75)
    rust = step(.70, .76, noise(1.5, 10, seed=22))
    c = mix(c, (.40, .25, .06), rust * .6)
    green = step(.52, .72, cloud * .5 + fine * .5)
    c = mix(c, (.085, .115, .035), green * .72)
    return c, bumps(s * .0008 + fine * .012 + white * .001 + green * .003, N / 1.) * [1, 1, 1] + n * [.25, .25, 0], np.clip(.80 + .12 * fine, 0, 1)


def stones(folder):
    """Fitted field stones, no mortar: every stone cut to its neighbours, moss in the joints, grey lichen on the faces."""
    _, n, _ = scan(folder, 'concrete_moss')
    r = np.random.default_rng(23)
    nx, ny = 6, 5
    at = np.array([((i + .5 * (j % 2) + r.uniform(-.30, .30)) / nx, (j + .5 + r.uniform(-.26, .26)) / ny) for j in range(ny) for i in range(nx)], np.float32)
    wx, wy = (noise(1.7, 5, seed=51) - .5) * .05, (noise(1.7, 5, seed=52) - .5) * .05  # no edge is quite straight
    far = np.stack([np.hypot(((X + wx - a + .5) % 1 - .5) * nx, ((Y + wy - b + .5) % 1 - .5) * ny * 1.05) for a, b in at])
    order = np.argsort(far, 0)[:2]
    one, two = np.take_along_axis(far, order, 0)
    gap = (two - one) * .5  # half the way to the neighbour: 0 in the joint
    joint = 1 - step(.012, .060, gap)
    tone, warm, tip = (r.random(nx * ny).astype(np.float32)[order[0]] for _ in range(3))
    grain, cloud = noise(1.2, 9, seed=53), noise(1.8, 2, seed=54)
    c = mix((.135, .135, .130), (.265, .258, .240), tone * .6 + grain * .4) * mix((1., 1., 1.), (1.12, .98, .82), warm * .7) * (.72 + .56 * grain)[..., None]
    lichen = step(.60, .68, noise(1.45, 7, seed=55)) * step(.42, .56, cloud)
    c = mix(c, (.36, .375, .33), lichen * .6)
    moss = np.clip(step(.055, .0, gap) * step(.30, .55, cloud * .5 + grain * .5) + step(.60, .72, cloud * .55 + noise(1.4, 5, seed=56) * .45) * .8, 0, 1)
    c = mix(c, (.020, .018, .014), joint * .92)
    c = mix(c, (.060, .078, .026), moss * .75)
    h = .035 * np.sqrt(step(0, .28, gap)) + (tip - .5) * .010 + grain * .005 + moss * .004
    return c, bumps(soft(h, .8), N / 2.) * [1, 1, 1] + n * [.30, .30, 0], np.clip(.80 + .12 * grain, 0, 1)


def paper(_):
    """Mulberry paper on hoops of split bamboo; brightest where the flame is."""
    ribs = Y * 13
    f = np.abs(ribs - np.floor(ribs) - .5) * 2
    fibre = noise(1.1, 12, (1., 1.), seed=24)
    rib = step(.80, .96, f)
    c = np.ones((N, N, 3), np.float32) * [.86, .835, .77] * (.90 + .20 * fibre)[..., None]
    c = mix(c, (.50, .43, .33), rib * .55) * (.62 + .38 * np.sin(np.pi * Y) ** .8)[..., None]
    return c, bumps((1 - f) ** .6 * .010, N / .46), np.ones((N, N), np.float32)


def bamboo(folder):
    col, n, r = scan(folder, 'bamboo_wall')
    return toned(col, (.30, .235, .12), .95), n, np.clip(r * .5 + .30, 0, 1)


def steel(_):
    """Paint on steel, chalky from the sun, with rust that ran down from the scratches."""
    fine, cloud = noise(1.3, 8, seed=26), noise(1.9, 2, seed=27)
    pit = step(.74, .82, noise(1.55, 10, seed=28)) * step(.50, .72, cloud)
    run = np.zeros((N, N), np.float32)
    p = pit.copy()
    for k in range(60):
        p = np.roll(p, 1, 0) * .955
        run = np.maximum(run, p)
    run *= noise(1.2, 14, (1., .05), seed=29) * 1.2
    c = np.ones((N, N, 3), np.float32) * .80 * (.86 + .16 * cloud + .10 * fine)[..., None]
    c = mix(c, c * [.80, .56, .38], np.clip(run, 0, 1) * .60)
    c = mix(c, (.17, .062, .022), pit)
    return c, bumps(-pit * .0012 + fine * .0010, N / 1.), np.clip(.34 + .18 * cloud + .5 * pit + .25 * run, 0, 1)


def shoji(folder):
    """Two sliding panes: paper behind a lattice, a board below. Blue = where the lamp shines through."""
    wd, _, _ = wood(folder)
    light = np.ones((N, N), np.float32)
    h = np.zeros((N, N), np.float32)
    c = np.ones((N, N, 3), np.float32) * [.80, .775, .70] * (.92 + .14 * noise(1.2, 10, seed=31))[..., None]
    bar = np.zeros((N, N), np.float32)
    for pane in (0, 1):
        x0 = pane * .5
        inside = (X >= x0) & (X < x0 + .5)
        u = (X - x0) / .5
        frame = (u < .055) | (u > .945) | (Y < .045) | (Y > .965) | ((Y > .735) & (Y < .765))
        lattice = np.zeros((N, N), bool)
        for k in range(1, 4):
            lattice |= np.abs(u - k / 4) < .011
        for k in range(1, 7):
            lattice |= np.abs(Y - .045 - k * .69 / 7) < .0062
        panel = (Y >= .765)
        bar = np.where(inside & (frame | (lattice & ~panel) | panel), 1, bar)
        h = np.where(inside & frame, .020 - .008 * pane, np.where(inside & lattice, .010 - .008 * pane, np.where(inside & panel, .004, h)))
    c = mix(c, wd * [.62, .56, .50], bar)
    light = 1 - bar
    # a lamp stands on the floor to one side, and somebody's shadow falls on nothing
    glow = .55 + .45 * np.exp(-(((X * 2) % 1 - .55) ** 2 / .12 + (Y - .52) ** 2 / .10))
    c = np.where(bar[..., None] > .5, c, c * glow[..., None])
    return c, bumps(soft(h.astype(np.float32), .7), N / 1.8), light


def cloth(_):
    warp, weft = np.sin(X * np.pi * 2 * 128), np.sin(Y * np.pi * 2 * 128)
    c = np.ones((N, N, 3), np.float32) * .80 * (.90 + .05 * warp + .05 * weft + .12 * (noise(1.6, 3, seed=33) - .5))[..., None]
    return c, bumps(noise(2.2, 2, seed=34) * .03 + (warp * weft) * .0003, N / .6), np.full((N, N), .86, np.float32)


def scales(_):
    """The flank of a carp, head on the left, back at the top. White and black stay as they are, everything else takes the colour of the fish (blue = how much)."""
    c = np.full((N, N, 3), .62, np.float32)
    dye = np.ones((N, N), np.float32)
    # rows of round scales, each with a pale rim
    size = .062
    rim = np.zeros((N, N), np.float32)
    fill = np.zeros((N, N), np.float32)
    for k in range(20, -1, -1):
        cx = .20 + k * size * .62
        off = (k % 2) * .5
        yy = (Y / (size * 1.5) + off)
        cy = np.floor(yy) + .5
        d = np.sqrt(((X - cx) / size) ** 2 + ((yy - cy) * 1.5 / 1.0) ** 2)
        inside = (d < 1) & (X > cx - size * .1)
        rim = np.where(inside, step(.74, .82, d) * step(1., .96, d), rim)
        fill = np.where(inside, .55 + .5 * d, fill)
    body = step(.205, .215, X) * step(.815, .805, X)
    c = mix(c, np.dstack([fill] * 3) * .62, body)
    c = mix(c, (.86, .84, .78), rim * body * .9)
    dye = dye * (1 - rim * body * .9)
    belly = step(.70, .86, Y + .03 * np.sin(X * 40))
    c, dye = mix(c, (.86, .84, .80), belly * .92), dye * (1 - belly * .92)
    back = step(.20, .05, Y)
    c = c * (1 - .45 * back)[..., None]
    # gill, mouth, eye
    gill = step(.012, .006, np.abs(np.hypot((X - .06) / 1., (Y - .45) * .46) - .145)) * (X > .1)
    c, dye = mix(c, (.86, .84, .78), gill), dye * (1 - gill)
    lip = step(.035, .025, X)
    c, dye = mix(c, (.80, .12, .10), lip), dye * (1 - lip)
    d = np.hypot((X - .105) * 1., (Y - .40) * .43)
    for r, col in ((.052, (.03, .03, .03)), (.047, (.90, .89, .85)), (.030, (.80, .55, .08)), (.023, (.02, .02, .025))):
        on = step(r, r - .004, d)
        c, dye = mix(c, col, on), dye * (1 - on)
    on = step(.007, .004, np.hypot(X - .099, (Y - .385) * .43))
    c = mix(c, (.95, .95, .95), on)
    # tail: rays
    tail = step(.82, .83, X)
    ray = (.5 + .5 * np.sin((Y - .5) * 60 * (1.6 - X))) * tail
    c = mix(c, (.86, .84, .78), step(.72, .9, ray) * tail * .8)
    dye = dye * (1 - step(.72, .9, ray) * tail * .8)
    c = c * (.93 + .10 * noise(1.4, 6, seed=36))[..., None]
    return c, bumps(noise(2.2, 2, seed=37) * .02, N / 1.), dye


def rope(_):
    """Rice straw, twisted: the strands run at a slant."""
    k = X * 3 + Y * 3
    f = k - np.floor(k)
    strand = np.sqrt(np.maximum(0, 1 - (f * 2 - 1) ** 2))
    fibre = noise(.9, 18, seed=39)
    lines = .5 + .5 * np.sin((X * 90 - Y * 12 + fibre * 2.) * 2 * np.pi)
    c = mix((.21, .145, .062), (.62, .50, .27), np.clip(strand * .75 + lines * .18 + (fibre - .5) * .6, 0, 1))
    return c, bumps(strand * .030 + lines * .0015, N / .5), np.full((N, N), .85, np.float32)


def bark(folder):
    """A roof of cypress bark, hundreds of thin layers; from the side only their edges show."""
    lines = noise(1.0, 10, (.10, 1.0), seed=43)
    course = Y * 9
    f = course - np.floor(course)
    c = mix((.070, .050, .036), (.21, .160, .115), np.clip(lines * .9 + .15 * (1 - f), 0, 1)) * (1 - .55 * step(.10, 0, f))[..., None]
    moss = step(.55, .70, noise(1.8, 2, seed=44) * .6 + noise(1.3, 8, seed=45) * .4)
    c = mix(c, (.075, .105, .030), moss * .65)
    return c, bumps((1 - f) * .012 + lines * .008, N / 1.6), np.full((N, N), .93, np.float32)


def vendor(_):
    """Three shelves of tins and bottles behind glass, buttons, a slot, a flap. No names on any of them."""
    c = np.full((N, N, 3), .62, np.float32) * [1., 1.02, 1.05]
    light = np.zeros((N, N), np.float32)
    x0, x1, y0, y1 = .07, .93, .065, .565
    win = (X > x0) & (X < x1) & (Y > y0) & (Y < y1)
    c[win] = [.90, .93, .95]
    light[win] = 1
    r = np.random.default_rng(5)
    shades = [(.75, .10, .08), (.10, .35, .16), (.85, .60, .12), (.08, .20, .50), (.80, .78, .74), (.35, .18, .08), (.70, .28, .45), (.20, .55, .60)]
    for row in range(3):
        top = y0 + .012 + row * (y1 - y0) / 3
        base = y0 + (row + 1) * (y1 - y0) / 3 - .035
        n = 9
        for k in range(n):
            cx = x0 + (k + .5) * (x1 - x0) / n
            tall = r.random() < .5
            w, h0 = .030, base - (.105 if tall else .078)
            col = shades[r.integers(len(shades))]
            body = (np.abs(X - cx) < w) & (Y > h0) & (Y < base)
            shine = (.55 + .6 * np.sqrt(np.maximum(0, 1 - ((X - cx) / w) ** 2)))[..., None]
            c = np.where(body[..., None], np.float32(col) * shine, c)
            band = body & (Y > h0 + .030) & (Y < h0 + .055)
            c = np.where(band[..., None], np.float32((.85, .84, .80)) * shine, c)
            if tall:
                neck = (np.abs(X - cx) < w * .42) & (Y > h0 - .018) & (Y <= h0)
                c = np.where(neck[..., None], np.float32((.85, .85, .85)) * shine, c)
            b = (np.abs(X - cx) < .020) & (np.abs(Y - base - .016) < .0065)
            c = np.where(b[..., None], np.float32((.20, .55, .95) if r.random() < .6 else (.95, .25, .12)), c)
        shelf = win & (np.abs(Y - base - .003) < .003)
        c[shelf] = [.35, .36, .38]
    edge = ((X > x0 - .014) & (X < x1 + .014) & (Y > y0 - .009) & (Y < y1 + .009)) & ~win
    c[edge] = [.10, .10, .11]
    slot = (X > .70) & (X < .88) & (Y > .62) & (Y < .72)
    c[slot] = [.12, .12, .13]
    c[(X > .74) & (X < .84) & (Y > .645) & (Y < .655)] = [.6, .6, .62]
    show = (X > .72) & (X < .80) & (Y > .672) & (Y < .692)
    c[show] = [.95, .20, .08]
    light[show] = 1
    flap = (X > .12) & (X < .66) & (Y > .80) & (Y < .90)
    c[flap] = [.07, .07, .08]
    h = np.zeros((N, N), np.float32)
    h[win], h[flap], h[slot] = -.02, -.02, -.01
    return c * (.94 + .10 * noise(1.6, 3, seed=47))[..., None], bumps(cv2.GaussianBlur(h, (0, 0), 1.), N / 1.), light


ORDER = [tile, plaster, board, wood, red, granite, stones, paper, bamboo, steel, shoji, cloth, scales, rope, bark, vendor]

def paint(i):
    return ORDER[i](sys.argv[1])


if __name__ == '__main__':
    sheet, bump = np.zeros((N * 4, N * 4, 3), np.uint8), np.zeros((N * 4, N * 4, 3), np.uint8)
    for i, (f, (c, n, r)) in enumerate(zip(ORDER, Pool(int(os.environ.get('JOBS', 1))).imap(paint, range(16)))):
        n = np.dstack([soft(n[..., k], .6) for k in range(3)])  # what is finer than that only shimmers
        n = n / np.linalg.norm(n, axis=2, keepdims=True)
        y, x = i // 4 * N, i % 4 * N
        sheet[y:y + N, x:x + N] = np.round(np.clip(c, 0, 1) ** (1 / 2.2) * 255)
        bump[y:y + N, x:x + N] = np.round(np.dstack([n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, np.clip(r, 0, 1)]) * 255)
        print(f'{f.__name__:9} mean {c.reshape(-1, 3).mean(0).round(3)}', flush=True)
    out = ROOT / 'assets/props'
    cv2.imwrite(str(out / 'sakura_col.webp'), sheet[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, 90])
    cv2.imwrite(str(out / 'sakura_nr.jpg'), bump[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 82, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444])
    cv2.imwrite(str(ROOT / 'cache/sheet.jpg'), cv2.resize(sheet, (1024, 1024), interpolation=cv2.INTER_AREA)[..., ::-1])
