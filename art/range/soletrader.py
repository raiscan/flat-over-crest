"""An entry number on the back of the Plinth."""
from pathlib import Path
from PIL import Image
import json

tex = Path('assets/car/soletrader/tex')
Image.new('RGB', (128, 128), 'red').save(tex / 'livery_mask.png')
Image.new('RGBA', (128, 128), '#eae1ca').save(tex / 'livery_decals.webp', lossless=True)
(tex / 'number.json').write_text(json.dumps([dict(u=.5, v=.5, width=.58, height=.61, angle=0, color=[.04, .02, .02])], indent=1))
