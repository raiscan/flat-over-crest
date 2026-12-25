"""Paint UV atlas of the vans, shared by the UV assignment (Blender) and the livery painter (PIL). Pure Python.
All charts have the same scale and stand upright: a viewer in front of that side reads them as they are."""
S = 1.0 / 7.0                 # uv units per metre (4096 px = 7 m, 585 px/m)
YMIN, YMAX = -2.64, 2.16
Z0 = 0.16
RIGHT = (0.006, 0.6690)       # origin (u at y=YMIN, v at z=Z0); nose to the right
LEFT = (0.006, 0.3375)        # origin (u at y=YMAX, v at z=Z0); nose to the left
FRONT = (0.1485, 0.0060)      # u of x=0, v of z=Z0
REAR = (0.4370, 0.0060)
TOP = (0.8440, 0.3110)        # u of x=0, v of y=YMIN; nose up
# plain patches: first, second, third colour of the van, then fixed colours; and a comb of thin dark bars ("ink") that the game turns
# light by itself when the van is painted dark
SW = {k: (0.605 + 0.034 * i, 0.022) for i, k in enumerate((1, 2, 3, 'cream', 'choc', 'sauce', 'white', 'black', 'steel'))}
INK = (0.930, 0.022)
WAFFLE = (0.590, 0.180, 0.770, 0.300)      # wraps round the cone: u round it, v up
STRIPE = (0.780, 0.180, 0.990, 0.300)      # awning cloth, 1.47 m x 0.84 m
SWIRL = (0.590, 0.050, 0.690, 0.170)       # ice cream: v up the swirl
SIDE_SW = (0.700, 0.050, 0.990, 0.170)     # spare field for small signs, 2.03 m x 0.84 m


def uv_right(y, z): return (RIGHT[0] + (y - YMIN) * S, RIGHT[1] + (z - Z0) * S)
def uv_left(y, z): return (LEFT[0] + (YMAX - y) * S, LEFT[1] + (z - Z0) * S)
def uv_top(x, y): return (TOP[0] + x * S, TOP[1] + (y - YMIN) * S)
def uv_front(x, z): return (FRONT[0] - x * S, FRONT[1] + (z - Z0) * S)
def uv_rear(x, z): return (REAR[0] + x * S, REAR[1] + (z - Z0) * S)


def explicit(uv):
    """how the part builder writes down a fixed place in the atlas (see assign_paint_uv in build_uv.py)"""
    return (-1.0 - uv[0], uv[1])


def patch(rect, a, b):
    """place in a patch, a and b from 0 to 1"""
    return explicit((rect[0] + (rect[2] - rect[0]) * min(1.0, max(0.0, a)), rect[1] + (rect[3] - rect[1]) * min(1.0, max(0.0, b))))


def paint_uv(node, co, n, mid=None, zmax=None):
    """co, n: world position and (custom) normal as 3-tuples; mid, zmax: middle and top of the whole face, so that a face never splits over two charts."""
    x, y, z = co; nx, ny, nz = n; mx, my, mz = mid or co
    ax, ay, az = abs(nx), abs(ny), abs(nz)
    if nz < 0 and az >= ax and az >= ay:          # undersides take the colour of the nearest outer face
        if my > 0.85 and mz > 1.7 and abs(mx) < 0.84 or my > 1.98 and abs(mx) < 0.80: return uv_front(x, z)
        if my < -2.2 and abs(mx) < 0.85: return uv_rear(x, z)
        return uv_right(y, z) if mx > 0 else uv_left(y, z)
    if nz > 0 and az >= ax and az >= ay: return uv_top(x, y)
    if ay > ax: return uv_front(x, z) if ny > 0 else uv_rear(x, z)
    return uv_right(y, z) if mx > 0 else uv_left(y, z)
