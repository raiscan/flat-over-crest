"""Pack the companion maps for the scan sources used by the Blender build."""
import json
from pathlib import Path

import numpy as np
from PIL import Image

from build_maps import read_map, save

RAW = Path('cache/ground/raw')
OUT = Path('assets/rocks')
manifest = json.loads((OUT/'rocks.json').read_text())
for source, paths in {value['source']:value['textures'] for value in manifest.values()}.items():
    folder = RAW/source
    tx = folder/'textures'
    def find(suffix):
        return next(tx.glob(f'*{suffix}_1k.*'),None)
    with Image.open(find('_diff')) as image:
        rgb = np.array(image.convert('RGB'))
    if source == 'namaqualand_stones_01':
        gray = np.sum(rgb*np.array([.2126,.7152,.0722]),axis=-1,keepdims=True)
        rgb = np.rint(.53*rgb+.47*gray).astype(np.uint8)
    if source in {'boulder_01','rock_07','rock_09','rock_face_01','rock_face_02'}:
        gray = np.sum(rgb*np.array([.2126,.7152,.0722]),axis=-1,keepdims=True)
        rgb = np.rint(.36*rgb + .64*gray*np.array([.97,1.01,1.04])).clip(0,255).astype(np.uint8)
    save(OUT/paths['col'],rgb,quality=84,method=4)
    with Image.open(find('_nor_gl')) as image:
        normal = np.array(image.convert('RGB'))
    save(OUT/paths['nrm'],normal,quality=90,subsampling=0,optimize=True)
    arm_path = next(folder.glob('arm.*'),None)
    arm = None
    if arm_path:
        with Image.open(arm_path) as image:
            arm = np.array(image.convert('RGB'))
    rough_map = find('_rough')
    if rough_map:
        with Image.open(rough_map) as image:
            rough = np.array(image.convert('L'))
    elif arm is not None:
        rough = arm[...,1]
    else:
        raise FileNotFoundError(f'{source} has no roughness map')
    ao = read_map(folder,'ao',1024)
    if ao is not None:
        ao = np.rint(ao*255).astype(np.uint8)
    elif arm is not None:
        ao = arm[...,0]
    else:
        ao = np.full_like(rough,255)
    save(OUT/paths['mat'],np.dstack([rough,ao,np.zeros_like(rough)]),
         quality=85,subsampling=0,keep_rgb=True,optimize=True)
    print('Packed',source,flush=True)
