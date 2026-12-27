"""What every car with a smooth skin gets in the same way (in Blender): the things its design bolts on, wheels with gravel tyres, stickers that lie on the skin, the lining of the cabin."""
import numpy as np
from mathutils import Matrix
from builder import *
from kit import *
import parts_wheel as PW, skin as K, design as D, body, layout
ORIENT.update(fan=None, key=None, canopy=None, wobble=None, turbo=None)
NODE_ORIGIN = {}                                                             # where a node turns; parts.py and interior.py of the car add theirs


def raw(b, m, mat, colour=None):
    """a solid made of plain arrays (points, triangles)"""
    P, Q = np.asarray(m[0], float), np.asarray(m[1])
    def fn():
        v = [b.bm.verts.new(p) for p in P.tolist()]
        for t in Q.tolist():
            if len({*t}) == 3 and not b.bm.faces.get([v[i] for i in t]): b.bm.faces.new([v[i] for i in t])
        for q in v:
            if not q.link_faces: b.bm.verts.remove(q)
    plain = dict(first=1, second=2, third=3, accent=3).get(mat); b._run(fn, 'paint' if plain else mat)
    if plain: return b.pal(layout.explicit(layout.SW[plain]))                            # painted, all in one of the three colours of the car
    return b.pal(dict(metal_bright=MP, interior=IP)[mat][colour]) if colour and mat in ('metal_bright', 'interior') else b      # the third word is for the clay only, where a material has just one colour


def bolted(sharp=38):
    """D.bits(): 'node/material/colour' -> solids. A '?' in the name of the node becomes R or L, whichever side a thing is on"""
    N = {}
    for key, ms in D.bits().items():
        node, mat, *colour = key.split('/')
        if node == 'wheel': continue
        for P, Q, _ in ms:
            side = P[Q].mean(1)[:, 0] > 0
            for tag, k in (('R', side), ('L', ~side)) if '?' in node else (('', side | True),):
                if k.any(): N.setdefault(node.replace('?', tag), []).append(((P, Q[k]), mat, *colour))
    for node, ms in N.items():
        b = MB(node)
        for m in ms:
            raw(b, *m)
            if node == 'spoiler' and m[1] != 'paint': b.orient_last(lambda c: Vector((0, -.3, -1)))      # its underside is an open sheet: it looks down, and back when it stands up
        b.done(sharp=sharp)


def wheels():
    """rim and spokes from the design, tyre, disc and caliper as on the other cars; axle outwards"""
    kinds = [K.wheel(D.XW, 0, D.RT, D.TW, s)[1] for s in (D.RIMS[0], D.RIMS[-1])]
    for tag, (sx, sy) in PW.WHEELS.items():
        c = Vector((sx * D.XW, sy * D.YW, D.ZW)); NODE_ORIGIN['wheel_' + tag] = NODE_ORIGIN['caliper_' + tag] = c; M = T(c) @ (Z2X if sx > 0 else RZ(math.pi) @ Z2X) @ RZ(PW.TURN[tag]); b = MB('wheel_' + tag); PW.tyre(b, M); rd = .156 if sy > 0 else .142
        for m, (P, Q, _) in kinds[0 if sy > 0 else 1]: raw(b, (P * (sx, 1, 1) + (0, sy * D.YW, D.ZW - D.RT), Q if sx > 0 else Q[:, ::-1]), *('caliper' if sx > 0 else 'cage',) if m == 'nut' else m.split('/'))
        PW.disc(b, M, rd); b.done(sharp=35); PW.caliper(tag, sx, sy, c, rd)


def sticker(b, at, look, wide, high, rect, mat='plate', up=(0, 0, 1), lift=.0022, nx=9, ny=4):
    """a sign that follows the skin. at: its middle; look: the way out of the car there; rect: its place in the picture"""
    z = Vector(look).normalized(); y = Vector(up); y = (y - z * y.dot(z)).normalized(); x = y.cross(z); tree = body.MASTER['low'][0]; R = []
    for j in range(ny):
        R.append([])
        for i in range(nx): p = Vector(at) + x * wide * (i / (nx - 1) - .5) + y * high * (j / (ny - 1) - .5); q, n, _, _ = tree.ray_cast(p + z * .25, -z, .6); R[-1].append((q if q is not None else p) + z * lift)
    u0, v0, u1, v1 = rect
    def fn():
        v = [[b.bm.verts.new(p) for p in r] for r in R]
        for j in range(ny - 1):
            for i in range(nx - 1):
                f = b.bm.faces.new([v[j][i], v[j][i + 1], v[j + 1][i + 1], v[j + 1][i]])
                for lp, (a, c) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))): lp[b.uv].uv = (u0 + (u1 - u0) * a / (nx - 1), v0 + (v1 - v0) * c / (ny - 1))
    b._run(fn, mat); b.orient_last(lambda c: z); return b


def lining(b, inside, window, uv, deep=.014, keep=.16, F=None, side=0):
    """the inner side of the skin where inside(x, y, z) is true and no window is; x is always positive there. F: another skin than that of the car; side: only on the right (1) or the left (-1), for a door that takes it along"""
    F = F or D.F; P, T_ = K.net(F, *D.BOX, .014); k = inside(*P[T_].mean(1).T); P, T_, _, out = K.cut(P, T_[k], np.zeros(k.sum(), int), lambda q: .005 - window(*q.T), F); P, T_, _ = body.compact(P, T_[out]); n = K.grad(F, P); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); n[np.abs(P[:, 0]) < 1e-6, 0] = 0; P = np.concatenate([P, P * (-1, 1, 1)]); n = np.concatenate([n, n * (-1, 1, 1)]); T_ = np.concatenate([T_, T_[:, ::-1] + len(P) // 2])
    _, first, inv = np.unique(np.round(P, 6) + 0.0, axis=0, return_index=True, return_inverse=True); P, n, T_ = P[first], n[first], inv.ravel()[T_]
    if side: P, T_, used = body.compact(P, T_[P[T_].mean(1)[:, 0] * side > 0]); n = n[used]
    me = body.mesh('tmp', P - n * deep, T_[:, ::-1], -n, 'interior'); from common import decimated; me = decimated(me, keep)
    b.bm.from_mesh(me); b.adopt(); i = b.mi('interior')
    for f in b.last: f.material_index = i; f.smooth = True; f[b.fixed] = 1
    return b.pal(uv)
