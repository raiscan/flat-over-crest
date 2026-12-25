"""Look at a finished GLB without Blender and without a graphics card: any plain Python with numpy, one core, about a second a picture.
python3 tools/glbview.py [--glb out/car.glb | work/exp/out.npz,work/exp/in.npz] [--out work/v.png] [--cols 2] [--w 900] [--road] [--hide a,b] [--paint a,b,c] [--number 7] [--clay] view ...      (views as in look.py)"""
import sys, os, json, math, re, struct
import numpy as np
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); A = sys.argv[1:]; f32 = np.float32
def opt(n, d=None):
    if n in A: i = A.index(n); v = A[i + 1]; del A[i:i + 2]; return v
    return d
def flag(n):
    if n in A: A.remove(n); return True
GLB, OUTP, COLS, W = opt('--glb', 'out/car.glb'), opt('--out', 'work/v.png'), int(opt('--cols', 2)), int(opt('--w', 900)); H = W * 9 // 16
HIDE, PAINT, NUM, CLAY = opt('--hide', ''), opt('--paint', '#2c7a3f,#1f2123,#d8352b').split(','), int(opt('--number', 7)), flag('--clay'); ROAD = flag('--road')
if ROAD: HIDE += ',lplate,wing,lamp_pod,roof_vent,pins,guard,flap,cage,crew'
src = open(HERE + '/look.py').read(); SEATEYE = (0.345, -0.17, 1.17)
def ahead(yaw, pitch): return tuple(np.array(SEATEYE) + np.array([math.sin(math.radians(yaw)), math.cos(math.radians(yaw)), math.tan(math.radians(pitch))]))
VIEWS = eval(src[src.index('VIEWS = {') + 8:src.index('Lk = np.array([-.42')]); SEAT = any(v in ('eye', 'left', 'right', 'dash', 'down', 'up', 'frog', 'dog') for v in A)
LUT = np.array([(v / 255 / 12.92 if v <= 10 else ((v / 255 + .055) / 1.055) ** 2.4) for v in range(256)], f32); lin = lambda h: LUT[[int(h.strip('#')[i:i + 2], 16) for i in (0, 2, 4)]]
RAW = HERE + '/work/raw/'
def load(n):
    f = [q for q in os.listdir(RAW) if q.startswith(n + '.')] if n else []
    if not f: return None
    w, h = map(int, f[0].rsplit('.', 1)[1].split('x')); return np.memmap(RAW + f[0], np.uint8, 'r', shape=(h, w, 4))
def tap(t, uv): h, w = t.shape[:2]; return t[np.floor(uv[:, 1] * h).astype(np.int64) % h, np.floor(uv[:, 0] * w).astype(np.int64) % w].astype(f32) / 255
def tapl(t, uv): c = tap(t, uv); c[:, :3] = np.where(c[:, :3] <= .04045, c[:, :3] / 12.92, ((c[:, :3] + .055) / 1.055) ** 2.4); return c
MASK, DEC, DIG = load('livery_mask.png'), None if ROAD else load('livery_decals.webp'), None if ROAD else load('digits.png'); PL = [dict(p, v=1 - p['v'], angle=-p['angle']) for p in json.load(open(HERE + '/out/tex/number.json'))]; COL = np.stack([lin(c) for c in ([PAINT[0]] * 3 if ROAD else PAINT)])
def paint(uv):
    m = tap(MASK, uv)[:, :3]; q = m.sum(1, keepdims=True); c = np.where(q > .02, (m @ COL) / np.maximum(q, 1e-6), COL[0])
    if DEC is not None: d = tapl(DEC, uv); c = c * (1 - d[:, 3:4]) + d[:, :3] * d[:, 3:4]
    if DIG is not None:
        for p in PL:
            q = uv - np.array([p['u'], p['v']]); k, l = math.cos(p['angle']), math.sin(p['angle']); q = np.stack([k * q[:, 0] + l * q[:, 1], -l * q[:, 0] + k * q[:, 1]], 1) / np.array([p['width'], p['height']]) + .5; two = NUM >= 10; x = q[:, 0] * 2 if two else q[:, 0] * 2 - .5
            ok = (q > 0).all(1) & (q < 1).all(1) & (x >= 0) & (x < (2 if two else 1)); g = np.where(x < 1, NUM // 10, NUM % 10) if two else np.full(len(x), NUM); a = np.where(ok, tap(DIG, np.stack([(g + x % 1) / 10, q[:, 1]], 1))[:, 3], 0)[:, None]; c = c * (1 - a) + np.array(p['color'], f32) * a
    return c


T = json.load(open(HERE + '/out/tex/materials.json'))
def hidden(nm): return any(h and nm.startswith(h) for h in HIDE.split(',')) or (SEAT and nm.startswith('crew')) or (not SEAT and nm == 'hands')
if GLB.endswith('.npz'):                                                        # what build.py -- --quick writes
    P, N, U, M, NAMES = [], [], [], [], []
    for g_ in GLB.split(','):
        Z_ = np.load(os.path.join(HERE, g_)); K = Z_['K']; k = ~np.isin(K, [n for n in np.unique(K) if hidden(str(n))]); k3 = np.repeat(k, 3); P.append(Z_['P'][k3]); N.append(Z_['N'][k3]); U.append(Z_['U'][k3]); M.append(Z_['M'][k] + len(NAMES)); NAMES += [str(n) for n in Z_['names']]
    P, N, U, M = (np.concatenate(q) for q in (P, N, U, M)); C = np.ones(len(P), f32); F = np.arange(len(P)).reshape(-1, 3)
else:
    d = open(os.path.join(HERE, GLB), 'rb').read(); n = struct.unpack_from('<I', d, 12)[0]; J = json.loads(d[20:20 + n]); B0 = 28 + n; NAMES = [m['name'].split('.')[0] for m in J['materials']]
    def acc(i): a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; ty = {5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}[a['componentType']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; return np.frombuffer(d, ty, a['count'] * k, B0 + v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k) if k > 1 else np.frombuffer(d, ty, a['count'], B0 + v.get('byteOffset', 0) + a.get('byteOffset', 0))
    P, N, U, C, M, F = [], [], [], [], [], []; base = 0
    for nd in J['nodes']:
        nm = nd['name'].split('.')[0]
        if 'mesh' not in nd or hidden(nm): continue
        q = nd.get('rotation', [0, 0, 0, 1]); x, y, z, w = q; R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]], f32); G = lambda p: np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1)
        for pr in J['meshes'][nd['mesh']]['primitives']:
            a = pr['attributes']; p = acc(a['POSITION']) @ R.T + np.array(nd.get('translation', [0, 0, 0]), f32); P.append(G(p)); N.append(G(acc(a['NORMAL']) @ R.T)); uv = acc(a['TEXCOORD_0']).astype(f32) if 'TEXCOORD_0' in a else np.zeros((len(p), 2), f32); U.append(np.stack([uv[:, 0], 1 - uv[:, 1]], 1)); c = acc(a['COLOR_0']) if 'COLOR_0' in a else np.full((len(p), 4), 255, 'u1'); C.append(c[:, 0].astype(f32) / (255 if c.dtype == np.uint8 else 65535)); f = acc(pr['indices']).astype(np.int64).reshape(-1, 3) + base; F.append(f); M.append(np.full(len(f), pr['material'], np.int32)); base += len(p)
    P, N, U, C, M, F = (np.concatenate(q) for q in (P, N, U, C, M, F))
clear = np.isin(M, [i for i, m in enumerate(NAMES) if m in ('glass', 'lamp_glass', 'visor')]); Lk = np.array([-.42, .46, .80]) if not SEAT else np.array([.55, .30, .72]); Lk /= np.linalg.norm(Lk)


def raster(sel, sx, sy, iz):
    """triangle and depth in every pixel; iz = 1 / distance along the view, linear on the screen"""
    ID = np.full(W * H, -1, np.int64); Z = np.zeros(W * H, f32); f = F[sel]; X, Y, Q = sx[f], sy[f], iz[f]; ok = (Q > 0).all(1); x0 = np.clip(np.floor(X.min(1)), 0, W - 1); x1 = np.clip(np.ceil(X.max(1)), 0, W - 1); y0 = np.clip(np.floor(Y.min(1)), 0, H - 1); y1 = np.clip(np.ceil(Y.max(1)), 0, H - 1); ok &= (X.max(1) > 0) & (X.min(1) < W) & (Y.max(1) > 0) & (Y.min(1) < H); size = np.maximum(x1 - x0, y1 - y0) + 1; lo = 0
    for s in (2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048):
        k = np.where(ok & (size > lo) & (size <= s))[0]; lo = s
        for c in np.array_split(k, max(1, len(k) * s * s // 600000 + 1)):
            if not len(c): continue
            g = np.arange(s); px = (x0[c, None, None] + g[None, None, :]).astype(f32) + .5; py = (y0[c, None, None] + g[None, :, None]).astype(f32) + .5; ax, bx, cx = (X[c, i, None, None] for i in range(3)); ay, by, cy = (Y[c, i, None, None] for i in range(3)); D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); D = np.where(np.abs(D) < 1e-9, 1e-9, D)
            v = ((px - ax) * (cy - ay) - (cx - ax) * (py - ay)) / D; w = ((bx - ax) * (py - ay) - (px - ax) * (by - ay)) / D; inn = (v >= -1e-4) & (w >= -1e-4) & (v + w <= 1.0001) & (px < W) & (py < H); z = Q[c, 0, None, None] * (1 - v - w) + Q[c, 1, None, None] * v + Q[c, 2, None, None] * w; i, j, l = np.nonzero(inn)
            if not len(i): continue
            pix = (y0[c][i] + j).astype(np.int64) * W + (x0[c][i] + l).astype(np.int64); zz = z[i, j, l]; o = np.argsort(zz, kind='stable'); pix, zz, t = pix[o], zz[o], sel[c[i[o]]]; b = zz > Z[pix]; pix, zz, t = pix[b], zz[b], t[b]; ID[pix] = t; Z[pix] = zz
    return ID, Z


def env(r): z = r[:, 2:3]; return np.where(z > 0, np.array([.42, .52, .68]) * (.55 + .55 * np.clip(z, 0, 1)) + np.array([.55, .52, .47]) * np.exp(-np.clip(z, 0, 1) * 7), np.array([.20, .185, .165]) * (1 + .3 * z))
def shot(name):
    loc, tgt, lens = VIEWS[name]; o = np.array(loc, float); f = np.array(tgt, float) - o; f /= np.linalg.norm(f); up = np.array([0, 0, 1.]) if abs(f[2]) < .99 else np.array([1., 0, 0]); r = np.cross(f, up); r /= np.linalg.norm(r); u = np.cross(r, f); k = 18 / lens if lens else math.tan(math.radians(30)) * W / H
    q = P - o; dz = q @ f; iz = np.where(dz > .03, 1 / np.maximum(dz, .03), -1).astype(f32); sx = ((q @ r) * iz / k * W / 2 + W / 2).astype(f32); sy = (H / 2 - (q @ u) * iz / k * W / 2).astype(f32)
    gx, gy = np.meshgrid((2 * (np.arange(W) + .5) / W - 1) * k, (1 - 2 * (np.arange(H) + .5) / H) * k * H / W); D = f + gx.reshape(-1, 1) * r + gy.reshape(-1, 1) * u; D /= np.linalg.norm(D, axis=1, keepdims=True); col = env(D) * .9; gr = D[:, 2] < -.01; col[gr] = np.array([.21, .195, .175]) * 1.3; t = np.where(gr, -o[2] / np.where(gr, D[:, 2], -1), 9e9); hx, hy = o[0] + D[:, 0] * t, o[1] + D[:, 1] * t; col[gr] *= (.35 + .65 * np.clip(np.maximum(np.abs(hx) - .72, np.abs(hy) - 1.85) / .4, 0, 1))[gr, None]
    for sel, veil in ((np.where(~clear)[0], False), (np.where(clear)[0], True)):
        ID, Z = raster(sel, sx, sy, iz)
        if veil: ID[Z <= ZS] = -1
        else: ZS = Z
        j = np.where(ID >= 0)[0]; ti = ID[j]; T3 = F[ti]; w2 = np.stack([(gx.ravel()[j]) / k * W / 2 + W / 2, H / 2 - gy.ravel()[j] / k * W / 2], 1); a, b, c = (np.stack([sx[T3[:, i]], sy[T3[:, i]]], 1) for i in range(3)); e1, e2, p = b - a, c - a, w2 - a; den = e1[:, 0] * e2[:, 1] - e2[:, 0] * e1[:, 1]; den = np.where(np.abs(den) < 1e-9, 1e-9, den); v = (p[:, 0] * e2[:, 1] - e2[:, 0] * p[:, 1]) / den; w = (e1[:, 0] * p[:, 1] - p[:, 0] * e1[:, 1]) / den; B = np.stack([1 - v - w, v, w], 1) * iz[T3]; B /= np.maximum(B.sum(1, keepdims=True), 1e-9)
        nn = (N[T3] * B[:, :, None]).sum(1); nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9); ng = np.cross(P[T3[:, 1]] - P[T3[:, 0]], P[T3[:, 2]] - P[T3[:, 0]]); vd = D[j]; back = (ng * vd).sum(1) > 0; nn = np.where(back[:, None], -nn, nn); uv = (U[T3] * B[:, :, None]).sum(1); ao = np.clip((C[T3] * B).sum(1), .05, 1)[:, None]; cs = np.clip(-(nn * vd).sum(1), 0, 1); fr = (.04 + .96 * (1 - cs) ** 5)[:, None]; rf = vd - 2 * (vd * nn).sum(1, keepdims=True) * nn; e = env(rf) + (np.clip((rf @ Lk - .985) / .015, 0, 1) * 6)[:, None]
        if veil: col[j] = col[j] * np.array([.80, .86, .84]) * (1 - fr) + e * fr * (.25 if SEAT else 1); continue
        alb = np.full((len(j), 3), .3); coat = np.zeros((len(j), 1)); met = np.zeros((len(j), 1)); mt = M[ti]; glow = np.zeros((len(j), 1))
        for i, nm in enumerate(NAMES):
            s = mt == i
            if not s.any(): continue
            Q = T.get(nm, {}); alb[s] = Q.get('base', (.3,) * 3); coat[s] = Q.get('clearcoat', 0); met[s] = Q.get('metallic', 0); tx = load(Q.get('textures', {}).get('color', ''))
            if tx is not None and nm != 'paint': alb[s] = tapl(tx, uv[s])[:, :3]
            if nm == 'paint': alb[s] = paint(uv[s]); z = np.where(s)[0][back[s]]; alb[z] = .042; coat[z] = 0
            if nm in ('lamp_head', 'lamp_drive'): glow[s] = .4
        if CLAY: alb = np.where(np.isin(mt, [i for i, n_ in enumerate(NAMES) if n_ in ('trim', 'tyre')])[:, None], .06, .42); coat[:] = .5; met[:] = 0
        amb = (.42 + .38 * nn[:, 2:3]) * np.array([.92, 1.0, 1.12]) + (.5 - .5 * nn[:, 2:3]) * np.array([.16, .145, .12]); amb = amb * .62 + .10 if SEAT else amb; nl = np.clip(nn @ Lk, 0, 1)[:, None] * (.35 if SEAT else 1); col[j] = alb * (amb * ao * .85 + nl * np.array([1.9, 1.76, 1.55])) * (1 - met * .75) + (e * fr * coat + e * met * alb * .8) * (.25 + .75 * ao) + glow
    col = col * (1.25 if SEAT else .95); col = col * (1 + col / 9) / (1 + col * .55); c = np.clip(col, 0, 1); c = np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055); return (c * 255 + .5).astype(np.uint8).reshape(H, W, 3)


if __name__ == '__main__':
    from PIL import Image
    for i, v in enumerate(A):                                                # a view of one's own: at:x,y,z,tx,ty,tz,lens
        if v.startswith('at:'): q = [float(k) for k in v[3:].split(',')]; VIEWS[v] = (q[:3], q[3:6], q[6])
    vs = A or ['side', 'front34', 'rear34', 'front', 'rear', 'top']; im = Image.new('RGB', (W * COLS, H * -(-len(vs) // COLS)))
    for i, v in enumerate(vs): im.paste(Image.fromarray(shot(v)), (i % COLS * W, i // COLS * H))
    im.save(os.path.join(HERE, OUTP)); import resource; print(len(F), 'triangles', im.size, 'peak %d MB' % (resource.getrusage(resource.RUSAGE_SELF).ru_maxrss // 1024))
