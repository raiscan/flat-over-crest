"""What the Flatpack wears: everything its clay bolts on, wheels, wipers, its parcels, and what car.json says about it."""
from rxparts import *
INFO = {'head': [(s * .655, 2.140, .678) for s in (-1, 1)], 'drive': [(s * .445, 2.145, .678) for s in (-1, 1)], 'exhaust': [(.500, -2.560, .285)], 'brake_lamp': [(s * .640, -2.470, 1.10) for s in (-1, 1)]}
MORE = {}


def build_all():
    bolted(); wheels(); flap_pivots(); wiper('R', (.420, .975), (-.080, 1.010), .500, .38); wiper('L', (-.130, .972), (-.580, 1.005), .450, .36)
    NODE_ORIGIN.update({'parcel_%d' % (i + 1): at for i, (at, _, _) in enumerate(D.C.PARCELS)})      # each stands on the middle of its foot
    NODE_ORIGIN.update(mirror_R=(.775, .690, .985), mirror_L=(-.775, .690, .985), bumper_F=(0, 2.10, .465), bumper_R=(0, -2.50, .465), door_FR=(.830, .870, .65), door_FL=(-.830, .870, .65), door_RR=(.830, -.150, .65), door_RL=(-.830, -.150, .65), bonnet=(0, 1.050, .92), bootlid=(0, -2.48, .52))
