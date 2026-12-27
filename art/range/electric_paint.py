"""The two touring electrics share the atlas with the estates. The cuts in the stripes follow the lamps."""
from PIL import Image

ink, milk = '#15233e', '#fff9e9'
italic = 'FiraSansCondensed-ExtraBoldItalic'


def print_car(car, ribbon, roundel, lettering):
    def plan(z, x):
        return .5 + z * .189, .814 - x * .196

    for side, name in [(1, 'right'), (-1, 'left')]:
        def door(z, y):
            return .5 - side * .189 * z, (.305 if side > 0 else .617) - (y - .16) * .18

        if car == 'dressrehearsal':
            # Three folds in a strip of paper, with the bright underside showing at the turns.
            line = [(-2.22, .71), (-1.31, .73), (-.765, .426), (.624, .426), (1.181, .842), (1.488, .697), (2.37, 1.113)]
            ribbon(door, line, .188, 1)
            ribbon(door, [(z, h + .088) for z, h in line], .068, 2)
            for z in [.441, .646, .851]:
                ribbon(door, [(z, .321), (z + .791, 1.035)], .083, 1)
            ribbon(door, [(-1.089, .914), (-.517, .354)], .121, 1)
            roundel('door_' + name, door(-.343, .603), .189 * .239, .18 * .239)
            lettering(door(-.35, .878), 'S O R A K    S P O R T', 31, ink, rim=2)
            lettering(door(.467, .627), 'NEAT FOLD', 91, milk, italic, rim=6, outside=ink)
            lettering(door(.448, .539), 'P A P E R    W O R K S', 27, ink, rim=2)
            lettering(door(-.22, .329), 'P I N C H   •   C L U B', 34, milk)
            lettering(door(1.922, .768), 'ZIP CELL', 59, milk, italic, rim=4, outside=ink)
            ribbon(lambda z, x: plan(z, side * x), [(-2.323, .636), (-1.32, .342), (-.316, .512),
                                                  (.821, .512), (1.525, .229)], .098, 1)
            ribbon(lambda z, x: plan(z, side * x), [(-2.323, .691), (-1.32, .397), (-.316, .567),
                                                  (.821, .567), (1.525, .284)], .034, 2)
    if car == 'dressrehearsal':
        roundel('roof', plan(.594, 0), .189 * .355, .196 * .355, -1.570796)
        lettering(plan(-1.873, 0), 'NEAT FOLD', 148, milk, italic, Image.Transpose.ROTATE_270, 11, ink)
        lettering(plan(-1.727, 0), 'P A P E R    W O R K S', 44, ink, italic, Image.Transpose.ROTATE_270, 3)
        lettering(plan(1.178, 0), 'SORAK', 115, milk, italic, Image.Transpose.ROTATE_90, 8, ink)
