"""Paint UV atlas layout, shared by the UV assignment (Blender) and the livery painter (PIL). Pure Python."""
S = 1.0 / 5.4                 # uv units per metre  (4096 px = 5.4 m, 758.5 px/m)
YMIN, YMAX = -2.25, 2.17
Z0 = 0.15
RIGHT = (0.010, 0.740)        # origin (u at y=YMIN, v at z=Z0); nose to the right
LEFT = (0.010, 0.490)         # origin (u at y=YMAX, v at z=Z0); nose to the left
TOP = (0.010, 0.300)          # u at y=YMIN, v centre line (x=0); car's left side up
FRONT = (0.842, 0.807)        # rotated: u = u0 + (z-Z0)*S, v = vc + x*S
REAR = (0.842, 0.457)         # rotated: u = u0 + (z-Z0)*S, v = vc - x*S
WY = -2.03                    # y of the middle of the wing charts
WING_T = (0.010, 0.035)       # upper blade: u = u0 + (x+0.8)*S, v = vc + (y-WY)*S
WING_B = (0.320, 0.035)
WING2_T = (0.070, 0.103)      # lower blade: u = u0 + (x+0.75)*S
WING2_B = (0.352, 0.103)
WSPLIT = 1.265                # height between the two blades
PLATE_R = (0.632, 0.006)      # end plates outside: u = u0 + (y+2.25)*S (right) / (-1.83-y)*S (left), v = v0 + (z-0.98)*S
PLATE_L = (0.712, 0.006)
LEGS = (0.790, 0.006)         # insides of the end plates and the two legs share this
FLAPS = (0.020, 0.090, 0.020 + 0.19 * S, 0.090 + 0.0855 * S)   # u0, v0, u1, v1 of the mud flap print (all four flaps share it)
MIRR = (0.870, 0.010)         # mirrors: u = u0 + (x_local+0.12)*S ; v = v0 + (z-0.9)*S (+0.06 for left)


def uv_right(y, z): return (RIGHT[0] + (y - YMIN) * S, RIGHT[1] + (z - Z0) * S)
def uv_left(y, z): return (LEFT[0] + (YMAX - y) * S, LEFT[1] + (z - Z0) * S)
def uv_top(x, y): return (TOP[0] + (y - YMIN) * S, TOP[1] - x * S)
def uv_front(x, z): return (min(0.9985, FRONT[0] + (z - Z0) * S), FRONT[1] + x * S)
def uv_rear(x, z): return (min(0.9985, REAR[0] + (z - Z0) * S), REAR[1] - x * S)      # the boot is higher than the sheet: its edge takes the last row
def uv_plate(right, y, z):
    return (PLATE_R[0] + (y + 2.25) * S, PLATE_R[1] + (z - 0.98) * S) if right else (PLATE_L[0] + (-1.83 - y) * S, PLATE_L[1] + (z - 0.98) * S)


_BELT = ((-2.2, 1.003), (-1.69, 0.997), (-1.19, 0.982), (-0.68, 0.961), (-0.18, 0.943), (0.33, 0.927), (0.84, 0.904), (1.09, 0.884), (1.34, 0.855), (1.59, 0.817), (1.85, 0.772), (2.1, 0.715))


def belt(y):
    """height of the shoulder of the body along the car"""
    for (a, p), (b, q) in zip(_BELT, _BELT[1:]):
        if y <= b: return p + (q - p) * max(0.0, (y - a) / (b - a))
    return _BELT[-1][1]


def paint_uv(node, co, n, ref=None):
    """co, n: world position and (custom) normal as 3-tuples. ref: middle of the face, it alone decides on the chart so that no face is torn across the sheet."""
    x, y, z = co; X, Y, Z = ref or co; nx, ny, nz = n; ax, ay, az = abs(nx), abs(ny), abs(nz)
    if node == 'wing':
        if ax > 0.7:
            if abs(X) > 0.70 and nx * X > 0:
                return uv_plate(X > 0, y, z)
            return (LEGS[0] + min(0.074, max(0.0, (y + 2.25) * S)), LEGS[1] + max(0.0, (z - 0.98)) * S)
        if Z > WSPLIT:
            o = WING_T if nz >= 0 else WING_B
            return (o[0] + (x + 0.8) * S, o[1] + (y - WY) * S)
        o = WING2_T if nz >= 0 else WING2_B
        return (o[0] + (x + 0.75) * S, o[1] + max(-0.0195, min(0.0195, (y - WY) * S)))
    if node.startswith('mirror'):
        return (MIRR[0] + (abs(x) - 0.80) * S + (0.0 if ny < 0.2 else 0.05), MIRR[1] + (z - 0.94) * S + (0.05 if X < 0 else 0.0))
    side = lambda: uv_right(y, z) if X > 0 else uv_left(y, z)
    end = lambda front: uv_front(x, z) if front else uv_rear(x, z)
    if nz < 0 and az >= ax and az >= ay:                                     # undersides take the colour of the nearest outer face
        return end(Y > 0) if abs(Y) > 1.95 and abs(X) < 0.70 else side()
    if node == 'body' and 1.0 < Z < 1.33 and -1.50 < Y < -0.85 and abs(X) > 0.40 and ax > 0.30:
        return side()                                                        # round the corner of the rear roof pillar: the mask on it stays whole
    if nz > 0.45 and (ay > ax or az >= ax):                                  # ledges of the two bumpers
        if Y > 1.60 and Z < 0.60 or Y < -1.90 and Z < 0.70:
            return end(Y > 0) if abs(X) < 0.74 else side()
    if abs(X) > 0.70 and abs(Y) < 1.93 and Z < belt(Y) - 0.022 and (ay > ax or nz > 0 and az >= ax):
        return side()                                                        # shoulders of the wheel blisters look fore, aft or up, but belong to the flank
    if nz > 0 and az >= ax and az >= ay or ay > ax and nz > 0.50:            # the slope above the lamps still belongs to the bonnet
        return uv_top(x, y)
    if ay > ax:
        return end(ny > 0 if ay >= az * 0.999 else Y > 0)
    return side()
