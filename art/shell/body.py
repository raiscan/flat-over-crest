"""From the smooth skin of skin.py to the panels of the game (in Blender): one piece for every panel between two shut lines, fewer triangles where nothing bends, the true normals of the skin, folded edges.
A car's design.py says what belongs where: PANELS(label, middle, low, high) -> (node, material, options) or None. The rest of the build is that of ../car_p; see build.py there."""
import bpy, sys
import numpy as np
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
from mathutils import Vector
import design as D, skin as K, common, layout

SAY = sys.argv
PARTS, MASTER = {}, {}                                                        # node name -> meshes; the skin to stick things on: (tree, points, normals, triangles)
def add_part(node, me): PARTS.setdefault(node, []).append(me)
def assemble(node, origin=(0, 0, 0)): return common.join_parts(PARTS, node, origin)


def pieces(T, n):
    """one number per triangle: the same for all that hang together"""
    lab = np.arange(n)
    while True:
        old = lab.copy(); np.minimum.at(lab, T.ravel(), np.repeat(lab[T].min(1), 3)); lab = lab[lab]
        if (lab == old).all(): return np.unique(lab[T[:, 0]], return_inverse=True)[1]


def plain(P, T):
    """where the skin touches itself, more than two triangles share an edge: one of them gets corners of its own, for such edges bring Blender down"""
    while True:
        E = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1); _, inv, n = np.unique(E, axis=0, return_inverse=True, return_counts=True); bad = np.flatnonzero((n[inv.ravel()] > 2).reshape(3, -1).any(0))
        if not len(bad): return P, T
        k = bad[-1]; T = T.copy(); P = np.concatenate([P, P[T[k]]]); T[k] = np.arange(len(P) - 3, len(P))


def compact(P, T): used, inv = np.unique(T, return_inverse=True); return P[used], inv.reshape(-1, 3), used
def rim(T):
    """the open edges, in the direction of their triangles"""
    E = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); _, inv, n = np.unique(np.sort(E, 1), axis=0, return_inverse=True, return_counts=True); return E[n[inv.ravel()] == 1]


def normals(P):
    n = K.grad(D.F, P); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); n[np.abs(P[:, 0]) < 1e-6, 0] = 0; return n


LOOSE = getattr(D, 'FREE_EDGES', False)                                       # cut edges are simplified as well: for bodies with many long shut lines, where they would else use up all triangles
def thin(P, T, ratio):
    """fewer triangles where the skin hardly bends. Open edges stay as they were cut (or nearly so, see LOOSE); all other points go back onto the skin"""
    edge = np.zeros(len(P), bool); edge[rim(T)] = True; free = np.flatnonzero(~edge)
    if ratio > .99 or len(free) < 30: return P, T
    me = bpy.data.meshes.new('thin'); me.from_pydata(P.tolist(), [], T.tolist()); ob = bpy.data.objects.new('thin', me); bpy.context.scene.collection.objects.link(ob); ob.vertex_groups.new(name='free').add(free.tolist(), 1.0, 'REPLACE')
    md = ob.modifiers.new('d', 'DECIMATE'); md.ratio = ratio; md.use_collapse_triangulate = True; md.vertex_group = '' if LOOSE else 'free'; m2 = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); m2.calc_loop_triangles()
    Q = np.zeros(len(m2.vertices) * 3); m2.vertices.foreach_get('co', Q); Q = Q.reshape(-1, 3); t = np.zeros(len(m2.loop_triangles) * 3, int); m2.loop_triangles.foreach_get('vertices', t); t = t.reshape(-1, 3); bpy.data.objects.remove(ob); Q, t, _ = compact(Q, t)
    edge = np.zeros(len(Q), bool); edge[rim(t)] = True; k = ~edge; back = K.settle(D.F, Q[k], 3, np.abs(Q[k, 0]) < 1e-6)
    if LOOSE: back = np.where(np.linalg.norm(back - Q[k], axis=1, keepdims=True) < .008, back, Q[k])      # farther away lies the other side of a thin lip
    Q[k] = back; return Q, t


def fold(P, T, N, depth, E):
    """rolls the open edges E of a panel inwards: two rows of points more, which take their paint from the edge they hang from"""
    a, b = E.T; n = N[a] + N[b]; w = np.cross(n, P[b] - P[a]); w /= np.maximum(np.linalg.norm(w, axis=1, keepdims=True), 1e-9); I = np.zeros_like(P); np.add.at(I, a, w); np.add.at(I, b, w); v = np.unique(E); d = I[v] / np.maximum(np.linalg.norm(I[v], axis=1, keepdims=True), 1e-9)      # d: into the panel
    at = np.full(len(P), -1); at[v] = np.arange(len(v)); m, k = len(P), len(v); A, B = at[a], at[b]; down = N[v]
    def even(q, times):                                                      # along the edge: at a cut the normals jump, and the lip would come out ragged, which one sees from the seat
        c = np.maximum(np.bincount(A, minlength=k) + np.bincount(B, minlength=k), 1)[:, None]
        for _ in range(times): s = np.zeros_like(q); np.add.at(s, A, q[B]); np.add.at(s, B, q[A]); q = q * .5 + s / c * .5
        return q
    if LOOSE: down = even(down, 10); down = down / np.maximum(np.linalg.norm(down, axis=1, keepdims=True), 1e-9)
    p1 = P[v] - N[v] * .0018 - d * .0010; p2 = p1 - down * depth; p2 = even(p2, 3) if LOOSE else p2
    Q = np.concatenate([T, np.stack([b, a, m + A], 1), np.stack([b, m + A, m + B], 1), np.stack([m + B, m + A, m + k + A], 1), np.stack([m + B, m + k + A, m + k + B], 1)]); u = lambda q: q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-9)
    anc = np.concatenate([np.zeros_like(P), P[v] + d * .005, P[v] + d * .005]); ancn = np.concatenate([np.zeros_like(P), N[v], N[v]]); return np.concatenate([P, p1, p2]), Q, np.concatenate([N, u(N[v] * .5 - d * .85), -d]), anc, ancn


def mesh(name, P, T, N, mat, anc=None, ancn=None):
    me = bpy.data.meshes.new(name); me.from_pydata(np.asarray(P, float).tolist(), [], np.asarray(T).tolist()); me.validate(clean_customdata=False); me.materials.append(common.get_mat(mat))
    for k, v in (('cn', N), ('anc', anc), ('ancn', ancn)):
        if v is not None: me.attributes.new(k, 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', np.asarray(v, np.float32).ravel())
    return me


def master(P, T, N): MASTER['low'] = MASTER['gh'] = (BVHTree.FromPolygons(P.tolist(), T.tolist()), [Vector(p) for p in P.tolist()], [Vector(n) for n in N.tolist()], T.tolist())


def build_body():
    """options of a panel: thin (share of its triangles that stay) or tris (how many stay) or all (how many stay of everything with this label), fold (depth of its rolled edge, 0: none), sink (how deep below the skin it lies), plain (1, 2, 3: all of it in the first, second or third colour of the car), uv (its place in the picture)"""
    S = D.body(D.CELL); P, T = K.net(D.F, *D.BOX, .020); P = np.concatenate([P, P * (-1, 1, 1)]); T = np.concatenate([T, T[:, ::-1] + len(P) // 2]); master(P, T, normals(P)); count = {}
    layout.SIGHT[0] = lambda at, way: MASTER['low'][0].ray_cast(Vector(at) + Vector(way) * .04, Vector(way), 4)[0] is not None; key = lambda Q: [tuple(q) for q in np.round(Q, 5).tolist()]; p, t = S['dark'][:2]; soft = set(key(p[np.unique(rim(t))])); hollow = KDTree(len(soft)); [hollow.insert(q, i) for i, q in enumerate(soft)]; hollow.balance()      # where paint goes over into a dark hollow the skin runs on: no edge to fold there
    sewn = {n: set(key(S[n][0][np.unique(rim(S[n][1]))])) for q in getattr(D, 'SEWN', ()) for n in q if n in S}; sewn = {n: set().union(*[sewn[a] & sewn[b] for a, b in D.SEWN if n in (a, b) and a in S and b in S]) for n in sewn}      # nor where only the paint parts two pieces
    for name, (P, T, _) in S.items():
        _, first, inv = np.unique(np.round(P, 6) + 0.0, axis=0, return_index=True, return_inverse=True); P, T = plain(P[first], inv.ravel()[T]); lab = pieces(T, len(P))      # both halves are one along the middle
        for i in range(lab.max() + 1):
            p, t, _ = compact(P, T[lab == i]); got = D.PANELS(name, p.mean(0), p.min(0), p.max(0)) if len(t) > 11 else None
            if '--pieces' in SAY: print('piece %-8s %6d  %s .. %s  %s' % (name, len(t), p.min(0).round(2), p.max(0).round(2), got))
            if not got: continue
            node, mat, o = got; p, t = thin(p, t, min(1, o['tris'] / len(t)) if 'tris' in o else min(1, o['all'] / len(T)) if 'all' in o else o.get('thin', .25)); n = normals(p); E = rim(t); k = np.array([hollow.find(q)[2] < .0055 for q in p.tolist()]) if LOOSE else np.array([q in soft for q in key(p)]); E = E[~(k[E[:, 0]] & k[E[:, 1]])]
            if name in sewn: k = np.array([q in sewn[name] for q in key(p)]); E = E[~(k[E[:, 0]] & k[E[:, 1]])]
            p = p - n * o.get('sink', 0); a = [None, None]
            if len(E) and o.get('fold', .012): p, t, n, *a = fold(p, t, n, o.get('fold', .012), E)
            me = mesh(name, p, t, n, mat, *a)
            if o.get('plain'): me.uv_layers.new(name='UVMap').data.foreach_set('uv', [*layout.explicit(layout.SW[o['plain']])] * len(me.loops))
            if o.get('uv'): me.uv_layers.new(name='UVMap').data.foreach_set('uv', [*o['uv']] * len(me.loops))      # one plain colour of the picture of its material
            add_part(node, me); count[node + ' ' + mat] = count.get(node + ' ' + mat, 0) + len(t)
    print('skin', sum(count.values()), count, flush=True)


def solids(most=590):
    """the simple closed shape for shadows and reflections: the body without its hollows, from D.PROXY"""
    whole = lambda F: (np.unique(np.sort(np.concatenate([F[:, q] for q in ([0, 1], [1, 2], [2, 0])]), 1), axis=0, return_counts=True)[1] == 2).all()
    for h in (.085, .078, .092, .070, .100, .064):                           # where two surfaces come close the net may touch itself: then a slightly finer or coarser one
        P, T = K.net(D.PROXY, *getattr(D, 'PROXY_BOX', D.BOX), h); P = np.concatenate([P, P * (-1, 1, 1)]); T = np.concatenate([T, T[:, ::-1] + len(P) // 2]); _, first, inv = np.unique(np.round(P, 6) + 0.0, axis=0, return_index=True, return_inverse=True); P, T = P[first], inv.ravel()[T]
        if whole(T): break
    for k in range(24):                                                      # collapsing may tear a hole or fold two faces together: then a little less of it
        me = bpy.data.meshes.new('px'); me.from_pydata(P.tolist(), [], T.tolist()); ob = bpy.data.objects.new('px', me); bpy.context.scene.collection.objects.link(ob); md = ob.modifiers.new('d', 'DECIMATE'); md.ratio = (most - 9 * k) / len(T); md.use_collapse_triangulate = True; m = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); m.calc_loop_triangles()
        V = [tuple(v.co) for v in m.vertices]; F = [tuple(t.vertices) for t in m.loop_triangles]; bpy.data.objects.remove(ob)
        if whole(np.array(F)): return V, F
    raise SystemExit('no closed shape for the shadow')
