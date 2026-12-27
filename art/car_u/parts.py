"""What the Biscuit wears: everything its clay bolts on, wheels, wipers, and what car.json says about it."""
from rxparts import *
INFO = {'head': [(s * .478, 1.50, .636) for s in (-1, 1)], 'drive': [], 'exhaust': [(-.16, -1.565, .205)], 'brake_lamp': [(s * .530, -1.48, .700) for s in (-1, 1)]}
MORE = {}


def build_all():
    bolted(); wheels(); flap_pivots(); wiper('R', (.360, .865), (-.020, .905), .385); wiper('L', (-.060, .868), (-.430, .900), .375)
    NODE_ORIGIN.update(mirror_R=(.635, .520, .850), mirror_L=(-.635, .520, .850), bumper_F=(0, 1.40, .40), bumper_R=(0, -1.45, .25), door_FR=(.66, .66, .55), door_FL=(-.66, .66, .55), bonnet=(0, .74, .84), bootlid=(0, -1.48, .42))
