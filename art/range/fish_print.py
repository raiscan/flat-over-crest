"""A hand-painted entry number on each bin, with two bands from the same tins as the pennant."""
import json
import math
import random
import sys
from pathlib import Path
from shutil import copyfile
from PIL import Image, ImageDraw, ImageFilter, ImageOps

sys.dont_write_bytecode = True
from shed_materials import relief
sys.path.insert(0, 'art/cockpit')
import paint as clocks

here = Path('assets/car/fishtank/tex')
other = Path('assets/car/knucklebone/tex')
copyfile(other / 'digits.png', here / 'digits.png')
old = json.loads((other / 'materials.json').read_text())
materials = {k: v for k, v in old.items() if k.startswith('lamp_') or k in ('trim', 'metal_dark', 'paint', 'glass', 'visor', 'needles')}
materials['paint']['roughness'] = .53
materials['needles']['needle_rpm']['full_value'] = 6000
materials['needles']['needle_speed']['full_value'] = 140
materials['dash'] = dict(roughness=.41, textures=dict(color='dash_col.webp'))
materials['glass']['opacity'] = .086
materials['lamp_glass'].update(opacity=.14, base=[.085, .66, .86])
for name, colour, rough in [
    ('metal_bright', 'cccbc3', .26), ('steel', '7c8078', .45), ('rubber', '262627', .77), ('shade', '272b23', .64),
    ('field', '535f40', .55), ('ivory', 'fff5db', .35), ('ink', '111016', .25), ('goldfish', 'ff830a', .28),
    ('lemon', 'ffd464', .33), ('tangerine', 'eb4e0a', .32), ('navy', '14253d', .51),
    ('silver', 'd0e3e6', .27), ('blueback', '31516b', .34), ('fin', '83968b', .49),
    ('ash', 'b9814d', .65), ('red', 'd52b28', .39), ('peach', 'f69b79', .38),
    ('aqua', '87edee', .17), ('lagoon', '178caa', .29)]:
    materials[name] = dict(base=[round((x / 255) ** 2.2, 5) for x in bytes.fromhex(colour)], roughness=rough)
materials['metal_bright']['metallic'] = .93
materials['paint']['clearcoat'] = .38
materials['steel'].update(metallic=.71, textures=dict(normal='casting_nrm.jpg'))
materials['field'].update(base=[1, 1, 1], metallic=.18, textures=dict(color='cast.webp', normal='casting_nrm.jpg'))
for name in ('goldfish', 'silver'):
    materials[name].update(clearcoat=.76, textures=dict(normal='scales_nrm.jpg'))
materials['silver']['metallic'] = .39
(here / 'materials.json').write_text(json.dumps(materials, indent=1))

# The old castings still show under the new top coat. The little repeating scales
# fit both the admiral and the ammunition.
rng = random.Random('foundry')
def grain(n):
    return Image.frombytes('L', (n, n), rng.randbytes(n*n)).resize((128, 128), Image.Resampling.BICUBIC)
casting = Image.blend(Image.blend(grain(10), grain(37), .51), grain(128), .28)
cast = ImageOps.colorize(casting, '#3c492e', '#74805b')
cast.save(here / 'cast.webp', quality=81)
relief(here / 'casting_nrm.jpg', casting, .43)
fish = Image.new('L', (128, 128), 119)
f = ImageDraw.Draw(fish)
for j in range(-3, 9):
    for i in range(-1, 6):
        x, y = i * 32 - (j % 2) * 16, j * 16
        f.ellipse((x - 16, y - 22, x + 16, y + 20), 132, outline=71, width=2)
        f.arc((x - 14, y - 20, x + 14, y + 17), 17, 122, fill=197, width=3)
relief(here / 'scales_nrm.jpg', fish.filter(ImageFilter.GaussianBlur(1)), 1.08)

N = 2048
mask = Image.new('P', (N, N))
mask.putpalette([255, 0, 0, 0, 255, 0, 0, 0, 255])
m = ImageDraw.Draw(mask)
printwork = Image.new('RGBA', (N, N))
d = ImageDraw.Draw(printwork)
numbers = []

def rect(u, v, w, h):
    return tuple(round(k * N) for k in (u - w / 2, v - h / 2, u + w / 2, v + h / 2))

for k in [1, 2]:
    m.rectangle(rect(.04 + k * .08, .965, .066, .06), fill=k)
for s, edge in [(1, .37), (-1, .18)]:
    def here_at(y):
        return edge - (y - .91) * .17
    m.rectangle(rect(.5, here_at(1.218), .673, .015), fill=1)
    m.rectangle(rect(.5, here_at(1.262), .673, .0015), fill=2)
    m.rectangle(rect(.5, here_at(1.142), .673, .005), fill=2)
    v = here_at(1.174)
    for r, ink in [(.051, '#20251c'), (.048, '#fff6e1')]:
        d.ellipse(rect(.5, v, r, r * .895), fill=ink)
    numbers.append(dict(name='right' if s == 1 else 'left', u=.5, v=v, width=.035, height=.027, angle=0, color=[.008, .014, .022]))
# Both sides of the turret show the little commander, as painted by the children.
cream, ink, orange, gold = '#fff3cf', '#182334', '#ff7614', '#ffd452'
def badge(u, v, flip):
    def pt(x, y):
        return (round(u * N + x * flip), round(v * N + y))
    def blob(x, y, rx, ry, col, edge=ink, w=3):
        X, Y = pt(x, y)
        d.ellipse((X-rx, Y-ry, X+rx, Y+ry), fill=col, outline=edge, width=w)
    def shape(points, col, edge=ink):
        outline = [pt(*p) for p in points]
        d.polygon(outline, fill=col)
        d.line(outline + outline[:1], fill=edge, width=4, joint='curve')
    for x, y, r in [(88, -14, 10), (106, -38, 8), (120, -26, 4)]:
        blob(x, y, r, r, '#91dce7', cream, 2)
    shape([(-30,-4), (-84,-31), (-78,5), (-91,36), (-36,18)], orange)
    blob(7, 6, 58, 35, cream, cream, 6)
    blob(7, 6, 55, 32, orange)
    blob(8, 22, 34, 11, gold, gold)
    shape([(-6,-19), (-13,-39), (3,-51), (45,-50), (37,-30), (55,-22), (29,-21)], ink, cream)
    d.line([pt(-4,-29), pt(36,-34)], fill=gold, width=5)
    blob(30, -3, 17, 17, cream)
    blob(36, -5, 8, 8, ink)
    blob(33, -8, 3, 3, cream, cream)
    blob(60, 10, 9, 8, '#c9482a')
    shape([(1,4), (-24,18), (-22,-1)], gold)
    d.line([pt(-70,13),pt(-54,8)], fill=gold, width=4)
    for i in range(2):
        xx = -132 + 15 * i
        d.line([pt(xx,-19), pt(xx+14,1),pt(xx-4,24)], fill=cream, width=7)

for s, edge in [(1, .37), (-1, .18)]:
    # A shallow wave, climbing just below the gun shield.
    trail = []
    for i in range(251):
        u = .25 + .002 * i
        v = edge - .115 + .004 * math.sin(105 * u)
        trail.append((round(N * u), round(N * v)))
    m.line(trail, fill=2, width=8)
    m.line([(x, y+9) for x, y in trail], fill=1, width=4)
    # Water streaks running down from the gunmetal bolts.
    for j in range(7):
        u = .5 - s * (-.008 + j * .1525) * .19
        v = edge - .16
        for x in range(-5,6):
            yy = round(v*N)
            d.line((round(u*N)+x, yy, round(u*N)+x, yy + rng.randint(9, 45)),
                   (34,22,13,rng.randrange(17, 51)))
    badge(.5 - s * .398 * .19, edge - (1.742 - .91) * .17, s)
    # Pale scuffs, a thin black door seal and two staples on either end of the bins.
    for h in [1.061, 1.288]:
        d.rectangle(rect(.5, edge - (h-.91)*.17, .665, .00185), '#1c211f95')
        for i in range(112):
            u = rng.uniform(.172, .828)
            v = edge - (h-.91)*.17 + rng.uniform(-.0035, .0035)
            d.rectangle(rect(u, v, rng.uniform(.0008, .0055), .00068), rng.choice(['#58403182', '#eed89e62']))
    for i in [-1, 1]:
        u = .5 + i * .269
        v = edge - (1.171 - .91) * .17
        d.rectangle(rect(u, v, .047, .018), ink)
        for x in [-.015, 0, .015]:
            for y in [-.004, 0, .004]:
                d.rectangle(rect(u+x, v+y, .011, .0015), '#e1d6a5')

# A pair of eyes, chevrons and a shark's grin on the leading edge of the splash board.
for s in [-1, 1]:
    for i in range(2):
        def mark(z, x):
            return (round(N * (.5 + z * .19)), round(N * (.59 - x * s * .165)))
        x = .271 + .129 * i
        m.line([mark(-1.58, x+.102),mark(-1.74, x),mark(-1.86, x+.097)], fill=i+1, width=18, joint='curve')
    for r, c in [(.04, ink), (.035, cream), (.022, ink)]:
        d.ellipse(rect(.167, .59 + s * .022, r, r*.85), fill=c)
    d.ellipse(rect(.162, .59 + s * .024, .006, .006), fill=cream)
def tooth(x, z):
    return (round(N * (.5 + z * .19)), round(N * (.59 - x * .165)))
for s in [-1, 1]:
    # A pair of wide recognition flashes across the rear deck.
    for z, k, width in [(1.524, 1, 32), (1.427, 2, 13)]:
        m.line([tooth(0,z+.36), tooth(.753*s,z)], fill=k, width=width)
    for z in [-2.266,-1.418,1.39,1.985]:
        d.line([tooth(.21*s,z), tooth(.637*s,z)], fill='#291f1b89', width=3)
        d.line([tooth(.21*s,z+.009), tooth(.637*s,z+.009)], fill='#ebdcb451', width=2)
    for i in range(195):
        z = rng.uniform(-2.29, 2.054)
        x = s * rng.uniform(.63, .694)
        d.line([tooth(x,z), tooth(x+.006,z+rng.uniform(.008,.041))],
               fill=rng.choice(('#37281c7f', '#e6cab380')), width=rng.randint(1, 3))
d.polygon([tooth(-.48,-2.122), tooth(-.35,-2.271), tooth(0,-2.311), tooth(.35,-2.271), tooth(.48,-2.122), tooth(0,-2.208)], fill=ink)
for i in range(-5, 6):
    x = .071 * i
    z = -2.187 + .117 * abs(x)
    d.polygon([tooth(x-.034,z),tooth(x+.034,z),tooth(x,z-.097)], fill=cream)

# Enamel on the stern, and a chequered pennant on the aerial.
d.rectangle(rect(.1795, .8365, .291, .055), fill=ink)
d.rounded_rectangle(rect(.1795, .8365, .277, .046), radius=9, outline=cream, width=4)
d.text((round(.1795*N), round(.8365*N)), 'GONE FISHING', fill=cream, anchor='mm', font=clocks.font(clocks.CB, 63))
for j in range(4):
    for i in range(6):
        m.rectangle(rect(.785 + i * .03, .81 + j * .03, .03, .03), fill=1+(i+j)%2)
mask.save(here / 'livery_mask.png', bits=2, optimize=True)
printwork.save(here / 'livery_decals.webp', lossless=True)
(here / 'number.json').write_text(json.dumps(numbers, indent=1))

# A clock for the engine, a clock for the fish and a clock for the road.
dial = Image.new('RGB', (768, 256), '#141819')
brush = ImageDraw.Draw(dial)
for i, label in enumerate(['x1000', '', 'km/h']):
    x = 256 * i + 128
    intervals = [6, 2, 7][i]
    for j in range(intervals * 5 + 1):
        a = math.radians(135 + j * 54 / intervals)
        def tick(r):
            return (round(x+r*math.cos(a)), round(128+r*math.sin(a)))
        colour = '#ff6633' if i == 0 and j >= 25 or i == 1 and j <= 2 else '#89edad' if i == 1 and j >= 8 else cream
        major = j % 5 == 0
        brush.line([tick(96 if major else 105),tick(117)], fill=colour, width=5 if major else 2)
        if major:
            digit = ['0', '', '1'][j//5] if i == 1 else str((j//5) * (1 if i == 0 else 20))
            brush.text(tick(78), digit, fill=colour, font=clocks.font(clocks.CB, 27), anchor='mm')
    brush.text((x, 186),label,fill=cream,font=clocks.font(clocks.CB, 22),anchor='mm')
    if i == 1:
        brush.ellipse((x-32, 44, x+43, 92),fill=orange)
        brush.polygon([(x-12, 68),(x-51, 39),(x-51, 95)],fill=orange)
        brush.ellipse((x+14, 53, x+31, 70),fill=ink)
dial.save(here / 'dash_col.webp', lossless=True)
