"""Do the shut lines close? Lists the pieces of a car's skin and what becomes of them, without Blender: python3 art/rx/pieces.py car_u [cell]"""
import os, sys
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(H, '..', sys.argv[1])); import design as D; import numpy as np
def pieces(T, n):
    lab = np.arange(n)
    while True:
        old = lab.copy(); np.minimum.at(lab, T.ravel(), np.repeat(lab[T].min(1), 3)); lab = lab[lab]
        if (lab == old).all(): return np.unique(lab[T[:, 0]], return_inverse=True)[1]
for name, (P, T, _) in D.body(float(sys.argv[2]) if len(sys.argv) > 2 else D.CELL).items():
    _, first, inv = np.unique(np.round(P, 6) + 0.0, axis=0, return_index=True, return_inverse=True); P, T = P[first], inv.ravel()[T]; lab = pieces(T, len(P))
    for i in range(lab.max() + 1):
        t = T[lab == i]; p = P[np.unique(t)]
        if len(t) > 60: print('%-10s %7d  %s .. %s  %s' % (name, len(t), p.min(0).round(2), p.max(0).round(2), (D.PANELS(name, p.mean(0), p.min(0), p.max(0)) or ['-'])[0]))
for g in sys.argv[3:]:                                                       # and where a line leaks: ... car_v .016 C.DOOR    (a function of y and z in the clay): the shortest way from inside to outside, and where it crosses
    from collections import deque
    f = eval(g, dict(C=D.C)); P, T, _ = D.body(float(sys.argv[2]))['paint']; T = T[P[T].mean(1)[:, 0] > .15]; c = P[T].mean(1); v = f(c[:, 1], c[:, 2]); at = {}
    for k, t in enumerate(T):
        for q in t: at.setdefault(q, []).append(k)
    a = int(np.argmin(v)); far = v > .05; came = {a: a}; todo = deque([a]); end = None
    while todo and end is None:
        k = todo.popleft()
        for q in T[k]:
            for n in at[q]:
                if n not in came:
                    came[n] = k; todo.append(n)
                    if far[n]: end = n; break
            if end is not None: break
    if end is None: print(g, 'closed'); continue
    way = [end]
    while came[way[-1]] != way[-1]: way.append(came[way[-1]])
    print(g, 'LEAKS at', [tuple(c[k].round(3)) for k, n in zip(way, way[1:]) if (v[k] > 0) != (v[n] > 0)], 'from', c[a].round(2), 'to', c[end].round(2))
