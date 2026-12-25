"""Design curves of the Wade Pip: a small upright three-door hatch of the early eighties. Pure numpy.
Blender axes: X right, Y nose, Z up, metres. Low shell (below the glass) + greenhouse shell. The bumpers are parts of their own
(parts.py) and stand in front of the shell; the swage of the bonnet, the rolled arch edges and one old dent are made in body.sculpt()."""
import numpy as np
from common import Spline, softramp, sstep, outline, unit

YF, YR = 1.785, -1.715          # foremost and rearmost point of the bumpers
YP, YT = 1.712, -1.662          # front panel and tail panel behind them
YW = 1.125                      # wheel centres +-
ZW, RT = 0.285, 0.285
TW = 0.165                      # tyre width
XW = 0.655
RA, ZA = 0.354, 0.306           # arch opening: radius and height of its centre (it stands a little higher than new)

# --- lower body plan ---
side_x = Spline([-2.0, -1.66, -1.3, -0.8, -0.2, 0.4, 0.9, 1.35, 1.6, 1.8, 2.0],
                [0.718, 0.740, 0.757, 0.768, 0.772, 0.770, 0.763, 0.748, 0.733, 0.716, 0.695])


def front_y(x):
    x = np.asarray(x, float)
    return YP - 0.052 * np.abs(x / 0.74) ** 2.5


def rear_y(x):
    x = np.asarray(x, float)
    return YT + 0.030 * np.abs(x / 0.74) ** 2.6


LOW_COUNTS = (18, 10, 96, 10, 18)
C0, N0, (LI1, LI2) = outline(front_y, side_x, rear_y, 0.100, 0.080, LOW_COUNTS)
WF = sstep(0.25, 0.92, N0[:, 1])       # front weight
WR = sstep(0.25, 0.92, -N0[:, 1])      # rear weight
WS = 1 - WF - WR

# height of the body's top edge along the side: bonnet edge falling to the nose, low belt line, then the tail
z_sh = Spline([-2.0, -1.66, -1.2, -0.6, 0.0, 0.6, 0.8, 1.1, 1.4, 1.62, 1.72, 2.0],
              [0.892, 0.888, 0.882, 0.875, 0.867, 0.857, 0.850, 0.822, 0.783, 0.745, 0.724, 0.65])
crown = Spline([-2.0, -1.6, -1.2, 0.0, 0.7, 1.1, 1.5, 1.72, 2.0],
               [0.010, 0.012, 0.018, 0.026, 0.034, 0.032, 0.024, 0.014, 0.010])

# swage: the middle of the bonnet stands seven millimetres higher, folded along two lines that run together towards the nose
SW_X = Spline([0.6, 0.85, 1.2, 1.55, 1.8], [0.400, 0.385, 0.350, 0.310, 0.290])
SW_H = 0.0075


def swage(x, y):
    x = np.abs(np.asarray(x, float)); y = np.asarray(y, float)
    return SW_H * sstep(1.665, 1.560, y) * sstep(0.70, 0.80, y) * sstep(SW_X(y) + 0.011, SW_X(y) - 0.011, x)


def T_low(x, y):
    x = np.asarray(x, float); y = np.asarray(y, float)
    xs = side_x(y) - 0.02
    q = np.clip(np.abs(x) / xs, 0, 1.3)
    return z_sh(y) + crown(y) * (1 - q ** 2.4) + swage(x, y)


# heights where something happens; mesh rows are laid exactly on these
ZC = 0.722                     # the crease along the flank
F_LEV = [0.0, 0.245, 0.285, 0.320, 0.350, 0.380, 0.415, 0.450, 0.485, 0.510, 0.532, 0.550, 0.570, 0.590, 0.612, 0.634, 0.655, 0.672, 0.686, 0.698]
R_LEV = [0.0, 0.275, 0.305, 0.335, 0.365, 0.400, 0.440, 0.475, 0.505, 0.530, 0.560, 0.590, 0.620, 0.650, 0.690, 0.725, 0.760, 0.795, 0.825, 0.850]
S_LEV = [0.0, 0.222, 0.248, 0.268, 0.292, 0.330, 0.375, 0.425, 0.475, 0.525, 0.575, 0.625, 0.665, 0.695, ZC - 0.012, ZC - 0.004, ZC + 0.0005, ZC + 0.005, ZC + 0.014, 0.780]


def off_side(z, zs):
    o = 0.105 * softramp(z - ZC, 0.008)             # above the crease the flank leans in
    o = o + 0.0062 * sstep(ZC - 0.004, ZC + 0.005, z)   # the crease itself: a fold, the lower panel stands six millimetres proud
    o = o + 0.030 * softramp(ZC - z, 0.10)          # below it a slight crown, then it tucks under
    o = o + 0.095 * softramp(0.43 - z, 0.08)
    o = o + 0.30 * softramp(0.262 - z, 0.012)
    return o


def off_front(z, zs):
    o = 0.085 * softramp(z - 0.53, 0.03)            # lamps and grille lean back a little
    o = o + 0.16 * softramp(0.36 - z, 0.05)         # apron
    o = o + 0.30 * softramp(0.250 - z, 0.02)
    return o


def off_rear(z, zs):
    o = 0.050 * softramp(z - 0.53, 0.04)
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
    cabin = sstep(0.86, 0.62, y) * sstep(-1.75, -1.60, y)
    rs = 0.0155 * (1 - cabin) + 0.0095 * cabin
    return WF * 0.018 + WR * 0.009 + WS * rs


# --- greenhouse ---
GH_COUNTS = (14, 8, 52, 8, 14)


def gb_front(x):   # windscreen base in plan
    return 0.772 - 0.108 * np.abs(np.asarray(x, float) / 0.73) ** 2.3


def gb_rear(x):    # foot of the tailgate glass
    return -1.632 + 0.026 * np.abs(np.asarray(x, float) / 0.73) ** 2.6


def gb_side(y):
    return side_x(y) - 0.040


GB, GBN, (GI1, GI2) = outline(gb_front, gb_side, gb_rear, 0.045, 0.070, GH_COUNTS)

roof_side = Spline([-1.65, -1.4, -0.9, -0.4, 0.1, 0.4], [0.594, 0.604, 0.616, 0.619, 0.611, 0.598])


def gr_front(x):
    return 0.252 - 0.050 * np.abs(np.asarray(x, float) / 0.6) ** 2.3


def gr_rear(x):
    return -1.524 + 0.024 * np.abs(np.asarray(x, float) / 0.6) ** 2.6


GR, GRN, _ = outline(gr_front, roof_side, gr_rear, 0.048, 0.066, GH_COUNTS)

zc_roof = Spline([-1.85, -1.50, -1.2, -0.7, -0.2, 0.05, 0.225, 0.45, 0.75],
                 [1.312, 1.342, 1.360, 1.377, 1.380, 1.374, 1.363, 1.328, 1.255])


def T_roof(x, y):
    x = np.asarray(x, float)
    return zc_roof(y) - 0.024 * np.abs(x / 0.6) ** 2.4


GBZ = T_low(GB[:, 0], GB[:, 1]) - 0.010
GRZ = T_roof(GR[:, 0], GR[:, 1])
GB3 = np.concatenate([GB, GBZ[:, None]], 1)
GR3 = np.concatenate([GR, GRZ[:, None]], 1)
GWF = sstep(0.3, 0.9, GRN[:, 1]); GWR = sstep(0.3, 0.9, -GRN[:, 1]); GWS = 1 - GWF - GWR
GBULGE = GWF * 0.013 + GWR * 0.009 + GWS * 0.010
GN3 = np.concatenate([(GBN + GRN) * 0.5, np.zeros((len(GB), 1))], 1)


def gh_wall(tau):
    t = tau[:, None]
    return (1 - t) * GB3 + t * GR3 + (GBULGE[:, None] * 4 * t * (1 - t)) * GN3


GH_R = GWF * 0.018 + GWR * 0.020 + GWS * 0.022

GA0, GA1 = GH_COUNTS[0], GH_COUNTS[0] + GH_COUNTS[1]                 # A corner start/end index
GC0, GC1 = GA1 + GH_COUNTS[2], GA1 + GH_COUNTS[2] + GH_COUNTS[3]     # C corner start/end index

# --- the old knocks ---
DENT = (-1.0, -1.545, 0.610, 0.115, 0.085, 0.0125)                   # side, y, z, half length, half height, depth: left rear wing
DENT2 = (-1.0, -0.020, 0.425, 0.090, 0.060, 0.0050)                  # left door, hardly to be seen


def dent(x, y, z):
    """how far the skin is pushed in, metres"""
    d = 0.0
    for sx, yc, zc, a, b, h in (DENT, DENT2):
        if x * sx > 0:
            q = ((y - yc) / a) ** 2 + ((z - zc) / b) ** 2
            if q < 1:
                d += h * (1 - q) ** 2
    return d


def flare(y, z):
    """the edge of a wheel arch is rolled outwards by a few millimetres"""
    yw = YW if y > 0 else -YW
    d = ((y - yw) ** 2 + (z - ZA) ** 2) ** 0.5 - RA
    if d > 0.034:
        return 0.0
    t = min(1.0, max(0.0, (0.034 - d) / 0.022)); t = t * t * (3 - 2 * t)
    return 0.0065 * t
