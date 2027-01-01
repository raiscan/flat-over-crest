"""Brushes that all rallycross cars share, on top of ../shell/brush.py. A car's pictures.py sets FOC_CAR and the search path, and says `from rxpaint import *`."""
from brush import *
import paint as CP_


def interior(one, two, three, pillar=(214, 214, 210), cloth=((196, 116, 40), (58, 57, 60)), hide=(96, 74, 52), **more):
    """the picture of the cabin. one, two, three: the car's colours as things in the cabin wear them; pillar: the bare metal of floor and doors; lining: the cloth under the roof and inside the pillars; cloth: points and ground of the seat; hide: what the wheel is wrapped in; more: other colours by their names in ../rx/rxcabin.py"""
    c = dict(pillar=pillar, cream=(238, 230, 206), card=(176, 128, 78), wood=(214, 172, 112), scarlet=(196, 30, 28), ink=(24, 24, 26), one=one, two=two, three=three, lining=(128, 122, 111), amber=(206, 128, 44), rubber=(26, 26, 27), chalk=(214, 210, 198), note=(246, 226, 104), blue=(40, 78, 156), green=(58, 122, 52)); c.update(more); TX.EXTRA.clear(); TX.EXTRA.update(c); TX.interior()
    f = OUT + 'interior_col.webp'; col = Image.open(f).convert('RGB'); s = col.width; tri = lambda a, p: abs((a + p / 2) % p - p / 2); w = Image.new('RGB', (s, 96)); w.putdata([cloth[0 if tri(x, 16) + tri(y + 8 * ((x + 8) // 16 % 2), 16) < 3.2 else 1] for y in range(96) for x in range(s)])
    col.paste(w, (0, 320)); col.paste(CP_.hide(hide, 160, 60, .80, 1.12), (0, 512)); col.save(f, quality=90, method=6)


def dial(size, top, red, ink, ground, maker, numbers=range(0, 10), div=5, sub='x1000', mark=(214, 40, 30), ring=None):
    """a rev counter: plain figures, red from where this engine stops"""
    q = 4; S = size * q; im = Image.new('RGB', (S, S), ground); d = ImageDraw.Draw(im); c = S / 2; R = S / 2; at = lambda v, r: (c + math.cos(math.radians(225 - 270 * v / top)) * r * R, c - math.sin(math.radians(225 - 270 * v / top)) * r * R)
    if ring: d.ellipse([c - R * .985, c - R * .985, c + R * .985, c + R * .985], outline=ring, width=int(R * .035))
    d.arc([c - R * .95, c - R * .95, c + R * .95, c + R * .95], -225 + 270 * red / top, 45, fill=mark, width=int(R * .11))
    for k in range(int(top * div) + 1): v = k / div; big = k % div == 0; d.line([*at(v, .935), *at(v, .77 if big else .86)], fill=mark if v > red + 1e-6 else ink, width=int(R * (.032 if big else .012)))
    for v in numbers: d.text(at(v, .625), str(v), fill=mark if v > red else ink, font=font(XB, S * (.112 if max(numbers) < 10 else .092 if v < 10 else .078)), anchor='mm')
    d.text((c, c + R * .32), sub, fill=ink, font=font(CB, S * .046), anchor='mm'); t = fit(text_img(maker, 120, (*ink, 255), XBI), w=S * .30); im.paste(t, (int(c - t.width / 2), int(c + R * .70 - t.height / 2)), t); return im.resize((size, size), Image.LANCZOS)


def dash(tach, speed, small=(), labels=(), plaque=(), emblem=None, trip=None, ink=(28, 28, 30), panel=(20, 20, 22), glow=(250, 190, 70)):
    """faces and lettering in one picture; the places are those of ../cockpit/kit.py. small: up to four pictures; labels: words over the switches; plaque: (text, x, y, height) lines"""
    s = 1024; col = Image.new('RGB', (s, s), panel)
    def at(im, box): col.paste(im.resize((box[2] - box[0], box[3] - box[1]), Image.LANCZOS), box[:2])
    at(tach, (0, 0, 384, 384)); at(speed, (384, 0, 768, 384))
    for im, box in zip(small, ((768, 0, 1024, 256), (768, 256, 1024, 512), (0, 384, 256, 640), (256, 384, 512, 640))): at(im, box)
    if trip: at(trip, (512, 512, 1024, 768))
    if labels: im = Image.new('RGB', (1536, 192), panel); d = ImageDraw.Draw(im); n = len(labels); [d.text((768 + 1229 * (k / (n - 1) - .5), 96), t, fill=(236, 234, 226), font=font(CB, 104 if max(map(len, labels)) < 6 else 78), anchor='mm') for k, t in enumerate(labels)]; at(im, (0, 640, 512, 704))
    if plaque: col.paste(CP.engraved((384, 128), [(t, .5, y, h, CP.CB if k == 0 else CP.CS) for k, (t, y, h) in enumerate(plaque)], ground=(214, 216, 218), ink=ink, holes=False), (0, 704))
    if emblem: e = Image.new('RGB', emblem.size, (24, 24, 26)); e.paste(emblem, (0, 0), emblem); at(e, (768, 768, 1024, 1024))
    d = ImageDraw.Draw(col)
    for i, c in enumerate(((13, 13, 14), CP.CREAM, (214, 40, 30), (242, 112, 24), (238, 238, 232), (92, 92, 96), (28, 28, 30), (40, 150, 70))): d.rectangle([i * 64, 960, i * 64 + 63, 1023], fill=c)
    col.save(OUT + 'dash_col.webp', quality=88, method=6)


def speedometer(top, step, ink, ground, unit='km/h'): return CP.face(384, top, step / 4, 1, labels=[str(int(k * step / 4)) if k % 4 == 0 else '' for k in range(int(top / step * 4) + 1)], unit=unit, numsize=.125, ink=ink, ground=ground, fnt=CP.CB, ring=False)


def materials_of(limit, top, rim=None, cage=None, gone=('plate',), **more):
    """the table of materials: what the needles count, and the few things that differ from car to car"""
    M = materials(); [M.pop(k, None) for k in gone]; turn = round(-1.5 * math.pi, 6)
    if rim: M['rim'].update(rim)
    if cage: M['cage'].update(cage)
    for k, v in more.items(): M.setdefault(k, {}).update(v)
    M['needles'] = {'needle_rpm': dict(zero_angle=0.0, full_angle=turn, zero_value=0, full_value=limit, unit='rpm', axis='local Z'), 'needle_speed': dict(zero_angle=0.0, full_angle=turn, zero_value=0, full_value=top, unit='km/h', axis='local Z')}; write_json(M, 'materials.json')


def race_boards(im, wh, caption, ink, roof_at=None, roof_wh=None):
    """Leave the middles clear for the player's race number."""
    if roof_at:
        w, h = [int(a * PPM) for a in roof_wh]
        top = Image.new('RGBA', (w, h))
        ImageDraw.Draw(top).rounded_rectangle([0, 0, w-1, h-1], 16, (248, 248, 245, 255), K, 5)
        T_.paste(im, top, *roof_at)
    door = board(wh, 'RALLYCROSS', caption, ink)
    # Short tabs at either end of the black header, in the team's colour.
    d = ImageDraw.Draw(door)
    for sx in (-1, 1):
        for a in (.052, .080):
            def p(u, v): return (int((.5 + sx*(.5-u))*door.width), int(v*door.height))
            d.polygon([p(a, .041), p(a+.015, .041), p(a+.036, .113), p(a+.021, .113)], (*ink, 255))
    return door


def escutcheon(im, chart, y, z, width=.140):
    """The thumb recess under a door pull. The pull itself is metal in the model."""
    if im.mode == 'L':
        coachline(im, chart, [(y-width*.38, z-.005), (y+width*.38, z-.005)], .036, 85)
        return
    p = Image.new('RGBA', (360, 116))
    d = ImageDraw.Draw(p)
    d.rounded_rectangle((4, 2, 355, 112), 54, (235, 233, 218, 172))
    d.rounded_rectangle((4, 0, 355, 103), 51, (23, 21, 20, 140))
    d.rounded_rectangle((16, 20, 343, 94), 34, (52, 48, 41, 118))
    chart.paste(im, p, y, z-.004, w=width)


def arch_screws(im, chart, y, z, radius, sweep, n):
    fasteners(im, chart, [(y + radius * math.cos(a), z + radius * math.sin(a))
                          for a in (math.radians(sweep[0] + (sweep[1] - sweep[0]) * j / (n-1)) for j in range(n))])


def numbers_of(side, sw, sh, top, tw, th):
    """on both flanks, and on the roof, to be read from behind"""
    put_numbers(side, sw, sh, top, tw, th); J = json.load(open(OUT + 'number.json')); [j.update(angle=-j['angle']) for j in J if j['name'] == 'roof']; write_json(J, 'number.json')


def rings_on(im, chart, at, r, colours):
    """plain round spots of one colour within another, for masks"""
    for (a, b), q, c in zip(at, r, colours): chart.zone(im, ((a - q - .01, b - q - .01), (a + q + .01, b + q + .01)), [([(a + q * math.cos(t), b + q * math.sin(t)) for t in [k * math.tau / 48 for k in range(48)]], c)], im.getpixel(tuple(int(v) for v in chart.pt(a + q + .008, b))))
