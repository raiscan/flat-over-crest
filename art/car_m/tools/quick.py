"""Shape check without Blender: any plain Python with numpy and PIL draws the shells from the design curves with a painter's algorithm in about a second.
python3 tools/quick.py [out.png]"""
import sys, os, math
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path[:0] = [HERE, os.path.join(HERE, 'tools')]; sys.dont_write_bytecode = True
import plain                                                     # stand-ins for Blender's modules
import numpy as np
from PIL import Image, ImageDraw
import design as D, body as B
from common import build_shell


def shells():
    d_in = D.WF * 0.030 + D.WR * 0.028 + D.WS * 0.044
    a = build_shell(D.low_wall, D.T_low, D.low_wall(np.ones(len(D.C0))), D.N0, D.low_fillet_r(), D.LI1, D.LI2, Nfil=4, Nband=3, d_in=d_in, wdist=D.low_rows)
    b = build_shell(D.gh_wall, D.T_roof, D.GR3, D.GRN, D.GH_R, D.GI1, D.GI2, Nw=10, Nfil=4, Nband=2, d_in=0.040)
    return a, b


GREEN, BLACK, GLASS, RED, LAMP, TAIL = (44, 122, 63), (32, 34, 36), (70, 88, 96), (216, 53, 43), (226, 230, 232), (170, 26, 22)


V = plain.V


def colour(c, n, up):
    y, z, x = c.y, c.z, abs(c.x)
    if up:
        if abs(n[0]) > .35 and z < 1.375: return GLASS if B.f_side_glass(c) < 0 else BLACK if B.f_side_glass(c) < .0085 else GREEN
        if n[1] > .25 and y > -.2: return GLASS if B.f_windscreen(c) < 0 else BLACK if B.f_windscreen(c) < .013 else GREEN
        if n[1] < -.25 and y < -1.3: return GLASS if B.f_backlight(c) < 0 else BLACK if B.f_backlight(c) < .013 else GREEN
        return GREEN
    if x > .42 and B.arch_f(c) < 0: return None
    if x > .60 and z < .725 and B.arch_f(c) < .034: return BLACK
    if y > 1.6 and n[1] > .5 and B.f_grille(c) < 0:
        for lx, lz, r in B.LAMPS:
            if math.hypot(x - lx, z - lz) < r: return LAMP
        return RED if B.f_grille(c) > -.007 else BLACK
    if y < -1.6 and B.f_tail(c) < 0: return TAIL
    if n[2] < .3 and z < .33: return BLACK
    return GREEN


def main(out):
    faces = []
    for k, (v, q) in enumerate(shells()):
        v = np.asarray(v); q = np.asarray(q); m = v * [-1, 1, 1]; v2 = np.concatenate([v, m]); q2 = np.concatenate([q, q[:, ::-1] + len(v)])
        for _ in range(1 if k == 0 else 1):                                       # every field in four, so that the openings are not too coarse
            P = v2[q2]; mid = P.mean(1, keepdims=True); e = (P + np.roll(P, -1, 1)) / 2; ep = np.roll(e, 1, 1)
            P = np.stack([P, e, np.broadcast_to(mid, P.shape), ep], 2).reshape(-1, 4, 3); q2 = np.arange(len(P) * 4).reshape(-1, 4); v2 = P.reshape(-1, 3)
        n = np.cross(P[:, 2] - P[:, 0], P[:, 3] - P[:, 1]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); c = P.mean(1); s = np.sign((n * (c - [0, 0, .6]) * [1, 1, 1.2]).sum(1)); n *= s[:, None]
        for p, nn, cc in zip(P, n, c):
            col = colour(V(*map(float, cc)), nn, k == 1)
            if col: faces.append((p, nn, col))
    extra = []
    BP = [(-.055, .345), (.0, .353), (.0, .540), (-.055, .545)]                   # bumpers
    bo, bn = B_outline()
    for i in range(len(bo) - 1):
        if 1.63 > (bo[i][1] + bo[i + 1][1]) / 2 > -1.62: continue
        for sx in (1, -1):
            for (o0, z0), (o1, z1) in zip(BP, BP[1:]):
                p = np.array([(sx * (bo[a][0] + bn[a][0] * o), bo[a][1] + bn[a][1] * o, z) for a, o, z in ((i, o0, z0), (i + 1, o0, z0), (i + 1, o1, z1), (i, o1, z1))]); n = np.cross(p[2] - p[0], p[3] - p[1]); n /= np.linalg.norm(n) + 1e-12; n *= np.sign((n * (p.mean(0) - [0, 0, .45])).sum()); extra.append((p, n, BLACK))
    t = np.linspace(0, 2 * math.pi, 41)
    for sx in (1, -1):
        for yw in (D.YW, -D.YW):
            for r0, r1, c in ((.205, .30, (24, 24, 25)), (.0, .205, (112, 114, 118))):
                for a, b in zip(t, t[1:]): p = np.array([(sx * (.8025 if c[0] < 50 else .79), yw + r * math.cos(u), D.ZW + r * math.sin(u)) for r, u in ((r0, a), (r1, a), (r1, b), (r0, b))]); extra.append((p, np.array([sx, 0, 0.]), c))
            for a, b in zip(t, t[1:]): p = np.array([(sx * x, yw + .30 * math.cos(u), D.ZW + .30 * math.sin(u)) for x, u in ((.8025, a), (.62, a), (.62, b), (.8025, b))]); extra.append((p, np.array([0, math.cos((a + b) / 2), math.sin((a + b) / 2)]), (28, 28, 29)))
    faces += extra; W, H = 900, 470; im = Image.new('RGB', (W * 2, H * 4), (172, 184, 192)); Lk = np.array([-.42, .46, .80]); Lk /= np.linalg.norm(Lk)
    P = np.array([f[0] for f in faces]); N = np.array([f[1] for f in faces]); C = np.array([f[2] for f in faces], float)
    views = [((16, .02, .95), (0, .02, .68), 118), ((-3.9, 6.9, 1.45), (0, .05, .62), 66), ((0, 16, .95), (0, 0, .70), 160), ((4.1, -6.7, 1.6), (0, -.02, .62), 66), ((0, -16, 1.0), (0, 0, .70), 160), ((.0001, .03, 16), (0, .03, 0), 118), ((-3.2, 4.3, 1.22), (.05, .1, .60), 40), ((3.3, -4.2, 1.35), (0, -.1, .66), 42)]
    for i, (loc, tgt, lens) in enumerate(views):
        o = np.array(loc, float); f = np.array(tgt, float) - o; f /= np.linalg.norm(f); up = np.array([0, 0, 1.]) if abs(f[2]) < .99 else np.array([1., 0, 0]); r = np.cross(f, up); r /= np.linalg.norm(r); u = np.cross(r, f)
        cen = P.mean(1); vis = ((cen - o) * N).sum(1) < 0; Q = P[vis] - o; d = Q @ f; sx = (Q @ r) / d * lens / 18 * W / 2 + W / 2; sy = H / 2 - (Q @ u) / d * lens / 18 * W / 2; dist = np.linalg.norm(cen[vis] - o, axis=1); n = N[vis]; dif = np.clip(n @ Lk, 0, 1); view = cen[vis] - o; view /= np.linalg.norm(view, axis=1, keepdims=True); rf = view - 2 * (view * n).sum(1, keepdims=True) * n
        sky = np.clip(rf[:, 2], 0, 1); fr = .05 + .6 * (1 - np.clip(-(view * n).sum(1), 0, 1)) ** 4; hl = np.where(rf[:, 2] > .02, 150 + 70 * np.exp(-sky * 6), 62); col = C[vis] * (.34 + .16 * n[:, 2:3] + .72 * dif[:, None]) * (1 - fr[:, None]) + (hl * fr)[:, None]; sub = Image.new('RGB', (W, H), (172, 184, 192)); dr = ImageDraw.Draw(sub)
        for j in np.argsort(-dist): k = tuple(int(min(255, max(0, v))) for v in col[j]); dr.polygon([(sx[j, a], sy[j, a]) for a in range(4)], fill=k, outline=k)
        im.paste(sub, ((i % 2) * W, (i // 2) * H))
    im.save(out); print('faces', len(faces), 'length %.3f' % (D.YF - D.YR), 'widest side %.4f' % D.side_x(np.linspace(-1.9, 1.9, 99)).max(), 'height %.4f' % D.zc_roof(np.linspace(-1.6, .3, 99)).max())


def B_outline():
    from common import outline
    o, n, _ = outline(lambda x: D.YF - 0.046 * np.abs(np.asarray(x, float) / 0.79) ** 2.6, lambda y: D.side_x(y) + 0.012, lambda x: D.YR + 0.026 * np.abs(np.asarray(x, float) / 0.80) ** 2.6, 0.150, 0.140, (24, 12, 60, 12, 24))
    return [tuple(map(float, p)) for p in o], [tuple(map(float, p)) for p in n]


main(sys.argv[1] if len(sys.argv) > 1 else HERE + '/work/quick.png')
