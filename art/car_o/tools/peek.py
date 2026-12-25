"""Quick look at the two bare shells without Blender: numpy only, a second or two. Writes out/<van>/peek.ppm (six views).
python peek.py --van dripper"""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'common'))
import van, numpy as np, design as D
from maths import build_shell, unit


def shells():
    v, q = build_shell(D.low_wall, D.T_low, D.low_wall(np.ones(len(D.C0))), D.N0, D.low_fillet_r(), D.LI1, D.LI2, Nfil=4, Nband=3,
                       d_in=D.WF * 0.075 + D.WR * 0.028 + D.WS * (0.07 * (1 - D.CAB) + 0.030 * D.CAB), wdist=D.low_rows)
    v2, q2 = build_shell(D.gh_wall, D.T_roof, D.GR3, D.GRN, D.GH_R, D.GI1, D.GI2, Nfil=6 if D.DR else 4, Nband=2, d_in=np.maximum(0.045, D.GH_R * 1.25), wdist=D.gh_rows)
    out = []
    for a, b in ((v, q), (v2, q2)):
        b = np.array(b); m = a * np.array([-1, 1, 1])
        out.append((np.concatenate([a, m]), np.concatenate([b, b[:, ::-1] + len(a)])))
    return out


def raster(mesh, dirv, up, W, H, c, s, img, zb, col):
    V, F = mesh; d = unit(np.array(dirv, float)); r = unit(np.cross(d, up)); u = np.cross(r, d)
    X = W / 2 + ((V - c) @ r) * s; Y = H / 2 - ((V - c) @ u) * s; Z = (V - c) @ d
    T = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
    n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); n = unit(n)
    back = n @ d > 0
    n = np.where(back[:, None], -n, n)
    L = unit(np.array([0.4, 0.5, 1.0])); sh = np.clip(n @ L, 0, 1) * 0.65 + 0.25 + 0.1 * np.abs(n @ d)
    # sample every triangle with a dense barycentric grid: simple and quick enough for a peek
    k = 11
    a, b = np.meshgrid(np.arange(k + 1) / k, np.arange(k + 1) / k); m = a + b <= 1.0001; a = a[m]; b = b[m]
    P = V[T]
    for aa, bb in zip(a, b):
        w = np.array([1 - aa - bb, aa, bb])
        x = (X[T] @ w).astype(int); y = (Y[T] @ w).astype(int); z = Z[T] @ w
        ok = (x >= 0) & (x < W) & (y >= 0) & (y < H)
        i = (y * W + x)[ok]; o = np.argsort(-z[ok]); i = i[o]; zz = z[ok][o]
        zmin = np.full(W * H, 1e9); np.minimum.at(zmin, i, zz)
        better = zmin < zb; zb[better] = zmin[better]
        hit = zz <= zb[i] + 1e-9; img[i[hit]] = (sh[ok][o][hit, None] * col)


def main():
    ms = shells(); W, H = 640, 400; tiles = []
    hh = 2.42 if D.DR else 2.0; c = np.array([0, (D.YF + D.YR) / 2, hh / 2])
    views = [((1, 0, 0), 128), ((-1, 0, 0), 128), ((0, -1, 0), 150), ((0, 1, 0), 150), ((-0.75, -1, -0.35), 110), ((0.8, 1, -0.45), 110)]
    views[0] = ((-1, 0, 0), 128); views[1] = ((0, 0, -1), 128)
    for d, s in views:
        img = np.full((W * H, 3), 60.0); zb = np.full(W * H, 1e8)
        for m, col in zip(ms, (np.array([238, 143, 171.]) if D.DR else np.array([236, 238, 234.]), np.array([255, 240, 216.]) if D.DR else np.array([220, 224, 222.]))):
            raster(m, d, (0, 1, 0) if d == (0, 0, -1) else (0, 0, 1), W, H, c, s, img, zb, col)
        tiles.append(img.reshape(H, W, 3))
    im = np.concatenate([np.concatenate(tiles[:3], 1), np.concatenate(tiles[3:], 1)], 0).clip(0, 255).astype(np.uint8)
    p = van.OUT + 'peek.ppm'
    open(p, 'wb').write(b'P6\n%d %d\n255\n' % (im.shape[1], im.shape[0]) + im.tobytes()); print(p, [len(m[1]) for m in ms])


main()
