"""The competition department's three inks. All dimensions are in metres on the press."""
from PIL import Image


def race(car, ribbon, lettering, roundel):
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

    if car == 'rattlebag':
        for side, name in [(1, 'right'), (-1, 'left')]:
            # The two crests of a wave on the door, breaking over the rear wheel.
            wave = [(-1.9, .456), (-.746, .461), (-.42, .376), (.15, .376), (.687, .791), (1.8, .818)]
            ribbon(door, wave, .207, 1)
            ribbon(door, [(z, y + .073) for z, y in wave], .054, 2)
            ribbon(door, [(z, y - .213) for z, y in wave], .019, 2)
            panel(-.205, .528, .229)
            lettering(door(-.207, .779), 'C O R R A N   •   S P O R T', 23, ink, rim=2)
            lettering(door(-1.208, .713), 'F E L L', 36, ink, italic, rim=2)
            lettering(door(1.215, .711), 'TIDELINE', 47, ivory, italic, rim=3, outside=ink)
            stripe([(-1.92, .565), (-.83, .31)], .169, 1)
            stripe([(-1.92, .374), (-.83, .119)], .049, 2)
        roof(-.19, .294)
        sign(-1.541, 0, 'Corran', 143)
        sign(-1.71, 0, 'S E A   •   S A L T', 47, bold)

    if car == 'givre':
        for side, name in [(1, 'right'), (-1, 'left')]:
            ribbon(door, [(-1.82, .328), (.114, .32), (.768, .412), (1.898, .384)], .094, 1)
            ribbon(door, [(-1.82, .221), (.114, .213), (.768, .305), (1.898, .277)], .028, 2)
            panel(-.113, .418, .197)
            lettering(door(.221, .411), 'Givre', 63, ivory, italic, rim=3, outside=ink)
            lettering(door(1.078, .673), 'C O L   •   N E I G E', 23, ivory, rim=2, outside=ink)
            stripe([(-1.945, .263), (-.624, .331)], .083, 1)
            stripe([(-1.945, .161), (-.624, .229)], .025, 2)
        roof(-.04, .218)
        sign(-1.167, 0, 'Aurelle', 105)
        sign(-1.327, 0, 'C R I S T A L', 45, bold)

    if car == 'sbuffo':
        for side, name in [(1, 'right'), (-1, 'left')]:
            stroke = [(-1.85, .318), (-.623, .401), (.322, .412), (1.036, .765), (2.09, .806)]
            ribbon(door, stroke, .193, 1)
            ribbon(door, [(z, y - .198) for z, y in stroke], .058, 2)
            ribbon(door, [(z, y + .079) for z, y in stroke], .049, 2)
            panel(-.22, .491, .238)
            lettering(door(1.291, .776), 'L A G O', 66, ink, italic, rim=3)
            lettering(door(-1.225, .709), 'PISTA', 37, ivory, italic, rim=3, outside=ink)
            stripe([(-1.883, .34), (-.914, .513)], .186, 1)
            stripe([(-1.883, .241), (-.914, .414)], .039, 2)
            stripe([(.645, .615), (2.11, .718)], .104, 1)
        roof(-.212, .222)
        sign(-1.636, 0, 'Brenta', 132)

    if car == 'bousculade':
        for side, name in [(1, 'right'), (-1, 'left')]:
            for n in range(3):
                ribbon(door, [(-.778 + n * .304, .209), (-.399 + n * .304, .828)], .246, 1)
            ribbon(door, [(-1.816, .429), (-.739, .451), (.3, .451), (1.071, .727), (1.89, .806)], .098, 2)
            panel(-.304, .538, .226)
            lettering(door(1.25, .772), 'R A D I O    8', 52, ivory, italic, rim=3, outside=ink)
            lettering(door(-1.219, .693), 'PÉPITE', 47, ivory, italic, rim=3, outside=ink)
            stripe([(-1.901, .234), (-.888, .591)], .242, 1)
            stripe([(-1.901, .142), (-.888, .499)], .052, 2)
        roof(.312, .298)
        sign(-1.556, 0, 'Aurelle', 122)

    if car == 'highc':
        for side, name in [(1, 'right'), (-1, 'left')]:
            # A stave climbing over the rear wheel.
            for j in range(5):
                h = .286 + j * .031
                ribbon(door, [(-2.13, h), (.213, h), (1.023, h + .48), (2.109, h + .481)], .016, 1)
            ribbon(door, [(-.967, .191), (.412, .191), (1.174, .68), (2.129, .68)], .069, 2)
            panel(.088, .519, .242)
            lettering(door(-1.24, .726), 'SOLO', 66, ink, italic, rim=3)
            lettering(door(1.271, .722), 'C H O R U S', 47, ink, bold, rim=3)
            stripe([(-2.13, .493), (-.324, .537)], .152, 1)
            stripe([(-2.13, .369), (-.324, .413)], .039, 2)
            stripe([(.997, .532), (2.13, .483)], .166, 1)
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
            lettering(door(1.51, .853), 'M A S S O', 66, ivory, italic, rim=4, outside=ink)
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
            stripe([(-2.494, .568), (-.888, .673)], .088, 1)
            stripe([(-2.494, .491), (-.888, .596)], .026, 2)
        roof(.686, .332)
        sign(-1.688, 0, 'Saetta', 153)
        sign(1.914, 0, 'VELLUTO', 161, italic, boot)

    if car == 'snowbun':
        for side, name in [(1, 'right'), (-1, 'left')]:
            belt = [(-2.123, .737), (-1.39, .868), (-.677, .769), (.272, .713), (1.38, .712), (2.33, .412)]
            ribbon(door, belt, .14, 1)
            ribbon(door, [(z, y - .093) for z, y in belt], .023, 2)
            panel(-.278, .563, .248)
            lettering(door(1.11, .724), 'KANEL', 63, ink, bold, rim=3)
            lettering(door(-1.314, .749), 'M J Ö L', 44, ivory, bold, rim=2, outside=ink)
            stripe([(-2.201, .214), (2.369, .146)], .112, 1)
            stripe([(-2.201, .308), (2.369, .234)], .033, 2)
        roof(.462, .236)
        sign(-1.444, 0, 'Norrbo', 111)
        sign(1.968, 0, 'KANEL', 86, bold, boot)
