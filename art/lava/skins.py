"""Paints the island's own skins from numbers: basalt, clinker, the thick moss, the boards and sods of the farm. All of them repeat without a seam.

python art/lava/skins.py [name ...]      everything, or only what is named
Rock skins go to assets/rocks/tex (the game brightens them by half again, so they are painted that much darker), ground layers to assets/ground with their entry in ground.json."""
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageFile

ROCK, GROUND = Path('assets/rocks/tex'), Path('assets/ground')
LUMA = np.array([.2126, .7152, .0722])
LIFT = 1.5
cv2.setNumThreads(1)
ImageFile.MAXBLOCK = 1 << 24  # or fine grain does not fit into the encoder's buffer
step = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
srgb = lambda c: np.where(c <= .0031308, c*12.92, np.maximum(c, 1e-9)**(1/2.4)*1.055-.055).astype(np.float32)


class Sheet:
    """a square or oblong of ground, h by w pixels, high by wide metres, that repeats both ways"""
    def __init__(self, seed, h, w, high, wide):
        self.r, self.h, self.w, self.high, self.wide = np.random.default_rng(seed), h, w, high, wide
        self.fy, self.fx = np.fft.fftfreq(h)[:, None]*h/high, np.fft.rfftfreq(w)[None]*w/wide

    def noise(self, size, slope=2.2, stretch=1., finest=0.):
        """clouds about -1..1, largest shapes `size` metres; stretch > 1 draws them out downwards"""
        f = np.hypot(self.fy*stretch, self.fx)
        amp = np.where(f > 0, 1/np.maximum(f, 1/size)**(slope/2+.5), 0)*np.exp(-(1/size/np.maximum(f, 1e-9))**4)*(np.exp(-(f*finest)**2) if finest else 1)
        a = np.fft.irfft2(np.fft.rfft2(self.r.standard_normal((self.h, self.w)))*amp, s=(self.h, self.w))
        return (a/a.std()*.45).astype(np.float32)

    def blur(self, a, metres):
        s = metres*self.w/self.wide
        p = int(3*s)+2
        return cv2.GaussianBlur(np.pad(a, p, mode='wrap'), (0, 0), s)[p:-p, p:-p]

    def pillows(self, size, uneven=.75):
        """cushions that press against each other: 1 in the middle, 0 in the crease"""
        n, m = max(3, round(self.high/size)), max(3, round(self.wide/size))
        y, x = np.meshgrid((np.arange(self.h)+.5)/self.h*n, (np.arange(self.w)+.5)/self.w*m, indexing='ij')
        x, y = x+self.noise(size*2.5)*.30+self.noise(size*.4)*.05, y+self.noise(size*2.5)*.30+self.noise(size*.4)*.05
        px, py, big = (self.r.random((n, m)) for _ in range(3))
        cx, cy = np.floor(x).astype(int), np.floor(y).astype(int)
        one, two = np.full(x.shape, 9., np.float32), np.full(x.shape, 9., np.float32)
        for j in (-1, 0, 1):
            for i in (-1, 0, 1):
                a, b = (cy+j) % n, (cx+i) % m
                d = np.hypot(cx+i+.5+(px[a, b]-.5)*uneven-x, cy+j+.5+(py[a, b]-.5)*uneven-y)/(.75+.5*big[a, b])
                two = np.minimum(two, np.maximum(one, d))
                one = np.minimum(one, d)
        return np.clip(1-one/np.maximum(two, 1e-6), 0, 1)**.55

    def normal(self, height):
        dx = (np.roll(height, -1, 1)-np.roll(height, 1, 1))/(2*self.wide/self.w)
        dy = (np.roll(height, -1, 0)-np.roll(height, 1, 0))/(2*self.high/self.h)
        n = soft(np.dstack([-dx, dy, np.ones_like(dx)]).astype(np.float32))
        return n/np.linalg.norm(n, axis=2, keepdims=True)

    def open(self, height, wide=.05, much=9.):
        """how much sky a hollow sees, by and large"""
        return np.clip(1-much*np.maximum(self.blur(height, wide)-height, 0), .25, 1)


def soft(a):
    """takes the grain of single pixels away, which nobody sees and every download pays for"""
    for axis in (0, 1):
        a = a*.5+(np.roll(a, 1, axis)+np.roll(a, -1, axis))*.25
    return a


def half(a):
    return (a[::2, ::2]+a[1::2, ::2]+a[::2, 1::2]+a[1::2, 1::2])/4


def mix(a, b, t):
    return (a*(1-t[..., None])+np.asarray(b, np.float32)*t[..., None]).astype(np.float32)


def ramp(t, stops):
    """colour along a list of (place, rgb)"""
    at = [s[0] for s in stops]
    return np.dstack([np.interp(t, at, [s[1][k] for s in stops]).astype(np.float32) for k in range(3)])


def bytes8(a):
    return np.clip(np.rint(a*255), 0, 255).astype(np.uint8)


def rock(name, col, normal, rough, ao, coarse=False):
    ROCK.mkdir(parents=True, exist_ok=True)
    print(name, 'as seen', (col.reshape(-1, 3).mean(0)).round(3), flush=True)
    Image.fromarray(bytes8(srgb(np.clip(col/LIFT, 0, 1)))).save(ROCK/f'{name}_col.webp', quality=84, method=4)
    Image.fromarray(bytes8((half(normal) if coarse else normal)*.5+.5)).save(ROCK/f'{name}_nrm.jpg', quality=74, subsampling=0, optimize=True)
    Image.fromarray(bytes8(half(np.dstack([rough, ao, ao*0])))).save(ROCK/f'{name}_mat.jpg', quality=82, subsampling=0, optimize=True)


def ground(name, s, col, height, rough, ao, relief):
    low, high = np.quantile(height, [.004, .996])
    n = s.normal(height)
    Image.fromarray(bytes8(srgb(np.clip(col, 0, 1)))).save(GROUND/f'{name}_col.webp', quality=82, method=4)
    Image.fromarray(bytes8(np.dstack([n[..., 0]*.5+.5, n[..., 1]*.5+.5, np.clip((height-low)/(high-low), 0, 1)]))).save(GROUND/f'{name}_nrh.jpg', quality=74, subsampling=0, optimize=True)
    Image.fromarray(bytes8(half(np.dstack([rough, ao, ao*0])))).save(GROUND/f'{name}_ra.jpg', quality=80, subsampling=0, optimize=True)
    mean = col.reshape(-1, 3).mean(0)
    listing = GROUND/'ground.json'
    d = json.loads(listing.read_text())
    d[name] = {'textures': {k: f'{name}_{k}.{e}' for k, e in (('col', 'webp'), ('nrh', 'jpg'), ('ra', 'jpg'))}, 'resolution': s.w, 'sizeMeters': [s.wide, s.high], 'heightMeters': relief,
               'averageAlbedo': round(float(mean @ LUMA), 5), 'averageAlbedoRgb': mean.round(5).tolist(), 'averageRoughness': round(float(rough.mean()), 5), 'places': ['lava'], 'source': 'art/lava/skins.py'}
    listing.write_text(json.dumps(d, indent=2)+'\n')
    print(name, 'albedo', d[name]['averageAlbedoRgb'], 'relief', round(float(high-low), 3), flush=True)


# ------------------------------------------------------------------------------------------------ what things are made of
def moss(s, dry=.0):
    """woolly fringe moss: soft cushions, olive in the creases, a green one does not believe on their backs, silver tips where it has dried"""
    big, small = s.pillows(.34), s.pillows(.11)
    felt = s.noise(.022, 1.2)
    height = .060*big+.020*small*(.4+.6*big)+.0032*felt+.02*s.noise(1.1)
    lit = np.clip(.16+.52*big+.24*small+.13*felt+.10*s.noise(.5), 0, 1)
    col = ramp(lit, [(0, (.016, .015, .006)), (.25, (.040, .052, .010)), (.55, (.105, .165, .016)), (.8, (.190, .285, .030)), (1, (.270, .350, .075))])
    patch = step(.05, .75, s.noise(.9)+.25*felt)
    col = mix(col, ramp(lit, [(0, (.020, .017, .009)), (.5, (.120, .130, .034)), (1, (.330, .335, .165))]), patch*(.22+.6*dry))
    # stalks and old leaves, thin and pale
    straw = step(.93, 1.25, s.noise(.03, .8, 4.5))*step(0, .6, s.noise(.4))
    col = mix(col, (.30, .24, .11), straw*.6)
    return col, height+.002*straw, np.clip(.92-.05*lit, 0, 1), s.open(height, .05, 14.)


def clinker(s, big=.30):
    """the raw black skin of old lava: sharp, full of holes, a breath of rust"""
    ridge = 1-np.abs(s.noise(big, 1.8))*1.5
    fine = 1-np.abs(s.noise(big*.28, 1.5))*1.4
    holes = np.zeros_like(ridge)
    for size, share in ((.034, 1.05), (.014, .95)):
        n = s.noise(size, 4., 1., size*.35)
        holes = np.maximum(holes, step(share*.62, share*.95, n)*(size/.034)**.5)
    height = .055*ridge*np.clip(ridge+.5, 0, 1.5)+.018*fine+.004*s.noise(.02, 1.)-.012*holes
    ao = s.open(height, .05, 12.)*(1-.55*holes)
    tone = .034+.018*step(-.2, 1, ridge)+.010*s.noise(.02, 1.)
    col = np.clip(tone, .008, 1)[..., None]*np.array([1.03, 1., .985])
    rust = step(.35, 1.1, s.noise(.7)+.3*fine)
    col = mix(col, col*np.array([1.75, 1.02, .66]), rust*.8)
    lichen = step(.72, .95, s.noise(.12, 1.6)+.35*s.noise(1.))*step(.4, .9, ridge)
    col = mix(col, (.20, .21, .175), lichen*.55)
    return col, height, np.clip(.80+.1*rust-.12*holes+.03*s.noise(.05), 0, 1), ao


def stone(s, streak=1., weather=1.):
    """dense basalt: a dark even grey, bruised, pale where rain runs down it"""
    height = .010*s.noise(.5)+.0045*s.noise(.09, 1.7)+.0011*s.noise(.016, 1.)
    chips = s.noise(.16, 2.6)
    height -= .010*step(.45, .62, chips)*np.clip(chips-.35, 0, 1)
    tone = .056+.011*s.noise(.35)+.007*s.noise(.03, 1.2)
    col = np.clip(tone, .012, 1)[..., None]*np.array([.985, 1., 1.03])
    run = step(.05, .95, s.noise(.10, 1.8, 10.))*streak
    col = mix(col, (.105, .100, .092), run*.42*weather)
    brown = step(.2, 1., s.noise(.6, 2., 2.))
    col = mix(col, col*np.array([1.35, 1.04, .78]), brown*.75*weather)
    pale = step(.80, .95, s.noise(.055, 2.1)+.75*s.noise(.6))
    col = mix(col, (.235, .235, .205), pale*.62*weather)
    gold = step(.98, 1.10, s.noise(.045, 2.)+.75*s.noise(.7))
    col = mix(col, (.30, .175, .030), gold*.6*weather)
    return col, height, np.clip(.60+.10*s.noise(.12)+.18*pale-.08*run, 0, 1), s.open(height, .02, 30.)


# ------------------------------------------------------------------------------------------------ the sheets
def basalt():
    """Left half: the side of a column, two metres square. Right half, above: a top grown over with moss; below: a bare one"""
    N = 1024
    side, top, bare = Sheet(301, N, N, 2., 2.), Sheet(302, N//2, N, 1., 2.), Sheet(303, N//2, N, 1., 2.)
    a = [q.astype(np.float32) for q in stone(side)]
    # a cooling column cracks across, too: bowed, not everywhere right through
    y = np.arange(N, dtype=np.float32)[:, None]/N*2
    cross = np.zeros((N, N), np.float32)
    for at in np.cumsum(side.r.uniform(.22, .46, 6))-.15:
        off = np.abs((y-at-.03*side.noise(.9)-.006*side.noise(.08)+1) % 2-1)
        cross = np.maximum(cross, step(.013, .004, off)*step(-.35, .05, side.noise(.8)))
    a[0], a[1], a[3] = a[0]*(1-.72*cross[..., None]), a[1]-.012*cross, a[3]*(1-.5*cross)
    m, b, c = moss(top, .25), stone(top, 0., 1.4), stone(bare, 0., 1.5)
    cover = step(-.35, .05, top.noise(.5)+.25*top.noise(.09)+.10)
    m = (mix(b[0], m[0], cover), b[1]*.6+m[1]*.8*cover, b[2]*(1-cover)+m[2]*cover, b[3]*(1-cover)+m[3]*cover)
    join = lambda k: np.concatenate([a[k], np.concatenate([m[k], c[k]], 0)], 1)
    normal = np.concatenate([side.normal(a[1]), np.concatenate([top.normal(m[1]), bare.normal(c[1])], 0)], 1)
    rock('basalt', join(0), normal, join(2), join(3), True)


def lava_moss():
    s = Sheet(311, 1024, 1024, 2., 2.)
    m, c = moss(s), clinker(s)
    cover = step(-.62, -.30, s.noise(.55)+.22*s.noise(.08)+.25*np.clip(m[1]/.08, 0, 1))
    height = c[1]*.8+(m[1]+.018)*cover
    rock('lava_moss', mix(c[0], m[0], cover), s.normal(height), c[2]*(1-cover)+m[2]*cover, s.open(height, .05, 11.)*(c[3]*(1-cover)+cover), True)


def lava_raw():
    s = Sheet(321, 1024, 1024, 2., 2.)
    col, height, rough, ao = clinker(s, .24)
    rock('lava_raw', col, s.normal(height), rough, ao, True)


def moss_deep():
    s = Sheet(331, 1024, 1024, 2.6, 2.6)
    col, height, rough, ao = moss(s)
    ground('moss_deep', s, col, height, rough, ao, .10)


def moss_lava():
    """old lava that the moss has nearly won: black teeth between the cushions"""
    s = Sheet(341, 1024, 1024, 3.6, 3.6)
    m, c = moss(s, .12), clinker(s, .8)
    teeth, felt = s.blur(c[1], .035)*2.3+.35*c[1], m[1]*1.35+.052+.055*s.noise(1.3)+.040*s.noise(.42)+.026*s.noise(.13)
    cover = step(-.010, .014, felt-teeth)
    ground('moss_lava', s, mix(c[0], m[0], cover), np.maximum(teeth, felt), c[2]*(1-cover)+m[2]*cover, s.open(np.maximum(teeth, felt), .06, 8.)*(c[3]*(1-cover)+cover), .16)


def rock_basalt():
    """broken basalt, for steep ground: slabs and edges"""
    s = Sheet(351, 1024, 1024, 4., 4.)
    col, height, rough, ao = stone(s, .7, 1.)
    y, x = np.meshgrid(np.arange(s.h)/s.h, np.arange(s.w)/s.w, indexing='ij')
    slab = s.pillows(.75, 1.)
    crack = step(.30, .06, slab+.10*s.noise(.12))
    facets = np.floor((slab+.35*s.noise(.7))*4)/4
    height = height*1.8+.12*s.blur(facets.astype(np.float32), .012)+.05*s.noise(1.2)-.05*crack
    clink = clinker(s, .3)
    raw = step(.1, .6, s.noise(1.3))
    col = mix(col*(1-.55*crack[..., None]), clink[0]*1.1, raw*.7)
    ground('rock_basalt', s, col, height+.5*clink[1]*raw, rough*(1-raw)+clink[2]*raw, s.open(height, .07, 6.)*(1-.4*crack), .22)


def farm():
    """four strips of four metres, eight metres high: white boards, tarred boards, sods, meadow. Below the first two, an eighth high: door and window"""
    H, W = 1024, 256
    strips = []
    for k, seed in enumerate((361, 362, 363, 364)):
        s = Sheet(seed, H, W, 8., 4.)
        y, x = np.meshgrid((np.arange(H)+.5)/H*8, (np.arange(W)+.5)/W*4, indexing='ij')
        if k < 2:
            wide = .16
            n = np.floor(x/wide).astype(int)
            t = x/wide-n
            tone = s.r.random(64)[n]
            seam = 1-step(.02, .10, np.minimum(t, 1-t))
            grain = s.noise(.012, 1.2, 33.)
            wear = step(.30, .95, s.noise(.18, 1.6, 8.)+.35*s.noise(.03, 1., 10.)+.25*(tone-.5))
            wood = np.array([.20, .175, .145])*(1+.35*grain[..., None])
            paint = (np.array([.66, .65, .60]) if k == 0 else np.array([.030, .027, .025]))*(.90+.16*tone[..., None])*(1+.05*grain[..., None])
            col = mix(paint, wood if k == 0 else wood*.5, wear*(.55 if k == 0 else .4))
            grime = step(.9, .0, np.abs(y-6.9)+.5*s.noise(.3))
            col = col*(1-.35*grime[..., None])*(1-.75*seam[..., None])
            # Rain catches under the nails, in pairs near the edges of each board.
            d = .86*(y/.86-np.floor(y/.86)-.5)
            dx = .16*(np.abs(t-.5)-.29)
            metal = step(.013, .004, np.hypot(dx, d))
            drip = np.exp(-np.abs(dx)*82.-np.abs(d)*11.)*(d > 0)*(.78+.30*grain)
            col = mix(col, (.154, .068, .028), .57*drip)
            col = mix(col, (.084, .082, .071), metal)
            height = -.012*seam+.0012*grain-.001*wear+.004*metal
            strips.append((col, s.normal(height), np.clip(.62+.2*wear, 0, 1), np.clip(1-.5*seam, 0, 1)))
        elif k == 2:
            # sods are cut like bricks and laid herring-bone, the layers sag and grow together
            row = y/.15+.35*s.noise(.9)
            j = np.floor(row).astype(int)
            t = row-j
            u = x/.42+.5*(j % 2)+(t-.5)*np.where(j % 2, .8, -.8)
            seam = 1-step(.03, .20, np.minimum(np.minimum(t, 1-t), .8*np.minimum(u % 1, 1-u % 1)))
            m = moss(s, .5)
            earth = np.array([.075, .052, .032])*(1+.45*s.noise(.05, 1.3)[..., None])
            green = step(-.05, .65, s.noise(.45)+.35*s.noise(.05)+.2)
            col = mix(earth, m[0]*.8, green*.75)*(1-.6*seam[..., None])
            height = .02*s.noise(.1)-.03*seam+.4*m[1]*green
            strips.append((col, s.normal(height), np.full(seam.shape, .93), np.clip(1-.6*seam, 0, 1)))
        else:
            blades = s.noise(.035, 1., 5.5)
            tuft = s.noise(.28, 2.)
            t = np.clip(.45+.32*blades+.25*tuft, 0, 1)
            col = ramp(t, [(0, (.018, .022, .007)), (.4, (.070, .105, .018)), (.75, (.145, .205, .034)), (1, (.27, .30, .09))])
            col = mix(col, (.32, .26, .12), step(.55, 1.1, s.noise(.03, .8, 6.)+.3*tuft)*.5)
            for flower, much in (((.75, .62, .05), 1.30), ((.70, .70, .66), 1.36)):
                col = mix(col, flower, step(much, much+.12, s.noise(.05, 3., 1., .02)+.4*s.noise(.9)))
            height = .025*tuft+.012*blades
            strips.append((col, s.normal(height), np.full(t.shape, .9), np.clip(.55+.6*t, 0, 1)))
    col, normal, rough, ao = (np.concatenate([p[k] for p in strips], 1) for k in range(4))
    # door and window, drawn upright into the lowest eighth
    def frame(x0, x1, y0, y1):
        return slice(int(y0*H), int(y1*H)), slice(int(x0*4*W), int(x1*4*W))
    for (x0, x1), window in (((.0, .125), False), ((.25, .375), True)):
        a = frame(x0, x1, .875, 1.)
        h, w = col[a].shape[:2]
        v, u = np.meshgrid((np.arange(h)+.5)/h, (np.arange(w)+.5)/w, indexing='ij')
        u, v = (u-.08)/.84, (v-.08)/.88
        rim = np.minimum(np.minimum(u, 1-u)*(1.), np.minimum(v, 1-v)*(1. if window else 2.))
        pane = Sheet(838 + int(window), h, w, 1. if window else 2., 1.)
        flake, grain = pane.noise(.034, 1.6, 4.), pane.noise(.12, 1.7, 5.)
        putty = step(.086, .111, rim)
        if window:
            # Thin linen on one side, six slightly different panes and a bevel on the putty.
            bar = np.minimum(np.abs(u-.5), np.minimum(np.abs(v-.36), np.abs(v-.68)))
            glass = putty*step(.020, .034, bar)
            linen = step(.28, .135, u+.036*np.cos(v*6.))*(.77+.17*np.cos(u*112.))
            lit = np.where(u>.5, .75, 1.)*np.where(v<.36, 1., np.where(v<.68, .91, .72))
            room = ramp(np.clip(v+.10*grain, 0, 1), [(0, (.25, .18, .13)), (.50, (.52, .242, .06)), (1, (.12, .052, .022))])
            room = mix(room*lit[..., None], (.58, .42, .23), linen)
            c = mix(np.array([.63, .59, .50])*(.98+.10*flake[..., None]), room, glass)
            r, hgt = .56-.35*glass, .012*(1-glass)+.00035*flake
        else:
            plank = step(.08, .01, np.minimum((u*5) % 1, 1-(u*5) % 1))
            fade = step(.18, .95, .40*grain+.20*flake+.34*v)
            red = mix(np.array([.37, .042, .021])*(1+.13*grain[..., None]), (.30, .155, .087), fade)
            c = mix(np.array([.64, .6, .53]), red*(1-.63*plank[..., None]), putty)
            # Hammered iron hinges, their pins, the latch and a dark apron at the foot.
            hinge = np.minimum(np.abs(v-.22), np.abs(v-.75))
            iron = ((hinge<.020) & (u>.086) & (u<.42-4*hinge)) | ((hinge<.042) & (np.abs(u-.112)<.031))
            handle = np.hypot((u-.82)*.6, (v-.55)*1.2) < .035
            c = mix(c, (.044, .038, .032), iron)
            c = mix(c, (.28, .19, .08), handle)
            c *= (1-.42*step(.69, .92, v+.04*grain))[..., None]
            r, hgt = .56+.14*fade-.26*handle, .013*(1-putty)-.008*plank+.001*grain+.01*iron+.022*handle
        col[a], rough[a], ao[a] = c, r, pane.open(hgt, .03, 17.)
        normal[a] = pane.normal(hgt)
    rock('farm', col, normal, rough, ao)


ALL = [basalt, lava_moss, lava_raw, moss_deep, moss_lava, rock_basalt, farm]
if __name__ == '__main__':
    for f in ALL:
        if len(sys.argv) < 2 or f.__name__ in sys.argv[1:]:
            f()
