"""Design curves of the Hollbach Teatime: a low coupe with a long flat bonnet, one taut arc from the screen to a short upright tail, and creases that run through. Pure numpy.
Blender axes: X right, Y nose, Z up, metres. Low shell (below the glass) + greenhouse shell. The bumpers and the pop-up blade are cut out of the
skin (painted, flush); the folds of the bonnet and the bands round the wheel arches are made in body.sculpt().
Every outline that is cut into the skin (lamps, mouths, windows, doors, blade) stands here too, so that tools/shape_np.py can draw the car without Blender."""
import numpy as np
from common import Spline, softramp, sstep, outline, unit

YF, YR = 2.118, -2.050          # foremost and rearmost point of the skin; the nose reaches out farther than the tail
YW = 1.235                      # wheel centres +-
ZW, RT = 0.325, 0.325
TW = 0.22                       # tyre width
XW = 0.79
RA, ZA = 0.388, 0.338           # arch opening: radius and height of its centre (rally springs: a finger more air than on the road)

# --- the roof in the side view: (y, z of the highest point, radius); the peak is over the front seats, ahead of it the arc bends sooner into the screen ---
ROOF, ROOF_F = (-0.08, 1.340, 2.60), (-0.08, 1.340, 1.45)


def arc(c, y): return c[1] - c[2] + np.sqrt(np.maximum(c[2] ** 2 - (np.asarray(y, float) - c[0]) ** 2, 1e-6))


# --- lower body plan ---
side_x = Spline([-2.4, -2.05, -1.8, -1.5, -1.1, -0.6, 0.0, 0.6, 1.0, 1.4, 1.75, 2.0, 2.4],
                [0.640, 0.758, 0.822, 0.860, 0.872, 0.868, 0.862, 0.860, 0.860, 0.850, 0.806, 0.738, 0.560])


def front_y(x):
    return YF - 0.265 * np.abs(np.asarray(x, float) / 0.8) ** 2.6


def rear_y(x):
    return YR + 0.185 * np.abs(np.asarray(x, float) / 0.8) ** 2.8


LOW_COUNTS = (22, 20, 98, 18, 23)
C0, N0, (LI1, LI2) = outline(front_y, side_x, rear_y, 0.300, 0.290, LOW_COUNTS)
WF = sstep(0.16, 0.94, N0[:, 1])       # front weight
WR = sstep(0.16, 0.94, -N0[:, 1])      # rear weight
WS = 1 - WF - WR

# height of the body's top edge along the side: a long bonnet that stays high over the wheel, a high level waistline, and a tail that falls on in the line of the roof
z_sh = Spline([-2.4, -2.0, -1.85, -1.65, -1.4, -1.1, -0.7, 0.0, 0.5, 0.9, 1.2, 1.5, 1.75, 1.95, 2.1, 2.4], [0.780, 0.840, 0.872, 0.909, 0.936, 0.951, 0.956, 0.953, 0.946, 0.928, 0.892, 0.840, 0.786, 0.732, 0.684, 0.560])
crown = Spline([-2.4, -2.0, -1.6, -1.2, -0.8, 0.0, 0.8, 1.1, 1.6, 1.9, 2.1, 2.4], [0.024, 0.030, 0.036, 0.034, 0.026, 0.022, 0.034, 0.042, 0.050, 0.050, 0.046, 0.040])
# the crisp line low on the door, climbing a little to the back
z_c = Spline([-2.4, -1.6, -0.8, 0.0, 0.8, 1.6, 2.4], [0.425, 0.418, 0.402, 0.378, 0.354, 0.344, 0.340])

# the edge of the waist: above it the flank turns to the sky. It carries on the shut line of the bonnet and ends at the tip of the tail lamp
z_l = Spline([-2.4, -2.0, -1.6, -1.2, -0.7, 0.0, 0.7, 1.2, 1.6, 1.9, 2.4], [0.770, 0.808, 0.838, 0.858, 0.868, 0.870, 0.864, 0.832, 0.772, 0.690, 0.500])

# two folds in the bonnet that run from the screen pillars to the upper corners of the mouth; the middle stands higher
SW_X = Spline([0.6, 0.95, 1.3, 1.65, 1.95, 2.2], [0.585, 0.560, 0.522, 0.478, 0.432, 0.40])
SW_H, SW_W = 0.0110, 0.020


def swage(x, y):
    x = np.abs(np.asarray(x, float)); y = np.asarray(y, float)
    return SW_H * sstep(0.36, 0.84, front_y(np.minimum(x, 0.8)) - y) * sstep(0.88, 1.10, y) * sstep(SW_X(y) + SW_W, SW_X(y) - SW_W, x)


def T_low(x, y):
    x = np.asarray(x, float); y = np.asarray(y, float)
    q = np.clip(np.abs(x) / (side_x(y) - 0.04), 0, 1.25); k = sstep(0.9, 1.5, y); p = 2.5 + 0.8 * sstep(-0.9, -1.6, y)      # on the nose the fall ends softly
    return z_sh(y) + crown(y) * ((1 - k) * (1 - q ** p) + k * (1 - sstep(0.35, 1.22, q))) + swage(x, y) + 0.010 * sstep(-1.87, -1.96, y - 0.185 * (np.abs(x) / 0.8) ** 2.8)      # the last two fingers of the tail turn up: a lip


# heights where something happens; mesh rows are laid exactly on these
ZF_CUT, ZR_CUT = 0.600, 0.600   # upper edges of the bumpers
F_LEV = [0.0, 0.232, 0.250, 0.272, 0.300, 0.325, 0.350, 0.380, 0.412, 0.444, 0.474, 0.504, 0.532, 0.556, 0.578, 0.600, 0.618, 0.638, 0.660, 0.682, 0.704, 0.726]
R_LEV = [0.0, 0.285, 0.315, 0.345, 0.380, 0.420, 0.455, 0.490, 0.520, 0.545, 0.566, 0.584, 0.600, 0.620, 0.650, 0.682, 0.714, 0.746, 0.776, 0.804, 0.828, 0.850]


def side_levels(zc, zl, zs):
    lo = [0.0 * zc, 0.225 + 0 * zc, 0.246 + 0 * zc, 0.270 + 0 * zc, 0.296 + 0 * zc, 0.316 + 0 * zc]
    mid = [zc - 0.018, zc - 0.006, zc - 0.001, zc + 0.005, zc + 0.018]
    return lo + mid + [zc + 0.018 + (zl - 0.014 - zc - 0.018) * t for t in (0.10, 0.24, 0.42, 0.61, 0.81)] + [zl - 0.012, zl - 0.003, zl + 0.003, zl + 0.012] + [zl + (zs - zl) * t for t in (0.42, 0.75)]


def off_side(z, zc, zl, e=1.0):
    """e: how much there is of the low line; round the corners of the car it fades out, else it would run on into the bumpers as a dent"""
    t = np.clip((z - zc) / (zl - zc), 0, 1)
    o = 0.017 * e * sstep(-0.04, 0.17, t) * (1 - sstep(0.10, 0.62, t))      # a hollow right above the line, so that the line stands out
    o = o + 0.022 * np.maximum((t - 0.30) / 0.70, 0) ** 2      # the flank is nearly upright up to the edge of the waist
    o = o + 0.72 * softramp(z - zl, 0.004)          # above it, it turns to the sky
    o = o + 0.40 * (0.3 + 0.7 * e) * softramp(zc - z, 0.0035 + 0.03 * (1 - e))         # below the line the sill is folded under
    o = o + 0.45 * softramp(0.236 - z, 0.012)
    return o


def _roll(z, z0, R, k=0.6):
    """a circle that starts upright at height z0 and goes on straight once it leans back by asin(k)"""
    d = np.maximum(np.asarray(z, float) - z0, 0); c = np.minimum(d, k * R); return R - np.sqrt(R * R - c * c) + (d - c) * k / np.sqrt(1 - k * k)


def off_front(z):
    o = 0.07 * np.maximum(z - 0.33, 0) + _roll(z, 0.596, 0.165, 0.81)      # an upright face, then one turn that runs out into the bonnet
    o = o + 0.10 * softramp(0.345 - z, 0.02)
    o = o + 0.45 * softramp(0.250 - z, 0.02)
    return o


def off_rear(z):
    o = 0.36 * softramp(z - 0.600, 0.030)           # the bumper stands out, above it the tail leans forward up to the lip
    o = o + 0.10 * softramp(0.450 - z, 0.03)
    o = o + 0.45 * softramp(0.330 - z, 0.02)
    return o


ZCO, ZLO = z_c(C0[:, 1]), z_l(C0[:, 1]); ELO = sstep(0.55, 0.97, WS)


def low_off(z, zs):
    """Inward offset for each outline sample at heights z (Nu,)."""
    return WF * off_front(z) + WR * off_rear(z) + WS * off_side(z, ZCO, ZLO, ELO)


Z_BOT = WS * 0.208 + WF * 0.208 + WR * 0.262


def low_shoulder():
    zs = z_sh(C0[:, 1])
    for _ in range(200):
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
    for f, r, s in zip(F_LEV, R_LEV, side_levels(ZCO, ZLO, ZS)):
        z = WF * f + WR * r + WS * s if f > 0 else Z_BOT
        t = np.clip((z - Z_BOT) / (ZS - Z_BOT) / tauA, 0, 0.985)
        t = t if prev is None else np.maximum(t, np.minimum(prev + 0.002, 0.992)); prev = t; rows.append(t)
    return rows


D_IN = (WF * 0.090 + WF ** 2 * 0.050 + WR * 0.120 + WS * 0.085) * (1 - 0.6 * WF * WS)                 # how far in the band runs that carries the rounding; less at the corner of the nose, where it would cross itself


def low_fillet_r():
    return WF * 0.060 + WF ** 4 * 0.500 + WR * 0.024 + WS * 0.045


# --- greenhouse ---
GH_COUNTS = (18, 8, 58, 14, 15)


def gb_front(x):   # windscreen base in plan
    return 0.960 - 0.190 * np.abs(np.asarray(x, float) / 0.72) ** 2.2


def gb_rear(x):    # foot of the tailgate glass
    return -1.720 + 0.170 * np.abs(np.asarray(x, float) / 0.6) ** 2.3


gb_side = Spline([-2.0, -1.68, -1.30, -0.9, -0.5, 0.0, 0.4, 0.8, 1.1], [0.400, 0.536, 0.644, 0.716, 0.756, 0.768, 0.764, 0.742, 0.712])
GB, GBN, (GI1, GI2) = outline(gb_front, gb_side, gb_rear, 0.075, 0.300, GH_COUNTS)
roof_side = Spline([-1.6, -1.2, -0.9, -0.5, -0.1, 0.25, 0.5], [0.340, 0.436, 0.486, 0.532, 0.548, 0.532, 0.498])


def gr_front(x):
    return 0.170 - 0.110 * np.abs(np.asarray(x, float) / 0.55) ** 2.2


def gr_rear(x):
    return -0.800 + 0.100 * np.abs(np.asarray(x, float) / 0.55) ** 2.3


GR, GRN, _ = outline(gr_front, roof_side, gr_rear, 0.075, 0.240, GH_COUNTS)


def zc_roof(y): return np.where(np.asarray(y, float) > ROOF[0], arc(ROOF_F, y), arc(ROOF, y))


def T_roof(x, y):
    return zc_roof(y) - 0.056 * np.abs(np.asarray(x, float) / 0.55) ** 2.2


GBZ = T_low(GB[:, 0], GB[:, 1]) - 0.010 * sstep(-1.60, -1.42, GB[:, 1])      # behind, the glass leaves the deck at so flat an angle that both have to meet edge to edge
GRZ = T_roof(GR[:, 0], GR[:, 1])
GB3 = np.concatenate([GB, GBZ[:, None]], 1)
GR3 = np.concatenate([GR, GRZ[:, None]], 1)
GWF = sstep(0.3, 0.9, GRN[:, 1]); GWR = sstep(0.3, 0.9, -GRN[:, 1]); GWS = 1 - GWF - GWR
GBULGE = GWF * 0.062 + GWR * 0.026 + GWS * 0.030
GN3 = np.concatenate([(GBN + GRN) * 0.5, np.zeros((len(GB), 1))], 1)


GFOOT = 0.050 * sstep(-0.80, -1.30, GB[:, 1]) * sstep(0.95, 0.60, -GRN[:, 1])      # behind the windows the pillar runs out into the haunch in a hollow


def gh_wall(tau):
    t = tau[:, None]
    return (1 - t) * GB3 + t * GR3 + (GBULGE[:, None] * 4 * t * (1 - t) + GFOOT[:, None] * np.maximum(1 - t / 0.42, 0) ** 2) * GN3


GH_R = GWF * 0.250 + GWR * 0.200 + GWS * 0.070

GA0, GA1 = GH_COUNTS[0], GH_COUNTS[0] + GH_COUNTS[1]                 # A corner start/end index
GC0, GC1 = GA1 + GH_COUNTS[2], GA1 + GH_COUNTS[2] + GH_COUNTS[3]     # C corner start/end index

def arch(y, z):
    """distance from the edge of the wheel opening; below the hub it opens a finger wider, for the steered wheel"""
    return np.hypot(np.abs(y) - YW, np.asarray(z, float) - ZA) - RA - 0.014 * sstep(0.38, 0.24, z)


# --- wheel arches: half round, a wide flat band drawn with the compass, and behind its crisp edge a short hollow step down to the wing ---
X_LIP = 0.930
BAND, FALL = 0.090, 0.040       # width of the band; how far the hollow reaches
FLARE_CUTS = (0.004, 0.030, 0.062, 0.084, 0.0889, 0.0911, 0.095, 0.101, 0.109, 0.119, 0.130)


def flare(x, y, z):
    """how far the skin moves outwards at a point, metres (vectorised)"""
    x = np.abs(np.asarray(x, float)); y = np.asarray(y, float); z = np.asarray(z, float)
    d = arch(y, z)
    g = sstep(0.52, 0.72, x) * sstep(0.215, 0.290, z)
    lip = X_LIP - 0.070 * sstep(1.36, 1.76, np.abs(y)) - 0.06 * np.clip(d, 0, BAND) - 0.9 * np.maximum(z - 0.60, 0) ** 2      # it runs out towards the bumpers and leans in with the flank
    t = np.clip((d - BAND) / FALL, 0, 1)
    return g * np.maximum(lip - x, 0.004) * (1 - t) ** 2


# ------------------------------------------------------------------ outlines cut into the skin
Z_NOSE = Spline([0.0, 0.12, 0.24, 0.36, 0.46, 0.56, 0.66, 0.76, 0.80], [0.6680, 0.6680, 0.6680, 0.6690, 0.6720, 0.6860, 0.7040, 0.7220, 0.7300])


def z_nose(x):
    """front edge of the bonnet: a calm line above the mouth, then over the lamps"""
    return Z_NOSE(np.minimum(np.abs(np.asarray(x, float)), 0.80))


def z_bonnet(y):
    """side edge of the bonnet: it lies on the front arch and carries on the edge of the waist"""
    return z_l(y) + 0.007


def zf_cut(s):
    """upper edge of the front bumper, along the way round the nose: under the bonnet in the middle, below the lamps outside; the step lies behind the lamp"""
    return Z_NOSE(np.minimum(s, 0.8)) + (ZF_CUT - Z_NOSE(np.minimum(s, 0.8))) * sstep(0.52, 0.62, s)


YC_F, YC_R = 1.910, -1.900                                  # here the unrolled outline of a lamp turns the corner


def s_front(x, y):
    """way along the nose from the middle, round the corner and back along the wing: lamps are drawn in (s, z)"""
    return np.abs(x) + np.maximum(YC_F - np.asarray(y, float), 0.0)


def s_rear(x, y): return np.abs(x) + np.maximum(np.asarray(y, float) - YC_R, 0.0)


def pebble(cx, cz, a, b, tilt, n=26, p=2.5, flat=0.0):
    """outline of a polished stone: an oval that is a little fuller than an ellipse, turned by `tilt`; flat: upper side pressed down"""
    t = np.linspace(0, 2 * np.pi, n, endpoint=False); c, s = np.cos(t), np.sin(t); u = a * np.sign(c) * np.abs(c) ** (2 / p); v = b * np.sign(s) * np.abs(s) ** (2 / p) * np.where(s > 0, 1 - flat, 1)
    C, S = np.cos(tilt), np.sin(tilt); return [(float(cx + C * i - S * j), float(cz + S * i + C * j)) for i, j in zip(u, v)]


HL = [(0.436, 0.612), (0.420, 0.684), (0.600, 0.722), (0.790, 0.752), (0.995, 0.784), (0.960, 0.716), (0.880, 0.648), (0.770, 0.600), (0.600, 0.582)]      # head lamp, (s, z): a blade swept back into the wing
HL_R = 0.012
MOUTHS = [[(-0.10, 0.326), (-0.10, 0.640), (0.338, 0.640), (0.345, 0.590), (0.268, 0.326)], [(0.500, 0.318), (0.452, 0.446), (0.686, 0.462), (0.686, 0.318)]]      # half of the wide mouth, and the small one at the corner
INT_R = 0.024
TL = [(0.430, 0.716), (0.462, 0.822), (0.700, 0.838), (0.900, 0.842), (1.110, 0.830), (0.980, 0.768), (0.840, 0.722), (0.640, 0.702)]      # tail lamp, (s, z)
TL_R = 0.010
XT, ZTG = 0.505, 0.622                                     # half width of the tailgate between the lamps, its lower edge
YD0, YD1 = 0.785, -0.430                                   # shut lines of the door
ZD0 = 0.262
DOOR = [(YD0, ZD0), (YD0, 1.2), (YD1, 1.2), (YD1, 0.800), (YD1 + 0.045, 0.560), (YD1 + 0.165, ZD0)]      # its rear edge leans forward at the foot
PIPE = (0.460, -2.055, 0.270); PIPE_R, PIPE_HOLE = 0.056, 0.072     # two fat round pipes, one on each side
FLAP = (-1.340, 0.900, 0.046)                              # round fuel flap, right side: y, z, radius

# --- the blade that pops up: a slice of the tailgate below the glass, as wide as the tail ---
BLADE_Y = (-1.738, -1.928)                                 # front and rear edge in the middle
BLADE_X = 0.560                                            # half width
BLADE_R = 0.030


def blade_y(x, k):
    """front (k 0) and rear (k 1) edge: they bend with the foot of the glass and with the tail"""
    q = np.abs(np.asarray(x, float) / 0.6)
    return BLADE_Y[0] + 0.130 * q ** 2.3 if k == 0 else BLADE_Y[1] + 0.140 * q ** 2.3


RAILZ = lambda y: float(T_roof(roof_side(y), y))
ZB = lambda y: float(z_sh(y)) + 0.022
_yAb = float(GB3[GA1][1]) + 0.086
_yAt = float(GR3[GA1][1]) + 0.012
_zAb = float(z_sh(_yAb)); _zAt = RAILZ(_yAt)


def a_line(z):
    """rear edge of the windscreen pillar"""
    return _yAb + (_yAt - _yAb) * (z - _zAb) / (_zAt - _zAb)


HB = 0.024                                                 # half the visible width of the pillar behind the door
Z_T = lambda y: RAILZ(y) - 0.050
DLO = (-0.12, 1.243, 2.10)                                 # the side windows end under an arc of their own
Z_W = lambda y: min(Z_T(y), float(arc(DLO, y)))
_c = np.array([a_line(Z_W(_yAt)), Z_W(_yAt)]); _a = np.array([a_line(1.060), 1.060]); _e = np.array([-0.24, Z_W(-0.24)])      # pillar and roof meet in one sweep, not in a corner
SWEEP = [tuple(float(v) for v in (1 - t) ** 2 * _a + 2 * t * (1 - t) * _c + t * t * _e) for t in np.linspace(0, 1, 9)]
_y0 = a_line(ZB(_yAb) + 0.030)
FG = [(_y0 - 0.004, ZB(_y0)), (_y0, ZB(_y0) + 0.030), *SWEEP, (YD1 + HB, Z_W(YD1 + HB)), (YD1 + HB, ZB(YD1)), (0.15, ZB(0.15))]
RG = [(YD1 - HB, ZB(YD1)), (YD1 - HB, Z_W(YD1 - HB)), (-0.60, Z_W(-0.60)), (-0.76, Z_W(-0.76)), (-0.90, Z_W(-0.90)), (-1.135, ZB(-1.135) + 0.003), (-0.90, ZB(-0.90)), (-0.70, ZB(-0.70))]
FG_R, RG_R = 0.024, 0.008
# half widths of the screens at the two heights ZSC: windscreen, tailgate glass, the frame of the tailgate round it
ZSC = (0.930, 1.220)
_s = GA0 + 2                                               # the screen reaches a little round the corner, so that the pillar stays slim
XS = tuple(float(np.interp(z, [GB3[_s][2], GR3[_s][2]], [GB3[_s][0], GR3[_s][0]])) - 0.006 for z in ZSC)
XB = (0.540, 0.440)
XH = (0.590, 0.484)
