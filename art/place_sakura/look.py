"""
Draws a model on the processor, to judge its shape without a graphics card: sun from the side, sky from above, light through leaves.

    cache/ground/venv/bin/python art/place_sakura/look.py out.jpg model.glb[:node] ... [--turn 30] [--size 700] [--high 1.7] [--far 0] [--sun -40,30]

One panel per model. Textures are taken from plants.json (leaf, bark) or --tex colour.webp for everything else.
"""
import json, struct, sys
from pathlib import Path
import cv2
import numpy as np
cv2.setNumThreads(1)
A = Path('assets/plants'); C = {5126: 'f4', 5125: 'u4', 5123: 'u2', 5121: 'u1', 5120: 'i1'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}

def glb(path, node):
    b = Path(path).read_bytes(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); st = 28 + n
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = np.dtype('<' + C[a['componentType']]); c = NC[a['type']]; w = v.get('byteStride') or t.itemsize * c; o = st + v.get('byteOffset', 0) + a.get('byteOffset', 0)
        x = np.lib.stride_tricks.as_strided(np.frombuffer(b, np.uint8, offset=o), (a['count'], t.itemsize * c), (w, 1)).copy().view(t).astype(np.float32); return x / {'u1': 255, 'i1': 127, 'u2': 65535}.get(C[a['componentType']], 1) if a.get('normalized') else x
    want = next(x for x in j['nodes'] if x['name'] == node)
    return [(j['materials'][p['material']]['name'], *[acc(p['attributes'][k]) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0', 'COLOR_0')], acc(p['indices']).reshape(-1, 3).astype(int)) for p in j['meshes'][want['mesh']]['primitives']]
def tex(path):
    t = cv2.imread(str(path), cv2.IMREAD_UNCHANGED); t = t if t.shape[2] == 4 else np.dstack([t, np.full(t.shape[:2], 255, np.uint8)]); t = t.astype(np.float32) / 255; t[..., :3] = t[..., 2::-1] ** 2.2; out = [t]
    while out[-1].shape[0] > 8: out.append(cv2.resize(out[-1], None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA))
    return out

def shade(parts, pics, W, H, eye, at, fov, sun, atlas=None):
    f = at - eye; f /= np.linalg.norm(f); r = np.cross(f, [0, 1, 0]); r /= np.linalg.norm(r); u = np.cross(r, f); k = H / 2 / np.tan(np.radians(fov) / 2)
    sky = np.linspace(0, 1, H)[:, None, None]; img = (np.array([.16, .30, .62]) * (1 - sky) + np.array([.62, .72, .84]) * sky) * np.ones((H, W, 1)); z = np.full((H, W), 1e9, np.float32); img = img.astype(np.float32); rng = np.random.default_rng(1)
    gy, gx = np.mgrid[0:H, 0:W]; dirs = f + r * ((gx + .5 - W / 2) / k)[..., None] - u * ((gy + .5 - H / 2) / k)[..., None]; g = dirs[..., 1] < -1e-4; t = np.where(g, -eye[1] / np.minimum(dirs[..., 1], -1e-4), 1e9); g &= t < 400; img[g] = (.10, .13, .05); z[g] = t[g]
    for name, P, N, T, col, I in parts:
        pic = pics.get(name) or pics.get('*'); q = P - eye; x, y, d = q @ r, q @ u, q @ f; sx, sy = W / 2 + x / d * k, H / 2 - y / d * k; leaf = name == 'leaf'; size = pic[0].shape[0] if pic else 1
        for a, b, c in I:
            if min(d[a], d[b], d[c]) < .05: continue
            X, Y = sx[[a, b, c]], sy[[a, b, c]]; x0, x1, y0, y1 = int(max(0, X.min())), int(min(W - 1, X.max()) + 1), int(max(0, Y.min())), int(min(H - 1, Y.max()) + 1)
            if x1 <= x0 or y1 <= y0: continue
            area = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0])
            if abs(area) < 1e-6 or area > 0 and not leaf: continue
            px, py = gx[y0:y1, x0:x1] + .5, gy[y0:y1, x0:x1] + .5; w1 = ((px - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (py - Y[0])) / area; w2 = ((X[1] - X[0]) * (py - Y[0]) - (px - X[0]) * (Y[1] - Y[0])) / area; w0 = 1 - w1 - w2; m = (w0 >= 0) & (w1 >= 0) & (w2 >= 0)
            if not m.any(): continue
            iz = w0 / d[a] + w1 / d[b] + w2 / d[c]; dep = 1 / np.maximum(iz, 1e-9); m &= dep < z[y0:y1, x0:x1]
            if not m.any(): continue
            wa, wb, wc = (w0 / d[a] * dep)[m], (w1 / d[b] * dep)[m], (w2 / d[c] * dep)[m]; uv = T[a] * wa[:, None] + T[b] * wb[:, None] + T[c] * wc[:, None]; tint = col[a] * wa[:, None] + col[b] * wb[:, None] + col[c] * wc[:, None]; n = N[a] * wa[:, None] + N[b] * wb[:, None] + N[c] * wc[:, None]; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6)
            if pic:
                ta = abs(np.linalg.det(np.array([T[b] - T[a], T[c] - T[a]]))) * size * size; lod = int(np.clip(round(.5 * np.log2(max(ta / max(abs(area), 1e-6), 1e-6))), 0, len(pic) - 1)); p = pic[lod]; n_ = p.shape[0]
                if atlas: cell = int(round(col[a][3] * 255)); uv = (np.array([cell % atlas, cell // atlas]) + .02 + .96 * (uv % 1)) / atlas
                c4 = p[((uv[:, 1] % 1) * n_).astype(int) % n_, ((uv[:, 0] % 1) * p.shape[1]).astype(int) % p.shape[1]]
            else: c4 = np.ones((len(wa), 4), np.float32)
            base = c4[:, :3] * (tint[:, :3] if not leaf and name != 'bark' else 1); keep = c4[:, 3] > (.15 + .7 * rng.random(len(wa)) if leaf else .5) if leaf else np.ones(len(wa), bool); ao = tint[:, :1] if leaf or name == 'bark' else 1.
            nl = (n @ sun)[:, None]; light = np.maximum(nl, 0) * np.array([2.5, 2.2, 1.75]) + (.5 + .5 * n[:, 1:2]) * np.array([.42, .55, .80]) + .16
            if leaf: light = light + np.maximum(-nl, 0) * np.array([1.5, 1.25, 1.0]) + .18
            yy, xx = np.nonzero(m); yy, xx = yy[keep] + y0, xx[keep] + x0; img[yy, xx] = (base * light * ao)[keep]; z[yy, xx] = dep[m][keep]
    return img

if __name__ == '__main__':
    a = sys.argv[1:]; opt = {}; 
    while any(x.startswith('--') for x in a): i = next(i for i, x in enumerate(a) if x.startswith('--')); opt[a[i][2:]] = a[i + 1]; del a[i:i + 2]
    out, models = a[0], a[1:]; S = int(opt.get('size', 700)); index = {v['file']: v for v in json.loads((A / 'plants.json').read_text())['variants']}; panels = []; az, el = map(float, opt.get('sun', '-50,32').split(',')); az, el = np.radians(az), np.radians(el); sun = np.array([np.sin(az) * np.cos(el), np.sin(el), np.cos(az) * np.cos(el)])
    for m in models:
        path, _, node = m.partition(':'); e = index.get(Path(path).name); parts = glb(path, node or ('lod0' if e else next(iter([])))); pics = {k: tex(A / t['color']) for k, t in e['materials'].items()} if e else {'*': tex(opt['tex'])}
        lo, hi = np.min([p[1].min(0) for p in parts], 0), np.max([p[1].max(0) for p in parts], 0); mid = (lo + hi) / 2; big = max(hi[1] - lo[1], 1.05 * max(hi[0] - lo[0], hi[2] - lo[2])); fov = float(opt.get('fov', 40)); dist = float(opt.get('far', 0)) or big / 2 / np.tan(np.radians(fov) / 2) * 1.12 + (hi[2] - lo[2]) * .25; t = np.radians(float(opt.get('turn', 25))); high = float(opt.get('high', 1.7)) if big > 3 else mid[1] + big * .5
        at = np.array([mid[0], mid[1] if 'far' not in opt else float(opt.get('at', mid[1])), mid[2]]); eye = np.array([at[0] + np.sin(t) * dist, high, at[2] + np.cos(t) * dist]); img = shade(parts, pics, S, S, eye, at, fov if big <= 3 or 'far' in opt else fov, sun, int(opt['atlas']) if 'atlas' in opt else None); panels.append(img)
    x = np.hstack(panels) * .75; x = x / (1 + x * .28); cv2.imwrite(out, (np.clip(x, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 88])
