"""The stones of the island, built from numbers: walls and steps of basalt columns, hummocks of old lava under thick moss, raw blocks, and the farm that is half a hill.

Column walls are real columns: a crooked honeycomb seen from above, each cell a pillar that has broken off at its own height. Only faces that nothing stands in front of are kept.
Run from the root of the project: python art/lava/models.py [name ...]. Pictures for them come from art/lava/skins.py."""
import json
import sys
from pathlib import Path

import numpy as np

from glb import Mesh, write

OUT = Path('assets/rocks')
SKIN = 2.0  # metres a skin covers before it repeats


class Noise:
    def __init__(self, seed):
        r = np.random.default_rng(seed)
        self.k = r.normal(size=(24, 3))
        self.k /= np.linalg.norm(self.k, axis=1, keepdims=True)
        self.f = r.random(24)*6.283

    def __call__(self, p, size, octaves=3):
        """smooth bumps about -1..1"""
        p, out, amp = np.asarray(p, float), 0, 1.
        for o in range(octaves):
            k, f = self.k[o*6:o*6+6], self.f[o*6:o*6+6]
            out = out+amp*np.sin((p @ k.T)*(6.283/size*2**o)+f+1.7*np.sin((p @ np.roll(k, 1, 0).T)*(3.1/size*2**o)+f[::-1])).mean(-1)*1.9
            amp *= .5
        return out


# ------------------------------------------------------------------------------------------------ columns
def clip(poly, who, mid, normal, other):
    """cuts off what lies beyond a border; who = the neighbour behind each side"""
    out, names = [], []
    for a in range(len(poly)):
        p, q = poly[a], poly[(a+1) % len(poly)]
        dp, dq = (p-mid) @ normal, (q-mid) @ normal
        if dp <= 0:
            out.append(p)
            names.append(who[a])
            if dq > 0:
                out.append(p+(q-p)*dp/(dp-dq))
                names.append(other)
        elif dq <= 0:
            out.append(p+(q-p)*dp/(dp-dq))
            names.append(who[a])
    return out, names


def comb(rng, width, depth, step):
    """crooked honeycomb: centres, and for each cell its corners (anticlockwise from above, x right, y to the back) and who stands behind each side"""
    pts = []
    rows = int(depth/(step*.87))+3
    for j in range(-1, rows):
        for i in range(int(width/step)+3):
            pts.append([(i+.5*(j % 2))*step-width/2-step, j*step*.87]+(rng.random(2)-.5)*step*.62)
    pts = np.array(pts)
    cells = []
    for a, c in enumerate(pts):
        r = step*1.6
        poly, who = [c+np.array(q)*r for q in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [-1]*4
        near = np.argsort(np.linalg.norm(pts-c, axis=1))[1:19]
        for b in near:
            d = pts[b]-c
            poly, who = clip(poly, who, (pts[b]+c)/2, d/np.linalg.norm(d), int(b))
        cells.append((np.array(poly), who))
    return pts, cells


def patch(rng, w, h, box):
    """lays a piece of w by h metres somewhere inside one part of the basalt picture (see skins.py); what is too large is shrunk to fit"""
    x, y, pw, ph = box
    k = [min(1., .93*pw/max(w, 1e-6)), min(1., .93*ph/max(h, 1e-6))]
    u, v = rng.uniform(.03*pw, .97*pw-w*k[0]), rng.uniform(.03*ph, .97*ph-h*k[1])
    return lambda a, b: [(x+u+a*k[0])/4, (y+v+b*k[1])/2]


SIDE, MOSSY, BARE = (0, 0, 2, 2), (2, 0, 2, 1), (2, 1, 2, 1)  # in a sheet of four metres by two


def columns(seed, width, depth, step, height, joints, bend=.0, floor=-.6, moss=.6, back=0., every=2.):
    """height(x, y) -> metres, y = how far behind the front, which looks along +z; joints: metres between two cracks across a column, None = plain faces,
    which then all bend at the same heights, `every` metres, or one could look through between them"""
    rng = np.random.default_rng(seed)
    pts, cells = comb(rng, width, depth, step)
    m, tops, n = Mesh(), np.array([height(x, y, rng) for x, y in pts]), Noise(seed+5)
    keep = (np.abs(pts[:, 0]) < width/2) & (pts[:, 1] > -.2*step) & (pts[:, 1] < depth)
    tops[~keep] = floor
    lean = lambda q, h: np.array([q[0]+bend*np.sin(h*.21+q[0]*.13+seed)*h*.10, h, back-q[1]-.05*h-bend*.05*h*np.sin(h*.33+1)])
    for a, (poly, who) in enumerate(cells):
        if not keep[a] or len(poly) < 3:
            continue
        top, tone = tops[a], rng.uniform(.86, 1.)
        c = poly.mean(0)
        poly = c+(poly-c)*.998
        tilt = rng.normal(size=2)*.05
        marks = [floor]  # where one drum stands on the next; each sits a little out of line with the one below
        while marks[-1] < top:
            marks.append(marks[-1]+joints*rng.uniform(.6, 1.4) if joints else (np.floor(marks[-1]/every+1e-6)+1)*every)
        slip = [np.array([a, 0, b])*(.012 if joints else 0) for a, b in rng.uniform(-1, 1, (len(marks), 2))]
        cap = [lean(q, top+(q-c) @ tilt) for q in poly]
        # the top: a flat broken face, its rim a little lower and worn
        inner = [lean(c+(q-c)*.88, top+.025+(q-c) @ tilt) for q in poly]
        corner, wide = poly.min(0), np.ptp(poly, 0)+.1
        lay = patch(rng, *wide, MOSSY if rng.random() < moss else BARE)
        up = lambda r: [lay(p[0]-corner[0]-(lean(c, top)[0]-c[0]), lean(c, top)[2]-p[2]+c[1]-corner[1]) for p in r]
        if joints:
            m.polygon(inner, up(inner), tone)
        else:
            m.polygon(cap, up(cap), tone)
        for k in range(len(poly)):
            p, q = poly[k], poly[(k+1) % len(poly)]
            side = float(np.linalg.norm(q-p))
            if side < .02:
                continue
            low = max(floor, tops[who[k]]-.15) if who[k] >= 0 else floor
            if joints:
                j = (k+1) % len(poly)
                m.polygon([cap[k], cap[j], inner[j], inner[k]], up([cap[k], cap[j], inner[j], inner[k]]), tone)
            if low < top-.05 and not (p[1] > depth*.93 and q[1] > depth*.93):
                cut = [low, *(h for h in marks if low+.05 < h < top-.25), None]
                for lo, hi in zip(cut, cut[1:]):
                    a0, a1 = lean(p, lo), lean(q, lo)
                    b0, b1 = (cap[k], cap[(k+1) % len(poly)]) if hi is None else (lean(p, hi), lean(q, hi))
                    quad = np.array([a0, a1, b1, b0])+(slip[sum(h <= lo+1e-6 for h in marks)-1] if hi is not None else 0)
                    dark = [.52+.48*min(1, max(0, h-low)/.9) for h in (quad[0][1], quad[1][1], quad[2][1], quad[3][1])]
                    if tops[who[k]] <= floor if who[k] >= 0 else True:
                        dark = [.70+.30*min(1, max(0, h)/1.2) for h in (quad[0][1], quad[1][1], quad[2][1], quad[3][1])]
                    tall = max(quad[2][1], quad[3][1])
                    skin = patch(rng, side, tall-min(quad[0][1], quad[1][1]), SIDE)
                    uv = [skin(side*(n in (1, 2)), tall-q[1]) for n, q in enumerate(quad)]
                    normal = np.cross(quad[1]-quad[0], quad[3]-quad[0])
                    normal /= max(np.linalg.norm(normal), 1e-9)
                    m.add(quad, normal, uv, np.array(dark)*tone, [0, 1, 2, 0, 2, 3])
    return m


def wall(seed, width=9., tall=8.):
    """a cliff: the front row has mostly fallen, behind it they stand to the top"""
    n = Noise(seed)

    def height(x, y, rng):
        edge = .35*n([x, 0, 3], 4.5)
        full = tall*(1+.05*n([x, y, 0], 5.))+rng.uniform(-.35, .35)
        t = y-edge
        side = min(1, (width/2-abs(x))/1.1)
        if t < .45:
            return rng.uniform(.1, 1.2) if rng.random() < .6 else rng.uniform(1.2, tall*.45)
        if t < 1.05:
            return rng.uniform(.4, tall*.75) if rng.random() < .55 else full-rng.uniform(.3, 1.6)
        return full-rng.uniform(0, .5) if side > .4 or rng.random() < .5 else rng.uniform(tall*.35, tall*.9)
    lods = []
    for step, joints, deep, every in ((.62, .85, 3.2, 0), (.74, None, 3.0, 1.8), (1.15, None, 3.4, 2.8)):
        lods.append(columns(seed, width, deep, step, height, joints, 1., every=every))
    return lods


def steps(seed, r=2.5, tall=1.7):
    """a cluster that sinks into the sand on all sides"""
    n = Noise(seed)

    def height(x, y, rng):
        d = np.hypot(x, y-r)/r*(1+.22*n([x, y, 1], 3.))
        return -1 if d > 1.05 else max(-.3, tall*(1-d**1.6)*rng.uniform(.75, 1.15)+rng.uniform(-.12, .18))
    return [columns(seed, 2.3*r, 2.05*r, s, height, j, .2, back=r) for s, j in ((.36, 1.1), (.40, None), (.62, None))]


# ------------------------------------------------------------------------------------------------ lumps
def lump(seed, rx, rz, tall, rough, rings, sides, crag):
    """a heap: rings from the crown to below the ground. Moss lies in cushions with creases between them; crag > 0 is a block with broken faces instead. The skin is laid over it from the crown outwards"""
    n, t, rng = Noise(seed), Noise(seed+1), np.random.default_rng(seed)
    face = rng.normal(size=(13, 3))
    face[:, 1] = np.abs(face[:, 1])*.8
    face /= np.linalg.norm(face, axis=1, keepdims=True)
    away = rng.uniform(.62, .98, 13)
    v = np.linspace(0, 1, rings+1)[1:]
    a = np.linspace(0, 6.28318, sides, endpoint=False)
    V, A = np.meshgrid(v, a, indexing='ij')

    def at(V, A):
        lat = V*1.9
        d = np.stack([np.cos(A)*np.sin(lat), np.cos(lat), np.sin(A)*np.sin(lat)], -1)
        flat = np.sign(d[..., 1])*np.abs(d[..., 1])**.8
        if crag:
            r = np.minimum((away/np.maximum(d @ face.T, 1e-3)).min(-1), 1.25)*(1+rough*n(d, 1.6, 1)+crag*t(d, .30, 2))
        else:
            r = 1+rough*(.45*n(d, 2.4, 1)+.75*(np.abs(t(d, 1.25, 1))**.7-.5)+.10*n(d, .45, 1))
        return np.stack([d[..., 0]*rx*r, flat*tall*r, d[..., 2]*rz*r], -1)
    p, e = at(V, A), 1e-3
    du = at(V+e, A)-at(V-e, A)
    dv = at(V, A+e)-at(V, A-e)
    normal = np.cross(dv, du)
    normal /= np.maximum(np.linalg.norm(normal, axis=-1, keepdims=True), 1e-9)
    crown = at(np.array(1e-4), np.array(0.))
    size = (rx+rz)/2
    uv = np.stack([np.cos(A)*V*1.75*size, np.sin(A)*V*1.75*size], -1)/SKIN
    m = Mesh()
    shade = np.clip(.62+.55*np.clip(p[..., 1]/tall, -.2, 1)-(.25*np.clip(-t(p/size, .5, 2), 0, 1) if crag else .45*np.clip(1-np.abs(t(p/size, 1.25, 1))/.30, 0, 1)), .35, 1)
    index = []
    for i in range(sides):
        j = (i+1) % sides
        index.append((0, 1+j, 1+i))
        for k in range(rings-1):
            a0, a1, b0, b1 = 1+k*sides+i, 1+k*sides+j, 1+(k+1)*sides+i, 1+(k+1)*sides+j
            index += [(a0, a1, b0), (a1, b1, b0)]
    m.add(np.vstack([crown[None], p.reshape(-1, 3)]), np.vstack([[[0, 1, 0]], normal.reshape(-1, 3)]), np.vstack([[[0, 0]], uv.reshape(-1, 2)]), np.r_[1., shade.ravel()], index)
    return m


def heap(seed, rx, rz, tall, rough, crag=0.):
    return [lump(seed, rx, rz, tall, rough, r, s, crag) for r, s in ((26, 52), (12, 26), (6, 12))]


# ------------------------------------------------------------------------------------------------ the farm
def farm():
    """Four gables in a row under one skin of turf, like the old farms of the north: boards in front, everything else is grass and stacked sods.
    Pictures in assets/rocks/tex/farm_*: columns of a quarter each: white boards, tarred boards, sods, meadow; the lowest eighth of the first two: door, window."""
    lods = []
    quarter = lambda c, u, v: [(c+.02+.96*np.clip(u, 0, 1))/4, v]
    for detail in (2, 1, 0):
        m = Mesh()
        face = lambda p, uv, shade=1.: m.polygon([(a, b, -c) for a, b, c in p], uv, shade)  # the third number is how far behind the front

        def quad(p, c, su, sv, shade=1., cut=1):
            """a face laid with picture column c; su, sv metres; split so that the picture never has to repeat inside one piece"""
            p = np.asarray(p, float)
            nu, nv = max(1, int(np.ceil(su/4.0))) if cut else 1, max(1, int(np.ceil(sv/6.8))) if cut else 1
            f = lambda u, v: (p[0]*(1-u)+p[1]*u)*(1-v)+(p[3]*(1-u)+p[2]*u)*v
            for i in range(nu):
                for j in range(nv):
                    u0, u1, v0, v1 = i/nu, (i+1)/nu, j/nv, (j+1)/nv
                    w, h = min(1, su/nu/4.0), min(.86, sv/nv/8.0)
                    q = [quarter(c, 0, .86), quarter(c, w, .86), quarter(c, w, .86-h), quarter(c, 0, .86-h)]
                    s = shade if np.isscalar(shade) else [shade[0], shade[0], shade[1], shade[1]]
                    face([f(u0, v0), f(u1, v0), f(u1, v1), f(u0, v1)], q, s)
        def plank(u0, u1, low, high, z, depth, c=0):
            """A painted casing stands clear of the boards, including the shaded returns at the sides."""
            f, b = z-depth, z
            a, d, w, h = (u0, low, f), (u1, low, f), u1-u0, high-low
            e, j = (u1, high, f), (u0, high, f)
            uv = [quarter(c, .09, .51), quarter(c, .09+w/4, .51), quarter(c, .09+w/4, .51-h/8), quarter(c, .09, .51-h/8)]
            face([a, d, e, j], uv)
            if detail < 2:
                return
            aa, dd, ee, jj = (u0, low, b), (u1, low, b), (u1, high, b), (u0, high, b)
            face([aa, a, j, jj], uv, .57)
            face([d, dd, ee, e], uv, .67)
            face([j, e, ee, jj], uv, .92)
            face([d, a, aa, dd], uv, .44)

        def opening(u, bottom, top, width, z, door):
            # Keep the panes at the centres that carry their own light in src/gfx/lava/fall.ts.
            left, right = u-width/2, u+width/2
            a, b = (.01, .115) if door else (.26, .365)
            glass = z-.06
            face([(left, bottom, glass), (right, bottom, glass), (right, top, glass), (left, top, glass)],
                 [(a, .995), (b, .995), (b, .885), (a, .885)])
            if detail:
                plank(left-.07, right+.07, bottom-.05, bottom+.035, z, .16, int(door))
                plank(left-.045, right+.045, top-.035, top+.045, z, .14)
            if detail == 2:
                for x in (left, right):
                    plank(x-.037, x+.037, bottom+.035, top-.035, z, .115)
                if door:
                    # A hood just above the red panel and the darker rail below.
                    plank(left-.08, right+.08, top+.045, top+.097, z, .155, 1)
                    plank(left+.037, right-.037, bottom+.035, bottom+.135, z, .087, 1)
                else:
                    plank(u-.022, u+.022, bottom+.035, top-.035, z-.054, .052)
                    for v in (.36, .68):
                        y = top-v*(top-bottom)
                        plank(left+.037, right-.037, y-.02, y+.02, z-.054, .045)

        x = -8.6
        plan = [(3.6, 3.7, 7.5, 1, .0), (4.4, 4.5, 9.0, 0, .35), (3.4, 3.6, 8.0, 0, .0), (4.0, 4.1, 7.0, 1, .15)]
        for g, (w, tall, deep, skin, out) in enumerate(plan):
            wall_t, eave, z = 1.25, 1.75, -out
            x0, x1, mid = x+wall_t, x+wall_t+w, x+wall_t+w/2
            # sods between the houses, with a rounded shoulder and grass on top
            quad([(x, -.8, z+.35), (x+wall_t, -.8, z+.35), (x+wall_t, 1.9, z+.55), (x, 1.9, z+.55)], 2, wall_t, 2.7, (.6, 1))
            quad([(x, 1.9, z+.55), (x+wall_t, 1.9, z+.55), (x+wall_t, 2.15, z+1.5), (x, 2.15, z+1.5)], 3, wall_t, 1.)
            quad([(x, 2.15, z+1.5), (x+wall_t, 2.15, z+1.5), (x+wall_t, 2.0, deep), (x, 2.0, deep)], 3, wall_t, deep-1.5, .8)
            # the boards of the front
            quad([(x0, -.4, z), (x1, -.4, z), (x1, eave, z), (x0, eave, z)], skin, w, eave+.4, (.75, 1))
            # and round the corner, as far as the sods
            quad([(x1, -.4, z), (x1, -.4, z+.9), (x1, eave, z+.9), (x1, eave, z)], skin, .9, eave+.4, (.45, .7))
            quad([(x0, -.4, z+.9), (x0, -.4, z), (x0, eave, z), (x0, eave, z+.9)], skin, .9, eave+.4, (.45, .7))
            face([(x0, eave, z), (x1, eave, z), (mid, tall, z)], [quarter(skin, 0, .6), quarter(skin, w/4, .6), quarter(skin, w/8, .6-(tall-eave)/8)])
            if g in (1, 3):
                opening(mid if g == 1 else mid-.9, -.05, 1.9, .96, z, True)
            windows = [(mid+1.35, 1.), (mid-1.35, 1.)] if g == 1 else [(mid+.75, 1.)] if g == 3 else [(mid, 1.05)]
            if tall > 4:
                windows.append((mid, 2.95))
            for wx, wy in windows:
                opening(wx, wy-.42, wy+.42, .84, z, False)
            if detail == 2:
                # Corner posts sit under the barge boards. Darker foot boards turn the splash off the door.
                for u in (x0, x1):
                    plank(u-.057, u+.057, -.26, eave+.025, z, .083, 1-skin)
                if g not in (1, 3):
                    plank(x0+.057, x1-.057, -.22, .17, z, .065, 1)
            if detail:
                # barge boards along the gable, standing a little proud
                for s, xa in ((1, x0), (-1, x1)):
                    a, b = np.array([xa-s*.22, eave-.17, z-.16]), np.array([mid, tall+.16, z-.16])
                    up = np.array([s*-.10, .18, 0])
                    p = [a, b, b+[0, .2, 0], a+up] if s > 0 else [b, a, a+up, b+[0, .2, 0]]
                    face(p, [quarter(0, 0, .5), quarter(0, 1, .5), quarter(0, 1, .47), quarter(0, 0, .47)])
                    d = np.array([0, 0, .3])
                    face([a+d, b+d, b, a] if s > 0 else [b+d, a+d, a, b], [quarter(0, 0, .5), quarter(0, 1, .5), quarter(0, 1, .48), quarter(0, 0, .48)], .55)
            # the roof: thick turf, sagging, its rim showing earth at the front
            nz, sag = (5 if detail == 2 else 2), .16
            for s, xa in ((1, x0-.35), (-1, x1+.35)):
                e = np.array([xa, eave-.1])
                r = np.array([mid, tall+.22])
                for k in range(nz):
                    z0, z1 = z-.12+(deep-z)*k/nz, z-.12+(deep-z)*(k+1)/nz
                    dip = [sag*np.sin(np.pi*q/nz) for q in (k, k+1)]
                    p = [(e[0], e[1], z0), (r[0], r[1]-dip[0], z0), (r[0], r[1]-dip[1], z1), (e[0], e[1], z1)]
                    if s < 0:
                        p = [p[1], p[0], p[3], p[2]]
                    quad(p, 3, float(np.hypot(*(r-e))), z1-z0)
                rim = [(e[0], e[1]-.02, z-.12), (r[0], r[1]-.02, z-.12), (r[0], r[1]-.30, z-.12), (e[0], e[1]-.26, z-.12)]
                face(rim if s < 0 else rim[::-1], [quarter(2, 0, .5), quarter(2, .9, .5), quarter(2, .9, .46), quarter(2, 0, .46)], .7)
            # the back ends in the slope
            face([(x1, -.5, deep), (x0, -.5, deep), (x0, eave, deep), (mid, tall, deep), (x1, eave, deep)], [quarter(3, 0, .8), quarter(3, 1, .8), quarter(3, 1, .5), quarter(3, .5, .2), quarter(3, 0, .5)], .8)
            x += wall_t+w
        x0, x1 = x, x+1.5
        quad([(x0, -.8, .35), (x1, -.8, .35), (x1-.3, 1.9, .6), (x0, 1.9, .6)], 2, 1.5, 2.7, (.6, 1))
        quad([(x0, 1.9, .6), (x1-.3, 1.9, .6), (x1-.5, 1.9, 7), (x0, 2.1, 7)], 3, 1.2, 6.4)
        for xa, s in ((-8.6, -1), (x+1.5, 1)):  # the ends lean outwards into the meadow
            p = [(xa+s*.9, -.9, 7.6), (xa+s*.5, -.9, .2), (xa-(.5 if s > 0 else 0), 1.95, .55), (xa-(.5 if s > 0 else 0), 2., 7.2)]
            quad(p if s < 0 else [p[1], p[0], p[3], p[2]], 3, 7.2, 2.9, (.7, 1))
        # The stoves in place/lava.ts and lava/vapours.ts smoke at all three distances.
        # Keep the second roof's flue directly below the source at (.6, 4.8, -5.2).
        for dx, dz in ((0, -1), (1, 0), (0, 1), (-1, 0)):
            def brim(radius, height):
                return [(.6+radius*(dx-s*dz), height, 5.2+radius*(dz+s*dx)) for s in (-1, 1)]

            def course(a, b, c, shade):
                face(a+b[::-1], [quarter(c, 0, .5), quarter(c, .2, .5),
                                  quarter(c, .2, .3), quarter(c, 0, .3)], shade)

            course(brim(.34, 3.2), brim(.34, 4.6 if detail else 4.75), 1, .9)
            if detail:
                course(brim(.34, 4.6), brim(.40, 4.75), 2, .76)
                course(brim(.40, 4.75), brim(.23, 4.75), 2, .95)
                course(brim(.23, 4.75), brim(.23, 4.4), 1, .28)
        lods.append(m)
    return lods


THINGS = {
    'basalt_wall_01': (lambda: wall(11), 'basalt'), 'basalt_wall_02': (lambda: wall(23, 8., 8.6), 'basalt'), 'basalt_wall_03': (lambda: wall(37, 7., 6.4), 'basalt'),
    'basalt_steps_01': (lambda: steps(5), 'basalt'), 'basalt_steps_02': (lambda: steps(8, 1.8, 1.1), 'basalt'),
    'lava_moss_01': (lambda: heap(3, 2.2, 1.8, 1.25, .40), 'lava_moss'), 'lava_moss_02': (lambda: heap(14, 1.5, 1.7, 1.05, .42), 'lava_moss'), 'lava_moss_03': (lambda: heap(27, 3.0, 2.3, 1.6, .42), 'lava_moss'),
    'lava_block_01': (lambda: heap(41, 1.05, .80, .95, .10, .07), 'lava_raw'), 'lava_block_02': (lambda: heap(52, .66, .74, .55, .10, .08), 'lava_raw'),
    'lava_farm': (farm, 'farm'),
}

if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    listing = OUT/'rocks.json'
    index = json.loads(listing.read_text())
    for name in sys.argv[1:] or THINGS:
        make, skin = THINGS[name]
        lods = make()
        p = np.concatenate(lods[0].p)
        size = p.max(0)-p.min(0)
        write(OUT/f'{name}.glb', lods)
        index[name] = {'file': f'{name}.glb', 'places': ['lava'], 'sizeMeters': [round(float(size[0]), 4), round(float(p[:, 1].max()), 4), round(float(size[2]), 4)],
                       'collisionRadius': round(float(np.hypot(size[0], size[2])/2), 4),
                       'textures': {'col': f'tex/{skin}_col.webp', 'nrm': f'tex/{skin}_nrm.jpg', 'mat': f'tex/{skin}_mat.jpg'},
                       'triangles': [m.triangles for m in lods], 'source': 'art/lava/models.py'}
        print(name, index[name]['sizeMeters'], index[name]['triangles'], (OUT/f'{name}.glb').stat().st_size//1024, 'KB', flush=True)
    listing.write_text(json.dumps(index, indent=2)+'\n')
