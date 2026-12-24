"""Paint UV atlas layout, shared by the UV assignment (Blender) and the livery painter (PIL). Pure Python."""
S = 1.0 / 5.4                 # uv units per metre  (4096 px = 5.4 m, 758.5 px/m)
YMIN, YMAX = -2.25, 2.17
Z0 = 0.15
RIGHT = (0.010, 0.740)        # origin (u at y=YMIN, v at z=Z0); nose to the right
LEFT = (0.010, 0.490)         # origin (u at y=YMAX, v at z=Z0); nose to the left
TOP = (0.010, 0.300)          # u at y=YMIN, v centre line (x=0); car's left side up
FRONT = (0.842, 0.807)        # rotated: u = u0 + (z-Z0)*S, v = vc + x*S
REAR = (0.842, 0.457)         # rotated: u = u0 + (z-Z0)*S, v = vc - x*S
WING_T = (0.010, 0.035)       # u = u0 + (x+0.8)*S, v = vc + (y+1.62)*S
WING_B = (0.320, 0.035)
MISC = (0.630, 0.010)         # wing uprights / end plates: u = u0 + (y+2.25)*S, v = v0 + (z-1.33)*S (+0.06 for left)
FLAPS = (0.020, 0.090, 0.020 + 0.19 * S, 0.090 + 0.0855 * S)   # u0, v0, u1, v1 of the mud flap print (all four flaps share it)
MIRR = (0.842, 0.010)         # mirrors: u = u0 + (x_local+0.12)*S ; v = v0 + (z-0.9)*S (+0.06 for left)


def uv_right(y, z): return (RIGHT[0] + (y - YMIN) * S, RIGHT[1] + (z - Z0) * S)
def uv_left(y, z): return (LEFT[0] + (YMAX - y) * S, LEFT[1] + (z - Z0) * S)
def uv_top(x, y): return (TOP[0] + (y - YMIN) * S, TOP[1] - x * S)
def uv_front(x, z): return (FRONT[0] + (z - Z0) * S, FRONT[1] + x * S)
def uv_rear(x, z): return (REAR[0] + (z - Z0) * S, REAR[1] - x * S)


def paint_uv(node, co, n, mid=None, zmax=None):
    """co, n: world position and (custom) normal as 3-tuples; mid, zmax: middle and top of the whole face, so that a face never splits over two charts."""
    x, y, z = co; nx, ny, nz = n; mx, my, mz = mid or co; zmax = z if zmax is None else zmax
    if node == 'wing':
        if abs(nx) > 0.7:
            return (MISC[0] + (y + 2.25) * S + (0.10 if abs(x) < 0.5 else 0.0), MISC[1] + (z - 1.33) * S + (0.055 if x < 0 else 0.0))
        o = WING_T if nz >= 0 else WING_B
        return (o[0] + (x + 0.8) * S, o[1] + (y + 1.62) * S)
    if node.startswith('mirror'):
        s = 1.0 if x > 0 else -1.0
        return (MIRR[0] + (abs(x) - 0.76) * S + (0.0 if ny < 0.2 else 0.05), MIRR[1] + (z - 0.86) * S + (0.05 if x < 0 else 0.0))
    ax, ay, az = abs(nx), abs(ny), abs(nz)
    if abs(mx) > 0.755 and mz < 0.862 and abs(my) < 1.80 and ax > 0.12:      # shelves of the blisters go with the flank, so that stripes run on
        return uv_right(y, z) if mx > 0 else uv_left(y, z)
    if zmax > 0.965 and ay > ax:                                       # frame of the tailgate and of the windscreen: with the roof
        return uv_top(x, y)
    if nz < 0 and az >= ax and az >= ay:          # undersides take the colour of the nearest outer face
        if abs(my) > 1.72 and abs(mx) < 0.70:
            return uv_front(x, z) if my > 0 else uv_rear(x, z)
        return uv_right(y, z) if mx > 0 else uv_left(y, z)
    if nz > 0 and az >= ax and az >= ay:
        return uv_top(x, y)
    if ay > ax and ay >= az * 0.999:
        return uv_front(x, z) if ny > 0 else uv_rear(x, z)
    if ay > ax:
        return uv_front(x, z) if my > 0 else uv_rear(x, z)
    return uv_right(y, z) if mx > 0 else uv_left(y, z)
