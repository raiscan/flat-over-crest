"""What of the skin comes close to the tyres? python3 art/rx/near.py car_u [cell]: the nearest points of every label, in cm"""
import os, sys
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(H, '..', sys.argv[1])); import design as D; import numpy as np
two = lambda v: v if isinstance(v, (tuple, list)) else (v, v); TR, W, R = two(D.TRACK), getattr(D, 'WIDTHS', (D.TW, D.TW)), getattr(D, 'RADII', (D.RT, D.RT)); S = {k: v[0] for k, v in D.body(float(sys.argv[2]) if len(sys.argv) > 2 else .012).items()}
for k, ms in D.bits().items(): S.setdefault(k, np.concatenate([m[0] for m in ms]))
for i, s in enumerate((1, -1)):
    for k, P in S.items():
        if k.startswith('flap'): continue
        P = P[P[:, 0] > 0]
        if not len(P): continue
        dx = np.maximum(np.abs(P[:, 0] - TR[i]) - W[i] / 2, 0); q = np.hypot(P[:, 1] - s * D.YW, P[:, 2] - R[i]); d = np.hypot(dx, np.maximum(q - R[i], 0)); d = np.where(q < .22 * R[i] / .33 + .02, 9, d); j = int(np.argmin(d))
        if d[j] < .04: print('front' if s > 0 else 'rear ', '%-26s' % k, '%.1f cm at' % (100 * d[j]), P[j].round(3))
