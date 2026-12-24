"""Paint atlas of the Baram, shared by the UV assignment (Blender) and the livery painter (PIL). Pure Python."""
S = 1.0 / 5.4                 # uv units per metre  (4096 px = 5.4 m, 758.5 px/m)
YMIN, YMAX = -2.25, 2.17
Z0 = 0.15
RIGHT = (0.010, 0.740)        # origin (u at y=YMIN, v at z=Z0); nose to the right
LEFT = (0.010, 0.490)         # origin (u at y=YMAX, v at z=Z0); nose to the left
TOP = (0.010, 0.300)          # u at y=YMIN, v centre line (x=0); car's left side up
FRONT = (0.842, 0.807)        # rotated: u = u0 + (z-Z0)*S, v = vc + x*S
REAR = (0.842, 0.457)         # rotated: u = u0 + (z-Z0)*S, v = vc - x*S
# strip along the bottom: the wing, the band over the windscreen, the print of the mud flaps, three plain fields
WX, EY, EZ = 0.74, -1.40, 1.08
DECK = [(0.294, 0.066), (0.010, 0.066)]           # upper sides, lower and upper deck: u = u0 + (x + WX) * S, v = v0 + (way from the front edge turned round) * S
UNDER = (0.010, 0.008)        # undersides of both decks
PLATE_R, PLATE_L, PLATE_I = (0.578, 0.050), (0.695, 0.050), (0.850, 0.010)       # end plates outside right, outside left, inside
SUN = (0.294, 0.008, 0.568, 0.056)                # band on the windscreen: u0, v0, u1, v1
FLAPS = (0.580, 0.005, 0.676, 0.0482)             # print of the mud flaps, the same on all four
SW = {1: (0.720, 0.026), 2: (0.755, 0.026), 3: (0.790, 0.026)}                   # plain first, second and third colour


def uv_right(y, z): return (RIGHT[0] + (y - YMIN) * S, RIGHT[1] + (z - Z0) * S)
def uv_left(y, z): return (LEFT[0] + (YMAX - y) * S, LEFT[1] + (z - Z0) * S)
def uv_top(x, y): return (TOP[0] + (y - YMIN) * S, TOP[1] - x * S)
def uv_front(x, z): return (FRONT[0] + (z - Z0) * S, FRONT[1] + x * S)
def uv_rear(x, z): return (REAR[0] + (z - Z0) * S, REAR[1] - x * S)
def uv_deck(k, x, s): return (DECK[k][0] + (x + WX) * S, DECK[k][1] + s * S)
def uv_under(x, s): return (UNDER[0] + (x + WX) * S, UNDER[1] + s * S)
def uv_plate_r(y, z): return (PLATE_R[0] + (y + 2.0) * S, PLATE_R[1] + (z - EZ) * S)
def uv_plate_l(y, z): return (PLATE_L[0] + (EY - y) * S, PLATE_L[1] + (z - EZ) * S)
def uv_plate_i(y, z): return (PLATE_I[0] + (y + 2.0) * S, PLATE_I[1] + (z - EZ) * S)


def paint_uv(node, co, n, mid=None, zmax=None):
    """co, n: world position and (custom) normal as 3-tuples; mid, zmax: middle and top of the whole face, so that a face never splits over two charts"""
    x, y, z = co; nx, ny, nz = n; mx, my, mz = mid or co; zmax = z if zmax is None else zmax
    if node.startswith('mirror'): return SW[3]
    ax, ay, az = abs(nx), abs(ny), abs(nz)
    if abs(mx) > 0.70 and abs(my) < 1.78 and mz > 0.70 and ax > 0.22 and ax > ay * 0.7:        # shoulders of arches and scoops go with the flank, so that the torn edge runs on
        return uv_right(y, z) if mx > 0 else uv_left(y, z)
    if zmax > 0.985 and ay > ax:                  # frame of the tailgate and of the windscreen: with the roof
        return uv_top(x, y)
    if nz < 0 and az >= ax and az >= ay:          # undersides take the colour of the nearest outer face
        if abs(my) > 1.72 and abs(mx) < 0.70: return uv_front(x, z) if my > 0 else uv_rear(x, z)
        return uv_right(y, z) if mx > 0 else uv_left(y, z)
    if nz > 0 and az >= ax and az >= ay: return uv_top(x, y)
    if ny > 0 and my < 0 and ay > ax: return SW[2]                    # what looks forward on the back half: mouths of the scoops, front of the rear boxes
    if ay > ax: return uv_front(x, z) if (my > 0 if abs(my) > 1.2 else ny > 0) else uv_rear(x, z)
    return uv_right(y, z) if mx > 0 else uv_left(y, z)
