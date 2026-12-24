"""Bare master surfaces of the Saetta Dorata: 'low' (nose, bonnet, wings, sides, tail) and 'gh' (canopy)."""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector
import design as D
from loft import section, grid_faces
from common import *

NT = 150          # rows along the car
NS_TOP = [4, 8, 7, 5]; NF = 3
NS_WALL = [5, 3, 9, 3, 5]
RAD_WALL = [0, 0.010, 0.006, 0.006, 0.010]


def lerp(a, b, t):
    return a + (b - a) * t


def top_grid():
    tau = np.linspace(0, 1, NT)
    V = []
    for k in range(5):
        y = lerp(D.C_YF[k], D.C_YR[k], tau)
        V.append(np.stack([D.C_X[k](y), y, D.C_Z[k](y)], 1))
    V = np.stack(V)
    G, feat = section(V, D.C_CROWN, [0] + D.C_RAD, NS_TOP, NF, flip=1.0)
    G[:, 0, 0] = 0.0
    return G, feat


def wall_side(c4):
    """c4: (N,3) the shoulder edge. Returns (N, M, 3) bottom -> top."""
    N = len(c4); tau = np.linspace(0, 1, N)
    y = [lerp(D.W_YF[k], D.W_YR[k], tau) for k in range(5)]
    z0 = D.W0Z(y[0]); z1 = D.W1Z(y[1]); z4 = D.W4Z(y[4])
    x0 = D.W0X(y[0]); x1 = D.W1X(y[1]); x4 = D.W4X(y[4])

    def build(depth):
        w = []
        w.append(np.stack([x0, y[0], z0], 1))
        w.append(np.stack([x1, y[1], z1], 1))
        d = np.maximum(depth(y[2]), 0.0015)
        z2 = z1 + 0.006 + 0.10 * d; z3 = z4 - 0.006 - 0.22 * d
        f2 = (z2 - z1) / (z4 - z1); f3 = (z3 - z1) / (z4 - z1)
        w.append(np.stack([lerp(x1, x4, f2) - d, y[2], z2], 1))
        w.append(np.stack([lerp(x1, x4, f3) - d * 0.92, y[3], z3], 1))
        w.append(np.stack([x4, y[4], z4], 1))
        w.append(c4)
        G, feat = section(np.stack(w), [0.003, 0.0, 0.006, 0.0, 0.004], RAD_WALL, NS_WALL, NF, flip=-1.0)
        return G, feat
    Ga, feat = build(D.scoop_depth)
    Gb, _ = build(lambda yy: yy * 0.0)
    ye = D.intake_y(Ga[:, :, 2])
    m = (Ga[:, :, 1] > ye - 0.02)[:, :, None]
    return np.where(m, Ga, Gb), feat


def wall_end(edge, front, corner):
    """Front or rear fascia. edge: (Mu,3) nose/tail edge samples centre -> corner. corner: (Mv,3) wall corner column. Returns (Mu, Mv, 3)."""
    Y, Z, XS = (D.F_Y, D.F_Z, D.F_XS) if front else (D.B_Y, D.B_Z, D.B_XS)
    x = edge[:, 0]
    w = [np.stack([x * XS[k], Y[k](x), Z[k](x)], 1) for k in range(5)] + [edge]
    G, feat = section(np.stack(w), [0.0, 0.0, 0.0, 0.0, 0.002], RAD_WALL, NS_WALL, NF, flip=1.0 if front else -1.0)
    # bend the last stretch so that it meets the corner column exactly
    err = corner[None] - G[-1:]
    xc = edge[-1, 0]
    wgt = sstep(xc - 0.16, xc, x)[:, None, None]
    return G + err * wgt, feat


def make_low():
    G, feat = top_grid()
    c4 = G[:, -1]
    S, wf = wall_side(c4)
    F, _ = wall_end(G[0], True, S[0])
    R, _ = wall_end(G[-1], False, S[-1])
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
    add(G, True, 1); add(S, False, 2); add(F, False, 3); add(R, True, 4)
    bmesh.ops.mirror(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], axis='X', merge_dist=-1)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    # rolled edge between the four patches
    es = [e for e in bm.edges if len(e.link_faces) == 2 and e.link_faces[0][reg] != e.link_faces[1][reg]]
    bmesh.ops.bevel(bm, geom=es, offset=0.0085, offset_type='WIDTH', segments=3, profile=0.5, affect='EDGES', clamp_overlap=True)
    bm.normal_update()
    top = max(bm.faces, key=lambda f: f.calc_center_median().z)
    if top.normal.z < 0:
        for f in bm.faces:
            f.normal_flip()
    return to_ob(bm, 'M_low')


FOOT = []


def make_gh():
    tau = np.linspace(0, 1, 130)
    V = []
    for k in range(4):
        y = lerp(D.G_YF[k], D.G_YR[k], tau)
        V.append(np.stack([D.G_X[k](y), y, D.G_Z[k](y)], 1))
    V = np.stack(V)
    ymid = V[1][:, 1]
    # the windscreen is curved across, the roof less so; behind the cabin the deck lies in a shallow trough
    cr1 = 0.040 * sstep(-0.3, 0.9, ymid) + 0.010
    cr1 = cr1 * sstep(-1.0, -0.6, ymid)
    rd = 0.010 + 0.17 * sstep(-0.95, -0.35, ymid)
    G, feat = section(V, [0.004, cr1, 0.014], [0, rd, D.G_RAD_RAIL], [6, 12, 10], NF, flip=1.0)
    G[:, 0, 0] = 0
    FOOT[:] = [tuple(p[:2]) for p in G[0]]
    bm = bmesh.new(); reg = bm.faces.layers.int.new('reg')
    n, m = G.shape[:2]
    vs = [[bm.verts.new(G[i, j]) for j in range(m)] for i in range(n)]
    for i in range(n - 1):
        for j in range(m - 1):
            f = bm.faces.new([vs[i + 1][j], vs[i + 1][j + 1], vs[i][j + 1], vs[i][j]])
            f[reg] = 1 if j < feat[2] else 2; f.smooth = True
    bmesh.ops.mirror(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], axis='X', merge_dist=-1)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    top = max(bm.faces, key=lambda f: f.calc_center_median().z)
    if top.normal.z < 0:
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
