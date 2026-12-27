"""Do the tubes of the cage stay inside the body over their whole length? python3 art/rx/struts.py car_x   says how much air each leg has to skin and glass, and where it is least"""
import os, re, sys
import numpy as np
H = os.path.dirname(os.path.abspath(__file__)); C = os.path.join(H, '..', sys.argv[1]); sys.path.insert(0, C); import design as D, claykit as CK
s = open(C + '/interior.py').read(); i = s.index('C_.cage(b,'); k, n = i + 7, 0
while True:
    n += s[k] in '([{'; n -= s[k] in ')]}'; k += 1
    if n == 0: break
def cage(b, hoop, legs, bars=(), r=.0190, inset=.050):
    f = lambda P: np.maximum(D.F(np.abs(P[:, 0]), P[:, 1], P[:, 2]), D.CAB(np.abs(P[:, 0]), P[:, 1], P[:, 2]))
    for name, W in [('hoop', hoop)] + [('leg %d' % (j + 1), w) for j, w in enumerate(legs)]:
        Q = np.array([tuple(p) for p in CK.stick(D.CAB, W, -inset)]); P = np.concatenate([a + (c - a) * np.linspace(0, 1, 40)[:, None] for a, c in zip(Q, Q[1:])]); v = f(P); v = np.where(P[:, 2] > getattr(D, 'BELT', .8), v, -9); j = v.argmax(); print('%-6s %-6s %s %.0f mm of air at' % (sys.argv[1], name, 'ok   ' if -v[j] > r + .004 else 'WRONG', 1000 * (-v[j] - r)), P[j].round(2).tolist())
    for j, w in enumerate(bars):
        Q = np.array(w, float); P = np.concatenate([a + (c - a) * np.linspace(0, 1, 40)[:, None] for a, c in zip(Q, Q[1:])]); v = D.CAB(np.abs(P[:, 0]), P[:, 1], P[:, 2]); q = v.argmax()
        if -v[q] < r: print('%-6s bar %d  WRONG %.0f mm of air at' % (sys.argv[1], j + 1, 1000 * (-v[q] - r)), P[q].round(2).tolist())
eval('cage(None,' + s[i + 10:k])
