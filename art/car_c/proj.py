"""Where does a point of the car land in the cockpit picture?  blender -b --python-exit-code 1 --python proj.py"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, design as D
from mathutils import Vector
def cam(eye):                       # game coordinates (x right, y up, z back)
    c = Vector((eye[0], -eye[2], eye[1] + .05)); t = math.radians(3.3)
    f = Vector((0, math.cos(t), -math.sin(t))); u = Vector((0, math.sin(t), math.cos(t)))
    def P(p):
        d = Vector(p) - c; w = d.dot(f)
        if w < .02: return (9999, 9999)
        k = 450 / math.tan(math.radians(30))
        return (round(800 + d.x / w * k), round(450 - d.dot(u) / w * k))
    return P
def screen_edge():
    i0 = D.GA0; out = []
    a, b = D.GB3[i0], D.GR3[i0]
    for t in np.linspace(0, 1, 6):
        q = D.gh_wall(np.full(len(D.GB3), t))[i0]; out.append(Vector((q[0] - .014, q[1], q[2])))
    return out
def side_edge():
    out = []
    for t in np.linspace(0, 1, 6):
        q = D.gh_wall(np.full(len(D.GB3), t))[D.GA1]; out.append(Vector((q[0], q[1] - .035, q[2])))
    return out
if __name__ == '__main__':
    COL = Vector((0, -math.cos(math.radians(22)), math.sin(math.radians(22)))); U = Vector((0, math.sin(math.radians(22)), math.cos(math.radians(22))))
    for eye in ((.36, 1.0, .10), (.36, .97, .0), (.36, .97, -.05), (.35, .98, -.08), (.34, .96, -.05)):
        P = cam(eye); print('EYE', eye)
        print('  screen right', [P(q) for q in screen_edge()])
        print('  side glass front', [P(q) for q in side_edge()])
        print('  header x=-.4,0,.36', [P((x, float(D.gr_front(x)) + .03, float(D.T_roof(x, D.gr_front(x))) - .026)) for x in (-.4, 0, .36, .43)])
        print('  screen foot', [P((x, float(D.gb_front(abs(x))), float(D.T_low(x, D.gb_front(abs(x)))) + .01)) for x in (-.6, -.3, 0, .36, .6)])
        for H in (Vector((.36, .375, .785)), Vector((.36, .42, .77)), Vector((.36, .45, .76))):
            print('  hub', tuple(round(c, 3) for c in H), P(H), 'rim top', P(H + U * .183), 'inner', P(H + U * .152), 'bottom', P(H - U * .183), '3h', P(H + Vector((.168, 0, 0))), '2h', P(H + U * .084 + Vector((.145, 0, 0))))
        for y, z in ((.60, .84), (.58, .80), (.60, .76), (.62, .70)):
            print('  dash', y, z, [P((x, y, z)) for x in (-.36, 0, .28, .44, .7)])
