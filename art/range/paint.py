"""Paint, instrument faces and shared finishes for the cars from the press shop."""
import json
import math
import shutil
import sys
from pathlib import Path
from PIL import Image, ImageDraw
sys.dont_write_bytecode = True
sys.path.insert(0, 'art/cockpit')
import paint as clocks

saloon = dict(id='chaperone', plate='H 2 7   W D E', maker='WADE', limit=8500, legend='2 L    •    SPORT', name='CHAPERONE   /   2 L')
car = json.loads(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].startswith('{') else saloon
if car['id'] == saloon['id']:
    saloon.update(car)
    car = saloon
here = Path('assets/car') / car['id'] / 'tex'
redline = car['limit'] / 1000
top = math.ceil(redline + .4)
other = Path('assets/car/flatpack/tex')
for path in sorted(other.iterdir()):
    if path.name.startswith(('interior_', 'suit_', 'metal_', 'tyre_', 'dash_rgh', 'digits')):
        shutil.copyfile(path, here / path.name)
materials = json.loads((other / 'materials.json').read_text())
materials['needles']['needle_rpm']['full_value'] = top * 1000
electric = car.get('electric', False)
touring = car is saloon or car.get('touring', False)
# The quick ones need a longer scale: the needle may pass the last figure by a twentieth, and there it stops.
quick = {'halfstep': 140, 'highc': 280, 'hedgefund': 280, 'luggage': 300, 'pietrisco': 300}
speed = quick.get(car['id'], 300 if electric else 240)
materials['needles']['needle_speed']['full_value'] = speed
if electric:
    materials['needles']['needle_rpm'].update(zero_angle=-math.pi * .75, full_angle=-math.pi * 1.5, full_value=1)
cabin = car.get('cabin')
if cabin:
    import cabin_paint
    cabin_paint.trim(here, materials, cabin)
# The cabin kit's raised lettering belongs to its own car.
del materials['paint']['textures']['normal']
rim = materials['rim']
rim['base'] = [.75, .73, .66]
# Linear colour, roughness and metalness. The plain car wears its maker's wheels.
rims = {
    'knucklebone': ('slate', [.094, .101, .115, .31, .48], [.159, .166, .173, .36, .72]),
    'brolly': ('ivory', [.75, .73, .66, .30, 0], [.32, .332, .345, .37, .36]),
    'hedgefund': ('black', [.018, .017, .016, .38, .22], [.043, .045, .049, .4, .39]),
    'halfstep': ('anthracite', [.048, .052, .066, .44, .08], [.061, .064, .071, .47, .06]),
    'curvy': ('gunmetal', [.092, .108, .134, .29, .44], [.296, .316, .34, .31, .72]),
    'passe': ('pewter', [.38, .405, .443, .35, .43], [.189, .202, .217, .37, .66]),
    'blur': ('white', [.785, .777, .732, .28, .06], [.288, .298, .318, .31, .75]),
    'chaperone': ('ivory', [.764, .721, .621, .305, .05], [.255, .26, .273, .35, .52]),
    'cattlegrid': ('fir', [.029, .092, .05, .37, .14], [.129, .146, .156, .36, .54]),
    'shortcrust': ('cream', [.843, .743, .527, .27, .05], [.449, .463, .494, .26, .71]),
    'tentpeg': ('slate', [.041, .048, .058, .34, .38], [.205, .217, .234, .35, .57]),
    'luggage': ('alloy', [.548, .567, .602, .21, .72], [.387, .401, .422, .29, .83]),
    'boxroom': ('silver', [.462, .484, .513, .27, .54], [.255, .261, .278, .35, .7]),
    'treeline': ('honey', [.673, .35, .073, .28, .42], [.326, .337, .352, .32, .65]),
    'foldaway': ('polished', [.536, .558, .587, .23, .78], [.241, .258, .277, .32, .8]),
    'feedbag': ('steel', [.282, .299, .307, .39, .44], [.136, .145, .154, .39, .64]),
    'dressrehearsal': ('graphite', [.139, .156, .18, .26, .77], [.226, .248, .281, .3, .87]),
    'quickmarch': ('bronze', [.433, .202, .071, .27, .32], [.36, .371, .387, .25, .91]),
}
if car['id'] in rims:
    finish, alloy, road = rims[car['id']]
    rim.update(note=finish, base=alloy[:3], roughness=alloy[3], metallic=alloy[4], road=road)
if touring:
    # One tiny, repeating sheet of expanded metal behind the moulded grille bars.
    mesh = Image.new('RGB', (128, 128), '#090b10')
    wire = ImageDraw.Draw(mesh)
    for x in range(-128, 257, 16):
        for slope in [-128, 128]:
            wire.line((x, 0, x + slope, 128), '#26292d', 3)
            wire.line((x - 1, 0, x + slope - 1, 128), '#575d62', 1)
    mesh.save(here / 'grille_col.webp', lossless=True)
    materials['mesh'] = dict(textures=dict(color='grille_col.webp'), roughness=.42)
    materials['trim'].update(base=[.014, .016, .019], roughness=.47)
    materials['metal_dark'].update(base=[.132, .146, .166], roughness=.33)
    materials['lamp_head'].update(base=[.665, .78, .878] if electric else [.55, .535, .495], roughness=.145)
    materials['lamp_drive'].update(base=[.53, .487, .41], roughness=.16)
    materials['lamp_tail'].update(base=[.228, .004, .006], roughness=.2)
    materials['lamp_brake'].update(base=[.394, .009, .013], roughness=.17)
    materials['lamp_indicator'].update(base=[.76, .186, .005], roughness=.18)
if car['id'] in ('curvy', 'feedbag'):
    lamp = materials['lamp_drive']
    lamp['base'] = [.98, .641, .021] if car['id'] == 'curvy' else [1, .535, .012]
    lamp['emissive'] = lamp['base']
if not cabin:
    materials['cage']['base'] = [.7, .7, .68]
materials['plate'] = dict(textures=dict(color='dash_col.webp'), roughness=.48)
(here / 'materials.json').write_text(json.dumps(materials, indent=1))
panel = Image.new('RGB', (1024, 1024), '#17191c')
# The figures need room at the top of the dial: few numbers, a line every 10. On the small scale every 5.
step, between = {140: (20, 3), 240: (40, 3), 280: (40, 3), 300: (50, 4)}[speed]
d = ImageDraw.Draw(panel)
plate_font = clocks.font(clocks.CB, 90)
if touring and plate_font.getlength(car['plate']) > 408:  # clear both screw heads
    plate_font = clocks.font(clocks.CB, 90 * 408 / plate_font.getlength(car['plate']))
for y, background in [(394, '#ebece7'), (519, '#ffbd27')]:
    d.rounded_rectangle((10, y, 466, y + 100), fill=background, radius=5)
    if touring:
        d.rounded_rectangle((14, y + 4, 462, y + 96), radius=4, outline='#373d40', width=2)
        d.text((238, y + 50), car['plate'], font=plate_font, fill='#a69060' if y > 500 else '#969896', anchor='mm')
    d.text((238, y + 48), car['plate'], font=plate_font, fill='#181a1b', anchor='mm')
    for x in [25, 450]:
        d.ellipse((x - 4, y + 46, x + 4, y + 54), '#2a2522')
for i, colour in enumerate(['#0d0d0e', '#e8dab6', '#ec4321', '#f27018', '#eeeee8', '#5c5c60', '#1c1c1e', '#289646']):
    d.rectangle((i * 64, 960, i * 64 + 63, 1023), fill=colour)
if cabin:
    cabin_paint.print_panel(panel, cabin['clocks'], car['maker'], top, speed, step, between, redline, electric)
else:
    # Paint the red sector for the works motor. The game moves it down when the road motor is in.
    if electric:
        panel.paste(clocks.face(384, 200, 25, 4, labels=['100', '75', '50', '25', '0', '25', '50', '75', '100'], title=car['maker'],
                                unit='POWER %', numsize=.127, zone=[(0, 99, (44, 184, 146)), (101, 200, (255, 146, 38))]), (0, 0))
    else:
        panel.paste(clocks.face(384, top, 1, 3, title=car['maker'], unit='x 1000', red=redline, zone=[(redline, top, (210, 50, 22))]), (0, 0))
    panel.paste(clocks.face(384, speed, step, between, title=car['maker'], unit='km/h', numsize=.12), (384, 0))
    panel.paste(clocks.face(256, 8, 2, 1, unit='PACK' if electric else 'OIL'), (768, 0))
    panel.paste(clocks.face(256, 120, 30, 2, unit='MOTOR' if electric else 'WATER'), (768, 256))
    for y, fraction in [(128, .64), (384, .715)]:
        angle = (fraction - .5) * 1.5 * math.pi
        d.line([896, y, 896 + math.sin(angle) * 103, y - math.cos(angle) * 103], fill='#ee5926', width=6)
        d.ellipse((882, y - 14, 910, y + 14), '#333539')
    d.text((245, 682), 'DRIVE    FAN    LAMPS    HEAT    WASH' if electric else 'PUMP    FAN    LAMPS    HEAT    WASH', font=clocks.font(clocks.CB, 29), fill='#f3eee5', anchor='mm')
    d.text((245, 785), car['name'], font=clocks.font('FiraSansCondensed-ExtraBoldItalic', 47), fill='#f3eee5', anchor='mm')
    d.text((245, 891), car['legend'], font=clocks.font('FiraSansCondensed-Bold', 47), fill='#e4d7ac', anchor='mm')
    # The old six-letter marks run right to the edge of the hub. Leave the ends of longer ones clear of the curve.
    hub = clocks.font('FiraSansCondensed-ExtraBoldItalic', 74)
    if len(car['maker']) > 6 and car['id'] != 'brolly':  # retain the first Tuppence panel
        hub = clocks.font('FiraSansCondensed-ExtraBoldItalic', min(74, int(74 * 220 / hub.getlength(car['maker']))))
    d.text((896, 888), car['maker'], font=hub, fill='#fcefe1', anchor='mm')
# The enamel on the dealer's wall, with a little paint to spare at the edges.
special = car.get('open', False)
if special:
    import open_paint
    open_paint.enamel(panel, car['maker'])
elif car['maker'] == 'HONCHO':
    d.rectangle((536, 536, 744, 744), fill='#5b2630')
    for path in [[(28, 8), (36, 8), (36, 16), (44, 18), (50, 21), (55, 27), (9, 27), (14, 21), (21, 18), (28, 16)],
                 [(9, 31), (55, 31), (48, 39), (16, 39)], [(20, 43), (44, 43), (33, 56), (31, 56)]]:
        d.polygon([(544 + 3 * x, 544 + 3 * y) for x, y in path], fill='#ff9e82')
elif car['maker'] == 'FOLK':
    d.rectangle((536, 536, 744, 744), fill='#1c5148')
    house = [(6, 29), (30, 9), (42, 19), (42, 12), (49, 12), (49, 25), (58, 32), (54, 37),
             (50, 34), (50, 54), (34, 54), (34, 39), (25, 39), (25, 54), (13, 54), (13, 32), (9, 35)]
    d.polygon([(544 + 3 * x, 544 + 3 * y) for x, y in house], fill='#bce9ba')
    d.polygon([(595, 634), (676, 634), (634, 598)], fill='#1c5148')
elif car.get('badge') and car['maker'] != 'WADE':
    from io import BytesIO
    import subprocess
    sign, enamel, ink = car['badge']
    cut = f'<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="0 0 64 64"><path fill="{ink}" fill-rule="evenodd" d="{sign}"/></svg>'
    # The competition sheets were cut at eight bits per channel including the alpha.
    output = 'png32:-' if car.get('sport') else 'png:-'
    badge = subprocess.run(['magick', '-background', 'none', 'svg:-', output], input=cut.encode(), stdout=subprocess.PIPE, check=True)
    piece = Image.open(BytesIO(badge.stdout)).convert('RGBA')
    d.rectangle((536, 536, 744, 744), fill=enamel)
    panel.paste(piece, (544, 544), piece)
else:
    d.rectangle((536, 536, 744, 744), fill='#813b28')
    for path in [
            [(8, 37), (14, 38), (20, 36), (26, 31), (30, 26), (34, 24), (38, 24),
             (36, 19), (36, 14), (38, 11), (41, 9), (44, 9), (47, 10), (49, 12), (58, 15),
             (47, 17), (43, 15), (42, 18), (45, 24), (46, 30), (45, 34), (41, 38),
             (34, 41), (34, 52), (41, 52), (41, 56), (29, 56), (29, 42), (16, 41)],
            [(19, 48), (24, 48), (24, 52), (9, 52)]]:
        d.polygon([(544 + 3 * x, 544 + 3 * y) for x, y in path], fill='#ffc86d')
if touring:
    # The old boot strips looked up the clock digits after the trip counter was fitted.
    # Give the name and engine enamel their own space below the sign. See badgeUV in touring.ts.
    for row, text in enumerate((car['name'].split('   /')[0], ' '.join(car['legend'].split()))):
        y = 762 + 62 * row
        d.rounded_rectangle((520, y, 759, y + 45), radius=4, fill='#15191e', outline='#c4c7c3', width=2)
        style = 'FiraSansCondensed-Bold' if row else 'FiraSansCondensed-ExtraBoldItalic'
        scale = min(40, 220 * 40 / clocks.font(style, 40).getlength(text))
        face = clocks.font(style, scale)
        _, asc, _, desc = face.getbbox(text, anchor='mm')
        if desc - asc > 36:  # include the acute on Passé
            face = clocks.font(style, scale * 36 / (desc - asc))
        baseline = max(21, 5 - face.getbbox(text, anchor='mm')[1])
        d.text((640, y + baseline), text, font=face, fill='#f7f3e6', anchor='mm')
panel.save(here / 'dash_col.webp', quality=84 if car is saloon else 75)

if '--clay' in sys.argv:
    Image.new('RGB', (64, 64), 'red').save(here / 'livery_mask.png')
    Image.new('RGBA', (64, 64)).save(here / 'livery_decals.webp')
    (here / 'number.json').write_text('[]')
    sys.exit()

# Three inks. u runs towards the nose on the right door, the other way on the left.
size = 4096
navy, red, ivory = '#13283e', '#d73221', '#fffcf0'
mask = Image.new('P', (size, size))
mask.putpalette([255, 0, 0, 0, 255, 0, 0, 0, 255])
m = ImageDraw.Draw(mask)
printwork = Image.new('RGBA', (size, size))
d = ImageDraw.Draw(printwork)
numbers = []
bold, italic = 'FiraSansCondensed-Bold', 'FiraSansCondensed-ExtraBoldItalic'


def pixel(uv):
    return tuple(round(i * size) for i in uv)


def ribbon(mapping, points, height, channel):
    outline = points + [(x, y - height) for x, y in reversed(points)]
    m.polygon([pixel(mapping(*point)) for point in outline], fill=channel)


def lettering(where, line, scale, colour, style=bold, turn=0, rim=0, outside=ivory):
    x, y = pixel(where)
    face = clocks.font(style, scale)
    if not turn:
        d.text((x, y), line, fill=colour, font=face, anchor='mm', stroke_fill=outside, stroke_width=rim)
        return
    w, h = round(face.getlength(line)) + 2 * rim + 12, scale * 2
    patch = Image.new('RGBA', (w, h))
    ImageDraw.Draw(patch).text((w // 2, h // 2), line, fill=colour, font=face, anchor='mm', stroke_fill=outside, stroke_width=rim)
    patch = patch.transpose(turn)
    printwork.alpha_composite(patch, (x - patch.width // 2, y - patch.height // 2))


def sticker(mapping, z, y, w, h, title, paper=navy, ink=ivory):
    """Small screen-printed trade plates, in metres on either side of a door."""
    x, mid = pixel(mapping(z, y))
    width = abs(pixel(mapping(z + w, y))[0] - x)
    height = abs(pixel(mapping(z, y + h))[1] - mid)
    box = (x - width // 2, mid - height // 2, x + width // 2, mid + height // 2)
    d.rounded_rectangle(box, radius=4, fill=paper, outline=ink, width=2)
    scale = min(height * .94, (width - 12) * 40 / clocks.font(italic, 40).getlength(title))
    d.text((x, mid - 1), title, font=clocks.font(italic, scale), anchor='mm', fill=ink)


def roundel(name, centre, rx, ry, angle=0):
    u, v = centre
    for scale, colour in [(1, navy), (.969, ivory), (.928, navy), (.912, ivory)]:
        d.ellipse([pixel((u - rx * scale, v - ry * scale)), pixel((u + rx * scale, v + ry * scale))], fill=colour)
    if touring and not angle:
        # The two caps stay outside the live start number, including a wide pair of digits.
        titles = {
            'curvy': ('BIG HILL', '#922235'), 'passe': ('FOLK CUP', '#15493f'), 'blur': ('GLEN RALLY', '#c63921'),
            'chaperone': ('GLEN RALLY', navy), 'cattlegrid': ('HILL TRIAL', '#183624'), 'shortcrust': ('JAM RUN', '#86243c'),
            'tentpeg': ('DUST RUN', '#b43a23'), 'luggage': ('FIVE CUP', '#103a79'), 'boxroom': ('SKI CLUB', '#ca3824'),
            'treeline': ('FOREST CUP', '#103941'), 'foldaway': ('HILL CLIMB', '#4c283f'), 'feedbag': ('OATS CUP', '#16434b'),
            'dressrehearsal': ('ZIP CUP', navy), 'quickmarch': ('TUMBLE', '#ba1749'),
        }
        label, paint = titles[car['id']]
        inset = [pixel((u - .93 * rx, v - .93 * ry)), pixel((u + .93 * rx, v + .93 * ry))]
        d.chord(inset, 223, 317, fill=paint)
        d.chord(inset, 43, 137, fill=paint)
        lettering((u, v - .738 * ry), label, round(.174 * ry * size), ivory, italic)
        for i in range(-5, 5):
            lo = .683 if i % 2 else .765
            d.rectangle([pixel((u + i * .082 * rx, v + lo * ry)), pixel((u + (i + 1) * .082 * rx, v + (lo + .082) * ry))], fill=ivory)
    numbers.append(dict(name=name, u=round(u, 6), v=round(v, 6), width=round(rx * 1.5, 6), height=round(ry * 1.18, 6),
                        angle=angle, color=[.008, .014, .022]))


if car.get('sport'):
    from sport_print import race
    race(car['id'], ribbon, lettering, roundel)
elif special:
    open_paint.print_car(car['id'], ribbon, roundel, lettering, m, pixel)
elif electric:
    import electric_paint
    electric_paint.print_car(car['id'], ribbon, roundel, lettering, sticker)
elif car is saloon:
    for side, name in [(1, 'right'), (-1, 'left')]:
        def door(z, y):
            return .5 - side * .23 * (z - .08), (.305 if side > 0 else .617) - (y - .16) * .218

        # Sweep up the rear quarter. A narrow line of the original paint between the two colours.
        path = [(-1.94, .395), (.193, .395), (.844, .814), (2.109, .814)]
        ribbon(door, path, .193, 1)
        ribbon(door, [(z, y + .058) for z, y in path], .042, 2)
        ribbon(door, [(z, y - .211) for z, y in path], .019, 1)
        roundel('door_' + name, door(-.183, .525), .23 * .225, .218 * .225)
        sticker(door, -.548, .57, .204, .071, 'TARN', red)
        sticker(door, -.548, .504, .204, .05, 'ALDER & PIKE', ivory, navy)
        lettering(door(-.183, .783), 'WADE   •   COMPETITION', 31, navy, rim=2)
        lettering(door(.524, .412), 'Wade', 116, ivory, italic, rim=6, outside=navy)
        lettering(door(.545, .324), 'R A L L Y   T E A M', 26, navy, rim=2)
        lettering(door(-1.188, .772), 'H A Y B A L E', 49, navy, italic, rim=3)
        lettering(door(1.777, .525), 'S H I N G L E', 48, navy, italic, rim=2)
        lettering(door(1.777, .475), 'S P A R K   P L U G S', 24, navy, rim=2)
        lettering(door(-1.739, .533), 'FELL', 49, red, italic, rim=5)
        lettering(door(-1.739, .487), 'MOTOR OIL', 23, navy, rim=2)
        lettering(door(1.82, .705), 'WADE', 61, ivory, italic, rim=3, outside=navy)


    def plan(z, x):
        return .5 + (z - .08) * .23, .814 - x * .21


    for side in [-1, 1]:
        def shoulder(z, x):
            return plan(z, x * side)
        for start, stop in [(-1.935, -.615), (1.262, 2.1)]:
            ribbon(shoulder, [(start, .64), (stop, .64)], .145, 1)
            ribbon(shoulder, [(start, .472), (stop, .472)], .041, 2)
    roundel('roof', plan(.266, 0), .23 * .322, .21 * .322, -1.570796)
    lettering(plan(-1.309, 0), 'Wade', 290, ivory, italic, Image.Transpose.ROTATE_270, 21, navy)
    lettering(plan(-1.578, 0), 'C O M P E T I T I O N', 68, navy, bold, Image.Transpose.ROTATE_270, 4)
    lettering(plan(1.693, 0), 'CHAPERONE', 113, navy, italic, Image.Transpose.ROTATE_90, 6)
else:
    def plan(z, x):
        return .5 + z * .189, .814 - x * .196

    def door(z, y):
        return .5 - side * .189 * z, (.305 if side > 0 else .617) - (y - .16) * .18

    if car['id'] == 'blur':
        for side, name in [(1, 'right'), (-1, 'left')]:
            outline = [(-2.13, .305), (-.741, .305), (.166, .429), (.946, .941), (2.09, .941)]
            ribbon(door, outline, .194, 1)
            ribbon(door, [(z, y + .067) for z, y in outline], .055, 2)
            ribbon(door, [(z, y - .211) for z, y in outline], .029, 2)
            roundel('door_' + name, door(-.26, .55), .189 * .238, .18 * .238)
            sticker(door, -.682, .597, .238, .072, 'FELL', red)
            sticker(door, -.682, .523, .238, .058, 'TORVANE', ivory, navy)
            lettering(door(-.26, .823), 'WADE   •   MOTOR  CLUB', 26, ivory, rim=2, outside=navy)
            lettering(door(.608, .461), 'Wade', 131, ivory, italic, rim=6, outside=navy)
            lettering(door(.603, .38), 'M O T O R S P O R T', 23, ivory, rim=2, outside=navy)
            lettering(door(1.307, .817), 'P I K E   •   T Y R E S', 46, navy, italic, rim=2)
            lettering(door(-1.316, .77), 'P A D D O C K', 38, ivory, italic, rim=2, outside=navy)
            for x, width, ink in [(.62, .188, 1), (.405, .053, 2)]:
                ribbon(lambda z, w: plan(z, w * side), [(-2.19, x - .179), (-.96, x)], width, ink)
        roundel('roof', plan(.564, 0), .189 * .328, .196 * .328, -1.570796)
        lettering(plan(-1.515, 0), 'Wade', 225, ivory, italic, Image.Transpose.ROTATE_270, 13, navy)
        lettering(plan(-1.719, 0), 'C O M P E T I T I O N', 42, ivory, bold, Image.Transpose.ROTATE_270, 3, navy)

    if car['id'] == 'passe':
        green = '#103c32'
        for side, name in [(1, 'right'), (-1, 'left')]:
            route = [(-2.36, .366), (.385, .366), (.884, .55), (2.42, .55)]
            ribbon(door, route, .121, 1)
            ribbon(door, [(z, y + .043) for z, y in route], .028, 2)
            ribbon(door, [(-2.361, .771), (2.45, .826)], .028, 2)
            ribbon(door, [(-2.361, .732), (2.45, .787)], .014, 1)
            roundel('door_' + name, door(-.363, .532), .189 * .224, .18 * .224)
            sticker(door, -.74, .566, .207, .064, 'NORDLYS')
            sticker(door, -.74, .495, .207, .061, 'GRIT', '#fac727', green)
            lettering(door(.516, .611), 'FOLK', 145, ivory, bold, rim=6, outside=green)
            lettering(door(.516, .514), 'C O M P E T I T I O N', 25, ivory, rim=2, outside=green)
            lettering(door(-1.992, .548), 'G R I T', 50, ivory, italic, rim=3, outside=green)
            lettering(door(1.944, .627), 'BULRUSH', 55, ivory, bold, rim=3, outside=green)
            lettering(door(1.944, .492), 'F I L T E R S', 33, green)
            for x, w, ink in [(.373, .148, 1), (.258, .041, 2)]:
                ribbon(lambda z, w: plan(z, w * side), [(-2.33, x), (2.39, x)], w, ink)
        roundel('roof', plan(.652, 0), .189 * .318, .196 * .318, -1.570796)
        lettering(plan(-1.601, 0), 'F O L K', 165, ivory, bold, Image.Transpose.ROTATE_270, 9, green)
        lettering(plan(-1.799, 0), 'D I E S E L', 56, ivory, bold, Image.Transpose.ROTATE_270, 4, green)
        lettering(plan(1.51, 0), 'BULRUSH', 101, ivory, italic, Image.Transpose.ROTATE_90, 6, green)

    if car['id'] == 'curvy':
        wine = '#57172a'
        for side, name in [(1, 'right'), (-1, 'left')]:
            route = [(-2.21, .895), (-1.453, .895), (-.936, .587), (.394, .587), (1.379, 1.039), (2.12, 1.039)]
            ribbon(door, route, .118, 1)
            ribbon(door, [(z, y + .048) for z, y in route], .033, 2)
            ribbon(door, [(z, y - .145) for z, y in route], .024, 2)
            roundel('door_' + name, door(-.323, .721), .189 * .223, .18 * .223)
            sticker(door, -.692, .751, .208, .066, 'THISTLE', wine)
            sticker(door, -.692, .683, .208, .056, 'FERNWICK', navy, '#ffcb41')
            lettering(door(.535, .777), 'HONCHO', 101, ivory, italic, rim=6, outside=wine)
            lettering(door(.466, .542), 'F O U R   W H E E L   D R I V E', 22, wine, rim=2)
            lettering(door(-1.284, .837), 'T H I S T L E', 36, wine, italic, rim=2)
            lettering(door(1.398, .987), 'B I G   H I L L', 43, wine, italic, rim=2)
            for x, width, ink in [(.594, .2, 1), (.378, .043, 2)]:
                ribbon(lambda z, w: plan(z, w * side), [(-2.174, x - .19), (-.94, x), (.13, x), (1.897, x - .24)], width, ink)
        # The middle of the hard spare cover takes the club stickers too.
        def spare(x, y):
            return .921 + .168 * x, .382 - .168 * y

        ribbon(spare, [(-.313, -.045), (0, .152), (.313, -.045)], .052, 1)
        ribbon(spare, [(-.313, -.114), (0, .083), (.313, -.114)], .023, 2)
        lettering(spare(0, -.048), 'Curvy', 82, ivory, italic, rim=4, outside=wine)
        roundel('roof', plan(.656, 0), .189 * .327, .196 * .327, -1.570796)
        lettering(plan(-1.535, 0), 'HONCHO', 189, ivory, italic, Image.Transpose.ROTATE_270, 13, wine)
        lettering(plan(-1.754, 0), 'F O U R   W H E E L   D R I V E', 36, ivory, bold, Image.Transpose.ROTATE_270, 3, wine)
        lettering(plan(1.367, 0), 'CURVY', 146, ivory, italic, Image.Transpose.ROTATE_90, 7, wine)

    if car['id'] == 'treeline':
        spruce = '#0c3036'
        for side, name in [(1, 'right'), (-1, 'left')]:
            # Keep the line of the hills above the running boards.
            route = [(-2.24, .693), (-1.38, .743), (-.68, .56), (.272, .56), (.849, .736), (1.393, .646), (2.341, .899)]
            ribbon(door, route, .122, 1)
            ribbon(door, [(z, y + .051) for z, y in route], .036, 2)
            ribbon(door, [(z, y - .145) for z, y in route], .013, 2)
            roundel('door_' + name, door(-.339, .61), .189 * .199, .18 * .199)
            sticker(door, -.68, .616, .203, .071, 'TARN', red)
            sticker(door, -.68, .548, .203, .053, 'KESTREL', '#f9ba18', spruce)
            lettering(door(.496, .523), 'KITAMI', 118, spruce, italic, rim=5)
            lettering(door(.498, .44), 'M O T O R   C L U B', 28, ivory, bold, rim=2, outside=spruce)
            lettering(door(1.683, .832), 'HALE', 69, spruce, italic, rim=3)
            lettering(door(-1.894, .543), 'SPRINGS', 43, ivory, italic, rim=3, outside=spruce)
            for z in [1.112, 1.303, 1.494]:
                for h in [.854, .898]:
                    d.polygon([pixel(door(z - .07, h - .061)), pixel(door(z, h + .039)), pixel(door(z + .07, h - .061))], fill=ivory)
        for x, width, ink in [(.562, .161, 1), (.389, .039, 2), (-.328, .051, 2)]:
            ribbon(plan, [(-2.184, x), (2.207, x - .319)], width, ink)
        roundel('roof', plan(.725, 0), .189 * .346, .196 * .346, -1.570796)
        lettering(plan(-1.86, 0), 'KITAMI', 156, ivory, italic, Image.Transpose.ROTATE_270, 10, spruce)
        lettering(plan(1.435, 0), 'TREELINE', 125, ivory, italic, Image.Transpose.ROTATE_90, 8, spruce)

    if car['id'] == 'boxroom':
        slate = '#182b45'
        for side, name in [(1, 'right'), (-1, 'left')]:
            route = [(-2.31, .489), (.474, .489), (.812, .844), (2.526, .844)]
            ribbon(door, route, .179, 1)
            ribbon(door, [(z, y + .06) for z, y in route], .039, 2)
            ribbon(door, [(z, y - .193) for z, y in route], .018, 1)
            roundel('door_' + name, door(-.351, .535), .189 * .208, .18 * .208)
            sticker(door, -.683, .598, .185, .068, 'ICE', slate)
            sticker(door, -.683, .532, .185, .052, 'NORDLYS', ivory, slate)
            lettering(door(.494, .586), 'Norrbo', 109, slate, bold, rim=4)
            lettering(door(.456, .431), 'S K I   C L U B', 31, ivory)
            lettering(door(1.93, .731), 'BLIZZARD', 59, ivory, italic, rim=3, outside=slate)
            lettering(door(-1.986, .596), '2.3', 85, slate, bold, rim=2)
            for x, w, ink in [(.621, .182, 1), (.424, .041, 2)]:
                ribbon(lambda z, y: plan(z, y * side), [(-2.297, x), (2.51, x)], w, ink)
        roundel('roof', plan(.433, 0), .189 * .324, .196 * .324, -1.570796)
        lettering(plan(-1.682, 0), 'NORRBO', 147, slate, bold, Image.Transpose.ROTATE_270)
        lettering(plan(-1.844, 0), 'T U R B O', 69, slate, italic, Image.Transpose.ROTATE_270)
        lettering(plan(2.039, 0), 'BOXROOM', 113, slate, bold, Image.Transpose.ROTATE_90)

    if car['id'] == 'luggage':
        blue = '#113372'
        for side, name in [(1, 'right'), (-1, 'left')]:
            # Five reeds, getting taller as they go back along the wing.
            for j in range(5):
                z = .579 + j * .147
                m.polygon([pixel(door(v, h)) for v, h in [(z, .219), (z + .088, .219), (z + .655, .746 + j * .031), (z + .604, .746 + j * .031)]], fill=2 if j % 2 else 1)
            ribbon(door, [(-2.28, .381), (.53, .381), (1.198, .881), (2.281, .881)], .082, 1)
            ribbon(door, [(-2.28, .267), (.53, .267), (1.234, .776), (2.281, .776)], .021, 2)
            roundel('door_' + name, door(-.319, .497), .189 * .216, .18 * .216)
            sticker(door, -.651, .495, .184, .073, 'TARN', red)
            sticker(door, -.651, .422, .184, .055, 'TORVANE', ivory, blue)
            lettering(door(.469, .55), 'FIVE', 143, ivory, italic, rim=7, outside=blue)
            lettering(door(.482, .439), 'P L U S   O N E', 31, ivory, bold, rim=2, outside=blue)
            lettering(door(-1.911, .497), 'TRUNK', 48, ivory, italic, rim=4, outside=blue)
            lettering(door(1.789, .628), 'Hollbach', 66, ivory, bold, rim=5, outside=blue)
        for j in range(5):
            ribbon(plan, [(-2.297, -.614 + j * .059), (2.274, .371 + j * .062)], .038, j % 2 + 1)
        roundel('roof', plan(.613, 0), .189 * .331, .196 * .331, -1.570796)
        lettering(plan(-1.643, 0), 'HOLLBACH', 179, ivory, bold, Image.Transpose.ROTATE_270, 12, blue)
        lettering(plan(1.258, 0), 'TRUNK', 134, ivory, italic, Image.Transpose.ROTATE_90, 8, blue)

    if car['id'] == 'tentpeg':
        charcoal = '#232733'
        for side, name in [(1, 'right'), (-1, 'left')]:
            for z in [.262, .517, .772]:
                ribbon(door, [(z - .61, .44), (z, .44), (z + .563, 1.127), (z + 1.1, 1.127)], .13, 1)
            ribbon(door, [(-1.99, .51), (.524, .51), (.962, 1.086), (1.94, 1.086)], .111, 2)
            ribbon(door, [(-1.99, .99), (.246, .99), (.425, 1.061), (1.92, 1.061)], .043, 1)
            roundel('door_' + name, door(-.174, .749), .189 * .253, .18 * .253)
            sticker(door, -.553, .776, .192, .073, 'GRIT', charcoal)
            sticker(door, -.553, .702, .192, .059, 'DUNE', red)
            lettering(door(.276, .789), 'DUNE', 103, ivory, italic, rim=6, outside=charcoal)
            lettering(door(.276, .697), 'C A M P   S T O V E S', 25, charcoal, bold, rim=2)
            lettering(door(-1.15, 1.004), 'V6', 52, charcoal, italic, rim=2)
            lettering(door(.35, .425), 'TANIGAWA', 63, ivory, bold, rim=3, outside=charcoal)
        ribbon(plan, [(-2.01, -.363), (-.832, .276), (1.993, .276)], .455, 1)
        ribbon(plan, [(-2.01, -.844), (-.832, -.205), (1.993, -.205)], .106, 2)
        roundel('roof', plan(.631, 0), .189 * .342, .196 * .342, -1.570796)
        lettering(plan(-1.749, 0), 'TANIGAWA', 164, charcoal, bold, Image.Transpose.ROTATE_270, 8)
        lettering(plan(1.222, 0), 'DUNE', 132, charcoal, italic, Image.Transpose.ROTATE_90, 6)
        def spare(x, y):
            return .921 + .168 * x, .382 - .168 * y

        for z in [0, .07, .14]:
            ribbon(spare, [(-.32 + z, -.164), (.079 + z, .237)], .043, 1)
        lettering(spare(.039, -.043), 'DUNE', 86, charcoal, italic, rim=6)
        lettering(spare(.032, -.143), 'TANIGAWA', 33, charcoal, bold, rim=2)

    if car['id'] == 'shortcrust':
        jam = '#79273b'
        for side, name in [(1, 'right'), (-1, 'left')]:
            ribbon(door, [(-2.109, .746), (-1.345, .831), (-.714, .724), (.605, .724), (1.204, 1.023), (1.832, 1.023)], .106, 1)
            ribbon(door, [(-2.11, .625), (-1.343, .711), (-.711, .601), (.61, .601), (1.279, .902), (2.121, .902)], .043, 2)
            for z in [.057, .282, .507, .732]:
                for i in range(2):
                    v = z + .078 * i
                    m.polygon([pixel(door(a, b)) for a, b in [(v, .408), (v + .104, .408), (v + .275, .596), (v + .172, .596)]], fill=i + 1)
            roundel('door_' + name, door(-.347, .626), .189 * .23, .18 * .23)
            sticker(door, -.711, .651, .197, .065, 'BUTTER', jam)
            sticker(door, -.711, .58, .197, .056, 'CRUMB', ivory, jam)
            lettering(door(.504, .727), 'Tuppence', 94, jam, italic, rim=5)
            lettering(door(-1.788, .614), 'CRUMB', 39, ivory, rim=3, outside=jam)
            lettering(door(1.302, .943), 'BUTTER', 47, jam, italic, rim=3)
        for side in [1, -1]:
            ribbon(lambda z, x: plan(z, side * x), [(-2.121, .586), (-.821, .492), (1.805, .492)], .134, 1)
            ribbon(lambda z, x: plan(z, side * x), [(-2.121, .428), (-.821, .332), (1.805, .332)], .038, 2)
        m.polygon([pixel(plan(z, x)) for z, x in [(-.682, -.68), (1.88, -.68), (1.88, .68), (-.682, .68)]], fill=1)
        for x in [-.485, -.42, .42, .485]:
            ribbon(plan, [(-.66, x), (1.86, x)], .021, 2)
        roundel('roof', plan(.717, 0), .189 * .323, .196 * .323, -1.570796)
        lettering(plan(-1.522, 0), 'Tuppence', 117, ivory, italic, Image.Transpose.ROTATE_270, 5, jam)
        lettering(plan(1.32, 0), 'SHORTCRUST', 84, jam, bold, Image.Transpose.ROTATE_90)

    if car['id'] == 'cattlegrid':
        hedge = '#193525'
        for side, name in [(1, 'right'), (-1, 'left')]:
            for h, ink, w in [(.735, 1, .227), (.513, 2, .043), (.815, 1, .019)]:
                ribbon(door, [(-1.946, h), (.611, h), (.915, h+.227), (1.813, h+.227)], w, ink)
            for j in range(7):
                z = .835 + .113 * j
                ribbon(door, [(z, .972), (z + .037, .972)], .137, 2)
            roundel('door_' + name, door(-.353, .626), .189 * .213, .18 * .213)
            sticker(door, -.65, .619, .137, .065, 'GRIT', '#fbc34a', hedge)
            sticker(door, .41, .835, .258, .069, 'ALDER & PIKE', hedge)
            lettering(door(.414, .621), 'Lambkin', 96, ivory, bold, rim=6, outside=hedge)
            lettering(door(.386, .46), 'HILL TRIAL', 34, hedge, bold, rim=2)
            lettering(door(-1.644, .602), 'HAY', 64, ivory, italic, rim=3, outside=hedge)
        ribbon(plan, [(-1.947, .508), (1.737, .508)], 1.016, 1)
        for x in [-.465, .401]:
            ribbon(plan, [(-1.99, x), (1.817, x)], .031, 2)
        roundel('roof', plan(.486, 0), .189 * .295, .196 * .295, -1.570796)
        lettering(plan(-1.461, 0), 'Lambkin', 167, ivory, bold, Image.Transpose.ROTATE_270)
        lettering(plan(1.091, 0), 'HILL TRIAL', 122, ivory, italic, Image.Transpose.ROTATE_90)

    if car['id'] == 'foldaway':
        ink = '#41283d'
        for side, name in [(1, 'right'), (-1, 'left')]:
            for j in range(6):
                z = -.201 + j * .145
                route = [(-2.315, .256 + j * .048), (z, .256 + j * .048), (z + 1.002, .643 + .048 * j), (2.224, .721 + .037 * j)]
                ribbon(door, route, .037 if j < 4 else .043, 2 if j < 3 else 1)
            roundel('door_' + name, door(-.263, .51), .189 * .221, .18 * .221)
            sticker(door, -.593, .547, .168, .069, 'TARN', red)
            sticker(door, -.593, .477, .168, .054, 'GRIT', '#edb951', ink)
            lettering(door(.629, .594), 'TURBO', 104, ivory, italic, rim=6, outside=ink)
            lettering(door(1.865, .598), '2.6', 62, ivory, italic, rim=4, outside=ink)
            lettering(door(-1.835, .504), 'GRIT', 54, ivory, bold, rim=4, outside=ink)
        for i in range(6):
            ribbon(plan, [(-2.28, -.176 + i * .064), (-.813, -.137 + i * .064), (2.233, .17 + i * .064)], .049, 1 if i < 3 else 2)
        roundel('roof', plan(.334, 0), .189 * .288, .196 * .288, -1.570796)
        lettering(plan(-1.48, 0), 'TANIGAWA', 117, ivory, italic, Image.Transpose.ROTATE_270, 8, ink)

    if car['id'] == 'feedbag':
        sea = '#163747'
        for side, name in [(1, 'right'), (-1, 'left')]:
            for h, colour, width in [(.604, 1, .169), (.409, 2, .051), (.658, 2, .028)]:
                ribbon(door, [(-1.99, h-.093), (.197, h), (1.661, h+.194), (2.039, h+.194)], width, colour)
            roundel('door_' + name, door(-.378, .467), .189 * .183, .18 * .183)
            sticker(door, .378, .369, .24, .068, 'ALDER & PIKE', sea)
            sticker(door, -.657, .466, .125, .058, 'GRIT', sea)
            lettering(door(.376, .535), 'SORAK', 94, sea, bold, rim=3)
            lettering(door(1.769, .591), '1.4', 61, sea)
            lettering(door(-1.711, .437), 'OATS', 44, sea, italic, rim=3)
        for x, h, channel in [(-.188, .237, 1), (-.443, .071, 2)]:
            ribbon(plan, [(-1.982, x), (2.053, x)], h, channel)
        roundel('roof', plan(.321, 0), .189 * .264, .196 * .264, -1.570796)
        lettering(plan(-1.415, .017), 'SORAK', 161, ivory, bold, Image.Transpose.ROTATE_270, 9, sea)
        lettering(plan(-1.595, .017), 'SPORTS', 73, ivory, italic, Image.Transpose.ROTATE_270, 5, sea)

if car.get('mirrorInk'):
    # Two caps between the doors. A plain finish gives them the body colour instead.
    for side in [-1, 1]:
        x = .5 + side * .055
        m.rectangle([pixel((x - .023, .315)), pixel((x + .023, .337))], fill=car['mirrorInk'])

mask.save(here / 'livery_mask.png', bits=2, optimize=True)
printwork.save(here / 'livery_decals.webp', lossless=True, method=4)
(here / 'number.json').write_text(json.dumps(numbers, indent=1))
