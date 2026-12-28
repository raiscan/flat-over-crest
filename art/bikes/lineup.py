"""Machines from the side at one scale, from the pictures that lineup.sh has made. python3 lineup.py <folder> <end of the names> <file> bikes|trucks"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__)); FROM, TAIL, OUT = sys.argv[1:4]; M = json.load(open(HERE + '/machines.json'))
ROWS = dict(bikes=(('person', 'billycan', 'elbows', 'lighthouse', 'conker', 'mousetrap'), ('person', 'teaspoon', 'organetto', 'settee', 'carryon', 'longweekend'), ('person', 'kettle', 'fullenglish', 'boilwash', 'daft')), trucks=(('person', 'billycan', 'leek', 'grandad', 'millepiedi'), ('person', 'conker', 'kitchensink', 'daft')))[sys.argv[4]]; K = dict(bikes=1, trucks=.78)[sys.argv[4]]; GAP, EDGE = .40, .45
def get(n):
    im = Image.open('%s/%s-side%s.png' % (FROM, n, '' if n == 'person' else TAIL)).convert('RGBA'); d = json.load(open('%s/%s-side.json' % (FROM, n))); im = im.crop((0, 0, im.width, int(round(d['ground'])))); box = im.getbbox(); im = im.crop((box[0], box[1], box[2], im.height)); return im.resize((round(im.width * K), round(im.height * K)), Image.LANCZOS), d['px'] * K
pics = {n: get(n) for r in ROWS for n in r}; px = pics['person'][1]; m = lambda v: int(round(v * px)); wide = [sum(pics[n][0].width for n in r) + m(GAP) * (len(r) - 1) for r in ROWS]; W = max(wide) + 2 * m(EDGE); FOOT = m(.46 / K); H = sum(max(pics[n][0].height for n in r) + m(.30) + FOOT for r in ROWS) + m(.1)
im = Image.new('RGB', (W, H), (205, 208, 212)); g = ImageDraw.Draw(im); big, small = (ImageFont.load_default(m(k / K)) for k in (.115, .085)); y = m(.1)
for r, w in zip(ROWS, wide):
    y += max(pics[n][0].height for n in r) + m(.30); g.rectangle((0, y, W, y + FOOT), fill=(176, 179, 184)); free = (W - 2 * m(EDGE) - w) / max(1, len(r) - 1) + m(GAP); x = m(EDGE)
    if sum(wide) and w < .8 * max(wide): free = m(GAP) * 1.6; x = (W - w - free * (len(r) - 1) + m(GAP) * (len(r) - 1)) // 2
    for n in r:
        p = pics[n][0]; s = Image.new('L', im.size, 0); ImageDraw.Draw(s).ellipse((x - m(.05), y - m(.03), x + p.width + m(.05), y + m(.05)), fill=110); im.paste((70, 72, 78), (0, 0), s.filter(ImageFilter.GaussianBlur(m(.03)))) ; im.paste(p, (int(x), y - p.height), p); g = ImageDraw.Draw(im); c = x + p.width / 2
        if n in M: g.text((c, y + m(.17 / K)), M[n]['name'], font=big, fill=(30, 32, 36), anchor='mm'); g.text((c, y + m(.32 / K)), M[n]['short'], font=small, fill=(70, 73, 80), anchor='mm')
        elif n == 'person': g.text((c, y + m(.17 / K)), '1.78 m', font=small, fill=(70, 73, 80), anchor='mm')
        x += p.width + free
    y += FOOT
im.save(OUT, quality=91); print(OUT, im.size)
