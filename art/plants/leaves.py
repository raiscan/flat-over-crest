"""
Paints the foliage sheets of the broad-leaved plants: twigs grown by simple rules, carrying leaves of their real size that are folded,
tilted, partly seen from the side, and shaded by the ones above them.

    cache/ground/venv/bin/python art/plants/leaves.py [sheet ...] [--look folder]

Writes assets/plants/tex/<sheet>_{col.webp,nrm.jpg,mat.jpg}: four different twigs per sheet, each growing up from the middle of its square's
lower edge. Normal maps have green pointing up; the material holds roughness, how much light shines through, and shade.
"""
import math, subprocess, sys, zlib
import cv2
import numpy as np

CELL, OVER = 1024, 2; N = CELL * OVER
lin = lambda c: (np.asarray(c, np.float32) / 255) ** 2.2
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def ovate(width, peak, point=1.6): # half the width along the leaf; widest at `peak`
    return lambda u: width * np.where(u < peak, np.sqrt(np.clip(1 - ((peak - u) / peak) ** 2, 0, 1)), np.clip(1 - np.clip((u - peak) / (1 - peak), 0, 1) ** point, 0, 1) ** 0.9)

class Square:
    """One twig. Coordinates run from 0 to 1, y upwards. Things are collected first and painted from the back to the front."""
    def __init__(s, seed):
        s.r = np.random.default_rng(seed); s.todo = []
        s.col = np.zeros((N, N, 3), np.float32); s.a = np.zeros((N, N), np.float32); s.nrm = np.zeros((N, N, 2), np.float32); s.mat = np.zeros((N, N, 3), np.float32)
        n = cv2.resize(s.r.random((48, 48)).astype(np.float32), (N, N), interpolation=cv2.INTER_CUBIC); s.blotch = 0.6 * n + 0.4 * cv2.resize(s.r.random((190, 190)).astype(np.float32), (N, N), interpolation=cv2.INTER_CUBIC)
    def box(s, x0, y0, x1, y1):
        i0, i1 = max(0, int(x0 * N)), min(N, int(x1 * N) + 2); j0, j1 = max(0, int((1 - y1) * N)), min(N, int((1 - y0) * N) + 2)
        if i1 - i0 < 2 or j1 - j0 < 2: return None
        gx, gy = np.meshgrid((np.arange(i0, i1, dtype=np.float32) + 0.5) / N, 1 - (np.arange(j0, j1, dtype=np.float32) + 0.5) / N); return (slice(j0, j1), slice(i0, i1)), gx, gy
    def put(s, at, m, col, nrm, mat, drop=0.0):
        if drop > 0: # what lies underneath gets a little shade
            k = int(drop * N); sh = np.zeros_like(m); sh[k:, :] = m[:-k or None, :]; sh = cv2.GaussianBlur(sh.astype(np.float32), (0, 0), max(1.0, k * 0.6)); f = 1 - 0.38 * sh * (s.a[at] > 0); s.col[at] *= f[..., None]; s.mat[at][..., 2] *= 1 - 0.3 * sh
        k = m.astype(bool); s.col[at][k] = col[k]; s.nrm[at][k] = nrm[k]; s.mat[at][k] = mat[k]; s.a[at][k] = 1
    def leaf(s, x, y, ang, L, shape, color, z, fore=1.0, tilt=(0, 0), fold=0.2, bend=0.0, teeth=(0.0, 1), veins=8, rib=0.3, through=0.62, rough=0.52):
        c, k = math.cos(ang), math.sin(ang); tip = (x + c * L, y + k * L)
        if not (0.02 < tip[0] < 0.98 and 0.02 < tip[1] < 0.98 and 0.02 < x < 0.98): return
        s.todo.append((z, 'leaf', (x, y, c, k, L, shape, color, fore, tilt, fold, bend, teeth, veins, rib, through, rough)))
    def twig(s, pts, r0, r1, color, z): s.todo.append((z, 'twig', (np.asarray(pts, np.float32), r0, r1, color)))
    def paint(s):
        for z, what, q in sorted(s.todo, key=lambda t: t[0]):
            light = 0.60 + 0.50 * min(1, max(0, z)) ** 0.8
            if what == 'leaf':
                x, y, c, k, L, shape, color, fore, tilt, fold, bend, teeth, veins, rib, through, rough = q; R = L * 0.62 + 0.004; mx, my = x + c * L / 2, y + k * L / 2; b = s.box(mx - R, my - R, mx + R, my + R)
                if b is None: continue
                at, gx, gy = b; u = ((gx - x) * c + (gy - y) * k) / L; v = (-(gx - x) * k + (gy - y) * c) / L / fore - bend * u * (1 - u); w = shape(np.clip(u, 0, 1)) * (1 + teeth[0] * (2 * np.abs((u * teeth[1]) % 1 - 0.5) - 0.5)); d = w - np.abs(v); m = (d > 0) & (u > 0) & (u < 1)
                if not m.any(): continue
                side = np.where(v > 0, 1.0, -1.0); f = light * (1 + 0.10 * side * np.sign(c - k)) * (0.84 + 0.32 * s.blotch[at]) * (0.80 + 0.20 * smooth(0, 0.05, d)) * (1 + 0.07 * np.cos(2 * math.pi * veins * (u - np.abs(v) * 0.7))) + rib * light * np.exp(-(v / (0.018 + 0.6 / (L * N))) ** 2) * (1 - 0.6 * u)
                col = np.asarray(color, np.float32) * f[..., None]; nx, ny = tilt[0] - k * side * fold, tilt[1] + c * side * fold; nrm = np.dstack([nx * np.ones_like(u), ny * np.ones_like(u)]); mat = np.dstack([np.full_like(u, rough), np.full_like(u, through), np.full_like(u, 0.55 + 0.45 * min(1, z))])
                s.put(at, m, col, nrm, mat, 0.0035)
            else:
                pts, r0, r1, color = q; total = len(pts) - 1
                for i in range(total):
                    (ax, ay), (bx, by) = pts[i], pts[i + 1]; ra, rb = r0 + (r1 - r0) * i / total, r0 + (r1 - r0) * (i + 1) / total; b = s.box(min(ax, bx) - ra * 1.3, min(ay, by) - ra * 1.3, max(ax, bx) + ra * 1.3, max(ay, by) + ra * 1.3)
                    if b is None: continue
                    at, gx, gy = b; dx, dy = bx - ax, by - ay; l2 = dx * dx + dy * dy + 1e-12; t = np.clip(((gx - ax) * dx + (gy - ay) * dy) / l2, 0, 1); ox, oy = gx - ax - t * dx, gy - ay - t * dy; r = ra + (rb - ra) * t; e = np.sqrt(ox * ox + oy * oy) / np.maximum(r, 1.0 / N); m = e < 1
                    col = np.asarray(color, np.float32) * (light * (1.12 - 0.5 * e * e) * (0.75 + 0.5 * s.blotch[at]))[..., None]; nrm = np.dstack([ox / np.maximum(r, 1e-6) * 0.8, oy / np.maximum(r, 1e-6) * 0.8]); mat = np.dstack([np.full_like(t, 0.78), np.zeros_like(t), np.full_like(t, 0.6 + 0.4 * min(1, z))]); s.put(at, m, col, nrm, mat)
        s.todo = []
    def out(s):
        a = cv2.resize(s.a, (CELL, CELL), interpolation=cv2.INTER_AREA); small = lambda t: cv2.resize(t * s.a[..., None], (CELL, CELL), interpolation=cv2.INTER_AREA); return a, spread(small(s.col), a), spread(small(s.nrm), a), spread(small(s.mat), a)

def spread(c, a):
    """colour divided by cover; where nothing was painted, the neighbours' colour (so that small versions of the picture keep clean edges)"""
    if c.ndim == 2: c = c[..., None]
    stack = [(c, a)]
    while stack[-1][1].shape[0] > 4: c, a = stack[-1]; n = a.shape[0] // 2; d = cv2.resize(c, (n, n), interpolation=cv2.INTER_AREA); stack.append((d if d.ndim == 3 else d[..., None], cv2.resize(a, (n, n), interpolation=cv2.INTER_AREA)))
    c, a = stack[-1]; r = c / np.maximum(a, 1e-4)[..., None]
    for c, a in reversed(stack[:-1]):
        up = cv2.resize(r, a.shape[::-1], interpolation=cv2.INTER_LINEAR); up = up if up.ndim == 3 else up[..., None]; r = np.where(a[..., None] > 0.004, c / np.maximum(a, 0.004)[..., None], up)
    return r

# ---- growing
def curve(x, y, ang, L, bend, n=None, wobble=0.0, r=None):
    n = n or max(3, int(L / 0.022)); p = [(x, y)]; angs = [ang]
    for i in range(n):
        a = ang + bend * (i + 1) / n + (wobble * (r.random() - 0.5) if r is not None and wobble else 0); x += math.cos(a) * L / n; y += math.sin(a) * L / n; p.append((x, y)); angs.append(a)
    return p, angs
def along(p, angs, t): f = min(max(t, 0), 0.9999) * (len(p) - 1); i = int(f); k = f - i; return p[i][0] + (p[i + 1][0] - p[i][0]) * k, p[i][1] + (p[i + 1][1] - p[i][1]) * k, angs[min(i + 1, len(angs) - 1)]
def inside(p): return all(0.025 < x < 0.975 and 0.0 < y < 0.975 for x, y in p[1:])
def pick(r, palette):
    w = np.array([q[1] for q in palette], float); return lin(palette[r.choice(len(palette), p=w / w.sum())][0])

def dress(s, p, angs, step, L, shape, colors, own, t0=0.05, spread_=(38, 72), fore=(0.4, 1.0), petiole=0.28, bark=(80, 50, 35), pairs=False, tip=True, mix=0.35, dim=1.0, **kw):
    """leaves along a twig, turn about left and right (or in pairs)"""
    r = s.r; total = sum(math.dist(p[i], p[i + 1]) for i in range(len(p) - 1)); n = max(1, int(total * (1 - t0) / step)); side = 1 if r.random() < 0.5 else -1
    for i in range(n + (1 if tip else 0)):
        last = i == n; t = 1.0 if last else t0 + (1 - t0) * (i + 0.5 * r.random()) / n; x, y, a = along(p, angs, t)
        for k in ((1, -1) if pairs and not last else (side,)):
            b = a + (0 if last else k * math.radians(r.uniform(*spread_))) + r.normal(0, 0.10); l = L * r.uniform(0.62, 1.12) * (0.8 if t > 0.9 and not last else 1); z = float(np.clip(r.beta(1.6, 1.3), 0, 1)); pl = petiole * l; x1, y1 = x + math.cos(b) * pl, y + math.sin(b) * pl
            if pl > 0.004: s.twig([(x, y), (x1, y1)], 0.0011, 0.0008, lin(bark) * 1.3, z - 0.01)
            f = min(1.0, r.uniform(*fore) ** 0.7); c = (own * (1 - mix) + pick(r, colors) * mix) * r.uniform(0.84, 1.14) * dim
            s.leaf(x1, y1, b + r.normal(0, 0.12), l, shape, c, z, fore=f, tilt=(float(np.clip(r.normal(0, 0.30), -0.6, 0.6)), float(np.clip(r.normal(0.08, 0.30), -0.6, 0.6))), fold=r.uniform(0.08, 0.36), bend=r.uniform(-0.35, 0.35), **kw)
        side = -side

def tree(s, colors, L, shape, step, n=(13, 17), reach=0.44, bark=(84, 52, 38), shoots=(2, 5), top=0.92, start=0.10, angle=(34, 60), droop=0.35, r0=0.0042, **kw):
    """a branch end: one stem, side twigs left and right, smaller ones on those"""
    r = s.r; p, a = curve(0.5, 0.018, math.pi / 2 + r.uniform(-0.12, 0.12), top, r.uniform(-0.28, 0.28), wobble=0.18, r=r); s.twig(p, r0, 0.0013, lin(bark), 0.55); dress(s, p, a, step, L, shape, colors, pick(r, colors), t0=0.22, bark=bark, **kw)
    m = int(r.integers(*n)); side = 1
    for i in range(m):
        t = start + (0.95 - start) * (i + r.random() * 0.6) / m; x, y, b = along(p, a, t); l = reach * (1.06 - 0.66 * t) * r.uniform(0.75, 1.1); own = pick(r, colors); z = r.uniform(0.25, 0.75)
        for _ in range(6):
            q, qa = curve(x, y, b + side * math.radians(r.uniform(*angle)), l, -side * r.uniform(-0.15, droop) * 1.0, wobble=0.25, r=r)
            if inside(q): break
            l *= 0.82
        else: side = -side; continue
        s.twig(q, 0.0024, 0.0009, lin(bark), z); dress(s, q, qa, step, L, shape, colors, own, t0=0.10, bark=bark, **kw)
        for j in range(int(r.integers(*shoots))):
            x2, y2, b2 = along(q, qa, r.uniform(0.2, 0.85)); g, ga = curve(x2, y2, b2 + (1 if r.random() < 0.5 else -1) * math.radians(r.uniform(30, 60)), l * r.uniform(0.25, 0.5), r.uniform(-0.3, 0.3), wobble=0.25, r=r)
            if inside(g): s.twig(g, 0.0014, 0.0007, lin(bark), z - 0.05); dress(s, g, ga, step, L, shape, colors, own, bark=bark, **kw)
        side = -side

def shrub(s, colors, L, shape, step, stems=(5, 8), fan=34, height=(0.65, 0.95), bark=(96, 66, 46), forks=(1, 4), r0=0.0032, **kw):
    """several stems from one foot"""
    r = s.r; m = int(r.integers(*stems))
    for i in range(m):
        lean = math.radians(fan) * ((i + 0.5) / m * 2 - 1) + r.normal(0, 0.08); l = r.uniform(*height) * (1 - 0.25 * abs(lean)); z = r.uniform(0.3, 0.8); own = pick(r, colors)
        for _ in range(7):
            p, a = curve(0.5 + 0.03 * lean, 0.018, math.pi / 2 - lean * 0.7, l, -lean * r.uniform(0.1, 0.8), wobble=0.35, r=r)
            if inside(p): break
            l *= 0.88
        s.twig(p, r0, 0.0011, lin(bark), z); dress(s, p, a, step, L, shape, colors, own, t0=0.12, bark=bark, **kw)
        for j in range(int(r.integers(*forks))):
            x, y, b = along(p, a, r.uniform(0.2, 0.75)); q, qa = curve(x, y, b + (1 if r.random() < 0.5 else -1) * math.radians(r.uniform(22, 48)), l * r.uniform(0.25, 0.45), r.uniform(-0.3, 0.3), wobble=0.3, r=r)
            if inside(q): s.twig(q, r0 * 0.6, 0.0009, lin(bark), z - 0.04); dress(s, q, qa, step, L, shape, colors, own, bark=bark, **kw)

# ---- the sheets
GOLD = [((226, 176, 52), 0.34), ((240, 200, 84), 0.20), ((206, 146, 40), 0.20), ((184, 164, 66), 0.14), ((156, 104, 44), 0.12)]
RUSSET = [((206, 158, 58), 0.30), ((180, 128, 48), 0.24), ((158, 146, 66), 0.20), ((142, 90, 44), 0.18), ((222, 184, 82), 0.08)]
OLIVE = [((96, 106, 62), 0.40), ((78, 90, 50), 0.32), ((150, 156, 122), 0.20), ((122, 124, 74), 0.08)]
SCRUB = [((134, 130, 82), 0.36), ((110, 114, 66), 0.32), ((160, 148, 100), 0.20), ((92, 96, 54), 0.12)]
BERRY = [((148, 62, 44), 0.18), ((160, 98, 54), 0.20), ((98, 112, 54), 0.30), ((70, 90, 46), 0.22), ((156, 136, 72), 0.10)]
BRAMBLE = [((62, 86, 40), 0.44), ((82, 104, 50), 0.28), ((48, 68, 34), 0.19), ((116, 62, 46), 0.05), ((136, 126, 62), 0.04)]
BIRCH = ovate(0.37, 0.32, 1.35)
def birch_gold(s): tree(s, GOLD, 0.060, BIRCH, 0.027, teeth=(0.10, 13), veins=7, through=0.72)
def birch_autumn(s): tree(s, RUSSET, 0.080, BIRCH, 0.040, n=(11, 15), teeth=(0.10, 13), veins=7, through=0.70)
def olive(s): tree(s, OLIVE, 0.086, ovate(0.105, 0.48, 1.9), 0.034, n=(11, 15), reach=0.42, pairs=True, petiole=0.10, bark=(112, 98, 78), veins=5, rib=0.22, through=0.35, rough=0.50, spread_=(28, 58), fore=(0.6, 1.0))
def scrub(s): tree(s, SCRUB, 0.062, ovate(0.20, 0.55, 2.0), 0.036, n=(10, 14), reach=0.42, bark=(136, 114, 92), veins=5, rib=0.18, through=0.40, petiole=0.08, angle=(40, 75), droop=0.7, r0=0.0055)
def bilberry(s): shrub(s, BERRY, 0.105, ovate(0.30, 0.46, 1.8), 0.050, bark=(96, 104, 52), teeth=(0.04, 18), veins=6, through=0.60, petiole=0.06)
def bramble(s):
    r = s.r; shape = ovate(0.37, 0.42, 1.5); m = int(r.integers(4, 6))
    for i in range(m):
        lean = math.radians(40) * ((i + 0.5) / m * 2 - 1); z = r.uniform(0.3, 0.7); l = r.uniform(0.75, 1.0)
        for _ in range(9):
            p, a = curve(0.5 + 0.03 * lean, 0.018, math.pi / 2 - lean * 0.6, l, -(lean + 0.05) * r.uniform(0.6, 1.6), wobble=0.2, r=r)
            if inside(p): break
            l *= 0.88
        s.twig(p, 0.0050, 0.0020, lin((124, 70, 58)), z); side = 1
        for t in np.arange(0.16, 1.0, 0.115):
            x, y, b = along(p, a, float(t) + r.uniform(-0.03, 0.03)); b += side * math.radians(r.uniform(40, 75)); side = -side; stalk = r.uniform(0.045, 0.085); own = pick(r, BRAMBLE); zz = float(np.clip(r.beta(1.5, 1.2), 0, 1)); x1, y1 = x + math.cos(b) * stalk, y + math.sin(b) * stalk; s.twig([(x, y), (x1, y1)], 0.0018, 0.0014, lin((104, 92, 52)), zz - 0.02)
            for k, size in ((0, 1.0), (1, 0.82), (-1, 0.82)): s.leaf(x1, y1, b + k * math.radians(r.uniform(56, 78)) + r.normal(0, 0.08), 0.165 * size * r.uniform(0.75, 1.1), shape, own * r.uniform(0.85, 1.15), zz + 0.01 * k, fore=min(1, r.uniform(0.55, 1.05)), tilt=(r.normal(0, 0.25), r.normal(0.05, 0.25)), fold=r.uniform(0.15, 0.4), bend=r.uniform(-0.2, 0.2), teeth=(0.13, 15), veins=7, rib=0.35, through=0.5, rough=0.42)
def heather(s):
    r = s.r; green = [((92, 96, 50), 0.5), ((108, 84, 52), 0.3), ((70, 80, 42), 0.2)]; bells = [((150, 100, 134), 0.34), ((168, 124, 144), 0.16), ((164, 128, 108), 0.34), ((118, 76, 100), 0.16)]; thin, bell, m = ovate(0.15, 0.45, 2.0), ovate(0.40, 0.45, 2.2), int(r.integers(11, 16))
    for i in range(m):
        lean = math.radians(40) * ((i + 0.5) / m * 2 - 1) + r.normal(0, 0.06); l = r.uniform(0.6, 0.93) * (1 - 0.3 * abs(lean)); z = r.uniform(0.2, 0.85); p, a = curve(0.5 + 0.05 * lean, 0.018, math.pi / 2 - lean, l, lean * r.uniform(-0.2, 0.7), wobble=0.3, r=r)
        if not inside(p): continue
        s.twig(p, 0.0032, 0.0010, lin((104, 74, 56)), z); shoots = [(p, a, 0.55)] 
        for j in range(int(r.integers(3, 7))):
            x, y, b = along(p, a, r.uniform(0.25, 0.8)); q, qa = curve(x, y, b + (1 if r.random() < 0.5 else -1) * math.radians(r.uniform(18, 40)), l * r.uniform(0.18, 0.4), r.uniform(-0.2, 0.2), wobble=0.3, r=r)
            if inside(q): s.twig(q, 0.0017, 0.0008, lin((104, 74, 56)), z); shoots.append((q, qa, 0.40))
        for q, qa, bloom in shoots:
            total = sum(math.dist(q[k], q[k + 1]) for k in range(len(q) - 1)); n = int(total / 0.0085); own = pick(r, bells)
            for k in range(n):
                t = (k + r.random()) / n; x, y, b = along(q, qa, t); side = 1 if k % 2 else -1; zz = float(np.clip(z + r.normal(0, 0.25), 0, 1))
                if t > bloom and r.random() < 0.72: s.leaf(x, y, b + side * math.radians(r.uniform(50, 110)), 0.026 * r.uniform(0.7, 1.15), bell, (own * 0.6 + pick(r, bells) * 0.4) * r.uniform(0.8, 1.15), zz, fore=r.uniform(0.7, 1), tilt=(r.normal(0, 0.35), r.normal(0, 0.3)), fold=0.35, veins=3, rib=0.05, through=0.55)
                else: s.leaf(x, y, b + side * math.radians(r.uniform(20, 55)), 0.028 * r.uniform(0.7, 1.2), thin, pick(r, green) * r.uniform(0.8, 1.15), zz, tilt=(r.normal(0, 0.3), r.normal(0, 0.3)), fold=0.3, veins=2, rib=0.05, through=0.3)
def flowers(s, which=0):
    r = s.r; stem = lin((132, 126, 74) if which != 1 else (146, 116, 76)); blade = ovate(0.028, 0.35, 2.2); m = int(r.integers(5, 9))
    for i in range(int(r.integers(9, 15))): s.leaf(0.5 + r.uniform(-0.05, 0.05), 0.022, math.pi / 2 + r.normal(0, 0.42), r.uniform(0.25, 0.5), blade, lin((116, 122, 58) if r.random() < 0.6 else (166, 144, 86)) * r.uniform(0.8, 1.1), r.uniform(0, 0.6), bend=r.uniform(-0.25, 0.25), fold=0.3, veins=1, rib=0.1, through=0.5)
    for i in range(m):
        lean = math.radians(30) * ((i + 0.5) / m * 2 - 1) + r.normal(0, 0.05); l = r.uniform(0.55, 0.86); z = r.uniform(0.5, 0.9); p, a = curve(0.5 + 0.06 * lean, 0.018, math.pi / 2 - lean, l, lean * r.uniform(0, 0.8), wobble=0.15, r=r)
        if not inside(p): continue
        s.twig(p, 0.0030, 0.0016, stem, z); x, y, b = along(p, a, 1.0)
        if which == 0: # seed spikes
            for k in range(70): t = r.uniform(0.70, 1.0); x, y, b = along(p, a, t); s.leaf(x, y, b + r.normal(0, 0.55), 0.034 * r.uniform(0.7, 1.2), ovate(0.16, 0.4, 2), pick(r, [((196, 164, 104), 0.6), ((158, 122, 74), 0.4)]) * r.uniform(0.8, 1.15), r.uniform(0.4, 1), tilt=(r.normal(0, 0.3), r.normal(0, 0.3)), fold=0.2, veins=2, rib=0.05)
        elif which in (1, 2): # umbels: dry and brown, or white
            for k in range(13):
                e = b + math.radians(62) * (k / 6 - 1) + r.normal(0, 0.05); d = r.uniform(0.075, 0.115); hx, hy = x + math.cos(e) * d, y + math.sin(e) * d * 0.8; s.twig([(x, y), (hx, hy)], 0.0013, 0.0009, stem, z)
                for _ in range(15): f = r.uniform(0, 2 * math.pi); q = 0.022 * math.sqrt(r.random()); s.leaf(hx + math.cos(f) * q, hy + math.sin(f) * q * 0.6, r.uniform(0, 2 * math.pi), 0.014 * r.uniform(0.7, 1.2), ovate(0.42, 0.5, 2), (pick(r, [((150, 112, 70), 0.6), ((112, 78, 48), 0.4)]) if which == 1 else pick(r, [((232, 230, 216), 0.7), ((206, 204, 178), 0.3)])) * r.uniform(0.85, 1.1), r.uniform(0.7, 1), fold=0.2, veins=1, rib=0.0, through=0.6)
        else: # small yellow and violet heads
            own = lin((226, 190, 60)) if r.random() < 0.7 else lin((214, 206, 196))
            for ring in range(2):
                for k in range(13): f = 2 * math.pi * (k + 0.5 * ring) / 13; s.leaf(x + math.cos(f) * 0.005, y + math.sin(f) * 0.004, f + r.normal(0, 0.08), (0.036 if ring == 0 else 0.026) * r.uniform(0.75, 1.15), ovate(0.17, 0.62, 2.4), own * (0.85 + 0.2 * ring), z + 0.02 * ring, fore=1, tilt=(math.cos(f) * 0.3, math.sin(f) * 0.3), fold=0.15, veins=1, rib=0.05, through=0.65)
SHEETS = dict(birch_gold=birch_gold, birch_autumn=birch_autumn, olive=olive, scrub=scrub, bilberry=bilberry, bramble=bramble, heather=heather, flowers=flowers)
GAIN = dict(birch_gold=0.86, birch_autumn=0.66, olive=0.60, scrub=0.66, bilberry=0.62, bramble=0.80, heather=0.62, flowers=0.75) # so that they sit well next to the scanned plants

FULL = [cv2.IMWRITE_JPEG_QUALITY, 82, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444] # directions need every colour channel in full detail

def main():
    args = sys.argv[1:]; look = None
    if '--look' in args: i = args.index('--look'); look = args[i + 1]; del args[i:i + 2]
    for name in args or SHEETS:
        S = CELL * 2; A, C, M, T = np.zeros((S, S), np.float32), np.zeros((S, S, 3), np.float32), np.zeros((S, S, 2), np.float32), np.zeros((S, S, 3), np.float32); leaves = 0
        for q in range(4):
            s = Square(zlib.crc32(f'{name}{q}'.encode())); SHEETS[name](s, q) if name == 'flowers' else SHEETS[name](s); leaves += sum(t[1] == 'leaf' for t in s.todo); s.paint(); at = (slice((q >> 1) * CELL, ((q >> 1) + 1) * CELL), slice((q & 1) * CELL, ((q & 1) + 1) * CELL)); A[at], C[at], M[at], T[at] = s.out()
        C *= GAIN[name]; z = np.sqrt(np.maximum(0.05, 1 - np.clip((M ** 2).sum(-1), 0, 0.95))); n = np.dstack([M, z]); n /= np.linalg.norm(n, axis=-1, keepdims=True); b8 = lambda x: np.clip(x * 255 + 0.5, 0, 255).astype(np.uint8); base = f'assets/plants/tex/{name}'
        rgba = np.dstack([b8(np.clip(C, 0, 1) ** (1 / 2.2))[..., ::-1], b8(A)]); png = f'{look or "cache/plants"}/{name}.png'; cv2.imwrite(png, rgba); subprocess.run(['magick', png, '-quality', '84', '-define', 'webp:exact=true', '-define', 'webp:alpha-quality=90', '-define', 'webp:method=6', base + '_col.webp'], check=True)
        cv2.imwrite(base + '_nrm.jpg', b8(n * 0.5 + 0.5)[..., ::-1], FULL); cv2.imwrite(base + '_mat.jpg', cv2.resize(b8(T), (CELL, CELL), interpolation=cv2.INTER_AREA)[..., ::-1], FULL); mean = (C * A[..., None]).sum((0, 1)) / A.sum(); print(f'{name:14s} {leaves:5d} leaves, cover {A.mean():.2f}, mean colour {np.round(mean, 3).tolist()}', flush=True)
if __name__ == "__main__": main()
