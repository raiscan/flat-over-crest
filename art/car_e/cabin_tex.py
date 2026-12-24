"""Pictures for the cabin of the Lama, painted with art/cockpit/paint.py; their places are the ones of art/cockpit/kit.py, but where the other cars have a trip counter there are two more small dials."""
import os, sys, math
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'cockpit'))
import paint as P
INK = (238, 236, 226); GREEN = (46, 150, 84); RED = (214, 44, 32)


def dash(OUT, word, llama):
    s = 1024; col = Image.new('RGB', (s, s), (16, 16, 17)); f = lambda *a, **k: P.face(*a, ink=INK, **k)
    col.paste(f(384, 10, 1, 4, red=8.8, unit='GIRI x1000', title='BRENTA', zone=[(6.4, 8.8, GREEN), (8.8, 10, RED)], numsize=.150), (0, 0))
    col.paste(f(384, 280, 40, 3, unit='KM/H', title='LAMA', numsize=.140), (384, 0))
    small = [((768, 0), dict(top=4, labels=['40', '60', '80', '100', '120'], unit='WATER', sub='C', red=3.5, zone=[(1.6, 2.8, GREEN)])), ((768, 256), dict(top=4, labels=['0', '2', '4', '6', '8'], unit='OIL', sub='BAR', zone=[(1.6, 3.4, GREEN)])),
             ((0, 384), dict(top=2, labels=['E', '1/2', 'F'], unit='FUEL', zone=[(0, .25, RED)])), ((256, 384), dict(top=4, labels=['50', '75', '100', '125', '150'], unit='OIL', sub='C', red=3.4, zone=[(1.2, 2.8, GREEN)])),
             ((512, 512), dict(top=4, labels=['8', '10', '12', '14', '16'], unit='VOLT', zone=[(2.2, 3.2, GREEN)])), ((768, 512), dict(top=3, labels=['0', '1', '2', '3'], unit='FUEL', sub='BAR', zone=[(1.0, 2.2, GREEN)]))]
    for xy, k in small: col.paste(f(256, k.pop('top'), 1, 3, numsize=.165, **k), xy)
    names = ('IGN', 'PUMP', 'FAN', 'LAMPS', 'POD', 'WIPER'); col.paste(P.engraved((512, 64), [(t, (i + .5) / 6, .53, .46, P.CS) for i, t in enumerate(names)], ground=(20, 20, 21), ink=INK, border=False), (0, 640))
    im = Image.new('RGB', (384, 128), (24, 92, 56)); d = ImageDraw.Draw(im); d.rectangle([5, 5, 378, 122], outline=INK, width=4); w = word('LAMA', 140, (*INK, 255)); w = w.resize((int(w.width * 62 / w.height), 62), Image.LANCZOS); im.paste(w, ((384 - w.width) // 2 + 34, 33), w); b = llama(84, (*INK, 255)); im.paste(b, (26, 22), b); col.paste(im, (0, 704))
    col.paste(P.engraved((384, 128), [('FUSES', .5, .27, .24, P.CS), ('5A   10A   20A', .5, .66, .25, P.CM)], ground=(20, 20, 21), ink=INK), (0, 832))
    col.paste(P.engraved((384, 128), [('GOLDEN HILLS RALLY', .5, .30, .22, P.CS), ('SCRUTINEERED', .5, .66, .19, P.CM)], ground=(226, 222, 206), ink=(150, 30, 24)), (384, 768))
    k = 3; S = 256 * k; im = Image.new('RGB', (S, S), (22, 22, 23)); d = ImageDraw.Draw(im); d.ellipse([4 * k, 4 * k, 251 * k, 251 * k], fill=(24, 92, 56), outline=INK, width=6 * k); b = llama(172 * k, (*INK, 255)); im.paste(b, (38 * k, 40 * k), b); col.paste(im.resize((256, 256), Image.LANCZOS), (768, 768))
    im = Image.new('RGB', (384, 384), (178, 26, 22)); d = ImageDraw.Draw(im); d.ellipse([20, 20, 364, 364], outline=INK, width=12); d.text((192, 196), 'START', fill=INK, font=P.font(P.CB, 108), anchor='mm'); col.paste(im.resize((128, 128), Image.LANCZOS), (512, 896))
    d = ImageDraw.Draw(col)
    for i, c in enumerate(((11, 11, 12), INK, (222, 40, 26), (240, 104, 20), (240, 240, 234), (92, 92, 96), (28, 28, 30), (40, 150, 70))): d.rectangle([i * 64, 960, i * 64 + 63, 1023], fill=c)
    col.save(OUT + 'dash_col.webp', quality=93, method=6); Image.new('L', (256, 256), 150).save(OUT + 'dash_rgh.webp', quality=88)


def paint(OUT, nrm, normal, word, llama):
    P.interior(nrm, normal, OUT, leather=(33, 33, 34), suede=(23, 24, 27), tan=(196, 184, 156), dark=(26, 26, 27), thread=(214, 206, 180), wood=((26, 74, 48), (44, 104, 70)), quilt=(30, 74, 50))
    P.metal(nrm, normal, OUT, turned=False)
    im = Image.open(OUT + 'metal_col.webp').convert('RGB'); b = im.crop((0, 512, 1024, 768)).point(lambda v: int(255 - (255 - v) * .55)); im.paste(b, (0, 512)); im.save(OUT + 'metal_col.webp', quality=93, method=6)          # a brighter brush on the board
    dash(OUT, word, llama)
