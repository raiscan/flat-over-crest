"""Surface patterns for both cabins, by numpy (Blender's python has it, the system one does not).
   blender -b --python art/cockpit/patterns.py     writes art/cockpit/pat/<name>-<w>x<h>.raw (8 bit grey); textures.py reads them
Everything repeats sideways (u), the strips do not repeat upwards."""
import os, math
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); W = 1024
rng = np.random.default_rng(5)


def save(name, a):
    a = np.clip(a, 0, 1); (a * 255 + .5).astype(np.uint8).tofile(HERE + '/pat/%s-%dx%d.raw' % (name, a.shape[1], a.shape[0])); print(name, a.shape)


def noise(h, w, cell, octaves=4, gain=.5, cx=None):
    """smooth value noise, periodic sideways"""
    out = np.zeros((h, w)); amp = 1; tot = 0
    for o in range(octaves):
        c = max(1.0, cell / 2 ** o); cxx = max(1.0, (cx or cell) / 2 ** o)
        nx = max(1, int(round(w / cxx))); ny = int(h / c) + 3
        g = rng.random((ny, nx)); y = np.arange(h) / c; x = np.arange(w) * nx / w
        yi = y.astype(int); xi = x.astype(int); fy = (y - yi)[:, None]; fx = (x - xi)[None]
        fy = fy * fy * (3 - 2 * fy); fx = fx * fx * (3 - 2 * fx); x1 = (xi + 1) % nx; xi %= nx
        a = g[yi][:, xi] * (1 - fx) + g[yi][:, x1] * fx; b = g[yi + 1][:, xi] * (1 - fx) + g[yi + 1][:, x1] * fx
        out += amp * (a * (1 - fy) + b * fy); tot += amp; amp *= gain
    return out / tot


def cells(h, w, size):
    """distance to the border between cells (0 on the crease): leather grain"""
    nx = int(round(w / size)); ny = int(h / size) + 3; px = rng.random((ny, nx)); py = rng.random((ny, nx))
    Y, X = np.mgrid[0:h, 0:w].astype(float); gx = X * nx / w; gy = Y / size; ix = gx.astype(int); iy = gy.astype(int)
    f1 = np.full((h, w), 9.0); f2 = f1.copy()
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            cx = (ix + dx) % nx; cy = np.clip(iy + dy + 1, 0, ny - 1)
            d = np.hypot(ix + dx + .15 + .7 * px[cy, cx] - gx, iy + dy + .15 + .7 * py[cy, cx] - gy)
            f2 = np.where(d < f1, f1, np.minimum(f2, d)); f1 = np.minimum(f1, d)
    return f2 - f1


def leather(h):
    g = np.clip(cells(h, W, 9) / .42, 0, 1) ** .6; fine = np.clip(cells(h, W, 4.4) / .4, 0, 1)
    fold = noise(h, W, 60, 3); crease = 1 - np.clip(np.abs(noise(h, W, 90, 4) - .5) / .018, 0, 1)
    return g * .62 + fine * .18 + fold * .2 - crease * .22


save('leather', leather(384))
save('patina', noise(384, W, 130, 5, .55))
s = noise(224, W, 40, 5, .62) * .6 + noise(224, W, 5, 2, .6) * .4; save('suede', (s - s.min()) / (s.max() - s.min()))
# walnut: long fibres, darker veins
y = np.arange(96)[:, None] / 96.; warp = noise(96, W, 48, 3, .5, 256) * 1.6
v = .5 + .5 * np.sin((y * 5 + warp * 2.2) * 6.283); v = v * .55 + noise(96, W, 3, 2, .6, 170) * .45; save('wood', v)
# engine turning: overlapping spots, each brushed in rings; a later spot lies over the earlier ones
P = 1024 / 22.; Rr = P * .66; h = 512; Y, X = np.mgrid[0:h, 0:W].astype(float)
height = np.full((h, W), .5); shade = np.full((h, W), .5); rough = np.full((h, W), .5)
rows = int(h / P) + 3
for j in range(rows):
    for i in range(-1, 24):
        cx = (i + .5 * (j % 2)) * P; cy = (j - .5) * P
        for wrap in (0,):
            x0, x1 = int(max(0, cx - Rr)), int(min(W, cx + Rr + 1)); y0, y1 = int(max(0, cy - Rr)), int(min(h, cy + Rr + 1))
            if x1 <= x0 or y1 <= y0: continue
            dx = X[y0:y1, x0:x1] - cx; dy = Y[y0:y1, x0:x1] - cy; r = np.hypot(dx, dy); a = np.arctan2(dy, dx); m = r < Rr
            ph = ((i % 22) * 7.13 + j * 3.7) % 6.283; ring = .5 + .5 * np.sin(r * 2 * math.pi / 4.2 + ph) * np.clip(r / 3, 0, 1)
            fan = .5 + .5 * np.cos(2 * (a - .9)); edge = np.clip((Rr - r) / 2.0, 0, 1)
            sh = .30 + .50 * fan ** 1.5 + .12 * ring - .22 * (1 - edge)
            height[y0:y1, x0:x1] = np.where(m, .25 + .35 * ring + .3 * (r / Rr), height[y0:y1, x0:x1]); shade[y0:y1, x0:x1] = np.where(m, sh, shade[y0:y1, x0:x1])
save('turn_h', height); save('turn_s', shade)
b = noise(256, W, 1.0, 1, .5, 340) * .6 + noise(256, W, 2.2, 1, .5, 512) * .4; save('brush', b)
