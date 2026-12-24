"""One species from numbers to files: body from its distance field, fewer triangles in Blender, coat painted by position, written as GLB + colour + normals/roughness."""
import json, struct, subprocess, sys, time
from pathlib import Path
import cv2
import numpy as np
from sculpt import Volume, step

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'assets/animals'
WORK = Path((ROOT / 'shots/animals/.work').read_text().strip()) if (ROOT / 'shots/animals/.work').exists() else ROOT / 'art/animals/work'
# 0 body, 1-3 neck and head, 4 jaw (elephants: first part of the trunk), 5 6 ears, 7 8 tail, 9.. legs of three bones: front left, front right, hind left, hind right; 21-23 rest of the trunk
PARENT = [-1, 0, 1, 2, 3, 3, 3, 0, 7, 0, 9, 10, 0, 12, 13, 0, 15, 16, 0, 18, 19, 4, 21, 22]
HEAD, EARL, EARR, TAIL = 3, 5, 7, 7
BODY, EYE, HORN, HOOF, MANE, EAR, TUFT, TUSK, SKIN = range(9)


def polyline_arc(P, J):
    best, arc, at = None, None, 0.
    for a, b in zip(J[:-1], J[1:]):
        d = b - a; L = np.linalg.norm(d); t = np.clip(((P - a) @ d) / L ** 2, 0, 1)
        e = np.linalg.norm(P - a - d * t[:, None], axis=1)
        if best is None: best, arc = e, at + t * L
        else: arc = np.where(e < best, at + t * L, arc); best = np.minimum(best, e)
        at += L
    return arc


class Animal:
    """name, h: size of the field's cells, prims, chains: part -> [(bone on the left, joint, blend radius), ..., end point], extras(lod) -> [(V, T, material, bone | part name)]"""
    tex, tris, factor, quality, noise = 1024, (4600, 1400, 300), (0., 0., 0.), 80, None
    fine = None  # function of vertices: 0..1, where triangles should stay

    def __init__(self):
        self.prims, self.chains, self.soft, self.bones, self.info = [], {}, {}, {}, {}

    def part(self, name, P):
        """distance to one part, with the left half folded onto the right one"""
        x = np.abs(P[:, 0]); d = None
        for p in self.prims:
            if p.part == name and p.k >= 0:
                e = p.dist(x, P[:, 1], P[:, 2]); d = e if d is None else np.minimum(d, e)
        return d

    def total(self, P):
        d = None
        for s in (1, -1):
            for p in self.prims:
                if p.k < 0: continue
                e = p.dist(np.abs(P[:, 0]) * s, P[:, 1], P[:, 2]); d = e if d is None else np.minimum(d, e)
        return d

    def chain(self, name, P):
        """weights along one limb, for points with the left half folded over"""
        C = self.chains[name]; J = np.array([c[1] for c in C], float); Q = P.copy()
        if J[:, 0].any(): Q[:, 0] = np.abs(Q[:, 0])
        arc = polyline_arc(Q, J); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(J, axis=0), axis=1))])
        w = np.ones((len(P), len(C) - 1)); through = np.ones(len(P))
        for i in range(1, len(C) - 1):
            a, b = J[i] - J[i - 1], J[i + 1] - J[i]; t = a / np.linalg.norm(a) + b / np.linalg.norm(b); t /= np.linalg.norm(t); r = C[i][2]
            c = step(-1, 1, ((Q - J[i]) @ t) / r); c = np.where(arc < s[i] - 2.2 * r, 0, np.where(arc > s[i] + 2.2 * r, 1, c))
            w[:, i - 1] = through * (1 - c); through = through * c; w[:, i] = through
        return w

    def weights(self, P, where):
        W = np.zeros((len(P), 24)); rest = np.ones(len(P)); near = {'torso': self.part('torso', P)}
        if not isinstance(where, str): near.update({k: self.part_all(k, P) for k in self.chains if any(p.part in self.groups[k] for p in self.prims)})
        for name, C in self.chains.items():
            if where != name if isinstance(where, str) else not any(p.part in self.groups[name] for p in self.prims): continue
            c = self.chain(name, P)
            if isinstance(where, str): k = np.ones(len(P))
            else: s = self.soft[name]; k = step(-s, s, np.min([v for q, v in near.items() if q != name], 0) - near[name]); k = np.minimum(k, rest); rest = rest - k
            for i in range(c.shape[1]):
                b = C[i][0]; right = P[:, 0] > 0
                if b >= 9 and b < 21: W[np.arange(len(P)), np.where(right, b + 3, b)] += c[:, i] * k
                else: W[:, b] += c[:, i] * k
        if isinstance(where, str): return W
        W[:, 0] += np.maximum(rest, 0); return W

    groups = {'front': ('front',), 'hind': ('hind',), 'neck': ('neck', 'head', 'trunk'), 'tail': ('tail',)}

    def part_all(self, name, P):
        return np.min([d for d in (self.part(q, P) for q in self.groups[name]) if d is not None], 0)

    # -------------------------------------------------------------------------------------------- files
    def build(self, only_bake=False):
        t0 = time.time(); WORK.mkdir(parents=True, exist_ok=True); a, b = WORK / f'{self.name}-in.npz', WORK / f'{self.name}-out.npz'
        self.vol = Volume(self.prims, self.h, self.noise, self.floor); X = [self.extras(l) for l in range(3)]
        if not only_bake:
            V, T = self.vol.mesh(); data = dict(V=V, T=T, W=1 - .82 * (self.fine(V) if self.fine else np.zeros(len(V))), want=np.array(self.tris, float), factor=np.array(self.factor), angle=np.array([62., 66., 74.]), margin=np.array([.006, .010, .02]))
            for l in range(3):
                vs, ts, ms, n = [], [], [], 0
                for v, t, m, _ in X[l]: vs.append(v); ts.append(t + n); ms.append(np.full(len(v), m)); n += len(v)
                data[f'xV{l}'] = np.concatenate(vs) if vs else np.zeros((0, 3)); data[f'xT{l}'] = np.concatenate(ts) if ts else np.zeros((0, 3), int); data[f'xM{l}'] = np.concatenate(ms) if ms else np.zeros(0, int)
            data['want'] = np.maximum(60, data['want'] - [len(data[f'xT{l}']) for l in range(3)]); np.savez(a, **data)
            r = subprocess.run(['blender', '-b', '--factory-startup', '-t', '6', '-P', str(Path(__file__).with_name('blend.py')), '--', str(a), str(b)], capture_output=True, text=True)
            if not b.exists() or 'lod 2' not in r.stdout: print(r.stdout[-3000:], r.stderr[-3000:]); sys.exit(1)
        M = np.load(b); S = self.tex; col, nrm = np.zeros((S, S, 3), np.float32), np.zeros((S, S, 3), np.float32); done = np.zeros((S, S), bool); nodes = {}
        for l in range(3):
            V, T, U, m = M[f'V{l}'].astype(float), M[f'T{l}'], M[f'U{l}'].astype(float).copy(), M[f'M{l}']
            pad = 3 / S; x0, y0, w, h = ((0, 0, 1, .75), (0, .75, .75, .25), (.75, .75, .25, .25))[l]
            U = np.stack([x0 + pad + U[:, 0] * (w - 2 * pad), y0 + pad + (1 - U[:, 1]) * (h - 2 * pad)], 1)  # first row of the picture = v 0
            body = m == 0; N = np.zeros_like(V); fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
            for k in range(3): np.add.at(N, T[:, k], fn)
            N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
            if l < 2: G = self.vol.normal(V[body]); g = N[body] * .45 + G * .55; N[body] = g / (np.linalg.norm(g, axis=1, keepdims=True) + 1e-9)
            W = np.zeros((len(V), 24)); W[body] = self.weights(V[body], None); at = int(body.sum())
            for v, t, mt, how in X[l]:
                q = slice(at, at + len(v)); at += len(v)
                if isinstance(how, str): W[q] = self.weights(V[q], how)
                else: W[q, how] = 1
            H = self.info['height']; ao = np.zeros(len(V))
            for r in (.05 * H, .11 * H, .22 * H): ao += np.clip(self.total(V + N * r) / r, 0, 1) / 3
            ao = np.where(body, .30 + .70 * ao, .45 + .55 * ao); ao = np.where(m == EYE, 0, np.maximum(ao, .06))  # nothing at all marks an eye
            self.bake(V, T, U, m, N, col, nrm, done)
            # one vertex per place in the picture
            key = np.concatenate([T.reshape(-1, 1).astype(float), np.round(U * 65535)], 1); uniq, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); src = T.reshape(-1)[first]; idx = inv.reshape(-1, 3)
            o = np.argsort(-W, 1)[:, :2]; a1, a2 = W[np.arange(len(V)), o[:, 0]], W[np.arange(len(V)), o[:, 1]]; share = a2 / np.maximum(a1 + a2, 1e-9)
            C = np.stack([o[:, 0], o[:, 1], np.round(share * 255), np.round(ao * 255)], 1).astype(np.uint8)
            P = V[src] * [1, 1, -1]; NN = N[src] * [1, 1, -1]; idx = idx[:, ::-1]  # f forward -> z back: the mirror turns every triangle round
            nodes[f'{self.name}/{l}'] = (P, NN, U[first], C[src], idx)
            print(f'{self.name}/{l}: {len(P)} vertices, {len(idx)} triangles')
        self.finish(col, nrm, done); self.glb(nodes); self.rig(); print(f'{self.name}: {time.time() - t0:.1f} s')

    def bake(self, V, T, U, m, N, col, nrm, done):
        S = self.tex; px, rows = [], []
        for t in range(len(T)):
            q = U[t * 3:t * 3 + 3] * S; lo = np.maximum(np.floor(q.min(0) - 1.2).astype(int), 0); hi = np.minimum(np.ceil(q.max(0) + 1.2).astype(int), S - 1)
            if (hi < lo).any(): continue
            d = (q[1] - q[0])[0] * (q[2] - q[0])[1] - (q[1] - q[0])[1] * (q[2] - q[0])[0]
            if abs(d) < 1e-9: continue
            x, y = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1)); c = np.stack([x.ravel() + .5, y.ravel() + .5], 1) - q[0]
            b1 = (c[:, 0] * (q[2] - q[0])[1] - c[:, 1] * (q[2] - q[0])[0]) / d; b2 = ((q[1] - q[0])[0] * c[:, 1] - (q[1] - q[0])[1] * c[:, 0]) / d; b0 = 1 - b1 - b2
            size = max(np.linalg.norm(q[1] - q[0]), np.linalg.norm(q[2] - q[0]), np.linalg.norm(q[2] - q[1])); e = 1.0 * size / abs(d) # about one pixel over the edge
            inside = np.minimum(np.minimum(b0, b1), b2); ok = inside > -e
            if not ok.any(): continue
            px.append(np.stack([y.ravel()[ok], x.ravel()[ok]], 1)); rows.append(np.stack([np.full(ok.sum(), t), b1[ok], b2[ok], np.where(inside[ok] >= 0, 0, inside[ok])], 1))
        px, rows = np.concatenate(px), np.concatenate(rows); order = np.argsort(rows[:, 3], kind='stable'); px, rows = px[order], rows[order]  # true insides are written last
        code = px[:, 0] * S + px[:, 1]; last = np.full(S * S, -1); last[code] = np.arange(len(code)); pick = last[last >= 0]; px, rows = px[pick], rows[pick]
        t = rows[:, 0].astype(int); b1, b2 = np.clip(rows[:, 1:2], -.2, 1.2), np.clip(rows[:, 2:3], -.2, 1.2); A, B, C = T[t, 0], T[t, 1], T[t, 2]
        mix = lambda X: X[A] * (1 - b1 - b2) + X[B] * b1 + X[C] * b2
        P, n = mix(V), mix(N); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; mat = m[A]
        e1, e2 = V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]; u = U.reshape(-1, 3, 2); d1, d2 = u[:, 1] - u[:, 0], u[:, 2] - u[:, 0]; det = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]; det = np.where(np.abs(det) < 1e-14, 1e-14, det)[:, None]
        Tu, Tv = (e1 * d2[:, 1:] - e2 * d1[:, 1:]) / det, (e2 * d1[:, :1] - e1 * d2[:, :1]) / det
        color, height, rough = self.coat(P, n, mat)
        hi = np.zeros((S, S), np.float32); ok = np.zeros((S, S), np.uint8); hi[px[:, 0], px[:, 1]] = height; ok[px[:, 0], px[:, 1]] = 1; hi = spread(hi, ok, 3)
        gx, gy = cv2.Sobel(hi, cv2.CV_32F, 1, 0, ksize=3, scale=1 / 8)[px[:, 0], px[:, 1]], cv2.Sobel(hi, cv2.CV_32F, 0, 1, ksize=3, scale=1 / 8)[px[:, 0], px[:, 1]]
        lu, lv = np.linalg.norm(Tu[t], axis=1) / S, np.linalg.norm(Tv[t], axis=1) / S; tu, tv = Tu[t] / (lu * S)[:, None], Tv[t] / (lv * S)[:, None]
        big = n.copy(); body = mat == 0; big[body] = self.vol.normal(P[body]); off = (big * n).sum(1) < .3; big[off] = n[off]
        s = np.stack([(big * tu).sum(1) - np.clip(gx / lu, -1.2, 1.2), -((big * tv).sum(1) - np.clip(gy / lv, -1.2, 1.2)), np.maximum(.35, (big * n).sum(1))], 1); s /= np.linalg.norm(s, axis=1, keepdims=True)
        col[px[:, 0], px[:, 1]] = color; nrm[px[:, 0], px[:, 1]] = np.stack([s[:, 0] * .5 + .5, s[:, 1] * .5 + .5, np.clip(rough, 0, 1)], 1); done[px[:, 0], px[:, 1]] = True

    def finish(self, col, nrm, done):
        ok = done.astype(np.uint8); col, nrm = spread(col, ok, 400), spread(nrm, ok, 400); OUT.mkdir(parents=True, exist_ok=True)
        srgb = np.where(col <= .0031308, col * 12.92, 1.055 * np.clip(col, 1e-6, 1) ** (1 / 2.4) - .055)
        cv2.imwrite(str(OUT / f'{self.name}_col.webp'), np.clip(srgb[..., ::-1] * 255 + .5, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, self.quality])
        n = np.clip(nrm * 255 + .5, 0, 255).astype(np.uint8)
        if self.tex > 512 and self.halfnormals: n = cv2.resize(n, (self.tex // 2, self.tex // 2), interpolation=cv2.INTER_AREA)
        cv2.imwrite(str(OUT / f'{self.name}_nrm.jpg'), n[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, self.nq, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444, cv2.IMWRITE_JPEG_OPTIMIZE, 1])
    halfnormals, floor, nq = False, True, 86

    def glb(self, nodes):
        data = bytearray(); doc = dict(asset=dict(version='2.0', generator='Flat Over Crest / animals'), extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'], scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], materials=[dict(name='coat')], buffers=[], bufferViews=[], accessors=[])

        def add(a, comp, kind, target, stride=0, **more):
            data.extend(bytes(-len(data) % 4)); view = dict(buffer=0, byteOffset=len(data), byteLength=a.nbytes, target=target)
            if stride: view['byteStride'] = stride
            data.extend(a.tobytes()); doc['bufferViews'].append(view); doc['accessors'].append(dict(bufferView=len(doc['bufferViews']) - 1, componentType=comp, count=len(a) if kind != 'SCALAR' else a.size, type=kind, **more)); return len(doc['accessors']) - 1
        for name, (P, N, U, C, I) in nodes.items():
            P = P.astype(np.float32); n4 = np.zeros((len(N), 4), np.int8); n4[:, :3] = np.round(N * 127)
            at = dict(POSITION=add(P, 5126, 'VEC3', 34962, min=P.min(0).tolist(), max=P.max(0).tolist()), NORMAL=add(n4, 5120, 'VEC3', 34962, 4, normalized=True), TEXCOORD_0=add(np.round(np.clip(U, 0, 1) * 65535).astype(np.uint16), 5123, 'VEC2', 34962, normalized=True), COLOR_0=add(C, 5121, 'VEC4', 34962, normalized=True))
            doc['scenes'][0]['nodes'].append(len(doc['nodes'])); doc['nodes'].append(dict(name=name, mesh=len(doc['meshes']))); doc['meshes'].append(dict(primitives=[dict(attributes=at, indices=add(I.astype(np.uint16), 5123, 'SCALAR', 34963), material=0)]))
        doc['buffers'].append(dict(byteLength=len(data))); head = json.dumps(doc, separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4); data.extend(bytes(-len(data) % 4))
        (OUT / f'{self.name}.glb').write_bytes(struct.pack('<IIII4s', 0x46546c67, 2, 28 + len(head) + len(data), len(head), b'JSON') + head + struct.pack('<I4s', len(data), b'BIN\0') + data)

    def rig(self):
        """joints in the game's axes; every bone turns about its own"""
        J = np.zeros((24, 3)); J[0] = self.info['middle']
        for C in self.chains.values():
            for b, p, _ in C[:-1]:
                J[b] = p
                if 9 <= b < 21: J[b + 3] = p; J[b] = np.array(p) * [-1, 1, 1]
        for b, p in self.bones.items(): J[b] = p
        import fcntl; lock = open(WORK / 'json.lock', 'w'); fcntl.flock(lock, fcntl.LOCK_EX); f = OUT / 'animals.json'; all_ = json.loads(f.read_text()) if f.exists() else {}
        info = {k: v for k, v in self.info.items() if k != 'middle'}; info['mouth'] = [0., float(self.chains['neck'][-1][1][1]), -float(self.chains['neck'][-1][1][2])]; info['joints'] = [round(float(v), 4) + 0. for v in (J * [1, 1, -1]).ravel()]
        all_[self.name] = info; f.write_text('{\n' + ',\n'.join(f'{json.dumps(k)}: {json.dumps(all_[k], separators=(",", ":"))}' for k in sorted(all_)) + '\n}\n')


def spread(img, ok, steps):
    """fills the gaps between the pieces with the nearest colours"""
    if steps > 20:
        _, lab = cv2.distanceTransformWithLabels(1 - ok, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); at = np.zeros(lab.max() + 1, np.int64); on = np.nonzero(ok.ravel())[0]; at[lab.ravel()[on]] = on
        flat = img.reshape(-1, *img.shape[2:]); return flat[at[lab]].copy()
    _, lab = cv2.distanceTransformWithLabels(1 - ok, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); at = np.zeros(lab.max() + 1, np.int64); on = np.nonzero(ok.ravel())[0]; at[lab.ravel()[on]] = on
    return img.ravel()[at[lab]].copy()
