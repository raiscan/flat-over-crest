"""The Ladybird, a real car now: the shape is the approved clay (../rx_clay/ladybird.py); here stands what becomes which part. python3 design.py [cell size] writes work/shape.npz."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path += [os.path.join(HERE, '..', p) for p in ('shell', 'rx', 'rx_clay')]
import ladybird as C
from rxshape import *

NAME = 'ladybird'
YW, RT, ZW, TRACK, WIDTHS = C.YW, C.R, C.R, C.XW, C.W                       # wheels: place along the car, radius, height of the axles; middle and width of the tyres in front and behind
XW, TW = TRACK[0], WIDTHS[0]
TYRE_IN, RIM_R, DISC, BLOCKS, RIM = .206, .204, (.156, .142), 42, C.WHEEL
NOSE, TAIL, FLOOR, WIDE, LOW, HIGH, BACK, SCREEN_Y = C.NOSE, C.TAIL, .180, .900, .170, 1.440, -2.160, .50
BOX = (-2.12, 1.98, .90, .17, 1.45); CELL = .0090; LOCK = 33
FLAP = ((C.YW - C.R - .055, .325), (-C.YW - C.R - .055, .325))
F, whole, WELL, SCREEN, GLASS, CAB = C.F, C.shut, C.WELL, C.SCREEN, C.GLASS, C.middle
def body(h): return C.body(h, real=True)
def fittings(add):
    C.bits(add, real=True)
    # Two small wraparound blades leave the smile and the tow loop visible.
    way = bent([(.251, 1.905, .385), (.425, 1.939, .380), (.616, 1.940, .375),
                (.756, 1.852, .377), (.764, 1.722, .395)], .078)
    add('bumper_F/chrome', twin(sweep(way, rrect(.019, .028, .013, 3))))
    add('bumper_F/metal_dark', twin(tube([(.338, 1.764, .380), (.338, 1.926, .380)], .014, 8)),
        twin(tube([(.666, 1.745, .375), (.666, 1.904, .375)], .014, 8)))
    add('bumper_F/trim', twin(block((.343, 1.924, .388), (.020, .030, .057), .007)))
    # Rib down the middle of the bonnet and a lifting handle above its lip.
    add('bonnet/chrome', edge(F, [(0, y, C.deck(y)) for y in np.linspace(.82, 1.59, 18)], .006, .003),
        tube(bent([(0, 1.565, .793), (0, 1.598, .841), (0, 1.687, .791), (0, 1.680, .726)], .014), .010, 10))
    # Black ribbed running boards between the wings.
    add('body/trim', twin(block((.617, 0, .237), (.156, .666, .021), .008, r=.048)))
    add('body/chrome', twin(tube([(.770, -.615, .247), (.770, .615, .247)], .007, 8)))
    for x in (.653, .694, .735):
        add('body/metal_dark', twin(tube([(x, -.584, .256), (x, .584, .256)], .004, 6)))


def bits(): return real(fittings, dict(engine='engine'))


def PANELS(label, mid, lo, hi):
    """what becomes of a piece of the skin: node, material, options (../shell/body.py)"""
    side = 'R' if mid[0] > 0 else 'L'; door = (lo[0] > .22 or hi[0] < -.22) and lo[1] > -.46 and hi[1] < .60 and hi[2] > 1.1
    if label == 'glass': return ('glass', 'glass', dict(all=2600, sink=.002, fold=0))
    if label == 'trim': return ('door_F' + side if door and hi[1] > .2 else 'body', 'trim', rubber(lo, hi))
    if label == 'chin': return ('body', 'paint', dict(all=5000, plain=2))
    if label == 'dark': return ('underbody', 'underbody', dict(all=11000, fold=0))
    if door: return ('door_F' + side, 'paint', dict(tris=2800))
    if lo[1] > .60 and lo[0] > -.50 and hi[0] < .50 and lo[2] > .50 and hi[2] < 1.05: return ('bonnet', 'paint', dict(tris=3000))
    return ('body', 'paint', dict(all=28000))


def PROXY(x, y, z): return join(join(join(C.hull(x, y, z), C.cabin(x, y, z), .06), C.front(x, y, z), .06), C.rear(x, y, z), .06)
NODES = nodes('body', 'bonnet', 'bootlid', 'door_FL', 'door_FR', 'bumper_F', 'bumper_R', 'mirror_L', 'mirror_R', 'engine')
EXTRAS, SKIN = ('none',), ('body', 'bonnet', 'door_FL', 'door_FR', 'glass')
SHARE = shares(dict(body=22, bonnet=3, bootlid=2, door_FL=3.2, door_FR=3.2, bumper_F=.3, bumper_R=.8, mirror_L=.6, mirror_R=.6, engine=5), dict(body=26, bonnet=3, bootlid=2, door_FL=3.4, door_FR=3.4, bumper_F=.2, bumper_R=.7, mirror_L=.5, mirror_R=.5, engine=4))


if __name__ == '__main__': make(HERE, body, bits)
