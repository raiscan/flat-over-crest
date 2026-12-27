"""Cabin of the Turnip: a cupboard over the front wheels. One sits on the engine, sees everything, and has a scale for the load where others have a clock."""
from rxcabin import *
EYE = Vector((.300, .720, 1.360))
C_ = Cabin(EYE, (.300, 1.025, 1.078), tilt=36, rim=.168, floor=.330, foot=(1.360, .470), dash=(1.262, 1.105), speed=.112)
half = lambda y: .645


def build_all():
    b = MB('interior'); C_.lining(b, lambda x, y, z: (y > .24) & (z > .935)); C_.cards(b, .640, .290, 1.390, .945); C_.floor_(b, half, .290, 1.400, .930); C_.seat(b, pipe='two', shell='ink', lean=.80); C_.pedals(b); C_.levers(b, .020, 1.000, 1.000, knob='three')
    C_.chest(b, -.640, .640, .292, .930, .705, 'lining')                        # the engine is in there
    for s in (1, -1): C_.chest(b, *sorted((s * .385, s * .640)), .930, 1.300, .640)
    C_.cage(b, [(.62, .33, .40), (.68, .33, .85), (.64, .33, 1.20), (.58, .33, 1.50), (.44, .33, 1.72), (0, .33, 1.74)], [[(.52, .33, 1.66), (.52, .75, 1.68), (.51, 1.06, 1.62), (.55, 1.24, 1.38), (.60, 1.42, 1.06), (.64, 1.47, .80), (.63, 1.40, .45)]], [[(-.62, .38, 1.02), (.62, .38, 1.02)], [(-.52, .38, 1.58), (.60, .38, .75)], *[[(s * .605, .36, .80), (s * .605, 1.35, .84)] for s in (1, -1)]])
    C_.board(b, lambda y: .625, (1.450, 1.005), face='two', top='ink', hood=.004, deep=.200); C_.instruments(b, small=((.310 + .108, C_.dz - .006, .030, D_SM[0], -20),))
    M = C_.switches(b, (.010, C_.dy - .014, C_.dz - .030), 5, wide=.160); C_.button(b, facing((-.130, C_.dy - .014, C_.dz - .030), 14), .016); plate(b, facing((-.350, C_.dy, C_.dz - .030), 18), .180, .060, D_PLAQUE); C_.bottle(b, (-.300, .620, .765)); b.done(sharp=40)
    C_.rest(mark='three', holes=2)
