"""Draw the bare shape without Blender: any python with numpy, a second or two, one thread.
python3 tools/shape_np.py out.png [view ...] [--px 700] [--atlas work/atlas.rgb]      views: side front rear plan q_front q_rear, nose, tail
Rasterises the two master shells of design.py and colours every pixel by the outlines that will be cut there."""
import sys, os, types, zlib, struct, math
os.environ.setdefault('OMP_NUM_THREADS', '1')
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..'))
for n in ('bpy', 'bmesh', 'mathutils', 'mathutils.bvhtree', 'mathutils.interpolate'):      # common.py wants them only for its mesh half
    if n not in sys.modules: sys.modules[n] = types.ModuleType(n)
sys.modules['mathutils'].Vector = sys.modules['mathutils'].Matrix = object; sys.modules['mathutils.bvhtree'].BVHTree = object; sys.modules['mathutils.interpolate'].poly_3d_calc = None
import design as D
from common import build_shell, offset_poly, sstep


def sdp(px, py, pts, r):
    """rounded polygon, signed distance, whole arrays"""
    c = offset_poly(pts, -r); d = np.full(px.shape, 1e9); ins = np.zeros(px.shape, bool); j = len(c) - 1
    for i in range(len(c)):
        ax, ay = c[j]; bx, by = c[i]; ex, ey = bx - ax, by - ay; wx, wy = px - ax, py - ay; t = np.clip((wx * ex + wy * ey) / (ex * ex + ey * ey + 1e-18), 0, 1); d = np.minimum(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2)
        ins ^= ((ay > py) != (by > py)) & (px < (bx - ax) * (py - ay) / (by - ay + 1e-18) + ax); j = i
    d = np.sqrt(d); return np.where(ins, -d, d) - r


def shells():
    v, q = build_shell(D.low_wall, D.T_low, D.low_wall(np.ones(len(D.C0))), D.N0, D.low_fillet_r(), D.LI1, D.LI2, Nfil=5, Nband=3, d_in=D.D_IN, wdist=D.low_rows)
    v = v.copy(); q = np.array(q); m = v[q]; c = m.mean(1); near = (np.abs(c[:, 0]) > .5) & (np.abs(np.abs(c[:, 1]) - D.YW) < .72) & (c[:, 2] < .95); K = 6; t = np.linspace(0, 1, K + 1); s, w = np.meshgrid(t, t, indexing='ij'); W4 = np.stack([(1 - s) * (1 - w), s * (1 - w), s * w, (1 - s) * w], -1).reshape(-1, 4)      # finer where the rings are
    P = np.einsum('ka,nac->nkc', W4, m[near]).reshape(-1, 3); i = np.arange(near.sum())[:, None] * (K + 1) ** 2 + len(v); a, b = np.meshgrid(np.arange(K), np.arange(K), indexing='ij'); a = (a * (K + 1) + b).ravel()[None]; q = np.concatenate([q[~near], np.stack([i + a, i + a + K + 1, i + a + K + 2, i + a + 1], -1).reshape(-1, 4)]); v = np.concatenate([v, P])
    v[:, 0] += D.flare(v[:, 0], v[:, 1], v[:, 2]) * (np.abs(v[:, 0]) > .5)
    g, p = build_shell(D.gh_wall, D.T_roof, D.GR3, D.GRN, D.GH_R, D.GI1, D.GI2, Nw=12, Nfil=5, Nband=2, d_in=0.060)
    out = []
    for V, Q in ((v, q), (g, p)):
        Q = np.array(Q); n = len(V); W = np.concatenate([V, V * (-1, 1, 1)]); QQ = np.concatenate([Q, Q[:, ::-1] + n]); T = np.concatenate([QQ[:, [0, 1, 2]], QQ[:, [0, 2, 3]]])
        if not out: foot = [tuple(a) for a in D.GB] + [(-a, b) for a, b in D.GB[::-1]]; T = T[~((sdp(W[:, 0], W[:, 1], foot, 0.0) < -.018)[T].all(1) & (W[T][:, :, 2].min(1) > .8))]          # the deck under the glass is cut away
        key = np.unique(np.round(W, 5), axis=0, return_inverse=True)[1].ravel(); fn = np.cross(W[T[:, 1]] - W[T[:, 0]], W[T[:, 2]] - W[T[:, 0]]); c = W[T].mean(1); c[:, 1] -= np.clip(c[:, 1], *((-1.4, 1.3) if not out else (-.9, .1))); c[:, 2] -= .6 if not out else .8; s = np.sign((fn * c).sum(1)); fn *= s[:, None]      # normals outward
        acc = np.zeros((key.max() + 1, 3))
        for k in range(3): np.add.at(acc, key[T[:, k]], fn)
        vn = acc[key]; vn /= np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-12); out.append((W, T, vn))
    return out


VIEWS = dict(side=((1, 0, 0), (0, 0, .68), 4.5, 1.65), front=((0, 1, 0), (0, 0, .70), 2.3, 1.6), rear=((0, -1, 0), (0, 0, .70), 2.3, 1.6), plan=((0, 0, 1), (0, 0, 0), 4.5, 2.0), q_front=((.62, .74, .26), (0, .1, .62), 4.3, 2.0), q_rear=((.60, -.75, .27), (0, -.1, .64), 4.3, 2.0), nose=((.25, .95, .20), (0, 1.8, .55), 2.0, 1.1), tail=((.42, -.90, .16), (0, -1.7, .75), 2.1, 1.35), low=((.80, .60, .05), (0, .1, .62), 4.3, 1.7))


def cam(d):
    d = np.array(d, float); d /= np.linalg.norm(d); up = np.array([0, 0, 1.0]) if abs(d[2]) < .95 else np.array([1.0, 0, 0]); x = np.cross(up, d); x /= np.linalg.norm(x); return x, np.cross(d, x), d


def painted(p, n):
    """colour of the livery at every point; the charts are chosen as layout.paint_uv() does"""
    import layout as L
    x, y, z = p.T; ax, ay, az = np.abs(n).T; top = (n[:, 2] > 0) & (az >= ax) & (az >= ay * 1.15) | (z > .985) & (ay > ax); shelf = (np.abs(y) > 1.80) & (z < .70) & (n[:, 2] > 0) & top; top &= ~shelf; end = ~top & (ay > ax) | shelf; right = x > 0; S_ = L.S; u = np.where(top, L.TOP[0] + (y - L.YMIN) * S_, np.where(end, np.where(y > 0, L.FRONT[0], L.REAR[0]) + (z - L.Z0) * S_, np.where(right, L.RIGHT[0] + (y - L.YMIN) * S_, L.LEFT[0] + (L.YMAX - y) * S_))); v = np.where(top, L.TOP[1] - x * S_, np.where(end, np.where(y > 0, L.FRONT[1] + x * S_, L.REAR[1] - x * S_), np.where(right, L.RIGHT[1], L.LEFT[1]) + (z - L.Z0) * S_))
    q = ATLAS.shape[0]; c = ATLAS[np.clip(((1 - v) * q).astype(int), 0, q - 1), np.clip((u * q).astype(int), 0, q - 1)] / 255.0; return c ** 1.35


ATLAS = None


def draw(S, view, width):
    d, tgt, w, h = VIEWS[view]; X, Y, Z = cam(d); H = int(width * h / w); k = width / w; N = H * width; zb = np.full(N, -1e9); pos = np.zeros((N, 3)); nor = np.zeros((N, 3)); sh = np.zeros(N, int)
    for si, (W, T, vn) in enumerate(S):
        P = W - np.array(tgt); u = (P @ X) * k + width / 2; v = H / 2 - (P @ Y) * k; z = P @ Z; tu, tv = u[T], v[T]
        # subdivide in barycentric space: enough samples for the largest pixel extent, all triangles of one size class together
        ext = np.maximum(np.ptp(tu, axis=1), np.ptp(tv, axis=1)); face = np.einsum('ij,j->i', vn[T].mean(1), Z) > -0.15
        for lo, hi, n in ((0, 1.2, 2), (1.2, 3, 5), (3, 6, 9), (6, 12, 17), (12, 24, 34), (24, 60, 84), (60, 1e9, 220)):
            t = T[(ext >= lo) & (ext < hi) & face]
            if not len(t): continue
            a, b = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, n)); m = a + b <= 1.0 + 1e-9; B = np.stack([1 - a[m] - b[m], a[m], b[m]], 1)
            for c in range(0, len(t), max(1, 900000 // len(B))):
                q = t[c:c + max(1, 900000 // len(B))]; uu = (u[q] @ B.T).ravel(); vv = (v[q] @ B.T).ravel(); zz = (z[q] @ B.T).ravel(); ok = (uu >= 0) & (uu < width) & (vv >= 0) & (vv < H); idx = vv[ok].astype(int) * width + uu[ok].astype(int); zz = zz[ok]
                p = np.einsum('ijk,lj->ilk', W[q], B).reshape(-1, 3)[ok]; nn = np.einsum('ijk,lj->ilk', vn[q], B).reshape(-1, 3)[ok]; o = np.argsort(zz); idx, zz, p, nn = idx[o], zz[o], p[o], nn[o]; w_ = zz > zb[idx]; idx, zz, p, nn = idx[w_], zz[w_], p[w_], nn[w_]; zb[idx] = zz; pos[idx] = p; nor[idx] = nn; sh[idx] = si
    hit = zb > -1e8; nor /= np.maximum(np.linalg.norm(nor, axis=1, keepdims=True), 1e-9); x, y, zc = pos.T; ax = np.abs(x)
    refl = 2 * nor * (nor @ Z)[:, None] - Z; sky = .5 + .5 * np.clip(refl[:, 2] * 1.4, -1, 1); zebra = (np.floor(refl[:, 2] * 9) % 2) if ZEBRA else 0
    lam = np.clip(nor @ (np.array([.35, .45, .82]) / 1.0), 0, 1); shade = .28 + .50 * lam + .22 * sky; col = (painted(pos, nor) if ATLAS is not None else np.array([.93, .92, .88])) * shade[:, None]
    if ZEBRA: col = np.stack([.25 + .65 * zebra] * 3, 1) * (.6 + .4 * shade[:, None])
    def put(mask, c, s=1.0): col[mask & hit] = np.array(c) * (.55 + .45 * shade[mask & hit][:, None]) * s
    low, gh = sh == 0, sh == 1; fr, rr = y > 1.3, y < -1.5
    if not ZEBRA:
        yw = np.where(y > 0, D.YW, -D.YW); dw = np.hypot(y - yw, zc - D.ZA); side = low & (np.abs(nor[:, 0]) > .30)
        arch = low & (ax > .45) & (dw < D.RA) & (zc < .75)
        line = lambda s, t=.0022: np.abs(s) < max(t, .55 / k)
        # shut lines
        f = np.maximum(ax - D.x_bonnet(y), np.maximum(D.gb_front(ax) + .05 - y, np.where(y > 1.7, D.z_nose(ax) - zc, -1))); put(low & (y > .8) & line(f) & (nor[:, 2] > .2), (.12, .12, .12))
        put(low & fr & line(zc - D.ZF_CUT) , (.12, .12, .12)); put(low & (y < -1.3) & line(zc - D.ZR_CUT), (.12, .12, .12))
        put(side & (line(y - D.YD0) | line(y - D.YD1)) & (zc > D.ZD0), (.12, .12, .12)); put(side & line(zc - D.ZD0) & (y < D.YD0) & (y > D.YD1), (.12, .12, .12))
        xt = D.XT + (D.XH[0] + .02 - D.XT) * sstep(.72, .80, zc); put(low & rr & (line(ax - xt) & (zc > D.ZTG) | line(zc - D.ZTG) & (ax < xt)) & (nor[:, 1] < -.2), (.12, .12, .12))
        hl = sdp(D.s_front(ax, y), zc, D.HL, D.HL_R); put(low & fr & (hl < 0), (.55, .62, .68)); put(low & fr & line(hl), (.05, .05, .05))
        put(low & fr & (sdp(ax, zc, D.INT, D.INT_R) < 0) & (nor[:, 1] > .1), (.06, .06, .07)); put(low & rr & (np.hypot(ax - D.PIPE[0], zc - D.PIPE[2]) < D.PIPE_HOLE) & (nor[:, 1] < 0), (.05, .05, .05))
        bl = np.maximum(ax - D.BLADE_X, np.maximum(y - D.blade_y(ax, 0), D.blade_y(ax, 1) - y)); put(low & (y < -1.4) & (zc > .7) & line(bl), (.1, .1, .1)); put(low & (y < -1.4) & (zc > .7) & (bl < 0), (.86, .84, .72))
        tl = sdp(D.s_rear(ax, y), zc, D.TL, D.TL_R); put(low & rr & (tl < 0), (.62, .05, .06))
        sg = np.minimum(sdp(y, zc, D.FG, D.FG_R), sdp(y, zc, D.RG, D.RG_R)); s2 = gh & (np.abs(nor[:, 0]) > .35); put(s2 & (sg < .010), (.05, .05, .05)); put(s2 & (sg < 0), (.16, .20, .22))
        put(s2 & line(y - D.YD1), (.0, .0, .0))
        for xs, gb, gr, mb, mt, kk, r, sgn, c0 in ((D.XS, D.gb_front, D.gr_front, .018, .024, 1.45, .03, 1, (.05, .05, .05)), (D.XH, D.gb_rear, D.gr_rear, -.10, .012, 1.3, .03, -1, None), (D.XB, D.gb_rear, D.gr_rear, .040, .052, 1.3, .05, -1, (.05, .05, .05))):
            xp = xs[0] + (xs[1] - xs[0]) * (zc - D.ZSC[0]) / (D.ZSC[1] - D.ZSC[0]); zb_ = D.T_low(ax, gb(ax)) - .012; zt = D.T_roof(ax, gr(ax)); a = ax - xp + r; b = np.maximum(zb_ + mb - zc, zc - (zt - mt)) * kk + r; s = np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - r
            if c0 is None: put(gh & (y < -1.15) & (nor[:, 1] < -.2) & line(s), (.12, .12, .12)); continue
            on = gh & (nor[:, 1] * sgn > .22) & (y * sgn > (-.1 if sgn > 0 else 1.2)); put(on & (s < .012), (.05, .05, .05)); put(on & (s < 0), (.16, .20, .22))
        put(arch, (.04, .04, .04))
        # the tyre and the rim as flat discs
    img = np.zeros((N, 3)) + (.70, .74, .78); img[hit] = col[hit]; img = img.reshape(H, width, 3)
    if not ZEBRA and abs(np.dot(Z, (0, 0, 1))) < .9 and abs(Z[0]) > .3:
        yy, xx = np.mgrid[0:H, 0:width]
        for sy in (1, -1):
            sx = 1 if Z[0] > 0 else -1; c = np.array([sx * (D.XW + D.TW / 2 - .005), sy * D.YW, D.ZW]) - np.array(tgt); A = np.array([[Y0 * k for Y0 in (X[1], X[2])], [-Y[1] * k, -Y[2] * k]]); o = np.array([c @ X * k + width / 2, H / 2 - c @ Y * k]); inv = np.linalg.inv(A); q = np.stack([xx + .5 - o[0], yy + .5 - o[1]], -1) @ inv.T; r = np.hypot(q[..., 0], q[..., 1]); ang = np.arctan2(q[..., 1], q[..., 0]); spoke = np.abs((ang * 9 / (2 * np.pi) + .25) % 1 - .5) < .17 + .05 * (r / .2)
            img[r < D.RT] = (.07, .07, .07); img[r < .232] = (.88, .88, .87); img[(r < .218) & (r > .062) & ~spoke] = (.13, .13, .14)
    return img


def png(img, path):
    a = (np.clip(img, 0, 1) ** (1 / 1.35) * 255).astype(np.uint8); h, w, _ = a.shape; raw = b''.join(b'\0' + a[i].tobytes() for i in range(h)); ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d)); open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw, 6)) + ch(b'IEND', b''))


if __name__ == '__main__':
    a = sys.argv[1:]; ZEBRA = '--zebra' in a; a = [x for x in a if x != '--zebra']; px = 760
    if '--atlas' in a: i = a.index('--atlas'); d = np.fromfile(a[i + 1], np.uint8); q = int(round((len(d) / 3) ** .5)); ATLAS = d.reshape(q, q, 3); a = a[:i] + a[i + 2:]          # finished paint as plain bytes, see textures.py preview
    if '--px' in a: i = a.index('--px'); px = int(a[i + 1]); a = a[:i] + a[i + 2:]
    out = a[0]; views = a[1:] or ['side', 'q_front', 'q_rear', 'front', 'rear', 'plan']; S = shells(); I = [draw(S, v, px) for v in views]; rows = []
    for i in range(0, len(I), 2): r = I[i:i + 2]; h = max(x.shape[0] for x in r); r = [np.pad(x, ((0, h - x.shape[0]), (0, 6), (0, 0)), constant_values=.7) for x in r]; r += [np.full_like(r[0], .7)] * (2 - len(r)); rows.append(np.concatenate(r, 1))
    png(np.concatenate(rows, 0), out); V = np.concatenate([S[0][0], S[1][0]]); print('size: length %.3f width %.3f height %.3f' % (np.ptp(V[:, 1]), np.ptp(V[:, 0]), V[:, 2].max()))
