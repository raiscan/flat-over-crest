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
def bits():
    P = real(lambda add: C.bits(add, real=True), {'cage/paint': 'body/second', 'arms_R/paint': 'arms_R/first', 'chain/paint': 'engine/third', 'flap/metal': 'body/metal', 'arms_F': 'body', 'arms_R': 'body', 'roof': 'body', 'axle': 'engine', 'nerf': 'body', 'chain': 'engine'})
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
