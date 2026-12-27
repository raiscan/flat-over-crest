"""Cabin of the Biscuit: as small and as plain as a kitchen drawer. Two round dials, five switches, and a gear knob one could dunk."""
from rxcabin import *
EYE = Vector((.310, -.220, 1.060))
C_ = Cabin(EYE, (.310, .135, .835), rim=.158, floor=.185, foot=(.585, .315), speed=.108, tach=.056, clock=.040)
half = lambda y: .56 if y < .62 else .46


def build_all():
    b = MB('interior'); C_.lining(b, lambda x, y, z: (y > -1.33) & (y < .74) & (z > .840), keep=.16); C_.cards(b, .572, -.700, .560, .846); C_.floor_(b, half, -.700, .640, .845, shelf=(-1.200, .822)); C_.seat(b, pipe='one'); C_.pedals(b); C_.levers(b, .045, .085, .660, knob='card')
    C_.cage(b, [(.60, -.56, .24), (.64, -.56, .60), (.64, -.56, .85), (.60, -.55, 1.05), (.52, -.54, 1.20), (.36, -.53, 1.30), (0, -.52, 1.32)], [[(.52, -.54, 1.20), (.53, -.20, 1.20), (.52, .15, 1.19), (.50, .34, 1.15), (.555, .52, .97), (.580, .60, .84), (.58, .60, .55), (.58, .60, .26)], [(.58, -.56, 1.08), (.55, -.90, .98), (.56, -1.20, .88)]],
           [[(-.58, -.51, .84), (.58, -.51, .84)], [(-.50, -.51, 1.16), (.56, -.51, .30)], *[[(s * .535, -.50, .52), (s * .545, .05, .47), (s * .535, .58, .50)] for s in (1, -1)]])
    C_.board(b, lambda y: .565, (.600, .846), face='one', top='ink', hood=.006, deep=.165); C_.instruments(b, small=((.310 + .098, C_.dz - .006, .026, D_SM[0], 60),))
    M = C_.switches(b, (.020, C_.dy - .012, C_.dz - .028), 5, wide=.150); C_.button(b, facing((-.115, C_.dy - .012, C_.dz - .030), 10), .015); plate(b, facing((-.330, C_.dy + .002, C_.dz - .030), 11), .160, .0533, D_PLAQUE); C_.bottle(b, (-.30, -.10, .245)); b.done(sharp=40)
    C_.rest(mark='two', holes=3)
