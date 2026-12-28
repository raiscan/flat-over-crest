"""Kitami Leek in clay: the small one among the trucks, really a big van on tall tyres. The joke: its back is a market stall, striped awning and all, and the vegetables are fresh. python3 leek.py"""
import truckkit as K
from truckkit import *
K.R, K.WT, K.RR = .60, .36, .275
b = Truck('leek'); add, two = b.add, b.two; YW, ZF = 1.70, 1.16; AX = dict(F=YW, R=-YW)
wheels_(b, AX, .93); under(b, AX, ZF, engines=False, ends=(-2.55, 2.25)); motor(b, .10, 1.10, .60, .13, .80)
# ---- the cab: round at every corner, like its little brother with the turnips
arch = lambda x, y, z: np.hypot(y - YW, z - .68) - .83; CB = lambda x, y, z: carve(box(x, y - 1.76, z - 2.02, 1.03, .80, .90, .30), np.maximum(arch(x, y, z), .50 - x), .04)
cabin(b, CB, (.90, 2.62, 1.08, 1.05, 2.97), pane(.80, .34, .17, (0, 2.36)), pane(.40, .30, .12, (1.70, 2.36)), marks=[('paint2', lambda x, y, z: z - 1.77, None)], lines=[(lambda x, y, z: poly(y, z, pane(.48, .72, .14, (1.70, 2.10))), lambda x, y, z: x > .8, .010)], start=2.1)
for p, r in (((.66, 2.5, 1.70), .135),): q, n = seat(CB, p); lamp(b, q + n * .012, (n[0] * .4, 1, .0), r)
q = straight(CB, pane(.25, .075, .07, (0, 1.66)), 2.3, 1); add('cab/dark', (np.concatenate([q + (0, .004, 0), [q.mean(0) + (0, .006, 0)]]), np.array([(i, (i + 1) % len(q), len(q)) for i in range(len(q))]), None)); add('cab/chrome', ring_tube(q, .013, 8)); add('cab/alu', *[slab(rrect(.23, .006, .003), .02, frame((0, 2.575, 1.66 + d), (1, 0, 0), (0, 0, 1)), .002) for d in (-.035, 0, .035)])      # a small mouth
wipers(b, CB, 2.05, 2.1); glasses(b, 2.46, 2.36, 1.24, high=.20, foot=.96); add('cab/metal', bar([(-.98, 2.30, 1.18), (-.98, 2.66, 1.18), (.98, 2.66, 1.18), (.98, 2.30, 1.18)], .048, .12, 7, 14)); two('cab/red', hose([(.42 + .05 * np.cos(t), 2.72 + .06 * np.sin(t), 1.18) for t in np.linspace(0, 2 * PI, 20)], .016, 8)); number(b, (1.031, 1.70, 1.86), .20, .14); two('cab/amber', turn_on([(.040, 0), (.034, .012), (.0002, .016)], seat(CB, (.90, 2.40, 1.70), .0)[0], (.5, 1, 0), 18)); skid(b.add, [(2.64, 1.14), (2.48, .92), (2.15, .88)], .50, 0, 'frame/metal', .01)
driver(b, .48, 1.62, 1.98)
# ---- the stall: floor, boards, posts
add('bed/wood', block((0, -.90, 1.26), (1.06, 1.66, .035), .008)); two('bed/wood', *[block((1.05, -.90, z), (.016, 1.65, .060), .005) for z in (1.38, 1.53, 1.68)]); add('bed/wood', *[block((0, y, z), (1.05, .016, .060), .005) for y in (-2.545, .745) for z in (1.38, 1.53, 1.68)]); two('bed/metal_dark', *[block((1.072, y, 1.50), (.012, .030, .26), .004) for y in (-2.40, -1.40, -.40, .60)]); two('bed/wood', *[box_bar([(1.02, y, 1.25), (1.02, y, 2.98)], .030, .030, .006) for y in (-2.48, .68)]); two('bed/wood', box_bar([(1.02, -2.50, 2.95), (1.02, .70, 2.95)], .025, .035, .006)); add('bed/wood', box_bar([(0, -2.50, 3.36), (0, .70, 3.36)], .025, .030, .006), *[box_bar([(-1.02, y, 2.95), (0, y, 3.36), (1.02, y, 2.95)], .022, .028, .005, (0, 1, 0)) for y in (-2.48, .68)])
N = 13; ya, yb = -2.72, .84; w = (yb - ya) / N; lip = .20
for i in range(N):
    y0 = ya + w * i; m = 'seat_a' if i % 2 else 'seat_b'; sec = [(-1.34, 2.965), (-1.30, 2.995), (-.66, 3.215 - .015), (0, 3.425), (.66, 3.215 - .015), (1.30, 2.995), (1.34, 2.965)]; add('awning/' + m, rings([[(x, y, z) for x, z in sec] + [(x, y, z - .010) for x, z in sec[::-1]] for y in (y0, y0 + w)])); sc = [(-w / 2, 0), (w / 2, 0)] + [(w / 2 * np.cos(q), -lip * .55 - lip * .5 * np.sin(q)) for q in np.linspace(0, PI, 9)]; two('awning/' + m, slab(sc[::-1], .008, frame((1.345, y0 + w / 2, 2.970), (0, 1, 0), (0, 0, 1)), .002))
for y in (ya + .02, yb - .02): add('awning/seat_b', slab([(-1.30, 2.985), (1.30, 2.985), (.65, 3.205), (0, 3.412), (-.65, 3.205)], .008, frame((0, y, 0), (1, 0, 0), (0, 0, 1)), .002))
# ---- today's goods, in crates that lean outwards, both sides
def crate(y, x, z, fill, lean=.42, half=.235):
    f = lambda m: turned(m, -lean, (0, 1, 0), V(x, y, z)); g = Truck('g')
    for k in (-1, 1): g.add('goods/wood', *[f(block((x + k * .19, y, z + h), (.007, half, .032), .003)) for h in (.04, .12)], *[f(block((x, y + k * half, z + h), (.19, .007, .032), .003)) for h in (.04, .12)])
    g.add('goods/wood', f(block((x, y, z), (.19, half, .008), .003))); r = np.random.RandomState(int(abs(y) * 100) + 3)
    if fill == 'leek':
        for i in range(9): a, c = x - .15 + .30 * (i % 3) / 2, y - .15 + .15 * (i // 3); t = V(.05 * r.randn(), .03 * r.randn(), .36); g.add('goods/tile', hose([V(a, c, z + .02), V(a, c, z + .14), V(a, c, z + .22) + t * .1], [.026, .024, .026], 10)); g.add('goods/husk', *[hose(flow([V(a, c, z + .21), V(a, c, z + .30) + t * .4 + V(.02 * k, .02 * (k % 2), 0), V(a + .05 * k, c + .06 * (k % 2 - .5), z + .47) + t * .3], 8), np.linspace(.022, .006, 8), 8, flat=((np.cos(k), np.sin(k), 0), .4)) for k in (-1, 0, 1)])
    else:
        col, rr, n = dict(cabbage=('husk', .098, (2, 2)), carrot=('carrot', .030, (3, 7)), turnip=('turnip', .060, (3, 4)), tomato=('tomato', .046, (4, 5)), potato=('potato', .055, (3, 4)))[fill]
        for i in range(n[0]):
            for j in range(n[1]):
                for lay in (0, 1):
                    if lay and (i == n[0] - 1 or j == n[1] - 1): continue
                    p = V(x - .19 + .38 * (i + .5 + .5 * lay) / n[0], y - half + 2 * half * (j + .5 + .5 * lay) / n[1], z + .035 + rr * (1 + 1.35 * lay) + .012 * r.rand())
                    if fill == 'carrot': g.add('goods/carrot', f(turn_on([(.0002, -.09), (.012, -.05), (.026, .04), (.024, .075), (.0002, .085)], p + V(0, 0, .02), (1, .1 * r.randn(), .05), 9))); g.add('goods/husk', f(turn_on([(.006, 0), (.016, .06), (.0002, .09)], p + V(.08, 0, .024), (1, .2 * r.randn(), .3), 7)))
                    else:
                        g.add('goods/' + col, f(egg(p, rr, rr * (1.25 if fill == 'potato' else 1), rr * .92, 14, 9)))
                        if fill == 'cabbage': g.add('goods/husk', *[f(turned(egg(p + V(0, 0, -.01), rr * 1.12, rr * .75, rr * .45, 12, 7), .5, (np.cos(q), np.sin(q), 0), p)) for q in (0, 2.1, 4.2)])
                        if fill == 'turnip': g.add('goods/tile', f(egg(p - V(0, 0, rr * .35), rr * .93, rr * .93, rr * .75, 12, 8))); g.add('goods/husk', f(turn_on([(.004, rr * .8), (.012, rr * 1.5), (.0002, rr * 1.9)], p, (.3, .2, 1), 6)))
    for k, v in g.P.items(): b.P.setdefault(k, []).extend(v); b.P[k].extend(flip(m) for m in v)
for i, f in enumerate(('leek', 'carrot', 'cabbage', 'tomato', 'turnip', 'potato')): crate(-2.24 + .52 * i, .80, 1.80, f)
for i, f in enumerate(('cabbage', 'leek', 'turnip', 'cabbage', 'leek', 'carrot')): crate(-2.24 + .52 * i, .42, 2.08, f)
two('bed/wood', block((.80, -.94, 1.62), (.03, 1.58, .16), .004), block((.42, -.94, 1.90), (.03, 1.58, .16), .004)); two('goods/white', *[slab(rrect(.060, .040, .006), .006, frame((1.03, -2.24 + .52 * i, 1.83), (0, 1, 0), unit((-.3, 0, 1))), .001) for i in range(6)])
# ---- the scales swing from the awning
s0 = V(1.13, .46, 2.86); two('scales/brass', rod(s0, s0 - V(0, 0, .12), .006, 8), moved(lathe([(.0002, -.028), (.095, -.026), (.105, -.018), (.105, .018), (.095, .026)], (0, 0, 0), 0, 40), s0 - V(0, 0, .22))); two('scales/white', moved(lathe([(.093, .027), (.0002, .028)], (0, 0, 0), 0, 36), s0 - V(0, 0, .22))); two('scales/red', rod(s0 + V(.031, 0, -.22), s0 + V(.031, .045, -.165), .004, 6)); two('scales/metal', *[rod(s0 - V(0, 0, .32), s0 + V(.10 * np.cos(q), .10 * np.sin(q), -.52), .0025, 5) for q in (.5, 2.6, 4.7)], moved(lathe([(.0002, -.05), (.07, -.035), (.115, .0), (.118, .003), (.112, .004), (.07, -.028), (.0002, -.043)], (0, 0, 0), 2, 36), s0 - V(0, 0, .52)))
fuel(b, -.95, -.25, .84, .90, .20); tail_(b, -2.58, 1.20, .92, 'bed', (.93, -2.42, .80)); two('exhaust/chrome', hose(flow([(.60, .05, .98), (.86, .20, .90), (.98, .50, .92), (1.02, .78, .98)], 24), .055, 18, caps=False)); [two('exhaust/' + k, m) for k, m in zip(('chrome', 'dark'), mouth((1.02, .78, .98), (.14, .98, .2), .055, .06, .004))]
b.save()
