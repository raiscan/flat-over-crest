"""Design curves of the Aurelle Trophee (mid-engined hypercar on gravel legs). Pure numpy.
Blender axes: X right, Y nose, Z up, metres. Origin on the ground, mid wheelbase."""
import numpy as np
from common import Spline, softramp, sstep, outline, unit

YF, YR = 2.33, -2.22            # nose, tail  (4.55 m)
YW = 1.35                       # wheel centres +- (2.70 m wheelbase)
ZW, RT = 0.345, 0.345
RA = 0.405                      # arch opening radius: tall gravel tyres fill it
XW = 0.845

# --- lower body plan (max outline, before the arch blisters): narrow waist, broad haunches ---
side_x = Spline([-2.5, -2.1, -1.6, -1.0, -0.3, 0.4, 1.0, 1.5, 1.95, 2.3, 2.5],
                [0.850, 0.925, 0.962, 0.955, 0.925, 0.920, 0.945, 0.952, 0.915, 0.840, 0.780])


def front_y(x):
    x = np.asarray(x, float)
    return YF - 0.30 * np.abs(x / 0.9) ** 2.2


def rear_y(x):
    x = np.asarray(x, float)
    return YR + 0.30 * np.abs(x / 0.95) ** 2.2


LOW_COUNTS = (34, 22, 196, 22, 34)
C0, N0, (LI1, LI2) = outline(front_y, side_x, rear_y, 0.34, 0.40, LOW_COUNTS)
WF = sstep(0.25, 0.92, N0[:, 1])       # front weight
WR = sstep(0.25, 0.92, -N0[:, 1])      # rear weight
WS = 1 - WF - WR

# shoulder height along the side: low nose, front wing peak, dip at the door, big rear haunch, falling tail
z_sh = Spline([-2.5, -2.2, -1.8, -1.35, -0.8, -0.2, 0.5, 1.0, 1.4, 1.8, 2.1, 2.35],
              [0.790, 0.840, 0.905, 0.935, 0.900, 0.835, 0.800, 0.805, 0.818, 0.775, 0.705, 0.635])
# centre height relative to the shoulder: the front lid lies in a valley between the wings
crown = Spline([-2.5, -1.9, -1.3, -0.5, 0.3, 0.9, 1.35, 1.8, 2.1, 2.35],
               [0.030, 0.030, 0.000, 0.020, 0.045, 0.040, -0.034, -0.062, -0.020, 0.035])


def T_low(x, y):
    x = np.asarray(x, float); y = np.asarray(y, float)
    xs = side_x(y) - 0.03
    q = np.clip(np.abs(x) / xs, 0, 1.3)
    return z_sh(y) + crown(y) * (1 - q ** 3.0)


BL_PLAT, BL_W = 0.045, 0.16


def blister(y, z):
    """Outward arch blister amount in metres (side view position): plateau round the arch, soft shoulder."""
    out = 0.0
    for yw, B in ((YW, 0.040), (-YW, 0.044)):
        dy = (y - yw) * 0.92
        rho = np.sqrt(dy ** 2 + (z - ZW) ** 2)
        g = 1 - sstep(RA + BL_PLAT, RA + BL_PLAT + BL_W, rho)
        out = out + B * g * sstep(0.02, 0.26, z)
    return out


def off_side(z, zs):
    zc = zs - 0.130                           # soft crease under the shoulder
    o = 0.30 * softramp(z - zc, 0.020)        # shoulder rolls in
    o = o + 0.42 * softramp(0.400 - z, 0.04)  # sill tuck
    o = o + 0.060 * (z - 0.60) ** 2           # door crown
    return o


def off_front(z, zs):
    o = 0.60 * softramp(z - 0.470, 0.03)      # the nose leans back hard above the lamp line
    o = o + 0.55 * softramp(0.360 - z, 0.03)  # chin tuck
    o = o + 0.10 * (z - 0.45) ** 2
    return o


def off_rear(z, zs):
    o = 0.55 * softramp(z - 0.640, 0.04)      # the tail rolls forward into the deck
    o = o + 0.70 * softramp(0.440 - z, 0.03)  # diffuser tuck
    o = o + 0.10 * (z - 0.55) ** 2
    return o


def low_off(z, zs):
    """Inward offset for each outline sample at heights z (Nu,)."""
    y = C0[:, 1]
    skirt = ((0.024 + 0.30 * softramp(0.375 - z, 0.03)) * (1 - sstep(0.368, 0.402, z))
             * sstep(-0.90, -0.76, y) * (1 - sstep(0.76, 0.90, y)))
    fade = 1 - sstep(zs - 0.15, zs - 0.035, z)      # the blister dies away before the shoulder roll, or polished metal shows a dent
    return (WF * off_front(z, zs) + WR * off_rear(z, zs) + WS * (off_side(z, zs) - skirt)
            - blister(y, z) * sstep(0.0, 0.6, WS) * fade)


Z_BOT = WS * 0.235 + WF * 0.245 + WR * 0.300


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
    cabin = sstep(0.95, 0.70, y) * sstep(-0.75, -0.45, y)
    rs = 0.100 * (1 - cabin) + 0.030 * cabin
    return WF * 0.085 + WR * 0.110 + WS * rs


# --- canopy: teardrop cabin whose top runs on as the fastback down to the tail ---
GH_COUNTS = (24, 10, 120, 10, 24)


def gb_front(x):   # windscreen base in plan
    return 0.98 - 0.26 * np.abs(np.asarray(x, float) / 0.8) ** 2.2


def gb_rear(x):
    return -2.02 + 0.16 * np.abs(np.asarray(x, float) / 0.55) ** 2.2


gb_side = Spline([-2.0, -1.6, -1.1, -0.5, 0.1, 0.6, 1.0], [0.52, 0.63, 0.73, 0.80, 0.835, 0.83, 0.79])

GB, GBN, (GI1, GI2) = outline(gb_front, gb_side, gb_rear, 0.10, 0.22, GH_COUNTS)

roof_side = Spline([-1.7, -1.3, -0.7, -0.15, 0.25], [0.37, 0.45, 0.52, 0.565, 0.55])


def gr_front(x):
    return 0.24 - 0.11 * np.abs(np.asarray(x, float) / 0.55) ** 2.2


def gr_rear(x):
    return -1.80 + 0.14 * np.abs(np.asarray(x, float) / 0.42) ** 2.2


GR, GRN, _ = outline(gr_front, roof_side, gr_rear, 0.10, 0.18, GH_COUNTS)

zc_roof = Spline([-2.0, -1.62, -1.25, -0.85, -0.45, -0.08, 0.24, 0.55, 0.85],
                 [0.880, 0.972, 1.070, 1.165, 1.228, 1.250, 1.232, 1.185, 1.100])


def T_roof(x, y):
    x = np.asarray(x, float)
    return zc_roof(y) - 0.045 * np.abs(x / 0.55) ** 2.2


GBZ = T_low(GB[:, 0], GB[:, 1]) - 0.012
GRZ = T_roof(GR[:, 0], GR[:, 1])
GB3 = np.concatenate([GB, GBZ[:, None]], 1)
GR3 = np.concatenate([GR, GRZ[:, None]], 1)
GWF = sstep(0.3, 0.9, GRN[:, 1]); GWR = sstep(0.3, 0.9, -GRN[:, 1]); GWS = 1 - GWF - GWR
GBULGE = GWF * 0.024 + GWR * 0.012 + GWS * 0.018
GN3 = np.concatenate([(GBN + GRN) * 0.5, np.zeros((len(GB), 1))], 1)


def gh_wall(tau):
    t = tau[:, None]
    return (1 - t) * GB3 + t * GR3 + (GBULGE[:, None] * 4 * t * (1 - t)) * GN3


GH_R = GWF * 0.030 + GWR * 0.045 + GWS * 0.045

GA0, GA1 = GH_COUNTS[0], GH_COUNTS[0] + GH_COUNTS[1]                 # A corner start/end index
GC0, GC1 = GA1 + GH_COUNTS[2], GA1 + GH_COUNTS[2] + GH_COUNTS[3]     # C corner start/end index
