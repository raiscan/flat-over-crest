"""From clay to car (plain Python with numpy): what the real rallycross cars share in their design.py. The shapes themselves stay in ../rx_clay, one file per car, as they were approved."""
from claykit import *

# what the colours of the clay become: material, and where a material has several, which of its plain colours
REAL = dict(chrome='metal_bright/chrome', metal='metal_bright/silver', metal_dark='metal_dark', trim='trim', dark='underbody', strap='interior/tan', red='caliper', white='lamp_reverse', amber='lamp_indicator', taillamp='lamp_tail', eye='lamp_glass', lampbed='lamp_reflector', gold='metal_bright/gold', rim='rim', card='interior/card', wood='interior/wood', fan='metal_bright/gold', wing='paint', root='interior/cream', crown='interior/three', leaf='interior/green')
W4N = ('FL', 'FR', 'RL', 'RR')


def real(bits, change=None):
    """bits(add) of the clay -> {'node/material/colour': solids}, without its wheels; change: other words for some keys 'node/material', or for a node wherever it stands"""
    P, out = {}, {}; bits(lambda k, *m: P.setdefault(k, []).extend(m))
    for key, ms in P.items():
        if key.startswith('wheel_'): continue
        node, mat = (change or {}).get(key, key).split('/', 1); node = (change or {}).get(node, node); mat = REAL.get(mat, mat); node = 'lamps_glass' if mat == 'lamp_glass' and node == 'lamps' else node; out.setdefault(node + '/' + mat, []).extend(map(outward, ms))
    return out


def rubber(lo, hi): return dict(tris=min(900, 60 + 125 * 2 * float(sum(np.subtract(hi, lo)))), fold=0)      # the rubber round a window: triangles by the length of its edge, or the long band along the sills takes them all
def edge_of_screen(D, x, level):
    """the lowest point of the skin at x where the outline of the windscreen is `level` away (negative: on the glass)"""
    y, z = np.meshgrid(np.arange(D.SCREEN_Y - .10, D.SCREEN_Y + .75, .002), np.arange(getattr(D, 'BELT', .8), D.BOX[4], .002)); X = 0 * y + abs(x); f = D.F(X, y, z); on = (np.abs(f) < .0025) & (D.SCREEN(X, y, z) < level); i = np.flatnonzero(on.ravel()); i = i[z.ravel()[i] < z.ravel()[i].min() + .003]; i = i[y.ravel()[i] < y.ravel()[i].min() + .012]
    return x, float(y.ravel()[i].mean()), float(z.ravel()[i].mean())


FRAMES = (.015, .0075, .0065, .010)                                          # steps along a window, how deep its outer ring and the strip of lining lie, and how much wider the strip is. Two cars were built before these were settled, and keep theirs
def window_loops(D, out=.0165, deep=.0205):
    """for every window three smooth rings of points: on the glass, 19 mm inside its outline; as far in as the headlining; and 9 mm outside the outline, on the headlining. The band between them hides the cut edges of rubber and paint from the driver.
    Then three rings more, for a strip of lining round it: thinning leaves gaps there, above all on narrow pillars. It lies 6 mm nearer to the driver, for a thinned lining cuts the corners of a round roof"""
    import skin as K; step, d0, d1, more = getattr(D, 'FRAMES', FRAMES)
    P, T = K.net(D.F, *D.BOX, .014); k = (D.GLASS(*P[T].mean(1).T) < .03) & (P[T].mean(1)[:, 2] > getattr(D, 'BELT', .8)); P, T, _, inn = K.cut(P, T[k], np.zeros(k.sum(), int), lambda q: D.GLASS(*q.T) + out, D.F); T = T[inn]
    P = np.concatenate([P, P * (-1, 1, 1)]); T = np.concatenate([T, T[:, ::-1] + len(P) // 2]); _, first, inv = np.unique(np.round(P, 5) + 0., axis=0, return_index=True, return_inverse=True); P, T = P[first], inv.ravel()[T]
    E = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); _, inv, n = np.unique(np.sort(E, 1), axis=0, return_inverse=True, return_counts=True); E = E[n[inv.ravel()] == 1]; nxt = {}; [nxt.setdefault(a, []).append(b) for a, b in E.tolist()]; rings = []
    while nxt:
        a = next(iter(nxt)); L = [a]
        while a in nxt:
            b = nxt[a].pop(); nxt[a] or nxt.pop(a); a = b; L.append(a)
            if a == L[0]: break
        V = P[L]; s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(V, axis=0), axis=1))])
        if s[-1] < .5 or L[-1] != L[0]: continue
        at = np.linspace(0, s[-1], int(s[-1] / step) + 1)[:-1]; V = np.stack([np.interp(at, s, V[:, i]) for i in range(3)], 1); V = V * .5 + (np.roll(V, 1, 0) + np.roll(V, -1, 0)) * .25; A = V * (np.sign(V[:, :1]) * (1, 0, 0) + (0, 1, 1)); side = np.where(V[:, :1] < 0, -1, 1) * (1, 0, 0) + (0, 1, 1); A = np.abs(V) * (1, 0, 0) + V * (0, 1, 1)
        even = lambda q, k=3: q if not k else even(q * .5 + (np.roll(q, 1, 0) + np.roll(q, -1, 0)) * .25, k - 1); unit_ = lambda q: q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-9); n = unit_(even(K.grad(D.CAB, A) * side)); along = np.roll(V, -1, 0) - np.roll(V, 1, 0); t = unit_(even(np.cross(along, n))); g = lambda q: D.GLASS(np.abs(q[:, 0]), q[:, 1], q[:, 2])
        t = t * (1 if (g(V + t * .01) - g(V)).mean() > 0 else -1); d = (deep + D.CAB(*A.T))[:, None]; w = np.full((len(V), 1), out + .009)
        for _ in range(6): w = np.clip(w + .009 - g(V + t * w)[:, None], out + .009, 3.2 * out)      # farther out in the corners
        def lay(q, depth):                                                   # onto the skin, `depth` below it
            for _ in range(3): a = np.abs(q) * (1, 0, 0) + q * (0, 1, 1); k = K.grad(D.CAB, a); q = q - k * np.where(q[:, :1] < 0, (-1, 1, 1), (1, 1, 1)) * ((D.CAB(*a.T) + depth) / np.maximum((k * k).sum(1), .2))[:, None]
            return q
        w = even(w, 1); far = np.zeros(len(V)); go = np.ones(len(V), bool); last = g(V + t * w)
        for q in np.arange(.004, .037, .004): now = g(lay(V + t * (w + q), deep)); go &= now > last + .0002; last = now; far = np.where(go, q, far)      # at most as far as the middle between two windows
        far = np.minimum(even(far[:, None], 2), far[:, None] + .004) + more; rings.append((V - n * .005, V - n * d + t * .002, lay(V + t * w, deep + d0), lay(V + t * (w - .012), deep + d1), lay(V + t * (w + far * .5), deep + d1), lay(V + t * (w + far), deep + d1)))
    return rings


FREE_EDGES = True                                                           # ../shell/body.py
def four(**k): return {'%s_%s' % (n, t): v for n, v in k.items() for t in W4N}
def nodes(*own, but=()): return [n for n in [*own, 'glass', 'lamps', 'lamps_glass', 'interior', 'steering_wheel', 'hands', 'needle_rpm', 'needle_speed', *['wheel_' + t for t in W4N], *['caliper_' + t for t in W4N], *['flap_' + t for t in W4N], 'wiper_L', 'wiper_R', 'underbody', 'crew_driver', 'seat_codriver', 'crew_codriver'] if n not in but]
OWN = {'_lod1': dict(seat_codriver=520, crew_codriver=1400), '_lod2': dict(seat_codriver=150, crew_codriver=420)}      # triangles of their own (../car_p/build.py): the rest of the car stays as it is without them
def shares(own1, own2):
    """which part of the triangles of the simpler models goes to which node"""
    return {'_lod1': dict(glass=2.0, lamps=5, lamps_glass=1.0, interior=9, steering_wheel=1.4, hands=.6, needle_rpm=.05, needle_speed=.05, wiper_L=.35, wiper_R=.35, underbody=5, crew_driver=4, **four(wheel=5.7, caliper=.4, flap=.2), **own1),
            '_lod2': dict(glass=2.0, lamps=4, lamps_glass=.8, interior=4, steering_wheel=.8, hands=.15, needle_rpm=.05, needle_speed=.05, wiper_L=.2, wiper_R=.2, underbody=4, crew_driver=3.6, **four(wheel=4.4, caliper=.15, flap=.15), **own2)}
