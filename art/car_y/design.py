"""The Cricket, a real car now: the shape is the approved clay (../rx_clay/cricket.py); here stands what becomes which part. python3 design.py [cell size] writes work/shape.npz."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path += [os.path.join(HERE, '..', p) for p in ('shell', 'rx', 'rx_clay')]
import cricket as C
from rxshape import *

NAME = 'cricket'
YW, RADII, WIDTHS, TRACK = C.YW, C.R, C.W, C.XW                             # wheels: place along the car; radius, width and middle of the tyres in front and behind
RT, TW, ZW, XW = RADII[0], WIDTHS[0], RADII[0], TRACK[0]
TYRE_IN, TYRE_INS, RIM_R, DISC, BLOCKS, RIM = .134, (.134, .156), (.132, .154), (.098, .098), 36, C.WHEELS
NOSE, TAIL, FLOOR, WIDE, LOW, HIGH, BACK, FRONT, SCREEN_Y = 1.300, -1.330, .140, .820, .120, 1.470, -1.440, 1.440, .9
BOX = (.32, 1.34, .36, .14, .80); CELL = .0080; LOCK = 33
FLAP = ((C.YW - C.R[0] - .055, .325), (-C.YW - C.R[1] - .030, .325))
F = CAB = C.F
def GLASS(x, y, z): return 9 + 0 * x
SCREEN = GLASS
def body(h): return C.body(h, real=True)
def fittings(add):
    C.bits(add, real=True)
    # Woven door nets. The top binding falls forward so the driver can look
    # over it. The two edges catch on the cage, not on the moving rear arms.
    def net(u, v):
        p = np.array([(.441, -.311, .569), (.441, .061, .546), (.441, .453, .696)])
        a = p[0] + (p[1] - p[0]) * (u / .56) if u < .56 else p[1] + (p[2] - p[1]) * ((u - .56) / .44)
        b = np.array((.391, -.350, .987)) * (1 - u) + np.array((.347, .470, .801)) * u
        return (1 - v) * a + v * b
    def tape(points, mat='trim'):
        add('door_F?/' + mat, twin(rings([[p + (x, 0, 0) for p in points] for x in (-.002, .002)], caps=True)))
    for u in np.linspace(.06, .90, 7):
        tape([net(u - .010, 0), net(u + .010, 0), net(u + .010, 1), net(u - .010, 1)])
    for v in (.027, .25, .49, .73, .975):
        for a, b in ((0, .56), (.56, 1)):
            tape([net(u, t) + (.003, 0, 0) for u, t in ((a, v - .024), (b, v - .024), (b, v + .024), (a, v + .024))])
    for p in (net(.00, .975), net(1., .975)):
        add('door_F?/metal', twin(block(p, (.015, .028, .021), .004)))
    # Anodised spring seats, telescopic boots and bright bolts at each knee.
    for a, b, r in (((.300, .760, .660), (.500, .940, .225), .040),
                    ((.352, -.375, 1.180), (.480, -.735, .930), .046)):
        at = lambda t: np.array(a) * (1 - t) + np.array(b) * t
        for t in (.097, .754):
            add('body/metal_dark', twin(tube([at(t - .024), at(t + .024)], 1.16 * r, 14)))
            add('body/chrome', twin(tube([at(t - .004), at(t + .004)], 1.19 * r, 14)))
        add('body/trim', twin(tube([at(t) for t in np.linspace(.80, .94, 9)], [.015, .021] * 4 + [.015], 8)))
    for p in ((.515, -.735, .930), (.467, -.290, .300)):
        add('body/gold', twin(lathe([(.019, -.005), (.019, .006), (.015, .009), (.001, .009)], p, 0, 6)))


def bits():
    P = real(fittings, {'cage/paint': 'body/second', 'arms_R/paint': 'arms_R/first', 'chain/paint': 'engine/third', 'flap/metal': 'body/metal', 'arms_F': 'body', 'arms_R': 'body', 'roof': 'body', 'axle': 'engine', 'nerf': 'body', 'chain': 'engine'})
    P.setdefault('bumper_R/paint', []).append(outward(slab(rrect(.190, .046, .012), .005, frame((0, -1.352, .455), (-1, 0, 0), (0, 0, 1)), .0015))); return P      # a plate for its name


def PANELS(label, mid, lo, hi):
    """what becomes of a piece of the skin: node, material, options (../shell/body.py)"""
    if label == 'dark': return ('underbody', 'underbody', dict(all=1500, fold=0))
    return ('bonnet' if lo[1] > .70 else 'body', 'paint', dict(tris=5000))


def PROXY(x, y, z): return np.minimum(join(C.nose(x, y, z), box(x, y + .15, z - .45, .40, .72, .27, .12), .12), true(lambda x, y, z: np.maximum(np.maximum(np.abs(y + .15) - .40, .55 - z), np.maximum(z - 1.42, x - .40 + .12 * (z - .5))))(x, y, z))
PROXY_BOX = (-1.0, 1.34, .50, .14, 1.45)
NODES = nodes('body', 'bonnet', 'door_FL', 'door_FR', 'bumper_F', 'bumper_R', 'engine', 'wobble_aerial', 'wobble_codriver', but=('glass', 'wiper_L', 'wiper_R', 'seat_codriver'))
EXTRAS, SKIN = ('none',), ('bonnet',)
SHARE = shares(dict(body=26, bonnet=2, door_FL=.4, door_FR=.4, bumper_F=1.2, bumper_R=1.4, engine=9, wobble_aerial=.3), dict(body=30, bonnet=2, door_FL=.4, door_FR=.4, bumper_F=1, bumper_R=1.2, engine=7, wobble_aerial=.25))
OWN = {'_lod1': dict(crew_codriver=1700, wobble_codriver=500), '_lod2': dict(crew_codriver=520, wobble_codriver=120)}
for S_ in SHARE.values(): S_['crew_driver'] = 9; [S_.pop(k) for k in ('glass', 'wiper_L', 'wiper_R')]      # everybody sees the driver


if __name__ == '__main__': make(HERE, body, bits)
