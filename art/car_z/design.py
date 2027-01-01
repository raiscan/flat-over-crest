"""The Cabbage, a real car now: the shape is the clay (../rx_clay/cabbage.py); here stands what becomes which part. python3 design.py [cell size] writes work/shape.npz."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path += [os.path.join(HERE, '..', p) for p in ('shell', 'rx', 'rx_clay')]
import cabbage as C
from rxshape import *

NAME = 'cabbage'
YW, XW, RT, TW, ZW, TRACK = C.YW, C.XW, C.R, C.W, C.R, C.XW                 # wheels: place along the car, middle of the tyre, radius, width, height of the axles
TYRE_IN, RIM_R, DISC, BLOCKS, RIM = .206, .204, (.156, .142), 42, C.WHEEL
NOSE, TAIL, FLOOR, WIDE, LOW, HIGH, BACK, SCREEN_Y = C.NOSE, C.TAIL, .190, .900, .190, 1.830, -2.430, .60
BOX = (-2.38, 2.16, .91, .19, 1.74); CELL = .0100; LOCK = 45
FLAP = ((C.YW - C.R - .055, .355), (-C.YW - C.R - .055, .355))
F, whole, WELL, SCREEN, GLASS, CAB = C.F, C.whole, C.WELL, C.SCREEN, C.GLASS, C.middle
def body(h): return C.body(h, real=True)
def fittings(add):
    C.bits(add, real=True)
    # Opaque letters on both sides of the amber lamp. Leave the bulb and its
    # material alone so that the word stays legible when the cab takes the lead.
    strokes = [(-103, 25, -54, 25), (-79, 27, -79, -31),                 # T
               (-48, -31, -30, 29), (-31, 29, -13, -31), (-42, -10, -19, -10),
               (6, 30, 43, -30), (43, 30, 6, -30),                     # X
               (67, 25, 99, 25), (83, 25, 83, -25), (67, -25, 99, -25)]
    for side in (-1, 1):
        for a, b, c, d in strokes:
            width = unit((b - d, c - a)) * 6.5
            corners = [(a, b) + width, (a, b) - width, (c, d) - width, (c, d) + width]
            add('body/trim', rings([[(-side * x / 1000, .335 + side * y, 1.731 + z / 1000)
                                    for x, z in corners] for y in (.047, .052)], caps=True))
    # Rubber-faced overriders and a step below the doors for the fares.
    for end, y, s in (('F', 2.133, 1), ('R', -2.345, -1)):
        add('bumper_' + end + '/chrome', twin(block((.36, y, .411), (.034, .050, .089), .009)))
        add('bumper_' + end + '/trim', twin(block((.36, y + s * .048, .411), (.022, .013, .078), .006)))
    add('body/trim', twin(block((.785, -.07, .216), (.064, .925, .026), .008, r=.044)))
    add('body/chrome', twin(tube([(.846, -.945, .223), (.846, .810, .223)], .008, 8)))


def bits(): return real(fittings, {'rooflamp/amber': 'lamps/lamp_roof', 'rooflamp/trim': 'body/trim'})


def PANELS(label, mid, lo, hi):
    """what becomes of a piece of the skin: node, material, options (../shell/body.py)"""
    side = 'R' if mid[0] > 0 else 'L'; flank = lo[0] > .40 or hi[0] < -.40; front, back = flank and lo[1] > -.26 and hi[1] < .88 and hi[1] - lo[1] > .7, flank and lo[1] > -1.36 and hi[1] < -.18 and hi[1] - lo[1] > .7
    if label == 'glass': return ('glass', 'glass', dict(all=2600, sink=.002, fold=0))
    if label == 'trim': return ('door_F' + side if front else 'door_R' + side if back else 'body', 'trim', rubber(lo, hi))
    if label == 'dark': return ('underbody', 'underbody', dict(all=11000, fold=0))
    if front: return ('door_F' + side, 'paint', dict(tris=2600))
    if back: return ('door_R' + side, 'paint', dict(tris=2600))
    if lo[1] > .90 and hi[1] < 2.05 and lo[0] < -.2 and hi[0] > .2 and lo[2] > .85: return ('bonnet', 'paint', dict(tris=4200))      # its pressed veins need their triangles
    if hi[1] < -1.7 and lo[0] < -.3 and hi[0] > .3 and lo[2] > .48: return ('bootlid', 'paint', dict(tris=1800))
    return ('body', 'paint', dict(all=27000))


def PROXY(x, y, z): return join(join(join(C.lower(x, y, z), C.bonnet(x, y, z), .08), C.cabin(x, y, z), .06), C.wings(x, y, z), .06)
NODES = nodes('body', 'bonnet', 'bootlid', 'door_FL', 'door_FR', 'door_RL', 'door_RR', 'bumper_F', 'bumper_R', 'mirror_L', 'mirror_R')
EXTRAS, SKIN = ('none',), ('body', 'bonnet', 'bootlid', 'door_FL', 'door_FR', 'door_RL', 'door_RR', 'glass')
SHARE = shares(dict(body=22, bonnet=3, bootlid=2.4, door_FL=2.8, door_FR=2.8, door_RL=2.6, door_RR=2.6, bumper_F=2.4, bumper_R=1, mirror_L=.4, mirror_R=.4), dict(body=26, bonnet=3, bootlid=2.4, door_FL=2.8, door_FR=2.8, door_RL=2.6, door_RR=2.6, bumper_F=2, bumper_R=.8, mirror_L=.4, mirror_R=.4))


if __name__ == '__main__': make(HERE, body, bits)
