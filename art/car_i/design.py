"""Design curves of the Tanigawa Oni. Pure numpy. Blender axes: X right, Y nose, Z up, metres."""
import numpy as np
from common import Spline, softramp, sstep, outline, unit

YF, YR = 2.140, -2.205          # nose, tail
YW = 1.255                      # wheel centres +-
ZW, RT = 0.325, 0.325
RA = 0.399                      # arch opening radius
XW = 0.765

# --- lower body plan (max outline, without the blisters) ---
side_x = Spline([-2.4, -2.0, -1.5, -0.9, -0.2, 0.5, 1.1, 1.6, 2.0, 2.4],
                [0.770, 0.800, 0.822, 0.836, 0.840, 0.836, 0.826, 0.812, 0.792, 0.760])


def front_y(x):
    x = np.asarray(x, float)
    return YF - 0.130 * np.abs(x / 0.8) ** 2.5


def rear_y(x):
    x = np.asarray(x, float)
    return YR + 0.060 * np.abs(x / 0.8) ** 2.6


def _side_ts(n):
    """more rows where the edges of the blisters run"""
    y0, y1 = 1.98, -2.10
    y = np.linspace(y0, y1, 4001)
    w = np.full_like(y, 1.0)
    for yw in (YW, -YW):
        d = np.abs(y - yw)
        w += 2.0 * (1 - sstep(0.64, 0.80, d))
    c = np.concatenate([[0], np.cumsum((w[1:] + w[:-1]) * 0.5)]); c /= c[-1]
    t = np.interp(np.linspace(0, 1, n + 1), c, np.linspace(0, 1, 4001))
    return t


NS = 236
LOW_COUNTS = (28, 16, NS, 14, 29)
C0, N0, (LI1, LI2) = outline(front_y, side_x, rear_y, 0.175, 0.125, LOW_COUNTS, side_ts=_side_ts(NS))
WF = sstep(0.25, 0.92, N0[:, 1])       # front weight
WR = sstep(0.25, 0.92, -N0[:, 1])      # rear weight
WS = 1 - WF - WR

# shoulder / belt height along the side, and crown
z_sh = Spline([-2.4, -2.15, -1.85, -1.45, -0.8, 0.0, 0.8, 1.2, 1.6, 1.95, 2.2],
              [0.996, 1.004, 1.001, 0.991, 0.966, 0.937, 0.906, 0.872, 0.816, 0.750, 0.690])
crown = Spline([-2.4, -1.9, -1.4, 0.0, 0.8, 1.4, 2.0, 2.3],
               [0.024, 0.030, 0.032, 0.03, 0.038, 0.040, 0.030, 0.024])


def T_low(x, y):
    x = np.asarray(x, float); y = np.asarray(y, float)
    xs = side_x(y) - 0.03
    a = np.abs(x)
    q = np.clip(a / xs, 0, 1.3)
    z = z_sh(y) + crown(y) * (1 - q ** 2.6)
    # raised middle of the bonnet: two crisp folds that run together towards the nose
    w = 0.60 - 0.16 * sstep(0.9, 2.05, y)
    z = z + 0.013 * (1 - sstep(w - 0.030, w + 0.030, a)) * sstep(0.72, 0.98, y) * (1 - sstep(1.60, 2.10, y))
    return z


def _smax(ds, r):
    """smooth maximum of plane distances: corners of radius ~r"""
    m = ds[0]
    for d in ds[1:]:
        m = 0.5 * (m + d + np.sqrt((m - d) ** 2 + r * r))
    return m


def _pl(p, q):
    """plane through p and q (dy, z), distance grows to the right of the way p -> q"""
    dx, dz = q[0] - p[0], q[1] - p[1]; L = np.hypot(dx, dz)
    nx, nz = -dz / L, dx / L
    return nx, nz, nx * p[0] + nz * p[1]


# flat outer face of each blister: corner points in (y - wheel, z)
BLF = dict(top=0.782, slope=-0.045, fore=((0.250, 0.775), (0.480, 0.420)), aft=((-0.470, 0.400), (-0.255, 0.790)), fv=0.50, av=0.480)
BLR = dict(top=0.822, slope=0.020, fore=((0.260, 0.822), (0.640, 0.380)), aft=((-0.560, 0.430), (-0.330, 0.822)), fv=0.66, av=0.60)
BL_B, BL_W, BL_R = 0.060, 0.042, 0.004


def blister_d(y, z, yw):
    S = BLF if yw > 0 else BLR
    dy = y - yw
    ds = [z - S['top'] - S['slope'] * dy]
    for key in ('fore', 'aft'):
        a, b, c = _pl(*S[key])
        ds.append(a * dy + b * z - c)
    ds.append(dy - S['fv']); ds.append(-dy - S['av'])
    return _smax(ds, 0.030)


def blister(y, z):
    """Outward amount in metres: a flat face, a crisp edge, a steep narrow shoulder down to the body."""
    out = 0.0
    y = np.asarray(y, float); z = np.asarray(z, float)
    for yw in (YW, -YW):
        d = blister_d(y, z, yw)
        g = 1 - (softramp(d, BL_R) - softramp(d - BL_W, 0.014)) / BL_W
        out = out + BL_B * np.clip(g, 0, 1) * (np.abs(y - yw) < 1.0)
    return out


def off_side(z, zs):
    zc = zs - 0.128                           # crease line under the belt
    o = 0.320 * softramp(z - zc, 0.006)       # shoulder plane leans in
    o = o + 0.40 * softramp(0.335 - z, 0.02)  # sill tuck
    o = o + 0.060 * (z - 0.58) ** 2           # door crown
    return o


def off_front(z, zs):
    o = 0.52 * softramp(z - 0.655, 0.030)     # nose above the lamps leans back
    o = o + 0.18 * softramp(z - 0.572, 0.008)
    o = o + 0.028 * sstep(0.560, 0.580, z)    # the bumper stands ahead of the lamps
    o = o + 0.40 * softramp(0.300 - z, 0.020) # chin tuck
    o = o + 0.05 * softramp(z - 0.300, 0.01) * (z < 0.57)
    return o


def off_rear(z, zs):
    o = 0.13 * softramp(z - 0.66, 0.012)
    o = o + 0.024 * sstep(0.648, 0.668, z)    # bumper step
    o = o + 0.55 * softramp(0.36 - z, 0.020)
    o = o + 0.08 * (z - 0.52) ** 2
    return o


def low_off(z, zs):
    """Inward offset for each outline sample at heights z (Nu,)."""
    y = C0[:, 1]
    skirt = ((0.024 + 0.40 * softramp(0.335 - z, 0.02)) * (1 - sstep(0.350, 0.372, z))
             * sstep(-0.98, -0.80, y) * (1 - sstep(0.74, 0.90, y)))
    return (WF * off_front(z, zs) + WR * off_rear(z, zs) + WS * (off_side(z, zs) - skirt)
            - blister(y, z) * sstep(0.0, 0.6, WS))


Z_BOT = WS * (0.200 + 0.055 * sstep(-1.60, -1.98, C0[:, 1])) + WF * 0.195 + WR * 0.255


def low_shoulder():
    zs = z_sh(C0[:, 1])
    for _ in range(6):
        xy = C0 - N0 * low_off(zs, zs)[:, None]
        zs = T_low(xy[:, 0], xy[:, 1])
    return zs


ZS = low_shoulder()


def low_wall(tau):
    z = Z_BOT + (ZS - Z_BOT) * tau
    xy = C0 - N0 * low_off(z, ZS)[:, None]
    return np.concatenate([xy, z[:, None]], 1)


def low_fillet_r():
    y = C0[:, 1]
    cabin = sstep(1.05, 0.72, y) * sstep(-1.75, -1.45, y)
    rs = 0.028 * (1 - cabin) + 0.013 * cabin
    return WF * 0.030 + WR * 0.022 + WS * rs


# --- greenhouse ---
GH_COUNTS = (18, 8, 92, 8, 18)


def gb_front(x):   # windscreen base in plan
    return 0.895 - 0.235 * np.abs(np.asarray(x, float) / 0.78) ** 2.2


def gb_rear(x):
    return -1.560 + 0.13 * np.abs(np.asarray(x, float) / 0.78) ** 2.2


def gb_side(y):
    return side_x(y) - 0.060


GB, GBN, (GI1, GI2) = outline(gb_front, gb_side, gb_rear, 0.06, 0.085, GH_COUNTS)

roof_side = Spline([-1.4, -1.0, -0.4, 0.1, 0.4], [0.600, 0.612, 0.618, 0.608, 0.592])


def gr_front(x):
    return 0.170 - 0.10 * np.abs(np.asarray(x, float) / 0.6) ** 2.2


def gr_rear(x):
    return -1.075 + 0.070 * np.abs(np.asarray(x, float) / 0.6) ** 2.2


GR, GRN, _ = outline(gr_front, roof_side, gr_rear, 0.08, 0.09, GH_COUNTS)

zc_roof = Spline([-1.6, -1.3, -1.075, -0.85, -0.5, -0.15, 0.17, 0.4, 0.7],
                 [1.275, 1.345, 1.380, 1.401, 1.415, 1.414, 1.390, 1.358, 1.292])


def T_roof(x, y):
    x = np.asarray(x, float)
    return zc_roof(y) - 0.036 * np.abs(x / 0.6) ** 2.4


GBZ = T_low(GB[:, 0], GB[:, 1]) - 0.012
GRZ = T_roof(GR[:, 0], GR[:, 1])
GB3 = np.concatenate([GB, GBZ[:, None]], 1)
GR3 = np.concatenate([GR, GRZ[:, None]], 1)
GWF = sstep(0.3, 0.9, GRN[:, 1]); GWR = sstep(0.3, 0.9, -GRN[:, 1]); GWS = 1 - GWF - GWR
GBULGE = GWF * 0.022 + GWR * 0.018 + GWS * 0.014
GN3 = np.concatenate([(GBN + GRN) * 0.5, np.zeros((len(GB), 1))], 1)


def gh_wall(tau):
    t = tau[:, None]
    return (1 - t) * GB3 + t * GR3 + (GBULGE[:, None] * 4 * t * (1 - t)) * GN3


GH_R = GWF * 0.028 + GWR * 0.026 + GWS * 0.030

GA0, GA1 = GH_COUNTS[0], GH_COUNTS[0] + GH_COUNTS[1]                 # A corner start/end index
GC0, GC1 = GA1 + GH_COUNTS[2], GA1 + GH_COUNTS[2] + GH_COUNTS[3]     # C corner start/end index
