"""Paint atlas of the Twostep, shared by the UV assignment (Blender) and the livery painter (PIL). Pure Python."""
S = 1.0 / 5.6                 # uv units per metre  (4096 px = 5.6 m, 731.4 px/m)
YMIN, YMAX = -2.33, 2.33
Z0 = 0.17                     # lowest height in the charts of the flanks
ZF0 = 0.22                    # and in those of nose and tail
RIGHT = (0.006, 0.766)        # origin (u at y=YMIN, v at z=Z0); nose to the right
LEFT = (0.006, 0.534)         # origin (u at y=YMAX, v at z=Z0); nose to the left
TOP = (0.006, 0.372)          # u at y=YMIN, v centre line (x=0); car's left side up
FRONT = (0.846, 0.832)        # rotated: u = u0 + (z-ZF0)*S, v = vc + x*S
REAR = (0.846, 0.506)         # rotated: u = u0 + (z-ZF0)*S, v = vc - x*S
# strip along the bottom: band on the windscreen, print of the mud flaps, the cheeks of the scoop, three plain fields
SUN = (0.010, 0.130, 0.320, 0.186)                # u0, v0, u1, v1
FLAPS = (0.340, 0.130, 0.440, 0.186)              # the same on all four
SCOOP = (0.460, 0.155)                            # sides of the roof scoop: u = u0 + (0.1 - y) * S, v = v0 + (height over the roof) * S
SW = {1: (0.720, 0.150), 2: (0.755, 0.150), 3: (0.790, 0.150)}                   # plain first, second and third colour


def uv_right(y, z): return (RIGHT[0] + (y - YMIN) * S, RIGHT[1] + (z - Z0) * S)
def uv_left(y, z): return (LEFT[0] + (YMAX - y) * S, LEFT[1] + (z - Z0) * S)
def uv_top(x, y): return (TOP[0] + (y - YMIN) * S, TOP[1] - x * S)
def uv_front(x, z): return (FRONT[0] + (z - ZF0) * S, FRONT[1] + x * S)
def uv_rear(x, z): return (REAR[0] + (z - ZF0) * S, REAR[1] - x * S)


def paint_uv(node, co, n, mid=None, zmax=None):
    """co, n: world position and (custom) normal as 3-tuples; mid, zmax: middle and top of the whole face, so that a face never splits over two charts"""
    x, y, z = co; nx, ny, nz = n; mx, my, mz = mid or co; zmax = z if zmax is None else zmax
    if node.startswith('mirror'): return SW[2] if mx > 0 else SW[3]
    ax, ay, az = abs(nx), abs(ny), abs(nz)
    if zmax > 1.10 and ay > ax: return uv_top(x, y)                  # frame of the tailgate and of the windscreen: with the roof
    if nz < 0 and az >= ax and az >= ay:          # undersides take the colour of the nearest outer face
        if abs(my) > 1.90 and abs(mx) < 0.74: return uv_front(x, z) if my > 0 else uv_rear(x, z)
        return uv_right(y, z) if mx > 0 else uv_left(y, z)
    if nz > 0 and az >= ax and az >= ay:
        if my < -1.85 and mz < 0.95: return uv_rear(x, z) if ay > ax else uv_right(y, z) if mx > 0 else uv_left(y, z)       # the step under the tailgate: from above one would see the tail over it
        return uv_top(x, y)
    if ay > ax and (ny > 0) != (my > 0) and abs(my) < 2.0: return SW[1]        # edges of doors and arches that look along the car
    if ay > ax: return uv_front(x, z) if my > 0 else uv_rear(x, z)
    return uv_right(y, z) if mx > 0 else uv_left(y, z)
