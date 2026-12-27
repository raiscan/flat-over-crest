"""What the Turnip wears: everything its clay bolts on, wheels, wipers, its load, and what car.json says about it."""
from rxparts import *
INFO = {'head': [(s * .490, 1.560, .710) for s in (-1, 1)], 'drive': [], 'exhaust': [(.730, -.600, .400)], 'brake_lamp': [(s * .600, -1.735, .545) for s in (-1, 1)]}
MORE = {}


def build_all():
    bolted(); wheels(); flap_pivots(); wiper('R', (.330, 1.010), (-.080, 1.050), .440, .34); wiper('L', (-.120, 1.010), (-.480, 1.040), .400, .32)
    n = len(D.C.HEAP); NODE_ORIGIN.update({'turnip_%d' % (n - i): (x, y, z - .55 * r) for i, ((x, y, z), r, _) in enumerate(D.C.HEAP) if i >= n - 10})      # each stands on its lower side
    NODE_ORIGIN.update(mirror_R=(.665, 1.330, .990), mirror_L=(-.665, 1.330, .990), bumper_F=(0, 1.55, .345), bumper_R=(0, -1.665, .5), door_FR=(.690, 1.340, .90), door_FL=(-.690, 1.340, .90), load=(0, -.8, .66))
