"""Paint UV atlas, shared by the UV assignment (Blender) and the livery painter (PIL). v runs up here; the GLB has 1 - v."""
S = 1.0 / 5.6                 # uv per metre: 4096 px = 5.6 m
YMIN, YMAX = -2.30, 2.30
Z0 = 0.17
RIGHT = (0.008, 0.803)        # nose to the right
LEFT = (0.008, 0.608)         # nose to the left
TOP = (0.008, 0.422)          # nose to the right, v centre line, car's left side up
FRONT = (0.838, 0.818)        # rotated: u = height, v = vc + x
REAR = (0.838, 0.458)         # rotated: u = height, v = vc - x
WING_T = (0.008, 0.172); WING_B = (0.325, 0.172)      # u = x + .87, v = y + 2.29
PLATE_R = (0.645, 0.172); PLATE_L = (0.725, 0.172)    # end plates, outer faces: u along the car, v up
PLATE_I = (0.640, 0.120)
SLAT = (0.008, 0.008); POD = (0.165, 0.008); SCOOP = (0.165, 0.095); MIRR = (0.325, 0.008); MISC = (0.470, 0.008)


def uv_right(y, z): return (RIGHT[0] + (y - YMIN) * S, RIGHT[1] + (z - Z0) * S)
def uv_left(y, z): return (LEFT[0] + (YMAX - y) * S, LEFT[1] + (z - Z0) * S)
def uv_top(x, y): return (TOP[0] + (y - YMIN) * S, TOP[1] - x * S)
def uv_front(x, z): return (FRONT[0] + (z - Z0) * S, FRONT[1] + x * S)
def uv_rear(x, z): return (REAR[0] + (z - Z0) * S, REAR[1] - x * S)
def uv_wing(x, y, top): o = WING_T if top else WING_B; return (o[0] + (x + .87) * S, o[1] + (y + 2.29) * S)
def uv_plate(sx, y, z): return (PLATE_R[0] + (y + 2.29) * S, PLATE_R[1] + (z - 1.13) * S) if sx > 0 else (PLATE_L[0] + (-1.92 - y) * S, PLATE_L[1] + (z - 1.13) * S)


def paint_uv(node, co, n, chart=0, reg=0):
    """co, n: world position and face normal; chart: which add-on part; reg: which master patch."""
    x, y, z = co; nx, ny, nz = n; ax, ay, az = abs(nx), abs(ny), abs(nz)
    if node == 'wing':
        if ax > 0.7:
            if (nx > 0) == (x > 0):
                return uv_plate(1 if x > 0 else -1, y, z)
            return (PLATE_I[0] + (y + 2.29) * S + (0.08 if x < 0 else 0), PLATE_I[1] + (z - 1.13) * S)
        return uv_wing(x, y, nz >= 0)
    if chart == 2:
        return (POD[0] + (x + .40) * S, POD[1] + (y - 1.58) * S)
    if chart == 3:
        return (SLAT[0] + (x + .40) * S, SLAT[1] + (y + 1.62) * S + (0 if nz > -.2 else .003))
    if chart == 5:
        return (SCOOP[0] + (y + .72) * S, SCOOP[1] + (x + .20) * S)
    if chart == 6:
        s = 0.0 if x > 0 else 0.06
        return (MIRR[0] + ((abs(x) - .84) + (.0 if az > ay else .27)) * S, MIRR[1] + s + ((y - .55) if az > ay else (z - .92)) * S)
    if chart == 1:
        if ay >= ax and ay >= az: a, b, k = x + 1.0, z, 0
        elif ax >= az: a, b, k = y + 2.3, z, 0.05
        else: a, b, k = x + 1.0, y * .2 + .5, 0.10
        return (MISC[0] + a * S * .4, MISC[1] + k + b * S * .2)
    if reg == 1: return uv_top(x, y)
    if reg == 3: return uv_front(x, z)
    if reg == 4: return uv_rear(x, z)
    if reg == 2: return uv_right(y, z) if x > 0 else uv_left(y, z)
    if nz > 0 and az >= ax and az >= ay: return uv_top(x, y)
    if ay > ax: return uv_front(x, z) if y > 0 else uv_rear(x, z)
    return uv_right(y, z) if x > 0 else uv_left(y, z)
