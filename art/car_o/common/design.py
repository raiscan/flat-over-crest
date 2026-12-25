"""Design curves of the two Wade vans. Pure numpy, no Blender.
Blender axes: X right, Y nose, Z up, metres. Both vans share the low shell (sill to belt line, with the stubby bonnet); above the belt
line stands an upper shell: a plain steel box (errand) or a raised glass-fibre body with a domed roof (dripper). The bumpers are parts of
their own and stand in front of the shell; swages, rolled arch edges and old dents are made in body.sculpt()."""
import numpy as np
from van import DR
from maths import Spline, softramp, sstep, outline, unit

YF = 2.145                                  # foremost point (bumper)
YR = -2.605 if DR else -2.405               # rearmost point (bumper)
YP = 2.082                                  # front panel behind the bumper
YT = -2.545 if DR else -2.345               # rear wall
YW = 1.345                                  # wheel centres +-
ZW, RT = 0.33, 0.33
TW = 0.195
XW = 0.80
RA, ZA = 0.412, 0.346                       # arch opening: radius and height of its centre
ZBELT = 1.160                               # the joint between the shells: a pressed groove all along the van

# --- lower body plan ---
side_x = Spline([-2.9, -2.5, -2.1, -1.4, -0.6, 0.2, 0.9, 1.35, 1.7, 1.95, 2.2],
                [0.930, 0.944, 0.954, 0.961, 0.963, 0.962, 0.956, 0.944, 0.925, 0.902, 0.868])


def front_y(x):
    x = np.asarray(x, float)
    return YP - 0.070 * np.abs(x / 0.90) ** 2.3


def rear_y(x):
    x = np.asarray(x, float)
    return YT + 0.018 * np.abs(x / 0.90) ** 2.8


LOW_COUNTS = (20, 12, 104, 12, 20)
C0, N0, (LI1, LI2) = outline(front_y, side_x, rear_y, 0.150, 0.075, LOW_COUNTS)
WF = sstep(0.25, 0.92, N0[:, 1])            # front weight
WR = sstep(0.25, 0.92, -N0[:, 1])           # rear weight
WS = 1 - WF - WR

# height of the body's top edge along the side: level belt line, then the bonnet falls to a blunt nose
z_sh = Spline([-3.0, -2.2, -1.4, -0.6, 0.2, 0.8, 1.10, 1.30, 1.50, 1.75, 1.95, 2.08, 2.3],
              [ZBELT, ZBELT, ZBELT, ZBELT, ZBELT, ZBELT, 1.159, 1.152, 1.136, 1.106, 1.070, 1.036, 0.960])
crown = Spline([-3.0, 0.9, 1.2, 1.45, 1.75, 1.95, 2.10, 2.3],
               [0.030, 0.034, 0.042, 0.050, 0.050, 0.040, 0.026, 0.018])

# the middle of the bonnet stands ten millimetres higher, folded along two lines that run together towards the nose
SW_X = Spline([1.2, 1.45, 1.75, 1.95, 2.2], [0.475, 0.462, 0.425, 0.395, 0.360])
SW_H = 0.0105


def swage(x, y):
    x = np.abs(np.asarray(x, float)); y = np.asarray(y, float)
    return SW_H * sstep(2.035, 1.930, y) * sstep(1.30, 1.38, y) * sstep(SW_X(y) + 0.013, SW_X(y) - 0.013, x)


def T_low(x, y):
    x = np.asarray(x, float); y = np.asarray(y, float)
    xs = side_x(y) - 0.02
    q = np.clip(np.abs(x) / xs, 0, 1.3)
    return z_sh(y) + crown(y) * (1 - q ** 2.4) + swage(x, y)


# heights where something happens; mesh rows are laid exactly on these
ZC = 0.868                                  # centre of the lower swage: a raised rib along the flank
F_LEV = [0.0, 0.300, 0.335, 0.370, 0.410, 0.450, 0.490, 0.530, 0.570, 0.605, 0.640, 0.668, 0.695, 0.730, 0.770, 0.810, 0.850, 0.885, 0.910, 0.930, 0.947, 0.960, 0.972]
R_LEV = [0.0, 0.330, 0.360, 0.390, 0.430, 0.470, 0.510, 0.545, 0.580, 0.610, 0.640, 0.670, 0.705, 0.745, 0.790, 0.840, 0.890, 0.940, 0.990, 1.035, 1.075, 1.110, 1.135]
S_LEV = [0.0, 0.245, 0.268, 0.292, 0.322, 0.365, 0.420, 0.480, 0.545, 0.610, 0.675, 0.735, 0.790, ZC - 0.030, ZC - 0.021, ZC - 0.012, ZC + 0.012, ZC + 0.021, ZC + 0.030, 0.960, 1.040, 1.105, 1.134]


def rib(z):
    """profile of the pressed rib, 0..1"""
    return sstep(ZC - 0.026, ZC - 0.012, z) * sstep(ZC + 0.026, ZC + 0.012, z)


def off_side(z, zs):
    o = 0.030 * softramp(z - 0.90, 0.10)                # above the rib the flank leans in a little
    o = o + 0.0065 * sstep(ZBELT - 0.030, ZBELT - 0.006, z)   # upper swage: the lower half of the groove at the belt line
    o = o - 0.0075 * rib(z)
    o = o + 0.026 * softramp(0.80 - z, 0.12)            # below it a slight crown, then it tucks under
    o = o + 0.110 * softramp(0.46 - z, 0.09)
    o = o + 0.30 * softramp(0.290 - z, 0.014)
    return o


def off_front(z, zs):
    o = 0.075 * softramp(z - 0.62, 0.04)                # lamps and grille lean back a little
    o = o + 0.34 * softramp(z - 0.965, 0.035)
    o = o + 0.18 * softramp(0.44 - z, 0.05)             # apron
    o = o + 0.35 * softramp(0.330 - z, 0.02)
    return o


def off_rear(z, zs):
    o = 0.012 * softramp(z - 0.62, 0.04)
    o = o + 0.0065 * sstep(ZBELT - 0.030, ZBELT - 0.006, z)
    o = o + 0.35 * softramp(0.400 - z, 0.03)
    return o


def low_off(z, zs):
    """Inward offset for each outline sample at heights z (Nu,)."""
    return WF * off_front(z, zs) + WR * off_rear(z, zs) + WS * off_side(z, zs)


Z_BOT = WS * 0.232 + WF * 0.285 + WR * 0.310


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


def low_rows(tauA):
    """Row positions (as fractions of tauA) so that mesh rows lie on the design heights."""
    rows = []
    for f, r, s in zip(F_LEV, R_LEV, S_LEV):
        z = WF * f + WR * r + WS * s if f > 0 else Z_BOT
        rows.append(np.clip((z - Z_BOT) / (ZS - Z_BOT) / tauA, 0, 0.995))
    rows = np.maximum.accumulate(np.array(rows), 0)
    return [r for r in rows]


CAB = sstep(1.36, 1.16, C0[:, 1])           # 1 along cabin and box, 0 along the bonnet


def low_fillet_r():
    rs = 0.052 * (1 - CAB) + 0.0045 * CAB
    return WF * 0.060 + WR * 0.0045 + WS * rs


# --- upper shell: outlines at several heights, joined by a smooth curve through every outline point ---
GH_COUNTS = (16, 10, 84, 10, 16)


def pchip(ts, Y, t):
    """monotone cubic through Y (K, N, ...) at the K parameters ts, evaluated at t (N,)"""
    ts = np.asarray(ts, float); K = len(ts); h = np.diff(ts); hs = h.reshape((-1,) + (1,) * (Y.ndim - 1))
    d = np.diff(Y, axis=0) / hs
    m = np.zeros_like(Y)
    if K == 2:
        m[:] = d[0]
    else:
        w1 = (2 * hs[1:] + hs[:-1]); w2 = (hs[1:] + 2 * hs[:-1])
        same = d[1:] * d[:-1] > 0
        with np.errstate(divide='ignore', invalid='ignore'):
            hm = (w1 + w2) / (w1 / d[:-1] + w2 / d[1:])
        m[1:-1] = np.where(same, hm, 0.0)
        m[0] = 1.5 * d[0] - 0.5 * m[1]; m[-1] = 1.5 * d[-1] - 0.5 * m[-2]
    t = np.clip(np.asarray(t, float), ts[0], ts[-1])
    i = np.clip(np.searchsorted(ts, t, side='right') - 1, 0, K - 2); n = np.arange(len(t))
    ex = (slice(None),) + (None,) * (Y.ndim - 2)
    s = ((t - ts[i]) / h[i])[ex]; H = h[i][ex]
    return ((1 + 2 * s) * (1 - s) ** 2 * Y[i, n] + s * (1 - s) ** 2 * H * m[i, n]
            + s * s * (3 - 2 * s) * Y[i + 1, n] + s * s * (s - 1) * H * m[i + 1, n])


def _front(yc, bow, p=2.2):
    return lambda x: yc - bow * np.abs(np.asarray(x, float) / 0.85) ** p


def _rear(yc, bow, p=2.8):
    return lambda x: yc + bow * np.abs(np.asarray(x, float) / 0.85) ** p


def _side(a, b=None):
    """half width: a beside the front seats, b behind them (the glass-fibre body grows out behind the doors)"""
    b = a if b is None else b
    return lambda y: a + (b - a) * sstep(0.00, -0.16, np.asarray(y, float)) - 0.012 * np.clip((-1.6 - np.asarray(y, float)) / 0.9, 0, 1) ** 2


if DR:
    #       height  front y, bow     half width     rear y          corner radii
    SECT = [(None, 1.425, 0.105, None, None, YT + 0.004, 0.016, 0.075, 0.080),
            (1.215, 1.402, 0.104, 0.954, 0.962, YT - 0.002, 0.018, 0.074, 0.088),
            (1.520, 1.230, 0.098, 0.941, 0.984, YT - 0.012, 0.022, 0.070, 0.110),
            (1.860, 1.042, 0.090, 0.917, 0.980, YT - 0.008, 0.028, 0.068, 0.130),
            (1.925, 1.062, 0.092, 0.922, 0.977, YT - 0.004, 0.030, 0.080, 0.135),
            (2.005, 1.176, 0.110, 0.940, 0.972, YT + 0.002, 0.032, 0.115, 0.140),
            (2.110, 1.214, 0.120, 0.946, 0.963, YT + 0.012, 0.034, 0.140, 0.150),
            (None, 1.150, 0.130, 0.912, 0.925, YT + 0.050, 0.040, 0.160, 0.165)]
    zc_roof = Spline([-2.8, -2.45, -2.0, -1.2, -0.4, 0.3, 0.8, 1.10, 1.4], [2.262, 2.318, 2.372, 2.412, 2.420, 2.410, 2.380, 2.342, 2.285])
    ROOF_FALL, ROOF_P, ROOF_X = 0.095, 2.3, 0.92
else:
    SECT = [(None, 1.425, 0.105, None, None, YT + 0.004, 0.016, 0.075, 0.078),
            (1.215, 1.402, 0.104, 0.955, 0.957, YT - 0.002, 0.017, 0.074, 0.078),
            (1.520, 1.230, 0.098, 0.941, 0.944, YT + 0.004, 0.020, 0.070, 0.080),
            (1.850, 1.046, 0.090, 0.913, 0.915, YT + 0.018, 0.024, 0.068, 0.084),
            (None, 0.984, 0.086, 0.894, 0.895, YT + 0.028, 0.026, 0.066, 0.086)]
    zc_roof = Spline([-2.6, -2.3, -1.9, -1.1, -0.3, 0.5, 0.85, 1.05, 1.3], [1.956, 1.975, 1.990, 1.998, 2.000, 1.994, 1.978, 1.955, 1.915])
    ROOF_FALL, ROOF_P, ROOF_X = 0.046, 2.6, 0.89


def T_roof(x, y):
    x = np.asarray(x, float)
    return zc_roof(y) - ROOF_FALL * np.abs(x / ROOF_X) ** ROOF_P


def _cols(yb, yc, n):
    """columns of the side stand at the same places in every outline between the door and the rear corner, close together at the door pillar"""
    a, b, c, d = 0.30, -0.30, -2.05, 16
    n1 = 20; n4 = 10; n3 = n - n1 - d - n4
    return np.concatenate([np.linspace(yb, a, n1 + 1)[:-1], np.linspace(a, b, d + 1)[:-1], np.linspace(b, c, n3 + 1)[:-1], np.linspace(c, yc, n4 + 1)])


def _sections():
    P = []; N = []; idx = None
    for z, yf, bf, sa, sb, yr, br, rf, rr in SECT:
        sd = (lambda y: side_x(y) - 0.0035) if sa is None else _side(sa, sb)
        o, n, idx = outline(_front(yf, bf), sd, _rear(yr, br), rf, rr, GH_COUNTS, ys=_cols)
        P.append(o); N.append(n)
    P = np.array(P); N = np.array(N)
    zz = np.zeros(P.shape[:2])
    for k, s in enumerate(SECT):
        zz[k] = s[0] if s[0] is not None else 0
    front = np.maximum(sstep(0.3, 0.9, N[0, :, 1]), sstep(1.05, 1.22, P[0, :, 1]))
    zz[0] = T_low(P[0, :, 0], P[0, :, 1]) - (0.008 + 0.030 * front)
    zz[1] = np.maximum(zz[1], zz[0] + 0.030)
    zz[-1] = T_roof(P[-1, :, 0], P[-1, :, 1])
    return np.concatenate([P, zz[..., None]], 2), N, idx


SEC, SECN, (GI1, GI2) = _sections()
_nom = SEC[..., 2].mean(1); GT = (_nom - _nom[0]) / (_nom[-1] - _nom[0])      # curve parameter of the outlines, 0..1
GB3, GR3 = SEC[0], SEC[-1]
GB, GR = GB3[:, :2], GR3[:, :2]
GRN = SECN[-1]
GWF = sstep(0.3, 0.9, GRN[:, 1]); GWR = sstep(0.3, 0.9, -GRN[:, 1]); GWS = 1 - GWF - GWR


def gh_wall(tau):
    return pchip(GT, SEC, np.asarray(tau, float))


GH_R = (GWF * 0.115 + GWR * 0.120 + GWS * 0.130) if DR else (GWF * 0.026 + GWR * 0.030 + GWS * 0.040)
# heights at which rows of the upper shell should lie: the groove at its foot, windows, then the bulges
_ROWZ = ([1.17, 1.182, 1.196, 1.215, 1.25, 1.31, 1.38, 1.46, 1.54, 1.62, 1.70, 1.77, 1.82, 1.86, 1.892, 1.925, 1.960, 2.000, 2.045, 2.095, 2.15, 2.20] if DR
         else [1.17, 1.182, 1.196, 1.215, 1.25, 1.31, 1.38, 1.46, 1.54, 1.62, 1.70, 1.77, 1.82, 1.862, 1.895])


def gh_rows(tauA):
    ts = np.interp(_ROWZ, _nom, GT)
    top = float(np.max(ts))
    return [np.clip(np.full(len(tauA), t / max(top + 0.02, 1e-6)), 0, 0.985) if t > 0 else np.zeros(len(tauA)) for t in np.concatenate([[0.0], ts[1:]])]


GA0, GA1 = GH_COUNTS[0], GH_COUNTS[0] + GH_COUNTS[1]                 # corner by the windscreen: first/last index
GC0, GC1 = GA1 + GH_COUNTS[2], GA1 + GH_COUNTS[2] + GH_COUNTS[3]     # rear corner




def screen_edge(i, z):
    """x, y of outline line i at height z, by straight lines between fine samples (cached)"""
    if i not in _EDGE:
        t = np.linspace(0, 1, 121)
        _EDGE[i] = np.stack([pchip(GT, SEC[:, i:i + 1], np.array([a]))[0] for a in t])
    S = _EDGE[i]
    return float(np.interp(z, S[:, 2], S[:, 0])), float(np.interp(z, S[:, 2], S[:, 1]))


_EDGE = {}

# --- the old knocks: side, y, z, half length, half height, depth ---
DENTS = ([(-1.0, -2.10, 0.560, 0.130, 0.090, 0.0100)] if DR else
         [(-1.0, -0.560, 0.640, 0.190, 0.120, 0.0150), (1.0, -1.990, 0.640, 0.150, 0.110, 0.0170), (1.0, 0.420, 0.560, 0.120, 0.080, 0.0070), (-1.0, 1.760, 0.610, 0.100, 0.070, 0.0090)])


def dent(x, y, z):
    """how far the skin is pushed in, metres"""
    d = 0.0
    for sx, yc, zc, a, b, h in DENTS:
        if x * sx > 0:
            q = ((y - yc) / a) ** 2 + ((z - zc) / b) ** 2
            if q < 1:
                d += h * (1 - q) ** 2
    return d


def flare(y, z):
    """the edge of a wheel arch is rolled outwards by a few millimetres"""
    yw = YW if y > 0 else -YW
    d = ((y - yw) ** 2 + (z - ZA) ** 2) ** 0.5 - RA
    if d > 0.046:
        return 0.0
    t = min(1.0, max(0.0, (0.046 - d) / 0.030)); t = t * t * (3 - 2 * t)
    return 0.010 * t


# --- the pressed field in the side of the plain box (errand), where a posher van has windows ---
FIELD = None if DR else (-2.150, -0.120, 1.268, 1.770, 0.060, 0.0055)          # y0, y1, z0, z1, corner radius, depth
