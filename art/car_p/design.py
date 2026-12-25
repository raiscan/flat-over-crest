"""Design curves of the Hollbach Teatime: a round coupe, three arcs drawn with a compass (nose, tail, roof). Pure numpy.
Blender axes: X right, Y nose, Z up, metres. Low shell (below the glass) + greenhouse shell. The bumpers and the pop-up blade are cut out of the
skin (painted, flush); the folds of the bonnet and the rings round the wheel arches are made in body.sculpt().
Every outline that is cut into the skin (lamps, mouths, windows, doors, blade) stands here too, so that tools/shape_np.py can draw the car without Blender."""
import numpy as np
from common import Spline, softramp, sstep, outline, unit

YF, YR = 2.080, -2.080          # foremost and rearmost point of the skin; lip and pipes reach to 2.09
YW = 1.235                      # wheel centres +-
ZW, RT = 0.325, 0.325
TW = 0.22                       # tyre width
XW = 0.79
RA, ZA = 0.388, 0.338           # arch opening: radius and height of its centre (rally springs: a finger more air than on the road)

# --- the three circles, all in the side view: (y, z of the highest point, radius) ---
NOSE, TAIL, ROOF = (1.19, 0.884, 1.42), (-1.17, 0.935, 1.42), (-0.36, 1.335, 2.30)


def arc(c, y): return c[1] - c[2] + np.sqrt(np.maximum(c[2] ** 2 - (np.asarray(y, float) - c[0]) ** 2, 1e-6))


# --- lower body plan ---
side_x = Spline([-2.4, -2.05, -1.8, -1.5, -1.1, -0.6, 0.0, 0.6, 1.0, 1.4, 1.75, 2.0, 2.4],
                [0.620, 0.735, 0.812, 0.862, 0.884, 0.880, 0.874, 0.876, 0.878, 0.858, 0.800, 0.722, 0.560])


def front_y(x):
    return YF - 0.245 * np.abs(np.asarray(x, float) / 0.8) ** 2.15


def rear_y(x):
    return YR + 0.185 * np.abs(np.asarray(x, float) / 0.8) ** 2.25


LOW_COUNTS = (22, 20, 98, 18, 23)
C0, N0, (LI1, LI2) = outline(front_y, side_x, rear_y, 0.330, 0.330, LOW_COUNTS)
WF = sstep(0.16, 0.94, N0[:, 1])       # front weight
WR = sstep(0.16, 0.94, -N0[:, 1])      # rear weight
WS = 1 - WF - WR

# height of the body's top edge along the side: the first circle over the front wheel, a level belt, the second circle over the rear wheel
_yy = [-2.4, -2.2, -2.0, -1.8, -1.6, -1.4, -1.2, -0.7, -0.2, 0.3, 0.7, 1.1, 1.3, 1.5, 1.7, 1.9, 2.1, 2.4]
z_sh = Spline(_yy, [float(arc(TAIL, y)) if y < TAIL[0] else float(arc(NOSE, y)) if y > NOSE[0] else float(np.interp(y, [TAIL[0], 0.0, NOSE[0]], [TAIL[1], 0.908, NOSE[1]])) for y in _yy])
crown = Spline([-2.4, -2.05, -1.9, -1.66, -1.3, -0.8, 0.0, 0.8, 1.1, 1.6, 1.9, 2.1, 2.4],
               [0.205, 0.205, 0.182, 0.128, 0.058, 0.030, 0.026, 0.034, 0.040, 0.052, 0.060, 0.062, 0.050])
# the one crisp line, low along the flank from arch to arch
z_c = Spline([-2.4, -1.6, -0.8, 0.0, 0.8, 1.6, 2.4], [0.420, 0.420, 0.412, 0.405, 0.408, 0.418, 0.420])

# two soft folds in the bonnet that run from the screen pillars to the bridge between the two mouths; the middle stands higher
SW_X = Spline([0.6, 0.95, 1.3, 1.65, 1.95, 2.2], [0.520, 0.480, 0.400, 0.300, 0.205, 0.14])
SW_H, SW_W = 0.0085, 0.024


def swage(x, y):
    x = np.abs(np.asarray(x, float)); y = np.asarray(y, float)
    return SW_H * sstep(1.965, 1.80, y) * sstep(0.88, 1.04, y) * sstep(SW_X(y) + SW_W, SW_X(y) - SW_W, x)


def T_low(x, y):
    x = np.asarray(x, float); y = np.asarray(y, float)
    q = np.clip(np.abs(x) / (side_x(y) - 0.04), 0, 1.25); k = sstep(0.9, 1.5, y); p = 2.5 + 0.8 * sstep(-0.9, -1.6, y)      # on the nose the fall ends softly; the tail falls just so that its edge stays level
    return z_sh(y) + crown(y) * ((1 - k) * (1 - q ** p) + k * (1 - sstep(0.35, 1.22, q))) + swage(x, y)


# heights where something happens; mesh rows are laid exactly on these
ZF_CUT, ZR_CUT = 0.572, 0.560   # upper edges of the bumpers
F_LEV = [0.0, 0.232, 0.250, 0.272, 0.300, 0.325, 0.350, 0.380, 0.412, 0.444, 0.470, 0.494, 0.518, 0.540, 0.560, 0.572, 0.584, 0.606, 0.630, 0.650]
R_LEV = [0.0, 0.285, 0.315, 0.345, 0.380, 0.420, 0.455, 0.490, 0.522, 0.546, 0.560, 0.574, 0.598, 0.630, 0.662, 0.694, 0.726, 0.755, 0.780, 0.800]


def side_levels(zc, zs):
    lo = [0.0 * zc, 0.225 + 0 * zc, 0.246 + 0 * zc, 0.275 + 0 * zc, 0.310 + 0 * zc, 0.345 + 0 * zc]
    mid = [zc - 0.020, zc - 0.006, zc - 0.001, zc + 0.005, zc + 0.018]
    return lo + mid + [zc + 0.018 + (zs - 0.010 - zc - 0.018) * t for t in (0.12, 0.25, 0.38, 0.51, 0.63, 0.74, 0.84, 0.92, 0.975)]


def off_side(z, zc):
    t = np.clip((z - zc) / 0.49, 0, 1.1)
    o = 0.014 * t + 0.056 * t ** 3                  # above the line the flank is full and leans in more and more, up to a high round shoulder
    o = o + 0.40 * softramp(zc - z, 0.0035)         # below it the sill is folded under
    o = o + 0.45 * softramp(0.236 - z, 0.012)
    return o


def _roll(z, z0, R, k=0.6):
    """a circle that starts upright at height z0 and goes on straight once it leans back by asin(k)"""
    d = np.maximum(np.asarray(z, float) - z0, 0); c = np.minimum(d, k * R); return R - np.sqrt(R * R - c * c) + (d - c) * k / np.sqrt(1 - k * k)


def off_front(z):
    o = _roll(z, 0.505, 0.235)                      # the nose rolls back into the bonnet
    o = o + 0.06 * softramp(0.390 - z, 0.05)
    o = o + 0.30 * softramp(0.262 - z, 0.03)
    return o


def off_rear(z):
    o = _roll(z, 0.560, 0.420)
    o = o + 0.10 * softramp(0.450 - z, 0.06)
    o = o + 0.40 * softramp(0.330 - z, 0.03)
    return o


ZCO = z_c(C0[:, 1])


def low_off(z, zs):
    """Inward offset for each outline sample at heights z (Nu,)."""
    return WF * off_front(z) + WR * off_rear(z) + WS * off_side(z, ZCO)


Z_BOT = WS * 0.208 + WF * 0.208 + WR * 0.262


def low_shoulder():
    zs = z_sh(C0[:, 1])
    for _ in range(12):
        xy = C0 - N0 * low_off(zs, zs)[:, None]
        zs = 0.5 * zs + 0.5 * T_low(xy[:, 0], xy[:, 1])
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


D_IN = WF * 0.120 + WR * 0.120 + WS * 0.085                 # how far in the band runs that carries the rounding


def low_fillet_r():
    return WF * 0.085 + WR * 0.090 + WS * 0.062


# --- greenhouse ---
GH_COUNTS = (18, 8, 58, 14, 15)


def gb_front(x):   # windscreen base in plan
    return 1.010 - 0.205 * np.abs(np.asarray(x, float) / 0.72) ** 2.2


def gb_rear(x):    # foot of the tailgate glass
    return -1.655 + 0.150 * np.abs(np.asarray(x, float) / 0.6) ** 2.3


gb_side = Spline([-2.0, -1.6, -1.25, -0.9, -0.5, 0.0, 0.4, 0.8, 1.1], [0.430, 0.575, 0.672, 0.722, 0.742, 0.748, 0.742, 0.722, 0.695])
GB, GBN, (GI1, GI2) = outline(gb_front, gb_side, gb_rear, 0.075, 0.300, GH_COUNTS)
roof_side = Spline([-1.6, -1.2, -0.9, -0.5, -0.1, 0.25, 0.5], [0.360, 0.460, 0.512, 0.545, 0.545, 0.515, 0.480])


def gr_front(x):
    return 0.260 - 0.110 * np.abs(np.asarray(x, float) / 0.55) ** 2.2


def gr_rear(x):
    return -1.030 + 0.105 * np.abs(np.asarray(x, float) / 0.55) ** 2.3


GR, GRN, _ = outline(gr_front, roof_side, gr_rear, 0.075, 0.240, GH_COUNTS)


def zc_roof(y): return arc(ROOF, y)


def T_roof(x, y):
    return zc_roof(y) - 0.042 * np.abs(np.asarray(x, float) / 0.55) ** 2.2


GBZ = T_low(GB[:, 0], GB[:, 1]) - 0.010
GRZ = T_roof(GR[:, 0], GR[:, 1])
GB3 = np.concatenate([GB, GBZ[:, None]], 1)
GR3 = np.concatenate([GR, GRZ[:, None]], 1)
GWF = sstep(0.3, 0.9, GRN[:, 1]); GWR = sstep(0.3, 0.9, -GRN[:, 1]); GWS = 1 - GWF - GWR
GBULGE = GWF * 0.066 + GWR * 0.066 + GWS * 0.034
GN3 = np.concatenate([(GBN + GRN) * 0.5, np.zeros((len(GB), 1))], 1)


def gh_wall(tau):
    t = tau[:, None]
    return (1 - t) * GB3 + t * GR3 + (GBULGE[:, None] * 4 * t * (1 - t)) * GN3


GH_R = GWF * 0.060 + GWR * 0.080 + GWS * 0.085

GA0, GA1 = GH_COUNTS[0], GH_COUNTS[0] + GH_COUNTS[1]                 # A corner start/end index
GC0, GC1 = GA1 + GH_COUNTS[2], GA1 + GH_COUNTS[2] + GH_COUNTS[3]     # C corner start/end index

# --- wheel arches: the wing swells, and a flat ring drawn with the compass stands round the opening ---
X_LIP = 0.930
RING = 0.056                    # width of the ring
FLARE_CUTS = (0.004, 0.020, 0.040, 0.050, 0.055, 0.060, 0.066, 0.090, 0.120, 0.155, 0.200, 0.245)


def flare(x, y, z):
    """how far the skin moves outwards at a point, metres (vectorised)"""
    x = np.abs(np.asarray(x, float)); y = np.asarray(y, float); z = np.asarray(z, float)
    yw = np.where(y > 0, YW, -YW)
    d = np.hypot(y - yw, z - ZA) - RA
    g = sstep(0.52, 0.72, x) * sstep(0.215, 0.290, z)
    lip = X_LIP - 0.060 * sstep(1.40, 1.72, np.abs(y))                             # towards the bumpers it runs out
    base = 0.036 * sstep(0.260, 0.0, d) * g
    return base + g * sstep(0.0645, 0.0515, d) * np.maximum(lip - x - base, 0.004)


# ------------------------------------------------------------------ outlines cut into the skin
Z_NOSE = Spline([0.0, 0.12, 0.24, 0.36, 0.46, 0.56, 0.66, 0.76, 0.80], [0.6100, 0.6105, 0.6125, 0.6185, 0.6360, 0.6660, 0.6950, 0.7150, 0.7200])


def z_nose(x):
    """front edge of the bonnet: a calm line above the bridge, then over the lamps"""
    return Z_NOSE(np.minimum(np.abs(np.asarray(x, float)), 0.80))


def x_bonnet(y):
    """side edge of the bonnet"""
    return side_x(y) - 0.176 - 0.030 * sstep(1.45, 1.95, y)


YC_F, YC_R = 1.900, -1.930                                  # here the unrolled outline of a lamp turns the corner


def s_front(x, y):
    """way along the nose from the middle, round the corner and back along the wing: lamps are drawn in (s, z)"""
    return np.abs(x) + np.maximum(YC_F - np.asarray(y, float), 0.0)


def s_rear(x, y): return np.abs(x) + np.maximum(np.asarray(y, float) - YC_R, 0.0)


def pebble(cx, cz, a, b, tilt, n=26, p=2.5, flat=0.0):
    """outline of a polished stone: an oval that is a little fuller than an ellipse, turned by `tilt`; flat: upper side pressed down"""
    t = np.linspace(0, 2 * np.pi, n, endpoint=False); c, s = np.cos(t), np.sin(t); u = a * np.sign(c) * np.abs(c) ** (2 / p); v = b * np.sign(s) * np.abs(s) ** (2 / p) * np.where(s > 0, 1 - flat, 1)
    C, S = np.cos(tilt), np.sin(tilt); return [(float(cx + C * i - S * j), float(cz + S * i + C * j)) for i, j in zip(u, v)]


HL = pebble(0.632, 0.650, 0.190, 0.071, 0.10)               # head lamp, (s, z)
HL_R = 0.004
INT = [(0.112, 0.318), (0.112, 0.470), (0.300, 0.482), (0.520, 0.476), (0.606, 0.420), (0.560, 0.318)]      # one of the two mouths; between them stands the bridge with the goat
INT_R = 0.040
TL = pebble(0.690, 0.668, 0.150, 0.066, -0.06)              # tail lamp, (s, z)
TL_R = 0.004
XT, ZTG = 0.505, 0.585                                     # half width of the tailgate between the lamps, its lower edge
YD0, YD1 = 0.785, -0.430                                   # shut lines of the door
ZD0 = 0.262
PIPE = (0.460, -2.085, 0.270); PIPE_R, PIPE_HOLE = 0.056, 0.072     # two fat round pipes, one on each side
FLAP = (-1.640, 0.800, 0.052)                              # round fuel flap, right side: y, z, radius

# --- the blade that pops up: a slice of the tailgate below the glass, as wide as the tail ---
BLADE_Y = (-1.690, -1.905)                                 # front and rear edge in the middle
BLADE_X = 0.560                                            # half width
BLADE_R = 0.030


def blade_y(x, k):
    """front (k 0) and rear (k 1) edge: they bend with the foot of the glass and with the tail"""
    q = np.abs(np.asarray(x, float) / 0.6)
    return BLADE_Y[0] + 0.145 * q ** 2.3 if k == 0 else BLADE_Y[1] + 0.120 * q ** 2.3


RAILZ = lambda y: float(T_roof(roof_side(y), y))
ZB = lambda y: float(z_sh(y)) + 0.022
_yAb = float(GB3[GA1][1]) - 0.026
_yAt = float(GR3[GA1][1]) - 0.034
_zAb = float(z_sh(_yAb)); _zAt = RAILZ(_yAt)


def a_line(z):
    """rear edge of the windscreen pillar"""
    return _yAb + (_yAt - _yAb) * (z - _zAb) / (_zAt - _zAb)


HB = 0.024                                                 # half the visible width of the pillar behind the door
Z_T = lambda y: RAILZ(y) - 0.062
DLO = (-0.17, 1.238, 1.78)                                 # the side windows end under an arc of their own
Z_W = lambda y: min(Z_T(y), float(arc(DLO, y)))
FG = [(a_line(ZB(_yAb)), ZB(_yAb)), (a_line(Z_W(_yAt)), Z_W(_yAt)), (0.06, Z_W(0.06)), (-0.17, Z_W(-0.17)), (YD1 + HB, Z_W(YD1 + HB)), (YD1 + HB, ZB(YD1)), (0.15, ZB(0.15))]
RG = [(YD1 - HB, ZB(YD1)), (YD1 - HB, Z_W(YD1 - HB)), (-0.62, Z_W(-0.62)), (-0.80, Z_W(-0.80)), (-0.97, Z_W(-0.97)), (-1.120, Z_W(-1.120)), (-1.125, ZB(-1.125) + 0.004), (-0.95, ZB(-0.95)), (-0.70, ZB(-0.70))]
FG_R, RG_R = 0.024, 0.016
# half widths of the screens at the two heights ZSC: windscreen, tailgate glass, the frame of the tailgate round it
ZSC = (0.930, 1.220)
XS = (float(np.interp(ZSC[0], [GB3[GA0][2], GR3[GA0][2]], [GB3[GA0][0], GR3[GA0][0]])) - 0.012, float(np.interp(ZSC[1], [GB3[GA0][2], GR3[GA0][2]], [GB3[GA0][0], GR3[GA0][0]])) - 0.012)
XB = (0.500, 0.400)
XH = (0.560, 0.452)
