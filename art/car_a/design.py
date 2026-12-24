"""Design curves of the Corran Vesper. Pure numpy. Blender axes: X right, Y nose, Z up, metres."""
import numpy as np
from common import Spline, softramp, sstep, outline, unit

YF, YR = 2.135, -2.215          # nose, tail
YW = 1.275                      # wheel centres +-
ZW, RT = 0.325, 0.325
RA = 0.392                      # arch opening radius
XW = 0.765

# --- lower body plan (max outline) ---
side_x = Spline([-2.4, -2.0, -1.5, -0.9, -0.2, 0.5, 1.1, 1.6, 2.0, 2.4],
                [0.752, 0.790, 0.822, 0.840, 0.845, 0.842, 0.832, 0.815, 0.790, 0.750])


def front_y(x):
    x = np.asarray(x, float)
    return YF - 0.125 * np.abs(x / 0.8) ** 2.3


def rear_y(x):
    x = np.asarray(x, float)
    return YR + 0.075 * np.abs(x / 0.8) ** 2.4


LOW_COUNTS = (26, 16, 150, 16, 26)
C0, N0, (LI1, LI2) = outline(front_y, side_x, rear_y, 0.20, 0.17, LOW_COUNTS)
WF = sstep(0.25, 0.92, N0[:, 1])       # front weight
WR = sstep(0.25, 0.92, -N0[:, 1])      # rear weight
WS = 1 - WF - WR

# shoulder / belt height along the side, and crown
z_sh = Spline([-2.4, -2.15, -1.85, -1.45, -0.8, 0.0, 0.8, 1.2, 1.6, 1.95, 2.2],
              [0.900, 0.935, 0.950, 0.945, 0.925, 0.905, 0.885, 0.840, 0.778, 0.708, 0.652])
crown = Spline([-2.4, -1.9, -1.4, 0.0, 0.8, 1.4, 2.0, 2.3],
               [0.030, 0.034, 0.034, 0.03, 0.040, 0.046, 0.046, 0.044])


def T_low(x, y):
    x = np.asarray(x, float); y = np.asarray(y, float)
    xs = side_x(y) - 0.03
    q = np.clip(np.abs(x) / xs, 0, 1.3)
    return z_sh(y) + crown(y) * (1 - q ** 2.2)


def blister(y, z):
    """Outward arch blister amount in metres (side view position): plateau round the arch, soft shoulder."""
    out = 0.0
    for yw, B in ((YW, 0.044), (-YW, 0.044)):
        dy = (y - yw)
        dy = np.where(dy * np.sign(yw) < 0, dy * (0.92 if yw > 0 else 0.80), dy * 0.92)   # rear one longer towards the door
        rho = np.sqrt(dy ** 2 + (z - ZW) ** 2)
        g = 1 - sstep(RA + BL_PLAT, RA + BL_PLAT + BL_W, rho)
        out = out + B * g * sstep(0.02, 0.26, z)
    return out


BL_PLAT, BL_W = 0.045, 0.115


def off_side(z, zs):
    zc = zs - 0.150                           # crease line under the belt
    o = 0.215 * softramp(z - zc, 0.010)       # shoulder plane leans in
    o = o + 0.33 * softramp(0.345 - z, 0.03)  # sill tuck
    o = o + 0.045 * (z - 0.56) ** 2           # door crown
    return o


def off_front(z, zs):
    o = 0.36 * softramp(z - 0.565, 0.012)     # lamps/grille band leans back
    o = o + 0.50 * softramp(0.335 - z, 0.025) # chin tuck
    o = o + 0.12 * (z - 0.47) ** 2
    return o


def off_rear(z, zs):
    o = 0.20 * softramp(z - 0.62, 0.012)
    o = o + 0.018 * sstep(0.575, 0.625, z)    # bumper step
    o = o + 0.50 * softramp(0.37 - z, 0.025)
    o = o + 0.10 * (z - 0.50) ** 2
    return o


def low_off(z, zs):
    """Inward offset for each outline sample at heights z (Nu,)."""
    y = C0[:, 1]
    skirt = ((0.026 + 0.30 * softramp(0.345 - z, 0.03)) * (1 - sstep(0.338, 0.372, z))
             * sstep(-0.98, -0.84, y) * (1 - sstep(0.80, 0.92, y)))
    return (WF * off_front(z, zs) + WR * off_rear(z, zs) + WS * (off_side(z, zs) - skirt)
            - blister(y, z) * sstep(0.0, 0.6, WS))


Z_BOT = WS * 0.205 + WF * 0.215 + WR * 0.265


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
    rs = 0.046 * (1 - cabin) + 0.016 * cabin
    return WF * 0.050 + WR * 0.034 + WS * rs


# --- greenhouse ---
GH_COUNTS = (18, 8, 92, 8, 18)


def gb_front(x):   # windscreen base in plan
    return 0.875 - 0.235 * np.abs(np.asarray(x, float) / 0.78) ** 2.2


def gb_rear(x):
    return -1.62 + 0.15 * np.abs(np.asarray(x, float) / 0.78) ** 2.2


def gb_side(y):
    return side_x(y) - 0.058


GB, GBN, (GI1, GI2) = outline(gb_front, gb_side, gb_rear, 0.06, 0.10, GH_COUNTS)

roof_side = Spline([-1.4, -1.0, -0.4, 0.1, 0.4], [0.588, 0.604, 0.614, 0.606, 0.590])


def gr_front(x):
    return 0.185 - 0.10 * np.abs(np.asarray(x, float) / 0.6) ** 2.2


def gr_rear(x):
    return -1.105 + 0.085 * np.abs(np.asarray(x, float) / 0.6) ** 2.2


GR, GRN, _ = outline(gr_front, roof_side, gr_rear, 0.08, 0.11, GH_COUNTS)

zc_roof = Spline([-1.6, -1.3, -1.10, -0.85, -0.5, -0.15, 0.19, 0.4, 0.7],
                 [1.250, 1.318, 1.350, 1.374, 1.388, 1.388, 1.366, 1.336, 1.275])


def T_roof(x, y):
    x = np.asarray(x, float)
    return zc_roof(y) - 0.040 * np.abs(x / 0.6) ** 2.2


GBZ = T_low(GB[:, 0], GB[:, 1]) - 0.012
GRZ = T_roof(GR[:, 0], GR[:, 1])
GB3 = np.concatenate([GB, GBZ[:, None]], 1)
GR3 = np.concatenate([GR, GRZ[:, None]], 1)
GWF = sstep(0.3, 0.9, GRN[:, 1]); GWR = sstep(0.3, 0.9, -GRN[:, 1]); GWS = 1 - GWF - GWR
GBULGE = GWF * 0.022 + GWR * 0.02 + GWS * 0.016
GN3 = np.concatenate([(GBN + GRN) * 0.5, np.zeros((len(GB), 1))], 1)


def gh_wall(tau):
    t = tau[:, None]
    return (1 - t) * GB3 + t * GR3 + (GBULGE[:, None] * 4 * t * (1 - t)) * GN3


GH_R = GWF * 0.030 + GWR * 0.032 + GWS * 0.038

GA0, GA1 = GH_COUNTS[0], GH_COUNTS[0] + GH_COUNTS[1]                 # A corner start/end index
GC0, GC1 = GA1 + GH_COUNTS[2], GA1 + GH_COUNTS[2] + GH_COUNTS[3]     # C corner start/end index
