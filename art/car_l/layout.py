"""Paint atlas of the Bull, shared by the shapes (Blender) and the painter (Pillow). Pure Python. Everything in metres on a sheet of 2.7 m."""
import math
import design as D
SIDE = 2.7                                                                   # 4096 px = 2.7 m, 1517 px to the metre
S = 1.0 / SIDE
# lower left corner, width, height
GUARD_R, GUARD_L = (0.020, 2.110, 1.740, 0.560), (0.020, 1.535, 1.740, 0.560)
BONNET, TANK = (1.785, 1.790, 0.890, 0.890), (1.785, 0.860, 0.320, 0.900)
W1, W2, W3 = (0.020, 0.800, 0.700, 0.700), (0.745, 0.800, 0.700, 0.700), (1.470, 0.800, 0.290, 0.700)      # worn paint in the first, second and third colour, for everything without a place of its own
CREAM = (2.140, 0.900, 0.200, 0.200)
PATCH = {1: W1, 2: W2, 3: W3, 4: CREAM}
ARC = D.GUARD_R * (D.GUARD_A1 - D.GUARD_A0)


def fold(x, w): x = abs(x) % (2 * w); return x if x <= w else 2 * w - x


def patch(k, a, b, m=0.012):
    x, y, w, h = PATCH[k]; return ((x + m + fold(a, w - 2 * m)) * S, (y + m + fold(b, h - 2 * m)) * S)


def guard(side, t, x):
    """t: metres along the arc from the front edge; x: across the car (its real x)"""
    x0, y0, w, h = GUARD_R if side > 0 else GUARD_L; q = x - (D.GUARD_X0 if side > 0 else -D.GUARD_X1); return ((x0 + 0.008 + t) * S, (y0 + 0.055 + q) * S)


def bonnet(y, dev):
    """dev: way from the middle line, measured on the sheet, positive to the right"""
    x0, y0, w, h = BONNET; return ((x0 + 0.030 + y - D.BON_Y0) * S, (y0 + h / 2 - dev) * S)


def tank(y, dev): x0, y0, w, h = TANK; return ((x0 + 0.020 + y - D.TANK_Y0) * S, (y0 + h / 2 - dev) * S)
