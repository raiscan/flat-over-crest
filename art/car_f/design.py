"""Design curves of the Brenta Dado: upright, square-shouldered five-door hatch. Pure numpy.
Blender axes: X right, Y nose, Z up, metres. Low shell (below the glass) + greenhouse shell; the box blisters and the
bumper steps are raised out of the low shell afterwards in body.sculpt()."""
import numpy as np
from common import Spline, softramp, sstep, outline, unit

YF, YR = 2.005, -1.895          # foremost and rearmost point of the bumpers
YW = 1.24                       # wheel centres +-
ZW, RT = 0.315, 0.315
RA = 0.3885                      # arch opening radius
XW = 0.755
XFACE = 0.888                   # flat outer face of the blisters

# --- lower body plan (max outline = bumpers) ---
side_x = Spline([-2.2, -1.9, -1.5, -0.9, -0.2, 0.5, 1.1, 1.6, 1.9, 2.2],
                [0.770, 0.790, 0.806, 0.815, 0.818, 0.814, 0.806, 0.790, 0.770, 0.742])


def front_y(x):
    x = np.asarray(x, float)
    return YF - 0.085 * np.abs(x / 0.8) ** 2.6


def rear_y(x):
    x = np.asarray(x, float)
    return YR + 0.045 * np.abs(x / 0.8) ** 2.6


LOW_COUNTS = (30, 14, 170, 14, 30)
C0, N0, (LI1, LI2) = outline(front_y, side_x, rear_y, 0.150, 0.130, LOW_COUNTS)
WF = sstep(0.25, 0.92, N0[:, 1])       # front weight
WR = sstep(0.25, 0.92, -N0[:, 1])      # rear weight
WS = 1 - WF - WR
CF = sstep(1.50, 1.70, C0[:, 1])       # nose zone, wraps round to the front arch
CR = sstep(-1.50, -1.66, C0[:, 1])     # tail zone

# height of the body's top edge along the side: bonnet edge falling to the nose, belt line, then the tail
z_sh = Spline([-2.2, -1.9, -1.6, -1.2, -0.7, 0.0, 0.6, 0.95, 1.4, 1.75, 1.95, 2.2],
              [0.930, 0.926, 0.922, 0.914, 0.904, 0.892, 0.882, 0.870, 0.838, 0.803, 0.780, 0.750])
crown = Spline([-2.2, -1.9, -1.4, 0.0, 0.7, 1.2, 1.7, 2.0, 2.2],
               [0.012, 0.014, 0.020, 0.030, 0.038, 0.034, 0.022, 0.014, 0.012])

# raised middle of the bonnet
BUL_X = Spline([0.6, 0.85, 1.2, 1.6, 1.95, 2.2], [0.46, 0.45, 0.42, 0.385, 0.35, 0.33])


def bonnet_bulge(x, y):
    x = np.abs(np.asarray(x, float)); y = np.asarray(y, float)
    a = 0.024 * sstep(1.86, 1.66, y) * sstep(0.72, 0.90, y)
    return a * sstep(BUL_X(y) + 0.030, BUL_X(y) - 0.005, x)


def T_low(x, y):
    x = np.asarray(x, float); y = np.asarray(y, float)
    xs = side_x(y) - 0.03
    q = np.clip(np.abs(x) / xs, 0, 1.3)
    return z_sh(y) + crown(y) * (1 - q ** 2.4) + bonnet_bulge(x, y)


# heights where something happens; mesh rows are laid exactly on these
ZF_STEP = 0.562                # top of the front bumper
ZR_STEP = 0.560                # top of the rear bumper
F_LEV = [0.0, 0.25, 0.31, 0.36, 0.41, 0.46, 0.505, 0.535, 0.552, 0.558, 0.564, 0.570, 0.576, 0.584, 0.60, 0.625, 0.655, 0.685, 0.705]
R_LEV = [0.0, 0.29, 0.34, 0.39, 0.44, 0.49, 0.525, 0.546, 0.553, 0.559, 0.565, 0.572, 0.582, 0.60, 0.65, 0.70, 0.75, 0.80, 0.85]
S_LEV = [0.0, 0.225, 0.262, 0.300, 0.322, 0.336, 0.350, 0.375, 0.42, 0.47, 0.52, 0.565, 0.605, 0.630, 0.650, 0.670, 0.70, 0.745, 0.80]


def off_side(z, zs):
    o = 0.150 * softramp(z - 0.650, 0.020)          # above the waist crease the flank leans in
    o = o + 0.075 * softramp(0.650 - z, 0.020)      # below it, it tucks under: one long edge down the whole car
    o = o + 0.30 * softramp(0.300 - z, 0.02)
    return o


def off_front(z, zs):
    o = 0.055 * sstep(0.556, 0.578, z)              # grille panel stands back from the bumper
    o = o + 0.11 * softramp(z - 0.575, 0.012)       # and leans a little
    o = o + 0.24 * softramp(0.30 - z, 0.025)        # chin
    o = o + 0.05 * softramp(0.50 - z, 0.05)
    return o


def off_rear(z, zs):
    o = 0.040 * sstep(0.552, 0.575, z)
    o = o + 0.10 * softramp(z - 0.575, 0.012)
    o = o + 0.32 * softramp(0.36 - z, 0.025)
    return o


def low_off(z, zs):
    """Inward offset for each outline sample at heights z (Nu,)."""
    y = C0[:, 1]
    skirt = 0.030 * (1 - sstep(0.318, 0.340, z)) * sstep(-0.95, -0.80, y) * (1 - sstep(0.78, 0.92, y))
    # the bumpers reach round the corners to the arches
    wrap = (CF * 0.022 * sstep(0.556, 0.578, z) + CR * 0.018 * sstep(0.552, 0.575, z)) * WS
    return WF * off_front(z, zs) + WR * off_rear(z, zs) + WS * (off_side(z, zs) - skirt) + wrap


Z_BOT = WS * 0.200 + WF * 0.215 + WR * 0.265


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
    wf = WF + CF * WS; wr = WR + CR * WS; ws = 1 - wf - wr
    for f, r, s in zip(F_LEV, R_LEV, S_LEV):
        z = wf * f + wr * r + ws * s if f > 0 else Z_BOT
        rows.append(np.clip((z - Z_BOT) / (ZS - Z_BOT) / tauA, 0, 0.985))
    return rows


def low_fillet_r():
    y = C0[:, 1]
    cabin = sstep(0.92, 0.70, y) * sstep(-1.90, -1.75, y)
    rs = 0.026 * (1 - cabin) + 0.012 * cabin
    return WF * 0.022 + WR * 0.010 + WS * rs


# --- greenhouse ---
GH_COUNTS = (18, 8, 92, 8, 18)


def gb_front(x):   # windscreen base in plan
    return 0.775 - 0.150 * np.abs(np.asarray(x, float) / 0.78) ** 2.3


def gb_rear(x):    # foot of the tailgate glass
    return -1.803 + 0.050 * np.abs(np.asarray(x, float) / 0.78) ** 2.6


def gb_side(y):
    return side_x(y) - 0.052


GB, GBN, (GI1, GI2) = outline(gb_front, gb_side, gb_rear, 0.05, 0.085, GH_COUNTS)

roof_side = Spline([-1.7, -1.4, -0.9, -0.4, 0.1, 0.4], [0.612, 0.626, 0.640, 0.644, 0.636, 0.622])


def gr_front(x):
    return 0.180 - 0.065 * np.abs(np.asarray(x, float) / 0.6) ** 2.3


def gr_rear(x):
    return -1.578 + 0.040 * np.abs(np.asarray(x, float) / 0.6) ** 2.6


GR, GRN, _ = outline(gr_front, roof_side, gr_rear, 0.055, 0.080, GH_COUNTS)

zc_roof = Spline([-1.9, -1.55, -1.2, -0.7, -0.2, 0.05, 0.155, 0.4, 0.7],
                 [1.322, 1.352, 1.374, 1.394, 1.400, 1.393, 1.384, 1.345, 1.270])


def T_roof(x, y):
    x = np.asarray(x, float)
    return zc_roof(y) - 0.030 * np.abs(x / 0.6) ** 2.4


GBZ = T_low(GB[:, 0], GB[:, 1]) - 0.010
GRZ = T_roof(GR[:, 0], GR[:, 1])
GB3 = np.concatenate([GB, GBZ[:, None]], 1)
GR3 = np.concatenate([GR, GRZ[:, None]], 1)
GWF = sstep(0.3, 0.9, GRN[:, 1]); GWR = sstep(0.3, 0.9, -GRN[:, 1]); GWS = 1 - GWF - GWR
GBULGE = GWF * 0.015 + GWR * 0.012 + GWS * 0.012
GN3 = np.concatenate([(GBN + GRN) * 0.5, np.zeros((len(GB), 1))], 1)


def gh_wall(tau):
    t = tau[:, None]
    return (1 - t) * GB3 + t * GR3 + (GBULGE[:, None] * 4 * t * (1 - t)) * GN3


GH_R = GWF * 0.022 + GWR * 0.024 + GWS * 0.030

GA0, GA1 = GH_COUNTS[0], GH_COUNTS[0] + GH_COUNTS[1]                 # A corner start/end index
GC0, GC1 = GA1 + GH_COUNTS[2], GA1 + GH_COUNTS[2] + GH_COUNTS[3]     # C corner start/end index


# --- box blisters -------------------------------------------------------------------------------------------------
# A flat outer face, cut back by sloping planes: x <= XFACE - slope * distance, for every plane (point, direction, slope)
def _plane(p, q, slope):
    """plane whose foot is the line p -> q in side view (y, z); the outside lies to the left of p -> q"""
    dy, dz = q[0] - p[0], q[1] - p[1]; L = (dy * dy + dz * dz) ** 0.5
    return (p[0], p[1], -dz / L, dy / L, slope)


BLF = [_plane((1.62, 0.708), (1.00, 0.748), -1.0), _plane((1.00, 0.748), (0.80, 0.560), -1.0), _plane((0.80, 0.560), (0.705, 0.215), -1.0),
       _plane((1.652, 0.20), (1.652, 0.72), -1.0)]
BLR = [_plane((-0.98, 0.775), (-1.66, 0.770), -1.0), _plane((-0.80, 0.560), (-0.98, 0.775), -1.0), _plane((-0.705, 0.215), (-0.80, 0.560), -1.0),
       _plane((-1.652, 0.77), (-1.652, 0.20), -1.0)]
SLOPE_F = (2.0, 1.45, 1.10, 1.05)
SLOPE_R = (1.75, 1.45, 1.10, 1.25)
KB = 0.013


def bl_terms(y, z, front):
    """slope * distance outside each plane"""
    out = []
    for (py, pz, ny, nz, _), sl in zip(BLF if front else BLR, SLOPE_F if front else SLOPE_R):
        out.append(-((y - py) * ny + (z - pz) * nz) * sl)
    return out


def smax(a, b, k):
    h = max(k - abs(a - b), 0.0) / k
    return max(a, b) + h * h * k * 0.25


def _ss(a, b, x):
    t = (x - a) / (b - a); t = 0.0 if t < 0 else 1.0 if t > 1 else t
    return t * t * (3 - 2 * t)


def bl_x(y, z, front):
    t = 0.0
    for d in bl_terms(y, z, front):
        t = smax(t, d, KB)
    face = XFACE - 0.012 * abs(z - 0.50) - 0.10 * max(0.0, 0.26 - z)
    # the bumper line carries on across the end of the blister
    if front:
        face -= 0.020 * (_ss(0.556, 0.578, z)) * (_ss(1.55, 1.70, y))
    else:
        face -= 0.017 * (_ss(0.552, 0.575, z)) * (_ss(-1.55, -1.68, y))
    return face - t
