"""The ground of the plains. Four layers from CC0 scans, two painted here blade by blade (straw as seen from above).
Run from the root of the checkout: python art/place_savanna/ground.py [name ...] [--sheet <file>]"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'ground'))
import cv2
import numpy as np
import build_maps as bm

cv2.setNumThreads(1)
# name: source, size of colour and bumps, size of roughness, mean albedo, colour trim, mean roughness, depth of the bumps in metres
SCANS = {
    'track_ochre': ('gravelly_sand', 2048, 512, .200, (1.10, .98, .92), .82, .020),
    'track_ochre_loose': ('dry_ground_rocks', 1024, 512, .205, (1.06, .99, .95), .86, .035),
    'clay_cracked': ('mud_cracked_dry_03', 1024, 512, .245, (.98, 1.0, 1.02), .88, .040),
    'granite_plain': ('rock_2', 1024, 512, .215, (1.03, .99, .98), .80, .080),
}
PAINTED = {'straw_lying': 2.4, 'straw_tussock': 3.6}   # metres across


def write(name, col, normal, height, rough, ao, ra_size, metres, depth, source, q=(60, 60, 54)):
    col = np.clip(col, 0, 1)
    paths = {k: f'{name}_{k}.{e}' for k, e in (('col', 'webp'), ('nrh', 'jpg'), ('ra', 'jpg'))}
    ra = np.dstack([rough, ao, np.zeros_like(ao)])
    if ra.shape[0] != ra_size:
        ra = cv2.resize(ra, (ra_size, ra_size), interpolation=cv2.INTER_AREA)
    bm.save(bm.GROUND / paths['col'], bm.bytes8(bm.encode_srgb(col)), quality=q[0], method=4)
    bm.save(bm.GROUND / paths['nrh'], bm.bytes8(np.dstack([normal, height])), quality=q[1], subsampling=0)
    bm.save(bm.GROUND / paths['ra'], bm.bytes8(ra), quality=q[2], subsampling=0, keep_rgb=True, optimize=True)
    mean = bm.decode_srgb(bm.read(bm.GROUND / paths['col']).astype(np.float32) / 255).mean(axis=(0, 1))
    y = float(mean @ bm.LUMA)
    print(name, 'albedo', mean.round(3), 'KB', sum((bm.GROUND / p).stat().st_size for p in paths.values()) // 1024, flush=True)
    bm.update_manifest(bm.GROUND / 'ground.json', {name: {
        'textures': paths, 'resolution': col.shape[0], 'sizeMeters': metres, 'heightMeters': depth, 'averageAlbedo': round(y, 5),
        'averageAlbedoRgb': mean.round(5).astype(float).tolist(), 'averageRoughness': round(float(rough.mean()), 5), 'places': ['savanna'], 'source': source}})


def scan(name):
    source, size, ra_size, target, trim, rough_mean, depth = SCANS[name]
    folder = bm.ROOT / source
    col = bm.decode_srgb(bm.read_map(folder, 'col', size, True)).astype(np.float32)
    normal = bm.read_map(folder, 'normal', size, True)[..., :2]
    height, rough, ao = (bm.read_map(folder, k, size) for k in ('height', 'rough', 'ao'))
    bright = col @ bm.LUMA
    small = cv2.resize(bright, (64, 64), interpolation=cv2.INTER_AREA)
    low = cv2.resize(bm.wrapped_blur(small, 20, 5), (size, size), interpolation=cv2.INTER_CUBIC)
    col *= (np.maximum(low.mean(), 1e-4) / np.maximum(low, 1e-4))[..., None] ** (.25 if name == 'granite_plain' else .6)
    col *= np.array(trim, np.float32)
    if name == 'granite_plain':   # scan is sandstone yellow: granite is greyer, a breath of pink left
        col = col * .42 + (col @ bm.LUMA)[..., None] * .58 * np.array([1.06, .99, .92], np.float32)
    for _ in range(3):
        col = np.minimum(1, col * (target / (col @ bm.LUMA).mean()))
    lo, hi = np.quantile(height, [.004, .996])
    height = np.clip((height - lo) / max(hi - lo, 1e-6), 0, 1)
    rough = np.clip((rough - rough.mean()) * .7 + rough_mean, .05, .98) if rough is not None else np.full_like(height, rough_mean)
    ao = np.clip(.88 + (height - .5) * .24, .6, 1) if ao is None else ao
    if name == 'track_ochre_loose':
        ao = .58 + .42 * ao   # as captured, every clod sat in a black hole and the edge of the road looked like mud
    dims = bm.CATALOG[source]['dimensions']
    write(name, col, normal, height, cv2.GaussianBlur(rough, (0, 0), size / 720), cv2.GaussianBlur(ao, (0, 0), size / 1300), ra_size, [round(d / 1000, 3) for d in dims[:2]], depth, source)


STRAW = np.array([[222, 188, 116], [206, 167, 92], [186, 146, 76], [236, 212, 152], [170, 134, 82], [198, 176, 128], [150, 118, 74]], np.float32) / 255


class Sheet:
    """A square of ground that repeats; blades are laid on it from the lowest to the highest."""
    def __init__(self, size, metres, rng):
        self.n, self.m, self.rng = size, metres, rng
        self.col = np.zeros((size, size, 3), np.float32)
        self.h = np.zeros((size, size), np.float32)

    def blade(self, x, y, angle, length, width, bend, color, low, high):
        k = self.n / self.m
        t = np.linspace(0, 1, 7)
        a = angle + bend * t
        step = length / 6 * k
        px = x * k + np.concatenate([[0], np.cumsum(np.cos(a[:-1]) * step)])
        py = y * k + np.concatenate([[0], np.cumsum(np.sin(a[:-1]) * step)])
        wide = max(1, int(round(width * k)))
        for ox in (-self.n, 0, self.n):
            if px.max() + ox < -wide or px.min() + ox > self.n + wide:
                continue
            for oy in (-self.n, 0, self.n):
                if py.max() + oy < -wide or py.min() + oy > self.n + wide:
                    continue
                pts = np.stack([px + ox, py + oy], 1)
                for i in range(6):
                    f = i / 5
                    p, q = tuple(int(v) for v in np.round(pts[i])), tuple(int(v) for v in np.round(pts[i + 1]))
                    w = max(1, int(round(wide * (1 - .6 * f))))
                    shade = .82 + .30 * f
                    cv2.line(self.col, p, q, tuple(float(c * shade) for c in color), w)
                    cv2.line(self.h, p, q, float(low + (high - low) * (1 - (1 - f) ** 2)), w)

    def done(self, name, relief, target, tint=(1, 1, 1)):
        size = self.n // 2
        h = self.h
        pad = 48
        wrap = np.pad(h, pad, mode='wrap')
        broad = cv2.GaussianBlur(wrap, (0, 0), 11)[pad:-pad, pad:-pad]
        fine = cv2.GaussianBlur(wrap, (0, 0), 3)[pad:-pad, pad:-pad]
        ao = np.clip(1 - np.maximum(broad - h, 0) * 4 - np.maximum(fine - h, 0) * 4, .35, 1)
        half = lambda v: cv2.resize(v, (size, size), interpolation=cv2.INTER_AREA)
        col = half(bm.decode_srgb(self.col).astype(np.float32) * (.35 + .65 * ao)[..., None])
        ao, h = half(ao), half(h)
        soft = cv2.GaussianBlur(np.pad(h, 8, mode='wrap'), (0, 0), .8)[8:-8, 8:-8]
        s = relief * size / self.m
        gx = (np.roll(soft, -1, 1) - np.roll(soft, 1, 1)) / 2 * s
        gy = (np.roll(soft, -1, 0) - np.roll(soft, 1, 0)) / 2 * s
        nz = 1 / np.sqrt(1 + gx * gx + gy * gy)
        normal = np.dstack([-gx * nz, gy * nz]) * .5 + .5      # green up, as in the scans
        col *= np.array(tint, np.float32)
        for _ in range(3):
            col = np.minimum(1, col * (target / (col @ bm.LUMA).mean()))
        lo, hi = np.quantile(h, [.004, .996])
        h = np.clip((h - lo) / (hi - lo), 0, 1)
        write(name, col, normal, h, np.full_like(h, .84) - .10 * h, ao, 512, [self.m, self.m], relief, 'painted')


def soil(sheet, tone):
    rng, n = sheet.rng, sheet.n
    f = np.zeros((n, n), np.float32)
    for cells, amp in ((5, .5), (13, .4), (41, .3), (150, .25), (500, .25)):
        g = np.pad(rng.standard_normal((cells, cells)).astype(np.float32), ((1, 2), (1, 2)), mode='wrap')
        x = (np.arange(n, dtype=np.float32) + .5) / n * cells + 1
        f += amp * cv2.remap(g, *np.meshgrid(x, x), cv2.INTER_CUBIC)
    sheet.col[:] = np.array(tone, np.float32) * (1 + .13 * f)[..., None]
    sheet.h[:] = .02 + .012 * f


def lying():
    """Straw that has fallen over and lies in every direction, with a grain: the wind has a favourite side."""
    rng = np.random.default_rng(5)
    s = Sheet(2048, PAINTED['straw_lying'], rng)
    soil(s, (.50, .37, .22))
    count = 26000
    for i in range(count):
        f = i / count
        x, y = rng.random(2) * s.m
        a = rng.normal(.5, .75) + (np.pi if rng.random() < .35 else 0)
        c = STRAW[rng.integers(len(STRAW))] * (.62 + .42 * f) * rng.uniform(.9, 1.08)
        s.blade(x, y, a, rng.uniform(.06, .30), rng.uniform(.0018, .0042), rng.normal(0, .5), c, .05 + .55 * f, .18 + .75 * f)
    s.done('straw_lying', .035, .235)


def tussock():
    """Bunch grass from above: tufts that lean apart, dust and litter between them."""
    rng = np.random.default_rng(12)
    s = Sheet(2048, PAINTED['straw_tussock'], rng)
    soil(s, (.66, .47, .29))
    for i in range(2600):
        x, y = rng.random(2) * s.m
        s.blade(x, y, rng.uniform(0, 6.283), rng.uniform(.03, .14), rng.uniform(.0018, .0034), rng.normal(0, .5), STRAW[rng.integers(len(STRAW))] * rng.uniform(.6, .92), .03, .07)
    spots = []
    while len(spots) < 150:
        x, y, r = *(rng.random(2) * s.m), rng.uniform(.09, .24)
        if all(np.hypot((x - a + s.m / 2) % s.m - s.m / 2, (y - b + s.m / 2) % s.m - s.m / 2) > (r + q) * .62 for a, b, q in spots):
            spots.append((x, y, r))
    jobs = []
    for x, y, r in spots:
        tone, lean = rng.uniform(.80, 1.10), rng.uniform(0, 6.283)
        pick = rng.integers(len(STRAW), size=3)
        for i in range(int(420 * (r / .2) ** 1.5) + 70):
            f = rng.random()
            a = rng.uniform(0, 6.283)
            c = STRAW[pick[rng.integers(3)]] * tone * (.52 + .55 * f)
            q = r * .30 * rng.random()
            jobs.append((f, x + np.cos(a) * q, y + np.sin(a) * q, a + rng.normal(0, .45) + .45 * np.sin(lean - a), r * rng.uniform(.45, 1.30), rng.uniform(.0016, .0030), rng.normal(0, .75), c, .15 + .30 * f, .30 + .70 * f))
    for j in sorted(jobs, key=lambda j: j[0]):
        s.blade(*j[1:])
    s.done('straw_tussock', .11, .215)


def sheet(path, names):
    rows = []
    sun = np.array([-.62, .55, .42]); sun /= np.linalg.norm(sun)
    for n in names:
        c = bm.decode_srgb(bm.read(bm.GROUND / f'{n}_col.webp').astype(np.float32) / 255)
        size = 1024
        c = cv2.resize(c.astype(np.float32), (size, size), interpolation=cv2.INTER_AREA)
        nr = cv2.resize(bm.read(bm.GROUND / f'{n}_nrh.jpg'), (size, size), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
        ra = cv2.resize(bm.read(bm.GROUND / f'{n}_ra.jpg'), (size, size)).astype(np.float32) / 255
        nx, ny = nr[..., 0] * 2 - 1, nr[..., 1] * 2 - 1
        nz = np.sqrt(np.clip(1 - nx * nx - ny * ny, .01, 1))
        l = np.clip(nx * sun[0] + ny * sun[1] + nz * sun[2], 0, 1) / sun[2]
        lit = c * (l[..., None] * np.array([1.25, .95, .6]) * .8 + ra[..., 1:2] * np.array([.35, .42, .55])) * 1.6
        im = bm.bytes8(bm.encode_srgb(lit / (1 + lit * .5)))
        im = np.concatenate([im[:640, :640], cv2.resize(np.tile(im, (2, 2, 1)), (640, 640), interpolation=cv2.INTER_AREA)], 1)
        rows.append(cv2.putText(im.copy(), n, (8, 24), 0, .7, (255, 255, 255), 2))
    if len(rows) % 2:
        rows.append(np.zeros_like(rows[0]))
    out = np.concatenate([np.concatenate(rows[i:i + 2], 1) for i in range(0, len(rows), 2)])
    cv2.imwrite(path, out[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 82])


if __name__ == '__main__':
    args = sys.argv[1:]
    out = None
    if '--sheet' in args:
        i = args.index('--sheet')
        out = args[i + 1]
        del args[i:i + 2]
    names = args or [*SCANS, *PAINTED]
    for n in names:
        {'straw_lying': lying, 'straw_tussock': tussock}.get(n, lambda: scan(n))()
    if out:
        sheet(out, names)
