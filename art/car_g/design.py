"""Design curves of the Hollbach Bock. Pure numpy. Blender axes: X right, Y nose, Z up, metres.
The lower body is a loft between two plan outlines that share their samples: the box (L: bumpers, blisters, sills) and the
coupe standing in it (U: lamp band, bonnet edge, belt, tail panel). They meet in one ledge whose height zT is the horizontal
top edge of the blisters at the sides and the top of the bumpers in front and behind."""
import numpy as np
from common import Spline, softramp, sstep, outline, unit

YF, YR = 2.050, -1.955          # nose, tail of the body itself (splitter to 2.165, wing to -2.10)
YW = 1.11                       # wheel centres +-
ZW, RT = 0.325, 0.325
RA = 0.390                      # arch opening radius
XW = 0.785
FL0, FL1 = 0.545, 0.605         # the front blister ends here (door side, wheel side)
RL0, RL1 = -0.565, -0.622       # the rear blister begins here

# ---------------------------------------------------------------- upper body (U)
side_x = Spline([-2.3, -1.9, -1.5, -1.1, -0.5, 0.2, 0.8, 1.2, 1.6, 1.9, 2.3],
                [0.770, 0.790, 0.808, 0.820, 0.832, 0.835, 0.826, 0.812, 0.793, 0.775, 0.745])


def front_y(x):
    return 1.992 - 0.080 * np.abs(np.asarray(x, float) / 0.75) ** 2.3


def rear_y(x):
    return -1.922 + 0.040 * np.abs(np.asarray(x, float) / 0.75) ** 2.4


# ---------------------------------------------------------------- box (L)
def flare(y):
    y = np.asarray(y, float)
    return np.maximum(sstep(FL0, FL1, y), sstep(-RL0, -RL1, -y))


def box_x(y):
    y = np.asarray(y, float); a = np.abs(y)
    out = 0.930 - 0.022 * np.clip((a - 1.11) / 0.75, -1, 1.2) ** 2 * np.where(a > 1.11, 1.0, 0.35)
    d = side_x(y) + 0.007
    return d + (out - d) * flare(y)


def boxf_y(x):
    return YF - 0.070 * np.abs(np.asarray(x, float) / 0.80) ** 2.6


def boxr_y(x):
    return YR + 0.040 * np.abs(np.asarray(x, float) / 0.80) ** 2.6


# ---------------------------------------------------------------- shared samples
YB, YC = 1.80, -1.795                                     # straight side between the corners
XTF, XTR = 0.715, 0.620                                   # where the lamp band / the tail panel ends and the blister front begins
NCOR = 16


def _front_x(xt, xa):
    return np.concatenate([np.linspace(0, xt - 0.022, 17)[:-1], np.linspace(xt - 0.022, xt + 0.022, 9)[:-1], np.linspace(xt + 0.022, xa, 5)])


def _ys():
    out = [YB]
    y = YB
    while y > YC + 1e-6:
        st = 0.0055 if (0.535 < y < 0.625 or -0.640 < y < -0.555) else 0.013 if (0.50 < y < 0.66 or -0.68 < y < -0.52) else 0.046
        y = y - st; out.append(y)
    out = np.array(out); k = (YC - YB) / (out[-1] - YB)
    if k < 0.999:
        out[-1] = YC
    return out


YS = _ys()


def _bez(P0, T0, P3, T3, n, h=0.60):
    P0, P3 = np.array(P0, float), np.array(P3, float); T0 = unit(np.array(T0, float)); T3 = unit(np.array(T3, float)); L = np.linalg.norm(P3 - P0) * h
    t = np.linspace(0, 1, n + 1)[1:-1][:, None]; P1 = P0 + T0 * L * 0.62; P2 = P3 - T3 * L * 0.62
    return (1 - t) ** 3 * P0 + 3 * (1 - t) ** 2 * t * P1 + 3 * (1 - t) * t ** 2 * P2 + t ** 3 * P3


def _outline(fy, sx, ry, xaf, xar, hf, hr):
    e = 1e-4
    xf = _front_x(XTF, xaf); xr = _front_x(XTR, xar)
    F = np.stack([xf, fy(xf)], 1); S = np.stack([sx(YS), YS], 1); R = np.stack([xr, ry(xr)], 1)
    ds = lambda y: (float(sx(y - e) - sx(y)), -e)
    cf = _bez(F[-1], (e, float(fy(xaf + e) - fy(xaf))), S[0], ds(YB), NCOR, hf)
    cr = _bez(S[-1], ds(YC), R[-1], (-e, float(ry(xar - e) - ry(xar))), NCOR, hr)
    P = np.concatenate([F, cf, S, cr, R[::-1]], 0)
    T = np.zeros_like(P); T[1:-1] = P[2:] - P[:-2]; T[0] = (1, 0); T[-1] = (-1, 0); T = unit(T)
    return P, np.stack([-T[:, 1], T[:, 0]], 1)


CU, NU_ = _outline(front_y, side_x, rear_y, 0.742, 0.690, 0.62, 0.62)
CL, NL = _outline(boxf_y, box_x, boxr_y, 0.800, 0.840, 0.95, 0.95)
NF = len(_front_x(XTF, 0.8)); NS = len(YS); NCI = NCOR - 1
LI1 = NF + NCI // 2; LI2 = len(CU) - 1 - LI1
IF0, IF1 = 16, 24                                         # sample range of the step at the end of the lamp band
C0, N0 = CU, NU_
WF = sstep(0.25, 0.92, NU_[:, 1]); WR = sstep(0.25, 0.92, -NU_[:, 1]); WS = 1 - WF - WR
LWF = sstep(0.25, 0.92, NL[:, 1]) * (CL[:, 1] > 1.2); LWR = sstep(0.25, 0.92, -NL[:, 1]) * (CL[:, 1] < -1.2); LWS = 1 - LWF - LWR

# shoulder / belt height along the side, and crown
z_sh = Spline([-2.3, -1.95, -1.6, -1.1, -0.5, 0.0, 0.5, 0.9, 1.3, 1.6, 1.9, 2.2],
              [0.918, 0.930, 0.934, 0.930, 0.919, 0.909, 0.897, 0.874, 0.843, 0.815, 0.782, 0.746])
crown = Spline([-2.3, -1.9, -1.4, 0.0, 0.6, 1.1, 1.6, 2.0, 2.3], [0.022, 0.026, 0.030, 0.030, 0.038, 0.042, 0.030, 0.016, 0.010])
z_ledge = Spline([-2.2, -1.6, -1.11, 0.0, 0.6, 1.11, 1.6, 2.0, 2.2], [0.803, 0.800, 0.796, 0.779, 0.769, 0.758, 0.738, 0.717, 0.707])
ZBF, ZBR = 0.572, 0.590                                   # tops of the bumpers


def T_low(x, y):
    x = np.asarray(x, float); y = np.asarray(y, float)
    q = np.clip(np.abs(x) / (side_x(y) - 0.03), 0, 1.3)
    return z_sh(y) + crown(y) * (1 - q ** 2.4)


def _zT():
    n = len(CU); i = np.arange(n); zs = z_ledge(CL[:, 1])
    f = sstep(IF0 - 0.5, IF1 + 0.5, i); r = sstep(IF0 - 0.5, IF1 + 0.5, (n - 1 - i).astype(float))
    half = n // 2
    return np.where(i < half, ZBF + (zs - ZBF) * f, ZBR + (zs - ZBR) * r)


ZT = _zT()


def off_box(z):
    y = CL[:, 1]; fl = flare(y)
    side = 0.055 * (z - 0.56) ** 2 + 0.30 * softramp(0.285 - z, 0.02)
    doors = 0.090 * softramp(0.60 - z, 0.06) - (0.040 * (1 - sstep(0.325, 0.350, z)))      # door tucks under, box sill stands out
    s = fl * side + (1 - fl) * doors
    f = 0.10 * softramp(z - 0.50, 0.012) - 0.16 * softramp(0.285 - z, 0.02) + 0.03 * (z - 0.42) ** 2
    r = 0.10 * softramp(z - 0.50, 0.02) + 0.55 * softramp(0.345 - z, 0.02)
    return LWF * f + LWR * r + LWS * s


# inward directions of the upper body: at the corners front and side both move, as a shift, so nothing folds however tight the corner
_n = len(CU); _ix = np.arange(_n); _isF = _ix < NF; _isR = _ix >= _n - NF
MX = np.where(_isF | _isR, sstep(0.25, np.where(_isF, 0.742, 0.690), CU[:, 0]), 1.0)
MF = np.where(_isF, 1.0, sstep(1.52, 1.88, CU[:, 1])); MR = np.where(_isR, 1.0, sstep(-1.50, -1.86, CU[:, 1]))
MU = np.stack([MX, MF - MR], 1)


def off_top(z):
    y = CU[:, 1]
    s = 0.10 * (z - ZT) + 0.32 * softramp(z - (z_sh(y) - 0.040), 0.010)
    f = 0.24 * (z - ZBF)
    r = 0.13 * (z - ZBR)
    return np.stack([s * MX, f * MF - r * MR], 1)


ZBOT = LWS * 0.205 + LWF * 0.190 + LWR * 0.270


def shoulder():
    zs = z_sh(CU[:, 1])
    for _ in range(6):
        xy = CU - off_top(zs); zs = T_low(xy[:, 0], xy[:, 1])
    return zs


ZS = shoulder()
_c = lambda xy, z: np.concatenate([xy, np.broadcast_to(z, (len(xy),))[:, None]], 1)
P_box = lambda z: CL - NL * off_box(z)[:, None]
P_top = lambda z: CU - off_top(z)


def ledge_rows(nw=9):
    """rows of the box wall and of the ledge; returns them and the height where the upper wall begins"""
    rows = []
    a = P_box(ZT); b = P_top(ZT); A = np.linalg.norm(b - a, axis=1); d = (b - a) / np.maximum(A, 1e-9)[:, None]
    re = np.minimum(0.013, 0.42 * A); ri = np.minimum(0.012, 0.42 * A)
    z0 = ZT - re
    for w in np.linspace(0, 1, nw + 1)[:-1]:
        z = ZBOT + (z0 - ZBOT) * w; rows.append(_c(P_box(z), z))
    prof = []
    for t in np.radians([0, 22, 45, 68, 90]):
        prof.append((re * (1 - np.cos(t)), z0 + re * np.sin(t)))
    run = np.maximum(A - re - ri, 0); rise = 0.10 * run
    for s in (0.35, 0.70, 1.0):
        prof.append((re + run * s, ZT + rise * s))
    for t in np.radians([30, 60, 90]):
        prof.append((re + run + ri * np.sin(t), ZT + rise + ri * (1 - np.cos(t))))
    for k, (q, z) in enumerate(prof):
        z = z + 0.0006 * k; f = np.where(A > 1e-6, q / np.maximum(A, 1e-6), k / (len(prof) - 1.0))[:, None]
        rows.append(_c(P_box(np.minimum(z, ZT)) * (1 - f) + P_top(np.maximum(z, ZT)) * f, z))
    return rows, prof[-1][1] + 0.0006 * (len(prof) - 1) + 0.002


LEDGE, ZU0 = ledge_rows()


def low_wall(tau):
    z = ZU0 + (ZS - ZU0) * tau
    return _c(P_top(z), z)


def low_fillet_r():
    y = CU[:, 1]
    cabin = sstep(0.92, 0.60, y) * sstep(-1.55, -1.30, y)
    rs = 0.030 * (1 - cabin) + 0.016 * cabin
    return WF * 0.026 + WR * 0.022 + WS * rs


# ---------------------------------------------------------------- greenhouse
GH_COUNTS = (14, 8, 46, 8, 14)


def gb_front(x):   # windscreen base in plan
    return 0.680 - 0.215 * np.abs(np.asarray(x, float) / 0.77) ** 2.2


def gb_rear(x):
    return -1.480 + 0.125 * np.abs(np.asarray(x, float) / 0.77) ** 2.2


def gb_side(y):
    return side_x(y) - 0.055


GB, GBN, (GI1, GI2) = outline(gb_front, gb_side, gb_rear, 0.055, 0.085, GH_COUNTS)
roof_side = Spline([-1.3, -0.95, -0.4, 0.05, 0.4], [0.594, 0.612, 0.624, 0.617, 0.600])


def gr_front(x):
    return 0.172 - 0.085 * np.abs(np.asarray(x, float) / 0.6) ** 2.2


def gr_rear(x):
    return -1.005 + 0.065 * np.abs(np.asarray(x, float) / 0.6) ** 2.2


GR, GRN, _ = outline(gr_front, roof_side, gr_rear, 0.065, 0.085, GH_COUNTS)
zc_roof = Spline([-1.5, -1.2, -1.00, -0.80, -0.45, -0.10, 0.15, 0.35, 0.6],
                 [1.232, 1.302, 1.336, 1.356, 1.370, 1.369, 1.354, 1.330, 1.280])


def T_roof(x, y):
    return zc_roof(y) - 0.030 * np.abs(np.asarray(x, float) / 0.6) ** 2.4


GBZ = T_low(GB[:, 0], GB[:, 1]) - 0.012
GRZ = T_roof(GR[:, 0], GR[:, 1])
GB3 = np.concatenate([GB, GBZ[:, None]], 1)
GR3 = np.concatenate([GR, GRZ[:, None]], 1)
GWF = sstep(0.3, 0.9, GRN[:, 1]); GWR = sstep(0.3, 0.9, -GRN[:, 1]); GWS = 1 - GWF - GWR
GBULGE = GWF * 0.016 + GWR * 0.014 + GWS * 0.012
GN3 = np.concatenate([(GBN + GRN) * 0.5, np.zeros((len(GB), 1))], 1)


def gh_wall(tau):
    t = tau[:, None]
    return (1 - t) * GB3 + t * GR3 + (GBULGE[:, None] * 4 * t * (1 - t)) * GN3


GH_R = GWF * 0.026 + GWR * 0.026 + GWS * 0.030
GA0, GA1 = GH_COUNTS[0], GH_COUNTS[0] + GH_COUNTS[1]                 # A corner start/end index
GC0, GC1 = GA1 + GH_COUNTS[2], GA1 + GH_COUNTS[2] + GH_COUNTS[3]     # C corner start/end index


# ---------------------------------------------------------------- where the flank's paint chart ends at the corners of the box
def corner_f(co):
    """> 0: the face belongs to the nose or the tail, < 0: to the flank. A plane across each corner of the box."""
    x, y = abs(co[0]), co[1]
    if y > 0: return (y - 1.945) - (x - 0.880)
    return (-y - 1.892) - (x - 0.880)
