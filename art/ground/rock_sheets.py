"""Prepare WebP previews for Blender, then assemble the rock LOD sheets."""
import argparse
import json
from pathlib import Path

from PIL import Image

from build_maps import label_sheet

parser = argparse.ArgumentParser()
parser.add_argument('--prepare', action='store_true')
args = parser.parse_args()
cache = Path('cache/ground')
if args.prepare:
    maps = cache/'render_maps'
    maps.mkdir(exist_ok=True)
    for path in Path('assets/rocks/tex').glob('*_col.webp'):
        with Image.open(path) as im:
            im.save(maps/(path.stem+'.png'))
else:
    for p in cache.glob('rocks_*.json'):
        meta = json.loads(p.read_text())
        with Image.open(p.with_suffix('.png')) as image:
            cards = []
            w,h = meta['w'],meta['h']
            for i,label in enumerate(meta['labels']):
                row,col = divmod(i,meta['cols'])
                cards.append((label,image.crop((col*w,row*h,(col+1)*w,(row+1)*h))))
            group = p.stem.removeprefix('rocks_')
            label_sheet(cards,Path('art/ground/renders')/(p.stem+'.jpg'),meta['cols'],(w,h),
                        f'{group.upper()}  /  external scan textures and vertex occlusion')
