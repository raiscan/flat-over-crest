"""Where one sits in the Cricket: in the open. A seat, a wheel, two dials on a little board, and the wind."""
from rxcabin import *
EYE = Vector((0, -.030, 1.020))
C_ = Cabin(EYE, (0, .300, .765), rim=.150, floor=.170, foot=(.800, .330), dash=(.416, .818), speed=.098, tach=.050, clock=.036)


def build_all():
    b = MB('interior'); C_.seat(b, pipe='two'); C_.pedals(b); C_.levers(b, .260, .100, .560, knob='two', brake=False)
    M = C_.pod(-.049, C_.dz); slab(b, M, rounded(.240, .150, .035), -.030, -.001, 'interior', EP['ink'], bevel=.004); C_.instruments(b); [b.tube([(s * .10, .470, .775), (s * .12, .470, .800)], .009, 'metal_dark', segs=8) for s in (1, -1)]
    C_.button(b, C_.pod(.085, C_.dz + .030) @ T(0, 0, -.002), .011); toggle(b, C_.pod(.085, C_.dz - .018) @ T(0, 0, -.001), s=.75); toggle(b, C_.pod(.085, C_.dz - .050) @ T(0, 0, -.001), s=.75); plate(b, facing((0, .420, .712), 14), .150, .050, D_PLAQUE); C_.bottle(b, (-.300, -.110, .235), .26, .040); b.done(sharp=40)
    C_.rest(mark='two', holes=2, flat=.118)
