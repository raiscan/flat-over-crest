"""Brenta Lama: every number of the shape. Blender axes: nose +Y, right +X, up +Z, metres.
A short mid-engined wedge. The lower body is lofted along the car from named feature lines (c0 centre .. c4 shoulder) that roll into a side wall
given by one smooth function; flares stand round the wheels. The glasshouse is a visor: straight generators between a foot curve and a roof curve."""
import numpy as np
from common import sstep, softramp

XW, YW, ZW = 0.73, 1.09, 0.310
RT = 0.310            # tyre radius
TWF, TWR = 0.21, 0.25  # tyre widths: the rear ones fill the wide blisters
RA = 0.3740           # arch opening radius


class Tab:
    """Straight runs through (y, v[, w]); w = half length of the corner rounding there. bow: extra bulge over the whole length."""
    def __init__(s, *pts, w=0.10, bow=0.0):
        pts = sorted(pts, key=lambda p: p[0])
        s.y = np.array([p[0] for p in pts], float); s.v = np.array([p[1] for p in pts], float)
        s.w = np.array([p[2] if len(p) > 2 else w for p in pts], float)
        for i in range(1, len(pts) - 1):
            s.w[i] = min(s.w[i], 0.49 * (s.y[i] - s.y[i - 1]), 0.49 * (s.y[i + 1] - s.y[i]))
        s.k = np.diff(s.v) / np.diff(s.y); s.bow = bow

    def __call__(s, y):
        y = np.asarray(y, float)
        f = s.v[0] + s.k[0] * (y - s.y[0])
        for i in range(1, len(s.y) - 1):
            w = s.w[i]; x = y - s.y[i]; t = np.clip((x + w) / (2 * w), 0, 1)
            f = f + (s.k[i] - s.k[i - 1]) * np.where(x > w, x, 2 * w * (t ** 3 - 0.5 * t ** 4))
        if s.bow:
            u = (2 * y - s.y[0] - s.y[-1]) / (s.y[-1] - s.y[0])
            f = f + s.bow * (1 - np.clip(u * u, 0, 1))
        return f


# ---------------------------------------------------------------- lower body: flat planes between feature lines, small radii on the edges
# across the car: centre -> XC the crease from the nose corner up to the foot of the screen -> X3 upper inner edge of the blister -> X4 the sharp shoulder -> side wall
YNOSE = lambda x: 1.920 - .070 * (np.asarray(x) / .735) ** 2 - .130 * (np.asarray(x) / .735) ** 6          # plan of the knife edge
YTAIL = lambda x: -1.800 + .012 * (np.asarray(x) / .80) ** 2 + .030 * (np.asarray(x) / .80) ** 8         # plan of the tail lip
X4 = Tab((1.720, .735), (1.42, .772, .12), (1.05, .782, .22), (.55, .766, .16), (-.46, .770, .12), (-.80, .822, .12), (-1.42, .832, .16), (-1.758, .816))        # shoulder edge
X3 = Tab((1.80, .640), (1.36, .652, .10), (1.05, .652, .12), (.60, .640, .12), (.10, .690), (-.5, .700), (-1.76, .690))                             # inner upper edge of the blister
XC = Tab((1.84, .596), (.58, .500, .06), (.2, .52), (-1.76, .56))                                                                 # crease on the lid
ZC = Tab((1.920, .500), (.76, .738, .10), (.2, .738), (-1.0, .786), (-1.50, .794), (-1.80, .792))                                   # centre line
CROWN = Tab((1.92, .018), (.6, .030), (-1.2, .01), (-1.8, .012))                                                               # hardly any round between the creases
Z3 = Tab((1.90, .492), (1.76, .530, .05), (1.34, .738, .08), (1.08, .782, .10), (.60, .744, .10), (.10, .734, .2), (-.42, .764, .16), (-.86, .824, .14), (-1.36, .832, .14), (-1.76, .796))
Z4 = Tab((1.90, .478), (1.76, .514, .05), (1.34, .722, .08), (1.08, .768, .10), (.60, .732, .10), (.10, .724, .2), (-.42, .754, .16), (-.86, .812, .14), (-1.36, .820, .14), (-1.76, .784))
WC, W3, R4 = .006, .008, .009          # half widths of the rounding at the two creases, radius of the shoulder
RAD_C4 = lambda y: np.full(np.shape(y), R4)
KICK = .036            # height of the ducktail


def ramp(x, w):
    """0 below, x above, rounded over 2w"""
    t = np.clip((x + w) / (2 * w), 0, 1); return np.where(x > w, x, 2 * w * (t ** 3 - .5 * t ** 4))


def topz(x, y):
    x = np.asarray(x, float); a, b, c = XC(y), X3(y), X4(y); z0, cr = ZC(y), CROWN(y); z1 = z0 - cr * a * a
    ka = (Z3(y) - z1) / (b - a); kb = (Z4(y) - Z3(y)) / (c - b); ra, rb = ramp(x - a, WC), ramp(x - b, W3); xm = x - ra
    return z0 - cr * xm ** 2 + ka * (ra - rb) + kb * rb + KICK * np.clip((-1.635 - y) / .165, 0, 1.1) ** 1.6 * (1 - .55 * np.clip((x - .50) / .31, 0, 1))


# ---------------------------------------------------------------- side wall: x = X(y, z), two planes that meet in a line along the flank
W = Tab((1.720, .748), (1.50, .804, .07), (1.32, .819, .08), (.86, .819, .10), (.64, .792, .10), (-.50, .796, .07), (-.68, .858, .07), (-1.46, .864, .14), (-1.758, .836))
ZK = Tab((1.72, .420), (1.30, .500, .15), (-.6, .500, .3), (-1.758, .560))
W_YF, W_YR = 1.720, -1.758
W0Z = Tab((1.72, .180), (.75, .178), (-.75, .186), (-1.28, .225, .15), (-1.758, .388))
LEAN = .30             # the face under the knife edge leans back


def wallx(y, z):
    y = np.asarray(y, float); z = np.asarray(z, float); w, zk, z4 = W(y), ZK(y), topz(X4(y), y); up = ramp(z - zk, .030); lo = ramp(zk - z, .030)
    k = (w - X4(y)) / np.maximum(z4 - zk, .02); return w - k * up - .17 * lo


FLARE = {1: (.030, .058), -1: (.030, .060)}      # height and reach of the lips of the arches


def flare(y, z):
    out = 0.0
    for s, (a, w) in FLARE.items():
        d = np.hypot(y - s * YW, z - ZW) - RA
        out = out + a * np.clip(softramp(1 - d / w, .12), 0, 1.10)
    return out


# front fascia: per wall line the plan curve y(x) and height z(x); x = the column's x at the nose edge
F_Y = [lambda x, c=c, e=e: YNOSE(x) - (c + (e - c) * (np.asarray(x) / .735) ** 2) for c, e in ((.142, .098), (.098, .074), (.112, .080), (.052, .036), (.018, .012))]
F_Z = [Tab((0, .170), (.43, .172), (.735, .180)),
       Tab((0, .226), (.43, .229), (.735, .244)),
       Tab((0, .246), (.43, .250), (.735, .268)),
       Tab((0, .420), (.43, .417), (.735, .392)),
       Tab((0, .458), (.43, .454), (.735, .428))]
F_XS = [.970, 1.000, 1.0, 1.0, 1.004]

B_Y = [Tab((0, -1.700), (.60, -1.696), (.74, -1.685), (.816, -1.668), w=.06),
       Tab((0, -1.800), (.60, -1.794), (.74, -1.780), (.816, -1.756), w=.05),
       Tab((0, -1.796), (.60, -1.790), (.74, -1.776), (.816, -1.756), w=.05),
       Tab((0, -1.748), (.60, -1.746), (.74, -1.744), (.816, -1.744), w=.05),
       Tab((0, -1.754), (.60, -1.752), (.74, -1.750), (.816, -1.750), w=.05)]
B_Z = [Tab((0, .335), (.40, .335), (.57, .386, .06), (.816, .388)),          # cut up under the lamps: the wide tyres show from behind
       Tab((0, .400), (.40, .400), (.57, .430, .06), (.816, .432)),
       Tab((0, .546), (.816, .544)),
       Tab((0, .562), (.816, .560)),
       Tab((0, .784), (.58, .782), (.816, .748))]
B_XS = [.985, 1.0, 1.0, 1.0, 1.002]

# ---------------------------------------------------------------- visor glasshouse: matching points of the foot curve (x, y) and of the roof edge (x, y)
G_FOOT = [(0, .752), (.230, .722), (.434, .638), (.586, .498), (.680, .318), (.726, .098), (.744, -.160), (.746, -.450), (.740, -.800), (.726, -1.200), (.700, -1.480), (.684, -1.630)]
G_ROOF = [(0, .202), (.176, .187), (.334, .142), (.454, .064), (.526, -.044), (.562, -.176), (.576, -.330), (.580, -.540), (.586, -.850), (.590, -1.200), (.588, -1.480), (.580, -1.630)]
G_ZC = Tab((.21, 1.092), (-.12, 1.126, .22), (-.44, 1.112, .20), (-1.66, .806))       # centre line of roof and deck: one steady fall to the tail
G_CROWN = Tab((.21, .115), (-.45, .115, .2), (-.90, .030, .25), (-1.66, .012))          # fall towards the sides: z = zc - k x^2
G_RAD = .015          # rolling of the roof edge


def roof_z(x, y):
    return G_ZC(y) - G_CROWN(y) * np.asarray(x, float) ** 2


BELT = Tab((.70, .738), (.16, .748, .2), (-.14, .796, .14), (-.36, .884, .14), (-.62, 1.030))     # lower edge of the side windows (y, z)
