"""The seat maker's colour card. The relief maps stay common to all the cars."""
import math
from PIL import Image, ImageDraw, ImageColor
import paint as clocks


def trim(here, materials, cabin):
    c = cabin['colours']
    # Keep the charts of the gloves and sleeves. The shared normal map supplies the grain.
    sheet = Image.new('RGB', (1024, 1024))
    d = ImageDraw.Draw(sheet)
    for key, y, bottom in [('pad', 0, 80), ('fascia', 80, 160), ('edge', 160, 240), ('roof', 240, 320),
                           ('seat', 320, 416), ('side', 416, 512), ('rim', 512, 672), ('glove', 672, 800), ('stitch', 800, 896)]:
        d.rectangle((0, y, 1023, bottom - 1), c[key])
    # Two seams at the gutter, saddle stitches on the inside of the rim.
    for x in (40, 984):
        d.line((x, 244, x, 316), fill=c['side'], width=5)
    for x in range(0, 1024, 16):
        d.line((x, 573, x + 9, 576), fill=c['stitch'], width=3)
        d.line((x, 579, x + 9, 576), fill=c['stitch'], width=3)
    for i, colour in enumerate(('#13151a', '#da3827', '#fff0c6', '#f5ac27', '#71777c', '#a95524', '#f7f9ef', '#35d6bd')):
        d.rectangle((i * 128, 896, i * 128 + 127, 1023), colour)
    d.rectangle((255, 897, 321, 927), c['stitch'])
    sheet.resize((512, 512), Image.LANCZOS).save(here / 'interior_col.webp', quality=88)
    suit = Image.new('RGB', (64, 64), c['suit'])
    draw = ImageDraw.Draw(suit)
    draw.rectangle((32, 32, 47, 63), c['pad'])
    draw.rectangle((48, 32, 63, 63), c['edge'])
    suit.save(here / 'suit_col.webp', lossless=True)
    for key in ['harness', 'cage']:
        ink = ImageColor.getrgb(c['belt' if key == 'harness' else 'fascia'])
        materials[key]['base'] = [round((k / 255) ** 2.2, 4) for k in ink]
    if cabin['clocks'].get('ribbon'):
        materials['needles']['needle_speed']['full_angle'] = -cabin['clocks']['ribbon']


def counters(sheet, face):
    d = ImageDraw.Draw(sheet)
    rolls = face['trip'] == 'drums'
    d.rectangle((0, 640, 500, 942), '#17171a' if rolls else '#08141b')
    if rolls:
        # The ten fields correspond to the rolling drums in src/gfx/trip.ts.
        letters = Image.new('RGB', (750, 372))
        for i in range(10):
            ImageDraw.Draw(letters).text((74 + 150 * (i % 5), 93 + 186 * (i // 5)), str(i),
                                         fill='white', font=clocks.font('DejaVuSans-Bold', 170), anchor='mm')
        sheet.paste(letters.resize((250, 124), Image.LANCZOS), (512, 388))
    label = '#f7e4bf' if rolls else face.get('counterInk', face['ink'])
    for i, y in enumerate([676, 788]):
        if rolls:
            clocks.drums(d, 23, y, 284, 86, ['12340', '00000'][i])
        else:
            clocks.segments(d, 23, y, 284, 78, ['012.34', '023.67'][i], ImageColor.getrgb(label), (22, 42, 45))
        word = (['TOTAL', 'TRIP'] if rolls else ['STAGE', 'LEFT'])[i]
        d.text((397, y + 26), word, font=clocks.font(clocks.CB, 39), fill=label, anchor='mm')
        d.text((397, y + 66), 'km', font=clocks.font(clocks.CM, 29), fill=label, anchor='mm')


def print_panel(sheet, face, make, top, speed, step, between, redline, electric):
    ink, ground = map(ImageColor.getrgb, (face['ink'], face['ground']))
    style = dict(ground=ground, ink=ink, ring=face.get('ring', True), dots=face.get('dots', False))
    if electric:
        left = clocks.face(384, 200, 25, 4, labels=['100', '75', '50', '25', '0', '25', '50', '75', '100'],
                           unit='POWER %', title=make, zone=[(0, 99, (57, 224, 192)), (101, 200, (251, 62, 134))], numsize=.131, **style)
    else:
        left = clocks.face(384, top, 1, 3, title=make, unit='x 1000', red=redline, zone=[(redline, top, (210, 50, 22))], **style)
    sheet.paste(left)
    if 'ribbon' not in face:
        sheet.paste(clocks.face(384, speed, step, between, title=make, unit='km/h', numsize=.135, **style), (384, 0))
    d = ImageDraw.Draw(sheet)
    if electric:
        # Two speed arcs picked out in the same colours as drive and recovery.
        for i in range(30):
            d.arc((393, 9, 759, 375), -225 + i * 9, -218 + i * 9, '#55caca' if i < 24 else '#fa4284', width=7)
    d.rectangle((128, 960, 191, 1023), face['needle'])
    d.rectangle((768, 0, 1023, 1023), face['ground'])
    counters(sheet, face)
    if 'gauges' in face:
        # Four places down the right edge. The two working instruments have the top row to themselves.
        scales = {'bar': (2, 1, -.83), 'oil': (8, 2, -.4), 'water': (120, 30, .64),
                  'fuel': (1, 1, .88), 'volts': (16, 4, 1.65), 'amps': (60, 15, .09)}
        for i, name in enumerate(face['gauges']):
            top, step, angle = scales[name]
            labels = ['E', 'F'] if name == 'fuel' else None
            sheet.paste(clocks.face(256, top, step, 3, labels=labels, unit=name.upper(), **style), (768, i * 256))
            y = i * 256 + 128
            d.line((896, y, 896 + 104 * math.sin(angle), y - 104 * math.cos(angle)), face['needle'], 7)
            d.ellipse((884, y - 12, 908, y + 12), '#565250')
    if face.get('small') == 'terrain':
        # An altimeter, magnetic compass and spirit level with a painted horizon.
        sheet.paste(clocks.face(256, 4, 1, 4, unit='km', ink=ink), (768, 0))
        d.line((896, 128, 825, 174), fill='#ff7744', width=6)
        for i in range(36):
            a = math.radians(i * 10)
            x, y = math.sin(a), -math.cos(a)
            d.line((896 + x * 118, 384 + y * 118, 896 + x * 109, 384 + y * 109), fill=ink, width=3)
            if i % 9 == 0:
                d.text((896 + x * 84, 384 + y * 84), 'NESW'[i // 9], fill=ink, anchor='mm', font=clocks.font(clocks.CB, 43))
        d.polygon([(896, 323), (878, 399), (913, 399)], '#ff512b')
        d.polygon([(896, 444), (881, 401), (911, 401)], '#e0d9ba')
        for angle, color in [(180, '#346898'), (0, '#ae582c')]:
            d.pieslice((785, 529, 1007, 751), angle, angle + 180, fill=color)
        for j, w in enumerate([32, 20, 43, 20, 32]):
            y = 640 + (j - 2) * 26
            d.line((896 - w, y, 896 + w, y), fill='white', width=4)
        for x in [792, 948]:
            d.line((x, 640, x + 52, 640), fill=ink, width=11)
    if 'ribbon' in face:
        d.rectangle((384, 0, 767, 383), '#101114')
        d.text((576, 106), 'km/h', fill='#fff2cb', font=clocks.font(clocks.CB, 30), anchor='mm')
        width = 376 * face['ribbon'] / (face['ribbon'] + .11)
        for i in range(25):
            x = 576 + width * (i / 24 - .5)
            d.line((x, 77, x, 54 if i % 4 == 0 else 65), fill='#ffeec5', width=3 if i % 4 == 0 else 2)
            if i % 4 == 0:
                d.text((x, 33), str(int(i * speed / 24)), fill='#fff2cb', font=clocks.font(clocks.CB, 30), anchor='mm')
    if face.get('small') == 'boost':
        for i, (name, scale, jump, a) in enumerate([('OIL', 8, 2, -.7), ('WATER', 120, 30, .6), ('BAR', 2, 1, -1.9)]):
            sheet.paste(clocks.face(256, scale, jump, 3, unit=name, ink=(255, 194, 58)), (768, i * 256))
            y = 128 + i * 256
            d.line((896, y, 896 + 103 * math.sin(a), y - 103 * math.cos(a)), fill='#efe2d3', width=6)
            d.ellipse((883, y - 13, 909, y + 13), '#454246')
    if face.get('small') == 'motor':
        # Key the motor diagram to the two colours on the power dial.
        c = '#fa4284'
        d.rounded_rectangle((833, 38, 959, 322), radius=41, outline=ink, width=4)
        for y in [86, 274]:
            d.line((801, y, 991, y), fill=ink, width=5)
            for x in [800, 992]:
                d.rounded_rectangle((x - 13, y - 34, x + 13, y + 34), radius=9, fill=ink)
            d.rounded_rectangle((858, y - 17, 934, y + 17), radius=8, fill=c)
        d.polygon([(908, 115), (856, 192), (891, 192), (880, 245), (937, 166), (900, 166)], ink)
        for i, word in enumerate(['CHARGE', 'POWER']):
            d.text((896, 359 + i * 61), word, fill=c if i else ink, font=clocks.font(clocks.CB, 48), anchor='mm')
