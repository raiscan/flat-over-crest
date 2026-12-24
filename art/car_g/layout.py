"""Paint UV atlas layout, shared by the UV assignment (Blender) and the livery painter (PIL). Pure Python."""
S = 1.0 / 5.4                 # uv units per metre  (4096 px = 5.4 m, 758.5 px/m)
YMIN, YMAX = -2.25, 2.17
Z0 = 0.15
RIGHT = (0.010, 0.740)        # origin (u at y=YMIN, v at z=Z0); nose to the right
LEFT = (0.010, 0.490)         # origin (u at y=YMAX, v at z=Z0); nose to the left
TOP = (0.010, 0.300)          # u at y=YMIN, v centre line (x=0); car's left side up
FRONT = (0.842, 0.807)        # rotated: u = u0 + (z-Z0)*S, v = vc + x*S
REAR = (0.842, 0.457)         # rotated: u = u0 + (z-Z0)*S, v = vc - x*S
WING_T = (0.010, 0.012)       # u = u0 + (x+0.87)*S, v = v0 + (y+2.13)*S
WING_B = (0.336, 0.012)
FIN_R = (0.664, 0.012)        # outer face of the right fin: u = u0 + (y+2.13)*S, v = v0 + (z-0.885)*S
FIN_L = (0.842, 0.108)        # the left one lies on its side: u = u0 + (1.36-z)*S, v = v0 + (-1.17-y)*S
FIN_I = (0.955, 0.180)        # one spot for the inner faces of the fins
FLAPS = (0.945, 0.120, 0.945 + 0.19 * S, 0.120 + 0.0855 * S)   # u0, v0, u1, v1 of the mud flap print (all four flaps share it)
MIRR = (0.842, 0.010)         # mirrors: u = u0 + (|x|-0.80)*S ; v = v0 + (z-0.92)*S (+0.05 for left)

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
def uv_fin_r(y, z): return (FIN_R[0] + (y + 2.13) * S, FIN_R[1] + (z - 0.885) * S)
def uv_fin_l(y, z): return (FIN_L[0] + (1.36 - z) * S, FIN_L[1] + (-1.17 - y) * S)


def paint_uv(node, co, n, c=None):
    """co, n: world position and (custom) normal as 3-tuples; c: centre of the face, which decides the chart."""
    x, y, z = co; nx, ny, nz = n; cx, cy, cz = c or co
    if node == 'wing':
        if abs(cx) > 0.845 or abs(nx) > 0.5 or (abs(cx) > 0.74 and (abs(nz) < 0.6 or cz > 1.30)):
            if nx * x > 0 or abs(nx) < 0.5:
                return uv_fin_r(y, z) if x > 0 else uv_fin_l(y, z)
            return (FIN_I[0] + (y + 1.7) * 0.004, FIN_I[1] + (z - 1.1) * 0.004)
        o = WING_T if nz >= 0 else WING_B
        return (o[0] + (x + 0.87) * S, o[1] + (y + 2.13) * S)
    if node.startswith('mirror'):
        return (MIRR[0] + (abs(x) - 0.80) * S + (0.0 if ny < 0.2 else 0.05), MIRR[1] + (z - 0.92) * S + (0.05 if x < 0 else 0.0))
    ax, ay, az = abs(nx), abs(ny), abs(nz)
    side = uv_right if x > 0 else uv_left
    if node in ('body', 'bumper_F', 'bumper_R') and abs(cx) > 0.795 and abs(cy) > 1.75 and cz < 0.79 and az < 0.707:      # corners of the box: cut there, see design.corner_f
        front = (cy - 1.945) - (abs(cx) - 0.880) > 0 if y > 0 else (-cy - 1.892) - (abs(cx) - 0.880) > 0
        return (uv_front(x, z) if y > 0 else uv_rear(x, z)) if front else side(y, z)
    if node == 'body' and cy > 1.80 and abs(cx) < 0.80 and 0.57 < cz < 0.735 and nx * x < 0 and ax > 0.4:            # inner face of the blister end beside the lamps
        return (FIN_I[0] + (y - 1.9) * 0.004, FIN_I[1] + (z - 0.65) * 0.004)
    if node == 'body' and cy < -1.80 and 0.600 < abs(cx) < 0.70 and 0.74 < cz < 0.86:          # beside the lower corner of the boot lid: third colour
        return (FIN_I[0] + (y + 1.7) * 0.004, FIN_I[1] + (z - 1.1) * 0.004)
    if node == 'body' and -1.52 < cy < -0.86 and 0.955 < cz < 1.300 and abs(cx) > 0.50 and nz < 0.86:                      # rear pillar as one piece
        return side(y, z)
    if ay > ax and ay >= az and abs(cy) < 1.4 and abs(cx) > 0.7:        # ends of the blisters: the colour of the flank
        return side(y, z)
    if nz < 0 and az >= ax and az >= ay:          # undersides take the colour of the nearest outer face
        if abs(cy) > 1.80 and abs(cx) < 0.74:
            return uv_front(x, z) if y > 0 else uv_rear(x, z)
        return side(y, z)
    if nz > 0 and az >= ax and az >= ay:
        return uv_top(x, y)
    if ay > ax and ay >= az * 0.999:
        return uv_front(x, z) if ny > 0 else uv_rear(x, z)
    if ay > ax:
        return uv_front(x, z) if y > 0 else uv_rear(x, z)
    return side(y, z)
