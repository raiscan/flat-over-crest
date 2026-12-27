"""What the Ladybird wears: everything its clay bolts on, wheels, wipers, and what car.json says about it."""
from rxparts import *
INFO = {'head': [(s * .590, 1.900, .705) for s in (-1, 1)], 'drive': [], 'exhaust': [(s * .092, -2.260, .346) for s in (-1, 1)], 'brake_lamp': [(s * .590, -1.95, .640) for s in (-1, 1)]}
MORE = {}


def build_all():
    bolted(); wheels(); flap_pivots(); wiper('R', (.350, 1.010), (-.010, 1.045), .360, .28); wiper('L', (-.050, 1.008), (-.410, 1.030), .350, .28)
    NODE_ORIGIN.update(mirror_R=(.622, .500, .985), mirror_L=(-.622, .500, .985), bumper_F=(0, 1.80, .30), bumper_R=(0, -2.05, .43), door_FR=(.680, .540, .75), door_FL=(-.680, .540, .75), bonnet=(0, .74, .97), bootlid=(0, -1.500, .935), engine=(0, -1.70, .50))
