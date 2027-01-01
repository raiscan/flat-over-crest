"""The Biscuit, a real car now: the shape is the approved clay (../rx_clay/biscuit.py); here stands what becomes which part. python3 design.py [cell size] writes work/shape.npz."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path += [os.path.join(HERE, '..', p) for p in ('shell', 'rx', 'rx_clay')]
import biscuit as C
from rxshape import *

NAME = 'biscuit'
YW, XW, RT, TW, ZW, TRACK = C.YW, C.XW, C.R, C.W, C.R, C.XW                 # wheels: place along the car, middle of the tyre, radius, width, height of the axles
TYRE_IN, RIM_R, DISC, BLOCKS, RIM = .149, .147, (.112, .104), 36, C.WHEEL     # tyre and rim meet here; discs in front and behind; blocks round the tyre
NOSE, TAIL, FLOOR, WIDE, LOW, HIGH, BACK, SCREEN_Y = C.NOSE, C.TAIL, .150, .800, .130, 1.345, -1.590, .45
BOX = (-1.60, 1.56, .78, .14, 1.36); CELL = .0085; LOCK = 30
FLAP = ((C.YW - C.R - .055, .285), (-C.YW - C.R - .055, .285))
F, whole, WELL, SCREEN, GLASS = C.F, C.whole, C.WELL, C.SCREEN, C.GLASS
def CAB(x, y, z): return join(join(C.lower(x, y, z), C.wing(x, y, z), .035), np.maximum(meet(C.plan(x, y, z), C.roof(x, y, z), .16), .40 - z), .030)      # the body without its arches and its lid, rounder at the edge of the roof: the cabin is lined with it
def body(h): return C.body(h, real=True)
def fittings(add):
    C.bits(add, real=True)
    # A narrow rolled lip round the bottom of the tin. Leave the front
    # opening, the pipe and the two towing eyes unobstructed.
    for node, sy in (('bumper_F', 1), ('bumper_R', -1)):
        path = [(x, sy*(y + (.015 if sy < 0 else 0)), .341) for x, y in
                ((-.610, 1.364), (-.588, 1.450), (-.437, 1.486), (0, 1.505),
                 (.437, 1.486), (.588, 1.450), (.610, 1.364))]
        add(node + '/chrome', sweep(bent(path, .060, 3), rrect(.018, .019, .009, 3)))
        add(node + '/trim', twin(block((.397, sy*(1.507 if sy > 0 else 1.522), .345),
                                      (.021, .022, .049), .007)))
    # Punch holes through the ends of the leather straps.
    for x in (-.170, .170):
        for y in (.854, .972, 1.090, 1.302):
            p = stick(F, [(x, y, .800)], .007)[0]
            add('bonnet/trim', lathe([(.005, .000), (.005, .002), (.0001, .002)], p, 2, 8))
    # The bright waist moulding follows the shoulders, including the doors.
    for node, a, b in (('body', -1.285, -.342), ('door_F?', -.334, .644), ('body', .657, 1.227)):
        add(node + '/chrome', twin(edge(F, [(.676, y, .751) for y in np.linspace(a, b, 13)], .005, .002, 6)))


def bits(): return real(fittings)


def PANELS(label, mid, lo, hi):
    """what becomes of a piece of the skin: node, material, options (../shell/body.py)"""
    side = 'R' if mid[0] > 0 else 'L'; door = (lo[0] > .30 or hi[0] < -.30) and lo[1] > -.36 and hi[1] < .72 and hi[1] - lo[1] > .6
    if label == 'glass': return ('glass', 'glass', dict(all=2600, sink=.002, fold=0))
    if label == 'trim': return ('door_F' + side if door else 'body', 'trim', rubber(lo, hi))
    if label == 'dark': return ('underbody', 'underbody', dict(all=10000, fold=0))
    if label == 'wing': return ('body', 'paint', dict(tris=5000))
    if door: return ('door_F' + side, 'paint', dict(tris=2800))
    if lo[1] > .60 and hi[1] > 1.2 and lo[0] > -.40 and hi[0] < .40 and lo[2] > .60: return ('bonnet', 'paint', dict(tris=3000))
    if hi[1] < -1.2 and lo[0] > -.46 and hi[0] < .46 and lo[2] > .37 and hi[2] < .83: return ('bootlid', 'paint', dict(tris=1800))
    return ('body', 'paint', dict(all=24000))


def PROXY(x, y, z): return join(join(join(C.lower(x, y, z), C.wing(x, y, z), .06), C.cabin(x, y, z), .06), C.lid(x, y, z), .05)
NODES = nodes('body', 'bonnet', 'bootlid', 'door_FL', 'door_FR', 'bumper_F', 'bumper_R', 'mirror_L', 'mirror_R')
FRAMES = (.022, .0020, .0008, 0)                                           # round its windows, as it was approved (../rx/rxshape.py)
EXTRAS, SKIN = ('none',), ('body', 'bonnet', 'bootlid', 'door_FL', 'door_FR', 'glass')
SHARE = shares(dict(body=20, bonnet=3.5, bootlid=2, door_FL=3.2, door_FR=3.2, bumper_F=4, bumper_R=1.4, mirror_L=.6, mirror_R=.6), dict(body=24, bonnet=3.5, bootlid=2, door_FL=3.4, door_FR=3.4, bumper_F=3, bumper_R=1.2, mirror_L=.5, mirror_R=.5))


if __name__ == '__main__': make(HERE, body, bits)
