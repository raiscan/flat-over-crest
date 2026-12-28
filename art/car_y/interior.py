"""Where one sits in the Cricket: in the open. A seat, a wheel, two dials on a little board, and the wind."""
from rxcabin import *
EYE = Vector((0, -.030, 1.020))
C_ = Cabin(EYE, (0, .300, .765), rim=.150, floor=.170, foot=(.800, .330), dash=(.416, .818), speed=.098, tach=.050, clock=.036)


def build_all():
    b = MB('interior'); C_.seat(b, pipe='two'); C_.pedals(b); C_.levers(b, .260, .100, .560, knob='two', brake=False)
    M = C_.pod(-.049, C_.dz); slab(b, M, rounded(.240, .150, .035), -.030, -.001, 'interior', EP['ink'], bevel=.004); C_.instruments(b); [b.tube([(s * .10, .470, .775), (s * .12, .470, .800)], .009, 'metal_dark', segs=8) for s in (1, -1)]
    C_.button(b, C_.pod(.085, C_.dz + .030) @ T(0, 0, -.002), .011); toggle(b, C_.pod(.085, C_.dz - .018) @ T(0, 0, -.001), s=.75); toggle(b, C_.pod(.085, C_.dz - .050) @ T(0, 0, -.001), s=.75); plate(b, facing((0, .420, .712), 14), .150, .050, D_PLAQUE); C_.bottle(b, (-.300, -.110, .235), .26, .040); b.done(sharp=40)
    C_.rest(mark='two', holes=2, flat=.118); outside()


def outside():
    """whoever calls the corners perches on the engine, the wrong way round: tied to the hoop, one hand on the roof bar for dear life, the notes in the other, knees out like a cricket's, for between them blows the exhaust.
    The head is a node of its own: it sits loosely on its neck and nods at every bump. Made looking ahead and then turned about; so right is left here"""
    turn = T((0, -1.560, 0)) @ RZ(math.pi); at = lambda x, y, z: (x, -1.560 - y, z); hip, head = Vector(at(0, -.770, .825)), Vector(at(0, -.655, 1.372)); NODE_MATRIX.update(crew_codriver=T((0, -.770, .825)), wobble_codriver=T((0, -.630, 1.215)))
    for node, nods in (('crew_codriver', False), ('wobble_codriver', True)):
        b = MB(node); figure(b, 0, hip, Vector(at(0, -.590, 1.170)), head, (at(.375, -.590, 1.385), at(.330, -.780, 1.000)), (at(.215, -.385, 1.418), at(.150, -.985, 1.080)), at(.330, -1.080, .985), at(.365, -1.255, .412), at(.070, -.350, .935), SPAL, False, boot=-1.25)
        b.box((.300, .260, .052), T(at(0, -.770, .720)), 'interior', bevel=.016, seg=2).pal(EP['two'])                                     # a cushion, for the engine is hard and hot
        b.box((.215, .010, .165), T(at(-.045, -1.010, 1.105)) @ RX(-.55), 'interior').pal(IP['paper']); b.box((.219, .006, .169), T(at(-.045, -1.0165, 1.100)) @ RX(-.55), 'interior').pal(EP['scarlet'])      # the notes, in a red cover
        mid = lambda f: f.calc_center_median(); bmesh.ops.delete(b.bm, geom=[f for f in b.bm.faces if (mid(f).z > 1.226 and (mid(f) - head).length < .19 and b.mats[f.material_index] != 'harness') != nods], context='FACES')
        for v in b.bm.verts: v.co = turn @ v.co
        b.done(sharp=50)
