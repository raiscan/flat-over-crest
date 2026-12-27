"""Cabin of the Moonster: high up, red and shiny like the cab of an old farm truck, with a view between a row of pipes and an engine."""
from rxcabin import *
EYE = Vector((.360, -.060, 2.290))
C_ = Cabin(EYE, (.360, .240, 2.035), rim=.185, thick=.0160, floor=1.420, foot=(.560, 1.570), dash=(.430, 2.066), speed=.114, tach=.058, clock=.042)
half = lambda y: .635


def build_all():
    b = MB('interior'); C_.lining(b, lambda x, y, z: (y < .60) & (y > -.66) & (z > 1.935)); C_.cards(b, .630, -.560, .460, 1.945); C_.floor_(b, half, -.560, .600, 1.900); C_.seat(b, pipe='two', shell='ink', lean=.55); C_.pedals(b); C_.levers(b, .020, .150, 1.880, knob='cream')
    C_.cage(b, [(.62, -.50, 1.48), (.70, -.50, 1.80), (.66, -.50, 2.10), (.58, -.50, 2.36), (.42, -.49, 2.52), (0, -.48, 2.57)], [[(.54, -.49, 2.44), (.54, -.15, 2.46), (.50, .12, 2.42), (.53, .28, 2.22), (.58, .42, 2.02), (.64, .50, 1.80), (.62, .50, 1.50)]], [[(-.62, -.45, 2.06), (.62, -.45, 2.06)], [(-.47, -.43, 2.30), (.62, -.43, 1.56)]], inset=.045)
    C_.board(b, lambda y: .560, (.500, 2.040), face='three', top='ink', hood=.0, deep=.170); C_.instruments(b)
    M = C_.switches(b, (.020, C_.dy - .012, C_.dz - .030), 5, wide=.155); C_.button(b, facing((-.110, C_.dy - .010, C_.dz - .030), 10), .018); plate(b, facing((-.320, C_.dy + .004, C_.dz - .030), 11), .165, .055, D_PLAQUE); C_.bottle(b, (-.300, -.080, 1.480)); b.done(sharp=40)
    C_.rest(mark='three', holes=2)
