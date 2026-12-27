"""What the Moonster wears: everything its clay bolts on, wheels, wipers, and what car.json says about it."""
from rxparts import *
INFO = {'head': [(s * .560, 1.980, 1.690) for s in (-1, 1)], 'drive': [], 'exhaust': D.PIPES, 'brake_lamp': [(s * .560, -2.00, 1.640) for s in (-1, 1)]}
MORE = {}


def build_all():
    bolted(); wheels(); wiper('R', (.330, 2.000), (-.030, 2.035), .360, .28); wiper('L', (-.050, 2.000), (-.400, 2.030), .340, .28)
    NODE_ORIGIN.update(mirror_R=(.600, .440, 2.035), mirror_L=(-.600, .440, 2.035), bumper_F=(0, 1.95, 1.30), bumper_R=(0, -1.95, 1.30), door_FR=(.690, .470, 1.70), door_FL=(-.690, .470, 1.70), engine=(0, .985, 2.0), horns=(0, 1.660, 1.950), wobble_bell=(0, 2.120, 1.290), wobble_tail=(0, -1.950, 1.775))
