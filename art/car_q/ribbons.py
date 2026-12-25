"""The two ribbons of the maypole, laid round the car in three dimensions and printed into the atlas: blender -b -t 1 --python ribbons.py
Each ribbon hangs over the badge on the nose by its middle; its two ends run round the car to the badge on the tail, wide and slow in front, narrow and tight behind,
and pass over and under one another in turn. Writes work/ribbon_*.raw (one byte per texel, top row first) for textures.py:
two: cover of the second colour, three: cover of the third, edge: the fine bright edge, wave_c / wave_s: how strongly it glows times cosine and sine of how far along the ribbon this is."""
import sys, os, math, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
import numpy as np
from mathutils import Vector
import body, layout as LY
from common import master_bvh, sstep
N = 4096; PX = 1 / (N * LY.S); STEP = 6; f32 = np.float32
# control points of one end of each ribbon (x right, y nose, z up); None: out of sight for a while (a wheel, a window, under the floor)
TWO = [(.020, 2.26, .775), (.075, 2.255, .815), (.150, 2.19, .865), (.270, 2.04, .895), (.420, 1.80, .925), (.570, 1.52, .945), (.700, 1.27, .955), (.810, 1.04, .945), (.872, .86, .860), (.888, .70, .735), (.888, .55, .605), (.885, .36, .485), (.872, .10, .412), (.860, -.16, .365), (.850, -.28, .335), None,
       (-.850, -.42, .335), (-.860, -.50, .385), (-.888, -.66, .500), (-.890, -.84, .655), (-.890, -1.00, .790), (-.888, -1.14, .900), (-.865, -1.28, .985), (-.810, -1.42, 1.055), (-.740, -1.55, 1.115), (-.660, -1.66, 1.160), (-.590, -1.74, 1.180), None,
       (-.560, -1.92, 1.085), (-.400, -1.985, 1.092), (-.210, -2.04, 1.095), (0, -2.08, 1.095), (.210, -2.115, 1.095), (.430, -2.135, 1.092), (.640, -2.125, 1.085), (.780, -2.07, 1.070), (.845, -2.00, 1.010), (.868, -1.975, .920), (.868, -1.985, .820), (.845, -2.06, .715), (.790, -2.13, .662), (.680, -2.195, .652), (.530, -2.23, .700), (.360, -2.215, .768), (.200, -2.215, .778), (.045, -2.22, .780)]
THREE = [(.020, 2.26, .645), (.080, 2.262, .602), (.200, 2.265, .568), (.380, 2.262, .545), (.580, 2.23, .535), (.740, 2.16, .530), (.840, 2.02, .530), (.874, 1.86, .540), (.885, 1.70, .560), None,
         (.870, 1.02, .395), (.880, .90, .455), (.888, .74, .530), (.888, .58, .625), (.888, .40, .735), (.888, .22, .825), (.875, .06, .890), (.845, -.08, .960), (.795, -.17, 1.000), None,
         (.690, -.24, 1.270), (.655, -.28, 1.340), (.600, -.36, 1.395), (.460, -.44, 1.420), (.250, -.505, 1.430), (0, -.545, 1.430), (-.250, -.590, 1.430), (-.460, -.650, 1.410), (-.600, -.735, 1.375), (-.655, -.800, 1.320), (-.690, -.85, 1.250), None,
         (-.790, -.98, 1.045), (-.840, -1.05, .995), (-.885, -1.14, .920), (-.890, -1.26, .880), (-.890, -1.45, .866), (-.885, -1.65, .835), (-.880, -1.82, .775), (-.872, -1.95, .792), (-.800, -2.12, .790), (-.680, -2.185, .768), (-.530, -2.22, .710), (-.360, -2.25, .650), (-.200, -2.258, .650), (-.050, -2.24, .715)]
WIDE = (0.0560, 0.0215)                                                       # half the width at the nose and at the tail
PULSE = (2.0, 0.95)                                                           # metres from one pulse to the next, there and there
GAP = 0.011                                                                  # the lower ribbon ends this far beside the upper one


def spline(P, step=0.01):
    """through the points, evenly spaced"""
    P = np.array(P, float); D = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); out = []
    for a, b, c, d in zip(D, D[1:], D[2:], D[3:]):
        ka, kb, kc = (max(1e-3, np.linalg.norm(q - p)) ** .5 for p, q in ((a, b), (b, c), (c, d))); t = np.linspace(0, 1, 60, endpoint=False)[:, None]
        m1 = (b - a) / ka - (c - a) / (ka + kb) + (c - b) / kb; m2 = (c - b) / kb - (d - b) / (kb + kc) + (d - c) / kc; m1 *= kb; m2 *= kb
        out.append((2 * t ** 3 - 3 * t ** 2 + 1) * b + (t ** 3 - 2 * t ** 2 + t) * m1 + (-2 * t ** 3 + 3 * t ** 2) * c + (t ** 3 - t ** 2) * m2)
    C = np.vstack(out + [P[-1:]]); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]); u = np.arange(0, s[-1], step); return np.stack([np.interp(u, s, C[:, k]) for k in range(3)], 1)


t0 = time.time(); low, gh = body.make_masters(); TREE = [master_bvh(low)[0], master_bvh(gh)[0]]


def on_skin(p):
    best = None
    for t in TREE:
        q = t.find_nearest(Vector(p), .12)
        if q[0] is not None and (best is None or q[3] < best[3]): best = q
    return best


def strand(points):
    """[(place, direction), how far from the badge], piece after piece"""
    pieces, cur = [], []
    for p in points + [None]:
        if p is None: pieces.append(cur); cur = []
        else: cur.append(p)
    P, S, s = [], [], 0.0; last = None; worst = 0
    for pc in pieces:
        C = spline(pc); Q = []
        for c in C:
            h = on_skin(c); Q.append(h[0] if h else c); worst = max(worst, h[3] if h else 9)
        Q = np.array(Q)
        for r in range(4):                                                    # pulled tight like a real ribbon, so that no fold of the sheet makes it jump
            for _ in range(60 if r < 3 else 30): Q[1:-1] = Q[1:-1] * .5 + (Q[:-2] + Q[2:]) * .25
            if r < 3: Q = np.array([(lambda h: h[0] if h else q)(on_skin(q)) for q in Q])
        if last is not None: s += float(np.linalg.norm(Q[0] - last)) * 1.1
        d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]); P.append(Q); S.append(s + d); s += d[-1]; last = Q[-1]
    print('ribbon of %.1f m, control points off the skin by up to %.0f mm' % (s, worst * 1000), flush=True); return P, S, s


ENDS = []
for col, pts in ((0, TWO), (1, THREE)):
    P, S, total = strand(pts)
    for m in (1, -1): ENDS.append(dict(col=col, P=[q * [m, 1, 1] for q in P], S=S, L=total))
for e in ENDS:
    e['p'] = np.vstack(e['P']); e['s'] = np.concatenate(e['S']); e['t'] = np.vstack([np.gradient(q, axis=0) for q in e['P']]); e['t'] /= np.maximum(np.linalg.norm(e['t'], axis=1, keepdims=True), 1e-9); f = e['s'] / e['L']; f = f * f * (3 - 2 * f) * .5 + f * .5; e['w'] = WIDE[0] + (WIDE[1] - WIDE[0]) * f
    per = PULSE[0] + (PULSE[1] - PULSE[0]) * f; o = np.argsort(e['s']); e['ph'] = np.empty(len(o)); e['ph'][o] = np.concatenate([[0], np.cumsum(np.diff(e['s'][o]) / per[o][1:])]) * 2 * math.pi

# where they meet, from front to back: whoever was below last time passes over now
meet = []
for i in range(4):
    for j in range(i + 1, 4):
        a, b = ENDS[i], ENDS[j]; A = a['p'][::2]; D = np.linalg.norm(A[:, None] - b['p'][None, ::2], axis=2); k = D.min(1); near = np.where(k < .012)[0]; grp = np.split(near, np.where(np.diff(near) > 6)[0] + 1) if len(near) else []
        for g in grp: q = g[np.argmin(k[g])]; ia = q * 2; ib = int(D[q].argmin()) * 2; meet.append((a['p'][ia], i, j, a['s'][ia], b['s'][ib]))
meet = [m for m in meet if abs(m[0][0]) > .10 or abs(m[0][1]) < 2.10]           # not at the badges themselves
last = {}; TOP = []
for c, i, j, sa, sb in sorted(meet, key=lambda m: (ENDS[m[1]]['col'] == ENDS[m[2]]['col'], -m[0][1])):          # first where two colours meet: the same on both sides of the car
    same = ENDS[i]['col'] == ENDS[j]['col']; li, lj = (None, None) if same else (last.get(i), last.get(j)); up = i if same else i if li == 'under' or (li is None and lj == 'over') else j if lj == 'under' or li == 'over' else i
    if not same: last[up] = 'over'; last[j if up == i else i] = 'under'
    TOP.append((c, up, j if up == i else i)); print('they cross at x %.2f y %.2f z %.2f: end %d (colour %d) over end %d (colour %d)' % (*c, up, ENDS[up]['col'] + 2, TOP[-1][2], ENDS[TOP[-1][2]]['col'] + 2), flush=True)

OUT = {k: np.zeros((N, N), f32) for k in ('two', 'three', 'edge', 'glow', 'wc', 'ws')}
CHARTS = dict(R=((LY.YMIN, LY.YMAX), (LY.Z0, 1.46), lambda a, b: LY.uv_right(a, b)), L=((LY.YMIN, LY.YMAX), (LY.Z0, 1.46), lambda a, b: LY.uv_left(a, b)), T=((-.92, .92), (LY.YMIN, LY.YMAX), lambda a, b: LY.uv_top(a, b)), F=((-.92, .92), (LY.ZF0, 1.07), lambda a, b: LY.uv_front(a, b)), B=((-.92, .92), (LY.ZF0, 1.07), lambda a, b: LY.uv_rear(a, b)))


def depth_of(k, a, b):
    """how far out the skin is at this place of the chart"""
    o, d, ax, sg = {'R': ((5, a, b), (-1, 0, 0), 0, 1), 'L': ((-5, a, b), (1, 0, 0), 0, -1), 'T': ((a, b, 5), (0, 0, -1), 2, 1), 'F': ((a, 5, b), (0, -1, 0), 1, 1), 'B': ((a, -5, b), (0, 1, 0), 1, -1)}[k]; best = None
    for t in TREE:
        h = t.ray_cast(Vector(o), Vector(d))[0]
        if h is not None and (best is None or h[ax] * sg > best * sg): best = h[ax]
    return best if best is not None else math.nan


for k, ((a0, a1), (b0, b1), uv) in CHARTS.items():
    # texel rectangle of the chart, and the car's own coordinates of every texel (each chart is an even picture, turned by a quarter at most)
    c = [uv(a, b) for a in (a0, a1) for b in (b0, b1)]; x0, x1 = min(q[0] for q in c) * N, max(q[0] for q in c) * N; y0, y1 = (1 - max(q[1] for q in c)) * N, (1 - min(q[1] for q in c)) * N; x0, x1, y0, y1 = max(0, int(x0)), min(N, int(x1) + 1), max(0, int(y0)), min(N, int(y1) + 1)
    u0, v0 = uv(0, 0); ua = uv(1, 0); ub = uv(0, 1); J = np.array([[ua[0] - u0, ub[0] - u0], [ua[1] - v0, ub[1] - v0]]); Ji = np.linalg.inv(J)
    def ab(x, y): u = (x + .5) / N - u0; v = 1 - (y + .5) / N - v0; return Ji[0, 0] * u + Ji[0, 1] * v, Ji[1, 0] * u + Ji[1, 1] * v
    gx = np.arange(x0, x1 + STEP, STEP); gy = np.arange(y0, y1 + STEP, STEP); H = np.array([[depth_of(k, *ab(x, y)) for x in gx] for y in gy], f32)
    for _ in range(40):                                                       # beyond the outline: go on as at the edge
        bad = np.isnan(H)
        if not bad.any(): break
        for sh in ((0, 1), (0, -1), (1, 1), (1, -1)): r = np.roll(H, sh[1], sh[0]); use = np.isnan(H) & ~np.isnan(r); H[use] = r[use]
    X, Y = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1)); fx = (X - x0) / STEP; fy = (Y - y0) / STEP; ix = fx.astype(int); iy = fy.astype(int); fx = (fx - ix).astype(f32); fy = (fy - iy).astype(f32)
    dep = (H[iy, ix] * (1 - fx) + H[iy, ix + 1] * fx) * (1 - fy) + (H[iy + 1, ix] * (1 - fx) + H[iy + 1, ix + 1] * fx) * fy; A, B = ab(X.astype(f32), Y.astype(f32)); P = dict(R=(dep, A, B), L=(dep, A, B), T=(A, B, dep), F=(A, dep, B), B=(A, dep, B))[k]; P = np.stack([q.astype(f32) for q in P], 2); axis = {'R': 0, 'L': 0, 'T': 2, 'F': 1, 'B': 1}[k]
    h_, w_ = P.shape[:2]; F = []
    for e in ENDS:
        dist = np.full((h_, w_), 9, f32); ph = np.zeros((h_, w_), f32); wd = np.full((h_, w_), .03, f32); hit = False
        for p, t, s, w, f in zip(e['p'], e['t'], e['s'], e['w'], e['ph']):
            if abs(t[axis]) > .93: continue                                    # runs straight away from this view
            a, b = dict(R=(p[1], p[2]), L=(p[1], p[2]), T=(p[0], p[1]), F=(p[0], p[2]), B=(p[0], p[2]))[k]; q = uv(a, b); cx, cy = q[0] * N - x0, (1 - q[1]) * N - y0; r = (w + .02) / PX; xa, xb, ya, yb = int(max(0, cx - r)), int(min(w_, cx + r)), int(max(0, cy - r)), int(min(h_, cy + r))
            if xa >= xb or ya >= yb: continue
            D = P[ya:yb, xa:xb] - p.astype(f32); al = D @ t.astype(f32); d = np.sqrt(np.maximum((D * D).sum(2) - al * al, 0)); better = (np.abs(al) < .0085) & (d < dist[ya:yb, xa:xb]); hit = True
            if better.any(): dist[ya:yb, xa:xb][better] = d[better]; ph[ya:yb, xa:xb][better] = f + al[better] * 2 * math.pi / 1.4; wd[ya:yb, xa:xb][better] = w
        F.append((dist, ph, wd) if hit else None)
    over = np.full((h_, w_), -1, np.int8); best = np.full((h_, w_), .16, f32)
    for n, (c, up, dn) in enumerate(TOP): d = np.sqrt(((P - c.astype(f32)) ** 2).sum(2)); q = d < best; best[q] = d[q]; over[q] = n
    cov = {}
    for i, f in enumerate(F):
        if f is None: continue
        dist, ph, wd = f; v = np.clip((wd - dist) / PX + .5, 0, 1)
        for n, (c, up, dn) in enumerate(TOP):
            if dn == i and F[up] is not None: d2, _, w2 = F[up]; q = over == n; v = np.where(q, v * np.clip((d2 - w2 - GAP) / PX + .5, 0, 1), v)
        cov[i] = v; e = np.clip(1 - np.abs(dist - (wd - .0060)) / .0021 * .5, 0, 1); e = np.clip(e * 2, 0, 1) * v; g = v * (.62 + .38 * np.clip((dist / wd - .45) / .4, 0, 1)); sl = (slice(y0, y1), slice(x0, x1))
        for key, val in ((('two', 'three')[ENDS[i]['col']], v), ('edge', e)): OUT[key][sl] = np.maximum(OUT[key][sl], val)
        q = g > OUT['glow'][sl]; OUT['glow'][sl][q] = g[q]; OUT['wc'][sl][q] = (g * np.cos(ph))[q]; OUT['ws'][sl][q] = (g * np.sin(ph))[q]
    print('chart', k, round(time.time() - t0, 1), flush=True)
half = lambda a: (a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]) / 4
os.makedirs(HERE + '/work', exist_ok=True)
for k in ('two', 'three', 'edge'): (OUT[k] * 255 + .5).astype(np.uint8).tofile(HERE + '/work/ribbon_%s.raw' % k)
for k in ('wc', 'ws'): np.rint(half(OUT[k]) * 127 + 128).astype(np.uint8).tofile(HERE + '/work/ribbon_%s.raw' % k)
print('ribbons laid in %.1f s' % (time.time() - t0))
