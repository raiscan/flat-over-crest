"""Enamel and print for the small works teams. Use the very same artwork as the signs in the dealers' halls."""
import io
import re
import subprocess
from pathlib import Path
from PIL import Image


def enamel(panel, maker):
    signs = Path('src/shared/privateer/makers.ts').read_text()
    row = signs.split("name: '" + maker.title() + "'")[1].split('prop:')[0]
    ink, light, sign = [re.search(key + r": '([^']+)'", row)[1] for key in ('ink', 'light', 'sign')]
    data = subprocess.check_output(['magick', '-size', '208x208', 'xc:' + ink, '-fill', light,
                                    '-draw', f"translate 8,8 scale 3,3 fill-rule evenodd path '{sign}'", 'png:-'])
    panel.paste(Image.open(io.BytesIO(data)), (536, 536))


def print_car(car, ribbon, roundel, lettering, m, pixel):
    navy, cream = '#13283e', '#fffbe6'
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
            roundel('door_' + name, door(.112, .344), .204 * .14, .216 * .14)
            lettering(door(.491, .386), 'Twigg', 88, cream, rim=4, outside=navy)
            lettering(door(-.322, .484), 'S P L I T   P I N', 27, navy, rim=2)
            for w, h, colour in [(.128, .099, 1), (.162, .018, 2)]:
                ribbon(lambda z, x: plan(z, side * x), [(-1.62, w), (.042, w)], h, colour)
            for f in [-1, 1]:
                a, b = .5 + f * .109, .5 + f * .313
                m.rectangle([pixel((min(a, b), .754 + side * .221 - .018)),
                             pixel((max(a, b), .754 + side * .221 + .018))], fill=1)
    if car == 'knucklebone':
        roundel('bonnet', plan(-.918, 0), .204 * .198, .209 * .198, 1.570796)
        lettering(plan(-.446, 0), 'TWIGG', 107, cream, turn=rotate, rim=6, outside=navy)
        lettering(plan(1.303, 0), 'KNUCKLEBONE', 79, cream, turn=Image.Transpose.ROTATE_90, rim=5, outside=navy)
