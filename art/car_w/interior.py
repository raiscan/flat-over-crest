"""Cabin of the Ladybird: round like the car. A painted board with one large dial, a thin wheel, and a small vase on it, as cars of its age had one."""
from rxcabin import *
EYE = Vector((.330, -.160, 1.120))
C_ = Cabin(EYE, (.330, .175, .875), dash=(.385, .931), rim=.172, thick=.0130, floor=.262, foot=(.680, .350), speed=.114)
half = lambda y: .612


def build_all():
    b = MB('interior'); C_.lining(b, lambda x, y, z: (y < .80) & (y > -1.42) & (z > .965)); C_.cards(b, .605, -.740, .640, .975); C_.floor_(b, half, -.740, .760, .985, shelf=(-1.300, .965)); C_.seat(b, pipe='three'); C_.pedals(b); C_.levers(b, .030, .100, .720, knob='two')
    C_.cage(b, [(.62, -.58, .28), (.68, -.58, .62), (.66, -.58, .96), (.58, -.57, 1.20), (.46, -.56, 1.36), (0, -.54, 1.42)], [[(.54, -.565, 1.28), (.55, -.20, 1.30), (.53, .10, 1.29), (.48, .28, 1.26), (.52, .46, 1.10), (.58, .62, .97), (.63, .68, .72), (.60, .66, .30)], [(.58, -.58, 1.16), (.50, -.95, 1.08), (.42, -1.25, 1.02)]],
           [[(-.61, -.53, .95), (.61, -.53, .95)], [(-.50, -.53, 1.24), (.58, -.53, .34)], *[[(s * .572, -.52, .58), (s * .578, .05, .52), (s * .572, .56, .58)] for s in (1, -1)]])
    C_.board(b, lambda y: .600, (.640, .985), face='one', top='ink', hood=.004, deep=.185); C_.instruments(b, back='black')
    M = C_.switches(b, (.030, C_.dy - .012, C_.dz - .030), 5, wide=.150); C_.button(b, facing((-.105, C_.dy - .010, C_.dz - .030), 10), .015); plate(b, facing((-.340, C_.dy + .004, C_.dz - .030), 11), .165, .055, D_PLAQUE); C_.bottle(b, (-.32, -.10, .275))
    M = facing((-.190, C_.dy - .010, C_.dz + .005), 0); b.lathe([(.0005, -.050), (.012, -.048), (.017, -.030), (.012, .002), (.009, .018), (.013, .030), (.011, .030), (.007, .016)], M @ T(0, 0, .022) @ RX(-math.pi / 2), 'interior', segs=16).pal(EP['chalk'])      # the vase, and one daisy
    q = M @ Vector((.004, .085, .026)); b.tube([M @ Vector((0, .010, .022)), M @ Vector((-.004, .050, .024)), q], .0016, 'interior', segs=5).pal(EP['green']); n = Vector((0, -.80, .60)); L = T(q) @ align_z(n); [slab(b, L @ RZ(k * TAU / 8), [(.005, -.0035), (.017, -.0045), (.021, 0), (.017, .0045), (.005, .0035)], 0, .0012, 'interior', EP['chalk'], bevel=.0004) for k in range(8)]; b.lathe([(.0062, 0), (.0050, .0035), (.0003, .0045)], L, 'interior', segs=12).pal(EP['note']); b.done(sharp=40)
    C_.rest(mark='three', holes=2, spokes=(20, 160, 270))
