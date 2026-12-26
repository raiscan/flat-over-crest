"""Body: master surfaces -> labelled panels -> finished parts with shut lines. Parts are (mesh, node). All outlines come from design.py."""
import bpy, bmesh, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from mathutils import Vector, Matrix
from mathutils.kdtree import KDTree
import design as D
from common import *

PARTS = {}      # node name -> list of mesh datablocks (each with materials + 'cn' vertex attribute)
fl = float


def add_part(node, me):
    PARTS.setdefault(node, []).append(me)


def make_masters():
    v, q = build_shell(D.low_wall, D.T_low, D.low_wall(np.ones(len(D.C0))), D.N0, D.low_fillet_r(), D.LI1, D.LI2,
                       Nfil=5, Nband=3, d_in=D.D_IN, wdist=D.low_rows)
    low = mesh_from('M_low', v, q, mirror=True)
    ensure_outward(low)
    sculpt(low)
    v, q = build_shell(D.gh_wall, D.T_roof, D.GR3, D.GRN, D.GH_R, D.GI1, D.GI2, Nw=12, Nfil=5, Nband=2, d_in=0.085)
    gh = mesh_from('M_gh', v, q, mirror=True)
    ensure_outward(gh)
    return low, gh


def sculpt(ob):
    """Folds of the bonnet and the band and hollow of the arches: cut the mesh along every change first, then move it."""
    bm = bmesh.new(); bm.from_mesh(ob.data)
    top = lambda c: 0.86 < c.y < 1.985 and abs(c.x) < 0.66 and c.z > 0.60
    for k in (1.0, 0.6, 0.3, 0.0, -0.3, -0.6, -1.0):
        cut_iso(bm, lambda c, k=k: abs(c.x) - fl(D.SW_X(c.y)) - k * D.SW_W, [fa for fa in bm.faces if top(fa.calc_center_median())])
    bm.normal_update()
    for v in bm.verts:
        c = v.co
        if top(c) and c.y < fl(D.front_y(min(abs(c.x), 0.8))) - 0.37 and v.normal.z > 0.6 and abs(abs(c.x) - fl(D.SW_X(c.y))) < 2.2 * D.SW_W:
            t = fl(D.T_low(c.x, c.y))
            if abs(c.z - t) < 0.013: c.z = t
    for yw in (D.YW, -D.YW):
        zone = lambda c: abs(c.x) > 0.52 and abs(c.y - yw) < 0.68 and c.z < 0.99
        for r in D.FLARE_CUTS:
            cut_iso(bm, lambda c, r=r: arch_f(c) - r, [fa for fa in bm.faces if zone(fa.calc_center_median())])
    vs = [v for v in bm.verts if abs(v.co.x) > 0.5 and v.co.z < 0.99]
    A = np.array([tuple(v.co) for v in vs]); dx = D.flare(A[:, 0], A[:, 1], A[:, 2])
    for v, d in zip(vs, dx):
        v.co.x += fl(d) * (1.0 if v.co.x > 0 else -1.0)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges[:], dist=2e-5)
    bm.to_mesh(ob.data); bm.free()
    for p in ob.data.polygons:
        p.use_smooth = True
    ob.data.update()


def arch_f(co):
    return fl(D.arch(co.y, co.z))


def cut_label(bm, lab, f, pred, label, over=None):
    bm.normal_update()
    cut_iso(bm, f, [fa for fa in bm.faces if pred(fa.calc_center_median(), fa.normal)])
    bm.normal_update()
    n = 0
    for fa in bm.faces:
        c = fa.calc_center_median()
        if pred(c, fa.normal) and f(c) < 0 and (over is None or fa[lab] in over):
            fa[lab] = label if not callable(label) else label(c)
            n += 1
    return n


# ---------------- labels ----------------
LN = ['body', 'bumper_F', 'bumper_R', 'bonnet', 'bootlid', 'door_FL', 'door_FR', 'cowl', 'headglass', 'tailglass', 'flap', 'blade', 'hole', 'glass',
      'seal_body', 'seal_FL', 'seal_FR', 'up_FL', 'up_FR', 'up_boot', 'seal_boot']
L = {n: i for i, n in enumerate(LN)}
sF = lambda c: abs(c.x) + max(D.YC_F - c.y, 0.0)
sR = lambda c: abs(c.x) + max(c.y - D.YC_R, 0.0)


def f_bonnet(co):
    x = abs(co.x)
    rear = (fl(D.gb_front(x)) + 0.050) - co.y
    front = (fl(D.z_nose(x)) - co.z) if co.y > 1.70 else -1.0
    return rmax(fl(D.z_bonnet(co.y)) - co.z if x > 0.60 else -1.0, max(rear, front), 0.016)


def f_cowl(co):
    x = abs(co.x)
    return max(x - fl(D.side_x(co.y)) + 0.092, abs(co.y - (fl(D.gb_front(x)) + 0.014)) - 0.036)


def f_boot(co):
    x = abs(co.x)
    return rmax(x - (D.XT - 0.45 * max(0.735 - co.z, 0.0) + (D.XH[0] + 0.020 - D.XT) * fl(sstep(0.715, 0.800, co.z))), D.ZTG - co.z, 0.020)


def f_blade(co):
    """the slice that pops up"""
    x = abs(co.x); return rmax(x - D.BLADE_X, max(co.y - fl(D.blade_y(x, 0)), fl(D.blade_y(x, 1)) - co.y), D.BLADE_R)


_ffd = rpoly_final(D.DOOR, 0.030)
_fhl = rpoly_final(D.HL, D.HL_R); _ftl = rpoly_final(D.TL, D.TL_R)
_fmo = [rpoly_final(m, D.INT_R) for m in D.MOUTHS]
_y, _z, _h = D.FLAP
_ffl = lambda y, z: math.hypot(y - _y, z - _z) - _h

f_head = lambda c: _fhl(sF(c), c.z)
f_tail = lambda c: _ftl(sR(c), c.z)
f_mouth = lambda c: min(f(abs(c.x), c.z) for f in _fmo)
f_pipe = lambda c: math.hypot(abs(c.x) - D.PIPE[0], c.z - D.PIPE[2]) - D.PIPE_HOLE


# greenhouse windows
YBP, HB, ZB, FG, RG = D.YD1, D.HB, D.ZB, D.FG, D.RG
FGX = [(D.a_line(0.5), 0.5), *D.SWEEP, (YBP, D.Z_W(YBP)), (-0.8, D.Z_W(YBP)), (-0.8, 0.5)]
_ffg = rpoly_final(FG, D.FG_R); _frg = rpoly_final(RG, D.RG_R)
_ffgx = rpoly_final(FGX, D.FG_R)
FRAME = 0.024


def f_up_front(co):
    return max(_ffgx(co.y, co.z) - FRAME, (YBP + 0.0015) - co.y)


def f_side_glass(co):
    return min(_ffg(co.y, co.z), _frg(co.y, co.z))


def _screen(co, xs, gb, gr, k, mb, mt, r):
    x = abs(co.x); xp = xs[0] + (xs[1] - xs[0]) * (co.z - D.ZSC[0]) / (D.ZSC[1] - D.ZSC[0])
    zb = fl(D.T_low(x, gb(x))) - 0.012; zt = fl(D.T_roof(x, gr(x)))
    return rmax(x - xp, max(zb + mb - co.z, co.z - (zt - mt)) * k, r)


def f_windscreen(co):
    return _screen(co, D.XS, D.gb_front, D.gr_front, 1.45, 0.018, 0.024, 0.030)


def f_backlight(co):
    return _screen(co, D.XB, D.gb_rear, D.gr_rear, 1.30, 0.034, 0.046, 0.050)


def f_hatch(co):
    return _screen(co, D.XH, D.gb_rear, D.gr_rear, 1.30, -0.10, 0.012, 0.030)


def shift(f, d):
    return lambda co: f(co) - d


def prep(bm, fa_, fb_, la, lb, pred):
    """lay mesh lines through a zone, so that a small rounded opening is cut cleanly there. fa_, fb_: the two coordinates of a point"""
    F = lambda: [fa for fa in bm.faces if pred(fa.calc_center_median())]
    for v in la: cut_iso(bm, lambda c, v=v: fa_(c) - v, F())
    for v in lb: cut_iso(bm, lambda c, v=v: fb_(c) - v, F())


def label_low(bm, lab):
    P = lambda fn: [fa for fa in bm.faces if fn(fa.calc_center_median())]
    cut_iso(bm, arch_f, P(lambda c: abs(c.x) > 0.45 and abs(abs(c.y) - D.YW) < 0.6 and c.z < 0.80))
    bmesh.ops.delete(bm, geom=P(lambda c: abs(c.x) > 0.45 and arch_f(c) < 0), context='FACES')
    # hidden deck under the glasshouse
    foot = [(fl(p[0]), fl(p[1])) for p in D.GB] + [(-fl(p[0]), fl(p[1])) for p in D.GB[::-1]]
    memo = {}
    def under(v):
        if v not in memo: memo[v] = f_foot(v.co) < 1e-4
        return memo[v]
    f_foot = lambda c: sd_poly(c.x, c.y, foot) + 0.018 * fl(sstep(-1.60, -1.42, c.y))      # beside the cabin it runs on below the skin, behind it ends where the glass begins
    cut_iso(bm, f_foot, P(lambda c: c.z > 0.80 and c.y < -1.30 and abs(c.x) < 0.66))
    dele = [fa for fa in bm.faces if fa.normal.z > 0.3 and all(under(v) for v in fa.verts)]
    bmesh.ops.delete(bm, geom=dele, context='FACES')
    # finer mesh where small outlines are cut: lamps, corners of the mouths, of the tailgate and of the blade
    A = np.arange; ax, cz = (lambda c: abs(c.x)), (lambda c: c.z)
    prep(bm, sF, cz, A(0.408, 1.008, 0.012), A(0.574, 0.796, 0.008), lambda c: c.y > 1.45 and abs(f_head(c)) < 0.020)
    prep(bm, sR, cz, A(0.420, 1.124, 0.012), A(0.692, 0.856, 0.008), lambda c: c.y < -1.45 and abs(f_tail(c)) < 0.020)
    prep(bm, ax, cz, list(A(0.246, 0.360, 0.009)) + list(A(0.446, 0.700, 0.012)), list(A(0.306, 0.362, 0.009)) + list(A(0.426, 0.660, 0.009)), lambda c: c.y > 1.7 and 0.23 < abs(c.x) < 0.72 and 0.30 < c.z < 0.67 and abs(f_mouth(c)) < 0.026)
    prep(bm, ax, cz, A(D.XT - 0.026, D.XT + 0.008, 0.0050), A(D.ZTG - 0.006, D.ZTG + 0.028, 0.0050), lambda c: c.y < -1.75 and abs(abs(c.x) - D.XT + 0.012) < 0.026 and abs(c.z - D.ZTG - 0.011) < 0.026)
    prep(bm, ax, cz, (), A(0.708, 0.808, 0.0090), lambda c: c.y < -1.60 and 0.70 < c.z < 0.815 and abs(f_boot(c)) < 0.030)
    for k in (0, 1):                                          # corners of the blade
        yc = fl(D.blade_y(D.BLADE_X, k)) - (0.5 - k) * 0.03
        prep(bm, ax, lambda c: c.y, A(D.BLADE_X - 0.036, D.BLADE_X + 0.008, 0.0055), A(yc - 0.034, yc + 0.034, 0.0055), lambda c: c.z > 0.70 and abs(abs(c.x) - D.BLADE_X + 0.014) < 0.030 and abs(c.y - yc) < 0.036)
    prep(bm, lambda c: c.y, cz, A(_y - _h, _y + _h + 0.001, _h / 4), A(_z - _h, _z + _h + 0.001, _h / 4), lambda c: c.x > 0.6 and abs(math.hypot(c.y - _y, c.z - _z) - _h) < 0.016)
    # panels
    cut_label(bm, lab, lambda c: c.z - fl(D.zf_cut(sF(c))), lambda c, n: c.y > D.YW and c.z < 0.71, L['bumper_F'])
    cut_label(bm, lab, lambda c: c.z - D.ZR_CUT, lambda c, n: c.y < -D.YW and c.z < 0.65, L['bumper_R'])
    cut_label(bm, lab, f_bonnet, lambda c, n: c.y > 0.70 and c.z > 0.62, L['bonnet'], over={L['body']})
    cut_label(bm, lab, f_cowl, lambda c, n: 0.66 < c.y < 1.20 and n.z > 0.5, L['cowl'], over={L['body']})
    cut_label(bm, lab, lambda c: _ffd(c.y, c.z), lambda c, n: abs(c.x) > 0.55 and c.z > 0.22 and -0.58 < c.y < 0.92,
              lambda c: L['door_FR'] if c.x > 0 else L['door_FL'], over={L['body']})
    cut_label(bm, lab, f_boot, lambda c, n: c.y < -1.42 and c.z > 0.605 and abs(c.x) < 0.70, L['bootlid'], over={L['body']})
    cut_label(bm, lab, f_blade, lambda c, n: c.y < -1.42 and c.z > 0.74 and n.z > 0.2 and abs(c.x) < 0.66, L['blade'], over={L['body'], L['bootlid']})
    cut_label(bm, lab, f_head, lambda c, n: c.y > 1.45 and 0.55 < c.z < 0.80, L['headglass'], over={L['body'], L['bonnet'], L['bumper_F']})
    cut_label(bm, lab, f_tail, lambda c, n: c.y < -1.45 and 0.66 < c.z < 0.87 and abs(c.x) > 0.40, L['tailglass'], over={L['body'], L['bootlid'], L['bumper_R']})
    cut_label(bm, lab, f_mouth, lambda c, n: c.y > 1.6 and 0.27 < c.z < 0.66 and abs(c.x) < 0.72, L['hole'], over={L['bumper_F']})
    cut_label(bm, lab, f_pipe, lambda c, n: c.y < -1.75 and 0.34 < abs(c.x) < 0.60 and c.z < 0.38, L['hole'], over={L['bumper_R']})
    cut_label(bm, lab, lambda c: _ffl(c.y, c.z), lambda c, n: c.x > 0.6 and -1.42 < c.y < -1.26 and c.z > 0.80 and n.x > 0.2, L['flap'], over={L['body']})
    bmesh.ops.delete(bm, geom=[fa for fa in bm.faces if fa[lab] == L['hole']], context='FACES')


def fine_corners(bm, pts, step=0.0075, n=4):
    """a few mesh lines round every corner of a side window, so that its rounding is cut cleanly"""
    for y, z in pts:
        F = lambda: [fa for fa in bm.faces for c in (fa.calc_center_median(),) if abs(c.x) > 0.45 and abs(c.y - y) < 0.042 and abs(c.z - z) < 0.042]
        for k in range(-n, n + 1):
            cut_iso(bm, lambda c, v=y + k * step: c.y - v, F()); cut_iso(bm, lambda c, v=z + k * step: c.z - v, F())


def fine_screen(bm, xs, gb, gr, mb, mt, front, step=0.011, n=4, both=(True, False)):
    """the same for the four corners of the windscreen and of the rear window"""
    X = lambda z: xs[0] + (xs[1] - xs[0]) * (z - D.ZSC[0]) / (D.ZSC[1] - D.ZSC[0])
    for low in both:
        xc = xs[0 if low else 1]
        for _ in range(4): zc = fl(D.T_low(xc, gb(xc))) - 0.012 + mb if low else fl(D.T_roof(xc, gr(xc))) - mt; xc = X(zc)
        y0, y1 = fl(gb(xc)), fl(gr(xc)); z0, z1 = fl(D.T_low(xc, y0)), fl(D.T_roof(xc, y1)); yc = y0 + (y1 - y0) * (zc - z0) / (z1 - z0)      # the rear window lies so flat that lines across its slope are needed, not level ones
        F = lambda: [fa for fa in bm.faces for c in (fa.calc_center_median(),) if abs(abs(c.x) - xc) < 0.060 and (c.y > 0.02 and abs(c.z - zc) < 0.048 if front else abs(c.y - yc) < 0.055)]
        for k in range(-n, n + 1):
            cut_iso(bm, lambda c, v=xc + k * step: abs(c.x) - v, F()); cut_iso(bm, (lambda c, v=zc + k * step * .8: c.z - v) if front else (lambda c, v=yc + k * step: c.y - v), F())


def fine_glass(bm):
    fine_corners(bm, [(FG[0][0], FG[0][1] + 0.014), FG[-3], FG[-2]] + [RG[0], RG[1], RG[5]])
    fine_screen(bm, D.XS, D.gb_front, D.gr_front, 0.018, 0.024, True); fine_screen(bm, D.XB, D.gb_rear, D.gr_rear, 0.034, 0.046, False); fine_screen(bm, D.XH, D.gb_rear, D.gr_rear, 0.0, 0.012, False, step=0.0085, n=5, both=(False,))


def label_gh(bm, lab):
    fine_glass(bm)
    side = lambda c, n: abs(c.x) > 0.45 and c.z < 1.300 and -1.40 < c.y < 0.90 and abs(n.x) > 0.20
    cut_label(bm, lab, f_up_front, side, lambda c: L['up_FR'] if c.x > 0 else L['up_FL'])
    SW = 0.0095
    def seal_lab(c):
        if c.y > YBP:
            return L['seal_FR'] if c.x > 0 else L['seal_FL']
        return L['seal_body']
    cut_label(bm, lab, shift(f_side_glass, SW), side, seal_lab)
    cut_label(bm, lab, f_side_glass, side, L['glass'])
    front = lambda c, n: c.y > -0.1 and c.z > 0.78 and n.y > 0.12
    cut_label(bm, lab, shift(f_windscreen, 0.014), front, L['seal_body'], over={L['body']})
    cut_label(bm, lab, f_windscreen, front, L['glass'], over={L['seal_body']})
    rear = lambda c, n: c.y < -0.68 and c.z > 0.8 and n.y < -0.08
    cut_label(bm, lab, f_hatch, rear, L['up_boot'], over={L['body']})
    cut_label(bm, lab, shift(f_backlight, 0.014), rear, L['seal_boot'], over={L['up_boot']})
    cut_label(bm, lab, f_backlight, rear, L['glass'], over={L['seal_boot']})


def inset(bm, inw, gap, reach=0.0085):
    """pull the edge of a panel back for the gap. The skin next to it is squeezed along, less and less up to `reach`, so no triangle folds over the row behind it (seen as dark chips)"""
    P = []
    for e in bm.edges:
        if e.is_boundary and all(v in inw for v in e.verts):
            a, b = e.verts; n = max(1, int(e.calc_length() / 0.002)); P += [(a.co.lerp(b.co, i / n), inw[a].lerp(inw[b], i / n)) for i in range(n + 1)]
    kd = KDTree(len(P))
    for i, (p, _) in enumerate(P): kd.insert(p, i)
    kd.balance(); mv = {v: d * gap for v, d in inw.items()}
    for v in bm.verts:
        if v in inw: continue
        _, i, s = kd.find(v.co)
        if i is not None and s < reach: mv[v] = P[i][1] * gap * (1 - s / reach)
    for v, d in mv.items(): v.co += d


def finish(bm, mb, mat, name, gap=0.0021, flange=True, depth=0.012, offset=0.0, style=None, altmat='trim'):
    """Give a labelled panel its shut-line inset, rolled flange and master normals. Returns a mesh."""
    cn = bm.verts.layers.float_vector.get('cn') or bm.verts.layers.float_vector.new('cn')
    # paint anchors: hidden returns take the livery colour of the visible edge they hang from
    anc = bm.verts.layers.float_vector.get('anc') or bm.verts.layers.float_vector.new('anc')
    ancn = bm.verts.layers.float_vector.get('ancn') or bm.verts.layers.float_vector.new('ancn')
    bm.normal_update()
    orig = bm.verts[:]
    for v in orig:
        n = master_normal(mb, v.co)
        v[cn] = n if n is not None else v.normal
    if gap > 0 or flange:
        inw = boundary_inward(bm)
        bloops = []
        for e in bm.edges:
            if e.is_boundary:
                l = e.link_loops[0]
                bloops.append((l.vert, l.link_loop_next.vert))
        if gap > 0:
            inset(bm, inw, gap)
        if flange:
            n1 = {}; n2 = {}; alt = {}
            for v, d in inw.items():
                n = Vector(v[cn]); dn = d.normalized()
                st = style(v.co) if style else None
                p1 = v.co - n * 0.0022 - dn * 0.0015                          # a tight folded edge
                v1 = bm.verts.new(p1); v1[cn] = (n * 0.5 - dn * 0.85).normalized()
                if st:
                    dep, dv = st
                    p2 = p1 + dv * dep
                    nn = (-dn) - dv * (-dn).dot(dv)
                    alt[v] = True
                else:
                    p2 = p1 - n * depth
                    nn = -dn
                v2 = bm.verts.new(p2); v2[cn] = nn.normalized() if nn.length > 1e-6 else -dn
                ap = v.co + dn * 0.005
                v1[anc] = ap; v1[ancn] = n; v2[anc] = ap; v2[ancn] = n
                n1[v] = v1; n2[v] = v2
            for a, b in bloops:
                if a not in n1 or b not in n1:
                    continue
                f1 = bm.faces.new([b, a, n1[a], n1[b]])
                f2 = bm.faces.new([n1[b], n1[a], n2[a], n2[b]])
                f1.smooth = f2.smooth = True
                if a in alt and b in alt:
                    f2.material_index = 1
    if offset:
        for v in bm.verts:
            n = Vector(v[ancn]); v.co += (n if n.length > 0.5 else Vector(v[cn])) * offset
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    me.materials.append(get_mat(mat)); me.materials.append(get_mat(altmat))
    return me


THIN = dict(body=0.42, bonnet=0.50, bootlid=0.40, bumper_F=0.50, bumper_R=0.55, door_FL=0.70, door_FR=0.70, glass=0.90, headglass=0.36, tailglass=0.36, up_boot=0.50, up_FL=0.60, up_FR=0.60, blade=0.70)


def thin(bm, ratio):
    """fewer triangles where the skin hardly bends; the edge of the panel, the row next to it and the places of the lettering on haunch and tail and the edges that run along the flank and round the arches stay as they were cut. The normals come from the master surface afterwards"""
    edge = {v for e in bm.edges if e.is_boundary for v in e.verts}; keep = edge | {e.other_vert(v) for v in edge for e in v.link_edges}; keep |= {v for v in bm.verts if abs(v.co.x) > 0.62 and -1.56 < v.co.y < -1.10 and 0.755 < v.co.z < 0.875 or abs(v.co.x) < 0.36 and v.co.y < -1.80 and 0.655 < v.co.z < 0.775 or abs(v.co.x) > 0.70 and (0.060 < arch_f(v.co) < 0.165 or min(abs(v.co.z - fl(D.z_c(v.co.y))), abs(v.co.z - fl(D.z_l(v.co.y)))) < 0.0125) or v.co.y > 0.85 and v.co.z > 0.70 and abs(abs(v.co.x) - fl(D.SW_X(v.co.y))) < 0.030}; bm.verts.index_update(); free = [v.index for v in bm.verts if v not in keep]
    if len(free) < 30: return
    skin = BVHTree.FromBMesh(bm); me = bpy.data.meshes.new('thin'); bm.to_mesh(me); ob = bpy.data.objects.new('thin', me); bpy.context.scene.collection.objects.link(ob); ob.vertex_groups.new(name='free').add(free, 1.0, 'REPLACE'); md = ob.modifiers.new('d', 'DECIMATE'); md.ratio = ratio; md.use_collapse_triangulate = True; md.vertex_group = 'free'
    m2 = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(ob); bm.clear(); bm.from_mesh(m2)
    for v in bm.verts: v.co = skin.find_nearest(v.co)[0]                        # back onto the skin: a corner that stands above it would hide what is stuck on there


def split_and_finish(ob, lab_fn, mb, table, style=None):
    """table: label name -> (node, material, kwargs)"""
    bm = bmesh.new(); bm.from_mesh(ob.data)
    lab = bm.faces.layers.int.new('lab')
    lab_fn(bm, lab)
    labels = set(fa[lab] for fa in bm.faces)
    for li in sorted(labels):
        nm = LN[li]
        if nm not in table:
            print('unhandled label', nm); continue
        node, mat, kw = table[nm]
        b2 = bm.copy()
        l2 = b2.faces.layers.int.get('lab')
        bmesh.ops.delete(b2, geom=[fa for fa in b2.faces if fa[l2] != li], context='FACES')
        if nm in THIN: thin(b2, THIN[nm])
        kw = dict(kw)
        if kw.pop('tunnel', False):
            kw['style'] = style
        altnode = kw.pop('altnode', None)
        me = finish(b2, mb, mat, nm, **kw)
        b2.free()
        if altnode:
            for keep, nd in ((0, node), (1, altnode)):
                b3 = bmesh.new(); b3.from_mesh(me)
                bmesh.ops.delete(b3, geom=[fa for fa in b3.faces if fa.material_index != keep], context='FACES')
                m3 = bpy.data.meshes.new(nm + str(keep)); b3.to_mesh(m3); b3.free()
                for m in me.materials:
                    m3.materials.append(m)
                add_part(nd, m3)
                if keep == 0:
                    KEEP[nm] = m3
        else:
            add_part(node, me)
    bm.free()


def nose_style(co):
    """edges that need a deep return: the mouth, the slot, the wheel arches"""
    if co.y > 1.6 and co.z < 0.66 and f_mouth(co) < 0.008:
        return (0.055, Vector((0, -1, 0)))
    if co.y < -1.75 and abs(co.x) > 0.3 and f_pipe(co) < 0.006:
        return (0.045, Vector((0, 1, 0)))
    if abs(co.x) > 0.5 and abs(arch_f(co)) < 0.012 and co.z < 0.76:
        return (0.034, Vector((-1.0 if co.x > 0 else 1.0, 0, 0)))
    return None


MASTER = {}
KEEP = {}


def lamp_style(co):
    return (0.030, Vector((-0.45 if co.x > 0 else 0.45, -0.9 if co.y > 0 else 0.9, 0)))


PANEL = dict()
TUN = dict(tunnel=True)
GLASS = dict(gap=0.0, flange=False, offset=-0.0030)
FLAT = dict(gap=0.0, flange=False)
LENS = dict(gap=0.0012, flange=True, style=lamp_style, altmat='trim')
LOW_TABLE = {
    'body': ('body', 'paint', TUN), 'bonnet': ('bonnet', 'paint', TUN), 'bootlid': ('bootlid', 'paint', PANEL),
    'bumper_F': ('bumper_F', 'paint', TUN), 'bumper_R': ('bumper_R', 'paint', TUN), 'flap': ('body', 'paint', dict(gap=0.0014)),
    'door_FL': ('door_FL', 'paint', PANEL), 'door_FR': ('door_FR', 'paint', PANEL),
    'blade': ('spoiler', 'paint', dict(gap=0.0022, depth=0.0065)),
    'cowl': ('body', 'trim', dict(gap=0.0, flange=False, offset=-0.003)),
    'headglass': ('lamps_glass', 'lamp_glass', dict(LENS, altnode='lamps')), 'tailglass': ('lamps_glass', 'lamp_glass', dict(LENS, altnode='lamps')),
}
GH_TABLE = {
    'body': ('body', 'paint', PANEL), 'glass': ('glass', 'glass', GLASS), 'seal_body': ('body', 'trim', FLAT),
    'seal_FL': ('door_FL', 'trim', FLAT), 'seal_FR': ('door_FR', 'trim', FLAT), 'up_FL': ('door_FL', 'paint', PANEL), 'up_FR': ('door_FR', 'paint', PANEL),
    'up_boot': ('bootlid', 'paint', PANEL), 'seal_boot': ('bootlid', 'trim', FLAT),
}


def build_body():
    low, gh = make_masters()
    MASTER['low'] = master_bvh(low); MASTER['gh'] = master_bvh(gh)
    MASTER['low_ob'] = low; MASTER['gh_ob'] = gh
    split_and_finish(low, label_low, MASTER['low'], LOW_TABLE, nose_style)
    split_and_finish(gh, label_gh, MASTER['gh'], GH_TABLE)
    low.hide_render = True; gh.hide_render = True
    low.hide_viewport = True; gh.hide_viewport = True


def assemble(node, origin=(0, 0, 0)):
    """Join a node's parts into one object with custom normals from 'cn'. origin: point or 4x4 matrix."""
    parts = PARTS.get(node, [])
    bm = bmesh.new()
    bm.verts.layers.float_vector.new('cn')
    bm.verts.layers.float_vector.new('anc'); bm.verts.layers.float_vector.new('ancn')
    bm.loops.layers.uv.new('UVMap')
    mats = []
    for me in parts:
        nf0 = len(bm.faces)
        bm.from_mesh(me)
        bm.faces.ensure_lookup_table()
        remap = {}
        used = set(fa.material_index for fa in bm.faces[nf0:])
        for i, m in enumerate(me.materials):
            if i not in used:
                continue
            if m.name not in mats:
                mats.append(m.name)
            remap[i] = mats.index(m.name)
        for fa in bm.faces[nf0:]:
            fa.material_index = remap.get(fa.material_index, 0)
            fa.smooth = True
    M = origin if isinstance(origin, Matrix) else Matrix.Translation(Vector(origin))
    Mi = M.inverted(); R3 = Mi.to_3x3()
    cnl = bm.verts.layers.float_vector.get('cn')
    al = bm.verts.layers.float_vector.get('anc'); anl = bm.verts.layers.float_vector.get('ancn')
    for v in bm.verts:
        v.co = Mi @ v.co
        v[cnl] = R3 @ Vector(v[cnl])
        if Vector(v[anl]).length > 0.5:
            v[al] = Mi @ Vector(v[al]); v[anl] = R3 @ Vector(v[anl])
    me = bpy.data.meshes.new(node)
    bm.to_mesh(me)
    bm.verts.ensure_lookup_table()
    ns = []
    for v in bm.verts:
        n = Vector(v[cnl])
        ns.append(tuple(n.normalized()) if n.length > 1e-6 else tuple(v.normal))
    bm.free()
    for m in mats:
        me.materials.append(get_mat(m))
    me.normals_split_custom_set_from_vertices(ns)
    ob = bpy.data.objects.new(node, me)
    ob.matrix_world = M
    bpy.context.scene.collection.objects.link(ob)
    return ob
