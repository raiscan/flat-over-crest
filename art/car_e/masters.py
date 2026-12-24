"""Bare master surfaces of the Brenta Lama: 'low' (nose, lid, wings, sides, tail) and 'gh' (visor, roof, fins)."""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import design as D
from loft import section, grid_faces
from common import *

NT = 210                              # rows along the car
NF = 5
NS_WALL = [5, 3, 9, 3, 6]; NFW = 3
RAD_WALL = [0, 0.012, 0.006, 0.006, 0.010]


def lerp(a, b, t):
    return a + (b - a) * t


def fascia(edge, front):
    """raw front or rear fascia. edge: (Mu,3) nose/tail edge samples centre -> corner. Returns (Mu, Mv, 3) bottom -> top"""
    Y, Z, XS = (D.F_Y, D.F_Z, D.F_XS) if front else (D.B_Y, D.B_Z, D.B_XS)
    x = edge[:, 0]
    w = [np.stack([x * XS[k], Y[k](x), Z[k](x)], 1) for k in range(5)] + [edge]
    return section(np.stack(w), [0.0, 0.0, 0.0, 0.0, 0.002], RAD_WALL, NS_WALL, NFW, flip=1.0 if front else -1.0)[0]


def bend(G, corner, edge):
    """bend the last stretch so that it meets the corner column exactly"""
    err = corner[None] - G[-1:]
    xc = edge[-1, 0]
    return G + err * sstep(xc - 0.16, xc, edge[:, 0])[:, None, None]


def low_grid():
    tau = np.linspace(0, 1, NT); yw = lerp(D.W_YF, D.W_YR, tau); rr = D.R4
    # columns of the lid: close together on the creases, wide apart on the planes. (from, to, share); 0 centre, 1 crease, 2 blister edge, 3 shoulder
    col = [(0, 1, t, -t * D.WC) for t in np.linspace(0, 1, 10)] + [(1, 1, 0, q * D.WC) for q in (-.5, 0, .5)] + [(1, 2, t, lerp(D.WC, -D.W3, t)) for t in np.linspace(0, 1, 7)] + [(2, 2, 0, q * D.W3) for q in (-.5, 0, .5)] + [(2, 3, t, lerp(D.W3, -rr, t)) for t in np.linspace(0, 1, 5)]
    line = [lambda y: 0 * y, D.XC, D.X3, D.X4]; Y = np.repeat(yw[:, None], len(col), 1); n0 = len(col)
    for _ in range(14):
        X = np.stack([lerp(line[a](Y[:, j]), line[b](Y[:, j]), t) + o for j, (a, b, t, o) in enumerate(col)], 1); Y = np.stack([lerp(D.YNOSE(X[0, j]), D.YTAIL(X[-1, j]), tau) for j in range(n0)], 1)
    lid = np.stack([X, Y, D.topz(X, Y)], 2); lid[:, 0, 0] = 0
    y4 = lerp(D.YNOSE(D.X4(D.W_YF)), D.YTAIL(D.X4(D.W_YR)), tau); x4 = D.X4(y4); c4 = np.stack([x4, y4, D.topz(x4, y4)], 1); lean = lambda z: D.LEAN * np.minimum(z - c4[:, 2:], 0) * np.clip(1 - tau / .12, 0, 1)[:, None] ** 2
    zq = c4[:, 2:] - rr; yq = yw[:, None] + lean(zq); B = np.concatenate([D.wallx(yq, zq), yq, zq], 1); A = lid[:, -1]; fil = []
    for j in range(NF + 2):                                               # the shoulder: a tight roll from the lid into the wall
        s = j / (NF + 1); fil.append((1 - s) ** 2 * A + 2 * (1 - s) * s * c4 + s ** 2 * B)
    G = np.concatenate([lid, np.stack(fil[1:], 1)], 1); G[:, 0, 0] = 0
    j4 = n0 - 1 + (NF + 1) // 2; jb = G.shape[1] - 1                      # j4: middle of the rolled shoulder, jb: where the wall begins
    top = G[:, :j4 + 1]; fil = G[:, j4:jb + 1]                            # fil runs downwards
    F, R = fascia(top[0], True), fascia(top[-1], False); M = F.shape[1]; nw = M - fil.shape[1]            # wall columns still to fill
    zb = fil[:, -1, 2]; z0 = D.W0Z(yw)

    def frac(col):                                                        # how the fascia spreads its rows at the corner
        z = col[::-1, 2][fil.shape[1] - 1:]; q = (z[0] - z) / (z[0] - z[-1]); return np.maximum.accumulate(np.clip(q, 0, 1))
    qf, qr, qm = frac(F[-1]), frac(R[-1]), np.linspace(0, 1, nw + 1)
    a = (1 - sstep(0, .10, tau))[:, None]; b = sstep(.90, 1, tau)[:, None]
    q = qf * a + qr * b + qm * (1 - a - b)
    z = zb[:, None] + (z0 - zb)[:, None] * q
    y = yw[:, None] + lean(z); wall = np.stack([D.wallx(y, z), y, z], 2)
    side = np.concatenate([fil, wall[:, 1:]], 1)[:, ::-1]                 # bottom -> top
    return top, side, F, R


def flared(P):
    """push a grid outwards along its normals round the wheels"""
    t0 = np.gradient(P, axis=0); t1 = np.gradient(P, axis=1); n = unit(np.cross(t0, t1))
    n = np.where((n[..., :1] < 0), -n, n); n[..., 1] *= .3; n = unit(n)
    f = D.flare(P[..., 1], P[..., 2])
    k = np.clip(n[..., 0] * 1.6, 0, 1) * np.clip((P[..., 0] - .715) / .035, 0, 1)          # the outer wall only, never the inner face of the blister
    return P + n * (f * k)[..., None]


def make_low():
    top, side, F, R = low_grid()
    nt = top.shape[1]
    H = flared(np.concatenate([top, side[:, ::-1][:, 1:]], 1))
    top, side = H[:, :nt], H[:, nt - 1:][:, ::-1]
    F = bend(F, side[0], top[0]); R = bend(R, side[-1], top[-1])
    bm = bmesh.new()
    reg = bm.faces.layers.int.new('reg')     # 1 top, 2 side, 3 front, 4 rear

    def add(P, flip, tag):
        n, m = P.shape[:2]
        vs = [[bm.verts.new(P[i, j]) for j in range(m)] for i in range(n)]
        for i in range(n - 1):
            for j in range(m - 1):
                q = [vs[i][j], vs[i][j + 1], vs[i + 1][j + 1], vs[i + 1][j]]
                try:
                    f = bm.faces.new(q[::-1] if flip else q)
                except ValueError:
                    continue
                f[reg] = tag; f.smooth = True
    add(top, True, 1); add(side, False, 2); add(F, False, 3); add(R, True, 4)
    bmesh.ops.mirror(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], axis='X', merge_dist=-1)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    es = [e for e in bm.edges if len(e.link_faces) == 2 and e.link_faces[0][reg] != e.link_faces[1][reg] and max(f[reg] for f in e.link_faces) >= 3]
    bmesh.ops.bevel(bm, geom=es, offset=0.0085, offset_type='WIDTH', segments=3, profile=0.5, affect='EDGES', clamp_overlap=True)
    bm.normal_update()
    t = max(bm.faces, key=lambda f: f.calc_center_median().z)
    if t.normal.z < 0:
        for f in bm.faces:
            f.normal_flip()
    return to_ob(bm, 'M_low')


# ------------------------------------------------------------------ visor
FOOT = []            # (x, y) of the foot curve, right half, front centre -> tail
GEN = {}             # the generator on which the front pillar lies


def curves(low_bvh):
    """foot and roof curve, sampled alike: (Nu,3), (Nu,3), i1, i2"""
    A, Bp = np.array(D.G_FOOT, float), np.array(D.G_ROOF, float)
    s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff((A + Bp) / 2, axis=0).T))])
    ss = np.concatenate([-s[1:3][::-1], s])                  # two mirrored points: the curve crosses the middle of the car square
    odd = lambda P: Spline(ss, np.concatenate([[-P[2], -P[1]], P])); even = lambda P: Spline(ss, np.concatenate([[P[2], P[1]], P]))
    fx, fy, rx, ry = odd(A[:, 0]), even(A[:, 1]), odd(Bp[:, 0]), even(Bp[:, 1])
    K = 22; uc = s[3]                                        # front part up to the pillar, then the long side
    u = np.concatenate([np.linspace(0, uc, K + 1)[:-1], np.linspace(uc, s[-1], 121)])
    foot = np.stack([fx(u), fy(u)], 1); roof = np.stack([rx(u), ry(u)], 1); i1 = K; i2 = len(u) - 1
    t = np.linspace(0, 1, K + 1)[1:]                         # across the tail
    foot = np.concatenate([foot, np.stack([foot[-1, 0] * (1 - t), foot[-1, 1] - .012 * np.sin(t * math.pi / 2)], 1)])
    roof = np.concatenate([roof, np.stack([roof[-1, 0] * (1 - t), roof[-1, 1] + 0 * t], 1)])
    z = []
    for x, y in foot:
        p = low_bvh.ray_cast(Vector((x, y, 3)), Vector((0, 0, -1)))[0]; z.append(p.z - .022)
    z = np.convolve(np.pad(np.array(z), 4, 'edge'), np.ones(9) / 9, 'valid')
    foot = np.concatenate([foot, z[:, None]], 1)
    roof = np.concatenate([roof, D.roof_z(roof[:, 0], roof[:, 1])[:, None]], 1)
    roof[:, 2] = np.maximum(roof[:, 2], foot[:, 2] + .006)   # the tail end of the roof must not dive under its foot
    return foot, roof, i1, i2


def make_gh(low):
    bpy.context.view_layer.update()
    bvh = BVHTree.FromObject(low, bpy.context.evaluated_depsgraph_get())
    foot, roof, i1, i2 = curves(bvh); Nu = len(roof)
    T = np.zeros((Nu, 2)); T[1:-1] = roof[2:, :2] - roof[:-2, :2]; T[0] = (1, 0); T[-1] = (-1, 0); T = unit(T); n = np.stack([-T[:, 1], T[:, 0]], 1)
    long = np.linalg.norm(roof - foot, axis=1)
    out3 = np.concatenate([n, np.zeros((Nu, 1))], 1); g = unit(roof - foot); out3 = unit(out3 - g * np.sum(out3 * g, 1, keepdims=True))
    crown = np.minimum(.016 * long / .30, .010)

    def wall(t):
        t = np.broadcast_to(np.asarray(t, float), (Nu,))[:, None]
        return foot + (roof - foot) * t + out3 * crown[:, None] * 4 * t * (1 - t)
    r = np.minimum(np.full(Nu, D.G_RAD), long * .25)
    Nw = 16
    verts, quads = build_shell(wall, D.roof_z, roof, n, r, i1, i2, Nw=Nw, Nfil=5, Nband=4, d_in=.10, k=.6)
    Nrib = Nw + 5 + 1 + 4
    FOOT[:] = [tuple(p[:2]) for p in foot]
    mid = (foot + roof) / 2; ua = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(mid, axis=0), axis=1))])
    ip = i1 + 4; P0, P1 = foot[ip], roof[ip]; tang = foot[ip + 1] - foot[ip - 1]; gd = unit((P1 - P0)[None])[0]; tang = tang - gd * tang.dot(gd)
    GEN['pillar'] = (Vector(P0), Vector(P1), Vector(unit(tang[None])[0]), float(ua[ip]))
    rise = np.maximum((roof - foot)[:, 2] / long, .05); GEN['ua'] = ua; GEN['long'] = long; GEN['low'] = long - .022 / rise - .016
    bm = bmesh.new(); reg = bm.faces.layers.int.new('reg'); la = bm.verts.layers.float.new('ua'); lb = bm.verts.layers.float.new('ub')
    vs = []
    for i, p in enumerate(verts):
        v = bm.verts.new(p); vs.append(v)
        if i < Nu * Nrib:
            iu, k = divmod(i, Nrib); d = float(np.linalg.norm(roof[iu] - p)); v[la] = float(ua[iu]); v[lb] = d if k <= Nw + 2 else -d
        else:
            v[la] = 9.0; v[lb] = -1.0
    nwall = (Nu - 1) * (Nrib - 1)
    for q, f in enumerate(quads):
        try:
            fa = bm.faces.new([vs[k] for k in f])
        except ValueError:
            continue
        fa.smooth = True
        fa[reg] = 1 if q >= nwall or q % (Nrib - 1) >= Nw + 2 or q // (Nrib - 1) >= i2 else 2
    bmesh.ops.mirror(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], axis='X', merge_dist=-1)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    t = max(bm.faces, key=lambda f: f.calc_center_median().z)
    if t.normal.z < 0:
        for f in bm.faces:
            f.normal_flip()
    return to_ob(bm, 'M_gh')


def to_ob(bm, name):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    for p in me.polygons:
        p.use_smooth = True
    print(name, len(me.vertices), 'verts', len(me.polygons), 'faces')
    return ob
