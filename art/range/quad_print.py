"""The rest of the quad print. Add to the spare area of bike_print's colour and transfer sheets."""
import subprocess, sys
from io import BytesIO
from pathlib import Path
from random import Random
from PIL import Image, ImageDraw

sys.dont_write_bytecode = True
sys.path.insert(0, 'art/cockpit')
from paint import font, CB

bike = sys.argv[1]
here = Path('assets/car') / bike / 'tex'
mask = Image.open(here / 'livery_mask.png').convert('RGB')
film = Image.open(here / 'livery_decals.webp').convert('RGBA')
m, d = ImageDraw.Draw(mask), ImageDraw.Draw(film)
body, cream, flash = '#ff0000', '#00ff00', '#0000ff'

# On the mudguards, left to right is front to back and the outer edge is at the bottom.
# Leave the bottom of the square alone for the lettering on the six.
if bike == 'candles':
    m.polygon([(0, 24), (136, 69), (265, 56), (512, 155), (512, 218), (0, 218)], flash)
    m.polygon([(0, 39), (138, 83), (258, 72), (485, 165), (339, 135), (225, 111), (0, 92)], cream)
    for x in (172, 215, 258, 301):
        m.polygon([(x, 159), (x + 20, 159), (x + 45, 123), (x + 25, 124)], body)
elif bike == 'six':
    m.polygon([(0, 12), (336, 53), (512, 98), (512, 216), (0, 216)], cream)
    m.polygon([(0, 20), (353, 64), (512, 107), (512, 216), (0, 216)], body)
    m.polygon([(0, 51), (311, 92), (512, 193), (300, 133), (0, 118)], flash)
    for x in range(30, 244, 36):
        m.polygon([(x, 153), (x + 18, 153), (x + 58, 97), (x + 40, 97)], cream)
elif bike == 'bog':
    m.polygon([(0, 155), (154, 92), (320, 91), (512, 21), (512, 29), (320, 100), (154, 100), (0, 163)], cream)
    m.polygon([(0, 170), (154, 108), (326, 108), (512, 37), (512, 102), (274, 156), (96, 156), (0, 189)], flash)
    for x in range(215, 271, 15):
        m.polygon([(x, 157), (x + 7, 157), (x + 36, 106), (x + 29, 106)], body)
else:
    for y, w, ink in [(98, 6, cream), (114, 25, flash), (149, 5, cream)]:
        m.rectangle((0, y, 512, y + w), ink)
    if bike == 'buspass':
        m.rectangle((0, 160, 512, 218), cream)

# Centre of the tank. Keep this separate from the wings: the stripe tapers away under the seat.
if bike in ('bog', 'collie', 'candles'):
    profile = {
        'candles': [(246, 37), (314, 60), (377, 47), (467, 36), (490, 0)],
        'bog': [(244, 0), (286, 62), (339, 99), (426, 76), (490, 0)],
        'collie': [(245, 15), (295, 85), (342, 93), (417, 86), (490, 0)],
    }[bike]
    for stripe, ink in [(15, flash), (10, body), (3, cream)]:
        m.polygon([(256 + w + stripe, y) for y, w in profile] +
                  [(256 - w - stripe, y) for y, w in profile[::-1]], ink)

# The same maker's mark as the sign at the dealer. Set it in a strip of baked enamel.
name, enamel, edge = {
    'candles': ('KITAMI', '#122032', '#ffbd2b'),
    'bog': ('HONCHO', '#152724', '#ff7034'),
    'six': ('SAETTA', '#851620', '#e3b668'),
    'collie': ('WADE', '#72251c', '#f3d795'),
    'buspass': ('TUPPENCE', '#263b50', '#f2c36b'),
}[bike]
d.rounded_rectangle((534, 409, 1014, 512), 30, '#28282a')
d.rounded_rectangle((539, 414, 1009, 507), 25, '#eee8d9')
d.rounded_rectangle((546, 421, 1002, 500), 19, enamel)
svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="77" height="77" viewBox="0 0 64 64"><path fill="{edge}" fill-rule="evenodd" d="{sys.argv[2]}"/></svg>'
icon = subprocess.run(['magick','-limit','thread','1','-background','none','svg:-','png32:-'],
                      input=svg.encode(), stdout=subprocess.PIPE, check=True)
film.alpha_composite(Image.open(BytesIO(icon.stdout)).convert('RGBA'), (556,422))
d.line((641,436,641,483), edge, 3)
d.text((818,458), name, fill='#fff5d8', font=font(CB, 59 if bike == 'buspass' else 68),
       anchor='mm', stroke_width=1)
# The trim is outside the player's digits. From a distance it still gives each plate the garage colours.
d.rounded_rectangle((533,17,1004,393), radius=35, outline=enamel, width=9)
d.line((568,106,968,106), edge, 7)
for x in (576, 960):
    d.ellipse((x-6, 60, x+6, 72), fill=enamel)
mask.save(here / 'livery_mask.png', optimize=True)
film.save(here / 'livery_decals.webp', lossless=True, method=5)

if bike == 'collie':
    # Thin broken stems, built up from the shadow between them to the sun-bleached cut ends.
    rng = Random(23)
    hay = Image.new('RGB', (160, 80), '#72411c')
    h = ImageDraw.Draw(hay)
    for layer in range(1100):
        x, y = rng.randrange(-51, 160), rng.randrange(-6, 86)
        dx, dy = rng.randrange(9, 48), rng.randrange(-6, 7)
        colour = rng.choice(['#79501d', '#cb9329', '#93651e', '#dfa73c', '#ecc353', '#ae7628', '#e6aa41'])
        h.line((x, y, x + dx, y + dy), colour, rng.randrange(1, 3))
        if layer % 3 == 0:
            h.line((x + dx - 6, y + dy, x + dx, y + dy), '#ffe397')
    hay.save(here / 'hay.webp', quality=72, method=5)
