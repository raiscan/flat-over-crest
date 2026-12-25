"""Paint UV atlas layout of the Pip, shared by the UV assignment (Blender) and the livery painter (PIL). Pure Python."""
S = 1.0 / 4.55                # uv units per metre  (4096 px = 4.55 m, 900 px/m)
YMIN, YMAX = -1.80, 1.80
Z0 = 0.15
RIGHT = (0.008, 0.722)        # origin (u at y=YMIN, v at z=Z0); nose to the right
LEFT = (0.008, 0.440)         # origin (u at y=YMAX, v at z=Z0); nose to the left
TOP = (0.008, 0.255)          # u at y=YMIN, v centre line (x=0); car's left side up
FRONT = (0.808, 0.820)        # rotated: u = u0 + (z-Z0)*S, v = vc + x*S
REAR = (0.808, 0.460)         # rotated: u = u0 + (z-Z0)*S, v = vc - x*S
# small patches in the strip at the bottom: plain first, second and third colour, and a comb of thin dark bars ("ink") that the game
# turns light by itself when the car is painted dark
SW = {1: (0.030, 0.035), 2: (0.070, 0.035), 3: (0.110, 0.035)}
INK = (0.160, 0.035)          # middle of the comb's middle bar
MIRR = (0.250, 0.010)         # the odd mirror: u = u0 + (x - 0.70)*S or y, v = v0 + (z - 0.80)*S


def uv_right(y, z): return (RIGHT[0] + (y - YMIN) * S, RIGHT[1] + (z - Z0) * S)
def uv_left(y, z): return (LEFT[0] + (YMAX - y) * S, LEFT[1] + (z - Z0) * S)
def uv_top(x, y): return (TOP[0] + (y - YMIN) * S, TOP[1] - x * S)
def uv_front(x, z): return (FRONT[0] + (z - Z0) * S, FRONT[1] + x * S)
def uv_rear(x, z): return (REAR[0] + (z - Z0) * S, REAR[1] - x * S)


def explicit(uv):
    """how the part builder writes down a fixed place in the atlas (see assign_paint_uv in build.py)"""
    return (-1.0 - uv[0], uv[1])


def paint_uv(node, co, n, mid=None, zmax=None):
    """co, n: world position and (custom) normal as 3-tuples; mid, zmax: middle and top of the whole face, so that a face never splits over two charts."""
    x, y, z = co; nx, ny, nz = n; mx, my, mz = mid or co; zmax = z if zmax is None else zmax
    ax, ay, az = abs(nx), abs(ny), abs(nz)
    if zmax > 0.905 and ay > ax:                  # frame of the tailgate and of the windscreen: with the roof
        return uv_top(x, y)
    if nz < 0 and az >= ax and az >= ay:          # undersides take the colour of the nearest outer face
        if abs(my) > 1.55 and abs(mx) < 0.64:
            return uv_front(x, z) if my > 0 else uv_rear(x, z)
        return uv_right(y, z) if mx > 0 else uv_left(y, z)
    if nz > 0 and az >= ax and az >= ay:
        return uv_top(x, y)
    if ay > ax and ay >= az * 0.999:
        return uv_front(x, z) if ny > 0 else uv_rear(x, z)
    if ay > ax:
        return uv_front(x, z) if my > 0 else uv_rear(x, z)
    return uv_right(y, z) if mx > 0 else uv_left(y, z)
