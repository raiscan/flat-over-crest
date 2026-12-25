"""Design curves of the Honcho Citizen: a low, smooth three-door hatch of the late nineties. Pure numpy.
Blender axes: X right, Y nose, Z up, metres. Low shell (below the glass) + greenhouse shell. The bumpers are cut out of the low
shell (painted, flush); the folds of the bonnet and the swell of the wheel arches are made in body.sculpt().
Every outline that is cut into the skin (lamps, mouth, windows, doors) stands here too, so that tools/shape_np.py can draw the car without Blender."""
import numpy as np
from common import Spline, softramp, sstep, outline, unit

YF, YR = 2.075, -2.075          # foremost and rearmost point of the skin; lip and exhaust reach to 2.09
YW = 1.31                       # wheel centres +-
ZW, RT = 0.31, 0.31
TW = 0.195                      # tyre width
XW = 0.735
RA, ZA = 0.366, 0.322           # arch opening: radius and height of its centre (rally springs: a finger more air than on the road)

# --- lower body plan ---
side_x = Spline([-2.4, -2.05, -1.65, -1.1, -0.4, 0.3, 0.9, 1.4, 1.75, 2.0, 2.4],
                [0.700, 0.768, 0.810, 0.832, 0.840, 0.838, 0.829, 0.810, 0.778, 0.734, 0.640])


def front_y(x):
    x = np.asarray(x, float)
    return YF - 0.165 * np.abs(x / 0.8) ** 2.25


def rear_y(x):
    x = np.asarray(x, float)
    return YR + 0.105 * np.abs(x / 0.8) ** 2.4


LOW_COUNTS = (22, 16, 98, 14, 23)
C0, N0, (LI1, LI2) = outline(front_y, side_x, rear_y, 0.300, 0.225, LOW_COUNTS)
WF = sstep(0.22, 0.94, N0[:, 1])       # front weight
WR = sstep(0.22, 0.94, -N0[:, 1])      # rear weight
WS = 1 - WF - WR

# height of the body's top edge along the side: a low nose, a belt line that climbs, a calm tail
z_sh = Spline([-2.4, -2.0, -1.5, -0.8, 0.0, 0.6, 0.9, 1.31, 1.65, 1.90, 2.05, 2.4],
              [0.952, 0.953, 0.950, 0.930, 0.900, 0.873, 0.855, 0.807, 0.746, 0.688, 0.650, 0.54])
crown = Spline([-2.4, -2.0, -1.5, 0.0, 0.8, 1.2, 1.6, 1.9, 2.1, 2.4],
               [0.012, 0.016, 0.022, 0.030, 0.040, 0.043, 0.037, 0.024, 0.014, 0.010])
# the one line along the flank, from lamp to lamp
z_c = Spline([-2.4, -2.05, -1.6, -0.8, 0.0, 0.7, 1.31, 1.70, 1.95, 2.4],
             [0.838, 0.832, 0.822, 0.803, 0.782, 0.762, 0.737, 0.700, 0.664, 0.58])

# two soft folds in the bonnet that run from the screen pillars to the slot of the grille; the middle stands higher
SW_X = Spline([0.6, 0.95, 1.3, 1.65, 1.95, 2.2], [0.600, 0.540, 0.445, 0.345, 0.262, 0.20])
SW_H, SW_W = 0.0105, 0.030


def swage(x, y):
    x = np.abs(np.asarray(x, float)); y = np.asarray(y, float)
    return SW_H * sstep(1.965, 1.80, y) * sstep(0.88, 1.04, y) * sstep(SW_X(y) + SW_W, SW_X(y) - SW_W, x)


def T_low(x, y):
    x = np.asarray(x, float); y = np.asarray(y, float)
    xs = side_x(y) - 0.03
    q = np.clip(np.abs(x) / xs, 0, 1.3)
    return z_sh(y) + crown(y) * (1 - q ** 2.3) + swage(x, y)


# heights where something happens; mesh rows are laid exactly on these
ZF_CUT, ZR_CUT = 0.556, 0.596   # upper edges of the bumpers
F_LEV = [0.0, 0.235, 0.262, 0.290, 0.320, 0.355, 0.395, 0.435, 0.470, 0.500, 0.525, 0.542, 0.550, 0.556, 0.563, 0.576, 0.592, 0.608, 0.622, 0.634]
R_LEV = [0.0, 0.285, 0.315, 0.345, 0.380, 0.420, 0.460, 0.500, 0.540, 0.568, 0.584, 0.596, 0.606, 0.622, 0.655, 0.700, 0.750, 0.800, 0.850, 0.895]


def side_levels(zc, zs):
    lo = [0.0 * zc, 0.225 + 0 * zc, 0.246 + 0 * zc, 0.268 + 0 * zc, 0.300 + 0 * zc]
    mid = [0.300 + (zc - 0.036 - 0.300) * k / 8 for k in range(1, 9)]
    hi = [zc - 0.018, zc - 0.006, zc + 0.006, zc + 0.018, zc + 0.036]
    return lo + mid + hi + [zc + 0.036 + (zs - 0.012 - zc - 0.036) * t for t in (0.5, 0.95)]


def off_side(z, zc):
    o = 0.330 * softramp(z - zc, 0.026)             # above the line the flank leans in
    o = o + 0.060 * softramp(zc - 0.02 - z, 0.09)   # below it a full, calm surface that slowly tucks under
    o = o + 0.130 * softramp(0.400 - z, 0.10)
    o = o + 0.45 * softramp(0.236 - z, 0.012)
    return o


def off_front(z):
    o = 0.0075 * sstep(ZF_CUT - 0.003, ZF_CUT + 0.006, z)       # lamps and slot lie a hair behind the bumper
    o = o + 0.62 * softramp(z - 0.535, 0.060)       # from there the nose falls back into the bonnet
    o = o + 0.050 * softramp(0.430 - z, 0.05)
    o = o + 0.30 * softramp(0.275 - z, 0.03)
    return o


def off_rear(z):
    o = 0.030 * sstep(ZR_CUT - 0.004, ZR_CUT + 0.016, z)        # the bumper stands out like a shelf
    o = o + 0.200 * softramp(z - 0.640, 0.10)
    o = o + 0.090 * softramp(0.470 - z, 0.06)
    o = o + 0.34 * softramp(0.330 - z, 0.03)
    return o


ZCO = z_c(C0[:, 1])


def low_off(z, zs):
    """Inward offset for each outline sample at heights z (Nu,)."""
    return WF * off_front(z) + WR * off_rear(z) + WS * off_side(z, ZCO)


Z_BOT = WS * 0.208 + WF * 0.212 + WR * 0.262


def low_shoulder():
    zs = z_sh(C0[:, 1])
    for _ in range(8):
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
    rows = []; prev = None
    for f, r, s in zip(F_LEV, R_LEV, side_levels(ZCO, ZS)):
        z = WF * f + WR * r + WS * s if f > 0 else Z_BOT
        t = np.clip((z - Z_BOT) / (ZS - Z_BOT) / tauA, 0, 0.985)
        t = t if prev is None else np.maximum(t, np.minimum(prev + 0.002, 0.992)); prev = t; rows.append(t)
    return rows


def low_fillet_r():
    y = C0[:, 1]
    cabin = sstep(1.05, 0.80, y) * sstep(-2.02, -1.85, y)
    rs = 0.040 * (1 - cabin) + 0.012 * cabin
    return WF * 0.034 + WR * 0.012 + WS * rs


# --- greenhouse ---
GH_COUNTS = (16, 8, 60, 10, 15)


def gb_front(x):   # windscreen base in plan
    return 1.030 - 0.150 * np.abs(np.asarray(x, float) / 0.75) ** 2.2


def gb_rear(x):    # foot of the tailgate glass
    return -1.955 + 0.085 * np.abs(np.asarray(x, float) / 0.75) ** 2.4


def gb_side(y):
    return side_x(y) - 0.046


GB, GBN, (GI1, GI2) = outline(gb_front, gb_side, gb_rear, 0.060, 0.170, GH_COUNTS)

roof_side = Spline([-1.9, -1.55, -1.1, -0.5, 0.0, 0.35, 0.6], [0.520, 0.556, 0.590, 0.604, 0.597, 0.576, 0.553])


def gr_front(x):
    return 0.345 - 0.075 * np.abs(np.asarray(x, float) / 0.6) ** 2.2


def gr_rear(x):
    return -1.535 + 0.055 * np.abs(np.asarray(x, float) / 0.6) ** 2.4


GR, GRN, _ = outline(gr_front, roof_side, gr_rear, 0.060, 0.150, GH_COUNTS)

zc_roof = Spline([-2.0, -1.55, -1.25, -0.8, -0.32, 0.05, 0.25, 0.45, 0.8],
                 [1.190, 1.276, 1.314, 1.352, 1.369, 1.364, 1.350, 1.328, 1.265])


def T_roof(x, y):
    x = np.asarray(x, float)
    return zc_roof(y) - 0.030 * np.abs(x / 0.6) ** 2.3


GBZ = T_low(GB[:, 0], GB[:, 1]) - 0.010
GRZ = T_roof(GR[:, 0], GR[:, 1])
GB3 = np.concatenate([GB, GBZ[:, None]], 1)
GR3 = np.concatenate([GR, GRZ[:, None]], 1)
GWF = sstep(0.3, 0.9, GRN[:, 1]); GWR = sstep(0.3, 0.9, -GRN[:, 1]); GWS = 1 - GWF - GWR
GBULGE = GWF * 0.020 + GWR * 0.022 + GWS * 0.017
GN3 = np.concatenate([(GBN + GRN) * 0.5, np.zeros((len(GB), 1))], 1)


def gh_wall(tau):
    t = tau[:, None]
    return (1 - t) * GB3 + t * GR3 + (GBULGE[:, None] * 4 * t * (1 - t)) * GN3


GH_R = GWF * 0.022 + GWR * 0.045 + GWS * 0.052

GA0, GA1 = GH_COUNTS[0], GH_COUNTS[0] + GH_COUNTS[1]                 # A corner start/end index
GC0, GC1 = GA1 + GH_COUNTS[2], GA1 + GH_COUNTS[2] + GH_COUNTS[3]     # C corner start/end index

# --- wheel arches swell softly out of the flank until the tyre is covered ---
X_LIP = 0.857


def flare(x, y, z):
    """how far the skin moves outwards at a point, metres (vectorised)"""
    x = np.abs(np.asarray(x, float)); y = np.asarray(y, float); z = np.asarray(z, float)
    yw = np.where(y > 0, YW, -YW)
    d = np.hypot(y - yw, z - ZA) - RA
    k = sstep(0.128, -0.010, d) * sstep(0.52, 0.66, x) * sstep(0.215, 0.300, z)
    lip = X_LIP - 0.040 * sstep(1.44, 1.72, y) - 0.022 * sstep(-1.44, -1.72, y)      # towards the bumpers it runs out
    return k * np.maximum(lip - x, 0.0)


# ------------------------------------------------------------------ outlines cut into the skin
Z_NOSE = Spline([0.0, 0.12, 0.24, 0.31, 0.38, 0.47, 0.57, 0.67, 0.76, 0.80], [0.6240, 0.6240, 0.6255, 0.6320, 0.6465, 0.6640, 0.6765, 0.6840, 0.6880, 0.6890])


def z_nose(x):
    """front edge of the bonnet: straight above the slot, then along the upper edge of the lamps"""
    x = np.abs(np.asarray(x, float))
    return Z_NOSE(np.minimum(x, 0.80))


def x_bonnet(y):
    """side edge of the bonnet"""
    return side_x(y) - 0.074 - 0.060 * sstep(1.45, 1.95, y)


YC_F, YC_R = 1.840, -1.930                                  # here the unrolled outline of a lamp turns the corner


def s_front(x, y):
    """way along the nose from the middle, round the corner and back along the wing: lamps are drawn in (s, z)"""
    return np.abs(x) + np.maximum(YC_F - np.asarray(y, float), 0.0)


def s_rear(x, y): return np.abs(x) + np.maximum(np.asarray(y, float) - YC_R, 0.0)


# lamps, (s, z): a slim eye under a high arched brow, wide awake; it runs out into the line along the flank
HL = [(0.292, 0.5860), (0.305, 0.6180), (0.36, 0.6330), (0.45, 0.6520), (0.55, 0.6660), (0.65, 0.6745), (0.75, 0.6800), (0.87, 0.6880), (1.000, 0.7010), (0.985, 0.6860), (0.90, 0.6520), (0.80, 0.6220), (0.68, 0.6000), (0.55, 0.5855), (0.42, 0.5760), (0.33, 0.5750)]
HL_R = 0.009
GRL = [(-0.262, 0.5830), (-0.254, 0.6120), (0.254, 0.6120), (0.262, 0.5830)]                # slot
GRL_R = 0.011
INT = [(-0.500, 0.2850), (-0.425, 0.4430), (0.425, 0.4430), (0.500, 0.2850)]               # mouth
INT_R = 0.034
# tail lamps, (s, z): a drop that hangs from the end of the line along the flank
TL = [(0.580, 0.7380), (0.595, 0.8020), (0.680, 0.8380), (0.800, 0.8500), (0.920, 0.8470), (1.040, 0.8300), (0.960, 0.7700), (0.860, 0.7100), (0.720, 0.6900), (0.615, 0.7010)]
TL_R = 0.022
XT, ZTG = 0.545, 0.620                                     # half width of the tailgate between the lamps, its lower edge
YD0, YD1 = 0.790, -0.400                                   # shut lines of the door
ZD0 = 0.262
PIPE = (0.470, -2.090, 0.240); PIPE_R, PIPE_HOLE = 0.045, 0.062     # one round exhaust, nine centimetres across
FLAP = (-1.545, 0.745, 0.062)                              # fuel flap, right side: y, z, half size

RAILZ = lambda y: float(T_roof(roof_side(y), y))
ZB = lambda y: float(z_sh(y)) + 0.010
_yAb = float(GB3[GA1][1]) - 0.026
_yAt = float(GR3[GA1][1]) - 0.034
_zAb = float(z_sh(_yAb)); _zAt = RAILZ(_yAt)


def a_line(z):
    """rear edge of the windscreen pillar"""
    return _yAb + (_yAt - _yAb) * (z - _zAb) / (_zAt - _zAb)


HB = 0.024                                                 # half the visible width of the pillar behind the door
Z_T = lambda y: RAILZ(y) - 0.046
YCT, YCB, YCK = -1.225, -1.330, -1.470                     # rear window: upper corner, lower corner, and the point it runs out in
FG = [(a_line(ZB(_yAb)), ZB(_yAb)), (a_line(Z_T(_yAt)), Z_T(_yAt)), (-0.02, Z_T(-0.02)), (YD1 + HB, Z_T(YD1)), (YD1 + HB, ZB(YD1)), (0.15, ZB(0.15))]
RG = [(YD1 - HB, ZB(YD1)), (YD1 - HB, Z_T(YD1)), (-0.85, Z_T(-0.85)), (YCT, Z_T(YCT)), (YCK, ZB(YCB) + 0.108), (YCB, ZB(YCB) + 0.004), (-0.88, ZB(-0.88))]
FG_R, RG_R = 0.020, 0.028
# half widths of the screens at the two heights ZSC: windscreen, tailgate glass, the frame of the tailgate round it
ZSC = (0.930, 1.270)
XS = (float(np.interp(ZSC[0], [GB3[GA0][2], GR3[GA0][2]], [GB3[GA0][0], GR3[GA0][0]])) - 0.012, float(np.interp(ZSC[1], [GB3[GA0][2], GR3[GA0][2]], [GB3[GA0][0], GR3[GA0][0]])) - 0.012)
XB = (0.572, 0.452)
XH = (0.632, 0.512)
