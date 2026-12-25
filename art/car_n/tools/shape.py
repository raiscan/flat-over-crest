"""python3 tools/shape.py name view ... : puts work/<name>_<view>.png on one sheet, out/<name>.jpg"""
import sys, os
from PIL import Image
H = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'; n, V = sys.argv[1], sys.argv[2:]; I = [Image.open('%swork/%s_%s.png' % (H, n, v)).convert('RGB') for v in V]; c = 3 if len(I) > 4 else 2; w, h = I[0].size; s = Image.new('RGB', (w * c, h * -(-len(I) // c)), (40, 40, 40)); [s.paste(im, (w * (i % c), h * (i // c))) for i, im in enumerate(I)]; s.save('%sout/%s.jpg' % (H, n), quality=90); print(s.size)
