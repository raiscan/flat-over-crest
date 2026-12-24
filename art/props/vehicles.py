"""Everyday cars of the 1990s, of no real make: a small hatchback, an estate, a van and an older hatchback.

The body is described by a few curves (how wide it is at a height and a place along the car, how high the shoulder and the roof are) and
then covered with sheets, so that every panel is curved both ways. x right, y up, nose at -z. The paint is white here; the game picks a colour for each car.
"""
from math import acos, cos, sin, pi, tau, sqrt
from random import Random
from mesh import Mesh, rgb, unit, cross, sub
from materials import *

DUST = (.80, .74, .62)


def lerp(a, b, t):
    return a+(b-a)*t


def ease(x):
    x = max(0, min(1, x))
    return x*x*(3-2*x)


def along(points, z):
    """A smooth line through (z, height) points."""
    if z <= points[0][0]:
        return points[0][1]
    for (a, p), (b, q) in zip(points, points[1:]):
        if z <= b:
            t = (z-a)/(b-a)
            return lerp(p, q, t if len(points) < 3 else .5*t+.5*ease(t))
    return points[-1][1]


def sheet(m, fn, us, vs, mat, col, want, uv=None, smooth=True):
    """Cover fn(u, v) with triangles; `want` is roughly the way it should face. col is a colour or a function of (point)."""
    e = 1e-3
    points, normals, uvs, cols = [], [], [], []
    total = [0, 0, 0]
    for u in us:
        for v in vs:
            p = fn(u, v)
            su, sv = (us[-1]-us[0])*e, (vs[-1]-vs[0])*e
            a, b = fn(min(max(us), max(min(us), u-su)), v), fn(min(max(us), max(min(us), u+su)), v)
            c, d = fn(u, min(max(vs), max(min(vs), v-sv))), fn(u, min(max(vs), max(min(vs), v+sv)))
            n = unit(cross(sub(b, a), sub(d, c)))
            total = [q+w for q, w in zip(total, n)]
            points.append(p)
            normals.append(n)
            uvs.append(uv(u, v) if uv else (p[2]*.5, -p[1]*.5))
            cols.append(col(p) if callable(col) else rgb(col))
    if sum(a*b for a, b in zip(total, want)) < 0:
        normals = [tuple(-q for q in n) for n in normals]
    faces, k = [], len(vs)
    for i in range(len(us)-1):
        for j in range(k-1):
            a, b, c, d = i*k+j, i*k+j+1, (i+1)*k+j, (i+1)*k+j+1
            for f in ((a, c, b), (b, c, d)):
                g = cross(sub(points[f[1]], points[f[0]]), sub(points[f[2]], points[f[0]]))
                if sum(q*q for q in g) < 1e-14:
                    continue
                n = [sum(normals[q][w] for q in f) for w in range(3)]
                faces.append(f if sum(a*b for a, b in zip(g, n)) > 0 else (f[0], f[2], f[1]))
    if not smooth:
        normals = [unit(want)]*len(points)
    m.poly(points, mat, cols, uv=uvs, normals=normals, faces=faces)


def steps(a, b, n):
    return [lerp(a, b, i/n) for i in range(n+1)]


def tyre(m, x, z, r, wide, lod, cap):
    n = [20, 12, 8][lod]
    s = 1 if x > 0 else -1
    h = wide/2
    lines = [(-h, r*.70), (-h+.012, r*.93), (-h+.035, r), (h-.028, r), (h, r*.86), (h-.006, r*.655), (h-.030, r*.635)]
    if lod:
        lines = [(-h, r*.72), (-h+.025, r), (h-.025, r), (h, r*.80), (h-.012, r*.64)]
    if lod == 2:
        lines = [(-h+.02, r), (h-.015, r), (h, r*.64)]
    def side(i, k):
        i = max(0, min(len(lines)-1, i))
        j = min(int(i), len(lines)-2)
        o, q = (lerp(a, b, i-j) for a, b in zip(lines[j], lines[j+1]))
        return (x+s*o, r+q*sin(k), z+q*cos(k))
    pts, nor, cols, uvs, faces = [], [], [], [], []
    for i, (o, q) in enumerate(lines):
        a, b = lines[max(0, i-1)], lines[min(len(lines)-1, i+1)]
        slope = unit((-(b[1]-a[1]), b[0]-a[0], 0))
        for k in range(n+1):
            t = tau*k/n
            pts.append((x+s*o, r+q*sin(t), z+q*cos(t)))
            nor.append(unit((s*slope[0], slope[1]*sin(t), slope[1]*cos(t))))
            dusty = .34 if abs(o) < h-.03 else .27
            cols.append((dusty, dusty*.97, dusty*.91))
            uvs.append((k/n*6, i*.37))
    for i in range(len(lines)-1):
        for k in range(n):
            a, b, c, d = i*(n+1)+k, i*(n+1)+k+1, (i+1)*(n+1)+k, (i+1)*(n+1)+k+1
            for f in ((a, b, c), (b, d, c)):
                g = cross(sub(pts[f[1]], pts[f[0]]), sub(pts[f[2]], pts[f[0]]))
                w = [sum(nor[q][e] for q in f) for e in range(3)]
                faces.append(f if sum(q*e for q, e in zip(g, w)) > 0 else (f[0], f[2], f[1]))
    m.poly(pts, RUBBER, cols, uv=uvs, normals=nor, faces=faces)
    # the wheel itself: a dished disc with a picture of the trim
    rings = [(h-.030, .66), (h-.022, .40), (h-.004, .14)] if lod == 0 else [(h-.020, .66)]
    pts, nor, uvs, faces = [], [], [], []
    for o, q in rings:
        for k in range(n):
            t = tau*k/n+cap
            pts.append((x+s*o, r+r*q*sin(t), z+r*q*cos(t)))
            nor.append(unit((s, .22*sin(t), .22*cos(t))))
            uvs.append((.5+.485*q/.66*cos(t-cap*.5), .5-.485*q/.66*sin(t-cap*.5)))
    for j in range(len(rings)-1):
        for k in range(n):
            a, b, c, d = j*n+k, j*n+(k+1) % n, (j+1)*n+k, (j+1)*n+(k+1) % n
            faces.extend(((a, b, c), (b, d, c)))
    last = (len(rings)-1)*n
    faces.extend((last, last+k, last+k+1) for k in range(1, n-1))
    f = faces[0]
    if cross(sub(pts[f[1]], pts[f[0]]), sub(pts[f[2]], pts[f[0]]))[0]*s < 0:
        faces = [(a, c, b) for a, b, c in faces]
    m.poly(pts, HUBCAP, 'f2f1ec', uv=uvs, normals=nor, faces=faces)


# long, wide, wheel radius, half wheelbase, wheel centre offset; line of the shoulder; foot and head of windscreen and rear window; roof
STYLES = (
    dict(long=3.74, w=1.62, wr=.285, hb=1.22, mid=-.03, line=((-1.87, .70), (-1.62, .765), (-.92, .885), (0, .905), (1.87, .915)), a=(-.93, -.36), r=(1.72, 1.28), roof=1.385, top=.545,
         glass=((.045, .515), (.555, .90)), doors=(-.80, .42), split=False, crown=.030, bumper='29292a'),
    dict(long=4.56, w=1.72, wr=.305, hb=1.35, mid=-.05, line=((-2.28, .68), (-2.0, .755), (-1.10, .895), (0, .915), (2.28, .935)), a=(-1.13, -.42), r=(2.16, 1.83), roof=1.43, top=.575,
         glass=((.040, .325), (.355, .625), (.665, .935)), doors=(-.98, .08, 1.02), split=True, crown=.034, bumper=None),
    dict(long=4.78, w=1.88, wr=.325, hb=1.45, mid=-.06, line=((-2.39, .80), (-2.15, .93), (-1.52, 1.10), (0, 1.12), (2.39, 1.12)), a=(-1.60, -1.02), r=(2.33, 2.24), roof=2.00, top=.800,
         glass=((.035, .285),), doors=(-1.32, -.28), split=False, crown=.045, bumper='2d2d2e'),
    dict(long=3.92, w=1.60, wr=.290, hb=1.22, mid=-.04, line=((-1.96, .735), (-1.75, .775), (-.98, .865), (0, .875), (1.96, .885)), a=(-.99, -.52), r=(1.80, 1.50), roof=1.405, top=.590,
         glass=((.045, .365), (.400, .655), (.700, .915)), doors=(-.86, .16, .92), split=True, crown=.022, bumper='252526'),
)


def vehicle(style, lod):
    m = Mesh()
    S = STYLES[style]
    van = style == 2
    rz, w, wr = S['long']/2, S['w']/2, S['wr']
    wheels = (S['mid']-S['hb'], S['mid']+S['hb'])
    Ra = wr+.058                       # wheel arch
    sill = .205 if not van else .245
    r = (.050, .050, .014, .034)[style]  # how round the shoulder is; the side of a van runs straight up
    top = lambda z: along(S['line'], z)

    def half(z, y):
        e, back = (z+rz, False) if z < 0 else (rz-z, True)
        f = 1-.045*max(0, 1-e/1.0)**2-(.085 if back else .115)*max(0, 1-e/.22)**2.4
        belly = max(0, (.50-y)/.32)
        f *= 1-.055*belly**2-.030*max(0, (y-.58)/.40)**1.5
        x = w*f
        for c in wheels:               # the lip round the wheels stands out a little
            d = sqrt((z-c)**2+(y-wr)**2)
            x += .013*max(0, 1-abs(d-Ra)/.075)**2
        t = top(z)
        if y > t-r:
            q = min(1, (y-t+r)/r)
            x -= r*(1-sqrt(max(0, 1-q*q)))
        return x

    lean = (.16, .07) if not van else (.22, .02) # how far the nose and the tail lie back above the bumper
    def shift(z, y):
        if z < 0:
            return lean[0]*max(0, (y-.45)/.45)**1.6*max(0, 1-(z+rz)/.55)
        return -lean[1]*max(0, (y-.45)/.5)**1.4*max(0, 1-(rz-z)/.45)

    def paint(p):
        """White, darker where little sky arrives, dusty along the sills and behind the wheels."""
        v = .72+.28*min(1, max(0, p[1]-.18)/.30)
        dust = .75*max(0, 1-(p[1]-.18)/.34)**1.4
        for c in wheels:
            d = sqrt((p[2]-c-.20)**2+(p[1]-wr*.9)**2)
            dust = max(dust, .62*max(0, 1-abs(d-Ra)/.30)*max(0, 1-(p[1]-.2)/.55))
        return tuple(v*lerp(1, q, dust) for q in DUST)

    # ---- sides, from sill or wheel arch up over the shoulder
    arc = [10, 6, 4][lod]
    cols = []
    def straight(a, b, n):
        cols.extend((z, sill) for z in steps(a, b, n))
    n = [(4, 8, 5), (3, 4, 3), (2, 2, 2)][lod]
    y0, y1 = (.245, .475) if not van else (.29, .54)   # bumpers; the body ends behind them
    cols.extend((z, y0+.03) for z in steps(-rz, wheels[0]-Ra, n[0]))
    for i, c in enumerate(wheels):
        for k in range(arc+1):
            t = pi*(1-k/arc)
            cols.append((c+Ra*cos(t), wr+Ra*sin(t)))
        if i == 0:
            straight(c+Ra, wheels[1]-Ra, n[1])
        else:
            cols.extend((z, y0+.03) for z in steps(c+Ra, rz, n[2]))
    low = [(0, .16, .36, .58, .80, 1), (0, .3, .65, 1), (0, .5, 1)][lod]
    high = [(.55, .88, 1), (.7, 1), (1,)][lod]
    rows = len(low)+len(high)
    for s in (-1, 1):
        pts, nor, col, uvs, faces = [], [], [], [], []
        def at(z, y):
            return (s*half(z, y), y, z+shift(z, y))
        for z, b in cols:
            t = top(z)
            ys = [lerp(b, t-r, q) for q in low]+[t-r+r*q for q in high]
            for y in ys:
                p = at(z, y)
                e = .004
                n1 = sub(at(min(rz, z+e), y), at(max(-rz, z-e), y))
                n2 = sub(at(z, min(t, y+e)), at(z, y-e))
                g = unit(cross(n1, n2))
                if g[0]*s < 0:
                    g = tuple(-q for q in g)
                if y >= t-1e-6:
                    g = unit((s*.30, 1, 0))
                pts.append(p)
                nor.append(g)
                col.append(paint(p))
                uvs.append((z*.5, -y*.5))
        for i in range(len(cols)-1):
            for j in range(rows-1):
                a, b, c, d = i*rows+j, i*rows+j+1, (i+1)*rows+j, (i+1)*rows+j+1
                for f in ((a, c, b), (b, c, d)):
                    g = cross(sub(pts[f[1]], pts[f[0]]), sub(pts[f[2]], pts[f[0]]))
                    if sum(q*q for q in g) < 1e-13:
                        continue
                    faces.append(f if sum(g[q]*(nor[f[0]][q]+nor[f[1]][q]+nor[f[2]][q]) for q in range(3)) > 0 else (f[0], f[2], f[1]))
        m.poly(pts, CAR_PAINT, col, uv=uvs, normals=nor, faces=faces)
        # the arch goes in, and behind the wheel it is dark
        for c in wheels:
            edge = lambda k, q: (s*(half(c+Ra*cos(k), wr+Ra*sin(k))-q), wr+Ra*sin(k), c+Ra*cos(k))
            sheet(m, edge, steps(0, pi, arc), [0, .045], CAR_PAINT, '8d8880', (0, -1, 0))
            if lod < 2:
                sheet(m, edge, steps(-.25, pi+.25, max(5, arc//2)), [.045, .36], PLAIN, '1b1a19', (0, -1, 0))
            x0 = s*(w-.36)
            m.poly([(x0, .16, c-Ra-.04), (x0, wr+Ra+.02, c-Ra-.04), (x0, wr+Ra+.02, c+Ra+.04), (x0, .16, c+Ra+.04)][::(1 if s < 0 else -1)][::-1], PLAIN, '161514')
            tyre(m, s*(w-.022-(.095 if not van else .105)), c, wr, .185 if not van else .205, lod, .35*s+c)
    sheet(m, lambda u, v: (u, sill+.012, v), [-w*.90, w*.90], [wheels[0]+Ra, wheels[1]-Ra], PLAIN, '1c1b1a', (0, -1, 0))
    m.box(0, .19, 0, (w-.37)*2, .42, 2*rz-.55, PLAIN, '0a0a0a') # down to the ground: under a car it is dark

    # ---- bonnet, nose and tail
    bow = .085 if not van else .060
    F = [6, 4, 2][lod]
    across = steps(-1, 1, F*2 if lod < 2 else 2)
    crown = S['crown']
    a0, a1 = S['a']
    r0, r1 = S['r']
    def lid(f, z):
        front = z < 0
        e = z+rz if front else rz-z
        x = f*(half(z, top(z)))
        b = bow*(1-abs(f)**2.3)*max(0, 1-e/.5)
        return (x, top(z)+crown*(1-abs(f)**2.2)*min(1, .35+e/.45), z+shift(z, top(z))+(-b if front else b))
    # the foot of the screen bends forward in the middle; the bonnet runs on beneath it
    sheet(m, lid, across, steps(-rz, a0+.16, [6, 4, 2][lod]), CAR_PAINT, paint, (0, 1, 0))
    def face(end):
        def fn(f, y):
            z = end*rz
            t = top(z)
            q = min(1, max(0, (y-.45)/(t-.45)))
            b = bow*(1-abs(f)**2.3)
            return (f*half(z, y), y+crown*.35*(1-abs(f)**2.2)*q*q, z+shift(z, y)+end*b)
        return fn
    nose, tail = face(-1), face(1)
    ends = lambda z: steps(y0+.03, top(z)-r, [6, 3, 2][lod])+[top(z)-r*(1-q) for q in ([.55, .9, 1] if lod == 0 else [1])]
    sheet(m, nose, across, ends(-rz), CAR_PAINT, paint, (0, 0, -1))
    sheet(m, tail, across, ends(rz), CAR_PAINT, paint, (0, 0, 1))
    if r0 < rz-.02:
        sheet(m, lid, across, steps(r0-.10, rz, 3 if lod == 0 else 1), CAR_PAINT, paint, (0, 1, 0))

    # ---- glass house
    belt = lambda z: half(z, top(z))-(.012 if not van else -.004)
    roofline = lambda z: S['roof']-.030*(max(0, (z-a1)/(r1-a1)-.45)/.55)**2-.012*max(0, 1-(z-a1)/.5)
    dome = .052 if not van else .075
    headroom = lambda z: S['top']*(1-.035*max(0, (z-0)/rz)**2)
    def pane(u, h, inset=0.):
        z = lerp(lerp(a0, a1, h), lerp(r0, r1, h), u)
        x = lerp(belt(lerp(a0, r0, u)), headroom(z), h)+.030*sin(pi*h)*(1 if not van else .6)-inset
        return (x, lerp(top(lerp(a0, r0, u))-.004, roofline(z), h), z)
    H = [5, 3, 1][lod]
    lo, hi = .070, .905
    cuts = [(0, S['glass'][0][0])]
    for (a, b), (c, d) in zip(S['glass'], S['glass'][1:]):
        cuts.append((b, c))
    cuts.append((S['glass'][-1][1], 1))
    for s in (-1, 1):
        def body(u, h):
            p = pane(u, h)
            return (s*p[0], p[1], p[2])
        for a, b in cuts:
            n = 1 if b-a < .2 else 3
            sheet(m, body, steps(a, b, n if lod < 2 else 1), steps(0, 1, H), CAR_PAINT, paint, (s, .2, 0))
        for a, b in S['glass']:
            n = 3 if lod == 0 else 1
            sheet(m, body, steps(a, b, n), [0, lo], CAR_PAINT if lod else PLAIN, paint if lod else '262628', (s, .2, 0))
            sheet(m, body, steps(a, b, n), [hi, 1], CAR_PAINT, paint, (s, .2, 0))
            def light(u, h):
                p = pane(u, h, .010 if lod == 0 else 0)
                return (s*p[0], p[1], p[2])
            sheet(m, light, steps(a, b, n), steps(lo, hi, max(1, H-2)), CAR_SIDE, 'ffffff', (s, .2, 0), uv=lambda u, h: (.01+.98*u, 1-(h-lo)/(hi-lo)*.98-.01))
            if lod == 0:                # rubber round the pane
                loop = [(u, lo) for u in steps(a, b, 3)]+[(b, h) for h in steps(lo, hi, 3)[1:]]+[(u, hi) for u in steps(b, a, 3)[1:]]+[(a, h) for h in steps(hi, lo, 3)[1:]]
                for p, q in zip(loop, loop[1:]):
                    m.beam(body(*p), body(*q), .0095, .0095, PLAIN, '1d1d1f', sides=3, closed=False)
        if van and lod < 2:             # pressed panel where other vans have windows
            for a, b in ((.34, .63), (.66, .95)):
                for u0, h0, u1, h1 in ((a, .16, b, .16), (a, .80, b, .80), (a, .16, a, .80), (b, .16, b, .80)):
                    m.beam(tuple(q+(s*.001 if i == 0 else 0) for i, q in enumerate(body(u0, h0))), tuple(q+(s*.001 if i == 0 else 0) for i, q in enumerate(body(u1, h1))), .006, .006, CAR_PAINT, 'b9b6ae', sides=3, closed=False)
            def sign(u, h):
                p = body(u, h)
                return (p[0]+s*.012, p[1], p[2])
            sheet(m, sign, steps(.42, .86, 3), steps(.34, .66, 2), SERVICE, 'f2efe6', (s, .1, 0), uv=lambda u, h: ((u-.42)/.44 if s < 0 else (.86-u)/.44, (.66-h)/.32))
    def screen(rear, inset=0.):
        def fn(f, h):
            u = 1 if rear else 0
            p = pane(u, h)
            deep = (.055 if rear else .13)*(1-.55*h)*(1-abs(f)**2.2)
            y0 = p[1]+(crown*(1-abs(f)**2.2) if not rear else 0)*(1-h)+dome*(1-abs(f)**2.6)*h
            return (f*p[0], y0, p[2]+(deep if rear else -deep)*(1-inset))
        return fn
    G = steps(-1, 1, [8, 4, 2][lod])
    for rear in (False, True):
        fn = screen(rear)
        want = (0, .4, 1 if rear else -1)
        low_, high_ = (.05, .93) if not rear else ((.10, .90) if not van else (.28, .86))
        # painted or blackened border, then the pane a little behind it
        frame = CAR_PAINT if rear else PLAIN
        sheet(m, fn, G, [0, low_], frame, paint if rear else '242426', want)
        sheet(m, fn, G, [high_, 1], CAR_PAINT, paint, want)
        edge = .93 if not rear else .86
        for q in ([-1, -edge], [edge, 1]):
            sheet(m, fn, q, steps(low_, high_, max(1, H//2)), CAR_PAINT, paint, want)
        inner = [q*edge for q in G]
        glass = lambda f, h: tuple(q-(w_*.006 if lod == 0 else 0) for q, w_ in zip(fn(f, h), unit(want)))
        sheet(m, glass, inner, steps(low_, high_, max(1, H-2)), CAR_FRONT, 'ffffff', want, uv=lambda f, h: (.5+(.49*f/edge)*(1 if rear else -1), .99-.98*(h-low_)/(high_-low_)))
        if lod == 0:
            loop = [(f, low_) for f in inner]+[(edge, h) for h in steps(low_, high_, 3)[1:]]+[(f, high_) for f in inner[::-1]]+[(-edge, h) for h in steps(high_, low_, 3)[1:]]
            for p, q in zip(loop, loop[1:]):
                m.beam(fn(*p), fn(*q), .0100, .0100, PLAIN, '1c1c1e', sides=3, closed=False)
            if not rear:
                for f, g in ((-.55, .02), (.10, .66)): # wipers
                    a, b = fn(f, .06), fn(g, .15)
                    m.beam((a[0], a[1]+.012, a[2]-.012), (b[0], b[1]+.014, b[2]-.014), .008, .005, RUBBER, '222223', sides=4)
    def roof(f, z):
        t = (z-a1)/(r1-a1)
        ends_ = (.13*.45*(1-abs(f)**2.2)*max(0, 1-t*4), .055*.45*(1-abs(f)**2.2)*max(0, t*4-3))
        return (f*headroom(z), roofline(z)+dome*(1-abs(f)**2.6), z-ends_[0]+ends_[1])
    sheet(m, roof, [-1, -.965, -.88, -.7, -.4, 0, .4, .7, .88, .965, 1] if lod == 0 else [-1, -.9, -.5, 0, .5, .9, 1] if lod == 1 else [-1, -.8, 0, .8, 1], steps(a1, r1, [6, 4, 2][lod]), CAR_PAINT, paint, (0, 1, 0))
    if style == 1 and lod < 2:          # rails on the estate
        for s in (-1, 1):
            for za, zb in zip(steps(a1+.25, r1-.12, 2), steps(a1+.25, r1-.12, 2)[1:]):
                m.beam((s*.47, roofline(za)+.098, za), (s*.47, roofline(zb)+.098, zb), .012, .012, RUBBER, '3a3a3c', sides=5)
            for z in (a1+.27, (a1+r1)/2, r1-.14):
                m.box(s*.47, roofline(z)+.066, z, .022, .06, .06, RUBBER, '3a3a3c')

    # ---- bumpers wrap round the corners
    skin = S['bumper']
    bmat, bcol = (PLAIN, rgb(skin)) if skin else (CAR_PAINT, None)
    for end, fn in ((-1, nose), (1, tail)):
        arch = wheels[0]-Ra-.012 if end < 0 else wheels[1]+Ra+.012
        sides = [4, 2, 1][lod]
        way = [('s', -1, z) for z in steps(arch, end*rz, sides)]+[('f', f, 0) for f in across[1:-1]]+[('s', 1, z) for z in steps(end*rz, arch, sides)]
        def shell(i, k):
            i = max(0, min(len(way)-1, i))
            j = min(int(i), len(way)-2)
            out = [.004, .034, .046, .046, .034, 0][min(5, max(0, int(round(k))))]
            y = [y0, y0+.03, y0+.09, y1-.06, y1-.015, y1][min(5, max(0, int(round(k))))]
            ps = []
            for kind, q, z in way[j:j+2]:
                if kind == 's':
                    near = max(0, 1-abs(end*rz-z)/.30)
                    ps.append((q*(half(z, y)+out*.55), y, z+shift(z, y)+end*out*near))
                else:
                    p = fn(q, y)
                    ps.append((p[0]*(1+.55*out/w), y, p[2]+end*out))
            t = i-j
            return tuple(lerp(a, b, t) for a, b in zip(*ps))
        ks = [0, 1, 2, 3, 4, 5] if lod == 0 else [0, 2, 3, 5]
        pts, nor, cs, uvs, faces = [], [], [], [], []
        for i in range(len(way)):
            for k in ks:
                p = shell(i, k)
                back, on = shell(i-1, k), shell(i+1, k)
                tangent = sub(on, back)
                flat = unit((tangent[2], 0, -tangent[0]))
                if flat[0]*p[0]+flat[2]*(p[2]-end*(rz-.5)) < 0:
                    flat = tuple(-q for q in flat)
                nor.append(unit((flat[0], {0: -.5, 1: -.25, 2: 0, 3: .08, 4: .6, 5: 1.4}[k], flat[2])))
                pts.append(p)
                c = bcol or paint(p)
                cs.append(tuple(lerp(q, q*.7+.10*d, max(0, 1-(p[1]-.2)/.3)) for q, d in zip(c, DUST)))
                uvs.append((p[0]*.8+p[2]*.8, -p[1]*.8))
        c = len(ks)
        for i in range(len(way)-1):
            for j in range(c-1):
                a, b, d, e = i*c+j, i*c+j+1, (i+1)*c+j, (i+1)*c+j+1
                for f in ((a, d, b), (b, d, e)):
                    g = cross(sub(pts[f[1]], pts[f[0]]), sub(pts[f[2]], pts[f[0]]))
                    faces.append(f if sum(g[q]*nor[f[0]][q] for q in range(3)) > 0 else (f[0], f[2], f[1]))
        m.poly(pts, bmat, cs, uv=uvs, normals=nor, faces=faces)

    # ---- lamps, grille, plates: laid on the curved ends
    def on(end, f0, f1, ya, yb, mat, col, *, out=.006, uv=None, nf=3):
        fn = nose if end < 0 else tail
        def lay(f, y):
            p = fn(f, y)
            return (p[0], p[1], p[2]+end*out)
        def plain(f, y):
            return ((f-f0)/(f1-f0), (yb-y)/(yb-ya))
        sheet(m, lay, steps(f0, f1, nf if lod == 0 else 1), steps(ya, yb, 2 if lod == 0 else 1), mat, col, (0, 0, end), uv=uv or plain)
    lamp0, lamp1 = (.535, .665) if style != 3 else (.525, .675)
    if van:
        lamp0, lamp1 = .60, .775
    for s in (-1, 1):
        a, b = (.50, .985) if style != 3 else (.60, .965)
        on(-1, s*a, s*b, lamp0, lamp1, HEADLAMP, 'ffffff', out=.009, uv=lambda f, y: ((abs(f)-a)/(b-a), (lamp1-y)/(lamp1-lamp0)))
        t0, t1 = (.56, .74) if style in (0, 3) else (.58, .86) if style == 1 else (.62, .98)
        c = .70 if style in (0, 3) else .78 if style == 1 else .86
        on(1, s*c, s*.985, t0, t1, TAILLAMP, 'ffffff', out=.009, uv=lambda f, y: ((abs(f)-c)/(.985-c), (t1-y)/(t1-t0)))
        for z, y, tone in ((-rz+.10, (lamp0+lamp1)/2, 'd98a34'),): # indicator round the corner
            if lod < 2:
                def wrap(q, y):
                    return (s*(half(q, y)+.011), y, q+shift(q, y)-.004)
                sheet(m, wrap, steps(-rz+.012, -rz+.13, 2), [lamp0+.010, lamp1-.010], LAMP, tone, (s, 0, -.6))
    if lod < 2 or van:
        on(-1, -.47, .47, lamp0+.012, lamp1-.010, GRILLE, '2b2b2c', out=.004, nf=6)
    if lod == 0:
        for k in range(3):
            y = lerp(lamp0+.012, lamp1-.01, (k+1)/4)
            for f0, f1 in zip(steps(-.46, .46, 6), steps(-.46, .46, 6)[1:]):
                p, q = nose(f0, y), nose(f1, y)
                m.beam((p[0], p[1], p[2]-.010), (q[0], q[1], q[2]-.010), .0055, .0055, PLAIN, '3b3b3c', sides=3, closed=False)
    if lod < 2:
        on(-1, -.55, .55, y0+.035, y0+.085, GRILLE, '29292a', out=.052, nf=6) # air for the radiator
    yp = (y0+y1)/2+.030
    for end, f in ((-1, .30), (1, .30)):
        z = (nose if end < 0 else tail)(0, yp)[2]+end*.052
        ps = [(-.26, yp-.055, z), (-.26, yp+.055, z), (.26, yp+.055, z), (.26, yp-.055, z)]
        if end > 0:
            ps = [(-x, y, q) for x, y, q in ps]
        m.patch(ps, NUMBER, 'e9e6da' if end < 0 else 'dcc46a', ((1, .78), (1, .22), (0, .22), (0, .78)))

    # ---- gaps, handles, mouldings, mirrors
    if lod < 2:
        thin = .0045 if lod == 0 else .007
        def gap(points, s):
            for (z, y), (q, v) in zip(points, points[1:]):
                l = sqrt((q-z)**2+(v-y)**2) or 1
                dz, dy = (v-y)/l*thin, -(q-z)/l*thin
                ps = [(s*(half(a, b)+.0018), b, a+shift(a, b)) for a, b in ((z-dz, y-dy), (z+dz, y+dy), (q+dz, v+dy), (q-dz, v-dy))]
                g = cross(sub(ps[1], ps[0]), sub(ps[2], ps[0]))
                m.poly(ps if g[0]*s > 0 else ps[::-1], PLAIN, '0e0e0f', normals=[(s, 0, 0)]*4)
        for s in (-1, 1):
            doors = S['doors']
            for z in doors:
                t = top(z)
                bottom = sill+.035
                clear = min(abs(z-c) for c in wheels)
                if clear < Ra+.03:       # the rear door follows the wheel
                    c = min(wheels, key=lambda q: abs(z-q))
                    side = -1 if z < c else 1
                    turn = min(1.25, acos(min(1, abs(z-c)/(Ra+.035))))
                    arcs = [(c+side*(Ra+.035)*cos(q), wr+(Ra+.035)*sin(q)) for q in steps(0, turn, 4)]
                    gap([(arcs[0][0], bottom)]+arcs+[(z, (arcs[-1][1]+t)/2), (z, t-r*.6)], s)
                else:
                    gap([(z, y) for y in steps(bottom, t-r*.6, 5 if lod == 0 else 3)], s)
            a, b = doors[0], doors[-1]
            if min(abs(b-c) for c in wheels) < Ra+.03:
                b = wheels[1]-Ra-.035
            gap([(z, sill+.035) for z in steps(a, b, 4)], s)
            gap([(-rz+.30, top(-rz+.30)-.045)]+[(z, top(z)-.042) for z in steps(-rz+.45, a0+.05, 4)], s) # edge of the bonnet
            # rubbing strip between the wheels and behind them
            y = .565 if not van else .66
            for za, zb in ((wheels[0]+Ra+.03, wheels[1]-Ra-.03),):
                strip = lambda z, k: (s*(half(z, y)+[0, .013, .013, 0][min(3, max(0, int(round(k))))]), y+[-.030, -.022, .022, .030][min(3, max(0, int(round(k))))], z)
                if lod == 0:
                    for k in range(3):
                        sheet(m, lambda z, q, k=k: tuple(lerp(i, j, q) for i, j in zip(strip(z, k), strip(z, k+1))), steps(za, zb, 5), [0, 1], PLAIN, '262627', (s, [-.6, 0, .8][k], 0))
                else:
                    sheet(m, lambda z, q: (s*(half(z, y)+.010), y+q, z), steps(za, zb, 2), [-.026, .026], PLAIN, '262627', (s, 0, 0))
            if lod == 0:
                handles = doors[1:] if S['split'] else doors[-1:]
                for z in handles:
                    y = top(z)-.105
                    m.box(s*(half(z-.13, y)+.010), y, z-.13, .026, .030, .150, PLAIN, '29292b')
                    m.box(s*(half(z-.13, y)+.002), y-.004, z-.13, .012, .052, .172, PLAIN, '2a2a2b')
                # filler flap
                z = wheels[1]+.02
                y = top(z)-.135
                gap([(z-.075, y-.07), (z-.075, y+.07), (z+.075, y+.07), (z+.075, y-.07), (z-.075, y-.07)], 1) if s > 0 else None
            # mirror
            z = lerp(a0, a1, .24)+.05
            y = top(z)+.085
            x = pane(.05, .12)[0]
            m.surface([(s*(x+.115), y-.062, z, .075, .036), (s*(x+.115), y-.040, z, .100, .052), (s*(x+.115), y+.040, z, .098, .050), (s*(x+.115), y+.060, z, .070, .030)], 10 if lod == 0 else 6, PLAIN if skin else CAR_PAINT, '313133' if skin else 'e8e6e0')
            m.box(s*(x+.02), y-.045, z, .09, .030, .045, RUBBER, '303032')
            if lod == 0:
                p = [(s*(x+.115)-.082, y-.036, z+.0535), (s*(x+.115)+.082, y-.036, z+.0535), (s*(x+.115)+.082, y+.038, z+.0535), (s*(x+.115)-.082, y+.038, z+.0535)]
                m.poly(p, GLASS, '9aa6ae')
        if lod == 0:
            # tailgate: gap, handle, wiper
            fn = tail
            t = top(rz)-r
            ln = [(-.66, .52), (-.66, t), ]
            for s in (-1, 1):
                for ya, yb in zip(steps(.50, t, 3), steps(.50, t, 3)[1:]):
                    q = .655 if not van else .80
                    a, b = fn(s*q, ya), fn(s*q, yb)
                    ps = [(a[0]-.0045, a[1], a[2]+.003), (a[0]+.0045, a[1], a[2]+.003), (b[0]+.0045, b[1], b[2]+.003), (b[0]-.0045, b[1], b[2]+.003)]
                    m.poly(ps, PLAIN, '0e0e0f', normals=[(0, 0, 1)]*4)
            on(1, -.20, .20, .705, .745, RUBBER, '2f2f31', out=.012) if not van else on(1, -.012, .012, .52, 1.06, PLAIN, '0e0e0f', out=.003, nf=1)
            m.beam((-.42, .255, rz-.16), (-.42, .250, rz+.045), .022, .022, ZINC, '5b5652', sides=8, cap=PLAIN) # exhaust
            # aerial
            z = a1+.05 if style != 1 else r1-.25
            m.beam((0, roofline(z)+dome, z), (0, roofline(z)+dome+.36, z+.24), .004, .002, RUBBER, '262627', sides=4)
    return m
