"""Design curves of the Maypole Twostep: a tall, calm electric fastback. Flat sides with two long folded edges, a high belt line, a square closed chest, a window
that runs down into a short sharp tail. Black skirts, arch rims, scoop and lamps are separate parts (aero.py).
Blender axes: X right, Y nose, Z up, metres. Low shell (below the glass) + greenhouse shell."""
import numpy as np
from common import Spline, softramp, sstep, outline, unit

YF, YR = 2.268, -2.262          # foremost and rearmost point of the skins (chin and heel reach further)
YW = 1.3675                     # wheel centres +-
ZW, RT = 0.335, 0.335
RA = 0.398                      # arch opening radius
XW = 0.800
XFACE = 0.935                   # outer face of the arch rims

side_x = Spline([-2.4, -2.1, -1.75, -1.37, -0.8, 0.0, 0.7, 1.37, 1.8, 2.1, 2.4],
                [0.836, 0.862, 0.884, 0.894, 0.893, 0.888, 0.889, 0.892, 0.881, 0.864, 0.840])


def front_y(x):
    x = np.asarray(x, float)
    return YF - 0.105 * np.abs(x / 0.85) ** 2.6


def rear_y(x):
    x = np.asarray(x, float)
    return YR + 0.090 * np.abs(x / 0.85) ** 2.5


LOW_COUNTS = (24, 12, 110, 12, 24)
C0, N0, (LI1, LI2) = outline(front_y, side_x, rear_y, 0.165, 0.140, LOW_COUNTS)
WF = sstep(0.25, 0.92, N0[:, 1])       # front weight
WR = sstep(0.25, 0.92, -N0[:, 1])      # rear weight
WS = 1 - WF - WR
CF = sstep(1.70, 1.92, C0[:, 1])
CR = sstep(-1.80, -1.98, C0[:, 1])

# top edge along the side: a high bonnet, then a belt line that climbs to the tail
z_sh = Spline([-2.45, -2.2, -1.9, -1.5, -1.0, -0.4, 0.2, 0.8, 1.2, 1.6, 1.95, 2.2, 2.45],
              [1.090, 1.084, 1.073, 1.056, 1.032, 1.004, 0.979, 0.958, 0.943, 0.922, 0.896, 0.872, 0.836])
crown = Spline([-2.4, -2.1, -1.6, 0.0, 0.9, 1.4, 1.9, 2.2, 2.4],
               [0.012, 0.014, 0.020, 0.030, 0.050, 0.056, 0.048, 0.034, 0.026])
# raised middle of the bonnet: two long folds that run together towards the nose
BUL_X = Spline([0.7, 1.0, 1.4, 1.8, 2.15, 2.4], [0.640, 0.612, 0.560, 0.500, 0.445, 0.41])


def bonnet_bulge(x, y):
    x = np.abs(np.asarray(x, float)); y = np.asarray(y, float)
    a = 0.017 * sstep(2.22, 1.80, y) * sstep(0.72, 0.98, y)
    return a * sstep(BUL_X(y) + 0.030, BUL_X(y) - 0.005, x)


def T_low(x, y):
    x = np.asarray(x, float); y = np.asarray(y, float)
    xs = side_x(y) - 0.03
    q = np.clip(np.abs(x) / xs, 0, 1.3)
    return z_sh(y) + crown(y) * (1 - q ** 2.4) + bonnet_bulge(x, y)


# the two folded edges of the flank, both climbing a little towards the tail
z_up = Spline([-2.4, -1.5, 0.0, 1.4, 2.4], [0.975, 0.942, 0.876, 0.822, 0.786])
z_lo = Spline([-2.4, -1.5, 0.0, 1.4, 2.4], [0.560, 0.536, 0.492, 0.466, 0.452])
ZK = 0.348                     # top of the black skirts

# heights where something happens; mesh rows are laid exactly on these
ZF_CUT = 0.590                 # shut line bumper / wing
ZR_CUT = 0.690
F_LEV = [0.0, 0.225, 0.255, 0.300, 0.335, 0.346, 0.352, 0.380, 0.430, 0.485, 0.545, 0.580, 0.590, 0.600, 0.624, 0.655, 0.700, 0.745, 0.778, 0.802, 0.816]
R_LEV = [0.0, 0.345, 0.370, 0.395, 0.420, 0.432, 0.440, 0.480, 0.540, 0.600, 0.650, 0.680, 0.690, 0.700, 0.720, 0.780, 0.850, 0.930, 0.985, 1.020, 1.045]
S_FIX = [0.0, 0.225, 0.250, 0.280, 0.315, 0.336, 0.346, 0.352]
S_REL = [(0, 0.55), (0, 0.85), (1, 0.0), (1, 0.10), (1, 0.28), (1, 0.48), (1, 0.68), (1, 0.86), (1, 0.95), (2, 0.0), (2, 0.12), (2, 0.40), (2, 0.72)]


def side_level(k, y):
    """height of mesh row k along the flank: fixed at the skirt, then between the folds"""
    if k < len(S_FIX):
        return np.full_like(y, S_FIX[k])
    zone, t = S_REL[k - len(S_FIX)]
    a, b = {0: (0.352 + 0 * y, z_lo(y)), 1: (z_lo(y), z_up(y)), 2: (z_up(y), z_sh(y))}[zone]
    return a + (b - a) * t


def off_side(z, zs, y):
    u, l = z_up(y), z_lo(y)
    t = np.clip((z - l) / (u - l), 0, 1)
    o = 0.62 * softramp(z - u, 0.006)                                   # shoulder leans in to the glass
    o = o + 0.021 * 4 * t * (1 - t)                              # a long, shallow hollow between the folds
    o = o + 0.46 * softramp(l - z, 0.006)                               # below the low fold the flank tucks in ..
    o = o - 0.036 * sstep(0.354, 0.342, z)                              # .. and the skirt stands out again
    o = o + 0.55 * softramp(0.250 - z, 0.012)
    return o


def off_front(z, zs):
    o = 0.055 * softramp(z - 0.36, 0.05) + 0.80 * softramp(z - 0.822, 0.016)
    o = o - 0.018 * sstep(0.354, 0.342, z) + 0.40 * softramp(0.262 - z, 0.020)
    return o


def off_rear(z, zs):
    o = 0.040 * sstep(0.684, 0.702, z) + 0.13 * softramp(z - 0.69, 0.02)     # the tailgate stands back from the bumper and leans in ..
    o = o - 0.075 * sstep(0.985, 1.062, z)                                   # .. up to a sharp lip
    o = o - 0.012 * sstep(0.442, 0.430, z) + 0.45 * softramp(0.395 - z, 0.020)
    return o


def low_off(z, zs):
    y = C0[:, 1]
    return WF * off_front(z, zs) + WR * off_rear(z, zs) + WS * off_side(z, zs, y)


Z_BOT = WS * (0.205 + 0.115 * CR - 0.004 * CF) + WF * 0.200 + WR * 0.325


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
    for k, (f, r) in enumerate(zip(F_LEV, R_LEV)):
        z = wf * f + wr * r + ws * side_level(k, C0[:, 1]) if k else Z_BOT
        t = np.clip((z - Z_BOT) / (ZS - Z_BOT) / tauA, 0, 0.985)
        if prev is not None:
            t = np.maximum(t, prev + 0.004)
        rows.append(np.minimum(t, 0.995)); prev = t
    return rows


def low_fillet_r():
    y = C0[:, 1]
    cabin = sstep(0.98, 0.76, y) * sstep(-2.05, -1.90, y)
    rs = 0.030 * (1 - cabin) + 0.012 * cabin
    return WF * 0.030 + WR * 0.007 + WS * rs


# --- greenhouse ---
GH_COUNTS = (14, 8, 66, 8, 14)


def gb_front(x):   # windscreen base in plan
    return 1.020 - 0.215 * np.abs(np.asarray(x, float) / 0.80) ** 2.2


def gb_rear(x):    # foot of the tailgate glass
    return -1.985 + 0.075 * np.abs(np.asarray(x, float) / 0.78) ** 2.4


def gb_side(y):
    return side_x(y) - 0.098 - 0.060 * sstep(-0.9, -2.1, y)


GB, GBN, (GI1, GI2) = outline(gb_front, gb_side, gb_rear, 0.05, 0.120, GH_COUNTS)

roof_side = Spline([-1.7, -1.3, -0.9, -0.4, 0.1, 0.5], [0.540, 0.578, 0.606, 0.622, 0.620, 0.602])


def gr_front(x):
    return 0.300 - 0.095 * np.abs(np.asarray(x, float) / 0.6) ** 2.2


def gr_rear(x):
    return -1.200 + 0.045 * np.abs(np.asarray(x, float) / 0.6) ** 2.4


GR, GRN, _ = outline(gr_front, roof_side, gr_rear, 0.055, 0.080, GH_COUNTS)

zc_roof = Spline([-1.9, -1.5, -1.2, -0.9, -0.5, -0.1, 0.12, 0.28, 0.5, 0.8],
                 [1.215, 1.312, 1.366, 1.402, 1.428, 1.432, 1.424, 1.410, 1.355, 1.24])


def T_roof(x, y):
    x = np.asarray(x, float)
    return zc_roof(y) - 0.034 * np.abs(x / 0.6) ** 2.4


GBZ = T_low(GB[:, 0], GB[:, 1]) - 0.010
GRZ = T_roof(GR[:, 0], GR[:, 1])
GB3 = np.concatenate([GB, GBZ[:, None]], 1)
GR3 = np.concatenate([GR, GRZ[:, None]], 1)
GWF = sstep(0.3, 0.9, GRN[:, 1]); GWR = sstep(0.3, 0.9, -GRN[:, 1]); GWS = 1 - GWF - GWR
GBULGE = GWF * 0.018 + GWR * 0.030 + GWS * 0.016
GN3 = np.concatenate([(GBN + GRN) * 0.5, np.zeros((len(GB), 1))], 1)
GN3 = unit(GN3 + np.array([0, 0, 1.0]) * GWR[:, None] * 1.6)          # the long rear window swells upwards


def gh_wall(tau):
    t = tau[:, None]
    return (1 - t) * GB3 + t * GR3 + (GBULGE[:, None] * 4 * t * (1 - t)) * GN3


GH_R = GWF * 0.022 + GWR * 0.040 + GWS * 0.030

GA0, GA1 = GH_COUNTS[0], GH_COUNTS[0] + GH_COUNTS[1]                 # A corner start/end index
GC0, GC1 = GA1 + GH_COUNTS[2], GA1 + GH_COUNTS[2] + GH_COUNTS[3]     # C corner start/end index
