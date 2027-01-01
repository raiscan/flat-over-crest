"""Small fittings on the rally cars, for the livery painters. The charts work in metres."""
import math
from PIL import Image, ImageDraw


def screw():
    """A recessed hex socket, steel washer and the dark edge pressed into the panel."""
    im = Image.new('RGBA', (128, 128))
    d = ImageDraw.Draw(im)
    d.ellipse((2, 5, 125, 127), fill=(17, 15, 13, 118))
    d.ellipse((10, 10, 117, 117), fill=(36, 34, 33))
    d.pieslice((15, 16, 112, 110), 160, 340, fill=(222, 219, 211))
    d.pieslice((15, 16, 112, 110), -20, 160, fill=(90, 91, 91))
    d.ellipse((26, 26, 101, 101), fill=(145, 141, 136), outline=(64, 62, 60), width=6)
    d.regular_polygon((64, 64, 23), 6, fill=(27, 26, 25))
    return im


def keepers(im, chart, x, y, width, turn, colour):
    """The backing plates under the two modelled bonnet pins. Leave the pin and its collar clear."""
    plate = Image.new('RGBA', (300, 204))
    d = ImageDraw.Draw(plate)
    d.rounded_rectangle((0, 0, 299, 203), 90, fill=(24, 23, 22, 240))
    d.rounded_rectangle((7, 7, 292, 196), 83, outline=colour, width=7)
    d.ellipse((66, 18, 233, 185), fill=(0, 0, 0, 0))
    stud = screw().resize((38, 38), Image.LANCZOS)
    for side in (-1, 1):
        plate.alpha_composite(stud, (131 + side * 105, 83))
    for side in (-1, 1):
        chart.paste(im, plate, side * x, y, width, rot=side * turn)


def press(height, chart, scale, x, y, width, turn):
    """Raise the same oval in the paint normal map. Scale is the ratio of normal to paint resolution."""
    w = round(scale * math.dist(chart.pt(width, 0), chart.pt(0, 0)))
    shape = Image.new('L', (w, round(w * .68)))
    ImageDraw.Draw(shape).rounded_rectangle((0, 0, w - 1, shape.height - 1), w * .30, fill=255)
    for side in (-1, 1):
        stamp = shape.rotate(side * turn, expand=True, resample=Image.BICUBIC)
        a, b = chart.pt(side * x, y)
        xy = (int(a * scale - stamp.width / 2), int(b * scale - stamp.height / 2))
        height.paste(145, xy, stamp)


def arches(front, rear, z, start, end, count, size=.023):
    """Centres and diameters of the bolts, front to back on each flare. Angles in degrees."""
    points = []
    for y, radius in (front, rear):
        for i in range(count):
            a = math.radians(start + (end - start) * i / (count - 1))
            points.append((y + radius * math.cos(a), z + radius * math.sin(a), size))
    return points


def studs(im, chart, points):
    stud = screw()
    for y, z, size in points:
        chart.paste(im, stud, y, z, size)


def press_studs(draw, chart, scale, points):
    pixels = scale * math.dist(chart.pt(1, 0), chart.pt(0, 0))
    for y, z, size in points:
        x, v = chart.pt(y, z)
        r = size * pixels * .45
        draw.ellipse((x * scale - r, v * scale - r, x * scale + r, v * scale + r), fill=190)
