"""Paint every texture of the Brenta Lama with PIL (system python3). Usage: python3 textures.py [job ...]"""
import os, sys, math, json, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops, ImageMath
import layout as LY
sys.path.insert(1, os.path.dirname(HERE))
import rally_fasteners as fasteners

OUT = HERE + '/' + os.environ.get('FOC_TEX', 'out/tex') + '/'; os.makedirs(OUT, exist_ok=True)
FD = '/usr/share/fonts/TTF/'
N = 4096; PPM = N * LY.S; TAU = 2 * math.pi
XBI = 'FiraSans-ExtraBoldItalic.ttf'; CB = 'FiraSansCondensed-ExtraBold.ttf'; CBI = 'FiraSansCondensed-ExtraBoldItalic.ttf'; CSB = 'FiraSansCondensed-SemiBold.ttf'
W = (238, 236, 226, 255); K = (14, 15, 16, 255); GREEN = (24, 92, 56, 255); RED = (200, 44, 34, 255); CREAM = (232, 218, 182, 255)
SS = 1


def font(name, size):
    for n in (name, 'DejaVuSansCondensed-BoldOblique.ttf'):
        if os.path.exists(FD + n):
            return ImageFont.truetype(FD + n, max(6, int(size)))
    return ImageFont.load_default()


def text_img(txt, h, fill, fnt=CBI, track=0.0):
    f = font(fnt, h * 1.4); d0 = ImageDraw.Draw(Image.new('L', (8, 8))); tr = track * h
    w = sum(d0.textlength(c, font=f) + tr for c in txt)
    im = Image.new('RGBA', (int(w + h * 2), int(h * 3)), fill[:3] + (0,)); d = ImageDraw.Draw(im); x = h * .6
    for c in txt:
        d.text((x, h * .5), c, font=f, fill=fill); x += d0.textlength(c, font=f) + tr
    im = im.crop(im.getbbox() and im.getchannel('A').getbbox())
    return im.resize((max(1, int(im.width * h / im.height)), int(h)), Image.LANCZOS)


def fit_w(im, w): return im.resize((max(1, int(w)), max(1, int(im.height * w / im.width))), Image.LANCZOS)
def fit_h(im, h): return im.resize((max(1, int(im.width * h / im.height)), max(1, int(h))), Image.LANCZOS)


XB = 'FiraSans-ExtraBold.ttf'
def word(txt, h, fill, track=.05): return text_img(txt, h, fill, XB, track)          # the maker's lettering: plain, upright, wide


LLAMA = [[(.30, 1.0), (.40, .36), (.60, .30), (.60, .52), (.52, 1.0)], [(.38, .34), (.56, .20), (.88, .30), (.90, .40), (.62, .47), (.42, .47)], [(.38, .20), (.36, .02), (.47, .17)], [(.49, .17), (.52, .0), (.58, .19)]]
def llama(h, fill):
    q = 4; H = int(h * q); im = Image.new('L', (H, H), 0); d = ImageDraw.Draw(im)
    for P in LLAMA: d.polygon([(a * H, b * H) for a, b in P], fill=255)
    im = im.resize((int(h), int(h)), Image.LANCZOS); o = Image.new('RGBA', im.size, fill[:3] + (0,)); o.putalpha(im); return o


def badge(s, ring=W, field=GREEN):
    """round badge with the llama's head"""
    q = 3; S = s * q; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); d.ellipse([0, 0, S - 1, S - 1], fill=ring); d.ellipse([S * .07, S * .07, S * .93, S * .93], fill=field)
    b = llama(int(S * .66), ring); im.alpha_composite(b, (int(S * .14), int(S * .18))); return im.resize((s, s), Image.LANCZOS)


def px(uv): return (uv[0] * N * SS, (1 - uv[1]) * N * SS)


class Chart:
    def __init__(s, k): s.k = k

    def pt(s, a, b):
        k = s.k
        return px(LY.uv_right(a, b) if k == 'R' else LY.uv_left(a, b) if k == 'L' else LY.uv_top(a, b) if k == 'T' else LY.uv_front(a, b) if k == 'F' else LY.uv_rear(a, b) if k == 'B'
                  else LY.uv_pod(a, b))

    def paste(s, cv, art, a, b, w=None, h=None, rot=0):
        if w: art = fit_w(art, w * PPM)
        elif h: art = fit_h(art, h * PPM)
        ang = {'F': -90, 'B': -90}.get(s.k, 0) + rot
        if ang: art = art.rotate(ang, expand=True, resample=Image.BICUBIC)
        cx, cy = s.pt(a, b); cv.alpha_composite(art, (int(cx - art.width / 2), int(cy - art.height / 2)))

    def poly(s, d, pts, fill): d.polygon([s.pt(a, b) for a, b in pts], fill=fill)

    def line(s, d, pts, w, fill):
        """a line of constant width w metres as clean mitred polygons"""
        P = [s.pt(a, b) for a, b in pts]; h = w * PPM * SS / 2; L, R_ = [], []
        for i, p in enumerate(P):
            u = P[max(i - 1, 0)]; v = P[min(i + 1, len(P) - 1)]
            def nrm(q, r):
                x, y = r[0] - q[0], r[1] - q[1]; l = math.hypot(x, y) or 1; return -y / l, x / l
            n1 = nrm(u, p) if i else nrm(p, v); n2 = nrm(p, v) if i < len(P) - 1 else n1
            mx, my = n1[0] + n2[0], n1[1] + n2[1]; l2 = (mx * mx + my * my) or 1; f = min(2.0 * h * 2 / l2 / 2 * 2, 3 * h) if False else 2 * h / l2
            L.append((p[0] + mx * f, p[1] + my * f)); R_.append((p[0] - mx * f, p[1] - my * f))
        d.polygon(L + R_[::-1], fill=fill)


R_, L_, T_, F_, B_ = [Chart(k) for k in 'RLTFB']



# ------------------------------------------------------------------ livery (the bands themselves: livery_np.py)
def livery_mask():
    raw = HERE + '/../../cache/car_e/mask.rgb'; Image.frombytes('RGB', (N, N), open(raw, 'rb').read()).save(OUT + 'livery_mask.png', compress_level=7)


def sticker(txt, h, fg, bg=None, fnt=CBI, track=.02, cut=.28):
    t = text_img(txt, h, fg, fnt, track)
    if not bg: return t
    p = int(h * .42); w, H = t.width + int(3.0 * p), t.height + 2 * p
    im = Image.new('RGBA', (w * 2, H * 2), bg[:3] + (0,)); c = int(H * 2 * cut)
    ImageDraw.Draw(im).polygon([(c, 0), (w * 2, 0), (w * 2 - c, H * 2), (0, H * 2)], fill=bg); im = im.resize((w, H), Image.LANCZOS); im.alpha_composite(t, ((w - t.width) // 2, p)); return im



def flag(w, h):
    im = Image.new('RGBA', (w, h), (24, 92, 56, 255)); d = ImageDraw.Draw(im); d.polygon([(0, h), (w * .3, h), (w, 0), (w * .7, 0)], fill=W); d.rectangle([0, 0, w - 1, h - 1], outline=K); return im


def mini(kind, s):
    """the small safety stickers every rally car carries"""
    q = 4; S = s * q; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    if kind == 'E':
        d.ellipse([0, 0, S - 1, S - 1], fill=W); d.ellipse([S * .07, S * .07, S * .93, S * .93], fill=(178, 22, 24, 255)); t = fit_h(text_img('E', 200, W, CB), S * .5); im.alpha_composite(t, ((S - t.width) // 2, int(S * .25)))
    elif kind == 'cut':
        d.polygon([(S / 2, 0), (S, S * .9), (0, S * .9)], fill=W); d.polygon([(S / 2, S * .12), (S * .90, S * .84), (S * .10, S * .84)], fill=(24, 60, 150, 255)); d.polygon([(S * .54, S * .30), (S * .36, S * .60), (S * .49, S * .60), (S * .44, S * .80), (S * .64, S * .50), (S * .52, S * .50)], fill=(236, 60, 30, 255))
    elif kind == 'tow':
        d.polygon([(S * .34, 0), (S * .66, 0), (S * .66, S * .5), (S * .92, S * .5), (S * .5, S), (S * .08, S * .5), (S * .34, S * .5)], fill=(190, 24, 24, 255))
    return im.resize((s, s), Image.LANCZOS)


DOORPLATE = (.030, .568); ROOFPLATE = (0, -.225)
def numberplate(w, h, title=None, foot=None):
    """white board with round corners; the game prints the number on it. w, h px"""
    q = 2; Wd, H = w * q, h * q; im = Image.new('RGBA', (Wd, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im); r = int(H * .13); d.rounded_rectangle([0, 0, Wd - 1, H - 1], r, fill=K); d.rounded_rectangle([H * .020, H * .020, Wd - H * .020, H * .980], int(r * .88), fill=W)
    if title: t = fit_h(text_img(title, 60, K, CB, .06), H * .072); im.alpha_composite(t, ((Wd - t.width) // 2, int(H * .065)))
    if foot:
        d.rounded_rectangle([H * .05, H * .825, Wd - H * .05, H * .950], int(r * .5), fill=RED); t = fit_h(text_img(foot, 60, W, CBI, .06), H * .074); im.alpha_composite(t, ((Wd - t.width) // 2, int(H * .851)))
    return im.resize((w, h), Image.LANCZOS)


def livery_decals():
    studs = fasteners.arches((1.09, .397), (-1.09, .398), .310, 7, 173, 9)
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    for ch in (R_, L_):
        ch.paste(im, numberplate(720, 560, 'GOLDEN HILLS RALLY', 'BRAEHEAD FUELS'), *DOORPLATE, w=.386)
        ch.paste(im, word('LAMA', 220, K), .030, .306, h=.118)
        nm = Image.new('RGBA', (560, 150), (0, 0, 0, 0))
        for i, t in enumerate(('L. HARROW', 'M. FINCH')): nm.alpha_composite(flag(74, 48), (0, 8 + 74 * i)); nm.alpha_composite(text_img(t, 46, W, CB, .04), (94, 9 + 74 * i))
        ch.paste(im, nm.crop(nm.getchannel('A').getbbox()), .372, .668, h=.056)
        # Keep the works roundel below the fuel filler and clear of the fold along the rear wing.
        ch.paste(im, badge(220), -.845, .735, h=.134)
        ch.paste(im, sticker('VELTREX', 60, W), -1.253, .770, h=.045)
        fasteners.studs(im, ch, studs)
        ch.paste(im, sticker('TARN TYRES', 60, K, None, CBI), .612, .405, w=.128); ch.paste(im, sticker('TORVANE', 60, W, K), .612, .350, w=.128); ch.paste(im, sticker('KESTREL LAMPS', 60, K, None, CBI), .612, .300, w=.128)
        ch.paste(im, sticker('FERNWICK', 60, W, GREEN), 1.565, .262, w=.130)
        ch.paste(im, sticker('ALDER & PIKE', 60, W, GREEN), -.360, .292, w=.154)
        ch.paste(im, sticker('ARCVALE', 60, W, GREEN), .400, .292, w=.139)
        ch.paste(im, mini('E', 90), -.405, .600, h=.042); ch.paste(im, mini('cut', 90), -.345, .602, h=.042)
    # The thin black seal follows the outline of each closed lamp cover (body.COVER).
    d = ImageDraw.Draw(im)
    for s in (-1, 1):
        cover = [(s * x, y) for x, y in ((.400, 1.351), (.393, 1.558), (.545, 1.514), (.528, 1.335), (.400, 1.351))]
        T_.line(d, cover, .006, (22, 22, 20, 182))
        T_.line(d, [(s * .402, 1.549), (s * .535, 1.510)], .0045, CREAM)
        F_.line(d, [(s * .430, .260), (s * .573, .260), (s * .670, .359)], .020, RED)
    fasteners.keepers(im, T_, .520, 1.705, .072, 82, CREAM)
    Chart('POD').paste(im, word('BRENTA', 140, K, .10), 0, 1.599, w=.380, rot=180)
    T_.paste(im, word('LAMA', 240, K), 0, 1.200, w=.40, rot=90)
    T_.paste(im, numberplate(560, 420), *ROOFPLATE, w=.310, rot=-90)
    F_.paste(im, mini('tow', 90), .372, .236, h=.036)
    B_.paste(im, word('BRENTA', 100, K, .14), 0, .524, h=.026); B_.paste(im, sticker('ARCVALE', 60, GREEN, CREAM), .557, .455, w=.202); B_.paste(im, mini('tow', 90), -.300, .515, h=.044)
    im.save(OUT + 'livery_decals.webp', quality=90, method=6, exact=False)


def numbers():
    Wd, H = 2048, 256; im = Image.new('RGBA', (Wd, H), (255, 255, 255, 0)); cell = Wd / 10
    for i in range(10):
        t = fit_h(text_img(str(i), 300, (255, 255, 255, 255), 'FiraSansCondensed-ExtraBold.ttf'), 212)
        if t.width > cell - 12: t = t.resize((int(cell - 12), 212), Image.LANCZOS)
        im.alpha_composite(t, (int(i * cell + (cell - t.width) / 2), 22))
    im.save(OUT + 'digits.png'); S = LY.S; pl = []; col = [.012, .013, .014]
    def add(name, uv, w, h, a): pl.append(dict(name=name, u=round(uv[0], 5), v=round(1 - uv[1], 5), width=round(w * S, 5), height=round(h * S, 5), angle=round(a, 6), color=col))
    x, y = DOORPLATE; add('door_right', LY.uv_right(x, y - .002), .270, .200, 0); add('door_left', LY.uv_left(x, y - .002), .270, .200, 0)
    add('roof', LY.uv_top(*ROOFPLATE), .235, .180, math.pi / 2)
    json.dump(pl, open(OUT + 'number.json', 'w'), indent=1)


# ------------------------------------------------------------------ helpers for the small tiles
def normal_from_height(h, strength=2.0):
    h = h.convert('L')
    dx = h.filter(ImageFilter.Kernel((3, 3), [-1, 0, 1, -2, 0, 2, -1, 0, 1], scale=2, offset=128)); dy = h.filter(ImageFilter.Kernel((3, 3), [-1, -2, -1, 0, 0, 0, 1, 2, 1], scale=2, offset=128))
    k = strength / 255 * 2; ev = ImageMath.lambda_eval
    fx = ev(lambda a: (a['float'](a['q']) - 128) * k, q=dx); fy = ev(lambda a: (a['float'](a['q']) - 128) * k, q=dy)
    ln = ev(lambda a: (a['x'] ** 2 + a['y'] ** 2 + 1) ** .5, x=fx, y=fy)
    r = ev(lambda a: a['convert']((-a['x'] / a['l'] * .5 + .5) * 255, 'L'), x=fx, l=ln); g = ev(lambda a: a['convert']((a['y'] / a['l'] * .5 + .5) * 255, 'L'), y=fy, l=ln); b = ev(lambda a: a['convert']((1 / a['l'] * .5 + .5) * 255, 'L'), l=ln)
    return Image.merge('RGB', (r, g, b))


def nrm(im, name): im.save(OUT + name, quality=66 if name.startswith('interior') else 90, subsampling=0)


def noise(w, h, amp, blur=0.0):
    im = Image.effect_noise((w, h), amp); return im.filter(ImageFilter.GaussianBlur(blur)) if blur else im


def add_noise(im, amp, blur, k=3):
    n = noise(*im.size, amp, blur); return ImageChops.add(im, Image.merge('RGB', (n, n, n)).point(lambda v: max(0, v - 128) // k))


def tyre():
    Wd, H = 2048, 512; col = Image.new('RGB', (Wd, H), (25, 25, 26)); d = ImageDraw.Draw(col); hg = Image.new('L', (Wd, H), 128); dh = ImageDraw.Draw(hg); rg = Image.new('L', (Wd, H), 212)
    t0, t1 = int(H * .345), int(H * .655); d.rectangle([0, t0, Wd, t1], fill=(33, 31, 29)); ImageDraw.Draw(rg).rectangle([0, t0, Wd, t1], fill=230)
    for v in (.055, .095, .305, .695, .905, .945): dh.line([0, v * H, Wd, v * H], fill=168, width=3)
    for half in (0, 1):
        st = Image.new('L', (Wd, 100), 0); it = [fit_h(text_img('TARN', 100, W, XB, .16), 58), fit_h(text_img('WIDE BOY', 100, W, CB, .06), 38).resize((308, 38)), fit_h(text_img('225/60 R15', 100, W, CSB, .03), 22)]
        gap = (Wd / 2 - sum(t.width for t in it)) / len(it)          # the ring closes: no word is cut at the seam
        for rep in range(2):
            x = rep * Wd / 2 + gap / 2
            for t in it: st.paste(255, (int(x), (100 - t.height) // 2 + 7), t.getchannel('A')); x += t.width + gap
        if half: st = st.rotate(180)
        y0 = int(H * (.735 if not half else .070)); col.paste((214, 210, 198), (0, y0), st.point(lambda v: int(v * .82))); soft = st.filter(ImageFilter.GaussianBlur(.9))
        hg.paste(ImageChops.lighter(hg.crop((0, y0, Wd, y0 + 100)), ImageChops.add(Image.new('L', st.size, 128), soft.point(lambda v: v * .45))), (0, y0))
    col = add_noise(col, 24, .7); dust = Image.new('RGB', (Wd, H), (84, 72, 58)); col = Image.blend(col, Image.composite(dust, col, noise(Wd, H, 90, 6).point(lambda v: max(0, v - 118) * 3)), .35)
    col.save(OUT + 'tyre_col.webp', quality=88); nrm(normal_from_height(hg.filter(ImageFilter.GaussianBlur(1)), 3), 'tyre_nrm.jpg'); rg.save(OUT + 'tyre_rgh.webp', quality=85)


def plate():
    """lower half: the registration plate; upper half: plain white for the raised letters on the tail"""
    im = Image.new('RGB', (1024, 512), (232, 230, 220)); d = ImageDraw.Draw(im); d.rounded_rectangle([8, 264, 1015, 503], radius=26, outline=K[:3], width=7)
    t = fit_h(text_img('BR 74 LMA', 200, K, 'FiraSansCondensed-Bold.ttf', .10), 142); im.paste(t, ((1024 - t.width) // 2, 313), t); im.save(OUT + 'plate_col.webp', quality=90)


def mesh():
    s = 256; q = 4; S = s * q; im = Image.new('L', (S, S), 0); d = ImageDraw.Draw(im); c, r = 4, 4; w = S / c; h = S / r
    for j in range(-1, r + 1):
        for i in range(-1, c + 1):
            cx, cy = (i + .5 + (.5 if j % 2 else 0)) * w, (j + .5) * h
            p = [(cx + dx * w, cy + dy * h) for dx, dy in ((0, -2 / 3), (.5, -1 / 3), (.5, 1 / 3), (0, 2 / 3), (-.5, 1 / 3), (-.5, -1 / 3))]; d.line(p + [p[0], p[1]], fill=255, width=int(w * .15), joint='curve')
    a = im.resize((s, s), Image.LANCZOS); o = Image.new('RGBA', (s, s), (22, 21, 20, 0)); o.putalpha(a); o.save(OUT + 'mesh_col.png')


def flap():
    s = 512; im = Image.new('RGB', (s, s), (17, 17, 18)); d = ImageDraw.Draw(im)
    t = fit_w(word('LAMA', 160, W), s * .62); im.paste(t, ((s - t.width) // 2, 200), t)
    d.rectangle([30, 410, s - 30, 424], fill=(168, 38, 30))
    add_noise(im, 14, .6, 2).save(OUT + 'flap_col.webp', quality=88)


def cabin():
    """interior, metal_bright and dash: cabin_tex.py with the helpers in art/cockpit/paint.py"""
    import cabin_tex; cabin_tex.paint(OUT, nrm, normal_from_height, word, llama)


def suit():
    s = 1024; im = Image.new('RGB', (s, s), (206, 202, 190)); d = ImageDraw.Draw(im); d.rectangle([s // 2, s * 3 // 4, s, s], fill=(24, 24, 26)); d.rectangle([s // 2, s // 2, s, s * 3 // 4], fill=(28, 96, 58))
    hg = add_noise(Image.new('RGB', (s, s), (128,) * 3), 30, 1.5, 2).convert('L'); im.save(OUT + 'suit_col.webp', quality=88); nrm(normal_from_height(hg, 1.5), 'suit_nrm.jpg'); Image.new('L', (256, 256), 215).save(OUT + 'suit_rgh.webp', quality=80)


def materials_json():
    T = lambda n, r=True, k=True: dict(color=f'{n}_col.webp', **({'normal': f'{n}_nrm.jpg'} if k else {}), **({'roughness': f'{n}_rgh.webp'} if r else {}))
    m = lambda b, r, me=0.0, c=0.0, **kw: dict(base=b, roughness=r, metallic=me, clearcoat=c, **kw)
    g = [.50, .296, .083]
    M = {'paint': dict(m([.84, .815, .74], .22, 0, 1.0), textures=dict(mask='livery_mask.png', decals='livery_decals.webp'), note='mask r/g/b = primary/secondary/accent; decals over by alpha'),
         'trim': m([.013, .013, .014], .38, 0, .3), 'metal_bright': m([1, 1, 1], .24, 1.0, textures=T('metal')), 'metal_dark': m([.117, .111, .103], .345, 1.0), 'rim': m(g, .30, .55, .44, road=[.443, .375, .275, .326, .59]), 'tyre': m([1, 1, 1], .85, textures=T('tyre')),
         'disc': m([.34, .32, .31], .34, 1.0), 'caliper': m([.50, .030, .022], .32, 0, .6), 'glass': m([.62, .66, .64], 0.0, opacity=.3), 'lamp_glass': m([.96, .96, .96], .02, opacity=.15), 'mirror': m([.9, .9, .9], .02, 1.0), 'lamp_reflector': m([.93, .93, .93], .06, 1.0),
         'lamp_head': m([1, .87, .62], .19, emissive=[1, .93, .8]), 'lamp_drive': m([1, .91, .72], .19, emissive=[1, .96, .88]), 'lamp_tail': m([.287, .005, .007], .23, 0, .58, emissive=[1, .03, .02]), 'lamp_brake': m([.515, .017, .007], .17, 0, .71, emissive=[1, .04, .02]),
         'lamp_reverse': m([.85, .85, .85], .2, 0, .6, emissive=[1, 1, .95]), 'lamp_indicator': m([.88, .228, .01], .19, 0, .6, emissive=[1, .45, .02]),
         'interior': m([1, 1, 1], .55, textures=T('interior')), 'dash': m([1, 1, 1], .6, textures=T('dash', k=False)), 'fabric': m([.016, .0155, .016], .9), 'suede': m([.026, .0255, .027], .95), 'harness': m([.42, .030, .024], .75), 'cage': m([.145, .154, .143], .38, 0, .35),
         'suit': m([1, 1, 1], .85, textures=T('suit')), 'helmet': m([.80, .78, .71], .2, 0, .9), 'visor': m([.012, .011, .010], .03, 0, 1.0, opacity=.85), 'mesh': m([.02, .02, .02], .45, .6, textures=dict(color='mesh_col.png'), note='alpha tested, repeats'),
         'plate': m([1, 1, 1], .35, textures=dict(color='plate_col.webp')), 'flap': m([1, 1, 1], .6, textures=dict(color='flap_col.webp')), 'underbody': m([.022, .022, .024], .75)}
    f = round(-1.5 * math.pi, 6); M['needles'] = {'needle_rpm': dict(zero_angle=0.0, full_angle=f, zero_value=0, full_value=10000, unit='rpm', axis='local Z'), 'needle_speed': dict(zero_angle=0.0, full_angle=f, zero_value=0, full_value=280, unit='km/h', axis='local Z')}
    json.dump(M, open(OUT + 'materials.json', 'w'), indent=1)


if __name__ == '__main__':
    J = dict(json=materials_json, numbers=numbers, decals=livery_decals, tyre=tyre, plate=plate, mesh=mesh, flap=flap, cabin=cabin, suit=suit, mask=livery_mask)
    for k, fn in J.items():
        if not sys.argv[1:] or k in sys.argv[1:]: fn(); print('ok', k)
