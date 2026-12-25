"""Mesh helpers for the two vans (from art/car_k) (Blender 5.2, Z up, nose +Y, right +X)."""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from mathutils.interpolate import poly_3d_calc
from maths import *


def mesh_from(name, verts, faces, mirror=False, weld=1e-5):
    bm = bmesh.new()
    vs = [bm.verts.new(v) for v in verts]
    for f in faces:
        try:
            bm.faces.new([vs[i] for i in f])
        except ValueError:
            pass
    if mirror:
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.mirror(bm, geom=geom, axis='X', merge_dist=-1)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=weld)
    # remove degenerate
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    for p in me.polygons:
        p.use_smooth = True
    return ob


def ensure_outward(ob, probe_dir=(1, 0, 0)):
    """Flip all faces if the face whose centre is furthest along probe_dir points the wrong way."""
    me = ob.data
    d = Vector(probe_dir)
    best = max(me.polygons, key=lambda p: p.center.dot(d))
    if best.normal.dot(d) < 0:
        me.flip_normals()
    me.update()


def get_mat(name, color=(0.8, 0.8, 0.8, 1), rough=0.5, metal=0.0, **kw):
    m = bpy.data.materials.get(name)
    if m is None:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        b = m.node_tree.nodes.get('Principled BSDF')
        b.inputs['Base Color'].default_value = color
        b.inputs['Roughness'].default_value = rough
        b.inputs['Metallic'].default_value = metal
        for k2, v in kw.items():
            if k2 in b.inputs:
                b.inputs[k2].default_value = v
    return m


def set_mat(ob, name):
    m = get_mat(name)
    ob.data.materials.clear()
    ob.data.materials.append(m)


def master_bvh(ob):
    """BVH + per-vertex normals of a smooth master surface, for normal transfer."""
    me = ob.data
    vs = [v.co.copy() for v in me.vertices]
    acc = [Vector((0, 0, 0)) for _ in vs]
    for p in me.polygons:
        w = p.normal * p.area
        for i in p.vertices:
            acc[i] += w
    ns = [a.normalized() if a.length > 1e-12 else v.normal.copy() for a, v in zip(acc, me.vertices)]
    polys = [tuple(p.vertices) for p in me.polygons]
    return BVHTree.FromPolygons(vs, polys, all_triangles=False), vs, ns, polys


def master_normal(mb, co, maxd=0.05):
    bvh, vs, ns, polys = mb
    loc, nor, idx, dist = bvh.find_nearest(co, maxd)
    if loc is None:
        return None
    p = polys[idx]
    w = poly_3d_calc([vs[i] for i in p], loc)
    nn = Vector((0, 0, 0))
    for wi, i in zip(w, p):
        nn += ns[i] * wi
    mean = sum((ns[i] for i in p), Vector((0, 0, 0))) / len(p)
    if not nn.dot(mean) > 0.4 * mean.length_squared:     # on a sliver the weights are worthless (none, or reversed): plain mean of its corners
        nn = mean
        if not nn.length > 0.3: return nor
    return nn.normalized()


# ---------- isoline cutting ----------

def cut_iso(bm, f, faces=None, eps=1e-5):
    """Cut the mesh along f(co)=0 (f: Vector -> float, roughly a signed distance in metres).
    Only faces in `faces` (default all) are cut."""
    if faces is None:
        faces = bm.faces[:]
    fset = set(faces)
    edges = set()
    for fa in faces:
        for e in fa.edges:
            edges.add(e)
    val = {}
    def fv(v):
        x = val.get(v)
        if x is None:
            x = f(v.co)
            if abs(x) < eps:
                x = 0.0
            val[v] = x
        return x
    newv = set()
    for e in list(edges):
        a, b = e.verts
        fa_, fb_ = fv(a), fv(b)
        if fa_ * fb_ < 0:
            t = fa_ / (fa_ - fb_)
            if t < 0.02:
                val[a] = 0.0; newv.add(a); continue
            if t > 0.98:
                val[b] = 0.0; newv.add(b); continue
            ne, nv = bmesh.utils.edge_split(e, a, t)
            val[nv] = 0.0
            newv.add(nv)
    for v, x in list(val.items()):
        if x == 0.0:
            newv.add(v)
    # connect across faces
    todo = set()
    for v in newv:
        if not v.is_valid:
            continue
        for fa in v.link_faces:
            todo.add(fa)
    for fa in list(todo):
        if not fa.is_valid:
            continue
        vs = [v for v in fa.verts if v in newv]
        if len(vs) == 2:
            a, b = vs
            # skip if already adjacent
            if any(b in e.verts for e in a.link_edges):
                continue
            try:
                bmesh.utils.face_split(fa, a, b)
            except Exception:
                pass
    # faces with three or more points on the line (the line runs close to a mesh row): split until no face has both signs
    stack = [fa for fa in todo if fa.is_valid]; left = 0
    seen = set(stack)
    for v in newv:
        if v.is_valid:
            for fa in v.link_faces:
                if fa not in seen:
                    seen.add(fa); stack.append(fa)
    guard = 0
    while stack and guard < 200000:
        guard += 1
        fa = stack.pop()
        if not fa.is_valid:
            continue
        ring = list(fa.verts); n = len(ring); sv = [0.0 if v in newv else fv(v) for v in ring]
        if not (min(sv) < -1e-4 and max(sv) > 1e-4):
            continue
        zero = [i for i in range(n) if sv[i] == 0.0]; best = None
        for p, i in enumerate(zero):
            for j in zero[p + 1:]:
                if j - i == 1 or (i == 0 and j == n - 1):
                    continue
                A = [sv[k] for k in range(i, j + 1)]; B = [sv[k % n] for k in range(j, n + i + 1)]
                bad = sum(min(max(0.0, max(c)), max(0.0, -min(c))) for c in (A, B))
                if best is None or bad < best[0]:
                    best = (bad, i, j)
        if best is None:
            left += 1; continue
        try:
            nf, _ = bmesh.utils.face_split(fa, ring[best[1]], ring[best[2]])
            stack += [fa, nf]
        except Exception:
            left += 1
    return newv


def boundary_inward(bm, verts=None):
    """For boundary verts: unit in-surface direction pointing into the panel."""
    res = {}
    for e in bm.edges:
        if not e.is_boundary:
            continue
        fa = e.link_faces[0]
        a, b = e.verts
        ed = (b.co - a.co)
        if ed.length < 1e-9:
            continue
        ed.normalize()
        mid = (a.co + b.co) * 0.5
        d = fa.calc_center_median() - mid
        d = d - ed * d.dot(ed)
        if d.length < 1e-9:
            continue
        d.normalize()
        for v in (a, b):
            res.setdefault(v, []).append(d)
    out = {}
    for v, ds in res.items():
        s = Vector((0, 0, 0))
        for d in ds:
            s += d
        if s.length < 1e-6:
            s = ds[0].copy()
        s.normalize()
        # miter
        c = max(0.35, s.dot(ds[0]))
        out[v] = s / c
    return out


def apply_custom_normals(ob, normals_by_vert):
    me = ob.data
    ns = []
    for v in me.vertices:
        n = normals_by_vert.get(v.index)
        ns.append(n if n is not None else v.normal)
    me.normals_split_custom_set_from_vertices([tuple(n) for n in ns])


def tri_count(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)


def decimated(me, ratio):
    ob = bpy.data.objects.new('tmpdec', me)
    bpy.context.scene.collection.objects.link(ob)
    m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = ratio
    dg = bpy.context.evaluated_depsgraph_get()
    me2 = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    bpy.data.objects.remove(ob)
    return me2
