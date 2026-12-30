"""Reads the CC0 MakeHuman / MPFB base mesh, its targets, weights and fitted clothes with numpy only.
Coordinates stay MakeHuman's own (decimetres, Y up, facing +Z) until export."""
import gzip, json, os, re
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
CACHE = os.path.join(ROOT, 'cache', 'props')
DATA = os.path.join(CACHE, 'mpfb', 'data')
PACKS = os.path.join(CACHE, 'packs')


def read_obj(path):
    v, t, f, ft, grp = [], [], [], [], []
    name = ''
    for line in open(path, errors='replace'):
        if line.startswith('v '):
            v.append([float(x) for x in line.split()[1:4]])
        elif line.startswith('vt '):
            t.append([float(x) for x in line.split()[1:3]])
        elif line.startswith('g '):
            name = line[2:].strip()
        elif line.startswith('f '):
            q = [w.split('/') for w in line.split()[1:]]
            f.append([int(w[0]) - 1 for w in q])
            ft.append([int(w[1]) - 1 if len(w) > 1 and w[1] else 0 for w in q])
            grp.append(name)
    return np.array(v), np.array(t) if t else np.zeros((1, 2)), f, ft, grp


class Base:
    def __init__(self):
        self.v, self.t, self.f, self.ft, self.grp = read_obj(os.path.join(DATA, '3dobjs', 'base.obj'))
        self.targets = {}
        w = json.load(open(os.path.join(DATA, 'rigs', 'standard', 'weights.game_engine.json')))['weights']
        self.bones = [b for b in w if w[b]]
        self.weights = np.zeros((len(self.v), len(self.bones)))
        for j, b in enumerate(self.bones):
            a = np.array(w[b])
            self.weights[a[:, 0].astype(int), j] = a[:, 1]
        self.joints = {}
        for face, g in zip(self.f, self.grp):
            if g.startswith('joint-'):
                self.joints.setdefault(g[6:], set()).update(face)
        self.joints = {k: sorted(s) for k, s in self.joints.items()}

    def target(self, name):
        if name not in self.targets:
            path = os.path.join(DATA, 'targets', name + '.target.gz')
            if not os.path.exists(path):
                raise KeyError(name)
            rows = [l.split() for l in gzip.open(path, 'rt') if l.strip() and not l.startswith('#')]
            a = np.array(rows, dtype=float) if rows else np.zeros((0, 4))
            self.targets[name] = (a[:, 0].astype(int), a[:, 1:4])
        return self.targets[name]

    def body(self, gender=1., age=.5, muscle=.5, weight=.5, height=.5, race=(1, 0, 0), extra=None):
        """gender 0 woman..1 man, age .1875 = 10 years, .5 = 25, 1 = 90; race = caucasian, african, asian."""
        v = self.v.copy()

        def add(name, k):
            if abs(k) > 1e-4:
                i, d = self.target(name)
                v[i] += d * k

        def mix(x, low, high, a, b):
            k = min(1., max(0., (x - low) / (high - low)))
            return [(a, 1 - k), (b, k)]
        ages = mix(age, 0, .1875, 'baby', 'child') if age < .1875 else mix(age, .1875, .5, 'child', 'young') if age < .5 else mix(age, .5, 1, 'young', 'old')
        genders = [('female', 1 - gender), ('male', gender)]
        muscles = mix(muscle, 0, .5, 'minmuscle', 'averagemuscle') if muscle < .5 else mix(muscle, .5, 1, 'averagemuscle', 'maxmuscle')
        weights = mix(weight, 0, .5, 'minweight', 'averageweight') if weight < .5 else mix(weight, .5, 1, 'averageweight', 'maxweight')
        for g, kg in genders:
            for a, ka in ages:
                for r, kr in zip(('caucasian', 'african', 'asian'), race):
                    add(f'macrodetails/{r}-{g}-{a}', kg * ka * kr)
                for m, km in muscles:
                    for w, kw in weights:
                        k = kg * ka * km * kw
                        if k < 1e-4:
                            continue
                        add(f'macrodetails/universal-{g}-{a}-{m}-{w}', k)
                        h = abs(height - .5) * 2
                        if h > .01:
                            try:
                                add(f'macrodetails/height/{g}-{a}-{m}-{w}-{"max" if height > .5 else "min"}height', k * h)
                            except KeyError:
                                pass
        for name, k in (extra or {}).items():
            add(name, k)
        return v

    def joint(self, v, name):
        return v[self.joints[name]].mean(0)


class Cloth:
    """One .mhclo: every vertex hangs on three vertices of the base mesh plus an offset that grows with the body."""
    def __init__(self, path):
        self.dir = os.path.dirname(path)
        self.name = os.path.basename(path)[:-6]
        self.scale = [None, None, None]
        rows, self.hide = [], set()
        mode, obj, mat = '', None, None
        for line in open(path, errors='replace'):
            w = line.split()
            if not w or w[0].startswith('#'):
                continue
            if w[0] in ('x_scale', 'y_scale', 'z_scale'):
                self.scale['xyz'.index(w[0][0])] = (int(w[1]), int(w[2]), float(w[3]))
            elif w[0] == 'obj_file':
                obj = line.split(None, 1)[1].strip()
            elif w[0] == 'material' and mat is None:
                mat = line.split(None, 1)[1].strip()
            elif w[0] == 'verts':
                mode = 'v'
            elif w[0] == 'delete_verts':
                mode = 'd'
            elif mode == 'v' and re.match(r'^-?\d+$', w[0]):
                rows.append((int(w[0]), 0, 1, 1, 0, 0, 0, 0, 0) if len(w) == 1 else tuple(float(x) for x in w[:9]))
            elif mode == 'd':
                q = line.replace('-', ' - ').split()
                i = 0
                while i < len(q):
                    if i + 2 < len(q) and q[i + 1] == '-':
                        self.hide.update(range(int(q[i]), int(q[i + 2]) + 1)); i += 3
                    else:
                        if q[i].isdigit():
                            self.hide.add(int(q[i]))
                        i += 1
        a = np.array(rows, dtype=float)
        self.idx, self.w, self.off = a[:, :3].astype(int), a[:, 3:6], a[:, 6:9]
        single = (self.idx[:, 1] == 0) & (self.idx[:, 2] == 1) & (self.w[:, 1] == 0) & (self.w[:, 2] == 0)
        self.idx[single, 1:] = self.idx[single, :1]
        self.v0, self.t, self.f, self.ft, self.grp = read_obj(os.path.join(self.dir, obj))
        self.texture = None
        if mat and os.path.exists(os.path.join(self.dir, mat)):
            for line in open(os.path.join(self.dir, mat), errors='replace'):
                if line.startswith('diffuseTexture'):
                    self.texture = os.path.join(self.dir, line.split(None, 1)[1].strip())
        n = min(len(self.v0), len(self.idx))
        self.idx, self.w, self.off = self.idx[:n], self.w[:n], self.off[:n]

    def fit(self, body):
        s = np.ones(3)
        for k, q in enumerate(self.scale):
            if q:
                s[k] = abs(body[q[0], k] - body[q[1], k]) / q[2]
        return (body[self.idx] * self.w[:, :, None]).sum(1) + self.off * s

    def weights(self, base_weights):
        w = (base_weights[self.idx] * np.clip(self.w, 0, None)[:, :, None]).sum(1)
        return w / np.maximum(w.sum(1, keepdims=True), 1e-9)


def find_cloth(name):
    for root, _, files in os.walk(PACKS):
        if name + '.mhclo' in files:
            return Cloth(os.path.join(root, name + '.mhclo'))
    raise FileNotFoundError(name)


JOINTS = ['root', 'head', 'armL', 'foreL', 'armR', 'foreR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR']


def joint12(bones):
    """matrix from the rig's bones to the twelve joints of the game (left is the character's own left)"""
    m = np.zeros((len(bones), 12))
    for i, b in enumerate(bones):
        side = 0 if b.endswith('_l') else 1
        if b == 'head':
            m[i, 1] = 1
        elif b == 'neck_01':
            m[i, 0] = .45; m[i, 1] = .55
        elif b.startswith(('pelvis', 'spine')):
            m[i, 0] = 1
        elif b.startswith('clavicle'):
            m[i, 0] = .86; m[i, 2 + 2 * side] = .14
        elif b.startswith('upperarm'):
            m[i, 2 + 2 * side] = 1
        elif b.startswith('thigh'):
            m[i, 6 + 3 * side] = 1
        elif b.startswith('calf'):
            m[i, 7 + 3 * side] = 1
        elif b.startswith(('foot', 'ball')):
            m[i, 8 + 3 * side] = 1
        else:  # forearm, hand, fingers
            m[i, 3 + 2 * side] = 1
    return m


# Where the three bones of a thumb point: along the hand, to the thumb's own side, out of the palm.
THUMBS = dict(rest=((.46, .58, .67), (.84, .36, .41), (.95, .07, .31)),   # beside the first finger
              hold=((.45, .50, .74), (.47, .10, .88), (.85, -.25, .47)),  # round something as thick as a can
              fist=((.50, .48, .72), (.60, -.30, .74), (.22, -.96, .16)))  # across the folded fingers


def spin(ax, a):
    K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]])
    return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K


def shape_hands(base, v, curl, fist=None, left=None):
    """The mesh comes with spread hands whose fingers already bend a little, towards the palm like everybody's.
    curl: how much further they do so at rest, radians for a middle joint. fist, left: the right or left hand closed instead."""
    v = v.copy()
    W, B = base.weights, base.bones
    unit = lambda q: q / np.linalg.norm(q)
    for side in 'lr':
        J = lambda n: base.joint(v, f'{side}-{n}')
        closed = fist if side == 'r' else left
        wrist, knuckle = J('hand'), J('finger-3-1')
        along, across = unit(knuckle - wrist), J('finger-2-1') - J('finger-5-1')
        palm = unit(np.cross(along, across)); palm *= np.sign(palm @ (J('finger-3-3') - knuckle))  # out of the palm: the side the fingers bend to
        across = unit(across - (across @ along) * along)
        thumbs = np.array(THUMBS['rest' if not closed else 'fist' if closed > .8 else 'hold']) @ np.stack([along, across, palm])
        for n, name in enumerate(('thumb', 'index', 'middle', 'ring', 'pinky'), 1):
            pts = [J(f'finger-{n}-{k}') for k in (1, 2, 3, 4)]
            d = pts[1] - pts[0]; total = [np.eye(3), np.zeros(3)]
            if n in (2, 4, 5):  # the model spreads its fingers: laid closer to the middle one
                flat = lambda q: q - (q @ palm) * palm
                e, m = flat(d), flat(J('finger-3-2') - knuckle); R = spin(palm, .72 * np.arctan2(palm @ np.cross(e, m), e @ m))
                total = [R, pts[0] - R @ pts[0]]
            move = np.zeros_like(v)
            for k in range(3):
                p = pts[k]
                if n == 1:
                    e = unit(pts[k + 1] - p); ax = np.cross(e, unit(thumbs[k])); s = np.linalg.norm(ax)
                    R = spin(ax / s, np.arctan2(s, e @ unit(thumbs[k]))); q = total[0] @ p + total[1]
                    total = [R, q - R @ p]
                else:
                    a = closed * (.8, 1.12, .9)[k] if closed else curl * (.8, 1.15, .7)[k] * (1 + .12 * (n - 3))
                    R = spin(unit(np.cross(d, palm)), a)
                    total = [total[0] @ R, total[0] @ (p - R @ p) + total[1]]  # turned about its own joint first, then with the bones before it
                b = f'{name}_0{k + 1}_{side}'
                if b in B:
                    move += W[:, B.index(b)][:, None] * (v @ total[0].T + total[1] - v)
            v += move
    return v
