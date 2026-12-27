"""Cabin of the Flatpack: long, square and empty as a garage. One seat, one board of pale wood with everything in a row, and a hexagon key on a hook, because one never knows."""
from rxcabin import *
EYE = Vector((.360, -.120, 1.130))
C_ = Cabin(EYE, (.360, .215, .885), dash=(.425, .941), rim=.176, floor=.225, foot=(.760, .360))
half = lambda y: .770


def build_all():
    b = MB('interior'); C_.lining(b, lambda x, y, z: (y < .97) & (y > -2.46) & (z > .925), keep=.12); C_.cards(b, .745, -2.400, .860, .932); C_.floor_(b, half, -.840, .880, .600, shelf=(-2.440, .600)); C_.seat(b, pipe='two'); C_.pedals(b); C_.levers(b, .035, .120, .720, knob='wood')
    for s in (1, -1): C_.chest(b, *sorted((s * .470, s * .800)), -1.720, -.930, .725, foot=.600)
    C_.cage(b, [(.74, -.60, .30), (.80, -.60, .70), (.76, -.60, 1.00), (.71, -.59, 1.30), (.56, -.58, 1.43), (0, -.57, 1.45)], [[(.64, -.585, 1.40), (.64, -.10, 1.41), (.62, .32, 1.40), (.66, .55, 1.24), (.73, .84, .99), (.79, .90, .72), (.76, .88, .34)], [(.68, -.60, 1.34), (.70, -1.04, 1.14), (.73, -1.30, 1.00), (.79, -1.60, .82)]],
           [[(-.72, -.55, .96), (.72, -.55, .96)], [(-.60, -.55, 1.32), (.70, -.55, .36)], *[[(s * .730, -.55, .62), (s * .735, .10, .56), (s * .730, .74, .62)] for s in (1, -1)]])
    C_.board(b, lambda y: .745, (.880, .950), face='wood', top='ink', hood=.004, deep=.200); C_.instruments(b, small=((.360 + .112, C_.dz - .006, .030, D_SM[0], 70),), back='black')
    M = C_.switches(b, (.040, C_.dy - .012, C_.dz - .030), 5, wide=.165); C_.button(b, facing((-.110, C_.dy - .010, C_.dz - .030), 10), .016); plate(b, facing((-.400, C_.dy + .006, C_.dz - .030), 11), .190, .0633, D_PLAQUE); C_.bottle(b, (-.38, -.10, .290), .34, .050)
    p = facing((-.235, C_.dy - .004, C_.dz + .012), 0); b.lathe([(.0060, -.004), (.0060, .010), (.0085, .012), (.0085, .015), (.0004, .016)], p, 'metal_bright', segs=12).pal(MP['silver']); b.tube([p @ Vector(q) for q in ((-.030, .004, .010), (-.004, .006, .010), (.004, .000, .010), (.005, -.012, .010), (.004, -.095, .008))], .0036, 'metal_dark', segs=6)      # the key, on its hook
    b.done(sharp=40); C_.rest(mark='two', holes=3)
