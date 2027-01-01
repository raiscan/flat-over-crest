"""The competition department's three inks. All dimensions are in metres on the press."""
import json
from pathlib import Path
from PIL import Image, ImageDraw
import paint as clocks


def fittings(car):
    # The trip drums now live where the old dash carried the model name. Keep the
    # model tag with the wire mesh, separate from the registration and clocks.
    here = Path('assets/car') / car / 'tex'
    metal = Image.new('RGB', (512, 256), '#14181b')
    d = ImageDraw.Draw(metal)
    label = dict(highc='High C', snowbun='Snow Bun', hedgefund='Hedge Fund', halfstep='Half Step').get(car, car.title())
    classic = car in ('snowbun', 'givre', 'brolly', 'knucklebone')
    name = label if classic else label.upper()
    style = 'FiraSansCondensed-ExtraBoldItalic' if classic else 'FiraSansCondensed-Bold'
    face = clocks.font(style, 64)
    face = clocks.font(style, min(64, 64 * 437 / face.getlength(name)))
    d.rounded_rectangle((12, 180, 499, 243), radius=8, outline='#898f91', width=3)
    for y, colour in [(215, '#565955'), (212, '#fff7e4' if classic else '#eeeff1')]:
        d.text((256, y), name, font=face, fill=colour, anchor='mm')
    for x in [26, 486]:
        d.ellipse((x - 4, 208, x + 4, 216), '#abadab')
        d.line((x - 3, 214, x + 3, 210), '#2a292b', 2)
    # A black wire guard deep in the grille. It can take the full width of the sheet.
    d.rectangle((0, 0, 511, 159), '#090b0d')
    for x in range(-160, 672, 8):
        for dx in (-160, 160):
            d.line((x, 0, x + dx, 160), '#2a3032', 2)
            d.line((x + 1, 0, x + dx + 1, 160), '#494f52')
    metal.save(here / 'fittings_col.webp', lossless=True)
    file = here / 'materials.json'
    table = json.loads(file.read_text())
    table['fittings'] = dict(textures=dict(color='fittings_col.webp'), roughness=.41, metallic=.37)
    file.write_text(json.dumps(table, indent=1))


def race(car, ribbon, lettering, roundel):
    fittings(car)
    ivory, ink = '#fff8e9', '#102738'
    italic, bold = 'FiraSansCondensed-ExtraBoldItalic', 'FiraSansCondensed-Bold'
    bonnet, boot = Image.Transpose.ROTATE_270, Image.Transpose.ROTATE_90

    def plan(z, x):
        return .5 + z * .189, .814 - x * .196

    def door(z, y):
        return .5 - side * .189 * z, (.305 if side > 0 else .617) - (y - .16) * .18

    def panel(z, y, radius):
        roundel('door_' + name, door(z, y), .189 * radius, .18 * radius)

    def roof(z, radius):
        roundel('roof', plan(z, 0), .189 * radius, .196 * radius, -1.570796)

    def stripe(points, width, colour):
        ribbon(lambda z, x: plan(z, x * side), points, width, colour)

    def sign(z, x, line, size, style=italic, turn=bonnet):
        lettering(plan(z, x), line, size, ivory, style, turn, max(3, size // 17), ink)

    def flash(z, y, word, size, colour=ink):
        # Small slanted signs on the sills and wings. Give each its own keyline
        # so the print still holds up against a player's choice of three colours.
        w = (clocks.font(italic, size).getlength(word) + .82 * size) / (4096 * .189)
        h = 1.14 * size / (4096 * .18)
        ribbon(door, [(z - .5 * w, y + h / 2), (z + .5 * w, y + h / 2)], h, 1)
        ribbon(door, [(z - .5 * w, y + h / 2), (z - .5 * w - .012, y - h / 2 + .009)], .009, 2)
        lettering(door(z, y), word, size, colour, italic, rim=max(2, size // 13), outside=ivory if colour == ink else ink)

    if car == 'rattlebag':
        for side, name in [(1, 'right'), (-1, 'left')]:
            # The two crests of a wave on the door, breaking over the rear wheel.
            wave = [(-1.9, .456), (-.746, .461), (-.42, .376), (.15, .376), (.687, .791), (1.8, .818)]
            ribbon(door, wave, .207, 1)
            ribbon(door, [(z, y + .073) for z, y in wave], .054, 2)
            ribbon(door, [(z, y - .213) for z, y in wave], .019, 2)
            panel(-.205, .528, .229)
            lettering(door(-.207, .779), 'C O R R A N   •   S P O R T', 23, ink, rim=2)
            lettering(door(-1.208, .71), 'F E L L', 43, ink, italic, rim=2)
            lettering(door(1.215, .71), 'TIDELINE', 46, ivory, italic, rim=3, outside=ink)
            flash(.157, .52, 'SALT', 49)
            flash(.157, .449, 'CORRAN', 31, ivory)
            flash(-1.675, .54, 'FELL', 45, ivory)
            lettering(door(-1.675, .487), 'MOTOR OIL', 24, ink, rim=2)
            stripe([(-1.92, .565), (-.83, .31)], .169, 1)
            stripe([(-1.92, .374), (-.83, .119)], .049, 2)
            stripe([(-.879, .451), (.678, .506)], .026, 1)
            stripe([(-.879, .409), (.678, .464)], .013, 2)
        roof(-.19, .294)
        sign(-1.575, 0, 'Corran', 143)
        sign(-1.71, 0, 'S E A   •   S A L T', 47, bold)

    if car == 'givre':
        for side, name in [(1, 'right'), (-1, 'left')]:
            ribbon(door, [(-1.82, .328), (.114, .32), (.768, .412), (1.898, .384)], .094, 1)
            ribbon(door, [(-1.82, .221), (.114, .213), (.768, .305), (1.898, .277)], .028, 2)
            panel(-.113, .418, .197)
            lettering(door(.254, .438), 'Givre', 96, ivory, italic, rim=4, outside=ink)
            lettering(door(.254, .358), 'A U R E L L E', 28, ivory, rim=2, outside=ink)
            lettering(door(1.078, .662), 'C O L   •   N E I G E', 32, ivory, rim=2, outside=ink)
            flash(-.47, .474, 'CRISTAL', 33)
            flash(1.561, .482, 'NEIGE', 43)
            lettering(door(-1.05, .656), 'AURELLE', 37, ivory, italic, rim=2, outside=ink)
            stripe([(-1.945, .263), (-.624, .331)], .083, 1)
            stripe([(-1.945, .161), (-.624, .229)], .025, 2)
            stripe([(1.297, .251), (1.977, .226)], .083, 1)
            stripe([(1.297, .149), (1.977, .124)], .025, 2)
        roof(-.04, .218)
        sign(-1.167, 0, 'Aurelle', 105)
        sign(-1.327, 0, 'C R I S T A L', 45, bold)
        sign(1.762, 0, 'Givre', 74, italic, boot)

    if car == 'sbuffo':
        for side, name in [(1, 'right'), (-1, 'left')]:
            stroke = [(-1.85, .318), (-.623, .401), (.322, .412), (1.036, .765), (2.09, .806)]
            ribbon(door, stroke, .193, 1)
            ribbon(door, [(z, y - .198) for z, y in stroke], .058, 2)
            ribbon(door, [(z, y + .079) for z, y in stroke], .049, 2)
            panel(-.22, .491, .238)
            # The left quarter has a filler door in the middle of the white band.
            lettering(door(1.17 if side < 0 else 1.291, .776), 'L A G O', 66, ink, italic, rim=3)
            lettering(door(-1.225, .727), 'PISTA', 49, ivory, italic, rim=3, outside=ink)
            lettering(door(.186, .527), 'Brenta', 73, ivory, italic, rim=4, outside=ink)
            lettering(door(.185, .457), 'C O R S E', 29, ink, rim=2)
            flash(-.22, .223, 'PISTA', 35)
            flash(1.831, .495, 'LAGO', 52)
            lettering(door(1.831, .43), 'R I V A', 29, ivory, rim=2, outside=ink)
            stripe([(-1.883, .34), (-.914, .513)], .186, 1)
            stripe([(-1.883, .241), (-.914, .414)], .039, 2)
            stripe([(.645, .615), (2.11, .718)], .104, 1)
            stripe([(.645, .492), (2.11, .595)], .041, 2)
        roof(-.212, .222)
        sign(-1.636, 0, 'Brenta', 132)

    if car == 'bousculade':
        for side, name in [(1, 'right'), (-1, 'left')]:
            for n in range(3):
                ribbon(door, [(-.778 + n * .304, .209), (-.399 + n * .304, .828)], .246, 1)
            ribbon(door, [(-1.816, .429), (-.739, .451), (.3, .451), (1.071, .727), (1.89, .806)], .098, 2)
            panel(-.304, .538, .226)
            lettering(door(1.152 if side < 0 else 1.25, .75), 'R A D I O    8', 52, ivory, italic, rim=3, outside=ink)
            lettering(door(-1.219, .709), 'PÉPITE', 47, ivory, italic, rim=3, outside=ink)
            lettering(door(.227, .557), 'TURBO', 103, ink, italic, rim=4)
            lettering(door(.221, .478), 'AURELLE   SPORT', 32, ivory, rim=3, outside=ink)
            flash(-.702, .548, 'ONDES', 36)
            flash(1.644, .517, 'PÉPITE', 32, ivory)
            flash(.221, .417, 'RADIO 8', 31)
            stripe([(-1.901, .234), (-.888, .591)], .242, 1)
            stripe([(-1.901, .142), (-.888, .499)], .052, 2)
            for n in range(3):
                stripe([(.687 + .105 * n, .498), (.579 + .105 * n, .162)], .12, 1)
        roof(.312, .298)
        sign(-1.556, 0, 'Aurelle', 122)
        sign(-1.697, 0, 'R A D I O   8', 39, bold)

    if car == 'highc':
        for side, name in [(1, 'right'), (-1, 'left')]:
            # A stave climbing over the rear wheel.
            for j in range(5):
                h = .286 + j * .031
                ribbon(door, [(-2.13, h), (.213, h), (1.023, h + .48), (2.109, h + .481)], .016, 1)
            ribbon(door, [(-.967, .191), (.412, .191), (1.174, .68), (2.129, .68)], .069, 2)
            panel(.088, .519, .242)
            lettering(door(-1.24, .726), 'SOLO', 66, ink, italic, rim=3)
            lettering(door(1.158 if side < 0 else 1.271, .722), 'C H O R U S', 47, ink, bold, rim=3)
            lettering(door(.527, .599), 'HONCHO', 65, ivory, italic, rim=4, outside=ink)
            lettering(door(.526, .535), 'S O L O', 35, ink, bold, rim=3)
            flash(-.272, .564, 'HALL', 43)
            flash(1.719, .482, 'SOLO', 48, ivory)
            stripe([(-2.13, .493), (-.324, .537)], .152, 1)
            stripe([(-2.13, .369), (-.324, .413)], .039, 2)
            stripe([(.997, .532), (2.13, .483)], .166, 1)
            for i in range(3):
                stripe([(1.016, .32 - .048 * i), (2.09, .282 - .048 * i)], .022, 1)
        roof(.244, .18)
        sign(-1.54, 0, 'Honcho', 146)
        sign(-1.734, 0, 'C O N C E R T   H A L L', 37, bold)
        sign(1.677, 0, 'SOLO', 113, italic, boot)

    if car == 'pietrisco':
        for side, name in [(1, 'right'), (-1, 'left')]:
            slope = [(-2.25, .211), (-.69, .322), (.561, .322), (1.216, .82), (2.299, .899)]
            ribbon(door, slope, .219, 1)
            ribbon(door, [(z, y + .15) for z, y in slope], .047, 2)
            for i in range(3):
                ribbon(door, [(.062 + i * .128, .23), (.326 + i * .128, .713)], .077, 2)
            panel(-.309, .537, .224)
            lettering(door(1.693, .853), 'M A S S O', 66, ivory, italic, rim=4, outside=ink)
            lettering(door(.185, .548), 'Saetta', 101, ivory, italic, rim=5, outside=ink)
            lettering(door(.184, .456), 'F O R A G G I O', 35, ink, rim=3)
            flash(-.712, .594, 'MASSO', 39)
            flash(1.976, .522, 'PIETRISCO', 47, ivory)
            flash(1.976, .442, 'MASSO', 37)
            stripe([(-2.285, .526), (-1.022, .313)], .208, 1)
            stripe([(-2.285, .38), (-1.022, .167)], .046, 2)
            stripe([(1.192, .296), (2.377, .588)], .266, 1)
        roof(-.149, .182)
        sign(-1.681, 0, 'Saetta', 128)
        sign(-1.831, 0, 'F O R A G G I O', 43, bold)
        sign(1.91, 0, 'MASSO', 107, italic, boot)

    if car == 'soprabito':
        for side, name in [(1, 'right'), (-1, 'left')]:
            belt = [(-2.42, .889), (-1.496, 1.09), (-.69, .584), (1.09, .52), (1.47, 1.128), (2.536, 1.186)]
            ribbon(door, belt, .086, 1)
            ribbon(door, [(z, y - .099) for z, y in belt], .033, 2)
            panel(-.386, .847, .287)
            lettering(door(.58, .841), 'VELLUTO', 83, ivory, italic, rim=3, outside=ink)
            lettering(door(.58, .756), 'C A F F È', 46, ivory, bold, rim=2)
            lettering(door(-.382, .503), 'S A E T T A   •   S Q U A D R A', 35, ivory, italic, rim=3, outside=ink)
            lettering(door(1.527, 1.148), 'VELLUTO', 84, ivory, italic, rim=4, outside=ink)
            flash(2.246, .865, 'SAETTA', 62)
            flash(2.246, .766, 'V12', 51, ivory)
            flash(-2.121, .796, 'CAFFÈ', 47)
            stripe([(-2.494, .568), (-.888, .673)], .088, 1)
            stripe([(-2.494, .491), (-.888, .596)], .026, 2)
            stripe([(-.67, .622), (1.221, .622)], .043, 1)
            stripe([(-.67, .553), (1.221, .553)], .016, 2)
        roof(.686, .332)
        sign(-1.688, 0, 'Saetta', 153)
        sign(1.914, 0, 'VELLUTO', 161, italic, boot)

    if car == 'snowbun':
        for side, name in [(1, 'right'), (-1, 'left')]:
            belt = [(-2.123, .737), (-1.39, .868), (-.677, .769), (.272, .713), (1.38, .712), (2.33, .412)]
            ribbon(door, belt, .14, 1)
            ribbon(door, [(z, y - .093) for z, y in belt], .023, 2)
            panel(-.278, .563, .248)
            lettering(door(1.11, .731), 'KANEL', 58, ink, bold, rim=3)
            lettering(door(-1.314, .775), 'M J Ö L', 47, ivory, bold, rim=3, outside=ink)
            lettering(door(.19, .503), 'Norrbo', 94, ivory, italic, rim=5, outside=ink)
            lettering(door(.189, .421), 'R A L L Y', 33, ivory, rim=2, outside=ink)
            flash(-.712, .482, 'KANEL', 44)
            flash(1.842, .519, 'MJÖL', 45)
            stripe([(-2.201, .214), (2.369, .146)], .112, 1)
            stripe([(-2.201, .308), (2.369, .234)], .033, 2)
        roof(.462, .236)
        sign(-1.444, 0, 'Norrbo', 111)
        sign(1.968, 0, 'KANEL', 86, bold, boot)
