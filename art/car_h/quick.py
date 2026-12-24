"""Shape preview without Blender: python3 quick.py OUT.jpg [clay|zebra] [views..]   (plain numpy, one core, a few seconds)
Splats the master surfaces, with the openings and shut lines of body.py painted on."""
import sys, os, math, types, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np
class V3:
    __slots__ = ('x', 'y', 'z')
    def __init__(s, x=0, y=0, z=0):
        if hasattr(x, '__len__'): x, y, z = x
        s.x, s.y, s.z = float(x), float(y), float(z)
for n in ('bpy', 'bmesh', 'mathutils', 'mathutils.bvhtree', 'mathutils.interpolate'): sys.modules[n] = types.ModuleType(n)
m = sys.modules['mathutils']; m.Vector = V3; m.Matrix = object; sys.modules['mathutils.bvhtree'].BVHTree = object; sys.modules['mathutils.interpolate'].poly_3d_calc = None
import design as D, common as C, body
import subprocess
t0 = time.time(); out = sys.argv[1]; look = sys.argv[2] if len(sys.argv) > 2 else 'clay'; views = sys.argv[3:] or ['side', 'front34', 'front', 'rear34', 'plan', 'rear']
def shell(which):
    if which == 'low': v, q = C.build_shell(D.low_wall, D.T_low, D.low_wall(np.ones(len(D.C0))), D.N0, D.low_fillet_r(), D.LI1, D.LI2, Nw=40, Nfil=8, Nband=3, d_in=0.16)
    else: v, q = C.build_shell(D.gh_wall, D.T_roof, D.GR3, D.GRN, D.GH_R, D.GI1, D.GI2, Nw=18, Nfil=6, Nband=2, d_in=0.13)
    return np.asarray(v), np.asarray([f for f in q if len(f) == 4])
P, N, K = [], [], []
def sample(v, q, n, kind):
    a, b, c, d = (v[q[:, i]] for i in range(4)); vn = np.zeros_like(v); fn = np.cross(b - a, d - a) + np.cross(d - c, b - c)
    for i in range(4): np.add.at(vn, q[:, i], fn)
    vn = C.unit(vn); na, nb, nc, nd = (vn[q[:, i]] for i in range(4))
    for s in (np.arange(n) + .5) / n:
        for t in (np.arange(n) + .5) / n:
            w = ((1 - s) * (1 - t), s * (1 - t), s * t, (1 - s) * t); P.append(a * w[0] + b * w[1] + c * w[2] + d * w[3]); N.append(na * w[0] + nb * w[1] + nc * w[2] + nd * w[3]); K.append(np.full(len(q), kind))
v, q = shell('low'); sample(v, q, 5, 0); v, q = shell('gh'); sample(v, q, 5, 1)
P = np.concatenate(P); N = C.unit(np.concatenate(N)); K = np.concatenate(K); mid = np.array([0, 0, .6]); 
flip = np.sum(N * (P - np.stack([0 * P[:, 0], np.clip(P[:, 1], -1.4, 1.4), 0 * P[:, 0] + .6], 1)), 1) < 0; N[flip] *= -1
col = np.full(len(P), .52); x, y, z = P.T; keep = np.ones(len(P), bool)
def vec(f, mask, step=1):
    r = np.full(len(P), 9.0); idx = np.nonzero(mask)[0]; r[idx] = [f(V3(*P[i])) for i in idx]; return r
low = K == 0; line = np.zeros(len(P), bool); dark = np.zeros(len(P), bool); lamp = np.zeros(len(P), bool)
rho = np.minimum(np.hypot(y - D.YW, z - D.ZW), np.hypot(y + D.YW, z - D.ZW)); arch = low & (np.abs(x) > .45) & (rho < D.RA); keep &= ~arch
fr = low & (y > 1.70); f = vec(body.f_holes, fr & (z < .59)); dark |= f < 0; f = vec(body.f_grille, fr & (z > .58) & (z < .70)); dark |= f < 0
f = vec(body.f_headlamp, fr & (z > .56) & (z < .72)); lamp |= f < 0
rr = low & (y < -1.7); f = vec(body.f_rear_slot, rr & (z < .5)); dark |= f < 0; f = vec(body.f_tail, rr & (z > .7) & (z < .9)); lamp |= f < 0
f = vec(lambda c: body._ffd(c.y, c.z), low & (np.abs(x) > .5) & (np.abs(y) < .9) & (z > .3)); line |= np.abs(f) < .004
f = vec(body.f_bonnet, low & (y > .5) & (z > .6)); line |= np.abs(f) < .004; f = vec(body.f_boot, low & (y < -1.3) & (z > .6)); line |= np.abs(f) < .004
line |= low & (y > 1.3) & (np.abs(z - .582) < .003); line |= low & (y < -1.3) & (np.abs(z - .625) < .003)
gh = K == 1; f = vec(body.f_side_black, gh & (np.abs(x) > .4) & (z < 1.36)); dark |= f < 0
f = vec(body.f_windscreen, gh & (y > -.3) & (z > .8)); dark |= f < 0; f = vec(body.f_backlight, gh & (y < -.6) & (z > .8)); dark |= f < 0
foot = low & (N[:, 2] > .3) & (np.abs(x) < D.gb_side(y) - .02) & (y < D.gb_front(x) - .03) & (y > D.gb_rear(x) + .03); keep &= ~foot
col[lamp] = .85; col[dark] = .05; col[line] = .08
P2 = np.concatenate([P[keep], P[keep] * [-1, 1, 1]]); N2 = np.concatenate([N[keep], N[keep] * [-1, 1, 1]]); C2 = np.concatenate([col[keep]] * 2); D2 = np.concatenate([dark[keep]] * 2)
# wheels: discs of points, tyre and rim
def wheel_pts():
    p, n, c = [], [], []
    for sx in (-1, 1):
        for sy in (-1, 1):
            a = np.linspace(0, 2 * np.pi, 500); r = np.linspace(0, D.RT, 80); A, R = np.meshgrid(a, r); A = A.ravel(); R = R.ravel(); rim = R < .206; sp = np.abs((A * 12 / np.pi) % 2 - 1) < .33
            dish = np.where(rim, .02 + .03 * (1 - R / .206), .012 * np.clip((R - .29) / .035, 0, 1) ** 2); p.append(np.stack([sx * (D.XW + .105 - dish), sy * D.YW + R * np.cos(A), D.ZW + R * np.sin(A)], 1)); n.append(np.stack([0 * A + sx, .2 * np.cos(A), .2 * np.sin(A)], 1)); c.append(np.where(rim, np.where(sp | (R < .06) | (R > .190), .75, .03), .06))
            h = np.linspace(-.1, .1, 30); A, H = np.meshgrid(a, h); A = A.ravel(); H = H.ravel(); p.append(np.stack([sx * D.XW + H, sy * D.YW + D.RT * np.cos(A), D.ZW + D.RT * np.sin(A)], 1)); n.append(np.stack([0 * A, np.cos(A), np.sin(A)], 1)); c.append(0 * A + .05)
    return np.concatenate(p), C.unit(np.concatenate(n)), np.concatenate(c)
p, n, c = wheel_pts(); P2 = np.concatenate([P2, p]); N2 = np.concatenate([N2, n]); C2 = np.concatenate([C2, c]); D2 = np.concatenate([D2, np.zeros(len(p), bool)])
VW = dict(side=((13.5, 0, 1.0), (0, 0, .66), 85), front=((0, 10.5, .95), (0, 0, .68), 85), rear=((0, -10.5, 1.0), (0, 0, .68), 85), plan=((.001, 0, 14), (0, 0, 0), 85), front34=((5.2, 8.3, 1.7), (0, 0, .6), 78), rear34=((5.6, -8.2, 1.9), (0, 0, .6), 78),
          low34=((3.4, 5.6, .75), (.1, .55, .6), 66), nose=((1.5, 4.6, .9), (.15, 1.6, .55), 75), tail=((-1.6, -4.8, 1.25), (-.1, -1.7, .8), 75), haunch=((3.2, -4.4, 1.3), (.5, -1.2, .7), 66), chase=((0, -5.6, 1.75), (0, 0, .75), 38))
W, H = 1100, 560; tiles = []
for name in views:
    loc, tgt, lens = VW[name]; loc = np.array(loc, float); fw = C.unit(np.array(tgt, float) - loc); up = np.array([0, 0, 1.]) if name != 'plan' else np.array([1., 0, 0]); rt = C.unit(np.cross(fw, up)); up = np.cross(rt, fw)
    d = P2 - loc; w = d @ fw; k = W * lens / 36; vis = np.sum(N2 * d, 1) < 0; u = (W / 2 + d @ rt / w * k); vv = (H / 2 - d @ up / w * k); ok = vis & (u >= 0) & (u < W - 1) & (vv >= 0) & (vv < H - 1); i = np.nonzero(ok)[0]
    nn = N2[i]; e = C.unit(d[i]); r = e - 2 * np.sum(e * nn, 1)[:, None] * nn
    if look == 'zebra': s = np.where(np.sin(np.arctan2(r[:, 2], np.where(np.abs(r[:, 0]) < 1e-3, 1e-3, r[:, 0])) * 40) > 0, .95, .05); s = np.where(C2[i] < .1, C2[i], s)
    else:
        L = C.unit(np.array([.45, .35, .85])); s = C2[i] * (.30 + .75 * np.clip(nn @ L, 0, 1) + .22 * np.clip(nn[:, 2], 0, 1)); s += .20 * np.clip(r @ C.unit(np.array([.3, .5, .8])), 0, 1) ** 24 + .10 * np.clip(r[:, 2], 0, 1)
    im = np.full((H, W), .30); zb = np.full((H, W), 1e9); o = np.argsort(-w[i])
    for du in (0, 1):
        for dv in (0, 1): a, b = vv[i][o].astype(int) + dv, u[i][o].astype(int) + du; t = zb.copy(); t[a, b] = w[i][o]; g = t < zb - .012; tmp = im.copy(); tmp[a, b] = s[o]; im = np.where(g, tmp, im); zb = np.where(g, t, zb)
    tiles.append(np.clip(im, 0, 1))
if len(tiles) % 2: tiles.append(np.full((H, W), .3))
A = np.concatenate([np.concatenate(tiles[i:i + 2], 1) for i in range(0, len(tiles), 2)]); subprocess.run(["magick", "-size", "%dx%d" % (A.shape[1], A.shape[0]), "-depth", "8", "gray:-", "-quality", "90", out], input=(A ** (1 / 1.6) * 255).astype(np.uint8).tobytes(), check=True); print('%.1f s' % (time.time() - t0), len(P2))
