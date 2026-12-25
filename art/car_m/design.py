"""Design curves of the Folk Bogey: a square, cheeky three-door hot hatch of the middle eighties, every corner rubbed round by hand. Pure numpy.
Blender axes: X right, Y nose, Z up, metres. Low shell (below the glass) + greenhouse shell. The bumpers are parts of their own
(parts.py) and stand in front of the shell; the swage of the bonnet and the rolled arch edges are made in body.sculpt()."""
import numpy as np
from common import Spline, softramp, sstep, outline, unit

YF, YR = 2.008, -1.968          # foremost and rearmost point of the bumpers; the two thin tail pipes end at -1.980
YP, YT = 1.928, -1.898          # front panel and tail panel behind them
YW = 1.235                      # wheel centres +-
ZW, RT = 0.300, 0.300
TW = 0.185                      # tyre width
XW = 0.710
RA, ZA = 0.369, 0.316           # arch opening: radius and height of its centre

# --- lower body plan ---
side_x = Spline([-2.3, -1.9, -1.55, -1.1, -0.4, 0.4, 1.0, 1.5, 1.8, 2.0, 2.3],
                [0.762, 0.799, 0.816, 0.827, 0.832, 0.830, 0.823, 0.809, 0.793, 0.777, 0.745])


def front_y(x):
    x = np.asarray(x, float)
    return YP - 0.046 * np.abs(x / 0.79) ** 2.6


def rear_y(x):
    x = np.asarray(x, float)
    return YT + 0.026 * np.abs(x / 0.80) ** 2.6


LOW_COUNTS = (18, 12, 100, 12, 18)
C0, N0, (LI1, LI2) = outline(front_y, side_x, rear_y, 0.150, 0.135, LOW_COUNTS)
WF = sstep(0.25, 0.92, N0[:, 1])       # front weight
WR = sstep(0.25, 0.92, -N0[:, 1])      # rear weight
WS = 1 - WF - WR

# height of the body's top edge along the side: flat bonnet, belt line climbing a little all the way to the tail
z_sh = Spline([-2.3, -1.9, -1.3, -0.6, 0.0, 0.55, 0.82, 1.1, 1.5, 1.80, 1.92, 2.3],
              [0.957, 0.950, 0.938, 0.922, 0.908, 0.895, 0.888, 0.872, 0.837, 0.801, 0.783, 0.71])
crown = Spline([-2.3, -1.9, -1.4, 0.0, 0.80, 1.2, 1.6, 1.92, 2.3],
               [0.008, 0.011, 0.017, 0.026, 0.033, 0.033, 0.027, 0.015, 0.008])

# swage: the middle of the bonnet stands eight millimetres higher, folded along two lines that run together a little towards the nose
SW_X = Spline([0.6, 0.9, 1.3, 1.7, 2.0], [0.530, 0.520, 0.492, 0.455, 0.430])
SW_H = 0.0080


def swage(x, y):
    x = np.abs(np.asarray(x, float)); y = np.asarray(y, float)
    return SW_H * sstep(1.855, 1.735, y) * sstep(0.76, 0.87, y) * sstep(SW_X(y) + 0.012, SW_X(y) - 0.012, x)


def T_low(x, y):
    x = np.asarray(x, float); y = np.asarray(y, float)
    xs = side_x(y) - 0.02
    q = np.clip(np.abs(x) / xs, 0, 1.3)
    return z_sh(y) + crown(y) * (1 - q ** 2.6) + swage(x, y)


# heights where something happens; mesh rows are laid exactly on these
ZC = 0.738                     # the crease that runs right round the car, just above the wheels
F_LEV = [0.0, 0.245, 0.285, 0.320, 0.350, 0.380, 0.415, 0.450, 0.485, 0.515, 0.540, 0.565, 0.595, 0.630, 0.665, 0.695, ZC - 0.012, ZC - 0.004, ZC + 0.0005, ZC + 0.005, 0.7525, 0.757]
R_LEV = [0.0, 0.275, 0.305, 0.335, 0.365, 0.400, 0.440, 0.475, 0.505, 0.530, 0.548, 0.590, 0.620, 0.650, 0.685, ZC - 0.012, ZC - 0.004, ZC + 0.0005, ZC + 0.005, 0.785, 0.835, 0.897]
S_LEV = [0.0, 0.222, 0.248, 0.268, 0.292, 0.330, 0.375, 0.425, 0.475, 0.525, 0.575, 0.620, 0.655, 0.685, 0.708, ZC - 0.012, ZC - 0.004, ZC + 0.0005, ZC + 0.005, ZC + 0.014, 0.790, 0.835]


def fold(z):
    return 0.0068 * sstep(ZC - 0.004, ZC + 0.005, z)        # the crease: the lower panel stands seven millimetres proud


def off_side(z, zs):
    o = fold(z) + 0.110 * softramp(z - ZC, 0.008)           # above the crease the flank leans in
    o = o + 0.026 * softramp(ZC - z, 0.10)                  # below it a slight crown, then it tucks under
    o = o + 0.090 * softramp(0.43 - z, 0.08)
    o = o + 0.30 * softramp(0.262 - z, 0.012)
    return o


def off_front(z, zs):
    o = fold(z) + 0.060 * softramp(z - 0.545, 0.03)         # the face stands almost upright
    o = o + 0.14 * softramp(0.36 - z, 0.05)                 # apron
    o = o + 0.30 * softramp(0.250 - z, 0.02)
    return o


def off_rear(z, zs):
    o = fold(z) + 0.115 * softramp(z - ZC, 0.012)
    o = o + 0.30 * softramp(0.345 - z, 0.03)
    return o


def low_off(z, zs):
    """Inward offset for each outline sample at heights z (Nu,)."""
    return WF * off_front(z, zs) + WR * off_rear(z, zs) + WS * off_side(z, zs)


Z_BOT = WS * 0.205 + WF * 0.218 + WR * 0.255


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
        rows.append(np.clip((z - Z_BOT) / (ZS - Z_BOT) / tauA, 0, 0.99))
    return rows


def low_fillet_r():
    y = C0[:, 1]
    cabin = sstep(0.97, 0.74, y) * sstep(-1.95, -1.80, y)
    rs = 0.0300 * (1 - cabin) + 0.0120 * cabin
    return WF * 0.026 + WR * 0.020 + WS * rs


# --- greenhouse ---
GH_COUNTS = (14, 10, 56, 10, 14)


def gb_front(x):   # windscreen base in plan
    return 0.886 - 0.118 * np.abs(np.asarray(x, float) / 0.78) ** 2.3


def gb_rear(x):    # foot of the tailgate glass
    return -1.822 + 0.030 * np.abs(np.asarray(x, float) / 0.77) ** 2.6


def gb_side(y):
    return side_x(y) - 0.051


GB, GBN, (GI1, GI2) = outline(gb_front, gb_side, gb_rear, 0.060, 0.135, GH_COUNTS)

roof_side = Spline([-1.85, -1.6, -1.1, -0.5, 0.1, 0.5], [0.628, 0.641, 0.656, 0.660, 0.652, 0.636])


def gr_front(x):
    return 0.362 - 0.054 * np.abs(np.asarray(x, float) / 0.63) ** 2.3


def gr_rear(x):
    return -1.560 + 0.030 * np.abs(np.asarray(x, float) / 0.63) ** 2.6


GR, GRN, _ = outline(gr_front, roof_side, gr_rear, 0.066, 0.125, GH_COUNTS)

zc_roof = Spline([-2.0, -1.56, -1.3, -0.8, -0.3, 0.05, 0.33, 0.55, 0.85],
                 [1.290, 1.351, 1.373, 1.394, 1.400, 1.396, 1.380, 1.348, 1.270])


def T_roof(x, y):
    x = np.asarray(x, float)
    return zc_roof(y) - 0.026 * np.abs(x / 0.63) ** 2.6


GBZ = T_low(GB[:, 0], GB[:, 1]) - 0.010
GRZ = T_roof(GR[:, 0], GR[:, 1])
GB3 = np.concatenate([GB, GBZ[:, None]], 1)
GR3 = np.concatenate([GR, GRZ[:, None]], 1)
GWF = sstep(0.3, 0.9, GRN[:, 1]); GWR = sstep(0.3, 0.9, -GRN[:, 1]); GWS = 1 - GWF - GWR
GBULGE = GWF * 0.014 + GWR * 0.010 + GWS * 0.011
GN3 = np.concatenate([(GBN + GRN) * 0.5, np.zeros((len(GB), 1))], 1)


def gh_wall(tau):
    t = tau[:, None]
    return (1 - t) * GB3 + t * GR3 + (GBULGE[:, None] * 4 * t * (1 - t)) * GN3


GH_R = GWF * 0.028 + GWR * 0.036 + GWS * 0.042

GA0, GA1 = GH_COUNTS[0], GH_COUNTS[0] + GH_COUNTS[1]                 # A corner start/end index
GC0, GC1 = GA1 + GH_COUNTS[2], GA1 + GH_COUNTS[2] + GH_COUNTS[3]     # C corner start/end index


def flare(y, z):
    """the edge of a wheel arch swells outwards by nine millimetres; the wide black lip (parts.py) sits on it"""
    yw = YW if y > 0 else -YW
    d = ((y - yw) ** 2 + (z - ZA) ** 2) ** 0.5 - RA
    if d > 0.052:
        return 0.0
    t = min(1.0, max(0.0, (0.052 - d) / 0.036)); t = t * t * (3 - 2 * t)
    return 0.0090 * t
