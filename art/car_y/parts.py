"""What the Cricket wears: everything its clay bolts on, wheels, and what car.json says about it."""
from rxparts import *
INFO = {'head': [(s * .185, .200, 1.352) for s in (-1, 1)], 'drive': [], 'exhaust': [(.258, -1.335, .905)], 'brake_lamp': [(s * .300, -.905, .675) for s in (-1, 1)]}
MORE = {}


def build_all():
    bolted(); wheels(); flap_pivots()
    NODE_ORIGIN.update(bumper_F=(0, 1.10, .25), bumper_R=(0, -1.10, .35), door_FR=(.440, .560, .40), door_FL=(-.440, .560, .40), bonnet=(0, .86, .62), wobble_aerial=(.300, -.375, 1.385), engine=(0, -.64, .45))
    b = MB('lamps')                                                          # two round lamps on the cross bar behind
    for s in (1, -1): CK.lamp_round(lambda k, *m: [raw(b, CK.outward(g), *dict(chrome=('metal_bright', 'chrome'), taillamp=('lamp_tail',), lamp_brake=('lamp_brake',))[k.split('/')[1]]) for g in m], (s * .230, -.925, .660), (0, -1, .05), .034, both=False, lens='taillamp', real=True, bezel=.007)
    b.done(sharp=40)
