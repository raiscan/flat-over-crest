"""The club's cones, boards and second-hand snow maker. From the checkout run python3 art/props/practice.py."""
from math import hypot
import sys
from pathlib import Path

sys.dont_write_bytecode = True
from mesh import Mesh, save_glb
from materials import PLAIN, ALLOY, WOOD, RUBBER

INK, CHALK, ORANGE, BRASS, STEEL = '162732', 'fff7df', 'fa420c', 'ffbc22', '858987'


def cone(far):
    m = Mesh()
    m.box(0, .035, 0, .47, .09, .47, RUBBER, '302f33')
    for a, b, c in ((.07, .34, ORANGE), (.34, .51, CHALK), (.51, .72, ORANGE)):
        r, q = .20 - .21 * a, .20 - .21 * b
        m.surface([(0, a, 0, r, r), (0, b, 0, q, q)], 5 if far else 10, PLAIN, c, caps=b == .72)
    return m


# The signwriter's alphabet. Each pair is a point on his four by six grid, from the top left.
LETTER = {
    'A': '06103046 0434', 'C': '40100105061646', 'D': '06003041453606', 'E': '40000646 0333',
    'G': '40100105061636454323', 'J': '00404536160504', 'L': '000646', 'M': '0600234046',
    'N': '06004640', 'O': '103041453616050110', 'P': '06003041423303', 'R': '06003041423303 2346',
    'S': '40100102133344453606', 'T': '0040 2026', 'U': '000516364540', 'V': '002640',
    'W': '0006234640', '0': '103041453616050110', '1': '012026 0646', '5': '4000033344453606',
    '<': '200326 0343', '>': '204326 0343',
}


def board(word, paint, size):
    m = Mesh()
    w, h = (len(word) * 6 + 2) * size, 10 * size
    y = 1.08 + (0 if size < .1 else .46)
    for x in (-.38 * w, .38 * w):
        m.box(x, .5 * (y - .5), .075, .09, y + h + .5, .09, WOOD, '978366')
    m.box(0, y, 0, w, h, .064, ALLOY, STEEL)

    def face(points, z, colour):
        m.poly([(-x * size, y + (3 - b) * size, z) for x, b in points], PLAIN, colour)

    for inset, z, colour in ((0, -.033, CHALK), (.47, -.037, paint)):
        a, b = w / (2 * size) - inset, 5 - inset
        face([(-a, 3-b), (-a, 3+b), (a, 3+b), (a, 3-b)], z, colour)
    for i, letter in enumerate(word):
        for line in LETTER[letter].split():
            points = [(6 * i + 1 - 3 * len(word) + int(a), int(b)) for a, b in zip(line[::2], line[1::2])]
            for (x, a), (u, b) in zip(points, points[1:]):
                l = .57 / hypot(u-x, b-a)
                dx, dy = (u-x) * l, (b-a) * l
                x -= dx * .7; a -= dy * .7; u += dx * .7; b += dy * .7
                face([(x+dy, a-dx), (x-dy, a+dx), (u-dy, b+dx), (u+dy, b-dx)], -.045, BRASS if letter in '<>' else CHALK)
    return m


def snow_maker():
    m = Mesh()
    m.box(0, .7, 0, 2.26, .38, 1.38, ALLOY, INK)
    m.box(0, 1.1, 0, 1.38, .56, 1.32, PLAIN, BRASS)
    m.box(.74, 1.15, 0, .15, .45, .88, ALLOY, STEEL)
    for s in [-1, 1]:
        for x in [-.84, .84]:
            m.beam((x, .4, .57*s), (x, .4, .96*s), .42, .42, RUBBER, '292931', sides=12)
            m.beam((x, .4, .96*s), (x, .4, .99*s), .21, .21, ALLOY, STEEL)
        m.beam((0, 1.1, .7*s), (0, 2.5, 1.1*s), .18, .16, ALLOY, INK)
        m.beam((0, 2.5, .86*s), (0, 2.5, 1.2*s), .27, .27, ALLOY, STEEL)
    for a, b, r, q, c in [
        (1.36, 1.17, .62, .83, INK), (1.17, -.44, .83, 1.06, BRASS), (-.44, -.55, 1.08, 1.08, INK),
        (-.55, -1, 1.05, .99, BRASS), (-1, -1.12, 1.02, 1.02, STEEL), (-1.12, -1.15, .92, .92, INK),
    ]:
        m.beam((a, 2.5-.38*a, 0), (b, 2.5-.38*b, 0), r, q, PLAIN, c, sides=18)
    return m


if __name__ == '__main__':
    kit = {'cone/0': cone(False), 'cone/1': cone(True), 'cannon/0': snow_maker()}
    for sign, word, colour, size in [
        ('gravel', 'GRAVEL', '8c4218', .123), ('snow', 'SNOW', '0c6387', .123), ('tarmac', 'TARMAC', INK, .123),
        ('west', '<TARMAC', INK, .098), ('east', 'SNOW>', '0c6387', .098), ('tea', 'TEA', 'bf2c24', .09),
        ('speed', 'SPEED', INK, .074), ('jump', 'JUMP', 'b53018', .086),
        ('hundred', '100', '125748', .068), ('fifty', '50', 'b53018', .068),
    ]:
        kit[sign + '/0'] = board(word, colour, size)
    path = Path(__file__).resolve().parents[2] / 'assets/props/practice.glb'
    save_glb(path, kit)
    print(path.name, path.stat().st_size, 'bytes')
