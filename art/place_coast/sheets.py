"""
Paints the foliage sheets that only the coast has, with the brush of art/plants/leaves.py.

    cache/ground/venv/bin/python art/place_coast/sheets.py [thorn gorse shore] [--look folder]

thorn: hawthorn, small lobed leaves on grey crooked twigs, the last of its blossom. gorse: dark green needles, yellow all over.
shore: four different things on one sheet, in this order: heads of thrift, its cushion of thin leaves, a foxglove, daisies of the sea.
"""
import math, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'plants'))
import leaves as L
from leaves import along, curve, inside, lin, ovate, pick

THORN = [((74, 100, 42), 0.40), ((92, 118, 52), 0.28), ((58, 80, 36), 0.22), ((128, 134, 66), 0.10)]
LOBED = ovate(0.42, 0.55, 1.3)
def blossom(s, x, y, z, size=0.030): # a flat bunch of small white flowers with a trace of pink
    r = s.r
    for _ in range(int(r.integers(5, 10))):
        a, d = r.uniform(0, 2 * math.pi), size * math.sqrt(r.random()); hx, hy = x + math.cos(a) * d, y + math.sin(a) * d * 0.7; white = lin((236, 230, 222)) * r.uniform(0.78, 1.05); turn = r.uniform(0, 1.2)
        for k in range(5): s.leaf(hx, hy, turn + k * 2 * math.pi / 5, 0.0105 * r.uniform(0.85, 1.15), ovate(0.46, 0.6, 2.4), white, z + 0.02, tilt=(r.normal(0, 0.2), r.normal(0.1, 0.2)), fold=0.05, veins=1, rib=0.0, through=0.6)
        s.leaf(hx - 0.0025, hy, 0.0, 0.005, ovate(0.5, 0.5, 2), lin((176, 150, 88)), z + 0.03, fold=0.0, veins=1, rib=0.0, through=0.1)
def thorn(s):
    r = s.r; L.tree(s, THORN, 0.047, LOBED, 0.021, n=(15, 19), reach=0.40, bark=(122, 116, 104), shoots=(3, 6), angle=(28, 74), droop=0.9, r0=0.0062, teeth=(0.34, 5), veins=4, rib=0.16, through=0.45, rough=0.46, petiole=0.22, fore=(0.55, 1.0))
    for _ in range(int(r.integers(2, 7))): blossom(s, r.uniform(0.2, 0.8), r.uniform(0.3, 0.88), r.uniform(0.6, 0.95))

GORSE = [((66, 84, 42), 0.46), ((84, 100, 50), 0.30), ((50, 66, 36), 0.18), ((126, 118, 68), 0.06)]
YELLOW = [((238, 188, 26), 0.52), ((248, 208, 52), 0.30), ((222, 160, 20), 0.18)]
def gorse(s):
    r = s.r; needle, petal, m = ovate(0.055, 0.25, 1.4), ovate(0.36, 0.55, 2.4), int(r.integers(9, 13))
    for i in range(m):
        lean = math.radians(36) * ((i + 0.5) / m * 2 - 1) + r.normal(0, 0.06); l = r.uniform(0.62, 0.95) * (1 - 0.25 * abs(lean)); z = r.uniform(0.2, 0.8); p, a = curve(0.5 + 0.05 * lean, 0.018, math.pi / 2 - lean, l, lean * r.uniform(-0.3, 0.6), wobble=0.3, r=r)
        if not inside(p): continue
        s.twig(p, 0.0050, 0.0018, lin((92, 88, 56)), z); shoots = [(p, a, 0.42)]
        for _ in range(int(r.integers(4, 8))):
            x, y, b = along(p, a, r.uniform(0.25, 0.85)); q, qa = curve(x, y, b + (1 if r.random() < 0.5 else -1) * math.radians(r.uniform(20, 46)), l * r.uniform(0.18, 0.40), r.uniform(-0.2, 0.2), wobble=0.3, r=r)
            if inside(q): s.twig(q, 0.0026, 0.0012, lin((86, 92, 50)), z); shoots.append((q, qa, r.uniform(0.15, 0.6)))
        for q, qa, bloom in shoots:
            total = sum(math.dist(q[k], q[k + 1]) for k in range(len(q) - 1)); n = int(total / 0.0065); own = pick(r, GORSE)
            for k in range(n):
                t = (k + r.random()) / n; x, y, b = along(q, qa, t); side = 1 if k % 2 else -1; zz = min(1.0, max(0.0, z + r.normal(0, 0.25)))
                s.leaf(x, y, b + side * math.radians(r.uniform(28, 74)), 0.040 * r.uniform(0.6, 1.2), needle, (own * 0.6 + pick(r, GORSE) * 0.4) * r.uniform(0.8, 1.2), zz, tilt=(r.normal(0, 0.3), r.normal(0, 0.3)), fold=0.5, veins=1, rib=0.1, through=0.3, rough=0.44)
                if t > bloom and r.random() < 0.55:
                    c = pick(r, YELLOW) * r.uniform(0.85, 1.1)
                    for turn in (-0.5, 0.1, 0.6): s.leaf(x, y, b + side * math.radians(48) + turn, 0.027 * r.uniform(0.75, 1.15), petal, c, min(1.0, zz + 0.2), tilt=(r.normal(0, 0.35), r.normal(0.1, 0.3)), fold=0.35, veins=1, rib=0.05, through=0.55)

BLADE = ovate(0.020, 0.30, 2.0)
def heads(s): # thrift: a ball of papery pink flowers on a bare stalk
    r = s.r; m = int(r.integers(8, 11))
    for i in range(m):
        lean = math.radians(27) * ((i + 0.5) / m * 2 - 1) + r.normal(0, 0.05); l = r.uniform(0.52, 0.88); z = r.uniform(0.45, 0.9); p, a = curve(0.5 + 0.10 * lean, 0.018, math.pi / 2 - lean, l, lean * r.uniform(-0.4, 0.8), wobble=0.12, r=r)
        if not inside(p) or not 0.09 < p[-1][0] < 0.91 or p[-1][1] > 0.90: continue
        s.twig(p, 0.0036, 0.0028, lin((122, 128, 82)), z); x, y, b = along(p, a, 1.0); own = lin((222, 126, 168)) * r.uniform(0.72, 1.08) if r.random() < 0.8 else lin((236, 180, 200)) * r.uniform(0.8, 1.0); R = r.uniform(0.046, 0.062)
        for _ in range(9): s.leaf(x + r.normal(0, 0.006), y - 0.004, b + math.pi + r.uniform(-1.0, 1.0), 0.026, ovate(0.3, 0.4, 1.8), lin((150, 112, 84)), z, fold=0.2, veins=2, through=0.3)
        for k in range(95): # flowers all over the ball, those below and behind darker
            f, d = r.uniform(0, 2 * math.pi), R * math.sqrt(r.random()); hx, hy = x + math.cos(f) * d, y + 0.012 + math.sin(f) * d * 0.80; up = 0.5 + 0.5 * math.sin(f) * d / R; nx, ny = math.cos(f) * d / R, math.sin(f) * d / R
            for q in range(3): s.leaf(hx, hy, f + (q - 1) * 0.8 + r.normal(0, 0.3), 0.018 * r.uniform(0.8, 1.2), ovate(0.42, 0.62, 2.6), own * (0.66 + 0.42 * up) * r.uniform(0.85, 1.12), min(1.0, z + 0.05 + 0.08 * (1 - d / R) + 0.04 * r.random()), tilt=(0.7 * nx, 0.6 * ny + 0.1), fold=0.1, veins=2, rib=0.06, through=0.6)
def cushion(s): # its leaves: like short fine grass from one point, so close that no ground is seen
    r = s.r; greens = [((96, 116, 60), 0.4), ((78, 100, 50), 0.3), ((124, 136, 76), 0.2), ((150, 128, 92), 0.1)]
    for _ in range(230):
        lean = r.normal(0, 0.62); foot = 0.5 + float(L.np.clip(r.normal(0, 0.10), -0.24, 0.24)); s.leaf(foot, 0.022, math.pi / 2 - lean, r.uniform(0.38, 0.86) * (1 - 0.32 * abs(lean) / 1.2), BLADE, pick(r, greens) * r.uniform(0.75, 1.15), float(r.random()), bend=r.uniform(-0.25, 0.25), tilt=(r.normal(0, 0.3), r.normal(0, 0.3)), fold=0.3, veins=1, rib=0.14, through=0.5)
def foxglove(s): # one tall stalk, bells hanging to one side, buds at the tip, broad leaves at the foot
    r = s.r; p, a = curve(0.5, 0.018, math.pi / 2 + r.uniform(-0.05, 0.05), 0.93, r.uniform(-0.10, 0.10), wobble=0.06, r=r); s.twig(p, 0.0070, 0.0026, lin((112, 128, 70)), 0.4); pink = lin((198, 92, 156)); green = [((88, 112, 54), 0.6), ((112, 130, 66), 0.4)]
    for i in range(11): f = (i + r.random()) / 11 * 2 - 1; s.leaf(0.5, 0.03 + 0.10 * r.random(), math.pi / 2 - f * 1.25, r.uniform(0.18, 0.34), ovate(0.20, 0.45, 1.5), pick(r, green) * r.uniform(0.8, 1.1), r.uniform(0.1, 0.7), teeth=(0.05, 16), veins=8, rib=0.22, through=0.45)
    for i in range(46):
        t = 0.36 + 0.60 * i / 46; x, y, b = along(p, a, t); side = 1 if i % 2 else -1; open_ = 1 - max(0.0, (t - 0.62) / 0.34); l = 0.030 + 0.056 * open_; droop = -math.pi / 2 + side * r.uniform(0.35, 1.05); c = (pink * open_ + lin((150, 162, 92)) * (1 - open_)) * r.uniform(0.85, 1.12); z = r.uniform(0.5, 0.95)
        s.leaf(x, y, droop, l, lambda u: 0.13 + 0.20 * L.smooth(0.0, 0.85, u), c, z, tilt=(side * 0.3, 0.1), fold=0.55, veins=2, rib=0.10, through=0.6)
        if open_ > 0.35: s.leaf(x + math.cos(droop) * l * 0.82, y + math.sin(droop) * l * 0.82, droop, l * 0.30, ovate(0.85, 0.5, 2.0), lin((238, 206, 222)) * r.uniform(0.8, 1.0), z + 0.01, fold=0.1, veins=1, through=0.5)
def daisies(s): # white rays round a yellow middle, above fleshy leaves
    r = s.r; m = int(r.integers(9, 13))
    for _ in range(46): s.leaf(0.5 + r.normal(0, 0.09), 0.022, math.pi / 2 + r.normal(0, 0.60), r.uniform(0.16, 0.40), ovate(0.085, 0.62, 2.0), lin((92, 114, 52)) * r.uniform(0.75, 1.15), r.uniform(0, 0.6), bend=r.uniform(-0.2, 0.2), fold=0.3, veins=3, rib=0.18, through=0.45)
    for i in range(m):
        lean = math.radians(30) * ((i + 0.5) / m * 2 - 1) + r.normal(0, 0.05); z = r.uniform(0.5, 0.9); p, a = curve(0.5 + 0.10 * lean, 0.018, math.pi / 2 - lean, r.uniform(0.45, 0.86), lean * r.uniform(-0.2, 0.7), wobble=0.12, r=r)
        if not inside(p) or not 0.08 < p[-1][0] < 0.92 or p[-1][1] > 0.91: continue
        s.twig(p, 0.0032, 0.0020, lin((104, 122, 62)), z); x, y, b = along(p, a, 1.0); flat = r.uniform(0.45, 1.0); n = 19; turn = r.random()
        for k in range(n): f = 2 * math.pi * (k + turn) / n; s.leaf(x + math.cos(f) * 0.010, y + math.sin(f) * 0.010 * flat, math.atan2(math.sin(f) * flat, math.cos(f)), 0.050 * math.hypot(math.cos(f), math.sin(f) * flat) * r.uniform(0.9, 1.08), ovate(0.16, 0.66, 2.8), lin((238, 236, 226)) * r.uniform(0.82, 1.05), z + 0.02, tilt=(math.cos(f) * 0.25, math.sin(f) * 0.25), fold=0.08, veins=1, rib=0.0, through=0.55)
        for k in range(34): f, d = r.uniform(0, 2 * math.pi), 0.0165 * math.sqrt(r.random()); s.leaf(x + math.cos(f) * d, y + math.sin(f) * d * flat, f, 0.0060, ovate(0.45, 0.5, 2), lin((230, 176, 34)) * r.uniform(0.7, 1.1), z + 0.04, fold=0.2, veins=1, rib=0.0, through=0.1)
SHORE = iter((heads, cushion, foxglove, daisies)) # one of each, in the order in which main() asks

def smaller(name): # bushes and flowers of knee height do not need the pictures of a tree: half the size; of the thorn only the directions
    cv2, np = L.cv2, L.np; base = f'assets/plants/tex/{name}'; half = lambda x: cv2.resize(x, None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA)
    nrm = cv2.imread(base + '_nrm.jpg')
    if nrm.shape[0] == 2048: cv2.imwrite(base + '_nrm.jpg', half(nrm), L.FULL)
    if name == 'thorn': return
    full = cv2.imread(f'cache/plants/{name}.png', cv2.IMREAD_UNCHANGED).astype(np.float32); a = half(full[..., 3:]).reshape(1024, 1024, 1); col = half(full[..., :3])
    small = f'cache/plants/{name}_small.png'; cv2.imwrite(small, np.clip(np.dstack([col, np.clip((a - 127.5) * 1.35 + 127.5, 0, 255)]) + 0.5, 0, 255).astype(np.uint8))
    L.subprocess.run(['magick', small, '-quality', '86', '-define', 'webp:exact=true', '-define', 'webp:alpha-quality=90', '-define', 'webp:method=6', base + '_col.webp'], check=True)
    mat = cv2.imread(base + '_mat.jpg')
    if mat.shape[0] == 1024: cv2.imwrite(base + '_mat.jpg', half(mat), L.FULL)

if __name__ == '__main__':
    names = [q for q in sys.argv[1:] if q in ('thorn', 'gorse', 'shore')] or ['thorn', 'gorse', 'shore']
    if 'small' not in sys.argv: # `small`: only make the finished sheets smaller again
        sys.argv[1:] = names
        L.SHEETS = dict(thorn=thorn, gorse=gorse, shore=lambda s: next(SHORE)(s)); L.GAIN = dict(thorn=0.74, gorse=0.78, shore=0.80)
        L.main()
    for q in names: smaller(q)
