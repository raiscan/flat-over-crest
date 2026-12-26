"""What the Gale wears: everything its design bolts on, wheels, number plates, and what car.json says about it."""
from fit import *
FX, FY, FZ, FR = D.FAN
INFO = {'head': [(s * .690, 1.700, .715) for s in (-1, 1)], 'drive': [(s * .735, 1.545, .775) for s in (-1, 1)], 'exhaust': [(s * .055, -2.13, .345) for s in (-1, 1)], 'brake_lamp': [(s * D.GUST[0], -2.05, D.GUST[1]) for s in (-1, 1)]}
A, B = Vector((.500, .800, .800)), Vector((.170, -.120, 1.140))              # the right door turns about a line from the foot of the windscreen to the middle of the roof: up and outwards, like a wing
g = lambda p: [round(float(p[0]), 4), round(float(p[2]), 4), round(float(-p[1]), 4)]
def hinge(s): m = lambda p: Vector((s * p.x, p.y, p.z)); d = (m(B) - m(A)).normalized(); return {'pivot': g(m(A)), 'axis': g(d), 'angle': s * D.OPEN, 'carries': ['mirror_' + ('R' if s > 0 else 'L')]}
MORE = {'scissor': {'door_FL': hinge(-1), 'door_FR': hinge(1)}}


def build_all():
    bolted(); wheels()
    NODE_ORIGIN.update(fan=(FX, FY, FZ), wing=(0, -1.95, 1.15), wobble_sock=(0, -2.040, 1.303), mirror_R=(.545, .660, .870), mirror_L=(-.545, .660, .870), bumper_F=(0, 1.9, .2), bumper_R=(0, -2.0, .3), door_FL=(-.70, .75, .5), door_FR=(.70, .75, .5), bonnet=(0, 1.0, .75))
    b = MB('bumper_R'); M = facing((0, -2.070, .236), 4); slab(b, M, rounded(.300, .066, .006), -.030, .0015, 'trim', None); plate(b, M, .292, .0595, (0, 1 - 430 / 1024, 1, 1 - 215 / 1024), 'plate', z=.0022); b.done(sharp=40)
    b = MB('bonnet'); sticker(b, (-.300, 1.975, .425), (0, .75, .65), .270, .0567, (0, 1 - 215 / 1024, 1, 1), up=(0, -.65, .75)); b.done(sharp=60)
