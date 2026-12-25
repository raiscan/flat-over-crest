"""Paint UV atlas layout of the Teatime, shared by the UV assignment (Blender) and the livery painter (PIL). Pure Python."""
S = 1.0 / 5.36                # uv units per metre  (4096 px = 5.36 m, 764 px/m)
YMIN, YMAX = -2.12, 2.12
Z0 = 0.15
RIGHT = (0.006, 0.772)        # origin (u at y=YMIN, v at z=Z0); nose to the right
LEFT = (0.006, 0.532)         # origin (u at y=YMAX, v at z=Z0); nose to the left
TOP = (0.006, 0.342)          # u at y=YMIN, v centre line (x=0); car's left side up
FRONT = (0.812, 0.832)        # rotated: u = u0 + (z-Z0)*S, v = vc + x*S
REAR = (0.812, 0.500)         # rotated: u = u0 + (z-Z0)*S, v = vc - x*S
# small patches in the strip at the bottom: plain first, second and third colour, and a comb of thin dark bars ("ink") that the game
# turns light by itself when the car is painted dark
SW = {1: (0.030, 0.035), 2: (0.070, 0.035), 3: (0.110, 0.035)}
INK = (0.160, 0.035)          # middle of the comb's middle bar
# The badge: a billy goat in profile, looking along +x. Horns as centre lines with their width at root and tip; the head as one outline.
GOAT_HORNS = [([(0.13, 0.10), (0.15, 0.30), (0.09, 0.50), (-0.06, 0.66), (-0.28, 0.73), (-0.50, 0.68), (-0.67, 0.53), (-0.76, 0.33), (-0.76, 0.14)], 0.150, 0.022),
              ([(-0.03, 0.08), (-0.03, 0.22), (-0.10, 0.35), (-0.23, 0.42), (-0.37, 0.39), (-0.48, 0.28), (-0.52, 0.14)], 0.105, 0.020)]
GOAT_HEAD = [(-0.12, 0.05), (0.20, 0.09), (0.36, -0.08), (0.62, -0.33), (0.62, -0.42), (0.52, -0.49), (0.42, -0.48), (0.34, -0.80), (0.24, -0.50), (0.12, -0.40), (0.00, -0.44),
             (-0.10, -0.62), (-0.20, -0.36), (-0.22, -0.14), (-0.44, -0.20), (-0.30, -0.04)]


def uv_right(y, z): return (RIGHT[0] + (y - YMIN) * S, RIGHT[1] + (z - Z0) * S)
def uv_left(y, z): return (LEFT[0] + (YMAX - y) * S, LEFT[1] + (z - Z0) * S)
def uv_top(x, y): return (TOP[0] + (y - YMIN) * S, TOP[1] - x * S)
def uv_front(x, z): return (FRONT[0] + (z - Z0) * S, FRONT[1] + x * S)
def uv_rear(x, z): return (REAR[0] + (z - Z0) * S, REAR[1] - x * S)


def explicit(uv):
    """how the part builder writes down a fixed place in the atlas (see assign_paint_uv in build_uv.py)"""
    return (-1.0 - uv[0], uv[1])


def paint_uv(node, co, n, mid=None, zmax=None):
    """co, n: world position and (custom) normal as 3-tuples; mid, zmax: middle and top of the whole face, so that a face never splits over two charts.
    The flanks belong to the side pictures all the way to the corners of the car, so that a sweep of colour runs round without a break"""
    x, y, z = co; nx, ny, nz = n; mx, my, mz = mid or co; zmax = z if zmax is None else zmax
    ax, ay, az = abs(nx), abs(ny), abs(nz)
    if zmax > 1.02 and ay > ax:                  # frame of the tailgate and of the windscreen: with the roof
        return uv_top(x, y)
    if nz < 0 and az >= ax and az >= ay:          # undersides take the colour of the nearest outer face
        if abs(my) > 1.80 and abs(mx) < 0.66:
            return uv_front(x, z) if my > 0 else uv_rear(x, z)
        return uv_right(y, z) if mx > 0 else uv_left(y, z)
    if nz > 0 and abs(my) > 1.80 and zmax < 0.70:  # the narrow shelves on top of the bumpers belong to nose and tail
        return uv_front(x, z) if my > 0 else uv_rear(x, z)
    if nz > 0 and az >= ax and az >= ay * 1.15:
        return uv_top(x, y)
    if ay > ax and abs(my) < 1.80 and abs(mx) > 0.60:  # the rings round the wheels look ahead and back, but belong to the flank
        return uv_right(y, z) if mx > 0 else uv_left(y, z)
    if ay > ax:
        return uv_front(x, z) if (my > 0 if abs(my) > 1.2 else ny > 0) else uv_rear(x, z)
    return uv_right(y, z) if mx > 0 else uv_left(y, z)
