"""Small printed parts shared by the lorries, all on their existing sheets."""
import json
from PIL import ImageDraw, ImageOps
import paint as clocks


def speedometer(here, maker, colours):
    """Use the very scale that moves the needle. The two Plinths need room for 300 km/h."""
    top = json.loads((here / 'materials.json').read_text())['needles']['needle_speed']['full_value']
    step = 40 if top > 180 else 20
    return clocks.face(384, top, step, step // 5 - 1, title=maker, unit='km/h', numsize=.115, **colours)


def race_card(draw, x, y, w, h, paper, edge):
    """Half dimensions in dots. The number still occupies the middle 74% of the height."""
    draw.rounded_rectangle((x - w, y - h * 1.23, x + w, y + h), .155 * h, fill=edge)
    draw.rounded_rectangle((x - .955 * w, y - .805 * h, x + .955 * w, y + h * .915), .094 * h, fill=paper)
    draw.text((x, y - 1.022 * h), 'DUST RUN', font=clocks.font(clocks.CB, h * .35), fill=paper, anchor='mm')
    for side in (-1, 1):
        for i in (0, 1, 2):
            a = x + side * (.805 - i * .085) * w
            draw.polygon([(a - .06 * h, y - .90 * h), (a + .04 * h, y - .90 * h),
                          (a + .13 * h, y - 1.14 * h), (a + .03 * h, y - 1.14 * h)], fill=paper)


def fittings(panel, model):
    """Nest the instruments, wood and signs around the two main dials, switches and plates."""
    draw = ImageDraw.Draw(panel)
    vintage = model in ('grandad', 'greatgrandad')
    ivory = '#f3dfa8' if vintage else '#f7f4e4'
    for cy, label, end, dx, dy in [(116, 'OIL', 6, 27, 76), (342, 'AIR', 12, 77, 32)]:
        panel.paste(clocks.face(212, end, end // 3, 3, title=label, unit='bar', zone=[(0, end / 6, (203, 54, 23))]), (790, cy - 106))
        draw.polygon([(891, cy - 3), (896 + dx, cy - dy), (900, cy + 4)], fill='#ef612b')
        draw.ellipse((886, cy - 10, 906, cy + 10), fill='#484645', outline=ivory, width=2)
    if model in ('dafter', 'grandad', 'greatgrandad', 'marketday', 'soupkitchen'):
        grain = clocks.pat('wood', 1024, 96).resize((532, 96))
        panel.paste(ImageOps.colorize(grain, (114, 64, 32), (203, 154, 85)), (489, 470))

    name = {'marketday': 'Market Day', 'greatgrandad': 'Great-Grandad', 'kitchensink': 'Kitchen Sink',
            'soupkitchen': 'Soup Kitchen'}.get(model, model).upper()
    face = 'DejaVuSerif-Bold' if vintage else 'FiraSansCondensed-ExtraBoldItalic'
    font = clocks.font(face, min(75, 37200 / clocks.font(face, 100).getlength(name)))
    draw.text((751, 632), name, font=font, anchor='mm', fill=ivory)
    for side in (-1, 1):
        for dy in (-13, 0, 13):
            draw.line([(751 + side * 239, 633 + dy), (751 + side * (14 + abs(dy) + font.getlength(name) / 2), 633 + dy)],
                      fill=ivory, width=6)
    # The reflective tape goes just under the speedometer. The horn button uses the whole lower right corner.
    draw.rectangle((519, 393, 753, 461), fill='#ffce37')
    for x in (539, 612, 685):
        draw.polygon([(x - 38, 461), (x, 461), (x + 44, 393), (x + 6, 393)], fill='#c12a15')
    draw.polygon([(720, 461), (753, 461), (753, 410)], fill='#c12a15')
