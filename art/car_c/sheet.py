"""python3 sheet.py DIR OUT.jpg [cols] [names..]: contact sheet of the PNGs in a folder (system python with PIL)."""
import sys, os
from PIL import Image
d, out = sys.argv[1], sys.argv[2]
cols = int(sys.argv[3]) if len(sys.argv) > 3 else 2
names = sys.argv[4:] or sorted(f for f in os.listdir(d) if f.endswith('.png'))
ims = [Image.open(os.path.join(d, n if n.endswith('.png') else n + '.png')).convert('RGB') for n in names]
w, h = ims[0].size
rows = (len(ims) + cols - 1) // cols
sh = Image.new('RGB', (w * cols, h * rows))
for i, im in enumerate(ims):
    sh.paste(im.resize((w, h)), ((i % cols) * w, (i // cols) * h))
sh.save(out, quality=88)
