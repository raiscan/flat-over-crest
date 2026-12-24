"""The crust on flowing lava, one square that repeats: where it is cracked, how it is folded, which plate is which.

crust_a.jpg: R distance to the next open crack, G distance to the next fine crack, B a number for each plate
crust_b.jpg: RG slope (0.5 = level), B height
Distances are the root of metres / FAR. Everything is made here, nothing is taken from anywhere."""
import sys
from pathlib import Path

import cv2
import numpy as np

N, TILE = 1024, 10.0
FAR, FINE = .60, .20
out = Path(sys.argv[1] if len(sys.argv) > 1 else 'assets/lava')
rng = np.random.default_rng(7421)
yy, xx = np.meshgrid((np.arange(N)+.5)/N, (np.arange(N)+.5)/N, indexing='ij')


def noise(size, slope=2.2):
    """seamless clouds about -1..1 whose largest shapes are `size` metres"""
    f = np.hypot(np.fft.fftfreq(N)[:, None], np.fft.rfftfreq(N)[None])*N/TILE
    low = 1/size
    amp = np.where(f > 0, 1/np.maximum(f, low)**(slope/2+.5), 0)*np.exp(-(low/np.maximum(f, 1e-9))**4)
    a = np.fft.irfft2(np.fft.rfft2(rng.standard_normal((N, N)))*amp, s=(N, N))
    return (a/a.std()*.45).astype(np.float32)


def cells(n, spread, warp, uneven):
    """plates round scattered points: nearest and second plate, distance to the border between them and how far that border is torn open"""
    gx, gy = np.meshgrid(np.arange(n), np.arange(n))
    px = (gx+.5+(rng.random((n, n))-.5)*spread)/n
    py = (gy+.5+(rng.random((n, n))-.5)*spread)/n
    weight = (rng.random((n, n))-.5)*uneven/n**2
    x, y = xx+warp[0], yy+warp[1]
    cx, cy = np.floor(x*n).astype(int), np.floor(y*n).astype(int)
    best = np.full((N, N), 1e9, np.float32)
    who = np.zeros((N, N), int)
    bx, by, bw = (np.zeros((N, N), np.float32) for _ in range(3))
    around = [(i, j) for i in range(-2, 3) for j in range(-2, 3)]
    for i, j in around:
        qx, qy = cx+i, cy+j
        ix, iy = qx % n, qy % n
        X, Y = px[iy, ix]+(qx-ix)/n, py[iy, ix]+(qy-iy)/n
        w = weight[iy, ix]
        d = (X-x)**2+(Y-y)**2-w
        t = d < best
        best[t], who[t], bx[t], by[t], bw[t] = d[t], (iy*n+ix)[t], X[t], Y[t], w[t]
    edge = np.full((N, N), 9., np.float32)
    seam = np.full((N, N), 9., np.float32)
    for i, j in around:
        qx, qy = cx+i, cy+j
        ix, iy = qx % n, qy % n
        X, Y = px[iy, ix]+(qx-ix)/n, py[iy, ix]+(qy-iy)/n
        apart = np.hypot(X-bx, Y-by)
        other = apart > 1e-7
        d = ((X-x)**2+(Y-y)**2-weight[iy, ix]-best)/(2*np.maximum(apart, 1e-6))
        a, b = np.minimum(who, iy*n+ix), np.maximum(who, iy*n+ix)
        h = np.modf(np.abs(np.sin(a*127.1+b*311.7+n)*43758.5453))[0]
        d = np.where(other, d*TILE, 9)
        seam = np.minimum(seam, d)
        edge = np.minimum(edge, d+np.where(h < .34, .5, 0)+np.where(h < .6, .05*h, 0))
    return who, edge, seam, (x-bx)*TILE, (y-by)*TILE


w1, w2 = noise(2.6)*.026, noise(2.6)*.026
f1, f2 = noise(.55, 3.7)*.0052, noise(.55, 3.7)*.0052
plate, crack, seam, dx, dy = cells(8, .95, (w1+f1, w2+f2), 1.15)
small, fine, _, _, _ = cells(27, .95, (w1*.8+f1*1.3, w2*.8+f2*1.3), .8)
count = plate.max()+1
turn, tilt, folds, tint = (rng.random(count) for _ in range(4))

# folds like a pushed cloth: bows across the way the plate was squeezed
ca, sa = np.cos(turn*6.283)[plate], np.sin(turn*6.283)[plate]
along, across = dx*ca+dy*sa, dy*ca-dx*sa
phase = (along+.42*across**2+noise(1.4)*.10)*(5.2+4*tint[plate])
rope = (1-np.abs(np.sin(phase*np.pi/2)))**.75
much = np.clip((folds[plate]-.22)*3, 0, 1)*np.clip(.70+noise(.9)*1.1, 0, 1)*np.clip(seam/.22, 0, 1)
rough = noise(.30, 3.3)
lumps = noise(1.1)
# at its border a plate is broken: crumbs and turned-up lips
crumbs = np.clip(1-seam/.16, 0, 1)
height = (.078*rope*much + .013*rough*(1+1.6*crumbs) + .030*lumps + .034*(tilt[plate]-.5)*2*along
          + .030*np.exp(-((seam-.07)/.05)**2) - .11*np.exp(-(crack/.045)**2) - .035*np.exp(-(seam/.03)**2) - .016*np.exp(-(fine/.012)**2))
step = TILE/N
gx = (np.roll(height, -1, 1)-np.roll(height, 1, 1))/(2*step)
gy = (np.roll(height, -1, 0)-np.roll(height, 1, 0))/(2*step)
print('height', height.min().round(3), height.max().round(3), 'slope', np.percentile(np.abs(gx), [50, 90, 99]).round(2), 'crack share', (crack < .05).mean().round(3))
byte = lambda a: np.clip(np.rint(a*255), 0, 255).astype(np.uint8)
out.mkdir(parents=True, exist_ok=True)
a = np.dstack([byte(np.sqrt(np.clip(crack/FAR, 0, 1))), byte(np.sqrt(np.clip(fine/FINE, 0, 1))), byte(tint[plate]*.94+.03)])
b = np.dstack([byte(.5+gx/5), byte(.5+gy/5), byte((height+.18)/.36)])
for name, picture, quality in (('a', a, 85), ('b', b, 74)):
    cv2.imwrite(str(out/f'crust_{name}.jpg'), picture[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, quality, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444])
