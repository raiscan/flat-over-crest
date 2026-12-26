"""Where the paint of a car with a smooth skin lies in its picture: right side, left side, plan on the left, nose and tail turned on the right. Shared by the build (Blender) and the painter (PIL); all sizes come from design.py."""
import design as D
G = 0.006                                                                    # air between the charts
YMIN, YMAX, Z0 = D.BACK - .02, getattr(D, 'FRONT', D.NOSE) + .04, D.LOW - .01
_L, _H, _X = YMAX - YMIN, D.HIGH + .02 - Z0, D.WIDE + .02                   # length, height, half the width
S = (1 - 4 * G) / max(_L + _H, 2 * _H + 2 * _X + .16)                      # uv units per metre
RIGHT = (G, 1 - G - _H * S)                                                 # origin (u at y=YMIN, v at z=Z0); nose to the right
LEFT = (G, RIGHT[1] - G - _H * S)                                           # origin (u at y=YMAX, v at z=Z0); nose to the left
TOP = (G, LEFT[1] - G - _X * S)                                             # u at y=YMIN, v centre line (x=0); the car's left side up
FRONT = (2 * G + _L * S, 1 - G - _X * S)                                    # turned: u = u0 + (z-Z0)*S, v = vc + x*S
REAR = (FRONT[0], FRONT[1] - G - 2 * _X * S)                                # turned: u = u0 + (z-Z0)*S, v = vc - x*S
SW = {1: (0.030, 0.022), 2: (0.070, 0.022), 3: (0.110, 0.022)}             # plain patches of the three colours, and a comb of thin dark bars that the game turns light by itself on a dark car
INK = (0.160, 0.022)
APART = getattr(D, 'APART', 0)                                              # so far behind its real place the wing lies in the plan, where it would else cover the tail
PLAIN = getattr(D, 'PLAIN', None)                                           # what has the plain first colour, because something else lies over it: PLAIN(part, x, y, z)
HALF = getattr(D, 'HALF', None)                                             # a part that is painted from above on a chart of its own, which lies below the plan: its right half, and HALF_BACK metres behind that its left half
HALF_AT, HALF_BACK = (TOP[0], TOP[1] - _X * S - G), 1.9
BARE = getattr(D, 'BARE', False)                                            # steep walls that look inwards have the plain first colour
LEAN = getattr(D, 'LEAN', .80)                                              # how flat a place has to lie to be painted from above
PLAN = getattr(D, 'PLAN', None)                                             # what else is painted from above, however steep it is: PLAN(part, x, y, z, how far it looks to the side)


def uv_right(y, z): return (RIGHT[0] + (y - YMIN) * S, RIGHT[1] + (z - Z0) * S)
def uv_left(y, z): return (LEFT[0] + (YMAX - y) * S, LEFT[1] + (z - Z0) * S)
def uv_top(x, y): return (TOP[0] + (y - YMIN) * S, TOP[1] - x * S)
def uv_half(x, y, left=None): return (HALF_AT[0] + (y - YMIN - (HALF_BACK if (x < 0 if left is None else left) else 0)) * S, HALF_AT[1] - abs(x) * S)
def uv_front(x, z): return (FRONT[0] + (z - Z0) * S, FRONT[1] + x * S)
def uv_rear(x, z): return (REAR[0] + (z - Z0) * S, REAR[1] - x * S)
def explicit(uv): return (-1.0 - uv[0], uv[1])                              # how the part builder writes down a fixed place (build_uv.py)


def paint_uv(node, co, n, mid=None, zmax=None):
    """co, n: place and normal in the car; mid: middle of the whole face, so that a face never lies on two charts. What looks up, or in towards the middle of the car, belongs to the plan"""
    x, y, z = co; nx, ny, nz = n; mx, my, mz = mid or co; ax, ay, az = abs(nx), abs(ny), abs(nz); side = uv_right(y, z) if mx > 0 else uv_left(y, z)
    if node == 'wing' and APART and nz > 0 and az >= ax * .3: return uv_top(x, y - APART)
    if PLAIN and PLAIN(node, abs(mx), my, mz): return SW[1]
    if PLAN and PLAN(node, abs(mx), my, mz, ax): return uv_half(x, y, mx < 0) if node == HALF else uv_top(x, y)
    if nz > 0 and az >= ax * LEAN and az >= ay * .80: return uv_top(x, y)
    if ay > ax and ay > az * .8 and (my > D.NOSE * .72 and ny > 0 or my < D.TAIL * .72 and ny < 0): return uv_front(x, z) if my > 0 else uv_rear(x, z)
    if nx * mx < 0 and ax > .3 and abs(mx) > .05: return SW[1] if BARE and nz < .5 else uv_top(x, y)
    return side
