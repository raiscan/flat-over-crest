"""Run with blender -b --factory-startup -P art/monsters/hand.py from the project root.
Use the spectators' CC0 MakeHuman body. Only the right hand goes into the game."""
import base64
import collections
import sys
import numpy as np

sys.path.insert(0, 'art/props/people')
import hm

base = hm.Base()
body = base.body(age=.7, muscle=.82, weight=.46)
joint = lambda name: base.joint(body, 'r-' + name)
unit = lambda x: x / np.linalg.norm(x)
wrist = joint('hand')
joints = np.array([[joint(f'finger-{n}-{k}') for k in range(1, 5)] for n in range(1, 6)])
z = unit(wrist - joints[2, 0])
y = unit(np.cross(z, joints[1, 0] - joints[4, 0]))
y *= -np.sign(y @ (joints[2, 2] - wrist))
v = (body - wrist) @ np.stack([np.cross(y, z), y, z]).T
faces = [q for q, g in zip(base.f, base.grp) if g == 'body' and v[q, 2].mean() < .13 and np.linalg.norm(v[q], axis=1).max() < 2.4]

# Walk straight across every four-way junction. The fingers have eighteen complete
# rings apiece. Keep the bends either side of each joint and the lip of each nail.
edges = collections.defaultdict(set)
neighbours = collections.defaultdict(set)
for q in faces:
    for a, b in zip(q, q[1:] + q[:1]):
        neighbours[a].add(b)
        neighbours[b].add(a)
        edges[a, b].update(q)
        edges[b, a].update(q)


def ring(a, b):
    out = [a]
    while b != out[0] and len(neighbours[b]) == 4 and len(out) < 22:
        out.append(b)
        a, b = b, next(iter(neighbours[b] - edges[a, b]))
    return tuple(sorted(out)) if b == out[0] else ()


rings = {r[0]: list(r) for a in neighbours for b in neighbours[a] if (r := ring(a, b))}


# Use the first whole ring at the wrist. Keep the connected component on the fingertip side.
def flood(start, stop):
    seen, todo = set(), [start]
    while todo:
        a = todo.pop()
        if a not in seen and a not in stop:
            seen.add(a)
            todo.extend(neighbours[a])
    return seen


keep = flood(1930, rings[3549]) | set(rings[3549])
faces = [q for q in faces if set(q) <= keep]
x, h, t = v.T
p = np.stack([2.88*x - .105, 2.78 + 2.48*h - .82*t, 2.18 + 2.99*t + .48*h]).T
# Cup the palm above the helmet.
p[:, 1] += .41 * np.exp(-((t+.68)/.376)**2 - ((x+.005)/.29)**2) * np.clip(-h*5, 0, 1)
# The centres of the rings near the web, two knuckles and the very end.
poses = [
    [[-1.18, 2.41, .62], [-1.33, 2.19, .36], [-1.39, 1.76, .07], [-1.21, 1.13, -.2]],
    [[-.88, 3.38, -1.32], [-1.05, 3.28, -1.91], [-1.13, 2.82, -2.46], [-1.12, 2.07, -2.79]],
    [[-.15, 3.43, -1.38], [-.285, 3.27, -2.15], [-.32, 2.66, -2.74], [-.32, 1.78, -2.95]],
    [[.58, 3.36, -1.18], [.68, 3.21, -1.79], [.72, 2.67, -2.31], [.65, 2.09, -2.66]],
    [[1.09, 3.23, -.83], [1.29, 3.04, -1.23], [1.38, 2.64, -1.54], [1.3, 2.16, -1.76]],
]
replace, groups = {}, []
for n, pose in enumerate(poses):
    if not n:
        rows = [r for r in rings.values() if len(r) == 10]
    else:
        rows = [rings[[3255, 3269, 3281, 3277][n-1]]] + [rings[i+192*(n-1)] for i in
                (1906, 1962, 1998, 1902, 1970, 1974, 1986, 1898, 2010, 2018, 1978, 2080, 1954, 2026, 1946, 1922, 1930)]
    rows.sort(key=lambda r: -v[r, 2].mean())
    assert len(rows) == 18
    # Keep the nail twist when swinging each bone about its centre line.
    end = list(flood(next(i for i in neighbours[rows[-1][0]] if i not in rows[-1] + rows[-2]), rows[-1]))
    centres = np.array([v[r].mean(0) for r in rows])
    tip = 2765 if not n else 1930 + (n-1)*192
    centres = np.vstack([centres, v[tip]])
    # The tip includes the nail. Aim the bone a little lower, through the pad.
    if n:
        centres[-1, 1] -= .042
    else:
        centres[-1, 0] += .032
    corners = [0, 5, 11, 18]
    steps, turns = [], []
    for a, b in zip(corners, corners[1:]):
        d, e = centres[b]-centres[a], np.subtract(pose[len(steps)+1], pose[len(steps)])
        axis = np.cross(unit(d), unit(e))
        turns.append(hm.spin(unit(axis), np.arctan2(np.linalg.norm(axis), unit(d) @ unit(e))))
        steps.append(np.linalg.norm(e)/np.linalg.norm(d))
    for i, r in enumerate(rows+[end]):
        k = int(i > 5) + int(i > 11)
        def posed(m):
            a = corners[m]
            d = unit(centres[corners[m+1]] - centres[a])
            q = v[r] - centres[a]
            return pose[m] + (q*2.89 + np.outer(q@d, d)*(steps[m]-2.89)) @ turns[m].T
        q = posed(k)
        for j, a in enumerate(corners[1:3]):
            if abs(i-a) <= 1:
                u = .5 + .28*(i-a)
                q = posed(j)*(1-u) + posed(j+1)*u
        p[r] = q
    # Blend the web into the new root.
    for a in rows[0]:
        for b in neighbours[a] - set(rows[0]+rows[1]):
            p[b] += .44*(p[a] - [2.88*x[a]-.105, 2.78+2.48*h[a]-.82*t[a], 2.18+2.99*t[a]+.48*h[a]])
    for i in [1, 3, 5, 7, 9, 10, 12, 14, 16]:
        for a in rows[i]:
            replace[a] = next(iter(neighbours[a].intersection(rows[i-1])))
    if n:
        groups.append(flood(rows[11][0], rows[4]))

while any(b in replace for b in replace.values()):
    replace = {a: replace.get(b, b) for a, b in replace.items()}
faces = [[replace.get(i, i) for i in q] for q in faces]
faces = [q for q in faces if len(set(q)) == 4]
# Write the palm, then the four moving fingertips. Each face keeps its place
# through subdivision. Millimetres and differences of successive indices fit in shorts.
parts = [[] for _ in range(5)]
for q in faces:
    part = next((i+1 for i, s in enumerate(groups) if any(a in s for a in q)), 0)
    parts[part].append(q)
ids = {}
quads = [ids.setdefault(i, len(ids)) for part in parts for q in part for i in q]
points = p[list(ids)]


# Keep the outline of each moving part. Splitting these edges along with the faces
# saves a search over the finished mesh every time somebody changes truck.
def outlines(part):
    border = set()
    for q in part:
        for a, b in zip(q, q[1:] + q[:1]):
            if (b, a) in border:
                border.remove((b, a))
            else:
                border.add((a, b))
    edge = dict(border)
    assert len(edge) == len(border)
    loops = []
    while edge:
        start = a = min(edge)
        loop = []
        while a in edge:
            loop.append(ids[a])
            a = edge.pop(a)
        assert a == start
        loops.append(loop)
    return loops


print('Cage:', len(ids), list(map(len, parts)), points.min(0), points.max(0))
data = np.r_[np.round(points.ravel()*1000), np.diff(quads, prepend=0)].astype('<i2')
with open('src/gfx/monsters/hand.ts', 'w') as out:
    print('/** CC0 MakeHuman. Generated by art/monsters/hand.py. */', file=out)
    print('export const count = %d, faces = %s;' % (len(ids), list(map(len, parts))), file=out)
    print('export const seams = %s;' % list(map(outlines, parts)), file=out)
    # Root, shoulder, centre and free edge of each nail, for fitting its curved plate.
    nails = [[2766, 2771, 2772, 2776, 2775]] + [[j+192*i for j in [2068, 2074, 2073, 2078, 2069]] for i in range(4)]
    print('export const nails = %s;' % [[ids[i] for i in nail] for nail in nails], file=out)
    print("export const cage = '" + base64.b64encode(data).decode() + "';", file=out)
