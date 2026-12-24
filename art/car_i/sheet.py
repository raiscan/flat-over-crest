"""python3 sheet.py out.jpg cols width picture picture ..   : pictures side by side"""
import sys
from PIL import Image
o, c, w = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); im = [Image.open(p).convert('RGB') for p in sys.argv[4:]]
h = w * im[0].height // im[0].width; r = -(-len(im) // c); S = Image.new('RGB', (c * w, r * h))
for i, p in enumerate(im): S.paste(p.resize((w, h), Image.LANCZOS), ((i % c) * w, (i // c) * h))
S.save(o, quality=90)
