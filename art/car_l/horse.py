"""A wooden rocking horse that has been loved for sixty years, and the rope that ties it to the tractor.
Everything here is measured from the middle of the horse, 0.40 m above the lowest point of its rockers; it looks forward (+Y)."""
from builder import *
import design as D
from sheet import melt, ell, UP
import kit
HERE = __import__('os').path.dirname(__import__('os').path.abspath(__file__)); H0 = T(D.HORSE)
R_WOOL, R_ROSE, R_RED, R_HELM, R_TAN = px(836, 4, 1020, 380, 0), px(832, 384, 1024, 576, 1), px(836, 580, 1020, 764, 0), px(836, 772, 1020, 892, 0), px(836, 900, 1020, 1020, 0)
BAKED = .8086                                                                # the left part of the picture is painted in 3D by bake()
BR = 1.40                                                                    # radius of the rockers
bow = lambda y: -.40 + BR - math.sqrt(BR * BR - y * y)
EYE_, SMILE = (.4720, .4570), [(.640, .3285), (.612, .3270), (.585, .3300), (.560, .3385), (.5420, .3500), (.5365, .3600)]


def limb(*a): pts, rs = a; return lambda bm: kit.capsule(bm, [V(*p) for p in pts], rs, step=.012, segs=16)


def carved():
    """the body as the turner and the carver left it, one skin"""
    P = [ell((0, .02, .170), (.122, .300, .130), u=32, v=20), ell((0, .260, .160), (.112, .145, .132), u=28, v=18), ell((0, -.235, .185), (.122, .152, .138), u=28, v=18), limb([(0, .235, .235), (0, .320, .350), (0, .392, .462)], [.108, .080, .064]), limb([(0, .200, .275), (0, .300, .405), (0, .355, .500)], [.050, .040, .034]),
         ell((0, .405, .480), (.057, .074, .062)), limb([(0, .415, .482), (0, .500, .420), (0, .582, .360)], [.058, .048, .040]), ell((0, .594, .352), (.0400, .0400, .0350)), limb([(0, .470, .400), (0, .560, .333)], [.040, .0290])]
    for s in (-1, 1):
        P += [ell((s * .020, .447, .433), (.040, .056, .050)), ell((s * .040, EYE_[0], EYE_[1]), (.0150, .0190, .0150)), ell((s * .022, .615, .366), (.0145, .0150, .0130)), limb([(s * .040, .386, .515), (s * .050, .388, .560), (s * .058, .392, .600), (s * .060, .394, .614)], [.0175, .0180, .0110, .0050]),
              limb([(s * .068, .235, .100), (s * .092, .290, -.045), (s * .108, .330, -.135), (s * .118, .362, -.222)], [.068, .043, .0315, .0290]), ell((s * .101, .314, -.095), (.035, .036, .038)), limb([(s * .072, -.225, .120), (s * .098, -.245, -.020), (s * .110, -.335, -.120), (s * .118, -.362, -.222)], [.088, .056, .0350, .0300]), ell((s * .108, -.322, -.100), (.036, .038, .040))]
    return melt(P, .0056, 8200, 4)


def tuft(b, pts, r, seg=6, squash=(1.35, .75)):
    """a lock of wool: thick at the root, thin at the end"""
    n = len(pts); f = R_WOOL; sc = [.75, 1.0, 1.0, .85, .60, .22][:n] if n <= 6 else list(np.interp(np.linspace(0, 1, n), [0, .2, .5, .8, 1], [.75, 1, .95, .65, .15])); pts = [Vector(p) for p in pts]; rings = []; u = None; k0 = (hash_(pts[0].x * 91 + pts[0].y * 57 + pts[0].z * 33)) * .6
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized(); a = u or (V(1, 0, 0) if abs(t.x) < .8 else V(0, 1, 0)); u = (a - t * a.dot(t)).normalized(); w = t.cross(u); rings.append([H0 @ (p + u * math.cos(TAU * j / seg) * r * squash[0] * sc[i] + w * math.sin(TAU * j / seg) * r * squash[1] * sc[i]) for j in range(seg)])
    b.loft(rings, 'horse', uvs=lambda i, j: (f[0] + (f[2] - f[0]) * (k0 + .4 * j / seg), f[3] - (f[3] - f[1]) * i / (n - 1)))


def hash_(x): return (math.sin(x * 12.9898) * 43758.5453) % 1.0


def rect_uv(f, fn): return lambda c: (lambda q: (f[0] + (f[2] - f[0]) * max(0, min(1, q[0])), f[1] + (f[3] - f[1]) * max(0, min(1, q[1]))))(fn(H0.inverted() @ c))


def woodwork():
    """rockers, slats, hooves: painted with the body, so they come back as one mesh with it"""
    b = MB('horse'); n = 26; Y = np.linspace(-.575, .575, n)
    for s in (-1, 1):
        o = [(y, bow(y)) for y in Y] + [(.578, bow(.575) + .020), (.566, bow(.575) + .046), (.540, bow(.54) + .0610)] + [(y, bow(y) + .062) for y in np.linspace(.50, -.50, 22)] + [(-.540, bow(.54) + .0610), (-.566, bow(.575) + .046), (-.578, bow(.575) + .020)]
        A = [[V(s * x, y + (0 if not d else (-.003 if y > 0 else .003) * (abs(y) > .56)), z + d) for (y, z), d in zip(o, dz)] for x, dz in ((.152, [.003] * n + [0] * 3 + [-.003] * 22 + [0] * 3), (.155, [0] * len(o)), (.177, [0] * len(o)), (.180, [.003] * n + [0] * 3 + [-.003] * 22 + [0] * 3))]; b.loft(A, 'horse')
    for y, w in ((-.365, .088), (.365, .088), (-.130, .040), (.130, .040)): b.box((.350, w, .019), T(0, y, bow(y) + .0705) @ RX(math.asin(y / BR)), 'horse', bevel=.003)
    for s in (-1, 1):
        for y in (-.366, .366): b.lathe([(0, .052), (.0310, .052), (.0345, .044), (.0430, .004), (.0420, 0), (0, 0)], T(s * .1190, y, bow(y) + .0795), 'horse', segs=18)
    bm = b.bm; me = bpy.data.meshes.new('wood'); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); return me


def painted():
    """body and woodwork with one set of charts, kept in work/ as long as the shape is the same"""
    import hashlib, inspect, os; key = hashlib.md5(''.join(inspect.getsource(f) for f in (limb, carved, woodwork, charts, islands)).encode() + repr((D.HORSE, BR, BAKED)).encode()).hexdigest()[:12]; f = HERE + '/work/horse-%s.blend' % key
    if os.path.exists(f):
        with bpy.data.libraries.load(f) as (src, dst): dst.meshes = src.meshes
        return dst.meshes[0]
    me = charts(); me.name = 'painted'; os.makedirs(HERE + '/work', exist_ok=True); bpy.data.libraries.write(f, {me}, compress=True); return me


def charts():
    """part 0 = horse, 1 = its head, 2 = rockers and slats"""
    bm = bmesh.new(); bm.from_mesh(carved()); n0 = len(bm.faces); bm.from_mesh(woodwork()); bm.faces.ensure_lookup_table(); pl = bm.faces.layers.int.get('part') or bm.faces.layers.int.new('part'); bm.faces.ensure_lookup_table()
    for i, f in enumerate(bm.faces): c = f.calc_center_median(); f[pl] = 2 if i >= n0 else 1 if c.y > .37 and c.z > .29 else 0; f.smooth = True
    for l in list(bm.loops.layers.uv): bm.loops.layers.uv.remove(l)
    bm.loops.layers.uv.new('UVMap'); me = bpy.data.meshes.new('painted'); bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new('painted', me); bpy.context.scene.collection.objects.link(ob); vl = bpy.context.view_layer; vl.update()
    for o in bpy.context.scene.collection.objects:
        if o is not None: o.select_set(False)
    vl.objects.active = ob; ob.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=rad(68), island_margin=.0, area_weight=.3, correct_aspect=False, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.uv.foreach_get('vector', uv); uv = uv.reshape(-1, 2); part = np.empty(len(me.polygons), np.int32); me.attributes['part'].data.foreach_get('value', part)
    # the charts of the head get more room: scale whole islands that lie mostly on it
    lt = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_total', lt); poly = np.repeat(np.arange(len(lt)), lt); lab = islands(me, uv, poly); w = np.array([1.0, 2.1, .80])
    for i in range(lab.max() + 1): k = lab[poly] == i; pf = part[lab == i]; uv[k] *= w[np.bincount(pf, minlength=3).argmax()]
    me.uv_layers.active.uv.foreach_set('vector', uv.ravel()); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin=.004, margin_method='FRACTION'); bpy.ops.object.mode_set(mode='OBJECT')
    uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.uv.foreach_get('vector', uv); uv = uv.reshape(-1, 2); lo, hi = uv.min(0), uv.max(0); uv = (uv - lo) / (hi - lo).max() * [BAKED - .006, .994] + .003; me.uv_layers.active.uv.foreach_set('vector', uv.astype(np.float32).ravel()); bpy.data.objects.remove(ob); return me


def islands(me, uv, poly):
    """label of the chart every face belongs to"""
    n = len(me.polygons); par = np.arange(n); key = {}
    def root(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    lv = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', lv); q = np.round(uv * 1e5).astype(np.int64)
    for l in range(len(lv)):
        k = (lv[l], q[l, 0], q[l, 1]); p = poly[l]; o = key.setdefault(k, p)
        if o != p: a, c = root(o), root(p); par[max(a, c)] = min(a, c)
    r = np.array([root(i) for i in range(n)]); return np.unique(r, return_inverse=True)[1]


# ------------------------------------------------------------------ saddle, bridle, helmet, rosette, wool
def tack(me):
    b = MB('horse'); vs = [v.co.copy() for v in me.vertices]; tree = kit.BVHTree.FromPolygons(vs, [tuple(p.vertices) for p in me.polygons])
    def on(c, d, lift=.0, far=.5): loc, no, *_ = tree.ray_cast(c + d * far, -d, far + .1); return (loc + no * lift, no) if loc else (c + d * .1, d)
    W = lambda p: H0 @ Vector(p); b.at(0)
    # saddle: red leather over a wooden tree, brass nails all round
    ax = lambda y: V(0, y, .150); ys = np.linspace(-.150, .165, 13); an = np.linspace(-98, 98, 23); S = []
    for y in ys:
        row = []; q = (y + .150) / .315
        for a in an: k = abs(a) / 98; yy = y * 1.0 - (.030 * (k ** 2) if q < .5 else -.0) * (1 - 2 * q if q < .5 else 0) + .020 * k * k; d = V(math.sin(rad(a)), 0, math.cos(rad(a))); p, no = on(ax(yy), d); rise = (.046 * max(0, 1 - q / .22) ** 1.5 + .036 * max(0, (q - .80) / .20) ** 1.3) * max(0, math.cos(rad(a * 1.05))) ** 1.2; row.append(p + no * (.0135 + .006 * math.sin(math.pi * q) * (1 - k)) + V(0, 0, rise))
        S.append(row)
    b.grid([[W(p) for p in r] for r in S], 'horse', uvfn=rect_uv(R_RED, lambda p: ((p.y + .20) / .42, .5 + math.atan2(p.x, p.z - .15) / 4.0))).orient_last(lambda c: W(V(0, 0, 0)) * 0 + (H0.inverted() @ c) - V(0, (H0.inverted() @ c).y, .15)); edge = S[0] + [r[-1] for r in S[1:]] + S[-1][-2::-1] + [r[0] for r in S[-2:0:-1]]
    b.tube([W(p) for p in edge], .0062, 'horse', segs=7, closed=True).uvmap(rect_uv(R_RED, lambda p: (.05 + .9 * (p.y + .20) / .42, .06))); b.at(1); L = smooth([tuple(p) for p in edge + edge[:1]], 74)
    for p in L[:-1]: p = V(*p); n = (p - V(0, p.y, .15)).normalized(); c = p + (V(0, .010, .15) - V(0, p.y * 0, 0) - p) * .06; b.lathe([(.0046, 0), (.0034, .0024), (0, .0030)], H0 @ T(p + n * .0050) @ align_z(n), 'metal_bright:gold', segs=7)
    b.at(0)
    for y0, y1, w in ((.030, .030, .0135),): G = [W(on(V(0, y0, .150), V(math.sin(rad(a)), 0, math.cos(rad(a))), .0030)[0]) for a in np.linspace(96, 264, 17)]; b.tube(G, 1.0, 'horse', segs=6, squash=(.0032, w), up=(0, 1, 0)).uvmap(rect_uv(R_TAN, lambda p: (.5 + p.x * 2, .5 + (p.y - .03) * 8)))
    for s in (-1, 1):                                                        # stirrup leathers and irons
        a, _ = on(V(0, .055, .150), V(s, 0, .12).normalized(), .021); e = V(s * .148, .062, -.010); b.tube([W(p) for p in smooth([a, V(s * .146, .058, .080), e], 7)], 1.0, 'horse', segs=6, squash=(.0028, .0085), up=(0, 1, 0)).uvmap(rect_uv(R_TAN, lambda p: ((p.z + .05) * 4, .5 + (p.y - .055) * 10)))
        b.tube([W(e + V(0, y, z)) for y, z in ((0, .006), (.018, -.012), (.028, -.040), (.028, -.056), (0, -.060), (-.028, -.056), (-.028, -.040), (-.018, -.012))], .0042, 'metal_bright:steel', segs=7, closed=True); b.box((.026, .058, .005), W(e + V(0, 0, -.060)) and T(W(e + V(0, 0, -.060))), 'metal_bright:steel', bevel=.001)
    # bridle: noseband, cheek straps, reins laid over the neck
    ha = lambda t: V(0, .415, .482).lerp(V(0, .582, .360), t); hd = V(0, .167, -.122).normalized(); hu = V(0, .122, .167).normalized(); around = lambda t, a, lift=.0026: on(ha(t), (V(1, 0, 0) * math.sin(rad(a)) + hu * math.cos(rad(a))).normalized(), lift, .10)[0]; tan = rect_uv(R_TAN, lambda p: ((p.y * 3.1) % 1.0, .5 + ((p.z * 7.7) % 1.0 - .5) * .6))
    b.tube([W(around(.66, a)) for a in np.linspace(0, 360, 25)[:-1]], 1.0, 'horse', segs=6, squash=(.0028, .0085), closed=True, up=tuple(hd)).uvmap(tan)
    for s in (-1, 1):
        chk = [around(t, s * (96 - 14 * (1 - t))) for t in np.linspace(.66, -.12, 9)]; b.tube([W(p) for p in chk], 1.0, 'horse', segs=6, squash=(.0070, .0026), up=(s, 0, 0)).uvmap(tan); r = around(.66, s * 100, .0060); b.tube([W(r + V(0, .0135 * math.cos(t), .0135 * math.sin(t))) for t in np.linspace(0, TAU, 15)[:-1]], .0028, 'metal_bright:brass', segs=6, closed=True)
        N = [r + V(0, -.010, -.004), V(s * .100, .470, .330), V(s * .108, .360, .310), V(s * .085, .240, .345), V(s * .022, .172, .352)]; b.tube([W(p) for p in smooth(N, 16)], 1.0, 'horse', segs=6, squash=(.0024, .0058), up=(0, 0, 1)).uvmap(tan)
    # brass ring for the rope
    c = V(*D.RING); cy, _ = on(V(0, .20, .10), V(0, 1, 0)); b.lathe([(.0230, -.002), (.0230, .003), (.0170, .0060), (.0085, .0075), (.0075, .0140), (0, .0145)], H0 @ T(0, cy.y, c.z) @ Z2Y, 'metal_bright:brass', segs=20); b.tube([W(V(0, cy.y + .018 + .0200 * math.cos(t), c.z + .0200 * math.sin(t))) for t in np.linspace(0, TAU, 21)[:-1]], .0046, 'metal_bright:brass', segs=8, closed=True, up=(1, 0, 0))
    b.done(sharp=60); helmet(on); rosette(on); wool(on)
    b = MB('horse'); b.at(1)                                                  # bolts through rockers and slats
    for s in (-1, 1):
        for y in (-.365, .365, -.130, .130): b.lathe([(.0095, 0), (.0085, .0030), (.0040, .0048), (0, .0050)], H0 @ T(s * .1660, y, bow(y) + .0800), 'metal_bright:brass', segs=12)
        for y in (-.47, -.25, 0, .25, .47): b.lathe([(.0080, 0), (.0070, .0022), (0, .0032)], H0 @ T(s * .1800, y, bow(y) + .031) @ (Z2X if s > 0 else RZ(math.pi) @ Z2X), 'metal_bright:brass', segs=10)
    b.done()


def helmet(on):
    """a small open crash helmet, ears through two holes, goggles pushed up"""
    b = MB('horse'); M = T(0, .376, .506) @ RX(-.30); A, B, C = .0790, .0850, .0820; at = lambda az, el, k=1.0: H0 @ M @ V(A * k * math.sin(rad(az)) * math.cos(rad(el)), B * k * math.cos(rad(az)) * math.cos(rad(el)), C * k * math.sin(rad(el))); mid = H0 @ M @ V(0, 0, 0); f = R_HELM; lo = lambda a: 12 - 26 * max(0, math.cos(rad(abs(a) - 125))) ** 2; AZ = np.linspace(-180, 180, 41); F = np.linspace(0, 1, 10)
    hu = lambda c: (lambda q: (f[0] + (f[2] - f[0]) * (.5 + q.x / (2.1 * A)), f[1] + (f[3] - f[1]) * (.5 + math.atan2(q.z / C, q.y / B) / (2.2 * math.pi)) if True else 0))(M.inverted() @ H0.inverted() @ c)
    b.at(0).grid([[at(a, lo(a) + (90 - lo(a)) * q) for a in AZ] for q in F], 'horse', uvfn=lambda c: (lambda q: (f[0] + (f[2] - f[0]) * (.5 + q.x / (2.1 * A)), f[1] + (f[3] - f[1]) * (.5 + q.y / (2.1 * B))))(M.inverted() @ H0.inverted() @ c)).orient_last(lambda c: c - mid)
    b.grid([[at(a, lo(a) + (70 - lo(a)) * q, .94) for a in AZ[::2]] for q in (0, .5, 1)], 'interior:dark').orient_last(lambda c: mid - c); b.tube([at(a, lo(a) - .8, .97) for a in AZ[:-1]], 1.0, 'trim', segs=6, squash=(.0042, .0036), closed=True)
    for s in (-1, 1):
        o = [H0 @ (V(s * .0555, .389, .572) + V(s * .3, 0, 1).normalized().cross(V(0, 1, 0)) * .0205 * math.cos(t) + V(0, .0205 * math.sin(t), 0)) for t in np.linspace(0, TAU, 15)[:-1]]; b.tube(o, .0040, 'trim', segs=6, closed=True)
        n = (M.to_3x3() @ V(s * .30, 1, .62)).normalized(); G = T(at(s * 21, 33, 1.045)) @ align_z(n); b.lathe([(.0245, -.010), (.0245, .005), (.0225, .008), (.0200, .008), (.0195, .005)], G, 'metal_bright:brass', segs=20); b.lathe([(.0198, .0045), (.0100, .0068), (0, .0072)], G, 'visor', segs=18).orient_last(n)
        J = [M @ V(s * A * .96, .004, -.012), V(s * .058, .425, .440), V(s * .036, .452, .385), V(0, .458, .368)]; b.tube([H0 @ Vector(p) for p in smooth(J, 11)], 1.0, 'horse', segs=6, squash=(.0070, .0024), up=(0, .8, .6)).uvmap(rect_uv(R_TAN, lambda p: (p.z * 3 % 1, .4)))
    b.grid([[at(a, 33 - 22 * abs(a / 180) ** .8 + e, 1.018) for a in np.linspace(34, 326, 27) for a in [a if a <= 180 else a - 360]] for e in (4.5, -4.5)], 'interior:black').orient_last(lambda c: c - mid); b.tube([at(-7, 33, 1.10), at(7, 33, 1.10)], .0030, 'metal_bright:brass', segs=6); b.done(sharp=60)


def rosette(on):
    """second prize, and very proud of it"""
    b = MB('horse'); p, n = on(V(0, .24, .185), V(-.52, .85, .02).normalized()); p += n * .006; M = H0 @ T(p) @ align_z(n); up = (M.to_3x3().inverted() @ V(0, 0, 1)); M = M @ RZ(math.atan2(up.y, up.x) - math.pi / 2); f = R_ROSE; Mi = M.inverted(); uv = lambda c: (lambda q: ((f[0] + f[2]) / 2 + q.x / .056 * (f[2] - f[0]) / 2, (f[1] + f[3]) / 2 + q.y / .056 * (f[3] - f[1]) / 2))(Mi @ c); nrm = M.to_3x3() @ V(0, 0, 1); K = 72; b.at(0)
    b.grid([[M @ V(r * math.cos(TAU * k / K), r * math.sin(TAU * k / K), z + a * (1 if k % 2 else -1)) for k in range(K + 1)] for r, z, a in ((.0540, .006, .0034), (.0420, .010, .0030), (.0290, .0110, .0012))], 'horse', uvfn=uv).orient_last(nrm); b.grid([[M @ V(r * math.cos(TAU * k / K), r * math.sin(TAU * k / K), z + a * (1 if k % 2 else -1)) for k in range(K + 1)] for r, z, a in ((.0540, .0045, .0034), (.0290, .0060, .0010))], 'horse', uvfn=uv).orient_last(-nrm)
    b.lathe([(.0305, .0100), (.0305, .0150), (.0290, .0165)], M, 'metal_bright:gold', segs=30); b.grid([[M @ V(r * math.cos(TAU * k / 30), r * math.sin(TAU * k / 30), z) for k in range(31)] for r, z in ((.0292, .0160), (.0150, .0178), (.0002, .0182))], 'horse', uvfn=uv).orient_last(nrm)
    for s, l in ((-1, .098), (1, .112)):
        c = lambda t: V(s * (.010 + .020 * t), -.028 - l * t, .004 + .006 * math.sin(3.4 * t)); R = [[M @ (c(t) + V(x * .0135, 0, 0)) for x in (-1, 0, 1)] for t in np.linspace(0, 1, 6)]; R.append([M @ (c(1.0) + V(x * .0135, -.012 * abs(x), 0)) for x in (-1, 0, 1)]); q = ((f[0] * .5 + f[2] * .5), f[3] - (f[3] - f[1]) * .11); b.grid(R, 'horse').orient_last(nrm).pal(q)
    b.done(sharp=70)


def wool(on):
    b = MB('horse'); rnd = np.random.default_rng(5); b.at(0); crest = smooth([(0, .318, .560), (0, .290, .500), (0, .245, .425), (0, .185, .335), (0, .150, .300)], 30)
    for i in range(58):
        q = (i + .5) / 58; c = V(*crest[int(q * 29)]) + V(0, rnd.uniform(-.006, .006), 0); s = 1 if (i % 5 in (0, 2)) else -1; p, no = on(V(0, .30 + (c.y - .24) * .5, c.z - .06), (c - V(0, .30 + (c.y - .24) * .5, c.z - .06)).normalized()); p = p - no * .006; L = rnd.uniform(.090, .150); o = V(s, 0, 0); fw = V(0, rnd.uniform(-.020, .012), 0); b.tier = 0 if i % 2 else 1
        tuft(b, [p, p + no * .016 + o * .012, p + no * .016 + o * .040 + fw * .4 + V(0, 0, -.014), p + no * .006 + o * .062 + fw * .8 + V(0, -.004, -L * .50), p - no * .004 + o * (.066 + rnd.uniform(-.006, .010)) + fw * 1.4 + V(0, -.004, -L * .85), p + o * .060 + fw * 2 + V(0, .002, -L * 1.12)], rnd.uniform(.0110, .0165), 5)
    root = V(0, -.372, .235)
    for i in range(46):
        a = rnd.uniform(0, TAU); r = math.sqrt(rnd.uniform(0, 1)); x, y = r * math.cos(a), r * math.sin(a); L = rnd.uniform(.30, .40) * (1 - .15 * r); b.tier = 0 if i % 2 else 1
        tuft(b, [root + V(x * .010, .012, y * .010), root + V(x * .016, -.030, .020 + y * .012), root + V(x * .028, -.066 + y * .012, -.004), root + V(x * .044, -.090 + y * .028, -L * .30), root + V(x * .052, -.094 + y * .036, -L * .65), root + V(x * .040 + rnd.uniform(-.008, .008), -.074 + y * .030, -L)], rnd.uniform(.0110, .0160), 5)
    for x in (-.020, -.007, .008, .021): tuft(b, [V(x, .452, .508), V(x * 1.1, .468, .510), V(x * 1.35 + .003, .481, .498), V(x * 1.7, .488, .482 + abs(x) * .3)], .0048)
    b.at(0).tube([H0 @ (root + V(0, -.026, .018) + V(.021 * math.cos(t), .010 * math.sin(t) * .4, .021 * math.sin(t))) for t in np.linspace(0, TAU, 13)[:-1]], .0050, 'horse', segs=6, closed=True).uvmap(lambda c: ((R_RED[0] + R_RED[2]) / 2, (R_RED[1] + R_RED[3]) / 2)); b.done(sharp=70)


# ------------------------------------------------------------------ the picture
def noise(p, f, seed=0):
    q = p * f + seed * 17.3 + 100.0; i = np.floor(q).astype(np.int64); u = q - i; u = u * u * (3 - 2 * u); out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                n = (i[:, 0] + dx) * 73856093 ^ (i[:, 1] + dy) * 19349663 ^ (i[:, 2] + dz) * 83492791 ^ (seed * 7919 + 13); n = (n ^ (n >> 13)) * 1274126177 & 0x7fffffff; w = (u[:, 0] if dx else 1 - u[:, 0]) * (u[:, 1] if dy else 1 - u[:, 1]) * (u[:, 2] if dz else 1 - u[:, 2]); out = out + w * ((n % 65536) / 65535.0)
    return out


def points(me, n):
    """for every pixel of the picture the place on the horse, the way it faces, and the part it belongs to"""
    me.calc_loop_triangles(); nt = len(me.loop_triangles); lv = np.empty(nt * 3, np.int32); me.loop_triangles.foreach_get('vertices', lv); ll = np.empty(nt * 3, np.int32); me.loop_triangles.foreach_get('loops', ll); pi = np.empty(nt, np.int32); me.loop_triangles.foreach_get('polygon_index', pi); part = np.empty(len(me.polygons), np.int32); me.attributes['part'].data.foreach_get('value', part); part = part[pi]
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)[lv].reshape(-1, 3, 3); vn = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('normal', vn); vn = vn.reshape(-1, 3)[lv].reshape(-1, 3, 3); uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.uv.foreach_get('vector', uv); uv = uv.reshape(-1, 2)[ll].reshape(-1, 3, 2) * n - .5
    P, N, G, I = [], [], [], []; pad = 1.6
    for t in range(nt):
        a, b_, c = uv[t]; x0, y0 = np.floor(uv[t].min(0) - pad).astype(int); x1, y1 = np.ceil(uv[t].max(0) + pad).astype(int); X, Y = np.meshgrid(np.arange(max(x0, 0), min(x1, n - 1) + 1), np.arange(max(y0, 0), min(y1, n - 1) + 1)); X = X.ravel(); Y = Y.ravel(); d = (b_[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b_[1] - a[1])
        if abs(d) < 1e-9: continue
        v = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / d; w = ((b_[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b_[1] - a[1])) / d; u = 1 - v - w; hgt = abs(d) / max(np.linalg.norm(b_ - a), np.linalg.norm(c - b_), np.linalg.norm(a - c)); e = pad / max(hgt, .5); k = (u > -e) & (v > -e) & (w > -e); B = np.stack([u, v, w], 1)[k]
        if not len(B): continue
        dist = np.maximum(0, -B.min(1)) * hgt; Bc = np.clip(B, 0, 1); Bc /= Bc.sum(1, keepdims=True); P.append((Bc @ co[t]).astype(np.float32)); N.append((Bc @ vn[t]).astype(np.float32)); G.append(np.stack([dist, np.full(len(B), part[t])], 1).astype(np.float32)); I.append((Y[k] * n + X[k]).astype(np.int32))
    P, N, G, I = np.concatenate(P), np.concatenate(N), np.concatenate(G), np.concatenate(I); o = np.lexsort((-G[:, 0], I)); P, N, G, I = P[o], N[o], G[o], I[o]; last = np.append(I[1:] != I[:-1], True); P, N, G, I = P[last].astype(np.float32), N[last], G[last], I[last]; return P, N, G[:, 1].astype(np.int32), I


def bake(me, out, n=1024):
    """paints body and rockers in space, point by point, and writes plain bytes: colour with roughness in the fourth, and height"""
    import hashlib, inspect, os; co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.uv.foreach_get('vector', uv); f = out + 'points-%s.npz' % hashlib.md5(co.tobytes() + uv.tobytes() + inspect.getsource(points).encode()).hexdigest()[:12]
    if os.path.exists(f): z = np.load(f); P, N, prt, I = (z[k] for k in 'PNGI')
    else: P, N, prt, I = points(me, n); np.savez(f, P=P, N=N, G=prt, I=I)
    on_ = P[prt < 2]; pick = on_[np.random.default_rng(11).permutation(len(on_))[:9000]]; S = []
    for q in pick:                                                           # dapples lie evenly over the skin
        if not S or min((q[0] - a[0]) ** 2 + (q[1] - a[1]) ** 2 + (q[2] - a[2]) ** 2 for a in S) > .0335 ** 2: S.append(q)
    S = np.array(S, np.float32); parts = [paint_at(P[i:i + 90000], N[i:i + 90000], prt[i:i + 90000], S) for i in range(0, len(P), 90000)]; col, rough, hgt_ = (np.concatenate([q[k] for q in parts]) for k in range(3))
    C = np.zeros((n * n, 4), np.uint8); C[:, :] = (150, 146, 138, 140); C[I, :3] = np.clip(col, 0, 1) * 255 + .5; C[I, 3] = np.clip(rough, 0, 1) * 255; H = np.full(n * n, 128, np.uint8); H[I] = np.clip(hgt_, 0, 1) * 255; C.tofile(out + 'horse_rgba.%d' % n); H.tofile(out + 'horse_h.%d' % n); print('horse painted: %.0f %% of the picture' % (100 * len(I) / n / n), flush=True)


def paint_at(p, nr, part, seeds):
    """sRGB colour, roughness, height"""
    ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); x, y, z = p.T; ax = np.abs(x); L = lambda *c: np.array(c, np.float32) / 255; g = lambda cy, cz, sy, sz: np.exp(-((y - cy) / sy) ** 2 - ((z - cz) / sz) ** 2); mix = lambda a, b, w: a * (1 - w[:, None]) + b * w[:, None]
    n1, n2, n3 = noise(p, 14, 1), noise(p, 45, 2), noise(p, 150, 3); fine = noise(p * [1, 1, 1], 420, 4); rs = np.random.default_rng(11)
    # the wood underneath: grain runs along the body
    gr = np.sin((z * 210 + x * 90) + 7 * noise(p * [1, .22, 1], 26, 5) * 6.2) * .5 + .5; wood = mix(np.tile(L(168, 124, 78), (len(p), 1)), L(118, 78, 44), gr * .55 + n2 * .25); wood *= (.86 + .22 * noise(p * [1, .1, 1], 160, 6))[:, None]
    # dapple grey: pale rounds with darker rims, dark towards knees, rump and muzzle
    size = rs.uniform(.0115, .0250, len(seeds)).astype(np.float32); force = rs.uniform(.35, 1.0, len(seeds)).astype(np.float32); near = []
    for i in range(0, len(p), 20000): q = np.sqrt(((p[i:i + 20000, None] - seeds[None]) ** 2).sum(2)) / size; k = q.argmin(1); near.append(np.stack([q[np.arange(len(q)), k], force[k]], 1))
    d1, fo = np.concatenate(near).T
    spot = ss(1.10, .50, d1 + (n2 - .5) * .55) * fo; dark = ss(.16, .78, .34 * n1 + .62 * g(-.30, .20, .24, .20) + .52 * g(.27, .08, .17, .17) + .34 * g(.0, .06, .4, .09) + .50 * ss(.02, -.14, z) + .34 * g(.30, .34, .12, .10)) * ss(.50, .40, y); base = mix(np.tile(L(214, 209, 198), (len(p), 1)), L(108, 108, 112), dark * .95); body_ = mix(base, L(226, 222, 212), spot * (.30 + .52 * dark)); rim_ = fo * np.exp(-((d1 - 1.02) / .20) ** 2) * (.12 + .6 * dark); body_ = mix(body_, L(84, 84, 90), rim_ * .55)
    muz = ss(.545, .610, y) * ss(.42, .36, z) * (z > .28); body_ = mix(body_, L(150, 132, 124), muz * .75); body_ = mix(body_, L(206, 142, 128), .42 * np.exp(-((y - .530) ** 2 + (z - .388) ** 2) / .00042) * (ax > .02)); body_ = mix(body_, L(196, 150, 138), ss(.0, .5, (z > .535) * (nr[:, 1] > .45) * (ax > .03) * 1.0) * .7)       # muzzle, a little red on the cheeks, inside of the ears
    # painted features: eyes with lashes and a light in them, nostrils, a contented mouth
    ey, ez = EYE_; e = np.hypot((y - ey) / 1.25, z - ez); side = ax > .018; lid = np.abs(np.hypot((y - ey) / 1.30, (z - ez + .003)) - .0178); body_ = mix(body_, L(246, 243, 234), ss(.0152, .0138, e) * side); body_ = mix(body_, L(36, 26, 20), ss(.0128, .0116, e) * side); body_ = mix(body_, L(84, 52, 30), ss(.0100, .0070, np.hypot((y - ey), z - ez + .003)) * side * .55); body_ = mix(body_, L(18, 14, 12), ss(.0060, .0050, e) * side); body_ = mix(body_, L(255, 252, 244), ss(.0036, .0026, np.hypot(y - ey - .0042, z - ez - .0048)) * side); body_ = mix(body_, L(34, 26, 22), ss(.0024, .0012, lid) * side * ss(-.002, .004, z - ez + .1 * (y - ey)))
    for k in range(5): a = rad(58 + 21 * k); q0 = np.array([ey + .0225 * math.cos(a), ez - .003 + .0178 * math.sin(a)]); q1 = np.array([ey + .0325 * math.cos(a) , ez - .003 + .0265 * math.sin(a)]); t = np.clip(((y - q0[0]) * (q1 - q0)[0] + (z - q0[1]) * (q1 - q0)[1]) / ((q1 - q0) ** 2).sum(), 0, 1); body_ = mix(body_, L(34, 26, 22), ss(.0014, .0007, np.hypot(y - q0[0] - t * (q1 - q0)[0], z - q0[1] - t * (q1 - q0)[1])) * side)
    d = np.full(len(p), 9., np.float32)
    for (y0, z0), (y1, z1) in zip(SMILE, SMILE[1:]): dy, dz = y1 - y0, z1 - z0; t = np.clip(((y - y0) * dy + (z - z0) * dz) / (dy * dy + dz * dz), 0, 1); d = np.minimum(d, np.hypot(y - y0 - t * dy, z - z0 - t * dz))
    mouth = ss(.0024, .0012, d); body_ = mix(body_, L(92, 40, 34), mouth); nos = np.sqrt((ax - .0215) ** 2 + ((y - .626) / 1.35) ** 2 + (z - .3705 - .35 * (ax - .0215)) ** 2); body_ = mix(body_, L(58, 36, 32), ss(.0088, .0070, nos))
    hoof = ss(-.222, -.226, z) * (part != 2); hoofs = (part == 2) & (z > bow_(y) + .0805) & (np.abs(np.abs(y) - .366) < .05); body_ = mix(body_, L(38, 36, 37), hoof)
    # rockers: old green with a cream line, bare along the running edge
    zz = z - bow_(y); green = np.tile(L(58, 92, 72), (len(p), 1)) * (.86 + .28 * n1)[:, None]; line = ss(.0022, .0012, np.abs(np.abs(zz - .031) - .0215)) * (np.abs(nr[:, 0]) > .7) * (ax > .15); green = mix(green, L(226, 208, 160), line); green[hoofs] = L(38, 36, 37); c = np.where((part == 2)[:, None], green, body_)
    # wear: where they sat, where they held on, where the knees rubbed, noses, edges; the undercoat shows round it
    w = 1.05 * np.exp(-((y - .0) / .19) ** 2 - ((z - .300) / .060) ** 2) + .80 * g(.02, .10, .10, .09) * (ax > .07) + .75 * g(.250, .430, .055, .085) + .62 * np.exp(-((y - .570) / .045) ** 2 - (ax / .022) ** 2) * (nr[:, 2] > .3) + .85 * g(-.215, .305, .070, .050) + .92 * g(.075, .070, .075, .060) * (ax > .07) + .52 * g(.36, -.20, .06, .05) + .46 * g(-.36, -.20, .06, .05) + .50 * g(-.375, .26, .05, .06) + .50 * ss(.575, .610, z)
    w = np.where(part == 2, .92 * ss(.013, .0, zz) + .55 * ss(.054, .0625, zz) * (ax > .14) + .75 * (np.abs(y) > .545) + .55 * ((ax < .13) & (np.abs(np.abs(y) - .13) < .05)), w) * (1 - .9 * ss(.030, .018, np.hypot(y - ey, z - ez)) * side) * (1 - .8 * ss(.010, .004, d)) * (1 - .9 * ss(.020, .010, nos) * (part != 2)); q = w + (n1 - .5) * .55 + (n2 - .5) * .34 + (n3 - .5) * .20; under = ss(.60, .64, q); bare = ss(.70, .75, q); c = mix(c, L(222, 212, 190), under * .9); c = mix(c, wood, bare); chips = ss(.79, .82, noise(p, 70, 7) * .66 + n3 * .26 + .30 * np.clip(w, 0, 1) + (.06 if len(p) else 0) * (part == 2)) * .9; c = mix(c, wood * .92, chips * (1 - bare))
    crack = np.minimum(np.abs(noise(p * [1, .5, 1], 60, 8) - .5), np.abs(noise(p * [1, 1.6, 1], 95, 9) - .5)); ck = ss(.016, .004, crack) * (1 - bare) * .34; c = mix(c, L(96, 84, 70), ck); grime = ss(.35, .95, n1 * .6 + .5 * ss(.1, -.38, z)); c = c * (1 - .16 * grime)[:, None] * (.97 + .06 * fine)[:, None]
    return c, .46 + .20 * bare + .10 * grime + .06 * n2, .55 - .16 * under - .20 * bare * (.6 + .5 * gr) - .30 * ck - .35 * mouth * (1 - bare) - .1 * chips + .05 * n3


def bow_(y): return -.40 + BR - np.sqrt(BR * BR - np.clip(y, -1, 1) ** 2)


# ------------------------------------------------------------------ rope
def rope():
    hook, end = V(*D.HOOK), V(*D.HORSE) + V(*D.RING); f = STRIP['interior']['hemp']; L = D.ROPE_L; r = D.ROPE_R; m = 9
    for i in range(D.ROPE_N):
        o = hook.lerp(end, i / D.ROPE_N); node = 'rope_%d' % i; body.ORIGIN[node] = o; b = MB(node); b.at(0); S = [0, .003, .009] + list(np.linspace(.018, L - .018, 13)) + [L - .009, L - .003, L]; sc = lambda s: .55 + .45 * math.sqrt(max(0, 1 - max(0, 1 - min(s, L - s) / .009) ** 2)); R = []
        for s in S: ph = TAU * 2 * s / L; R.append([o + V(q * math.cos(a), -s, q * math.sin(a)) for a in (TAU * k / m for k in range(m)) for q in [sc(s) * r * (.875 + .125 * math.cos(3 * (a - ph)))]])
        b.loft(R, 'interior', uvs=lambda a, c: (S[a] / f[1], f[0][1] + (f[0][3] - f[0][1]) * (.04 + .92 * ((c / m * 3) % 1.0 if False else abs((c / m * 2) % 2 - 1)))))
        if i == 0:                                                           # iron eye with the rope laid round it, whipped with twine
            c = o + V(0, -.004, 0); b.tube([c + V(.0190 * math.cos(t), .0230 * math.sin(t), 0) for t in np.linspace(0, TAU, 21)[:-1]], .0052, 'metal_dark', segs=8, closed=True); b.tube([c + V(.0250 * math.cos(t), .0300 * math.sin(t), 0) for t in np.linspace(rad(-62), rad(242), 17)], .0095, 'interior:hemp', segs=8); b.lathe([(.0140, .030), (.0158, .034), (.0158, .066), (.0140, .070)], T(o) @ RX(math.pi / 2), 'interior:twine', segs=14)
        if i == D.ROPE_N - 1:                                                # a proper knot, made by somebody who meant it
            c = o + V(0, -L + .024, 0); K = [c + V(.0165 * (math.sin(t) + 2 * math.sin(2 * t)) * .52, .0165 * (math.cos(t) - 2 * math.cos(2 * t)) * .62, .0135 * -math.sin(3 * t)) for t in np.linspace(0, TAU, 37)[:-1]]; b.tube(K, .0098, 'interior:hemp', segs=8, closed=True); b.tube(smooth([c + V(.012, .004, -.008), c + V(.030, .018, -.020), c + V(.036, .040, -.036)], 8), .0092, 'interior:hemp', segs=8); b.at(1)
            for k in range(7): a = TAU * k / 7; e = c + V(.036, .040, -.036); b.tube([e, e + V(.004 + .006 * math.cos(a), .020, -.020 + .006 * math.sin(a))], .0020, 'interior:hemp', segs=4)
        b.done(sharp=70)


def build(paint=None):
    me = painted()
    if paint: bake(me, paint)
    tack(me); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.normal_update(); body.ORIGIN['horse'] = V(*D.HORSE); pl = bm.faces.layers.int['part']
    wood = [f for f in bm.faces if f[pl] == 2]; es = [e for e in {e for f in wood for e in f.edges} if len(e.link_faces) == 2 and e.calc_face_angle(0) > rad(38)]; bmesh.ops.split_edges(bm, edges=es); bm.normal_update(); cn = bm.verts.layers.float_vector.new('cn'); bm.faces.layers.int.new('tier')
    for v in bm.verts:
        m = Vector((0, 0, 0))
        for f in v.link_faces: m += f.normal * f.calc_area()
        v[cn] = m.normalized() if m.length > 1e-12 else v.normal; v.co = H0 @ v.co
    out = bpy.data.meshes.new('horse'); bm.to_mesh(out); bm.free(); out.materials.clear(); out.materials.append(get_mat('horse')); out.polygons.foreach_set('material_index', [0] * len(out.polygons)); body.add_part('horse', out); rope()
