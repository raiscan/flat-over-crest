"""Measures of the Lambkin The Bull. Blender axes: nose +Y, right +X, up +Z, origin on the ground in the middle of the wheelbase (game: x, z, -y)."""
import math

# ---- given by the physics
XW, YF, YR = 0.75, 1.05, -1.05                                               # wheel centres
RF, WF = 0.42, 0.17                                                          # front tyre: radius, width
RR, WR = 0.68, 0.38                                                          # rear tyre
EYE = (0.0, -0.62, 1.72)
MOUTH = (0.31, 0.42, 1.98)                                                   # mouth of the right exhaust
HOOK = (0.0, -1.80, 0.46)
HORSE = (0.0, -3.70, 0.40)                                                   # rest position of the horse (origin 0.40 above the lowest point of its rockers)
RING = (0.0, 0.44, 0.10)                                                     # brass ring on its chest, from its origin
ROPE_N, ROPE_L, ROPE_R = 8, 0.22, 0.012

# ---- ours
RAIL_X, RAIL_Z0, RAIL_Z1 = 0.250, 0.550, 0.670                               # outer face of the channel iron, lower and upper edge
RAD_Y0, RAD_Y1 = 1.275, 1.420                                                # radiator: back, front
RAD_Z0, RAD_Z1, RAD_ZT = 0.555, 1.215, 1.362                                 # foot of the shell, foot of the brass tank, top of the brass tank
BON_Y0, BON_Y1 = 0.470, 1.272                                                # bonnet
BON_Z = 1.062                                                                # its lower edge
HOLE = (0.600, 0.925, 0.118)                                                 # opening for the scoop: y0, y1, half width
TANK_Y0, TANK_Y1 = 0.085, 0.365
CRANK_Z = 0.700
FAN = (0.0, 1.212, 0.905)
LEAN = math.radians(3.0)
STACK_R = 0.0430
GUARD_R, GUARD_X0, GUARD_X1 = 0.785, 0.500, 0.940                            # mudguard: radius, inner and outer edge
GUARD_A0, GUARD_A1 = math.radians(27), math.radians(152)                     # from the front edge over the top to the rear edge
HOOP_X, HOOP_Y, HOOP_Z, HOOP_R = 0.440, -1.150, 2.100, 0.0215
WORKS = ('#1d1b1e', '#b8321f', '#f0a21e')


def stack_x(z): return MOUTH[0] - (MOUTH[2] - z) * math.tan(LEAN)


def bonnet_half(y):
    """half width and height of the top of the bonnet: it opens a little towards the radiator"""
    f = (y - BON_Y0) / (BON_Y1 - BON_Y0); return 0.200 + 0.030 * f, 1.288 + 0.022 * f
