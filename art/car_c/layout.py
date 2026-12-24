"""Paint UV atlas layout, shared by the UV assignment (Blender) and the livery painter (PIL). Pure Python."""
S = 1.0 / 5.9                 # uv units per metre  (4096 px = 5.9 m, 694 px/m)
YMIN, YMAX = -2.25, 2.36
Z0 = 0.15
RIGHT = (0.010, 0.675)        # origin (u at y=YMIN, v at z=Z0); nose to the right
LEFT = (0.010, 0.470)         # origin (u at y=YMAX, v at z=Z0); nose to the left
TOP = (0.010, 0.285)          # u at y=YMIN, v centre line (x=0); car's left side up
FRONT = (0.800, 0.822)        # rotated: u = u0 + (z-Z0)*S, v = vc + x*S
REAR = (0.800, 0.462)         # rotated: u = u0 + (z-Z0)*S, v = vc - x*S
WING_T = (0.010, 0.035)       # u = u0 + (x+0.9)*S, v = vc + (y+2.30)*S
WING_B = (0.320, 0.035)
MISC = (0.630, 0.004)         # wing end plates: u = u0 + (y+2.40)*S, v = v0 + (z-0.95)*S (+0.055 for left)
FLAPS = (0.020, 0.090, 0.020 + 0.19 * S, 0.090 + 0.0855 * S)   # u0, v0, u1, v1 of the mud flap print (all four flaps share it)
MIRR = (0.842, 0.010)         # mirrors: u = u0 + (|x|-0.84)*S ; v = v0 + (z-0.75)*S (+0.06 for left)
SW = {'m1': (0.060, 0.940), 'm2': (0.160, 0.940), 'm3': (0.260, 0.940)}     # flat swatches of the three metals
SWR = 0.035                   # half size of a swatch


def uv_right(y, z): return (RIGHT[0] + (y - YMIN) * S, RIGHT[1] + (z - Z0) * S)
def uv_left(y, z): return (LEFT[0] + (YMAX - y) * S, LEFT[1] + (z - Z0) * S)
def uv_top(x, y): return (TOP[0] + (y - YMIN) * S, TOP[1] - x * S)
def uv_front(x, z): return (FRONT[0] + (z - Z0) * S, FRONT[1] + x * S)
def uv_rear(x, z): return (REAR[0] + (z - Z0) * S, REAR[1] - x * S)


def paint_uv(node, co, n):
    """co, n: world position and (custom) normal as 3-tuples."""
    x, y, z = co; nx, ny, nz = n
    if node == 'wing':
        if abs(nx) > 0.7:
            return (MISC[0] + (y + 2.40) * S, MISC[1] + (z - 0.95) * S + (0.055 if x < 0 else 0.0))
        o = WING_T if nz >= 0 else WING_B
        return (o[0] + (x + 0.9) * S, o[1] + (y + 2.30) * S)
    if node.startswith('mirror'):
        s = 1.0 if x > 0 else -1.0
        return (MIRR[0] + (abs(x) - 0.84) * S + (0.0 if ny < 0.2 else 0.05), MIRR[1] + (z - 0.75) * S + (0.06 if x < 0 else 0.0))
    ax, ay, az = abs(nx), abs(ny), abs(nz)
    if nz < 0 and az >= ax and az >= ay:          # undersides take the colour of the nearest outer face
        if abs(y) > 2.0 and abs(x) < 0.70:
            return uv_front(x, z) if y > 0 else uv_rear(x, z)
        return uv_right(y, z) if x > 0 else uv_left(y, z)
    if nz > 0 and az >= ax and az >= ay:
        return uv_top(x, y)
    if ay > ax and ay >= az * 0.999:
        return uv_front(x, z) if ny > 0 else uv_rear(x, z)
    if ay > ax:
        return uv_front(x, z) if y > 0 else uv_rear(x, z)
    return uv_right(y, z) if x > 0 else uv_left(y, z)
