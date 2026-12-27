"""The Flatpack, a real car now: the shape is the approved clay (../rx_clay/flatpack.py); here stands what becomes which part. python3 design.py [cell size] writes work/shape.npz."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path += [os.path.join(HERE, '..', p) for p in ('shell', 'rx', 'rx_clay')]
import flatpack as C
from rxshape import *

NAME = 'flatpack'
YW, XW, RT, TW, ZW, TRACK = C.YW, C.XW, C.R, C.W, C.R, C.XW                 # wheels: place along the car, middle of the tyre, radius, width, height of the axles
TYRE_IN, RIM_R, DISC, BLOCKS, RIM = .206, .204, (.156, .142), 42, C.WHEEL
NOSE, TAIL, FLOOR, WIDE, LOW, HIGH, BACK, SCREEN_Y = C.NOSE, C.TAIL, .165, .930, .160, 1.470, -2.600, .60
BOX = (-2.56, 2.20, .91, .16, 1.48); CELL = .0100; LOCK = 33
FLAP = ((C.YW - C.R - .055, .355), (-C.YW - C.R - .055, .355))
F, whole, WELL, SCREEN, GLASS = C.F, C.whole, C.WELL, C.SCREEN, C.GLASS
ROUND = solid(lambda x, y: 1.448 - .028 * (x / .65) ** 2 - .010 * ((y + .6) / 1.8) ** 2, lambda y, z: .772 - .020 * (y / 2.) ** 2 - .235 * C.UP(z), C.screen, C.gate, lambda x, y: .50 + 0 * y, .055, .14)
def CAB(x, y, z): return join(C.lower(x, y, z), ROUND(x, y, z), .022)      # the body without its arches, rounder at the edge of the roof: the cabin is lined with it
def body(h): return C.body(h, real=True)
def bits(): return real(lambda add: C.bits(add, real=True), {'rack': 'body', 'parcel_3/white': 'parcel_3/interior/white'})


LAMPS = dict(taillamp='lamp_tail', brakelamp='lamp_brake', amber='lamp_indicator', white='lamp_reverse')
def PANELS(label, mid, lo, hi):
    """what becomes of a piece of the skin: node, material, options (../shell/body.py)"""
    side = 'R' if mid[0] > 0 else 'L'; flank = lo[0] > .40 or hi[0] < -.40; front, back = flank and lo[1] > -.20 and hi[1] < .92 and hi[1] - lo[1] > .7, flank and lo[1] > -1.10 and hi[1] < -.10 and hi[1] - lo[1] > .6
    if label in LAMPS: return ('lamps', LAMPS[label], dict(tris=300, fold=0))
    if label == 'glass': return ('glass', 'glass', dict(all=2600, sink=.002, fold=0))
    if label == 'trim': return ('door_F' + side if front else 'door_R' + side if back else 'bootlid' if hi[1] < -2.2 and lo[0] < -.3 and hi[0] > .3 and lo[2] > .9 else 'body', 'trim', rubber(lo, hi))
    if label == 'arch': return ('body', 'paint', dict(all=3600, plain=1))
    if label == 'dark': return ('underbody', 'underbody', dict(all=10000, fold=0))
    if front: return ('door_F' + side, 'paint', dict(tris=2200))
    if back: return ('door_R' + side, 'paint', dict(tris=2200))
    if lo[1] > .95 and lo[0] < -.4 and hi[0] > .4 and lo[2] > .70: return ('bonnet', 'paint', dict(tris=2400))
    if hi[1] < -2.2 and lo[0] < -.4 and hi[0] > .4 and lo[2] > .47: return ('bootlid', 'paint', dict(tris=1800))
    return ('body', 'paint', dict(all=24000))


def PROXY(x, y, z): return join(C.lower(x, y, z), C.cabin(x, y, z), .05)
LOAD = ['parcel_%d' % (i + 1) for i in range(4)]
NODES = nodes('body', 'bonnet', 'bootlid', 'door_FL', 'door_FR', 'door_RL', 'door_RR', 'bumper_F', 'bumper_R', 'mirror_L', 'mirror_R', *LOAD)
EXTRAS, SKIN = ('none',), ('body', 'bonnet', 'bootlid', 'door_FL', 'door_FR', 'door_RL', 'door_RR', 'glass')
SHARE = shares(dict(body=20, bonnet=2, bootlid=2.4, door_FL=2.6, door_FR=2.6, door_RL=2.4, door_RR=2.4, bumper_F=1.6, bumper_R=1.2, mirror_L=.4, mirror_R=.4, **{n: .5 for n in LOAD}), dict(body=24, bonnet=2, bootlid=2.4, door_FL=2.6, door_FR=2.6, door_RL=2.4, door_RR=2.4, bumper_F=1.4, bumper_R=1, mirror_L=.4, mirror_R=.4, **{n: .5 for n in LOAD}))


if __name__ == '__main__': make(HERE, body, bits)
