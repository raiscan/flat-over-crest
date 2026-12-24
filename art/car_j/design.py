"""Design curves of the Sorak Baram: a small hatchback core; the arch boxes, scoops, sills and wings are separate parts (aero.py).
Blender axes: X right, Y nose, Z up, metres. Low shell (below the glass) + greenhouse shell."""
import numpy as np
from common import Spline, softramp, sstep, outline, unit

YF, YR = 2.062, -1.945          # foremost and rearmost point of the bumper skins (the splitter reaches further)
YW = 1.315                      # wheel centres +-
ZW, RT = 0.325, 0.325
RA = 0.392                      # arch opening radius
XW = 0.810
XFACE = 0.9375                  # flat outer face of the arch boxes

side_x = Spline([-2.2, -1.95, -1.6, -1.0, -0.3, 0.4, 1.0, 1.5, 1.9, 2.2],
                [0.752, 0.776, 0.796, 0.812, 0.818, 0.816, 0.811, 0.806, 0.794, 0.770])


def front_y(x):
    x = np.asarray(x, float)
    return YF - 0.125 * np.abs(x / 0.8) ** 2.3


def rear_y(x):
    x = np.asarray(x, float)
    return YR + 0.075 * np.abs(x / 0.8) ** 2.4


LOW_COUNTS = (22, 12, 104, 12, 22)
C0, N0, (LI1, LI2) = outline(front_y, side_x, rear_y, 0.150, 0.130, LOW_COUNTS)
WF = sstep(0.25, 0.92, N0[:, 1])       # front weight
WR = sstep(0.25, 0.92, -N0[:, 1])      # rear weight
WS = 1 - WF - WR
CF = sstep(1.55, 1.75, C0[:, 1])
CR = sstep(-1.60, -1.76, C0[:, 1])

# top edge along the side: short bonnet, then a belt line that climbs to the tail
z_sh = Spline([-2.2, -1.9, -1.5, -1.0, -0.4, 0.2, 0.7, 0.95, 1.3, 1.65, 1.9, 2.2],
              [1.006, 1.004, 0.999, 0.986, 0.966, 0.944, 0.927, 0.917, 0.892, 0.858, 0.827, 0.780])
crown = Spline([-2.2, -1.9, -1.4, 0.0, 0.7, 1.2, 1.7, 2.0, 2.2],
               [0.012, 0.014, 0.020, 0.030, 0.042, 0.052, 0.046, 0.034, 0.026])
# raised middle of the bonnet, narrowing to the nose
BUL_X = Spline([0.6, 0.85, 1.2, 1.6, 1.95, 2.2], [0.60, 0.565, 0.500, 0.415, 0.340, 0.29])


def bonnet_bulge(x, y):
    x = np.abs(np.asarray(x, float)); y = np.asarray(y, float)
    a = 0.026 * sstep(1.99, 1.66, y) * sstep(0.70, 0.92, y)
    return a * sstep(BUL_X(y) + 0.030, BUL_X(y) - 0.005, x)


def T_low(x, y):
    x = np.asarray(x, float); y = np.asarray(y, float)
    xs = side_x(y) - 0.03
    q = np.clip(np.abs(x) / xs, 0, 1.3)
    return z_sh(y) + crown(y) * (1 - q ** 2.4) + bonnet_bulge(x, y)


# heights where something happens; mesh rows are laid exactly on these
ZF_CUT = 0.668                 # shut line bumper / wing
ZR_CUT = 0.600
F_LEV = [0.0, 0.215, 0.250, 0.300, 0.350, 0.400, 0.450, 0.500, 0.560, 0.615, 0.648, 0.664, 0.672, 0.688, 0.708, 0.728, 0.746, 0.765, 0.785]
R_LEV = [0.0, 0.425, 0.455, 0.490, 0.525, 0.560, 0.582, 0.592, 0.600, 0.608, 0.618, 0.640, 0.680, 0.730, 0.780, 0.825, 0.865, 0.900, 0.935]
S_LEV = [0.0, 0.200, 0.225, 0.250, 0.280, 0.315, 0.360, 0.410, 0.460, 0.510, 0.560, 0.610, 0.655, 0.690, 0.704, 0.718, 0.735, 0.780, 0.840]


def hollow(z):
    """the flank under the waist edge falls inwards, runs upright and comes out again at the sill"""
    a = 0.42 * softramp(0.706 - z, 0.010)
    return 0.088 - softramp(0.088 - a, 0.045)


def off_side(z, zs, y):
    o = 0.135 * softramp(z - 0.716, 0.016)
    m = 1 - sstep(1.25, 1.62, np.abs(y))
    o = o + m * (hollow(z) - 0.060 * sstep(0.345, 0.235, z)) + (1 - m) * 0.05 * softramp(0.70 - z, 0.02)
    o = o + 0.45 * softramp(0.205 - z, 0.012)
    return o


def off_front(z, zs):
    o = 0.30 * softramp(z - 0.634, 0.045)           # nose panel leans back above the bumper edge
    o = o + 0.16 * softramp(0.235 - z, 0.020)       # chin
    o = o + 0.07 * softramp(0.47 - z, 0.05)
    return o


def off_rear(z, zs):
    o = 0.034 * sstep(0.592, 0.618, z)              # tailgate stands back from the bumper
    o = o + 0.05 * softramp(z - 0.62, 0.02) + 0.42 * softramp(z - 0.905, 0.012)
    o = o + 0.30 * softramp(0.455 - z, 0.020)
    return o


def low_off(z, zs):
    y = C0[:, 1]
    wrap = CR * 0.012 * sstep(0.592, 0.618, z) * WS
    return WF * off_front(z, zs) + WR * off_rear(z, zs) + WS * off_side(z, zs, y) + wrap


Z_BOT = WS * (0.185 + 0.120 * CR - 0.019 * CF) + WF * 0.166 + WR * 0.405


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
    rows = []
    wf = WF + CF * WS; wr = WR + CR * WS; ws = 1 - wf - wr
    prev = None
    for f, r, s in zip(F_LEV, R_LEV, S_LEV):
        z = wf * f + wr * r + ws * s if f > 0 else Z_BOT
        t = np.clip((z - Z_BOT) / (ZS - Z_BOT) / tauA, 0, 0.985)
        if prev is not None:
            t = np.maximum(t, prev + 0.004)
        rows.append(np.minimum(t, 0.995)); prev = t
    return rows


def low_fillet_r():
    y = C0[:, 1]
    cabin = sstep(0.98, 0.76, y) * sstep(-1.90, -1.75, y)
    rs = 0.030 * (1 - cabin) + 0.012 * cabin
    return WF * 0.026 + WR * 0.012 + WS * rs


# --- greenhouse ---
GH_COUNTS = (14, 8, 60, 8, 14)


def gb_front(x):   # windscreen base in plan
    return 0.965 - 0.215 * np.abs(np.asarray(x, float) / 0.78) ** 2.2


def gb_rear(x):    # foot of the tailgate glass
    return -1.838 + 0.085 * np.abs(np.asarray(x, float) / 0.78) ** 2.4


def gb_side(y):
    return side_x(y) - 0.066


GB, GBN, (GI1, GI2) = outline(gb_front, gb_side, gb_rear, 0.05, 0.085, GH_COUNTS)

roof_side = Spline([-1.7, -1.4, -0.9, -0.4, 0.1, 0.4], [0.556, 0.575, 0.594, 0.600, 0.592, 0.576])


def gr_front(x):
    return 0.150 - 0.095 * np.abs(np.asarray(x, float) / 0.6) ** 2.2


def gr_rear(x):
    return -1.590 + 0.055 * np.abs(np.asarray(x, float) / 0.6) ** 2.4


GR, GRN, _ = outline(gr_front, roof_side, gr_rear, 0.055, 0.080, GH_COUNTS)

zc_roof = Spline([-1.9, -1.6, -1.2, -0.7, -0.2, 0.0, 0.13, 0.4, 0.7],
                 [1.232, 1.276, 1.320, 1.352, 1.366, 1.361, 1.349, 1.290, 1.190])


def T_roof(x, y):
    x = np.asarray(x, float)
    return zc_roof(y) - 0.036 * np.abs(x / 0.6) ** 2.4


GBZ = T_low(GB[:, 0], GB[:, 1]) - 0.010
GRZ = T_roof(GR[:, 0], GR[:, 1])
GB3 = np.concatenate([GB, GBZ[:, None]], 1)
GR3 = np.concatenate([GR, GRZ[:, None]], 1)
GWF = sstep(0.3, 0.9, GRN[:, 1]); GWR = sstep(0.3, 0.9, -GRN[:, 1]); GWS = 1 - GWF - GWR
GBULGE = GWF * 0.017 + GWR * 0.012 + GWS * 0.014
GN3 = np.concatenate([(GBN + GRN) * 0.5, np.zeros((len(GB), 1))], 1)


def gh_wall(tau):
    t = tau[:, None]
    return (1 - t) * GB3 + t * GR3 + (GBULGE[:, None] * 4 * t * (1 - t)) * GN3


GH_R = GWF * 0.022 + GWR * 0.024 + GWS * 0.030

GA0, GA1 = GH_COUNTS[0], GH_COUNTS[0] + GH_COUNTS[1]                 # A corner start/end index
GC0, GC1 = GA1 + GH_COUNTS[2], GA1 + GH_COUNTS[2] + GH_COUNTS[3]     # C corner start/end index
