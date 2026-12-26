"""Brushes for the pictures of the cars with a smooth skin (plain Python with Pillow), on top of those of ../car_p/textures.py. A car's own pictures.py sets FOC_CAR and the search path, and says `from brush import *`."""
import textures as TX
from textures import *
H_ = Chart('H')                                                             # the half plan, if the car has one (layout.py)
ONE, TWO, THREE = (255, 0, 0), (0, 255, 0), (0, 0, 255)                     # the three colours of the car


def write_json(v, name): json.dump(v, open(OUT + name, 'w', newline='\n'), indent=1)


def save_mask(im):
    """with the plain patches of the three colours; only these and the steps between them, a third of the bytes"""
    d = ImageDraw.Draw(im)
    for k, c in ((1, ONE), (2, TWO), (3, THREE)): x, y = LY.SW[k][0] * N, (1 - LY.SW[k][1]) * N; d.rectangle([x - 60, y - 60, x + 60, y + 60], fill=c)
    ramp = list(dict.fromkeys(tuple(round(p + (q - p) * k / 12) for p, q in zip(a, b)) for a, b in ((ONE, TWO), (ONE, THREE), (TWO, THREE)) for k in range(13))); pal = Image.new('P', (1, 1)); pal.putpalette(sum(ramp, ()) + ramp[0] * (256 - len(ramp))); im.quantize(palette=pal, dither=0).save(OUT + 'livery_mask.png', optimize=True)


def save_decals(im):
    """with the comb of ink that the game turns light on a dark car"""
    d = ImageDraw.Draw(im); x, y = LY.INK[0] * N, (1 - LY.INK[1]) * N; [d.rectangle([x + k * 44 - 5, y - 34, x + k * 44 + 5, y + 34], fill=(20, 18, 17, 255)) for k in range(-1, 2)]; im.save(OUT + 'livery_decals.webp', quality=88, alpha_quality=82, method=4)


def raised(s=2048):
    """the edges of the boards and stickers stand a hair above the paint"""
    a = Image.open(OUT + 'livery_decals.webp').getchannel('A').resize((s, s), Image.BILINEAR); h = a.point([128 + v * 22 // 255 for v in range(256)]); ImageDraw.Draw(h).rectangle([0, int(s * .955), s, s], fill=128); return normal_from_height(h.filter(ImageFilter.GaussianBlur(0.7)), 1.0)


def board(wh, top, foot, ink):
    """empty in the middle: the game prints the number"""
    w, h = int(wh[0] * PPM * 2), int(wh[1] * PPM * 2); im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im); b = int(h * .150); r = 26; d.rounded_rectangle([0, 0, w - 1, h - 1], radius=r, fill=(248, 248, 245, 255), outline=K, width=6)
    d.rounded_rectangle([0, 0, w - 1, b], radius=r, fill=K); d.rectangle([0, b - r, w - 1, b], fill=K); d.rounded_rectangle([0, h - 1 - b, w - 1, h - 1], radius=r, fill=K); d.rectangle([0, h - 1 - b, w - 1, h - 1 - b + r], fill=K)
    for t, y in ((text_img(top, 60, W, CB, track=6), b * .52), (text_img(foot, 60, (*ink, 255), XBI), h - b * .50)): t = fit(t, h=b * .52); mid(im, fit(t, w=w * .88) if t.width > w * .88 else t, w / 2, y)
    return im


def put_numbers(side, sw, sh, top, tw, th):
    """where the game prints the number of the car: on both flanks, and on the bonnet to be read from ahead. v counts from the top, as in the model: the game turns a number over that does not lie on its board, and near the middle of the picture it could not tell"""
    S = LY.S; put = lambda n, uv, w, h, a=0.0: dict(name=n, u=round(uv[0], 5), v=round(1 - uv[1], 5), width=round(w * S, 5), height=round(h * S, 5), angle=round(a, 6), color=[0.012, 0.012, 0.014])
    write_json([put('door_right', LY.uv_right(*side), sw, sh), put('door_left', LY.uv_left(*side), sw, sh), put('roof', LY.uv_top(*top), tw, th, -math.pi / 2)], 'number.json')


def plate(text):
    im = Image.new('RGB', (1024, 1024), (30, 30, 32))
    for y0, bg in ((0, (240, 240, 235)), (215, (244, 194, 30))): p = Image.new('RGB', (1024, 215), bg); d = ImageDraw.Draw(p); d.rounded_rectangle([7, 7, 1016, 207], radius=18, outline=(16, 16, 16), width=7); t = fit(text_img(text, 150, (14, 14, 14, 255), CB, track=14), h=140); p.paste(t, ((1024 - t.width) // 2, (215 - t.height) // 2), t); im.paste(p, (0, y0))
    im.save(OUT + 'plate_col.webp', quality=88, method=6)


def borrow(gone=()):
    """pictures that are the same on other cars; gone: old ones of this car that are not needed any more"""
    TX.shared(); [os.remove(OUT + f) for f in ('lplate_col.webp', 'mesh_col.png', *gone) if os.path.exists(OUT + f)]


def materials(): TX.materials_json(); M = json.load(open(OUT + 'materials.json')); [M.pop(k) for k in ('ping', 'lplate', 'mesh')]; return M


def paint_all(**what):
    for k, fn in what.items():
        if not sys.argv[1:] or k in sys.argv[1:]: fn(); print('ok', k, flush=True)
