"""Things people (and weaver birds) have built on the plains, in the format of the game's other props.
assets/props/homes-savanna.glb  cabin, barn: round clay huts under thatch, a small one and a large one with a veranda
assets/props/savanna.glb        weavers: a bare thorn tree with four common nests in its forks and many hanging ones; lookout: a hide on stilts;
                                truck: an open car for looking at animals, of no real make; canoe: a dug-out on the bank; balloon0, balloon1
Run from the root of the checkout: python art/place_savanna/props.py"""
import sys
from math import cos, pi, sin, sqrt, tau
from pathlib import Path
from random import Random

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'art/props'))
from dressing import stalks
from materials import *
from mesh import Mesh, rgb, save_glb, unit
from vehicles import sheet, steps, tyre


def lerp(a, b, t):
    return a + (b - a) * t


def lathe(m, at, profile, sides, mat, col, *, along=1., round_=None, wob=0., rng=None, tones=None, eave=None):
    """A surface turned about the vertical through `at`: profile = (radius, height) from below upwards (or from inside outwards: then it looks down).
    The picture's grain runs along the profile, as thatch does. tones: brightness of every row."""
    x, y, z = at
    points, uvs, cols, gone = [], [], [], 0.
    bumps = [1 + (rng.uniform(-wob, wob) if wob else 0) for _ in range(sides)]
    around = round_ or max(1, round(max(r for r, _ in profile) * tau / 1.1))
    c = rgb(col)
    for i, (r, h) in enumerate(profile):
        if i:
            gone += sqrt((r - profile[i - 1][0]) ** 2 + (h - profile[i - 1][1]) ** 2)
        for k in range(sides + 1):
            th, f = tau * (k % sides) / sides, bumps[k % sides]
            # The lower ring seats on the roof lining. The cut ends of the next one are ragged.
            offset = f - 1 if 0 < i < len(profile)-1 else 0
            rise = offset*r*.62
            if eave is not None and h > eave:
                # A sheaf hangs a little lower between rafters. Both courses follow the same edge.
                rise += min(.043, r*.026) * (sin(4*th+2*h) + .44*cos(7*th-.9*h))
            points.append((x + r * (1 + offset) * cos(th), y + h + rise, z + r * (1 + offset) * sin(th)))
            uvs.append((gone * along, k / sides * around))
            t = (tones[i] if tones else 1.) * (1 + (f-1)*7)
            cols.append(tuple(q * t for q in c))
    m.grid(points, uvs, len(profile), sides, mat, cols)


def thatch(m, rng, at, eave, top, sides, layers, lod, tone=1.):
    """Overlapping courses of grass. Keep the dark cuts between the sheaves even at a distance."""
    (re, ye), (rt, yt) = eave, top
    join = (re - .051, ye - .16)
    for i in range(layers):
        a, b = i / layers, (i + 1) / layers
        r0, y0, r1, y1 = lerp(re, rt, a), lerp(ye, yt, a), lerp(re, rt, b), lerp(ye, yt, b)
        col = tuple(q * tone for q in rgb(('dfbd80', 'e7ce96', 'd2b57f', 'e7c486')[i % 4]))
        # Each course ends exactly where the underside of the next starts.
        lip = (r0, y0 - (.03 if i == 0 else .012))
        end = (r1 - .019, y1 - .077) if i+1 < layers else (rt, yt)
        lathe(m, at, [join, lip, end], sides, STRAW, col, along=1.4,
              wob=.013 if i == 0 else .008, rng=rng, tones=(.47, .98, .78), eave=ye)
        join = end
    if lod < 2:
        def lip():
            th = rng.uniform(0, tau)
            return (at[0] + cos(th) * (re - .03), at[1] + ye - .06 - rng.random() * .05, at[2] + sin(th) * (re - .03)), unit((cos(th) * .5, -.55, sin(th) * .5))
        stalks(m, rng, lip, (0, 0, 0), (110, 27)[lod], long=(.10, .26), wide=(.012, .019)[lod], spread=.45)


def pot(m, at, r, lod, col):
    """A water jar, chalk slip round the shoulder and a turned lip."""
    n = (10, 5)[lod]
    profile = [(.45, -.61), (.86, .38), (1., .98), (.48, 1.61), (.59, 1.82)]
    lathe(m, at, [(a*r, b*r) for a, b in profile], n, PLASTER, col, round_=2, tones=(.52, .87, 1., 1., .77))
    if lod == 0:
        lathe(m, at, [(.946*r, 1.06*r), (.852*r, 1.17*r)], n, PLASTER, 'f0c88d')
    x, y, z = at
    m.poly([(x + cos(tau*k/n) * r*.55, y + r*1.805, z - sin(tau*k/n) * r*.55) for k in range(n)], PLAIN, '271911')


def clay_wall(m, big, lod, radius, height, dw, dh):
    """A tapered wall with the door and vents cut right into it. Its paint follows the same uneven edge."""
    wash, foot, ink = ('ecd2a0', 'b25733', '43322e') if big else ('d88d58', '934328', '693023')
    lime = 'ffe7bb'
    door = dw * .5 / radius
    centers = ((1.46, pi, tau - 1.46) if big else (2., tau - 2.)) if lod < 2 else ()
    vents = [(a - .30/radius, a + .30/radius) for a in centers]
    step = (tau / (32 if big else 28), tau / 18, tau / 10)[lod]

    def at(a, y, inset=0.):
        r = radius * (1.016 - .015*y + .007*sin(5*a) + .003*sin(13*a)) - inset
        return r*sin(a), y, -r*cos(a)

    def band(angles, low, high, col, bottom=1., top=1.):
        points, uv, colors, faces, normals = [], [], [], [], []
        for k, a in enumerate(angles):
            for y, shade in ((low, bottom), (high, top)):
                points.append(at(a, y))
                uv.append((a*radius / 1.45, -y / 1.45))
                colors.append(tuple(q * shade * (1 + .055*sin(a*7 + .7)) for q in rgb(col)))
                normals.append((sin(a), .035, -cos(a)))
            if k:
                j = 2*k
                faces.extend(((j-2, j-1, j+1), (j-2, j+1, j)))
        m.poly(points, PLASTER, colors, uv=uv, faces=faces, normals=normals)

    def recess(a, b, low, high, door=False):
        opening = [(a, low), (a, high), (b, high), (b, low)]
        outer = [at(u, y) for u, y in opening]
        inner = [at(u, y, .22) for u, y in opening]
        m.patch(inner, WOOD, '281b17')
        for j, col in enumerate((foot, '6e3d28', foot, wash)):
            m.patch([outer[j], outer[(j+1)%4], inner[(j+1)%4], inner[j]], PLASTER, col)
        if not door and lod == 0:
            for f in (.28, .50, .72):
                u = lerp(a, b, f)
                m.beam(at(u, low-.04, .11), at(u, high+.04, .11), .023, .026, BARK, 'ad845b', sides=4, closed=False)
            m.beam(at(a-.04, high, -.015), at(b+.04, high, -.015), .051, .040, BARK, '977451', sides=5, cap=END)

    all_angles = [door]
    for a, b in [*vents, (tau-door, tau-door)]:
        start = all_angles[-1]
        n = max(2, round((a-start) / step))
        angles = [lerp(start, a, i/n) for i in range(n+1)]
        band(angles, .94, height, wash, 1., .69)
        all_angles.extend(angles[1:])
        if b > a:
            top = height - .49
            band([a, b], top, height, wash, .84, .69)
            recess(a, b, .94, top)
            all_angles.append(b)
    band(all_angles, -.70, .48, foot, .48, .96)
    if lod < 2:
        # Chalk outlines around the red and charcoal triangles. Each one shares its edge with the clay.
        band(all_angles, .48, .54, lime)
        band(all_angles, .87, .94, lime)
        for i, (a, b) in enumerate(zip(all_angles, all_angles[1:])):
            quad = [(a, .54), (a, .87), (b, .87), (b, .54)]
            if i % 2:
                quad = quad[1:] + quad[:1]
            for pick, color in (((0, 1, 2), ink if (i+1)//2 % 2 else foot), ((0, 2, 3), lime)):
                ps = [quad[j] for j in pick]
                m.poly([at(u, y) for u, y in ps], PLASTER, color, uv=[(u*radius / 1.45, -y/1.45) for u, y in ps])
    else:
        band(all_angles, .48, .94, 'dbb37c')
    band([tau-door, tau+door], -.70, -.23, foot, .5, .65)
    band([tau-door, tau+door], dh, height, wash, .8, .65)
    recess(-door, door, -.23, dh, True)
    if lod == 2:
        return
    # A plank door stands partly open. The cloth on the other jamb falls into soft folds.
    x, z = dw/2, -radius
    for i in range(4):
        u = -x + dw*i*.14
        m.patch([(u, .04, z+.118), (u, dh-.06, z+.118), (u+.133*dw, dh-.06, z+.118), (u+.133*dw, .04, z+.118)],
                WOOD_RED, ('537672', '406463', '567970', '48655e')[i], ((0, 0), (1.6, 0), (1.6, .21), (0, .21)))
    for y in (.3, dh-.36):
        m.box(-.22*dw, y, z+.10, dw*.55, .067, .05, WOOD, 'ac8258')
    if lod == 0:
        m.beam((x-.48, dh-.038, z-.048), (x+.074, dh-.038, z-.048), .023, .019, BARK, 'bd9361', sides=4)
        def cloth(u, v):
            return (u, dh - .04 - (1.10 + .055*cos(14*u))*(1-v), z-.038 + .046*cos(33*u))
        for k in range(5):
            a, b = x - .078*k, x - .078*(k+1)
            for y, h, col in ((0, .13, 'be4e2c'), (.13, .19, 'efc789'), (.19, .24, '3a5c5b'), (.24, 1, 'ac4529')):
                m.poly([cloth(b, y), cloth(b, h), cloth(a, h), cloth(a, y)], CANVAS, col)
    m.masonry(0, -.055, z-.08, dw+.22, .24, .53, PLASTER, 'bd8152', tile=.85)


def drying_rail(m, radius, lod):
    """A short rail against the back of the smaller house. Indigo cloth hangs over both sides."""
    z = radius + .12
    for x in (-.71, .71):
        m.beam((x, -.2, z+.22), (x, 1.27, z), .043, .037, BARK, 'b48a62', sides=(5, 3)[lod], closed=False)
    m.beam((-.84, 1.24, z), (.85, 1.24, z), .043, .042, BARK, 'c9ab79', sides=(6, 4)[lod], cap=END)
    n = (9, 5)[lod]

    def edge(k, f):
        x = .55 - 1.12*k/n
        return (x + .042*f, 1.287 - f*(.94 + .045*cos(8*x)), z + .04 + .067*f + .042*sin(23*x)*f)

    for i in range(n):
        for a, b, col in ((0, .77, '345764'), (.77, .83, 'efce82'), (.83, .91, '984433'), (.91, 1., '486475')):
            m.patch([edge(i, b), edge(i, a), edge(i+1, a), edge(i+1, b)], CANVAS, col)
        if lod == 0:
            m.patch([edge(i+1, 1.), edge(i+1, 0), edge(i, 0), edge(i, 1.)], CANVAS, '3c5761')


def hut(big, lod):
    m, rng = Mesh(), Random(31 if big else 17)
    R, hw, re, ye, yt = (3.0, 2.05, 4.05, 1.72, 5.1) if big else (2.2, 1.80, 2.95, 1.50, 3.95)
    sides = (30, 18, 10)[lod]
    dw, dh = (1.05, 1.80) if big else (.86, 1.55)
    clay_wall(m, big, lod, R, hw, dw, dh)
    z = -R * 1.015
    for s in (-1, 1):
        m.beam((s*(dw/2+.025), -.3, z), (s*(dw/2+.025), dh+.06, z+.08), .074, .055, BARK, 'b18962', sides=(7, 5, 3)[lod], closed=False)
    m.beam((-dw/2-.16, dh+.05, z+.04), (dw/2+.16, dh+.05, z+.04), .068, .061, BARK, 'bb9369', sides=(7, 5, 3)[lod], cap=END)
    lathe(m, (0, 0, 0), [(R*.88, hw+.06), (re-.051, ye-.16)], sides, STRAW, '977f51', along=1.1)
    thatch(m, rng, (0, 0, 0), (re, ye), (.10, yt), sides, (5, 3, 2)[lod], lod, 1. if big else .93)
    lathe(m, (0, yt-.22, 0), [(.34, 0), (.20, .16), (.13, .34), (.04, .52)], (10, 7, 5)[lod], STRAW, 'dbc383', round_=2)
    if lod < 2:
        for k in range(4):
            a = tau*k/4 + .4
            m.beam((cos(a)*.16, yt-.10, sin(a)*.16), (-cos(a)*.10 + rng.uniform(-.05, .05), yt+.58, -sin(a)*.10), .023, .012, BARK, '99845f', sides=4, closed=False)
        if lod == 0:
            lathe(m, (0, yt, 0), [(.20, -.03), (.17, .068)], 10, STRAW, '60452e', round_=2)
        if big:
            for k in range(13):     # posts of the veranda, a gap before the door
                a = 1.5*pi + tau*(k+.5)/13
                x, u = cos(a)*(re-.32), sin(a)*(re-.32)
                head = (x+rng.uniform(-.05, .05), ye+.04, u+rng.uniform(-.05, .05))
                m.beam((x, -.5, u), head, .075, .056, BARK, 'bc986f', sides=(5, 4)[lod], closed=False, repeat=2)
                if lod == 0:
                    m.beam((head[0], ye-.29, head[2]), (head[0], ye-.17, head[2]), .067, .067, STRAW, 'e5c080', sides=5, closed=False)
        else:
            drying_rail(m, R, lod)
        if lod == 0:
            # Rafter tails where each pole props up the eaves.
            for k in range(13):
                a = 1.5*pi + tau*(k+.5)/13
                m.beam((cos(a)*R, hw-.12, sin(a)*R), (cos(a)*(re-.1), ye-.12, sin(a)*(re-.1)), .041, .033, BARK, 'b28d6c', sides=4, closed=False)
        s = 1 if big else -1
        pot(m, (s*1.22, 0, -R-.33), .26, lod, 'ba5936')
        pot(m, (s*1.71, 0, -R-.06), .19, lod, '8f4227')
        for k in range(7 if lod == 0 else 3):
            a = 1.5*pi - s*(.62+.042*k)
            m.beam((cos(a)*(R+.34), -.075, sin(a)*(R+.34)), (cos(a-.02*s)*(R+.05), 1.05+rng.uniform(-.2, .15), sin(a-.02*s)*(R+.05)), .045, .031, BARK, rng.choice(('b9a180', '987756', 'c6aa81')), sides=(5, 3)[lod], cap=END)
    return m


def ball_nest(m, rng, at, lod, big=1.):
    """a weaver's nest: a ball of green-gold grass on a string, its door a short tube that looks down"""
    x, y, z = at
    drop, r = rng.uniform(.12, .42), rng.uniform(.095, .135) * big
    col = rng.choice(('78714f', '857a58', '6d694a', '8d8263'))
    m.beam((x, y, z), (x + .01, y - drop, z), .006, .008, STRAW, '9c8a55', sides=3, closed=False)
    m.ellipsoid(x, y - drop - r, z, r, r * 1.22, r, STRAW, col, sides=(8, 5, 4)[lod], rows=(5, 4, 3)[lod])
    if lod < 2:
        m.beam((x + r * .55, y - drop - r * 1.2, z), (x + r * .72, y - drop - r * 2.35, z), r * .46, r * .40, STRAW, col, sides=(7, 5)[lod], closed=False)


def weavers(lod):
    """An old thorn tree that has given up its leaves to the birds: limbs that fork low, untidy lumps of straw wedged into the forks, nests hanging from every twig."""
    m, rng = Mesh(), Random(11)
    s = (9, 6, 4)[lod]
    wood = '8d7a66'
    m.beam((0, -.4, 0), (.03, .45, .01), .44, .31, BARK, wood, sides=s, closed=False)
    m.beam((.03, .45, .01), (.17, 1.55, .08), .31, .27, BARK, wood, sides=s, closed=False, repeat=2)
    hang, forks = [], []
    for k in range(5):
        a = k * tau / 5 + rng.uniform(-.3, .3)
        r = rng.uniform(.13, .18)
        p = (.16 + cos(a) * .06, 1.42 + .05 * k, .08 + sin(a) * .06)
        q = (p[0] + cos(a) * rng.uniform(.75, 1.05), p[1] + rng.uniform(1.0, 1.45), p[2] + sin(a) * rng.uniform(.75, 1.05))
        m.beam(p, q, r, r * .80, BARK, wood, sides=max(3, s - 2), closed=False, repeat=2)
        forks.append((q, a))
        for j in range(3 if lod < 2 else 2):
            b = a + (j - 1) * rng.uniform(.55, .85)
            o, u = rng.uniform(.9, 1.5), rng.uniform(.75, 1.75)
            e = (q[0] + cos(b) * o, q[1] + u, q[2] + sin(b) * o)
            m.beam(q, e, r * .62, r * .30, BARK, wood, sides=max(3, s - 4), closed=False, repeat=2)
            hang.append(e)
            for w in range((3, 2, 1)[lod]):
                c = b + rng.uniform(-1., 1.)
                f = (e[0] + cos(c) * rng.uniform(.6, 1.35), e[1] + rng.uniform(-.10, .55), e[2] + sin(c) * rng.uniform(.6, 1.35))
                m.beam(e, f, r * .28, .012, BARK, wood, sides=3, closed=False)
                hang.append(tuple(lerp(e[i], f[i], rng.uniform(.45, .95)) for i in range(3)))
    # common nests: armfuls of straw stuffed between the limbs, each of another size and none of them round
    lumps = [(forks[0][0], .92, .70), (forks[2][0], 1.12, .66), (forks[3][0], .66, .46), ((.2, 3.0, .1), 1.05, .62)]
    n = (15, 10, 7)[lod]
    for (x, y, z), r, h in lumps:
        lean = (rng.uniform(-.22, .22), rng.uniform(-.22, .22))
        rows = [(-.50, .02, .36), (-.52, .60, .42), (-.44, .92, .58), (-.16, 1.04, .84), (.14, .90, 1.0), (.40, .72, 1.08), (.66, .40, 1.10), (.84, .02, 1.10)]
        ring = [1 + rng.uniform(-.20, .20) for _ in range(n)]
        rough = [[rng.uniform(-.13, .13) for _ in range(n)] for _ in rows]
        pts, uvs, cols, c = [], [], [], rgb(rng.choice(('75694d', '7e7254', '6d6148')))
        for i, (t, w, tone) in enumerate(rows):
            for k in range(n + 1):
                th, f = tau * (k % n) / n, ring[k % n] + rough[i][k % n]
                pts.append((x + lean[0] * t + cos(th) * r * w * f, y + .22 + h * t + (ring[(k + 3) % n] - 1 + rough[i][(k + 5) % n]) * .7 * (w > .3), z + lean[1] * t + sin(th) * r * w * f))
                uvs.append((i * .22, k / n * 5))
                cols.append(tuple(tone * v for v in c))
        m.grid(pts, uvs, len(rows), n, STRAW, cols)
        if lod < 2:
            for _ in range(7 if lod == 0 else 4):
                a, q, o = rng.uniform(0, tau), .055, r * .50 * sqrt(rng.random())
                m.poly([(x + cos(a) * o + cos(tau * j / 6) * q, y + .22 - h * .66, z + sin(a) * o + sin(tau * j / 6) * q) for j in range(6)], PLAIN, '120c07')

            def skin():
                a, t = rng.uniform(0, tau), rng.uniform(-.55, .75)
                w = r * 1.05 * sqrt(max(0, 1 - ((t + .1) / .95) ** 2))
                return (x + cos(a) * w, y + .22 + h * t, z + sin(a) * w), (cos(a) * .8, .15 if t > 0 else -.7, sin(a) * .8)
            stalks(m, rng, skin, (0, 0, 0), (260, 60)[lod], long=(.16, .52), wide=(.008, .02)[lod], spread=1.)
    for e in [h for i, h in enumerate(hang) if (i % 4, i % 2 == 0, i % 5 == 0)[lod]]:
        ball_nest(m, rng, (e[0] + rng.uniform(-.1, .1), e[1] - .01, e[2] + rng.uniform(-.1, .1)), lod, .92)
    return m


def lookout(lod):
    """A hide on stilts for looking out over the plain: poles, a deck, a rail, a thatched roof, a ladder at the back."""
    m, rng = Mesh(), Random(9)
    s, pole = (8, 6, 4)[lod], 'b19974'
    h, w = 2.70, 1.45
    for x in (-w, w):
        for z in (-w, w):
            m.beam((x * 1.12, -.6, z * 1.12), (x * .98, 4.73, z * .98), .098, .072, BARK, pole, sides=s, closed=False, repeat=3)
    for x in (-w, w):
        m.beam((x * 1.07, h - .12, -w * 1.25), (x * 1.07, h - .12, w * 1.25), .070, .064, BARK, '957f66', sides=s, cap=END)
        if lod < 2:
            m.beam((x * 1.10, .35, -w * 1.10), (x * 1.04, h - .35, w * 1.04), .042, .038, BARK, pole, sides=5, closed=False)
    if lod < 2:
        for z in (-w, w):
            m.beam((-w * 1.10, .35, z * 1.10), (w * 1.04, h - .35, z * 1.04), .042, .038, BARK, pole, sides=5, closed=False)
        for k in range(15):
            x = (k - 7) * .216
            m.box(x, h, rng.uniform(-.04, .04), .196, .045, w * 2.45, WOOD, rng.choice(('a08b6c', '917d60', 'ac9674')))
    else:
        m.box(0, h, 0, w * 2.2, .05, w * 2.4, WOOD, '9b8668')
    for y in (.48, .98):
        for a, b in (((-w, -w), (w, -w)), ((-w, -w), (-w, w)), ((w, -w), (w, w))):
            m.beam((a[0] * 1.02, h + y, a[1] * 1.02), (b[0] * 1.02, h + y, b[1] * 1.02), .036, .032, BARK, '9a8469', sides=(6, 4, 3)[lod], cap=END)
    if lod < 2:
        # Woven blinds hang in separate widths. The cut ends stop short of the boards.
        for a, b in (((-w, -w), (w, -w)), ((-w, -w), (-w, w)), ((w, -w), (w, w))):
            def screen(u, y):
                return lerp(a[0], b[0], u), h+y, lerp(a[1], b[1], u)

            panels = (5, 2)[lod]
            for i in range(panels):
                start, end = (i+.018)/panels, (i+.985)/panels
                low = .07 + .037 * sin(3.47*i)
                for bottom, top, color in ((low, .19, 'a7613f'), (.19, .24, 'ffdc97'), (.24, .94, ('d7b573', 'ccb07c')[i%2])):
                    ps = [screen(start, bottom), screen(start, top), screen(end, top), screen(end, bottom)]
                    uv = ((bottom, 4*start), (top, 4*start), (top, 4*end), (bottom, 4*end))
                    m.patch(ps, STRAW, color, uv)
                    m.patch(ps[::-1], STRAW, color, uv[::-1])
        for x in (-w, w):
            for z in (-w, w):
                m.beam((x*.95, 4.64, z*.95), (0, 5.34, 0), .059, .044, BARK, 'b49c74', sides=4, closed=False)
                if lod == 0:
                    for y in (2.54, 3.69):
                        q = 1.12 - (.6+y)*.14/5.33
                        m.beam((x*q, y-.076, z*q), (x*q, y+.076, z*q), .108, .105, STRAW, 'e5bf7a', sides=5, closed=False)
        for s_ in (-1, 1):
            m.beam((s_ * .26, -.2, w * 2.0), (s_ * .24, h + .75, w * 1.12), .034, .030, BARK, pole, sides=5, closed=False)
        for k in range(9):
            t = (k + .6) / 10.5
            z = lerp(w * 2.0, w * 1.12, (.2 + t * (h + .2)) / (h + .95))
            m.beam((-.31, t * (h + .2), z), (.31, t * (h + .2), z), .022, .020, BARK, 'a08a6d', sides=4, cap=END)
    n = (22, 14, 8)[lod]
    lathe(m, (0, 0, 0), [(.01, 5.35), (2.269, 4.56)], n, STRAW, '64512f', along=.9)
    thatch(m, rng, (0, 0, 0), (2.32, 4.72), (.025, 6.35), n, (4, 3, 2)[lod], lod)
    if lod == 0:
        lathe(m, (0, 6.0, 0), [(.395, .12), (.29, .20)], 10, STRAW, '856340', round_=2)
    return m


PAINTED, DUSTY = (.42, .43, .31), (.62, .50, .34)


def truck(lod):
    """An open car for looking at animals: high on its wheels, no doors, three benches one above the other, a canvas roof on a frame. No real make."""
    m = Mesh()
    half, nose, tail, wr = .86, -2.36, 2.30, .40
    axles = (-1.42, 1.36)

    def paint(p):
        t = max(0, min(1, 1 - (p[1] - .45) / .50))
        v = .80 + .20 * min(1, max(0, p[1] - .5) / .4)
        return tuple(lerp(a, b, t * .85) * v for a, b in zip(PAINTED, DUSTY))

    def panel(points, want):
        a, b, c, d = points
        sheet(m, lambda u, v: tuple(lerp(lerp(a[i], b[i], u), lerp(d[i], c[i], u), v) for i in range(3)), steps(0, 1, 2), steps(0, 1, (4, 2, 1)[lod]), PAINT, paint, want, smooth=False)
    # body: bonnet with its edges broken, wings over the wheels, a tub behind the screen
    for s in (-1, 1):
        w = s * half
        panel([(w, .62, -.98), (w, 1.12, -.98), (w, 1.08, nose + .10), (w, .84, nose + .10)], (s, 0, 0))
        panel([(w * .93, 1.18, -.98), (w * .93, 1.14, nose + .14), (w, 1.08, nose + .10), (w, 1.12, -.98)], (s, 1, 0))
        panel([(w, .56, -.98), (w, 1.02, -.98), (w, 1.02, -.18), (w, .56, -.18)], (s, 0, 0))
        panel([(w, .56, -.18), (w, 1.22, -.18), (w, 1.30, tail), (w, .66, tail)], (s, 0, 0))
        m.box(w * .99, 1.26, (tail - .18) / 2, .07, .06, tail + .16, PAINT, '6d6c50')
        for c in axles:
            for k in range((8, 5, 3)[lod]):      # a flat arch stands out over each wheel
                n = (8, 5, 3)[lod]
                a, b = pi * k / n, pi * (k + 1) / n
                r = wr + .13
                y = lambda q: min(wr + r * sin(q), .98)
                p, q = (c + r * 1.10 * cos(a), y(a)), (c + r * 1.10 * cos(b), y(b))
                out = w + s * .13
                m.patch([(w * .9, p[1], p[0]), (w * .9, q[1], q[0]), (out, q[1], q[0]), (out, p[1], p[0])][::s], RUBBER, '3a3833')
                m.patch([(w * .9, p[1] - .03, p[0]), (w * .9, q[1] - .03, q[0]), (out, q[1] - .03, q[0]), (out, p[1] - .03, p[0])][::-s], PLAIN, '121110')
            tyre(m, s * (half - .03), c, wr, .25, lod, .3 * s + c)
        m.box(w * .5, .55, 0, .08, .16, tail - nose - .5, PLAIN, '1d1b18')
        m.box(s * (half + .10), .50, -.02, .20, .05, 1.25, ZINC, '6f6a60')       # step
        for z in (-.92, .16, 1.24, tail - .06):
            m.beam((w * .97, 1.10, z), (w * .97, 2.42, z), .024, .024, PAINT, '55543f', sides=(6, 4, 3)[lod], closed=False)
        m.beam((w * .97, 2.42, -1.02), (w * .97, 2.42, tail + .02), .024, .024, PAINT, '55543f', sides=(6, 4, 3)[lod])
        m.box(w * .62, .98, nose + .045, .21, .21, .05, ZINC, '8d8b82')
        m.box(w * .62, .98, nose + .015, .165, .165, .02, HEADLAMP, 'ffffff')
        m.box(w * .90, .92, tail + .02, .10, .16, .04, TAILLAMP, 'ffffff')
    panel([(-half * .93, 1.18, -.98), (-half * .93, 1.14, nose + .14), (half * .93, 1.14, nose + .14), (half * .93, 1.18, -.98)], (0, 1, 0))
    panel([(-half, .66, nose + .10), (-half * .97, 1.10, nose + .10), (half * .97, 1.10, nose + .10), (half, .66, nose + .10)], (0, 0, -1))
    panel([(-half, .66, tail), (-half, 1.30, tail), (half, 1.30, tail), (half, .66, tail)], (0, 0, 1))
    m.box(0, .93, nose + .075, .74, .27, .04, GRILLE, '3c3b34')
    m.box(0, .62, nose - .10, half * 1.96, .16, .13, ZINC, '4a4943')
    m.box(0, .62, tail + .10, half * 1.96, .14, .12, ZINC, '4a4943')
    m.box(0, .52, .3, half * 1.9, .05, 4.0, PLAIN, '15130f')
    m.box(0, .60, .7, half * 1.94, .05, 3.0, PLAIN, '2b2720')
    # the screen lies folded on the bonnet; the wheel; three benches, each a little higher
    m.box(0, 1.215, -1.30, half * 1.7, .035, .55, GLASS, '4b5558')
    if lod < 2:
        for k in range(12 if lod == 0 else 8):
            n = 12 if lod == 0 else 8
            a, b = tau * k / n, tau * (k + 1) / n
            f = lambda t: (-.42 + .19 * cos(t), 1.30 + .165 * sin(t), -.60 + .10 * sin(t))
            m.beam(f(a), f(b), .014, .014, RUBBER, '2b2927', sides=4, closed=False)
        m.beam((-.42, 1.30, -.60), (-.42, 1.02, -.92), .020, .020, ZINC, '4a4844', sides=5, closed=False)
    for i, z in enumerate((-.22, .78, 1.72)):
        y = .98 + .17 * i
        m.box(0, y, z, half * 1.80, .13, .46, CANVAS, '6b4a33')
        m.box(0, y + .33, z + .25, half * 1.80, .52, .10, CANVAS, '74513a')
        m.box(0, (y + .55) / 2, z, half * 1.70, y - .60, .40, PLAIN, '1c1914')
    # the canvas: sags between the hoops
    sag = lambda u, v: (lerp(-half * 1.05, half * 1.05, u), 2.45 + .10 * sin(pi * u) - .035 * abs(sin(pi * 3 * v)), lerp(-1.10, tail + .10, v))
    n = (8, 5, 3)[lod]
    sheet(m, sag, steps(0, 1, n), steps(0, 1, n + 4), CANVAS, 'cbb98f', (0, 1, 0))
    sheet(m, lambda u, v: (sag(u, v)[0], sag(u, v)[1] - .015, sag(u, v)[2]), steps(0, 1, n), steps(0, 1, n), CANVAS, '8f8262', (0, -1, 0))
    for s in (-1, 1):
        x = s * half * 1.05
        ps = [(x, 2.45, -1.10), (x, 2.45, tail + .10), (x, 2.27, tail + .10), (x, 2.27, -1.10)]
        m.patch(ps[::s], CANVAS, 'bba97f')
        m.patch(ps[::-s], CANVAS, '8d8060')
    if lod < 2:     # a spare wheel stands at the back, a can and a bag beside it
        n = (16, 10)[lod]
        z = tail + .16
        for r0, r1, z0, z1, col in ((.40, .40, 0, .20, '26241f'), (.40, .22, .20, .20, '2c2a25'), (.22, .05, .20, .14, '8c8779')):
            pts = lambda r, q: [(cos(tau * k / n) * r, 1.10 + sin(tau * k / n) * r, z + q) for k in range(n)]
            a, b = pts(r0, z0), pts(r1, z1)
            for k in range(n):
                j = (k + 1) % n
                m.poly([a[k], a[j], b[j], b[k]], RUBBER if col != '8c8779' else ZINC, col)
        m.box(half * .72, .92, tail + .19, .17, .42, .24, PAINT, '6e3a22')
    return m


BALLOONS = (
    ('b5412a', 'd98b3a', 'e9d7ab', 'b5412a', '7c2a22', 'e9d7ab'),
    ('d9a441', 'efe2c0', '2f5d62', 'efe2c0', 'd9a441', '1f4146'),
)


def balloon(kind, lod):
    """Hot air, sixteen metres across: gores of cloth that bulge between their seams, a wicker basket on ropes, somebody in it. y = 0 is the basket's floor."""
    m = Mesh()
    colors = BALLOONS[kind]
    gores = (18, 12, 12)[lod]
    rows, cols = (18, 10, 7)[lod], (4, 2, 1)[lod]
    base = 6.2

    def shape(t):
        """radius and height along the envelope, from the mouth to the crown"""
        a = t * pi * .90 + .10 * pi
        r = 8.1 * sin(a) ** .92 if a < pi else 0
        low = max(0, 1 - t / .42)
        return max(.02, r * (1 - .10 * low)), base + 9.6 * (1 - cos(a)) * (1 + .10 * low) - .45
    for g in range(gores):
        a0, a1 = tau * g / gores, tau * (g + 1) / gores

        def at(u, v):
            r, y = shape(v)
            a = lerp(a0, a1, u)
            r *= 1 + .028 * sin(pi * u)
            return (r * cos(a), y, r * sin(a))
        split = .34 if kind == 0 else .52
        c = colors[g % 3 if kind == 0 else g % 2 + (2 if g % 6 == 0 else 0)]
        belt = colors[4 if kind == 0 else 2]
        for v0, v1, col in ((0, .10, colors[-1]), (.10, split, c), (split, split + .10, belt), (split + .10, 1, c)):
            n = max(1, round(rows * (v1 - v0)))
            mid = (a0 + a1) / 2
            shade = lambda p, col=rgb(col): tuple(q * (.80 + .20 * min(1, (p[1] - base) / 9)) for q in col)
            sheet(m, at, steps(0, 1, cols), steps(v0, v1, n), CANVAS, shade, (cos(mid) * 3, .0 if v1 < .7 else 2, sin(mid) * 3), uv=lambda u, v: (u * 1.5, v * 12))
    # the mouth is dark inside; ropes, ring and flame can, the basket
    r, y = shape(0)
    m.poly([(cos(-tau * k / 12) * r * .97, y + .05, sin(-tau * k / 12) * r * .97) for k in range(12)][::-1], PLAIN, '2a1710')
    w = .74
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.beam((sx * w, 1.05, sz * w * .8), (sx * .38, 2.75, sz * .38), .022, .018, ZINC, '55504a', sides=4, closed=False)
            for q in (-.5, .5) if lod < 2 else (0,):
                m.beam((sx * .38, 2.75, sz * .38), (sx * r * .70 + q * .5, y + .02, sz * r * .70 - q * .5), .012, .010, PLAIN, '3a342c', sides=3, closed=False)
    m.box(0, 2.72, 0, .80, .06, .80, ZINC, '5d5952')
    m.beam((-.16, 2.75, 0), (-.16, 3.15, 0), .09, .07, ALLOY, '9a968c', sides=7)
    m.beam((.16, 2.75, 0), (.16, 3.15, 0), .09, .07, ALLOY, '9a968c', sides=7)
    m.box(0, .52, 0, w * 2, 1.04, w * 1.6, STRAW, '8c6a3e')
    m.box(0, 1.06, 0, w * 2.08, .09, w * 1.68, CANVAS, '4c3020')
    m.box(0, 1.02, 0, w * 1.86, .14, w * 1.46, PLAIN, '1a130d')
    if lod < 2:
        for x, z, col in ((-.38, .12, '5a3b2a'), (.05, -.20, '2f4654'), (.42, .15, '7a6b45')):
            m.ellipsoid(x, 1.26, z, .20, .34, .15, CLOTH, col, sides=8, rows=5)
            m.ellipsoid(x, 1.70, z, .095, .12, .105, SKIN, '8a5a3e', sides=8, rows=5)
            m.ellipsoid(x, 1.77, z, .12, .06, .13, CLOTH, 'c9b68c', sides=8, rows=4)
    return m


def canoe(lod):
    """A dug-out drawn half up the bank, its paddle in it."""
    m = Mesh()
    L = 2.35
    n, k = (14, 8, 5)[lod], (8, 5, 3)[lod]

    def hull(q, inside):
        def fn(u, v):
            z = lerp(-L, L, u)
            e = 1 - abs(z / L) ** 2.6
            w, keel = .33 * e ** .55 + .015, .42 * (abs(z) / L) ** 3.2
            a = lerp(-pi / 2, pi / 2, v)
            t = .035 if inside else 0
            y = .44 + .10 * (abs(z) / L) ** 2.4
            return ((w - t) * sin(a), y - (y - keel - .02 - t * 1.6) * cos(a) ** .8 if abs(cos(a)) > 1e-6 else y, z)
        return fn
    sheet(m, hull(1, False), steps(0, 1, n), steps(0, 1, k), WOOD, '6f5a45', (0, -1, 0), uv=lambda u, v: (u * 5, v))
    sheet(m, hull(1, True), steps(.02, .98, n), steps(0, 1, k), WOOD, '4d3d2e', (0, 1, 0), uv=lambda u, v: (u * 5, v))
    m.box(0, .40, .75, .56, .035, .20, WOOD, '8a7156')
    if lod == 0:
        m.beam((-.12, .34, -1.3), (.16, .52, .95), .017, .015, WOOD, 'a88c68', sides=6)
        m.box(.185, .54, 1.18, .13, .016, .46, WOOD, 'a88c68')
    return m


if __name__ == '__main__':
    out = ROOT / 'assets/props'
    homes = {f'{name}/{i}': hut(name == 'barn', i) for name in ('barn', 'cabin') for i in range(3)}
    things = {f'{name}/{i}': fn(i) for name, fn in (('weavers', weavers), ('lookout', lookout), ('truck', truck), ('canoe', canoe), ('balloon0', lambda l: balloon(0, min(l, 1))), ('balloon1', lambda l: balloon(1, min(l, 1)))) for i in range(3)}
    for file, models in (('homes-savanna', homes), ('savanna', things)):
        save_glb(out / f'{file}.glb', models)
        print(file, (out / f'{file}.glb').stat().st_size // 1024, 'KB', {k: m.count() for k, m in models.items()})
