"""Enamel and print for the small works teams. Use the very same artwork as the signs in the dealers' halls."""
import io
import re
import subprocess
from pathlib import Path
from PIL import Image
from sport_print import fittings


def enamel(panel, maker):
    signs = Path('src/shared/privateer/makers.ts').read_text()
    row = signs.split("name: '" + maker.title() + "'")[1].split('prop:')[0]
    ink, light, sign = [re.search(key + r": '([^']+)'", row)[1] for key in ('ink', 'light', 'sign')]
    data = subprocess.check_output(['magick', '-size', '208x208', 'xc:' + ink, '-fill', light,
                                    '-draw', f"translate 8,8 scale 3,3 fill-rule evenodd path '{sign}'", 'png:-'])
    panel.paste(Image.open(io.BytesIO(data)), (536, 536))


def print_car(car, ribbon, roundel, lettering, m, pixel):
    fittings(car)
    navy, cream = '#13283e', '#fffbe6'
    italic = 'FiraSansCondensed-ExtraBoldItalic'
    rotate = Image.Transpose.ROTATE_270

    def plan(z, x):
        return .5 + z * .204, .756 - x * .209

    for side, name in [(1, 'right'), (-1, 'left')]:
        def door(z, y):
            return .5 - side * z * .204, (.257 if side > 0 else .513) - y * .216

        if car == 'knucklebone':
            band = [(-1.63, .304), (.41, .304), (.889, .574), (1.59, .574)]
            ribbon(door, band, .091, 1)
            ribbon(door, [(z, y + .038) for z, y in band], .024, 2)
            # Sit above the heat shield, just forward of the dip at the elbow.
            roundel('door_' + name, door(-.045, .445), .204 * .135, .216 * .135)
            lettering(door(.491, .377), 'Twigg', 88, cream, italic, rim=4, outside=navy)
            lettering(door(-.468, .484), 'S P L I T   P I N', 29, navy, rim=2)
            lettering(door(-1.473, .339), 'TWIGG', 43, cream, italic, rim=3, outside=navy)
            lettering(door(-1.473, .241), '660', 50, navy, rim=2)
            lettering(door(.513, .283), 'S P O R T', 26, navy, rim=2)
            for x in [.204, .248, .292]:
                ribbon(door, [(x, .367), (x - .07, .514)], .054, 2)
            for w, h, colour in [(.128, .099, 1), (.162, .018, 2)]:
                ribbon(lambda z, x: plan(z, side * x), [(-1.62, w), (.042, w)], h, colour)
            for f in [-1, 1]:
                a, b = .5 + f * .109, .5 + f * .313
                m.rectangle([pixel((min(a, b), .754 + side * .221 - .018)),
                             pixel((max(a, b), .754 + side * .221 + .018))], fill=1)
        if car == 'brolly':
            # Stripes of a canvas deckchair, and a little wave on the two side lockers.
            line = [(-1.54, .403), (-.344, .403), (.128, .304), (.468, .407), (1.59, .407)]
            ribbon(door, line, .128, 1)
            ribbon(door, [(z, y + .022) for z, y in line], .041, 2)
            roundel('door_' + name, door(.055, .327), .204 * .128, .216 * .128)
            lettering(door(.388, .349), 'Tuppence', 47, cream, italic, rim=3, outside=navy)
            lettering(door(.388, .295), 'S E A S I D E', 23, navy, rim=2)
            lettering(door(-.303, .356), 'L I D O', 55, navy, rim=4)
            lettering(door(-.303, .29), 'B E A C H', 28, cream, rim=2, outside=navy)
            lettering(door(-1.039, .646), 'P R O M E N A D E', 32, cream, italic, rim=2, outside=navy)
            lettering(door(1.044, .662), 'L I D O', 44, navy, rim=3)
            for z in [-1.537, 1.373]:
                for i in range(3):
                    x = z + .057 * i
                    ribbon(door, [(x, .443), (x + .053, .596)], .064, 1 if i != 1 else 2)
            for i in range(3):
                x = .193 + i * .104
                ribbon(lambda z, u: plan(z, side * u), [(-1.56, x), (-.4, x)], .064, 1 if i != 1 else 2)
        if car == 'hedgefund':
            for y, width, colour in [(.549, .158, 2), (.592, .033, 1)]:
                ribbon(door, [(-.683, y + .15), (-.27, y), (.22, y), (.554, y + .11), (.71, y + .11)], width, colour)
            roundel('door_' + name, door(0, .481), .204 * .14, .216 * .14)
            lettering(door(.284, .498), 'TWIGG', 62, cream, italic, rim=4, outside=navy)
            lettering(door(-.285, .497), 'THORN', 48, cream, italic, rim=3, outside=navy)
            lettering(door(.284, .433), 'X   C O U N T R Y', 21, cream, rim=2, outside=navy)
            lettering(door(-.285, .437), 'B R A M B L E', 24, cream, rim=2, outside=navy)
            lettering(door(-.868, .777), 'TWIGG', 52, navy, italic, rim=3)
            ribbon(door, [(-.581, .402), (-.225, .398), (.234, .398), (.632, .412)], .013, 1)
            for f in [-1, 1]:
                for a, b, ink in [(.08, .164, 2), (.164, .193, 1), (.214, .248, 1)]:
                    lo, hi = sorted([.5 + f * a, .5 + f * b])
                    m.rectangle([pixel((lo, .757 + side * .217 - .017)), pixel((hi, .757 + side * .217 + .017))], fill=ink)
            ribbon(lambda z, u: plan(z, side * u), [(-1.67, .198), (-1.06, .21), (-.45, .469)], .153, 2)
            ribbon(lambda z, u: plan(z, side * u), [(-1.67, .224), (-1.06, .236), (-.45, .495)], .035, 1)
        if car == 'halfstep':
            path = [(-1.18, .57), (-.771, .443), (-.36, .449), (.204, .397), (.773, .666), (1.185, .738)]
            ribbon(door, path, .153, 1)
            ribbon(door, [(z, y + .056) for z, y in path], .038, 2)
            roundel('door_' + name, door(-.068, .404), .204 * .155, .216 * .155)
            lettering(door(.324, .376), 'ZIP   CELL', 69, cream, italic, rim=3, outside=navy)
            lettering(door(-.382, .379), 'Maypole', 58, cream, italic, rim=4, outside=navy)
            lettering(door(.324, .307), 'E L E C T R I C', 27, navy, rim=2)
            lettering(door(-.382, .308), 'H A L F   S T E P', 25, navy, rim=2)
            # A battery gauge curves up the rear shoulder.
            for i in range(5):
                z, y = .439 + i * .055, .513 + i * .026
                ribbon(door, [(z, y), (z + .038, y + .018)], .058, 2 if i < 4 else 1)
            for f in [-1, 1]:
                centre = .5 + f * .206
                for a, b, ink in [(-.12, .083, 1), (.039, .078, 2)]:
                    m.rectangle([pixel((centre + a, .754 + side * .218 - .019)), pixel((centre + b, .754 + side * .218 + .019))], fill=ink)
            ribbon(lambda z, x: plan(z, side * x), [(-.49, .13), (-.227, .264), (.48, .282), (1.12, .107)], .056, 1)
    if car == 'halfstep':
        roundel('roof', plan(.229, 0), .204 * .205, .209 * .205, 1.570796)
        lettering(plan(-.09, 0), 'MAYPOLE', 91, cream, turn=rotate, rim=4, outside=navy)
        lettering(plan(-.91, 0), 'ZIP CELL', 76, cream, turn=rotate, rim=5, outside=navy)
        lettering(plan(.659, 0), '6 . 1    k W h', 52, cream, italic, turn=Image.Transpose.ROTATE_90, rim=4, outside=navy)
    if car == 'hedgefund':
        roundel('bonnet', plan(-1.135, 0), .204 * .223, .209 * .223, 1.570796)
        lettering(plan(-.702, 0), 'B R A M B L E', 85, cream, turn=rotate, rim=4, outside=navy)
        lettering(plan(-1.46, 0), 'TWIGG', 72, cream, italic, turn=rotate, rim=5, outside=navy)
    if car == 'brolly':
        roundel('bonnet', plan(-1.003, 0), .204 * .221, .209 * .221, 1.570796)
        lettering(plan(-.639, 0), 'PROMENADE', 76, cream, turn=rotate, rim=5, outside=navy)
        lettering(plan(-1.352, 0), 'Tuppence', 75, cream, italic, turn=rotate, rim=5, outside=navy)
    if car == 'knucklebone':
        roundel('bonnet', plan(-.918, 0), .204 * .198, .209 * .198, 1.570796)
        lettering(plan(-.446, 0), 'TWIGG', 107, cream, turn=rotate, rim=6, outside=navy)
        lettering(plan(-1.427, 0), '660   TURBO', 48, cream, italic, turn=rotate, rim=4, outside=navy)
        lettering(plan(1.303, 0), 'KNUCKLEBONE', 79, cream, turn=Image.Transpose.ROTATE_90, rim=5, outside=navy)
