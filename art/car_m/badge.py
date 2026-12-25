"""The badge of Folk: two dancing stick figures, hand in hand, and nothing round them. Three strokes each (back, arms, legs) and a head. Pure Python, shared by the
builder (tubes) and the painter (lines). The pair is about 1.6 wide and 1.5 high, its middle at 0, 0."""
import math


def figures():
    """[(half width, points)], [(x, y, radius)]; y up"""
    L, H = [], []; up = 0.060
    for s in (-1, 1):
        L.append((0.078, [(s * 0.335, 0.300), (s * 0.325, 0.100), (s * 0.290, -0.115)]))                                             # back
        L.append((0.070, [(s * 0.735, 0.360), (s * 0.560, 0.180), (s * 0.330, 0.225), (s * 0.160, 0.080), (0.0, 0.030)]))             # arms: one up in the air, the other holds on
        L.append((0.078, [(s * 0.690, -0.330), (s * 0.520, -0.390), (s * 0.290, -0.115), (s * 0.215, -0.420), (s * 0.150, -0.700)]))   # legs: one kicks
        H.append((s * 0.350, 0.520, 0.135))
    return [(w, [(x, y + up) for x, y in P]) for w, P in L], [(x, y + up, r) for x, y, r in H]


def picture(s, ink, ground=None, q=4):
    """RGBA picture, s pixels square; ground: colour of the field or None for clear"""
    from PIL import Image, ImageDraw
    S = s * q; im = Image.new('RGBA', (S, S), (ground or ink)[:3] + ((255,) if ground else (0,))); d = ImageDraw.Draw(im); R = S * 0.600; at = lambda p: (S / 2 + R * p[0], S / 2 - R * p[1])
    def line(w, P, col):
        P = [at(p) for p in P]; r = w * R; d.line(P, fill=col, width=int(2 * r), joint='curve')
        for x, y in P: d.ellipse([x - r, y - r, x + r, y + r], fill=col)
    ink = tuple(ink[:3]) + (255,); L, H = figures()
    for w, P in L: line(w, P, ink)
    for x, y, r in H: X, Y = at((x, y)); d.ellipse([X - r * R, Y - r * R, X + r * R, Y + r * R], fill=ink)
    return im.resize((s, s), Image.LANCZOS)


if __name__ == '__main__':
    import sys
    from PIL import Image
    im = Image.new('RGB', (900, 300), (200, 204, 206))
    for x, s, g, i in ((20, 260, (28, 30, 32), (232, 234, 236)), (300, 260, (44, 122, 63), (240, 240, 236)), (600, 60, (28, 30, 32), (232, 234, 236)), (680, 30, (28, 30, 32), (232, 234, 236)), (730, 18, (28, 30, 32), (232, 234, 236))): p = picture(s, i, g); im.paste(p, (x, 20), p)
    im.save(sys.argv[1])
