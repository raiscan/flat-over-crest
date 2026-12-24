"""
Paints the blossom sheets: cherry twigs in full flower, every flower with five notched petals, its own tilt and its own shade.

    cache/ground/venv/bin/python art/place_sakura/blossom.py [sheet ...] [--look folder]

Same squares and maps as art/plants/leaves.py. Shade inside blossom is not grey: light that has gone through three petals is a deeper pink.
"""
import math, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'plants'))
import subprocess, zlib
import cv2
import numpy as np
cv2.setNumThreads(1)
from leaves import CELL, FULL, N, Square, along, curve, inside, lin, ovate, pick, smooth

class Tree(Square):
    def flower(s, x, y, R, look, z, turn, tilt, age):
        if 0.02 + R < x < 0.98 - R and 0.02 + R < y < 0.98 - R: s.todo.append((z, 'flower', (x, y, R, look, turn, tilt, age)))
    def paint(s):
        rest = [t for t in s.todo if t[1] != 'flower']; flowers = sorted((t for t in s.todo if t[1] == 'flower'), key=lambda t: t[0])
        # twigs and leaves are painted in the same order as the flowers around them
        order = sorted(rest + flowers, key=lambda t: t[0]); batch = []
        for t in order:
            if t[1] == 'flower':
                if batch: s.todo = batch; super().paint(); batch = []
                s.bloom(t[0], *t[2])
            else: batch.append(t)
        s.todo = batch; super().paint()
    def bloom(s, z, x, y, R, look, turn, tilt, age):
        b = s.box(x - R, y - R, x + R, y + R)
        if b is None: return
        at, gx, gy = b; dx, dy = (gx - x) / R, (gy - y) / R; tx, ty = tilt; k = math.sqrt(max(0.10, 1 - tx * tx - ty * ty)) # seen from the side a flower is narrow in the direction it leans
        l = math.hypot(tx, ty) or 1.0; ux, uy = tx / l, ty / l; a = dx * ux + dy * uy; c = -dx * uy + dy * ux; a = a / k
        px, py = a * ux - c * uy, a * uy + c * ux; r = np.hypot(px, py); th = np.arctan2(py, px) - turn; own = 2 * math.pi / 5; q = np.round(th / own); f = th - q * own
        rnd = np.array([s.r.uniform(0.86, 1.0) for _ in range(5)], np.float32)[(q.astype(int)) % 5]; tone = np.array([s.r.uniform(0.93, 1.05) for _ in range(5)], np.float32)[(q.astype(int)) % 5]
        u = r * np.cos(f) / rnd; v = r * np.sin(f) / rnd # one petal: u outwards, v across
        w = 0.40 * np.sin(np.pi * np.clip(u, 0, 1) ** 0.72 * 0.93 + 0.10) ** 0.8; notch = 0.12 * np.clip(1 - np.abs(v) / 0.10, 0, 1); d = np.minimum(w - np.abs(v), 1 - notch - u - 0.9 * v * v); m = (d > 0) & (u > 0.02); pistil = r < 0.13
        if not m.any(): return
        white, blush, heart = look; g = smooth(0.10, 0.85, u)[..., None]; col = blush * (1 - g) + white * g; col = col + (heart - col) * (np.exp(-(r / 0.20) ** 2) * (0.35 + 0.65 * age))[..., None]
        vein = 1 - 0.055 * (0.5 + 0.5 * np.cos(v * 46 + 9 * u)) * smooth(0.1, 0.6, u) * (1 - smooth(0.75, 1.0, u)); edge = 0.86 + 0.14 * smooth(0.0, 0.07, d); light = 0.50 + 0.52 * z ** 0.8
        lean = 1 + 0.10 * (ux * dx + uy * dy) ; col = col ** (1 + 0.55 * (1 - light))[..., None] if isinstance(light, np.ndarray) else col ** (1.0 + 0.75 * (1 - light)); col = col * (light * vein * edge * tone * lean)[..., None]
        stamens = (r > 0.10) & (r < 0.40) & (np.cos(13 * th + 2.0 * np.sin(5 * th)) > 0.93); tips = stamens & (r > 0.32); col[stamens] = col[stamens] * 0.55 + heart * 0.45 * light; col[tips] = lin((236, 196, 96)) * light; col[pistil] = heart * 0.75 * light
        # petals stand up like a shallow bowl
        nx, ny = tx + 0.42 * (px * 0.9), ty + 0.42 * (py * 0.9); nx = nx - np.sin(turn + q * own) * v * 0.9; ny = ny + np.cos(turn + q * own) * v * 0.9
        s.put(at, m | pistil, np.clip(col, 0, 1), np.dstack([nx, ny]).astype(np.float32), np.dstack([np.full_like(u, 0.62), np.full_like(u, 0.86) - 0.4 * pistil, np.full_like(u, 0.55 + 0.45 * min(1, z))]), 0.004)

WHITE, PINK = (lin((255, 236, 241)), lin((250, 196, 212)), lin((206, 72, 108))), (lin((253, 214, 226)), lin((243, 160, 188)), lin((190, 48, 92)))
WEEP = (lin((252, 204, 220)), lin((241, 154, 186)), lin((184, 52, 96)))
BUD = [((232, 120, 156), 0.6), ((214, 84, 126), 0.4)]; COPPER = [((150, 84, 54), 0.5), ((172, 112, 62), 0.3), ((128, 118, 58), 0.2)]
BARK = (72, 54, 50)

def clusters(s, p, angs, step, R, looks, t0=0.04, many=(4, 8), reach=0.034, down=0.0, buds=0.10, leaf=0.0):
    """flowers sit in bunches on short spurs all along a twig"""
    r = s.r; total = sum(math.dist(p[i], p[i + 1]) for i in range(len(p) - 1)); n = max(2, int(total / step)); deep = r.uniform(0, 1)
    for i in range(n + 1):
        t = t0 + (1 - t0) * min(1.0, (i + r.uniform(-0.3, 0.3)) / n); x, y, a = along(p, angs, max(0.0, t)); far = 0.75 + 0.25 * r.random(); zc = float(np.clip(r.beta(1.5, 1.2), 0, 1)); look = looks[0] if r.random() > deep * 0.6 else looks[-1]
        for _ in range(int(r.integers(*many))):
            b = r.uniform(0, 2 * math.pi); q = reach * math.sqrt(r.random()) * far * 1.25; fx, fy = x + math.cos(b) * q, y + math.sin(b) * q + down * r.random(); z = float(np.clip(zc + r.normal(0, 0.18), 0.02, 1))
            if r.random() < 0.35: s.twig([(x, y), ((x + fx) / 2 + r.normal(0, 0.003), (y + fy) / 2), (fx, fy)], 0.0010, 0.0008, lin((150, 128, 70)), z - 0.03)
            if r.random() < buds: s.leaf(fx, fy, b + r.normal(0, 0.4), R * 0.75, ovate(0.34, 0.45, 1.6), pick(r, BUD), z, fore=1, tilt=(r.normal(0, 0.3), r.normal(0, 0.3)), fold=0.4, veins=2, rib=0.05, through=0.6); continue
            lean = r.uniform(0, 0.80) ** 0.8; o = math.atan2(fy - y, fx - x) + r.normal(0, 0.7); s.flower(fx, fy, R * r.uniform(0.82, 1.08), look, z, r.uniform(0, 6.283), (math.cos(o) * lean, math.sin(o) * lean), r.random() ** 2)
        if leaf and r.random() < leaf:
            for _ in range(int(r.integers(1, 4))): b = a + r.normal(0, 0.9); s.leaf(x, y, b, 0.052 * r.uniform(0.7, 1.2), ovate(0.27, 0.42, 1.4), pick(r, COPPER) * r.uniform(0.85, 1.2), zc * 0.8 + 0.2, fore=r.uniform(0.5, 1), tilt=(r.normal(0, 0.3), r.normal(0, 0.3)), fold=0.3, veins=7, through=0.7)

def branch(s, looks, R=0.029, n=(12, 16), reach=0.42, step=0.046, **kw):
    r = s.r; p, a = curve(0.5, 0.018, math.pi / 2 + r.uniform(-0.12, 0.12), 0.90, r.uniform(-0.25, 0.25), wobble=0.22, r=r); s.twig(p, 0.0062, 0.0016, lin(BARK), 0.45); clusters(s, p, a, step, R, looks, t0=0.10, **kw); m = int(r.integers(*n)); side = 1
    for i in range(m):
        t = 0.06 + 0.88 * (i + r.random() * 0.6) / m; x, y, b = along(p, a, t); l = reach * (1.05 - 0.62 * t) * r.uniform(0.75, 1.12); z = r.uniform(0.2, 0.6)
        for _ in range(7):
            q, qa = curve(x, y, b + side * math.radians(r.uniform(32, 66)), l, -side * r.uniform(-0.2, 0.45), wobble=0.30, r=r)
            if inside(q): break
            l *= 0.84
        else: side = -side; continue
        s.twig(q, 0.0034, 0.0011, lin(BARK), z); clusters(s, q, qa, step, R, looks, **kw)
        for j in range(int(r.integers(1, 3))):
            x2, y2, b2 = along(q, qa, r.uniform(0.25, 0.85)); g, ga = curve(x2, y2, b2 + (1 if r.random() < 0.5 else -1) * math.radians(r.uniform(30, 60)), l * r.uniform(0.25, 0.45), r.uniform(-0.3, 0.3), wobble=0.3, r=r)
            if inside(g): s.twig(g, 0.0018, 0.0009, lin(BARK), z - 0.05); clusters(s, g, ga, step, R, looks, **kw)
        side = -side

def sakura(s): branch(s, (WHITE, PINK), buds=0.07, leaf=0.012)
def sakura_weep(s):
    """hanging strands, thin as threads and all of them plumb: the foot of the picture is the top of the strand"""
    r = s.r; m = int(r.integers(11, 14))
    for i in range(m):
        at = (i + 0.5 + r.uniform(-0.3, 0.3)) / m * 2 - 1; l = r.uniform(0.50, 0.95) * (1 - 0.18 * abs(at)); z = r.uniform(0.25, 0.65); x0 = 0.5 + 0.30 * at
        for _ in range(9):
            p, a = curve(x0, 0.018, math.pi / 2 - at * r.uniform(0.10, 0.34), l, at * r.uniform(0.05, 0.40), wobble=0.12, r=r)
            if inside(p): break
            l *= 0.93
        s.twig(p, 0.0022, 0.0008, lin((112, 92, 62)), z); t = r.uniform(0.0, 0.05) # flowers sit in bunches with bare thread between them, fewer and still in bud towards the end
        while t < 0.98:
            e = min(0.99, t + r.uniform(0.10, 0.26)); k0, k1 = int(t * (len(p) - 1)), max(int(t * (len(p) - 1)) + 2, int(e * (len(p) - 1)) + 1); q, qa = p[k0:k1], a[k0:k1]
            if len(q) > 1: clusters(s, q, qa, 0.030, 0.0185 * (1.05 - 0.30 * t), (WEEP, PINK), t0=0.0, many=(2, 5) if t < 0.6 else (1, 3), reach=0.017 * (1.1 - 0.5 * t), down=0.008, buds=0.10 + 0.45 * t * t)
            t = e + r.uniform(0.01, 0.05)

# ---- what is not blossom
LANCE = ovate(0.085, 0.30, 1.15); GREEN = [((150, 170, 72), 0.40), ((118, 148, 58), 0.30), ((178, 186, 96), 0.16), ((196, 178, 98), 0.14)]; BROAD = ovate(0.115, 0.34, 1.3)
def bamboo(s):
    """sprays of narrow leaves in fives, hanging from hair-thin twigs"""
    r = s.r; p, a = curve(0.5, 0.018, math.pi / 2 + r.uniform(-0.1, 0.1), 0.86, r.uniform(-0.3, 0.3), wobble=0.15, r=r); s.twig(p, 0.0034, 0.0012, lin((150, 150, 80)), 0.4); side = 1; stems = [(p, a)]
    for i in range(13):
        x, y, b = along(p, a, 0.08 + 0.86 * (i + 0.5 * r.random()) / 13); l = 0.36 * (1.1 - 0.6 * i / 13) * r.uniform(0.7, 1.1)
        for _ in range(6):
            q, qa = curve(x, y, b + side * math.radians(r.uniform(34, 62)), l, -side * r.uniform(0, 0.6), wobble=0.2, r=r)
            if inside(q): break
            l *= 0.82
        else: side = -side; continue
        s.twig(q, 0.0018, 0.0008, lin((150, 150, 80)), 0.35); stems.append((q, qa)); side = -side
    for q, qa in stems:
        total = sum(math.dist(q[k], q[k + 1]) for k in range(len(q) - 1)); n = max(2, int(total / 0.050)); own = pick(r, GREEN)
        for k in range(n + 1):
            x, y, b = along(q, qa, 0.12 + 0.88 * k / n); z = float(np.clip(r.beta(1.6, 1.3), 0.05, 1))
            for j in range(int(r.integers(3, 6))): s.leaf(x, y, b + r.normal(0, 0.62), 0.150 * r.uniform(0.62, 1.15), LANCE, (own * 0.6 + pick(r, GREEN) * 0.4) * r.uniform(0.80, 1.15), float(np.clip(z + r.normal(0, 0.15), 0, 1)), fore=r.uniform(0.45, 1), tilt=(r.normal(0, 0.3), r.normal(0, 0.3)), fold=0.25, bend=r.uniform(-0.3, 0.3), veins=2, rib=0.25, through=0.75, rough=0.50)
def sasa(s):
    """dwarf bamboo after winter: broad dark leaves, each with a straw-coloured hem"""
    r = s.r; dark = [((74, 104, 48), 0.5), ((92, 122, 56), 0.35), ((58, 86, 42), 0.15)]
    for i in range(6):
        lean = 0.62 * ((i + 0.5) / 6 * 2 - 1) + r.normal(0, 0.05); l = r.uniform(0.50, 0.80)
        for _ in range(8):
            p, a = curve(0.5 + 0.05 * lean, 0.018, math.pi / 2 - lean, l, -lean * r.uniform(0, 0.4), wobble=0.12, r=r)
            if inside(p): break
            l *= 0.88
        s.twig(p, 0.0034, 0.0020, lin((140, 132, 72)), 0.3); x, y, b = along(p, a, 1.0); own = pick(r, dark)
        for j in range(7):
            t = 1.0 if j < 4 else r.uniform(0.35, 0.9); x, y, b = along(p, a, t); c = b + (r.normal(0, 0.75) if j else 0.0); L = 0.30 * r.uniform(0.65, 1.1); z = float(r.uniform(0.15, 1)); f = r.uniform(0.6, 1); tl = (r.normal(0, 0.28), r.normal(0.1, 0.28)); bd = r.uniform(-0.25, 0.25); col = own * r.uniform(0.85, 1.2)
            s.leaf(x, y, c, L, BROAD, lin((206, 194, 140)), z, fore=f, tilt=tl, fold=0.2, bend=bd, veins=3, rib=0.0, through=0.6, rough=0.55); s.leaf(x + math.cos(c) * L * 0.03, y + math.sin(c) * L * 0.03, c, L * 0.93, ovate(0.092, 0.34, 1.3), col, z + 0.001, fore=f, tilt=tl, fold=0.2, bend=bd, veins=3, rib=0.35, through=0.55, rough=0.46)
def nanohana(s):
    """rape in flower: a yellow head on every stalk"""
    r = s.r; m = int(r.integers(6, 9)); gold = [((255, 226, 40), 0.7), ((246, 204, 20), 0.3)]
    for i in range(m):
        lean = 0.55 * ((i + 0.5) / m * 2 - 1) + r.normal(0, 0.05); l = r.uniform(0.62, 0.90)
        for _ in range(8):
            p, a = curve(0.5 + 0.10 * lean, 0.018, math.pi / 2 - lean, l, lean * r.uniform(0, 0.6), wobble=0.12, r=r)
            if inside(p): break
            l *= 0.9
        s.twig(p, 0.0050, 0.0026, lin((150, 172, 92)), 0.35)
        for j in range(5): x, y, b = along(p, a, r.uniform(0.12, 0.66)); s.leaf(x, y, b + (1 if j % 2 else -1) * r.uniform(0.5, 1.0), 0.17 * r.uniform(0.6, 1.1), ovate(0.17, 0.6, 1.5), lin((122, 158, 82)) * r.uniform(0.8, 1.15), r.uniform(0.1, 0.8), fore=r.uniform(0.5, 1), tilt=(r.normal(0, 0.3), r.normal(0, 0.3)), teeth=(0.12, 7), bend=r.uniform(-0.3, 0.3))
        for k in range(46):
            x, y, b = along(p, a, 1 - 0.24 * r.random() ** 1.5); d = 0.050 * math.sqrt(r.random()); o = r.uniform(0, 6.283); fx, fy = x + math.cos(o) * d, y + math.sin(o) * d * 0.9; z = r.uniform(0.35, 1); own = pick(r, gold); turn = r.uniform(0, 6.283)
            for w in range(4): s.leaf(fx, fy, turn + w * math.pi / 2, 0.019 * r.uniform(0.85, 1.15), ovate(0.42, 0.62, 2.4), own * r.uniform(0.9, 1.08), z, tilt=(math.cos(o) * 0.35, math.sin(o) * 0.35), fold=0.1, veins=1, rib=0.0, through=0.75)
def azalea(s):
    """clipped evergreen: tea and azalea, small leathery leaves with the bright new ones on top"""
    from leaves import shrub
    shrub(s, [((66, 92, 40), 0.40), ((88, 118, 48), 0.28), ((132, 160, 60), 0.22), ((50, 72, 34), 0.10)], 0.062, ovate(0.20, 0.45, 1.5), 0.020, stems=(8, 11), fan=52, height=(0.62, 0.93), bark=(94, 76, 52), forks=(2, 5), veins=5, through=0.45, rough=0.42, petiole=0.05)
SHEETS = dict(sakura=sakura, sakura_weep=sakura_weep, bamboo=bamboo, sasa=sasa, nanohana=nanohana, azalea=azalea)
# the game darkens and tints all leaves alike (0.80, 0.74, 0.86); blossom gets that back here
GAIN = dict(sakura=(1.10, 1.02, 0.98), sakura_weep=(1.10, 0.98, 0.98), bamboo=(1.0, 1.10, 0.86), sasa=(1.0, 1.10, 0.86), nanohana=(1.15, 1.18, 0.9), azalea=(0.95, 1.08, 0.80))
SMALL = ('sasa', 'nanohana', 'azalea') # seen from the car, never from under the crown

def main():
    args = sys.argv[1:]; look = None
    if '--look' in args: i = args.index('--look'); look = args[i + 1]; del args[i:i + 2]
    for name in args or SHEETS:
        S = CELL * 2; A, C, M, T = np.zeros((S, S), np.float32), np.zeros((S, S, 3), np.float32), np.zeros((S, S, 2), np.float32), np.zeros((S, S, 3), np.float32); n = 0
        for q in range(4):
            s = Tree(zlib.crc32(f'{name}{q}'.encode())); SHEETS[name](s); n += sum(t[1] == 'flower' for t in s.todo); s.paint(); at = (slice((q >> 1) * CELL, ((q >> 1) + 1) * CELL), slice((q & 1) * CELL, ((q & 1) + 1) * CELL)); A[at], C[at], M[at], T[at] = s.out()
        C *= np.array(GAIN[name], np.float32); z = np.sqrt(np.maximum(0.05, 1 - np.clip((M ** 2).sum(-1), 0, 0.95))); normal = np.dstack([M, z]); normal /= np.linalg.norm(normal, axis=-1, keepdims=True); b8 = lambda x: np.clip(x * 255 + 0.5, 0, 255).astype(np.uint8); half = lambda x: cv2.resize(x, (x.shape[0] // 2, x.shape[0] // 2), interpolation=cv2.INTER_AREA)
        base = f'assets/plants/tex/{name}'; png = f'{look or "cache"}/{name}.png'; rgba = np.dstack([b8(np.clip(C, 0, 1) ** (1 / 2.2))[..., ::-1], b8(A)]); rgba = half(rgba) if name in SMALL else rgba; normal = half(normal) if name in SMALL else normal; cv2.imwrite(png, rgba); subprocess.run(['magick', png, '-quality', '80', '-define', 'webp:exact=true', '-define', 'webp:alpha-quality=88', '-define', 'webp:method=6', base + '_col.webp'], check=True)
        cv2.imwrite(base + '_nrm.jpg', b8(half(normal) * 0.5 + 0.5)[..., ::-1], FULL); cv2.imwrite(base + '_mat.jpg', cv2.resize(b8(T), (CELL // 2, CELL // 2), interpolation=cv2.INTER_AREA)[..., ::-1], FULL)
        mean = (C * A[..., None]).sum((0, 1)) / A.sum(); print(f'{name:14s} {n:5d} flowers, cover {A.mean():.2f}, mean colour {np.round(mean, 3).tolist()}, {sum(Path(base + e).stat().st_size for e in ("_col.webp", "_nrm.jpg", "_mat.jpg")) // 1024} KB', flush=True)
if __name__ == '__main__': main()
