"""What the Midge wears: everything its design bolts on, wheels, number plates, and what car.json says about it."""
from fit import *
E, R, (FX, FY, FZ, FR) = D.EYE, D.REAR, D.FAN
INFO = {'head': [(s * E[0], 1.62, E[1]) for s in (-1, 1)], 'drive': [(s * (E[0] - .05), 1.64, E[1] - .03) for s in (-1, 1)], 'exhaust': [], 'brake_lamp': [(s * R[0], -1.49, R[1]) for s in (-1, 1)]}
HINGE = (0, -.930, .960)                                                     # the canopy turns about its back edge, and takes the windscreen along
MORE = {'scissor': {'canopy': {'pivot': [HINGE[0], HINGE[2], -HINGE[1]], 'axis': [1, 0, 0], 'angle': D.OPEN, 'carries': ['glass']}}}


def build_all():
    bolted(); wheels()
    NODE_ORIGIN.update(fan_R=(FX, FY, FZ), fan_L=(-FX, FY, FZ), key=(0, -1.6, .470), canopy=HINGE, wing=(0, -1.55, 1.08), mirror_R=(.62, .275, .69), mirror_L=(-.62, .275, .69), bumper_F=(0, 1.6, .2), bumper_R=(0, -1.5, .3))
    b = MB('bumper_R'); M = facing((0, -1.592, .262), -8); slab(b, M, rounded(.300, .066, .006), -.004, .0015, 'trim', None); plate(b, M, .292, .0595, (0, 1 - 430 / 1024, 1, 1 - 215 / 1024), 'plate', z=.0022); b.done(sharp=40)
    b = MB('bumper_F'); sticker(b, (-.235, 1.505, .430), (0, .45, .89), .250, .0525, (0, 1 - 215 / 1024, 1, 1), up=(0, -.89, .45)); b.done(sharp=60)
