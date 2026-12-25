"""What makes a Wade van an Errand: four square lamps in a pod before the grille, a roof rack with a ladder (node `wing`), a roof vent, gutters."""
from pk import *
import body

POD = (0.480, 0.795, 0.104)                  # half width, middle height, half height
LX4 = (-0.352, -0.118, 0.118, 0.352)


def nose(b, g, bb):
    """a black box with four square lamps, hung before the grille on four bolts"""
    w, z0, h = POD; fr = lambda x: 2.137 - 0.020 * (abs(x) / w) ** 2.4; xs = np.linspace(-w, w, 25); back = lambda x: front_pt(x, z0)[0].y + 0.006
    lw, lh = 0.094 + 0.0072, 0.074 + 0.0072; deep = 0.056                                    # opening for one lamp (half), depth of the box
    def bar(xx, za, zb):                                                                     # a rail with a small round to its front edges
        prof = lambda x: [(fr(x) - deep, zb), (fr(x) - 0.005, zb), (fr(x), zb - 0.005), (fr(x), za + 0.005), (fr(x) - 0.005, za), (fr(x) - deep, za)]
        loop_strip(bb, [[(x, y, z) for y, z in prof(x)] for x in xx], 'paint'); solid(bb); swatch(bb, 3)
    bar(xs, z0 + lh, z0 + h); bar(xs, z0 - h, z0 - lh); cuts = [-w] + [v for x in LX4 for v in (x - lw, x + lw)] + [w]
    for k in range(0, len(cuts), 2): bar(np.linspace(cuts[k], cuts[k + 1], 4), z0 - lh, z0 + lh)
    bb.grid([[(x, fr(x) - deep + 0.0005, z) for x in xs] for z in (z0 - h, z0 + h)], 'trim').orient_last(FW); bb.grid([[(x, fr(x) - deep, z) for x in xs] for z in (z0 - h, z0 + h)], 'trim').orient_last(BW)
    for i, x in enumerate(LX4):
        a = 0.02 if i == 1 else 0.0; M = face((x, fr(x) + 0.006, z0), (0.06 * x, 1, -0.012 + a)); square_lamp(b, g, M, 0.094, 0.074, 'lamp_drive', info='drive')
    for x in (-0.235, 0.0, 0.235): [bb.cyl(0.0060, 0.0060, 0.005, T((x, fr(x) + 0.002, z0 + s_ * h * 0.885)) @ Z2Y, 'metal_bright', segs=6) for s_ in (-1, 1)]
    for sx in (-1, 1): bb.tube([tuple(q) for q in curve([(sx * (w - 0.02), back(w) + 0.002, z0 - 0.03), (sx * (w + 0.018), back(w) + 0.006, z0 - 0.045), (sx * (w + 0.030), back(w) - 0.050, z0 - 0.070)], 9)], 0.0050, 'trim', segs=6)


def front_bumper(b):
    """a strip of silver tape holds the corner that met a gatepost"""
    y = lambda x: D.YF - 0.066 * abs(x / 0.90) ** 2.3
    q = [(Vector((x, y(x) + 0.0012, 0.560 - 0.05 * (x + 0.60))), Vector((0.1 * x, 1, 0))) for x in np.linspace(-0.70, -0.50, 6)]; tape(b, q, (0, 0, 1), 0.050, 'metal_dark', jag=0.004)


def vent(bb):
    x, y = 0.0, 0.420; f, n = top_pt(x, y, 'gh'); M = face(f, n, (0, 1, 0))
    w, L_, h = 0.165, 0.330, 0.062; rows = []
    for t in np.linspace(0, 1, 12):
        yy = 0.170 - L_ * t; hh = h * (1 - fl(sstep(0.30, 1.0, t)) * 0.93); rows.append([M @ Vector((-w * (1 - 0.12 * t), yy, -0.004)), M @ Vector((-w * (1 - 0.12 * t) + 0.012, yy, hh * 0.86)), M @ Vector((-w * 0.70, yy, hh)), M @ Vector((0, yy, hh * 1.05)), M @ Vector((w * 0.70, yy, hh)), M @ Vector((w * (1 - 0.12 * t) - 0.012, yy, hh * 0.86)), M @ Vector((w * (1 - 0.12 * t), yy, -0.004))])
    bb.grid(rows, 'paint'); c0 = f - Vector((0, 0, 0.05)); bb.orient_last(lambda c: c - c0); swatch(bb, 2)
    bb.grid([[M @ Vector((x_, 0.158, z)) for x_ in (-w + 0.010, w - 0.010)] for z in (0.0, h * 0.93)], 'underbody').orient_last(FW)
    for k in range(4): bb.box((2 * w - 0.030, 0.012, 0.0030), M @ T(0, 0.162, 0.010 + 0.0145 * k) @ RX(0.35), 'trim')
    bb.box((2 * w + 0.030, L_ + 0.030, 0.006), M @ T(0, 0.005, 0.001), 'trim', bevel=0.002)


def names(bb):
    """the maker's name on the nose above the lamps, maker and model on the right back door; the second A hangs a little"""
    p, n = front_pt(0.0, 0.9610); stroke_word(bb, 'WADE', face(p + n * 0.0010, n), 0.026, 'trim', r=0.0028)
    b = MB('door_RR')
    for word, x, z, h, r in (('WADE', 0.235, 1.226, 0.026, 0.0022), ('ERRAND', 0.500, 1.226, 0.040, 0.0030)): p, n = ray('gh', (x, -5, z), (0, 1, 0)); stroke_word(b, word, face(p + n * 0.0010, n), h, 'trim', r=r)
    b.done(sharp=40)


def body_bits(bb):
    vent(bb); names(bb)
    # gutter along the whole roof edge
    for sx in (-1, 1):
        pts = []
        for y in np.linspace(0.030, D.YT + 0.120, 30):
            p, n = side_pt(sx, y, 1.893, 'gh')
            if p is not None: pts.append(p + n * 0.0045)
        bb.tube(pts, 1.0, 'trim', segs=6, squash=(0.0075, 0.0062))
        p, n = side_pt(sx, -1.95, 1.140) if False else side_pt(sx, -2.02, 1.060)          # air slots behind
        for k in range(5): q, m = side_pt(sx, -2.02, 0.965 + 0.022 * k); bb.box((0.006, 0.170, 0.0085), T(q + m * 0.0005), 'trim', bevel=0.002)


def extra():
    """roof rack: two rails, five bars, and a wooden ladder tied on with rope and one sock"""
    b = MB('wing'); NODE_ORIGIN['wing'] = Vector((0, -0.95, 1.99)); zr = 2.062; S = lambda x, y: top_pt(x, y, 'gh')
    ys = (-0.150, -0.640, -1.130, -1.620, -2.080)
    for sx in (-1, 1):
        b.tube([tuple(q) for q in curve([(sx * 0.735, 0.030, zr - 0.012), (sx * 0.740, -0.060, zr), (sx * 0.742, -1.10, zr), (sx * 0.740, -2.120, zr), (sx * 0.735, -2.210, zr - 0.012)], 24)], 0.0145, 'metal_dark', segs=10)
        b.tube([tuple(q) for q in curve([(sx * 0.735, 0.030, zr + 0.062), (sx * 0.740, -0.060, zr + 0.066), (sx * 0.742, -1.10, zr + 0.066), (sx * 0.740, -2.120, zr + 0.066), (sx * 0.735, -2.210, zr + 0.062)], 24)], 0.0110, 'metal_dark', segs=8)
        for y in (0.030,) + ys + (-2.210,): b.tube([(sx * 0.740, y, zr - 0.006), (sx * 0.740, y, zr + 0.066)], 0.0085, 'metal_dark', segs=8)
        for y in (ys[0], ys[2], ys[4]):                                                   # feet in the gutter
            p, n = side_pt(sx, y, 1.893, 'gh'); b.tube([(sx * 0.742, y, zr), (sx * 0.800, y, zr - 0.040), tuple(p + n * 0.013 + Vector((0, 0, 0.004)))], 1.0, 'metal_dark', segs=8, squash=(0.0065, 0.0170)); b.box((0.018, 0.050, 0.030), T(p + n * 0.013), 'metal_dark', bevel=0.004); b.cyl(0.0075, 0.0070, 0.016, T(p + n * 0.026) @ Z2X, 'metal_bright', segs=6)
    for y in (0.030, -2.210): b.tube([(-0.735, y, zr + 0.062), (0.735, y, zr + 0.062)], 0.0110, 'metal_dark', segs=8)
    for y in ys: b.tube([(-0.740, y, zr), (0.740, y, zr)], 1.0, 'metal_dark', segs=8, squash=(0.0110, 0.0170))
    # the ladder, not quite straight on the rack
    a = rad(2.6); M = T((0.300, -1.060, zr + 0.052)) @ RZ(a); L_ = 1.300; wl = 0.185
    for s in (-1, 1): b.box((0.030, 2 * L_, 0.062), M @ T(s * wl, 0, 0), 'wood', bevel=0.005)
    for k in range(9): b.tube([M @ Vector((-wl + 0.004, -L_ + 0.17 + 0.2825 * k, 0)), M @ Vector((wl - 0.004, -L_ + 0.17 + 0.2825 * k, 0))], 0.0155, 'wood', segs=10)
    for s in (-1, 1): b.box((0.036, 0.055, 0.068), M @ T(s * wl, L_ - 0.020, 0), 'trim', bevel=0.006)
    for y, s in ((-0.640, 1), (-1.620, 1), (-0.640, -1), (-1.620, -1)):                   # rope round rail and bar
        x = 0.300 + s * wl - (y + 1.060) * math.sin(a)
        for d in (-0.014, 0.0, 0.014): b.tube([(x + 0.026 * math.cos(t) * 1.0, y + d + 0.004 * math.sin(2 * t), zr + 0.032 + 0.058 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 17)], 0.0052, 'rope', segs=6, caps=False)
    b.tube([tuple(q) for q in curve([(0.300 + wl, -1.640, zr + 0.085), (0.300 + wl + 0.07, -1.70, zr + 0.055), (0.300 + wl + 0.10, -1.85, zr + 0.030), (0.300 + wl + 0.07, -1.98, zr + 0.022)], 14)], 0.0052, 'rope', segs=6)
    # a red rag at the end, as the law wants it
    e = M @ Vector((-wl, -L_, -0.02)); P = [[e + Vector((0.045 * u + 0.012 * math.sin(3 * v + u), -0.004 - 0.02 * v + 0.012 * math.sin(4 * u + 2 * v), -0.150 * v)) for u in np.linspace(-1, 1, 6)] for v in np.linspace(0, 1, 7)]
    for s, o in ((-1, 0.0), (1, 0.0016)): b.grid([[q + Vector((0, o, 0)) for q in r] for r in P], 'paint').orient_last(lambda c, s=s: Vector((0, s, 0))); swatch(b, 3)
    b.done(sharp=40)
