"""Paint UV atlas, shared by the UV assignment (Blender), the livery (numpy) and the lettering (PIL). v runs up here; the GLB has 1 - v."""
S = 1.0 / 4.75                # uv per metre: 4096 px = 4.75 m
YMIN, YMAX = -1.90, 1.97
Z0 = 0.16
RIGHT = (0.006, 0.786)        # nose to the right
LEFT = (0.006, 0.574)         # nose to the left
TOP = (0.006, 0.378)          # nose to the right, v centre line, car's left side up
FRONT = (0.834, 0.795)        # rotated: u = height, v = vc + x
REAR = (0.834, 0.400)         # rotated: u = height, v = vc - x
POD = (0.006, 0.006); WING_T = (0.190, 0.010); WING_B = (0.190, 0.055); WING_E = (0.190, 0.100); MIRR = (0.420, 0.008); MISC = (0.560, 0.008)


def uv_right(y, z): return (RIGHT[0] + (y - YMIN) * S, RIGHT[1] + (z - Z0) * S)
def uv_left(y, z): return (LEFT[0] + (YMAX - y) * S, LEFT[1] + (z - Z0) * S)
def uv_top(x, y): return (TOP[0] + (y - YMIN) * S, TOP[1] - x * S)
def uv_front(x, z): return (FRONT[0] + (z - Z0) * S, FRONT[1] + x * S)
def uv_rear(x, z): return (REAR[0] + (z - Z0) * S, REAR[1] - x * S)
def uv_pod(x, y): return (POD[0] + (x + .40) * S, POD[1] + (y - 1.26) * S)


def paint_uv(node, co, n, chart=0, reg=0):
    """co, n: world position and face normal; chart: which add-on part; reg: which master patch."""
    x, y, z = co; nx, ny, nz = n; ax, ay, az = abs(nx), abs(ny), abs(nz)
    if node == 'wing':
        if ax > .75: return (WING_E[0] + (y + .62) * S + (.05 if x > 0 else 0), WING_E[1] + (z - 1.0) * S)
        o = WING_T if nz >= 0 else WING_B; return (o[0] + (x + .50) * S, o[1] + (y + .62) * S)
    if chart == 2: return uv_pod(x, y)
    if chart == 6:
        s = 0.0 if x > 0 else 0.055
        return (MIRR[0] + (abs(x) - .74) * S + (.0 if az > ay else .055), MIRR[1] + s + ((y - .24) if az > ay else (z - .76)) * S)
    if chart == 1:
        if ay >= ax and ay >= az: a, b, k = x + 1.0, z, 0
        elif ax >= az: a, b, k = y + 2.0, z, 0.05
        else: a, b, k = x + 1.0, y * .2 + .5, 0.10
        return (MISC[0] + a * S * .3, MISC[1] + k + b * S * .2)
    if reg == 1: return uv_top(x, y)
    if reg == 3: return uv_front(x, z)
    if reg == 4: return uv_rear(x, z)
    if reg == 2: return uv_right(y, z) if x > 0 else uv_left(y, z)
    if nz > 0 and az >= ax and az >= ay: return uv_top(x, y)
    if ay > ax: return uv_front(x, z) if y > 0 else uv_rear(x, z)
    return uv_right(y, z) if x > 0 else uv_left(y, z)
