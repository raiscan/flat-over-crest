"""The Moonster, a real truck now: the shape is the clay (../rx_clay/moonster.py); here stands what becomes which part. python3 design.py [cell size] writes work/shape.npz."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path += [os.path.join(HERE, '..', p) for p in ('shell', 'rx', 'rx_clay')]
import moonster as C
from rxshape import *

NAME = 'moonster'
YW, XW, RT, TW, ZW, TRACK = C.YW, C.XW, C.R, C.W, C.R, C.XW                 # wheels: place along the car, middle of the tyre, radius, width, height of the axles
TYRE_IN, RIM_R, DISC, RIM, LUGS, THIN_WALL = .322, .320, (.250, .250), C.WHEEL, .045, False      # farm tyres; LUGS: how high their bars stand
NOSE, TAIL, FLOOR, WIDE, LOW, HIGH, BACK, FRONT, SCREEN_Y = 2.080, -1.980, .500, .900, 1.340, 2.590, -2.120, 2.120, .20
BOX = (-2.03, 2.14, .86, 1.33, 2.62); CELL = .0105; LOCK = 33
F, whole, WELL, SCREEN, GLASS = C.F, C.skin_, C.WELL, C.SCREEN, C.GLASS
def CAB(x, y, z): return join(C.cab(x, y, z), C.bonnet(x, y, z), .06)
def body(h): return C.body(h, real=True)
ROAD_FREE = .5                                                              # the engine stands in the view, that is the joke; the road beside it is free down to about 8 degrees below the horizon
PIPES = [(s * (.470 + C.LEAN), C.YW * 0 + .985 + .345 - .230 * j - .076, 2.565) for j in range(4) for s in (-1, 1)]      # the open ends of the eight pipes: they spit fire
def bits():
    return real(lambda add: C.bits(add, real=True), {'frame/red': 'body/third', 'frame': 'underbody', 'links': 'underbody', 'axle_F': 'underbody', 'axle_R': 'underbody', 'spring_F': 'underbody', 'spring_R': 'underbody', 'horns/horn': 'horns/interior/cream', 'bumper_R/pink': 'bumper_R/interior/amber', 'tow': 'bumper_F',
                                                     'churn_L': 'body', 'churn_R': 'body', **{'pipe_%d' % (j + 1): 'engine' for j in range(4)}})


def PANELS(label, mid, lo, hi):
    """what becomes of a piece of the skin: node, material, options (../shell/body.py)"""
    side = 'R' if mid[0] > 0 else 'L'; door = (lo[0] > .30 or hi[0] < -.30) and lo[1] > -.56 and hi[1] < .54 and hi[2] > 2.2 and hi[1] - lo[1] > .55
    if label == 'glass': return ('glass', 'glass', dict(all=2600, sink=.002, fold=0))
    if label == 'pink': return ('bumper_F', 'interior', dict(tris=900, uv=(10.5 / 16, 1 - 913 / 1024)))      # her nose: one of the plain colours of the picture `interior`
    if label == 'trim': return ('door_F' + side if door else 'body', 'trim', rubber(lo, hi))
    if label == 'dark': return ('underbody', 'underbody', dict(all=11000, fold=0))
    if door: return ('door_F' + side, 'paint', dict(tris=2400))
    return ('body', 'paint', dict(all=26000))


def PROXY(x, y, z): return join(join(join(C.cab(x, y, z), C.bonnet(x, y, z), .06), box(x, y + 1.27, z - 1.625, .56, .69, .255, .05), .06), join(C.front(x, y, z), C.rear(x, y, z), .02), .06)
NODES = nodes('body', 'door_FL', 'door_FR', 'bumper_F', 'bumper_R', 'mirror_L', 'mirror_R', 'engine', 'horns', 'wobble_bell', 'wobble_tail', but=['flap_' + t for t in W4N])
FRAMES = (.022, .0075, .0065, .010)                                        # round its windows, as it was approved (../rx/rxshape.py)
OWN['_lod2'] = dict(seat_codriver=70, crew_codriver=220)                   # its tyres leave little of the 14,000
EXTRAS, SKIN = ('none',), ('body', 'door_FL', 'door_FR', 'glass')
SHARE = shares(dict(body=20, door_FL=2.4, door_FR=2.4, bumper_F=2.4, bumper_R=.8, mirror_L=.4, mirror_R=.4, engine=6, horns=1.2, wobble_bell=.6, wobble_tail=1.0), dict(body=22, door_FL=2.4, door_FR=2.4, bumper_F=2.2, bumper_R=.7, mirror_L=.4, mirror_R=.4, engine=6, horns=1.2, wobble_bell=.6, wobble_tail=1.0))
for S_ in SHARE.values(): [S_.pop('flap_' + t) for t in W4N]; S_['underbody'] = 10
SHARE['_lod2'].update(four(wheel=8.5)); LEVELS = (('_lod1', 36500), ('_lod2', 13600))      # the bars of the tyres need their triangles


if __name__ == '__main__': make(HERE, body, bits)
