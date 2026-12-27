"""Cabin of the Cabbage: tall enough for a hat. A meter where others have a radio, and room behind for whoever wants to be driven somewhere quickly."""
from rxcabin import *
EYE = Vector((.380, -.020, 1.360))
C_ = Cabin(EYE, (.380, .260, 1.075), dash=(.515, 1.190), tilt=26, rim=.190, thick=.0140, floor=.290, foot=(.840, .430), speed=.118, tach=.062, clock=.044)
half = lambda y: .735


def build_all():
    b = MB('interior'); C_.lining(b, lambda x, y, z: (y < 1.00) & (y > -1.90) & (z > 1.045), keep=.16); C_.cards(b, .725, -1.560, .860, 1.056); C_.floor_(b, half, -.980, .960, .660, shelf=(-1.780, .660)); C_.seat(b, pipe='three'); C_.pedals(b); C_.levers(b, .040, .230, .960, knob='green')
    b.grid(within([[(x, -1.740 + .06 * (z < .8), z) for x in np.linspace(-.72, .72, 5)] for z in (.660, .85, .95, 1.060)]), 'interior').orient_last(lambda c: Vector((0, 1, .2))).pal(EP['green'])      # the bench for passengers, long gone, has left its back
    C_.cage(b, [(.70, -.50, .36), (.79, -.50, .80), (.74, -.50, 1.15), (.68, -.50, 1.45), (.50, -.50, 1.66), (0, -.50, 1.70)], [[(.60, -.50, 1.58), (.60, -.05, 1.60), (.56, .36, 1.56), (.60, .56, 1.38), (.67, .78, 1.13), (.72, .88, .95), (.70, .90, .36)], [(.66, -.50, 1.50), (.62, -1.05, 1.40), (.56, -1.60, 1.12)]],
           [[(-.68, -.45, 1.14), (.68, -.45, 1.14)], [(-.56, -.45, 1.52), (.68, -.45, .42)], *[[(s * .700, -.45, .74), (s * .702, .15, .68), (s * .625, .79, .74)] for s in (1, -1)]])
    C_.board(b, lambda y: .725, (.850, 1.080), face='wood', top='ink', hood=.006, deep=.200); C_.instruments(b)
    M = C_.switches(b, (.050, C_.dy - .012, C_.dz - .030), 5, wide=.165); C_.button(b, facing((-.100, C_.dy - .010, C_.dz - .030), 10), .016); plate(b, facing((-.560, C_.dy + .010, C_.dz - .030), 11), .165, .055, D_PLAQUE); C_.bottle(b, (-.38, -.06, .355), .34, .050)
    M = facing((-.300, C_.dy - .030, C_.dz - .010), 12, 14); slab(b, M, rounded(.200, .108, .012), -.060, .004, 'interior', EP['ink'], bevel=.004); plate(b, M, .180, .090, D_TRIP, z=.0044); b.done(sharp=40)      # the meter
    C_.rest(mark='three', holes=2, spokes=(10, 170, 270))
