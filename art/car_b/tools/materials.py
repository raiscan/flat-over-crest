"""The new cabin's pictures in the table of materials: python3 art/car_b/tools/materials.py old.json new.json"""
import json, sys
d = json.load(open(sys.argv[1])); pic = lambda n: {'base_color': n + '_col.jpg', 'normal': n + '_nrm.jpg', 'roughness': n + '_rough.jpg'}
d['interior'].update(base_color=[1, 1, 1], roughness=.7, metallic=0, textures=pic('interior'))
d['dash'].update(base_color=[1, 1, 1], roughness=.7, metallic=0, textures=pic('dash'))
d['cage'].update(base_color=[.60, .61, .58], roughness=.45, metallic=0, clearcoat=0)
n = d.pop('needles'); d['metal_sheet'] = dict(base_color=[1, 1, 1], roughness=.4, metallic=1, clearcoat=0, textures=pic('metal_sheet')); d['needles'] = n
open(sys.argv[2], 'w').write(json.dumps(d, indent=2) + '\n')
