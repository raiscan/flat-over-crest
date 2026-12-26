"""Paint every picture of the Midge (plain python3): python3 pictures.py [name ...]. Tyres, metal, overalls and leather are those of other cars; the rest is painted here with the brushes of ../car_p/textures.py."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); os.environ['FOC_CAR'] = HERE; sys.path[:0] = [HERE] + [os.path.join(HERE, '..', p) for p in ('shell', 'cockpit', 'car_p')]
import textures as TX
from textures import *
ONE, TWO, THREE = (255, 0, 0), (0, 255, 0), (0, 0, 255)                     # the three colours of the car
DOOR_AT, DOOR_WH = (-.120, .455), (.400, .284)                              # board on both flanks
NOSE_AT, NOSE_WH = (0, 1.030), (.440, .312)                                 # and on the bonnet, read from ahead
LIME, AMBER, RED_L, ICE = (190, 240, 60), (250, 180, 40), (236, 60, 40), (90, 190, 240)


def livery_mask():
    """the hump over the back wheel carries bands like the body of an insect, broader towards the tail; a pale line runs along the foot of the car and beside the bonnet; the wing has the second colour"""
    im = Image.new('RGB', (N, N), ONE); lean = .30; bands = [(-.560, -.615), (-.720, -.790), (-.880, -.970), (-1.050, -1.165), (-1.245, -1.390)]
    for ch in (R_, L_): ch.zone(im, ((-1.74, .11), (1.72, 1.16)), [([(a + lean * (z - .60), z) for a, z in ((p, .10), (p, 1.2), (q, 1.2), (q, .10))], TWO) for p, q in bands] + [([(1.72, .100), (1.72, .185), (-.50, .185), (-.50, .100)], THREE)], ONE)
    top = [([(s * .40, p + .055), (s * .82, p + .030), (s * .82, q + .030), (s * .40, q + .055)], TWO) for p, q in bands for s in (-1, 1)]      # over the crest of the wing they run on, and end at the channel beside the cockpit
    top += [([(s * x, y) for x, y in ((.440, 1.70), (.462, 1.70), (.452, 1.05), (.442, .62), (.420, .62), (.430, 1.05))], THREE) for s in (-1, 1)] + [([(-.80, -1.530), (.80, -1.530), (.80, -1.80), (-.80, -1.80)], TWO)]
    T_.zone(im, ((-.82, -1.76), (.82, 1.72)), top, ONE); F_.zone(im, ((-.81, .11), (.81, .175)), [([(-.81, .10), (.81, .10), (.81, .170), (-.81, .170)], THREE)], ONE); save_mask(im)


def save_mask(im):
    """with the plain patches of the three colours; only these and the steps between them, a third of the bytes"""
    d = ImageDraw.Draw(im)
    for k, c in ((1, ONE), (2, TWO), (3, THREE)): x, y = LY.SW[k][0] * N, (1 - LY.SW[k][1]) * N; d.rectangle([x - 60, y - 60, x + 60, y + 60], fill=c)
    ramp = list(dict.fromkeys(tuple(round(p + (q - p) * k / 12) for p, q in zip(a, b)) for a, b in ((ONE, TWO), (ONE, THREE), (TWO, THREE)) for k in range(13))); pal = Image.new('P', (1, 1)); pal.putpalette(sum(ramp, ()) + ramp[0] * (256 - len(ramp))); im.quantize(palette=pal, dither=0).save(OUT + 'livery_mask.png', optimize=True)


def board(wh, top, foot, ink):
    """empty in the middle: the game prints the number"""
    w, h = int(wh[0] * PPM * 2), int(wh[1] * PPM * 2); im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im); b = int(h * .150); r = 26; d.rounded_rectangle([0, 0, w - 1, h - 1], radius=r, fill=(248, 248, 245, 255), outline=K, width=6)
    d.rounded_rectangle([0, 0, w - 1, b], radius=r, fill=K); d.rectangle([0, b - r, w - 1, b], fill=K); d.rounded_rectangle([0, h - 1 - b, w - 1, h - 1], radius=r, fill=K); d.rectangle([0, h - 1 - b, w - 1, h - 1 - b + r], fill=K)
    for t, y in ((text_img(top, 60, W, CB, track=6), b * .52), (text_img(foot, 60, (*ink, 255), XBI), h - b * .50)): t = fit(t, h=b * .52); mid(im, fit(t, w=w * .88) if t.width > w * .88 else t, w / 2, y)
    return im


def bottle(s):
    """round sticker: a green bottle, and a midge that thinks better of it"""
    q = 3; S = s * q; u = S / 100; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); ink = (28, 30, 34, 255); lime = (168, 214, 44, 255); pale = (250, 248, 238, 255); o = lambda x, y, a, b, **k: d.ellipse([(x - a) * u, (y - b) * u, (x + a) * u, (y + b) * u], **k)
    o(50, 50, 49, 49, fill=pale); o(50, 50, 46.5, 46.5, outline=ink, width=int(2.4 * u)); d.rounded_rectangle([24 * u, 34 * u, 44 * u, 72 * u], radius=5 * u, fill=lime); d.rectangle([30 * u, 25 * u, 38 * u, 35 * u], fill=lime); d.rounded_rectangle([28.5 * u, 19 * u, 39.5 * u, 26 * u], radius=2 * u, fill=ink); d.rectangle([24 * u, 45 * u, 44 * u, 62 * u], fill=pale); mid(im, fit(text_img('NO', 90, ink, XB), h=8 * u), 34 * u, 53.5 * u)
    for a, b, c, e in ((60, 32, 8, 5), (68, 29, 7, 4.5)): o(a, b, c, e, fill=(170, 196, 214, 255), outline=ink, width=int(1.1 * u))
    o(66, 44, 8.5, 5.5, fill=ink); o(76, 40, 4.6, 4.6, fill=ink); o(77.5, 38.5, 1.4, 1.4, fill=pale); d.line([79 * u, 42 * u, 86 * u, 47 * u], fill=ink, width=int(1.3 * u))
    for x in (60, 65, 70): d.line([x * u, 48 * u, (x - 2) * u, 55 * u, (x + 1) * u, 60 * u], fill=ink, width=int(1.1 * u), joint='curve')
    mid(im, fit(text_img('NO BITE', 120, ink, XB), w=52 * u), 50 * u, 80 * u); return im.resize((s, s), Image.LANCZOS)


def livery_decals():
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0)); d = ImageDraw.Draw(im); b = board(DOOR_WH, 'THE ISLAND LAP', 'WIND IT UP AND LET GO', LIME); f = board(NOSE_WH, 'THIMBLE', 'MIND THE MIDGE', LIME); pot = bottle(400)
    for ch in (R_, L_): ch.paste(im, b, *DOOR_AT, w=DOOR_WH[0]); ch.paste(im, pot, -.455, .560, w=.150, rot=-6 if ch is R_ else 6); ch.paste(im, sign('DECKCHAIR RADIO', 60, W, (24, 24, 27, 255), CBI), 1.440, .2300, h=.034)
    T_.paste(im, f, *NOSE_AT, w=NOSE_WH[0], rot=180); T_.paste(im, text_img('MIDGE', 150, W, XBI, stroke=15, stroke_fill=K, track=70), 0, -1.6250, h=.124)      # the name on the wing is read from behind
    x, y = LY.INK[0] * N, (1 - LY.INK[1]) * N; [d.rectangle([x + k * 44 - 5, y - 34, x + k * 44 + 5, y + 34], fill=(20, 18, 17, 255)) for k in range(-1, 2)]; im.save(OUT + 'livery_decals.webp', quality=88, alpha_quality=82, method=4)


def number():
    """where the game prints the number of the car"""
    S = LY.S; put = lambda n, uv, w, h, a=0.0: dict(name=n, u=round(uv[0], 5), v=round(uv[1], 5), width=round(w * S, 5), height=round(h * S, 5), angle=round(a, 6), color=[0.012, 0.012, 0.014])
    json.dump([put('door_right', LY.uv_right(*DOOR_AT), .270, .172), put('door_left', LY.uv_left(*DOOR_AT), .270, .172), put('roof', LY.uv_top(*NOSE_AT), .300, .190, math.pi / 2)], open(OUT + 'number.json', 'w', newline='\n'), indent=1)


def plate(text='B1TE ME'):
    im = Image.new('RGB', (1024, 1024), (30, 30, 32))
    for y0, bg in ((0, (240, 240, 235)), (215, (244, 194, 30))): p = Image.new('RGB', (1024, 215), bg); d = ImageDraw.Draw(p); d.rounded_rectangle([7, 7, 1016, 207], radius=18, outline=(16, 16, 16), width=7); t = fit(text_img(text, 150, (14, 14, 14, 255), CB, track=14), h=140); p.paste(t, ((1024 - t.width) // 2, (215 - t.height) // 2), t); im.paste(p, (0, y0))
    im.save(OUT + 'plate_col.webp', quality=88, method=6)


ZERO, FULL = 190.0, -40.0                                                    # where the power needle stands with nothing and with everything; what flows back lies below it
def power(size=384):
    """a bar of blocks that grows round the dial: how much of the battery's strength is being used"""
    q = 4; S = size * q; im = Image.new('RGB', (S, S), (12, 13, 14)); d = ImageDraw.Draw(im); c = S / 2; R = S / 2; n = 20; at = lambda a, r: (c + math.cos(math.radians(a)) * r * R, c - math.sin(math.radians(a)) * r * R)
    def block(a0, a1, r0, r1, col): d.polygon([at(a0 + (a1 - a0) * k / 4, r1) for k in range(5)] + [at(a1 + (a0 - a1) * k / 4, r0) for k in range(5)], fill=col)
    for k in range(n): a = ZERO + (FULL - ZERO) * k / n; block(a - 1.2, a + (FULL - ZERO) / n + 1.2, .80 - .20 * k / n, .94, LIME if k < 14 else AMBER if k < 18 else RED_L)
    for k in range(4): a = ZERO + 4 + 12 * k; block(a + 1.2, a + 10.8, .80, .94, ICE)
    d.text((c - R * .40, c + R * .36), 'BACK', fill=ICE, font=font(CB, S * .058), anchor='mm'); d.text((c, c - R * .30), 'POWER', fill=(238, 240, 232), font=font(XBI, S * .092), anchor='mm'); d.polygon([(c + R * x, c + R * y) for x, y in ((.10, .22), (-.12, .50), (.0, .50), (-.08, .76), (.16, .42), (.03, .42))], fill=LIME); return im.resize((size, size), Image.LANCZOS)


def dash():
    P = CP; s = 1024; col = Image.new('RGB', (s, s), (20, 20, 22)); ink = (238, 240, 232); dark = (12, 13, 14); grey = (200, 200, 192); f = font(CB, 74)
    def at(im, box): col.paste(im.resize((box[2] - box[0], box[3] - box[1]), Image.LANCZOS), box[:2])
    col.paste(power(), (0, 0)); col.paste(P.face(384, 320, 20, 1, labels=['0', '', '40', '', '80', '', '120', '', '160', '', '200', '', '240', '', '280', '', '320'], unit='km/h', numsize=.105, ink=ink, ground=dark, fnt=P.CB, ring=False), (384, 0))
    im = Image.new('RGB', (1536, 768), dark); d = ImageDraw.Draw(im)       # stage clock
    for y, a, b, t in ((168, 'STAGE', 'km', '09.20'), (570, 'TIME', 'min', '1:44')): d.text((60, y - 50), a, fill=grey, font=f, anchor='lm'); d.text((60, y + 50), b, fill=grey, font=f, anchor='lm'); P.segments(d, 420, y - 108, 1040, 230, t, LIME, (30, 36, 18))
    d.line([50, 384, 1486, 384], fill=(50, 50, 54), width=6); at(im, (512, 512, 1024, 768)); im = Image.new('RGB', (1536, 192), dark); d = ImageDraw.Draw(im); [d.text((x, 96), t, fill=c, font=font(CB, 118), anchor='mm') for x, t, c in ((250, 'LEFT FAN', ICE), (768, 'BUZZ', LIME), (1286, 'RIGHT FAN', ICE))]; at(im, (0, 640, 512, 704))
    col.paste(P.engraved((384, 128), [('THIMBLE', .5, .40, .40, P.CB), ('MIDGE', .5, .76, .22, P.CS)], ground=(24, 25, 27), ink=LIME, holes=False), (0, 704))
    im = Image.new('RGB', (768, 256), (250, 248, 238)); d = ImageDraw.Draw(im); [d.rectangle([0, y, 767, y + 40], fill=(28, 30, 34)) for y in (0, 216)]; d.text((384, 128), 'NO BITE', fill=(28, 30, 34), font=font(XB, 150), anchor='mm'); at(im, (384, 768, 768, 896)); d = ImageDraw.Draw(col)
    for i, c in enumerate(((13, 13, 14), P.CREAM, (210, 30, 24), (250, 140, 40), (238, 238, 232), (92, 92, 96), (28, 28, 30), LIME)): d.rectangle([i * 64, 960, i * 64 + 63, 1023], fill=c)
    col.save(OUT + 'dash_col.webp', quality=90, method=6)


def interior(): TX.EXTRA['china'] = (168, 214, 44); TX.interior()              # the second plain colour is lime here


def materials_json():
    TX.materials_json(); M = json.load(open(OUT + 'materials.json')); [M.pop(k) for k in ('ping', 'lplate', 'mesh')]; M['rim'].update(base=[.055, .058, .062], roughness=.34, note='dark blades'); M['caliper'].update(base=[.42, .72, .04], note='lime calipers'); M['cage'].update(base=[.035, .036, .038]); M['lamp_glass'].update(opacity=.20, note='the wing of an insect at each end of the wing')
    turn = lambda deg: round(math.radians(deg), 6); M['needles'] = {'needle_rpm': dict(zero_angle=0.0, full_angle=turn(FULL - ZERO), zero_value=0, full_value=1, unit='power', axis='local Z'), 'needle_speed': dict(zero_angle=0.0, full_angle=turn(-270), zero_value=0, full_value=320, unit='km/h', axis='local Z')}; json.dump(M, open(OUT + 'materials.json', 'w', newline='\n'), indent=1)


def shared(): TX.shared(); [os.remove(OUT + f) for f in ('lplate_col.webp', 'mesh_col.png')]


ALL = dict(json=materials_json, shared=shared, number=number, mask=livery_mask, decals=livery_decals, paint_nrm=paint_nrm, plate=plate, interior=interior, dash=dash)
if __name__ == '__main__':
    for k, fn in ALL.items():
        if not sys.argv[1:] or k in sys.argv[1:]: fn(); print('ok', k, flush=True)
