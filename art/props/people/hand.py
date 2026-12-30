"""The one right hand all spectators share, straight from the CC0 base mesh: blender -b --factory-startup -P hand.py -- OUT.json
Corners in the hand's own axes (metres): from the wrist, x to the thumb's side, y along the middle finger's knuckle, z out of the palm.
thin.ts makes hand.json out of it, src/gfx/props/grip.ts bends it."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import hm

out = sys.argv[sys.argv.index('--') + 1]
base = hm.Base(); v = base.body(gender=1., age=.55, muscle=.55, weight=.5, height=.5)
J = lambda n: base.joint(v, 'r-' + n)
unit = lambda a: a / np.linalg.norm(a)
wrist, knuckle = J('hand'), J('finger-3-1')
Y = unit(knuckle - wrist); across = J('finger-2-1') - J('finger-5-1'); X = unit(across - (across @ Y) * Y); Z = np.cross(X, Y)
place = lambda p: (np.asarray(p) - wrist) @ np.stack([X, Y, Z], 1) * .1  # decimetres
fingers = ['thumb', 'index', 'middle', 'ring', 'pinky']
bones = ['hand_r'] + [f'{f}_0{k}_r' for f in fingers for k in (1, 2, 3)]
W = np.stack([base.weights[:, base.bones.index(b)] for b in bones], 1); fore = base.weights[:, base.bones.index('lowerarm_r')]
along = place(v)[:, 1]; keep = (W.sum(1) > .02) | (fore > .5) & (along > -.075) & (v[:, 0] < -3)
faces = [(f, t) for f, t, g in zip(base.f, base.ft, base.grp) if g == 'body' and keep[f].all()]
used = sorted({i for f, _ in faces for i in f}); at = {i: n for n, i in enumerate(used)}
joints = [[0, 0, 0]] + [place(J(f'finger-{n + 1}-{k}')).tolist() for n in range(5) for k in (1, 2, 3)]
tips = [place(J(f'finger-{n + 1}-4')).tolist() for n in range(5)]
json.dump(dict(position=place(v[used]).round(6).tolist(), weights=W[used].round(4).tolist(), fore=fore[used].round(4).tolist(),
               quads=[[at[i] for i in f] for f, _ in faces], uv=[[base.t[i].round(6).tolist() for i in t] for _, t in faces],
               joints=joints, tips=tips, elbow=place(J('elbow')).tolist()), open(out, 'w'))
print(len(used), 'corners', len(faces), 'faces; hand', round(float(np.linalg.norm(place(J('finger-3-4')))), 4), 'm long; elbow', place(J('elbow')).round(4))
for n, p in enumerate(joints): print(n, bones[n], np.round(p, 4))
print('tips', np.round(tips, 4).tolist())
