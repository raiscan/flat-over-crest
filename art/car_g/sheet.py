import sys
from PIL import Image
out, cols = sys.argv[1], int(sys.argv[2]); im = [Image.open(p).convert('RGB') for p in sys.argv[3:]]
w, h = im[0].size; S = Image.new('RGB', (w * cols, h * ((len(im) + cols - 1) // cols)))
for i, m in enumerate(im): S.paste(m.resize((w, h)), ((i % cols) * w, (i // cols) * h))
S.save(out, quality=88)
