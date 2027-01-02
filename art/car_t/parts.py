"""What the Peregrine wears: everything its design bolts on, wheels, number plate, and what car.json says about it."""
from fit import *
FX, FY, FZ, FR = D.FAN; MX, MY, MZ = D.MOUTH_AT; HY, HZ = D.HINGE
INFO = {'head': [(s * D.SLIT[0], 2.02, D.SLIT[1]) for s in (-1, 1)], 'drive': [(s * D.SLIT[0], 2.0, D.SLIT[1] - .03) for s in (-1, 1)], 'exhaust': [(s * .375, -2.225, .628) for s in (-1, 1)], 'brake_lamp': [(s * D.TAILLAMP[0], -2.21, D.TAILLAMP[1]) for s in (-1, 1)]}
MORE = {'popup': {'node': 'spoiler', 'rise': 0, 'tilt': D.OPEN}, 'scissor': {'canopy': {'pivot': [D.LID[0], D.LID[2], -D.LID[1]], 'axis': [1, 0, 0], 'angle': D.SWING, 'carries': []}}}


def build_all():
    bolted(); wheels()
    NODE_ORIGIN.update(fan=(FX, FY, FZ), turbo_R=(MX, MY - .175, MZ), turbo_L=(-MX, MY - .175, MZ), spoiler=(0, HY - .003, HZ), canopy=D.LID, bumper_F=(0, 2.4, .2))
    b = MB('body'); M = facing((0, -2.105, .118 + .030), -6); slab(b, M, rounded(.300, .062, .006), -.020, .0015, 'trim', None); plate(b, M, .292, .0560, (0, 1 - 430 / 1024, 1, 1 - 215 / 1024), 'plate', z=.0022); b.done(sharp=40)      # below the fan
    b = MB('body'); edge = D.pane(); mid = D.WINDOW[3]; b.grid([[(x * k, mid + (y - mid) * k, D.TOPLINE(abs(x * k), mid + (y - mid) * k) - .004) for x, y in [*edge, edge[0]]] for k in (1, .94, .84, .70, .52, .30, .02)], 'glass').orient_last(lambda c: Vector((0, 0, 1))); b.done(sharp=60)      # the window over the engine
    b = MB('body'); sticker(b, (0, 2.180, .520), (0, .20, .98), .165, .0347, (0, 1 - 215 / 1024, 1, 1), up=(0, -.98, .20)); b.done(sharp=60)
