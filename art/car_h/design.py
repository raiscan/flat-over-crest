"""Design curves of the Kitami Fubuki. Pure numpy. Blender axes: X right, Y nose, Z up, metres."""
import numpy as np
from common import Spline, softramp, sstep, outline, unit

YF, YR = 2.140, -2.200          # nose, tail
YW = 1.260                      # wheel centres +-
ZW, RT = 0.325, 0.325
RA = 0.3965                     # arch opening radius
XW = 0.770

# --- lower body plan (max outline, without the blisters) ---
side_x = Spline([-2.4, -2.0, -1.5, -0.9, -0.2, 0.5, 1.1, 1.6, 2.0, 2.4],
                [0.728, 0.772, 0.806, 0.822, 0.828, 0.826, 0.816, 0.794, 0.764, 0.716])


def front_y(x):
    x = np.asarray(x, float)
    return YF - 0.150 * np.abs(x / 0.8) ** 2.1


def rear_y(x):
    x = np.asarray(x, float)
    return YR + 0.100 * np.abs(x / 0.8) ** 2.3


LOW_COUNTS = (28, 24, 176, 24, 28)
C0, N0, (LI1, LI2) = outline(front_y, side_x, rear_y, 0.33, 0.25, LOW_COUNTS, hf=0.58)
WF = sstep(0.25, 0.92, N0[:, 1])       # front weight
WR = sstep(0.25, 0.92, -N0[:, 1])      # rear weight
WS = 1 - WF - WR

# shoulder / belt height along the side, and crown
z_sh = Spline([-2.4, -2.15, -1.85, -1.45, -0.8, 0.0, 0.8, 1.2, 1.6, 1.90, 2.10, 2.3],
              [0.880, 0.930, 0.958, 0.956, 0.936, 0.914, 0.896, 0.862, 0.800, 0.732, 0.674, 0.610])
crown = Spline([-2.4, -1.9, -1.4, 0.0, 0.8, 1.4, 2.0, 2.3],
               [0.030, 0.036, 0.036, 0.03, 0.044, 0.054, 0.052, 0.048])


def T_low(x, y):
    x = np.asarray(x, float); y = np.asarray(y, float)
    xs = side_x(y) - 0.03
    q = np.clip(np.abs(x) / xs, 0, 1.3)
    z = z_sh(y) + crown(y) * (1 - q ** 2.2)
    # a broad, soft power bulge down the middle of the bonnet, fading out at both ends
    g = np.exp(-(np.abs(x) / 0.40) ** 4) * sstep(0.62, 1.00, y) * (1 - sstep(1.55, 2.02, y))
    return z + 0.011 * g


BL_PLAT, BL_W, BL_F, BL_R = 0.020, 0.212, 0.066, 0.061


def blister(y, z):
    """Outward arch blister amount in metres (side view position): full at the lip, then one long soft shoulder."""
    out = 0.0
    for yw, B in ((YW, BL_F), (-YW, BL_R)):
        dy = (y - yw)
        dy = np.where(dy * np.sign(yw) < 0, dy * (0.90 if yw > 0 else 0.84), dy * (0.84 if yw > 0 else 0.89))   # they run out long towards the doors
        dz = z - ZW
        rho = np.sqrt(dy ** 2 + (dz * 1.04) ** 2)
        g = 1 - sstep(RA + BL_PLAT, RA + BL_PLAT + BL_W, rho)
        lip = 0.005 * np.exp(-((rho - RA) / 0.022) ** 2)
        if yw > 0: B = B - 0.013 * (1 - sstep(yw - 0.42, yw - 0.12, y))      # behind the front wheel the body is already wide: keep it within its 1.80 m
        out = out + (B * g + lip) * sstep(0.02, 0.26, z)
    return out


def off_side(z, zs):
    o = 0.10 * softramp(z - (zs - 0.150), 0.016)          # one soft line under the belt
    o = o + 0.26 * softramp(z - (zs - 0.085), 0.085)      # and the shoulder rolls in
    o = o + 0.38 * softramp(0.330 - z, 0.045)             # sill tuck
    o = o + 0.110 * (z - 0.57) ** 2                       # door crown
    return o


def off_front(z, zs):
    o = 0.024 * sstep(0.548, 0.588, z)                    # the bumper stands proud of lamps and grille
    o = o + 0.30 * softramp(z - 0.585, 0.030)             # which lean back
    o = o + 0.62 * softramp(0.290 - z, 0.040)             # chin tuck
    o = o + 0.42 * (z - 0.405) ** 2                       # a round, full bumper
    return o


def off_rear(z, zs):
    o = 0.16 * softramp(z - 0.64, 0.030)
    o = o + 0.024 * sstep(0.575, 0.620, z)                # bumper step
    o = o + 0.55 * softramp(0.355 - z, 0.035)
    o = o + 0.30 * (z - 0.49) ** 2
    return o


def low_off(z, zs):
    """Inward offset for each outline sample at heights z (Nu,)."""
    y = C0[:, 1]
    # side skirt: a rounded step that stands out of the sill between the arches
    skirt = 0.017 * (1 - sstep(0.335, 0.372, z)) * sstep(-0.80, -0.48, y) * (1 - sstep(0.52, 0.86, y))
    return (WF * off_front(z, zs) + WR * off_rear(z, zs) + WS * (off_side(z, zs) - skirt)
            - blister(y, z) * sstep(0.0, 0.75, WS))


Z_BOT = 0.200 + 0.006 * sstep(1.45, 1.75, C0[:, 1]) + 0.050 * sstep(-1.45, -1.75, C0[:, 1])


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
    cabin = sstep(0.95, 0.62, y) * sstep(-1.75, -1.35, y)
    rs = 0.088 * (1 - cabin) + 0.026 * cabin
    return WF * 0.098 + WR * 0.048 + WS * rs


# --- greenhouse ---
GH_COUNTS = (18, 12, 92, 12, 18)


def gb_front(x):   # windscreen base in plan
    return 0.845 - 0.245 * np.abs(np.asarray(x, float) / 0.78) ** 2.2


def gb_rear(x):
    return -1.612 + 0.185 * np.abs(np.asarray(x, float) / 0.78) ** 2.2


def gb_side(y):
    return side_x(y) - 0.056


GB, GBN, (GI1, GI2) = outline(gb_front, gb_side, gb_rear, 0.055, 0.17, GH_COUNTS)

roof_side = Spline([-1.4, -1.0, -0.4, 0.1, 0.4], [0.560, 0.588, 0.604, 0.594, 0.574])


def gr_front(x):
    return 0.150 - 0.115 * np.abs(np.asarray(x, float) / 0.6) ** 2.2


def gr_rear(x):
    return -1.092 + 0.110 * np.abs(np.asarray(x, float) / 0.6) ** 2.2


GR, GRN, _ = outline(gr_front, roof_side, gr_rear, 0.080, 0.16, GH_COUNTS)

zc_roof = Spline([-1.6, -1.3, -1.09, -0.80, -0.5, -0.18, 0.15, 0.4, 0.7],
                 [1.215, 1.305, 1.349, 1.380, 1.393, 1.392, 1.366, 1.328, 1.255])


def T_roof(x, y):
    x = np.asarray(x, float)
    return zc_roof(y) - 0.046 * np.abs(x / 0.6) ** 2.1


GBZ = T_low(GB[:, 0], GB[:, 1]) - 0.012
GRZ = T_roof(GR[:, 0], GR[:, 1])
GB3 = np.concatenate([GB, GBZ[:, None]], 1)
GR3 = np.concatenate([GR, GRZ[:, None]], 1)
GWF = sstep(0.3, 0.9, GRN[:, 1]); GWR = sstep(0.3, 0.9, -GRN[:, 1]); GWS = 1 - GWF - GWR
GBULGE = GWF * 0.024 + GWR * 0.026 + GWS * 0.022
GN3 = np.concatenate([(GBN + GRN) * 0.5, np.zeros((len(GB), 1))], 1)


def gh_wall(tau):
    t = tau[:, None]
    return (1 - t) * GB3 + t * GR3 + (GBULGE[:, None] * 4 * t * (1 - t)) * GN3


GH_R = GWF * 0.034 + GWR * 0.046 + GWS * 0.050

GA0, GA1 = GH_COUNTS[0], GH_COUNTS[0] + GH_COUNTS[1]                 # A corner start/end index
GC0, GC1 = GA1 + GH_COUNTS[2], GA1 + GH_COUNTS[2] + GH_COUNTS[3]     # C corner start/end index
