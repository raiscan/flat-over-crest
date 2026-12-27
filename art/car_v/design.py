"""The Turnip, a real car now: the shape is the approved clay (../rx_clay/turnip.py); here stands what becomes which part. python3 design.py [cell size] writes work/shape.npz."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path += [os.path.join(HERE, '..', p) for p in ('shell', 'rx', 'rx_clay')]
import turnip as C
from rxshape import *

NAME = 'turnip'
YW, XW, RT, TW, ZW, TRACK = C.YW, C.XW, C.R, C.W, C.R, C.XW                 # wheels: place along the car, middle of the tyre, radius, width, height of the axles
TYRE_IN, RIM_R, DISC, BLOCKS, RIM = .172, .170, (.132, .122), 38, C.WHEEL
NOSE, TAIL, FLOOR, WIDE, LOW, HIGH, BACK, SCREEN_Y = C.NOSE, C.TAIL, .240, .800, .260, 1.760, -1.760, 1.25
BOX = (-1.74, 1.60, .75, .26, 1.77); CELL = .0085; LOCK = 33
FLAP = ((C.YW - C.R - .06, .350), (-C.YW - C.R - .10, .610))
F, whole, WELL, SCREEN, GLASS, CAB = C.F, C.whole, C.WELL, C.SCREEN, C.GLASS, C.cab
def body(h): return C.body(h, real=True)
def bits(): return real(lambda add: C.bits(add, real=True), dict(frame='underbody', bed='body', hoop='body'))


def PANELS(label, mid, lo, hi):
    """what becomes of a piece of the skin: node, material, options (../shell/body.py)"""
    side = 'R' if mid[0] > 0 else 'L'; door = (lo[0] > .30 or hi[0] < -.30) and lo[1] > .20 and hi[2] > .9 and hi[1] - lo[1] > .6
    if label == 'glass': return ('glass', 'glass', dict(all=2600, sink=.002, fold=0))
    if label == 'trim': return ('door_F' + side if door else 'body', 'trim', rubber(lo, hi))
    if label == 'arch': return ('body', 'paint', dict(all=1800, plain=2))
    if label == 'dark': return ('underbody', 'underbody', dict(all=9000, fold=0))
    if door: return ('door_F' + side, 'paint', dict(tris=2600))
    return ('body', 'paint', dict(all=16000))


def PROXY(x, y, z): return join(C.cab(x, y, z), box(x, y - C.MID, z - .785, .700, C.LONG + .06, .155, .016), .05)
LOAD = ['turnip_%d' % (i + 1) for i in range(10)]
NODES = nodes('body', 'door_FL', 'door_FR', 'bumper_F', 'bumper_R', 'mirror_L', 'mirror_R', 'load', *LOAD)
EXTRAS, SKIN = ('none',), ('body', 'door_FL', 'door_FR', 'glass')
SHARE = shares(dict(body=20, door_FL=3.2, door_FR=3.2, bumper_F=1.6, bumper_R=.3, mirror_L=.5, mirror_R=.5, load=2.0, **{n: 1.1 for n in LOAD}), dict(body=22, door_FL=3.4, door_FR=3.4, bumper_F=1.4, bumper_R=.2, mirror_L=.4, mirror_R=.4, load=2.2, **{n: 1.4 for n in LOAD}))


if __name__ == '__main__': make(HERE, body, bits)
