"""What the Cabbage wears: everything its clay bolts on, wheels, wipers, and what car.json says about it."""
from rxparts import *
INFO = {'head': [(s * .622, 2.120, .690) for s in (-1, 1)], 'drive': [], 'exhaust': [(.420, -2.350, .270)], 'brake_lamp': [(s * .600, -2.17, .640) for s in (-1, 1)]}
MORE = {}


def build_all():
    bolted(); wheels(); flap_pivots(); wiper('R', (.420, 1.105), (-.020, 1.140), .430, .34); wiper('L', (-.070, 1.100), (-.500, 1.130), .420, .34)
    NODE_ORIGIN.update(mirror_R=(.745, .690, 1.095), mirror_L=(-.745, .690, 1.095), bumper_F=(0, 2.08, .50), bumper_R=(0, -2.33, .40), door_FR=(.780, .800, .70), door_FL=(-.780, .800, .70), door_RR=(.780, -1.320, .70), door_RL=(-.780, -1.320, .70), bonnet=(0, 1.060, 1.07), bootlid=(0, -2.28, .53))      # the back doors hang at their back edge
